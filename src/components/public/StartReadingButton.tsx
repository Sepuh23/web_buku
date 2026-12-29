"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowRight, History } from "lucide-react";
import {
  getWorkProgressRawSnapshot,
  parseWorkProgress,
  subscribeWorkProgress,
} from "@/lib/reading-progress";

interface StartReadingButtonProps {
  workSlug: string;
  firstChapterSlug?: string | null;
  availableChapterSlugs: string[];
  hasReadableContent: boolean;
}

export function StartReadingButton({
  workSlug,
  firstChapterSlug,
  availableChapterSlugs,
  hasReadableContent,
}: StartReadingButtonProps) {
  const rawProgress = useSyncExternalStore(
    subscribeWorkProgress,
    () => getWorkProgressRawSnapshot(workSlug),
    () => null
  );

  const parsed = parseWorkProgress(rawProgress);
  const progress =
    parsed &&
    (!parsed.chapterSlug ||
      availableChapterSlugs.length === 0 ||
      availableChapterSlugs.includes(parsed.chapterSlug))
      ? parsed
      : null;

  if (!hasReadableContent) {
    return (
      <span className="inline-block editorial-meta text-ink-muted border border-border-warm px-4 py-2.5 rounded-[2px]">
        Bab Pertama Segera Hadir
      </span>
    );
  }

  const startHref = firstChapterSlug
    ? `/baca/${workSlug}/${firstChapterSlug}`
    : `/baca/${workSlug}`;

  const resumeHref = progress?.chapterSlug
    ? `/baca/${workSlug}/${progress.chapterSlug}`
    : `/baca/${workSlug}`;

  if (progress && progress.scrollPercent > 2) {
    return (
      <div className="flex flex-wrap items-center gap-5">
        <Link
          href={resumeHref}
          className="group inline-flex items-center gap-2.5 px-6 py-3 rounded-[3px] bg-ink hover:bg-terracotta text-cream text-xs sm:text-sm font-medium tracking-[0.03em] transition-colors"
        >
          <History className="w-4 h-4" />
          <span>
            Lanjutkan Membaca ({Math.round(progress.scrollPercent)}%)
          </span>
        </Link>
        <Link
          href={startHref}
          className="ink-underline font-serif italic text-base text-ink-soft hover:text-terracotta transition-colors"
        >
          Mulai dari awal
        </Link>
      </div>
    );
  }

  return (
    <Link
      href={startHref}
      className="group inline-flex items-center gap-2.5 px-6 py-3 rounded-[3px] bg-ink hover:bg-terracotta text-cream text-xs sm:text-sm font-medium tracking-[0.03em] transition-colors"
    >
      <span>Mulai Baca</span>
      <ArrowRight className="w-4 h-4 transition-transform duration-300 ease-out group-hover:translate-x-1" />
    </Link>
  );
}
