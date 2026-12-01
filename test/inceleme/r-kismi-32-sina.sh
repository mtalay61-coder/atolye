#!/usr/bin/env bash
# 20 + 12 KISMİ TESLİM = 32 ÇİFT (1 Aralık; Paket R sürüm 14 — "önceki kısmi teslimde düşülmüş hammadde" kapsam dışı yolunun sınaması).
# Kullanıcı: "R14'te kapsam dışı bıraktığın 'önceki kısmi teslimde düşülmüş hammadde' için 20+12 teslim senaryosunu göster: toplam tüketim
# 32 çifte ulaşmalı, eksik veya çift tüketim olmamalı."
# Emir u-t: Siyah 40 × 20 + 41 × 12 = 32 çift. Reçete (Dikim): ASTAR t40 2/çift (40), t41 3/çift (41), DİĞER tall 1/çift (Tüm Bedenler).
# Her durumda iki ayrı iş: TAM (32 çift tek teslim) ve KISMİ (1. teslim 40 × 20 = 20 çift, kalan iş 41 × 12 = 12 çift). Ölçülen: iki kısmi
# teslimin ASTAR / DİĞER / mamul toplamı = tam teslim; kalan işin düşülen listesi; çift / eksik tüketim denemeleri reddedilir.
#   M0 elle yok            → reçeteden: ASTAR 20×2 + 12×3 = 76, DİĞER 32
#   M1 tamamı elle          → ASTAR 80, DİĞER 34 (iş verilirken) — İLK teslimde tamamı, kalan teslimde hiçbiri
#   M2 karma                → ASTAR elle 80 (ilk teslimde tamamı), DİĞER reçeteden 20 + 12 = 32
#   M3 reçetede ASTAR'ın 41 satırı YOK + ASTAR elle 80 → 2. teslim (41 × 12) R14 kapsamından muaf (ASTAR düşüldü), kabul; ASTAR 80, DİĞER 32
#   M4 aynı reçete, ASTAR elle VERİLMEDİ → 2. teslim (41 × 12) KR096 (41'in ASTAR kapsamı yok) — muafiyet yalnız düşülen anahtara
cd "$(dirname "$0")/../.."; G=stok-v2/guvenlik; DB=rk32_sina; SABLON=${1:-b12_vosyr14}; gecen=0; kalan=0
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
SURUM=$(Q -c "select public.rct_surum()")
echo "r-kismi-32-sina · şablon $SABLON · Paket R: $(durum) · sürüm $SURUM"
Q -c "set session_replication_role = replica" -c "update public.uretim set beden_miktarlari = '[{\"beden\":\"40\",\"miktar\":20},{\"beden\":\"41\",\"miktar\":12}]' where id = 'u-t'" > /dev/null
REC() { Q -c "set session_replication_role = replica" -c "update public.urunler set recete = '$1'::jsonb where id = 'r-mt'" > /dev/null; }
A_='"proses":"Dikim","hammaddeUrunId":"r-astar","hammaddeAd":"ASTAR","renk":"Siyah","renkId":"r-siyah","beden":"Standart","mamulRenk":"Siyah","mamulRenkId":"r-siyah"'
T40="{\"id\":\"t40\",$A_,\"mamulBeden\":\"40\",\"mamulOlcuId\":\"b-40\",\"miktar\":2}"; T41="{\"id\":\"t41\",$A_,\"mamulBeden\":\"41\",\"mamulOlcuId\":\"b-41\",\"miktar\":3}"
TALL='{"id":"tall","proses":"Dikim","hammaddeUrunId":"r-diger","hammaddeAd":"DİĞER","renk":"Siyah","renkId":"r-siyah","beden":"Standart","mamulRenk":"Siyah","mamulRenkId":"r-siyah","mamulBeden":"Tüm Bedenler","miktar":1}'
A='r-astar|Siyah|Standart'; D='r-diger|Siyah|Standart'
ol() { echo "$(mik rv-siyah)/$(mik rv-diger)/$(Q -c "select (coalesce(sum(miktar) filter (where not iptal), 0))::float from public.stk_hareket where urun_id = 'r-mt'")"; }
fark() { Q -c "select ($(echo $2 | cut -d/ -f1) - ($(echo $1 | cut -d/ -f1)))::float || '/' || ($(echo $2 | cut -d/ -f2) - ($(echo $1 | cut -d/ -f2)))::float || '/' || ($(echo $2 | cut -d/ -f3) - ($(echo $1 | cut -d/ -f3)))::float"; }
# durum <ad> <iş ek> <tam teslim satırları> <1. kısmi satırları> <beklenen düşülen> <2. kısmi satırları> <beklenen ASTAR/DİĞER/mamul (eksi tüketim, artı mamul)>
durum() { local ad=$1 ek=$2 tam=$3 ilk=$4 dus=$5 kal=$6 bek=$7
  echo "— $ad · iş verilirken: $ek"
  ATAMA "$ad-t" Dikim '{"40":20,"41":12}' "$ek"; ATAMA "$ad-p" Dikim '{"40":20,"41":12}' "$ek"
  local s0=$(ol); r=$(eval "TESLIM $ad-t Dikim '{\"40\":20,\"41\":12}' - $tam"); local tt=$(fark $s0 $(ol))
  k "$ad TAM teslim (32 çift): kabul · ASTAR/DİĞER/mamul $tt" "${r:-tamam}|$tt" "tamam|$bek"
  local p0=$(ol); r=$(eval "DUS='$dus' TESLIM $ad-p Dikim '{\"40\":20}' '{\"41\":12}' $ilk")
  k "$ad 1. kısmi (40 × 20 = 20 çift): kabul; kalan işin (41 × 12) düşülen listesi $dus" "${r:-tamam}|$(Q -c "select ek -> 'dusulenHammaddeler' from public.uretim_atamalari where id = '$ad-p-k'")" "tamam|$dus"
  local p1=$(ol); echo "    1. kısmi: $(fark $p0 $p1)"
  r=$(eval "TESLIM $ad-p-k Dikim '{\"41\":12}' - $kal"); local p2=$(ol); echo "    2. kısmi: $(fark $p1 $p2)"
  k "$ad 2. kısmi (kalan 41 × 12 = 12 çift): kabul" "${r:-tamam}" "tamam"
  k "$ad İKİ KISMİ TESLİMİN TOPLAMI = TAM TESLİM = $bek (ASTAR / DİĞER tüketim, mamul +32 çift)" "$(fark $p0 $p2)" "$bek"; }
