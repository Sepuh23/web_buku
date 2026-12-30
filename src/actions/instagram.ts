"use server";

import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { CACHE_TAGS, invalidatePublicCaches } from "@/lib/cache-tags";
import {
  deleteFeedPostRecord,
  getAdminFeedPostById,
  reorderFeedPostsRecord,
  saveFeedPostRecord,
  saveInstagramSettingsRecord,
  setAllExamplePostsVisibilityRecord,
  setFeedPostStatusRecord,
  togglePinFeedPostRecord,
  toggleVisibleFeedPostRecord,
} from "@/lib/repository";
import { parseInstagramUrl } from "@/lib/instagram-url";
import { fetchInstagramOembedMetadata } from "@/lib/instagram-server";
import { isValidMediaUrl } from "@/lib/uploads";
import {
  sanitizeInstagramEmbedHtml,
  sanitizePlainText,
} from "@/lib/sanitize";
import type { ActionResponse } from "./works";
import type {
  ContentType,
  FeedPost,
  FeedSlide,
  FeedUnifiedContentType,
  PublicationStatus,
} from "@/types/database";

const instagramSettingsSchema = z.object({
  username: z.string().trim().min(1, "Username wajib diisi.").max(60),
  profile_url: z
    .string()
    .trim()
    .max(300)
    .refine(
      (v) => v === "" || v.startsWith("https://") || v.startsWith("http://"),
      "URL profil harus diawali https:// atau http://"
    ),
  bio: z.string().trim().max(260).default(""),
  avatar_url: z
    .string()
    .trim()
    .nullable()
    .optional()
    .refine((val) => isValidMediaUrl(val), "URL avatar tidak valid."),
  show_examples: z.boolean().default(true),
  hide_empty_categories: z.boolean().default(false),
});

const feedSlideSchema = z.object({
  imageUrl: z
    .string()
    .trim()
    .optional()
    .refine((val) => isValidMediaUrl(val), "URL gambar slide tidak valid."),
  videoUrl: z
    .string()
    .trim()
    .optional()
    .refine((val) => isValidMediaUrl(val), "URL video slide tidak valid."),
  videoPosterUrl: z
    .string()
    .trim()
    .optional()
    .refine((val) => isValidMediaUrl(val), "URL poster video tidak valid."),
  thumbnailUrl: z
    .string()
    .trim()
    .optional()
    .refine((val) => isValidMediaUrl(val), "URL thumbnail tidak valid."),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
  alt: z.string().trim().max(240).default("Postingan Suka Cerita"),
  quoteText: z.string().trim().max(800).optional(),
  sublabel: z.string().trim().max(80).optional(),
});

const feedPostSchema = z.object({
  id: z.string().trim().min(1).max(80).optional(),
  title: z.string().trim().max(180).optional(),
  instagramUrl: z.string().trim().max(500).optional(),
  sourceType: z
    .enum(["manual", "instagram_import", "instagram_sync"])
    .optional(),
  embedHtml: z.string().max(12000).nullable().optional(),
  mediaType: z
    .enum(["IMAGE", "CAROUSEL_ALBUM", "VIDEO", "QUOTE"])
    .default("IMAGE"),
  contentType: z.enum(["quote", "short_story", "novel", "poetry"]).optional(),
  feedContentType: z
    .enum(["quote", "carousel", "reel", "short_story", "novel", "poetry"])
    .optional(),
  accent: z.enum(["terracotta", "slate", "ochre"]).default("terracotta"),
  coverImageUrl: z
    .string()
    .trim()
    .nullable()
    .optional()
    .refine((val) => isValidMediaUrl(val), "URL foto sampul tidak valid."),
  thumbnailUrl: z
    .string()
    .trim()
    .nullable()
    .optional()
    .refine((val) => isValidMediaUrl(val), "URL thumbnail tidak valid."),
  videoUrl: z
    .string()
    .trim()
    .nullable()
    .optional()
    .refine((val) => isValidMediaUrl(val), "URL video tidak valid."),
  quoteText: z.string().trim().max(800).optional(),
  sublabel: z.string().trim().max(80).optional(),
  slides: z.array(feedSlideSchema).max(10).optional(),
  caption: z.string().trim().max(2400).default(""),
  description: z.string().trim().max(1200).optional(),
  hashtags: z.array(z.string().trim().max(60)).max(20).optional(),
  category: z.string().trim().max(60).optional(),
  author: z.string().trim().max(80).optional(),
  publishedAt: z.string().trim().max(40).optional(),
  status: z.enum(["draft", "published"]).optional(),
  importStatus: z.enum(["idle", "imported", "failed"]).optional(),
  importError: z.string().trim().max(400).nullable().optional(),
  linkedWorkId: z.string().uuid().nullable().or(z.literal("")).optional(),
  highlightGroup: z
    .enum(["Terbaru", "Cerpen", "Novel", "Puisi", "Catatan"])
    .nullable()
    .or(z.literal(""))
    .optional(),
  isPinned: z.boolean().default(false),
  isVisible: z.boolean().default(true),
  sortOrder: z.number().int().optional(),
  upsertBySourceUrl: z.boolean().optional(),
});

