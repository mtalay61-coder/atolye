#!/usr/bin/env bash
# E-10 ÖLÇÜM BOŞLUKLARI — birleşik şablonda henüz koşmamış model 2 takımları (17 Aralık; 241 §10.7 sıra 1). YALNIZ YEREL; kendi tabanlarını
# kurar / siler (şablon tk_birlesik_m70a — yoksa birlesik-sablon.sh ile kurulur; takımların m2t_* / m3t_* kopyaları).
#   a4 K grubu: K1'in "A3 kurulu değil" tabanı eskiden den_canli485 (bu ortamda yok) → A4_K_TABAN = birleşik şablon (M3'süz).
#   a4h (M4-2), a4o (M4-3), a4d (M4-4), a4s3 (M4-5): A3 fikstürü + kendi paketleri; birleşik takımlar betiğinde yoktu.
# Çıktı: test/temiz-kurulum/cikti/e10-takimlar.txt. Ayrıntılı günlükler $TMPDIR altında, silinir.
set -uo pipefail
cd "$(dirname "$0")/../.."
export PGUSER=${PGUSER:-postgres} PGHOST=${PGHOST:-localhost}
CIKTI=test/temiz-kurulum/cikti/${E10_CIKTI:-e10-takimlar}.txt
IS=$(mktemp -d "${TMPDIR:-/tmp}/e10.XXXXXX"); trap 'rm -rf "$IS"' EXIT
SAB=tk_birlesik_m70a
: > "$IS/c"
yaz() { echo "$*" | tee -a "$IS/c"; }
yaz "# E-10 takımları birleşik şablonda — $(grep -o 'const SURUM = "[0-9.]*"' src/015-sabitler.jsx | cut -d'"' -f2) · şablon $SAB"
if [ "$(psql -X -At -d postgres -c "select count(*) from pg_database where datname = '$SAB'")" != "1" ] || [ "${E10_SABLON_YENI:-0}" = 1 ]; then
  bash test/temiz-kurulum/birlesik-sablon.sh $SAB > "$IS/sablon.txt" 2>&1 || { yaz "KALDI şablon — $(tail -2 "$IS/sablon.txt")"; sed -E "s#$PWD#<depo>#g; s#/tmp/claude-0[^ |]*#<S>#g" "$IS/c" > "$CIKTI"; exit 1; }
  yaz "$(tail -1 "$IS/sablon.txt")"
else
  yaz "ŞABLON VAR: $SAB (birlesik-sablon.sh ile kurulmuş; yeniden kurmak için E10_SABLON_YENI=1)"
fi
kos() { # ad, komut…
  local ad=$1; shift
  ( export M2_SABLON=$SAB; "$@" ) > "$IS/$ad.log" 2>&1; local rc=$?
  yaz "$ad rc=$rc · $(grep -h '^SONUÇ\|SONUÇ:' "$IS/$ad.log" | tail -1)"
  grep -h '^✗\|^KALDI' "$IS/$ad.log" | cut -c1-300 | sed 's/^/    /' | tee -a "$IS/c"
  [ $rc = 0 ] || { TOPLAM_KALAN=1; tail -3 "$IS/$ad.log" | cut -c1-300 | sed 's/^/    | /' | tee -a "$IS/c"; }
}
TOPLAM_KALAN=0
for g in ${E10_SEC:-a4K a4h a4o a4d a4s3}; do
  case $g in
    a4K) kos "a4 K (A4_M44; K1 tabanı $SAB)" env A4_M44=1 A4_K_TABAN=$SAB node test/model2/a4-sinama.js K ;;
    a4h) kos "a4h (M4-2 hakediş taslağı)" node test/model2/a4h-sinama.js ;;
    a4o) kos "a4o (M4-3 hakediş onayı)" node test/model2/a4o-sinama.js ;;
    a4d) kos "a4d (M4-4 hakediş düzeltme)" node test/model2/a4d-sinama.js ;;
    a4s3) kos "a4s3 (M4-5 S-3 altyapı)" node test/model2/a4s3-sinama.js ;;
    # Ekran takımları (istemci test.html; önce: cd test && node derle.js && node paket-test.js). E10_SEC="a1e a2e …" E10_CIKTI=e10-ekran ile.
    a1e) kos "a1e ekran" node test/model2/a1e-ekran.js ;;
    a2e) kos "a2e ekran" node test/model2/a2e-ekran.js ;;
    a3e) kos "a3e ekran" node test/model2/a3e-ekran.js ;;
    a4e1) kos "a4e1 ekran" node test/model2/a4e1-ekran.js ;;
    a4he) kos "a4h ekran" node test/model2/a4h-ekran.js ;;
    a4oe) kos "a4o ekran" node test/model2/a4o-ekran.js ;;
    a4de) kos "a4d ekran" node test/model2/a4d-ekran.js ;;
    # S grubu (H4E-14 kullanıcı değişimi) 1.744.926'dan beri çıkışta sayfa yenilemesi yapıyor; bu düzenek yenilemeden sonra çizmiyor
    # (241 §10.8.1 teşhis) → S çökünce sonraki gruplar da koşmuyordu. a4deS: S hariç bütün gruplar.
    a4deS) kos "a4d ekran (S hariç)" node test/model2/a4d-ekran.js Y,H,K,M,E,T,B,I,C,U,A,F,D,R ;;
  esac
done
yaz "# GENEL: $([ $TOPLAM_KALAN = 0 ] && echo 'bütün takımlar rc=0' || echo 'KALAN VAR')"
sed -E "s#$PWD#<depo>#g; s#/tmp/claude-0[^ |]*#<S>#g" "$IS/c" > "$CIKTI"
exit $TOPLAM_KALAN
