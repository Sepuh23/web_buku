"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import { Loader2 } from "lucide-react";
import { getInstagramEmbedUrl } from "@/lib/instagram-url";
import type { ContentType, FeedPost } from "@/types/database";
import {
  plainTextToParagraphHtml,
  readSavedWorkIds,
  subscribeSavedWorks,
  toggleSavedWorkId,
  type ReaderChapterItem,
  type ReaderWorkPayload,
} from "@/components/readers/reader-types";

function ReaderLoadingFallback() {
  return (
    <div
      style={{ backgroundColor: "var(--ro-reading-bg)" }}
      className="w-full max-w-[680px] mx-auto rounded-[10px] border border-[var(--border-hairline)] p-12 flex flex-col items-center justify-center gap-3 text-ink-soft shadow-xl"
    >
      <Loader2 className="w-5 h-5 animate-spin text-terracotta" />
      <p className="text-sm font-sans">Memuat ruang baca...</p>
    </div>
  );
}

// Dynamic code-splitting per reading engine: hanya memuat reader yang benar-benar dibuka
const QuoteReader = dynamic(
  () => import("@/components/readers/QuoteReader").then((m) => m.QuoteReader),
  { ssr: false, loading: () => <ReaderLoadingFallback /> }
);

const ShortStoryReader = dynamic(
  () =>
    import("@/components/readers/ShortStoryReader").then(
      (m) => m.ShortStoryReader
    ),
  { ssr: false, loading: () => <ReaderLoadingFallback /> }
);

const NovelReader = dynamic(
  () => import("@/components/readers/NovelReader").then((m) => m.NovelReader),
  { ssr: false, loading: () => <ReaderLoadingFallback /> }
);

const PoetryReader = dynamic(
  () => import("@/components/readers/PoetryReader").then((m) => m.PoetryReader),
  { ssr: false, loading: () => <ReaderLoadingFallback /> }
);

export interface ContentReaderDispatcherProps {
  variant: "overlay" | "page";
  /**
   * Tipe pengalaman baca eksplisit dari database:
   * - "quote"       → QuoteReader (Single Quote Viewer)
   * - "short_story" → ShortStoryReader (Short Story Reader)
   * - "novel"       → NovelReader (Multi-Chapter Book Reader)
   * - "poetry"      → PoetryReader (Poetry Reader)
   */
  contentType: ContentType;
  authorName: string;
  /** Data karya penuh (tersedia langsung di rute /baca/[slug] atau hasil fetch) */
  work?: ReaderWorkPayload | null;
  /** Data postingan Feed IG (ketika dibuka dari Feed Suka Cerita) */
  post?: FeedPost | null;
  initialChapterSlug?: string | null;
  isFavorite?: boolean;
  onToggleFavorite?: () => void;
  onClose?: () => void;
}

interface ApiWorkResponse {
  ok?: boolean;
  work?: {
    id: string;
    slug: string;
    title: string;
    synopsis: string;
    categoryName: string;
    categorySlug: string;
    contentType: ContentType;
    storyStatus: "ongoing" | "completed";
    isPoetryFormat: boolean;
    isSample: boolean;
    coverUrl: string | null;
    publishedAt: string | null;
    contentHtml: string;
  };
  chapters?: ReaderChapterItem[];
  relatedWorks?: ReaderWorkPayload["relatedWorks"];
  nextPoem?: ReaderWorkPayload["nextPoem"];
}

