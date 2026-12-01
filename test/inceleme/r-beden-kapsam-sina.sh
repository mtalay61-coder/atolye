#!/usr/bin/env bash
# PAKET R SÜRÜM 14 — BEDEN KAPSAMI (KR096; AÇIK-1) SUNUCU SINAMASI (1 Aralık). Yalnız yerel PostgreSQL (şablon: S + Y + R).
# Kullanıcı: "Denetim, teslim edilen her beden için gerekli reçete kapsamını kimlikle doğrulasın. 40+41 emrinde yalnız 41 teslimi
# geçebilmeli; 41'in gerekli reçete kapsamı yoksa mamul girişi ve tüketim birlikte reddedilmeli. Açık üretimde reçete değişikliği, hurda
# telafisi ve ölçü adı değişikliği de sınansın."
# Emir u-t: MODEL-T Siyah, 40 × 5 + 41 × 5 (olcuIdleri 40 → b-40, 41 → b-41). Reçete Dikim: ASTAR satırları beden beden (t40 2/çift,
# t41 3/çift; mamul ölçü kimlikli) + DİĞER "Tüm Bedenler" (tall 1/çift). Yük istemcinin gönderdiği biçimde (r-teslim-beden yardımcıları).
#   B1  reçete 40 + 41, YALNIZ 41 × 5 teslim (kalan 40 × 5)                        → kabul (t41 −15, tall −5)
#   B2  reçete yalnız 40 (41 satırı yok), 41 × 5 teslim (tall −5 + mamul +5)          → KR096; fiş / hareket / varyant / atama / miktar AYNI
#   B3  aynı reçete, TAM teslim 40 + 41                                                → KR096 (41)
#   B4  AÇIK ÜRETİMDE REÇETE DEĞİŞİKLİĞİ: iş verildikten SONRA 41 satırı silinir      → 41 teslimi KR096; 40 teslimi kabul
#   B5  HURDA TELAFİSİ (emir telafi işaretli; sunucu için ayrı yol yok)              → aynı kural, KR096
#   B6  ÖLÇÜ ADI DEĞİŞİKLİĞİ: kayıt + satır '41 Geniş' / b-41, emir eski adla '41'    → kimlikle kapsıyor, kabul
#       (B6b: satır eski adla, kimliği yeniden adlandırılmış kayıtta → mevcut satır kuralı KR081, R14'ten bağımsız)
#   B7  AYNI AD FARKLI KİMLİK: satır "41" ama b-41x (başka "41" kaydı)                 → ad yetmez, KR096
#   B8  reçete yalnız "Tüm Bedenler"                                                    → her beden kapsanır, kabul
#   B9  tamir işi, hiçbir hammadde seçilmemiş                                           → sayılacak grup yok, kabul
#   B10 ESKİ İSTEMCİ (işaretsiz) B2 yükü                                                → KR096 UYGULANMAZ (AÇIK-2: sürüm kapısı)
# Sürüm 13 ve öncesinde (ÖNCE) B2 / B3 / B4 / B5 / B7 kabul edilir — beklenti sürüme göre.
cd "$(dirname "$0")/../.."; G=stok-v2/guvenlik; DB=rbk_sina; SABLON=${1:-b12_vosyr14}; gecen=0; kalan=0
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
SURUM=$(Q -c "select public.rct_surum()"); RET=$([ "$SURUM" -ge 14 ] && echo KR096 || echo tamam)
echo "r-beden-kapsam-sina · şablon $SABLON · Paket R: $(durum) · sürüm $SURUM · beklenen (B2–B5, B7): $RET"
REC() { Q -c "set session_replication_role = replica" -c "update public.urunler set recete = '$1'::jsonb where id = 'r-mt'" > /dev/null; }
A_='"proses":"Dikim","hammaddeUrunId":"r-astar","hammaddeAd":"ASTAR","renk":"Siyah","renkId":"r-siyah","beden":"Standart","mamulRenk":"Siyah","mamulRenkId":"r-siyah"'
T40="{\"id\":\"t40\",$A_,\"mamulBeden\":\"40\",\"mamulOlcuId\":\"b-40\",\"miktar\":2}"
T41="{\"id\":\"t41\",$A_,\"mamulBeden\":\"41\",\"mamulOlcuId\":\"b-41\",\"miktar\":3}"
TALL='{"id":"tall","proses":"Dikim","hammaddeUrunId":"r-diger","hammaddeAd":"DİĞER","renk":"Siyah","renkId":"r-siyah","beden":"Standart","mamulRenk":"Siyah","mamulRenkId":"r-siyah","mamulBeden":"Tüm Bedenler","miktar":1}'
ol() { echo "$(mik rv-siyah)/$(mik rv-diger)/$(mik rv-mt-s40)/$(mik rv-mt-s41)"; }
echo "— B1 · reçete 40 + 41; 40 × 5 + 41 × 5 iş, YALNIZ 41 × 5 teslim"
REC "[$T40,$T41,$TALL]"; ATAMA b1 Dikim '{"40":5,"41":5}'
r=$(TESLIM b1 Dikim '{"41":5}' '{"40":5}' "$(SATIR t41 -15)" "$(SATIR tall -5)" "$(MAMUL 41 5)"); k "B1 yalnız 41 teslimi (40'ın kapsamı aranmaz): kabul" "${r:-tamam}|$(tamam b1)" "tamam|t"
echo "— B2 · reçete yalnız 40 (41 satırı yok); 41 × 5 teslim"
REC "[$T40,$TALL]"; ATAMA b2 Dikim '{"40":5,"41":5}'; i0=$(iz); m0=$(ol)
r=$(TESLIM b2 Dikim '{"41":5}' '{"40":5}' "$(SATIR tall -5)" "$(MAMUL 41 5)"); k "B2 41'in ASTAR kapsamı yok: $RET" "${r:-tamam}" "$RET"
[ "$RET" = KR096 ] && k "B2b retten sonra fiş, hareket, varyant, atama ve miktarlar AYNI (mamul girişi de tüketim de yazılmadı); iş teslim alınmadı" "$(iz)|$(ol)|$(tamam b2)" "$i0|$m0|f"
[ "$RET" = KR096 ] && { t=$(TAM=ali_tam TESLIM b2 Dikim '{"41":5}' '{"40":5}' "$(SATIR tall -5)" "$(MAMUL 41 5)"); k "B2c ileti adımı, hammaddeyi ve bedeni söyler (ilk 160 karakter)" "$(echo "$t" | grep -o 'Reçetede "Dikim" adımında "ASTAR" için "41" bedeninin satırı yok — teslim kaydedilmedi. Reçeteye bu bedenin satırını ekleyin')" 'Reçetede "Dikim" adımında "ASTAR" için "41" bedeninin satırı yok — teslim kaydedilmedi. Reçeteye bu bedenin satırını ekleyin'; }
echo "— B3 · aynı reçete, TAM teslim 40 + 41"
ATAMA b3 Dikim '{"40":5,"41":5}'; r=$(TESLIM b3 Dikim '{"40":5,"41":5}' - "$(SATIR t40 -10)" "$(SATIR tall -10)" "$(MAMUL 40 5)" "$(MAMUL 41 5)"); k "B3 tam teslimde 41 kapsamsız: $RET" "${r:-tamam}" "$RET"
echo "— B4 · AÇIK ÜRETİMDE REÇETE DEĞİŞİKLİĞİ: iş 40 + 41 reçeteyle verildi, sonra 41 satırı silindi"
REC "[$T40,$T41,$TALL]"; ATAMA b4 Dikim '{"40":5,"41":5}'; REC "[$T40,$TALL]"
r=$(TESLIM b4 Dikim '{"41":5}' '{"40":5}' "$(SATIR tall -5)" "$(MAMUL 41 5)"); k "B4a değişiklikten sonra 41 teslimi: $RET" "${r:-tamam}" "$RET"
ATAMA b4b Dikim '{"40":5}'; r=$(TESLIM b4b Dikim '{"40":5}' - "$(SATIR t40 -10)" "$(SATIR tall -5)" "$(MAMUL 40 5)"); k "B4b aynı emirde 40 teslimi (kapsamlı): kabul" "${r:-tamam}|$(tamam b4b)" "tamam|t"
echo "— B5 · HURDA TELAFİSİ: emir telafi işaretli (istemcide bu yolda reçete onay kapısı yok), reçete yalnız 40"
Q -c "set session_replication_role = replica" -c "update public.uretim set ek = ek || '{\"hurdaTelafiKaynakId\":\"u-kaynak\"}'::jsonb where id = 'u-t'" > /dev/null
ATAMA b5 Dikim '{"41":2}'; r=$(TESLIM b5 Dikim '{"41":2}' - "$(SATIR tall -2)" "$(MAMUL 41 2)"); k "B5 telafi emrinde 41 kapsamsız: $RET" "${r:-tamam}" "$RET"
Q -c "set session_replication_role = replica" -c "update public.uretim set ek = ek - 'hurdaTelafiKaynakId' where id = 'u-t'" > /dev/null
echo "— B6 · ÖLÇÜ ADI DEĞİŞİKLİĞİ: b-41 kaydının adı '41 Geniş' oldu; reçete satırı yeni adı taşıyor (41 Geniş / b-41), emir ESKİ adla ('41' → b-41)"
Q -c "set session_replication_role = replica" -c "update public.stk_olcu set ad = '41 Geniş' where id = 'b-41'" > /dev/null
REC "[$T40,$(echo "$T41" | sed 's/"mamulBeden":"41"/"mamulBeden":"41 Geniş"/'),$TALL]"; ATAMA b6 Dikim '{"41":2}'
# Mamul girişi güncel adla (istemci kaydın güncel adını yazar; eski adla '41' giriş, mamul varyantı kuralında KR071 ad–kimlik çelişkisidir).
r=$(TESLIM b6 Dikim '{"41":2}' - "$(SATIR t41 -6)" "$(SATIR tall -2)" "$(MAMUL 41 2 | sed 's/"olcu":"41"/"olcu":"41 Geniş"/')"); k "B6a adlar farklı ('41' ↔ '41 Geniş'), kimlik aynı (b-41): KİMLİKLE kapsanıyor, kabul" "${r:-tamam}|$(tamam b6)" "tamam|t"
# Satır ESKİ adı ('41') taşıyıp kimliği yeniden adlandırılmış kayda bağlıysa satırın kendisi ad–kimlik çelişkili: sürüm 3'ten beri var olan
# satır kuralı tüketimi KR081 ile reddeder — R14'ten bağımsız (sürüm 13'te de aynı). Kapsam kuralı bu satırı kapsıyor sayar (kimlik).
REC "[$T40,$T41,$TALL]"; ATAMA b6b Dikim '{"41":2}'
r=$(TESLIM b6b Dikim '{"41":2}' - "$(SATIR t41 -6)" "$(SATIR tall -2)" "$(MAMUL 41 2)"); k "B6b satır eski adla, kimliği yeniden adlandırılmış kayıtta: mevcut satır kuralı KR081 (R14'ten bağımsız)" "${r:-tamam}|$(tamam b6b)" "KR081|f"
Q -c "set session_replication_role = replica" -c "update public.stk_olcu set ad = '41' where id = 'b-41'" > /dev/null
echo "— B7 · AYNI AD FARKLI KİMLİK: satır '41' ama b-41x (başka bir '41' kaydı)"
Q -c "set session_replication_role = replica" -c "insert into public.stk_olcu (id, ad, tur) values ('b-41x', '41', 'Beden') on conflict do nothing" > /dev/null
REC "[$T40,$(echo "$T41" | sed 's/"b-41"/"b-41x"/'),$TALL]"; ATAMA b7 Dikim '{"41":2}'
r=$(TESLIM b7 Dikim '{"41":2}' - "$(SATIR tall -2)" "$(MAMUL 41 2)"); k "B7 ad '41' eşleşiyor ama kimlik farklı: $RET" "${r:-tamam}" "$RET"
echo "— B8 · reçete yalnız Tüm Bedenler"
REC "[$TALL]"; ATAMA b8 Dikim '{"41":2}'; r=$(TESLIM b8 Dikim '{"41":2}' - "$(SATIR tall -2)" "$(MAMUL 41 2)"); k "B8 Tüm Bedenler her bedeni kapsar: kabul" "${r:-tamam}|$(tamam b8)" "tamam|t"
echo "— B9 · tamir işi, hiçbir hammadde seçilmemiş; reçete yalnız 40"
REC "[$T40,$TALL]"; ATAMA b9 Dikim '{"41":2}' '{}' true '[]'; r=$(TESLIM b9 Dikim '{"41":2}' - "$(MAMUL 41 2)"); k "B9 tamirde seçilen hammadde yok: kabul" "${r:-tamam}|$(tamam b9)" "tamam|t"
echo "— B10 · ESKİ İSTEMCİ (işaretsiz) B2 yükü"
ATAMA b10 Dikim '{"41":2}'; r=$(ISARET="" TESLIM b10 Dikim '{"41":2}' - "$(MAMUL 41 2)"); k "B10 işaretsiz fiş: $([ "$(Q -c "select public.rct_surum()")" -ge 15 ] && echo "KR097 (sürüm 15 — AÇIK-2 kapandı)" || echo "KR096 uygulanmaz, kabul (AÇIK-2)")" "${r:-tamam}" "$([ "$(Q -c "select public.rct_surum()")" -ge 15 ] && echo KR097 || echo tamam)"
echo "SONUÇ: $gecen geçti · $kalan kaldı"
