import fs from "fs/promises";
import { NextResponse } from "next/server";
import { sanitizeUploadFilename } from "@/lib/uploads";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ filename: string }> }
) {
  const { filename } = await context.params;
  const safe = sanitizeUploadFilename(filename);

  if (!safe) {
    return NextResponse.json(
      { error: "Berkas tidak ditemukan." },
      { status: 404 }
    );
  }

  try {
    // Negosiasi AVIF otomatis untuk gambar .webp jika versi .avif tersedia & browser mendukung
    let targetPath = safe.fullPath;
    let targetContentType = safe.contentType;
    let varyAccept = false;

    const acceptHeader = request.headers.get("accept") ?? "";
    if (
      safe.ext === ".webp" &&
      !safe.filename.startsWith("thumb-") &&
      acceptHeader.includes("image/avif")
    ) {
      const avifCandidate = sanitizeUploadFilename(
        safe.filename.replace(/\.webp$/i, ".avif")
      );
      if (avifCandidate) {
        try {
          await fs.access(avifCandidate.fullPath);
          targetPath = avifCandidate.fullPath;
          targetContentType = "image/avif";
          varyAccept = true;
        } catch {
          // Gunakan WebP asli
        }
      }
    }

    const stat = await fs.stat(targetPath);
    const totalSize = stat.size;
    const etag = `"${stat.size.toString(16)}-${Math.floor(stat.mtimeMs).toString(16)}"`;

    if (request.headers.get("if-none-match") === etag) {
      return new NextResponse(null, {
        status: 304,
        headers: {
          ETag: etag,
          "Cache-Control": "public, max-age=31536000, immutable",
          ...(varyAccept ? { Vary: "Accept" } : {}),
        },
      });
    }

    // Dukungan HTTP Range (206 Partial Content) untuk pemutaran video MP4/WebM mulus
    const rangeHeader = request.headers.get("range");
    if (
      rangeHeader &&
      (targetContentType === "video/mp4" || targetContentType === "video/webm")
    ) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim());
      if (match) {
        const start = match[1] ? Number.parseInt(match[1], 10) : 0;
        const end = match[2]
          ? Math.min(totalSize - 1, Number.parseInt(match[2], 10))
          : totalSize - 1;

        if (start >= totalSize || start > end) {
          return new NextResponse(null, {
            status: 416,
            headers: { "Content-Range": `bytes */${totalSize}` },
          });
        }

        const chunkSize = end - start + 1;
        const handle = await fs.open(targetPath, "r");
        try {
          const chunk = Buffer.alloc(chunkSize);
          await handle.read(chunk, 0, chunkSize, start);
          return new NextResponse(chunk, {
            status: 206,
            headers: {
              "Content-Type": targetContentType,
              "Content-Length": String(chunkSize),
              "Content-Range": `bytes ${start}-${end}/${totalSize}`,
              "Accept-Ranges": "bytes",
              ETag: etag,
              "Cache-Control": "public, max-age=31536000, immutable",
              "X-Content-Type-Options": "nosniff",
            },
          });
        } finally {
          await handle.close();
        }
      }
    }

    const fileBuffer = await fs.readFile(targetPath);
    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        "Content-Type": targetContentType,
        "Content-Length": String(fileBuffer.length),
        "Accept-Ranges": "bytes",
        ETag: etag,
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
        ...(varyAccept ? { Vary: "Accept" } : {}),
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Berkas tidak ditemukan." },
      { status: 404 }
    );
  }
}
