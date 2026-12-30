"use client";

import { useRef, type ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";

export type RevealVariant = "center-outward" | "book-spread" | "curtain-depth";

interface InnerToOuterRevealProps {
  children: ReactNode;
  className?: string;
  /**
   * Variasi koreografi scroll compositor-only (transform + opacity):
   * Tanpa filter: blur() dan tanpa continuous scroll listener saat tidak terlihat.
   */
  variant?: RevealVariant;
}

const EDITORIAL_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function InnerToOuterReveal({
  children,
  className = "",
  variant = "center-outward",
}: InnerToOuterRevealProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return (
      <div className={`relative z-[2] bg-[var(--bg-paper)] ${className}`}>
        {children}
      </div>
    );
  }

  const initialTransform =
    variant === "center-outward"
      ? { opacity: 0.92, scale: 0.985, y: 14 }
      : variant === "book-spread"
        ? { opacity: 0.92, scale: 0.99, y: 18 }
        : { opacity: 0.92, scale: 1, y: 16 };

  return (
    <div
      ref={containerRef}
      className={`relative z-[2] bg-[var(--bg-paper)] ${className}`}
    >
      <motion.div
        initial={initialTransform}
        whileInView={{ opacity: 1, scale: 1, y: 0 }}
        viewport={{ once: true, amount: "some" }}
        transition={{ duration: 0.48, ease: EDITORIAL_EASE }}
        style={{
          transformOrigin:
            variant === "curtain-depth" ? "top center" : "center center",
        }}
      >
        {children}
      </motion.div>
    </div>
  );
}
