#!/usr/bin/env bash
# SİPARİŞ REÇETESİ AŞAMA 2 — SUNUCU SINAMASI (150; yerel PostgreSQL, Paket R 17 kurulu şablon). YALNIZ YEREL.
# Kullanıcı (3 Aralık): "Aynı kaleme eşzamanlı iki planlamanın fazla miktar bağlayamadığını; iptal ve yeniden denemenin çift rezervasyon
# oluşturmadığını sunucuda test et. 'Yok/kaldırıldı' satırları eksik tüketimi gizleyemesin: bunları yalnız sunucunun doğruladığı onaylı reçete
# üretsin. Eski kayıtların yeni kurallara yanlışlıkla alınmadığını ve yeni kayıtların eski yazma yoluyla korunmayı aşamadığını doğrula."
# O19: farklı sonuçlu kalemler birleşmez; birleşen kalemlerin kaynak kalem + beden bağı korunur; kısmi planlama bağ kaydıyla.
# O20: sipariş azalınca bağ kırpılmaz; aşım çözülene ya da yetkili açıkça onaylayana kadar YENİ iş verilmez; başlamış iş ve geçmiş fişler değişmez.
#   K   kalem oluşturma, yeniden deneme, eski satırın kendiliğinden alınmaması
#   D   değişiklik taslak → onay (KR101 / KR100), taslakla emir açılmaz (O16)
#   E   emir aç + sabitle + bağ + rezervasyon (tek işlem), yeniden deneme
#   C   EŞZAMANLI iki planlama (iki bağlantı) — fazla bağ yok
#   I   iptal + yeniden deneme — çift rezervasyon yok
#   V   iş verme kapısı (KR107 O14, KR111), onaylı güncelleme (KR105 / KR106 / KR100)
#   A   O20 aşım: bağ kırpılmaz, yeni iş durur (başlamış emirde de), yetkili onayı, onayın bayatlaması; başlamış işin teslimi sürer
#   T   teslim sabit reçeteyi okur: doğru tüketim, eksik tüketim (KR093), ürün reçetesi kimliği (KR108), kaldırılan satıra tüketim (KR110),
#       elle bozulmuş sabit reçete (KR109), yok / kaldırıldı satırı kapısız eklenemez (KR108)
#   O   eski yol: sipariş satırı / emir / rezervasyon / yeni tablolar kapısız yazılamaz (KR108); eski emir ve eski satır R17 yolunda
#   B   O19 birleştirme
cd "$(dirname "$0")/../.."; G=stok-v2/guvenlik; DB=srec2_sina; SABLON=${1:-b12_vosyr17}; gecen=0; kalan=0
psql -X -q -d postgres -c "drop database if exists $DB" -c "create database $DB template $SABLON" 2>/dev/null
Q() { psql -X -q -At -v ON_ERROR_STOP=1 -d $DB "$@"; }
k() { if [ "$2" = "$3" ]; then gecen=$((gecen + 1)); echo "  ✓ $1"; else kalan=$((kalan + 1)); echo "  ✗ KALDI $1 — görülen [$2] · beklenen [$3]"; fi; }
JW="select set_config('request.jwt.claims', '{\"role\":\"authenticated\",\"email\":\"ali@atolye.local\"}', true), set_config('request.headers', '{\"x-atolye-surum\":\"1.744.69\"}', true)"
# ali: oturum açmış kullanıcı (istemci yolu). Çıktı: hata kodu (KRxxx) ya da boş (başarılı).
ali() { Q -c "begin" -c "$JW" -c "set local role authenticated" -c "$1" -c "commit" 2>&1 | grep '^ERROR' | sed 's/^ERROR: *//; s/^permission denied.*/permission denied/' | grep -o 'KR[0-9]*\|^permission denied$\|[^:]*$' | head -1; }
# ESKİ İSTEMCİ YOLU: sipariş satırı ve iş ataması istemciden yalnız alt_yaz RPC'si ile yazılır (doğrudan tablo yazma izni yok). alt_yaz
# yalnız gönderilen alanları upsert eder. ALT <tablo> <satır json | -> [silinecek kimlik]
ALT() { local sat=$2; [ "$sat" = "-" ] && sat=""; local sil=""; [ -n "$3" ] && sil="\"$3\""; ali "select public.alt_yaz('{\"$1\":{\"satirlar\":[$sat],\"sil\":[$sil]}}'::jsonb)"; }
# Sipariş satırının ek alanı SQL ifadesiyle değişmiş hâli (istemci ekin tamamını gönderir)
EK() { P "select ($2)::text from public.siparis_kalemleri where id = '$1'"; }
# SK <satır> <yama ifadesi>: istemci satırın TAMAMINI gönderir (alt_yaz upsert'ü ekleme aşamasında zorunlu alanları ister)
SK() { ALT siparis_kalemleri "$(P "select ((to_jsonb(k) - 'olusturma') || ($2)::jsonb)::text from public.siparis_kalemleri k where id = '$1'")"; }
ali_tam() { Q -c "begin" -c "$JW" -c "set local role authenticated" -c "$1" -c "commit" 2>&1 | grep '^ERROR' | sed 's/^ERROR: *//' | head -1; }
alid() { Q -c "begin" -c "$JW" -c "set local role authenticated" -c "$1" -c "commit" 2>&1 | grep -v '^\(set_config\|BEGIN\|COMMIT\)' | grep -v '^.*|.*1.744.69' | tail -1; }
P() { Q -c "$1"; }
# yönetici (postgres) kapısız: SQL Editor / başka işlev yolu
pg() { Q -c "$1" 2>&1 | grep '^ERROR' | sed 's/^ERROR: *//' | grep -o 'KR[0-9]*\|[^:]*$' | head -1; }

Q -q -v ON_ERROR_STOP=1 -f $G/150-srec-asama2-uygula.sql >/dev/null 2>&1 || { echo "150 kurulamadı"; Q -f $G/150-srec-asama2-uygula.sql 2>&1 | grep ERROR | head -3; exit 1; }

