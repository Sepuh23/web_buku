"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useSpring,
} from "framer-motion";
import { ArrowRight } from "lucide-react";
import type { CategoryWithCount } from "@/lib/queries/public-queries";
import {
  formatTwoDigit,
  GENRE_MAP,
  getGenreColor,
} from "@/lib/genre-palette";
import { ComingSoonBookCover } from "@/components/public/ComingSoonBookCover";
import { resolveCoverVariant } from "@/lib/cover-utils";
import { DrawingRule } from "@/components/public/DrawingRule";

const FALLBACK_CATEGORIES: CategoryWithCount[] = [
  {
    id: "idx-cerpen",
    name: "Cerpen",
    slug: "cerpen",
    description: GENRE_MAP.cerpen.shortDesc,
    supports_chapters: false,
    sort_order: 1,
    created_at: "",
    published_count: 0,
  },
  {
    id: "idx-novel",
    name: "Novel",
    slug: "novel",
    description: GENRE_MAP.novel.shortDesc,
    supports_chapters: true,
    sort_order: 2,
    created_at: "",
    published_count: 0,
  },
  {
    id: "idx-puisi",
    name: "Puisi",
    slug: "puisi",
    description: GENRE_MAP.puisi.shortDesc,
    supports_chapters: false,
    sort_order: 3,
    created_at: "",
    published_count: 0,
  },
  {
    id: "idx-buku",
    name: "Buku",
    slug: "buku",
    description: GENRE_MAP.buku.shortDesc,
    supports_chapters: true,
    sort_order: 4,
    created_at: "",
    published_count: 0,
  },
];

