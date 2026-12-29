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
    stampText: string;
    stampPad: string;
    authorText: string;
    artHeight: string;
    frameInset: string;
    showSubtitle: boolean;
  }
> = {
  mini: {
    bandPad: "px-2 py-1.5 pl-3",
    bodyPad: "px-2 py-2 pl-3",
    metaText: "text-[6.5px] tracking-[0.14em]",
    titleText: "text-[11px] leading-[1.15]",
    subtitleText: "text-[8px]",
    stampText: "text-[6px] tracking-[0.14em]",
    stampPad: "px-1 py-0.5",
    authorText: "text-[6.5px] tracking-[0.14em]",
    artHeight: "h-9",
    frameInset: "inset-1.5",
    showSubtitle: false,
  },
  sm: {
    bandPad: "px-3 py-2 pl-4",
    bodyPad: "px-3 py-2.5 pl-4",
    metaText: "text-[8px] tracking-[0.16em]",
    titleText: "text-[15px] leading-[1.14]",
    subtitleText: "text-[10px]",
    stampText: "text-[7px] tracking-[0.16em]",
    stampPad: "px-1.5 py-0.5",
    authorText: "text-[8px] tracking-[0.16em]",
    artHeight: "h-12",
    frameInset: "inset-2",
    showSubtitle: false,
  },
  md: {
    bandPad: "px-3.5 py-2.5 pl-5",
    bodyPad: "px-4 py-3.5 pl-5",
    metaText: "text-[8.5px] tracking-[0.16em]",
    titleText: "text-[19px] leading-[1.12]",
    subtitleText: "text-[11px]",
    stampText: "text-[7.5px] tracking-[0.16em]",
    stampPad: "px-2 py-0.5",
    authorText: "text-[8.5px] tracking-[0.17em]",
    artHeight: "h-16",
    frameInset: "inset-2.5",
    showSubtitle: true,
  },
  lg: {
    bandPad: "px-4 py-3 pl-5",
    bodyPad: "px-5 py-4 pl-6",
    metaText: "text-[9px] tracking-[0.16em]",
    titleText: "text-[22px] leading-[1.1]",
    subtitleText: "text-xs",
    stampText: "text-[8px] tracking-[0.16em]",
    stampPad: "px-2 py-0.5",
    authorText: "text-[9px] tracking-[0.18em]",
    artHeight: "h-20",
    frameInset: "inset-3",
    showSubtitle: true,
  },
};

