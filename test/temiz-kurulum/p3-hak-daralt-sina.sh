#!/usr/bin/env bash
# =====================================================================================================================
#  P-3a HAK DARALTMA SINAMASI (YEREL; 18 Aralık 2026, wplan 248 §2.5) — PG 16 VE PG 17 sunucusunda ayrı ayrı
# =====================================================================================================================
#  Pilotun P-3 durumu yerelde kurulur: ICU en-US taban + supabase-taklit + Supabase'e ait örnek nesneler + SUPABASE BENZERİ VARSAYILAN
#  HAKLAR (pilot R-1 satır 12: postgres'in public tablolarına anon / authenticated / service_role → TRUNCATE, REFERENCES, TRIGGER
#  [+ MAINTAIN, PG 17]) + 276db505 kur.sh supabase kipi. Her sunucuda:
#   1) kurulum 107 adım, işlev izi 7c26f4b1…; p2 envanteri beklenenden FARKLI (pilottaki fark sınıfları: service_role TRG, MAINTAIN);
#   2) korumalar: onaysız / yanlış onay / UYGULA izsiz / yanlış iz → hiçbir şey değişmez (p2 aynı);
#   3) DENE → geri alınır (p2 aynı), HEDEF izi yazılır (PG 17: 7d034def… = geri alma dosyasının gömülü listesi);
#   4) UYGULA → p2 = beklenen, YALNIZ şu kalan farkla: postgres'in KENDİ varsayılan kayıtları (public S / r) ve `public|f|postgres=EXECUTE`
#      (uygulama rollerine hak değil; ayrı karar); MAINTAIN uygulama rollerinde 0; ikinci UYGULA → DUR (HEDEF boş);
#   5) veri (her public tablonun satır md5'i), işlev tanımları, public dışı: kurulumla aynı;
#   6) geri alma DENE + GERIAL → p2 ve bütün public ACL kümesi daraltma öncesiyle BİREBİR;
#   7) bilgi: Supabase varsayılanı OLMAYAN düz kurulumda HEDEF (PG 17: paketin `grant all`'ı authenticated'e MAINTAIN verir; PG 16: boş).
#  Kendi veritabanlarını (p3s_*) siler ve yeniden açar. Kullanım: P17_PORT=5433 test/temiz-kurulum/p3-hak-daralt-sina.sh
#  P17_PORT'taki sunucu PG 17 değilse ya da yoksa SONUÇ "EKSİK" (PG 17 ölçülmeden tamam denmez).
# =====================================================================================================================
set -euo pipefail
export LC_COLLATE=C
cd "$(dirname "$0")/../.."
KOK=$PWD; PAKET=276db505
export PGUSER=${PGUSER:-postgres}
P16_HOST=${P16_HOST:-localhost}; P16_PORT=${P16_PORT:-5432}; P17_HOST=${P17_HOST:-/tmp}; P17_PORT=${P17_PORT:-5433}
IS=$(mktemp -d "${TMPDIR:-/tmp}/p3-daralt.XXXXXX"); trap 'rm -rf "$IS"' EXIT
mkdir "$IS/paket"; git archive $PAKET | tar -x -C "$IS/paket"
D=$KOK/stok-v2/pilot/p3-fazla-hak-daralt.sql; G=$KOK/stok-v2/pilot/p3-fazla-hak-daralt-geri-al.sql; P2=$KOK/stok-v2/pilot/p2-hak-envanteri-salt-okur.sql
HATA=0; EKSIK=0; ok() { echo "  ✓ $1"; }; dur() { echo "  ✗ $1"; HATA=1; }

