import crypto from "crypto";
import fs from "fs";
import path from "path";
import Database from "better-sqlite3";
import "./init-db.mjs";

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

const db = new Database(dbPath);
db.pragma("foreign_keys = ON");

const now = Date.now();
const isoDaysAgo = (days) => new Date(now - days * 86400000).toISOString();
const nowIso = new Date(now).toISOString();

const insertGenre = db.prepare(
  "INSERT OR IGNORE INTO genres (id, name, slug, created_at) VALUES (?, ?, ?, ?)"
);
for (const [name, slug] of [
  ["Fiksi Sastra", "fiksi-sastra"],
  ["Drama", "drama"],
  ["Refleksi", "refleksi"],
  ["Romansa", "romansa"],
  ["Slice of Life", "slice-of-life"],
]) {
  insertGenre.run(crypto.randomUUID(), name, slug, nowIso);
}

const insertTag = db.prepare(
  "INSERT OR IGNORE INTO tags (id, name, slug, created_at) VALUES (?, ?, ?, ?)"
);
for (const [name, slug] of [
  ["Senja", "senja"],
  ["Keluarga", "keluarga"],
  ["Perjalanan", "perjalanan"],
  ["Kota Kecil", "kota-kecil"],
  ["Kenangan", "kenangan"],
]) {
  insertTag.run(crypto.randomUUID(), name, slug, nowIso);
}

const catBySlug = (slug) =>
  db.prepare("SELECT id FROM categories WHERE slug = ?").get(slug)?.id;
const genreBySlug = (slug) =>
  db.prepare("SELECT id FROM genres WHERE slug = ?").get(slug)?.id;
const tagBySlug = (slug) =>
  db.prepare("SELECT id FROM tags WHERE slug = ?").get(slug)?.id;

const insertWork = db.prepare(
  `INSERT OR IGNORE INTO works (
    id, title, slug, synopsis, content_html, cover_url, category_id,
    publication_status, story_status, is_featured, featured_order,
    is_sample, is_poetry_format, published_at, created_at, updated_at
  ) VALUES (?, ?, ?, ?, ?, NULL, ?, 'published', ?, ?, ?, 1, ?, ?, ?, ?)`
);

const insertWorkGenre = db.prepare(
  "INSERT OR IGNORE INTO work_genres (work_id, genre_id) VALUES (?, ?)"
);
const insertWorkTag = db.prepare(
  "INSERT OR IGNORE INTO work_tags (work_id, tag_id) VALUES (?, ?)"
);
const insertChapter = db.prepare(
  `INSERT OR IGNORE INTO chapters (
    id, work_id, title, slug, content_html, chapter_order,
    publication_status, published_at, created_at, updated_at
  ) VALUES (?, ?, ?, ?, ?, ?, 'published', ?, ?, ?)`
);

