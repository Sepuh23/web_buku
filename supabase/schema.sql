-- ============================================================================
-- SKEMA DATABASE "SUKA CERITA" BY AHMAD FAREL
-- PostgreSQL / Supabase dengan Row Level Security (RLS) ketat
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. TABEL ADMIN TUNGGAL (PEMILIK) & HELPER KEAMANAN
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.admin_users (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.admin_users FROM anon;
GRANT SELECT ON public.admin_users TO authenticated;

DROP POLICY IF EXISTS "admin_users_select_own" ON public.admin_users;
CREATE POLICY "admin_users_select_own"
  ON public.admin_users
  FOR SELECT
  TO authenticated
  USING (user_id = (select auth.uid()));

-- Helper SECURITY INVOKER (tidak melewati RLS, hanya mengecek baris milik user sendiri)
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_users
    WHERE user_id = (select auth.uid())
  );
$$;

GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

-- Trigger otomatis memperbarui kolom updated_at
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 2. TAKSONOMI: KATEGORI, GENRE, TAG
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE CHECK (char_length(trim(name)) BETWEEN 1 AND 80),
  slug text NOT NULL UNIQUE CHECK (char_length(trim(slug)) BETWEEN 1 AND 100),
  description text NOT NULL DEFAULT '',
  supports_chapters boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.genres (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE CHECK (char_length(trim(name)) BETWEEN 1 AND 80),
  slug text NOT NULL UNIQUE CHECK (char_length(trim(slug)) BETWEEN 1 AND 100),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.tags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE CHECK (char_length(trim(name)) BETWEEN 1 AND 80),
  slug text NOT NULL UNIQUE CHECK (char_length(trim(slug)) BETWEEN 1 AND 100),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 3. KARYA & BAB
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.works (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 200),
  slug text NOT NULL UNIQUE CHECK (char_length(trim(slug)) BETWEEN 1 AND 220),
  synopsis text NOT NULL DEFAULT '',
  content_html text NOT NULL DEFAULT '',
  cover_url text,
  category_id uuid NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
  publication_status text NOT NULL DEFAULT 'draft'
    CHECK (publication_status IN ('draft', 'published')),
  story_status text NOT NULL DEFAULT 'completed'
    CHECK (story_status IN ('ongoing', 'completed')),
  is_featured boolean NOT NULL DEFAULT false,
  featured_order integer NOT NULL DEFAULT 0,
  is_sample boolean NOT NULL DEFAULT false,
  is_poetry_format boolean NOT NULL DEFAULT false,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS works_category_id_idx
  ON public.works (category_id);

CREATE INDEX IF NOT EXISTS works_published_list_idx
  ON public.works (published_at DESC NULLS LAST, created_at DESC)
  WHERE publication_status = 'published';

CREATE INDEX IF NOT EXISTS works_featured_idx
  ON public.works (featured_order ASC, published_at DESC NULLS LAST)
  WHERE publication_status = 'published' AND is_featured = true;

DROP TRIGGER IF EXISTS works_set_updated_at ON public.works;
CREATE TRIGGER works_set_updated_at
  BEFORE UPDATE ON public.works
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.work_genres (
  work_id uuid NOT NULL REFERENCES public.works(id) ON DELETE CASCADE,
  genre_id uuid NOT NULL REFERENCES public.genres(id) ON DELETE CASCADE,
  PRIMARY KEY (work_id, genre_id)
);

CREATE INDEX IF NOT EXISTS work_genres_genre_id_idx
  ON public.work_genres (genre_id);

CREATE TABLE IF NOT EXISTS public.work_tags (
  work_id uuid NOT NULL REFERENCES public.works(id) ON DELETE CASCADE,
  tag_id uuid NOT NULL REFERENCES public.tags(id) ON DELETE CASCADE,
  PRIMARY KEY (work_id, tag_id)
);

CREATE INDEX IF NOT EXISTS work_tags_tag_id_idx
  ON public.work_tags (tag_id);

CREATE TABLE IF NOT EXISTS public.chapters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  work_id uuid NOT NULL REFERENCES public.works(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 200),
  slug text NOT NULL CHECK (char_length(trim(slug)) BETWEEN 1 AND 220),
  content_html text NOT NULL DEFAULT '',
  chapter_order integer NOT NULL DEFAULT 1,
  publication_status text NOT NULL DEFAULT 'draft'
    CHECK (publication_status IN ('draft', 'published')),
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (work_id, slug)
);

CREATE INDEX IF NOT EXISTS chapters_work_id_order_idx
  ON public.chapters (work_id, chapter_order ASC);

CREATE INDEX IF NOT EXISTS chapters_published_idx
  ON public.chapters (work_id, chapter_order ASC)
  WHERE publication_status = 'published';

