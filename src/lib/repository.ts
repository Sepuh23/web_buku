import crypto from "crypto";
import { getDb } from "@/lib/db";
import { deleteLocalUploadByUrl } from "@/lib/uploads";
import {
  DEFAULT_INSTAGRAM_SETTINGS,
  DEFAULT_SITE_SETTINGS,
  type Category,
  type Chapter,
  type ContactMessage,
  type FeedAccent,
  type FeedHighlightGroup,
  type FeedInstagramType,
  type FeedMediaType,
  type FeedPost,
  type FeedSlide,
  type FeedSource,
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
  const chapters = db
    .prepare(
      `SELECT * FROM chapters
       WHERE work_id = ? AND publication_status = 'published'
       ORDER BY chapter_order ASC, created_at ASC`
    )
    .all(row.id) as Chapter[];

  return { work, chapters };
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
        input.publication_status,
        input.story_status,
        input.is_featured ? 1 : 0,
        input.featured_order,
        input.is_sample ? 1 : 0,
        input.is_poetry_format ? 1 : 0,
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
        publication_status, story_status, is_featured, featured_order,
        is_sample, is_poetry_format, published_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      newId,
      input.title,
      input.slug,
      input.synopsis,
      input.content_html,
      input.cover_url,
      input.category_id,
      input.publication_status,
      input.story_status,
      input.is_featured ? 1 : 0,
      input.featured_order,
      input.is_sample ? 1 : 0,
      input.is_poetry_format ? 1 : 0,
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
  title: string;
  slug: string;
  content_html: string;
  publication_status: PublicationStatus;
}): Chapter {
  const db = getDb();
  const now = new Date().toISOString();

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
        title = ?,
        slug = ?,
        content_html = ?,
        publication_status = ?,
        published_at = ?,
        updated_at = ?
      WHERE id = ? AND work_id = ?`
    ).run(
      input.title,
      input.slug,
      input.content_html,
      input.publication_status,
      publishedAt,
      now,
      input.id,
      input.work_id
    );

    return db
      .prepare("SELECT * FROM chapters WHERE id = ?")
      .get(input.id) as Chapter;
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
      id, work_id, title, slug, content_html, chapter_order,
      publication_status, published_at, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    newId,
    input.work_id,
    input.title,
    input.slug,
    input.content_html,
    nextOrder,
    input.publication_status,
    publishedAt,
    now,
    now
  );

  return db
    .prepare("SELECT * FROM chapters WHERE id = ?")
    .get(newId) as Chapter;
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
  source: FeedSource;
  instagram_media_id: string | null;
  instagram_shortcode: string | null;
  instagram_type: FeedInstagramType | null;
  permalink: string | null;
  media_type: FeedMediaType;
  accent: FeedAccent | null;
  cover_image_url: string | null;
  slides_json: string;
  caption: string;
  published_at: string;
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
        videoPosterUrl:
          typeof s.videoPosterUrl === "string" && s.videoPosterUrl
            ? s.videoPosterUrl
            : undefined,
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

function mapFeedPost(row: RawInstagramPostRow): FeedPost {
  return {
    id: row.id,
    source: row.source,
    instagramMediaId: row.instagram_media_id ?? undefined,
    instagramShortcode: row.instagram_shortcode ?? undefined,
    instagramType: row.instagram_type ?? undefined,
    permalink: row.permalink ?? undefined,
    mediaType: row.media_type,
    accent: row.accent ?? "terracotta",
    coverImageUrl: row.cover_image_url ?? undefined,
    slides: parseSlidesJson(row.slides_json),
    caption: row.caption ?? "",
    publishedAt: row.published_at,
    linkedWorkId: row.linked_work_id ?? undefined,
    linkedWorkSlug: row.linked_work_slug ?? undefined,
    linkedWorkTitle: row.linked_work_title ?? undefined,
    highlightGroup: row.highlight_group ?? undefined,
    isPinned: Boolean(row.is_pinned),
    isVisible: Boolean(row.is_visible),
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
    ? "p.is_visible = 1"
    : "p.is_visible = 1 AND p.is_example = 0";

  const rows = db
    .prepare(
      `SELECT
        p.*,
        CASE WHEN w.publication_status = 'published' THEN w.slug ELSE NULL END AS linked_work_slug,
        CASE WHEN w.publication_status = 'published' THEN w.title ELSE NULL END AS linked_work_title
       FROM instagram_posts p
       LEFT JOIN works w ON w.id = p.linked_work_id
       WHERE ${whereClause}
       ORDER BY p.is_pinned DESC, p.sort_order ASC, p.published_at DESC`
    )
    .all() as RawInstagramPostRow[];

  return {
    settings,
    posts: rows.map(mapFeedPost),
  };
}

export function getAdminFeedPosts(): FeedPost[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT
        p.*,
        w.slug AS linked_work_slug,
        w.title AS linked_work_title
       FROM instagram_posts p
       LEFT JOIN works w ON w.id = p.linked_work_id
       ORDER BY p.is_pinned DESC, p.sort_order ASC, p.published_at DESC`
    )
    .all() as RawInstagramPostRow[];

  return rows.map(mapFeedPost);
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

