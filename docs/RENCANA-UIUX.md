# Rencana UI/UX Jurnal SPASI

Dokumen kerja untuk redaksi, pembina, dan pengembang. Isinya dibagi tegas: **ADA** (sudah dibangun dan diuji), **USULAN** (belum dibangun), dan **KEPUTUSAN** (menunggu jawaban pembina atau pemimpin redaksi). Tidak ada bagian yang menyamarkan usulan sebagai kenyataan.

---

## Status pembangunan (diperbarui 19 Desember 2026)

| Fase | Status | Catatan |
|---|---|---|
| 0. Rilis dasar | Belum | Menunggu keputusan sekolah, akun organisasi, konten asli. Lighthouse sudah dijalankan: beranda, Tanya, dan Gabung 100/100/100/100 (mobile, lokal); halaman berita contoh 100/100/100/69 karena sengaja `noindex`. |
| 1. Dapur redaksi | Selesai, diuji dengan Notion tiruan | Tombol Terbitkan, Catatan sistem, Periksa naskah. Pratinjau ditunda (5.5). |
| 2. Pintu pembaca | Selesai, **kecuali pemberitahuan surel** | `/tanya/`, kontak OPREC, langkah setelah mendaftar, pesan sukses per jenis di Koreksi, migrasi `0002`, Kebijakan diperbarui. Pemberitahuan surel butuh surel organisasi dan penyedia surel (keputusan 3); belum dibangun. |
| 3. Panel pembina | Peragaan saja (mode demo) | `/studio/` berjalan penuh di `localStorage`: masuk per peran, pendaftar, editor tulis, tinjauan, terbit, koreksi. Lihat `DEMO-STUDIO.md`. Versi sungguhan (Supabase Auth, terbit lewat Notion) belum dibangun dan menunggu keputusan 1. |
| 4. Perapian | Belum | Setelah ada pembaca nyata. |

Yang dipakai bawaan karena belum dijawab: pertanyaan dihapus saat diliput atau 90 hari; kontak OPREC opsional; langkah "Rapat pertama" di layar sukses OPREC memakai kata-kata umum yang perlu dicek pembina.

## 1. Tujuan dan prinsip

**Satu kalimat:** situs tempat siswa SMPN 20 Bandung membaca liputan temannya, bertanya, melapor kalau ada yang salah, dan bergabung, tanpa perlu akun.

**Janji merek:** "Kamu nanya, kami liput." Setiap keputusan desain diuji dengan pertanyaan: apakah ini memudahkan siswa bertanya, atau memudahkan redaksi menjawab?

| Prinsip | Artinya dalam rancangan |
|---|---|
| Ramai tapi terbaca | Warna dan stiker boleh ramai, teks isi tetap di atas putih atau navy dengan kontras tinggi. |
| Anak SMP sebagai pembaca utama | Kalimat pendek, tombol besar (min. 52 px), semua bisa dijangkau satu jempol di HP. |
| Jujur | Koreksi terlihat, bukan disembunyikan. Foto contoh dan data contoh diberi label. |
| Privasi anak | Hanya nama panggilan. Data pendaftar sedikit, dihapus setelah seleksi. Tanpa cookie pelacak. |
| Dikelola gantian | Setiap alur bisa dijalankan pengurus baru tanpa pengembang (tujuan; lihat bagian 7). |
| Ringan | JavaScript beranda di bawah 50 KB (sekarang 4,5 KB). Gerak mati saat `prefers-reduced-motion`. |

**Bukan tujuan versi ini:** akun pembaca, komentar, notifikasi push, toko, iklan.

---

## 2. Pengguna dan peran

Situs tidak punya login untuk pembaca. Peran redaksi bekerja di Notion; sisanya lewat dua formulir.