export function CategoryIndex({
  categories,
  authorName,
  hideEmpty = false,
}: {
  categories: CategoryWithCount[];
  authorName: string;
  hideEmpty?: boolean;
}) {
  const listRef = useRef<HTMLDivElement | null>(null);
  const lastMouseXRef = useRef<number | null>(null);
  const [hoveredSlug, setHoveredSlug] = useState<string | null>(null);
  const [canHover, setCanHover] = useState(false);

  // Cursor-tracking floating cover preview (spring lag + rotasi dinamis dari delta horizontal)
  const previewX = useMotionValue(0);
  const previewY = useMotionValue(0);
  const previewRotate = useMotionValue(0);

  const smoothX = useSpring(previewX, { stiffness: 210, damping: 24 });
  const smoothY = useSpring(previewY, { stiffness: 210, damping: 24 });
  const smoothRotate = useSpring(previewRotate, { stiffness: 200, damping: 22 });

  useEffect(() => {
    const mq = window.matchMedia("(hover: hover) and (pointer: fine)");
    const update = () => setCanHover(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  const rawItems = categories.length > 0 ? categories : FALLBACK_CATEGORIES;
  const items = hideEmpty
    ? rawItems.filter((c) => c.published_count > 0)
    : rawItems;

  if (hideEmpty && items.length === 0) {
    return null;
  }

  function handleListMouseMove(e: React.MouseEvent<HTMLDivElement>) {
    if (!canHover || !listRef.current) return;
    const rect = listRef.current.getBoundingClientRect();
    // Batasi posisi horizontal di zona aman (tidak menutupi kolom 00 KARYA di kanan)
    const minX = Math.min(260, rect.width * 0.35);
    const maxX = Math.max(minX, rect.width - 250);
    const clampedX = Math.max(minX, Math.min(maxX, e.clientX - rect.left + 24));
    const relY = e.clientY - rect.top - 72;

    previewX.set(clampedX);
    previewY.set(relY);

    if (lastMouseXRef.current !== null) {
      const dx = e.clientX - lastMouseXRef.current;
      previewRotate.set(Math.max(-9, Math.min(9, dx * 0.45)));
    }
    lastMouseXRef.current = e.clientX;
  }

  function handleListMouseLeave() {
    setHoveredSlug(null);
    lastMouseXRef.current = null;
    previewRotate.set(0);
  }

  return (
    <section
      id="kategori-bacaan"
      className="relative z-[2] py-14 sm:py-18 lg:py-22 bg-[var(--bg-paper)] border-t border-border-warm scroll-mt-24 md:scroll-mt-20"
    >
      <div className="site-container">
        {/* Header Section — fail-open (tidak pernah sembunyi di opacity: 0) */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6">
          <div className="space-y-2">
            <motion.p
              initial={{ y: 8 }}
              whileInView={{ y: 0 }}
              viewport={{ once: true, amount: "some" }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              className="editorial-meta text-terracotta"
            >
              Indeks Rak · 01—{formatTwoDigit(items.length)}
            </motion.p>
            <div className="overflow-hidden pb-1.5">
              <motion.h2
                initial={{ y: 14 }}
                whileInView={{ y: 0 }}
                viewport={{ once: true, amount: "some" }}
                transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                className="font-serif text-3xl sm:text-4xl font-semibold text-ink tracking-[-0.015em] leading-[1.15]"
              >
                Kategori <span className="italic font-normal">Bacaan</span>
              </motion.h2>
            </div>
          </div>

          <motion.p
            initial={{ y: 8 }}
            whileInView={{ y: 0 }}
            viewport={{ once: true, amount: "some" }}
            transition={{ duration: 0.48, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
            className="text-xs sm:text-sm text-ink-soft leading-relaxed md:text-right md:max-w-[300px]"
          >
            Telusuri koleksi berdasarkan bentuk tulisan dan ritme membaca.
          </motion.p>
        </div>

        <DrawingRule />

        {/* Daftar Indeks Perpustakaan + Cursor-Tracking Preview (Desktop Only) */}
        <div
          ref={listRef}
          onMouseMove={handleListMouseMove}
          onMouseLeave={handleListMouseLeave}
          className="relative"
        >
          {items.map((cat, idx) => {
            const indexLabel = formatTwoDigit(idx + 1);
            const countLabel = formatTwoDigit(cat.published_count);
            const genreColor = getGenreColor(cat.slug, idx);
            const isHovered = canHover && hoveredSlug === cat.slug;
            const description =
              GENRE_MAP[cat.slug]?.shortDesc ||
              cat.description ||
              `Koleksi ${cat.name.toLowerCase()} pilihan.`;

            return (
              <motion.div
                key={cat.id}
                initial={{ y: 12 }}
                whileInView={{ y: 0 }}
                viewport={{ once: true, amount: "some" }}
                transition={{
                  duration: 0.45,
                  delay: idx * 0.06,
                  ease: [0.22, 1, 0.36, 1],
                }}
                onMouseEnter={() => {
                  if (canHover) setHoveredSlug(cat.slug);
                }}
                className="relative"
              >
                {/* Link dengan relative overflow-hidden agar sapuan & garis tepi terpotong persis di border-b */}
                <Link
                  href={`/katalog?kategori=${cat.slug}`}
                  className="group relative overflow-hidden block border-b border-border-warm active:bg-[var(--surface-hover)] focus:outline-none focus-visible:bg-[var(--surface-hover)]"
                >
                  {/* Sapuan latar halus kiri → kanan berhenti persis sejajar border-b */}
                  <motion.span
                    aria-hidden="true"
                    initial={false}
                    animate={{ scaleX: isHovered ? 1 : 0 }}
                    transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
                    style={{ transformOrigin: "left center" }}
                    className="pointer-events-none hidden md:block absolute inset-0 bg-[var(--surface-hover)]"
                  />

                  {/* Garis aksen vertikal genre: statis di mobile, meluncur scaleY 0->1 di desktop */}
                  <span
                    aria-hidden="true"
                    style={{ backgroundColor: genreColor }}
                    className="md:hidden absolute inset-y-3 left-0 w-[3px] opacity-85"
                  />
                  <motion.span
                    aria-hidden="true"
                    initial={false}
                    animate={{ scaleY: isHovered ? 1 : 0 }}
                    transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                    style={{
                      backgroundColor: genreColor,
                      transformOrigin: "top center",
                    }}
                    className="pointer-events-none hidden md:block absolute inset-y-0 left-0 w-[3px]"
                  />

                  {/* Layout Mobile (< md): 2 baris editorial bersih */}
                  <div className="relative z-10 md:hidden flex flex-col gap-1.5 py-5 pl-4 pr-1">
                    <div className="flex items-baseline justify-between gap-3">
                      <div className="flex items-baseline min-w-0">
                        <span className="font-sans font-medium tabular-nums text-xs text-ink-muted opacity-75 mr-2.5 shrink-0">
                          {indexLabel}
                        </span>
                        <h3 className="font-serif text-2xl font-semibold text-ink truncate">
                          {cat.name}
                        </h3>
                      </div>

                      <span className="inline-flex items-center gap-1.5 font-sans font-medium uppercase tabular-nums whitespace-nowrap text-[11px] tracking-[0.1em] text-ink-muted shrink-0">
                        <span>{countLabel} karya</span>
                        <ArrowRight className="w-3.5 h-3.5 text-terracotta" />
                      </span>
                    </div>

                    <p className="font-serif italic text-sm text-ink-soft leading-relaxed pl-[26px]">
                      {description}
                    </p>
                  </div>

                  {/* Layout Desktop (md+): CSS Grid tetap */}
                  <div className="relative z-10 hidden md:grid md:grid-cols-[44px_160px_1fr_auto] md:items-center md:gap-6 py-6 pl-5 pr-2">
                    <span
                      style={isHovered ? { color: genreColor } : undefined}
                      className="editorial-meta text-ink-muted transition-colors duration-200"
                    >
                      {indexLabel}
                    </span>

                    <h3
                      className={`font-serif text-[1.75rem] font-semibold text-ink transition-transform duration-300 ease-out ${
                        isHovered ? "translate-x-[6px]" : ""
                      }`}
                    >
                      {cat.name}
                    </h3>

                    <p className="font-serif italic text-base text-ink-soft leading-relaxed pr-4 lg:pr-28">
                      {description}
                    </p>

                    <div className="flex items-center justify-end gap-3 whitespace-nowrap">
                      <span
                        className={`editorial-meta transition-colors ${
                          isHovered ? "text-ink" : "text-ink-muted"
                        }`}
                      >
                        {countLabel} karya
                      </span>
                      <ArrowRight
                        className={`w-4 h-4 shrink-0 transition-transform duration-300 ease-out ${
                          isHovered
                            ? "text-terracotta translate-x-1"
                            : "text-ink-muted"
                        }`}
                      />
                    </div>
                  </div>
                </Link>
              </motion.div>
            );
          })}

          {/* Cursor-Tracking Floating Cover Preview — HANYA pada perangkat pointer: fine */}
          <AnimatePresence>
            {canHover && hoveredSlug && (
              <motion.div
                key="cursor-cover-preview"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                style={{
                  x: smoothX,
                  y: smoothY,
                  rotate: smoothRotate,
                }}
                className="pointer-events-none hidden lg:block absolute top-0 left-0 z-30 w-[98px]"
              >
                <ComingSoonBookCover
                  variant={resolveCoverVariant(hoveredSlug)}
                  size="mini"
                  authorName={authorName}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