DROP TRIGGER IF EXISTS chapters_set_updated_at ON public.chapters;
CREATE TRIGGER chapters_set_updated_at
  BEFORE UPDATE ON public.chapters
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 4. PENGATURAN SITUS (SINGLETON) & PESAN KONTAK
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.site_settings (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  site_name text NOT NULL DEFAULT 'Suka Cerita',
  author_name text NOT NULL DEFAULT 'Ahmad Farel',
  logo_url text,
  hero_eyebrow text NOT NULL DEFAULT 'Katalog & Ruang Baca Online',
  hero_title text NOT NULL DEFAULT 'Suka Cerita',
  hero_subtitle text NOT NULL DEFAULT 'Kumpulan cerpen, novel, puisi, dan buku karya Ahmad Farel. Pilih karya dari rak dan nikmati pengalaman membaca yang hangat dan tenang.',
  hero_cta_text text NOT NULL DEFAULT 'Jelajahi Katalog',
  about_title text NOT NULL DEFAULT 'Tentang Penulis',
  about_content_html text NOT NULL DEFAULT '<p>[Placeholder: Isi biografi, latar belakang, dan perjalanan menulis Ahmad Farel melalui menu Pengaturan Situs di Admin CMS.]</p>',
  about_photo_url text,
  contact_title text NOT NULL DEFAULT 'Kontak',
  contact_intro text NOT NULL DEFAULT '[Placeholder: Isi catatan sambutan untuk pembaca atau informasi korespondensi melalui menu Pengaturan Situs di Admin CMS.]',
  contact_email text NOT NULL DEFAULT '',
  social_links jsonb NOT NULL DEFAULT '[]'::jsonb,
  footer_note text NOT NULL DEFAULT 'Seluruh karya tulis di situs ini merupakan hak cipta Ahmad Farel.',
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS site_settings_set_updated_at ON public.site_settings;
CREATE TRIGGER site_settings_set_updated_at
  BEFORE UPDATE ON public.site_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.contact_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 120),
  email text NOT NULL CHECK (char_length(trim(email)) BETWEEN 3 AND 200),
  subject text NOT NULL CHECK (char_length(trim(subject)) BETWEEN 1 AND 200),
  message text NOT NULL CHECK (char_length(trim(message)) BETWEEN 1 AND 5000),
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS contact_messages_created_idx
  ON public.contact_messages (is_read ASC, created_at DESC);

-- ----------------------------------------------------------------------------
-- 5. HAK AKSES TABEL & ROW LEVEL SECURITY (RLS)
-- ----------------------------------------------------------------------------

GRANT SELECT ON public.categories, public.genres, public.tags, public.works,
  public.work_genres, public.work_tags, public.chapters, public.site_settings
  TO anon, authenticated;

GRANT INSERT, UPDATE, DELETE ON public.categories, public.genres, public.tags,
  public.works, public.work_genres, public.work_tags, public.chapters,
  public.site_settings
  TO authenticated;

GRANT INSERT ON public.contact_messages TO anon, authenticated;
GRANT SELECT, UPDATE, DELETE ON public.contact_messages TO authenticated;

-- Aktifkan RLS di semua tabel
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.genres ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.works ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.work_genres ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.work_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chapters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;

-- Policies: categories
DROP POLICY IF EXISTS "categories_public_read" ON public.categories;
CREATE POLICY "categories_public_read" ON public.categories
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "categories_admin_insert" ON public.categories;
CREATE POLICY "categories_admin_insert" ON public.categories
  FOR INSERT TO authenticated WITH CHECK ((select public.is_admin()));

DROP POLICY IF EXISTS "categories_admin_update" ON public.categories;
CREATE POLICY "categories_admin_update" ON public.categories
  FOR UPDATE TO authenticated
  USING ((select public.is_admin()))
  WITH CHECK ((select public.is_admin()));

DROP POLICY IF EXISTS "categories_admin_delete" ON public.categories;
CREATE POLICY "categories_admin_delete" ON public.categories
  FOR DELETE TO authenticated USING ((select public.is_admin()));

-- Policies: genres
DROP POLICY IF EXISTS "genres_public_read" ON public.genres;
CREATE POLICY "genres_public_read" ON public.genres
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "genres_admin_insert" ON public.genres;
CREATE POLICY "genres_admin_insert" ON public.genres
  FOR INSERT TO authenticated WITH CHECK ((select public.is_admin()));

DROP POLICY IF EXISTS "genres_admin_update" ON public.genres;
CREATE POLICY "genres_admin_update" ON public.genres
  FOR UPDATE TO authenticated
  USING ((select public.is_admin()))
  WITH CHECK ((select public.is_admin()));

DROP POLICY IF EXISTS "genres_admin_delete" ON public.genres;
CREATE POLICY "genres_admin_delete" ON public.genres
  FOR DELETE TO authenticated USING ((select public.is_admin()));

