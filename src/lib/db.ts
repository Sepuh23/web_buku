import crypto from "crypto";
import fs from "fs";
import path from "path";
import Database from "better-sqlite3";
import {
  DEFAULT_INSTAGRAM_SETTINGS,
  DEFAULT_SITE_SETTINGS,
} from "@/types/database";
import { INITIAL_INSTAGRAM_EXAMPLES } from "@/lib/instagram-examples";

const RAW_DB_PATH =
  process.env.SQLITE_DB_PATH?.trim() ||
  path.join(process.cwd(), "data", "suka-cerita.db");

export const DB_PATH = path.isAbsolute(RAW_DB_PATH)
  ? RAW_DB_PATH
  : path.resolve(/*turbopackIgnore: true*/ process.cwd(), RAW_DB_PATH);

declare global {
  var __sukaCeritaSqliteDb: Database.Database | undefined;
}

const DEFAULT_CATEGORIES = [
  {
    name: "Cerpen",
    slug: "cerpen",
    description: "Kisah pendek pilihan untuk dibaca dalam satu duduk.",
    supports_chapters: 0,
    sort_order: 1,
  },
  {
    name: "Novel",
    slug: "novel",
    description: "Kisah panjang bersambung yang tersusun dalam beberapa bab.",
    supports_chapters: 1,
    sort_order: 2,
  },
  {
    name: "Puisi",
    slug: "puisi",
    description: "Rangkaian bait dan larik yang menjaga irama serta jeda.",
    supports_chapters: 0,
    sort_order: 3,
  },
  {
    name: "Buku",
    slug: "buku",
    description: "Kumpulan tulisan, esai, atau buku lengkap berbab.",
    supports_chapters: 1,
    sort_order: 4,
  },
] as const;

