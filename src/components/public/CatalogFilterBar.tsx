"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { RotateCcw, Search, SlidersHorizontal } from "lucide-react";
import type { Category, Genre, Tag } from "@/types/database";
import { triggerMicroHaptic } from "@/lib/haptics";

interface CatalogFilterBarProps {
  categories: Category[];
  genres: Genre[];
  tags: Tag[];
  current: {
    kategori: string;
    genre: string;
    tag: string;
    cari: string;
    urut: string;
  };
}

export function CatalogFilterBar({
  categories,
  genres,
  tags,
  current,
}: CatalogFilterBarProps) {
  const router = useRouter();
  const [searchInput, setSearchInput] = useState(current.cari);
  const inputRef = useRef<HTMLInputElement | null>(null);

  function navigateWith(updates: Partial<CatalogFilterBarProps["current"]>) {
    const next = { ...current, ...updates };
    const params = new URLSearchParams();
    if (next.kategori) params.set("kategori", next.kategori);
    if (next.genre) params.set("genre", next.genre);
    if (next.tag) params.set("tag", next.tag);
    if (next.cari.trim()) params.set("cari", next.cari.trim());
    if (next.urut && next.urut !== "terbaru") params.set("urut", next.urut);

    const qs = params.toString();
    router.push(qs ? `/katalog?${qs}` : "/katalog");
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    inputRef.current?.blur();
    navigateWith({ cari: searchInput });
  }

  const hasActiveFilter = Boolean(
    current.kategori ||
      current.genre ||
      current.tag ||
      current.cari ||
      (current.urut && current.urut !== "terbaru")
  );

  return (
    <div className="space-y-4">
      {/* Bar Kategori 1 baris snap-x di mobile (tanpa wrapping bertumpuk!) */}
      <div className="flex flex-nowrap overflow-x-auto snap-x scrollbar-none -mx-5 px-5 sm:mx-0 sm:px-0 sm:flex-wrap items-center gap-x-6 gap-y-2 border-b border-border-warm pb-3">
        <button
          type="button"
          onClick={() => {
            triggerMicroHaptic(6);
            navigateWith({ kategori: "" });
          }}
          className={`snap-start whitespace-nowrap shrink-0 min-h-[38px] pb-1 text-xs sm:text-sm transition-colors cursor-pointer border-b-[1.5px] ${
            !current.kategori
              ? "border-terracotta text-ink font-medium"
              : "border-transparent text-ink-soft hover:text-ink"
          }`}
        >
          Semua Rak
        </button>

        {categories.map((cat) => {
          const active = current.kategori === cat.slug;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                triggerMicroHaptic(6);
                navigateWith({ kategori: active ? "" : cat.slug });
              }}
              className={`snap-start whitespace-nowrap shrink-0 min-h-[38px] pb-1 text-xs sm:text-sm transition-colors cursor-pointer border-b-[1.5px] ${
                active
                  ? "border-terracotta text-ink font-medium"
                  : "border-transparent text-ink-soft hover:text-ink"
              }`}
            >
              {cat.name}
            </button>
          );
        })}
      </div>

      {/* Pencarian, Genre, Tag, Urutkan — seluruh input 16px di mobile anti auto-zoom iOS */}
      <div className="print-surface rounded-[3px] p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <form onSubmit={handleSearchSubmit} className="md:col-span-5 flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                ref={inputRef}
                type="search"
                enterKeyHint="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Cari judul, sinopsis, atau topik..."
                className="w-full rounded-[2px] border border-border-warm bg-cream pl-9 pr-3 py-2 text-base sm:text-sm text-ink focus:outline-none focus:border-terracotta"
              />
            </div>
            <button
              type="submit"
              className="min-h-[44px] md:min-h-0 px-4 py-2 rounded-[2px] bg-ink hover:bg-terracotta active:scale-[0.97] text-cream text-xs font-medium tracking-wide transition-all cursor-pointer shrink-0"
            >
              Cari
            </button>
          </form>

          <div className="md:col-span-3">
            <select
              value={current.genre}
              onChange={(e) => navigateWith({ genre: e.target.value })}
              aria-label="Filter genre"
              className="w-full rounded-[2px] border border-border-warm bg-cream px-3 py-2 text-base sm:text-sm text-ink focus:outline-none focus:border-terracotta"
            >
              <option value="">Semua Genre</option>
              {genres.map((genre) => (
                <option key={genre.id} value={genre.slug}>
                  {genre.name}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={current.tag}
              onChange={(e) => navigateWith({ tag: e.target.value })}
              aria-label="Filter tag"
              className="w-full rounded-[2px] border border-border-warm bg-cream px-3 py-2 text-base sm:text-sm text-ink focus:outline-none focus:border-terracotta"
            >
              <option value="">Semua Tag</option>
              {tags.map((tag) => (
                <option key={tag.id} value={tag.slug}>
                  #{tag.name}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <div className="relative">
              <SlidersHorizontal className="w-3.5 h-3.5 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={current.urut || "terbaru"}
                onChange={(e) => navigateWith({ urut: e.target.value })}
                aria-label="Urutkan karya"
                className="w-full rounded-[2px] border border-border-warm bg-cream pl-8 pr-3 py-2 text-base sm:text-sm text-ink focus:outline-none focus:border-terracotta"
              >
                <option value="terbaru">Terbaru</option>
                <option value="terlama">Terlama</option>
                <option value="judul-asc">Judul A–Z</option>
                <option value="judul-desc">Judul Z–A</option>
              </select>
            </div>
          </div>
        </div>

        {hasActiveFilter && (
          <div className="flex justify-end pt-1">
            <button
              type="button"
              onClick={() => {
                setSearchInput("");
                router.push("/katalog");
              }}
              className="ink-underline inline-flex items-center gap-1.5 py-1 editorial-meta text-[10px] text-terracotta cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Atur Ulang Filter</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
