"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdminAction } from "@/lib/supabase/admin-auth";
import { sanitizePlainText, sanitizeRichHtml } from "@/lib/sanitize";
import type { ActionResponse } from "./works";

const socialLinkSchema = z.object({
  platform: z.string().trim().min(1).max(60),
  label: z.string().trim().max(100),
  url: z
    .string()
    .trim()
    .url("URL media sosial tidak valid.")
    .refine(
      (url) => url.startsWith("https://") || url.startsWith("http://"),
      "URL media sosial harus diawali https:// atau http://"
    ),
});

const settingsSchema = z.object({
  site_name: z.string().trim().min(1, "Nama situs wajib diisi.").max(120),
  author_name: z.string().trim().min(1, "Nama penulis wajib diisi.").max(120),
  logo_url: z.string().trim().url().nullable().or(z.literal("")).optional(),
  hero_eyebrow: z.string().trim().max(120).default(""),
  hero_title: z.string().trim().min(1, "Judul hero wajib diisi.").max(180),
  hero_subtitle: z.string().trim().max(600).default(""),
  hero_cta_text: z.string().trim().min(1).max(80).default("Jelajahi Katalog"),
  about_title: z.string().trim().min(1).max(160),
  about_content_html: z.string().default(""),
  about_photo_url: z
    .string()
    .trim()
    .url()
    .nullable()
    .or(z.literal(""))
    .optional(),
  contact_title: z.string().trim().min(1).max(160),
  contact_intro: z.string().max(1500).default(""),
  contact_email: z
    .string()
    .trim()
    .email("Format email kontak tidak valid.")
    .or(z.literal(""))
    .default(""),
  social_links: z.array(socialLinkSchema).max(15).default([]),
  footer_note: z.string().max(400).default(""),
});

export type SettingsPayloadInput = z.infer<typeof settingsSchema>;

export async function saveSiteSettingsAction(
  input: SettingsPayloadInput
): Promise<ActionResponse> {
  try {
    const { supabase } = await requireAdminAction();
    const parsed = settingsSchema.safeParse(input);

    if (!parsed.success) {
      return {
        ok: false,
        error:
          parsed.error.issues[0]?.message ?? "Pengaturan situs tidak valid.",
      };
    }

    const v = parsed.data;
    const payload = {
      id: 1,
      site_name: sanitizePlainText(v.site_name, 120),
      author_name: sanitizePlainText(v.author_name, 120),
      logo_url: v.logo_url && v.logo_url.trim().length > 0 ? v.logo_url.trim() : null,
      hero_eyebrow: sanitizePlainText(v.hero_eyebrow, 120),
      hero_title: sanitizePlainText(v.hero_title, 180),
      hero_subtitle: sanitizePlainText(v.hero_subtitle, 600),
      hero_cta_text: sanitizePlainText(v.hero_cta_text, 80),
      about_title: sanitizePlainText(v.about_title, 160),
      about_content_html: sanitizeRichHtml(v.about_content_html),
      about_photo_url:
        v.about_photo_url && v.about_photo_url.trim().length > 0
          ? v.about_photo_url.trim()
          : null,
      contact_title: sanitizePlainText(v.contact_title, 160),
      contact_intro: sanitizePlainText(v.contact_intro, 1500),
      contact_email: sanitizePlainText(v.contact_email, 200),
      social_links: v.social_links.map((s) => ({
        platform: sanitizePlainText(s.platform, 60),
        label: sanitizePlainText(s.label || s.platform, 100),
        url: s.url.trim(),
      })),
      footer_note: sanitizePlainText(v.footer_note, 400),
    };

    const { error } = await supabase
      .from("site_settings")
      .upsert(payload, { onConflict: "id" });

    if (error) {
      return { ok: false, error: error.message };
    }

    revalidatePath("/");
    revalidatePath("/tentang");
    revalidatePath("/kontak");
    revalidatePath("/katalog");
    revalidatePath("/admin/pengaturan");
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error ? err.message : "Gagal menyimpan pengaturan situs.",
    };
  }
}
