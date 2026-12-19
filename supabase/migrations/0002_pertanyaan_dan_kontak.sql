-- Jurnal SPASI, Fase 2: halaman /tanya/ dan kontak opsional di OPREC.
-- Jalankan SETELAH 0001_formulir.sql (Supabase > SQL Editor > tempel > Run). Aman dijalankan ulang.
--
-- Prinsip yang sama dengan 0001: pengunjung (peran "anon") hanya boleh MENAMBAH baris, isi dibatasi di basis
-- data, IP tidak disimpan (hanya sidik harian), dan data dihapus saat tidak lagi dibutuhkan.

-- ------------------------------------------------------------ OPREC: kontak ---
-- Opsional. Hanya untuk memberi kabar seleksi; dikosongkan begitu pendaftar diterima atau tidak lanjut.
alter table public.oprec add column if not exists kontak text check (char_length(kontak) <= 100);
grant insert (kontak) on public.oprec to anon;

-- ------------------------------------------------------------ pertanyaan ---
create table if not exists public.pertanyaan (
  id           bigint generated always as identity primary key,
  dibuat_pada  timestamptz not null default now(),
  pertanyaan   text not null check (char_length(btrim(pertanyaan)) between 4 and 140),
  rubrik       text check (rubrik in ('pelajar', 'duluh', 'video', 'podcast', 'karya', 'news')),
  kontak       text check (char_length(kontak) <= 100),
  status       text not null default 'baru' check (status in ('baru', 'dipertimbangkan', 'diliput', 'tidak_diliput')),
  ip_hash      text
);

alter table public.pertanyaan enable row level security;
revoke all on public.pertanyaan from anon, authenticated;
grant insert (pertanyaan, rubrik, kontak) on public.pertanyaan to anon;

drop policy if exists "pengunjung boleh mengirim" on public.pertanyaan;
create policy "pengunjung boleh mengirim" on public.pertanyaan for insert to anon with check (true);
-- Tidak ada kebijakan select/update/delete untuk anon: pengunjung tidak bisa membaca apa pun.

-- Batas kiriman per alamat per hari memakai fungsi dari 0001 (5 untuk tabel selain oprec).
drop trigger if exists batasi_pertanyaan on public.pertanyaan;
create trigger batasi_pertanyaan before insert on public.pertanyaan for each row execute function privat.batasi_kiriman();
create index if not exists pertanyaan_ip_waktu on public.pertanyaan (ip_hash, dibuat_pada);

-- ------------------------------------------------------ penghapusan data ---
-- Menggantikan fungsi di 0001. Aturan:
--   * pendaftar OPREC: dihapus `hari` hari setelah dinyatakan diterima atau tidak lanjut; kontaknya dikosongkan
--     segera setelah status itu (kontak hanya untuk memberi kabar seleksi);
--   * kontak koreksi: dikosongkan begitu selesai atau ditolak;
--   * pertanyaan: dihapus begitu sudah diliput atau tidak diliput, atau paling lama 90 hari setelah dikirim.
-- Angka 30 dan 90 harus sama dengan src/config.ts (oprec.hapusSetelahHari, tanya.simpanHari) dan halaman Kebijakan.
-- Jalankan manual:   select public.hapus_data_lama();     (atau jadwalkan dengan pg_cron)
create or replace function public.hapus_data_lama(hari int default 30, hari_pertanyaan int default 90) returns int
language plpgsql security definer set search_path = '' as $$
declare n int; m int; k int; p int;
begin
  update public.oprec set kontak = null where kontak is not null and status in ('diterima', 'tidak_lanjut');
  get diagnostics k = row_count;
  delete from public.oprec where dibuat_pada < now() - make_interval(days => hari) and status in ('diterima', 'tidak_lanjut');
  get diagnostics n = row_count;
  update public.koreksi set kontak = null where kontak is not null and status in ('selesai', 'ditolak');
  get diagnostics m = row_count;
  delete from public.pertanyaan
    where status in ('diliput', 'tidak_diliput') or dibuat_pada < now() - make_interval(days => hari_pertanyaan);
  get diagnostics p = row_count;
  return k + n + m + p;
end $$;
revoke all on function public.hapus_data_lama(int, int) from public, anon, authenticated;
-- Versi lama (satu argumen) dari 0001 dibuang agar tidak ada dua fungsi bernama sama.
drop function if exists public.hapus_data_lama(int);
