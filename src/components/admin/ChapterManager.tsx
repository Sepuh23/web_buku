"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  Eye,
  GripVertical,
  Loader2,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import type {
  Chapter,
  PublicationStatus,
  WorkWithRelations,
} from "@/types/database";
import {
  deleteChapterAction,
  reorderChaptersAction,
  saveChapterAction,
} from "@/actions/chapters";
import { RichTextEditor } from "@/components/admin/RichTextEditor";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/ToastProvider";
import { slugify } from "@/lib/slug";

interface ChapterManagerProps {
  work: WorkWithRelations;
  initialChapters: Chapter[];
}

export function ChapterManager({ work, initialChapters }: ChapterManagerProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const [chapters, setChapters] = useState<Chapter[]>(initialChapters);
  const [selectedId, setSelectedId] = useState<string | "new">(
    initialChapters[0]?.id ?? "new"
  );

  const [title, setTitle] = useState(initialChapters[0]?.title ?? "");
  const [partTitle, setPartTitle] = useState(
    initialChapters[0]?.part_title ?? ""
  );
  const [slug, setSlug] = useState(initialChapters[0]?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(initialChapters[0]));
  const [contentHtml, setContentHtml] = useState(
    initialChapters[0]?.content_html ?? ""
  );
  const [pubStatus, setPubStatus] = useState<PublicationStatus>(
    initialChapters[0]?.publication_status ?? "draft"
  );

  const [saving, setSaving] = useState(false);
  const [reordering, setReordering] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [autoSaveLabel, setAutoSaveLabel] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<Chapter | null>(null);
  const [deleting, setDeleting] = useState(false);

  const lastSavedRef = useRef<string>("");

  const selectChapter = useCallback((chapter: Chapter | "new") => {
    if (chapter === "new") {
      setSelectedId("new");
      setTitle("");
      setPartTitle("");
      setSlug("");
      setSlugTouched(false);
      setContentHtml("");
      setPubStatus("draft");
      setAutoSaveLabel("");
      lastSavedRef.current = "";
      return;
    }

    setSelectedId(chapter.id);
    setTitle(chapter.title);
    setPartTitle(chapter.part_title ?? "");
    setSlug(chapter.slug);
    setSlugTouched(true);
    setContentHtml(chapter.content_html);
    setPubStatus(chapter.publication_status);
    setAutoSaveLabel("");
    lastSavedRef.current = JSON.stringify({
      id: chapter.id,
      title: chapter.title,
      part_title: chapter.part_title ?? "",
      slug: chapter.slug,
      content_html: chapter.content_html,
      publication_status: chapter.publication_status,
    });
  }, []);

  useEffect(() => {
    if (initialChapters[0]) {
      lastSavedRef.current = JSON.stringify({
        id: initialChapters[0].id,
        title: initialChapters[0].title,
        part_title: initialChapters[0].part_title ?? "",
        slug: initialChapters[0].slug,
        content_html: initialChapters[0].content_html,
        publication_status: initialChapters[0].publication_status,
      });
    }
  }, [initialChapters]);

  const currentSnapshot = useMemo(
    () =>
      JSON.stringify({
        id: selectedId === "new" ? undefined : selectedId,
        title,
        part_title: partTitle,
        slug,
        content_html: contentHtml,
        publication_status: pubStatus,
      }),
    [selectedId, title, partTitle, slug, contentHtml, pubStatus]
  );

  // Auto-save untuk bab yang sudah ada
  useEffect(() => {
    if (selectedId === "new") return;
    if (!title.trim()) return;
    if (!lastSavedRef.current || currentSnapshot === lastSavedRef.current) {
      return;
    }

    setAutoSaveLabel("Ada perubahan belum tersimpan...");
    const timer = window.setTimeout(async () => {
      setAutoSaveLabel("Menyimpan otomatis...");
      const res = await saveChapterAction({
        id: selectedId,
        work_id: work.id,
        title,
        part_title: partTitle,
        slug,
        content_html: contentHtml,
        publication_status: pubStatus,
      });

      if (res.ok && res.data) {
        lastSavedRef.current = currentSnapshot;
        setChapters((prev) =>
          prev.map((c) => (c.id === res.data!.id ? res.data! : c))
        );
        const timeStr = new Intl.DateTimeFormat("id-ID", {
          hour: "2-digit",
          minute: "2-digit",
        }).format(new Date());
        setAutoSaveLabel(`Tersimpan otomatis pukul ${timeStr}`);
      } else {
        setAutoSaveLabel("Gagal menyimpan otomatis");
      }
    }, 2500);

    return () => window.clearTimeout(timer);
  }, [
    selectedId,
    work.id,
    title,
    partTitle,
    slug,
    contentHtml,
    pubStatus,
    currentSnapshot,
  ]);

  async function handleSaveChapter(overrideStatus?: PublicationStatus) {
    if (!title.trim()) {
      showToast("Judul bab wajib diisi.", "error");
      return;
    }

    const nextStatus = overrideStatus ?? pubStatus;
    setSaving(true);
    const res = await saveChapterAction({
      id: selectedId === "new" ? undefined : selectedId,
      work_id: work.id,
      title,
      part_title: partTitle,
      slug,
      content_html: contentHtml,
      publication_status: nextStatus,
    });
    setSaving(false);

    if (!res.ok || !res.data) {
      showToast(res.error ?? "Gagal menyimpan bab.", "error");
      return;
    }

    const saved = res.data;
    setPubStatus(saved.publication_status);
    setSlug(saved.slug);
    setSlugTouched(true);

    setChapters((prev) => {
      const exists = prev.some((c) => c.id === saved.id);
      if (exists) {
        return prev.map((c) => (c.id === saved.id ? saved : c));
      }
      return [...prev, saved];
    });
    setSelectedId(saved.id);

    lastSavedRef.current = JSON.stringify({
      id: saved.id,
      title: saved.title,
      part_title: saved.part_title ?? "",
      slug: saved.slug,
      content_html: saved.content_html,
      publication_status: saved.publication_status,
    });

    const timeStr = new Intl.DateTimeFormat("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date());
    setAutoSaveLabel(`Tersimpan pukul ${timeStr}`);
    showToast("Bab berhasil disimpan.", "success");
    router.refresh();
  }

  async function persistOrder(nextList: Chapter[]) {
    const normalized = nextList.map((item, idx) => ({
      ...item,
      chapter_order: idx + 1,
    }));
    setChapters(normalized);
    setReordering(true);
    const res = await reorderChaptersAction(
      work.id,
      normalized.map((c) => c.id)
    );
    setReordering(false);

    if (!res.ok) {
      showToast(res.error ?? "Gagal menyimpan urutan bab.", "error");
      return;
    }
    showToast("Urutan bab diperbarui.", "success");
    router.refresh();
  }

  function moveChapter(index: number, direction: -1 | 1) {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= chapters.length) return;
    const copy = [...chapters];
    const [moved] = copy.splice(index, 1);
    copy.splice(targetIndex, 0, moved);
    void persistOrder(copy);
  }

  function handleDrop(targetIndex: number) {
    if (dragIndex === null || dragIndex === targetIndex) {
      setDragIndex(null);
      return;
    }
    const copy = [...chapters];
    const [moved] = copy.splice(dragIndex, 1);
    copy.splice(targetIndex, 0, moved);
    setDragIndex(null);
    void persistOrder(copy);
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    const res = await deleteChapterAction(work.id, deleteTarget.id);
    setDeleting(false);

    if (!res.ok) {
      showToast(res.error ?? "Gagal menghapus bab.", "error");
      return;
    }

    const remaining = chapters
      .filter((c) => c.id !== deleteTarget.id)
      .map((c, idx) => ({ ...c, chapter_order: idx + 1 }));
    setChapters(remaining);
    if (selectedId === deleteTarget.id) {
      selectChapter(remaining[0] ?? "new");
    }
    showToast(`Bab "${deleteTarget.title}" berhasil dihapus.`, "success");
    setDeleteTarget(null);
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <Link
            href={`/admin/karya/${work.id}`}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-soft hover:text-terracotta mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Kembali ke Edit Karya</span>
          </Link>
          <h1 className="font-serif text-3xl font-bold text-ink">
            Kelola Bab
          </h1>
          <p className="text-sm text-ink-soft mt-1">
            {work.title} • {chapters.length} bab
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={
              selectedId !== "new"
                ? `/admin/pratinjau/${work.id}?chapter=${selectedId}`
                : `/admin/pratinjau/${work.id}`
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-border-strong bg-paper hover:bg-sand text-ink text-xs font-medium transition-colors"
          >
            <Eye className="w-4 h-4" />
            <span>Pratinjau</span>
          </Link>
          <button
            type="button"
            onClick={() => selectChapter("new")}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-terracotta hover:bg-terracotta-dark text-white text-xs font-medium transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Bab Baru</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Daftar Bab & Urutkan Ulang */}
        <div className="lg:col-span-4 space-y-3">
          <div className="rounded-2xl bg-paper border border-border-warm p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-lg font-bold text-ink">
                Daftar Bab
              </h2>
              {reordering && (
                <span className="text-xs text-ink-muted">Menyimpan...</span>
              )}
            </div>
            <p className="text-xs text-ink-muted">
              Seret bab atau gunakan tombol panah untuk mengurutkan ulang.
            </p>

            {chapters.length === 0 ? (
              <p className="text-xs text-ink-soft bg-cream/70 rounded-xl p-4 text-center">
                Belum ada bab. Isi formulir di samping untuk membuat Bab 1.
              </p>
            ) : (
              <ul className="space-y-2">
                {chapters.map((chapter, idx) => {
                  const active = selectedId === chapter.id;
                  return (
                    <li
                      key={chapter.id}
                      draggable
                      onDragStart={() => setDragIndex(idx)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => handleDrop(idx)}
                      className={`rounded-xl border p-2.5 transition-colors ${
                        active
                          ? "border-terracotta bg-terracotta/8"
                          : "border-border-warm bg-cream/40 hover:bg-sand/50"
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        <span
                          className="text-ink-muted pt-1 cursor-grab"
                          title="Seret untuk urutkan ulang"
                        >
                          <GripVertical className="w-4 h-4" />
                        </span>

                        <button
                          type="button"
                          onClick={() => selectChapter(chapter)}
                          className="flex-1 text-left min-w-0 cursor-pointer"
                        >
                          <div className="flex items-center gap-1.5 mb-0.5">
                            <span className="text-[11px] font-semibold text-terracotta">
                              #{idx + 1}
                            </span>
                            <span
                              className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${
                                chapter.publication_status === "published"
                                  ? "bg-emerald-100 text-emerald-900"
                                  : "bg-amber-100 text-amber-900"
                              }`}
                            >
                              {chapter.publication_status === "published"
                                ? "Terbit"
                                : "Draf"}
                            </span>
                          </div>
                          <p className="text-sm font-medium text-ink truncate">
                            {chapter.title}
                          </p>
                          {chapter.part_title && (
                            <p className="text-[11px] text-ink-muted truncate mt-0.5">
                              {chapter.part_title}
                            </p>
                          )}
                        </button>

                        <div className="flex flex-col gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0 || reordering}
                            onClick={() => moveChapter(idx, -1)}
                            aria-label="Naikkan urutan bab"
                            className="p-1 rounded hover:bg-sand text-ink-soft disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === chapters.length - 1 || reordering}
                            onClick={() => moveChapter(idx, 1)}
                            aria-label="Turunkan urutan bab"
                            className="p-1 rounded hover:bg-sand text-ink-soft disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>

        {/* Editor Bab */}
        <div className="lg:col-span-8">
          <div className="rounded-2xl bg-paper border border-border-warm p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-serif text-xl font-bold text-ink">
                  {selectedId === "new" ? "Tulis Bab Baru" : "Edit Bab"}
                </h2>
                {autoSaveLabel && (
                  <p className="text-xs text-ink-muted mt-0.5">{autoSaveLabel}</p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSaveChapter("draft")}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-border-strong bg-cream hover:bg-sand text-ink text-xs font-medium disabled:opacity-50 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Simpan Draf</span>
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSaveChapter("published")}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-terracotta hover:bg-terracotta-dark text-white text-xs font-medium disabled:opacity-50 cursor-pointer"
                >
                  {saving ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Check className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {pubStatus === "published"
                      ? "Simpan Bab"
                      : "Terbitkan Bab"}
                  </span>
                </button>
                {selectedId !== "new" && (
                  <button
                    type="button"
                    onClick={() => {
                      const found = chapters.find((c) => c.id === selectedId);
                      if (found) setDeleteTarget(found);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-red-200 text-red-700 hover:bg-red-50 text-xs font-medium cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Hapus</span>
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label
                  htmlFor="chapter-title"
                  className="block text-xs font-medium text-ink-soft mb-1"
                >
                  Judul Bab
                </label>
                <input
                  id="chapter-title"
                  type="text"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (!slugTouched) {
                      setSlug(slugify(e.target.value));
                    }
                  }}
                  placeholder="Contoh: Bab 1 — Pagi di Stasiun"
                  className="w-full rounded-xl border border-border-strong bg-cream/60 px-3.5 py-2 text-sm font-serif font-semibold text-ink focus:outline-none focus:ring-2 focus:ring-terracotta/25"
                />
              </div>

              <div>
                <label
                  htmlFor="chapter-status"
                  className="block text-xs font-medium text-ink-soft mb-1"
                >
                  Status Bab
                </label>
                <select
                  id="chapter-status"
                  value={pubStatus}
                  onChange={(e) =>
                    setPubStatus(e.target.value as PublicationStatus)
                  }
                  className="w-full rounded-xl border border-border-strong bg-cream/60 px-3 py-2 text-sm text-ink"
                >
                  <option value="draft">Draf</option>
                  <option value="published">Terbit</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="chapter-part-title"
                  className="block text-xs font-medium text-ink-soft mb-1"
                >
                  Bagian Novel (Opsional — untuk pengelompokan Daftar Isi)
                </label>
                <input
                  id="chapter-part-title"
                  type="text"
                  value={partTitle}
                  onChange={(e) => setPartTitle(e.target.value)}
                  placeholder="Contoh: Bagian 1 — Keberangkatan"
                  className="w-full rounded-xl border border-border-strong bg-cream/60 px-3.5 py-1.5 text-xs text-ink focus:outline-none focus:ring-2 focus:ring-terracotta/25"
                />
              </div>

              <div>
                <label
                  htmlFor="chapter-slug"
                  className="block text-xs font-medium text-ink-soft mb-1"
                >
                  Slug Bab
                </label>
                <input
                  id="chapter-slug"
                  type="text"
                  value={slug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    setSlug(e.target.value);
                  }}
                  placeholder="otomatis-dari-judul-bab"
                  className="w-full rounded-xl border border-border-strong bg-cream/60 px-3.5 py-1.5 text-xs font-mono text-ink"
                />
              </div>
            </div>

            <RichTextEditor
              value={contentHtml}
              onChange={setContentHtml}
              isPoetryMode={work.is_poetry_format}
              placeholder="Tulis isi bab di sini..."
              minHeightClass="min-h-[380px]"
            />
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus Bab Ini?"
        description={`Bab "${deleteTarget?.title ?? ""}" akan dihapus permanen dan urutan bab lainnya akan dirapikan otomatis.`}
        confirmLabel="Ya, Hapus Bab"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
