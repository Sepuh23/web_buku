"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import {
  deleteContactMessageRecord,
  insertContactMessage,
  toggleContactMessageReadRecord,
} from "@/lib/repository";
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

  try {
    insertContactMessage({
      name: sanitizePlainText(parsed.data.name, 120),
      email: sanitizePlainText(parsed.data.email, 200),
      subject: sanitizePlainText(parsed.data.subject, 200),
      message: sanitizePlainText(parsed.data.message, 5000),
    });

    revalidatePath("/admin");
    revalidatePath("/admin/pesan");
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: "Gagal mengirim pesan. Silakan coba beberapa saat lagi.",
    };
  }
}

export async function toggleContactMessageReadAction(
  id: string,
  isRead: boolean
): Promise<ActionResponse> {
  try {
    await requireAdmin();
    toggleContactMessageReadRecord(id, isRead);
    revalidatePath("/admin");
    revalidatePath("/admin/pesan");
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error ? err.message : "Gagal memperbarui status pesan.",
    };
  }
}

export async function deleteContactMessageAction(
  id: string
): Promise<ActionResponse> {
  try {
    await requireAdmin();
    deleteContactMessageRecord(id);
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
