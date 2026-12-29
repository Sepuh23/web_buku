import { getAdminSiteSettings } from "@/lib/queries/admin-queries";
import { SettingsForm } from "@/components/admin/SettingsForm";

export const metadata = {
  title: "Pengaturan Situs",
};

export default async function AdminSettingsPage() {
  const settings = await getAdminSiteSettings();
  return <SettingsForm initial={settings} />;
}
