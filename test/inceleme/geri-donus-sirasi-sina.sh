#!/usr/bin/env bash
# GERİ DÖNÜŞ SIRASI — #400 (4 Aralık). Yalnız yerel PostgreSQL + Chromium; canlıya dokunmaz.
# Kullanıcı: "130 istemcisi, 163 geri alınıp R17'ye dönüldüğünde de çalışmalı; ardından 131'e geçilebilmeli. Geçmiş hareketler değişmemeli."
# Sıra (167 §Geri dönüş ile aynı): R18 kuruluyken 130 çalışıyor → 163 GERİ AL (R17) → 130 aynı veritabanında çalışmaya devam ediyor
# (sunucudan R17 okur, eski 2 hane kuralı) → surum.json 131 (= 124 kodu) → 131 R17'de çalışıyor. Her adımdan sonra o ana dek yazılmış
# bütün stok hareketi / fiş / verilen satırları parmak iziyle karşılaştırılır: geri alma ve sonraki teslimler GEÇMİŞ SATIRI DEĞİŞTİRMEZ.
# Kullanım: AGAC_ADAY=<aday ağacı> AGAC_GERI=<geri dönüş ağacı (124 kodu)> KOPRU_PG=<pg modülü> geri-donus-sirasi-sina.sh
# (5 Aralık: numaralar ağaçlardan okunur — aday 1.744.141 / geri dönüş 1.744.142; eski AGAC130 / AGAC131 adları da geçer.)
AGAC_ADAY=${AGAC_ADAY:-$AGAC130}; AGAC_GERI=${AGAC_GERI:-$AGAC131}
surumu() { grep -o 'const SURUM = "[^"]*"' "$1/src/015-sabitler.jsx" | cut -d'"' -f2; }
VA=$(surumu "$AGAC_ADAY"); VG=$(surumu "$AGAC_GERI")
cd "$(dirname "$0")"; G=../../stok-v2/guvenlik; T=b17_156_r18; DB=gds_$T; gecen=0; kalan=0
k() { if [ "$2" = "$3" ]; then gecen=$((gecen + 1)); echo "  ✓ $1"; else kalan=$((kalan + 1)); echo "  ✗ KALDI $1 — görülen [$2] · beklenen [$3]"; fi; }
Q() { psql -X -q -At -h localhost -U postgres -d $DB "$@"; }
ekran() { local agac=$1; shift; env PW_CHROMIUM=${PW_CHROMIUM:-/opt/pw-browsers/chromium} ISTEMCI_DIZIN=$agac KOPRU_PG=$KOPRU_PG EKRAN_SABLON=$T EKRAN_DB=$DB "$@" \
  timeout 1200 node ekran-tuketim-hassasiyet.js 2>&1 | grep -E "■|✓|✗|verilen:|teslim:|tüketim:|SONUÇ|HATA|ekran-tuketim" ; return ${PIPESTATUS[0]}; }
# Parmak izi: verilen kimlik listesindeki satırların TAM içeriği (hareket: miktar, urun, varyant, fiş, iptal; fiş: tür, iptal, üretim; atama ek'i).
IZ_SQL="select md5(string_agg(x, '|' order by x)) || ' ' || count(*) from (
  select 'H' || h.id || ':' || h.miktar::text || ':' || h.urun_id || ':' || coalesce(h.varyant_id, '') || ':' || coalesce(h.fis_id, '') || ':' || coalesce(h.iptal, false)::text x from public.stk_hareket h where h.id = any(string_to_array(:'ids', ','))
  union all select 'F' || f.id || ':' || f.tur || ':' || coalesce(f.iptal, false)::text || ':' || coalesce(f.uretim_id, '') from public.stk_fis f where f.id = any(string_to_array(:'ids', ','))
  union all select 'A' || a.id || ':' || coalesce(a.ek::text, '') || ':' || coalesce(a.tamamlandi_mi, false)::text from public.uretim_atamalari a where a.id = any(string_to_array(:'ids', ','))) s"
kimlikler() { Q -c "select string_agg(id, ',') from (select id from public.stk_hareket union all select id from public.stk_fis union all select id from public.uretim_atamalari) s"; }
# psql -c değişken (:'ids') YERLEŞTİRMEZ; sorgu stdin'den verilir. Boş/hatalı iz = KALDI (boş = boş sahte geçişi önlenir).
iz() { local r; r=$(echo "$IZ_SQL" | psql -X -q -At -v ON_ERROR_STOP=1 -h localhost -U postgres -d $DB -v ids="$1" 2>&1); case "$r" in [0-9a-f]*" "[1-9]*) echo "$r";; *) echo "IZ-HATASI: $r";; esac; }

