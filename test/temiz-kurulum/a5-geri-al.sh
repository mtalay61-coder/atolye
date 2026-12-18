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
# 959 (son aday): M7b4 geri alma `islem_izi`'ni bilerek korur (iz silinmez) → G-2 karşılaştırması o tablo ve dizisi dışarıda (m8 / m9 ile aynı).
md5x() { pg_dump -U postgres -h localhost --schema-only --no-owner --exclude-table=public.islem_izi --exclude-table=public.islem_izi_id_seq "$1" | grep -v -E '^\\(un)?restrict ' | md5sum | cut -c1-32; }
kur() { $P -d postgres -c "drop database if exists $1" >/dev/null; YONETICI_EPOSTA=tk-yonetici@atolye.local "$2" "$1" > "$IS/kur-$1.txt" 2>&1; }

yaz "# M5 geri alma sınaması — paket stok-v2/model2/M5-satis-sevki.sql / -geri-al.sql"
kur tk_a5g_bir stok-v2/temiz-kurulum/kur.sh || { yaz "KALDI kurulum (M5'li) — $(tail -2 "$IS/kur-tk_a5g_bir.txt")"; exit 1; }
# M5'siz başvuru: aynı zincir, M5 satırı ve ona dayanan M8 (dilim 8 fatura; önkoşulu stk2_sevk_satir) satırı yok (geçici kopya depo içinde
# gizli dosya; iş bitince silinir). 17 Aralık: M8 zincire girdikten sonra yalnız M5'i çıkaran kopya M8 adımında duruyordu (sınama KALDI) —
# geri alma sırası M8 → M5, yeniden kurma M5 → M8.
GK=stok-v2/temiz-kurulum/.kur-m5siz-$$.sh
# E-1 (17 Aralık): M9 da M8'e dayanır → sıra M9 → M8 → M5, yeniden kurma M5 → M8 → M9.
# 959 (son aday koşusunda KALDI): M10 M5'in `stk2_satis_ihtiyac_ac` işlevine dayanır (M5'siz kopya M10 adımında "M10 önkoşulu eksik" ile
# duruyordu); zincirin sonundaki M7b4 M8 / M9 görünümlerini yeniden kurar, M11 M7b4 sarmalayıcısını sarar (m8 / m9-geri-al ile aynı).
# Başvuru: M5 / M8 / M9 / M10 / M7b4 / M11'siz. Geri alma M11 → M7b4 → M10 → M9 → M8 → M5; yeniden kurma zincir sırasıyla
# M5 → M8 → M9 → M10 → M7b4 → eski fatura arşivi kapatma → M11.
grep -v -e 'M5-satis-sevki.sql' -e 'M8-fatura.sql' -e 'M9-fatura-duzeltme.sql' -e 'M10-siparis-uretim.sql' -e 'M7b4-islem-izi.sql' \
  -e 'M11-ucret-maas-gizliligi.sql' stok-v2/temiz-kurulum/kur.sh > "$GK"; chmod +x "$GK"
[ "$(diff stok-v2/temiz-kurulum/kur.sh "$GK" | grep -c '^<')" = 6 ] || { yaz "KALDI M5 / M8 / M9 / M10 / M7b4 / M11'siz kopya altı satır farkla üretilemedi"; rm -f "$GK"; exit 1; }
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
# G-2: bağımlılık sırasıyla geri alınır (M11 → M7b4 → M10 → M9 → M8 → M5); ilk hata sonrakileri sayar (rc önekinde paket adı).
rc=0
for g in M11-ucret-maas-gizliligi M7b4-islem-izi M10-siparis-uretim M9-fatura-duzeltme M8-fatura M5-satis-sevki; do
  $P -d tk_a5g_bir -f stok-v2/model2/$g-geri-al.sql > "$IS/g2-$g.txt" 2>&1 || { [ "$rc" = 0 ] && rc="$g"; }
done
M_GERI=$(md5x tk_a5g_bir); M_ONCEX=$(md5x tk_a5g_once)
ok "G-2 kayıtsız tabanda geri alma (M11 → M7b4 → M10 → M9 → M8 → M5) biter; şema M5 / M8 / M9 / M10 / M7b4 / M11'siz zincirle birebir (islem_izi hariç)" \
  "$([ "$rc" = 0 ] && [ "$M_GERI" = "$M_ONCEX" ] && echo 1)" "çıkış $rc · $M_GERI / $M_ONCEX $([ "$rc" = 0 ] || head -c 160 "$IS/g2-$rc.txt")"
M_ONCE=$M_ONCEX
if [ "$M_GERI" != "$M_ONCE" ]; then
  pg_dump -U postgres -h localhost --schema-only --no-owner tk_a5g_bir | grep -v -E '^\\(un)?restrict ' > "$IS/geri.sql"
  pg_dump -U postgres -h localhost --schema-only --no-owner tk_a5g_once | grep -v -E '^\\(un)?restrict ' > "$IS/once.sql"
  diff "$IS/once.sql" "$IS/geri.sql" | head -30 | sed 's/^/#   /' | tee -a "$IS/c"
fi
# G-3: zincir sırasıyla yeniden kurulur (M5 → M8 → M9 → M10 → M7b4 → eski fatura arşivi kapatma → M11).
rc=0
for f in stok-v2/model2/M5-satis-sevki.sql stok-v2/model2/M8-fatura.sql stok-v2/model2/M9-fatura-duzeltme.sql stok-v2/model2/M10-siparis-uretim.sql \
         stok-v2/model2/M7b4-islem-izi.sql stok-v2/temiz-kurulum/eski-faturalar-yazma-kapat.sql stok-v2/model2/M11-ucret-maas-gizliligi.sql; do
  $P -d tk_a5g_bir -f "$f" >> "$IS/g3.txt" 2>&1 || { [ "$rc" = 0 ] && rc="$(basename "$f" .sql)"; }
done
M_YENI=$(md5s tk_a5g_bir)
ok "G-3 geri alınmış tabana M5 + M8 + M9 + M10 + M7b4 + M11 zincir sırasıyla yeniden kurulur; şema ilk kurulumla birebir" "$([ "$rc" = 0 ] && [ "$M_YENI" = "$M_ILK" ] && echo 1)" "çıkış $rc · $M_YENI / $M_ILK"

yaz "# SONUÇ: $gec geçti, $kal kaldı"
mkdir -p "$(dirname "$CIKTI")"; sed "s#$KOK#<depo>#g" "$IS/c" > "$CIKTI"
for d in tk_a5g_bir tk_a5g_once tk_a5g_veri; do $P -d postgres -c "drop database if exists $d" >/dev/null; done
rm -rf "${IS:?}"
[ $kal = 0 ]
