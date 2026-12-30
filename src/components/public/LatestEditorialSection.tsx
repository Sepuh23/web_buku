"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import type { WorkWithRelations } from "@/types/database";
import { BookCoverArtifact } from "@/components/public/BookCoverArtifact";
import { BookCard } from "@/components/public/BookCard";
import { TiltBookWrapper } from "@/components/public/TiltBookWrapper";
import { DrawingRule } from "@/components/public/DrawingRule";
import { estimateReadingMinutes, formatIndonesianDate } from "@/lib/slug";
import { getGenreColor } from "@/lib/genre-palette";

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
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [canHover, setCanHover] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(hover: hover) and (pointer: fine)");
    const update = () => setCanHover(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  const leadWork = works[0] ?? null;
  const shelfWorks = works.slice(1, 7);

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

        {leadWork ? (
          <div className="space-y-12 sm:space-y-14">
            {/* Featured Story */}
            <motion.article
              initial={{ y: 14 }}
              whileInView={{ y: 0 }}
              viewport={{ once: true, amount: "some" }}
              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center"
            >
              <div className="lg:col-span-5 max-w-[240px] sm:max-w-[290px] mx-auto lg:mx-0 w-full">
                <Link
                  href={`/karya/${leadWork.slug}`}
                  className="group block focus:outline-none"
                >
                  <TiltBookWrapper>
                    <BookCoverArtifact
                      title={leadWork.title}
                      authorName={authorName}
                      categoryName={leadWork.category?.name ?? "Karya"}
                      categorySlug={leadWork.category?.slug ?? "cerpen"}
                      editionLabel="TERBARU"
                      coverUrl={leadWork.cover_url}
                      isSample={leadWork.is_sample}
                      layoutId={`book-cover-${leadWork.slug}`}
                    />
                  </TiltBookWrapper>
                </Link>
              </div>

              <div className="lg:col-span-7 space-y-5">
                <div className="flex flex-wrap items-center gap-2.5 editorial-meta text-[11px]">
                  <span
                    style={{
                      color: getGenreColor(leadWork.category?.slug),
                    }}
                  >
                    {leadWork.category?.name ?? "Karya"}
                  </span>
                  <span aria-hidden="true" className="text-border-strong">
                    ·
                  </span>
                  <span className="text-ink-muted">
                    {formatIndonesianDate(
                      leadWork.published_at ?? leadWork.created_at
                    )}
                  </span>
                  {!leadWork.category?.supports_chapters &&
                    (leadWork.reading_minutes ??
                      (leadWork.content_html.trim().length > 0
                        ? estimateReadingMinutes(leadWork.content_html)
                        : null)) && (
                      <>
                        <span aria-hidden="true" className="text-border-strong">
                          ·
                        </span>
                        <span className="text-ink-muted">
                          {leadWork.reading_minutes ??
                            estimateReadingMinutes(leadWork.content_html)}{" "}
                          menit baca
                        </span>
                      </>
                    )}
                </div>

                <motion.h3
                  layoutId={`book-title-${leadWork.slug}`}
                  className="font-serif text-3xl sm:text-4xl lg:text-[2.6rem] font-semibold text-ink leading-[1.12] tracking-[-0.015em]"
                >
                  <Link
                    href={`/karya/${leadWork.slug}`}
                    className="hover:text-terracotta transition-colors"
                  >
                    {leadWork.title}
                  </Link>
                </motion.h3>

                {leadWork.synopsis && (
                  <p className="font-serif italic text-base sm:text-lg text-ink-soft leading-relaxed max-w-[54ch]">
                    “{leadWork.synopsis}”
                  </p>
                )}

                <div className="pt-2 flex flex-wrap items-center gap-4 sm:gap-6">
                  <Link
                    href={`/baca/${leadWork.slug}`}
                    style={{
                      backgroundColor: "var(--btn-bg)",
                      color: "var(--btn-text)",
                    }}
                    className="group w-full sm:w-auto min-h-[46px] inline-flex items-center justify-center gap-2.5 px-6 py-3 rounded-[4px] hover:opacity-90 active:scale-[0.97] text-sm font-medium tracking-[0.02em] transition-all"
                  >
                    <span>Mulai Membaca</span>
                    <ArrowRight className="w-4 h-4 transition-transform duration-300 ease-out group-hover:translate-x-1" />
                  </Link>

                  <Link
                    href={`/karya/${leadWork.slug}`}
                    className="ink-underline inline-flex py-1.5 font-serif italic text-sm sm:text-base text-ink-soft hover:text-terracotta transition-colors"
                  >
                    Lihat detail karya
                  </Link>
                </div>
              </div>
            </motion.article>

            {/* Rak Grid Responsif + Spotlight Hover */}
            {shelfWorks.length > 0 && (
              <div className="space-y-10">
                <DrawingRule />
                <div
                  onMouseLeave={() => setHoveredKey(null)}
                  className="grid grid-cols-2 md:grid-cols-3 gap-4 sm:gap-6 lg:gap-8"
                >
                  {shelfWorks.map((work, idx) => {
                    const isSpot = canHover && hoveredKey === work.id;
                    const isDim =
                      canHover && hoveredKey !== null && hoveredKey !== work.id;

                    return (
                      <motion.div
                        key={work.id}
                        onMouseEnter={() => {
                          if (canHover) setHoveredKey(work.id);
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
                                  y: isSpot ? -10 : 0,
                                  scale: isSpot ? 1.03 : isDim ? 0.97 : 1,
                                  opacity: isDim ? 0.72 : 1,
                                }
                              : undefined
                          }
                          transition={{
                            duration: 0.36,
                            ease: [0.22, 1, 0.36, 1],
                          }}
                        >
                          <BookCard work={work} authorName={authorName} />
                        </motion.div>
                      </motion.div>
                    );
                  })}
                </div>
              </div>
            )}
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
