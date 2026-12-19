/**
 * Formulir OPREC dan koreksi. Mengirim satu baris ke Supabase lewat REST dengan kunci "anon".
 * Aturan di basis data (supabase/migrations/0001_formulir.sql) membuat kunci itu hanya bisa MENGIRIM:
 * tidak ada yang bisa membaca data dari browser.
 *
 * Perlindungan spam tanpa teka-teki gambar: kolom jebakan, jeda minimal, dan batas kiriman per alamat di basis data.
 */
const JEDA_MINIMAL_MS = 2500;

function pesan(el: Element | null, teks: string) {
  if (el) el.textContent = teks;
}

function kosongkanGalat(form: HTMLFormElement) {
  form.querySelectorAll('[aria-invalid]').forEach((e) => e.removeAttribute('aria-invalid'));
  form.querySelectorAll('.galat-bidang').forEach((e) => (e.textContent = ''));
}

/** Kembalikan kontrol pertama yang tidak valid (dan tandai), atau null. */
function validasi(form: HTMLFormElement): HTMLElement | null {
  kosongkanGalat(form);
  let pertama: HTMLElement | null = null;

  const tandai = (kontrol: HTMLElement, teks: string, galatId?: string) => {
    kontrol.setAttribute('aria-invalid', 'true');
    const galat = galatId ? form.querySelector(`#${galatId}`) : kontrol.closest('.bidang')?.querySelector('.galat-bidang');
    pesan(galat ?? null, teks);
    if (galat?.id) kontrol.setAttribute('aria-describedby', galat.id);
    pertama ??= kontrol;
  };

  form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>('input, textarea, select').forEach((k) => {
    if (k.closest('.jebakan') || k.type === 'hidden' || k.type === 'radio') return;
    if (k.disabled || !k.required) return;
    const kosong = k instanceof HTMLInputElement && k.type === 'checkbox' ? !k.checked : !k.value.trim();
    if (kosong) tandai(k, k.dataset.galat ?? 'Bagian ini perlu diisi.');
    else if (!(k instanceof HTMLSelectElement) && k.minLength > 0 && k.value.trim().length < k.minLength) tandai(k, k.dataset.galat ?? `Tulis minimal ${k.minLength} huruf.`);
  });

  form.querySelectorAll<HTMLFieldSetElement>('fieldset[data-grup-wajib]').forEach((grup) => {
    const radios = grup.querySelectorAll<HTMLInputElement>('input[type=radio]');
    if (![...radios].some((r) => r.checked)) tandai(radios[0], grup.dataset.galat ?? 'Pilih salah satu dulu, ya.');
  });
  return pertama;
}

