"use client";

import { useMemo, useRef, useState, useSyncExternalStore } from "react";
import { motion } from "framer-motion";
import { ArrowUpRight, Copy, Play } from "lucide-react";
import type { FeedPost, InstagramSettings } from "@/types/database";
import { PostViewer } from "@/components/public/PostViewer";
import { triggerMicroHaptic } from "@/lib/haptics";

interface InstagramFeedSectionProps {
  settings: InstagramSettings;
  posts: FeedPost[];
  authorName: string;
  fallbackInstagramUrl?: string;
}

type FeedTabId = "all" | "post" | "reels" | "carousel" | "quote";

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

function getCardFallbackPalette(accent?: string) {
  switch (accent) {
    case "slate":
      return {
        bgHex: "#314A4D",
        text: "text-[#F7F4EC]",
        border: "border-[#F7F4EC]/20",
        isLight: false,
      };
    case "ochre":
      return {
        bgHex: "#EDE7DA",
        text: "text-[#1D1B18]",
        border: "border-[#7D6130]/35",
        isLight: true,
      };
    default:
      return {
        bgHex: "#965B48",
        text: "text-[#F7F4EC]",
        border: "border-[#F7F4EC]/20",
        isLight: false,
      };
  }
}

export function InstagramFeedSection({
  settings,
  posts,
  authorName,
  fallbackInstagramUrl,
}: InstagramFeedSectionProps) {
  const [activeTab, setActiveTab] = useState<FeedTabId>("all");
  const [activePostId, setActivePostId] = useState<string | null>(null);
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

  // Tab filter: sembunyikan tab yang belum memiliki postingan, kecuali Semua Post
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
      className="relative z-[2] bg-[var(--bg-paper)] py-14 sm:py-20 scroll-mt-24 md:scroll-mt-20"
    >
      <div className="site-container">
        {/* Header Profil Mini Publik (100% bebas tombol admin) */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-4 min-w-0">
            <div className="w-13 h-13 sm:w-14 sm:h-14 rounded-full overflow-hidden border border-border-warm bg-[var(--bg-surface)] flex items-center justify-center shrink-0 shadow-[var(--shadow-card)]">
              {settings.avatar_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={settings.avatar_url}
                  alt={settings.username}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="font-serif text-xl font-semibold text-ink tracking-tight">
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
              className="self-start sm:self-auto inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-[4px] border border-border-warm bg-[var(--bg-surface)] hover:border-terracotta text-xs sm:text-sm font-medium text-ink hover:text-terracotta whitespace-nowrap shrink-0 transition-colors"
            >
              <span>Ikuti di Instagram</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
          )}
        </div>

        {/* Langsung sambung ke Tab Filter (margin-top 1.5rem, rapat & rapi) */}
        {posts.length > 0 && availableTabs.length > 1 && (
          <div
            role="tablist"
            aria-label="Filter jenis postingan"
            className="mt-6 flex items-center gap-6 border-b border-border-warm overflow-x-auto scrollbar-none"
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
                  }}
                  className={`relative pb-3 text-xs sm:text-[13px] whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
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
                      className="absolute bottom-0 left-0 right-0 h-[1.5px] bg-terracotta"
                    />
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* Grid Potret 4:5 (3 kolom desktop, 2 kolom 360px) — 100% solid & bebas potong setengah */}
        {filteredPosts.length === 0 ? (
          <div className="mt-6 py-10 border-y border-border-warm text-center space-y-1.5">
            <p className="font-serif italic text-xl text-ink">
              Arsip feed sedang disiapkan.
            </p>
            <p className="text-xs sm:text-sm text-ink-soft">
              Potongan naskah dan pembaruan terbaru akan segera hadir di sini.
            </p>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-[18px]">
            {filteredPosts.map((post, idx) => {
              const firstSlide = post.slides[0];
              const coverUrl = post.coverImageUrl || firstSlide?.imageUrl;
              const isCarousel =
                post.mediaType === "CAROUSEL_ALBUM" || post.slides.length > 1;
              const isReel = post.mediaType === "VIDEO";
              const fallback = getCardFallbackPalette(post.accent);
              const topLabel =
                firstSlide?.sublabel || post.highlightGroup || "ARSIP";

              return (
                <motion.div
                  key={post.id}
                  initial={{ y: 14 }}
                  whileInView={{ y: 0 }}
                  viewport={{ once: true, amount: "some" }}
                  transition={{
                    duration: 0.45,
                    delay: (idx % 3) * 0.05,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                >
                  <button
                    type="button"
                    onClick={(e) => {
                      lastTriggerRef.current = e.currentTarget;
                      triggerMicroHaptic(6);
                      setActivePostId(post.id);
                    }}
                    aria-label={`Buka postingan: ${post.caption.slice(0, 70)}`}
                    style={{
                      backgroundColor: coverUrl ? "#1D1B18" : fallback.bgHex,
                    }}
                    className="ig-card block w-full aspect-[4/5] rounded-[4px] overflow-hidden border border-border-warm text-left shadow-[var(--shadow-card)] focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta cursor-pointer active:scale-[0.985] transition-transform"
                  >
                    {/* Visual Utama: 100% solid opaque HEX, redup ke opacity 0.06 saat hover */}
                    <div className="ig-card-visual">
                      {coverUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={coverUrl}
                          alt={
                            firstSlide?.alt ||
                            post.caption.slice(0, 100) ||
                            "Postingan Suka Cerita"
                          }
                          loading="lazy"
                          decoding="async"
                          sizes="(max-width: 640px) 46vw, 360px"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div
                          style={{ backgroundColor: fallback.bgHex }}
                          className={`w-full h-full p-4 sm:p-6 flex flex-col justify-between ${fallback.text}`}
                        >
                          {/* Label atas kartu ringkas (maks 2 kata pendek, tidak terpotong) */}
                          <div className="pr-6 shrink-0">
                            <span className="block font-sans font-medium tabular-nums text-[9px] sm:text-[10px] uppercase tracking-[0.11em] opacity-80 whitespace-nowrap overflow-hidden text-ellipsis">
                              {topLabel}
                            </span>
                          </div>

                          {/* Wrapper flex terpisah untuk jarak; <p> memakai .ig-quote-clamp murni TANPA padding vertikal */}
                          <div className="flex-1 flex items-center py-3 min-h-0">
                            <p className="ig-quote-clamp font-serif italic text-[clamp(1rem,1.35vw,1.25rem)] whitespace-pre-line">
                              “{firstSlide?.quoteText || post.caption}”
                            </p>
                          </div>

                          <div
                            className={`pt-2.5 border-t ${fallback.border} shrink-0 font-sans font-medium text-[8.5px] sm:text-[9.5px] uppercase tracking-[0.1em] opacity-75 whitespace-nowrap overflow-hidden text-ellipsis`}
                          >
                            Suka Cerita · {authorName}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Badge Pojok Kanan Atas Tipis (Carousel / Reels) */}
                    {isCarousel && (
                      <span
                        aria-label="Carousel multi-slide"
                        className={`pointer-events-none absolute top-2.5 right-2.5 z-10 ${
                          !coverUrl && fallback.isLight
                            ? "text-[#1D1B18]/80"
                            : "text-[#F7F3EC]"
                        }`}
                      >
                        <Copy className="w-4 h-4 stroke-[1.5]" />
                      </span>
                    )}
                    {!isCarousel && isReel && (
                      <span
                        aria-label="Reels atau video"
                        className={`pointer-events-none absolute top-2.5 right-2.5 z-10 ${
                          !coverUrl && fallback.isLight
                            ? "text-[#1D1B18]/80"
                            : "text-[#F7F3EC]"
                        }`}
                      >
                        <Play className="w-4 h-4 stroke-[1.5]" />
                      </span>
                    )}

                    {/* Hover Overlay Pekat Anti-Tabrakan (Desktop pointer: fine) */}
                    <div className="ig-card-overlay pointer-events-none hidden md:flex flex-col justify-end p-5 absolute inset-0 z-20 text-[#F7F3EC]">
                      <div className="mb-3">
                        <p className="m-0 p-0 overflow-hidden [display:-webkit-box] [-webkit-box-orient:vertical] [-webkit-line-clamp:3] text-xs leading-[1.6] text-[#F7F3EC]/95">
                          {post.caption}
                        </p>
                      </div>
                      <span className="font-sans font-medium tabular-nums text-[10.5px] uppercase tracking-[0.12em] text-[#D69079]">
                        {isCarousel
                          ? `Geser · ${post.slides.length} slide`
                          : "Lihat Post"}
                      </span>
                    </div>
                  </button>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>

      {/* Editorial PostViewer 60:40 (React Portal + 7-Stage Deep Reveal) */}
      <PostViewer
        post={activePost}
        username={settings.username || "@sukacerita"}
        profileUrl={profileUrl || undefined}
        avatarUrl={settings.avatar_url}
        authorName={authorName}
        isFavorite={activePost ? favorites.includes(activePost.id) : false}
        onToggleFavorite={toggleFavorite}
        hasPrevPost={activePostIndex > 0}
        hasNextPost={
          activePostIndex >= 0 && activePostIndex < filteredPosts.length - 1
        }
        onPrevPost={() => {
          if (activePostIndex > 0) {
            setActivePostId(filteredPosts[activePostIndex - 1].id);
          }
        }}
        onNextPost={() => {
          if (
            activePostIndex >= 0 &&
            activePostIndex < filteredPosts.length - 1
          ) {
            setActivePostId(filteredPosts[activePostIndex + 1].id);
          }
        }}
        onClose={handleCloseModal}
      />
    </section>
  );
}
