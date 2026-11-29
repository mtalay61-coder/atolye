#!/usr/bin/env bash
# PAKET Y (yer tutucu kuralı) + PAKET R — GERÇEK GİRİŞ + GERÇEK API (yerel Supabase) SINAMASI (29 Kasım).
# Reçete kaydı REST PATCH ile (uygulamanın yolu), tüketim fis_kes RPC'si ile. Kurulum: paketli sıfırlama + B1, K, V, Ö, S, Y, R.
set -uo pipefail
cd "$(dirname "$0")/../.."; G=stok-v2/guvenlik
U=$KOPRU_SUPABASE; A=$KOPRU_SUPABASE_ANAHTAR; P="postgresql://postgres:postgres@127.0.0.1:54322/postgres"; gecen=0; kalan=0
Q() { psql -X -q -At -v ON_ERROR_STOP=1 "$P" "$@"; }
k() { if [ "$2" = "$3" ]; then gecen=$((gecen + 1)); echo "  ✓ $1"; else kalan=$((kalan + 1)); echo "  ✗ KALDI $1 — görülen [$2] · beklenen [$3]"; fi; }
bash test/sb/sb-sifirla.sh paketli > /dev/null 2>&1
for d in 78-r-geri-al.sql 73-y-geri-al.sql 71-s-geri-al.sql 59-v-geri-al.sql 62-o-geri-al.sql; do Q -f $G/$d > /dev/null 2>&1 || true; done
for d in 26-b1-uygula.sql 52-k-uygula.sql 59-v-uygula.sql 62-o-uygula.sql 71-s-uygula.sql 73-y-uygula.sql 78-r-uygula.sql; do Q -f $G/$d > /dev/null 2>&1 || { echo "KURULUM HATASI: $d"; exit 2; }; done
Q -c "notify pgrst, 'reload schema'" > /dev/null; sleep 2
Q <<'SQL'
set session_replication_role = replica;
insert into public.stk_olcu (id, ad, tur, aktif) values ('ro-40', '40', 'Boyut', true);
insert into public.stk_renk (id, ad, tur, aktif) values ('r-kahve', 'Kahve', 'renk', true), ('rk-pasif', 'Mavi', 'renk', false), ('r-mavi', 'Mavi', 'renk', true), ('r-standart', 'Standart', 'renk', true);
insert into public.urunler (id, ad, kategori, olcu_tipi, birim) values ('r-astar', 'ASTAR', 'Hammadde', 'Beden', 'desi'), ('r-sunger', 'SÜNGER', 'Hammadde', 'Boyut', 'adet'), ('r-m', 'MODEL', 'Mamul', 'Beden', 'çift');
insert into public.stk_varyant (id, urun_id, renk_id, olcu_id, aktif) values ('rv-siyah', 'r-astar', 'r-siyah', null, true), ('rv-kahve', 'r-astar', 'r-kahve', null, true), ('rv-mavi-pasif', 'r-astar', 'rk-pasif', null, true), ('rv-sunger-40', 'r-sunger', null, 'ro-40', true);
update public.urunler set recete = '[
 {"id":"s1","hammaddeUrunId":"r-astar","hammaddeAd":"ASTAR","renk":"Siyah","renkId":"r-siyah","beden":"Standart","miktar":2},
 {"id":"s2","hammaddeUrunId":"r-astar","hammaddeAd":"ASTAR","renk":"Kahve","renkId":"r-siyah","beden":"Standart","miktar":2},
 {"id":"s3","hammaddeUrunId":"r-astar","hammaddeAd":"ASTAR","renk":"Mavi","renkId":"rk-pasif","beden":"Standart","miktar":2},
 {"id":"s4","hammaddeUrunId":"r-sunger","hammaddeAd":"SÜNGER","renk":"Standart","renkId":"r-standart","beden":"40","miktar":1}]'::jsonb where id = 'r-m';
