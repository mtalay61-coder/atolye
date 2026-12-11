#!/usr/bin/env bash
# 210 kurulum gidiş-dönüşü ve ön koşul durdurmaları (yerel). Şablonlar: den_canli (den467 + canlı 178 gövdeleri 348a156 + damga
# 2026-12-07 18:43:28.583063+00; kapı 1.744.293 = canlı), den_canli485 (aynı + kapı 1.744.485), den_canli485_cr (aynı, beş gövdede satır sonu
# CR — canlıdaki ham md5'leri verir), den467 (eski 178), den206a (eski 206 kurulu), den485k (eski 205 kurulu).
# Koşu: bash kurulum-210-gidis-donus.sh   (yalnız k210_* adlı geçici veritabanları oluşturur / siler)
set -u
BURASI="$(cd "$(dirname "$0")" && pwd)"
cd "$BURASI/../../../.."
G=stok-v2/guvenlik; U=$G/210-rez-sunucu-hesap-uygula.sql; R=$G/210-rez-sunucu-hesap-geri-al.sql
P="psql -U postgres -h localhost -X -q"
md(){ $P -At -d "$1" -c "select string_agg(proname||'='||left(md5(prosrc),8)||'/'||left(md5(replace(prosrc,chr(13),'')),8), ' ' order by proname) from pg_proc where pronamespace='public'::regnamespace and proname in ('rez_tuketim_uygula','rez_tuketim_tamamla','fis_kes_rez','fis_iptal_rez','rez_fis_iptal_tetik','rez_sunucu_hesap','rez_sunucu_kilit','rez_sunucu_tetik')" -c "select coalesce(string_agg(tgname,',' order by tgname),'-') from pg_trigger where tgrelid='public.stk_fis'::regclass and tgname like 'rez_%'" | tr '\n' ' '; }
iz(){ $P -At -d "$1" -c "select md5(string_agg(proname||md5(prosrc), '' order by proname, oid)) from pg_proc where pronamespace='public'::regnamespace"; }
kos(){ $P -d "$1" -v ON_ERROR_STOP=1 -f "$2" 2>&1 | grep -E "ERROR" | sed 's/.*ERROR: *//' | cut -c1-150; }
yeni(){ $P -d postgres -c "drop database if exists $1" -c "create database $1 template $2" >/dev/null 2>&1; }
dur(){ local ad=$1 sablon=$2 dosya=$3 hazirla=${4:-}; yeni k210_d "$sablon"; [ -n "$hazirla" ] && { $P -d k210_d -v ON_ERROR_STOP=1 -c "$hazirla" >/dev/null || { echo "$ad → HAZIRLIK BAŞARISIZ"; return; }; }
  local o; o=$(iz k210_d); local e; e=$(kos k210_d "$dosya"); echo "$ad → ${e:-HATA YOK (DURMADI)} · işlevler değişti mi: $([ "$o" = "$(iz k210_d)" ] && echo hayır || echo EVET)"; }
echo "## 210 kurulum gidiş-dönüşü · uygula $(sha256sum $U | cut -c1-16) · geri al $(sha256sum $R | cut -c1-16)"
for t in den_canli485 den_canli485_cr; do
  yeni k210_a $t; echo "### $t"; echo "önce: $(md k210_a)"
  echo "1 uygula: $(kos k210_a $U)"; echo "   sonra: $(md k210_a)"
  echo "2 uygula yeniden: $(kos k210_a $U)"; echo "   sonra: $(md k210_a)"
  echo "3 geri al: $(kos k210_a $R)"; echo "   sonra: $(md k210_a)"
  echo "4 geri al yeniden (durmalı): $(kos k210_a $R)"
  echo "5 uygula (geri almadan sonra): $(kos k210_a $U)"; echo "   sonra: $(md k210_a)"
done
echo "### Durması gerekenler (hiçbir işlev değişmemeli)"
dur "B kapı 1.744.293 (canlı değer)" den_canli $U
dur "C damga boş" den_canli485 $U "update stk_ayar set rez_tuketim_kurulum = null"
dur "D eski 178 gövdesi (den467: 4b1d8062 / ad15d599)" den467 $U "update stk_ayar set min_istemci_surum = '1.744.485', rez_tuketim_kurulum = now()"
dur "E eski 206 kurulu (den206a)" den206a $U "update stk_ayar set rez_tuketim_kurulum = now()"
dur "F fis_kes_rez elle değişmiş" den_canli485 $U "create or replace function public.fis_kes_rez(p jsonb) returns jsonb language sql as 'select p'"
dur "G geri al, 210 kurulu değilken" den_canli485 $R
dur "H CR'li + rez_fis_iptal_tetik'te tek boşluk farkı" den_canli485_cr $U "$(cat "$BURASI/cr-boz-tetik.sql")"
dur "I eski 205 uygula (KURULMAYACAK)" den_canli485 $G/205-rez-iade-mahsup-uygula.sql
dur "J eski 206 uygula (KURULMAYACAK)" den_canli485 $G/206-rez-sunucu-hesap-uygula.sql
dur "K eski 205 geri al (KURULMAYACAK)" den485k $G/205-rez-iade-mahsup-geri-al.sql
dur "L eski 206 geri al (KURULMAYACAK)" den206a $G/206-rez-sunucu-hesap-geri-al.sql
dur "M SON DENETİM: rez_fis_iptal tetikleyicisi kapalı → uygula sonda geri alınmalı" den_canli485 $U "alter table public.stk_fis disable trigger rez_fis_iptal"
$P -d postgres -c "drop database if exists k210_a" -c "drop database if exists k210_d" >/dev/null 2>&1