| Peran | Siapa | Tugas utama | Alat | Ukuran berhasil |
|---|---|---|---|---|
| **Pembaca** | Siswa, orang tua, guru, alumni | Membaca, mencari, membagikan, bertanya | Situs | Menemukan berita yang dicari dalam 3 ketukan |
| **Calon anggota** | Siswa SMP 20 | Memilih meja, mendaftar, tahu hasilnya | Situs, Instagram | Selesai mendaftar < 2 menit, tahu langkah berikutnya |
| **Anggota** | Reporter, foto/video, desain, podcast, mading | Menulis dan mengirim bahan | Notion | Berita terkirim tanpa ditolak karena aturan |
| **Editor / pemimpin redaksi** | 2-3 siswa | Menyunting, menyetujui, menerbitkan | Notion, tombol Terbitkan | Berita terbit < 10 menit setelah disetujui |
| **Pembina** | Guru | Persetujuan akhir, menangani koreksi dan hapus | Notion, panel permintaan | Permintaan hapus ditangani < 1 hari sekolah |
| **Admin teknis** | Siswa/guru yang paham teknis | Hosting, domain, kunci, cadangan | GitHub, hosting, Supabase | Pengganti bisa mengambil alih hanya dari panduan |
| **Narasumber / orang tua** | Orang di luar redaksi | Memberi koreksi, hak jawab, minta hapus | Formulir Koreksi | Mendapat kepastian bahwa permintaannya diterima |

---

## 3. Arsitektur informasi

### 3.1 Peta situs

**ADA:**

```
/                    Beranda
/berita/             Semua berita (+ /berita/{slug}/)
/rubrik/             Enam rubrik (+ /rubrik/{id}/)
/arsip/              Cari dan saring (Pagefind)
/tentang/            Profil redaksi, nilai, rubrik
/gabung/             OPREC: lima meja + formulir
/koreksi/            Koreksi, hapus, hak jawab
/kebijakan/          Privasi dan aturan redaksi
/rss.xml  /sitemap   Mesin
```

**USULAN (tambahan):**

```
/tanya/              Kirim pertanyaan ("Kamu nanya, kami liput")        Fase 2
/gabung/ (diperluas) Langkah setelah mendaftar, kontak opsional          Fase 2
/admin/              Panel permintaan untuk pembina (login)              Fase 3
/pratinjau/{slug}/   Pratinjau berita sebelum terbit (tidak diindeks)    Fase 1
```

### 3.2 Navigasi

- **ADA:** Header: Berita, Rubrik, Arsip, Tentang, tombol **Gabung SPASI**. Di HP: panel menu dari bawah. Footer: Instagram, Koreksi dan hapus, Kebijakan, Tentang, Arsip, RSS.
- **USULAN:** tambah **Tanya** sebagai tautan kedua di header (di sebelah Gabung), karena ini pintu utama janji merek. "Koreksi dan hapus" tetap di footer dan di setiap halaman berita ("Ada yang salah?").
- Tidak ada tautan `/admin/` di header atau footer. Pembina membukanya lewat alamat langsung.

### 3.3 Jalur ke formulir (agar tidak ada jalan buntu)

| Dari | Ke | Cara |
|---|---|---|
| Beranda, bagian "Pertanyaanmu bisa jadi berita" | `/tanya/` | Tombol utama (sekarang: DM Instagram) |
| Halaman berita | `/koreksi/?berita={slug}` | Tautan "Ada yang salah?" (sudah mengisi kolom berita) |
| Rubrik Karya kosong | `/gabung/` | Kartu "Boleh kirim?" |
| 404 | Beranda, Arsip, Tanya | Tiga tombol |

---

## 4. Alur pengguna

Lambang: ✔ sudah jalan, ✚ usulan, ⚠ celah yang ditemukan di kode sekarang.

### 4.1 Pembaca

```
Instagram / WhatsApp / pencarian
        │ (gambar pratinjau OG)
        ▼
   Halaman berita ──► Baca ──► Baca juga (3 kartu) ──► Rubrik / Arsip
        │                  │
        │                  └─► Bagikan (✔)
        └─► "Ada yang salah?" ──► /koreksi/ (✔)
Beranda ──► "Pertanyaanmu bisa jadi berita" ──► ⚠ DM Instagram ──► ✚ /tanya/
```

