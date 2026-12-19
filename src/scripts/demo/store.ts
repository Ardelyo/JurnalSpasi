/**
 * MODE DEMO: "basis data" kecil di localStorage peramban untuk memperagakan seluruh alur
 * (pendaftaran, akun anggota, studio menulis, tinjauan, terbit) TANPA Supabase atau Notion.
 *
 * Ini BUKAN keamanan sungguhan: kode masuk tersimpan di peramban yang sama dan siapa pun yang membuka
 * konsol bisa membacanya. Dipakai hanya untuk peragaan; `demo.aktif` di src/config.ts harus false saat rilis
 * (scripts/cek-rilis.mjs menolak rilis bila masih true). Di produksi, peran dan data berada di Supabase dan Notion.
 */
import { siapKirim, buatSlug, RUBRIK_NASKAH, type NaskahIsi } from '../../lib/aturan.ts';

export type Peran = 'anggota' | 'editor' | 'pembina';
export type StatusNaskah = 'Menulis' | 'Disunting' | 'Cek pembina' | 'Terbit';
export const URUTAN_STATUS: StatusNaskah[] = ['Menulis', 'Disunting', 'Cek pembina', 'Terbit'];

export interface Akun { id: string; nama: string; kode: string; peran: Peran; meja?: string; dibuat: string }
export interface Catatan { oleh: string; peran: string; waktu: string; teks: string; jenis: 'info' | 'kembali' | 'setuju' }
export interface Naskah extends NaskahIsi {
  id: string;
  slug?: string;
  penulisId: string;
  penulis: string;
  status: StatusNaskah;
  catatan: Catatan[];
  koreksi: { tanggal: string; catatan: string }[];
  dibuat: string;
  diubah: string;
  terbit?: string;
}
export interface Pendaftar {
  id: number; dibuat_pada: string; nama_panggilan: string; kelas: string; meja: string; alasan: string;
  kontak: string | null; izin_orang_tua: boolean; status: 'baru' | 'dihubungi' | 'diterima' | 'tidak_lanjut'; akunId?: string;
}
export interface Koreksi {
  id: number; dibuat_pada: string; jenis: 'koreksi' | 'hapus' | 'hak_jawab'; berita: string; peran: string | null;
  penjelasan: string | null; kontak: string | null; status: 'baru' | 'diproses' | 'selesai' | 'ditolak';
}
export interface Pertanyaan {
  id: number; dibuat_pada: string; pertanyaan: string; rubrik: string | null; kontak: string | null;
  status: 'baru' | 'dipertimbangkan' | 'diliput' | 'tidak_diliput';
}
export interface Store {
  v: 1; seq: number; akun: Akun[]; naskah: Naskah[]; oprec: Pendaftar[]; koreksi: Koreksi[]; pertanyaan: Pertanyaan[];
}
export type Tabel = 'oprec' | 'koreksi' | 'pertanyaan';
export type Hasil<T = undefined> = { ok: true; data: T } | { ok: false; galat: string };

const KUNCI = 'spasi-demo-v1';
const KUNCI_SESI = 'spasi-demo-sesi';
export const MEJA = ['Reporter', 'Foto dan video', 'Desain', 'Podcast', 'Mading'];
const SEKARANG = () => new Date().toISOString();
const ok = <T>(data: T): Hasil<T> => ({ ok: true, data });
const gagal = (galat: string): Hasil<never> => ({ ok: false, galat });

/* ------------------------------------------------------------------ awal --- */

