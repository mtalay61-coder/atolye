#!/usr/bin/env bash
# 162 PASİF VARYANT ve KART YAPISI — sunucu sınaması (4 Aralık). Yalnız yerel PostgreSQL. Şablon: b17_162 (= b17_156 + 162) ya da
# karşılaştırma için b17_156 (162 yok: önce durumu). Yazmalar oturum bilgisiyle (auth.jwt() dolu), kart değiştirme işlevi ve stok yazma
# işlevleri oturum açmış kullanıcı rolüyle (gerçek yol, RLS dahil). Fikstür tetikleyicisiz (session_replication_role = replica).
# Örnek kart canlıdaki Sünger'e benzer: renksiz / boyut, 4 MM ve 8 MM varyantı PASİF, stok 0, yalnız İPTAL edilmiş hareket.
# Bölümler: S serbestlik koşulları (KR122) · Y Sünger yapı değişikliği · E etkinleştirme · H hareket (eski fişi geri alma / yeni hareket)
#           · C eşzamanlılık (iki bağlantı, gerçek kilit beklemesi) · G gerileme (yapıya uyan yol, pasife alma, yönetim yolu).
cd "$(dirname "$0")/../.."; DB=pv_sina; SABLON=${1:-b17_162}; gecen=0; kalan=0
psql -X -q -d postgres -c "drop database if exists $DB" -c "create database $DB template $SABLON" 2>/dev/null
Q() { psql -X -q -At -v ON_ERROR_STOP=1 -d $DB "$@"; }
k() { if [ "$2" = "$3" ]; then gecen=$((gecen + 1)); echo "  ✓ $1"; else kalan=$((kalan + 1)); echo "  ✗ KALDI $1 — görülen [$2] · beklenen [$3]"; fi; }
bilgi() { echo "  · $1: $2"; }
JW="select set_config('request.jwt.claims', '{\"role\":\"authenticated\",\"email\":\"ali@atolye.local\"}', true), set_config('request.headers', '{\"x-atolye-surum\":\"1.744.124\"}', true)"
kod() { grep '^ERROR' | sed 's/^ERROR: *//' | grep -o 'KR[0-9]*' | head -1; }
hata() { grep '^ERROR' | sed 's/^ERROR: *//' | head -1 | cut -c1-260; }
J() { Q -c "begin" -c "$JW" -c "$1" -c "commit" 2>&1 | kod; }
ali() { Q -c "begin" -c "$JW" -c "set local role authenticated" -c "$1" -c "commit" 2>&1 | kod; }
ali_tam() { Q -c "begin" -c "$JW" -c "set local role authenticated" -c "$1" -c "commit" 2>&1 | hata; }
ham() { Q -c "begin" -c "$1" -c "commit" 2>&1 | kod; }
rep() { Q -c "set session_replication_role = replica" "$@" >/dev/null; }
alan() { Q -c "select coalesce(renk_kullanimi, '∅') || '/' || coalesce(olcu_kullanimi, '∅') from public.urunler where id = '$1'"; }
D() { ali "select public.hy_kart_kullanim_degistir('$1', '$2', '$3', '$4', '$5')"; }
D_tam() { ali_tam "select public.hy_kart_kullanim_degistir('$1', '$2', '$3', '$4', '$5')"; }
aktif() { Q -c "select string_agg(id || '=' || case when aktif then 'etkin' else 'pasif' end, ',' order by id) from public.stk_varyant where urun_id = '$1'"; }
iptaller() { Q -c "select string_agg(id || '=' || case when iptal then 'iptal' else 'geçerli' end, ',' order by id) from public.stk_hareket where urun_id = '$1'"; }
# stk_yaz satırı: id fisId urunId olcuId miktar
satir() { printf '{"satirlar":[{"id":"%s","fisId":"%s","urunId":"%s","olcuId":%s,"miktar":%s,"kaynak":"Giriş"}]}' "$1" "$2" "$3" "$4" "$5"; }
yaz() { ali "select public.stk_yaz('$1'::jsonb)"; }
Q -q <<'SQL'
set session_replication_role = replica;
insert into public.stk_olcu (id, ad, tur) values ('o-4', '4 MM', 'Boyut'), ('o-8', '8 MM', 'Boyut'), ('o-12', '12 MM', 'Boyut');
insert into public.urunler (id, ad, kategori, olcu_tipi, renk_kullanimi, olcu_kullanimi) values
 ('h-sg', 'SÜNGER', 'Hammadde', 'Boyut', 'renksiz', 'boyut'),
 ('h-st', 'STOKLU PASİF', 'Hammadde', 'Boyut', null, null), ('h-gh', 'GEÇERLİ HAREKETLİ PASİF', 'Hammadde', 'Boyut', null, null),
 ('h-rz', 'REZERVASYONLU', 'Hammadde', 'Boyut', null, null), ('h-rzb', 'REZ BAŞKA ÖLÇÜ', 'Hammadde', 'Boyut', null, null),
 ('h-rzk', 'REZ KİMLİKSİZ', 'Hammadde', 'Boyut', null, null), ('h-rzy', 'REZ YETİM', 'Hammadde', 'Boyut', null, null),
 ('h-vr', 'VERİLMİŞ İŞ', 'Hammadde', 'Boyut', null, null), ('h-tm', 'TAMİR', 'Hammadde', 'Boyut', null, null),
 ('h-et', 'ETKİN UYMAYAN', 'Hammadde', 'Boyut', null, null),
 ('h-c1', 'EŞ 1', 'Hammadde', 'Boyut', 'renksiz', 'boyut'), ('h-c2', 'EŞ 2', 'Hammadde', 'Boyut', 'renksiz', 'boyut'),
 ('h-c3', 'EŞ 3', 'Hammadde', 'Boyut', 'renksiz', 'boyut'), ('h-c4', 'EŞ 4', 'Hammadde', 'Boyut', null, null),
 ('h-c5', 'EŞ 5', 'Hammadde', 'Boyut', 'renksiz', 'boyut');
