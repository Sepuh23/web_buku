import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "./server";
import { getSupabaseEnv } from "./env";

export interface AdminSession {
  userId: string;
  email: string;
}

/**
 * Memeriksa sesi admin secara aman di sisi server:
 * 1. Memvalidasi token pengguna lewat supabase.auth.getUser() (bukan sekadar getSession).
 * 2. Memastikan user_id terdaftar resmi di tabel public.admin_users.
 */
export async function getAdminSession(): Promise<AdminSession | null> {
  const { isConfigured } = getSupabaseEnv();
  if (!isConfigured) return null;

  const supabase = await createServerSupabaseClient();
  if (!supabase) return null;

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return null;
  }

  const { data: adminRow, error: adminError } = await supabase
    .from("admin_users")
    .select("user_id, email")
    .eq("user_id", user.id)
    .maybeSingle();

  if (adminError || !adminRow) {
    return null;
  }

  return {
    userId: adminRow.user_id,
    email: adminRow.email,
  };
}

/**
 * Guard untuk halaman Admin CMS (Server Component).
 * Jika belum login atau bukan pemilik, langsung alihkan ke /admin/login.
 */
export async function requireAdminPage(): Promise<AdminSession> {
  const session = await getAdminSession();
  if (!session) {
    redirect("/admin/login");
  }
  return session;
}

/**
 * Guard untuk Server Actions dan API Route Admin.
 * Melempar error agar mutasi ditolak keras di server bila tidak berwenang.
 */
export async function requireAdminAction(): Promise<{
  session: AdminSession;
  supabase: NonNullable<Awaited<ReturnType<typeof createServerSupabaseClient>>>;
}> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    throw new Error("Koneksi Supabase belum dikonfigurasi.");
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error("Sesi admin tidak valid. Silakan masuk kembali.");
  }

  const { data: adminRow, error: adminError } = await supabase
    .from("admin_users")
    .select("user_id, email")
    .eq("user_id", user.id)
    .maybeSingle();

  if (adminError || !adminRow) {
    throw new Error("Akses ditolak. Akun ini tidak memiliki izin admin.");
  }

  return {
    session: {
      userId: adminRow.user_id,
      email: adminRow.email,
    },
    supabase,
  };
}
