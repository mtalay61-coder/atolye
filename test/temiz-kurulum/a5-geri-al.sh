#!/usr/bin/env bash
# M5 geri alma sınaması (yalnız yerel; kendi tabanlarını siler / kurar: tk_a5g_*).
#   G-1 A5 kaydı (SEV fişi) varken geri alma HİÇBİR ŞEY yapmadan durur (veri silinmez).
#   G-2 kayıtsız tabanda geri alma biter; şema, M5 kurulmamış başvuru tabanıyla birebir (pg_dump --schema-only md5).
#   G-3 geri alınmış tabana M5 yeniden kurulur; şema ilk kurulumla birebir.
# Başvuru tabanı: TK_A5G_ONCE (M5'siz zincir kurulumu) verilmezse kur.sh'tan M5 adımı çıkarılmış geçici bir kopya kullanılır.
set -u
cd "$(dirname "$0")/../.."
KOK=$(pwd)
IS=${TMPDIR:?TMPDIR gerekli (çalışma klasörü)}/a5g.$$; mkdir -p "$IS"
P="psql -X -q -At -U postgres -h localhost -v ON_ERROR_STOP=1"
CIKTI=${TK_CIKTI:-test/temiz-kurulum/cikti/a5-geri-al.txt}
gec=0; kal=0; : > "$IS/c"
yaz() { echo "$1" | tee -a "$IS/c"; }
ok() { if [ "$2" = 1 ]; then gec=$((gec + 1)); yaz "GEÇTİ $1 — $3"; else kal=$((kal + 1)); yaz "KALDI $1 — $3"; fi; }
md5s() { pg_dump -U postgres -h localhost --schema-only --no-owner "$1" | grep -v -E '^\\(un)?restrict ' | md5sum | cut -c1-32; }
kur() { $P -d postgres -c "drop database if exists $1" >/dev/null; YONETICI_EPOSTA=tk-yonetici@atolye.local "$2" "$1" > "$IS/kur-$1.txt" 2>&1; }

yaz "# M5 geri alma sınaması — paket stok-v2/model2/M5-satis-sevki.sql / -geri-al.sql"
kur tk_a5g_bir stok-v2/temiz-kurulum/kur.sh || { yaz "KALDI kurulum (M5'li) — $(tail -2 "$IS/kur-tk_a5g_bir.txt")"; exit 1; }
# M5'siz başvuru: aynı zincir, M5 satırı ve ona dayanan M8 (dilim 8 fatura; önkoşulu stk2_sevk_satir) satırı yok (geçici kopya depo içinde
# gizli dosya; iş bitince silinir). 17 Aralık: M8 zincire girdikten sonra yalnız M5'i çıkaran kopya M8 adımında duruyordu (sınama KALDI) —
# geri alma sırası M8 → M5, yeniden kurma M5 → M8.
GK=stok-v2/temiz-kurulum/.kur-m5siz-$$.sh
# E-1 (17 Aralık): M9 da M8'e dayanır → sıra M9 → M8 → M5, yeniden kurma M5 → M8 → M9.
grep -v -e 'M5-satis-sevki.sql' -e 'M8-fatura.sql' -e 'M9-fatura-duzeltme.sql' stok-v2/temiz-kurulum/kur.sh > "$GK"; chmod +x "$GK"
[ "$(diff stok-v2/temiz-kurulum/kur.sh "$GK" | grep -c '^<')" = 3 ] || { yaz "KALDI M5 / M8 / M9'suz kopya üç satır farkla üretilemedi"; rm -f "$GK"; exit 1; }
kur tk_a5g_once "$GK"; rc=$?; rm -f "$GK"
[ $rc = 0 ] || { yaz "KALDI kurulum (M5'siz) — $(tail -2 "$IS/kur-tk_a5g_once.txt")"; exit 1; }
M_ILK=$(md5s tk_a5g_bir); M_ONCE=$(md5s tk_a5g_once)

