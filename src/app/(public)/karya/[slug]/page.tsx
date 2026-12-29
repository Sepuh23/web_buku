import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import {
  getPublicSiteSettings,
  getPublicWorkBySlug,
} from "@/lib/queries/public-queries";
import { StartReadingButton } from "@/components/public/StartReadingButton";
import {
  DetailBookCoverStage,
  DetailBookTitle,
} from "@/components/public/DetailBookStage";
import { estimateReadingMinutes, formatIndonesianDate } from "@/lib/slug";
import { formatTwoDigit, getGenreColor } from "@/lib/genre-palette";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const result = await getPublicWorkBySlug(slug);
  if (!result) return { title: "Karya Tidak Ditemukan" };
  return {
    title: result.work.title,
    description: result.work.synopsis || undefined,
  };
}

export default async function WorkDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [settings, result] = await Promise.all([
    getPublicSiteSettings(),
    getPublicWorkBySlug(slug),
  ]);

  if (!result) {
    notFound();
  }

  const { work, chapters } = result;
  const isChapterBased =
    Boolean(work.category?.supports_chapters) || chapters.length > 0;
  const firstChapter = chapters[0] ?? null;
  const hasReadableContent = isChapterBased
    ? chapters.length > 0
    : work.content_html.trim().length > 0;

  const readingMinutes = !isChapterBased
    ? estimateReadingMinutes(work.content_html)
    : null;
  const genreColor = getGenreColor(work.category?.slug);

  return (
    <main className="site-container py-10 sm:py-14 space-y-12">
      <Link
        href="/katalog"
        className="ink-underline inline-flex items-center gap-2 editorial-meta text-ink-soft hover:text-terracotta transition-colors"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Kembali ke Katalog</span>
      </Link>

      {/* Spread Detail Karya dengan layoutId morphing dari Katalog */}
      <section className="grid grid-cols-1 md:grid-cols-12 gap-10 items-start pb-12 border-b border-border-warm">
        <div className="md:col-span-4 max-w-[260px] mx-auto md:mx-0 w-full">
          <DetailBookCoverStage
            slug={work.slug}
            title={work.title}
            authorName={settings.author_name}
            categoryName={work.category?.name ?? "Karya"}
            categorySlug={work.category?.slug ?? "cerpen"}
            coverUrl={work.cover_url}
            isSample={work.is_sample}
          />
        </div>

        <div className="md:col-span-8 space-y-6">
          <div className="flex flex-wrap items-center gap-3 editorial-meta text-[11px]">
            {work.category && (
              <Link
                href={`/katalog?kategori=${work.category.slug}`}
                style={{ color: genreColor }}
                className="ink-underline"
              >
                {work.category.name}
              </Link>
            )}
            <span aria-hidden="true" className="text-border-strong">
              ·
            </span>
            <span className="text-ink-muted">
              {work.story_status === "ongoing" ? "Bersambung" : "Tamat"}
            </span>
            <span aria-hidden="true" className="text-border-strong">
              ·
            </span>
            <span className="text-ink-muted">
              Terbit {formatIndonesianDate(work.published_at ?? work.created_at)}
            </span>
            {isChapterBased ? (
              <>
                <span aria-hidden="true" className="text-border-strong">
                  ·
                </span>
                <span className="text-ink-muted">
                  {formatTwoDigit(chapters.length)} bab
                </span>
              </>
            ) : (
              readingMinutes && (
                <>
                  <span aria-hidden="true" className="text-border-strong">
                    ·
                  </span>
                  <span className="text-ink-muted">
                    {readingMinutes} menit baca
                  </span>
                </>
              )
            )}
          </div>

          <div className="space-y-1.5">
            <DetailBookTitle slug={work.slug} title={work.title} />
            <p className="font-serif italic text-lg text-ink-soft">
              oleh {settings.author_name}
            </p>
          </div>

          <div className="space-y-2 pt-2 border-t border-border-warm">
            <h2 className="editorial-meta text-ink-muted">Sinopsis</h2>
            <p className="text-sm sm:text-base text-ink-soft leading-[1.85] max-w-[56ch] whitespace-pre-line">
              {work.synopsis ||
                "Belum ada sinopsis yang ditambahkan untuk karya ini."}
            </p>
          </div>

          {(work.genres.length > 0 || work.tags.length > 0) && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {work.genres.map((genre) => (
                <Link
                  key={genre.id}
                  href={`/katalog?genre=${genre.slug}`}
                  className="px-2.5 py-1 rounded-[2px] border border-border-warm bg-paper hover:border-terracotta text-xs text-ink-soft hover:text-ink transition-colors"
                >
                  {genre.name}
                </Link>
              ))}
              {work.tags.map((tag) => (
                <Link
                  key={tag.id}
                  href={`/katalog?tag=${tag.slug}`}
                  className="font-mono text-[11px] text-ink-muted hover:text-terracotta px-1.5 py-0.5 transition-colors"
                >
                  #{tag.name}
                </Link>
              ))}
            </div>
          )}

          <div className="pt-2">
            <StartReadingButton
              workSlug={work.slug}
              firstChapterSlug={firstChapter?.slug ?? null}
              availableChapterSlugs={chapters.map((c) => c.slug)}
              hasReadableContent={hasReadableContent}
            />
          </div>
        </div>
      </section>

      {/* Daftar Bab bergaya Indeks Buku */}
      {isChapterBased && (
        <section className="space-y-4">
          <div className="flex items-baseline justify-between border-b border-border-warm pb-3">
            <h2 className="font-serif text-2xl font-semibold text-ink">
              Daftar <span className="italic font-normal">Bab</span>
            </h2>
            <span className="editorial-meta text-ink-muted">
              {formatTwoDigit(chapters.length)} bab terbit
            </span>
          </div>

          {chapters.length === 0 ? (
            <p className="font-serif italic text-sm text-ink-soft py-4">
              Bab pembuka sedang disiapkan untuk segera terbit.
            </p>
          ) : (
            <ol className="divide-y divide-border-warm border-b border-border-warm">
              {chapters.map((chapter) => (
                <li key={chapter.id}>
                  <Link
                    href={`/baca/${work.slug}/${chapter.slug}`}
                    className="group py-4 px-2 -mx-2 hover:bg-band/70 flex items-baseline justify-between gap-4 transition-colors"
                  >
                    <div className="flex items-baseline gap-4 min-w-0">
                      <span className="editorial-meta text-ink-muted shrink-0">
                        {formatTwoDigit(chapter.chapter_order)}
                      </span>
                      <span className="font-serif text-lg sm:text-xl font-medium text-ink group-hover:text-terracotta group-hover:translate-x-1 transition-all truncate">
                        {chapter.title}
                      </span>
                    </div>
                    <ArrowRight className="w-4 h-4 text-ink-muted group-hover:text-terracotta group-hover:translate-x-1 transition-transform shrink-0" />
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </section>
      )}
    </main>
  );
}
