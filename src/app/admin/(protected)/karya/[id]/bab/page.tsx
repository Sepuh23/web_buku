import { notFound } from "next/navigation";
import {
  getAdminChaptersByWorkId,
  getAdminWorkById,
} from "@/lib/queries/admin-queries";
import { ChapterManager } from "@/components/admin/ChapterManager";

export const metadata = {
  title: "Kelola Bab",
};

export default async function ManageChaptersPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [work, chapters] = await Promise.all([
    getAdminWorkById(id),
    getAdminChaptersByWorkId(id),
  ]);

  if (!work) {
    notFound();
  }

  return <ChapterManager work={work} initialChapters={chapters} />;
}
