#!/bin/bash
# M7b1-fk kurulum / geri alma / önkoşul sınaması (yalnız yerel geçici veritabanları; şablon den210y_m7c / den210y_m7b).
set -u
K=stok-v2/model2/M7b1-cari-fis-kasa-gizliligi.sql; G=stok-v2/model2/M7b1-cari-fis-kasa-gizliligi-geri-al.sql
P="psql -U postgres -h localhost -X -q"
SN=$(dirname "$0")/m7b1fk-iz.sh
yeni() { dropdb -U postgres -h localhost --if-exists "$1" 2>/dev/null; createdb -U postgres -h localhost -T "$2" "$1"; }
uygula() { $P -v ON_ERROR_STOP=1 -d "$1" -f "$2" >/dev/null 2>"$3.err"; echo $?; }
iz() { PGUSER=postgres PGHOST=localhost bash "$SN" "$1" | md5sum | cut -c1-32; }
hata() { grep -o "ERROR: .*" "$1.err" | head -1 | cut -c1-160; }
D=m7b1fk_sina_$$
yeni $D den210y_m7c; once=$(iz $D)
echo "1 kurulum (m7c): rc=$(uygula $D $K /tmp/yeni-$$-a)"; kur=$(iz $D)
echo "2 ikinci kurulum (tekrar): rc=$(uygula $D $K /tmp/yeni-$$-b) · iz aynı: $([ "$(iz $D)" = "$kur" ] && echo evet || echo HAYIR)"
echo "3 geri al: rc=$(uygula $D $G /tmp/yeni-$$-c) · m7c ile birebir: $([ "$(iz $D)" = "$once" ] && echo evet || echo HAYIR)"
uygula $D $K /tmp/yeni-$$-d >/dev/null
$P -d $D -c "select public.mali_gizlilik_ayarla('cari', true)" >/dev/null; acik=$(iz $D)
echo "4 bayrak açıkken geri al: rc=$(uygula $D $G /tmp/yeni-$$-e) · $(hata /tmp/yeni-$$-e) · değişmedi: $([ "$(iz $D)" = "$acik" ] && echo evet || echo HAYIR)"
echo "5 bayrak açıkken kurulum: rc=$(uygula $D $K /tmp/yeni-$$-f) · $(hata /tmp/yeni-$$-f) · değişmedi: $([ "$(iz $D)" = "$acik" ] && echo evet || echo HAYIR)"
$P -d $D -c "select public.mali_gizlilik_ayarla('cari', false)" >/dev/null
echo "6 bayrak kapalı → geri al: rc=$(uygula $D $G /tmp/yeni-$$-g) · m7c ile birebir: $([ "$(iz $D)" = "$once" ] && echo evet || echo HAYIR)"
$P -d $D -c "create or replace function public.lst_belge(p_tablo text) returns jsonb language sql stable as \$\$ select '[]'::jsonb \$\$" >/dev/null 2>&1
deg=$(iz $D)
echo "7 lst_belge gövdesi değiştirilmiş: rc=$(uygula $D $K /tmp/yeni-$$-h) · $(hata /tmp/yeni-$$-h) · değişmedi: $([ "$(iz $D)" = "$deg" ] && echo evet || echo HAYIR)"
dropdb -U postgres -h localhost $D
yeni $D den210y_m7b; b=$(iz $D)
echo "8 M7b1-cari kurulu değil (m7b): rc=$(uygula $D $K /tmp/yeni-$$-i) · $(hata /tmp/yeni-$$-i) · değişmedi: $([ "$(iz $D)" = "$b" ] && echo evet || echo HAYIR)"
dropdb -U postgres -h localhost $D
rm -f /tmp/yeni-$$-*.err
