-- ============================================================================
-- DATA AWAL & KARYA CONTOH "SUKA CERITA" BY AHMAD FAREL
-- Semua karya contoh ditandai is_sample = true (label "Contoh") dan dapat dihapus dari CMS.
-- Tidak ada biografi, prestasi, atau testimoni fiktif.
-- ============================================================================

-- 1. Kategori default
INSERT INTO public.categories (name, slug, description, supports_chapters, sort_order)
VALUES
  ('Cerpen', 'cerpen', 'Kisah pendek pilihan untuk dibaca dalam satu duduk.', false, 1),
  ('Novel', 'novel', 'Kisah panjang bersambung yang tersusun dalam beberapa bab.', true, 2),
  ('Puisi', 'puisi', 'Rangkaian bait dan larik yang menjaga irama serta jeda.', false, 3),
  ('Buku', 'buku', 'Kumpulan tulisan, esai, atau buku lengkap berbab.', true, 4)
ON CONFLICT (slug) DO NOTHING;

-- 2. Genre awal
INSERT INTO public.genres (name, slug)
VALUES
  ('Fiksi Sastra', 'fiksi-sastra'),
  ('Drama', 'drama'),
  ('Refleksi', 'refleksi'),
  ('Romansa', 'romansa'),
  ('Slice of Life', 'slice-of-life')
ON CONFLICT (slug) DO NOTHING;

-- 3. Tag awal
INSERT INTO public.tags (name, slug)
VALUES
  ('Senja', 'senja'),
  ('Keluarga', 'keluarga'),
  ('Perjalanan', 'perjalanan'),
  ('Kota Kecil', 'kota-kecil'),
  ('Kenangan', 'kenangan')
ON CONFLICT (slug) DO NOTHING;

-- 4. Pengaturan Situs (Placeholder netral siap diubah dari Admin CMS)
INSERT INTO public.site_settings (
  id,
  site_name,
  author_name,
  hero_eyebrow,
  hero_title,
  hero_subtitle,
  hero_cta_text,
  about_title,
  about_content_html,
  contact_title,
  contact_intro,
  contact_email,
  social_links,
  footer_note
)
VALUES (
  1,
  'Suka Cerita',
  'Ahmad Farel',
  'Katalog & Ruang Baca Online',
  'Suka Cerita',
  'Ruang baca pribadi untuk kumpulan cerpen, novel, puisi, dan buku karya Ahmad Farel. Pilih satu sampul dari rak, seduh minuman hangat, dan mulai membaca.',
  'Jelajahi Katalog',
  'Tentang Penulis',
  '<p>[Placeholder — Silakan ubah bagian ini melalui menu <strong>Pengaturan Situs</strong> di Admin CMS untuk menuliskan profil singkat, latar belakang, dan perjalanan menulis Ahmad Farel.]</p><p>[Anda juga dapat menambahkan foto profil penulis serta catatan pribadi untuk para pembaca.]</p>',
  'Kontak',
  '[Placeholder — Silakan ubah teks pengantar halaman Kontak melalui Admin CMS untuk menampilkan informasi korespondensi, masukan pembaca, atau kerja sama penerbitan.]',
  '',
  '[]'::jsonb,
  'Seluruh karya tulis di situs ini merupakan hak cipta Ahmad Farel.'
)
ON CONFLICT (id) DO NOTHING;

-- 5. Karya Contoh (Semua diberi is_sample = true agar tampil label "Contoh" dan mudah dihapus)
DO $$
DECLARE
  v_cat_cerpen uuid;
  v_cat_novel uuid;
  v_cat_puisi uuid;
  v_cat_buku uuid;
  v_genre_sastra uuid;
  v_genre_refleksi uuid;
  v_genre_slice uuid;
  v_tag_senja uuid;
  v_tag_perjalanan uuid;
  v_tag_kota uuid;
  v_work_cerpen uuid;
  v_work_puisi uuid;
  v_work_novel uuid;
  v_work_buku uuid;
