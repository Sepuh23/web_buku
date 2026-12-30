import fs from "fs";
import path from "path";

const RAW_UPLOADS_DIR =
  process.env.UPLOADS_DIR?.trim() || path.join(process.cwd(), "data", "uploads");

export const UPLOADS_DIR = path.isAbsolute(RAW_UPLOADS_DIR)
  ? RAW_UPLOADS_DIR
  : path.resolve(/*turbopackIgnore: true*/ process.cwd(), RAW_UPLOADS_DIR);

const SAFE_FILENAME_RE = /^[a-zA-Z0-9._-]+$/;

const EXT_TO_CONTENT_TYPE: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".svg": "image/svg+xml",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
};

export function ensureUploadsDir(): string {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  return UPLOADS_DIR;
}

export function sanitizeUploadFilename(rawFilename: string): {
  filename: string;
  contentType: string;
  fullPath: string;
  ext: string;
} | null {
  const base = path.basename(rawFilename);
  if (!base || base !== rawFilename || !SAFE_FILENAME_RE.test(base)) {
    return null;
  }
  if (base.startsWith(".") || base.includes("..")) {
    return null;
  }

  const ext = path.extname(base).toLowerCase();
  const contentType = EXT_TO_CONTENT_TYPE[ext];
  if (!contentType) {
    return null;
  }

  const resolvedDir = path.resolve(UPLOADS_DIR);
  const fullPath = path.resolve(resolvedDir, base);
  if (!fullPath.startsWith(resolvedDir + path.sep)) {
    return null;
  }

  return { filename: base, contentType, fullPath, ext };
}

/**
 * Mencari URL thumbnail WebP pendamping jika gambar disimpan via media-optimizer.
 * Misal `/api/uploads/img-abc.webp` -> `/api/uploads/thumb-img-abc.webp`.
 */
export function resolveThumbnailUploadUrl(
  url: string | null | undefined
): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed.startsWith("/api/uploads/")) return null;
  const name = trimmed.slice("/api/uploads/".length);
  if (name.startsWith("thumb-")) return trimmed;
  if (!name.endsWith(".webp")) return null;
  const thumbName = `thumb-${name}`;
  const safe = sanitizeUploadFilename(thumbName);
  if (safe && fs.existsSync(safe.fullPath)) {
    return `/api/uploads/${thumbName}`;
  }
  return null;
}

export function isValidMediaUrl(value: string | null | undefined): boolean {
  if (!value || value.trim().length === 0) return true;
  const trimmed = value.trim();

  if (trimmed.startsWith("/api/uploads/")) {
    const rawName = trimmed.slice("/api/uploads/".length);
    return sanitizeUploadFilename(rawName) !== null;
  }

  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function deleteLocalUploadByUrl(url: string | null | undefined): void {
  if (!url) return;
  const trimmed = url.trim();
  if (!trimmed.startsWith("/api/uploads/")) return;

  const rawName = trimmed.slice("/api/uploads/".length);
  const safe = sanitizeUploadFilename(rawName);
  if (!safe) return;

  const candidates = [safe.fullPath];
  if (safe.ext === ".webp" && !safe.filename.startsWith("thumb-")) {
    const base = safe.filename.slice(0, -".webp".length);
    const thumbSafe = sanitizeUploadFilename(`thumb-${base}.webp`);
    const avifSafe = sanitizeUploadFilename(`${base}.avif`);
    if (thumbSafe) candidates.push(thumbSafe.fullPath);
    if (avifSafe) candidates.push(avifSafe.fullPath);
  }

  for (const filePath of candidates) {
    try {
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    } catch {
      // Abaikan kegagalan hapus file agar mutasi database tetap aman
    }
  }
}
