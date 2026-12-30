import type { ContentType, StoryStatus } from "@/types/database";

export interface ReaderChapterItem {
  id: string;
  slug: string;
  title: string;
  partTitle: string;
  chapterOrder: number;
  contentHtml: string;
}

export interface RelatedWorkSummary {
  id: string;
  slug: string;
  title: string;
  categoryName: string;
  categorySlug: string;
  contentType: ContentType;
  coverUrl: string | null;
  synopsis: string;
}

export interface NextPoemSummary {
  slug: string;
  title: string;
  publishedAt: string | null;
}

export interface ReaderWorkPayload {
  id: string;
  slug: string;
  title: string;
  synopsis: string;
  categoryName: string;
  categorySlug: string;
  contentType: ContentType;
  storyStatus: StoryStatus;
  isPoetryFormat: boolean;
  isSample: boolean;
  coverUrl: string | null;
  publishedAt: string | null;
  contentHtml: string;
  chapters: ReaderChapterItem[];
  relatedWorks: RelatedWorkSummary[];
  nextPoem: NextPoemSummary | null;
}

export interface NovelProgressRecord {
  workId: string;
  workSlug: string;
  workTitle: string;
  chapterId: string;
  chapterSlug: string;
  chapterOrder: number;
  chapterTitle: string;
  scrollTop: number;
  chapterPercent: number;
  overallPercent: number;
  completedChapterIds: string[];
  updatedAt: number;
}

export interface ShortStoryBookmarkRecord {
  workId: string;
  workSlug: string;
  workTitle: string;
  bookmarked: boolean;
  scrollTop: number;
  percent: number;
  updatedAt: number;
}

export const EDITORIAL_EASE: [number, number, number, number] = [
  0.22, 1, 0.36, 1,
];

export const NOVEL_PROGRESS_PREFIX = "sc_novel_progress_";
export const LAST_NOVEL_READING_KEY = "sc_last_novel_reading";
export const SHORT_STORY_BOOKMARK_PREFIX = "sc_short_story_bookmark_";
export const SAVED_WORKS_KEY = "sc_saved_works_v1";
export const SAVED_WORKS_EVENT = "suka-cerita:saved-works-change";

export function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&mdash;/gi, "—")
    .replace(/&ndash;/gi, "–")
    .replace(/&ldquo;/gi, "“")
    .replace(/&rdquo;/gi, "”")
    .replace(/&lsquo;/gi, "‘")
    .replace(/&rsquo;/gi, "’");
}

export function stripHtmlToText(html: string): string {
  return decodeHtmlEntities(
    html
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(p|div|h1|h2|h3|h4|blockquote|li)>/gi, "\n\n")
      .replace(/<[^>]+>/g, "")
  )
    .replace(/\r\n/g, "\n")
    .trim();
}

export function estimateReadingMinutesFromHtml(html: string): number {
  const plain = stripHtmlToText(html);
  const words = plain
    .split(/\s+/)
    .map((w) => w.trim())
    .filter(Boolean).length;
  if (words <= 0) return 1;
  return Math.max(1, Math.round(words / 200));
}

/**
 * Mengekstrak bait puisi dengan mempertahankan SETIAP jeda baris (<br>, \n)
 * dan pemisahan antar bait (<p>, \n\n) persis sesuai naskah asli.
 * Tidak pernah menggabungkan larik atau mengubah tanda baca.
 */
export function extractPoetryStanzas(input: string, isHtml: boolean): string[] {
  if (!input.trim()) return [];

  if (!isHtml) {
    return input
      .replace(/\r\n/g, "\n")
      .split(/\n{2,}/)
      .map((stanza) => stanza.replace(/^\n+|\n+$/g, ""))
      .filter((stanza) => stanza.trim().length > 0);
  }

  // Ambil blok <p>/<div>/<blockquote> tanpa menghancurkan <br> di dalamnya
  const withNewlines = input
    .replace(/\r\n/g, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|blockquote|h[1-6]|li)>/gi, "\n\n")
    .replace(/<[^>]+>/g, "");

  return decodeHtmlEntities(withNewlines)
    .split(/\n{2,}/)
    .map((stanza) => stanza.replace(/^\n+|\n+$/g, ""))
    .filter((stanza) => stanza.trim().length > 0);
}

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function plainTextToParagraphHtml(text: string): string {
  const blocks = text
    .replace(/\r\n/g, "\n")
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);
  if (blocks.length === 0) return "";
  return blocks
    .map((b) => `<p>${escapeHtml(b).replace(/\n/g, "<br />")}</p>`)
    .join("\n");
}

