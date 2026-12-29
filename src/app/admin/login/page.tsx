import Link from "next/link";
import { redirect } from "next/navigation";
import { BookMarked, ArrowLeft } from "lucide-react";
import { getSession, isAuthConfigured } from "@/lib/auth";
import { LoginForm } from "@/components/admin/LoginForm";

export const metadata = {
  title: "Masuk Admin CMS",
};

export const dynamic = "force-dynamic";

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const session = await getSession();
  if (session) {
    redirect("/admin");
  }

  const params = await searchParams;
  const authReady = isAuthConfigured();

  return (
    <main className="min-h-screen bg-cream flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-6">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm text-ink-soft hover:text-terracotta transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Suka Cerita</span>
          </Link>
        </div>

        <div className="rounded-2xl bg-paper border border-border-warm shadow-sm p-7 sm:p-8">
          <div className="text-center mb-7">
            <div className="w-12 h-12 rounded-xl bg-sand border border-border-warm text-terracotta flex items-center justify-center mx-auto mb-4">
              <BookMarked className="w-6 h-6" />
            </div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-terracotta mb-1.5">
              Ruang Redaksi Pribadi
            </p>
            <h1 className="font-serif text-3xl font-bold text-ink">
              Suka Cerita CMS
            </h1>
            <p className="text-sm text-ink-soft mt-2">
              Khusus pemilik. Tidak tersedia pendaftaran akun publik.
            </p>
          </div>

          <LoginForm
            isAuthConfigured={authReady}
            unauthorizedNotice={params.error === "unauthorized"}
          />
        </div>
      </div>
    </main>
  );
}
