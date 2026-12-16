#!/usr/bin/env bash
# A6 (24-a6-tanim-kimligi.sql) ZİNCİRDE KARŞILANIYOR MU — nesne karşılaştırması (17 Aralık; 241 §10.4 "ölçülmedi" maddesi, görev 26).
# YALNIZ YEREL. Kendi tabanlarını kurar / siler: tk_a6_zincir, tk_a6_uygula.
# NEDEN: A6 canlıya ayrı dosya olarak kuruldu (18 Kasım); temiz zincir onu ayrıca çalıştırmıyor. İddia: aynı gövdeler zincirin kurduğu
# `stok-v2/editor/15-duzeltme.sql` (tanimlar_kullanici_koruma) ve `rls-yazma.sql` (yetki_var_mi) ile geliyor. Ölçüm:
#   A-1 zincirin SON hâlindeki iki işlevin gövdesi, A6'nın kendi doğrulamasındaki md5'lerle (yorum ve boşluk atılarak) aynı mı;
#   A-2 A6 zincirin üstüne uygulanınca iki işlevin ham gövde farkı yalnız yorum / satır sonu mu; güvenlik tanımı, search_path, oynaklık,
#       sahip ve haklar değişmedi mi; tetikleyiciler değişmedi mi;
#   A-3 öteki bütün public işlevler (tanım + haklar) değişmedi mi.
set -uo pipefail
cd "$(dirname "$0")/../.."
export PGUSER=${PGUSER:-postgres} PGHOST=${PGHOST:-localhost}
P="psql -X -At -v ON_ERROR_STOP=1"
CIKTI=test/temiz-kurulum/cikti/a6-karsilastir.txt; mkdir -p "$(dirname "$CIKTI")"; : > "$CIKTI"
IS=$(mktemp -d "${TMPDIR:-/tmp}/a6k.XXXXXX"); trap 'rm -rf "$IS"' EXIT
yaz() { echo "$*" | tee -a "$CIKTI"; }
G=0; K=0; sonuc() { if [ "$1" = 0 ]; then G=$((G+1)); yaz "GEÇTİ $2"; else K=$((K+1)); yaz "KALDI $2"; fi; }
for d in tk_a6_zincir tk_a6_uygula; do $P -d postgres -c "drop database if exists $d" >/dev/null; done
YONETICI_EPOSTA=tk-yonetici@atolye.local stok-v2/temiz-kurulum/kur.sh tk_a6_zincir > "$IS/kur.txt" 2>&1 || { yaz "KALDI kurulum — $(tail -2 "$IS/kur.txt")"; exit 1; }
$P -d postgres -c "create database tk_a6_uygula template tk_a6_zincir" >/dev/null
IKI="p.oid in (to_regprocedure('public.tanimlar_kullanici_koruma()'), to_regprocedure('public.yetki_var_mi(text[], text)'))"
NORM="md5(btrim(regexp_replace(regexp_replace(p.prosrc, '--[^\n]*', '', 'g'), '\s+', ' ', 'g')))"
OZ="select p.oid::regprocedure || ' norm ' || $NORM || ' secdef ' || p.prosecdef::text || ' cfg ' || coalesce(array_to_string(p.proconfig, ','), '-')
  || ' vol ' || p.provolatile::text || ' sahip ' || pg_get_userbyid(p.proowner) || ' hak ' || coalesce(p.proacl::text, '-') from pg_proc p where $IKI order by 1"
OBUR="select md5(string_agg(md5(pg_get_functiondef(p.oid)) || coalesce(p.proacl::text, ''), '' order by p.oid::regprocedure::text))
  from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prokind = 'f' and not ($IKI)"
