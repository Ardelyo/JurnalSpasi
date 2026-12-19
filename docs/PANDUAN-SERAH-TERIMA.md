# Panduan serah terima Jurnal SPASI

Untuk pengurus berikutnya. Tujuan: situs tetap jalan walau angkatan berganti, dan tidak bergantung pada satu orang atau satu akun pribadi.

## 1. Siapa memegang apa

| Hal | Pemegang | Catatan |
|---|---|---|
| Repositori kode | Akun **organisasi** (bukan akun pribadi siswa) | Minimal dua pemilik: pembina dan pemimpin redaksi |
| Hosting (Cloudflare Pages) | Akun organisasi | Dua orang punya akses pemulihan |
| Domain | Dibeli atas nama sekolah atau organisasi | Jangan atas nama siswa |
| Notion | Ruang kerja redaksi | Admin: pembina dan pemimpin redaksi |
| Supabase | Akun organisasi | Hanya dua orang yang boleh membaca data pendaftar |
| Surel redaksi | Alamat organisasi | Bukan surel pribadi |

Kunci tidak pernah ditulis di kode. Semuanya di pengaturan hosting (variabel lingkungan) dan dicatat di pengelola kata sandi milik dua pemegang.

## 2. Variabel lingkungan

| Nama | Fungsi | Rahasia? |
|---|---|---|
| `SITE_URL` | Domain final (tautan kanonik, RSS, sitemap, gambar OG) | Tidak |
| `PUBLIC_SUPABASE_URL` | Alamat proyek Supabase | Tidak |
| `PUBLIC_SUPABASE_ANON_KEY` | Kunci **anon/publishable**. Hanya bisa mengirim, tidak bisa membaca | Tidak (tampil di peramban; aman karena aturan akses di basis data) |
| `PUBLIC_CF_BEACON_TOKEN` | Cloudflare Web Analytics tanpa cookie (boleh kosong) | Tidak |
| `NOTION_TOKEN`, `NOTION_DATABASE_ID` | Hanya untuk `sync:notion` | **Ya.** Jangan diberi awalan `PUBLIC_` |

Kunci `service_role` Supabase **tidak boleh** dipakai di situs ini. Jika pernah tertempel di kode atau chat, anggap bocor dan cabut.

## 3. Menyiapkan formulir (Supabase), sekali saja

1. Buat proyek Supabase atas nama organisasi.
2. Buka SQL Editor, tempel isi `supabase/migrations/0001_formulir.sql`, jalankan. Lalu tempel dan jalankan `supabase/migrations/0002_pertanyaan_dan_kontak.sql` (tabel pertanyaan, kolom kontak OPREC, fungsi penghapusan yang diperbarui). Keduanya aman dijalankan ulang.
3. Salin URL proyek dan kunci anon/publishable ke variabel lingkungan di hosting.
4. Uji: kirim satu pendaftaran percobaan, lalu cek di Table Editor bahwa barisnya masuk. Dari peramban, membaca tabel harus **ditolak**.
5. Migrasi sudah menyertakan: kolom dibatasi panjangnya, izin orang tua wajib, batas kiriman per alamat per hari (OPREC 3, koreksi 5; alamat IP tidak disimpan, hanya sidik harian), dan fungsi `hapus_data_lama()`.

Kedua migrasi sudah diuji pada Postgres lokal lewat `supabase/uji-migrasi.sh` (23 pemeriksaan: peran `anon` hanya bisa menambah, batasan isi, batas kiriman, penghapusan data, aman dijalankan ulang), tetapi **belum dijalankan di proyek Supabase sungguhan**. Setelah menjalankannya, uji dari peramban: kirim satu pertanyaan dan satu pendaftaran percobaan, dan pastikan membaca tabel dari peramban ditolak.

**Perhatian proyek gratis:** Supabase menjeda proyek gratis yang tidak aktif selama 1 minggu. Formulir akan gagal diam-diam saat OPREC sepi lalu ramai. Pantau proyeknya atau pertimbangkan paket berbayar.

