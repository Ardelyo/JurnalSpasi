# Jurnal SPASI

Situs berita Jurnal SPASI, media jurnalistik siswa SMPN 20 Bandung. Gaya visual "Langit Ramai", suara "Kamu nanya, kami liput."

Astro (statis) · Notion untuk ruang redaksi · Supabase hanya untuk dua formulir · Pagefind untuk pencarian arsip · tanpa akun pembaca, tanpa komentar, tanpa cookie pelacak.

## Menjalankan

```bash
npm install
npm run dev          # http://localhost:4321
npm run build        # build + indeks pencarian ke dist/
npm run preview      # lihat hasil build
npm test             # uji unit (konversi Notion)
npm run cek          # periksa dist/: title, description, canonical, alt gambar, tautan putus, anggaran JS
npm run build:rilis  # gerbang rilis: cek-rilis -> build -> cek-build
```

Butuh Node 20 atau lebih baru. Salin `.env.example` ke `.env` untuk pengembangan lokal. Di produksi, isi variabel di pengaturan hosting, tidak pernah di kode.

## Isi situs

| Halaman | Berkas |
|---|---|
| Beranda | `src/pages/index.astro` |
| Berita, halaman berita, rubrik, arsip | `src/pages/berita/`, `src/pages/rubrik/`, `src/pages/arsip.astro` |
| Gabung (OPREC) dan Koreksi | `src/pages/gabung.astro`, `src/pages/koreksi.astro` |
| Tentang, Kebijakan, 404 | `src/pages/tentang.astro`, `kebijakan.astro`, `404.astro` |
| RSS, sitemap, robots, gambar OG | `rss.xml.ts`, `@astrojs/sitemap`, `robots.txt.ts`, `og/*.png.ts` |

Fakta yang bisa berubah (Instagram, surel, tenggat OPREC, masa simpan data, status kebijakan) ada di satu berkas: **`src/config.ts`**.

## Menulis berita

Berita adalah berkas Markdown di `src/content/berita/`. Aturan redaksi ditegakkan oleh build (`src/content.config.ts`); berita yang melanggar tidak akan terbit:

- judul maksimal 65 karakter
- minimal dua sumber
- foto wajib `alt` (min. 8 karakter), `kredit`, dan `izinFoto` (`tanpa-wajah` atau `izin-tertulis`)
- penulis memakai nama panggilan

Alur normalnya lewat Notion (`npm run sync:notion`); lihat [docs/PANDUAN-SERAH-TERIMA.md](docs/PANDUAN-SERAH-TERIMA.md).

## Terbitkan ke GitHub Pages

Workflow `.github/workflows/pages.yml` membangun dan menerbitkan situs setiap ada perubahan di `main`.

1. Di GitHub: **Settings > Pages > Build and deployment > Source: GitHub Actions** (sekali saja).
2. Gabungkan perubahan ke `main`, atau jalankan workflow dari tab **Actions**.
3. Situs terbit di `https://ardelyo.github.io/jurnalspasi/`.

Alamat itu diatur oleh `SITE_URL` dan `BASE_PATH` di workflow. Semua tautan internal lewat `src/lib/tautan.ts`, jadi
pindah ke domain sendiri cukup dengan mengganti `SITE_URL` dan mengosongkan `BASE_PATH`. GitHub Pages tidak membaca
`public/_headers`, jadi header keamanan (CSP) baru berlaku di Cloudflare Pages.

## Sebelum rilis

Situs ini sengaja gagal di `npm run build:rilis` selama masih ada tulisan contoh, foto contoh, kebijakan yang belum disetujui, surel kosong, atau formulir yang belum tersambung. Lihat daftarnya dengan:

```bash
node scripts/cek-rilis.mjs --lunak
```

## Keputusan teknis yang perlu diketahui

- **Gerak tanpa GSAP.** Intro beranda murni CSS (sekali per sesi), transisi halaman memakai `ClientRouter` plus sapuan kuning, footer memakai IntersectionObserver. Total JavaScript beranda sekitar 5 KB gzip, jauh di bawah anggaran 50 KB. Semua gerak mati bila pembaca memilih `prefers-reduced-motion`.
- **Embed menunggu klik.** YouTube (`youtube-nocookie`) dan Spotify baru dimuat setelah pembaca menekan tombol putar, jadi halaman tidak memuat pihak ketiga diam-diam.
- **Foto contoh.** Semua gambar sekarang berlisensi CC0 dan bertanda "contoh". Ganti dengan foto tim (tangan, benda, langit, punggung) sebelum rilis.
- **Pratinjau.** `public/_headers` memuat CSP dan aturan cache untuk Cloudflare Pages.
