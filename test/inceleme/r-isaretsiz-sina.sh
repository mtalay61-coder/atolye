#!/usr/bin/env bash
# PAKET R SÜRÜM 15 — İŞARETSİZ / BAĞSIZ ÜRETİM FİŞİ (KR097; AÇIK-2, kullanıcı kararı "B") SUNUCU SINAMASI (1 Aralık).
# Kullanıcı: "İşaretsiz üretim teslimi ve ara proses reddedilsin; ret sonrasında hiçbir kayıt veya miktar değişmesin. İşaretli geçerli
# teslimler, kısmi teslimler, elle verilmiş hammaddeler ve reçetesiz üretimin mevcut geçerli akışı çalışmaya devam etsin. Ayrıca yalnız
# receteTuketimi: true göndermenin yeterli olmadığını doğrula: işaretli fakat tüketimi eksik veya yanlış fişler sunucu denetimlerinden
# geçemesin. Üretim bağlantısını boş bırakarak kuralın aşılması ihtimalini de sına."
# Yük istemcinin gönderdiği biçimde (oturum açmış kullanıcı, fis_kes); yardımcılar r-teslim-beden-sina.sh'tan. Emir u-t Siyah 40×5 + 41×5;
# reçete Dikim: ASTAR t40 2/çift (40), t41 3/çift (41), DİĞER tall 1/çift (Tüm Bedenler); Boya ara proses (reçete satırı tboya).
#   I   işaretsiz: teslim (I1), ara proses (I2), işçilik / para fişi + iş teslimi (I3) → KR097; fiş / hareket / varyant / atama / miktar AYNI
#   B   bağ boş / yanlış (işaretli): fiş uretimId boş (B1), boş + satırda var (B2), kayıtsız üretim (B3), satır başka üretime (B4),
#       türü "Giriş" ama satırı üretime bağlı (B5), türü "Giriş", hiç bağ yok ama aynı istekte iş teslim alınıyor (B6) → KR097
#   T   işaretli ama tüketim eksik / yanlış: hiç tüketim (T1), yanlış miktar (T2), teslimde olmayan bedenin satırı (T3), eksik satır (T4),
#       reçete bağı olmayan adla tüketim (T5), başka ürünün reçete satırı (T6), tüketimsiz işçilik fişi (T7) → reddedilir
#   G   geçerli akışlar: işaretli tam teslim (G1), kısmi + kalan (G2, G3), elle verilen (G4), reçetesiz üretim (G5), işaretli ara proses (G6),
#       eski işaretsiz teslimin GERİ ALINMASI (fis_iptal) (G7) → kabul
#   S   sınır (bilgi): bağsız genel stok girişi (Giriş fişi, üretim bağı ve atama yok) teslim değildir, kabul edilir (S1)
cd "$(dirname "$0")/../.."; G=stok-v2/guvenlik; DB=ri_sina; SABLON=${1:-b12_vosyr15}; gecen=0; kalan=0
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
IPTAL() { local sat=$(Q -c "select jsonb_build_object('id', id, 'uretim_id', uretim_id, 'proses', proses, 'beden_miktarlari', beden_miktarlari, 'miktar', miktar, 'verildi_mi', true, 'tamamlandi_mi', false, 'ek', ek)::text from public.uretim_atamalari where id = '$2'")
  ali "select public.fis_iptal('{\"no\":\"$1\",\"alt\":{\"uretim_atamalari\":{\"satirlar\":[$sat],\"sil\":[]}}}'::jsonb)"; }
