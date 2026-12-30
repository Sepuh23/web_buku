"use client";

import { motion } from "framer-motion";
import { getGenreColor } from "@/lib/genre-palette";

export interface BookCoverArtifactProps {
  title: string;
  subtitle?: string;
  authorName?: string;
  categoryName?: string;
  categorySlug?: string | null;
  editionLabel?: string;
  coverUrl?: string | null;
  isSample?: boolean;
  compact?: boolean;
  priority?: boolean;
  layoutId?: string;
  className?: string;
}

/**
 * Sampul buku cetak solid 100% opak untuk karya asli dari database.
 * Mendukung layoutId opsional untuk animasi morphing Katalog → Detail Karya.
 */
export function BookCoverArtifact({
  title,
  subtitle,
  authorName = "Ahmad Farel",
  categoryName = "Cerpen",
  categorySlug = "cerpen",
  editionLabel,
  coverUrl,
  isSample = false,
  compact = false,
  priority = false,
  layoutId,
  className = "",
}: BookCoverArtifactProps) {
  const genreColor = getGenreColor(categorySlug);

  return (
    <motion.div
      layoutId={layoutId}
      transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
      className={`book-artifact-wrap relative ${className}`}
    >
      <div className="book-artifact-obj relative aspect-[2/3] w-full rounded-[3px] overflow-hidden border border-black/18 bg-[#F2EAE0] select-none">
        {/* Lipatan punggung buku (spine crease) ~10px di sisi kiri */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-[10px] z-30"
          style={{
            background:
              "linear-gradient(90deg, rgba(16,12,8,0.28) 0%, rgba(16,12,8,0.08) 38%, rgba(255,255,255,0.22) 56%, rgba(16,12,8,0.14) 74%, transparent 100%)",
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 cover-paper-grain"
        />

        {coverUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={
              !priority &&
              coverUrl.startsWith("/api/uploads/") &&
              coverUrl.endsWith(".webp") &&
              !coverUrl.includes("/thumb-")
                ? coverUrl.replace("/api/uploads/", "/api/uploads/thumb-")
                : coverUrl
            }
            alt={`Sampul ${title}`}
            width={400}
            height={600}
            loading={priority ? "eager" : "lazy"}
            decoding={priority ? "sync" : "async"}
            fetchPriority={priority ? "high" : "auto"}
            onError={(e) => {
              // Fallback aman ke gambar full-res bila thumbnail lama belum tersedia
              const img = e.currentTarget;
              if (coverUrl && img.src !== coverUrl && img.dataset.fb !== "1") {
                img.dataset.fb = "1";
                img.src = coverUrl;
              }
            }}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex flex-col">
            <div
              style={{ backgroundColor: genreColor }}
              className={`relative z-10 flex items-center justify-between text-[#FAF6EE] ${
                compact ? "px-2.5 py-2 pl-3.5" : "px-4 py-3 pl-5"
              }`}
            >
              <span
                className={`font-mono uppercase tracking-[0.16em] truncate ${
                  compact ? "text-[7px]" : "text-[9px]"
                }`}
              >
                {categoryName}
              </span>
              {editionLabel && (
                <span
                  className={`font-mono uppercase tracking-[0.12em] opacity-85 shrink-0 ${
                    compact ? "text-[7px]" : "text-[9px]"
                  }`}
                >
                  {editionLabel}
                </span>
              )}
            </div>

            <div
              className={`relative z-10 flex-1 bg-[#F2EAE0] text-[#1E1A16] flex flex-col justify-between border-y border-black/12 ${
                compact ? "px-3 py-2.5 pl-4" : "px-5 py-5 pl-6"
              }`}
            >
              <div className="h-px w-6 bg-[#1E1A16]/25" />

              <div className="my-auto py-1 space-y-1.5">
                <h3
                  className={`font-serif font-semibold leading-[1.14] tracking-[-0.01em] line-clamp-4 ${
                    compact ? "text-xs" : "text-lg sm:text-[1.25rem]"
                  }`}
                >
                  {title}
                </h3>
                {subtitle && !compact && (
                  <p className="font-serif italic text-xs text-[#5E544A] line-clamp-2 leading-snug">
                    {subtitle}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between">
                <span className="h-px w-4 bg-[#1E1A16]/25" />
                <span
                  style={{ color: genreColor }}
                  className="font-mono text-[8px] tracking-[0.18em] uppercase"
                >
                  SC
                </span>
              </div>
            </div>

            <div
              style={{ backgroundColor: genreColor }}
              className={`relative z-10 text-[#FAF6EE] ${
                compact ? "px-2.5 py-2 pl-3.5" : "px-4 py-3 pl-5"
              }`}
            >
              <span
                className={`font-mono uppercase tracking-[0.18em] block truncate ${
                  compact ? "text-[7px]" : "text-[9px]"
                }`}
              >
                {authorName}
              </span>
            </div>
          </div>
        )}

        {isSample && (
          <span className="absolute top-2 right-2 z-30 px-1.5 py-0.5 rounded-[2px] bg-[#FAF6EE] text-[#1E1A16] border border-black/15 font-mono text-[9px] uppercase tracking-[0.12em]">
            Contoh
          </span>
        )}
      </div>
    </motion.div>
  );
}
