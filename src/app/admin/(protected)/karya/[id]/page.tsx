import { notFound } from "next/navigation";
import {
  getAdminTaxonomies,
  getAdminWorkById,
} from "@/lib/queries/admin-queries";
import { WorkEditorForm } from "@/components/admin/WorkEditorForm";

export const metadata = {
  title: "Edit Karya",
};

export default async function EditWorkPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [work, { categories, genres, tags }] = await Promise.all([
    getAdminWorkById(id),
    getAdminTaxonomies(),
  ]);

  if (!work) {
    notFound();
  }

  return (
    <WorkEditorForm
      initialWork={work}
      categories={categories}
      genres={genres}
      tags={tags}
    />
  );
}