-- Policies: tags
DROP POLICY IF EXISTS "tags_public_read" ON public.tags;
CREATE POLICY "tags_public_read" ON public.tags
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "tags_admin_insert" ON public.tags;
CREATE POLICY "tags_admin_insert" ON public.tags
  FOR INSERT TO authenticated WITH CHECK ((select public.is_admin()));

DROP POLICY IF EXISTS "tags_admin_update" ON public.tags;
CREATE POLICY "tags_admin_update" ON public.tags
  FOR UPDATE TO authenticated
  USING ((select public.is_admin()))
  WITH CHECK ((select public.is_admin()));

DROP POLICY IF EXISTS "tags_admin_delete" ON public.tags;
CREATE POLICY "tags_admin_delete" ON public.tags
  FOR DELETE TO authenticated USING ((select public.is_admin()));

-- Policies: works (DRAF TERTUTUP TOTAL DARI PUBLIK)
DROP POLICY IF EXISTS "works_anon_published_only" ON public.works;
CREATE POLICY "works_anon_published_only" ON public.works
  FOR SELECT TO anon
  USING (publication_status = 'published');

DROP POLICY IF EXISTS "works_auth_published_or_admin" ON public.works;
CREATE POLICY "works_auth_published_or_admin" ON public.works
  FOR SELECT TO authenticated
  USING (publication_status = 'published' OR (select public.is_admin()));

DROP POLICY IF EXISTS "works_admin_insert" ON public.works;
CREATE POLICY "works_admin_insert" ON public.works
  FOR INSERT TO authenticated WITH CHECK ((select public.is_admin()));

DROP POLICY IF EXISTS "works_admin_update" ON public.works;
CREATE POLICY "works_admin_update" ON public.works
  FOR UPDATE TO authenticated
  USING ((select public.is_admin()))
  WITH CHECK ((select public.is_admin()));

DROP POLICY IF EXISTS "works_admin_delete" ON public.works;
CREATE POLICY "works_admin_delete" ON public.works
  FOR DELETE TO authenticated USING ((select public.is_admin()));

-- Policies: work_genres
DROP POLICY IF EXISTS "work_genres_anon_published" ON public.work_genres;
CREATE POLICY "work_genres_anon_published" ON public.work_genres
  FOR SELECT TO anon
  USING (
    EXISTS (
      SELECT 1 FROM public.works w
      WHERE w.id = work_genres.work_id AND w.publication_status = 'published'
    )
  );

DROP POLICY IF EXISTS "work_genres_auth_published_or_admin" ON public.work_genres;
CREATE POLICY "work_genres_auth_published_or_admin" ON public.work_genres
  FOR SELECT TO authenticated
  USING (
    (select public.is_admin())
    OR EXISTS (
      SELECT 1 FROM public.works w
      WHERE w.id = work_genres.work_id AND w.publication_status = 'published'
    )
  );

DROP POLICY IF EXISTS "work_genres_admin_insert" ON public.work_genres;
CREATE POLICY "work_genres_admin_insert" ON public.work_genres
  FOR INSERT TO authenticated WITH CHECK ((select public.is_admin()));

DROP POLICY IF EXISTS "work_genres_admin_delete" ON public.work_genres;
CREATE POLICY "work_genres_admin_delete" ON public.work_genres
  FOR DELETE TO authenticated USING ((select public.is_admin()));

-- Policies: work_tags
DROP POLICY IF EXISTS "work_tags_anon_published" ON public.work_tags;
CREATE POLICY "work_tags_anon_published" ON public.work_tags
  FOR SELECT TO anon
  USING (
    EXISTS (
      SELECT 1 FROM public.works w
      WHERE w.id = work_tags.work_id AND w.publication_status = 'published'
    )
  );

DROP POLICY IF EXISTS "work_tags_auth_published_or_admin" ON public.work_tags;
CREATE POLICY "work_tags_auth_published_or_admin" ON public.work_tags
  FOR SELECT TO authenticated
  USING (
    (select public.is_admin())
    OR EXISTS (
      SELECT 1 FROM public.works w
      WHERE w.id = work_tags.work_id AND w.publication_status = 'published'
    )
  );

DROP POLICY IF EXISTS "work_tags_admin_insert" ON public.work_tags;
CREATE POLICY "work_tags_admin_insert" ON public.work_tags
  FOR INSERT TO authenticated WITH CHECK ((select public.is_admin()));

DROP POLICY IF EXISTS "work_tags_admin_delete" ON public.work_tags;
CREATE POLICY "work_tags_admin_delete" ON public.work_tags
  FOR DELETE TO authenticated USING ((select public.is_admin()));

