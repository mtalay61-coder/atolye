#!/usr/bin/env bash
# PAKET R SÜRÜM 17 — tam sunucu regresyonu (2 Aralık; r16-tam-sina.sh'tan). Çıktı: test/inceleme/sonuc-s17/OZET.txt. Yükseltme 16 → 17, geri iniş 17 → 16 (R16 dosyası birebir)
# Var olan takımlar R16 şablonunda; yeni r-grup-kapsam R16 (sonra) + R15 (önce); kurulum / geri alma LF·CRLF dört sıra; yükseltme 16 → 17;
# geri iniş 17 → 16 (R15 dosyası birebir); geri iniş sonrası geri alma.
cd "$(dirname "$0")/../.."; G=stok-v2/guvenlik; O=test/inceleme/sonuc-s17; mkdir -p $O; OZ=$O/OZET.txt; : > $OZ
T16=${T16:-b12_vosyr17}; T15=${T15:-b12_vosyr16}; TABAN=r16_taban
yaz() { echo "$*" | tee -a $OZ; }
kos() { local ad=$1; shift; "$@" > "$O/$ad.txt" 2>&1; yaz "== $ad: $(grep 'SONUÇ' "$O/$ad.txt" | tail -1)"; }
Q() { psql -X -q -At -v ON_ERROR_STOP=1 -d "$1" "${@:2}"; }
fn() { Q "$1" -c "select md5(string_agg(p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')' || p.prosrc, '|' order by p.proname, pg_get_function_identity_arguments(p.oid))) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public'"; }
yeni() { psql -X -q -d postgres -c "drop database if exists $1" -c "create database $1 template $2" > /dev/null 2>&1; }
crlf() { local t=$(mktemp); sed 's/$/\r/' "$1" > $t; echo $t; }
yaz "Paket R sürüm 17 · dal $(git rev-parse --abbrev-ref HEAD) · commit $(git rev-parse --short HEAD) · $(date -u +%FT%TZ)"
for f in uygula geri-al durum-salt-okur durdur surdur; do yaz "78-r-$f.sql SHA-256 $(sha256sum $G/78-r-$f.sql | cut -c1-64)"; done
kos "r-grup-kapsam (R17, SONRA)" test/inceleme/r-grup-kapsam-sina.sh $T16
kos "r-grup-kapsam (R16, ÖNCE: otomatik verilen kutu KR099'u aşıyor)" test/inceleme/r-grup-kapsam-sina.sh $T15
kos "r-isaretsiz" test/inceleme/r-isaretsiz-sina.sh $T16
kos "r-kismi-32" test/inceleme/r-kismi-32-sina.sh $T16
kos "r-beden-kapsam" test/inceleme/r-beden-kapsam-sina.sh $T16
kos "r-recete-acik" test/inceleme/r-recete-acik-sina.sh $T16
kos "r-teslim-beden" test/inceleme/r-teslim-beden-sina.sh $T16
kos "surum-kapisi" test/inceleme/surum-kapisi-sina.sh $T16
kos "r-yerine" env KOPRU_PG=${KOPRU_PG:-pg} node test/inceleme/r-yerine-sina.js $T16
kos "r-sunucu (taban + Y + R17 dosyadan)" bash test/inceleme/r-sunucu-sina.sh
kos "y-sunucu" bash test/inceleme/y-sunucu-sina.sh
kos "s-sunucu" bash test/inceleme/s-sunucu-sina.sh
# KURULUM / GERİ ALMA dört sıra. Taban: b12_vos + güncel Paket Y (73-y-uygula.sql) — R kurulu değil (r-sunucu ile aynı kurulum).
yeni r16_taban b12_vos; Q r16_taban -f $G/73-y-uygula.sql > /dev/null 2>&1
f0=$(yeni r16_t $TABAN; fn r16_t)
for k in LF CRLF; do for g in LF CRLF; do yeni r16_z $TABAN
  ku=$G/78-r-uygula.sql; [ $k = CRLF ] && ku=$(crlf $G/78-r-uygula.sql); ga=$G/78-r-geri-al.sql; [ $g = CRLF ] && ga=$(crlf $G/78-r-geri-al.sql)
  a=$(Q r16_z -f $ku 2>&1 | tail -1); s=$(Q r16_z -c "select public.rct_surum()"); b=$(Q r16_z -f $ga 2>&1 | tail -1)
  yaz "== kurulum $k / geri alma $g: [$a · sürüm $s] → [$b] · bütün public işlevleri özgün: $([ "$(fn r16_z)" = "$f0" ] && echo evet || echo HAYIR)"; done; done
