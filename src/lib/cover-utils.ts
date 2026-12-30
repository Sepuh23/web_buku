export type CoverVariant = "cerpen" | "novel" | "puisi" | "buku";
export type BookCoverVariant = CoverVariant;
export type BookCoverSize = "mini" | "sm" | "md" | "lg";

export interface CoverVariantMeta {
  variant: CoverVariant;
  label: string;
  title: string;
  subtitle: string;
  accentHex: string;
  bgHex: string;
  editionNumber: string;
}

export const COVER_VARIANTS: readonly CoverVariant[] = [
  "cerpen",
  "novel",
  "puisi",
  "buku",
] as const;

export const COVER_VARIANT_META: Record<CoverVariant, CoverVariantMeta> = {
  cerpen: {
    variant: "cerpen",
    label: "Cerpen",
    title: "Edisi Perdana",
    subtitle: "Kisah singkat satu duduk",
    accentHex: "#965B48",
    bgHex: "#F2EAE0",
    editionNumber: "01",
  },
  novel: {
    variant: "novel",
    label: "Novel",
    title: "Bab Pembuka",
    subtitle: "Narasi panjang untuk duduk lebih lama",
    accentHex: "#314A4D",
    bgHex: "#314A4D",
    editionNumber: "02",
  },
  puisi: {
    variant: "puisi",
    label: "Puisi",
    title: "Catatan Larik",
    subtitle: "Jeda & bunyi antar bait",
    accentHex: "#7D6130",
    bgHex: "#EDE7DA",
    editionNumber: "03",
  },
  buku: {
    variant: "buku",
    label: "Buku",
    title: "Rangkuman Utuh",
    subtitle: "Kumpulan tulisan yang dirangkai utuh",
    accentHex: "#2E3C50",
    bgHex: "#2E3C50",
    editionNumber: "04",
  },
};

/**
 * Fungsi murni (aman untuk Server Component maupun Client Component)
 * untuk memetakan slug kategori ke varian sampul buku cetak.
 */
export function resolveCoverVariant(slug?: string | null): CoverVariant {
  const normalized = slug?.trim().toLowerCase();
  if (
    normalized === "cerpen" ||
    normalized === "novel" ||
    normalized === "puisi" ||
    normalized === "buku"
  ) {
    return normalized;
  }
  return "cerpen";
}

export function isKnownCoverVariant(slug?: string | null): slug is CoverVariant {
  const normalized = slug?.trim().toLowerCase();
  return (
    normalized === "cerpen" ||
    normalized === "novel" ||
    normalized === "puisi" ||
    normalized === "buku"
  );
}
