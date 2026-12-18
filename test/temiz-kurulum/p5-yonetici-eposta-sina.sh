#!/usr/bin/env bash
# =====================================================================================================================
#  P-5a YÖNETİCİ E-POSTASI SINAMASI (YEREL; 18 Aralık 2026, wplan 248 P-5) — stok-v2/pilot/p5-yonetici-eposta.sql
# =====================================================================================================================
#  Taban: 1.744.959 temiz kurulumunun yerel kopyası (TABAN, varsayılan k25s_taze; auth.users taklidi id+email). Her durum kendi
#  kopyasında (p5s_*) koşar; beklenen: korumalardan biri tutmazsa rc≠0 ve tanimlar + bütün public veri (satır md5) AYNI.
#   1) onaysız → DUR, değişiklik yok;  2) yanlış onay → DUR;  3) panel hesabı yok → DUR;  4) hesap var ama onaysız → DUR;
#   5) DENE → denetimler geçer, GERİ ALINIR;  6) UYGULA → yalnız u-yonetici.eposta değişir (veri'nin geri kalanı birebir),
#      öteki tablolar aynı, degisiklik'te yalnız tanimlar/stk_renk/stk_olcu sayaçları artar;  7) ikinci UYGULA → DUR (zaten);
#   8) yan etkili tetikleyici (tanimlar güncellemesi başka tabloya yazar) → DUR, geri sarılır;  9) listede 2 öğe → DUR.
#  Çıktıda e-posta olarak yalnız yer tutucular (ornek.local / atolye.local) geçer. Kendi p5s_* veritabanlarını siler.
# =====================================================================================================================
set -euo pipefail
cd "$(dirname "$0")/../.."
export PGUSER=${PGUSER:-postgres}; TABAN=${TABAN:-k25s_taze}
B=$PWD/stok-v2/pilot/p5-yonetici-eposta.sql
HATA=0; ok() { echo "  ✓ $1"; }; dur() { echo "  ✗ $1"; HATA=1; }
kopya() {  # $1 db, $2 hesap: yok | onaysiz | onayli
  psql -X -q -d postgres -c "drop database if exists $1" > /dev/null
  psql -X -q -d postgres -c "create database $1 template $TABAN" > /dev/null
  psql -X -q -v ON_ERROR_STOP=1 -d $1 -c "alter table auth.users add column email_confirmed_at timestamptz" > /dev/null
  case $2 in
    onaysiz) psql -X -q -d $1 -c "insert into auth.users (id, email) values (gen_random_uuid(), 'yonetici@atolye.local')" > /dev/null ;;
    onayli)  psql -X -q -d $1 -c "insert into auth.users (id, email, email_confirmed_at) values (gen_random_uuid(), 'yonetici@atolye.local', now())" > /dev/null ;;
  esac
}
iz() {  # veri izi: tanimlar.veri + degisiklik dışındaki bütün public tabloların satır md5'i
  psql -X -At -d $1 <<'SQL'
do $$ declare r record; x text; t text := ''; begin
  for r in select c.oid::regclass t, c.relname n from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','p')
             and c.relname <> 'degisiklik' order by c.relname collate "C" loop
    execute format('select count(*) || '':'' || coalesce(md5(string_agg(md5(x::text), '''' order by md5(x::text) collate "C")), ''-'') from %s x', r.t) into x;
    t := t || r.n || '=' || x || ';'; end loop;
  perform set_config('p5s.iz', md5(t), false); end $$;
select current_setting('p5s.iz');
SQL
}
say() { psql -X -At -d $1 -c "select coalesce(jsonb_object_agg(id, sayaclar), '{}') from public.degisiklik"; }
kos() { set +e; CIKTI=$(psql -X -q -d $1 -v ON_ERROR_STOP=1 "${@:2}" -f "$B" 2>&1); RC=$?; set -e; }
degismez() {  # $1 ad, $2 db, $3 beklenen metin
  local once; once=$(iz $2); kos "$2" "${@:4}"
  if [ $RC -ne 0 ] && grep -qF -- "$3" <<< "$CIKTI" && [ "$(iz $2)" = "$once" ]; then ok "$1 → rc=$RC, '$3', veri aynı"
  else dur "$1 → rc=$RC; $(tail -2 <<< "$CIKTI")"; fi
}
echo "P-5a yönetici e-postası sınaması — taban $TABAN, $(psql -X -At -d postgres -c 'show server_version')"
kopya p5s_a onayli
degismez "1 onaysız" p5s_a "onay verilmedi"
degismez "2 yanlış onay" p5s_a "yalnız DENE ya da UYGULA" -v onay=EVET
kopya p5s_b yok;     degismez "3 hesap yok" p5s_b "hesabı yok ya da onaysız (bulunan 0)" -v onay=UYGULA
kopya p5s_c onaysiz; degismez "4 hesap onaysız" p5s_c "hesabı yok ya da onaysız (bulunan 0)" -v onay=UYGULA
degismez "5 DENE" p5s_a "DENE — denetimler geçti" -v onay=DENE
grep -qF "P-5a TEMİZ" <<< "$CIKTI" && ok "5 DENE içinde TEMİZ bildirimi" || dur "5 DENE TEMİZ bildirimi yok"
V0=$(psql -X -At -d p5s_a -c "select veri from tanimlar where id='tekil'"); S0=$(say p5s_a)
kos p5s_a -v onay=UYGULA
V1=$(psql -X -At -d p5s_a -c "select veri from tanimlar where id='tekil'"); S1=$(say p5s_a)
[ $RC -eq 0 ] && grep -qF "P-5a TAMAM" <<< "$CIKTI" && ok "6 UYGULA rc=0, TAMAM" || dur "6 UYGULA rc=$RC; $(tail -2 <<< "$CIKTI")"
psql -X -At -d p5s_a -v a="$V0" -v b="$V1" <<< "select (:'b'::jsonb #- '{kullanicilar,0,eposta}') = (:'a'::jsonb #- '{kullanicilar,0,eposta}'), :'b'::jsonb #>> '{kullanicilar,0,eposta}', :'b'::jsonb #>> '{kullanicilar,0,kullaniciAdi}'" | grep -qx 't|yonetici@atolye.local|Yönetici' \
  && ok "6 veri: yalnız kullanicilar[0].eposta = yonetici@atolye.local, geri kalan birebir" || dur "6 veri farkı"
F=$(psql -X -At -v ON_ERROR_STOP=1 -d p5s_a -v a="$S0" -v b="$S1" <<< "select string_agg(o.key || '.' || s.key || ':' || s.value::text || '→' || coalesce(:'b'::jsonb -> o.key ->> s.key, '-'), ' ' order by o.key, s.key) from jsonb_each(:'a'::jsonb) o, jsonb_each(o.value) s where :'b'::jsonb -> o.key -> s.key is distinct from s.value") || dur "6 sayaç sorgusu hata verdi"
echo "    sayaç farkı: ${F:-yok}"
if grep -qE '\.tanimlar:' <<< "$F" && [ -z "$(tr ' ' '\n' <<< "$F" | grep -v '^$' | grep -vE '^[^.]+\.(tanimlar|stk_renk|stk_olcu):')" ]; then ok "6 sayaç: yalnız tanimlar/stk_renk/stk_olcu"; else dur "6 sayaç: beklenmeyen"; fi
degismez "7 ikinci UYGULA" p5s_a "zaten yonetici@atolye.local" -v onay=UYGULA
kopya p5s_d onayli
psql -X -q -d p5s_d > /dev/null <<'SQL'
create table public.p5s_yan (x int);
create function public.p5s_yan_f() returns trigger language plpgsql as $$ begin insert into public.p5s_yan values (1); return null; end $$;
create trigger p5s_yan after update on public.tanimlar for each row execute function public.p5s_yan_f();
SQL
degismez "8 yan etkili tetikleyici" p5s_d "tanimlar dışındaki veri değişti" -v onay=UYGULA
kopya p5s_e onayli
psql -X -q -d p5s_e -c "update tanimlar set veri = jsonb_set(veri, '{kullanicilar}', (veri->'kullanicilar') || jsonb_build_array(jsonb_build_object('id','u-x','kullaniciAdi','x','rol','Personel'))) where id='tekil'" > /dev/null
degismez "9 listede 2 öğe" p5s_e "tam 1 öğe beklendi, 2 var" -v onay=UYGULA
for d in p5s_a p5s_b p5s_c p5s_d p5s_e; do psql -X -q -d postgres -c "drop database if exists $d" > /dev/null; done
[ $HATA -eq 0 ] && echo "SONUÇ: TEMİZ" || { echo "SONUÇ: HATA"; exit 1; }
