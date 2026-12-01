#!/usr/bin/env bash
# PAKET Y (yer tutucu kuralı) + PAKET R — GERÇEK GİRİŞ + GERÇEK API (yerel Supabase) SINAMASI (29 Kasım).
# Reçete kaydı REST PATCH ile (uygulamanın yolu), tüketim fis_kes RPC'si ile. Kurulum: paketli sıfırlama + B1, K, V, Ö, S, Y, R.
set -uo pipefail
cd "$(dirname "$0")/../.."; G=stok-v2/guvenlik
PS=$(grep -o "^PAKET_SURUMU = [0-9]*" stok-v2/guvenlik/78-r-uret.py | grep -o "[0-9]*$")   # beklenen rct_surum(): üreticideki sabit (sürüm 12, 1 Aralık)
U=$KOPRU_SUPABASE; A=$KOPRU_SUPABASE_ANAHTAR; P="postgresql://postgres:postgres@127.0.0.1:54322/postgres"; gecen=0; kalan=0
Q() { psql -X -q -At -v ON_ERROR_STOP=1 "$P" "$@"; }
k() { if [ "$2" = "$3" ]; then gecen=$((gecen + 1)); echo "  ✓ $1"; else kalan=$((kalan + 1)); echo "  ✗ KALDI $1 — görülen [$2] · beklenen [$3]"; fi; }
bash test/sb/sb-sifirla.sh paketli > /dev/null 2>&1
for d in 78-r-geri-al.sql 73-y-geri-al.sql 71-s-geri-al.sql 59-v-geri-al.sql 62-o-geri-al.sql; do Q -f $G/$d > /dev/null 2>&1 || true; done
for d in 26-b1-uygula.sql 52-k-uygula.sql 59-v-uygula.sql 62-o-uygula.sql 71-s-uygula.sql 73-y-uygula.sql 78-r-uygula.sql; do Q -f $G/$d > /dev/null 2>&1 || { echo "KURULUM HATASI: $d"; exit 2; }; done
# TESLİM DENETİMİ (sürüm 8) BU BETİKTE ETKİSİZ (yalnız yerel sınama veritabanında): HTTP sınamaları satır kurallarını serbest miktarlarla
# sınar; teslimin beden dağılımı kuralı `r-teslim-beden-sina.sh` ve ekran zincirlerinde. Sınama sonunda paketler zaten geri alınır.
Q -c "create or replace function public.rct_teslim_denetle(p jsonb) returns void language plpgsql as \$f\$ begin return; end \$f\$" > /dev/null
Q -c "notify pgrst, 'reload schema'" > /dev/null; sleep 2
Q <<'SQL'
set session_replication_role = replica;
insert into public.stk_olcu (id, ad, tur, aktif) values ('ro-40', '40', 'Boyut', true);
insert into public.stk_renk (id, ad, tur, aktif) values ('r-kahve', 'Kahve', 'renk', true), ('rk-pasif', 'Mavi', 'renk', false), ('r-mavi', 'Mavi', 'renk', true), ('r-standart', 'Standart', 'renk', true);
insert into public.urunler (id, ad, kategori, olcu_tipi, birim) values ('r-astar', 'ASTAR', 'Hammadde', 'Beden', 'desi'), ('r-sunger', 'SÜNGER', 'Hammadde', 'Boyut', 'adet'), ('r-m', 'MODEL', 'Mamul', 'Beden', 'çift');
insert into public.urunler (id, ad, kategori, olcu_tipi, birim) values ('r-m2', 'MODEL-2', 'Mamul', 'Beden', 'çift');
-- A23 bloğu için AYRI model (sürüm 11): önceki adımlardan bağımsız. Model renkleri Siyah, Taba ve AYNI ADLI iki Bordo kaydı.
insert into public.stk_renk (id, ad, tur, aktif) values ('r3-taba', 'Taba', 'renk', true), ('r3-bor1', 'Bordo', 'renk', true), ('r3-bor2', 'Bordo', 'renk', true);
insert into public.urunler (id, ad, kategori, olcu_tipi, birim) values ('r-m3', 'MODEL-3', 'Mamul', 'Beden', 'çift');
insert into public.stk_varyant (id, urun_id, renk_id, olcu_id, aktif) values ('rv-m3-s', 'r-m3', 'r-siyah', null, true), ('rv-m3-t', 'r-m3', 'r3-taba', null, true), ('rv-m3-b1', 'r-m3', 'r3-bor1', null, true), ('rv-m3-b2', 'r-m3', 'r3-bor2', null, true);
insert into public.uretim (id, siparis_no, urun_id, renk, beden_miktarlari, ek) values ('u-1', 'UE-1', 'r-m', 'Siyah', '[{"beden":"40","miktar":5}]', '{"renkId":"r-siyah","olcuIdleri":{"40":"b-40"}}'), ('u-2', 'UE-2', 'r-m2', 'Siyah', '[{"beden":"40","miktar":5}]', '{"renkId":"r-siyah","olcuIdleri":{"40":"b-40"}}');
insert into public.stk_varyant (id, urun_id, renk_id, olcu_id, aktif) values ('rv-m-s40', 'r-m', 'r-siyah', 'b-40', true), ('rv-m-s41', 'r-m', 'r-siyah', 'b-41', true), ('rv-m-t40', 'r-m', 'srenk-b0f70f1be079', 'b-40', true), ('rv-m2-s40', 'r-m2', 'r-siyah', 'b-40', true);
update public.urunler set recete = '[{"id":"b1","hammaddeUrunId":"r-astar","hammaddeAd":"ASTAR","mamulRenk":"Siyah","mamulBeden":"Tüm Bedenler","renk":"Kahve","renkId":"r-kahve","beden":"Standart","miktar":1}]'::jsonb where id = 'r-m2';
insert into public.stk_varyant (id, urun_id, renk_id, olcu_id, aktif) values ('rv-siyah', 'r-astar', 'r-siyah', null, true), ('rv-kahve', 'r-astar', 'r-kahve', null, true), ('rv-mavi-pasif', 'r-astar', 'rk-pasif', null, true), ('rv-sunger-40', 'r-sunger', null, 'ro-40', true);
update public.urunler set recete = '[
 {"id":"s1","hammaddeUrunId":"r-astar","hammaddeAd":"ASTAR","mamulRenk":"Siyah","mamulBeden":"Tüm Bedenler","renk":"Siyah","renkId":"r-siyah","beden":"Standart","miktar":2},
 {"id":"s2","hammaddeUrunId":"r-astar","hammaddeAd":"ASTAR","mamulRenk":"Siyah","mamulBeden":"Tüm Bedenler","renk":"Kahve","renkId":"r-siyah","beden":"Standart","miktar":2},
 {"id":"s3","hammaddeUrunId":"r-astar","hammaddeAd":"ASTAR","mamulRenk":"Siyah","mamulBeden":"Tüm Bedenler","renk":"Mavi","renkId":"rk-pasif","beden":"Standart","miktar":2},
 {"id":"s4","hammaddeUrunId":"r-sunger","hammaddeAd":"SÜNGER","mamulRenk":"Siyah","mamulBeden":"Tüm Bedenler","renk":"Standart","renkId":"r-standart","beden":"40","miktar":1}]'::jsonb where id = 'r-m';
