export function getSupabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  const anonKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    "";

  const isConfigured =
    Boolean(url) &&
    Boolean(anonKey) &&
    url.startsWith("http") &&
    !url.includes("proyek-anda.supabase.co");

  return {
    url,
    anonKey,
    isConfigured,
  };
}