# ---- KURGU -----------------------------------------------------------------------------------------------------------
STD='[{"id":"s-deri","proses":"Kesim","hammaddeUrunId":"h-deri","hammaddeAd":"DERİ","mamulRenk":"Siyah","mamulRenkId":"r-siyah","mamulBeden":"Tüm Bedenler","renk":"Siyah","renkId":"r-siyah","olcuId":"","olcuYok":true,"miktar":0.2,"eklemeId":"e-deri"},
 {"id":"s-bag40","proses":"Saya","hammaddeUrunId":"h-bag","hammaddeAd":"BAĞCIK","mamulRenk":"Siyah","mamulRenkId":"r-siyah","mamulBeden":"40","mamulOlcuId":"b-40","renk":"Siyah","renkId":"r-siyah","olcuId":"o-100","miktar":2,"eklemeId":"e-bag"},
 {"id":"s-bag41","proses":"Saya","hammaddeUrunId":"h-bag","hammaddeAd":"BAĞCIK","mamulRenk":"Siyah","mamulRenkId":"r-siyah","mamulBeden":"41","mamulOlcuId":"b-41","renk":"Siyah","renkId":"r-siyah","olcuId":"o-100","miktar":2,"eklemeId":"e-bag"}]'
Q -q <<SQL
set session_replication_role = replica;
insert into public.stk_renk (id, ad, tur, aktif) values ('r-kahve', 'Kahve', 'renk', true) on conflict (id) do nothing;
insert into public.stk_olcu (id, ad, tur, aktif) values ('o-100', '100', 'Boy', true) on conflict (id) do nothing;
insert into public.urunler (id, ad, kategori, birim, recete) values ('m-a', 'MODEL-A', 'Mamul', 'çift', '$STD'::jsonb);
insert into public.urunler (id, ad, kategori, birim) values ('h-deri', 'DERİ', 'Hammadde', 'm2'), ('h-bag', 'BAĞCIK', 'Hammadde', 'adet'), ('h-etiket', 'ETİKET', 'Hammadde', 'adet');
insert into public.stk_varyant (id, urun_id, renk_id, olcu_id, aktif) values
  ('mv-s40', 'm-a', 'r-siyah', 'b-40', true), ('mv-s41', 'm-a', 'r-siyah', 'b-41', true),
  ('hv-deri-s', 'h-deri', 'r-siyah', null, true), ('hv-deri-k', 'h-deri', 'r-kahve', null, true),
  ('hv-bag-s', 'h-bag', 'r-siyah', 'o-100', true), ('hv-bag-k', 'h-bag', 'r-kahve', 'o-100', true), ('hv-etiket', 'h-etiket', null, null, true);
insert into public.siparisler (id, siparis_no, tip, durum, cari_id) values ('sp-1', 'SAT-1', 'satis', 'Bekliyor', 'ekr-musteri'), ('sp-2', 'SAT-2', 'satis', 'Bekliyor', 'ekr-musteri'),
  ('sp-3', 'SAT-3', 'satis', 'Bekliyor', 'ekr-musteri');
insert into public.siparis_kalemleri (id, siparis_id, urun_id, renk, beden, miktar, ek) values
  ('sk-40', 'sp-1', 'm-a', 'Siyah', '40', 20, '{"renkId":"r-siyah","olcuId":"b-40"}'), ('sk-41', 'sp-1', 'm-a', 'Siyah', '41', 10, '{"renkId":"r-siyah","olcuId":"b-41"}'),
  ('sk-eski', 'sp-1', 'm-a', 'Siyah', '40', 7, '{"renkId":"r-siyah","olcuId":"b-40"}'),
  ('sk2-40', 'sp-2', 'm-a', 'Siyah', '40', 6, '{"renkId":"r-siyah","olcuId":"b-40"}'),
  ('sk3-a', 'sp-3', 'm-a', 'Siyah', '40', 5, '{"renkId":"r-siyah","olcuId":"b-40"}'), ('sk3-b', 'sp-3', 'm-a', 'Siyah', '40', 3, '{"renkId":"r-siyah","olcuId":"b-40"}'),
  ('sk3-c', 'sp-3', 'm-a', 'Siyah', '40', 4, '{"renkId":"r-siyah","olcuId":"b-40"}');
-- ESKİ emir (sabit reçetesiz; R17 yolu)
insert into public.uretim (id, siparis_no, urun_id, renk, beden_miktarlari, ek, proses_ilerleme) values
  ('u-eski', 'ESKI-1', 'm-a', 'Siyah', '[{"beden":"40","miktar":5}]', '{"renkId":"r-siyah","olcuIdleri":{"40":"b-40"}}', '[{"proses":"Kesim","sira":1},{"proses":"Saya","sira":2}]');
SQL
PI='[{"proses":"Kesim","sira":1},{"proses":"Saya","sira":2}]'
# Ekranın gösterdiği emir reçetesi özeti (istemci aynı çekirdekle hesaplar; burada sunucu çekirdeğiyle)
OZ() { P "select (srec_emir_sonucu((select jsonb_object_agg(k, public.srec_kalem_g(k, false)) from (select distinct x ->> 'kalemId' as k from jsonb_array_elements('$2'::jsonb) x) q),
            (select jsonb_agg(jsonb_build_object('kalemId', x ->> 'kalemId', 'olcuId', x ->> 'olcuId')) from jsonb_array_elements('$2'::jsonb) x), '$1',
            (select jsonb_agg(key) from jsonb_each('$3'::jsonb)))) ->> 'ozet'"; }
EMIR() { local bag=$(echo "$4" | sed "s/K1/$K1/g; s/K2/$K2/g; s/K3A/$K3A/g; s/K3B/$K3B/g; s/K3C/$K3C/g"); local oz=${OZET:-$(OZ "$2" "$bag" "$3")}
  ali "select public.srec_emir_ac('$1', '{\"id\":\"$2\",\"siparisNo\":\"URT-$2\",\"urunId\":\"m-a\",\"renkId\":\"r-siyah\",\"bedenMiktarlari\":$3,\"prosesIlerleme\":$PI}', '$bag', '$oz')"; }
bagt() { P "select coalesce(sum(b.miktar), 0)::float from public.uretim_siparis_bag b join public.uretim u on u.id = b.emir_id where not b.iptal and coalesce(u.recete_sabit_bilgi ->> 'iptal', '') <> 'true' and public.srec_kok(b.kalem_id) = '$1' and b.olcu_id = '$2'"; }
rez() { P "select coalesce(string_agg(id || '=' || miktar::float, ',' order by id), '-') from public.stok_rezervasyonlari where id like 'srez-$1-%'"; }
ATAMA() { local m=$(P "select sum(v::numeric) from jsonb_each_text('$4'::jsonb) t(k, v)"); ALT uretim_atamalari "{\"id\":\"$1\",\"uretim_id\":\"$2\",\"proses\":\"$3\",\"beden_miktarlari\":$4,\"miktar\":$m,\"verildi_mi\":true,\"tamamlandi_mi\":false,\"ek\":${5:-{\}}}"; }
echo "srec-asama2-sina · şablon $SABLON · Paket R $(P 'select public.rct_surum()') · 150 kurulu ($(P "select count(*) from pg_proc where proname like 'srec%'") işlev)"

