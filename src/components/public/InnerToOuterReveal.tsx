"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "framer-motion";

export type RevealVariant = "center-outward" | "book-spread" | "curtain-depth";

interface InnerToOuterRevealProps {
  children: ReactNode;
  className?: string;
  /**
   * Variasi koreografi scroll agar setiap section punya ritme editorial berbeda:
   * - center-outward: terbuka dari pusat ke tepi (Feed Suka Cerita)
   * - book-spread: membuka menyamping seperti lipatan buku (Karya Terbaru)
   * - curtain-depth: tirai halus + kedalaman vertikal (Kategori Bacaan)
   */
  variant?: RevealVariant;
  enableDepthBlur?: boolean;
}

export function InnerToOuterReveal({
  children,
  className = "",
  variant = "center-outward",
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

  const startClip = (() => {
    if (!isDesktop) {
      if (variant === "book-spread") return "inset(0% 4% 0% 4% round 2px)";
      if (variant === "curtain-depth") return "inset(4% 0% 0% 0%)";
      return "inset(3% 5% 3% 5% round 4px)";
    }
    if (variant === "book-spread") return "inset(0% 10% 0% 10% round 2px)";
    if (variant === "curtain-depth") return "inset(8% 0% 0% 0%)";
    return "inset(6% 12% 6% 12% round 4px)";
  })();

  const clipPath = useTransform(
    smoothProgress,
    [0, 0.65, 1],
    [
      startClip,
      "inset(0% 0% 0% 0% round 0px)",
      "inset(0% 0% 0% 0% round 0px)",
    ]
  );

  const startScale =
    variant === "center-outward" ? 0.91 : variant === "book-spread" ? 0.95 : 0.96;
  const startY =
    variant === "book-spread" ? 26 : variant === "curtain-depth" ? 22 : 18;

  const scale = useTransform(smoothProgress, [0, 0.85, 1], [startScale, 1, 1]);
  const opacity = useTransform(smoothProgress, [0, 0.72, 1], [0.32, 1, 1]);
  const y = useTransform(smoothProgress, [0, 0.85, 1], [startY, 0, 0]);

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
          transformOrigin:
            variant === "curtain-depth" ? "top center" : "center center",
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