- ✔ Cari di Arsip memuat indeks hanya saat mengetik; filter rubrik tersimpan di URL.
- ✔ Berita yang dikoreksi menampilkan catatan koreksi bertanggal di halaman.
- ⚠ Pertanyaan pembaca keluar dari situs dan tidak tercatat di mana pun.
- ✚ Pembaca yang pernah bertanya bisa melihat "Sudah dijawab" di berita hasil pertanyaannya (stiker "Kamu nanya: …" sudah ada di kartu berita).

### 4.2 Calon anggota (OPREC)

```
Gabung ──► Baca 5 meja ──► Isi formulir ──► Kirim
                                              │
                              ✔ Pesan sukses  │
                              ⚠ "Pengumuman di Instagram"
                                              ▼
                              ✚ Layar sukses: apa langkah berikutnya, kapan,
                                dan cara menghubungi redaksi
```

Celah yang ditemukan:
- ⚠ Formulir tidak menyimpan kontak. Redaksi hanya tahu nama panggilan dan kelas.
- ⚠ Tidak ada status. Pendaftar tidak tahu diterima atau tidak.
- ⚠ Tidak ada langkah setelah diterima (akses Notion, rapat pertama).

Usulan: kolom kontak opsional (nomor atau Instagram, dengan penjelasan "hanya untuk memberi kabar seleksi"), layar sukses berisi tiga langkah (seleksi, kabar lewat kontak atau Instagram, rapat pertama), dan satu kalimat jujur kalau tidak mengisi kontak: "Kami akan mencari lewat kelasmu."

### 4.3 Anggota dan editor (dapur redaksi)

```
Ide ─► Menulis ─► Disunting ─► Cek pembina ─► Siap terbit
 (Notion, semua anggota)        (editor)       (pembina)
                                                   │
                       ✔ aturan dicek mesin        ▼
                       ⚠ penolakan hanya di     [Terbitkan]  ✚ satu tombol
                         terminal                    │
                                                     ▼
                                               Situs terbit
```

- ✔ Aturan yang ditegakkan: judul ≤ 65 karakter, ≥ 2 sumber, foto wajib alt dan izin.
- ⚠ Berita yang melanggar dilewati dan alasannya hanya dicetak di terminal; reporter tidak tahu.
- ⚠ Menerbitkan butuh perintah `sync:notion` + build + deploy.
- ✚ **Tombol Terbitkan:** satu alur GitHub Actions yang bisa dijalankan editor tanpa terminal (menarik dari Notion, membangun, men-deploy).
- ✚ **Catatan sistem:** alasan penolakan ditulis kembali ke kolom "Catatan sistem" di Notion, dengan bahasa biasa ("Kurang satu sumber").
- ✚ **Pratinjau:** build terpisah yang menampilkan berita "Cek pembina" di alamat tidak terindeks, supaya pembina menyetujui yang benar-benar akan tampil.

### 4.4 Pembina: koreksi, hapus, hak jawab

```
Formulir Koreksi ─► Tabel permintaan ─► ⚠ (tidak ada pemberitahuan)
                         │
                         ▼
        Pembina memeriksa ─► Setuju ─► Ubah berita ─► Deploy ─► ✚ kabari pemohon
                         └─► Tolak ──► ✚ alasan singkat
```

- Tenggat: koreksi 3 hari sekolah, hapus 1 hari sekolah, hak jawab 3 hari sekolah (✔ tercatat di `src/config.ts` dan Kebijakan).
- ⚠ Permintaan baru tidak memberi tahu siapa pun.
- ⚠ Membaca tabel basis data tidak ramah bagi guru.
- ✚ **Pemberitahuan:** satu surel ke pembina dan pemimpin redaksi tiap permintaan baru (isi: jenis, judul berita, tautan ke panel; tanpa data pribadi pemohon di badan surel).
- ✚ **Panel permintaan** (`/admin/`, Fase 3): daftar permintaan dan pendaftar, penanda hari tersisa terhadap tenggat, tombol ubah status. Detail di 5.4.

