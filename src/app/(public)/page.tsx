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
import { InnerToOuterReveal } from "@/components/public/InnerToOuterReveal";

// Incremental server revalidation (60 detik) + invalidasi instan via revalidateTag saat admin mengubah konten
export const revalidate = 60;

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

      {/* 3. Feed Suka Cerita — Compositor-only reveal + lazy pagination */}
      <InnerToOuterReveal variant="center-outward">
        <InstagramFeedSection
          settings={feedData.settings}
          posts={feedData.posts}
          authorName={settings.author_name}
          fallbackInstagramUrl={fallbackInstagramUrl}
        />
      </InnerToOuterReveal>

      {/* 4. Karya Unggulan & Karya Terbaru */}
      {featuredWorks.length > 0 && (
        <InnerToOuterReveal variant="book-spread">
          <FeaturedEditorialBand
            works={featuredWorks}
            authorName={settings.author_name}
          />
        </InnerToOuterReveal>
      )}

      <InnerToOuterReveal variant="book-spread">
        <LatestEditorialSection
          works={latestWorks}
          authorName={settings.author_name}
        />
      </InnerToOuterReveal>

      {/* 5. Kategori Bacaan */}
      <InnerToOuterReveal variant="curtain-depth">
        <CategoryIndex
          categories={categoriesWithCount}
          authorName={settings.author_name}
          hideEmpty={feedData.settings.hide_empty_categories}
        />
      </InnerToOuterReveal>
    </main>
  );
}
