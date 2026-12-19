// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize';

const site = process.env.SITE_URL || 'https://jurnalspasi.pages.dev';
// Sub-path hanya dipakai di GitHub Pages (mis. "/jurnalspasi"). Domain sendiri: kosongkan.
const base = process.env.BASE_PATH || '/';

// Isi berita tidak boleh memuat HTML bebas (rencana, bagian Teknis).
// Hanya elemen teks dasar yang lolos; skrip, iframe, dan gaya sebaris dibuang.
const skemaAman = {
  ...defaultSchema,
  tagNames: [
    'p', 'br', 'strong', 'em', 'a', 'ul', 'ol', 'li', 'blockquote',
    'h2', 'h3', 'hr', 'code', 'pre', 'img', 'figure', 'figcaption',
  ],
  attributes: {
    a: ['href', 'title'],
    img: ['src', 'alt', 'title', 'width', 'height'],
    '*': [],
  },
  protocols: { href: ['http', 'https', 'mailto'], src: ['http', 'https'] },
  clobberPrefix: '',
};

export default defineConfig({
  site,
  base,
  trailingSlash: 'always',
  // Halaman statis kecil: ambil tautan yang terlihat lebih dulu supaya pindah halaman terasa seketika.
  prefetch: { prefetchAll: true, defaultStrategy: 'viewport' },
  build: { format: 'directory' },
  devToolbar: { enabled: false },
  integrations: [
    sitemap({
      // Halaman contoh dan galat tidak masuk peta situs.
      filter: (halaman) => !halaman.includes('/404') && !halaman.includes('/contoh-') && !halaman.includes('/studio') && !halaman.includes('/baca'),
    }),
  ],
  markdown: {
    rehypePlugins: [[rehypeSanitize, skemaAman]],
    smartypants: true,
  },
  image: { layout: 'constrained' },
});
