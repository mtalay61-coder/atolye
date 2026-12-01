#!/usr/bin/env bash
# PAKET R SÜRÜM 12 — REÇETE AÇIĞI (KR094) SUNUCU SINAMASI (1 Aralık). Yalnız yerel PostgreSQL (şablon: S + Y + R).
# Kullanıcı: "Bu proseste reçete satırı bulunduğu hâlde üretimin rengine hiçbir satır uymuyorsa teslim durdurulsun. Proseste hiç reçete
# satırı yoksa mevcut meşru akış korunsun. Yalnız onay sorusu, hatalı teslimi engellemez."
# İstemcinin yükü (fis_kes) doğrudan, oturum açmış kullanıcı (authenticated) olarak gönderilir; yardımcılar r-teslim-beden-sina.sh'tan.
#   A  Kesim satırı yalnız TABA mamul için, emir Siyah, işaretli teslim yalnız mamul → KR094; fiş / hareket / varyant / atama AYNI
#   B  Kesim'de reçete satırı HİÇ yok → meşru, kabul (bugünkü yol)
#   C  A'nın yükü İŞARETSİZ (eski istemci) → bugünkü yol, kabul (kapsam dışı — eski istemcide hiçbir teslim denetimi yok)
#   D  tamir işi, hiçbir hammadde seçilmemiş, satır rengi uymuyor → sayılacak satır yok, kabul
#   E  satırın hammaddesi kayıtlı değil (silinmiş kart) → sayılmaz, kabul
#   F  satırın mamul rengi ADI farklı ama KİMLİĞİ emrinki → uyar (KR094 değil); tüketimsiz teslim KR093, tüketimli yük satır kuralına (KR081) takılır
#   G  aynı proseste bir satır uyuyor, bir satır uymuyor → yalnız uyan tüketilir, kabul (KR094 yalnız HİÇBİRİ uymazsa)
#   H  ara proses (Boya) satırı uymuyor → ara proses de aynı kurala tabi: KR094
#   K  sürüm 13 ürün düzeyi (AÇIK-4): eşleşmeyen renk, varsayılan 'Üretim' adımı (canlı olay), eski istemci, adla değil reçeteyle karar,
#      renk adı değişikliği (kimlikle uyar), aynı adlı farklı kimlik, reçetesiz ürün, meşru tüketimsiz proses, silinmiş hammaddeli satır
# Sürüm 11'de (ÖNCE) A ve H kabul edilir — bu betik her şablonda koşulur, beklenti sürüme göre.
cd "$(dirname "$0")/../.."; G=stok-v2/guvenlik; DB=rk_sina; SABLON=${1:-b12_vosyr12}; gecen=0; kalan=0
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
SURUM=$(Q -c "select public.rct_surum()"); RET=$([ "$SURUM" -ge 12 ] && echo KR094 || echo tamam)
R13=$([ "$SURUM" -ge 13 ] && echo KR095 || echo tamam)   # ürün düzeyi renk açığı (sürüm 13)
# Sürüm 15 (KR097, AÇIK-2): işaretsiz (eski istemci) üretim fişi her şeyden önce reddedilir.
ESKI=$([ "$SURUM" -ge 15 ] && echo KR097 || echo tamam); ESKI13=$([ "$SURUM" -ge 15 ] && echo KR097 || echo $R13)
echo "r-recete-acik-sina · şablon $SABLON · Paket R: $(durum) · sürüm $SURUM · beklenen (A, H): $RET"
REC() { Q -c "set session_replication_role = replica" -c "update public.urunler set recete = '$1'::jsonb where id = 'r-mt'" > /dev/null; }
S_='"hammaddeUrunId":"r-diger","hammaddeAd":"DİĞER","renk":"Siyah","renkId":"r-siyah","beden":"Standart","mamulBeden":"Tüm Bedenler","miktar":1'
TABA='"mamulRenk":"Taba","mamulRenkId":"srenk-b0f70f1be079"'; SIYAH='"mamulRenk":"Siyah","mamulRenkId":"r-siyah"'
# A–H adım düzeyini (KR094) sınar: ürünün BAŞKA bir adımında (Paket) Siyah satırı vardır → ürün düzeyi (KR095) devreye girmez.
PS_="{\"id\":\"ps\",\"proses\":\"Paket\",$S_,$SIYAH}"
echo "— A · Kesim satırı yalnız Taba mamul için; emir Siyah; teslim yalnız mamul (işaretli)"
REC "[{\"id\":\"kt\",\"proses\":\"Kesim\",$S_,$TABA},$PS_]"
ATAMA aA Kesim '{"40":2}'; i0=$(iz); m0="$(mik rv-diger)/$(mik rv-mt-s40)"
r=$(TESLIM aA Kesim '{"40":2}' - "$(MAMUL 40 2)"); k "A1 proses satırı var, hiçbiri emrin rengine uymuyor: $RET" "${r:-tamam}" "$RET"
if [ "$RET" = KR094 ]; then k "A2 retten sonra fiş, hareket, varyant, atama ve miktarlar AYNI; iş teslim alınmadı" "$(iz)|$(mik rv-diger)/$(mik rv-mt-s40)|$(tamam aA)" "$i0|$m0|f"
  t=$(TAM=ali_tam TESLIM aA Kesim '{"40":2}' - "$(MAMUL 40 2)"); k "A3 ileti (istemcinin gösterdiği ilk 160 karakterde) adımı, rengi ve yapılacak işi söyler" "$(echo "$t" | grep -o 'Reçetede "Kesim" adımının "Siyah" rengine uyan satırı yok — teslim kaydedilmedi. Reçeteye bu rengin satırını ekleyin')" 'Reçetede "Kesim" adımının "Siyah" rengine uyan satırı yok — teslim kaydedilmedi. Reçeteye bu rengin satırını ekleyin'; fi
