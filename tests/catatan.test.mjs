import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buatCatatan, propertiCatatan, catatanSaatIni, ringkasanMarkdown, KOLOM_CATATAN } from '../scripts/lib/catatan.mjs';

test('catatan galat berupa daftar yang bisa dibaca penulis', () => {
  const t = buatCatatan({ galat: ['Berita wajib punya minimal dua sumber.', 'Tanggal kosong.'], mode: 'terbit' });
  assert.match(t, /^Tidak ikut terbit/);
  assert.match(t, /\n- Berita wajib punya minimal dua sumber\./);
  assert.match(t, /\n- Tanggal kosong\./);
  assert.match(buatCatatan({ galat: ['x'], mode: 'periksa' }), /^Belum siap terbit/);
});

test('catatan lolos menyesuaikan mode dan status', () => {
  assert.match(buatCatatan({ mode: 'terbit' }), /ikut dibangun/);
  assert.match(buatCatatan({ mode: 'periksa', status: 'Cek pembina' }), /persetujuan pembina/);
  assert.equal(buatCatatan({ mode: 'periksa', status: 'Disunting' }), 'Lolos pemeriksaan otomatis.');
});

test('muatan Notion dibatasi 1900 karakter dan bisa dibaca kembali', () => {
  const p = propertiCatatan('a'.repeat(5000));
  assert.equal(p[KOLOM_CATATAN].rich_text[0].text.content.length, 1900);
  assert.equal(catatanSaatIni({ properties: { [KOLOM_CATATAN]: { rich_text: [{ plain_text: 'halo ' }, { plain_text: 'dunia' }] } } }), 'halo dunia');
  assert.equal(catatanSaatIni({ properties: {} }), '');
});

test('ringkasan Markdown menahan karakter pipa dan menandai hasil', () => {
  const md = ringkasanMarkdown([{ judul: 'A | B', galat: ['kurang | sumber'] }, { judul: 'C', galat: [] }], 'terbit');
  assert.match(md, /A \\\| B \| Perlu perbaikan \| kurang \\\| sumber/);
  assert.match(md, /\| C \| Masuk ke situs \|/);
  assert.match(ringkasanMarkdown([], 'periksa'), /Tidak ada naskah/);
});
