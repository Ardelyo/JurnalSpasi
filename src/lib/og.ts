import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import sharp from 'sharp';

/**
 * Gambar pratinjau tautan 1200 x 630, judul otomatis (brand book, halaman "Di media sosial").
 * Foto langit + biru multiply 72%, judul kuning bayangan navy, stiker rubrik, kamera dari tepi.
 */
const akar = process.cwd();
const aset = (...p: string[]) => join(akar, ...p);
const warnaRubrik: Record<string, { bg: string; teks: string }> = {
  pelajar: { bg: '#8FD13F', teks: '#1B2540' },
  duluh: { bg: '#FFD84D', teks: '#1B2540' },
  video: { bg: '#F2453D', teks: '#1B2540' },
  podcast: { bg: '#B565E8', teks: '#1B2540' },
  karya: { bg: '#F0149B', teks: '#FFFFFF' },
  news: { bg: '#22C3F0', teks: '#1B2540' },
};

let cache: { latar: string; kamera: string; logo: string; font900: Buffer; font800: Buffer } | undefined;

async function siapkan() {
  if (cache) return cache;
  const biru = await sharp({ create: { width: 1200, height: 630, channels: 4, background: { r: 21, g: 96, b: 214, alpha: 0.72 } } })
    .png()
    .toBuffer();
  const latar = await sharp(aset('src/assets/foto/langit.jpg'))
    .resize(1200, 630, { fit: 'cover', position: 'centre' })
    .composite([{ input: biru, blend: 'multiply' }])
    .jpeg({ quality: 82 })
    .toBuffer();
  const kamera = await sharp(aset('src/assets/foto/kamera.png')).resize({ width: 520 }).png().toBuffer();
  const logo = readFileSync(aset('src/assets/logo/spasi-di-langit.svg'));
  cache = {
    latar: `data:image/jpeg;base64,${latar.toString('base64')}`,
    kamera: `data:image/png;base64,${kamera.toString('base64')}`,
    logo: `data:image/svg+xml;base64,${logo.toString('base64')}`,
    font900: readFileSync(aset('node_modules/@fontsource/gabarito/files/gabarito-latin-900-normal.woff')),
    font800: readFileSync(aset('node_modules/@fontsource/gabarito/files/gabarito-latin-800-normal.woff')),
  };
  return cache;
}

export async function gambarPratinjau(judul: string, rubrikId?: string, namaRubrik?: string): Promise<Uint8Array> {
  const a = await siapkan();
  const ukuran = judul.length > 46 ? 72 : judul.length > 28 ? 88 : 108;
  const stiker = rubrikId ? warnaRubrik[rubrikId] : undefined;

  const pohon = {
    type: 'div',
    props: {
      style: { width: 1200, height: 630, display: 'flex', position: 'relative', fontFamily: 'Gabarito' },
      children: [
        { type: 'img', props: { src: a.latar, width: 1200, height: 630, style: { position: 'absolute', left: 0, top: 0 } } },
        { type: 'img', props: { src: a.kamera, width: 520, style: { position: 'absolute', right: -40, bottom: -40 } } },
        { type: 'img', props: { src: a.logo, width: 168, height: 53, style: { position: 'absolute', left: 64, top: 52 } } },
        stiker && namaRubrik
          ? {
              type: 'div',
              props: {
                style: {
                  position: 'absolute', left: 64, top: 150, display: 'flex', padding: '8px 26px',
                  background: stiker.bg, color: stiker.teks, fontSize: 34, fontWeight: 800,
                  transform: 'rotate(-4deg) skewX(-7deg)',
                },
                children: namaRubrik,
              },
            }
          : null,
        {
          type: 'div',
          props: {
            style: {
              position: 'absolute', left: 64, top: stiker ? 232 : 190, width: 780, display: 'flex',
              color: '#FFD84D', fontSize: ukuran, fontWeight: 900, lineHeight: 0.98, letterSpacing: -ukuran * 0.04,
              textShadow: '0 5px 0 #1B2540',
            },
            children: judul,
          },
        },
      ].filter(Boolean),
    },
  };

  const svg = await satori(pohon as never, {
    width: 1200,
    height: 630,
    fonts: [
      { name: 'Gabarito', data: a.font900, weight: 900, style: 'normal' },
      { name: 'Gabarito', data: a.font800, weight: 800, style: 'normal' },
    ],
  });
  return new Resvg(svg, { fitTo: { mode: 'width', value: 1200 } }).render().asPng();
}