function awal(): Store {
  const t = (hari: number) => new Date(Date.now() - hari * 86400000).toISOString();
  const akun: Akun[] = [
    { id: 'a-pembina', nama: 'Pembina', kode: 'pembina', peran: 'pembina', dibuat: t(90) },
    { id: 'a-pemred', nama: 'Pemred', kode: 'editor', peran: 'editor', dibuat: t(90) },
    { id: 'a-budi', nama: 'Budi', kode: 'budi', peran: 'anggota', meja: 'Reporter', dibuat: t(60) },
    { id: 'a-sari', nama: 'Sari', kode: 'sari', peran: 'anggota', meja: 'Desain', dibuat: t(60) },
  ];
  const isiTerbit =
    'Hari pertama di redaksi terasa seperti masuk kelas baru: semua orang sibuk, dan kamu belum tahu mejamu di mana.\n\n' +
    '## Yang kami pelajari\n\nPertama, **bertanya itu pekerjaan utama**. Kedua, setiap fakta dicek ke dua sumber sebelum ditulis. Ketiga, kalau salah, kami bilang terang-terangan.\n\n' +
    '- Tulis judul pendek, maksimal 65 huruf.\n- Sebut sumber dengan nama dan jabatannya.\n- Foto hanya dengan izin.\n\n' +
    '> Berita yang baik membuat pembaca tahu apa yang terjadi, bukan apa yang kami rasakan.\n\n' +
    'Tulisan ini contoh untuk peragaan Studio, bukan berita sungguhan.';
  const isiProses =
    'Antrean kantin terasa panjang, tetapi berapa lama sebenarnya? Kami menghitungnya selama tiga hari dengan stopwatch dan satu pertanyaan sederhana dari siswa kelas tujuh.\n\n' +
    '## Hasilnya\n\nRata-rata antre 12 menit pada jam istirahat pertama. Penjaga kantin bilang jumlah penjual sudah ditambah, sementara siswa berharap ada jalur khusus untuk pesanan cepat.\n\n' +
    'Naskah ini draf peragaan: angka dan nama sumber hanyalah contoh untuk memperlihatkan alur tinjauan.';
  const naskah: Naskah[] = [
    {
      id: 'n-contoh-1', slug: 'hari-pertama-di-redaksi', penulisId: 'a-budi', penulis: 'Budi', status: 'Terbit',
      judul: 'Hari pertama di redaksi: apa yang kami pelajari', rubrik: 'pelajar',
      ringkasan: 'Cerita hari pertama anggota baru: bertanya, mengecek dua sumber, dan berani mengoreksi.',
      pertanyaan: 'Jadi reporter itu apa?', sumber: [{ nama: 'Pemred', jabatan: 'Pemimpin redaksi' }, { nama: 'Pembina', jabatan: 'Guru pembina' }],
      foto: null, isi: isiTerbit, koreksi: [], dibuat: t(8), diubah: t(7), terbit: t(7),
      catatan: [{ oleh: 'Pembina', peran: 'pembina', waktu: t(7), teks: 'Diterbitkan.', jenis: 'setuju' }],
    },
    {
      id: 'n-contoh-2', penulisId: 'a-budi', penulis: 'Budi', status: 'Cek pembina',
      judul: 'Antre kantin terasa lama? Kami hitung sendiri', rubrik: 'pelajar',
      ringkasan: 'Stopwatch, tiga hari, dan satu pertanyaan dari siswa: berapa lama sebenarnya antre kantin?',
      pertanyaan: 'Kantin kok lama banget?', sumber: [{ nama: 'Penjaga kantin', jabatan: 'Pengelola kantin' }, { nama: 'Andi', jabatan: 'Siswa kelas 7' }],
      foto: null, isi: isiProses, koreksi: [], dibuat: t(3), diubah: t(1),
      catatan: [
        { oleh: 'Budi', peran: 'anggota', waktu: t(2), teks: 'Dikirim ke editor.', jenis: 'info' },
        { oleh: 'Pemred', peran: 'editor', waktu: t(1), teks: 'Disunting dan diteruskan ke pembina.', jenis: 'setuju' },
      ],
    },
    {
      id: 'n-contoh-3', penulisId: 'a-sari', penulis: 'Sari', status: 'Disunting',
      judul: 'Poster baru mading: warna dan huruf yang dipilih', rubrik: 'karya',
      ringkasan: 'Proses memilih warna dan huruf poster mading, dari sketsa kasar sampai cetak.',
      sumber: [{ nama: 'Sari', jabatan: 'Desainer mading' }, { nama: 'Pemred', jabatan: 'Pemimpin redaksi' }],
      foto: null,
      isi: 'Poster mading edisi ini dikerjakan dalam dua hari. Sketsa pertama memakai terlalu banyak warna, sehingga judulnya sulit dibaca dari jarak tiga meter.\n\n## Yang diubah\n\nKami memilih satu warna dasar, satu warna sorot, dan satu jenis huruf tebal untuk judul. Hasilnya lebih tenang, dan teks kecil di bawah judul tetap terbaca di koridor yang ramai.\n\nNaskah ini contoh peragaan untuk antrean editor.',
      koreksi: [], dibuat: t(2), diubah: t(1),
      catatan: [{ oleh: 'Sari', peran: 'anggota', waktu: t(1), teks: 'Dikirim ke editor.', jenis: 'info' }],
    },
    {
      id: 'n-contoh-4', penulisId: 'a-budi', penulis: 'Budi', status: 'Menulis',
      judul: 'Lapangan basah lagi, ke mana air pergi?', rubrik: 'news', ringkasan: '',
      sumber: [], foto: null, isi: 'Draf awal: setelah hujan semalam, lapangan upacara kembali tergenang di sisi timur.',
      koreksi: [], dibuat: t(1), diubah: t(1), catatan: [],
    },
  ];
  const oprec: Pendaftar[] = [
    { id: 1, dibuat_pada: t(2), nama_panggilan: 'Rani', kelas: '7-B', meja: 'Reporter', alasan: 'Suka nanya dan penasaran kenapa lapangan sering banjir.', kontak: '@rani.cerita', izin_orang_tua: true, status: 'baru' },
    { id: 2, dibuat_pada: t(1), nama_panggilan: 'Dimas', kelas: '8-A', meja: 'Foto dan video', alasan: 'Hobi motret dan ngedit video di HP.', kontak: null, izin_orang_tua: true, status: 'baru' },
    { id: 3, dibuat_pada: t(1), nama_panggilan: 'Laras', kelas: '9-C', meja: 'Podcast', alasan: 'Suka dengerin cerita orang.', kontak: '0812xxxx', izin_orang_tua: true, status: 'dihubungi' },
  ];
  const koreksi: Koreksi[] = [
    { id: 1, dibuat_pada: t(1), jenis: 'koreksi', berita: 'Hari pertama di redaksi: apa yang kami pelajari', peran: 'pembaca', penjelasan: 'Di paragraf kedua tertulis "dua sumber", seharusnya "dua sumber berbeda".', kontak: null, status: 'baru' },
  ];
  const pertanyaan: Pertanyaan[] = [
    { id: 1, dibuat_pada: t(2), pertanyaan: 'Kenapa lapangan selalu banjir kalau hujan?', rubrik: 'pelajar', kontak: null, status: 'baru' },
    { id: 2, dibuat_pada: t(1), pertanyaan: 'Siapa pendiri sekolah kita dulu?', rubrik: 'duluh', kontak: '@tanya.aja', status: 'baru' },
  ];
  return { v: 1, seq: 100, akun, naskah, oprec, koreksi, pertanyaan };
}

