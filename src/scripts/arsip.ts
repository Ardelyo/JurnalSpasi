import { ke } from '../lib/tautan';
/**
 * Arsip: filter rubrik + pencarian. Tanpa JavaScript, semua berita tetap tampil dan chip menjadi tautan.
 * Dengan JavaScript: pencarian teks penuh lewat indeks Pagefind (dimuat hanya saat pembaca mengetik),
 * dan bila indeks belum ada (mis. saat `astro dev`) jatuh ke pencarian judul sederhana.
 */
const PER_MUAT = 12;
const norm = (u: string) => u.replace(/index\.html$/, '').replace(/\/?$/, '/');

type Pagefind = {
  init?: () => Promise<void>;
  search: (q: string) => Promise<{ results: { data: () => Promise<{ url: string }> }[] }>;
};

function pasang() {
  const akar = document.querySelector<HTMLElement>('[data-arsip]');
  if (!akar || akar.dataset.siap) return;
  akar.dataset.siap = '1';

  const daftar = akar.querySelector<HTMLUListElement>('#arsip-daftar')!;
  const baris = Array.from(daftar.children) as HTMLLIElement[];
  const urutAsli = new Map(baris.map((li, i) => [li, i]));
  const form = akar.querySelector<HTMLFormElement>('[data-cari-form]')!;
  const input = form.querySelector<HTMLInputElement>('input')!;
  const info = akar.querySelector<HTMLElement>('[data-info]')!;
  const muat = akar.querySelector<HTMLElement>('[data-muat]')!;
  const chip = Array.from(akar.querySelectorAll<HTMLAnchorElement>('[data-filter-rubrik]'));

  form.style.display = '';
  let rubrik = '';
  let batas = PER_MUAT;
  let pf: Pagefind | null | undefined;

  const param = new URLSearchParams(location.search);
  rubrik = param.get('rubrik') ?? '';
  if (!chip.some((c) => c.dataset.filterRubrik === rubrik)) rubrik = '';
  input.value = (param.get('q') ?? '').slice(0, 80);

  async function pagefind(): Promise<Pagefind | null> {
    if (pf !== undefined) return pf;
    try {
      const url = ke('/pagefind/pagefind.js');
      pf = (await import(/* @vite-ignore */ url)) as Pagefind;
      await pf.init?.();
    } catch {
      pf = null;
    }
    return pf;
  }

  async function urutanPf(q: string): Promise<string[] | null> {
    const mesin = await pagefind();
    if (!mesin) return null;
    const { results } = await mesin.search(q);
    const data = await Promise.all(results.slice(0, 60).map((r) => r.data()));
    return data.map((d) => norm(d.url));
  }

  async function terapkan() {
    const q = input.value.trim().toLowerCase();
    let cocok = baris.filter((li) => !rubrik || li.dataset.rubrik === rubrik);
    let urutan: string[] | null = null;

    if (q.length >= 2) {
      urutan = await urutanPf(q);
      if (urutan) {
        const peta = urutan;
        cocok = cocok.filter((li) => peta.includes(norm(li.dataset.url ?? '')));
        cocok.sort((a, b) => peta.indexOf(norm(a.dataset.url ?? '')) - peta.indexOf(norm(b.dataset.url ?? '')));
      } else {
        cocok = cocok.filter((li) => (li.dataset.teks ?? '').includes(q));
      }
    } else {
      cocok.sort((a, b) => urutAsli.get(a)! - urutAsli.get(b)!);
    }

    baris.forEach((li) => (li.hidden = true));
    cocok.forEach((li, i) => {
      li.hidden = i >= batas;
      daftar.append(li);
    });
    muat.hidden = cocok.length <= batas;

    chip.forEach((c) => c.setAttribute('aria-current', String((c.dataset.filterRubrik ?? '') === rubrik)));
    if (cocok.length === 0) info.textContent = 'Tidak ada tulisan yang cocok. Coba kata lain, atau pilih Semua.';
    else if (q || rubrik) info.textContent = `${cocok.length} tulisan ditemukan.`;
    else info.textContent = '';

    const baru = new URLSearchParams();
    if (rubrik) baru.set('rubrik', rubrik);
    if (input.value.trim()) baru.set('q', input.value.trim());
    history.replaceState(history.state, '', baru.size ? `?${baru}` : location.pathname);
  }

  chip.forEach((c) =>
    c.addEventListener('click', (e) => {
      e.preventDefault();
      rubrik = c.dataset.filterRubrik ?? '';
      batas = PER_MUAT;
      terapkan();
    }),
  );
  let tunda: ReturnType<typeof setTimeout>;
  input.addEventListener('input', () => {
    clearTimeout(tunda);
    tunda = setTimeout(() => {
      batas = PER_MUAT;
      terapkan();
    }, 180);
  });
  muat.querySelector('button')!.addEventListener('click', () => {
    batas += PER_MUAT;
    terapkan();
  });

  terapkan();
}

document.addEventListener('astro:page-load', pasang);
