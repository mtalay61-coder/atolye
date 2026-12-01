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
  # Her satır teslimin adını taşır (istemci gibi): teslim geri alınırken (fis_iptal + B4) fiş bu adla işe bağlanır.
  s=$(echo "$s" | sed "s/{\"id\":/{\"ek\":{\"uretimFisAdi\":\"UT-$pr-$n\"},\"id\":/g")
  local alt=""; if [ "$at" != "-" ]; then
    local bm=$(Q -c "select '$sg'::jsonb::text"); local tm=$(Q -c "select coalesce(sum(v::numeric),0) from jsonb_each_text('$sg'::jsonb) t(k, v)")
    local satirlar="{\"id\":\"$at\",\"uretim_id\":\"u-t\",\"proses\":\"$pr\",\"beden_miktarlari\":$bm,\"miktar\":$tm,\"verildi_mi\":true,\"tamamlandi_mi\":true,\"sonuc\":{\"saglam\":$bm,\"tamir\":[],\"hurda\":[]},\"ek\":{\"fisNo\":\"UT-$pr-$n\"}}"
    if [ "$kl" != "-" ]; then local km=$(Q -c "select coalesce(sum(v::numeric),0) from jsonb_each_text('$kl'::jsonb) t(k, v)"); local kek="\"kismiKalanKaynak\":\"$at\",\"hammaddeDusuldu\":true"; [ "${DUS-[]}" != "YOK" ] && kek="$kek,\"dusulenHammaddeler\":${DUS-[]}"
      satirlar="$satirlar,{\"id\":\"$at-k\",\"uretim_id\":\"u-t\",\"proses\":\"$pr\",\"beden_miktarlari\":$kl,\"miktar\":$km,\"verildi_mi\":true,\"tamamlandi_mi\":false,\"ek\":{$kek}}"; fi
    alt=",\"alt\":{\"uretim_atamalari\":{\"satirlar\":[$satirlar],\"sil\":[]}}"; fi
  ${TAM:-ali} "select public.fis_kes('{\"istek\":\"rt-ist-$n\",\"fis\":{\"tur\":\"Üretim\",\"onek\":\"ÜRT\",\"kaynak\":\"Üretim\",\"aile\":\"$( [ -n "$s" ] && echo stok || echo para)\",\"defter\":\"Genel\",\"uretimId\":\"u-t\",\"kalemler\":[],\"ek\":{\"proses\":\"$pr\",\"uretimFisAdi\":\"UT-$pr-$n\"${ISARET-,\"receteTuketimi\":true}}},\"stok\":{\"satirlar\":[$s]}$alt}'::jsonb)"; }
