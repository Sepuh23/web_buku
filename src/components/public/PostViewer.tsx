"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import {
  animate,
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
} from "framer-motion";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Heart,
  Layers,
  X,
} from "lucide-react";
import type { FeedPost, FeedSlide } from "@/types/database";
import { getInstagramEmbedUrl } from "@/lib/instagram-url";
import { useSmoothScroll } from "@/components/SmoothScrollProvider";
import { PostBookReader } from "@/components/public/PostBookReader";
import { formatIndonesianDate } from "@/lib/slug";
import { triggerMicroHaptic } from "@/lib/haptics";

export type PostViewerTemplate =
  | "kutipan"
  | "puisi"
  | "cerpen"
  | "novel"
  | "instagram";

export interface PostViewerProps {
  post: FeedPost | null;
  direction?: -1 | 1;
  username: string;
  profileUrl?: string;
  avatarUrl: string | null;
  authorName: string;
  isFavorite: boolean;
  onToggleFavorite: (postId: string) => void;
  hasPrevPost: boolean;
  hasNextPost: boolean;
  onPrevPost: () => void;
  onNextPost: () => void;
  onClose: () => void;
}

const EDITORIAL_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
const CAROUSEL_SPRING = {
  type: "spring" as const,
  stiffness: 280,
  damping: 32,
  mass: 0.85,
};

function subscribeNoop() {
  return () => {};
}

function getClientTrue() {
  return true;
}

function getServerFalse() {
  return false;
}

function resolveTemplate(post: FeedPost): PostViewerTemplate {
  if (post.highlightGroup === "Puisi") return "puisi";
  if (post.mediaType === "QUOTE") return "kutipan";
  if (post.highlightGroup === "Novel") return "novel";
  if (post.highlightGroup === "Cerpen") return "cerpen";
  return "instagram";
}

function resolveMediaAspectClass(post: FeedPost): string {
  if (post.mediaType === "VIDEO") return "aspect-[9/13]";
  if (post.mediaType === "QUOTE") return "aspect-square";
  return "aspect-[4/5]";
}

function resolveSourceLabel(post: FeedPost): string {
  if (post.isExample) return "Arsip Kurasi";
  switch (post.source) {
    case "graph-api":
      return "Instagram API";
    case "instagram-url":
      return "Tautan Instagram";
    default:
      return "Catatan Redaksi";
  }
}

function resolveMediaTypeLabel(post: FeedPost): string {
  if (post.mediaType === "CAROUSEL_ALBUM" || post.slides.length > 1) {
    return `Carousel · ${Math.max(1, post.slides.length)} Slide`;
  }
  switch (post.mediaType) {
    case "VIDEO":
      return "Reels / Cuplikan";
    case "QUOTE":
      return "Kutipan Sastra";
    default:
      return "Postingan";
  }
}

/**
 * Palet 100% solid opaque khusus kartu preview media di kolom kanan
 * agar kontras teks WCAG AA tajam tanpa terganggu ilustrasi latar.
 */
function getSolidPreviewPalette(post: FeedPost) {
  if (post.accent === "slate") {
    return {
      bgHex: "#294744",
      textClass: "text-[#FCFAF5]",
      borderClass: "border-[#FCFAF5]/20",
      isLight: false,
    };
  }
  if (post.accent === "ochre") {
    if (post.highlightGroup === "Catatan") {
      return {
        bgHex: "#FCFAF5",
        textClass: "text-[#292720]",
        borderClass: "border-[#D9D0C3]",
        isLight: true,
      };
    }
    return {
      bgHex: "#F6F2E9",
      textClass: "text-[#292720]",
      borderClass: "border-[#89796B]/35",
      isLight: true,
    };
  }
  return {
    bgHex: "#A45F4B",
    textClass: "text-[#FCFAF5]",
    borderClass: "border-[#FCFAF5]/22",
    isLight: false,
  };
}

