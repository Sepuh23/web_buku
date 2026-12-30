"use client";

import { useMemo, useRef, useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import { motion } from "framer-motion";
import { ArrowRight, ArrowUpRight, Layers, Play } from "lucide-react";
import type { FeedPost, InstagramSettings } from "@/types/database";
import { formatIndonesianDate } from "@/lib/slug";
import { triggerMicroHaptic } from "@/lib/haptics";

// Lazy-load PostViewer (+ seluruh 4 reading engine) HANYA saat pengunjung benar-benar membuka kartu
const PostViewer = dynamic(
  () =>
    import("@/components/public/PostViewer").then((m) => m.PostViewer),
  { ssr: false }
);

const INITIAL_FEED_BATCH = 6;

interface InstagramFeedSectionProps {
  settings: InstagramSettings;
  posts: FeedPost[];
  authorName: string;
  fallbackInstagramUrl?: string;
}

type FeedTabId = "all" | "post" | "reels" | "carousel" | "quote";
type CardEditorialType = "novel" | "puisi" | "reels" | "carousel" | "cerpen";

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

function resolveCardEditorialType(post: FeedPost): CardEditorialType {
  if (post.mediaType === "VIDEO") return "reels";
  if (post.highlightGroup === "Novel") return "novel";
  if (post.highlightGroup === "Puisi") return "puisi";
  if (post.mediaType === "CAROUSEL_ALBUM" || post.slides.length > 1) {
    return "carousel";
  }
  return "cerpen";
}

export function InstagramFeedSection({
  settings,
  posts,
  authorName,
  fallbackInstagramUrl,
}: InstagramFeedSectionProps) {
  const [activeTab, setActiveTab] = useState<FeedTabId>("all");
  const [visibleCount, setVisibleCount] = useState(INITIAL_FEED_BATCH);
  const [activePostId, setActivePostId] = useState<string | null>(null);
  const [postDirection, setPostDirection] = useState<-1 | 1>(1);
  const lastTriggerRef = useRef<HTMLButtonElement | null>(null);

  const rawFavorites = useSyncExternalStore(
    subscribeFavorites,
    getFavoritesRawSnapshot,
    getFavoritesServerSnapshot
  );
  const favorites = useMemo(() => parseFavorites(rawFavorites), [rawFavorites]);

  function toggleFavorite(postId: string) {
    const next = favorites.includes(postId)
      ? favorites.filter((id) => id !== postId)
      : [...favorites, postId];
    try {
      window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(next));
      window.dispatchEvent(new Event(FAVORITES_EVENT));
    } catch {
      // Abaikan jika penyimpanan lokal dibatasi
    }
  }

  const profileUrl = settings.profile_url?.trim() || fallbackInstagramUrl || "";

  const availableTabs = useMemo(() => {
    const defs: Array<{
      id: FeedTabId;
      label: string;
      match: (p: FeedPost) => boolean;
    }> = [
      { id: "all", label: "Semua Post", match: () => true },
      {
        id: "post",
        label: "Postingan",
        match: (p) => p.mediaType === "IMAGE",
      },
      { id: "reels", label: "Reels", match: (p) => p.mediaType === "VIDEO" },
      {
        id: "carousel",
        label: "Carousel",
        match: (p) => p.mediaType === "CAROUSEL_ALBUM" || p.slides.length > 1,
      },
      {
        id: "quote",
        label: "Kutipan",
        match: (p) => p.mediaType === "QUOTE",
      },
    ];

    return defs.filter(
      (tab) => tab.id === "all" || posts.some((p) => tab.match(p))
    );
  }, [posts]);

  const effectiveTab: FeedTabId = availableTabs.some((t) => t.id === activeTab)
    ? activeTab
    : "all";

  const filteredPosts = useMemo(() => {
    switch (effectiveTab) {
      case "post":
        return posts.filter((p) => p.mediaType === "IMAGE");
      case "reels":
        return posts.filter((p) => p.mediaType === "VIDEO");
      case "carousel":
        return posts.filter(
          (p) => p.mediaType === "CAROUSEL_ALBUM" || p.slides.length > 1
        );
      case "quote":
        return posts.filter((p) => p.mediaType === "QUOTE");
      default:
        return posts;
    }
  }, [posts, effectiveTab]);

  const activePostIndex = activePostId
    ? filteredPosts.findIndex((p) => p.id === activePostId)
    : -1;
  const activePost =
    activePostIndex >= 0 ? filteredPosts[activePostIndex] : null;

  function handleCloseModal() {
    setActivePostId(null);
    window.setTimeout(() => {
      lastTriggerRef.current?.focus();
    }, 40);
  }

  return (
    <section
      id="feed-suka-cerita"
      className="relative z-[2] bg-[var(--bg-paper)] py-16 sm:py-22 scroll-mt-24 md:scroll-mt-20"
    >
      <div className="site-container">
        {/* Header Profil Mini Publik (100% bebas tombol admin) */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-4 min-w-0">
            <div className="w-13 h-13 sm:w-14 sm:h-14 rounded-full overflow-hidden border border-[var(--border-hairline)] bg-[var(--bg-surface)] flex items-center justify-center shrink-0">
              {settings.avatar_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={settings.avatar_url}
                  alt={settings.username}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="font-serif italic text-xl font-semibold text-ink tracking-tight">
                  SC
                </span>
              )}
            </div>

            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-ink tracking-[-0.01em]">
                  Feed <span className="italic font-normal">Suka Cerita</span>
                </h2>
                {profileUrl ? (
                  <a
                    href={profileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-sans text-xs font-medium text-terracotta hover:underline tracking-[0.02em]"
                  >
                    {settings.username || "@sukacerita"}
                  </a>
                ) : (
                  <span className="font-sans text-xs font-medium text-terracotta tracking-[0.02em]">
                    {settings.username || "@sukacerita"}
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-sm text-ink-soft leading-relaxed max-w-[54ch]">
                {settings.bio ||
                  "Potongan naskah, kutipan, dan arsip postingan Instagram karya Ahmad Farel."}
              </p>
            </div>
          </div>

          {profileUrl && (
            <a
              href={profileUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="self-start sm:self-auto inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-terracotta text-xs sm:text-sm font-medium text-ink hover:text-terracotta whitespace-nowrap shrink-0 transition-colors"
            >
              <span>Ikuti di Instagram</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
          )}
        </div>

        {/* Tab Filter */}
        {posts.length > 0 && availableTabs.length > 1 && (
          <div
            role="tablist"
            aria-label="Filter jenis postingan"
            className="mt-6 flex items-center gap-6 border-b border-[var(--border-hairline)] overflow-x-auto scrollbar-none"
          >
            {availableTabs.map((tab) => {
              const active = tab.id === effectiveTab;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    triggerMicroHaptic(6);
                    setActiveTab(tab.id);
                    setVisibleCount(INITIAL_FEED_BATCH);
                  }}
                  className={`relative pb-3 text-xs sm:text-[13.5px] whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? "text-ink font-medium"
                      : "text-ink-muted hover:text-ink"
                  }`}
                >
                  <span>{tab.label}</span>
                  {active && (
                    <motion.span
                      layoutId="feed-tab-underline"
                      transition={{
                        duration: 0.3,
                        ease: [0.22, 1, 0.36, 1],
                      }}
                      className="absolute bottom-0 left-0 right-0 h-[2px] bg-terracotta"
                    />
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* Grid Editorial: Desktop 3 kolom, Tablet 2 kolom, Mobile 1 kolom dengan gutter konsisten */}
        {filteredPosts.length === 0 ? (
          <div className="mt-6 py-10 border-y border-[var(--border-hairline)] text-center space-y-1.5">
            <p className="font-serif italic text-xl text-ink">
              Arsip feed sedang disiapkan.
            </p>
            <p className="text-xs sm:text-sm text-ink-soft">
              Potongan naskah dan pembaruan terbaru akan segera hadir di sini.
            </p>
          </div>
        ) : (
          <div className="mt-7 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
            {filteredPosts.slice(0, visibleCount).map((post, idx) => {
              const firstSlide = post.slides[0];
              const thumbUrl =
                post.thumbnailUrl ||
                firstSlide?.thumbnailUrl ||
                post.coverImageUrl ||
                firstSlide?.imageUrl;
              const isCarousel =
                post.mediaType === "CAROUSEL_ALBUM" || post.slides.length > 1;
              const cardType = resolveCardEditorialType(post);
              const topLabel =
                firstSlide?.sublabel || post.category || post.highlightGroup || "ARSIP";
              const quoteText = firstSlide?.quoteText || post.title || post.caption;
              const dateText = formatIndonesianDate(post.publishedAt);

              // Warna latar solid tiap variasi kartu
              const cardBgHex =
                thumbUrl
                  ? "#292720"
                  : cardType === "novel" || cardType === "reels"
                    ? "#294744"
                    : cardType === "puisi"
                      ? "#F6F2E9"
                      : cardType === "carousel"
                        ? "#FCFAF5"
                        : "#A45F4B";

              return (
                <motion.div
                  key={post.id}
                  initial={{ y: 14 }}
                  whileInView={{ y: 0 }}
                  viewport={{ once: true, amount: "some" }}
                  transition={{
                    duration: 0.46,
                    delay: (idx % 3) * 0.06,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className="relative"
                >
                  {/* Efek tepi tumpukan lembar kertas untuk Carousel */}
                  {isCarousel && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute -top-1.5 inset-x-3 h-2 rounded-t-[3px] border border-b-0 border-[var(--border-hairline)] bg-[var(--bg-subtle)]"
                    />
                  )}

                  <button
                    type="button"
                    onClick={(e) => {
                      lastTriggerRef.current = e.currentTarget;
                      triggerMicroHaptic(6);
                      setActivePostId(post.id);
                    }}
                    aria-label={`Buka postingan: ${post.caption.slice(0, 70)}`}
                    style={{ backgroundColor: cardBgHex }}
                    className="ig-card relative block w-full aspect-[4/5] rounded-[4px] overflow-hidden border border-[var(--border-hairline)] text-left shadow-[var(--shadow-card)] focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta cursor-pointer active:scale-[0.985]"
                  >
                    {/* Visual Utama 100% Solid Opaque — 5 Variasi Editorial Berdasarkan Tipe */}
                    <div className="ig-card-visual">
                      {thumbUrl ? (
                        <div className="relative w-full h-full">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={thumbUrl}
                            alt={
                              firstSlide?.alt ||
                              post.title ||
                              post.caption.slice(0, 100) ||
                              "Postingan Suka Cerita"
                            }
                            width={480}
                            height={600}
                            loading="lazy"
                            decoding="async"
                            className="w-full h-full object-cover"
                          />
                          {cardType === "reels" && (
                            <div className="absolute inset-0 bg-[#292720]/25 flex items-center justify-center">
                              <span className="inline-flex items-center justify-center w-12 h-12 rounded-full border border-[#FCFAF5]/80 bg-[#292720]/45 text-[#FCFAF5]">
                                <Play className="w-5 h-5 fill-current ml-0.5" />
                              </span>
                            </div>
                          )}
                        </div>
                      ) : cardType === "novel" ? (
                        /* B. NOVEL — Deep Teal #294744, bingkai dalam, nomor bab & judul elegan */
                        <div
                          style={{ backgroundColor: "#294744" }}
                          className="relative w-full h-full p-5 sm:p-6 flex flex-col justify-between text-[#FCFAF5]"
                        >
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-3 border border-[#FCFAF5]/18"
                          />
                          <div className="relative z-10 flex items-center justify-between gap-2">
                            <span className="font-sans font-medium tabular-nums text-[10px] uppercase tracking-[0.14em] text-[#E8E0D3]/85">
                              {topLabel}
                            </span>
                            {isCarousel && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[2px] border border-[#FCFAF5]/25 text-[10px] font-medium tabular-nums text-[#FCFAF5]/90">
                                1/{post.slides.length}
                              </span>
                            )}
                          </div>

                          <div className="relative z-10 flex-1 flex flex-col justify-center py-3 space-y-2.5 min-h-0">
                            <p className="font-serif text-[1.4rem] sm:text-[1.55rem] font-medium leading-tight text-[#FCFAF5]">
                              {post.linkedWorkTitle || "Bab Pembuka"}
                            </p>
                            <div className="w-7 h-px bg-[#A45F4B]" />
                            <p className="ig-quote-clamp font-serif italic text-[clamp(0.98rem,1.25vw,1.14rem)] text-[#F6F2E9]/90 whitespace-pre-line">
                              “{quoteText}”
                            </p>
                          </div>

                          <div className="relative z-10 pt-2.5 border-t border-[#FCFAF5]/18 flex items-center justify-between font-sans font-medium text-[9.5px] uppercase tracking-[0.11em] text-[#E8E0D3]/75">
                            <span>Suka Cerita · {authorName}</span>
                            {isCarousel && (
                              <span className="inline-flex items-center gap-1">
                                <span className="w-3.5 h-[2px] bg-[#FCFAF5]" />
                                <span className="w-1.5 h-[2px] bg-[#FCFAF5]/40" />
                                <span className="w-1.5 h-[2px] bg-[#FCFAF5]/40" />
                              </span>
                            )}
                          </div>
                        </div>
                      ) : cardType === "puisi" ? (
                        /* C. PUISI — Warm Ivory #F6F2E9 minimalis, teks puisi rata kiri sebagai fokus utama */
                        <div
                          style={{ backgroundColor: "#F6F2E9" }}
                          className="w-full h-full p-6 sm:p-7 flex flex-col justify-between text-[#292720]"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-sans font-medium tabular-nums text-[10px] uppercase tracking-[0.14em] text-[#A45F4B]">
                              {topLabel}
                            </span>
                            <span className="w-5 h-px bg-[#A45F4B]/60" />
                          </div>

                          <div className="flex-1 flex items-center py-4 min-h-0">
                            <div className="border-l border-[#A45F4B]/55 pl-4">
                              <p className="ig-quote-clamp font-serif italic text-[clamp(1.06rem,1.35vw,1.26rem)] leading-[1.72] text-[#292720] whitespace-pre-line">
                                {quoteText}
                              </p>
                            </div>
                          </div>

                          <div className="pt-3 border-t border-[#D9D0C3] flex items-center justify-between font-sans font-medium text-[9.5px] uppercase tracking-[0.11em] text-[#89796B]">
                            <span>Suka Cerita · {authorName}</span>
                            <span className="tabular-nums">Puisi</span>
                          </div>
                        </div>
                      ) : cardType === "reels" ? (
                        /* D. REELS — Deep Teal gelap + Play Indicator tengah + Label REELS */
                        <div
                          style={{ backgroundColor: "#294744" }}
                          className="relative w-full h-full p-5 sm:p-6 flex flex-col justify-between text-[#FCFAF5]"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[2px] border border-[#FCFAF5]/30 font-sans font-medium text-[9.5px] uppercase tracking-[0.14em] text-[#FCFAF5]">
                              <Play className="w-2.5 h-2.5 fill-current" />
                              <span>REELS</span>
                            </span>
                            <span className="font-sans text-[9.5px] uppercase tracking-[0.12em] text-[#E8E0D3]/75">
                              Cuplikan
                            </span>
                          </div>

                          <div className="flex-1 flex flex-col items-center justify-center gap-4 py-3 text-center min-h-0">
                            <span className="inline-flex items-center justify-center w-12 h-12 rounded-full border border-[#FCFAF5]/45 bg-[#FCFAF5]/10 text-[#FCFAF5]">
                              <Play className="w-4 h-4 fill-current ml-0.5" />
                            </span>
                            <p className="ig-quote-clamp font-serif italic text-[clamp(1rem,1.25vw,1.15rem)] text-[#F6F2E9]/95 px-2">
                              “{quoteText}”
                            </p>
                          </div>

                          <div className="pt-2.5 border-t border-[#FCFAF5]/18 flex items-center justify-between font-sans font-medium text-[9.5px] uppercase tracking-[0.11em] text-[#E8E0D3]/75">
                            <span>Suka Cerita · {authorName}</span>
                            <span>Putar</span>
                          </div>
                        </div>
                      ) : cardType === "carousel" ? (
                        /* E. CAROUSEL — Paper White #FCFAF5, counter slide eksplisit & indikator multi-halaman */
                        <div
                          style={{ backgroundColor: "#FCFAF5" }}
                          className="w-full h-full p-5 sm:p-6 flex flex-col justify-between text-[#292720]"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-sans font-medium tabular-nums text-[10px] uppercase tracking-[0.13em] text-[#89796B]">
                              {topLabel}
                            </span>
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[2px] border border-[#D9D0C3] bg-[#F6F2E9] font-sans font-medium tabular-nums text-[10px] text-[#292720]">
                              <Layers className="w-3 h-3 text-[#A45F4B]" />
                              <span>1/{post.slides.length}</span>
                            </span>
                          </div>

                          <div className="flex-1 flex items-center py-4 min-h-0">
                            <p className="ig-quote-clamp font-serif italic text-[clamp(1.04rem,1.35vw,1.24rem)] text-[#292720] whitespace-pre-line">
                              “{quoteText}”
                            </p>
                          </div>

                          <div className="pt-2.5 border-t border-[#D9D0C3] flex items-center justify-between gap-2 font-sans font-medium text-[9.5px] uppercase tracking-[0.11em] text-[#89796B]">
                            <span className="truncate">
                              Suka Cerita · {authorName}
                            </span>
                            <span className="inline-flex items-center gap-1 shrink-0">
                              {post.slides.slice(0, 4).map((_, sIdx) => (
                                <span
                                  key={sIdx}
                                  className={`h-[3px] rounded-full ${
                                    sIdx === 0
                                      ? "w-4 bg-[#A45F4B]"
                                      : "w-1.5 bg-[#D9D0C3]"
                                  }`}
                                />
                              ))}
                            </span>
                          </div>
                        </div>
                      ) : (
                        /* A. CERPEN / KUTIPAN — Terracotta #A45F4B, serif italic, whitespace luas */
                        <div
                          style={{ backgroundColor: "#A45F4B" }}
                          className="w-full h-full p-6 sm:p-7 flex flex-col justify-between text-[#FCFAF5]"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-sans font-medium tabular-nums text-[10px] uppercase tracking-[0.14em] text-[#FCFAF5]/85">
                              {topLabel}
                            </span>
                            <span className="font-serif italic text-xs text-[#FCFAF5]/70">
                              No. {String(idx + 1).padStart(2, "0")}
                            </span>
                          </div>

                          <div className="flex-1 flex items-center py-4 min-h-0">
                            <p className="ig-quote-clamp font-serif italic text-[clamp(1.06rem,1.38vw,1.26rem)] text-[#FCFAF5] whitespace-pre-line">
                              “{quoteText}”
                            </p>
                          </div>

                          <div className="pt-3 border-t border-[#FCFAF5]/22 flex items-center justify-between font-sans font-medium text-[9.5px] uppercase tracking-[0.11em] text-[#FCFAF5]/80">
                            <span>Suka Cerita · {authorName}</span>
                            <span>Baca</span>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Hover Overlay: Reveal metadata + Animated Arrow -> (Desktop pointer: fine) */}
                    <div className="ig-card-overlay pointer-events-none hidden md:flex flex-col justify-between p-6 absolute inset-0 z-20 text-[#FCFAF5]">
                      <div className="flex items-center justify-between gap-2 font-sans text-[10px] font-medium uppercase tracking-[0.12em] tabular-nums text-[#E8E0D3]/80">
                        <span>{post.highlightGroup || "Arsip"}</span>
                        <span>{dateText}</span>
                      </div>

                      <div className="space-y-4">
                        <p className="m-0 p-0 overflow-hidden [display:-webkit-box] [-webkit-box-orient:vertical] [-webkit-line-clamp:4] text-[13px] leading-[1.65] text-[#FCFAF5]/95">
                          {post.caption.replace(/#[\w\u00C0-\u024F]+/g, "").trim()}
                        </p>

                        <div className="pt-3 border-t border-[#FCFAF5]/20 flex items-center justify-between">
                          <span className="font-sans font-medium tabular-nums text-[11px] uppercase tracking-[0.12em] text-[#D69079]">
                            {isCarousel
                              ? `Buka ${post.slides.length} Lembar`
                              : cardType === "reels"
                                ? "Buka Cuplikan"
                                : "Buka Postingan"}
                          </span>
                          <ArrowRight className="ig-card-arrow w-4 h-4 text-[#D69079] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]" />
                        </div>
                      </div>
                    </div>
                  </button>
                </motion.div>
              );
            })}
          </div>
        )}

        {/* Paginasi Ringan / Muat Lebih Banyak — tidak merender seluruh koleksi sekaligus */}
        {visibleCount < filteredPosts.length && (
          <div className="mt-9 flex justify-center">
            <button
              type="button"
              onClick={() => {
                triggerMicroHaptic(6);
                setVisibleCount((n) => n + INITIAL_FEED_BATCH);
              }}
              className="inline-flex items-center gap-2 h-11 px-6 rounded-[5px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-terracotta text-xs sm:text-[13px] font-medium text-ink transition-colors cursor-pointer"
            >
              <span>
                Muat Lebih Banyak ({filteredPosts.length - visibleCount} lagi)
              </span>
              <ArrowRight className="w-3.5 h-3.5 text-terracotta" />
            </button>
          </div>
        )}
      </div>

      {/* Lazy-Mounted PostViewer: hanya diunduh & di-mount saat pengunjung membuka kartu */}
      {activePost && (
        <PostViewer
          post={activePost}
          direction={postDirection}
          username={settings.username || "@sukacerita"}
          profileUrl={profileUrl || undefined}
          avatarUrl={settings.avatar_url}
          authorName={authorName}
          isFavorite={favorites.includes(activePost.id)}
          onToggleFavorite={toggleFavorite}
          hasPrevPost={activePostIndex > 0}
          hasNextPost={
            activePostIndex >= 0 && activePostIndex < filteredPosts.length - 1
          }
          onPrevPost={() => {
            if (activePostIndex > 0) {
              setPostDirection(-1);
              setActivePostId(filteredPosts[activePostIndex - 1].id);
            }
          }}
          onNextPost={() => {
            if (
              activePostIndex >= 0 &&
              activePostIndex < filteredPosts.length - 1
            ) {
              setPostDirection(1);
              setActivePostId(filteredPosts[activePostIndex + 1].id);
            }
          }}
          onClose={handleCloseModal}
        />
      )}
    </section>
  );
}
