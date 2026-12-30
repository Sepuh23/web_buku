import crypto from "crypto";
import { getDb } from "@/lib/db";
import { deleteLocalUploadByUrl } from "@/lib/uploads";
import { slugify } from "@/lib/slug";
import {
  DEFAULT_INSTAGRAM_SETTINGS,
  DEFAULT_SITE_SETTINGS,
  type Category,
  type Chapter,
  type ContactMessage,
  type ContentMediaItem,
  type ContentType,
  type FeedAccent,
  type FeedDashboardStats,
  type FeedHighlightGroup,
  type FeedImportStatus,
  type FeedInstagramType,
  type FeedMediaType,
  type FeedPost,
  type FeedSlide,
  type FeedSource,
  type FeedSourceType,
  type FeedUnifiedContentType,
  type Genre,
  type InstagramSettings,
  type PublicationStatus,
  type SiteSettings,
  type SocialLink,
  type StoryStatus,
  type Tag,
  type WorkWithRelations,
} from "@/types/database";

export interface CategoryWithCount extends Category {
  published_count: number;
}

export interface CatalogQueryParams {
  kategori?: string;
  genre?: string;
  tag?: string;
  cari?: string;
  urut?: string;
  page?: number;
  pageSize?: number;
}

export const DEFAULT_CATALOG_PAGE_SIZE = 18;

const WORK_LIST_COLUMNS = `
  w.id,
  w.title,
  w.slug,
  w.synopsis,
  '' AS content_html,
  w.cover_url,
  w.category_id,
  w.content_type,
  w.publication_status,
  w.story_status,
  w.is_featured,
  w.featured_order,
  w.is_sample,
  w.is_poetry_format,
  w.published_at,
  w.created_at,
  w.updated_at,
  CASE
    WHEN length(trim(w.content_html)) > 0
      THEN MAX(1, CAST(ROUND(length(trim(w.content_html)) / 1150.0) AS INTEGER))
    ELSE NULL
  END AS reading_minutes
`;

interface RawCategoryRow {
  id: string;
  name: string;
  slug: string;
  description: string;
  supports_chapters: number;
  sort_order: number;
  created_at: string;
}

interface RawWorkRow {
  id: string;
  title: string;
  slug: string;
  synopsis: string;
  content_html: string;
  cover_url: string | null;
  category_id: string;
  content_type?: ContentType;
  publication_status: PublicationStatus;
  story_status: StoryStatus;
  is_featured: number;
  featured_order: number;
  is_sample: number;
  is_poetry_format: number;
  published_at: string | null;
  created_at: string;
  updated_at: string;
  reading_minutes?: number | null;
}

interface RawSiteSettingsRow {
  id: number;
  site_name: string;
  author_name: string;
  logo_url: string | null;
  hero_eyebrow: string;
  hero_title: string;
  hero_subtitle: string;
  hero_cta_text: string;
  about_title: string;
  about_content_html: string;
  about_photo_url: string | null;
  contact_title: string;
  contact_intro: string;
  contact_email: string;
  social_links: string;
  footer_note: string;
  updated_at: string;
}

interface RawContactMessageRow {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  is_read: number;
  created_at: string;
}

function mapCategory(row: RawCategoryRow): Category {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description ?? "",
    supports_chapters: Boolean(row.supports_chapters),
    sort_order: Number(row.sort_order ?? 0),
    created_at: row.created_at,
  };
}

function mapContactMessage(row: RawContactMessageRow): ContactMessage {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    subject: row.subject,
    message: row.message,
    is_read: Boolean(row.is_read),
    created_at: row.created_at,
  };
}

function normalizeSocialLinks(
  raw: unknown,
  requireHttpProtocol: boolean
): SocialLink[] {
  let parsed: unknown = raw;
  if (typeof raw === "string") {
    try {
      parsed = JSON.parse(raw);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(parsed)) return [];
  return parsed
    .filter((item): item is Record<string, unknown> =>
      Boolean(item && typeof item === "object")
    )
    .map((item) => ({
      platform: typeof item.platform === "string" ? item.platform : "Tautan",
      label: typeof item.label === "string" ? item.label : "",
      url: typeof item.url === "string" ? item.url : "",
    }))
    .filter((item) =>
      requireHttpProtocol
        ? item.url.startsWith("https://") || item.url.startsWith("http://")
        : item.url.length > 0
    );
}

function mapSiteSettings(
  row: RawSiteSettingsRow | undefined,
  requireHttpSocialLinks: boolean
): SiteSettings {
  if (!row) return DEFAULT_SITE_SETTINGS;
  return {
    ...DEFAULT_SITE_SETTINGS,
    id: row.id,
    site_name: row.site_name,
    author_name: row.author_name,
    logo_url: row.logo_url ?? null,
    hero_eyebrow: row.hero_eyebrow,
    hero_title: row.hero_title,
    hero_subtitle: row.hero_subtitle,
    hero_cta_text: row.hero_cta_text,
    about_title: row.about_title,
    about_content_html: row.about_content_html,
    about_photo_url: row.about_photo_url ?? null,
    contact_title: row.contact_title,
    contact_intro: row.contact_intro,
    contact_email: row.contact_email,
    social_links: normalizeSocialLinks(row.social_links, requireHttpSocialLinks),
    footer_note: row.footer_note,
    updated_at: row.updated_at,
  };
}

function escapeLikePattern(term: string): string {
  return term.replace(/[\\%_]/g, "\\$&");
}

function hydrateWorks(
  rows: RawWorkRow[],
  options: { publishedChaptersOnly?: boolean } = {}
): WorkWithRelations[] {
  if (rows.length === 0) return [];
  const db = getDb();

  const workIds = rows.map((r) => r.id);
  const placeholders = workIds.map(() => "?").join(", ");

  const allCategories = db
    .prepare("SELECT * FROM categories")
    .all() as RawCategoryRow[];
  const categoryMap = new Map<string, Category>();
  for (const c of allCategories) {
    categoryMap.set(c.id, mapCategory(c));
  }

  const genreRows = db
    .prepare(
      `SELECT wg.work_id, g.id, g.name, g.slug, g.created_at
       FROM work_genres wg
       JOIN genres g ON g.id = wg.genre_id
       WHERE wg.work_id IN (${placeholders})
       ORDER BY g.name ASC`
    )
    .all(...workIds) as Array<Genre & { work_id: string }>;

  const genresByWork = new Map<string, Genre[]>();
  for (const gr of genreRows) {
    const list = genresByWork.get(gr.work_id) ?? [];
    list.push({
      id: gr.id,
      name: gr.name,
      slug: gr.slug,
      created_at: gr.created_at,
    });
    genresByWork.set(gr.work_id, list);
  }

  const tagRows = db
    .prepare(
      `SELECT wt.work_id, t.id, t.name, t.slug, t.created_at
       FROM work_tags wt
       JOIN tags t ON t.id = wt.tag_id
       WHERE wt.work_id IN (${placeholders})
       ORDER BY t.name ASC`
    )
    .all(...workIds) as Array<Tag & { work_id: string }>;

  const tagsByWork = new Map<string, Tag[]>();
  for (const tr of tagRows) {
    const list = tagsByWork.get(tr.work_id) ?? [];
    list.push({
      id: tr.id,
      name: tr.name,
      slug: tr.slug,
      created_at: tr.created_at,
    });
    tagsByWork.set(tr.work_id, list);
  }

  const chapterCountSql = options.publishedChaptersOnly
    ? `SELECT work_id, COUNT(*) AS cnt FROM chapters
       WHERE work_id IN (${placeholders}) AND publication_status = 'published'
       GROUP BY work_id`
    : `SELECT work_id, COUNT(*) AS cnt FROM chapters
       WHERE work_id IN (${placeholders})
       GROUP BY work_id`;

  const chapterCountRows = db
    .prepare(chapterCountSql)
    .all(...workIds) as Array<{ work_id: string; cnt: number }>;

  const chapterCountMap = new Map<string, number>();
  for (const cr of chapterCountRows) {
    chapterCountMap.set(cr.work_id, Number(cr.cnt));
  }

  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    slug: row.slug,
    synopsis: row.synopsis ?? "",
    content_html: row.content_html ?? "",
    cover_url: row.cover_url ?? null,
    category_id: row.category_id,
    content_type:
      row.content_type ??
      (row.is_poetry_format
        ? "poetry"
        : categoryMap.get(row.category_id)?.slug === "puisi"
          ? "poetry"
          : categoryMap.get(row.category_id)?.supports_chapters
            ? "novel"
            : "short_story"),
    publication_status: row.publication_status,
    story_status: row.story_status,
    is_featured: Boolean(row.is_featured),
    featured_order: Number(row.featured_order ?? 0),
    is_sample: Boolean(row.is_sample),
    is_poetry_format: Boolean(row.is_poetry_format),
    published_at: row.published_at ?? null,
    created_at: row.created_at,
    updated_at: row.updated_at,
    category: categoryMap.get(row.category_id) ?? null,
    genres: genresByWork.get(row.id) ?? [],
    tags: tagsByWork.get(row.id) ?? [],
    chapters_count: chapterCountMap.get(row.id) ?? 0,
    reading_minutes:
      row.reading_minutes !== undefined ? row.reading_minutes : null,
  }));
}

