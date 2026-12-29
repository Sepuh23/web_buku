"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { requireAdminAction } from "@/lib/supabase/admin-auth";
import { sanitizePlainText } from "@/lib/sanitize";
import type { ActionResponse } from "./works";

const contactSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter.").max(120),
  email: z.string().trim().email("Alamat email tidak valid.").max(200),
  subject: z.string().trim().min(2, "Subjek pesan wajib diisi.").max(200),
  message: z.string().trim().min(5, "Pesan terlalu singkat.").max(5000),
});

export async function submitContactMessageAction(
  input: z.infer<typeof contactSchema>
): Promise<ActionResponse> {
  const parsed = contactSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Formulir belum lengkap.",
    };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return {
      ok: false,
      error: "Layanan pesan belum tersambung ke Supabase.",
    };
  }

  const { error } = await supabase.from("contact_messages").insert({
    name: sanitizePlainText(parsed.data.name, 120),
    email: sanitizePlainText(parsed.data.email, 200),
    subject: sanitizePlainText(parsed.data.subject, 200),
    message: sanitizePlainText(parsed.data.message, 5000),
    is_read: false,
  });

  if (error) {
    return {
      ok: false,
      error: "Gagal mengirim pesan. Silakan coba beberapa saat lagi.",
    };
  }

  revalidatePath("/admin");
  revalidatePath("/admin/pesan");
  return { ok: true };
}

export async function toggleContactMessageReadAction(
  id: string,
  isRead: boolean
): Promise<ActionResponse> {
  try {
    const { supabase } = await requireAdminAction();
    const { error } = await supabase
      .from("contact_messages")
      .update({ is_read: isRead })
      .eq("id", id);

    if (error) return { ok: false, error: error.message };
    revalidatePath("/admin");
    revalidatePath("/admin/pesan");
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Gagal memperbarui status pesan.",
    };
  }
}

export async function deleteContactMessageAction(
  id: string
): Promise<ActionResponse> {
  try {
    const { supabase } = await requireAdminAction();
    const { error } = await supabase
      .from("contact_messages")
      .delete()
      .eq("id", id);

    if (error) return { ok: false, error: error.message };
    revalidatePath("/admin");
    revalidatePath("/admin/pesan");
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Gagal menghapus pesan.",
    };
  }
}
