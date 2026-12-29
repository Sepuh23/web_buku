import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  DEFAULT_SITE_SETTINGS,
  type Category,
  type Chapter,
  type ContactMessage,
  type Genre,
  type SiteSettings,
  type SocialLink,
  type Tag,
  type WorkWithRelations,
} from "@/types/database";

function normalizeSocialLinks(value: unknown): SocialLink[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .map((item) => ({
      platform: typeof item.platform === "string" ? item.platform : "Tautan",
      label: typeof item.label === "string" ? item.label : "",
      url: typeof item.url === "string" ? item.url : "",
    }))
    .filter((item) => item.url.length > 0);
}

export async function getAdminDashboardStats() {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return {
      totalWorks: 0,
      draftWorks: 0,
      publishedWorks: 0,
      unreadMessages: 0,
      recentWorks: [] as WorkWithRelations[],
    };
  }

  const [worksRes, unreadRes] = await Promise.all([
    supabase
      .from("works")
      .select(
        `
        *,
        category:categories(*),
        work_genres(genre:genres(*)),
        work_tags(tag:tags(*)),
        chapters(id)
      `
      )
      .order("updated_at", { ascending: false }),
    supabase
      .from("contact_messages")
      .select("id", { count: "exact", head: true })
      .eq("is_read", false),
  ]);

  const rows = (worksRes.data ?? []).map((row) => mapWorkRow(row));
  const publishedWorks = rows.filter((w) => w.publication_status === "published").length;
  const draftWorks = rows.filter((w) => w.publication_status === "draft").length;

  return {
    totalWorks: rows.length,
    draftWorks,
    publishedWorks,
    unreadMessages: unreadRes.count ?? 0,
    recentWorks: rows.slice(0, 6),
  };
}

export async function getAdminWorks(): Promise<WorkWithRelations[]> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return [];

  const { data } = await supabase
    .from("works")
    .select(
      `
      *,
      category:categories(*),
      work_genres(genre:genres(*)),
      work_tags(tag:tags(*)),
      chapters(id)
    `
    )
    .order("updated_at", { ascending: false });

  return (data ?? []).map((row) => mapWorkRow(row));
}

export async function getAdminWorkById(id: string): Promise<WorkWithRelations | null> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return null;

  const { data } = await supabase
    .from("works")
    .select(
      `
      *,
      category:categories(*),
      work_genres(genre:genres(*)),
      work_tags(tag:tags(*)),
      chapters(id)
    `
    )
    .eq("id", id)
    .maybeSingle();

  if (!data) return null;
  return mapWorkRow(data);
}

export async function getAdminChaptersByWorkId(workId: string): Promise<Chapter[]> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return [];

  const { data } = await supabase
    .from("chapters")
    .select("*")
    .eq("work_id", workId)
    .order("chapter_order", { ascending: true })
    .order("created_at", { ascending: true });

  return (data ?? []) as Chapter[];
}

export async function getAdminTaxonomies(): Promise<{
  categories: Category[];
  genres: Genre[];
  tags: Tag[];
}> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { categories: [], genres: [], tags: [] };
  }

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

export async function getAdminSiteSettings(): Promise<SiteSettings> {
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

export async function getAdminContactMessages(): Promise<ContactMessage[]> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return [];

  const { data } = await supabase
    .from("contact_messages")
    .select("*")
    .order("is_read", { ascending: true })
    .order("created_at", { ascending: false });

  return (data ?? []) as ContactMessage[];
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function mapWorkRow(row: any): WorkWithRelations {
  const genres: Genre[] = Array.isArray(row.work_genres)
    ? row.work_genres
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        .map((wg: any) => wg?.genre)
        .filter(Boolean)
    : [];

  const tags: Tag[] = Array.isArray(row.work_tags)
    ? row.work_tags
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        .map((wt: any) => wt?.tag)
        .filter(Boolean)
    : [];

  const chaptersCount = Array.isArray(row.chapters) ? row.chapters.length : 0;

  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    synopsis: row.synopsis ?? "",
    content_html: row.content_html ?? "",
    cover_url: row.cover_url ?? null,
    category_id: row.category_id,
    publication_status: row.publication_status,
    story_status: row.story_status,
    is_featured: Boolean(row.is_featured),
    featured_order: Number(row.featured_order ?? 0),
    is_sample: Boolean(row.is_sample),
    is_poetry_format: Boolean(row.is_poetry_format),
    published_at: row.published_at ?? null,
    created_at: row.created_at,
    updated_at: row.updated_at,
    category: row.category ?? null,
    genres,
    tags,
    chapters_count: chaptersCount,
  };
}