-- Policies: chapters (BAB DRAF & BAB DARI KARYA DRAF TERTUTUP DARI PUBLIK)
DROP POLICY IF EXISTS "chapters_anon_published_only" ON public.chapters;
CREATE POLICY "chapters_anon_published_only" ON public.chapters
  FOR SELECT TO anon
  USING (
    publication_status = 'published'
    AND EXISTS (
      SELECT 1 FROM public.works w
      WHERE w.id = chapters.work_id AND w.publication_status = 'published'
    )
  );

DROP POLICY IF EXISTS "chapters_auth_published_or_admin" ON public.chapters;
CREATE POLICY "chapters_auth_published_or_admin" ON public.chapters
  FOR SELECT TO authenticated
  USING (
    (select public.is_admin())
    OR (
      publication_status = 'published'
      AND EXISTS (
        SELECT 1 FROM public.works w
        WHERE w.id = chapters.work_id AND w.publication_status = 'published'
      )
    )
  );

DROP POLICY IF EXISTS "chapters_admin_insert" ON public.chapters;
CREATE POLICY "chapters_admin_insert" ON public.chapters
  FOR INSERT TO authenticated WITH CHECK ((select public.is_admin()));

DROP POLICY IF EXISTS "chapters_admin_update" ON public.chapters;
CREATE POLICY "chapters_admin_update" ON public.chapters
  FOR UPDATE TO authenticated
  USING ((select public.is_admin()))
  WITH CHECK ((select public.is_admin()));

DROP POLICY IF EXISTS "chapters_admin_delete" ON public.chapters;
CREATE POLICY "chapters_admin_delete" ON public.chapters
  FOR DELETE TO authenticated USING ((select public.is_admin()));

-- Policies: site_settings
DROP POLICY IF EXISTS "site_settings_public_read" ON public.site_settings;
CREATE POLICY "site_settings_public_read" ON public.site_settings
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "site_settings_admin_insert" ON public.site_settings;
CREATE POLICY "site_settings_admin_insert" ON public.site_settings
  FOR INSERT TO authenticated WITH CHECK ((select public.is_admin()));

DROP POLICY IF EXISTS "site_settings_admin_update" ON public.site_settings;
CREATE POLICY "site_settings_admin_update" ON public.site_settings
  FOR UPDATE TO authenticated
  USING ((select public.is_admin()))
  WITH CHECK ((select public.is_admin()));

-- Policies: contact_messages
DROP POLICY IF EXISTS "contact_messages_public_insert" ON public.contact_messages;
CREATE POLICY "contact_messages_public_insert" ON public.contact_messages
  FOR INSERT TO anon, authenticated
  WITH CHECK (is_read = false);

DROP POLICY IF EXISTS "contact_messages_admin_select" ON public.contact_messages;
CREATE POLICY "contact_messages_admin_select" ON public.contact_messages
  FOR SELECT TO authenticated USING ((select public.is_admin()));

DROP POLICY IF EXISTS "contact_messages_admin_update" ON public.contact_messages;
CREATE POLICY "contact_messages_admin_update" ON public.contact_messages
  FOR UPDATE TO authenticated
  USING ((select public.is_admin()))
  WITH CHECK ((select public.is_admin()));

DROP POLICY IF EXISTS "contact_messages_admin_delete" ON public.contact_messages;
CREATE POLICY "contact_messages_admin_delete" ON public.contact_messages
  FOR DELETE TO authenticated USING ((select public.is_admin()));

-- ----------------------------------------------------------------------------
-- 6. SUPABASE STORAGE BUCKETS & KEBIJAKAN RLS
-- ----------------------------------------------------------------------------

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  (
    'covers',
    'covers',
    true,
    5242880,
    ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']
  ),
  (
    'site-assets',
    'site-assets',
    true,
    5242880,
    ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml', 'image/avif']
  )
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "storage_public_read_media" ON storage.objects;
CREATE POLICY "storage_public_read_media"
  ON storage.objects
  FOR SELECT
  TO anon, authenticated
  USING (bucket_id IN ('covers', 'site-assets'));

DROP POLICY IF EXISTS "storage_admin_insert_media" ON storage.objects;
CREATE POLICY "storage_admin_insert_media"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id IN ('covers', 'site-assets')
    AND (select public.is_admin())
  );

DROP POLICY IF EXISTS "storage_admin_update_media" ON storage.objects;
CREATE POLICY "storage_admin_update_media"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id IN ('covers', 'site-assets')
    AND (select public.is_admin())
  )
  WITH CHECK (
    bucket_id IN ('covers', 'site-assets')
    AND (select public.is_admin())
  );

DROP POLICY IF EXISTS "storage_admin_delete_media" ON storage.objects;
CREATE POLICY "storage_admin_delete_media"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id IN ('covers', 'site-assets')
    AND (select public.is_admin())
  );
