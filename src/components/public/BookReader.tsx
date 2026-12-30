"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  BookOpen,
  BookOpenCheck,
  ChevronLeft,
  ChevronRight,
  List,
  Moon,
  ScrollText,
  Sun,
  Type,
  X,
} from "lucide-react";
import type { Chapter, WorkWithRelations } from "@/types/database";
import {
  getReaderPreferencesRawSnapshot,
  getReaderPreferencesServerSnapshot,
  loadWorkProgress,
  parseReaderPreferences,
  saveReaderPreferences,
  saveWorkProgress,
  subscribeReaderPreferences,
  type ReaderFontSize,
  type ReaderTheme,
} from "@/lib/reading-progress";
import { estimateReadingMinutes } from "@/lib/slug";
import { triggerMicroHaptic } from "@/lib/haptics";
import { BookPageFlipReader } from "@/components/BookPageFlipReader";

interface BookReaderProps {
  work: WorkWithRelations;
  authorName: string;
  chapters: Chapter[];
  currentChapter: Chapter | null;
  sanitizedHtml: string;
}

const THEME_STYLES: Record<
  ReaderTheme,
  {
    page: string;
    bar: string;
    card: string;
    muted: string;
    border: string;
    btnActive: string;
    btnIdle: string;
  }
> = {
  light: {
    page: "bg-[#F5F0E6] text-[#23201B]",
    bar: "bg-[#F5F0E6]/96 border-[#D3CABE]",
    card: "bg-[#F5F0E6] border-[#D3CABE]",
    muted: "text-[#5E574E]",
    border: "border-[#D3CABE]",
    btnActive: "bg-[#965B48] text-[#F7F4EC] border-[#965B48]",
    btnIdle: "bg-[#FFFDF9] text-[#23201B] border-[#D3CABE] hover:bg-[#ECE5D7]",
  },
  sepia: {
    page: "bg-[#EFE3CE] text-[#35261A]",
    bar: "bg-[#EFE3CE]/95 border-[#D8C5A6]",
    card: "bg-[#F6ECDC] border-[#D8C5A6]",
    muted: "text-[#6D5642]",
    border: "border-[#D8C5A6]",
    btnActive: "bg-[#965B48] text-[#FFFDF9] border-[#965B48]",
    btnIdle: "bg-[#F6ECDC] text-[#35261A] border-[#CBB492] hover:bg-[#E7D7BC]",
  },
  dark: {
    page: "bg-[#1A1816] text-[#ECE5D8]",
    bar: "bg-[#1A1816]/96 border-[#38322B]",
    card: "bg-[#1A1816] border-[#38322B]",
    muted: "text-[#ABA294]",
    border: "border-[#38322B]",
    btnActive: "bg-[#D69079] text-[#161412] border-[#D69079]",
    btnIdle: "bg-[#221F1B] text-[#ECE5D8] border-[#38322B] hover:bg-[#282420]",
  },
};

const FONT_SIZE_ORDER: ReaderFontSize[] = ["sm", "base", "lg", "xl"];
const THEME_ORDER: ReaderTheme[] = ["light", "sepia", "dark"];

const FONT_SIZE_CLASSES: Record<ReaderFontSize, string> = {
  sm: "text-[17px]",
  base: "text-[19px]",
  lg: "text-[21px]",
  xl: "text-[23px] sm:text-[24px]",
};

function subscribeDesktopMedia(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const mq = window.matchMedia("(min-width: 768px)");
  mq.addEventListener("change", callback);
  return () => mq.removeEventListener("change", callback);
}

function getDesktopMediaSnapshot(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(min-width: 768px)").matches;
}