echo "geri-donus-sirasi · şablon $T (R17 + 156 + 163 kurulu) · aday $VA: $AGAC_ADAY · geri dönüş $VG: $AGAC_GERI"
ekran $AGAC_ADAY EKRAN_ASAMA=hazirla >/dev/null || { echo "hazırlık başarısız"; exit 9; }
k "başlangıç: rct_surum 18 (163 kurulu)" "$(Q -c 'select public.rct_surum()')" "18"

echo "■ ADIM 1 · $VA + R18: İşi Ver + Teslim Al (C1) — ortak kural (6 hane)"
ekran $AGAC_ADAY EKRAN_ASAMA=ver:C1 && ekran $AGAC_ADAY EKRAN_ASAMA=al:C1 EKRAN_BEKLE=kesin; k "$VA + R18 C1 aşamaları geçti" "$?" "0"
ID1=$(kimlikler); IZ1=$(iz "$ID1"); k "parmak izi okunabildi" "$(echo "$IZ1" | grep -c '^IZ-HATASI')" "0"; echo "  parmak izi (adım 1 sonu, $(echo "$IZ1" | cut -d' ' -f2) satır): $(echo "$IZ1" | cut -c1-12)…"

echo "■ ADIM 2 · 163 GERİ AL → Paket R 17"
r=$(psql -X -q -h localhost -U postgres -d $DB -v ON_ERROR_STOP=1 -f $G/163-tuketim-hassasiyet-r18-geri-al.sql 2>&1 | grep -E 'ERROR' | cut -c1-160)
k "163 geri al hatasız" "$r" ""
k "rct_surum 17" "$(Q -c 'select public.rct_surum()')" "17"
k "geri alma geçmiş satırları DEĞİŞTİRMEDİ (adım 1 parmak izi aynı)" "$(iz "$ID1")" "$IZ1"

echo "■ ADIM 3 · $VA + R17 (geri alınmış sunucu, aynı veritabanı): İşi Ver + Teslim Al (C2) — sunucudan R17 okur, eski kural (2 hane)"
ekran $AGAC_ADAY EKRAN_ASAMA=ver:C2 && ekran $AGAC_ADAY EKRAN_ASAMA=al:C2 EKRAN_BEKLE=eski; k "$VA + R17 (geri alınmış) C2 aşamaları geçti" "$?" "0"
k "adım 3 adım 1 satırlarını DEĞİŞTİRMEDİ" "$(iz "$ID1")" "$IZ1"
ID3=$(kimlikler); IZ3=$(iz "$ID3")

echo "■ ADIM 4 · surum.json → $VG (= 1.744.124 kodu) + R17: İşi Ver + Teslim Al (K4) — eski kural"
k "$VG numarası $VA'dan yeni (açık cihaz kendiliğinden geçer)" "$(VA=$VA VG=$VG node -e 'const p=(s)=>s.split(".").map(Number);const a=p(process.env.VG),b=p(process.env.VA);let r=false;for(let i=0;i<3;i++){if(a[i]!==b[i]){r=a[i]>b[i];break}}console.log(r)')" "true"
ekran $AGAC_GERI EKRAN_ASAMA=ver:K4 && ekran $AGAC_GERI EKRAN_ASAMA=al:K4 EKRAN_BEKLE=eski; k "$VG + R17 K4 aşamaları geçti" "$?" "0"
k "adım 4 adım 1 + 3 satırlarını DEĞİŞTİRMEDİ" "$(iz "$ID3")" "$IZ3"
k "C1 tüketimi (R18'de 6 hane yazılmış) geri dönüşten sonra da aynı: KOLI 1" "$(Q -c "select -sum(h.miktar)::numeric from public.stk_hareket h join public.stk_fis f on f.id = h.fis_id where f.uretim_id = 'th-c1' and h.urun_id = 'h-koli' and not coalesce(h.iptal,false) and not coalesce(f.iptal,false)" | sed 's/0*$//; s/\.$//')" "1"

# BOZMA DENETİMİ: parmak izi gerçekten değişikliği yakalıyor mu? Bir hareketin miktarı İŞLEM İÇİNDE değiştirilir, iz okunur, geri alınır.
echo "■ BOZMA · parmak izi değişikliği yakalar (işlem içinde, ROLLBACK)"
BOZ=$( { echo "begin; update public.stk_hareket set miktar = miktar + 0.000001 where id = (select min(id) from public.stk_hareket where id = any(string_to_array(:'ids', ',')));"; echo "$IZ_SQL;"; echo "rollback;"; } | psql -X -q -At -h localhost -U postgres -d $DB -v ids="$ID3" 2>&1 | grep -E '^[0-9a-f]{32} ')
k "bozulmuş satırda iz FARKLI" "$([ -n "$BOZ" ] && [ "$BOZ" != "$IZ3" ] && echo farkli)" "farkli"
k "ROLLBACK sonrası iz yine aynı" "$(iz "$ID3")" "$IZ3"

echo "SONUÇ: $gecen geçti · $kalan kaldı"; exit $kalan
