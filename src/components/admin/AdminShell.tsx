"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookMarked,
  BookOpen,
  Camera,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  Settings,
  Star,
  Tags,
  X,
} from "lucide-react";
import { logoutAdminAction } from "@/actions/auth";

interface AdminShellProps {
  adminEmail: string;
  unreadCount: number;
  children: ReactNode;
}

const NAV_ITEMS = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { href: "/admin/karya", label: "Kelola Karya", icon: BookOpen, exact: false },
  { href: "/admin/unggulan", label: "Karya Unggulan", icon: Star, exact: false },
  {
    href: "/admin/feeds",
    label: "Feed Instagram",
    icon: Camera,
    exact: false,
  },
  {
    href: "/admin/taksonomi",
    label: "Kategori, Genre & Tag",
    icon: Tags,
    exact: false,
  },
  {
    href: "/admin/pengaturan",
    label: "Pengaturan Situs",
    icon: Settings,
    exact: false,
  },
  { href: "/admin/pesan", label: "Pesan Kontak", icon: Mail, exact: false },
];

export function AdminShell({
  adminEmail,
  unreadCount,
  children,
}: AdminShellProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isActive = (href: string, exact: boolean) => {
    if (exact) return pathname === href;
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const navContent = (
    <div className="flex flex-col h-full">
      <div className="px-5 py-5 border-b border-border-warm">
        <Link
          href="/admin"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-3"
        >
          <div className="w-9 h-9 rounded-xl bg-terracotta text-white flex items-center justify-center shrink-0">
            <BookMarked className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="font-serif text-lg font-bold text-ink leading-tight truncate">
              Suka Cerita
            </p>
            <p className="text-[11px] uppercase tracking-[0.16em] text-terracotta font-semibold">
              Admin CMS
            </p>
          </div>
        </Link>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const active = isActive(item.href, item.exact);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                active
                  ? "bg-terracotta text-white shadow-xs"
                  : "text-ink-soft hover:bg-sand hover:text-ink"
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </span>
              {item.href === "/admin/pesan" && unreadCount > 0 && (
                <span
                  className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                    active
                      ? "bg-white/20 text-white"
                      : "bg-terracotta/15 text-terracotta"
                  }`}
                >
                  {unreadCount}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-border-warm space-y-2.5">
        <Link
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center gap-2 w-full px-3.5 py-2 rounded-xl border border-border-strong bg-cream text-ink text-xs font-medium hover:bg-sand transition-colors"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          <span>Lihat Situs Publik</span>
        </Link>

        <div className="px-2 py-1 text-xs text-ink-muted truncate">
          {adminEmail}
        </div>

        <form action={logoutAdminAction}>
          <button
            type="submit"
            className="flex items-center justify-center gap-2 w-full px-3.5 py-2 rounded-xl text-xs font-medium text-red-800 hover:bg-red-50 border border-transparent hover:border-red-200 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Keluar</span>
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-cream flex flex-col lg:flex-row">
      {/* Mobile Header */}
      <header className="lg:hidden sticky top-0 z-30 bg-paper/95 backdrop-blur border-b border-border-warm px-4 py-3 flex items-center justify-between">
        <Link href="/admin" className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-terracotta text-white flex items-center justify-center">
            <BookMarked className="w-4 h-4" />
          </div>
          <span className="font-serif font-bold text-ink">Suka Cerita CMS</span>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label="Buka menu navigasi admin"
          className="p-2 rounded-lg border border-border-warm text-ink hover:bg-sand"
        >
          <Menu className="w-5 h-5" />
        </button>
      </header>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-ink/40"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-paper border-r border-border-warm h-full shadow-xl">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Tutup menu navigasi"
              className="absolute top-4 right-4 p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-sand"
            >
              <X className="w-5 h-5" />
            </button>
            {navContent}
          </aside>
        </div>
      )}

      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 bg-paper border-r border-border-warm sticky top-0 h-screen">
        {navContent}
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
        <div className="max-w-5xl mx-auto">{children}</div>
      </main>
    </div>
  );
}
