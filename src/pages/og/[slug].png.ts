import type { APIRoute } from 'astro';
import { semuaBerita } from '../../lib/berita';
import { rubrik } from '../../lib/rubrik';
import { gambarPratinjau } from '../../lib/og';

export async function getStaticPaths() {
  const semua = await semuaBerita();
  return semua.map((b) => ({ params: { slug: b.id }, props: { judul: b.data.judul, r: b.data.rubrik } }));
}

export const GET: APIRoute = async ({ props }) => {
  const png = await gambarPratinjau(props.judul, props.r, rubrik[props.r as keyof typeof rubrik].nama);
  return new Response(png, { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=31536000, immutable' } });
};
