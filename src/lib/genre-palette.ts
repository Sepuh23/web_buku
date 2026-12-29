export interface GenreStyle {
  slug: string;
  label: string;
  cssVar: string;
  hex: string;
  shortDesc: string;
  editionNote: string;
}

export const GENRE_MAP: Record<string, GenreStyle> = {
  cerpen: {
    slug: "cerpen",
    label: "Cerpen",
    cssVar: "var(--genre-cerpen)",
    hex: "#A84A2F",
    shortDesc: "Kisah singkat yang berhenti tepat pada waktunya.",
    editionNote: "Edisi Perdana",
  },
  novel: {
    slug: "novel",
    label: "Novel",
    cssVar: "var(--genre-novel)",
    hex: "#3F5B58",
    shortDesc: "Narasi panjang untuk duduk lebih lama.",
    editionNote: "Dalam Penulisan",
  },
  puisi: {
    slug: "puisi",
    label: "Puisi",
    cssVar: "var(--genre-puisi)",
    hex: "#8B6A3A",
    shortDesc: "Jeda, bunyi, dan ruang antar baris.",
    editionNote: "Catatan Pendek",
  },
  buku: {
    slug: "buku",
    label: "Buku",
    cssVar: "var(--genre-buku)",
    hex: "#3C4B64",
    shortDesc: "Kumpulan tulisan yang dirangkai utuh.",
    editionNote: "Himpunan Naskah",
  },
};

const FALLBACK_COLORS = [
  "var(--genre-cerpen)",
  "var(--genre-novel)",
  "var(--genre-puisi)",
  "var(--genre-buku)",
];

export function getGenreColor(slug?: string | null, index = 0): string {
  if (slug && GENRE_MAP[slug]) {
    return GENRE_MAP[slug].cssVar;
  }
  return FALLBACK_COLORS[Math.abs(index) % FALLBACK_COLORS.length];
}

export function formatTwoDigit(value: number): string {
  return String(Math.max(0, value)).padStart(2, "0");
}
