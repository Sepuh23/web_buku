"use client";

import { useRef, useState } from "react";
import { ImagePlus, Trash2, Loader2 } from "lucide-react";
import { useToast } from "@/components/ui/ToastProvider";

interface ImageUploaderProps {
  label: string;
  bucket: "covers" | "site-assets";
  value: string | null;
  onChange: (url: string | null) => void;
  aspect?: "book" | "square" | "logo";
  helperText?: string;
}

export function ImageUploader({
  label,
  bucket,
  value,
  onChange,
  aspect = "book",
  helperText,
}: ImageUploaderProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const { showToast } = useToast();

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("bucket", bucket);

      const res = await fetch("/api/admin/upload", {
        method: "POST",
        body: formData,
      });

      const payload = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !payload.url) {
        showToast(payload.error ?? "Gagal mengunggah gambar.", "error");
        return;
      }

      onChange(payload.url);
      showToast("Gambar berhasil diunggah.", "success");
    } catch {
      showToast("Terjadi kesalahan saat mengunggah gambar.", "error");
    } finally {
      setUploading(false);
      if (inputRef.current) {
        inputRef.current.value = "";
      }
    }
  }

  const previewClass =
    aspect === "book"
      ? "w-36 aspect-[2/3]"
      : aspect === "logo"
        ? "w-44 h-20"
        : "w-28 h-28";

  return (
    <div className="space-y-2.5">
      <p className="text-sm font-medium text-ink">{label}</p>

      <div className="flex flex-wrap items-start gap-4">
        <div
          className={`${previewClass} rounded-xl border border-dashed border-border-strong bg-cream/70 overflow-hidden flex items-center justify-center shrink-0`}
        >
          {value ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={value}
              alt={label}
              className={`w-full h-full ${
                aspect === "logo" ? "object-contain p-2" : "object-cover"
              }`}
            />
          ) : (
            <div className="text-center p-3 text-ink-muted">
              <ImagePlus className="w-6 h-6 mx-auto mb-1 opacity-70" />
              <span className="text-[11px] block">Belum ada gambar</span>
            </div>
          )}
        </div>

        <div className="space-y-2">
          <input
            ref={inputRef}
            type="file"
            accept={
              bucket === "site-assets"
                ? "image/jpeg,image/png,image/webp,image/avif,image/svg+xml"
                : "image/jpeg,image/png,image/webp,image/avif"
            }
            onChange={handleFileChange}
            className="hidden"
          />

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={uploading}
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-border-strong bg-paper hover:bg-sand text-ink text-xs font-medium transition-colors disabled:opacity-50 cursor-pointer"
            >
              {uploading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Mengunggah...</span>
                </>
              ) : (
                <>
                  <ImagePlus className="w-3.5 h-3.5" />
                  <span>{value ? "Ganti Gambar" : "Unggah Gambar"}</span>
                </>
              )}
            </button>

            {value && (
              <button
                type="button"
                disabled={uploading}
                onClick={() => onChange(null)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-red-200 text-red-700 hover:bg-red-50 text-xs font-medium transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Hapus</span>
              </button>
            )}
          </div>

          {helperText && (
            <p className="text-xs text-ink-muted max-w-xs leading-relaxed">
              {helperText}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
