import Link from "next/link";
import { BookOpen } from "lucide-react";

export default function NotFound() {
  return (
    <main className="min-h-screen flex items-center justify-center bg-cream px-6 py-16">
      <div className="max-w-md w-full text-center bg-paper border border-border-warm rounded-2xl p-8 shadow-sm">
        <div className="w-12 h-12 rounded-full bg-sand text-terracotta flex items-center justify-center mx-auto mb-5">
          <BookOpen className="w-6 h-6" />
        </div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-terracotta mb-2">
          Halaman 404
        </p>
        <h1 className="font-serif text-3xl font-bold text-ink mb-3">
          Halaman Tidak Ditemukan
        </h1>
        <p className="text-sm text-ink-soft leading-relaxed mb-6">
          Karya atau halaman yang Anda cari mungkin telah dipindahkan, belum
          diterbitkan, atau alamatnya keliru.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Link
            href="/"
            className="inline-flex items-center justify-center px-5 py-2.5 rounded-lg bg-terracotta text-white text-sm font-medium hover:bg-terracotta-dark transition-colors"
          >
            Kembali ke Beranda
          </Link>
          <Link
            href="/katalog"
            className="inline-flex items-center justify-center px-5 py-2.5 rounded-lg border border-border-strong bg-cream text-ink text-sm font-medium hover:bg-sand transition-colors"
          >
            Buka Katalog
          </Link>
        </div>
      </div>
    </main>
  );
}
