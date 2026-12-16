#!/usr/bin/env bash
# BİRLEŞİK KURULUM ŞABLONU — A1–A4 sınama takımlarını temiz zincirin tabanı üstünde koşmak için (17 Aralık; 241 §10.3 A-3, görev 21).
# YALNIZ YEREL. NEDEN: A1–A4 takımları D0 şablonundan (eskiden den210 / den210y_m70a) başlar, M1…M4'ü KENDİLERİ kurar, geri alır ve D1'e
# geçişi kendileri sınar; kurulmuş (D1'e geçmiş) zincirin üstünde koşamazlar. Bu betik şablonu ZİNCİRİN KENDİ adımlarından üretir:
#   1) stok-v2/temiz-kurulum/kur.sh'ın "── 3." bölümünden ÖNCEKİ kısmı OLDUĞU GİBİ (temel taban + kaynaklı tür hizalaması + belgelenen
#      paketler — 26-b1 dahil; den210y'den farkları bunlar) — betikten satır kesilerek, elle kopyalanmadan;
#   2) takımların beklediği deneme verisi: den210y ile AYNI dosyalar (test/ekran/kurulum.sql, test/inceleme/tohum.sql,
#      test/inceleme/zincir-fikstur.sql) + test/temiz-kurulum/birlesik-fikstur.sql (K1 kasa hesabı; eski şablonda taban verisindendi) —
#      temiz kurulumda iş verisi yoktur; bu yalnız sınama şablonudur;
#   3) M7-0a (zincirde M1'den önce; den210y_m70a ile aynı yer).
# Zincirin M1 SONRASI adımları (M7b1…M7b2, M5, sıkılaştırma eşleniği, 16, 6-fk, D1 açılışı) şablona GİRMEZ: takımlar M1…M4'ü kendileri
# kurar; o adımlar takımların kurduğu paketlerin ÜSTÜNE gelir (sıkılaştırma / 16 sonradan kurulan işlevlerin haklarını değiştirir) —
# bu fark çıktıda yazılır. Kullanım: test/temiz-kurulum/birlesik-sablon.sh [şablon_adı]  (varsayılan tk_birlesik_m70a; varsa silinip kurulur)
set -euo pipefail
cd "$(dirname "$0")/../.."
export PGUSER=${PGUSER:-postgres} PGHOST=${PGHOST:-localhost}
DB=${1:-tk_birlesik_m70a}
case "$DB" in tk_*) ;; *) echo "şablon adı tk_ ile başlamalı (yalnız bu sınamanın tabanları silinir)"; exit 2;; esac
IS=$(mktemp -d "${TMPDIR:-/tmp}/bsab.XXXXXX"); trap 'rm -rf "$IS"' EXIT
N=$(grep -n '^echo "── 3\. ' stok-v2/temiz-kurulum/kur.sh | cut -d: -f1)
[ -n "$N" ] || { echo "DUR — kur.sh'ta '── 3.' bölümü bulunamadı"; exit 1; }
head -n $((N - 1)) stok-v2/temiz-kurulum/kur.sh > "$IS/kur-taban.sh"
echo 'echo "ŞABLON TABAN TAMAM: $DB ($ADIM adım)"' >> "$IS/kur-taban.sh"
cp "$IS/kur-taban.sh" stok-v2/temiz-kurulum/.kur-taban-gecici.sh   # betik kendi dizinine göre yol çözer
trap 'rm -rf "$IS"; rm -f stok-v2/temiz-kurulum/.kur-taban-gecici.sh' EXIT
psql -X -q -d postgres -c "drop database if exists $DB with (force)" > /dev/null
YONETICI_EPOSTA=tk-yonetici@atolye.local bash stok-v2/temiz-kurulum/.kur-taban-gecici.sh "$DB" | tail -n 3
for f in test/ekran/kurulum.sql test/inceleme/tohum.sql test/inceleme/zincir-fikstur.sql test/temiz-kurulum/birlesik-fikstur.sql stok-v2/model2/M7-0a-yazma-korumasi.sql; do
  psql -X -q -v ON_ERROR_STOP=1 -d "$DB" -f "$f" > "$IS/c.txt" 2>&1 || { echo "DUR — $f: $(grep -m1 ERROR "$IS/c.txt")"; exit 1; }
  echo "  ✓ $f"
done
echo "ŞABLON HAZIR: $DB (zincir §0–2 + den210y deneme verisi + M7-0a; model 2: $(psql -X -At -d "$DB" -c "select case when to_regclass('public.stk2_ayar') is null then 'kurulu değil (D0)' else 'KURULU — beklenmedik' end"))"
