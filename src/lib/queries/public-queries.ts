import { cache } from "react";
import { unstable_cache } from "next/cache";
import {
  DEFAULT_CATALOG_PAGE_SIZE,
  getNextPublicPoem as repoGetNextPublicPoem,
  getPublicCatalogPage as repoGetPublicCatalogPage,
  getPublicCatalogWorks as repoGetPublicCatalogWorks,
  getPublicFeedData as repoGetPublicFeedData,
  getPublicHomeData as repoGetPublicHomeData,
  getPublicSiteSettings as repoGetPublicSiteSettings,
  getPublicTaxonomies as repoGetPublicTaxonomies,
  getPublicWorkBySlug as repoGetPublicWorkBySlug,
  getRelatedPublicWorks as repoGetRelatedPublicWorks,
  type CatalogPageResult,
  type CatalogQueryParams,
  type CategoryWithCount,
} from "@/lib/repository";
import { CACHE_TAGS } from "@/lib/cache-tags";
import type {
  Category,
  Chapter,
  FeedPost,
  Genre,
  InstagramSettings,
  SiteSettings,
  Tag,
  WorkWithRelations,
} from "@/types/database";

export { DEFAULT_CATALOG_PAGE_SIZE };
export type { CatalogPageResult, CatalogQueryParams, CategoryWithCount };

const cachedSiteSettings = unstable_cache(
  async (): Promise<SiteSettings> => repoGetPublicSiteSettings(),
  ["public-site-settings"],
  { revalidate: 60, tags: [CACHE_TAGS.SETTINGS] }
);

const cachedTaxonomies = unstable_cache(
  async (): Promise<{
    categories: Category[];
    genres: Genre[];
    tags: Tag[];
  }> => repoGetPublicTaxonomies(),
  ["public-taxonomies"],
  { revalidate: 60, tags: [CACHE_TAGS.TAXONOMIES, CACHE_TAGS.WORKS] }
);

const cachedHomeData = unstable_cache(
  async (): Promise<{
    featuredWorks: WorkWithRelations[];
    latestWorks: WorkWithRelations[];
    categoriesWithCount: CategoryWithCount[];
  }> => repoGetPublicHomeData(),
  ["public-home-data"],
  {
    revalidate: 60,
    tags: [CACHE_TAGS.HOME, CACHE_TAGS.WORKS, CACHE_TAGS.TAXONOMIES],
  }
);

const cachedFeedData = unstable_cache(
  async (): Promise<{
    settings: InstagramSettings;
    posts: FeedPost[];
  }> => repoGetPublicFeedData(),
  ["public-feed-data"],
  { revalidate: 60, tags: [CACHE_TAGS.FEED] }
);

/**
 * Kombinasi React cache() (deduplikasi per-request antara layout.tsx & page.tsx)
 * dan unstable_cache (server-side caching lintas request dengan invalidasi instan saat admin mengubah data).
 */
export const getPublicSiteSettings = cache(
  async (): Promise<SiteSettings> => cachedSiteSettings()
);

export const getPublicTaxonomies = cache(
  async (): Promise<{
    categories: Category[];
    genres: Genre[];
    tags: Tag[];
  }> => cachedTaxonomies()
);

export const getPublicHomeData = cache(
  async (): Promise<{
    featuredWorks: WorkWithRelations[];
    latestWorks: WorkWithRelations[];
    categoriesWithCount: CategoryWithCount[];
  }> => cachedHomeData()
);

export async function getPublicCatalogPage(
  params: CatalogQueryParams
): Promise<CatalogPageResult> {
  return repoGetPublicCatalogPage(params);
}

export async function getPublicCatalogWorks(
  params: CatalogQueryParams
): Promise<WorkWithRelations[]> {
  return repoGetPublicCatalogWorks(params);
}

export const getPublicWorkBySlug = cache(
  async (
    slug: string
  ): Promise<{
    work: WorkWithRelations;
    chapters: Chapter[];
  } | null> => repoGetPublicWorkBySlug(slug)
);

export const getPublicFeedData = cache(
  async (): Promise<{
    settings: InstagramSettings;
    posts: FeedPost[];
  }> => cachedFeedData()
);

export const getRelatedPublicWorks = cache(
  async (excludeWorkId: string, limit = 3): Promise<WorkWithRelations[]> =>
    repoGetRelatedPublicWorks(excludeWorkId, limit)
);

export const getNextPublicPoem = cache(
  async (currentWorkId: string): Promise<{ slug: string; title: string } | null> =>
    repoGetNextPublicPoem(currentWorkId)
);
