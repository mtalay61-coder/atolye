#!/usr/bin/env bash
# PAKET R — TÜKETİM × TESLİMİN BEDEN DAĞILIMI (29 Kasım; son inceleme bulgusu). Yalnız yerel PostgreSQL (şablon: S + Y + R).
# Bulgu: sunucu reçete satırının mamul bedeninin EMİRDE bulunmasına bakıyordu; teslimde bulunmasına bakmıyordu. 40 + 41'li emirde yalnız
# 41 teslim edilirken 40'ın reçete satırıyla tüketim geçebiliyordu. Ayrıca açık teslim formu sırasında reçetenin mamul bedeni / "Tüm
# Bedenler" kapsamı değişirse istemcinin eski hesapla gönderdiği tüketim kabul ediliyordu.
# Kural (sürüm 8): reçeteye bağlı tüketim, BU TESLİMİN beden dağılımına (atamanın teslim sonucu: sağlam + tamir + hurda; ara proseste
# emrin dağılımı) birebir uymalı — satır bu teslimde olmayan bedenin satırı olamaz, miktar = birim × o bedenin teslim adedi ("Tüm
# Bedenler": toplam), teslimde tüketilmesi gereken satır eksik olamaz. Her retten sonra fiş, hareket, varyant, atama ve miktar AYNI.
set -uo pipefail
cd "$(dirname "$0")/../.."; G=stok-v2/guvenlik; DB=rt_sina; SABLON=${1:-b12_vosyr}; gecen=0; kalan=0
psql -X -q -d postgres -c "drop database if exists $DB" -c "create database $DB template $SABLON" 2>/dev/null
Q() { psql -X -q -At -v ON_ERROR_STOP=1 -d $DB "$@"; }
k() { if [ "$2" = "$3" ]; then gecen=$((gecen + 1)); echo "  ✓ $1"; else kalan=$((kalan + 1)); echo "  ✗ KALDI $1 — görülen [$2] · beklenen [$3]"; fi; }
JW="select set_config('request.jwt.claims', '{\"role\":\"authenticated\",\"email\":\"ali@atolye.local\"}', true), set_config('request.headers', '{\"x-atolye-surum\":\"1.744.69\"}', true)"
ali() { Q -c "begin" -c "$JW" -c "set local role authenticated" -c "$1" -c "commit" 2>&1 | grep '^ERROR' | sed 's/^ERROR: *//' | grep -o 'KR0[0-9]*\|P0002\|[^:]*$' | head -1; }
ali_tam() { Q -c "begin" -c "$JW" -c "set local role authenticated" -c "$1" -c "commit" 2>&1 | grep '^ERROR' | sed 's/^ERROR: *//' | head -1; }
mik() { Q -c "select coalesce(sum(h.miktar) filter (where not h.iptal), 0)::float from public.stk_hareket h where h.varyant_id = '$1'"; }
iz() { Q -c "select (select count(*) from public.stk_varyant) || ':' || (select count(*) from public.stk_hareket) || ':' || (select count(*) from public.stk_fis) || ':' || (select count(*) from public.uretim_atamalari) || ':' || (select count(*) filter (where tamamlandi_mi) from public.uretim_atamalari) || ':' || (select md5(string_agg(to_jsonb(a)::text, '' order by id)) from public.uretim_atamalari a)"; }
durum() { Q -f $G/78-r-durum-salt-okur.sql | tail -1 | cut -d'|' -f3; }
Q -q <<'SQL'
set session_replication_role = replica;
insert into public.urunler (id, ad, kategori, olcu_tipi, birim) values ('r-mt', 'MODEL-T', 'Mamul', 'Beden', 'çift') on conflict (id) do nothing;
insert into public.urunler (id, ad, kategori, olcu_tipi, birim) values ('r-astar', 'ASTAR', 'Hammadde', 'Beden', 'desi'), ('r-diger', 'DİĞER', 'Hammadde', 'Beden', 'adet') on conflict (id) do nothing;
insert into public.stk_varyant (id, urun_id, renk_id, olcu_id, aktif) values ('rv-siyah', 'r-astar', 'r-siyah', null, true), ('rv-diger', 'r-diger', 'r-siyah', null, true), ('rv-mt-s40', 'r-mt', 'r-siyah', 'b-40', true), ('rv-mt-s41', 'r-mt', 'r-siyah', 'b-41', true) on conflict (id) do nothing;
insert into public.uretim (id, siparis_no, urun_id, renk, beden_miktarlari, ek, proses_ilerleme) values
  ('u-t', 'UT-1', 'r-mt', 'Siyah', '[{"beden":"40","miktar":5},{"beden":"41","miktar":5}]', '{"renkId":"r-siyah","olcuIdleri":{"40":"b-40","41":"b-41"}}',
   '[{"proses":"Dikim","sira":1},{"proses":"Boya","sira":2,"araProsesId":"ap-boya","araProsesCariId":"c-boya"},{"proses":"Kesim","sira":3}]');
