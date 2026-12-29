"use client";

import { useState } from "react";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { submitContactMessageAction } from "@/actions/contact";
import { useToast } from "@/components/ui/ToastProvider";

export function ContactForm() {
  const { showToast } = useToast();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    const res = await submitContactMessageAction({
      name,
      email,
      subject,
      message,
    });
    setSubmitting(false);

    if (!res.ok) {
      showToast(res.error ?? "Gagal mengirim pesan.", "error");
      return;
    }

    setSent(true);
    setName("");
    setEmail("");
    setSubject("");
    setMessage("");
    showToast("Pesan Anda berhasil dikirim.", "success");
  }

  if (sent) {
    return (
      <div className="print-surface rounded-[3px] p-6 sm:p-8 space-y-3">
        <CheckCircle2 className="w-7 h-7 text-terracotta" />
        <h2 className="font-serif text-2xl font-semibold text-ink">
          Pesan Terkirim
        </h2>
        <p className="text-sm text-ink-soft leading-relaxed">
          Terima kasih sudah menulis. Pesan Anda telah diterima di meja redaksi
          penulis.
        </p>
        <button
          type="button"
          onClick={() => setSent(false)}
          className="ink-underline font-serif italic text-base text-terracotta cursor-pointer"
        >
          Tulis pesan lain
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="print-surface rounded-[3px] p-6 sm:p-8 space-y-5"
    >
      <div className="space-y-1 pb-3 border-b border-border-warm">
        <p className="editorial-meta text-ink-muted">Surat Pembaca</p>
        <h2 className="font-serif text-2xl font-semibold text-ink">
          Kirim Pesan
        </h2>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label
            htmlFor="contact-name"
            className="block editorial-meta text-[10px] text-ink-soft mb-1.5"
          >
            Nama Anda
          </label>
          <input
            id="contact-name"
            type="text"
            required
            minLength={2}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nama lengkap atau panggilan"
            className="w-full rounded-[2px] border border-border-warm bg-cream px-3.5 py-2.5 text-base sm:text-sm text-ink focus:outline-none focus:border-terracotta"
          />
        </div>

        <div>
          <label
            htmlFor="contact-email"
            className="block editorial-meta text-[10px] text-ink-soft mb-1.5"
          >
            Alamat Email
          </label>
          <input
            id="contact-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="nama@email.com"
            className="w-full rounded-[2px] border border-border-warm bg-cream px-3.5 py-2.5 text-base sm:text-sm text-ink focus:outline-none focus:border-terracotta"
          />
        </div>
      </div>

      <div>
        <label
          htmlFor="contact-subject"
          className="block editorial-meta text-[10px] text-ink-soft mb-1.5"
        >
          Subjek
        </label>
        <input
          id="contact-subject"
          type="text"
          required
          minLength={2}
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          placeholder="Topik pesan Anda"
          className="w-full rounded-[2px] border border-border-warm bg-cream px-3.5 py-2.5 text-base sm:text-sm text-ink focus:outline-none focus:border-terracotta"
        />
      </div>

      <div>
        <label
          htmlFor="contact-message"
          className="block editorial-meta text-[10px] text-ink-soft mb-1.5"
        >
          Pesan
        </label>
        <textarea
          id="contact-message"
          rows={5}
          required
          minLength={5}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Tulis pesan Anda di sini..."
          className="w-full rounded-[2px] border border-border-warm bg-cream px-3.5 py-2.5 text-base sm:text-sm text-ink leading-relaxed focus:outline-none focus:border-terracotta"
        />
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="group inline-flex items-center gap-2.5 px-6 py-3 rounded-[3px] bg-ink hover:bg-terracotta text-cream text-xs sm:text-sm font-medium tracking-[0.03em] transition-colors disabled:opacity-50 cursor-pointer"
      >
        <span>{submitting ? "Mengirim..." : "Kirim Pesan"}</span>
        <ArrowRight className="w-4 h-4 transition-transform duration-300 ease-out group-hover:translate-x-1" />
      </button>
    </form>
  );
}
