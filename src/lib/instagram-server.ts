import dns from "dns/promises";
import net from "net";
import { getDb } from "@/lib/db";
import { parseInstagramUrl, type ParsedInstagramUrl } from "@/lib/instagram-url";
import { optimizeAndSaveImage } from "@/lib/media-optimizer";
import { sanitizeInstagramEmbedHtml, sanitizePlainText } from "@/lib/sanitize";
import type { FeedMediaType, FeedSlide } from "@/types/database";

const MAX_REMOTE_IMAGE_BYTES = 6 * 1024 * 1024; // 6 MB
const OEMBED_TIMEOUT_MS = 8000;
const OEMBED_MAX_RETRIES = 2;
const IMPORT_CACHE_TTL_MS = 30 * 60 * 1000; // 30 menit
const META_OEMBED_ENDPOINT = "https://graph.facebook.com/v27.0/instagram_oembed";

const ALLOWED_CDN_HOST_SUFFIXES = [
  ".cdninstagram.com",
  ".fbcdn.net",
  ".instagram.com",
];

export type InstagramImportErrorCode =
  | "ok"
  | "invalid_url"
  | "private_post"
  | "deleted_post"
  | "api_error"
  | "rate_limited";

export interface InstagramOembedResult {
  ok: boolean;
  errorCode: InstagramImportErrorCode;
  parsed?: ParsedInstagramUrl;
  embedHtml?: string;
  coverImageUrl?: string;
  thumbnailUrl?: string;
  width?: number;
  height?: number;
  title?: string;
  caption?: string;
  authorName?: string;
  usedOembed: boolean;
  cached?: boolean;
  notice?: string;
  error?: string;
}

export interface InstagramConnectionStatus {
  hasGraphToken: boolean;
  hasOembedToken: boolean;
  modeLabel: string;
}

// ============================================================================
// RATE LIMITER PER-ADMIN (SLIDING WINDOW IN-MEMORY)
// ============================================================================

const rateLimitBuckets = new Map<string, number[]>();

export function checkAdminInstagramRateLimit(
  bucketKey: string,
  maxRequests = 20,
  windowMs = 60_000
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const timestamps = (rateLimitBuckets.get(bucketKey) ?? []).filter(
    (t) => now - t < windowMs
  );

  if (timestamps.length >= maxRequests) {
    const oldest = timestamps[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
    rateLimitBuckets.set(bucketKey, timestamps);
    return { allowed: false, retryAfterSec };
  }

  timestamps.push(now);
  rateLimitBuckets.set(bucketKey, timestamps);
  return { allowed: true, retryAfterSec: 0 };
}

// ============================================================================
// SSRF PROTECTION — BLOKIR IP PRIVAT / LOOPBACK / LINK-LOCAL / NON-HTTPS
// ============================================================================

function isPrivateOrReservedIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split(".").map((n) => Number.parseInt(n, 10));
    if (parts.length !== 4) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true; // link-local / cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true; // RFC1918
    if (a === 192 && b === 168) return true; // RFC1918
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
    if (a >= 224) return true; // multicast/reserved
    return false;
  }

  if (net.isIPv6(ip)) {
    const normalized = ip.toLowerCase();
    if (
      normalized === "::1" ||
      normalized === "::" ||
      normalized.startsWith("fc") ||
      normalized.startsWith("fd") ||
      normalized.startsWith("fe80:") ||
      normalized.startsWith("::ffff:127.") ||
      normalized.startsWith("::ffff:10.") ||
      normalized.startsWith("::ffff:192.168.") ||
      normalized.startsWith("::ffff:169.254.")
    ) {
      return true;
    }
    return false;
  }

  return true;
}

