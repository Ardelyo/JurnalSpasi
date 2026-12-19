/**
 * Penyaji Markdown kecil dan AMAN untuk isi naskah di Studio dan halaman /baca/.
 * Semua teks di-escape lebih dulu; hanya elemen dasar yang dihasilkan, tautan hanya http(s)/mailto.
 * Mendukung: ## ### judul, - daftar, 1. daftar bernomor, > kutipan, --- garis, **tebal**, *miring*, [teks](url).
 */
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function inline(s: string): string {
  let t = esc(s);
  t = t.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+|mailto:[^\s)]+)\)/g, (_m, teks, url) => `<a href="${url.replace(/&amp;/g, '&amp;')}" rel="noopener noreferrer">${teks}</a>`);
  t = t.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  t = t.replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, '$1<em>$2</em>');
  return t;
}

export function mdKeHtml(md: string): string {
  const baris = md.replace(/\r\n?/g, '\n').split('\n');
  const keluar: string[] = [];
  let i = 0;
  while (i < baris.length) {
    const b = baris[i];
    if (!b.trim()) { i++; continue; }
    let m: RegExpMatchArray | null;
    if ((m = b.match(/^(#{1,3})\s+(.+)$/))) {
      keluar.push(`<h${m[1].length === 1 ? 2 : m[1].length}>${inline(m[2])}</h${m[1].length === 1 ? 2 : m[1].length}>`); i++; continue;
    }
    if (/^---+\s*$/.test(b)) { keluar.push('<hr>'); i++; continue; }
    if (/^>\s?/.test(b)) {
      const q: string[] = [];
      while (i < baris.length && /^>\s?/.test(baris[i])) q.push(baris[i++].replace(/^>\s?/, ''));
      keluar.push(`<blockquote><p>${inline(q.join(' '))}</p></blockquote>`); continue;
    }
    if (/^\s*[-*]\s+/.test(b)) {
      const li: string[] = [];
      while (i < baris.length && /^\s*[-*]\s+/.test(baris[i])) li.push(`<li>${inline(baris[i++].replace(/^\s*[-*]\s+/, ''))}</li>`);
      keluar.push(`<ul>${li.join('')}</ul>`); continue;
    }
    if (/^\s*\d+\.\s+/.test(b)) {
      const li: string[] = [];
      while (i < baris.length && /^\s*\d+\.\s+/.test(baris[i])) li.push(`<li>${inline(baris[i++].replace(/^\s*\d+\.\s+/, ''))}</li>`);
      keluar.push(`<ol>${li.join('')}</ol>`); continue;
    }
    const p: string[] = [];
    while (i < baris.length && baris[i].trim() && !/^(#{1,3}\s|>\s?|---+\s*$|\s*[-*]\s+|\s*\d+\.\s+)/.test(baris[i])) p.push(baris[i++]);
    keluar.push(`<p>${inline(p.join(' '))}</p>`);
  }
  return keluar.join('\n');
}
