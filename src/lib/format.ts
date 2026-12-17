const tgl = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const tglPendek = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

export const tanggalPanjang = (d: Date) => tgl.format(d);
export const tanggalPendek = (d: Date) => tglPendek.format(d);
export const tanggalIso = (d: Date) => d.toISOString().slice(0, 10);
