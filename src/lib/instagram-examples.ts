import type { FeedPost } from "@/types/database";

/**
 * 6 kartu kurasi contoh awal (isExample: true) agar bagian Feed Suka Cerita
 * tampil rapi sebelum akun Instagram resmi mulai aktif.
 * Seluruh contoh ini dapat disembunyikan sekaligus lewat 1 klik di Panel Admin CMS.
 * Tidak memuat biografi rekaan, prestasi palsu, atau angka likes/followers.
 */
export const INITIAL_INSTAGRAM_EXAMPLES: FeedPost[] = [
  {
    id: "example-ig-01",
    title: "Kutipan Pembuka Rak Cerpen",
    source: "manual",
    sourceType: "manual",
    status: "published",
    importStatus: "idle",
    category: "Cerpen",
    mediaType: "QUOTE",
    contentType: "quote",
    feedContentType: "quote",
    accent: "terracotta",
    slides: [
      {
        alt: "Kutipan cerpen Suka Cerita",
        quoteText:
          "Beberapa percakapan memang tidak perlu segera dijawab; cukup diletakkan tenang di pinggir halaman.",
        sublabel: "CERPEN · KUTIPAN",
      },
    ],
    caption:
      "Potongan kalimat pembuka dari rak Cerpen yang sedang disusun untuk edisi perdana ruang baca.\n\n#SukaCerita #CerpenIndonesia #RuangBaca",
    publishedAt: "2026-12-20T09:00:00.000Z",
    highlightGroup: "Cerpen",
    isPinned: false,
    isVisible: true,
    isExample: true,
    sortOrder: 1,
  },
  {
    id: "example-ig-02",
    title: "Cuplikan Bab Pembuka Novel",
    source: "manual",
    sourceType: "manual",
    status: "published",
    importStatus: "idle",
    category: "Novel",
    mediaType: "CAROUSEL_ALBUM",
    contentType: "novel",
    feedContentType: "carousel",
    accent: "slate",
    slides: [
      {
        alt: "Slide 1 cuplikan Bab Pembuka novel",
        quoteText:
          "Bab Pembuka selalu dimulai dari pintu yang dibiarkan terbuka dan sebuah nama yang belum selesai disebut.",
        sublabel: "NOVEL · SLIDE 01",
      },
      {
        alt: "Slide 2 catatan suasana meja baca",
        quoteText:
          "Di rak kayu bagian tengah, naskah panjang membutuhkan jeda yang lebih pelan—satu bab untuk satu malam.",
        sublabel: "NOVEL · SLIDE 02",
      },
      {
        alt: "Slide 3 ajakan menyusuri katalog",
        quoteText:
          "Simpan halaman terakhir yang Anda baca; ruang baca mengingat posisi bab secara otomatis di peramban.",
        sublabel: "NOVEL · SLIDE 03",
      },
    ],
    caption:
      "Tiga lembar catatan pendek tentang bagaimana bab-bab novel dirangkai pelan sebelum naik cetak di rak utama.\n\n#Novel #BabPembuka #AhmadFarel",
    publishedAt: "2026-12-19T14:30:00.000Z",
    highlightGroup: "Novel",
    isPinned: false,
    isVisible: true,
    isExample: true,
    sortOrder: 2,
  },
  {
    id: "example-ig-03",
    title: "Larik Puisi Catatan Hujan",
    source: "manual",
    sourceType: "manual",
    status: "published",
    importStatus: "idle",
    category: "Puisi",
    mediaType: "QUOTE",
    contentType: "poetry",
    feedContentType: "poetry",
    accent: "ochre",
    slides: [
      {
        alt: "Larik puisi Catatan Hujan",
        quoteText:
          "Satu baris jatuh pelan,\ndisusul jeda yang dibiarkan utuh,\nsebab puisi tak pernah tergesa.",
        sublabel: "PUISI · LARIK",
      },
    ],
    caption:
      "Menjaga jarak antar larik dan spasi antar bait agar ritme membaca tetap terasa seperti di atas kertas cetak.\n\n#Puisi #CatatanLarik #Sastra",
    publishedAt: "2026-12-18T11:15:00.000Z",
    highlightGroup: "Puisi",
    isPinned: false,
    isVisible: true,
    isExample: true,
    sortOrder: 3,
  },
  {
    id: "example-ig-04",
    title: "Catatan Edisi Perdana Suka Cerita",
    source: "manual",
    sourceType: "manual",
    status: "published",
    importStatus: "idle",
    category: "Terbaru",
    mediaType: "IMAGE",
    contentType: "quote",
    feedContentType: "quote",
    accent: "terracotta",
    slides: [
      {
        alt: "Catatan edisi perdana katalog Suka Cerita",
        quoteText:
          "Rak Cerpen, Novel, Puisi, dan Buku dalam satu ruang baca yang tenang tanpa gangguan.",
        sublabel: "RILIS · EDISI I",
      },
    ],
    caption:
      "Ruang baca online Suka Cerita disiapkan sebagai perpustakaan pribadi untuk menyimpan cerpen, novel, puisi, dan buku karya Ahmad Farel.\n\n#SukaCerita #EdisiPerdana #KatalogBuku",
    publishedAt: "2026-12-17T16:00:00.000Z",
    highlightGroup: "Terbaru",
    isPinned: false,
    isVisible: true,
    isExample: true,
    sortOrder: 4,
  },
  {
    id: "example-ig-05",
    title: "Catatan Meja Penyuntingan",
    source: "manual",
    sourceType: "manual",
    status: "published",
    importStatus: "idle",
    category: "Catatan",
    mediaType: "CAROUSEL_ALBUM",
    contentType: "quote",
    feedContentType: "carousel",
    accent: "ochre",
    slides: [
      {
        alt: "Catatan meja kerja 1",
        quoteText:
          "Draf pertama ditulis untuk menemukan arah; suntingan kedua ditulis untuk menghapus yang berlebih.",
        sublabel: "CATATAN · 01",
      },
      {
        alt: "Catatan meja kerja 2",
        quoteText:
          "Sisakan ruang kosong di tepi paragraf agar pembaca punya tempat untuk berhenti sebentar.",
        sublabel: "CATATAN · 02",
      },
    ],
    caption:
      "Dua pengingat kecil dari meja penyuntingan sebelum naskah dipindahkan dari draf ke rak terbit.\n\n#CatatanPenulis #ProsesMenulis",
    publishedAt: "2026-12-16T08:45:00.000Z",
    highlightGroup: "Catatan",
    isPinned: false,
    isVisible: true,
    isExample: true,
    sortOrder: 5,
  },
  {
    id: "example-ig-06",
    title: "Pratinjau Reels Ruang Baca Malam",
    source: "manual",
    sourceType: "manual",
    status: "published",
    importStatus: "idle",
    category: "Terbaru",
    mediaType: "VIDEO",
    contentType: "quote",
    feedContentType: "reel",
    accent: "slate",
    slides: [
      {
        alt: "Pratinjau Reels pembacaan kutipan pendek",
        quoteText:
          "Membaca pelan di malam perpustakaan—atur ukuran huruf dan mode malam kapan saja.",
        sublabel: "REELS · CUPLIKAN",
      },
    ],
    caption:
      "Pratinjau format Reels / cuplikan pendek. Saat akun Instagram mulai aktif, foto dan cuplikan asli akan tampil otomatis di sini melalui sinkronisasi Admin CMS.\n\n#RuangBaca #ModeMalam #SukaCerita",
    publishedAt: "2026-12-15T19:20:00.000Z",
    highlightGroup: "Terbaru",
    isPinned: false,
    isVisible: true,
    isExample: true,
    sortOrder: 6,
  },
];
