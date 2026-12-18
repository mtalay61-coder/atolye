#!/usr/bin/env bash
# =====================================================================================================================
#  P-6 DAR KULLANICI EKLEME SINAMASI (YEREL; 18 Aralık 2026, wplan 248 P-6) — stok-v2/pilot/p6-dar-kullanici.sql
# =====================================================================================================================
#  Taban: 1.744.959 temiz kurulum kopyası (TABAN, varsayılan k25s_taze; auth.users taklidi id+email) + P-5a uygulanmış durum (Yönetici
#  e-postası yonetici@atolye.local, pilottaki gibi). Her durum kendi p6s_* kopyasında; koruma tutmazsa rc≠0 ve veri izi AYNI.
#   1 onaysız · 2 kadi yok · 3 kadi ASCII değil ("Depo") · 4 rol Yönetici · 5 hesap yok · 6 hesap onaysız · 7 DENE (geri alınır)
#   8 UYGULA (liste = önceki + yalnız yeni öğe; öğe biçimi; sayaç yalnız tanimlar/stk_renk/stk_olcu) · 9 aynı kadi yeniden → DUR
#   10 ikinci kullanıcı UYGULA (liste 3) · 11 yan etkili tetikleyici → DUR · 12 büyük harf yinelenen kadi ("DEPO" listede) → DUR
#  Kendi p6s_* veritabanlarını siler.
# =====================================================================================================================
set -euo pipefail
cd "$(dirname "$0")/../.."
export PGUSER=${PGUSER:-postgres}; TABAN=${TABAN:-k25s_taze}
B=$PWD/stok-v2/pilot/p6-dar-kullanici.sql; P5=$PWD/stok-v2/pilot/p5-yonetici-eposta.sql
HATA=0; ok() { echo "  ✓ $1"; }; dur() { echo "  ✗ $1"; HATA=1; }
hesap() { psql -X -q -d $1 -c "insert into auth.users (id, email, email_confirmed_at) values (gen_random_uuid(), '$2', $3)" > /dev/null; }
kopya() {
  psql -X -q -d postgres -c "drop database if exists $1" > /dev/null 2>&1
  psql -X -q -d postgres -c "create database $1 template $TABAN" > /dev/null
  psql -X -q -v ON_ERROR_STOP=1 -d $1 -c "alter table auth.users add column email_confirmed_at timestamptz" > /dev/null
  hesap $1 yonetici@atolye.local 'now()'
  psql -X -q -v ON_ERROR_STOP=1 -v onay=UYGULA -d $1 -f "$P5" > /dev/null 2>&1
  hesap $1 depo@atolye.local 'now()'; hesap $1 planlama@atolye.local 'now()'; hesap $1 onaysiz@atolye.local null
}
iz() { psql -X -At -d $1 <<'SQL'
do $$ declare r record; x text; t text := ''; begin
  for r in select c.oid::regclass t, c.relname n from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','p')
             and c.relname <> 'degisiklik' order by c.relname collate "C" loop
    execute format('select count(*) || '':'' || coalesce(md5(string_agg(md5(x::text), '''' order by md5(x::text) collate "C")), ''-'') from %s x', r.t) into x;
    t := t || r.n || '=' || x || ';'; end loop;
  perform set_config('p6s.iz', md5(t), false); end $$;
select current_setting('p6s.iz');
SQL
}
liste() { psql -X -At -d $1 -c "select veri -> 'kullanicilar' from tanimlar where id = 'tekil'"; }
kos() { set +e; CIKTI=$(psql -X -q -d $1 -v ON_ERROR_STOP=1 "${@:2}" -f "$B" 2>&1); RC=$?; set -e; }
degismez() { local once; once=$(iz $2); kos "$2" "${@:4}"
  if [ $RC -ne 0 ] && grep -qF -- "$3" <<< "$CIKTI" && [ "$(iz $2)" = "$once" ]; then ok "$1 → rc=$RC, '$3', veri aynı"
  else dur "$1 → rc=$RC; $(tail -2 <<< "$CIKTI")"; fi; }
echo "P-6 dar kullanıcı sınaması — taban $TABAN + P-5a, $(psql -X -At -d postgres -c 'show server_version')"
kopya p6s_a
[ "$(psql -X -At -d p6s_a -c "select veri #>> '{kullanicilar,0,eposta}' from tanimlar where id='tekil'")" = yonetici@atolye.local ] && ok "0 taban: P-5a uygulanmış" || dur "0 taban P-5a yok"
degismez "1 onaysız" p6s_a "onay verilmedi" -v kadi=depo -v ad=Depo -v rol=Personel
degismez "2 kadi yok" p6s_a "kadi verilmedi" -v onay=UYGULA -v ad=Depo -v rol=Personel
degismez "3 kadi ASCII değil" p6s_a "yalnız küçük ASCII" -v onay=UYGULA -v kadi=Depo -v ad=Depo -v rol=Personel
degismez "4 rol Yönetici" p6s_a "rol yalnız Personel ya da" -v onay=UYGULA -v kadi=depo -v ad=Depo -v rol=Yönetici
degismez "5 hesap yok" p6s_a "hesabı yok ya da onaysız (bulunan 0)" -v onay=UYGULA -v kadi=yok -v ad=Yok -v rol=Personel
degismez "6 hesap onaysız" p6s_a "hesabı yok ya da onaysız (bulunan 0)" -v onay=UYGULA -v kadi=onaysiz -v ad=X -v rol=Personel
degismez "7 DENE" p6s_a "DENE — denetimler geçti" -v onay=DENE -v kadi=depo -v ad='Pilot Depo' -v rol=Personel
grep -qF "P-6 TEMİZ" <<< "$CIKTI" && ok "7 DENE içinde TEMİZ" || dur "7 TEMİZ yok"
L0=$(liste p6s_a); S0=$(psql -X -At -d p6s_a -c "select coalesce(jsonb_object_agg(id, sayaclar), '{}') from degisiklik")
kos p6s_a -v onay=UYGULA -v kadi=depo -v ad='Pilot Depo' -v rol=Personel
[ $RC -eq 0 ] && grep -qF "P-6 TAMAM" <<< "$CIKTI" && ok "8 UYGULA rc=0" || dur "8 UYGULA rc=$RC; $(tail -2 <<< "$CIKTI")"
L1=$(liste p6s_a); S1=$(psql -X -At -d p6s_a -c "select coalesce(jsonb_object_agg(id, sayaclar), '{}') from degisiklik")
psql -X -At -v ON_ERROR_STOP=1 -d p6s_a -v a="$L0" -v b="$L1" <<< "select (:'a'::jsonb || jsonb_build_array(:'b'::jsonb -> -1)) = :'b'::jsonb, (:'b'::jsonb -> -1) = jsonb_build_object('id', 'u-' || substr(md5('depo@atolye.local'), 1, 12), 'ad', 'Pilot Depo', 'kullaniciAdi', 'depo', 'eposta', 'depo@atolye.local', 'rol', 'Personel', 'yetkiler', '{}'::jsonb, 'bulutHesabi', true, 'kayitKaynagi', 'kullanici')" | grep -qx 't|t' \
  && ok "8 liste = önceki + yalnız yeni öğe; öğe biçimi p6-kullanici-ekle ile aynı" || dur "8 liste farkı"
F=$(psql -X -At -v ON_ERROR_STOP=1 -d p6s_a -v a="$S0" -v b="$S1" <<< "select string_agg(o.key || '.' || s.key, ' ' order by o.key, s.key) from jsonb_each(:'a'::jsonb) o, jsonb_each(o.value) s where :'b'::jsonb -> o.key -> s.key is distinct from s.value") || dur "8 sayaç sorgusu"
echo "    değişen sayaçlar: ${F:-yok}"
grep -qE 'tekil\.tanimlar' <<< "$F" && [ -z "$(tr ' ' '\n' <<< "$F" | grep -v '^$' | grep -vE '\.(tanimlar|stk_renk|stk_olcu)$')" ] && ok "8 sayaç: yalnız tanimlar/stk_renk/stk_olcu" || dur "8 sayaç"
degismez "9 aynı kadi yeniden" p6s_a "listede zaten var" -v onay=UYGULA -v kadi=depo -v ad='Pilot Depo' -v rol=Personel
kos p6s_a -v onay=UYGULA -v kadi=planlama -v ad='Pilot Planlama' -v rol=Kullanıcı
[ $RC -eq 0 ] && [ "$(psql -X -At -d p6s_a -c "select jsonb_array_length(veri->'kullanicilar') from tanimlar where id='tekil'")" = 3 ] && ok "10 ikinci kullanıcı (rol Kullanıcı) → liste 3" || dur "10 rc=$RC; $(tail -2 <<< "$CIKTI")"
kopya p6s_b
psql -X -q -d p6s_b > /dev/null <<'SQL'
create table public.p6s_yan (x int);
create function public.p6s_yan_f() returns trigger language plpgsql as $$ begin insert into public.p6s_yan values (1); return null; end $$;
create trigger p6s_yan after update on public.tanimlar for each row execute function public.p6s_yan_f();
SQL
degismez "11 yan etkili tetikleyici" p6s_b "tanimlar dışındaki veri değişti" -v onay=UYGULA -v kadi=depo -v ad=Depo -v rol=Personel
psql -X -q -d p6s_b -c "drop trigger p6s_yan on public.tanimlar" -c "update tanimlar set veri = jsonb_set(veri, '{kullanicilar}', (veri->'kullanicilar') || jsonb_build_array(jsonb_build_object('id','u-elle','kullaniciAdi','PLANLAMA','rol','Personel'))) where id='tekil'" > /dev/null
degismez "12 büyük harf yinelenen kadi" p6s_b "listede zaten var" -v onay=UYGULA -v kadi=planlama -v ad=X -v rol=Personel
for d in p6s_a p6s_b; do psql -X -q -d postgres -c "drop database if exists $d" > /dev/null; done
[ $HATA -eq 0 ] && echo "SONUÇ: TEMİZ" || { echo "SONUÇ: HATA"; exit 1; }
