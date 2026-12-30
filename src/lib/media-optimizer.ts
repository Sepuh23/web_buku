import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import sharp from "sharp";
import { ensureUploadsDir } from "@/lib/uploads";

export interface OptimizedImageResult {
  url: string;
  thumbnailUrl: string;
  avifUrl: string | null;
  filename: string;
  thumbnailFilename: string;
  width: number;
  height: number;
  sizeBytes: number;
  mediaType: "image";
}

export interface SavedVideoResult {
  url: string;
  filename: string;
  sizeBytes: number;
  mediaType: "video";
}

export const MAX_IMAGE_UPLOAD_BYTES = 6 * 1024 * 1024; // 6 MB
export const MAX_VIDEO_UPLOAD_BYTES = 25 * 1024 * 1024; // 25 MB

/**
 * Mengoptimalkan gambar raster menjadi:
 * 1) Full-size terkompresi WebP (maks lebar 1400px, quality 82)
 * 2) Versi AVIF pendamping untuk negosiasi Accept: image/avif (quality 52)
 * 3) Thumbnail katalog/feed WebP (lebar 480px, quality 76)
 * Sekaligus memvalidasi isi gambar asli via sharp (mencegah MIME spoofing).
 */
export async function optimizeAndSaveImage(
  buffer: Buffer,
  options?: {
    prefix?: string;
    maxWidth?: number;
    thumbWidth?: number;
    generateAvif?: boolean;
  }
): Promise<OptimizedImageResult> {
  if (buffer.length <= 0 || buffer.length > MAX_IMAGE_UPLOAD_BYTES) {
    throw new Error("Ukuran gambar maksimal 6 MB.");
  }

  const meta = await sharp(buffer, { failOn: "error" }).metadata();
  if (!meta.width || !meta.height || !meta.format) {
    throw new Error("Berkas gambar tidak valid atau rusak.");
  }

  const allowedFormats = new Set(["jpeg", "png", "webp", "avif", "gif"]);
  if (!allowedFormats.has(meta.format)) {
    throw new Error("Format gambar harus JPG, PNG, WebP, atau AVIF.");
  }

  const uploadsDir = ensureUploadsDir();
  const baseId = `${options?.prefix ?? "img"}-${crypto.randomUUID()}`;
  const maxWidth = options?.maxWidth ?? 1400;
  const thumbWidth = options?.thumbWidth ?? 480;

  // Full-size WebP terkompresi (auto-orient sesuai EXIF & strip metadata EXIF)
  const fullPipeline = sharp(buffer)
    .rotate()
    .resize({ width: maxWidth, withoutEnlargement: true });

  const fullWebp = await fullPipeline
    .clone()
    .webp({ quality: 82, effort: 4 })
    .toBuffer({ resolveWithObject: true });

  const filename = `${baseId}.webp`;
  await fs.writeFile(path.join(uploadsDir, filename), fullWebp.data);

  // Thumbnail ringan untuk katalog & grid feed
  const thumbBuffer = await fullPipeline
    .clone()
    .resize({ width: thumbWidth, withoutEnlargement: true })
    .webp({ quality: 76, effort: 4 })
    .toBuffer();

  const thumbnailFilename = `thumb-${baseId}.webp`;
  await fs.writeFile(path.join(uploadsDir, thumbnailFilename), thumbBuffer);

  // Versi AVIF opsional (untuk peramban modern lewat Content Negotiation)
  let avifUrl: string | null = null;
  if (options?.generateAvif !== false) {
    try {
      const avifBuffer = await fullPipeline
        .clone()
        .avif({ quality: 52, effort: 3 })
        .toBuffer();
      const avifFilename = `${baseId}.avif`;
      await fs.writeFile(path.join(uploadsDir, avifFilename), avifBuffer);
      avifUrl = `/api/uploads/${avifFilename}`;
    } catch {
      // Tetap lanjut memakai WebP bila encoder AVIF gagal
      avifUrl = null;
    }
  }

  return {
    url: `/api/uploads/${filename}`,
    thumbnailUrl: `/api/uploads/${thumbnailFilename}`,
    avifUrl,
    filename,
    thumbnailFilename,
    width: fullWebp.info.width,
    height: fullWebp.info.height,
    sizeBytes: fullWebp.data.length,
    mediaType: "image",
  };
}

/**
 * Validasi magic bytes & simpan video MP4 / WebM untuk Feed CMS manual.
 */
export async function validateAndSaveVideo(
  buffer: Buffer,
  mimeType: string
): Promise<SavedVideoResult> {
  if (buffer.length <= 0 || buffer.length > MAX_VIDEO_UPLOAD_BYTES) {
    throw new Error("Ukuran video maksimal 25 MB.");
  }

  let ext: "mp4" | "webm" | null = null;
  if (mimeType === "video/mp4") {
    // Magic bytes MP4: 'ftyp' di offset 4..8
    const box = buffer.subarray(4, 8).toString("ascii");
    if (box !== "ftyp") {
      throw new Error("Berkas MP4 tidak valid.");
    }
    ext = "mp4";
  } else if (mimeType === "video/webm") {
    // Magic bytes WebM/EBML: 0x1A 0x45 0xDF 0xA3
    if (
      buffer.length < 4 ||
      buffer[0] !== 0x1a ||
      buffer[1] !== 0x45 ||
      buffer[2] !== 0xdf ||
      buffer[3] !== 0xa3
    ) {
      throw new Error("Berkas WebM tidak valid.");
    }
    ext = "webm";
  } else {
    throw new Error("Format video harus MP4 atau WebM.");
  }

  const uploadsDir = ensureUploadsDir();
  const filename = `vid-${crypto.randomUUID()}.${ext}`;
  await fs.writeFile(path.join(uploadsDir, filename), buffer);

  return {
    url: `/api/uploads/${filename}`,
    filename,
    sizeBytes: buffer.length,
    mediaType: "video",
  };
}