update public.urunler set recete = '[
 {"id":"t40","proses":"Dikim","hammaddeUrunId":"r-astar","hammaddeAd":"ASTAR","renk":"Siyah","renkId":"r-siyah","beden":"Standart","mamulRenk":"Siyah","mamulRenkId":"r-siyah","mamulBeden":"40","mamulOlcuId":"b-40","miktar":2},
 {"id":"t41","proses":"Dikim","hammaddeUrunId":"r-astar","hammaddeAd":"ASTAR","renk":"Siyah","renkId":"r-siyah","beden":"Standart","mamulRenk":"Siyah","mamulRenkId":"r-siyah","mamulBeden":"41","mamulOlcuId":"b-41","miktar":3},
 {"id":"tall","proses":"Dikim","hammaddeUrunId":"r-diger","hammaddeAd":"DİĞER","renk":"Siyah","renkId":"r-siyah","beden":"Standart","mamulRenk":"Siyah","mamulRenkId":"r-siyah","mamulBeden":"Tüm Bedenler","miktar":1},
 {"id":"tboya","proses":"Boya","hammaddeUrunId":"r-diger","hammaddeAd":"DİĞER","renk":"Siyah","renkId":"r-siyah","beden":"Standart","mamulRenk":"Siyah","mamulRenkId":"r-siyah","mamulBeden":"Tüm Bedenler","miktar":1},
 {"id":"tkesim","proses":"Kesim","hammaddeUrunId":"r-diger","hammaddeAd":"DİĞER","renk":"Siyah","renkId":"r-siyah","beden":"Standart","mamulRenk":"Siyah","mamulRenkId":"r-siyah","mamulBeden":"Tüm Bedenler","miktar":1}]'::jsonb where id = 'r-mt';
