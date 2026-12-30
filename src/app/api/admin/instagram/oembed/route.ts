import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import {
  checkAdminInstagramRateLimit,
  fetchInstagramOembedMetadata,
} from "@/lib/instagram-server";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const admin = await requireAdmin();

    const rate = checkAdminInstagramRateLimit(`oembed:${admin.email}`, 25, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        {
          ok: false,
          errorCode: "rate_limited",
          error: `Terlalu banyak permintaan impor. Coba kembali dalam ${rate.retryAfterSec} detik.`,
        },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSec) },
        }
      );
    }

    const body = (await request.json().catch(() => ({}))) as {
      url?: unknown;
      bypassCache?: unknown;
    };
    const rawUrl = typeof body.url === "string" ? body.url : "";
    const bypassCache = body.bypassCache === true;

    const result = await fetchInstagramOembedMetadata(rawUrl, { bypassCache });

    // Kembalikan 200 dengan struktur errorCode terklasifikasi agar modal admin
    // bisa menampilkan pesan yang tepat (private/deleted/invalid_url/api_error) + tombol fallback manual.
    const status = result.errorCode === "invalid_url" ? 400 : 200;
    return NextResponse.json(result, { status });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Gagal mengambil metadata Instagram.";
    const status =
      message.includes("Akses ditolak") || message.includes("Sesi") ? 401 : 500;
    return NextResponse.json(
      { ok: false, errorCode: "api_error", error: message },
      { status }
    );
  }
}
