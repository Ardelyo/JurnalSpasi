/** HTML satu naskah, dipakai di pratinjau Studio dan di halaman /baca/. Semua isi pengguna di-escape. */
import { mdKeHtml } from './md.ts';
import { rubrik, type RubrikId } from '../../lib/rubrik';
import { hitungKata } from '../../lib/aturan.ts';
import type { Naskah } from './store.ts';

export const esc = (s: unknown) =>
  String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

export const tanggal = (iso?: string) =>
  iso ? new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(iso)) : '';

export const tanggalPendek = (iso?: string) =>
  iso ? new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(iso)) : '';

/** Data URL foto hanya boleh gambar; yang lain dibuang. */
const srcAman = (s: string) => (/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(s) ? s : '');

export function artikelHtml(n: Naskah, judulTag: 'h1' | 'h2' | null = 'h2'): string {
  const r = rubrik[n.rubrik as RubrikId];
  const menit = Math.max(1, Math.round(hitungKata(n.isi || '') / 200));
  const tgl = n.terbit ? tanggal(n.terbit) : 'Belum terbit';
  const foto = n.foto && srcAman(n.foto.src)
    ? `<figure class="baca-foto"><img src="${srcAman(n.foto.src)}" alt="${esc(n.foto.alt)}" /><figcaption>${esc(n.foto.alt)} Foto: ${esc(n.foto.kredit)}.</figcaption></figure>`
    : '';
  const sumber = (n.sumber ?? []).filter((s) => s.nama.trim());
  const koreksi = n.koreksi?.length
    ? `<aside class="baca-koreksi" aria-label="Catatan koreksi"><h2>Catatan koreksi</h2><ul>${n.koreksi
        .map((k) => `<li><time datetime="${esc(k.tanggal)}">${esc(tanggal(k.tanggal))}</time> ${esc(k.catatan)}</li>`)
        .join('')}</ul></aside>`
    : '';
  const T = judulTag;
  return `<article class="baca-artikel">
  <header class="baca-kepala">
    <p class="baca-stiker">
      ${r ? `<span class="stiker stiker--${r.id} stiker--lurus stiker--kecil">${esc(r.nama)}</span>` : '<span class="stiker stiker--putih stiker--lurus stiker--kecil">Rubrik belum dipilih</span>'}
      ${n.pertanyaan ? `<span class="stiker stiker--kuning stiker--lurus stiker--kecil">Kamu nanya: ${esc(n.pertanyaan)}</span>` : ''}
    </p>
    ${T ? `<${T} class="baca-judul">${esc(n.judul) || '(Judul belum ditulis)'}</${T}>` : ''}
    ${n.ringkasan ? `<p class="baca-ringkasan">${esc(n.ringkasan)}</p>` : ''}
    <p class="baca-meta">Oleh ${esc(n.penulis)} · ${esc(tgl)} · ${menit} menit baca</p>
  </header>
  ${foto}
  <div class="baca-isi">${mdKeHtml(n.isi || '') || '<p class="kosong">Isi berita belum ditulis.</p>'}</div>
  ${sumber.length ? `<aside class="baca-sumber" aria-label="Sumber"><h2>Sumber</h2><ul>${sumber.map((s) => `<li><b>${esc(s.nama)}</b>${s.jabatan ? `, ${esc(s.jabatan)}` : ''}</li>`).join('')}</ul></aside>` : ''}
  ${koreksi}
</article>`;
}