/* ----------------------------------------------------------------- simpan --- */

let cache: Store | null = null;

export function muat(): Store {
  if (cache) return cache;
  try {
    const mentah = localStorage.getItem(KUNCI);
    if (mentah) {
      const s = JSON.parse(mentah) as Store;
      if (s?.v === 1) return (cache = s);
    }
  } catch { /* data rusak: mulai ulang */ }
  cache = awal();
  simpan();
  return cache;
}

export function simpan(): boolean {
  if (!cache) return false;
  try {
    localStorage.setItem(KUNCI, JSON.stringify(cache));
    window.dispatchEvent(new CustomEvent('demo:berubah'));
    return true;
  } catch {
    return false;
  }
}

/** Muat ulang dari localStorage (mis. setelah tab lain mengubahnya). */
export function segarkan() { cache = null; return muat(); }
if (typeof window !== 'undefined') window.addEventListener('storage', (e) => { if (e.key === KUNCI) cache = null; });

export function reset() {
  cache = awal();
  keluar();
  simpan();
}

const nomor = (s: Store) => ++s.seq;
const KATA = ['langit', 'kuning', 'stiker', 'pena', 'awan', 'tinta', 'kertas', 'senja'];

/* ------------------------------------------------------------------- sesi --- */

export function sesi(): Akun | null {
  try {
    const id = sessionStorage.getItem(KUNCI_SESI);
    return id ? muat().akun.find((a) => a.id === id) ?? null : null;
  } catch { return null; }
}
export function masuk(nama: string, kode: string): Hasil<Akun> {
  const a = muat().akun.find((x) => x.nama.toLowerCase() === nama.trim().toLowerCase());
  if (!a || a.kode !== kode.trim()) return gagal('Nama atau kode masuk belum cocok. Coba lagi.');
  sessionStorage.setItem(KUNCI_SESI, a.id);
  return ok(a);
}
export function masukSebagai(id: string): Akun | null {
  const a = muat().akun.find((x) => x.id === id) ?? null;
  if (a) sessionStorage.setItem(KUNCI_SESI, a.id);
  return a;
}
export function keluar() { try { sessionStorage.removeItem(KUNCI_SESI); } catch { /* abaikan */ } }

