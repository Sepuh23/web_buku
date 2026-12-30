"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  List,
  Moon,
  Sun,
  X,
} from "lucide-react";
import type { StoryStatus } from "@/types/database";
import { useSiteTheme } from "@/components/ui/MotionAndThemeRoot";
import { ComingSoonBookCover } from "@/components/public/ComingSoonBookCover";
import {
  EDITORIAL_EASE,
  NOVEL_PROGRESS_PREFIX,
  readNovelProgress,
  writeNovelProgress,
  type NovelProgressRecord,
  type ReaderChapterItem,
} from "@/components/readers/reader-types";
import { triggerMicroHaptic } from "@/lib/haptics";

export interface NovelReaderProps {
  variant: "overlay" | "page";
  workId: string;
  workSlug: string;
  title: string;
  authorName: string;
  synopsis: string;
  coverUrl: string | null;
  storyStatus: StoryStatus;
  chapters: ReaderChapterItem[];
  initialChapterSlug?: string | null;
  isExample?: boolean;
  onClose?: () => void;
}

type NovelView = "overview" | "chapter";
type FontStep = "sm" | "md" | "lg";

const FONT_STEP_PX: Record<FontStep, number> = {
  sm: 17,
  md: 19,
  lg: 21,
};

const NOVEL_PROGRESS_EVENT = "suka-cerita:novel-progress-change";

function subscribeNovelProgress(cb: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = () => cb();
  window.addEventListener("storage", handler);
  window.addEventListener(NOVEL_PROGRESS_EVENT, handler);
  return () => {
    window.removeEventListener("storage", handler);
    window.removeEventListener(NOVEL_PROGRESS_EVENT, handler);
  };
}

interface ChapterGroup {
  partTitle: string;
  items: { chapter: ReaderChapterItem; globalIndex: number }[];
}

function groupChaptersByPart(chapters: ReaderChapterItem[]): ChapterGroup[] {
  const groups: ChapterGroup[] = [];
  for (let i = 0; i < chapters.length; i += 1) {
    const ch = chapters[i];
    const label = ch.partTitle?.trim() || "";
    const last = groups[groups.length - 1];
    if (last && last.partTitle === label) {
      last.items.push({ chapter: ch, globalIndex: i });
    } else {
      groups.push({
        partTitle: label,
        items: [{ chapter: ch, globalIndex: i }],
      });
    }
  }
  return groups;
}

/**
 * 03. NOVEL READING — MULTI-CHAPTER BOOK READER
 *
 * Struktur lengkap novel:
 * - A. Novel Information Overview (Cover, Judul, Penulis, Sinopsis, Jumlah Bab/Bagian,
 *      Status Bersambung/Tamat, Mulai Membaca & Lanjutkan Membaca)
 * - B. Interactive Table of Contents (Bagian → Bab, nomor bab, judul bab, indikator sudah dibaca,
 *      bab aktif, navigasi langsung ke bab tertentu)
 * - C. Chapter Reader (nomor bab, judul bab, isi bab Literata, navigasi Bab Sebelumnya/Berikutnya,
 *      Buka Daftar Isi, Kembali ke Informasi Novel)
 * - D. Whole-Novel Reading Progress Persistence (sc_novel_progress_<id>)
 */
