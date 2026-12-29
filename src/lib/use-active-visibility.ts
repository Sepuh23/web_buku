"use client";

import { useEffect, useState, type RefObject } from "react";

/**
 * Mengembalikan `true` hanya ketika elemen berada di dalam viewport (IntersectionObserver)
 * DAN tab browser sedang aktif (document.visibilityState === "visible").
 * Dipakai untuk menjeda animasi idle (partikel, ticker, seal, floating, auto-cycle)
 * agar tidak membuang CPU/GPU saat offscreen atau tab di latar belakang.
 */
export function useActiveVisibility(
  ref: RefObject<Element | null>,
  rootMargin = "120px"
): boolean {
  const [inView, setInView] = useState(true);
  const [tabVisible, setTabVisible] = useState(true);

  useEffect(() => {
    const syncVisibility = () => {
      setTabVisible(!document.hidden);
    };
    syncVisibility();
    document.addEventListener("visibilitychange", syncVisibility);

    const node = ref.current;
    if (!node || typeof IntersectionObserver === "undefined") {
      return () => {
        document.removeEventListener("visibilitychange", syncVisibility);
      };
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          setInView(entry.isIntersecting);
        }
      },
      { rootMargin, threshold: 0 }
    );
    observer.observe(node);

    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", syncVisibility);
    };
  }, [ref, rootMargin]);

  return inView && tabVisible;
}