SQL
J=$(curl -s -X POST "$U/auth/v1/token?grant_type=password" -H "apikey: $A" -H "Content-Type: application/json" -d '{"email":"ali@atolye.local","password":"yerel-sinama"}' | sed 's/.*"access_token":"\([^"]*\)".*/\1/')
ist() { curl -s -o /tmp/r-api.out -w "%{http_code}" -X "$1" "$U/rest/v1/$2" -H "apikey: $A" -H "Authorization: Bearer $J" -H "Content-Type: application/json" -H "x-atolye-surum: ${4:-1.744.48}" -H "Prefer: return=minimal" -d "$3"; }
kod() { grep -o '"code":"[^"]*"' /tmp/r-api.out | head -1 | cut -d'"' -f4; }
rec() { Q -c "select coalesce(x ->> '$2', '-') from public.urunler u, jsonb_array_elements(u.recete) x where u.id = 'r-m' and x ->> 'id' = '$1'"; }
ekle() { ist PATCH "urunler?id=eq.r-m" "{\"recete\":$(Q -c "select (recete || '[$1]'::jsonb)::text from public.urunler where id = 'r-m'")}"; }
degis() { ist PATCH "urunler?id=eq.r-m" "{\"recete\":$(Q -c "select (select jsonb_agg(case when x ->> 'id' = '$1' then x || '$2'::jsonb else x end order by o) from jsonb_array_elements(recete) with ordinality t(x, o))::text from public.urunler where id = 'r-m'")}"; }
fis() { local n=$(date +%s%N)$RANDOM; local s=$(echo "$1" | sed "s/@/\"id\":\"ra-h-$n\",/"); s=$(Q -c "select coalesce(jsonb_agg(case when q ? 'receteSatirId' and q ? 'receteUrunId' and not q ? 'receteMiktar' then q || coalesce((select jsonb_build_object('receteMiktar', (x ->> 'miktar')::numeric, 'receteProses', coalesce(x ->> 'proses', '')) from public.urunler u, jsonb_array_elements(u.recete) x where u.id = q ->> 'receteUrunId' and x ->> 'id' = q ->> 'receteSatirId' limit 1), '{\"receteMiktar\":1,\"receteProses\":\"\"}'::jsonb) else q end), '[]'::jsonb)::text from jsonb_array_elements('[$s]'::jsonb) q" | sed 's/^\[//; s/\]$//'); ist POST rpc/fis_kes "{\"p\":{\"istek\":\"ra-$n\",\"fis\":{\"tur\":\"Çıkış\",\"onek\":\"URT\",\"kaynak\":\"Üretim\",\"aile\":\"stok\",\"defter\":\"Genel\",\"kalemler\":[]},\"stok\":{\"satirlar\":[$s]}}}" "${2:-1.744.48}"; }
mik() { Q -c "select coalesce(sum(h.miktar) filter (where not h.iptal), 0)::float from public.stk_hareket h where h.varyant_id = '$1'"; }
iz() { Q -c "select (select count(*) from public.stk_varyant) || ':' || (select count(*) from public.stk_hareket) || ':' || (select count(*) from public.stk_fis)"; }
echo "r-api-sina · yerel Supabase (gerçek giriş, gerçek API) · $(Q -f $G/73-y-durum-salt-okur.sql | tail -1 | cut -d'|' -f2-) (Y) · $(Q -f $G/78-r-durum-salt-okur.sql | tail -1 | cut -d'|' -f2-) (R)"
B='"receteUrunId":"r-m","uretimId":"u-1"'
h=$(ekle '{"id":"n1","hammaddeUrunId":"r-astar","hammaddeAd":"ASTAR","mamulRenk":"Siyah","mamulBeden":"Tüm Bedenler","renk":"Kahve","renkId":"r-kahve","beden":"Standart","miktar":1}'); k "A1 reçeteye sağlıklı satır (REST PATCH): kabul; eski çelişkili / pasif satırlar kaydı engellemedi" "$h|$(rec n1 renkId)" "204|r-kahve"
h=$(ekle '{"id":"n2","hammaddeUrunId":"r-astar","hammaddeAd":"ASTAR","mamulRenk":"Siyah","mamulBeden":"Tüm Bedenler","renk":"Kahve","renkId":"r-siyah","beden":"Standart","miktar":1}'); k "A2 yeni satır, ad Kahve + kimlik Siyah: HTTP 400 KR081, reçete değişmedi" "$h|$(kod)|$(rec n2 id)" "400|KR081|"
h=$(degis s1 '{"renk":"Kahve"}'); k "A3 ESKİ İSTEMCİ adı değiştirdi, kimliği taşıdı (bayat): HTTP 204, kimlik yeniden bulundu" "$h|$(rec s1 renk)/$(rec s1 renkId)" "204|Kahve/r-kahve"
h=$(degis s1 '{"renk":"Siyah","renkId":"r-siyah"}' ); k "A4 YENİ istemci ad + doğru kimlik: HTTP 204" "$h|$(rec s1 renk)/$(rec s1 renkId)" "204|Siyah/r-siyah"
h=$(fis "{@\"urunId\":\"r-astar\",\"varyantId\":\"rv-siyah\",\"renkId\":\"r-siyah\",\"renk\":\"Siyah\",\"miktar\":-2,\"receteSatirId\":\"s1\",$B}" 1.744.57); k "A5 reçeteye bağlı tüketim, sağlıklı satır: HTTP 200, varyanttan düştü" "$h|$(mik rv-siyah)" "200|-2"
h=$(fis "{@\"urunId\":\"r-sunger\",\"renkId\":\"r-standart\",\"renk\":\"Standart\",\"olcuId\":\"ro-40\",\"olcu\":\"40\",\"miktar\":-1,\"receteSatirId\":\"s4\",$B}" 1.744.57); k "A6 yer tutucu satır (Standart kaydının kimliğiyle): HTTP 200, kimlik yok sayıldı, renksiz mevcut varyant; yeni varyant yok" "$h|$(mik rv-sunger-40)|$(Q -c "select count(*) from public.stk_varyant where urun_id = 'r-sunger'")" "200|-1|1"
i0=$(iz)
h=$(fis "{@\"urunId\":\"r-astar\",\"renk\":\"Kahve\",\"miktar\":-2,\"receteSatirId\":\"s2\",$B}" 1.744.57); k "A7 çelişkili satır: HTTP 400 KR081" "$h|$(kod)" "400|KR081"
h=$(fis "{@\"urunId\":\"r-astar\",\"renkId\":\"rk-pasif\",\"renk\":\"Mavi\",\"miktar\":-2,\"receteSatirId\":\"s3\",$B}" 1.744.57); k "A8 pasif renk kaydı: HTTP 400 KR082" "$h|$(kod)" "400|KR082"
h=$(fis "{@\"urunId\":\"r-astar\",\"renk\":\"Siyah\",\"miktar\":-2,\"receteSatirId\":\"yok\",$B}" 1.744.57); k "A9 eksik (reçete satırı yok): HTTP 400 KR084" "$h|$(kod)" "400|KR084"
h=$(fis "{@\"urunId\":\"r-astar\",\"renk\":\"Kahve\",\"miktar\":-2,\"receteSatirId\":\"s2\",$B}" 1.744.48); k "A10 SÜRÜM ÖLÇÜT DEĞİL: aynı çelişkili satır eski sürüm başlığıyla da HTTP 400 KR081" "$h|$(kod)" "400|KR081"
k "A7–A10 dört reddedilen istekten sonra varyant · hareket · fiş sayıları AYNI" "$(iz)" "$i0"
h=$(fis '{@"urunId":"r-astar","renkId":null,"renk":"Siyah","olcuId":null,"olcu":null,"miktar":-1}' 1.744.48); k "A11 ESKİ İSTEMCİ tüketimi (reçete bağı yok, yalnız ad): HTTP 200, bugünkü gibi" "$h|$(mik rv-siyah)" "200|-3"
i1=$(iz); h=$(fis '{@"urunId":"r-astar","renkId":null,"renk":"Mavi","olcuId":null,"olcu":null,"miktar":-1}' 1.744.48); k "A12 ESKİ İSTEMCİ, pasif renk kaydındaki varyant adla: bugünkü ret aynen (HTTP 400 KR060), hiçbir şey yazılmadı" "$h|$(kod)|$([ "$(iz)" = "$i1" ] && echo aynı)" "400|KR060|aynı"
echo "— hedef varyant reçeteden; yarım bağ; başka reçete; değiştirilmiş yük; bayat reçete (HTTP)"
i2=$(iz); m2="$(mik rv-siyah)/$(mik rv-kahve)/$(mik rv-sunger-40)"
h=$(fis "{@\"urunId\":\"r-astar\",\"renk\":\"Kahve\",\"miktar\":-1,\"receteSatirId\":\"b1\",$B}" 1.744.57); k "A13 BAŞKA REÇETENİN aynı hammadde satırı (b1) bu reçeteye bağlanmış: HTTP 400 KR084" "$h|$(kod)" "400|KR084"
h=$(fis "{@\"urunId\":\"r-astar\",\"renk\":\"Kahve\",\"miktar\":-1,\"receteSatirId\":\"b1\",\"receteUrunId\":\"r-m2\",\"uretimId\":\"u-1\"}" 1.744.57); k "A14 bağ tutarlı (MODEL-2 + b1) ama üretim emri MODEL'in: HTTP 400 KR083" "$h|$(kod)" "400|KR083"
h=$(fis "{@\"urunId\":\"r-astar\",\"renk\":\"Siyah\",\"miktar\":-1,\"receteSatirId\":\"s1\",\"uretimId\":\"u-1\"}" 1.744.57); k "A15 iki bağ alanından yalnız receteSatirId: HTTP 400 KR085" "$h|$(kod)" "400|KR085"
h=$(fis "{@\"urunId\":\"r-astar\",\"renk\":\"Siyah\",\"miktar\":-1,\"receteUrunId\":\"r-m\",\"uretimId\":\"u-1\"}" 1.744.57); k "A16 iki bağ alanından yalnız receteUrunId: HTTP 400 KR085" "$h|$(kod)" "400|KR085"
h=$(fis "{@\"urunId\":\"r-astar\",\"renk\":\"Kahve\",\"miktar\":-1,\"receteSatirId\":\"s1\",$B}" 1.744.57); k "A17 DEĞİŞTİRİLMİŞ RENK (satır Siyah, yük Kahve): HTTP 400 KR083" "$h|$(kod)" "400|KR083"
h=$(fis "{@\"urunId\":\"r-astar\",\"varyantId\":\"rv-kahve\",\"renk\":\"Siyah\",\"miktar\":-1,\"receteSatirId\":\"s1\",$B}" 1.744.57); k "A18 DEĞİŞTİRİLMİŞ VARYANT (ad doğru, varyant kimliği Kahve'nin): HTTP 400 KR083" "$h|$(kod)" "400|KR083"
h=$(fis "{@\"urunId\":\"r-sunger\",\"olcuId\":\"ro-40\",\"olcu\":\"40\",\"renkId\":\"r-siyah\",\"renk\":\"Siyah\",\"miktar\":-1,\"receteSatirId\":\"s4\",$B}" 1.744.57); k "A19 renksiz satıra renk eklenmiş yük: HTTP 400 KR083" "$h|$(kod)" "400|KR083"
degis n1 '{"renk":"Siyah","renkId":"r-siyah"}' > /dev/null; i2=$(iz)
h=$(fis "{@\"urunId\":\"r-astar\",\"renkId\":\"r-kahve\",\"renk\":\"Kahve\",\"miktar\":-1,\"receteSatirId\":\"n1\",$B}" 1.744.57); k "A20 BAYAT REÇETE (n1 az önce API'den Kahve → Siyah yapıldı; yük eski hâliyle Kahve): HTTP 400 KR083" "$h|$(kod)" "400|KR083"
k "A13–A20 sekiz reddedilen istekten sonra varyant · hareket · fiş sayıları ve üç varyantın miktarı AYNI" "$(iz)|$(mik rv-siyah)/$(mik rv-kahve)/$(mik rv-sunger-40)" "$i2|$m2"
h=$(fis "{@\"urunId\":\"r-astar\",\"renk\":\"Siyah\",\"miktar\":-1,\"receteSatirId\":\"n1\",$B}" 1.744.57); k "A21 aynı satır güncel hâliyle, yük kimliksiz (yalnız ad): HTTP 200, hedef reçetedeki kimlikten — Siyah varyantı" "$h|$(mik rv-siyah)" "200|-4"
echo "— \"yalnız değişen satır\" kuralı (REST PATCH)"
h=$(degis s2 '{"miktar":7}'); k "A22 MİKTAR değişikliği, çelişkili eski satırda (satır kimliği aynı): HTTP 204 — doğrulanmadı" "$h|$(rec s2 miktar)|$(rec s2 renkId)" "204|7|r-siyah"
# A23 (sürüm 11) — KOPYA İSTİSNASI, ÖNCEKİ ADIMLARDAN BAĞIMSIZ: her durum r-m3 reçetesini yönetim bağlantısıyla sıfırdan kurar, değişikliği
# oturum açmış kullanıcı olarak gerçek API'den (REST PATCH, 1.744.48 başlığı) yazar. Retlerde reçete (md5) ve varyant · hareket · fiş
# sayıları aynı; kabulde kaynak satır birebir aynı. (Sürüm 10'da bu blok önceki adımların s2 miktarına bağlıydı.)
R3='"hammaddeUrunId":"r-astar","hammaddeAd":"ASTAR","mamulBeden":"Tüm Bedenler","beden":"Standart"'
X1="{\"id\":\"x1\",$R3,\"mamulRenk\":\"Siyah\",\"renk\":\"Siyah\",\"renkId\":\"r-siyah\",\"miktar\":2}"
X2="{\"id\":\"x2\",$R3,\"mamulRenk\":\"Siyah\",\"renk\":\"Kahve\",\"renkId\":\"r-siyah\",\"miktar\":7}"
X5="{\"id\":\"x5\",$R3,\"mamulRenk\":\"Siyah\",\"renk\":\"Koyu Siyah\",\"renkId\":\"r-siyah\",\"miktar\":2}"
XB="{\"id\":\"xb\",$R3,\"mamulRenk\":\"Bordo\",\"renk\":\"Siyah\",\"renkId\":\"r-siyah\",\"miktar\":2}"
kp() { echo "{\"id\":\"kp\",$R3,\"renk\":\"Kahve\",\"renkId\":\"r-siyah\",\"miktar\":2,$1}"; }
kur3() { Q -c "set session_replication_role = replica; update public.urunler set recete = '$1'::jsonb where id = 'r-m3'" > /dev/null; }
yaz3() { ist PATCH "urunler?id=eq.r-m3" "{\"recete\":$1}"; }
ham3() { Q -c "select md5(recete::text) from public.urunler where id = 'r-m3'"; }
src3() { Q -c "select coalesce(md5(x::text), '-') from public.urunler u, jsonb_array_elements(u.recete) x where u.id = 'r-m3' and x ->> 'id' = '$1'"; }
r3() { Q -c "select coalesce(x ->> '$2', '-') from public.urunler u, jsonb_array_elements(u.recete) x where u.id = 'r-m3' and x ->> 'id' = '$1'"; }
bel() { grep -q "birden çok satırla eşleşiyor" /tmp/r-api.out && echo belirsiz || echo -; }
kur3 "[$X1,$X2]"; h0=$(ham3); i0=$(iz)
h=$(yaz3 "[$X1,$X2,$(kp '"mamulRenk":"Siyah"')]"); k "A23 AYNI mamul rengine (Siyah) kopya, ad Kahve + kimlik r-siyah (yalnız x1 aday): HTTP 400 KR081, reçete ve kayıtlar aynı" "$h|$(kod)|$(bel)|$([ "$(ham3)" = "$h0" ] && echo aynı)|$(iz)" "400|KR081|-|aynı|$i0"
kur3 "[$X1,$X2]"; s0=$(src3 x1)
h=$(yaz3 "[$X1,$X2,$(kp '"mamulRenk":"Taba"')]"); k "A23b FARKLI mamul rengine (Taba) geçerli kopya: HTTP 204, kopya kimliği addan r-kahve; kaynak x1 birebir aynı" "$h|$(r3 kp renkId)|$([ "$(src3 x1)" = "$s0" ] && echo aynı)" "204|r-kahve|aynı"
kur3 "[$X1,$X5]"; h0=$(ham3); i0=$(iz)
h=$(yaz3 "[$X1,$X5,$(kp '"mamulRenk":"Taba"')]"); k "A23c BELİRSİZ kaynak (iki aday: Siyah / Koyu Siyah, ikisi r-siyah): HTTP 400 KR081 'birden çok', reçete ve kayıtlar aynı" "$h|$(kod)|$(bel)|$([ "$(ham3)" = "$h0" ] && echo aynı)|$(iz)" "400|KR081|belirsiz|aynı|$i0"
kur3 "[$XB]"; h0=$(ham3)
h=$(yaz3 "[$XB,$(kp '"mamulRenk":"Taba"')]"); k "A23d BELİRSİZ kaynak mamul rengi (Bordo adı modelde iki kayda çıkıyor): tahmin yok → HTTP 400 KR081 'birden çok', reçete aynı" "$h|$(kod)|$(bel)|$([ "$(ham3)" = "$h0" ] && echo aynı)|$(iz)" "400|KR081|belirsiz|aynı|$i0"
kur3 "[$X1]"; h0=$(ham3)
h=$(yaz3 "[$X1,$(kp '"mamulRenk":"Taba","mamulRenkId":"r-kahve"')]"); k "A23e ÇELİŞKİLİ mamul kimliği (ad Taba + kimlik Kahve kaydı): HTTP 400 KR081, reçete aynı" "$h|$(kod)|$([ "$(ham3)" = "$h0" ] && echo aynı)|$(iz)" "400|KR081|aynı|$i0"
h=$(yaz3 "[$X1,$(echo "$(kp '"mamulRenk":"Taba"')" | sed 's/"miktar":2/"miktar":3/')]"); k "A23f renk + MİKTAR birlikte değişen kopya (Taba): HTTP 400 KR081, reçete aynı" "$h|$(kod)|$([ "$(ham3)" = "$h0" ] && echo aynı)|$(iz)" "400|KR081|aynı|$i0"
h=$(yaz3 "[$X1,$(kp '"mamulRenk":"Taba","proses":"Dikim"')]"); k "A23g renk + PROSES birlikte değişen kopya (Taba): HTTP 400 KR081, reçete aynı" "$h|$(kod)|$([ "$(ham3)" = "$h0" ] && echo aynı)|$(iz)" "400|KR081|aynı|$i0"
h=$(yaz3 "[$(echo "$X1" | sed 's/"miktar":2}/"miktar":2,"aciklama":"x"}/'),$(kp '"mamulRenk":"Taba"')]"); k "A23h kaynak AYNI kayıtta değiştirilmiş: kaynak sayılmaz → HTTP 400 KR081, reçete aynı" "$h|$(kod)|$([ "$(ham3)" = "$h0" ] && echo aynı)|$(iz)" "400|KR081|aynı|$i0"
h=$(ekle '{"id":"kopya-s4","hammaddeUrunId":"r-sunger","hammaddeAd":"SÜNGER","mamulRenk":"Siyah","mamulBeden":"Tüm Bedenler","renk":"Standart","renkId":"r-standart","beden":"40","miktar":1}'); k "A24 yer tutucu satırın kopyası: HTTP 204, kimlik alanı değiştirilmedi" "$h|$(rec kopya-s4 renkId)" "204|r-standart"
h=$(degis n1 '{"renkId":"r-kahve"}'); k "A25 KİMLİK DEĞİŞTİRME, ad Siyah kaldı, kimlik Kahve kaydına: HTTP 400 KR081, satır değişmedi" "$h|$(kod)|$(rec n1 renkId)" "400|KR081|r-siyah"
h=$(degis n1 '{"renk":"Kahve","renkId":"r-kahve"}'); k "A26 ad ve kimlik birlikte, tutarlı: HTTP 204" "$h|$(rec n1 renk)/$(rec n1 renkId)" "204|Kahve/r-kahve"
echo "— üretim emri sunucuda olmalı · bayat birim miktar / proses (HTTP)"
Q -c "set session_replication_role = replica" -c "insert into public.uretim (id, siparis_no, urun_id, renk, ek) values ('u-sil', 'UE-9', 'r-m', 'Siyah', '{\"renkId\":\"r-siyah\"}')" -c "delete from public.uretim where id = 'u-sil'"
psql -X -q "${P%/postgres}/postgres" -c "drop database if exists firma_b" -c "create database firma_b" > /dev/null 2>&1; psql -X -q "${P%/postgres}/firma_b" -c "create table uretim (id text primary key, urun_id text)" -c "insert into uretim values ('u-firma-b', 'r-m')" > /dev/null 2>&1
i3=$(iz); m3="$(mik rv-siyah)/$(mik rv-kahve)/$(mik rv-sunger-40)"; BS='"urunId":"r-astar","renk":"Siyah","miktar":-1,"receteSatirId":"s1","receteUrunId":"r-m"'
h=$(fis "{@$BS,\"uretimId\":\"yok-emir\"}" 1.744.58); k "A27 BULUNAMAYAN emir: HTTP 400 KR086" "$h|$(kod)" "400|KR086"
h=$(fis "{@$BS,\"uretimId\":\"u-sil\"}" 1.744.58); k "A28 SİLİNMİŞ emir: HTTP 400 KR086" "$h|$(kod)" "400|KR086"
h=$(fis "{@$BS,\"uretimId\":\"u-firma-b\"}" 1.744.58); k "A29 BAŞKA FİRMANIN emri (ayrı veritabanında var: $(psql -X -At "${P%/postgres}/firma_b" -c "select count(*) from uretim where id = 'u-firma-b'" 2>/dev/null), bu firmanın API'sinde yok): HTTP 400 KR086" "$h|$(kod)" "400|KR086"
h=$(fis "{@\"urunId\":\"r-astar\",\"renk\":\"Kahve\",\"miktar\":-1,\"receteSatirId\":\"b1\",\"receteUrunId\":\"r-m2\",\"uretimId\":\"u-1\"}" 1.744.58); k "A30 BAŞKA ÜRÜNÜN emri: HTTP 400 KR083" "$h|$(kod)" "400|KR083"
h=$(fis "{@$BS,\"uretimId\":\"u-1\",\"receteMiktar\":99,\"receteProses\":\"\"}" 1.744.58); k "A31 BAYAT MİKTAR (istemcinin gördüğü birim miktar sunucudakinden farklı): HTTP 400 KR087" "$h|$(kod)" "400|KR087"
h=$(fis "{@$BS,\"uretimId\":\"u-1\",\"receteMiktar\":$(rec s1 miktar),\"receteProses\":\"Eski Proses\"}" 1.744.58); k "A32 BAYAT PROSES: HTTP 400 KR087" "$h|$(kod)" "400|KR087"
h=$(fis "{@$BS,\"uretimId\":\"u-1\",\"receteMiktar\":null,\"receteProses\":\"\"}" 1.744.58); k "A33 görülen birim miktar gönderilmemiş: HTTP 400 KR085" "$h|$(kod)" "400|KR085"
k "A27–A33 yedi reddedilen istekten sonra varyant · hareket · fiş sayıları ve üç varyantın miktarı AYNI" "$(iz)|$(mik rv-siyah)/$(mik rv-kahve)/$(mik rv-sunger-40)" "$i3|$m3"
h=$(degis s1 '{"miktar":4,"proses":"Dikim"}'); h2=$(fis "{@$BS,\"uretimId\":\"u-1\",\"miktar\":-2,\"receteMiktar\":2,\"receteProses\":\"\"}" 1.744.58); k "A34 reçete API'den değişti (miktar 2 → 4, proses Dikim; satır kimliği aynı — HTTP 204), eski hâliyle tüketim: HTTP 400 KR087" "$h|$h2|$(kod)" "204|400|KR087"
h=$(fis "{@$BS,\"uretimId\":\"u-1\",\"miktar\":-4,\"receteMiktar\":4,\"receteProses\":\"Dikim\"}" 1.744.58); k "A35 güncel hâliyle: HTTP 200" "$h" "200"
psql -X -q "${P%/postgres}/postgres" -c "drop database if exists firma_b" > /dev/null 2>&1
echo "— inceleme bulguları (HTTP): ambalaj işareti · yeni pasif bağlantı · paket sürümü"
Q -c "set session_replication_role = replica" -c "insert into public.urunler (id, ad, kategori, malzeme_tipi, olcu_tipi, birim) values ('r-kutu', 'KUTU', 'Hammadde', 'Ambalaj', 'Beden', 'adet')" \
  -c "insert into public.stk_varyant (id, urun_id, renk_id, olcu_id, aktif) values ('rv-kutu-siyah', 'r-kutu', 'r-siyah', null, true), ('rv-kutu-kahve', 'r-kutu', 'r-kahve', null, true)" \
  -c "insert into public.uretim (id, siparis_no, urun_id, renk, beden_miktarlari, ek, ambalaj) values ('u-amb', 'UE-A', 'r-m', 'Siyah', '[{\"beden\":\"40\",\"miktar\":5}]', '{\"renkId\":\"r-siyah\",\"olcuIdleri\":{\"40\":\"b-40\"}}', '{\"renk\":\"Kahve\"}')" \
  -c "update public.urunler set recete = recete || '[{\"id\":\"ak\",\"hammaddeUrunId\":\"r-kutu\",\"hammaddeAd\":\"KUTU\",\"renk\":\"Siyah\",\"renkId\":\"r-siyah\",\"beden\":\"Standart\",\"mamulRenk\":\"Siyah\",\"mamulBeden\":\"Tüm Bedenler\",\"miktar\":1}]'::jsonb where id = 'r-m'"
