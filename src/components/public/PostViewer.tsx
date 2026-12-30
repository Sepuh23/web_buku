"use client";

import {
  useEffect,
  useRef,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { FeedPost } from "@/types/database";
import { useSmoothScroll } from "@/components/SmoothScrollProvider";
import { ContentReaderDispatcher } from "@/components/readers/ContentReaderDispatcher";
import { EDITORIAL_EASE } from "@/components/readers/reader-types";

export interface PostViewerProps {
  post: FeedPost | null;
  direction?: -1 | 1;
  username: string;
  profileUrl?: string;
  avatarUrl: string | null;
  authorName: string;
  isFavorite: boolean;
  onToggleFavorite: (postId: string) => void;
  hasPrevPost: boolean;
  hasNextPost: boolean;
  onPrevPost: () => void;
  onNextPost: () => void;
  onClose: () => void;
}

function subscribeNoop() {
  return () => {};
}

function getClientTrue() {
  return true;
}

function getServerFalse() {
  return false;
}

function getFocusableElements(container: HTMLElement | null): HTMLElement[] {
  if (!container) return [];
  const selector = [
    "a[href]",
    "button:not([disabled])",
    "textarea:not([disabled])",
    "input:not([disabled])",
    "select:not([disabled])",
    '[tabindex]:not([tabindex="-1"])',
  ].join(",");

  return Array.from(container.querySelectorAll<HTMLElement>(selector)).filter(
    (el) => el.offsetParent !== null
  );
}

/**
 * Overlay portal untuk membaca konten dari Feed Suka Cerita.
 * Mendelegasikan 100% tampilan ke ContentReaderDispatcher berdasarkan
 * `post.contentType` eksplisit ("quote" | "short_story" | "novel" | "poetry"),
 * sehingga setiap jenis karya memiliki pengalaman membaca yang benar-benar berbeda.
 */
export function PostViewer({
  post,
  direction = 1,
  authorName,
  isFavorite,
  onToggleFavorite,
  hasPrevPost,
  hasNextPost,
  onPrevPost,
  onNextPost,
  onClose,
}: PostViewerProps) {
  const prefersReduced = useReducedMotion();
  const isMounted = useSyncExternalStore(
    subscribeNoop,
    getClientTrue,
    getServerFalse
  );
  const { stop: stopSmoothScroll, start: startSmoothScroll, setOverlayOpen } =
    useSmoothScroll();

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const isOpen = Boolean(post);

  // Scroll lock aman (kompensasi lebar scrollbar agar layout belakang tidak bergeser)
  useEffect(() => {
    if (!isOpen) return;

    setOverlayOpen(true);
    stopSmoothScroll();

    const prevOverflow = document.body.style.overflow;
    const prevPaddingRight = document.body.style.paddingRight;
    const scrollbarWidth =
      window.innerWidth - document.documentElement.clientWidth;

    document.body.style.overflow = "hidden";
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`;
    }

    return () => {
      document.body.style.overflow = prevOverflow;
      document.body.style.paddingRight = prevPaddingRight;
      setOverlayOpen(false);
      startSmoothScroll();
    };
  }, [isOpen, setOverlayOpen, stopSmoothScroll, startSmoothScroll]);

  // Escape & Focus trap
  const keyHandlerRef = useRef<(e: KeyboardEvent) => void>(() => {});
  useEffect(() => {
    keyHandlerRef.current = (e: KeyboardEvent) => {
      if (!isOpen) return;

      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }

      if (e.key === "Tab") {
        const focusables = getFocusableElements(dialogRef.current);
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey) {
          if (document.activeElement === first) {
            e.preventDefault();
            last.focus();
          }
        } else if (document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const listener = (e: KeyboardEvent) => keyHandlerRef.current(e);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, [isOpen]);

  if (!isMounted) return null;

  const isQuote = post?.contentType === "quote";

  return createPortal(
    <AnimatePresence>
      {post && (
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="post-viewer-heading"
          className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-5 md:p-6"
        >
          {/* Backdrop Gelap Editorial dengan Blur Lembut */}
          <motion.div
            key="post-viewer-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{
              duration: prefersReduced ? 0.12 : 0.28,
              ease: EDITORIAL_EASE,
            }}
            onClick={onClose}
            style={{
              backgroundColor: "rgba(18, 16, 13, 0.62)",
              backdropFilter: "blur(10px)",
              WebkitBackdropFilter: "blur(10px)",
            }}
            className="absolute inset-0 cursor-pointer"
          />

          {/* Panah Navigasi Antar Postingan di Luar Panel (Desktop >= 1024px) */}
          {hasPrevPost && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onPrevPost();
              }}
              aria-label="Postingan sebelumnya"
              className="hidden lg:inline-flex items-center justify-center fixed left-4 xl:left-7 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-[#FCFAF5]/95 text-[#292720] border border-[#D9D0C3] shadow-lg hover:bg-[#FCFAF5] hover:border-terracotta hover:text-terracotta transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          )}

          {hasNextPost && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onNextPost();
              }}
              aria-label="Postingan berikutnya"
              className="hidden lg:inline-flex items-center justify-center fixed right-4 xl:right-7 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-[#FCFAF5]/95 text-[#292720] border border-[#D9D0C3] shadow-lg hover:bg-[#FCFAF5] hover:border-terracotta hover:text-terracotta transition-colors cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          )}

          {/* Wrapper Transisi Konten — Dispatch ke 1 dari 4 Pengalaman Baca */}
          <div className="relative z-10 w-full flex items-center justify-center pointer-events-none">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={post.id}
                initial={
                  prefersReduced
                    ? { opacity: 1 }
                    : isQuote
                      ? { opacity: 0, scale: 0.96 }
                      : { opacity: 0, x: direction * 18 }
                }
                animate={{ opacity: 1, scale: 1, x: 0 }}
                exit={
                  prefersReduced
                    ? { opacity: 0 }
                    : isQuote
                      ? { opacity: 0, scale: 0.97 }
                      : { opacity: 0, x: -direction * 18 }
                }
                transition={{
                  duration: prefersReduced ? 0.12 : 0.28,
                  ease: EDITORIAL_EASE,
                }}
                className="w-full pointer-events-auto"
              >
                <ContentReaderDispatcher
                  variant="overlay"
                  contentType={post.contentType}
                  post={post}
                  authorName={authorName}
                  isFavorite={isFavorite}
                  onToggleFavorite={() => onToggleFavorite(post.id)}
                  onClose={onClose}
                />
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
