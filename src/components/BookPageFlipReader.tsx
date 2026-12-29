"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { ReaderFontSize, ReaderTheme } from "@/lib/reading-progress";
import { formatTwoDigit } from "@/lib/genre-palette";

// Dynamic import client-only agar bebas dari error SSR (window is not defined) di Next.js 16
const HTMLFlipBook = dynamic(() => import("react-pageflip"), {
  ssr: false,
  loading: () => (
    <div className="w-full max-w-[820px] h-[520px] mx-auto rounded-[3px] border border-border-warm bg-paper flex items-center justify-center">
      <span className="editorial-meta text-ink-muted">
        Menyiapkan lembaran buku...
      </span>
    </div>
  ),
});

interface PageSheetProps {
  children: React.ReactNode;
  pageNumber?: number;
  isCover?: boolean;
  theme: ReaderTheme;
  side?: "left" | "right" | "single";
}

/**
 * Wajib memakai React.forwardRef sesuai kontrak internal react-pageflip.
 */
const PageSheet = React.forwardRef<HTMLDivElement, PageSheetProps>(
  function PageSheet({ children, pageNumber, isCover, theme, side }, ref) {
    const surfaceClass =
      theme === "dark"
        ? "bg-[#241D19] text-[#EDE5D8] border-[#3B3029]"
        : theme === "sepia"
          ? "bg-[#F4E9D6] text-[#35261A] border-[#D8C5A6]"
          : "bg-[#FAF6EE] text-[#1E1A16] border-[#E0D5C3]";

    const gutterStyle =
      side === "left"
        ? {
            background:
              "linear-gradient(270deg, rgba(24,18,12,0.12) 0%, transparent 18px)",
          }
        : side === "right"
          ? {
              background:
                "linear-gradient(90deg, rgba(24,18,12,0.12) 0%, transparent 18px)",
            }
          : undefined;

    return (
      <div
        ref={ref}
        className={`relative h-full w-full border overflow-hidden select-text ${surfaceClass}`}
      >
        {/* Bayangan lipatan tengah buku (center spine gutter) */}
        {gutterStyle && (
          <div
            aria-hidden="true"
            style={gutterStyle}
            className="pointer-events-none absolute inset-0 z-10"
          />
        )}

        <div className="relative z-0 h-full w-full flex flex-col justify-between px-6 py-7 sm:px-9 sm:py-9">
          <div className="flex-1 overflow-y-auto scrollbar-none">{children}</div>

          {!isCover && typeof pageNumber === "number" && (
            <footer className="pt-4 mt-2 border-t border-current/10 text-center">
              <span className="font-mono text-[10px] tracking-[0.18em] opacity-60 tabular-nums">
                — {formatTwoDigit(pageNumber)} —
              </span>
            </footer>
          )}
        </div>
      </div>
    );
  }
);

function splitHtmlIntoPages(
  sanitizedHtml: string,
  isPoetry: boolean,
  wordsPerPage: number
): string[] {
  const trimmed = sanitizedHtml.trim();
  if (!trimmed) return [];

  // Pecah per blok HTML utuh (<p>, <h2>, <h3>, <blockquote>, <ul>, <ol>, <hr>) agar tidak memotong kalimat
  const blockRegex =
    /<(p|h2|h3|h4|blockquote|ul|ol)[^>]*>[\s\S]*?<\/\1>|<hr\s*\/?>/gi;
  const blocks = trimmed.match(blockRegex) ?? [trimmed];

  const pages: string[] = [];
  let currentBlocks: string[] = [];
  let currentWeight = 0;

  for (const block of blocks) {
    const plain = block.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    const wordCount = plain ? plain.split(" ").length : 10;
    const brCount = (block.match(/<br\s*\/?>/gi) ?? []).length;
    const blockWeight = isPoetry
      ? Math.max(18, wordCount + brCount * 12)
      : Math.max(12, wordCount);

    if (
      currentBlocks.length > 0 &&
      currentWeight + blockWeight > wordsPerPage
    ) {
      pages.push(currentBlocks.join(""));
      currentBlocks = [block];
      currentWeight = blockWeight;
    } else {
      currentBlocks.push(block);
      currentWeight += blockWeight;
    }
  }

  if (currentBlocks.length > 0) {
    pages.push(currentBlocks.join(""));
  }

  return pages;
}

