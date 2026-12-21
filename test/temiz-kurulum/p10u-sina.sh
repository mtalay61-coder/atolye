#!/bin/bash
# P-10 UYGULA (stok-v2/pilot/p10-m21-uygula.sql) YEREL sınaması — 21 Aralık 2026. YALNIZ YEREL PG16; pilota bağlanmaz.
# Taban: p9k5 şablon veritabanı (temiz kurulum + M12–M20; M21 yok). Dosyalar geçici klasöre DEĞİŞTİRİLMEDEN kopyalanır; pilota özel
# beklenen dosyaların yerine AYNI ADLA yerel (PG16) beklenenler konur (-v yerel_beklenen=evet). Ölçümler U-B1 … U-B10.
KOK=$(cd "$(dirname "$0")/../.." && pwd); export PGUSER=${PGUSER:-postgres} PGHOST=${PGHOST:-localhost}
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT; mkdir -p $T/stok-v2/pilot $T/stok-v2/model2; cd $KOK/stok-v2
cp pilot/p10-m21-uygula.sql pilot/p2-hak-envanteri-salt-okur.sql $T/stok-v2/pilot/; cp model2/M21-kasa-sil-tek-islem*.sql $T/stok-v2/model2/
B6=p2-hak-beklenen-1.744.976-m12-m20-pg17-pebqvacukggzgbdpnpab.txt; B7=p2-hak-beklenen-1.744.977-m12-m21-pg17-pebqvacukggzgbdpnpab.txt
cp pilot/p2-hak-beklenen-1.744.976-m12-m20.txt $T/$B6; cp pilot/p2-hak-beklenen-1.744.977-m12-m21.txt $T/$B7
cd $T/stok-v2/pilot; yerlestir(){ cp $T/$B6 $B6; cp $T/$B7 $B7; }; yerlestir
run(){ psql -X -At -v ON_ERROR_STOP=1 -d p10u "$@" -f p10-m21-uygula.sql > log.txt 2>&1; echo $?; }
m21(){ psql -X -At -d p10u -c "select count(*) from pg_proc where proname in ('kasa_hesap_sil','m21__hata','m21_kasa_kapat_kapisi')"; }
fresh(){ psql -q -d postgres -c "drop database if exists p10u" -c "create database p10u template p9k5" >/dev/null; }
sonuc(){ echo "$1 | rc=$2 | m21_islev=$(m21) | $(grep -E 'DUR|SONUC' log.txt | head -1 | cut -c1-150)"; }
fresh
r=$(run -v yerel_beklenen=evet); sonuc "U-B1 onay yok" $r
r=$(run -v yerel_beklenen=evet -v onay=DENE); sonuc "U-B2 onay=DENE" $r
r=$(run -v onay=UYGULA); sonuc "U-B3 proje yok (yerel kip yok)" $r
sed -i '5s/$/X/' $B6; r=$(run -v yerel_beklenen=evet -v onay=UYGULA); sonuc "U-B4 öncesi envanter farklı" $r; grep '^once|' log.txt; yerlestir
sed -i '700s/$/X/' $B7; r=$(run -v yerel_beklenen=evet -v onay=UYGULA); sonuc "U-B5 kurulum sonrası envanter farklı (commit olmamalı)" $r; grep '^kurulum|fark' log.txt; yerlestir
n=$(wc -l < $T/$B7); head -n $((n-1)) $T/$B7 > $B7; r=$(run -v yerel_beklenen=evet -v onay=UYGULA); sonuc "U-B6 beklenen son satırı eksik (commit olmamalı)" $r; grep "^kurulum|fark" log.txt; yerlestir
r=$(run -v yerel_beklenen=evet -v onay=UYGULA); sonuc "U-B7 başarılı yol" $r; echo "---- U-B7 günlük:"; cat log.txt; echo "----"
diff --strip-trailing-cr p10-uygula-3-commit-sonrasi.txt $B7 >/dev/null && echo "U-B8 commit sonrası envanter = 977 beklenen: AYNI" || echo "U-B8 FARK"
r=$(run -v yerel_beklenen=evet -v onay=UYGULA); sonuc "U-B9 ikinci çalıştırma" $r; grep 'M21_yok' log.txt
psql -X -q -v ON_ERROR_STOP=1 -d p10u -f ../model2/M21-kasa-sil-tek-islem-geri-al.sql >/dev/null 2>&1; g=$?
psql -X -At -d p10u -f p2-hak-envanteri-salt-okur.sql > geri.txt; diff -q geri.txt $B6 >/dev/null && d=AYNI || d=FARK
echo "U-B10 M21-geri-al rc=$g · envanter = 976 beklenen: $d · m21_islev=$(m21)"
psql -q -d postgres -c "drop database p10u" >/dev/null
