#!/usr/bin/env node
/**
 * Tarik berita dari basis data Notion.
 *
 *   NOTION_TOKEN=... NOTION_DATABASE_ID=... npm run sync:notion              # tarik "Siap terbit" ke src/content/berita
 *   NOTION_TOKEN=... NOTION_DATABASE_ID=... node scripts/sync-notion.mjs --periksa   # hanya periksa naskah, tidak menulis berkas
 *
 * Opsi:
 *   --periksa            Periksa naskah berstatus Disunting dan Cek pembina; tidak menulis berkas berita.
 *   --status="A,B"       Ganti daftar status yang diperiksa pada mode --periksa.
 *   --tanpa-tulis        Jangan menulis "Catatan sistem" kembali ke Notion (juga: NOTION_TULIS_BALIK=0).
 *
 * Tanpa NOTION_TOKEN skrip keluar dengan tenang (kode 0), jadi build biasa tidak pernah rusak karenanya.
 * Aturan redaksi dicek di sini: halaman yang melanggar DILEWATI dan alasannya ditulis ke kolom "Catatan sistem"
 * di Notion (bila kolomnya ada), dicetak, dan dimasukkan ke ringkasan workflow GitHub Actions.
 * Jika Notion tidak bisa dihubungi, skrip GAGAL (kode 1): lebih baik build berhenti daripada menerbitkan situs
 * tanpa berita dari Notion.
 *
 * Variabel khusus uji: NOTION_API_URL, BERITA_DIR, ASET_DIR (lihat tests/sync-notion.test.mjs).
 * Skrip ini sudah diuji terhadap peladen Notion tiruan, belum terhadap Notion sungguhan.
 */