SQL
J=$(curl -s -X POST "$U/auth/v1/token?grant_type=password" -H "apikey: $A" -H "Content-Type: application/json" -d '{"email":"ali@atolye.local","password":"yerel-sinama"}' | sed 's/.*"access_token":"\([^"]*\)".*/\1/')
ist() { curl -s -o /tmp/r-api.out -w "%{http_code}" -X "$1" "$U/rest/v1/$2" -H "apikey: $A" -H "Authorization: Bearer $J" -H "Content-Type: application/json" -H "x-atolye-surum: ${4:-1.744.48}" -H "Prefer: return=minimal" -d "$3"; }
kod() { grep -o '"code":"[^"]*"' /tmp/r-api.out | head -1 | cut -d'"' -f4; }
rec() { Q -c "select coalesce(x ->> '$2', '-') from public.urunler u, jsonb_array_elements(u.recete) x where u.id = 'r-m' and x ->> 'id' = '$1'"; }
ekle() { ist PATCH "urunler?id=eq.r-m" "{\"recete\":$(Q -c "select (recete || '[$1]'::jsonb)::text from public.urunler where id = 'r-m'")}"; }
degis() { ist PATCH "urunler?id=eq.r-m" "{\"recete\":$(Q -c "select (select jsonb_agg(case when x ->> 'id' = '$1' then x || '$2'::jsonb else x end order by o) from jsonb_array_elements(recete) with ordinality t(x, o))::text from public.urunler where id = 'r-m'")}"; }
fis() { local n=$(date +%s%N)$RANDOM; ist POST rpc/fis_kes "{\"p\":{\"istek\":\"ra-$n\",\"fis\":{\"tur\":\"Çıkış\",\"onek\":\"URT\",\"kaynak\":\"Üretim\",\"aile\":\"stok\",\"defter\":\"Genel\",\"kalemler\":[]},\"stok\":{\"satirlar\":[$(echo "$1" | sed "s/@/\"id\":\"ra-h-$n\",/")]}}}" "${2:-1.744.48}"; }
mik() { Q -c "select coalesce(sum(h.miktar) filter (where not h.iptal), 0)::float from public.stk_hareket h where h.varyant_id = '$1'"; }
iz() { Q -c "select (select count(*) from public.stk_varyant) || ':' || (select count(*) from public.stk_hareket) || ':' || (select count(*) from public.stk_fis)"; }
echo "r-api-sina · yerel Supabase (gerçek giriş, gerçek API) · $(Q -f $G/73-y-durum-salt-okur.sql | tail -1 | cut -d'|' -f2-) (Y) · $(Q -f $G/78-r-durum-salt-okur.sql | tail -1 | cut -d'|' -f2-) (R)"
B='"receteUrunId":"r-m"'
h=$(ekle '{"id":"n1","hammaddeUrunId":"r-astar","hammaddeAd":"ASTAR","renk":"Kahve","renkId":"r-kahve","beden":"Standart","miktar":1}'); k "A1 reçeteye sağlıklı satır (REST PATCH): kabul; eski çelişkili / pasif satırlar kaydı engellemedi" "$h|$(rec n1 renkId)" "204|r-kahve"
h=$(ekle '{"id":"n2","hammaddeUrunId":"r-astar","hammaddeAd":"ASTAR","renk":"Kahve","renkId":"r-siyah","beden":"Standart","miktar":1}'); k "A2 yeni satır, ad Kahve + kimlik Siyah: HTTP 400 KR081, reçete değişmedi" "$h|$(kod)|$(rec n2 id)" "400|KR081|"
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
for d in 78-r-geri-al.sql 73-y-geri-al.sql 71-s-geri-al.sql 59-v-geri-al.sql 62-o-geri-al.sql; do Q -f $G/$d > /dev/null 2>&1 || true; done
echo "  (sınama sonunda yerel Supabase'deki paketler geri alındı: $(Q -f $G/78-r-durum-salt-okur.sql 2>/dev/null | tail -1 | cut -d'|' -f3))"
echo "SONUÇ: $gecen geçti · $kalan kaldı"
