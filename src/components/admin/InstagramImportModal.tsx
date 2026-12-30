"use client";

import { useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  ExternalLink,
  Link2,
  Loader2,
  PenLine,
  RefreshCw,
  Upload,
  X,
} from "lucide-react";
import type {
  FeedAccent,
  FeedHighlightGroup,
  FeedUnifiedContentType,
  PublicationStatus,
} from "@/types/database";
import type { InstagramImportErrorCode } from "@/lib/instagram-server";
import { parseInstagramUrl } from "@/lib/instagram-url";
import { saveFeedPostAction } from "@/actions/instagram";
import { useToast } from "@/components/ui/ToastProvider";

interface OembedApiResponse {
  ok: boolean;
  errorCode: InstagramImportErrorCode;
  parsed?: {
    type: "p" | "reel" | "tv";
    shortcode: string;
    permalink: string;
    embedUrl: string;
  };
  embedHtml?: string;
  coverImageUrl?: string;
  thumbnailUrl?: string;
  width?: number;
  height?: number;
  title?: string;
  caption?: string;
  authorName?: string;
  usedOembed?: boolean;
  cached?: boolean;
  notice?: string;
  error?: string;
}

export interface InstagramImportModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  onSwitchToManual: (prefill: {
    instagramUrl?: string;
    title?: string;
    caption?: string;
    category?: string;
  }) => void;
}

const CATEGORIES: FeedHighlightGroup[] = [
  "Terbaru",
  "Cerpen",
  "Novel",
  "Puisi",
  "Catatan",
];

