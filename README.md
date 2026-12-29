# Suka Cerita — oleh Ahmad Farel

Website katalog dan ruang baca online bergaya penerbit sastra independen (*warm editorial*) untuk karya tulis pribadi (**Cerpen, Novel, Puisi, dan Buku**) karya **Ahmad Farel**. Seluruh isi situs — mulai dari karya, bab, sampul, kategori/genre/tag, hingga isi Beranda, Tentang Penulis, Kontak, dan tautan media sosial — dapat dikelola melalui **Admin CMS** di `/admin` tanpa menyentuh kode.

Seluruh backend berjalan mandiri di server menggunakan **SQLite 3 lokal (`better-sqlite3`)**, penyimpanan gambar sampul lokal (`data/uploads/`), dan autentikasi Admin tunggal berbasis *signed HttpOnly cookie* tanpa layanan database pihak ketiga.

- **Domain Produksi**: `https://sukacerita.farelaja231.my.id`
- **Port Server Default**: `3500` (`http://localhost:3500` / `0.0.0.0:3500`)

---

## Daftar Isi

1. [Ringkasan Fitur](#1-ringkasan-fitur)
2. [Tech Stack & Framework](#2-tech-stack--framework)
3. [Prasyarat Sistem & Daftar Dependensi](#3-prasyarat-sistem--daftar-dependensi)
4. [Struktur Folder Proyek](#4-struktur-folder-proyek)
5. [Skema Database SQLite 3](#5-skema-database-sqlite-3)
6. [Cara Pemasangan & Setup Lokal](#6-cara-pemasangan--setup-lokal)
7. [Pengelolaan Akun Admin & Mengganti Kata Sandi](#7-pengelolaan-akun-admin--mengganti-kata-sandi)
8. [Menjalankan Produksi & Menghubungkan Domain](#8-menjalankan-produksi--menghubungkan-domain)
9. [Backup & Restore Data](#9-backup--restore-data)
10. [Daftar Skrip NPM](#10-daftar-skrip-npm)
11. [Keamanan, Optimasi Performa & Troubleshooting](#11-keamanan-optimasi-performa--troubleshooting)

---

## 1. Ringkasan Fitur

### Halaman Publik & Ruang Baca Online
- **Estetika Kertas, Tinta & Percetakan**:
  - Dua mode tema: **Warm Paper** (`#F6F1E7`) dan **Soft Night** (espresso gelap hangat `#1A1613`), tersimpan di `localStorage` dengan skrip *pre-paint* anti-flicker.
  - Tipografi editorial via `next/font/google`: **Newsreader** (display roman & italic), **Lora** (teks baca), **Plus Jakarta Sans** (UI), dan **JetBrains Mono** (`tabular-nums` untuk indeks & metadata).
  - 4 sampul cetak **COMING SOON** bergaya penerbit (*Cerpen*, *Novel*, *Puisi*, *Buku*) dengan *spine crease* fisik dan artwork SVG *flat printmaking* saat rak belum terisi karya.
- **Beranda (`/`)**:
  - **Hero Asimetris** (*Paint-First LCP*), partikel kertas & daun ringan, stempel bundar interaktif (*Rotating Literary Seal*), CTA magnetik di desktop, dan **Hero Book Deck** 3 sampul yang bisa di-swipe/ketuk/klik.
  - **Pita Kolofon (Ticker)** berjalan halus yang merespons kecepatan scroll di desktop dan otomatis jeda saat keluar layar/tab nonaktif.
  - **Editorial Library Index (`01`–`04`)** untuk Kategori Bacaan dengan pratinjau sampul mengikuti kursor di desktop dan tampilan 2 baris bersih di HP.
  - **Karya Unggulan** & **Karya Terbaru** dengan layout majalah asimetris (dan rak buku geser horizontal `snap-x` + indikator `01 / 03` di HP).
- **Katalog (`/katalog`)**:
  - Filter kategori, genre, tag, pencarian kata kunci (`LIKE` case-insensitive aman), pengurutan (*Terbaru, Terlama, Judul A–Z, Judul Z–A*), paginasi ringan (**18 karya/halaman**), dan transisi *cover morphing* (`layoutId`) ke halaman detail.
- **Detail Karya (`/karya/[slug]`)**:
  - Sampul 3D tilt, sinopsis, kategori, genre, tag, status (*Bersambung / Tamat*), estimasi waktu baca, daftar bab terbit, serta tombol **Mulai Baca** / **Lanjutkan Membaca**.
- **Ruang Baca Online (`/baca/[slug]` & `/baca/[slug]/[chapterSlug]`)**:
  - **Mode Buku (Page Flip)** berbasis `react-pageflip` (*two-page spread* di desktop, *single-page* di HP) dengan *half-title*, *center spine gutter*, dan navigasi `← / →`.
  - **Mode Gulir (Scroll)** (default di HP) dengan **Sticky Bottom Reading Bar** yang otomatis sembunyi saat scroll turun dan muncul saat scroll naik / tap layar.
  - Pengatur ukuran huruf (**A− / A+**), tema baca (**Terang, Sepia, Gelap**), daftar bab, navigasi bab sebelumnya/berikutnya, pelestarian jeda larik & bait **Puisi**, serta simpan progres baca otomatis di browser.
- **Tentang Penulis (`/tentang`) & Kontak (`/kontak`)**: Konten 100% dapat diubah dari Admin CMS, termasuk tautan media sosial dan formulir pesan pembaca.
- **Navigasi & Pencarian Cepat**: Masthead sticky dengan *Scroll Progress Hairline*, *Mobile Navigation Drawer*, **Quick Search Bottom Sheet** (`⌘K` / `Ctrl K`), *Lenis smooth scroll* lazy-loaded khusus desktop, dan tombol **Back-to-Top**.

### Admin CMS (`/admin`)
- **Login Pemilik Tunggal (`/admin/login`)**: Satu akun pemilik dari `.env.local`, tanpa halaman pendaftaran publik.
- **Dashboard (`/admin`)**: Ringkasan total karya, karya terbit, draf, pesan belum dibaca, dan daftar karya terbaru.
- **Kelola Karya (`/admin/karya`)**: Tambah, edit, hapus karya (dengan konfirmasi), unggah sampul lokal (maks 5 MB), status *Draf / Terbit*, status *Bersambung / Tamat*, mode Puisi, **auto-save**, dan **pratinjau sebelum terbit** (`/admin/pratinjau/[id]`).
- **Kelola Bab (`/admin/karya/[id]/bab`)**: Tambah, edit, hapus, dan urutkan ulang bab untuk Novel dan Buku.
- **Editor Teks Visual (Tiptap)**: Tebal, miring, garis bawah, H2/H3, kutipan, daftar, garis pemisah, dan `Shift+Enter` (baris baru) untuk menjaga format puisi.
- **Taksonomi (`/admin/taksonomi`)**: Kelola Kategori, Genre, dan Tag.
- **Karya Unggulan (`/admin/unggulan`)**: Atur urutan karya yang tampil di Beranda.
- **Pengaturan Situs (`/admin/pengaturan`)**: Edit isi Beranda, Tentang Penulis, Kontak, logo, foto penulis, dan tautan media sosial.
- **Pesan Masuk (`/admin/pesan`)**: Baca, tandai sudah/belum dibaca, dan hapus pesan dari pembaca.

---

## 2. Tech Stack & Framework

| Lapisan | Teknologi | Peran |
| --- | --- | --- |
| **Framework Fullstack** | **Next.js `16.5.3`** (App Router + Turbopack) | SSR/RSC, Server Actions, Route Handlers, `proxy.ts` |
| **UI Library** | **React `19.3.1`** & **TypeScript `5`** | Komponen antarmuka, `React.cache()`, *type safety* |
| **Styling** | **Tailwind CSS `4.3.3`** (`@tailwindcss/turbopack`) | Sistem desain editorial via CSS variables & responsif mobile-first |
| **Database** | **SQLite 3** (`better-sqlite3` `13.2.0`) | Database lokal sinkron berkecepatan tinggi dalam mode WAL (`data/suka-cerita.db`) |
| **Autentikasi** | **Node.js built-in `crypto`** | Hash kata sandi `scryptSync` + *signed HttpOnly cookie* HMAC-SHA256 |
| **Penyimpanan Media** | **Local Filesystem** (`data/uploads/`) | Upload sampul & aset situs disajikan lewat `/api/uploads/[filename]` |
| **Animasi & Interaksi** | **Framer Motion `15.0.3`**, **Lenis `1.3.32`**, **react-pageflip `2.0.3`** | *Scroll reveal*, `layoutId` morphing, *smooth scroll* desktop, efek balik halaman buku |
| **Rich Text Editor** | **Tiptap `3.35.3`** | Editor naskah visual di Admin CMS |
| **Keamanan & Validasi** | **Zod `4.6.7`**, **sanitize-html `2.19.0`** | Validasi payload server & sanitasi HTML anti-XSS |
| **Ikon** | **Lucide React `1.96.0`** | Ikon UI minimalis |

---

## 3. Prasyarat Sistem & Daftar Dependensi

### Prasyarat Sistem (Server / Lokal)
- **Node.js `20.x` atau lebih baru** (disarankan Node.js 20 LTS / 22 LTS)
- **npm `10+`** (terpasang bersama Node.js)
- **Opsional (hanya jika `better-sqlite3` perlu compile dari source di OS/arsitektur tertentu)**: `python3`, `make`, `g++` (`build-essential` di Ubuntu/Debian)
- **Opsional (untuk produksi & domain)**: **PM2** (process manager) serta **Nginx + Certbot** atau **Cloudflare Tunnel (`cloudflared`)**

### Dependensi Produksi (`dependencies`)

| Paket | Versi | Kegunaan |
| --- | --- | --- |
| `next` | `16.5.3` | Framework fullstack App Router + Turbopack |
| `react` / `react-dom` | `19.3.1` | Runtime UI React & Server Components |
| `better-sqlite3` | `^13.2.0` | Engine native SQLite 3 lokal untuk database server |
| `framer-motion` | `^15.0.3` | Animasi editorial, transisi `layoutId`, 3D tilt, scroll reveal |
| `lenis` | `^1.3.32` | Smooth scroll desktop (*lazy-loaded* lewat `import("lenis")`, 0 byte di HP) |
| `react-pageflip` | `^2.0.3` | Efek balik halaman buku di halaman baca (*dynamic client-only*) |
| `@tiptap/react` | `^3.35.3` | Wrapper React untuk editor teks visual Admin CMS |
| `@tiptap/starter-kit` | `^3.35.3` | Ekstensi dasar editor (heading, bold, italic, quote, list, hr, hardBreak) |
| `@tiptap/extension-underline` | `^3.35.3` | Dukungan garis bawah pada editor naskah |
| `@tiptap/extension-placeholder` | `^3.35.3` | Teks petunjuk kosong di editor Tiptap |
| `@tiptap/pm` | `^3.35.3` | Paket inti ProseMirror untuk Tiptap |
| `sanitize-html` | `^2.19.0` | Membersihkan HTML dari editor di server untuk mencegah XSS |
| `@types/sanitize-html` | `^2.16.2` | Definisi tipe TypeScript untuk `sanitize-html` |
| `zod` | `^4.6.7` | Validasi skema input di seluruh Server Actions & form |
| `lucide-react` | `^1.96.0` | Koleksi ikon ringan untuk navigasi, baca, dan Admin CMS |

### Dependensi Pengembangan (`devDependencies`)

| Paket | Versi | Kegunaan |
| --- | --- | --- |
| `typescript` | `^5` | Kompiler & pemeriksaan tipe statis TypeScript |
| `tailwindcss` | `4.3.3` | Framework utility CSS v4 |
| `@tailwindcss/turbopack` | `4.3.3` | Loader Tailwind CSS v4 untuk Next.js Turbopack |
| `@types/better-sqlite3` | `^9.6.0` | Definisi tipe TypeScript untuk `better-sqlite3` |
| `@types/node` | `^20` | Definisi tipe API Node.js (`fs`, `path`, `crypto`, dll.) |
| `@types/react` / `@types/react-dom` | `^19` | Definisi tipe TypeScript untuk React 19 |
| `eslint` / `eslint-config-next` | `^10` / `16.5.3` | Linter kode & aturan standar Next.js 16 |

---

## 4. Struktur Folder Proyek

```text
web_buku/
├── .env.example                           # Template environment variable (aman di-commit)
├── .env.local                             # Konfigurasi & secret lokal (di-ignore Git)
├── .gitignore                             # Mengecualikan .env.local, data/*.db*, data/uploads/
├── next.config.ts                         # Konfigurasi Next.js 16 (better-sqlite3, allowedDevOrigins, Server Actions)
├── package.json                           # Dependensi & skrip port 3500 + DB init/seed
├── tsconfig.json                          # Konfigurasi TypeScript
├── data/                                  # [Runtime, di-ignore Git]
│   ├── suka-cerita.db                     # File database SQLite 3 (beserta -wal & -shm)
│   └── uploads/                           # File gambar sampul & aset situs yang diunggah admin
├── deploy/
│   ├── nginx-sukacerita.conf              # Template reverse proxy Nginx -> 127.0.0.1:3500
│   └── cloudflared-config.example.yml     # Template Cloudflare Tunnel -> 127.0.0.1:3500
├── scripts/
│   ├── init-db.mjs                        # Inisialisasi tabel SQLite 3 & folder data/uploads/
│   └── seed.mjs                           # (Opsional) Mengisi contoh karya berlabel "Contoh"
└── src/
    ├── proxy.ts                           # Guard rute /admin/:path* berbasis signed cookie
    ├── types/
    │   └── database.ts                    # Kontrak tipe TypeScript (Work, Chapter, Category, SiteSettings, dll.)
    ├── actions/                           # Server Actions Next.js (terproteksi requireAdmin)
    │   ├── auth.ts                        # Login & logout Admin CMS
    │   ├── works.ts                       # Simpan, hapus karya & atur urutan karya unggulan
    │   ├── chapters.ts                    # Simpan, hapus & urutkan ulang bab
    │   ├── taxonomy.ts                    # Kelola kategori, genre & tag
    │   ├── settings.ts                    # Simpan pengaturan situs & pembersihan aset lama
    │   └── contact.ts                     # Kirim pesan publik & kelola kotak masuk admin
    ├── lib/
    │   ├── db.ts                          # Singleton SQLite 3 (WAL, FK ON) + auto-init schema
    │   ├── repository.ts                  # Seluruh query & mutasi SQLite (prepared statements)
    │   ├── auth.ts                        # scryptSync, timingSafeEqual, HMAC-SHA256 cookie & rate-limit
    │   ├── uploads.ts                     # Validasi path upload lokal & hapus berkas lama
    │   ├── queries/
    │   │   ├── public-queries.ts          # Query publik ter-deduplikasi React cache() + paginasi
    │   │   └── admin-queries.ts           # Query dashboard & CMS admin
    │   ├── cover-utils.ts                 # Utilitas murni varian sampul (aman untuk RSC & Client)
    │   ├── genre-palette.ts               # Palet warna genre ala Classic Penguin
    │   ├── sanitize.ts                    # Sanitasi HTML anti-XSS & teks polos
    │   ├── slug.ts                        # Pembuat slug URL, format tanggal ID, estimasi menit baca
    │   ├── reading-progress.ts            # Simpan preferensi & progres baca di localStorage
    │   ├── haptics.ts                     # Micro-haptic opsional & aman untuk perangkat sentuh
    │   └── use-active-visibility.ts       # Hook IntersectionObserver + visibilitychange (pause animasi)
    ├── app/
    │   ├── layout.tsx                     # Root layout, Google Fonts, metadataBase & skrip pre-paint tema
    │   ├── globals.css                    # Tema Warm Paper / Soft Night, tipografi & keyframes GPU
    │   ├── not-found.tsx                  # Halaman 404
    │   ├── (public)/                      # Grup rute publik (dengan masthead, footer & smooth scroll)
    │   │   ├── layout.tsx
    │   │   ├── template.tsx               # Transisi masuk halaman fail-open
    │   │   ├── page.tsx                   # Beranda (/)
    │   │   ├── katalog/page.tsx           # Katalog + filter + paginasi 18 karya/hal
    │   │   ├── karya/[slug]/page.tsx      # Detail karya & daftar bab
    │   │   ├── tentang/page.tsx           # Tentang Penulis
    │   │   └── kontak/page.tsx            # Kontak & formulir pesan pembaca
    │   ├── baca/
    │   │   └── [slug]/
    │   │       ├── page.tsx               # Ruang baca karya tunggal (Cerpen/Puisi)
    │   │       └── [chapterSlug]/page.tsx # Ruang baca karya berbab (Novel/Buku)
    │   ├── admin/
    │   │   ├── login/page.tsx             # Halaman login Admin pemilik
    │   │   └── (protected)/               # Seluruh rute CMS terproteksi requireAdminPage()
    │   │       ├── layout.tsx             # Shell navigasi Admin CMS
    │   │       ├── page.tsx               # Dashboard statistik
    │   │       ├── karya/                 # Daftar karya, tambah baru, edit, & kelola bab
    │   │       ├── pratinjau/[id]/        # Pratinjau draf sebelum terbit
    │   │       ├── taksonomi/             # Kelola kategori, genre & tag
    │   │       ├── unggulan/              # Kelola karya unggulan Beranda
    │   │       ├── pengaturan/            # Pengaturan teks, logo, foto & media sosial
    │   │       └── pesan/                 # Kotak masuk pesan pembaca
    │   └── api/
    │       ├── admin/upload/route.ts      # POST upload gambar lokal (wajib sesi admin, maks 5 MB)
    │       └── uploads/[filename]/route.ts # GET penyaji berkas dari data/uploads/ (anti path-traversal)
    └── components/
        ├── SmoothScrollProvider.tsx       # Lazy-load Lenis khusus desktop non-reduced-motion
        ├── BookPageFlipReader.tsx         # Dynamic ssr:false wrapper react-pageflip
        ├── public/                        # Hero, BookDeck, ComingSoonBookCover, CategoryIndex, BookReader, dll.
        ├── admin/                         # AdminShell, RichTextEditor, WorkEditorForm, ChapterManager, dll.
        └── ui/                            # MotionAndThemeRoot, ConfirmDialog, ToastProvider
```

---

## 5. Skema Database SQLite 3

Database otomatis dibuat di `data/suka-cerita.db` (mode **WAL**, `foreign_keys = ON`, `busy_timeout = 5000`, `synchronous = NORMAL`) dengan 9 tabel:

1. `categories` — Kategori utama (*Cerpen, Novel, Puisi, Buku* terisi otomatis saat init; mendukung opsi berbab).
2. `genres` — Daftar genre bacaan.
3. `tags` — Daftar tag topik.
4. `works` — Daftar karya (`draft`/`published`, `ongoing`/`completed`, unggulan, mode puisi, sampul, sinopsis, `content_html`).
5. `work_genres` — Relasi *many-to-many* karya ↔ genre.
6. `work_tags` — Relasi *many-to-many* karya ↔ tag.
7. `chapters` — Daftar bab berurutan (`chapter_order`, `draft`/`published`) untuk Novel dan Buku.
8. `site_settings` — Baris tunggal (`id = 1`) berisi teks Beranda, Tentang Penulis, Kontak, logo, foto penulis, dan tautan media sosial (JSON).
9. `contact_messages` — Pesan masuk dari formulir halaman `/kontak`.

---

## 6. Cara Pemasangan & Setup Lokal

### Langkah 1 — Clone Repositori & Instal Dependensi
```bash
git clone https://github.com/Sepuh23/web_buku.git
cd web_buku
npm install
```

> Jika `better-sqlite3` perlu rebuild native module pada sistem Anda, jalankan `npm rebuild better-sqlite3` dan pastikan `node -e "const D=require('better-sqlite3');console.log(new D(':memory:').prepare('SELECT sqlite_version()').get())"` mencetak versi SQLite 3.

### Langkah 2 — Buat dan Lengkapi `.env.local`
Salin file template:
```bash
cp .env.example .env.local
```

Generate `SESSION_SECRET` (32 byte acak hex):
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Generate `ADMIN_PASSWORD_HASH` (ganti `PASSWORD_KUAT_ANDA` dengan kata sandi pilihan Anda):
```bash
node -e 'const c=require("crypto"),s=c.randomBytes(16).toString("hex");console.log(s+":"+c.scryptSync("PASSWORD_KUAT_ANDA",s,64).toString("hex"))'
```

Isi `.env.local` dengan hasil generate di atas:
```env
PORT=3500
NEXT_PUBLIC_SITE_URL=https://sukacerita.farelaja231.my.id
SQLITE_DB_PATH=./data/suka-cerita.db
UPLOADS_DIR=./data/uploads
ADMIN_EMAIL=admin@sukacerita.farelaja231.my.id
ADMIN_PASSWORD_HASH=tempel-hasil-salt:hash-disini
SESSION_SECRET=tempel-hasil-64-karakter-hex-disini
COOKIE_SECURE=auto
```

> **Catatan `COOKIE_SECURE=auto`**: Otomatis `false` saat diakses lewat HTTP lokal (`http://localhost:3500` / IP LAN `http://10.5.50.7:3500`) dan otomatis `true` saat diakses lewat HTTPS di balik reverse proxy (`https://sukacerita.farelaja231.my.id` melalui header `X-Forwarded-Proto: https`).

### Langkah 3 — Inisialisasi Database SQLite 3
```bash
npm run db:init
```
Perintah ini membuat folder `data/uploads/` dan file `data/suka-cerita.db` lengkap dengan 9 tabel, 4 kategori awal, dan pengaturan situs default (**0 karya**, sehingga Beranda & Katalog menampilkan sampul *COMING SOON* yang rapi).

*(Opsional)* Jika ingin mengisi contoh karya berlabel **Contoh** (bisa dihapus dari Admin CMS):
```bash
npm run db:seed
```

### Langkah 4 — Jalankan Aplikasi (Port `3500`)
- **Mode Pengembangan (Development)**:
  ```bash
  npm run dev
  ```
- **Mode Produksi (Disarankan untuk pengukuran performa & pemakaian harian)**:
  ```bash
  npm run build
  npm run start
  ```

Buka di browser:
- **Situs Publik**: `http://localhost:3500`
- **Akses HP / LAN**: `http://<IP-LOKAL-SERVER>:3500` (mis. `http://10.5.50.7:3500`)
- **Login Admin CMS**: `http://localhost:3500/admin/login`

---

## 7. Pengelolaan Akun Admin & Mengganti Kata Sandi

Aplikasi ini sengaja hanya mendukung **satu akun pemilik** (tanpa pendaftaran publik):
1. Untuk mengganti email admin, ubah `ADMIN_EMAIL` di `.env.local`.
2. Untuk mengganti kata sandi, jalankan perintah berikut:
   ```bash
   node -e 'const c=require("crypto"),s=c.randomBytes(16).toString("hex");console.log(s+":"+c.scryptSync("PASSWORD_BARU_ANDA",s,64).toString("hex"))'
   ```
3. Tempel outputnya ke `ADMIN_PASSWORD_HASH` di `.env.local`, lalu **restart server** agar perubahan aktif.

---

## 8. Menjalankan Produksi & Menghubungkan Domain

### Menjalankan Permanen dengan PM2
```bash
npm install -g pm2
npm run build
pm2 start npm --name "suka-cerita" -- run start
pm2 save
pm2 startup
```

### Opsi A — Nginx Reverse Proxy (`sukacerita.farelaja231.my.id` → `127.0.0.1:3500`)
1. Salin [`deploy/nginx-sukacerita.conf`](deploy/nginx-sukacerita.conf) ke `/etc/nginx/sites-available/sukacerita.conf`.
   *(Sudah menyertakan `client_max_body_size 10M` untuk unggah sampul serta header `Host`, `X-Real-IP`, `X-Forwarded-For`, dan `X-Forwarded-Proto`.)*
2. Aktifkan situs dan pasang SSL HTTPS:
   ```bash
   sudo ln -s /etc/nginx/sites-available/sukacerita.conf /etc/nginx/sites-enabled/
   sudo nginx -t && sudo systemctl reload nginx
   sudo certbot --nginx -d sukacerita.farelaja231.my.id
   ```

### Opsi B — Cloudflare Tunnel (`cloudflared`)
Gunakan template [`deploy/cloudflared-config.example.yml`](deploy/cloudflared-config.example.yml) untuk mem-forward `sukacerita.farelaja231.my.id` langsung ke `http://127.0.0.1:3500` tanpa membuka port server ke publik.

---

## 9. Backup & Restore Data

Seluruh data persisten (database SQLite 3 + semua gambar sampul & aset unggahan) berada di satu direktori `data/`:

- **Backup**:
  ```bash
  tar -czf backup-suka-cerita-$(date +%F).tar.gz data/
  ```
- **Restore**:
  1. Hentikan server terlebih dahulu (`pm2 stop suka-cerita`).
  2. Ekstrak arsip backup ke root proyek:
     ```bash
     tar -xzf backup-suka-cerita-YYYY-MM-DD.tar.gz
     ```
  3. Jalankan ulang server (`pm2 start suka-cerita`).

---

## 10. Daftar Skrip NPM

| Perintah | Fungsi |
| --- | --- |
| `npm run dev` | Menjalankan server pengembangan Next.js (Turbopack) di `0.0.0.0:3500` |
| `npm run build` | Memeriksa TypeScript & membangun bundle produksi optimal |
| `npm run start` | Menjalankan server produksi di `0.0.0.0:3500` |
| `npm run db:init` | Menginisialisasi `data/suka-cerita.db` (9 tabel) & folder `data/uploads/` |
| `npm run db:seed` | Mengisi karya contoh berlabel **Contoh** (opsional) |
| `npm run lint` | Menjalankan pemeriksaan ESLint pada seluruh kode |

---

## 11. Keamanan, Optimasi Performa & Troubleshooting

### Ringkasan Keamanan
- **Isolasi Draf Ketat**: Seluruh query publik memfilter `publication_status = 'published'` untuk karya maupun bab; rute publik mengembalikan `404` untuk naskah draf.
- **Proteksi Berlapis**: Rute `/admin/*` dicegat di `src/proxy.ts` dan diverifikasi ulang via `requireAdmin()` / `requireAdminPage()` di seluruh Server Component, Server Action, dan `/api/admin/upload`.
- **Anti SQL Injection & XSS**: 100% query memakai *prepared statements* (`?`) dan seluruh konten rich-text dibersihkan memakai `sanitize-html`.
- **Upload Aman**: Validasi ukuran maks 5 MB, whitelist MIME gambar, penolakan SVG berbahaya, nama berkas acak UUID, dan proteksi *path traversal* di `/api/uploads/[filename]`.

### Ringkasan Optimasi Performa
- **Tanpa `content_html` di Daftar**: Halaman `/` dan `/katalog` hanya memuat metadata karya (menghitung `reading_minutes` di SQL) + paginasi 18 karya/halaman dan deduplikasi `React.cache()`.
- **Bundle Awal Ramping**: `lenis` dimuat *lazy* khusus desktop via `requestIdleCallback` (0 byte di HP), `react-pageflip` hanya dimuat lewat `next/dynamic(..., { ssr: false })` di halaman baca, dan `tiptap` terisolasi di Admin CMS.
- **Animasi Hemat Daya**: Partikel Hero, ticker, stempel berputar, floating deck, dan *auto-cycle* otomatis jeda saat keluar viewport (`IntersectionObserver`) atau saat tab nonaktif (`visibilitychange`), serta menghormati `prefers-reduced-motion: reduce`.

### Troubleshooting Singkat
- **Perubahan `.env.local` atau `next.config.ts` belum aktif**: Restart server (`Ctrl+C` lalu `npm run dev` atau `npm run build && npm run start`).
- **Gagal login di HTTP lokal (`http://localhost:3500`)**: Pastikan `COOKIE_SECURE=auto` (jangan `true` jika belum memakai HTTPS).
- **Error `better-sqlite3` saat `npm install` di server Linux baru**: Pasang compiler native (`sudo apt install -y python3 make g++`), lalu jalankan `npm rebuild better-sqlite3`.
- **Akses dev dari HP di jaringan lokal terblokir HMR**: Tambahkan IP LAN server Anda ke array `allowedDevOrigins` di [`next.config.ts`](next.config.ts) lalu restart `npm run dev`.
