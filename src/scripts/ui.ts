/**
 * Perilaku global yang ringan: menu seluler, footer "spasi", pemutar yang dimuat saat diklik,
 * dan sapuan kuning antarhalaman. Tidak ada pustaka animasi: semuanya CSS + beberapa baris ini.
 */
const kurangiGerak = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function pasangMenu() {
  const dlg = document.getElementById('menu-seluler') as HTMLDialogElement | null;
  if (!dlg) return;
  document.querySelector('[data-buka-menu]')?.addEventListener('click', () => dlg.showModal());
  document.querySelector('[data-tutup-menu]')?.addEventListener('click', () => dlg.close());
  // Klik di luar panel (di latar gelap) juga menutup.
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) dlg.close();
  });
  dlg.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => dlg.close()));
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
    await Promise.all([muatAsli(), tunggu(300)]);
  };
});

document.addEventListener('astro:after-swap', () => {
  if (sapu.dataset.fase !== 'masuk') return;
  sapu.dataset.fase = 'keluar';
  window.scrollTo(0, 0);
  setTimeout(() => (sapu.dataset.fase = ''), 320);
});

document.addEventListener('astro:page-load', () => {
  // Jaga-jaga bila navigasi gagal dan sapuan tertinggal.
  if (sapu.dataset.fase === 'masuk') sapu.dataset.fase = '';
  pasangMenu();
  pasangKaki();
  pasangEmbed();
});
