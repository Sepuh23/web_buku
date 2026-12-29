# Suka Cerita — oleh Ahmad Farel

Website katalog dan ruang baca online bergaya penerbit sastra independen untuk karya tulis pribadi (**Cerpen, Novel, Puisi, dan Buku**) karya **Ahmad Farel**, berjalan mandiri dengan **SQLite 3 lokal (`better-sqlite3`)**, penyimpanan sampul lokal, dan **Admin CMS** di `/admin` agar seluruh isi situs dapat dikelola tanpa menyentuh kode.

- **Domain Produksi**: `https://sukacerita.farelaja231.my.id`
- **Port Server**: `3500` (`http://localhost:3500`)

---

## Ringkasan Fitur

### 1. Halaman Publik & Ruang Baca Online
- **Estetika Kertas, Tinta & Percetakan**:
  - Mode **Warm Paper** (`#F6F1E7`) dan **Soft Night** (espresso gelap hangat `#1A1613`) tersimpan di `localStorage` dengan inisialisasi anti-flicker.
  - Pairing tipografi editorial (**Newsreader** roman & italic, **Lora**, **Plus Jakarta Sans**, dan **JetBrains Mono** `tabular-nums`).
  - 4 varian sampul cetak **Coming Soon** (*Cerpen*, *Novel*, *Puisi*, *Buku*) dengan artwork SVG *flat printmaking* dan *spine crease* fisik saat rak masih kosong.
- **Beranda (`/`)**:
  - **Hero Asimetris** dengan *Paint-First LCP*, partikel lembaran kertas & daun ringan, stempel bundar interaktif (*Rotating Literary Seal*), tombol CTA magnetik, dan **Hero Book Deck** 3 sampul yang bisa di-swipe/ketuk/klik.
  - **Pita Kolofon (Ticker)** berjalan tenang yang merespons kecepatan scroll di desktop.
  - **Editorial Library Index (`01`–`04`)** untuk Kategori Bacaan (*Cerpen, Novel, Puisi, Buku*) dengan pratinjau sampul melayang mengikuti kursor di desktop dan tampilan 2 baris rapi di HP.
  - **Karya Unggulan** & **Karya Terbaru** dengan layout majalah asimetris (atau rak buku geser horizontal `snap-x` dengan fokus tengah & indikator `01 / 03` di HP).
- **Katalog (`/katalog`)**: Filter kategori satu baris (`snap-x` di HP), filter genre & tag, pencarian kata kunci, pengurutan (*Terbaru, Terlama, Judul A–Z, Judul Z–A*), serta transisi morph sampul (`layoutId`) menuju halaman detail.
- **Detail Karya (`/karya/[slug]`)**: Sampul cetak 3D tilt, sinopsis, kategori, genre, tag, status cerita (*Bersambung / Tamat*), daftar bab terbit, serta tombol **Mulai Baca** (otomatis menjadi **Lanjutkan Membaca** bila progres tersimpan di browser).
- **Ruang Baca Online (`/baca/[slug]` & `/baca/[slug]/[chapterSlug]`)**:
  - **Mode Buku (Page Flip)** berbasis `react-pageflip` (*two-page spread* di desktop, *single-page* di HP) lengkap dengan *half-title*, *center spine gutter*, dan navigasi `← / →`.
  - **Mode Gulir (Scroll)** nyaman satu tangan (default di HP) dengan **Sticky Bottom Reading Bar** (auto-hide saat scroll turun, muncul lagi saat scroll naik/tap area baca).
  - Atur ukuran huruf (**A− / A+**), pilih tema baca (**Terang, Sepia, Gelap**), **Daftar Bab**, navigasi **Bab Sebelumnya / Berikutnya**, pelestarian jeda baris & bait **Puisi**, serta simpan progres otomatis di `localStorage`.
- **Tentang Penulis (`/tentang`) & Kontak (`/kontak`)**: Konten 100% dikelola dari Admin CMS, dilengkapi tautan media sosial dan formulir pesan pembaca.

