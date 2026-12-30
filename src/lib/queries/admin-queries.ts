import {
  getAdminChaptersByWorkId as repoGetAdminChaptersByWorkId,
  getAdminContactMessages as repoGetAdminContactMessages,
  getAdminDashboardStats as repoGetAdminDashboardStats,
  getAdminFeedPosts as repoGetAdminFeedPosts,
  getAdminFeedStats as repoGetAdminFeedStats,
  getAdminSiteSettings as repoGetAdminSiteSettings,
  getAdminTaxonomies as repoGetAdminTaxonomies,
  getAdminWorkById as repoGetAdminWorkById,
  getAdminWorks as repoGetAdminWorks,
  getInstagramSettings as repoGetInstagramSettings,
} from "@/lib/repository";
import type {
  Category,
  Chapter,
  ContactMessage,
  FeedDashboardStats,
  FeedPost,
  Genre,
  InstagramSettings,
  SiteSettings,
  Tag,
  WorkWithRelations,
} from "@/types/database";

export async function getAdminDashboardStats() {
  return repoGetAdminDashboardStats();
}

export async function getAdminWorks(): Promise<WorkWithRelations[]> {
  return repoGetAdminWorks();
}

export async function getAdminWorkById(
  id: string
): Promise<WorkWithRelations | null> {
  return repoGetAdminWorkById(id);
}

export async function getAdminChaptersByWorkId(
  workId: string
): Promise<Chapter[]> {
  return repoGetAdminChaptersByWorkId(workId);
}

export async function getAdminTaxonomies(): Promise<{
  categories: Category[];
  genres: Genre[];
  tags: Tag[];
}> {
  return repoGetAdminTaxonomies();
}

export async function getAdminSiteSettings(): Promise<SiteSettings> {
  return repoGetAdminSiteSettings();
}

export async function getAdminContactMessages(): Promise<ContactMessage[]> {
  return repoGetAdminContactMessages();
}

export async function getAdminInstagramSettings(): Promise<InstagramSettings> {
  return repoGetInstagramSettings();
}

export async function getAdminFeedPosts(): Promise<FeedPost[]> {
  return repoGetAdminFeedPosts();
}

export async function getAdminFeedStats(): Promise<FeedDashboardStats> {
  return repoGetAdminFeedStats();
}