echo "— K · kalem oluşturma (eski satır yalnız açık işlemle girer)"
k "K0 kurulumdan sonra hiçbir eski satır / emir yeni yapıda değil" "$(P "select (select count(*) from public.srec_kalem) || '/' || (select count(*) from public.siparis_kalemleri where ek ? 'srecKalemId') || '/' || (select count(*) from public.uretim where recete_sabit is not null)")" "0/0/0"
K1=$(alid "select public.srec_kalem_olustur('ist-k1', 'sp-1', array['sk-40', 'sk-41']) ->> 'kalemId'")
k "K1 kalem oluştu, iki satır bağlandı, eski satır (sk-eski) bağlanmadı" "$(P "select string_agg(id, ',' order by id) from public.siparis_kalemleri where ek ->> 'srecKalemId' = '$K1'")" "sk-40,sk-41"
k "K2 yeniden deneme (aynı istek): aynı kalem, ikinci kalem yok" "$(alid "select public.srec_kalem_olustur('ist-k1', 'sp-1', array['sk-40', 'sk-41']) ->> 'kalemId'")/$(P 'select count(*) from public.srec_kalem')" "$K1/1"
k "K3 aynı istek kimliği başka içerikle → KR112" "$(ali "select public.srec_kalem_olustur('ist-k1', 'sp-1', array['sk-eski'])")" "KR112"
k "K4 başka kaleme bağlı satır yeniden bağlanamaz → KR112" "$(ali "select public.srec_kalem_olustur('ist-k1b', 'sp-1', array['sk-40'])")" "KR112"
K2=$(alid "select public.srec_kalem_olustur('ist-k2', 'sp-2', array['sk2-40']) ->> 'kalemId'")
K3A=$(alid "select public.srec_kalem_olustur('ist-k3a', 'sp-3', array['sk3-a']) ->> 'kalemId'")
K3B=$(alid "select public.srec_kalem_olustur('ist-k3b', 'sp-3', array['sk3-b']) ->> 'kalemId'")
K3C=$(alid "select public.srec_kalem_olustur('ist-k3c', 'sp-3', array['sk3-c']) ->> 'kalemId'")
k "K5 beş kalem (sp-1, sp-2, sp-3 × 3)" "$(P 'select count(*) from public.srec_kalem')" "5"

echo "— D · değişiklik taslak → onay; taslakla emir açılmaz (O16)"
DEG="{\"id\":\"d-bag40\",\"islem\":\"degistir\",\"hedefSatirId\":\"s-bag40\",\"varyantId\":\"hv-bag-k\"}"
k "D1 taslak yazıldı" "$(ali "select public.srec_degisiklik_yaz('sp-1', '$K1', 'd-bag40', '$DEG'::jsonb)")" ""
k "D2 taslak varken emir açılamaz → KR112" "$(OZET=x EMIR ist-e0 e-0 '{"b-40":5}' '[{"kalemId":"K1","olcuId":"b-40","miktar":5}]')" "KR112"
OZS=$(alid "select public.srec_siparis_onizleme('sp-1', true) ->> 'ozet'")
k "D3 bayat özetle onay → KR100" "$(ali "select public.srec_siparis_onayla('sp-1', 'bayat')")" "KR100"
BOZUK="{\"id\":\"d-bozuk\",\"islem\":\"degistir\",\"hedefSatirId\":\"s-bag41\",\"varyantId\":\"yok-boyle-varyant\"}"
ali "select public.srec_degisiklik_yaz('sp-1', '$K1', 'd-bozuk', '$BOZUK'::jsonb)" >/dev/null
k "D4 geçersiz taslak varken onay → KR101 (sunucu kendi hesaplar)" "$(ali "select public.srec_siparis_onayla('sp-1', '$(alid "select public.srec_siparis_onizleme('sp-1', true) ->> 'ozet'")')")" "KR101"
ali "select public.srec_degisiklik_yaz('sp-1', '$K1', 'd-bozuk', null)" >/dev/null   # taslağı geri al (kaldırma taslağı)
OZS=$(alid "select public.srec_siparis_onizleme('sp-1', true) ->> 'ozet'")
k "D5 doğru özetle onay: taslaklar onaylı" "$(alid "select public.srec_siparis_onayla('sp-1', '$OZS') ->> 'ozet'")/$(P "select count(*) from public.siparis_recete_degisiklik where siparis_id = 'sp-1' and durum = 'taslak'")" "$OZS/0"
k "D6 değişiklik tablosuna kapısız yazma (yönetici, SQL Editor yolu) → KR108" "$(pg "update public.siparis_recete_degisiklik set durum = 'taslak'")" "KR108"
k "D7 değişiklik tablosuna istemciden doğrudan yazma → yetki yok" "$(ali "update public.siparis_recete_degisiklik set durum = 'taslak'")" "permission denied"

echo "— E · emir aç + sabitle + bağ + rezervasyon (tek işlem)"
k "E1 bayat özetle emir → KR100, hiçbir şey yazılmadı" "$(OZET=bayat EMIR ist-e1 e-1 '{"b-40":12}' '[{"kalemId":"K1","olcuId":"b-40","miktar":12}]')/$(P "select count(*) from public.uretim where id = 'e-1'")/$(P 'select count(*) from public.uretim_siparis_bag')" "KR100/0/0"
k "E2 emir açıldı (40 × 12, K1 bağı 12)" "$(EMIR ist-e1 e-1 '{"b-40":12}' '[{"kalemId":"K1","olcuId":"b-40","miktar":12}]')" ""
k "E3 sabit reçete: 40 bedeninin iki satırı, bağcık siparişteki değişiklikle (Kahve)" "$(P "select string_agg((s ->> 'id') || ':' || (s ->> 'varyantId') || ':' || (s ->> 'durum'), ',' order by s ->> 'id') from public.uretim u, jsonb_array_elements(u.recete_sabit) s where u.id = 'e-1'")" "s-bag40~d-bag40@b-40:hv-bag-k:etkin,s-deri@b-40:hv-deri-s:etkin"
k "E4 rezervasyon sabit reçeteden (deri 0.2×12, bağcık 2×12)" "$(rez e-1)" "srez-e-1-hv-bag-k=24,srez-e-1-hv-deri-s=2.4"
k "E5 yeniden deneme (aynı istek): aynı emir, ikinci emir / bağ / rezervasyon yok" "$(EMIR ist-e1 e-1 '{"b-40":12}' '[{"kalemId":"K1","olcuId":"b-40","miktar":12}]')/$(P "select count(*) from public.uretim where recete_sabit is not null")/$(P 'select count(*) from public.uretim_siparis_bag')/$(rez e-1)" "/1/1/srez-e-1-hv-bag-k=24,srez-e-1-hv-deri-s=2.4"
k "E6 kalemde planlanmamıştan fazla bağ → KR112" "$(EMIR ist-e1x e-1x '{"b-40":9}' '[{"kalemId":"K1","olcuId":"b-40","miktar":9}]')" "KR112"
k "E7 emir miktarından fazla bağ → KR112" "$(EMIR ist-e1y e-1y '{"b-40":2}' '[{"kalemId":"K1","olcuId":"b-40","miktar":3}]')" "KR112"
k "E8 emrin bağsız bedeni → KR101 (EMIR_BEDEN_BAGSIZ)" "$(OZET=x EMIR ist-e1z e-1z '{"b-40":2,"b-41":2}' '[{"kalemId":"K1","olcuId":"b-40","miktar":2}]')" "KR101"

