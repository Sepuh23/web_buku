"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import type { WorkWithRelations } from "@/types/database";
import { estimateReadingMinutes } from "@/lib/slug";
import { BookCoverArtifact } from "@/components/public/BookCoverArtifact";
import { TiltBookWrapper } from "@/components/public/TiltBookWrapper";
import { getGenreColor } from "@/lib/genre-palette";

export function BookCard({
  work,
  authorName = "Ahmad Farel",
  enableMorph = true,
}: {
  work: WorkWithRelations;
  authorName?: string;
  enableMorph?: boolean;
}) {
  const readingMinutes = !work.category?.supports_chapters
    ? work.reading_minutes ??
      (work.content_html.trim().length > 0
        ? estimateReadingMinutes(work.content_html)
        : null)
    : null;
  const year = new Date(work.published_at ?? work.created_at).getFullYear();
  const genreColor = getGenreColor(work.category?.slug);

  return (
    <Link
      href={`/karya/${work.slug}`}
      className="group block focus:outline-none"
    >
      <motion.article
        whileHover={{ y: -2 }}
        whileTap={{ scale: 0.985 }}
        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
        className="space-y-4"
      >
        {/* Sampul buku cetak murni + 3D Tilt + layoutId morphing */}
        <TiltBookWrapper>
          <BookCoverArtifact
            title={work.title}
            authorName={authorName}
            categoryName={work.category?.name ?? "Karya"}
            categorySlug={work.category?.slug ?? "cerpen"}
            coverUrl={work.cover_url}
            isSample={work.is_sample}
            layoutId={enableMorph ? `book-cover-${work.slug}` : undefined}
          />
        </TiltBookWrapper>

        {/* Tipografi katalog bersih di bawah sampul */}
        <div className="space-y-1.5 pt-0.5">
          <div className="flex flex-wrap items-center gap-2 editorial-meta text-[10px]">
            <span style={{ color: genreColor }}>
              {work.category?.name ?? "Karya"}
            </span>
            <span aria-hidden="true" className="text-border-strong">
              ·
            </span>
            <span className="text-ink-muted">
              {readingMinutes
                ? `${readingMinutes} mnt baca`
                : work.story_status === "ongoing"
                  ? "Bersambung"
                  : `${year}`}
            </span>
          </div>

          <motion.h3
            layoutId={enableMorph ? `book-title-${work.slug}` : undefined}
            className="font-serif text-lg sm:text-xl font-semibold text-ink group-hover:text-terracotta transition-colors leading-snug line-clamp-2"
          >
            {work.title}
          </motion.h3>

          {work.synopsis && (
            <p className="text-xs sm:text-sm text-ink-soft leading-relaxed line-clamp-2">
              {work.synopsis}
            </p>
          )}
        </div>
      </motion.article>
    </Link>
  );
}