/* ------------------------------------------ formulir publik (tabel anon) --- */

/** Menambah satu baris dari formulir publik. Batasan sama dengan CHECK di supabase/migrations. */
export function tambahBaris(tabel: Tabel, isi: Record<string, unknown>): Hasil {
  const s = muat();
  const teks = (k: string) => (typeof isi[k] === 'string' ? (isi[k] as string).trim() : '');
  const opsi = (k: string) => teks(k) || null;
  const kontak = opsi('kontak');
  if (kontak && kontak.length > 100) return gagal('Kontak terlalu panjang (maksimal 100 huruf).');
  const dibuat_pada = SEKARANG();

  if (tabel === 'oprec') {
    if (!teks('nama_panggilan') || teks('nama_panggilan').length > 40) return gagal('Nama panggilan 1-40 huruf.');
    if (!teks('kelas') || teks('kelas').length > 10) return gagal('Kelas 1-10 huruf.');
    if (!MEJA.includes(teks('meja'))) return gagal('Pilih salah satu meja.');
    if (!teks('alasan') || teks('alasan').length > 600) return gagal('Alasan 1-600 huruf.');
    if (isi.izin_orang_tua !== true) return gagal('Orang tua atau wali perlu mengizinkan.');
    s.oprec.push({ id: nomor(s), dibuat_pada, nama_panggilan: teks('nama_panggilan'), kelas: teks('kelas'), meja: teks('meja'), alasan: teks('alasan'), kontak, izin_orang_tua: true, status: 'baru' });
  } else if (tabel === 'koreksi') {
    const jenis = teks('jenis') as Koreksi['jenis'];
    if (!['koreksi', 'hapus', 'hak_jawab'].includes(jenis)) return gagal('Pilih jenis permintaan.');
    if (!teks('berita') || teks('berita').length > 300) return gagal('Sebut berita yang dimaksud.');
    if (jenis !== 'hapus' && !teks('penjelasan')) return gagal('Jelaskan singkat, ya.');
    if (teks('penjelasan').length > 1500) return gagal('Penjelasan terlalu panjang.');
    s.koreksi.push({ id: nomor(s), dibuat_pada, jenis, berita: teks('berita'), peran: opsi('peran'), penjelasan: opsi('penjelasan'), kontak, status: 'baru' });
  } else {
    const p = teks('pertanyaan');
    if (p.length < 4 || p.length > 140) return gagal('Pertanyaan 4-140 huruf.');
    const rubrik = opsi('rubrik');
    if (rubrik && !(RUBRIK_NASKAH as readonly string[]).includes(rubrik)) return gagal('Rubrik tidak dikenal.');
    s.pertanyaan.push({ id: nomor(s), dibuat_pada, pertanyaan: p, rubrik, kontak, status: 'baru' });
  }
  return simpan() ? ok(undefined) : gagal('Penyimpanan peramban penuh.');
}

/* -------------------------------------------------------- panel pembina --- */

const bolehPembina = (a: Akun | null) => a?.peran === 'pembina';
const bolehRedaksi = (a: Akun | null) => a?.peran === 'pembina' || a?.peran === 'editor';

export function ubahStatusBaris(tabel: Tabel, id: number, status: string, aktor: Akun | null): Hasil {
  if (!bolehRedaksi(aktor)) return gagal('Hanya editor dan pembina yang boleh mengubah status.');
  const baris = (muat()[tabel] as { id: number; status: string }[]).find((b) => b.id === id);
  if (!baris) return gagal('Baris tidak ditemukan.');
  baris.status = status;
  return simpan() ? ok(undefined) : gagal('Penyimpanan peramban penuh.');
}

