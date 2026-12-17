#!/usr/bin/env node
/**
 * Tarik berita berstatus "Siap terbit" dari basis data Notion ke src/content/berita/*.md.
 *
 *   NOTION_TOKEN=... NOTION_DATABASE_ID=... npm run sync:notion
 *
 * Tanpa NOTION_TOKEN skrip keluar dengan tenang (kode 0), jadi build biasa tidak pernah rusak karenanya.
 * Aturan redaksi dicek di sini: halaman yang melanggar DILEWATI dan alasannya dicetak, tidak diterbitkan.
 * Skrip ini belum diuji terhadap Notion sungguhan; lihat docs/PANDUAN-SERAH-TERIMA.md bagian "Notion".
 */
import { mkdir, writeFile, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { blokKeMarkdown, halamanKeFrontmatter, buatBerkas } from './lib/notion-ke-markdown.mjs';

const akar = fileURLToPath(new URL('..', import.meta.url));
const token = process.env.NOTION_TOKEN;
const dbId = process.env.NOTION_DATABASE_ID;
const API = 'https://api.notion.com/v1';
const VERSI = '2022-06-28';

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
  const hasil = [];
  let kursor;
  do {
    const j = await notion(`/databases/${dbId}/query`, {
      method: 'POST',
      body: JSON.stringify({ page_size: 100, start_cursor: kursor, filter: { property: 'Status', select: { equals: 'Siap terbit' } } }),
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
  const dir = join(akar, 'src/assets/berita', slug);
  await mkdir(dir, { recursive: true });
  const nama = `foto${ext}`;
  await writeFile(join(dir, nama), Buffer.from(await res.arrayBuffer()));
  return `../../assets/berita/${slug}/${nama}`;
}

const halaman = await semuaHalaman();
console.log(`${halaman.length} berita berstatus "Siap terbit".`);
await mkdir(join(akar, 'src/content/berita'), { recursive: true });

let tulis = 0;
let lewati = 0;
for (const p of halaman) {
  const { slug, frontmatter, galat } = halamanKeFrontmatter(p);
  if (galat.length) {
    lewati += 1;
    console.warn(`\nDILEWATI "${frontmatter.judul || p.id}":\n  - ${galat.join('\n  - ')}`);
    continue;
  }
  try {
    const path = frontmatter.foto ? await unduhFoto(frontmatter.foto._unduh, slug) : undefined;
    const badan = blokKeMarkdown(await blok(p.id));
    await writeFile(join(akar, 'src/content/berita', `${slug}.md`), buatBerkas(frontmatter, badan, path));
    tulis += 1;
    console.log(`ok  ${slug}`);
  } catch (e) {
    lewati += 1;
    console.warn(`\nDILEWATI "${frontmatter.judul}": ${e.message}`);
  }
}
console.log(`\nSelesai: ${tulis} ditulis, ${lewati} dilewati.`);
// Berkas yang dulu ditarik tetapi kini tidak "Siap terbit" tidak dihapus otomatis: hapus manual bila berita ditarik.
if (existsSync(join(akar, 'src/content/berita')) && (await readdir(join(akar, 'src/content/berita'))).length === 0) process.exitCode = 1;
