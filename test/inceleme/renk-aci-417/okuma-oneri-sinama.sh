#!/usr/bin/env bash
# Okuma erişimi önerileri — yerel PG, gerçek `authenticated` / `anon` rolleriyle (set role + request.jwt.claims). İki kopya:
#   A (bugün, urun-renk-gorselleri.sql)  ·  B (A + okuma-oneri-taslak.sql — UYGULANMADI, karar kullanıcıda)
# Kullanım (depo kökünden): test/inceleme/renk-aci-417/okuma-oneri-sinama.sh > test/inceleme/renk-aci-417/okuma-oneri-cikti.txt
set -u
KOK="$(cd "$(dirname "$0")/../../.." && pwd)"; D="$(dirname "$0")"
P() { sudo -u postgres "$@"; }
SINAMA=$(cat <<'SQL'
\set ON_ERROR_STOP 0
\pset footer off
update tanimlar set veri = jsonb_set(jsonb_set(veri, '{girisAktifMi}', 'true'), '{kullanicilar}',
  '[{"kullaniciAdi":"ali","rol":"Yönetici"},
    {"kullaniciAdi":"stokcu","rol":"Personel","yetkiler":{"stok":{"goruntuleme":true,"kaydetme":true}}},
    {"kullaniciAdi":"satisci","rol":"Personel","yetkiler":{"siparis":{"goruntuleme":true,"kaydetme":true}}},
    {"kullaniciAdi":"can","rol":"Personel","yetkiler":{"uretim":{"kaydetme":true}}},
    {"kullaniciAdi":"eski","rol":"Personel","pasif":true,"yetkiler":{"stok":{"goruntuleme":true}}}]') where id = 'tekil';
insert into urun_renk_gorselleri (id, urun_id, renk_id, renk, aci, sira, gorsel) values ('o1','U1','R1','Siyah','Önden',0,'data:image/jpeg;base64,AA');
create or replace function pg_temp.oku(e text) returns text language plpgsql as $$
declare n int; begin
  perform set_config('request.jwt.claims', json_build_object('role','authenticated','email',e)::text, true);
  execute 'set local role authenticated';
  select count(*) into n from public.urun_renk_gorselleri;
  return n::text || ' satır';
exception when others then return 'HATA ' || sqlerrm; end $$;
\echo '== hesap başına okuma (giriş sistemi AÇIK)'
select h as hesap, pg_temp.oku(e) as sonuc from (values
  ('Yönetici (ali)', 'ali@atolye.local'), ('stok görüntüleme+kaydetme (stokcu)', 'stokcu@atolye.local'),
  ('yalnız sipariş (satisci)', 'satisci@atolye.local'), ('yalnız üretim (can)', 'can@atolye.local'),
  ('listede ama PASİF (eski)', 'eski@atolye.local'), ('Auth hesabı var, listede YOK', 'yabanci@atolye.local')) v(h, e);
\echo '== jetonsuz anon'
set role anon; select count(*) from urun_renk_gorselleri; reset role;
\echo '== giriş sistemi KAPALI (girisAktifMi=false) — listede olmayan hesap'
update tanimlar set veri = jsonb_set(veri, '{girisAktifMi}', 'false') where id = 'tekil';
select pg_temp.oku('yabanci@atolye.local') as listede_olmayan;
update tanimlar set veri = jsonb_set(veri, '{girisAktifMi}', 'true') where id = 'tekil';
\echo '== aynı hesaplar ANA RENK FOTOĞRAFINI (urunler.renk_resimleri) okuyabiliyor mu — tablo öneriden etkilenmez'
select pg_temp.oku('yabanci@atolye.local') as aci_tablosu,
  (select count(*) from urunler) >= 0 as urunler_okunabilir_superuser;
create or replace function pg_temp.urunler_oku(e text) returns text language plpgsql as $$
declare n int; begin
  perform set_config('request.jwt.claims', json_build_object('role','authenticated','email',e)::text, true);
  execute 'set local role authenticated';
  select count(*) into n from public.urunler; return n::text || ' ürün satırı (renk_resimleri dahil)';
exception when others then return 'HATA ' || sqlerrm; end $$;
select pg_temp.urunler_oku('yabanci@atolye.local') as listede_olmayan_urunler;
\echo '== yazma hâlâ satır kuralında (B): yalnız üretim (can) ekleyemez, stokcu ekler'
create or replace function pg_temp.ekle(e text, i text) returns text language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('role','authenticated','email',e)::text, true);
  execute 'set local role authenticated';
  insert into public.urun_renk_gorselleri (id, urun_id, renk_id, renk, aci, sira, gorsel) values (i,'U1','R1','Siyah','Açı ' || i,1,'data:image/jpeg;base64,AA');
  return 'eklendi';
exception when others then return 'HATA ' || left(sqlerrm, 90); end $$;
select pg_temp.ekle('can@atolye.local', 'c1') as can, pg_temp.ekle('stokcu@atolye.local', 's1') as stokcu;
SQL
)
kos() { # $1 db  $2 ek sql dosyası (boş: yok)
  P dropdb --if-exists "$1" >/dev/null 2>&1; P createdb -T "${EKRAN_DB:-atolye_ekran}" "$1"
  P psql -X -q -d "$1" < "$KOK/urun-renk-gorselleri.sql" 2>&1 | tail -3
  if [ -n "$2" ]; then echo "-- ek: $(basename "$2")"; P psql -X -q -v ON_ERROR_STOP=1 -d "$1" < "$2" 2>&1 | tail -3; fi
  echo "-- politikalar:"; P psql -X -q -At -d "$1" -c "select policyname || ' ' || cmd || ' ' || roles::text || ' using=' || coalesce(qual,'-') from pg_policies where tablename = 'urun_renk_gorselleri' order by 1"
  printf '%s\n' "$SINAMA" | P psql -X -q -d "$1" 2>&1 | sed 's/^psql:<stdin>:[0-9]*: //'
  P dropdb "$1"
}
echo "######## A — BUGÜN (urun-renk-gorselleri.sql: giris_yapmis_hersey, okuma using(true))"; kos okuma_a ""
echo; echo "######## B — ÖNERİ (taslak: okuma = listede ve pasif değil)"; kos okuma_b "$D/okuma-oneri-taslak.sql"
