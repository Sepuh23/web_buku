import { notFound } from "next/navigation";
import {
  getNextPublicPoem,
  getPublicSiteSettings,
  getPublicWorkBySlug,
  getRelatedPublicWorks,
} from "@/lib/queries/public-queries";
import { sanitizeRichHtml } from "@/lib/sanitize";
import { ContentReaderDispatcher } from "@/components/readers/ContentReaderDispatcher";
import type { ReaderWorkPayload } from "@/components/readers/reader-types";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string; chapterSlug: string }>;
}) {
  const { slug, chapterSlug } = await params;
  const result = await getPublicWorkBySlug(slug);
  if (!result) return { title: "Bab Tidak Ditemukan" };
  const chapter = result.chapters.find((c) => c.slug === chapterSlug);
  if (!chapter) return { title: "Bab Tidak Ditemukan" };
  return {
    title: `${chapter.title} — ${result.work.title}`,
  };
}

export default async function ReadChapterPage({
  params,
}: {
  params: Promise<{ slug: string; chapterSlug: string }>;
}) {
  const { slug, chapterSlug } = await params;
  const [settings, result] = await Promise.all([
    getPublicSiteSettings(),
    getPublicWorkBySlug(slug),
  ]);

  if (!result) {
    notFound();
  }

  const { work, chapters } = result;
  const currentChapter = chapters.find((c) => c.slug === chapterSlug);
  if (!currentChapter) {
    notFound();
  }

  const [relatedWorks, nextPoem] = await Promise.all([
    work.content_type === "short_story"
      ? getRelatedPublicWorks(work.id, 3)
      : Promise.resolve([]),
    work.content_type === "poetry"
      ? getNextPublicPoem(work.id)
      : Promise.resolve(null),
  ]);

  const payload: ReaderWorkPayload = {
    id: work.id,
    slug: work.slug,
    title: work.title,
    synopsis: work.synopsis,
    categoryName: work.category?.name ?? "Karya",
    categorySlug: work.category?.slug ?? "",
    contentType: work.content_type,
    storyStatus: work.story_status,
    isPoetryFormat: work.is_poetry_format,
    isSample: work.is_sample,
    coverUrl: work.cover_url,
    publishedAt: work.published_at ?? work.created_at,
    contentHtml: sanitizeRichHtml(work.content_html),
    chapters: chapters.map((ch) => ({
      id: ch.id,
      slug: ch.slug,
      title: ch.title,
      partTitle: ch.part_title ?? "",
      chapterOrder: ch.chapter_order,
      contentHtml: sanitizeRichHtml(ch.content_html),
    })),
    relatedWorks: relatedWorks.map((item) => ({
      id: item.id,
      slug: item.slug,
      title: item.title,
      categoryName: item.category?.name ?? "Karya",
      categorySlug: item.category?.slug ?? "",
      contentType: item.content_type,
      coverUrl: item.cover_url,
      synopsis: item.synopsis,
    })),
    nextPoem: nextPoem
      ? {
          slug: nextPoem.slug,
          title: nextPoem.title,
          publishedAt: null,
        }
      : null,
  };

  return (
    <ContentReaderDispatcher
      variant="page"
      contentType={work.content_type}
      work={payload}
      authorName={settings.author_name}
      initialChapterSlug={currentChapter.slug}
    />
  );
}