REC "[$T40,$T41,$TALL]"
durum M0 '{}' '"$(SATIR t40 -40)" "$(SATIR t41 -36)" "$(SATIR tall -32)" "$(MAMUL 40 20)" "$(MAMUL 41 12)"' \
  '"$(SATIR t40 -40)" "$(SATIR tall -20)" "$(MAMUL 40 20)"' '[]' '"$(SATIR t41 -36)" "$(SATIR tall -12)" "$(MAMUL 41 12)"' "-76/-32/32"
durum M1 "{\"verilenHammaddeler\":{\"$A\":{\"verilen\":80},\"$D\":{\"verilen\":34}}}" '"$(SATIR t40 -80)" "$(SATIR tall -34)" "$(MAMUL 40 20)" "$(MAMUL 41 12)"' \
  '"$(SATIR t40 -80)" "$(SATIR tall -34)" "$(MAMUL 40 20)"' "[\"$A\", \"$D\"]" '"$(MAMUL 41 12)"' "-80/-34/32"
durum M2 "{\"verilenHammaddeler\":{\"$A\":{\"verilen\":80}}}" '"$(SATIR t40 -80)" "$(SATIR tall -32)" "$(MAMUL 40 20)" "$(MAMUL 41 12)"' \
  '"$(SATIR t40 -80)" "$(SATIR tall -20)" "$(MAMUL 40 20)"' "[\"$A\"]" '"$(SATIR tall -12)" "$(MAMUL 41 12)"' "-80/-32/32"
