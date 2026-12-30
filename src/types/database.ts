export type PublicationStatus = "draft" | "published";
export type StoryStatus = "ongoing" | "completed";
export type ContentType = "quote" | "short_story" | "novel" | "poetry";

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
  content_type: ContentType;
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
  part_title: string;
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

export type FeedSource = "graph-api" | "instagram-url" | "manual";
export type FeedSourceType = "manual" | "instagram_import" | "instagram_sync";
export type FeedImportStatus = "idle" | "imported" | "failed";
export type FeedUnifiedContentType =
  | "quote"
  | "carousel"
  | "reel"
  | "short_story"
  | "novel"
  | "poetry";
export type FeedInstagramType = "p" | "reel" | "tv";
export type FeedMediaType = "IMAGE" | "CAROUSEL_ALBUM" | "VIDEO" | "QUOTE";
export type FeedHighlightGroup =
  | "Terbaru"
  | "Cerpen"
  | "Novel"
  | "Puisi"
  | "Catatan";
export type FeedAccent = "terracotta" | "slate" | "ochre";

export interface ContentMediaItem {
  mediaId: string;
  contentId: string;
  mediaType: "image" | "video";
  mediaUrl: string;
  thumbnailUrl: string | null;
  width: number | null;
  height: number | null;
  slideOrder: number;
  altText: string;
}

export interface FeedSlide {
  imageUrl?: string;
  videoUrl?: string;
  videoPosterUrl?: string;
  thumbnailUrl?: string;
  width?: number;
  height?: number;
  alt: string;
  quoteText?: string;
  sublabel?: string;
}

export interface FeedPost {
  id: string;
  title?: string;
  slug?: string;
  source: FeedSource;
  sourceType: FeedSourceType;
  sourceUrl?: string;
  embedHtml?: string;
  instagramMediaId?: string;
  instagramShortcode?: string;
  instagramType?: FeedInstagramType;
  permalink?: string;
  mediaType: FeedMediaType;
  contentType: ContentType;
  feedContentType?: FeedUnifiedContentType;
  accent?: FeedAccent;
  coverImageUrl?: string;
  thumbnailUrl?: string;
  slides: FeedSlide[];
  media?: ContentMediaItem[];
  caption: string;
  description?: string;
  hashtags?: string[];
  category?: string;
  author?: string;
  publishedAt: string;
  status: PublicationStatus;
  importStatus: FeedImportStatus;
  importError?: string | null;
  linkedWorkId?: string;
  linkedWorkSlug?: string;
  linkedWorkTitle?: string;
  highlightGroup?: FeedHighlightGroup;
  isPinned: boolean;
  isVisible: boolean;
  isExample: boolean;
  sortOrder: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface FeedDashboardStats {
  total: number;
  published: number;
  draft: number;
  imported: number;
  failed: number;
}

export interface InstagramSettings {
  id: number;
  username: string;
  profile_url: string;
  bio: string;
  avatar_url: string | null;
  show_examples: boolean;
  hide_empty_categories: boolean;
  last_synced_at: string | null;
  last_sync_count: number;
  updated_at: string;
}

export const DEFAULT_INSTAGRAM_SETTINGS: InstagramSettings = {
  id: 1,
  username: "@sukacerita",
  profile_url: "",
  bio: "Potongan naskah, kutipan, dan arsip postingan Instagram karya Ahmad Farel.",
  avatar_url: null,
  show_examples: true,
  hide_empty_categories: false,
  last_synced_at: null,
  last_sync_count: 0,
  updated_at: new Date().toISOString(),
};
