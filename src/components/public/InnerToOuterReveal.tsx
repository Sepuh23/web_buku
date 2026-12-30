"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "framer-motion";

interface InnerToOuterRevealProps {
  children: ReactNode;
  className?: string;
  /**
   * Menerapkan fokus blur sangat ringan (4px -> 0px) pada pembukaan awal
   * yang terkunci ke 0px sebelum posisi baca utama.
   */
  enableDepthBlur?: boolean;
}

/**
 * Signature Scroll Animation: "From the Inner World to the Outer World"
 * Terikat langsung pada posisi scroll (scroll-driven, bukan auto-play):
 * 1. Center-Outward Reveal: clip-path terbuka dari pusat ke tepi (inset 8% 12% -> 0%)
 * 2. Depth Reveal: scale 0.90 -> 1.0, opacity 0.28 -> 1.0, translateY 22px -> 0
 * 3. Peredaman halus ala membalik lembar buku (stiffness 120, damping 26, mass 0.4)
 * 4. Hormati prefers-reduced-motion sepenuhnya (tampil penuh instan tanpa clip/blur/scale)
 */
export function InnerToOuterReveal({
  children,
  className = "",
  enableDepthBlur = false,
}: InnerToOuterRevealProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const prefersReduced = useReducedMotion();
  const [isDesktop, setIsDesktop] = useState(true);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 640px)");
    const sync = () => setIsDesktop(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start end", "start 38%"],
  });

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 120,
    damping: 26,
    mass: 0.4,
  });

  // Tahap 1 (0.0 -> 0.65): bingkai terbuka dari pusat menuju seluruh lebar viewport
  const clipPath = useTransform(
    smoothProgress,
    [0, 0.65, 1],
    isDesktop
      ? [
          "inset(6% 12% 6% 12% round 4px)",
          "inset(0% 0% 0% 0% round 0px)",
          "inset(0% 0% 0% 0% round 0px)",
        ]
      : [
          "inset(3% 5% 3% 5% round 4px)",
          "inset(0% 0% 0% 0% round 0px)",
          "inset(0% 0% 0% 0% round 0px)",
        ]
  );

  // Tahap 2 (0.0 -> 0.85): kedalaman bergerak mendekat ke permukaan layar
  const scale = useTransform(smoothProgress, [0, 0.85, 1], [0.9, 1, 1]);
  const opacity = useTransform(smoothProgress, [0, 0.75, 1], [0.3, 1, 1]);
  const y = useTransform(smoothProgress, [0, 0.85, 1], [20, 0, 0]);

  // Blur tipis (maks 3.5px -> 0px) terkunci ke "none" pada progress >= 0.50 agar selalu tajam saat dibaca
  const filter = useTransform(smoothProgress, (v) => {
    if (!enableDepthBlur || v >= 0.5) return "none";
    const px = Math.max(0, (1 - v / 0.5) * 3.5);
    return px < 0.15 ? "none" : `blur(${px.toFixed(2)}px)`;
  });

  if (prefersReduced) {
    return (
      <div className={`relative z-[2] bg-[var(--bg-paper)] ${className}`}>
        {children}
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={`relative z-[2] bg-[var(--bg-paper)] ${className}`}
    >
      <motion.div
        style={{
          transformOrigin: "center center",
          clipPath,
          scale,
          opacity,
          y,
          filter: enableDepthBlur ? filter : undefined,
        }}
      >
        {children}
      </motion.div>
    </div>
  );
}
