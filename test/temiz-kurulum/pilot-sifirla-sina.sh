#!/usr/bin/env bash
# =====================================================================================================================
#  PİLOT SIFIRLAMA SINAMASI (YEREL; 18 Aralık 2026, wplan 248 §2.4) — r1 envanteri + r2 sıfırlaması + 276db505 yeniden kurulumu
# =====================================================================================================================
#  Pilotun durumu yerelde yeniden kurulur: ICU en-US veritabanı + supabase-taklit + Supabase'e ait "dokunulmamalı" örnek nesneler
#  (auth.users, storage şeması + satır, extensions şeması + pgcrypto, realtime şeması, supabase_realtime yayını, olay tetikleyicisi),
#  ardından 42d8725b kur.sh supabase kipinde — pilot gibi adım 75'te durur. Sonra:
#   1) r1 envanteri → 99 GENEL 74-DURUMU;  2) korumalar: onaysız / yanlış onay / dış bağımlılık / iş verisi / 107 kurulu taban → DUR, değişiklik yok;
#   3) r2 DENE → geri alınır (r1 yine 74-DURUMU);  4) r2 SIFIRLA → P-0b BOŞ; şema dökümü kurulum öncesi tabanla aynı (beklenen tek fark:
#      public varsayılan hakları — rls-kimlik.sql; r2 bunlara dokunmaz);  5) 276db505 kur.sh supabase kipi → 107 adım; şema dökümü aynı
#      tabana TAZE kurulumla birebir; p2 hak envanteri beklenen dosyayla aynı; veri (ayar satırları) sıra / zaman / kimlik dışında aynı.
#  Kendi veritabanlarını (k25s_*) siler ve yeniden açar. Kullanım: test/temiz-kurulum/pilot-sifirla-sina.sh [yeni_commit]
# =====================================================================================================================
set -euo pipefail
cd "$(dirname "$0")/../.."
YENI=${1:-276db505}; ESKI=42d8725b
export PGUSER=${PGUSER:-postgres} PGHOST=${PGHOST:-localhost}
IS=$(mktemp -d "${TMPDIR:-/tmp}/pilot-sifirla.XXXXXX"); trap 'rm -rf "$IS"' EXIT
mkdir "$IS/eski" "$IS/yeni"; git archive $ESKI | tar -x -C "$IS/eski"; git archive $YENI | tar -x -C "$IS/yeni"
R1=stok-v2/pilot/r1-envanter-salt-okur.sql; R2=stok-v2/pilot/r2-sifirla-74.sql; P0=stok-v2/pilot/p0-bos-proje-salt-okur.sql
HATA=0; ok() { echo "  ✓ $1"; }; dur() { echo "  ✗ $1"; HATA=1; }
for d in k25s_taban k25s_r74 k25s_taze k25s_neg; do psql -X -q -d postgres -c "drop database if exists $d" > /dev/null; done
taban() {
  psql -X -q -d postgres -c "create database $1 template template0 encoding 'UTF8' locale_provider icu icu_locale 'en-US' lc_collate 'C.UTF-8' lc_ctype 'C.UTF-8'"
  psql -X -q -v ON_ERROR_STOP=1 -d $1 -f "$IS/eski/stok-v2/test/supabase-taklit.sql" > /dev/null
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
}
dok() { pg_dump -s "$1" | grep -vE '^--|^\\(un)?restrict|^$'; }
kur() { (cd "$IS/$1" && echo KUR | KUR_KIP=supabase YONETICI_EPOSTA=yonetici@ornek.local bash stok-v2/temiz-kurulum/kur.sh "$2") > "$IS/kur-$2-$1.txt" 2>&1 || true; }
r1() { psql -X -A -F' | ' -d "$1" -f $R1 | grep '^99 ' | grep -oE '74-DURUMU|FARKLI'; }
r2() { psql -X -v ON_ERROR_STOP=1 ${2:+-v onay=$2} -d "$1" -f $R2 2>&1 | grep -oE 'DUR \(K[0-9]\)|DUR — onay verilmedi|DENE — bütün|R-2 TAMAM' | head -1; }
pubsay() { psql -X -At -d "$1" -c "select count(*) from pg_class where relnamespace = 'public'::regnamespace"; }

echo "── 0. Pilot öykünmesi: taban + $ESKI kur.sh (supabase kipi) → adım 75'te durmalı"
taban k25s_taban; dok k25s_taban > "$IS/taban.sql"
taban k25s_r74; kur eski k25s_r74
[ "$(grep -c '✓' "$IS/kur-k25s_r74-eski.txt")" = 74 ] && grep -q 'DUR — adım 75 .*8b1872dccbe9bc2ade7597ba27a76760' "$IS/kur-k25s_r74-eski.txt" \
  && ok "74 adım kuruldu, adım 75 pilotla aynı parmak iziyle (8b1872dc…) durdu" || dur "74-durumu üretilemedi"
