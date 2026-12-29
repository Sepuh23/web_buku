"use client";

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
      className="inline-flex items-center justify-center gap-1.5 min-w-[44px] min-h-[44px] md:min-h-[36px] md:min-w-0 px-2.5 py-1.5 rounded-[3px] border border-border-warm bg-paper hover:border-border-strong active:scale-[0.96] text-ink-soft hover:text-ink transition-all cursor-pointer"
    >
      {isNight ? (
        <Sun className="w-[18px] h-[18px] md:w-3.5 md:h-3.5 text-terracotta" />
      ) : (
        <Moon className="w-[18px] h-[18px] md:w-3.5 md:h-3.5 text-terracotta" />
      )}
      <span className="editorial-meta text-[10px] hidden sm:inline">
        {isNight ? "Siang" : "Malam"}
      </span>
    </button>
  );
}