### 4.5 Admin teknis

- ✔ Panduan serah terima, `cek-rilis`, cadangan per semester.
- ⚠ Semua bergantung pada satu orang yang menjalankan terminal.
- ✚ Setelah tombol Terbitkan ada, tugas rutin admin tinggal: memantau hasil deploy, memutar kunci saat pergantian angkatan, memeriksa proyek Supabase tidak dijeda.

### 4.6 Narasumber dan orang tua

```
Tahu ada yang salah/ingin hapus ─► /koreksi/ ─► Pilih jenis ─► Isi ─► Kirim
                                                                      │
                                              ✚ Layar sukses: "Permintaanmu
                                                kami baca paling lambat {N} hari
                                                sekolah" (sesuai jenis)
```

- ✔ Jenis hapus tidak mewajibkan penjelasan (anak dan orang tua tidak perlu membela diri).
- ✚ Layar sukses menyebut tenggat sesuai jenis, dan apa yang terjadi berikutnya.
- ✚ Kontak tetap opsional; kalau kosong, jelaskan bahwa hasilnya akan terlihat di halaman berita (catatan koreksi) atau bahwa foto/nama dihapus tanpa balasan.

---

## 5. Spesifikasi layar (baru dan diubah)

### 5.1 `/tanya/` ✚

Tujuan: membuat janji "Kamu nanya, kami liput" punya pintu yang tercatat.

```
┌────────────────────────────────────────┐
│ Kamu nanya, kami liput.                │  judul besar
│ Apa yang bikin kamu penasaran di       │
│ sekolah?                               │
│ ┌────────────────────────────────────┐ │
│ │ Pertanyaanmu (maks. 140 huruf)     │ │  teks, penghitung huruf
│ └────────────────────────────────────┘ │
│ Rubrik yang kamu kira cocok (opsional)│  stiker rubrik, pilih satu
│ [Pelajar][Duluh][Video][Podcast][News] │
│ Kontak kalau mau kami kabari (opsional)│
│ [ ............................. ]       │
│ [ Kirim pertanyaan ]                   │
│ Contoh yang sudah dijawab:             │  3 kartu berita ber-stiker "Kamu nanya"
└────────────────────────────────────────┘
```

- Satu kolom wajib. Tanpa nama, tanpa kelas (kurangi data anak).
- Setelah kirim: "Terima kasih. Pertanyaan yang banyak ditanyakan lebih dulu kami liput."
- Data: tabel baru `pertanyaan` (insert-only untuk pengunjung, batas kiriman per hari seperti formulir lain). Masa simpan: dihapus setelah dijawab atau 90 hari, mana yang lebih dulu (**KEPUTUSAN**).

### 5.2 `/gabung/` (perluasan) ✚

- Kolom kontak opsional di bawah alasan, dengan teks penjelasan fungsi dan masa simpan.
- Layar sukses tiga langkah: (1) Seleksi (tanggal bila tenggat diisi), (2) Kabar lewat kontak atau @jurnal_spasi20, (3) Rapat pertama.
- Daftar tenggat dan status OPREC yang bisa diubah dari `src/config.ts` (✔ sudah ada: `oprec.buka`, `oprec.tenggat`).

### 5.3 `/koreksi/` (perluasan) ✚

- Layar sukses dengan tenggat sesuai jenis (diambil dari `tenggat` di config, bukan ditulis ulang).
- Jika dibuka dari halaman berita, kolom berita terisi dan terkunci (✔ sudah terisi dari `?berita=`).

### 5.4 `/admin/` ✚ (Fase 3, **KEPUTUSAN**)

Hanya dibuat bila pembina setuju. Tujuan: pembina tidak membuka Supabase.