const seedTx = db.transaction(() => {
  // Contoh 1: Cerpen
  const cerpenSlug = "contoh-kedai-kopi-di-ujung-stasiun";
  insertWork.run(
    crypto.randomUUID(),
    "Kedai Kopi di Ujung Stasiun (Contoh)",
    cerpenSlug,
    "Karya contoh untuk memperlihatkan tampilan cerpen di katalog dan ruang baca. Anda dapat mengedit atau menghapus karya ini kapan saja melalui Admin CMS.",
    "<p>Hujan tipis turun tepat ketika kereta sore melambat di peron kedua. Di seberang pagar besi stasiun, lampu kuning dari sebuah kedai kopi kecil menyala lebih awal daripada lampu jalan.</p><p>Ini adalah paragraf contoh untuk menguji kenyamanan tipografi ruang baca di <strong>Suka Cerita</strong>.</p><blockquote><p>Setiap cerita yang baik selalu membutuhkan ruang yang tenang untuk dibaca.</p></blockquote>",
    catBySlug("cerpen"),
    "completed",
    1,
    1,
    0,
    isoDaysAgo(3),
    isoDaysAgo(3),
    isoDaysAgo(3)
  );
  const cerpenId = db.prepare("SELECT id FROM works WHERE slug = ?").get(cerpenSlug)?.id;
  if (cerpenId) {
    insertWorkGenre.run(cerpenId, genreBySlug("slice-of-life"));
    insertWorkTag.run(cerpenId, tagBySlug("senja"));
  }

  // Contoh 2: Puisi
  const puisiSlug = "contoh-catatan-hujan-di-jendela-kaca";
  insertWork.run(
    crypto.randomUUID(),
    "Catatan Hujan di Jendela Kaca (Contoh)",
    puisiSlug,
    "Karya puisi contoh untuk memperlihatkan bagaimana jeda baris dan pembagian bait tetap utuh di ruang baca. Dapat dihapus dari Admin CMS.",
    "<p>Di balik kaca yang mengembun pelan,<br>angin sore menitipkan nama-nama lama,<br>yang tak sempat ditulis di pinggir buku,<br>namun tinggal di sela diam.</p><p>Satu baris jatuh,<br>disusul jeda yang sengaja dibiarkan utuh,<br>sebab puisi tidak tergesa-gesa<br>mencapai halaman terakhir.</p>",
    catBySlug("puisi"),
    "completed",
    1,
    2,
    1,
    isoDaysAgo(2),
    isoDaysAgo(2),
    isoDaysAgo(2)
  );
  const puisiId = db.prepare("SELECT id FROM works WHERE slug = ?").get(puisiSlug)?.id;
  if (puisiId) {
    insertWorkGenre.run(puisiId, genreBySlug("refleksi"));
    insertWorkTag.run(puisiId, tagBySlug("senja"));
  }

  // Contoh 3: Novel berbab
  const novelSlug = "contoh-rumah-buku-di-jalan-kemuning";
  insertWork.run(
    crypto.randomUUID(),
    "Rumah Buku di Jalan Kemuning (Contoh)",
    novelSlug,
    "Novel contoh berbab untuk menguji daftar bab, navigasi bab sebelumnya/berikutnya, dan penyimpanan progres baca di browser. Dapat dihapus dari Admin CMS.",
    "",
    catBySlug("novel"),
    "ongoing",
    1,
    3,
    0,
    isoDaysAgo(1),
    isoDaysAgo(1),
    isoDaysAgo(1)
  );
  const novelId = db.prepare("SELECT id FROM works WHERE slug = ?").get(novelSlug)?.id;
  if (novelId) {
    insertWorkGenre.run(novelId, genreBySlug("fiksi-sastra"));
    insertWorkTag.run(novelId, tagBySlug("kota-kecil"));
    insertChapter.run(
      crypto.randomUUID(),
      novelId,
      "Bab 1: Rak Kayu di Sudut Ruangan",
      "bab-1-rak-kayu-di-sudut-ruangan",
      "<p>Pagi di Jalan Kemuning selalu dimulai dari bunyi daun pintu kayu yang didorong perlahan. Aroma kertas tua menyapa siapa saja yang melangkah masuk.</p><p>Bab ini adalah bab contoh pertama untuk menguji ruang baca.</p>",
      1,
      isoDaysAgo(1),
      isoDaysAgo(1),
      isoDaysAgo(1)
    );
    insertChapter.run(
      crypto.randomUUID(),
      novelId,
      "Bab 2: Daftar Judul yang Belum Selesai",
      "bab-2-daftar-judul-yang-belum-selesai",
      "<p>Di atas meja kasir tergeletak sebuah buku catatan bersampul kain cokelat. Halamannya penuh catatan kecil tentang naskah-naskah yang masih menunggu diselesaikan.</p>",
      2,
      isoDaysAgo(0.5),
      isoDaysAgo(0.5),
      isoDaysAgo(0.5)
    );
  }
});

seedTx();

const totalWorks = db.prepare("SELECT COUNT(*) AS cnt FROM works").get().cnt;
console.log(`Seed selesai. Total karya di database: ${totalWorks}`);
db.close();
