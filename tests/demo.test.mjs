import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

// Peramban tiruan untuk store.ts (localStorage, sessionStorage, window).
const gudang = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), clear: () => m.clear() };
};
globalThis.localStorage = gudang();
globalThis.sessionStorage = gudang();
globalThis.window = Object.assign(new EventTarget(), globalThis.window ?? {});

const { periksaNaskah, siapKirim, buatSlug, hitungKata } = await import('../src/lib/aturan.ts');
const { mdKeHtml } = await import('../src/scripts/demo/md.ts');
const S = await import('../src/scripts/demo/store.ts');

const kata = (n) => Array.from({ length: n }, (_, i) => `kata${i}`).join(' ');
const bagus = () => ({
  judul: 'Antre kantin terasa lama', rubrik: 'pelajar', ringkasan: 'Kami menghitung antrean kantin selama tiga hari.',
  sumber: [{ nama: 'Penjaga kantin' }, { nama: 'Andi', jabatan: 'Siswa' }], foto: null, isi: kata(70),
});

beforeEach(() => { localStorage.clear(); sessionStorage.clear(); S.segarkan(); });

test('aturan: naskah lengkap lolos, anjuran foto tidak menghalangi', () => {
  assert.equal(siapKirim(bagus()), true);
  const foto = periksaNaskah(bagus()).find((p) => p.kunci === 'foto');
  assert.equal(foto.ok, false);
  assert.equal(foto.wajib, false);
});

test('aturan: tiap pelanggaran ditandai dengan saran yang jelas', () => {
  const cek = (ubah, kunci) => {
    const n = { ...bagus(), ...ubah };
    const p = periksaNaskah(n).find((x) => x.kunci === kunci);
    assert.equal(p.ok, false, kunci);
    assert.ok(p.saran.length > 5, kunci);
    assert.equal(siapKirim(n), false, kunci);
  };
  cek({ judul: 'Pendek' }, 'judul');
  cek({ judul: 'x'.repeat(66) }, 'judul');
  cek({ rubrik: 'olahraga' }, 'rubrik');
  cek({ ringkasan: 'terlalu pendek' }, 'ringkasan');
  cek({ sumber: [{ nama: 'Satu' }, { nama: '' }] }, 'sumber');
  cek({ isi: kata(59) }, 'isi');
  cek({ pertanyaan: 'x'.repeat(35) }, 'pertanyaan');
  cek({ foto: { src: 'data:', alt: 'pendek', kredit: 'Sari', izin: 'tanpa-wajah' } }, 'foto-alt');
  cek({ foto: { src: 'data:', alt: 'Tangan memegang pena', kredit: '', izin: 'tanpa-wajah' } }, 'foto-kredit');
  cek({ foto: { src: 'data:', alt: 'Tangan memegang pena', kredit: 'Sari', izin: 'bebas' } }, 'foto-izin');
  assert.equal(hitungKata('  a  b\nc '), 3);
  assert.equal(buatSlug('Lapangan Basah, Lagi?!'), 'lapangan-basah-lagi');
});

