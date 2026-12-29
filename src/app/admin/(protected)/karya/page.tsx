import {
  getAdminTaxonomies,
  getAdminWorks,
} from "@/lib/queries/admin-queries";
import { WorksListClient } from "@/components/admin/WorksListClient";

export const metadata = {
  title: "Kelola Karya",
};

export default async function AdminWorksPage() {
  const [works, { categories }] = await Promise.all([
    getAdminWorks(),
    getAdminTaxonomies(),
  ]);

  return <WorksListClient works={works} categories={categories} />;
}