# Mamul girişi (son proses değil ama fişin stok ailesinde kalması için; tüketimsiz teslimlerde): MAMUL <beden> <adet>
MAMUL() { echo "{\"id\":\"rt-mamul-$(date +%s%N)$RANDOM\",\"urunId\":\"r-mt\",\"renkId\":\"r-siyah\",\"renk\":\"Siyah\",\"olcuId\":\"b-$1\",\"olcu\":\"$1\",\"miktar\":$2}"; }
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
echo "— 2 · kalan iş (40×5), elle verilen YOK (sürüm 9): reçeteden hesaplanan hammadde kalan teslimde KENDİ ADEDİ kadar düşülür"
echo "    (sürüm 8 beklentisi yanlıştı: kalan iş tek genel bayrakla 'hammaddesi düşüldü' sayılıyor, 40×5'in malzemesi hiç düşmüyordu)"
i1=$(iz); m1="$(mik rv-siyah)/$(mik rv-diger)"
mamul='{"id":"rt-mamul-1","urunId":"r-mt","renkId":"r-siyah","renk":"Siyah","olcuId":"b-40","olcu":"40","miktar":5}'
r=$(TESLIM at1-k Dikim '{"40":5}' - "$mamul"); k "K2 kalan iş hammadde TÜKETİMSİZ teslim (yalnız mamul girişi): reddedilir — 40'ın satırı (t40 2 × 5) ve Tüm Bedenler (1 × 5) eksik" "$r" "KR093"
k "K2 retten sonra hiçbir şey değişmedi" "$(iz)|$(mik rv-siyah)/$(mik rv-diger)|$(mik rv-mt-s40)" "$i1|$m1|0"
r=$(TESLIM at1-k Dikim '{"40":5}' - "$(SATIR t40 -10)" "$(SATIR tall -5)" "$mamul"); k "K1 kalan teslimde 40'ın satırı (2 × 5) + Tüm Bedenler (1 × 5): kabul" "${r:-tamam}|$(tamam at1-k)|$(mik rv-mt-s40)" "tamam|t|5"
k "K3 iki kısmi teslimin toplamı (ASTAR / DİĞER) = tam teslim (40×5 + 41×5: 2×5 + 3×5 = 25 / 1×10 = 10)" "$(mik rv-siyah)/$(mik rv-diger)" "-25/-10"
echo "— 3 · teslim dağılımı verilen işi aşamaz (iş 40×5 + 41×5; teslim 41×6 + 40×4 — toplam aynı)"
ATAMA at3 Dikim '{"40":5,"41":5}'; i3=$(iz)
r=$(TESLIM at3 Dikim '{"40":4,"41":6}' - "$(SATIR t40 -8)" "$(SATIR t41 -18)" "$(SATIR tall -10)"); k "D1 41'den verilenden fazla teslim (6 > 5): reddedilir (B4 denetimi, KR031)" "$(echo "$r" | grep -c "verilen 5")" "1"
k "D1 hiçbir şey değişmedi" "$(iz)" "$i3"
r=$(TESLIM at3 Dikim '{"40":5,"41":5}' - "$(SATIR t40 -10)" "$(SATIR t41 -15)" "$(SATIR tall -10)"); k "D2 MEŞRU tam teslim (40×5 + 41×5): kabul" "${r:-tamam}|$(tamam at3)" "tamam|t"
# Sürüm 14 (KR096, beden kapsamı): F2 / F3'te reçete değişikliği teslim edilen bir bedeni KAPSAMSIZ bırakır (F2: ASTAR'ın 41 satırı 40'a
# çevrildi → 41'in ASTAR'ı yok; F3: DİĞER'in "Tüm Bedenler" satırı 41'e çevrildi → 40'ın DİĞER'i yok). Kapsam denetimi miktar
# karşılaştırmasından (KR093) ÖNCE çalışır → teslim yine reddedilir, kod KR096. Sürüm 13 ve öncesinde KR093.
F_RET=$([ "$(Q -c "select public.rct_surum()")" -ge 14 ] && echo KR096 || echo KR093)
echo "— 4 · AÇIK TESLİM FORMU sırasında reçete değişir (başka cihaz; satır kimliği aynı kalır). İstemci formu açtığı andaki reçeteyle hesaplar"
degis() { Q -c "set session_replication_role = replica" -c "update public.urunler set recete = (select jsonb_agg(case when x ->> 'id' = '$1' then x || '$2'::jsonb else x end order by o) from jsonb_array_elements(recete) with ordinality t(x, o)) where id = 'r-mt'" > /dev/null; }
ATAMA at4 Dikim '{"40":5,"41":5}'
degis t40 '{"mamulBeden":"41","mamulOlcuId":"b-41"}'; i4=$(iz); m4="$(mik rv-siyah)/$(mik rv-diger)"
r=$(TESLIM at4 Dikim '{"41":5}' '{"40":5}' "$(SATIR t41 -15)" "$(SATIR tall -5)"); k "F1 form açıkken t40'ın bedeni 40 → 41 yapıldı; istemci (eski reçete) t40'ı atladı: t40 artık bu teslimde tüketilmeli → reddedilir" "$r" "KR093"
degis t40 '{"mamulBeden":"40","mamulOlcuId":"b-40"}'; degis t41 '{"mamulBeden":"40","mamulOlcuId":"b-40"}'
r=$(TESLIM at4 Dikim '{"41":5}' '{"40":5}' "$(SATIR t41 -15)" "$(SATIR tall -5)"); k "F2 form açıkken t41'in bedeni 41 → 40 yapıldı; istemci t41'i 41 sanıp gönderdi: satır artık bu teslimde olmayan bedenin → reddedilir" "$r" "$F_RET"
degis t41 '{"mamulBeden":"41","mamulOlcuId":"b-41"}'; degis tall '{"mamulBeden":"41","mamulOlcuId":"b-41"}'
r=$(TESLIM at4 Dikim '{"40":5,"41":5}' - "$(SATIR t40 -10)" "$(SATIR t41 -15)" "$(SATIR tall -10)"); k "F3 form açıkken 'Tüm Bedenler' → 41 yapıldı (tam teslim); istemci 1 × 10 gönderdi, güncel reçeteye göre 1 × 5: reddedilir" "$r" "$F_RET"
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
r=$(ISARET="" TESLIM at8 Dikim '{"41":5}' - "$eski"); k "E1 ESKİ İSTEMCİ (reçete bağı ve işaret yok) teslim + adla tüketim: sürüm 15: KR097, öncesi: bugünkü gibi kabul" "${r:-tamam}|$(tamam at8)" "$([ "$(Q -c "select public.rct_surum()")" -ge 15 ] && echo "KR097|f" || echo "tamam|t")"
Q -c "set session_replication_role = replica" -c "insert into public.stk_fis (id, tur, kaynak, uretim_id) values ('RT-DOGRUDAN', 'Üretim', 'Üretim', 'u-t')" > /dev/null
i9=$(iz); bagli=$(SATIR t41 -15 | sed 's/^{/{"fisId":"RT-DOGRUDAN",/')
r=$(ali "select public.stk_yaz('{\"satirlar\":[$bagli]}'::jsonb)"); k "E2 reçeteye bağlı tüketim teslim işlemi DIŞINDAN (doğrudan stk_yaz, fiş var): KR091" "$r" "KR091"
k "E2 hiçbir şey değişmedi" "$(iz)" "$i9"
echo "  (E2 sunucu yanıtı: $(ali_tam "select public.stk_yaz('{\"satirlar\":[$bagli]}'::jsonb)" | cut -c1-200))"
echo "— 7 · İKİ KISMİ TESLİM = TAM TESLİM (sürüm 9) — elle miktar yok / tamamında elle / karma; ardından bütün iptaller → başlangıç"
SONFIS() { Q -c "select id from public.stk_fis where uretim_id = 'u-t' and not iptal order by olusturma desc, id desc limit 1"; }
# IPTAL <fiş> <atama>: istemcinin teslim geri alması gibi — fiş iptali + atama "teslim alınmadı" (kalan iş silinmez, açık kalır)
IPTAL() { local sat=$(Q -c "select jsonb_build_object('id', id, 'uretim_id', uretim_id, 'proses', proses, 'beden_miktarlari', beden_miktarlari, 'miktar', miktar, 'verildi_mi', true, 'tamamlandi_mi', false, 'ek', ek)::text from public.uretim_atamalari where id = '$2'")
  ali "select public.fis_iptal('{\"no\":\"$1\",\"alt\":{\"uretim_atamalari\":{\"satirlar\":[$sat],\"sil\":[]}}}'::jsonb)"; }
