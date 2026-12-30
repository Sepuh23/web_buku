"use client";

import { useMemo, useRef, useState, useSyncExternalStore } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, Copy, Play } from "lucide-react";
import type {
  FeedHighlightGroup,
  FeedPost,
  InstagramSettings,
} from "@/types/database";
import { FeedPostModal } from "@/components/public/FeedPostModal";
import { FeedStoryViewer } from "@/components/public/FeedStoryViewer";
import { DrawingRule } from "@/components/public/DrawingRule";
import { triggerMicroHaptic } from "@/lib/haptics";

interface InstagramFeedSectionProps {
  settings: InstagramSettings;
  posts: FeedPost[];
  authorName: string;
  fallbackInstagramUrl?: string;
}

type FeedTabId = "all" | "post" | "reels" | "carousel" | "quote";

const HIGHLIGHT_ORDER: Array<{
  group: FeedHighlightGroup;
  ringColor: string;
  shortCode: string;
}> = [
  { group: "Terbaru", ringColor: "var(--accent-terracotta)", shortCode: "01" },
  { group: "Cerpen", ringColor: "var(--accent-terracotta)", shortCode: "02" },
  { group: "Novel", ringColor: "var(--accent-slate)", shortCode: "03" },
  { group: "Puisi", ringColor: "var(--accent-ochre)", shortCode: "04" },
  { group: "Catatan", ringColor: "var(--accent-slate)", shortCode: "05" },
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

function getCardFallbackPalette(accent?: string) {
  switch (accent) {
    case "slate":
      return {
        bg: "bg-[#344E51]",
        text: "text-[#F7F3EC]",
        border: "border-[#F7F3EC]/15",
      };
    case "ochre":
      return {
        bg: "bg-[#EFE9DE]",
        text: "text-[#1D1B18]",
        border: "border-[#7F6330]/35",
      };
    default:
      return {
        bg: "bg-[#9C3B26]",
        text: "text-[#F7F3EC]",
        border: "border-[#F7F3EC]/15",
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
  const [activeStoryGroup, setActiveStoryGroup] =
    useState<FeedHighlightGroup | null>(null);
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

  // Highlight groups yang benar-benar memiliki konten
  const highlights = useMemo(() => {
    return HIGHLIGHT_ORDER.map((item) => {
      const groupPosts = posts.filter((p) => p.highlightGroup === item.group);
      return {
        ...item,
        posts: groupPosts,
        previewImage:
          groupPosts[0]?.coverImageUrl || groupPosts[0]?.slides[0]?.imageUrl,
      };
    }).filter((h) => h.posts.length > 0);
  }, [posts]);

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

  const activeStoryPosts = useMemo(() => {
    if (!activeStoryGroup) return [];
    return posts.filter((p) => p.highlightGroup === activeStoryGroup);
  }, [posts, activeStoryGroup]);

  function handleCloseModal() {
    setActivePostId(null);
    window.setTimeout(() => {
      lastTriggerRef.current?.focus();
    }, 40);
  }

  return (
    <section
      id="feed-suka-cerita"
      className="relative z-10 bg-cream py-16 sm:py-20 lg:py-24"
    >
      <div className="site-container space-y-8 sm:space-y-10">
        {/* Header Profil Mini Publik (100% bebas tombol admin) */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5 pb-6">
          <div className="flex items-start sm:items-center gap-4 min-w-0">
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full overflow-hidden border border-border-warm bg-paper flex items-center justify-center shrink-0 shadow-[var(--shadow-card)]">
              {settings.avatar_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={settings.avatar_url}
                  alt={settings.username}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="font-serif text-xl sm:text-2xl font-semibold text-ink tracking-tight">
                  SC
                </span>
              )}
            </div>

            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-ink tracking-[-0.01em]">
                  Feed <span className="italic font-normal">Suka Cerita</span>
                </h2>
                <span className="font-mono text-[11px] text-terracotta tracking-[0.04em]">
                  {settings.username || "@sukacerita"}
                </span>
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
              className="self-start sm:self-auto inline-flex items-center gap-1.5 min-h-[42px] px-4 py-2 rounded-[4px] border border-border-warm bg-paper hover:border-terracotta text-xs sm:text-sm font-medium text-ink hover:text-terracotta transition-colors shrink-0"
            >
              <span>Ikuti di Instagram</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
          )}
        </div>

        <DrawingRule />

        {/* Barisan Story Highlights Horizontal */}
        {highlights.length > 0 && (
          <div className="flex items-center gap-4 sm:gap-6 overflow-x-auto scrollbar-none pb-1 -mx-1 px-1">
            {highlights.map((hl) => (
              <button
                key={hl.group}
                type="button"
                onClick={() => {
                  triggerMicroHaptic(6);
                  setActiveStoryGroup(hl.group);
                }}
                className="group flex flex-col items-center gap-2 shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta rounded-[6px] p-1"
              >
                <span
                  style={{ borderColor: hl.ringColor }}
                  className="w-[62px] h-[62px] sm:w-[68px] sm:h-[68px] rounded-full border-[1.5px] p-[3px] transition-transform duration-300 ease-out group-hover:scale-[1.04] active:scale-[0.96]"
                >
                  <span className="w-full h-full rounded-full overflow-hidden bg-paper border border-border-warm flex items-center justify-center">
                    {hl.previewImage ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={hl.previewImage}
                        alt={hl.group}
                        loading="lazy"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="font-mono text-[11px] text-ink-soft group-hover:text-terracotta transition-colors">
                        {hl.shortCode}
                      </span>
                    )}
                  </span>
                </span>
                <span className="text-[11px] font-medium text-ink-soft group-hover:text-ink transition-colors">
                  {hl.group}
                </span>
              </button>
            ))}
          </div>
        )}

        {/* Tab Filter Feed */}
        {posts.length > 0 && availableTabs.length > 1 && (
          <div
            role="tablist"
            aria-label="Filter jenis postingan"
            className="flex items-center gap-6 border-b border-border-warm overflow-x-auto scrollbar-none"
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
                  className={`relative pb-3 text-xs sm:text-[13px] whitespace-nowrap transition-colors cursor-pointer ${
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

        {/* Grid Potret 4:5 (3 kolom desktop, 2 kolom 360px) */}
        {filteredPosts.length === 0 ? (
          <div className="py-10 border-y border-border-warm text-center space-y-1.5">
            <p className="font-serif italic text-xl text-ink">
              Arsip feed sedang disiapkan.
            </p>
            <p className="text-xs sm:text-sm text-ink-soft">
              Potongan naskah dan pembaruan terbaru akan segera hadir di sini.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-4">
            {filteredPosts.map((post, idx) => {
              const firstSlide = post.slides[0];
              const coverUrl = post.coverImageUrl || firstSlide?.imageUrl;
              const isCarousel =
                post.mediaType === "CAROUSEL_ALBUM" || post.slides.length > 1;
              const isReel = post.mediaType === "VIDEO";
              const fallback = getCardFallbackPalette(post.accent);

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
                    className="group relative block w-full aspect-[4/5] rounded-[4px] overflow-hidden border border-border-warm bg-paper text-left shadow-[var(--shadow-card)] focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta cursor-pointer active:scale-[0.985] transition-transform"
                  >
                    {/* Visual Utama: Foto Asli Full-Bleed atau Kartu Tipografi Editorial */}
                    <div className="w-full h-full transition-transform duration-[450ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.035]">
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
                          className={`w-full h-full p-4 sm:p-6 flex flex-col justify-between ${fallback.bg} ${fallback.text}`}
                        >
                          <div className="flex items-center justify-between gap-2 font-mono text-[8.5px] sm:text-[9.5px] uppercase tracking-[0.14em] opacity-80 pr-6">
                            <span className="truncate">
                              {firstSlide?.sublabel ||
                                post.highlightGroup ||
                                "Arsip"}
                            </span>
                          </div>

                          <p className="font-serif italic text-[15px] sm:text-[1.25rem] md:text-[1.35rem] leading-[1.32] line-clamp-5 whitespace-pre-line my-auto py-2">
                            “{firstSlide?.quoteText || post.caption}”
                          </p>

                          <div
                            className={`pt-2.5 border-t ${fallback.border} flex items-center justify-between font-mono text-[8px] sm:text-[9px] uppercase tracking-[0.14em] opacity-75`}
                          >
                            <span className="truncate">
                              Suka Cerita · {authorName}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Badge Pojok Kanan Atas Tipis (Carousel / Reels) — kontras tinggi di kartu terang maupun gelap */}
                    {isCarousel && (
                      <span
                        aria-label="Carousel multi-slide"
                        className={`pointer-events-none absolute top-2.5 right-2.5 z-10 drop-shadow-xs ${
                          !coverUrl && post.accent === "ochre"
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
                        className={`pointer-events-none absolute top-2.5 right-2.5 z-10 drop-shadow-xs ${
                          !coverUrl && post.accent === "ochre"
                            ? "text-[#1D1B18]/80"
                            : "text-[#F7F3EC]"
                        }`}
                      >
                        <Play className="w-4 h-4 stroke-[1.5]" />
                      </span>
                    )}

                    {/* Hover Overlay Lembut (Desktop pointer: fine) */}
                    <div className="pointer-events-none hidden md:flex flex-col justify-end p-5 absolute inset-0 z-20 bg-[#171512]/65 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-300 ease-out text-[#F7F3EC]">
                      <p className="text-xs leading-relaxed line-clamp-2 mb-2.5 text-[#F7F3EC]/95">
                        {post.caption}
                      </p>
                      <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#E0866E]">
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

      {/* Lightbox Modal Postingan */}
      <AnimatePresence>
        {activePost && (
          <FeedPostModal
            key={activePost.id}
            post={activePost}
            username={settings.username || "@sukacerita"}
            avatarUrl={settings.avatar_url}
            authorName={authorName}
            isFavorite={favorites.includes(activePost.id)}
            onToggleFavorite={toggleFavorite}
            hasPrevPost={activePostIndex > 0}
            hasNextPost={activePostIndex < filteredPosts.length - 1}
            onPrevPost={() => {
              if (activePostIndex > 0) {
                setActivePostId(filteredPosts[activePostIndex - 1].id);
              }
            }}
            onNextPost={() => {
              if (activePostIndex < filteredPosts.length - 1) {
                setActivePostId(filteredPosts[activePostIndex + 1].id);
              }
            }}
            onClose={handleCloseModal}
          />
        )}
      </AnimatePresence>

      {/* Story Viewer 9:16 */}
      <AnimatePresence>
        {activeStoryGroup && activeStoryPosts.length > 0 && (
          <FeedStoryViewer
            key={activeStoryGroup}
            group={activeStoryGroup}
            posts={activeStoryPosts}
            username={settings.username || "@sukacerita"}
            avatarUrl={settings.avatar_url}
            authorName={authorName}
            onClose={() => setActiveStoryGroup(null)}
            onOpenPostDetail={(post) => {
              setActiveStoryGroup(null);
              setActivePostId(post.id);
            }}
          />
        )}
      </AnimatePresence>
    </section>
  );
}