# G-1: SEV kaydı varken (oturumsuz sunucu rolüyle en küçük sevk: kurulumun kendi Yönetici'si yok sayılır — yalnız varlık sınanır).
$P -d postgres -c "drop database if exists tk_a5g_veri" -c "create database tk_a5g_veri template tk_a5g_bir" >/dev/null
$P -d tk_a5g_veri -c "select set_config('stk2.yaz', '1', false); insert into stk2_istek (istek, islem, ozet, sonuc, zaman) values ('g1', 'sevk', 'g1', '{}', now()); insert into stk2_fis (id, no, tur, donem_id, istek) values ('fis-g1', 'SEV-G1', 'SEV', 'D1', 'g1')" >/dev/null 2>"$IS/g1-hazir.txt"
ON=$(md5s tk_a5g_veri)
$P -d tk_a5g_veri -f stok-v2/model2/M5-satis-sevki-geri-al.sql > "$IS/g1.txt" 2>&1; rc=$?
SONRA=$(md5s tk_a5g_veri); SEV=$($P -d tk_a5g_veri -c "select count(*) from stk2_fis where tur = 'SEV'")
ok "G-1 SEV kaydı varken geri alma durur, şema ve kayıt değişmez" "$([ $rc != 0 ] && [ "$ON" = "$SONRA" ] && [ "$SEV" = 1 ] && echo 1)" \
  "çıkış $rc · $(grep -m1 -o 'SEV fişi var[^\"]*' "$IS/g1.txt" | head -c 80)$(head -c 120 "$IS/g1-hazir.txt") · SEV $SEV"

# G-0: M8 kuruluyken (ona dayanan paket) M5 geri alma durur, şema değişmez.
$P -d tk_a5g_bir -f stok-v2/model2/M5-satis-sevki-geri-al.sql > "$IS/g0.txt" 2>&1; rc=$?
M_G0=$(md5s tk_a5g_bir)
ok "G-0 M8 kuruluyken M5 geri alma durur, şema değişmez" "$([ $rc != 0 ] && [ "$M_G0" = "$M_ILK" ] && echo 1)" "çıkış $rc · $(grep -m1 -i 'error' "$IS/g0.txt" | head -c 160)"
# G-2: önce M8, sonra M5 geri alınır.
$P -d tk_a5g_bir -f stok-v2/model2/M9-fatura-duzeltme-geri-al.sql > "$IS/g2a9.txt" 2>&1; rc9=$?
$P -d tk_a5g_bir -f stok-v2/model2/M8-fatura-geri-al.sql > "$IS/g2a.txt" 2>&1; rc8=$?; [ $rc9 = 0 ] || rc8=9$rc8
$P -d tk_a5g_bir -f stok-v2/model2/M5-satis-sevki-geri-al.sql > "$IS/g2.txt" 2>&1; rc=$?; [ $rc8 = 0 ] || rc=8$rc
M_GERI=$(md5s tk_a5g_bir)
ok "G-2 kayıtsız tabanda geri alma (M9 → M8 → M5) biter; şema M5 / M8 / M9'suz zincirle birebir" "$([ $rc = 0 ] && [ "$M_GERI" = "$M_ONCE" ] && echo 1)" "çıkış $rc · $M_GERI / $M_ONCE $(head -c 160 "$IS/g2.txt")"
if [ "$M_GERI" != "$M_ONCE" ]; then
  pg_dump -U postgres -h localhost --schema-only --no-owner tk_a5g_bir | grep -v -E '^\\(un)?restrict ' > "$IS/geri.sql"
  pg_dump -U postgres -h localhost --schema-only --no-owner tk_a5g_once | grep -v -E '^\\(un)?restrict ' > "$IS/once.sql"
  diff "$IS/once.sql" "$IS/geri.sql" | head -30 | sed 's/^/#   /' | tee -a "$IS/c"
fi
# G-3
$P -d tk_a5g_bir -f stok-v2/model2/M5-satis-sevki.sql > "$IS/g3.txt" 2>&1; rc=$?
$P -d tk_a5g_bir -f stok-v2/model2/M8-fatura.sql >> "$IS/g3.txt" 2>&1 || rc=8$rc
$P -d tk_a5g_bir -f stok-v2/model2/M9-fatura-duzeltme.sql >> "$IS/g3.txt" 2>&1 || rc=9$rc
M_YENI=$(md5s tk_a5g_bir)
ok "G-3 geri alınmış tabana M5 + M8 + M9 yeniden kurulur; şema ilk kurulumla birebir" "$([ $rc = 0 ] && [ "$M_YENI" = "$M_ILK" ] && echo 1)" "çıkış $rc · $M_YENI / $M_ILK"

yaz "# SONUÇ: $gec geçti, $kal kaldı"
mkdir -p "$(dirname "$CIKTI")"; sed "s#$KOK#<depo>#g" "$IS/c" > "$CIKTI"
for d in tk_a5g_bir tk_a5g_once tk_a5g_veri; do $P -d postgres -c "drop database if exists $d" >/dev/null; done
rm -rf "${IS:?}"
[ $kal = 0 ]