export function initSchema(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE CHECK (length(trim(name)) BETWEEN 1 AND 80),
      slug TEXT NOT NULL UNIQUE CHECK (length(trim(slug)) BETWEEN 1 AND 100),
      description TEXT NOT NULL DEFAULT '',
      supports_chapters INTEGER NOT NULL DEFAULT 0 CHECK (supports_chapters IN (0, 1)),
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS genres (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE CHECK (length(trim(name)) BETWEEN 1 AND 80),
      slug TEXT NOT NULL UNIQUE CHECK (length(trim(slug)) BETWEEN 1 AND 100),
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS tags (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE CHECK (length(trim(name)) BETWEEN 1 AND 80),
      slug TEXT NOT NULL UNIQUE CHECK (length(trim(slug)) BETWEEN 1 AND 100),
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS works (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 200),
      slug TEXT NOT NULL UNIQUE CHECK (length(trim(slug)) BETWEEN 1 AND 220),
      synopsis TEXT NOT NULL DEFAULT '',
      content_html TEXT NOT NULL DEFAULT '',
      cover_url TEXT,
      category_id TEXT NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
      content_type TEXT NOT NULL DEFAULT 'short_story'
        CHECK (content_type IN ('quote', 'short_story', 'novel', 'poetry')),
      publication_status TEXT NOT NULL DEFAULT 'draft'
        CHECK (publication_status IN ('draft', 'published')),
      story_status TEXT NOT NULL DEFAULT 'completed'
        CHECK (story_status IN ('ongoing', 'completed')),
      is_featured INTEGER NOT NULL DEFAULT 0 CHECK (is_featured IN (0, 1)),
      featured_order INTEGER NOT NULL DEFAULT 0,
      is_sample INTEGER NOT NULL DEFAULT 0 CHECK (is_sample IN (0, 1)),
      is_poetry_format INTEGER NOT NULL DEFAULT 0 CHECK (is_poetry_format IN (0, 1)),
      published_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS works_category_id_idx
      ON works (category_id);

    CREATE INDEX IF NOT EXISTS works_published_list_idx
      ON works (publication_status, published_at DESC, created_at DESC);

    CREATE INDEX IF NOT EXISTS works_featured_idx
      ON works (publication_status, is_featured, featured_order ASC, published_at DESC);

    CREATE TABLE IF NOT EXISTS work_genres (
      work_id TEXT NOT NULL REFERENCES works(id) ON DELETE CASCADE,
      genre_id TEXT NOT NULL REFERENCES genres(id) ON DELETE CASCADE,
      PRIMARY KEY (work_id, genre_id)
    );

    CREATE INDEX IF NOT EXISTS work_genres_genre_id_idx
      ON work_genres (genre_id);

    CREATE TABLE IF NOT EXISTS work_tags (
      work_id TEXT NOT NULL REFERENCES works(id) ON DELETE CASCADE,
      tag_id TEXT NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
      PRIMARY KEY (work_id, tag_id)
    );

    CREATE INDEX IF NOT EXISTS work_tags_tag_id_idx
      ON work_tags (tag_id);

    CREATE TABLE IF NOT EXISTS chapters (
      id TEXT PRIMARY KEY,
      work_id TEXT NOT NULL REFERENCES works(id) ON DELETE CASCADE,
      part_title TEXT NOT NULL DEFAULT '',
      title TEXT NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 200),
      slug TEXT NOT NULL CHECK (length(trim(slug)) BETWEEN 1 AND 220),
      content_html TEXT NOT NULL DEFAULT '',
      chapter_order INTEGER NOT NULL DEFAULT 1,
      publication_status TEXT NOT NULL DEFAULT 'draft'
        CHECK (publication_status IN ('draft', 'published')),
      published_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE (work_id, slug)
    );

    CREATE INDEX IF NOT EXISTS chapters_work_id_order_idx
      ON chapters (work_id, chapter_order ASC);

    CREATE INDEX IF NOT EXISTS chapters_published_idx
      ON chapters (work_id, publication_status, chapter_order ASC);

    CREATE TABLE IF NOT EXISTS site_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      site_name TEXT NOT NULL DEFAULT 'Suka Cerita',
      author_name TEXT NOT NULL DEFAULT 'Ahmad Farel',
      logo_url TEXT,
      hero_eyebrow TEXT NOT NULL DEFAULT 'Katalog & Ruang Baca Online',
      hero_title TEXT NOT NULL DEFAULT 'Suka Cerita',
      hero_subtitle TEXT NOT NULL DEFAULT 'Kumpulan cerpen, novel, puisi, dan buku karya Ahmad Farel. Pilih satu sampul dari rak dan nikmati ruang baca yang hangat dan tenang.',
      hero_cta_text TEXT NOT NULL DEFAULT 'Jelajahi Katalog',
      about_title TEXT NOT NULL DEFAULT 'Tentang Penulis',
      about_content_html TEXT NOT NULL DEFAULT '',
      about_photo_url TEXT,
      contact_title TEXT NOT NULL DEFAULT 'Kontak',
      contact_intro TEXT NOT NULL DEFAULT '',
      contact_email TEXT NOT NULL DEFAULT '',
      social_links TEXT NOT NULL DEFAULT '[]',
      footer_note TEXT NOT NULL DEFAULT 'Seluruh karya tulis di situs ini merupakan hak cipta Ahmad Farel.',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS contact_messages (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 120),
      email TEXT NOT NULL CHECK (length(trim(email)) BETWEEN 3 AND 200),
      subject TEXT NOT NULL CHECK (length(trim(subject)) BETWEEN 1 AND 200),
      message TEXT NOT NULL CHECK (length(trim(message)) BETWEEN 1 AND 5000),
      is_read INTEGER NOT NULL DEFAULT 0 CHECK (is_read IN (0, 1)),
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS contact_messages_created_idx
      ON contact_messages (is_read ASC, created_at DESC);

    CREATE TABLE IF NOT EXISTS instagram_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      username TEXT NOT NULL DEFAULT '@sukacerita',
      profile_url TEXT NOT NULL DEFAULT '',
      bio TEXT NOT NULL DEFAULT '',
      avatar_url TEXT,
      show_examples INTEGER NOT NULL DEFAULT 1 CHECK (show_examples IN (0, 1)),
      hide_empty_categories INTEGER NOT NULL DEFAULT 0 CHECK (hide_empty_categories IN (0, 1)),
      last_synced_at TEXT,
      last_sync_count INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS instagram_posts (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL DEFAULT '',
      slug TEXT,
      source TEXT NOT NULL DEFAULT 'manual'
        CHECK (source IN ('graph-api', 'instagram-url', 'manual')),
      source_type TEXT NOT NULL DEFAULT 'manual'
        CHECK (source_type IN ('manual', 'instagram_import', 'instagram_sync')),
      source_url TEXT,
      embed_html TEXT,
      instagram_media_id TEXT UNIQUE,
      instagram_shortcode TEXT,
      instagram_type TEXT CHECK (instagram_type IS NULL OR instagram_type IN ('p', 'reel', 'tv')),
      permalink TEXT,
      media_type TEXT NOT NULL DEFAULT 'IMAGE'
        CHECK (media_type IN ('IMAGE', 'CAROUSEL_ALBUM', 'VIDEO', 'QUOTE')),
      content_type TEXT NOT NULL DEFAULT 'quote'
        CHECK (content_type IN ('quote', 'short_story', 'novel', 'poetry')),
      feed_content_type TEXT NOT NULL DEFAULT 'quote'
        CHECK (feed_content_type IN ('quote', 'carousel', 'reel', 'short_story', 'novel', 'poetry')),
      accent TEXT CHECK (accent IS NULL OR accent IN ('terracotta', 'slate', 'ochre')),
      cover_image_url TEXT,
      thumbnail_url TEXT,
      slides_json TEXT NOT NULL DEFAULT '[]',
      caption TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      hashtags_json TEXT NOT NULL DEFAULT '[]',
      category TEXT NOT NULL DEFAULT 'Terbaru',
      author TEXT NOT NULL DEFAULT 'Ahmad Farel',
      published_at TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'published'
        CHECK (status IN ('draft', 'published')),
      import_status TEXT NOT NULL DEFAULT 'idle'
        CHECK (import_status IN ('idle', 'imported', 'failed')),
      import_error TEXT,
      linked_work_id TEXT REFERENCES works(id) ON DELETE SET NULL,
      highlight_group TEXT CHECK (highlight_group IS NULL OR highlight_group IN ('Terbaru', 'Cerpen', 'Novel', 'Puisi', 'Catatan')),
      is_pinned INTEGER NOT NULL DEFAULT 0 CHECK (is_pinned IN (0, 1)),
      is_visible INTEGER NOT NULL DEFAULT 1 CHECK (is_visible IN (0, 1)),
      is_example INTEGER NOT NULL DEFAULT 0 CHECK (is_example IN (0, 1)),
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS instagram_posts_feed_idx
      ON instagram_posts (is_visible, is_pinned DESC, sort_order ASC, published_at DESC);

    CREATE TABLE IF NOT EXISTS content_media (
      media_id TEXT PRIMARY KEY,
      content_id TEXT NOT NULL REFERENCES instagram_posts(id) ON DELETE CASCADE,
      media_type TEXT NOT NULL DEFAULT 'image' CHECK (media_type IN ('image', 'video')),
      media_url TEXT NOT NULL,
      thumbnail_url TEXT,
      width INTEGER,
      height INTEGER,
      slide_order INTEGER NOT NULL DEFAULT 0,
      alt_text TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS content_media_content_order_idx
      ON content_media (content_id, slide_order ASC);

    CREATE TABLE IF NOT EXISTS instagram_import_cache (
      source_url TEXT PRIMARY KEY,
      payload_json TEXT NOT NULL,
      status_code TEXT NOT NULL DEFAULT 'ok',
      expires_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);

  // Migrasi aman non-destruktif untuk database SQLite yang sudah ada sebelumnya
  const worksCols = (
    db.prepare("PRAGMA table_info(works)").all() as Array<{ name: string }>
  ).map((c) => c.name);
  if (!worksCols.includes("content_type")) {
    db.exec(`
      ALTER TABLE works ADD COLUMN content_type TEXT NOT NULL DEFAULT 'short_story'
        CHECK (content_type IN ('quote', 'short_story', 'novel', 'poetry'));
      UPDATE works SET content_type = CASE
        WHEN is_poetry_format = 1 THEN 'poetry'
        WHEN category_id IN (SELECT id FROM categories WHERE slug = 'puisi') THEN 'poetry'
        WHEN category_id IN (SELECT id FROM categories WHERE slug IN ('novel', 'buku')) THEN 'novel'
        ELSE 'short_story'
      END;
    `);
  }

  const chapterCols = (
    db.prepare("PRAGMA table_info(chapters)").all() as Array<{ name: string }>
  ).map((c) => c.name);
  if (!chapterCols.includes("part_title")) {
    db.exec(
      `ALTER TABLE chapters ADD COLUMN part_title TEXT NOT NULL DEFAULT '';`
    );
  }

  const postCols = (
    db.prepare("PRAGMA table_info(instagram_posts)").all() as Array<{
      name: string;
    }>
  ).map((c) => c.name);
  if (!postCols.includes("content_type")) {
    db.exec(`
      ALTER TABLE instagram_posts ADD COLUMN content_type TEXT NOT NULL DEFAULT 'quote'
        CHECK (content_type IN ('quote', 'short_story', 'novel', 'poetry'));
      UPDATE instagram_posts SET content_type = CASE
        WHEN highlight_group = 'Puisi' THEN 'poetry'
        WHEN highlight_group = 'Novel' THEN 'novel'
        ELSE 'quote'
      END;
    `);
  }

  // Migrasi kolom Hybrid CMS Unified Content Architecture (aman & non-destruktif)
  const hybridMigrations: Array<{ col: string; sql: string }> = [
    { col: "title", sql: `ALTER TABLE instagram_posts ADD COLUMN title TEXT NOT NULL DEFAULT '';` },
    { col: "slug", sql: `ALTER TABLE instagram_posts ADD COLUMN slug TEXT;` },
    {
      col: "source_type",
      sql: `ALTER TABLE instagram_posts ADD COLUMN source_type TEXT NOT NULL DEFAULT 'manual' CHECK (source_type IN ('manual', 'instagram_import', 'instagram_sync'));
            UPDATE instagram_posts SET source_type = CASE
              WHEN source = 'graph-api' THEN 'instagram_sync'
              WHEN source = 'instagram-url' THEN 'instagram_import'
              ELSE 'manual'
            END;`,
    },
    {
      col: "source_url",
      sql: `ALTER TABLE instagram_posts ADD COLUMN source_url TEXT;
            UPDATE instagram_posts SET source_url = permalink WHERE permalink IS NOT NULL AND trim(permalink) != '';`,
    },
    { col: "embed_html", sql: `ALTER TABLE instagram_posts ADD COLUMN embed_html TEXT;` },
    { col: "description", sql: `ALTER TABLE instagram_posts ADD COLUMN description TEXT NOT NULL DEFAULT '';` },
    { col: "thumbnail_url", sql: `ALTER TABLE instagram_posts ADD COLUMN thumbnail_url TEXT;` },
    {
      col: "category",
      sql: `ALTER TABLE instagram_posts ADD COLUMN category TEXT NOT NULL DEFAULT 'Terbaru';
            UPDATE instagram_posts SET category = COALESCE(highlight_group, 'Terbaru');`,
    },
    { col: "author", sql: `ALTER TABLE instagram_posts ADD COLUMN author TEXT NOT NULL DEFAULT 'Ahmad Farel';` },
    {
      col: "status",
      sql: `ALTER TABLE instagram_posts ADD COLUMN status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published'));
            UPDATE instagram_posts SET status = CASE WHEN is_visible = 1 THEN 'published' ELSE 'draft' END;`,
    },
    {
      col: "import_status",
      sql: `ALTER TABLE instagram_posts ADD COLUMN import_status TEXT NOT NULL DEFAULT 'idle' CHECK (import_status IN ('idle', 'imported', 'failed'));
            UPDATE instagram_posts SET import_status = CASE WHEN source IN ('graph-api', 'instagram-url') THEN 'imported' ELSE 'idle' END;`,
    },
    { col: "import_error", sql: `ALTER TABLE instagram_posts ADD COLUMN import_error TEXT;` },
    { col: "hashtags_json", sql: `ALTER TABLE instagram_posts ADD COLUMN hashtags_json TEXT NOT NULL DEFAULT '[]';` },
    {
      col: "feed_content_type",
      sql: `ALTER TABLE instagram_posts ADD COLUMN feed_content_type TEXT NOT NULL DEFAULT 'quote' CHECK (feed_content_type IN ('quote', 'carousel', 'reel', 'short_story', 'novel', 'poetry'));
            UPDATE instagram_posts SET feed_content_type = CASE
              WHEN media_type = 'VIDEO' THEN 'reel'
              WHEN media_type = 'CAROUSEL_ALBUM' THEN 'carousel'
              ELSE content_type
            END;`,
    },
  ];

  for (const m of hybridMigrations) {
    if (!postCols.includes(m.col)) {
      db.exec(m.sql);
    }
  }

  // Indeks & unique constraint pencegahan impor URL Instagram ganda
  db.exec(`
    CREATE UNIQUE INDEX IF NOT EXISTS instagram_posts_source_url_uq
      ON instagram_posts (source_url)
      WHERE source_url IS NOT NULL AND trim(source_url) != '';

    CREATE INDEX IF NOT EXISTS instagram_posts_status_idx
      ON instagram_posts (status, is_visible, is_pinned DESC, sort_order ASC, published_at DESC);

    CREATE INDEX IF NOT EXISTS instagram_posts_source_type_idx
      ON instagram_posts (source_type, import_status);

    CREATE INDEX IF NOT EXISTS instagram_posts_category_idx
      ON instagram_posts (category);
  `);

  const now = new Date().toISOString();

  // Pastikan baris pengaturan situs default tersedia (idempoten)
  db.prepare(
    `INSERT OR IGNORE INTO site_settings (
      id, site_name, author_name, logo_url, hero_eyebrow, hero_title,
      hero_subtitle, hero_cta_text, about_title, about_content_html,
      about_photo_url, contact_title, contact_intro, contact_email,
      social_links, footer_note, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    1,
    DEFAULT_SITE_SETTINGS.site_name,
    DEFAULT_SITE_SETTINGS.author_name,
    DEFAULT_SITE_SETTINGS.logo_url,
    DEFAULT_SITE_SETTINGS.hero_eyebrow,
    DEFAULT_SITE_SETTINGS.hero_title,
    DEFAULT_SITE_SETTINGS.hero_subtitle,
    DEFAULT_SITE_SETTINGS.hero_cta_text,
    DEFAULT_SITE_SETTINGS.about_title,
    DEFAULT_SITE_SETTINGS.about_content_html,
    DEFAULT_SITE_SETTINGS.about_photo_url,
    DEFAULT_SITE_SETTINGS.contact_title,
    DEFAULT_SITE_SETTINGS.contact_intro,
    DEFAULT_SITE_SETTINGS.contact_email,
    JSON.stringify(DEFAULT_SITE_SETTINGS.social_links),
    DEFAULT_SITE_SETTINGS.footer_note,
    now
  );

  // Pastikan 4 kategori utama tersedia agar CMS langsung siap dipakai (DB tetap 0 karya)
  const insertCat = db.prepare(
    `INSERT OR IGNORE INTO categories (id, name, slug, description, supports_chapters, sort_order, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  );
  for (const cat of DEFAULT_CATEGORIES) {
    insertCat.run(
      crypto.randomUUID(),
      cat.name,
      cat.slug,
      cat.description,
      cat.supports_chapters,
      cat.sort_order,
      now
    );
  }

  // Pengaturan Feed Instagram default (idempoten)
  db.prepare(
    `INSERT OR IGNORE INTO instagram_settings (
      id, username, profile_url, bio, avatar_url,
      show_examples, hide_empty_categories, last_synced_at, last_sync_count, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    1,
    DEFAULT_INSTAGRAM_SETTINGS.username,
    DEFAULT_INSTAGRAM_SETTINGS.profile_url,
    DEFAULT_INSTAGRAM_SETTINGS.bio,
    DEFAULT_INSTAGRAM_SETTINGS.avatar_url,
    1,
    0,
    null,
    0,
    now
  );

  // Seed 6 contoh kurasi awal hanya jika tabel instagram_posts masih kosong
  const existingFeedCount = (
    db.prepare("SELECT COUNT(*) AS cnt FROM instagram_posts").get() as {
      cnt: number;
    }
  ).cnt;

  if (existingFeedCount === 0) {
    const insertExample = db.prepare(
      `INSERT OR IGNORE INTO instagram_posts (
        id, source, instagram_media_id, instagram_shortcode, instagram_type, permalink,
        media_type, content_type, accent, cover_image_url, slides_json, caption, published_at,
        linked_work_id, highlight_group, is_pinned, is_visible, is_example,
        sort_order, created_at, updated_at
      ) VALUES (?, ?, NULL, NULL, NULL, NULL, ?, ?, ?, NULL, ?, ?, ?, NULL, ?, ?, ?, 1, ?, ?, ?)`
    );
    for (const ex of INITIAL_INSTAGRAM_EXAMPLES) {
      insertExample.run(
        ex.id,
        ex.source,
        ex.mediaType,
        ex.contentType,
        ex.accent ?? "terracotta",
        JSON.stringify(ex.slides),
        ex.caption,
        ex.publishedAt,
        ex.highlightGroup ?? null,
        ex.isPinned ? 1 : 0,
        ex.isVisible ? 1 : 0,
        ex.sortOrder,
        now,
        now
      );
    }
  }
}

export function getDb(): Database.Database {
  if (globalThis.__sukaCeritaSqliteDb) {
    return globalThis.__sukaCeritaSqliteDb;
  }

  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

  const db = new Database(DB_PATH);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.pragma("busy_timeout = 5000");
  db.pragma("synchronous = NORMAL");

  initSchema(db);
  globalThis.__sukaCeritaSqliteDb = db;
  return db;
}
