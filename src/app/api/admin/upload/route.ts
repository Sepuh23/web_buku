import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { ensureUploadsDir } from "@/lib/uploads";
import {
  MAX_IMAGE_UPLOAD_BYTES,
  MAX_VIDEO_UPLOAD_BYTES,
  optimizeAndSaveImage,
  validateAndSaveVideo,
} from "@/lib/media-optimizer";

const ALLOWED_BUCKETS = new Set(["covers", "site-assets", "feed-media"]);

const IMAGE_MIMES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
]);
const VIDEO_MIMES = new Set(["video/mp4", "video/webm"]);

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
        { error: "Berkas media tidak ditemukan." },
        { status: 400 }
      );
    }

    const mime = (file.type || "").toLowerCase();

    // 1. Upload Video (khusus bucket feed-media)
    if (VIDEO_MIMES.has(mime)) {
      if (bucketRaw !== "feed-media") {
        return NextResponse.json(
          { error: "Video hanya dapat diunggah untuk media Feed." },
          { status: 400 }
        );
      }
      if (file.size <= 0 || file.size > MAX_VIDEO_UPLOAD_BYTES) {
        return NextResponse.json(
          { error: "Ukuran video maksimal 25 MB." },
          { status: 400 }
        );
      }
      const buffer = Buffer.from(await file.arrayBuffer());
      const saved = await validateAndSaveVideo(buffer, mime);
      return NextResponse.json({
        url: saved.url,
        thumbnailUrl: null,
        path: saved.filename,
        mediaType: "video",
        sizeBytes: saved.sizeBytes,
      });
    }

    // 2. Upload SVG (khusus site-assets, dengan sanitasi script)
    if (mime === "image/svg+xml") {
      if (bucketRaw !== "site-assets") {
        return NextResponse.json(
          { error: "SVG hanya diizinkan untuk aset situs." },
          { status: 400 }
        );
      }
      if (file.size <= 0 || file.size > MAX_IMAGE_UPLOAD_BYTES) {
        return NextResponse.json(
          { error: "Ukuran berkas maksimal 6 MB." },
          { status: 400 }
        );
      }
      const buffer = Buffer.from(await file.arrayBuffer());
      const text = buffer.toString("utf8");
      if (/<script[\s>]|on\w+\s*=|javascript:/i.test(text)) {
        return NextResponse.json(
          { error: "Berkas SVG tidak aman dan ditolak." },
          { status: 400 }
        );
      }
      const uploadsDir = ensureUploadsDir();
      const filename = `asset-${crypto.randomUUID()}.svg`;
      await fs.writeFile(path.join(uploadsDir, filename), buffer);
      return NextResponse.json({
        url: `/api/uploads/${filename}`,
        thumbnailUrl: `/api/uploads/${filename}`,
        path: filename,
        mediaType: "image",
      });
    }

    // 3. Upload Gambar Raster -> Optimasi otomatis WebP + AVIF + Thumbnail WebP
    if (!IMAGE_MIMES.has(mime)) {
      return NextResponse.json(
        {
          error:
            bucketRaw === "feed-media"
              ? "Format media harus JPG, PNG, WebP, AVIF, MP4, atau WebM."
              : "Format gambar harus JPG, PNG, WebP, atau AVIF.",
        },
        { status: 400 }
      );
    }

    if (file.size <= 0 || file.size > MAX_IMAGE_UPLOAD_BYTES) {
      return NextResponse.json(
        { error: "Ukuran gambar maksimal 6 MB." },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const optimized = await optimizeAndSaveImage(buffer, {
      prefix: bucketRaw === "covers" ? "cover" : bucketRaw === "feed-media" ? "feed" : "asset",
      maxWidth: bucketRaw === "covers" ? 1000 : 1400,
      thumbWidth: 480,
      generateAvif: true,
    });

    return NextResponse.json({
      url: optimized.url,
      thumbnailUrl: optimized.thumbnailUrl,
      avifUrl: optimized.avifUrl,
      path: optimized.filename,
      width: optimized.width,
      height: optimized.height,
      sizeBytes: optimized.sizeBytes,
      mediaType: "image",
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Gagal memproses unggahan.";
    const status =
      message.includes("Akses ditolak") || message.includes("Sesi")
        ? 401
        : message.includes("tidak valid") ||
            message.includes("maksimal") ||
            message.includes("Format")
          ? 400
          : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