echo "— C · EŞZAMANLI iki planlama (iki bağlantı; K1 40 bedeninde planlanmamış 8)"
BC='[{"kalemId":"K1","olcuId":"b-40","miktar":8}]'
OZC=$(OZ e-2 "$(echo "$BC" | sed "s/K1/$K1/")" '{"b-40":8}')
(Q -c "begin" -c "$JW" -c "set local role authenticated" -c "select public.srec_emir_ac('ist-e2', '{\"id\":\"e-2\",\"siparisNo\":\"URT-e-2\",\"urunId\":\"m-a\",\"renkId\":\"r-siyah\",\"bedenMiktarlari\":{\"b-40\":8},\"prosesIlerleme\":$PI}', '$(echo "$BC" | sed "s/K1/$K1/")', '$OZC')" -c "select pg_sleep(1.5)" -c "commit" > /dev/null 2>&1) &
sleep 0.4
T0=$(date +%s%N)
IKINCI=$(OZET=$(OZ e-3 "$(echo "$BC" | sed "s/K1/$K1/")" '{"b-40":8}') EMIR ist-e3 e-3 '{"b-40":8}' "$BC")
BEKLEME=$(( ($(date +%s%N) - T0) / 1000000 )); wait
k "C1 ikinci planlama birincinin kilidini bekledi ve reddedildi (KR112 BAG_SIPARISI_ASIYOR)" "$IKINCI/$([ $BEKLEME -ge 700 ] && echo bekledi || echo "beklemedi $BEKLEME ms")" "KR112/bekledi"
k "C2 K1 40 bağ toplamı = sipariş (20), fazla bağ yok; ikinci emir yok" "$(bagt $K1 b-40)/$(P "select count(*) from public.uretim where id = 'e-3'")" "20/0"
# Ters sıra kilitlenmesi yok: iki kalemi zıt sırada bağlayan iki planlama aynı anda (kalemler kimlik sırasıyla kilitlenir)
OZD1=$(OZ e-d1 "[{\"kalemId\":\"$K3A\",\"olcuId\":\"b-40\"},{\"kalemId\":\"$K3B\",\"olcuId\":\"b-40\"}]" '{"b-40":2}')
(Q -c "begin" -c "$JW" -c "set local role authenticated" -c "select public.srec_emir_ac('ist-d1', '{\"id\":\"e-d1\",\"siparisNo\":\"URT-e-d1\",\"urunId\":\"m-a\",\"renkId\":\"r-siyah\",\"bedenMiktarlari\":{\"b-40\":2},\"prosesIlerleme\":$PI}', '[{\"kalemId\":\"$K3A\",\"olcuId\":\"b-40\",\"miktar\":1},{\"kalemId\":\"$K3B\",\"olcuId\":\"b-40\",\"miktar\":1}]', '$OZD1')" -c "select pg_sleep(1)" -c "commit" 2>&1 | grep -o 'KR[0-9]*\|deadlock' > /tmp/srec-d1.txt) &
sleep 0.3
D2=$(OZET=$(OZ e-d2 "[{\"kalemId\":\"$K3B\",\"olcuId\":\"b-40\"},{\"kalemId\":\"$K3A\",\"olcuId\":\"b-40\"}]" '{"b-40":2}') EMIR ist-d2 e-d2 '{"b-40":2}' '[{"kalemId":"K3B","olcuId":"b-40","miktar":1},{"kalemId":"K3A","olcuId":"b-40","miktar":1}]'); wait
k "C3 zıt sırada iki kalem bağlayan iki planlama: kilitlenme yok, ikisi de açıldı" "$(cat /tmp/srec-d1.txt)/$D2/$(P "select count(*) from public.uretim where id in ('e-d1', 'e-d2')")" "//2"
rm -f /tmp/srec-d1.txt

echo "— I · iptal + yeniden deneme (çift rezervasyon yok)"
k "I0 e-2 rezervasyonu" "$(rez e-2)" "srez-e-2-hv-bag-k=16,srez-e-2-hv-deri-s=1.6"
k "I1 e-2 iptal: rezervasyon silindi, bağ adedi planlanmamışa döndü" "$(ali "select public.srec_emir_iptal('e-2')")/$(rez e-2)/$(bagt $K1 b-40)" "/-/12"
k "I2 iptal tekrarı: değişiklik yok" "$(alid "select public.srec_emir_iptal('e-2') ->> 'degisen'")" "false"
k "I3 e-2'nin istek kimliğiyle yeniden deneme: ilk sonuç döner, yeni emir / bağ / rezervasyon yok" "$(OZET=$OZC EMIR ist-e2 e-2 '{"b-40":8}' "$BC")/$(P "select count(*) from public.uretim where id like 'e-2%'")/$(rez e-2)/$(bagt $K1 b-40)" "/1/-/12"
k "I4 yeni istekle yeniden planlama (e-4, 8): açıldı" "$(EMIR ist-e4 e-4 '{"b-40":8}' "$BC")/$(bagt $K1 b-40)" "/20"
k "I5 e-4 yeniden deneme: rezervasyon tek" "$(EMIR ist-e4 e-4 '{"b-40":8}' "$BC")/$(rez e-4)/$(P "select count(*) from public.stok_rezervasyonlari where id like 'srez-%'")" "/srez-e-4-hv-bag-k=16,srez-e-4-hv-deri-s=1.6/$(( 2 * $(P "select count(*) from public.uretim where recete_sabit is not null and coalesce(recete_sabit_bilgi ->> 'iptal', '') <> 'true'") ))"
k "I6 iptal edilen emre iş verilemez → KR107" "$(ATAMA a-iptal e-2 Kesim '{"40":8}')" "KR107"
k "I7 iptal edilen emir silinemez / eski yoldan değişmez → KR108" "$(ali "delete from public.uretim where id = 'e-2'")/$(ali "update public.uretim set beden_miktarlari = '[]' where id = 'e-2'")" "KR108/KR108"

