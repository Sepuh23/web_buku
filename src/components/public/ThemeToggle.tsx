"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Moon, Sun } from "lucide-react";
import { useSiteTheme } from "@/components/ui/MotionAndThemeRoot";
import { triggerMicroHaptic } from "@/lib/haptics";

export function ThemeToggle() {
  const { theme, toggleTheme } = useSiteTheme();
  const isNight = theme === "night";

  return (
    <button
      type="button"
      onClick={() => {
        triggerMicroHaptic(6);
        toggleTheme();
      }}
      aria-label={
        isNight
          ? "Beralih ke mode kertas siang"
          : "Beralih ke mode membaca malam"
      }
      title={isNight ? "Mode Siang" : "Mode Malam"}
      style={{ borderColor: "var(--nav-util-border)" }}
      className="group inline-flex items-center justify-center gap-1.5 min-w-[38px] h-[36px] px-2.5 rounded-[3px] border bg-transparent hover:bg-[var(--surface-hover)] hover:border-terracotta/55 active:scale-[0.97] text-ink-soft hover:text-ink whitespace-nowrap shrink-0 transition-[background-color,border-color,color] duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta/60"
    >
      <span className="relative inline-flex items-center justify-center w-4 h-4 overflow-hidden shrink-0">
        <AnimatePresence mode="wait" initial={false}>
          {isNight ? (
            <motion.span
              key="sun"
              initial={{ opacity: 0, rotate: -45, scale: 0.85 }}
              animate={{ opacity: 1, rotate: 0, scale: 1 }}
              exit={{ opacity: 0, rotate: 45, scale: 0.85 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="inline-flex items-center justify-center text-terracotta"
            >
              <Sun className="w-[15px] h-[15px] stroke-[1.75]" />
            </motion.span>
          ) : (
            <motion.span
              key="moon"
              initial={{ opacity: 0, rotate: 45, scale: 0.85 }}
              animate={{ opacity: 1, rotate: 0, scale: 1 }}
              exit={{ opacity: 0, rotate: -45, scale: 0.85 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="inline-flex items-center justify-center text-ink-soft group-hover:text-terracotta transition-colors duration-200"
            >
              <Moon className="w-[15px] h-[15px] stroke-[1.75]" />
            </motion.span>
          )}
        </AnimatePresence>
      </span>
      <span className="editorial-meta text-[10px] hidden sm:inline whitespace-nowrap">
        {isNight ? "Siang" : "Malam"}
      </span>
    </button>
  );
}
