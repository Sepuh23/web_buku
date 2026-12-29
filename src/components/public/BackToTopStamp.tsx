"use client";

import { useEffect, useRef, useState } from "react";
import {
  AnimatePresence,
  motion,
  useScroll,
  useSpring,
} from "framer-motion";
import { ArrowUp } from "lucide-react";
import { useSmoothScroll } from "@/components/SmoothScrollProvider";
import { triggerMicroHaptic } from "@/lib/haptics";

function BackToTopButton({ onClick }: { onClick: () => void }) {
  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 200,
    damping: 28,
    restDelta: 0.001,
  });

  return (
    <motion.button
      type="button"
      initial={{ opacity: 0, y: 16, scale: 0.9 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 14, scale: 0.9 }}
      whileTap={{ scale: 0.94 }}
      transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
      onClick={onClick}
      aria-label="Kembali ke atas halaman"
      title="Kembali ke atas"
      className="fixed right-4 sm:right-5 bottom-[calc(1.25rem+env(safe-area-inset-bottom))] z-40 w-11 h-11 rounded-full bg-paper border border-border-warm text-ink hover:text-terracotta shadow-[0_6px_18px_-8px_rgba(30,26,22,0.3)] flex items-center justify-center cursor-pointer"
    >
      <svg
        viewBox="0 0 44 44"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 w-full h-full -rotate-90"
      >
        <circle
          cx="22"
          cy="22"
          r="19"
          fill="none"
          stroke="var(--border-warm)"
          strokeWidth="1.5"
        />
        <motion.circle
          cx="22"
          cy="22"
          r="19"
          fill="none"
          stroke="var(--accent-terracotta)"
          strokeWidth="1.8"
          strokeLinecap="round"
          style={{ pathLength: smoothProgress }}
        />
      </svg>
      <ArrowUp className="relative z-10 w-4 h-4" />
    </motion.button>
  );
}

export function BackToTopStamp() {
  const { scrollTo, isOverlayOpen } = useSmoothScroll();
  const [pastHero, setPastHero] = useState(false);
  const pastHeroRef = useRef(false);

  useEffect(() => {
    let rafId = 0;
    const sync = () => {
      rafId = 0;
      const next = window.scrollY > 460;
      if (next !== pastHeroRef.current) {
        pastHeroRef.current = next;
        setPastHero(next);
      }
    };
    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(sync);
      }
    };
    sync();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const visible = pastHero && !isOverlayOpen;

  return (
    <AnimatePresence>
      {visible && (
        <BackToTopButton
          onClick={() => {
            triggerMicroHaptic(8);
            scrollTo(0);
          }}
        />
      )}
    </AnimatePresence>
  );
}
