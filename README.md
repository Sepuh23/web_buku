# Suka Cerita — oleh Ahmad Farel

Website katalog dan ruang baca online bergaya penerbit sastra independen untuk karya tulis pribadi (**Cerpen, Novel, Puisi, dan Buku**) karya **Ahmad Farel**, dilengkapi **Admin CMS** mandiri di `/admin` agar seluruh isi situs dapat dikelola tanpa menyentuh kode.

---

## Ringkasan Fitur

### 1. Halaman Publik & Ruang Baca Online
- **Estetika Kertas, Tinta & Percetakan**:
  - Mode **Warm Paper** (`#F6F1E7`) dan **Soft Night** (espresso gelap hangat `#1A1613`) tersimpan di `localStorage` dengan inisialisasi anti-flicker.
  - Pairing tipografi editorial (**Newsreader** roman & italic, **Lora**, **Plus Jakarta Sans**, dan **JetBrains Mono** `tabular-nums`).
  - 4 varian sampul cetak **Coming Soon** (*Cerpen*, *Novel*, *Puisi*, *Buku*) dengan artwork SVG *flat printmaking* dan *spine crease* fisik.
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
- **Navigasi & Pencarian Cepat**: Masthead sticky dengan *Scroll Progress Hairline*, *Mobile Navigation Drawer*, **Quick Search Bottom Sheet** (`⌘K` / `Ctrl K`), *Lenis smooth scroll* khusus desktop, dan tombol **Back-to-Top** bercincin progres.

### 2. Admin CMS (`/admin`)
- **Login Pemilik Tunggal (`/admin/login`)**: Hanya satu akun pemilik yang terdaftar di tabel `public.admin_users`, tanpa pendaftaran publik.
- **Dashboard (`/admin`)**: Statistik jumlah total karya, karya terbit, draf, serta pesan kontak belum dibaca.
- **Kelola Karya (`/admin/karya`)**: Tambah, edit, hapus karya (dengan modal konfirmasi), unggah sampul ke Supabase Storage, status *Draf / Terbit*, status cerita *Bersambung / Tamat*, mode Puisi, **simpan otomatis (auto-save)**, dan **pratinjau sebelum terbit** (`/admin/pratinjau/[id]`).
- **Kelola Bab (`/admin/karya/[id]/bab`)**: Tambah, edit, hapus, dan **urutkan ulang bab** (seret atau tombol Naik/Turun) untuk Novel dan Buku.
- **Editor Teks Visual (Tiptap)**: Tebal, miring, garis bawah, judul (H2/H3), kutipan, daftar, garis pemisah, dan tombol **Baris Baru** (`Shift+Enter`) agar jeda larik puisi tetap utuh.
- **Taksonomi, Unggulan, Pengaturan & Pesan**: Kelola Kategori/Genre/Tag (`/admin/taksonomi`), Karya Unggulan (`/admin/unggulan`), konten Beranda/Tentang/Kontak/Logo/Media Sosial (`/admin/pengaturan`), serta kotak masuk pesan (`/admin/pesan`).

### 3. Keamanan
- **Row Level Security (RLS)** aktif pada seluruh tabel dan Storage bucket Supabase.
- Karya dan bab berstatus **Draf** tertutup total dari publik baik melalui halaman maupun API.
- Seluruh aksi admin (Server Actions & `/api/admin/upload`) divalidasi di server menggunakan `supabase.auth.getUser()` + verifikasi tabel `public.admin_users`.
- Seluruh HTML dari editor dibersihkan di server menggunakan `sanitize-html` untuk mencegah XSS.

---

## Teknologi

- **Next.js 16** (App Router, Turbopack) + **React 19** + **TypeScript** + **Tailwind CSS v4**
- **Supabase** (PostgreSQL + RLS, Auth, Storage)
- **Framer Motion** (`MotionConfig`, `LayoutGroup`, `layoutId`, scroll reveal & parallax)
- **Lenis** (smooth scroll wheel-only untuk desktop) & **react-pageflip** (dynamic client-only untuk ruang baca)
- **Tiptap** (editor visual), **sanitize-html** (anti-XSS), **Zod** (validasi server), **Lucide React**

---

## Struktur Folder Utama

