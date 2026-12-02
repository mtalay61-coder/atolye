#!/usr/bin/env bash
# PAKET R SÜRÜM 16/17 — HAMMADDE GRUBU RENK KAPSAMI (KR098; AÇIK-8) + "BU RENKTE KULLANILMAZ" SUNUCU SINAMASI (2 Aralık). Yerel PostgreSQL.
# Kullanıcı: "AÇIK-8'i önce sunucuda kapatacak düzeltmeyi hazırla. Yalnız istemcinin onay kapısına dayanma; açık üretim, hurda telafisi ve
# modelhane numunesi de korunmalı. Teslim edilen renk ve beden için gerekli hammadde gruplarından biri eksikse mamul, tüketim, işçilik ve atama
# değişiklikleri birlikte reddedilsin. Beklenen grupları yalnız o renge zaten eşleşmiş satırlardan çıkarma … Bilinçli 'bu renkte kullanılmaz'
# durumu gerekiyorsa bunu eksik eşleşmeden açıkça ayır; tahminle tüketim oluşturma. Elle verilmiş hammadde ve kısmi teslimde çift tüketim
# korumalarını sürdür. Bulduğun eksik tüketim senaryosunu önce/sonra testiyle göster."
# Emir u-b: MODEL-T BEYAZ (r-beyaz), 40 × 5 + 41 × 5. Reçete Dikim: ASTAR (gerçek renkli hammadde) YALNIZ Siyah için; DİĞER Siyah ve Beyaz için
# (Tüm Bedenler, 1/çift). Beyaz'da ASTAR grubu EŞLEŞTİRİLMEMİŞ — AÇIK-8 kurgusu (adımda Beyaz'a uyan başka satır var → KR094 tutmaz).
#   G1  açık üretim, Beyaz 40 × 5 teslim: DİĞER −5, mamul +5, İŞÇİLİK (cari satırı) aynı istekte   → R15 KABUL (ASTAR hiç düşmez) · R16 KR098
#   G1b retten sonra fiş / hareket / varyant / atama / miktar / cari AYNI; G1c ileti (ilk 160 karakter)
#   G2  hurda telafisi emri (ek.hurdaTelafiKaynakId)                                                  → R15 kabul · R16 KR098
#   G3  kısmi teslim (yalnız 41) + kalan iş                                                           → R15 kabul · R16 KR098
#   G4  "BU RENKTE KULLANILMAZ": Beyaz için ASTAR satırı kullanilmaz:true (miktar 0)                   → kabul (iki sürümde), ASTAR 0, DİĞER −5
#   G5  kullanılmaz satırına TAHMİNLE tüketim gönderilir (ASTAR −5 o satıra bağlı)                     → KR093 (tüketilemez), hiçbir şey yazılmaz
#   G6  kullanılmaz satırının miktarı yanlışlıkla 2 — tüketim yine BEKLENMEZ                            → R16 kabul (ASTAR 0) · R15 KR093 (tüketilmedi)
#   G7  ELLE VERİLEN: iş verilirken DİĞER elle 7 verildi, ASTAR Beyaz'da eşleştirilmemiş                → R15 kabul · R16 KR098 (elle verilen muaf DEĞİL)
#   G8  tam reçete (ASTAR Beyaz da eşleşmiş) — elle verilen + kısmi: 41 teslim (ASTAR elle 7 tek satırda) → kabul; kalan 40'ta ASTAR yeniden → KR093
#       (çift tüketim koruması sürer); kalan 40 doğru yükle → kabul
#   G9  DEĞİŞKEN AMBALAJ grubu Beyaz'da yok (KUTU, ambalajDegisken)                                   → kabul (muaf — istemci onayıyla aynı karar)
#   G10 tamir işi, yalnız DİĞER seçili                                                               → kabul (ASTAR seçilmemiş)
#   G11 Siyah emir (bütün gruplar eşleşmiş) — geriye uyum                                            → kabul
#   G12 reçetesiz adım (Kesim'de satır yok)                                                          → kabul (meşru tüketimsiz)
cd "$(dirname "$0")/../.."; G=stok-v2/guvenlik; DB=rgk_sina; SABLON=${1:-b12_vosyr16}; gecen=0; kalan=0
psql -X -q -d postgres -c "drop database if exists $DB" -c "create database $DB template $SABLON" 2>/dev/null
Q() { psql -X -q -At -v ON_ERROR_STOP=1 -d $DB "$@"; }
k() { if [ "$2" = "$3" ]; then gecen=$((gecen + 1)); echo "  ✓ $1"; else kalan=$((kalan + 1)); echo "  ✗ KALDI $1 — görülen [$2] · beklenen [$3]"; fi; }
JW="select set_config('request.jwt.claims', '{\"role\":\"authenticated\",\"email\":\"ali@atolye.local\"}', true), set_config('request.headers', '{\"x-atolye-surum\":\"1.744.69\"}', true)"
ali() { Q -c "begin" -c "$JW" -c "set local role authenticated" -c "$1" -c "commit" 2>&1 | grep '^ERROR' | sed 's/^ERROR: *//' | grep -o 'KR0[0-9]*\|P0002\|[^:]*$' | head -1; }
ali_tam() { Q -c "begin" -c "$JW" -c "set local role authenticated" -c "$1" -c "commit" 2>&1 | grep '^ERROR' | sed 's/^ERROR: *//' | head -1; }
mik() { Q -c "select coalesce(sum(h.miktar) filter (where not h.iptal), 0)::float from public.stk_hareket h where h.varyant_id = '$1'"; }
iz() { Q -c "select (select count(*) from public.stk_varyant) || ':' || (select count(*) from public.stk_hareket) || ':' || (select count(*) from public.stk_fis) || ':' || (select count(*) from public.car_hareket) || ':' || (select count(*) from public.uretim_atamalari) || ':' || (select count(*) filter (where tamamlandi_mi) from public.uretim_atamalari) || ':' || (select md5(string_agg(to_jsonb(a)::text, '' order by id)) from public.uretim_atamalari a)"; }
durum() { Q -f $G/78-r-durum-salt-okur.sql | tail -1 | cut -d'|' -f3; }
Q -q <<'SQL'
set session_replication_role = replica;
insert into public.stk_renk (id, ad, tur, aktif) values ('r-beyaz', 'Beyaz', 'renk', true) on conflict (id) do nothing;
insert into public.urunler (id, ad, kategori, olcu_tipi, birim) values ('r-mt', 'MODEL-T', 'Mamul', 'Beden', 'çift') on conflict (id) do nothing;
insert into public.urunler (id, ad, kategori, olcu_tipi, birim) values ('r-astar', 'ASTAR', 'Hammadde', 'Beden', 'desi'), ('r-diger', 'DİĞER', 'Hammadde', 'Beden', 'adet') on conflict (id) do nothing;
insert into public.urunler (id, ad, kategori, olcu_tipi, birim, malzeme_tipi) values ('r-kutu', 'KUTU', 'Hammadde', 'Beden', 'adet', 'Ambalaj') on conflict (id) do nothing;
insert into public.stk_varyant (id, urun_id, renk_id, olcu_id, aktif) values ('rv-astar-s', 'r-astar', 'r-siyah', null, true), ('rv-astar-b', 'r-astar', 'r-beyaz', null, true),
  ('rv-astar-rs', 'r-astar', null, null, true), ('rv-diger', 'r-diger', 'r-siyah', null, true), ('rv-kutu', 'r-kutu', 'r-siyah', null, true),
  ('rv-mt-s40', 'r-mt', 'r-siyah', 'b-40', true), ('rv-mt-s41', 'r-mt', 'r-siyah', 'b-41', true), ('rv-mt-b40', 'r-mt', 'r-beyaz', 'b-40', true), ('rv-mt-b41', 'r-mt', 'r-beyaz', 'b-41', true) on conflict (id) do nothing;