async function assertSafeCdnImageUrl(rawUrl: string): Promise<URL | null> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return null;
  }

  if (parsed.protocol !== "https:") return null;
  if (parsed.username || parsed.password) return null;
  if (parsed.port && parsed.port !== "443") return null;

  const host = parsed.hostname.toLowerCase();
  if (net.isIP(host)) return null;

  const isAllowedCdn = ALLOWED_CDN_HOST_SUFFIXES.some(
    (suffix) => host.endsWith(suffix) || host === suffix.slice(1)
  );
  if (!isAllowedCdn) return null;

  try {
    const resolved = await dns.lookup(host, { all: true });
    if (!resolved || resolved.length === 0) return null;
    for (const addr of resolved) {
      if (isPrivateOrReservedIp(addr.address)) {
        return null;
      }
    }
    return parsed;
  } catch {
    return null;
  }
}

export function getInstagramConnectionStatus(): InstagramConnectionStatus {
  const hasGraphToken = Boolean(process.env.INSTAGRAM_ACCESS_TOKEN?.trim());
  const hasOembedToken = Boolean(
    process.env.META_OEMBED_ACCESS_TOKEN?.trim() ||
      process.env.INSTAGRAM_OEMBED_TOKEN?.trim()
  );

  return {
    hasGraphToken,
    hasOembedToken,
    modeLabel: hasGraphToken
      ? "Terhubung (Instagram Graph API)"
      : hasOembedToken
        ? "Terhubung (Meta oEmbed v27.0)"
        : "Mode Hybrid (Manual + URL Import)",
  };
}

/**
 * Mengunduh gambar dari CDN resmi Meta/Instagram (dengan perlindungan SSRF),
 * lalu mengoptimalkannya lewat sharp menjadi WebP + AVIF + thumbnail 480px.
 */
export async function cacheRemoteImageToUploads(remoteUrl: string): Promise<{
  url: string;
  thumbnailUrl: string;
  width: number;
  height: number;
} | null> {
  if (!remoteUrl) return null;

  const safeUrl = await assertSafeCdnImageUrl(remoteUrl);
  if (!safeUrl) return null;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10_000);
    const res = await fetch(safeUrl.toString(), {
      signal: controller.signal,
      redirect: "error",
      headers: {
        "User-Agent": "SukaCerita-Editorial-Cache/2.0",
      },
      cache: "no-store",
    });
    clearTimeout(timeout);

    if (!res.ok) return null;

    const contentLength = Number(res.headers.get("content-length") ?? "0");
    if (contentLength > MAX_REMOTE_IMAGE_BYTES) return null;

    const buffer = Buffer.from(await res.arrayBuffer());
    if (buffer.length <= 0 || buffer.length > MAX_REMOTE_IMAGE_BYTES) {
      return null;
    }

    const optimized = await optimizeAndSaveImage(buffer, {
      prefix: "ig",
      maxWidth: 1200,
      thumbWidth: 480,
      generateAvif: true,
    });

    return {
      url: optimized.url,
      thumbnailUrl: optimized.thumbnailUrl,
      width: optimized.width,
      height: optimized.height,
    };
  } catch {
    return null;
  }
}

// ============================================================================
// CACHE HASIL IMPORT DI SQLITE (MENGHINDARI REQUEST BERULANG KE META API)
// ============================================================================

function readImportCache(sourceUrl: string): InstagramOembedResult | null {
  try {
    const db = getDb();
    const row = db
      .prepare(
        `SELECT payload_json, expires_at FROM instagram_import_cache WHERE source_url = ?`
      )
      .get(sourceUrl) as
      | { payload_json: string; expires_at: string }
      | undefined;

    if (!row) return null;
    if (Date.parse(row.expires_at) <= Date.now()) {
      db.prepare(`DELETE FROM instagram_import_cache WHERE source_url = ?`).run(
        sourceUrl
      );
      return null;
    }

    const parsed = JSON.parse(row.payload_json) as InstagramOembedResult;
    return { ...parsed, cached: true };
  } catch {
    return null;
  }
}

function writeImportCache(
  sourceUrl: string,
  result: InstagramOembedResult
): void {
  try {
    const db = getDb();
    const now = new Date();
    const expires = new Date(now.getTime() + IMPORT_CACHE_TTL_MS);
    db.prepare(
      `INSERT INTO instagram_import_cache (source_url, payload_json, status_code, expires_at, updated_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(source_url) DO UPDATE SET
         payload_json = excluded.payload_json,
         status_code = excluded.status_code,
         expires_at = excluded.expires_at,
         updated_at = excluded.updated_at`
    ).run(
      sourceUrl,
      JSON.stringify(result),
      result.errorCode,
      expires.toISOString(),
      now.toISOString()
    );
  } catch {
    // Abaikan kegagalan cache
  }
}

