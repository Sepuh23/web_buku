"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdminAction } from "@/lib/supabase/admin-auth";
import { sanitizePlainText } from "@/lib/sanitize";
import { slugify } from "@/lib/slug";
import type { ActionResponse } from "./works";

const categorySchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1, "Nama kategori wajib diisi.").max(80),
  slug: z.string().trim().max(100).optional(),
  description: z.string().max(400).default(""),
  supports_chapters: z.boolean().default(false),
  sort_order: z.number().int().min(0).max(999).default(0),
});

const simpleTermSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1, "Nama wajib diisi.").max(80),
  slug: z.string().trim().max(100).optional(),
});

function revalidateTaxonomy() {
  revalidatePath("/");
  revalidatePath("/katalog");
  revalidatePath("/admin/taksonomi");
  revalidatePath("/admin/karya");
}

export async function saveCategoryAction(
  input: z.infer<typeof categorySchema>
): Promise<ActionResponse> {
  try {
    const { supabase } = await requireAdminAction();
    const parsed = categorySchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Data kategori tidak valid.",
      };
    }
    const v = parsed.data;
    const name = sanitizePlainText(v.name, 80);
    const slug = slugify(v.slug && v.slug.length > 0 ? v.slug : name);
    const description = sanitizePlainText(v.description, 400);

    const { error } = v.id
      ? await supabase
          .from("categories")
          .update({
            name,
            slug,
            description,
            supports_chapters: v.supports_chapters,
            sort_order: v.sort_order,
          })
          .eq("id", v.id)
      : await supabase.from("categories").insert({
          name,
          slug,
          description,
          supports_chapters: v.supports_chapters,
          sort_order: v.sort_order,
        });

    if (error) {
      if (error.code === "23505") {
        return { ok: false, error: "Nama atau slug kategori sudah ada." };
      }
      return { ok: false, error: error.message };
    }

    revalidateTaxonomy();
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Gagal menyimpan kategori.",
    };
  }
}

export async function deleteCategoryAction(id: string): Promise<ActionResponse> {
  try {
    const { supabase } = await requireAdminAction();
    const { error } = await supabase.from("categories").delete().eq("id", id);
    if (error) {
      if (error.code === "23503") {
        return {
          ok: false,
          error:
            "Kategori ini masih digunakan oleh satu atau lebih karya. Pindahkan kategorinya dulu sebelum menghapus.",
        };
      }
      return { ok: false, error: error.message };
    }
    revalidateTaxonomy();
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Gagal menghapus kategori.",
    };
  }
}

export async function saveGenreAction(
  input: z.infer<typeof simpleTermSchema>
): Promise<ActionResponse> {
  try {
    const { supabase } = await requireAdminAction();
    const parsed = simpleTermSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Data genre tidak valid.",
      };
    }
    const name = sanitizePlainText(parsed.data.name, 80);
    const slug = slugify(
      parsed.data.slug && parsed.data.slug.length > 0 ? parsed.data.slug : name
    );

    const { error } = parsed.data.id
      ? await supabase.from("genres").update({ name, slug }).eq("id", parsed.data.id)
      : await supabase.from("genres").insert({ name, slug });

    if (error) {
      if (error.code === "23505") {
        return { ok: false, error: "Nama atau slug genre sudah ada." };
      }
      return { ok: false, error: error.message };
    }

    revalidateTaxonomy();
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Gagal menyimpan genre.",
    };
  }
}

export async function deleteGenreAction(id: string): Promise<ActionResponse> {
  try {
    const { supabase } = await requireAdminAction();
    const { error } = await supabase.from("genres").delete().eq("id", id);
    if (error) return { ok: false, error: error.message };
    revalidateTaxonomy();
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Gagal menghapus genre.",
    };
  }
}

export async function saveTagAction(
  input: z.infer<typeof simpleTermSchema>
): Promise<ActionResponse> {
  try {
    const { supabase } = await requireAdminAction();
    const parsed = simpleTermSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Data tag tidak valid.",
      };
    }
    const name = sanitizePlainText(parsed.data.name, 80);
    const slug = slugify(
      parsed.data.slug && parsed.data.slug.length > 0 ? parsed.data.slug : name
    );

    const { error } = parsed.data.id
      ? await supabase.from("tags").update({ name, slug }).eq("id", parsed.data.id)
      : await supabase.from("tags").insert({ name, slug });

    if (error) {
      if (error.code === "23505") {
        return { ok: false, error: "Nama atau slug tag sudah ada." };
      }
      return { ok: false, error: error.message };
    }

    revalidateTaxonomy();
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Gagal menyimpan tag.",
    };
  }
}

export async function deleteTagAction(id: string): Promise<ActionResponse> {
  try {
    const { supabase } = await requireAdminAction();
    const { error } = await supabase.from("tags").delete().eq("id", id);
    if (error) return { ok: false, error: error.message };
    revalidateTaxonomy();
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Gagal menghapus tag.",
    };
  }
}
