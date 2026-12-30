"use client";

import { useEffect, useRef, useState } from "react";
import {
  motion,
  useAnimationFrame,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
  useVelocity,
} from "framer-motion";
import { useActiveVisibility } from "@/lib/use-active-visibility";

const ITEMS = [
  "Setiap cerita menyimpan ruang pulang sendiri.",
  "Edisi I · Cerpen, Novel, Puisi, Buku",
  "Duduk sebentar, pilih satu sampul dari rak.",
  "Disusun tenang oleh Ahmad Farel",
  "Kata-kata untuk dibaca tanpa tergesa.",
];

function DesktopVelocityTrack({ isActive }: { isActive: boolean }) {
  const pausedRef = useRef(false);
  const activeRef = useRef(isActive);
  useEffect(() => {
    activeRef.current = isActive;
  }, [isActive]);

  const baseX = useMotionValue(0);
  const { scrollY } = useScroll();
  const scrollVelocity = useVelocity(scrollY);
  const smoothVelocity = useSpring(scrollVelocity, {
    damping: 50,
    stiffness: 320,
  });
  const velocityBoost = useTransform(
    smoothVelocity,
    [-1800, 0, 1800],
    [2.4, 0, 2.4]
  );
  const xPercent = useTransform(baseX, (v) => `${v}%`);

  useAnimationFrame((_time, delta) => {
    // Berhenti penuh saat off-screen, tab tidak aktif, atau sedang di-hover
    if (!activeRef.current || pausedRef.current) return;
    const clampedDelta = Math.min(delta, 48);
    const boost = Math.min(3, Math.abs(velocityBoost.get()));
    const step = (1.85 + boost * 1.15) * (clampedDelta / 1000);
    let next = baseX.get() - step;
    if (next <= -50) {
      next += 50;
    }
    baseX.set(next);
  });

  return (
    <motion.div
      onMouseEnter={() => {
        pausedRef.current = true;
      }}
      onMouseLeave={() => {
        pausedRef.current = false;
      }}
      style={{ x: xPercent }}
      className="flex w-max"
    >
      {[0, 1].map((loop) => (
        <div
          key={loop}
          aria-hidden={loop === 1}
          className="flex items-center gap-8 pr-8"
        >
          {ITEMS.map((text, idx) => (
            <span
              key={`${loop}-${idx}`}
              className="inline-flex items-center gap-8 whitespace-nowrap"
            >
              <span className="font-serif italic text-sm text-ink-soft tracking-[0.01em]">
                {text}
              </span>
              <span
                aria-hidden="true"
                className="text-ink-muted/60 text-xs select-none"
              >
                —
              </span>
            </span>
          ))}
        </div>
      ))}
    </motion.div>
  );
}

/**
 * Editorial Marquee Hybrid:
 * - Di HP (< md) atau reduced-motion: CSS translate3d murni konstan (0 beban JS per frame).
 * - Di Desktop (>= md): Scroll-velocity marquee responsif via Framer Motion.
 * - Otomatis paused saat keluar viewport atau saat tab tidak aktif.
 */
export function EditorialTicker() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const isActive = useActiveVisibility(containerRef);
  const [useDesktopVelocity, setUseDesktopVelocity] = useState(false);

  useEffect(() => {
    const mqDesktop = window.matchMedia("(min-width: 768px)");
    const mqReduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => {
      setUseDesktopVelocity(mqDesktop.matches && !mqReduced.matches);
    };
    update();
    mqDesktop.addEventListener("change", update);
    mqReduced.addEventListener("change", update);
    return () => {
      mqDesktop.removeEventListener("change", update);
      mqReduced.removeEventListener("change", update);
    };
  }, []);

  return (
    <div
      ref={containerRef}
      aria-label="Catatan edisi"
      data-anim-paused={isActive ? undefined : "true"}
      style={{ backgroundColor: "var(--bg-strip)" }}
      className="ticker-container relative z-[4] w-full max-w-full overflow-hidden border-y border-[var(--border-hairline)] py-3 select-none opacity-100"
    >
      {useDesktopVelocity ? (
        <DesktopVelocityTrack isActive={isActive} />
      ) : (
        <div className="animate-colophon-ticker">
          {[0, 1].map((loop) => (
            <div
              key={loop}
              aria-hidden={loop === 1}
              className="flex items-center gap-6 sm:gap-8 pr-6 sm:pr-8"
            >
              {ITEMS.map((text, idx) => (
                <span
                  key={`${loop}-${idx}`}
                  className="inline-flex items-center gap-6 sm:gap-8 whitespace-nowrap"
                >
                  <span className="font-serif italic text-xs sm:text-sm text-ink-soft tracking-[0.01em]">
                    {text}
                  </span>
                  <span
                    aria-hidden="true"
                    className="text-ink-muted/60 text-xs select-none"
                  >
                    —
                  </span>
                </span>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