echo "  · M2 çift / eksik tüketim denemeleri (yeni kalan iş, aynı karma iş; her retten sonra hiçbir şey değişmez)"
ATAMA M2r Dikim '{"40":20,"41":12}' "{\"verilenHammaddeler\":{\"$A\":{\"verilen\":80}}}"
r=$(DUS="[\"$A\"]" TESLIM M2r Dikim '{"40":20}' '{"41":12}' "$(SATIR t40 -80)" "$(SATIR tall -20)" "$(MAMUL 40 20)"); k "M2r 1. kısmi: kabul" "${r:-tamam}" "tamam"
i0=$(iz); s0=$(ol)
r=$(TESLIM M2r-k Dikim '{"41":12}' - "$(SATIR t40 -80)" "$(SATIR tall -12)" "$(MAMUL 41 12)"); k "Ç1 kalan teslimde elle verilen ASTAR (80) İKİNCİ KEZ: reddedilir" "$r" "KR093"
r=$(TESLIM M2r-k Dikim '{"41":12}' - "$(SATIR t41 -36)" "$(SATIR tall -12)" "$(MAMUL 41 12)"); k "Ç2 kalan teslimde düşülmüş ASTAR reçeteden (3 × 12) yeniden: reddedilir" "$r" "KR093"
r=$(TESLIM M2r-k Dikim '{"41":12}' - "$(MAMUL 41 12)"); k "E1 kalan teslimde DİĞER (1 × 12) EKSİK: reddedilir" "$r" "KR093"
r=$(TESLIM M2r-k Dikim '{"41":12}' - "$(SATIR tall -32)" "$(MAMUL 41 12)"); k "E2 kalan teslimde DİĞER emrin tamamı kadar (32, 12 olmalı): reddedilir" "$r" "KR093"
k "Ç1–E2 hiçbir şey değişmedi (fiş, hareket, varyant, atama, miktar)" "$(iz)|$(ol)" "$i0|$s0"
echo "— M3 · reçetede ASTAR'ın 41 satırı YOK; ASTAR elle 80 (iş verilirken), DİĞER reçeteden"
REC "[$T40,$TALL]"; ATAMA M3-p Dikim '{"40":20,"41":12}' "{\"verilenHammaddeler\":{\"$A\":{\"verilen\":80}}}"
p0=$(ol); r=$(DUS="[\"$A\"]" TESLIM M3-p Dikim '{"40":20}' '{"41":12}' "$(SATIR t40 -80)" "$(SATIR tall -20)" "$(MAMUL 40 20)"); k "M3 1. kısmi (40 × 20): kabul; ASTAR elle 80 tek seferde" "${r:-tamam}" "tamam"
r=$(TESLIM M3-p-k Dikim '{"41":12}' - "$(SATIR tall -12)" "$(MAMUL 41 12)")
k "M3 2. kısmi (41 × 12): R14 kapsamından muaf (ASTAR önceki kısmi teslimde düşüldü) — kabul" "${r:-tamam}" "tamam"
k "M3 toplam: ASTAR 80 (verilen, bir kez) · DİĞER 32 · mamul 32" "$(fark $p0 $(ol))" "-80/-32/32"
echo "— M4 · aynı reçete (ASTAR 41 yok), ASTAR elle VERİLMEDİ"
ATAMA M4-p Dikim '{"40":20,"41":12}'
r=$(DUS='[]' TESLIM M4-p Dikim '{"40":20}' '{"41":12}' "$(SATIR t40 -40)" "$(SATIR tall -20)" "$(MAMUL 40 20)"); k "M4 1. kısmi (40 × 20): kabul" "${r:-tamam}" "tamam"
i0=$(iz); s0=$(ol); r=$(TESLIM M4-p-k Dikim '{"41":12}' - "$(SATIR tall -12)" "$(MAMUL 41 12)")
k "M4 2. kısmi (41 × 12): 41'in ASTAR kapsamı yok, ASTAR düşülmemiş → $([ "$SURUM" -ge 14 ] && echo KR096 || echo 'kabul (R13: açık)')" "${r:-tamam}" "$([ "$SURUM" -ge 14 ] && echo KR096 || echo tamam)"
[ "$SURUM" -ge 14 ] && k "M4 retten sonra hiçbir şey değişmedi; 12 çift ASTARSIZ mamul girişi YOK" "$(iz)|$(ol)" "$i0|$s0"
echo "SONUÇ: $gecen geçti · $kalan kaldı"