# YÜKSELTME 15 → 16 (fis_kes yaması bir kez)
yeni r16_y $T15; a=$(Q r16_y -f $G/78-r-uygula.sql 2>&1 | tail -1)
c=$(Q r16_y -c "select (length(prosrc) - length(replace(prosrc, 'rct_teslim_denetle(p)', ''))) / length('rct_teslim_denetle(p)') from pg_proc where oid = to_regprocedure('public.fis_kes(jsonb)')")
yaz "== yükseltme 16 → 17: [$a] · sürüm $(Q r16_y -c "select public.rct_surum()") · fis_kes teslim denetimi çağrısı $c kez · R17 otomatik kutu kuralı gövdede: $(Q r16_y -c "select position('OTOMATİK KUTU SEÇİM SAYILMAZ' in prosrc) > 0 from pg_proc where oid = to_regprocedure('public.rct_teslim_fis_denetle(jsonb,jsonb,jsonb)')")"
# İKİNCİ KEZ (aynı dosya yeniden): değişiklik yok
f1=$(fn r16_y); Q r16_y -f $G/78-r-uygula.sql > /dev/null 2>&1; yaz "== aynı dosya ikinci kez: işlevler değişmedi: $([ "$(fn r16_y)" = "$f1" ] && echo evet || echo HAYIR)"
# GERİ İNİŞ 17 → 16 (R16 dosyası, claude/paket-r-s16 55716d0 — canlıda kurulu olan)
R15=$(mktemp); git show 55716d0:$G/78-r-uygula.sql > $R15; yaz "R16 78-r-uygula.sql (55716d0) SHA-256 $(sha256sum $R15 | cut -c1-64)"
a=$(Q r16_y -f $R15 2>&1 | tail -1)
yaz "== geri iniş 17 → 16: [$a] · sürüm $(Q r16_y -c "select public.rct_surum()") · R17 otomatik kutu kuralı gövdede: $(Q r16_y -c "select position('OTOMATİK KUTU SEÇİM SAYILMAZ' in prosrc) > 0 from pg_proc where oid = to_regprocedure('public.rct_teslim_fis_denetle(jsonb,jsonb,jsonb)')") · işlevler R16 kurulumuyla birebir: $([ "$(fn r16_y)" = "$(fn $T15)" ] && echo evet || echo HAYIR)"
b=$(Q r16_y -f $G/78-r-geri-al.sql 2>&1 | tail -1); yeni r16_t2 $T15; Q r16_t2 -f $G/78-r-geri-al.sql > /dev/null 2>&1
yaz "== geri iniş sonrası geri alma: [$b] · işlevler, R16 şablonundan doğrudan geri alınmış hâlle birebir: $([ "$(fn r16_y)" = "$(fn r16_t2)" ] && echo evet || echo HAYIR)"
# DURDUR / SÜRDÜR
yeni r16_d $T16; a=$(Q r16_d -f $G/78-r-durdur.sql 2>&1 | tail -1 | cut -d'|' -f3); s0=$(Q r16_d -c "select public.rct_surum()"); b=$(Q r16_d -f $G/78-r-surdur.sql 2>&1 | tail -1 | cut -d'|' -f3)
yaz "== durdur → sürdür: [$a · rct_surum $s0] → [$b · rct_surum $(Q r16_d -c "select public.rct_surum()")]"
yaz "== SUNUCU BÖLÜMÜ BİTTİ $(date -u +%FT%TZ)"
