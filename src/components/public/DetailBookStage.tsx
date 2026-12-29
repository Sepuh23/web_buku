"use client";

import { motion } from "framer-motion";
import { BookCoverArtifact } from "@/components/public/BookCoverArtifact";
import { TiltBookWrapper } from "@/components/public/TiltBookWrapper";

export function DetailBookCoverStage({
  slug,
  title,
  authorName,
  categoryName,
  categorySlug,
  coverUrl,
  isSample,
}: {
  slug: string;
  title: string;
  authorName: string;
  categoryName: string;
  categorySlug: string | null;
  coverUrl: string | null;
  isSample: boolean;
}) {
  return (
    <TiltBookWrapper>
      <BookCoverArtifact
        title={title}
        authorName={authorName}
        categoryName={categoryName}
        categorySlug={categorySlug}
        coverUrl={coverUrl}
        isSample={isSample}
        layoutId={`book-cover-${slug}`}
      />
    </TiltBookWrapper>
  );
}

export function DetailBookTitle({
  slug,
  title,
}: {
  slug: string;
  title: string;
}) {
  return (
    <motion.h1
      layoutId={`book-title-${slug}`}
      transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
      className="font-serif text-3xl sm:text-4xl lg:text-5xl font-semibold text-ink leading-[1.08] tracking-[-0.015em]"
    >
      {title}
    </motion.h1>
  );
}
