import { NextResponse } from "next/server";
import { getPublicFeedPage } from "@/lib/repository";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const page = Math.max(1, Number.parseInt(searchParams.get("page") ?? "1", 10) || 1);
    const limit = Math.min(
      24,
      Math.max(1, Number.parseInt(searchParams.get("limit") ?? "6", 10) || 6)
    );
    const tab = (searchParams.get("tab") ?? "all").toLowerCase();

    const data = getPublicFeedPage({ page, limit, tab });
    return NextResponse.json(data, {
      status: 200,
      headers: {
        "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Gagal memuat feed publik." },
      { status: 500 }
    );
  }
}
