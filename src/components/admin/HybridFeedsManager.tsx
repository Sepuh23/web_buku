"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  Film,
  Image as ImageIcon,
  Loader2,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Settings,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import type {
  ContentType,
  FeedAccent,
  FeedDashboardStats,
  FeedHighlightGroup,
  FeedMediaType,
  FeedPost,
  FeedUnifiedContentType,
  InstagramSettings,
  PublicationStatus,
} from "@/types/database";
import {
  deleteFeedPostAction,
  retryFeedImportAction,
  saveFeedPostAction,
  saveInstagramSettingsAction,
  setAllExamplePostsVisibilityAction,
  setFeedPostStatusAction,
} from "@/actions/instagram";
import { InstagramImportModal } from "@/components/admin/InstagramImportModal";
import { ImageUploader } from "@/components/admin/ImageUploader";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/ToastProvider";
import { formatIndonesianDate } from "@/lib/slug";

interface WorkOption {
  id: string;
  title: string;
  publication_status: PublicationStatus;
}

interface ConnectionStatus {
  hasGraphToken: boolean;
  hasOembedToken: boolean;
  modeLabel: string;
}

interface HybridFeedsManagerProps {
  initialSettings: InstagramSettings;
  initialPosts: FeedPost[];
  initialStats: FeedDashboardStats;
  workOptions: WorkOption[];
  connection: ConnectionStatus;
}

type StatusFilter = "all" | "published" | "draft" | "imported" | "failed";

const CATEGORIES: FeedHighlightGroup[] = [
  "Terbaru",
  "Cerpen",
  "Novel",
  "Puisi",
  "Catatan",
];

