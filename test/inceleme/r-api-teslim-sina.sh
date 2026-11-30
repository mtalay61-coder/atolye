#!/usr/bin/env bash
# PAKET R SÜRÜM 9 — TESLİM DENETİMİ AÇIK, GERÇEK GİRİŞ + GERÇEK API (yerel Supabase) — TAM / KISMİ / KARMA TÜKETİM VE İPTAL ZİNCİRİ (30 Kasım).
# Kullanıcı: "Paket R sürüm 9'un teslim denetimleri açıkken gerçek girişli API üzerinden tam/kısmi/karma tüketim ve iptal zincirini doğrula.
# Önceki 60/60 koşusunda teslim denetimi kapatılıyordu; son raporda bu ayrımı açık tut."
# Farkı: `r-api-sina.sh` satır kurallarını serbest miktarlarla sınadığı için `rct_teslim_denetle`yi boş gövdeyle etkisiz kılıyor. Bu betik
# HİÇBİR paket işlevine dokunmaz; başta teslim denetiminin GERÇEK gövdesinin kurulu ve fis_kes'ten çağrıldığını doğrular (T0).
# Yol: oturum açmış kullanıcı (GoTrue parola girişi) → PostgREST rpc/fis_kes ve rpc/fis_iptal; istemci 1.744.71'in gönderdiği yük biçimi.
set -uo pipefail
cd "$(dirname "$0")/../.."; G=stok-v2/guvenlik
U=$KOPRU_SUPABASE; A=$KOPRU_SUPABASE_ANAHTAR; P="postgresql://postgres:postgres@127.0.0.1:54322/postgres"; gecen=0; kalan=0
Q() { psql -X -q -At -v ON_ERROR_STOP=1 "$P" "$@"; }
k() { if [ "$2" = "$3" ]; then gecen=$((gecen + 1)); echo "  ✓ $1"; else kalan=$((kalan + 1)); echo "  ✗ KALDI $1 — görülen [$2] · beklenen [$3]"; fi; }
bash test/sb/sb-sifirla.sh paketli > /dev/null 2>&1
for d in 78-r-geri-al.sql 73-y-geri-al.sql 71-s-geri-al.sql 59-v-geri-al.sql 62-o-geri-al.sql; do Q -f $G/$d > /dev/null 2>&1 || true; done
for d in 26-b1-uygula.sql 52-k-uygula.sql 59-v-uygula.sql 62-o-uygula.sql 71-s-uygula.sql 73-y-uygula.sql 78-r-uygula.sql; do Q -f $G/$d > /dev/null 2>&1 || { echo "KURULUM HATASI: $d"; exit 2; }; done
Q -c "notify pgrst, 'reload schema'" > /dev/null; sleep 2
Q <<'SQL'
set session_replication_role = replica;
insert into public.urunler (id, ad, kategori, olcu_tipi, birim) values ('r-mt', 'MODEL-T', 'Mamul', 'Beden', 'çift'), ('r-astar', 'ASTAR', 'Hammadde', 'Beden', 'desi'), ('r-diger', 'DİĞER', 'Hammadde', 'Beden', 'adet') on conflict (id) do nothing;
insert into public.stk_varyant (id, urun_id, renk_id, olcu_id, aktif) values ('rv-siyah', 'r-astar', 'r-siyah', null, true), ('rv-diger', 'r-diger', 'r-siyah', null, true), ('rv-mt-s40', 'r-mt', 'r-siyah', 'b-40', true), ('rv-mt-s41', 'r-mt', 'r-siyah', 'b-41', true) on conflict (id) do nothing;
insert into public.uretim (id, siparis_no, urun_id, renk, beden_miktarlari, ek, proses_ilerleme) values
  ('u-t', 'UT-1', 'r-mt', 'Siyah', '[{"beden":"40","miktar":5},{"beden":"41","miktar":5}]', '{"renkId":"r-siyah","olcuIdleri":{"40":"b-40","41":"b-41"}}', '[{"proses":"Dikim","sira":1}]');
