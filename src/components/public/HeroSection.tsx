"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "framer-motion";
import { ArrowDown, ArrowRight } from "lucide-react";
import type { SiteSettings, WorkWithRelations } from "@/types/database";
import { HeroBookDeck } from "@/components/public/HeroBookDeck";
import { HeroPaperParticles } from "@/components/public/HeroPaperParticles";
import { RotatingLiterarySeal } from "@/components/public/RotatingLiterarySeal";
import { useSmoothScroll } from "@/components/SmoothScrollProvider";
import { triggerMicroHaptic } from "@/lib/haptics";

interface HeroSectionProps {
  settings: SiteSettings;
  pileWorks: WorkWithRelations[];
}

export function HeroSection({ settings, pileWorks }: HeroSectionProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const ctaRef = useRef<HTMLDivElement | null>(null);
  const prefersReduced = useReducedMotion();
  const { scrollTo } = useSmoothScroll();
  const [isDesktop, setIsDesktop] = useState(false);
  const [canHover, setCanHover] = useState(false);

  const magX = useMotionValue(0);
  const magY = useMotionValue(0);
  const smoothMagX = useSpring(magX, { stiffness: 240, damping: 24 });
  const smoothMagY = useSpring(magY, { stiffness: 240, damping: 24 });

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

  const smoothScroll = useSpring(scrollYProgress, {
    stiffness: 120,
    damping: 26,
    mass: 0.4,
  });

  // Lapisan atmosfer Hero mengembang & bergeser halus saat di-scroll keluar
  const bgParallaxY = useTransform(
    smoothScroll,
    [0, 1],
    [0, prefersReduced ? 0 : isDesktop ? 26 : 10]
  );
  const bgScale = useTransform(
    smoothScroll,
    [0, 1],
    [1, prefersReduced ? 1 : isDesktop ? 1.03 : 1]
  );
  const textParallaxY = useTransform(
    smoothScroll,
    [0, 1],
    [0, prefersReduced ? 0 : isDesktop ? 18 : 6]
  );
  const textOpacity = useTransform(
    smoothScroll,
    [0, 0.85],
    [1, prefersReduced ? 1 : isDesktop ? 0.82 : 1]
  );

  const eyebrowText =
    settings.hero_eyebrow?.trim() || "Katalog & Ruang Baca Online";
  const titleWords = (settings.hero_title || "Suka Cerita")
    .trim()
    .split(/\s+/);

  function handleCtaMouseMove(e: React.MouseEvent<HTMLDivElement>) {
    if (!canHover || !ctaRef.current) return;
    const rect = ctaRef.current.getBoundingClientRect();
    const dx = (e.clientX - (rect.left + rect.width / 2)) * 0.12;
    const dy = (e.clientY - (rect.top + rect.height / 2)) * 0.14;
    magX.set(Math.max(-8, Math.min(8, dx)));
    magY.set(Math.max(-5, Math.min(5, dy)));
  }

  function handleCtaMouseLeave() {
    magX.set(0);
    magY.set(0);
  }

  return (
    <section
      ref={sectionRef}
      className="hero-section relative overflow-hidden bg-[var(--bg-paper)] pt-10 pb-14 sm:pt-16 sm:pb-20 lg:pt-24 lg:pb-24"
    >
      {/* Lapisan Latar: Partikel Lembaran Kertas & Daun (mengembang lembut saat scroll, terkurung penuh di dalam hero-section) */}
      <motion.div
        style={{ y: bgParallaxY, scale: bgScale, transformOrigin: "center center" }}
        className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
      >
        <HeroPaperParticles />
      </motion.div>

      {/* Masking Kertas Kiri (menjamin kontras WCAG AA di belakang teks) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 w-full lg:w-[62%] z-[1]"
        style={{
          background:
            "linear-gradient(90deg, var(--bg-paper) 0%, var(--bg-paper) 66%, transparent 100%)",
          opacity: 0.84,
        }}
      />

      {/* Masking Fade Vertikal di 25% Bawah Hero menuju warna solid #F7F4EC (var(--bg-paper)) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[25%] z-[2]"
        style={{
          background:
            "linear-gradient(180deg, transparent 0%, var(--bg-paper) 90%)",
        }}
      />

      <div className="site-container relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-y-12 lg:gap-x-10 items-center">
          {/* Kolom Kiri (~56%) — Paint-First LCP */}
          <motion.div
            style={{ y: textParallaxY, opacity: textOpacity }}
            className="order-1 lg:col-span-7 space-y-5 sm:space-y-6"
          >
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

            <div className="space-y-1.5">
              <h1 className="font-serif text-[clamp(2.8rem,11vw,5rem)] font-semibold text-ink leading-[1.06] tracking-[-0.02em] flex flex-wrap gap-x-[0.22em]">
                {titleWords.map((word, idx) => (
                  <span
                    key={`${word}-${idx}`}
                    className="inline-block overflow-hidden pb-[0.14em] -mb-[0.1em]"
                  >
                    <motion.span
                      className="inline-block"
                      initial={{ y: 8 }}
                      animate={{ y: 0 }}
                      transition={{
                        duration: 0.45,
                        delay: idx * 0.05,
                        ease: [0.22, 1, 0.36, 1],
                      }}
                    >
                      {word}
                    </motion.span>
                  </span>
                ))}
              </h1>

              <motion.p
                initial={{ y: 12 }}
                animate={{ y: 0 }}
                transition={{
                  duration: 0.52,
                  delay: 0.12,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="font-serif italic text-2xl sm:text-[1.75rem] text-ink-soft"
              >
                oleh {settings.author_name}
              </motion.p>
            </div>

            <motion.p
              initial={{ y: 12 }}
              animate={{ y: 0 }}
              transition={{
                duration: 0.52,
                delay: 0.18,
                ease: [0.22, 1, 0.36, 1],
              }}
              className="text-sm sm:text-base text-ink-soft leading-[1.8] max-w-[50ch]"
            >
              {settings.hero_subtitle}
            </motion.p>

            {/* CTA Editorial */}
            <motion.div
              initial={{ y: 12 }}
              animate={{ y: 0 }}
              transition={{
                duration: 0.52,
                delay: 0.24,
                ease: [0.22, 1, 0.36, 1],
              }}
              className="pt-2 flex flex-wrap items-center gap-3.5 sm:gap-5"
            >
              <div
                ref={ctaRef}
                onMouseMove={handleCtaMouseMove}
                onMouseLeave={handleCtaMouseLeave}
                className="w-full sm:w-auto"
              >
                <motion.div
                  style={canHover ? { x: smoothMagX, y: smoothMagY } : undefined}
                  whileTap={{ scale: 0.97 }}
                >
                  <Link
                    href="/katalog"
                    onClick={() => triggerMicroHaptic(6)}
                    style={{
                      backgroundColor: "var(--btn-bg)",
                      color: "var(--btn-text)",
                    }}
                    className="group w-full sm:w-auto min-h-[46px] inline-flex items-center justify-center gap-3 px-6 py-3 rounded-[4px] hover:opacity-90 text-sm font-medium tracking-[0.02em] transition-opacity duration-200"
                  >
                    <span>{settings.hero_cta_text || "Jelajahi Katalog"}</span>
                    <ArrowRight className="w-4 h-4 transition-transform duration-300 ease-out group-hover:translate-x-1" />
                  </Link>
                </motion.div>
              </div>

              <a
                href="#feed-suka-cerita"
                onClick={(e) => {
                  e.preventDefault();
                  triggerMicroHaptic(6);
                  scrollTo("#feed-suka-cerita", { offset: -72 });
                }}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-[4px] border border-border-warm bg-paper hover:bg-band hover:border-terracotta/50 text-xs sm:text-sm font-medium text-ink transition-colors"
              >
                <span>Lihat Feed IG</span>
                <ArrowDown className="w-3.5 h-3.5 text-terracotta" />
              </a>

              <Link
                href="/tentang"
                className="ink-underline inline-flex items-center min-h-[44px] py-2 font-serif italic text-base text-ink-soft hover:text-terracotta transition-colors"
              >
                Tentang Penulis
              </Link>
            </motion.div>
          </motion.div>

          {/* Kolom Kanan (~44%) — Rak 3 Sampul dengan Multi-Layer Depth Parallax + Stempel */}
          <div className="order-2 lg:col-span-5 relative mt-2 lg:mt-0">
            <HeroBookDeck
              works={pileWorks}
              authorName={settings.author_name}
              scrollProgress={smoothScroll}
            />

            {/* Stempel Editorial terjangkar tenang di sudut kanan atas panggung rak (desktop) */}
            <div className="hidden lg:block absolute -top-5 -right-2 z-40">
              <RotatingLiterarySeal className="w-[78px] h-[78px]" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
