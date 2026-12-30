import { NextResponse } from "next/server";
import {
  getNextPublicPoem,
  getPublicWorkBySlug,
  getRelatedPublicWorks,
} from "@/lib/queries/public-queries";
import { sanitizeRichHtml } from "@/lib/sanitize";

function countPlainWords(html: string): number {
  const plain = html
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!plain) return 0;
  return plain.split(" ").length;
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const normalizedSlug = slug?.trim();
  if (!normalizedSlug) {
    return NextResponse.json(
      { error: "Karya tidak ditemukan." },
      { status: 404 }
    );
  }

  const result = await getPublicWorkBySlug(normalizedSlug);
  if (!result) {
    return NextResponse.json(
      { error: "Karya tidak ditemukan atau belum terbit." },
      { status: 404 }
    );
  }

  const { work, chapters } = result;
  const [relatedWorks, nextPoem] = await Promise.all([
    getRelatedPublicWorks(work.id, 3),
    work.content_type === "poetry" || work.is_poetry_format
      ? getNextPublicPoem(work.id)
      : Promise.resolve(null),
  ]);

  const sanitizedContentHtml = sanitizeRichHtml(work.content_html);
  const sanitizedChapters = chapters.map((ch) => {
    const html = sanitizeRichHtml(ch.content_html);
    const words = countPlainWords(html);
    return {
      id: ch.id,
      partTitle: ch.part_title ?? "",
      title: ch.title,
      slug: ch.slug,
      chapterOrder: ch.chapter_order,
      publishedAt: ch.published_at ?? ch.created_at,
      contentHtml: html,
      wordCount: words,
      readingMinutes: Math.max(1, Math.round(words / 200)),
    };
  });

  const workWordCount = countPlainWords(sanitizedContentHtml);
  const totalWordCount =
    sanitizedChapters.length > 0
      ? sanitizedChapters.reduce((sum, c) => sum + c.wordCount, 0)
      : workWordCount;

  return NextResponse.json(
    {
      work: {
        id: work.id,
        title: work.title,
        slug: work.slug,
        synopsis: work.synopsis,
        coverUrl: work.cover_url,
        contentType: work.content_type,
        categoryName: work.category?.name ?? "Karya",
        categorySlug: work.category?.slug ?? "cerpen",
        supportsChapters: Boolean(work.category?.supports_chapters),
        isPoetryFormat: work.is_poetry_format,
        storyStatus: work.story_status,
        publishedAt: work.published_at ?? work.created_at,
        contentHtml: sanitizedContentHtml,
        wordCount: totalWordCount,
        readingMinutes: Math.max(1, Math.round(totalWordCount / 200)),
      },
      chapters: sanitizedChapters,
      relatedWorks: relatedWorks.map((rw) => ({
        id: rw.id,
        title: rw.title,
        slug: rw.slug,
        categoryName: rw.category?.name ?? "Karya",
        contentType: rw.content_type,
        readingMinutes: rw.reading_minutes ?? null,
      })),
      nextPoem,
    },
    {
      headers: {
        "Cache-Control": "public, max-age=30, stale-while-revalidate=120",
      },
    }
  );
}
