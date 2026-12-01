#!/usr/bin/env bash
# PAKET R SUNUCU SINAMASI (29 Kasım): reçete satırı doğrulaması + reçeteye bağlı tüketim. Yalnız yerel PostgreSQL (şablon + Paket Y + Paket R).
set -uo pipefail
cd "$(dirname "$0")/../.."; G=stok-v2/guvenlik; DB=r_sina; SABLON=${1:-b12_vos}; gecen=0; kalan=0
PS=$(grep -o "^PAKET_SURUMU = [0-9]*" stok-v2/guvenlik/78-r-uret.py | grep -o "[0-9]*$")   # beklenen rct_surum(): üreticideki sabit (sürüm 12, 1 Aralık)
psql -X -q -d postgres -c "drop database if exists $DB" -c "create database $DB template $SABLON" 2>/dev/null
Q() { psql -X -q -At -v ON_ERROR_STOP=1 -d $DB "$@"; }
k() { if [ "$2" = "$3" ]; then gecen=$((gecen + 1)); echo "  ✓ $1"; else kalan=$((kalan + 1)); echo "  ✗ KALDI $1 — görülen [$2] · beklenen [$3]"; fi; }
JW="select set_config('request.jwt.claims', '{\"role\":\"authenticated\",\"email\":\"ali@atolye.local\"}', true), set_config('request.headers', '{\"x-atolye-surum\":\"1.744.48\"}', true)"
ali() { Q -c "begin" -c "$JW" -c "set local role authenticated" -c "$1" -c "commit" 2>&1 | grep '^ERROR' | sed 's/^ERROR: *//' | grep -o 'KR0[0-9]*\|P0002\|[^:]*$' | head -1; }
fis() { local n=$(date +%s%N)$RANDOM i=0 s=""; for x in "$@"; do i=$((i + 1)); s="$s${s:+,}$(echo "$x" | sed "s/@/\"id\":\"r-h-$n-$i\",/")"; done
  s=$(Q -c "select coalesce(jsonb_agg(case when q ? 'receteSatirId' and q ? 'receteUrunId' and not q ? 'receteMiktar' then q || coalesce((select jsonb_build_object('receteMiktar', (x ->> 'miktar')::numeric, 'receteProses', coalesce(x ->> 'proses', '')) from public.urunler u, jsonb_array_elements(u.recete) x where u.id = q ->> 'receteUrunId' and x ->> 'id' = q ->> 'receteSatirId' limit 1), '{\"receteMiktar\":1,\"receteProses\":\"\"}'::jsonb) else q end), '[]'::jsonb)::text from jsonb_array_elements('[$s]'::jsonb) q" | sed 's/^\[//; s/\]$//')
  ali "select public.fis_kes('{\"istek\":\"r-ist-$n\",\"fis\":{\"tur\":\"Çıkış\",\"onek\":\"URT\",\"kaynak\":\"Üretim\",\"aile\":\"stok\",\"defter\":\"Genel\",\"kalemler\":[]},\"stok\":{\"satirlar\":[$s]}}'::jsonb)"; }
mik() { Q -c "select coalesce(sum(h.miktar) filter (where not h.iptal), 0)::float from public.stk_hareket h where h.varyant_id = '$1'"; }
iz() { Q -c "select (select count(*) from public.stk_varyant) || ':' || (select count(*) from public.stk_hareket) || ':' || (select count(*) from public.stk_fis) || ':' || (select count(*) from public.stk_renk) || ':' || (select count(*) from public.stk_olcu)"; }
src() { Q -c "select md5(string_agg(prosrc, '' order by proname)) from pg_proc where pronamespace = 'public'::regnamespace and proname in ('stk_fis_kaydet', 'stk_yaz')"; }
rec() { Q -c "select coalesce(x ->> '$2', '-') from public.urunler u, jsonb_array_elements(u.recete) x where u.id = 'r-m' and x ->> 'id' = '$1'"; }
Q <<'SQL'
set session_replication_role = replica;
insert into public.stk_olcu (id, ad, tur, aktif) values ('ro-40', '40', 'Boyut', true), ('ro-41', '41', 'Boyut', true);
insert into public.stk_renk (id, ad, tur, aktif) values ('r-kahve', 'Kahve', 'renk', true), ('rk-pasif', 'Mavi', 'renk', false), ('r-mavi', 'Mavi', 'renk', true), ('r-standart', 'Standart', 'renk', true), ('r-gri', 'Gri', 'renk', true);
insert into public.urunler (id, ad, kategori, olcu_tipi, birim) values ('r-astar', 'ASTAR', 'Hammadde', 'Beden', 'desi'), ('r-sunger', 'SÜNGER', 'Hammadde', 'Boyut', 'adet'), ('r-diger', 'DİĞER', 'Hammadde', 'Beden', 'desi'), ('r-m', 'MODEL', 'Mamul', 'Beden', 'çift');
insert into public.urunler (id, ad, kategori, olcu_tipi, birim) values ('r-m2', 'MODEL-2', 'Mamul', 'Beden', 'çift');
insert into public.uretim (id, siparis_no, urun_id, renk, beden_miktarlari, ek) values ('u-1', 'UE-1', 'r-m', 'Siyah', '[{"beden":"40","miktar":5}]', '{"renkId":"r-siyah","olcuIdleri":{"40":"b-40"}}'), ('u-2', 'UE-2', 'r-m2', 'Siyah', '[{"beden":"40","miktar":5}]', '{"renkId":"r-siyah","olcuIdleri":{"40":"b-40"}}');
insert into public.stk_varyant (id, urun_id, renk_id, olcu_id, aktif) values ('rv-m-s40', 'r-m', 'r-siyah', 'b-40', true), ('rv-m-s41', 'r-m', 'r-siyah', 'b-41', true), ('rv-m-t40', 'r-m', 'srenk-b0f70f1be079', 'b-40', true), ('rv-m2-s40', 'r-m2', 'r-siyah', 'b-40', true);
update public.urunler set recete = '[{"id":"b1","hammaddeUrunId":"r-astar","hammaddeAd":"ASTAR","renk":"Kahve","renkId":"r-kahve","beden":"Standart","mamulRenk":"Siyah","mamulBeden":"Tüm Bedenler","miktar":1},
 {"id":"b2","hammaddeUrunId":"r-astar","hammaddeAd":"ASTAR","renk":"Siyah","beden":"Standart","mamulRenk":"Siyah","mamulBeden":"Tüm Bedenler","miktar":1}]'::jsonb where id = 'r-m2';
insert into public.stk_varyant (id, urun_id, renk_id, olcu_id, aktif) values ('rv-siyah', 'r-astar', 'r-siyah', null, true), ('rv-kahve', 'r-astar', 'r-kahve', null, true), ('rv-mavi-pasif', 'r-astar', 'rk-pasif', null, true),
  ('rv-gri-pasifv', 'r-astar', 'r-gri', null, false), ('rv-sunger-40', 'r-sunger', null, 'ro-40', true), ('rv-diger', 'r-diger', 'r-siyah', null, true);
update public.urunler set recete = '[
 {"id":"s1","hammaddeUrunId":"r-astar","hammaddeAd":"ASTAR","renk":"Siyah","renkId":"r-siyah","beden":"Standart","mamulRenk":"Siyah","mamulBeden":"Tüm Bedenler","miktar":2},
 {"id":"s2","hammaddeUrunId":"r-astar","hammaddeAd":"ASTAR","renk":"Kahve","renkId":"r-siyah","beden":"Standart","mamulRenk":"Siyah","mamulBeden":"Tüm Bedenler","miktar":2},
 {"id":"s3","hammaddeUrunId":"r-astar","hammaddeAd":"ASTAR","renk":"Mavi","renkId":"rk-pasif","beden":"Standart","mamulRenk":"Siyah","mamulBeden":"Tüm Bedenler","miktar":2},
 {"id":"s4","hammaddeUrunId":"r-sunger","hammaddeAd":"SÜNGER","renk":"Standart","renkId":"r-standart","beden":"40","mamulRenk":"Siyah","mamulBeden":"40","miktar":1},
 {"id":"s5","hammaddeUrunId":"r-astar","hammaddeAd":"ASTAR","renk":"Silinen","renkId":"r-yok","beden":"Standart","mamulRenk":"Siyah","mamulBeden":"Tüm Bedenler","miktar":2},
 {"id":"s6","hammaddeUrunId":"r-astar","hammaddeAd":"ASTAR","renk":"Kahve","renkId":"r-kahve","beden":"Standart","mamulRenk":"Siyah","mamulBeden":"Tüm Bedenler","miktar":2},
 {"id":"s7","hammaddeUrunId":"r-astar","hammaddeAd":"ASTAR","renk":"Gri","renkId":"r-gri","beden":"Standart","mamulRenk":"Siyah","mamulBeden":"Tüm Bedenler","miktar":2}]'::jsonb where id = 'r-m';
