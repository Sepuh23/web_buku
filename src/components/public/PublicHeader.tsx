"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion, useScroll, useSpring } from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  ChevronDown,
  Search,
  Trash2,
  X,
} from "lucide-react";
import type { SiteSettings } from "@/types/database";
import { ThemeToggle } from "@/components/public/ThemeToggle";
import { useSmoothScroll } from "@/components/SmoothScrollProvider";
import { GENRE_MAP, formatTwoDigit } from "@/lib/genre-palette";
import { triggerMicroHaptic } from "@/lib/haptics";

export interface HeaderCatalogCategory {
  slug: string;
  name: string;
  description: string;
  publishedCount: number;
}

export interface HeaderSavedPostItem {
  id: string;
  title: string;
  excerpt: string;
  highlightGroup: string;
  linkedWorkSlug: string | null;
}

interface PublicHeaderProps {
  settings: SiteSettings;
  catalogCategories?: HeaderCatalogCategory[];
  instagramUsername?: string;
  instagramProfileUrl?: string;
  savedPostCatalog?: HeaderSavedPostItem[];
}

const LINKS = [
  { num: "01", href: "/", label: "Beranda", compactLabel: "Beranda" },
  {
    num: "02",
    href: "/#feed-suka-cerita",
    label: "Feed IG",
    compactLabel: "Feed IG",
  },
  {
    num: "03",
    href: "/katalog",
    label: "Katalog",
    compactLabel: "Katalog",
    hasDropdown: true,
  },
  {
    num: "04",
    href: "/tentang",
    label: "Tentang Penulis",
    compactLabel: "Tentang",
  },
  { num: "05", href: "/kontak", label: "Kontak", compactLabel: "Kontak" },
];

const DEFAULT_CATEGORIES: HeaderCatalogCategory[] = [
  {
    slug: "cerpen",
    name: "Cerpen",
    description: GENRE_MAP.cerpen.shortDesc,
    publishedCount: 0,
  },
  {
    slug: "novel",
    name: "Novel",
    description: GENRE_MAP.novel.shortDesc,
    publishedCount: 0,
  },
  {
    slug: "puisi",
    name: "Puisi",
    description: GENRE_MAP.puisi.shortDesc,
    publishedCount: 0,
  },
  {
    slug: "buku",
    name: "Buku",
    description: GENRE_MAP.buku.shortDesc,
    publishedCount: 0,
  },
];

const FAVORITES_KEY = "suka_cerita_feed_favorites_v1";
const FAVORITES_EVENT = "suka-cerita:feed-favorites-change";

function getFavoritesRawSnapshot(): string {
  if (typeof window === "undefined") return "[]";
  try {
    return window.localStorage.getItem(FAVORITES_KEY) ?? "[]";
  } catch {
    return "[]";
  }
}

function getFavoritesServerSnapshot(): string {
  return "[]";
}

function subscribeFavorites(cb: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = () => cb();
  window.addEventListener("storage", handler);
  window.addEventListener(FAVORITES_EVENT, handler);
  return () => {
    window.removeEventListener("storage", handler);
    window.removeEventListener(FAVORITES_EVENT, handler);
  };
}

function parseFavorites(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((v): v is string => typeof v === "string")
      : [];
  } catch {
    return [];
  }
}

function getLiveDateSnapshot(): string {
  if (typeof window === "undefined") return "";
  try {
    const formatted = new Intl.DateTimeFormat("id-ID", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(new Date());
    return formatted.charAt(0).toUpperCase() + formatted.slice(1);
  } catch {
    return "";
  }
}

function getLatestReadingHrefSnapshot(): string {
  if (typeof window === "undefined") return "";
  try {
    // 1. Cek progres novel terbaru (sistem Multi-Chapter NovelReader)
    const lastNovelRaw = window.localStorage.getItem("sc_last_novel_reading");
    if (lastNovelRaw) {
      const parsed = JSON.parse(lastNovelRaw) as {
        workSlug?: string;
        chapterSlug?: string;
      };
      if (parsed.workSlug) {
        return parsed.chapterSlug
          ? `/baca/${parsed.workSlug}/${parsed.chapterSlug}`
          : `/baca/${parsed.workSlug}`;
      }
    }

    // 2. Fallback ke progres baca lama jika ada
    let latestKey = "";
    let latestTime = 0;
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (!key || !key.startsWith("sc_reading_progress_")) continue;
      const raw = window.localStorage.getItem(key);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as { updatedAt?: string };
      const ts = parsed.updatedAt ? Date.parse(parsed.updatedAt) : 1;
      if (ts >= latestTime) {
        latestTime = ts;
        latestKey = key;
      }
    }
    if (!latestKey) return "";
    const id = latestKey.replace("sc_reading_progress_", "");
    return id.startsWith("example-") ? "/#feed-suka-cerita" : `/baca/${id}`;
  } catch {
    return "";
  }
}

