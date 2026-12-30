import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import { ensureUploadsDir } from "@/lib/uploads";
import { parseInstagramUrl } from "@/lib/instagram-url";
import type { FeedMediaType, FeedSlide } from "@/types/database";

const MAX_REMOTE_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED_IMAGE_MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
};

export interface InstagramConnectionStatus {
  hasGraphToken: boolean;
  hasOembedToken: boolean;
  modeLabel: string;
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
        ? "Mode Input Link + Meta oEmbed"
        : "Mode Input Link & Embed Resmi",
  };
}

/**
 * Mengunduh gambar dari URL CDN Instagram di sisi server lalu menyimpannya ke data/uploads/
 * agar URL tidak pernah expired, bebas CORS, dan tampil full-bleed cepat.
 */
export async function cacheRemoteImageToUploads(
  remoteUrl: string
): Promise<string | null> {
  if (!remoteUrl || !remoteUrl.startsWith("https://")) return null;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    const res = await fetch(remoteUrl, {
      signal: controller.signal,
      headers: {
        "User-Agent": "SukaCerita-Editorial-Cache/1.0",
      },
      cache: "no-store",
    });
    clearTimeout(timeout);

    if (!res.ok) return null;

    const rawContentType = (res.headers.get("content-type") ?? "")
      .split(";")[0]
      .trim()
      .toLowerCase();
    const ext = ALLOWED_IMAGE_MIME_TO_EXT[rawContentType];
    if (!ext) return null;

    const contentLength = Number(res.headers.get("content-length") ?? "0");
    if (contentLength > MAX_REMOTE_IMAGE_BYTES) return null;

    const buffer = Buffer.from(await res.arrayBuffer());
    if (buffer.length <= 0 || buffer.length > MAX_REMOTE_IMAGE_BYTES) {
      return null;
    }

    const uploadsDir = ensureUploadsDir();
    const filename = `ig-${crypto.randomUUID()}.${ext}`;
    await fs.writeFile(path.join(uploadsDir, filename), buffer);

    return `/api/uploads/${filename}`;
  } catch {
    return null;
  }
}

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
        "INSTAGRAM_ACCESS_TOKEN belum diatur di .env.local. Anda tetap dapat menambah postingan melalui form Link IG di bawah.",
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
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    const res = await fetch(endpoint, {
      signal: controller.signal,
      cache: "no-store",
    });
    clearTimeout(timeout);

    const payload = (await res.json()) as {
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
          imageUrl: cached,
          alt: `${baseAlt} — slide ${i + 1}`,
          sublabel: `Slide ${i + 1}`,
        });
      }
    }

    const coverImageUrl =
      slides[0]?.imageUrl ??
      (item.media_url
        ? (await cacheRemoteImageToUploads(item.media_url)) ?? undefined
        : undefined);

    return {
      mediaType: "CAROUSEL_ALBUM",
      coverImageUrl,
      slides:
        slides.length > 0
          ? slides
          : [
              {
                imageUrl: coverImageUrl,
                alt: baseAlt,
              },
            ],
    };
  }

  const remoteSource =
    item.media_type === "VIDEO"
      ? item.thumbnail_url || item.media_url
      : item.media_url || item.thumbnail_url;

  const cachedUrl = remoteSource
    ? (await cacheRemoteImageToUploads(remoteSource)) ?? undefined
    : undefined;

  return {
    mediaType: item.media_type === "VIDEO" ? "VIDEO" : "IMAGE",
    coverImageUrl: cachedUrl,
    slides: [
      {
        imageUrl: cachedUrl,
        videoPosterUrl: item.media_type === "VIDEO" ? cachedUrl : undefined,
        alt: baseAlt,
      },
    ],
  };
}

export async function fetchInstagramOembedMetadata(rawUrl: string): Promise<{
  ok: boolean;
  parsed?: ReturnType<typeof parseInstagramUrl>;
  coverImageUrl?: string;
  caption?: string;
  authorName?: string;
  usedOembed: boolean;
  notice?: string;
  error?: string;
}> {
  const parsed = parseInstagramUrl(rawUrl);
  if (!parsed) {
    return {
      ok: false,
      usedOembed: false,
      error:
        "URL tidak dikenali. Gunakan tautan Instagram /p/..., /reel/..., /reels/..., atau /tv/...",
    };
  }

  const oembedToken =
    process.env.META_OEMBED_ACCESS_TOKEN?.trim() ||
    process.env.INSTAGRAM_OEMBED_TOKEN?.trim();

  if (!oembedToken) {
    return {
      ok: true,
      parsed,
      usedOembed: false,
      notice:
        "Link IG valid. META_OEMBED_ACCESS_TOKEN belum diatur, sehingga postingan akan memakai Official Instagram Embed di modal + Anda dapat mengunggah foto sampul cadangan di bawah.",
    };
  }

  const endpoint = `https://graph.facebook.com/v21.0/instagram_oembed?url=${encodeURIComponent(
    parsed.permalink
  )}&access_token=${encodeURIComponent(oembedToken)}`;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    const res = await fetch(endpoint, {
      signal: controller.signal,
      cache: "no-store",
    });
    clearTimeout(timeout);

    if (!res.ok) {
      return {
        ok: true,
        parsed,
        usedOembed: false,
        notice:
          "Metadata oEmbed tidak dapat ditarik (akun mungkin private atau token terbatas). Link tetap valid untuk Official Instagram Embed + unggah sampul manual.",
      };
    }

    const data = (await res.json()) as {
      title?: string;
      author_name?: string;
      thumbnail_url?: string;
    };

    const cachedCover = data.thumbnail_url
      ? (await cacheRemoteImageToUploads(data.thumbnail_url)) ?? undefined
      : undefined;

    return {
      ok: true,
      parsed,
      coverImageUrl: cachedCover,
      caption: data.title?.trim() || undefined,
      authorName: data.author_name?.trim() || undefined,
      usedOembed: true,
      notice: cachedCover
        ? "Foto thumbnail berhasil diunduh & di-cache ke penyimpanan lokal CMS."
        : "Metadata ditarik; unggah sampul cadangan bila thumbnail tidak tersedia.",
    };
  } catch {
    return {
      ok: true,
      parsed,
      usedOembed: false,
      notice:
        "Gagal menghubungi Meta oEmbed saat ini. Link IG tetap dapat disimpan memakai Official Instagram Embed.",
    };
  }
}
