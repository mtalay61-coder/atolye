#!/bin/bash
# 156 KURULUM / GERİ ALMA SINAMASI (SQL Editor koşulları): LF ve CRLF satır sonuyla, ON_ERROR_STOP ile tek parça.
#   kurulum → ikinci kurulum (yeniden çalıştırılabilir) → değer varken geri al REDDEDİLMELİ (veri kaybı yok) → değer boşken geri al
#   → kalan sütun / tetikleyici / hy_ işlevi 0. Ayrıca dosyada `$$` dışında dolar işareti olmamalı (SQL Editor kuralı).
# Yorum içindeki `$$` da işlev gövdesini kapatır (4 Aralık'ta bir yorum yüzünden kurulum bozuldu — 84 sınamanın 65'i kaldı); bu
# sınama dosyayı GERÇEKTEN kurarak yakalar, metin taraması yetmez.
cd "$(dirname "$0")/../.."; SABLON=${1:-b12_vosyr17}
U=stok-v2/guvenlik/156-hammadde-renk-olcu-uygula.sql; G=stok-v2/guvenlik/156-hammadde-renk-olcu-geri-al.sql
for f in $U $G; do n=$(sed 's/\$\$//g' $f | grep -c '\$'); echo "dolar ($f): \$\$ dışında $n"; done
T=$(mktemp -d)
for kip in lf crlf; do
  if [ $kip = crlf ]; then sed 's/$/\r/' $U > $T/u.sql; sed 's/$/\r/' $G > $T/g.sql; else cp $U $T/u.sql; cp $G $T/g.sql; fi
  DB=hy_kurulum_$kip
  psql -X -q -d postgres -c "drop database if exists $DB" -c "create database $DB template $SABLON" 2>/dev/null
  P() { psql -X -q -At -v ON_ERROR_STOP=1 -d $DB "$@" 2>&1; }
  k1=$(P -f $T/u.sql | grep -c ERROR); k2=$(P -f $T/u.sql | grep -c ERROR); sv=$(P -c "select hy_surum()")
  # Şablonda hammadde kartı yok: değer taşıyan kart eklenir (jwt yok → tetikleyici serbest; amaç geri almanın veri varken durması).
  P -c "insert into urunler (id, ad, kategori, renk_kullanimi, olcu_kullanimi) values ('h-k','Kurulum Deneme','Hammadde','renksiz','olcusuz')" >/dev/null
  r=$(P -f $T/g.sql | grep -o 'geri alma: [0-9]* kartta' | head -1); d=$(P -c "select renk_kullanimi from urunler where id='h-k'")
  P -c "update urunler set renk_kullanimi=null, olcu_kullanimi=null where id='h-k'" >/dev/null
  g=$(P -f $T/g.sql | grep -c ERROR)
  kal=$(P -c "select (select count(*) from information_schema.columns where table_name='urunler' and column_name in ('renk_kullanimi','olcu_kullanimi'))||'+'||(select count(*) from pg_trigger where tgname in ('hy_kart_koru','rct_recete_koru_hy','hy_varyant_koru'))||'+'||(select count(*) from pg_proc where proname like 'hy\_%')")
  [ -n "$r" ] && r="reddedildi ($r)" || r="REDDEDİLMEDİ"
  echo "$kip: kurulum hata $k1 · ikinci kurulum hata $k2 · hy_surum $sv · değer varken geri al → $r, değer yerinde: ${d:-YOK} · boşken geri al hata $g · kalan sütun+tetikleyici+işlev $kal"
  psql -X -q -d postgres -c "drop database $DB" 2>/dev/null
done
rm -rf $T