insert into public.stk_renk (id, ad, tur, aktif) values ('k-1004', '1004 - Siyah/Beyaz', 'model', true) on conflict (id) do nothing;
insert into public.stk_varyant (id, urun_id, renk_id, olcu_id, aktif) values ('rv-mt-k40', 'r-mt', 'k-1004', 'b-40', true), ('rv-kutu-b', 'r-kutu', 'r-beyaz', null, true) on conflict (id) do nothing;
insert into public.uretim (id, siparis_no, urun_id, renk, beden_miktarlari, ek, proses_ilerleme) values
  ('u-k', 'UK-1', 'r-mt', '1004 - Siyah/Beyaz', '[{"beden":"40","miktar":5}]', '{"renkId":"k-1004","olcuIdleri":{"40":"b-40"}}', '[{"proses":"Dikim","sira":1}]'),
  ('u-b', 'UB-1', 'r-mt', 'Beyaz', '[{"beden":"40","miktar":5},{"beden":"41","miktar":5}]', '{"renkId":"r-beyaz","olcuIdleri":{"40":"b-40","41":"b-41"}}',
   '[{"proses":"Dikim","sira":1},{"proses":"Kesim","sira":2}]'),
  ('u-s', 'US-1', 'r-mt', 'Siyah', '[{"beden":"40","miktar":5}]', '{"renkId":"r-siyah","olcuIdleri":{"40":"b-40"}}', '[{"proses":"Dikim","sira":1}]');
SQL
UID_=u-b
ATAMA() { Q -c "set session_replication_role = replica" -c "insert into public.uretim_atamalari (id, uretim_id, proses, beden_miktarlari, miktar, verildi_mi, tamamlandi_mi, tamir_mi, tamir_hammaddeler, ek)
  values ('$1', '$UID_', '$2', '$3'::jsonb, (select sum(v::numeric) from jsonb_each_text('$3'::jsonb) t(k, v)), true, false, ${5:-false}, '${6:-[]}'::jsonb, '${4:-{\}}'::jsonb)" > /dev/null; }
# SATIR <reçete satırı> <miktar> [hammadde renk kimliği | "-" = renksiz] [renk adı]
SATIR() { local h=$(Q -c "select x ->> 'hammaddeUrunId' from public.urunler u, jsonb_array_elements(u.recete) x where u.id = 'r-mt' and x ->> 'id' = '$1'"); local m=$(Q -c "select x ->> 'miktar' from public.urunler u, jsonb_array_elements(u.recete) x where u.id = 'r-mt' and x ->> 'id' = '$1'"); local p=$(Q -c "select x ->> 'proses' from public.urunler u, jsonb_array_elements(u.recete) x where u.id = 'r-mt' and x ->> 'id' = '$1'")
  echo "{\"id\":\"rg-h-$(date +%s%N)$RANDOM\",\"urunId\":\"$h\",\"renkId\":$([ "$3" = - ] && echo null || echo "\"${3:-r-siyah}\""),\"renk\":\"${4-Siyah}\",\"olcuId\":null,\"olcu\":null,\"miktar\":$2,\"receteSatirId\":\"$1\",\"receteUrunId\":\"r-mt\",\"uretimId\":\"$UID_\",\"receteMiktar\":${m:-0},\"receteProses\":\"$p\"}"; }