function SpineCrease() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-y-0 left-0 w-[10px] z-30"
      style={{
        background:
          "linear-gradient(90deg, rgba(16,12,8,0.28) 0%, rgba(16,12,8,0.08) 38%, rgba(255,255,255,0.22) 56%, rgba(16,12,8,0.14) 74%, transparent 100%)",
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
 * 4 Sampul Buku Cetak "COMING SOON" dengan micro-SVG animasi editorial per genre.
 * 100% solid/opak. Fungsi murni resolveCoverVariant berada di src/lib/cover-utils.ts.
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
        <div className="book-artifact-obj relative aspect-[2/3] w-full rounded-[3px] overflow-hidden bg-[#F2EAE0] border border-[#1E1A16]/18 select-none flex flex-col">
          <SpineCrease />
          <PaperTexture />

          {/* Pita Atas Terakota */}
          <div
            className={`relative z-10 bg-[#A84A2F] text-[#FAF5EC] flex items-center justify-between ${s.bandPad}`}
          >
            <span className={`font-mono uppercase ${s.metaText}`}>
              CERPEN · NO. 01
            </span>
          </div>

          {/* Bidang Tengah Kertas Krem */}
          <div
            className={`relative z-10 flex-1 bg-[#F2EAE0] text-[#1E1A16] flex flex-col justify-between border-y border-[#1E1A16]/15 ${s.bodyPad}`}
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

            {/* Artwork Risograph Flat: Matahari naik-turun hangat di balik garis cakrawala saat hover */}
            <div className={`w-full flex items-center justify-center ${s.artHeight}`}>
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
                    fill="#A84A2F"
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
                  stroke="#1E1A16"
                  strokeWidth="1.4"
                />
                <line
                  x1="28"
                  y1="52"
                  x2="92"
                  y2="52"
                  stroke="#1E1A16"
                  strokeWidth="0.7"
                  strokeOpacity="0.45"
                />
              </svg>
            </div>

            {/* Cap COMING SOON */}
            <div className="flex items-center justify-between">
              <span
                className={`inline-block font-mono uppercase border border-[#1E1A16]/45 text-[#1E1A16] rounded-[1px] ${s.stampText} ${s.stampPad}`}
              >
                COMING SOON
              </span>
            </div>
          </div>

          {/* Pita Bawah Terakota */}
          <div
            className={`relative z-10 bg-[#A84A2F] text-[#FAF5EC] ${s.bandPad}`}
          >
            <span className={`font-mono uppercase block truncate ${s.authorText}`}>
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
        <div className="book-artifact-obj relative aspect-[2/3] w-full rounded-[3px] overflow-hidden bg-[#3B5552] border border-black/20 select-none flex flex-col">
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
            className={`relative z-10 flex-1 flex flex-col justify-between text-[#F5EFE4] text-center ${
              size === "mini"
                ? "px-3 py-3 pl-3.5"
                : size === "sm"
                  ? "px-4 py-4 pl-5"
                  : "px-6 py-6 pl-7"
            }`}
          >
            <div className="space-y-1">
              <p className={`font-mono uppercase text-[#E7DEC8]/85 ${s.metaText}`}>
                NOVEL
              </p>
              <h3 className={`font-serif italic font-medium ${s.titleText}`}>
                Bab Pembuka
              </h3>
            </div>

            {/* Artwork Line-Art Konsentris tergambar berurutan (pathLength) + berkembang halus saat hover */}
            <div className={`w-full flex items-center justify-center ${s.artHeight}`}>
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

            <div className="space-y-1.5 flex flex-col items-center">
              <span
                className={`inline-block font-mono uppercase border border-[#E7DEC8]/55 text-[#F5EFE4] rounded-[1px] ${s.stampText} ${s.stampPad}`}
              >
                COMING SOON
              </span>
              <span
                className={`font-mono uppercase text-[#E7DEC8]/85 block truncate max-w-full ${s.authorText}`}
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
        <div className="book-artifact-obj relative aspect-[2/3] w-full rounded-[3px] overflow-hidden bg-[#ECE2CF] border border-[#1E1A16]/18 select-none flex flex-col">
          <SpineCrease />
          <PaperTexture />

          {/* Aksen strip kanan tipis khas Japanese Bunkobon */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 bottom-0 right-0 w-[6px] bg-[#8B6A3A] z-10"
          />

          <div
            className={`relative z-10 flex-1 flex flex-col justify-between text-[#2E2721] ${
              size === "mini"
                ? "px-2.5 py-2.5 pl-3.5 pr-3.5"
                : size === "sm"
                  ? "px-3.5 py-3.5 pl-4.5 pr-5"
                  : "px-5 py-5 pl-6 pr-6"
            }`}
          >
            <div className="space-y-1">
              <p className={`font-mono uppercase text-[#8B6A3A] ${s.metaText}`}>
                PUISI
              </p>
              <h3 className={`font-serif font-semibold ${s.titleText}`}>
                Catatan Larik
              </h3>
              {s.showSubtitle && (
                <p
                  className={`font-serif italic text-[#5E544A] leading-snug ${s.subtitleText}`}
                >
                  Jeda &amp; bunyi antar bait
                </p>
              )}
            </div>

            {/* Artwork Tangkai Botani bergoyang sangat lembut tertiup angin */}
            <div className={`w-full flex justify-end items-center ${s.artHeight}`}>
              <svg
                viewBox="0 0 110 80"
                preserveAspectRatio="xMidYMid meet"
                fill="none"
                aria-hidden="true"
                className="w-[72%] h-full text-[#2E2721]"
              >
                <g className="poetry-branch-sway">
                  <path
                    d="M92 74C78 58 66 40 54 10"
                    stroke="currentColor"
                    strokeWidth="1.2"
                    strokeLinecap="round"
                  />
                  <path
                    d="M68 42C55 37 44 40 36 47C47 49 58 48 68 42Z"
                    stroke="currentColor"
                    strokeWidth="1.05"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M61 27C71 21 82 21 90 26C81 31 71 31 61 27Z"
                    stroke="currentColor"
                    strokeWidth="1.05"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M78 56C88 51 96 52 103 57C95 61 86 61 78 56Z"
                    stroke="currentColor"
                    strokeWidth="1.05"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M54 10C48 16 47 22 49 27"
                    stroke="currentColor"
                    strokeWidth="0.95"
                    strokeLinecap="round"
                  />
                </g>
              </svg>
            </div>

            <div className="space-y-1.5">
              <div className="inline-block border-y border-[#8B6A3A]/70 py-0.5">
                <span
                  className={`font-mono uppercase text-[#2E2721] block ${s.stampText}`}
                >
                  COMING SOON
                </span>
              </div>
              <span
                className={`font-mono uppercase text-[#5E544A] block truncate ${s.authorText}`}
              >
                {authorUpper}
              </span>
            </div>
          </div>

          <div className="relative z-10 h-2 bg-[#8B6A3A]" />
        </div>
      </div>
    );
  }

  /* Variant: BUKU — Classic Ink Clothbound */
  return (
    <div className={`book-artifact-wrap ${className}`}>
      <div className="book-artifact-obj relative aspect-[2/3] w-full rounded-[3px] overflow-hidden bg-[#2E3C50] border border-black/25 select-none flex flex-col">
        <SpineCrease />
        <PaperTexture />

        {/* Bingkai Tipografi Ganda Emas Redup yang menegas saat hover */}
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
            <p className={`font-mono uppercase text-[#C19B62] ${s.metaText}`}>
              BUKU
            </p>
            <h3 className={`font-serif font-semibold ${s.titleText}`}>
              Rangkuman Utuh
            </h3>
          </div>

          {/* Ornamen Ex-Libris Belah Ketupat berputar pelan / mengembang halus saat hover */}
          <div className={`w-full flex items-center justify-center ${s.artHeight}`}>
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

          <div className="space-y-1.5 flex flex-col items-center">
            <span
              className={`inline-block font-mono uppercase border border-[#C19B62]/70 text-[#F2EADF] rounded-[1px] ${s.stampText} ${s.stampPad}`}
            >
              COMING SOON
            </span>
            <span
              className={`font-mono uppercase text-[#C19B62] block truncate max-w-full ${s.authorText}`}
            >
              {authorUpper}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
