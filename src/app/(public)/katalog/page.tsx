import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import {
  DEFAULT_CATALOG_PAGE_SIZE,
  getPublicCatalogPage,
  getPublicSiteSettings,
  getPublicTaxonomies,
} from "@/lib/queries/public-queries";
import { CatalogFilterBar } from "@/components/public/CatalogFilterBar";
import { BookCard } from "@/components/public/BookCard";
import { ComingSoonBookCover } from "@/components/public/ComingSoonBookCover";
import { TiltBookWrapper } from "@/components/public/TiltBookWrapper";
import {
  isKnownCoverVariant,
  resolveCoverVariant,
  type CoverVariant,
} from "@/lib/cover-utils";
import { formatTwoDigit } from "@/lib/genre-palette";

export const metadata = {
  title: "Katalog Karya",
};

export const dynamic = "force-dynamic";

const ALL_VARIANTS: Array<{ variant: CoverVariant; label: string }> = [
  { variant: "cerpen", label: "Cerpen" },
  { variant: "novel", label: "Novel" },
  { variant: "puisi", label: "Puisi" },
  { variant: "buku", label: "Buku" },
];

export default async function CatalogPage({
  searchParams,
}: {
  searchParams: Promise<{
    kategori?: string;
    genre?: string;
    tag?: string;
    cari?: string;
    urut?: string;
    hal?: string;
  }>;
}) {
  const sp = await searchParams;
  const parsedPage = Number.parseInt(sp.hal ?? "1", 10);
  const requestedPage =
    Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;

  const current = {
    kategori: sp.kategori ?? "",
    genre: sp.genre ?? "",
    tag: sp.tag ?? "",
    cari: sp.cari ?? "",
    urut: sp.urut ?? "terbaru",
  };

  const [settings, taxonomies, catalogPage] = await Promise.all([
    getPublicSiteSettings(),
    getPublicTaxonomies(),
    getPublicCatalogPage({
      ...current,
      page: requestedPage,
      pageSize: DEFAULT_CATALOG_PAGE_SIZE,
    }),
  ]);

  const { works, totalCount, page, totalPages } = catalogPage;

  function buildPageHref(nextPage: number): string {
    const qs = new URLSearchParams();
    if (current.kategori) qs.set("kategori", current.kategori);
    if (current.genre) qs.set("genre", current.genre);
    if (current.tag) qs.set("tag", current.tag);
    if (current.cari) qs.set("cari", current.cari);
    if (current.urut && current.urut !== "terbaru") qs.set("urut", current.urut);
    if (nextPage > 1) qs.set("hal", String(nextPage));
    const q = qs.toString();
    return q ? `/katalog?${q}` : "/katalog";
  }

  const isSingleCategoryEmpty = Boolean(
    current.kategori &&
      !current.cari &&
      !current.genre &&
      !current.tag &&
      isKnownCoverVariant(current.kategori)
  );

  return (
    <main className="site-container py-10 sm:py-16 space-y-8">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-border-warm">
        <div className="max-w-2xl space-y-2.5">
          <p className="editorial-meta text-terracotta">Arsip &amp; Indeks</p>
          <h1 className="font-serif text-4xl sm:text-5xl font-semibold text-ink tracking-[-0.015em]">
            Katalog <span className="italic font-normal">Karya</span>
          </h1>
          <p className="text-sm sm:text-base text-ink-soft leading-relaxed max-w-[54ch]">
            Telusuri seluruh cerpen, novel, puisi, dan buku yang telah terbit
            berdasarkan kategori, genre, tag, atau kata kunci pilihan Anda.
          </p>
        </div>
        <Link
          href="/#feed-suka-cerita"
          className="ink-underline self-start sm:self-auto editorial-meta text-ink-soft hover:text-terracotta transition-colors py-1"
        >
          Lihat Feed IG →
        </Link>
      </header>

      <CatalogFilterBar
        categories={taxonomies.categories}
        genres={taxonomies.genres}
        tags={taxonomies.tags}
        current={current}
      />

      <div className="flex items-center justify-between border-b border-border-warm pb-3">
        <p className="editorial-meta text-ink-muted">
          Menampilkan{" "}
          <span className="text-ink">{formatTwoDigit(works.length)}</span> dari{" "}
          <span className="text-ink">{formatTwoDigit(totalCount)}</span> karya
        </p>
        {totalPages > 1 && (
          <p className="editorial-meta text-ink-muted">
            Hal. {formatTwoDigit(page)} / {formatTwoDigit(totalPages)}
          </p>
        )}
      </div>

      {works.length === 0 ? (
        isSingleCategoryEmpty ? (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 md:items-center py-4">
            <div className="md:col-span-4 max-w-[210px] mx-auto md:mx-0 w-full">
              <TiltBookWrapper>
                <ComingSoonBookCover
                  variant={resolveCoverVariant(current.kategori)}
                  size="md"
                  authorName={settings.author_name}
                />
              </TiltBookWrapper>
            </div>

            <div className="md:col-span-8 space-y-4 text-center md:text-left">
              <p className="editorial-meta text-terracotta">
                Rak {current.kategori} · Segera Terbit
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-ink leading-tight">
                Edisi perdana sedang{" "}
                <span className="italic font-normal">disiapkan.</span>
              </h2>
              <p className="text-sm sm:text-base text-ink-soft max-w-[50ch] leading-relaxed mx-auto md:mx-0">
                Naskah untuk kategori ini masih dalam tahap penyuntingan akhir
                sebelum diletakkan di rak ruang baca.
              </p>
              <div className="pt-1 flex flex-wrap justify-center md:justify-start gap-6">
                <Link
                  href="/katalog"
                  className="ink-underline inline-flex py-1.5 font-serif italic text-base text-terracotta"
                >
                  Lihat semua rak katalog
                </Link>
                <Link
                  href="/kontak"
                  className="ink-underline inline-flex py-1.5 font-serif italic text-base text-ink-soft hover:text-ink"
                >
                  Kirim pesan ke penulis
                </Link>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-8 py-2">
            <div className="space-y-2 max-w-xl">
              <p className="editorial-meta text-ink-muted">Arsip Katalog</p>
              <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-ink">
                Belum ada terbitan yang cocok dengan pilihan Anda.
              </h2>
              <p className="text-sm text-ink-soft leading-relaxed">
                Ubah kata kunci pencarian atau jelajahi edisi mendatang pada
                masing-masing rak di bawah ini.
              </p>
              <div className="pt-1">
                <Link
                  href="/katalog"
                  className="ink-underline inline-flex py-1.5 font-serif italic text-base text-terracotta"
                >
                  Atur ulang filter katalog
                </Link>
              </div>
            </div>

            <div className="flex gap-4 overflow-x-auto snap-x snap-mandatory -mx-5 px-5 pb-4 scrollbar-none md:mx-0 md:px-0 md:pb-0 md:grid md:grid-cols-4 md:gap-6 md:overflow-visible">
              {ALL_VARIANTS.map((item) => (
                <div
                  key={item.variant}
                  className="w-[56vw] max-w-[200px] shrink-0 snap-center md:w-auto md:max-w-none"
                >
                  <TiltBookWrapper>
                    <Link
                      href={`/katalog?kategori=${item.variant}`}
                      className="group block active:scale-[0.98] transition-transform"
                    >
                      <ComingSoonBookCover
                        variant={item.variant}
                        size="md"
                        authorName={settings.author_name}
                      />
                    </Link>
                  </TiltBookWrapper>
                </div>
              ))}
            </div>
          </div>
        )
      ) : (
        <div className="space-y-10">
          <div className="grid grid-cols-2 md:grid-cols-3 gap-x-4 gap-y-8 sm:gap-x-6 lg:gap-x-8">
            {works.map((work) => (
              <BookCard
                key={work.id}
                work={work}
                authorName={settings.author_name}
              />
            ))}
          </div>

          {totalPages > 1 && (
            <nav
              aria-label="Navigasi halaman katalog"
              className="pt-6 border-t border-border-warm flex items-center justify-between gap-4"
            >
              {page > 1 ? (
                <Link
                  href={buildPageHref(page - 1)}
                  className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-[3px] border border-border-warm bg-paper hover:border-terracotta text-xs editorial-meta text-ink transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Sebelumnya</span>
                </Link>
              ) : (
                <span className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-[3px] border border-border-warm/50 text-xs editorial-meta text-ink-muted opacity-50 select-none">
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Sebelumnya</span>
                </span>
              )}

              <span className="editorial-meta text-ink-muted">
                Halaman {formatTwoDigit(page)} dari {formatTwoDigit(totalPages)}
              </span>

              {page < totalPages ? (
                <Link
                  href={buildPageHref(page + 1)}
                  className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-[3px] border border-border-warm bg-paper hover:border-terracotta text-xs editorial-meta text-ink transition-colors"
                >
                  <span>Berikutnya</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              ) : (
                <span className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-[3px] border border-border-warm/50 text-xs editorial-meta text-ink-muted opacity-50 select-none">
                  <span>Berikutnya</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              )}
            </nav>
          )}
        </div>
      )}
    </main>
  );
}
