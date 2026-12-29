export type ReaderTheme = "light" | "sepia" | "dark";
export type ReaderFontSize = "sm" | "base" | "lg" | "xl";

export interface ReaderPreferences {
  theme: ReaderTheme;
  fontSize: ReaderFontSize;
}

export interface WorkReadingProgress {
  workSlug: string;
  chapterSlug?: string;
  chapterTitle?: string;
  scrollPercent: number;
  updatedAt: string;
}

const PREFS_KEY = "suka_cerita_reader_prefs_v1";
const PROGRESS_PREFIX = "suka_cerita_progress_v1_";
const PREFS_EVENT = "suka-cerita:prefs-change";
const PROGRESS_EVENT = "suka-cerita:progress-change";

export const DEFAULT_READER_PREFS: ReaderPreferences = {
  theme: "light",
  fontSize: "base",
};

const DEFAULT_PREFS_RAW = JSON.stringify(DEFAULT_READER_PREFS);

export function parseReaderPreferences(raw: string | null): ReaderPreferences {
  if (!raw) return DEFAULT_READER_PREFS;
  try {
    const parsed = JSON.parse(raw) as Partial<ReaderPreferences>;
    const theme: ReaderTheme =
      parsed.theme === "sepia" || parsed.theme === "dark" || parsed.theme === "light"
        ? parsed.theme
        : "light";
    const fontSize: ReaderFontSize =
      parsed.fontSize === "sm" ||
      parsed.fontSize === "base" ||
      parsed.fontSize === "lg" ||
      parsed.fontSize === "xl"
        ? parsed.fontSize
        : "base";
    return { theme, fontSize };
  } catch {
    return DEFAULT_READER_PREFS;
  }
}

export function getReaderPreferencesRawSnapshot(): string {
  if (typeof window === "undefined") return DEFAULT_PREFS_RAW;
  try {
    return window.localStorage.getItem(PREFS_KEY) ?? DEFAULT_PREFS_RAW;
  } catch {
    return DEFAULT_PREFS_RAW;
  }
}

export function getReaderPreferencesServerSnapshot(): string {
  return DEFAULT_PREFS_RAW;
}

export function subscribeReaderPreferences(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = () => callback();
  window.addEventListener("storage", handler);
  window.addEventListener(PREFS_EVENT, handler);
  return () => {
    window.removeEventListener("storage", handler);
    window.removeEventListener(PREFS_EVENT, handler);
  };
}

export function saveReaderPreferences(prefs: ReaderPreferences): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    window.dispatchEvent(new Event(PREFS_EVENT));
  } catch {
    // Abaikan jika penyimpanan lokal dibatasi browser
  }
}

export function getWorkProgressRawSnapshot(workSlug: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(`${PROGRESS_PREFIX}${workSlug}`);
  } catch {
    return null;
  }
}

export function subscribeWorkProgress(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = () => callback();
  window.addEventListener("storage", handler);
  window.addEventListener(PROGRESS_EVENT, handler);
  return () => {
    window.removeEventListener("storage", handler);
    window.removeEventListener(PROGRESS_EVENT, handler);
  };
}

export function parseWorkProgress(raw: string | null): WorkReadingProgress | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as WorkReadingProgress;
    if (!parsed || typeof parsed.scrollPercent !== "number") return null;
    return parsed;
  } catch {
    return null;
  }
}

export function loadWorkProgress(workSlug: string): WorkReadingProgress | null {
  return parseWorkProgress(getWorkProgressRawSnapshot(workSlug));
}

export function saveWorkProgress(progress: WorkReadingProgress): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      `${PROGRESS_PREFIX}${progress.workSlug}`,
      JSON.stringify(progress)
    );
    window.dispatchEvent(new Event(PROGRESS_EVENT));
  } catch {
    // Abaikan jika penyimpanan lokal penuh/dibatasi
  }
}
