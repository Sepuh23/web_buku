"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { CACHE_TAGS, invalidatePublicCaches } from "@/lib/cache-tags";
import {
  deleteWorkRecord,
  isSqliteUniqueError,
  saveWorkRecord,
  updateFeaturedWorksOrder,
} from "@/lib/repository";
import { isValidMediaUrl } from "@/lib/uploads";
import { sanitizePlainText, sanitizeRichHtml } from "@/lib/sanitize";
import { slugify } from "@/lib/slug";

const workPayloadSchema = z.object({
  id: z.string().uuid().optional(),
  title: z.string().trim().min(1, "Judul karya wajib diisi.").max(200),
  slug: z.string().trim().max(220).optional(),
  synopsis: z.string().max(4000).default(""),
  content_html: z.string().default(""),
  cover_url: z
    .string()
    .trim()
    .nullable()
    .optional()
    .refine((val) => isValidMediaUrl(val), "URL sampul tidak valid."),
  category_id: z.string().uuid("Pilih kategori yang valid."),
  content_type: z
    .enum(["quote", "short_story", "novel", "poetry"])
    .optional(),
  publication_status: z.enum(["draft", "published"]).default("draft"),
  story_status: z.enum(["ongoing", "completed"]).default("completed"),
  is_featured: z.boolean().default(false),
  featured_order: z.number().int().min(0).max(9999).default(0),
  is_sample: z.boolean().default(false),
  is_poetry_format: z.boolean().default(false),
  genre_ids: z.array(z.string().uuid()).default([]),
  tag_ids: z.array(z.string().uuid()).default([]),
});

export type WorkPayloadInput = z.infer<typeof workPayloadSchema>;

export interface ActionResponse<T = undefined> {
  ok: boolean;
  error?: string;
  data?: T;
}

function revalidatePublicAndAdmin(slug?: string) {
  invalidatePublicCaches(
    [CACHE_TAGS.HOME, CACHE_TAGS.WORKS, CACHE_TAGS.FEED],
    [
      "/",
      "/katalog",
      "/admin",
      "/admin/karya",
      "/admin/unggulan",
      ...(slug ? [`/karya/${slug}`, `/baca/${slug}`] : []),
    ]
  );
}

export async function saveWorkAction(
  input: WorkPayloadInput
): Promise<ActionResponse<{ id: string; slug: string; updated_at: string }>> {
  try {
    await requireAdmin();
    const parsed = workPayloadSchema.safeParse(input);

    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Data karya tidak valid.",
      };
    }

    const v = parsed.data;
    const cleanTitle = sanitizePlainText(v.title, 200);
    const cleanSlug = slugify(v.slug && v.slug.length > 0 ? v.slug : cleanTitle);
    const cleanSynopsis = sanitizePlainText(v.synopsis, 4000);
    const cleanHtml = sanitizeRichHtml(v.content_html);
    const cleanCoverUrl =
      v.cover_url && v.cover_url.trim().length > 0 ? v.cover_url.trim() : null;

    const saved = saveWorkRecord({
      id: v.id,
      title: cleanTitle,
      slug: cleanSlug,
      synopsis: cleanSynopsis,
      content_html: cleanHtml,
      cover_url: cleanCoverUrl,
      category_id: v.category_id,
      content_type: v.content_type,
      publication_status: v.publication_status,
      story_status: v.story_status,
      is_featured: v.is_featured,
      featured_order: v.featured_order,
      is_sample: v.is_sample,
      is_poetry_format: v.is_poetry_format,
      genre_ids: v.genre_ids,
      tag_ids: v.tag_ids,
    });

    if (saved.previous_slug) {
      revalidatePublicAndAdmin(saved.previous_slug);
    }
    revalidatePublicAndAdmin(saved.slug);
    if (v.id) {
      revalidatePath(`/admin/karya/${v.id}`);
    }

    return {
      ok: true,
      data: {
        id: saved.id,
        slug: saved.slug,
        updated_at: saved.updated_at,
      },
    };
  } catch (err) {
    if (isSqliteUniqueError(err)) {
      return {
        ok: false,
        error: "Slug URL sudah digunakan oleh karya lain. Silakan ubah slug.",
      };
    }
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Gagal menyimpan karya.",
    };
  }
}

export async function deleteWorkAction(id: string): Promise<ActionResponse> {
  try {
    await requireAdmin();
    const { slug } = deleteWorkRecord(id);
    revalidatePublicAndAdmin(slug);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Gagal menghapus karya.",
    };
  }
}

export async function updateFeaturedWorksAction(
  orderedWorkIds: string[]
): Promise<ActionResponse> {
  try {
    await requireAdmin();
    updateFeaturedWorksOrder(orderedWorkIds);
    revalidatePublicAndAdmin();
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Gagal memperbarui karya unggulan.",
    };
  }
}
