"use client";

import { useEffect } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import Placeholder from "@tiptap/extension-placeholder";
import {
  Bold,
  CornerDownLeft,
  Heading2,
  Heading3,
  Italic,
  List,
  ListOrdered,
  Minus,
  Quote,
  Redo2,
  Underline as UnderlineIcon,
  Undo2,
} from "lucide-react";

interface RichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  isPoetryMode?: boolean;
  minHeightClass?: string;
}

export function RichTextEditor({
  value,
  onChange,
  placeholder = "Mulai menulis naskah Anda di sini...",
  isPoetryMode = false,
  minHeightClass = "min-h-[320px]",
}: RichTextEditorProps) {
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: {
          levels: [2, 3],
        },
        hardBreak: {
          keepMarks: true,
        },
      }),
      Underline,
      Placeholder.configure({
        placeholder,
      }),
    ],
    content: value,
    editorProps: {
      attributes: {
        class: `px-4 py-4 sm:px-5 sm:py-5 ${minHeightClass} ${
          isPoetryMode ? "poetry-prose" : "editorial-prose"
        } text-ink focus:outline-none`,
      },
    },
    onUpdate: ({ editor: instance }) => {
      onChange(instance.getHTML());
    },
  });

  // Sinkronisasi ketika editor dipakai bergantian (mis. pindah antarbab)
  useEffect(() => {
    if (!editor) return;
    if (editor.getHTML() !== value) {
      editor.commands.setContent(value || "", { emitUpdate: false });
    }
  }, [editor, value]);

  // Perbarui kelas puisi saat toggle berubah
  useEffect(() => {
    if (!editor) return;
    editor.setOptions({
      editorProps: {
        attributes: {
          class: `px-4 py-4 sm:px-5 sm:py-5 ${minHeightClass} ${
            isPoetryMode ? "poetry-prose" : "editorial-prose"
          } text-ink focus:outline-none`,
        },
      },
    });
  }, [editor, isPoetryMode, minHeightClass]);

  if (!editor) {
    return (
      <div className="rounded-xl border border-border-strong bg-paper p-4 text-sm text-ink-muted">
        Menyiapkan editor visual...
      </div>
    );
  }

  const btnClass = (active: boolean) =>
    `inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
      active
        ? "bg-terracotta text-white"
        : "text-ink-soft hover:bg-sand hover:text-ink"
    }`;

  return (
    <div className="rounded-xl border border-border-strong bg-paper overflow-hidden focus-within:ring-2 focus-within:ring-terracotta/25 focus-within:border-terracotta">
      <div className="flex flex-wrap items-center gap-1 px-2.5 py-2 bg-cream/80 border-b border-border-warm">
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBold().run()}
          className={btnClass(editor.isActive("bold"))}
          title="Tebal"
          aria-label="Tebal"
        >
          <Bold className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => editor.chain().focus().toggleItalic().run()}
          className={btnClass(editor.isActive("italic"))}
          title="Miring"
          aria-label="Miring"
        >
          <Italic className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => editor.chain().focus().toggleUnderline().run()}
          className={btnClass(editor.isActive("underline"))}
          title="Garis Bawah"
          aria-label="Garis Bawah"
        >
          <UnderlineIcon className="w-4 h-4" />
        </button>

        <span className="w-px h-5 bg-border-warm mx-1" />

        <button
          type="button"
          onClick={() =>
            editor.chain().focus().toggleHeading({ level: 2 }).run()
          }
          className={btnClass(editor.isActive("heading", { level: 2 }))}
          title="Judul Bagian (H2)"
          aria-label="Judul Bagian"
        >
          <Heading2 className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() =>
            editor.chain().focus().toggleHeading({ level: 3 }).run()
          }
          className={btnClass(editor.isActive("heading", { level: 3 }))}
          title="Subjudul (H3)"
          aria-label="Subjudul"
        >
          <Heading3 className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBlockquote().run()}
          className={btnClass(editor.isActive("blockquote"))}
          title="Kutipan"
          aria-label="Kutipan"
        >
          <Quote className="w-4 h-4" />
        </button>

        <span className="w-px h-5 bg-border-warm mx-1" />

        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          className={btnClass(editor.isActive("bulletList"))}
          title="Daftar Poin"
          aria-label="Daftar Poin"
        >
          <List className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          className={btnClass(editor.isActive("orderedList"))}
          title="Daftar Bernomor"
          aria-label="Daftar Bernomor"
        >
          <ListOrdered className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => editor.chain().focus().setHorizontalRule().run()}
          className={btnClass(false)}
          title="Garis Pemisah"
          aria-label="Garis Pemisah"
        >
          <Minus className="w-4 h-4" />
        </button>

        <span className="w-px h-5 bg-border-warm mx-1" />

        <button
          type="button"
          onClick={() => editor.chain().focus().setHardBreak().run()}
          className={btnClass(false)}
          title="Sisipkan Jeda Baris (Shift+Enter) — Ideal untuk Puisi"
        >
          <CornerDownLeft className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Baris Baru</span>
        </button>

        <div className="ml-auto flex items-center gap-1">
          <button
            type="button"
            onClick={() => editor.chain().focus().undo().run()}
            disabled={!editor.can().undo()}
            className={`${btnClass(false)} disabled:opacity-35`}
            title="Urungkan"
            aria-label="Urungkan"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().redo().run()}
            disabled={!editor.can().redo()}
            className={`${btnClass(false)} disabled:opacity-35`}
            title="Ulangi"
            aria-label="Ulangi"
          >
            <Redo2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {isPoetryMode && (
        <div className="px-4 py-2 bg-sand/70 border-b border-border-warm text-xs text-ink-soft">
          <strong>Mode Puisi aktif:</strong> Gunakan{" "}
          <kbd className="px-1.5 py-0.5 rounded bg-paper border border-border-warm font-mono text-[11px]">
            Shift + Enter
          </kbd>{" "}
          atau tombol <strong>Baris Baru</strong> untuk pindah larik dalam satu
          bait, dan{" "}
          <kbd className="px-1.5 py-0.5 rounded bg-paper border border-border-warm font-mono text-[11px]">
            Enter
          </kbd>{" "}
          untuk memulai bait baru. Seluruh jeda baris dan spasi awal larik akan
          tetap utuh.
        </div>
      )}

      <div className="tiptap-editor">
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}
