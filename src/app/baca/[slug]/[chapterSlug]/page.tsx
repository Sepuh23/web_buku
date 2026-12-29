import { notFound } from "next/navigation";
import {
  getPublicSiteSettings,
  getPublicWorkBySlug,
} from "@/lib/queries/public-queries";
import { sanitizeRichHtml } from "@/lib/sanitize";
import { BookReader } from "@/components/public/BookReader";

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

  const currentChapter = result.chapters.find((c) => c.slug === chapterSlug);
  if (!currentChapter) {
    notFound();
  }

  const sanitizedHtml = sanitizeRichHtml(currentChapter.content_html);

  return (
    <BookReader
      work={result.work}
      authorName={settings.author_name}
      chapters={result.chapters}
      currentChapter={currentChapter}
      sanitizedHtml={sanitizedHtml}
    />
  );
}
