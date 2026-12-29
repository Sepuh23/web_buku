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
};

export function ensureUploadsDir(): string {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  return UPLOADS_DIR;
}

export function sanitizeUploadFilename(rawFilename: string): {
  filename: string;
  contentType: string;
  fullPath: string;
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

  return { filename: base, contentType, fullPath };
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

  try {
    if (fs.existsSync(safe.fullPath)) {
      fs.unlinkSync(safe.fullPath);
    }
  } catch {
    // Abaikan kegagalan hapus file agar mutasi database tetap aman
  }
}