TG="select md5(string_agg(tgrelid::regclass::text || pg_get_triggerdef(oid) || tgenabled::text, '' order by tgrelid::regclass::text, tgname)) from pg_trigger where not tgisinternal"
# A6'nın kendi beklediği md5'ler dosyadan okunur (elle kopyalanmaz).
BEK=$(grep -o "g1 is distinct from '[0-9a-f]*' or g2 is distinct from '[0-9a-f]*'" stok-v2/guvenlik/24-a6-tanim-kimligi.sql | grep -o "[0-9a-f]\{32\}" | tr '\n' ' ')
read -r B1 B2 <<< "$BEK"
Z1=$($P -d tk_a6_zincir -c "select $NORM from pg_proc p where p.oid = to_regprocedure('public.tanimlar_kullanici_koruma()')")
Z2=$($P -d tk_a6_zincir -c "select $NORM from pg_proc p where p.oid = to_regprocedure('public.yetki_var_mi(text[], text)')")
[ -n "$B1" ] && [ -n "$B2" ] && [ "$Z1" = "$B1" ] && [ "$Z2" = "$B2" ]; sonuc $? "A-1 zincirin son hâli A6 gövdeleriyle aynı — koruma $Z1 / A6 $B1 · yetki $Z2 / A6 $B2"
OZ1=$($P -d tk_a6_zincir -c "$OZ"); OB1=$($P -d tk_a6_zincir -c "$OBUR"); TG1=$($P -d tk_a6_zincir -c "$TG")
$P -d tk_a6_zincir -c "select prosrc from pg_proc where oid = to_regprocedure('public.yetki_var_mi(text[],text)')" > "$IS/y1.txt"
$P -d tk_a6_zincir -c "select prosrc from pg_proc where oid = to_regprocedure('public.tanimlar_kullanici_koruma()')" > "$IS/k1.txt"
# A6 canlıya SQL Editor'den (CRLF) kurulduğu kipte uygulanır.
sed 's/\r$//; s/$/\r/' stok-v2/guvenlik/24-a6-tanim-kimligi.sql > "$IS/a6.sql"
$P -d tk_a6_uygula -f "$IS/a6.sql" > "$IS/a6.txt" 2>&1; rc=$?
sonuc $rc "A6 zincir üstüne hatasız kuruldu — $(grep -o 'A6 DÜZELTMESİ [A-ZÇĞİÖŞÜ]*' "$IS/a6.txt" | head -1)"
OZ2=$($P -d tk_a6_uygula -c "$OZ"); OB2=$($P -d tk_a6_uygula -c "$OBUR"); TG2=$($P -d tk_a6_uygula -c "$TG")
$P -d tk_a6_uygula -c "select prosrc from pg_proc where oid = to_regprocedure('public.yetki_var_mi(text[],text)')" > "$IS/y2.txt"
$P -d tk_a6_uygula -c "select prosrc from pg_proc where oid = to_regprocedure('public.tanimlar_kullanici_koruma()')" > "$IS/k2.txt"
# Ham gövde farkı: satır sonu ve yorum satırları atılınca kalan fark.
temiz() { sed 's/\r$//' "$1" | sed 's/--.*$//' | sed 's/[[:space:]]*$//' | grep -v '^[[:space:]]*$'; }
FY=$(diff <(temiz "$IS/y1.txt") <(temiz "$IS/y2.txt") | grep -c '^[<>]'); FK=$(diff <(temiz "$IS/k1.txt") <(temiz "$IS/k2.txt") | grep -c '^[<>]')
HY=$(diff <(sed 's/\r$//' "$IS/y1.txt") <(sed 's/\r$//' "$IS/y2.txt") | grep -c '^[<>]'); HK=$(diff <(sed 's/\r$//' "$IS/k1.txt") <(sed 's/\r$//' "$IS/k2.txt") | grep -c '^[<>]')
[ -n "$OZ1" ] && [ "$(echo "$OZ1" | wc -l)" = 2 ] && [ "$OZ1" = "$OZ2" ] && [ "$FY" = 0 ] && [ "$FK" = 0 ]
sonuc $? "A-2 iki işlev: yorum / satır sonu dışında fark yok (yetki $FY, koruma $FK satır; ham farkta yalnız yorum: yetki $HY, koruma $HK satır); güvenlik tanımı / search_path / oynaklık / sahip / haklar aynı"
yaz "  zincir: $(echo "$OZ1" | tr '\n' ';')"
[ -n "$TG1" ] && [ "$TG1" = "$TG2" ]; sonuc $? "A-2 tetikleyiciler aynı — $TG1 / $TG2"
[ -n "$OB1" ] && [ "$OB1" = "$OB2" ]; sonuc $? "A-3 öteki public işlevler (tanım + haklar) aynı — $OB1 / $OB2"
yaz "Kaynak (zincirin son yazanı): tanimlar_kullanici_koruma ← stok-v2/editor/15-duzeltme.sql; yetki_var_mi ← rls-yazma.sql (kur.sh, 12-uretim-sil-kur'dan sonra)."
for d in tk_a6_zincir tk_a6_uygula; do $P -d postgres -c "drop database if exists $d" >/dev/null; done
yaz "# SONUÇ: $G geçti, $K kaldı"
[ "$K" = 0 ]