update public.urunler set recete = '[
 {"id":"t40","proses":"Dikim","hammaddeUrunId":"r-astar","hammaddeAd":"ASTAR","renk":"Siyah","renkId":"r-siyah","beden":"Standart","mamulRenk":"Siyah","mamulRenkId":"r-siyah","mamulBeden":"40","mamulOlcuId":"b-40","miktar":2},
 {"id":"t41","proses":"Dikim","hammaddeUrunId":"r-astar","hammaddeAd":"ASTAR","renk":"Siyah","renkId":"r-siyah","beden":"Standart","mamulRenk":"Siyah","mamulRenkId":"r-siyah","mamulBeden":"41","mamulOlcuId":"b-41","miktar":3},
 {"id":"tall","proses":"Dikim","hammaddeUrunId":"r-diger","hammaddeAd":"DİĞER","renk":"Siyah","renkId":"r-siyah","beden":"Standart","mamulRenk":"Siyah","mamulRenkId":"r-siyah","mamulBeden":"Tüm Bedenler","miktar":1}]'::jsonb where id = 'r-mt';
SQL
J=$(curl -s -X POST "$U/auth/v1/token?grant_type=password" -H "apikey: $A" -H "Content-Type: application/json" -d '{"email":"ali@atolye.local","password":"yerel-sinama"}' | sed 's/.*"access_token":"\([^"]*\)".*/\1/')
ist() { curl -s -o /tmp/r-api-teslim.out -w "%{http_code}" -X POST "$U/rest/v1/$1" -H "apikey: $A" -H "Authorization: Bearer $J" -H "Content-Type: application/json" -H "x-atolye-surum: 1.744.71" -d "$2"; }
kod() { grep -o '"code":"[^"]*"' /tmp/r-api-teslim.out | head -1 | cut -d'"' -f4; }
mik() { Q -c "select coalesce(sum(h.miktar) filter (where not h.iptal), 0)::float from public.stk_hareket h where h.varyant_id = '$1'"; }
st() { echo "$(mik rv-siyah)/$(mik rv-diger)"; }
iz() { Q -c "select (select count(*) from public.stk_varyant) || ':' || (select count(*) from public.stk_hareket) || ':' || (select count(*) from public.stk_fis) || ':' || (select count(*) from public.car_hareket) || ':' || (select md5(string_agg(to_jsonb(a)::text, '' order by id)) from public.uretim_atamalari a)"; }
ATAMA() { Q -c "set session_replication_role = replica" -c "insert into public.uretim_atamalari (id, uretim_id, proses, beden_miktarlari, miktar, verildi_mi, tamamlandi_mi, ek) values ('$1', 'u-t', 'Dikim', '{\"40\":5,\"41\":5}'::jsonb, 10, true, false, '${2:-{\}}'::jsonb)" > /dev/null; }
SATIR() { local h=$( [ "$1" = tall ] && echo r-diger || echo r-astar ); local m=$(Q -c "select x ->> 'miktar' from public.urunler u, jsonb_array_elements(u.recete) x where u.id = 'r-mt' and x ->> 'id' = '$1'")
  echo "{\"id\":\"ra-h-$(date +%s%N)$RANDOM\",\"urunId\":\"$h\",\"renkId\":\"r-siyah\",\"renk\":\"Siyah\",\"olcuId\":null,\"olcu\":null,\"miktar\":$2,\"receteSatirId\":\"$1\",\"receteUrunId\":\"r-mt\",\"uretimId\":\"u-t\",\"receteMiktar\":$m,\"receteProses\":\"Dikim\"}"; }
