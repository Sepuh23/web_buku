"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import {
  createSession,
  destroySession,
  verifyAdminCredentials,
} from "@/lib/auth";

const loginSchema = z.object({
  email: z.string().trim().email("Format email tidak valid."),
  password: z.string().min(6, "Kata sandi minimal 6 karakter."),
});

export interface LoginResult {
  error?: string;
}

export async function loginAdminAction(
  _prevState: LoginResult,
  formData: FormData
): Promise<LoginResult> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Data login tidak valid.",
    };
  }

  const verified = await verifyAdminCredentials(
    parsed.data.email,
    parsed.data.password
  );

  if (!verified.ok || !verified.email) {
    return {
      error: verified.error ?? "Email atau kata sandi salah.",
    };
  }

  await createSession(verified.email);
  redirect("/admin");
}

export async function logoutAdminAction() {
  await destroySession();
  redirect("/admin/login");
}