// ============================================================================
// FETCH META OEMBED API v27.0 + RETRY TERBATAS + 5-WAY ERROR CLASSIFICATION
// ============================================================================

async function fetchWithTimeoutAndRetry(
  url: string,
  maxRetries = OEMBED_MAX_RETRIES
): Promise<Response> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), OEMBED_TIMEOUT_MS);
    try {
      const res = await fetch(url, {
        signal: controller.signal,
        redirect: "error",
        cache: "no-store",
      });
      clearTimeout(timeout);

      // Hanya retry untuk 5xx atau 429; jangan retry 400/401/403/404
      if (res.status < 500 && res.status !== 429) {
        return res;
      }
      if (attempt === maxRetries) return res;
    } catch (err) {
      clearTimeout(timeout);
      lastError = err;
      if (attempt === maxRetries) throw err;
    }
    const backoffMs = 400 * (attempt + 1);
    await new Promise((r) => setTimeout(r, backoffMs));
  }
  throw lastError instanceof Error
    ? lastError
    : new Error("Meta oEmbed request failed");
}

function classifyMetaOembedError(
  httpStatus: number,
  errorPayload?: {
    message?: string;
    code?: number;
    error_subcode?: number;
  }
): { errorCode: InstagramImportErrorCode; message: string } {
  const rawMsg = (errorPayload?.message ?? "").toLowerCase();
  const code = errorPayload?.code;
  const subcode = errorPayload?.error_subcode;

  // Postingan dihapus atau tidak ditemukan
  if (
    httpStatus === 404 ||
    code === 24 ||
    rawMsg.includes("does not exist") ||
    rawMsg.includes("not found") ||
    rawMsg.includes("deleted") ||
    rawMsg.includes("cannot be found")
  ) {
    return {
      errorCode: "deleted_post",
      message: "Postingan tidak ditemukan atau sudah dihapus.",
    };
  }

  // Postingan atau akun bersifat privat / dibatasi izin
  if (
    httpStatus === 403 ||
    code === 10 ||
    code === 200 ||
    subcode === 2207026 ||
    rawMsg.includes("private") ||
    rawMsg.includes("not public") ||
    rawMsg.includes("privacy") ||
    rawMsg.includes("restricted")
  ) {
    return {
      errorCode: "private_post",
      message:
        "Postingan tidak dapat diakses karena akun atau konten bersifat privat.",
    };
  }

  // Kegagalan API / token / jaringan — JANGAN anggap semua error sebagai akun privat!
  return {
    errorCode: "api_error",
    message:
      "Konten belum dapat diimpor. Silakan coba kembali atau gunakan input manual.",
  };
}

/**
 * Mengambil metadata & official HTML embed dari endpoint resmi Meta:
 * https://graph.facebook.com/v27.0/instagram_oembed
 *
 * Tanpa scraping HTML Instagram, tanpa private API, dan selalu menyediakan
 * klasifikasi error presisi agar admin bisa memakai fallback input manual.
 */
