export type PublicationStatus = "draft" | "published";
export type StoryStatus = "ongoing" | "completed";

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  supports_chapters: boolean;
  sort_order: number;
  created_at: string;
}

export interface Genre {
  id: string;
  name: string;
  slug: string;
  created_at: string;
}

export interface Tag {
  id: string;
  name: string;
  slug: string;
  created_at: string;
}

export interface Work {
  id: string;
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
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Chapter {
  id: string;
  work_id: string;
  title: string;
  slug: string;
  content_html: string;
  chapter_order: number;
  publication_status: PublicationStatus;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface WorkWithRelations extends Work {
  category: Category | null;
  genres: Genre[];
  tags: Tag[];
  chapters_count?: number;
  reading_minutes?: number | null;
}

export interface SocialLink {
  platform: string;
  label: string;
  url: string;
}

export interface SiteSettings {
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
  social_links: SocialLink[];
  footer_note: string;
  updated_at: string;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  is_read: boolean;
  created_at: string;
}

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  id: 1,
  site_name: "Suka Cerita",
  author_name: "Ahmad Farel",
  logo_url: null,
  hero_eyebrow: "Katalog & Ruang Baca Online",
  hero_title: "Suka Cerita",
  hero_subtitle:
    "Kumpulan cerpen, novel, puisi, dan buku karya Ahmad Farel. Pilih satu sampul dari rak dan nikmati ruang baca yang hangat dan tenang.",
  hero_cta_text: "Jelajahi Katalog",
  about_title: "Tentang Penulis",
  about_content_html:
    "<p>[Placeholder — Silakan ubah bagian ini melalui menu <strong>Pengaturan Situs</strong> di Admin CMS untuk menuliskan profil singkat Ahmad Farel.]</p>",
  about_photo_url: null,
  contact_title: "Kontak",
  contact_intro:
    "[Placeholder — Silakan ubah catatan sambutan halaman Kontak melalui menu Pengaturan Situs di Admin CMS.]",
  contact_email: "",
  social_links: [],
  footer_note: "Seluruh karya tulis di situs ini merupakan hak cipta Ahmad Farel.",
  updated_at: new Date().toISOString(),
};
