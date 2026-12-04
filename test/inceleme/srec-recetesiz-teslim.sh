#!/usr/bin/env bash
# REÇETESİZ ÜRÜNDE TESLİM (4 Aralık). Kullanıcı 5 ürünün eski reçetesini uygulamadan silecek; silindikten sonra teslim ne yapar?
# Yardımcılar ve tohum r-recete-acik-sina.sh ile aynı (oradan kopya). Kullanım: srec-recetesiz-teslim.sh <şablon: b12_vosyr17 | b17_150>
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
cd "$(dirname "$0")/../.."; G=stok-v2/guvenlik; DB=rsz_sina; SABLON=${1:-b12_vosyr12}; gecen=0; kalan=0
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
SURUM=$(Q -c "select public.rct_surum()"); echo "şablon $SABLON · rct sürüm $SURUM · 150 kurulu: $(Q -c "select count(*) from pg_proc where proname='srec_emir_ac'")"
HAM() { echo "{\"id\":\"rt-x-$(date +%s%N)$RANDOM\",\"urunId\":\"r-diger\",\"renkId\":\"r-siyah\",\"renk\":\"Siyah\",\"olcuId\":null,\"olcu\":null,\"miktar\":$1}"; }
for REC in "'[]'::jsonb" "null"; do
  Q -c "set session_replication_role = replica" -c "update public.urunler set recete = $REC where id = 'r-mt'" >/dev/null
  echo "— reçete = $REC"
  A=z1$RANDOM; ATAMA $A Dikim '{"40":2}'; i0=$(iz); m0=$(mik rv-diger)
  r=$(TESLIM $A Dikim '{"40":2}' - "$(MAMUL 40 2)"); echo "  1 yalnız mamul, tüketim yok: ${r:-KABUL} · iş teslim: $(tamam $A) · DİĞER stok $m0 → $(mik rv-diger)"
  A=z2$RANDOM; ATAMA $A Dikim '{"40":2}'; m0=$(mik rv-diger)
  r=$(TESLIM $A Dikim '{"40":2}' - "$(MAMUL 40 2)" "$(HAM -3)"); echo "  2 mamul + reçeteye bağsız elle tüketim (-3): ${r:-KABUL} · iş teslim: $(tamam $A) · DİĞER stok $m0 → $(mik rv-diger)"
  A=z3$RANDOM; ATAMA $A Dikim '{"40":2}'; m0=$(mik rv-diger)
  r=$(TESLIM $A Dikim '{"40":2}' - "$(MAMUL 40 2)" "$(SATIR tall -2 1)"); echo "  3 silinmiş reçete satırına bağlı tüketim (eski ekran): ${r:-KABUL} · iş teslim: $(tamam $A) · DİĞER stok $m0 → $(mik rv-diger)"
  A=z4$RANDOM; ATAMA $A Dikim '{"40":2}'
  r=$(ISARET="" TESLIM $A Dikim '{"40":2}' - "$(MAMUL 40 2)"); echo "  4 eski (işaretsiz) istemci: ${r:-KABUL}"
done
