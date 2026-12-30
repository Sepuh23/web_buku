"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
  type MotionValue,
} from "framer-motion";
import type { WorkWithRelations } from "@/types/database";
import type { CoverVariant } from "@/lib/cover-utils";
import { formatTwoDigit } from "@/lib/genre-palette";
import { triggerMicroHaptic } from "@/lib/haptics";
import { useActiveVisibility } from "@/lib/use-active-visibility";
import { ComingSoonBookCover } from "@/components/public/ComingSoonBookCover";
import { BookCoverArtifact } from "@/components/public/BookCoverArtifact";
import { TiltBookWrapper } from "@/components/public/TiltBookWrapper";

interface DeckCard {
  id: string;
  label: string;
  href: string;
  work?: WorkWithRelations;
  variant?: CoverVariant;
  editionLabel: string;
}

const DEFAULT_DECK: DeckCard[] = [
  {
    id: "cerpen",
    label: "Cerpen",
    href: "/katalog?kategori=cerpen",
    variant: "cerpen",
    editionLabel: "01",
  },
  {
    id: "novel",
    label: "Novel",
    href: "/katalog?kategori=novel",
    variant: "novel",
    editionLabel: "02",
  },
  {
    id: "puisi",
    label: "Puisi",
    href: "/katalog?kategori=puisi",
    variant: "puisi",
    editionLabel: "03",
  },
];

const FLOAT_CLASSES = ["book-float-a", "book-float-b", "book-float-c"];