export function NovelReader({
  variant,
  workId,
  workSlug,
  title,
  authorName,
  synopsis,
  coverUrl,
  storyStatus,
  chapters,
  initialChapterSlug = null,
  isExample = false,
  onClose,
}: NovelReaderProps) {
  const prefersReduced = useReducedMotion();
  const { theme, toggleTheme } = useSiteTheme();

  const initialIdx = useMemo(() => {
    if (!initialChapterSlug) return 0;
    const found = chapters.findIndex((c) => c.slug === initialChapterSlug);
    return found >= 0 ? found : 0;
  }, [chapters, initialChapterSlug]);

  const [view, setView] = useState<NovelView>(
    initialChapterSlug ? "chapter" : "overview"
  );
  const [chapterIdx, setChapterIdx] = useState(initialIdx);
  const [chapterDir, setChapterDir] = useState<-1 | 1>(1);
  const [fontStep, setFontStep] = useState<FontStep>("md");
  const [mobileTocOpen, setMobileTocOpen] = useState(false);

  const chapterScrollRef = useRef<HTMLDivElement | null>(null);
  const pendingRestoreScrollRef = useRef<number | null>(null);

  // Membaca progres novel tersimpan tanpa hydration mismatch
  const rawSavedProgress = useSyncExternalStore(
    subscribeNovelProgress,
    () => {
      if (typeof window === "undefined") return "";
      try {
        return (
          window.localStorage.getItem(`${NOVEL_PROGRESS_PREFIX}${workId}`) ?? ""
        );
      } catch {
        return "";
      }
    },
    () => ""
  );

  const savedProgress = useMemo<NovelProgressRecord | null>(() => {
    if (!rawSavedProgress) return null;
    return readNovelProgress(workId);
  }, [rawSavedProgress, workId]);

  const safeIdx = Math.min(chapterIdx, Math.max(0, chapters.length - 1));
  const currentChapter = chapters[safeIdx] ?? null;

  const groupedChapters = useMemo(
    () => groupChaptersByPart(chapters),
    [chapters]
  );

  const hasParts = useMemo(
    () => groupedChapters.some((g) => g.partTitle.length > 0),
    [groupedChapters]
  );

  const completedSet = useMemo(
    () => new Set(savedProgress?.completedChapterIds ?? []),
    [savedProgress]
  );

  const wholeNovelRatio = useMotionValue(
    (savedProgress?.overallPercent ?? 0) / 100
  );
  const smoothWholeNovelProgress = useSpring(wholeNovelRatio, {
    stiffness: 220,
    damping: 30,
    restDelta: 0.001,
  });

  // Sinkronkan rasio progres keseluruhan saat savedProgress berubah
  useEffect(() => {
    if (savedProgress) {
      wholeNovelRatio.set(
        Math.min(1, Math.max(0, savedProgress.overallPercent / 100))
      );
    }
  }, [savedProgress, wholeNovelRatio]);

  // Pulihkan scrollTop saat masuk bab yang dilanjutkan
  useEffect(() => {
    if (view !== "chapter") return;
    const targetScroll = pendingRestoreScrollRef.current;
    pendingRestoreScrollRef.current = null;

    const frame = window.requestAnimationFrame(() => {
      if (variant === "overlay" && chapterScrollRef.current) {
        chapterScrollRef.current.scrollTo({
          top: targetScroll ?? 0,
          behavior: "auto",
        });
      } else if (variant === "page") {
        window.scrollTo({ top: targetScroll ?? 0, behavior: "auto" });
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, [view, safeIdx, variant]);

  function computeAndPersistProgress(
    idx: number,
    scrollTop: number,
    chapterRatio: number,
    extraCompletedId?: string
  ) {
    const ch = chapters[idx];
    if (!ch || chapters.length === 0) return;

    const existing = readNovelProgress(workId);
    const nextCompleted = new Set(existing?.completedChapterIds ?? []);
    if (extraCompletedId) nextCompleted.add(extraCompletedId);
    if (chapterRatio >= 0.8) nextCompleted.add(ch.id);

    const total = Math.max(1, chapters.length);
    const chapterPct = Math.round(Math.min(1, Math.max(0, chapterRatio)) * 100);

    // Hitung progres keseluruhan novel secara proporsional across seluruh bab
    const completedCountExcludingCurrent = Array.from(nextCompleted).filter(
      (cid) => cid !== ch.id
    ).length;
    const currentContribution = nextCompleted.has(ch.id)
      ? 1
      : Math.min(0.95, Math.max(0.05, chapterRatio));
    const overallRatio = Math.min(
      1,
      (completedCountExcludingCurrent + currentContribution) / total
    );
    const overallPct = Math.round(overallRatio * 100);

    wholeNovelRatio.set(overallRatio);

    writeNovelProgress({
      workId,
      workSlug,
      workTitle: title,
      chapterId: ch.id,
      chapterSlug: ch.slug,
      chapterOrder: idx + 1,
      chapterTitle: ch.title,
      scrollTop: Math.round(scrollTop),
      chapterPercent: chapterPct,
      overallPercent: overallPct,
      completedChapterIds: Array.from(nextCompleted),
      updatedAt: Date.now(),
    });

    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event(NOVEL_PROGRESS_EVENT));
    }
  }

  function openChapter(
    nextIdx: number,
    options?: { restoreScrollTop?: number; markCurrentCompleted?: boolean }
  ) {
    if (nextIdx < 0 || nextIdx >= chapters.length) return;
    triggerMicroHaptic(6);

    const prevCh = chapters[safeIdx];
    const extraDone =
      options?.markCurrentCompleted && prevCh ? prevCh.id : undefined;

    setChapterDir(nextIdx >= safeIdx ? 1 : -1);
    setChapterIdx(nextIdx);
    setView("chapter");
    setMobileTocOpen(false);
    pendingRestoreScrollRef.current = options?.restoreScrollTop ?? 0;

    const targetCh = chapters[nextIdx];
    if (
      variant === "page" &&
      targetCh &&
      workSlug &&
      !isExample &&
      typeof window !== "undefined"
    ) {
      window.history.replaceState(null, "", `/baca/${workSlug}/${targetCh.slug}`);
    }

    computeAndPersistProgress(
      nextIdx,
      options?.restoreScrollTop ?? 0,
      options?.restoreScrollTop ? 0.1 : 0.05,
      extraDone
    );
  }

  function handleResumeNovel() {
    if (!savedProgress) {
      openChapter(0);
      return;
    }
    const foundIdx = chapters.findIndex(
      (c) =>
        c.id === savedProgress.chapterId || c.slug === savedProgress.chapterSlug
    );
    const idx = foundIdx >= 0 ? foundIdx : 0;
    openChapter(idx, { restoreScrollTop: savedProgress.scrollTop });
  }

  function handleBackToOverview() {
    triggerMicroHaptic(5);
    setView("overview");
    setMobileTocOpen(false);
    if (
      variant === "page" &&
      workSlug &&
      !isExample &&
      typeof window !== "undefined"
    ) {
      window.history.replaceState(null, "", `/baca/${workSlug}`);
    }
  }

  // Throttle penyimpanan scroll agar super ringan (setiap ~300ms saat scroll)
  const scrollSaveTimerRef = useRef<number | null>(null);
  const scrollHandlerRef = useRef<(scrollTop: number, ratio: number) => void>(
    () => {}
  );

  useEffect(() => {
    scrollHandlerRef.current = (scrollTop: number, ratio: number) => {
      if (scrollSaveTimerRef.current) {
        window.clearTimeout(scrollSaveTimerRef.current);
      }
      scrollSaveTimerRef.current = window.setTimeout(() => {
        computeAndPersistProgress(safeIdx, scrollTop, ratio);
      }, 280);
    };
  });

  useEffect(() => {
    return () => {
      if (scrollSaveTimerRef.current) {
        window.clearTimeout(scrollSaveTimerRef.current);
      }
    };
  }, []);

  // Scroll listener untuk mode page
  useEffect(() => {
    if (variant !== "page" || view !== "chapter") return;

    function onWinScroll() {
      const doc = document.documentElement;
      const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
      const ratio = Math.min(1, Math.max(0, window.scrollY / maxScroll));
      scrollHandlerRef.current(window.scrollY, ratio);
    }

    window.addEventListener("scroll", onWinScroll, { passive: true });
    return () => window.removeEventListener("scroll", onWinScroll);
  }, [variant, view]);

  // Keyboard navigation dalam Chapter Reader
  const keyHandlerRef = useRef<(e: KeyboardEvent) => void>(() => {});
  useEffect(() => {
    keyHandlerRef.current = (e: KeyboardEvent) => {
      if (view !== "chapter") return;
      if (mobileTocOpen && e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        setMobileTocOpen(false);
        return;
      }
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      if (e.key === "ArrowRight" && safeIdx < chapters.length - 1) {
        e.preventDefault();
        openChapter(safeIdx + 1, { markCurrentCompleted: true });
      } else if (e.key === "ArrowLeft" && safeIdx > 0) {
        e.preventDefault();
        openChapter(safeIdx - 1);
      }
    };
  });

  useEffect(() => {
    const listener = (e: KeyboardEvent) => keyHandlerRef.current(e);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);

  function renderTocList(compact = false) {
    return (
      <div className={compact ? "space-y-4" : "space-y-5"}>
        {groupedChapters.map((group, gIdx) => (
          <div key={`${group.partTitle}-${gIdx}`} className="space-y-1.5">
            {group.partTitle && (
              <p className="px-2.5 pt-1 text-[10.5px] font-sans font-semibold uppercase tracking-[0.15em] text-terracotta">
                {group.partTitle}
              </p>
            )}

            <ol className="space-y-1">
              {group.items.map(({ chapter, globalIndex }) => {
                const isActive =
                  view === "chapter" && globalIndex === safeIdx;
                const isLastSaved =
                  view === "overview" &&
                  savedProgress?.chapterId === chapter.id;
                const isDone = completedSet.has(chapter.id);
                const num = String(globalIndex + 1).padStart(2, "0");

                return (
                  <li key={chapter.id}>
                    <button
                      type="button"
                      onClick={() => openChapter(globalIndex)}
                      aria-current={isActive ? "page" : undefined}
                      className={`group relative w-full text-left flex items-start justify-between gap-2.5 px-3 py-2.5 rounded-[5px] border transition-colors cursor-pointer ${
                        isActive
                          ? "bg-[var(--bg-surface)] border-terracotta/55 text-ink shadow-2xs"
                          : isLastSaved
                            ? "bg-[var(--bg-surface)]/75 border-terracotta/35 text-ink"
                            : "bg-transparent border-transparent hover:bg-[var(--bg-surface)]/65 hover:border-[var(--border-hairline)] text-ink-soft hover:text-ink"
                      }`}
                    >
                      {isActive && (
                        <span
                          aria-hidden="true"
                          className="absolute inset-y-1.5 left-0 w-[3px] rounded-r bg-terracotta"
                        />
                      )}

                      <div className="flex items-baseline gap-2.5 min-w-0">
                        <span
                          className={`text-[11px] font-sans font-semibold tabular-nums shrink-0 ${
                            isActive ? "text-terracotta" : "text-ink-muted"
                          }`}
                        >
                          {num}
                        </span>
                        <div className="min-w-0">
                          <span className="block text-[13px] font-sans font-medium leading-snug line-clamp-2">
                            {chapter.title}
                          </span>
                          {isLastSaved && (
                            <span className="inline-block text-[10.5px] font-sans text-terracotta mt-0.5">
                              Terakhir dibaca
                            </span>
                          )}
                        </div>
                      </div>

                      {isDone && (
                        <span
                          title="Bab sudah dibaca"
                          className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-terracotta/15 text-terracotta shrink-0 mt-0.5"
                        >
                          <Check className="w-2.5 h-2.5" />
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>
        ))}
      </div>
    );
  }

  const outerShellClass =
    variant === "overlay"
      ? "relative w-full max-w-[1080px] mx-auto h-[92dvh] md:h-[88vh] rounded-[10px] border border-[var(--border-hairline)] overflow-hidden flex flex-col shadow-[0_28px_68px_-22px_rgba(18,16,13,0.44)]"
      : "min-h-screen flex flex-col text-ink";

  const statusLabel = storyStatus === "ongoing" ? "Bersambung" : "Tamat";
  const overallPercent = savedProgress?.overallPercent ?? 0;

  return (
    <div
      data-reader-type="novel"
      data-novel-view={view}
      style={{ backgroundColor: "var(--ro-reading-bg)" }}
      className={outerShellClass}
    >
      <AnimatePresence mode="wait" initial={false}>
        {view === "overview" ? (
          /* ==================================================================
             A. NOVEL INFORMATION OVERVIEW + INTERACTIVE TABLE OF CONTENTS
             ================================================================== */
          <motion.div
            key="novel-overview"
            initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -8 }}
            transition={{
              duration: prefersReduced ? 0.12 : 0.28,
              ease: EDITORIAL_EASE,
            }}
            className="flex flex-col flex-1 min-h-0"
          >
            {/* Header Overview */}
            <header
              style={{ backgroundColor: "var(--ro-reading-bg)" }}
              className="sticky top-0 z-20 h-[54px] px-5 sm:px-8 border-b border-[var(--border-hairline)] flex items-center justify-between gap-3 shrink-0"
            >
              {variant === "page" ? (
                <Link
                  href="/katalog?kategori=novel"
                  className="inline-flex items-center gap-1.5 text-[12.5px] font-sans font-medium text-ink-soft hover:text-terracotta transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Katalog Novel</span>
                </Link>
              ) : (
                <span className="text-[11px] font-sans font-medium uppercase tracking-[0.16em] text-terracotta">
                  Informasi Novel · Daftar Isi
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
                    aria-label="Tutup novel"
                    className="inline-flex items-center justify-center w-8 h-8 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-ink-soft hover:text-terracotta transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            </header>

            <div
              data-lenis-prevent
              className={`editorial-scroll flex-1 ${
                variant === "overlay" ? "overflow-y-auto" : ""
              }`}
            >
              <div className="max-w-[920px] mx-auto px-5 sm:px-9 py-9 sm:py-12 space-y-10">
                {/* Bagian Atas: Cover + Informasi Novel */}
                <section className="grid grid-cols-1 md:grid-cols-[220px_minmax(0,1fr)] gap-7 sm:gap-10 items-start">
                  {/* Cover Novel */}
                  <div className="w-[170px] sm:w-[205px] md:w-full mx-auto md:mx-0 shrink-0">
                    {coverUrl ? (
                      <div className="relative aspect-[2/3] w-full rounded-[4px] overflow-hidden border border-[var(--border-hairline)] shadow-[0_18px_36px_-14px_rgba(29,27,24,0.28)] bg-[#294744]">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={coverUrl}
                          alt={`Sampul ${title}`}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    ) : (
                      <ComingSoonBookCover
                        variant="novel"
                        size="md"
                        authorName={authorName}
                      />
                    )}
                  </div>

                  {/* Metadata, Sinopsis & CTA */}
                  <div className="space-y-5">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-sans font-medium uppercase tracking-[0.16em]">
                      <span className="text-terracotta">NOVEL</span>
                      <span aria-hidden="true" className="text-ink-muted">
                        ·
                      </span>
                      <span className="px-2 py-0.5 rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-ink-soft">
                        {statusLabel}
                      </span>
                      {isExample && (
                        <span className="px-2 py-0.5 rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-ink-muted">
                          Cuplikan Contoh
                        </span>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <h1
                        id="post-viewer-heading"
                        className="font-serif text-[2.1rem] sm:text-[2.7rem] font-semibold leading-[1.12] tracking-[-0.015em] text-[var(--ro-reading-ink)]"
                      >
                        {title}
                      </h1>
                      <p className="font-serif italic text-lg text-ink-soft">
                        oleh {authorName}
                      </p>
                    </div>

                    {synopsis && (
                      <p className="font-sans text-[14.5px] leading-[1.78] text-ink-soft max-w-[58ch]">
                        {synopsis}
                      </p>
                    )}

                    {/* Ringkasan Struktur Novel */}
                    <dl className="grid grid-cols-2 sm:grid-cols-3 gap-3 py-3.5 border-y border-[var(--border-hairline)] text-xs tabular-nums">
                      <div>
                        <dt className="text-[10.5px] uppercase tracking-[0.14em] text-ink-muted">
                          Jumlah Bab
                        </dt>
                        <dd className="font-sans font-semibold text-ink mt-0.5">
                          {chapters.length} Bab
                        </dd>
                      </div>
                      {hasParts && (
                        <div>
                          <dt className="text-[10.5px] uppercase tracking-[0.14em] text-ink-muted">
                            Bagian
                          </dt>
                          <dd className="font-sans font-semibold text-ink mt-0.5">
                            {
                              groupedChapters.filter((g) => g.partTitle.length > 0)
                                .length
                            }{" "}
                            Bagian
                          </dd>
                        </div>
                      )}
                      <div>
                        <dt className="text-[10.5px] uppercase tracking-[0.14em] text-ink-muted">
                          Status
                        </dt>
                        <dd className="font-sans font-semibold text-ink mt-0.5">
                          {statusLabel}
                        </dd>
                      </div>
                    </dl>

                    {/* Indikator Progres Novel (jika sudah pernah dibaca) */}
                    {savedProgress && overallPercent > 0 && (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs font-sans text-ink-muted tabular-nums">
                          <span>
                            Progres membaca · Bab {savedProgress.chapterOrder} (
                            {savedProgress.chapterTitle})
                          </span>
                          <span className="font-semibold text-terracotta">
                            {overallPercent}%
                          </span>
                        </div>
                        <div className="h-[3px] w-full rounded-full bg-[var(--border-hairline)] overflow-hidden">
                          <div
                            style={{ width: `${overallPercent}%` }}
                            className="h-full bg-terracotta transition-all"
                          />
                        </div>
                      </div>
                    )}

                    {/* Tombol Mulai Membaca / Lanjutkan Membaca */}
                    {chapters.length > 0 && (
                      <div className="flex flex-wrap items-center gap-2.5 pt-1">
                        {savedProgress ? (
                          <>
                            <button
                              type="button"
                              onClick={handleResumeNovel}
                              className="inline-flex items-center gap-2 h-11 px-5 rounded-[5px] bg-[var(--btn-bg)] text-[var(--btn-text)] text-[13.5px] font-sans font-medium hover:opacity-90 transition-opacity cursor-pointer"
                            >
                              <BookOpen className="w-4 h-4" />
                              <span>
                                Lanjutkan Membaca (Bab{" "}
                                {savedProgress.chapterOrder})
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openChapter(0)}
                              className="inline-flex items-center gap-1.5 h-11 px-4 rounded-[5px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[13px] font-sans font-medium text-ink hover:border-terracotta transition-colors cursor-pointer"
                            >
                              <span>Mulai dari Bab 1</span>
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openChapter(0)}
                            className="inline-flex items-center gap-2 h-11 px-6 rounded-[5px] bg-[var(--btn-bg)] text-[var(--btn-text)] text-[13.5px] font-sans font-medium hover:opacity-90 transition-opacity cursor-pointer"
                          >
                            <BookOpen className="w-4 h-4" />
                            <span>Mulai Membaca</span>
                            <ArrowRight className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </section>

                {/* B. INTERACTIVE TABLE OF CONTENTS (Bagian → Bab) */}
                <section
                  aria-label="Daftar Isi Novel"
                  className="pt-7 border-t border-[var(--border-hairline)] space-y-4"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-sans font-semibold uppercase tracking-[0.16em] text-terracotta">
                        Daftar Isi
                      </p>
                      <h2 className="font-serif text-2xl font-medium text-ink mt-0.5">
                        Susunan Bagian &amp; Bab
                      </h2>
                    </div>
                    <span className="text-xs font-sans text-ink-muted tabular-nums">
                      {completedSet.size}/{chapters.length} selesai
                    </span>
                  </div>

                  {chapters.length === 0 ? (
                    <p className="text-sm text-ink-muted py-4">
                      Belum ada bab yang diterbitkan untuk novel ini.
                    </p>
                  ) : (
                    <div
                      style={{ backgroundColor: "var(--ro-toc-bg)" }}
                      className="rounded-[8px] border border-[var(--border-hairline)] p-4 sm:p-5"
                    >
                      {renderTocList(false)}
                    </div>
                  )}
                </section>
              </div>
            </div>
          </motion.div>
        ) : (
          /* ==================================================================
             C. MULTI-CHAPTER READER + INTERACTIVE TOC SIDEBAR & DRAWER
             ================================================================== */
          <motion.div
            key="novel-chapter-reader"
            initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -8 }}
            transition={{
              duration: prefersReduced ? 0.12 : 0.28,
              ease: EDITORIAL_EASE,
            }}
            className="flex flex-col flex-1 min-h-0"
          >
            {/* Sticky Reading Header + Whole-Novel Progress Hairline */}
            <header
              style={{ backgroundColor: "var(--ro-reading-bg)" }}
              className="sticky top-0 z-30 border-b border-[var(--border-hairline)] shrink-0 relative"
            >
              <div className="px-4 sm:px-6 h-[54px] flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-2 min-w-0">
                  <button
                    type="button"
                    onClick={handleBackToOverview}
                    className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-medium text-ink hover:border-terracotta transition-colors cursor-pointer shrink-0"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Info Novel</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      triggerMicroHaptic(5);
                      setMobileTocOpen(true);
                    }}
                    className="lg:hidden inline-flex items-center gap-1.5 h-8 px-2.5 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-medium text-ink hover:border-terracotta transition-colors cursor-pointer shrink-0"
                  >
                    <List className="w-3.5 h-3.5 text-terracotta" />
                    <span>Daftar Isi</span>
                  </button>

                  <div className="min-w-0 pl-1">
                    <p className="text-[11px] font-sans font-medium uppercase tracking-[0.14em] text-terracotta tabular-nums truncate">
                      BAB {String(safeIdx + 1).padStart(2, "0")} /{" "}
                      {String(chapters.length).padStart(2, "0")} ·{" "}
                      {overallPercent}%
                    </p>
                  </div>
                </div>

                {/* Kanan: Font Size, Night Mode, Close */}
                <div className="flex items-center gap-1.5 shrink-0">
                  <div
                    role="group"
                    aria-label="Pengaturan ukuran huruf"
                    className="inline-flex items-center rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-0.5"
                  >
                    {(
                      [
                        { id: "sm", label: "A−" },
                        { id: "md", label: "A" },
                        { id: "lg", label: "A+" },
                      ] as const
                    ).map((item) => {
                      const active = fontStep === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setFontStep(item.id)}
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
                      aria-label="Tutup pembaca novel"
                      className="inline-flex items-center justify-center w-8 h-8 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-ink-soft hover:text-terracotta transition-colors cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Whole-Novel Progress Bar */}
              <motion.div
                aria-hidden="true"
                style={{
                  scaleX: smoothWholeNovelProgress,
                  transformOrigin: "0% 50%",
                }}
                className="absolute bottom-0 left-0 right-0 h-[2px] bg-terracotta"
              />
            </header>

            {/* Body 2-Zona Desktop (Sidebar Daftar Isi + Area Baca Bab) */}
            <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[280px_minmax(0,1fr)]">
              {/* Desktop Persistent Interactive TOC Sidebar */}
              <aside
                data-lenis-prevent
                style={{ backgroundColor: "var(--ro-toc-bg)" }}
                className={`hidden lg:flex flex-col border-r border-[var(--border-hairline)] ${
                  variant === "overlay"
                    ? "overflow-y-auto"
                    : "sticky top-[54px] h-[calc(100vh-54px)] overflow-y-auto"
                } editorial-scroll`}
              >
                <div className="p-5 border-b border-[var(--border-hairline)] space-y-2">
                  <p className="text-[10.5px] font-sans font-semibold uppercase tracking-[0.16em] text-terracotta">
                    Daftar Isi Novel
                  </p>
                  <p className="font-serif text-lg font-semibold leading-snug text-ink">
                    {title}
                  </p>
                  <div className="flex items-center justify-between text-[11px] font-sans text-ink-muted tabular-nums pt-1">
                    <span>
                      {completedSet.size}/{chapters.length} bab selesai
                    </span>
                    <span className="font-semibold text-terracotta">
                      {overallPercent}%
                    </span>
                  </div>
                  <div className="h-[2.5px] w-full rounded-full bg-[var(--border-hairline)] overflow-hidden">
                    <div
                      style={{ width: `${overallPercent}%` }}
                      className="h-full bg-terracotta transition-all"
                    />
                  </div>
                </div>

                <div className="p-3.5 flex-1">{renderTocList(true)}</div>
              </aside>

              {/* Area Baca Bab */}
              <div
                ref={chapterScrollRef}
                data-lenis-prevent
                onScroll={
                  variant === "overlay"
                    ? (e) => {
                        const el = e.currentTarget;
                        const maxScroll = Math.max(
                          1,
                          el.scrollHeight - el.clientHeight
                        );
                        const ratio = Math.min(
                          1,
                          Math.max(0, el.scrollTop / maxScroll)
                        );
                        scrollHandlerRef.current(el.scrollTop, ratio);
                      }
                    : undefined
                }
                className={`editorial-scroll flex-1 ${
                  variant === "overlay" ? "overflow-y-auto" : ""
                }`}
              >
                <div className="max-w-[660px] mx-auto px-5 sm:px-9 py-10 sm:py-14">
                  <AnimatePresence mode="wait" initial={false}>
                    {currentChapter && (
                      <motion.article
                        key={currentChapter.id}
                        initial={
                          prefersReduced
                            ? { opacity: 1 }
                            : { opacity: 0, x: chapterDir * 14 }
                        }
                        animate={{ opacity: 1, x: 0 }}
                        exit={
                          prefersReduced
                            ? { opacity: 0 }
                            : { opacity: 0, x: -chapterDir * 14 }
                        }
                        transition={{
                          duration: prefersReduced ? 0.1 : 0.28,
                          ease: EDITORIAL_EASE,
                        }}
                      >
                        <header className="space-y-3 pb-8 border-b border-[var(--border-hairline)]">
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-sans font-medium uppercase tracking-[0.16em] text-terracotta tabular-nums">
                            {currentChapter.partTitle && (
                              <>
                                <span>{currentChapter.partTitle}</span>
                                <span
                                  aria-hidden="true"
                                  className="text-ink-muted"
                                >
                                  ·
                                </span>
                              </>
                            )}
                            <span>
                              Bab {String(safeIdx + 1).padStart(2, "0")}
                            </span>
                            {isExample && (
                              <>
                                <span
                                  aria-hidden="true"
                                  className="text-ink-muted"
                                >
                                  ·
                                </span>
                                <span className="text-ink-muted">
                                  Cuplikan Contoh
                                </span>
                              </>
                            )}
                          </div>

                          <h1
                            id="post-viewer-heading"
                            className="font-serif text-[2rem] sm:text-[2.55rem] font-semibold leading-[1.14] tracking-[-0.012em] text-[var(--ro-reading-ink)]"
                          >
                            {currentChapter.title}
                          </h1>

                          <p className="text-xs font-sans text-ink-muted">
                            {title} · {authorName}
                          </p>
                        </header>

                        <div
                          style={{
                            fontSize: `${FONT_STEP_PX[fontStep]}px`,
                            lineHeight: 1.82,
                          }}
                          className="reading-prose font-[family-name:var(--font-literary)] text-[var(--ro-reading-ink)] pt-9 pb-12"
                          dangerouslySetInnerHTML={{
                            __html: currentChapter.contentHtml,
                          }}
                        />

                        {/* Navigasi Antar Bab */}
                        <footer className="pt-8 border-t border-[var(--border-hairline)] space-y-5">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {safeIdx > 0 ? (
                              <button
                                type="button"
                                onClick={() => openChapter(safeIdx - 1)}
                                className="group flex items-center gap-3 p-4 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-terracotta transition-colors text-left cursor-pointer"
                              >
                                <ChevronLeft className="w-4 h-4 text-terracotta shrink-0 transition-transform group-hover:-translate-x-0.5" />
                                <div className="min-w-0">
                                  <span className="block text-[10.5px] font-sans uppercase tracking-[0.14em] text-ink-muted">
                                    Bab Sebelumnya
                                  </span>
                                  <span className="block font-serif text-lg text-ink truncate">
                                    {chapters[safeIdx - 1].title}
                                  </span>
                                </div>
                              </button>
                            ) : (
                              <div />
                            )}

                            {safeIdx < chapters.length - 1 ? (
                              <button
                                type="button"
                                onClick={() =>
                                  openChapter(safeIdx + 1, {
                                    markCurrentCompleted: true,
                                  })
                                }
                                className="group flex items-center justify-end gap-3 p-4 rounded-[6px] bg-[var(--btn-bg)] text-[var(--btn-text)] hover:opacity-92 transition-opacity text-right cursor-pointer"
                              >
                                <div className="min-w-0">
                                  <span className="block text-[10.5px] font-sans uppercase tracking-[0.14em] opacity-75">
                                    Bab Berikutnya
                                  </span>
                                  <span className="block font-serif text-lg truncate">
                                    {chapters[safeIdx + 1].title}
                                  </span>
                                </div>
                                <ChevronRight className="w-4 h-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  computeAndPersistProgress(
                                    safeIdx,
                                    0,
                                    1,
                                    currentChapter.id
                                  );
                                  handleBackToOverview();
                                }}
                                className="group flex items-center justify-end gap-3 p-4 rounded-[6px] border border-terracotta/55 bg-[var(--bg-surface)] text-ink hover:border-terracotta transition-colors text-right cursor-pointer"
                              >
                                <div className="min-w-0">
                                  <span className="block text-[10.5px] font-sans uppercase tracking-[0.14em] text-terracotta">
                                    Akhir Bab Tersedia
                                  </span>
                                  <span className="block font-serif text-lg">
                                    Kembali ke Informasi Novel
                                  </span>
                                </div>
                                <ArrowRight className="w-4 h-4 text-terracotta shrink-0" />
                              </button>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-sans text-ink-muted">
                            <button
                              type="button"
                              onClick={handleBackToOverview}
                              className="hover:text-terracotta transition-colors cursor-pointer"
                            >
                              ← Kembali ke Informasi Novel
                            </button>
                            <button
                              type="button"
                              onClick={() => setMobileTocOpen(true)}
                              className="lg:hidden text-terracotta font-medium cursor-pointer"
                            >
                              Buka Daftar Isi ({chapters.length} Bab)
                            </button>
                          </div>
                        </footer>
                      </motion.article>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            </div>

            {/* Mobile TOC Drawer */}
            <AnimatePresence>
              {mobileTocOpen && (
                <div className="lg:hidden fixed inset-0 z-50 flex flex-col justify-end">
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    onClick={() => setMobileTocOpen(false)}
                    className="absolute inset-0 bg-[#12100D]/55"
                  />
                  <motion.div
                    data-lenis-prevent
                    initial={prefersReduced ? { opacity: 0 } : { y: "100%" }}
                    animate={prefersReduced ? { opacity: 1 } : { y: 0 }}
                    exit={prefersReduced ? { opacity: 0 } : { y: "100%" }}
                    transition={{ duration: 0.28, ease: EDITORIAL_EASE }}
                    style={{ backgroundColor: "var(--ro-toc-bg)" }}
                    className="relative z-10 rounded-t-[14px] border-t border-[var(--border-hairline)] max-h-[75dvh] flex flex-col shadow-2xl"
                  >
                    <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-hairline)]">
                      <div>
                        <p className="text-[10.5px] uppercase tracking-[0.16em] text-terracotta font-semibold">
                          Daftar Isi
                        </p>
                        <p className="font-serif text-lg font-semibold text-ink">
                          {title}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setMobileTocOpen(false)}
                        aria-label="Tutup daftar isi"
                        className="inline-flex items-center justify-center w-8 h-8 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-ink"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="editorial-scroll overflow-y-auto p-4">
                      {renderTocList(true)}
                    </div>
                  </motion.div>
                </div>
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