export function saveFeedPostRecord(input: {
  id?: string;
  source: FeedSource;
  instagramMediaId?: string | null;
  instagramShortcode?: string | null;
  instagramType?: FeedInstagramType | null;
  permalink?: string | null;
  mediaType: FeedMediaType;
  accent?: FeedAccent | null;
  coverImageUrl?: string | null;
  slides: FeedSlide[];
  caption: string;
  publishedAt: string;
  linkedWorkId?: string | null;
  highlightGroup?: FeedHighlightGroup | null;
  isPinned: boolean;
  isVisible: boolean;
  isExample?: boolean;
}): FeedPost {
  const db = getDb();
  const now = new Date().toISOString();
  const slidesJson = JSON.stringify(input.slides);

  if (input.id) {
    const existing = db
      .prepare("SELECT cover_image_url, slides_json FROM instagram_posts WHERE id = ?")
      .get(input.id) as
      | { cover_image_url: string | null; slides_json: string }
      | undefined;

    if (!existing) {
      throw new Error("Postingan feed tidak ditemukan.");
    }

    db.prepare(
      `UPDATE instagram_posts SET
        source = ?,
        instagram_media_id = ?,
        instagram_shortcode = ?,
        instagram_type = ?,
        permalink = ?,
        media_type = ?,
        accent = ?,
        cover_image_url = ?,
        slides_json = ?,
        caption = ?,
        published_at = ?,
        linked_work_id = ?,
        highlight_group = ?,
        is_pinned = ?,
        is_visible = ?,
        updated_at = ?
      WHERE id = ?`
    ).run(
      input.source,
      input.instagramMediaId ?? null,
      input.instagramShortcode ?? null,
      input.instagramType ?? null,
      input.permalink ?? null,
      input.mediaType,
      input.accent ?? "terracotta",
      input.coverImageUrl ?? null,
      slidesJson,
      input.caption,
      input.publishedAt,
      input.linkedWorkId ?? null,
      input.highlightGroup ?? null,
      input.isPinned ? 1 : 0,
      input.isVisible ? 1 : 0,
      now,
      input.id
    );

    if (
      existing.cover_image_url &&
      existing.cover_image_url !== input.coverImageUrl
    ) {
      deleteLocalUploadByUrl(existing.cover_image_url);
    }

    const updated = db
      .prepare("SELECT * FROM instagram_posts WHERE id = ?")
      .get(input.id) as RawInstagramPostRow;
    return mapFeedPost(updated);
  }

  const minRow = db
    .prepare("SELECT MIN(sort_order) AS min_order FROM instagram_posts")
    .get() as { min_order: number | null } | undefined;
  const nextOrder =
    minRow?.min_order !== null && minRow?.min_order !== undefined
      ? Number(minRow.min_order) - 1
      : 0;
  const newId = crypto.randomUUID();

  db.prepare(
    `INSERT INTO instagram_posts (
      id, source, instagram_media_id, instagram_shortcode, instagram_type,
      permalink, media_type, accent, cover_image_url, slides_json, caption,
      published_at, linked_work_id, highlight_group, is_pinned, is_visible,
      is_example, sort_order, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    newId,
    input.source,
    input.instagramMediaId ?? null,
    input.instagramShortcode ?? null,
    input.instagramType ?? null,
    input.permalink ?? null,
    input.mediaType,
    input.accent ?? "terracotta",
    input.coverImageUrl ?? null,
    slidesJson,
    input.caption,
    input.publishedAt,
    input.linkedWorkId ?? null,
    input.highlightGroup ?? null,
    input.isPinned ? 1 : 0,
    input.isVisible ? 1 : 0,
    input.isExample ? 1 : 0,
    nextOrder,
    now,
    now
  );

  const created = db
    .prepare("SELECT * FROM instagram_posts WHERE id = ?")
    .get(newId) as RawInstagramPostRow;
  return mapFeedPost(created);
}

export function upsertGraphFeedPostRecord(input: {
  instagramMediaId: string;
  instagramShortcode?: string | null;
  instagramType?: FeedInstagramType | null;
  permalink?: string | null;
  mediaType: FeedMediaType;
  coverImageUrl?: string | null;
  slides: FeedSlide[];
  caption: string;
  publishedAt: string;
}): void {
  const db = getDb();
  const now = new Date().toISOString();
  const existing = db
    .prepare("SELECT id, cover_image_url FROM instagram_posts WHERE instagram_media_id = ?")
    .get(input.instagramMediaId) as
    | { id: string; cover_image_url: string | null }
    | undefined;

  if (existing) {
    db.prepare(
      `UPDATE instagram_posts SET
        permalink = COALESCE(?, permalink),
        media_type = ?,
        cover_image_url = COALESCE(?, cover_image_url),
        slides_json = CASE WHEN ? != '[]' THEN ? ELSE slides_json END,
        caption = ?,
        published_at = ?,
        updated_at = ?
      WHERE id = ?`
    ).run(
      input.permalink ?? null,
      input.mediaType,
      input.coverImageUrl ?? null,
      JSON.stringify(input.slides),
      JSON.stringify(input.slides),
      input.caption,
      input.publishedAt,
      now,
      existing.id
    );
    return;
  }

  saveFeedPostRecord({
    source: "graph-api",
    instagramMediaId: input.instagramMediaId,
    instagramShortcode: input.instagramShortcode ?? null,
    instagramType: input.instagramType ?? null,
    permalink: input.permalink ?? null,
    mediaType: input.mediaType,
    accent: "terracotta",
    coverImageUrl: input.coverImageUrl ?? null,
    slides: input.slides,
    caption: input.caption,
    publishedAt: input.publishedAt,
    linkedWorkId: null,
    highlightGroup: "Terbaru",
    isPinned: false,
    isVisible: true,
    isExample: false,
  });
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
    "UPDATE instagram_posts SET is_visible = ?, updated_at = ? WHERE id = ?"
  ).run(isVisible ? 1 : 0, new Date().toISOString(), id);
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
