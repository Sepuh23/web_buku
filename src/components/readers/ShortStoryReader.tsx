"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import { motion, useMotionValue, useReducedMotion, useSpring } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Check,
  Clock,
  Moon,
  Share2,
  Sun,
  X,
} from "lucide-react";
import { useSiteTheme } from "@/components/ui/MotionAndThemeRoot";
import {
  EDITORIAL_EASE,
  estimateReadingMinutesFromHtml,
  readShortStoryBookmark,
  shareReadingItem,
  SHORT_STORY_BOOKMARK_PREFIX,
  writeShortStoryBookmark,
  type RelatedWorkSummary,
} from "@/components/readers/reader-types";
import { formatIndonesianDate } from "@/lib/slug";
import { triggerMicroHaptic } from "@/lib/haptics";

export interface ShortStoryReaderProps {
  variant: "overlay" | "page";
  id: string;
  slug: string;
  title: string;
  authorName: string;
  publishedAt: string | null;
  categoryLabel?: string;
  sanitizedHtml: string;
  isExample?: boolean;
  relatedWorks?: RelatedWorkSummary[];
  shareUrl?: string;
  onClose?: () => void;
}

type FontStep = "sm" | "md" | "lg";

const FONT_STEP_PX: Record<FontStep, number> = {
  sm: 17,
  md: 19,
  lg: 21,
};

const BOOKMARK_EVENT = "suka-cerita:short-story-bookmark-change";

function subscribeBookmark(cb: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = () => cb();
  window.addEventListener("storage", handler);
  window.addEventListener(BOOKMARK_EVENT, handler);
  return () => {
    window.removeEventListener("storage", handler);
    window.removeEventListener(BOOKMARK_EVENT, handler);
  };
}

/**
 * 02. SHORT STORY READING — SHORT STORY READER
 *
 * Satu cerita pendek utuh dalam satu aliran baca seperti buku digital:
 * - A. Story Header: CERPEN, judul, penulis, tanggal publikasi, estimasi waktu baca
 * - B. Story Body: seluruh isi utuh (DILARANG auto-split menjadi bab), Literata,
 *      line-height ~1.82, lebar teks desktop 680px (650–720px), whitespace lega
 * - C. Reading Controls: ukuran font, progress membaca, bookmark, mode malam, kembali ke katalog
 * - D. Story Ending: garis pemisah, "Tamat", nama penulis, kembali ke katalog,
 *      dan rekomendasi karya nyata lainnya
 */