BEGIN
  SELECT id INTO v_cat_cerpen FROM public.categories WHERE slug = 'cerpen';
  SELECT id INTO v_cat_novel FROM public.categories WHERE slug = 'novel';
  SELECT id INTO v_cat_puisi FROM public.categories WHERE slug = 'puisi';
  SELECT id INTO v_cat_buku FROM public.categories WHERE slug = 'buku';

  SELECT id INTO v_genre_sastra FROM public.genres WHERE slug = 'fiksi-sastra';
  SELECT id INTO v_genre_refleksi FROM public.genres WHERE slug = 'refleksi';
  SELECT id INTO v_genre_slice FROM public.genres WHERE slug = 'slice-of-life';

  SELECT id INTO v_tag_senja FROM public.tags WHERE slug = 'senja';
  SELECT id INTO v_tag_perjalanan FROM public.tags WHERE slug = 'perjalanan';
  SELECT id INTO v_tag_kota FROM public.tags WHERE slug = 'kota-kecil';

  -- Contoh 1: Cerpen
  INSERT INTO public.works (
    title, slug, synopsis, content_html, category_id,
    publication_status, story_status, is_featured, featured_order,
    is_sample, is_poetry_format, published_at
  )
  VALUES (
    'Kedai Kopi di Ujung Stasiun (Contoh)',
    'contoh-kedai-kopi-di-ujung-stasiun',
    'Karya contoh untuk memperlihatkan tampilan cerpen di katalog dan ruang baca. Anda dapat mengedit atau menghapus karya ini kapan saja melalui Admin CMS.',
    '<p>Hujan tipis turun tepat ketika kereta sore melambat di peron kedua. Di seberang pagar besi stasiun, lampu kuning dari sebuah kedai kopi kecil menyala lebih awal daripada lampu jalan.</p><p>Ini adalah paragraf contoh untuk menguji kenyamanan tipografi ruang baca di <strong>Suka Cerita</strong>. Anda dapat mencoba mengganti ukuran huruf atau berpindah antara mode <em>Terang</em>, <em>Sepia</em>, dan <em>Gelap</em> di bilah atas.</p><blockquote><p>Setiap cerita yang baik selalu membutuhkan ruang yang tenang untuk dibaca.</p></blockquote><p>Silakan hapus karya contoh ini lewat menu <strong>Kelola Karya</strong> di Admin CMS setelah Anda mulai mengunggah karya asli Anda sendiri.</p>',
    v_cat_cerpen,
    'published',
    'completed',
    true,
    1,
    true,
    false,
    now() - interval '3 days'
  )
  ON CONFLICT (slug) DO NOTHING
  RETURNING id INTO v_work_cerpen;

  -- Contoh 2: Puisi (menunjukkan pelestarian jeda baris & bait utuh)
  INSERT INTO public.works (
    title, slug, synopsis, content_html, category_id,
    publication_status, story_status, is_featured, featured_order,
    is_sample, is_poetry_format, published_at
  )
  VALUES (
    'Catatan Hujan di Jendela Kaca (Contoh)',
    'contoh-catatan-hujan-di-jendela-kaca',
    'Karya puisi contoh untuk memperlihatkan bagaimana jeda baris dan pembagian bait tetap utuh di ruang baca. Dapat dihapus dari Admin CMS.',
    '<p>Di balik kaca yang mengembun pelan,<br>angin sore menitipkan nama-nama lama,<br>yang tak sempat ditulis di pinggir buku,<br>namun tinggal di sela diam.</p><p>Satu baris jatuh,<br>disusul jeda yang sengaja dibiarkan utuh,<br>sebab puisi tidak tergesa-gesa<br>mencapai halaman terakhir.</p>',
    v_cat_puisi,
    'published',
    'completed',
    true,
    2,
    true,
    true,
    now() - interval '2 days'
  )
  ON CONFLICT (slug) DO NOTHING
  RETURNING id INTO v_work_puisi;

  -- Contoh 3: Novel berbab
  INSERT INTO public.works (
    title, slug, synopsis, content_html, category_id,
    publication_status, story_status, is_featured, featured_order,
    is_sample, is_poetry_format, published_at
  )
  VALUES (
    'Rumah Buku di Jalan Kemuning (Contoh)',
    'contoh-rumah-buku-di-jalan-kemuning',
    'Novel contoh berbab untuk menguji daftar bab, navigasi bab sebelumnya/berikutnya, dan penyimpanan progres baca di browser. Dapat dihapus dari Admin CMS.',
    '',
    v_cat_novel,
    'published',
    'ongoing',
    true,
    3,
    true,
    false,
    now() - interval '1 day'
  )
  ON CONFLICT (slug) DO NOTHING
  RETURNING id INTO v_work_novel;

  IF v_work_novel IS NOT NULL THEN
    INSERT INTO public.chapters (work_id, title, slug, content_html, chapter_order, publication_status, published_at)
    VALUES
      (
        v_work_novel,
        'Bab 1: Rak Kayu di Sudut Ruangan',
        'bab-1-rak-kayu-di-sudut-ruangan',
        '<p>Pagi di Jalan Kemuning selalu dimulai dari bunyi daun pintu kayu yang didorong perlahan. Aroma kertas tua menyapa siapa saja yang melangkah masuk.</p><p>Bab ini adalah bab contoh pertama. Gunakan tombol <strong>Bab Berikutnya</strong> di bagian bawah halaman untuk menguji perpindahan antarbab dan fitur simpan progres baca otomatis.</p>',
        1,
        'published',
        now() - interval '1 day'
      ),
      (
        v_work_novel,
        'Bab 2: Daftar Judul yang Belum Selesai',
        'bab-2-daftar-judul-yang-belum-selesai',
        '<p>Di atas meja kasir tergeletak sebuah buku catatan bersampul kain cokelat. Halamannya penuh catatan kecil tentang naskah-naskah yang masih menunggu diselesaikan.</p><p>Di Admin CMS, Anda dapat menambah bab baru, mengubah status bab menjadi Draf atau Terbit, dan mengurutkan ulang susunan bab dengan mudah.</p>',
        2,
        'published',
        now() - interval '12 hours'
      )
    ON CONFLICT (work_id, slug) DO NOTHING;
  END IF;

  -- Contoh 4: Buku berbab
  INSERT INTO public.works (
    title, slug, synopsis, content_html, category_id,
    publication_status, story_status, is_featured, featured_order,
    is_sample, is_poetry_format, published_at
  )
  VALUES (
    'Sketsa Catatan Harian (Contoh)',
    'contoh-sketsa-catatan-harian',
    'Buku contoh berisi satu bagian pembuka untuk memperlihatkan kategori Buku di rak katalog. Dapat dihapus dari Admin CMS.',
    '',
    v_cat_buku,
    'published',
    'completed',
    false,
    0,
    true,
    false,
    now() - interval '4 days'
  )
  ON CONFLICT (slug) DO NOTHING
  RETURNING id INTO v_work_buku;

  IF v_work_buku IS NOT NULL THEN
    INSERT INTO public.chapters (work_id, title, slug, content_html, chapter_order, publication_status, published_at)
    VALUES (
      v_work_buku,
      'Pengantar: Tentang Menyimpan Cerita',
      'pengantar-tentang-menyimpan-cerita',
      '<h2>Catatan Pengantar</h2><p>Ini adalah bagian contoh untuk kategori Buku. Anda dapat menyusun bab-bab buku atau kumpulan esai secara berurutan melalui halaman Kelola Bab di Admin CMS.</p>',
      1,
      'published',
      now() - interval '4 days'
    )
    ON CONFLICT (work_id, slug) DO NOTHING;
  END IF;

  -- Relasi Genre & Tag untuk karya contoh
  IF v_work_cerpen IS NOT NULL AND v_genre_slice IS NOT NULL THEN
    INSERT INTO public.work_genres (work_id, genre_id) VALUES (v_work_cerpen, v_genre_slice) ON CONFLICT DO NOTHING;
  END IF;
  IF v_work_cerpen IS NOT NULL AND v_tag_senja IS NOT NULL THEN
    INSERT INTO public.work_tags (work_id, tag_id) VALUES (v_work_cerpen, v_tag_senja) ON CONFLICT DO NOTHING;
  END IF;

  IF v_work_puisi IS NOT NULL AND v_genre_refleksi IS NOT NULL THEN
    INSERT INTO public.work_genres (work_id, genre_id) VALUES (v_work_puisi, v_genre_refleksi) ON CONFLICT DO NOTHING;
  END IF;
  IF v_work_puisi IS NOT NULL AND v_tag_senja IS NOT NULL THEN
    INSERT INTO public.work_tags (work_id, tag_id) VALUES (v_work_puisi, v_tag_senja) ON CONFLICT DO NOTHING;
  END IF;

  IF v_work_novel IS NOT NULL AND v_genre_sastra IS NOT NULL THEN
    INSERT INTO public.work_genres (work_id, genre_id) VALUES (v_work_novel, v_genre_sastra) ON CONFLICT DO NOTHING;
  END IF;
  IF v_work_novel IS NOT NULL AND v_tag_kota IS NOT NULL THEN
    INSERT INTO public.work_tags (work_id, tag_id) VALUES (v_work_novel, v_tag_kota) ON CONFLICT DO NOTHING;
  END IF;

  IF v_work_buku IS NOT NULL AND v_genre_refleksi IS NOT NULL THEN
    INSERT INTO public.work_genres (work_id, genre_id) VALUES (v_work_buku, v_genre_refleksi) ON CONFLICT DO NOTHING;
  END IF;
  IF v_work_buku IS NOT NULL AND v_tag_perjalanan IS NOT NULL THEN
    INSERT INTO public.work_tags (work_id, tag_id) VALUES (v_work_buku, v_tag_perjalanan) ON CONFLICT DO NOTHING;
  END IF;
END $$;
