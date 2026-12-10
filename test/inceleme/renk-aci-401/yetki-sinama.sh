#!/usr/bin/env bash
# Yetki sınaması: ÖNCE (4a051f4 kurulum dosyası) / SONRA (çalışma ağacı) — iki geçici veritabanı, atolye_ekran kopyası.
# Kullanım (depo kökünden): test/inceleme/renk-aci-401/yetki-sinama.sh > test/inceleme/renk-aci-401/yetki-sinama-cikti.txt
set -u
KOK="$(cd "$(dirname "$0")/../../.." && pwd)"; D="$(dirname "$0")"
P() { sudo -u postgres "$@"; }
kos() { # $1 db  $2 kurulum sql metni
  P dropdb --if-exists "$1" >/dev/null 2>&1; P createdb -T "${EKRAN_DB:-atolye_ekran}" "$1"
  echo "-- kurulum çıktısı (son select):"; printf '%s' "$2" | P psql -X -q -d "$1" 2>&1 | tail -12
  P psql -X -q -d "$1" < "$D/yetki-sinama.sql" 2>&1 | sed 's/^psql:<stdin>:[0-9]*: //'
  P dropdb "$1"
}
echo "######## ÖNCE — urun-renk-gorselleri.sql @ 4a051f4"; kos yetki_once "$(git -C "$KOK" show 4a051f4:urun-renk-gorselleri.sql)"
echo; echo "######## SONRA — urun-renk-gorselleri.sql (bu dal)"; kos yetki_sonra "$(cat "$KOK/urun-renk-gorselleri.sql")"