function revalidateFeedRoutes() {
  invalidatePublicCaches(
    [CACHE_TAGS.FEED],
    ["/", "/katalog", "/admin", "/admin/feeds", "/admin/feed"]
  );
}

function mapUnifiedToReaderContentType(
  feedType: FeedUnifiedContentType | undefined,
  explicit?: ContentType
): ContentType {
  if (explicit) return explicit;
  if (feedType === "short_story" || feedType === "novel" || feedType === "poetry") {
    return feedType;
  }
  return "quote";
}

export async function saveInstagramSettingsAction(
  input: z.infer<typeof instagramSettingsSchema>
): Promise<ActionResponse> {
  try {
    await requireAdmin();
    const parsed = instagramSettingsSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error:
          parsed.error.issues[0]?.message ?? "Pengaturan Feed IG tidak valid.",
      };
    }

    const v = parsed.data;
    const rawUser = sanitizePlainText(v.username, 60);
    const normalizedUser = rawUser.startsWith("@") ? rawUser : `@${rawUser}`;

    saveInstagramSettingsRecord({
      username: normalizedUser,
      profile_url: v.profile_url.trim(),
      bio: sanitizePlainText(v.bio, 260),
      avatar_url:
        v.avatar_url && v.avatar_url.trim().length > 0
          ? v.avatar_url.trim()
          : null,
      show_examples: v.show_examples,
      hide_empty_categories: v.hide_empty_categories,
    });

    revalidateFeedRoutes();
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Gagal menyimpan pengaturan Feed Instagram.",
    };
  }
}