/** Pendaftar diterima: dibuatkan akun anggota dengan kode masuk. Kode hanya ditampilkan sekali kepada pembina. */
export function terimaPendaftar(id: number, aktor: Akun | null): Hasil<Akun> {
  if (!bolehPembina(aktor)) return gagal('Hanya pembina yang boleh menerima pendaftar.');
  const s = muat();
  const p = s.oprec.find((x) => x.id === id);
  if (!p) return gagal('Pendaftar tidak ditemukan.');
  if (p.akunId) return gagal('Pendaftar ini sudah punya akun.');
  let nama = p.nama_panggilan.trim();
  let n = 2;
  while (s.akun.some((a) => a.nama.toLowerCase() === nama.toLowerCase())) nama = `${p.nama_panggilan.trim()} ${n++}`;
  const kode = `${KATA[Math.floor(Math.random() * KATA.length)]}-${Math.floor(100 + Math.random() * 900)}`;
  const akun: Akun = { id: `a-${nomor(s)}`, nama, kode, peran: 'anggota', meja: p.meja, dibuat: SEKARANG() };
  s.akun.push(akun);
  p.status = 'diterima';
  p.akunId = akun.id;
  p.kontak = null; // sama dengan fungsi hapus_data_lama: kontak hanya untuk kabar seleksi
  return simpan() ? ok(akun) : gagal('Penyimpanan peramban penuh.');
}

export function tolakPendaftar(id: number, aktor: Akun | null): Hasil {
  if (!bolehPembina(aktor)) return gagal('Hanya pembina yang boleh memutuskan seleksi.');
  const p = muat().oprec.find((x) => x.id === id);
  if (!p) return gagal('Pendaftar tidak ditemukan.');
  p.status = 'tidak_lanjut';
  p.kontak = null;
  return simpan() ? ok(undefined) : gagal('Penyimpanan peramban penuh.');
}

/* ----------------------------------------------------------------- naskah --- */

export const ambil = (id: string) => muat().naskah.find((n) => n.id === id || n.slug === id);
export const naskahTerbit = () => muat().naskah.filter((n) => n.status === 'Terbit').sort((a, b) => (b.terbit ?? '').localeCompare(a.terbit ?? ''));

function log(n: Naskah, a: Akun, teks: string, jenis: Catatan['jenis'] = 'info') {
  n.catatan.push({ oleh: a.nama, peran: a.peran, waktu: SEKARANG(), teks, jenis });
}

export function naskahBaru(aktor: Akun | null): Hasil<Naskah> {
  if (!aktor) return gagal('Masuk dulu.');
  const s = muat();
  const n: Naskah = {
    id: `n-${nomor(s)}-${Math.random().toString(36).slice(2, 6)}`, penulisId: aktor.id, penulis: aktor.nama, status: 'Menulis',
    judul: '', rubrik: '', ringkasan: '', sumber: [{ nama: '', jabatan: '' }, { nama: '', jabatan: '' }], foto: null, isi: '',
    koreksi: [], catatan: [], dibuat: SEKARANG(), diubah: SEKARANG(),
  };
  s.naskah.push(n);
  return simpan() ? ok(n) : gagal('Penyimpanan peramban penuh.');
}

/** Siapa boleh mengubah isi naskah pada status tertentu. */
export function bolehUbah(n: Naskah, a: Akun | null): boolean {
  if (!a) return false;
  if (n.status === 'Menulis') return n.penulisId === a.id;
  if (n.status === 'Disunting') return a.peran === 'editor' || a.peran === 'pembina';
  if (n.status === 'Cek pembina') return a.peran === 'pembina';
  return false;
}

export function simpanNaskah(id: string, isi: Partial<NaskahIsi>, aktor: Akun | null): Hasil<Naskah> {
  const n = ambil(id);
  if (!n) return gagal('Naskah tidak ditemukan.');
  if (!bolehUbah(n, aktor)) return gagal('Naskah ini tidak bisa kamu ubah pada tahap sekarang.');
  Object.assign(n, isi, { diubah: SEKARANG() });
  return simpan() ? ok(n) : gagal('Penyimpanan peramban penuh. Hapus foto besar atau naskah lama lalu coba lagi.');
}

export function hapusNaskah(id: string, aktor: Akun | null): Hasil {
  const s = muat();
  const n = ambil(id);
  if (!n || !aktor) return gagal('Naskah tidak ditemukan.');
  if (!(n.status === 'Menulis' && n.penulisId === aktor.id)) return gagal('Hanya draf milikmu yang bisa dihapus.');
  s.naskah = s.naskah.filter((x) => x !== n);
  return simpan() ? ok(undefined) : gagal('Penyimpanan peramban penuh.');
}

