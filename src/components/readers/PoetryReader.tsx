"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Heart,
  Moon,
  Share2,
  Sun,
  X,
} from "lucide-react";
import { useSiteTheme } from "@/components/ui/MotionAndThemeRoot";
import {
  EDITORIAL_EASE,
  extractPoetryStanzas,
  shareReadingItem,
  type NextPoemSummary,
} from "@/components/readers/reader-types";
import { formatIndonesianDate } from "@/lib/slug";
import { triggerMicroHaptic } from "@/lib/haptics";

export interface PoetryReaderProps {
  variant: "overlay" | "page";
  id: string;
  title: string;
  authorName: string;
  publishedAt: string | null;
  poemContent: string;
  isHtml: boolean;
  isExample?: boolean;
  shareUrl?: string;
  nextPoem?: NextPoemSummary | null;
  isSaved: boolean;
  onToggleSave: () => void;
  onClose?: () => void;
  onNavigateNextPoem?: (slug: string) => void;
}

/**
 * 04. POETRY READING — POETRY READER
 *
 * Pengalaman baca puitis, artistik, minimalis, dan tenang:
 * - Tipografi Cormorant Garamond lebih besar dari cerpen (1.42rem–1.72rem)
 * - Line-height 1.92, ruang kosong luas di sekitar bait
 * - Jeda baris dan pemisahan bait asli DIJAGA 100% UTUH (tidak pernah digabung)
 * - Tanpa sistem bab atau pagination paksa pada puisi pendek
 * - Animasi gentle per-stanza typography reveal
 */
