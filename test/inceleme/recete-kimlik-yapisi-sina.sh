#!/usr/bin/env bash
# REÇETE KİMLİK YAPISI (4 Aralık) — yayındaki sunucu (Paket R 17) renksiz / ölçüsüz hammadde satırını nasıl kaydediyor, tüketiyor ve ad
# değişikliğinde ne oluyor. Yalnız yerel PostgreSQL (şablon b12_vosyr17). Canlıya dokunmaz. Yardımcılar r-recete-acik-sina.sh'tan kopya.
cd "$(dirname "$0")/../.."; G=stok-v2/guvenlik; DB=rkim_sina; SABLON=${1:-b12_vosyr12}; gecen=0; kalan=0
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
ATAMA() { Q -c "set session_replication_role = replica" -c "insert into public.uretim_atamalari (id, uretim_id, proses, beden_miktarlari, miktar, verildi_mi, tamamlandi_mi, tamir_mi, tamir_hammaddeler, ek)
  values ('$1', 'u-t', '$2', '$3'::jsonb, (select sum(v::numeric) from jsonb_each_text('$3'::jsonb) t(k, v)), true, false, ${5:-false}, '${6:-[]}'::jsonb, '${4:-{\}}'::jsonb)" > /dev/null; }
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
MAMUL() { echo "{\"id\":\"rt-mamul-$(date +%s%N)$RANDOM\",\"urunId\":\"r-mt\",\"renkId\":\"r-siyah\",\"renk\":\"Siyah\",\"olcuId\":\"b-$1\",\"olcu\":\"$1\",\"miktar\":$2}"; }
tamam() { Q -c "select tamamlandi_mi from public.uretim_atamalari where id = '$1'"; }
SATIRJ() { echo "{\"id\":\"rt-h-$(date +%s%N)$RANDOM\",\"urunId\":\"$1\",\"renk\":\"$2\",\"beden\":\"$3\",\"miktar\":$4,\"receteSatirId\":\"$5\",\"receteUrunId\":\"r-mt\",\"uretimId\":\"u-t\",\"receteMiktar\":1,\"receteProses\":\"Dikim\"$6}"; }
VMIK() { Q -c "select coalesce(string_agg(v.id || '[' || coalesce(r.ad, 'renksiz') || '/' || coalesce(o.ad, 'ölçüsüz') || ']=' || coalesce((select sum(h.miktar) filter (where not h.iptal) from public.stk_hareket h where h.varyant_id = v.id), 0)::float, ' ' order by v.id), '-') from public.stk_varyant v left join public.stk_renk r on r.id = v.renk_id left join public.stk_olcu o on o.id = v.olcu_id where v.urun_id = '$1'"; }
SAT() { Q -c "select x ->> 'id' || ': renk=' || coalesce(x ->> 'renk', '∅') || ' renkId=' || coalesce(x ->> 'renkId', '∅') || ' beden=' || coalesce(x ->> 'beden', '∅') || ' olcuId=' || coalesce(x ->> 'olcuId', '∅') from public.urunler u, jsonb_array_elements(u.recete) x where u.id = 'r-mt' order by 1"; }
Q -q <<'SQL'
set session_replication_role = replica;
-- Gerçek, adı "Standart" olan renk kaydı (canlıda var: eski ürünlerin reçetesi onun kimliğini taşıyor). Giriş kapalı: yetki serbest (yerel).
update public.tanimlar set veri = jsonb_set(jsonb_set(veri, '{renkler}', (veri -> 'renkler') || '[{"ad":"Standart","id":"r-std"}]'), '{girisAktifMi}', 'false') where id = 'tekil';
insert into public.stk_renk (id, ad, tur) values ('r-std', 'Standart', 'renk');
insert into public.urunler (id, ad, kategori, olcu_tipi, birim) values ('h-sun', 'SÜNGER', 'Hammadde', 'Beden', 'metre'), ('h-fus', 'FUSPET', 'Hammadde', 'Beden', 'metre');
-- SÜNGER: yalnız renksiz + ölçüsüz varyant (canlıdaki 87 satırın durumu). FUSPET: varyantı gerçek "Standart" KAYDINA bağlı (eski biçim).
insert into public.stk_varyant (id, urun_id, renk_id, olcu_id, aktif) values ('v-sun-0', 'h-sun', null, null, true), ('v-fus-std', 'h-fus', 'r-std', null, true);
update public.urunler set recete = '[]'::jsonb where id = 'r-mt';
SQL
echo "şablon $SABLON · rct sürüm $(Q -c "select public.rct_surum()")"
echo "— A · Reçete kaydı (oturum açmış kullanıcı, rct_recete_koru tetikleyicisi devrede)"
A1='{"id":"s-sun","proses":"Dikim","hammaddeUrunId":"h-sun","hammaddeAd":"SÜNGER","renk":"Standart","beden":"Standart","mamulRenk":"Siyah","mamulRenkId":"r-siyah","mamulBeden":"Tüm Bedenler","miktar":1}'
A2='{"id":"s-bos","proses":"Dikim","hammaddeUrunId":"h-sun","hammaddeAd":"SÜNGER","renk":"","beden":"","mamulRenk":"Siyah","mamulRenkId":"r-siyah","mamulBeden":"Tüm Bedenler","miktar":1}'
A3='{"id":"s-fus","proses":"Paket","hammaddeUrunId":"h-fus","hammaddeAd":"FUSPET","renk":"Standart","renkId":"r-std","beden":"Standart","mamulRenk":"Siyah","mamulRenkId":"r-siyah","mamulBeden":"Tüm Bedenler","miktar":1}'
r=$(ali "update public.urunler set recete = '[$A1,$A2,$A3]'::jsonb where id = 'r-mt'"); echo "  A1 kayıt: ${r:-KABUL}"
echo "  A2 kayıttan sonra satırlar (sunucu kimlik yazdı mı?):"; SAT | sed 's/^/     /'
echo "— B · Teslimde tüketim (istemcinin gönderdiği yük: renk/beden adları, kimlik yok)"
ATAMA aB1 Dikim '{"40":2}'; v0=$(VMIK h-sun)
r=$(TESLIM aB1 Dikim '{"40":2}' - "$(MAMUL 40 2)" "$(SATIRJ h-sun Standart Standart -2 s-sun)" "$(SATIRJ h-sun '' '' -2 s-bos)")
echo "  B1 'Standart' ve boş adlı satır: ${r:-KABUL} · iş teslim: $(tamam aB1)"; echo "     SÜNGER önce: $v0"; echo "     SÜNGER sonra: $(VMIK h-sun)"
ATAMA aB2 Dikim '{"40":2}'
r=$(TESLIM aB2 Dikim '{"40":2}' - "$(MAMUL 40 2)" "$(SATIRJ h-sun Standart Standart -2 s-sun ',"renkId":"r-std"')" "$(SATIRJ h-sun '' '' -2 s-bos)")
echo "  B2 yük gerçek 'Standart' kaydının kimliğini taşısa da: ${r:-KABUL} · SÜNGER: $(VMIK h-sun)"
ATAMA aB3 Paket '{"40":2}'; v0=$(VMIK h-fus)
r=$(TESLIM aB3 Paket '{"40":2}' - "$(MAMUL 40 2)" "$(echo "$(SATIRJ h-fus Standart Standart -2 s-fus)" | sed 's/"receteProses":"Dikim"/"receteProses":"Paket"/')")
echo "  B3 eski biçim (renk 'Standart' + gerçek Standart kimliği, varyant o kayda bağlı): ${r:-KABUL}"; echo "     FUSPET önce: $v0"; echo "     FUSPET sonra: $(VMIK h-fus)"
echo "— C · Tanımlar'da adı 'Standart' olan GERÇEK renk kaydının adı değişirse (tanim_renk_ad_degistir, yayındaki tek ad değiştirme yolu)"
r=$(ali "select public.tanim_renk_ad_degistir('{\"renk_id\":\"r-std\",\"yeni_ad\":\"Naturel\",\"eski_ad\":\"Standart\"}'::jsonb)"); echo "  C1 ad değişikliği: ${r:-KABUL}"
echo "  C2 satırlar ad değişikliğinden sonra:"; SAT | sed 's/^/     /'
ATAMA aC3 Dikim '{"40":2}'
r=$(TESLIM aC3 Dikim '{"40":2}' - "$(MAMUL 40 2)" "$(SATIRJ h-sun Naturel Standart -2 s-sun)" "$(SATIRJ h-sun '' '' -2 s-bos)")
echo "  C3 istemci yeni reçeteyle teslim eder (renk 'Naturel'): ${r:-KABUL}"; echo "     SÜNGER: $(VMIK h-sun)"
ATAMA aC4 Dikim '{"40":2}'
r=$(TAM=ali_tam TESLIM aC4 Dikim '{"40":2}' - "$(MAMUL 40 2)" "$(SATIRJ h-sun Standart Standart -2 s-sun)" "$(SATIRJ h-sun '' '' -2 s-bos)")
echo "  C4 eski ekrandan (renk 'Standart'): ${r:-KABUL}" | cut -c1-260
echo "— D · Ad değişikliğinden SONRA eski ad 'Standart' ile gelen yeni yazmalar (tanim_ad_guncel tetikleyicisi)"
r=$(ali "insert into public.stok_rezervasyonlari (id, urun_id, urun_ad, renk, beden, miktar) values ('rz-d1', 'h-sun', 'SÜNGER', 'Standart', 'Standart', 3)"); echo "  D1 renksiz hammadde rezervasyonu (renk 'Standart'): ${r:-KABUL} → yazılan renk: $(Q -c "select coalesce(renk, '∅') from public.stok_rezervasyonlari where id = 'rz-d1'")"
A4='{"id":"s-yeni","proses":"Dikim","hammaddeUrunId":"h-sun","hammaddeAd":"SÜNGER","renk":"Standart","beden":"Standart","mamulRenk":"Siyah","mamulRenkId":"r-siyah","mamulBeden":"Tüm Bedenler","miktar":1}'
r=$(ali "update public.urunler set recete = recete || '[$A4]'::jsonb where id = 'r-mt'"); echo "  D2 reçeteye yeni renksiz satır: ${r:-KABUL} → $(SAT | grep s-yeni)"
r=$(ali_tam "select public.tanim_renk_ad_degistir('{\"renk_id\":\"r-siyah\",\"yeni_ad\":\"Standart\",\"eski_ad\":\"Siyah\"}'::jsonb)"); echo "  D3 başka bir renge 'Standart' adı verilmek istenirse: ${r:-KABUL}" | cut -c1-200
