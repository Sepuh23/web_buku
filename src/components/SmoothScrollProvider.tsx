"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type Lenis from "lenis";

interface SmoothScrollContextValue {
  stop: () => void;
  start: () => void;
  isOverlayOpen: boolean;
  setOverlayOpen: (open: boolean) => void;
  scrollTo: (
    target: number | string | HTMLElement,
    options?: { offset?: number; immediate?: boolean }
  ) => void;
}

const SmoothScrollContext = createContext<SmoothScrollContextValue>({
  stop: () => {},
  start: () => {},
  isOverlayOpen: false,
  setOverlayOpen: () => {},
  scrollTo: (target) => {
    if (typeof window === "undefined") return;
    if (typeof target === "number") {
      window.scrollTo({ top: target, behavior: "smooth" });
    } else if (typeof target === "string") {
      document.querySelector(target)?.scrollIntoView({ behavior: "smooth" });
    } else if (target instanceof HTMLElement) {
      target.scrollIntoView({ behavior: "smooth" });
    }
  },
});

export function useSmoothScroll() {
  return useContext(SmoothScrollContext);
}

export function SmoothScrollProvider({ children }: { children: ReactNode }) {
  const lenisRef = useRef<Lenis | null>(null);
  const overlayOpenRef = useRef(false);
  const [isOverlayOpen, setIsOverlayOpen] = useState(false);

  useEffect(() => {
    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    const isCoarsePointer = window.matchMedia("(pointer: coarse)").matches;

    // 0 byte Lenis di HP/tablet (pointer: coarse) dan saat prefers-reduced-motion aktif:
    // biarkan native inertial scroll 60-120Hz berjalan murni tanpa download modul Lenis!
    if (prefersReduced || isCoarsePointer) {
      return;
    }

    let cancelled = false;
    let cleanupListeners: (() => void) | null = null;

    const initLenis = async () => {
      try {
        const { default: LenisCtor } = await import("lenis");
        if (cancelled) return;

        const lenis = new LenisCtor({
          lerp: 0.09,
          smoothWheel: true,
          syncTouch: false,
          autoRaf: true,
        });
        lenisRef.current = lenis;

        if (overlayOpenRef.current || document.hidden) {
          lenis.stop();
        }

        const handleAnchorClick = (e: MouseEvent) => {
          const target = e.target as HTMLElement | null;
          const anchor = target?.closest(
            'a[href^="#"]'
          ) as HTMLAnchorElement | null;
          if (!anchor) return;
          const hash = anchor.getAttribute("href");
          if (!hash || hash === "#") return;
          const el = document.querySelector(hash);
          if (el instanceof HTMLElement) {
            e.preventDefault();
            lenis.scrollTo(el, { offset: -72 });
          }
        };

        const handleVisibility = () => {
          if (document.hidden) {
            lenis.stop();
          } else if (!overlayOpenRef.current) {
            lenis.start();
          }
        };

        document.addEventListener("click", handleAnchorClick);
        document.addEventListener("visibilitychange", handleVisibility);

        cleanupListeners = () => {
          document.removeEventListener("click", handleAnchorClick);
          document.removeEventListener("visibilitychange", handleVisibility);
          lenis.destroy();
          lenisRef.current = null;
        };
      } catch {
        // Fallback aman ke native scroll
      }
    };

    // Muat Lenis secara idle setelah first paint agar tidak memblokir LCP/TBT
    let idleId: number | null = null;
    let timeoutId: number | null = null;
    if (typeof window.requestIdleCallback === "function") {
      idleId = window.requestIdleCallback(
        () => {
          void initLenis();
        },
        { timeout: 600 }
      );
    } else {
      timeoutId = window.setTimeout(() => {
        void initLenis();
      }, 160);
    }

    return () => {
      cancelled = true;
      if (idleId !== null && typeof window.cancelIdleCallback === "function") {
        window.cancelIdleCallback(idleId);
      }
      if (timeoutId !== null) {
        window.clearTimeout(timeoutId);
      }
      cleanupListeners?.();
    };
  }, []);

  const stop = useCallback(() => {
    lenisRef.current?.stop();
  }, []);

  const start = useCallback(() => {
    if (!document.hidden) {
      lenisRef.current?.start();
    }
  }, []);

  const setOverlayOpen = useCallback((open: boolean) => {
    overlayOpenRef.current = open;
    setIsOverlayOpen(open);
  }, []);

  const scrollTo = useCallback(
    (
      target: number | string | HTMLElement,
      options?: { offset?: number; immediate?: boolean }
    ) => {
      if (lenisRef.current) {
        lenisRef.current.scrollTo(target, {
          offset: options?.offset ?? 0,
          immediate: options?.immediate ?? false,
        });
        return;
      }
      if (typeof window === "undefined") return;
      if (typeof target === "number") {
        window.scrollTo({
          top: target,
          behavior: options?.immediate ? "auto" : "smooth",
        });
      } else if (typeof target === "string") {
        document
          .querySelector(target)
          ?.scrollIntoView({ behavior: options?.immediate ? "auto" : "smooth" });
      } else if (target instanceof HTMLElement) {
        target.scrollIntoView({
          behavior: options?.immediate ? "auto" : "smooth",
        });
      }
    },
    []
  );

  const contextValue = useMemo(
    () => ({ stop, start, isOverlayOpen, setOverlayOpen, scrollTo }),
    [stop, start, isOverlayOpen, setOverlayOpen, scrollTo]
  );

  return (
    <SmoothScrollContext.Provider value={contextValue}>
      {children}
    </SmoothScrollContext.Provider>
  );
}
