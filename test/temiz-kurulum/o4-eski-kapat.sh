#!/usr/bin/env bash
# 245 Ö-5 / 241 §8.8 O-4 — eski projeyi yazmaya kapatma betiğinin YEREL sınaması (canlıya bağlanmaz). Taban: canlı yapısındaki yerel
# kopya `den210y_m7g` (sürüm kapısı + 41 tetikleyici) → `tk_o4k` (kendi kopyası; varsa durur, silme yapılmaz).
# Ölçülenler:
#   O4-0 önce: eski istemci (taban kapısı sürümü) oturumla yazabilir
#   O4-1 kapatma tek işlemde TAMAM; kapı 99999.0.0; yedek satırında önceki değer
#   O4-2 aynı eski istemci yazması AT001 ile reddedilir, satır yazılmaz; en yeni sürüm başlığı (1.744.943) da reddedilir
#   O4-3 oturumla OKUMA açık
#   O4-4 SQL Editor (JWT yok) yazması geçer (bilerek — betik başlığı)
#   O4-5 ikinci kapatma DURUR ve önceki değeri ezmez
#   O4-6 rapor kapsanmayan yazılabilir tabloları adıyla verir
#   O4-7 geri al: kapı önceki değere, yedek tablosu yok, eski istemci yeniden yazabilir; ikinci geri al DURUR
set -uo pipefail
cd "$(dirname "$0")/../.."
export PGUSER=${PGUSER:-postgres} PGHOST=${PGHOST:-localhost}
DB=${O4_DB:-tk_o4k}; SAB=${O4_SABLON:-den210y_m7g}; EP=ali@atolye.local
KAPAT=stok-v2/temiz-kurulum/eski-proje-yazma-kapat.sql; GERI=stok-v2/temiz-kurulum/eski-proje-yazma-kapat-geri-al.sql
OK=0; KO=0; iyi() { OK=$((OK + 1)); echo "  ✓ $*"; }; kotu() { KO=$((KO + 1)); echo "  ✗ $*"; }
q() { psql -X -At -d "$DB" -c "$1"; }
[ "$(psql -X -At -d postgres -c "select count(*) from pg_database where datname = '$DB'")" = 0 ] || { echo "DUR — $DB zaten var"; exit 2; }
psql -X -q -d postgres -c "create database $DB template $SAB" || exit 2
# oturumlu yazma (PostgREST benzetimi: JWT iddiası + sürüm başlığı + authenticated rolü); çıktı tek satıra katılır: hatasız ise
# "kabul" ile biter, hata varsa ERROR / AT001 metnini taşır (yalnız son satır okunursa psql'in CONTEXT satırı kalıyordu).
oturum() { # sürüm, sql
  psql -X -At -d "$DB" -v ON_ERROR_STOP=1 2>&1 <<SQL | tr '\n' ' ' | sed 's/ *$//' 
begin;
select set_config('request.jwt.claims', '{"role":"authenticated","email":"$EP"}', true), set_config('request.headers', '{"x-atolye-surum":"$1"}', true) \\g /dev/null
set local role authenticated;
$2
commit;
select 'kabul';
SQL
}
kabulMu() { [[ "$1" == *kabul && "$1" != *ERROR* ]]; }
ESKI=$(q "select min_istemci_surum from stk_ayar where id = 'tekil'")
echo "# taban $SAB kopyası; kapı $ESKI"
r=$(oturum "$ESKI" "insert into public.cariler (id, unvan, tip, ek) values ('o4-a', 'O4 A', 'Müşteri', '{}');")
kabulMu "$r" && iyi "O4-0 önce: eski istemci ($ESKI) oturumla yazdı" || kotu "O4-0 önce yazma: $r"

out=$(psql -X -At -v ON_ERROR_STOP=1 -d "$DB" -f $KAPAT 2>&1); rc=$?
[ $rc = 0 ] && [ "$(q "select min_istemci_surum from stk_ayar where id = 'tekil'")" = 99999.0.0 ] && [ "$(q "select onceki from eski_proje_kapi_yedek")" = "$ESKI" ] \
  && iyi "O4-1 kapatma TAMAM; kapı 99999.0.0, yedekte önceki $ESKI" || kotu "O4-1 rc=$rc $(echo "$out" | tail -2)"
echo "$out" | grep -q "kapsanmayan yazılabilir tablo: " && iyi "O4-6 rapor — $(echo "$out" | grep 'kapsanmayan')" || kotu "O4-6 rapor yok"

r=$(oturum "$ESKI" "insert into public.cariler (id, unvan, tip, ek) values ('o4-b', 'O4 B', 'Müşteri', '{}');")
[[ "$r" == *AT001* ]] && [ "$(q "select count(*) from cariler where id = 'o4-b'")" = 0 ] && iyi "O4-2 eski istemci yazması AT001, satır yok" || kotu "O4-2 $r"
r=$(oturum "1.744.943" "update public.cariler set unvan = 'O4 A2' where id = 'o4-a';")
[[ "$r" == *AT001* ]] && [ "$(q "select unvan from cariler where id = 'o4-a'")" = "O4 A" ] && iyi "O4-2 yeni sürüm başlığı da AT001, satır değişmedi" || kotu "O4-2b $r"
r=$(oturum "$ESKI" "select count(*) from public.cariler;")
kabulMu "$r" && iyi "O4-3 oturumla okuma açık" || kotu "O4-3 $r"
q "insert into public.cariler (id, unvan, tip, ek) values ('o4-c', 'O4 C', 'Müşteri', '{}')" >/dev/null 2>&1 && iyi "O4-4 SQL Editor (JWT yok) yazması geçti (bilerek)" || kotu "O4-4 editor yazması"

out=$(psql -X -At -v ON_ERROR_STOP=1 -d "$DB" -f $KAPAT 2>&1); rc=$?
[ $rc != 0 ] && echo "$out" | grep -q "zaten kapatılmış" && [ "$(q "select onceki from eski_proje_kapi_yedek")" = "$ESKI" ] \
  && iyi "O4-5 ikinci kapatma DURDU, önceki değer korundu" || kotu "O4-5 rc=$rc"

out=$(psql -X -At -v ON_ERROR_STOP=1 -d "$DB" -f $GERI 2>&1); rc=$?
[ $rc = 0 ] && [ "$(q "select min_istemci_surum from stk_ayar where id = 'tekil'")" = "$ESKI" ] && [ "$(q "select to_regclass('public.eski_proje_kapi_yedek') is null")" = t ] \
  && iyi "O4-7 geri al: kapı $ESKI, yedek tablosu kaldırıldı" || kotu "O4-7 rc=$rc $(echo "$out" | tail -1)"
r=$(oturum "$ESKI" "insert into public.cariler (id, unvan, tip, ek) values ('o4-d', 'O4 D', 'Müşteri', '{}');")
kabulMu "$r" && iyi "O4-7 geri alma sonrası eski istemci yeniden yazdı" || kotu "O4-7b $r"
out=$(psql -X -At -v ON_ERROR_STOP=1 -d "$DB" -f $GERI 2>&1); rc=$?
[ $rc != 0 ] && echo "$out" | grep -q "kapatılmamış" && iyi "O4-7 ikinci geri al DURDU" || kotu "O4-7c rc=$rc"

echo "SONUÇ: $OK ✓ / $KO ✗"
[ $KO = 0 ]