export async function fetchInstagramOembedMetadata(
  rawUrl: string,
  options?: { bypassCache?: boolean }
): Promise<InstagramOembedResult> {
  const parsed = parseInstagramUrl(rawUrl);
  if (!parsed) {
    return {
      ok: false,
      errorCode: "invalid_url",
      usedOembed: false,
      error: "URL Instagram tidak valid.",
    };
  }

  if (!options?.bypassCache) {
    const cached = readImportCache(parsed.permalink);
    if (cached) return cached;
  }

  const oembedToken =
    process.env.META_OEMBED_ACCESS_TOKEN?.trim() ||
    process.env.INSTAGRAM_OEMBED_TOKEN?.trim();

  if (!oembedToken) {
    // Tetap validasi URL resmi & kembalikan error api_error yang jujur agar UI menawarkan input manual / referensi embed resmi
    return {
      ok: false,
      errorCode: "api_error",
      parsed,
      usedOembed: false,
      error:
        "Konten belum dapat diimpor. Silakan coba kembali atau gunakan input manual.",
      notice:
        "META_OEMBED_ACCESS_TOKEN belum dikonfigurasi di server (.env.local). Anda tetap bisa menyimpan referensi URL ini atau menggunakan input manual.",
    };
  }

  const endpoint = `${META_OEMBED_ENDPOINT}?url=${encodeURIComponent(
    parsed.permalink
  )}&omitscript=true&access_token=${encodeURIComponent(oembedToken)}`;

  try {
    const res = await fetchWithTimeoutAndRetry(endpoint);
    const data = (await res.json().catch(() => ({}))) as {
      title?: string;
      author_name?: string;
      thumbnail_url?: string;
      html?: string;
      error?: {
        message?: string;
        code?: number;
        error_subcode?: number;
      };
    };

    if (!res.ok || data.error) {
      const classified = classifyMetaOembedError(res.status, data.error);
      const failureResult: InstagramOembedResult = {
        ok: false,
        errorCode: classified.errorCode,
        parsed,
        usedOembed: false,
        error: classified.message,
      };
      // Cache error deterministik (private/deleted) sebentar agar tidak boros kuota
      if (
        classified.errorCode === "private_post" ||
        classified.errorCode === "deleted_post"
      ) {
        writeImportCache(parsed.permalink, failureResult);
      }
      return failureResult;
    }

    const sanitizedEmbedHtml = sanitizeInstagramEmbedHtml(data.html);
    const cachedImg = data.thumbnail_url
      ? await cacheRemoteImageToUploads(data.thumbnail_url)
      : null;

    const cleanTitle = data.title ? sanitizePlainText(data.title, 180) : "";
    const cleanAuthor = data.author_name
      ? sanitizePlainText(data.author_name, 80)
      : "";

    const successResult: InstagramOembedResult = {
      ok: true,
      errorCode: "ok",
      parsed,
      embedHtml: sanitizedEmbedHtml || undefined,
      coverImageUrl: cachedImg?.url,
      thumbnailUrl: cachedImg?.thumbnailUrl ?? cachedImg?.url,
      width: cachedImg?.width,
      height: cachedImg?.height,
      title: cleanTitle || undefined,
      caption: cleanTitle || undefined,
      authorName: cleanAuthor || undefined,
      usedOembed: true,
      notice: cachedImg
        ? "Embed resmi Meta v27.0 berhasil ditarik dan thumbnail dioptimalkan ke WebP lokal."
        : "Embed resmi Meta v27.0 berhasil ditarik. Anda dapat menambahkan thumbnail lokal opsional sebelum menyimpan.",
    };

    writeImportCache(parsed.permalink, successResult);
    return successResult;
  } catch {
    return {
      ok: false,
      errorCode: "api_error",
      parsed,
      usedOembed: false,
      error:
        "Konten belum dapat diimpor. Silakan coba kembali atau gunakan input manual.",
    };
  }
}

// ============================================================================
// INSTAGRAM GRAPH API SYNC (OPSIONAL — AKUN RESMI SUKA CERITA)
// ============================================================================

export interface GraphMediaChild {
  id?: string;
  media_type?: string;
  media_url?: string;
  thumbnail_url?: string;
}

export interface GraphMediaItem {
  id: string;
  caption?: string;
  media_type: "IMAGE" | "VIDEO" | "CAROUSEL_ALBUM";
  media_url?: string;
  thumbnail_url?: string;
  permalink?: string;
  timestamp?: string;
  children?: {
    data?: GraphMediaChild[];
  };
}