MAMUL() { local rid=$(case $UID_ in u-s) echo r-siyah;; u-k) echo k-1004;; *) echo r-beyaz;; esac) ad=$(case $UID_ in u-s) echo Siyah;; u-k) echo "1004 - Siyah/Beyaz";; *) echo Beyaz;; esac); echo "{\"id\":\"rg-mamul-$(date +%s%N)$RANDOM\",\"urunId\":\"r-mt\",\"renkId\":\"$rid\",\"renk\":\"$ad\",\"olcuId\":\"b-$1\",\"olcu\":\"$1\",\"miktar\":$2}"; }
# TESLIM <atama> <proses> <saglam json> <kalan json | -> <satırlar…>; CARI=1 → aynı istekte işçilik (cari satırı, ödeme yönü alacak)
TESLIM() { local at=$1 pr=$2 sg=$3 kl=$4; shift 4; local n=$(date +%s%N)$RANDOM; local s=$(IFS=,; echo "$*")
  s=$(echo "$s" | sed "s/{\"id\":/{\"ek\":{\"uretimFisAdi\":\"UB-$pr-$n\"},\"id\":/g")
  local bm=$(Q -c "select '$sg'::jsonb::text"); local tm=$(Q -c "select coalesce(sum(v::numeric),0) from jsonb_each_text('$sg'::jsonb) t(k, v)")
  local satirlar="{\"id\":\"$at\",\"uretim_id\":\"$UID_\",\"proses\":\"$pr\",\"beden_miktarlari\":$bm,\"miktar\":$tm,\"verildi_mi\":true,\"tamamlandi_mi\":true,\"sonuc\":{\"saglam\":$bm,\"tamir\":[],\"hurda\":[]},\"ek\":{\"fisNo\":\"UB-$pr-$n\"}}"
  if [ "$kl" != "-" ]; then local km=$(Q -c "select coalesce(sum(v::numeric),0) from jsonb_each_text('$kl'::jsonb) t(k, v)"); local kek="\"kismiKalanKaynak\":\"$at\",\"hammaddeDusuldu\":true,\"dusulenHammaddeler\":${DUS-[]}"
    satirlar="$satirlar,{\"id\":\"$at-k\",\"uretim_id\":\"$UID_\",\"proses\":\"$pr\",\"beden_miktarlari\":$kl,\"miktar\":$km,\"verildi_mi\":true,\"tamamlandi_mi\":false,\"ek\":{$kek}}"; fi
  local cari=""; [ -n "$CARI" ] && cari=",\"cari\":{\"satirlar\":[{\"id\":\"rg-ch-$n\",\"cari_id\":\"ekr-musteri\",\"tutar\":10,\"yon\":\"alacak\",\"uretim_id\":\"$UID_\",\"ek\":{}}]}"
  ${TAM:-ali} "select public.fis_kes('{\"istek\":\"rg-ist-$n\",\"fis\":{\"tur\":\"Üretim\",\"onek\":\"ÜRT\",\"kaynak\":\"Üretim\",\"aile\":\"stok\",\"defter\":\"Genel\",\"uretimId\":\"$UID_\",\"kalemler\":[],\"ek\":{\"proses\":\"$pr\",\"uretimFisAdi\":\"UB-$pr-$n\",\"receteTuketimi\":true}},\"stok\":{\"satirlar\":[$s]}$cari,\"alt\":{\"uretim_atamalari\":{\"satirlar\":[$satirlar],\"sil\":[]}}}'::jsonb)"; }
tamam() { Q -c "select tamamlandi_mi from public.uretim_atamalari where id = '$1'"; }
REC() { Q -c "set session_replication_role = replica" -c "update public.urunler set recete = '$1'::jsonb where id = 'r-mt'" > /dev/null; }
SURUM=$(Q -c "select public.rct_surum()"); RET=$([ "$SURUM" -ge 16 ] && echo KR098 || echo tamam)
echo "r-grup-kapsam-sina · şablon $SABLON · Paket R: $(durum) · sürüm $SURUM · eksik grup beklentisi: $RET"
R_='"proses":"Dikim","beden":"Standart","mamulBeden":"Tüm Bedenler"'
AS="{\"id\":\"as\",$R_,\"hammaddeUrunId\":\"r-astar\",\"hammaddeAd\":\"ASTAR\",\"renk\":\"Siyah\",\"renkId\":\"r-siyah\",\"mamulRenk\":\"Siyah\",\"mamulRenkId\":\"r-siyah\",\"miktar\":2}"
DS="{\"id\":\"ds\",$R_,\"hammaddeUrunId\":\"r-diger\",\"hammaddeAd\":\"DİĞER\",\"renk\":\"Siyah\",\"renkId\":\"r-siyah\",\"mamulRenk\":\"Siyah\",\"mamulRenkId\":\"r-siyah\",\"miktar\":1}"
DB_="{\"id\":\"db\",$R_,\"hammaddeUrunId\":\"r-diger\",\"hammaddeAd\":\"DİĞER\",\"renk\":\"Siyah\",\"renkId\":\"r-siyah\",\"mamulRenk\":\"Beyaz\",\"mamulRenkId\":\"r-beyaz\",\"miktar\":1}"
AB="{\"id\":\"ab\",$R_,\"hammaddeUrunId\":\"r-astar\",\"hammaddeAd\":\"ASTAR\",\"renk\":\"Beyaz\",\"renkId\":\"r-beyaz\",\"mamulRenk\":\"Beyaz\",\"mamulRenkId\":\"r-beyaz\",\"miktar\":2}"
AK="{\"id\":\"ak\",$R_,\"hammaddeUrunId\":\"r-astar\",\"hammaddeAd\":\"ASTAR\",\"renk\":\"\",\"mamulRenk\":\"Beyaz\",\"mamulRenkId\":\"r-beyaz\",\"miktar\":0,\"kullanilmaz\":true}"
KS="{\"id\":\"ks\",$R_,\"hammaddeUrunId\":\"r-kutu\",\"hammaddeAd\":\"KUTU\",\"renk\":\"Siyah\",\"renkId\":\"r-siyah\",\"mamulRenk\":\"Siyah\",\"mamulRenkId\":\"r-siyah\",\"miktar\":1,\"ambalajDegisken\":true}"
ol() { echo "$(mik rv-astar-s)/$(mik rv-astar-b)/$(mik rv-diger)/$(mik rv-mt-b40)/$(mik rv-mt-b41)/$(Q -c "select count(*) from public.car_hareket")"; }

