#!/bin/bash
# Menguji migrasi 0001 + 0002 pada Postgres LOKAL (bukan Supabase sungguhan): izin peran anon, batasan isi,
# batas kiriman, dan penghapusan data. Membuat basis data sementara bernama "uji_spasi".
#
#   PGHOST=localhost PGPORT=5432 PGUSER=postgres ./supabase/uji-migrasi.sh
#
# Butuh psql dan peladen Postgres 13+ yang boleh membuat basis data dan peran (anon, authenticated).
set -u
cd "$(dirname "$0")/.."
P="psql -v ON_ERROR_STOP=1 -q"
$P -d postgres -c "drop database if exists uji_spasi" -c "create database uji_spasi"
P="$P -d uji_spasi"
$P -c "do \$\$ begin if not exists (select 1 from pg_roles where rolname='anon') then create role anon nologin; end if; if not exists (select 1 from pg_roles where rolname='authenticated') then create role authenticated nologin; end if; end \$\$;" -c "grant usage on schema public to anon, authenticated"
$P -f supabase/migrations/0001_formulir.sql
$P -f supabase/migrations/0002_pertanyaan_dan_kontak.sql
echo "== jalankan 0002 dua kali (idempoten)"
$P -f supabase/migrations/0002_pertanyaan_dan_kontak.sql && echo ok

ok(){ echo "PASS $1"; }; no(){ echo "FAIL $1"; FAIL=1; }
as_anon(){ $P -c "set role anon" -c "$1" 2>&1; }

# 1. anon boleh mengirim pertanyaan dan oprec dengan kontak
as_anon "insert into public.pertanyaan(pertanyaan, rubrik, kontak) values ('Kenapa antre kantin lama?', 'pelajar', '@budi')" >/dev/null && ok "anon kirim pertanyaan" || no "anon kirim pertanyaan"
as_anon "insert into public.pertanyaan(pertanyaan) values ('Tanpa rubrik dan kontak')" >/dev/null && ok "pertanyaan tanpa rubrik/kontak" || no "pertanyaan minimal"
as_anon "insert into public.oprec(nama_panggilan,kelas,meja,alasan,izin_orang_tua,kontak) values ('Budi','8-C','Reporter','Suka nulis',true,'08123')" >/dev/null && ok "oprec dengan kontak" || no "oprec dengan kontak"
as_anon "insert into public.oprec(nama_panggilan,kelas,meja,alasan,izin_orang_tua) values ('Ani','8-D','Desain','Suka warna',true)" >/dev/null && ok "oprec tanpa kontak" || no "oprec tanpa kontak"

# 2. anon TIDAK boleh membaca / mengubah / menghapus
for q in "select * from public.pertanyaan" "select kontak from public.oprec" "update public.pertanyaan set status='diliput'" "delete from public.pertanyaan" "insert into public.pertanyaan(pertanyaan,status) values ('Mencoba mengubah status','diliput')" "insert into public.pertanyaan(pertanyaan,ip_hash) values ('Mencoba mengisi ip hash','x')"; do
  as_anon "$q" >/dev/null 2>&1 && no "anon seharusnya ditolak: $q" || ok "ditolak: $q"
done

# 3. batasan isi
as_anon "insert into public.pertanyaan(pertanyaan) values ('ya')" >/dev/null 2>&1 && no "pertanyaan terlalu pendek lolos" || ok "pertanyaan < 4 huruf ditolak"
as_anon "insert into public.pertanyaan(pertanyaan) values ('$(printf 'x%.0s' {1..141})')" >/dev/null 2>&1 && no "pertanyaan > 140 lolos" || ok "pertanyaan > 140 huruf ditolak"
as_anon "insert into public.pertanyaan(pertanyaan, rubrik) values ('Rubrik tidak dikenal ini','olahraga')" >/dev/null 2>&1 && no "rubrik asing lolos" || ok "rubrik asing ditolak"
as_anon "insert into public.pertanyaan(pertanyaan, kontak) values ('Kontak terlalu panjang ini','$(printf 'k%.0s' {1..101})')" >/dev/null 2>&1 && no "kontak > 100 lolos" || ok "kontak > 100 ditolak"

# 4. batas kiriman: 5 per hari untuk pertanyaan (sudah 2 terkirim di atas + 1 gagal tidak dihitung)
for i in 3 4 5; do as_anon "insert into public.pertanyaan(pertanyaan) values ('Pertanyaan nomor $i ya')" >/dev/null 2>&1 || no "kiriman $i ditolak terlalu dini"; done
as_anon "insert into public.pertanyaan(pertanyaan) values ('Pertanyaan keenam hari ini')" 2>&1 | grep -q batas_kiriman && ok "kiriman ke-6 kena batas_kiriman" || no "batas kiriman tidak bekerja"

# 5. hapus_data_lama
$P -c "update public.oprec set status='diterima' where nama_panggilan='Budi'" -c "update public.oprec set dibuat_pada = now() - interval '40 days', status='tidak_lanjut' where nama_panggilan='Ani'"
$P -c "update public.pertanyaan set status='diliput' where pertanyaan like 'Kenapa antre%'" -c "update public.pertanyaan set dibuat_pada = now() - interval '100 days' where pertanyaan = 'Tanpa rubrik dan kontak'"
N=$($P -Atc "select public.hapus_data_lama()")
echo "hapus_data_lama() => $N"
[ "$($P -Atc "select count(*) from public.oprec where nama_panggilan='Ani'")" = 0 ] && ok "pendaftar lama (tidak_lanjut >30 hari) dihapus" || no "Ani masih ada"
[ "$($P -Atc "select count(*) from public.oprec where nama_panggilan='Budi'")" = 1 ] && ok "pendaftar baru tetap ada" || no "Budi hilang"
[ "$($P -Atc "select kontak is null from public.oprec where nama_panggilan='Budi'")" = t ] && ok "kontak pendaftar dikosongkan setelah diterima" || no "kontak Budi masih ada"
[ "$($P -Atc "select count(*) from public.pertanyaan where pertanyaan like 'Kenapa antre%'")" = 0 ] && ok "pertanyaan yang sudah diliput dihapus" || no "pertanyaan diliput masih ada"
[ "$($P -Atc "select count(*) from public.pertanyaan where pertanyaan = 'Tanpa rubrik dan kontak'")" = 0 ] && ok "pertanyaan > 90 hari dihapus" || no "pertanyaan lama masih ada"
[ "$($P -Atc "select count(*) from public.pertanyaan where pertanyaan like 'Pertanyaan nomor%'")" = 3 ] && ok "pertanyaan baru tetap ada" || no "pertanyaan baru hilang"
[ "$($P -Atc "select count(*) from pg_proc where proname='hapus_data_lama'")" = 1 ] && ok "hanya satu fungsi hapus_data_lama" || no "ada dua fungsi hapus_data_lama"
as_anon "select public.hapus_data_lama()" >/dev/null 2>&1 && no "anon boleh menjalankan hapus_data_lama" || ok "anon tidak boleh menjalankan hapus_data_lama"
exit ${FAIL:-0}