### 2. Admin CMS (`/admin`)
- **Login Pemilik Tunggal (`/admin/login`)**: Autentikasi satu akun pemilik memakai `scryptSync` + `timingSafeEqual` + *signed HttpOnly session cookie* (HMAC-SHA256), lengkap dengan proteksi rate-limit in-memory dan tanpa pendaftaran publik.
- **Dashboard (`/admin`)**: Statistik jumlah total karya, karya terbit, draf, serta pesan kontak belum dibaca.
- **Kelola Karya (`/admin/karya`)**: Tambah, edit, hapus karya (dengan modal konfirmasi), unggah sampul ke `data/uploads/` (disajikan lewat `/api/uploads/[filename]`), status *Draf / Terbit*, status cerita *Bersambung / Tamat*, mode Puisi, **simpan otomatis (auto-save)**, dan **pratinjau sebelum terbit** (`/admin/pratinjau/[id]`).
- **Kelola Bab (`/admin/karya/[id]/bab`)**: Tambah, edit, hapus, dan **urutkan ulang bab** untuk Novel dan Buku.
- **Editor Teks Visual (Tiptap)**: Tebal, miring, garis bawah, judul (H2/H3), kutipan, daftar, garis pemisah, dan tombol **Baris Baru** (`Shift+Enter`) agar jeda larik puisi tetap utuh.
- **Taksonomi, Unggulan, Pengaturan & Pesan**: Kelola Kategori/Genre/Tag (`/admin/taksonomi`), Karya Unggulan (`/admin/unggulan`), konten Beranda/Tentang/Kontak/Logo/Media Sosial (`/admin/pengaturan`), serta kotak masuk pesan (`/admin/pesan`).

### 3. Keamanan
- Seluruh query SQLite menggunakan *prepared statements* dengan parameter binding (`?`).
- Karya dan bab berstatus **Draf** selalu difilter ketat (`publication_status = 'published'`) di seluruh query publik.
- Seluruh rute Admin (`/admin/*`), Server Actions mutasi, dan `/api/admin/upload` wajib lolos `requireAdmin()` di server.
- Seluruh HTML dari editor dibersihkan di server menggunakan `sanitize-html` untuk mencegah XSS.
- Unggahan gambar divalidasi ukuran (maks 5 MB), MIME type, proteksi *path traversal*, dan pembersihan berkas lama saat sampul diganti atau karya dihapus.

---

## Teknologi

- **Next.js 16.5** (App Router, Turbopack) + **React 19** + **TypeScript** + **Tailwind CSS v4**
- **SQLite 3** (`better-sqlite3`, WAL mode, foreign keys ON) + penyimpanan berkas lokal (`data/uploads/`)
- **Node.js `crypto`** (`scryptSync`, HMAC-SHA256, `timingSafeEqual`) untuk sesi Admin
- **Framer Motion**, **Lenis**, **react-pageflip**, **Tiptap**, **sanitize-html**, **Zod**, **Lucide React**

---

## Struktur Folder Utama

