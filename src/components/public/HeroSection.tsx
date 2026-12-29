"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  motion,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
} from "framer-motion";
import { ArrowRight } from "lucide-react";
import type { SiteSettings, WorkWithRelations } from "@/types/database";
import { HeroBookDeck } from "@/components/public/HeroBookDeck";
import { HeroPaperParticles } from "@/components/public/HeroPaperParticles";
import { RotatingLiterarySeal } from "@/components/public/RotatingLiterarySeal";
import { triggerMicroHaptic } from "@/lib/haptics";

interface HeroSectionProps {
  settings: SiteSettings;
  pileWorks: WorkWithRelations[];
}

export function HeroSection({ settings, pileWorks }: HeroSectionProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const ctaRef = useRef<HTMLDivElement | null>(null);
  const [isDesktop, setIsDesktop] = useState(false);
  const [canHover, setCanHover] = useState(false);

  const magX = useMotionValue(0);
  const magY = useMotionValue(0);
  const smoothMagX = useSpring(magX, { stiffness: 240, damping: 20 });
  const smoothMagY = useSpring(magY, { stiffness: 240, damping: 20 });

  useEffect(() => {
    const mqDesktop = window.matchMedia("(min-width: 768px)");
    const mqHover = window.matchMedia("(hover: hover) and (pointer: fine)");
    const update = () => {
      setIsDesktop(mqDesktop.matches);
      setCanHover(mqHover.matches);
    };
    update();
    mqDesktop.addEventListener("change", update);
    mqHover.addEventListener("change", update);
    return () => {
      mqDesktop.removeEventListener("change", update);
      mqHover.removeEventListener("change", update);
    };
  }, []);

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start start", "end start"],
  });

  // Layered parallax: penuh di desktop, diredam maks ±18px di HP agar 60fps
  const bgParallaxY = useTransform(
    scrollYProgress,
    [0, 1],
    [0, isDesktop ? 44 : 18]
  );
  const textParallaxY = useTransform(
    scrollYProgress,
    [0, 1],
    [0, isDesktop ? 24 : 10]
  );
  const deckParallaxY = useTransform(
    scrollYProgress,
    [0, 1],
    [0, isDesktop ? -26 : -14]
  );
  const heroFade = useTransform(scrollYProgress, [0, 0.92], [1, 0.78]);

  const eyebrowText =
    settings.hero_eyebrow?.trim() || "Katalog & Ruang Baca Online";
  const titleWords = (settings.hero_title || "Suka Cerita")
    .trim()
    .split(/\s+/);

  function handleCtaMouseMove(e: React.MouseEvent<HTMLDivElement>) {
    if (!canHover || !ctaRef.current) return;
    const rect = ctaRef.current.getBoundingClientRect();
    const dx = (e.clientX - (rect.left + rect.width / 2)) * 0.14;
    const dy = (e.clientY - (rect.top + rect.height / 2)) * 0.18;
    magX.set(Math.max(-9, Math.min(9, dx)));
    magY.set(Math.max(-6, Math.min(6, dy)));
  }

  function handleCtaMouseLeave() {
    magX.set(0);
    magY.set(0);
  }

  return (
    <section
      ref={sectionRef}
      className="relative overflow-hidden py-9 sm:py-16 lg:py-24"
    >
      {/* Lapisan Latar: Partikel Lembaran Kertas & Daun */}
      <motion.div
        style={{ y: bgParallaxY }}
        className="pointer-events-none absolute inset-0 z-0"
      >
        <HeroPaperParticles />
      </motion.div>

      <div className="site-container relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-y-10 lg:gap-x-10 items-center">
          {/* Kolom Kiri (~58%) — Paint-First LCP (teks langsung tampil sejak HTML awal!) */}
          <motion.div
            style={{ y: textParallaxY, opacity: isDesktop ? heroFade : 1 }}
            className="order-1 lg:col-span-7 space-y-5 sm:space-y-6"
          >
            {/* Garis eyebrow menarik dari kiri ke kanan */}
            <div className="flex items-center gap-2.5 font-mono uppercase text-[11px] tracking-[0.14em] leading-relaxed text-terracotta">
              <motion.span
                aria-hidden="true"
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                style={{ transformOrigin: "left center" }}
                className="inline-block w-6 h-px bg-terracotta shrink-0"
              />
              <span>Edisi Perdana · {eyebrowText}</span>
            </div>

            {/* Judul Paint-First (opacity 0.99 -> 1, y: 14 -> 0 agar LCP instan!) */}
            <div className="space-y-2">
              <h1 className="font-serif text-[clamp(2.35rem,11vw,4.6rem)] font-semibold text-ink leading-[1.03] tracking-[-0.02em] flex flex-wrap gap-x-[0.26em]">
                {titleWords.map((word, idx) => (
                  <span
                    key={`${word}-${idx}`}
                    className="inline-block overflow-hidden pb-[0.06em]"
                  >
                    <motion.span
                      className="inline-block"
                      initial={{ y: 16, opacity: 0.99 }}
                      animate={{ y: 0, opacity: 1 }}
                      transition={{
                        duration: 0.55,
                        delay: idx * 0.07,
                        ease: [0.22, 1, 0.36, 1],
                      }}
                    >
                      {word}
                    </motion.span>
                  </span>
                ))}
              </h1>

              <motion.p
                initial={{ opacity: 0.99, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.45,
                  delay: 0.14,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="font-serif italic text-xl sm:text-2xl text-ink-soft"
              >
                oleh {settings.author_name}
              </motion.p>
            </div>

            <motion.p
              initial={{ opacity: 0.99, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.45,
                delay: 0.22,
                ease: [0.22, 1, 0.36, 1],
              }}
              className="text-sm sm:text-base text-ink-soft leading-[1.8] max-w-[52ch]"
            >
              {settings.hero_subtitle}
            </motion.p>

            {/* CTA ramah jempol + Seal interaktif */}
            <motion.div
              initial={{ opacity: 0.99, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.45,
                delay: 0.3,
                ease: [0.22, 1, 0.36, 1],
              }}
              className="pt-2 flex flex-wrap items-center gap-4 sm:gap-6"
            >
              <div
                ref={ctaRef}
                onMouseMove={handleCtaMouseMove}
                onMouseLeave={handleCtaMouseLeave}
                className="w-full sm:w-auto"
              >
                <motion.div
                  style={canHover ? { x: smoothMagX, y: smoothMagY } : undefined}
                  whileTap={{ scale: 0.96 }}
                >
                  <Link
                    href="/katalog"
                    onClick={() => triggerMicroHaptic(6)}
                    className="group w-full sm:w-auto min-h-[46px] inline-flex items-center justify-center gap-3 px-6 py-3 rounded-[3px] bg-ink hover:bg-terracotta text-cream text-sm font-medium tracking-[0.03em] transition-colors duration-200"
                  >
                    <span>{settings.hero_cta_text || "Jelajahi Katalog"}</span>
                    <ArrowRight className="w-4 h-4 transition-transform duration-300 ease-out group-hover:translate-x-1" />
                  </Link>
                </motion.div>
              </div>

              <Link
                href="/tentang"
                className="ink-underline inline-flex items-center min-h-[44px] py-2 font-serif italic text-base text-ink hover:text-terracotta transition-colors"
              >
                Tentang Penulis
              </Link>

              <div className="ml-auto hidden sm:block lg:hidden xl:block">
                <RotatingLiterarySeal className="w-20 h-20" />
              </div>
            </motion.div>
          </motion.div>

          {/* Kolom Kanan (~42%) — Swipeable HeroBookDeck */}
          <motion.div
            style={{ y: deckParallaxY }}
            className="order-2 lg:col-span-5 relative mt-2 lg:mt-0"
          >
            <div className="absolute -top-3 right-0 sm:hidden lg:block xl:hidden z-40">
              <RotatingLiterarySeal className="w-16 h-16 lg:w-20 lg:h-20" />
            </div>

            <HeroBookDeck works={pileWorks} authorName={settings.author_name} />
          </motion.div>
        </div>
      </div>
    </section>
  );
}
