"use client";

import { useId } from "react";
import { motion } from "framer-motion";
import type { BookCoverSize, BookCoverVariant } from "@/lib/cover-utils";

export interface ComingSoonBookCoverProps {
  variant: BookCoverVariant;
  size?: BookCoverSize;
  authorName?: string;
  className?: string;
}

const SIZE_TOKENS: Record<
  BookCoverSize,
  {
    bandPad: string;
    bodyPad: string;
    metaText: string;
    titleText: string;
    subtitleText: string;
    colophonText: string;
    authorText: string;
    artHeight: string;
    frameInset: string;
    showSubtitle: boolean;
  }
> = {
  mini: {
    bandPad: "px-2 py-1.5 pl-3",
    bodyPad: "px-2 py-2 pl-3",
    metaText: "text-[6.5px] tracking-[0.12em]",
    titleText: "text-[11px] leading-[1.15]",
    subtitleText: "text-[8px]",
    colophonText: "text-[6px] tracking-[0.12em]",
    authorText: "text-[6.5px] tracking-[0.12em]",
    artHeight: "h-9",
    frameInset: "inset-1.5",
    showSubtitle: false,
  },
  sm: {
    bandPad: "px-3 py-2 pl-4",
    bodyPad: "px-3 py-2.5 pl-4",
    metaText: "text-[8px] tracking-[0.13em]",
    titleText: "text-[15px] leading-[1.14]",
    subtitleText: "text-[10px]",
    colophonText: "text-[7px] tracking-[0.13em]",
    authorText: "text-[8px] tracking-[0.13em]",
    artHeight: "h-12",
    frameInset: "inset-2",
    showSubtitle: false,
  },
  md: {
    bandPad: "px-3.5 py-2.5 pl-5",
    bodyPad: "px-4 py-3.5 pl-5",
    metaText: "text-[8.5px] tracking-[0.14em]",
    titleText: "text-[19px] leading-[1.12]",
    subtitleText: "text-[11px]",
    colophonText: "text-[7.5px] tracking-[0.14em]",
    authorText: "text-[8.5px] tracking-[0.14em]",
    artHeight: "h-16",
    frameInset: "inset-2.5",
    showSubtitle: true,
  },
  lg: {
    bandPad: "px-4 py-3 pl-5",
    bodyPad: "px-5 py-4 pl-6",
    metaText: "text-[9px] tracking-[0.14em]",
    titleText: "text-[22px] leading-[1.1]",
    subtitleText: "text-xs",
    colophonText: "text-[8px] tracking-[0.14em]",
    authorText: "text-[9px] tracking-[0.15em]",
    artHeight: "h-20",
    frameInset: "inset-3",
    showSubtitle: true,
  },
};

function SpineCrease() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-y-0 left-0 w-[11px] z-30"
      style={{
        background:
          "linear-gradient(90deg, rgba(16,12,8,0.32) 0%, rgba(16,12,8,0.10) 38%, rgba(255,255,255,0.22) 56%, rgba(16,12,8,0.16) 76%, transparent 100%)",
      }}
    />
  );
}

function PaperTexture() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-20 cover-paper-grain"
    />
  );
}

/**
 * 4 Sampul Buku Cetak 100% Solid Opaque — tanpa kotak/label COMING SOON,
 * dengan garis lipatan jilid (spine crease), kolofon bersih, dan kontras kuat.
 */