SURUM=$(Q -c "select public.rct_surum()"); RET=$([ "$SURUM" -ge 15 ] && echo KR097 || echo tamam)
echo "r-isaretsiz-sina · şablon $SABLON · Paket R: $(durum) · sürüm $SURUM · beklenen (I, B): $RET"
SONFIS() { Q -c "select id from public.stk_fis where uretim_id = 'u-t' and not iptal order by olusturma desc, id desc limit 1"; }
ol() { echo "$(iz)|$(mik rv-siyah)/$(mik rv-diger)/$(mik rv-mt-s40)/$(mik rv-mt-s41)"; }
# HAM <fiş json> <stok satırları json> [alt json]: istemcinin yükünü elle kurar (bağ boş / yanlış denemeleri için)
HAM() { local n=$(date +%s%N)$RANDOM; ${TAM:-ali} "select public.fis_kes('{\"istek\":\"ri-$n\",\"fis\":$1,\"stok\":{\"satirlar\":$2}${3:+,\"alt\":$3}}'::jsonb)"; }
FIS() { echo "{\"tur\":\"${1:-Üretim}\",\"onek\":\"${2:-ÜRT}\",\"kaynak\":\"${1:-Üretim}\",\"aile\":\"stok\",\"defter\":\"Genel\"${3:+,\"uretimId\":\"$3\"},\"kalemler\":[],\"ek\":{\"proses\":\"Dikim\",\"uretimFisAdi\":\"UT-Dikim-ham\"${4-,\"receteTuketimi\":true}}}"; }
MS() { echo "{\"id\":\"ri-m-$(date +%s%N)$RANDOM\",\"urunId\":\"r-mt\",\"renkId\":\"r-siyah\",\"renk\":\"Siyah\",\"olcuId\":\"b-40\",\"olcu\":\"40\",\"miktar\":$1${2:+,\"uretimId\":\"$2\"}}"; }
ATS() { echo "{\"uretim_atamalari\":{\"satirlar\":[{\"id\":\"$1\",\"uretim_id\":\"u-t\",\"proses\":\"Dikim\",\"beden_miktarlari\":{\"40\":2},\"miktar\":2,\"verildi_mi\":true,\"tamamlandi_mi\":true,\"sonuc\":{\"saglam\":{\"40\":2},\"tamir\":[],\"hurda\":[]}}],\"sil\":[]}}"; }
Q -c "set session_replication_role = replica" -c "insert into public.uretim (id, siparis_no, urun_id, renk) values ('u-baska', 'UB-1', 'r-mt', 'Siyah') on conflict do nothing" > /dev/null

echo "— I · işaretsiz (eski istemci) üretim fişleri"
ATAMA aI1 Dikim '{"40":5,"41":5}'; o0=$(ol)
r=$(ISARET="" TESLIM aI1 Dikim '{"40":5,"41":5}' - "$(SATIR t40 -10)" "$(SATIR t41 -15)" "$(SATIR tall -10)" "$(MAMUL 40 5)" "$(MAMUL 41 5)"); k "I1 işaretsiz TESLİM (tüketim doğru olsa da): $RET" "${r:-tamam}" "$RET"
[ "$RET" = KR097 ] && k "I1b retten sonra fiş, hareket, varyant, atama ve miktarlar AYNI; iş teslim alınmadı" "$(ol)|$(tamam aI1)" "$o0|f"
o0=$(ol); r=$(ISARET="" TESLIM - Boya '{}' - "$(SATIR tboya -10)" "$(MAMUL 40 1)"); k "I2 işaretsiz ARA PROSES (Boya): $RET" "${r:-tamam}" "$RET"
[ "$RET" = KR097 ] && k "I2b retten sonra hiçbir şey değişmedi" "$(ol)" "$o0"
# HAMP <işaret: "" | ,"receteTuketimi":true> <atama>: stok satırı olmayan işçilik fişi (aile para, cari satırı) + aynı istekte iş teslimi
HAMP() { local n=$(date +%s%N)$RANDOM; ${TAM:-ali} "select public.fis_kes('{\"istek\":\"ri-p-$n\",\"fis\":{\"tur\":\"Üretim\",\"onek\":\"ÜRT\",\"kaynak\":\"Üretim\",\"aile\":\"para\",\"defter\":\"Genel\",\"uretimId\":\"u-t\",\"kalemler\":[],\"tutar\":10,\"cariId\":\"ekr-musteri\",\"ek\":{\"proses\":\"Dikim\"$1}},\"stok\":{\"satirlar\":[]},\"cari\":{\"satirlar\":[{\"id\":\"ri-ch-$n\",\"cari_id\":\"ekr-musteri\",\"tutar\":10,\"yon\":\"alacak\",\"uretim_id\":\"u-t\",\"ek\":{}}]},\"alt\":$(ATS $2)}'::jsonb)"; }
ATAMA aI3 Dikim '{"40":2}'; o0=$(ol); r=$(HAMP "" aI3); k "I3 işaretsiz İŞÇİLİK (para) teslimi — stok satırı yok, cari satırı + iş teslimi: $RET" "${r:-tamam}" "$RET"
[ "$RET" = KR097 ] && k "I3b iş teslim alınmadı, cari / fiş / hareket / miktar AYNI" "$(ol)|$(tamam aI3)|$(Q -c "select count(*) from public.car_hareket")" "$o0|f|$(Q -c "select count(*) from public.car_hareket")"
[ "$RET" = KR097 ] && { t=$(ISARET="" TAM=ali_tam TESLIM aI1 Dikim '{"40":5,"41":5}' - "$(MAMUL 40 5)"); k "I4 ileti ilk 160 karakterde nedeni ve yapılacak işi söyler" "$(echo "$t" | grep -o 'Üretim teslimi reçete tüketim işareti taşımıyor (eski uygulama) — teslim kaydedilmedi. Uygulamayı yenileyip yeniden deneyin.')" 'Üretim teslimi reçete tüketim işareti taşımıyor (eski uygulama) — teslim kaydedilmedi. Uygulamayı yenileyip yeniden deneyin.'; }