function subscribeStorageOnly(cb: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", cb);
  return () => window.removeEventListener("storage", cb);
}

function subscribeNoop(): () => void {
  return () => {};
}

export function PublicHeader({
  settings,
  catalogCategories,
  instagramUsername = "@sukacerita",
  instagramProfileUrl = "",
  savedPostCatalog = [],
}: PublicHeaderProps) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    stop: stopSmoothScroll,
    start: startSmoothScroll,
    setOverlayOpen,
    scrollTo,
  } = useSmoothScroll();

  const [menuOpen, setMenuOpen] = useState(false);
  const [savedOpen, setSavedOpen] = useState(false);
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const scrolledRef = useRef(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const catalogMenuRef = useRef<HTMLDivElement | null>(null);
  const catalogCloseTimerRef = useRef<number | undefined>(undefined);

  const liveDateLabel = useSyncExternalStore(
    subscribeNoop,
    getLiveDateSnapshot,
    () => ""
  );

  const latestReadingHref = useSyncExternalStore(
    subscribeStorageOnly,
    getLatestReadingHrefSnapshot,
    () => ""
  );

  const rawFavorites = useSyncExternalStore(
    subscribeFavorites,
    getFavoritesRawSnapshot,
    getFavoritesServerSnapshot
  );
  const favorites = useMemo(() => parseFavorites(rawFavorites), [rawFavorites]);

  const savedItems = useMemo(() => {
    const byId = new Map(savedPostCatalog.map((item) => [item.id, item]));
    return favorites
      .map((id) => byId.get(id))
      .filter((item): item is HeaderSavedPostItem => Boolean(item));
  }, [favorites, savedPostCatalog]);

  const categories =
    catalogCategories && catalogCategories.length > 0
      ? catalogCategories.slice(0, 4)
      : DEFAULT_CATEGORIES;

  const { scrollYProgress } = useScroll();
  const progressScale = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 30,
    restDelta: 0.001,
  });

  // Scroll threshold 32px (top solid 68px -> scrolled translucent 60px + blur 12px)
  useEffect(() => {
    let rafId = 0;
    const sync = () => {
      rafId = 0;
      const y = window.scrollY;
      const next = scrolledRef.current ? y > 16 : y > 32;
      if (next !== scrolledRef.current) {
        scrolledRef.current = next;
        setScrolled(next);
      }
    };
    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(sync);
      }
    };
    sync();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  useEffect(() => {
    const anyOpen = menuOpen || searchOpen || savedOpen;
    setOverlayOpen(anyOpen);

    if (anyOpen) {
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      stopSmoothScroll();
      return () => {
        document.body.style.overflow = prevOverflow;
        startSmoothScroll();
        setOverlayOpen(false);
      };
    }
  }, [
    menuOpen,
    searchOpen,
    savedOpen,
    stopSmoothScroll,
    startSmoothScroll,
    setOverlayOpen,
  ]);

  // Tutup dropdown katalog saat klik di luar
  useEffect(() => {
    if (!catalogOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!catalogMenuRef.current?.contains(e.target as Node)) {
        setCatalogOpen(false);
      }
    };
    window.addEventListener("pointerdown", onPointerDown);
    return () => window.removeEventListener("pointerdown", onPointerDown);
  }, [catalogOpen]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
      const isEditable =
        tag === "input" ||
        tag === "textarea" ||
        tag === "select" ||
        (e.target as HTMLElement | null)?.isContentEditable;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setMenuOpen(false);
        setSavedOpen(false);
        setCatalogOpen(false);
        setSearchOpen((prev) => !prev);
      } else if (
        e.key === "/" &&
        !isEditable &&
        !searchOpen &&
        !menuOpen &&
        !savedOpen
      ) {
        e.preventDefault();
        setSearchOpen(true);
      } else if (e.key === "Escape") {
        setSearchOpen(false);
        setMenuOpen(false);
        setSavedOpen(false);
        setCatalogOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [searchOpen, menuOpen, savedOpen]);

  useEffect(() => {
    if (!searchOpen) return;
    const timer = window.setTimeout(() => {
      searchInputRef.current?.focus();
    }, 80);
    return () => window.clearTimeout(timer);
  }, [searchOpen]);

  const isActive = (href: string) => {
    if (href === "/#feed-suka-cerita") return false;
    return href === "/" ? pathname === "/" : pathname.startsWith(href);
  };

  function handleNavClick(
    e: React.MouseEvent<HTMLAnchorElement>,
    href: string
  ) {
    setMenuOpen(false);
    setCatalogOpen(false);
    if (href === "/#feed-suka-cerita" && pathname === "/") {
      e.preventDefault();
      scrollTo("#feed-suka-cerita", { offset: -72 });
    }
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    searchInputRef.current?.blur();
    const q = searchQuery.trim();
    setSearchOpen(false);
    setSearchQuery("");
    router.push(q ? `/katalog?cari=${encodeURIComponent(q)}` : "/katalog");
  }

  function removeFavorite(postId: string) {
    const next = favorites.filter((id) => id !== postId);
    try {
      window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(next));
      window.dispatchEvent(new Event(FAVORITES_EVENT));
    } catch {
      // ignore
    }
  }

  function openCatalogHover() {
    window.clearTimeout(catalogCloseTimerRef.current);
    setCatalogOpen(true);
  }

  function closeCatalogHoverDelayed() {
    window.clearTimeout(catalogCloseTimerRef.current);
    catalogCloseTimerRef.current = window.setTimeout(() => {
      setCatalogOpen(false);
    }, 140);
  }

  return (
    <>
      {/* LAPIS ATAS — Utility / Colophon Strip (32px, solid #EFE9DD / #1D1A17, tergulung alami saat scroll, hidden < 768px) */}
      <div
        style={{ backgroundColor: "var(--bg-strip)" }}
        className="hidden md:block relative z-40 h-8 border-b border-[var(--border-hairline)] text-[0.72rem] font-sans tabular-nums text-ink-soft"
      >
        <div className="site-container h-full grid grid-cols-3 items-center gap-3">
          <div className="truncate font-medium">
            Perpustakaan Pribadi · Edisi I
          </div>

          <div className="text-center text-ink-muted truncate">
            {liveDateLabel}
          </div>

          <div className="flex items-center justify-end gap-2.5 whitespace-nowrap">
            {instagramProfileUrl ? (
              <a
                href={instagramProfileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-0.5 hover:text-terracotta transition-colors"
              >
                <span>{instagramUsername}</span>
                <ArrowUpRight className="w-3 h-3 opacity-80" />
              </a>
            ) : (
              <Link
                href="/#feed-suka-cerita"
                onClick={(e) => handleNavClick(e, "/#feed-suka-cerita")}
                className="inline-flex items-center gap-0.5 hover:text-terracotta transition-colors"
              >
                <span>{instagramUsername}</span>
                <ArrowUpRight className="w-3 h-3 opacity-80" />
              </Link>
            )}

            <span
              aria-hidden="true"
              className="w-px h-3 bg-[var(--border-hairline)]"
            />

            {latestReadingHref ? (
              <Link
                href={latestReadingHref}
                onClick={(e) => handleNavClick(e, latestReadingHref)}
                className="font-medium text-terracotta hover:underline"
              >
                Lanjutkan Baca
              </Link>
            ) : (
              <Link
                href="/kontak"
                className="hover:text-terracotta transition-colors"
              >
                Kontak
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* LAPIS UTAMA — Main Sticky Navigation Bar (tinggi reservasi 68px agar zero layout shift) */}
      <div className="sticky top-0 z-40 md:h-[68px]">
        <header
          style={{
            backgroundColor: scrolled ? "var(--bg-header)" : "var(--bg-paper)",
            backdropFilter: scrolled ? "blur(12px)" : "none",
            WebkitBackdropFilter: scrolled ? "blur(12px)" : "none",
            borderBottomColor: "var(--border-hairline)",
            boxShadow: scrolled ? "var(--nav-shadow-scrolled)" : "none",
          }}
          className="relative w-full pt-[env(safe-area-inset-top)] border-b transition-[background-color,box-shadow,backdrop-filter] duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
        >
          <div
            className={`site-container flex items-center justify-between gap-3 transition-[height] duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
              scrolled ? "h-[56px] md:h-[60px]" : "h-[60px] md:h-[68px]"
            }`}
          >
            {/* KIRI: Monogram SC Cetak + Masthead Bertingkat */}
            <Link
              href="/"
              onClick={() => {
                setMenuOpen(false);
                setCatalogOpen(false);
              }}
              className="group flex items-center gap-2.5 shrink-0 whitespace-nowrap py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta/60 rounded-[4px]"
            >
              {settings.logo_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={settings.logo_url}
                  alt={settings.site_name}
                  className="h-8 w-auto max-w-[140px] object-contain shrink-0"
                />
              ) : (
                <>
                  {/* Monogram SC 34x34px solid #FFFDF9, border #C9BFAE, garis aksen kiri #965B48 */}
                  <span
                    aria-hidden="true"
                    style={{ borderColor: "var(--shelf-rule)" }}
                    className="relative inline-flex items-center justify-center w-[34px] h-[34px] rounded-[4px] bg-[var(--bg-surface)] border border-l-2 border-l-terracotta group-hover:border-terracotta transition-colors duration-200 shrink-0"
                  >
                    <span className="font-serif italic font-semibold text-[1.12rem] leading-none text-ink tracking-[-0.02em]">
                      SC
                    </span>
                  </span>

                  {/* Teks bertingkat: Suka Cerita + oleh Ahmad Farel */}
                  <span className="flex flex-col justify-center">
                    <span className="font-serif font-semibold text-[1.35rem] sm:text-[1.5rem] leading-none tracking-[-0.015em] text-ink whitespace-nowrap">
                      {settings.site_name}
                    </span>
                    <span className="hidden min-[1200px]:block font-serif italic text-[0.78rem] leading-tight text-ink-soft mt-0.5 whitespace-nowrap">
                      oleh {settings.author_name}
                    </span>
                  </span>
                </>
              )}
            </Link>

            {/* TENGAH: 5 Menu Sejajar + Mega-Dropdown Katalog */}
            <nav
              aria-label="Navigasi utama"
              className="hidden md:flex items-center gap-1 lg:gap-2 xl:gap-3 h-full shrink-0"
            >
              {LINKS.map((link) => {
                const active = isActive(link.href);

                if (link.hasDropdown) {
                  return (
                    <div
                      key={link.href}
                      ref={catalogMenuRef}
                      onMouseEnter={openCatalogHover}
                      onMouseLeave={closeCatalogHoverDelayed}
                      className="relative h-full flex items-center"
                    >
                      <div className="relative h-full flex items-center">
                        <Link
                          href={link.href}
                          onClick={() => setCatalogOpen(false)}
                          onFocus={() => setCatalogOpen(true)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[4px] text-[0.86rem] font-medium whitespace-nowrap transition-colors hover:bg-[var(--bg-subtle)] ${
                            active || catalogOpen
                              ? "text-ink"
                              : "text-ink-soft hover:text-ink"
                          }`}
                        >
                          <span>{link.label}</span>
                          <ChevronDown
                            className={`w-[11px] h-[11px] stroke-[2] text-ink-muted transition-transform duration-200 ${
                              catalogOpen ? "rotate-180 text-terracotta" : ""
                            }`}
                          />
                        </Link>

                        {active && (
                          <motion.span
                            layoutId="masthead-ink-underline"
                            transition={{
                              duration: 0.3,
                              ease: [0.22, 1, 0.36, 1],
                            }}
                            className="absolute bottom-0 left-2 right-2 h-[2px] bg-terracotta"
                          />
                        )}
                      </div>

                      {/* Mega-Dropdown Katalog 2x2 Solid #FFFDF9 (~480px) */}
                      <AnimatePresence>
                        {catalogOpen && (
                          <motion.div
                            initial={{ opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: 4 }}
                            transition={{
                              duration: 0.18,
                              ease: [0.22, 1, 0.36, 1],
                            }}
                            style={{
                              backgroundColor: "var(--bg-dropdown)",
                            }}
                            className="absolute top-full left-1/2 -translate-x-1/2 mt-1.5 w-[480px] rounded-[6px] border border-[var(--border-hairline)] shadow-[var(--shadow-paper)] p-3 z-50"
                          >
                            <div className="grid grid-cols-2 gap-1.5">
                              {categories.map((cat) => {
                                const desc =
                                  GENRE_MAP[cat.slug]?.shortDesc ||
                                  cat.description ||
                                  `Koleksi ${cat.name.toLowerCase()}.`;
                                return (
                                  <Link
                                    key={cat.slug}
                                    href={`/katalog?kategori=${cat.slug}`}
                                    onClick={() => setCatalogOpen(false)}
                                    className="group/cat flex flex-col justify-between gap-1.5 p-3 rounded-[4px] border border-transparent hover:border-[var(--border-hairline)] hover:bg-[var(--bg-subtle)] transition-colors"
                                  >
                                    <div className="flex items-baseline justify-between gap-2">
                                      <span className="font-serif text-[1.15rem] font-semibold text-ink group-hover/cat:text-terracotta transition-colors">
                                        {cat.name}
                                      </span>
                                      <span className="font-sans text-[10.5px] font-medium tabular-nums text-ink-muted">
                                        {formatTwoDigit(cat.publishedCount)}{" "}
                                        karya
                                      </span>
                                    </div>
                                    <span className="text-[12px] text-ink-soft leading-snug line-clamp-1">
                                      {desc}
                                    </span>
                                  </Link>
                                );
                              })}
                            </div>

                            <div className="mt-2 pt-2.5 px-2 border-t border-[var(--border-hairline)] flex items-center justify-between text-xs">
                              <span className="text-ink-muted">
                                Seluruh arsip tulisan Ahmad Farel
                              </span>
                              <Link
                                href="/katalog"
                                onClick={() => setCatalogOpen(false)}
                                className="inline-flex items-center gap-1 font-medium text-terracotta hover:underline"
                              >
                                <span>Buka Katalog</span>
                                <ArrowRight className="w-3.5 h-3.5" />
                              </Link>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  );
                }

                return (
                  <div
                    key={link.href}
                    className="relative h-full flex items-center"
                  >
                    <Link
                      href={link.href}
                      onClick={(e) => handleNavClick(e, link.href)}
                      className={`inline-flex items-center px-2.5 py-1.5 rounded-[4px] text-[0.86rem] font-medium whitespace-nowrap transition-colors hover:bg-[var(--bg-subtle)] ${
                        active ? "text-ink" : "text-ink-soft hover:text-ink"
                      }`}
                    >
                      {link.label !== link.compactLabel ? (
                        <>
                          <span className="hidden min-[1200px]:inline">
                            {link.label}
                          </span>
                          <span className="min-[1200px]:hidden">
                            {link.compactLabel}
                          </span>
                        </>
                      ) : (
                        <span>{link.label}</span>
                      )}
                    </Link>

                    {active && (
                      <motion.span
                        layoutId="masthead-ink-underline"
                        transition={{
                          duration: 0.3,
                          ease: [0.22, 1, 0.36, 1],
                        }}
                        className="absolute bottom-0 left-2 right-2 h-[2px] bg-terracotta"
                      />
                    )}
                  </div>
                );
              })}
            </nav>

            {/* KANAN: Klaster Utilitas Seragam (36px, radius 5px, DM Sans, latar #FFFDF9) */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  triggerMicroHaptic(6);
                  setMenuOpen(false);
                  setSavedOpen(false);
                  setCatalogOpen(false);
                  setSearchOpen(true);
                }}
                aria-label="Cari karya"
                title="Cari karya (⌘K)"
                className="group inline-flex items-center justify-center gap-2 min-w-[36px] h-[36px] px-2.5 sm:px-3 rounded-[5px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] hover:border-terracotta/55 active:scale-[0.97] text-ink-soft hover:text-ink font-sans text-[13px] font-medium whitespace-nowrap shrink-0 transition-[background-color,border-color,color] duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta/60"
              >
                <Search className="w-[15px] h-[15px] stroke-[1.75] text-ink-soft group-hover:text-terracotta transition-colors duration-200 shrink-0" />
                <span className="hidden min-[1200px]:inline whitespace-nowrap">
                  Cari Karya
                </span>
                <kbd className="hidden min-[1200px]:inline font-sans text-[11px] font-medium tabular-nums text-ink-muted pl-1.5 border-l border-[var(--border-hairline)] whitespace-nowrap">
                  ⌘K
                </kbd>
              </button>

              <span
                aria-hidden="true"
                className="hidden md:block w-px h-[18px] bg-[var(--border-hairline)] mx-0.5"
              />

              {/* Tombol Tersimpan (lencana angka nyata hanya jika savedIds > 0) */}
              <button
                type="button"
                onClick={() => {
                  triggerMicroHaptic(6);
                  setMenuOpen(false);
                  setSearchOpen(false);
                  setCatalogOpen(false);
                  setSavedOpen(true);
                }}
                aria-label={
                  favorites.length > 0
                    ? `Tersimpan (${favorites.length} favorit)`
                    : "Daftar tersimpan"
                }
                title="Tersimpan"
                className="group relative inline-flex items-center justify-center gap-1.5 min-w-[36px] h-[36px] px-2.5 rounded-[5px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] hover:border-terracotta/55 active:scale-[0.97] text-ink-soft hover:text-ink font-sans text-[13px] font-medium whitespace-nowrap shrink-0 transition-[background-color,border-color,color] duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta/60"
              >
                <Bookmark
                  className={`w-[15px] h-[15px] stroke-[1.75] shrink-0 transition-colors ${
                    favorites.length > 0
                      ? "text-terracotta fill-terracotta/15"
                      : "text-ink-soft group-hover:text-terracotta"
                  }`}
                />
                <span className="hidden min-[1200px]:inline whitespace-nowrap">
                  Tersimpan
                </span>
                {favorites.length > 0 && (
                  <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-terracotta text-[#F7F4EC] font-sans text-[10px] font-semibold tabular-nums leading-none">
                    {favorites.length}
                  </span>
                )}
              </button>

              <ThemeToggle />

              <button
                type="button"
                onClick={() => {
                  triggerMicroHaptic(6);
                  setSavedOpen(false);
                  setMenuOpen((prev) => !prev);
                }}
                aria-label={
                  menuOpen ? "Tutup menu navigasi" : "Buka menu navigasi"
                }
                aria-expanded={menuOpen}
                className="md:hidden inline-flex items-center justify-center w-[36px] h-[36px] rounded-[5px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] active:scale-[0.96] text-ink shrink-0 transition-transform cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta/60"
              >
                {menuOpen ? (
                  <X className="w-[17px] h-[17px]" />
                ) : (
                  <span
                    aria-hidden="true"
                    className="flex flex-col items-end gap-[4.5px] w-4"
                  >
                    <span className="block w-4 h-[1.5px] bg-current" />
                    <span className="block w-3 h-[1.5px] bg-current" />
                    <span className="block w-4 h-[1.5px] bg-current" />
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Baris Kedua Mobile (< 768px): 5 menu geser horizontal tanpa scrollbar */}
          <nav
            aria-label="Navigasi cepat ponsel"
            className="md:hidden border-t border-[var(--border-hairline)] overflow-x-auto scrollbar-none"
          >
            <div className="site-container flex items-center gap-5 h-10 whitespace-nowrap">
              {LINKS.map((link) => {
                const active = isActive(link.href);
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={(e) => handleNavClick(e, link.href)}
                    className={`relative h-full inline-flex items-center whitespace-nowrap shrink-0 text-xs font-medium tracking-[0.01em] transition-colors ${
                      active
                        ? "text-terracotta"
                        : "text-ink-soft hover:text-ink"
                    }`}
                  >
                    <span>{link.compactLabel}</span>
                    {active && (
                      <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-terracotta" />
                    )}
                  </Link>
                );
              })}
            </div>
          </nav>

          {/* Garis Progres Scroll 2px #965B48 menempel tepat di tepi bawah Lapis Utama */}
          <motion.div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-px left-0 right-0 h-[2px] origin-left bg-terracotta/80"
            style={{ scaleX: progressScale }}
          />
        </header>
      </div>

      {/* Drawer Tersimpan (Favorit Lokal) */}
      <AnimatePresence>
        {savedOpen && (
          <div className="fixed inset-0 z-50 flex justify-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setSavedOpen(false)}
              className="fixed inset-0 bg-black/45"
            />
            <motion.aside
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
              role="dialog"
              aria-modal="true"
              aria-label="Daftar postingan tersimpan"
              style={{ backgroundColor: "var(--bg-dropdown)" }}
              className="relative z-10 w-[88vw] max-w-[380px] min-h-[100dvh] h-full border-l border-[var(--border-hairline)] flex flex-col justify-between overflow-y-auto editorial-scroll pt-[env(safe-area-inset-top)] pb-[calc(1.25rem+env(safe-area-inset-bottom))]"
            >
              <div>
                <div className="h-[58px] px-5 border-b border-[var(--border-hairline)] flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Bookmark className="w-4 h-4 text-terracotta" />
                    <span className="font-serif text-lg font-semibold text-ink">
                      Tersimpan
                    </span>
                    {favorites.length > 0 && (
                      <span className="text-xs text-ink-muted tabular-nums">
                        ({favorites.length})
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setSavedOpen(false)}
                    aria-label="Tutup daftar tersimpan"
                    className="inline-flex items-center justify-center w-8 h-8 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-ink-soft hover:text-ink cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="p-5">
                  {savedItems.length === 0 ? (
                    <div className="py-10 text-center space-y-2">
                      <p className="font-serif italic text-lg text-ink">
                        Belum ada yang disimpan.
                      </p>
                      <p className="text-xs text-ink-soft leading-relaxed max-w-[28ch] mx-auto">
                        Klik tombol Simpan di dalam postingan Feed Suka Cerita
                        untuk menyimpannya di peramban Anda.
                      </p>
                    </div>
                  ) : (
                    <ul className="divide-y divide-[var(--border-hairline)]">
                      {savedItems.map((item) => (
                        <li key={item.id} className="py-3.5 first:pt-0">
                          <div className="flex items-start justify-between gap-3">
                            <Link
                              href={
                                item.linkedWorkSlug
                                  ? `/karya/${item.linkedWorkSlug}`
                                  : "/#feed-suka-cerita"
                              }
                              onClick={(e) => {
                                setSavedOpen(false);
                                if (!item.linkedWorkSlug && pathname === "/") {
                                  e.preventDefault();
                                  scrollTo("#feed-suka-cerita", {
                                    offset: -72,
                                  });
                                }
                              }}
                              className="min-w-0 flex-1 space-y-1 group"
                            >
                              <span className="block text-[10px] font-medium uppercase tracking-[0.11em] text-terracotta">
                                {item.highlightGroup}
                              </span>
                              <p className="font-serif text-base font-semibold text-ink group-hover:text-terracotta transition-colors truncate">
                                {item.title}
                              </p>
                              <p className="text-xs text-ink-soft line-clamp-2 leading-relaxed">
                                {item.excerpt}
                              </p>
                            </Link>
                            <button
                              type="button"
                              onClick={() => removeFavorite(item.id)}
                              aria-label={`Hapus ${item.title} dari tersimpan`}
                              className="p-1.5 rounded-[4px] text-ink-muted hover:text-terracotta hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              <div className="px-5 py-4 border-t border-[var(--border-hairline)] text-xs text-ink-muted">
                Daftar favorit disimpan lokal di peramban ini.
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Editorial Mobile Navigation Drawer */}
      <AnimatePresence>
        {menuOpen && (
          <div className="md:hidden fixed inset-0 z-50 flex justify-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setMenuOpen(false)}
              className="fixed inset-0 bg-black/45"
            />

            <motion.aside
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
              role="dialog"
              aria-modal="true"
              aria-label="Menu navigasi halaman"
              className="relative z-10 w-[86vw] max-w-[360px] min-h-[100dvh] h-full bg-cream border-l border-border-warm flex flex-col justify-between overflow-y-auto overscroll-contain pt-[env(safe-area-inset-top)] pb-[calc(1.25rem+env(safe-area-inset-bottom))]"
            >
              <div>
                <div className="h-[56px] px-5 border-b border-border-warm flex items-center justify-between">
                  <span className="editorial-meta text-terracotta">
                    Daftar Halaman
                  </span>
                  <button
                    type="button"
                    onClick={() => setMenuOpen(false)}
                    aria-label="Tutup menu"
                    className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-[4px] border border-border-warm bg-paper text-ink active:scale-[0.96] cursor-pointer"
                  >
                    <X className="w-[18px] h-[18px]" />
                  </button>
                </div>

                <nav className="px-5 pt-4">
                  <ul className="divide-y divide-border-warm border-b border-border-warm">
                    {LINKS.map((link, idx) => {
                      const active = isActive(link.href);
                      return (
                        <motion.li
                          key={link.href}
                          initial={{ opacity: 0, x: 18 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{
                            duration: 0.26,
                            delay: 0.04 + idx * 0.045,
                            ease: [0.22, 1, 0.36, 1],
                          }}
                        >
                          <Link
                            href={link.href}
                            onClick={(e) => handleNavClick(e, link.href)}
                            className={`flex items-baseline justify-between py-4 active:bg-[var(--surface-hover)] transition-colors ${
                              active ? "text-terracotta" : "text-ink"
                            }`}
                          >
                            <span className="flex items-baseline gap-3.5">
                              <span className="editorial-meta text-[11px] text-ink-muted">
                                {link.num}
                              </span>
                              <span className="font-serif text-2xl font-semibold">
                                {link.label}
                              </span>
                            </span>
                            {active && (
                              <span className="w-2 h-2 rounded-full bg-terracotta shrink-0" />
                            )}
                          </Link>
                        </motion.li>
                      );
                    })}
                  </ul>
                </nav>
              </div>

              <div className="px-5 py-6 border-t border-border-warm bg-band/60 space-y-3">
                <p className="font-serif italic text-sm text-ink-soft">
                  {settings.site_name} oleh {settings.author_name}
                </p>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Link
                    href="/admin/login"
                    onClick={() => setMenuOpen(false)}
                    className="editorial-meta text-[10px] text-ink-muted hover:text-terracotta py-1.5 inline-flex"
                  >
                    Ruang Redaksi (Admin)
                  </Link>
                  <span className="editorial-meta text-[10px] text-ink-muted">
                    Cerpen · Novel · Puisi · Buku
                  </span>
                </div>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Quick Search Bottom Sheet / Dialog */}
      <AnimatePresence>
        {searchOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 flex items-end md:items-start justify-center bg-black/45 md:px-4 md:pt-24"
            onClick={() => setSearchOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, y: 24, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.98 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-modal="true"
              aria-label="Pencarian katalog"
              style={{ backgroundColor: "var(--bg-dropdown)" }}
              className="w-full md:max-w-lg border-t md:border border-[var(--border-hairline)] rounded-t-[8px] md:rounded-[6px] px-5 pt-3 md:pt-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] md:pb-5 overscroll-contain shadow-[var(--shadow-paper)]"
            >
              <div
                aria-hidden="true"
                className="md:hidden w-10 h-1 rounded-full bg-border-strong mx-auto mb-4"
              />

              <form onSubmit={handleSearchSubmit} className="space-y-5">
                <div className="flex items-center gap-3 border-b border-[var(--border-hairline)] pb-3">
                  <Search className="w-4 h-4 text-terracotta shrink-0" />
                  <input
                    ref={searchInputRef}
                    type="search"
                    enterKeyHint="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari judul karya, tema, atau kata kunci..."
                    className="flex-1 bg-transparent text-base text-ink placeholder:text-ink-muted focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setSearchOpen(false)}
                    aria-label="Tutup pencarian"
                    className="inline-flex items-center justify-center min-w-[36px] min-h-[36px] text-ink-muted hover:text-ink cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-2.5">
                  <p className="editorial-meta text-ink-muted">
                    Indeks Rak Cepat
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {categories.map((cat, idx) => (
                      <Link
                        key={cat.slug}
                        href={`/katalog?kategori=${cat.slug}`}
                        onClick={() => {
                          triggerMicroHaptic(6);
                          setSearchOpen(false);
                        }}
                        className="flex items-baseline gap-2 px-3 min-h-[44px] items-center rounded-[4px] border border-[var(--border-hairline)] bg-cream hover:border-terracotta active:scale-[0.97] text-xs text-ink transition-all"
                      >
                        <span className="font-sans text-[11px] font-medium tabular-nums text-ink-muted">
                          {formatTwoDigit(idx + 1)}
                        </span>
                        <span className="font-serif text-base font-medium">
                          {cat.name}
                        </span>
                      </Link>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-[var(--border-hairline)]">
                  <span className="editorial-meta text-[10px] text-ink-muted hidden md:inline">
                    ESC untuk tutup · Tekan / untuk cari
                  </span>
                  <button
                    type="submit"
                    style={{
                      backgroundColor: "var(--btn-bg)",
                      color: "var(--btn-text)",
                    }}
                    className="w-full md:w-auto min-h-[46px] md:min-h-[38px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-[5px] hover:opacity-90 active:scale-[0.97] text-xs font-medium tracking-wide transition-all cursor-pointer"
                  >
                    <span>Telusuri Katalog</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
