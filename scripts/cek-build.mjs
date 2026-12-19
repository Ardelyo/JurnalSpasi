#!/usr/bin/env node
/**
 * Pemeriksaan hasil build (folder dist). Jalankan setelah `npm run build`.
 * Menggagalkan bila: halaman tanpa title/description/canonical, gambar tanpa alt, tautan internal putus,
 * sisa penanda [ISI], atau JavaScript halaman beranda melebihi anggaran 50 KB (terkompresi gzip).
 */
import { readFile, readdir, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const dist = fileURLToPath(new URL('../dist', import.meta.url));
// Di sub-path (GitHub Pages) alamat di HTML diawali BASE_PATH, sedangkan berkasnya ada di akar dist.
const dasar = (process.env.BASE_PATH || '').replace(/\/$/, '');
const tanpaDasar = (u) => (dasar && u.startsWith(dasar + '/') ? u.slice(dasar.length) : u);
if (!existsSync(dist)) {
  console.error('cek-build: folder dist tidak ada. Jalankan `npm run build` dulu.');
  process.exit(1);
}
const ANGGARAN_JS = 50 * 1024;
const galat = [];
const catat = (h, m) => galat.push(`${h}: ${m}`);

async function* semua(dir) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) yield* semua(p);
    else yield p;
  }
}

const halaman = [];
for await (const f of semua(dist)) if (f.endsWith('.html')) halaman.push(f);

const ada = (url) => {
  const bersih = decodeURIComponent(tanpaDasar(url).split('#')[0].split('?')[0]);
  const p = join(dist, bersih);
  return existsSync(p) && (!bersih.endsWith('/') || existsSync(join(p, 'index.html'))) || existsSync(join(p, 'index.html'));
};

for (const f of halaman) {
  const rel = f.slice(dist.length);
  if (rel.startsWith('/pagefind/')) continue;
  const h = await readFile(f, 'utf8');
  const is404 = rel === '/404.html';
  const title = h.match(/<title>([^<]*)<\/title>/)?.[1]?.trim();
  if (!title) catat(rel, 'tidak punya <title>');
  if (!/<meta name="description" content="[^"]{20,}/.test(h)) catat(rel, 'description kosong atau terlalu pendek');
  if (!is404 && !/<link rel="canonical" href="https?:\/\//.test(h)) catat(rel, 'tidak punya canonical');
  if (!/<html lang="id"/.test(h)) catat(rel, 'atribut lang="id" hilang');
  if ((h.match(/<h1[\s>]/g) ?? []).length !== 1) catat(rel, 'harus tepat satu <h1>');
  for (const img of h.matchAll(/<img\b[^>]*>/g)) if (!/\balt(?=[\s=>])/.test(img[0])) catat(rel, `gambar tanpa alt: ${img[0].slice(0, 80)}`);
  if (/\[ISI[^\]]*\]/.test(h)) catat(rel, 'masih memuat penanda [ISI]');
  // Kompiler Astro menggandakan <a> yang diletakkan langsung di dalam <template>, dan salinannya membungkus bagian halaman sesudahnya.
  if (/<a\b[^>]*>\s*<(section|header|footer|main|nav)\b/.test(h)) catat(rel, '<a> membungkus <section>/<header>/<footer>: kemungkinan tautan di dalam <template> (gunakan set:html)');
  for (const a of h.matchAll(/<a\b[^>]*\bhref="(\/[^"#?][^"]*)"/g)) {
    const u = a[1];
    if (u.startsWith('//')) continue;
    if (!ada(u)) catat(rel, `tautan internal putus: ${u}`);
  }
}

// Anggaran JavaScript beranda: semua skrip yang dimuat langsung (script src + modulepreload), gzip.
const beranda = await readFile(join(dist, 'index.html'), 'utf8');
const js = new Set([...beranda.matchAll(/(?:<script[^>]+src|<link[^>]+rel="modulepreload"[^>]+href)="(\/[^"]+\.js)"/g)].map((m) => m[1]));
let total = 0;
for (const u of js) total += gzipSync(await readFile(join(dist, tanpaDasar(u)))).length;
console.log(`JS beranda: ${(total / 1024).toFixed(1)} KB gzip dari ${js.size} berkas (anggaran ${ANGGARAN_JS / 1024} KB).`);
if (total > ANGGARAN_JS) catat('/', `JavaScript beranda ${(total / 1024).toFixed(1)} KB melebihi anggaran 50 KB`);

for (const wajib of ['sitemap-index.xml', 'rss.xml', 'robots.txt', 'og/default.png', 'pagefind/pagefind.js', '404.html']) {
  if (!existsSync(join(dist, wajib))) catat(wajib, 'berkas wajib tidak ada di dist');
}
const og = join(dist, 'og/default.png');
if (existsSync(og) && (await stat(og)).size < 5000) catat('og/default.png', 'terlalu kecil, mungkin kosong');

console.log(`${halaman.length} halaman diperiksa.`);
if (galat.length) {
  console.error(`\ncek-build: ${galat.length} masalah\n- ${galat.join('\n- ')}`);
  process.exit(1);
}
console.log('cek-build: lolos.');
