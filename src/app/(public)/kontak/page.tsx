import { ArrowUpRight, Mail } from "lucide-react";
import { getPublicSiteSettings } from "@/lib/queries/public-queries";
import { ContactForm } from "@/components/public/ContactForm";

export const metadata = {
  title: "Kontak",
};

export const dynamic = "force-dynamic";

export default async function ContactPage() {
  const settings = await getPublicSiteSettings();

  return (
    <main className="site-container py-12 sm:py-16 space-y-10">
      <header className="max-w-2xl space-y-2.5 pb-6 border-b border-border-warm">
        <p className="editorial-meta text-terracotta">Korespondensi</p>
        <h1 className="font-serif text-4xl sm:text-5xl font-semibold text-ink tracking-[-0.015em]">
          {settings.contact_title}
        </h1>
        <p className="text-sm sm:text-base text-ink-soft leading-relaxed max-w-[54ch] whitespace-pre-line">
          {settings.contact_intro}
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-5 space-y-6">
          {settings.contact_email && (
            <div className="pb-5 border-b border-border-warm space-y-2">
              <p className="editorial-meta text-ink-muted">Email Langsung</p>
              <a
                href={`mailto:${settings.contact_email}`}
                className="ink-underline inline-flex items-center gap-2 font-serif text-lg text-ink hover:text-terracotta transition-colors break-all"
              >
                <Mail className="w-4 h-4 shrink-0 text-terracotta" />
                <span>{settings.contact_email}</span>
              </a>
            </div>
          )}

          <div className="space-y-3">
            <p className="editorial-meta text-ink-muted">Media Sosial</p>
            {settings.social_links.length > 0 ? (
              <ul className="divide-y divide-border-warm border-y border-border-warm">
                {settings.social_links.map((item, idx) => (
                  <li key={`${item.platform}-${idx}`}>
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group py-3 flex items-center justify-between gap-3 text-sm text-ink hover:text-terracotta transition-colors"
                    >
                      <span>
                        <strong className="font-medium">{item.platform}</strong>
                        {item.label ? (
                          <span className="font-serif italic text-ink-soft">
                            {" "}
                            — {item.label}
                          </span>
                        ) : null}
                      </span>
                      <ArrowUpRight className="w-4 h-4 text-ink-muted group-hover:text-terracotta shrink-0" />
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="font-serif italic text-sm text-ink-soft leading-relaxed">
                Tautan media sosial sedang diperbarui. Sementara itu, Anda dapat
                mengirim surat pembaca atau pesan melalui formulir di samping.
              </p>
            )}
          </div>
        </div>

        <div className="lg:col-span-7">
          <ContactForm />
        </div>
      </div>
    </main>
  );
}