MAMUL() { echo "{\"id\":\"ra-m-$(date +%s%N)$RANDOM\",\"urunId\":\"r-mt\",\"renkId\":\"r-siyah\",\"renk\":\"Siyah\",\"olcuId\":\"b-$1\",\"olcu\":\"$1\",\"miktar\":$2}"; }
# TESLIM <atama> <teslim json> <kalan json | -> <satırlar…>  — DUS: kalan işin düşülen listesi (JSON) ya da YOK (listesiz)
TESLIM() { local at=$1 sg=$2 kl=$3; shift 3; local n=$(date +%s%N)$RANDOM; local ad="UT-Dikim-$n"; local s=$(IFS=,; echo "$*")
  s=$(echo "$s" | sed "s/{\"id\":/{\"ek\":{\"uretimFisAdi\":\"$ad\"},\"id\":/g")
  local tm=$(Q -c "select coalesce(sum(v::numeric),0) from jsonb_each_text('$sg'::jsonb) t(k, v)")
  local sat="{\"id\":\"$at\",\"uretim_id\":\"u-t\",\"proses\":\"Dikim\",\"beden_miktarlari\":$sg,\"miktar\":$tm,\"verildi_mi\":true,\"tamamlandi_mi\":true,\"sonuc\":{\"saglam\":$sg,\"tamir\":[],\"hurda\":[]},\"ek\":{\"fisNo\":\"$ad\"}}"
  if [ "$kl" != "-" ]; then local km=$(Q -c "select coalesce(sum(v::numeric),0) from jsonb_each_text('$kl'::jsonb) t(k, v)")
    local kek="\"kismiKalanKaynak\":\"$at\",\"hammaddeDusuldu\":true"; [ "${DUS-[]}" != YOK ] && kek="$kek,\"dusulenHammaddeler\":${DUS-[]}"
    sat="$sat,{\"id\":\"$at-k\",\"uretim_id\":\"u-t\",\"proses\":\"Dikim\",\"beden_miktarlari\":$kl,\"miktar\":$km,\"verildi_mi\":true,\"tamamlandi_mi\":false,\"ek\":{$kek}}"; fi
  ist rpc/fis_kes "{\"p\":{\"istek\":\"ra-ist-$n\",\"fis\":{\"tur\":\"Üretim\",\"onek\":\"ÜRT\",\"kaynak\":\"Üretim\",\"aile\":\"stok\",\"defter\":\"Genel\",\"uretimId\":\"u-t\",\"kalemler\":[],\"ek\":{\"proses\":\"Dikim\",\"uretimFisAdi\":\"$ad\",\"receteTuketimi\":true}},\"stok\":{\"satirlar\":[$s]},\"alt\":{\"uretim_atamalari\":{\"satirlar\":[$sat],\"sil\":[]}}}}"; }
SONFIS() { Q -c "select id from public.stk_fis where uretim_id = 'u-t' and not iptal order by olusturma desc, id desc limit 1"; }
IPTAL() { local sat=$(Q -c "select jsonb_build_object('id', id, 'uretim_id', uretim_id, 'proses', proses, 'beden_miktarlari', beden_miktarlari, 'miktar', miktar, 'verildi_mi', true, 'tamamlandi_mi', false, 'ek', ek)::text from public.uretim_atamalari where id = '$2'")
  ist rpc/fis_iptal "{\"p\":{\"no\":\"$1\",\"sebep\":\"sınama\",\"alt\":{\"uretim_atamalari\":{\"satirlar\":[$sat],\"sil\":[]}}}}"; }
A='r-astar|Siyah|Standart'; D='r-diger|Siyah|Standart'
echo "r-api-teslim-sina · yerel Supabase (gerçek giriş, gerçek API) · Paket R: $(Q -f $G/78-r-durum-salt-okur.sql | grep '^8|' | cut -d'|' -f3) · $(Q -f $G/78-r-durum-salt-okur.sql | tail -1 | cut -d'|' -f2-)"
echo "  sha256 78-r-uygula.sql: $(sha256sum $G/78-r-uygula.sql | cut -d' ' -f1)"
k "T0 TESLİM DENETİMİ AÇIK: rct_teslim_denetle gerçek gövdeyle kurulu (rct_teslim_fis_denetle'yi çağırıyor), fis_kes onu çağırıyor, giriş belirteci alındı" \
  "$(Q -c "select (position('rct_teslim_fis_denetle' in prosrc) > 0)::text from pg_proc where proname = 'rct_teslim_denetle'")|$(Q -c "select (position('rct_teslim_denetle(p)' in prosrc) > 0)::text from pg_proc where proname = 'fis_kes'")|$([ ${#J} -gt 100 ] && echo belirteç)" "true|true|belirteç"