function splitCaptionAndHashtags(rawCaption: string): {
  paragraphs: string[];
  hashtags: string[];
} {
  const hashtags: string[] = [];
  const seen = new Set<string>();

  const matches = rawCaption.match(/#[\w\u00C0-\u024F]+/g) ?? [];
  for (const tag of matches) {
    const key = tag.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      hashtags.push(tag);
    }
  }

  const cleaned = rawCaption
    .split(/\n+/)
    .map((line) =>
      line
        .replace(/#[\w\u00C0-\u024F]+/g, "")
        .replace(/\s{2,}/g, " ")
        .trim()
    )
    .filter((line) => line.length > 0);

  return { paragraphs: cleaned, hashtags };
}

function resolveReadAction(
  post: FeedPost,
  slides: FeedSlide[],
  paragraphs: string[]
): {
  canRead: boolean;
  kind: "work" | "excerpt" | "none";
  label: string;
} {
  if (post.linkedWorkSlug) {
    return { canRead: true, kind: "work", label: "Baca Sekarang" };
  }

  if (slides.length > 1) {
    return { canRead: true, kind: "excerpt", label: "Baca Cuplikan" };
  }

  const quoteLen = slides[0]?.quoteText?.trim().length ?? 0;
  const captionLen = paragraphs.join(" ").trim().length;
  const hasExtendedReading =
    paragraphs.length >= 2 || (quoteLen > 0 && captionLen >= 90);

  if (hasExtendedReading) {
    return { canRead: true, kind: "excerpt", label: "Baca Cuplikan" };
  }

  return { canRead: false, kind: "none", label: "" };
}

function getFocusableElements(container: HTMLElement | null): HTMLElement[] {
  if (!container) return [];
  const selector = [
    "a[href]",
    "button:not([disabled])",
    "textarea:not([disabled])",
    "input:not([disabled])",
    "select:not([disabled])",
    '[tabindex]:not([tabindex="-1"])',
  ].join(",");

  return Array.from(container.querySelectorAll<HTMLElement>(selector)).filter(
    (el) => el.offsetParent !== null
  );
}

// ============================================================================
// SUBKOMPONEN: MODE PREVIEW POSTINGAN 60:40 + CAROUSEL 1:1 + KONTROL BAWAH
// ============================================================================

interface SummarySplitViewProps {
  post: FeedPost;
  slides: FeedSlide[];
  paragraphs: string[];
  hashtags: string[];
  readAction: {
    canRead: boolean;
    kind: "work" | "excerpt" | "none";
    label: string;
  };
  isInitialReveal: boolean;
  username: string;
  profileUrl?: string;
  avatarUrl: string | null;
  authorName: string;
  isFavorite: boolean;
  onToggleFavorite: () => void;
  hasPrevPost: boolean;
  hasNextPost: boolean;
  onPrevPost: () => void;
  onNextPost: () => void;
  onEnterReading: () => void;
  onClose: () => void;
  desktopCloseBtnRef: React.RefObject<HTMLButtonElement | null>;
  mobileCloseBtnRef: React.RefObject<HTMLButtonElement | null>;
  slideIdx: number;
  onSlideChange: (idx: number) => void;
}

function SummarySplitView({
  post,
  slides,
  paragraphs,
  hashtags,
  readAction,
  isInitialReveal,
  username,
  profileUrl,
  avatarUrl,
  authorName,
  isFavorite,
  onToggleFavorite,
  hasPrevPost,
  hasNextPost,
  onPrevPost,
  onNextPost,
  onEnterReading,
  onClose,
  desktopCloseBtnRef,
  mobileCloseBtnRef,
  slideIdx,
  onSlideChange,
}: SummarySplitViewProps) {
  const prefersReduced = useReducedMotion();
  const [heartBurstKey, setHeartBurstKey] = useState(0);
  const [viewMode, setViewMode] = useState<"card" | "embed">("card");

  const carouselViewportRef = useRef<HTMLDivElement | null>(null);
  const trackX = useMotionValue(0);
  const dragStateRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    startTime: number;
    width: number;
    lockedAxis: "x" | "y" | null;
    lastDx: number;
  } | null>(null);

  const safeSlideIdx = Math.min(slideIdx, Math.max(0, slides.length - 1));
  const currentSlide = slides[safeSlideIdx];
  const template = resolveTemplate(post);
  const mediaAspectClass = resolveMediaAspectClass(post);
  const palette = getSolidPreviewPalette(post);

  const embedUrl = getInstagramEmbedUrl(
    post.instagramType,
    post.instagramShortcode
  );
  const hasCachedImages = slides.some((s) => Boolean(s.imageUrl));
  const canToggleEmbed = Boolean(embedUrl);
  const showOfficialEmbed =
    canToggleEmbed &&
    (viewMode === "embed" ||
      (!hasCachedImages &&
        post.source === "instagram-url" &&
        viewMode !== "card"));

  const leadQuote =
    slides[0]?.quoteText?.trim() ||
    paragraphs[0] ||
    "Catatan dari ruang baca Suka Cerita.";

  const eyebrowLabel =
    currentSlide?.sublabel ||
    (post.highlightGroup
      ? `${post.highlightGroup.toUpperCase()} · ${resolveMediaTypeLabel(post).toUpperCase()}`
      : resolveMediaTypeLabel(post).toUpperCase());

  useEffect(() => {
    const el = carouselViewportRef.current;
    if (!el) return;

    const targetX = -safeSlideIdx * el.clientWidth;
    if (prefersReduced) {
      trackX.set(targetX);
    } else {
      const controls = animate(trackX, targetX, CAROUSEL_SPRING);
      return () => controls.stop();
    }
  }, [safeSlideIdx, prefersReduced, trackX]);

  useEffect(() => {
    const el = carouselViewportRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      if (!dragStateRef.current?.active) {
        trackX.set(-safeSlideIdx * el.clientWidth);
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [safeSlideIdx, trackX]);

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (slides.length <= 1 || showOfficialEmbed) return;
    if (e.button !== 0 && e.pointerType === "mouse") return;
    const el = carouselViewportRef.current;
    if (!el) return;

    dragStateRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startTime: performance.now(),
      width: Math.max(1, el.clientWidth),
      lockedAxis: null,
      lastDx: 0,
    };
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const st = dragStateRef.current;
    if (!st || !st.active || e.pointerId !== st.pointerId) return;

    const dx = e.clientX - st.startX;
    const dy = e.clientY - st.startY;

    if (!st.lockedAxis) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      if (Math.abs(dx) >= Math.abs(dy)) {
        st.lockedAxis = "x";
        e.currentTarget.setPointerCapture?.(e.pointerId);
      } else {
        st.lockedAxis = "y";
        st.active = false;
        return;
      }
    }

    if (st.lockedAxis !== "x") return;

    const atStartPullingRight = safeSlideIdx === 0 && dx > 0;
    const atEndPullingLeft = safeSlideIdx === slides.length - 1 && dx < 0;
    const effectiveDx =
      atStartPullingRight || atEndPullingLeft ? dx * 0.28 : dx;

    st.lastDx = dx;
    trackX.set(-safeSlideIdx * st.width + effectiveDx);
  }

  function finishDrag(e: React.PointerEvent<HTMLDivElement>) {
    const st = dragStateRef.current;
    dragStateRef.current = null;
    if (!st || st.lockedAxis !== "x") return;

    try {
      e.currentTarget.releasePointerCapture?.(e.pointerId);
    } catch {
      // ignore
    }

    const dx = st.lastDx;
    const dt = Math.max(1, performance.now() - st.startTime);
    const velocity = dx / dt;

    let targetIdx = safeSlideIdx;
    const threshold = Math.max(40, st.width * 0.18);

    if (
      safeSlideIdx < slides.length - 1 &&
      (dx < -threshold || velocity < -0.35)
    ) {
      targetIdx = safeSlideIdx + 1;
    } else if (safeSlideIdx > 0 && (dx > threshold || velocity > 0.35)) {
      targetIdx = safeSlideIdx - 1;
    }

    if (targetIdx !== safeSlideIdx) {
      triggerMicroHaptic(6);
      onSlideChange(targetIdx);
    } else {
      const targetX = -safeSlideIdx * st.width;
      if (prefersReduced) {
        trackX.set(targetX);
      } else {
        animate(trackX, targetX, CAROUSEL_SPRING);
      }
    }
  }

  function handleDoubleTapMedia() {
    triggerMicroHaptic(10);
    setHeartBurstKey((k) => k + 1);
    if (!isFavorite) {
      onToggleFavorite();
    }
  }

  const stageDelay = (sec: number) =>
    prefersReduced || !isInitialReveal ? 0 : sec;

  return (
    <div className="flex flex-col flex-1 min-h-0 h-full">
      {/* MOBILE (< 768px) Urutan 1: Author Header Sticky di paling atas + tombol tutup × */}
      <div
        style={{
          backgroundColor: "var(--ro-surface)",
          backdropFilter: "blur(10px)",
          WebkitBackdropFilter: "blur(10px)",
        }}
        className="md:hidden sticky top-0 z-30 flex items-center justify-between gap-3 px-4 py-3 border-b border-[var(--border-hairline)] shrink-0"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-full overflow-hidden border border-[var(--border-hairline)] bg-[var(--bg-surface)] flex items-center justify-center shrink-0">
            {avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={avatarUrl}
                alt={username}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="font-serif text-xs font-semibold text-ink">
                SC
              </span>
            )}
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-ink truncate">
              Suka Cerita
            </p>
            {profileUrl ? (
              <a
                href={profileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="block text-[11px] text-terracotta truncate hover:underline"
              >
                {username}
              </a>
            ) : (
              <p className="text-[11px] text-ink-muted truncate">{username}</p>
            )}
          </div>
        </div>

        <button
          ref={mobileCloseBtnRef}
          type="button"
          onClick={onClose}
          aria-label="Tutup pratinjau postingan"
          className="inline-flex items-center justify-center w-9 h-9 rounded-[5px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-ink hover:text-terracotta transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta/70"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Grid 60:40 Desktop / 1 Kolom Mobile */}
      <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] md:flex-1 md:min-h-0">
        {/* KOLOM KIRI (60%): Fokus Bacaan + Daftar Slide Interaktif */}
        <div
          data-lenis-prevent
          className="editorial-scroll px-5 py-6 sm:px-8 sm:py-7 md:overflow-y-auto flex flex-col justify-between gap-5"
        >
          <div className="space-y-5">
            <motion.header
              initial={
                prefersReduced || !isInitialReveal
                  ? false
                  : { opacity: 0, y: 12 }
              }
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: prefersReduced ? 0.12 : 0.42,
                delay: stageDelay(0.2),
                ease: EDITORIAL_EASE,
              }}
              className="space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-x-2.5 gap-y-1 text-[11px] font-medium uppercase tracking-[0.11em] tabular-nums">
                <div className="flex items-center gap-2">
                  <span className="text-terracotta">{eyebrowLabel}</span>
                  {post.isExample && (
                    <>
                      <span aria-hidden="true" className="text-ink-muted/60">
                        ·
                      </span>
                      <span className="text-ink-muted">Contoh</span>
                    </>
                  )}
                </div>
                <span className="text-ink-muted">
                  {formatIndonesianDate(post.publishedAt)}
                </span>
              </div>

              {template === "kutipan" && (
                <div className="space-y-2.5 pt-1.5">
                  <blockquote
                    id="post-viewer-heading"
                    className="font-serif italic text-[1.68rem] sm:text-[2.05rem] leading-[1.32] text-[var(--ro-ink)]"
                  >
                    “{leadQuote}”
                  </blockquote>
                  <p className="font-sans text-xs font-medium text-ink-muted tracking-[0.04em]">
                    {authorName}
                    {post.linkedWorkTitle ? ` · ${post.linkedWorkTitle}` : ""}
                  </p>
                </div>
              )}

              {template === "puisi" && (
                <div className="space-y-2.5 pt-1">
                  <h2
                    id="post-viewer-heading"
                    className="font-serif italic text-[1.35rem] sm:text-[1.58rem] font-medium text-[var(--ro-ink)] leading-snug"
                  >
                    {post.linkedWorkTitle || `Larik Puisi — ${authorName}`}
                  </h2>
                  <div className="font-[family-name:var(--font-literary)] text-[1.04rem] sm:text-[1.12rem] leading-[1.94] whitespace-pre-line text-left text-[var(--ro-ink)] border-l-2 border-terracotta/55 pl-5 py-1">
                    {leadQuote}
                  </div>
                </div>
              )}

              {(template === "cerpen" || template === "novel") && (
                <div className="space-y-2.5 pt-0.5">
                  <h2
                    id="post-viewer-heading"
                    className="font-serif text-[1.6rem] sm:text-[1.92rem] font-semibold leading-[1.2] tracking-[-0.01em] text-[var(--ro-ink)]"
                  >
                    {post.linkedWorkTitle ? (
                      post.linkedWorkTitle
                    ) : template === "novel" ? (
                      <>
                        Cuplikan{" "}
                        <span className="italic font-normal">Novel</span>
                      </>
                    ) : (
                      <>
                        Petikan{" "}
                        <span className="italic font-normal">Cerpen</span>
                      </>
                    )}
                  </h2>
                  <p className="font-[family-name:var(--font-literary)] italic text-[1.02rem] sm:text-[1.1rem] leading-[1.7] text-[var(--ro-ink)]/95 max-w-[60ch]">
                    “{leadQuote}”
                  </p>
                </div>
              )}

              {template === "instagram" && (
                <h2
                  id="post-viewer-heading"
                  className="font-serif italic text-[1.5rem] sm:text-[1.82rem] font-medium leading-[1.28] text-[var(--ro-ink)] pt-0.5"
                >
                  “{leadQuote}”
                </h2>
              )}
            </motion.header>

            <motion.div
              initial={
                prefersReduced || !isInitialReveal
                  ? false
                  : { opacity: 0, y: 12 }
              }
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: prefersReduced ? 0.12 : 0.44,
                delay: stageDelay(0.28),
                ease: EDITORIAL_EASE,
              }}
              className="space-y-4"
            >
              {paragraphs.length > 0 && (
                <div className="space-y-2.5 font-sans text-sm sm:text-[14.5px] leading-[1.72] max-w-[58ch] text-ink-soft">
                  {paragraphs.map((para, idx) => (
                    <p key={idx}>{para}</p>
                  ))}
                </div>
              )}

              {hashtags.length > 0 && (
                <div
                  aria-label="Tagar postingan"
                  className="flex flex-wrap items-center gap-1.5"
                >
                  {hashtags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center px-2.5 py-0.5 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)]/85 text-[11.5px] font-medium text-terracotta"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}

              {slides.length > 1 && (
                <div className="pt-4 border-t border-[var(--border-hairline)] space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 editorial-meta text-[11px] text-ink-muted">
                      <Layers className="w-3.5 h-3.5 text-terracotta" />
                      <span>Daftar Lembar Carousel</span>
                    </span>
                    <span className="text-[11px] font-medium tabular-nums text-ink-muted">
                      {safeSlideIdx + 1}/{slides.length}
                    </span>
                  </div>

                  <ol className="space-y-1.5">
                    {slides.map((s, idx) => {
                      const active = idx === safeSlideIdx;
                      const labelText =
                        s.quoteText?.trim() || s.alt || `Lembar ${idx + 1}`;
                      return (
                        <li key={idx}>
                          <button
                            type="button"
                            onClick={() => {
                              triggerMicroHaptic(6);
                              setViewMode("card");
                              onSlideChange(idx);
                            }}
                            className={`w-full text-left flex items-baseline gap-3 py-2.5 px-3 rounded-[5px] border transition-colors cursor-pointer ${
                              active
                                ? "bg-[var(--bg-surface)] border-terracotta/70 text-ink shadow-2xs"
                                : "bg-transparent border-transparent hover:bg-[var(--surface-hover)] hover:border-[var(--border-hairline)] text-ink-soft hover:text-ink"
                            }`}
                          >
                            <span
                              className={`text-[11px] font-medium tabular-nums shrink-0 ${
                                active ? "text-terracotta" : "text-ink-muted"
                              }`}
                            >
                              {String(idx + 1).padStart(2, "0")}
                            </span>
                            <span className="text-xs sm:text-[13px] leading-snug line-clamp-2">
                              {labelText}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              )}
            </motion.div>
          </div>

          <div className="hidden md:flex items-center justify-between pt-3.5 border-t border-[var(--border-hairline)] text-[11px] text-ink-muted tabular-nums">
            <span>
              {slides.length > 1
                ? "Gunakan ← / → untuk berpindah slide · ESC untuk tutup"
                : "Gunakan ← / → untuk berpindah postingan · ESC untuk tutup"}
            </span>
          </div>
        </div>

        {/* KOLOM KANAN (40%): Muat Utuh di 1280×720 — Kartu Solid + Kontrol Bawah + Tombol Simpan & Baca */}
        <aside
          data-lenis-prevent
          style={{ backgroundColor: "var(--ro-surface-aside)" }}
          className="editorial-scroll border-t md:border-t-0 md:border-l border-[var(--border-hairline)] md:overflow-y-auto flex flex-col justify-between"
        >
          <div className="px-5 py-4 space-y-3">
            {/* Author Header Desktop + tombol tutup × */}
            <motion.div
              initial={
                prefersReduced || !isInitialReveal
                  ? false
                  : { opacity: 0, y: 10 }
              }
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: prefersReduced ? 0.12 : 0.38,
                delay: stageDelay(0.24),
                ease: EDITORIAL_EASE,
              }}
              className="hidden md:flex items-center justify-between gap-3 pb-2.5 border-b border-[var(--border-hairline)]"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-full overflow-hidden border border-[var(--border-hairline)] bg-[var(--bg-surface)] flex items-center justify-center shrink-0">
                  {avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={avatarUrl}
                      alt={username}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="font-serif text-sm font-semibold text-ink">
                      SC
                    </span>
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-[13.5px] font-semibold text-ink truncate leading-tight">
                    Suka Cerita
                  </p>
                  {profileUrl ? (
                    <a
                      href={profileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block text-[11px] text-terracotta hover:underline truncate mt-0.5"
                    >
                      {username}
                    </a>
                  ) : (
                    <p className="text-[11px] text-ink-muted truncate mt-0.5">
                      {username}
                    </p>
                  )}
                </div>
              </div>

              <button
                ref={desktopCloseBtnRef}
                type="button"
                onClick={onClose}
                aria-label="Tutup pratinjau postingan"
                className="inline-flex items-center justify-center w-8 h-8 rounded-[5px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-terracotta text-ink-soft hover:text-ink transition-colors cursor-pointer shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta/70"
              >
                <X className="w-4 h-4" />
              </button>
            </motion.div>

            {/* Metadata Horizontal 3 Kolom */}
            <motion.dl
              initial={
                prefersReduced || !isInitialReveal
                  ? false
                  : { opacity: 0, y: 8 }
              }
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: prefersReduced ? 0.12 : 0.38,
                delay: stageDelay(0.28),
                ease: EDITORIAL_EASE,
              }}
              className="grid grid-cols-3 gap-2 pb-2.5 border-b border-[var(--border-hairline)] text-[11px] tabular-nums"
            >
              <div className="min-w-0">
                <dt className="text-ink-muted uppercase tracking-[0.08em] text-[9.5px]">
                  Terbit
                </dt>
                <dd className="text-ink font-medium mt-0.5 truncate">
                  {formatIndonesianDate(post.publishedAt)}
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="text-ink-muted uppercase tracking-[0.08em] text-[9.5px]">
                  Sumber
                </dt>
                <dd className="text-ink font-medium mt-0.5 truncate">
                  {resolveSourceLabel(post)}
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="text-ink-muted uppercase tracking-[0.08em] text-[9.5px]">
                  Jenis
                </dt>
                <dd className="text-ink font-medium mt-0.5 truncate">
                  {resolveMediaTypeLabel(post)}
                </dd>
              </div>
            </motion.dl>

            {/* Toggle Embed Asli / Kartu Ringkas */}
            {canToggleEmbed && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-ink-muted">
                  Tampilan Media
                </span>
                <div className="inline-flex rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setViewMode("card")}
                    className={`px-2 py-0.5 rounded-[3px] transition-colors cursor-pointer ${
                      !showOfficialEmbed
                        ? "bg-[var(--bg-subtle)] text-ink font-medium"
                        : "text-ink-muted hover:text-ink"
                    }`}
                  >
                    Kartu Ringkas
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode("embed")}
                    className={`px-2 py-0.5 rounded-[3px] transition-colors cursor-pointer ${
                      showOfficialEmbed
                        ? "bg-[var(--bg-subtle)] text-ink font-medium"
                        : "text-ink-muted hover:text-ink"
                    }`}
                  >
                    Embed Asli
                  </button>
                </div>
              </div>
            )}

            {/* Stage 7: Kartu Media Preview 100% Solid Opaque + Kontrol < • • • > di bawah */}
            <motion.div
              initial={
                prefersReduced || !isInitialReveal
                  ? false
                  : { clipPath: "inset(100% 0% 0% 0%)", opacity: 0.5 }
              }
              animate={
                prefersReduced || !isInitialReveal
                  ? { opacity: 1 }
                  : { clipPath: "inset(0% 0% 0% 0%)", opacity: 1 }
              }
              transition={{
                duration: prefersReduced ? 0.14 : 0.46,
                delay: stageDelay(0.36),
                ease: EDITORIAL_EASE,
              }}
              className="space-y-2"
            >
              {showOfficialEmbed && embedUrl ? (
                <div className="w-full rounded-[6px] overflow-hidden border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                  <iframe
                    src={embedUrl}
                    title={`Postingan Instagram ${post.instagramShortcode}`}
                    className="w-full h-[min(320px,40vh)] border-0"
                    loading="lazy"
                  />
                </div>
              ) : (
                <>
                  <div className="flex justify-center">
                    <div
                      ref={carouselViewportRef}
                      onPointerDown={handlePointerDown}
                      onPointerMove={handlePointerMove}
                      onPointerUp={finishDrag}
                      onPointerCancel={finishDrag}
                      onDoubleClick={handleDoubleTapMedia}
                      style={{
                        touchAction: slides.length > 1 ? "pan-y" : "auto",
                        backgroundColor: palette.bgHex,
                        isolation: "isolate",
                      }}
                      className={`relative w-full ${mediaAspectClass} max-h-[min(285px,34vh)] max-w-full rounded-[6px] overflow-hidden border border-[var(--border-hairline)] select-none opacity-100 ${
                        slides.length > 1
                          ? "cursor-grab active:cursor-grabbing"
                          : ""
                      }`}
                    >
                      {slides.length > 1 && (
                        <div className="pointer-events-none absolute top-2.5 right-2.5 z-20 px-2 py-0.5 rounded-[4px] bg-[#1D1B18]/85 text-[#F7F4EC] font-sans text-[10.5px] font-medium tabular-nums">
                          {safeSlideIdx + 1}/{slides.length}
                        </div>
                      )}

                      <motion.div
                        style={{ x: trackX }}
                        className="w-full h-full flex will-change-transform"
                      >
                        {slides.map((slide, idx) => (
                          <div
                            key={idx}
                            style={{ backgroundColor: palette.bgHex }}
                            className="w-full h-full shrink-0 relative flex items-center justify-center opacity-100"
                          >
                            {slide.imageUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={slide.imageUrl}
                                alt={slide.alt}
                                draggable={false}
                                className="w-full h-full object-cover pointer-events-none"
                              />
                            ) : (
                              <div
                                style={{ backgroundColor: palette.bgHex }}
                                className={`w-full h-full flex flex-col justify-between px-5 py-4 sm:px-6 sm:py-5 opacity-100 ${palette.textClass}`}
                              >
                                <span className="font-sans text-[9px] font-medium uppercase tracking-[0.12em] tabular-nums opacity-85 pr-10">
                                  {slide.sublabel ||
                                    post.highlightGroup ||
                                    "ARSIP"}
                                </span>

                                <p className="font-serif italic text-[1.02rem] sm:text-[1.12rem] leading-[1.38] whitespace-pre-line my-auto py-2 line-clamp-5">
                                  “{slide.quoteText || post.caption}”
                                </p>

                                <div
                                  className={`pt-2 border-t ${palette.borderClass} flex items-center justify-between font-sans text-[9px] uppercase tracking-[0.11em] opacity-80`}
                                >
                                  <span>Suka Cerita</span>
                                  <span>{username}</span>
                                </div>
                              </div>
                            )}
                          </div>
                        ))}
                      </motion.div>

                      {heartBurstKey > 0 && (
                        <div
                          key={heartBurstKey}
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center"
                        >
                          <Heart className="w-14 h-14 text-[#F7F4EC] drop-shadow-md stroke-[1.5] animate-heart-burst" />
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Baris Kontrol Carousel Bersih di Bawah Kartu: ‹  — · ·  › */}
                  {slides.length > 1 && (
                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <button
                        type="button"
                        disabled={safeSlideIdx <= 0}
                        onClick={() => {
                          triggerMicroHaptic(6);
                          onSlideChange(safeSlideIdx - 1);
                        }}
                        aria-label="Slide sebelumnya"
                        className="inline-flex items-center justify-center w-7 h-7 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-ink hover:border-terracotta hover:text-terracotta disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>

                      <div className="flex items-center justify-center gap-1.5">
                        {slides.map((_, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => {
                              triggerMicroHaptic(6);
                              onSlideChange(idx);
                            }}
                            aria-label={`Slide ${idx + 1}`}
                            style={{ width: idx === safeSlideIdx ? 18 : 6 }}
                            className={`h-[6px] rounded-full transition-[width,background-color] duration-300 ease-out cursor-pointer ${
                              idx === safeSlideIdx
                                ? "bg-terracotta"
                                : "bg-ink-muted/35 hover:bg-ink-muted/65"
                            }`}
                          />
                        ))}
                      </div>

                      <button
                        type="button"
                        disabled={safeSlideIdx >= slides.length - 1}
                        onClick={() => {
                          triggerMicroHaptic(6);
                          onSlideChange(safeSlideIdx + 1);
                        }}
                        aria-label="Slide berikutnya"
                        className="inline-flex items-center justify-center w-7 h-7 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-ink hover:border-terracotta hover:text-terracotta disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer"
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </>
              )}

              {currentSlide?.alt && !showOfficialEmbed && (
                <div className="min-h-[18px]">
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.p
                      key={safeSlideIdx}
                      initial={prefersReduced ? false : { opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={prefersReduced ? undefined : { opacity: 0 }}
                      transition={{ duration: 0.18 }}
                      className="text-[11px] leading-snug text-ink-muted line-clamp-1"
                    >
                      {slides.length > 1 && (
                        <span className="font-medium text-ink tabular-nums mr-1">
                          Lembar {safeSlideIdx + 1}:
                        </span>
                      )}
                      {currentSlide.alt}
                    </motion.p>
                  </AnimatePresence>
                </div>
              )}
            </motion.div>
          </div>

          {/* Footer Aksi Kolom Kanan — grid-cols-[auto_1fr] gap-[10px], tinggi 42px */}
          <div className="px-5 py-3.5 pb-[calc(0.9rem+env(safe-area-inset-bottom))] md:pb-4 border-t border-[var(--border-hairline)] space-y-2 shrink-0">
            {readAction.canRead ? (
              <div className="grid grid-cols-1 min-[380px]:grid-cols-[auto_1fr] gap-2 min-[380px]:gap-[10px]">
                <button
                  type="button"
                  onClick={() => {
                    triggerMicroHaptic(8);
                    onToggleFavorite();
                  }}
                  aria-label={
                    isFavorite ? "Hapus dari favorit" : "Simpan ke favorit"
                  }
                  className={`h-[42px] px-3.5 inline-flex items-center justify-center gap-1.5 rounded-[6px] border text-[13px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    isFavorite
                      ? "border-terracotta/60 bg-terracotta/12 text-terracotta"
                      : "border-[var(--border-hairline)] bg-[var(--bg-surface)] text-ink-soft hover:text-ink hover:border-terracotta/55"
                  }`}
                >
                  <Heart
                    className={`w-3.5 h-3.5 stroke-[1.7] shrink-0 ${
                      isFavorite ? "fill-current" : ""
                    }`}
                  />
                  <span>{isFavorite ? "Tersimpan" : "Simpan"}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    triggerMicroHaptic(8);
                    onEnterReading();
                  }}
                  style={{
                    backgroundColor: "var(--ro-btn-bg)",
                    color: "var(--ro-btn-text)",
                  }}
                  className="h-[42px] px-4 inline-flex items-center justify-center gap-2 rounded-[6px] hover:opacity-90 active:scale-[0.985] font-sans text-[13.5px] font-medium tracking-[0.01em] whitespace-nowrap transition-all cursor-pointer"
                >
                  <span>{readAction.label}</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  triggerMicroHaptic(8);
                  onToggleFavorite();
                }}
                aria-label={
                  isFavorite ? "Hapus dari favorit" : "Simpan ke favorit"
                }
                className={`w-full h-[42px] px-4 inline-flex items-center justify-center gap-2 rounded-[6px] border text-[13px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  isFavorite
                    ? "border-terracotta/60 bg-terracotta/12 text-terracotta"
                    : "border-[var(--border-hairline)] bg-[var(--bg-surface)] text-ink-soft hover:text-ink hover:border-terracotta/55"
                }`}
              >
                <Heart
                  className={`w-3.5 h-3.5 stroke-[1.7] shrink-0 ${
                    isFavorite ? "fill-current" : ""
                  }`}
                />
                <span>
                  {isFavorite ? "Tersimpan di Favorit" : "Simpan Favorit"}
                </span>
              </button>
            )}

            {post.permalink && (
              <a
                href={post.permalink}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-1.5 text-[11.5px] font-medium text-ink-soft hover:text-terracotta transition-colors pt-0.5"
              >
                <span>Buka di Instagram</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}

            {(hasPrevPost || hasNextPost) && (
              <div className="md:hidden pt-2 border-t border-[var(--border-hairline)] flex items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={!hasPrevPost}
                  onClick={() => {
                    triggerMicroHaptic(6);
                    onPrevPost();
                  }}
                  className="inline-flex items-center gap-1 text-xs font-medium text-ink-soft hover:text-terracotta disabled:opacity-35 py-1 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Sebelumnya</span>
                </button>
                <button
                  type="button"
                  disabled={!hasNextPost}
                  onClick={() => {
                    triggerMicroHaptic(6);
                    onNextPost();
                  }}
                  className="inline-flex items-center gap-1 text-xs font-medium text-ink-soft hover:text-terracotta disabled:opacity-35 py-1 cursor-pointer"
                >
                  <span>Berikutnya</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

// ============================================================================
// SHELL STABIL (BACKDROP BLUR + PANEL LUAR TETAP DIAM SAAT PINDAH POST/MODE)
// ============================================================================

interface PostViewerShellProps extends Omit<PostViewerProps, "post"> {
  post: FeedPost;
  direction: -1 | 1;
}

function PostViewerShell({
  post,
  direction,
  username,
  profileUrl,
  avatarUrl,
  authorName,
  isFavorite,
  onToggleFavorite,
  hasPrevPost,
  hasNextPost,
  onPrevPost,
  onNextPost,
  onClose,
}: PostViewerShellProps) {
  const prefersReduced = useReducedMotion();
  const { stop, start, setOverlayOpen } = useSmoothScroll();

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const desktopCloseBtnRef = useRef<HTMLButtonElement | null>(null);
  const mobileCloseBtnRef = useRef<HTMLButtonElement | null>(null);

  const [prevPostId, setPrevPostId] = useState(post.id);
  const [mode, setMode] = useState<"summary" | "reading">("summary");
  const [slideIdx, setSlideIdx] = useState(0);
  const [transitionKind, setTransitionKind] = useState<
    "initial" | "post" | "mode"
  >("initial");

  if (prevPostId !== post.id) {
    setPrevPostId(post.id);
    setSlideIdx(0);
    setMode("summary");
    setTransitionKind("post");
  }

  const slides = useMemo(
    () =>
      post.slides.length > 0
        ? post.slides
        : [
            {
              imageUrl: post.coverImageUrl,
              alt: post.caption.slice(0, 120) || "Postingan Suka Cerita",
              quoteText: post.caption,
              sublabel: post.highlightGroup?.toUpperCase() || "ARSIP",
            },
          ],
    [post]
  );

  const { paragraphs, hashtags } = useMemo(
    () => splitCaptionAndHashtags(post.caption),
    [post.caption]
  );

  const readAction = useMemo(
    () => resolveReadAction(post, slides, paragraphs),
    [post, slides, paragraphs]
  );

  const slidesCount = Math.max(1, slides.length);

  const handleEnterReading = useCallback(() => {
    setTransitionKind("mode");
    setMode("reading");
  }, []);

  const handleBackToPost = useCallback(() => {
    setTransitionKind("mode");
    setMode("summary");
  }, []);

  const handleStepPrevPost = useCallback(() => {
    setTransitionKind("post");
    onPrevPost();
  }, [onPrevPost]);

  const handleStepNextPost = useCallback(() => {
    setTransitionKind("post");
    onNextPost();
  }, [onNextPost]);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    const prevPaddingRight = document.body.style.paddingRight;
    const scrollbarWidth =
      window.innerWidth - document.documentElement.clientWidth;

    document.body.style.overflow = "hidden";
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`;
    }
    stop();
    setOverlayOpen(true);

    const focusTimer = window.setTimeout(() => {
      if (window.innerWidth >= 768) {
        desktopCloseBtnRef.current?.focus();
      } else {
        mobileCloseBtnRef.current?.focus();
      }
    }, 60);

    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = prevOverflow;
      document.body.style.paddingRight = prevPaddingRight;
      start();
      setOverlayOpen(false);
    };
  }, [stop, start, setOverlayOpen]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        if (mode === "reading") {
          handleBackToPost();
        } else {
          onClose();
        }
        return;
      }

      if (e.key === "Tab") {
        const focusables = getFocusableElements(dialogRef.current);
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const activeEl = document.activeElement;

        if (e.shiftKey) {
          if (activeEl === first || !dialogRef.current?.contains(activeEl)) {
            e.preventDefault();
            last.focus();
          }
        } else if (
          activeEl === last ||
          !dialogRef.current?.contains(activeEl)
        ) {
          e.preventDefault();
          first.focus();
        }
        return;
      }

      if (mode === "summary") {
        if (e.key === "ArrowRight") {
          if (slidesCount > 1 && slideIdx < slidesCount - 1) {
            e.preventDefault();
            setSlideIdx((s) => Math.min(slidesCount - 1, s + 1));
          } else if (hasNextPost) {
            e.preventDefault();
            handleStepNextPost();
          }
        } else if (e.key === "ArrowLeft") {
          if (slidesCount > 1 && slideIdx > 0) {
            e.preventDefault();
            setSlideIdx((s) => Math.max(0, s - 1));
          } else if (hasPrevPost) {
            e.preventDefault();
            handleStepPrevPost();
          }
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    mode,
    onClose,
    handleBackToPost,
    slidesCount,
    slideIdx,
    hasNextPost,
    hasPrevPost,
    handleStepNextPost,
    handleStepPrevPost,
  ]);

  const enterMotion = prefersReduced
    ? { opacity: 1, x: 0, y: 0 }
    : transitionKind === "initial"
      ? { opacity: 1, x: 0, y: 0 }
      : transitionKind === "mode"
        ? { opacity: 0, x: 0, y: 10 }
        : { opacity: 0, x: direction * 32, y: 0 };

  const exitMotion = prefersReduced
    ? { opacity: 0 }
    : transitionKind === "mode"
      ? { opacity: 0, y: -8 }
      : { opacity: 0, x: -direction * 32 };

  return (
    <motion.div
      initial={
        prefersReduced
          ? { opacity: 0 }
          : { opacity: 0, backdropFilter: "blur(0px)" }
      }
      animate={
        prefersReduced
          ? { opacity: 1 }
          : { opacity: 1, backdropFilter: "blur(10px)" }
      }
      exit={
        prefersReduced
          ? { opacity: 0, transition: { duration: 0.14 } }
          : {
              opacity: 0,
              backdropFilter: "blur(0px)",
              transition: { duration: 0.38, delay: 0.06, ease: EDITORIAL_EASE },
            }
      }
      transition={{
        duration: prefersReduced ? 0.14 : 0.44,
        ease: EDITORIAL_EASE,
      }}
      onClick={onClose}
      style={{ backgroundColor: "rgba(18, 16, 13, 0.60)" }}
      className="fixed inset-0 z-[70] flex items-center justify-center p-2.5 sm:p-5 lg:px-14"
      role="dialog"
      aria-modal="true"
      aria-labelledby="post-viewer-heading"
    >
      {/* Panah bundar kiri mengambang di luar panel (Desktop >= 1024px, mode preview) */}
      <div className="hidden lg:flex w-11 mr-4 justify-center shrink-0">
        {mode === "summary" && hasPrevPost && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              triggerMicroHaptic(6);
              handleStepPrevPost();
            }}
            aria-label="Postingan sebelumnya"
            className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-[var(--bg-surface)]/95 border border-[var(--border-hairline)] text-ink hover:border-terracotta hover:text-terracotta shadow-sm transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta/70"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Floating Panel Utama — 980px preview / 1040px Book Reader 2 Zona */}
      <motion.div
        ref={dialogRef}
        data-lenis-prevent
        initial={
          prefersReduced
            ? { opacity: 0 }
            : { y: "100%", scale: 0.92, opacity: 0 }
        }
        animate={
          prefersReduced
            ? { opacity: 1 }
            : { y: "0%", scale: 1, opacity: 1 }
        }
        exit={
          prefersReduced
            ? { opacity: 0, transition: { duration: 0.14 } }
            : {
                y: "40%",
                scale: 0.95,
                opacity: 0,
                transition: { duration: 0.38, ease: EDITORIAL_EASE },
              }
        }
        transition={{
          duration: prefersReduced ? 0.16 : 0.76,
          ease: EDITORIAL_EASE,
        }}
        onClick={(e) => e.stopPropagation()}
        style={{
          backgroundColor:
            mode === "reading" ? "var(--ro-reading-bg)" : "var(--ro-surface)",
          color: "var(--ro-ink)",
          backdropFilter: mode === "reading" ? "none" : "blur(16px)",
          WebkitBackdropFilter: mode === "reading" ? "none" : "blur(16px)",
        }}
        className={`editorial-scroll relative w-full rounded-[10px] border border-[var(--border-hairline)] shadow-[var(--shadow-paper)] flex flex-col transition-[max-width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          mode === "reading"
            ? "max-w-[1040px] h-[88dvh] md:h-[85vh] overflow-hidden"
            : "max-w-[980px] max-h-[90dvh] md:max-h-[83vh] overflow-y-auto md:overflow-hidden"
        }`}
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={`${post.id}-${mode}`}
            initial={enterMotion}
            animate={{ opacity: 1, x: 0, y: 0 }}
            exit={exitMotion}
            transition={{
              duration: prefersReduced
                ? 0.12
                : transitionKind === "mode"
                  ? 0.32
                  : 0.3,
              ease: EDITORIAL_EASE,
            }}
            className="flex flex-col flex-1 min-h-0"
          >
            {mode === "reading" && readAction.canRead ? (
              <PostBookReader
                post={post}
                slides={slides}
                paragraphs={paragraphs}
                authorName={authorName}
                onBackToPost={handleBackToPost}
                onClose={onClose}
              />
            ) : (
              <SummarySplitView
                post={post}
                slides={slides}
                paragraphs={paragraphs}
                hashtags={hashtags}
                readAction={readAction}
                isInitialReveal={transitionKind === "initial"}
                username={username}
                profileUrl={profileUrl}
                avatarUrl={avatarUrl}
                authorName={authorName}
                isFavorite={isFavorite}
                onToggleFavorite={() => onToggleFavorite(post.id)}
                hasPrevPost={hasPrevPost}
                hasNextPost={hasNextPost}
                onPrevPost={handleStepPrevPost}
                onNextPost={handleStepNextPost}
                onEnterReading={handleEnterReading}
                onClose={onClose}
                desktopCloseBtnRef={desktopCloseBtnRef}
                mobileCloseBtnRef={mobileCloseBtnRef}
                slideIdx={slideIdx}
                onSlideChange={setSlideIdx}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </motion.div>

      {/* Panah bundar kanan mengambang di luar panel (Desktop >= 1024px, mode preview) */}
      <div className="hidden lg:flex w-11 ml-4 justify-center shrink-0">
        {mode === "summary" && hasNextPost && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              triggerMicroHaptic(6);
              handleStepNextPost();
            }}
            aria-label="Postingan berikutnya"
            className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-[var(--bg-surface)]/95 border border-[var(--border-hairline)] text-ink hover:border-terracotta hover:text-terracotta shadow-sm transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta/70"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        )}
      </div>
    </motion.div>
  );
}

export function PostViewer(props: PostViewerProps) {
  const isClient = useSyncExternalStore(
    subscribeNoop,
    getClientTrue,
    getServerFalse
  );

  if (!isClient) return null;

  return createPortal(
    <AnimatePresence>
      {props.post && (
        <PostViewerShell
          key="post-viewer-shell"
          {...props}
          post={props.post}
          direction={props.direction ?? 1}
        />
      )}
    </AnimatePresence>,
    document.body
  );
}
