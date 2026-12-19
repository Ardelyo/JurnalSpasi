# Mode demo: alur dari pendaftaran sampai terbit

Untuk memperagakan seluruh alur redaksi tanpa Supabase dan Notion. Semua data tersimpan di `localStorage`
peramban yang sama, jadi **bukan keamanan sungguhan** dan tidak terlihat oleh orang lain.

## Cara mencoba (5 menit)

1. Buka `/gabung/`, isi formulir OPREC (pakai nama dan kontak karangan), kirim.
2. Buka `/studio/` (tautan "Studio (demo)" ada di footer). Masuk cepat sebagai **Pembina**.
3. Tab **Pendaftar**: pilih "Terima dan buat akun". Catat nama dan kode masuk yang muncul. Kontak pendaftar otomatis dikosongkan.
4. Klik **Keluar**, lalu masuk dengan nama dan kode itu (atau pakai akun contoh Budi atau Sari).
5. **Tulis naskah baru**: isi judul, rubrik, ringkasan, dua sumber, dan isi minimal 60 kata. Daftar periksa di kanan menunjukkan apa yang kurang. Foto boleh dipasang (dikecilkan otomatis).
6. **Kirim ke editor**. Masuk sebagai **Pemred**: tab "Perlu ditinjau", buka naskahnya, lalu "Kembalikan" (wajib catatan) atau "Teruskan ke pembina".
7. Masuk sebagai **Pembina**: "Terbitkan". Berita muncul di beranda, di `/berita/`, dan di `/baca/?id=<slug>`.
8. Pembina juga bisa menambah catatan koreksi bertanggal, atau menurunkan berita.

Formulir Tanya dan Koreksi di situs publik juga masuk ke tab **Pertanyaan** dan **Koreksi** di Studio.

## Akun contoh

| Nama | Kode | Peran | Boleh |
|---|---|---|---|
| Pembina | `pembina` | Pembina | Terima pendaftar, terbitkan, turunkan, catatan koreksi, lihat akun |
| Pemred | `editor` | Editor | Sunting, kembalikan, teruskan ke pembina, ubah status koreksi dan pertanyaan |
| Budi | `budi` | Anggota (Reporter) | Menulis dan mengirim naskahnya sendiri |
| Sari | `sari` | Anggota (Desain) | Sama |

Tahap naskah: **Menulis → Disunting editor → Cek pembina → Terbit**. Hanya pembina yang bisa menerbitkan,
dan naskah wajib melewati editor dulu. Aturan isi sama dengan skema berita dan pemeriksaan Notion (`src/lib/aturan.ts`).

## Yang asli dan yang pura-pura

| Asli (logika yang sama dipakai nanti) | Pura-pura (diganti saat produksi) |
|---|---|
| Aturan redaksi (judul, ringkasan, dua sumber, 60 kata, izin foto) | Penyimpanan: `localStorage`, bukan Supabase dan Notion |
| Alur tahap dan siapa boleh apa (`src/scripts/demo/store.ts`, diuji `tests/demo.test.mjs`) | Login: nama dan kode di peramban, tanpa kata sandi sungguhan |
| Batas isi formulir sama dengan `supabase/migrations` | Terbit: tampil lewat `/baca/`, bukan berkas Markdown yang dibangun |
| Kontak pendaftar dikosongkan setelah diputuskan | Kode akun terlihat pembina di tab Akun |

## Mematikan demo

Ubah `demo.aktif` ke `false` di `src/config.ts`. Formulir kembali memakai Supabase, tautan Studio hilang dari footer,
dan strip "Baru dari Studio" tidak tampil. `npm run build:rilis` menolak rilis selama demo masih aktif.
Studio sungguhan (login dengan Supabase Auth, terbit lewat Notion) adalah Fase 3 di `RENCANA-UIUX.md`.

## Pengujian

`npm test` memuat 11 tes untuk aturan, penyaji Markdown, dan alur store. Alur penuh di peramban
(daftar, terima, tulis, kembalikan, kirim ulang, terbitkan, tampil di situs, koreksi, turunkan) diperiksa dengan Playwright.
