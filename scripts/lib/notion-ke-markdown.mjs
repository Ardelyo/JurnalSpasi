/**
 * Fungsi murni untuk mengubah halaman Notion menjadi berkas Markdown berita.
 * Tidak memanggil jaringan, jadi bisa diuji (tests/notion-ke-markdown.test.mjs).
 *
 * Properti basis data Notion yang dibaca (nama persis, huruf besar-kecil berpengaruh):
 *   Judul (title) · Slug (teks) · Rubrik (select) · Penulis (teks) · Tanggal (date) · Ringkasan (teks)
 *   Foto (files) · Alt (teks) · Kredit (teks) · Izin foto (select: tanpa-wajah | izin-tertulis)
 *   Sumber (teks, satu per baris: "Nama | Jabatan") · Koreksi (teks, satu per baris: "2026-11-22 | catatan")
 *   Embed (url) · Pertanyaan (teks, opsional, 4-34 karakter) · Status (select; hanya "Siap terbit" yang ditarik)
 *   Catatan sistem (teks): DITULIS oleh skrip, bukan dibaca; berisi hasil pemeriksaan untuk penulis.
 */

const RUBRIK = ['pelajar', 'duluh', 'video', 'podcast', 'karya', 'news'];

const teksBiasa = (rt = []) => rt.map((t) => t.plain_text ?? '').join('');

/** Escape karakter yang bisa jadi HTML atau Markdown tak sengaja. Isi berita tidak boleh membawa HTML mentah. */
export function lolos(s) {
  return String(s).replace(/[\\`*_{}[\]<>#+!|]/g, (c) => '\\' + c).replace(/&/g, '&amp;');
}

/** Rich text Notion -> Markdown inline (tebal, miring, kode, tautan). */
export function inline(rt = []) {
  return rt
    .map((t) => {
      let s = t.plain_text ?? '';
      if (t.annotations?.code) {
        s = '`' + s.replace(/`/g, "'") + '`';
      } else {
        s = lolos(s);
        if (t.annotations?.bold) s = `**${s}**`;
        if (t.annotations?.italic) s = `*${s}*`;
      }
      const href = t.href && /^https?:\/\//i.test(t.href) ? t.href : '';
      if (href) s = `[${s}](${href.replace(/\)/g, '%29')})`;
      return s;
    })
    .join('');
}