insert into public.stk_varyant (id, urun_id, renk_id, olcu_id, aktif) values
 ('v-4', 'h-sg', null, 'o-4', false), ('v-8', 'h-sg', null, 'o-8', false),
 ('v-st', 'h-st', null, 'o-4', false), ('v-gh', 'h-gh', null, 'o-4', false), ('v-rz', 'h-rz', null, 'o-4', false),
 ('v-rzb', 'h-rzb', null, 'o-4', false), ('v-rzk', 'h-rzk', null, 'o-4', false), ('v-rzy', 'h-rzy', null, 'o-4', false),
 ('v-vr', 'h-vr', null, 'o-4', false), ('v-tm', 'h-tm', null, 'o-4', false), ('v-et', 'h-et', null, 'o-4', true),
 ('v-c1', 'h-c1', null, 'o-4', false), ('v-c2', 'h-c2', null, 'o-4', false), ('v-c3', 'h-c3', null, 'o-4', false),
 ('v-c4', 'h-c4', null, 'o-4', true), ('v-c5', 'h-c5', null, 'o-4', false);
insert into public.stk_fis (id, tur, iptal) values ('f-s1', 'Giriş', true), ('f-s2', 'Giriş', true), ('f-gh', 'Giriş', false), ('f-c', 'Giriş', true);
-- Sünger: her varyantta İPTAL edilmiş hareket (canlıda 10'ar)
insert into public.stk_hareket (id, fis_id, varyant_id, urun_id, miktar, kaynak, iptal) values
 ('hs-1', 'f-s1', 'v-4', 'h-sg', 5, 'Giriş', true), ('hs-2', 'f-s2', 'v-8', 'h-sg', 3, 'Giriş', true),
 ('hg-1', 'f-gh', 'v-gh', 'h-gh', 5, 'Giriş', false), ('hg-2', 'f-gh', 'v-gh', 'h-gh', -5, 'Giriş', false),
 ('hc-3', 'f-c', 'v-c3', 'h-c3', 2, 'Giriş', true), ('hc-5', 'f-c', 'v-c5', 'h-c5', 2, 'Giriş', true);
-- stk_stok bir GÖRÜNÜM (iptal edilmemiş fişteki iptal edilmemiş hareketlerin toplamı): stoklu pasif = geçerli +7 hareketi olan pasif.
-- v-c4 / v-et: yalnız iptal edilmiş hareket — stk_yaz varyantKaldir hareketi olan varyantı SİLMEZ, pasife alır (Sünger'deki gibi).
insert into public.stk_fis (id, tur) values ('f-st', 'Giriş');
insert into public.stk_hareket (id, fis_id, varyant_id, urun_id, miktar, kaynak, iptal) values
 ('hst-1', 'f-st', 'v-st', 'h-st', 7, 'Giriş', false), ('hc4-0', 'f-c', 'v-c4', 'h-c4', 1, 'Giriş', true),
 ('het-0', 'f-c', 'v-et', 'h-et', 1, 'Giriş', true), ('hc1-0', 'f-c', 'v-c1', 'h-c1', 1, 'Giriş', true),
 ('hc2-0', 'f-c', 'v-c2', 'h-c2', 1, 'Giriş', true);
insert into public.uretim (id, siparis_no) values ('u-ac', 'URT-9001');
insert into public.stok_rezervasyonlari (id, urun_id, renk_id, olcu_id, miktar, tuketilen, uretim_no) values
 ('rz-1', 'h-rz', null, 'o-4', 10, 0, 'URT-9001'),    -- açık, kimlikle bu varyanta
 ('rz-2', 'h-rzb', null, 'o-8', 10, 0, 'URT-9001'),   -- açık ama BAŞKA ölçü kimliği → bu varyanta ait değil
 ('rz-3', 'h-rzk', null, null, 10, 0, 'URT-9001'),    -- açık, ölçü kimliği BOŞ → ait olabilir (güvenli yön)
 ('rz-4', 'h-rzy', null, 'o-4', 10, 0, 'URT-YOK');    -- yetim (üretim yok) → açık değil
insert into public.uretim_atamalari (id, uretim_id, proses, ek) values ('ua-1', 'u-ac', 'Kesim', '{"verilenHammaddeler":{"h-vr|Standart|4 MM":{"urunId":"h-vr","miktar":1}}}');
insert into public.uretim_atamalari (id, uretim_id, proses, tamir_hammaddeler) values ('ua-2', 'u-ac', 'Kesim', '["h-tm"]');
SQL
echo "pasif-varyant-sina · şablon $SABLON · hy_surum $(Q -c 'select public.hy_surum()')"

echo "— S · Serbestlik koşulları (belirlenmemiş kart → renksiz / ölçüsüz; varyant 4 MM uymaz). Pasif varyant YALNIZ hepsi sağlanırsa sayılmaz."
k "S1 stoğu var (7): KR122" "$(D h-st '' '' renksiz olcusuz)|$(alan h-st)" "KR122|∅/∅"
k "S1b ileti nedeni söylüyor" "$(D_tam h-st '' '' renksiz olcusuz | grep -o 'pasif varyant sayılıyor çünkü: stoğu var' )" "pasif varyant sayılıyor çünkü: stoğu var"
k "S2 geçerli (iptal edilmemiş) hareket var, bakiye 0: KR122" "$(D h-gh '' '' renksiz olcusuz)|$(alan h-gh)" "KR122|∅/∅"
k "S3 açık rezervasyon, ölçü kimliği bu varyant: KR122" "$(D h-rz '' '' renksiz olcusuz)|$(alan h-rz)" "KR122|∅/∅"
k "S4 açık rezervasyon BAŞKA ölçü kimliğiyle: bu varyantı tutmaz → belirlenir" "$(D h-rzb '' '' renksiz olcusuz)|$(alan h-rzb)" "|renksiz/olcusuz"
k "S5 açık rezervasyon, ölçü kimliği BOŞ (ait olabilir): KR122 (tahmin yok)" "$(D h-rzk '' '' renksiz olcusuz)|$(alan h-rzk)" "KR122|∅/∅"
k "S6 yetim rezervasyon (üretimi yok): açık sayılmaz → belirlenir" "$(D h-rzy '' '' renksiz olcusuz)|$(alan h-rzy)" "|renksiz/olcusuz"
k "S7 kartın üretimde verilmiş malzeme bağı: KR122" "$(D h-vr '' '' renksiz olcusuz)|$(alan h-vr)" "KR122|∅/∅"
k "S8 kart tamir işinde seçilmiş: KR122" "$(D h-tm '' '' renksiz olcusuz)|$(alan h-tm)" "KR122|∅/∅"
k "S9 ETKİN uymayan varyant her zaman sayılır: KR122" "$(D h-et '' '' renksiz olcusuz)|$(alan h-et)" "KR122|∅/∅"
k "S10 hy_pasif_varyantlar engel metni (hareket / rezervasyon / stok / verilen)" \
  "$(Q -c "select string_agg(coalesce(left(public.hy_pasif_varyantlar(u) -> 0 ->> 'engel', 12), 'serbest'), '|' order by u) from unnest(array['h-gh','h-rz','h-st','h-vr']) u")" \
  "2 geçerli st|açık stok re|stoğu var (7|kartın üreti"

echo "— Y · Sünger: renksiz / boyut → renksiz / ölçüsüz (pasif 4 MM ve 8 MM, stok 0, yalnız iptal edilmiş hareket)"
k "Y0 liste: iki pasif varyant serbest, iptal edilmiş hareket sayısı" \
  "$(Q -c "select string_agg((x ->> 'olcu') || ':' || coalesce(x ->> 'engel', 'serbest') || ':' || (x ->> 'iptalHareket'), ',') from jsonb_array_elements(public.hy_pasif_varyantlar('h-sg')) x")" \
  "4 MM:serbest:1,8 MM:serbest:1"
k "Y1 yapı değişir" "$(D h-sg renksiz boyut renksiz olcusuz)|$(alan h-sg)" "|renksiz/olcusuz"
k "Y2 pasif varyantlar SİLİNMEDİ, pasif kaldı" "$(aktif h-sg)" "v-4=pasif,v-8=pasif"
k "Y3 iptal edilmiş geçmiş SİLİNMEDİ, iptal kaldı" "$(iptaller h-sg)" "hs-1=iptal,hs-2=iptal"

echo "— E · Etkinleştirme: yeni yapıya aykırı pasif varyant açılamaz (her yol)"
k "E1 doğrudan UPDATE aktif = true: KR120" "$(J "update public.stk_varyant set aktif = true where id = 'v-4'")|$(aktif h-sg)" "KR120|v-4=pasif,v-8=pasif"
k "E2 stk_varyant_ac (4 MM): KR120" "$(ali "select public.stk_varyant_ac('{\"urunId\":\"h-sg\",\"olcuId\":\"o-4\"}'::jsonb)")|$(aktif h-sg)" "KR120|v-4=pasif,v-8=pasif"
k "E3 stk_yaz varyantAc (8 MM): KR120" "$(yaz '{"varyantAc":[{"urunId":"h-sg","olcuId":"o-8"}]}')|$(aktif h-sg)" "KR120|v-4=pasif,v-8=pasif"
k "E4 ileti 'yeniden etkinleştirilemez' diyor" "$(Q -c "begin" -c "$JW" -c "update public.stk_varyant set aktif = true where id = 'v-4'" -c "commit" 2>&1 | hata | grep -o 'pasif varyant yeniden etkinleştirilemez')" "pasif varyant yeniden etkinleştirilemez"

echo "— H · Hareket: eski fişi geri alma / yeniden etkinleştirme / yeni hareket yeni yapıya aykırı stok OLUŞTURAMAZ"
k "H1 stk_yaz aynı satırı yeniden gönderir (iptal = false yolu, fiş iptalli): reddedilir" "$(yaz "$(satir hs-1 f-s1 h-sg '"o-4"' 5)")" "KR126"
k "H1b hareket iptal kaldı, fiş iptal kaldı" "$(iptaller h-sg)|$(Q -c "select iptal from public.stk_fis where id = 'f-s1'")" "hs-1=iptal,hs-2=iptal|t"
k "H2 doğrudan UPDATE iptal = false: KR126" "$(J "update public.stk_hareket set iptal = false where id = 'hs-2'")|$(iptaller h-sg)" "KR126|hs-1=iptal,hs-2=iptal"
k "H3 stk_yaz YENİ satır 4 MM: reddedilir (pasif varyanta / yeni varyant açılamaz)" "$(yaz "$(satir hs-9 f-s9 h-sg '"o-4"' 4)")|$(Q -c "select count(*) from public.stk_hareket where id = 'hs-9'")" "KR126|0"
k "H4 stk_yaz YENİ satır 12 MM (hiç varyantı yok): KR120 (aykırı varyant açılamaz)" "$(yaz "$(satir hs-10 f-s10 h-sg '"o-12"' 4)")|$(Q -c "select count(*) from public.stk_varyant where urun_id = 'h-sg'")" "KR120|2"
k "H5 stok değişmedi (4 MM / 8 MM 0)" "$(Q -c "select string_agg(varyant_id || '=' || miktar, ',' order by varyant_id) from public.stk_stok where varyant_id in ('v-4','v-8')")" "v-4=0,v-8=0"
k "H6 yapıya UYAN hareket (renksiz / ölçüsüz) yazılır" "$(yaz "$(satir hs-11 f-s11 h-sg null 6)")|$(Q -c "select count(*) from public.stk_hareket where id = 'hs-11' and not iptal")" "|1"
k "H7 geçerli satırın miktar düzeltmesi (iptal değişmez) denetlenmez" "$(yaz "$(satir hs-11 f-s11 h-sg null 8)")|$(Q -c "select miktar from public.stk_hareket where id = 'hs-11'")" "|8"
k "H8 geçerli satırın iptali denetlenmez" "$(yaz "$(satir hs-11 f-s11 h-sg null 0)")|$(Q -c "select iptal from public.stk_hareket where id = 'hs-11'")" "|t"

echo "— C · Eşzamanlılık (iki bağlantı; birinci işlem kilidi tutup 2 sn bekler, ikincisi 0,5 sn sonra başlar)"
# ES: arka planda işlem (begin; jwt; rol; SQL; sleep; commit) — çıktısı dosyaya. İkincinin süresi ölçülür (kilit beklemesi kanıtı).
ES() { ( Q -c "begin" -c "$JW" -c "set local role authenticated" -c "$1" -c "select pg_sleep(2)" -c "commit" > "$2" 2>&1 ) & }
ikinci() { local t0=$(date +%s%N); local r; r=$(ali "$1"); local t1=$(date +%s%N); echo "$r|$(( (t1 - t0) / 1000000 >= 1200 ? 1 : 0 ))"; }
T=$(mktemp -d)
# C1: önce yapı değişir (kilit tutulur), aynı anda pasif varyant etkinleştirilir → bekler, YENİ yapıyı görür, KR120
ES "select public.hy_kart_kullanim_degistir('h-c1', 'renksiz', 'boyut', 'renksiz', 'olcusuz')" $T/c1; sleep 0.5
r=$(ikinci "select public.stk_varyant_ac('{\"urunId\":\"h-c1\",\"olcuId\":\"o-4\"}'::jsonb)"); wait
k "C1 yapı değişikliği sürerken etkinleştirme: bekledi, KR120; kart ölçüsüz, varyant pasif" "$r|$(grep -o 'KR[0-9]*' $T/c1)|$(alan h-c1)|$(aktif h-c1)" "KR120|1||renksiz/olcusuz|v-c1=pasif"
# C2: önce etkinleştirme (kartı FOR SHARE tutar), aynı anda yapı değişikliği → bekler, varyant ETKİN → KR122
ES "select public.stk_varyant_ac('{\"urunId\":\"h-c2\",\"olcuId\":\"o-4\"}'::jsonb)" $T/c2; sleep 0.5
r=$(ikinci "select public.hy_kart_kullanim_degistir('h-c2', 'renksiz', 'boyut', 'renksiz', 'olcusuz')"); wait
k "C2 etkinleştirme sürerken yapı değişikliği: bekledi, KR122; kart boyut, varyant etkin" "$r|$(grep -o 'KR[0-9]*' $T/c2)|$(alan h-c2)|$(aktif h-c2)" "KR122|1||renksiz/boyut|v-c2=etkin"
# C3: önce eski fiş geri alınır (stk_yaz aynı satır; kart hâlâ boyut → kabul), aynı anda yapı değişikliği → bekler, geçerli hareket görür
ES "select public.stk_yaz('$(satir hc-3 f-c h-c3 '"o-4"' 2)'::jsonb)" $T/c3; sleep 0.5
r=$(ikinci "select public.hy_kart_kullanim_degistir('h-c3', 'renksiz', 'boyut', 'renksiz', 'olcusuz')"); wait
k "C3 fiş geri alınırken yapı değişikliği: bekledi, reddedildi (KR121: kart artık kullanılmış); kart boyut, hareket geçerli" \
  "$r|$(grep -o 'KR[0-9]*' $T/c3)|$(alan h-c3)|$(iptaller h-c3)" "KR121|1||renksiz/boyut|hc-3=geçerli"
# C5: önce yapı değişir, aynı anda eski fiş geri alınır → bekler, YENİ yapıyı görür, KR126; hareket iptal kalır
ES "select public.hy_kart_kullanim_degistir('h-c5', 'renksiz', 'boyut', 'renksiz', 'olcusuz')" $T/c5; sleep 0.5
r=$(ikinci "select public.stk_yaz('$(satir hc-5 f-c h-c5 '"o-4"' 2)'::jsonb)"); wait
k "C5 yapı değişikliği sürerken fiş geri alma: bekledi, KR126; kart ölçüsüz, hareket iptal" "$r|$(grep -o 'KR[0-9]*' $T/c5)|$(alan h-c5)|$(iptaller h-c5)" "KR126|1||renksiz/olcusuz|hc-5=iptal"
# C4: pasife alma (kilit ALMAZ) sürerken belirleme: işlenmemiş pasife almayı görmez → varyantı ETKİN sayar, KR122 (güvenli yön);
# pasife alma bitince belirleme geçer; sonra o varyanta hareket KR126.
ES "select public.stk_yaz('{\"varyantKaldir\":[{\"urunId\":\"h-c4\",\"olcuId\":\"o-4\"}]}'::jsonb)" $T/c4; sleep 0.5
r=$(ali "select public.hy_kart_kullanim_degistir('h-c4', '', '', 'renksiz', 'olcusuz')"); wait
k "C4 pasife alma sürerken belirleme: KR122 (etkin sayıldı), kart değişmedi" "$r|$(grep -o 'KR[0-9]*' $T/c4)|$(alan h-c4)|$(aktif h-c4)" "KR122||∅/∅|v-c4=pasif"
k "C4b pasife alma bittikten sonra belirleme geçer; pasif varyant pasif kalır" "$(D h-c4 '' '' renksiz olcusuz)|$(alan h-c4)|$(aktif h-c4)" "|renksiz/olcusuz|v-c4=pasif"
k "C4c sonra o varyanta yeni hareket: reddedilir" "$(yaz "$(satir hc-4 f-c4 h-c4 '"o-4"' 1)")|$(Q -c "select count(*) from public.stk_hareket where id = 'hc-4'")" "KR126|0"
rm -rf $T

echo "— G · Gerileme"
k "G1 pasife alma (stk_yaz varyantKaldir) yapıya aykırı varyantta da çalışır" \
  "$(ali "select public.stk_yaz('{\"varyantKaldir\":[{\"urunId\":\"h-et\",\"olcuId\":\"o-4\"}]}'::jsonb)")|$(aktif h-et)" "|v-et=pasif"
k "G2 yönetim yolu (SQL Editor, auth.jwt() boş) denetlenmez — 156 ile aynı" "$(ham "update public.stk_varyant set aktif = true where id = 'v-8'")|$(aktif h-sg | tr ',' '\n' | grep -E '^v-(4|8)=' | paste -sd,)" "|v-4=pasif,v-8=etkin"
rep -c "update public.stk_varyant set aktif = false where id = 'v-8'"
k "G3 belirlenmemiş (eski) kartta etkinleştirme bugünkü gibi serbest" "$(J "update public.stk_varyant set aktif = true where id = 'v-st'")|$(aktif h-st)" "|v-st=etkin"

echo "SONUÇ: $gecen geçti · $kalan kaldı"
