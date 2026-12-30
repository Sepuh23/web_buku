import type { FeedInstagramType } from "@/types/database";

export interface ParsedInstagramUrl {
  type: FeedInstagramType;
  shortcode: string;
  permalink: string;
  embedUrl: string;
}

const VALID_HOSTS = new Set([
  "instagram.com",
  "www.instagram.com",
  "m.instagram.com",
  "instagr.am",
]);

const SHORTCODE_RE = /^[A-Za-z0-9_-]{5,40}$/;

/**
 * Validasi & ekstraksi URL Instagram (/p/, /reel/, /reels/, /tv/).
 * Murni tanpa dependensi Node agar aman dipakai di Server maupun Client Component.
 */
export function parseInstagramUrl(rawUrl: string): ParsedInstagramUrl | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  let parsed: URL;
  try {
    parsed = new URL(
      trimmed.startsWith("http://") || trimmed.startsWith("https://")
        ? trimmed
        : `https://${trimmed}`
    );
  } catch {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  if (!VALID_HOSTS.has(host)) return null;

  const segments = parsed.pathname.split("/").filter(Boolean);
  // Dukungan URL profil + shortcode: /username/p/SHORTCODE atau /p/SHORTCODE
  let typeSegment = "";
  let shortcode = "";

  for (let i = 0; i < segments.length - 1; i += 1) {
    const seg = segments[i].toLowerCase();
    if (seg === "p" || seg === "reel" || seg === "reels" || seg === "tv") {
      typeSegment = seg;
      shortcode = segments[i + 1] ?? "";
      break;
    }
  }

  if (!typeSegment || !SHORTCODE_RE.test(shortcode)) {
    return null;
  }

  const normalizedType: FeedInstagramType =
    typeSegment === "reels" ? "reel" : (typeSegment as FeedInstagramType);

  const permalink = `https://www.instagram.com/${normalizedType}/${shortcode}/`;
  const embedUrl = `https://www.instagram.com/${normalizedType}/${shortcode}/embed/captioned/`;

  return {
    type: normalizedType,
    shortcode,
    permalink,
    embedUrl,
  };
}

export function getInstagramEmbedUrl(
  type?: FeedInstagramType,
  shortcode?: string
): string | null {
  if (!type || !shortcode || !SHORTCODE_RE.test(shortcode)) return null;
  return `https://www.instagram.com/${type}/${shortcode}/embed/captioned/`;
}