async function kirim(form: HTMLFormElement, ev: SubmitEvent) {
  ev.preventDefault();
  const status = form.querySelector<HTMLElement>('[data-status]');
  const tombol = form.querySelector<HTMLButtonElement>('button[type=submit]')!;
  const ig = form.dataset.ig ?? 'jurnal_spasi20';

  const salah = validasi(form);
  if (salah) {
    status && (status.textContent = '');
    status?.removeAttribute('data-status-jenis');
    salah.focus();
    return;
  }

  const data = new FormData(form);
  const tampilkanSukses = () => {
    const tpl = form.querySelector<HTMLTemplateElement>('template[data-sukses]');
    if (!tpl) return;
    const node = tpl.content.firstElementChild!.cloneNode(true) as HTMLElement;
    // Pesan sukses menyesuaikan jenis permintaan dan ada tidaknya kontak, supaya orang tahu apa yang terjadi berikutnya.
    node.dataset.jenis = form.dataset.jenis ?? '';
    node.dataset.kontak = String(data.get('kontak') ?? '').trim() ? 'ada' : 'kosong';
    form.replaceWith(node);
    node.focus();
  };

  // Jebakan spam: manusia tidak melihat kolom ini; robot mengisinya. Jawab "berhasil" tanpa mengirim apa pun.
  const mulai = Number(data.get('mulai') ?? 0);
  if (String(data.get('situs_web') ?? '') !== '') {
    tampilkanSukses();
    return;
  }

  const url = form.dataset.url;
  const kunci = form.dataset.key;
  const tabel = form.dataset.tabel;
  const galat = (teks: string) => {
    if (!status) return;
    status.dataset.status = 'galat';
    status.textContent = teks;
  };
  const modeDemo = !!document.querySelector('meta[name=spasi-demo]');
  if ((!url || !kunci) && tabel && modeDemo) {
    const isi: Record<string, unknown> = {};
    form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>('[name]').forEach((k) => {
      if (k.name === 'situs_web' || k.name === 'mulai' || k.disabled) return;
      if (k instanceof HTMLInputElement && k.type === 'radio') {
        if (k.checked) isi[k.name] = k.value;
      } else if (k instanceof HTMLInputElement && k.type === 'checkbox') isi[k.name] = k.checked;
      else isi[k.name] = k.value.trim() || null;
    });
    const demo = await import('./demo/store.ts');
    const hasil = demo.tambahBaris(tabel as 'oprec' | 'koreksi' | 'pertanyaan', isi);
    if (hasil.ok) tampilkanSukses();
    else galat(hasil.galat);
    return;
  }
  if (!url || !kunci || !tabel) {
    galat(`Formulir belum tersambung. Sementara, kirim lewat DM Instagram @${ig}.`);
    return;
  }

  // Bangun isi: semua bidang bernama, kecuali jebakan dan penanda waktu.
  const isi: Record<string, string | boolean | null> = {};
  form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>('[name]').forEach((k) => {
    if (k.name === 'situs_web' || k.name === 'mulai' || k.disabled) return;
    if (k instanceof HTMLInputElement && k.type === 'radio') {
      if (k.checked) isi[k.name] = k.value;
    } else if (k instanceof HTMLInputElement && k.type === 'checkbox') {
      isi[k.name] = k.checked;
    } else {
      isi[k.name] = k.value.trim() || null;
    }
  });

  tombol.disabled = true;
  tombol.setAttribute('aria-disabled', 'true');
  status && (status.removeAttribute('data-status'), (status.textContent = 'Mengirim…'));

  // Pengisian otomatis peramban bisa selesai sangat cepat: tunggu sisa jeda, jangan membuang kiriman orang sungguhan.
  const sisa = JEDA_MINIMAL_MS - (Date.now() - mulai);
  if (sisa > 0) await new Promise((r) => setTimeout(r, sisa));

  try {
    const res = await fetch(`${url.replace(/\/$/, '')}/rest/v1/${tabel}`, {
      method: 'POST',
      headers: {
        apikey: kunci,
        Authorization: `Bearer ${kunci}`,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify(isi),
    });
    if (res.ok) {
      tampilkanSukses();
      return;
    }
    const badan = await res.text().catch(() => '');
    if (badan.includes('batas_kiriman')) galat('Kamu sudah mengirim beberapa kali hari ini. Coba lagi besok, atau DM kami di Instagram.');
    else galat(`Belum terkirim. Cek isianmu lalu coba lagi, atau DM @${ig}.`);
  } catch {
    galat(`Belum terkirim. Cek koneksimu lalu coba lagi, atau DM @${ig}.`);
  } finally {
    tombol.disabled = false;
    tombol.removeAttribute('aria-disabled');
  }
}

/** Formulir koreksi: ubah label dan wajib-isi menurut jenis permintaan, dan isi tautan dari ?berita=. */
function pasangKoreksi(form: HTMLFormElement) {
  const radios = form.querySelectorAll<HTMLInputElement>('input[name=jenis]');
  const penjelasan = form.querySelector<HTMLTextAreaElement>('[name=penjelasan]');
  const terapkan = () => {
    const jenis = [...radios].find((r) => r.checked)?.value ?? '';
    form.dataset.jenis = jenis;
    if (penjelasan) penjelasan.required = jenis !== 'hapus';
  };
  radios.forEach((r) => r.addEventListener('change', terapkan));

  const param = new URLSearchParams(location.search);
  const slug = param.get('berita') ?? '';
  const kolom = form.querySelector<HTMLInputElement>('[name=berita]');
  if (kolom && /^[a-z0-9-]{3,120}$/.test(slug) && !kolom.value) kolom.value = `${location.origin}/berita/${slug}/`;
  const jenis = param.get('jenis');
  if (jenis) radios.forEach((r) => (r.checked = r.value === jenis));
  terapkan();
}

/** Penghitung sisa huruf untuk kolom ber-`data-hitung`. Pembaca layar tidak diberi pengumuman tiap ketikan (hanya teks biasa). */
function pasangPenghitung(form: HTMLFormElement) {
  form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('[data-hitung]').forEach((k) => {
    const maks = Number(k.getAttribute('maxlength') ?? 0);
    const keluaran = k.closest('.bidang')?.querySelector<HTMLElement>('[data-sisa]');
    if (!maks || !keluaran) return;
    const perbarui = () => {
      const sisa = maks - k.value.length;
      keluaran.textContent = `${sisa} huruf lagi`;
      keluaran.dataset.hampirHabis = sisa <= 20 ? 'ya' : 'tidak';
    };
    k.addEventListener('input', perbarui);
    perbarui();
  });
}

function pasang() {
  document.querySelectorAll<HTMLFormElement>('form[data-formulir]').forEach((form) => {
    if (form.dataset.siap) return;
    form.dataset.siap = '1';
    const stempel = document.createElement('input');
    stempel.type = 'hidden';
    stempel.name = 'mulai';
    stempel.value = String(Date.now());
    form.append(stempel);
    form.addEventListener('submit', (e) => kirim(form, e as SubmitEvent));
    if (form.dataset.formulir === 'koreksi') pasangKoreksi(form);
    pasangPenghitung(form);
  });
}

document.addEventListener('astro:page-load', pasang);
