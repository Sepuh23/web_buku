"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdminAction } from "@/lib/supabase/admin-auth";
import { sanitizePlainText, sanitizeRichHtml } from "@/lib/sanitize";
import { slugify } from "@/lib/slug";

const workPayloadSchema = z.object({
  id: z.string().uuid().optional(),
  title: z.string().trim().min(1, "Judul karya wajib diisi.").max(200),
  slug: z.string().trim().max(220).optional(),
  synopsis: z.string().max(4000).default(""),
  content_html: z.string().default(""),
  cover_url: z.string().trim().url().nullable().or(z.literal("")).optional(),
  category_id: z.string().uuid("Pilih kategori yang valid."),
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
  revalidatePath("/");
  revalidatePath("/katalog");
  revalidatePath("/admin");
  revalidatePath("/admin/karya");
  revalidatePath("/admin/unggulan");
  if (slug) {
    revalidatePath(`/karya/${slug}`);
    revalidatePath(`/baca/${slug}`);
  }
}

export async function saveWorkAction(
  input: WorkPayloadInput
): Promise<ActionResponse<{ id: string; slug: string; updated_at: string }>> {
  try {
    const { supabase } = await requireAdminAction();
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

    if (v.id) {
      const { data: existing } = await supabase
        .from("works")
        .select("id, slug, published_at")
        .eq("id", v.id)
        .maybeSingle();

      if (!existing) {
        return { ok: false, error: "Karya tidak ditemukan." };
      }

      const publishedAt =
        v.publication_status === "published"
          ? existing.published_at ?? new Date().toISOString()
          : existing.published_at;

      const { data: updated, error: updateError } = await supabase
        .from("works")
        .update({
          title: cleanTitle,
          slug: cleanSlug,
          synopsis: cleanSynopsis,
          content_html: cleanHtml,
          cover_url: cleanCoverUrl,
          category_id: v.category_id,
          publication_status: v.publication_status,
          story_status: v.story_status,
          is_featured: v.is_featured,
          featured_order: v.featured_order,
          is_sample: v.is_sample,
          is_poetry_format: v.is_poetry_format,
          published_at: publishedAt,
        })
        .eq("id", v.id)
        .select("id, slug, updated_at")
        .single();

      if (updateError) {
        if (updateError.code === "23505") {
          return {
            ok: false,
            error: "Slug URL sudah digunakan oleh karya lain. Silakan ubah slug.",
          };
        }
        return { ok: false, error: updateError.message };
      }

      // Sinkronisasi genre & tag
      await supabase.from("work_genres").delete().eq("work_id", v.id);
      if (v.genre_ids.length > 0) {
        await supabase.from("work_genres").insert(
          v.genre_ids.map((genre_id) => ({ work_id: v.id!, genre_id }))
        );
      }

      await supabase.from("work_tags").delete().eq("work_id", v.id);
      if (v.tag_ids.length > 0) {
        await supabase.from("work_tags").insert(
          v.tag_ids.map((tag_id) => ({ work_id: v.id!, tag_id }))
        );
      }

      revalidatePublicAndAdmin(existing.slug);
      revalidatePublicAndAdmin(updated.slug);
      revalidatePath(`/admin/karya/${v.id}`);

      return { ok: true, data: updated };
    }

    // Buat karya baru
    const { data: created, error: createError } = await supabase
      .from("works")
      .insert({
        title: cleanTitle,
        slug: cleanSlug,
        synopsis: cleanSynopsis,
        content_html: cleanHtml,
        cover_url: cleanCoverUrl,
        category_id: v.category_id,
        publication_status: v.publication_status,
        story_status: v.story_status,
        is_featured: v.is_featured,
        featured_order: v.featured_order,
        is_sample: v.is_sample,
        is_poetry_format: v.is_poetry_format,
        published_at:
          v.publication_status === "published" ? new Date().toISOString() : null,
      })
      .select("id, slug, updated_at")
      .single();

    if (createError) {
      if (createError.code === "23505") {
        return {
          ok: false,
          error: "Slug URL sudah digunakan oleh karya lain. Silakan ubah slug.",
        };
      }
      return { ok: false, error: createError.message };
    }

    if (v.genre_ids.length > 0) {
      await supabase.from("work_genres").insert(
        v.genre_ids.map((genre_id) => ({ work_id: created.id, genre_id }))
      );
    }

    if (v.tag_ids.length > 0) {
      await supabase.from("work_tags").insert(
        v.tag_ids.map((tag_id) => ({ work_id: created.id, tag_id }))
      );
    }

    revalidatePublicAndAdmin(created.slug);
    return { ok: true, data: created };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Gagal menyimpan karya.",
    };
  }
}

export async function deleteWorkAction(id: string): Promise<ActionResponse> {
  try {
    const { supabase } = await requireAdminAction();
    const { data: existing } = await supabase
      .from("works")
      .select("slug")
      .eq("id", id)
      .maybeSingle();

    const { error } = await supabase.from("works").delete().eq("id", id);
    if (error) {
      return { ok: false, error: error.message };
    }

    revalidatePublicAndAdmin(existing?.slug);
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
    const { supabase } = await requireAdminAction();

    // Reset semua karya menjadi tidak unggulan dulu, lalu set urutan yang dipilih
    const { error: resetErr } = await supabase
      .from("works")
      .update({ is_featured: false, featured_order: 0 })
      .eq("is_featured", true);

    if (resetErr) {
      return { ok: false, error: resetErr.message };
    }

    for (let index = 0; index < orderedWorkIds.length; index += 1) {
      const workId = orderedWorkIds[index];
      const { error } = await supabase
        .from("works")
        .update({ is_featured: true, featured_order: index + 1 })
        .eq("id", workId);
      if (error) {
        return { ok: false, error: error.message };
      }
    }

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
