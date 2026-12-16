#!/usr/bin/env bash
# E-3 / 245 Ö-3 — kur.sh'ın Supabase kipi (KUR_KIP=supabase) YEREL sınaması. Gerçek Supabase'e BAĞLANMAZ; "Supabase'in hazır verdiği"
# auth şeması / rolleri, taklit dosyası ÖNCEDEN yüklenmiş boş bir yerel veritabanıyla canlandırılır.
# Ölçülenler:
#   K0 bilinmeyen kip → çıkış 2, hiçbir şey kurulmaz
#   K1 eski canlı proje kimliği PGHOST'ta → BAĞLANMADAN dur (bağlanmaya kalksa ad çözülemeyip başka ileti verirdi)
#   K2 olmayan hedef → "bağlanılamadı" ile dur
#   K3 dolu hedef (public'te tablo var) → dur, hedefteki tablo sayısı değişmez
#   K4 auth şeması / rolleri olmayan boş hedef + KUR → §0 denetiminde dur, public boş kalır
#   K5 taklitli boş hedef + yanlış onay → dur, public boş kalır
#   K6 taklitli boş hedef + KUR → kurulum TAMAM; auth.jwt() / auth.uid() tanımı DEĞİŞMEDİ (taklit yeniden çalışmadı);
#      public işlev parmak izi + tablo / görünüm sayısı + açık dönem + gizlilik bayrakları yerel kiple kurulan tabanla AYNI
# Kullanım: test/temiz-kurulum/e3-kur-kip.sh  (TMPDIR önerilir; veritabanları tk_e3s_* — sonunda bırakılır, silme yapılmaz)
set -uo pipefail
cd "$(dirname "$0")/../.."
export PGUSER=${PGUSER:-postgres} PGHOST=${PGHOST:-localhost}
K=stok-v2/temiz-kurulum/kur.sh; T=stok-v2/test/supabase-taklit.sql
EP=yonetici@ornek.local
OK=0; KO=0
iyi() { OK=$((OK + 1)); echo "  ✓ $*"; }
kotu() { KO=$((KO + 1)); echo "  ✗ $*"; }
q() { psql -X -At -d "$1" -c "$2"; }
yeni() { if [ "$(q postgres "select count(*) from pg_database where datname = '$1'")" != 0 ]; then echo "DUR — $1 zaten var (önce elle kaldırın)"; exit 2; fi
  psql -X -q -d postgres -c "create database $1 template template0 encoding 'UTF8' lc_collate 'C.UTF-8' lc_ctype 'C.UTF-8'" >/dev/null; }
tablo() { q "$1" "select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind in ('r','p','v','m')"; }
L=$(mktemp -d "${TMPDIR:-/tmp}/e3-kip.XXXXXX"); trap 'rm -rf "$L"' EXIT

echo "── K0 bilinmeyen kip"
KUR_KIP=xyz YONETICI_EPOSTA=$EP bash $K tk_e3s_yok > "$L/k0" 2>&1; rc=$?
[ $rc = 2 ] && grep -q "KUR_KIP yalnız" "$L/k0" && iyi "K0 çıkış 2, ileti adıyla" || kotu "K0 rc=$rc $(head -c 200 "$L/k0")"

echo "── K1 eski canlı kimliği"
PGHOST=db.mqdgucoomgqcvhvgixbl.supabase.invalid KUR_KIP=supabase YONETICI_EPOSTA=$EP bash $K postgres > "$L/k1" 2>&1 < /dev/null; rc=$?
[ $rc = 1 ] && grep -q "ESKİ CANLI" "$L/k1" && ! grep -qi "could not\|translate host" "$L/k1" && iyi "K1 bağlanmadan durdu" || kotu "K1 rc=$rc $(head -c 200 "$L/k1")"

echo "── K2 olmayan hedef"
KUR_KIP=supabase YONETICI_EPOSTA=$EP bash $K tk_e3s_olmayan > "$L/k2" 2>&1 < /dev/null; rc=$?
[ $rc = 1 ] && grep -q "bağlanılamadı" "$L/k2" && [ "$(q postgres "select count(*) from pg_database where datname = 'tk_e3s_olmayan'")" = 0 ] \
  && iyi "K2 durdu, veritabanı oluşturulmadı" || kotu "K2 rc=$rc $(head -c 200 "$L/k2")"

echo "── K3 dolu hedef"
yeni tk_e3s_dolu; psql -X -q -d tk_e3s_dolu -c "create table public.eski_veri (id int); insert into public.eski_veri values (1)"
once=$(tablo tk_e3s_dolu)
echo KUR | KUR_KIP=supabase YONETICI_EPOSTA=$EP bash $K tk_e3s_dolu > "$L/k3" 2>&1; rc=$?
[ $rc = 1 ] && grep -q "BOŞ projeye" "$L/k3" && [ "$(tablo tk_e3s_dolu)" = "$once" ] && [ "$(q tk_e3s_dolu "select count(*) from public.eski_veri")" = 1 ] \
  && iyi "K3 durdu; tablo sayısı $once, satır korunmuş" || kotu "K3 rc=$rc $(head -c 200 "$L/k3")"