```text
├── .env.example                    # Template variabel lingkungan (tanpa rahasia)
├── data/                           # Runtime DB (suka-cerita.db) & uploads/ (di-ignore Git)
├── deploy/
│   ├── nginx-sukacerita.conf       # Contoh Nginx reverse proxy -> 127.0.0.1:3500
│   └── cloudflared-config.example.yml
├── scripts/
│   ├── init-db.mjs                 # Inisialisasi schema SQLite & folder data/uploads
│   └── seed.mjs                    # (Opsional) Data contoh karya berlabel "Contoh"
└── src/
    ├── proxy.ts                    # Proteksi rute /admin/* berbasis cookie sesi
    ├── actions/                    # Server Actions (auth, works, chapters, taxonomy, settings, contact)
    ├── app/
    │   ├── (public)/               # Beranda, Katalog, Detail Karya, Tentang, Kontak
    │   ├── baca/[slug]/            # Ruang Baca Online (Mode Buku Flip & Mode Gulir)
    │   ├── admin/                  # Login pemilik & seluruh halaman Admin CMS
    │   └── api/
    │       ├── admin/upload/       # Endpoint unggah gambar terverifikasi admin
    │       └── uploads/[filename]/ # Penyaji gambar lokal dari data/uploads/
    ├── components/
    └── lib/
        ├── db.ts                   # Koneksi singleton SQLite 3 + auto-init schema
        ├── repository.ts           # Data Access Layer SQLite (prepared statements)
        ├── auth.ts                 # Signed HttpOnly cookie & verifikasi scrypt
        ├── uploads.ts              # Validasi path & pembersihan berkas lokal
        ├── cover-utils.ts          # Utilitas murni sampul (RSC & Client)
        └── queries/                # Wrapper query publik & admin
```

---

## 1. Instalasi & Menjalankan Secara Lokal (Port 3500)

1. Pastikan **Node.js 20+** terpasang, lalu instal dependensi:

```bash
npm install
```

2. Pastikan `.env.local` sudah tersedia (salin dari `.env.example` bila belum ada) dan isi `ADMIN_EMAIL`, `ADMIN_PASSWORD_HASH`, serta `SESSION_SECRET`.
3. Inisialisasi database SQLite 3 & folder upload:

```bash
npm run db:init
```

4. *(Opsional)* Jika ingin mengisi contoh karya berlabel **Contoh**:

```bash
npm run db:seed
```

5. Jalankan server pengembangan (port `3500`, bind `0.0.0.0`):

```bash
npm run dev
```

6. Akses:
   - Situs publik: `http://localhost:3500`
   - Login Admin CMS: `http://localhost:3500/admin/login`

---

## 2. Mengganti Kata Sandi Admin

Buat hash `scrypt` baru dengan satu baris perintah berikut lalu tempel ke `ADMIN_PASSWORD_HASH` di `.env.local`:

```bash
node -e 'const c=require("crypto"),s=c.randomBytes(16).toString("hex");console.log(s+":"+c.scryptSync("GANTI_PASSWORD_BARU",s,64).toString("hex"))'
```

Setelah mengubah `.env.local`, restart server agar berlaku.

---

## 3. Produksi, Reverse Proxy & Backup

### Menjalankan Mode Produksi
```bash
npm run build
npm run start
```

Contoh dengan **PM2**:
```bash
pm2 start npm --name "suka-cerita" -- run start
pm2 save
```

### Menghubungkan Domain `sukacerita.farelaja231.my.id` → `127.0.0.1:3500`
- **Nginx**: Gunakan contoh di [`deploy/nginx-sukacerita.conf`](deploy/nginx-sukacerita.conf) (`client_max_body_size 10M` + header `Host`, `X-Real-IP`, `X-Forwarded-For`, `X-Forwarded-Proto`), lalu aktifkan HTTPS dengan Certbot.
- **Cloudflare Tunnel**: Gunakan contoh di [`deploy/cloudflared-config.example.yml`](deploy/cloudflared-config.example.yml).

### Backup Data
Seluruh database dan gambar unggahan tersimpan dalam satu folder `data/`:
```bash
tar -czf backup-suka-cerita-$(date +%F).tar.gz data/
```

---

## Skrip NPM

- `npm run dev` — Menjalankan server pengembangan di `0.0.0.0:3500`
- `npm run build` — Membangun aplikasi untuk produksi
- `npm run start` — Menjalankan server produksi di `0.0.0.0:3500`
- `npm run db:init` — Membuat & menginisialisasi `data/suka-cerita.db` + `data/uploads/`
- `npm run db:seed` — Mengisi data karya contoh opsional ke SQLite
- `npm run lint` — Memeriksa kualitas kode dengan ESLint
