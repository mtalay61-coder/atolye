#!/usr/bin/env bash
# PAKET Y SUNUCU SINAMASI (28 Kasım): stok yazma yollarında (fiş kesici, köprü stk_yaz, varyant açma) kimlik doğrulaması. Yalnız yerel PostgreSQL.
# Düzenek: "Kahve" adında iki etkin renk kaydı (r-kahve-a, r-kahve-b); "40" hem Beden (b-40) hem Boyut (olcu-y-40) grubunda.
set -uo pipefail
cd "$(dirname "$0")/../.."; G=stok-v2/guvenlik; DB=y_sina; SABLON=${1:-b12_vos}; gecen=0; kalan=0
psql -X -q -d postgres -c "drop database if exists $DB" -c "create database $DB template $SABLON" 2>/dev/null
Q() { psql -X -q -At -v ON_ERROR_STOP=1 -d $DB "$@"; }
k() { if [ "$2" = "$3" ]; then gecen=$((gecen + 1)); echo "  ✓ $1"; else kalan=$((kalan + 1)); echo "  ✗ KALDI $1 — görülen [$2] · beklenen [$3]"; fi; }
JW="select set_config('request.jwt.claims', '{\"role\":\"authenticated\",\"email\":\"ali@atolye.local\"}', true), set_config('request.headers', '{\"x-atolye-surum\":\"${SURUM:-1.744.48}\"}', true)"
ali() { Q -c "begin" -c "$JW" -c "set local role authenticated" -c "$1" -c "commit" 2>&1 | grep '^ERROR' | sed 's/^ERROR: *//' | grep -o 'KR0[0-9]*\|P0002\|[^:]*$' | head -1; }
N=0
fis() { local n=$(date +%s%N)$RANDOM; ali "select public.fis_kes('{\"istek\":\"y-ist-$n\",\"fis\":{\"tur\":\"Giriş\",\"onek\":\"MNL\",\"kaynak\":\"Manuel\",\"aile\":\"stok\",\"defter\":\"Genel\",\"kalemler\":[]},\"stok\":{\"satirlar\":[$(echo "$1" | sed "s/@/\"id\":\"y-h-$n\",/")]}}'::jsonb)"; }
ac() { ali "select public.stk_varyant_ac('$1'::jsonb)"; }
yaz() { ali "select public.stk_yaz('{\"varyantAc\":[$1]}'::jsonb)"; }
mik() { Q -c "select coalesce(sum(h.miktar) filter (where not h.iptal), 0)::float from public.stk_hareket h where h.varyant_id = '$1'"; }
vs() { Q -c "select count(*) from public.stk_varyant where urun_id = '$1'"; }
iz() { Q -c "select md5(coalesce(string_agg(id || coalesce(renk_id,'') || coalesce(olcu_id,'') || aktif::text, ',' order by id), '')) || ':' || (select count(*) from public.stk_hareket) || ':' || (select count(*) from public.stk_fis) from public.stk_varyant"; }
src() { Q -c "select md5(string_agg(prosrc, '' order by proname)) from pg_proc where pronamespace = 'public'::regnamespace and proname in ('stk_fis_kaydet', 'stk_yaz', 'stk_varyant_ac')"; }
Q <<'SQL'
set session_replication_role = replica;
insert into public.stk_olcu (id, ad, tur, aktif) values ('olcu-y-40', '40', 'Boyut', true), ('olcu-y-41', '41', 'Boyut', true), ('olcu-y-pasif', '99', 'Boyut', false);
insert into public.stk_renk (id, ad, tur, aktif, kod) values ('r-kahve-a', 'Kahve', 'renk', true, 'K1'), ('r-kahve-b', 'Kahve', 'renk', true, 'K2'), ('r-pasif', 'Eski Renk', 'renk', false, null);
insert into public.urunler (id, ad, kategori, olcu_tipi, birim) values ('y-sunger', 'SÜNGER', 'Hammadde', 'Boyut', 'adet'), ('y-deri', 'DERİ', 'Hammadde', 'Beden', 'desi'), ('y-diger', 'DİĞER', 'Hammadde', 'Beden', 'desi'), ('y-yeni', 'YENİ', 'Hammadde', 'Boyut', 'adet');
insert into public.stk_varyant (id, urun_id, renk_id, olcu_id, aktif) values ('yv-sunger-40', 'y-sunger', null, 'olcu-y-40', true), ('yv-deri-kahve', 'y-deri', 'r-kahve-b', null, true), ('yv-diger', 'y-diger', 'r-siyah', null, true),
  ('yv-pasif', 'y-diger', 'r-vizon', null, false), ('yv-pasif-renk', 'y-diger', 'r-pasif', null, true);
