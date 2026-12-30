"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion, useScroll, useSpring } from "framer-motion";
import { ArrowRight, Search, X } from "lucide-react";
import type { SiteSettings } from "@/types/database";
import { ThemeToggle } from "@/components/public/ThemeToggle";
import { useSmoothScroll } from "@/components/SmoothScrollProvider";
import { triggerMicroHaptic } from "@/lib/haptics";

const LINKS = [
  { num: "01", href: "/", label: "Beranda", shortLabel: "Beranda" },
  {
    num: "02",
    href: "/#feed-suka-cerita",
    label: "Feed IG",
    shortLabel: "Feed IG",
  },
  { num: "03", href: "/katalog", label: "Katalog", shortLabel: "Katalog" },
  {
    num: "04",
    href: "/tentang",
    label: "Tentang Penulis",
    shortLabel: "Tentang",
  },
  { num: "05", href: "/kontak", label: "Kontak", shortLabel: "Kontak" },
];

const QUICK_CATEGORIES = [
  { num: "01", label: "Cerpen", slug: "cerpen" },
  { num: "02", label: "Novel", slug: "novel" },
  { num: "03", label: "Puisi", slug: "puisi" },
  { num: "04", label: "Buku", slug: "buku" },
];

export function PublicHeader({ settings }: { settings: SiteSettings }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    stop: stopSmoothScroll,
    start: startSmoothScroll,
    setOverlayOpen,
    scrollTo,
  } = useSmoothScroll();

  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const scrolledRef = useRef(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const { scrollYProgress } = useScroll();
  const progressScale = useSpring(scrollYProgress, {
    stiffness: 220,
    damping: 30,
    restDelta: 0.001,
  });

  useEffect(() => {
    let rafId = 0;
    const sync = () => {
      rafId = 0;
      const next = window.scrollY > 12;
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
    const anyOpen = menuOpen || searchOpen;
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
  }, [menuOpen, searchOpen, stopSmoothScroll, startSmoothScroll, setOverlayOpen]);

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
        setSearchOpen((prev) => !prev);
      } else if (e.key === "/" && !isEditable && !searchOpen && !menuOpen) {
        e.preventDefault();
        setSearchOpen(true);
      } else if (e.key === "Escape") {
        setSearchOpen(false);
        setMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [searchOpen, menuOpen]);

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

  return (
    <>
      {/* Scroll Progress Hairline 2px */}
      <motion.div
        aria-hidden="true"
        className="fixed top-0 left-0 right-0 z-50 h-[2px] origin-left bg-terracotta"
        style={{ scaleX: progressScale }}
      />

      <header
        style={
          scrolled
            ? {
                backgroundColor: "var(--bg-header)",
                backdropFilter: "blur(10px)",
                WebkitBackdropFilter: "blur(10px)",
              }
            : { backgroundColor: "var(--bg-paper)" }
        }
        className={`sticky top-0 z-40 pt-[env(safe-area-inset-top)] border-b transition-[background-color,border-color] duration-200 ${
          scrolled ? "border-border-warm" : "border-border-warm/60"
        }`}
      >
        <div className="site-container h-[56px] sm:h-[60px] md:h-[66px] flex items-center justify-between gap-3">
          {/* Masthead Wordmark */}
          <Link
            href="/"
            onClick={() => setMenuOpen(false)}
            className="flex items-baseline gap-2 min-w-0 group"
          >
            {settings.logo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={settings.logo_url}
                alt={settings.site_name}
                className="h-7 sm:h-8 w-auto max-w-[136px] object-contain"
              />
            ) : (
              <>
                <span className="font-serif text-[1.45rem] sm:text-[1.75rem] font-semibold tracking-[-0.01em] text-ink group-hover:text-terracotta transition-colors truncate">
                  {settings.site_name}
                </span>
                <span className="hidden min-[420px]:inline font-serif italic text-[13px] text-ink-soft truncate">
                  oleh {settings.author_name}
                </span>
              </>
            )}
          </Link>

          {/* Desktop Navigation — Garis bawah aktif halus (scaleX / layoutId) */}
          <nav
            aria-label="Navigasi utama"
            className="hidden md:flex items-center gap-6 lg:gap-7 h-full"
          >
            {LINKS.map((link) => {
              const active = isActive(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={(e) => handleNavClick(e, link.href)}
                  className={`relative h-full inline-flex items-center text-[13px] tracking-[0.015em] transition-colors ${
                    active
                      ? "text-ink font-medium"
                      : "text-ink-soft hover:text-ink"
                  }`}
                >
                  <span>{link.label}</span>
                  {active && (
                    <motion.span
                      layoutId="masthead-ink-underline"
                      transition={{
                        duration: 0.34,
                        ease: [0.22, 1, 0.36, 1],
                      }}
                      className="absolute bottom-0 left-0 right-0 h-[1.5px] bg-terracotta origin-left"
                    />
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Sisi Kanan: Cari Karya ⌘K & Mode Malam */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                triggerMicroHaptic(6);
                setMenuOpen(false);
                setSearchOpen(true);
              }}
              aria-label="Cari karya"
              className="inline-flex items-center justify-center gap-2 min-w-[42px] min-h-[40px] md:min-h-[36px] md:min-w-0 px-2.5 py-1.5 rounded-[4px] border border-border-warm bg-paper hover:border-border-strong active:scale-[0.97] text-ink-soft hover:text-ink text-xs transition-all cursor-pointer"
            >
              <Search className="w-[17px] h-[17px] md:w-3.5 md:h-3.5 text-terracotta" />
              <span className="hidden md:inline">Cari Karya</span>
              <kbd className="hidden lg:inline font-mono text-[10px] text-ink-muted pl-1.5 border-l border-border-warm">
                ⌘K
              </kbd>
            </button>

            <ThemeToggle />

            <button
              type="button"
              onClick={() => {
                triggerMicroHaptic(6);
                setMenuOpen((prev) => !prev);
              }}
              aria-label={menuOpen ? "Tutup menu navigasi" : "Buka menu navigasi"}
              aria-expanded={menuOpen}
              className="md:hidden inline-flex items-center justify-center min-w-[40px] min-h-[40px] rounded-[4px] border border-border-warm bg-paper active:scale-[0.96] text-ink transition-transform cursor-pointer"
            >
              {menuOpen ? (
                <X className="w-[17px] h-[17px]" />
              ) : (
                <span
                  aria-hidden="true"
                  className="flex flex-col items-end gap-[5px] w-4"
                >
                  <span className="block w-4 h-[1.5px] bg-current" />
                  <span className="block w-3 h-[1.5px] bg-current" />
                  <span className="block w-4 h-[1.5px] bg-current" />
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Bar Navigasi Mobile Satu Baris Horizontal (360px rapi tanpa terpotong/menumpuk) */}
        <nav
          aria-label="Navigasi cepat ponsel"
          className="md:hidden border-t border-border-warm/60 overflow-x-auto scrollbar-none"
        >
          <div className="site-container flex items-center gap-5 h-10 whitespace-nowrap">
            {LINKS.map((link) => {
              const active = isActive(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={(e) => handleNavClick(e, link.href)}
                  className={`relative h-full inline-flex items-center text-xs tracking-[0.015em] shrink-0 transition-colors ${
                    active
                      ? "text-terracotta font-medium"
                      : "text-ink-soft hover:text-ink"
                  }`}
                >
                  <span>{link.shortLabel}</span>
                  {active && (
                    <span className="absolute bottom-0 left-0 right-0 h-[1.5px] bg-terracotta" />
                  )}
                </Link>
              );
            })}
          </div>
        </nav>
      </header>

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
              className="w-full md:max-w-lg bg-paper border-t md:border border-border-warm rounded-t-[8px] md:rounded-[6px] px-5 pt-3 md:pt-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] md:pb-5 overscroll-contain shadow-[var(--shadow-paper)]"
            >
              <div
                aria-hidden="true"
                className="md:hidden w-10 h-1 rounded-full bg-border-strong mx-auto mb-4"
              />

              <form onSubmit={handleSearchSubmit} className="space-y-5">
                <div className="flex items-center gap-3 border-b border-border-warm pb-3">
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
                    {QUICK_CATEGORIES.map((cat) => (
                      <Link
                        key={cat.slug}
                        href={`/katalog?kategori=${cat.slug}`}
                        onClick={() => {
                          triggerMicroHaptic(6);
                          setSearchOpen(false);
                        }}
                        className="flex items-baseline gap-2 px-3 min-h-[44px] items-center rounded-[4px] border border-border-warm bg-cream hover:border-terracotta active:scale-[0.97] text-xs text-ink transition-all"
                      >
                        <span className="font-mono text-[10px] text-ink-muted">
                          {cat.num}
                        </span>
                        <span className="font-serif text-base font-medium">
                          {cat.label}
                        </span>
                      </Link>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-border-warm">
                  <span className="editorial-meta text-[10px] text-ink-muted hidden md:inline">
                    ESC untuk tutup · Tekan / untuk cari
                  </span>
                  <button
                    type="submit"
                    style={{
                      backgroundColor: "var(--btn-bg)",
                      color: "var(--btn-text)",
                    }}
                    className="w-full md:w-auto min-h-[46px] md:min-h-[38px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-[4px] hover:opacity-90 active:scale-[0.97] text-xs font-medium tracking-wide transition-all cursor-pointer"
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
