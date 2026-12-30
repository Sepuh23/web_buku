import { cache } from "react";
import {
  DEFAULT_CATALOG_PAGE_SIZE,
  getPublicCatalogPage as repoGetPublicCatalogPage,
  getPublicCatalogWorks as repoGetPublicCatalogWorks,
  getPublicFeedData as repoGetPublicFeedData,
  getPublicHomeData as repoGetPublicHomeData,
  getPublicSiteSettings as repoGetPublicSiteSettings,
  getPublicTaxonomies as repoGetPublicTaxonomies,
  getPublicWorkBySlug as repoGetPublicWorkBySlug,
  type CatalogPageResult,
  type CatalogQueryParams,
  type CategoryWithCount,
} from "@/lib/repository";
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

/**
 * Dibungkus React cache() agar pemanggilan berulang di layout.tsx dan page.tsx
 * dalam satu request hanya membaca SQLite satu kali.
 */
export const getPublicSiteSettings = cache(
  async (): Promise<SiteSettings> => repoGetPublicSiteSettings()
);

export const getPublicTaxonomies = cache(
  async (): Promise<{
    categories: Category[];
    genres: Genre[];
    tags: Tag[];
  }> => repoGetPublicTaxonomies()
);

export const getPublicHomeData = cache(
  async (): Promise<{
    featuredWorks: WorkWithRelations[];
    latestWorks: WorkWithRelations[];
    categoriesWithCount: CategoryWithCount[];
  }> => repoGetPublicHomeData()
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
  }> => repoGetPublicFeedData()
);