taban() {  # $1 db, $2 supabase-varsayılan (evet/hayır)
  psql -X -q -d postgres -c "drop database if exists $1" > /dev/null
  psql -X -q -d postgres -c "create database $1 template template0 encoding 'UTF8' locale_provider icu icu_locale 'en-US' lc_collate 'C.UTF-8' lc_ctype 'C.UTF-8'"
  psql -X -q -v ON_ERROR_STOP=1 -d $1 -f "$IS/paket/stok-v2/test/supabase-taklit.sql" > /dev/null
  psql -X -q -v ON_ERROR_STOP=1 -d $1 > /dev/null 2>&1 <<'SQL'
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'supabase_storage_admin') then create role supabase_storage_admin nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'supabase_auth_admin') then create role supabase_auth_admin nologin; end if; end $$;
create table auth.users (id uuid primary key, email text); alter table auth.users owner to supabase_auth_admin;
create schema extensions; create extension pgcrypto schema extensions;
create schema storage authorization supabase_storage_admin;
create table storage.buckets (id text primary key, name text); alter table storage.buckets owner to supabase_storage_admin;
insert into storage.buckets values ('ornek', 'ornek');
create schema realtime; create table realtime.messages (id bigint primary key);
create publication supabase_realtime;
create function extensions.ddl_izle() returns event_trigger language plpgsql as $f$ begin null; end $f$;
create event trigger ornek_ddl_izle on ddl_command_end execute function extensions.ddl_izle();
SQL
  # Supabase benzeri varsayılan haklar (çıkarım: pilot R-1 satır 12'den; postgres'in kendi kayıtları + uygulama rollerine Dxt[m])
  [ "$2" = evet ] && psql -X -q -v ON_ERROR_STOP=1 -d $1 > /dev/null <<'SQL'
do $$ declare m text := case when current_setting('server_version_num')::int >= 170000 then ', maintain' else '' end; begin
  execute 'alter default privileges for role postgres in schema public grant all on tables to postgres';
  execute 'alter default privileges for role postgres in schema public grant truncate, references, trigger' || m || ' on tables to anon, authenticated, service_role';
  execute 'alter default privileges for role postgres in schema public grant all on sequences to postgres';
  execute 'alter default privileges for role postgres in schema public grant execute on functions to postgres';
end $$;
SQL
  return 0
}
kur() { (cd "$IS/paket" && echo KUR | KUR_KIP=supabase YONETICI_EPOSTA=yonetici@ornek.local bash stok-v2/temiz-kurulum/kur.sh "$1") > "$IS/kur-$1.txt" 2>&1 || true
  local n iz; n=$(grep -c '✓' "$IS/kur-$1.txt" || true); iz=$(grep -o 'parmak izi: [0-9a-f]*' "$IS/kur-$1.txt" | cut -d' ' -f3)
  [ "$n" = 107 ] && grep -q 'TEMİZ KURULUM TAMAM' "$IS/kur-$1.txt" && [ "$iz" = 7c26f4b1f160d026a42181b4c8f5e391 ] \
    && ok "$1: 107 adım, işlev izi $iz" || { dur "$1 kurulumu"; tail -3 "$IS/kur-$1.txt"; }; }
p2() { psql -X -At -v ON_ERROR_STOP=1 -d $1 -f $P2; }
acl() { psql -X -At -d $1 -c "select s from (select k || '|' || rol || '|' || hak || '|' || veren s from (
  select 'r:' || c.relname k, coalesce(pg_get_userbyid(nullif(a.grantee, 0)), 'PUBLIC') rol, a.privilege_type hak, pg_get_userbyid(a.grantor) veren from pg_class c cross join lateral aclexplode(c.relacl) a where c.relnamespace = 'public'::regnamespace
  union all select 'c:' || c.relname || '.' || t.attname, coalesce(pg_get_userbyid(nullif(a.grantee, 0)), 'PUBLIC'), a.privilege_type, pg_get_userbyid(a.grantor) from pg_attribute t join pg_class c on c.oid = t.attrelid cross join lateral aclexplode(t.attacl) a where c.relnamespace = 'public'::regnamespace
  union all select 'f:' || p.oid::regprocedure::text, coalesce(pg_get_userbyid(nullif(a.grantee, 0)), 'PUBLIC'), a.privilege_type, pg_get_userbyid(a.grantor) from pg_proc p cross join lateral aclexplode(p.proacl) a where p.pronamespace = 'public'::regnamespace
  union all select 'd:' || pg_get_userbyid(d.defaclrole) || ':' || d.defaclnamespace::text || ':' || d.defaclobjtype::text, coalesce(pg_get_userbyid(nullif(a.grantee, 0)), 'PUBLIC'), a.privilege_type, pg_get_userbyid(a.grantor) from pg_default_acl d cross join lateral aclexplode(d.defaclacl) a) q) t order by s collate \"C\""; }