echo "── 1. r1 envanteri"
[ "$(r1 k25s_r74)" = 74-DURUMU ] && ok "r1: 74-DURUMU" || dur "r1: $(r1 k25s_r74)"
psql -X -A -F' | ' -d k25s_r74 -f $R1 | sed -n '2,15p' | cut -c1-200 | sed 's/^/      /'
echo "── 2. Korumalar (hiçbiri değişiklik yapmamalı)"
once=$(pubsay k25s_r74)
[ "$(r2 k25s_r74)" = "DUR — onay verilmedi" ] && ok "onaysız → DUR" || dur "onaysız"
[ "$(r2 k25s_r74 evet)" = "DUR (K1)" ] && ok "yanlış onay → K1" || dur "yanlış onay"
psql -X -q -d postgres -c "create database k25s_neg template k25s_r74"
psql -X -q -d k25s_neg -c "create view extensions.dis_gorunum as select id from public.birim"
[ "$(r2 k25s_neg SIFIRLA)" = "DUR (K4)" ] && [ "$(r1 k25s_neg)" = FARKLI ] && ok "public'e bağlı dış görünüm → K4 (r1 FARKLI)" || dur "dış bağımlılık"
psql -X -q -d k25s_neg -c "drop view extensions.dis_gorunum" -c "alter table public.urunler disable trigger user" -c "insert into public.urunler(id, ad) values ('x', 'x')"
[ "$(r2 k25s_neg SIFIRLA)" = "DUR (K3)" ] && [ "$(r1 k25s_neg)" = FARKLI ] && ok "iş verisi → K3 (r1 FARKLI)" || dur "iş verisi"
[ "$(pubsay k25s_r74)" = "$once" ] && [ "$(pubsay k25s_neg)" = "$once" ] && ok "korumalardan sonra public nesne sayısı aynı ($once)" || dur "koruma sonrası değişiklik"
echo "── 3. DENE (geri alınmalı)"
[ "$(r2 k25s_r74 DENE)" = "DENE — bütün" ] && [ "$(r1 k25s_r74)" = 74-DURUMU ] && ok "DENE: denetimler geçti, geri alındı; r1 yine 74-DURUMU" || dur "DENE"
echo "── 4. SIFIRLA"
[ "$(r2 k25s_r74 SIFIRLA)" = "R-2 TAMAM" ] && ok "SIFIRLA tamam" || dur "SIFIRLA"
psql -X -A -F' | ' -d k25s_r74 -f $P0 | grep -q "^99 | GENEL: BOŞ" && ok "P-0b: BOŞ" || dur "P-0b boş değil"
[ "$(psql -X -At -d k25s_r74 -c 'select count(*) from storage.buckets')" = 1 ] && ok "storage.buckets satırı duruyor" || dur "storage satırı"
diff "$IS/taban.sql" <(dok k25s_r74) > "$IS/fark.txt" || true
if [ "$(grep -c '^[<>]' "$IS/fark.txt")" = 2 ] && [ "$(grep -c '^> ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON \(SEQUENCES\|TABLES\) TO authenticated;' "$IS/fark.txt")" = 2 ]; then
  ok "şema dökümü kurulum öncesi tabanla aynı; tek fark beklenen 2 varsayılan hak satırı (rls-kimlik.sql; r2 dokunmaz)"
else dur "taban farkı beklenenden farklı:"; cat "$IS/fark.txt"; fi
echo "── 5. $YENI yeniden kurulumu (sıfırlanan taban) ve TAZE kurulum (yeni taban)"
kur yeni k25s_r74; taban k25s_taze; kur yeni k25s_taze
for d in k25s_r74 k25s_taze; do
  n=$(grep -c '✓' "$IS/kur-$d-yeni.txt"); iz=$(grep -o 'parmak izi: [0-9a-f]*' "$IS/kur-$d-yeni.txt" | cut -d' ' -f3)
  [ "$n" = 107 ] && grep -q 'TEMİZ KURULUM TAMAM' "$IS/kur-$d-yeni.txt" && [ "$iz" = 7c26f4b1f160d026a42181b4c8f5e391 ] \
    && ok "$d: 107 adım, işlev parmak izi $iz" || { dur "$d kurulumu"; tail -3 "$IS/kur-$d-yeni.txt"; }

done
P2=stok-v2/pilot/p2-hak-envanteri-salt-okur.sql
cmp -s <(dok k25s_r74) <(dok k25s_taze) && ok "şema + hak dökümü: sıfırla+kur = taze kur ($(dok k25s_taze | md5sum | cut -c1-32))" || dur "şema dökümü farklı"
for d in k25s_r74 k25s_taze; do
  psql -X -At -d $d -f $P2 | cmp -s - stok-v2/pilot/p2-hak-beklenen-1.744.959.txt && ok "$d: p2 hak envanteri = beklenen" || dur "$d p2 farklı"; done
veri() { pg_dump -a -n public "$1" 2>/dev/null | grep -vE '^--|^\\(un)?restrict|^$|^SET' | sed -E 's/[0-9]{4}-[0-9]{2}-[0-9]{2} [0-9:.]+\+00/ZAMAN/g; s/^[0-9]+\t//' | sort; }
cmp -s <(veri k25s_r74) <(veri k25s_taze) && ok "kurulum ayar satırları aynı (satır sırası / zaman / sıra kimliği dışında)" || dur "veri farklı"
[ $HATA = 0 ] && echo "SONUÇ: TEMİZ" || { echo "SONUÇ: HATA"; exit 1; }
