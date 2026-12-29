"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Edit3, Plus, Trash2, X, Check } from "lucide-react";
import type { Category, Genre, Tag } from "@/types/database";
import {
  deleteCategoryAction,
  deleteGenreAction,
  deleteTagAction,
  saveCategoryAction,
  saveGenreAction,
  saveTagAction,
} from "@/actions/taxonomy";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/ToastProvider";

interface TaxonomyManagerProps {
  categories: Category[];
  genres: Genre[];
  tags: Tag[];
}

export function TaxonomyManager({
  categories,
  genres,
  tags,
}: TaxonomyManagerProps) {
  const router = useRouter();
  const { showToast } = useToast();

  // Category form state
  const [catEditId, setCatEditId] = useState<string | undefined>();
  const [catName, setCatName] = useState("");
  const [catDesc, setCatDesc] = useState("");
  const [catChapters, setCatChapters] = useState(false);
  const [catOrder, setCatOrder] = useState(categories.length + 1);
  const [catSaving, setCatSaving] = useState(false);

  // Genre form state
  const [genreEditId, setGenreEditId] = useState<string | undefined>();
  const [genreName, setGenreName] = useState("");
  const [genreSaving, setGenreSaving] = useState(false);

  // Tag form state
  const [tagEditId, setTagEditId] = useState<string | undefined>();
  const [tagName, setTagName] = useState("");
  const [tagSaving, setTagSaving] = useState(false);

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState<{
    kind: "category" | "genre" | "tag";
    id: string;
    name: string;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);

  function resetCategoryForm() {
    setCatEditId(undefined);
    setCatName("");
    setCatDesc("");
    setCatChapters(false);
    setCatOrder(categories.length + 1);
  }

  async function handleSaveCategory(e: React.FormEvent) {
    e.preventDefault();
    if (!catName.trim()) return;
    setCatSaving(true);
    const res = await saveCategoryAction({
      id: catEditId,
      name: catName,
      description: catDesc,
      supports_chapters: catChapters,
      sort_order: catOrder,
    });
    setCatSaving(false);

    if (!res.ok) {
      showToast(res.error ?? "Gagal menyimpan kategori.", "error");
      return;
    }

    showToast(
      catEditId ? "Kategori diperbarui." : "Kategori baru ditambahkan.",
      "success"
    );
    resetCategoryForm();
    router.refresh();
  }

  async function handleSaveGenre(e: React.FormEvent) {
    e.preventDefault();
    if (!genreName.trim()) return;
    setGenreSaving(true);
    const res = await saveGenreAction({ id: genreEditId, name: genreName });
    setGenreSaving(false);

    if (!res.ok) {
      showToast(res.error ?? "Gagal menyimpan genre.", "error");
      return;
    }

    showToast(
      genreEditId ? "Genre diperbarui." : "Genre baru ditambahkan.",
      "success"
    );
    setGenreEditId(undefined);
    setGenreName("");
    router.refresh();
  }

  async function handleSaveTag(e: React.FormEvent) {
    e.preventDefault();
    if (!tagName.trim()) return;
    setTagSaving(true);
    const res = await saveTagAction({ id: tagEditId, name: tagName });
    setTagSaving(false);

    if (!res.ok) {
      showToast(res.error ?? "Gagal menyimpan tag.", "error");
      return;
    }

    showToast(
      tagEditId ? "Tag diperbarui." : "Tag baru ditambahkan.",
      "success"
    );
    setTagEditId(undefined);
    setTagName("");
    router.refresh();
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    let res;
    if (deleteTarget.kind === "category") {
      res = await deleteCategoryAction(deleteTarget.id);
    } else if (deleteTarget.kind === "genre") {
      res = await deleteGenreAction(deleteTarget.id);
    } else {
      res = await deleteTagAction(deleteTarget.id);
    }
    setDeleting(false);

    if (!res.ok) {
      showToast(res.error ?? "Gagal menghapus item.", "error");
      return;
    }

    showToast(`"${deleteTarget.name}" berhasil dihapus.`, "success");
    setDeleteTarget(null);
    router.refresh();
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-serif text-3xl font-bold text-ink">
          Kategori, Genre &amp; Tag
        </h1>
        <p className="text-sm text-ink-soft mt-1">
          Kelola pengelompokan karya yang tampil di Beranda dan filter Katalog.
        </p>
      </div>

      {/* KATEGORI */}
      <section className="rounded-2xl bg-paper border border-border-warm p-5 sm:p-6 space-y-5">
        <h2 className="font-serif text-xl font-bold text-ink">Kategori Karya</h2>

        <form
          onSubmit={handleSaveCategory}
          className="grid grid-cols-1 md:grid-cols-12 gap-3 bg-cream/60 rounded-xl p-4 border border-border-warm"
        >
          <div className="md:col-span-3">
            <label className="block text-xs font-medium text-ink-soft mb-1">
              Nama Kategori
            </label>
            <input
              type="text"
              required
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              placeholder="Mis. Esai"
              className="w-full rounded-lg border border-border-strong bg-paper px-3 py-2 text-sm text-ink"
            />
          </div>

          <div className="md:col-span-4">
            <label className="block text-xs font-medium text-ink-soft mb-1">
              Deskripsi Singkat
            </label>
            <input
              type="text"
              value={catDesc}
              onChange={(e) => setCatDesc(e.target.value)}
              placeholder="Penjelasan singkat kategori"
              className="w-full rounded-lg border border-border-strong bg-paper px-3 py-2 text-sm text-ink"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-ink-soft mb-1">
              Urutan
            </label>
            <input
              type="number"
              min={0}
              value={catOrder}
              onChange={(e) => setCatOrder(Number(e.target.value) || 0)}
              className="w-full rounded-lg border border-border-strong bg-paper px-3 py-2 text-sm text-ink"
            />
          </div>

          <div className="md:col-span-3 flex flex-col justify-between gap-2">
            <label className="flex items-center gap-2 text-xs text-ink cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={catChapters}
                onChange={(e) => setCatChapters(e.target.checked)}
                className="accent-terracotta"
              />
              <span>Multi-bab (Novel/Buku)</span>
            </label>

            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={catSaving}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-terracotta hover:bg-terracotta-dark text-white text-xs font-medium disabled:opacity-50 cursor-pointer"
              >
                {catEditId ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Plus className="w-3.5 h-3.5" />
                )}
                <span>{catEditId ? "Simpan" : "Tambah"}</span>
              </button>
              {catEditId && (
                <button
                  type="button"
                  onClick={resetCategoryForm}
                  aria-label="Batal edit kategori"
                  className="p-2 rounded-lg border border-border-strong text-ink-soft hover:bg-sand cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </form>

        <div className="divide-y divide-border-warm">
          {categories.map((cat) => (
            <div
              key={cat.id}
              className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-serif font-bold text-ink">
                    {cat.name}
                  </span>
                  <span className="text-[11px] font-mono text-ink-muted">
                    /{cat.slug}
                  </span>
                  {cat.supports_chapters && (
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-sand text-ink-soft">
                      Multi-Bab
                    </span>
                  )}
                </div>
                {cat.description && (
                  <p className="text-xs text-ink-soft mt-0.5">
                    {cat.description}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setCatEditId(cat.id);
                    setCatName(cat.name);
                    setCatDesc(cat.description);
                    setCatChapters(cat.supports_chapters);
                    setCatOrder(cat.sort_order);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-border-strong bg-cream hover:bg-sand text-xs text-ink cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setDeleteTarget({
                      kind: "category",
                      id: cat.id,
                      name: cat.name,
                    })
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 text-xs cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Hapus</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* GENRE & TAG SIDE BY SIDE */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* GENRE */}
        <section className="rounded-2xl bg-paper border border-border-warm p-5 space-y-4">
          <h2 className="font-serif text-xl font-bold text-ink">Genre</h2>

          <form onSubmit={handleSaveGenre} className="flex gap-2">
            <input
              type="text"
              required
              value={genreName}
              onChange={(e) => setGenreName(e.target.value)}
              placeholder="Nama genre baru..."
              className="flex-1 rounded-xl border border-border-strong bg-cream/60 px-3.5 py-2 text-sm text-ink"
            />
            <button
              type="submit"
              disabled={genreSaving}
              className="px-4 py-2 rounded-xl bg-terracotta hover:bg-terracotta-dark text-white text-xs font-medium disabled:opacity-50 cursor-pointer"
            >
              {genreEditId ? "Simpan" : "Tambah"}
            </button>
            {genreEditId && (
              <button
                type="button"
                onClick={() => {
                  setGenreEditId(undefined);
                  setGenreName("");
                }}
                className="p-2 rounded-xl border border-border-strong text-ink-soft hover:bg-sand cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </form>

          <div className="flex flex-wrap gap-2">
            {genres.map((genre) => (
              <div
                key={genre.id}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-cream border border-border-warm text-xs text-ink"
              >
                <span>{genre.name}</span>
                <button
                  type="button"
                  onClick={() => {
                    setGenreEditId(genre.id);
                    setGenreName(genre.name);
                  }}
                  aria-label={`Edit genre ${genre.name}`}
                  className="text-ink-muted hover:text-ink cursor-pointer"
                >
                  <Edit3 className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setDeleteTarget({
                      kind: "genre",
                      id: genre.id,
                      name: genre.name,
                    })
                  }
                  aria-label={`Hapus genre ${genre.name}`}
                  className="text-ink-muted hover:text-red-700 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* TAG */}
        <section className="rounded-2xl bg-paper border border-border-warm p-5 space-y-4">
          <h2 className="font-serif text-xl font-bold text-ink">Tag</h2>

          <form onSubmit={handleSaveTag} className="flex gap-2">
            <input
              type="text"
              required
              value={tagName}
              onChange={(e) => setTagName(e.target.value)}
              placeholder="Nama tag baru..."
              className="flex-1 rounded-xl border border-border-strong bg-cream/60 px-3.5 py-2 text-sm text-ink"
            />
            <button
              type="submit"
              disabled={tagSaving}
              className="px-4 py-2 rounded-xl bg-terracotta hover:bg-terracotta-dark text-white text-xs font-medium disabled:opacity-50 cursor-pointer"
            >
              {tagEditId ? "Simpan" : "Tambah"}
            </button>
            {tagEditId && (
              <button
                type="button"
                onClick={() => {
                  setTagEditId(undefined);
                  setTagName("");
                }}
                className="p-2 rounded-xl border border-border-strong text-ink-soft hover:bg-sand cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </form>

          <div className="flex flex-wrap gap-2">
            {tags.map((tag) => (
              <div
                key={tag.id}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-cream border border-border-warm text-xs text-ink"
              >
                <span>#{tag.name}</span>
                <button
                  type="button"
                  onClick={() => {
                    setTagEditId(tag.id);
                    setTagName(tag.name);
                  }}
                  aria-label={`Edit tag ${tag.name}`}
                  className="text-ink-muted hover:text-ink cursor-pointer"
                >
                  <Edit3 className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setDeleteTarget({
                      kind: "tag",
                      id: tag.id,
                      name: tag.name,
                    })
                  }
                  aria-label={`Hapus tag ${tag.name}`}
                  className="text-ink-muted hover:text-red-700 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Konfirmasi Penghapusan"
        description={`Apakah Anda yakin ingin menghapus "${deleteTarget?.name ?? ""}"?`}
        confirmLabel="Ya, Hapus"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
