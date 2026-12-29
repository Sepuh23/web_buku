"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  Edit3,
  Eye,
  Layers,
  Plus,
  Search,
  Star,
  Trash2,
} from "lucide-react";
import type { Category, WorkWithRelations } from "@/types/database";
import { deleteWorkAction } from "@/actions/works";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/ToastProvider";
import { formatIndonesianDate } from "@/lib/slug";

interface WorksListClientProps {
  works: WorkWithRelations[];
  categories: Category[];
}

export function WorksListClient({ works, categories }: WorksListClientProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "published" | "draft">("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [deleteTarget, setDeleteTarget] = useState<WorkWithRelations | null>(null);
  const [deleting, setDeleting] = useState(false);

  const filteredWorks = useMemo(() => {
    const q = query.trim().toLowerCase();
    return works.filter((w) => {
      if (statusFilter !== "all" && w.publication_status !== statusFilter) {
        return false;
      }
      if (categoryFilter !== "all" && w.category_id !== categoryFilter) {
        return false;
      }
      if (
        q &&
        !w.title.toLowerCase().includes(q) &&
        !w.synopsis.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [works, query, statusFilter, categoryFilter]);

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    const res = await deleteWorkAction(deleteTarget.id);
    setDeleting(false);

    if (!res.ok) {
      showToast(res.error ?? "Gagal menghapus karya.", "error");
      return;
    }

    showToast(`Karya "${deleteTarget.title}" berhasil dihapus.`, "success");
    setDeleteTarget(null);
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-bold text-ink">
            Kelola Karya
          </h1>
          <p className="text-sm text-ink-soft mt-1">
            Tambah, ubah, pratinjau, atur bab, atau hapus cerpen, novel, puisi,
            dan buku.
          </p>
        </div>

        <Link
          href="/admin/karya/baru"
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-terracotta hover:bg-terracotta-dark text-white text-sm font-medium transition-colors shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Tambah Karya Baru</span>
        </Link>
      </div>

      {/* Filter Bar */}
      <div className="rounded-2xl bg-paper border border-border-warm p-4 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari judul atau sinopsis..."
            className="w-full rounded-xl border border-border-strong bg-cream/60 pl-10 pr-4 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-terracotta/25 focus:border-terracotta"
          />
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          aria-label="Filter kategori"
          className="rounded-xl border border-border-strong bg-cream/60 px-3.5 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-terracotta/25"
        >
          <option value="all">Semua Kategori</option>
          {categories.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.name}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as "all" | "published" | "draft")
          }
          aria-label="Filter status publikasi"
          className="rounded-xl border border-border-strong bg-cream/60 px-3.5 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-terracotta/25"
        >
          <option value="all">Semua Status</option>
          <option value="published">Terbit</option>
          <option value="draft">Draf</option>
        </select>
      </div>

      {/* Works List */}
      {filteredWorks.length === 0 ? (
        <div className="rounded-2xl bg-paper border border-border-warm p-10 text-center">
          <BookOpen className="w-8 h-8 text-ink-muted mx-auto mb-3" />
          <p className="font-serif text-xl font-semibold text-ink mb-1">
            Belum ada karya yang cocok
          </p>
          <p className="text-sm text-ink-soft mb-5">
            Ubah filter pencarian atau mulai tambahkan karya baru ke katalog.
          </p>
          <Link
            href="/admin/karya/baru"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-terracotta text-white text-sm font-medium hover:bg-terracotta-dark transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Buat Karya Pertama</span>
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredWorks.map((work) => (
            <div
              key={work.id}
              className="rounded-2xl bg-paper border border-border-warm p-4 flex flex-col sm:flex-row gap-4 sm:items-center justify-between"
            >
              <div className="flex items-start gap-4 min-w-0">
                <div className="w-14 h-20 rounded-lg bg-sand border border-border-warm overflow-hidden shrink-0 flex items-center justify-center">
                  {work.cover_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={work.cover_url}
                      alt={work.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <BookOpen className="w-5 h-5 text-ink-muted" />
                  )}
                </div>

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 mb-1">
                    <span
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                        work.publication_status === "published"
                          ? "bg-emerald-100 text-emerald-900"
                          : "bg-amber-100 text-amber-900"
                      }`}
                    >
                      {work.publication_status === "published"
                        ? "Terbit"
                        : "Draf"}
                    </span>
                    {work.category && (
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-sand text-ink-soft">
                        {work.category.name}
                      </span>
                    )}
                    {work.is_featured && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-terracotta/15 text-terracotta">
                        <Star className="w-3 h-3 fill-current" />
                        Unggulan
                      </span>
                    )}
                    {work.is_sample && (
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded-full border border-border-strong text-ink-muted">
                        Contoh
                      </span>
                    )}
                  </div>

                  <h2 className="font-serif text-lg font-bold text-ink truncate">
                    {work.title}
                  </h2>

                  <p className="text-xs text-ink-muted mt-1">
                    Status cerita:{" "}
                    {work.story_status === "ongoing" ? "Bersambung" : "Tamat"}
                    {work.category?.supports_chapters
                      ? ` • ${work.chapters_count ?? 0} bab`
                      : ""}
                    {" • Diperbarui "}
                    {formatIndonesianDate(work.updated_at)}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Link
                  href={`/admin/karya/${work.id}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border-strong bg-cream hover:bg-sand text-ink text-xs font-medium transition-colors"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit</span>
                </Link>

                {work.category?.supports_chapters && (
                  <Link
                    href={`/admin/karya/${work.id}/bab`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border-strong bg-cream hover:bg-sand text-ink text-xs font-medium transition-colors"
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>Bab ({work.chapters_count ?? 0})</span>
                  </Link>
                )}

                <Link
                  href={`/admin/pratinjau/${work.id}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border-strong bg-cream hover:bg-sand text-ink text-xs font-medium transition-colors"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Pratinjau</span>
                </Link>

                <button
                  type="button"
                  onClick={() => setDeleteTarget(work)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 text-xs font-medium transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Hapus</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus Karya?"
        description={`Karya "${deleteTarget?.title ?? ""}" beserta seluruh bab di dalamnya akan dihapus secara permanen. Tindakan ini tidak dapat dibatalkan.`}
        confirmLabel="Ya, Hapus Karya"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
