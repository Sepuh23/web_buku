import { NextResponse } from "next/server";
import { requireAdminAction } from "@/lib/supabase/admin-auth";

const MAX_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_BUCKETS = new Set(["covers", "site-assets"]);
const ALLOWED_MIMES: Record<string, string[]> = {
  covers: ["image/jpeg", "image/png", "image/webp", "image/avif"],
  "site-assets": [
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/avif",
    "image/svg+xml",
  ],
};

function extensionForMime(mime: string): string {
  switch (mime) {
    case "image/jpeg":
      return "jpg";
    case "image/png":
      return "png";
    case "image/webp":
      return "webp";
    case "image/avif":
      return "avif";
    case "image/svg+xml":
      return "svg";
    default:
      return "bin";
  }
}

export async function POST(request: Request) {
  try {
    const { supabase } = await requireAdminAction();
    const formData = await request.formData();
    const file = formData.get("file");
    const bucketRaw = String(formData.get("bucket") ?? "covers");

    if (!ALLOWED_BUCKETS.has(bucketRaw)) {
      return NextResponse.json(
        { error: "Bucket penyimpanan tidak valid." },
        { status: 400 }
      );
    }

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Berkas gambar tidak ditemukan." },
        { status: 400 }
      );
    }

    if (file.size <= 0 || file.size > MAX_SIZE_BYTES) {
      return NextResponse.json(
        { error: "Ukuran gambar maksimal 5 MB." },
        { status: 400 }
      );
    }

    const allowedForBucket = ALLOWED_MIMES[bucketRaw] ?? [];
    if (!allowedForBucket.includes(file.type)) {
      return NextResponse.json(
        { error: "Format gambar harus JPG, PNG, WebP, atau AVIF." },
        { status: 400 }
      );
    }

    const ext = extensionForMime(file.type);
    const filename = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${ext}`;
    const arrayBuffer = await file.arrayBuffer();

    const { error: uploadError } = await supabase.storage
      .from(bucketRaw)
      .upload(filename, arrayBuffer, {
        contentType: file.type,
        cacheControl: "3600",
        upsert: false,
      });

    if (uploadError) {
      return NextResponse.json(
        { error: `Gagal mengunggah gambar: ${uploadError.message}` },
        { status: 500 }
      );
    }

    const { data: publicUrlData } = supabase.storage
      .from(bucketRaw)
      .getPublicUrl(filename);

    return NextResponse.json({
      url: publicUrlData.publicUrl,
      path: filename,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Gagal memproses unggahan.";
    const status = message.includes("Akses ditolak") || message.includes("Sesi")
      ? 401
      : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