```text
├── .env.example                    # Template variabel lingkungan (tanpa rahasia)
├── supabase/
│   ├── schema.sql                  # Skema tabel, indeks, trigger, is_admin(), RLS & Storage
│   └── seed.sql                    # Kategori awal, placeholder pengaturan, & karya Contoh
└── src/
    ├── proxy.ts                    # Penyegaran sesi Supabase Auth & proteksi /admin/*
    ├── actions/                    # Server Actions (auth, works, chapters, taxonomy, settings, contact)
    ├── app/
    │   ├── (public)/               # Beranda, Katalog, Detail Karya, Tentang, Kontak, template transisi
    │   ├── baca/[slug]/            # Ruang Baca Online (Mode Buku Flip & Mode Gulir)
    │   ├── admin/                  # Login pemilik & seluruh halaman Admin CMS terproteksi
    │   └── api/admin/upload/       # Endpoint unggah gambar terverifikasi admin
    ├── components/
    │   ├── SmoothScrollProvider.tsx
    │   ├── BookPageFlipReader.tsx  # Wrapper dynamic ssr:false untuk react-pageflip
    │   ├── public/                 # Hero, BookDeck, ComingSoonBookCover, CategoryIndex, BookReader, dll.
    │   ├── admin/                  # AdminShell, RichTextEditor, WorkEditorForm, ChapterManager, dll.
    │   └── ui/                     # MotionAndThemeRoot, ConfirmDialog, ToastProvider
    ├── lib/
    │   ├── cover-utils.ts          # Utilitas murni sampul (aman untuk RSC & Client)
    │   ├── supabase/               # Browser client, Server SSR client, & admin-auth guard
    │   ├── queries/                # Query terpisah: public-queries.ts & admin-queries.ts
    │   ├── sanitize.ts             # Sanitasi HTML anti-XSS
    │   └── reading-progress.ts     # Penyimpanan preferensi & progres baca di localStorage
    └── types/database.ts
```

---

## 1. Setup Proyek Supabase

1. Buat proyek baru di [Supabase Dashboard](https://supabase.com/dashboard) (mis. `suka-cerita`), pilih region terdekat (mis. Singapore), lalu tunggu hingga proyek aktif.
2. Buka **SQL Editor** → **New query**.
3. Salin seluruh isi [`supabase/schema.sql`](supabase/schema.sql), tempel ke SQL Editor, lalu klik **Run**.
   - Langkah ini membuat seluruh tabel, indeks, trigger `updated_at`, fungsi `public.is_admin()`, kebijakan RLS ketat, serta Storage bucket `covers` dan `site-assets`.
4. *(Opsional untuk data awal)* Buka query baru, salin seluruh isi [`supabase/seed.sql`](supabase/seed.sql), lalu klik **Run**.
   - Mengisi 4 kategori awal (*Cerpen, Novel, Puisi, Buku*), genre & tag awal, placeholder pengaturan situs, dan karya berlabel **Contoh** (dapat dihapus kapan saja dari CMS).
5. Ambil kredensial proyek di **Project Settings** → **API** / **API Keys**:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`

---

## 2. Membuat Akun Admin Pemilik (Tanpa Pendaftaran Publik)

1. **Matikan pendaftaran publik**:
   - Di Supabase Dashboard, buka **Authentication** → **Sign In / Providers** → **Email** (atau **User Signups**).
   - Matikan **Allow new users to sign up** lalu simpan.
2. **Buat akun pemilik tunggal**:
   - Buka **Authentication** → **Users** → **Add user** → **Create new user**.
   - Masukkan email dan kata sandi kuat milik Anda, centang **Auto Confirm User**, lalu klik **Create user**.
3. **Daftarkan akun ke tabel `public.admin_users`**:
   - Salin **User UID** dari akun yang baru dibuat, lalu jalankan SQL berikut di **SQL Editor**:

```sql
INSERT INTO public.admin_users (user_id, email)
VALUES (
  'TEMPEL-USER-UID-ANDA-DI-SINI',
  'email-pemilik@domainanda.com'
);
```

> Tanpa entri di `public.admin_users`, login di `/admin/login` akan otomatis ditolak oleh server dan kebijakan RLS.

---

## 3. Menjalankan Secara Lokal

1. Pastikan **Node.js 20+** sudah terpasang, lalu instal dependensi:

```bash
npm install
```

2. Salin `.env.example` menjadi `.env.local` dan isi kredensial Supabase Anda:

```bash
cp .env.example .env.local
```

```env
NEXT_PUBLIC_SUPABASE_URL=https://kode-proyek-anda.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=kunci-anon-atau-publishable-supabase-anda
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

3. Jalankan server pengembangan:

```bash
npm run dev
```

4. Akses:
   - Situs publik: `http://localhost:3000`
   - Login Admin CMS: `http://localhost:3000/admin/login`

---

## 4. Deploy ke Produksi (Vercel)

1. Push proyek ini ke repositori GitHub (file `.env.local` sudah dikecualikan di `.gitignore` sehingga kunci rahasia tetap aman).
2. Buka [Vercel](https://vercel.com) → **Add New… → Project**, lalu impor repositori GitHub Anda.
3. Tambahkan **Environment Variables** berikut di pengaturan proyek Vercel:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `NEXT_PUBLIC_SITE_URL` (mis. `https://sukacerita.vercel.app`)
4. Klik **Deploy**.
5. Setelah live, buka Supabase Dashboard → **Authentication** → **URL Configuration**, lalu atur **Site URL** ke domain produksi Vercel Anda.

---

## Skrip NPM

- `npm run dev` — Menjalankan server pengembangan lokal
- `npm run lint` — Memeriksa kualitas kode dengan ESLint
- `npm run build` — Memverifikasi & membangun aplikasi untuk produksi
- `npm run start` — Menjalankan hasil build produksi