A='r-astar|Siyah|Standart'; D='r-diger|Siyah|Standart'
i_bas=$(mik rv-siyah)/$(mik rv-diger); fisler=()
durum_() { local ad=$1 ek=$2 tam=$3 ilk=$4 dus=$5 kal=$6; local t0 p0 tt pt
  echo "  · $ad — iş verilirken: $ek"
  ATAMA "c-$ad-t" Dikim '{"40":5,"41":5}' "$ek"; ATAMA "c-$ad-p" Dikim '{"40":5,"41":5}' "$ek"
  t0="$(mik rv-siyah)/$(mik rv-diger)"
  r=$(eval "TESLIM c-$ad-t Dikim '{\"40\":5,\"41\":5}' - $tam"); fisler+=("$(SONFIS):c-$ad-t")
  tt=$(Q -c "select ($(mik rv-siyah) - (${t0%/*}))::float || '/' || ($(mik rv-diger) - (${t0#*/}))::float"); k "$ad TAM teslim (40×5 + 41×5): kabul" "${r:-tamam}" "tamam"
  p0="$(mik rv-siyah)/$(mik rv-diger)"
  r=$(eval "DUS='$dus' TESLIM c-$ad-p Dikim '{\"41\":5}' '{\"40\":5}' $ilk"); fisler+=("$(SONFIS):c-$ad-p"); k "$ad 1. kısmi teslim (41×5): kabul; kalan işin düşülen listesi $dus" "${r:-tamam}|$(Q -c "select ek -> 'dusulenHammaddeler' from public.uretim_atamalari where id = 'c-$ad-p-k'")" "tamam|$dus"
  r=$(eval "TESLIM c-$ad-p-k Dikim '{\"40\":5}' - $kal"); fisler+=("$(SONFIS):c-$ad-p-k"); k "$ad 2. kısmi teslim (kalan 40×5): kabul" "${r:-tamam}" "tamam"
  pt=$(Q -c "select ($(mik rv-siyah) - (${p0%/*}))::float || '/' || ($(mik rv-diger) - (${p0#*/}))::float")
  k "$ad İKİ KISMİ TESLİMİN TOPLAMI (ASTAR/DİĞER) = TAM TESLİM" "$pt" "$tt"; echo "    tam: $tt · kısmi toplam: $pt"; }
