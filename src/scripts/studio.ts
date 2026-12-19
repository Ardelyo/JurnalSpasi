/**
 * Studio redaksi (MODE DEMO). Satu halaman, rute lewat hash:
 *   #/naskah  #/tinjau  #/pendaftar  #/permintaan  #/pertanyaan  #/akun   (tab per peran)
 *   #/tulis/<id>  (editor)   #/lihat/<id>  (baca dan tinjau satu naskah)
 * Semua data di localStorage lewat demo/store.ts. Bukan keamanan sungguhan.
 */
import * as S from './demo/store.ts';
import { artikelHtml, esc, tanggalPendek } from './demo/artikel.ts';
import { periksaNaskah, siapKirim, hitungKata, RUBRIK_NASKAH, IZIN_FOTO, type NaskahIsi } from '../lib/aturan.ts';
import { rubrik, type RubrikId } from '../lib/rubrik';
import { ke } from '../lib/tautan';

const NAMA_STATUS: Record<S.StatusNaskah, string> = { Menulis: 'Menulis', Disunting: 'Disunting editor', 'Cek pembina': 'Cek pembina', Terbit: 'Terbit' };
const NAMA_PERAN: Record<S.Peran, string> = { anggota: 'Anggota', editor: 'Editor', pembina: 'Pembina' };
const NAMA_IZIN: Record<string, string> = { 'tanpa-wajah': 'Tanpa wajah (tangan, benda, langit, punggung)', 'izin-tertulis': 'Ada izin tertulis orang tua' };
const CEPAT = ['a-pembina', 'a-pemred', 'a-budi', 'a-sari'];

let akar: HTMLElement | null = null;
let simpanTimer = 0;
let toastTimer = 0;
let pesanMasuk = '';
let hashTerakhir = '';

const stat = (s: S.StatusNaskah) => `<span class="status" data-status="${esc(s)}">${esc(NAMA_STATUS[s])}</span>`;
const rub = (id: string) => {
  const r = rubrik[id as RubrikId];
  return r ? `<span class="stiker stiker--${r.id} stiker--kecil stiker--lurus">${esc(r.nama)}</span>` : '';
};
const jenisKoreksi = { koreksi: 'Koreksi', hapus: 'Hapus foto atau nama', hak_jawab: 'Hak jawab' } as const;

function toast(teks: string, galat = false) {
  const t = document.getElementById('studio-toast');
  if (!t) return;
  t.textContent = teks;
  t.dataset.galat = galat ? 'ya' : 'tidak';
  t.dataset.tampil = 'ya';
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => (t.dataset.tampil = 'tidak'), 4200);
}

/* ------------------------------------------------------------------ rute --- */

