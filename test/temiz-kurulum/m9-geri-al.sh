#!/usr/bin/env bash
# M9 (E-1 fatura düzeltmesi) geri alma sınaması (yalnız yerel; kendi tabanlarını siler / kurar: tk_m9g_*).
#   G-1 düzeltme kaydı (numara sayacı) varken geri alma HİÇBİR ŞEY yapmadan durur (veri silinmez).
#   G-2 kayıtsız tabanda geri alma biter; şema, M9 kurulmamış başvuru tabanıyla birebir (pg_dump --schema-only md5).
#   G-3 geri alınmış tabana M9 yeniden kurulur; şema ilk kurulumla birebir.
# Başvuru tabanı: kur.sh'tan M9 adımı çıkarılmış geçici bir kopya kullanılır.
set -u
cd "$(dirname "$0")/../.."
KOK=$(pwd)
IS=${TMPDIR:?TMPDIR gerekli (çalışma klasörü)}/m9g.$$; mkdir -p "$IS"
P="psql -X -q -At -U postgres -h localhost -v ON_ERROR_STOP=1"
CIKTI=${TK_CIKTI:-test/temiz-kurulum/cikti/m9-geri-al.txt}
gec=0; kal=0; : > "$IS/c"
yaz() { echo "$1" | tee -a "$IS/c"; }
ok() { if [ "$2" = 1 ]; then gec=$((gec + 1)); yaz "GEÇTİ $1 — $3"; else kal=$((kal + 1)); yaz "KALDI $1 — $3"; fi; }
md5s() { pg_dump -U postgres -h localhost --schema-only --no-owner "$1" | grep -v -E '^\\(un)?restrict ' | md5sum | cut -c1-32; }
kur() { $P -d postgres -c "drop database if exists $1" >/dev/null; YONETICI_EPOSTA=tk-yonetici@atolye.local "$2" "$1" > "$IS/kur-$1.txt" 2>&1; }

yaz "# M9 geri alma sınaması — paket stok-v2/model2/M9-fatura-duzeltme.sql / -geri-al.sql"
kur tk_m9g_bir stok-v2/temiz-kurulum/kur.sh || { yaz "KALDI kurulum (M9'lu) — $(tail -2 "$IS/kur-tk_m9g_bir.txt")"; exit 1; }
# M9'suz başvuru: aynı zincir, yalnız M9 satırı yok (geçici kopya depo içinde gizli dosya; iş bitince silinir).
GK=stok-v2/temiz-kurulum/.kur-m9suz-$$.sh
grep -v 'M9-fatura-duzeltme.sql' stok-v2/temiz-kurulum/kur.sh > "$GK"; chmod +x "$GK"
[ "$(diff stok-v2/temiz-kurulum/kur.sh "$GK" | grep -c '^<')" = 1 ] || { yaz "KALDI M9'suz kopya tek satır farkla üretilemedi"; rm -f "$GK"; exit 1; }
kur tk_m9g_once "$GK"; rc=$?; rm -f "$GK"
[ $rc = 0 ] || { yaz "KALDI kurulum (M9'suz) — $(tail -2 "$IS/kur-tk_m9g_once.txt")"; exit 1; }
M_ILK=$(md5s tk_m9g_bir); M_ONCE=$(md5s tk_m9g_once)

# G-1: düzeltme kaydı varken (oturumsuz; işlem içi işaretle en küçük kayıt: numara sayacı — yalnız varlık sınanır).
$P -d postgres -c "drop database if exists tk_m9g_veri" -c "create database tk_m9g_veri template tk_m9g_bir" >/dev/null
$P -d tk_m9g_veri -c "select set_config('stk2.m9', '1', false); insert into stk2_fatura_duzeltme_sayac (seri, yil, son) values ('SD', 2026, 1)" >/dev/null 2>"$IS/g1-hazir.txt"
ON=$(md5s tk_m9g_veri)
$P -d tk_m9g_veri -f stok-v2/model2/M9-fatura-duzeltme-geri-al.sql > "$IS/g1.txt" 2>&1; rc=$?
SONRA=$(md5s tk_m9g_veri); SAY=$($P -d tk_m9g_veri -c "select count(*) from stk2_fatura_duzeltme_sayac")
ok "G-1 düzeltme kaydı varken geri alma durur, şema ve kayıt değişmez" "$([ $rc != 0 ] && [ "$ON" = "$SONRA" ] && [ "$SAY" = 1 ] && echo 1)" \
  "çıkış $rc · $(grep -m1 -o 'M9 geri alınamaz[^\"]*' "$IS/g1.txt" | head -c 90)$(head -c 120 "$IS/g1-hazir.txt") · sayaç $SAY"

# G-2
$P -d tk_m9g_bir -f stok-v2/model2/M9-fatura-duzeltme-geri-al.sql > "$IS/g2.txt" 2>&1; rc=$?
M_GERI=$(md5s tk_m9g_bir)
ok "G-2 kayıtsız tabanda geri alma biter; şema M9'suz zincirle birebir (değiştirilen M4-5b gövdeleri + istek denetimi dahil)" "$([ $rc = 0 ] && [ "$M_GERI" = "$M_ONCE" ] && echo 1)" "çıkış $rc · $M_GERI / $M_ONCE $(head -c 160 "$IS/g2.txt")"
if [ "$M_GERI" != "$M_ONCE" ]; then
  pg_dump -U postgres -h localhost --schema-only --no-owner tk_m9g_bir | grep -v -E '^\\(un)?restrict ' > "$IS/geri.sql"
  pg_dump -U postgres -h localhost --schema-only --no-owner tk_m9g_once | grep -v -E '^\\(un)?restrict ' > "$IS/once.sql"
  diff "$IS/once.sql" "$IS/geri.sql" | head -30 | sed 's/^/#   /' | tee -a "$IS/c"
fi
# G-3
$P -d tk_m9g_bir -f stok-v2/model2/M9-fatura-duzeltme.sql > "$IS/g3.txt" 2>&1; rc=$?
M_YENI=$(md5s tk_m9g_bir)
ok "G-3 geri alınmış tabana M9 yeniden kurulur; şema ilk kurulumla birebir" "$([ $rc = 0 ] && [ "$M_YENI" = "$M_ILK" ] && echo 1)" "çıkış $rc · $M_YENI / $M_ILK"

yaz "# SONUÇ: $gec geçti, $kal kaldı"
mkdir -p "$(dirname "$CIKTI")"; sed "s#$KOK#<depo>#g" "$IS/c" > "$CIKTI"
for d in tk_m9g_bir tk_m9g_once tk_m9g_veri; do $P -d postgres -c "drop database if exists $d" >/dev/null; done
rm -rf "${IS:?}"
[ $kal = 0 ]
