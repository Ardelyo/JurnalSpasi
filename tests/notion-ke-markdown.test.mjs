import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blokKeMarkdown, halamanKeFrontmatter, buatBerkas, buatSlug, inline, jenisEmbed } from '../scripts/lib/notion-ke-markdown.mjs';

const rt = (s, a = {}, href = null) => [{ plain_text: s, annotations: a, href }];
const blk = (type, s, extra = {}) => ({ type, [type]: { rich_text: rt(s) }, ...extra });

const halaman = (o = {}) => ({
  id: 'abc',
  properties: {
    Judul: { title: rt('Antre kantin terasa lama? Kami hitung sendiri') },
    Slug: { rich_text: [] },
    Rubrik: { select: { name: 'Pelajar' } },
    Penulis: { rich_text: rt('Redaksi SPASI') },
    Tanggal: { date: { start: '2026-11-20' } },
    Ringkasan: { rich_text: rt('Stopwatch, tiga hari, dan satu pertanyaan dari siswa.') },
    Sumber: { rich_text: rt('Bu Rina | Guru\nAndi') },
    Koreksi: { rich_text: [] },
    Foto: { files: [] },
    Embed: { url: null },
    ...o,
  },
});

test('buatSlug membersihkan judul', () => {
  assert.equal(buatSlug('Antre kantin: lama? Kami hitung!'), 'antre-kantin-lama-kami-hitung');
  assert.equal(buatSlug('  Éksklusif --- Ya '), 'eksklusif-ya');
});

test('inline meloloskan HTML dan menjaga tautan aman', () => {
  assert.equal(inline(rt('<script>alert(1)</script>')), '\\<script\\>alert\\(1\\)\\</script\\>'.replace('\\(', '(').replace('\\)', ')'));
  assert.match(inline(rt('klik', {}, 'https://contoh.id')), /^\[klik\]\(https:\/\/contoh\.id\)$/);
  assert.equal(inline(rt('x', {}, 'javascript:alert(1)')), 'x');
  assert.equal(inline(rt('tebal', { bold: true })), '**tebal**');
});

test('blok diubah ke Markdown, daftar dirapatkan, heading_1 jadi h2', () => {
  const md = blokKeMarkdown([
    blk('heading_1', 'Cara kami'),
    blk('paragraph', 'Kami hitung.'),
    blk('bulleted_list_item', 'satu'),
    blk('bulleted_list_item', 'dua'),
    blk('numbered_list_item', 'a'),
    blk('numbered_list_item', 'b'),
    blk('quote', 'kata narasumber'),
    { type: 'divider', divider: {} },
    blk('paragraph', ''),
    { type: 'image', image: {} },
  ]);
  assert.equal(md, '## Cara kami\n\nKami hitung.\n\n- satu\n- dua\n\n1. a\n2. b\n\n> kata narasumber\n\n---');
});

test('halaman valid menghasilkan frontmatter dan slug', () => {
  const { slug, frontmatter, galat } = halamanKeFrontmatter(halaman());
  assert.deepEqual(galat, []);
  assert.equal(slug, 'antre-kantin-terasa-lama-kami-hitung-sendiri');
  assert.equal(frontmatter.rubrik, 'pelajar');
  assert.deepEqual(frontmatter.sumber, [{ nama: 'Bu Rina', jabatan: 'Guru' }, { nama: 'Andi' }]);
});

test('aturan redaksi menolak halaman yang melanggar', () => {
  const p = halaman({
    Judul: { title: rt('x'.repeat(70)) },
    Sumber: { rich_text: rt('Hanya satu') },
    Rubrik: { select: { name: 'Gosip' } },
    Foto: { files: [{ external: { url: 'https://contoh.id/f.jpg' } }] },
    Embed: { url: 'https://contoh.id/video' },
  });
  const { galat } = halamanKeFrontmatter(p);
  const semua = galat.join('\n');
  assert.match(semua, /maksimal 65/);
  assert.match(semua, /dua sumber/);
  assert.match(semua, /Rubrik "gosip"/);
  assert.match(semua, /teks alternatif/);
  assert.match(semua, /Izin foto/);
  assert.match(semua, /Embed tidak dikenal/);
});

