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
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Heart,
  Layers,
  X,
} from "lucide-react";
import type { FeedPost } from "@/types/database";
import { getInstagramEmbedUrl } from "@/lib/instagram-url";
import { useSmoothScroll } from "@/components/SmoothScrollProvider";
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

function getCardPalette(accent?: string) {
  switch (accent) {
    case "slate":
      return {
        bgHex: "#314A4D",
        textClass: "text-[#F7F4EC]",
        borderClass: "border-[#F7F4EC]/20",
        isLight: false,
      };
    case "ochre":
      return {
        bgHex: "#EDE7DA",
        textClass: "text-[#1D1B18]",
        borderClass: "border-[#7D6130]/35",
        isLight: true,
      };
    default:
      return {
        bgHex: "#965B48",
        textClass: "text-[#F7F4EC]",
        borderClass: "border-[#F7F4EC]/20",
        isLight: false,
      };
  }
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
    .map((line) => line.replace(/#[\w\u00C0-\u024F]+/g, "").replace(/\s{2,}/g, " ").trim())
    .filter((line) => line.length > 0);

  return { paragraphs: cleaned, hashtags };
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

interface PostViewerDialogProps extends Omit<PostViewerProps, "post"> {
  post: FeedPost;
}

function PostViewerDialog({
  post,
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
}: PostViewerDialogProps) {
  const prefersReduced = useReducedMotion();
  const { stop, start, setOverlayOpen } = useSmoothScroll();

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const desktopCloseBtnRef = useRef<HTMLButtonElement | null>(null);
  const mobileCloseBtnRef = useRef<HTMLButtonElement | null>(null);
  const pointerStartRef = useRef<{ x: number; y: number } | null>(null);

  const [slideIdx, setSlideIdx] = useState(0);
  const [heartBurstKey, setHeartBurstKey] = useState(0);
  const [viewMode, setViewMode] = useState<"card" | "embed">("card");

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

  const safeSlideIdx = Math.min(slideIdx, Math.max(0, slides.length - 1));
  const currentSlide = slides[safeSlideIdx];
  const template = resolveTemplate(post);
  const mediaAspectClass = resolveMediaAspectClass(post);
  const palette = getCardPalette(post.accent);
  const { paragraphs, hashtags } = useMemo(
    () => splitCaptionAndHashtags(post.caption),
    [post.caption]
  );

  const embedUrl = getInstagramEmbedUrl(
    post.instagramType,
    post.instagramShortcode
  );
  const hasCachedImages = slides.some((s) => Boolean(s.imageUrl));
  const canToggleEmbed = Boolean(embedUrl);
  const showOfficialEmbed =
    canToggleEmbed &&
    (viewMode === "embed" ||
      (!hasCachedImages && post.source === "instagram-url" && viewMode !== "card"));

  const leadQuote =
    slides[0]?.quoteText?.trim() ||
    paragraphs[0] ||
    "Catatan dari ruang baca Suka Cerita.";

  const eyebrowLabel =
    currentSlide?.sublabel ||
    (post.highlightGroup
      ? `${post.highlightGroup.toUpperCase()} · ${resolveMediaTypeLabel(post).toUpperCase()}`
      : resolveMediaTypeLabel(post).toUpperCase());

  const goToSlide = useCallback(
    (next: number) => {
      const clamped = Math.max(0, Math.min(slides.length - 1, next));
      setSlideIdx(clamped);
    },
    [slides.length]
  );

  // Kunci scroll latar dengan kompensasi lebar scrollbar agar layout tidak bergeser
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

  // Keyboard navigation + Focus Trap (Tab / Shift+Tab)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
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
        } else if (activeEl === last || !dialogRef.current?.contains(activeEl)) {
          e.preventDefault();
          first.focus();
        }
        return;
      }

      if (e.key === "ArrowRight") {
        if (!showOfficialEmbed && safeSlideIdx < slides.length - 1) {
          e.preventDefault();
          goToSlide(safeSlideIdx + 1);
        } else if (hasNextPost) {
          e.preventDefault();
          onNextPost();
        }
      } else if (e.key === "ArrowLeft") {
        if (!showOfficialEmbed && safeSlideIdx > 0) {
          e.preventDefault();
          goToSlide(safeSlideIdx - 1);
        } else if (hasPrevPost) {
          e.preventDefault();
          onPrevPost();
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    onClose,
    showOfficialEmbed,
    safeSlideIdx,
    slides.length,
    goToSlide,
    hasNextPost,
    hasPrevPost,
    onNextPost,
    onPrevPost,
  ]);

  function handleMediaPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    pointerStartRef.current = { x: e.clientX, y: e.clientY };
  }

  function handleMediaPointerUp(e: React.PointerEvent<HTMLDivElement>) {
    const startPt = pointerStartRef.current;
    pointerStartRef.current = null;
    if (!startPt || slides.length <= 1) return;

    const dx = e.clientX - startPt.x;
    const dy = e.clientY - startPt.y;
    if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy) * 1.15) {
      triggerMicroHaptic(6);
      if (dx < 0 && safeSlideIdx < slides.length - 1) {
        goToSlide(safeSlideIdx + 1);
      } else if (dx > 0 && safeSlideIdx > 0) {
        goToSlide(safeSlideIdx - 1);
      }
    }
  }

  function handleDoubleTapMedia() {
    triggerMicroHaptic(10);
    setHeartBurstKey((k) => k + 1);
    if (!isFavorite) {
      onToggleFavorite(post.id);
    }
  }

  const dur = prefersReduced ? 0.16 : 0.78;
  const stageDelay = (sec: number) => (prefersReduced ? 0 : sec);

  return (
    <motion.div
      /* Stage 1 & 2: Backdrop opacity 0 -> 0.60 & blur 0px -> 10px */
      initial={
        prefersReduced
          ? { opacity: 0 }
          : {
              opacity: 0,
              backdropFilter: "blur(0px)",
            }
      }
      animate={
        prefersReduced
          ? { opacity: 1 }
          : {
              opacity: 1,
              backdropFilter: "blur(10px)",
            }
      }
      exit={
        prefersReduced
          ? { opacity: 0, transition: { duration: 0.14 } }
          : {
              opacity: 0,
              backdropFilter: "blur(0px)",
              transition: { duration: 0.36, delay: 0.1, ease: EDITORIAL_EASE },
            }
      }
      transition={{ duration: prefersReduced ? 0.14 : 0.46, ease: EDITORIAL_EASE }}
      onClick={onClose}
      style={{ backgroundColor: "rgba(18, 16, 13, 0.60)" }}
      className="fixed inset-0 z-[70] flex items-center justify-center p-2.5 sm:p-5 md:p-7"
      role="dialog"
      aria-modal="true"
      aria-labelledby="post-viewer-heading"
    >
      {/* Tombol prev postingan desktop */}
      {hasPrevPost && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            triggerMicroHaptic(6);
            onPrevPost();
          }}
          aria-label="Postingan sebelumnya"
          className="hidden xl:inline-flex items-center justify-center w-10 h-10 rounded-full bg-[var(--bg-surface)]/92 border border-[var(--border-hairline)] text-ink hover:border-terracotta hover:text-terracotta mr-4 shrink-0 cursor-pointer transition-colors"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
      )}

      {/* Stage 3, 4, 5: Panel slide up translateY(100% -> 0) + scale(0.92 -> 1) + opacity(0 -> 1) */}
      <motion.div
        ref={dialogRef}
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
                y: "38%",
                scale: 0.95,
                opacity: 0,
                transition: { duration: 0.38, ease: EDITORIAL_EASE },
              }
        }
        transition={{ duration: dur, ease: EDITORIAL_EASE }}
        onClick={(e) => e.stopPropagation()}
        style={{
          backgroundColor: "var(--ro-surface)",
          color: "var(--ro-ink)",
          backdropFilter: "blur(18px)",
          WebkitBackdropFilter: "blur(18px)",
        }}
        className="relative w-full max-w-[960px] max-h-[90dvh] md:max-h-[83vh] rounded-[9px] border border-[var(--border-hairline)] shadow-[var(--shadow-paper)] overflow-y-auto md:overflow-hidden overscroll-contain flex flex-col"
      >
        {/* MOBILE (< 768px) Urutan 1: Author Header Sticky di paling atas + tombol tutup × */}
        <div
          style={{
            backgroundColor: "var(--ro-surface)",
            backdropFilter: "blur(10px)",
            WebkitBackdropFilter: "blur(10px)",
          }}
          className="md:hidden sticky top-0 z-30 flex items-center justify-between gap-3 px-4 py-3 border-b border-[var(--border-hairline)]"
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

        {/* Grid 60:40 Desktop / 1 Kolom Mobile (Konten Tulisan -> Metadata & Media) */}
        <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] md:flex-1 md:min-h-0">
          {/* KOLOM KIRI (60%): Fokus Bacaan — Eyebrow, Judul/Kutipan, Prosa, Hashtag, Daftar Slide */}
          <div className="px-5 py-6 sm:px-8 sm:py-8 md:overflow-y-auto md:overscroll-contain flex flex-col justify-between gap-6">
            <div className="space-y-6">
              {/* Stage 6a: Eyebrow Kategori + Tanggal (tabular-nums) + Judul/Kutipan */}
              <motion.header
                initial={prefersReduced ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: prefersReduced ? 0.12 : 0.44,
                  delay: stageDelay(0.24),
                  ease: EDITORIAL_EASE,
                }}
                className="space-y-3"
              >
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-medium uppercase tracking-[0.11em] tabular-nums">
                  <span className="text-terracotta">{eyebrowLabel}</span>
                  <span aria-hidden="true" className="text-ink-muted/60">
                    ·
                  </span>
                  <span className="text-ink-muted">
                    {formatIndonesianDate(post.publishedAt)}
                  </span>
                  {post.isExample && (
                    <>
                      <span aria-hidden="true" className="text-ink-muted/60">
                        ·
                      </span>
                      <span className="text-ink-muted">Contoh</span>
                    </>
                  )}
                </div>

                {/* Template 1: Kutipan — Serif besar italic + atribusi ringkas */}
                {template === "kutipan" && (
                  <div className="space-y-3 pt-2 pb-1">
                    <blockquote
                      id="post-viewer-heading"
                      className="font-serif italic text-[1.72rem] sm:text-[2.1rem] leading-[1.34] text-[var(--ro-ink)]"
                    >
                      “{leadQuote}”
                    </blockquote>
                    <p className="font-sans text-xs font-medium text-ink-muted tracking-[0.04em]">
                      {authorName}
                      {post.linkedWorkTitle ? ` · ${post.linkedWorkTitle}` : ""}
                    </p>
                  </div>
                )}

                {/* Template 2: Puisi — Jeda larik & spasi bait utuh, line-height 1.92 */}
                {template === "puisi" && (
                  <div className="space-y-2.5 pt-1">
                    <h2
                      id="post-viewer-heading"
                      className="font-serif italic text-[1.35rem] sm:text-[1.6rem] font-medium text-[var(--ro-ink)] leading-snug"
                    >
                      Larik Puisi — {authorName}
                    </h2>
                    <div className="font-[family-name:var(--font-literary)] text-[1.06rem] sm:text-[1.15rem] leading-[1.92] whitespace-pre-line text-[var(--ro-ink)] border-l-2 border-terracotta/55 pl-5 py-1">
                      {leadQuote}
                    </div>
                  </div>
                )}

                {/* Template 3 & 4: Cerpen / Novel — Judul + label bab/rak + prosa ~58–60ch */}
                {(template === "cerpen" || template === "novel") && (
                  <div className="space-y-3 pt-0.5">
                    <h2
                      id="post-viewer-heading"
                      className="font-serif text-[1.65rem] sm:text-[1.95rem] font-semibold leading-[1.22] tracking-[-0.01em] text-[var(--ro-ink)]"
                    >
                      {template === "novel" ? (
                        <>
                          Cuplikan <span className="italic font-normal">Novel</span>
                        </>
                      ) : (
                        <>
                          Petikan <span className="italic font-normal">Cerpen</span>
                        </>
                      )}
                    </h2>
                    <p className="font-[family-name:var(--font-literary)] italic text-[1.05rem] sm:text-[1.12rem] leading-[1.72] text-[var(--ro-ink)]/95 max-w-[60ch]">
                      “{leadQuote}”
                    </p>
                  </div>
                )}

                {/* Template 5: Postingan Instagram / Catatan / Reels */}
                {template === "instagram" && (
                  <h2
                    id="post-viewer-heading"
                    className="font-serif italic text-[1.55rem] sm:text-[1.85rem] font-medium leading-[1.3] text-[var(--ro-ink)] pt-0.5"
                  >
                    “{leadQuote}”
                  </h2>
                )}
              </motion.header>

              {/* Stage 6b: Deskripsi / Prosa + Hashtag Chips Minimalis */}
              <motion.div
                initial={prefersReduced ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: prefersReduced ? 0.12 : 0.46,
                  delay: stageDelay(0.32),
                  ease: EDITORIAL_EASE,
                }}
                className="space-y-5"
              >
                {paragraphs.length > 0 && (
                  <div
                    className={`space-y-3 ${
                      template === "cerpen"
                        ? "font-[family-name:var(--font-literary)] text-[0.98rem] leading-[1.76] max-w-[58ch]"
                        : template === "novel"
                          ? "font-[family-name:var(--font-literary)] text-[0.98rem] leading-[1.76] max-w-[60ch]"
                          : "font-sans text-sm sm:text-[15px] leading-[1.74] max-w-[58ch]"
                    } text-ink-soft`}
                  >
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
                        className="inline-flex items-center px-2.5 py-1 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)]/75 text-[11.5px] font-medium text-terracotta"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                )}

                {/* Pemisah Hairline + Daftar Slide Interaktif (untuk Carousel) */}
                {slides.length > 1 && (
                  <div className="pt-5 border-t border-[var(--border-hairline)] space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 editorial-meta text-ink-muted">
                        <Layers className="w-3.5 h-3.5 text-terracotta" />
                        <span>Daftar Lembar Carousel</span>
                      </span>
                      <span className="text-[11px] font-medium tabular-nums text-ink-muted">
                        {safeSlideIdx + 1}/{slides.length}
                      </span>
                    </div>

                    <ol className="divide-y divide-[var(--border-hairline)] border-y border-[var(--border-hairline)]">
                      {slides.map((s, idx) => {
                        const active = idx === safeSlideIdx;
                        const labelText =
                          s.quoteText?.trim() ||
                          s.alt ||
                          `Lembar ${idx + 1}`;
                        return (
                          <li key={idx}>
                            <button
                              type="button"
                              onClick={() => {
                                triggerMicroHaptic(6);
                                setViewMode("card");
                                goToSlide(idx);
                              }}
                              className={`w-full text-left flex items-baseline gap-3 py-2.5 px-2.5 -mx-0 transition-colors cursor-pointer ${
                                active
                                  ? "bg-[var(--bg-subtle)]/80 text-ink border-l-2 border-terracotta"
                                  : "text-ink-soft hover:bg-[var(--surface-hover)] hover:text-ink border-l-2 border-transparent"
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

            {/* Footer kecil kolom kiri (Desktop): info navigasi keyboard */}
            <div className="hidden md:flex items-center justify-between pt-4 border-t border-[var(--border-hairline)] text-[11px] text-ink-muted tabular-nums">
              <span>
                {slides.length > 1
                  ? "Gunakan ← / → untuk berpindah slide · ESC untuk tutup"
                  : "Tekan ESC atau klik luar panel untuk menutup"}
              </span>
              {post.linkedWorkSlug && (
                <Link
                  href={`/baca/${post.linkedWorkSlug}`}
                  onClick={onClose}
                  className="inline-flex items-center gap-1 font-medium text-terracotta hover:underline"
                >
                  <span>Buka naskah</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              )}
            </div>
          </div>

          {/* KOLOM KANAN (40%): Permukaan #EDE7DA semi-transparan — Author Header (Desktop), Metadata, Media Preview, Aksi */}
          <aside
            style={{ backgroundColor: "var(--ro-surface-aside)" }}
            className="border-t md:border-t-0 md:border-l border-[var(--border-hairline)] md:overflow-y-auto md:overscroll-contain flex flex-col justify-between"
          >
            <div className="p-5 sm:p-6 space-y-5">
              {/* Stage 6c: Author Header Desktop + tombol tutup × minimalis */}
              <motion.div
                initial={prefersReduced ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: prefersReduced ? 0.12 : 0.42,
                  delay: stageDelay(0.28),
                  ease: EDITORIAL_EASE,
                }}
                className="hidden md:flex items-center justify-between gap-3 pb-4 border-b border-[var(--border-hairline)]"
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
                    <p className="text-sm font-semibold text-ink truncate">
                      Suka Cerita
                    </p>
                    {profileUrl ? (
                      <a
                        href={profileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block text-[11.5px] text-terracotta hover:underline truncate"
                      >
                        {username}
                      </a>
                    ) : (
                      <p className="text-[11.5px] text-ink-muted truncate">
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
                  className="inline-flex items-center justify-center w-8 h-8 rounded-[5px] border border-[var(--border-hairline)] bg-[var(--bg-surface)]/85 hover:border-terracotta text-ink-soft hover:text-ink transition-colors cursor-pointer shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta/70"
                >
                  <X className="w-4 h-4" />
                </button>
              </motion.div>

              {/* Metadata Ringkas (Terbit, Sumber, Jenis) */}
              <motion.dl
                initial={prefersReduced ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: prefersReduced ? 0.12 : 0.42,
                  delay: stageDelay(0.34),
                  ease: EDITORIAL_EASE,
                }}
                className="grid grid-cols-3 gap-2 pb-4 border-b border-[var(--border-hairline)] text-[11px] tabular-nums"
              >
                <div>
                  <dt className="text-ink-muted uppercase tracking-[0.08em] text-[10px]">
                    Terbit
                  </dt>
                  <dd className="text-ink font-medium mt-0.5 truncate">
                    {formatIndonesianDate(post.publishedAt)}
                  </dd>
                </div>
                <div>
                  <dt className="text-ink-muted uppercase tracking-[0.08em] text-[10px]">
                    Sumber
                  </dt>
                  <dd className="text-ink font-medium mt-0.5 truncate">
                    {resolveSourceLabel(post)}
                  </dd>
                </div>
                <div>
                  <dt className="text-ink-muted uppercase tracking-[0.08em] text-[10px]">
                    Jenis
                  </dt>
                  <dd className="text-ink font-medium mt-0.5 truncate">
                    {resolveMediaTypeLabel(post)}
                  </dd>
                </div>
              </motion.dl>

              {/* Toggle Embed Asli / Kartu Ringkas (khusus postingan dengan tautan IG valid) */}
              {canToggleEmbed && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-ink-muted">
                    Tampilan Media
                  </span>
                  <div className="inline-flex rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-0.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setViewMode("card")}
                      className={`px-2.5 py-1 rounded-[3px] transition-colors cursor-pointer ${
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
                      className={`px-2.5 py-1 rounded-[3px] transition-colors cursor-pointer ${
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

              {/* Stage 7: Media Preview terungkap paling akhir dengan clip-path: inset(100% 0 0 0) -> inset(0) */}
              <motion.div
                initial={
                  prefersReduced
                    ? { opacity: 0 }
                    : { clipPath: "inset(100% 0% 0% 0%)", opacity: 0.45 }
                }
                animate={
                  prefersReduced
                    ? { opacity: 1 }
                    : { clipPath: "inset(0% 0% 0% 0%)", opacity: 1 }
                }
                transition={{
                  duration: prefersReduced ? 0.14 : 0.48,
                  delay: stageDelay(0.42),
                  ease: EDITORIAL_EASE,
                }}
                className="space-y-2.5"
              >
                {showOfficialEmbed && embedUrl ? (
                  <div className="w-full rounded-[6px] overflow-hidden border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                    <iframe
                      src={embedUrl}
                      title={`Postingan Instagram ${post.instagramShortcode}`}
                      className="w-full h-[420px] border-0"
                      loading="lazy"
                    />
                  </div>
                ) : (
                  <div
                    onPointerDown={handleMediaPointerDown}
                    onPointerUp={handleMediaPointerUp}
                    onDoubleClick={handleDoubleTapMedia}
                    style={{ touchAction: "pan-y" }}
                    className={`relative w-full ${mediaAspectClass} max-h-[340px] mx-auto rounded-[6px] overflow-hidden border border-[var(--border-hairline)] bg-[var(--bg-surface)] select-none group`}
                  >
                    {/* Indikator 1/N DM Sans tabular-nums */}
                    {slides.length > 1 && (
                      <div className="pointer-events-none absolute top-3 right-3 z-20 px-2 py-0.5 rounded-[4px] bg-[#1D1B18]/78 text-[#F7F4EC] font-sans text-[11px] font-medium tabular-nums">
                        {safeSlideIdx + 1}/{slides.length}
                      </div>
                    )}

                    {/* Horizontal translate3d Carousel Track */}
                    <div
                      style={{
                        transform: `translate3d(-${safeSlideIdx * 100}%, 0, 0)`,
                        transition: prefersReduced
                          ? "none"
                          : "transform 420ms cubic-bezier(0.22, 1, 0.36, 1)",
                      }}
                      className="w-full h-full flex"
                    >
                      {slides.map((slide, idx) => (
                        <div
                          key={idx}
                          className="w-full h-full shrink-0 relative flex items-center justify-center"
                        >
                          {slide.imageUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={slide.imageUrl}
                              alt={slide.alt}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div
                              style={{ backgroundColor: palette.bgHex }}
                              className={`w-full h-full flex flex-col justify-between p-5 sm:p-6 ${palette.textClass}`}
                            >
                              <span className="font-sans text-[9.5px] font-medium uppercase tracking-[0.12em] tabular-nums opacity-80">
                                {slide.sublabel ||
                                  post.highlightGroup ||
                                  "ARSIP"}
                              </span>

                              <p className="font-serif italic text-lg sm:text-[1.28rem] leading-[1.38] whitespace-pre-line my-auto py-3">
                                “{slide.quoteText || post.caption}”
                              </p>

                              <div
                                className={`pt-2.5 border-t ${palette.borderClass} flex items-center justify-between font-sans text-[9.5px] uppercase tracking-[0.11em] opacity-75`}
                              >
                                <span>Suka Cerita</span>
                                <span>{username}</span>
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>

                    {/* Tombol bulat prev/next carousel */}
                    {slides.length > 1 && safeSlideIdx > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          triggerMicroHaptic(6);
                          goToSlide(safeSlideIdx - 1);
                        }}
                        aria-label="Slide sebelumnya"
                        className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-[var(--bg-surface)]/92 border border-[var(--border-hairline)] text-ink hover:text-terracotta absolute left-2.5 top-1/2 -translate-y-1/2 z-20 transition-opacity cursor-pointer shadow-xs"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                    )}
                    {slides.length > 1 && safeSlideIdx < slides.length - 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          triggerMicroHaptic(6);
                          goToSlide(safeSlideIdx + 1);
                        }}
                        aria-label="Slide berikutnya"
                        className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-[var(--bg-surface)]/92 border border-[var(--border-hairline)] text-ink hover:text-terracotta absolute right-2.5 top-1/2 -translate-y-1/2 z-20 transition-opacity cursor-pointer shadow-xs"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    )}

                    {/* Titik pagination tipis */}
                    {slides.length > 1 && (
                      <div className="absolute bottom-2.5 inset-x-0 z-20 flex items-center justify-center gap-1.5">
                        {slides.map((_, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => {
                              triggerMicroHaptic(6);
                              goToSlide(idx);
                            }}
                            aria-label={`Slide ${idx + 1}`}
                            style={{ width: idx === safeSlideIdx ? 18 : 6 }}
                            className={`h-[5px] rounded-full transition-[width,background-color] duration-300 ease-out cursor-pointer ${
                              idx === safeSlideIdx
                                ? palette.isLight && !currentSlide?.imageUrl
                                  ? "bg-[#1D1B18]"
                                  : "bg-[#F7F4EC]"
                                : palette.isLight && !currentSlide?.imageUrl
                                  ? "bg-[#1D1B18]/35 hover:bg-[#1D1B18]/65"
                                  : "bg-[#F7F4EC]/45 hover:bg-[#F7F4EC]/80"
                            }`}
                          />
                        ))}
                      </div>
                    )}

                    {/* Animasi hati halus saat double-tap / double-click */}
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
                )}

                {/* Caption Slide Dinamis di bawah media */}
                {currentSlide?.alt && !showOfficialEmbed && (
                  <p className="text-[11.5px] leading-relaxed text-ink-muted">
                    {slides.length > 1 && (
                      <span className="font-medium text-ink tabular-nums mr-1.5">
                        Lembar {safeSlideIdx + 1}:
                      </span>
                    )}
                    {currentSlide.alt}
                  </p>
                )}
              </motion.div>
            </div>

            {/* Footer Aksi Kolom Kanan */}
            <div className="px-5 py-4 sm:px-6 pb-[calc(1rem+env(safe-area-inset-bottom))] md:pb-5 border-t border-[var(--border-hairline)] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    triggerMicroHaptic(8);
                    onToggleFavorite(post.id);
                  }}
                  className={`inline-flex items-center gap-2 min-h-[38px] px-3 py-1.5 rounded-[5px] border text-xs font-medium transition-colors cursor-pointer ${
                    isFavorite
                      ? "border-terracotta/55 bg-terracotta/12 text-terracotta"
                      : "border-[var(--border-hairline)] bg-[var(--bg-surface)] text-ink-soft hover:text-ink hover:border-terracotta/50"
                  }`}
                >
                  <Heart
                    className={`w-3.5 h-3.5 stroke-[1.7] ${
                      isFavorite ? "fill-current" : ""
                    }`}
                  />
                  <span>
                    {isFavorite ? "Tersimpan di Favorit" : "Simpan Favorit"}
                  </span>
                </button>

                {post.permalink && (
                  <a
                    href={post.permalink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-soft hover:text-terracotta transition-colors py-1"
                  >
                    <span>Buka di Instagram</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>

              {post.linkedWorkSlug && (
                <Link
                  href={`/baca/${post.linkedWorkSlug}`}
                  onClick={onClose}
                  style={{
                    backgroundColor: "var(--btn-bg)",
                    color: "var(--btn-text)",
                  }}
                  className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-[5px] hover:opacity-90 text-xs sm:text-[13px] font-medium transition-opacity"
                >
                  <span className="truncate">
                    Baca Naskah Lengkap
                    {post.linkedWorkTitle ? `: ${post.linkedWorkTitle}` : ""}
                  </span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </Link>
              )}
            </div>
          </aside>
        </div>
      </motion.div>

      {/* Tombol next postingan desktop */}
      {hasNextPost && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            triggerMicroHaptic(6);
            onNextPost();
          }}
          aria-label="Postingan berikutnya"
          className="hidden xl:inline-flex items-center justify-center w-10 h-10 rounded-full bg-[var(--bg-surface)]/92 border border-[var(--border-hairline)] text-ink hover:border-terracotta hover:text-terracotta ml-4 shrink-0 cursor-pointer transition-colors"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      )}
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
    <AnimatePresence mode="wait">
      {props.post && (
        <PostViewerDialog
          key={props.post.id}
          {...props}
          post={props.post}
        />
      )}
    </AnimatePresence>,
    document.body
  );
}