export function kirimNaskah(id: string, aktor: Akun | null): Hasil<Naskah> {
  const n = ambil(id);
  if (!n || !aktor) return gagal('Naskah tidak ditemukan.');
  if (n.status !== 'Menulis' || n.penulisId !== aktor.id) return gagal('Hanya penulisnya yang bisa mengirim draf ke editor.');
  if (!siapKirim(n)) return gagal('Naskah belum memenuhi aturan redaksi. Lihat daftar periksa.');
  n.status = 'Disunting';
  log(n, aktor, 'Dikirim ke editor.');
  return simpan() ? ok(n) : gagal('Penyimpanan peramban penuh.');
}

export type AksiTinjau = 'kembalikan' | 'teruskan' | 'terbitkan' | 'turunkan';

export function tinjau(id: string, aksi: AksiTinjau, catatan: string, aktor: Akun | null): Hasil<Naskah> {
  const n = ambil(id);
  if (!n || !aktor) return gagal('Naskah tidak ditemukan.');
  const redaksi = bolehRedaksi(aktor);
  if (!redaksi) return gagal('Hanya editor dan pembina yang bisa meninjau.');
  const c = catatan.trim();
  if (aksi === 'kembalikan') {
    if (!(n.status === 'Disunting' || (n.status === 'Cek pembina' && aktor.peran === 'pembina'))) return gagal('Naskah tidak bisa dikembalikan dari tahap ini.');
    if (c.length < 5) return gagal('Tulis catatan untuk penulis (minimal 5 huruf), supaya dia tahu apa yang diperbaiki.');
    n.status = 'Menulis';
    log(n, aktor, `Dikembalikan ke penulis: ${c}`, 'kembali');
  } else if (aksi === 'teruskan') {
    if (n.status !== 'Disunting') return gagal('Hanya naskah berstatus Disunting yang bisa diteruskan.');
    if (!siapKirim(n)) return gagal('Naskah belum memenuhi aturan redaksi.');
    n.status = 'Cek pembina';
    log(n, aktor, c ? `Disunting dan diteruskan ke pembina. ${c}` : 'Disunting dan diteruskan ke pembina.', 'setuju');
  } else if (aksi === 'terbitkan') {
    if (aktor.peran !== 'pembina') return gagal('Hanya pembina yang boleh menerbitkan.');
    if (n.status !== 'Cek pembina') return gagal('Naskah harus melewati editor dulu (status Cek pembina).');
    if (!siapKirim(n)) return gagal('Naskah belum memenuhi aturan redaksi.');
    const s = muat();
    let slug = buatSlug(n.judul) || n.id;
    let k = 2;
    while (s.naskah.some((x) => x !== n && x.slug === slug)) slug = `${buatSlug(n.judul)}-${k++}`;
    n.slug = n.slug ?? slug;
    n.status = 'Terbit';
    n.terbit = SEKARANG();
    log(n, aktor, c ? `Diterbitkan. ${c}` : 'Diterbitkan.', 'setuju');
  } else {
    if (aktor.peran !== 'pembina' || n.status !== 'Terbit') return gagal('Hanya pembina yang bisa menurunkan berita terbit.');
    n.status = 'Cek pembina';
    log(n, aktor, c ? `Diturunkan dari situs. ${c}` : 'Diturunkan dari situs.', 'kembali');
  }
  n.diubah = SEKARANG();
  return simpan() ? ok(n) : gagal('Penyimpanan peramban penuh.');
}

/** Catatan koreksi bertanggal pada berita yang sudah terbit. Isi lama tidak diubah. */
export function tambahKoreksiNaskah(id: string, catatan: string, aktor: Akun | null): Hasil<Naskah> {
  const n = ambil(id);
  if (!n || !bolehRedaksi(aktor)) return gagal('Hanya editor dan pembina yang bisa menambah catatan koreksi.');
  if (n.status !== 'Terbit') return gagal('Catatan koreksi hanya untuk berita yang sudah terbit.');
  if (catatan.trim().length < 5) return gagal('Tulis catatan koreksi (minimal 5 huruf).');
  n.koreksi.push({ tanggal: SEKARANG().slice(0, 10), catatan: catatan.trim() });
  log(n, aktor!, `Catatan koreksi ditambahkan: ${catatan.trim()}`, 'info');
  return simpan() ? ok(n) : gagal('Penyimpanan peramban penuh.');
}
