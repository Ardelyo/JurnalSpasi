/**
 * Perilaku global yang ringan: menu seluler, footer "spasi", pemutar yang dimuat saat diklik,
 * dan sapuan kuning antarhalaman. Tidak ada pustaka animasi: semuanya CSS + beberapa baris ini.
 */
const kurangiGerak = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function pasangMenu() {
  const dlg = document.getElementById('menu-seluler') as HTMLDialogElement | null;
  const panel = dlg?.querySelector<HTMLElement>('.menu__panel');
  if (!dlg || !panel || dlg.dataset.siap) return;
  dlg.dataset.siap = '1';

  const buka = () => {
    if (!dlg.open) dlg.showModal();
  };
  // Tutup dengan gerak turun; tanpa gerak (atau bila animasi tak jalan) langsung tutup.
  const tutup = () => {
    if (!dlg.open || dlg.dataset.menutup) return;
    if (kurangiGerak()) return dlg.close();
    dlg.dataset.menutup = '1';
    const selesai = () => {
      panel.removeEventListener('animationend', selesai);
      delete dlg.dataset.menutup;
      if (dlg.open) dlg.close();
    };
    panel.addEventListener('animationend', selesai);
    setTimeout(selesai, 400);
  };

  document.querySelector('[data-buka-menu]')?.addEventListener('click', buka);
  dlg.querySelectorAll('[data-tutup-menu]').forEach((t) => t.addEventListener('click', tutup));
  // Klik di luar panel (di latar gelap) menutup; tautan menutup seketika karena halaman berganti.
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) tutup();
  });
  dlg.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => dlg.close()));
  dlg.addEventListener('cancel', (e) => {
    e.preventDefault();
    tutup();
  });
  // Layar melebar (putar HP, ubah ukuran jendela): menu seluler tidak dipakai lagi.
  window.matchMedia('(min-width: 860px)').addEventListener('change', (e) => e.matches && dlg.close());

  // Tarik pegangan ke bawah untuk menutup; lepas cepat atau cukup jauh = tutup, selain itu kembali.
  const pegangan = dlg.querySelector<HTMLElement>('.menu__pegangan');
  if (!pegangan) return;
  let awalY = 0;
  let awalT = 0;
  let geser = 0;
  let tarik = false;
  pegangan.addEventListener('pointerdown', (e) => {
    tarik = true;
    awalY = e.clientY;
    awalT = e.timeStamp;
    geser = 0;
    pegangan.setPointerCapture(e.pointerId);
    panel.style.transition = 'none';
  });
  pegangan.addEventListener('pointermove', (e) => {
    if (!tarik) return;
    geser = Math.max(0, e.clientY - awalY);
    panel.style.transform = `translateY(${geser}px)`;
  });
  const lepas = (e: PointerEvent) => {
    if (!tarik) return;
    tarik = false;
    const kecepatan = geser / Math.max(1, e.timeStamp - awalT);
    if (geser < 6) {
      panel.style.cssText = '';
      return tutup();
    }
    const tutupSaja = geser > 110 || kecepatan > 0.6;
    panel.style.transition = `transform ${tutupSaja ? 200 : 320}ms ${tutupSaja ? 'cubic-bezier(0.5,0,0.75,0)' : 'cubic-bezier(0.2,0.8,0.2,1)'}`;
    panel.style.transform = tutupSaja ? 'translateY(100%)' : 'none';
    setTimeout(() => {
      panel.style.cssText = '';
      if (tutupSaja) dlg.close();
    }, tutupSaja ? 210 : 330);
  };
  pegangan.addEventListener('pointerup', lepas);
  pegangan.addEventListener('pointercancel', lepas);
}

let pengamatKaki: IntersectionObserver | undefined;
function pasangKaki() {
  pengamatKaki?.disconnect();
  const kaki = document.querySelector<HTMLElement>('.kaki');
  if (!kaki || kurangiGerak()) return;
  kaki.classList.add('kaki--pantau');
  pengamatKaki = new IntersectionObserver(
    ([e]) => {
      if (e.isIntersecting) {
        kaki.classList.add('kaki--terlihat');
        pengamatKaki?.disconnect();
      }
    },
    { threshold: 0.3 },
  );
  pengamatKaki.observe(kaki);
}