bas=$(st); fisler=()
durum_() { local ad=$1 ek=$2 tam=$3 ilk=$4 dus=$5 kal=$6
  echo "— $ad · iş verilirken: $ek"
  ATAMA "c-$ad-t" "$ek"; ATAMA "c-$ad-p" "$ek"
  local t0=$(st); local h=$(eval "TESLIM c-$ad-t '{\"40\":5,\"41\":5}' - $tam"); fisler+=("$(SONFIS):c-$ad-t")
  local tt=$(Q -c "select ($(mik rv-siyah) - (${t0%/*}))::float || '/' || ($(mik rv-diger) - (${t0#*/}))::float"); k "$ad TAM teslim (API): HTTP 200" "$h" "200"
  local p0=$(st); h=$(eval "DUS='$dus' TESLIM c-$ad-p '{\"41\":5}' '{\"40\":5}' $ilk"); fisler+=("$(SONFIS):c-$ad-p")
  k "$ad 1. kısmi teslim (41×5): HTTP 200; kalan işin düşülen listesi $dus" "$h|$(Q -c "select ek -> 'dusulenHammaddeler' from public.uretim_atamalari where id = 'c-$ad-p-k'")" "200|$dus"
  h=$(eval "TESLIM c-$ad-p-k '{\"40\":5}' - $kal"); fisler+=("$(SONFIS):c-$ad-p-k"); k "$ad 2. kısmi teslim (kalan 40×5): HTTP 200" "$h" "200"
  local pt=$(Q -c "select ($(mik rv-siyah) - (${p0%/*}))::float || '/' || ($(mik rv-diger) - (${p0#*/}))::float")
  k "$ad İKİ KISMİ TESLİMİN TOPLAMI (ASTAR/DİĞER) = TAM TESLİM ($tt)" "$pt" "$tt"; }
