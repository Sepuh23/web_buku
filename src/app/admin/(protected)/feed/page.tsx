import { redirect } from "next/navigation";

export default function LegacyAdminFeedRedirectPage() {
  redirect("/admin/feeds");
}