echo "— B · üretim bağı boş / yanlış (hepsi İŞARETLİ)"
ATAMA aB6 Dikim '{"40":2}'; o0=$(ol)
r=$(HAM "$(FIS Üretim ÜRT)" "[$(MS 2)]"); k "B1 üretim fişi, uretimId BOŞ, satırlarda da yok (işaretli; R8–R14 hepsi atlanırdı): $RET" "${r:-tamam}" "$RET"
r=$(HAM "$(FIS Üretim ÜRT)" "[$(MS 2 u-t)]"); k "B2 fiş uretimId boş, satır u-t'ye bağlı: $RET" "${r:-tamam}" "$RET"
r=$(HAM "$(FIS Üretim ÜRT u-yok)" "[$(MS 2 u-yok)]"); k "B3 sunucuda olmayan üretim (u-yok): $RET" "${r:-tamam}" "$RET"
r=$(HAM "$(FIS Üretim ÜRT u-t)" "[$(MS 2 u-baska)]"); k "B4 fiş u-t, satır BAŞKA üretime (u-baska) bağlı: $RET" "${r:-tamam}" "$RET"
r=$(HAM "$(FIS Giriş GRS '' '')" "[$(MS 2 u-t)]"); k "B5 türü 'Giriş', işaretsiz, satır u-t'ye bağlı (üretim fişi sayılır): $RET" "${r:-tamam}" "$RET"
r=$(HAM "$(FIS Giriş GRS '' '')" "[$(MS 2)]" "$(ATS aB6)"); k "B6 türü 'Giriş', hiç üretim bağı yok, ama aynı istekte iş TESLİM ALINIYOR (tüketimsiz kapatma): $RET" "${r:-tamam}|$(tamam aB6)" "$RET|$([ "$RET" = KR097 ] && echo f || echo t)"
[ "$RET" = KR097 ] && k "B1–B6 retten sonra fiş / hareket / varyant / atama / miktar AYNI" "$(ol)" "$o0"