export async function saveFeedPostAction(
  input: z.infer<typeof feedPostSchema>
): Promise<ActionResponse<FeedPost>> {
  try {
    await requireAdmin();
    const parsed = feedPostSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Data postingan tidak valid.",
      };
    }

    const v = parsed.data;
    const rawIgUrl = v.instagramUrl?.trim() ?? "";
    const parsedUrl = rawIgUrl ? parseInstagramUrl(rawIgUrl) : null;

    if (rawIgUrl && !parsedUrl) {
      return {
        ok: false,
        error: "URL Instagram tidak valid.",
      };
    }

    const cleanCover =
      v.coverImageUrl && v.coverImageUrl.trim().length > 0
        ? v.coverImageUrl.trim()
        : null;
    const cleanThumb =
      v.thumbnailUrl && v.thumbnailUrl.trim().length > 0
        ? v.thumbnailUrl.trim()
        : cleanCover;
    const cleanVideo =
      v.videoUrl && v.videoUrl.trim().length > 0 ? v.videoUrl.trim() : undefined;
    const cleanTitle = v.title ? sanitizePlainText(v.title, 180) : "";
    const cleanCaption = sanitizePlainText(v.caption, 2400);
    const cleanDescription = v.description
      ? sanitizePlainText(v.description, 1200)
      : "";
    const cleanQuote = v.quoteText ? sanitizePlainText(v.quoteText, 800) : "";
    const cleanSublabel = v.sublabel ? sanitizePlainText(v.sublabel, 80) : "";
    const cleanEmbedHtml = v.embedHtml
      ? sanitizeInstagramEmbedHtml(v.embedHtml)
      : null;

    const cleanHashtags = (v.hashtags ?? [])
      .map((h) => sanitizePlainText(h, 60))
      .filter(Boolean)
      .map((h) => (h.startsWith("#") ? h : `#${h}`));

    let slides: FeedSlide[] = [];
    if (v.slides && v.slides.length > 0) {
      slides = v.slides.map((s, idx) => ({
        imageUrl: s.imageUrl?.trim() || undefined,
        videoUrl: s.videoUrl?.trim() || undefined,
        videoPosterUrl: s.videoPosterUrl?.trim() || undefined,
        thumbnailUrl: s.thumbnailUrl?.trim() || undefined,
        width: s.width,
        height: s.height,
        alt:
          sanitizePlainText(s.alt || cleanTitle || cleanCaption.slice(0, 100), 200) ||
          `Postingan Suka Cerita ${idx + 1}`,
        quoteText: s.quoteText ? sanitizePlainText(s.quoteText, 800) : undefined,
        sublabel: s.sublabel ? sanitizePlainText(s.sublabel, 80) : undefined,
      }));
    } else {
      slides = [
        {
          imageUrl: cleanCover ?? undefined,
          videoUrl: cleanVideo,
          videoPosterUrl: cleanVideo ? (cleanThumb ?? cleanCover ?? undefined) : undefined,
          thumbnailUrl: cleanThumb ?? undefined,
          alt:
            cleanTitle ||
            cleanCaption.slice(0, 110) ||
            cleanQuote.slice(0, 110) ||
            "Postingan Suka Cerita",
          quoteText: cleanQuote || undefined,
          sublabel: cleanSublabel || undefined,
        },
      ];
    }

    const effectiveMediaType =
      cleanVideo || parsedUrl?.type === "reel" || v.feedContentType === "reel"
        ? "VIDEO"
        : v.feedContentType === "carousel" || slides.length > 1
          ? "CAROUSEL_ALBUM"
          : v.mediaType;

    const publishedIso =
      v.publishedAt && !Number.isNaN(Date.parse(v.publishedAt))
        ? new Date(v.publishedAt).toISOString()
        : new Date().toISOString();

    const effectiveStatus: PublicationStatus =
      v.status ?? (v.isVisible ? "published" : "draft");
    const effectiveSourceType =
      v.sourceType ?? (parsedUrl ? "instagram_import" : "manual");
    const effectiveReaderContentType = mapUnifiedToReaderContentType(
      v.feedContentType,
      v.contentType
    );

    const saved = saveFeedPostRecord({
      id: v.id,
      title: cleanTitle || cleanSublabel || cleanCaption.slice(0, 70),
      source:
        effectiveSourceType === "instagram_sync"
          ? "graph-api"
          : parsedUrl
            ? "instagram-url"
            : "manual",
      sourceType: effectiveSourceType,
      sourceUrl: parsedUrl?.permalink ?? null,
      embedHtml: cleanEmbedHtml,
      instagramShortcode: parsedUrl?.shortcode ?? null,
      instagramType: parsedUrl?.type ?? null,
      permalink: parsedUrl?.permalink ?? null,
      mediaType: effectiveMediaType,
      contentType: effectiveReaderContentType,
      feedContentType: v.feedContentType,
      accent: v.accent,
      coverImageUrl: cleanCover ?? slides[0]?.imageUrl ?? null,
      thumbnailUrl: cleanThumb,
      slides,
      caption: cleanCaption,
      description: cleanDescription,
      hashtags: cleanHashtags,
      category: v.category || v.highlightGroup || "Terbaru",
      author: v.author ? sanitizePlainText(v.author, 80) : "Ahmad Farel",
      publishedAt: publishedIso,
      status: effectiveStatus,
      importStatus:
        v.importStatus ?? (parsedUrl ? "imported" : "idle"),
      importError: v.importError ?? null,
      linkedWorkId: v.linkedWorkId ? v.linkedWorkId : null,
      highlightGroup: v.highlightGroup ? v.highlightGroup : null,
      isPinned: v.isPinned,
      isVisible: effectiveStatus === "published",
      isExample: false,
      sortOrder: v.sortOrder,
      upsertBySourceUrl: v.upsertBySourceUrl,
    });

    revalidateFeedRoutes();
    return { ok: true, data: saved };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error ? err.message : "Gagal menyimpan postingan feed.",
    };
  }
}

export async function setFeedPostStatusAction(
  id: string,
  status: PublicationStatus
): Promise<ActionResponse> {
  try {
    await requireAdmin();
    setFeedPostStatusRecord(id, status);
    revalidateFeedRoutes();
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Gagal memperbarui status publikasi.",
    };
  }
}