echo "— V · iş verme kapısı ve onaylı güncelleme"
k "V1 değişmemiş emre iş verildi (e-1 Kesim)" "$(ATAMA a-1 e-1 Kesim '{"40":12}')" ""
# Girdi özeti hızlandırması: atlama yalnız girdi aynıyken. Katalog değişince (varyant pasif) girdi değişir → tam kapı çalışır.
k "V1b sabitlenen emirlerde girdi özeti var" "$(P "select count(*) from public.uretim where recete_sabit is not null and coalesce(recete_sabit_bilgi ->> 'girdiOzet', '') ~ '^[0-9a-f]{64}$'")/$(P "select count(*) from public.uretim where recete_sabit is not null")" "$(P "select count(*) from public.uretim where recete_sabit is not null")/$(P "select count(*) from public.uretim where recete_sabit is not null")"
k "V1d değişmemiş e-4: saklı girdi özeti = yeniden hesaplanan (iş vermede tam hesap atlanır)" "$(P "select (u.recete_sabit_bilgi ->> 'girdiOzet') = public.srec_girdi_ozet(g -> 'gler', g -> 'baglar', g -> 'bedenler') from public.uretim u, public.srec_emir_girdi(u.id) g where u.id = 'e-4'")" "t"
P "update public.stk_varyant set aktif = false where id = 'hv-bag-k'" >/dev/null
k "V1c katalog değişti (kullanılan varyant pasif): başlamamış e-4'e iş verilmez → KR107" "$(ATAMA a-4k e-4 Kesim '{"40":8}')" "KR107"
P "update public.stk_varyant set aktif = true where id = 'hv-bag-k'" >/dev/null
# Sipariş reçetesi değişir: bağcık 40 yine Siyah (d-bag40 kaldırılır), onaylanır
ali "select public.srec_degisiklik_yaz('sp-1', '$K1', 'd-bag40', null)" >/dev/null
OZS2=$(alid "select public.srec_siparis_onizleme('sp-1', true) ->> 'ozet'"); ali "select public.srec_siparis_onayla('sp-1', '$OZS2')" >/dev/null
k "V2 başlamamış e-4: güncel ≠ sabit → iş verilmez (KR107)" "$(ATAMA a-4 e-4 Kesim '{"40":8}')" "KR107"
k "V3 başlamış e-1: yeni adımın işi verilir (sabit reçetesi korunur)" "$(ATAMA a-1s e-1 Saya '{"40":12}')/$(P "select string_agg(s ->> 'varyantId', ',' order by s ->> 'id') from public.uretim u, jsonb_array_elements(u.recete_sabit) s where u.id = 'e-1'")" "/hv-bag-k,hv-deri-s"
ESKI4=$(P "select recete_sabit_bilgi ->> 'ozet' from public.uretim where id = 'e-4'"); YENI4=$(alid "select public.srec_emir_onizleme('e-4') -> 'guncel' ->> 'ozet'")
k "V4 başlamış emrin güncellenmesi → KR105" "$(ali "select public.srec_emir_guncelle('e-1', 'a', 'b')")" "KR105"
k "V5 bayat 'eski' uçla güncelleme → KR106; bayat 'yeni' uçla → KR100" "$(ali "select public.srec_emir_guncelle('e-4', 'bayat', '$YENI4')")/$(ali "select public.srec_emir_guncelle('e-4', '$ESKI4', 'bayat')")" "KR106/KR100"
k "V6 onaylı güncelleme: reçete + rezervasyon tek işlemde (bağcık Siyah)" "$(ali "select public.srec_emir_guncelle('e-4', '$ESKI4', '$YENI4')")/$(rez e-4)" "/srez-e-4-hv-bag-s=16,srez-e-4-hv-deri-s=1.6"
k "V7 güncellemeden sonra iş verilir; artık başlamış emir güncellenmez → KR105" "$(ATAMA a-4 e-4 Kesim '{"40":8}')/$(ali "select public.srec_emir_guncelle('e-4', '$YENI4', '$YENI4')")" "/KR105"
k "V8 elle verilen anahtar sabit reçetede yok → KR111; doğru anahtar → verildi" \
  "$(ATAMA a-4s e-4 Saya '{"40":8}' '{"verilenHammaddeler":{"h-bag|r-kahve|o-100":{"verilen":16}}}')/$(ATAMA a-4s e-4 Saya '{"40":8}' '{"verilenHammaddeler":{"h-bag|r-siyah|o-100":{"verilen":16}}}')" "KR111/"

echo "— A · O20: sipariş azalır, bağ kırpılmaz, yeni iş durur"
k "A1 sipariş satırı miktarı eski yoldan azaltılabilir (20 → 15)" "$(SK sk-40 "'{\"miktar\":15}'")" ""
k "A2 bağlar kırpılmadı (20), emirler ve sabit reçeteler aynı" "$(bagt $K1 b-40)/$(P "select string_agg(id || ':' || (recete_sabit_bilgi ->> 'guncellemeSayisi'), ',' order by id) from public.uretim where id in ('e-1', 'e-4')")" "20/e-1:0,e-4:1"
k "A3 başlamış emre de YENİ iş verilmez → KR107" "$(ATAMA a-1x e-1 Saya '{"40":1}')" "KR107"
k "A4 aşım varken yeni bağ (planlama) → KR112" "$(EMIR ist-e5 e-5 '{"b-40":1}' '[{"kalemId":"K1","olcuId":"b-40","miktar":1}]')" "KR112"
k "A5 bayat sayılarla aşım onayı → KR112; gerekçesiz → KR112" "$(ali "select public.srec_asim_onayla('$K1', 'b-40', 20, 16, 'x')")/$(ali "select public.srec_asim_onayla('$K1', 'b-40', 20, 15, '')")" "KR112/KR112"
k "A6 aşım onayı tablosuna kapısız yazma → KR108" "$(pg "insert into public.srec_asim_onay (kalem_id, olcu_id, bag_toplam, kalem_miktar) values ('$K1', 'b-40', 20, 15)")" "KR108"
k "A7 yetkili açıkça onaylar → yeni iş verilir" "$(ali "select public.srec_asim_onayla('$K1', 'b-40', 20, 15, 'Müşteri fazlayı stok için kabul etti')")/$(ATAMA a-1x e-1 Saya '{"40":1}')" "/"
k "A8 sipariş yine azalır (15 → 14): onay bayatladı, yeni iş yine durur → KR107" "$(SK sk-40 "'{\"miktar\":14}'")/$(ATAMA a-1y e-1 Saya '{"40":1}')" "/KR107"

