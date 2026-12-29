import { notFound, redirect } from "next/navigation";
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
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const result = await getPublicWorkBySlug(slug);
  if (!result) return { title: "Karya Tidak Ditemukan" };
  return {
    title: `Baca: ${result.work.title}`,
  };
}

export default async function ReadWorkPage({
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

  // Jika karya memiliki bab terbit, arahkan langsung ke bab pertama
  if (chapters.length > 0) {
    redirect(`/baca/${work.slug}/${chapters[0].slug}`);
  }

  const sanitizedHtml = sanitizeRichHtml(work.content_html);

  return (
    <BookReader
      work={work}
      authorName={settings.author_name}
      chapters={[]}
      currentChapter={null}
      sanitizedHtml={sanitizedHtml}
    />
  );
}