export function HeroBookDeck({
  works = [],
  authorName,
  scrollProgress,
}: {
  works?: WorkWithRelations[];
  authorName: string;
  scrollProgress?: MotionValue<number>;
}) {
  const router = useRouter();
  const deckRef = useRef<HTMLDivElement | null>(null);
  const prefersReduced = useReducedMotion();
  const isActive = useActiveVisibility(deckRef);
  const pointerStartRef = useRef<{ x: number; y: number } | null>(null);
  const swipedRef = useRef(false);

  const fallbackProgress = useMotionValue(0);
  const progress = scrollProgress ?? fallbackProgress;

  // 3 kecepatan parallax vertikal berbeda antar layer sampul (depan, kanan, kiri)
  const frontDepthY = useTransform(
    progress,
    [0, 1],
    [0, prefersReduced ? 0 : -28]
  );
  const rightDepthY = useTransform(
    progress,
    [0, 1],
    [0, prefersReduced ? 0 : -14]
  );
  const leftDepthY = useTransform(
    progress,
    [0, 1],
    [0, prefersReduced ? 0 : -4]
  );

  const [activeIndex, setActiveIndex] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [manualPaused, setManualPaused] = useState(false);
  const [viewportTier, setViewportTier] = useState<"xs" | "sm" | "desktop">(
    "sm"
  );
  const [canHover, setCanHover] = useState(false);

  const cards = useMemo<DeckCard[]>(() => {
    if (works.length > 0) {
      return works.slice(0, 3).map((work, i) => ({
        id: work.id,
        label: work.category?.name ?? work.title,
        href: `/karya/${work.slug}`,
        work,
        editionLabel: formatTwoDigit(i + 1),
      }));
    }
    return DEFAULT_DECK;
  }, [works]);

  useEffect(() => {
    const mqSmall = window.matchMedia("(min-width: 360px)");
    const mqDesktop = window.matchMedia("(min-width: 640px)");
    const mqHover = window.matchMedia("(hover: hover) and (pointer: fine)");
    const update = () => {
      if (mqDesktop.matches) {
        setViewportTier("desktop");
      } else if (mqSmall.matches) {
        setViewportTier("sm");
      } else {
        setViewportTier("xs");
      }
      setCanHover(mqHover.matches);
    };
    update();
    mqSmall.addEventListener("change", update);
    mqDesktop.addEventListener("change", update);
    mqHover.addEventListener("change", update);
    return () => {
      mqSmall.removeEventListener("change", update);
      mqDesktop.removeEventListener("change", update);
      mqHover.removeEventListener("change", update);
    };
  }, []);

  // Auto-cycle lembut tiap 5.8s — berhenti saat off-screen, hover, pilih manual, atau tab tidak aktif
  useEffect(() => {
    if (!isActive || hovered || manualPaused || cards.length < 2) return;
    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (prefersReduced) return;

    const timer = window.setInterval(() => {
      if (document.hidden) return;
      setActiveIndex((prev) => (prev + 1) % cards.length);
    }, 5800);
    return () => window.clearInterval(timer);
  }, [isActive, hovered, manualPaused, cards.length]);

  function getSlotPose(slotOffset: number) {
    if (viewportTier === "xs") {
      // Aman untuk 320px–359px tanpa memotong judul berlebihan
      if (slotOffset === 0) return { x: 0, y: -3, rotate: 0, scale: 1 };
      if (slotOffset === 1) return { x: 40, y: 12, rotate: 7, scale: 0.9 };
      return { x: -40, y: 12, rotate: -7, scale: 0.9 };
    }

    if (viewportTier === "sm") {
      // 360px–639px
      if (slotOffset === 0) return { x: 0, y: -5, rotate: 0, scale: 1 };
      if (slotOffset === 1) return { x: 54, y: 12, rotate: 8, scale: 0.91 };
      return { x: -54, y: 12, rotate: -8, scale: 0.91 };
    }

    const spread = canHover && hovered;
    if (slotOffset === 0) {
      return spread
        ? { x: 0, y: -12, rotate: 0, scale: 1.03 }
        : { x: 0, y: -5, rotate: 0, scale: 1 };
    }
    if (slotOffset === 1) {
      return spread
        ? { x: 112, y: 8, rotate: 13.5, scale: 0.95 }
        : { x: 86, y: 12, rotate: 11, scale: 0.93 };
    }
    return spread
      ? { x: -112, y: 8, rotate: -13.5, scale: 0.95 }
      : { x: -86, y: 12, rotate: -11, scale: 0.93 };
  }

  // Gesture swipe kiri/kanan pada tumpukan buku di HP (touch-action: pan-y agar scroll vertikal lancar!)
  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    pointerStartRef.current = { x: e.clientX, y: e.clientY };
    swipedRef.current = false;
  }

  function handlePointerUp(e: React.PointerEvent<HTMLDivElement>) {
    const start = pointerStartRef.current;
    pointerStartRef.current = null;
    if (!start) return;

    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      swipedRef.current = true;
      triggerMicroHaptic(8);
      setManualPaused(true);
      setActiveIndex((prev) =>
        dx < 0 ? (prev + 1) % cards.length : (prev - 1 + cards.length) % cards.length
      );
    }
  }

  function handleCardClick(idx: number, href: string) {
    if (swipedRef.current) {
      swipedRef.current = false;
      return;
    }
    if (idx !== activeIndex) {
      triggerMicroHaptic(8);
      setActiveIndex(idx);
      setManualPaused(true);
      return;
    }
    router.push(href);
  }

  const hasWorks = works.length > 0;

  return (
    <div
      ref={deckRef}
      data-anim-paused={isActive ? undefined : "true"}
      onMouseEnter={() => {
        if (canHover) setHovered(true);
      }}
      onMouseLeave={() => setHovered(false)}
      className="mx-auto w-full max-w-[270px] min-[360px]:max-w-[295px] sm:max-w-[390px] lg:max-w-[430px] pb-3 lg:pb-0"
    >
      {/* Panggung Kipas 3 Sampul — touch-action: pan-y untuk swipe kiri/kanan tanpa mengunci scroll */}
      <div
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        style={{ touchAction: "pan-y" }}
        className="relative h-[248px] min-[360px]:h-[270px] sm:h-[335px] lg:h-[372px] flex items-center justify-center"
      >
        {cards.map((card, idx) => {
          const total = cards.length;
          const slotOffset = (idx - activeIndex + total) % total;
          const isFront = slotOffset === 0;
          const pose = getSlotPose(slotOffset);
          const zIndex = isFront ? 30 : slotOffset === 1 ? 20 : 10;
          const layerParallaxY = isFront
            ? frontDepthY
            : slotOffset === 1
              ? rightDepthY
              : leftDepthY;

          return (
            /* OUTER DEPTH LAYER: Scroll-linked multi-layer parallax per sampul */
            <motion.div
              key={card.id}
              style={{
                zIndex,
                y: viewportTier === "desktop" ? layerParallaxY : 0,
              }}
              className="absolute w-[138px] min-[360px]:w-[154px] sm:w-[190px] lg:w-[214px]"
            >
              {/* FAN LAYER: Framer Motion Fan-Out 480ms --ease-editorial */}
              <motion.div
                initial={false}
                animate={{
                  opacity: 1,
                  x: pose.x,
                  y: pose.y,
                  rotate: pose.rotate,
                  scale: pose.scale,
                }}
                transition={{
                  duration: 0.48,
                  ease: [0.22, 1, 0.36, 1],
                }}
              >
                {/* MIDDLE WRAPPER: CSS Floating @keyframes */}
                <div className={FLOAT_CLASSES[idx % FLOAT_CLASSES.length]}>
                  {/* INNER WRAPPER: 3D Mouse Tilt tertahan (±5deg desktop) / Tactile Tap (HP) */}
                  <TiltBookWrapper maxTilt={isFront ? 5 : 3.5}>
                    <button
                      type="button"
                      onClick={() => handleCardClick(idx, card.href)}
                      aria-label={
                        isFront
                          ? `Buka ${card.label}`
                          : `Majukan sampul ${card.label} ke depan`
                      }
                      className="group block w-full text-left cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta rounded-[3px]"
                    >
                      {card.work ? (
                        <BookCoverArtifact
                          title={card.work.title}
                          subtitle={card.work.synopsis || undefined}
                          authorName={authorName}
                          categoryName={card.work.category?.name ?? "Karya"}
                          categorySlug={card.work.category?.slug ?? "cerpen"}
                          editionLabel={`NO. ${card.editionLabel}`}
                          coverUrl={card.work.cover_url}
                          isSample={card.work.is_sample}
                          priority={isFront}
                        />
                      ) : (
                        <ComingSoonBookCover
                          variant={card.variant ?? "cerpen"}
                          size={viewportTier === "desktop" ? "md" : "sm"}
                          authorName={authorName}
                        />
                      )}
                    </button>
                  </TiltBookWrapper>
                </div>
              </motion.div>
            </motion.div>
          );
        })}
      </div>

      {/* Caption & Tab Pemilih Sampul */}
      <div className="mt-3 pt-3 border-t border-border-warm space-y-2.5">
        <div className="flex flex-col items-center gap-1 sm:flex-row sm:items-baseline sm:justify-between text-center lg:text-left">
          <span className="editorial-meta text-[10px] text-ink-muted">
            {hasWorks ? "Pilihan di Meja Baca" : "Edisi Perkenalan"}
          </span>
          <span className="font-serif italic text-xs text-ink-soft">
            {hasWorks
              ? "Geser atau klik sampul untuk membaca"
              : "Geser atau ketuk sampul untuk pilih rak"}
          </span>
        </div>

        <div className="flex items-center justify-center lg:justify-start gap-4">
          {cards.map((card, idx) => {
            const active = idx === activeIndex;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => {
                  triggerMicroHaptic(6);
                  setActiveIndex(idx);
                  setManualPaused(true);
                }}
                aria-label={`Tampilkan sampul ${card.label}`}
                className={`relative min-h-[36px] inline-flex items-center pb-1 font-sans text-[11px] font-medium uppercase tracking-[0.11em] tabular-nums transition-colors cursor-pointer ${
                  active ? "text-terracotta" : "text-ink-muted hover:text-ink"
                }`}
              >
                <span>
                  {card.editionLabel} {card.label}
                </span>
                {active && (
                  <motion.span
                    layoutId="hero-deck-active-rule"
                    transition={{ type: "spring", stiffness: 260, damping: 28 }}
                    className="absolute bottom-0 left-0 right-0 h-[1.5px] bg-terracotta"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
