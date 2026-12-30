import Link from "next/link";
import { ArrowUp, ArrowUpRight } from "lucide-react";
import type { SiteSettings } from "@/types/database";

export function PublicFooter({ settings }: { settings: SiteSettings }) {
  const year = new Date().getFullYear();

  return (
    <footer className="relative z-[2] mt-auto bg-[var(--bg-paper)] border-t border-border-warm pb-[env(safe-area-inset-bottom)] [content-visibility:auto] [contain-intrinsic-size:auto_340px]">
      <div className="site-container py-12 sm:py-16">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-8 md:gap-10 pb-10 border-b border-border-warm">
          {/* Kolom 1 — Wordmark & Kolofon */}
          <div className="space-y-4">
            <div className="space-y-1">
              <p className="editorial-meta text-ink-muted">
                Kolofon · Est. {year}
              </p>
              <Link
                href="/"
                className="font-serif text-2xl sm:text-3xl font-semibold text-ink hover:text-terracotta transition-colors inline-block"
              >
                {settings.site_name}
              </Link>
              <p className="font-serif italic text-sm text-ink-soft">
                oleh {settings.author_name}
              </p>
            </div>

            <p className="text-xs sm:text-sm text-ink-soft leading-relaxed max-w-[38ch]">
              {settings.footer_note}
            </p>
          </div>

          {/* Kolom 2 — Daftar Halaman */}
          <div className="space-y-2.5">
            <p className="editorial-meta text-ink-muted">Daftar Halaman</p>
            <ul className="space-y-0.5 text-sm text-ink-soft">
              {[
                { href: "/", label: "Beranda" },
                { href: "/#feed-suka-cerita", label: "Feed IG" },
                { href: "/katalog", label: "Katalog Karya" },
                { href: "/tentang", label: "Tentang Penulis" },
                { href: "/kontak", label: "Kontak" },
              ].map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="ink-underline inline-flex py-1.5 hover:text-terracotta transition-colors"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Kolom 3 — Korespondensi & Arsip */}
          <div className="space-y-3 sm:col-span-2 md:col-span-1">
            <p className="editorial-meta text-ink-muted">
              Korespondensi &amp; Arsip
            </p>

            {settings.social_links.length > 0 ? (
              <ul className="space-y-0.5 text-sm text-ink-soft">
                {settings.social_links.map((item, idx) => (
                  <li key={`${item.platform}-${idx}`}>
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ink-underline inline-flex items-center gap-1 py-1.5 hover:text-terracotta transition-colors"
                    >
                      <span>
                        {item.platform}
                        {item.label ? ` — ${item.label}` : ""}
                      </span>
                      <ArrowUpRight className="w-3.5 h-3.5 opacity-70" />
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-ink-soft leading-relaxed max-w-[34ch]">
                Catatan, surat pembaca, dan korespondensi dapat disampaikan
                melalui{" "}
                <Link
                  href="/kontak"
                  className="ink-underline inline-flex py-1 text-ink hover:text-terracotta font-medium"
                >
                  halaman Kontak
                </Link>
                .
              </p>
            )}
          </div>
        </div>

        {/* Baris Paling Bawah — Hak Cipta, Ke atas ↑, dan Ruang Redaksi */}
        <div className="pt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between text-xs text-ink-muted">
          <p className="leading-relaxed">
            &copy; {year} {settings.site_name} — {settings.author_name}.
          </p>
          <div className="flex flex-wrap items-center gap-5">
            <a
              href="#top"
              className="editorial-meta ink-underline inline-flex items-center gap-1 py-1.5 text-ink-soft hover:text-terracotta transition-colors"
            >
              <span>Ke atas</span>
              <ArrowUp className="w-3 h-3" />
            </a>
            <Link
              href="/admin/login"
              className="editorial-meta ink-underline inline-flex py-1.5 text-ink-muted hover:text-terracotta transition-colors"
            >
              Ruang Redaksi (Admin)
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
