#!/usr/bin/env bash
# SENARYOLARI HTTPS KÖKENİNDE, YEREL DEPO GERİ KONMADAN, TEK BAŞINA VE YÜK ALTINDA TEKRARLA (30 Kasım).
# Kullanım: senaryo-https-sina.sh <istemci dizini> <çıktı dizini> <tek başına koşu> <yük turu (4 paralel)> <senaryo>...
# Her koşunun çıktısı ve depo dökümü ÇIKTI dizininde ayrı dosyada; altınla karşılaştırılır. İLK FARKLI koşunun çıktısı ve o koşudaki
# depo durumu ayrıca korunur (ILK-FARKLI-*). Başlıkta istemci sürümü, commit ve sınanan dosyaların SHA-256 özetleri.
set -uo pipefail
I=$1; C=$2; TEK=$3; TUR=$4; shift 4
ON=$(cd "$(dirname "$0")" && pwd)/https-kok-onyukle.js
mkdir -p "$C"; cd "$I/test" || exit 1
V=$(grep -o 'const SURUM = "[^"]*"' ../src/015-sabitler.jsx | cut -d'"' -f2)
node derle.js > /dev/null && node paket-test.js > /dev/null || { echo "test.html üretilemedi"; exit 1; }
{ echo "istemci: $V · dizin $I · commit $(git -C "$I" rev-parse --short HEAD)$(git -C "$I" status --porcelain --untracked-files=no | grep -q . && echo ' (KAYDEDİLMEMİŞ DEĞİŞİKLİK VAR)')"
  echo "atolye-erp-v$V.html SHA-256: $(sha256sum "../atolye-erp-v$V.html" 2>/dev/null | cut -d' ' -f1)"
  echo "test/test.html SHA-256 (bu koşuda üretildi, sınanan dosya): $(sha256sum test.html | cut -d' ' -f1)"
  echo "köken: HTTPS (ortak.js TEST_KOK) · yerel depo geri koyma: YOK (önyükleyici https-kok-onyukle.js) · tarayıcı: $PW_CHROMIUM"
  echo "tarih: $(date -u +%FT%TZ)"; } > "$C/BASLIK.txt"
cat "$C/BASLIK.txt"
kos() { local s=$1 ad=$2; local o="$C/$s-$ad.txt" d="$C/$s-$ad-depo.jsonl"; rm -f "$d"
  DEPO_DOKUM="$d" NODE_OPTIONS="--require $ON" timeout 600 node "senaryo-$s.js" > "$o" 2>&1; local cik=$?
  local sonuc; if [ $cik -eq 0 ] && diff -q "altin-$s.txt" "$o" > /dev/null; then sonuc=AYNI; else sonuc="FARKLI (çıkış $cik)"; fi
  local ozet=$(tail -1 "$d" 2>/dev/null); local kok=$(grep -o '"koken":"[^"]*"' "$d" 2>/dev/null | sort -u | tr '\n' ' ')
  echo "$s $ad: $sonuc · açılış/geri koyma atlandı: $(echo "$ozet" | grep -o '"acilis":[0-9]*,"geriKoymaAtlandi":[0-9]*') · köken: $kok" >> "$C/SONUC.txt"
  if [ "$sonuc" != AYNI ] && [ ! -f "$C/ILK-FARKLI-$s.txt" ]; then cp "$o" "$C/ILK-FARKLI-$s.txt"; cp "$d" "$C/ILK-FARKLI-$s-depo.jsonl" 2>/dev/null; diff "altin-$s.txt" "$o" > "$C/ILK-FARKLI-$s.diff"; fi; }
for s in "$@"; do
  for i in $(seq 1 "$TEK"); do kos "$s" "tek$i"; done
  for t in $(seq 1 "$TUR"); do for j in 1 2 3 4; do kos "$s" "yuk$t-$j" & done; wait; done
done
echo "— özet"; for s in "$@"; do echo "$s: $(grep -c "^$s .*: AYNI" "$C/SONUC.txt") AYNI · $(grep -c "^$s .*: FARKLI" "$C/SONUC.txt") FARKLI"; done | tee -a "$C/SONUC.txt"