const FLIP_FONT_CLASSES: Record<ReaderFontSize, string> = {
  sm: "text-[14px]",
  base: "text-[15.5px]",
  lg: "text-[17px]",
  xl: "text-[18.5px]",
};

interface FlipBookHandle {
  pageFlip?: () => {
    flipNext: () => void;
    flipPrev: () => void;
  };
}

export interface BookPageFlipReaderProps {
  workTitle: string;
  chapterTitle?: string | null;
  categoryName: string;
  authorName: string;
  sanitizedHtml: string;
  isPoetryFormat: boolean;
  theme: ReaderTheme;
  fontSize: ReaderFontSize;
  onPageChange?: (pageIndex: number, totalSheets: number) => void;
}

export function BookPageFlipReader({
  workTitle,
  chapterTitle,
  categoryName,
  authorName,
  sanitizedHtml,
  isPoetryFormat,
  theme,
  fontSize,
  onPageChange,
}: BookPageFlipReaderProps) {
  const flipBookRef = useRef<FlipBookHandle | null>(null);
  const [isMobile, setIsMobile] = useState(false);
  const [currentPage, setCurrentPage] = useState(0);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  const wordsPerPage =
    fontSize === "xl"
      ? 95
      : fontSize === "lg"
        ? 115
        : fontSize === "sm"
          ? 155
          : 135;

  const contentPages = useMemo(
    () => splitHtmlIntoPages(sanitizedHtml, isPoetryFormat, wordsPerPage),
    [sanitizedHtml, isPoetryFormat, wordsPerPage]
  );

  // Total lembar: 1 half-title + halaman konten (minimal 2 lembar graceful preview bila kosong)
  const totalSheets = contentPages.length > 0 ? contentPages.length + 1 : 2;

  useEffect(() => {
    onPageChange?.(currentPage, totalSheets);
  }, [currentPage, totalSheets, onPageChange]);

  // Dukungan navigasi keyboard ArrowLeft / ArrowRight
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") {
        flipBookRef.current?.pageFlip?.().flipNext();
      } else if (e.key === "ArrowLeft") {
        flipBookRef.current?.pageFlip?.().flipPrev();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, []);

  const btnClass =
    theme === "dark"
      ? "bg-[#28201B] text-[#EDE5D8] border-[#3D312A] hover:border-[#C96E52]"
      : theme === "sepia"
        ? "bg-[#F6ECDC] text-[#35261A] border-[#CBB492] hover:border-[#A84A2F]"
        : "bg-[#FAF6EE] text-[#1E1A16] border-[#D3C5B2] hover:border-[#A84A2F]";

  const pageLabel = isMobile
    ? `Hal. ${currentPage + 1} dari ${totalSheets}`
    : currentPage === 0
      ? `Hal. 1 dari ${totalSheets}`
      : `Hal. ${currentPage + 1}${
          currentPage + 2 <= totalSheets ? `–${currentPage + 2}` : ""
        } dari ${totalSheets}`;

  return (
    <div className="space-y-6">
      <div className="flex justify-center overflow-x-clip py-2">
        <HTMLFlipBook
          key={`${isMobile ? "single" : "spread"}-${fontSize}-${totalSheets}`}
          ref={flipBookRef}
          width={isMobile ? 320 : 410}
          height={isMobile ? 490 : 570}
          size="stretch"
          minWidth={280}
          maxWidth={460}
          minHeight={420}
          maxHeight={640}
          maxShadowOpacity={0.35}
          showCover={true}
          mobileScrollSupport={true}
          usePortrait={isMobile}
          startPage={0}
          drawShadow={true}
          flippingTime={650}
          startZIndex={10}
          autoSize={true}
          clickEventForward={true}
          useMouseEvents={true}
          swipeDistance={30}
          showPageCorners={true}
          disableFlipByClick={false}
          className="mx-auto shadow-[0_18px_40px_-18px_rgba(24,18,12,0.45)]"
          style={{}}
          onFlip={(e: { data: number }) => {
            setCurrentPage(typeof e?.data === "number" ? e.data : 0);
          }}
        >
          {/* Lembar 1: Halaman Judul (Half-Title) ala Penerbit Cetak */}
          <PageSheet isCover theme={theme} side="right">
            <div className="h-full flex flex-col justify-between text-center py-6">
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-terracotta">
                {categoryName}
              </p>

              <div className="space-y-3 my-auto px-2">
                <div className="h-px w-10 bg-current/25 mx-auto" />
                <h1 className="font-serif text-2xl sm:text-3xl font-semibold leading-tight">
                  {chapterTitle || workTitle}
                </h1>
                {chapterTitle && (
                  <p className="font-serif italic text-sm opacity-75">
                    {workTitle}
                  </p>
                )}
                <p className="font-serif italic text-sm opacity-80 pt-1">
                  oleh {authorName}
                </p>
                <div className="h-px w-10 bg-current/25 mx-auto" />
              </div>

              <p className="font-mono text-[9px] uppercase tracking-[0.18em] opacity-55">
                Balik halaman untuk membaca →
              </p>
            </div>
          </PageSheet>

          {/* Lembar Isi atau Graceful Empty Preview */}
          {contentPages.length > 0 ? (
            contentPages.map((pageHtml, index) => (
              <PageSheet
                key={index}
                pageNumber={index + 2}
                theme={theme}
                side={isMobile ? "single" : index % 2 === 0 ? "left" : "right"}
              >
                <div
                  className={`${
                    isPoetryFormat ? "poetry-prose" : "editorial-prose"
                  } ${FLIP_FONT_CLASSES[fontSize]}`}
                  dangerouslySetInnerHTML={{ __html: pageHtml }}
                />
              </PageSheet>
            ))
          ) : (
            <PageSheet pageNumber={2} theme={theme} side="left">
              <div className="h-full flex flex-col items-center justify-center text-center space-y-3 px-4">
                <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-terracotta">
                  Catatan Percetakan
                </p>
                <h2 className="font-serif text-2xl font-semibold">
                  Halaman pertama sedang naik cetak.
                </h2>
                <p className="font-serif italic text-sm opacity-75 max-w-[30ch]">
                  Isi naskah karya ini sedang dirapikan sebelum diterbitkan
                  penuh.
                </p>
              </div>
            </PageSheet>
          )}
        </HTMLFlipBook>
      </div>

      {/* Kontrol Navigasi Lembar & Indikator Halaman */}
      <div className="flex items-center justify-center gap-3 sm:gap-5">
        <button
          type="button"
          onClick={() => flipBookRef.current?.pageFlip?.().flipPrev()}
          disabled={currentPage === 0}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-[3px] border text-xs font-medium transition-colors disabled:opacity-35 cursor-pointer ${btnClass}`}
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Sebelumnya</span>
        </button>

        <span className="font-mono text-[11px] uppercase tracking-[0.14em] opacity-75 tabular-nums">
          {pageLabel}
        </span>

        <button
          type="button"
          onClick={() => flipBookRef.current?.pageFlip?.().flipNext()}
          disabled={currentPage >= totalSheets - 1}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-[3px] border text-xs font-medium transition-colors disabled:opacity-35 cursor-pointer ${btnClass}`}
        >
          <span>Berikutnya</span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      <p className="hidden md:block text-center font-mono text-[10px] uppercase tracking-[0.14em] opacity-55">
        Tips: klik sudut halaman, seret lembar, atau gunakan tombol panah ← / →
      </p>
    </div>
  );
}