echo "— T · teslim sabit reçeteyi okur (R17 denetimi + 150 yaması)"
TUK() { echo "{\"id\":\"t-$1-$RANDOM$RANDOM\",\"urunId\":\"$2\",\"renkId\":\"$3\",\"renk\":\"$(case $3 in r-siyah) echo Siyah;; r-kahve) echo Kahve;; esac)\",\"olcuId\":$4,\"miktar\":$5,\"receteSatirId\":\"$1\",\"receteUrunId\":\"m-a\",\"uretimId\":\"$UID_\",\"receteMiktar\":$6,\"receteProses\":\"$7\",\"ek\":{\"uretimFisAdi\":\"F\"}}"; }
MAM() { echo "{\"id\":\"m-$RANDOM$RANDOM\",\"urunId\":\"m-a\",\"renkId\":\"r-siyah\",\"renk\":\"Siyah\",\"olcuId\":\"b-$1\",\"olcu\":\"$1\",\"miktar\":$2}"; }
TESLIM() { local at=$1 pr=$2 sg=$3; shift 3; local n=$(date +%s%N)$RANDOM; local s=$(IFS=,; echo "$*" | sed "s/\"uretimFisAdi\":\"F\"/\"uretimFisAdi\":\"F-$n\"/g"); local tm=$(P "select coalesce(sum(v::numeric),0) from jsonb_each_text('$sg'::jsonb) t(k, v)")
  ali "select public.fis_kes('{\"istek\":\"t-ist-$n\",\"fis\":{\"tur\":\"Üretim\",\"onek\":\"ÜRT\",\"kaynak\":\"Üretim\",\"aile\":\"stok\",\"defter\":\"Genel\",\"uretimId\":\"$UID_\",\"kalemler\":[],\"ek\":{\"proses\":\"$pr\",\"uretimFisAdi\":\"F-$n\",\"receteTuketimi\":true}},\"stok\":{\"satirlar\":[$s]},\"alt\":{\"uretim_atamalari\":{\"satirlar\":[{\"id\":\"$at\",\"uretim_id\":\"$UID_\",\"proses\":\"$pr\",\"beden_miktarlari\":$sg,\"miktar\":$tm,\"verildi_mi\":true,\"tamamlandi_mi\":true,\"sonuc\":{\"saglam\":$sg,\"tamir\":[],\"hurda\":[]},\"ek\":{}}],\"sil\":[]}}}'::jsonb)"; }