durum_ "M0" '{}' '"$(SATIR t40 -10)" "$(SATIR t41 -15)" "$(SATIR tall -10)"' '"$(SATIR t41 -15)" "$(SATIR tall -5)"' '[]' '"$(SATIR t40 -10)" "$(SATIR tall -5)"'
durum_ "M1" '{"verilenHammaddeler":{"r-astar|Siyah|Standart":{"verilen":30},"r-diger|Siyah|Standart":{"verilen":11}}}' '"$(SATIR t40 -30)" "$(SATIR tall -11)"' '"$(SATIR t40 -30)" "$(SATIR tall -11)"' "[\"$A\", \"$D\"]" '"$(MAMUL 40 5)"'
durum_ "M2" '{"verilenHammaddeler":{"r-astar|Siyah|Standart":{"verilen":30}}}' '"$(SATIR t40 -30)" "$(SATIR tall -10)"' '"$(SATIR t40 -30)" "$(SATIR tall -5)"' "[\"$A\"]" '"$(SATIR tall -5)"'
echo "  · ret durumları (karma iş; her retten sonra hiçbir şey değişmez)"
ATAMA c-R Dikim '{"40":5,"41":5}' '{"verilenHammaddeler":{"r-astar|Siyah|Standart":{"verilen":30}}}'; iR=$(iz); mR="$(mik rv-siyah)/$(mik rv-diger)"
r=$(TESLIM c-R Dikim '{"41":5}' '{"40":5}' "$(SATIR t41 -15)" "$(SATIR tall -5)"); k "R1 karma, 1. kısmi teslimde elle verilen ASTAR reçeteden (3 × 5) düşüldü: reddedilir" "$r" "KR093"
r=$(DUS='[]' TESLIM c-R Dikim '{"41":5}' '{"40":5}' "$(SATIR t40 -30)" "$(SATIR tall -5)"); k "R2 kalan iş düşülen listesini EKSİK taşıyor ([] — ASTAR ikinci kez düşerdi): reddedilir" "$r" "KR093"
r=$(DUS="[\"$A\", \"$D\"]" TESLIM c-R Dikim '{"41":5}' '{"40":5}' "$(SATIR t40 -30)" "$(SATIR tall -5)"); k "R3 kalan iş listeyi FAZLA taşıyor (reçeteden düşülen DİĞER de listede — kalanı hiç düşmezdi): reddedilir" "$r" "KR093"
r=$(DUS=YOK TESLIM c-R Dikim '{"41":5}' '{"40":5}' "$(SATIR t40 -30)" "$(SATIR tall -5)"); k "R4 kalan iş ESKİ biçimde (yalnız genel bayrak, liste yok): reddedilir" "$r" "KR093"
k "R1–R4 hiçbir şey değişmedi" "$(iz)|$(mik rv-siyah)/$(mik rv-diger)" "$iR|$mR"
r=$(DUS="[\"$A\"]" TESLIM c-R Dikim '{"41":5}' '{"40":5}' "$(SATIR t40 -30)" "$(SATIR tall -5)"); fisler+=("$(SONFIS):c-R"); k "R5 doğru liste: kabul" "${r:-tamam}" "tamam"
iR=$(iz); mR="$(mik rv-siyah)/$(mik rv-diger)"
r=$(TESLIM c-R-k Dikim '{"40":5}' - "$(SATIR t40 -10)" "$(SATIR tall -5)"); k "R6 kalan teslimde elle verilmiş (listede) ASTAR reçeteden yeniden düşüldü: reddedilir" "$r" "KR093"
r=$(TESLIM c-R-k Dikim '{"40":5}' - "$(SATIR t40 -30)" "$(SATIR tall -5)"); k "R7 kalan teslimde elle verilen ASTAR toplamı ikinci kez: reddedilir" "$r" "KR093"
r=$(TESLIM c-R-k Dikim '{"40":5}' - "$(MAMUL 40 5)"); k "R8 kalan teslimde reçeteden düşülecek DİĞER eksik (işaretli fiş, satır yok): reddedilir" "$r" "KR093"
k "R6–R8 hiçbir şey değişmedi" "$(iz)|$(mik rv-siyah)/$(mik rv-diger)" "$iR|$mR"
r=$(TESLIM c-R-k Dikim '{"40":5}' - "$(SATIR tall -5)"); fisler+=("$(SONFIS):c-R-k"); k "R9 kalan teslimde yalnız DİĞER (1 × 5): kabul" "${r:-tamam}" "tamam"
echo "  · eski kalan iş (1.744.71 öncesi; genel bayrak, liste yok) — eski biçim sürer (eski emirlere dokunulmaz)"
ATAMA c-E Dikim '{"40":5}' '{"kismiKalanKaynak":"eski","hammaddeDusuldu":true}'; iE=$(iz)
r=$(TESLIM c-E Dikim '{"40":5}' - "$(SATIR t40 -10)" "$(SATIR tall -5)"); k "L1 eski kalan işte reçeteden tüketim: reddedilir (eski kural)" "$r" "KR093"
k "L1 hiçbir şey değişmedi" "$(iz)" "$iE"
echo "  · İPTALLER (sondan başa; istemcinin teslim geri alması gibi): bütün miktarlar 7. bölümün başına döner"
for ((j=${#fisler[@]}-1; j>=0; j--)); do f=${fisler[$j]%%:*}; a=${fisler[$j]#*:}; r=$(IPTAL "$f" "$a"); [ -n "$r" ] && echo "    iptal $f ($a): $r"; done
k "İ1 ${#fisler[@]} teslim fişinin iptalinden sonra ASTAR / DİĞER başlangıçta" "$(mik rv-siyah)/$(mik rv-diger)" "$i_bas"
k "İ2 iptal edilen her teslimin işi yeniden açık (teslim alınmadı)" "$(Q -c "select count(*) filter (where tamamlandi_mi) from public.uretim_atamalari where id like 'c-%' and id <> 'c-E'")" "0"
echo "SONUÇ: $gecen geçti · $kalan kaldı"
