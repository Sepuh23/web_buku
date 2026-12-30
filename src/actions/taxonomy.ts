"use server";

import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { CACHE_TAGS, invalidatePublicCaches } from "@/lib/cache-tags";
import {
  deleteCategoryRecord,
  deleteGenreRecord,
  deleteTagRecord,
  isSqliteForeignKeyError,
  isSqliteUniqueError,
  saveCategoryRecord,
  saveGenreRecord,
  saveTagRecord,
} from "@/lib/repository";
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
  invalidatePublicCaches(
    [CACHE_TAGS.TAXONOMIES, CACHE_TAGS.HOME, CACHE_TAGS.WORKS],
    ["/", "/katalog", "/admin/taksonomi", "/admin/karya"]
  );
}

export async function saveCategoryAction(
  input: z.infer<typeof categorySchema>
): Promise<ActionResponse> {
  try {
    await requireAdmin();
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

    saveCategoryRecord({
      id: v.id,
      name,
      slug,
      description,
      supports_chapters: v.supports_chapters,
      sort_order: v.sort_order,
    });

    revalidateTaxonomy();
    return { ok: true };
  } catch (err) {
    if (isSqliteUniqueError(err)) {
      return { ok: false, error: "Nama atau slug kategori sudah ada." };
    }
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Gagal menyimpan kategori.",
    };
  }
}

export async function deleteCategoryAction(id: string): Promise<ActionResponse> {
  try {
    await requireAdmin();
    deleteCategoryRecord(id);
    revalidateTaxonomy();
    return { ok: true };
  } catch (err) {
    if (isSqliteForeignKeyError(err)) {
      return {
        ok: false,
        error:
          "Kategori ini masih digunakan oleh satu atau lebih karya. Pindahkan kategorinya dulu sebelum menghapus.",
      };
    }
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
    await requireAdmin();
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

    saveGenreRecord({
      id: parsed.data.id,
      name,
      slug,
    });

    revalidateTaxonomy();
    return { ok: true };
  } catch (err) {
    if (isSqliteUniqueError(err)) {
      return { ok: false, error: "Nama atau slug genre sudah ada." };
    }
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Gagal menyimpan genre.",
    };
  }
}

export async function deleteGenreAction(id: string): Promise<ActionResponse> {
  try {
    await requireAdmin();
    deleteGenreRecord(id);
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
    await requireAdmin();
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

    saveTagRecord({
      id: parsed.data.id,
      name,
      slug,
    });

    revalidateTaxonomy();
    return { ok: true };
  } catch (err) {
    if (isSqliteUniqueError(err)) {
      return { ok: false, error: "Nama atau slug tag sudah ada." };
    }
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Gagal menyimpan tag.",
    };
  }
}

export async function deleteTagAction(id: string): Promise<ActionResponse> {
  try {
    await requireAdmin();
    deleteTagRecord(id);
    revalidateTaxonomy();
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Gagal menghapus tag.",
    };
  }
}
