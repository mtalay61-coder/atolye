#!/usr/bin/env bash
# tanim-is-sirasi K1'i (senaryonun kendi kökeni: file://, kendi depo düzeni) YÜK ALTINDA tekrarlar; altındaki K1 bloğundan ilk sapmada
# sonucu, istek günlüğünü (iş bırakma / bağlantı olayı işaretli) ve depo dökümünü korur (30 Kasım). Kullanıcı: "K1 için yazmanın neden
# başlamadığını gösteren kanıt yoksa bulguyu açık tut. Tekrarların geçmesini kök neden kanıtı sayma."
# Kullanım: k1-yakala.sh <istemci dizini> <çıktı dizini> <tur (4 paralel)>
set -uo pipefail
I=$1; C=$2; TUR=$3; ON=$(cd "$(dirname "$0")" && pwd)/https-kok-onyukle.js; SUR=$(cd "$(dirname "$0")" && pwd)/tanim-durum-tek.js
mkdir -p "$C"; cd "$I/test" || exit 1
V=$(grep -o 'const SURUM = "[^"]*"' ../src/015-sabitler.jsx | cut -d'"' -f2)
{ echo "istemci: $V · commit $(git -C "$I" rev-parse --short HEAD) · test.html SHA-256 $(sha256sum test.html | cut -d' ' -f1)"; echo "köken: senaryonun kendisi (K1: file://) · önyükleyici YALNIZ_KAYIT=1 (köken ve depo değişmez)"; echo "tarih: $(date -u +%FT%TZ)"; } > "$C/BASLIK.txt"
for sira in bekleyen-once otomatik-once; do node -e "const a=JSON.parse(require('fs').readFileSync('altin-tanim-is-sirasi.txt','utf8')); process.stdout.write(JSON.stringify(a.K1['$sira']))" > "$C/beklenen-$sira.json"; done
for t in $(seq 1 "$TUR"); do
  for j in 1 2 3 4; do sira=$([ $((j % 2)) = 0 ] && echo otomatik-once || echo bekleyen-once)
    ( o="$C/t$t-$j-$sira"; YALNIZ_KAYIT=1 DEPO_GOVDE=300 DEPO_DOKUM="$o-depo.jsonl" NODE_OPTIONS="--require $ON" timeout 300 node "$SUR" . K1 $sira > "$o.json" 2> "$o.err"
      g=$(node -e "const s=JSON.parse(require('fs').readFileSync('$o.json','utf8')); process.stdout.write(JSON.stringify(s))" 2>/dev/null)
      if [ "$g" = "$(cat "$C/beklenen-$sira.json")" ]; then echo "t$t-$j $sira: AYNI" >> "$C/SONUC.txt"; rm -f "$o-depo.jsonl"
      else echo "t$t-$j $sira: FARKLI" >> "$C/SONUC.txt"; [ -f "$C/ILK-FARKLI.json" ] || { cp "$o.json" "$C/ILK-FARKLI.json"; cp "$o-depo.jsonl" "$C/ILK-FARKLI-depo.jsonl"; echo "$sira" > "$C/ILK-FARKLI-sira.txt"; }; fi ) &
  done; wait
done
echo "K1 (file://, yük altında): $(grep -c AYNI "$C/SONUC.txt") AYNI · $(grep -c FARKLI "$C/SONUC.txt") FARKLI" | tee -a "$C/SONUC.txt"
