#!/usr/bin/env bash
# K-1 sunucu yetki betiğinin (stok-v2/pilot/k1-sunucu-yetki-sina.sql) yerel sınaması. Kaynak veritabanı: P-5a + dört dar kullanıcı + pilot
# yetkileri uygulanmış 959 kurulumu (K1_KAYNAK, öntanımlı k26_k1). Her durum kendi kopyasında koşar, kopya sonunda silinir.
# Durumlar: (1) pilot düzeni → 33/33 TEMİZ, rc 0, kalan 0; (2) bir beklenti bozulunca → FARK VAR, rc 3, kalan 0;
# (3) dar kullanıcılar yok (K1_EKSIK, öntanımlı k26_p5y) → DUR, rc 3, hiçbir deneme yok.
set -u
B=$(cd "$(dirname "$0")/../.." && pwd)/stok-v2/pilot/k1-sunucu-yetki-sina.sql
KAYNAK=${K1_KAYNAK:-k26_k1}; EKSIK=${K1_EKSIK:-k26_p5y}; T=${TMPDIR:-/tmp}/k1sina.$$; mkdir -p "$T"; hata=0
kos() { local db=k1s_$1 src=$2 f=$3; dropdb --if-exists "$db"; createdb -T "$src" "$db" || { echo "KOPYA YOK $src"; return 9; }
  psql -X -At -v ON_ERROR_STOP=1 -d "$db" -f "$f" > "$T/$1.txt" 2>&1; local rc=$?
  KALAN=$(psql -X -At -d "$db" -c "select count(*) from public.cariler where id like 'c-k1-%'")
  dropdb "$db"; return $rc; }
kos temiz "$KAYNAK" "$B"; rc=$?
grep -q 'K1 SUNUCU: 33/33 uygun — TEMİZ' "$T/temiz.txt" && grep -q 'K1 KALAN: cariler=0 urunler=0 ap-k1=0' "$T/temiz.txt" && [ $rc = 0 ] && [ "$KALAN" = 0 ] \
  && echo "1 pilot düzeni: 33/33 TEMİZ rc=0 kalan=0 — UYGUN" || { echo "1 pilot düzeni — FARKLI (rc=$rc)"; cat "$T/temiz.txt"; hata=1; }
sed "s/r ~ '^RET KR167'/r ~ '^RET XXXX'/" "$B" > "$T/bozuk.sql"
kos bozuk "$KAYNAK" "$T/bozuk.sql"; rc=$?
grep -q 'K1 SUNUCU: 32/33 uygun — FARK VAR' "$T/bozuk.txt" && grep -q '|FARKLI|RET KR167' "$T/bozuk.txt" && [ $rc = 3 ] && [ "$KALAN" = 0 ] \
  && echo "2 bozuk beklenti: FARK VAR rc=3 kalan=0 — UYGUN" || { echo "2 bozuk beklenti — FARKLI (rc=$rc)"; hata=1; }
kos eksik "$EKSIK" "$B"; rc=$?
grep -q 'DUR — kullanıcı listesi / yetkiler pilot düzeniyle aynı değil' "$T/eksik.txt" && ! grep -q 'K1 SUNUCU' "$T/eksik.txt" && [ $rc = 3 ] \
  && echo "3 dar kullanıcı yok: DUR rc=3, deneme yok — UYGUN" || { echo "3 dar kullanıcı yok — FARKLI (rc=$rc)"; hata=1; }
echo "--- pilot düzeni deneme tablosu ---"; grep -E '^[0-9]+\|' "$T/temiz.txt" | cut -d'|' -f1-5
[ $hata = 0 ] && echo "K1 SINAMA: TEMİZ" || echo "K1 SINAMA: FARK VAR"; exit $hata