function toDatetimeLocalValue(iso: string | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export function HybridFeedsManager({
  initialSettings,
  initialPosts,
  initialStats,
  workOptions,
  connection,
}: HybridFeedsManagerProps) {
  const router = useRouter();
  const { showToast } = useToast();

  // Filter & Pencarian Tabel
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [syncingGraph, setSyncingGraph] = useState(false);
  const [togglingExamples, setTogglingExamples] = useState(false);

  // Modal States
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [manualModalOpen, setManualModalOpen] = useState(false);
  const [previewPost, setPreviewPost] = useState<FeedPost | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<FeedPost | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Form Manual Create / Edit
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [instagramUrl, setInstagramUrl] = useState("");
  const [feedContentType, setFeedContentType] =
    useState<FeedUnifiedContentType>("quote");
  const [category, setCategory] = useState<FeedHighlightGroup>("Terbaru");
  const [accent, setAccent] = useState<FeedAccent>("terracotta");
  const [coverImageUrl, setCoverImageUrl] = useState<string | null>(null);
  const [thumbnailUrl, setThumbnailUrl] = useState<string | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [quoteText, setQuoteText] = useState("");
  const [caption, setCaption] = useState("");
  const [description, setDescription] = useState("");
  const [hashtagsRaw, setHashtagsRaw] = useState("");
  const [publishedAtLocal, setPublishedAtLocal] = useState("");
  const [sortOrder, setSortOrder] = useState<number>(0);
  const [linkedWorkId, setLinkedWorkId] = useState("");
  const [isPinned, setIsPinned] = useState(false);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [uploadingThumb, setUploadingThumb] = useState(false);
  const [savingPost, setSavingPost] = useState(false);

  // Form Pengaturan Akun IG (Collapsible)
  const [username, setUsername] = useState(initialSettings.username);
  const [profileUrl, setProfileUrl] = useState(initialSettings.profile_url);
  const [bio, setBio] = useState(initialSettings.bio);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(
    initialSettings.avatar_url
  );
  const [hideEmptyCategories, setHideEmptyCategories] = useState(
    initialSettings.hide_empty_categories
  );
  const [savingSettings, setSavingSettings] = useState(false);

  const examplePosts = useMemo(
    () => initialPosts.filter((p) => p.isExample),
    [initialPosts]
  );
  const anyVisibleExamples = examplePosts.some((p) => p.isVisible);

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return initialPosts.filter((post) => {
      if (filter === "published" && !(post.status === "published" && post.isVisible)) {
        return false;
      }
      if (filter === "draft" && post.status === "published" && post.isVisible) {
        return false;
      }
      if (
        filter === "imported" &&
        !(
          (post.sourceType === "instagram_import" ||
            post.sourceType === "instagram_sync") &&
          post.importStatus === "imported"
        )
      ) {
        return false;
      }
      if (filter === "failed" && post.importStatus !== "failed") {
        return false;
      }
      if (!q) return true;
      const haystack = `${post.title ?? ""} ${post.caption} ${post.category ?? ""} ${
        post.slides[0]?.quoteText ?? ""
      }`.toLowerCase();
      return haystack.includes(q);
    });
  }, [initialPosts, filter, searchQuery]);

  function openNewManualModal(prefill?: {
    instagramUrl?: string;
    title?: string;
    caption?: string;
    category?: string;
  }) {
    setEditingId(null);
    setTitle(prefill?.title ?? "");
    setInstagramUrl(prefill?.instagramUrl ?? "");
    setFeedContentType("quote");
    setCategory(
      (CATEGORIES.includes(prefill?.category as FeedHighlightGroup)
        ? prefill?.category
        : "Terbaru") as FeedHighlightGroup
    );
    setAccent("terracotta");
    setCoverImageUrl(null);
    setThumbnailUrl(null);
    setVideoUrl(null);
    setQuoteText("");
    setCaption(prefill?.caption ?? "");
    setDescription("");
    setHashtagsRaw("");
    setPublishedAtLocal(toDatetimeLocalValue(new Date().toISOString()));
    setSortOrder(0);
    setLinkedWorkId("");
    setIsPinned(false);
    setManualModalOpen(true);
  }

  function openEditModal(post: FeedPost) {
    setEditingId(post.id);
    setTitle(post.title ?? "");
    setInstagramUrl(post.sourceUrl ?? post.permalink ?? "");
    setFeedContentType(
      post.feedContentType ??
        (post.mediaType === "VIDEO"
          ? "reel"
          : post.mediaType === "CAROUSEL_ALBUM"
            ? "carousel"
            : post.contentType)
    );
    setCategory((post.highlightGroup ?? post.category ?? "Terbaru") as FeedHighlightGroup);
    setAccent(post.accent ?? "terracotta");
    setCoverImageUrl(post.coverImageUrl ?? post.slides[0]?.imageUrl ?? null);
    setThumbnailUrl(post.thumbnailUrl ?? post.slides[0]?.thumbnailUrl ?? null);
    setVideoUrl(post.slides[0]?.videoUrl ?? null);
    setQuoteText(post.slides[0]?.quoteText ?? "");
    setCaption(post.caption);
    setDescription(post.description ?? "");
    setHashtagsRaw((post.hashtags ?? []).join(" "));
    setPublishedAtLocal(toDatetimeLocalValue(post.publishedAt));
    setSortOrder(post.sortOrder);
    setLinkedWorkId(post.linkedWorkId ?? "");
    setIsPinned(post.isPinned);
    setManualModalOpen(true);
  }

  async function handleUploadFile(
    file: File,
    mode: "primary" | "thumbnail"
  ) {
    if (mode === "primary") setUploadingMedia(true);
    else setUploadingThumb(true);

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
        thumbnailUrl?: string | null;
        mediaType?: "image" | "video";
        error?: string;
      };

      if (!res.ok || !data.url) {
        showToast(data.error ?? "Gagal mengunggah media.", "error");
        return;
      }

      if (mode === "thumbnail") {
        setThumbnailUrl(data.thumbnailUrl ?? data.url);
        showToast("Thumbnail WebP berhasil diunggah.", "success");
      } else if (data.mediaType === "video") {
        setVideoUrl(data.url);
        setFeedContentType("reel");
        showToast("Video berhasil diunggah.", "success");
      } else {
        setCoverImageUrl(data.url);
        if (data.thumbnailUrl) setThumbnailUrl(data.thumbnailUrl);
        showToast("Gambar dioptimalkan ke WebP & thumbnail siap.", "success");
      }
    } catch {
      showToast("Terjadi kesalahan saat mengunggah media.", "error");
    } finally {
      if (mode === "primary") setUploadingMedia(false);
      else setUploadingThumb(false);
    }
  }

  async function handleSaveManual(targetStatus: PublicationStatus) {
    if (!title.trim() && !caption.trim() && !quoteText.trim() && !coverImageUrl && !videoUrl) {
      showToast("Isi minimal judul, kutipan, caption, atau unggah media.", "error");
      return;
    }

    const parsedTags = hashtagsRaw
      .split(/[\s,]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    const mediaType: FeedMediaType = videoUrl || feedContentType === "reel"
      ? "VIDEO"
      : feedContentType === "carousel"
        ? "CAROUSEL_ALBUM"
        : coverImageUrl
          ? "IMAGE"
          : "QUOTE";

    const readerType: ContentType =
      feedContentType === "novel" ||
      feedContentType === "poetry" ||
      feedContentType === "short_story"
        ? feedContentType
        : "quote";

    setSavingPost(true);
    const res = await saveFeedPostAction({
      id: editingId ?? undefined,
      title: title.trim(),
      instagramUrl: instagramUrl.trim() || undefined,
      sourceType: instagramUrl.trim() ? "instagram_import" : "manual",
      mediaType,
      contentType: readerType,
      feedContentType,
      accent,
      coverImageUrl,
      thumbnailUrl: thumbnailUrl ?? coverImageUrl,
      videoUrl,
      quoteText: quoteText.trim() || undefined,
      sublabel: `${category.toUpperCase()} · ${
        feedContentType === "reel"
          ? "REELS"
          : feedContentType === "carousel"
            ? "CAROUSEL"
            : feedContentType === "poetry"
              ? "PUISI"
              : feedContentType === "novel"
                ? "NOVEL"
                : feedContentType === "short_story"
                  ? "CERPEN"
                  : "KUTIPAN"
      }`,
      caption: caption.trim(),
      description: description.trim(),
      hashtags: parsedTags,
      category,
      highlightGroup: category,
      publishedAt: publishedAtLocal
        ? new Date(publishedAtLocal).toISOString()
        : new Date().toISOString(),
      status: targetStatus,
      importStatus: editingId ? undefined : "idle",
      linkedWorkId: linkedWorkId || null,
      isPinned,
      isVisible: targetStatus === "published",
      sortOrder,
    });
    setSavingPost(false);

    if (!res.ok) {
      showToast(res.error ?? "Gagal menyimpan postingan.", "error");
      return;
    }

    showToast(
      targetStatus === "published"
        ? "Postingan tersimpan dan dipublikasikan ke Beranda."
        : "Postingan tersimpan sebagai Draft.",
      "success"
    );
    setManualModalOpen(false);
    router.refresh();
  }

  async function handleTogglePublish(post: FeedPost) {
    const nextStatus: PublicationStatus =
      post.status === "published" && post.isVisible ? "draft" : "published";
    setBusyId(post.id);
    const res = await setFeedPostStatusAction(post.id, nextStatus);
    setBusyId(null);
    if (!res.ok) {
      showToast(res.error ?? "Gagal memperbarui status.", "error");
      return;
    }
    showToast(
      nextStatus === "published"
        ? "Postingan dipublikasikan ke Beranda."
        : "Postingan diturunkan ke Draft.",
      "success"
    );
    router.refresh();
  }

  async function handleRetryImport(post: FeedPost) {
    setBusyId(post.id);
    const res = await retryFeedImportAction(post.id);
    setBusyId(null);
    if (!res.ok) {
      showToast(res.error ?? "Gagal mengimpor ulang.", "error");
      router.refresh();
      return;
    }
    showToast("Impor ulang Instagram berhasil diperbarui.", "success");
    router.refresh();
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    const id = deleteTarget.id;
    setDeleteTarget(null);
    setBusyId(id);
    const res = await deleteFeedPostAction(id);
    setBusyId(null);
    if (!res.ok) {
      showToast(res.error ?? "Gagal menghapus postingan.", "error");
      return;
    }
    showToast("Postingan feed dihapus permanen.", "success");
    router.refresh();
  }

  async function handleGraphSync() {
    setSyncingGraph(true);
    try {
      const res = await fetch("/api/admin/instagram/sync", { method: "POST" });
      const data = (await res.json()) as {
        ok?: boolean;
        createdDrafts?: number;
        skippedExisting?: number;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        showToast(data.error ?? "Gagal menyinkronkan akun Instagram.", "error");
        return;
      }
      showToast(
        `Sinkronisasi selesai: ${data.createdDrafts ?? 0} draft baru menunggu persetujuan, ${
          data.skippedExisting ?? 0
        } sudah ada.`,
        "success"
      );
      router.refresh();
    } catch {
      showToast("Gagal menghubungi server sinkronisasi.", "error");
    } finally {
      setSyncingGraph(false);
    }
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSavingSettings(true);
    const res = await saveInstagramSettingsAction({
      username,
      profile_url: profileUrl,
      bio,
      avatar_url: avatarUrl,
      show_examples: initialSettings.show_examples,
      hide_empty_categories: hideEmptyCategories,
    });
    setSavingSettings(false);
    if (!res.ok) {
      showToast(res.error ?? "Gagal menyimpan pengaturan akun.", "error");
      return;
    }
    showToast("Pengaturan akun Instagram tersimpan.", "success");
    router.refresh();
  }

  async function handleToggleAllExamples(show: boolean) {
    setTogglingExamples(true);
    const res = await setAllExamplePostsVisibilityAction(show);
    setTogglingExamples(false);
    if (!res.ok) {
      showToast(res.error ?? "Gagal memperbarui contoh awal.", "error");
      return;
    }
    showToast(
      show
        ? "Contoh awal ditampilkan kembali."
        : "Seluruh contoh awal disembunyikan dari publik.",
      "success"
    );
    router.refresh();
  }

  return (
    <div className="space-y-6">
      {/* Header & 3 Primary Action Buttons */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-terracotta mb-1">
            Hybrid Content Management System
          </p>
          <h1 className="font-serif text-3xl font-bold text-ink">
            Feed Manager
          </h1>
          <p className="text-sm text-ink-soft mt-1">
            Kelola postingan manual, import URL Instagram resmi (Meta oEmbed
            v27.0), dan sinkronisasi akun dalam satu arsip terpadu.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => openNewManualModal()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-ink text-cream text-xs sm:text-sm font-medium hover:opacity-90 transition-opacity cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Manual</span>
          </button>

          <button
            type="button"
            onClick={() => setImportModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-terracotta hover:bg-terracotta-dark text-white text-xs sm:text-sm font-medium transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Import Instagram</span>
          </button>

          <button
            type="button"
            onClick={handleGraphSync}
            disabled={syncingGraph || !connection.hasGraphToken}
            title={
              connection.hasGraphToken
                ? "Tarik media terbaru akun resmi Instagram sebagai Draft"
                : "Opsional: atur INSTAGRAM_ACCESS_TOKEN di .env.local untuk sinkronisasi otomatis"
            }
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-border-strong bg-paper hover:bg-sand text-ink text-xs sm:text-sm font-medium disabled:opacity-50 transition-colors cursor-pointer"
          >
            {syncingGraph ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <RefreshCw className="w-4 h-4" />
            )}
            <span>Sinkronisasi Instagram</span>
          </button>
        </div>
      </div>

      {/* 5 KPI Summary Cards */}
      <section
        aria-label="Ringkasan statistik feed"
        className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3"
      >
        {[
          {
            id: "all" as const,
            label: "Total Postingan",
            value: initialStats.total,
            tone: "text-ink",
          },
          {
            id: "published" as const,
            label: "Published",
            value: initialStats.published,
            tone: "text-emerald-800",
          },
          {
            id: "draft" as const,
            label: "Draft",
            value: initialStats.draft,
            tone: "text-amber-800",
          },
          {
            id: "imported" as const,
            label: "Imported",
            value: initialStats.imported,
            tone: "text-terracotta",
          },
          {
            id: "failed" as const,
            label: "Import Failed",
            value: initialStats.failed,
            tone: "text-red-700",
          },
        ].map((kpi) => {
          const active = filter === kpi.id;
          return (
            <button
              key={kpi.id}
              type="button"
              onClick={() => setFilter(kpi.id)}
              className={`rounded-2xl border p-4 text-left transition-colors cursor-pointer ${
                active
                  ? "bg-paper border-terracotta ring-1 ring-terracotta/30"
                  : "bg-paper border-border-warm hover:border-border-strong"
              }`}
            >
              <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-ink-muted">
                {kpi.label}
              </p>
              <p className={`font-serif text-3xl font-bold mt-1 tabular-nums ${kpi.tone}`}>
                {kpi.value}
              </p>
            </button>
          );
        })}
      </section>

      {/* Tabel Daftar Postingan */}
      <section className="rounded-2xl bg-paper border border-border-warm overflow-hidden">
        {/* Toolbar Filter & Search */}
        <div className="p-4 sm:p-5 border-b border-border-warm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari judul, kategori, atau caption..."
              className="w-full rounded-xl border border-border-strong bg-cream/60 pl-9 pr-3.5 py-2 text-xs sm:text-sm text-ink focus:outline-none focus:border-terracotta"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {examplePosts.length > 0 && (
              <button
                type="button"
                disabled={togglingExamples}
                onClick={() => handleToggleAllExamples(!anyVisibleExamples)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border-strong bg-cream hover:bg-sand text-xs font-medium text-ink disabled:opacity-50 cursor-pointer"
              >
                {anyVisibleExamples ? (
                  <>
                    <EyeOff className="w-3.5 h-3.5 text-terracotta" />
                    <span>Sembunyikan Contoh</span>
                  </>
                ) : (
                  <>
                    <Eye className="w-3.5 h-3.5 text-terracotta" />
                    <span>Tampilkan Contoh</span>
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => setSettingsOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border-strong bg-cream hover:bg-sand text-xs font-medium text-ink cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5 text-ink-soft" />
              <span>Pengaturan Akun</span>
              {settingsOpen ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>

        {/* Collapsible Pengaturan Akun IG */}
        {settingsOpen && (
          <div className="p-5 bg-cream/50 border-b border-border-warm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Camera className="w-4 h-4 text-terracotta" />
                <h2 className="font-serif text-lg font-bold text-ink">
                  Identitas &amp; Koneksi Akun Instagram
                </h2>
              </div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs bg-sand text-ink-soft">
                <CheckCircle2 className="w-3.5 h-3.5 text-terracotta" />
                <span>{connection.modeLabel}</span>
              </span>
            </div>

            <form onSubmit={handleSaveSettings} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-ink-soft mb-1">
                    Username
                  </label>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full rounded-xl border border-border-strong bg-paper px-3 py-2 text-sm text-ink"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink-soft mb-1">
                    URL Profil Instagram
                  </label>
                  <input
                    type="url"
                    value={profileUrl}
                    onChange={(e) => setProfileUrl(e.target.value)}
                    placeholder="https://www.instagram.com/sukacerita/"
                    className="w-full rounded-xl border border-border-strong bg-paper px-3 py-2 text-sm text-ink"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-ink-soft mb-1">
                  Bio Singkat Feed
                </label>
                <input
                  type="text"
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className="w-full rounded-xl border border-border-strong bg-paper px-3 py-2 text-sm text-ink"
                />
              </div>

              <ImageUploader
                label="Avatar Feed (Opsional)"
                bucket="site-assets"
                value={avatarUrl}
                onChange={setAvatarUrl}
                aspect="square"
                helperText="Otomatis dikonversi ke WebP. Kosongkan untuk menampilkan monogram SC."
              />

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <label className="inline-flex items-center gap-2 text-xs text-ink cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hideEmptyCategories}
                    onChange={(e) => setHideEmptyCategories(e.target.checked)}
                    className="rounded accent-terracotta"
                  />
                  <span>Sembunyikan kategori 00 karya di Beranda</span>
                </label>
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-terracotta text-white text-xs font-medium cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>
                    {savingSettings ? "Menyimpan..." : "Simpan Pengaturan"}
                  </span>
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Responsive Table */}
        {filteredPosts.length === 0 ? (
          <div className="py-12 px-5 text-center text-sm text-ink-muted">
            Tidak ada postingan yang cocok dengan filter saat ini.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border-warm bg-cream/60 text-[11px] uppercase tracking-[0.12em] text-ink-muted">
                  <th className="py-3 px-4 font-semibold">Thumbnail</th>
                  <th className="py-3 px-4 font-semibold">Judul</th>
                  <th className="py-3 px-4 font-semibold">Kategori</th>
                  <th className="py-3 px-4 font-semibold">Sumber</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold">Tanggal</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-warm text-sm">
                {filteredPosts.map((post) => {
                  const thumb =
                    post.thumbnailUrl ||
                    post.coverImageUrl ||
                    post.slides[0]?.thumbnailUrl ||
                    post.slides[0]?.imageUrl;
                  const isPub = post.status === "published" && post.isVisible;
                  const isBusy = busyId === post.id;
                  const displayTitle =
                    post.title ||
                    post.linkedWorkTitle ||
                    post.slides[0]?.quoteText?.slice(0, 65) ||
                    post.caption.slice(0, 65) ||
                    "(Tanpa Judul)";

                  return (
                    <tr
                      key={post.id}
                      className="hover:bg-cream/40 transition-colors align-middle"
                    >
                      {/* Thumbnail */}
                      <td className="py-3 px-4 w-20">
                        <div className="w-12 aspect-[4/5] rounded-md overflow-hidden border border-border-warm bg-band flex items-center justify-center shrink-0">
                          {thumb ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={thumb}
                              alt={displayTitle}
                              width={48}
                              height={60}
                              loading="lazy"
                              className="w-full h-full object-cover"
                            />
                          ) : post.mediaType === "VIDEO" ? (
                            <Film className="w-4 h-4 text-ink-muted" />
                          ) : (
                            <span className="text-[9px] font-medium uppercase text-ink-muted text-center px-1">
                              {post.feedContentType ?? post.contentType}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Judul */}
                      <td className="py-3 px-4 max-w-[260px]">
                        <p className="font-medium text-ink line-clamp-1">
                          {displayTitle}
                        </p>
                        <p className="text-xs text-ink-muted line-clamp-1 mt-0.5">
                          {post.caption || post.description || "—"}
                        </p>
                        {post.importStatus === "failed" && post.importError && (
                          <p className="inline-flex items-center gap-1 text-[11px] text-red-700 mt-1">
                            <AlertTriangle className="w-3 h-3 shrink-0" />
                            <span className="line-clamp-1">
                              {post.importError}
                            </span>
                          </p>
                        )}
                      </td>

                      {/* Kategori */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="inline-block text-xs font-medium text-ink">
                          {post.category || post.highlightGroup || "Terbaru"}
                        </span>
                        <span className="block text-[11px] text-ink-muted">
                          {post.feedContentType ?? post.contentType}
                        </span>
                      </td>

                      {/* Sumber */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium ${
                            post.sourceType === "instagram_import"
                              ? "bg-terracotta/12 text-terracotta"
                              : post.sourceType === "instagram_sync"
                                ? "bg-sky-100 text-sky-900"
                                : "bg-sand text-ink-soft"
                          }`}
                        >
                          {post.isExample
                            ? "Contoh"
                            : post.sourceType === "instagram_import"
                              ? "Import IG"
                              : post.sourceType === "instagram_sync"
                                ? "Sync IG"
                                : "Manual"}
                        </span>
                        {post.importStatus === "failed" && (
                          <span className="block text-[10.5px] font-medium text-red-700 mt-0.5">
                            Gagal impor
                          </span>
                        )}
                      </td>

                      {/* Status */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                            isPub
                              ? "bg-emerald-100 text-emerald-900"
                              : "bg-amber-100 text-amber-900"
                          }`}
                        >
                          {isPub ? "Published" : "Draft"}
                        </span>
                      </td>

                      {/* Tanggal */}
                      <td className="py-3 px-4 whitespace-nowrap text-xs text-ink-muted tabular-nums">
                        {formatIndonesianDate(post.publishedAt)}
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-4 whitespace-nowrap text-right">
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => openEditModal(post)}
                            title="Edit postingan"
                            className="p-1.5 rounded-lg border border-border-warm bg-cream hover:bg-sand text-ink cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setPreviewPost(post)}
                            title="Preview postingan"
                            className="p-1.5 rounded-lg border border-border-warm bg-cream hover:bg-sand text-ink cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleTogglePublish(post)}
                            title={isPub ? "Unpublish (ke Draft)" : "Publish"}
                            className={`px-2 py-1 rounded-lg border text-[11px] font-medium cursor-pointer ${
                              isPub
                                ? "border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
                                : "border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100"
                            }`}
                          >
                            {isPub ? "Unpublish" : "Publish"}
                          </button>

                          {(post.sourceUrl || post.permalink) && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleRetryImport(post)}
                              title="Retry import Instagram"
                              className="p-1.5 rounded-lg border border-border-warm bg-cream hover:bg-sand text-terracotta cursor-pointer"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                            </button>
                          )}

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setDeleteTarget(post)}
                            title="Hapus postingan"
                            className="p-1.5 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* MODAL IMPORT INSTAGRAM (Meta oEmbed v27.0 + 5-Way Fallback) */}
      <InstagramImportModal
        open={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        onSaved={() => router.refresh()}
        onSwitchToManual={(prefill) => openNewManualModal(prefill)}
      />

      {/* MODAL MANUAL CREATE / EDIT POST */}
      {manualModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="manual-feed-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/55 backdrop-blur-[4px]"
        >
          <div className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-paper border border-border-warm shadow-2xl">
            <div className="sticky top-0 z-10 flex items-center justify-between px-6 py-4 bg-paper border-b border-border-warm">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-terracotta">
                  {editingId ? "Edit Postingan" : "Buat Konten Manual"}
                </p>
                <h2
                  id="manual-feed-modal-title"
                  className="font-serif text-2xl font-bold text-ink"
                >
                  {editingId ? "Perbarui Postingan Feed" : "Tambah Postingan Manual"}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setManualModalOpen(false)}
                aria-label="Tutup form"
                className="p-2 rounded-lg border border-border-warm text-ink-soft hover:text-ink hover:bg-sand cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              {/* Upload Gambar / Video + Thumbnail */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-xl border border-border-warm bg-cream/50 p-4 space-y-3">
                  <p className="text-xs font-semibold text-ink">
                    Media Utama (Gambar WebP / Video MP4-WebM)
                  </p>
                  <div className="aspect-[4/5] max-h-48 w-full rounded-lg overflow-hidden border border-border-warm bg-band flex items-center justify-center">
                    {videoUrl ? (
                      <video
                        src={videoUrl}
                        controls
                        className="w-full h-full object-cover"
                      />
                    ) : coverImageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={coverImageUrl}
                        alt="Media utama"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-xs text-ink-muted flex flex-col items-center gap-1">
                        <ImageIcon className="w-5 h-5" />
                        <span>Belum ada media</span>
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-border-strong bg-paper hover:bg-sand text-xs font-medium text-ink cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>
                        {uploadingMedia
                          ? "Mengoptimalkan..."
                          : "Unggah Gambar / Video"}
                      </span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/avif,video/mp4,video/webm"
                        className="hidden"
                        disabled={uploadingMedia}
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) void handleUploadFile(f, "primary");
                        }}
                      />
                    </label>
                    {(coverImageUrl || videoUrl) && (
                      <button
                        type="button"
                        onClick={() => {
                          setCoverImageUrl(null);
                          setVideoUrl(null);
                        }}
                        className="px-2.5 py-2 rounded-lg border border-red-200 text-red-700 text-xs hover:bg-red-50 cursor-pointer"
                      >
                        Hapus
                      </button>
                    )}
                  </div>
                </div>

                <div className="rounded-xl border border-border-warm bg-cream/50 p-4 space-y-3">
                  <p className="text-xs font-semibold text-ink">
                    Thumbnail Lokal (Opsional / Otomatis 480px WebP)
                  </p>
                  <div className="aspect-[4/5] max-h-48 w-full rounded-lg overflow-hidden border border-border-warm bg-band flex items-center justify-center">
                    {thumbnailUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={thumbnailUrl}
                        alt="Thumbnail"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-xs text-ink-muted text-center px-3">
                        Otomatis dibuat saat mengunggah gambar
                      </span>
                    )}
                  </div>
                  <label className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-border-strong bg-paper hover:bg-sand text-xs font-medium text-ink cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>
                      {uploadingThumb ? "Mengunggah..." : "Unggah Thumbnail Khusus"}
                    </span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/avif"
                      className="hidden"
                      disabled={uploadingThumb}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleUploadFile(f, "thumbnail");
                      }}
                    />
                  </label>
                </div>
              </div>

              {/* Metadata Fields */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-ink-soft mb-1">
                    Judul Postingan
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Contoh: Kutipan Pembuka Cerpen Hujan"
                    className="w-full rounded-xl border border-border-strong bg-cream/60 px-3.5 py-2 text-sm text-ink"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-ink-soft mb-1">
                    Kategori
                  </label>
                  <select
                    value={category}
                    onChange={(e) =>
                      setCategory(e.target.value as FeedHighlightGroup)
                    }
                    className="w-full rounded-xl border border-border-strong bg-cream/60 px-3 py-2 text-sm text-ink"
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
                    value={feedContentType}
                    onChange={(e) =>
                      setFeedContentType(
                        e.target.value as FeedUnifiedContentType
                      )
                    }
                    className="w-full rounded-xl border border-border-strong bg-cream/60 px-3 py-2 text-sm text-ink"
                  >
                    <option value="quote">Kutipan (Quote)</option>
                    <option value="carousel">Carousel</option>
                    <option value="reel">Reel / Video</option>
                    <option value="short_story">Cerpen (Short Story)</option>
                    <option value="novel">Novel (Multi-Bab)</option>
                    <option value="poetry">Puisi (Poetry)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-ink-soft mb-1">
                    Tanggal Publikasi
                  </label>
                  <input
                    type="datetime-local"
                    value={publishedAtLocal}
                    onChange={(e) => setPublishedAtLocal(e.target.value)}
                    className="w-full rounded-xl border border-border-strong bg-cream/60 px-3 py-2 text-sm text-ink"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-ink-soft mb-1">
                    Urutan Postingan (angka kecil lebih atas)
                  </label>
                  <input
                    type="number"
                    value={sortOrder}
                    onChange={(e) => setSortOrder(Number(e.target.value) || 0)}
                    className="w-full rounded-xl border border-border-strong bg-cream/60 px-3 py-2 text-sm text-ink"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-ink-soft mb-1">
                    Warna Aksen Kartu
                  </label>
                  <select
                    value={accent}
                    onChange={(e) => setAccent(e.target.value as FeedAccent)}
                    className="w-full rounded-xl border border-border-strong bg-cream/60 px-3 py-2 text-sm text-ink"
                  >
                    <option value="terracotta">Terracotta (#A45F4B)</option>
                    <option value="slate">Deep Teal (#294744)</option>
                    <option value="ochre">Warm Ivory (#F6F2E9)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-ink-soft mb-1">
                    Tautkan ke Karya CMS (Opsional)
                  </label>
                  <select
                    value={linkedWorkId}
                    onChange={(e) => setLinkedWorkId(e.target.value)}
                    className="w-full rounded-xl border border-border-strong bg-cream/60 px-3 py-2 text-sm text-ink"
                  >
                    <option value="">Tidak ditautkan</option>
                    {workOptions.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.title} (
                        {w.publication_status === "published" ? "Terbit" : "Draf"})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-ink-soft mb-1">
                    Referensi URL Instagram (Opsional)
                  </label>
                  <input
                    type="url"
                    value={instagramUrl}
                    onChange={(e) => setInstagramUrl(e.target.value)}
                    placeholder="https://www.instagram.com/p/..."
                    className="w-full rounded-xl border border-border-strong bg-cream/60 px-3.5 py-2 text-sm text-ink"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-ink-soft mb-1">
                    Teks Kutipan Utama (untuk kartu tipografi / Quote Viewer)
                  </label>
                  <textarea
                    rows={2}
                    value={quoteText}
                    onChange={(e) => setQuoteText(e.target.value)}
                    placeholder="Kalimat atau bait yang ingin ditampilkan dominan..."
                    className="w-full rounded-xl border border-border-strong bg-cream/60 px-3.5 py-2 text-sm text-ink"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-ink-soft mb-1">
                    Caption
                  </label>
                  <textarea
                    rows={3}
                    value={caption}
                    onChange={(e) => setCaption(e.target.value)}
                    placeholder="Tulis caption postingan..."
                    className="w-full rounded-xl border border-border-strong bg-cream/60 px-3.5 py-2 text-sm text-ink"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-ink-soft mb-1">
                    Hashtag (pisahkan spasi atau koma)
                  </label>
                  <input
                    type="text"
                    value={hashtagsRaw}
                    onChange={(e) => setHashtagsRaw(e.target.value)}
                    placeholder="#SukaCerita #Cerpen #AhmadFarel"
                    className="w-full rounded-xl border border-border-strong bg-cream/60 px-3.5 py-2 text-sm text-ink"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-ink-soft mb-1">
                    Deskripsi Singkat (Opsional)
                  </label>
                  <input
                    type="text"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Catatan internal atau ringkasan"
                    className="w-full rounded-xl border border-border-strong bg-cream/60 px-3.5 py-2 text-sm text-ink"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-border-warm">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-ink cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isPinned}
                    onChange={(e) => setIsPinned(e.target.checked)}
                    className="rounded accent-terracotta"
                  />
                  <span>Sematkan di paling atas (Pin)</span>
                </label>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={savingPost}
                    onClick={() => handleSaveManual("draft")}
                    className="px-4 py-2 rounded-xl border border-border-strong bg-cream hover:bg-sand text-ink text-xs font-medium cursor-pointer disabled:opacity-50"
                  >
                    Simpan Draft
                  </button>
                  <button
                    type="button"
                    disabled={savingPost}
                    onClick={() => handleSaveManual("published")}
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-terracotta hover:bg-terracotta-dark text-white text-xs font-medium cursor-pointer disabled:opacity-50"
                  >
                    {savingPost && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Simpan &amp; Publish</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL PREVIEW POSTINGAN */}
      {previewPost && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/55 backdrop-blur-[4px]"
          onClick={() => setPreviewPost(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[88vh] overflow-y-auto rounded-2xl bg-paper border border-border-warm p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] uppercase tracking-[0.14em] text-terracotta font-semibold">
                  Preview · {previewPost.category ?? "Feed"} ·{" "}
                  {previewPost.status === "published" ? "Published" : "Draft"}
                </p>
                <h3 className="font-serif text-2xl font-bold text-ink mt-0.5">
                  {previewPost.title || "Postingan Feed"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewPost(null)}
                aria-label="Tutup preview"
                className="p-1.5 rounded-lg border border-border-warm text-ink-soft hover:text-ink cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {previewPost.slides[0]?.videoUrl ? (
              <video
                src={previewPost.slides[0].videoUrl}
                controls
                poster={previewPost.thumbnailUrl}
                className="w-full rounded-xl border border-border-warm max-h-80 bg-black"
              />
            ) : previewPost.coverImageUrl || previewPost.thumbnailUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewPost.coverImageUrl ?? previewPost.thumbnailUrl}
                alt={previewPost.title || "Preview"}
                className="w-full aspect-[4/5] max-h-80 object-cover rounded-xl border border-border-warm"
              />
            ) : previewPost.slides[0]?.quoteText ? (
              <blockquote className="rounded-xl bg-[#A45F4B] text-[#FCFAF5] p-6 font-serif italic text-xl leading-relaxed">
                “{previewPost.slides[0].quoteText}”
              </blockquote>
            ) : null}

            {previewPost.caption && (
              <p className="text-sm text-ink-soft whitespace-pre-line leading-relaxed">
                {previewPost.caption}
              </p>
            )}

            {previewPost.permalink && (
              <a
                href={previewPost.permalink}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-terracotta hover:underline"
              >
                <span>Lihat di Instagram</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus Postingan Feed?"
        description="Postingan ini beserta berkas gambar/video lokal terkait akan dihapus permanen."
        confirmLabel="Ya, Hapus"
        variant="danger"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