### Masa simpan data

Semua angka di bawah harus sama di tiga tempat: `src/config.ts`, fungsi SQL `hapus_data_lama`, dan halaman Kebijakan.

- **Pendaftar OPREC:** dihapus 30 hari setelah dinyatakan `diterima` atau `tidak_lanjut` (`oprec.hapusSetelahHari`). **Kontak** yang diisi pendaftar dikosongkan begitu statusnya salah satu dari itu.
- **Koreksi:** kontak balik dikosongkan saat statusnya `selesai` atau `ditolak`.
- **Pertanyaan pembaca:** dihapus begitu statusnya `diliput` atau `tidak_diliput`, dan paling lama 90 hari setelah dikirim (`tanya.simpanHari`). Formulirnya tidak menanyakan nama atau kelas.

Setelah seleksi atau tiap bulan: ubah status baris yang sudah selesai, lalu jalankan `select public.hapus_data_lama();`. Fungsi itu tidak berjalan sendiri kecuali dijadwalkan (pg_cron).

## 4. Alur terbit berita

1. Reporter menulis di basis data Notion "Berita". Status: Ide, Menulis, Disunting, Cek pembina, **Siap terbit**.
2. Kolom wajib: Judul (maks. 65), Slug, Rubrik, Penulis (nama panggilan), Tanggal, Ringkasan, Sumber (minimal dua, satu per baris: `Nama | Jabatan`). Bila ada foto: Foto, Alt, Kredit, Izin foto. Opsional: Koreksi (`2026-11-22 | catatan`) dan Embed (URL YouTube, Spotify, atau Instagram).
3. Pembina memeriksa risiko dan memberi persetujuan akhir, lalu status diubah ke **Siap terbit**.
4. **Terbitkan tanpa terminal:** di GitHub, tab **Actions** > **Terbitkan situs** > **Run workflow** > pilih `main` > **Run workflow**. Langkah itu menarik naskah "Siap terbit" dari Notion, membangun, dan menerbitkan situs (sekitar 3 menit). Naskah yang melanggar aturan **dilewati**; alasannya tertulis di kolom **Catatan sistem** di Notion dan di ringkasan run.
5. Setelah terbit, cek halamannya di ponsel.

**Periksa sebelum menerbitkan.** Workflow **Periksa naskah** (otomatis tiap hari, atau jalankan manual) memeriksa naskah berstatus *Disunting* dan *Cek pembina* dan menulis hasilnya ke **Catatan sistem**, jadi penulis tahu apa yang kurang sebelum minta persetujuan. Ia tidak menerbitkan apa pun.

**Menurunkan berita.** Berita dari Notion hanya ada di situs selama statusnya *Siap terbit*. Ubah status ke *Cek pembina* atau *Disunting* lalu jalankan **Terbitkan situs** lagi.

**Pengaturan satu kali (Notion dan GitHub):**
- Basis data Notion perlu dua kolom Teks tambahan: **Catatan sistem** (diisi otomatis, jangan diisi manual) dan **Pertanyaan** (opsional, 4-34 karakter; tampil di stiker "Kamu nanya").
- Integrasi Notion perlu izin *Read content* dan *Update content*, dan basis datanya dibagikan ke integrasi itu.
- Di GitHub: Settings > Secrets and variables > Actions > tambahkan `NOTION_TOKEN` dan `NOTION_DATABASE_ID`. Tanpa keduanya situs dibangun dari berkas di repo saja.
- Jika Notion tidak bisa dihubungi, Terbitkan situs **gagal** (sengaja), supaya situs lama tetap tayang dan bukan situs tanpa berita.

> **Catatan jujur:** `scripts/sync-notion.mjs` belum diuji terhadap Notion sungguhan. Konversi blok ke Markdown, pengecekan aturan, dan seluruh alur (filter status, tulis berkas, tulis balik catatan, gagal saat Notion mati) sudah diuji terhadap peladen Notion **tiruan** (`npm test`). Coba dengan satu berita percobaan dulu. Blok Notion selain paragraf, judul, daftar, kutipan, kode, dan garis pemisah dilewati; gambar di dalam isi tidak didukung (gunakan kolom Foto agar alt dan izin selalu terisi).

