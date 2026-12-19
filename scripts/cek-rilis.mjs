#!/usr/bin/env node
/**
 * Gerbang sebelum rilis: `npm run build:rilis` berhenti di sini bila masih ada sisa bahan contoh
 * atau keputusan yang belum diambil. Setiap temuan menyebut apa yang harus dilakukan.
 * Mode `--lunak` hanya mencetak temuan tanpa menggagalkan (untuk melihat daftar kerja).
 */
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const akar = fileURLToPath(new URL('..', import.meta.url));
const lunak = process.argv.includes('--lunak');
const temuan = [];
const gagal = (apa, solusi) => temuan.push({ apa, solusi });

async function* berkas(dir) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) yield* berkas(p);
    else yield p;
  }
}

// 1. Konfigurasi
const config = await readFile(join(akar, 'src/config.ts'), 'utf8');
const nilai = (kunci) => config.match(new RegExp(`${kunci}:\\s*([^,\\n]+),`))?.[1].trim();
if (nilai('fotoContoh') !== 'false') gagal('situs.fotoContoh masih true: foto contoh CC0 masih dipakai.', 'Pasang foto tim sendiri (tangan, benda, langit), lalu ubah ke false di src/config.ts.');
if (nilai('kebijakanDisetujui') !== 'true') gagal('situs.kebijakanDisetujui masih false: kebijakan belum disetujui kepala sekolah dan pembina.', 'Minta persetujuan tertulis, isi kebijakanBerlakuSejak, lalu ubah ke true.');
if (/kebijakanBerlakuSejak:\s*'',/.test(config)) gagal('kebijakanBerlakuSejak kosong.', 'Isi tanggal berlaku kebijakan di src/config.ts.');
if (/email:\s*'',/.test(config)) gagal('situs.email kosong: tidak ada alamat surel redaksi yang bukan milik pribadi siswa.', 'Buat surel organisasi (bukan akun pribadi siswa) dan isi di src/config.ts.');
if (/tenggat:\s*'',/.test(config) && /buka:\s*true/.test(config)) gagal('oprec.tenggat kosong padahal OPREC dibuka.', 'Isi tenggat pendaftaran atau ubah oprec.buka ke false.');

if (/export const demo = \{ aktif: true/.test(config)) gagal('demo.aktif masih true: formulir menyimpan di peramban dan /studio/ memakai akun contoh.', 'Ubah demo.aktif ke false di src/config.ts. Studio sungguhan butuh Supabase dan Notion.');

// 2. Lingkungan
const url = process.env.SITE_URL ?? '';
if (!url || /pages\.dev/.test(url)) gagal(`SITE_URL "${url || '(kosong)'}" belum domain final.`, 'Isi SITE_URL dengan domain resmi (milik organisasi, bukan akun pribadi siswa) di pengaturan hosting.');
if (!process.env.PUBLIC_SUPABASE_URL || !process.env.PUBLIC_SUPABASE_ANON_KEY) gagal('Formulir belum tersambung: PUBLIC_SUPABASE_URL atau PUBLIC_SUPABASE_ANON_KEY kosong.', 'Buat proyek Supabase, jalankan supabase/migrations/0001_formulir.sql, isi kedua variabel di hosting.');
if (/^(sb_secret_|eyJ.*service_role)/.test(process.env.PUBLIC_SUPABASE_ANON_KEY ?? '')) gagal('PUBLIC_SUPABASE_ANON_KEY tampak seperti kunci RAHASIA (service_role).', 'Segera cabut kunci itu di Supabase dan pakai kunci anon/publishable.');

// 3. Isi
for await (const f of berkas(join(akar, 'src'))) {
  if (!/\.(md|astro|ts|css)$/.test(f)) continue;
  const teks = await readFile(f, 'utf8');
  const rel = f.slice(akar.length);
  if (/\[ISI[^\]]*\]/.test(teks)) gagal(`${rel} memuat penanda [ISI].`, 'Ganti dengan fakta sebenarnya atau hapus kalimatnya.');
  if (f.includes('/content/berita/') && /^contoh:\s*true/m.test(teks)) gagal(`${rel} masih berstatus contoh: true.`, 'Hapus berkas contoh dan terbitkan berita sungguhan.');
}

if (temuan.length === 0) {
  console.log('cek-rilis: semua aman. Siap build rilis.');
} else {
  console.error(`\ncek-rilis: ${temuan.length} hal belum siap rilis\n`);
  temuan.forEach((t, i) => console.error(`${i + 1}. ${t.apa}\n   Lakukan: ${t.solusi}\n`));
  if (!lunak) process.exit(1);
}
