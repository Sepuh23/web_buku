"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import type { WorkWithRelations } from "@/types/database";
import type { CoverVariant } from "@/lib/cover-utils";
import { BookCoverArtifact } from "@/components/public/BookCoverArtifact";
import { BookCard } from "@/components/public/BookCard";
import { ComingSoonBookCover } from "@/components/public/ComingSoonBookCover";
import { TiltBookWrapper } from "@/components/public/TiltBookWrapper";
import { DrawingRule } from "@/components/public/DrawingRule";
import { ExLibrisMark } from "@/components/public/ExLibrisMark";
import { estimateReadingMinutes, formatIndonesianDate } from "@/lib/slug";
import { formatTwoDigit, getGenreColor } from "@/lib/genre-palette";
import { triggerMicroHaptic } from "@/lib/haptics";

const UPCOMING_SHELF: Array<{
  variant: CoverVariant;
  label: string;
  href: string;
}> = [
  { variant: "cerpen", label: "Cerpen", href: "/katalog?kategori=cerpen" },
  { variant: "novel", label: "Novel", href: "/katalog?kategori=novel" },
  { variant: "puisi", label: "Puisi", href: "/katalog?kategori=puisi" },
];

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
    <section className="py-14 sm:py-18 lg:py-22 bg-band border-b border-border-warm">
      <div className="site-container space-y-10">
        <div>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6">
            <div className="space-y-2">
              <p className="editorial-meta text-terracotta">
                Pilihan Redaksi
              </p>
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
                    type: "spring",
                    stiffness: 230,
                    damping: 26,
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
  const shelfRef = useRef<HTMLDivElement | null>(null);
  const itemRefs = useRef<Array<HTMLDivElement | null>>([]);
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [canHover, setCanHover] = useState(false);
  const [activeMobileIdx, setActiveMobileIdx] = useState(0);
  const [hasSwipedShelf, setHasSwipedShelf] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(hover: hover) and (pointer: fine)");
    const update = () => setCanHover(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  // IntersectionObserver ringan untuk mendeteksi sampul di tengah rak geser mobile
  useEffect(() => {
    const root = shelfRef.current;
    if (!root || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.6) {
            const idxAttr = entry.target.getAttribute("data-shelf-index");
            const parsed = idxAttr ? Number(idxAttr) : NaN;
            if (!Number.isNaN(parsed)) {
              setActiveMobileIdx(parsed);
            }
          }
        }
      },
      { root, threshold: [0.6, 0.75] }
    );

    itemRefs.current.forEach((node) => {
      if (node) observer.observe(node);
    });

    return () => observer.disconnect();
  }, [works.length]);

  function scrollToShelfIndex(idx: number) {
    const node = itemRefs.current[idx];
    if (!node) return;
    triggerMicroHaptic(6);
    setActiveMobileIdx(idx);
    setHasSwipedShelf(true);
    node.scrollIntoView({
      behavior: "smooth",
      inline: "center",
      block: "nearest",
    });
  }

  const leadWork = works[0] ?? null;
  const shelfWorks = works.slice(1, 7);

  return (
    <section className="py-14 sm:py-18 lg:py-22 bg-band/60 border-t border-border-warm overflow-x-clip">
      <div className="site-container space-y-10 sm:space-y-12">
        {/* Header Section */}
        <div>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6">
            <div className="space-y-2">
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
                    className="group w-full sm:w-auto min-h-[46px] inline-flex items-center justify-center gap-2.5 px-6 py-3 rounded-[3px] bg-ink hover:bg-terracotta active:scale-[0.97] text-cream text-sm font-medium tracking-[0.03em] transition-all"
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
                                  y: isSpot ? -12 : 0,
                                  scale: isSpot ? 1.04 : isDim ? 0.97 : 1,
                                  opacity: isDim ? 0.72 : 1,
                                }
                              : undefined
                          }
                          transition={{
                            type: "spring",
                            stiffness: 220,
                            damping: 25,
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
          /* Empty State — Interactive Snap-Shelf Mobile + Fokus Tengah + Indikator 01/03 */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 lg:items-center">
            <motion.div
              initial={{ y: 12 }}
              whileInView={{ y: 0 }}
              viewport={{ once: true, amount: "some" }}
              transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
              className="lg:col-span-5 space-y-5"
            >
              <ExLibrisMark className="w-20 h-20 sm:w-24 sm:h-24" />

              <div className="space-y-2.5">
                <p className="editorial-meta text-ink-muted">
                  Catatan Percetakan · Rak Sedang Disiapkan
                </p>
                <h3 className="font-serif text-3xl sm:text-4xl font-semibold text-ink leading-[1.14]">
                  Halaman pertama sedang{" "}
                  <span className="italic font-normal">naik cetak.</span>
                </h3>
                <p className="text-sm sm:text-base text-ink-soft leading-[1.8] max-w-[46ch]">
                  Naskah-naskah perdana sedang dirapikan kata demi kata sebelum
                  diletakkan di rak ruang baca ini. Sembari menanti terbitan
                  pertama, Anda dapat mengenal penulis atau menitipkan pesan di
                  halaman korespondensi.
                </p>
              </div>

              <div className="pt-1 flex flex-wrap items-center gap-6">
                <Link
                  href="/tentang"
                  className="ink-underline inline-flex items-center min-h-[44px] py-1.5 font-serif italic text-base text-ink hover:text-terracotta transition-colors"
                >
                  Tentang Penulis
                </Link>
                <Link
                  href="/kontak"
                  className="ink-underline inline-flex items-center min-h-[44px] py-1.5 font-serif italic text-base text-ink-soft hover:text-terracotta transition-colors"
                >
                  Kirim Pesan di Kontak
                </Link>
              </div>
            </motion.div>

            {/* Kolom Kanan: Interactive Snap-Scroll Shelf di HP + Grid 3 Kolom Spotlight di Desktop */}
            <div className="lg:col-span-7 space-y-3">
              <div
                ref={shelfRef}
                onScroll={() => {
                  if (!hasSwipedShelf) setHasSwipedShelf(true);
                }}
                onMouseLeave={() => setHoveredKey(null)}
                className="flex gap-4 overflow-x-auto snap-x snap-mandatory -mx-5 px-[18vw] sm:px-6 pb-3 scrollbar-none lg:mx-0 lg:px-0 lg:pb-0 lg:grid lg:grid-cols-3 lg:gap-6 lg:overflow-visible"
              >
                {UPCOMING_SHELF.map((item, idx) => {
                  const isSpot = canHover && hoveredKey === item.variant;
                  const isDim =
                    canHover &&
                    hoveredKey !== null &&
                    hoveredKey !== item.variant;
                  const isMobileCentered = activeMobileIdx === idx;

                  return (
                    <motion.div
                      key={item.variant}
                      ref={(el) => {
                        itemRefs.current[idx] = el;
                      }}
                      data-shelf-index={idx}
                      onMouseEnter={() => {
                        if (canHover) setHoveredKey(item.variant);
                      }}
                      initial={{ y: -14, scale: 0.97 }}
                      whileInView={{ y: 0, scale: 1 }}
                      viewport={{ once: true, amount: "some" }}
                      transition={{
                        type: "spring",
                        stiffness: 220,
                        damping: 24,
                        delay: idx * 0.12,
                      }}
                      className={`w-[62vw] max-w-[225px] shrink-0 snap-center lg:w-auto lg:max-w-none transition-[transform,opacity] duration-300 lg:transition-none ${
                        isMobileCentered
                          ? "scale-100 opacity-100"
                          : "scale-[0.92] opacity-75 lg:scale-100 lg:opacity-100"
                      }`}
                    >
                      <motion.div
                        animate={
                          canHover
                            ? {
                                y: isSpot ? -12 : 0,
                                scale: isSpot ? 1.04 : isDim ? 0.97 : 1,
                                opacity: isDim ? 0.72 : 1,
                              }
                            : undefined
                        }
                        transition={{
                          type: "spring",
                          stiffness: 220,
                          damping: 24,
                        }}
                      >
                        <TiltBookWrapper>
                          <Link
                            href={item.href}
                            className="group block focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta rounded-[3px]"
                          >
                            <ComingSoonBookCover
                              variant={item.variant}
                              size="md"
                              authorName={authorName}
                            />
                          </Link>
                        </TiltBookWrapper>
                      </motion.div>
                    </motion.div>
                  );
                })}
              </div>

              {/* Indikator Posisi Rak Cetak Tipis (khusus HP/tablet < lg) */}
              <div className="lg:hidden flex items-center justify-between pt-1">
                <div className="flex items-center gap-3">
                  <span className="editorial-meta text-[11px] text-ink-soft">
                    {formatTwoDigit(activeMobileIdx + 1)} /{" "}
                    {formatTwoDigit(UPCOMING_SHELF.length)}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {UPCOMING_SHELF.map((item, idx) => {
                      const active = activeMobileIdx === idx;
                      return (
                        <button
                          key={item.variant}
                          type="button"
                          onClick={() => scrollToShelfIndex(idx)}
                          aria-label={`Lihat sampul ${item.label}`}
                          className="py-2 px-0.5 cursor-pointer"
                        >
                          <span
                            className={`block h-[2px] rounded-full transition-all duration-300 ${
                              active
                                ? "w-7 bg-terracotta"
                                : "w-2.5 bg-border-strong"
                            }`}
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>

                <span
                  className={`editorial-meta text-[10px] text-terracotta transition-opacity duration-500 ${
                    hasSwipedShelf ? "opacity-0" : "opacity-100"
                  }`}
                >
                  Geser rak →
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