echo "— T · işaretli ama tüketim eksik / yanlış (receteTuketimi: true tek başına yetmez)"
ATAMA aT Dikim '{"40":5,"41":5}'; ATAMA aT3 Dikim '{"40":5,"41":5}'; ATAMA aT7 Dikim '{"40":2}'; o0=$(ol)
r=$(TESLIM aT Dikim '{"40":5,"41":5}' - "$(MAMUL 40 5)" "$(MAMUL 41 5)"); k "T1 işaretli, hiç tüketim yok (yalnız mamul): reddedilir" "${r:-tamam}" "KR093"
r=$(TESLIM aT Dikim '{"40":5,"41":5}' - "$(SATIR t40 -9)" "$(SATIR t41 -15)" "$(SATIR tall -10)" "$(MAMUL 40 5)" "$(MAMUL 41 5)"); k "T2 yanlış miktar (t40 9, olması gereken 10): reddedilir" "${r:-tamam}" "KR093"
r=$(TESLIM aT3 Dikim '{"41":5}' '{"40":5}' "$(SATIR t40 -10)" "$(SATIR tall -5)" "$(MAMUL 41 5)"); k "T3 yalnız 41 teslim, 40'ın satırıyla tüketim: reddedilir" "${r:-tamam}" "KR093"
r=$(TESLIM aT Dikim '{"40":5,"41":5}' - "$(SATIR t40 -10)" "$(SATIR tall -10)" "$(MAMUL 40 5)" "$(MAMUL 41 5)"); k "T4 eksik satır (t41 yok): reddedilir" "${r:-tamam}" "KR093"
ADLI='{"id":"ri-adli-1","urunId":"r-astar","renkId":"r-siyah","renk":"Siyah","olcuId":null,"olcu":null,"miktar":-25,"uretimId":"u-t"}'
r=$(TESLIM aT Dikim '{"40":5,"41":5}' - "$ADLI" "$(SATIR tall -10)" "$(MAMUL 40 5)" "$(MAMUL 41 5)"); k "T5 ASTAR reçete BAĞI OLMADAN adla (25): beklenen bağlı satırlar eksik → reddedilir" "${r:-tamam}" "KR093"
Q -c "set session_replication_role = replica" -c "insert into public.urunler (id, ad, kategori, recete) values ('r-baska', 'BAŞKA', 'Mamul', '[{\"id\":\"bx\",\"proses\":\"Dikim\",\"hammaddeUrunId\":\"r-astar\",\"hammaddeAd\":\"ASTAR\",\"renk\":\"Siyah\",\"renkId\":\"r-siyah\",\"beden\":\"Standart\",\"mamulRenk\":\"Siyah\",\"mamulRenkId\":\"r-siyah\",\"mamulBeden\":\"Tüm Bedenler\",\"miktar\":1}]') on conflict do nothing" > /dev/null
BASKA='{"id":"ri-bx-1","urunId":"r-astar","renkId":"r-siyah","renk":"Siyah","olcuId":null,"olcu":null,"miktar":-10,"receteSatirId":"bx","receteUrunId":"r-baska","uretimId":"u-t","receteMiktar":1,"receteProses":"Dikim"}'
r=$(TESLIM aT Dikim '{"40":5,"41":5}' - "$BASKA" "$(SATIR t41 -15)" "$(SATIR tall -10)" "$(MAMUL 40 5)" "$(MAMUL 41 5)"); k "T6 başka ürünün reçete satırıyla tüketim: reddedilir" "$(echo ${r:-tamam} | grep -o 'KR08[0-9]\|KR09[0-9]\|tamam')" "$(echo ${r:-tamam} | grep -o 'KR08[0-9]\|KR09[0-9]')"
k "T6b ret kodu bir sunucu reddi (tamam değil)" "$([ -n "$r" ] && echo red || echo tamam)" "red"
r=$(HAMP ',"receteTuketimi":true' aT7); k "T7 işaretli İŞÇİLİK fişi (stok satırı yok) — adımın reçetesinde hammadde var, tüketim yok: reddedilir" "${r:-tamam}|$(tamam aT7)" "KR093|f"
k "T1–T7 hiçbir şey değişmedi; iş teslim alınmadı" "$(ol)|$(tamam aT)" "$o0|f"

