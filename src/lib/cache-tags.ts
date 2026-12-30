import { revalidatePath, revalidateTag } from "next/cache";

export const CACHE_TAGS = {
  SETTINGS: "public-settings",
  HOME: "public-home",
  FEED: "public-feed",
  WORKS: "public-works",
  TAXONOMIES: "public-taxonomies",
} as const;

export type CacheTagValue = (typeof CACHE_TAGS)[keyof typeof CACHE_TAGS];

/**
 * Menginvalidasi cache server-side secara langsung saat admin memperbarui konten
 * menggunakan Next.js 16 revalidateTag(tag, { expire: 0 }) + revalidatePath.
 */
export function invalidatePublicCaches(
  tags: CacheTagValue[],
  paths: string[] = ["/"]
): void {
  for (const tag of tags) {
    try {
      revalidateTag(tag, { expire: 0 });
    } catch {
      // Abaikan jika dipanggil di luar request context (mis. CLI seed script)
    }
  }
  for (const p of paths) {
    try {
      revalidatePath(p);
    } catch {
      // Abaikan di luar request context
    }
  }
}