SQL
s0=$(src); T=$(mktemp); sed 's/$/\r/' $G/73-y-uygula.sql > $T
r1=$(Q -f $T 2>&1 | tail -1); r2=$(Q -f $G/73-y-uygula.sql 2>&1 | tail -1)
echo "y-sunucu-sina · şablon $SABLON · Paket Y: CRLF → $r1 · LF yeniden → $r2"
k "kurulum CRLF ve LF yapıştırmayla, iki kez: KURULU" "$r1|$r2" "99|GENEL|KURULU|99|GENEL|KURULU"
i0=$(iz)
echo "— mevcut varyant seçimi (varyant kimliği esas)"
r=$(fis '{@"urunId":"y-sunger","varyantId":"yv-sunger-40","olcuId":"olcu-y-40","olcu":"40","miktar":12}'); k "Y1 varyant + ölçü kimliği (Boyut 40): kabul, miktar O varyanta" "${r:-tamam}|$(mik yv-sunger-40)|$(vs y-sunger)" "tamam|12|1"
r=$(fis '{@"urunId":"y-deri","varyantId":"yv-deri-kahve","renkId":"r-kahve-b","renk":"Kahve","miktar":5}'); k "Y2 aynı adlı iki renkten İKİNCİSİ (r-kahve-b) seçildi: kabul, miktar o varyanta, yeni varyant yok" "${r:-tamam}|$(mik yv-deri-kahve)|$(vs y-deri)" "tamam|5|1"
i1=$(iz)
r=$(fis '{@"urunId":"y-deri","varyantId":"yv-deri-kahve","renkId":"r-kahve-a","renk":"Kahve","miktar":5}'); k "Y3 varyant r-kahve-b'de, yük r-kahve-a diyor (ad aynı!): KR076" "$r" "KR076"
r=$(fis '{@"urunId":"y-deri","varyantId":"yv-diger","renkId":"r-siyah","renk":"Siyah","miktar":5}'); k "Y4 başka ürünün varyantı: KR075" "$r" "KR075"
r=$(fis '{@"urunId":"y-deri","varyantId":"yok-boyle-varyant","renkId":"r-kahve-b","renk":"Kahve","miktar":5}'); k "Y5 kayıtlı olmayan varyant kimliği: KR075" "$r" "KR075"
r=$(fis '{@"urunId":"y-deri","varyantId":"yv-deri-kahve","renk":"Kahve","miktar":5}'); k "Y6 varyant kimliği var, renk kimliği yok ama ad var: KR076 (ad tek başına bağ sayılmaz)" "$r" "KR076"
r=$(fis '{@"urunId":"y-sunger","varyantId":"yv-sunger-40","olcuId":"olcu-y-41","olcu":"41","miktar":5}'); k "Y7 varyantın ölçüsü 40, yük 41 kimliği: KR076" "$r" "KR076"
r=$(fis '{@"urunId":"y-sunger","varyantId":"yv-sunger-40","olcuId":"olcu-y-40","olcu":"41","miktar":5}'); k "Y8 ölçü kimliği 40, adı 41: KR071" "$r" "KR071"
r=$(fis '{@"urunId":"y-deri","renkId":"yok-renk","renk":"Kahve","miktar":5}'); k "Y9 kayıtlı olmayan renk kimliği (eskiden sessizce ada düşerdi): KR070" "$r" "KR070"
r=$(fis '{@"urunId":"y-deri","renkId":"r-kahve-b","renk":"Siyah","miktar":5}'); k "Y10 renk kimliği Kahve, adı Siyah: KR071" "$r" "KR071"
r=$(fis '{@"urunId":"y-deri","renkId":"r-kahve-b","renk":"Kahve","olcuId":"olcu-y-40","olcu":"40","miktar":5}'); k "Y11 Beden ürününe Boyut grubundan ölçü kimliği: KR062" "$r" "KR062"
r=$(fis '{@"urunId":"y-diger","varyantId":"yv-pasif","renkId":"r-vizon","renk":"Vizon Yılan","miktar":5}'); k "Y12 PASİF varyanta giriş: KR074" "$r" "KR074"
r=$(fis '{@"urunId":"y-diger","varyantId":"yv-pasif-renk","renkId":"r-pasif","renk":"Eski Renk","miktar":5}'); k "Y13 PASİF renk kaydındaki varyanta giriş: KR074" "$r" "KR074"
r=$(fis '{@"urunId":"y-yeni","olcuId":"olcu-y-pasif","olcu":"99","miktar":5}'); k "Y14 pasif ölçü kaydıyla YENİ varyant: KR074, varyant açılmadı" "$r|$(vs y-yeni)" "KR074|0"
k "Y3–Y14 reddedilen 12 yükten sonra varyant, hareket ve fiş sayısı AYNI (kısmi yazma yok)" "$(iz)" "$i1"
r=$(fis '{@"urunId":"y-diger","varyantId":"yv-pasif","renkId":"r-vizon","renk":"Vizon Yılan","miktar":-3}'); k "Y15 pasif varyanttan ÇIKIŞ serbest (elde kalan stok düşülebilsin)" "${r:-tamam}|$(mik yv-pasif)" "tamam|-3"
echo "— ilk varyant (ürün + renk kimliği + ölçü kimliği)"
r=$(fis '{@"urunId":"y-yeni","olcuId":"olcu-y-41","olcu":"41","miktar":4}'); k "Y16 ilk varyant ölçü kimliğiyle açıldı: Boyut 41 kaydına bağlı tek varyant, miktar 4" "${r:-tamam}|$(Q -c "select count(*) || ':' || max(olcu_id) from public.stk_varyant where urun_id = 'y-yeni'")" "tamam|1:olcu-y-41"
( fis '{@"urunId":"y-yeni","olcuId":"olcu-y-40","olcu":"40","miktar":1}' > /dev/null ) & ( fis '{@"urunId":"y-yeni","olcuId":"olcu-y-40","olcu":"40","miktar":2}' > /dev/null ) & wait
k "Y17 EŞZAMANLI iki ilk giriş (aynı ürün, aynı ölçü kimliği): TEK varyant, iki hareket de ona yazıldı (toplam 3)" "$(Q -c "select count(*) || ':' || (select coalesce(sum(h.miktar), 0)::float from public.stk_hareket h join public.stk_varyant v on v.id = h.varyant_id where v.urun_id = 'y-yeni' and v.olcu_id = 'olcu-y-40') from public.stk_varyant where urun_id = 'y-yeni' and olcu_id = 'olcu-y-40'")" "1:3"
r=$(fis '{@"urunId":"y-deri","renkId":"r-kahve-a","renk":"Kahve","miktar":5}'); k "Y18 üründe Kahve varyantı r-kahve-b'de; r-kahve-a kimliğiyle ikinci (aynı adlı) varyant: Paket V reddeder (KR060)" "$r|$(vs y-deri)" "KR060|1"
echo "— bütün yazma yolları aynı doğrulamadan geçer"
r=$(ac '{"urunId":"y-deri","varyantId":"yv-deri-kahve","renkId":"r-kahve-a","renk":"Kahve"}'); k "Y19 varyant açma (stk_varyant_ac) çelişen yük: KR076" "$r" "KR076"
r=$(yaz '{"urunId":"y-deri","varyantId":"yv-deri-kahve","renkId":"r-kahve-a","renk":"Kahve"}'); k "Y20 köprü (stk_yaz) çelişen yük: KR076" "$r" "KR076"
r=$(yaz '{"urunId":"y-deri","renkId":"yok-renk","renk":"Kahve"}'); k "Y21 köprü (stk_yaz) kayıtlı olmayan renk kimliği: KR070" "$r" "KR070"
r=$(ac '{"urunId":"y-diger","varyantId":"yv-pasif","renkId":"r-vizon","renk":"Vizon Yılan"}'); k "Y22 varyant açma pasif varyantı kimliğiyle yeniden etkinleştirebilir (miktarsız istek)" "${r:-tamam}|$(Q -c "select aktif from public.stk_varyant where id = 'yv-pasif'")" "tamam|t"
echo "— kimlik taşımayan (eski istemci) yazmalar bugünkü kuraldan geçer"
r=$(fis '{@"urunId":"y-sunger","renkId":null,"renk":null,"olcuId":null,"olcu":"40","miktar":1}'); k "Y23 adla gelen satır (1.744.48 biçimi): kabul, mevcut Boyut varyantına" "${r:-tamam}|$(mik yv-sunger-40)|$(vs y-sunger)" "tamam|13|1"
r=$(fis '{@"urunId":"y-deri","renkId":null,"renk":"Kahve","olcuId":null,"olcu":null,"miktar":1}'); k "Y24 adla gelen Kahve: sunucu ilk kaydı seçer, ikiz isteği Paket V ile reddedilir (KR060) — bugünkü davranış, değişmedi" "$r" "KR060"
SURUM=9.9.9; JW="select set_config('request.jwt.claims', '{\"role\":\"authenticated\",\"email\":\"ali@atolye.local\"}', true), set_config('request.headers', '{\"x-atolye-surum\":\"9.9.9\"}', true)"
r=$(fis '{@"urunId":"y-deri","varyantId":"yv-deri-kahve","renkId":"r-kahve-a","renk":"Kahve","miktar":5}'); k "Y25 sürüm başlığı ölçüt değil: aynı çelişen yük başka sürüm başlığıyla da KR076" "$r" "KR076"
echo "— yer tutucu adlı kayıt kimlik değildir (canlıdaki \"Standart\" renk kaydı)"
Q -c "set session_replication_role = replica; insert into public.stk_renk (id, ad, tur, aktif) values ('r-standart', 'Standart', 'renk', true); insert into public.stk_olcu (id, ad, tur, aktif) values ('o-standart', 'Standart', 'Boyut', true); insert into public.urunler (id, ad, kategori, olcu_tipi, birim) values ('y-renksiz', 'RENKSİZ', 'Hammadde', 'Boyut', 'adet'); insert into public.stk_varyant (id, urun_id, renk_id, olcu_id) values ('yv-renksiz-40', 'y-renksiz', null, 'olcu-y-40'), ('yv-renksiz', 'y-renksiz', null, null)" > /dev/null
i3=$(iz)
r=$(fis '{@"urunId":"y-renksiz","renkId":"r-standart","renk":"Standart","olcuId":"olcu-y-40","olcu":"40","miktar":-2}'); k "Y29 ad \"Standart\" + \"Standart\" renk kaydının kimliği: kimlik YOK SAYILDI, renksiz MEVCUT varyanttan düştü, yeni varyant yok" "${r:-tamam}|$(mik yv-renksiz-40)|$(vs y-renksiz)" "tamam|-2|2"
r=$(fis '{@"urunId":"y-renksiz","renkId":"r-standart","renk":null,"olcuId":"olcu-y-40","olcu":"40","miktar":-1}'); k "Y30 aynı kimlik, ad BOŞ: yine yok sayıldı, aynı varyant" "${r:-tamam}|$(mik yv-renksiz-40)|$(vs y-renksiz)" "tamam|-3|2"
r=$(fis '{@"urunId":"y-renksiz","varyantId":"yv-renksiz-40","renkId":"r-standart","renk":"Standart","olcuId":"olcu-y-40","olcu":"40","miktar":-1}'); k "Y31 varyant kimliği + yer tutucu renk kimliği: çelişki sayılmadı (KR076 yok), aynı varyant" "${r:-tamam}|$(mik yv-renksiz-40)" "tamam|-4"
r=$(fis '{@"urunId":"y-renksiz","renkId":"r-standart","renk":"Standart","olcuId":"o-standart","olcu":"Standart","miktar":-1}'); k "Y32 renk ve ölçü ikisi de yer tutucu kaydın kimliği: renksiz + ölçüsüz mevcut varyant" "${r:-tamam}|$(mik yv-renksiz)|$(vs y-renksiz)" "tamam|-1|2"
r=$(fis '{@"urunId":"y-renksiz","renkId":"r-standart","renk":"Kahve","olcuId":"olcu-y-40","olcu":"40","miktar":1}'); k "Y33 yer tutucu kaydın kimliği + BAŞKA bir ad (Kahve): ad–kimlik çelişkisi, KR071" "$r|$(vs y-renksiz)" "KR071|2"
r=$(fis '{@"urunId":"y-deri","varyantId":"yv-deri-kahve","renkId":"r-kahve-b","renk":null,"miktar":1}'); k "Y34 GEÇERLİ kimlik + boş ad (yer tutucu durumuyla karıştırılmadı): kimlik aynen kullanıldı, Kahve varyantına yazıldı" "${r:-tamam}|$(mik yv-deri-kahve)" "tamam|6"
r=$(fis '{@"urunId":"y-yeni","renkId":"r-kahve-a","renk":"","olcuId":"olcu-y-41","olcu":"41","miktar":1}'); k "Y35 GEÇERLİ renk kimliği + boş ad ile YENİ varyant: gerçek renk kaydına bağlı açıldı (yok sayılmadı)" "${r:-tamam}|$(Q -c "select count(*) from public.stk_varyant where urun_id = 'y-yeni' and renk_id = 'r-kahve-a' and olcu_id = 'olcu-y-41'")" "tamam|1"
k "Y36 hiçbir durumda yer tutucu adlı kayda bağlı varyant açılmadı" "$(Q -c "select count(*) from public.stk_varyant v left join public.stk_renk r on r.id = v.renk_id left join public.stk_olcu o on o.id = v.olcu_id where public.stk_yer_tutucu_mu(r.ad) and v.renk_id is not null or public.stk_yer_tutucu_mu(o.ad) and v.olcu_id is not null")" "0"
echo "— geri alma"
i2=$(iz); sed 's/$/\r/' $G/73-y-geri-al.sql > $T; g=$(Q -f $T 2>&1 | tail -1)
k "Y26 geri alma (CRLF): KURULU DEĞİL; üç fonksiyonun gövdesi kurulum öncesiyle BİREBİR; varyant / hareket / fiş aynı (kimlik bağları yerinde)" "$g|$([ "$(src)" = "$s0" ] && echo aynı)|$([ "$(iz)" = "$i2" ] && echo aynı)" "99|GENEL|KURULU DEĞİL|aynı|aynı"
r=$(fis '{@"urunId":"y-deri","renkId":"yok-renk","renk":"Kahve","miktar":5}'); k "Y27 geri alınınca eski davranış: bilinmeyen kimlik yine sessizce ada düşer (burada V'ye takılır, KR060)" "$r" "KR060"
r=$(Q -f $G/73-y-uygula.sql 2>&1 | tail -1); k "Y28 yeniden kurulum: KURULU" "$r" "99|GENEL|KURULU"
echo "SONUÇ: $gecen geçti · $kalan kaldı"