i5=$(iz); m5="$(mik rv-siyah)/$(mik rv-kahve)/$(mik rv-kutu-kahve)"
h=$(fis "{@\"urunId\":\"r-astar\",\"renk\":\"Kahve\",\"miktar\":-1,\"receteSatirId\":\"s1\",\"receteUrunId\":\"r-m\",\"uretimId\":\"u-amb\",\"ambalajRengi\":true}" 1.744.61); k "B1 NORMAL HAMMADDE satırına ambalajRengi işareti eklenip başka renkten tüketim: HTTP 400 KR083 (işaret renk denetimini aşamadı)" "$h|$(kod)" "400|KR083"
h=$(fis "{@\"urunId\":\"r-kutu\",\"renk\":\"Siyah\",\"miktar\":-1,\"receteSatirId\":\"ak\",\"receteUrunId\":\"r-m\",\"uretimId\":\"u-1\",\"ambalajRengi\":true}" 1.744.61); k "B2 ambalaj satırı, emirde ambalaj tercihi yok: HTTP 400 KR083" "$h|$(kod)" "400|KR083"
h=$(fis "{@\"urunId\":\"r-kutu\",\"renk\":\"Siyah\",\"miktar\":-1,\"receteSatirId\":\"ak\",\"receteUrunId\":\"r-m\",\"uretimId\":\"u-amb\",\"ambalajRengi\":true}" 1.744.61); k "B3 emrin tercihi Kahve, yük Siyah: HTTP 400 KR083" "$h|$(kod)" "400|KR083"
k "B1–B3 üç retten sonra sayılar ve miktarlar AYNI" "$(iz)|$(mik rv-siyah)/$(mik rv-kahve)/$(mik rv-kutu-kahve)" "$i5|$m5"
h=$(fis "{@\"urunId\":\"r-kutu\",\"renk\":\"Kahve\",\"miktar\":-1,\"receteSatirId\":\"ak\",\"receteUrunId\":\"r-m\",\"uretimId\":\"u-amb\",\"ambalajRengi\":true}" 1.744.61); k "B4 meşru ambalaj rengi (değişken ambalaj satırı, emrin tercihi, etkin varyant): HTTP 200" "$h|$(mik rv-kutu-kahve)" "200|-1"
h=$(ekle '{"id":"pasif-yeni","hammaddeUrunId":"r-astar","hammaddeAd":"ASTAR","renk":"Mavi","renkId":"rk-pasif","beden":"Standart","mamulRenk":"Siyah","mamulBeden":"Tüm Bedenler","miktar":1}'); k "B5 YENİ reçete satırı pasif renk kaydına bağlı (REST PATCH): HTTP 400 KR082, yazılmadı" "$h|$(kod)|$(rec pasif-yeni id)" "400|KR082|"
h=$(degis s3 '{"miktar":8}'); k "B6 pasif renge bağlı ESKİ satırda yalnız miktar: HTTP 204 (eski satır kaydı engellemez)" "$h|$(rec s3 miktar)" "204|8"
echo "— ikinci inceleme (HTTP, sürüm 7): ambalaj izin listesi · hammaddesi değişen satır"
AL() { Q -c "update public.urunler set recete = (select jsonb_agg(case when x ->> 'id' = 'ak' then (x - 'ambalajSecenekleri') || '$1'::jsonb else x end order by o) from jsonb_array_elements(recete) with ordinality t(x, o)) where id = 'r-m'" > /dev/null; }
AMB="{@\"urunId\":\"r-kutu\",\"renk\":\"Kahve\",\"miktar\":-1,\"receteSatirId\":\"ak\",\"receteUrunId\":\"r-m\",\"uretimId\":\"u-amb\",\"ambalajRengi\":true}"
AL '{"ambalajSecenekleri":["Siyah"]}'; i6=$(iz); h=$(fis "$AMB" 1.744.64); k "C1 reçetenin izin listesi [Siyah]; emrin tercihi Kahve ve kutunun etkin Kahve varyantı var (B4'te kabul edilen aynı istek): HTTP 400 KR083; sayılar ve miktar AYNI" "$h|$(kod)|$([ "$(iz)" = "$i6" ] && echo aynı)|$(mik rv-kutu-kahve)" "400|KR083|aynı|-1"
AL '{"ambalajSecenekleri":["Siyah","Kahve"]}'; h=$(fis "$AMB" 1.744.64); k "C2 izin listesi [Siyah, Kahve]: HTTP 200, Kahve kutudan düştü" "$h|$(mik rv-kutu-kahve)" "200|-2"
AL '{"ambalajSecenekleri":[]}'; h=$(fis "$AMB" 1.744.64); k "C3 izin listesi BOŞ = tüm renkler: HTTP 200" "$h|$(mik rv-kutu-kahve)" "200|-3"; AL '{}'
h=$(degis s3 '{"hammaddeUrunId":"r-sunger","hammaddeAd":"SÜNGER"}'); k "C4 pasif renge bağlı eski satırın HAMMADDESİ değişti, renk adı / kimliği aynı (REST PATCH): HTTP 400 KR082, satır değişmedi" "$h|$(kod)|$(rec s3 hammaddeUrunId)/$(rec s3 renkId)" "400|KR082|r-astar/rk-pasif"
h=$(degis s3 '{"miktar":9}'); k "C5 aynı satırda aynı hammaddede yalnız miktar: HTTP 204 (istisna korunuyor)" "$h|$(rec s3 miktar)" "204|9"
echo "— durdurma kipi (HTTP): geri almadan önce reçeteye bağlı tüketim sunucuda durdurulur"
Q -f $G/78-r-durdur.sql > /dev/null 2>&1; i7=$(iz); m7=$(mik rv-kutu-kahve)
h=$(ist GET rpc/rct_surum "" 1.744.64); k "D1 durdurma açık: istemcinin sorusu HTTP 200, 0 (istemci göndermez)" "$h|$(cat /tmp/r-api.out)" "200|0"
h=$(fis "$AMB" 1.744.64); k "D2 durdurma açıkken reçeteye bağlı tüketim doğrudan API'ye gönderildi: HTTP 400 KR090; sayılar ve miktar AYNI" "$h|$(kod)|$([ "$(iz)" = "$i7" ] && echo aynı)|$(mik rv-kutu-kahve)" "400|KR090|aynı|$m7"
h=$(fis '{@"urunId":"r-astar","renkId":null,"renk":"Siyah","olcuId":null,"olcu":null,"miktar":-1}' 1.744.65); k "D3 durdurma açıkken reçete bağı taşımayan tüketim (geri dönüş istemcisi): HTTP 200" "$h" "200"
k "D4 geçiş sorgusu: durduruldu; son 15 dakikada reçete bağlı tüketim sayısı ve kullanıcı satırları okunuyor" "$(Q -f $G/78-r-gecis-salt-okur.sql | head -1 | cut -d'|' -f3 | cut -c1-10)|$(Q -f $G/78-r-gecis-salt-okur.sql | grep -c 'kullanıcı ')" "DURDURULDU|1"
Q -f $G/78-r-surdur.sql > /dev/null 2>&1
h=$(ist GET rpc/rct_surum "" 1.744.61); k "B7 istemcinin sorduğu sürüm (GET rpc/rct_surum, oturum açmış kullanıcı): HTTP 200, $PS" "$h|$(cat /tmp/r-api.out)" "200|$PS"
echo "— kimliksiz (eski) emir · yeni emir kimlikle (HTTP)"
Q -c "set session_replication_role = replica" -c "insert into public.uretim (id, siparis_no, urun_id, renk, beden_miktarlari, ek) values ('u-eski', 'ESKI-1', 'r-m', 'Siyah', '[{\"beden\":\"40\",\"miktar\":5}]', '{}')" -c "insert into public.stk_varyant (id, urun_id, renk_id, olcu_id, aktif) values ('rv-m-40', 'r-m', 'r-siyah', 'b-40', true)"
i4=$(iz); m4=$(mik rv-siyah); u4=$(Q -c "select md5(to_jsonb(u)::text) from public.uretim u where id = 'u-eski'")
h=$(fis "{@$BS,\"uretimId\":\"u-eski\"}" 1.744.59); k "A36 KİMLİKSİZ emir: HTTP 400 KR088; hiçbir şey yazılmadı; emir silinmedi, değişmedi" "$h|$(kod)|$([ "$(iz)|$(mik rv-siyah)|$(Q -c "select md5(to_jsonb(u)::text) from public.uretim u where id = 'u-eski'")" = "$i4|$m4|$u4" ] && echo aynı)" "400|KR088|aynı"
h=$(ist POST uretim '{"id":"u-yeni","siparis_no":"YENI-1","urun_id":"r-m","renk":"Siyah","beden_miktarlari":[{"beden":"40","miktar":5}],"ek":{}}' 1.744.59); k "A37 YENİ emir REST ile (kimlik gönderilmeden) açıldı: sunucu renk ve beden kimliğini yazdı" "$h|$(Q -c "select (ek ->> 'renkId') || '/' || (ek -> 'olcuIdleri' ->> '40') from public.uretim where id = 'u-yeni'")" "201|r-siyah/b-40"
h=$(fis "{@$BS,\"uretimId\":\"u-yeni\",\"miktar\":-4,\"receteMiktar\":4,\"receteProses\":\"Dikim\"}" 1.744.59); k "A38 yeni (kimlikli) emirle tüketim: HTTP 200, 4 düştü" "$h|$(mik rv-siyah)" "200|$(awk "BEGIN{print $m4-4}")"
fno=$(Q -c "select fis_id from public.stk_hareket where uretim_id = 'u-yeni' and not iptal limit 1"); h=$(ist POST rpc/fis_iptal "{\"p\":{\"no\":\"$fno\"}}" 1.744.59); k "A39 fiş API'den iptal: miktar tüketim öncesine döndü" "$h|$(mik rv-siyah)|$(Q -c "select iptal from public.stk_fis where id = '$fno'")" "200|$m4|t"
for d in 78-r-geri-al.sql 73-y-geri-al.sql 71-s-geri-al.sql 59-v-geri-al.sql 62-o-geri-al.sql; do Q -f $G/$d > /dev/null 2>&1 || true; done
Q -c "notify pgrst, 'reload schema'" > /dev/null; sleep 2; h=$(ist GET rpc/rct_surum "" 1.744.61); k "B8 paket geri alınınca aynı soru: HTTP 404 (istemci \"paket kurulu değil\" görür ve tüketimi göndermez)" "$h|$(kod)" "404|PGRST202"
echo "  (sınama sonunda yerel Supabase'deki paketler geri alındı: $(Q -f $G/78-r-durum-salt-okur.sql 2>/dev/null | tail -1 | cut -d'|' -f3))"
echo "SONUÇ: $gecen geçti · $kalan kaldı"
