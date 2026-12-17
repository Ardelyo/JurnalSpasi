/**
 * Semua tautan internal lewat sini supaya situs bisa dipasang di domain sendiri
 * (base "/") maupun di sub-path, misalnya GitHub Pages ("/jurnalspasi/").
 */
const dasar = import.meta.env.BASE_URL.replace(/\/$/, '');

export const ke = (jalur: string): string =>
  jalur.startsWith('/') && !jalur.startsWith('//') ? dasar + jalur : jalur;

/** Jalur halaman tanpa base, untuk membandingkan dengan tautan navigasi. */
export const tanpaDasar = (jalur: string): string =>
  dasar && jalur.startsWith(dasar) ? jalur.slice(dasar.length) || '/' : jalur;