export function InstagramImportModal({
  open,
  onClose,
  onSaved,
  onSwitchToManual,
}: InstagramImportModalProps) {
  const { showToast } = useToast();
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingThumb, setUploadingThumb] = useState(false);
  const [result, setResult] = useState<OembedApiResponse | null>(null);

  // Field kustomisasi admin sebelum konfirmasi simpan
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [caption, setCaption] = useState("");
  const [category, setCategory] = useState<FeedHighlightGroup>("Terbaru");
  const [feedType, setFeedType] = useState<FeedUnifiedContentType>("quote");
  const [accent, setAccent] = useState<FeedAccent>("terracotta");
  const [localThumbUrl, setLocalThumbUrl] = useState<string | null>(null);

  const clientParsed = useMemo(
    () => (url.trim() ? parseInstagramUrl(url) : null),
    [url]
  );

  if (!open) return null;

  function resetAll() {
    setUrl("");
    setResult(null);
    setTitle("");
    setDescription("");
    setCaption("");
    setCategory("Terbaru");
    setFeedType("quote");
    setAccent("terracotta");
    setLocalThumbUrl(null);
  }

  async function handleFetchOembed(bypassCache = false) {
    if (!url.trim()) {
      setResult({
        ok: false,
        errorCode: "invalid_url",
        error: "URL Instagram tidak valid.",
      });
      return;
    }

    setLoading(true);
    setResult(null);
    try {
      const res = await fetch("/api/admin/instagram/oembed", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: url.trim(), bypassCache }),
      });
      const data = (await res.json()) as OembedApiResponse;
      setResult(data);

      if (data.parsed?.permalink) {
        setUrl(data.parsed.permalink);
      }
      if (data.parsed?.type === "reel") {
        setFeedType("reel");
      }
      if (data.title && !title) {
        setTitle(data.title);
      }
      if (data.caption && !caption) {
        setCaption(data.caption);
      }
      if (data.thumbnailUrl || data.coverImageUrl) {
        setLocalThumbUrl(data.thumbnailUrl ?? data.coverImageUrl ?? null);
      }
    } catch {
      setResult({
        ok: false,
        errorCode: "api_error",
        error:
          "Konten belum dapat diimpor. Silakan coba kembali atau gunakan input manual.",
      });
    } finally {
      setLoading(false);
    }
  }

  async function handleUploadLocalThumb(file: File) {
    setUploadingThumb(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("bucket", "feed-media");
      const res = await fetch("/api/admin/upload", {
        method: "POST",
        body: formData,
      });
      const data = (await res.json()) as {
        url?: string;
        thumbnailUrl?: string;
        error?: string;
      };
      if (!res.ok || !data.url) {
        showToast(data.error ?? "Gagal mengunggah thumbnail.", "error");
        return;
      }
      setLocalThumbUrl(data.thumbnailUrl ?? data.url);
      showToast("Thumbnail lokal dioptimalkan ke WebP.", "success");
    } catch {
      showToast("Gagal mengunggah thumbnail.", "error");
    } finally {
      setUploadingThumb(false);
    }
  }

  async function handleConfirmSave(
    targetStatus: PublicationStatus,
    saveAsFailedReference = false
  ) {
    const permalink = result?.parsed?.permalink ?? clientParsed?.permalink;
    if (!permalink) {
      showToast("URL Instagram tidak valid.", "error");
      return;
    }

    setSaving(true);
    const res = await saveFeedPostAction({
      title:
        title.trim() ||
        result?.title ||
        `Postingan Instagram (${result?.parsed?.shortcode ?? "IG"})`,
      instagramUrl: permalink,
      sourceType: "instagram_import",
      embedHtml: result?.embedHtml ?? null,
      mediaType:
        feedType === "reel"
          ? "VIDEO"
          : feedType === "carousel"
            ? "CAROUSEL_ALBUM"
            : "IMAGE",
      feedContentType: feedType,
      contentType:
        feedType === "novel" || feedType === "poetry" || feedType === "short_story"
          ? feedType
          : "quote",
      accent,
      coverImageUrl: result?.coverImageUrl ?? localThumbUrl ?? null,
      thumbnailUrl: localThumbUrl ?? result?.thumbnailUrl ?? null,
      caption: caption.trim() || description.trim(),
      description: description.trim(),
      category,
      highlightGroup: category,
      author: result?.authorName || "Ahmad Farel",
      status: targetStatus,
      importStatus: saveAsFailedReference
        ? "failed"
        : result?.ok
          ? "imported"
          : "failed",
      importError: saveAsFailedReference
        ? (result?.error ?? "Konten belum dapat diimpor.")
        : null,
      isPinned: false,
      isVisible: targetStatus === "published",
      upsertBySourceUrl: true,
    });
    setSaving(false);

    if (!res.ok) {
      showToast(res.error ?? "Gagal menyimpan hasil impor.", "error");
      return;
    }

    showToast(
      targetStatus === "published"
        ? "Postingan Instagram disimpan dan dipublikasikan."
        : "Postingan Instagram disimpan sebagai Draft.",
      "success"
    );
    resetAll();
    onSaved();
    onClose();
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-ig-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/55 backdrop-blur-[4px]"
    >
      <div className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-paper border border-border-warm shadow-2xl">
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 px-6 py-4 bg-paper border-b border-border-warm">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-terracotta">
              Meta oEmbed API v27.0 Resmi
            </p>
            <h2
              id="import-ig-modal-title"
              className="font-serif text-2xl font-bold text-ink"
            >
              Import dari Instagram
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              resetAll();
              onClose();
            }}
            aria-label="Tutup modal import Instagram"
            className="p-2 rounded-lg border border-border-warm text-ink-soft hover:text-ink hover:bg-sand cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Step 1: Input URL */}
          <div className="space-y-2">
            <label
              htmlFor="import-ig-url-input"
              className="block text-sm font-medium text-ink"
            >
              URL Postingan atau Reels Instagram
            </label>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Link2 className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="import-ig-url-input"
                  type="url"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void handleFetchOembed(false);
                    }
                  }}
                  placeholder="https://www.instagram.com/p/POST_ID/"
                  className="w-full rounded-xl border border-border-strong bg-cream/60 pl-10 pr-4 py-2.5 text-sm text-ink focus:outline-none focus:border-terracotta"
                />
              </div>

              <button
                type="button"
                disabled={loading || !url.trim()}
                onClick={() => handleFetchOembed(false)}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-terracotta hover:bg-terracotta-dark text-white text-sm font-medium disabled:opacity-50 cursor-pointer shrink-0 transition-colors"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Download className="w-4 h-4" />
                )}
                <span>{loading ? "Memeriksa..." : "Ambil Preview"}</span>
              </button>
            </div>

            {url.trim() && (
              <p
                className={`text-xs ${
                  clientParsed ? "text-emerald-800" : "text-red-700"
                }`}
              >
                {clientParsed
                  ? `Domain resmi tervalidasi (${clientParsed.type.toUpperCase()} · ${clientParsed.shortcode})`
                  : "URL Instagram tidak valid. Pastikan domain adalah instagram.com dengan path /p/, /reel/, atau /tv/."}
              </p>
            )}
          </div>

          {/* Step 2: Feedback Error 5-Way & Fallback Manual */}
          {result && !result.ok && (
            <div
              role="alert"
              className="rounded-xl border border-amber-300 bg-amber-50/90 p-4 space-y-3"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-5 h-5 text-amber-800 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-amber-950">
                    {result.error}
                  </p>
                  {result.notice && (
                    <p className="text-xs text-amber-900/90">{result.notice}</p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    onSwitchToManual({
                      instagramUrl: result.parsed?.permalink ?? url.trim(),
                      title,
                      caption,
                      category,
                    });
                    resetAll();
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-ink text-cream text-xs font-medium hover:opacity-90 cursor-pointer"
                >
                  <PenLine className="w-3.5 h-3.5" />
                  <span>Gunakan Input Manual</span>
                </button>

                {result.errorCode !== "invalid_url" && (
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => handleFetchOembed(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-amber-400 bg-white text-amber-950 text-xs font-medium hover:bg-amber-100 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Coba Lagi</span>
                  </button>
                )}

                {result.parsed && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleConfirmSave("draft", true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-border-strong bg-paper text-ink text-xs font-medium hover:bg-sand cursor-pointer"
                  >
                    <span>Simpan sebagai Draft Gagal Impor</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Step 3: Preview Sukses + Kustomisasi Metadata & Thumbnail Lokal */}
          {result?.ok && result.parsed && (
            <div className="space-y-4">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                <div className="text-xs text-emerald-950 space-y-1">
                  <p className="font-semibold">
                    Postingan publik ditemukan{" "}
                    {result.cached ? "(dari cache)" : "(Meta oEmbed v27.0)"}
                  </p>
                  <p>{result.notice}</p>
                  <a
                    href={result.parsed.permalink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-terracotta font-medium hover:underline"
                  >
                    <span>Lihat di Instagram</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>

              {/* Preview Card Ringkas */}
              <div className="grid grid-cols-1 sm:grid-cols-[150px_1fr] gap-4 rounded-xl border border-border-warm bg-cream/60 p-4">
                <div className="space-y-2">
                  <div className="aspect-[4/5] w-full rounded-lg overflow-hidden border border-border-warm bg-band flex items-center justify-center">
                    {localThumbUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={localThumbUrl}
                        alt="Thumbnail preview"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-[11px] text-ink-muted text-center px-2">
                        Embed Resmi IG
                      </span>
                    )}
                  </div>
                  <label className="flex items-center justify-center gap-1.5 w-full px-2.5 py-1.5 rounded-lg border border-border-strong bg-paper hover:bg-sand text-[11px] font-medium text-ink cursor-pointer">
                    <Upload className="w-3 h-3" />
                    <span>
                      {uploadingThumb ? "Mengunggah..." : "Ganti Thumbnail"}
                    </span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/avif"
                      className="hidden"
                      disabled={uploadingThumb}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleUploadLocalThumb(f);
                      }}
                    />
                  </label>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-ink-soft mb-1">
                      Judul Editorial
                    </label>
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Judul singkat untuk kartu feed..."
                      className="w-full rounded-lg border border-border-strong bg-paper px-3 py-2 text-sm text-ink"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs font-medium text-ink-soft mb-1">
                        Kategori
                      </label>
                      <select
                        value={category}
                        onChange={(e) =>
                          setCategory(e.target.value as FeedHighlightGroup)
                        }
                        className="w-full rounded-lg border border-border-strong bg-paper px-2.5 py-2 text-xs text-ink"
                      >
                        {CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-ink-soft mb-1">
                        Tipe Konten
                      </label>
                      <select
                        value={feedType}
                        onChange={(e) =>
                          setFeedType(e.target.value as FeedUnifiedContentType)
                        }
                        className="w-full rounded-lg border border-border-strong bg-paper px-2.5 py-2 text-xs text-ink"
                      >
                        <option value="quote">Kutipan</option>
                        <option value="carousel">Carousel</option>
                        <option value="reel">Reel / Video</option>
                        <option value="short_story">Cerpen</option>
                        <option value="novel">Novel</option>
                        <option value="poetry">Puisi</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-ink-soft mb-1">
                      Deskripsi / Caption
                    </label>
                    <textarea
                      rows={3}
                      value={caption}
                      onChange={(e) => setCaption(e.target.value)}
                      placeholder="Catatan singkat atau caption postingan..."
                      className="w-full rounded-lg border border-border-strong bg-paper px-3 py-2 text-xs text-ink"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-ink-soft mb-1">
                      Catatan Tambahan (Opsional)
                    </label>
                    <input
                      type="text"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Ringkasan pendek untuk arsip redaksi"
                      className="w-full rounded-lg border border-border-strong bg-paper px-3 py-2 text-xs text-ink"
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-border-warm">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleConfirmSave("draft")}
                  className="px-4 py-2.5 rounded-xl border border-border-strong bg-cream hover:bg-sand text-ink text-xs font-medium cursor-pointer disabled:opacity-50"
                >
                  Simpan sebagai Draft
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleConfirmSave("published")}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-terracotta hover:bg-terracotta-dark text-white text-xs font-medium cursor-pointer disabled:opacity-50"
                >
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Konfirmasi &amp; Publish</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
