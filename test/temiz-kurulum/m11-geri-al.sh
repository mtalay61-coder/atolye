#!/usr/bin/env bash
# M11 (7a ücret / maaş gizliliği) geri alma sınaması (yalnız yerel; kendi tabanlarını siler / kurar: tk_m11g_*).
#   G-1 ayrı tabloda değer varken geri alma biter ve değer Tanımlar satırına GERİ döner (veri kaybı yok); ayrı tablo kalkar.
#   G-2 geri alınmış şema, M11 kurulmamış başvuru tabanıyla birebir (pg_dump --schema-only md5) — veri_sifirla sarmalayıcısı ve E1
#       ücret önerisi metin yaması (3b) dahil.
#   G-3 geri alınmış tabana M11 yeniden kurulur; şema ilk kurulumla birebir.
# Başvuru tabanı: kur.sh'tan M11 adımı çıkarılmış geçici bir kopya.
set -u
cd "$(dirname "$0")/../.."
KOK=$(pwd)
IS=${TMPDIR:?TMPDIR gerekli (çalışma klasörü)}/m11g.$$; mkdir -p "$IS"
P="psql -X -q -At -U postgres -h localhost -v ON_ERROR_STOP=1"
CIKTI=${TK_CIKTI:-test/temiz-kurulum/cikti/m11-geri-al.txt}
GA=stok-v2/model2/M11-ucret-maas-gizliligi-geri-al.sql; KP=stok-v2/model2/M11-ucret-maas-gizliligi.sql
gec=0; kal=0; : > "$IS/c"
yaz() { echo "$1" | tee -a "$IS/c"; }
ok() { if [ "$2" = 1 ]; then gec=$((gec + 1)); yaz "GEÇTİ $1 — $3"; else kal=$((kal + 1)); yaz "KALDI $1 — $3"; fi; }
md5s() { pg_dump -U postgres -h localhost --schema-only --no-owner "$1" | grep -v -E '^\\(un)?restrict ' | md5sum | cut -c1-32; }
kur() { $P -d postgres -c "drop database if exists $1" >/dev/null; YONETICI_EPOSTA=tk-yonetici@atolye.local "$2" "$1" > "$IS/kur-$1.txt" 2>&1; }

yaz "# M11 geri alma sınaması — paket $KP / -geri-al.sql"
kur tk_m11g_bir stok-v2/temiz-kurulum/kur.sh || { yaz "KALDI kurulum (M11'li) — $(tail -2 "$IS/kur-tk_m11g_bir.txt")"; exit 1; }
GK=stok-v2/temiz-kurulum/.kur-m11siz-$$.sh
grep -v 'M11-ucret-maas-gizliligi.sql' stok-v2/temiz-kurulum/kur.sh > "$GK"; chmod +x "$GK"
[ "$(diff stok-v2/temiz-kurulum/kur.sh "$GK" | grep -c '^<')" = 1 ] || { yaz "KALDI M11'siz kopya tek satır farkla üretilemedi"; rm -f "$GK"; exit 1; }
kur tk_m11g_once "$GK"; rc=$?; rm -f "$GK"
[ $rc = 0 ] || { yaz "KALDI kurulum (M11'siz) — $(tail -2 "$IS/kur-tk_m11g_once.txt")"; exit 1; }
M_ILK=$(md5s tk_m11g_bir); M_ONCE=$(md5s tk_m11g_once)

# G-1: SQL düzenleyicisinden (oturumsuz) Tanımlar'a ara proses ücreti + personel maaşı yazılır → ayırma tetikleyicisi ayrı tabloya taşır.
$P -d postgres -c "drop database if exists tk_m11g_veri" -c "create database tk_m11g_veri template tk_m11g_bir" >/dev/null
$P -d tk_m11g_veri -c "update tanimlar set veri = jsonb_set(jsonb_set(coalesce(veri, '{}'), '{araProsesler}', '[{\"id\":\"ap-g\",\"ad\":\"G\",\"ucret\":7}]'), '{bolumler}', '[{\"id\":\"b-g\",\"ad\":\"B\",\"personel\":[{\"cariId\":\"c-g\",\"maas\":21000}]}]') where id = 'tekil'" >/dev/null 2>"$IS/g1-hazir.txt"
ONCE_SATIR=$($P -d tk_m11g_veri -c "select (veri #> '{araProsesler,0}') ? 'ucret' or (veri #> '{bolumler,0,personel,0}') ? 'maas' from tanimlar where id = 'tekil'")
AYRI=$($P -d tk_m11g_veri -c "select count(*) from tnm_ucret_gizli")
$P -d tk_m11g_veri -f $GA > "$IS/g1.txt" 2>&1; rc=$?
GERI=$($P -d tk_m11g_veri -c "select (veri #>> '{araProsesler,0,ucret}') || '/' || (veri #>> '{bolumler,0,personel,0,maas}') from tanimlar where id = 'tekil'")
TABLO=$($P -d tk_m11g_veri -c "select to_regclass('public.tnm_ucret_gizli') is null")
ok "G-1 ayrı tabloda değer varken geri alma biter; değerler Tanımlar satırına döner, ayrı tablo kalkar" \
  "$([ $rc = 0 ] && [ "$ONCE_SATIR" = f ] && [ "$AYRI" = 2 ] && [ "$GERI" = "7/21000" ] && [ "$TABLO" = t ] && echo 1)" \
  "çıkış $rc · önce satırda değer: $ONCE_SATIR, ayrı tabloda $AYRI · sonra satırda $GERI · tablo kalktı: $TABLO $(head -c 160 "$IS/g1-hazir.txt")$(head -c 160 "$IS/g1.txt")"

# G-2
$P -d tk_m11g_bir -f $GA > "$IS/g2.txt" 2>&1; rc=$?
M_GERI=$(md5s tk_m11g_bir)
ok "G-2 geri alınmış şema M11'siz zincirle birebir (veri_sifirla sarmalayıcısı, E1 öneri yaması, sarılan okumalar dahil)" "$([ $rc = 0 ] && [ "$M_GERI" = "$M_ONCE" ] && echo 1)" "çıkış $rc · $M_GERI / $M_ONCE $(head -c 160 "$IS/g2.txt")"
if [ "$M_GERI" != "$M_ONCE" ]; then
  pg_dump -U postgres -h localhost --schema-only --no-owner tk_m11g_bir | grep -v -E '^\\(un)?restrict ' > "$IS/geri.sql"
  pg_dump -U postgres -h localhost --schema-only --no-owner tk_m11g_once | grep -v -E '^\\(un)?restrict ' > "$IS/once.sql"
  diff "$IS/once.sql" "$IS/geri.sql" | head -40 | sed 's/^/#   /' | tee -a "$IS/c"
fi
# G-3
$P -d tk_m11g_bir -f $KP > "$IS/g3.txt" 2>&1; rc=$?
M_YENI=$(md5s tk_m11g_bir)
ok "G-3 geri alınmış tabana M11 yeniden kurulur; şema ilk kurulumla birebir" "$([ $rc = 0 ] && [ "$M_YENI" = "$M_ILK" ] && echo 1)" "çıkış $rc · $M_YENI / $M_ILK $(head -c 160 "$IS/g3.txt")"

yaz "# SONUÇ: $gec geçti, $kal kaldı"
mkdir -p "$(dirname "$CIKTI")"; sed "s#$KOK#<depo>#g" "$IS/c" > "$CIKTI"
for d in tk_m11g_bir tk_m11g_once tk_m11g_veri; do $P -d postgres -c "drop database if exists $d" >/dev/null; done
rm -rf "${IS:?}"
[ $kal = 0 ]
