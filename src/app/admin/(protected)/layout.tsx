import { requireAdminPage } from "@/lib/supabase/admin-auth";
import { getAdminDashboardStats } from "@/lib/queries/admin-queries";
import { AdminShell } from "@/components/admin/AdminShell";

export const dynamic = "force-dynamic";

export default async function ProtectedAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const admin = await requireAdminPage();
  const stats = await getAdminDashboardStats();

  return (
    <AdminShell adminEmail={admin.email} unreadCount={stats.unreadMessages}>
      {children}
    </AdminShell>
  );
}