/** Daftar blok Notion (sudah lengkap dengan `children` bila ada) -> Markdown. */
export function blokKeMarkdown(blok = [], dalam = 0) {
  const out = [];
  let noUrut = 0;
  for (const b of blok) {
    const t = b.type;
    const isi = b[t]?.rich_text ? inline(b[t].rich_text) : '';
    if (t !== 'numbered_list_item') noUrut = 0;
    const anak = b.children?.length ? blokKeMarkdown(b.children, dalam + 1) : '';
    const indent = '  '.repeat(dalam);
    switch (t) {
      case 'paragraph':
        if (isi.trim()) out.push(isi);
        break;
      // Isi berita memakai h2/h3; judul halaman ada di properti Judul. Heading 1 diturunkan jadi h2.
      case 'heading_1':
      case 'heading_2':
        out.push(`## ${isi}`);
        break;
      case 'heading_3':
        out.push(`### ${isi}`);
        break;
      case 'bulleted_list_item':
        out.push(`${indent}- ${isi}` + (anak ? '\n' + anak : ''));
        break;
      case 'numbered_list_item':
        noUrut += 1;
        out.push(`${indent}${noUrut}. ${isi}` + (anak ? '\n' + anak : ''));
        break;
      case 'quote':
        out.push(isi.split('\n').map((l) => `> ${l}`).join('\n'));
        break;
      case 'divider':
        out.push('---');
        break;
      case 'code':
        out.push('```\n' + teksBiasa(b.code.rich_text).replace(/```/g, "'''") + '\n```');
        break;
      case 'callout':
        out.push(`> ${isi}`);
        break;
      // Gambar di dalam isi belum didukung: foto berita lewat properti Foto agar alt dan izin selalu terisi.
      case 'image':
        break;
      default:
        break; // tipe lain (embed, tabel, dsb.) dilewati; lihat docs/PANDUAN-SERAH-TERIMA.md
    }
  }
  // Baris daftar berurutan dirapatkan; blok lain dipisah baris kosong.
  return out.reduce((s, x, i) => {
    if (i === 0) return x;
    const jenis = (l) => (/^\s*- /.test(l) ? 'b' : /^\s*\d+\. /.test(l) ? 'n' : '');
    const daftar = jenis(x) !== '' && jenis(x) === jenis(out[i - 1]);
    return s + (daftar ? '\n' : '\n\n') + x;
  }, '');
}

/** Slug aman untuk nama berkas dan URL. */
export function buatSlug(s) {
  return String(s)
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

const prop = (page, nama) => page.properties?.[nama];
const teks = (page, nama) => {
  const p = prop(page, nama);
  if (!p) return '';
  if (p.title) return teksBiasa(p.title).trim();
  if (p.rich_text) return teksBiasa(p.rich_text).trim();
  if (p.select) return (p.select?.name ?? '').trim();
  if (p.url) return (p.url ?? '').trim();
  if (p.date) return p.date?.start ?? '';
  return '';
};

export function jenisEmbed(url) {
  if (/(^|\.)youtube(-nocookie)?\.com|youtu\.be/i.test(url)) return 'youtube';
  if (/open\.spotify\.com/i.test(url)) return 'spotify';
  if (/instagram\.com/i.test(url)) return 'instagram';
  return null;
}

/**
 * Halaman Notion -> { slug, frontmatter, galat[] }.
 * `galat` berisi masalah yang menghalangi terbit; skrip berhenti untuk halaman itu dan menjelaskan alasannya,
 * jadi aturan redaksi (dua sumber, alt foto, izin foto, judul <= 65) ditegur sebelum build, bukan sesudahnya.
 */
export function halamanKeFrontmatter(page) {
  const galat = [];
  const judul = teks(page, 'Judul');
  const rubrik = teks(page, 'Rubrik').toLowerCase();
  const slug = buatSlug(teks(page, 'Slug') || judul);
  if (!judul) galat.push('Judul kosong.');
  else if (judul.length < 8) galat.push(`Judul ${judul.length} karakter; minimal 8.`);
  if (judul.length > 65) galat.push(`Judul ${judul.length} karakter; maksimal 65.`);
  if (!RUBRIK.includes(rubrik)) galat.push(`Rubrik "${rubrik}" tidak dikenal. Pilih salah satu: ${RUBRIK.join(', ')}.`);
  if (!slug) galat.push('Slug kosong.');

  const sumber = teks(page, 'Sumber')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const [nama, ...sisa] = l.split('|');
      return { nama: nama.trim(), ...(sisa.join('|').trim() ? { jabatan: sisa.join('|').trim() } : {}) };
    });
  if (sumber.length < 2) galat.push('Berita wajib punya minimal dua sumber (satu per baris di kolom Sumber).');
  if (sumber.some((x) => x.nama.length < 2)) galat.push('Ada sumber tanpa nama. Format tiap baris: Nama | Jabatan.');

  const koreksi = teks(page, 'Koreksi')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const [tgl, ...sisa] = l.split('|');
      return { tanggal: tgl.trim(), catatan: sisa.join('|').trim() };
    });
  for (const k of koreksi) if (!/^\d{4}-\d{2}-\d{2}$/.test(k.tanggal) || k.catatan.length < 5) galat.push(`Baris koreksi tidak valid: "${k.tanggal}|${k.catatan}". Format: 2026-11-22 | catatan.`);

  const fm = {
    judul,
    rubrik,
    penulis: teks(page, 'Penulis'),
    tanggal: teks(page, 'Tanggal').slice(0, 10),
    ringkasan: teks(page, 'Ringkasan'),
    sumber,
    koreksi,
  };
  if (fm.penulis.length < 2 || fm.penulis.length > 30) galat.push('Penulis harus 2-30 karakter (pakai nama panggilan).');
  if (!fm.tanggal || Number.isNaN(Date.parse(fm.tanggal))) galat.push('Tanggal kosong atau tidak valid.');
  if (fm.ringkasan.length < 20 || fm.ringkasan.length > 220) galat.push(`Ringkasan ${fm.ringkasan.length} karakter; harus 20-220.`);

  const pertanyaan = teks(page, 'Pertanyaan');
  if (pertanyaan) {
    if (pertanyaan.length < 4 || pertanyaan.length > 34) galat.push(`Pertanyaan ${pertanyaan.length} karakter; harus 4-34 (tampil di stiker).`);
    else fm.pertanyaan = pertanyaan;
  }

  const files = prop(page, 'Foto')?.files ?? [];
  const foto = files[0];
  const izin = teks(page, 'Izin foto');
  if (foto) {
    const alt = teks(page, 'Alt');
    if (alt.length < 8) galat.push('Foto wajib punya teks alternatif (kolom Alt, minimal 8 karakter).');
    if (!['tanpa-wajah', 'izin-tertulis'].includes(izin)) galat.push('Foto wajib punya Izin foto: tanpa-wajah atau izin-tertulis.');
    fm.foto = { alt, kredit: teks(page, 'Kredit'), _unduh: foto.file?.url ?? foto.external?.url ?? '' };
    fm.izinFoto = izin;
    if (fm.foto.kredit.length < 2) galat.push('Foto wajib punya Kredit.');
  }

  const embedUrl = teks(page, 'Embed');
  if (embedUrl) {
    const jenis = jenisEmbed(embedUrl);
    if (!jenis) galat.push(`Embed tidak dikenal: ${embedUrl}. Didukung: YouTube, Spotify, Instagram.`);
    else fm.embed = { jenis, url: embedUrl };
  }
  return { slug, frontmatter: fm, galat };
}

/** Objek -> YAML sederhana. String ditulis sebagai JSON (YAML yang sah), jadi tanda kutip dan titik dua aman. */
export function keYaml(v, dalam = 0) {
  const pad = '  '.repeat(dalam);
  if (Array.isArray(v)) {
    if (!v.length) return '[]';
    return v
      .map((x) => {
        if (x && typeof x === 'object') {
          const baris = keYaml(x, dalam + 1).split('\n');
          return `\n${pad}- ${baris[0].trimStart()}` + (baris.length > 1 ? '\n' + baris.slice(1).join('\n') : '');
        }
        return `\n${pad}- ${JSON.stringify(x)}`;
      })
      .join('');
  }
  if (v && typeof v === 'object') {
    return Object.entries(v)
      .filter(([k, x]) => x !== undefined && x !== '' && !k.startsWith('_'))
      .map(([k, x]) => {
        const nilai = keYaml(x, dalam + 1);
        return typeof x === 'object' && x !== null && !(Array.isArray(x) && !x.length) ? `${pad}${k}:${nilai.startsWith('\n') ? nilai : '\n' + nilai}` : `${pad}${k}: ${nilai}`;
      })
      .join('\n');
  }
  return JSON.stringify(v);
}

export function buatBerkas(frontmatter, badan, pathFoto) {
  const fm = structuredClone(frontmatter);
  if (fm.foto && pathFoto) fm.foto.src = pathFoto;
  return `---\n${keYaml(fm)}\n---\n\n${badan.trim()}\n`;
}
