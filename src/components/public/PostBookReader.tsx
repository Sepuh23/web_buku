"use client";

import {
  useCallback,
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
  BookmarkCheck,
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Loader2,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Sun,
  X,
} from "lucide-react";
import type { FeedPost, FeedSlide } from "@/types/database";
import { useSiteTheme } from "@/components/ui/MotionAndThemeRoot";
import {
  getReaderPreferencesRawSnapshot,
  getReaderPreferencesServerSnapshot,
  parseReaderPreferences,
  saveReaderPreferences,
  subscribeReaderPreferences,
  type ReaderFontSize,
} from "@/lib/reading-progress";
import { formatIndonesianDate } from "@/lib/slug";
import { triggerMicroHaptic } from "@/lib/haptics";

interface ReadingChapterPayload {
  id: string;
  title: string;
  slug: string;
  chapterOrder: number;
  publishedAt: string;
  contentHtml: string;
  wordCount: number;
  readingMinutes: number;
}

interface ReadingWorkPayload {
  work: {
    id: string;
    title: string;
    slug: string;
    synopsis: string;
    categoryName: string;
    categorySlug: string;
    supportsChapters: boolean;
    isPoetryFormat: boolean;
    storyStatus: string;
    publishedAt: string;
    contentHtml: string;
    wordCount: number;
    readingMinutes: number;
  };
  chapters: ReadingChapterPayload[];
}

export interface NormalizedBookChapter {
  id: string;
  numberLabel: string;
  unitLabel: string;
  title: string;
  sublabel?: string;
  bodyHtml?: string;
  bodyText?: string;
  imageUrl?: string;
  wordCount: number;
  readingMinutes: number;
  isExcerpt: boolean;
  isShortQuote: boolean;
}

interface StoredReadingProgress {
  chapterIndex: number;
  scrollTop: number;
  readChapterIds: string[];
  updatedAt: string;
}

export interface PostBookReaderProps {
  post: FeedPost;
  slides: FeedSlide[];
  paragraphs: string[];
  authorName: string;
  onBackToPost: () => void;
  onClose: () => void;
}

const EDITORIAL_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
const READING_CACHE = new Map<string, ReadingWorkPayload>();

const FONT_SIZE_CLASSES: Record<"sm" | "base" | "lg", string> = {
  sm: "text-[17px]",
  base: "text-[19px]",
  lg: "text-[21px]",
};

function normalizeFontSize(size: ReaderFontSize): "sm" | "base" | "lg" {
  if (size === "sm") return "sm";
  if (size === "lg" || size === "xl") return "lg";
  return "base";
}

function padTwo(n: number): string {
  return String(Math.max(1, n)).padStart(2, "0");
}

function countPlainWords(text: string): number {
  const plain = text
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!plain) return 0;
  return plain.split(" ").length;
}

function storageKeyFor(storageId: string): string {
  return `sc_reading_progress_${storageId}`;
}