export async function retryFeedImportAction(
  id: string
): Promise<ActionResponse<FeedPost>> {
  try {
    await requireAdmin();
    const existing = getAdminFeedPostById(id);
    if (!existing) {
      return { ok: false, error: "Postingan tidak ditemukan." };
    }
    const targetUrl = existing.sourceUrl ?? existing.permalink ?? "";
    if (!targetUrl) {
      return {
        ok: false,
        error: "Postingan ini tidak memiliki URL Instagram untuk diimpor ulang.",
      };
    }

    const result = await fetchInstagramOembedMetadata(targetUrl, {
      bypassCache: true,
    });

    if (!result.ok) {
      const updated = saveFeedPostRecord({
        id: existing.id,
        title: existing.title,
        source: existing.source,
        sourceType: existing.sourceType,
        sourceUrl: targetUrl,
        embedHtml: existing.embedHtml ?? null,
        mediaType: existing.mediaType,
        contentType: existing.contentType,
        feedContentType: existing.feedContentType,
        accent: existing.accent,
        coverImageUrl: existing.coverImageUrl ?? null,
        thumbnailUrl: existing.thumbnailUrl ?? null,
        slides: existing.slides,
        caption: existing.caption,
        description: existing.description,
        hashtags: existing.hashtags,
        category: existing.category,
        author: existing.author,
        publishedAt: existing.publishedAt,
        status: existing.status,
        importStatus: "failed",
        importError: result.error ?? "Konten belum dapat diimpor.",
        linkedWorkId: existing.linkedWorkId ?? null,
        highlightGroup: existing.highlightGroup ?? null,
        isPinned: existing.isPinned,
        isVisible: existing.isVisible,
      });
      revalidateFeedRoutes();
      return {
        ok: false,
        error:
          result.error ??
          "Konten belum dapat diimpor. Silakan coba kembali atau gunakan input manual.",
        data: updated,
      };
    }

    const updated = saveFeedPostRecord({
      id: existing.id,
      title: existing.title || result.title || "Postingan Instagram",
      source: "instagram-url",
      sourceType: "instagram_import",
      sourceUrl: result.parsed?.permalink ?? targetUrl,
      embedHtml: result.embedHtml ?? existing.embedHtml ?? null,
      instagramShortcode: result.parsed?.shortcode ?? existing.instagramShortcode ?? null,
      instagramType: result.parsed?.type ?? existing.instagramType ?? null,
      permalink: result.parsed?.permalink ?? targetUrl,
      mediaType: result.parsed?.type === "reel" ? "VIDEO" : existing.mediaType,
      contentType: existing.contentType,
      feedContentType: existing.feedContentType,
      accent: existing.accent,
      coverImageUrl: result.coverImageUrl ?? existing.coverImageUrl ?? null,
      thumbnailUrl: result.thumbnailUrl ?? existing.thumbnailUrl ?? null,
      slides:
        result.coverImageUrl && existing.slides.length <= 1
          ? [
              {
                imageUrl: result.coverImageUrl,
                thumbnailUrl: result.thumbnailUrl,
                width: result.width,
                height: result.height,
                alt: existing.title || result.title || "Postingan Instagram",
              },
            ]
          : existing.slides,
      caption: existing.caption || result.caption || "",
      description: existing.description,
      hashtags: existing.hashtags,
      category: existing.category,
      author: existing.author || result.authorName || "Ahmad Farel",
      publishedAt: existing.publishedAt,
      status: existing.status,
      importStatus: "imported",
      importError: null,
      linkedWorkId: existing.linkedWorkId ?? null,
      highlightGroup: existing.highlightGroup ?? null,
      isPinned: existing.isPinned,
      isVisible: existing.isVisible,
    });

    revalidateFeedRoutes();
    return { ok: true, data: updated };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Gagal mengimpor ulang postingan Instagram.",
    };
  }
}

export async function deleteFeedPostAction(id: string): Promise<ActionResponse> {
  try {
    await requireAdmin();
    deleteFeedPostRecord(id);
    revalidateFeedRoutes();
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Gagal menghapus postingan.",
    };
  }
}

export async function togglePinFeedPostAction(
  id: string,
  isPinned: boolean
): Promise<ActionResponse> {
  try {
    await requireAdmin();
    togglePinFeedPostRecord(id, isPinned);
    revalidateFeedRoutes();
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error ? err.message : "Gagal menyematkan postingan.",
    };
  }
}

export async function toggleVisibleFeedPostAction(
  id: string,
  isVisible: boolean
): Promise<ActionResponse> {
  try {
    await requireAdmin();
    toggleVisibleFeedPostRecord(id, isVisible);
    revalidateFeedRoutes();
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error ? err.message : "Gagal mengubah visibilitas post.",
    };
  }
}

export async function reorderFeedPostsAction(
  orderedIds: string[]
): Promise<ActionResponse> {
  try {
    await requireAdmin();
    reorderFeedPostsRecord(orderedIds);
    revalidateFeedRoutes();
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Gagal mengubah urutan feed.",
    };
  }
}

export async function setAllExamplePostsVisibilityAction(
  show: boolean
): Promise<ActionResponse> {
  try {
    await requireAdmin();
    setAllExamplePostsVisibilityRecord(show);
    revalidateFeedRoutes();
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Gagal memperbarui visibilitas contoh awal.",
    };
  }
}
