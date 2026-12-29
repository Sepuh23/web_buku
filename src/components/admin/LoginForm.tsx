"use client";

import { useActionState } from "react";
import { Lock, Mail, AlertCircle, ArrowRight } from "lucide-react";
import { loginAdminAction, type LoginResult } from "@/actions/auth";

const initialState: LoginResult = {};

export function LoginForm({
  isAuthConfigured,
  unauthorizedNotice,
}: {
  isAuthConfigured: boolean;
  unauthorizedNotice: boolean;
}) {
  const [state, formAction, isPending] = useActionState(
    loginAdminAction,
    initialState
  );

  return (
    <form action={formAction} className="space-y-5">
      {!isAuthConfigured && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950 leading-relaxed">
          <p className="font-semibold mb-1">
            Konfigurasi Akun Admin Belum Lengkap
          </p>
          <p>
            Pastikan <code className="font-mono bg-amber-100 px-1 rounded">ADMIN_EMAIL</code>,{" "}
            <code className="font-mono bg-amber-100 px-1 rounded">ADMIN_PASSWORD_HASH</code>,{" "}
            dan <code className="font-mono bg-amber-100 px-1 rounded">SESSION_SECRET</code>{" "}
            telah diisi di <code className="font-mono bg-amber-100 px-1 rounded">.env.local</code>,
            lalu jalankan ulang server.
          </p>
        </div>
      )}

      {unauthorizedNotice && !state.error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-700" />
          <p>Sesi Anda tidak memiliki izin admin pemilik.</p>
        </div>
      )}

      {state.error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-700" />
          <p>{state.error}</p>
        </div>
      )}

      <div>
        <label
          htmlFor="email"
          className="block text-sm font-medium text-ink mb-1.5"
        >
          Email Pemilik
        </label>
        <div className="relative">
          <Mail className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            placeholder="admin@sukacerita.farelaja231.my.id"
            className="w-full rounded-xl border border-border-strong bg-cream/60 pl-10 pr-4 py-2.5 text-base sm:text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-terracotta/30 focus:border-terracotta"
          />
        </div>
      </div>

      <div>
        <label
          htmlFor="password"
          className="block text-sm font-medium text-ink mb-1.5"
        >
          Kata Sandi
        </label>
        <div className="relative">
          <Lock className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            placeholder="Masukkan kata sandi"
            className="w-full rounded-xl border border-border-strong bg-cream/60 pl-10 pr-4 py-2.5 text-base sm:text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-terracotta/30 focus:border-terracotta"
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-terracotta hover:bg-terracotta-dark text-white font-medium text-sm py-3 px-4 transition-colors disabled:opacity-60 cursor-pointer"
      >
        <span>{isPending ? "Memeriksa akses..." : "Masuk ke Admin CMS"}</span>
        <ArrowRight className="w-4 h-4" />
      </button>
    </form>
  );
}
