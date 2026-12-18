/**
 * Catatan untuk penulis: hasil pemeriksaan otomatis yang ditulis kembali ke kolom "Catatan sistem" di Notion,
 * supaya reporter melihat alasan berita belum terbit tanpa membuka terminal atau log.
 * Fungsi murni; tidak memanggil jaringan (diuji di tests/catatan.test.mjs).
 */

export const KOLOM_CATATAN = 'Catatan sistem';
const BATAS_NOTION = 1900; // satu elemen rich_text Notion maksimal 2000 karakter

/** Teks catatan dari hasil pemeriksaan. `galat` kosong = lolos. */
export function buatCatatan({ galat = [], mode = 'terbit', status = '' }) {
  if (galat.length) {
    const kepala = mode === 'terbit' ? 'Tidak ikut terbit. Perbaiki ini lalu jalankan Terbitkan lagi:' : 'Belum siap terbit. Yang perlu diperbaiki:';
    return [kepala, ...galat.map((g) => `- ${g}`)].join('\n');
  }
  if (mode === 'terbit') return 'Lolos pemeriksaan otomatis dan ikut dibangun ke situs.';
  if (status === 'Cek pembina') return 'Lolos pemeriksaan otomatis. Tinggal menunggu persetujuan pembina.';
  return 'Lolos pemeriksaan otomatis.';
}

/** Muatan PATCH Notion untuk kolom catatan. */
export function propertiCatatan(teks) {
  return {
    [KOLOM_CATATAN]: { rich_text: [{ type: 'text', text: { content: String(teks).slice(0, BATAS_NOTION) } }] },
  };
}

/** Isi kolom catatan pada halaman Notion saat ini (untuk melewati tulis ulang bila sama). */
export function catatanSaatIni(page) {
  const rt = page?.properties?.[KOLOM_CATATAN]?.rich_text ?? [];
  return rt.map((t) => t.plain_text ?? t.text?.content ?? '').join('');
}

/** Ringkasan Markdown untuk halaman ringkasan workflow GitHub Actions. */
export function ringkasanMarkdown(hasil, mode) {
  const judul = mode === 'terbit' ? 'Hasil Terbitkan dari Notion' : 'Hasil periksa naskah';
  if (!hasil.length) return `### ${judul}\n\nTidak ada naskah yang cocok.\n`;
  const baris = hasil.map((h) => {
    const tanda = h.galat.length ? 'Perlu perbaikan' : mode === 'terbit' ? 'Masuk ke situs' : 'Lolos';
    const rincian = h.galat.length ? h.galat.join('; ').replace(/\|/g, '\\|') : '';
    return `| ${h.judul.replace(/\|/g, '\\|') || '(tanpa judul)'} | ${tanda} | ${rincian} |`;
  });
  return `### ${judul}\n\n| Naskah | Hasil | Catatan |\n|---|---|---|\n${baris.join('\n')}\n`;
}
