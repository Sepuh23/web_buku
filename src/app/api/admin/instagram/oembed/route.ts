import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { fetchInstagramOembedMetadata } from "@/lib/instagram-server";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    await requireAdmin();

    const body = (await request.json().catch(() => ({}))) as { url?: unknown };
    const rawUrl = typeof body.url === "string" ? body.url : "";

    const result = await fetchInstagramOembedMetadata(rawUrl);
    if (!result.ok) {
      return NextResponse.json(
        { error: result.error ?? "URL Instagram tidak valid." },
        { status: 400 }
      );
    }

    return NextResponse.json(result);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Gagal mengambil metadata Instagram.";
    const status =
      message.includes("Akses ditolak") || message.includes("Sesi") ? 401 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