export async function fetchInstagramGraphFeed(limit = 24): Promise<{
  ok: boolean;
  items?: GraphMediaItem[];
  error?: string;
}> {
  const token = process.env.INSTAGRAM_ACCESS_TOKEN?.trim();
  if (!token) {
    return {
      ok: false,
      error:
        "INSTAGRAM_ACCESS_TOKEN belum diatur di .env.local. Anda tetap dapat menggunakan Tambah Manual atau Import dari Instagram URL.",
    };
  }

  const fields =
    "id,caption,media_type,media_url,thumbnail_url,permalink,timestamp,children{id,media_type,media_url,thumbnail_url}";
  const endpoint = `https://graph.instagram.com/me/media?fields=${encodeURIComponent(
    fields
  )}&limit=${Math.min(50, Math.max(1, limit))}&access_token=${encodeURIComponent(
    token
  )}`;

  try {
    const res = await fetchWithTimeoutAndRetry(endpoint, 1);
    const payload = (await res.json().catch(() => ({}))) as {
      data?: GraphMediaItem[];
      error?: { message?: string; code?: number };
    };

    if (!res.ok || payload.error) {
      const errMsg =
        payload.error?.message ||
        `Gagal menghubungi Instagram Graph API (HTTP ${res.status}).`;
      return {
        ok: false,
        error:
          payload.error?.code === 190
            ? `Token Instagram kedaluwarsa atau tidak valid. Perbarui INSTAGRAM_ACCESS_TOKEN di server. (${errMsg})`
            : errMsg,
      };
    }

    return {
      ok: true,
      items: Array.isArray(payload.data) ? payload.data : [],
    };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? `Gagal menyambung ke Instagram Graph API: ${err.message}`
          : "Gagal menyambung ke Instagram Graph API.",
    };
  }
}

export async function buildCachedSlidesFromGraphItem(
  item: GraphMediaItem
): Promise<{
  mediaType: FeedMediaType;
  coverImageUrl?: string;
  thumbnailUrl?: string;
  slides: FeedSlide[];
}> {
  const captionSnippet = (item.caption ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 110);
  const baseAlt = captionSnippet || "Postingan Instagram Suka Cerita";

  if (
    item.media_type === "CAROUSEL_ALBUM" &&
    Array.isArray(item.children?.data) &&
    item.children.data.length > 0
  ) {
    const slides: FeedSlide[] = [];
    for (let i = 0; i < item.children.data.length; i += 1) {
      const child = item.children.data[i];
      const sourceImg =
        child.media_type === "VIDEO"
          ? child.thumbnail_url || child.media_url
          : child.media_url || child.thumbnail_url;
      const cached = sourceImg
        ? await cacheRemoteImageToUploads(sourceImg)
        : null;
      if (cached) {
        slides.push({
          imageUrl: cached.url,
          thumbnailUrl: cached.thumbnailUrl,
          width: cached.width,
          height: cached.height,
          alt: `${baseAlt} — slide ${i + 1}`,
          sublabel: `Slide ${i + 1}`,
        });
      }
    }

    const fallbackCached =
      !slides[0] && item.media_url
        ? await cacheRemoteImageToUploads(item.media_url)
        : null;

    const coverImageUrl = slides[0]?.imageUrl ?? fallbackCached?.url;
    const thumbnailUrl = slides[0]?.thumbnailUrl ?? fallbackCached?.thumbnailUrl;

    return {
      mediaType: "CAROUSEL_ALBUM",
      coverImageUrl,
      thumbnailUrl,
      slides:
        slides.length > 0
          ? slides
          : [
              {
                imageUrl: coverImageUrl,
                thumbnailUrl,
                alt: baseAlt,
              },
            ],
    };
  }

  const remoteSource =
    item.media_type === "VIDEO"
      ? item.thumbnail_url || item.media_url
      : item.media_url || item.thumbnail_url;

  const cached = remoteSource
    ? await cacheRemoteImageToUploads(remoteSource)
    : null;

  return {
    mediaType: item.media_type === "VIDEO" ? "VIDEO" : "IMAGE",
    coverImageUrl: cached?.url,
    thumbnailUrl: cached?.thumbnailUrl,
    slides: [
      {
        imageUrl: cached?.url,
        thumbnailUrl: cached?.thumbnailUrl,
        videoPosterUrl: item.media_type === "VIDEO" ? cached?.url : undefined,
        width: cached?.width,
        height: cached?.height,
        alt: baseAlt,
      },
    ],
  };
}