export function ShortStoryReader({
  variant,
  id,
  slug,
  title,
  authorName,
  publishedAt,
  categoryLabel = "CERPEN",
  sanitizedHtml,
  isExample = false,
  relatedWorks = [],
  shareUrl,
  onClose,
}: ShortStoryReaderProps) {
  const prefersReduced = useReducedMotion();
  const { theme, toggleTheme } = useSiteTheme();
  const [fontStep, setFontStep] = useState<FontStep>("md");
  const [percentLabel, setPercentLabel] = useState(0);
  const [shareState, setShareState] = useState<"idle" | "copied" | "shared">(
    "idle"
  );

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const scrollRatio = useMotionValue(0);
  const smoothProgress = useSpring(scrollRatio, {
    stiffness: 240,
    damping: 32,
    restDelta: 0.001,
  });

  const rawBookmark = useSyncExternalStore(
    subscribeBookmark,
    () => {
      if (typeof window === "undefined") return "";
      try {
        return (
          window.localStorage.getItem(`${SHORT_STORY_BOOKMARK_PREFIX}${id}`) ??
          ""
        );
      } catch {
        return "";
      }
    },
    () => ""
  );

  const bookmarkRecord = useMemo(() => {
    if (!rawBookmark) return null;
    return readShortStoryBookmark(id);
  }, [rawBookmark, id]);

  const isBookmarked = Boolean(bookmarkRecord?.bookmarked);
  const readingMinutes = useMemo(
    () => estimateReadingMinutesFromHtml(sanitizedHtml),
    [sanitizedHtml]
  );

  // Pantau progres scroll (container untuk overlay, window untuk halaman penuh)
  useEffect(() => {
    if (variant !== "page") return;

    function handleWindowScroll() {
      const doc = document.documentElement;
      const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
      const ratio = Math.min(1, Math.max(0, window.scrollY / maxScroll));
      scrollRatio.set(ratio);
      setPercentLabel(Math.round(ratio * 100));
    }

    handleWindowScroll();
    window.addEventListener("scroll", handleWindowScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleWindowScroll);
  }, [variant, scrollRatio]);

  function handleOverlayScroll(e: React.UIEvent<HTMLDivElement>) {
    const el = e.currentTarget;
    const maxScroll = Math.max(1, el.scrollHeight - el.clientHeight);
    const ratio = Math.min(1, Math.max(0, el.scrollTop / maxScroll));
    scrollRatio.set(ratio);
    setPercentLabel(Math.round(ratio * 100));
  }

  function handleToggleBookmark() {
    triggerMicroHaptic(8);
    const currentScrollTop =
      variant === "overlay"
        ? (scrollContainerRef.current?.scrollTop ?? 0)
        : typeof window !== "undefined"
          ? window.scrollY
          : 0;
    const nextBookmarked = !isBookmarked;
    writeShortStoryBookmark({
      workId: id,
      workSlug: slug,
      workTitle: title,
      bookmarked: nextBookmarked,
      scrollTop: currentScrollTop,
      percent: percentLabel,
      updatedAt: Date.now(),
    });
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event(BOOKMARK_EVENT));
    }
  }

  function handleResumeBookmarkPosition() {
    if (!bookmarkRecord || bookmarkRecord.scrollTop <= 20) return;
    triggerMicroHaptic(5);
    if (variant === "overlay" && scrollContainerRef.current) {
      scrollContainerRef.current.scrollTo({
        top: bookmarkRecord.scrollTop,
        behavior: prefersReduced ? "auto" : "smooth",
      });
    } else if (typeof window !== "undefined") {
      window.scrollTo({
        top: bookmarkRecord.scrollTop,
        behavior: prefersReduced ? "auto" : "smooth",
      });
    }
  }

  async function handleShare() {
    triggerMicroHaptic(6);
    const resolvedUrl =
      shareUrl || (typeof window !== "undefined" ? window.location.href : "");
    const res = await shareReadingItem({
      title: `${title} — ${authorName}`,
      text: `Baca cerpen "${title}" oleh ${authorName} di Suka Cerita.`,
      url: resolvedUrl,
    });
    if (res === "copied" || res === "shared") {
      setShareState(res);
      window.setTimeout(() => setShareState("idle"), 2200);
    }
  }

  return (
    <div
      data-reader-type="short_story"
      style={{ backgroundColor: "var(--ro-reading-bg)" }}
      className={
        variant === "overlay"
          ? "relative w-full max-w-[920px] mx-auto h-[92dvh] md:h-[88vh] rounded-[10px] border border-[var(--border-hairline)] overflow-hidden flex flex-col shadow-[0_28px_68px_-22px_rgba(18,16,13,0.42)]"
          : "min-h-screen flex flex-col text-ink"
      }
    >
      {/* C. READING CONTROLS BAR (Sticky + 2px Reading Progress Hairline) */}
      <header
        style={{ backgroundColor: "var(--ro-reading-bg)" }}
        className="sticky top-0 z-30 border-b border-[var(--border-hairline)] shrink-0 relative"
      >
        <div className="max-w-[920px] mx-auto px-4 sm:px-8 h-[56px] flex items-center justify-between gap-3">
          {/* Kiri: Kembali ke Katalog */}
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/katalog?kategori=cerpen"
              onClick={variant === "overlay" ? onClose : undefined}
              className="inline-flex items-center gap-1.5 text-[12.5px] font-sans font-medium text-ink-soft hover:text-terracotta transition-colors whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Kembali ke Katalog</span>
            </Link>

            <span
              aria-hidden="true"
              className="hidden sm:inline text-[var(--border-hairline)]"
            >
              |
            </span>
            <span className="hidden sm:inline text-[11px] font-sans uppercase tracking-[0.14em] text-ink-muted tabular-nums truncate">
              {percentLabel}% terbaca
            </span>
          </div>

          {/* Kanan: Ukuran Font, Bookmark, Mode Malam, Tutup */}
          <div className="flex items-center gap-1.5 shrink-0">
            <div
              role="group"
              aria-label="Pengaturan ukuran huruf"
              className="inline-flex items-center rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-0.5"
            >
              {(
                [
                  { id: "sm", label: "A−", title: "Huruf kecil" },
                  { id: "md", label: "A", title: "Huruf normal" },
                  { id: "lg", label: "A+", title: "Huruf besar" },
                ] as const
              ).map((item) => {
                const active = fontStep === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    title={item.title}
                    aria-pressed={active}
                    onClick={() => {
                      triggerMicroHaptic(4);
                      setFontStep(item.id);
                    }}
                    className={`h-7 px-2 rounded-[3px] text-[11.5px] font-sans font-medium transition-colors cursor-pointer ${
                      active
                        ? "bg-[var(--btn-bg)] text-[var(--btn-text)]"
                        : "text-ink-soft hover:text-ink"
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleToggleBookmark}
              aria-pressed={isBookmarked}
              title={
                isBookmarked
                  ? "Hapus penanda baca cerpen"
                  : "Tandai posisi baca cerpen"
              }
              className={`inline-flex items-center gap-1.5 h-8 px-2.5 rounded-[4px] border text-xs font-medium transition-colors cursor-pointer ${
                isBookmarked
                  ? "bg-terracotta text-[#FCFAF5] border-terracotta"
                  : "bg-[var(--bg-surface)] text-ink-soft border-[var(--border-hairline)] hover:border-terracotta hover:text-ink"
              }`}
            >
              <Bookmark
                className={`w-3.5 h-3.5 ${isBookmarked ? "fill-current" : ""}`}
              />
              <span className="hidden sm:inline">
                {isBookmarked ? "Ditandai" : "Bookmark"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                triggerMicroHaptic(5);
                toggleTheme();
              }}
              aria-label={
                theme === "night"
                  ? "Beralih ke mode terang"
                  : "Beralih ke mode malam"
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
                aria-label="Tutup pembaca cerpen"
                className="inline-flex items-center justify-center w-8 h-8 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-ink-soft hover:text-terracotta transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Garis Progres Baca 2px Terakota */}
        <motion.div
          aria-hidden="true"
          style={{ scaleX: smoothProgress, transformOrigin: "0% 50%" }}
          className="absolute bottom-0 left-0 right-0 h-[2px] bg-terracotta"
        />
      </header>

      {/* Scrollable Story Body */}
      <div
        ref={scrollContainerRef}
        data-lenis-prevent
        onScroll={variant === "overlay" ? handleOverlayScroll : undefined}
        className={`editorial-scroll flex-1 ${
          variant === "overlay" ? "overflow-y-auto" : ""
        }`}
      >
        <motion.article
          initial={prefersReduced ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: prefersReduced ? 0.12 : 0.36,
            ease: EDITORIAL_EASE,
          }}
          className="max-w-[680px] mx-auto px-5 sm:px-8 py-12 sm:py-16"
        >
          {/* A. STORY HEADER */}
          <header className="text-center space-y-4 pb-10 sm:pb-12 border-b border-[var(--border-hairline)]">
            <div className="inline-flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[11px] font-sans font-medium uppercase tracking-[0.18em] text-terracotta">
              <span>{categoryLabel}</span>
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
              className="font-serif text-[2.2rem] sm:text-[2.9rem] font-semibold leading-[1.12] tracking-[-0.015em] text-[var(--ro-reading-ink)]"
            >
              {title}
            </h1>

            <p className="font-serif italic text-[17px] text-ink-soft">
              oleh {authorName}
            </p>

            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 pt-1 text-[12px] font-sans text-ink-muted tabular-nums">
              {publishedAt && (
                <span>{formatIndonesianDate(publishedAt)}</span>
              )}
              {publishedAt && <span aria-hidden="true">·</span>}
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-terracotta/80" />
                <span>± {readingMinutes} menit baca</span>
              </span>
            </div>

            {isBookmarked &&
              bookmarkRecord &&
              bookmarkRecord.scrollTop > 40 && (
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={handleResumeBookmarkPosition}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-[4px] border border-terracotta/45 bg-[var(--bg-surface)] text-[11.5px] font-medium text-terracotta hover:bg-terracotta hover:text-[#FCFAF5] transition-colors cursor-pointer"
                  >
                    <Bookmark className="w-3 h-3 fill-current" />
                    <span>
                      Lanjutkan dari penanda ({bookmarkRecord.percent}%)
                    </span>
                  </button>
                </div>
              )}
          </header>

          {/* B. STORY BODY — Satu Naskah Utuh (650–720px, Literata, Line-Height 1.82) */}
          <div
            style={{
              fontSize: `${FONT_STEP_PX[fontStep]}px`,
              lineHeight: 1.82,
            }}
            className="reading-prose font-[family-name:var(--font-literary)] text-[var(--ro-reading-ink)] pt-10 sm:pt-12 pb-12 sm:pb-16"
            dangerouslySetInnerHTML={{ __html: sanitizedHtml }}
          />

          {/* D. STORY ENDING — Garis Pemisah, "Tamat", Penulis, Katalog, Rekomendasi Nyata */}
          <footer className="pt-10 border-t border-[var(--border-hairline)] space-y-10">
            <div className="text-center space-y-3">
              <div
                aria-hidden="true"
                className="mx-auto w-8 h-[1.5px] bg-terracotta/65"
              />
              <p className="font-serif italic text-[2rem] sm:text-[2.35rem] leading-none text-[var(--ro-reading-ink)]">
                Tamat
              </p>
              <p className="font-sans text-xs uppercase tracking-[0.16em] text-ink-muted">
                {authorName}
              </p>

              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-4">
                <Link
                  href="/katalog"
                  onClick={variant === "overlay" ? onClose : undefined}
                  className="inline-flex items-center gap-2 h-10 px-5 rounded-[5px] bg-[var(--btn-bg)] text-[var(--btn-text)] text-[13px] font-sans font-medium hover:opacity-90 transition-opacity"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Kembali ke Katalog</span>
                </Link>

                <button
                  type="button"
                  onClick={handleShare}
                  className="inline-flex items-center gap-1.5 h-10 px-4 rounded-[5px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[13px] font-sans font-medium text-ink hover:border-terracotta transition-colors cursor-pointer"
                >
                  {shareState === "copied" ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-terracotta" />
                      <span>Tautan Disalin</span>
                    </>
                  ) : (
                    <>
                      <Share2 className="w-3.5 h-3.5" />
                      <span>Bagikan Cerpen</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Rekomendasi Karya Lainnya — Hanya dari Karya Terbit Nyata di Database */}
            {relatedWorks.length > 0 && (
              <section
                aria-label="Rekomendasi karya lainnya"
                className="pt-8 border-t border-[var(--border-hairline)] space-y-4"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="text-[11px] font-sans font-semibold uppercase tracking-[0.16em] text-ink-muted">
                    Rekomendasi Karya Lainnya
                  </h2>
                  <Link
                    href="/katalog"
                    onClick={variant === "overlay" ? onClose : undefined}
                    className="text-xs font-sans text-terracotta hover:underline"
                  >
                    Lihat semua →
                  </Link>
                </div>

                <div className="divide-y divide-[var(--border-hairline)] border-y border-[var(--border-hairline)]">
                  {relatedWorks.map((item) => (
                    <Link
                      key={item.id}
                      href={`/baca/${item.slug}`}
                      onClick={variant === "overlay" ? onClose : undefined}
                      className="group flex items-center justify-between gap-4 py-4 hover:bg-[var(--bg-subtle)]/55 px-2 -mx-2 rounded-[4px] transition-colors"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <span className="block text-[10.5px] font-sans font-medium uppercase tracking-[0.14em] text-terracotta">
                          {item.categoryName}
                        </span>
                        <p className="font-serif text-xl text-ink group-hover:text-terracotta transition-colors truncate">
                          {item.title}
                        </p>
                        {item.synopsis && (
                          <p className="text-xs font-sans text-ink-muted line-clamp-1">
                            {item.synopsis}
                          </p>
                        )}
                      </div>
                      <ArrowRight className="w-4 h-4 text-ink-muted group-hover:text-terracotta shrink-0 transition-transform group-hover:translate-x-0.5" />
                    </Link>
                  ))}
                </div>
              </section>
            )}
          </footer>
        </motion.article>
      </div>
    </div>
  );
}