SQL
Q -f $G/73-y-uygula.sql > /dev/null 2>&1; s0=$(src); T=$(mktemp); sed 's/$/\r/' $G/78-r-uygula.sql > $T
r1=$(Q -f $T 2>&1 | tail -1); r2=$(Q -f $G/78-r-uygula.sql 2>&1 | tail -1)
echo "r-sunucu-sina · şablon $SABLON + Paket Y · Paket R: CRLF → $r1 · LF yeniden → $r2"
k "kurulum CRLF ve LF yapıştırmayla, iki kez: KURULU" "$r1|$r2" "99|GENEL|KURULU|99|GENEL|KURULU"
# TESLİM DENETİMİ (sürüm 8) BU BETİKTE ETKİSİZ: aşağıdaki sınamalar SATIR kurallarını (KR080–KR090) teslim bağlamı olmadan, serbest
# miktarlarla sınar. Teslimin beden dağılımı kuralı (KR092 / KR093) `r-teslim-beden-sina.sh` ve ekran zincirlerinde sınanır. Yalnız bu
# sınama veritabanında işlev boş gövdeyle değiştirilir; G5 (yeniden kurulum) gerçek işlevi geri getirir.
Q -c "create or replace function public.rct_teslim_denetle(p jsonb) returns void language plpgsql as \$f\$ begin return; end \$f\$" > /dev/null
rc0=$(Q -c "select md5(recete::text) from public.urunler where id = 'r-m'")
B='"receteUrunId":"r-m","uretimId":"u-1"'
echo "— reçeteye bağlı tüketim (receteSatirId taşıyan satır)"
r=$(fis "{@\"urunId\":\"r-astar\",\"varyantId\":\"rv-siyah\",\"renkId\":\"r-siyah\",\"renk\":\"Siyah\",\"miktar\":-2,\"receteSatirId\":\"s1\",$B}"); k "R1 sağlıklı satır, varyant kimliğiyle: tüketim o varyanttan düştü" "${r:-tamam}|$(mik rv-siyah)" "tamam|-2"
r=$(fis "{@\"urunId\":\"r-sunger\",\"renkId\":\"r-standart\",\"renk\":\"Standart\",\"olcuId\":\"ro-40\",\"olcu\":\"40\",\"miktar\":-1,\"receteSatirId\":\"s4\",$B}"); k "R2 YER TUTUCU satır (reçetede \"Standart\" + Standart renk kaydının kimliği): kimlik yok sayıldı, renksiz mevcut varyanttan düştü, yeni varyant yok" "${r:-tamam}|$(mik rv-sunger-40)|$(Q -c "select count(*) from public.stk_varyant where urun_id = 'r-sunger'")" "tamam|-1|1"
i1=$(iz)
r=$(fis "{@\"urunId\":\"r-astar\",\"renk\":\"Kahve\",\"miktar\":-2,\"receteSatirId\":\"s2\",$B}"); k "R3 ÇELİŞKİLİ satır (ad Kahve, kimlik Siyah): KR081" "$r" "KR081"
r=$(fis "{@\"urunId\":\"r-astar\",\"renkId\":\"rk-pasif\",\"renk\":\"Mavi\",\"miktar\":-2,\"receteSatirId\":\"s3\",$B}"); k "R4 PASİF renk kaydına bağlı satır: KR082 (pasif renge tüketim reddi kimlikli yolda da)" "$r" "KR082"
r=$(fis "{@\"urunId\":\"r-astar\",\"renk\":\"Silinen\",\"miktar\":-2,\"receteSatirId\":\"s5\",$B}"); k "R5 EKSİK: satırın renk kaydı yok (silinmiş): KR084" "$r" "KR084"
r=$(fis "{@\"urunId\":\"r-astar\",\"renk\":\"Siyah\",\"miktar\":-2,\"receteSatirId\":\"yok-satir\",$B}"); k "R6 EKSİK: reçete satırı bulunamıyor: KR084" "$r" "KR084"
r=$(fis "{@\"urunId\":\"r-diger\",\"renkId\":\"r-siyah\",\"renk\":\"Siyah\",\"miktar\":-2,\"receteSatirId\":\"s1\",$B}"); k "R7 satır başka hammaddeye ait: KR083" "$r" "KR083"
r=$(fis "{@\"urunId\":\"r-astar\",\"renkId\":\"r-kahve\",\"renk\":\"Kahve\",\"miktar\":-2,\"receteSatirId\":\"s1\",$B}"); k "R8 satırın rengi Siyah, tüketim satırı Kahve kimliği gönderiyor: KR083" "$r" "KR083"
r=$(fis "{@\"urunId\":\"r-astar\",\"varyantId\":\"rv-gri-pasifv\",\"renkId\":\"r-gri\",\"renk\":\"Gri\",\"miktar\":-2,\"receteSatirId\":\"s7\",$B}"); k "R9 satır sağlıklı ama düşülecek VARYANT pasif: KR082" "$r" "KR082"
r=$(fis "{@\"urunId\":\"r-astar\",\"varyantId\":\"rv-siyah\",\"renkId\":\"r-siyah\",\"renk\":\"Siyah\",\"miktar\":-2,\"receteSatirId\":\"s1\",$B}" "{@\"urunId\":\"r-astar\",\"renk\":\"Kahve\",\"miktar\":-2,\"receteSatirId\":\"s2\",$B}"); k "R10 iki satırlı fiş, biri sağlıklı biri çelişkili: fiş BÜTÜNÜYLE reddedildi (KR081)" "$r" "KR081"
k "R3–R10 sekiz reddedilen işlemden sonra varyant · hareket · fiş · renk · ölçü sayıları AYNI (hiçbir hareket ya da varyant oluşmadı)" "$(iz)" "$i1"
k "sağlıklı satırın varyantı reddedilen fişlerden etkilenmedi" "$(mik rv-siyah)" "-2"
echo "— ambalaj rengi istisnası: işarete güvenilmez, sunucu kendi verisinden doğrular"
Q -c "set session_replication_role = replica" -c "insert into public.urunler (id, ad, kategori, malzeme_tipi, olcu_tipi, birim) values ('r-kutu', 'KUTU', 'Hammadde', 'Ambalaj', 'Beden', 'adet')" \
  -c "insert into public.stk_varyant (id, urun_id, renk_id, olcu_id, aktif) values ('rv-kutu-siyah', 'r-kutu', 'r-siyah', null, true), ('rv-kutu-kahve', 'r-kutu', 'r-kahve', null, true), ('rv-kutu-mavi-pasif', 'r-kutu', 'rk-pasif', null, true)" \
  -c "insert into public.uretim (id, siparis_no, urun_id, renk, beden_miktarlari, ek, ambalaj) values ('u-amb', 'UE-A', 'r-m', 'Siyah', '[{\"beden\":\"40\",\"miktar\":5}]', '{\"renkId\":\"r-siyah\",\"olcuIdleri\":{\"40\":\"b-40\"}}', '{\"renk\":\"Kahve\"}'), ('u-amb-gri', 'UE-AG', 'r-m', 'Siyah', '[{\"beden\":\"40\",\"miktar\":5}]', '{\"renkId\":\"r-siyah\",\"olcuIdleri\":{\"40\":\"b-40\"}}', '{\"renk\":\"Gri\"}'), ('u-amb-mavi', 'UE-AM', 'r-m', 'Siyah', '[{\"beden\":\"40\",\"miktar\":5}]', '{\"renkId\":\"r-siyah\",\"olcuIdleri\":{\"40\":\"b-40\"}}', '{\"renk\":\"Mavi\"}')" \
  -c "update public.urunler set recete = recete || '[{\"id\":\"ak\",\"hammaddeUrunId\":\"r-kutu\",\"hammaddeAd\":\"KUTU\",\"renk\":\"Siyah\",\"renkId\":\"r-siyah\",\"beden\":\"Standart\",\"mamulRenk\":\"Siyah\",\"mamulBeden\":\"Tüm Bedenler\",\"miktar\":1},
   {\"id\":\"ak-sabit\",\"hammaddeUrunId\":\"r-kutu\",\"hammaddeAd\":\"KUTU\",\"renk\":\"Siyah\",\"renkId\":\"r-siyah\",\"beden\":\"Standart\",\"mamulRenk\":\"Siyah\",\"mamulBeden\":\"Tüm Bedenler\",\"miktar\":1,\"ambalajDegisken\":false},
   {\"id\":\"ah-isaretli\",\"hammaddeUrunId\":\"r-astar\",\"hammaddeAd\":\"ASTAR\",\"renk\":\"Siyah\",\"renkId\":\"r-siyah\",\"beden\":\"Standart\",\"mamulRenk\":\"Siyah\",\"mamulBeden\":\"Tüm Bedenler\",\"miktar\":1,\"ambalajDegisken\":true}]'::jsonb where id = 'r-m'"
rc0=$(Q -c "select md5(recete::text) from public.urunler where id = 'r-m'"); ia=$(iz); ma="$(mik rv-siyah)/$(mik rv-kahve)/$(mik rv-kutu-siyah)/$(mik rv-kutu-kahve)"
AK() { echo "{@\"urunId\":\"$1\",\"renk\":\"$2\",\"miktar\":-1,\"receteSatirId\":\"$3\",\"receteUrunId\":\"r-m\",\"uretimId\":\"$4\",\"ambalajRengi\":true}"; }
r=$(fis "$(AK r-astar Kahve s1 u-amb)"); k "R11 NORMAL HAMMADDE satırına ambalaj işareti eklenip başka renkten (Kahve) tüketim denendi: KR083 — işaret reçetenin renk denetimini AŞAMADI" "$r" "KR083"
r=$(fis "{@\"urunId\":\"r-astar\",\"renkId\":\"r-kahve\",\"renk\":\"Kahve\",\"miktar\":-1,\"receteSatirId\":\"s1\",\"ambalajRengi\":true,$B}"); k "R11b aynı deneme, ambalaj tercihi olmayan emirle ve renk kimliğiyle: KR083" "$r" "KR083"
r=$(fis "$(AK r-kutu Kahve ak-sabit u-amb)"); k "R11c ambalaj hammaddesi ama satır SABİT (ambalajDegisken false): KR083" "$r" "KR083"
r=$(fis "$(AK r-kutu Kahve ak u-1)"); k "R11d değişken ambalaj satırı, emirde ambalaj tercihi YOK: KR083" "$r" "KR083"
r=$(fis "$(AK r-kutu Siyah ak u-amb-gri)"); k "R11e emrin tercihi Gri, yük başka renk (Siyah) gönderiyor: KR083" "$r" "KR083"
r=$(fis "$(AK r-kutu Gri ak u-amb-gri)"); k "R11f emrin tercihi Gri ama kutunun Gri varyantı yok (izinli seçenek değil): KR083 — yeni varyant açılmadı" "$r" "KR083"
r=$(fis "$(AK r-kutu Mavi ak u-amb-mavi)"); k "R11g emrin tercihi Mavi; kutunun Mavi varyantı pasif renk kaydında: KR083" "$r" "KR083"
k "R11–R11g yedi retten sonra sayılar ve dört varyantın miktarı AYNI" "$(iz)|$(mik rv-siyah)/$(mik rv-kahve)/$(mik rv-kutu-siyah)/$(mik rv-kutu-kahve)" "$ia|$ma"
r=$(fis "$(AK r-kutu Kahve ak u-amb)"); k "R11h MEŞRU: değişken ambalaj satırı (ambalaj tipli hammadde), emrin tercihi Kahve, kutunun etkin Kahve varyantı var: kabul — Kahve kutudan düştü" "${r:-tamam}|$(mik rv-kutu-kahve)/$(mik rv-kutu-siyah)" "tamam|-1/0"
r=$(fis "$(AK r-astar Kahve ah-isaretli u-amb)"); k "R11i satırda ambalajDegisken AÇIKÇA true (ürün tipi ne olursa olsun — istemci kuralı), tercih Kahve, etkin varyant var: kabul" "${r:-tamam}|$(mik rv-kahve)" "tamam|-1"
r=$(fis "{@\"urunId\":\"r-kutu\",\"renk\":\"Siyah\",\"miktar\":-1,\"receteSatirId\":\"ak\",\"receteUrunId\":\"r-m\",\"uretimId\":\"u-1\"}"); k "R11j aynı ambalaj satırı işaretsiz (tercih yok): reçetedeki renkten (Siyah) düştü" "${r:-tamam}|$(mik rv-kutu-siyah)" "tamam|-1"
AL() { Q -c "update public.urunler set recete = (select jsonb_agg(case when x ->> 'id' = 'ak' then (x - 'ambalajSecenekleri') || '$1'::jsonb else x end order by o) from jsonb_array_elements(recete) with ordinality t(x, o)) where id = 'r-m'" > /dev/null; }
echo "— ambalaj izin listesi (sürüm 7): reçetenin DOLU listesi dışındaki renk, emrin tercihinde ve stokta etkin olsa da reddedilir"
AL '{"ambalajSecenekleri":["Siyah"]}'; ia2=$(iz); ma2="$(mik rv-kutu-siyah)/$(mik rv-kutu-kahve)"
r=$(fis "$(AK r-kutu Kahve ak u-amb)"); k "R11k izin listesi [Siyah]; emrin tercihi Kahve, kutunun ETKİN Kahve varyantı var (R11h'de kabul edilen aynı istek): KR083" "$r" "KR083"
k "R11k retten sonra sayılar ve kutu varyantlarının miktarı AYNI" "$(iz)|$(mik rv-kutu-siyah)/$(mik rv-kutu-kahve)" "$ia2|$ma2"
AL '{"ambalajSecenekleri":["Siyah","Kahve"]}'; r=$(fis "$(AK r-kutu Kahve ak u-amb)"); k "R11l izin listesi [Siyah, Kahve]: aynı istek kabul — Kahve kutudan düştü" "${r:-tamam}|$(mik rv-kutu-kahve)" "tamam|-2"
AL '{"ambalajSecenekleri":[]}'; r=$(fis "$(AK r-kutu Kahve ak u-amb)"); k "R11m izin listesi BOŞ = tüm renkler: kabul" "${r:-tamam}|$(mik rv-kutu-kahve)" "tamam|-3"
AL '{}'; r=$(fis "$(AK r-kutu Kahve ak u-amb)"); k "R11n izin listesi YOK = tüm renkler: kabul" "${r:-tamam}|$(mik rv-kutu-kahve)" "tamam|-4"
AL '{"ambalajSecenekleri":["Siyah"]}'; r=$(fis "{@\"urunId\":\"r-kutu\",\"renk\":\"Siyah\",\"miktar\":-1,\"receteSatirId\":\"ak\",\"receteUrunId\":\"r-m\",\"uretimId\":\"u-1\"}"); k "R11o dolu liste, işaretsiz satır (tercih yok): reçetedeki renkten düşmeye engel değil" "${r:-tamam}|$(mik rv-kutu-siyah)" "tamam|-2"; AL '{}'
echo "— eski istemci (receteSatirId yok, yalnız ad): bugünkü davranış aynen"
r=$(fis '{@"urunId":"r-astar","renkId":null,"renk":"Siyah","olcuId":null,"olcu":null,"miktar":-3}'); k "R12 adla tüketim: kabul, mevcut varyanttan" "${r:-tamam}|$(mik rv-siyah)" "tamam|-5"
r=$(fis '{@"urunId":"r-astar","renkId":null,"renk":"Kahve","olcuId":null,"olcu":null,"miktar":-1}'); k "R13 reçetesi çelişkili satırın rengi adla (Kahve): bugünkü gibi ada göre Kahve varyantından düştü (paket eski yolu değiştirmedi)" "${r:-tamam}|$(mik rv-kahve)" "tamam|-2"
i2=$(iz); r=$(fis '{@"urunId":"r-astar","renkId":null,"renk":"Mavi","olcuId":null,"olcu":null,"miktar":-1}'); k "R14 pasif renk kaydındaki varyant, adla: bugünkü ret AYNEN (KR060); hiçbir şey yazılmadı" "$r|$([ "$(iz)" = "$i2" ] && echo aynı)" "KR060|aynı"
r=$(fis '{@"urunId":"r-sunger","renkId":null,"renk":null,"olcuId":null,"olcu":"40","miktar":-1}'); k "R15 renksiz hammadde adla: kabul" "${r:-tamam}|$(mik rv-sunger-40)" "tamam|-2"
k "tüketimler reçeteyi DEĞİŞTİRMEDİ (yer tutucu satırlardaki kimlik dahil)" "$(Q -c "select md5(recete::text) from public.urunler where id = 'r-m'")|$(rec s4 renkId)" "$rc0|r-standart"
echo "— hedef varyant reçeteden çözülür; bağ, değiştirilmiş yük, bayat reçete"
B2='"receteUrunId":"r-m2","uretimId":"u-2"'; i4=$(iz); m4="$(mik rv-siyah)/$(mik rv-kahve)/$(mik rv-sunger-40)"
r=$(fis "{@\"urunId\":\"r-astar\",\"renk\":\"Kahve\",\"miktar\":-1,\"receteSatirId\":\"b1\",$B}"); k "T1 BAŞKA REÇETENİN satır kimliği (b1, MODEL-2'nin aynı hammadde satırı) MODEL reçetesine bağlanmış: KR084" "$r" "KR084"
r=$(fis "{@\"urunId\":\"r-astar\",\"renk\":\"Kahve\",\"miktar\":-1,\"receteSatirId\":\"b1\",\"receteUrunId\":\"r-m2\",\"uretimId\":\"u-1\"}"); k "T2 bağ kendi içinde tutarlı (MODEL-2 + b1) ama ÜRETİM EMRİ MODEL'in: KR083" "$r" "KR083"
r=$(fis "{@\"urunId\":\"r-astar\",\"renk\":\"Siyah\",\"miktar\":-1,\"receteSatirId\":\"s1\",\"uretimId\":\"u-1\"}"); k "T3 iki bağ alanından YALNIZ receteSatirId: KR085 (adla geçirilmedi)" "$r" "KR085"
r=$(fis "{@\"urunId\":\"r-astar\",\"renk\":\"Siyah\",\"miktar\":-1,\"receteUrunId\":\"r-m\",\"uretimId\":\"u-1\"}"); k "T4 iki bağ alanından YALNIZ receteUrunId: KR085" "$r" "KR085"
r=$(fis "{@\"urunId\":\"r-astar\",\"renk\":\"Siyah\",\"miktar\":-1,\"receteSatirId\":\"s1\",\"receteUrunId\":\"r-m\"}"); k "T5 bağ var, üretim emri yok: KR085" "$r" "KR085"
r=$(fis "{@\"urunId\":\"r-astar\",\"renk\":\"Kahve\",\"miktar\":-1,\"receteSatirId\":\"s1\",$B}"); k "T6 DEĞİŞTİRİLMİŞ RENK (satır Siyah, yük adla Kahve; kimlik yok): KR083 — Kahve'den düşmedi" "$r" "KR083"
r=$(fis "{@\"urunId\":\"r-astar\",\"varyantId\":\"rv-kahve\",\"renk\":\"Siyah\",\"miktar\":-1,\"receteSatirId\":\"s1\",$B}"); k "T7 DEĞİŞTİRİLMİŞ VARYANT (ad doğru, varyant kimliği Kahve varyantı): KR083" "$r" "KR083"
r=$(fis "{@\"urunId\":\"r-sunger\",\"olcuId\":\"ro-41\",\"olcu\":\"41\",\"miktar\":-1,\"receteSatirId\":\"s4\",$B}"); k "T8 DEĞİŞTİRİLMİŞ ÖLÇÜ (satır 40, yük 41): KR083 — yeni varyant açılmadı" "$r" "KR083"
r=$(fis "{@\"urunId\":\"r-sunger\",\"olcu\":\"40\",\"renkId\":\"r-siyah\",\"renk\":\"Siyah\",\"miktar\":-1,\"receteSatirId\":\"s4\",$B}"); k "T9 renksiz (yer tutucu) satıra renk eklenmiş yük: KR083" "$r" "KR083"
Q -c "update public.urunler set recete = (select jsonb_agg(case when x ->> 'id' = 's7' then x || '{\"renk\":\"Kahve\",\"renkId\":\"r-kahve\"}'::jsonb else x end order by o) from jsonb_array_elements(recete) with ordinality t(x, o)) where id = 'r-m'"
i4=$(iz)
r=$(fis "{@\"urunId\":\"r-astar\",\"renkId\":\"r-gri\",\"renk\":\"Gri\",\"miktar\":-1,\"receteSatirId\":\"s7\",$B}"); k "T10 BAYAT REÇETE (satır bu arada Gri → Kahve oldu; istemci eski hâliyle Gri gönderiyor): KR083" "$r" "KR083"
Q -c "update public.urunler set recete = (select jsonb_agg(x order by o) from jsonb_array_elements(recete) with ordinality t(x, o) where x ->> 'id' <> 's7') where id = 'r-m'"
r=$(fis "{@\"urunId\":\"r-astar\",\"renkId\":\"r-kahve\",\"renk\":\"Kahve\",\"miktar\":-1,\"receteSatirId\":\"s7\",$B}"); k "T11 BAYAT REÇETE (satır bu arada silindi): KR084" "$r" "KR084"
r=$(fis "{@\"urunId\":\"r-astar\",\"varyantId\":\"rv-siyah\",\"renkId\":\"r-siyah\",\"renk\":\"Siyah\",\"miktar\":-1,\"receteSatirId\":\"s1\",$B}" "{@\"urunId\":\"r-astar\",\"renk\":\"Kahve\",\"miktar\":-1,\"receteSatirId\":\"s1\",$B}"); k "T12 iki satırlı fiş, ikincisi değiştirilmiş: fiş BÜTÜNÜYLE reddedildi (KR083)" "$r" "KR083"
k "T1–T12 on iki reddedilen işlemden sonra varyant · hareket · fiş · renk · ölçü sayıları ve üç varyantın MİKTARI aynı" "$(iz)|$(mik rv-siyah)/$(mik rv-kahve)/$(mik rv-sunger-40)" "$i4|$m4"
r=$(fis "{@\"urunId\":\"r-astar\",\"renk\":\"Siyah\",\"miktar\":-1,\"receteSatirId\":\"s1\",$B}"); k "T13 yük kimliksiz (yalnız ad, reçeteyle aynı): hedef REÇETEDEKİ kimlikten çözüldü, Siyah varyantından düştü" "${r:-tamam}|$(mik rv-siyah)" "tamam|-6"
r=$(fis "{@\"urunId\":\"r-astar\",\"varyantId\":\"rv-siyah\",\"renkId\":\"r-siyah\",\"renk\":\"Siyah\",\"miktar\":-1,\"receteSatirId\":\"b2\",$B2}"); k "T14 reçete satırı YALNIZ adlı (kimlik henüz yazılmamış); yük adı uyuşan kimlikle: kabul, o varyanttan" "${r:-tamam}|$(mik rv-siyah)" "tamam|-7"
r=$(fis "{@\"urunId\":\"r-astar\",\"renk\":\"Kahve\",\"miktar\":-1,\"receteSatirId\":\"b1\",\"ek\":{\"receteSatirId\":\"b1\",\"receteUrunId\":\"r-m2\"},$B2}"); k "T15 aynı satır KENDİ reçetesi ve kendi üretim emriyle (T1 / T2'nin doğru hâli): kabul" "${r:-tamam}|$(mik rv-kahve)" "tamam|-3"
k "T16 istemcinin ek alanında da gönderdiği reçete bağı harekette saklandı (hareket → reçete satırı izlenebilir)" "$(Q -c "select count(*) from public.stk_hareket h where h.varyant_id = 'rv-kahve' and h.ek ->> 'receteSatirId' = 'b1' and h.ek ->> 'receteUrunId' = 'r-m2'")" "1"
echo "— üretim emri sunucuda olmalı (bulunamayan · silinmiş · başka firmanın emri)"
psql -X -q -d postgres -c "drop database if exists r_sina_b" -c "create database r_sina_b template $SABLON" 2>/dev/null
psql -X -q -d r_sina_b -c "set session_replication_role = replica" -c "insert into public.uretim (id, siparis_no, urun_id) values ('u-firma-b', 'B-1', 'r-m')"
Q -c "set session_replication_role = replica" -c "insert into public.uretim (id, siparis_no, urun_id, renk, ek) values ('u-sil', 'UE-9', 'r-m', 'Siyah', '{\"renkId\":\"r-siyah\"}')" -c "delete from public.uretim where id = 'u-sil'"
i5=$(iz); m5="$(mik rv-siyah)/$(mik rv-kahve)/$(mik rv-sunger-40)"; ib=$(psql -X -At -d r_sina_b -c "select (select count(*) from public.stk_hareket) || ':' || (select count(*) from public.stk_fis) || ':' || (select count(*) from public.stk_varyant)")
r=$(fis "{@\"urunId\":\"r-astar\",\"renk\":\"Siyah\",\"miktar\":-1,\"receteSatirId\":\"s1\",\"receteUrunId\":\"r-m\",\"uretimId\":\"yok-emir\"}"); k "E1 BULUNAMAYAN emir (kimlik sunucuda yok): KR086" "$r" "KR086"
r=$(fis "{@\"urunId\":\"r-astar\",\"renk\":\"Siyah\",\"miktar\":-1,\"receteSatirId\":\"s1\",\"receteUrunId\":\"r-m\",\"uretimId\":\"u-sil\"}"); k "E2 SİLİNMİŞ emir: KR086" "$r" "KR086"
r=$(fis "{@\"urunId\":\"r-astar\",\"renk\":\"Siyah\",\"miktar\":-1,\"receteSatirId\":\"s1\",\"receteUrunId\":\"r-m\",\"uretimId\":\"u-firma-b\"}"); k "E3 BAŞKA FİRMANIN emri (emir B firmasının veritabanında var: $(psql -X -At -d r_sina_b -c "select count(*) from public.uretim where id = 'u-firma-b'"), bu firmada yok: $(Q -c "select count(*) from public.uretim where id = 'u-firma-b'")): KR086" "$r" "KR086"
r=$(fis "{@\"urunId\":\"r-astar\",\"renk\":\"Kahve\",\"miktar\":-1,\"receteSatirId\":\"b1\",\"receteUrunId\":\"r-m2\",\"uretimId\":\"u-1\"}"); k "E4 BAŞKA ÜRÜNÜN emri (emir var ama MODEL'in; bağ MODEL-2 reçetesine): KR083" "$r" "KR083"
k "E1–E4 dört retten sonra bu firmada varyant · hareket · fiş · renk · ölçü sayıları ve miktarlar AYNI; B firmasının kayıtları da aynı" "$(iz)|$(mik rv-siyah)/$(mik rv-kahve)/$(mik rv-sunger-40)|$(psql -X -At -d r_sina_b -c "select (select count(*) from public.stk_hareket) || ':' || (select count(*) from public.stk_fis) || ':' || (select count(*) from public.stk_varyant)")" "$i5|$m5|$ib"
psql -X -q -d postgres -c "drop database if exists r_sina_b" 2>/dev/null
echo "— kimliksiz (eski) üretim emri: açıklayıcı ret, adla eşleştirme yok; yeni emir kimlikle oluşur"
Q -c "set session_replication_role = replica" -c "insert into public.uretim (id, siparis_no, urun_id, renk, beden_miktarlari, ek) values ('u-eski', 'ESKI-1', 'r-m', 'Siyah', '[{\"beden\":\"40\",\"miktar\":5}]', '{}'), ('u-yarim', 'YARIM-1', 'r-m', 'Siyah', '[{\"beden\":\"40\",\"miktar\":5},{\"beden\":\"41\",\"miktar\":5}]', '{\"renkId\":\"r-siyah\",\"olcuIdleri\":{\"40\":\"b-40\"}}'), ('u-renksiz', 'RSZ-1', 'r-m', 'Siyah', '[{\"beden\":\"40\",\"miktar\":5}]', '{\"olcuIdleri\":{\"40\":\"b-40\"}}')"
i7=$(iz); m7="$(mik rv-siyah)/$(mik rv-kahve)"; u7=$(Q -c "select md5(string_agg(to_jsonb(u)::text, '' order by id)) from public.uretim u"); BK='"urunId":"r-astar","renk":"Siyah","miktar":-1,"receteSatirId":"s1","receteUrunId":"r-m"'
r=$(fis "{@$BK,\"uretimId\":\"u-eski\"}"); k "N1 KİMLİKSİZ emir (renk ve beden adla, ek boş): KR088 — adla eşleştirilip geçirilmedi" "$r" "KR088"
r=$(fis "{@$BK,\"uretimId\":\"u-yarim\"}"); k "N2 emrin bir bedeninin kimliği yok (41): KR088" "$r" "KR088"
r=$(fis "{@$BK,\"uretimId\":\"u-renksiz\"}"); k "N3 emrin renk kimliği yok (beden kimlikleri var): KR088" "$r" "KR088"
k "N1–N3 üç retten sonra sayılar ve miktarlar AYNI; üretim emirleri SİLİNMEDİ, DEĞİŞMEDİ" "$(iz)|$(mik rv-siyah)/$(mik rv-kahve)|$(Q -c "select md5(string_agg(to_jsonb(u)::text, '' order by id)) from public.uretim u")" "$i7|$m7|$u7"
r=$(fis '{@"urunId":"r-astar","renkId":null,"renk":"Siyah","olcuId":null,"olcu":null,"miktar":-1,"uretimId":"u-eski"}'); k "N4 ESKİ İSTEMCİ (reçete bağı yok) kimliksiz emirle: bugünkü gibi kabul — paket eski yolu değiştirmedi" "${r:-tamam}" "tamam"
Q -c "set session_replication_role = replica" -c "insert into public.urunler (id, ad, kategori, olcu_tipi, birim) values ('r-mk', 'MODEL-K', 'Mamul', 'Beden', 'çift')" -c "insert into public.stk_varyant (id, urun_id, renk_id, olcu_id, aktif) values ('rv-mk-40', 'r-mk', 'r-siyah', 'b-40', true), ('rv-mk-41', 'r-mk', 'r-siyah', 'b-41', true)" -c "update public.urunler set recete = '[{\"id\":\"mk1\",\"hammaddeUrunId\":\"r-astar\",\"hammaddeAd\":\"ASTAR\",\"renk\":\"Siyah\",\"renkId\":\"r-siyah\",\"beden\":\"Standart\",\"mamulRenk\":\"Siyah\",\"mamulBeden\":\"Tüm Bedenler\",\"miktar\":1}]'::jsonb where id = 'r-mk'"
r=$(ali "insert into public.uretim (id, siparis_no, urun_id, renk, beden_miktarlari, ek) values ('u-yeni', 'YENI-1', 'r-mk', 'Siyah', '[{\"beden\":\"40\",\"miktar\":5},{\"beden\":\"41\",\"miktar\":5}]', '{}')"); k "N5 YENİ emir istemci yoluyla (kimlik göndermeden) açıldı: Paket S renk ve HER bedenin kimliğini yazdı" "${r:-tamam}|$(Q -c "select ek ->> 'renkId' || '/' || (ek -> 'olcuIdleri' ->> '40') || '/' || (ek -> 'olcuIdleri' ->> '41') from public.uretim where id = 'u-yeni'")" "tamam|r-siyah/b-40/b-41"
m8=$(mik rv-siyah); r=$(fis "{@\"urunId\":\"r-astar\",\"renk\":\"Siyah\",\"miktar\":-10,\"receteSatirId\":\"mk1\",\"receteUrunId\":\"r-mk\",\"uretimId\":\"u-yeni\"}"); k "N6 yeni (kimlikli) emirle reçeteye bağlı tüketim: kabul, 10 düştü" "${r:-tamam}|$(mik rv-siyah)" "tamam|$(awk "BEGIN{print $m8-10}")"
fno=$(Q -c "select fis_id from public.stk_hareket where uretim_id = 'u-yeni' and not iptal limit 1"); r=$(ali "select public.fis_iptal('{\"no\":\"$fno\"}'::jsonb)"); k "N7 fiş iptal edildi: miktar tüketim öncesine döndü, fiş iptal" "${r:-tamam}|$(mik rv-siyah)|$(Q -c "select iptal from public.stk_fis where id = '$fno'")" "tamam|$m8|t"
echo "— bayat reçete: birim miktar ve proses (açık üretim güncel reçeteyle tüketir; eski miktar sessizce kabul edilmez)"
Q -c "update public.urunler set recete = (select jsonb_agg(case when x ->> 'id' = 's6' then x || '{\"miktar\":3,\"proses\":\"Dikim\"}'::jsonb else x end order by o) from jsonb_array_elements(recete) with ordinality t(x, o)) where id = 'r-m'"
i6=$(iz); m6="$(mik rv-siyah)/$(mik rv-kahve)"
S6="\"urunId\":\"r-astar\",\"varyantId\":\"rv-kahve\",\"renkId\":\"r-kahve\",\"renk\":\"Kahve\",\"receteSatirId\":\"s6\",$B"
r=$(fis "{@$S6,\"miktar\":-20,\"receteMiktar\":2,\"receteProses\":\"Dikim\"}"); k "M1 BAYAT MİKTAR (reçete 2 → 3 oldu; istemci eski 2 ile 10 çift için 20 düşmek istiyor): KR087 — eski miktarla tüketim kabul edilmedi" "$r" "KR087"
r=$(fis "{@$S6,\"miktar\":-30,\"receteMiktar\":3,\"receteProses\":\"\"}"); k "M2 BAYAT PROSES (satır bu arada Dikim prosesine alındı; istemci eski, prosessiz hâliyle gönderiyor): KR087" "$r" "KR087"
r=$(fis "{@$S6,\"miktar\":-30,\"receteMiktar\":null,\"receteProses\":\"Dikim\"}"); k "M3 görülen birim miktar gönderilmemiş: KR085 (denetimsiz geçirilmedi)" "$r" "KR085"
r=$(fis "{@\"urunId\":\"r-astar\",\"varyantId\":\"rv-kahve\",\"renkId\":\"r-kahve\",\"renk\":\"Kahve\",\"receteSatirId\":\"s6\",\"receteUrunId\":\"r-m\",\"uretimId\":\"u-1\",\"miktar\":-30,\"receteMiktar\":3}"); k "M4 görülen proses gönderilmemiş: KR085" "$r" "KR085"
r=$(fis "{@$S6,\"miktar\":-20,\"receteMiktar\":\"2\",\"receteProses\":\"Dikim\"}" "{@\"urunId\":\"r-astar\",\"renk\":\"Siyah\",\"miktar\":-1,\"receteSatirId\":\"s1\",$B}"); k "M5 iki satırlı fiş, biri bayat miktarlı: fiş BÜTÜNÜYLE reddedildi (KR087)" "$r" "KR087"
k "M1–M5 beş retten sonra sayılar ve miktarlar AYNI" "$(iz)|$(mik rv-siyah)/$(mik rv-kahve)" "$i6|$m6"
r=$(fis "{@$S6,\"miktar\":-30,\"receteMiktar\":3,\"receteProses\":\"Dikim\"}"); k "M6 GÜNCEL reçeteyle (3, Dikim): kabul — 30 düştü" "${r:-tamam}|$(mik rv-kahve)" "tamam|$(echo "$m6" | cut -d/ -f2 | awk '{print $1-30}')"
r=$(fis "{@$S6,\"miktar\":-37.5,\"receteMiktar\":3.0,\"receteProses\":\" Dikim \"}"); k "M7 ELLE VERİLEN miktar (toplam 37,5 — birim miktarla çarpım değil) + güncel reçete: kabul; sayı biçimi (3.0) ve boşluk fark sayılmaz" "${r:-tamam}" "tamam"
echo "— mamul bağı: satır emrin mamul rengine / bedenine uygun olmalı (kimlikle); \"Tüm Bedenler\" kapsam"
Q -c "set session_replication_role = replica" -c "insert into public.uretim (id, siparis_no, urun_id, renk, beden_miktarlari, ek) values ('u-t', 'UE-T', 'r-m', 'Taba', '[{\"beden\":\"40\",\"miktar\":5}]', '{\"renkId\":\"srenk-b0f70f1be079\",\"olcuIdleri\":{\"40\":\"b-40\"}}'), ('u-41', 'UE-41', 'r-m', 'Siyah', '[{\"beden\":\"41\",\"miktar\":5}]', '{\"renkId\":\"r-siyah\",\"olcuIdleri\":{\"41\":\"b-41\"}}')" \
  -c "update public.urunler set recete = recete || '[{\"id\":\"mt1\",\"hammaddeUrunId\":\"r-astar\",\"hammaddeAd\":\"ASTAR\",\"renk\":\"Siyah\",\"renkId\":\"r-siyah\",\"beden\":\"Standart\",\"mamulRenk\":\"Taba\",\"mamulBeden\":\"Tüm Bedenler\",\"miktar\":1},
   {\"id\":\"ms41\",\"hammaddeUrunId\":\"r-astar\",\"hammaddeAd\":\"ASTAR\",\"renk\":\"Siyah\",\"renkId\":\"r-siyah\",\"beden\":\"Standart\",\"mamulRenk\":\"Siyah\",\"mamulRenkId\":\"r-siyah\",\"mamulBeden\":\"41\",\"mamulOlcuId\":\"b-41\",\"miktar\":1},
   {\"id\":\"ms40ad\",\"hammaddeUrunId\":\"r-astar\",\"hammaddeAd\":\"ASTAR\",\"renk\":\"Siyah\",\"renkId\":\"r-siyah\",\"beden\":\"Standart\",\"mamulRenk\":\"Siyah\",\"mamulBeden\":\"40\",\"miktar\":1},
   {\"id\":\"mc\",\"hammaddeUrunId\":\"r-astar\",\"hammaddeAd\":\"ASTAR\",\"renk\":\"Siyah\",\"renkId\":\"r-siyah\",\"beden\":\"Standart\",\"mamulRenk\":\"Siyah\",\"mamulRenkId\":\"srenk-b0f70f1be079\",\"mamulBeden\":\"Tüm Bedenler\",\"miktar\":1},
   {\"id\":\"mx\",\"hammaddeUrunId\":\"r-astar\",\"hammaddeAd\":\"ASTAR\",\"renk\":\"Siyah\",\"renkId\":\"r-siyah\",\"beden\":\"Standart\",\"mamulRenk\":\"Mor\",\"mamulBeden\":\"Tüm Bedenler\",\"miktar\":1}]'::jsonb where id = 'r-m'"
MP() { echo "{@\"urunId\":\"r-astar\",\"renk\":\"Siyah\",\"miktar\":-1,\"receteSatirId\":\"$1\",\"receteUrunId\":\"r-m\",\"uretimId\":\"$2\"}"; }
i8=$(iz); m8="$(mik rv-siyah)/$(mik rv-kahve)"
r=$(fis "$(MP mt1 u-1)"); k "P1 YANLIŞ MAMUL SATIRI: Taba renginin satırı, Siyah üretim emriyle: KR089" "$r" "KR089"
r=$(fis "$(MP ms41 u-1)"); k "P2 YANLIŞ BEDEN SATIRI: 41 bedeninin satırı (kimlikli), emirde yalnız 40 var: KR089" "$r" "KR089"
r=$(fis "$(MP ms40ad u-41)"); k "P3 yanlış beden, satır yalnız adlı (40; kimlik mamulün varyantından çözüldü), emirde yalnız 41 var: KR089" "$r" "KR089"
r=$(fis "$(MP mc u-1)"); k "P4 satırın mamul rengi adı Siyah, kimliği Taba (çelişkili): KR081" "$r" "KR081"
r=$(fis "$(MP mx u-1)"); k "P5 satırın mamul rengi (Mor) üründe hiçbir kayda bağlanamıyor: KR089 (tahmin yok)" "$r" "KR089"
r=$(fis "$(MP s1 u-t)"); k "P6 Siyah renginin \"Tüm Bedenler\" satırı, Taba emriyle: KR089" "$r" "KR089"
k "P1–P6 altı retten sonra varyant · hareket · fiş · renk · ölçü sayıları ve miktarlar AYNI" "$(iz)|$(mik rv-siyah)/$(mik rv-kahve)" "$i8|$m8"
m9=$(mik rv-siyah)
r=$(fis "$(MP mt1 u-t)"); k "P7 Taba satırı (yalnız adlı), Taba emriyle: kabul — kimlik mamulün kendi varyantından çözüldü" "${r:-tamam}|$(mik rv-siyah)" "tamam|$(awk "BEGIN{print $m9-1}")"
r=$(fis "$(MP ms41 u-41)"); k "P8 41 bedeninin satırı (kimlikli), 41 bedenli emirle: kabul" "${r:-tamam}|$(mik rv-siyah)" "tamam|$(awk "BEGIN{print $m9-2}")"
r=$(fis "$(MP ms40ad u-1)"); k "P9 40 bedeninin satırı (adlı), 40 bedenli emirle: kabul" "${r:-tamam}|$(mik rv-siyah)" "tamam|$(awk "BEGIN{print $m9-3}")"
r=$(fis "$(MP s1 u-41)"); k "P10 \"TÜM BEDENLER\" kapsamı korunuyor: Siyah'ın kapsam satırı 41 bedenli emirde de geçerli — kabul" "${r:-tamam}|$(mik rv-siyah)" "tamam|$(awk "BEGIN{print $m9-4}")"
Q -c "set session_replication_role = replica" -c "insert into public.stk_renk (id, ad, tur, aktif) values ('r-taba2', 'Taba', 'model', true)" -c "insert into public.stk_varyant (id, urun_id, renk_id, olcu_id, aktif) values ('rv-m-t2', 'r-m', 'r-taba2', 'b-41', true)"
i9=$(iz); r=$(fis "$(MP mt1 u-t)"); k "P11 üründe AYNI ADLI iki mamul rengi (Taba ×2), satır yalnız adlı: hangi rengin satırı belli değil — KR089, hiçbir şey yazılmadı" "$r|$([ "$(iz)" = "$i9" ] && echo aynı)" "KR089|aynı"
Q -c "set session_replication_role = replica" -c "delete from public.stk_varyant where id = 'rv-m-t2'" -c "delete from public.stk_renk where id = 'r-taba2'"
r=$(fis '{@"urunId":"r-astar","renkId":null,"renk":"Siyah","olcuId":null,"olcu":null,"miktar":-1,"uretimId":"u-t"}'); k "P12 ESKİ İSTEMCİ (bağ yok): mamul denetimi yok, bugünkü gibi kabul" "${r:-tamam}" "tamam"
echo "— reçete kaydı (yalnız değişen / yeni satır doğrulanır)"
ekle() { ali "update public.urunler set recete = recete || '[$1]'::jsonb where id = 'r-m'"; }
degis() { ali "update public.urunler set recete = (select jsonb_agg(case when x ->> 'id' = '$1' then x || '$2'::jsonb else x end order by o) from jsonb_array_elements(recete) with ordinality t(x, o)) where id = 'r-m'"; }
r=$(ekle '{"id":"n1","hammaddeUrunId":"r-astar","hammaddeAd":"ASTAR","renk":"Kahve","renkId":"r-kahve","beden":"Standart","miktar":1}'); k "K1 yeni sağlıklı satır eklendi; reçetedeki ESKİ çelişkili / pasif / eksik satırlar kaydı engellemedi" "${r:-tamam}|$(rec n1 renkId)" "tamam|r-kahve"
r=$(ekle '{"id":"n2","hammaddeUrunId":"r-astar","hammaddeAd":"ASTAR","renk":"Kahve","renkId":"r-siyah","beden":"Standart","miktar":1}'); k "K2 yeni satır, ad Kahve + kimlik Siyah: KR081, satır yazılmadı" "$r|$(rec n2 id)" "KR081|"
r=$(ekle '{"id":"n3","hammaddeUrunId":"r-astar","hammaddeAd":"ASTAR","renk":"Kahve","renkId":"yok-renk","beden":"Standart","miktar":1}'); k "K3 yeni satır, kayıtlı olmayan renk kimliği: KR084" "$r|$(rec n3 id)" "KR084|"
r=$(ekle '{"id":"n4","hammaddeUrunId":"yok-urun","hammaddeAd":"YOK","renk":"Kahve","beden":"Standart","miktar":1}'); k "K4 yeni satır, hammadde kayıtlı değil: KR080" "$r|$(rec n4 id)" "KR080|"
r=$(ekle '{"id":"n5","hammaddeUrunId":"r-sunger","hammaddeAd":"SÜNGER","renk":"Standart","renkId":"r-standart","beden":"40","olcuId":"b-40","miktar":1}'); k "K5 Boyut hammaddesine Beden grubundan ölçü kimliği: KR062" "$r|$(rec n5 id)" "KR062|"
r=$(ekle '{"id":"n6","hammaddeUrunId":"r-sunger","hammaddeAd":"SÜNGER","renk":"Standart","renkId":"r-standart","beden":"40","olcuId":"ro-40","miktar":1}'); k "K6 yer tutucu renk (kimliği dolu) + geçerli ölçü kimliği: kabul; yer tutucu kimliği DEĞİŞTİRİLMEDEN yazıldı" "${r:-tamam}|$(rec n6 renkId)|$(rec n6 olcuId)" "tamam|r-standart|ro-40"
r=$(ekle '{"id":"n7","hammaddeUrunId":"r-astar","hammaddeAd":"ASTAR","renk":"Mavi","renkId":"rk-pasif","beden":"Standart","miktar":1}'); k "K7 YENİ satır PASİF renk kaydına bağlı: KR082, satır yazılmadı (yeni pasif bağlantı kurulmaz)" "$r|$(rec n7 id)" "KR082|"
r=$(degis s3 '{"miktar":6}'); k "K7b pasif renge bağlı ESKİ satırda (s3) yalnız miktar değişti: kabul — eski satır kaydı engellemez" "${r:-tamam}|$(rec s3 miktar)|$(rec s3 renkId)" "tamam|6|rk-pasif"
r=$(degis s3 '{"beden":"Standart ","aciklama":"x"}'); k "K7c aynı eski satırda renk bağlantısı DEĞİŞMEDEN başka alan değişti (ölçü yazımı): renk bağlantısı yeniden denetlenmedi — kabul" "${r:-tamam}|$(rec s3 renkId)" "tamam|rk-pasif"
Q -c "set session_replication_role = replica" -c "insert into public.stk_olcu (id, ad, tur, aktif) values ('ro-pasif', '45', 'Boyut', false)"; i1=$(echo "$i1" | awk -F: '{print $1":"$2":"$3":"$4":"$5+1}')
r=$(ekle '{"id":"n7o","hammaddeUrunId":"r-sunger","hammaddeAd":"SÜNGER","renk":"Standart","beden":"45","olcuId":"ro-pasif","miktar":1}'); k "K7d YENİ satır PASİF ölçü kaydına bağlı: KR082" "$r|$(rec n7o id)" "KR082|"
echo "— hammaddesi değişen satır YENİ bağlantıdır (sürüm 7)"
Q -c "set session_replication_role = replica" -c "insert into public.urunler (id, ad, kategori, olcu_tipi, birim) values ('r-sunger2', 'SÜNGER-2', 'Hammadde', 'Boyut', 'adet')" -c "update public.urunler set recete = recete || '[{\"id\":\"sp-o\",\"hammaddeUrunId\":\"r-sunger\",\"hammaddeAd\":\"SÜNGER\",\"renk\":\"Standart\",\"beden\":\"45\",\"olcuId\":\"ro-pasif\",\"miktar\":1}]'::jsonb where id = 'r-m'" > /dev/null
r=$(degis s3 '{"hammaddeUrunId":"r-diger","hammaddeAd":"DİĞER"}'); k "K7e pasif renge bağlı ESKİ satırın (s3) HAMMADDESİ değişti, renk adı ve kimliği aynı kaldı: KR082, satır değişmedi" "$r|$(rec s3 hammaddeUrunId)/$(rec s3 renkId)" "KR082|r-astar/rk-pasif"
r=$(degis sp-o '{"hammaddeUrunId":"r-sunger2","hammaddeAd":"SÜNGER-2"}'); k "K7f pasif ölçüye bağlı eski satırın (sp-o) HAMMADDESİ değişti, ölçü adı ve kimliği aynı kaldı: KR082, satır değişmedi" "$r|$(rec sp-o hammaddeUrunId)/$(rec sp-o olcuId)" "KR082|r-sunger/ro-pasif"
r=$(degis s3 '{"miktar":7}'); r2=$(degis sp-o '{"miktar":3}'); k "K7g aynı iki satırda AYNI hammaddede yalnız miktar değişti: kabul (istisna korunuyor)" "${r:-tamam}${r2}|$(rec s3 miktar)/$(rec sp-o miktar)" "tamam|7/3"
ekle '{"id":"n7h","hammaddeUrunId":"r-astar","hammaddeAd":"ASTAR","renk":"Siyah","renkId":"r-siyah","beden":"Standart","miktar":1}' > /dev/null
r=$(degis n7h '{"hammaddeUrunId":"r-diger","hammaddeAd":"DİĞER"}'); k "K7h hammaddesi değişen satır ETKİN renge bağlı: kabul (engel yalnız pasif bağlantıda)" "${r:-tamam}|$(rec n7h hammaddeUrunId)" "tamam|r-diger"
r=$(ekle '{"id":"n8","hammaddeUrunId":"r-astar","hammaddeAd":"ASTAR","renk":"Siyah","beden":"Standart","miktar":1}'); k "K8 ESKİ İSTEMCİ: kimliksiz yeni satır kabul; sunucu kimlik UYDURMADI (doldurma ayrı adım)" "${r:-tamam}|$(rec n8 renkId)" "tamam|-"
r=$(degis s1 '{"renk":"Kahve"}'); k "K9 ESKİ İSTEMCİ adı değiştirdi, kimliği olduğu gibi taşıdı (bayat kimlik): REDDEDİLMEDİ; kimlik hammaddenin o adla tek varyantından yeniden bulundu" "${r:-tamam}|$(rec s1 renk)|$(rec s1 renkId)" "tamam|Kahve|r-kahve"
r=$(degis s1 '{"renk":"Mor"}'); k "K10 ESKİ İSTEMCİ adı hammaddede olmayan bir renge çevirdi, kimlik bayat: reddedilmedi; bayat kimlik o satırdan kaldırıldı (yanlış kimlik saklanmadı)" "${r:-tamam}|$(rec s1 renk)|$(rec s1 renkId)" "tamam|Mor|-"
r=$(degis s6 '{"renk":"Siyah","renkId":"r-kahve"}'); k "K11 bayat kimlik, ikinci örnek (ad Kahve → Siyah, kimlik eski satırdaki gibi Kahve kaldı): reddedilmedi, kimlik Siyah'a çevrildi" "${r:-tamam}|$(rec s6 renkId)" "tamam|r-siyah"
r=$(degis s6 '{"renk":"Kahve","renkId":"r-gri"}'); k "K12 ad DA kimlik DE değişti ve çelişiyor (ad Kahve, yeni kimlik Gri — bayat değil, açık çelişki): KR081, satır değişmedi" "$r|$(rec s6 renk)/$(rec s6 renkId)" "KR081|Siyah/r-siyah"
r=$(degis s4 '{"miktar":9}'); k "K13 yer tutucu satırda yalnız miktar değişti: kabul; kimlik alanına dokunulmadı" "${r:-tamam}|$(rec s4 miktar)|$(rec s4 renkId)" "tamam|9|r-standart"
echo "— \"yalnız değişen satır\" kuralı: miktar değişikliği · satır kopyalama · kimlik değiştirme"
r=$(degis s2 '{"miktar":7,"birim":"desi","proses":"Saya","aciklama":"not"}'); k "D1 MİKTAR (ve birim / proses / açıklama) değişikliği, satır kimliği aynı, ÇELİŞKİLİ eski satırda: değişmemiş sayılır, doğrulanmaz — kabul" "${r:-tamam}|$(rec s2 miktar)|$(rec s2 renk)/$(rec s2 renkId)" "tamam|7|Kahve/r-siyah"
r=$(degis s2 '{"mamulRenk":"Bordo","mamulBeden":"38"}'); k "D2 mamul rengi / bedeni değişikliği (mamul tarafı bu paketin kapsamı dışı): doğrulanmaz — kabul" "${r:-tamam}|$(rec s2 mamulRenk)" "tamam|Bordo"
r=$(ekle '{"id":"kopya-s2","hammaddeUrunId":"r-astar","hammaddeAd":"ASTAR","renk":"Kahve","renkId":"r-siyah","beden":"Standart","miktar":2}'); k "D3 SATIR KOPYALAMA, çelişkili satırın kopyası (yeni satır kimliği): YENİ satır sayılır, tam doğrulanır — KR081, kopya yazılmadı" "$r|$(rec kopya-s2 id)" "KR081|"
r=$(ali "update public.urunler set recete = (select jsonb_agg(case when x ->> 'id' = 's2' then x || '{\"id\":\"s2-yeni\",\"miktar\":8}'::jsonb else x end order by o) from jsonb_array_elements(recete) with ordinality t(x, o)) where id = 'r-m'"); k "D4 çelişkili satır SİLİNİP YENİ KİMLİKLE yeniden yazıldı (ekranın düzenleme biçimi; yalnız miktar farklı): yeni satır sayılır — KR081, eski satır yerinde" "$r|$(rec s2 miktar)|$(rec s2-yeni id)" "KR081|7|"
r=$(ekle '{"id":"kopya-n1","hammaddeUrunId":"r-astar","hammaddeAd":"ASTAR","renk":"Kahve","renkId":"r-kahve","beden":"Standart","miktar":3}'); k "D5 sağlıklı satırın kopyası: kabul, kimlik aynen" "${r:-tamam}|$(rec kopya-n1 renkId)" "tamam|r-kahve"
r=$(ekle '{"id":"kopya-s4","hammaddeUrunId":"r-sunger","hammaddeAd":"SÜNGER","renk":"Standart","renkId":"r-standart","beden":"40","miktar":1}'); k "D6 yer tutucu satırın kopyası: kabul; yer tutucu kimliği değiştirilmedi, doğrulanmadı" "${r:-tamam}|$(rec kopya-s4 renkId)" "tamam|r-standart"
Q -c "set session_replication_role = replica" -c "insert into public.stk_renk (id, ad, tur, aktif) values ('r-kahve2', 'Kahve', 'model', true)"; i1=$(echo "$i1" | awk -F: '{print $1":"$2":"$3":"$4+1":"$5}')
r=$(degis n1 '{"renkId":"r-kahve2"}'); k "D7 KİMLİK DEĞİŞTİRME, ad aynı, kimlik aynı adlı BAŞKA kayda (Kahve renk → Kahve model): doğrulanır, ad uyuşuyor — kabul" "${r:-tamam}|$(rec n1 renkId)" "tamam|r-kahve2"
r=$(degis n1 '{"renkId":"r-gri"}'); k "D8 KİMLİK DEĞİŞTİRME, ad aynı kaldı, yeni kimlik başka adlı kayıt (Gri): KR081, satır değişmedi" "$r|$(rec n1 renkId)" "KR081|r-kahve2"
r=$(degis n1 '{"renkId":"yok-kimlik"}'); k "D9 KİMLİK DEĞİŞTİRME, kayıtlı olmayan kimliğe: KR084, satır değişmedi" "$r|$(rec n1 renkId)" "KR084|r-kahve2"
r=$(degis n1 '{"renkId":""}'); k "D10 KİMLİK KALDIRMA (ad duruyor): kabul — satır adlı satıra döner, çelişki yok; sunucu kimlik uydurmaz" "${r:-tamam}|$(rec n1 renk)/$(rec n1 renkId)" "tamam|Kahve/"
r=$(degis n1 '{"renkId":"rk-pasif","renk":"Mavi"}'); k "D11 mevcut satırın bağlantısı PASİF kayda ÇEVRİLDİ (ad ve kimlik tutarlı): KR082, satır değişmedi" "$r|$(rec n1 renk)/$(rec n1 renkId)" "KR082|Kahve/"
r=$(degis kopya-n1 '{"hammaddeUrunId":"r-diger","hammaddeAd":"DİĞER"}'); k "D12 HAMMADDE değişti, renk adı + kimliği aynı kaldı (tutarlı çift): doğrulanır — kabul" "${r:-tamam}|$(rec kopya-n1 hammaddeUrunId)" "tamam|r-diger"
echo "— reçete kaydı, mamul tarafı"
r=$(ekle '{"id":"mk1","hammaddeUrunId":"r-astar","hammaddeAd":"ASTAR","renk":"Siyah","renkId":"r-siyah","beden":"Standart","mamulRenk":"Siyah","mamulRenkId":"srenk-b0f70f1be079","mamulBeden":"Tüm Bedenler","miktar":1}'); k "MK1 yeni satır, mamul rengi adı Siyah + kimliği Taba: KR081, yazılmadı" "$r|$(rec mk1 id)" "KR081|"
r=$(ekle '{"id":"mk2","hammaddeUrunId":"r-astar","hammaddeAd":"ASTAR","renk":"Siyah","renkId":"r-siyah","beden":"Standart","mamulRenk":"Siyah","mamulRenkId":"yok-renk","mamulBeden":"Tüm Bedenler","miktar":1}'); k "MK2 kayıtlı olmayan mamul rengi kimliği: KR084" "$r|$(rec mk2 id)" "KR084|"
r=$(ekle '{"id":"mk3","hammaddeUrunId":"r-astar","hammaddeAd":"ASTAR","renk":"Siyah","renkId":"r-siyah","beden":"Standart","mamulRenk":"Siyah","mamulRenkId":"r-siyah","mamulBeden":"40","mamulOlcuId":"b-40","miktar":1}'); k "MK3 tutarlı mamul rengi + bedeni kimliği: kabul" "${r:-tamam}|$(rec mk3 mamulRenkId)/$(rec mk3 mamulOlcuId)" "tamam|r-siyah/b-40"
r=$(ekle '{"id":"mk4","hammaddeUrunId":"r-astar","hammaddeAd":"ASTAR","renk":"Siyah","renkId":"r-siyah","beden":"Standart","mamulRenk":"Siyah","mamulRenkId":"r-siyah","mamulBeden":"Tüm Bedenler","mamulOlcuId":"herhangi","miktar":1}'); k "MK4 \"Tüm Bedenler\" satırında beden kimliği alanı doğrulanmaz, değiştirilmez (kapsam, beden kaydı değil): kabul" "${r:-tamam}|$(rec mk4 mamulOlcuId)" "tamam|herhangi"
r=$(ekle '{"id":"mk5","hammaddeUrunId":"r-astar","hammaddeAd":"ASTAR","renk":"Siyah","renkId":"r-siyah","beden":"Standart","mamulRenk":"Siyah","mamulBeden":"40","mamulOlcuId":"ro-40","miktar":1}'); k "MK5 Beden tipli mamule Boyut grubundan beden kimliği: KR062" "$r|$(rec mk5 id)" "KR062|"
r=$(degis mk3 '{"mamulBeden":"41"}'); k "MK6 bayat mamul bedeni kimliği (ad 40 → 41, kimlik eski kaldı): reddedilmedi, mamulün varyantından yeniden bulundu" "${r:-tamam}|$(rec mk3 mamulBeden)/$(rec mk3 mamulOlcuId)" "tamam|41/b-41"
r=$(degis s2 '{"mamulRenk":"Siyah","mamulRenkId":"r-siyah"}'); k "MK7 hammadde tarafı ÇELİŞKİLİ eski satırda yalnız mamul tarafı değişti: yalnız mamul tarafı doğrulandı — kabul; hammadde tarafına dokunulmadı" "${r:-tamam}|$(rec s2 mamulRenkId)|$(rec s2 renk)/$(rec s2 renkId)" "tamam|r-siyah|Kahve/r-siyah"
r=$(ekle '{"id":"mk9","hammaddeUrunId":"r-astar","hammaddeAd":"ASTAR","renk":"Siyah","renkId":"r-siyah","beden":"Standart","mamulRenk":"Mavi","mamulRenkId":"rk-pasif","mamulBeden":"Tüm Bedenler","miktar":1}'); k "MK9 yeni satırın MAMUL rengi pasif kayda bağlı: KR082" "$r|$(rec mk9 id)" "KR082|"
r=$(degis mk3 '{"miktar":9}'); k "MK8 miktar değişikliği: iki taraf da değişmemiş sayılır — kabul" "${r:-tamam}|$(rec mk3 miktar)" "tamam|9"
r=$(Q -c "update public.urunler set recete = recete || '[{\"id\":\"n9\",\"hammaddeUrunId\":\"r-astar\",\"renk\":\"Kahve\",\"renkId\":\"r-siyah\",\"beden\":\"Standart\"}]'::jsonb where id = 'r-m'" 2>&1 | grep -c ERROR); k "K14 yönetim bağlantısı (jetonsuz, SQL Editor): doğrulama yok — elle düzeltme yolu açık" "$r|$(rec n9 renkId)" "0|r-siyah"
k "reçete kayıtları hiçbir varyant, renk ya da ölçü kaydı AÇMADI" "$(Q -c "select (select count(*) from public.stk_renk) || ':' || (select count(*) from public.stk_olcu)")" "$(echo "$i1" | cut -d: -f4-5)"
echo "— sürüm bildirimi (istemci tüketimden önce sorar)"
k "V1 oturum açmış kullanıcı rct_surum() çağırabiliyor: $PS; anon çağıramıyor; öteki üç fonksiyon dışarıdan çağrılamıyor" "$(Q -c "begin" -c "$JW" -c "set local role authenticated" -c "select public.rct_surum()" -c "commit" | tail -1)|$(Q -c "select has_function_privilege('anon', 'public.rct_surum()', 'execute') || '/' || has_function_privilege('authenticated', 'public.rct_varyant_coz(jsonb)', 'execute') || '/' || has_function_privilege('authenticated', 'public.rct_satir_denetle(jsonb, jsonb, text)', 'execute')")" "$PS|false/false/false"
echo "— durdurma kipi (geri alma hazırlığı): paket kurulu kalır, reçeteye bağlı tüketim reddedilir"
BAGLI='{@"urunId":"r-kutu","renk":"Siyah","miktar":-1,"receteSatirId":"ak","receteUrunId":"r-m","uretimId":"u-1"}'; BAGSIZ='{@"urunId":"r-astar","renkId":null,"renk":"Siyah","olcuId":null,"olcu":null,"miktar":-1}'
SUR() { Q -c "begin" -c "$JW" -c "set local role authenticated" -c "select public.rct_surum()" -c "commit" | tail -1; }
m0=$(mik rv-kutu-siyah); r=$(fis "$BAGLI"); k "S1 durdurmadan önce reçeteye bağlı tüketim kabul (karşılaştırma)" "${r:-tamam}|$(mik rv-kutu-siyah)" "tamam|$((m0 - 1))"
sed 's/$/\r/' $G/78-r-durdur.sql > $T; d=$(Q -f $T 2>&1 | tail -1); k "S2 78-r-durdur.sql (CRLF): paket KURULU kaldı, durum DURDURULDU; istemcinin sorusu 0 döndü" "$d|$(SUR)" "99|GENEL|KURULU — DURDURULDU|0"
is=$(iz); ms="$(mik rv-kutu-siyah)/$(mik rv-siyah)"; r=$(fis "$BAGLI"); k "S3 durdurma açıkken reçeteye bağlı tüketim (istemci sormadan doğrudan gönderse de): KR090; sayılar ve miktarlar AYNI" "$r|$([ "$(iz)" = "$is" ] && echo aynı)|$(mik rv-kutu-siyah)/$(mik rv-siyah)" "KR090|aynı|$ms"
ma=$(mik rv-siyah); r=$(fis "$BAGSIZ"); k "S4 durdurma açıkken reçete bağı TAŞIMAYAN tüketim (geri dönüş / eski istemci): kabul — etkilenmedi" "${r:-tamam}|$(mik rv-siyah)" "tamam|$((ma - 1))"
r=$(ekle '{"id":"n-dur","hammaddeUrunId":"r-astar","hammaddeAd":"ASTAR","renk":"Kahve","renkId":"r-kahve","beden":"Standart","miktar":1}'); r2=$(ekle '{"id":"n-dur2","hammaddeUrunId":"r-astar","hammaddeAd":"ASTAR","renk":"Mavi","renkId":"rk-pasif","beden":"Standart","miktar":1}'); k "S5 durdurma açıkken reçete KAYDI denetimi sürüyor: sağlıklı satır kabul, pasif bağlantı KR082" "${r:-tamam}|$r2" "tamam|KR082"
k "S6 geçiş sorgusu (salt okur): 1. satır DURDURULDU" "$(Q -f $G/78-r-gecis-salt-okur.sql | head -1 | cut -d'|' -f3 | cut -c1-10)" "DURDURULDU"
d=$(Q -f $G/78-r-durdur.sql 2>&1 | tail -1); k "S7 durdurma ikinci kez (LF): aynı durum, hata yok" "$d" "99|GENEL|KURULU — DURDURULDU"
d=$(Q -f $G/78-r-surdur.sql 2>&1 | tail -1); r=$(fis "$BAGLI"); k "S8 78-r-surdur.sql: durum KURULU, soru $PS, reçeteye bağlı tüketim yeniden kabul" "$d|$(SUR)|${r:-tamam}" "99|GENEL|KURULU|$PS|tamam"
echo "— geri alma"
g=$(Q -f $G/73-y-geri-al.sql 2>&1 | grep -c "Paket R (reçete) kurulu"); k "G1 Paket R kuruluyken Paket Y geri alınamaz (açık hatayla durur, hiçbir şey değişmez)" "$g|$(Q -f $G/78-r-durum-salt-okur.sql | tail -1)" "1|99|GENEL|KURULU"
sed 's/$/\r/' $G/71-s-geri-al.sql > $T; g=$(Q -f $T 2>&1 | grep -c "Paket R (reçete) kurulu"); k "G1b Paket R kuruluyken Paket S geri alınamaz (CRLF; açık hatayla durur): S tetikleyicileri ve R yerinde" "$g|$(Q -c "select count(*) from pg_trigger g where not g.tgisinternal and g.tgname = 'tanim_kimlik_koru'")|$(Q -f $G/78-r-durum-salt-okur.sql | tail -1)" "1|3|99|GENEL|KURULU"
i3=$(iz); rc3=$(Q -c "select md5(recete::text) from public.urunler where id = 'r-m'"); sed 's/$/\r/' $G/78-r-geri-al.sql > $T; g=$(Q -f $T 2>&1 | tail -1)
k "G2 geri alma (CRLF): KURULU DEĞİL; fiş yolunun iki fonksiyonu Paket Y'li hâliyle BİREBİR; reçete, varyant, hareket aynı" "$g|$([ "$(src)" = "$s0" ] && echo aynı)|$([ "$(iz)" = "$i3" ] && echo aynı)|$([ "$(Q -c "select md5(recete::text) from public.urunler where id = 'r-m'")" = "$rc3" ] && echo aynı)" "99|GENEL|KURULU DEĞİL|aynı|aynı|aynı"
r=$(fis "{@\"urunId\":\"r-astar\",\"renk\":\"Siyah\",\"miktar\":-1,\"receteSatirId\":\"s2\",$B}"); k "G3 geri alınınca reçete denetimi yok: çelişkili satıra bağlı, reçeteden FARKLI renkli yük adla düşer (Paket Y davranışı)" "${r:-tamam}" "tamam"
k "G3b geri alınınca rct_surum da yok (istemci \"paket kurulu değil\" görür)" "$(Q -c "select count(*) from pg_proc where proname = 'rct_surum'")" "0"
g=$(Q -f $G/73-y-geri-al.sql 2>&1 | tail -1); k "G4 ardından Paket Y de geri alınabildi" "$g" "99|GENEL|KURULU DEĞİL"
g=$(Q -f $G/71-s-geri-al.sql 2>&1 | tail -1 | grep -c "KURULU DEĞİL"); k "G4b R ve Y kalkınca Paket S de geri alınabildi (tetikleyiciler kalktı)" "$g|$(Q -c "select count(*) from pg_trigger g where not g.tgisinternal and g.tgname = 'tanim_kimlik_koru'")" "1|0"
r=$(Q -f $G/78-r-uygula.sql 2>&1 | grep -c "önkoşulu eksik"); k "G4c Paket S (ve Y) yokken Paket R KURULMAZ (önkoşul hatası, hiçbir şey değişmedi)" "$r|$(Q -c "select count(*) from pg_proc where proname like 'rct_%'")" "1|0"
d=$(Q -f $G/78-r-durdur.sql 2>&1 | grep -c "kurulu değil"); k "S10 paket yokken 78-r-durdur.sql: açık hatayla durur, hiçbir şey değişmez" "$d|$(Q -c "select count(*) from pg_proc where proname = 'rct_surum'")" "1|0"
k "S11 geçiş sorgusu paket yokken de hatasız çalışır (salt okur)" "$(Q -f $G/78-r-gecis-salt-okur.sql | head -1 | cut -d'|' -f3)" "Paket R yok"
Q -f $G/71-s-uygula.sql > /dev/null 2>&1
Q -f $G/73-y-uygula.sql > /dev/null 2>&1; r=$(Q -f $G/78-r-uygula.sql 2>&1 | tail -1); k "G5 yeniden kurulum (Y sonra R): KURULU" "$r" "99|GENEL|KURULU"
echo "SONUÇ: $gecen geçti · $kalan kaldı"
