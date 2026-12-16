#!/usr/bin/env bash
# A1–A4 TAKIMLARI BİRLEŞİK ŞABLONDA — tek komut (17 Aralık, 241 YÖ-2). YALNIZ YEREL; kendi tabanlarını kurar / siler (tk_birlesik_m70a + takımların
# m2t_* / m3t_* kopyaları). Şablon: birlesik-sablon.sh (zincir §0–2 + deneme verisi + K1 kasa + M7-0a). Takımlar M1…M4'ü kendileri kurar.
# Çıktı: test/temiz-kurulum/cikti/a1-a4-birlesik-kosu.txt (her takımın SONUÇ satırı + kalanlar). Ayrıntılı günlükler $TMPDIR altında, silinir.
# Kullanım: test/temiz-kurulum/birlesik-takimlar.sh   (a4 K grubu dışarıda: den_canli485 şablonu gerekir — yok)
set -uo pipefail
cd "$(dirname "$0")/../.."
export PGUSER=${PGUSER:-postgres} PGHOST=${PGHOST:-localhost}
CIKTI=test/temiz-kurulum/cikti/a1-a4-birlesik-kosu.txt
IS=$(mktemp -d "${TMPDIR:-/tmp}/btak.XXXXXX"); trap 'rm -rf "$IS"' EXIT
M=stok-v2/model2
M4="$M/M4-mali.sql $M/M4-2-hakedis-taslak.sql $M/M4-3-hakedis-onay.sql $M/M4-4-hakedis-duzeltme.sql $M/M4-5-s3-butunluk.sql $M/M4-5b-pasif-varyant.sql"
: > "$IS/c"
yaz() { echo "$*" | tee -a "$IS/c"; }
yaz "# A1–A4 takımları birleşik şablonda — $(grep -o 'const SURUM = "[0-9.]*"' src/015-sabitler.jsx | cut -d'"' -f2) · şablon tk_birlesik_m70a"
bash test/temiz-kurulum/birlesik-sablon.sh tk_birlesik_m70a > "$IS/sablon.txt" 2>&1 || { yaz "KALDI şablon — $(tail -2 "$IS/sablon.txt")"; sed "s#$PWD#<depo>#g" "$IS/c" > "$CIKTI"; exit 1; }
yaz "$(tail -1 "$IS/sablon.txt")"
kos() { # ad, komut…
  local ad=$1; shift
  ( export M2_SABLON=tk_birlesik_m70a; "$@" ) > "$IS/$ad.log" 2>&1; local rc=$?
  yaz "$ad rc=$rc · $(grep -h '^SONUÇ' "$IS/$ad.log" | tail -1)"
  grep -h '^✗' "$IS/$ad.log" | cut -c1-300 | sed 's/^/    /' | tee -a "$IS/c"
  [ $rc = 0 ] || TOPLAM_KALAN=1
}
TOPLAM_KALAN=0
kos "a1 (M2+M3+M4)" env M2_EK=$M/M2-ayirma.sql M3_EK=$M/M3-uretim.sql M4_EK="$M4" node test/model2/a1-sinama.js
kos "a1 (yalnız M2)" env M2_EK=$M/M2-ayirma.sql node test/model2/a1-sinama.js
kos "a1 (yalnız M1)" node test/model2/a1-sinama.js
kos "a2 (M3+M4; A,Y,T,G,R,K,I,V)" env M3_EK=$M/M3-uretim.sql M4_EK="$M4" node test/model2/a2-sinama.js A,Y,T,G,R,K,I,V
# Ş grubu M3_EK ile seçilmez (M2 kurulum / geri alma ölçümü — takım kendi kurar); ayrı, paketsiz koşulur.
kos "a2 (Ş; paketsiz)" node test/model2/a2-sinama.js S
kos "a3 (A3_M4 A3_M44 A3_M45 A3_M45B)" env A3_M4=1 A3_M44=1 A3_M45=1 A3_M45B=1 node test/model2/a3-sinama.js
kos "a4 (A4_M44; K dışındaki gruplar G,E,B,T,A,S,R,Y,O,N,P,D)" env A4_M44=1 node test/model2/a4-sinama.js G,E,B,T,A,S,R,Y,O,N,P,D
yaz "# GENEL: $([ $TOPLAM_KALAN = 0 ] && echo 'bütün takımlar rc=0' || echo 'KALAN VAR')"
sed "s#$PWD#<depo>#g" "$IS/c" > "$CIKTI"
exit $TOPLAM_KALAN