export function isSqliteUniqueError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const code = (err as { code?: string }).code ?? "";
  return (
    code === "SQLITE_CONSTRAINT_UNIQUE" ||
    code === "SQLITE_CONSTRAINT_PRIMARYKEY"
  );
}

export function isSqliteForeignKeyError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const code = (err as { code?: string }).code ?? "";
  return code === "SQLITE_CONSTRAINT_FOREIGNKEY";
}

// ============================================================================
// PUBLIC QUERIES
// ============================================================================

export function getPublicSiteSettings(): SiteSettings {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM site_settings WHERE id = 1")
    .get() as RawSiteSettingsRow | undefined;
  return mapSiteSettings(row, true);
}

export function getPublicTaxonomies(): {
  categories: Category[];
  genres: Genre[];
  tags: Tag[];
} {
  const db = getDb();
  const categories = (
    db
      .prepare(
        "SELECT * FROM categories ORDER BY sort_order ASC, name COLLATE NOCASE ASC"
      )
      .all() as RawCategoryRow[]
  ).map(mapCategory);

  const genres = db
    .prepare("SELECT * FROM genres ORDER BY name COLLATE NOCASE ASC")
    .all() as Genre[];

  const tags = db
    .prepare("SELECT * FROM tags ORDER BY name COLLATE NOCASE ASC")
    .all() as Tag[];

  return { categories, genres, tags };
}

