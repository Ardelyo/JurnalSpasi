/**
 * Mode demo: tampilkan berita yang diterbitkan lewat Studio (localStorage) di beranda dan /berita/.
 * Sengaja kecil: hanya memuat store bila ada penanda demo dan ada tempat untuk menampilkannya.
 */
import { ke } from '../lib/tautan';
import { rubrik, type RubrikId } from '../lib/rubrik';

async function isi() {
  const tempat = document.querySelector<HTMLElement>('[data-demo-terbit]');
  if (!tempat || !document.querySelector('meta[name=spasi-demo]')) return;
  const [S, A] = await Promise.all([import('./demo/store.ts'), import('./demo/artikel.ts')]);
  const daftar = S.naskahTerbit().slice(0, 6);
  const ul = tempat.querySelector<HTMLElement>('[data-demo-daftar]')!;
  ul.innerHTML = daftar
    .map((n) => `<li><a class="demo-kartu" href="${ke('/baca/')}?id=${encodeURIComponent(n.slug ?? n.id)}">
      <span class="stiker stiker--${A.esc(n.rubrik)} stiker--kecil stiker--lurus" style="justify-self:start">${A.esc(rubrik[n.rubrik as RubrikId]?.nama ?? n.rubrik)}</span>
      <h3>${A.esc(n.judul)}</h3><p>${A.esc(n.ringkasan)}</p>
      <span class="kecil">Oleh ${A.esc(n.penulis)} · ${A.esc(A.tanggal(n.terbit))}</span></a></li>`)
    .join('');
  tempat.hidden = daftar.length === 0;
}

document.addEventListener('astro:page-load', () => void isi());
window.addEventListener('demo:berubah', () => void isi());
