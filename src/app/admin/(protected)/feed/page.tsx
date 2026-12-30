import {
  getAdminFeedPosts,
  getAdminInstagramSettings,
  getAdminWorks,
} from "@/lib/queries/admin-queries";
import { getInstagramConnectionStatus } from "@/lib/instagram-server";
import { InstagramFeedManager } from "@/components/admin/InstagramFeedManager";

export const metadata = {
  title: "Feed Instagram",
};

export const dynamic = "force-dynamic";

export default async function AdminInstagramFeedPage() {
  const [settings, posts, works] = await Promise.all([
    getAdminInstagramSettings(),
    getAdminFeedPosts(),
    getAdminWorks(),
  ]);

  const connection = getInstagramConnectionStatus();
  const workOptions = works.map((w) => ({
    id: w.id,
    title: w.title,
    publication_status: w.publication_status,
  }));

  return (
    <InstagramFeedManager
      initialSettings={settings}
      initialPosts={posts}
      workOptions={workOptions}
      connection={connection}
    />
  );
}
