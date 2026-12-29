"use client";

import { useId, useRef, useState } from "react";
import { motion } from "framer-motion";
import { triggerMicroHaptic } from "@/lib/haptics";
import { useActiveVisibility } from "@/lib/use-active-visibility";

export function RotatingLiterarySeal({
  className = "w-20 h-20 sm:w-24 sm:h-24",
}: {
  className?: string;
}) {
  const uid = useId().replace(/:/g, "");
  const circleId = `seal-path-${uid}`;
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const isActive = useActiveVisibility(btnRef);
  const [spinSteps, setSpinSteps] = useState(0);

  function handleStampTap() {
    triggerMicroHaptic(8);
    setSpinSteps((prev) => prev + 1);
  }

  return (
    <motion.button
      ref={btnRef}
      type="button"
      onClick={handleStampTap}
      whileTap={{ scale: 0.9 }}
      animate={{ rotate: spinSteps * 90 }}
      transition={{ type: "spring", stiffness: 260, damping: 20 }}
      data-anim-paused={isActive ? undefined : "true"}
      aria-label="Putar stempel edisi perdana Suka Cerita"
      title="Ketuk stempel edisi"
      className={`relative select-none text-ink/65 hover:text-terracotta transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta rounded-full ${className}`}
    >
      {/* Teks lingkar berputar 24 detik di elemen terpisah dari motion.button; otomatis paused saat offscreen/hidden */}
      <svg
        viewBox="0 0 120 120"
        className="w-full h-full seal-spin-slow"
        fill="none"
        aria-hidden="true"
      >
        <defs>
          <path
            id={circleId}
            d="M 60, 60 m -44, 0 a 44,44 0 1,1 88,0 a 44,44 0 1,1 -88,0"
          />
        </defs>
        <circle
          cx="60"
          cy="60"
          r="54"
          stroke="currentColor"
          strokeWidth="0.7"
          strokeOpacity="0.35"
        />
        <circle
          cx="60"
          cy="60"
          r="34"
          stroke="currentColor"
          strokeWidth="0.7"
          strokeOpacity="0.3"
        />
        <text
          fill="currentColor"
          fontSize="7.4"
          letterSpacing="2.35"
          className="font-mono uppercase"
        >
          <textPath href={`#${circleId}`} startOffset="0%">
            EDISI PERDANA • SUKA CERITA • AHMAD FAREL •
          </textPath>
        </text>
      </svg>

      {/* Simbol pena cetak tipis di tengah */}
      <span
        aria-hidden="true"
        className="absolute inset-0 flex items-center justify-center text-terracotta"
      >
        <svg viewBox="0 0 28 28" className="w-5 h-5 sm:w-6 sm:h-6" fill="none">
          <path
            d="M14 4L19 15L14 23L9 15L14 4Z"
            stroke="currentColor"
            strokeWidth="1.25"
            strokeLinejoin="round"
          />
          <path
            d="M14 4V13.5"
            stroke="currentColor"
            strokeWidth="1.1"
            strokeLinecap="round"
          />
          <circle cx="14" cy="14.5" r="1.4" fill="currentColor" />
        </svg>
      </span>
    </motion.button>
  );
}
