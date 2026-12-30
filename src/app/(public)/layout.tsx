import {
  getPublicFeedData,
  getPublicHomeData,
  getPublicSiteSettings,
} from "@/lib/queries/public-queries";
import { PublicHeader } from "@/components/public/PublicHeader";
import { PublicFooter } from "@/components/public/PublicFooter";
import { PaperGrainOverlay } from "@/components/public/PaperGrainOverlay";
import { PublicMotionShell } from "@/components/public/PublicMotionShell";

export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [settings, homeData, feedData] = await Promise.all([
    getPublicSiteSettings(),
    getPublicHomeData(),
    getPublicFeedData(),
  ]);

  const fallbackInstagramUrl = settings.social_links.find((s) =>
    s.platform.toLowerCase().includes("instagram")
  )?.url;

  const catalogCategories = homeData.categoriesWithCount.map((c) => ({
    slug: c.slug,
    name: c.name,
    description: c.description,
    publishedCount: c.published_count,
  }));

  const savedPostCatalog = feedData.posts.map((p) => ({
    id: p.id,
    title:
      p.linkedWorkTitle ||
      p.slides[0]?.sublabel ||
      p.highlightGroup ||
      "Postingan Suka Cerita",
    excerpt:
      p.slides[0]?.quoteText?.trim() ||
      p.caption.replace(/#[\w\u00C0-\u024F]+/g, "").trim(),
    highlightGroup: p.highlightGroup || "Arsip",
    linkedWorkSlug: p.linkedWorkSlug || null,
  }));

  return (
    <PublicMotionShell>
      <div
        id="top"
        className="relative min-h-[100dvh] flex flex-col bg-[var(--bg-paper)] text-ink overflow-x-clip"
      >
        <PaperGrainOverlay />
        <PublicHeader
          settings={settings}
          catalogCategories={catalogCategories}
          instagramUsername={feedData.settings.username || "@sukacerita"}
          instagramProfileUrl={
            feedData.settings.profile_url?.trim() || fallbackInstagramUrl || ""
          }
          savedPostCatalog={savedPostCatalog}
        />
        <div className="relative z-10 flex-1">{children}</div>
        <PublicFooter settings={settings} />
      </div>
    </PublicMotionShell>
  );
}