echo "— G · geçerli akışlar sürer"
r=$(TESLIM aT Dikim '{"40":5,"41":5}' - "$(SATIR t40 -10)" "$(SATIR t41 -15)" "$(SATIR tall -10)" "$(MAMUL 40 5)" "$(MAMUL 41 5)"); k "G1 işaretli doğru tam teslim: kabul" "${r:-tamam}|$(tamam aT)" "tamam|t"
ATAMA aG2 Dikim '{"40":5,"41":5}'; r=$(TESLIM aG2 Dikim '{"41":5}' '{"40":5}' "$(SATIR t41 -15)" "$(SATIR tall -5)" "$(MAMUL 41 5)"); k "G2 kısmi teslim (41 × 5): kabul" "${r:-tamam}" "tamam"
r=$(TESLIM aG2-k Dikim '{"40":5}' - "$(SATIR t40 -10)" "$(SATIR tall -5)" "$(MAMUL 40 5)"); k "G3 kalan teslim (40 × 5): kabul" "${r:-tamam}|$(tamam aG2-k)" "tamam|t"
A='r-astar|Siyah|Standart'
ATAMA aG4 Dikim '{"40":5,"41":5}' "{\"verilenHammaddeler\":{\"$A\":{\"verilen\":30}}}"; r=$(TESLIM aG4 Dikim '{"40":5,"41":5}' - "$(SATIR t40 -30)" "$(SATIR tall -10)" "$(MAMUL 40 5)" "$(MAMUL 41 5)"); k "G4 elle verilen ASTAR (30) tek satırda: kabul" "${r:-tamam}" "tamam"
Q -c "set session_replication_role = replica" -c "update public.urunler set recete = '[]'::jsonb where id = 'r-mt'" > /dev/null
ATAMA aG5 Dikim '{"40":2}'; r=$(TESLIM aG5 Dikim '{"40":2}' - "$(MAMUL 40 2)"); k "G5 reçetesiz üretim, işaretli, yalnız mamul: kabul" "${r:-tamam}|$(tamam aG5)" "tamam|t"
ATAMA aG0 Dikim '{"40":2}'; r=$(HAMP ',"receteTuketimi":true' aG0); k "G0 işaretli İŞÇİLİK (para) teslimi, reçetesiz üretim: kabul" "${r:-tamam}|$(tamam aG0)" "tamam|t"
Q -c "set session_replication_role = replica" -c "update public.urunler set recete = '[{\"id\":\"tboya\",\"proses\":\"Boya\",\"hammaddeUrunId\":\"r-diger\",\"hammaddeAd\":\"DİĞER\",\"renk\":\"Siyah\",\"renkId\":\"r-siyah\",\"beden\":\"Standart\",\"mamulRenk\":\"Siyah\",\"mamulRenkId\":\"r-siyah\",\"mamulBeden\":\"Tüm Bedenler\",\"miktar\":1}]'::jsonb where id = 'r-mt'" > /dev/null
r=$(TESLIM - Boya '{}' - "$(SATIR tboya -10)"); k "G6 işaretli ara proses (Boya, emrin tamamı 10 çift): kabul" "${r:-tamam}" "tamam"
# G7: canlıdaki gibi ESKİ (işaretsiz) bir teslim fişi — bugün yazılamaz, sunucuya doğrudan (bakım oturumu) konur; kullanıcı geri alır.
Q -c "set session_replication_role = replica" -c "insert into public.stk_fis (id, tur, kaynak, uretim_id, tarih, ek) values ('ÜRT-ESKI-1', 'Üretim', 'Üretim', 'u-t', now(), '{\"proses\":\"Dikim\"}')" \
  -c "insert into public.stk_hareket (id, fis_id, varyant_id, urun_id, miktar, kaynak, tarih, uretim_id) values ('ri-eski-m', 'ÜRT-ESKI-1', 'rv-mt-s40', 'r-mt', 2, 'Üretim', now(), 'u-t')" > /dev/null
m0=$(mik rv-mt-s40); r=$(ali "select public.fis_iptal('{\"no\":\"ÜRT-ESKI-1\"}'::jsonb)"); k "G7 eski işaretsiz teslim fişinin GERİ ALINMASI (fis_iptal bu kurala girmez): kabul, mamul −2 geri" "${r:-tamam}|$(Q -c "select (iptal)::text from public.stk_fis where id = 'ÜRT-ESKI-1'")|$(Q -c "select ($(mik rv-mt-s40) - ($m0))::float")" "tamam|true|-2"

echo "— S · sınır (bilgi)"
r=$(HAM "$(FIS Giriş GRS '' '')" "[$(MS 1)]"); k "S1 bağsız genel stok girişi (Giriş, üretim bağı ve atama yok): teslim değil, kabul — fiş kuralları (9) kapalıyken stoğa doğrudan yazma da bu paketin kapsamı dışında" "${r:-tamam}" "tamam"
echo "SONUÇ: $gecen geçti · $kalan kaldı"