durum_ M0 '{}' '"$(SATIR t40 -10)" "$(SATIR t41 -15)" "$(SATIR tall -10)"' '"$(SATIR t41 -15)" "$(SATIR tall -5)"' '[]' '"$(SATIR t40 -10)" "$(SATIR tall -5)"'
durum_ M1 '{"verilenHammaddeler":{"r-astar|Siyah|Standart":{"verilen":30},"r-diger|Siyah|Standart":{"verilen":11}}}' '"$(SATIR t40 -30)" "$(SATIR tall -11)"' '"$(SATIR t40 -30)" "$(SATIR tall -11)"' "[\"$A\", \"$D\"]" '"$(MAMUL 40 5)"'
durum_ M2 '{"verilenHammaddeler":{"r-astar|Siyah|Standart":{"verilen":30}}}' '"$(SATIR t40 -30)" "$(SATIR tall -10)"' '"$(SATIR t40 -30)" "$(SATIR tall -5)"' "[\"$A\"]" '"$(SATIR tall -5)"'
k "tam teslim tüketimleri: M0 25/10 (reçete) · M1 30/11 (elle) · M2 30/10 (karma) — ölçüm yukarıda; toplam bu üç durumda" "$(Q -c "select (-1 * ($(mik rv-siyah) - (${bas%/*})))::float || '/' || (-1 * ($(mik rv-diger) - (${bas#*/})))::float")" "170/62"
echo "— retler (karma iş; HTTP 400 KR093, hiçbir şey yazılmaz)"
ATAMA c-R '{"verilenHammaddeler":{"r-astar|Siyah|Standart":{"verilen":30}}}'; iR=$(iz); mR=$(st)
h=$(TESLIM c-R '{"41":5}' '{"40":5}' "$(SATIR t41 -15)" "$(SATIR tall -5)"); k "R1 elle verilen ASTAR reçeteden (3 × 5) düşüldü" "$h|$(kod)" "400|KR093"
h=$(DUS='[]' TESLIM c-R '{"41":5}' '{"40":5}' "$(SATIR t40 -30)" "$(SATIR tall -5)"); k "R2 kalan işin listesi EKSİK" "$h|$(kod)" "400|KR093"
h=$(DUS="[\"$A\", \"$D\"]" TESLIM c-R '{"41":5}' '{"40":5}' "$(SATIR t40 -30)" "$(SATIR tall -5)"); k "R3 kalan işin listesi FAZLA" "$h|$(kod)" "400|KR093"
h=$(DUS=YOK TESLIM c-R '{"41":5}' '{"40":5}' "$(SATIR t40 -30)" "$(SATIR tall -5)"); k "R4 kalan iş listesiz (eski biçim)" "$h|$(kod)" "400|KR093"
k "R1–R4 retlerden sonra varyant · hareket · fiş · cari · atama AYNI; miktarlar AYNI" "$(iz)|$(st)" "$iR|$mR"
h=$(DUS="[\"$A\"]" TESLIM c-R '{"41":5}' '{"40":5}' "$(SATIR t40 -30)" "$(SATIR tall -5)"); fisler+=("$(SONFIS):c-R"); k "R5 doğru liste: HTTP 200" "$h" "200"
iR=$(iz); mR=$(st)
h=$(TESLIM c-R-k '{"40":5}' - "$(SATIR t40 -10)" "$(SATIR tall -5)"); k "R6 kalan teslimde listedeki ASTAR reçeteden yeniden" "$h|$(kod)" "400|KR093"
h=$(TESLIM c-R-k '{"40":5}' - "$(SATIR t40 -30)" "$(SATIR tall -5)"); k "R7 kalan teslimde elle verilen ASTAR ikinci kez" "$h|$(kod)" "400|KR093"
h=$(TESLIM c-R-k '{"40":5}' - "$(MAMUL 40 5)"); k "R8 kalan teslimde reçeteden düşülecek DİĞER eksik" "$h|$(kod)" "400|KR093"
k "R6–R8 retlerden sonra hiçbir şey değişmedi" "$(iz)|$(st)" "$iR|$mR"
h=$(TESLIM c-R-k '{"40":5}' - "$(SATIR tall -5)"); fisler+=("$(SONFIS):c-R-k"); k "R9 kalan teslimde yalnız DİĞER (1 × 5): HTTP 200" "$h" "200"
echo "— İPTAL ZİNCİRİ (rpc/fis_iptal, sondan başa; teslim geri alması gibi atama 'teslim alınmadı')"
ip=0; for ((j=${#fisler[@]}-1; j>=0; j--)); do f=${fisler[$j]%%:*}; a=${fisler[$j]#*:}; h=$(IPTAL "$f" "$a"); [ "$h" = 200 ] && ip=$((ip + 1)) || echo "    iptal $f ($a): HTTP $h $(head -c 300 /tmp/r-api-teslim.out)"; done
k "İ1 ${#fisler[@]} teslim fişinin hepsi API'den iptal edildi (HTTP 200)" "$ip" "${#fisler[@]}"
k "İ2 iptallerden sonra ASTAR / DİĞER başlangıçta" "$(st)" "$bas"
k "İ3 iptal edilen her teslimin işi açık (teslim alınmadı); fişler iptal işaretli" "$(Q -c "select count(*) filter (where tamamlandi_mi) from public.uretim_atamalari where id like 'c-%'")|$(Q -c "select count(*) filter (where not iptal) from public.stk_fis where uretim_id = 'u-t'")" "0|0"
h=$(IPTAL "${fisler[0]%%:*}" "${fisler[0]#*:}"); k "İ4 aynı fişin ikinci iptali (yanıt kaybı tekrarı): HTTP 200, miktarlar değişmedi" "$h|$(st)" "200|$bas"
for d in 78-r-geri-al.sql 73-y-geri-al.sql 71-s-geri-al.sql 62-o-geri-al.sql 59-v-geri-al.sql; do Q -f $G/$d > /dev/null 2>&1 || true; done
echo "SONUÇ: $gecen geçti · $kalan kaldı"