test('md: semua dilolos-escape, tag berbahaya dan tautan javascript tidak jadi elemen', () => {
  const h = mdKeHtml('<script>alert(1)</script>\n\n[x](javascript:alert(1)) [ok](https://contoh.id/a?b=1&c=2)\n\n<img src=x onerror=alert(1)>');
  assert.ok(!/<script|<img/i.test(h));
  assert.ok(!/href="javascript/i.test(h));
  assert.match(h, /href="https:\/\/contoh\.id\/a\?b=1&amp;c=2"/);
});

test('md: judul, daftar, kutipan, tebal, miring, garis', () => {
  const h = mdKeHtml('# Besar\n\n## Sedang\n\n- a\n- b\n\n1. satu\n2. dua\n\n> kutip\n\n---\n\n**tebal** dan *miring*');
  assert.match(h, /<h2>Besar<\/h2>/);
  assert.match(h, /<h2>Sedang<\/h2>/);
  assert.match(h, /<ul>\s*<li>a<\/li>\s*<li>b<\/li>\s*<\/ul>/);
  assert.match(h, /<ol>\s*<li>satu<\/li>\s*<li>dua<\/li>\s*<\/ol>/);
  assert.match(h, /<blockquote>/);
  assert.match(h, /<hr/);
  assert.match(h, /<strong>tebal<\/strong> dan <em>miring<\/em>/);
});

test('store: data awal berisi akun, naskah di tiap tahap, dan antrean', () => {
  const s = S.muat();
  assert.deepEqual(s.akun.map((a) => a.peran).sort(), ['anggota', 'anggota', 'editor', 'pembina']);
  for (const st of S.URUTAN_STATUS) assert.ok(s.naskah.some((n) => n.status === st), st);
  assert.ok(s.oprec.some((p) => p.status === 'baru'));
  assert.equal(S.naskahTerbit().length, 1);
});

test('store: masuk menolak kode salah, menerima nama tanpa peduli huruf besar', () => {
  assert.equal(S.masuk('budi', 'salah').ok, false);
  assert.equal(S.sesi(), null);
  const r = S.masuk('BUDI', 'budi');
  assert.equal(r.ok, true);
  assert.equal(S.sesi().id, 'a-budi');
  S.keluar();
  assert.equal(S.sesi(), null);
});

test('store: formulir publik menolak data di luar batas, sama dengan CHECK di Supabase', () => {
  const dasar = { nama_panggilan: 'Rani', kelas: '7-B', meja: 'Reporter', alasan: 'Suka bertanya', izin_orang_tua: true };
  assert.equal(S.tambahBaris('oprec', { ...dasar, izin_orang_tua: false }).ok, false);
  assert.equal(S.tambahBaris('oprec', { ...dasar, meja: 'Tukang' }).ok, false);
  assert.equal(S.tambahBaris('oprec', { ...dasar, kontak: 'x'.repeat(101) }).ok, false);
  const n = S.muat().oprec.length;
  assert.equal(S.tambahBaris('oprec', dasar).ok, true);
  assert.equal(S.muat().oprec.length, n + 1);
  assert.equal(S.tambahBaris('pertanyaan', { pertanyaan: 'abc' }).ok, false);
  assert.equal(S.tambahBaris('pertanyaan', { pertanyaan: 'Kenapa langit biru?', rubrik: 'bukan' }).ok, false);
  assert.equal(S.tambahBaris('pertanyaan', { pertanyaan: 'Kenapa langit biru?' }).ok, true);
  assert.equal(S.tambahBaris('koreksi', { jenis: 'koreksi', berita: 'X' }).ok, false);
  assert.equal(S.tambahBaris('koreksi', { jenis: 'hapus', berita: 'X' }).ok, true);
});

test('store: hanya pembina menerima pendaftar; akun baru bisa masuk; kontak dikosongkan', () => {
  const pembina = S.masuk('Pembina', 'pembina').data;
  const budi = S.masuk('Budi', 'budi').data;
  const id = S.muat().oprec.find((p) => p.status === 'baru' && p.kontak).id;
  assert.equal(S.terimaPendaftar(id, budi).ok, false);
  const r = S.terimaPendaftar(id, pembina);
  assert.equal(r.ok, true);
  assert.match(r.data.kode, /^[a-z]+-\d{3}$/);
  assert.equal(S.muat().oprec.find((p) => p.id === id).kontak, null);
  assert.equal(S.terimaPendaftar(id, pembina).ok, false, 'tidak boleh dua akun');
  S.keluar();
  assert.equal(S.masuk(r.data.nama, r.data.kode).ok, true);
});

test('store: alur lengkap draf, editor, pembina, terbit, lalu koreksi', () => {
  const budi = S.masuk('Budi', 'budi').data;
  const editor = S.masukSebagai('a-pemred');
  const pembina = S.masukSebagai('a-pembina');
  const sari = S.masukSebagai('a-sari');

  const n = S.naskahBaru(budi).data;
  assert.equal(S.kirimNaskah(n.id, budi).ok, false, 'draf kosong tidak boleh dikirim');
  assert.equal(S.simpanNaskah(n.id, bagus(), sari).ok, false, 'orang lain tidak boleh mengubah');
  assert.equal(S.simpanNaskah(n.id, bagus(), budi).ok, true);
  assert.equal(S.kirimNaskah(n.id, sari).ok, false);
  assert.equal(S.kirimNaskah(n.id, budi).data.status, 'Disunting');
  assert.equal(S.simpanNaskah(n.id, { judul: 'Diubah penulis' }, budi).ok, false, 'terkunci setelah dikirim');

  assert.equal(S.tinjau(n.id, 'kembalikan', 'ok', editor).ok, false, 'catatan minimal 5 huruf');
  assert.equal(S.tinjau(n.id, 'kembalikan', 'Tambah satu sumber lagi', editor).data.status, 'Menulis');
  assert.equal(S.simpanNaskah(n.id, { isi: kata(80) }, budi).ok, true);
  S.kirimNaskah(n.id, budi);

  assert.equal(S.tinjau(n.id, 'terbitkan', '', pembina).ok, false, 'harus lewat editor dulu');
  assert.equal(S.tinjau(n.id, 'teruskan', '', budi).ok, false, 'penulis bukan peninjau');
  assert.equal(S.tinjau(n.id, 'teruskan', '', editor).data.status, 'Cek pembina');
  assert.equal(S.tinjau(n.id, 'terbitkan', '', editor).ok, false, 'editor tidak boleh menerbitkan');
  const t = S.tinjau(n.id, 'terbitkan', 'Mantap.', pembina).data;
  assert.equal(t.status, 'Terbit');
  assert.equal(t.slug, 'antre-kantin-terasa-lama');
  assert.ok(S.naskahTerbit().some((x) => x.id === n.id));

  assert.equal(S.tambahKoreksiNaskah(n.id, 'Angka diperbaiki', budi).ok, false);
  assert.equal(S.tambahKoreksiNaskah(n.id, 'Angka diperbaiki', editor).data.koreksi.length, 1);
  assert.equal(S.tinjau(n.id, 'turunkan', '', pembina).data.status, 'Cek pembina');
  assert.ok(!S.naskahTerbit().some((x) => x.id === n.id));
  assert.ok(n.catatan.length >= 5);
});

test('store: slug kembar diberi angka, reset mengembalikan data awal', () => {
  const pembina = S.masukSebagai('a-pembina');
  const budi = S.masukSebagai('a-budi');
  const a = S.naskahBaru(budi).data; S.simpanNaskah(a.id, { ...bagus(), judul: 'Hari pertama di redaksi' }, budi);
  S.kirimNaskah(a.id, budi); S.tinjau(a.id, 'teruskan', '', pembina);
  assert.equal(S.tinjau(a.id, 'terbitkan', '', pembina).data.slug, 'hari-pertama-di-redaksi-2');
  S.reset();
  assert.equal(S.muat().naskah.length, 4);
  assert.equal(S.sesi(), null);
});

test('store: penyimpanan rusak tidak membuat peramban macet', () => {
  localStorage.setItem('spasi-demo-v1', '{rusak');
  assert.equal(S.segarkan().akun.length, 4);
});