export function PoetryReader({
  variant,
  title,
  authorName,
  publishedAt,
  poemContent,
  isHtml,
  isExample = false,
  shareUrl,
  nextPoem,
  isSaved,
  onToggleSave,
  onClose,
  onNavigateNextPoem,
}: PoetryReaderProps) {
  const prefersReduced = useReducedMotion();
  const { theme, toggleTheme } = useSiteTheme();
  const [shareState, setShareState] = useState<"idle" | "copied" | "shared">(
    "idle"
  );

  const stanzas = useMemo(
    () => extractPoetryStanzas(poemContent, isHtml),
    [poemContent, isHtml]
  );

  async function handleShare() {
    triggerMicroHaptic(6);
    const resolvedUrl =
      shareUrl || (typeof window !== "undefined" ? window.location.href : "");
    const previewLine = stanzas[0]?.split("\n")[0] ?? title;
    const res = await shareReadingItem({
      title: `${title} — ${authorName}`,
      text: `${title}\n\n${previewLine}`,
      url: resolvedUrl,
    });
    if (res === "copied" || res === "shared") {
      setShareState(res);
      window.setTimeout(() => setShareState("idle"), 2200);
    }
  }

  const innerContent = (
    <div
      data-reader-type="poetry"
      style={{ backgroundColor: "var(--ro-reading-bg)" }}
      className={
        variant === "overlay"
          ? "relative w-full max-w-[780px] mx-auto h-[90dvh] md:h-[85vh] rounded-[10px] border border-[var(--border-hairline)] overflow-hidden flex flex-col shadow-[0_28px_68px_-22px_rgba(18,16,13,0.42)]"
          : "min-h-screen flex flex-col text-ink"
      }
    >
      {/* Top Bar Sangat Minimalis — Tanpa Progress Bar / Tanpa Toolbar Ramai */}
      <header
        style={{ backgroundColor: "var(--ro-reading-bg)" }}
        className="sticky top-0 z-20 flex items-center justify-between gap-3 px-5 sm:px-9 h-[54px] border-b border-[var(--border-hairline)]/70 shrink-0"
      >
        {variant === "page" ? (
          <Link
            href="/katalog?kategori=puisi"
            className="inline-flex items-center gap-1.5 text-[12.5px] font-sans font-medium text-ink-soft hover:text-terracotta transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Katalog Puisi</span>
          </Link>
        ) : (
          <span className="text-[11px] font-sans font-medium uppercase tracking-[0.18em] text-terracotta">
            Ruang Puisi
          </span>
        )}

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              triggerMicroHaptic(5);
              toggleTheme();
            }}
            aria-label={
              theme === "night" ? "Beralih ke mode terang" : "Beralih ke mode malam"
            }
            className="inline-flex items-center justify-center w-8 h-8 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-ink-soft hover:text-ink transition-colors cursor-pointer"
          >
            {theme === "night" ? (
              <Sun className="w-3.5 h-3.5" />
            ) : (
              <Moon className="w-3.5 h-3.5" />
            )}
          </button>

          {variant === "overlay" && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup ruang puisi"
              className="inline-flex items-center justify-center w-8 h-8 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-ink-soft hover:text-terracotta transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </header>

      {/* Kanvas Puisi — Ruang Kosong Luas, Tenang, Tipografi Artistik */}
      <div
        data-lenis-prevent
        className={`editorial-scroll flex-1 ${
          variant === "overlay" ? "overflow-y-auto" : ""
        }`}
      >
        <article className="max-w-[560px] mx-auto px-6 sm:px-10 py-14 sm:py-20">
          {/* A. POEM HEADER */}
          <motion.header
            initial={prefersReduced ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: prefersReduced ? 0.12 : 0.45,
              ease: EDITORIAL_EASE,
            }}
            className="space-y-4 pb-10 sm:pb-12"
          >
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-sans font-medium uppercase tracking-[0.18em] text-terracotta tabular-nums">
              <span>PUISI</span>
              {isExample && (
                <>
                  <span aria-hidden="true" className="text-ink-muted">
                    ·
                  </span>
                  <span className="text-ink-muted">Cuplikan Contoh</span>
                </>
              )}
            </div>

            <h1
              id="post-viewer-heading"
              className="font-serif italic text-[2.1rem] sm:text-[2.7rem] font-medium leading-[1.15] tracking-[-0.01em] text-[var(--ro-reading-ink)]"
            >
              {title}
            </h1>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] font-sans text-ink-muted tabular-nums">
              <span>{authorName}</span>
              {publishedAt && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{formatIndonesianDate(publishedAt)}</span>
                </>
              )}
            </div>

            <div
              aria-hidden="true"
              className="w-10 h-[1px] bg-terracotta/55 pt-1"
            />
          </motion.header>

          {/* B. POEM BODY — Cormorant Garamond Besar, Line-Height 1.92, Bait Utuh */}
          <div className="space-y-8 sm:space-y-10 max-w-[46ch]">
            {stanzas.length > 0 ? (
              stanzas.map((stanza, idx) => (
                <motion.p
                  key={idx}
                  initial={prefersReduced ? false : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: prefersReduced ? 0.1 : 0.48,
                    delay: prefersReduced ? 0 : 0.12 + idx * 0.09,
                    ease: EDITORIAL_EASE,
                  }}
                  className="font-serif text-[1.42rem] sm:text-[1.66rem] leading-[1.92] tracking-[0.004em] text-[var(--ro-reading-ink)] whitespace-pre-line text-left"
                >
                  {stanza}
                </motion.p>
              ))
            ) : (
              <p className="font-serif italic text-lg text-ink-muted">
                Naskah puisi sedang disiapkan.
              </p>
            )}
          </div>

          {/* C. POEM FOOTER — Penulis, Kategori, Simpan, Bagikan, Puisi Berikutnya */}
          <footer className="mt-16 sm:mt-20 pt-8 border-t border-[var(--border-hairline)] space-y-7">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <p className="font-serif italic text-lg text-[var(--ro-reading-ink)]">
                  {authorName}
                </p>
                <p className="text-[11px] font-sans uppercase tracking-[0.15em] text-ink-muted mt-0.5">
                  Kategori · Puisi
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    triggerMicroHaptic(8);
                    onToggleSave();
                  }}
                  aria-pressed={isSaved}
                  className={`inline-flex items-center gap-1.5 h-9 px-3.5 rounded-[5px] border text-[13px] font-medium transition-colors cursor-pointer ${
                    isSaved
                      ? "bg-terracotta text-[#FCFAF5] border-terracotta"
                      : "bg-[var(--bg-surface)] text-ink border-[var(--border-hairline)] hover:border-terracotta"
                  }`}
                >
                  <Heart
                    className={`w-3.5 h-3.5 ${isSaved ? "fill-current" : ""}`}
                  />
                  <span>{isSaved ? "Tersimpan" : "Simpan"}</span>
                </button>

                <button
                  type="button"
                  onClick={handleShare}
                  className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-[5px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[13px] font-medium text-ink hover:border-terracotta transition-colors cursor-pointer"
                >
                  {shareState === "copied" ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-terracotta" />
                      <span>Disalin</span>
                    </>
                  ) : (
                    <>
                      <Share2 className="w-3.5 h-3.5" />
                      <span>Bagikan</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {nextPoem && (
              <div className="pt-5 border-t border-[var(--border-hairline)]/70">
                {variant === "overlay" && onNavigateNextPoem ? (
                  <button
                    type="button"
                    onClick={() => onNavigateNextPoem(nextPoem.slug)}
                    className="group w-full flex items-center justify-between gap-4 py-3.5 px-4 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-terracotta transition-colors text-left cursor-pointer"
                  >
                    <div className="min-w-0">
                      <span className="block text-[10.5px] font-sans uppercase tracking-[0.16em] text-ink-muted">
                        Puisi Berikutnya
                      </span>
                      <span className="block font-serif italic text-xl text-ink group-hover:text-terracotta transition-colors truncate mt-0.5">
                        {nextPoem.title}
                      </span>
                    </div>
                    <ArrowRight className="w-4 h-4 text-terracotta shrink-0 transition-transform group-hover:translate-x-1" />
                  </button>
                ) : (
                  <Link
                    href={`/baca/${nextPoem.slug}`}
                    className="group w-full flex items-center justify-between gap-4 py-3.5 px-4 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-terracotta transition-colors"
                  >
                    <div className="min-w-0">
                      <span className="block text-[10.5px] font-sans uppercase tracking-[0.16em] text-ink-muted">
                        Puisi Berikutnya
                      </span>
                      <span className="block font-serif italic text-xl text-ink group-hover:text-terracotta transition-colors truncate mt-0.5">
                        {nextPoem.title}
                      </span>
                    </div>
                    <ArrowRight className="w-4 h-4 text-terracotta shrink-0 transition-transform group-hover:translate-x-1" />
                  </Link>
                )}
              </div>
            )}
          </footer>
        </article>
      </div>
    </div>
  );

  return innerContent;
}