const rute = () => (location.hash.replace(/^#\/?/, '') || '').split('/').filter(Boolean);
const pergi = (h: string) => {
  if (location.hash === h) tampil();
  else location.hash = h;
};

function tabUntuk(a: S.Akun) {
  const t = [{ id: 'naskah', nama: 'Naskah saya' }];
  if (a.peran !== 'anggota') {
    const s = S.muat();
    const perlu = s.naskah.filter((n) => n.status === 'Disunting' || (a.peran === 'pembina' && n.status === 'Cek pembina')).length;
    t.push({ id: 'tinjau', nama: perlu ? `Perlu ditinjau (${perlu})` : 'Perlu ditinjau' });
    if (a.peran === 'pembina') {
      const baru = s.oprec.filter((p) => p.status === 'baru').length;
      t.push({ id: 'pendaftar', nama: baru ? `Pendaftar (${baru})` : 'Pendaftar' });
    }
    const adaMinta = s.koreksi.filter((k) => k.status === 'baru').length;
    t.push({ id: 'permintaan', nama: adaMinta ? `Koreksi (${adaMinta})` : 'Koreksi' });
    const adaTanya = s.pertanyaan.filter((k) => k.status === 'baru').length;
    t.push({ id: 'pertanyaan', nama: adaTanya ? `Pertanyaan (${adaTanya})` : 'Pertanyaan' });
    if (a.peran === 'pembina') t.push({ id: 'akun', nama: 'Akun' });
  }
  return t;
}

/* ----------------------------------------------------------------- tampil --- */

function tampil() {
  if (!akar) return;
  hashTerakhir = location.hash;
  const a = S.sesi();
  const [r0, r1] = rute();
  if (!a) {
    akar.innerHTML = viewMasuk();
    return;
  }
  if (r0 === 'tulis' && r1) return void (akar.innerHTML = viewTulis(r1, a));
  if (r0 === 'lihat' && r1) return void (akar.innerHTML = viewLihat(r1, a));
  const tab = tabUntuk(a).find((t) => t.id === r0)?.id ?? 'naskah';
  akar.innerHTML = viewKerangka(a, tab, viewTab(tab, a));
  window.scrollTo({ top: Math.max(0, (akar.getBoundingClientRect().top + scrollY) - 90), behavior: 'auto' });
}

function viewMasuk() {
  const s = S.muat();
  const kartu = CEPAT.map((id) => s.akun.find((a) => a.id === id)).filter(Boolean).map((a) => {
    const x = a!;
    return `<button class="cepat" type="button" data-aksi="masuk-cepat" data-id="${esc(x.id)}">
      <b>${esc(x.nama)}</b><span>${esc(NAMA_PERAN[x.peran])}${x.meja ? ` · ${esc(x.meja)}` : ''}</span>
      <small>${x.peran === 'pembina' ? 'Menyetujui pendaftar dan menerbitkan' : x.peran === 'editor' ? 'Menyunting dan meneruskan naskah' : 'Menulis dan mengirim naskah'}</small>
    </button>`;
  }).join('');
  return `<div class="masuk">
    <div class="masuk__kiri">
      <h2 class="judul-seksi">Masuk ke Studio</h2>
      <p class="lead">Tempat anggota menulis, editor menyunting, dan pembina menyetujui sebelum berita terbit.</p>
      <p class="masuk__peran"><b>Mau coba cepat?</b> Pilih satu peran di kanan, dan kamu langsung masuk.</p>
      <p class="masuk__peran"><b>Baru mendaftar?</b> <a href="${ke('/gabung/')}">Daftar OPREC dulu</a>. Setelah pembina menerimamu, kamu dapat nama dan kode masuk.</p>
    </div>
    <div class="masuk__kanan">
      <h2 class="studio-h3">Masuk cepat (akun contoh)</h2>
      <div class="cepat-daftar">${kartu}</div>
      <form class="masuk__form" data-form="masuk" novalidate>
        <h2 class="studio-h3">Atau pakai nama dan kode</h2>
        <div class="bidang"><label for="m-nama">Nama panggilan</label><input class="isian" id="m-nama" name="nama" autocomplete="off" autocapitalize="words" /></div>
        <div class="bidang"><label for="m-kode">Kode masuk</label><input class="isian" id="m-kode" name="kode" autocomplete="off" autocapitalize="none" spellcheck="false" /></div>
        <p class="galat-bidang" role="alert" id="m-galat">${esc(pesanMasuk)}</p>
        <button class="tombol tombol--kuning" type="submit">Masuk</button>
      </form>
    </div>
  </div>`;
}

function viewKerangka(a: S.Akun, tab: string, isi: string) {
  const tabs = tabUntuk(a).map((t) => `<a class="tab" href="#/${t.id}" ${t.id === tab ? 'aria-current="page"' : ''}>${esc(t.nama)}</a>`).join('');
  return `<div class="studio-kepala">
    <div><p class="studio-halo">Halo, <b>${esc(a.nama)}</b></p><p class="studio-peran">${esc(NAMA_PERAN[a.peran])}${a.meja ? ` · meja ${esc(a.meja)}` : ''}</p></div>
    <div class="studio-aksi">
      <button class="tombol tombol--garis tombol--rapat" type="button" data-aksi="baru">Tulis naskah baru</button>
      <button class="tombol tombol--garis tombol--rapat" type="button" data-aksi="keluar">Keluar</button>
    </div>
  </div>
  <nav class="tabs" aria-label="Bagian Studio">${tabs}</nav>
  <div class="studio-tab">${isi}</div>`;
}

function viewTab(tab: string, a: S.Akun): string {
  const s = S.muat();
  if (tab === 'naskah') {
    const mine = s.naskah.filter((n) => n.penulisId === a.id).sort((x, y) => y.diubah.localeCompare(x.diubah));
    if (!mine.length) return kosong('Belum ada naskah.', 'Mulai dari satu pertanyaan: apa yang bikin kamu penasaran di sekolah?', '<button class="tombol" type="button" data-aksi="baru">Tulis naskah pertama</button>');
    return `<h2 class="sr-only">Naskah saya</h2><ul class="daftar" role="list">${mine.map((n) => kartuNaskah(n, a, true)).join('')}</ul>`;
  }
  if (tab === 'tinjau') {
    const perluEditor = s.naskah.filter((n) => n.status === 'Disunting');
    const perluPembina = s.naskah.filter((n) => n.status === 'Cek pembina');
    const terbit = s.naskah.filter((n) => n.status === 'Terbit');
    const bagian = (judul: string, daftar: S.Naskah[], petunjuk: string) =>
      `<section class="studio-bagian"><h2 class="studio-h3">${esc(judul)} <span class="jumlah">${daftar.length}</span></h2>${
        daftar.length ? `<ul class="daftar" role="list">${daftar.map((n) => kartuNaskah(n, a, false)).join('')}</ul>` : `<p class="kosong">${esc(petunjuk)}</p>`
      }</section>`;
    return (
      bagian('Menunggu editor', perluEditor, 'Tidak ada naskah yang menunggu editor.') +
      bagian(a.peran === 'pembina' ? 'Menunggu persetujuanmu' : 'Sudah di meja pembina', perluPembina, 'Tidak ada naskah yang menunggu pembina.') +
      bagian('Sudah terbit', terbit, 'Belum ada berita terbit.')
    );
  }
  if (tab === 'pendaftar') {
    const baru = s.oprec.filter((p) => p.status === 'baru' || p.status === 'dihubungi');
    const putus = s.oprec.filter((p) => p.status === 'diterima' || p.status === 'tidak_lanjut');
    const kartu = (p: S.Pendaftar) => `<li class="kartu-p">
      <div class="kartu-p__atas"><b>${esc(p.nama_panggilan)}</b><span>${esc(p.kelas)} · meja ${esc(p.meja)}</span>
        <span class="status" data-status="${esc(p.status)}">${esc({ baru: 'Baru', dihubungi: 'Sudah dihubungi', diterima: 'Diterima', tidak_lanjut: 'Tidak lanjut' }[p.status])}</span></div>
      <p>${esc(p.alasan)}</p>
      <p class="kecil">Dikirim ${esc(tanggalPendek(p.dibuat_pada))}${p.kontak ? ` · kontak: ${esc(p.kontak)}` : ' · tanpa kontak'}${p.izin_orang_tua ? ' · izin orang tua dicentang' : ''}</p>
      ${p.status === 'baru' || p.status === 'dihubungi' ? `<div class="tombol-baris">
        <button class="tombol tombol--rapat" type="button" data-aksi="terima" data-id="${p.id}">Terima dan buat akun</button>
        ${p.status === 'baru' ? `<button class="tombol tombol--garis tombol--rapat" type="button" data-aksi="baris" data-tabel="oprec" data-id="${p.id}" data-status="dihubungi">Tandai sudah dihubungi</button>` : ''}
        <button class="tombol tombol--garis tombol--rapat" type="button" data-aksi="tolak" data-id="${p.id}">Tidak lanjut</button></div>` : ''}
      ${p.akunId ? `<p class="kecil">Akun dibuat: ${esc(s.akun.find((x) => x.id === p.akunId)?.nama ?? '')}. Kodenya ada di tab Akun.</p>` : ''}
    </li>`;
    return `<section class="studio-bagian"><h2 class="studio-h3">Perlu diputuskan <span class="jumlah">${baru.length}</span></h2>${
      baru.length ? `<ul class="daftar" role="list">${baru.map(kartu).join('')}</ul>` : '<p class="kosong">Semua pendaftar sudah diputuskan.</p>'
    }</section>${putus.length ? `<section class="studio-bagian"><h2 class="studio-h3">Sudah diputuskan <span class="jumlah">${putus.length}</span></h2><ul class="daftar" role="list">${putus.map(kartu).join('')}</ul></section>` : ''}
    <p class="kecil catatan-demo">Kontak pendaftar dikosongkan otomatis begitu diputuskan, sesuai kebijakan data.</p>`;
  }
  if (tab === 'permintaan') {
    const k = [...s.koreksi].sort((x, y) => y.dibuat_pada.localeCompare(x.dibuat_pada));
    if (!k.length) return kosong('Belum ada permintaan koreksi.', 'Permintaan dari pembaca, narasumber, dan orang tua muncul di sini.');
    return `<ul class="daftar" role="list">${k.map((x) => `<li class="kartu-p">
      <div class="kartu-p__atas"><b>${esc(jenisKoreksi[x.jenis])}</b><span>${esc(tanggalPendek(x.dibuat_pada))}${x.peran ? ` · ${esc(x.peran)}` : ''}</span><span class="status" data-status="${esc(x.status)}">${esc({ baru: 'Baru', diproses: 'Diproses', selesai: 'Selesai', ditolak: 'Ditolak' }[x.status])}</span></div>
      <p><b>Berita:</b> ${esc(x.berita)}</p>${x.penjelasan ? `<p>${esc(x.penjelasan)}</p>` : ''}
      ${x.kontak ? `<p class="kecil">Kontak: ${esc(x.kontak)}</p>` : ''}
      <div class="tombol-baris">${(['diproses', 'selesai', 'ditolak'] as const).filter((st) => st !== x.status).map((st) => `<button class="tombol tombol--garis tombol--rapat" type="button" data-aksi="baris" data-tabel="koreksi" data-id="${x.id}" data-status="${st}">${{ diproses: 'Mulai proses', selesai: 'Tandai selesai', ditolak: 'Tolak' }[st]}</button>`).join('')}</div>
    </li>`).join('')}</ul>`;
  }
  if (tab === 'pertanyaan') {
    const k = [...s.pertanyaan].sort((x, y) => y.dibuat_pada.localeCompare(x.dibuat_pada));
    if (!k.length) return kosong('Belum ada pertanyaan.', 'Pertanyaan dari halaman Tanya muncul di sini.');
    return `<ul class="daftar" role="list">${k.map((x) => `<li class="kartu-p">
      <div class="kartu-p__atas"><b>${esc(x.pertanyaan)}</b></div>
      <p class="kecil">${esc(tanggalPendek(x.dibuat_pada))}${x.rubrik ? ` · rubrik ${esc(rubrik[x.rubrik as RubrikId]?.nama ?? x.rubrik)}` : ''}${x.kontak ? ` · kontak: ${esc(x.kontak)}` : ''}</p>
      <span class="status" data-status="${esc(x.status)}">${esc({ baru: 'Baru', dipertimbangkan: 'Dipertimbangkan', diliput: 'Diliput', tidak_diliput: 'Tidak diliput' }[x.status])}</span>
      <div class="tombol-baris">${(['dipertimbangkan', 'diliput', 'tidak_diliput'] as const).filter((st) => st !== x.status).map((st) => `<button class="tombol tombol--garis tombol--rapat" type="button" data-aksi="baris" data-tabel="pertanyaan" data-id="${x.id}" data-status="${st}">${{ dipertimbangkan: 'Pertimbangkan', diliput: 'Akan diliput', tidak_diliput: 'Tidak diliput' }[st]}</button>`).join('')}</div>
    </li>`).join('')}</ul>`;
  }
  if (tab === 'akun') {
    return `<p class="catatan-demo">Mode demo: kode masuk ditampilkan di sini supaya mudah dicoba. Di situs sungguhan, akun dikelola lewat Supabase dan kode tidak pernah ditampilkan ulang.</p>
    <div class="tabel-bungkus"><table class="tabel"><thead><tr><th scope="col">Nama</th><th scope="col">Peran</th><th scope="col">Meja</th><th scope="col">Kode masuk</th></tr></thead><tbody>${
      s.akun.map((x) => `<tr><th scope="row">${esc(x.nama)}</th><td>${esc(NAMA_PERAN[x.peran])}</td><td>${esc(x.meja ?? '-')}</td><td><code>${esc(x.kode)}</code></td></tr>`).join('')
    }</tbody></table></div>
    <div class="tombol-baris" style="margin-top:28px"><button class="tombol tombol--garis tombol--rapat" type="button" data-aksi="reset">Reset semua data demo</button></div>`;
  }
  return '';
}

const kosong = (judul: string, isi: string, aksi = '') => `<div class="kosong-kartu"><h2 class="studio-h3">${esc(judul)}</h2><p>${esc(isi)}</p>${aksi}</div>`;

function kartuNaskah(n: S.Naskah, a: S.Akun, milikku: boolean) {
  const kembali = n.status === 'Menulis' ? [...n.catatan].reverse().find((c) => c.jenis === 'kembali') : null;
  const bisaUbah = S.bolehUbah(n, a);
  return `<li class="kartu-n" data-status="${esc(n.status)}">
    <div class="kartu-n__atas">${stat(n.status)} ${rub(n.rubrik)}<span class="kecil">${milikku ? '' : `oleh ${esc(n.penulis)} · `}diubah ${esc(tanggalPendek(n.diubah))}</span></div>
    <h3 class="kartu-n__judul">${esc(n.judul) || '(Judul belum ditulis)'}</h3>
    ${kembali ? `<p class="kembali"><b>Catatan dari ${esc(kembali.oleh)}:</b> ${esc(kembali.teks.replace(/^Dikembalikan ke penulis:\s*/, ''))}</p>` : ''}
    <div class="tombol-baris">
      ${n.status === 'Menulis' && n.penulisId === a.id ? `<button class="tombol tombol--rapat" type="button" data-aksi="buka-tulis" data-id="${esc(n.id)}">Lanjutkan menulis</button>` : `<a class="tombol tombol--rapat" href="#/lihat/${esc(n.id)}">${a.peran !== 'anggota' && n.status !== 'Terbit' && n.penulisId !== a.id ? 'Tinjau' : 'Lihat'}</a>`}
      ${bisaUbah && !(n.status === 'Menulis') ? `<button class="tombol tombol--garis tombol--rapat" type="button" data-aksi="buka-tulis" data-id="${esc(n.id)}">Sunting isi</button>` : ''}
      ${n.status === 'Terbit' && n.slug ? `<a class="tombol tombol--garis tombol--rapat" href="${ke('/baca/')}?id=${encodeURIComponent(n.slug)}">Lihat di situs</a>` : ''}
      ${n.status === 'Menulis' && n.penulisId === a.id ? `<button class="tombol tombol--garis tombol--rapat" type="button" data-aksi="hapus" data-id="${esc(n.id)}">Hapus draf</button>` : ''}
    </div></li>`;
}

/* ----------------------------------------------------------------- editor --- */

function viewTulis(id: string, a: S.Akun) {
  const n = S.ambil(id);
  if (!n) return `<div class="kosong-kartu"><h2 class="studio-h3">Naskah tidak ditemukan.</h2><a class="tombol" href="#/naskah">Kembali ke daftar</a></div>`;
  if (!S.bolehUbah(n, a)) return `<div class="kosong-kartu"><h2 class="studio-h3">Naskah ini tidak bisa kamu ubah sekarang.</h2><p>Pada tahap “${esc(NAMA_STATUS[n.status])}”, hanya ${n.status === 'Menulis' ? 'penulisnya' : n.status === 'Disunting' ? 'editor atau pembina' : 'pembina'} yang boleh mengubah isinya.</p><a class="tombol" href="#/lihat/${esc(n.id)}">Lihat naskah</a></div>`;
  const dariPenulis = n.status === 'Menulis';
  const rubrikOpsi = ['<option value="">Pilih rubrik</option>', ...RUBRIK_NASKAH.map((r) => `<option value="${r}" ${n.rubrik === r ? 'selected' : ''}>${esc(rubrik[r].nama)}: ${esc(rubrik[r].isi)}</option>`)].join('');
  const sumberBaris = (n.sumber.length ? n.sumber : [{ nama: '', jabatan: '' }]).map((s, i) => barisSumber(s.nama, s.jabatan ?? '', i)).join('');
  const kembali = [...n.catatan].reverse().find((c) => c.jenis === 'kembali');
  return `<section class="ed" data-mode="tulis" data-id="${esc(n.id)}">
  <header class="ed__kepala">
    <a class="tautan-kembali" href="#/${dariPenulis ? 'naskah' : 'tinjau'}">← ${dariPenulis ? 'Naskah saya' : 'Perlu ditinjau'}</a>
    ${stat(n.status)}<span class="kecil" id="tersimpan" role="status">Tersimpan otomatis</span>
  </header>
  ${dariPenulis && kembali ? `<p class="kembali"><b>Catatan dari ${esc(kembali.oleh)}:</b> ${esc(kembali.teks.replace(/^Dikembalikan ke penulis:\s*/, ''))}</p>` : ''}
  ${!dariPenulis ? `<p class="kembali kembali--info">Kamu menyunting naskah ${esc(n.penulis)}. Ubahanmu tersimpan otomatis.</p>` : ''}
  <div class="ed__tab" role="group" aria-label="Tampilan">
    <button type="button" class="tab" data-aksi="mode" data-mode="tulis" aria-pressed="true">Tulis</button>
    <button type="button" class="tab" data-aksi="mode" data-mode="pratinjau" aria-pressed="false">Pratinjau</button>
  </div>
  <div class="ed__badan">
    <form class="ed__form" id="ed-form" novalidate autocomplete="off">
      <div class="bidang"><label for="e-judul">Judul</label>
        <input class="isian" id="e-judul" name="judul" value="${esc(n.judul)}" placeholder="Pendek dan jelas, maksimal 65 huruf" />
        <p class="petunjuk" data-hitung="judul"></p></div>
      <div class="bidang"><label for="e-rubrik">Rubrik</label><select class="isian" id="e-rubrik" name="rubrik">${rubrikOpsi}</select></div>
      <div class="bidang"><label for="e-ringkasan">Ringkasan</label>
        <textarea class="isian" id="e-ringkasan" name="ringkasan" rows="3" placeholder="Dua kalimat yang menjelaskan isi berita (20-220 huruf)">${esc(n.ringkasan)}</textarea>
        <p class="petunjuk" data-hitung="ringkasan"></p></div>
      <div class="bidang"><label for="e-pertanyaan">Pertanyaan pembaca <span class="opsional">(boleh dikosongkan)</span></label>
        <input class="isian" id="e-pertanyaan" name="pertanyaan" value="${esc(n.pertanyaan ?? '')}" placeholder="Contoh: Kantin kok lama banget?" />
        <p class="petunjuk">Tampil sebagai stiker “Kamu nanya”. Maksimal 34 huruf.</p></div>

      <fieldset class="bidang ed__sumber"><legend>Sumber <span class="opsional">(minimal dua)</span></legend>
        <div id="e-sumber">${sumberBaris}</div>
        <button class="tombol tombol--garis tombol--rapat" type="button" data-aksi="tambah-sumber">Tambah sumber</button></fieldset>

      <div class="bidang"><label for="e-isi">Isi berita</label>
        <div class="alat" role="toolbar" aria-label="Format teks">
          <button type="button" data-aksi="fmt" data-fmt="h2" title="Subjudul">Subjudul</button>
          <button type="button" data-aksi="fmt" data-fmt="b" title="Tebal"><b>T</b></button>
          <button type="button" data-aksi="fmt" data-fmt="i" title="Miring"><i>M</i></button>
          <button type="button" data-aksi="fmt" data-fmt="ul" title="Daftar">Daftar</button>
          <button type="button" data-aksi="fmt" data-fmt="ol" title="Daftar bernomor">1. 2.</button>
          <button type="button" data-aksi="fmt" data-fmt="q" title="Kutipan">Kutipan</button>
          <button type="button" data-aksi="fmt" data-fmt="a" title="Tautan">Tautan</button>
        </div>
        <textarea class="isian isian--isi" id="e-isi" name="isi" rows="16" placeholder="Tulis ceritanya di sini. Minimal 60 kata. Pisahkan paragraf dengan baris kosong.">${esc(n.isi)}</textarea>
        <p class="petunjuk" data-hitung="isi"></p></div>

      <fieldset class="bidang ed__foto"><legend>Foto <span class="opsional">(anjuran)</span></legend>
        <div id="e-foto">${bagianFoto(n.foto ?? null)}</div></fieldset>
    </form>
    <div class="ed__pratinjau" id="ed-pratinjau" hidden></div>
    <aside class="ed__samping" aria-label="Daftar periksa">
      <h2 class="studio-h3">Daftar periksa redaksi</h2>
      <ul class="periksa" id="periksa" role="list"></ul>
      <p class="kecil" id="kirim-info"></p>
      ${dariPenulis
        ? `<button class="tombol tombol--kuning" type="button" id="kirim" data-aksi="kirim">Kirim ke editor</button>`
        : `<a class="tombol tombol--kuning" href="#/lihat/${esc(n.id)}">Selesai, kembali ke tinjauan</a>`}
    </aside>
  </div>
</section>`;
}

const barisSumber = (nama: string, jabatan: string, i: number) => `<div class="sumber-baris" data-i="${i}">
  <input class="isian" name="s-nama" value="${esc(nama)}" placeholder="Nama sumber" aria-label="Nama sumber ${i + 1}" />
  <input class="isian" name="s-jabatan" value="${esc(jabatan)}" placeholder="Jabatan atau peran" aria-label="Jabatan sumber ${i + 1}" />
  <button class="hapus-kecil" type="button" data-aksi="hapus-sumber" data-i="${i}" aria-label="Hapus sumber ${i + 1}">×</button></div>`;

function bagianFoto(f: NaskahIsi['foto']) {
  if (!f) {
    return `<label class="unggah"><input type="file" accept="image/jpeg,image/png,image/webp" id="e-berkas" /><span class="tombol tombol--garis tombol--rapat">Pilih foto</span>
      <span class="petunjuk">Tanpa wajah siswa, kecuali ada izin tertulis orang tua. Foto dikecilkan otomatis.</span></label>`;
  }
  return `<div class="foto-pratinjau"><img src="${esc(f.src)}" alt="" /><button class="tombol tombol--garis tombol--rapat" type="button" data-aksi="hapus-foto">Ganti foto</button></div>
    <div class="bidang"><label for="e-alt">Teks alternatif (untuk pembaca layar)</label><input class="isian" id="e-alt" name="f-alt" value="${esc(f.alt)}" placeholder="Contoh: Tangan memegang stopwatch di depan kantin" /></div>
    <div class="bidang"><label for="e-kredit">Kredit foto</label><input class="isian" id="e-kredit" name="f-kredit" value="${esc(f.kredit)}" placeholder="Nama pemotret" /></div>
    <div class="bidang"><label for="e-izin">Izin</label><select class="isian" id="e-izin" name="f-izin"><option value="">Pilih</option>${IZIN_FOTO.map((z) => `<option value="${z}" ${f.izin === z ? 'selected' : ''}>${esc(NAMA_IZIN[z])}</option>`).join('')}</select></div>`;
}

/** Baca isi formulir editor menjadi NaskahIsi (foto dipertahankan dari data yang tersimpan, kecuali metadatanya). */
function bacaForm(form: HTMLFormElement, foto: NaskahIsi['foto']): NaskahIsi {
  const v = (n: string) => (form.elements.namedItem(n) as HTMLInputElement | null)?.value ?? '';
  const sumber = [...form.querySelectorAll<HTMLElement>('.sumber-baris')].map((b) => ({
    nama: b.querySelector<HTMLInputElement>('[name=s-nama]')!.value.trim(),
    jabatan: b.querySelector<HTMLInputElement>('[name=s-jabatan]')!.value.trim(),
  }));
  const f = foto ? { ...foto, alt: v('f-alt') || foto.alt, kredit: form.elements.namedItem('f-kredit') ? v('f-kredit') : foto.kredit, izin: form.elements.namedItem('f-izin') ? v('f-izin') : foto.izin } : null;
  if (foto && form.elements.namedItem('f-alt')) f!.alt = v('f-alt');
  return { judul: v('judul').trim(), rubrik: v('rubrik'), ringkasan: v('ringkasan').trim(), pertanyaan: v('pertanyaan').trim() || undefined, sumber, foto: f, isi: v('isi') };
}

function segarkanPeriksa(root: HTMLElement, isi: NaskahIsi) {
  const hasil = periksaNaskah(isi);
  const ul = root.querySelector('#periksa');
  if (ul) ul.innerHTML = hasil.map((p) => `<li class="periksa__butir" data-ok="${p.ok ? 'ya' : 'tidak'}" data-wajib="${p.wajib ? 'ya' : 'tidak'}"><span class="periksa__tanda" aria-hidden="true">${p.ok ? '✓' : p.wajib ? '○' : '·'}</span><span><b>${esc(p.nama)}</b>${p.ok ? '' : `<small>${esc(p.saran)}</small>`}</span></li>`).join('');
  const siap = siapKirim(isi);
  const kirim = root.querySelector<HTMLButtonElement>('#kirim');
  if (kirim) {
    kirim.disabled = !siap;
    const info = root.querySelector('#kirim-info');
    if (info) info.textContent = siap ? 'Semua syarat terpenuhi. Siap dikirim ke editor.' : `Lengkapi ${hasil.filter((p) => !p.ok && p.wajib).length} hal di atas dulu.`;
  }
  const hitung = (k: string, teks: string) => { const el = root.querySelector(`[data-hitung=${k}]`); if (el) el.textContent = teks; };
  hitung('judul', `${isi.judul.length} huruf (8-65)`);
  hitung('ringkasan', `${isi.ringkasan.length} huruf (20-220)`);
  hitung('isi', `${hitungKata(isi.isi)} kata (minimal 60)`);
}

function simpanSekarang(root: HTMLElement) {
  const form = root.querySelector<HTMLFormElement>('#ed-form');
  const id = root.dataset.id!;
  const n = S.ambil(id);
  if (!form || !n) return;
  const r = S.simpanNaskah(id, bacaForm(form, n.foto ?? null), S.sesi());
  const t = root.querySelector('#tersimpan');
  if (t) t.textContent = r.ok ? `Tersimpan ${new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}` : r.galat;
  if (!r.ok) toast(r.galat, true);
}

function pasangEditor() {
  const root = akar?.querySelector<HTMLElement>('.ed');
  if (!root) return;
  const form = root.querySelector<HTMLFormElement>('#ed-form')!;
  const n = S.ambil(root.dataset.id!)!;
  segarkanPeriksa(root, bacaForm(form, n.foto ?? null));
}

async function kecilkan(file: File, maks = 1200): Promise<string> {
  const bmp = await createImageBitmap(file);
  const skala = Math.min(1, maks / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(bmp.width * skala));
  c.height = Math.max(1, Math.round(bmp.height * skala));
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.8);
}

/* ------------------------------------------------------------------ lihat --- */

function viewLihat(id: string, a: S.Akun) {
  const n = S.ambil(id);
  if (!n) return `<div class="kosong-kartu"><h2 class="studio-h3">Naskah tidak ditemukan.</h2><a class="tombol" href="#/naskah">Kembali</a></div>`;
  const redaksi = a.peran !== 'anggota';
  if (!redaksi && n.penulisId !== a.id && n.status !== 'Terbit') return `<div class="kosong-kartu"><h2 class="studio-h3">Naskah ini bukan milikmu.</h2><a class="tombol" href="#/naskah">Kembali</a></div>`;
  const hasil = periksaNaskah(n);
  const catatan = n.catatan.length
    ? `<ol class="riwayat" role="list">${[...n.catatan].reverse().map((c) => `<li data-jenis="${esc(c.jenis)}"><b>${esc(c.oleh)}</b> <span class="kecil">${esc(NAMA_PERAN[c.peran as S.Peran] ?? c.peran)} · ${esc(tanggalPendek(c.waktu))}</span><p>${esc(c.teks)}</p></li>`).join('')}</ol>`
    : '<p class="kosong">Belum ada riwayat.</p>';
  const tinjauPenuh = a.peran === 'pembina' || a.peran === 'editor';
  let aksi = '';
  if (tinjauPenuh && n.status === 'Disunting') {
    aksi = `<div class="bidang"><label for="c-catatan">Catatan untuk penulis (wajib bila dikembalikan)</label><textarea class="isian" id="c-catatan" rows="3" placeholder="Contoh: Tambah satu sumber lagi dan pendekkan judul."></textarea></div>
      <p class="galat-bidang" role="alert" id="c-galat"></p>
      <div class="tombol-baris"><button class="tombol tombol--garis" type="button" data-aksi="tinjau" data-id="${esc(n.id)}" data-tinjau="kembalikan">Kembalikan ke penulis</button>
      <button class="tombol tombol--garis" type="button" data-aksi="buka-tulis" data-id="${esc(n.id)}">Sunting isi</button>
      <button class="tombol tombol--kuning" type="button" data-aksi="tinjau" data-id="${esc(n.id)}" data-tinjau="teruskan" ${siapKirim(n) ? '' : 'disabled'}>Teruskan ke pembina</button></div>`;
  } else if (a.peran === 'pembina' && n.status === 'Cek pembina') {
    aksi = `<div class="bidang"><label for="c-catatan">Catatan <span class="opsional">(wajib bila dikembalikan)</span></label><textarea class="isian" id="c-catatan" rows="3"></textarea></div>
      <p class="galat-bidang" role="alert" id="c-galat"></p>
      <div class="tombol-baris"><button class="tombol tombol--garis" type="button" data-aksi="tinjau" data-id="${esc(n.id)}" data-tinjau="kembalikan">Kembalikan ke penulis</button>
      <button class="tombol tombol--garis" type="button" data-aksi="buka-tulis" data-id="${esc(n.id)}">Sunting isi</button>
      <button class="tombol tombol--kuning" type="button" data-aksi="tinjau" data-id="${esc(n.id)}" data-tinjau="terbitkan">Terbitkan</button></div>`;
  } else if (n.status === 'Terbit' && tinjauPenuh) {
    aksi = `<div class="tombol-baris">${n.slug ? `<a class="tombol tombol--kuning" href="${ke('/baca/')}?id=${encodeURIComponent(n.slug)}">Lihat di situs</a>` : ''}
      ${a.peran === 'pembina' ? `<button class="tombol tombol--garis" type="button" data-aksi="tinjau" data-id="${esc(n.id)}" data-tinjau="turunkan">Turunkan dari situs</button>` : ''}</div>
      <div class="bidang" style="margin-top:20px"><label for="c-koreksi">Tambah catatan koreksi bertanggal</label><textarea class="isian" id="c-koreksi" rows="2" placeholder="Contoh: Angka 12 menit diperbaiki menjadi 14 menit."></textarea></div>
      <p class="galat-bidang" role="alert" id="c-galat"></p>
      <button class="tombol tombol--garis tombol--rapat" type="button" data-aksi="koreksi-naskah" data-id="${esc(n.id)}">Tambahkan catatan koreksi</button>`;
  } else if (n.status === 'Menulis' && n.penulisId === a.id) {
    aksi = `<button class="tombol tombol--kuning" type="button" data-aksi="buka-tulis" data-id="${esc(n.id)}">Lanjutkan menulis</button>`;
  } else if (n.status === 'Terbit' && n.slug) {
    aksi = `<a class="tombol tombol--kuning" href="${ke('/baca/')}?id=${encodeURIComponent(n.slug)}">Lihat di situs</a>`;
  } else {
    aksi = `<p class="kecil">Tahap ${esc(NAMA_STATUS[n.status])}: menunggu ${n.status === 'Disunting' ? 'editor' : n.status === 'Cek pembina' ? 'pembina' : 'penulis'}.</p>`;
  }
  const bolehKeluar = tinjauPenuh ? '#/tinjau' : '#/naskah';
  return `<section class="lihat">
    <header class="ed__kepala"><a class="tautan-kembali" href="${bolehKeluar}">← ${tinjauPenuh ? 'Perlu ditinjau' : 'Naskah saya'}</a>${stat(n.status)}</header>
    <div class="ed__badan">
      <div class="lihat__naskah">${artikelHtml(n, 'h2')}</div>
      <aside class="ed__samping">
        <h2 class="studio-h3">Tindakan</h2>${aksi}
        <h2 class="studio-h3" style="margin-top:28px">Daftar periksa</h2>
        <ul class="periksa" role="list">${hasil.map((p) => `<li class="periksa__butir" data-ok="${p.ok ? 'ya' : 'tidak'}" data-wajib="${p.wajib ? 'ya' : 'tidak'}"><span class="periksa__tanda" aria-hidden="true">${p.ok ? '✓' : p.wajib ? '○' : '·'}</span><span><b>${esc(p.nama)}</b>${p.ok ? '' : `<small>${esc(p.saran)}</small>`}</span></li>`).join('')}</ul>
        <h2 class="studio-h3" style="margin-top:28px">Riwayat</h2>${catatan}
      </aside>
    </div></section>`;
}

/* ------------------------------------------------------------------ aksi --- */

function formatTeks(ta: HTMLTextAreaElement, fmt: string) {
  const { selectionStart: a, selectionEnd: b, value } = ta;
  const pilih = value.slice(a, b);
  const awalBaris = value.lastIndexOf('\n', a - 1) + 1;
  let akhir = value.indexOf('\n', b);
  if (akhir < 0) akhir = value.length;
  const bungkus = (m: string, bawaan: string) => {
    const t = pilih || bawaan;
    ta.setRangeText(`${m}${t}${m}`, a, b, 'select');
    ta.setSelectionRange(a + m.length, a + m.length + t.length);
  };
  const awalan = (fn: (i: number) => string) => {
    const blok = value.slice(awalBaris, akhir).split('\n').map((l, i) => fn(i) + l.replace(/^(#{1,3}\s+|[-*]\s+|\d+\.\s+|>\s?)/, '')).join('\n');
    ta.setRangeText(blok, awalBaris, akhir, 'select');
  };
  if (fmt === 'b') bungkus('**', 'teks tebal');
  else if (fmt === 'i') bungkus('*', 'teks miring');
  else if (fmt === 'h2') awalan(() => '## ');
  else if (fmt === 'ul') awalan(() => '- ');
  else if (fmt === 'ol') awalan((i) => `${i + 1}. `);
  else if (fmt === 'q') awalan(() => '> ');
  else if (fmt === 'a') {
    const t = pilih || 'teks tautan';
    ta.setRangeText(`[${t}](https://)`, a, b, 'end');
  }
  ta.focus();
  ta.dispatchEvent(new Event('input', { bubbles: true }));
}

function klik(e: Event) {
  // Router halaman (ClientRouter) mencegat tautan #/..., jadi tautan rute ditangani di sini.
  const tautan = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="#/"]');
  if (tautan && akar?.contains(tautan) && !(e as MouseEvent).metaKey && !(e as MouseEvent).ctrlKey) {
    e.preventDefault();
    return pergi(tautan.getAttribute('href')!);
  }
  const el = (e.target as HTMLElement).closest<HTMLElement>('[data-aksi]');
  if (!el || !akar?.contains(el)) return;
  const aksi = el.dataset.aksi!;
  const a = S.sesi();
  const id = el.dataset.id ?? '';
  const baca = (sel: string) => (akar!.querySelector<HTMLTextAreaElement>(sel)?.value ?? '').trim();

  if (aksi === 'masuk-cepat') { S.masukSebagai(id); pesanMasuk = ''; return pergi('#/' + (S.sesi()?.peran === 'anggota' ? 'naskah' : 'tinjau')); }
  if (aksi === 'keluar') { S.keluar(); pergi('#/'); toast('Kamu sudah keluar.'); return; }
  if (aksi === 'reset') { if (confirm('Kembalikan semua data demo ke awal? Naskah dan akun yang kamu buat akan hilang.')) { S.reset(); pergi('#/'); toast('Data demo dikembalikan ke awal.'); } return; }
  if (!a) return;

  if (aksi === 'baru') {
    const r = S.naskahBaru(a);
    if (!r.ok) return toast(r.galat, true);
    return pergi(`#/tulis/${r.data.id}`);
  }
  if (aksi === 'buka-tulis') return pergi(`#/tulis/${id}`);
  if (aksi === 'hapus') {
    if (!confirm('Hapus draf ini? Ini tidak bisa dibatalkan.')) return;
    const r = S.hapusNaskah(id, a);
    toast(r.ok ? 'Draf dihapus.' : r.galat, !r.ok);
    return tampil();
  }
  if (aksi === 'terima') {
    const r = S.terimaPendaftar(Number(id), a);
    if (!r.ok) return toast(r.galat, true);
    toast(`Akun dibuat. Nama: ${r.data.nama}. Kode masuk: ${r.data.kode}. Sampaikan ke yang bersangkutan.`);
    const t = document.getElementById('studio-toast');
    if (t) { clearTimeout(toastTimer); toastTimer = window.setTimeout(() => (t.dataset.tampil = 'tidak'), 15000); }
    return tampil();
  }
  if (aksi === 'tolak') {
    const r = S.tolakPendaftar(Number(id), a);
    toast(r.ok ? 'Pendaftar ditandai tidak lanjut. Kontaknya dikosongkan.' : r.galat, !r.ok);
    return tampil();
  }
  if (aksi === 'baris') {
    const r = S.ubahStatusBaris(el.dataset.tabel as S.Tabel, Number(id), el.dataset.status!, a);
    toast(r.ok ? 'Status diperbarui.' : r.galat, !r.ok);
    return tampil();
  }
  if (aksi === 'tinjau') {
    const kind = el.dataset.tinjau as S.AksiTinjau;
    const r = S.tinjau(id, kind, baca('#c-catatan'), a);
    if (!r.ok) { const g = akar.querySelector('#c-galat'); if (g) g.textContent = r.galat; return toast(r.galat, true); }
    toast({ kembalikan: 'Dikembalikan ke penulis dengan catatanmu.', teruskan: 'Diteruskan ke pembina.', terbitkan: 'Berita terbit dan sudah tampil di situs.', turunkan: 'Berita diturunkan dari situs.' }[kind]);
    return pergi(kind === 'terbitkan' || kind === 'turunkan' || kind === 'teruskan' || kind === 'kembalikan' ? '#/tinjau' : '#/lihat/' + id);
  }
  if (aksi === 'koreksi-naskah') {
    const r = S.tambahKoreksiNaskah(id, baca('#c-koreksi'), a);
    if (!r.ok) { const g = akar.querySelector('#c-galat'); if (g) g.textContent = r.galat; return toast(r.galat, true); }
    toast('Catatan koreksi ditambahkan dan tampil di berita.');
    return tampil();
  }

  // Aksi editor
  const root = akar.querySelector<HTMLElement>('.ed');
  if (!root) return;
  const form = root.querySelector<HTMLFormElement>('#ed-form')!;
  if (aksi === 'mode') {
    const mode = el.dataset.mode!;
    simpanSekarang(root);
    root.dataset.mode = mode;
    root.querySelectorAll<HTMLElement>('[data-aksi=mode]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
    const pr = root.querySelector<HTMLElement>('#ed-pratinjau')!;
    pr.hidden = mode !== 'pratinjau';
    form.hidden = mode === 'pratinjau';
    if (mode === 'pratinjau') pr.innerHTML = artikelHtml(S.ambil(root.dataset.id!)!, 'h2');
    return;
  }
  if (aksi === 'fmt') return formatTeks(form.querySelector<HTMLTextAreaElement>('#e-isi')!, el.dataset.fmt!);
  if (aksi === 'tambah-sumber') {
    simpanSekarang(root);
    const n = S.ambil(root.dataset.id!)!;
    S.simpanNaskah(n.id, { sumber: [...n.sumber, { nama: '', jabatan: '' }] }, a);
    root.querySelector('#e-sumber')!.innerHTML = S.ambil(n.id)!.sumber.map((s, i) => barisSumber(s.nama, s.jabatan ?? '', i)).join('');
    const baris = root.querySelectorAll<HTMLInputElement>('#e-sumber [name=s-nama]');
    baris[baris.length - 1]?.focus();
    return pasangEditor();
  }
  if (aksi === 'hapus-sumber') {
    simpanSekarang(root);
    const n = S.ambil(root.dataset.id!)!;
    const sisa = n.sumber.filter((_, i) => i !== Number(el.dataset.i));
    S.simpanNaskah(n.id, { sumber: sisa.length ? sisa : [{ nama: '', jabatan: '' }] }, a);
    root.querySelector('#e-sumber')!.innerHTML = S.ambil(n.id)!.sumber.map((s, i) => barisSumber(s.nama, s.jabatan ?? '', i)).join('');
    return pasangEditor();
  }
  if (aksi === 'hapus-foto') {
    const n = S.ambil(root.dataset.id!)!;
    S.simpanNaskah(n.id, { foto: null }, a);
    root.querySelector('#e-foto')!.innerHTML = bagianFoto(null);
    return pasangEditor();
  }
  if (aksi === 'kirim') {
    simpanSekarang(root);
    const r = S.kirimNaskah(root.dataset.id!, a);
    if (!r.ok) return toast(r.galat, true);
    toast('Naskah terkirim ke editor. Kamu akan melihat catatannya di sini.');
    return pergi('#/naskah');
  }
}

function ketik(e: Event) {
  const root = akar?.querySelector<HTMLElement>('.ed');
  if (!root || !(e.target as HTMLElement).closest('#ed-form')) return;
  const form = root.querySelector<HTMLFormElement>('#ed-form')!;
  const n = S.ambil(root.dataset.id!);
  if (!n) return;
  segarkanPeriksa(root, bacaForm(form, n.foto ?? null));
  const t = root.querySelector('#tersimpan');
  if (t) t.textContent = 'Menyimpan…';
  clearTimeout(simpanTimer);
  simpanTimer = window.setTimeout(() => simpanSekarang(root), 500);
}

async function berkasDipilih(e: Event) {
  const input = e.target as HTMLInputElement;
  if (input.id !== 'e-berkas' || !input.files?.[0]) return;
  const root = akar!.querySelector<HTMLElement>('.ed')!;
  const file = input.files[0];
  if (file.size > 15 * 1024 * 1024) return toast('Foto terlalu besar (maksimal 15 MB).', true);
  try {
    const src = await kecilkan(file);
    const r = S.simpanNaskah(root.dataset.id!, { foto: { src, alt: '', kredit: '', izin: '' } }, S.sesi());
    if (!r.ok) return toast(r.galat, true);
    root.querySelector('#e-foto')!.innerHTML = bagianFoto(r.data.foto ?? null);
    pasangEditor();
    toast('Foto dipasang. Isi teks alternatif, kredit, dan izinnya.');
  } catch {
    toast('Foto tidak bisa dibaca. Coba berkas JPG atau PNG lain.', true);
  }
}

function kirimForm(e: Event) {
  const f = (e.target as HTMLElement).closest<HTMLFormElement>('form[data-form=masuk]');
  if (!f) return;
  e.preventDefault();
  const d = new FormData(f);
  const r = S.masuk(String(d.get('nama') ?? ''), String(d.get('kode') ?? ''));
  if (!r.ok) {
    pesanMasuk = r.galat;
    const g = akar?.querySelector('#m-galat');
    if (g) g.textContent = r.galat;
    return;
  }
  pesanMasuk = '';
  toast(`Selamat datang, ${r.data.nama}.`);
  pergi('#/' + (r.data.peran === 'anggota' ? 'naskah' : 'tinjau'));
}

function mulai() {
  akar = document.getElementById('studio-isi');
  if (!akar || akar.dataset.siap) return;
  akar.dataset.siap = '1';
  akar.addEventListener('click', klik);
  akar.addEventListener('input', ketik);
  akar.addEventListener('change', (e) => { void berkasDipilih(e); ketik(e); });
  akar.addEventListener('submit', kirimForm);
  const ubahHash = () => {
    if (!document.getElementById('studio-isi')) return;
    if (akar!.childElementCount > 0 && !akar!.querySelector('[data-memuat]') && location.hash === hashTerakhir) return;
    tampil();
    if (akar!.querySelector('.ed')) pasangEditor();
  };
  window.addEventListener('hashchange', ubahHash);
  window.addEventListener('popstate', ubahHash);
  document.addEventListener('astro:before-swap', () => { window.removeEventListener('hashchange', ubahHash); window.removeEventListener('popstate', ubahHash); }, { once: true });
  ubahHash();
}

document.addEventListener('astro:page-load', mulai);
