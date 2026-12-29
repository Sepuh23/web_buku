import {
  getPublicHomeData,
  getPublicSiteSettings,
} from "@/lib/queries/public-queries";
import { HeroSection } from "@/components/public/HeroSection";
import { EditorialTicker } from "@/components/public/EditorialTicker";
import { CategoryIndex } from "@/components/public/CategoryIndex";
import {
  FeaturedEditorialBand,
  LatestEditorialSection,
} from "@/components/public/LatestEditorialSection";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [settings, homeData] = await Promise.all([
    getPublicSiteSettings(),
    getPublicHomeData(),
  ]);

  const { featuredWorks, latestWorks, categoriesWithCount } = homeData;
  const heroPileWorks =
    featuredWorks.length > 0 ? featuredWorks : latestWorks;

  return (
    <main>
      {/* Hero Asimetris: Meja Baca & Tumpukan Sampul Buku Cetak */}
      <HeroSection settings={settings} pileWorks={heroPileWorks} />

      {/* Pita Colophon / Ticker Sangat Tenang */}
      <EditorialTicker />

      {/* Karya Unggulan (muncul bila ada karya unggulan terbit) */}
      <FeaturedEditorialBand
        works={featuredWorks}
        authorName={settings.author_name}
      />

      {/* Kategori Bacaan — Editorial Library Index (01–04) */}
      <CategoryIndex
        categories={categoriesWithCount}
        authorName={settings.author_name}
      />

      {/* Karya Terbaru Asimetris / Typesetting Empty State */}
      <LatestEditorialSection
        works={latestWorks}
        authorName={settings.author_name}
      />
    </main>
  );
}