export async function shareReadingItem(params: {
  title: string;
  text: string;
  url: string;
}): Promise<"shared" | "copied" | "failed"> {
  if (typeof window === "undefined") return "failed";
  try {
    if (typeof navigator.share === "function") {
      await navigator.share({
        title: params.title,
        text: params.text,
        url: params.url,
      });
      return "shared";
    }
  } catch (err) {
    // Jika pengguna membatalkan share sheet, jangan tampilkan error
    if (err instanceof Error && err.name === "AbortError") {
      return "failed";
    }
  }

  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(params.url);
      return "copied";
    }
  } catch {
    // Fallback textarea
  }

  try {
    const textarea = document.createElement("textarea");
    textarea.value = params.url;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok ? "copied" : "failed";
  } catch {
    return "failed";
  }
}

export function readNovelProgress(workId: string): NovelProgressRecord | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(`${NOVEL_PROGRESS_PREFIX}${workId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<NovelProgressRecord>;
    if (!parsed || typeof parsed.chapterId !== "string") return null;
    return {
      workId: parsed.workId ?? workId,
      workSlug: parsed.workSlug ?? "",
      workTitle: parsed.workTitle ?? "",
      chapterId: parsed.chapterId,
      chapterSlug: parsed.chapterSlug ?? "",
      chapterOrder:
        typeof parsed.chapterOrder === "number" ? parsed.chapterOrder : 1,
      chapterTitle: parsed.chapterTitle ?? "",
      scrollTop: typeof parsed.scrollTop === "number" ? parsed.scrollTop : 0,
      chapterPercent:
        typeof parsed.chapterPercent === "number" ? parsed.chapterPercent : 0,
      overallPercent:
        typeof parsed.overallPercent === "number" ? parsed.overallPercent : 0,
      completedChapterIds: Array.isArray(parsed.completedChapterIds)
        ? parsed.completedChapterIds.filter(
            (id): id is string => typeof id === "string"
          )
        : [],
      updatedAt:
        typeof parsed.updatedAt === "number" ? parsed.updatedAt : Date.now(),
    };
  } catch {
    return null;
  }
}

export function writeNovelProgress(record: NovelProgressRecord): void {
  if (typeof window === "undefined") return;
  try {
    const serialized = JSON.stringify(record);
    window.localStorage.setItem(
      `${NOVEL_PROGRESS_PREFIX}${record.workId}`,
      serialized
    );
    window.localStorage.setItem(LAST_NOVEL_READING_KEY, serialized);
  } catch {
    // Abaikan jika storage terbatas
  }
}

export function readShortStoryBookmark(
  workId: string
): ShortStoryBookmarkRecord | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(
      `${SHORT_STORY_BOOKMARK_PREFIX}${workId}`
    );
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ShortStoryBookmarkRecord>;
    return {
      workId: parsed.workId ?? workId,
      workSlug: parsed.workSlug ?? "",
      workTitle: parsed.workTitle ?? "",
      bookmarked: Boolean(parsed.bookmarked),
      scrollTop: typeof parsed.scrollTop === "number" ? parsed.scrollTop : 0,
      percent: typeof parsed.percent === "number" ? parsed.percent : 0,
      updatedAt:
        typeof parsed.updatedAt === "number" ? parsed.updatedAt : Date.now(),
    };
  } catch {
    return null;
  }
}

export function writeShortStoryBookmark(
  record: ShortStoryBookmarkRecord
): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      `${SHORT_STORY_BOOKMARK_PREFIX}${record.workId}`,
      JSON.stringify(record)
    );
  } catch {
    // Abaikan
  }
}

export function readSavedWorkIds(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(SAVED_WORKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((v): v is string => typeof v === "string")
      : [];
  } catch {
    return [];
  }
}

export function toggleSavedWorkId(id: string): boolean {
  if (typeof window === "undefined") return false;
  const current = readSavedWorkIds();
  const exists = current.includes(id);
  const next = exists ? current.filter((x) => x !== id) : [...current, id];
  try {
    window.localStorage.setItem(SAVED_WORKS_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(SAVED_WORKS_EVENT));
  } catch {
    // Abaikan
  }
  return !exists;
}

export function subscribeSavedWorks(cb: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = () => cb();
  window.addEventListener("storage", handler);
  window.addEventListener(SAVED_WORKS_EVENT, handler);
  return () => {
    window.removeEventListener("storage", handler);
    window.removeEventListener(SAVED_WORKS_EVENT, handler);
  };
}