echo "— G1 · AÇIK-8 kurgusu: açık üretim, Beyaz 40 × 5; reçetede ASTAR yalnız Siyah, DİĞER Siyah + Beyaz; işçilik aynı istekte"
REC "[$AS,$DS,$DB_]"; ATAMA g1 Dikim '{"40":5}'; i0=$(iz); m0=$(ol)
r=$(CARI=1 TESLIM g1 Dikim '{"40":5}' - "$(SATIR db -5)" "$(MAMUL 40 5)"); k "G1 ASTAR grubu Beyaz'da eşleştirilmemiş: $RET" "${r:-tamam}" "$RET"
if [ "$RET" = KR098 ]; then
  k "G1b retten sonra fiş / hareket / varyant / CARİ (işçilik) / atama / miktar AYNI; iş teslim alınmadı" "$(iz)|$(ol)|$(tamam g1)" "$i0|$m0|f"
  t=$(TAM=ali_tam CARI=1 TESLIM g1 Dikim '{"40":5}' - "$(SATIR db -5)" "$(MAMUL 40 5)")
  k "G1c ileti adımı, hammaddeyi ve rengi söyler; yapılacak işi gösterir (ilk 160 karakterde)" "$(echo "$t" | cut -c1-160 | grep -o 'KR098: Reçetede "Dikim" adımında "ASTAR" için "Beyaz" rengi eşleştirilmemiş — teslim kaydedilmedi')" 'KR098: Reçetede "Dikim" adımında "ASTAR" için "Beyaz" rengi eşleştirilmemiş — teslim kaydedilmedi'
else
  k "G1b ÖNCE (R$SURUM): teslim geçti — ASTAR HİÇ düşmedi (Siyah / Beyaz 0), DİĞER −5, mamul +5, işçilik yazıldı" "$(ol)" "0/0/-5/5/0/$(($(echo "$m0" | cut -d/ -f6) + 1))"
