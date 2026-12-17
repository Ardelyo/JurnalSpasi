import type { APIRoute } from 'astro';
import { gambarPratinjau } from '../../lib/og';

export const GET: APIRoute = async () => {
  const png = await gambarPratinjau('Kamu nanya, kami liput.');
  return new Response(png, { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=86400' } });
};