export function getPublicHomeData(): {
  featuredWorks: WorkWithRelations[];
  latestWorks: WorkWithRelations[];
  categoriesWithCount: CategoryWithCount[];
} {
  const db = getDb();

  // Hanya ambil metadata daftar (tanpa content_html) + LIMIT langsung di SQLite
  const featuredRows = db
    .prepare(
      `SELECT ${WORK_LIST_COLUMNS}
       FROM works w
       WHERE w.publication_status = 'published' AND w.is_featured = 1
       ORDER BY w.featured_order ASC, COALESCE(w.published_at, w.created_at) DESC
       LIMIT 6`
    )
    .all() as RawWorkRow[];

  const latestRows = db
    .prepare(
      `SELECT ${WORK_LIST_COLUMNS}
       FROM works w
       WHERE w.publication_status = 'published'
       ORDER BY COALESCE(w.published_at, w.created_at) DESC, w.created_at DESC
       LIMIT 8`
    )
    .all() as RawWorkRow[];

  const countRows = db
    .prepare(
      `SELECT category_id, COUNT(*) AS cnt
       FROM works
       WHERE publication_status = 'published'
       GROUP BY category_id`
    )
    .all() as Array<{ category_id: string; cnt: number }>;

  const categories = (
    db
      .prepare(
        "SELECT * FROM categories ORDER BY sort_order ASC, name COLLATE NOCASE ASC"
      )
      .all() as RawCategoryRow[]
  ).map(mapCategory);

  const featuredWorks = hydrateWorks(featuredRows, {
    publishedChaptersOnly: true,
  });
  const latestWorks = hydrateWorks(latestRows, {
    publishedChaptersOnly: true,
  });

  const countByCat = new Map<string, number>();
  for (const row of countRows) {
    countByCat.set(row.category_id, Number(row.cnt));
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

export interface CatalogPageResult {
  works: WorkWithRelations[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export function getPublicCatalogPage(
  params: CatalogQueryParams
): CatalogPageResult {
  const db = getDb();
  const clauses: string[] = ["w.publication_status = 'published'"];
  const bindings: unknown[] = [];

  if (params.kategori && params.kategori.trim().length > 0) {
    clauses.push(
      "EXISTS (SELECT 1 FROM categories c WHERE c.id = w.category_id AND c.slug = ?)"
    );
    bindings.push(params.kategori.trim());
  }

  if (params.genre && params.genre.trim().length > 0) {
    clauses.push(
      `EXISTS (
        SELECT 1 FROM work_genres wg
        JOIN genres g ON g.id = wg.genre_id
        WHERE wg.work_id = w.id AND g.slug = ?
      )`
    );
    bindings.push(params.genre.trim());
  }

  if (params.tag && params.tag.trim().length > 0) {
    clauses.push(
      `EXISTS (
        SELECT 1 FROM work_tags wt
        JOIN tags t ON t.id = wt.tag_id
        WHERE wt.work_id = w.id AND t.slug = ?
      )`
    );
    bindings.push(params.tag.trim());
  }

  if (params.cari && params.cari.trim().length > 0) {
    const pattern = `%${escapeLikePattern(params.cari.trim())}%`;
    clauses.push(
      `(
        LOWER(w.title) LIKE LOWER(?) ESCAPE '\\'
        OR LOWER(w.synopsis) LIKE LOWER(?) ESCAPE '\\'
        OR LOWER(w.content_html) LIKE LOWER(?) ESCAPE '\\'
        OR EXISTS (
          SELECT 1 FROM work_genres wg
          JOIN genres g ON g.id = wg.genre_id
          WHERE wg.work_id = w.id AND LOWER(g.name) LIKE LOWER(?) ESCAPE '\\'
        )
        OR EXISTS (
          SELECT 1 FROM work_tags wt
          JOIN tags t ON t.id = wt.tag_id
          WHERE wt.work_id = w.id AND LOWER(t.name) LIKE LOWER(?) ESCAPE '\\'
        )
      )`
    );
    bindings.push(pattern, pattern, pattern, pattern, pattern);
  }

  let orderBy = "COALESCE(w.published_at, w.created_at) DESC, w.created_at DESC";
  switch (params.urut) {
    case "terlama":
      orderBy = "COALESCE(w.published_at, w.created_at) ASC, w.created_at ASC";
      break;
    case "judul-asc":
      orderBy = "w.title COLLATE NOCASE ASC";
      break;
    case "judul-desc":
      orderBy = "w.title COLLATE NOCASE DESC";
      break;
    default:
      break;
  }

  const whereSql = clauses.join(" AND ");
  const countRow = db
    .prepare(`SELECT COUNT(*) AS cnt FROM works w WHERE ${whereSql}`)
    .get(...bindings) as { cnt: number };
  const totalCount = Number(countRow?.cnt ?? 0);

  const pageSize = Math.max(
    1,
    Math.min(48, Math.floor(params.pageSize ?? DEFAULT_CATALOG_PAGE_SIZE))
  );
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const page = Math.max(1, Math.min(totalPages, Math.floor(params.page ?? 1)));
  const offset = (page - 1) * pageSize;

  const rows = db
    .prepare(
      `SELECT ${WORK_LIST_COLUMNS}
       FROM works w
       WHERE ${whereSql}
       ORDER BY ${orderBy}
       LIMIT ? OFFSET ?`
    )
    .all(...bindings, pageSize, offset) as RawWorkRow[];

  return {
    works: hydrateWorks(rows, { publishedChaptersOnly: true }),
    totalCount,
    page,
    pageSize,
    totalPages,
  };
}

export function getPublicCatalogWorks(
  params: CatalogQueryParams
): WorkWithRelations[] {
  return getPublicCatalogPage(params).works;
}

export function getPublicWorkBySlug(slug: string): {
  work: WorkWithRelations;
  chapters: Chapter[];
} | null {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT * FROM works
       WHERE slug = ? AND publication_status = 'published'
       LIMIT 1`
    )
    .get(slug) as RawWorkRow | undefined;

  if (!row) return null;

  const [work] = hydrateWorks([row], { publishedChaptersOnly: true });
  const chapters = (
    db
      .prepare(
        `SELECT * FROM chapters
         WHERE work_id = ? AND publication_status = 'published'
         ORDER BY chapter_order ASC, created_at ASC`
      )
      .all(row.id) as Array<Chapter & { part_title?: string }>
  ).map((c) => ({
    ...c,
    part_title: c.part_title ?? "",
  }));

  return { work, chapters };
}

export function getRelatedPublicWorks(
  excludeWorkId: string,
  limit = 3
): WorkWithRelations[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT ${WORK_LIST_COLUMNS}
       FROM works w
       WHERE w.publication_status = 'published' AND w.id != ?
       ORDER BY COALESCE(w.published_at, w.created_at) DESC
       LIMIT ?`
    )
    .all(excludeWorkId, limit) as RawWorkRow[];
  return hydrateWorks(rows, { publishedChaptersOnly: true });
}

export function getNextPublicPoem(
  currentWorkId: string
): { slug: string; title: string } | null {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT w.slug, w.title
       FROM works w
       WHERE w.publication_status = 'published'
         AND (w.content_type = 'poetry' OR w.is_poetry_format = 1)
         AND w.id != ?
       ORDER BY COALESCE(w.published_at, w.created_at) DESC
       LIMIT 1`
    )
    .get(currentWorkId) as { slug: string; title: string } | undefined;
  return row ?? null;
}

export function insertContactMessage(input: {
  name: string;
  email: string;
  subject: string;
  message: string;
}): { id: string } {
  const db = getDb();
  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  db.prepare(
    `INSERT INTO contact_messages (id, name, email, subject, message, is_read, created_at)
     VALUES (?, ?, ?, ?, ?, 0, ?)`
  ).run(id, input.name, input.email, input.subject, input.message, now);

  return { id };
}

// ============================================================================
// ADMIN QUERIES
// ============================================================================

export function getAdminDashboardStats(): {
  totalWorks: number;
  draftWorks: number;
  publishedWorks: number;
  unreadMessages: number;
  recentWorks: WorkWithRelations[];
} {
  const db = getDb();
  const countsRow = db
    .prepare(
      `SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN publication_status = 'published' THEN 1 ELSE 0 END) AS published,
        SUM(CASE WHEN publication_status = 'draft' THEN 1 ELSE 0 END) AS draft
       FROM works`
    )
    .get() as { total: number; published: number | null; draft: number | null };

  const recentRows = db
    .prepare(
      `SELECT ${WORK_LIST_COLUMNS}
       FROM works w
       ORDER BY w.updated_at DESC
       LIMIT 6`
    )
    .all() as RawWorkRow[];

  const unreadRow = db
    .prepare("SELECT COUNT(*) AS cnt FROM contact_messages WHERE is_read = 0")
    .get() as { cnt: number };

  return {
    totalWorks: Number(countsRow?.total ?? 0),
    draftWorks: Number(countsRow?.draft ?? 0),
    publishedWorks: Number(countsRow?.published ?? 0),
    unreadMessages: Number(unreadRow?.cnt ?? 0),
    recentWorks: hydrateWorks(recentRows),
  };
}

export function getAdminWorks(): WorkWithRelations[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT ${WORK_LIST_COLUMNS}
       FROM works w
       ORDER BY w.updated_at DESC`
    )
    .all() as RawWorkRow[];
  return hydrateWorks(rows);
}

export function getAdminWorkById(id: string): WorkWithRelations | null {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM works WHERE id = ? LIMIT 1")
    .get(id) as RawWorkRow | undefined;
  if (!row) return null;
  return hydrateWorks([row])[0] ?? null;
}

export function getAdminChaptersByWorkId(workId: string): Chapter[] {
  const db = getDb();
  return db
    .prepare(
      `SELECT * FROM chapters
       WHERE work_id = ?
       ORDER BY chapter_order ASC, created_at ASC`
    )
    .all(workId) as Chapter[];
}

export function getAdminTaxonomies(): {
  categories: Category[];
  genres: Genre[];
  tags: Tag[];
} {
  return getPublicTaxonomies();
}

export function getAdminSiteSettings(): SiteSettings {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM site_settings WHERE id = 1")
    .get() as RawSiteSettingsRow | undefined;
  return mapSiteSettings(row, false);
}

export function getAdminContactMessages(): ContactMessage[] {
  const db = getDb();
  const rows = db
    .prepare(
      "SELECT * FROM contact_messages ORDER BY is_read ASC, created_at DESC"
    )
    .all() as RawContactMessageRow[];
  return rows.map(mapContactMessage);
}

// ============================================================================
// ADMIN MUTATIONS
// ============================================================================

export function saveWorkRecord(input: {
  id?: string;
  title: string;
  slug: string;
  synopsis: string;
  content_html: string;
  cover_url: string | null;
  category_id: string;
  content_type?: ContentType;
  publication_status: PublicationStatus;
  story_status: StoryStatus;
  is_featured: boolean;
  featured_order: number;
  is_sample: boolean;
  is_poetry_format: boolean;
  genre_ids: string[];
  tag_ids: string[];
}): {
  id: string;
  slug: string;
  previous_slug?: string;
  updated_at: string;
} {
  const db = getDb();
  const now = new Date().toISOString();

  const catRow = db
    .prepare("SELECT slug, supports_chapters FROM categories WHERE id = ?")
    .get(input.category_id) as
    | { slug: string; supports_chapters: number }
    | undefined;
  const resolvedContentType: ContentType =
    input.content_type ??
    (input.is_poetry_format || catRow?.slug === "puisi"
      ? "poetry"
      : catRow?.supports_chapters || catRow?.slug === "novel"
        ? "novel"
        : "short_story");

  if (input.id) {
    const existing = db
      .prepare("SELECT id, slug, cover_url, published_at FROM works WHERE id = ?")
      .get(input.id) as
      | {
          id: string;
          slug: string;
          cover_url: string | null;
          published_at: string | null;
        }
      | undefined;

    if (!existing) {
      throw new Error("Karya tidak ditemukan.");
    }

    const publishedAt =
      input.publication_status === "published"
        ? existing.published_at ?? now
        : existing.published_at;

    const tx = db.transaction(() => {
      db.prepare(
        `UPDATE works SET
          title = ?,
          slug = ?,
          synopsis = ?,
          content_html = ?,
          cover_url = ?,
          category_id = ?,
          content_type = ?,
          publication_status = ?,
          story_status = ?,
          is_featured = ?,
          featured_order = ?,
          is_sample = ?,
          is_poetry_format = ?,
          published_at = ?,
          updated_at = ?
        WHERE id = ?`
      ).run(
        input.title,
        input.slug,
        input.synopsis,
        input.content_html,
        input.cover_url,
        input.category_id,
        resolvedContentType,
        input.publication_status,
        input.story_status,
        input.is_featured ? 1 : 0,
        input.featured_order,
        input.is_sample ? 1 : 0,
        resolvedContentType === "poetry" || input.is_poetry_format ? 1 : 0,
        publishedAt,
        now,
        input.id
      );

      db.prepare("DELETE FROM work_genres WHERE work_id = ?").run(input.id);
      const insertGenre = db.prepare(
        "INSERT OR IGNORE INTO work_genres (work_id, genre_id) VALUES (?, ?)"
      );
      for (const genreId of input.genre_ids) {
        insertGenre.run(input.id, genreId);
      }

      db.prepare("DELETE FROM work_tags WHERE work_id = ?").run(input.id);
      const insertTag = db.prepare(
        "INSERT OR IGNORE INTO work_tags (work_id, tag_id) VALUES (?, ?)"
      );
      for (const tagId of input.tag_ids) {
        insertTag.run(input.id, tagId);
      }
    });

    tx();

    // Hapus file cover lokal lama bila diganti atau dihapus
    if (existing.cover_url && existing.cover_url !== input.cover_url) {
      deleteLocalUploadByUrl(existing.cover_url);
    }

    return {
      id: input.id,
      slug: input.slug,
      previous_slug: existing.slug,
      updated_at: now,
    };
  }

  const newId = crypto.randomUUID();
  const publishedAt = input.publication_status === "published" ? now : null;

  const tx = db.transaction(() => {
    db.prepare(
      `INSERT INTO works (
        id, title, slug, synopsis, content_html, cover_url, category_id,
        content_type, publication_status, story_status, is_featured, featured_order,
        is_sample, is_poetry_format, published_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      newId,
      input.title,
      input.slug,
      input.synopsis,
      input.content_html,
      input.cover_url,
      input.category_id,
      resolvedContentType,
      input.publication_status,
      input.story_status,
      input.is_featured ? 1 : 0,
      input.featured_order,
      input.is_sample ? 1 : 0,
      resolvedContentType === "poetry" || input.is_poetry_format ? 1 : 0,
      publishedAt,
      now,
      now
    );

    const insertGenre = db.prepare(
      "INSERT OR IGNORE INTO work_genres (work_id, genre_id) VALUES (?, ?)"
    );
    for (const genreId of input.genre_ids) {
      insertGenre.run(newId, genreId);
    }

    const insertTag = db.prepare(
      "INSERT OR IGNORE INTO work_tags (work_id, tag_id) VALUES (?, ?)"
    );
    for (const tagId of input.tag_ids) {
      insertTag.run(newId, tagId);
    }
  });

  tx();

  return {
    id: newId,
    slug: input.slug,
    updated_at: now,
  };
}

export function deleteWorkRecord(id: string): { slug?: string } {
  const db = getDb();
  const existing = db
    .prepare("SELECT slug, cover_url FROM works WHERE id = ?")
    .get(id) as { slug: string; cover_url: string | null } | undefined;

  db.prepare("DELETE FROM works WHERE id = ?").run(id);

  if (existing?.cover_url) {
    deleteLocalUploadByUrl(existing.cover_url);
  }

  return { slug: existing?.slug };
}

export function updateFeaturedWorksOrder(orderedWorkIds: string[]): void {
  const db = getDb();
  const now = new Date().toISOString();

  const tx = db.transaction(() => {
    db.prepare(
      "UPDATE works SET is_featured = 0, featured_order = 0, updated_at = ? WHERE is_featured = 1"
    ).run(now);

    const updateStmt = db.prepare(
      "UPDATE works SET is_featured = 1, featured_order = ?, updated_at = ? WHERE id = ?"
    );
    for (let i = 0; i < orderedWorkIds.length; i += 1) {
      updateStmt.run(i + 1, now, orderedWorkIds[i]);
    }
  });

  tx();
}

export function getWorkSlugById(workId: string): string | null {
  const db = getDb();
  const row = db
    .prepare("SELECT slug FROM works WHERE id = ?")
    .get(workId) as { slug: string } | undefined;
  return row?.slug ?? null;
}

export function saveChapterRecord(input: {
  id?: string;
  work_id: string;
  part_title?: string;
  title: string;
  slug: string;
  content_html: string;
  publication_status: PublicationStatus;
}): Chapter {
  const db = getDb();
  const now = new Date().toISOString();
  const cleanPartTitle = (input.part_title ?? "").trim();

  if (input.id) {
    const existing = db
      .prepare(
        "SELECT id, published_at FROM chapters WHERE id = ? AND work_id = ?"
      )
      .get(input.id, input.work_id) as
      | { id: string; published_at: string | null }
      | undefined;

    if (!existing) {
      throw new Error("Bab tidak ditemukan.");
    }

    const publishedAt =
      input.publication_status === "published"
        ? existing.published_at ?? now
        : existing.published_at;

    db.prepare(
      `UPDATE chapters SET
        part_title = ?,
        title = ?,
        slug = ?,
        content_html = ?,
        publication_status = ?,
        published_at = ?,
        updated_at = ?
      WHERE id = ? AND work_id = ?`
    ).run(
      cleanPartTitle,
      input.title,
      input.slug,
      input.content_html,
      input.publication_status,
      publishedAt,
      now,
      input.id,
      input.work_id
    );

    const savedRow = db
      .prepare("SELECT * FROM chapters WHERE id = ?")
      .get(input.id) as Chapter & { part_title?: string };
    return { ...savedRow, part_title: savedRow.part_title ?? "" };
  }

  const last = db
    .prepare(
      "SELECT MAX(chapter_order) AS max_order FROM chapters WHERE work_id = ?"
    )
    .get(input.work_id) as { max_order: number | null } | undefined;

  const nextOrder = Number(last?.max_order ?? 0) + 1;
  const newId = crypto.randomUUID();
  const publishedAt = input.publication_status === "published" ? now : null;

  db.prepare(
    `INSERT INTO chapters (
      id, work_id, part_title, title, slug, content_html, chapter_order,
      publication_status, published_at, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    newId,
    input.work_id,
    cleanPartTitle,
    input.title,
    input.slug,
    input.content_html,
    nextOrder,
    input.publication_status,
    publishedAt,
    now,
    now
  );

  const createdRow = db
    .prepare("SELECT * FROM chapters WHERE id = ?")
    .get(newId) as Chapter & { part_title?: string };
  return { ...createdRow, part_title: createdRow.part_title ?? "" };
}

export function deleteChapterRecord(workId: string, chapterId: string): void {
  const db = getDb();
  const now = new Date().toISOString();

  const tx = db.transaction(() => {
    db.prepare("DELETE FROM chapters WHERE id = ? AND work_id = ?").run(
      chapterId,
      workId
    );

    const remaining = db
      .prepare(
        "SELECT id FROM chapters WHERE work_id = ? ORDER BY chapter_order ASC, created_at ASC"
      )
      .all(workId) as Array<{ id: string }>;

    const updateOrder = db.prepare(
      "UPDATE chapters SET chapter_order = ?, updated_at = ? WHERE id = ? AND work_id = ?"
    );
    for (let i = 0; i < remaining.length; i += 1) {
      updateOrder.run(i + 1, now, remaining[i].id, workId);
    }
  });

  tx();
}

export function reorderChapterRecords(
  workId: string,
  orderedChapterIds: string[]
): void {
  const db = getDb();
  const now = new Date().toISOString();

  const tx = db.transaction(() => {
    const stmt = db.prepare(
      "UPDATE chapters SET chapter_order = ?, updated_at = ? WHERE id = ? AND work_id = ?"
    );
    for (let i = 0; i < orderedChapterIds.length; i += 1) {
      stmt.run(i + 1, now, orderedChapterIds[i], workId);
    }
  });

  tx();
}

export function saveCategoryRecord(input: {
  id?: string;
  name: string;
  slug: string;
  description: string;
  supports_chapters: boolean;
  sort_order: number;
}): void {
  const db = getDb();
  if (input.id) {
    db.prepare(
      `UPDATE categories SET
        name = ?, slug = ?, description = ?, supports_chapters = ?, sort_order = ?
       WHERE id = ?`
    ).run(
      input.name,
      input.slug,
      input.description,
      input.supports_chapters ? 1 : 0,
      input.sort_order,
      input.id
    );
    return;
  }

  db.prepare(
    `INSERT INTO categories (id, name, slug, description, supports_chapters, sort_order, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(
    crypto.randomUUID(),
    input.name,
    input.slug,
    input.description,
    input.supports_chapters ? 1 : 0,
    input.sort_order,
    new Date().toISOString()
  );
}

export function deleteCategoryRecord(id: string): void {
  const db = getDb();
  db.prepare("DELETE FROM categories WHERE id = ?").run(id);
}

export function saveGenreRecord(input: {
  id?: string;
  name: string;
  slug: string;
}): void {
  const db = getDb();
  if (input.id) {
    db.prepare("UPDATE genres SET name = ?, slug = ? WHERE id = ?").run(
      input.name,
      input.slug,
      input.id
    );
    return;
  }
  db.prepare(
    "INSERT INTO genres (id, name, slug, created_at) VALUES (?, ?, ?, ?)"
  ).run(crypto.randomUUID(), input.name, input.slug, new Date().toISOString());
}

export function deleteGenreRecord(id: string): void {
  const db = getDb();
  db.prepare("DELETE FROM genres WHERE id = ?").run(id);
}

export function saveTagRecord(input: {
  id?: string;
  name: string;
  slug: string;
}): void {
  const db = getDb();
  if (input.id) {
    db.prepare("UPDATE tags SET name = ?, slug = ? WHERE id = ?").run(
      input.name,
      input.slug,
      input.id
    );
    return;
  }
  db.prepare(
    "INSERT INTO tags (id, name, slug, created_at) VALUES (?, ?, ?, ?)"
  ).run(crypto.randomUUID(), input.name, input.slug, new Date().toISOString());
}

export function deleteTagRecord(id: string): void {
  const db = getDb();
  db.prepare("DELETE FROM tags WHERE id = ?").run(id);
}

export function saveSiteSettingsRecord(input: {
  site_name: string;
  author_name: string;
  logo_url: string | null;
  hero_eyebrow: string;
  hero_title: string;
  hero_subtitle: string;
  hero_cta_text: string;
  about_title: string;
  about_content_html: string;
  about_photo_url: string | null;
  contact_title: string;
  contact_intro: string;
  contact_email: string;
  social_links: SocialLink[];
  footer_note: string;
}): void {
  const db = getDb();
  const now = new Date().toISOString();

  const existing = db
    .prepare("SELECT logo_url, about_photo_url FROM site_settings WHERE id = 1")
    .get() as
    | { logo_url: string | null; about_photo_url: string | null }
    | undefined;

  db.prepare(
    `INSERT INTO site_settings (
      id, site_name, author_name, logo_url, hero_eyebrow, hero_title,
      hero_subtitle, hero_cta_text, about_title, about_content_html,
      about_photo_url, contact_title, contact_intro, contact_email,
      social_links, footer_note, updated_at
    ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      site_name = excluded.site_name,
      author_name = excluded.author_name,
      logo_url = excluded.logo_url,
      hero_eyebrow = excluded.hero_eyebrow,
      hero_title = excluded.hero_title,
      hero_subtitle = excluded.hero_subtitle,
      hero_cta_text = excluded.hero_cta_text,
      about_title = excluded.about_title,
      about_content_html = excluded.about_content_html,
      about_photo_url = excluded.about_photo_url,
      contact_title = excluded.contact_title,
      contact_intro = excluded.contact_intro,
      contact_email = excluded.contact_email,
      social_links = excluded.social_links,
      footer_note = excluded.footer_note,
      updated_at = excluded.updated_at`
  ).run(
    input.site_name,
    input.author_name,
    input.logo_url,
    input.hero_eyebrow,
    input.hero_title,
    input.hero_subtitle,
    input.hero_cta_text,
    input.about_title,
    input.about_content_html,
    input.about_photo_url,
    input.contact_title,
    input.contact_intro,
    input.contact_email,
    JSON.stringify(input.social_links),
    input.footer_note,
    now
  );

  if (existing?.logo_url && existing.logo_url !== input.logo_url) {
    deleteLocalUploadByUrl(existing.logo_url);
  }
  if (
    existing?.about_photo_url &&
    existing.about_photo_url !== input.about_photo_url
  ) {
    deleteLocalUploadByUrl(existing.about_photo_url);
  }
}

export function toggleContactMessageReadRecord(
  id: string,
  isRead: boolean
): void {
  const db = getDb();
  db.prepare("UPDATE contact_messages SET is_read = ? WHERE id = ?").run(
    isRead ? 1 : 0,
    id
  );
}

export function deleteContactMessageRecord(id: string): void {
  const db = getDb();
  db.prepare("DELETE FROM contact_messages WHERE id = ?").run(id);
}

// ============================================================================
// FEED INSTAGRAM — QUERIES & MUTATIONS
// ============================================================================

interface RawInstagramSettingsRow {
  id: number;
  username: string;
  profile_url: string;
  bio: string;
  avatar_url: string | null;
  show_examples: number;
  hide_empty_categories: number;
  last_synced_at: string | null;
  last_sync_count: number;
  updated_at: string;
}

interface RawInstagramPostRow {
  id: string;
  title?: string;
  slug?: string | null;
  source: FeedSource;
  source_type?: FeedSourceType;
  source_url?: string | null;
  embed_html?: string | null;
  instagram_media_id: string | null;
  instagram_shortcode: string | null;
  instagram_type: FeedInstagramType | null;
  permalink: string | null;
  media_type: FeedMediaType;
  content_type?: ContentType;
  feed_content_type?: FeedUnifiedContentType;
  linked_work_content_type?: ContentType | null;
  accent: FeedAccent | null;
  cover_image_url: string | null;
  thumbnail_url?: string | null;
  slides_json: string;
  caption: string;
  description?: string;
  hashtags_json?: string;
  category?: string;
  author?: string;
  published_at: string;
  status?: PublicationStatus;
  import_status?: FeedImportStatus;
  import_error?: string | null;
  linked_work_id: string | null;
  linked_work_slug?: string | null;
  linked_work_title?: string | null;
  highlight_group: FeedHighlightGroup | null;
  is_pinned: number;
  is_visible: number;
  is_example: number;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

interface RawContentMediaRow {
  media_id: string;
  content_id: string;
  media_type: "image" | "video";
  media_url: string;
  thumbnail_url: string | null;
  width: number | null;
  height: number | null;
  slide_order: number;
  alt_text: string;
}

function parseSlidesJson(raw: string): FeedSlide[] {
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((s): s is Record<string, unknown> =>
        Boolean(s && typeof s === "object")
      )
      .map((s) => ({
        imageUrl: typeof s.imageUrl === "string" && s.imageUrl ? s.imageUrl : undefined,
        videoUrl: typeof s.videoUrl === "string" && s.videoUrl ? s.videoUrl : undefined,
        videoPosterUrl:
          typeof s.videoPosterUrl === "string" && s.videoPosterUrl
            ? s.videoPosterUrl
            : undefined,
        thumbnailUrl:
          typeof s.thumbnailUrl === "string" && s.thumbnailUrl
            ? s.thumbnailUrl
            : undefined,
        width: typeof s.width === "number" ? s.width : undefined,
        height: typeof s.height === "number" ? s.height : undefined,
        alt: typeof s.alt === "string" && s.alt ? s.alt : "Postingan Suka Cerita",
        quoteText:
          typeof s.quoteText === "string" && s.quoteText ? s.quoteText : undefined,
        sublabel:
          typeof s.sublabel === "string" && s.sublabel ? s.sublabel : undefined,
      }));
  } catch {
    return [];
  }
}

function parseHashtagsJson(raw: string | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((v): v is string => typeof v === "string" && v.trim().length > 0)
      : [];
  } catch {
    return [];
  }
}

function loadMediaMapForContents(
  contentIds: string[]
): Map<string, ContentMediaItem[]> {
  const map = new Map<string, ContentMediaItem[]>();
  if (contentIds.length === 0) return map;
  const db = getDb();
  const placeholders = contentIds.map(() => "?").join(",");
  const rows = db
    .prepare(
      `SELECT media_id, content_id, media_type, media_url, thumbnail_url, width, height, slide_order, alt_text
       FROM content_media
       WHERE content_id IN (${placeholders})
       ORDER BY slide_order ASC`
    )
    .all(...contentIds) as RawContentMediaRow[];

  for (const r of rows) {
    const list = map.get(r.content_id) ?? [];
    list.push({
      mediaId: r.media_id,
      contentId: r.content_id,
      mediaType: r.media_type,
      mediaUrl: r.media_url,
      thumbnailUrl: r.thumbnail_url,
      width: r.width,
      height: r.height,
      slideOrder: r.slide_order,
      altText: r.alt_text,
    });
    map.set(r.content_id, list);
  }
  return map;
}

function mapInstagramSettings(
  row: RawInstagramSettingsRow | undefined
): InstagramSettings {
  if (!row) return DEFAULT_INSTAGRAM_SETTINGS;
  return {
    ...DEFAULT_INSTAGRAM_SETTINGS,
    id: row.id,
    username: row.username || "@sukacerita",
    profile_url: row.profile_url || "",
    bio: row.bio || "",
    avatar_url: row.avatar_url ?? null,
    show_examples: Boolean(row.show_examples),
    hide_empty_categories: Boolean(row.hide_empty_categories),
    last_synced_at: row.last_synced_at ?? null,
    last_sync_count: Number(row.last_sync_count ?? 0),
    updated_at: row.updated_at,
  };
}

function mapFeedPost(
  row: RawInstagramPostRow,
  mediaList?: ContentMediaItem[]
): FeedPost {
  const resolvedSourceType: FeedSourceType =
    row.source_type ??
    (row.source === "graph-api"
      ? "instagram_sync"
      : row.source === "instagram-url"
        ? "instagram_import"
        : "manual");
  const resolvedStatus: PublicationStatus =
    row.status ?? (row.is_visible ? "published" : "draft");
  const resolvedContentType: ContentType =
    row.linked_work_content_type ??
    row.content_type ??
    (row.highlight_group === "Puisi"
      ? "poetry"
      : row.highlight_group === "Novel"
        ? "novel"
        : "quote");
  const slides = parseSlidesJson(row.slides_json);
  const coverImageUrl = row.cover_image_url ?? slides[0]?.imageUrl ?? undefined;
  const thumbnailUrl =
    row.thumbnail_url ?? slides[0]?.thumbnailUrl ?? coverImageUrl;

  return {
    id: row.id,
    title: row.title?.trim() || undefined,
    slug: row.slug ?? undefined,
    source: row.source,
    sourceType: resolvedSourceType,
    sourceUrl: row.source_url ?? row.permalink ?? undefined,
    embedHtml: row.embed_html ?? undefined,
    instagramMediaId: row.instagram_media_id ?? undefined,
    instagramShortcode: row.instagram_shortcode ?? undefined,
    instagramType: row.instagram_type ?? undefined,
    permalink: row.permalink ?? row.source_url ?? undefined,
    mediaType: row.media_type,
    contentType: resolvedContentType,
    feedContentType:
      row.feed_content_type ??
      (row.media_type === "VIDEO"
        ? "reel"
        : row.media_type === "CAROUSEL_ALBUM"
          ? "carousel"
          : resolvedContentType),
    accent: row.accent ?? "terracotta",
    coverImageUrl,
    thumbnailUrl,
    slides,
    media: mediaList ?? [],
    caption: row.caption ?? "",
    description: row.description ?? "",
    hashtags: parseHashtagsJson(row.hashtags_json),
    category: row.category || row.highlight_group || "Terbaru",
    author: row.author || "Ahmad Farel",
    publishedAt: row.published_at,
    status: resolvedStatus,
    importStatus: row.import_status ?? "idle",
    importError: row.import_error ?? null,
    linkedWorkId: row.linked_work_id ?? undefined,
    linkedWorkSlug: row.linked_work_slug ?? undefined,
    linkedWorkTitle: row.linked_work_title ?? undefined,
    highlightGroup: row.highlight_group ?? undefined,
    isPinned: Boolean(row.is_pinned),
    isVisible: Boolean(row.is_visible) && resolvedStatus === "published",
    isExample: Boolean(row.is_example),
    sortOrder: Number(row.sort_order ?? 0),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function getInstagramSettings(): InstagramSettings {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM instagram_settings WHERE id = 1")
    .get() as RawInstagramSettingsRow | undefined;
  return mapInstagramSettings(row);
}

export function getPublicFeedData(): {
  settings: InstagramSettings;
  posts: FeedPost[];
} {
  const db = getDb();
  const settings = getInstagramSettings();

  const whereClause = settings.show_examples
    ? "p.is_visible = 1 AND p.status = 'published'"
    : "p.is_visible = 1 AND p.status = 'published' AND p.is_example = 0";

  const rows = db
    .prepare(
      `SELECT
        p.*,
        CASE WHEN w.publication_status = 'published' THEN w.slug ELSE NULL END AS linked_work_slug,
        CASE WHEN w.publication_status = 'published' THEN w.title ELSE NULL END AS linked_work_title,
        CASE WHEN w.publication_status = 'published' THEN w.content_type ELSE NULL END AS linked_work_content_type
       FROM instagram_posts p
       LEFT JOIN works w ON w.id = p.linked_work_id
       WHERE ${whereClause}
       ORDER BY p.is_pinned DESC, p.sort_order ASC, p.published_at DESC`
    )
    .all() as RawInstagramPostRow[];

  const mediaMap = loadMediaMapForContents(rows.map((r) => r.id));

  return {
    settings,
    posts: rows.map((r) => mapFeedPost(r, mediaMap.get(r.id))),
  };
}

export function getPublicFeedPage(params: {
  page?: number;
  limit?: number;
  tab?: string;
}): {
  posts: FeedPost[];
  page: number;
  limit: number;
  total: number;
  hasMore: boolean;
} {
  const db = getDb();
  const settings = getInstagramSettings();
  const page = Math.max(1, params.page ?? 1);
  const limit = Math.min(24, Math.max(1, params.limit ?? 6));
  const offset = (page - 1) * limit;

  const conditions = ["p.is_visible = 1", "p.status = 'published'"];
  if (!settings.show_examples) {
    conditions.push("p.is_example = 0");
  }

  switch (params.tab) {
    case "post":
      conditions.push("p.media_type = 'IMAGE'");
      break;
    case "reels":
      conditions.push("p.media_type = 'VIDEO'");
      break;
    case "carousel":
      conditions.push("p.media_type = 'CAROUSEL_ALBUM'");
      break;
    case "quote":
      conditions.push("p.media_type = 'QUOTE'");
      break;
    default:
      break;
  }

  const whereSql = conditions.join(" AND ");
  const total = Number(
    (
      db
        .prepare(`SELECT COUNT(*) AS cnt FROM instagram_posts p WHERE ${whereSql}`)
        .get() as { cnt: number }
    ).cnt
  );

  const rows = db
    .prepare(
      `SELECT
        p.*,
        CASE WHEN w.publication_status = 'published' THEN w.slug ELSE NULL END AS linked_work_slug,
        CASE WHEN w.publication_status = 'published' THEN w.title ELSE NULL END AS linked_work_title,
        CASE WHEN w.publication_status = 'published' THEN w.content_type ELSE NULL END AS linked_work_content_type
       FROM instagram_posts p
       LEFT JOIN works w ON w.id = p.linked_work_id
       WHERE ${whereSql}
       ORDER BY p.is_pinned DESC, p.sort_order ASC, p.published_at DESC
       LIMIT ? OFFSET ?`
    )
    .all(limit, offset) as RawInstagramPostRow[];

  const mediaMap = loadMediaMapForContents(rows.map((r) => r.id));

  return {
    posts: rows.map((r) => mapFeedPost(r, mediaMap.get(r.id))),
    page,
    limit,
    total,
    hasMore: offset + rows.length < total,
  };
}

export function getAdminFeedPosts(): FeedPost[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT
        p.*,
        w.slug AS linked_work_slug,
        w.title AS linked_work_title,
        w.content_type AS linked_work_content_type
       FROM instagram_posts p
       LEFT JOIN works w ON w.id = p.linked_work_id
       ORDER BY p.is_pinned DESC, p.sort_order ASC, p.published_at DESC`
    )
    .all() as RawInstagramPostRow[];

  const mediaMap = loadMediaMapForContents(rows.map((r) => r.id));
  return rows.map((r) => mapFeedPost(r, mediaMap.get(r.id)));
}

export function getAdminFeedStats(): FeedDashboardStats {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN status = 'published' AND is_visible = 1 THEN 1 ELSE 0 END) AS published,
        SUM(CASE WHEN status = 'draft' OR is_visible = 0 THEN 1 ELSE 0 END) AS draft,
        SUM(CASE WHEN source_type IN ('instagram_import', 'instagram_sync') AND import_status = 'imported' THEN 1 ELSE 0 END) AS imported,
        SUM(CASE WHEN import_status = 'failed' THEN 1 ELSE 0 END) AS failed
       FROM instagram_posts`
    )
    .get() as {
    total: number;
    published: number | null;
    draft: number | null;
    imported: number | null;
    failed: number | null;
  };

  return {
    total: Number(row.total ?? 0),
    published: Number(row.published ?? 0),
    draft: Number(row.draft ?? 0),
    imported: Number(row.imported ?? 0),
    failed: Number(row.failed ?? 0),
  };
}

export function saveInstagramSettingsRecord(input: {
  username: string;
  profile_url: string;
  bio: string;
  avatar_url: string | null;
  show_examples: boolean;
  hide_empty_categories: boolean;
}): void {
  const db = getDb();
  const now = new Date().toISOString();
  const existing = db
    .prepare("SELECT avatar_url FROM instagram_settings WHERE id = 1")
    .get() as { avatar_url: string | null } | undefined;

  db.prepare(
    `INSERT INTO instagram_settings (
      id, username, profile_url, bio, avatar_url,
      show_examples, hide_empty_categories, updated_at
    ) VALUES (1, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      username = excluded.username,
      profile_url = excluded.profile_url,
      bio = excluded.bio,
      avatar_url = excluded.avatar_url,
      show_examples = excluded.show_examples,
      hide_empty_categories = excluded.hide_empty_categories,
      updated_at = excluded.updated_at`
  ).run(
    input.username,
    input.profile_url,
    input.bio,
    input.avatar_url,
    input.show_examples ? 1 : 0,
    input.hide_empty_categories ? 1 : 0,
    now
  );

  if (existing?.avatar_url && existing.avatar_url !== input.avatar_url) {
    deleteLocalUploadByUrl(existing.avatar_url);
  }
}

export function recordInstagramSyncMeta(syncedCount: number): void {
  const db = getDb();
  const now = new Date().toISOString();
  db.prepare(
    `UPDATE instagram_settings
     SET last_synced_at = ?, last_sync_count = ?, updated_at = ?
     WHERE id = 1`
  ).run(now, syncedCount, now);
}

function syncContentMediaRows(
  contentId: string,
  slides: FeedSlide[],
  now: string
): void {
  const db = getDb();
  db.prepare("DELETE FROM content_media WHERE content_id = ?").run(contentId);

  const insertMedia = db.prepare(
    `INSERT INTO content_media (
      media_id, content_id, media_type, media_url, thumbnail_url,
      width, height, slide_order, alt_text, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  slides.forEach((slide, idx) => {
    const mediaUrl = slide.videoUrl || slide.imageUrl;
    if (!mediaUrl) return;
    insertMedia.run(
      crypto.randomUUID(),
      contentId,
      slide.videoUrl ? "video" : "image",
      mediaUrl,
      slide.thumbnailUrl ?? slide.videoPosterUrl ?? slide.imageUrl ?? null,
      slide.width ?? null,
      slide.height ?? null,
      idx,
      slide.alt || `Media ${idx + 1}`,
      now
    );
  });
}

export function saveFeedPostRecord(input: {
  id?: string;
  title?: string;
  slug?: string | null;
  source: FeedSource;
  sourceType?: FeedSourceType;
  sourceUrl?: string | null;
  embedHtml?: string | null;
  instagramMediaId?: string | null;
  instagramShortcode?: string | null;
  instagramType?: FeedInstagramType | null;
  permalink?: string | null;
  mediaType: FeedMediaType;
  contentType?: ContentType;
  feedContentType?: FeedUnifiedContentType;
  accent?: FeedAccent | null;
  coverImageUrl?: string | null;
  thumbnailUrl?: string | null;
  slides: FeedSlide[];
  caption: string;
  description?: string;
  hashtags?: string[];
  category?: string;
  author?: string;
  publishedAt: string;
  status?: PublicationStatus;
  importStatus?: FeedImportStatus;
  importError?: string | null;
  linkedWorkId?: string | null;
  highlightGroup?: FeedHighlightGroup | null;
  isPinned: boolean;
  isVisible: boolean;
  isExample?: boolean;
  sortOrder?: number;
  upsertBySourceUrl?: boolean;
}): FeedPost {
  const db = getDb();
  const now = new Date().toISOString();
  const slidesJson = JSON.stringify(input.slides);
  const resolvedSourceType: FeedSourceType =
    input.sourceType ??
    (input.source === "graph-api"
      ? "instagram_sync"
      : input.source === "instagram-url"
        ? "instagram_import"
        : "manual");
  const resolvedContentType: ContentType =
    input.contentType ??
    (input.highlightGroup === "Puisi"
      ? "poetry"
      : input.highlightGroup === "Novel"
        ? "novel"
        : "quote");
  const resolvedFeedContentType: FeedUnifiedContentType =
    input.feedContentType ??
    (input.mediaType === "VIDEO"
      ? "reel"
      : input.mediaType === "CAROUSEL_ALBUM"
        ? "carousel"
        : resolvedContentType);
  const resolvedStatus: PublicationStatus =
    input.status ?? (input.isVisible ? "published" : "draft");
  const resolvedVisible = resolvedStatus === "published" && input.isVisible;
  const resolvedSourceUrl =
    (input.sourceUrl ?? input.permalink ?? "").trim() || null;
  const resolvedTitle = (input.title ?? "").trim();
  const resolvedSlug =
    input.slug?.trim() ||
    (resolvedTitle ? `${slugify(resolvedTitle)}-${crypto.randomBytes(2).toString("hex")}` : null);
  const resolvedCategory =
    (input.category ?? input.highlightGroup ?? "Terbaru").trim() || "Terbaru";
  const resolvedThumb =
    input.thumbnailUrl ?? input.coverImageUrl ?? input.slides[0]?.thumbnailUrl ?? input.slides[0]?.imageUrl ?? null;
  const hashtagsJson = JSON.stringify(input.hashtags ?? []);
  const resolvedImportStatus: FeedImportStatus =
    input.importStatus ??
    (resolvedSourceType === "manual" ? "idle" : "imported");

  // Cek duplikasi URL sumber (idempotensi unique constraint)
  let targetId = input.id;
  if (!targetId && resolvedSourceUrl) {
    const dup = db
      .prepare("SELECT id FROM instagram_posts WHERE source_url = ?")
      .get(resolvedSourceUrl) as { id: string } | undefined;
    if (dup) {
      if (input.upsertBySourceUrl) {
        targetId = dup.id;
      } else {
        throw new Error(
          "URL postingan Instagram ini sudah pernah diimpor sebelumnya."
        );
      }
    }
  }

  if (targetId) {
    const existing = db
      .prepare(
        "SELECT cover_image_url, thumbnail_url, sort_order FROM instagram_posts WHERE id = ?"
      )
      .get(targetId) as
      | {
          cover_image_url: string | null;
          thumbnail_url: string | null;
          sort_order: number;
        }
      | undefined;

    if (!existing) {
      throw new Error("Postingan feed tidak ditemukan.");
    }

    const tx = db.transaction(() => {
      db.prepare(
        `UPDATE instagram_posts SET
          title = ?,
          slug = COALESCE(?, slug),
          source = ?,
          source_type = ?,
          source_url = ?,
          embed_html = COALESCE(?, embed_html),
          instagram_media_id = COALESCE(?, instagram_media_id),
          instagram_shortcode = COALESCE(?, instagram_shortcode),
          instagram_type = COALESCE(?, instagram_type),
          permalink = ?,
          media_type = ?,
          content_type = ?,
          feed_content_type = ?,
          accent = ?,
          cover_image_url = ?,
          thumbnail_url = ?,
          slides_json = ?,
          caption = ?,
          description = ?,
          hashtags_json = ?,
          category = ?,
          author = ?,
          published_at = ?,
          status = ?,
          import_status = ?,
          import_error = ?,
          linked_work_id = ?,
          highlight_group = ?,
          is_pinned = ?,
          is_visible = ?,
          sort_order = ?,
          updated_at = ?
        WHERE id = ?`
      ).run(
        resolvedTitle,
        resolvedSlug,
        input.source,
        resolvedSourceType,
        resolvedSourceUrl,
        input.embedHtml ?? null,
        input.instagramMediaId ?? null,
        input.instagramShortcode ?? null,
        input.instagramType ?? null,
        resolvedSourceUrl,
        input.mediaType,
        resolvedContentType,
        resolvedFeedContentType,
        input.accent ?? "terracotta",
        input.coverImageUrl ?? null,
        resolvedThumb,
        slidesJson,
        input.caption,
        input.description ?? "",
        hashtagsJson,
        resolvedCategory,
        input.author ?? "Ahmad Farel",
        input.publishedAt,
        resolvedStatus,
        resolvedImportStatus,
        input.importError ?? null,
        input.linkedWorkId ?? null,
        input.highlightGroup ?? null,
        input.isPinned ? 1 : 0,
        resolvedVisible ? 1 : 0,
        typeof input.sortOrder === "number" ? input.sortOrder : existing.sort_order,
        now,
        targetId
      );

      syncContentMediaRows(targetId!, input.slides, now);
    });
    tx();

    if (
      existing.cover_image_url &&
      existing.cover_image_url !== input.coverImageUrl
    ) {
      deleteLocalUploadByUrl(existing.cover_image_url);
    }

    const updated = db
      .prepare("SELECT * FROM instagram_posts WHERE id = ?")
      .get(targetId) as RawInstagramPostRow;
    const mediaMap = loadMediaMapForContents([targetId]);
    return mapFeedPost(updated, mediaMap.get(targetId));
  }

  const minRow = db
    .prepare("SELECT MIN(sort_order) AS min_order FROM instagram_posts")
    .get() as { min_order: number | null } | undefined;
  const nextOrder =
    typeof input.sortOrder === "number"
      ? input.sortOrder
      : minRow?.min_order !== null && minRow?.min_order !== undefined
        ? Number(minRow.min_order) - 1
        : 0;
  const newId = crypto.randomUUID();

  const tx = db.transaction(() => {
    db.prepare(
      `INSERT INTO instagram_posts (
        id, title, slug, source, source_type, source_url, embed_html,
        instagram_media_id, instagram_shortcode, instagram_type, permalink,
        media_type, content_type, feed_content_type, accent,
        cover_image_url, thumbnail_url, slides_json, caption, description,
        hashtags_json, category, author, published_at, status,
        import_status, import_error, linked_work_id, highlight_group,
        is_pinned, is_visible, is_example, sort_order, created_at, updated_at
      ) VALUES (
        ?, ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?,
        ?, ?, ?, ?,
        ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?,
        ?, ?, ?, ?,
        ?, ?, ?, ?, ?, ?
      )`
    ).run(
      newId,
      resolvedTitle,
      resolvedSlug,
      input.source,
      resolvedSourceType,
      resolvedSourceUrl,
      input.embedHtml ?? null,
      input.instagramMediaId ?? null,
      input.instagramShortcode ?? null,
      input.instagramType ?? null,
      resolvedSourceUrl,
      input.mediaType,
      resolvedContentType,
      resolvedFeedContentType,
      input.accent ?? "terracotta",
      input.coverImageUrl ?? null,
      resolvedThumb,
      slidesJson,
      input.caption,
      input.description ?? "",
      hashtagsJson,
      resolvedCategory,
      input.author ?? "Ahmad Farel",
      input.publishedAt,
      resolvedStatus,
      resolvedImportStatus,
      input.importError ?? null,
      input.linkedWorkId ?? null,
      input.highlightGroup ?? null,
      input.isPinned ? 1 : 0,
      resolvedVisible ? 1 : 0,
      input.isExample ? 1 : 0,
      nextOrder,
      now,
      now
    );

    syncContentMediaRows(newId, input.slides, now);
  });
  tx();

  const created = db
    .prepare("SELECT * FROM instagram_posts WHERE id = ?")
    .get(newId) as RawInstagramPostRow;
  const mediaMap = loadMediaMapForContents([newId]);
  return mapFeedPost(created, mediaMap.get(newId));
}

export function upsertGraphFeedPostRecord(input: {
  instagramMediaId: string;
  instagramShortcode?: string | null;
  instagramType?: FeedInstagramType | null;
  permalink?: string | null;
  mediaType: FeedMediaType;
  coverImageUrl?: string | null;
  thumbnailUrl?: string | null;
  slides: FeedSlide[];
  caption: string;
  publishedAt: string;
}): "created" | "skipped" {
  const db = getDb();
  const existing = db
    .prepare(
      `SELECT id FROM instagram_posts
       WHERE instagram_media_id = ?
          OR (source_url IS NOT NULL AND source_url = ?)`
    )
    .get(input.instagramMediaId, input.permalink ?? "") as
    | { id: string }
    | undefined;

  // Idempoten: media yang sudah pernah diimpor tidak diduplikasi & tidak menimpa kurasi admin
  if (existing) {
    return "skipped";
  }

  const titleFromCaption = input.caption
    .replace(/#[\w\u00C0-\u024F]+/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);

  // Media hasil sync baru masuk sebagai DRAFT agar melewati manual approval admin sebelum publish
  saveFeedPostRecord({
    title: titleFromCaption || "Sinkronisasi Instagram",
    source: "graph-api",
    sourceType: "instagram_sync",
    sourceUrl: input.permalink ?? null,
    instagramMediaId: input.instagramMediaId,
    instagramShortcode: input.instagramShortcode ?? null,
    instagramType: input.instagramType ?? null,
    permalink: input.permalink ?? null,
    mediaType: input.mediaType,
    contentType: "quote",
    feedContentType:
      input.mediaType === "VIDEO"
        ? "reel"
        : input.mediaType === "CAROUSEL_ALBUM"
          ? "carousel"
          : "quote",
    accent: "terracotta",
    coverImageUrl: input.coverImageUrl ?? null,
    thumbnailUrl: input.thumbnailUrl ?? input.coverImageUrl ?? null,
    slides: input.slides,
    caption: input.caption,
    publishedAt: input.publishedAt,
    status: "draft",
    importStatus: "imported",
    linkedWorkId: null,
    highlightGroup: "Terbaru",
    category: "Terbaru",
    isPinned: false,
    isVisible: false,
    isExample: false,
    upsertBySourceUrl: true,
  });

  return "created";
}

export function setFeedPostStatusRecord(
  id: string,
  status: PublicationStatus
): void {
  const db = getDb();
  const isVisible = status === "published" ? 1 : 0;
  db.prepare(
    "UPDATE instagram_posts SET status = ?, is_visible = ?, updated_at = ? WHERE id = ?"
  ).run(status, isVisible, new Date().toISOString(), id);
}

export function getAdminFeedPostById(id: string): FeedPost | null {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT p.*, w.slug AS linked_work_slug, w.title AS linked_work_title
       FROM instagram_posts p
       LEFT JOIN works w ON w.id = p.linked_work_id
       WHERE p.id = ?`
    )
    .get(id) as RawInstagramPostRow | undefined;
  if (!row) return null;
  const mediaMap = loadMediaMapForContents([row.id]);
  return mapFeedPost(row, mediaMap.get(row.id));
}

export function deleteFeedPostRecord(id: string): void {
  const db = getDb();
  const existing = db
    .prepare("SELECT cover_image_url, slides_json FROM instagram_posts WHERE id = ?")
    .get(id) as
    | { cover_image_url: string | null; slides_json: string }
    | undefined;

  db.prepare("DELETE FROM instagram_posts WHERE id = ?").run(id);

  if (existing?.cover_image_url) {
    deleteLocalUploadByUrl(existing.cover_image_url);
  }
  if (existing?.slides_json) {
    for (const slide of parseSlidesJson(existing.slides_json)) {
      if (slide.imageUrl && slide.imageUrl !== existing.cover_image_url) {
        deleteLocalUploadByUrl(slide.imageUrl);
      }
    }
  }
}

export function togglePinFeedPostRecord(id: string, isPinned: boolean): void {
  const db = getDb();
  db.prepare(
    "UPDATE instagram_posts SET is_pinned = ?, updated_at = ? WHERE id = ?"
  ).run(isPinned ? 1 : 0, new Date().toISOString(), id);
}

export function toggleVisibleFeedPostRecord(
  id: string,
  isVisible: boolean
): void {
  const db = getDb();
  db.prepare(
    "UPDATE instagram_posts SET is_visible = ?, status = ?, updated_at = ? WHERE id = ?"
  ).run(
    isVisible ? 1 : 0,
    isVisible ? "published" : "draft",
    new Date().toISOString(),
    id
  );
}

export function reorderFeedPostsRecord(orderedIds: string[]): void {
  const db = getDb();
  const now = new Date().toISOString();
  const tx = db.transaction(() => {
    const stmt = db.prepare(
      "UPDATE instagram_posts SET sort_order = ?, updated_at = ? WHERE id = ?"
    );
    for (let i = 0; i < orderedIds.length; i += 1) {
      stmt.run(i + 1, now, orderedIds[i]);
    }
  });
  tx();
}

export function setAllExamplePostsVisibilityRecord(show: boolean): void {
  const db = getDb();
  const now = new Date().toISOString();
  const tx = db.transaction(() => {
    db.prepare(
      "UPDATE instagram_settings SET show_examples = ?, updated_at = ? WHERE id = 1"
    ).run(show ? 1 : 0, now);
    db.prepare(
      "UPDATE instagram_posts SET is_visible = ?, updated_at = ? WHERE is_example = 1"
    ).run(show ? 1 : 0, now);
  });
  tx();
}