import { mkdir, writeFile, readdir, appendFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { blokKeMarkdown, halamanKeFrontmatter, buatBerkas } from './lib/notion-ke-markdown.mjs';
import { buatCatatan, propertiCatatan, catatanSaatIni, ringkasanMarkdown, KOLOM_CATATAN } from './lib/catatan.mjs';

const akar = fileURLToPath(new URL('..', import.meta.url));
const token = process.env.NOTION_TOKEN;
const dbId = process.env.NOTION_DATABASE_ID;
const API = process.env.NOTION_API_URL || 'https://api.notion.com/v1';
const VERSI = '2022-06-28';
const DIR_BERITA = process.env.BERITA_DIR || join(akar, 'src/content/berita');
const DIR_ASET = process.env.ASET_DIR || join(akar, 'src/assets/berita');

const args = process.argv.slice(2);
const periksa = args.includes('--periksa');
const tulisBalik = !args.includes('--tanpa-tulis') && process.env.NOTION_TULIS_BALIK !== '0';
const statusArg = args.find((a) => a.startsWith('--status='))?.slice('--status='.length);
const statusDicari = periksa ? (statusArg ? statusArg.split(',').map((s) => s.trim()).filter(Boolean) : ['Disunting', 'Cek pembina']) : ['Siap terbit'];
const mode = periksa ? 'periksa' : 'terbit';

if (!token || !dbId) {
  console.log('sync:notion dilewati: NOTION_TOKEN atau NOTION_DATABASE_ID belum diisi. Berita dibaca dari src/content/berita apa adanya.');
  process.exit(0);
}

async function notion(path, opsi = {}, coba = 0) {
  const res = await fetch(API + path, {
    ...opsi,
    headers: { Authorization: `Bearer ${token}`, 'Notion-Version': VERSI, 'Content-Type': 'application/json' },
  });
  if (res.status === 429 && coba < 5) {
    await new Promise((r) => setTimeout(r, (Number(res.headers.get('retry-after')) || 1) * 1000));
    return notion(path, opsi, coba + 1);
  }
  if (!res.ok) throw new Error(`Notion ${res.status} di ${path}: ${(await res.text()).slice(0, 200)}`);
  return res.json();
}

async function semuaHalaman() {
  const saring = (nama) => ({ property: 'Status', select: { equals: nama } });
  const filter = statusDicari.length === 1 ? saring(statusDicari[0]) : { or: statusDicari.map(saring) };
  const hasil = [];
  let kursor;
  do {
    const j = await notion(`/databases/${dbId}/query`, {
      method: 'POST',
      body: JSON.stringify({ page_size: 100, start_cursor: kursor, filter }),
    });
    hasil.push(...j.results);
    kursor = j.has_more ? j.next_cursor : undefined;
  } while (kursor);
  return hasil;
}

async function blok(id) {
  const hasil = [];
  let kursor;
  do {
    const j = await notion(`/blocks/${id}/children?page_size=100${kursor ? `&start_cursor=${kursor}` : ''}`);
    for (const b of j.results) {
      if (b.has_children && ['bulleted_list_item', 'numbered_list_item'].includes(b.type)) b.children = await blok(b.id);
      hasil.push(b);
    }
    kursor = j.has_more ? j.next_cursor : undefined;
  } while (kursor);
  return hasil;
}

async function unduhFoto(url, slug) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Foto gagal diunduh (${res.status})`);
  const tipe = res.headers.get('content-type') ?? '';
  const ext = tipe.includes('png') ? '.png' : tipe.includes('webp') ? '.webp' : extname(new URL(url).pathname) || '.jpg';
  const dir = join(DIR_ASET, slug);
  await mkdir(dir, { recursive: true });
  const nama = `foto${ext}`;
  await writeFile(join(dir, nama), Buffer.from(await res.arrayBuffer()));
  return `../../assets/berita/${slug}/${nama}`;
}

let peringatanTulis = false;
/** Tulis catatan ke Notion hanya jika berbeda dari yang sudah ada. Kegagalan menulis tidak pernah menggagalkan sinkronisasi. */
async function catat(page, teksCatatan) {
  if (!tulisBalik) return;
  if (catatanSaatIni(page) === teksCatatan) return;
  try {
    await notion(`/pages/${page.id}`, { method: 'PATCH', body: JSON.stringify({ properties: propertiCatatan(teksCatatan) }) });
  } catch (e) {
    if (!peringatanTulis) {
      peringatanTulis = true;
      console.warn(
        `\nCatatan tidak bisa ditulis ke Notion (${e.message.slice(0, 120)}).\n` +
          `Periksa: (1) ada kolom "${KOLOM_CATATAN}" bertipe Teks, (2) integrasi punya izin "Update content". Sinkronisasi tetap dilanjutkan.`,
      );
    }
  }
}

const halaman = await semuaHalaman();
console.log(`${halaman.length} naskah berstatus ${statusDicari.map((s) => `"${s}"`).join(' atau ')}.`);
if (!periksa) await mkdir(DIR_BERITA, { recursive: true });

const hasil = [];
let tulis = 0;
let lewati = 0;
for (const p of halaman) {
  const { slug, frontmatter, galat } = halamanKeFrontmatter(p);
  const status = p.properties?.Status?.select?.name ?? '';
  const judul = frontmatter.judul || '';

  if (galat.length) {
    lewati += 1;
    hasil.push({ judul, galat });
    console.warn(`\n${periksa ? 'BELUM SIAP' : 'DILEWATI'} "${judul || p.id}":\n  - ${galat.join('\n  - ')}`);
    await catat(p, buatCatatan({ galat, mode, status }));
    continue;
  }
  if (periksa) {
    hasil.push({ judul, galat: [] });
    console.log(`ok  ${slug}`);
    await catat(p, buatCatatan({ galat: [], mode, status }));
    continue;
  }
  try {
    const path = frontmatter.foto ? await unduhFoto(frontmatter.foto._unduh, slug) : undefined;
    const badan = blokKeMarkdown(await blok(p.id));
    await writeFile(join(DIR_BERITA, `${slug}.md`), buatBerkas(frontmatter, badan, path));
    tulis += 1;
    hasil.push({ judul, galat: [] });
    console.log(`ok  ${slug}`);
    await catat(p, buatCatatan({ galat: [], mode, status }));
  } catch (e) {
    lewati += 1;
    hasil.push({ judul, galat: [e.message] });
    console.warn(`\nDILEWATI "${judul}": ${e.message}`);
    await catat(p, buatCatatan({ galat: [e.message], mode, status }));
  }
}

console.log(periksa ? `\nSelesai: ${hasil.length - lewati} lolos, ${lewati} perlu perbaikan.` : `\nSelesai: ${tulis} ditulis, ${lewati} dilewati.`);
if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, '\n' + ringkasanMarkdown(hasil, mode));

// Berkas yang dulu ditarik tetapi kini tidak "Siap terbit" tidak dihapus otomatis: hapus manual bila berita ditarik.
// (Di GitHub Actions folder berita selalu segar dari repo, jadi menarik status di Notion sudah cukup untuk menurunkan berita.)
if (!periksa && existsSync(DIR_BERITA) && (await readdir(DIR_BERITA)).length === 0) process.exitCode = 1;
