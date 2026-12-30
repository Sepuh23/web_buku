"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, ExternalLink, Pause, X } from "lucide-react";
import type { FeedHighlightGroup, FeedPost } from "@/types/database";
import { useSmoothScroll } from "@/components/SmoothScrollProvider";
import { formatIndonesianDate } from "@/lib/slug";

interface FeedStoryViewerProps {
  group: FeedHighlightGroup;
  posts: FeedPost[];
  username: string;
  avatarUrl: string | null;
  authorName: string;
  onClose: () => void;
  onOpenPostDetail: (post: FeedPost) => void;
}

const STORY_DURATION_MS = 5600;

function getAccentBg(accent?: string): string {
  switch (accent) {
    case "slate":
      return "bg-[#344E51] text-[#F7F3EC]";
    case "ochre":
      return "bg-[#7F6330] text-[#F7F3EC]";
    default:
      return "bg-[#9C3B26] text-[#F7F3EC]";
  }
}

export function FeedStoryViewer({
  group,
  posts,
  username,
  avatarUrl,
  authorName,
  onClose,
  onOpenPostDetail,
}: FeedStoryViewerProps) {
  const { stop, start, setOverlayOpen } = useSmoothScroll();
  const [index, setIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const holdTimerRef = useRef<number | null>(null);
  const heldRef = useRef(false);

  const current = posts[index] ?? posts[0];

  const goNext = useCallback(() => {
    if (index < posts.length - 1) {
      setIndex((i) => i + 1);
    } else {
      onClose();
    }
  }, [index, posts.length, onClose]);

  const goPrev = useCallback(() => {
    setIndex((i) => Math.max(0, i - 1));
  }, []);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    stop();
    setOverlayOpen(true);
    return () => {
      document.body.style.overflow = prevOverflow;
      start();
      setOverlayOpen(false);
    };
  }, [stop, start, setOverlayOpen]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") goNext();
      else if (e.key === "ArrowLeft") goPrev();
      else if (e.key === " ") {
        e.preventDefault();
        setIsPaused((p) => !p);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, goNext, goPrev]);

  useEffect(() => {
    if (isPaused) return;
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (reduced) return;

    const timer = window.setTimeout(goNext, STORY_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [index, isPaused, goNext]);

  if (!current) return null;

  const firstSlide = current.slides[0];
  const visualUrl = current.coverImageUrl || firstSlide?.imageUrl;

  function handlePointerDown() {
    heldRef.current = false;
    holdTimerRef.current = window.setTimeout(() => {
      heldRef.current = true;
      setIsPaused(true);
    }, 180);
  }

  function handlePointerUp(e: React.PointerEvent<HTMLDivElement>) {
    if (holdTimerRef.current) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    if (heldRef.current) {
      heldRef.current = false;
      setIsPaused(false);
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = (e.clientX - rect.left) / rect.width;
    if (ratio < 0.35) {
      goPrev();
    } else {
      goNext();
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.22 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-[6px] sm:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Sorotan ${group}`}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.96 }}
        transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="relative w-full h-[100dvh] sm:h-auto sm:aspect-[9/16] sm:max-h-[88vh] sm:max-w-[400px] sm:rounded-[6px] overflow-hidden bg-[#161412] text-[#ECE5D8] flex flex-col justify-between select-none shadow-[var(--shadow-paper)]"
      >
        {/* Background Media atau Kartu Tipografi Editorial */}
        <div
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
          onPointerCancel={() => setIsPaused(false)}
          className="absolute inset-0 cursor-pointer"
        >
          {visualUrl ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={visualUrl}
                alt={firstSlide?.alt || current.caption || group}
                className="w-full h-full object-cover"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-b from-black/60 via-black/15 to-black/80"
              />
            </>
          ) : (
            <div
              className={`w-full h-full flex flex-col justify-center px-8 py-20 ${getAccentBg(
                current.accent
              )}`}
            >
              <div className="space-y-4 max-w-[28ch] mx-auto text-center">
                <p className="font-mono text-[10px] uppercase tracking-[0.18em] opacity-80">
                  {firstSlide?.sublabel || `Sorotan · ${group}`}
                </p>
                <p className="font-serif italic text-[1.65rem] leading-[1.35] whitespace-pre-line">
                  “{firstSlide?.quoteText || current.caption}”
                </p>
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] opacity-75 pt-2">
                  Suka Cerita · {authorName}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Baris Atas: Progress Bars + Header Mini + Tutup */}
        <div className="relative z-20 px-3.5 pt-[calc(0.85rem+env(safe-area-inset-top))] sm:pt-3.5 space-y-3 pointer-events-none">
          <div className="flex gap-1.5">
            {posts.map((p, idx) => (
              <div
                key={p.id}
                className="h-[2px] flex-1 bg-white/25 overflow-hidden rounded-full"
              >
                {idx < index ? (
                  <div className="h-full w-full bg-[#F7F3EC]" />
                ) : idx === index ? (
                  <div
                    key={`${p.id}-${index}`}
                    data-paused={isPaused ? "true" : undefined}
                    style={
                      {
                        "--story-dur": `${STORY_DURATION_MS}ms`,
                      } as React.CSSProperties
                    }
                    className="h-full w-full bg-[#F7F3EC] story-progress-bar"
                  />
                ) : null}
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between gap-2 pointer-events-auto">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-full overflow-hidden border border-white/30 bg-[#282420] flex items-center justify-center shrink-0">
                {avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={avatarUrl}
                    alt={username}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="font-serif text-xs font-semibold text-[#F7F3EC]">
                    SC
                  </span>
                )}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-medium text-[#F7F3EC] truncate">
                  {group} · {username}
                </p>
                <p className="font-mono text-[10px] text-white/70">
                  {formatIndonesianDate(current.publishedAt)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              {isPaused && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[4px] bg-black/50 font-mono text-[10px] text-white/90">
                  <Pause className="w-2.5 h-2.5" />
                  Jeda
                </span>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup sorotan"
                className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-black/35 hover:bg-black/55 text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Footer Story: Cuplikan Caption & Aksi */}
        <div className="relative z-20 px-4 pt-6 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:pb-4 bg-gradient-to-t from-black/85 via-black/45 to-transparent space-y-3">
          {visualUrl && current.caption && (
            <p className="text-xs sm:text-sm text-[#F7F3EC]/95 leading-relaxed line-clamp-3">
              {current.caption}
            </p>
          )}

          <div className="flex items-center justify-between gap-2">
            {current.linkedWorkSlug ? (
              <Link
                href={`/baca/${current.linkedWorkSlug}`}
                onClick={onClose}
                className="flex-1 inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 rounded-[4px] bg-[#F7F3EC] text-[#1D1B18] hover:bg-white text-xs font-medium transition-colors"
              >
                <span>Baca Naskah Lengkap</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenPostDetail(current);
                }}
                className="flex-1 inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 rounded-[4px] bg-[#F7F3EC] text-[#1D1B18] hover:bg-white text-xs font-medium transition-colors cursor-pointer"
              >
                <span>Lihat Detail Postingan</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}

            {current.permalink && (
              <a
                href={current.permalink}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Buka di Instagram"
                className="inline-flex items-center justify-center w-[42px] h-[42px] rounded-[4px] border border-white/25 bg-black/40 hover:bg-black/60 text-white transition-colors shrink-0"
              >
                <ExternalLink className="w-4 h-4" />
              </a>
            )}
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