echo "— B · Kesim'de reçete satırı hiç yok (Dikim satırı var, Siyah)"
REC "[{\"id\":\"dk\",\"proses\":\"Dikim\",$S_,$SIYAH}]"
ATAMA aB Kesim '{"40":2}'; r=$(TESLIM aB Kesim '{"40":2}' - "$(MAMUL 40 2)"); k "B1 tüketimi olmayan proses: kabul, iş teslim alındı" "${r:-tamam}|$(tamam aB)" "tamam|t"
echo "— C · A'nın durumu, İŞARETSİZ yük (eski istemci)"
REC "[{\"id\":\"kt\",\"proses\":\"Kesim\",$S_,$TABA},$PS_]"
ATAMA aC Kesim '{"40":2}'; r=$(ISARET="" TESLIM aC Kesim '{"40":2}' - "$(MAMUL 40 2)"); k "C1 eski istemci (işaretsiz): $([ "$SURUM" -ge 15 ] && echo "KR097 (sürüm 15), atama açık" || echo "bugünkü yol, kabul")" "${r:-tamam}|$(tamam aC)" "$([ "$SURUM" -ge 15 ] && echo "KR097|f" || echo "tamam|t")"
echo "— D · tamir işi, hammadde seçilmemiş, satır rengi uymuyor"
ATAMA aD Kesim '{"40":2}' '{}' true '[]'; r=$(TESLIM aD Kesim '{"40":2}' - "$(MAMUL 40 2)"); k "D1 tamirde seçilen hammadde yok → sayılacak satır yok: kabul" "${r:-tamam}|$(tamam aD)" "tamam|t"
echo "— E · satırın hammaddesi kayıtlı değil"
REC "[{\"id\":\"ke\",\"proses\":\"Kesim\",\"hammaddeUrunId\":\"yok-kart\",\"hammaddeAd\":\"SİLİNMİŞ\",\"renk\":\"Siyah\",\"beden\":\"Standart\",\"mamulBeden\":\"Tüm Bedenler\",\"miktar\":1,$TABA}]"
ATAMA aE Kesim '{"40":2}'; r=$(TESLIM aE Kesim '{"40":2}' - "$(MAMUL 40 2)"); k "E1 hammaddesi kayıtlı olmayan satır sayılmaz: kabul" "${r:-tamam}|$(tamam aE)" "tamam|t"
echo "— F · mamul rengi adı farklı ('SİYAH ESKİ'), kimliği emrinki (r-siyah)"
REC "[{\"id\":\"kf\",\"proses\":\"Kesim\",$S_,\"mamulRenk\":\"SİYAH ESKİ\",\"mamulRenkId\":\"r-siyah\"}]"
ATAMA aF Kesim '{"40":2}'; r=$(TESLIM aF Kesim '{"40":2}' - "$(MAMUL 40 2)"); k "F1 kimlikle uyuyor → KR094 DEĞİL; tüketimsiz teslim eksik satırdan KR093" "${r:-tamam}" "KR093"
# Tüketim satırı reçete satırına bağlanınca satır kuralı (sürüm 3+) mamul rengi ADI ile KİMLİĞİNİN çelişmesini ayrıca reddeder (KR081) — bu
# senaryoda beklenen; KR094'ün kimlik eşleşmesinde DEVREYE GİRMEDİĞİ F1'de görüldü.
r=$(TESLIM aF Kesim '{"40":2}' - "$(SATIR kf -2)" "$(MAMUL 40 2)"); k "F2 tüketimli yük: mevcut satır kuralı (ad–kimlik çelişkisi KR081) — KR094 değil" "${r:-tamam}|$(tamam aF)" "KR081|f"
echo "— G · Kesim'de bir satır Siyah (uyar), bir satır Taba (uymaz)"
REC "[{\"id\":\"kg1\",\"proses\":\"Kesim\",$S_,$SIYAH},{\"id\":\"kg2\",\"proses\":\"Kesim\",$S_,$TABA}]"
ATAMA aG Kesim '{"40":2}'; r=$(TESLIM aG Kesim '{"40":2}' - "$(SATIR kg1 -2)" "$(MAMUL 40 2)"); k "G1 en az bir satır uyuyor: uyan tüketilir, kabul" "${r:-tamam}|$(tamam aG)" "tamam|t"
echo "— H · ara proses Boya: satırı yalnız Taba için; Dikim teslimiyle birlikte (aynı istekte iki fiş değil, Boya fişi tek başına)"
REC "[{\"id\":\"bt\",\"proses\":\"Boya\",$S_,$TABA},$PS_]"
i0=$(iz); r=$(TESLIM - Boya '{}' - "$(MAMUL 40 2)"); k "H1 ara proses satırı var, hiçbiri uymuyor: $RET" "${r:-tamam}" "$RET"
[ "$RET" = KR094 ] && k "H2 retten sonra hiçbir şey yazılmadı" "$(iz)" "$i0"
echo "— K · ÜRÜN DÜZEYİ (sürüm 13, AÇIK-4): ürünün reçetesinde emrin rengine uyan HİÇBİR satır yok — beklenen: $R13"
Q -c "set session_replication_role = replica" -c "insert into public.stk_renk (id, ad, tur, aktif) values ('r-siyah2', 'Siyah', 'renk', true) on conflict do nothing" > /dev/null
REC "[{\"id\":\"k1\",\"proses\":\"Kesim\",$S_,$TABA},{\"id\":\"k2\",\"proses\":\"Dikim\",$S_,$TABA}]"
ATAMA aK1 Kesim '{"40":2}'; i0=$(iz); r=$(TESLIM aK1 Kesim '{"40":2}' - "$(MAMUL 40 2)")
k "K1 eşleşmeyen renk (reçete yalnız Taba, emir Siyah), adım Kesim, işaretli: $([ "$SURUM" -ge 13 ] && echo KR095 || echo "$RET (sürüm 12: adım düzeyi)")" "${r:-tamam}" "$([ "$SURUM" -ge 13 ] && echo KR095 || echo $RET)"
[ "$SURUM" -ge 13 ] && k "K1b retten sonra fiş, hareket, varyant, atama AYNI; iş teslim alınmadı" "$(iz)|$(tamam aK1)" "$i0|f"
ATAMA aK2 Üretim '{"40":2}'; r=$(TESLIM aK2 Üretim '{"40":2}' - "$(MAMUL 40 2)")
k "K2 CANLI OLAY: varsayılan 'Üretim' adımı (adımın satırı yok), işaretli: $R13 (sürüm 12'de 'reçetesiz adım' sayılıp kabul)" "${r:-tamam}" "$R13"
ATAMA aK3 Üretim '{"40":2}'; r=$(ISARET="" TESLIM aK3 Üretim '{"40":2}' - "$(MAMUL 40 2)")
k "K3 aynı durum ESKİ İSTEMCİ (işaretsiz, bağsız): $ESKI13" "${r:-tamam}" "$ESKI13"
ATAMA aK4 Dikim '{"40":2}'; r=$(ISARET="" TESLIM aK4 Dikim '{"40":2}' - "$(MAMUL 40 2)")
k "K4 eski istemci, adım adı 'Üretim' DEĞİL (Dikim): karar adla değil reçeteyle — $ESKI13" "${r:-tamam}" "$ESKI13"
t=$(TAM=ali_tam TESLIM aK4 Dikim '{"40":2}' - "$(MAMUL 40 2)")
[ "$SURUM" -ge 13 ] && k "K5 ileti ilk 160 karakterde rengi ve yapılacak işi söyler" "$(echo "$t" | grep -o 'Reçetede bu üretimin "Siyah" rengine bağlı hiçbir satır yok — teslim kaydedilmedi. Reçeteye bu rengin satırlarını ekleyin')" 'Reçetede bu üretimin "Siyah" rengine bağlı hiçbir satır yok — teslim kaydedilmedi. Reçeteye bu rengin satırlarını ekleyin'
echo "  · RENK ADI DEĞİŞİKLİĞİ: satırın mamul rengi adı 'Kömür' ama kimliği emrinki (r-siyah)"
REC "[{\"id\":\"k6\",\"proses\":\"Kesim\",$S_,\"mamulRenk\":\"Kömür\",\"mamulRenkId\":\"r-siyah\"}]"
ATAMA aK6 Dikim '{"40":2}'; r=$(TESLIM aK6 Dikim '{"40":2}' - "$(MAMUL 40 2)")
k "K6 renk adı değişmiş satır KİMLİKLE uyuyor: ürün düzeyi açık YOK; Dikim (satırı yok) meşru tüketimsiz adım — kabul" "${r:-tamam}|$(tamam aK6)" "tamam|t"
echo "  · AYNI ADLI FARKLI KİMLİK: satır 'Siyah' adlı ama r-siyah2 kaydına bağlı; emir Siyah / r-siyah"
REC "[{\"id\":\"k7\",\"proses\":\"Kesim\",$S_,\"mamulRenk\":\"Siyah\",\"mamulRenkId\":\"r-siyah2\"}]"
ATAMA aK7 Dikim '{"40":2}'; r=$(TESLIM aK7 Dikim '{"40":2}' - "$(MAMUL 40 2)")
k "K7 aynı ad, farklı kimlik: adla eşleşmiş SAYILMAZ — $R13" "${r:-tamam}" "$R13"
echo "  · GERÇEKTEN REÇETESİZ ÜRÜN ve MEŞRU TÜKETİMSİZ PROSES"
REC "[]"
ATAMA aK8 Üretim '{"40":2}'; r=$(TESLIM aK8 Üretim '{"40":2}' - "$(MAMUL 40 2)"); k "K8 reçetesiz ürün, 'Üretim' adımı: bugünkü yol, kabul" "${r:-tamam}|$(tamam aK8)" "tamam|t"
ATAMA aK9 Üretim '{"40":2}'; r=$(ISARET="" TESLIM aK9 Üretim '{"40":2}' - "$(MAMUL 40 2)"); k "K9 reçetesiz ürün, eski istemci: $([ "$SURUM" -ge 15 ] && echo "KR097 (sürüm 15)" || echo kabul)" "${r:-tamam}|$(tamam aK9)" "$([ "$SURUM" -ge 15 ] && echo "KR097|f" || echo "tamam|t")"
REC "[{\"id\":\"k10\",\"proses\":\"Kesim\",$S_,$SIYAH}]"
ATAMA aK10 Dikim '{"40":2}'; r=$(TESLIM aK10 Dikim '{"40":2}' - "$(MAMUL 40 2)"); k "K10 reçete Siyah'a uyar (Kesim), teslim Dikim (satırı yok): meşru tüketimsiz proses, kabul" "${r:-tamam}|$(tamam aK10)" "tamam|t"
REC "[{\"id\":\"k11\",\"proses\":\"Kesim\",\"hammaddeUrunId\":\"silinmis\",\"hammaddeAd\":\"X\",\"renk\":\"Siyah\",\"beden\":\"Standart\",\"mamulBeden\":\"Tüm Bedenler\",\"miktar\":1,$TABA}]"
ATAMA aK11 Üretim '{"40":2}'; r=$(TESLIM aK11 Üretim '{"40":2}' - "$(MAMUL 40 2)"); k "K11 yalnız hammaddesi silinmiş satır (Taba): sayılmaz → reçetesiz, kabul" "${r:-tamam}|$(tamam aK11)" "tamam|t"
echo "SONUÇ: $gecen geçti · $kalan kaldı"
