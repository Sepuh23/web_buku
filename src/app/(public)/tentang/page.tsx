import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { getPublicSiteSettings } from "@/lib/queries/public-queries";
import { sanitizeRichHtml } from "@/lib/sanitize";

export const metadata = {
  title: "Tentang Penulis",
};

export const dynamic = "force-dynamic";

export default async function AboutAuthorPage() {
  const settings = await getPublicSiteSettings();
  const safeAboutHtml = sanitizeRichHtml(settings.about_content_html);

  return (
    <main className="site-container py-12 sm:py-16 space-y-10">
      <header className="space-y-2 pb-6 border-b border-border-warm">
        <p className="editorial-meta text-terracotta">Catatan Biografi</p>
        <h1 className="font-serif text-4xl sm:text-5xl font-semibold text-ink tracking-[-0.015em]">
          {settings.about_title}
        </h1>
        <p className="font-serif italic text-lg text-ink-soft">
          {settings.author_name}
        </p>
      </header>

      <section className="print-surface rounded-[3px] p-6 sm:p-10">
        <div className="flex flex-col md:flex-row gap-8 items-start">
          {settings.about_photo_url && (
            <div className="w-40 h-48 sm:w-48 sm:h-56 rounded-[2px] overflow-hidden border border-border-warm bg-band shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={settings.about_photo_url}
                alt={settings.author_name}
                className="w-full h-full object-cover"
              />
            </div>
          )}

          <div
            className="editorial-prose text-base sm:text-lg text-ink max-w-[56ch] flex-1"
            dangerouslySetInnerHTML={{ __html: safeAboutHtml }}
          />
        </div>

        <div className="mt-10 pt-6 border-t border-border-warm flex flex-wrap items-center gap-6">
          <Link
            href="/katalog"
            className="group inline-flex items-center gap-2.5 px-5 py-3 rounded-[3px] bg-ink hover:bg-terracotta text-cream text-xs sm:text-sm font-medium tracking-[0.03em] transition-colors"
          >
            <span>Jelajahi Katalog</span>
            <ArrowRight className="w-4 h-4 transition-transform duration-300 ease-out group-hover:translate-x-1" />
          </Link>
          <Link
            href="/kontak"
            className="ink-underline font-serif italic text-base text-ink-soft hover:text-terracotta transition-colors"
          >
            Hubungi Penulis
          </Link>
        </div>
      </section>
    </main>
  );
}
