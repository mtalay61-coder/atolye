#!/usr/bin/env bash
# TAM TAKIM — HER İSTEMCİ KENDİ ÇIKTI KLASÖRÜNDE (30 Kasım). Kullanıcı: "Aday ve geri dönüş testlerini ayrı çıktı klasörlerinde çalıştır;
# birbirlerinin dosyalarını ezmesinler. Her koşuda kullanılan istemci sürümü ve dosya özetini sonuçlara yaz."
# Kullanım: tam-takim-ayri.sh <çıktı kökü> <aday dizini> <geri dönüş dizini> <eski yayın dizini>
#  · Senaryo takımı (`test/kosu.sh`) bağlama ad alanında, istemciye ÖZEL bir /tmp ile koşar (kosu.sh çıktısını /tmp/yeni-<senaryo>.txt'e
#    yazıyor; iki takım aynı /tmp'yi paylaşınca biri ötekinin dosyasını eziyordu). Dallardaki dosyalara dokunulmaz.
#  · Ekran sınamalarının çıktısı istemcinin klasörüne; sınamanın atolye-r/test/inceleme'ye yazdığı sonuç dosyaları da her sınamadan sonra
#    o klasöre kopyalanır (sabit adlı sonuç dosyaları istemciler arasında ezilmesin).
#  · Her klasörün BASLIK.txt'i: istemci sürümü, commit, kaydedilmemiş değişiklik, yayın HTML'i ve sınanan test.html'in SHA-256 özeti.
set -uo pipefail
K=$1; ADAY=$2; GERI=$3; ESKI=$4; GT=${5:-/root/tam-takim-tmp}   # GT: özel /tmp'lerin kökü (tarayıcı profilleri de oraya yazılır — depo dışında)
# ÖZEL /tmp KÖKÜ /tmp ALTINDA OLAMAZ (30 Kasım düzeltmesi): ad alanının içinde gerçek /tmp gizlenir. Git commit imzalama aracı
# (/tmp/code-sign → ortam yöneticisi) git'in yazdığı imza tamponunu ad alanının DIŞINDAN okuyor; tampon özel /tmp'de kalınca okuyamıyor,
# `birim-surum-temizle.js`in geçici deposundaki commit "failed to write commit object" ile düşüyordu (1. tam takım koşusu, iki istemcide).
# Çözüm, yalıtımı bozmadan: özel klasör /tmp DIŞINDA; içeride /tmp'ye bağlanır VE TMPDIR o klasörün gerçek yolu (git tamponu oraya
# yazar, dışarıdan da görünür); imzalama aracının bağlantısı özel klasöre kopyalanır. /tmp/yeni-* yine istemciye özel kalır.
case "$GT" in /tmp|/tmp/*) echo "özel /tmp kökü /tmp altında olamaz: $GT"; exit 2;; esac
R=$(cd "$(dirname "$0")/../.." && pwd); G=$R/stok-v2/guvenlik; T=b12_vosyr
export PGHOST=localhost PGUSER=postgres PW_CHROMIUM=${PW_CHROMIUM:-/opt/pw-browsers/chromium}
mkdir -p "$K"
pgac() { pg_lsclusters | grep -q online || { pg_ctlcluster 16 main start; sleep 3; }; }
surum() { grep -o 'const SURUM = "[^"]*"' "$1/src/015-sabitler.jsx" | cut -d'"' -f2; }
baslik() { local I=$1 C=$2 V; V=$(surum "$I")
  { echo "istemci: $V · dizin $I · commit $(git -C "$I" rev-parse --short HEAD) ($(git -C "$I" rev-parse --abbrev-ref HEAD 2>/dev/null))$(git -C "$I" status --porcelain --untracked-files=no | grep -q . && echo ' · KAYDEDİLMEMİŞ DEĞİŞİKLİK VAR')"
    echo "atolye-erp-v$V.html SHA-256: $(sha256sum "$I/atolye-erp-v$V.html" 2>/dev/null | cut -d' ' -f1)"
    echo "test/test.html SHA-256 (sınanan dosya): $(sha256sum "$I/test/test.html" | cut -d' ' -f1)"
    echo "Paket R (şablon $T): $(psql -X -At -d $T -c 'select public.rct_surum()' 2>&1 | head -1) · 78-r-uygula.sql SHA-256 $(sha256sum $G/78-r-uygula.sql | cut -d' ' -f1)"
    echo "tarih: $(date -u +%FT%TZ)"; } > "$C/BASLIK.txt"; }
ozet() { grep -a "SONUÇ\|KALDI\|geçti, 0\|geçti,\|✓ / \|HATASI\|uyumlu\|geçti · " | tail -3 | tr '\n' ' ' | sed 's/■ 3 · karşılaştırma.*SONUÇ/SONUÇ/' | cut -c1-420; }
# ekran sınaması: kos <klasör> <ad> <ortam…> — çıktı klasöre, test/inceleme'de bu sınamada yazılan sonuç dosyaları da kopyalanır
kos() { local C=$1 ad=$2; shift 2; pgac; mkdir -p "$C/ekran"; local isaret=$(mktemp); local dosya="$C/ekran/$(echo "$ad" | tr ' /×' '__x').txt"
  { cat "$C/BASLIK.txt"; echo "— $ad"; } > "$dosya"; env "$@" >> "$dosya" 2>&1
  find "$R/test/inceleme" -maxdepth 1 -name 'sonuc-*' -newer "$isaret" -exec cp {} "$C/ekran/" \; ; rm -f "$isaret"
  echo "== $ad: $(ozet < "$dosya")" >> "$C/OZET.txt"; }
# 1 · senaryo takımları (özel /tmp)
for e in "aday:$ADAY" "geri-donus:$GERI"; do ad=${e%%:*}; I=${e#*:}; C="$K/$ad"; mkdir -p "$C"; OT="$GT/$ad"; rm -rf "$OT"; mkdir -p "$OT"
  (cd "$I/test" && node derle.js > /dev/null && node paket-test.js > /dev/null); baslik "$I" "$C"
  [ -L /tmp/code-sign ] && ln -sfn "$(readlink /tmp/code-sign)" "$OT/code-sign"
  echo "özel /tmp: $OT (TMPDIR aynı yol) · imzalama aracı bağlantısı: $(readlink "$OT/code-sign" 2>/dev/null || echo yok)" >> "$C/BASLIK.txt"
  unshare -m bash -c "mount --bind '$OT' /tmp && export TMPDIR='$OT' && cd '$I' && KOSU_IS=4 ./test/kosu.sh" > "$C/kosu.log" 2>&1
  mkdir -p "$C/senaryo-ciktilari"; cp "$OT"/yeni-*.txt "$OT"/yeni-*.cikis "$C/senaryo-ciktilari/" 2>/dev/null
  { cat "$C/BASLIK.txt"; echo "senaryo AYNI: $(grep -a -c 'senaryo .* AYNI' "$C/kosu.log") · ötekiler: $(grep -a 'senaryo .*\(FARKLI\|ATLANDI\|HATA\)\|HATALI ──' "$C/kosu.log" | tr '\n' ' ')"; echo "son satır: $(tail -1 "$C/kosu.log")"; } > "$C/KOSU-OZET.txt"
  # FARKLI çıkan her senaryonun o koşudaki çıktısı özel /tmp'de durur; altınla farkı yanına yazılır
  for s in $(grep -a -o 'senaryo [a-z0-9-]* \.* FARKLI' "$C/kosu.log" | awk '{print $2}'); do diff "$I/test/altin-$s.txt" "$OT/yeni-$s.txt" > "$C/FARKLI-$s.diff"; done
done
# 2 · sunucu sınamaları (istemcisiz) — kendi klasörü
C="$K/sunucu"; mkdir -p "$C"; { echo "istemcisiz · atolye-r commit $(git -C "$R" rev-parse --short HEAD)"; echo "78-r-uygula.sql SHA-256 $(sha256sum $G/78-r-uygula.sql | cut -d' ' -f1)"; echo "tarih: $(date -u +%FT%TZ)"; } > "$C/BASLIK.txt"
pgac; echo "== şablon $T: $(psql -X -q -At -d $T -f $G/78-r-uygula.sql 2>&1 | tail -1) · $(psql -X -q -At -d $T -f $G/78-r-durum-salt-okur.sql | grep '^8|' | cut -d'|' -f3)" >> "$C/OZET.txt"
for b in y-sunucu r-sunucu s-sunucu; do pgac; bash "$R/test/inceleme/$b-sina.sh" > "$C/$b.txt" 2>&1; echo "== $b: $(tail -1 "$C/$b.txt")" >> "$C/OZET.txt"; done
pgac; bash "$R/test/inceleme/r-teslim-beden-sina.sh" > "$C/r-teslim-beden.txt" 2>&1; echo "== r-teslim-beden (teslim denetimi AÇIK): $(tail -1 "$C/r-teslim-beden.txt")" >> "$C/OZET.txt"
psql -X -q -d postgres -c "drop database if exists reg_rm" -c "create database reg_rm template $T" 2>/dev/null; (cd "$R" && node test/inceleme/b3a2-matris.js reg_rm > "$C/yetki-matrisi.txt" 2>&1); echo "== yetki matrisi: $(tail -1 "$C/yetki-matrisi.txt")" >> "$C/OZET.txt"
# 3 · ekran sınamaları — her istemci kendi klasöründe
cd "$R"
for e in "aday:$ADAY" "eski-yayin:$ESKI" "geri-donus:$GERI"; do ad=${e%%:*}; I=${e#*:}; C="$K/$ad"; mkdir -p "$C"
  (cd "$I/test" && node derle.js > /dev/null && node paket-test.js > /dev/null); [ -f "$C/BASLIK.txt" ] || baslik "$I" "$C"; baslik "$I" "$C"
  export ISTEMCI_DIZIN=$I; V=$(surum "$I")
  kos "$C" "$V teslim ölçümü" EKRAN_SABLON=$T timeout 700 node test/inceleme/ekran-recete-renk-tuketim.js
  kos "$C" "$V olcu-grubu" EKRAN_SABLON=$T timeout 600 node test/inceleme/ekran-olcu-grubu.js
  kos "$C" "$V istemci-kimlik" EKRAN_SABLON=$T timeout 600 node test/inceleme/ekran-istemci-kimlik.js
  psql -X -q -d postgres -c "drop database if exists b12_reg" -c "create database b12_reg template $T" 2>/dev/null; kos "$C" "$V ekran-stok" EKRAN_DB=b12_reg timeout 700 node test/ekran/ekran-stok.js
  kos "$C" "$V tanim-tazele" EKRAN_SABLON=$T timeout 700 node test/inceleme/ekran-tanim-tazele.js
  if [ "$ad" = aday ]; then
    kos "$C" "$V reçete zinciri" EKRAN_SABLON=$T timeout 600 node test/inceleme/ekran-recete-zincir.js
    kos "$C" "$V emir kimlik zinciri" EKRAN_SABLON=$T timeout 600 node test/inceleme/ekran-emir-kimlik-zincir.js
    kos "$C" "$V teslim x beden dağılımı" EKRAN_SABLON=$T timeout 700 node test/inceleme/ekran-teslim-beden.js
    kos "$C" "$V iki kısmi teslim = tam teslim" EKRAN_SABLON=$T timeout 900 node test/inceleme/ekran-kismi-teslim.js
    kos "$C" "$V sipariş K1-K2 kimliği" EKRAN_SABLON=$T timeout 600 node test/inceleme/ekran-siparis-ikiz-kimlik.js
    kos "$C" "$V zincir" EKRAN_SABLON=$T timeout 600 node test/inceleme/ekran-stok-kimlik-zincir.js
    kos "$C" "$V ürün kartı" EKRAN_SABLON=$T timeout 600 node test/inceleme/ekran-urun-karti-kimlik.js
    kos "$C" "$V kimlik yolları (HTTPS kökeni, geri koyma yok)" EKRAN_HTTP=1 EKRAN_SABLON=$T timeout 600 node test/inceleme/ekran-kimlik-yollar.js
    kos "$C" "$V k-istemci" EKRAN_SABLON=$T timeout 600 node test/inceleme/ekran-k-istemci.js
    for t in ekran-kasa ekran-cari-virman; do psql -X -q -d postgres -c "drop database if exists b12_reg" -c "create database b12_reg template $T" 2>/dev/null; kos "$C" "$V $t" EKRAN_DB=b12_reg timeout 700 node test/ekran/$t.js; done
    kos "$C" "$V personel-akis" EKRAN_SABLON=$T timeout 1750 node test/inceleme/ekran-personel-akis.js
  fi
  if [ "$ad" = geri-donus ]; then kos "$C" "$V ÖNCE: iki kısmi teslim (eski kod)" EKRAN_SABLON=$T timeout 900 node test/inceleme/ekran-kismi-teslim.js; fi
done
# 4 · durdurma kipi (eski istemcilerin teslimi) — istemci klasörlerinde
pgac; psql -X -q -d postgres -c "drop database if exists b12_vosyrd" -c "create database b12_vosyrd template $T" 2>/dev/null
echo "== durdurma: $(psql -X -q -At -d b12_vosyrd -f $G/78-r-durdur.sql 2>&1 | tail -1)" >> "$K/sunucu/OZET.txt"
for e in "geri-donus:$GERI" "eski-yayin:$ESKI"; do ad=${e%%:*}; I=${e#*:}; export ISTEMCI_DIZIN=$I; (cd "$I/test" && node derle.js > /dev/null && node paket-test.js > /dev/null)
  kos "$K/$ad" "$(surum "$I") durdurma açıkken teslim ölçümü" PAKET_V=1 EKRAN_SABLON=b12_vosyrd timeout 700 node test/inceleme/ekran-recete-renk-tuketim.js; done
echo "== BİTTİ $(date -u +%FT%TZ)" >> "$K/sunucu/OZET.txt"
