#!/usr/bin/env bash
# K16 SON ZİNCİRDE (18 Aralık, 957): sipariş kalem fiyatının sunucu yazma / okuma koruması (7b-2, M7b2) — taze kur.sh tabanında
# (M7b2 + M7b2b + M10 + M11 kurulu, açık dönem D1). YALNIZ YEREL; kendi tabanını (tk_k16z) siler / kurar.
# NEDEN: K16 son kez 951'de, M10'suz den210y_m7g şablonunda koştu; M10 sipariş kalemi yazan yeni işlevler (`siparis_uretim_planla`,
# `siparis_uretim_plan_geri_al`) ekledi. Taban = kur.sh + K16'nın beklediği deneme verisi (den210y ile AYNI dosyalar: test/inceleme/tohum.sql,
# test/inceleme/zincir-fikstur.sql — inc-bot / inc-musteri / SAT-9001 kl-inc-41 6 × 100 TRY). Bu yalnız sınama tabanıdır.
# K16 D1'i kendisi algılar: P = M10 planlama (P1 bölme, P2 kâhin fiyat, P3 geri alma), T1 = eski fis_kes teslimi herkese kapalı (M2003).
set -euo pipefail
cd "$(dirname "$0")/../.."
export PGUSER=${PGUSER:-postgres} PGHOST=${PGHOST:-localhost}
DB=tk_k16z
CIKTI=${TK_CIKTI:-test/temiz-kurulum/cikti/k16-zincir.txt}
IS=$(mktemp -d "${TMPDIR:?TMPDIR gerekli}/k16z.XXXXXX"); trap 'rm -rf "$IS"' EXIT
psql -X -q -d postgres -c "drop database if exists $DB with (force)" > /dev/null
YONETICI_EPOSTA=tk-yonetici@atolye.local stok-v2/temiz-kurulum/kur.sh "$DB" > "$IS/kur.txt" 2>&1 || { echo "DUR — kur.sh: $(tail -n 2 "$IS/kur.txt")"; exit 1; }
# zincir-fikstur.sql'in D0 açılış sayımı (stk_fis begin … commit) D1'de kapalı (M2003, beklenen) ve K16'nın ölçtüğü fiyat yollarında stok
# gerekmez → yalnız o blok atlanır (dosyadan satır süzülür; elle kopya yok, atlanan satır sayısı denetlenir).
sed '/^begin;/,/^commit;/d' test/inceleme/zincir-fikstur.sql > "$IS/zincir-d1.sql"
[ "$(($(wc -l < test/inceleme/zincir-fikstur.sql) - $(wc -l < "$IS/zincir-d1.sql")))" = 4 ] || { echo "DUR — zincir-fikstur açılış bloğu 4 satır değil"; exit 1; }
for f in test/inceleme/tohum.sql "$IS/zincir-d1.sql"; do
  psql -X -q -v ON_ERROR_STOP=1 -d "$DB" -f "$f" > "$IS/f.txt" 2>&1 || { echo "DUR — $(basename "$f"): $(grep -m1 ERROR "$IS/f.txt")"; exit 1; }
done
( cd test && node derle.js > /dev/null )
{ echo "# K16 son zincirde — taban: taze kur.sh ($(tail -n 1 "$IS/kur.txt" | sed 's/.*(\(.*\))/\1/')) + tohum.sql + zincir-fikstur.sql (D0 açılış sayımı hariç)";
  set +e; ( cd test && K16_SABLON=$DB node inceleme/k16-siparis-fiyat-sunucu.js sonra ); echo "# çıkış $?"; } > "$IS/c.txt" 2>&1
cp "$IS/c.txt" "$CIKTI"
grep -E '^# (özet|çıkış|açık dönem)' "$CIKTI"
grep -q '^# çıkış 0$' "$CIKTI"