export function BookReader({
  work,
  authorName,
  chapters,
  currentChapter,
  sanitizedHtml,
}: BookReaderProps) {
  const rawPrefs = useSyncExternalStore(
    subscribeReaderPreferences,
    getReaderPreferencesRawSnapshot,
    getReaderPreferencesServerSnapshot
  );
  const { theme, fontSize } = parseReaderPreferences(rawPrefs);

  const isDesktopViewport = useSyncExternalStore(
    subscribeDesktopMedia,
    getDesktopMediaSnapshot,
    () => false
  );
  const [modeOverride, setModeOverride] = useState<"scroll" | "flip" | null>(
    null
  );
  // Desktop (>=768px): default two-page flip; Mobile (<768px): default scroll ramah satu tangan
  const readMode: "scroll" | "flip" =
    modeOverride ?? (isDesktopViewport ? "flip" : "scroll");

  const [scrollPercent, setScrollPercent] = useState(0);
  const [flipStatus, setFlipStatus] = useState({ current: 0, total: 2 });
  const [bottomBarVisible, setBottomBarVisible] = useState(true);
  const [tocOpen, setTocOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [restoredNotice, setRestoredNotice] = useState(false);

  const restoredOnceRef = useRef(false);
  const lastScrollYRef = useRef(0);

  const currentIdx = currentChapter
    ? chapters.findIndex((c) => c.id === currentChapter.id)
    : -1;
  const prevChapter = currentIdx > 0 ? chapters[currentIdx - 1] : null;
  const nextChapter =
    currentIdx >= 0 && currentIdx < chapters.length - 1
      ? chapters[currentIdx + 1]
      : null;

  const readingMinutes = estimateReadingMinutes(sanitizedHtml);

  const handleFlipPageChange = useCallback(
    (pageIndex: number, totalSheets: number) => {
      setFlipStatus({ current: pageIndex, total: totalSheets });
    },
    []
  );

  // Pulihkan posisi gulir saat mode Gulir aktif
  useEffect(() => {
    if (readMode !== "scroll" || restoredOnceRef.current) return;
    restoredOnceRef.current = true;

    const saved = loadWorkProgress(work.slug);
    if (!saved) return;

    const sameLocation = currentChapter
      ? saved.chapterSlug === currentChapter.slug
      : !saved.chapterSlug;

    if (sameLocation && saved.scrollPercent > 5 && saved.scrollPercent < 98) {
      window.setTimeout(() => {
        const scrollable =
          document.documentElement.scrollHeight - window.innerHeight;
        if (scrollable > 120) {
          window.scrollTo({
            top: Math.round((saved.scrollPercent / 100) * scrollable),
            behavior: "smooth",
          });
          setRestoredNotice(true);
          window.setTimeout(() => setRestoredNotice(false), 3200);
        }
      }, 250);
    }
  }, [work.slug, currentChapter, readMode]);

  // Simpan progres baca + auto-hide Sticky Bottom Reading Bar saat scroll turun di HP
  useEffect(() => {
    let rafId = 0;
    let saveTimer: number | undefined;

    const handleScroll = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const currentY = window.scrollY;
        const delta = currentY - lastScrollYRef.current;

        if (currentY < 48 || delta < -8) {
          setBottomBarVisible(true);
        } else if (delta > 16 && currentY > 120) {
          setBottomBarVisible(false);
        }
        lastScrollYRef.current = currentY;

        const scrollable =
          document.documentElement.scrollHeight - window.innerHeight;
        const pct =
          scrollable > 0
            ? Math.min(100, Math.max(0, (currentY / scrollable) * 100))
            : 100;
        setScrollPercent(pct);

        window.clearTimeout(saveTimer);
        saveTimer = window.setTimeout(() => {
          saveWorkProgress({
            workSlug: work.slug,
            chapterSlug: currentChapter?.slug,
            chapterTitle: currentChapter?.title,
            scrollPercent: Math.round(pct),
            updatedAt: new Date().toISOString(),
          });
        }, 350);
      });
    };

    saveWorkProgress({
      workSlug: work.slug,
      chapterSlug: currentChapter?.slug,
      chapterTitle: currentChapter?.title,
      scrollPercent: Math.max(1, Math.round(scrollPercent)),
      updatedAt: new Date().toISOString(),
    });

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", handleScroll);
      cancelAnimationFrame(rafId);
      window.clearTimeout(saveTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [work.slug, currentChapter?.slug, currentChapter?.title]);

  function handleThemeChange(nextTheme: ReaderTheme) {
    triggerMicroHaptic(6);
    saveReaderPreferences({ theme: nextTheme, fontSize });
  }

  function handleFontSizeChange(nextSize: ReaderFontSize) {
    triggerMicroHaptic(6);
    saveReaderPreferences({ theme, fontSize: nextSize });
  }

  function stepFontSize(delta: -1 | 1) {
    const idx = FONT_SIZE_ORDER.indexOf(fontSize);
    const nextIdx = Math.max(
      0,
      Math.min(FONT_SIZE_ORDER.length - 1, idx + delta)
    );
    if (nextIdx !== idx) {
      handleFontSizeChange(FONT_SIZE_ORDER[nextIdx]);
    }
  }

  function cycleTheme() {
    const idx = THEME_ORDER.indexOf(theme);
    const nextTheme = THEME_ORDER[(idx + 1) % THEME_ORDER.length];
    handleThemeChange(nextTheme);
  }

  function handleCanvasTap(e: React.MouseEvent<HTMLElement>) {
    const target = e.target as HTMLElement | null;
    if (target?.closest("a, button")) return;
    setBottomBarVisible((prev) => !prev);
  }

  const s = THEME_STYLES[theme];

  return (
    <div className={`min-h-[100dvh] transition-colors duration-200 ${s.page}`}>
      {/* Bilah Progres Tipis */}
      <div className="fixed top-0 left-0 right-0 h-[2px] z-50 bg-black/5">
        <div
          className="h-full bg-terracotta transition-[width] duration-150"
          style={{ width: `${scrollPercent}%` }}
        />
      </div>

      {/* Bilah Atas Ruang Baca (ramping di HP, lengkap di desktop) */}
      <header
        className={`sticky top-0 z-40 pt-[env(safe-area-inset-top)] border-b ${s.bar}`}
      >
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-2">
          <Link
            href={`/karya/${work.slug}`}
            className="inline-flex items-center gap-1.5 min-h-[44px] text-xs sm:text-sm font-medium hover:text-terracotta transition-colors min-w-0"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span className="truncate max-w-[180px] sm:max-w-xs">
              {work.title}
            </span>
          </Link>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Kontrol desktop penuh (di HP pindah ke Sticky Bottom Reading Bar yang ergonomis) */}
            <button
              type="button"
              onClick={() => {
                triggerMicroHaptic(8);
                setModeOverride(readMode === "flip" ? "scroll" : "flip");
              }}
              aria-label={
                readMode === "flip"
                  ? "Beralih ke Mode Gulir"
                  : "Beralih ke Mode Buku Flip"
              }
              className={`hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[3px] border text-xs font-medium transition-colors cursor-pointer ${
                readMode === "flip" ? s.btnActive : s.btnIdle
              }`}
            >
              {readMode === "flip" ? (
                <>
                  <ScrollText className="w-3.5 h-3.5" />
                  <span>Mode Gulir</span>
                </>
              ) : (
                <>
                  <BookOpenCheck className="w-3.5 h-3.5" />
                  <span>Mode Buku</span>
                </>
              )}
            </button>

            {chapters.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  triggerMicroHaptic(6);
                  setTocOpen((v) => !v);
                  setSettingsOpen(false);
                }}
                aria-label="Daftar bab"
                className={`inline-flex items-center justify-center gap-1.5 min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 px-2.5 py-1.5 rounded-[3px] border text-xs font-medium transition-colors cursor-pointer ${
                  tocOpen ? s.btnActive : s.btnIdle
                }`}
              >
                <List className="w-4 h-4 md:w-3.5 md:h-3.5" />
                <span className="hidden sm:inline">Daftar Bab</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setSettingsOpen((v) => !v);
                setTocOpen(false);
              }}
              aria-label="Pengaturan tampilan baca"
              className={`hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[3px] border text-xs font-medium transition-colors cursor-pointer ${
                settingsOpen ? s.btnActive : s.btnIdle
              }`}
            >
              <Type className="w-3.5 h-3.5" />
              <span>Tampilan</span>
            </button>
          </div>
        </div>

        {/* Panel Pengaturan Desktop */}
        {settingsOpen && (
          <div className={`hidden md:block border-t ${s.border} px-4 py-3.5`}>
            <div className="max-w-5xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-2 flex-wrap">
                <span className={`text-xs font-medium ${s.muted} mr-1`}>
                  Ukuran Huruf:
                </span>
                {(
                  [
                    { id: "sm", label: "Kecil" },
                    { id: "base", label: "Sedang" },
                    { id: "lg", label: "Besar" },
                    { id: "xl", label: "Ekstra" },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleFontSizeChange(item.id)}
                    className={`px-3 py-1 rounded-[3px] border text-xs font-medium transition-colors cursor-pointer ${
                      fontSize === item.id ? s.btnActive : s.btnIdle
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <span className={`text-xs font-medium ${s.muted} mr-1`}>
                  Mode Baca:
                </span>
                <button
                  type="button"
                  onClick={() => handleThemeChange("light")}
                  className={`inline-flex items-center gap-1 px-3 py-1 rounded-[3px] border text-xs font-medium cursor-pointer ${
                    theme === "light" ? s.btnActive : s.btnIdle
                  }`}
                >
                  <Sun className="w-3.5 h-3.5" />
                  <span>Terang</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleThemeChange("sepia")}
                  className={`inline-flex items-center gap-1 px-3 py-1 rounded-[3px] border text-xs font-medium cursor-pointer ${
                    theme === "sepia" ? s.btnActive : s.btnIdle
                  }`}
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>Sepia</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleThemeChange("dark")}
                  className={`inline-flex items-center gap-1 px-3 py-1 rounded-[3px] border text-xs font-medium cursor-pointer ${
                    theme === "dark" ? s.btnActive : s.btnIdle
                  }`}
                >
                  <Moon className="w-3.5 h-3.5" />
                  <span>Gelap</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Drawer Daftar Bab */}
      {tocOpen && chapters.length > 0 && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-black/45"
            onClick={() => setTocOpen(false)}
          />
          <aside
            className={`relative z-10 w-80 max-w-[85vw] min-h-[100dvh] h-full overflow-y-auto overscroll-contain border-l p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] ${s.card}`}
          >
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-current/10">
              <h2 className="font-serif text-lg font-bold">Daftar Bab</h2>
              <button
                type="button"
                onClick={() => setTocOpen(false)}
                aria-label="Tutup daftar bab"
                className="inline-flex items-center justify-center min-w-[40px] min-h-[40px] rounded-[3px] hover:bg-black/5 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <ul className="space-y-1.5">
              {chapters.map((ch) => {
                const active = currentChapter?.id === ch.id;
                return (
                  <li key={ch.id}>
                    <Link
                      href={`/baca/${work.slug}/${ch.slug}`}
                      onClick={() => setTocOpen(false)}
                      className={`block px-3 py-3 rounded-[3px] text-sm transition-colors ${
                        active
                          ? "bg-terracotta text-white font-semibold"
                          : "hover:bg-black/5"
                      }`}
                    >
                      <span className="text-xs opacity-75 mr-1.5">
                        {ch.chapter_order}.
                      </span>
                      {ch.title}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </aside>
        </div>
      )}

      {restoredNotice && (
        <div className="fixed bottom-20 md:bottom-5 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-[3px] bg-ink text-cream text-xs shadow-lg">
          Melanjutkan dari posisi baca terakhir Anda
        </div>
      )}

      {/* Area Baca Utama */}
      <main
        className={`mx-auto px-4 sm:px-6 pt-7 pb-24 md:py-12 ${
          readMode === "flip" ? "max-w-5xl" : "max-w-3xl"
        }`}
      >
        {readMode === "flip" ? (
          <BookPageFlipReader
            workTitle={work.title}
            chapterTitle={currentChapter?.title ?? null}
            categoryName={work.category?.name ?? "Karya"}
            authorName={authorName}
            sanitizedHtml={sanitizedHtml}
            isPoetryFormat={work.is_poetry_format}
            theme={theme}
            fontSize={fontSize}
            onPageChange={handleFlipPageChange}
          />
        ) : (
          <article
            onClick={handleCanvasTap}
            className={`rounded-[3px] border px-5 py-8 sm:px-12 sm:py-14 ${s.card}`}
          >
            <header className={`text-center pb-8 mb-8 border-b ${s.border}`}>
              <p className="editorial-meta text-terracotta mb-2">
                {work.category?.name ?? "Karya"}
                {currentChapter ? ` • Bab ${currentChapter.chapter_order}` : ""}
              </p>
              <h1 className="font-serif text-3xl sm:text-4xl font-semibold leading-tight">
                {currentChapter ? currentChapter.title : work.title}
              </h1>
              <p className={`text-xs sm:text-sm mt-3 ${s.muted}`}>
                {currentChapter ? `${work.title} — ` : ""}
                oleh {authorName} • Estimasi {readingMinutes} menit baca
              </p>
            </header>

            {sanitizedHtml ? (
              <div
                className={`${
                  work.is_poetry_format ? "poetry-prose" : "editorial-prose"
                } ${FONT_SIZE_CLASSES[fontSize]} mx-auto max-w-[65ch]`}
                dangerouslySetInnerHTML={{ __html: sanitizedHtml }}
              />
            ) : (
              <div className="py-10 text-center space-y-2">
                <p className="font-serif text-xl font-semibold">
                  Halaman pertama sedang naik cetak.
                </p>
                <p className={`text-sm ${s.muted}`}>
                  Isi naskah karya ini belum tersedia.
                </p>
              </div>
            )}

            <div className="mt-12 pt-6 border-t border-current/10 space-y-4 text-center">
              <span className={`block text-xs tracking-[0.3em] uppercase ${s.muted}`}>
                — ✦ —
              </span>
              <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs">
                <Link
                  href="/#feed-suka-cerita"
                  className={`ink-underline py-1 ${s.muted} hover:text-terracotta transition-colors`}
                >
                  Lihat Feed Suka Cerita
                </Link>
                <span aria-hidden="true" className={s.muted}>
                  ·
                </span>
                <Link
                  href="/katalog"
                  className={`ink-underline py-1 ${s.muted} hover:text-terracotta transition-colors`}
                >
                  Kembali ke Katalog
                </Link>
              </div>
            </div>
          </article>
        )}

        {/* Navigasi Bab Sebelumnya / Berikutnya */}
        <nav
          aria-label="Navigasi bab"
          className="mt-8 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3"
        >
          {prevChapter ? (
            <Link
              href={`/baca/${work.slug}/${prevChapter.slug}`}
              className={`flex items-center gap-2 px-4 py-3 rounded-[3px] border text-sm font-medium transition-colors ${s.btnIdle}`}
            >
              <ChevronLeft className="w-4 h-4 shrink-0" />
              <div className="min-w-0 text-left">
                <span className={`block text-[11px] ${s.muted}`}>
                  Bab Sebelumnya
                </span>
                <span className="block truncate">{prevChapter.title}</span>
              </div>
            </Link>
          ) : (
            <Link
              href={`/karya/${work.slug}`}
              className={`inline-flex items-center justify-center gap-2 px-4 py-3 rounded-[3px] border text-sm font-medium transition-colors ${s.btnIdle}`}
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Kembali ke Detail Karya</span>
            </Link>
          )}

          {nextChapter ? (
            <Link
              href={`/baca/${work.slug}/${nextChapter.slug}`}
              className="flex items-center justify-end gap-2 px-5 py-3 rounded-[3px] bg-terracotta hover:bg-terracotta-dark text-white text-sm font-semibold transition-colors"
            >
              <div className="min-w-0 text-right">
                <span className="block text-[11px] text-white/80">
                  Bab Berikutnya
                </span>
                <span className="block truncate">{nextChapter.title}</span>
              </div>
              <ChevronRight className="w-4 h-4 shrink-0" />
            </Link>
          ) : (
            <Link
              href="/katalog"
              className={`inline-flex items-center justify-center gap-2 px-5 py-3 rounded-[3px] border text-sm font-medium transition-colors ${s.btnIdle}`}
            >
              <span>Jelajahi Karya Lainnya</span>
              <ChevronRight className="w-4 h-4" />
            </Link>
          )}
        </nav>
      </main>

      {/* Sticky Bottom Reading Bar khusus Mobile (< md) — auto-hide saat scroll turun */}
      <motion.div
        initial={false}
        animate={{ y: bottomBarVisible && !tocOpen ? 0 : "110%" }}
        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
        aria-label="Kontrol baca ponsel"
        className={`md:hidden fixed bottom-0 left-0 right-0 z-40 border-t pb-[env(safe-area-inset-bottom)] ${s.bar}`}
      >
        <div className="h-[56px] px-3 flex items-center justify-between gap-2">
          {/* Toggle Gulir ↔ Flip */}
          <button
            type="button"
            onClick={() => {
              triggerMicroHaptic(8);
              setModeOverride(readMode === "flip" ? "scroll" : "flip");
            }}
            aria-label={
              readMode === "flip"
                ? "Pindah ke Mode Gulir"
                : "Pindah ke Mode Buku Flip"
            }
            className={`inline-flex items-center justify-center gap-1.5 min-h-[40px] px-2.5 rounded-[3px] border text-[11px] font-medium active:scale-[0.96] cursor-pointer ${
              readMode === "flip" ? s.btnActive : s.btnIdle
            }`}
          >
            {readMode === "flip" ? (
              <>
                <ScrollText className="w-3.5 h-3.5" />
                <span>Gulir</span>
              </>
            ) : (
              <>
                <BookOpenCheck className="w-3.5 h-3.5" />
                <span>Flip</span>
              </>
            )}
          </button>

          {/* A- / A+ */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => stepFontSize(-1)}
              disabled={fontSize === "sm"}
              aria-label="Perkecil ukuran huruf"
              className={`min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-[3px] border text-xs font-serif font-semibold disabled:opacity-35 active:scale-[0.96] cursor-pointer ${s.btnIdle}`}
            >
              A−
            </button>
            <button
              type="button"
              onClick={() => stepFontSize(1)}
              disabled={fontSize === "xl"}
              aria-label="Perbesar ukuran huruf"
              className={`min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-[3px] border text-xs font-serif font-semibold disabled:opacity-35 active:scale-[0.96] cursor-pointer ${s.btnIdle}`}
            >
              A+
            </button>
          </div>

          {/* Toggle Tema Cepat (Terang → Sepia → Gelap) */}
          <button
            type="button"
            onClick={cycleTheme}
            aria-label="Ubah tema warna ruang baca"
            className={`min-w-[40px] min-h-[40px] inline-flex items-center justify-center gap-1 px-2.5 rounded-[3px] border text-[11px] font-medium active:scale-[0.96] cursor-pointer ${s.btnIdle}`}
          >
            {theme === "dark" ? (
              <Moon className="w-3.5 h-3.5" />
            ) : theme === "sepia" ? (
              <BookOpen className="w-3.5 h-3.5" />
            ) : (
              <Sun className="w-3.5 h-3.5" />
            )}
            <span className="capitalize">
              {theme === "light"
                ? "Terang"
                : theme === "sepia"
                  ? "Sepia"
                  : "Gelap"}
            </span>
          </button>

          {/* Indikator Progres / Halaman Ringkas */}
          <span
            className={`font-sans text-[11px] font-medium uppercase tracking-[0.08em] tabular-nums shrink-0 ${s.muted}`}
          >
            {readMode === "flip"
              ? `Hal. ${flipStatus.current + 1}/${flipStatus.total}`
              : `${Math.round(scrollPercent)}%`}
          </span>
        </div>
      </motion.div>
    </div>
  );
}