fi
echo "— G2 · HURDA TELAFİSİ emri (istemcide bu yolda reçete onay kapısı yok)"
Q -c "set session_replication_role = replica" -c "update public.uretim set ek = ek || '{\"hurdaTelafiKaynakId\":\"u-kaynak\"}'::jsonb where id = 'u-b'" > /dev/null
ATAMA g2 Dikim '{"41":2}'; r=$(TESLIM g2 Dikim '{"41":2}' - "$(SATIR db -2)" "$(MAMUL 41 2)"); k "G2 telafi emrinde eşleştirilmemiş ASTAR: $RET" "${r:-tamam}" "$RET"
Q -c "set session_replication_role = replica" -c "update public.uretim set ek = ek - 'hurdaTelafiKaynakId' where id = 'u-b'" > /dev/null
echo "— G3 · KISMİ teslim (yalnız 41 × 2, kalan 40 × 3)"
ATAMA g3 Dikim '{"40":3,"41":2}'; r=$(TESLIM g3 Dikim '{"41":2}' '{"40":3}' "$(SATIR db -2)" "$(MAMUL 41 2)"); k "G3 kısmi teslimde de: $RET" "${r:-tamam}" "$RET"
echo "— G4 · \"BU RENKTE KULLANILMAZ\": Beyaz için ASTAR satırı kullanilmaz (miktar 0)"
REC "[$AS,$DS,$DB_,$AK]"; ATAMA g4 Dikim '{"40":5}'; m0=$(ol)
r=$(TESLIM g4 Dikim '{"40":5}' - "$(SATIR db -5)" "$(MAMUL 40 5)"); k "G4 bilinçli kullanılmaz: kabul; ASTAR 0, DİĞER −5, mamul +5" "${r:-tamam}|$(tamam g4)|$(ol)" "tamam|t|$(echo "$m0" | awk -F/ '{printf "%s/%s/%s/%s/%s/%s", $1, $2, $3-5, $4+5, $5, $6}')"
echo "— G5 · kullanılmaz satırına TAHMİNLE tüketim: satırın kendisi gibi RENKSİZ ASTAR −5 (ASTAR'ın renksiz varyantı var — en tehlikeli tahmin)"
ATAMA g5 Dikim '{"40":5}'; i0=$(iz)
r=$(TESLIM g5 Dikim '{"40":5}' - "$(SATIR db -5)" "$(SATIR ak -5 - "")" "$(MAMUL 40 5)"); k "G5 kullanılmaz satırı tüketilemez: KR093; hiçbir şey yazılmadı, renksiz ASTAR 0" "${r:-tamam}|$(iz)|$(mik rv-astar-rs)" "KR093|$i0|0"
echo "— G6 · kullanılmaz satırının miktarı yanlışlıkla 2"
REC "[$AS,$DS,$DB_,$(echo "$AK" | sed 's/"miktar":0/"miktar":2/')]"; ATAMA g6 Dikim '{"40":1}'
r=$(TESLIM g6 Dikim '{"40":1}' - "$(SATIR db -1)" "$(MAMUL 40 1)"); k "G6 işaret miktardan önce: tüketim beklenmez" "${r:-tamam}" "$([ "$SURUM" -ge 16 ] && echo tamam || echo KR093)"
echo "— G7 · ELLE VERİLEN: DİĞER elle 7 verildi; ASTAR Beyaz'da eşleştirilmemiş"
REC "[$AS,$DS,$DB_]"; ATAMA g7 Dikim '{"40":5}' '{"verilenHammaddeler":{"r-diger|Siyah|Standart":{"verilen":7}}}'
r=$(TESLIM g7 Dikim '{"40":5}' - "$(SATIR db -7)" "$(MAMUL 40 5)"); k "G7 elle verilen başka grup eksik grubu örtmez: $RET" "${r:-tamam}" "$RET"
echo "— G8 · TAM reçete + elle verilen ASTAR + kısmi: çift tüketim koruması"
REC "[$AS,$DS,$DB_,$AB]"; ATAMA g8 Dikim '{"40":3,"41":2}' '{"verilenHammaddeler":{"r-astar|Beyaz|Standart":{"verilen":7}}}'
r=$(DUS='["r-astar|Beyaz|Standart"]' TESLIM g8 Dikim '{"41":2}' '{"40":3}' "$(SATIR ab -7 r-beyaz Beyaz)" "$(SATIR db -2)" "$(MAMUL 41 2)"); k "G8a ilk kısmi (41): elle verilen ASTAR 7 tek satırda + DİĞER −2: kabul" "${r:-tamam}|$(tamam g8)" "tamam|t"
r=$(TESLIM g8-k Dikim '{"40":3}' - "$(SATIR ab -6 r-beyaz Beyaz)" "$(SATIR db -3)" "$(MAMUL 40 3)"); k "G8b kalan (40): ASTAR YENİDEN düşülmeye çalışılır → KR093 (çift tüketim koruması)" "${r:-tamam}|$(tamam g8-k)" "KR093|f"
r=$(TESLIM g8-k Dikim '{"40":3}' - "$(SATIR db -3)" "$(MAMUL 40 3)"); k "G8c kalan (40) doğru yük (ASTAR yok, DİĞER −3): kabul — düşülen elle verilen KR098'i tetiklemez" "${r:-tamam}|$(tamam g8-k)" "tamam|t"
echo "— G9 · DEĞİŞKEN AMBALAJ (KUTU) kartı Beyaz'da yok (aynı adımda)"
REC "[$AS,$DS,$DB_,$AB,$KS]"; ATAMA g9 Dikim '{"40":1}'
r=$(TESLIM g9 Dikim '{"40":1}' - "$(SATIR ab -2 r-beyaz Beyaz)" "$(SATIR db -1)" "$(MAMUL 40 1)"); k "G9 değişken ambalaj (kutu) kartı Beyaz'da yok — kutu artık denetlenir (kullanıcı kararı): $RET" "${r:-tamam}" "$RET"
echo "— G10 · tamir işi, yalnız DİĞER seçili; ASTAR Beyaz'da eşleştirilmemiş"
REC "[$AS,$DS,$DB_]"; ATAMA g10 Dikim '{"40":1}' '{}' true '["r-diger"]'
r=$(TESLIM g10 Dikim '{"40":1}' - "$(SATIR db -1)" "$(MAMUL 40 1)"); k "G10 tamirde seçilmeyen grup aranmaz: kabul" "${r:-tamam}|$(tamam g10)" "tamam|t"
echo "— G11 · Siyah emir: bütün gruplar eşleşmiş"
UID_=u-s; ATAMA g11 Dikim '{"40":2}'
r=$(TESLIM g11 Dikim '{"40":2}' - "$(SATIR as -4)" "$(SATIR ds -2)" "$(MAMUL 40 2)"); k "G11 geriye uyum: kabul" "${r:-tamam}|$(tamam g11)" "tamam|t"
UID_=u-b
echo "— G12 · reçetesiz adım (Kesim'de satır yok)"
ATAMA g12 Kesim '{"40":1}'; r=$(TESLIM g12 Kesim '{"40":1}' - "$(MAMUL 40 1)"); k "G12 meşru tüketimsiz adım: kabul" "${r:-tamam}|$(tamam g12)" "tamam|t"