test('jenisEmbed mengenali tiga layanan', () => {
  assert.equal(jenisEmbed('https://www.youtube.com/watch?v=abc'), 'youtube');
  assert.equal(jenisEmbed('https://youtu.be/abc'), 'youtube');
  assert.equal(jenisEmbed('https://open.spotify.com/episode/1'), 'spotify');
  assert.equal(jenisEmbed('https://www.instagram.com/p/1/'), 'instagram');
  assert.equal(jenisEmbed('https://contoh.id'), null);
});

test('berkas akhir adalah YAML yang sah dan sesuai skema', async () => {
  const p = halaman({
    Foto: { files: [{ external: { url: 'https://contoh.id/f.jpg' } }] },
    Alt: { rich_text: rt('Tangan menulis di buku catatan') },
    Kredit: { rich_text: rt('Foto: tim "SPASI": 2026') },
    'Izin foto': { select: { name: 'tanpa-wajah' } },
    Koreksi: { rich_text: rt('2026-11-22 | Angka di paragraf dua diperbaiki: 12 menit, bukan 21.') },
    Embed: { url: 'https://youtu.be/abc' },
  });
  const { frontmatter, galat } = halamanKeFrontmatter(p);
  assert.deepEqual(galat, []);
  const berkas = buatBerkas(frontmatter, 'Isi berita.', '../../assets/berita/x/foto.jpg');
  assert.match(berkas, /^---\n/);
  assert.doesNotMatch(berkas, /_unduh/);
  let yaml;
  try {
    yaml = (await import('js-yaml')).default;
  } catch {
    return; // js-yaml tidak terpasang langsung; ada di pohon dependensi Astro pada instalasi normal
  }
  const fm = yaml.load(berkas.split('---')[1]);
  assert.equal(fm.judul, frontmatter.judul);
  assert.equal(fm.foto.src, '../../assets/berita/x/foto.jpg');
  assert.equal(fm.foto.kredit, 'Foto: tim "SPASI": 2026');
  assert.equal(fm.izinFoto, 'tanpa-wajah');
  assert.deepEqual(fm.sumber[1], { nama: 'Andi' });
  assert.equal(fm.koreksi[0].catatan, 'Angka di paragraf dua diperbaiki: 12 menit, bukan 21.');
  assert.equal(fm.embed.jenis, 'youtube');
});

test('pemeriksaan mengikuti skema situs: ringkasan, penulis, judul pendek, pertanyaan, tanggal', () => {
  const g = (o) => halamanKeFrontmatter(halaman(o)).galat.join(' | ');
  assert.match(g({ Ringkasan: { rich_text: rt('Terlalu pendek') } }), /Ringkasan 14 karakter; harus 20-220/);
  assert.match(g({ Ringkasan: { rich_text: rt('x'.repeat(221)) } }), /Ringkasan 221/);
  assert.match(g({ Penulis: { rich_text: rt('A') } }), /Penulis harus 2-30/);
  assert.match(g({ Judul: { title: rt('Pendek') } }), /minimal 8/);
  assert.match(g({ Tanggal: { date: { start: 'bukan-tanggal' } } }), /Tanggal kosong atau tidak valid/);
  assert.match(g({ Pertanyaan: { rich_text: rt('Hah') } }), /Pertanyaan 3 karakter/);
  assert.match(g({ Sumber: { rich_text: rt('Bu Rina | Guru\nA') } }), /sumber tanpa nama|minimal dua/);
  assert.match(g({ Koreksi: { rich_text: rt('2026-11-22 | ya') } }), /Baris koreksi tidak valid/);
  assert.equal(g({ Pertanyaan: { rich_text: rt('Kenapa antre lama?') } }), '');
  assert.equal(halamanKeFrontmatter(halaman({ Pertanyaan: { rich_text: rt('Kenapa antre lama?') } })).frontmatter.pertanyaan, 'Kenapa antre lama?');
});