SQL
# Her teslim için SUNUCUDA yeni bir verilmiş iş (atama): ATAMA <id> <proses> <verilen beden json> [ek json] [tamir_mi] [tamir_hammaddeler json]
ATAMA() { Q -c "set session_replication_role = replica" -c "insert into public.uretim_atamalari (id, uretim_id, proses, beden_miktarlari, miktar, verildi_mi, tamamlandi_mi, tamir_mi, tamir_hammaddeler, ek)
  values ('$1', 'u-t', '$2', '$3'::jsonb, (select sum(v::numeric) from jsonb_each_text('$3'::jsonb) t(k, v)), true, false, ${5:-false}, '${6:-[]}'::jsonb, '${4:-{\}}'::jsonb)" > /dev/null; }
# TESLIM <atama> <proses> <teslim sonucu saglam json> <kalan beden json | -> <satırlar…>  (satır: SATIR <reçete satırı> <miktar>)
SATIR() { local h=$( [ "$1" = t40 ] || [ "$1" = t41 ] && echo r-astar || echo r-diger ); local m=$(Q -c "select x ->> 'miktar' from public.urunler u, jsonb_array_elements(u.recete) x where u.id = 'r-mt' and x ->> 'id' = '$1'"); local p=$(Q -c "select x ->> 'proses' from public.urunler u, jsonb_array_elements(u.recete) x where u.id = 'r-mt' and x ->> 'id' = '$1'")
  echo "{\"id\":\"rt-h-$(date +%s%N)$RANDOM\",\"urunId\":\"$h\",\"renkId\":\"r-siyah\",\"renk\":\"Siyah\",\"olcuId\":null,\"olcu\":null,\"miktar\":$2,\"receteSatirId\":\"$1\",\"receteUrunId\":\"r-mt\",\"uretimId\":\"u-t\",\"receteMiktar\":${3:-$m},\"receteProses\":\"$p\"}"; }
TESLIM() { local at=$1 pr=$2 sg=$3 kl=$4; shift 4; local n=$(date +%s%N)$RANDOM; local s=$(IFS=,; echo "$*")
  local alt=""; if [ "$at" != "-" ]; then
    local bm=$(Q -c "select '$sg'::jsonb::text"); local tm=$(Q -c "select coalesce(sum(v::numeric),0) from jsonb_each_text('$sg'::jsonb) t(k, v)")
    local satirlar="{\"id\":\"$at\",\"uretim_id\":\"u-t\",\"proses\":\"$pr\",\"beden_miktarlari\":$bm,\"miktar\":$tm,\"verildi_mi\":true,\"tamamlandi_mi\":true,\"sonuc\":{\"saglam\":$bm,\"tamir\":[],\"hurda\":[]},\"ek\":{\"fisNo\":\"UT-$pr-$n\"}}"
    if [ "$kl" != "-" ]; then local km=$(Q -c "select coalesce(sum(v::numeric),0) from jsonb_each_text('$kl'::jsonb) t(k, v)"); satirlar="$satirlar,{\"id\":\"$at-k\",\"uretim_id\":\"u-t\",\"proses\":\"$pr\",\"beden_miktarlari\":$kl,\"miktar\":$km,\"verildi_mi\":true,\"tamamlandi_mi\":false,\"ek\":{\"kismiKalanKaynak\":\"$at\",\"hammaddeDusuldu\":true}}"; fi
    alt=",\"alt\":{\"uretim_atamalari\":{\"satirlar\":[$satirlar],\"sil\":[]}}"; fi
  ${TAM:-ali} "select public.fis_kes('{\"istek\":\"rt-ist-$n\",\"fis\":{\"tur\":\"Üretim\",\"onek\":\"ÜRT\",\"kaynak\":\"Üretim\",\"aile\":\"$( [ -n "$s" ] && echo stok || echo para)\",\"defter\":\"Genel\",\"uretimId\":\"u-t\",\"kalemler\":[],\"ek\":{\"proses\":\"$pr\",\"uretimFisAdi\":\"UT-$pr-$n\"${ISARET-,\"receteTuketimi\":true}}},\"stok\":{\"satirlar\":[$s]}$alt}'::jsonb)"; }
tamam() { Q -c "select tamamlandi_mi from public.uretim_atamalari where id = '$1'"; }
echo "r-teslim-beden-sina · şablon $SABLON · Paket R: $(durum) · $(Q -f $G/78-r-durum-salt-okur.sql | grep '^8|' | cut -d'|' -f3)"
echo "— 1 · 40 ve 41'li emirde YALNIZ 41 teslim edilir (iş: 40×5 + 41×5; teslim 41×5, kalan 40×5)"
ATAMA at1 Dikim '{"40":5,"41":5}'; i0=$(iz); m0="$(mik rv-siyah)/$(mik rv-diger)"
r=$(TESLIM at1 Dikim '{"41":5}' '{"40":5}' "$(SATIR t40 -10)" "$(SATIR tall -5)"); k "B1 BULGU: 41 teslim edilirken 40'ın reçete satırıyla (t40, 2 × 5 = 10) tüketim: REDDEDİLMELİ" "$r" "KR093"
k "B1 retten sonra fiş, hareket, varyant, atama ve miktarlar AYNI; iş teslim alınmadı" "$(iz)|$(mik rv-siyah)/$(mik rv-diger)|$(tamam at1)" "$i0|$m0|f"
r=$(TESLIM at1 Dikim '{"41":5}' '{"40":5}' "$(SATIR t41 -25)" "$(SATIR tall -5)"); k "B2 41 satırı ama miktar 40 + 41 kadar (3 × 10 = 25… yanlış adet): reddedilir" "$r" "KR093"
r=$(TESLIM at1 Dikim '{"41":5}' '{"40":5}' "$(SATIR t41 -15)" "$(SATIR tall -10)"); k "B3 'Tüm Bedenler' satırı emrin TAMAMI kadar (1 × 10) tüketildi, teslim 5: reddedilir" "$r" "KR093"
r=$(TESLIM at1 Dikim '{"41":5}' '{"40":5}' "$(SATIR tall -5)"); k "B4 teslimde tüketilmesi gereken 41 satırı (t41) EKSİK: reddedilir" "$r" "KR093"
r=$(TESLIM at1 Dikim '{"41":5}' '{"40":5}' "$(SATIR t41 -15)" "$(SATIR t41 -15)" "$(SATIR tall -5)"); k "B5 aynı reçete satırı iki kez: reddedilir" "$r" "KR093"
k "B2–B5 retlerden sonra hiçbir şey değişmedi" "$(iz)|$(mik rv-siyah)/$(mik rv-diger)|$(tamam at1)" "$i0|$m0|f"
r=$(TESLIM at1 Dikim '{"41":5}' '{"40":5}' "$(SATIR t41 -15)" "$(SATIR tall -5)"); k "B6 MEŞRU: yalnız 41 satırı (3 × 5) + 'Tüm Bedenler' (1 × 5): kabul; iş teslim alındı, kalan 40×5 açıldı" "${r:-tamam}|$(mik rv-siyah)/$(mik rv-diger)|$(tamam at1)|$(tamam at1-k)" "tamam|-15/-5|t|f"
echo "— 2 · kalan iş (40×5): hammaddesi ilk teslimde düşülmüş sayılır (istemci kuralı) — bağlı tüketim yapılmaz"
i1=$(iz); m1="$(mik rv-siyah)/$(mik rv-diger)"
r=$(TESLIM at1-k Dikim '{"40":5}' - "$(SATIR t40 -10)" "$(SATIR tall -5)"); k "K1 kalan işin tesliminde (hammaddeDusuldu) yeniden tüketim: reddedilir" "$r" "KR093"
k "K1 retten sonra hiçbir şey değişmedi" "$(iz)|$(mik rv-siyah)/$(mik rv-diger)" "$i1|$m1"
mamul='{"id":"rt-mamul-1","urunId":"r-mt","renkId":"r-siyah","renk":"Siyah","olcuId":"b-40","olcu":"40","miktar":5}'
r=$(TESLIM at1-k Dikim '{"40":5}' - "$mamul"); k "K2 kalan iş hammadde tüketimsiz teslim (yalnız mamul girişi 40 × 5): kabul" "${r:-tamam}|$(tamam at1-k)|$(mik rv-mt-s40)" "tamam|t|5"
echo "— 3 · teslim dağılımı verilen işi aşamaz (iş 40×5 + 41×5; teslim 41×6 + 40×4 — toplam aynı)"
ATAMA at3 Dikim '{"40":5,"41":5}'; i3=$(iz)
r=$(TESLIM at3 Dikim '{"40":4,"41":6}' - "$(SATIR t40 -8)" "$(SATIR t41 -18)" "$(SATIR tall -10)"); k "D1 41'den verilenden fazla teslim (6 > 5): reddedilir (B4 denetimi, KR031)" "$(echo "$r" | grep -c "verilen 5")" "1"
k "D1 hiçbir şey değişmedi" "$(iz)" "$i3"
r=$(TESLIM at3 Dikim '{"40":5,"41":5}' - "$(SATIR t40 -10)" "$(SATIR t41 -15)" "$(SATIR tall -10)"); k "D2 MEŞRU tam teslim (40×5 + 41×5): kabul" "${r:-tamam}|$(tamam at3)" "tamam|t"
echo "— 4 · AÇIK TESLİM FORMU sırasında reçete değişir (başka cihaz; satır kimliği aynı kalır). İstemci formu açtığı andaki reçeteyle hesaplar"
degis() { Q -c "set session_replication_role = replica" -c "update public.urunler set recete = (select jsonb_agg(case when x ->> 'id' = '$1' then x || '$2'::jsonb else x end order by o) from jsonb_array_elements(recete) with ordinality t(x, o)) where id = 'r-mt'" > /dev/null; }
ATAMA at4 Dikim '{"40":5,"41":5}'
degis t40 '{"mamulBeden":"41","mamulOlcuId":"b-41"}'; i4=$(iz); m4="$(mik rv-siyah)/$(mik rv-diger)"
r=$(TESLIM at4 Dikim '{"41":5}' '{"40":5}' "$(SATIR t41 -15)" "$(SATIR tall -5)"); k "F1 form açıkken t40'ın bedeni 40 → 41 yapıldı; istemci (eski reçete) t40'ı atladı: t40 artık bu teslimde tüketilmeli → reddedilir" "$r" "KR093"
degis t40 '{"mamulBeden":"40","mamulOlcuId":"b-40"}'; degis t41 '{"mamulBeden":"40","mamulOlcuId":"b-40"}'
r=$(TESLIM at4 Dikim '{"41":5}' '{"40":5}' "$(SATIR t41 -15)" "$(SATIR tall -5)"); k "F2 form açıkken t41'in bedeni 41 → 40 yapıldı; istemci t41'i 41 sanıp gönderdi: satır artık bu teslimde olmayan bedenin → reddedilir" "$r" "KR093"
degis t41 '{"mamulBeden":"41","mamulOlcuId":"b-41"}'; degis tall '{"mamulBeden":"41","mamulOlcuId":"b-41"}'
r=$(TESLIM at4 Dikim '{"40":5,"41":5}' - "$(SATIR t40 -10)" "$(SATIR t41 -15)" "$(SATIR tall -10)"); k "F3 form açıkken 'Tüm Bedenler' → 41 yapıldı (tam teslim); istemci 1 × 10 gönderdi, güncel reçeteye göre 1 × 5: reddedilir" "$r" "KR093"
degis tall '{"mamulBeden":"Tüm Bedenler","mamulOlcuId":null}'; degis t41 '{"mamulBeden":"Tüm Bedenler","mamulOlcuId":null}'
r=$(TESLIM at4 Dikim '{"40":5,"41":5}' - "$(SATIR t40 -10)" "$(SATIR t41 -15)" "$(SATIR tall -10)"); k "F4 form açıkken t41 '41' → 'Tüm Bedenler' yapıldı (tam teslim); istemci 3 × 5 gönderdi, güncel reçeteye göre 3 × 10: reddedilir" "$r" "KR093"
k "F1–F4 retlerden sonra fiş, hareket, varyant, atama ve miktarlar AYNI" "$(iz)|$(mik rv-siyah)/$(mik rv-diger)|$(tamam at4)" "$i4|$m4|f"
r=$(TESLIM at4 Dikim '{"40":5,"41":5}' - "$(SATIR t40 -10)" "$(SATIR t41 -30)" "$(SATIR tall -10)"); k "F5 sayfa yenilenip güncel reçeteyle (t41 'Tüm Bedenler' 3 × 10) gönderildi: kabul" "${r:-tamam}|$(tamam at4)" "tamam|t"
degis t41 '{"mamulBeden":"41","mamulOlcuId":"b-41"}'
echo "— 4b · reçete satırları YALNIZ ADLI (mamul renk / beden kimliği yazılmamış eski satırlar): beden adı mamulün kendi varyantlarından çözülür"
for s in t40 t41 tall; do degis $s '{"mamulRenkId":null,"mamulOlcuId":null}'; done
ATAMA at4b Dikim '{"40":5,"41":5}'; i4b=$(iz)
r=$(TESLIM at4b Dikim '{"41":5}' '{"40":5}' "$(SATIR t40 -10)" "$(SATIR tall -5)"); k "N1 adlı satırlarla da: 41 teslim edilirken 40'ın satırı reddedilir" "$r" "KR093"
k "N1 hiçbir şey değişmedi" "$(iz)" "$i4b"
r=$(TESLIM at4b Dikim '{"41":5}' '{"40":5}' "$(SATIR t41 -15)" "$(SATIR tall -5)"); k "N2 adlı satırlarla meşru 41 teslimi: kabul" "${r:-tamam}|$(tamam at4b)" "tamam|t"
degis t40 '{"mamulRenkId":"r-siyah","mamulOlcuId":"b-40"}'; degis t41 '{"mamulRenkId":"r-siyah","mamulOlcuId":"b-41"}'; degis tall '{"mamulRenkId":"r-siyah"}'
echo "— 5 · elle verilen miktar (iş verirken), tamir, ara proses"
ATAMA at5 Dikim '{"41":5}' '{"verilenHammaddeler":{"r-astar|Siyah|Standart":{"verilen":12}}}'; i5=$(iz)
r=$(TESLIM at5 Dikim '{"41":5}' - "$(SATIR t41 -15)" "$(SATIR tall -5)"); k "V1 iş verilirken ASTAR elle 12 verildi; tüketim reçeteden (15): reddedilir" "$r" "KR093"
k "V1 hiçbir şey değişmedi" "$(iz)" "$i5"
r=$(TESLIM at5 Dikim '{"41":5}' - "$(SATIR t41 -12)" "$(SATIR tall -5)"); k "V2 elle verilen 12 tüketildi: kabul" "${r:-tamam}" "tamam"
ATAMA at6 Dikim '{"41":5}' '{}' true '["r-diger"]'; i6=$(iz)
r=$(TESLIM at6 Dikim '{"41":5}' - "$(SATIR t41 -15)" "$(SATIR tall -5)"); k "T1 tamir işinde SEÇİLMEMİŞ hammadde (ASTAR) tüketildi: reddedilir" "$r" "KR093"
k "T1 hiçbir şey değişmedi" "$(iz)" "$i6"
r=$(TESLIM at6 Dikim '{"41":5}' - "$(SATIR tall -5)"); k "T2 tamirde yalnız seçilen hammadde: kabul" "${r:-tamam}" "tamam"
i7=$(iz)
r=$(TESLIM - Boya - - "$(SATIR tboya -5)"); k "A1 ara proses (Boya) tamamlanırken emrin YARISI kadar tüketim (emir 10 çift): reddedilir" "$r" "KR093"
r=$(TESLIM - Kesim - - "$(SATIR tkesim -10)"); k "A2 ara proses OLMAYAN adımda, teslim edilen iş olmadan tüketim: reddedilir" "$r" "KR092"
k "A1–A2 hiçbir şey değişmedi" "$(iz)" "$i7"
r=$(TESLIM - Boya - - "$(SATIR tboya -10)"); k "A3 ara proses emrin tamamı kadar (1 × 10): kabul" "${r:-tamam}" "tamam"
echo "— 6 · eski istemci ve doğrudan yazma"
ATAMA at8 Dikim '{"41":5}'; i8=$(iz)
eski='{"id":"rt-eski-1","urunId":"r-astar","renkId":null,"renk":"Siyah","olcuId":null,"olcu":null,"miktar":-1}'
r=$(ISARET="" TESLIM at8 Dikim '{"41":5}' - "$eski"); k "E1 ESKİ İSTEMCİ (reçete bağı ve işaret yok) teslim + adla tüketim: bugünkü gibi kabul" "${r:-tamam}|$(tamam at8)" "tamam|t"
Q -c "set session_replication_role = replica" -c "insert into public.stk_fis (id, tur, kaynak, uretim_id) values ('RT-DOGRUDAN', 'Üretim', 'Üretim', 'u-t')" > /dev/null
i9=$(iz); bagli=$(SATIR t41 -15 | sed 's/^{/{"fisId":"RT-DOGRUDAN",/')
r=$(ali "select public.stk_yaz('{\"satirlar\":[$bagli]}'::jsonb)"); k "E2 reçeteye bağlı tüketim teslim işlemi DIŞINDAN (doğrudan stk_yaz, fiş var): KR091" "$r" "KR091"
k "E2 hiçbir şey değişmedi" "$(iz)" "$i9"
echo "  (E2 sunucu yanıtı: $(ali_tam "select public.stk_yaz('{\"satirlar\":[$bagli]}'::jsonb)" | cut -c1-200))"
echo "SONUÇ: $gecen geçti · $kalan kaldı"