R2_='"beden":"Standart","mamulBeden":"Tüm Bedenler"'
echo "— G13 · AYNI HAMMADDENİN İKİ KARTI (SÜNGER 4 MM / 8 MM türü): e4 Siyah + Beyaz, e8 yalnız Siyah"
REC "[{\"id\":\"s4s\",\"eklemeId\":\"e4\",\"proses\":\"Dikim\",$R2_,\"hammaddeUrunId\":\"r-astar\",\"hammaddeAd\":\"ASTAR\",\"renk\":\"Siyah\",\"renkId\":\"r-siyah\",\"mamulRenk\":\"Siyah\",\"mamulRenkId\":\"r-siyah\",\"miktar\":1},{\"id\":\"s4b\",\"eklemeId\":\"e4\",\"proses\":\"Dikim\",$R2_,\"hammaddeUrunId\":\"r-astar\",\"hammaddeAd\":\"ASTAR\",\"renk\":\"Beyaz\",\"renkId\":\"r-beyaz\",\"mamulRenk\":\"Beyaz\",\"mamulRenkId\":\"r-beyaz\",\"miktar\":1},{\"id\":\"s8s\",\"eklemeId\":\"e8\",\"proses\":\"Dikim\",$R2_,\"hammaddeUrunId\":\"r-astar\",\"hammaddeAd\":\"ASTAR\",\"renk\":\"Siyah\",\"renkId\":\"r-siyah\",\"mamulRenk\":\"Siyah\",\"mamulRenkId\":\"r-siyah\",\"miktar\":2}]"
ATAMA g13 Dikim '{"40":2}'; r=$(TESLIM g13 Dikim '{"40":2}' - "$(SATIR s4b -2 r-beyaz Beyaz)" "$(MAMUL 40 2)"); k "G13 ikinci kart (e8) Beyaz'da boş — kart ayrı denetlenir: $RET (R15 kabul: e8 hiç düşmez)" "${r:-tamam}" "$RET"
echo "— G14 · ESKİ PARÇALI KART: aynı kullanım iki karta bölünmüş (p1 yalnız Siyah, p2 yalnız Beyaz)"
REC "[{\"id\":\"p1s\",\"eklemeId\":\"p1\",\"proses\":\"Dikim\",$R2_,\"hammaddeUrunId\":\"r-astar\",\"hammaddeAd\":\"ASTAR\",\"renk\":\"Siyah\",\"renkId\":\"r-siyah\",\"mamulRenk\":\"Siyah\",\"mamulRenkId\":\"r-siyah\",\"miktar\":1},{\"id\":\"p2b\",\"eklemeId\":\"p2\",\"proses\":\"Dikim\",$R2_,\"hammaddeUrunId\":\"r-astar\",\"hammaddeAd\":\"ASTAR\",\"renk\":\"Beyaz\",\"renkId\":\"r-beyaz\",\"mamulRenk\":\"Beyaz\",\"mamulRenkId\":\"r-beyaz\",\"miktar\":1}]"
ATAMA g14 Dikim '{"40":2}'; r=$(TESLIM g14 Dikim '{"40":2}' - "$(SATIR p2b -2 r-beyaz Beyaz)" "$(MAMUL 40 2)"); k "G14 parçalı kart kart bazında EKSİK görünür ($RET) — OTOMATİK birleştirilmez; kurulumdan önce 129 ile listelenip kullanıcı kararıyla düzeltilir" "${r:-tamam}" "$RET"
echo "— G15 · POZİSYON: DERİ '1. Renk' / '2. Renk' kartları; '2. Renk' yalnız iki bileşenli renkte gerekir"
P1='"proses":"Dikim","beden":"Standart","mamulBeden":"Tüm Bedenler","hammaddeUrunId":"r-astar","hammaddeAd":"ASTAR"'
REC "[{\"id\":\"d1b\",\"eklemeId\":\"d1\",\"aciklama\":\"1. Renk\",$P1,\"renk\":\"Beyaz\",\"renkId\":\"r-beyaz\",\"mamulRenk\":\"Beyaz\",\"mamulRenkId\":\"r-beyaz\",\"miktar\":1},{\"id\":\"d1k\",\"eklemeId\":\"d1\",\"aciklama\":\"1. Renk\",$P1,\"renk\":\"Siyah\",\"renkId\":\"r-siyah\",\"mamulRenk\":\"1004 - Siyah/Beyaz\",\"mamulRenkId\":\"k-1004\",\"miktar\":1},{\"id\":\"d2x\",\"eklemeId\":\"d2\",\"aciklama\":\"2. Renk\",$P1,\"renk\":\"Siyah\",\"renkId\":\"r-siyah\",\"mamulRenk\":\"1099 - Siyah/Siyah\",\"miktar\":1}]"
ATAMA g15a Dikim '{"40":1}'; r=$(TESLIM g15a Dikim '{"40":1}' - "$(SATIR d1b -1 r-beyaz Beyaz)" "$(MAMUL 40 1)"); k "G15a tek bileşenli Beyaz: '2. Renk' kartı ARANMAZ — kabul" "${r:-tamam}|$(tamam g15a)" "tamam|t"
UID_=u-k; ATAMA g15b Dikim '{"40":1}'; r=$(TESLIM g15b Dikim '{"40":1}' - "$(SATIR d1k -1)" "$(MAMUL 40 1)"); k "G15b iki bileşenli '1004 - Siyah/Beyaz': '2. Renk' kartı eksik → $RET" "${r:-tamam}" "$RET"; UID_=u-b
echo "— KUTU (değişken ambalaj): Dikim tam; Paket adımında KUTU kartı Siyah + Beyaz (reçete varsayılanı Siyah)"
K_='"proses":"Paket","beden":"Standart","mamulBeden":"Tüm Bedenler","hammaddeUrunId":"r-kutu","hammaddeAd":"KUTU","ambalajDegisken":true,"miktar":1'
REC "[$AS,$DS,$DB_,$AB,{\"id\":\"kus\",\"eklemeId\":\"ku\",$K_,\"renk\":\"Siyah\",\"renkId\":\"r-siyah\",\"mamulRenk\":\"Siyah\",\"mamulRenkId\":\"r-siyah\"},{\"id\":\"kub\",\"eklemeId\":\"ku\",$K_,\"renk\":\"Siyah\",\"renkId\":\"r-siyah\",\"mamulRenk\":\"Beyaz\",\"mamulRenkId\":\"r-beyaz\"}]"
AMB() { Q -c "set session_replication_role = replica" -c "update public.uretim set ambalaj = $1 where id = 'u-b'" > /dev/null; }
AMB null; ATAMA g16 Dikim '{"40":1}'; r=$(TESLIM g16 Dikim '{"40":1}' - "$(SATIR ab -2 r-beyaz Beyaz)" "$(SATIR db -1)" "$(MAMUL 40 1)"); k "G16 ÖNCEKİ adım (Dikim) kutu seçilmeden teslim: kabul (kutu yalnız kendi adımında)" "${r:-tamam}|$(tamam g16)" "tamam|t"
KRET=$([ "$SURUM" -ge 16 ] && echo KR099 || echo tamam)
ATAMA g17 Paket '{"40":1}'; i0=$(iz); r=$(TESLIM g17 Paket '{"40":1}' - "$(SATIR kub -1)" "$(MAMUL 40 1)"); k "G17 Paket, kutu SEÇİLMEMİŞ (varsayılan Siyah tahminle düşmez): $KRET" "${r:-tamam}" "$KRET"
[ "$KRET" = KR099 ] && { k "G17b retten sonra hiçbir şey yazılmadı" "$(iz)" "$i0"; t=$(TAM=ali_tam TESLIM g17 Paket '{"40":1}' - "$(SATIR kub -1)" "$(MAMUL 40 1)"); k "G17c ileti kutuyu ve yapılacak işi söyler" "$(echo "$t" | grep -o 'KR099: "UB-1" üretiminde "Paket" adımında kutu seçilmemiş ("KUTU") — teslim kaydedilmedi')" 'KR099: "UB-1" üretiminde "Paket" adımında kutu seçilmemiş ("KUTU") — teslim kaydedilmedi'; }
AMB "'{\"kutusuz\":true}'::jsonb"; ATAMA g18 Paket '{"40":1}'; k0=$(mik rv-kutu); r=$(TESLIM g18 Paket '{"40":1}' - "$(MAMUL 40 1)"); k "G18 bilinçli KUTUSUZ: kabul, kutu düşmez (R15: KR093 — kutu bekleniyordu)" "${r:-tamam}|$(mik rv-kutu)" "$([ "$SURUM" -ge 16 ] && echo "tamam|$k0" || echo "KR093|$k0")"
ATAMA g19 Paket '{"40":1}'; r=$(TESLIM g19 Paket '{"40":1}' - "$(SATIR kub -1)" "$(MAMUL 40 1)"); k "G19 kutusuz emirde kutu tüketimi gönderilirse: KR093 (tahminle tüketim yok)" "${r:-tamam}" "$([ "$SURUM" -ge 16 ] && echo KR093 || echo tamam)"
AMB "'{\"renk\":\"Beyaz\"}'::jsonb"; ATAMA g20 Paket '{"40":1}'; b0=$(mik rv-kutu-b)
r=$(TESLIM g20 Paket '{"40":1}' - "$(echo "$(SATIR kub -1 r-beyaz Beyaz)" | sed 's/"receteProses"/"ambalajRengi":true,"receteProses"/')" "$(MAMUL 40 1)"); k "G20 kutu rengi SEÇİLMİŞ (Beyaz): kabul, Beyaz kutu −1" "${r:-tamam}|$(mik rv-kutu-b)" "tamam|$(echo "$b0 - 1" | bc)"
echo "— OTOMATİK KUTU (sürüm 17): \"İşi Ver\" dokunulmayan hücreye reçete beklentisini yazar; kutu emirde seçilmemişse VARSAYILAN renkle (Siyah)"
echo "  verilenHammaddeler'e girer. Sürüm 16 bu anahtarı seçim sayıyordu (KR099 aşılıyordu); sürüm 17'de seçim yalnız emirdeki ambalaj kaydı."
OTO='{"verilenHammaddeler":{"r-kutu|Siyah|Standart":{"urunId":"r-kutu","renk":"Siyah","beden":"Standart","beklenen":1,"verilen":1}}}'
ELLE='{"verilenHammaddeler":{"r-kutu|Siyah|Standart":{"urunId":"r-kutu","renk":"Siyah","beden":"Standart","beklenen":1,"verilen":3}}}'
K17=$([ "$SURUM" -ge 17 ] && echo KR099 || echo tamam)
AMB null; ATAMA g21 Paket '{"40":1}' "$OTO"; i0=$(iz); s0=$(mik rv-kutu)
r=$(TESLIM g21 Paket '{"40":1}' - "$(SATIR kub -1)" "$(MAMUL 40 1)"); k "G21 seçimsiz + OTOMATİK verilen kutu, varsayılan Siyah −1 gönderilir (atölye / barkod / 1.744.107 yolu): $K17" "${r:-tamam}" "$K17"
[ "$K17" = KR099 ] && k "G21b retten sonra hiçbir şey yazılmadı (fiş, hareket, atama, Siyah kutu)" "$(iz)|$(mik rv-kutu)" "$i0|$s0" || k "G21b (sürüm 16 AÇIĞI) varsayılan Siyah kutu TAHMİNLE düştü" "$(mik rv-kutu)" "$(echo "$s0 - 1" | bc)"
ATAMA g21e Paket '{"40":1}' "$ELLE"; i0=$(iz)
r=$(TESLIM g21e Paket '{"40":1}' - "$(SATIR kub -3)" "$(MAMUL 40 1)"); k "G21c seçimsiz + ELLE değiştirilmiş verilen kutu (3; renk yine varsayılan — iş verme ekranında renk seçilmez): $K17" "${r:-tamam}" "$K17"
[ "$K17" = KR099 ] && k "G21d retten sonra hiçbir şey yazılmadı" "$(iz)" "$i0"
ATAMA g21y Paket '{"40":1}' "$OTO"; i0=$(iz)
r=$(TESLIM g21y Paket '{"40":1}' - "$(MAMUL 40 1)"); if [ "$SURUM" -ge 17 ]; then k "G21e seçimsiz + otomatik verilen kutu, kutu satırı HİÇ gönderilmez: KR099" "${r:-tamam}" "KR099"; else echo "  · G21e (sürüm $SURUM, yalnız gözlem) seçimsiz + otomatik verilen, kutu satırı yok: ${r:-tamam}"; fi
ATAMA g21k Paket '{"40":2}' "$OTO"; i0=$(iz)
r=$(DUS='["r-kutu|Siyah|Standart"]' TESLIM g21k Paket '{"40":1}' '{"40":1}' "$(SATIR kub -1)" "$(MAMUL 40 1)"); k "G21f seçimsiz KISMİ teslim (2'nin 1'i) + otomatik verilen: $K17" "${r:-tamam}" "$K17"
AMB "'{\"renk\":\"Siyah\"}'::jsonb"; ATAMA g22 Paket '{"40":1}' "$ELLE"; s0=$(mik rv-kutu)
r=$(TESLIM g22 Paket '{"40":1}' - "$(echo "$(SATIR kub -3)" | sed 's/"receteProses"/"ambalajRengi":true,"receteProses"/')" "$(MAMUL 40 1)"); k "G22 BİLİNÇLİ seçim Siyah (= verilenin rengi): kabul, elle verilen 3 düşer" "${r:-tamam}|$(mik rv-kutu)" "tamam|$(echo "$s0 - 3" | bc)"
AMB "'{\"renk\":\"Beyaz\"}'::jsonb"; ATAMA g23 Paket '{"40":1}' "$OTO"; s0=$(mik rv-kutu); b0=$(mik rv-kutu-b)
r=$(TESLIM g23 Paket '{"40":1}' - "$(echo "$(SATIR kub -1 r-beyaz Beyaz)" | sed 's/"receteProses"/"ambalajRengi":true,"receteProses"/')" "$(MAMUL 40 1)"); k "G23 BİLİNÇLİ seçim Beyaz, otomatik verilen Siyah: kabul, Beyaz −1, Siyah 0 (verilen anahtarı seçilen renge uymuyor)" "${r:-tamam}|$(mik rv-kutu-b)|$(mik rv-kutu)" "tamam|$(echo "$b0 - 1" | bc)|$s0"
ATAMA g24 Paket '{"40":2}' "$OTO"; b0=$(mik rv-kutu-b)
r=$(TESLIM g24 Paket '{"40":1}' '{"40":1}' "$(echo "$(SATIR kub -1 r-beyaz Beyaz)" | sed 's/"receteProses"/"ambalajRengi":true,"receteProses"/')" "$(MAMUL 40 1)"); k "G24a KISMİ (2'nin 1'i), seçim Beyaz: kabul, Beyaz −1" "${r:-tamam}|$(mik rv-kutu-b)" "tamam|$(echo "$b0 - 1" | bc)"
r=$(TESLIM g24-k Paket '{"40":1}' - "$(echo "$(SATIR kub -1 r-beyaz Beyaz)" | sed 's/"receteProses"/"ambalajRengi":true,"receteProses"/')" "$(MAMUL 40 1)"); k "G24b kalan 1: kabul, Beyaz toplam −2 (çift tüketim yok)" "${r:-tamam}|$(mik rv-kutu-b)" "tamam|$(echo "$b0 - 2" | bc)"
AMB "'{\"kutusuz\":true}'::jsonb"; ATAMA g25 Paket '{"40":1}' "$OTO"; s0=$(mik rv-kutu)
r=$(TESLIM g25 Paket '{"40":1}' - "$(MAMUL 40 1)"); k "G25 KUTUSUZ + otomatik verilen kutu: kabul, kutu düşmez (R15: KR093 — kutusuzu tanımaz)" "${r:-tamam}|$(mik rv-kutu)" "$([ "$SURUM" -ge 16 ] && echo tamam || echo KR093)|$s0"
r=$(ATAMA g25b Paket '{"40":1}' "$OTO"; TESLIM g25b Paket '{"40":1}' - "$(SATIR kub -1)" "$(MAMUL 40 1)"); k "G25b KUTUSUZ emre verilen kutu tüketimi gönderilirse: KR093 (R15: kabul)" "${r:-tamam}" "$([ "$SURUM" -ge 16 ] && echo KR093 || echo tamam)"
AMB null
echo "SONUÇ: $gecen geçti · $kalan kaldı"
