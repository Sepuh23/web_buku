import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { CACHE_TAGS, invalidatePublicCaches } from "@/lib/cache-tags";
import {
  buildCachedSlidesFromGraphItem,
  checkAdminInstagramRateLimit,
  fetchInstagramGraphFeed,
} from "@/lib/instagram-server";
import { parseInstagramUrl } from "@/lib/instagram-url";
import {
  recordInstagramSyncMeta,
  upsertGraphFeedPostRecord,
} from "@/lib/repository";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    const admin = await requireAdmin();

    const rate = checkAdminInstagramRateLimit(`sync:${admin.email}`, 5, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        {
          ok: false,
          error: `Sinkronisasi dibatasi untuk melindungi kuota API. Coba lagi dalam ${rate.retryAfterSec} detik.`,
        },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSec) },
        }
      );
    }

    const fetched = await fetchInstagramGraphFeed(24);
    if (!fetched.ok || !fetched.items) {
      // PENTING: Jangan menghapus konten lama ketika sinkronisasi gagal!
      return NextResponse.json(
        { ok: false, error: fetched.error ?? "Gagal menyinkronkan feed Instagram." },
        { status: 400 }
      );
    }

    let createdDrafts = 0;
    let skippedExisting = 0;

    for (const item of fetched.items) {
      const parsed = item.permalink ? parseInstagramUrl(item.permalink) : null;
      const cached = await buildCachedSlidesFromGraphItem(item);

      const outcome = upsertGraphFeedPostRecord({
        instagramMediaId: item.id,
        instagramShortcode: parsed?.shortcode ?? null,
        instagramType: parsed?.type ?? null,
        permalink: parsed?.permalink ?? item.permalink ?? null,
        mediaType: cached.mediaType,
        coverImageUrl: cached.coverImageUrl ?? null,
        thumbnailUrl: cached.thumbnailUrl ?? cached.coverImageUrl ?? null,
        slides: cached.slides,
        caption: item.caption ?? "",
        publishedAt: item.timestamp ?? new Date().toISOString(),
      });

      if (outcome === "created") createdDrafts += 1;
      else skippedExisting += 1;
    }

    recordInstagramSyncMeta(createdDrafts + skippedExisting);
    invalidatePublicCaches(
      [CACHE_TAGS.FEED],
      ["/", "/admin", "/admin/feeds", "/admin/feed"]
    );

    return NextResponse.json({
      ok: true,
      syncedCount: createdDrafts + skippedExisting,
      createdDrafts,
      skippedExisting,
      syncedAt: new Date().toISOString(),
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Gagal memproses sinkronisasi.";
    const status =
      message.includes("Akses ditolak") || message.includes("Sesi") ? 401 : 500;
    return NextResponse.json({ ok: false, error: message }, { status });
  }
}
