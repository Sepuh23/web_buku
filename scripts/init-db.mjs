import crypto from "crypto";
import fs from "fs";
import path from "path";
import Database from "better-sqlite3";

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx <= 0) continue;
    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

loadEnvFile(path.join(process.cwd(), ".env.local"));

const rawDbPath =
  process.env.SQLITE_DB_PATH?.trim() ||
  path.join(process.cwd(), "data", "suka-cerita.db");
const dbPath = path.isAbsolute(rawDbPath)
  ? rawDbPath
  : path.resolve(process.cwd(), rawDbPath);

const rawUploadsDir =
  process.env.UPLOADS_DIR?.trim() ||
  path.join(process.cwd(), "data", "uploads");
const uploadsDir = path.isAbsolute(rawUploadsDir)
  ? rawUploadsDir
  : path.resolve(process.cwd(), rawUploadsDir);

fs.mkdirSync(path.dirname(dbPath), { recursive: true });
fs.mkdirSync(uploadsDir, { recursive: true });

const db = new Database(dbPath);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");
db.pragma("busy_timeout = 5000");
db.pragma("synchronous = NORMAL");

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

  CREATE INDEX IF NOT EXISTS works_category_id_idx ON works (category_id);
  CREATE INDEX IF NOT EXISTS works_published_list_idx
    ON works (publication_status, published_at DESC, created_at DESC);
  CREATE INDEX IF NOT EXISTS works_featured_idx
    ON works (publication_status, is_featured, featured_order ASC, published_at DESC);

  CREATE TABLE IF NOT EXISTS work_genres (
    work_id TEXT NOT NULL REFERENCES works(id) ON DELETE CASCADE,
    genre_id TEXT NOT NULL REFERENCES genres(id) ON DELETE CASCADE,
    PRIMARY KEY (work_id, genre_id)
  );
  CREATE INDEX IF NOT EXISTS work_genres_genre_id_idx ON work_genres (genre_id);

  CREATE TABLE IF NOT EXISTS work_tags (
    work_id TEXT NOT NULL REFERENCES works(id) ON DELETE CASCADE,
    tag_id TEXT NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
    PRIMARY KEY (work_id, tag_id)
  );
  CREATE INDEX IF NOT EXISTS work_tags_tag_id_idx ON work_tags (tag_id);

  CREATE TABLE IF NOT EXISTS chapters (
    id TEXT PRIMARY KEY,
    work_id TEXT NOT NULL REFERENCES works(id) ON DELETE CASCADE,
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
  CREATE INDEX IF NOT EXISTS chapters_work_id_order_idx ON chapters (work_id, chapter_order ASC);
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
    source TEXT NOT NULL DEFAULT 'manual'
      CHECK (source IN ('graph-api', 'instagram-url', 'manual')),
    instagram_media_id TEXT UNIQUE,
    instagram_shortcode TEXT,
    instagram_type TEXT CHECK (instagram_type IS NULL OR instagram_type IN ('p', 'reel', 'tv')),
    permalink TEXT,
    media_type TEXT NOT NULL DEFAULT 'IMAGE'
      CHECK (media_type IN ('IMAGE', 'CAROUSEL_ALBUM', 'VIDEO', 'QUOTE')),
    accent TEXT CHECK (accent IS NULL OR accent IN ('terracotta', 'slate', 'ochre')),
    cover_image_url TEXT,
    slides_json TEXT NOT NULL DEFAULT '[]',
    caption TEXT NOT NULL DEFAULT '',
    published_at TEXT NOT NULL,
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
`);

const now = new Date().toISOString();

db.prepare(
  `INSERT OR IGNORE INTO site_settings (
    id, site_name, author_name, logo_url, hero_eyebrow, hero_title,
    hero_subtitle, hero_cta_text, about_title, about_content_html,
    about_photo_url, contact_title, contact_intro, contact_email,
    social_links, footer_note, updated_at
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
).run(
  1,
  "Suka Cerita",
  "Ahmad Farel",
  null,
  "Katalog & Ruang Baca Online",
  "Suka Cerita",
  "Kumpulan cerpen, novel, puisi, dan buku karya Ahmad Farel. Pilih satu sampul dari rak dan nikmati ruang baca yang hangat dan tenang.",
  "Jelajahi Katalog",
  "Tentang Penulis",
  "<p>[Placeholder — Silakan ubah bagian ini melalui menu <strong>Pengaturan Situs</strong> di Admin CMS untuk menuliskan profil singkat Ahmad Farel.]</p>",
  null,
  "Kontak",
  "[Placeholder — Silakan ubah catatan sambutan halaman Kontak melalui menu Pengaturan Situs di Admin CMS.]",
  "",
  "[]",
  "Seluruh karya tulis di situs ini merupakan hak cipta Ahmad Farel.",
  now
);

const defaultCategories = [
  ["Cerpen", "cerpen", "Kisah pendek pilihan untuk dibaca dalam satu duduk.", 0, 1],
  ["Novel", "novel", "Kisah panjang bersambung yang tersusun dalam beberapa bab.", 1, 2],
  ["Puisi", "puisi", "Rangkaian bait dan larik yang menjaga irama serta jeda.", 0, 3],
  ["Buku", "buku", "Kumpulan tulisan, esai, atau buku lengkap berbab.", 1, 4],
];

const insertCat = db.prepare(
  `INSERT OR IGNORE INTO categories (id, name, slug, description, supports_chapters, sort_order, created_at)
   VALUES (?, ?, ?, ?, ?, ?, ?)`
);
for (const [name, slug, description, supportsChapters, sortOrder] of defaultCategories) {
  insertCat.run(crypto.randomUUID(), name, slug, description, supportsChapters, sortOrder, now);
}

db.prepare(
  `INSERT OR IGNORE INTO instagram_settings (
    id, username, profile_url, bio, avatar_url,
    show_examples, hide_empty_categories, last_synced_at, last_sync_count, updated_at
  ) VALUES (1, '@sukacerita', '', 'Potongan naskah, kutipan, dan arsip postingan Instagram karya Ahmad Farel.', NULL, 1, 0, NULL, 0, ?)`
).run(now);

const tables = db
  .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
  .all();

console.log(`SQLite DB siap: ${dbPath}`);
console.log(`Folder uploads siap: ${uploadsDir}`);
console.log(`Tabel (${tables.length}):`);
for (const t of tables) {
  const row = db.prepare(`SELECT COUNT(*) AS cnt FROM "${t.name}"`).get();
  console.log(`  - ${t.name}: ${row.cnt} baris`);
}

db.close();
