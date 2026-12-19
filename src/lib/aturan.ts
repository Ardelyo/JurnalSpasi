/**
 * Aturan redaksi untuk naskah, versi yang dipakai di Studio (peramban) dan diuji di tests/aturan.test.mjs.
 * Tanpa impor lain supaya bisa dijalankan di mana saja. Angka dan pesan mengikuti skema berita
 * (src/content.config.ts) dan pemeriksaan Notion (scripts/lib/notion-ke-markdown.mjs).
 */

export const RUBRIK_NASKAH = ['pelajar', 'duluh', 'video', 'podcast', 'karya', 'news'] as const;
export type RubrikNaskah = (typeof RUBRIK_NASKAH)[number];
export const IZIN_FOTO = ['tanpa-wajah', 'izin-tertulis'] as const;

export interface NaskahIsi {
  judul: string;
  rubrik: string;
  ringkasan: string;
  pertanyaan?: string;
  sumber: { nama: string; jabatan?: string }[];
  foto?: { src: string; alt: string; kredit: string; izin: string } | null;
  isi: string;
}

export interface Periksa {
  kunci: string;
  nama: string;
  ok: boolean;
  /** Apa yang perlu diperbaiki bila belum ok; kosong bila ok. */
  saran: string;
  /** Wajib untuk dikirim ke editor? Yang tidak wajib hanya anjuran. */
  wajib: boolean;
}

const panjang = (s: string | undefined) => (s ?? '').trim().length;
export const hitungKata = (s: string) => (s.trim() ? s.trim().split(/\s+/).length : 0);

export function periksaNaskah(n: NaskahIsi): Periksa[] {
  const sumber = (n.sumber ?? []).filter((s) => panjang(s.nama) > 0);
  const hasil: Periksa[] = [];
  const tambah = (kunci: string, nama: string, ok: boolean, saran: string, wajib = true) => hasil.push({ kunci, nama, ok, saran: ok ? '' : saran, wajib });

  const j = panjang(n.judul);
  tambah('judul', 'Judul 8-65 huruf', j >= 8 && j <= 65, j < 8 ? `Judul baru ${j} huruf; minimal 8.` : `Judul ${j} huruf; maksimal 65. Pendekkan ${j - 65} huruf.`);
  tambah('rubrik', 'Rubrik dipilih', (RUBRIK_NASKAH as readonly string[]).includes(n.rubrik), 'Pilih satu rubrik.');
  const r = panjang(n.ringkasan);
  tambah('ringkasan', 'Ringkasan 20-220 huruf', r >= 20 && r <= 220, r < 20 ? `Ringkasan baru ${r} huruf; minimal 20.` : `Ringkasan ${r} huruf; maksimal 220.`);
  tambah('sumber', 'Minimal dua sumber', sumber.length >= 2 && sumber.every((s) => panjang(s.nama) >= 2), sumber.length < 2 ? `Baru ${sumber.length} sumber; tulis minimal dua (nama, boleh dengan jabatan).` : 'Ada sumber yang namanya kurang dari 2 huruf.');
  const kata = hitungKata(n.isi ?? '');
  tambah('isi', 'Isi berita minimal 60 kata', kata >= 60, `Isi baru ${kata} kata; tulis minimal 60 kata.`);

  if (n.pertanyaan && panjang(n.pertanyaan) > 0) {
    const p = panjang(n.pertanyaan);
    tambah('pertanyaan', 'Pertanyaan stiker 4-34 huruf', p >= 4 && p <= 34, p < 4 ? 'Pertanyaan terlalu pendek.' : `Pertanyaan ${p} huruf; maksimal 34 supaya muat di stiker.`);
  }
  if (n.foto) {
    tambah('foto-alt', 'Foto punya teks alternatif', panjang(n.foto.alt) >= 8, 'Tulis teks alternatif foto (minimal 8 huruf) untuk pembaca layar.');
    tambah('foto-kredit', 'Foto punya kredit', panjang(n.foto.kredit) >= 2, 'Tulis siapa pemotret atau sumber fotonya.');
    tambah('foto-izin', 'Foto punya keterangan izin', (IZIN_FOTO as readonly string[]).includes(n.foto.izin), 'Pilih: tanpa wajah, atau izin tertulis orang tua.');
  } else {
    tambah('foto', 'Ada foto (anjuran)', false, 'Berita dengan foto lebih menarik. Boleh dilewati.', false);
  }
  return hasil;
}

/** Siap dikirim ke editor bila semua pemeriksaan wajib lolos. */
export const siapKirim = (n: NaskahIsi) => periksaNaskah(n).every((p) => p.ok || !p.wajib);

/** Slug aman untuk alamat. */
export function buatSlug(s: string): string {
  return String(s)
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}
