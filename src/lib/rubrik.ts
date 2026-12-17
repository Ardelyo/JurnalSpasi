export const RUBRIK_ID = ['pelajar', 'duluh', 'video', 'podcast', 'karya', 'news'] as const;
export type RubrikId = (typeof RUBRIK_ID)[number];

export interface Rubrik {
  id: RubrikId;
  /** Nama pendek di stiker dan menu. */
  nama: string;
  /** Nama lengkap di brand book. */
  judul: string;
  isi: string;
  format: string;
  /** Pertanyaan pembuka di daftar rubrik beranda (suara brand). */
  tanya: string;
}

export const rubrik: Record<RubrikId, Rubrik> = {
  pelajar: { id: 'pelajar', nama: 'Pelajar', judul: 'Rubrik Pelajar', isi: 'Liputan kegiatan dan suara siswa.', format: 'Teks dengan foto', tanya: 'Siapa dia?' },
  duluh: { id: 'duluh', nama: 'Duluh', judul: 'Cerita Duluh', isi: 'Cerita lama dan arsip sekolah.', format: 'Teks dan foto lama', tanya: 'Dulu gimana?' },
  video: { id: 'video', nama: 'Video', judul: 'Liputan Video', isi: 'Liputan dalam bentuk video.', format: 'Tautan YouTube atau Instagram', tanya: 'Mana videonya?' },
  podcast: { id: 'podcast', nama: 'Podcast', judul: 'Podcast', isi: 'Siaran suara dari redaksi.', format: 'Tautan pemutar', tanya: 'Kok bisa?' },
  karya: { id: 'karya', nama: 'Karya', judul: 'Karya Siswa', isi: 'Tulisan dan gambar karya siswa.', format: 'Teks dan gambar', tanya: 'Boleh kirim?' },
  news: { id: 'news', nama: 'News', judul: 'News Today', isi: 'Berita singkat dan terbaru.', format: 'Teks pendek', tanya: 'Ada apa?' },
};

export const daftarRubrik = RUBRIK_ID.map((id) => rubrik[id]);
