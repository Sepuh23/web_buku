"use server";

import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { CACHE_TAGS, invalidatePublicCaches } from "@/lib/cache-tags";
import {
  deleteChapterRecord,
  getWorkSlugById,
  isSqliteUniqueError,
  reorderChapterRecords,
  saveChapterRecord,
} from "@/lib/repository";
import { sanitizePlainText, sanitizeRichHtml } from "@/lib/sanitize";
import { slugify } from "@/lib/slug";
import type { ActionResponse } from "./works";
import type { Chapter } from "@/types/database";

const chapterSchema = z.object({
  id: z.string().uuid().optional(),
  work_id: z.string().uuid("ID karya tidak valid."),
  part_title: z.string().trim().max(120).optional().default(""),
  title: z.string().trim().min(1, "Judul bab wajib diisi.").max(200),
  slug: z.string().trim().max(220).optional(),
  content_html: z.string().default(""),
  publication_status: z.enum(["draft", "published"]).default("draft"),
});

export type ChapterPayloadInput = z.infer<typeof chapterSchema>;

function revalidateWorkChapters(workId: string) {
  const slug = getWorkSlugById(workId);
  invalidatePublicCaches(
    [CACHE_TAGS.HOME, CACHE_TAGS.WORKS],
    [
      `/admin/karya/${workId}/bab`,
      `/admin/pratinjau/${workId}`,
      ...(slug ? [`/karya/${slug}`, `/baca/${slug}`] : []),
    ]
  );
}

export async function saveChapterAction(
  input: ChapterPayloadInput
): Promise<ActionResponse<Chapter>> {
  try {
    await requireAdmin();
    const parsed = chapterSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Data bab tidak valid.",
      };
    }

    const v = parsed.data;
    const cleanTitle = sanitizePlainText(v.title, 200);
    const cleanSlug = slugify(v.slug && v.slug.length > 0 ? v.slug : cleanTitle);
    const cleanHtml = sanitizeRichHtml(v.content_html);

    const saved = saveChapterRecord({
      id: v.id,
      work_id: v.work_id,
      part_title: sanitizePlainText(v.part_title, 120),
      title: cleanTitle,
      slug: cleanSlug,
      content_html: cleanHtml,
      publication_status: v.publication_status,
    });

    revalidateWorkChapters(v.work_id);
    return { ok: true, data: saved };
  } catch (err) {
    if (isSqliteUniqueError(err)) {
      return {
        ok: false,
        error: "Slug bab sudah dipakai di karya ini. Ubah judul atau slug bab.",
      };
    }
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Gagal menyimpan bab.",
    };
  }
}

export async function deleteChapterAction(
  workId: string,
  chapterId: string
): Promise<ActionResponse> {
  try {
    await requireAdmin();
    deleteChapterRecord(workId, chapterId);
    revalidateWorkChapters(workId);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Gagal menghapus bab.",
    };
  }
}

export async function reorderChaptersAction(
  workId: string,
  orderedChapterIds: string[]
): Promise<ActionResponse> {
  try {
    await requireAdmin();
    reorderChapterRecords(workId, orderedChapterIds);
    revalidateWorkChapters(workId);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Gagal mengurutkan ulang bab.",
    };
  }
}