veri() { psql -X -q -At -d $1 <<'SQL'
do $$ declare r record; x text; begin
  for r in select c.oid::regclass t, c.relname n from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p') order by c.relname collate "C" loop
    execute format('select count(*) || '':'' || coalesce(md5(string_agg(md5(x::text), '''' order by md5(x::text) collate "C")), ''-'') from %s x', r.t) into x;
    raise notice 'veri %|%', r.n, x; end loop; end $$;
SQL
}
# Zaman / sıra kimliği taşıyan satırlar iki kurulumda farklıdır; veri karşılaştırması AYNI veritabanının önce / sonrası arasında yapılır.
calis() { psql -X -v ON_ERROR_STOP=1 "$@" 2>&1 | sed 's/^psql:[^ ]* //' || true; }   # hata çıkışı beklenen durum; çıktı denetlenir
icerir() { local o; o=$(calis "${@:2}"); grep -q -- "$1" <<< "$o"; }                      # icerir <metin> <psql argümanları>

sunucu() {  # $1 etiket (16/17), $2 host, $3 port
  local E=$1; export PGHOST=$2 PGPORT=$3
  local v; v=$(psql -X -At -d postgres -c "show server_version_num" 2>/dev/null || true)
  if [ -z "$v" ]; then echo "  ! PG $E sunucusu yok ($2:$3) — ÖLÇÜLMEDİ"; EKSIK=1; return; fi
  if [ "${v:0:2}" != "$E" ]; then echo "  ! $2:$3 sunucusu PG ${v:0:2} (beklenen $E) — ÖLÇÜLMEDİ"; EKSIK=1; return; fi
  local BEK=$KOK/stok-v2/pilot/p2-hak-beklenen-1.744.959.txt; [ $E = 17 ] && BEK=$KOK/stok-v2/pilot/p2-hak-beklenen-1.744.959-pg17.txt
  echo "── PG $E ($(psql -X -At -d postgres -c 'show server_version'))"
  taban p3s_sb evet; kur p3s_sb
  p2 p3s_sb > "$IS/$E-once.txt"; acl p3s_sb > "$IS/$E-acl-once.txt"; veri p3s_sb 2> "$IS/$E-veri-once.txt"
  echo "   kurulum sonrası p2 farkı (beklenene göre): $(diff "$BEK" "$IS/$E-once.txt" | grep -c '^[<>]' || true) satır; iliski satırı farkı $(diff "$BEK" "$IS/$E-once.txt" | grep -c '^> iliski|' || true); bakim: $(grep '^bakim|surum' "$IS/$E-once.txt")"
  psql -X -q -d postgres -c "drop database if exists p3s_d" -c "create database p3s_d template p3s_sb" > /dev/null
  # 2) korumalar
  icerir 'DUR — onay verilmedi' -d p3s_d -f $D && ok "onaysız → DUR" || dur "onaysız"
  icerir 'DUR (K1) — onay yalnız' -v onay=EVET -d p3s_d -f $D && ok "yanlış onay → DUR (K1)" || dur "yanlış onay"
  icerir 'DUR (K1) — UYGULA için -v hedef_iz' -v onay=UYGULA -d p3s_d -f $D && ok "UYGULA izsiz → DUR (K1)" || dur "izsiz"
  icerir 'DUR (K1) — UYGULA için' -v onay=UYGULA -v hedef_iz=0123 -d p3s_d -f $D && ok "UYGULA yanlış izle → DUR (K1)" || dur "yanlış iz"
  icerir 'ŞU AN VAR' -v onay=GERIAL -d p3s_d -f $G && ok "geri alma daraltılmamış duruma → DUR" || dur "geri alma ön koruma"
  p2 p3s_d | cmp -s - "$IS/$E-once.txt" && ok "korumalardan sonra p2 aynı" || dur "korumalar bir şey değiştirdi"
  # 3) DENE
  calis -v onay=DENE -d p3s_d -f $D > "$IS/$E-dene.txt" || true
  local IZ; IZ=$(grep -o 'hedef_iz=[0-9a-f]*' "$IS/$E-dene.txt" | tail -1 | cut -d= -f2)
  grep -q 'K3 TEMİZ' "$IS/$E-dene.txt" && grep -q 'DENE — bütün denetimler geçti' "$IS/$E-dene.txt" && ok "DENE: K3 temiz, geri alındı, hedef izi $IZ" || { dur "DENE"; cat "$IS/$E-dene.txt"; }
  grep -E 'NOTICE' "$IS/$E-dene.txt" | sed 's/^NOTICE:  /     /'  || true
  p2 p3s_d | cmp -s - "$IS/$E-once.txt" && ok "DENE sonrası p2 aynı" || dur "DENE iz bıraktı"
  [ $E = 17 ] && { [ "$IZ" = 7d034defe78f982c5163beb5b2306123 ] && ok "PG 17 hedef izi = geri alma listesinin izi" || dur "PG 17 hedef izi farklı"; }
  # 4) UYGULA
  calis -v onay=UYGULA -v hedef_iz=$IZ -d p3s_d -f $D > "$IS/$E-uygula.txt" || true
  grep -q 'P-3a TAMAM' "$IS/$E-uygula.txt" && ok "UYGULA: TAMAM ($(grep -o '[0-9]* REVOKE komutu' "$IS/$E-uygula.txt"))" || { dur "UYGULA"; cat "$IS/$E-uygula.txt"; }
  p2 p3s_d > "$IS/$E-sonra.txt"; acl p3s_d > "$IS/$E-acl-sonra.txt"; veri p3s_d 2> "$IS/$E-veri-sonra.txt"
  # kalan fark: postgres'in kendi varsayılan kayıtları ayıklanınca beklenenle BİREBİR
  sed -E '/^varsayilan\|public\|f\|postgres=EXECUTE$/d; /^varsayilan\|public\|/s/,postgres=[A-Z]+//g' "$IS/$E-sonra.txt" | cmp -s - "$BEK" \
    && ok "UYGULA sonrası p2 = beklenen (kalan fark yalnız postgres'in kendi varsayılan kayıtları: $(diff "$BEK" "$IS/$E-sonra.txt" | grep -c '^>' || true) satır)" \
    || { dur "UYGULA sonrası p2 beklenenden farklı"; diff "$BEK" "$IS/$E-sonra.txt" | head -20; }
  { diff "$BEK" "$IS/$E-sonra.txt" || true; } | grep '^[<>]' | sed 's/^/     /' | cut -c1-200 || true
  comm -13 "$IS/$E-acl-once.txt" "$IS/$E-acl-sonra.txt" | grep -q . && dur "YENİ ACL satırı" || ok "ACL: yeni hak 0 (sonra ⊆ önce); giden $(comm -23 "$IS/$E-acl-once.txt" "$IS/$E-acl-sonra.txt" | wc -l) satır"
  comm -23 "$IS/$E-acl-once.txt" "$IS/$E-acl-sonra.txt" | grep -vE '\|service_role\|(TRUNCATE|REFERENCES|TRIGGER|MAINTAIN)\||\|authenticated\|MAINTAIN\|' | grep -q . \
    && dur "hedef dışı hak gitti" || ok "giden hakların hepsi hedef türünden (service_role T/R/G/M, authenticated M)"
  comm -23 "$IS/$E-acl-once.txt" "$IS/$E-acl-sonra.txt" | grep -E '\|(SELECT|INSERT|UPDATE|DELETE)\|' | grep -q . && dur "SIUD gitti" || ok "SELECT / INSERT / UPDATE / DELETE: hiçbir rolde değişmedi"
  cmp -s "$IS/$E-veri-once.txt" "$IS/$E-veri-sonra.txt" && ok "veri: $(grep -c '^NOTICE' "$IS/$E-veri-once.txt") tablonun satır md5'i aynı" || dur "veri değişti"
  [ "$(grep '^ozet|islev_parmak_izi' "$IS/$E-sonra.txt")" = "ozet|islev_parmak_izi|7c26f4b1f160d026a42181b4c8f5e391" ] && ok "işlev tanımları aynı (7c26f4b1…)" || dur "işlev izi"
  icerir 'DUR (K2) — HEDEF boş' -v onay=DENE -d p3s_d -f $D && ok "ikinci çalıştırma → DUR (HEDEF boş)" || dur "ikinci çalıştırma"
  cp "$IS/$E-sonra.txt" "$KOK/test/temiz-kurulum/cikti/p3-daralt-p2-sonra-pg$E.txt"
  cp "$IS/$E-once.txt" "$KOK/test/temiz-kurulum/cikti/p3-daralt-p2-once-pg$E.txt"
  # 6) geri alma
  icerir 'DENE — bütün denetimler geçti' -v onay=DENE -d p3s_d -f $G && ok "geri alma DENE: temiz, geri alındı" || dur "geri alma DENE"
  p2 p3s_d | cmp -s - "$IS/$E-sonra.txt" && ok "geri alma DENE sonrası p2 değişmedi" || dur "geri alma DENE iz bıraktı"
  calis -v onay=GERIAL -d p3s_d -f $G > "$IS/$E-geri.txt" || true
  grep -q 'GERİ ALMA TAMAM' "$IS/$E-geri.txt" && ok "GERIAL: $(grep -o '[0-9]* kalem, [0-9]* GRANT komutu' "$IS/$E-geri.txt")" || { dur "GERIAL"; cat "$IS/$E-geri.txt"; }
  p2 p3s_d | cmp -s - "$IS/$E-once.txt" && ok "geri alma sonrası p2 = daraltma öncesi" || dur "geri alma p2 farklı"
  acl p3s_d | cmp -s - "$IS/$E-acl-once.txt" && ok "geri alma sonrası public ACL kümesi ($(wc -l < "$IS/$E-acl-once.txt") satır) = daraltma öncesi" || dur "geri alma ACL farklı"
  # 7) bilgi: Supabase varsayılanı olmayan düz kurulum
  taban p3s_duz hayir; kur p3s_duz
  calis -v onay=DENE -d p3s_duz -f $D > "$IS/$E-duz.txt" || true
  echo "   bilgi — düz kurulum (Supabase varsayılanı yok): $(grep -oE 'HEDEF toplam .*|DUR \(K2\) — HEDEF boş' "$IS/$E-duz.txt" | head -1)"
  grep 'NOTICE:  HEDEF [a-z]' "$IS/$E-duz.txt" | sed 's/^NOTICE:  /     /' || true
  for d in p3s_sb p3s_d p3s_duz; do psql -X -q -d postgres -c "drop database if exists $d" > /dev/null; done
}

sunucu 16 "$P16_HOST" "$P16_PORT"
sunucu 17 "$P17_HOST" "$P17_PORT"
if [ $HATA = 1 ]; then echo "SONUÇ: HATA"; exit 1; elif [ $EKSIK = 1 ]; then echo "SONUÇ: EKSİK (bir sunucu ölçülmedi)"; exit 1; else echo "SONUÇ: TEMİZ"; fi
