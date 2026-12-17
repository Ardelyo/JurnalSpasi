import { ke } from './tautan';
import { getCollection, type CollectionEntry } from 'astro:content';
import type { RubrikId } from './rubrik';

export type Berita = CollectionEntry<'berita'>;

/** Semua berita terbit, terbaru dulu. */
export async function semuaBerita(): Promise<Berita[]> {
  const daftar = await getCollection('berita');
  return daftar.sort((a, b) => +b.data.tanggal - +a.data.tanggal || a.id.localeCompare(b.id));
}

export async function beritaRubrik(id: RubrikId) {
  return (await semuaBerita()).filter((b) => b.data.rubrik === id);
}

/** "Baca juga": rubrik yang sama dulu, lalu yang terbaru. */
export async function bacaJuga(b: Berita, n = 3) {
  const lain = (await semuaBerita()).filter((x) => x.id !== b.id);
  const sama = lain.filter((x) => x.data.rubrik === b.data.rubrik);
  const sisa = lain.filter((x) => x.data.rubrik !== b.data.rubrik);
  return [...sama, ...sisa].slice(0, n);
}

export const tautanBerita = (b: Berita) => ke(`/berita/${b.id}/`);

/** Jumlah berita per halaman di /berita/. */
export const PER_HALAMAN = 10;