```
┌──────────────────────────────────────────────┐
│ Panel redaksi        [Keluar]                │
│ [Permintaan 3 baru] [Pendaftar 12] [Tanya 5] │  tab
│ ──────────────────────────────────────────── │
│ ● HAPUS   "Antre kantin…"   sisa 1 hari      │  merah bila lewat tenggat
│ ○ KOREKSI "Lapangan basah…" sisa 3 hari      │
│   [Lihat] [Tandai diproses] [Selesai] [Tolak]│
└──────────────────────────────────────────────┘
```

- Masuk: Supabase Auth dengan tautan surel, dibatasi ke 2-3 alamat surel organisasi. Pembaca dan anggota tetap tanpa akun.
- Hanya-baca ditambah ubah status. Tidak ada hapus massal.
- Aturan basis data: peran `authenticated` boleh memilih dan mengubah kolom status; `anon` tetap hanya menambah.
- Skrip pembersih (`hapus_data_lama`) dijalankan dari tombol, bukan manual.
- Opsi yang ditolak: memindahkan data ke Notion. Data pendaftar dan permintaan hapus menyangkut anak; Notion ditujukan untuk draf redaksi, jadi data itu dibiarkan di Supabase.

**Alternatif hemat (jika pembina tidak mau panel):** pemberitahuan surel + tampilan Supabase yang sudah dirapikan (kolom dan filter tersimpan). Lebih murah, tapi pembina tetap membuka basis data.

### 5.5 Pratinjau ✚ (DITUNDA)

Tujuan awal: pembina melihat berita "Cek pembina" di situs sebelum menekan Terbitkan.

**Kenapa ditunda:** GitHub Pages hanya punya satu alamat publik dan tidak bisa dilindungi sandi. Pratinjau di sana berarti naskah yang belum disetujui terbuka untuk siapa saja yang menebak alamatnya. Pratinjau yang aman butuh Cloudflare Pages (deploy pratinjau per cabang plus Cloudflare Access), jadi dikerjakan setelah hosting pindah.

**Yang dikerjakan di Fase 1 sebagai gantinya:** workflow **Periksa naskah** menulis hasil pemeriksaan ke kolom "Catatan sistem" di Notion untuk naskah *Disunting* dan *Cek pembina* (✔ dibangun). Pembina melihat apakah naskah lolos aturan; tampilan akhir dicek setelah terbit di halaman berita, dan berita bisa diturunkan dengan mengubah status.

---

## 6. Sistem desain

### 6.1 Token (ADA, di `src/styles/global.css`)

| Fungsi | Token | Nilai |
|---|---|---|
| Latar utama | `--langit` | `#1560d6` |
| Sorotan, tombol | `--kuning` | `#ffd84d` |
| Teks dan latar gelap | `--navy` | `#1b2540` |
| Rubrik | `--pelajar` `--video` `--podcast` `--karya` `--news` `--duluh` | `#8fd13f` `#f2453d` `#b565e8` `#f0149b` `#22c3f0` `#ffd84d` |
| Huruf | `--font` | Gabarito (satu keluarga, bobot 500-800) |
| Tinggi tombol | `--tombol` | 52 px (HP), 56 px (≥ 900 px) |
| Lengkung bagian | `--tinggi-lengkung` | 50 px (HP), 90 px (≥ 900 px) |
| Gerak | `--ease-keluar/-masuk/-ayun/-pegas`, `--dur-cepat/-sedang/-lambat` | 140 / 280 / 560 ms |

Aturan penting: stiker memakai `transform` miring; jangan menimpa variabel `--miring` untuk gerak. Efek hover hanya di perangkat yang punya hover. Gerak muncul-saat-digulir memakai properti `translate`, bukan `transform`.

### 6.2 Komponen

