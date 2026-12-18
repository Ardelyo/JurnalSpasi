/**
 * Menjalankan scripts/sync-notion.mjs sungguhan terhadap peladen Notion TIRUAN.
 * Membuktikan alur (filter status, tulis berkas, tulis balik catatan, tidak menulis ulang yang sama,
 * gagal saat Notion mati) tanpa menyentuh Notion sungguhan.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const jalankan = promisify(execFile);
const SKRIP = fileURLToPath(new URL('../scripts/sync-notion.mjs', import.meta.url));
const rt = (s) => [{ plain_text: s, annotations: {}, href: null }];

function halaman(id, status, o = {}) {
  return {
    id,
    properties: {
      Judul: { title: rt(o.judul ?? 'Antre kantin terasa lama? Kami hitung') },
      Slug: { rich_text: [] },
      Rubrik: { select: { name: 'Pelajar' } },
      Penulis: { rich_text: rt('Redaksi SPASI') },
      Tanggal: { date: { start: '2026-11-20' } },
      Ringkasan: { rich_text: rt('Stopwatch, tiga hari, dan satu pertanyaan dari siswa.') },
      Sumber: { rich_text: rt(o.sumber ?? 'Bu Rina | Guru\nAndi') },
      Koreksi: { rich_text: [] },
      Foto: { files: [] },
      Embed: { url: null },
      Status: { select: { name: status } },
    },
  };
}

/** Peladen Notion tiruan. `data.halaman` berisi halaman; PATCH menyimpan catatan ke halaman itu. */
async function mulaiTiruan(data) {
  const catatan = [];
  const peladen = http.createServer((req, res) => {
    let badan = '';
    req.on('data', (c) => (badan += c));
    req.on('end', () => {
      const kirim = (kode, obj) => { res.writeHead(kode, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };
      if (data.mati) return kirim(500, { message: 'mati' });
      if (req.method === 'POST' && req.url.includes('/query')) {
        const f = JSON.parse(badan).filter;
        const nama = (f.or ?? [f]).map((x) => x.select.equals);
        return kirim(200, { results: data.halaman.filter((p) => nama.includes(p.properties.Status.select.name)), has_more: false });
      }
      if (req.method === 'GET' && req.url.includes('/children')) return kirim(200, { results: [{ type: 'paragraph', paragraph: { rich_text: rt('Isi berita.') } }], has_more: false });
      if (req.method === 'PATCH') {
        if (data.tolakTulis) return kirim(400, { message: 'Catatan sistem is not a property that exists' });
        const id = req.url.split('/').pop();
        const teks = JSON.parse(badan).properties['Catatan sistem'].rich_text[0].text.content;
        catatan.push({ id, teks });
        const p = data.halaman.find((x) => x.id === id);
        p.properties['Catatan sistem'] = { rich_text: rt(teks) };
        return kirim(200, {});
      }
      kirim(404, {});
    });
  });
  await new Promise((r) => peladen.listen(0, '127.0.0.1', r));
  return { url: `http://127.0.0.1:${peladen.address().port}/v1`, catatan, tutup: () => new Promise((r) => peladen.close(r)) };
}

async function jalan(tiruan, args = [], env = {}) {
  const dir = await mkdtemp(join(tmpdir(), 'sync-'));
  try {
    const { stdout, stderr } = await jalankan('node', [SKRIP, ...args], {
      env: { PATH: process.env.PATH, NOTION_TOKEN: 't', NOTION_DATABASE_ID: 'db', NOTION_API_URL: tiruan.url, BERITA_DIR: join(dir, 'berita'), ASET_DIR: join(dir, 'aset'), ...env },
    });
    return { kode: 0, stdout, stderr, berkas: await readdir(join(dir, 'berita')).catch(() => []), dir };
  } catch (e) {
    return { kode: e.code, stdout: e.stdout, stderr: e.stderr, berkas: await readdir(join(dir, 'berita')).catch(() => []), dir };
  } finally {
    setImmediate(() => rm(dir, { recursive: true, force: true }));
  }
}

test('mode terbit: yang lolos ditulis, yang melanggar dilewati dan catatannya ditulis ke Notion', async () => {
  const data = { halaman: [halaman('p1', 'Siap terbit'), halaman('p2', 'Siap terbit', { judul: 'Lapangan basah lagi, ke mana air pergi', sumber: 'Hanya satu' }), halaman('p3', 'Menulis')] };
  const t = await mulaiTiruan(data);
  try {
    const r = await jalan(t);
    assert.equal(r.kode, 0, r.stderr);
    assert.deepEqual(r.berkas, ['antre-kantin-terasa-lama-kami-hitung.md']);
    assert.match(r.stdout, /1 ditulis, 1 dilewati/);
    const c1 = t.catatan.find((c) => c.id === 'p1').teks;
    const c2 = t.catatan.find((c) => c.id === 'p2').teks;
    assert.match(c1, /Lolos pemeriksaan otomatis/);
    assert.match(c2, /Tidak ikut terbit/);
    assert.match(c2, /minimal dua sumber/);
    assert.equal(t.catatan.some((c) => c.id === 'p3'), false, 'naskah berstatus Menulis tidak disentuh');

    // Jalankan lagi: catatan sudah sama, jadi tidak ada tulis ulang.
    const sebelum = t.catatan.length;
    await jalan(t);
    assert.equal(t.catatan.length, sebelum, 'tidak menulis ulang catatan yang sama');
  } finally { await t.tutup(); }
});

test('mode --periksa: tidak menulis berkas, hanya catatan untuk Disunting dan Cek pembina', async () => {
  const data = { halaman: [halaman('a', 'Disunting', { sumber: 'Satu saja' }), halaman('b', 'Cek pembina'), halaman('c', 'Siap terbit'), halaman('d', 'Menulis')] };
  const t = await mulaiTiruan(data);
  try {
    const r = await jalan(t, ['--periksa']);
    assert.equal(r.kode, 0, r.stderr);
    assert.deepEqual(r.berkas, [], 'tidak ada berkas berita ditulis');
    assert.deepEqual(t.catatan.map((c) => c.id).sort(), ['a', 'b']);
    assert.match(t.catatan.find((c) => c.id === 'a').teks, /Belum siap terbit/);
    assert.match(t.catatan.find((c) => c.id === 'b').teks, /menunggu persetujuan pembina/);
  } finally { await t.tutup(); }
});

test('gagal menulis catatan tidak menggagalkan sinkronisasi, dan pemberitahuannya jelas', async () => {
  const t = await mulaiTiruan({ halaman: [halaman('p1', 'Siap terbit')], tolakTulis: true });
  try {
    const r = await jalan(t);
    assert.equal(r.kode, 0);
    assert.equal(r.berkas.length, 1);
    assert.match(r.stderr, /kolom "Catatan sistem" bertipe Teks/);
  } finally { await t.tutup(); }
});

test('--tanpa-tulis tidak menyentuh Notion selain membaca', async () => {
  const t = await mulaiTiruan({ halaman: [halaman('p1', 'Siap terbit')] });
  try {
    const r = await jalan(t, ['--tanpa-tulis']);
    assert.equal(r.kode, 0);
    assert.equal(t.catatan.length, 0);
  } finally { await t.tutup(); }
});

test('Notion tidak bisa dihubungi: skrip gagal agar build tidak menerbitkan situs tanpa berita Notion', async () => {
  const t = await mulaiTiruan({ halaman: [], mati: true });
  try {
    const r = await jalan(t);
    assert.notEqual(r.kode, 0);
    assert.match(r.stderr, /Notion 500/);
  } finally { await t.tutup(); }
});

test('tanpa token: keluar tenang dengan kode 0', async () => {
  const t = await mulaiTiruan({ halaman: [] });
  try {
    const r = await jalan(t, [], { NOTION_TOKEN: '' });
    assert.equal(r.kode, 0);
    assert.match(r.stdout, /dilewati/);
  } finally { await t.tutup(); }
});
