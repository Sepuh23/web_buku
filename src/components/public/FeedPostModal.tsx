"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Heart,
  X,
} from "lucide-react";
import type { FeedPost } from "@/types/database";
import { getInstagramEmbedUrl } from "@/lib/instagram-url";
import { useSmoothScroll } from "@/components/SmoothScrollProvider";
import { formatIndonesianDate } from "@/lib/slug";
import { triggerMicroHaptic } from "@/lib/haptics";

interface FeedPostModalProps {
  post: FeedPost;
  username: string;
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

function getTypographyCardStyle(accent?: string): string {
  switch (accent) {
    case "slate":
      return "bg-[#344E51] text-[#F7F3EC]";
    case "ochre":
      return "bg-[#EFE9DE] text-[#1D1B18] border-y border-[#7F6330]/35";
    default:
      return "bg-[#9C3B26] text-[#F7F3EC]";
  }
}

function renderFormattedCaption(caption: string) {
  const paragraphs = caption.split(/\n+/).filter((p) => p.trim().length > 0);
  if (paragraphs.length === 0) return null;

  return paragraphs.map((para, pIdx) => {
    const tokens = para.split(/(#[\w\u00C0-\u024F]+)/g);
    return (
      <p key={pIdx} className="text-sm leading-[1.75] text-ink">
        {tokens.map((tok, tIdx) =>
          tok.startsWith("#") ? (
            <span key={tIdx} className="text-terracotta/90 font-medium">
              {tok}
            </span>
          ) : (
            <span key={tIdx}>{tok}</span>
          )
        )}
      </p>
    );
  });
}

export function FeedPostModal({
  post,
  username,
  avatarUrl,
  authorName,
  isFavorite,
  onToggleFavorite,
  hasPrevPost,
  hasNextPost,
  onPrevPost,
  onNextPost,
  onClose,
}: FeedPostModalProps) {
  const { stop, start, setOverlayOpen } = useSmoothScroll();
  const carouselRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const touchStartYRef = useRef<number | null>(null);

  const [slideIdx, setSlideIdx] = useState(0);
  const [heartBurstKey, setHeartBurstKey] = useState(0);

  const slides =
    post.slides.length > 0
      ? post.slides
      : [
          {
            imageUrl: post.coverImageUrl,
            alt: post.caption.slice(0, 120) || "Postingan Suka Cerita",
            quoteText: post.caption,
          },
        ];

  const embedUrl = getInstagramEmbedUrl(
    post.instagramType,
    post.instagramShortcode
  );
  const hasCachedImages = slides.some((s) => Boolean(s.imageUrl));
  const useOfficialEmbed =
    !hasCachedImages && Boolean(embedUrl) && post.source === "instagram-url";

  const scrollToSlide = useCallback((nextIdx: number) => {
    const el = carouselRef.current;
    if (!el) return;
    const clamped = Math.max(0, Math.min(slides.length - 1, nextIdx));
    setSlideIdx(clamped);
    el.scrollTo({
      left: clamped * el.clientWidth,
      behavior: "smooth",
    });
  }, [slides.length]);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    stop();
    setOverlayOpen(true);
    closeBtnRef.current?.focus();

    return () => {
      document.body.style.overflow = prevOverflow;
      start();
      setOverlayOpen(false);
    };
  }, [stop, start, setOverlayOpen]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      } else if (e.key === "ArrowRight") {
        if (!useOfficialEmbed && slideIdx < slides.length - 1) {
          scrollToSlide(slideIdx + 1);
        } else if (hasNextPost) {
          onNextPost();
        }
      } else if (e.key === "ArrowLeft") {
        if (!useOfficialEmbed && slideIdx > 0) {
          scrollToSlide(slideIdx - 1);
        } else if (hasPrevPost) {
          onPrevPost();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    onClose,
    useOfficialEmbed,
    slideIdx,
    slides.length,
    scrollToSlide,
    hasNextPost,
    hasPrevPost,
    onNextPost,
    onPrevPost,
  ]);

  function handleCarouselScroll() {
    const el = carouselRef.current;
    if (!el || el.clientWidth <= 0) return;
    const next = Math.round(el.scrollLeft / el.clientWidth);
    if (next !== slideIdx) {
      setSlideIdx(Math.max(0, Math.min(slides.length - 1, next)));
    }
  }

  function handleDoubleTapMedia() {
    triggerMicroHaptic(10);
    setHeartBurstKey((k) => k + 1);
    if (!isFavorite) {
      onToggleFavorite(post.id);
    }
  }

  function handleTouchStart(e: React.TouchEvent<HTMLDivElement>) {
    touchStartYRef.current = e.touches[0]?.clientY ?? null;
  }

  function handleTouchEnd(e: React.TouchEvent<HTMLDivElement>) {
    const startY = touchStartYRef.current;
    touchStartYRef.current = null;
    if (startY === null) return;
    const endY = e.changedTouches[0]?.clientY ?? startY;
    if (endY - startY > 95) {
      onClose();
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-[6px] sm:p-5 md:p-8"
      role="dialog"
      aria-modal="true"
      aria-label="Detail postingan Feed Suka Cerita"
    >
      {/* Tombol navigasi antar postingan di luar modal (desktop) */}
      {hasPrevPost && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onPrevPost();
          }}
          aria-label="Postingan sebelumnya"
          className="hidden lg:inline-flex items-center justify-center w-10 h-10 rounded-full bg-paper/90 border border-border-warm text-ink hover:text-terracotta mr-4 shrink-0 cursor-pointer transition-colors"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
      )}

      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.96 }}
        transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
        onClick={(e) => e.stopPropagation()}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="relative w-full h-[100dvh] sm:h-auto sm:max-h-[90vh] sm:max-w-[960px] bg-paper sm:border border-border-warm sm:rounded-[6px] overflow-y-auto md:overflow-hidden flex flex-col md:grid md:grid-cols-12 shadow-[var(--shadow-paper)]"
      >
        {/* Top bar mobile (360px): header akun + tombol tutup X */}
        <div className="md:hidden sticky top-0 z-30 flex items-center justify-between px-4 py-3 bg-paper border-b border-border-warm pt-[calc(0.75rem+env(safe-area-inset-top))]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-full overflow-hidden border border-border-warm bg-band flex items-center justify-center shrink-0">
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
              <p className="font-mono text-[10px] text-ink-muted truncate">
                {username}
              </p>
            </div>
          </div>

          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Tutup postingan"
            className="inline-flex items-center justify-center w-10 h-10 rounded-[4px] border border-border-warm bg-cream text-ink cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sisi Kiri (60% / 7 kolom): Carousel Media 4:5 atau Official Instagram Embed */}
        <div className="md:col-span-7 relative bg-band flex items-center justify-center overflow-hidden group">
          {useOfficialEmbed && embedUrl ? (
            <div className="w-full min-h-[440px] md:min-h-[560px] flex items-center justify-center bg-paper p-2">
              <iframe
                src={embedUrl}
                title={`Postingan Instagram ${post.instagramShortcode}`}
                className="w-full h-[520px] md:h-[580px] border-0 rounded-[4px]"
                loading="lazy"
                allowTransparency
              />
            </div>
          ) : (
            <div
              onDoubleClick={handleDoubleTapMedia}
              className="relative w-full aspect-[4/5] max-h-[76vh] select-none"
            >
              {/* Indikator 1/N tipis di pojok kanan atas */}
              {slides.length > 1 && (
                <div className="pointer-events-none absolute top-3.5 right-3.5 z-20 px-2.5 py-1 rounded-[4px] bg-[#1D1B18]/75 text-[#F7F3EC] font-mono text-[10px] tracking-[0.1em]">
                  {slideIdx + 1}/{slides.length}
                </div>
              )}

              {/* Carousel Native CSS Scroll-Snap */}
              <div
                ref={carouselRef}
                onScroll={handleCarouselScroll}
                className="w-full h-full flex overflow-x-auto snap-x snap-mandatory scrollbar-none"
              >
                {slides.map((slide, idx) => (
                  <div
                    key={idx}
                    className="w-full h-full shrink-0 snap-center relative flex items-center justify-center"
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
                        className={`w-full h-full flex flex-col justify-between p-8 sm:p-11 ${getTypographyCardStyle(
                          post.accent
                        )}`}
                      >
                        <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.16em] opacity-75">
                          <span>{slide.sublabel || post.highlightGroup || "Arsip"}</span>
                          {post.isExample && <span>Contoh</span>}
                        </div>

                        <p className="font-serif italic text-2xl sm:text-[1.95rem] leading-[1.35] whitespace-pre-line my-auto py-4">
                          “{slide.quoteText || post.caption}”
                        </p>

                        <div className="pt-4 border-t border-current/20 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.14em] opacity-75">
                          <span>Suka Cerita · {authorName}</span>
                          <span>{username}</span>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Panah kiri-kanan minimalis saat hover desktop */}
              {slides.length > 1 && slideIdx > 0 && (
                <button
                  type="button"
                  onClick={() => scrollToSlide(slideIdx - 1)}
                  aria-label="Slide sebelumnya"
                  className="hidden sm:inline-flex items-center justify-center w-9 h-9 rounded-full bg-paper/90 border border-border-warm text-ink hover:text-terracotta absolute left-3 top-1/2 -translate-y-1/2 z-20 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
              )}
              {slides.length > 1 && slideIdx < slides.length - 1 && (
                <button
                  type="button"
                  onClick={() => scrollToSlide(slideIdx + 1)}
                  aria-label="Slide berikutnya"
                  className="hidden sm:inline-flex items-center justify-center w-9 h-9 rounded-full bg-paper/90 border border-border-warm text-ink hover:text-terracotta absolute right-3 top-1/2 -translate-y-1/2 z-20 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              )}

              {/* Titik pagination di bawah (titik aktif memanjang halus 6px -> 18px) */}
              {slides.length > 1 && (
                <div className="absolute bottom-3.5 inset-x-0 z-20 flex items-center justify-center gap-1.5">
                  {slides.map((_, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => scrollToSlide(idx)}
                      aria-label={`Slide ${idx + 1}`}
                      style={{
                        width: idx === slideIdx ? 18 : 6,
                      }}
                      className={`h-[6px] rounded-full transition-[width,background-color] duration-300 ease-out cursor-pointer ${
                        idx === slideIdx
                          ? "bg-[#F7F3EC] shadow-xs"
                          : "bg-[#F7F3EC]/45 hover:bg-[#F7F3EC]/75"
                      }`}
                    />
                  ))}
                </div>
              )}

              {/* Animasi hati tipis saat double-tap / double-click */}
              {heartBurstKey > 0 && (
                <div
                  key={heartBurstKey}
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center"
                >
                  <Heart className="w-16 h-16 text-[#F7F3EC] drop-shadow-md stroke-[1.5] animate-heart-burst" />
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sisi Kanan (40% / 5 kolom): Header Akun, Caption Lengkap, Tanggal & CTA */}
        <div className="md:col-span-5 flex flex-col justify-between bg-paper border-t md:border-t-0 md:border-l border-border-warm min-h-0">
          {/* Header akun desktop + tombol tutup */}
          <div className="hidden md:flex items-center justify-between gap-3 px-5 py-4 border-b border-border-warm">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-full overflow-hidden border border-border-warm bg-band flex items-center justify-center shrink-0">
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
                <p className="font-mono text-[10px] text-ink-muted truncate">
                  {username}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup modal"
              className="inline-flex items-center justify-center w-9 h-9 rounded-[4px] border border-border-warm bg-cream hover:border-border-strong text-ink-soft hover:text-ink transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Caption Lengkap */}
          <div className="flex-1 overflow-y-auto px-5 py-5 space-y-4">
            <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted">
              <span>{formatIndonesianDate(post.publishedAt)}</span>
              {post.highlightGroup && (
                <>
                  <span>·</span>
                  <span className="text-terracotta">{post.highlightGroup}</span>
                </>
              )}
              {post.isExample && (
                <>
                  <span>·</span>
                  <span>Contoh Kurasi</span>
                </>
              )}
            </div>

            <div className="space-y-3">
              {renderFormattedCaption(post.caption)}
            </div>
          </div>

          {/* Footer Aksi */}
          <div className="px-5 py-4 pb-[calc(1rem+env(safe-area-inset-bottom))] md:pb-4 border-t border-border-warm space-y-3 bg-cream/40">
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  triggerMicroHaptic(8);
                  onToggleFavorite(post.id);
                }}
                className={`inline-flex items-center gap-2 min-h-[40px] px-3 py-1.5 rounded-[4px] border text-xs font-medium transition-colors cursor-pointer ${
                  isFavorite
                    ? "border-terracotta/50 bg-terracotta/10 text-terracotta"
                    : "border-border-warm bg-paper text-ink-soft hover:text-ink"
                }`}
              >
                <Heart
                  className={`w-4 h-4 stroke-[1.6] ${
                    isFavorite ? "fill-current" : ""
                  }`}
                />
                <span>{isFavorite ? "Tersimpan di Favorit" : "Simpan Favorit"}</span>
              </button>

              {post.permalink && (
                <a
                  href={post.permalink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs text-ink-soft hover:text-terracotta transition-colors py-1"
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
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-[4px] hover:opacity-90 text-xs sm:text-sm font-medium transition-opacity"
              >
                <span>
                  Baca Naskah Lengkap
                  {post.linkedWorkTitle ? `: ${post.linkedWorkTitle}` : ""}
                </span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </Link>
            )}
          </div>
        </div>
      </motion.div>

      {hasNextPost && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onNextPost();
          }}
          aria-label="Postingan berikutnya"
          className="hidden lg:inline-flex items-center justify-center w-10 h-10 rounded-full bg-paper/90 border border-border-warm text-ink hover:text-terracotta ml-4 shrink-0 cursor-pointer transition-colors"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      )}
    </motion.div>
  );
}