export function ComingSoonBookCover({
  variant,
  size = "md",
  authorName = "Ahmad Farel",
  className = "",
}: ComingSoonBookCoverProps) {
  const uid = useId().replace(/:/g, "");
  const cerpenClipId = `cerpen-horizon-${uid}`;
  const s = SIZE_TOKENS[size];
  const authorUpper = authorName.toUpperCase();

  if (variant === "cerpen") {
    return (
      <div className={`book-artifact-wrap ${className}`}>
        <div
          style={{ backgroundColor: "#F3EAE0", isolation: "isolate" }}
          className="book-artifact-obj relative aspect-[2/3] w-full rounded-[3px] overflow-hidden border border-[#1E1A16]/20 select-none flex flex-col opacity-100"
        >
          <SpineCrease />
          <PaperTexture />

          {/* Pita Atas Terracotta Solid (#A45F4B) */}
          <div
            style={{ backgroundColor: "#A45F4B" }}
            className={`relative z-10 text-[#FCFAF5] flex items-center justify-between ${s.bandPad}`}
          >
            <span
              className={`font-sans font-medium uppercase tabular-nums ${s.metaText}`}
            >
              CERPEN · NO. 01
            </span>
          </div>

          {/* Bidang Tengah Kertas Krem Solid */}
          <div
            style={{ backgroundColor: "#F3EAE0" }}
            className={`relative z-10 flex-1 text-[#1D1B18] flex flex-col justify-between border-y border-[#1E1A16]/15 ${s.bodyPad}`}
          >
            <div className="space-y-1">
              <h3 className={`font-serif font-semibold ${s.titleText}`}>
                Edisi Perdana
              </h3>
              {s.showSubtitle && (
                <p
                  className={`font-serif italic text-[#5E544A] leading-snug ${s.subtitleText}`}
                >
                  Kisah singkat satu duduk
                </p>
              )}
            </div>

            {/* Artwork Risograph Flat */}
            <div
              className={`w-full flex items-center justify-center ${s.artHeight}`}
            >
              <svg
                viewBox="0 0 120 72"
                preserveAspectRatio="xMidYMid meet"
                fill="none"
                aria-hidden="true"
                className="w-full h-full"
              >
                <clipPath id={cerpenClipId}>
                  <rect x="0" y="0" width="120" height="44" />
                </clipPath>
                <g clipPath={`url(#${cerpenClipId})`}>
                  <circle
                    cx="60"
                    cy="44"
                    r="23"
                    fill="#A45F4B"
                    className="transition-transform duration-500 ease-out group-hover:-translate-y-2"
                  />
                </g>
                <path
                  d="M8 58C30 42 54 44 76 52C92 58 104 54 114 48V66H8V58Z"
                  fill="#C49A5C"
                />
                <line
                  x1="8"
                  y1="44"
                  x2="112"
                  y2="44"
                  stroke="#1D1B18"
                  strokeWidth="1.4"
                />
                <line
                  x1="28"
                  y1="52"
                  x2="92"
                  y2="52"
                  stroke="#1D1B18"
                  strokeWidth="0.7"
                  strokeOpacity="0.45"
                />
              </svg>
            </div>

            {/* Kolofon Bersih (tanpa COMING SOON) */}
            <div className="pt-1 border-t border-[#1D1B18]/18">
              <span
                className={`block font-sans font-medium uppercase text-[#5E544A] truncate ${s.colophonText}`}
              >
                EDISI PERKENALAN
              </span>
            </div>
          </div>

          {/* Pita Bawah Terracotta Solid (#A45F4B) */}
          <div
            style={{ backgroundColor: "#A45F4B" }}
            className={`relative z-10 text-[#FCFAF5] ${s.bandPad}`}
          >
            <span
              className={`font-sans font-medium uppercase block truncate ${s.authorText}`}
            >
              {authorUpper}
            </span>
          </div>
        </div>
      </div>
    );
  }

  if (variant === "novel") {
    const ease = [0.22, 1, 0.36, 1] as const;

    return (
      <div className={`book-artifact-wrap ${className}`}>
        <div
          style={{
            background: "linear-gradient(160deg, #2E504D 0%, #294744 55%, #1F3735 100%)",
            isolation: "isolate",
          }}
          className="book-artifact-obj relative aspect-[2/3] w-full rounded-[3px] overflow-hidden border border-black/25 select-none flex flex-col opacity-100"
        >
          <SpineCrease />
          <PaperTexture />

          {/* Bingkai Garis Ganda Tipis */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute ${s.frameInset} z-10 border border-[#E7DEC8]/55 transition-colors duration-300 group-hover:border-[#E7DEC8]/85`}
          />
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute ${s.frameInset} m-[3px] z-10 border border-[#E7DEC8]/25`}
          />

          <div
            className={`relative z-10 flex-1 flex flex-col justify-between text-[#F5F0E6] text-center ${
              size === "mini"
                ? "px-3 py-3 pl-3.5"
                : size === "sm"
                  ? "px-4 py-4 pl-5"
                  : "px-6 py-6 pl-7"
            }`}
          >
            <div className="space-y-1">
              <p
                className={`font-sans font-medium uppercase text-[#E7DEC8]/85 ${s.metaText}`}
              >
                NOVEL
              </p>
              <h3 className={`font-serif italic font-medium ${s.titleText}`}>
                Bab Pembuka
              </h3>
            </div>

            <div
              className={`w-full flex items-center justify-center ${s.artHeight}`}
            >
              <svg
                viewBox="0 0 110 74"
                preserveAspectRatio="xMidYMid meet"
                fill="none"
                aria-hidden="true"
                className="w-full h-full text-[#E7DEC8] transition-transform duration-500 ease-out group-hover:scale-[1.06]"
              >
                <motion.path
                  d="M22 66V38C22 19.2 36.8 6 55 6C73.2 6 88 19.2 88 38V66"
                  stroke="currentColor"
                  strokeWidth="1.2"
                  strokeOpacity="0.88"
                  initial={{ pathLength: size === "mini" ? 1 : 0 }}
                  whileInView={{ pathLength: 1 }}
                  viewport={{ once: true, amount: "some" }}
                  transition={{ duration: 0.85, ease }}
                />
                <motion.path
                  d="M31 66V40C31 25.5 41.7 15 55 15C68.3 15 79 25.5 79 40V66"
                  stroke="currentColor"
                  strokeWidth="0.95"
                  strokeOpacity="0.62"
                  initial={{ pathLength: size === "mini" ? 1 : 0 }}
                  whileInView={{ pathLength: 1 }}
                  viewport={{ once: true, amount: "some" }}
                  transition={{ duration: 0.85, delay: 0.14, ease }}
                />
                <motion.path
                  d="M40 66V42C40 31.8 46.7 24 55 24C63.3 24 70 31.8 70 42V66"
                  stroke="currentColor"
                  strokeWidth="0.85"
                  strokeOpacity="0.42"
                  initial={{ pathLength: size === "mini" ? 1 : 0 }}
                  whileInView={{ pathLength: 1 }}
                  viewport={{ once: true, amount: "some" }}
                  transition={{ duration: 0.85, delay: 0.28, ease }}
                />
                <path
                  d="M16 66C32 61 46 62 55 67C64 62 78 61 94 66"
                  stroke="currentColor"
                  strokeWidth="1.15"
                />
                <line
                  x1="55"
                  y1="26"
                  x2="55"
                  y2="66"
                  stroke="currentColor"
                  strokeWidth="0.8"
                  strokeOpacity="0.5"
                />
              </svg>
            </div>

            <div className="space-y-1 flex flex-col items-center">
              <span
                className={`font-sans font-medium uppercase text-[#E7DEC8]/75 block truncate max-w-full ${s.colophonText}`}
              >
                EDISI PERKENALAN
              </span>
              <span
                className={`font-sans font-medium uppercase text-[#F5F0E6] block truncate max-w-full ${s.authorText}`}
              >
                {authorUpper}
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (variant === "puisi") {
    return (
      <div className={`book-artifact-wrap ${className}`}>
        <div
          style={{
            background: "linear-gradient(160deg, #E8D9BC 0%, #DDD0B2 100%)",
            isolation: "isolate",
          }}
          className="book-artifact-obj relative aspect-[2/3] w-full rounded-[3px] overflow-hidden border border-[#856530]/65 select-none flex flex-col opacity-100"
        >
          <SpineCrease />
          <PaperTexture />

          {/* Bingkai dalam ochre tipis agar kontras tajam terhadap latar ivory */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute ${s.frameInset} z-10 border border-[#856530]/40`}
          />

          {/* Aksen strip kanan tipis khas Japanese Bunkobon */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 bottom-0 right-0 w-[6px] bg-[#856530] z-10"
          />

          <div
            className={`relative z-10 flex-1 flex flex-col justify-between text-[#2A2318] ${
              size === "mini"
                ? "px-2.5 py-2.5 pl-3.5 pr-3.5"
                : size === "sm"
                  ? "px-3.5 py-3.5 pl-4.5 pr-5"
                  : "px-5 py-5 pl-6 pr-6"
            }`}
          >
            <div className="space-y-1">
              <p
                className={`font-sans font-medium uppercase text-[#856530] ${s.metaText}`}
              >
                PUISI
              </p>
              <h3 className={`font-serif font-semibold ${s.titleText}`}>
                Catatan Larik
              </h3>
              {s.showSubtitle && (
                <p
                  className={`font-serif italic text-[#4D4130] leading-snug ${s.subtitleText}`}
                >
                  Jeda &amp; bunyi antar bait
                </p>
              )}
            </div>

            <div
              className={`w-full flex justify-end items-center ${s.artHeight}`}
            >
              <svg
                viewBox="0 0 110 80"
                preserveAspectRatio="xMidYMid meet"
                fill="none"
                aria-hidden="true"
                className="w-[72%] h-full text-[#2A2318]"
              >
                <g className="poetry-branch-sway">
                  <path
                    d="M92 74C78 58 66 40 54 10"
                    stroke="currentColor"
                    strokeWidth="1.25"
                    strokeLinecap="round"
                  />
                  <path
                    d="M68 42C55 37 44 40 36 47C47 49 58 48 68 42Z"
                    stroke="currentColor"
                    strokeWidth="1.1"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M61 27C71 21 82 21 90 26C81 31 71 31 61 27Z"
                    stroke="currentColor"
                    strokeWidth="1.1"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M78 56C88 51 96 52 103 57C95 61 86 61 78 56Z"
                    stroke="currentColor"
                    strokeWidth="1.1"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M54 10C48 16 47 22 49 27"
                    stroke="currentColor"
                    strokeWidth="1"
                    strokeLinecap="round"
                  />
                </g>
              </svg>
            </div>

            <div className="space-y-1">
              <div className="inline-block border-t border-[#856530]/65 pt-1">
                <span
                  className={`font-sans font-medium uppercase text-[#4D4130] block ${s.colophonText}`}
                >
                  EDISI PERKENALAN
                </span>
              </div>
              <span
                className={`font-sans font-medium uppercase text-[#2A2318] block truncate ${s.authorText}`}
              >
                {authorUpper}
              </span>
            </div>
          </div>

          <div className="relative z-10 h-2 bg-[#856530]" />
        </div>
      </div>
    );
  }

  /* Variant: BUKU — Classic Ink Clothbound */
  return (
    <div className={`book-artifact-wrap ${className}`}>
      <div
        style={{
          background: "linear-gradient(160deg, #35455C 0%, #2E3C50 60%, #232E3E 100%)",
          isolation: "isolate",
        }}
        className="book-artifact-obj relative aspect-[2/3] w-full rounded-[3px] overflow-hidden border border-black/25 select-none flex flex-col opacity-100"
      >
        <SpineCrease />
        <PaperTexture />

        <div
          aria-hidden="true"
          className={`pointer-events-none absolute ${s.frameInset} z-10 border border-[#C19B62]/65 transition-colors duration-300 group-hover:border-[#D9B67D]`}
        />
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute ${s.frameInset} m-[3px] z-10 border border-[#C19B62]/30 transition-colors duration-300 group-hover:border-[#C19B62]/60`}
        />

        <div
          className={`relative z-10 flex-1 flex flex-col justify-between text-[#F2EADF] text-center ${
            size === "mini"
              ? "px-3 py-3 pl-3.5"
              : size === "sm"
                ? "px-4 py-4 pl-5"
                : "px-6 py-6 pl-7"
          }`}
        >
          <div className="space-y-1">
            <p
              className={`font-sans font-medium uppercase text-[#C19B62] ${s.metaText}`}
            >
              BUKU
            </p>
            <h3 className={`font-serif font-semibold ${s.titleText}`}>
              Rangkuman Utuh
            </h3>
          </div>

          <div
            className={`w-full flex items-center justify-center ${s.artHeight}`}
          >
            <svg
              viewBox="0 0 110 68"
              preserveAspectRatio="xMidYMid meet"
              fill="none"
              aria-hidden="true"
              className="w-full h-full text-[#C19B62]"
            >
              <line
                x1="12"
                y1="34"
                x2="34"
                y2="34"
                stroke="currentColor"
                strokeWidth="1"
              />
              <line
                x1="76"
                y1="34"
                x2="98"
                y2="34"
                stroke="currentColor"
                strokeWidth="1"
              />
              <g
                style={{ transformOrigin: "55px 34px" }}
                className="transition-transform duration-500 ease-out group-hover:rotate-12 group-hover:scale-105"
              >
                <polygon
                  points="55,10 75,34 55,58 35,34"
                  stroke="currentColor"
                  strokeWidth="1.2"
                />
                <polygon
                  points="55,18 67,34 55,50 43,34"
                  stroke="currentColor"
                  strokeWidth="0.85"
                  strokeOpacity="0.65"
                />
                <circle cx="55" cy="34" r="3" fill="currentColor" />
              </g>
            </svg>
          </div>

          <div className="space-y-1 flex flex-col items-center">
            <span
              className={`font-sans font-medium uppercase text-[#F2EADF]/75 block truncate max-w-full ${s.colophonText}`}
            >
              EDISI PERKENALAN
            </span>
            <span
              className={`font-sans font-medium uppercase text-[#C19B62] block truncate max-w-full ${s.authorText}`}
            >
              {authorUpper}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
