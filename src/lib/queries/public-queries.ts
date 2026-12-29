import { createServerSupabaseClient } from "@/lib/supabase/server";
import { mapWorkRow } from "@/lib/queries/admin-queries";
import {
  DEFAULT_SITE_SETTINGS,
  type Category,
  type Chapter,
  type Genre,
  type SiteSettings,
  type SocialLink,
  type Tag,
  type WorkWithRelations,
} from "@/types/database";

function normalizeSocialLinks(value: unknown): SocialLink[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is Record<string, unknown> =>
      Boolean(item && typeof item === "object")
    )
    .map((item) => ({
      platform: typeof item.platform === "string" ? item.platform : "Tautan",
      label: typeof item.label === "string" ? item.label : "",
      url: typeof item.url === "string" ? item.url : "",
    }))
    .filter(
      (item) =>
        item.url.startsWith("https://") || item.url.startsWith("http://")
    );
}

export async function getPublicSiteSettings(): Promise<SiteSettings> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return DEFAULT_SITE_SETTINGS;

  const { data } = await supabase
    .from("site_settings")
    .select("*")
    .eq("id", 1)
    .maybeSingle();

  if (!data) return DEFAULT_SITE_SETTINGS;

  return {
    ...DEFAULT_SITE_SETTINGS,
    ...data,
    social_links: normalizeSocialLinks(data.social_links),
  };
}

export async function getPublicTaxonomies(): Promise<{
  categories: Category[];
  genres: Genre[];
  tags: Tag[];
}> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return { categories: [], genres: [], tags: [] };

  const [catRes, genreRes, tagRes] = await Promise.all([
    supabase
      .from("categories")
      .select("*")
      .order("sort_order", { ascending: true })
      .order("name", { ascending: true }),
    supabase.from("genres").select("*").order("name", { ascending: true }),
    supabase.from("tags").select("*").order("name", { ascending: true }),
  ]);

  return {
    categories: (catRes.data ?? []) as Category[],
    genres: (genreRes.data ?? []) as Genre[],
    tags: (tagRes.data ?? []) as Tag[],
  };
}

export interface CategoryWithCount extends Category {
  published_count: number;
}

export async function getPublicHomeData(): Promise<{
  featuredWorks: WorkWithRelations[];
  latestWorks: WorkWithRelations[];
  categoriesWithCount: CategoryWithCount[];
}> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return {
      featuredWorks: [],
      latestWorks: [],
      categoriesWithCount: [],
    };
  }

  const [worksRes, categoriesRes] = await Promise.all([
    supabase
      .from("works")
      .select(
        `
        *,
        category:categories(*),
        work_genres(genre:genres(*)),
        work_tags(tag:tags(*))
      `
      )
      .eq("publication_status", "published")
      .order("published_at", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false }),
    supabase
      .from("categories")
      .select("*")
      .order("sort_order", { ascending: true })
      .order("name", { ascending: true }),
  ]);

  const allPublished = (worksRes.data ?? []).map((row) => mapWorkRow(row));
  const categories = (categoriesRes.data ?? []) as Category[];

  const featuredWorks = allPublished
    .filter((w) => w.is_featured)
    .sort((a, b) => a.featured_order - b.featured_order)
    .slice(0, 6);

  const latestWorks = allPublished.slice(0, 8);

  const countByCat = new Map<string, number>();
  for (const w of allPublished) {
    countByCat.set(w.category_id, (countByCat.get(w.category_id) ?? 0) + 1);
  }

  const categoriesWithCount: CategoryWithCount[] = categories.map((cat) => ({
    ...cat,
    published_count: countByCat.get(cat.id) ?? 0,
  }));

  return {
    featuredWorks,
    latestWorks,
    categoriesWithCount,
  };
}

export interface CatalogQueryParams {
  kategori?: string;
  genre?: string;
  tag?: string;
  cari?: string;
  urut?: string;
}

export async function getPublicCatalogWorks(
  params: CatalogQueryParams
): Promise<WorkWithRelations[]> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return [];

  const { data } = await supabase
    .from("works")
    .select(
      `
      *,
      category:categories(*),
      work_genres(genre:genres(*)),
      work_tags(tag:tags(*))
    `
    )
    .eq("publication_status", "published")
    .order("published_at", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false });

  let list = (data ?? []).map((row) => mapWorkRow(row));

  if (params.kategori) {
    list = list.filter((w) => w.category?.slug === params.kategori);
  }
  if (params.genre) {
    list = list.filter((w) => w.genres.some((g) => g.slug === params.genre));
  }
  if (params.tag) {
    list = list.filter((w) => w.tags.some((t) => t.slug === params.tag));
  }
  if (params.cari && params.cari.trim().length > 0) {
    const q = params.cari.trim().toLowerCase();
    list = list.filter(
      (w) =>
        w.title.toLowerCase().includes(q) ||
        w.synopsis.toLowerCase().includes(q) ||
        w.genres.some((g) => g.name.toLowerCase().includes(q)) ||
        w.tags.some((t) => t.name.toLowerCase().includes(q))
    );
  }

  switch (params.urut) {
    case "terlama":
      list.sort(
        (a, b) =>
          new Date(a.published_at ?? a.created_at).getTime() -
          new Date(b.published_at ?? b.created_at).getTime()
      );
      break;
    case "judul-asc":
      list.sort((a, b) => a.title.localeCompare(b.title, "id"));
      break;
    case "judul-desc":
      list.sort((a, b) => b.title.localeCompare(a.title, "id"));
      break;
    default:
      list.sort(
        (a, b) =>
          new Date(b.published_at ?? b.created_at).getTime() -
          new Date(a.published_at ?? a.created_at).getTime()
      );
      break;
  }

  return list;
}

/**
 * Mengambil detail karya publik berdasarkan slug.
 * WAJIB publication_status = 'published' agar draf tidak pernah bocor ke publik.
 */
export async function getPublicWorkBySlug(slug: string): Promise<{
  work: WorkWithRelations;
  chapters: Chapter[];
} | null> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return null;

  const { data } = await supabase
    .from("works")
    .select(
      `
      *,
      category:categories(*),
      work_genres(genre:genres(*)),
      work_tags(tag:tags(*))
    `
    )
    .eq("slug", slug)
    .eq("publication_status", "published")
    .maybeSingle();

  if (!data) return null;

  const { data: chaptersData } = await supabase
    .from("chapters")
    .select("*")
    .eq("work_id", data.id)
    .eq("publication_status", "published")
    .order("chapter_order", { ascending: true });

  return {
    work: mapWorkRow(data),
    chapters: (chaptersData ?? []) as Chapter[],
  };
}
