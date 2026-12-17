-- Jurnal SPASI: dua formulir publik (OPREC dan koreksi).
--
-- Prinsip:
--   1. Pengunjung (peran "anon") hanya boleh MENAMBAH baris. Tidak bisa membaca, mengubah, atau menghapus.
--   2. Isi dibatasi di basis data (CHECK), bukan hanya di peramban.
--   3. Satu alamat IP dibatasi jumlah kirimannya per hari. IP tidak disimpan; yang disimpan hanya
--      sidik (hash) yang berubah tiap hari, jadi tidak bisa dipakai melacak orang dari hari ke hari.
--   4. Data pendaftar dihapus setelah seleksi (lihat fungsi hapus_data_lama di bawah).
--
-- Cara pakai: buka Supabase > SQL Editor > tempel seluruh berkas ini > Run.
-- Dua orang pemegang akses (pembina dan pemimpin redaksi) saja yang boleh membaca tabel ini.

create schema if not exists privat;
revoke all on schema privat from public, anon, authenticated;

-- Garam acak untuk sidik IP. Dibuat sekali, tidak pernah keluar dari basis data.
create table if not exists privat.garam (id int primary key default 1 check (id = 1), nilai text not null);
insert into privat.garam (nilai) values (gen_random_uuid()::text) on conflict do nothing;
revoke all on privat.garam from public, anon, authenticated;

-- ---------------------------------------------------------------- tabel ---

create table if not exists public.oprec (
  id               bigint generated always as identity primary key,
  dibuat_pada      timestamptz not null default now(),
  nama_panggilan   text not null check (char_length(btrim(nama_panggilan)) between 1 and 40),
  kelas            text not null check (char_length(btrim(kelas)) between 1 and 10),
  meja             text not null check (meja in ('Reporter', 'Foto dan video', 'Desain', 'Podcast', 'Mading')),
  alasan           text not null check (char_length(btrim(alasan)) between 1 and 600),
  izin_orang_tua   boolean not null check (izin_orang_tua is true),
  status           text not null default 'baru' check (status in ('baru', 'dihubungi', 'diterima', 'tidak_lanjut')),
  ip_hash          text
);

create table if not exists public.koreksi (
  id               bigint generated always as identity primary key,
  dibuat_pada      timestamptz not null default now(),
  jenis            text not null default 'koreksi' check (jenis in ('koreksi', 'hapus', 'hak_jawab')),
  berita           text not null check (char_length(btrim(berita)) between 1 and 300),
  peran            text check (peran in ('pembaca', 'orang_tua', 'siswa', 'narasumber')),
  penjelasan       text check (char_length(penjelasan) <= 1500),
  kontak           text check (char_length(kontak) <= 100),
  status           text not null default 'baru' check (status in ('baru', 'diproses', 'selesai', 'ditolak')),
  ip_hash          text,
  -- Koreksi dan hak jawab wajib dijelaskan; permintaan hapus boleh tanpa penjelasan.
  constraint penjelasan_wajib check (jenis = 'hapus' or char_length(btrim(coalesce(penjelasan, ''))) > 0)
);

-- ------------------------------------------------------- batas kiriman ---

create or replace function privat.sidik_ip() returns text
language plpgsql stable security definer set search_path = '' as $$
declare
  header json;
  ip text;
begin
  begin
    header := current_setting('request.headers', true)::json;
  exception when others then
    header := null;
  end;
  ip := coalesce(header->>'cf-connecting-ip', split_part(coalesce(header->>'x-forwarded-for', ''), ',', 1), 'tak-dikenal');
  return encode(
    sha256(convert_to(ip || '|' || current_date::text || '|' || (select nilai from privat.garam), 'utf8')),
    'hex'
  );
end $$;

-- Batas per alamat per hari. Ubah angkanya di sini bila perlu.
create or replace function privat.batasi_kiriman() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  batas constant int := case tg_table_name when 'oprec' then 3 else 5 end;
  jumlah int;
begin
  new.ip_hash := privat.sidik_ip();
  execute format(
    'select count(*) from public.%I where ip_hash = $1 and dibuat_pada > now() - interval ''1 day''', tg_table_name
  ) into jumlah using new.ip_hash;
  if jumlah >= batas then
    raise exception 'batas_kiriman' using errcode = 'P0001', hint = 'Terlalu banyak kiriman dari alamat yang sama hari ini.';
  end if;
  return new;
end $$;

drop trigger if exists batasi_oprec on public.oprec;
create trigger batasi_oprec before insert on public.oprec for each row execute function privat.batasi_kiriman();
drop trigger if exists batasi_koreksi on public.koreksi;
create trigger batasi_koreksi before insert on public.koreksi for each row execute function privat.batasi_kiriman();

-- ------------------------------------------------------------ akses (RLS) ---

alter table public.oprec   enable row level security;
alter table public.koreksi enable row level security;

revoke all on public.oprec, public.koreksi from anon, authenticated;
grant insert (nama_panggilan, kelas, meja, alasan, izin_orang_tua) on public.oprec   to anon;
grant insert (jenis, berita, peran, penjelasan, kontak)            on public.koreksi to anon;

drop policy if exists "pengunjung boleh mengirim" on public.oprec;
create policy "pengunjung boleh mengirim" on public.oprec   for insert to anon with check (true);
drop policy if exists "pengunjung boleh mengirim" on public.koreksi;
create policy "pengunjung boleh mengirim" on public.koreksi for insert to anon with check (true);
-- Sengaja tidak ada kebijakan select/update/delete untuk anon: pengunjung tidak bisa membaca apa pun.
-- Pembina dan pemimpin redaksi membaca lewat Table Editor Supabase (peran service, bukan anon).

-- ------------------------------------------------------ penghapusan data ---

-- Hapus data pendaftar yang sudah lewat masa simpan. Ubah angka 30 sesuai keputusan pembina
-- (harus sama dengan oprec.hapusSetelahHari di src/config.ts dan yang tertulis di halaman Kebijakan).
-- Jalankan manual setelah seleksi selesai:   select public.hapus_data_lama();
-- Atau jadwalkan dengan ekstensi pg_cron (Database > Extensions), mis. tiap hari pukul 02.00.
create or replace function public.hapus_data_lama(hari int default 30) returns int
language plpgsql security definer set search_path = '' as $$
declare n int; m int;
begin
  delete from public.oprec   where dibuat_pada < now() - make_interval(days => hari) and status in ('diterima', 'tidak_lanjut');
  get diagnostics n = row_count;
  -- Kontak balik koreksi hanya untuk membalas: kosongkan begitu selesai.
  update public.koreksi set kontak = null where kontak is not null and status in ('selesai', 'ditolak');
  get diagnostics m = row_count;
  return n + m;
end $$;
revoke all on function public.hapus_data_lama(int) from public, anon, authenticated;

-- Indeks untuk penghitung batas kiriman.
create index if not exists oprec_ip_waktu   on public.oprec   (ip_hash, dibuat_pada);
create index if not exists koreksi_ip_waktu on public.koreksi (ip_hash, dibuat_pada);
