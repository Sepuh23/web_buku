import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { ensureUploadsDir } from "@/lib/uploads";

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

function extensionForMime(mime: string): string | null {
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
      return null;
  }
}

export async function POST(request: Request) {
  try {
    await requireAdmin();
    const formData = await request.formData();
    const file = formData.get("file");
    const bucketRaw = String(formData.get("bucket") ?? "covers");

    if (!ALLOWED_BUCKETS.has(bucketRaw)) {
      return NextResponse.json(
        { error: "Kategori penyimpanan tidak valid." },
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
    if (!ext) {
      return NextResponse.json(
        { error: "Format gambar tidak didukung." },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());

    // Tolak SVG berbahaya yang mengandung script/event handler
    if (ext === "svg") {
      const text = buffer.toString("utf8");
      if (/<script[\s>]|on\w+\s*=|javascript:/i.test(text)) {
        return NextResponse.json(
          { error: "Berkas SVG tidak aman dan ditolak." },
          { status: 400 }
        );
      }
    }

    const uploadsDir = ensureUploadsDir();
    const filename = `${crypto.randomUUID()}.${ext}`;
    const fullPath = path.join(uploadsDir, filename);

    await fs.writeFile(fullPath, buffer);

    return NextResponse.json({
      url: `/api/uploads/${filename}`,
      path: filename,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Gagal memproses unggahan.";
    const status =
      message.includes("Akses ditolak") || message.includes("Sesi") ? 401 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
