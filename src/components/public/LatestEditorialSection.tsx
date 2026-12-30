"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import type { WorkWithRelations } from "@/types/database";
import { BookCard } from "@/components/public/BookCard";
import { DrawingRule } from "@/components/public/DrawingRule";
import { estimateReadingMinutes, formatIndonesianDate } from "@/lib/slug";
import { formatTwoDigit, getGenreColor } from "@/lib/genre-palette";

export function FeaturedEditorialBand({
  works,
  authorName,
}: {
  works: WorkWithRelations[];
  authorName: string;
}) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [canHover, setCanHover] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(hover: hover) and (pointer: fine)");
    const update = () => setCanHover(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  if (works.length === 0) return null;

  return (
    <section className="relative z-[2] py-14 sm:py-18 lg:py-22 bg-[var(--bg-paper)] border-t border-border-warm">
      <div className="site-container space-y-10">
        <div>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6">
            <div className="space-y-2">
              <p className="editorial-meta text-terracotta">Pilihan Redaksi</p>
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-ink tracking-[-0.015em]">
                Karya <span className="italic font-normal">Unggulan</span>
              </h2>
            </div>

            <Link
              href="/katalog"
              className="ink-underline self-start sm:self-auto editorial-meta text-ink-soft hover:text-terracotta transition-colors py-1"
            >
              Lihat Semua Katalog
            </Link>
          </div>
          <DrawingRule />
        </div>

        <div
          onMouseLeave={() => setHoveredId(null)}
          className="grid grid-cols-2 md:grid-cols-3 gap-x-4 gap-y-8 sm:gap-x-6 lg:gap-x-8"
        >
          {works.slice(0, 6).map((work, idx) => {
            const isSpotlight = canHover && hoveredId === work.id;
            const isDimmed =
              canHover && hoveredId !== null && hoveredId !== work.id;

            return (
              <motion.div
                key={work.id}
                onMouseEnter={() => {
                  if (canHover) setHoveredId(work.id);
                }}
                initial={{ y: 14 }}
                whileInView={{ y: 0 }}
                viewport={{ once: true, amount: "some" }}
                transition={{
                  duration: 0.48,
                  delay: (idx % 3) * 0.08,
                  ease: [0.22, 1, 0.36, 1],
                }}
              >
                <motion.div
                  animate={
                    canHover
                      ? {
                          y: isSpotlight ? -10 : 0,
                          scale: isSpotlight ? 1.03 : isDimmed ? 0.97 : 1,
                          opacity: isDimmed ? 0.72 : 1,
                        }
                      : undefined
                  }
                  transition={{
                    duration: 0.36,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                >
                  <BookCard
                    work={work}
                    authorName={authorName}
                    enableMorph={false}
                  />
                </motion.div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function LatestEditorialSection({
  works,
  authorName,
}: {
  works: WorkWithRelations[];
  authorName: string;
}) {
  const publishedRows = works.slice(0, 6);

  return (
    <section className="relative z-[2] py-14 sm:py-18 lg:py-20 bg-[var(--bg-paper)] border-t border-border-warm overflow-x-clip">
      <div className="site-container space-y-8 sm:space-y-10">
        {/* Header Section */}
        <div>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5">
            <div className="space-y-1.5">
              <p className="editorial-meta text-terracotta">
                Baru Terbit · Karya Terbaru
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-ink tracking-[-0.015em]">
                Karya <span className="italic font-normal">Terbaru</span>
              </h2>
            </div>

            <Link
              href="/katalog"
              className="ink-underline self-start sm:self-auto inline-flex items-center gap-2 editorial-meta text-ink-soft hover:text-terracotta transition-colors py-1"
            >
              <span>Buka Katalog Lengkap</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <DrawingRule />
        </div>

        {publishedRows.length > 0 ? (
          /* Daftar Baris Editorial Bersih — judul, jenis/kategori, estimasi baca, tanggal, cuplikan 2 baris */
          <div className="divide-y divide-[var(--border-hairline)] border-b border-[var(--border-hairline)]">
            {publishedRows.map((work, idx) => {
              const genreColor = getGenreColor(work.category?.slug, idx);
              const minutes =
                work.reading_minutes ??
                (work.content_html.trim().length > 0
                  ? estimateReadingMinutes(work.content_html)
                  : null);
              const dateLabel = formatIndonesianDate(
                work.published_at ?? work.created_at
              );

              return (
                <motion.article
                  key={work.id}
                  initial={{ y: 12 }}
                  whileInView={{ y: 0 }}
                  viewport={{ once: true, amount: "some" }}
                  transition={{
                    duration: 0.44,
                    delay: (idx % 4) * 0.05,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                >
                  <Link
                    href={`/karya/${work.slug}`}
                    className="group relative block py-6 sm:py-7 px-3 sm:px-4 -mx-3 sm:-mx-4 rounded-[4px] hover:bg-[var(--surface-hover)] focus-visible:outline-none focus-visible:bg-[var(--surface-hover)] transition-colors"
                  >
                    <div className="grid grid-cols-1 md:grid-cols-[42px_minmax(0,1fr)_auto] items-start gap-2.5 md:gap-6">
                      {/* Nomor Urut Tabular */}
                      <span
                        style={{ color: genreColor }}
                        className="hidden md:inline-block pt-1.5 editorial-meta opacity-80 group-hover:opacity-100 transition-opacity"
                      >
                        {formatTwoDigit(idx + 1)}
                      </span>

                      {/* Judul, Metadata & Cuplikan Pembuka 2 Baris */}
                      <div className="min-w-0 space-y-2">
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-medium uppercase tracking-[0.11em] tabular-nums">
                          <span style={{ color: genreColor }}>
                            {work.category?.name ?? "Karya"}
                          </span>
                          <span aria-hidden="true" className="text-ink-muted/60">
                            ·
                          </span>
                          <span className="text-ink-muted">{dateLabel}</span>
                          {minutes && minutes > 0 && (
                            <>
                              <span
                                aria-hidden="true"
                                className="text-ink-muted/60"
                              >
                                ·
                              </span>
                              <span className="text-ink-muted">
                                {minutes} menit baca
                              </span>
                            </>
                          )}
                          {work.chapters_count && work.chapters_count > 0 ? (
                            <>
                              <span
                                aria-hidden="true"
                                className="text-ink-muted/60"
                              >
                                ·
                              </span>
                              <span className="text-ink-muted">
                                {work.chapters_count} bab
                              </span>
                            </>
                          ) : null}
                        </div>

                        <h3 className="font-serif text-2xl sm:text-[1.72rem] font-semibold text-ink group-hover:text-terracotta leading-[1.2] tracking-[-0.01em] transition-colors">
                          {work.title}
                        </h3>

                        {work.synopsis && (
                          <div className="max-w-[64ch]">
                            <p className="m-0 p-0 overflow-hidden [display:-webkit-box] [-webkit-box-orient:vertical] [-webkit-line-clamp:2] text-sm sm:text-[15px] text-ink-soft leading-[1.68]">
                              {work.synopsis}
                            </p>
                          </div>
                        )}
                      </div>

                      {/* Aksi Baca Ringkas */}
                      <div className="pt-1 md:pt-2 flex items-center gap-1.5 text-xs font-medium text-ink-muted group-hover:text-terracotta whitespace-nowrap transition-colors">
                        <span>Baca Karya</span>
                        <ArrowRight className="w-3.5 h-3.5 transition-transform duration-300 ease-out group-hover:translate-x-1" />
                      </div>
                    </div>
                  </Link>
                </motion.article>
              );
            })}
          </div>
        ) : (
          /* Empty State Tenang & Lugas — 100% Solid Paper Card, tanpa ikon/sampul dekoratif */
          <div className="rounded-[5px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-6 sm:p-8 space-y-3 shadow-[var(--shadow-card)]">
            <h3 className="font-serif text-2xl sm:text-[1.75rem] font-semibold text-ink leading-snug">
              Belum ada karya yang terbit.
            </h3>
            <p className="text-sm sm:text-base text-ink-soft leading-relaxed max-w-[58ch]">
              Karya cerpen, novel, puisi, dan buku oleh {authorName} akan muncul
              di sini setelah dipublikasikan.
            </p>
            <div className="pt-1 flex flex-wrap items-center gap-3 text-sm">
              <Link
                href="/tentang"
                className="ink-underline py-1 font-medium text-ink hover:text-terracotta transition-colors"
              >
                Tentang Penulis
              </Link>
              <span aria-hidden="true" className="text-ink-muted">
                ·
              </span>
              <Link
                href="/kontak"
                className="ink-underline py-1 font-medium text-ink hover:text-terracotta transition-colors"
              >
                Kirim Pesan
              </Link>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
