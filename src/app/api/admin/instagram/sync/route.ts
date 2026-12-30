import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import {
  buildCachedSlidesFromGraphItem,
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
    await requireAdmin();

    const fetched = await fetchInstagramGraphFeed(24);
    if (!fetched.ok || !fetched.items) {
      return NextResponse.json(
        { error: fetched.error ?? "Gagal menyinkronkan feed Instagram." },
        { status: 400 }
      );
    }

    let syncedCount = 0;
    for (const item of fetched.items) {
      const parsed = item.permalink ? parseInstagramUrl(item.permalink) : null;
      const cached = await buildCachedSlidesFromGraphItem(item);

      upsertGraphFeedPostRecord({
        instagramMediaId: item.id,
        instagramShortcode: parsed?.shortcode ?? null,
        instagramType: parsed?.type ?? null,
        permalink: parsed?.permalink ?? item.permalink ?? null,
        mediaType: cached.mediaType,
        coverImageUrl: cached.coverImageUrl ?? null,
        slides: cached.slides,
        caption: item.caption ?? "",
        publishedAt: item.timestamp ?? new Date().toISOString(),
      });
      syncedCount += 1;
    }

    recordInstagramSyncMeta(syncedCount);
    revalidatePath("/");
    revalidatePath("/admin/feed");

    return NextResponse.json({
      ok: true,
      syncedCount,
      syncedAt: new Date().toISOString(),
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Gagal memproses sinkronisasi.";
    const status =
      message.includes("Akses ditolak") || message.includes("Sesi") ? 401 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
