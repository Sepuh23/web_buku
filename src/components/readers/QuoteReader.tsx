"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Heart,
  Share2,
  X,
} from "lucide-react";
import type { FeedAccent, FeedSlide } from "@/types/database";
import {
  EDITORIAL_EASE,
  shareReadingItem,
} from "@/components/readers/reader-types";
import { formatIndonesianDate } from "@/lib/slug";
import { triggerMicroHaptic } from "@/lib/haptics";

export interface QuoteReaderProps {
  variant: "overlay" | "page";
  id: string;
  quoteText: string;
  slides?: FeedSlide[];
  caption?: string;
  categoryLabel: string;
  authorName: string;
  publishedAt: string | null;
  accent?: FeedAccent;
  isLightCard?: boolean;
  isExample?: boolean;
  permalink?: string | null;
  officialEmbedUrl?: string | null;
  linkedWorkSlug?: string | null;
  linkedWorkTitle?: string | null;
  shareUrl?: string;
  isSaved: boolean;
  onToggleSave: () => void;
  onClose?: () => void;
}

function resolveQuotePalette(accent?: FeedAccent, isLightCard?: boolean) {
  if (isLightCard) {
    return {
      bg: "#FCFAF5",
      ink: "#292720",
      muted: "#6B5E52",
      hairline: "rgba(41, 39, 32, 0.14)",
      pillBg: "rgba(41, 39, 32, 0.05)",
      pillBorder: "rgba(41, 39, 32, 0.18)",
      accentText: "#A45F4B",
      isDarkSurface: false,
    };
  }
  if (accent === "slate") {
    return {
      bg: "#294744",
      ink: "#FCFAF5",
      muted: "rgba(252, 250, 245, 0.78)",
      hairline: "rgba(252, 250, 245, 0.2)",
      pillBg: "rgba(252, 250, 245, 0.09)",
      pillBorder: "rgba(252, 250, 245, 0.26)",
      accentText: "#F2D5C9",
      isDarkSurface: true,
    };
  }
  if (accent === "ochre") {
    return {
      bg: "#F6F2E9",
      ink: "#292720",
      muted: "#6B5E52",
      hairline: "rgba(137, 121, 107, 0.28)",
      pillBg: "rgba(41, 39, 32, 0.05)",
      pillBorder: "rgba(137, 121, 107, 0.35)",
      accentText: "#A45F4B",
      isDarkSurface: false,
    };
  }
  return {
    bg: "#A45F4B",
    ink: "#FCFAF5",
    muted: "rgba(252, 250, 245, 0.82)",
    hairline: "rgba(252, 250, 245, 0.22)",
    pillBg: "rgba(252, 250, 245, 0.1)",
    pillBorder: "rgba(252, 250, 245, 0.28)",
    accentText: "#FCFAF5",
    isDarkSurface: true,
  };
}

