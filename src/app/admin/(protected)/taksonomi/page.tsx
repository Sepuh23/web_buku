import { getAdminTaxonomies } from "@/lib/queries/admin-queries";
import { TaxonomyManager } from "@/components/admin/TaxonomyManager";

export const metadata = {
  title: "Kategori, Genre & Tag",
};

export default async function AdminTaxonomyPage() {
  const { categories, genres, tags } = await getAdminTaxonomies();

  return (
    <TaxonomyManager categories={categories} genres={genres} tags={tags} />
  );
}