iz() { P "select (select count(*) from public.stk_hareket) || ':' || (select count(*) from public.stk_fis) || ':' || (select count(*) filter (where tamamlandi_mi) from public.uretim_atamalari) || ':' || (select md5(string_agg(to_jsonb(u)::text, '' order by id)) from public.uretim u)"; }
UID_=e-1
I0=$(iz)
k "T1 ürün reçetesinin satır kimliğiyle tüketim (eski / bayat istemci) → KR108, hiçbir şey yazılmadı" "$(TESLIM a-1 Kesim '{"40":12}' "$(TUK s-deri h-deri r-siyah null -2.4 0.2 Kesim)")/$([ "$(iz)" = "$I0" ] && echo aynı || echo DEĞİŞTİ)" "KR108/aynı"
k "T2 eksik tüketim (deri yok) → KR093" "$(TESLIM a-1 Kesim '{"40":12}' "$(MAM 40 12)")" "KR093"
k "T3 yanlış miktar → KR093" "$(TESLIM a-1 Kesim '{"40":12}' "$(TUK s-deri@b-40 h-deri r-siyah null -2 0.2 Kesim)")" "KR093"
k "T4 sabit satırla yanlış renk (Kahve deri) → KR083" "$(TESLIM a-1 Kesim '{"40":12}' "$(TUK s-deri@b-40 h-deri r-kahve null -2.4 0.2 Kesim)")" "KR083"
k "T5 O20 aşım sürerken BAŞLAMIŞ işin teslimi geçer (doğru tüketim)" "$(TESLIM a-1 Kesim '{"40":12}' "$(TUK s-deri@b-40 h-deri r-siyah null -2.4 0.2 Kesim)")/$(P "select sum(miktar)::float from public.stk_hareket where varyant_id = 'hv-deri-s'")" "/-2.4"
# KALDIRILDI satırı: sp-2'de deri kaldırılır (onaylı), emir e-6 açılır; Kesim'de deri tüketilmez
ali "select public.srec_degisiklik_yaz('sp-2', '$K2', 'd-deri-yok', '{\"id\":\"d-deri-yok\",\"islem\":\"kaldir\",\"hedefSatirId\":\"s-deri\"}'::jsonb)" >/dev/null
ali "select public.srec_siparis_onayla('sp-2', '$(alid "select public.srec_siparis_onizleme('sp-2', true) ->> 'ozet'")')" >/dev/null
k "T6 deri kaldırılmış kalemle emir (e-6)" "$(EMIR ist-e6 e-6 '{"b-40":6}' '[{"kalemId":"K2","olcuId":"b-40","miktar":6}]')/$(P "select string_agg((s ->> 'id') || ':' || (s ->> 'durum'), ',' order by s ->> 'id') from public.uretim u, jsonb_array_elements(u.recete_sabit) s where u.id = 'e-6' and s ->> 'hammaddeUrunId' = 'h-deri'")/$(rez e-6)" "/s-deri~d-deri-yok@b-40:kaldirildi/srez-e-6-hv-bag-s=12"
UID_=e-6; ATAMA a-6 e-6 Kesim '{"40":6}' >/dev/null
k "T7 kaldırılan satıra tüketim → KR110" "$(TESLIM a-6 Kesim '{"40":6}' "$(TUK 's-deri~d-deri-yok@b-40' h-deri r-siyah null -1.2 0.2 Kesim)")" "KR110"
k "T7b kaldırılan satır kapsar: deri tüketilmeden teslim geçer (KR096 / KR098 eksik saymaz), deri hareketi yok" "$(TESLIM a-6 Kesim '{"40":6}' "$(MAM 40 6)")/$(P "select count(*) from public.stk_hareket where uretim_id = 'e-6' and varyant_id like 'hv-deri%'")" "/0"
# Bozma: e-1'in sabit reçetesinde deri satırı tetikleyici devre dışıyken "kaldırıldı" yapılır (yedekten geri yükleme / elle müdahale)
UID_=e-1; ATAMA a-1k e-1 Kesim '{"40":1}' >/dev/null 2>&1   # (aşım sürüyor: verilmez — yalnız bozma için gerek yok)
k "T8 sabit reçeteye kapısız 'yok' satırı yazılamaz (yönetici yolu) → KR108" "$(pg "update public.uretim set recete_sabit = jsonb_set(recete_sabit, '{0,durum}', '\"yok\"') where id = 'e-4'")" "KR108"
Q -c "set session_replication_role = replica" -c "update public.uretim set recete_sabit = (select jsonb_agg(case when s ->> 'hammaddeUrunId' = 'h-deri' then s || '{\"durum\":\"yok\"}' else s end) from jsonb_array_elements(recete_sabit) s) where id = 'e-4'" >/dev/null
UID_=e-4; I1=$(iz)
k "T9 tetikleyiciler atlatılıp 'yok' yazılmış sabit reçeteyle tüketimsiz teslim → KR109 (özet tutmuyor), hiçbir şey yazılmadı" "$(TESLIM a-4 Kesim '{"40":8}' "$(MAM 40 8)")/$([ "$(iz)" = "$I1" ] && echo aynı || echo DEĞİŞTİ)" "KR109/aynı"
k "T10 bozuk sabit reçeteli emre iş verilmez → KR109" "$(ATAMA a-4z e-4 Saya '{"40":1}')" "KR109"
k "T11 bozuk emrin güncellenmesi de → KR109" "$(ali "select public.srec_emir_guncelle('e-4', 'a', 'b')")" "KR109"
# İçerik özeti (hızlı denetim) silinse de bozma yakalanır: satır özetine (srec_ozet) düşer
IO4=$(P "select recete_sabit_bilgi ->> 'icerikOzet' from public.uretim where id = 'e-4'")
Q -c "set session_replication_role = replica" -c "update public.uretim set recete_sabit_bilgi = recete_sabit_bilgi - 'icerikOzet' where id = 'e-4'" >/dev/null
k "T11b içerik özeti de silinmiş bozuk emre iş verilmez → KR109 (satır özetiyle)" "$([ ${#IO4} = 64 ] && echo var)/$(ATAMA a-4z e-4 Saya '{"40":1}')" "var/KR109"
Q -c "set session_replication_role = replica" -c "update public.uretim set recete_sabit_bilgi = recete_sabit_bilgi || jsonb_build_object('icerikOzet', '$IO4') where id = 'e-4'" >/dev/null
Q -c "set session_replication_role = replica" -c "update public.uretim set recete_sabit = (select jsonb_agg(case when s ->> 'hammaddeUrunId' = 'h-deri' then s || '{\"durum\":\"etkin\"}' else s end) from jsonb_array_elements(recete_sabit) s) where id = 'e-4'" >/dev/null
k "T12 onarılınca (özet tutar) teslim doğru tüketimle geçer" "$(TESLIM a-4 Kesim '{"40":8}' "$(TUK s-deri@b-40 h-deri r-siyah null -1.6 0.2 Kesim)")" ""
k "T12b elle verilen bağcık (anahtar h-bag|r-siyah|o-100, 16) tek satırda tüketilir; reçeteden hesap (2×8) yerine elle verilen" "$(TESLIM a-4s Saya '{"40":8}' "$(TUK s-bag40@b-40 h-bag r-siyah '"o-100"' -16 2 Saya)")/$(P "select sum(miktar)::float from public.stk_hareket where uretim_id = 'e-4' and varyant_id = 'hv-bag-s'")" "/-16"
UID_=u-eski; ATAMA a-eski u-eski Kesim '{"40":5}' >/dev/null
k "T13 ESKİ emir R17 yolunda: ürün reçetesi kimliğiyle teslim geçer" "$(TESLIM a-eski Kesim '{"40":5}' "$(TUK s-deri h-deri r-siyah null -1 0.2 Kesim)")" ""
k "T14 ESKİ emre sabit reçete satır kimliğiyle tüketim → KR084 (R17 aynen)" "$(ATAMA a-eski2 u-eski Saya '{"40":5}' >/dev/null; TESLIM a-eski2 Saya '{"40":5}' "$(TUK s-bag40@b-40 h-bag r-siyah '"o-100"' -10 2 Saya)")" "KR084"