function buildChaptersFromPost(post: FeedPost): ReaderChapterItem[] {
  if (post.slides.length > 0) {
    return post.slides.map((slide, idx) => {
      const textParts: string[] = [];
      if (slide.quoteText?.trim()) {
        textParts.push(slide.quoteText.trim());
      }
      if (idx === 0 && post.caption.trim()) {
        const cleanedCaption = post.caption
          .replace(/#[\w\u00C0-\u024F]+/g, "")
          .trim();
        if (cleanedCaption && cleanedCaption !== slide.quoteText?.trim()) {
          textParts.push(cleanedCaption);
        }
      }
      return {
        id: `${post.id}-slide-${idx + 1}`,
        slug: `lembar-${idx + 1}`,
        title:
          slide.sublabel?.trim() ||
          `Lembar ${String(idx + 1).padStart(2, "0")}`,
        partTitle: post.isExample ? "Cuplikan Contoh" : "",
        chapterOrder: idx + 1,
        contentHtml: plainTextToParagraphHtml(textParts.join("\n\n")),
      };
    });
  }

  return [
    {
      id: `${post.id}-slide-1`,
      slug: "lembar-1",
      title: post.linkedWorkTitle || "Cuplikan",
      partTitle: post.isExample ? "Cuplikan Contoh" : "",
      chapterOrder: 1,
      contentHtml: plainTextToParagraphHtml(post.caption),
    },
  ];
}

function buildStoryHtmlFromPost(post: FeedPost): string {
  const blocks: string[] = [];
  for (const slide of post.slides) {
    if (slide.quoteText?.trim()) {
      blocks.push(slide.quoteText.trim());
    }
  }
  const cleanedCaption = post.caption
    .replace(/#[\w\u00C0-\u024F]+/g, "")
    .trim();
  if (cleanedCaption && !blocks.includes(cleanedCaption)) {
    blocks.push(cleanedCaption);
  }
  return plainTextToParagraphHtml(blocks.join("\n\n"));
}

/**
 * Dispatcher resmi "ONE LIBRARY, FOUR READING EXPERIENCES".
 * Memilih komponen pembaca yang benar-benar berbeda berdasarkan `contentType`
 * eksplisit dari database — tidak pernah menyeragamkan semua karya ke satu viewer.
 */
export function ContentReaderDispatcher({
  variant,
  contentType,
  authorName,
  work = null,
  post = null,
  initialChapterSlug = null,
  isFavorite,
  onToggleFavorite,
  onClose,
}: ContentReaderDispatcherProps) {
  const [activeSlugOverride, setActiveSlugOverride] = useState<string | null>(
    null
  );
  const [fetchedWork, setFetchedWork] = useState<ReaderWorkPayload | null>(null);
  const [failedSlug, setFailedSlug] = useState<string | null>(null);

  const savedWorkIds = useSyncExternalStore(
    subscribeSavedWorks,
    () => readSavedWorkIds().join(","),
    () => ""
  );

  // Slug karya yang perlu dimuat via API ketika dibuka dari overlay Feed IG
  const slugToFetch = useMemo(() => {
    if (activeSlugOverride) return activeSlugOverride;
    if (work) return null;
    if (post?.linkedWorkSlug && contentType !== "quote") {
      return post.linkedWorkSlug;
    }
    return null;
  }, [activeSlugOverride, work, post, contentType]);

  useEffect(() => {
    if (!slugToFetch) return;
    let cancelled = false;
    const controller = new AbortController();

    async function loadWork(targetSlug: string) {
      try {
        const res = await fetch(
          `/api/karya/${encodeURIComponent(targetSlug)}`,
          { signal: controller.signal }
        );
        if (!res.ok) {
          if (!cancelled) setFailedSlug(targetSlug);
          return;
        }
        const data = (await res.json()) as ApiWorkResponse;
        if (!cancelled && data.ok && data.work) {
          setFetchedWork({
            ...data.work,
            chapters: data.chapters ?? [],
            relatedWorks: data.relatedWorks ?? [],
            nextPoem: data.nextPoem ?? null,
          });
        } else if (!cancelled) {
          setFailedSlug(targetSlug);
        }
      } catch {
        if (!cancelled) setFailedSlug(targetSlug);
      }
    }

    void loadWork(slugToFetch);

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [slugToFetch]);

  const effectiveWork: ReaderWorkPayload | null =
    activeSlugOverride && fetchedWork?.slug === activeSlugOverride
      ? fetchedWork
      : work ??
        (fetchedWork && fetchedWork.slug === post?.linkedWorkSlug
          ? fetchedWork
          : null);

  const resolvedType: ContentType =
    effectiveWork?.contentType ?? contentType;

  const isLoading = Boolean(
    slugToFetch && !effectiveWork && failedSlug !== slugToFetch
  );

  const saveId = effectiveWork?.id ?? post?.id ?? "item";
  const computedSaved =
    typeof isFavorite === "boolean"
      ? isFavorite
      : savedWorkIds.split(",").filter(Boolean).includes(saveId);

  function handleToggleSave() {
    if (onToggleFavorite) {
      onToggleFavorite();
    } else {
      toggleSavedWorkId(saveId);
    }
  }

  if (isLoading) {
    return (
      <div
        style={{ backgroundColor: "var(--ro-reading-bg)" }}
        className="w-full max-w-[680px] mx-auto rounded-[10px] border border-[var(--border-hairline)] p-12 flex flex-col items-center justify-center gap-3 text-ink-soft shadow-xl"
      >
        <Loader2 className="w-5 h-5 animate-spin text-terracotta" />
        <p className="text-sm font-sans">Menyiapkan ruang baca...</p>
      </div>
    );
  }

  // STRICT DISPATCH BERDASARKAN contentType EKSPLISIT
  switch (resolvedType) {
    case "quote": {
      const quoteText =
        effectiveWork?.contentHtml
          ? effectiveWork.contentHtml.replace(/<[^>]+>/g, " ").trim()
          : post?.slides[0]?.quoteText?.trim() ||
            post?.caption?.replace(/#[\w\u00C0-\u024F]+/g, "").trim() ||
            "";
      const categoryLabel =
        effectiveWork?.categoryName ||
        post?.slides[0]?.sublabel ||
        post?.highlightGroup ||
        "KUTIPAN";
      const isLightCard =
        post?.accent === "ochre" && post?.highlightGroup === "Catatan";

      const officialEmbedUrl = getInstagramEmbedUrl(
        post?.instagramType,
        post?.instagramShortcode
      );

      return (
        <QuoteReader
          variant={variant}
          id={saveId}
          quoteText={quoteText}
          slides={post?.slides}
          caption={post?.caption || effectiveWork?.synopsis}
          categoryLabel={categoryLabel}
          authorName={authorName}
          publishedAt={
            effectiveWork?.publishedAt ?? post?.publishedAt ?? null
          }
          accent={post?.accent ?? "terracotta"}
          isLightCard={isLightCard}
          isExample={effectiveWork?.isSample ?? post?.isExample ?? false}
          permalink={post?.permalink}
          officialEmbedUrl={officialEmbedUrl}
          linkedWorkSlug={effectiveWork?.slug ?? post?.linkedWorkSlug}
          linkedWorkTitle={effectiveWork?.title ?? post?.linkedWorkTitle}
          isSaved={computedSaved}
          onToggleSave={handleToggleSave}
          onClose={onClose}
        />
      );
    }

    case "poetry": {
      const poemHtml = effectiveWork
        ? effectiveWork.contentHtml
        : post?.slides[0]?.quoteText?.trim() || post?.caption || "";
      const poemTitle =
        effectiveWork?.title ||
        post?.linkedWorkTitle ||
        post?.slides[0]?.sublabel ||
        "Puisi";

      return (
        <PoetryReader
          variant={variant}
          id={saveId}
          title={poemTitle}
          authorName={authorName}
          publishedAt={
            effectiveWork?.publishedAt ?? post?.publishedAt ?? null
          }
          poemContent={poemHtml}
          isHtml={Boolean(effectiveWork)}
          isExample={effectiveWork?.isSample ?? post?.isExample ?? false}
          nextPoem={effectiveWork?.nextPoem ?? null}
          isSaved={computedSaved}
          onToggleSave={handleToggleSave}
          onClose={onClose}
          onNavigateNextPoem={
            variant === "overlay"
              ? (nextSlug) => setActiveSlugOverride(nextSlug)
              : undefined
          }
        />
      );
    }

    case "novel": {
      const novelChapters: ReaderChapterItem[] = effectiveWork
        ? effectiveWork.chapters.length > 0
          ? effectiveWork.chapters
          : effectiveWork.contentHtml
            ? [
                {
                  id: `${effectiveWork.id}-full`,
                  slug: "bagian-pembuka",
                  title: effectiveWork.title,
                  partTitle: "",
                  chapterOrder: 1,
                  contentHtml: effectiveWork.contentHtml,
                },
              ]
            : []
        : post
          ? buildChaptersFromPost(post)
          : [];

      const novelTitle =
        effectiveWork?.title ||
        post?.linkedWorkTitle ||
        "Cuplikan Novel";
      const novelSynopsis =
        effectiveWork?.synopsis ||
        post?.caption.replace(/#[\w\u00C0-\u024F]+/g, "").trim() ||
        "";

      return (
        <NovelReader
          variant={variant}
          workId={effectiveWork?.id ?? post?.id ?? "novel"}
          workSlug={effectiveWork?.slug ?? post?.linkedWorkSlug ?? ""}
          title={novelTitle}
          authorName={authorName}
          synopsis={novelSynopsis}
          coverUrl={effectiveWork?.coverUrl ?? post?.coverImageUrl ?? null}
          storyStatus={effectiveWork?.storyStatus ?? "ongoing"}
          chapters={novelChapters}
          initialChapterSlug={initialChapterSlug}
          isExample={effectiveWork?.isSample ?? post?.isExample ?? false}
          onClose={onClose}
        />
      );
    }

    case "short_story":
    default: {
      const storyHtml = effectiveWork
        ? effectiveWork.chapters.length > 0
          ? effectiveWork.chapters
              .map(
                (ch) =>
                  `${ch.title ? `<h2>${ch.title}</h2>` : ""}${ch.contentHtml}`
              )
              .join("\n")
          : effectiveWork.contentHtml
        : post
          ? buildStoryHtmlFromPost(post)
          : "";

      const storyTitle =
        effectiveWork?.title ||
        post?.linkedWorkTitle ||
        post?.slides[0]?.sublabel ||
        "Cerpen";

      return (
        <ShortStoryReader
          variant={variant}
          id={effectiveWork?.id ?? post?.id ?? "cerpen"}
          slug={effectiveWork?.slug ?? post?.linkedWorkSlug ?? ""}
          title={storyTitle}
          authorName={authorName}
          publishedAt={
            effectiveWork?.publishedAt ?? post?.publishedAt ?? null
          }
          categoryLabel={effectiveWork?.categoryName || "CERPEN"}
          sanitizedHtml={storyHtml}
          isExample={effectiveWork?.isSample ?? post?.isExample ?? false}
          relatedWorks={effectiveWork?.relatedWorks ?? []}
          onClose={onClose}
        />
      );
    }
  }
}
