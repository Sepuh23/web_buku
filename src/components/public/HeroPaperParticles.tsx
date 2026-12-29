"use client";

import { useRef, type CSSProperties } from "react";
import { useActiveVisibility } from "@/lib/use-active-visibility";

interface ParticleSpec {
  id: number;
  kind: "paper" | "leaf";
  left: string;
  size: number;
  dur: string;
  delay: string;
  sway: string;
  opacity: number;
  desktopOnly?: boolean;
  tint: string;
}

// 11 partikel di desktop, 5 partikel ringan di HP (desktopOnly: true pada 6 lainnya)
const PARTICLES: ParticleSpec[] = [
  { id: 1, kind: "paper", left: "7%", size: 11, dur: "19s", delay: "-2s", sway: "18px", opacity: 0.26, tint: "#E5D8C3" },
  { id: 2, kind: "leaf", left: "21%", size: 14, dur: "24s", delay: "-11s", sway: "-20px", opacity: 0.22, tint: "#A84A2F" },
  { id: 3, kind: "paper", left: "32%", size: 10, dur: "20s", delay: "-6s", sway: "18px", opacity: 0.22, desktopOnly: true, tint: "#EFE6D6" },
  { id: 4, kind: "leaf", left: "44%", size: 13, dur: "26s", delay: "-16s", sway: "-18px", opacity: 0.2, tint: "#5E544A" },
  { id: 5, kind: "paper", left: "54%", size: 11, dur: "18s", delay: "-4s", sway: "22px", opacity: 0.24, desktopOnly: true, tint: "#E5D8C3" },
  { id: 6, kind: "leaf", left: "63%", size: 15, dur: "27s", delay: "-9s", sway: "-24px", opacity: 0.21, desktopOnly: true, tint: "#8B6A3A" },
  { id: 7, kind: "paper", left: "73%", size: 12, dur: "21s", delay: "-14s", sway: "16px", opacity: 0.23, tint: "#EFE6D6" },
  { id: 8, kind: "leaf", left: "82%", size: 14, dur: "20s", delay: "-7s", sway: "-18px", opacity: 0.24, desktopOnly: true, tint: "#A84A2F" },
  { id: 9, kind: "paper", left: "89%", size: 10, dur: "25s", delay: "-19s", sway: "18px", opacity: 0.22, desktopOnly: true, tint: "#E5D8C3" },
  { id: 10, kind: "leaf", left: "92%", size: 13, dur: "22s", delay: "-5s", sway: "-16px", opacity: 0.21, tint: "#3B5552" },
  { id: 11, kind: "paper", left: "14%", size: 9, dur: "28s", delay: "-18s", sway: "20px", opacity: 0.18, desktopOnly: true, tint: "#EFE6D6" },
];

export function HeroPaperParticles() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const isActive = useActiveVisibility(containerRef);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      data-anim-paused={isActive ? undefined : "true"}
      style={{ contain: "layout style paint" }}
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
    >
      {PARTICLES.map((p) => {
        const style = {
          left: p.left,
          "--p-dur": p.dur,
          "--p-delay": p.delay,
          "--p-sway": p.sway,
          "--p-opacity": String(p.opacity),
        } as CSSProperties;

        return (
          <span
            key={p.id}
            style={style}
            className={`paper-particle-item absolute top-0 ${
              p.desktopOnly ? "hidden sm:block" : "block"
            }`}
          >
            {p.kind === "paper" ? (
              <span
                style={{
                  width: p.size,
                  height: Math.round(p.size * 1.35),
                  backgroundColor: p.tint,
                }}
                className="block rounded-[1px] border border-[#1E1A16]/15"
              />
            ) : (
              <svg
                width={p.size}
                height={p.size}
                viewBox="0 0 24 24"
                fill="none"
                style={{ color: p.tint }}
              >
                <path
                  d="M4 20C6 11 12 6 20 4C18 12 13 18 4 20Z"
                  fill="currentColor"
                  fillOpacity="0.45"
                  stroke="currentColor"
                  strokeWidth="1.2"
                />
                <path
                  d="M4 20L15 9"
                  stroke="currentColor"
                  strokeWidth="1"
                  strokeLinecap="round"
                />
              </svg>
            )}
          </span>
        );
      })}
    </div>
  );
}
