"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  Camera,
  CheckCircle2,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  Link2,
  Loader2,
  Pin,
  Plus,
  RefreshCw,
  Save,
  Trash2,
} from "lucide-react";
import type {
  ContentType,
  FeedAccent,
  FeedHighlightGroup,
  FeedMediaType,
  FeedPost,
  InstagramSettings,
  PublicationStatus,
} from "@/types/database";
import { parseInstagramUrl } from "@/lib/instagram-url";
import {
  deleteFeedPostAction,
  reorderFeedPostsAction,
  saveFeedPostAction,
  saveInstagramSettingsAction,
  setAllExamplePostsVisibilityAction,
  togglePinFeedPostAction,
  toggleVisibleFeedPostAction,
} from "@/actions/instagram";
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

interface InstagramFeedManagerProps {
  initialSettings: InstagramSettings;
  initialPosts: FeedPost[];
  workOptions: WorkOption[];
  connection: ConnectionStatus;
}

const HIGHLIGHT_OPTIONS: FeedHighlightGroup[] = [
  "Terbaru",
  "Cerpen",
  "Novel",
  "Puisi",
  "Catatan",
];

export function InstagramFeedManager({
  initialSettings,
  initialPosts,
  workOptions,
  connection,
}: InstagramFeedManagerProps) {
  const router = useRouter();
  const { showToast } = useToast();

  // State Pengaturan Akun IG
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
  const [syncingGraph, setSyncingGraph] = useState(false);

  // State Form Tambah / Edit Postingan
  const [editingId, setEditingId] = useState<string | null>(null);
  const [instagramUrl, setInstagramUrl] = useState("");
  const [mediaType, setMediaType] = useState<FeedMediaType>("IMAGE");
  const [contentType, setContentType] = useState<ContentType>("quote");
  const [accent, setAccent] = useState<FeedAccent>("terracotta");
  const [coverImageUrl, setCoverImageUrl] = useState<string | null>(null);
  const [quoteText, setQuoteText] = useState("");
  const [sublabel, setSublabel] = useState("");
  const [caption, setCaption] = useState("");
  const [highlightGroup, setHighlightGroup] = useState<
    FeedHighlightGroup | ""
  >("Terbaru");
  const [linkedWorkId, setLinkedWorkId] = useState("");
  const [isPinned, setIsPinned] = useState(false);
  const [isVisible, setIsVisible] = useState(true);
  const [fetchingOembed, setFetchingOembed] = useState(false);
  const [oembedNotice, setOembedNotice] = useState<string | null>(null);
  const [savingPost, setSavingPost] = useState(false);

  // State Daftar Post & Konfirmasi Hapus
  const [busyActionId, setBusyActionId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<FeedPost | null>(null);
  const [togglingExamples, setTogglingExamples] = useState(false);

  const parsedPreview = useMemo(
    () => (instagramUrl.trim() ? parseInstagramUrl(instagramUrl) : null),
    [instagramUrl]
  );

  const examplePosts = useMemo(
    () => initialPosts.filter((p) => p.isExample),
    [initialPosts]
  );
  const anyVisibleExamples = examplePosts.some((p) => p.isVisible);

  function resetPostForm() {
    setEditingId(null);
    setInstagramUrl("");
    setMediaType("IMAGE");
    setContentType("quote");
    setAccent("terracotta");
    setCoverImageUrl(null);
    setQuoteText("");
    setSublabel("");
    setCaption("");
    setHighlightGroup("Terbaru");
    setLinkedWorkId("");
    setIsPinned(false);
    setIsVisible(true);
    setOembedNotice(null);
  }

  function loadPostIntoForm(post: FeedPost) {
    setEditingId(post.id);
    setInstagramUrl(post.permalink ?? "");
    setMediaType(post.mediaType);
    setContentType(post.contentType ?? "quote");
    setAccent(post.accent ?? "terracotta");
    setCoverImageUrl(post.coverImageUrl ?? post.slides[0]?.imageUrl ?? null);
    setQuoteText(post.slides[0]?.quoteText ?? "");
    setSublabel(post.slides[0]?.sublabel ?? "");
    setCaption(post.caption);
    setHighlightGroup(post.highlightGroup ?? "");
    setLinkedWorkId(post.linkedWorkId ?? "");
    setIsPinned(post.isPinned);
    setIsVisible(post.isVisible);
    setOembedNotice(null);
    window.scrollTo({ top: 320, behavior: "smooth" });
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
      showToast(res.error ?? "Gagal menyimpan pengaturan Feed IG.", "error");
      return;
    }
    showToast("Pengaturan Feed Instagram tersimpan.", "success");
    router.refresh();
  }

  async function handleGraphSync() {
    setSyncingGraph(true);
    try {
      const res = await fetch("/api/admin/instagram/sync", { method: "POST" });
      const data = (await res.json()) as {
        ok?: boolean;
        syncedCount?: number;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        showToast(data.error ?? "Gagal menyinkronkan feed Instagram.", "error");
        return;
      }
      showToast(
        `Sinkronisasi selesai: ${data.syncedCount ?? 0} postingan di-cache ke server.`,
        "success"
      );
      router.refresh();
    } catch {
      showToast("Terjadi kesalahan saat menyinkronkan feed.", "error");
    } finally {
      setSyncingGraph(false);
    }
  }

  async function handleFetchOembed() {
    if (!instagramUrl.trim()) {
      showToast("Tempel link postingan Instagram terlebih dahulu.", "error");
      return;
    }
    setFetchingOembed(true);
    setOembedNotice(null);
    try {
      const res = await fetch("/api/admin/instagram/oembed", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: instagramUrl.trim() }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        coverImageUrl?: string;
        caption?: string;
        notice?: string;
        error?: string;
        parsed?: { type: string; permalink: string };
      };
      if (!res.ok || !data.ok) {
        showToast(data.error ?? "Link Instagram tidak valid.", "error");
        return;
      }
      if (data.parsed?.permalink) {
        setInstagramUrl(data.parsed.permalink);
      }
      if (data.parsed?.type === "reel") {
        setMediaType("VIDEO");
      }
      if (data.coverImageUrl) {
        setCoverImageUrl(data.coverImageUrl);
      }
      if (data.caption && !caption.trim()) {
        setCaption(data.caption);
      }
      setOembedNotice(data.notice ?? "Link Instagram berhasil divalidasi.");
      showToast("Link Instagram divalidasi.", "success");
    } catch {
      showToast("Gagal mengambil metadata Instagram.", "error");
    } finally {
      setFetchingOembed(false);
    }
  }

  async function handleSavePost(e: React.FormEvent) {
    e.preventDefault();
    if (!caption.trim() && !quoteText.trim() && !instagramUrl.trim()) {
      showToast(
        "Isi link Instagram, caption, atau teks kutipan terlebih dahulu.",
        "error"
      );
      return;
    }

    setSavingPost(true);
    const res = await saveFeedPostAction({
      id: editingId ?? undefined,
      instagramUrl: instagramUrl.trim() || undefined,
      mediaType,
      contentType,
      accent,
      coverImageUrl,
      quoteText: quoteText.trim() || undefined,
      sublabel: sublabel.trim() || undefined,
      caption: caption.trim(),
      linkedWorkId: linkedWorkId || null,
      highlightGroup: highlightGroup || null,
      isPinned,
      isVisible,
    });
    setSavingPost(false);

    if (!res.ok) {
      showToast(res.error ?? "Gagal menyimpan postingan feed.", "error");
      return;
    }

    showToast(
      editingId
        ? "Postingan feed diperbarui."
        : "Postingan feed ditambahkan ke Beranda.",
      "success"
    );
    resetPostForm();
    router.refresh();
  }

  async function handleTogglePin(post: FeedPost) {
    setBusyActionId(post.id);
    const res = await togglePinFeedPostAction(post.id, !post.isPinned);
    setBusyActionId(null);
    if (!res.ok) {
      showToast(res.error ?? "Gagal menyematkan post.", "error");
      return;
    }
    showToast(
      !post.isPinned ? "Postingan disematkan di atas." : "Sematan dilepas.",
      "success"
    );
    router.refresh();
  }

  async function handleToggleVisible(post: FeedPost) {
    setBusyActionId(post.id);
    const res = await toggleVisibleFeedPostAction(post.id, !post.isVisible);
    setBusyActionId(null);
    if (!res.ok) {
      showToast(res.error ?? "Gagal mengubah visibilitas.", "error");
      return;
    }
    showToast(
      !post.isVisible
        ? "Postingan ditampilkan di Beranda."
        : "Postingan disembunyikan.",
      "success"
    );
    router.refresh();
  }

  async function handleMoveOrder(idx: number, direction: -1 | 1) {
    const swapIdx = idx + direction;
    if (swapIdx < 0 || swapIdx >= initialPosts.length) return;
    const nextOrder = initialPosts.map((p) => p.id);
    const temp = nextOrder[idx];
    nextOrder[idx] = nextOrder[swapIdx];
    nextOrder[swapIdx] = temp;

    setBusyActionId(initialPosts[idx].id);
    const res = await reorderFeedPostsAction(nextOrder);
    setBusyActionId(null);
    if (!res.ok) {
      showToast(res.error ?? "Gagal mengubah urutan.", "error");
      return;
    }
    router.refresh();
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    const id = deleteTarget.id;
    setDeleteTarget(null);
    setBusyActionId(id);
    const res = await deleteFeedPostAction(id);
    setBusyActionId(null);
    if (!res.ok) {
      showToast(res.error ?? "Gagal menghapus postingan.", "error");
      return;
    }
    if (editingId === id) resetPostForm();
    showToast("Postingan feed dihapus.", "success");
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
        ? "6 contoh kurasi awal ditampilkan kembali."
        : "Seluruh contoh kurasi awal disembunyikan dari Beranda.",
      "success"
    );
    router.refresh();
  }

  return (
    <div className="space-y-8">
      {/* Header Halaman */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-terracotta mb-1">
            Kurasi Sosial &amp; Sinkronisasi
          </p>
          <h1 className="font-serif text-3xl font-bold text-ink">
            Feed Instagram
          </h1>
          <p className="text-sm text-ink-soft mt-1">
            Kelola akun, sinkronisasi Graph API, link postingan IG, dan urutan
            grid 4:5 yang tampil di Beranda.
          </p>
        </div>

        <button
          type="button"
          onClick={handleGraphSync}
          disabled={syncingGraph || !connection.hasGraphToken}
          title={
            connection.hasGraphToken
              ? "Tarik postingan terbaru dari Instagram Graph API dan cache ke penyimpanan lokal"
              : "Atur INSTAGRAM_ACCESS_TOKEN di .env.local untuk mengaktifkan sinkronisasi otomatis"
          }
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-terracotta hover:bg-terracotta-dark text-white text-sm font-medium disabled:opacity-50 cursor-pointer shrink-0 transition-colors"
        >
          {syncingGraph ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <RefreshCw className="w-4 h-4" />
          )}
          <span>
            {syncingGraph ? "Menyinkronkan..." : "Sinkronkan Feed Sekarang"}
          </span>
        </button>
      </div>

      {/* 1. Pengaturan Akun & Status Koneksi API */}
      <section className="rounded-2xl bg-paper border border-border-warm p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-border-warm">
          <div className="flex items-center gap-2.5">
            <Camera className="w-5 h-5 text-terracotta" />
            <h2 className="font-serif text-xl font-bold text-ink">
              Pengaturan Akun &amp; Koneksi IG
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-medium ${
                connection.hasGraphToken
                  ? "bg-emerald-100 text-emerald-900"
                  : "bg-sand text-ink-soft"
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{connection.modeLabel}</span>
            </span>
            {initialSettings.last_synced_at && (
              <span className="text-ink-muted">
                Sinkron terakhir:{" "}
                {formatIndonesianDate(initialSettings.last_synced_at)} (
                {initialSettings.last_sync_count} post)
              </span>
            )}
          </div>
        </div>

        <form onSubmit={handleSaveSettings} className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="ig-username"
                className="block text-sm font-medium text-ink mb-1.5"
              >
                Username / Handle
              </label>
              <input
                id="ig-username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="@sukacerita"
                className="w-full rounded-xl border border-border-strong bg-cream/60 px-3.5 py-2.5 text-sm text-ink focus:outline-none focus:border-terracotta"
              />
            </div>

            <div>
              <label
                htmlFor="ig-profile-url"
                className="block text-sm font-medium text-ink mb-1.5"
              >
                URL Profil Instagram
              </label>
              <input
                id="ig-profile-url"
                type="url"
                value={profileUrl}
                onChange={(e) => setProfileUrl(e.target.value)}
                placeholder="https://www.instagram.com/sukacerita/"
                className="w-full rounded-xl border border-border-strong bg-cream/60 px-3.5 py-2.5 text-sm text-ink focus:outline-none focus:border-terracotta"
              />
              <p className="text-xs text-ink-muted mt-1">
                Jika kosong, tombol &ldquo;Ikuti di Instagram&rdquo; otomatis
                disembunyikan di halaman depan.
              </p>
            </div>
          </div>

          <div>
            <label
              htmlFor="ig-bio"
              className="block text-sm font-medium text-ink mb-1.5"
            >
              Bio Singkat Feed (1 kalimat)
            </label>
            <input
              id="ig-bio"
              type="text"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Potongan naskah, kutipan, dan arsip postingan Instagram karya Ahmad Farel."
              className="w-full rounded-xl border border-border-strong bg-cream/60 px-3.5 py-2.5 text-sm text-ink focus:outline-none focus:border-terracotta"
            />
          </div>

          <ImageUploader
            label="Foto Profil / Avatar Feed (Opsional)"
            bucket="site-assets"
            value={avatarUrl}
            onChange={setAvatarUrl}
            aspect="square"
            helperText="Jika dikosongkan, halaman depan akan menampilkan monogram SC yang bersih."
          />

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-3 border-t border-border-warm">
            <label className="inline-flex items-center gap-2.5 text-sm text-ink cursor-pointer">
              <input
                type="checkbox"
                checked={hideEmptyCategories}
                onChange={(e) => setHideEmptyCategories(e.target.checked)}
                className="rounded border-border-strong accent-terracotta"
              />
              <span>
                Sembunyikan kategori kosong (00 karya) pada Indeks Rak Beranda
              </span>
            </label>

            <button
              type="submit"
              disabled={savingSettings}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl border border-border-strong bg-cream hover:bg-sand text-ink text-sm font-medium disabled:opacity-50 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>
                {savingSettings ? "Menyimpan..." : "Simpan Pengaturan Akun"}
              </span>
            </button>
          </div>
        </form>
      </section>

      {/* 2. Form Tambah / Edit Postingan IG */}
      <section className="rounded-2xl bg-paper border border-border-warm p-5 sm:p-6 space-y-5">
        <div className="flex items-center justify-between gap-3 pb-4 border-b border-border-warm">
          <div className="flex items-center gap-2.5">
            <Plus className="w-5 h-5 text-terracotta" />
            <h2 className="font-serif text-xl font-bold text-ink">
              {editingId ? "Edit Postingan Feed" : "Tambah dari Link IG / Manual"}
            </h2>
          </div>

          {editingId && (
            <button
              type="button"
              onClick={resetPostForm}
              className="text-xs font-medium text-ink-soft hover:text-terracotta cursor-pointer"
            >
              Batal Edit
            </button>
          )}
        </div>

        <form onSubmit={handleSavePost} className="space-y-5">
          {/* Input Link Postingan / Reels IG */}
          <div className="space-y-2">
            <label
              htmlFor="ig-post-url"
              className="block text-sm font-medium text-ink"
            >
              Link Postingan / Reels Instagram (Opsional)
            </label>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Link2 className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="ig-post-url"
                  type="url"
                  value={instagramUrl}
                  onChange={(e) => setInstagramUrl(e.target.value)}
                  placeholder="https://www.instagram.com/p/SHORTCODE/ atau /reel/SHORTCODE/"
                  className="w-full rounded-xl border border-border-strong bg-cream/60 pl-10 pr-4 py-2.5 text-sm text-ink focus:outline-none focus:border-terracotta"
                />
              </div>

              <button
                type="button"
                onClick={handleFetchOembed}
                disabled={fetchingOembed || !instagramUrl.trim()}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-border-strong bg-cream hover:bg-sand text-ink text-xs font-medium disabled:opacity-50 cursor-pointer shrink-0"
              >
                {fetchingOembed ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span>Ambil Foto &amp; Metadata</span>
              </button>
            </div>

            {instagramUrl.trim() && (
              <p
                className={`text-xs ${
                  parsedPreview ? "text-emerald-800" : "text-red-700"
                }`}
              >
                {parsedPreview
                  ? `Valid (${parsedPreview.type.toUpperCase()} · ${parsedPreview.shortcode}) — ${parsedPreview.permalink}`
                  : "Format link belum dikenali. Gunakan /p/..., /reel/..., /reels/..., atau /tv/..."}
              </p>
            )}

            {oembedNotice && (
              <p className="text-xs text-ink-soft bg-sand/70 border border-border-warm rounded-lg px-3 py-2">
                {oembedNotice}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <ImageUploader
              label="Foto Sampul 4:5 (Hasil Cache / Unggah Cadangan)"
              bucket="covers"
              value={coverImageUrl}
              onChange={setCoverImageUrl}
              aspect="book"
              helperText="Foto akan disimpan di penyimpanan lokal CMS agar tampil full-bleed cepat tanpa pernah kedaluwarsa."
            />

            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label
                    htmlFor="ig-media-type"
                    className="block text-sm font-medium text-ink mb-1.5"
                  >
                    Kategori Feed
                  </label>
                  <select
                    id="ig-media-type"
                    value={mediaType}
                    onChange={(e) =>
                      setMediaType(e.target.value as FeedMediaType)
                    }
                    className="w-full rounded-xl border border-border-strong bg-cream/60 px-3 py-2.5 text-sm text-ink focus:outline-none focus:border-terracotta"
                  >
                    <option value="IMAGE">Postingan</option>
                    <option value="VIDEO">Reels</option>
                    <option value="CAROUSEL_ALBUM">Carousel</option>
                    <option value="QUOTE">Kutipan</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="ig-content-type"
                    className="block text-sm font-medium text-ink mb-1.5"
                  >
                    Pengalaman Baca
                  </label>
                  <select
                    id="ig-content-type"
                    value={contentType}
                    onChange={(e) =>
                      setContentType(e.target.value as ContentType)
                    }
                    className="w-full rounded-xl border border-border-strong bg-cream/60 px-3 py-2.5 text-sm text-ink focus:outline-none focus:border-terracotta"
                  >
                    <option value="quote">Kutipan (Single Quote)</option>
                    <option value="short_story">Cerpen (Short Story)</option>
                    <option value="novel">Novel (Multi-Bab)</option>
                    <option value="poetry">Puisi (Poetry Reader)</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="ig-highlight-group"
                    className="block text-sm font-medium text-ink mb-1.5"
                  >
                    Grup Sorotan
                  </label>
                  <select
                    id="ig-highlight-group"
                    value={highlightGroup}
                    onChange={(e) =>
                      setHighlightGroup(
                        e.target.value as FeedHighlightGroup | ""
                      )
                    }
                    className="w-full rounded-xl border border-border-strong bg-cream/60 px-3 py-2.5 text-sm text-ink focus:outline-none focus:border-terracotta"
                  >
                    <option value="">Tanpa Sorotan</option>
                    {HIGHLIGHT_OPTIONS.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="ig-accent"
                    className="block text-sm font-medium text-ink mb-1.5"
                  >
                    Warna Kartu Fallback
                  </label>
                  <select
                    id="ig-accent"
                    value={accent}
                    onChange={(e) => setAccent(e.target.value as FeedAccent)}
                    className="w-full rounded-xl border border-border-strong bg-cream/60 px-3 py-2.5 text-sm text-ink focus:outline-none focus:border-terracotta"
                  >
                    <option value="terracotta">Terakota (Cerpen)</option>
                    <option value="slate">Slate (Novel)</option>
                    <option value="ochre">Ochre (Puisi)</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="ig-sublabel"
                    className="block text-sm font-medium text-ink mb-1.5"
                  >
                    Label Tipis (Opsional)
                  </label>
                  <input
                    id="ig-sublabel"
                    type="text"
                    value={sublabel}
                    onChange={(e) => setSublabel(e.target.value)}
                    placeholder="Cerpen · Kutipan"
                    className="w-full rounded-xl border border-border-strong bg-cream/60 px-3 py-2.5 text-sm text-ink focus:outline-none focus:border-terracotta"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="ig-linked-work"
                  className="block text-sm font-medium text-ink mb-1.5"
                >
                  Hubungkan ke Karya di Website (Opsional)
                </label>
                <select
                  id="ig-linked-work"
                  value={linkedWorkId}
                  onChange={(e) => setLinkedWorkId(e.target.value)}
                  className="w-full rounded-xl border border-border-strong bg-cream/60 px-3 py-2.5 text-sm text-ink focus:outline-none focus:border-terracotta"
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
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="ig-quote-text"
                className="block text-sm font-medium text-ink mb-1.5"
              >
                Teks Kutipan Kartu (Jika tanpa foto)
              </label>
              <textarea
                id="ig-quote-text"
                rows={3}
                value={quoteText}
                onChange={(e) => setQuoteText(e.target.value)}
                placeholder="Tulis potongan kalimat atau bait puisi untuk kartu tipografi editorial..."
                className="w-full rounded-xl border border-border-strong bg-cream/60 px-3.5 py-2.5 text-sm text-ink focus:outline-none focus:border-terracotta"
              />
            </div>

            <div>
              <label
                htmlFor="ig-caption"
                className="block text-sm font-medium text-ink mb-1.5"
              >
                Caption Lengkap
              </label>
              <textarea
                id="ig-caption"
                rows={3}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="Caption postingan beserta #hashtag..."
                className="w-full rounded-xl border border-border-strong bg-cream/60 px-3.5 py-2.5 text-sm text-ink focus:outline-none focus:border-terracotta"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-border-warm">
            <div className="flex flex-wrap items-center gap-5">
              <label className="inline-flex items-center gap-2 text-sm text-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={isPinned}
                  onChange={(e) => setIsPinned(e.target.checked)}
                  className="rounded border-border-strong accent-terracotta"
                />
                <span>Sematkan di Atas (Pin)</span>
              </label>

              <label className="inline-flex items-center gap-2 text-sm text-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={isVisible}
                  onChange={(e) => setIsVisible(e.target.checked)}
                  className="rounded border-border-strong accent-terracotta"
                />
                <span>Tampilkan di Beranda</span>
              </label>
            </div>

            <button
              type="submit"
              disabled={savingPost}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-terracotta hover:bg-terracotta-dark text-white text-sm font-medium disabled:opacity-50 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>
                {savingPost
                  ? "Menyimpan..."
                  : editingId
                    ? "Perbarui Postingan"
                    : "Simpan ke Feed"}
              </span>
            </button>
          </div>
        </form>
      </section>

      {/* 3. Daftar Kelola Feed */}
      <section className="rounded-2xl bg-paper border border-border-warm p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-border-warm">
          <div>
            <h2 className="font-serif text-xl font-bold text-ink">
              Daftar Postingan Feed ({initialPosts.length})
            </h2>
            <p className="text-xs text-ink-muted mt-0.5">
              Atur urutan, sematkan di atas, sembunyikan/tampilkan, atau
              sembunyikan seluruh 6 contoh awal dalam satu klik.
            </p>
          </div>

          {examplePosts.length > 0 && (
            <button
              type="button"
              disabled={togglingExamples}
              onClick={() => handleToggleAllExamples(!anyVisibleExamples)}
              className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl border border-border-strong bg-cream hover:bg-sand text-xs font-medium text-ink disabled:opacity-50 cursor-pointer shrink-0"
            >
              {anyVisibleExamples ? (
                <>
                  <EyeOff className="w-3.5 h-3.5 text-terracotta" />
                  <span>Sembunyikan Semua Contoh Awal</span>
                </>
              ) : (
                <>
                  <Eye className="w-3.5 h-3.5 text-terracotta" />
                  <span>Tampilkan Contoh Awal</span>
                </>
              )}
            </button>
          )}
        </div>

        {initialPosts.length === 0 ? (
          <p className="text-sm text-ink-muted py-8 text-center">
            Belum ada postingan feed. Tempel link Instagram di formulir atas
            atau jalankan sinkronisasi Graph API.
          </p>
        ) : (
          <div className="divide-y divide-border-warm">
            {initialPosts.map((post, idx) => {
              const thumb = post.coverImageUrl || post.slides[0]?.imageUrl;
              const isBusy = busyActionId === post.id;
              return (
                <div
                  key={post.id}
                  className="py-4 flex flex-col sm:flex-row sm:items-center gap-4"
                >
                  {/* Thumbnail 4:5 */}
                  <div className="w-16 aspect-[4/5] rounded-lg overflow-hidden border border-border-warm bg-band shrink-0 flex items-center justify-center">
                    {thumb ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={thumb}
                        alt={post.caption.slice(0, 60) || "Thumbnail feed"}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="font-mono text-[9px] uppercase text-ink-muted text-center px-1">
                        {post.mediaType === "QUOTE"
                          ? "Kutipan"
                          : post.mediaType === "VIDEO"
                            ? "Reels"
                            : "Teks"}
                      </span>
                    )}
                  </div>

                  {/* Metadata & Cuplikan */}
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span
                        className={`px-2 py-0.5 rounded-full font-medium ${
                          post.isVisible
                            ? "bg-emerald-100 text-emerald-900"
                            : "bg-sand text-ink-muted"
                        }`}
                      >
                        {post.isVisible ? "Tampil" : "Tersembunyi"}
                      </span>
                      {post.isPinned && (
                        <span className="px-2 py-0.5 rounded-full bg-terracotta/15 text-terracotta font-medium">
                          Disematkan
                        </span>
                      )}
                      <span className="px-2 py-0.5 rounded-full border border-border-warm text-ink-soft">
                        {post.isExample
                          ? "Contoh"
                          : post.source === "graph-api"
                            ? "Graph API"
                            : post.source === "instagram-url"
                              ? "Link IG"
                              : "Manual"}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-cream border border-border-warm text-ink-soft">
                        {post.contentType === "novel"
                          ? "Novel"
                          : post.contentType === "short_story"
                            ? "Cerpen"
                            : post.contentType === "poetry"
                              ? "Puisi"
                              : "Kutipan"}
                      </span>
                      {post.highlightGroup && (
                        <span className="text-ink-muted">
                          · {post.highlightGroup}
                        </span>
                      )}
                      <span className="text-ink-muted">
                        · {formatIndonesianDate(post.publishedAt)}
                      </span>
                    </div>

                    <p className="text-sm text-ink line-clamp-2">
                      {post.caption || post.slides[0]?.quoteText || "(Tanpa caption)"}
                    </p>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-ink-muted">
                      {post.linkedWorkTitle && (
                        <span>
                          Tertaut ke:{" "}
                          <strong className="text-ink font-medium">
                            {post.linkedWorkTitle}
                          </strong>
                        </span>
                      )}
                      {post.permalink && (
                        <a
                          href={post.permalink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-terracotta hover:underline"
                        >
                          <span>Permalink IG</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </div>

                  {/* Aksi Cepat */}
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={isBusy || idx === 0}
                      onClick={() => handleMoveOrder(idx, -1)}
                      aria-label="Geser ke atas"
                      className="p-2 rounded-lg border border-border-warm bg-cream hover:bg-sand disabled:opacity-35 text-ink cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={isBusy || idx === initialPosts.length - 1}
                      onClick={() => handleMoveOrder(idx, 1)}
                      aria-label="Geser ke bawah"
                      className="p-2 rounded-lg border border-border-warm bg-cream hover:bg-sand disabled:opacity-35 text-ink cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleTogglePin(post)}
                      title={post.isPinned ? "Lepas sematan" : "Sematkan di atas"}
                      className={`p-2 rounded-lg border text-xs cursor-pointer ${
                        post.isPinned
                          ? "border-terracotta bg-terracotta/10 text-terracotta"
                          : "border-border-warm bg-cream hover:bg-sand text-ink"
                      }`}
                    >
                      <Pin className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleToggleVisible(post)}
                      title={
                        post.isVisible ? "Sembunyikan dari Beranda" : "Tampilkan"
                      }
                      className="p-2 rounded-lg border border-border-warm bg-cream hover:bg-sand text-ink cursor-pointer"
                    >
                      {post.isVisible ? (
                        <EyeOff className="w-3.5 h-3.5" />
                      ) : (
                        <Eye className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => loadPostIntoForm(post)}
                      title="Edit postingan"
                      className="p-2 rounded-lg border border-border-warm bg-cream hover:bg-sand text-ink cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => setDeleteTarget(post)}
                      title="Hapus postingan"
                      className="p-2 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus Postingan Feed?"
        description="Postingan ini beserta berkas gambar lokal yang terkait akan dihapus permanen dari daftar Feed Instagram."
        confirmLabel="Ya, Hapus"
        variant="danger"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
