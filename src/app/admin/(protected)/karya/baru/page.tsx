import { getAdminTaxonomies } from "@/lib/queries/admin-queries";
import { WorkEditorForm } from "@/components/admin/WorkEditorForm";

export const metadata = {
  title: "Tambah Karya Baru",
};

export default async function NewWorkPage() {
  const { categories, genres, tags } = await getAdminTaxonomies();

  return (
    <WorkEditorForm categories={categories} genres={genres} tags={tags} />
  );
}
