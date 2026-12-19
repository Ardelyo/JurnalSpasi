import type { APIContext } from 'astro';

export function GET({ site }: APIContext) {
  const isi = ['User-agent: *', 'Allow: /', 'Disallow: /studio/', 'Disallow: /baca/', '', `Sitemap: ${new URL('sitemap-index.xml', site).href}`, ''].join('\n');
  return new Response(isi, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
