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
import { useSmoothScroll } from "@/components/SmoothScrollProvider";
import { triggerMicroHaptic } from "@/lib/haptics";

interface HeroSectionProps {
  settings: SiteSettings;
  pileWorks: WorkWithRelations[];
}

function RegistrationMark({ className }: { className: string }) {
  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none hidden lg:block absolute w-2 h-2 text-ink/25 select-none ${className}`}
    >
      <svg viewBox="0 0 8 8" fill="none" className="w-full h-full">
        <line x1="4" y1="0" x2="4" y2="8" stroke="currentColor" strokeWidth="0.9" />
        <line x1="0" y1="4" x2="8" y2="4" stroke="currentColor" strokeWidth="0.9" />
      </svg>
    </span>
  );
}

export function HeroSection({ settings, pileWorks }: HeroSectionProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const ctaRef = useRef<HTMLDivElement | null>(null);
  const prefersReduced = useReducedMotion();
  const { scrollTo } = useSmoothScroll();
  const [isDesktop, setIsDesktop] = useState(false);
  const [canHover, setCanHover] = useState(false);
  const [activeRackLabel, setActiveRackLabel] = useState("Rak Cerpen");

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

  const bgParallaxY = useTransform(
    smoothScroll,
    [0, 1],
    [0, prefersReduced ? 0 : isDesktop ? 24 : 8]
  );
  const textParallaxY = useTransform(
    smoothScroll,
    [0, 1],
    [0, prefersReduced ? 0 : isDesktop ? 16 : 6]
  );
  const textOpacity = useTransform(
    smoothScroll,
    [0, 0.85],
    [1, prefersReduced ? 1 : isDesktop ? 0.85 : 1]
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
      className="hero-section relative overflow-hidden bg-[var(--bg-paper)]"
    >
      {/* Pencahayaan Atmosferik Studio Hangat (2 radial lembut tanpa biru/neon) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 hero-studio-glow"
      />

      {/* Lapisan Partikel Kertas & Daun Terkunci di sisi kanan-tengah Hero */}
      <motion.div
        style={{ y: bgParallaxY }}
        className="pointer-events-none absolute inset-0 z-[1] overflow-hidden"
      >
        <HeroPaperParticles />
      </motion.div>

      {/* Masking Kertas Kiri — membersihkan area di belakang teks agar kontras WCAG AA maksimal */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 w-full lg:w-[58%] z-[2]"
        style={{
          background:
            "linear-gradient(90deg, var(--bg-paper) 0%, var(--bg-paper) 72%, transparent 100%)",
          opacity: 0.92,
        }}
      />

      {/* Penutup Fade Solid Bawah setinggi 110px tepat di atas Marquee */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[110px] z-[3]"
        style={{
          background:
            "linear-gradient(180deg, transparent 0%, var(--bg-paper) 92%)",
        }}
      />

      {/* Vertical Colophon Rails di margin kiri/kanan pada desktop lebar (>= 1280px) */}
      <div
        aria-hidden="true"
        style={{ writingMode: "vertical-rl" }}
        className="pointer-events-none hidden xl:flex items-center justify-center absolute left-4 top-1/2 -translate-y-1/2 z-10 font-sans text-[10px] font-medium uppercase tracking-[0.2em] text-ink opacity-[0.38] select-none"
      >
        Suka Cerita · Edisi I
      </div>
      <div
        aria-hidden="true"
        style={{ writingMode: "vertical-rl" }}
        className="pointer-events-none hidden xl:flex items-center justify-center absolute right-4 top-1/2 -translate-y-1/2 rotate-180 z-10 font-sans text-[10px] font-medium uppercase tracking-[0.2em] text-ink opacity-[0.38] select-none"
      >
        Perpustakaan Pribadi · {settings.author_name}
      </div>

      {/* Kontainer 1180px dengan Garis Panduan Grid Majalah & Tanda Registrasi Cetak (+) */}
      <div className="site-container relative z-10">
        <div className="relative lg:border-x lg:border-ink/[0.06] lg:px-10 pt-10 pb-6 sm:pt-14 sm:pb-8 lg:pt-18 lg:pb-8">
          <RegistrationMark className="top-3 left-3" />
          <RegistrationMark className="top-3 right-3" />
          <RegistrationMark className="bottom-14 left-3" />
          <RegistrationMark className="bottom-14 right-3" />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-y-10 lg:gap-x-10 items-center pb-10 sm:pb-12 lg:pb-14">
            {/* Kolom Kiri (~56%) — Hierarki Editorial Tajam */}
            <motion.div
              style={{ y: textParallaxY, opacity: textOpacity }}
              className="order-1 lg:col-span-7 space-y-5"
            >
              <div className="flex items-center gap-2.5 font-sans font-medium uppercase text-[0.72rem] tracking-[0.12em] leading-relaxed text-terracotta">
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

              <div className="space-y-2">
                <h1 className="font-serif text-[clamp(3.1rem,5.8vw,4.7rem)] font-semibold text-ink leading-[0.98] tracking-[-0.02em] flex flex-wrap gap-x-[0.22em]">
                  {titleWords.map((word, idx) => (
                    <span
                      key={`${word}-${idx}`}
                      className="inline-block overflow-hidden pb-[0.14em] -mb-[0.12em]"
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
                  initial={{ y: 10 }}
                  animate={{ y: 0 }}
                  transition={{
                    duration: 0.48,
                    delay: 0.1,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className="font-serif italic text-[1.35rem] sm:text-[1.5rem] text-ink-soft"
                >
                  oleh {settings.author_name}
                </motion.p>
              </div>

              <motion.p
                initial={{ y: 10 }}
                animate={{ y: 0 }}
                transition={{
                  duration: 0.48,
                  delay: 0.16,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="text-sm sm:text-[15.5px] text-ink-soft leading-[1.75] max-w-[44ch]"
              >
                {settings.hero_subtitle}
              </motion.p>

              {/* Tombol CTA sejajar tinggi 44px */}
              <motion.div
                initial={{ y: 10 }}
                animate={{ y: 0 }}
                transition={{
                  duration: 0.48,
                  delay: 0.22,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="pt-2 flex flex-wrap items-center gap-3 sm:gap-4"
              >
                <div
                  ref={ctaRef}
                  onMouseMove={handleCtaMouseMove}
                  onMouseLeave={handleCtaMouseLeave}
                  className="w-full sm:w-auto"
                >
                  <motion.div
                    style={
                      canHover ? { x: smoothMagX, y: smoothMagY } : undefined
                    }
                    whileTap={{ scale: 0.97 }}
                  >
                    <Link
                      href="/katalog"
                      onClick={() => triggerMicroHaptic(6)}
                      style={{
                        backgroundColor: "var(--btn-bg)",
                        color: "var(--btn-text)",
                      }}
                      className="group w-full sm:w-auto h-[44px] inline-flex items-center justify-center gap-2.5 px-6 rounded-[5px] hover:opacity-90 text-sm font-medium tracking-[0.015em] transition-opacity duration-200"
                    >
                      <span>
                        {settings.hero_cta_text || "Jelajahi Katalog"}
                      </span>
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
                  className="h-[44px] inline-flex items-center justify-center gap-2 px-4 rounded-[5px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] hover:border-terracotta/55 text-xs sm:text-sm font-medium text-ink transition-colors"
                >
                  <span>Lihat Feed IG</span>
                  <ArrowDown className="w-3.5 h-3.5 text-terracotta" />
                </a>

                <Link
                  href="/tentang"
                  className="ink-underline inline-flex items-center h-[44px] px-1 font-serif italic text-base text-ink-soft hover:text-terracotta transition-colors"
                >
                  Tentang Penulis
                </Link>
              </motion.div>
            </motion.div>

            {/* Kolom Kanan (~44%) — Rak 3 Sampul Solid Opaque & Berpijak (tanpa stempel melayang) */}
            <div className="order-2 lg:col-span-5 relative mt-2 lg:mt-0">
              <HeroBookDeck
                works={pileWorks}
                authorName={settings.author_name}
                scrollProgress={smoothScroll}
                onActiveLabelChange={setActiveRackLabel}
              />
            </div>
          </div>

          {/* Baris Colophon Tipis Bawah Hero (selaras grid kiri–kanan, tepat di atas Marquee) */}
          <div className="pt-4 border-t border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-3 text-[11.5px] font-sans text-ink-muted">
            <a
              href="#feed-suka-cerita"
              onClick={(e) => {
                e.preventDefault();
                scrollTo("#feed-suka-cerita", { offset: -72 });
              }}
              className="inline-flex items-center gap-1.5 hover:text-terracotta transition-colors"
            >
              <ArrowDown className="w-3 h-3 text-terracotta" />
              <span>Gulir untuk membuka arsip</span>
            </a>

            <span className="editorial-meta text-[10.5px] text-ink-muted">
              {activeRackLabel} · Cerpen · Novel · Puisi · Buku
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
