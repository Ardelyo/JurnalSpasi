import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';
import { RUBRIK_ID } from './lib/rubrik';

/**
 * Aturan redaksi yang ditegakkan oleh build: berita yang melanggar tidak akan terbit.
 *  - judul maksimal 65 karakter
 *  - minimal dua sumber
 *  - foto wajib teks alternatif dan keterangan izin
 *  - penulis memakai nama panggilan (dicek manual; skema hanya membatasi panjang)
 */
const berita = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/berita' }),
  schema: ({ image }) =>
    z
      .object({
        judul: z.string().min(8).max(65, 'Judul maksimal 65 karakter.'),
        rubrik: z.enum(RUBRIK_ID),
        penulis: z.string().min(2).max(30),
        tanggal: z.coerce.date(),
        ringkasan: z.string().min(20).max(220),
        /** Pertanyaan pembaca yang memicu liputan ini ("Kamu nanya, kami liput"). Tampil sebagai stiker. */
        pertanyaan: z.string().min(4).max(34).optional(),
        foto: z
          .object({
            src: image(),
            alt: z.string().min(8, 'Teks alternatif foto wajib diisi.'),
            kredit: z.string().min(2),
          })
          .optional(),
        izinFoto: z.enum(['tanpa-wajah', 'izin-tertulis']).optional(),
        sumber: z
          .array(z.object({ nama: z.string().min(2), jabatan: z.string().optional() }))
          .min(2, 'Berita wajib punya minimal dua sumber.'),
        koreksi: z
          .array(z.object({ tanggal: z.coerce.date(), catatan: z.string().min(5) }))
          .default([]),
        embed: z
          .object({ jenis: z.enum(['youtube', 'spotify', 'instagram']), url: z.string().url() })
          .optional(),
        /** Tulisan contoh untuk menguji tampilan. Tidak diindeks dan menggagalkan build:rilis. */
        contoh: z.boolean().default(false),
      })
      .refine((d) => !d.foto || d.izinFoto, {
        message: 'Foto wajib punya izinFoto: "tanpa-wajah" atau "izin-tertulis".',
        path: ['izinFoto'],
      }),
});

export const collections = { berita };
