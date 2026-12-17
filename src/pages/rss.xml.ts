import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { situs } from '../config';
import { semuaBerita } from '../lib/berita';
import { ke } from '../lib/tautan';
import { rubrik } from '../lib/rubrik';

export async function GET(context: APIContext) {
  // Tulisan contoh tidak ikut RSS.
  const daftar = (await semuaBerita()).filter((b) => !b.data.contoh);
  return rss({
    title: situs.nama,
    description: situs.deskripsi,
    site: context.site!,
    customData: '<language>id-ID</language>',
    items: daftar.slice(0, 30).map((b) => ({
      title: b.data.judul,
      description: b.data.ringkasan,
      pubDate: b.data.tanggal,
      link: ke(`/berita/${b.id}/`),
      categories: [rubrik[b.data.rubrik].nama],
      // Nama panggilan saja; RSS wajib memuat surel di <author>, jadi memakai dc:creator.
      customData: `<dc:creator>${b.data.penulis}</dc:creator>`,
    })),
    xmlns: { dc: 'http://purl.org/dc/elements/1.1/' },
  });
}
