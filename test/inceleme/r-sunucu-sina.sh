#!/usr/bin/env bash
# PAKET R SUNUCU SINAMASI (29 Kasım): reçete satırı doğrulaması + reçeteye bağlı tüketim. Yalnız yerel PostgreSQL (şablon + Paket Y + Paket R).
set -uo pipefail
cd "$(dirname "$0")/../.."; G=stok-v2/guvenlik; DB=r_sina; SABLON=${1:-b12_vos}; gecen=0; kalan=0
psql -X -q -d postgres -c "drop database if exists $DB" -c "create database $DB template $SABLON" 2>/dev/null
Q() { psql -X -q -At -v ON_ERROR_STOP=1 -d $DB "$@"; }
k() { if [ "$2" = "$3" ]; then gecen=$((gecen + 1)); echo "  ✓ $1"; else kalan=$((kalan + 1)); echo "  ✗ KALDI $1 — görülen [$2] · beklenen [$3]"; fi; }
JW="select set_config('request.jwt.claims', '{\"role\":\"authenticated\",\"email\":\"ali@atolye.local\"}', true), set_config('request.headers', '{\"x-atolye-surum\":\"1.744.48\"}', true)"
ali() { Q -c "begin" -c "$JW" -c "set local role authenticated" -c "$1" -c "commit" 2>&1 | grep '^ERROR' | sed 's/^ERROR: *//' | grep -o 'KR0[0-9]*\|P0002\|[^:]*$' | head -1; }
fis() { local n=$(date +%s%N)$RANDOM i=0 s=""; for x in "$@"; do i=$((i + 1)); s="$s${s:+,}$(echo "$x" | sed "s/@/\"id\":\"r-h-$n-$i\",/")"; done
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
rc0=$(Q -c "select md5(recete::text) from public.urunler where id = 'r-m'")
B='"receteUrunId":"r-m"'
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
r=$(fis "{@\"urunId\":\"r-astar\",\"renkId\":\"r-kahve\",\"renk\":\"Kahve\",\"miktar\":-1,\"receteSatirId\":\"s1\",\"ambalajRengi\":true,$B}"); k "R11 ambalaj rengi (sipariş satırın rengini değiştirir, satır bunu bildirir): farklı renk kimliği kabul, o varyanttan düştü" "${r:-tamam}|$(mik rv-kahve)" "tamam|-1"
echo "— eski istemci (receteSatirId yok, yalnız ad): bugünkü davranış aynen"
r=$(fis '{@"urunId":"r-astar","renkId":null,"renk":"Siyah","olcuId":null,"olcu":null,"miktar":-3}'); k "R12 adla tüketim: kabul, mevcut varyanttan" "${r:-tamam}|$(mik rv-siyah)" "tamam|-5"
r=$(fis '{@"urunId":"r-astar","renkId":null,"renk":"Kahve","olcuId":null,"olcu":null,"miktar":-1}'); k "R13 reçetesi çelişkili satırın rengi adla (Kahve): bugünkü gibi ada göre Kahve varyantından düştü (paket eski yolu değiştirmedi)" "${r:-tamam}|$(mik rv-kahve)" "tamam|-2"
i2=$(iz); r=$(fis '{@"urunId":"r-astar","renkId":null,"renk":"Mavi","olcuId":null,"olcu":null,"miktar":-1}'); k "R14 pasif renk kaydındaki varyant, adla: bugünkü ret AYNEN (KR060); hiçbir şey yazılmadı" "$r|$([ "$(iz)" = "$i2" ] && echo aynı)" "KR060|aynı"
r=$(fis '{@"urunId":"r-sunger","renkId":null,"renk":null,"olcuId":null,"olcu":"40","miktar":-1}'); k "R15 renksiz hammadde adla: kabul" "${r:-tamam}|$(mik rv-sunger-40)" "tamam|-2"
k "tüketimler reçeteyi DEĞİŞTİRMEDİ (yer tutucu satırlardaki kimlik dahil)" "$(Q -c "select md5(recete::text) from public.urunler where id = 'r-m'")|$(rec s4 renkId)" "$rc0|r-standart"
echo "— reçete kaydı (yalnız değişen / yeni satır doğrulanır)"
ekle() { ali "update public.urunler set recete = recete || '[$1]'::jsonb where id = 'r-m'"; }
degis() { ali "update public.urunler set recete = (select jsonb_agg(case when x ->> 'id' = '$1' then x || '$2'::jsonb else x end order by o) from jsonb_array_elements(recete) with ordinality t(x, o)) where id = 'r-m'"; }
r=$(ekle '{"id":"n1","hammaddeUrunId":"r-astar","hammaddeAd":"ASTAR","renk":"Kahve","renkId":"r-kahve","beden":"Standart","miktar":1}'); k "K1 yeni sağlıklı satır eklendi; reçetedeki ESKİ çelişkili / pasif / eksik satırlar kaydı engellemedi" "${r:-tamam}|$(rec n1 renkId)" "tamam|r-kahve"
r=$(ekle '{"id":"n2","hammaddeUrunId":"r-astar","hammaddeAd":"ASTAR","renk":"Kahve","renkId":"r-siyah","beden":"Standart","miktar":1}'); k "K2 yeni satır, ad Kahve + kimlik Siyah: KR081, satır yazılmadı" "$r|$(rec n2 id)" "KR081|"
r=$(ekle '{"id":"n3","hammaddeUrunId":"r-astar","hammaddeAd":"ASTAR","renk":"Kahve","renkId":"yok-renk","beden":"Standart","miktar":1}'); k "K3 yeni satır, kayıtlı olmayan renk kimliği: KR084" "$r|$(rec n3 id)" "KR084|"
r=$(ekle '{"id":"n4","hammaddeUrunId":"yok-urun","hammaddeAd":"YOK","renk":"Kahve","beden":"Standart","miktar":1}'); k "K4 yeni satır, hammadde kayıtlı değil: KR080" "$r|$(rec n4 id)" "KR080|"
r=$(ekle '{"id":"n5","hammaddeUrunId":"r-sunger","hammaddeAd":"SÜNGER","renk":"Standart","renkId":"r-standart","beden":"40","olcuId":"b-40","miktar":1}'); k "K5 Boyut hammaddesine Beden grubundan ölçü kimliği: KR062" "$r|$(rec n5 id)" "KR062|"
r=$(ekle '{"id":"n6","hammaddeUrunId":"r-sunger","hammaddeAd":"SÜNGER","renk":"Standart","renkId":"r-standart","beden":"40","olcuId":"ro-40","miktar":1}'); k "K6 yer tutucu renk (kimliği dolu) + geçerli ölçü kimliği: kabul; yer tutucu kimliği DEĞİŞTİRİLMEDEN yazıldı" "${r:-tamam}|$(rec n6 renkId)|$(rec n6 olcuId)" "tamam|r-standart|ro-40"
r=$(ekle '{"id":"n7","hammaddeUrunId":"r-astar","hammaddeAd":"ASTAR","renk":"Mavi","renkId":"rk-pasif","beden":"Standart","miktar":1}'); k "K7 pasif renk kaydına bağlı yeni satır: reçete KAYDI engellenmez (engel tüketimde — R4)" "${r:-tamam}|$(rec n7 renkId)" "tamam|rk-pasif"
r=$(ekle '{"id":"n8","hammaddeUrunId":"r-astar","hammaddeAd":"ASTAR","renk":"Siyah","beden":"Standart","miktar":1}'); k "K8 ESKİ İSTEMCİ: kimliksiz yeni satır kabul; sunucu kimlik UYDURMADI (doldurma ayrı adım)" "${r:-tamam}|$(rec n8 renkId)" "tamam|-"
r=$(degis s1 '{"renk":"Kahve"}'); k "K9 ESKİ İSTEMCİ adı değiştirdi, kimliği olduğu gibi taşıdı (bayat kimlik): REDDEDİLMEDİ; kimlik hammaddenin o adla tek varyantından yeniden bulundu" "${r:-tamam}|$(rec s1 renk)|$(rec s1 renkId)" "tamam|Kahve|r-kahve"
r=$(degis s1 '{"renk":"Mor"}'); k "K10 ESKİ İSTEMCİ adı hammaddede olmayan bir renge çevirdi, kimlik bayat: reddedilmedi; bayat kimlik o satırdan kaldırıldı (yanlış kimlik saklanmadı)" "${r:-tamam}|$(rec s1 renk)|$(rec s1 renkId)" "tamam|Mor|-"
r=$(degis s6 '{"renk":"Siyah","renkId":"r-kahve"}'); k "K11 bayat kimlik, ikinci örnek (ad Kahve → Siyah, kimlik eski satırdaki gibi Kahve kaldı): reddedilmedi, kimlik Siyah'a çevrildi" "${r:-tamam}|$(rec s6 renkId)" "tamam|r-siyah"
r=$(degis s6 '{"renk":"Kahve","renkId":"r-gri"}'); k "K12 ad DA kimlik DE değişti ve çelişiyor (ad Kahve, yeni kimlik Gri — bayat değil, açık çelişki): KR081, satır değişmedi" "$r|$(rec s6 renk)/$(rec s6 renkId)" "KR081|Siyah/r-siyah"
r=$(degis s4 '{"miktar":9}'); k "K13 yer tutucu satırda yalnız miktar değişti: kabul; kimlik alanına dokunulmadı" "${r:-tamam}|$(rec s4 miktar)|$(rec s4 renkId)" "tamam|9|r-standart"
r=$(Q -c "update public.urunler set recete = recete || '[{\"id\":\"n9\",\"hammaddeUrunId\":\"r-astar\",\"renk\":\"Kahve\",\"renkId\":\"r-siyah\",\"beden\":\"Standart\"}]'::jsonb where id = 'r-m'" 2>&1 | grep -c ERROR); k "K14 yönetim bağlantısı (jetonsuz, SQL Editor): doğrulama yok — elle düzeltme yolu açık" "$r|$(rec n9 renkId)" "0|r-siyah"
k "reçete kayıtları hiçbir varyant, renk ya da ölçü kaydı AÇMADI" "$(Q -c "select (select count(*) from public.stk_renk) || ':' || (select count(*) from public.stk_olcu)")" "$(echo "$i1" | cut -d: -f4-5)"
echo "— geri alma"
g=$(Q -f $G/73-y-geri-al.sql 2>&1 | grep -c "Paket R (reçete) kurulu"); k "G1 Paket R kuruluyken Paket Y geri alınamaz (açık hatayla durur, hiçbir şey değişmez)" "$g|$(Q -f $G/78-r-durum-salt-okur.sql | tail -1)" "1|99|GENEL|KURULU"
i3=$(iz); rc3=$(Q -c "select md5(recete::text) from public.urunler where id = 'r-m'"); sed 's/$/\r/' $G/78-r-geri-al.sql > $T; g=$(Q -f $T 2>&1 | tail -1)
k "G2 geri alma (CRLF): KURULU DEĞİL; fiş yolunun iki fonksiyonu Paket Y'li hâliyle BİREBİR; reçete, varyant, hareket aynı" "$g|$([ "$(src)" = "$s0" ] && echo aynı)|$([ "$(iz)" = "$i3" ] && echo aynı)|$([ "$(Q -c "select md5(recete::text) from public.urunler where id = 'r-m'")" = "$rc3" ] && echo aynı)" "99|GENEL|KURULU DEĞİL|aynı|aynı|aynı"
r=$(fis "{@\"urunId\":\"r-astar\",\"renk\":\"Kahve\",\"miktar\":-1,\"receteSatirId\":\"s2\",$B}"); k "G3 geri alınınca reçete denetimi yok: aynı satır adla düşer (Paket Y davranışı)" "${r:-tamam}" "tamam"
g=$(Q -f $G/73-y-geri-al.sql 2>&1 | tail -1); k "G4 ardından Paket Y de geri alınabildi" "$g" "99|GENEL|KURULU DEĞİL"
Q -f $G/73-y-uygula.sql > /dev/null 2>&1; r=$(Q -f $G/78-r-uygula.sql 2>&1 | tail -1); k "G5 yeniden kurulum (Y sonra R): KURULU" "$r" "99|GENEL|KURULU"
echo "SONUÇ: $gecen geçti · $kalan kaldı"
