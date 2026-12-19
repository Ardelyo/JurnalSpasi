/**
 * Satu tempat untuk semua fakta yang bisa berubah. Ganti di sini, bukan di halaman.
 * Nilai yang belum diketahui dibiarkan kosong; halaman akan menyembunyikannya,
 * bukan menampilkan tanda penanda kosong kepada pembaca.
 */
export const situs = {
  nama: 'Jurnal SPASI',
  singkatan: 'SPASI',
  kepanjangan: 'Perspektif dan Edukasi',
  sekolah: 'SMPN 20 Bandung',
  sejak: 2021,
  tagline: 'Kamu nanya, kami liput.',
  deskripsi:
    'Berita dari kelas, kantin, sampai lapangan SMPN 20 Bandung. Ditulis siswa, dicek ke dua sumber, dan ada tempat untuk koreksi.',
  url: (import.meta.env.SITE as string | undefined) ?? 'https://jurnalspasi.pages.dev',

  instagram: { nama: 'jurnal_spasi20', url: 'https://www.instagram.com/jurnal_spasi20/' },
  instagramSekolah: { nama: 'bdg.smpn20', url: 'https://www.instagram.com/bdg.smpn20/' },

  /** Alamat surel redaksi. Kosong = tidak ditampilkan; kontak lewat DM Instagram. */
  email: '',

  /** Foto contoh masih dipakai? Ubah ke false saat foto tim sudah terpasang. */
  fotoContoh: true,

  /** Kebijakan sudah disetujui kepala sekolah dan pembina? Selama false, halaman Kebijakan memuat catatan "draf". */
  kebijakanDisetujui: false,
  kebijakanBerlakuSejak: '',
} as const;

export const oprec = {
  /** Pendaftaran sedang dibuka? false = formulir diganti tombol "Pendaftaran ditutup". */
  buka: true,
  /** Tenggat dalam teks bebas, mis. "30 Januari 2027". Kosong = tidak ditampilkan. */
  tenggat: '',
  /** Data pendaftar dihapus berapa hari setelah seleksi (isi sesuai keputusan pembina). */
  hapusSetelahHari: 30,
} as const;

export const tanya = {
  /** Pertanyaan pembaca dihapus paling lambat berapa hari setelah dikirim (juga dihapus begitu sudah diliput). Samakan dengan supabase/migrations/0002. */
  simpanHari: 90,
  /** Panjang maksimal pertanyaan (samakan dengan batas di basis data). */
  maksHuruf: 140,
} as const;

/** Batas waktu menanggapi, dalam hari sekolah (rencana, bagian Konten dan alur redaksi). */
export const tenggat = { koreksi: 3, hapus: 1, hakJawab: 3 } as const;

export const meja = [
  { nama: 'Reporter', warna: 'pelajar', kerja: 'Cari cerita, wawancara, dan tulis beritanya.', cocok: 'Suka nanya dan betah ngobrol.' },
  { nama: 'Foto dan video', warna: 'video', kerja: 'Ambil gambar liputan dan susun jadi video pendek.', cocok: 'Suka motret atau ngedit di HP.' },
  { nama: 'Desain', warna: 'duluh', kerja: 'Buat poster dan carousel untuk berita.', cocok: 'Suka main warna dan huruf.' },
  { nama: 'Podcast', warna: 'podcast', kerja: 'Siapkan pertanyaan, rekam, lalu sunting suaranya.', cocok: 'Suka ngobrol dan dengerin cerita.' },
  { nama: 'Mading', warna: 'putih', kerja: 'Isi dan rawat majalah dinding sekolah.', cocok: 'Suka bikin yang dilihat satu sekolah.' },
] as const;

export const formulir = {
  supabaseUrl: (import.meta.env.PUBLIC_SUPABASE_URL as string | undefined) ?? '',
  supabaseKey: (import.meta.env.PUBLIC_SUPABASE_ANON_KEY as string | undefined) ?? '',
  beacon: (import.meta.env.PUBLIC_CF_BEACON_TOKEN as string | undefined) ?? '',
};

/**
 * MODE DEMO. Bila true dan Supabase belum tersambung, formulir menyimpan data di peramban (localStorage)
 * dan /studio/ bisa dipakai dengan akun contoh, untuk memperagakan alur dari pendaftaran sampai terbit.
 * Ini bukan keamanan sungguhan. WAJIB false sebelum rilis (scripts/cek-rilis.mjs menolak rilis bila true).
 */
export const demo = { aktif: true } as const;