echo "── K4 auth / roller olmayan boş hedef"
yeni tk_e3s_authsuz
# rolller küme genelindedir (bu kümede başka sınamalar kurmuş olabilir) — eksiklik auth şeması + işlevlerle canlandırılır.
echo KUR | KUR_KIP=supabase YONETICI_EPOSTA=$EP bash $K tk_e3s_authsuz > "$L/k4" 2>&1; rc=$?
[ $rc = 1 ] && grep -q "Supabase önkoşulu eksik: .*şema auth.*auth.jwt().*auth.uid()" "$L/k4" && [ "$(tablo tk_e3s_authsuz)" = 0 ] \
  && iyi "K4 §0 denetiminde durdu (eksikler adıyla); public boş" || kotu "K4 rc=$rc $(grep -m1 DUR "$L/k4" | head -c 300)"

echo "── K5 yanlış onay"
yeni tk_e3s_onaysiz; psql -X -q -v ON_ERROR_STOP=1 -d tk_e3s_onaysiz -f $T >/dev/null
echo evet | KUR_KIP=supabase YONETICI_EPOSTA=$EP bash $K tk_e3s_onaysiz > "$L/k5" 2>&1; rc=$?
[ $rc = 1 ] && grep -q "onay verilmedi" "$L/k5" && [ "$(tablo tk_e3s_onaysiz)" = 0 ] && iyi "K5 durdu; public boş" || kotu "K5 rc=$rc $(head -c 200 "$L/k5")"

echo "── K6 taklitli boş hedef + KUR (tam kurulum) ve yerel kiple karşılaştırma"
yeni tk_e3s_supa; psql -X -q -v ON_ERROR_STOP=1 -d tk_e3s_supa -f $T >/dev/null
# taklidin kendi auth işlevini "gerçek Supabase işlevi" yerine koy: gövdeye işaret ekle; kurulum §0'ı çalıştırsaydı işaret silinirdi.
psql -X -q -v ON_ERROR_STOP=1 -d tk_e3s_supa -c "comment on function auth.jwt() is 'gercek-supabase-isareti'"
authonce=$(q tk_e3s_supa "select md5(pg_get_functiondef('auth.jwt()'::regprocedure) || pg_get_functiondef('auth.uid()'::regprocedure))")
echo KUR | KUR_KIP=supabase YONETICI_EPOSTA=$EP bash $K tk_e3s_supa > "$L/k6s" 2>&1; rc=$?
[ $rc = 0 ] && grep -q "TEMİZ KURULUM TAMAM" "$L/k6s" && iyi "K6 supabase kipi TAMAM ($(grep -c '✓' "$L/k6s") adım satırı)" || kotu "K6 rc=$rc $(grep -m1 DUR "$L/k6s" | head -c 300)"
grep -q "taklit ATLANDI" "$L/k6s" && ! grep -q "supabase-taklit.sql" "$L/k6s" && iyi "K6 §0 taklit dosyası çalışmadı" || kotu "K6 §0 taklit çalıştı"
authsonra=$(q tk_e3s_supa "select md5(pg_get_functiondef('auth.jwt()'::regprocedure) || pg_get_functiondef('auth.uid()'::regprocedure))")
[ "$authonce" = "$authsonra" ] && [ "$(q tk_e3s_supa "select obj_description('auth.jwt()'::regprocedure, 'pg_proc')")" = gercek-supabase-isareti ] \
  && iyi "K6 auth.jwt() / auth.uid() tanımı ve işareti değişmedi" || kotu "K6 auth işlevleri değişti"
yeni_yerel=tk_e3s_yerel
if [ "$(q postgres "select count(*) from pg_database where datname = '$yeni_yerel'")" != 0 ]; then echo "DUR — $yeni_yerel zaten var"; exit 2; fi
YONETICI_EPOSTA=$EP bash $K $yeni_yerel > "$L/k6y" 2>&1; rc=$?
[ $rc = 0 ] && iyi "K6 yerel kip TAMAM (karşılaştırma tabanı)" || kotu "K6 yerel rc=$rc $(grep -m1 DUR "$L/k6y" | head -c 300)"
for satir in "açık dönem" "sürüm kapısı" "gizlilik" "tablolar" "işlevler" "iş verisi satırı"; do
  a=$(grep -m1 "^$satir" "$L/k6s"); b=$(grep -m1 "^$satir" "$L/k6y")
  [ -n "$a" ] && [ "$a" = "$b" ] && iyi "K6 özet aynı — $a" || kotu "K6 özet farklı: [$a] ≠ [$b]"
done

echo "SONUÇ: $OK ✓ / $KO ✗"
[ $KO = 0 ]