function cleanCaption(raw?: string): { note: string; hashtags: string[] } {
  if (!raw?.trim()) return { note: "", hashtags: [] };
  const matches = raw.match(/#[\w\u00C0-\u024F]+/g) ?? [];
  const hashtags = Array.from(new Set(matches));
  const note = raw
    .replace(/#[\w\u00C0-\u024F]+/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
  return { note, hashtags };
}

/**
 * 01. QUOTE READING — SINGLE QUOTE VIEWER
 *
 * Satu panel editorial murni yang warnanya mengikuti kartu kutipan.
 * DILARANG menampilkan daftar halaman, daftar bab, progress baca buku,
 * sidebar daftar lembar, atau tombol halaman berikutnya.
 * Navigasi carousel hanya muncul jika memang ada > 1 slide.
 */
export function QuoteReader({
  variant,
  quoteText,
  slides = [],
  caption,
  categoryLabel,
  authorName,
  publishedAt,
  accent = "terracotta",
  isLightCard = false,
  isExample = false,
  permalink,
  officialEmbedUrl,
  linkedWorkSlug,
  linkedWorkTitle,
  shareUrl,
  isSaved,
  onToggleSave,
  onClose,
}: QuoteReaderProps) {
  const prefersReduced = useReducedMotion();
  const [slideIdx, setSlideIdx] = useState(0);
  const [slideDir, setSlideDir] = useState<-1 | 1>(1);
  const [shareState, setShareState] = useState<"idle" | "copied" | "shared">(
    "idle"
  );
  const [showOfficialEmbed, setShowOfficialEmbed] = useState(false);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  const normalizedSlides = useMemo<FeedSlide[]>(() => {
    if (slides.length > 0) return slides;
    return [
      {
        imageUrl: undefined,
        alt: quoteText.slice(0, 80),
        quoteText,
        sublabel: categoryLabel,
      },
    ];
  }, [slides, quoteText, categoryLabel]);

  const hasCarousel = normalizedSlides.length > 1;
  const safeIdx = Math.min(slideIdx, normalizedSlides.length - 1);
  const currentSlide = normalizedSlides[safeIdx];
  const activeQuote =
    currentSlide?.quoteText?.trim() || quoteText.trim() || caption?.trim() || "";
  const activeImage = currentSlide?.imageUrl ?? null;
  const activeVideo = currentSlide?.videoUrl ?? null;

  const palette = resolveQuotePalette(accent, isLightCard);
  const { note, hashtags } = useMemo(() => cleanCaption(caption), [caption]);

  const keyHandlerRef = useRef<(e: KeyboardEvent) => void>(() => {});

  useEffect(() => {
    keyHandlerRef.current = (e: KeyboardEvent) => {
      if (!hasCarousel) return;
      if (e.key === "ArrowRight" && safeIdx < normalizedSlides.length - 1) {
        e.preventDefault();
        setSlideDir(1);
        setSlideIdx(safeIdx + 1);
      } else if (e.key === "ArrowLeft" && safeIdx > 0) {
        e.preventDefault();
        setSlideDir(-1);
        setSlideIdx(safeIdx - 1);
      }
    };
  }, [hasCarousel, safeIdx, normalizedSlides.length]);

  useEffect(() => {
    const listener = (e: KeyboardEvent) => keyHandlerRef.current(e);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);

  async function handleShare() {
    triggerMicroHaptic(6);
    const resolvedUrl =
      shareUrl ||
      (typeof window !== "undefined" ? window.location.href : "");
    const res = await shareReadingItem({
      title: `Kutipan — ${authorName}`,
      text: `“${activeQuote}” — ${authorName}`,
      url: resolvedUrl,
    });
    if (res === "copied" || res === "shared") {
      setShareState(res);
      window.setTimeout(() => setShareState("idle"), 2200);
    }
  }

  function stepSlide(nextIdx: number) {
    if (nextIdx < 0 || nextIdx >= normalizedSlides.length) return;
    triggerMicroHaptic(5);
    setSlideDir(nextIdx > safeIdx ? 1 : -1);
    setSlideIdx(nextIdx);
  }

  const cardPanel = (
    <motion.article
      data-reader-type="quote"
      data-lenis-prevent
      initial={
        prefersReduced ? { opacity: 1 } : { opacity: 0, scale: 0.96, y: 12 }
      }
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={
        prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: 8 }
      }
      transition={{
        duration: prefersReduced ? 0.14 : 0.34,
        ease: EDITORIAL_EASE,
      }}
      style={{
        backgroundColor: palette.bg,
        color: palette.ink,
        borderColor: palette.hairline,
        boxShadow:
          "0 28px 68px -22px rgba(18, 16, 13, 0.42), 0 4px 16px rgba(18, 16, 13, 0.12)",
      }}
      className="relative w-full max-w-[600px] mx-auto rounded-[8px] border overflow-hidden flex flex-col max-h-[88dvh]"
    >
      {/* Header Tipis: Kategori, Tanggal, Tutup */}
      <header
        style={{ borderColor: palette.hairline }}
        className="flex items-center justify-between gap-3 px-6 sm:px-8 py-4 border-b shrink-0"
      >
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-sans font-medium uppercase tracking-[0.14em] tabular-nums">
          <span style={{ color: palette.accentText }}>{categoryLabel}</span>
          {publishedAt && (
            <>
              <span aria-hidden="true" style={{ color: palette.muted }}>
                ·
              </span>
              <span style={{ color: palette.muted }}>
                {formatIndonesianDate(publishedAt)}
              </span>
            </>
          )}
          {isExample && (
            <>
              <span aria-hidden="true" style={{ color: palette.muted }}>
                ·
              </span>
              <span style={{ color: palette.muted }}>Contoh</span>
            </>
          )}
        </div>

        {variant === "overlay" && onClose ? (
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Tutup kutipan"
            style={{
              borderColor: palette.pillBorder,
              backgroundColor: palette.pillBg,
              color: palette.ink,
            }}
            className="inline-flex items-center justify-center w-8 h-8 rounded-[4px] border hover:opacity-80 transition-opacity cursor-pointer shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta/70"
          >
            <X className="w-4 h-4" />
          </button>
        ) : (
          <Link
            href="/katalog"
            style={{ color: palette.muted }}
            className="inline-flex items-center gap-1.5 text-xs font-medium hover:opacity-100 transition-opacity"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Katalog</span>
          </Link>
        )}
      </header>

      {/* Isi Kutipan Utama — Dominan, Serif Italic, Tenang */}
      <div className="editorial-scroll overflow-y-auto px-6 sm:px-10 py-8 sm:py-11 flex-1 flex flex-col justify-center">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={`quote-slide-${safeIdx}`}
            initial={
              prefersReduced
                ? { opacity: 1 }
                : { opacity: 0, x: slideDir * 18 }
            }
            animate={{ opacity: 1, x: 0 }}
            exit={
              prefersReduced
                ? { opacity: 0 }
                : { opacity: 0, x: -slideDir * 18 }
            }
            transition={{
              duration: prefersReduced ? 0.1 : 0.28,
              ease: EDITORIAL_EASE,
            }}
            className="space-y-6"
          >
            {showOfficialEmbed && officialEmbedUrl ? (
              <div
                style={{ borderColor: palette.hairline }}
                className="relative w-full rounded-[6px] overflow-hidden border bg-white"
              >
                <iframe
                  src={officialEmbedUrl}
                  title="Embed resmi Instagram"
                  loading="lazy"
                  className="w-full h-[440px] border-0"
                  sandbox="allow-scripts allow-same-origin allow-popups"
                />
              </div>
            ) : activeVideo ? (
              <div
                style={{ borderColor: palette.hairline }}
                className="relative w-full rounded-[4px] overflow-hidden border bg-black"
              >
                <video
                  src={activeVideo}
                  poster={currentSlide?.videoPosterUrl ?? activeImage ?? undefined}
                  controls
                  preload="metadata"
                  playsInline
                  className="w-full max-h-[380px] object-contain"
                />
              </div>
            ) : activeImage ? (
              <div
                style={{ borderColor: palette.hairline }}
                className="relative w-full aspect-[4/5] max-h-[340px] rounded-[4px] overflow-hidden border"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={activeImage}
                  alt={currentSlide?.alt || "Foto kutipan Suka Cerita"}
                  width={480}
                  height={600}
                  decoding="async"
                  className="w-full h-full object-cover"
                />
              </div>
            ) : null}

            {/* Tanda petik editorial tipis */}
            {!activeImage && !activeVideo && !showOfficialEmbed && (
              <div
                aria-hidden="true"
                style={{ color: palette.muted }}
                className="font-serif text-4xl leading-none select-none opacity-65"
              >
                “
              </div>
            )}

            {!showOfficialEmbed && (
              <blockquote
                id="post-viewer-heading"
                className="font-serif italic text-[1.72rem] sm:text-[2.15rem] leading-[1.34] tracking-[-0.005em] whitespace-pre-line"
              >
                {activeImage || activeVideo ? `“${activeQuote}”` : activeQuote}
              </blockquote>
            )}

            {officialEmbedUrl && (
              <div>
                <button
                  type="button"
                  onClick={() => setShowOfficialEmbed((v) => !v)}
                  style={{
                    borderColor: palette.pillBorder,
                    backgroundColor: palette.pillBg,
                    color: palette.ink,
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[4px] border text-xs font-medium hover:opacity-85 transition-opacity cursor-pointer"
                >
                  <span>
                    {showOfficialEmbed
                      ? "Kembali ke Tampilan Kartu"
                      : "Muat Embed Resmi Instagram"}
                  </span>
                </button>
              </div>
            )}

            {/* Atribusi Penulis */}
            <div className="pt-2 flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <p
                  style={{ color: palette.ink }}
                  className="font-sans text-[13px] font-semibold tracking-[0.02em]"
                >
                  — {authorName}
                </p>
                {linkedWorkTitle && (
                  <p
                    style={{ color: palette.muted }}
                    className="font-serif italic text-[13.5px]"
                  >
                    {linkedWorkTitle}
                  </p>
                )}
              </div>

              {hasCarousel && (
                <span
                  style={{ color: palette.muted }}
                  className="text-[11px] font-sans font-medium tabular-nums tracking-[0.08em]"
                >
                  {safeIdx + 1} / {normalizedSlides.length}
                </span>
              )}
            </div>

            {/* Navigasi Carousel HANYA ketika memang ada > 1 slide */}
            {hasCarousel && (
              <div
                style={{ borderColor: palette.hairline }}
                className="flex items-center justify-between pt-4 border-t"
              >
                <button
                  type="button"
                  disabled={safeIdx === 0}
                  onClick={() => stepSlide(safeIdx - 1)}
                  aria-label="Slide sebelumnya"
                  style={{
                    borderColor: palette.pillBorder,
                    backgroundColor: palette.pillBg,
                    color: palette.ink,
                  }}
                  className="inline-flex items-center gap-1 h-8 px-2.5 rounded-[4px] border text-xs font-medium disabled:opacity-35 cursor-pointer transition-opacity"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Sebelumnya</span>
                </button>

                <div className="flex items-center gap-1.5" role="tablist">
                  {normalizedSlides.map((_, i) => (
                    <button
                      key={i}
                      type="button"
                      role="tab"
                      aria-selected={i === safeIdx}
                      aria-label={`Slide ${i + 1}`}
                      onClick={() => stepSlide(i)}
                      style={{
                        backgroundColor:
                          i === safeIdx ? palette.ink : palette.muted,
                        opacity: i === safeIdx ? 1 : 0.4,
                      }}
                      className={`h-1.5 rounded-full transition-all cursor-pointer ${
                        i === safeIdx ? "w-5" : "w-1.5"
                      }`}
                    />
                  ))}
                </div>

                <button
                  type="button"
                  disabled={safeIdx === normalizedSlides.length - 1}
                  onClick={() => stepSlide(safeIdx + 1)}
                  aria-label="Slide berikutnya"
                  style={{
                    borderColor: palette.pillBorder,
                    backgroundColor: palette.pillBg,
                    color: palette.ink,
                  }}
                  className="inline-flex items-center gap-1 h-8 px-2.5 rounded-[4px] border text-xs font-medium disabled:opacity-35 cursor-pointer transition-opacity"
                >
                  <span>Berikutnya</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Catatan Caption Ringkas (bila berbeda dari kutipan utama) */}
            {note && note !== activeQuote && (
              <div
                style={{
                  borderColor: palette.hairline,
                  color: palette.muted,
                }}
                className="pt-4 border-t text-[13.5px] font-sans leading-[1.7] space-y-2.5"
              >
                <p>{note}</p>
                {hashtags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {hashtags.map((tag) => (
                      <span
                        key={tag}
                        style={{
                          borderColor: palette.pillBorder,
                          backgroundColor: palette.pillBg,
                          color: palette.ink,
                        }}
                        className="inline-flex items-center px-2 py-0.5 rounded-[3px] border text-[11px] font-medium"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Footer Aksi: Simpan · Bagikan · Tutup / Tautan IG */}
      <footer
        style={{ borderColor: palette.hairline }}
        className="px-6 sm:px-8 py-4 border-t shrink-0 flex flex-wrap items-center justify-between gap-2.5"
      >
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              triggerMicroHaptic(8);
              onToggleSave();
            }}
            aria-pressed={isSaved}
            style={{
              borderColor: palette.pillBorder,
              backgroundColor: isSaved ? palette.ink : palette.pillBg,
              color: isSaved ? palette.bg : palette.ink,
            }}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-[5px] border text-[13px] font-medium transition-colors cursor-pointer"
          >
            <Heart
              className={`w-3.5 h-3.5 ${isSaved ? "fill-current" : ""}`}
            />
            <span>{isSaved ? "Tersimpan" : "Simpan"}</span>
          </button>

          <button
            type="button"
            onClick={handleShare}
            style={{
              borderColor: palette.pillBorder,
              backgroundColor: palette.pillBg,
              color: palette.ink,
            }}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-[5px] border text-[13px] font-medium hover:opacity-85 transition-opacity cursor-pointer"
          >
            {shareState === "copied" ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>Tautan Disalin</span>
              </>
            ) : (
              <>
                <Share2 className="w-3.5 h-3.5" />
                <span>Bagikan</span>
              </>
            )}
          </button>
        </div>

        <div className="flex items-center gap-3">
          {linkedWorkSlug && variant === "overlay" && (
            <Link
              href={`/baca/${linkedWorkSlug}`}
              onClick={onClose}
              style={{ color: palette.ink }}
              className="text-xs font-medium underline underline-offset-4 hover:opacity-80"
            >
              Lihat Karya →
            </Link>
          )}
          {permalink && (
            <a
              href={permalink}
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: palette.muted }}
              className="inline-flex items-center gap-1 text-xs font-medium hover:opacity-100"
            >
              <span>Lihat di Instagram</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
          {variant === "overlay" && onClose && (
            <button
              type="button"
              onClick={onClose}
              style={{ color: palette.muted }}
              className="text-xs font-medium hover:opacity-100 cursor-pointer"
            >
              Tutup
            </button>
          )}
        </div>
      </footer>
    </motion.article>
  );

  if (variant === "page") {
    return (
      <div className="min-h-screen bg-[var(--bg-paper)] text-ink px-5 py-10 sm:py-16 flex flex-col items-center justify-center">
        {cardPanel}
      </div>
    );
  }

  return cardPanel;
}