echo "— O · eski yol: korunan kayıtlar kapısız yazılamaz"
k "O1 sipariş satırının kalem bağı kaldırılamaz → KR108" "$(SK sk-41 "jsonb_build_object('ek', k.ek - 'srecKalemId')")" "KR108"
k "O2 bağlı satır eski planlamaya giremez → KR108" "$(SK sk-41 "'{\"planlama\":{\"referansNo\":\"X\"}}'")" "KR108"
k "O3 bağlı satırın bedeni / rengi değişmez → KR108" "$(SK sk-41 "jsonb_build_object('beden', '40', 'ek', k.ek || '{\"olcuId\":\"b-40\"}')")" "KR108"
k "O4 bağlı satır silinmez → KR108" "$(ALT siparis_kalemleri - sk-41)" "KR108"
k "O5 yeni satır kalem bağıyla eski yoldan eklenemez → KR108" "$(ALT siparis_kalemleri "{\"id\":\"sk-yeni\",\"siparis_id\":\"sp-1\",\"urun_id\":\"m-a\",\"renk\":\"Siyah\",\"beden\":\"41\",\"miktar\":1,\"ek\":{\"renkId\":\"r-siyah\",\"olcuId\":\"b-41\",\"srecKalemId\":\"$K1\"}}")" "KR108"
k "O6 bağlı satır bütün alanlarıyla (aynı ek) yeniden yazılır (istemci kaydı, upsert) — geçer" "$(ALT siparis_kalemleri "$(P "select (to_jsonb(k) - 'olusturma')::text from public.siparis_kalemleri k where id = 'sk-41'")")" ""
k "O7 eski satır (sk-eski) eski yoldan serbestçe değişir" "$(SK sk-eski "'{\"miktar\":8,\"planlama\":{\"referansNo\":\"ESKI\"}}'")" ""
k "O8 sabit emrin ürünü (mevcut koruma KR052 önce) / rengi / bedenleri / reçetesi eski yoldan değişmez; silinmez → KR108" "$(ali "update public.uretim set urun_id = 'h-deri' where id = 'e-1'")/$(ali "update public.uretim set beden_miktarlari = '[{\"beden\":\"40\",\"miktar\":99}]' where id = 'e-1'")/$(ali "update public.uretim set ek = ek || '{\"renkId\":\"r-kahve\"}' where id = 'e-1'")/$(ali "update public.uretim set recete_sabit = '[]' where id = 'e-1'")/$(ali "delete from public.uretim where id = 'e-1'")" "KR052/KR108/KR108/KR108/KR108"
k "O9 sabit emrin notu / termini eski yoldan değişir" "$(ali "update public.uretim set not_metni = 'not', termin = '2026-12-20' where id = 'e-1'")" ""
k "O10 eski yoldan sabit reçeteli emir açılamaz → KR108" "$(ali "insert into public.uretim (id, siparis_no, urun_id, renk, beden_miktarlari, ek, recete_sabit, recete_sabit_bilgi) values ('e-sahte', 'S-1', 'm-a', 'Siyah', '[{\"beden\":\"40\",\"miktar\":1}]', '{\"renkId\":\"r-siyah\",\"olcuIdleri\":{\"40\":\"b-40\"}}', '[]', '{\"ozet\":\"x\"}')")" "KR108"
k "O11 eski emre sabit reçete yazılamaz → KR108" "$(ali "update public.uretim set recete_sabit = '[]' where id = 'u-eski'")" "KR108"
k "O12 sabit emrin rezervasyonu: miktar değişmez / silinmez → KR108; tüketim düşümü geçer" "$(ali "update public.stok_rezervasyonlari set miktar = 1 where id = 'srez-e-1-hv-deri-s'")/$(ali "delete from public.stok_rezervasyonlari where id = 'srez-e-1-hv-deri-s'")/$(ali "update public.stok_rezervasyonlari set tuketilen = 2.4 where id = 'srez-e-1-hv-deri-s'")" "KR108/KR108/"
k "O13 sabit emir adına eski yoldan rezervasyon açılamaz → KR108" "$(ali "insert into public.stok_rezervasyonlari (id, siparis_id, miktar, urun_id, uretim_no) values ('rz-x', 'sp-1', 5, 'h-deri', 'URT-e-1')")" "KR108"
k "O14 eski emir adına eski yoldan rezervasyon açılır" "$(ali "insert into public.stok_rezervasyonlari (id, siparis_id, miktar, urun_id, uretim_no) values ('rz-eski', 'sp-1', 5, 'h-deri', 'ESKI-1')")" ""
k "O15 bağ / kalem tablosuna yönetici kapısız yazma → KR108; istemci doğrudan → yetki yok" "$(pg "update public.uretim_siparis_bag set miktar = 1")/$(pg "delete from public.srec_kalem where id = '$K3C'")/$(ali "update public.uretim_siparis_bag set miktar = 1")" "KR108/KR108/permission denied"
k "O16 eski emir: iş verme ve güncelleme işlevi eski kayda uygulanmaz (KR106)" "$(ATAMA a-eski3 u-eski Saya '{"40":5}')/$(ali "select public.srec_emir_guncelle('u-eski', 'a', 'b')")/$(ali "select public.srec_emir_iptal('u-eski')")" "/KR106/KR106"
k "O17 eski kayıtlar yeni yapıya alınmadı (eski satır, eski emir)" "$(P "select (select count(*) from public.siparis_kalemleri where id = 'sk-eski' and ek ? 'srecKalemId') || '/' || (select count(*) from public.uretim where id = 'u-eski' and (recete_sabit is not null or recete_sabit_bilgi is not null)) || '/' || (select count(*) from public.uretim_siparis_bag b join public.uretim u on u.id = b.emir_id where u.recete_sabit is null)")" "0/0/0"

echo "— B · O19 kalem birleştirme"
k "B1 aynı sonuçlu iki kalem birleşir; kaynak kalem ve satırı korunur" "$(ali "select public.srec_kalem_birlestir('$K3A', '$K3B')")/$(P "select birlesti_hedef from public.srec_kalem where id = '$K3B'")/$(P "select ek ->> 'srecKalemId' from public.siparis_kalemleri where id = 'sk3-b'")" "/$K3A/$K3B"
k "B2 birleşmeden önceki bağlar kendi kalem + beden kimliğiyle durur (e-d1, e-d2)" "$(P "select string_agg(emir_id || ':' || case kalem_id when '$K3A' then 'A' when '$K3B' then 'B' end, ',' order by emir_id, kalem_id) from public.uretim_siparis_bag where emir_id like 'e-d%'")" "e-d1:A,e-d1:B,e-d2:A,e-d2:B"
k "B3 kök toplamı: A 5 + B 3 = 8, bağlı 4 → 4 daha bağlanır, 5 → KR112" "$(EMIR ist-b5 e-b5 '{"b-40":5}' '[{"kalemId":"K3B","olcuId":"b-40","miktar":5}]')/$(EMIR ist-b4 e-b4 '{"b-40":4}' '[{"kalemId":"K3B","olcuId":"b-40","miktar":4}]')/$(bagt $K3A b-40)" "KR112//8"
ali "select public.srec_degisiklik_yaz('sp-3', '$K3C', 'd-c', '{\"id\":\"d-c\",\"islem\":\"degistir\",\"hedefSatirId\":\"s-bag40\",\"varyantId\":\"hv-bag-k\"}'::jsonb)" >/dev/null
k "B4 taslak varken birleştirme → KR112" "$(ali "select public.srec_kalem_birlestir('$K3A', '$K3C')")" "KR112"
ali "select public.srec_siparis_onayla('sp-3', '$(alid "select public.srec_siparis_onizleme('sp-3', true) ->> 'ozet'")')" >/dev/null
k "B5 farklı sonuç reçeteli kalemler birleşmez → KR112" "$(ali "select public.srec_kalem_birlestir('$K3A', '$K3C')")" "KR112"
k "B6 bağ iptali / kalem iptali tekrarı değişiklik yapmaz" "$(alid "select (public.srec_bag_iptal((select id from public.uretim_siparis_bag where emir_id = 'e-b4')) ->> 'degisen') || (public.srec_bag_iptal((select id from public.uretim_siparis_bag where emir_id = 'e-b4')) ->> 'degisen')")/$(alid "select (public.srec_kalem_iptal('$K3C') ->> 'degisen') || (public.srec_kalem_iptal('$K3C') ->> 'degisen')")" "truefalse/truefalse"
k "B7 bağı iptal edilen başlamamış emre iş verilmez (bağsız beden) → KR107" "$(ATAMA a-b4 e-b4 Kesim '{"40":4}')" "KR107"

echo "SONUÇ: $gecen geçti, $kalan kaldı"
[ $kalan -eq 0 ]
