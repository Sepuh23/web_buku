import { getAdminWorks } from "@/lib/queries/admin-queries";
import { FeaturedManager } from "@/components/admin/FeaturedManager";

export const metadata = {
  title: "Karya Unggulan",
};

export default async function AdminFeaturedPage() {
  const works = await getAdminWorks();
  return <FeaturedManager works={works} />;
}