Alternatif tanpa Notion: tulis berkas Markdown langsung di `src/content/berita/`. Lihat contoh di folder itu, dan hapus berkas berawalan `contoh-` sebelum rilis.

## 5. Koreksi dan permintaan hapus

| Permintaan | Ditangani | Tenggat |
|---|---|---|
| Koreksi fakta | Editor, lalu pembina | 3 hari sekolah |
| Hapus foto atau nama | Pembina | 1 hari sekolah |
| Hak jawab narasumber | Pemimpin redaksi dan pembina | 3 hari sekolah |

- Koreksi fakta: tambahkan entri di `koreksi:` pada berita (tanggal + catatan). **Jangan menghapus isi lama diam-diam.**
- Hapus foto atau nama: lakukan dulu, tanya alasan belakangan. Setelah deploy, minta orang tua memeriksa. Foto yang sudah dicabut juga dihapus dari `src/assets/`.
- Cek formulir koreksi di Table Editor Supabase minimal setiap hari sekolah.

## 6. Cadangan

- Kode: ada di repositori; cadangkan juga dengan `git clone --mirror` ke akun organisasi kedua.
- Notion: ekspor ruang kerja (Settings > Export) tiap akhir semester.
- Supabase: ekspor tabel ke CSV setelah seleksi, simpan di tempat tertutup sampai masa simpan habis, lalu hapus.

## 7. Jika data bocor

Salin dan isi, lalu simpan tempat semua pengurus bisa menemukannya.

1. **Batasi**: cabut kunci Supabase yang terlibat (Settings > API), ganti kata sandi akun terkait, jeda formulir (`oprec.buka: false` lalu deploy).
2. **Catat**: kapan diketahui, data apa (OPREC atau koreksi), berapa orang, bagaimana bisa terjadi.
3. **Beri tahu**: pembina dan kepala sekolah **hari itu juga**; orang tua atau wali dari pendaftar yang datanya terdampak sesegera mungkin, dengan bahasa biasa: apa yang terjadi, data apa, apa yang sudah dilakukan, kontak untuk bertanya.
4. **Perbaiki**: tutup celahnya, uji ulang, dokumentasikan di sini.
5. **Tinjau**: apa yang diubah agar tidak terulang.

(Kewajiban hukum pemberitahuan mengikuti UU Pelindungan Data Pribadi dan kebijakan sekolah; minta pihak sekolah memeriksa.)

## 8. Daftar periksa sebelum rilis

Jalankan `node scripts/cek-rilis.mjs --lunak` untuk daftar otomatis, lalu pastikan juga hal-hal yang tidak bisa dicek mesin:

- [ ] Sekolah mengizinkan situs ini terbit dan menunjuk pembina.
- [ ] Formulir izin orang tua (foto, nama panggilan) sudah ada dan dipakai, dan menyebut kontak opsional di formulir OPREC.
- [ ] Pembina tahu cara membaca tiga tabel (oprec, koreksi, pertanyaan) dan menjalankan `hapus_data_lama()`.
- [ ] Kebijakan sudah ditinjau pihak sekolah (privasi anak, perlindungan data) lalu `kebijakanDisetujui: true`.
- [ ] Domain milik organisasi; `SITE_URL` diisi.
- [ ] Supabase tersambung dan diuji (kirim percobaan, baca dari peramban ditolak).
- [ ] Semua berita `contoh` dihapus; foto contoh diganti foto tim; email diisi; tenggat OPREC diisi.
- [ ] Dua orang memegang akses ke repositori, hosting, domain, Notion, Supabase.
- [ ] `npm run build:rilis` lolos tanpa temuan.
- [ ] Buka di ponsel sungguhan: beranda, satu berita, formulir OPREC terkirim, formulir koreksi terkirim.
- [ ] Lighthouse mobile 90+ di beranda dan satu halaman berita.
