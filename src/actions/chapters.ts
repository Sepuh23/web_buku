"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdminAction } from "@/lib/supabase/admin-auth";
import { sanitizePlainText, sanitizeRichHtml } from "@/lib/sanitize";
import { slugify } from "@/lib/slug";
import type { ActionResponse } from "./works";
import type { Chapter } from "@/types/database";

const chapterSchema = z.object({
  id: z.string().uuid().optional(),
  work_id: z.string().uuid("ID karya tidak valid."),
  title: z.string().trim().min(1, "Judul bab wajib diisi.").max(200),
  slug: z.string().trim().max(220).optional(),
  content_html: z.string().default(""),
  publication_status: z.enum(["draft", "published"]).default("draft"),
});

export type ChapterPayloadInput = z.infer<typeof chapterSchema>;

async function revalidateWorkChapters(
  supabase: Awaited<ReturnType<typeof requireAdminAction>>["supabase"],
  workId: string
) {
  const { data: work } = await supabase
    .from("works")
    .select("slug")
    .eq("id", workId)
    .maybeSingle();

  revalidatePath(`/admin/karya/${workId}/bab`);
  revalidatePath(`/admin/pratinjau/${workId}`);
  if (work?.slug) {
    revalidatePath(`/karya/${work.slug}`);
    revalidatePath(`/baca/${work.slug}`);
  }
}

export async function saveChapterAction(
  input: ChapterPayloadInput
): Promise<ActionResponse<Chapter>> {
  try {
    const { supabase } = await requireAdminAction();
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

    if (v.id) {
      const { data: existing } = await supabase
        .from("chapters")
        .select("id, published_at")
        .eq("id", v.id)
        .eq("work_id", v.work_id)
        .maybeSingle();

      if (!existing) {
        return { ok: false, error: "Bab tidak ditemukan." };
      }

      const publishedAt =
        v.publication_status === "published"
          ? existing.published_at ?? new Date().toISOString()
          : existing.published_at;

      const { data: updated, error } = await supabase
        .from("chapters")
        .update({
          title: cleanTitle,
          slug: cleanSlug,
          content_html: cleanHtml,
          publication_status: v.publication_status,
          published_at: publishedAt,
        })
        .eq("id", v.id)
        .eq("work_id", v.work_id)
        .select("*")
        .single();

      if (error) {
        if (error.code === "23505") {
          return {
            ok: false,
            error: "Slug bab sudah dipakai di karya ini. Ubah slug bab.",
          };
        }
        return { ok: false, error: error.message };
      }

      await revalidateWorkChapters(supabase, v.work_id);
      return { ok: true, data: updated as Chapter };
    }

    // Hitung chapter_order berikutnya
    const { data: lastChapter } = await supabase
      .from("chapters")
      .select("chapter_order")
      .eq("work_id", v.work_id)
      .order("chapter_order", { ascending: false })
      .limit(1)
      .maybeSingle();

    const nextOrder = (lastChapter?.chapter_order ?? 0) + 1;

    const { data: created, error } = await supabase
      .from("chapters")
      .insert({
        work_id: v.work_id,
        title: cleanTitle,
        slug: cleanSlug,
        content_html: cleanHtml,
        chapter_order: nextOrder,
        publication_status: v.publication_status,
        published_at:
          v.publication_status === "published" ? new Date().toISOString() : null,
      })
      .select("*")
      .single();

    if (error) {
      if (error.code === "23505") {
        return {
          ok: false,
          error: "Slug bab sudah dipakai di karya ini. Ubah judul atau slug bab.",
        };
      }
      return { ok: false, error: error.message };
    }

    await revalidateWorkChapters(supabase, v.work_id);
    return { ok: true, data: created as Chapter };
  } catch (err) {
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
    const { supabase } = await requireAdminAction();
    const { error } = await supabase
      .from("chapters")
      .delete()
      .eq("id", chapterId)
      .eq("work_id", workId);

    if (error) {
      return { ok: false, error: error.message };
    }

    // Rapikan urutan bab tersisa
    const { data: remaining } = await supabase
      .from("chapters")
      .select("id")
      .eq("work_id", workId)
      .order("chapter_order", { ascending: true });

    if (remaining) {
      for (let i = 0; i < remaining.length; i += 1) {
        await supabase
          .from("chapters")
          .update({ chapter_order: i + 1 })
          .eq("id", remaining[i].id)
          .eq("work_id", workId);
      }
    }

    await revalidateWorkChapters(supabase, workId);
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
    const { supabase } = await requireAdminAction();

    for (let i = 0; i < orderedChapterIds.length; i += 1) {
      const { error } = await supabase
        .from("chapters")
        .update({ chapter_order: i + 1 })
        .eq("id", orderedChapterIds[i])
        .eq("work_id", workId);

      if (error) {
        return { ok: false, error: error.message };
      }
    }

    await revalidateWorkChapters(supabase, workId);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Gagal mengurutkan ulang bab.",
    };
  }
}
