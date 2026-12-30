import {
  getPublicFeedData,
  getPublicHomeData,
  getPublicSiteSettings,
} from "@/lib/queries/public-queries";
import { HeroSection } from "@/components/public/HeroSection";
import { EditorialTicker } from "@/components/public/EditorialTicker";
import { InstagramFeedSection } from "@/components/public/InstagramFeedSection";
import { CategoryIndex } from "@/components/public/CategoryIndex";
import {
  FeaturedEditorialBand,
  LatestEditorialSection,
} from "@/components/public/LatestEditorialSection";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [settings, homeData, feedData] = await Promise.all([
    getPublicSiteSettings(),
    getPublicHomeData(),
    getPublicFeedData(),
  ]);

  const { featuredWorks, latestWorks, categoriesWithCount } = homeData;
  const heroPileWorks =
    featuredWorks.length > 0 ? featuredWorks : latestWorks;

  const fallbackInstagramUrl = settings.social_links.find((s) =>
    s.platform.toLowerCase().includes("instagram")
  )?.url;

  return (
    <main>
      {/* 1. Hero Asimetris: Meja Baca & Rak 3 Sampul */}
      <HeroSection settings={settings} pileWorks={heroPileWorks} />

      {/* 2. Pita Teks Berjalan Tenang */}
      <EditorialTicker />

      {/* 3. Feed Suka Cerita (Gaya Instagram Editorial — 100% Publik, 0 Tombol Admin) */}
      <InstagramFeedSection
        settings={feedData.settings}
        posts={feedData.posts}
        authorName={settings.author_name}
        fallbackInstagramUrl={fallbackInstagramUrl}
      />

      {/* 4. Kategori Bacaan — Editorial Library Index (01–04) */}
      <CategoryIndex
        categories={categoriesWithCount}
        authorName={settings.author_name}
        hideEmpty={feedData.settings.hide_empty_categories}
      />

      {/* 5. Karya Unggulan & Karya Terbaru */}
      <FeaturedEditorialBand
        works={featuredWorks}
        authorName={settings.author_name}
      />

      <LatestEditorialSection
        works={latestWorks}
        authorName={settings.author_name}
      />
    </main>
  );
}