function pasangEmbed() {
  document.querySelectorAll<HTMLButtonElement>('.embed__muat').forEach((tombol) => {
    tombol.addEventListener(
      'click',
      () => {
        const iframe = document.createElement('iframe');
        iframe.src = tombol.dataset.src ?? '';
        iframe.title = tombol.dataset.judul ?? 'Pemutar';
        iframe.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
        iframe.allowFullscreen = true;
        iframe.referrerPolicy = 'strict-origin-when-cross-origin';
        tombol.replaceWith(iframe);
        iframe.focus();
      },
      { once: true },
    );
  });
}


// ---- muncul saat digulir -------------------------------------------------------
// Hanya elemen yang masih di bawah layar yang disembunyikan; yang sudah terlihat tidak berkedip.
const SASARAN_MUNCUL = [
  '.kisi-kartu > *',
  '.ubin-rubrik > *',
  '.meja > *',
  '.proses > *',
  '.janji > *',
  '.tahap > *',
  '.nilai > *',
  '.tanya__daftar > *',
  '.kosong-poster',
].join(',');
let pengamatMuncul: IntersectionObserver | undefined;
function pasangMuncul() {
  pengamatMuncul?.disconnect();
  if (kurangiGerak() || !('IntersectionObserver' in window)) return;
  const batas = window.innerHeight * 0.92;
  const sasaran = [...document.querySelectorAll<HTMLElement>(SASARAN_MUNCUL)].filter(
    (e) => e.getBoundingClientRect().top > batas,
  );
  if (!sasaran.length) return;
  pengamatMuncul = new IntersectionObserver(
    (entri) => {
      // Berurutan menurut letak di halaman, tertunda per baris agar terasa mengalir.
      const muncul = entri.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top || a.boundingClientRect.left - b.boundingClientRect.left);
      muncul.forEach((e, i) => {
        const el = e.target as HTMLElement;
        el.style.setProperty('--j', String(Math.min(i, 5)));
        el.classList.add('muncul--tampil');
        pengamatMuncul?.unobserve(el);
        const bersih = (ev: TransitionEvent) => {
          if (ev.target !== el || ev.propertyName !== 'translate') return;
          el.removeEventListener('transitionend', bersih);
          el.classList.remove('muncul', 'muncul--tampil');
          el.style.removeProperty('--j');
        };
        el.addEventListener('transitionend', bersih);
      });
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0.1 },
  );
  sasaran.forEach((e) => {
    e.classList.add('muncul');
    pengamatMuncul!.observe(e);
  });
}

// ---- sapuan kuning: menutup layar, ganti halaman, lalu terbuka lagi ----------
const sapu = document.createElement('div');
sapu.className = 'sapu';
sapu.setAttribute('aria-hidden', 'true');
document.documentElement.append(sapu);

const tunggu = (ms: number) => new Promise((r) => setTimeout(r, ms));

document.addEventListener('astro:before-preparation', (e) => {
  if (kurangiGerak()) return;
  const ev = e as Event & { loader: () => Promise<void> };
  const muatAsli = ev.loader;
  ev.loader = async () => {
    sapu.dataset.fase = 'masuk';
    await Promise.all([muatAsli(), tunggu(260)]);
  };
});

document.addEventListener('astro:after-swap', () => {
  if (sapu.dataset.fase !== 'masuk') return;
  sapu.dataset.fase = 'keluar';
  window.scrollTo({ top: 0, behavior: 'instant' });
  setTimeout(() => (sapu.dataset.fase = ''), 300);
});

document.addEventListener('astro:page-load', () => {
  // Jaga-jaga bila navigasi gagal dan sapuan tertinggal.
  if (sapu.dataset.fase === 'masuk') sapu.dataset.fase = '';
  pasangMenu();
  pasangKaki();
  pasangEmbed();
  pasangMuncul();
});
