"use client";

import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { MotionConfig } from "framer-motion";

export type SiteTheme = "warm" | "night";

const SITE_THEME_KEY = "suka_cerita_site_theme_v1";
const SITE_THEME_EVENT = "suka-cerita:site-theme-change";

function getSiteThemeSnapshot(): SiteTheme {
  if (typeof window === "undefined") return "warm";
  try {
    const stored = window.localStorage.getItem(SITE_THEME_KEY);
    return stored === "night" || stored === "dark" ? "night" : "warm";
  } catch {
    return "warm";
  }
}

function getServerSiteThemeSnapshot(): SiteTheme {
  return "warm";
}

function subscribeSiteTheme(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = () => callback();
  window.addEventListener("storage", handler);
  window.addEventListener(SITE_THEME_EVENT, handler);
  return () => {
    window.removeEventListener("storage", handler);
    window.removeEventListener(SITE_THEME_EVENT, handler);
  };
}

export function setSiteTheme(next: SiteTheme) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SITE_THEME_KEY, next === "night" ? "dark" : "warm");
  } catch {
    // Abaikan jika penyimpanan lokal dibatasi
  }
  if (next === "night") {
    document.documentElement.setAttribute("data-theme", "dark");
  } else {
    document.documentElement.removeAttribute("data-theme");
  }
  window.dispatchEvent(new Event(SITE_THEME_EVENT));
}

export function useSiteTheme() {
  const theme = useSyncExternalStore(
    subscribeSiteTheme,
    getSiteThemeSnapshot,
    getServerSiteThemeSnapshot
  );

  const toggleTheme = () => {
    setSiteTheme(theme === "warm" ? "night" : "warm");
  };

  return { theme, toggleTheme, setTheme: setSiteTheme };
}

export function MotionAndThemeRoot({ children }: { children: ReactNode }) {
  const { theme } = useSiteTheme();

  useEffect(() => {
    if (theme === "night") {
      document.documentElement.setAttribute("data-theme", "dark");
    } else {
      document.documentElement.removeAttribute("data-theme");
    }
  }, [theme]);

  // Jeda otomatis seluruh animasi CSS latar belakang saat tab tidak aktif
  useEffect(() => {
    const syncTabVisibility = () => {
      if (document.hidden) {
        document.documentElement.setAttribute("data-tab-hidden", "true");
      } else {
        document.documentElement.removeAttribute("data-tab-hidden");
      }
    };
    syncTabVisibility();
    document.addEventListener("visibilitychange", syncTabVisibility);
    return () =>
      document.removeEventListener("visibilitychange", syncTabVisibility);
  }, []);

  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
