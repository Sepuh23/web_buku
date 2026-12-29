"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Plus, Save, Star, X } from "lucide-react";
import type { WorkWithRelations } from "@/types/database";
import { updateFeaturedWorksAction } from "@/actions/works";
import { useToast } from "@/components/ui/ToastProvider";

export function FeaturedManager({ works }: { works: WorkWithRelations[] }) {
  const router = useRouter();
  const { showToast } = useToast();

  const publishedWorks = useMemo(
    () => works.filter((w) => w.publication_status === "published"),
    [works]
  );

  const [featuredIds, setFeaturedIds] = useState<string[]>(() =>
    publishedWorks
      .filter((w) => w.is_featured)
      .sort((a, b) => a.featured_order - b.featured_order)
      .map((w) => w.id)
  );
  const [saving, setSaving] = useState(false);

  const featuredWorks = featuredIds
    .map((id) => publishedWorks.find((w) => w.id === id))
    .filter((w): w is WorkWithRelations => Boolean(w));

  const availableWorks = publishedWorks.filter(
    (w) => !featuredIds.includes(w.id)
  );

  function move(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= featuredIds.length) return;
    const next = [...featuredIds];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    setFeaturedIds(next);
  }

  async function handleSave() {
    setSaving(true);
    const res = await updateFeaturedWorksAction(featuredIds);
    setSaving(false);

    if (!res.ok) {
      showToast(res.error ?? "Gagal menyimpan karya unggulan.", "error");
      return;
    }

    showToast("Daftar dan urutan Karya Unggulan berhasil disimpan.", "success");
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-bold text-ink">
            Karya Unggulan
          </h1>
          <p className="text-sm text-ink-soft mt-1">
            Pilih dan atur urutan karya terbit yang ditampilkan di rak unggulan
            halaman Beranda.
          </p>
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={handleSave}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-terracotta hover:bg-terracotta-dark text-white text-sm font-medium disabled:opacity-50 cursor-pointer"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? "Menyimpan..." : "Simpan Susunan"}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Daftar Unggulan */}
        <section className="rounded-2xl bg-paper border border-border-warm p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Star className="w-4 h-4 text-terracotta fill-current" />
            <h2 className="font-serif text-lg font-bold text-ink">
              Tampil di Beranda ({featuredWorks.length})
            </h2>
          </div>

          {featuredWorks.length === 0 ? (
            <p className="text-sm text-ink-muted py-6 text-center bg-cream/60 rounded-xl">
              Belum ada karya unggulan. Pilih dari daftar karya terbit di
              sebelah kanan.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {featuredWorks.map((work, index) => (
                <li
                  key={work.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border-warm bg-cream/60 p-3"
                >
                  <div className="min-w-0">
                    <span className="text-xs font-semibold text-terracotta">
                      Urutan #{index + 1}
                    </span>
                    <p className="font-serif font-bold text-ink truncate">
                      {work.title}
                    </p>
                    <p className="text-xs text-ink-muted">
                      {work.category?.name ?? "-"}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={index === 0}
                      onClick={() => move(index, -1)}
                      aria-label="Naikkan urutan"
                      className="p-1.5 rounded-lg border border-border-strong bg-paper hover:bg-sand disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={index === featuredWorks.length - 1}
                      onClick={() => move(index, 1)}
                      aria-label="Turunkan urutan"
                      className="p-1.5 rounded-lg border border-border-strong bg-paper hover:bg-sand disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setFeaturedIds((prev) =>
                          prev.filter((id) => id !== work.id)
                        )
                      }
                      aria-label="Keluarkan dari unggulan"
                      className="p-1.5 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Karya Terbit Lainnya */}
        <section className="rounded-2xl bg-paper border border-border-warm p-5 space-y-3">
          <h2 className="font-serif text-lg font-bold text-ink">
            Karya Terbit Tersedia ({availableWorks.length})
          </h2>

          {availableWorks.length === 0 ? (
            <p className="text-sm text-ink-muted py-6 text-center bg-cream/60 rounded-xl">
              Semua karya terbit sudah masuk ke daftar unggulan.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {availableWorks.map((work) => (
                <li
                  key={work.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border-warm bg-cream/40 p-3"
                >
                  <div className="min-w-0">
                    <p className="font-serif font-bold text-ink truncate">
                      {work.title}
                    </p>
                    <p className="text-xs text-ink-muted">
                      {work.category?.name ?? "-"}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setFeaturedIds((prev) => [...prev, work.id])
                    }
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-border-strong bg-paper hover:bg-sand text-xs font-medium text-ink shrink-0 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Jadikan Unggulan</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