function loadStoredProgress(storageId: string): StoredReadingProgress | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(storageKeyFor(storageId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredReadingProgress>;
    return {
      chapterIndex:
        typeof parsed.chapterIndex === "number" && parsed.chapterIndex >= 0
          ? parsed.chapterIndex
          : 0,
      scrollTop:
        typeof parsed.scrollTop === "number" && parsed.scrollTop >= 0
          ? parsed.scrollTop
          : 0,
      readChapterIds: Array.isArray(parsed.readChapterIds)
        ? parsed.readChapterIds.filter((v): v is string => typeof v === "string")
        : [],
      updatedAt:
        typeof parsed.updatedAt === "string"
          ? parsed.updatedAt
          : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

function persistProgress(storageId: string, state: StoredReadingProgress): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(storageKeyFor(storageId), JSON.stringify(state));
  } catch {
    // Abaikan jika penyimpanan lokal dibatasi
  }
}

/**
 * Pecah naskah HTML tunggal jika mengandung pemisah bab eksplisit (<hr> atau <h2>Bab ...</h2>)
 */
function splitSingleHtmlIntoChapters(
  workId: string,
  workTitle: string,
  html: string
): NormalizedBookChapter[] {
  const hrParts = html
    .split(/<hr\s*\/?>/i)
    .map((part) => part.trim())
    .filter((part) => countPlainWords(part) > 0);

  if (hrParts.length > 1) {
    return hrParts.map((part, idx) => {
      const headingMatch = part.match(/<h[23][^>]*>(.*?)<\/h[23]>/i);
      const cleanTitle = headingMatch
        ? headingMatch[1].replace(/<[^>]+>/g, "").trim()
        : `Bagian ${idx + 1}`;
      const words = countPlainWords(part);
      return {
        id: `${workId}-part-${idx + 1}`,
        numberLabel: padTwo(idx + 1),
        unitLabel: `BAB ${padTwo(idx + 1)}`,
        title: cleanTitle || `Bagian ${idx + 1}`,
        bodyHtml: part,
        wordCount: words,
        readingMinutes: Math.max(1, Math.round(words / 200)),
        isExcerpt: false,
        isShortQuote: false,
      };
    });
  }

  const words = countPlainWords(html);
  return [
    {
      id: `${workId}-main`,
      numberLabel: "01",
      unitLabel: "BAB 01",
      title: workTitle,
      bodyHtml: html,
      wordCount: words,
      readingMinutes: Math.max(1, Math.round(words / 200)),
      isExcerpt: false,
      isShortQuote: false,
    },
  ];
}

/**
 * Normalisasi otomatis seluruh sumber data (karya berbab CMS, naskah tunggal,
 * maupun carousel multi-slide belum tertaut) menjadi array chapters[] seragam.
 */
function normalizeBookChapters(
  post: FeedPost,
  slides: FeedSlide[],
  paragraphs: string[],
  payload: ReadingWorkPayload | null
): NormalizedBookChapter[] {
  if (payload?.work) {
    if (payload.chapters.length > 0) {
      return payload.chapters.map((ch) => ({
        id: ch.id,
        numberLabel: padTwo(ch.chapterOrder),
        unitLabel: `BAB ${padTwo(ch.chapterOrder)}`,
        title: ch.title,
        bodyHtml: ch.contentHtml,
        wordCount: ch.wordCount,
        readingMinutes: ch.readingMinutes,
        isExcerpt: false,
        isShortQuote: false,
      }));
    }
    return splitSingleHtmlIntoChapters(
      payload.work.id,
      payload.work.title,
      payload.work.contentHtml
    );
  }

  // Fallback jujur: carousel multi-slide / postingan belum tertaut karya CMS
  const isPoetry = post.highlightGroup === "Puisi";
  const normalizedSlides: NormalizedBookChapter[] = slides.map((slide, idx) => {
    const rawText = (slide.quoteText || paragraphs[0] || post.caption || "").trim();
    const words = countPlainWords(rawText);
    const derivedTitle =
      slide.sublabel?.trim() ||
      (slide.alt && slide.alt.length <= 46 ? slide.alt : `Lembar ${padTwo(idx + 1)}`);
    const isShort = !isPoetry && words > 0 && words <= 42;

    return {
      id: `${post.id}-sheet-${idx + 1}`,
      numberLabel: padTwo(idx + 1),
      unitLabel: `LEMBAR ${padTwo(idx + 1)}`,
      title: derivedTitle,
      sublabel: slide.sublabel,
      bodyText: rawText,
      imageUrl: slide.imageUrl,
      wordCount: words,
      readingMinutes: Math.max(1, Math.round(words / 200)),
      isExcerpt: true,
      isShortQuote: isShort,
    };
  });

  // Jika hanya 1 slide namun ada caption panjang yang berbeda, tambahkan sebagai Lembar Catatan
  if (
    normalizedSlides.length === 1 &&
    paragraphs.length > 0 &&
    paragraphs.join(" ").trim() !== normalizedSlides[0].bodyText
  ) {
    const noteText = paragraphs.join("\n\n");
    const words = countPlainWords(noteText);
    normalizedSlides.push({
      id: `${post.id}-sheet-note`,
      numberLabel: "02",
      unitLabel: "LEMBAR 02",
      title: "Catatan Postingan",
      sublabel: "CATATAN",
      bodyText: noteText,
      wordCount: words,
      readingMinutes: Math.max(1, Math.round(words / 200)),
      isExcerpt: true,
      isShortQuote: false,
    });
  }

  return normalizedSlides;
}

export function PostBookReader({
  post,
  slides,
  paragraphs,
  authorName,
  onBackToPost,
  onClose,
}: PostBookReaderProps) {
  const prefersReduced = useReducedMotion();
  const { theme: siteTheme, toggleTheme: toggleSiteTheme } = useSiteTheme();
  const rawPrefs = useSyncExternalStore(
    subscribeReaderPreferences,
    getReaderPreferencesRawSnapshot,
    getReaderPreferencesServerSnapshot
  );
  const parsedPrefs = parseReaderPreferences(rawPrefs);
  const activeFontSize = normalizeFontSize(parsedPrefs.fontSize);

  const slug = post.linkedWorkSlug ?? null;
  const isWorkMode = Boolean(slug);
  const storageId = slug ?? post.id;

  const [payload, setPayload] = useState<ReadingWorkPayload | null>(() =>
    slug ? READING_CACHE.get(slug) ?? null : null
  );
  const [loading, setLoading] = useState(() =>
    slug ? !READING_CACHE.has(slug) : false
  );
  const [error, setError] = useState<string | null>(null);

  // Bookmark awal dari localStorage
  const initialStored = useMemo(() => loadStoredProgress(storageId), [storageId]);
  const [chapterIndex, setChapterIndex] = useState<number>(
    () => initialStored?.chapterIndex ?? 0
  );
  const [savedLastIndex] = useState<number | null>(() =>
    initialStored && initialStored.chapterIndex > 0
      ? initialStored.chapterIndex
      : null
  );
  const [readChapterIds, setReadChapterIds] = useState<string[]>(
    () => initialStored?.readChapterIds ?? []
  );
  const [pageDir, setPageDir] = useState<-1 | 1>(1);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileTocOpen, setMobileTocOpen] = useState(false);
  const [savedHint, setSavedHint] = useState(false);

  const readingBodyRef = useRef<HTMLDivElement | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const scrollSaveTimerRef = useRef<number | undefined>(undefined);
  const restoredScrollRef = useRef(false);

  const rawProgress = useMotionValue(0);
  const progressScale = useSpring(rawProgress, {
    stiffness: 220,
    damping: 32,
    restDelta: 0.001,
  });

  // Muat naskah penuh bila tertaut ke karya CMS
  useEffect(() => {
    if (!slug || READING_CACHE.has(slug)) return;
    let cancelled = false;
    fetch(`/api/karya/${encodeURIComponent(slug)}`)
      .then(async (res) => {
        if (!res.ok) {
          const data = (await res.json().catch(() => null)) as {
            error?: string;
          } | null;
          throw new Error(data?.error || "Naskah tidak dapat dimuat.");
        }
        return (await res.json()) as ReadingWorkPayload;
      })
      .then((data) => {
        if (cancelled) return;
        READING_CACHE.set(slug, data);
        setPayload(data);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Gagal memuat naskah.");
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [slug]);

  const chapters = useMemo(
    () => normalizeBookChapters(post, slides, paragraphs, payload),
    [post, slides, paragraphs, payload]
  );

  const safeIdx = Math.max(0, Math.min(chapters.length - 1, chapterIndex));
  const activeChapter = chapters[safeIdx] ?? chapters[0];
  const isExcerptBook = !isWorkMode;
  const unitWord = isExcerptBook ? "Lembar" : "Bab";
  const isPoetry = isWorkMode
    ? Boolean(payload?.work.isPoetryFormat)
    : post.highlightGroup === "Puisi";

  const bookTitle =
    payload?.work.title ||
    post.linkedWorkTitle ||
    (post.highlightGroup === "Novel"
      ? "Cuplikan Novel"
      : post.highlightGroup === "Cerpen"
        ? "Petikan Cerpen"
        : post.highlightGroup === "Puisi"
          ? "Larik Puisi"
          : post.highlightGroup === "Catatan"
            ? "Catatan Meja Kerja"
            : "Arsip Suka Cerita");

  const topCenterLabel = isWorkMode
    ? payload?.work.title || bookTitle
    : `${(post.highlightGroup || "ARSIP").toUpperCase()} · ${
        post.isExample ? "CONTOH" : "CUPLIKAN"
      }`;

  // Pulihkan scrollTop tersimpan sekali pada saat mount awal jika ada
  useEffect(() => {
    if (restoredScrollRef.current || loading) return;
    restoredScrollRef.current = true;
    if (initialStored && initialStored.scrollTop > 20 && readingBodyRef.current) {
      readingBodyRef.current.scrollTop = initialStored.scrollTop;
    }
  }, [initialStored, loading]);

  // Update progress bar (rasio halaman/bab + posisi scroll di dalam bab)
  useEffect(() => {
    const el = readingBodyRef.current;
    const baseRatio =
      chapters.length > 0 ? (safeIdx + 1) / chapters.length : 1;
    if (!el || el.scrollHeight <= el.clientHeight + 8) {
      rawProgress.set(baseRatio);
    } else {
      const localRatio = el.scrollTop / (el.scrollHeight - el.clientHeight);
      rawProgress.set(
        Math.min(1, (safeIdx + Math.max(0.12, localRatio)) / chapters.length)
      );
    }
  }, [safeIdx, chapters.length, rawProgress, loading]);

  const saveBookmarkNow = useCallback(
    (nextIdx: number, nextReadIds: string[], scrollTop = 0) => {
      persistProgress(storageId, {
        chapterIndex: nextIdx,
        scrollTop,
        readChapterIds: nextReadIds,
        updatedAt: new Date().toISOString(),
      });
      setSavedHint(true);
    },
    [storageId]
  );

  const goToChapter = (targetIdx: number, markCurrentRead = false) => {
    const clamped = Math.max(0, Math.min(chapters.length - 1, targetIdx));
    if (clamped === safeIdx && !markCurrentRead) return;

    triggerMicroHaptic(6);
    setPageDir(clamped >= safeIdx ? 1 : -1);

    let nextReadIds = readChapterIds;
    if (
      markCurrentRead &&
      activeChapter &&
      !readChapterIds.includes(activeChapter.id)
    ) {
      nextReadIds = [...readChapterIds, activeChapter.id];
      setReadChapterIds(nextReadIds);
    }

    setChapterIndex(clamped);
    setMobileTocOpen(false);
    saveBookmarkNow(clamped, nextReadIds, 0);

    if (readingBodyRef.current) {
      readingBodyRef.current.scrollTop = 0;
    }
  };

  const goToChapterRef = useRef(goToChapter);
  useEffect(() => {
    goToChapterRef.current = goToChapter;
  });

  const handleToggleMarkRead = () => {
    if (!activeChapter) return;
    triggerMicroHaptic(8);
    const exists = readChapterIds.includes(activeChapter.id);
    const nextReadIds = exists
      ? readChapterIds.filter((id) => id !== activeChapter.id)
      : [...readChapterIds, activeChapter.id];
    setReadChapterIds(nextReadIds);
    saveBookmarkNow(
      safeIdx,
      nextReadIds,
      readingBodyRef.current?.scrollTop ?? 0
    );
  };

  // Navigasi keyboard khusus BookReader (← / → untuk ganti bab, Escape tutup drawer mobile dulu)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && mobileTocOpen) {
        e.preventDefault();
        e.stopImmediatePropagation();
        setMobileTocOpen(false);
        return;
      }
      if (e.key === "ArrowRight") {
        if (safeIdx < chapters.length - 1) {
          e.preventDefault();
          goToChapterRef.current(safeIdx + 1, true);
        }
      } else if (e.key === "ArrowLeft") {
        if (safeIdx > 0) {
          e.preventDefault();
          goToChapterRef.current(safeIdx - 1, false);
        }
      }
    };

    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [mobileTocOpen, safeIdx, chapters.length]);

  function handleBodyScroll(e: React.UIEvent<HTMLDivElement>) {
    const el = e.currentTarget;
    const maxScroll = el.scrollHeight - el.clientHeight;
    if (maxScroll > 0) {
      const localRatio = Math.min(1, Math.max(0, el.scrollTop / maxScroll));
      rawProgress.set(
        Math.min(1, (safeIdx + localRatio) / Math.max(1, chapters.length))
      );
    }

    window.clearTimeout(scrollSaveTimerRef.current);
    scrollSaveTimerRef.current = window.setTimeout(() => {
      persistProgress(storageId, {
        chapterIndex: safeIdx,
        scrollTop: Math.round(el.scrollTop),
        readChapterIds,
        updatedAt: new Date().toISOString(),
      });
    }, 350);
  }

  // Swipe sentuh kiri/kanan (> 48px) di bidang baca untuk membalik halaman
  function handleTouchStart(e: React.TouchEvent<HTMLDivElement>) {
    const t = e.touches[0];
    if (!t) return;
    touchStartRef.current = { x: t.clientX, y: t.clientY };
  }

  function handleTouchEnd(e: React.TouchEvent<HTMLDivElement>) {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    const t = e.changedTouches[0];
    if (!start || !t) return;

    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.3) {
      if (dx < 0 && safeIdx < chapters.length - 1) {
        goToChapter(safeIdx + 1, true);
      } else if (dx > 0 && safeIdx > 0) {
        goToChapter(safeIdx - 1, false);
      }
    }
  }

  function handleSelectFontSize(next: "sm" | "base" | "lg") {
    triggerMicroHaptic(6);
    saveReaderPreferences({
      theme: parsedPrefs.theme,
      fontSize: next,
    });
  }

  const isCurrentMarkedRead = activeChapter
    ? readChapterIds.includes(activeChapter.id)
    : false;
  const isNight = siteTheme === "night";
  const isLastChapter = safeIdx >= chapters.length - 1;

  // Render isi Daftar Bab (dipakai ulang untuk Sidebar Desktop & Bottom Sheet Mobile)
  const renderChapterList = () => (
    <div className="flex flex-col h-full min-h-0">
      <div className="px-5 pt-5 pb-4 border-b border-[var(--border-hairline)] space-y-1.5 shrink-0">
        <p className="editorial-meta text-[10px] text-terracotta">
          Daftar {unitWord}
        </p>
        <h2 className="font-serif text-[1.35rem] font-semibold text-ink leading-snug">
          {bookTitle}
        </h2>
        <p className="font-serif italic text-xs text-ink-soft">
          oleh {authorName}
        </p>
        <div className="pt-1.5 flex items-center justify-between text-[11px] font-medium text-ink-muted tabular-nums">
          <span>
            {unitWord} {safeIdx + 1} dari {chapters.length}
          </span>
          {readChapterIds.length > 0 && (
            <span className="text-terracotta">
              {readChapterIds.length}/{chapters.length} selesai
            </span>
          )}
        </div>

        {/* Penanda Lanjutkan dari Bab X jika bookmark tersimpan di bab lain */}
        {savedLastIndex !== null &&
          savedLastIndex < chapters.length &&
          savedLastIndex !== safeIdx && (
            <button
              type="button"
              onClick={() => goToChapter(savedLastIndex, false)}
              className="mt-2 w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-[5px] border border-terracotta/50 bg-[var(--bg-surface)] text-[11px] font-medium text-terracotta hover:bg-terracotta/10 transition-colors cursor-pointer"
            >
              <BookmarkCheck className="w-3.5 h-3.5 shrink-0" />
              <span>
                Lanjutkan dari {unitWord} {savedLastIndex + 1}
              </span>
            </button>
          )}
      </div>

      {/* Daftar Bab / Lembar Scrollable */}
      <nav
        aria-label={`Daftar ${unitWord}`}
        data-lenis-prevent
        className="editorial-scroll flex-1 min-h-0 overflow-y-auto py-2 px-2.5"
      >
        <ol className="space-y-1">
          {chapters.map((ch, idx) => {
            const isActive = idx === safeIdx;
            const isDone = readChapterIds.includes(ch.id);
            const isLastVisited = savedLastIndex === idx && !isActive;

            return (
              <li key={ch.id}>
                <button
                  type="button"
                  onClick={() => goToChapter(idx, false)}
                  aria-current={isActive ? "page" : undefined}
                  className={`w-full text-left flex items-start gap-3 px-3 py-2.5 rounded-[4px] border-l-2 transition-colors cursor-pointer ${
                    isActive
                      ? "border-l-terracotta bg-[var(--ro-reading-bg)] text-ink"
                      : "border-l-transparent text-ink-soft hover:bg-[var(--surface-hover)] hover:text-ink"
                  }`}
                >
                  <span
                    className={`text-[11px] font-medium tabular-nums pt-0.5 shrink-0 ${
                      isActive ? "text-terracotta" : "text-ink-muted"
                    }`}
                  >
                    {ch.numberLabel}
                  </span>

                  <div className="min-w-0 flex-1 space-y-0.5">
                    <span
                      className={`block text-[13px] leading-snug line-clamp-2 ${
                        isActive ? "font-medium text-ink" : ""
                      }`}
                    >
                      {ch.title}
                    </span>

                    <div className="flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.08em] tabular-nums">
                      {isActive && (
                        <span className="text-terracotta">Aktif</span>
                      )}
                      {isDone && (
                        <span className="inline-flex items-center gap-0.5 text-terracotta/90">
                          <Check className="w-3 h-3 stroke-[2.2]" />
                          <span>Selesai</span>
                        </span>
                      )}
                      {isLastVisited && (
                        <span className="text-ink-muted">Terakhir dibaca</span>
                      )}
                    </div>
                  </div>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      {/* Kaki Sidebar */}
      <div className="px-4 py-3.5 border-t border-[var(--border-hairline)] space-y-1.5 shrink-0">
        <button
          type="button"
          onClick={() => {
            triggerMicroHaptic(6);
            onBackToPost();
          }}
          className="w-full inline-flex items-center gap-2 px-2.5 py-2 rounded-[4px] text-xs font-medium text-ink-soft hover:text-terracotta hover:bg-[var(--surface-hover)] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
          <span>Kembali ke Postingan</span>
        </button>

        {payload?.work.slug && (
          <Link
            href={`/karya/${payload.work.slug}`}
            onClick={onClose}
            className="w-full inline-flex items-center justify-between gap-2 px-2.5 py-2 rounded-[4px] text-xs font-medium text-ink-soft hover:text-terracotta hover:bg-[var(--surface-hover)] transition-colors"
          >
            <span>Buka Halaman Penuh</span>
            <ExternalLink className="w-3.5 h-3.5 shrink-0" />
          </Link>
        )}

        <button
          type="button"
          onClick={() => {
            triggerMicroHaptic(6);
            setSidebarOpen(false);
          }}
          className="hidden min-[960px]:inline-flex w-full items-center gap-2 px-2.5 py-2 rounded-[4px] text-xs font-medium text-ink-muted hover:text-ink hover:bg-[var(--surface-hover)] transition-colors cursor-pointer"
        >
          <PanelLeftClose className="w-3.5 h-3.5 shrink-0" />
          <span>Sembunyikan Daftar {unitWord}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div
      style={{ backgroundColor: "var(--ro-reading-bg)" }}
      className="relative flex flex-1 min-h-0 h-full opacity-100 overflow-hidden"
    >
      {/* ZONA KIRI DESKTOP (>= 960px): Kolom Daftar Bab 268px — 100% Solid #ECE5D7 / #221F1B */}
      {sidebarOpen && (
        <aside
          style={{ backgroundColor: "var(--ro-toc-bg)" }}
          className="hidden min-[960px]:flex flex-col w-[268px] shrink-0 border-r border-[var(--border-hairline)] min-h-0 opacity-100"
        >
          {renderChapterList()}
        </aside>
      )}

      {/* ZONA KANAN: Halaman Buku Aktif — 100% Solid #F5F0E6 / #1A1816 dibungkus Bingkai Garis Tipis */}
      <div
        style={{ backgroundColor: "var(--ro-reading-bg)" }}
        className="flex-1 min-w-0 min-h-0 flex flex-col p-2.5 sm:p-4 opacity-100"
      >
        <div
          style={{ backgroundColor: "var(--ro-reading-bg)" }}
          className="flex-1 min-h-0 flex flex-col border border-[var(--border-hairline)] rounded-[4px] overflow-hidden"
        >
          {/* BILAH 1: Kepala Tipis + Reading Progress Line 2px #965B48 */}
          <header className="relative shrink-0 h-[48px] px-3.5 sm:px-5 border-b border-[var(--border-hairline)] flex items-center justify-between gap-2">
            {/* Kiri: Tombol Daftar Bab (Mobile atau saat Sidebar disembunyikan) + BAB 01 / LEMBAR 01 */}
            <div className="flex items-center gap-2 min-w-0">
              {/* Mobile & Tablet (< 960px) */}
              <button
                type="button"
                onClick={() => {
                  triggerMicroHaptic(6);
                  setMobileTocOpen(true);
                }}
                aria-label={`Buka daftar ${unitWord.toLowerCase()}`}
                className="min-[960px]:hidden inline-flex items-center gap-1.5 h-8 px-2.5 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-medium text-ink hover:border-terracotta transition-colors cursor-pointer shrink-0 tabular-nums"
              >
                <Menu className="w-3.5 h-3.5 text-terracotta" />
                <span>
                  Daftar {unitWord} ({safeIdx + 1}/{chapters.length})
                </span>
              </button>

              {/* Desktop ketika sidebar disembunyikan (Mode Fokus) */}
              {!sidebarOpen && (
                <button
                  type="button"
                  onClick={() => {
                    triggerMicroHaptic(6);
                    setSidebarOpen(true);
                  }}
                  aria-label={`Tampilkan daftar ${unitWord.toLowerCase()}`}
                  title={`Tampilkan Daftar ${unitWord}`}
                  className="hidden min-[960px]:inline-flex items-center gap-1.5 h-7 px-2 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[11px] font-medium text-ink-soft hover:text-ink hover:border-terracotta transition-colors cursor-pointer shrink-0"
                >
                  <PanelLeftOpen className="w-3.5 h-3.5" />
                  <span>Daftar {unitWord}</span>
                </button>
              )}

              <span className="hidden min-[960px]:inline editorial-meta text-[11px] text-terracotta whitespace-nowrap">
                {activeChapter?.unitLabel ?? `${unitWord.toUpperCase()} 01`}
              </span>
            </div>

            {/* Tengah: Judul Karya atau Label NOVEL · CONTOH */}
            <span className="hidden sm:inline editorial-meta text-[10.5px] text-ink-muted truncate px-2">
              {topCenterLabel}
            </span>

            {/* Kanan: A- / A / A+, Mode Malam, dan Tutup × */}
            <div className="flex items-center gap-1.5 shrink-0">
              <div
                role="group"
                aria-label="Ukuran huruf baca"
                className="inline-flex items-center rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-0.5"
              >
                {(
                  [
                    { id: "sm", label: "A−", title: "17px (Kecil)" },
                    { id: "base", label: "A", title: "19px (Normal)" },
                    { id: "lg", label: "A+", title: "21px (Besar)" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleSelectFontSize(opt.id)}
                    title={opt.title}
                    aria-label={opt.title}
                    aria-pressed={activeFontSize === opt.id}
                    className={`px-2 h-[26px] rounded-[3px] text-[11px] font-serif font-semibold transition-colors cursor-pointer ${
                      activeFontSize === opt.id
                        ? "bg-terracotta text-[#F7F4EC]"
                        : "text-ink-soft hover:text-ink"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => {
                  triggerMicroHaptic(6);
                  toggleSiteTheme();
                }}
                aria-label={isNight ? "Mode siang" : "Mode malam"}
                title={isNight ? "Mode Siang" : "Mode Malam"}
                className="inline-flex items-center justify-center w-8 h-8 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-ink-soft hover:text-terracotta hover:border-terracotta/60 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta/70"
              >
                {isNight ? (
                  <Sun className="w-3.5 h-3.5" />
                ) : (
                  <Moon className="w-3.5 h-3.5" />
                )}
              </button>

              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup pratinjau postingan"
                className="inline-flex items-center justify-center w-8 h-8 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-ink-soft hover:text-ink hover:border-terracotta transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta/70"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Reading Progress Line 2px #965B48 */}
            <motion.div
              aria-hidden="true"
              style={{ scaleX: progressScale }}
              className="pointer-events-none absolute bottom-0 left-0 right-0 h-[2px] origin-left bg-terracotta"
            />
          </header>

          {/* BILAH 2: Bidang Baca Utama — HANYA 1 BAB / 1 LEMBAR AKTIF + Swipe Kiri/Kanan */}
          <div
            ref={readingBodyRef}
            onScroll={handleBodyScroll}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            data-lenis-prevent
            className="editorial-scroll flex-1 min-h-0 overflow-y-auto px-5 sm:px-10 py-8 sm:py-10 flex flex-col"
          >
            {isWorkMode && loading ? (
              <div className="my-auto flex flex-col items-center justify-center gap-3 text-ink-muted py-12">
                <Loader2 className="w-5 h-5 animate-spin text-terracotta" />
                <p className="text-xs font-medium tracking-[0.04em]">
                  Membuka halaman bab...
                </p>
              </div>
            ) : isWorkMode && error ? (
              <div className="my-auto max-w-[46ch] mx-auto text-center space-y-3 py-10">
                <p className="font-serif text-2xl font-semibold text-ink">
                  Naskah belum tersedia.
                </p>
                <p className="text-sm text-ink-soft leading-relaxed">{error}</p>
                <button
                  type="button"
                  onClick={onBackToPost}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-medium text-ink hover:border-terracotta cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Kembali ke Postingan</span>
                </button>
              </div>
            ) : activeChapter ? (
              <AnimatePresence mode="wait" initial={false}>
                <motion.article
                  key={activeChapter.id}
                  initial={
                    prefersReduced
                      ? { opacity: 0 }
                      : { opacity: 0, x: pageDir * 22 }
                  }
                  animate={{ opacity: 1, x: 0 }}
                  exit={
                    prefersReduced
                      ? { opacity: 0 }
                      : {
                          opacity: 0,
                          x: -pageDir * 22,
                          transition: { duration: 0.22, ease: EDITORIAL_EASE },
                        }
                  }
                  transition={{
                    duration: prefersReduced ? 0.12 : 0.3,
                    ease: EDITORIAL_EASE,
                  }}
                  className={`w-full max-w-[62ch] mx-auto ${
                    activeChapter.isShortQuote
                      ? "my-auto py-4 text-center space-y-6"
                      : "space-y-6"
                  }`}
                >
                  {activeChapter.isShortQuote ? (
                    /* Tata Letak Kutipan / Cuplikan Singkat (1–2 kalimat) — Tengah Vertikal Cormorant Garamond Italic Besar */
                    <>
                      <div className="space-y-1.5">
                        <p className="editorial-meta text-[11px] text-terracotta">
                          {activeChapter.unitLabel}
                          {activeChapter.sublabel
                            ? ` · ${activeChapter.sublabel}`
                            : ""}
                        </p>
                        <h1
                          id="post-viewer-heading"
                          className="sr-only"
                        >
                          {bookTitle} — {activeChapter.unitLabel}
                        </h1>
                      </div>

                      {activeChapter.imageUrl && (
                        <div className="max-w-[340px] mx-auto rounded-[5px] overflow-hidden border border-[var(--border-hairline)]">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={activeChapter.imageUrl}
                            alt={activeChapter.title}
                            className="w-full h-auto object-cover"
                          />
                        </div>
                      )}

                      <blockquote className="font-serif italic text-[clamp(1.6rem,2.8vw,2.2rem)] leading-[1.4] text-[var(--ro-ink)] px-2 sm:px-4">
                        “{activeChapter.bodyText}”
                      </blockquote>

                      <div className="pt-4 border-t border-[var(--border-hairline)] max-w-[44ch] mx-auto space-y-2">
                        <p className="font-sans text-xs text-ink-muted">
                          {bookTitle} — oleh {authorName} ·{" "}
                          {formatIndonesianDate(post.publishedAt)}
                        </p>
                        {post.isExample && (
                          <p className="text-[11.5px] leading-relaxed text-ink-muted">
                            Cuplikan contoh — tautkan ke naskah lengkap di CMS
                            untuk menampilkan isi bab penuh.
                          </p>
                        )}
                      </div>
                    </>
                  ) : (
                    /* Tata Letak Naskah Bab Penuh / Puisi / Lembar Panjang */
                    <>
                      <header className="pb-6 border-b border-[var(--border-hairline)] space-y-2.5">
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-medium uppercase tracking-[0.11em] tabular-nums">
                          <span className="text-terracotta">
                            {activeChapter.unitLabel}
                          </span>
                          <span aria-hidden="true" className="text-ink-muted/60">
                            ·
                          </span>
                          <span className="text-ink-muted">
                            {activeChapter.wordCount.toLocaleString("id-ID")}{" "}
                            kata
                          </span>
                          <span aria-hidden="true" className="text-ink-muted/60">
                            ·
                          </span>
                          <span className="text-ink-muted">
                            {activeChapter.readingMinutes} menit baca
                          </span>
                        </div>

                        <h1
                          id="post-viewer-heading"
                          className="font-serif text-[1.95rem] sm:text-[2.25rem] font-semibold leading-[1.18] tracking-[-0.015em] text-[var(--ro-ink)]"
                        >
                          {activeChapter.title}
                        </h1>

                        <p className="font-serif italic text-sm text-ink-soft">
                          {bookTitle} — oleh {authorName}
                        </p>
                      </header>

                      {activeChapter.imageUrl && (
                        <div className="rounded-[5px] overflow-hidden border border-[var(--border-hairline)]">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={activeChapter.imageUrl}
                            alt={activeChapter.title}
                            className="w-full h-auto object-cover"
                          />
                        </div>
                      )}

                      {activeChapter.bodyHtml ? (
                        <div
                          className={`${
                            isPoetry
                              ? "poetry-prose text-left"
                              : "editorial-prose text-left"
                          } ${FONT_SIZE_CLASSES[activeFontSize]} text-[var(--ro-ink)]`}
                          dangerouslySetInnerHTML={{
                            __html: activeChapter.bodyHtml,
                          }}
                        />
                      ) : (
                        <div
                          className={`${
                            isPoetry
                              ? "poetry-prose text-left"
                              : "editorial-prose text-left"
                          } ${FONT_SIZE_CLASSES[activeFontSize]} text-[var(--ro-ink)] whitespace-pre-line`}
                        >
                          {(activeChapter.bodyText || "")
                            .split(/\n{2,}/)
                            .map((para, i) => (
                              <p key={i}>{para}</p>
                            ))}
                        </div>
                      )}

                      {activeChapter.isExcerpt && post.isExample && (
                        <p className="pt-5 border-t border-[var(--border-hairline)] text-xs text-ink-muted">
                          Cuplikan contoh — tautkan ke naskah lengkap di CMS
                          untuk menampilkan isi bab penuh.
                        </p>
                      )}
                    </>
                  )}
                </motion.article>
              </AnimatePresence>
            ) : null}
          </div>

          {/* BILAH 3: Kaki Halaman — Navigasi Bab Sebelumnya / 01 / 03 + Tandai Selesai / Bab Berikutnya */}
          <footer className="shrink-0 px-3.5 sm:px-5 h-[52px] border-t border-[var(--border-hairline)] flex items-center justify-between gap-2 text-xs">
            {/* Kiri: Sebelumnya */}
            <button
              type="button"
              disabled={safeIdx <= 0}
              onClick={() => goToChapter(safeIdx - 1, false)}
              className="inline-flex items-center gap-1.5 font-medium text-ink-soft hover:text-terracotta disabled:opacity-35 disabled:pointer-events-none transition-colors whitespace-nowrap cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">{unitWord} Sebelumnya</span>
              <span className="sm:hidden">Sebelumnya</span>
            </button>

            {/* Tengah: Indikator 01 / 03 + Tandai Selesai / Tersimpan otomatis */}
            <div className="flex items-center gap-2.5 tabular-nums">
              <button
                type="button"
                onClick={() => setMobileTocOpen((v) => !v)}
                className="font-sans text-[12px] font-medium text-ink tracking-[0.06em] cursor-pointer min-[960px]:cursor-default"
                aria-label={`${unitWord} ${safeIdx + 1} dari ${chapters.length}`}
              >
                {padTwo(safeIdx + 1)} / {padTwo(chapters.length)}
              </button>

              <span
                aria-hidden="true"
                className="hidden md:inline text-ink-muted/50"
              >
                ·
              </span>

              <button
                type="button"
                onClick={handleToggleMarkRead}
                className={`hidden md:inline-flex items-center gap-1 px-2 py-1 rounded-[4px] border text-[11px] font-medium transition-colors cursor-pointer ${
                  isCurrentMarkedRead
                    ? "border-terracotta/55 bg-terracotta/10 text-terracotta"
                    : "border-[var(--border-hairline)] bg-[var(--bg-surface)] text-ink-soft hover:text-ink"
                }`}
              >
                <Check className="w-3 h-3" />
                <span>
                  {isCurrentMarkedRead
                    ? savedHint
                      ? "Tersimpan otomatis"
                      : "Selesai"
                    : "Tandai Selesai"}
                </span>
              </button>
            </div>

            {/* Kanan: Berikutnya -> (atau Selesai Membaca / Kembali ke Postingan di akhir) */}
            {!isLastChapter ? (
              <button
                type="button"
                onClick={() => goToChapter(safeIdx + 1, true)}
                className="inline-flex items-center gap-1.5 font-medium text-terracotta hover:underline transition-colors whitespace-nowrap cursor-pointer"
              >
                <span className="hidden sm:inline">{unitWord} Berikutnya</span>
                <span className="sm:hidden">Berikutnya</span>
                <ChevronRight className="w-4 h-4 shrink-0" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  if (activeChapter && !isCurrentMarkedRead) {
                    handleToggleMarkRead();
                  }
                  onBackToPost();
                }}
                className="inline-flex items-center gap-1.5 font-medium text-terracotta hover:underline transition-colors whitespace-nowrap cursor-pointer"
              >
                <span>Selesai Membaca</span>
                <Check className="w-3.5 h-3.5 shrink-0" />
              </button>
            )}
          </footer>
        </div>
      </div>

      {/* MOBILE & TABLET (< 960px): Bottom Sheet / Drawer Daftar Bab */}
      <AnimatePresence>
        {mobileTocOpen && (
          <div className="min-[960px]:hidden absolute inset-0 z-40 flex items-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setMobileTocOpen(false)}
              className="absolute inset-0 bg-black/45"
            />

            <motion.div
              initial={prefersReduced ? { opacity: 0 } : { y: "100%" }}
              animate={prefersReduced ? { opacity: 1 } : { y: 0 }}
              exit={prefersReduced ? { opacity: 0 } : { y: "100%" }}
              transition={{ duration: 0.28, ease: EDITORIAL_EASE }}
              style={{ backgroundColor: "var(--ro-toc-bg)" }}
              className="relative z-10 w-full max-h-[78%] rounded-t-[10px] border-t border-[var(--border-hairline)] flex flex-col overflow-hidden shadow-lg"
            >
              <div className="flex items-center justify-between px-4 pt-3 pb-1 shrink-0">
                <span
                  aria-hidden="true"
                  className="w-9 h-1 rounded-full bg-ink-muted/30 mx-auto"
                />
                <button
                  type="button"
                  onClick={() => setMobileTocOpen(false)}
                  aria-label="Tutup daftar bab"
                  className="absolute right-3 top-2.5 inline-flex items-center justify-center w-8 h-8 rounded-[4px] text-ink-soft hover:text-ink cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex-1 min-h-0 overflow-hidden">
                {renderChapterList()}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
