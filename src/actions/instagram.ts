"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import {
  deleteFeedPostRecord,
  reorderFeedPostsRecord,
  saveFeedPostRecord,
  saveInstagramSettingsRecord,
  setAllExamplePostsVisibilityRecord,
  togglePinFeedPostRecord,
  toggleVisibleFeedPostRecord,
} from "@/lib/repository";
import { parseInstagramUrl } from "@/lib/instagram-url";
import { isValidMediaUrl } from "@/lib/uploads";
import { sanitizePlainText } from "@/lib/sanitize";
import type { ActionResponse } from "./works";
import type { FeedPost, FeedSlide } from "@/types/database";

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
  videoPosterUrl: z
    .string()
    .trim()
    .optional()
    .refine((val) => isValidMediaUrl(val), "URL poster video tidak valid."),
  alt: z.string().trim().max(240).default("Postingan Suka Cerita"),
  quoteText: z.string().trim().max(800).optional(),
  sublabel: z.string().trim().max(80).optional(),
});

const feedPostSchema = z.object({
  id: z.string().trim().min(1).max(80).optional(),
  instagramUrl: z.string().trim().max(500).optional(),
  mediaType: z.enum(["IMAGE", "CAROUSEL_ALBUM", "VIDEO", "QUOTE"]).default("IMAGE"),
  accent: z.enum(["terracotta", "slate", "ochre"]).default("terracotta"),
  coverImageUrl: z
    .string()
    .trim()
    .nullable()
    .optional()
    .refine((val) => isValidMediaUrl(val), "URL foto sampul tidak valid."),
  quoteText: z.string().trim().max(800).optional(),
  sublabel: z.string().trim().max(80).optional(),
  slides: z.array(feedSlideSchema).max(10).optional(),
  caption: z.string().trim().max(2400).default(""),
  publishedAt: z.string().trim().max(40).optional(),
  linkedWorkId: z.string().uuid().nullable().or(z.literal("")).optional(),
  highlightGroup: z
    .enum(["Terbaru", "Cerpen", "Novel", "Puisi", "Catatan"])
    .nullable()
    .or(z.literal(""))
    .optional(),
  isPinned: z.boolean().default(false),
  isVisible: z.boolean().default(true),
});

function revalidateFeedRoutes() {
  revalidatePath("/");
  revalidatePath("/katalog");
  revalidatePath("/admin");
  revalidatePath("/admin/feed");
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
        error:
          "Format link Instagram tidak valid. Gunakan tautan /p/..., /reel/..., /reels/..., atau /tv/...",
      };
    }

    const cleanCover =
      v.coverImageUrl && v.coverImageUrl.trim().length > 0
        ? v.coverImageUrl.trim()
        : null;
    const cleanCaption = sanitizePlainText(v.caption, 2400);
    const cleanQuote = v.quoteText ? sanitizePlainText(v.quoteText, 800) : "";
    const cleanSublabel = v.sublabel ? sanitizePlainText(v.sublabel, 80) : "";

    let slides: FeedSlide[] = [];
    if (v.slides && v.slides.length > 0) {
      slides = v.slides.map((s, idx) => ({
        imageUrl: s.imageUrl?.trim() || undefined,
        videoPosterUrl: s.videoPosterUrl?.trim() || undefined,
        alt:
          sanitizePlainText(s.alt || cleanCaption.slice(0, 100), 200) ||
          `Postingan Suka Cerita ${idx + 1}`,
        quoteText: s.quoteText ? sanitizePlainText(s.quoteText, 800) : undefined,
        sublabel: s.sublabel ? sanitizePlainText(s.sublabel, 80) : undefined,
      }));
    } else {
      slides = [
        {
          imageUrl: cleanCover ?? undefined,
          alt:
            cleanCaption.slice(0, 110) ||
            cleanQuote.slice(0, 110) ||
            "Postingan Suka Cerita",
          quoteText: cleanQuote || undefined,
          sublabel: cleanSublabel || undefined,
        },
      ];
    }

    const effectiveMediaType =
      parsedUrl?.type === "reel" && v.mediaType === "IMAGE"
        ? "VIDEO"
        : v.mediaType;

    const publishedIso =
      v.publishedAt && !Number.isNaN(Date.parse(v.publishedAt))
        ? new Date(v.publishedAt).toISOString()
        : new Date().toISOString();

    const saved = saveFeedPostRecord({
      id: v.id,
      source: parsedUrl ? "instagram-url" : "manual",
      instagramShortcode: parsedUrl?.shortcode ?? null,
      instagramType: parsedUrl?.type ?? null,
      permalink: parsedUrl?.permalink ?? null,
      mediaType: effectiveMediaType,
      accent: v.accent,
      coverImageUrl: cleanCover ?? slides[0]?.imageUrl ?? null,
      slides,
      caption: cleanCaption,
      publishedAt: publishedIso,
      linkedWorkId: v.linkedWorkId ? v.linkedWorkId : null,
      highlightGroup: v.highlightGroup ? v.highlightGroup : null,
      isPinned: v.isPinned,
      isVisible: v.isVisible,
      isExample: false,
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
      error: err instanceof Error ? err.message : "Gagal menyematkan postingan.",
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
