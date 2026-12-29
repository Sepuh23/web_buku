"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Mail, MailOpen, Trash2 } from "lucide-react";
import type { ContactMessage } from "@/types/database";
import {
  deleteContactMessageAction,
  toggleContactMessageReadAction,
} from "@/actions/contact";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/ToastProvider";
import { formatIndonesianDate } from "@/lib/slug";

export function MessagesManager({ messages }: { messages: ContactMessage[] }) {
  const router = useRouter();
  const { showToast } = useToast();
  const [deleteTarget, setDeleteTarget] = useState<ContactMessage | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function handleToggleRead(msg: ContactMessage) {
    const res = await toggleContactMessageReadAction(msg.id, !msg.is_read);
    if (!res.ok) {
      showToast(res.error ?? "Gagal mengubah status pesan.", "error");
      return;
    }
    router.refresh();
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    const res = await deleteContactMessageAction(deleteTarget.id);
    setDeleting(false);

    if (!res.ok) {
      showToast(res.error ?? "Gagal menghapus pesan.", "error");
      return;
    }

    showToast("Pesan berhasil dihapus.", "success");
    setDeleteTarget(null);
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-bold text-ink">Pesan Kontak</h1>
        <p className="text-sm text-ink-soft mt-1">
          Pesan yang dikirim pembaca melalui halaman Kontak.
        </p>
      </div>

      {messages.length === 0 ? (
        <div className="rounded-2xl bg-paper border border-border-warm p-10 text-center">
          <Mail className="w-8 h-8 text-ink-muted mx-auto mb-3" />
          <p className="font-serif text-xl font-semibold text-ink">
            Belum ada pesan masuk
          </p>
          <p className="text-sm text-ink-soft mt-1">
            Pesan baru dari pengunjung halaman Kontak akan muncul di sini.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {messages.map((msg) => (
            <article
              key={msg.id}
              className={`rounded-2xl border p-5 space-y-3 ${
                msg.is_read
                  ? "bg-paper border-border-warm"
                  : "bg-paper border-terracotta/50 ring-1 ring-terracotta/15"
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    {!msg.is_read && (
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-terracotta text-white">
                        Baru
                      </span>
                    )}
                    <h2 className="font-serif text-lg font-bold text-ink">
                      {msg.subject}
                    </h2>
                  </div>
                  <p className="text-xs text-ink-soft">
                    Dari <strong>{msg.name}</strong> (
                    <a
                      href={`mailto:${msg.email}`}
                      className="text-terracotta hover:underline"
                    >
                      {msg.email}
                    </a>
                    ) • {formatIndonesianDate(msg.created_at)}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleToggleRead(msg)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border-strong bg-cream hover:bg-sand text-xs font-medium text-ink cursor-pointer"
                  >
                    {msg.is_read ? (
                      <>
                        <Mail className="w-3.5 h-3.5" />
                        <span>Tandai Belum Dibaca</span>
                      </>
                    ) : (
                      <>
                        <MailOpen className="w-3.5 h-3.5" />
                        <span>Tandai Dibaca</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setDeleteTarget(msg)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 text-xs font-medium cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Hapus</span>
                  </button>
                </div>
              </div>

              <p className="text-sm text-ink leading-relaxed whitespace-pre-line bg-cream/60 rounded-xl p-4 border border-border-warm">
                {msg.message}
              </p>
            </article>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus Pesan Ini?"
        description={`Pesan dari "${deleteTarget?.name ?? ""}" akan dihapus secara permanen.`}
        confirmLabel="Ya, Hapus Pesan"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
