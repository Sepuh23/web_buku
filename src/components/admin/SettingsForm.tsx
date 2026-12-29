"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Save, Trash2 } from "lucide-react";
import type { SiteSettings, SocialLink } from "@/types/database";
import { saveSiteSettingsAction } from "@/actions/settings";
import { ImageUploader } from "@/components/admin/ImageUploader";
import { RichTextEditor } from "@/components/admin/RichTextEditor";
import { useToast } from "@/components/ui/ToastProvider";

export function SettingsForm({ initial }: { initial: SiteSettings }) {
  const router = useRouter();
  const { showToast } = useToast();

  const [siteName, setSiteName] = useState(initial.site_name);
  const [authorName, setAuthorName] = useState(initial.author_name);
  const [logoUrl, setLogoUrl] = useState<string | null>(initial.logo_url);

  const [heroEyebrow, setHeroEyebrow] = useState(initial.hero_eyebrow);
  const [heroTitle, setHeroTitle] = useState(initial.hero_title);
  const [heroSubtitle, setHeroSubtitle] = useState(initial.hero_subtitle);
  const [heroCtaText, setHeroCtaText] = useState(initial.hero_cta_text);

  const [aboutTitle, setAboutTitle] = useState(initial.about_title);
  const [aboutContentHtml, setAboutContentHtml] = useState(
    initial.about_content_html
  );
  const [aboutPhotoUrl, setAboutPhotoUrl] = useState<string | null>(
    initial.about_photo_url
  );

  const [contactTitle, setContactTitle] = useState(initial.contact_title);
  const [contactIntro, setContactIntro] = useState(initial.contact_intro);
  const [contactEmail, setContactEmail] = useState(initial.contact_email);
  const [socialLinks, setSocialLinks] = useState<SocialLink[]>(
    initial.social_links
  );
  const [footerNote, setFooterNote] = useState(initial.footer_note);

  const [saving, setSaving] = useState(false);

  function addSocialLink() {
    setSocialLinks((prev) => [
      ...prev,
      { platform: "Instagram", label: "@username", url: "https://" },
    ]);
  }

  function updateSocialLink(
    index: number,
    field: keyof SocialLink,
    value: string
  ) {
    setSocialLinks((prev) =>
      prev.map((item, i) => (i === index ? { ...item, [field]: value } : item))
    );
  }

  function removeSocialLink(index: number) {
    setSocialLinks((prev) => prev.filter((_, i) => i !== index));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);

    const cleanedSocials = socialLinks.filter(
      (s) => s.url.trim().length > 0 && s.url.trim() !== "https://"
    );

    const res = await saveSiteSettingsAction({
      site_name: siteName,
      author_name: authorName,
      logo_url: logoUrl,
      hero_eyebrow: heroEyebrow,
      hero_title: heroTitle,
      hero_subtitle: heroSubtitle,
      hero_cta_text: heroCtaText,
      about_title: aboutTitle,
      about_content_html: aboutContentHtml,
      about_photo_url: aboutPhotoUrl,
      contact_title: contactTitle,
      contact_intro: contactIntro,
      contact_email: contactEmail,
      social_links: cleanedSocials,
      footer_note: footerNote,
    });
    setSaving(false);

    if (!res.ok) {
      showToast(res.error ?? "Gagal menyimpan pengaturan situs.", "error");
      return;
    }

    showToast("Pengaturan situs berhasil disimpan.", "success");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-bold text-ink">
            Pengaturan Situs
          </h1>
          <p className="text-sm text-ink-soft mt-1">
            Ubah isi Beranda, Tentang Penulis, Kontak, logo, dan tautan media
            sosial tanpa menyentuh kode.
          </p>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-terracotta hover:bg-terracotta-dark text-white text-sm font-medium disabled:opacity-50 cursor-pointer shrink-0"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? "Menyimpan..." : "Simpan Semua Pengaturan"}</span>
        </button>
      </div>

      {/* Identitas & Logo */}
      <section className="rounded-2xl bg-paper border border-border-warm p-5 sm:p-6 space-y-4">
        <h2 className="font-serif text-xl font-bold text-ink">
          Identitas &amp; Logo
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-ink mb-1">
              Nama Situs
            </label>
            <input
              type="text"
              required
              value={siteName}
              onChange={(e) => setSiteName(e.target.value)}
              className="w-full rounded-xl border border-border-strong bg-cream/60 px-3.5 py-2 text-sm text-ink"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-ink mb-1">
              Nama Penulis
            </label>
            <input
              type="text"
              required
              value={authorName}
              onChange={(e) => setAuthorName(e.target.value)}
              className="w-full rounded-xl border border-border-strong bg-cream/60 px-3.5 py-2 text-sm text-ink"
            />
          </div>
        </div>

        <ImageUploader
          label="Logo Situs (Opsional)"
          bucket="site-assets"
          value={logoUrl}
          onChange={setLogoUrl}
          aspect="logo"
          helperText="Format PNG, SVG, atau WebP berlatar transparan. Jika kosong, nama situs akan tampil dengan tipografi serif."
        />
      </section>

      {/* Hero Beranda */}
      <section className="rounded-2xl bg-paper border border-border-warm p-5 sm:p-6 space-y-4">
        <h2 className="font-serif text-xl font-bold text-ink">
          Bagian Hero Beranda
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-ink mb-1">
              Label Kecil (Eyebrow)
            </label>
            <input
              type="text"
              value={heroEyebrow}
              onChange={(e) => setHeroEyebrow(e.target.value)}
              className="w-full rounded-xl border border-border-strong bg-cream/60 px-3.5 py-2 text-sm text-ink"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-ink mb-1">
              Teks Tombol Utama
            </label>
            <input
              type="text"
              required
              value={heroCtaText}
              onChange={(e) => setHeroCtaText(e.target.value)}
              className="w-full rounded-xl border border-border-strong bg-cream/60 px-3.5 py-2 text-sm text-ink"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-ink mb-1">
            Judul Utama Hero
          </label>
          <input
            type="text"
            required
            value={heroTitle}
            onChange={(e) => setHeroTitle(e.target.value)}
            className="w-full rounded-xl border border-border-strong bg-cream/60 px-3.5 py-2 text-sm text-ink"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-ink mb-1">
            Subjudul / Sambutan Singkat
          </label>
          <textarea
            rows={3}
            value={heroSubtitle}
            onChange={(e) => setHeroSubtitle(e.target.value)}
            className="w-full rounded-xl border border-border-strong bg-cream/60 px-3.5 py-2 text-sm text-ink"
          />
        </div>
      </section>

      {/* Tentang Penulis */}
      <section className="rounded-2xl bg-paper border border-border-warm p-5 sm:p-6 space-y-4">
        <h2 className="font-serif text-xl font-bold text-ink">
          Halaman Tentang Penulis
        </h2>

        <div>
          <label className="block text-sm font-medium text-ink mb-1">
            Judul Halaman Tentang
          </label>
          <input
            type="text"
            required
            value={aboutTitle}
            onChange={(e) => setAboutTitle(e.target.value)}
            className="w-full rounded-xl border border-border-strong bg-cream/60 px-3.5 py-2 text-sm text-ink"
          />
        </div>

        <ImageUploader
          label="Foto Profil Penulis (Opsional)"
          bucket="site-assets"
          value={aboutPhotoUrl}
          onChange={setAboutPhotoUrl}
          aspect="square"
          helperText="Tampil di halaman Tentang Penulis. Format JPG/PNG/WebP maks 5 MB."
        />

        <div>
          <p className="text-sm font-medium text-ink mb-1.5">
            Isi Biografi &amp; Catatan Penulis
          </p>
          <RichTextEditor
            value={aboutContentHtml}
            onChange={setAboutContentHtml}
            minHeightClass="min-h-[220px]"
            placeholder="Tulis biografi dan perjalanan menulis Anda di sini..."
          />
        </div>
      </section>

      {/* Kontak & Media Sosial */}
      <section className="rounded-2xl bg-paper border border-border-warm p-5 sm:p-6 space-y-4">
        <h2 className="font-serif text-xl font-bold text-ink">
          Halaman Kontak &amp; Media Sosial
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-ink mb-1">
              Judul Halaman Kontak
            </label>
            <input
              type="text"
              required
              value={contactTitle}
              onChange={(e) => setContactTitle(e.target.value)}
              className="w-full rounded-xl border border-border-strong bg-cream/60 px-3.5 py-2 text-sm text-ink"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-ink mb-1">
              Email Kontak Publik (Opsional)
            </label>
            <input
              type="email"
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              placeholder="halo@domainanda.com"
              className="w-full rounded-xl border border-border-strong bg-cream/60 px-3.5 py-2 text-sm text-ink"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-ink mb-1">
            Teks Pengantar Halaman Kontak
          </label>
          <textarea
            rows={3}
            value={contactIntro}
            onChange={(e) => setContactIntro(e.target.value)}
            className="w-full rounded-xl border border-border-strong bg-cream/60 px-3.5 py-2 text-sm text-ink"
          />
        </div>

        {/* Tautan Media Sosial */}
        <div className="space-y-3 pt-2 border-t border-border-warm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-ink">Tautan Media Sosial</p>
              <p className="text-xs text-ink-muted">
                Tampil di halaman Kontak dan bagian bawah (footer) situs.
              </p>
            </div>
            <button
              type="button"
              onClick={addSocialLink}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border-strong bg-cream hover:bg-sand text-xs font-medium text-ink cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah Tautan</span>
            </button>
          </div>

          {socialLinks.length === 0 ? (
            <p className="text-xs text-ink-muted bg-cream/60 rounded-xl p-3">
              Belum ada tautan media sosial. Klik &quot;Tambah Tautan&quot; untuk menambahkan
              Instagram, X/Twitter, Goodreads, Wattpad, dll.
            </p>
          ) : (
            <div className="space-y-2.5">
              {socialLinks.map((link, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center bg-cream/60 p-3 rounded-xl border border-border-warm"
                >
                  <input
                    type="text"
                    value={link.platform}
                    onChange={(e) =>
                      updateSocialLink(idx, "platform", e.target.value)
                    }
                    placeholder="Platform (mis. Instagram)"
                    className="sm:col-span-3 rounded-lg border border-border-strong bg-paper px-3 py-1.5 text-xs text-ink"
                  />
                  <input
                    type="text"
                    value={link.label}
                    onChange={(e) =>
                      updateSocialLink(idx, "label", e.target.value)
                    }
                    placeholder="Label (mis. @ahmadfarel)"
                    className="sm:col-span-3 rounded-lg border border-border-strong bg-paper px-3 py-1.5 text-xs text-ink"
                  />
                  <input
                    type="url"
                    value={link.url}
                    onChange={(e) => updateSocialLink(idx, "url", e.target.value)}
                    placeholder="https://instagram.com/..."
                    className="sm:col-span-5 rounded-lg border border-border-strong bg-paper px-3 py-1.5 text-xs text-ink"
                  />
                  <button
                    type="button"
                    onClick={() => removeSocialLink(idx)}
                    aria-label="Hapus tautan media sosial"
                    className="sm:col-span-1 p-1.5 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="pt-2 border-t border-border-warm">
          <label className="block text-sm font-medium text-ink mb-1">
            Catatan Footer
          </label>
          <input
            type="text"
            value={footerNote}
            onChange={(e) => setFooterNote(e.target.value)}
            className="w-full rounded-xl border border-border-strong bg-cream/60 px-3.5 py-2 text-sm text-ink"
          />
        </div>
      </section>
    </form>
  );
}