| Komponen | Status | Catatan |
|---|---|---|
| Header, Footer, Menu panel | ✔ | Menu seret-untuk-tutup, dua kolom di layar pendek |
| Stiker (rubrik, label) | ✔ | |
| KartuBerita, BarisBerita, DaftarBerita | ✔ | Kartu foto atau poster pertanyaan |
| Tombol (utama, kuning) | ✔ | Efek tekan di layar sentuh |
| Isian formulir + galat | ✔ | Cincin fokus, getar halus saat salah |
| Layar sukses formulir | ✔ | ✚ diperluas: langkah berikutnya |
| Kartu meja, tahap, proses, janji | ✔ | |
| **KartuPermintaan** (panel admin) | ✚ | Jenis, sisa hari, aksi |
| **Penanda tenggat** | ✚ | Hijau > 50 %, kuning < 50 %, merah lewat |
| **Pemilih rubrik (stiker radio)** | ✚ | Dipakai `/tanya/` |
| **Penghitung huruf** | ✚ | Pada kolom bebas |

### 6.3 Keadaan wajib di tiap layar

| Keadaan | Aturan | Contoh |
|---|---|---|
| Kosong | Mengajak bertindak, bukan sekadar "tidak ada" | Rubrik Karya: tiga langkah kirim karya |
| Memuat | Teks pendek, tanpa pemutar yang berputar tanpa batas | "Mencari…" |
| Galat kolom | Di bawah kolom, menyebut cara memperbaiki | "Isi nama panggilanmu dulu." |
| Galat jaringan | Menyebut jalan lain | "Belum terkirim. Coba lagi, atau DM @jurnal_spasi20." |
| Batas kiriman tercapai | Jujur dan tidak menyalahkan | "Hari ini sudah tiga kali mendaftar dari jaringan ini. Coba lagi besok." |
| Sukses | Menyebut apa yang terjadi dan langkah berikutnya | Lihat 5.2 dan 5.3 |

### 6.4 Gerak

Prinsip: gerak menjawab tindakan (buka menu, tekan tombol, kirim formulir) atau satu momen utama per halaman. Tidak ada animasi hias yang berulang. Semua dimatikan oleh `prefers-reduced-motion` (✔ diuji: 0 elemen tersembunyi).

---

## 7. Konten dan suara

- **Suara:** teman yang rapi. Kalimat pendek, kata kerja biasa, tanpa "silakan" berulang. Satu tombol satu tugas, nama tindakan konsisten sepanjang alur ("Kirim pertanyaan" → "Pertanyaan terkirim").
- **Galat tidak meminta maaf berlebihan**; menyebut penyebab dan perbaikan.
- **Pemberitahuan ke pembina (usulan isi):**

  > Subjek: Permintaan hapus baru, sisa 1 hari sekolah
  > Ada permintaan hapus untuk "Antre kantin terasa lama". Buka panel: {tautan}. Tenggat: {tanggal}.

  Tanpa nama atau kontak pemohon di surel.
- **Contoh sebelum rilis:** delapan berita contoh diberi label dan tidak diindeks. Sebelum rilis sisakan nol, ganti dengan 5-8 berita asli.

---

## 8. Aksesibilitas dan performa

