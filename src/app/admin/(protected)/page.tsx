import Link from "next/link";
import {
  BookCheck,
  BookOpen,
  Edit3,
  Eye,
  FilePenLine,
  Layers,
  Mail,
  Plus,
  Settings,
  Star,
  Tags,
} from "lucide-react";
import { getAdminDashboardStats } from "@/lib/queries/admin-queries";
import { formatIndonesianDate } from "@/lib/slug";

export const metadata = {
  title: "Dashboard Admin CMS",
};

export default async function AdminDashboardPage() {
  const stats = await getAdminDashboardStats();

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-terracotta mb-1">
            Ringkasan Redaksi
          </p>
          <h1 className="font-serif text-3xl font-bold text-ink">
            Dashboard Suka Cerita
          </h1>
        </div>

        <Link
          href="/admin/karya/baru"
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-terracotta hover:bg-terracotta-dark text-white text-sm font-medium transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>Tambah Karya Baru</span>
        </Link>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-paper border border-border-warm p-5">
          <div className="flex items-center justify-between text-ink-soft mb-2">
            <span className="text-xs font-medium">Total Karya</span>
            <BookOpen className="w-4 h-4 text-terracotta" />
          </div>
          <p className="font-serif text-3xl font-bold text-ink">
            {stats.totalWorks}
          </p>
        </div>

        <div className="rounded-2xl bg-paper border border-border-warm p-5">
          <div className="flex items-center justify-between text-ink-soft mb-2">
            <span className="text-xs font-medium">Sudah Terbit</span>
            <BookCheck className="w-4 h-4 text-emerald-700" />
          </div>
          <p className="font-serif text-3xl font-bold text-ink">
            {stats.publishedWorks}
          </p>
        </div>

        <div className="rounded-2xl bg-paper border border-border-warm p-5">
          <div className="flex items-center justify-between text-ink-soft mb-2">
            <span className="text-xs font-medium">Masih Draf</span>
            <FilePenLine className="w-4 h-4 text-amber-700" />
          </div>
          <p className="font-serif text-3xl font-bold text-ink">
            {stats.draftWorks}
          </p>
        </div>

        <Link
          href="/admin/pesan"
          className="rounded-2xl bg-paper border border-border-warm p-5 hover:border-terracotta/50 transition-colors"
        >
          <div className="flex items-center justify-between text-ink-soft mb-2">
            <span className="text-xs font-medium">Pesan Belum Dibaca</span>
            <Mail className="w-4 h-4 text-terracotta" />
          </div>
          <p className="font-serif text-3xl font-bold text-ink">
            {stats.unreadMessages}
          </p>
        </Link>
      </div>

      {/* Quick Shortcuts */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Link
          href="/admin/unggulan"
          className="rounded-2xl bg-paper border border-border-warm p-4 hover:bg-sand/50 transition-colors flex items-center gap-3"
        >
          <div className="w-10 h-10 rounded-xl bg-sand text-terracotta flex items-center justify-center shrink-0">
            <Star className="w-5 h-5" />
          </div>
          <div>
            <p className="font-medium text-sm text-ink">Karya Unggulan</p>
            <p className="text-xs text-ink-muted">Atur rak utama Beranda</p>
          </div>
        </Link>

        <Link
          href="/admin/taksonomi"
          className="rounded-2xl bg-paper border border-border-warm p-4 hover:bg-sand/50 transition-colors flex items-center gap-3"
        >
          <div className="w-10 h-10 rounded-xl bg-sand text-terracotta flex items-center justify-center shrink-0">
            <Tags className="w-5 h-5" />
          </div>
          <div>
            <p className="font-medium text-sm text-ink">Kategori, Genre &amp; Tag</p>
            <p className="text-xs text-ink-muted">Kelola filter katalog</p>
          </div>
        </Link>

        <Link
          href="/admin/pengaturan"
          className="rounded-2xl bg-paper border border-border-warm p-4 hover:bg-sand/50 transition-colors flex items-center gap-3"
        >
          <div className="w-10 h-10 rounded-xl bg-sand text-terracotta flex items-center justify-center shrink-0">
            <Settings className="w-5 h-5" />
          </div>
          <div>
            <p className="font-medium text-sm text-ink">Pengaturan Situs</p>
            <p className="text-xs text-ink-muted">
              Beranda, Tentang, Kontak &amp; Logo
            </p>
          </div>
        </Link>
      </div>

      {/* Recent Works */}
      <section className="rounded-2xl bg-paper border border-border-warm p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-xl font-bold text-ink">
            Karya Terakhir Diperbarui
          </h2>
          <Link
            href="/admin/karya"
            className="text-xs font-medium text-terracotta hover:underline"
          >
            Lihat Semua
          </Link>
        </div>

        {stats.recentWorks.length === 0 ? (
          <p className="text-sm text-ink-muted py-6 text-center">
            Belum ada karya. Mulai dengan menekan tombol &quot;Tambah Karya
            Baru&quot;.
          </p>
        ) : (
          <div className="divide-y divide-border-warm">
            {stats.recentWorks.map((work) => (
              <div
                key={work.id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
                    <span
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                        work.publication_status === "published"
                          ? "bg-emerald-100 text-emerald-900"
                          : "bg-amber-100 text-amber-900"
                      }`}
                    >
                      {work.publication_status === "published"
                        ? "Terbit"
                        : "Draf"}
                    </span>
                    {work.category && (
                      <span className="text-[11px] text-ink-muted">
                        {work.category.name}
                      </span>
                    )}
                    {work.is_sample && (
                      <span className="text-[11px] px-1.5 py-0.5 rounded border border-border-strong text-ink-muted">
                        Contoh
                      </span>
                    )}
                  </div>
                  <p className="font-serif font-bold text-ink truncate">
                    {work.title}
                  </p>
                  <p className="text-xs text-ink-muted">
                    Diperbarui {formatIndonesianDate(work.updated_at)}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Link
                    href={`/admin/karya/${work.id}`}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-border-strong bg-cream hover:bg-sand text-xs font-medium text-ink"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </Link>
                  {work.category?.supports_chapters && (
                    <Link
                      href={`/admin/karya/${work.id}/bab`}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-border-strong bg-cream hover:bg-sand text-xs font-medium text-ink"
                    >
                      <Layers className="w-3.5 h-3.5" />
                      <span>Bab</span>
                    </Link>
                  )}
                  <Link
                    href={`/admin/pratinjau/${work.id}`}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-border-strong bg-cream hover:bg-sand text-xs font-medium text-ink"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Pratinjau</span>
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
