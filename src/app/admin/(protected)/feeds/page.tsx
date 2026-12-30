import {
  getAdminFeedPosts,
  getAdminFeedStats,
  getAdminInstagramSettings,
  getAdminWorks,
} from "@/lib/queries/admin-queries";
import { getInstagramConnectionStatus } from "@/lib/instagram-server";
import { HybridFeedsManager } from "@/components/admin/HybridFeedsManager";

export const metadata = {
  title: "Feed Manager — Hybrid Instagram CMS",
};

export const dynamic = "force-dynamic";

export default async function AdminFeedsPage() {
  const [settings, posts, stats, works] = await Promise.all([
    getAdminInstagramSettings(),
    getAdminFeedPosts(),
    getAdminFeedStats(),
    getAdminWorks(),
  ]);

  const connection = getInstagramConnectionStatus();
  const workOptions = works.map((w) => ({
    id: w.id,
    title: w.title,
    publication_status: w.publication_status,
  }));

  return (
    <HybridFeedsManager
      initialSettings={settings}
      initialPosts={posts}
      initialStats={stats}
      workOptions={workOptions}
      connection={connection}
    />
  );
}