| Sasaran | Ukuran | Status |
|---|---|---|
| JavaScript beranda | ≤ 50 KB gzip | ✔ 6,7 KB |
| Lighthouse mobile | ≥ 90 beranda dan satu berita | ✔ 100/100/100/100 (lokal); berita contoh 69 di SEO karena `noindex` |
| Kontras teks | WCAG AA (4,5:1) | ✔ axe (WCAG A/AA) bersih di semua halaman, desktop dan ponsel, setelah digulir penuh, dan di semua tampilan Studio. Teks di kartu Video, Podcast, Karya memakai `--tinta-warna` (#0d1426) karena putih atau navy hanya 3,5-4,3:1. Audit manual (mis. teks di atas foto) belum |
| Fokus keyboard | Terlihat di semua kontrol | ✔ cincin fokus formulir; ⚠ audit penuh belum |
| Pembaca layar | Formulir dan menu dibaca benar | ⚠ belum diuji nyata |
| Target sentuh | ≥ 44 px (rancangan 52 px) | ✔ |
| Tanpa gulir horizontal | 320-1920 px | ✔ 22 halaman, 17 lebar (halaman Studio dan baca: 9 lebar) |
| Mode kontras tinggi | Bentuk tetap terbaca | ✔ garis tepi ditambah |
| Peramban | Chrome, Safari iOS, Firefox | ⚠ hanya Chromium diuji |

---

## 9. Pengukuran (tanpa melacak orang)

Tidak ada cookie atau pelacakan individu. Yang diukur hanya hitungan agregat:

| Pertanyaan | Sumber | Target awal |
|---|---|---|
| Berapa pertanyaan masuk per minggu? | Tabel `pertanyaan` | ≥ 5 per minggu setelah 1 bulan |
| Berapa pertanyaan menjadi berita? | Penanda "dijawab" | ≥ 1 per bulan |
| Berapa pendaftar OPREC yang selesai? | Tabel `oprec` | Tidak ada target angka; tahu per meja |
| Seberapa cepat permintaan hapus ditangani? | `dibuat_pada` vs status | < 1 hari sekolah |
| Halaman paling dibaca | Analitik tanpa cookie (jika dinyalakan dan diverifikasi) | Hanya sebagai petunjuk topik |

Analitik Cloudflare: sebelum dinyalakan, periksa di DevTools bahwa tidak ada cookie yang dipasang. Jika ada, kosongkan token.

---

## 10. Fase kerja

| Fase | Isi | Ukuran | Bergantung pada |
|---|---|---|---|
| **0. Rilis dasar** | Hosting final, domain, Supabase tersambung dan diuji, berita asli, foto tim, Lighthouse dan audit aksesibilitas | M | Keputusan sekolah dan akun organisasi |
| **1. Dapur redaksi** | Tombol Terbitkan, catatan sistem di Notion, pratinjau, uji Notion sungguhan | M | Fase 0 |
| **2. Pintu pembaca** | `/tanya/`, kontak OPREC, layar sukses berisi langkah berikutnya, pemberitahuan surel ke pembina | M | Fase 0, keputusan masa simpan |
| **3. Panel pembina** | `/admin/` dengan login, daftar, status, tenggat | L | Fase 2 dan persetujuan pembina |
| **4. Perapian** | Hasil uji pengguna di HP, perbaikan kontras, Safari/Firefox | S | Setelah ada pembaca nyata |

Urutan ini sengaja menaruh dapur redaksi sebelum pintu pembaca: tanpa jalur terbit yang bisa dijalankan siapa saja, pertanyaan yang masuk tidak punya tempat berujung.

---

## 11. Keputusan yang masih terbuka

1. **Panel `/admin/` atau cukup pemberitahuan surel?** (5.4) Panel lebih nyaman tapi menambah login dan lebih lama.
2. **Masa simpan pertanyaan:** usulan dihapus saat dijawab atau 90 hari.
3. **Siapa yang menerima pemberitahuan:** minimal pembina dan pemimpin redaksi; surel organisasi yang mana?
4. **Siapa yang menekan Terbitkan:** editor, pemimpin redaksi, atau pembina? (menentukan siapa perlu akses GitHub)
5. **Apakah kontak OPREC diizinkan?** Kolom opsional menambah data anak; orang tua perlu diberi tahu di formulir izin.
6. **Jadwal terbit:** mingguan atau fleksibel? Menentukan kapan beranda terlihat "hidup".

## 12. Risiko

| Risiko | Dampak | Penanganan |
|---|---|---|
| Proyek Supabase gratis dijeda setelah 1 minggu tanpa aktivitas | Formulir mati saat OPREC | Pemanggilan terjadwal harian atau paket berbayar; uji pesan galat saat basis data tidak menjawab |
| Notion belum diuji ke Notion sungguhan | Alur terbit gagal di hari pertama | Uji dengan satu berita percobaan (Fase 1) |
| Satu pengembang | Situs berhenti saat angkatan berganti | Tombol Terbitkan, panduan serah terima, dua pemegang akses |
| Data anak di panel admin | Kebocoran | Login dibatasi 2-3 surel, hanya baca-dan-status, tanpa ekspor massal, catat akses |
| Situs kosong di hari rilis | Kesan buruk | Jangan rilis sebelum 5-8 berita asli |
