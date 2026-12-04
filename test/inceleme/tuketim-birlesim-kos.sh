#!/usr/bin/env bash
# YENİ / ESKİ İSTEMCİ BİRLEŞİMLERİ (İşi Ver bir sürümle, Teslim Al öbür sürümle; aynı veritabanı) — ekran-tuketim-hassasiyet.js aşamaları.
# Kullanım: YENI_AGAC=<yeni istemci ağacı (1.744.130)> ESKI_AGAC=<1.744.124 ağacı> KOPRU_PG=<pg> tuketim-birlesim-kos.sh
# C1: yeni İşi Ver → eski Teslim Al.  C2: eski İşi Ver (yükseltmeden önce verilmiş iş) → yeni Teslim Al.
# Beklenen: R18'de eski Teslim Al reddedilir (hiçbir şey yazılmaz); yeni Teslim Al işteki verilen miktarı OLDUĞU GİBİ (6 hane) tüketir.
# R17'de ikisi de bugünkü kural (2 hane). Her durumda işteki verilen miktarlar teslimde değişmez.
cd "$(dirname "$0")"; kalan=0
kos() { local agac=$1; shift; env PW_CHROMIUM=${PW_CHROMIUM:-/opt/pw-browsers/chromium} ISTEMCI_DIZIN=$agac KOPRU_PG=$KOPRU_PG "$@" timeout 1200 node ekran-tuketim-hassasiyet.js 2>&1 | grep -E "■|✓|✗|verilen:|teslim:|tüketim:|SONUÇ|HATA" ; return ${PIPESTATUS[0]}; }
for x in "b17_156 17" "b17_156_r18 18"; do set -- $x; T=$1; R=$2; DB=thb_$T
  echo "════ sunucu Paket R $R (şablon $T)"
  kos $YENI_AGAC EKRAN_SABLON=$T EKRAN_DB=$DB EKRAN_ASAMA=hazirla || kalan=$((kalan+1))
  kos $YENI_AGAC EKRAN_SABLON=$T EKRAN_DB=$DB EKRAN_ASAMA=ver:C1 || kalan=$((kalan+1))
  kos $ESKI_AGAC EKRAN_SABLON=$T EKRAN_DB=$DB EKRAN_ASAMA=al:C1 EKRAN_BEKLE=$([ $R -ge 18 ] && echo ret || echo eski) || kalan=$((kalan+1))
  kos $ESKI_AGAC EKRAN_SABLON=$T EKRAN_DB=$DB EKRAN_ASAMA=ver:C2 || kalan=$((kalan+1))
  kos $YENI_AGAC EKRAN_SABLON=$T EKRAN_DB=$DB EKRAN_ASAMA=al:C2 EKRAN_BEKLE=$([ $R -ge 18 ] && echo kesin || echo eski) || kalan=$((kalan+1))
done
echo "BİRLEŞİM: $kalan aşama kaldı"; exit $kalan
