/** /baca/?id=<slug>: tampilkan satu berita yang diterbitkan lewat Studio demo. */
import { ke } from '../lib/tautan';

async function tampil() {
  const isi = document.getElementById('baca-isi');
  const judul = document.getElementById('baca-judul');
  if (!isi || !judul) return;
  const [S, A] = await Promise.all([import('./demo/store.ts'), import('./demo/artikel.ts')]);
  const id = new URLSearchParams(location.search).get('id') ?? '';
  const n = S.naskahTerbit().find((x) => x.slug === id || x.id === id);
  if (!n) {
    judul.textContent = 'Berita tidak ditemukan';
    isi.innerHTML = `<p class="kosong">Berita ini belum terbit atau sudah diturunkan. Data demo hanya ada di peramban tempat berita ditulis.</p>`;
    document.title = 'Berita tidak ditemukan · Jurnal SPASI';
    return;
  }
  judul.textContent = n.judul;
  document.title = `${n.judul} · Jurnal SPASI`;
  isi.innerHTML = A.artikelHtml(n, null);
  const k = document.getElementById('baca-koreksi') as HTMLAnchorElement | null;
  if (k) k.href = `${ke('/koreksi/')}?berita=${encodeURIComponent(n.slug ?? n.id)}`;
}

document.addEventListener('astro:page-load', () => void tampil());
