import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, BookOpen, Edit3, Eye, Layers } from "lucide-react";
import {
  getAdminChaptersByWorkId,
  getAdminWorkById,
} from "@/lib/queries/admin-queries";
import { sanitizeRichHtml } from "@/lib/sanitize";

export const metadata = {
  title: "Pratinjau Karya",
};

export default async function AdminPreviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ chapter?: string }>;
}) {
  const { id } = await params;
  const { chapter: chapterIdParam } = await searchParams;

  const [work, chapters] = await Promise.all([
    getAdminWorkById(id),
    getAdminChaptersByWorkId(id),
  ]);

  if (!work) {
    notFound();
  }

  const activeChapter =
    chapters.find((c) => c.id === chapterIdParam) ?? chapters[0] ?? null;

  const displayHtml = sanitizeRichHtml(
    activeChapter ? activeChapter.content_html : work.content_html
  );

  return (
    <div className="space-y-6">
      {/* Banner Pratinjau */}
      <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <Eye className="w-5 h-5 text-amber-800 shrink-0 mt-0.5" />
          <div className="text-sm text-amber-950">
            <p className="font-semibold">
              Mode Pratinjau Admin (Status Karya:{" "}
              {work.publication_status === "published" ? "Terbit" : "Draf"})
            </p>
            <p className="text-xs text-amber-900 mt-0.5">
              Halaman ini hanya terlihat oleh pemilik. Karya atau bab berstatus
              Draf tetap tidak dapat diakses publik.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Link
            href={`/admin/karya/${work.id}`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-400 bg-white text-amber-950 text-xs font-medium hover:bg-amber-100"
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>Edit Karya</span>
          </Link>
          {work.category?.supports_chapters && (
            <Link
              href={`/admin/karya/${work.id}/bab`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-400 bg-white text-amber-950 text-xs font-medium hover:bg-amber-100"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Kelola Bab</span>
            </Link>
          )}
          <Link
            href="/admin/karya"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-amber-950 text-xs font-medium hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Daftar Karya</span>
          </Link>
        </div>
      </div>

      {/* Ringkasan Sampul & Detail */}
      <section className="rounded-2xl bg-paper border border-border-warm p-6 sm:p-8 flex flex-col sm:flex-row gap-6">
        <div className="w-36 aspect-[2/3] rounded-xl bg-sand border border-border-warm overflow-hidden shrink-0 flex items-center justify-center">
          {work.cover_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={work.cover_url}
              alt={work.title}
              className="w-full h-full object-cover"
            />
          ) : (
            <BookOpen className="w-8 h-8 text-ink-muted" />
          )}
        </div>

        <div className="space-y-3 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            {work.category && (
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-sand text-ink-soft">
                {work.category.name}
              </span>
            )}
            <span className="text-xs px-2.5 py-0.5 rounded-full border border-border-strong text-ink-soft">
              {work.story_status === "ongoing" ? "Bersambung" : "Tamat"}
            </span>
            {work.is_sample && (
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-terracotta/15 text-terracotta font-medium">
                Contoh
              </span>
            )}
          </div>

          <h1 className="font-serif text-3xl font-bold text-ink">
            {work.title}
          </h1>

          {work.synopsis && (
            <p className="text-sm text-ink-soft leading-relaxed whitespace-pre-line">
              {work.synopsis}
            </p>
          )}
        </div>
      </section>

      {/* Pilih Bab jika multi-bab */}
      {chapters.length > 0 && (
        <section className="rounded-2xl bg-paper border border-border-warm p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted mb-2.5">
            Pilih Bab untuk Dipratinjau
          </p>
          <div className="flex flex-wrap gap-2">
            {chapters.map((chapter) => {
              const selected = activeChapter?.id === chapter.id;
              return (
                <Link
                  key={chapter.id}
                  href={`/admin/pratinjau/${work.id}?chapter=${chapter.id}`}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
                    selected
                      ? "bg-terracotta text-white border-terracotta"
                      : "bg-cream text-ink-soft border-border-warm hover:bg-sand"
                  }`}
                >
                  {chapter.chapter_order}. {chapter.title} (
                  {chapter.publication_status === "published"
                    ? "Terbit"
                    : "Draf"}
                  )
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Simulasi Halaman Baca */}
      <article className="rounded-2xl bg-paper border border-border-warm p-6 sm:p-10 max-w-3xl mx-auto">
        {activeChapter && (
          <header className="mb-6 pb-4 border-b border-border-warm">
            <p className="text-xs uppercase tracking-[0.18em] text-terracotta font-semibold mb-1">
              Pratinjau Bab {activeChapter.chapter_order} •{" "}
              {activeChapter.publication_status === "published"
                ? "Terbit"
                : "Draf"}
            </p>
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-ink">
              {activeChapter.title}
            </h2>
          </header>
        )}

        {displayHtml ? (
          <div
            className={
              work.is_poetry_format
                ? "poetry-prose text-lg text-ink"
                : "editorial-prose text-lg text-ink"
            }
            dangerouslySetInnerHTML={{ __html: displayHtml }}
          />
        ) : (
          <p className="text-sm text-ink-muted italic">
            Belum ada teks naskah untuk dipratinjau.
          </p>
        )}
      </article>
    </div>
  );
}
