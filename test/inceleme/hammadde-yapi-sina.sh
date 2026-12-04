#!/usr/bin/env bash
# 156 HAMMADDE RENK / ÖLÇÜ KULLANIMI — sunucu sınaması (4 Aralık, 2. sürüm). Yalnız yerel PostgreSQL. Şablon: b17_156 (= b12_vosyr17 + 156).
# Varyant ve kart yazmaları oturum bilgisiyle (auth.jwt() dolu); reçete kaydı, kart değiştirme işlevi ve renk adı değişikliği oturum açmış
# kullanıcı rolüyle (gerçek yol, RLS dahil). SQL Editor yolu (auth.jwt() boş) ayrıca sınanır.
# Bölümler: V varyant · K kart alanı · U kullanım kilidi · B bayat cihaz · R reçete satırı · P korunan eski satır (kesin ayrım) ·
#           A ad değişikliği (156 kararı adla değişmez) · T temel katmanlar (Paket Y / R17 — 156 dışı, bilgi için).
cd "$(dirname "$0")/../.."; DB=hy_sina; SABLON=${1:-b17_156}; gecen=0; kalan=0
psql -X -q -d postgres -c "drop database if exists $DB" -c "create database $DB template $SABLON" 2>/dev/null
Q() { psql -X -q -At -v ON_ERROR_STOP=1 -d $DB "$@"; }
k() { if [ "$2" = "$3" ]; then gecen=$((gecen + 1)); echo "  ✓ $1"; else kalan=$((kalan + 1)); echo "  ✗ KALDI $1 — görülen [$2] · beklenen [$3]"; fi; }
bilgi() { echo "  · $1: $2"; }
JW="select set_config('request.jwt.claims', '{\"role\":\"authenticated\",\"email\":\"ali@atolye.local\"}', true), set_config('request.headers', '{\"x-atolye-surum\":\"1.744.116\"}', true)"
kod() { grep '^ERROR' | sed 's/^ERROR: *//' | grep -o 'KR[0-9]*' | head -1; }
J() { Q -c "begin" -c "$JW" -c "$1" -c "commit" 2>&1 | kod; }          # oturumlu yazma (tetikleyiciler devrede)
ali() { Q -c "begin" -c "$JW" -c "set local role authenticated" -c "$1" -c "commit" 2>&1 | kod; }
ali_tam() { Q -c "begin" -c "$JW" -c "set local role authenticated" -c "$1" -c "commit" 2>&1 | grep '^ERROR' | sed 's/^ERROR: *//' | head -1 | cut -c1-160; }
ham() { Q -c "begin" -c "$1" -c "commit" 2>&1 | kod; }                 # SQL Editor (auth.jwt() boş)
rep() { Q -c "set session_replication_role = replica" "$@" >/dev/null; }   # fikstür (tetikleyicisiz)
alan() { Q -c "select coalesce(renk_kullanimi, '∅') || '/' || coalesce(olcu_kullanimi, '∅') from public.urunler where id = '$1'"; }
# Kart değiştirme işlevi: D kart eskiRenk eskiOlcu yeniRenk yeniOlcu (boş = belirlenmemiş)
D() { ali "select public.hy_kart_kullanim_degistir('$1', '$2', '$3', '$4', '$5')"; }
Q -q <<'SQL'
set session_replication_role = replica;
-- r-std: adı "Standart" olan GERÇEK renk kaydı (canlıda eski ürünlerde var). o-std: adı "Standart" olan gerçek Beden kaydı.
update public.tanimlar set veri = jsonb_set(jsonb_set(veri, '{renkler}', (veri -> 'renkler') || '[{"ad":"Standart","id":"r-std"},{"ad":"Kırmızı","id":"r-kir"}]'), '{girisAktifMi}', 'false') where id = 'tekil';
insert into public.stk_renk (id, ad, tur) values ('r-std', 'Standart', 'renk'), ('r-kir', 'Kırmızı', 'renk');
insert into public.stk_olcu (id, ad, tur) values ('o-16', '16 cm', 'Boyut'), ('o-std', 'Standart', 'Beden');
insert into public.urunler (id, ad, kategori, olcu_tipi, renk_kullanimi, olcu_kullanimi) values
 ('h-rs', 'SÜNGER', 'Hammadde', 'Beden', 'renksiz', 'olcusuz'), ('h-rb', 'ASTAR', 'Hammadde', 'Beden', 'renkli', 'beden'),
 ('h-ry', 'BAĞCIK', 'Hammadde', 'Boyut', 'renkli', 'boyut'), ('h-es', 'ESKİ', 'Hammadde', 'Beden', null, null),
 ('h-bos', 'YENİ BOŞ', 'Hammadde', 'Beden', null, null), ('h-kul', 'KULLANILAN', 'Hammadde', 'Beden', 'renksiz', 'olcusuz'),
 ('h-st', 'BAYAT', 'Hammadde', 'Beden', 'renksiz', 'olcusuz'), ('h-ad', 'AD SINAMA', 'Hammadde', 'Beden', 'renkli', 'olcusuz'),
 ('h-adz', 'AD SINAMA RENKSİZ', 'Hammadde', 'Beden', 'renksiz', 'olcusuz'),
 ('m-1', 'MODEL', 'Mamul', 'Beden', null, null), ('m-2', 'MODEL 2', 'Mamul', 'Beden', null, null);
insert into public.stk_varyant (id, urun_id, renk_id, olcu_id, aktif) values
 ('v-bos', 'h-bos', null, null, true), ('v-kul', 'h-kul', null, null, true), ('v-m1', 'm-1', 'r-siyah', 'b-40', true),
 ('v-ad', 'h-ad', 'r-std', null, true), ('v-adz', 'h-adz', null, null, true);
SQL
echo "hammadde-yapi-sina · şablon $SABLON"
echo "— V · Varyant (stk_varyant tetikleyicisi; yalnız kimlik + kaydın türü)"
V() { J "insert into public.stk_varyant (id, urun_id, renk_id, olcu_id) values ('$1', '$2', $3, $4)"; }
k "V1 renksiz+ölçüsüz kartta renksiz/ölçüsüz varyant: kabul" "$(V va1 h-rs null null)" ""
k "V2 renksiz kartta renkli varyant: KR120" "$(V va2 h-rs "'r-siyah'" null)" "KR120"
k "V2b renksiz kartta adı 'Standart' olan GERÇEK renk kaydı: KR120 (kimlik var = renkli)" "$(V va2b h-rs "'r-std'" null)" "KR120"
k "V3 ölçüsüz kartta ölçülü varyant: KR120" "$(V va3 h-rs null "'b-40'")" "KR120"
k "V4 renkli+beden kartta Siyah/40: kabul" "$(V va4 h-rb "'r-siyah'" "'b-40'")" ""
k "V5 renkli kartta renksiz varyant: KR120" "$(V va5 h-rb null "'b-41'")" "KR120"
k "V6 renkli kartta adı 'Standart' olan GERÇEK renk kaydı: kabul (ad yasağı yok)" "$(V va6 h-rb "'r-std'" "'b-41'")" ""
k "V7 beden kartında Boyut ölçüsü: KR120" "$(V va7 h-rb "'r-siyah'" "'o-16'")" "KR120"
k "V8 beden kartında ölçüsüz varyant: KR120" "$(V va8 h-rb "'r-siyah'" null)" "KR120"
k "V9 beden kartında adı 'Standart' olan GERÇEK Beden kaydı: kabul (ad yasağı yok)" "$(V va9 h-rb "'r-siyah'" "'o-std'")" ""
k "V10 boyut kartında Boyut ölçüsü: kabul" "$(V va10 h-ry "'r-siyah'" "'o-16'")" ""
k "V11 boyut kartında Beden ölçüsü (adı 'Standart' olan Beden kaydı dahil): KR120" "$(V va11 h-ry "'r-siyah'" "'b-40'")|$(V va11b h-ry "'r-siyah'" "'o-std'")" "KR120|KR120"
k "V12 belirlenmemiş (eski) kartta her şey bugünkü gibi: kabul" "$(V va12 h-es null null)$(V va13 h-es "'r-siyah'" "'o-16'")" ""
k "V13 mamul kapsam dışı: kabul" "$(V va14 m-1 "'r-vizon'" "'b-41'")" ""
k "V14 var olan varyantın rengini aykırı değere çevirmek (UPDATE): KR120" "$(J "update public.stk_varyant set renk_id = 'r-siyah' where id = 'va1'")" "KR120"
k "V15 SQL Editor (oturumsuz) yolu denetlenmez" "$(ham "insert into public.stk_varyant (id, urun_id, renk_id, olcu_id) values ('va15', 'h-rs', 'r-siyah', null)")" ""
rep -c "delete from public.stk_varyant where id = 'va15'"
k "V16 fiş yolu (stk_varyant_coz): renksiz karta renkli giriş: KR120" "$(J "select public.stk_varyant_coz('h-rs', 'r-siyah', 'Siyah', null, null)")" "KR120"

echo "— K · Kart alanı: yalnız hy_kart_kullanim_degistir ile (oturum açmış kullanıcı, RLS dahil)"
k "K1 yeni kart değerlerle açılır (INSERT): kabul" "$(J "insert into public.urunler (id, ad, kategori, renk_kullanimi, olcu_kullanimi) values ('h-yeni', 'YENİ', 'Hammadde', 'renkli', 'beden')")|$(alan h-yeni)" "|renkli/beden"
k "K2 belirlenmemiş kart, varyantları uyuyor: işlevle belirlenir" "$(D h-bos '' '' renksiz olcusuz)|$(alan h-bos)" "|renksiz/olcusuz"
k "K3 belirlenmemiş kart, varyantları uymuyor: KR122, değişmez" "$(D h-es '' '' renkli beden)|$(alan h-es)" "KR122|∅/∅"
k "K4 olağan UPDATE ile belirlenmemiş karta değer yazılamaz (sessizce yok sayılır, öteki alan kaydedilir)" "$(J "update public.urunler set renk_kullanimi = 'renksiz', olcu_kullanimi = 'olcusuz', birim = 'adet' where id = 'h-es'")|$(alan h-es)|$(Q -c "select birim from public.urunler where id = 'h-es'")" "|∅/∅|adet"
k "K5 kullanılmamış kartta düzeltme, varyant uymuyor (renksiz → renkli): KR122" "$(D h-bos renksiz olcusuz renkli olcusuz)|$(alan h-bos)" "KR122|renksiz/olcusuz"
rep -c "delete from public.stk_varyant where id = 'v-bos'"
k "K6 kullanılmamış, varyantsız kartta düzeltme: kabul" "$(D h-bos renksiz olcusuz renkli beden)|$(alan h-bos)" "|renkli/beden"
k "K7 mamulde işlev reddeder (KR125); olağan yazmada alan tutulmaz" "$(D m-1 '' '' renksiz olcusuz)|$(J "update public.urunler set renk_kullanimi = 'renksiz' where id = 'm-1'")|$(alan m-1)" "KR125||∅/∅"
k "K8 belirlenmiş değer boşaltılamaz: KR125" "$(D h-bos renkli beden '' '')|$(alan h-bos)" "KR125|renkli/beden"
k "K9 geçersiz değer: kısıt (kayıt değişmez)" "$(D h-es '' '' karisik olcusuz >/dev/null; alan h-es)" "∅/∅"
k "K10 SQL Editor yolu: elle düzeltme serbest (yönetici)" "$(ham "update public.urunler set olcu_kullanimi = 'beden' where id = 'h-es'")|$(alan h-es)" "|∅/beden"
rep -c "update public.urunler set olcu_kullanimi = null where id = 'h-es'"

echo "— U · Kullanım kilidi: her kullanım türü tek başına KR121 (h-kul: renksiz/ölçüsüz, varyant v-kul; düzeltme isteği: ölçüsüz → ölçüsüz, renksiz kalır — yalnız kilit sınanır)"
# Her adımda kullanım EKLENİR, sınanır, KALDIRILIR. Varyant v-kul renksiz/ölçüsüz: hedef 'renksiz/beden' varyanta uymaz (KR122) — kilit önce gelmeli.
U() { D h-kul renksiz olcusuz renksiz beden; }
k "U0 hiç kullanım yok: kilit yok (varyant uymadığı için KR122)" "$(U)" "KR122"
rep -c "insert into public.stk_fis (id, tur) values ('f-1', 'Giriş')" -c "insert into public.stk_hareket (id, fis_id, varyant_id, urun_id, miktar, kaynak) values ('hk-1', 'f-1', 'v-kul', 'h-kul', 5, 'Giriş')"
k "U1 stok hareketi: KR121" "$(U)|$(alan h-kul)" "KR121|renksiz/olcusuz"
rep -c "update public.stk_hareket set iptal = true where id = 'hk-1'"
k "U2 iptal edilmiş hareket kullanım sayılmaz" "$(U)" "KR122"
rep -c "insert into public.stok_rezervasyonlari (id, urun_id, renk, beden, miktar) values ('rz-1', 'h-kul', 'Standart', 'Standart', 1)"
k "U3 stok rezervasyonu: KR121" "$(U)" "KR121"
# Yalnız GERÇEKTEN BEKLEYEN rezervasyon kilitler (158 canlı: hepsi yetimdi). rz-1 üretim numarasız + kalan 1 → yukarıda kilitledi.
rep -c "update public.stok_rezervasyonlari set uretim_no = '90077' where id = 'rz-1'"
k "U3b YETİM rezervasyon (bağlı üretim silinmiş) kilitlemez" "$(U)" "KR122"
rep -c "insert into public.uretim (id, siparis_no) values ('u-rz', '90077')"
k "U3c bağlı üretimi DURAN açık rezervasyon: KR121" "$(U)" "KR121"
rep -c "update public.stok_rezervasyonlari set tuketilen = 1 where id = 'rz-1'"
k "U3d tamamen tüketilmiş (kapanmış) rezervasyon kilitlemez" "$(U)" "KR122"
# EŞLEŞME ANAHTARI: rezervasyon üretime GÖRÜNEN NUMARAYLA bağlı (stok_rezervasyonlari.uretim_no = uretim.siparis_no; 078 planlama
# `uretimNo: u.siparisNo` yazar, 020 gecerliRezervasyonlar aynı numarayla eşler). Rezervasyonda üretim kimliği alanı YOK.
# Geçerli bir rezervasyon, yanındaki yetim satırlar ya da başka sipariş / üretim yüzünden yok sayılmamalı:
rep -c "update public.stok_rezervasyonlari set tuketilen = 0, uretim_no = '90055' where id = 'rz-1'" \
    -c "insert into public.uretim (id, siparis_no) values ('u-b', '90066')" \
    -c "insert into public.stok_rezervasyonlari (id, urun_id, renk, beden, miktar, uretim_no, siparis_id) values ('rz-2', 'h-kul', 'Standart', 'Standart', 2, '90066', 'sip-SILINMIS')"
k "U3e aynı kartta yetim (üretim A silinmiş) + geçerli (üretim B duruyor) rezervasyon: geçerli olan kilitler (KR121)" "$(U)" "KR121"
k "U3f geçerli rezervasyonun SATIŞ siparişi silinmiş olsa da (siparis_id kullanılmaz) üretimi duruyorsa kilitler" "$(Q -c "select public.hy_kart_kullanim_nedeni('h-kul')")" "stok rezervasyonu var"
rep -c "update public.stok_rezervasyonlari set urun_id = 'h-es' where id = 'rz-2'"
k "U3g BAŞKA kartın geçerli rezervasyonu bu kartı kilitlemez (yalnız yetim kaldı)" "$(U)" "KR122"
k "U3h ...ama o kartı kilitler" "$(Q -c "select public.hy_kart_kullanim_nedeni('h-es')")" "stok rezervasyonu var"
rep -c "update public.stok_rezervasyonlari set urun_id = 'h-kul', uretim_no = ' 90066' where id = 'rz-2'"
# BELİRSİZ BAĞ GÜVENLİ YÖNE (kullanıcı, 4 Aralık): uygulama boşluklu numarayı yetim saysa da sunucu bağlı SAYAR (kilitler); 158 bölüm 4 listeler.
k "U3i boşluklu numara (' 90066', üretim 90066 duruyor): belirsiz bağ → KİLİTLER" "$(U)" "KR121"
rep -c "update public.stok_rezervasyonlari set uretim_no = '090066' where id = 'rz-2'"
k "U3k baştaki sıfır ('090066'): belirsiz bağ → kilitler" "$(U)" "KR121"
rep -c "update public.stok_rezervasyonlari set uretim_no = 'u-b' where id = 'rz-2'"
k "U3l numara bir üretimin KİMLİĞİNE eşit ('u-b'): belirsiz bağ → kilitler" "$(U)" "KR121"
rep -c "insert into public.uretim (id, siparis_no) values ('u-h', 'Ab-7')" -c "update public.stok_rezervasyonlari set uretim_no = 'ab-7' where id = 'rz-2'"
k "U3o büyük / küçük harf farkı ('ab-7', üretim 'Ab-7' duruyor): belirsiz bağ → kilitler" "$(U)" "KR121"
rep -c "delete from public.uretim where id = 'u-h'"
rep -c "update public.stok_rezervasyonlari set uretim_no = '   ' where id = 'rz-2'"
k "U3m numara yalnız boşluk: numarasız sayılır → kilitler" "$(U)" "KR121"
rep -c "update public.stok_rezervasyonlari set uretim_no = '90099' where id = 'rz-2'"
k "U3n hiçbir biçimde üretime bağlanmayan numara: yetim → kilitlemez" "$(U)" "KR122"
rep -c "update public.stok_rezervasyonlari set uretim_no = '90055' where id = 'rz-2'" -c "insert into public.uretim (id, siparis_no) values ('u-c', '90055')"
k "U3j numara yeniden kullanılırsa (silinen üretimin numarası başka üretimde) rezervasyon GEÇERLİ sayılır — güvenli yön: kilitler" "$(U)" "KR121"
rep -c "delete from public.stok_rezervasyonlari where id = 'rz-2'" -c "delete from public.uretim where id in ('u-b', 'u-c')" -c "update public.stok_rezervasyonlari set tuketilen = 1 where id = 'rz-1'"
rep -c "delete from public.uretim where id = 'u-rz'"
rep -c "delete from public.stok_rezervasyonlari where id = 'rz-1'" -c "update public.urunler set recete = '[{\"id\":\"x\",\"hammaddeUrunId\":\"h-kul\",\"renk\":\"Standart\",\"beden\":\"Standart\"}]' where id = 'm-2'"
k "U4 bir reçetede hammadde: KR121" "$(U)" "KR121"
rep -c "update public.urunler set recete = '[]' where id = 'm-2'" -c "insert into public.uretim (id, siparis_no) values ('u-1', '90001')" \
    -c "insert into public.uretim_atamalari (id, uretim_id, proses, tamamlandi_mi, ek) values ('at-1', 'u-1', 'Kesim', false, '{\"verilenHammaddeler\":{\"h-kul|Standart|Standart\":{\"urunId\":\"h-kul\",\"renk\":\"Standart\",\"beden\":\"Standart\",\"verilen\":3}}}')"
k "U5 açık üretim işinde VERİLEN malzeme (ek.verilenHammaddeler anahtarı): KR121" "$(U)" "KR121"
rep -c "update public.uretim_atamalari set ek = '{\"verilenHammaddeler\":{\"eski-anahtar\":{\"urunId\":\"h-kul\",\"verilen\":3}}}' where id = 'at-1'"
k "U6 verilen malzeme yalnız değerdeki urunId ile: KR121" "$(U)" "KR121"
rep -c "update public.uretim_atamalari set ek = '{}', tamir_hammaddeler = '[\"h-kul\"]', tamir_mi = true where id = 'at-1'"
k "U7 tamir işinde seçilen hammadde (tamir_hammaddeler): KR121" "$(U)" "KR121"
rep -c "update public.uretim_atamalari set tamir_hammaddeler = '[]', tamir_mi = false where id = 'at-1'" \
    -c "insert into public.siparisler (id, siparis_no, tip, ambalaj) values ('s-1', 'S-1', 'Satış', '{\"urunId\":\"h-kul\",\"renk\":\"Standart\"}')"
k "U8 sipariş ambalaj tercihi (eski biçim { urunId }): KR121" "$(U)" "KR121"
rep -c "update public.siparisler set ambalaj = '{\"renk\":\"Siyah\"}' where id = 's-1'" \
    -c "insert into public.siparis_kalemleri (id, siparis_id, ambalaj) values ('sk-1', 's-1', '{\"pelur\":{\"urunId\":\"h-kul\",\"renk\":\"Beyaz\"}}')"
k "U9 sipariş KALEMİ ambalaj tercihi (iç içe — Kutu/Pelur/Koli biçimi): KR121" "$(U)" "KR121"
rep -c "update public.siparis_kalemleri set ambalaj = null where id = 'sk-1'" -c "update public.uretim set ambalaj = '{\"koli\":{\"urunId\":\"h-kul\"}}' where id = 'u-1'"
k "U10 üretim ambalaj tercihi: KR121" "$(U)" "KR121"
rep -c "update public.uretim set ambalaj = '{\"renk\":\"Siyah\"}' where id = 'u-1'"
k "U11 ambalaj tercihi yalnız renk (bugünkü biçim, kart kimliği yok): kilit yok" "$(U)" "KR122"
k "U12 iletide neden yazılır" "$(rep -c "update public.uretim set ambalaj = '{\"urunId\":\"h-kul\"}' where id = 'u-1'"; ali_tam "select public.hy_kart_kullanim_degistir('h-kul', 'renksiz', 'olcusuz', 'renksiz', 'beden')" | grep -o 'ambalaj tercihinde')" "ambalaj tercihinde"
rep -c "update public.uretim set ambalaj = null where id = 'u-1'"

echo "— B · Bayat / eski cihaz (h-st: cihaz 1 'renksiz/ölçüsüz' gördü; cihaz 2 işlevle 'renkli/beden' yaptı)"
k "B0 cihaz 2 düzeltir (kullanılmamış, varyantsız)" "$(D h-st renksiz olcusuz renkli beden)|$(alan h-st)" "|renkli/beden"
k "B1 cihaz 1 ESKİ DOLU değeri + başka alan değişikliği (UPDATE): yapı değişmez, öteki alan kaydedilir" "$(J "update public.urunler set renk_kullanimi = 'renksiz', olcu_kullanimi = 'olcusuz', birim = 'metre' where id = 'h-st'")|$(alan h-st)|$(Q -c "select birim from public.urunler where id = 'h-st'")" "|renkli/beden|metre"
k "B2 cihaz 1 toplu yazma (insert … on conflict do update, eski dolu değerlerle): yapı değişmez" "$(J "insert into public.urunler (id, ad, kategori, renk_kullanimi, olcu_kullanimi) values ('h-st', 'BAYAT 2', 'Hammadde', 'renksiz', 'olcusuz') on conflict (id) do update set ad = excluded.ad, renk_kullanimi = excluded.renk_kullanimi, olcu_kullanimi = excluded.olcu_kullanimi")|$(alan h-st)|$(Q -c "select ad from public.urunler where id = 'h-st'")" "|renkli/beden|BAYAT 2"
k "B3 aynı yazma oturum açmış kullanıcı rolüyle (RLS yolu): yapı değişmez" "$(ali "update public.urunler set renk_kullanimi = 'renksiz', olcu_kullanimi = 'olcusuz' where id = 'h-st'")|$(alan h-st)" "|renkli/beden"
k "B4 cihaz 1 alanı BOŞ gönderir: değer korunur" "$(J "update public.urunler set renk_kullanimi = null, olcu_kullanimi = null where id = 'h-st'")|$(alan h-st)" "|renkli/beden"
k "B5 yeni alanı bilmeyen istemci (alanlar yok): değer korunur" "$(J "insert into public.urunler (id, ad, kategori) values ('h-st', 'BAYAT 3', 'Hammadde') on conflict (id) do update set ad = excluded.ad")|$(alan h-st)" "|renkli/beden"
k "B6 cihaz 1 işlevle eski görüşüyle geri çevirmek ister: KR124, değişmez" "$(D h-st renksiz olcusuz renksiz olcusuz)|$(alan h-st)" "KR124|renkli/beden"
k "B7 cihaz 1 belirlenmemiş sanır (eski boş görüş): KR124" "$(D h-st '' '' renksiz olcusuz)|$(alan h-st)" "KR124|renkli/beden"
k "B8 işaret sızmaz: işlevden sonra aynı işlemde olağan UPDATE alanı değiştiremez" "$(ali "select public.hy_kart_kullanim_degistir('h-st', 'renkli', 'beden', 'renkli', 'boyut'); update public.urunler set olcu_kullanimi = 'olcusuz' where id = 'h-st'")|$(alan h-st)" "|renkli/boyut"
k "B9 başka kartın işareti bu kartı açmaz (işaret kart kimliğine bağlı)" "$(ali "select set_config('hy.kart_degistir', 'h-bos', true); update public.urunler set olcu_kullanimi = 'olcusuz' where id = 'h-st'")|$(alan h-st)" "|renkli/boyut"
bilgi "B9 notu" "istemci set_config çağıramaz (PostgREST yalnız public şemadaki işlevleri açar); sınama yine de işaretin başka karta geçmediğini gösterir"

echo "— R · Reçete satırı (oturum açmış kullanıcı; R17 rct_recete_koru + rct_recete_koru_hy)"
RS() { echo "{\"id\":\"$1\",\"proses\":\"Kesim\",\"hammaddeUrunId\":\"$2\",\"hammaddeAd\":\"X\",\"renk\":\"$3\",$4\"beden\":\"$5\",$6\"mamulRenk\":\"Siyah\",\"mamulRenkId\":\"r-siyah\",\"mamulBeden\":\"Tüm Bedenler\",\"miktar\":1$7}"; }
REC() { ali "update public.urunler set recete = '[$1]'::jsonb where id = 'm-1'"; }
rep -c "update public.urunler set recete = '[]' where id = 'm-1'"
k "R1 renksiz/ölçüsüz hammadde, 'Standart' (kimliksiz = renk verilmedi): kabul" "$(REC "$(RS r1 h-rs Standart '' Standart '')")" ""
k "R2 aynı satır boş adlarla: kabul" "$(REC "$(RS r1 h-rs '' '' '' '')")" ""
k "R3 renksiz hammaddede renk kimlikli satır: KR123" "$(REC "$(RS r1 h-rs Siyah '"renkId":"r-siyah",' Standart '')")" "KR123"
k "R3b renksiz hammaddede adı 'Standart' olan GERÇEK kaydın kimliği: KR123 (kimlik var = renkli)" "$(REC "$(RS r1 h-rs Standart '"renkId":"r-std",' Standart '')")" "KR123"
k "R3c renksiz hammaddede kimliksiz renk adı: KR123" "$(REC "$(RS r1 h-rs Siyah '' Standart '')")" "KR123"
k "R4 ölçüsüz hammaddede ölçü kimlikli satır: KR123" "$(REC "$(RS r1 h-rs Standart '' 40 '"olcuId":"b-40",')")" "KR123"
k "R5 renkli+beden hammadde, Siyah/40 kimlikli: kabul" "$(REC "$(RS r1 h-rb Siyah '"renkId":"r-siyah",' 40 '"olcuId":"b-40",')")" ""
k "R6 renkli hammaddede renk kimliği yok ('Standart' adı): KR123" "$(REC "$(RS r1 h-rb Standart '' 40 '"olcuId":"b-40",')")" "KR123"
k "R7 renkli hammaddede renk adı var, kimlik yok: KR123" "$(REC "$(RS r1 h-rb 'Vizon Yılan' '' 40 '"olcuId":"b-40",')")" "KR123"
k "R8 beden hammaddesinde ölçü kimliği yok: KR123" "$(REC "$(RS r1 h-rb Siyah '"renkId":"r-siyah",' Standart '')")" "KR123"
k "R9 boyut hammaddesinde Beden ölçüsü: R17 önce reddeder (KR062, ölçü grubu) — satır kaydedilmez" "$(REC "$(RS r1 h-ry Siyah '"renkId":"r-siyah",' 40 '"olcuId":"b-40",')")" "KR062"
k "R10 'bu renkte kullanılmaz' satırı (renk boş) renkli hammaddede: kabul" "$(REC "$(RS r1 h-rb '' '' 40 '"olcuId":"b-40",' ',"kullanilmaz":true')")" ""
k "R11 belirlenmemiş hammadde: bugünkü gibi (renk adı, kimlik yok): kabul" "$(REC "$(RS r1 h-es Siyah '' Standart '')")" ""
R12=$(REC "$(RS r1 h-rb Standart '"renkId":"r-std",' Standart '"olcuId":"o-std",')")
bilgi "R12 renkli+beden hammaddede adı 'Standart' olan GERÇEK renk + Beden kayıtları (kimlikli) — 156 kabul eder; sonuç (R17 dahil)" "${R12:-KABUL}"
bilgi "R12 kaydedilen satır" "$(Q -c "select 'renk=' || coalesce(x ->> 'renk', '∅') || ' renkId=' || coalesce(x ->> 'renkId', '∅') || ' beden=' || coalesce(x ->> 'beden', '∅') || ' olcuId=' || coalesce(x ->> 'olcuId', '∅') from public.urunler u, jsonb_array_elements(u.recete) x where u.id = 'm-1'")"

echo "— P · Korunan eski satır: kimlik dolu, eski ve yeni reçetede TEK, miktar dışında her alan aynı (öteki her şey denetlenir)"
# p9: h-rb (renkli+beden) için AYKIRI eski satır (renk kimliği yok, ölçü 'Standart'). p8: kimliksiz aykırı eski satır.
ESKI="$(RS p9 h-rb Standart '' Standart '')"
P() { rep -c "update public.urunler set recete = '[$ESKI]' where id = 'm-1'"; REC "$1"; }
k "P1 aykırı eski satırın YALNIZ miktarı değişir: kabul (korunur)" "$(P "$(echo "$ESKI" | sed 's/"miktar":1/"miktar":2/')")" ""
k "P2 aykırı eski satır aynen + yeni uygun satır eklenir: kabul" "$(P "$ESKI,$(RS p10 h-rb Siyah '"renkId":"r-siyah",' 40 '"olcuId":"b-40",')")" ""
k "P3 eski satırın rengi değişir: KR123" "$(P "$(RS p9 h-rb Bordo '' Standart '')")" "KR123"
k "P4 eski satırın ölçüsü değişir: KR123" "$(P "$(RS p9 h-rb Standart '' Bot '')")" "KR123"
k "P5 eski satırın hammaddesi değişir (aynı kimlik, başka kart): KR123" "$(P "$(RS p9 h-ry Standart '' Standart '')")" "KR123"
k "P6 eski satırın YALNIZ prosesi değişir: KR123 (miktar dışı alan)" "$(P "$(echo "$ESKI" | sed 's/"proses":"Kesim"/"proses":"Dikim"/')")" "KR123"
k "P7 eski satırın YALNIZ mamul rengi değişir: KR123" "$(P "$(echo "$ESKI" | sed 's/"mamulRenk":"Siyah","mamulRenkId":"r-siyah"/"mamulRenk":"Vizon Yılan","mamulRenkId":"r-vizon"/')")" "KR123"
k "P8 eski satır kopyalanır (aynı kimlik iki kez): KR123" "$(P "$ESKI,$ESKI")" "KR123"
k "P9 eski satıra yeni alan eklenir (miktar dışı): KR123" "$(P "$(echo "$ESKI" | sed 's/"miktar":1/"miktar":1,"not":"x"/')")" "KR123"
KIMLIKSIZ="$(RS p8 h-rb Standart '' Standart '' | sed 's/"id":"p8",//')"
k "P10 KİMLİKSİZ aykırı eski satır, yalnız miktar değişir: KR123 (kimliksiz satır korunmaz)" "$(rep -c "update public.urunler set recete = '[$KIMLIKSIZ]' where id = 'm-1'"; REC "$(echo "$KIMLIKSIZ" | sed 's/"miktar":1/"miktar":2/')")" "KR123"
k "P11 eski reçetede aynı kimlik iki kez, yenide biri kalır (miktar aynı): KR123" "$(rep -c "update public.urunler set recete = '[$ESKI,$ESKI]' where id = 'm-1'"; REC "$ESKI")" "KR123"
k "P12 başka satırın kimliği aykırı içerikle alınır (kimlik takası): KR123" "$(rep -c "update public.urunler set recete = '[$(RS p11 h-rb Siyah '"renkId":"r-siyah",' 40 '"olcuId":"b-40",')]' where id = 'm-1'"; REC "$(RS p11 h-rb Standart '' Standart '')")" "KR123"
k "P13 eski aykırı satır silinir, kalan uygun satır: kabul" "$(P "$(RS p10 h-rb Siyah '"renkId":"r-siyah",' 40 '"olcuId":"b-40",')")" ""
k "P14 R17 normalleştirmesi korunan satırı bozmaz (uygun satır yalnız miktar): kabul" "$(rep -c "update public.urunler set recete = '[$(RS p12 h-rb Siyah '"renkId":"r-siyah",' 40 '"olcuId":"b-40",')]' where id = 'm-1'"; REC "$(RS p12 h-rb Siyah '"renkId":"r-siyah",' 40 '"olcuId":"b-40",' | sed 's/"miktar":1/"miktar":3/')")" ""

echo "— A · Ad değişikliği: 156'nın kararı kaydın ADINDAN bağımsız (tanim_renk_ad_degistir, yayındaki tek ad değiştirme yolu)"
# h-ad: renkli, varyantı adı "Standart" olan gerçek kayıt r-std'ye bağlı. m-2 reçetesi: h-ad satırı r-std kimlikli.
rep -c "update public.urunler set recete = '[$(RS a1 h-ad Standart '"renkId":"r-std",' Standart '')]' where id = 'm-2'"
karar() { echo "$(Q -c "select coalesce(public.hy_varyant_uygun('r-std', null, 'renkli', 'olcusuz'), 'uyar') || ',' || coalesce(public.hy_varyant_uygun('r-std', null, 'renksiz', 'olcusuz'), 'uyar')")"; }
ONCE=$(karar)
AD1=$(ali_tam "select public.tanim_renk_ad_degistir('{\"renk_id\":\"r-std\",\"yeni_ad\":\"Naturel\",\"eski_ad\":\"Standart\"}'::jsonb)")
k "A1 adı 'Standart' olan gerçek kaydın adı 'Naturel' yapılır (h-ad satırı kimlikli; sürüklenen satır renkli kartta)" "${AD1:-kabul}|$(Q -c "select string_agg(x ->> 'renk' || '/' || coalesce(x ->> 'renkId', '∅'), ',') from public.urunler u, jsonb_array_elements(u.recete) x where u.id = 'm-2'")" "kabul|Naturel/r-std"
k "A2 varyant kararı ad değişikliğinden önce ve sonra aynı" "$ONCE→$(karar)" "uyar,kart RENKSİZ, varyant bir renk kaydına bağlı→uyar,kart RENKSİZ, varyant bir renk kaydına bağlı"
k "A3 ad değişince aynı kayda yeni varyant (kimlikle) renkli kartta: kabul" "$(J "insert into public.stk_varyant (id, urun_id, renk_id, olcu_id) values ('v-ad2', 'h-ad', 'r-kir', null)")" ""
k "A4 ad değişince reçetede kimlikli satır yeniden kaydedilir (miktar + yeni satır): kabul" "$(ali "update public.urunler set recete = '[$(RS a1 h-ad Naturel '"renkId":"r-std",' Standart '' | sed 's/"miktar":1/"miktar":2/'),$(RS a2 h-ad Kırmızı '"renkId":"r-kir",' Standart '')]'::jsonb where id = 'm-2'")" ""
k "A5 kart işlevi ad değişikliğinden etkilenmez (kullanılmış: KR121 — reçetede)" "$(D h-ad renkli olcusuz renksiz olcusuz)" "KR121"
AD2=$(ali_tam "select public.tanim_renk_ad_degistir('{\"renk_id\":\"r-kir\",\"yeni_ad\":\"Bordo\",\"eski_ad\":\"Kırmızı\"}'::jsonb)")
k "A6 sıradan renk adı değişikliği (Kırmızı → Bordo): kabul, satır kimliği aynı" "${AD2:-kabul}|$(Q -c "select string_agg(x ->> 'renk' || '/' || coalesce(x ->> 'renkId', '∅'), ',' order by x ->> 'id') from public.urunler u, jsonb_array_elements(u.recete) x where u.id = 'm-2'")" "kabul|Naturel/r-std,Bordo/r-kir"
# Renksiz kart: kimliksiz "Standart" satırı (renk verilmedi). Aynı adı taşıyan gerçek kaydın adı değişirse bugünkü sunucu bu satırı da
# "Naturel"e sürükler (rapor 152 Bulgu 1). Alanı belirlenmiş renksiz kartta bu, kartın yapısını bozar: 156 reçete denetimi bunu yakalar.
rep -c "update public.stk_renk set ad = 'Standart' where id = 'r-std'" -c "update public.tanimlar set veri = jsonb_set(veri, '{renkler}', (select jsonb_agg(case when r ->> 'id' = 'r-std' then jsonb_set(r, '{ad}', '\"Standart\"') else r end) from jsonb_array_elements(veri -> 'renkler') r)) where id = 'tekil'" \
    -c "update public.urunler set recete = '[$(RS a3 h-adz Standart '' Standart '')]' where id = 'm-2'"
AD3=$(ali_tam "select public.tanim_renk_ad_degistir('{\"renk_id\":\"r-std\",\"yeni_ad\":\"Naturel\",\"eski_ad\":\"Standart\"}'::jsonb)")
k "A7 renksiz kartın kimliksiz 'Standart' satırını sürükleyecek ad değişikliği: KR123 ile durur, hiçbir şey değişmez" "$(echo "$AD3" | grep -o 'KR123')|$(Q -c "select ad from public.stk_renk where id = 'r-std'")|$(Q -c "select string_agg(x ->> 'renk' || '/' || coalesce(x ->> 'renkId', '∅'), ',') from public.urunler u, jsonb_array_elements(u.recete) x where u.id = 'm-2'")" "KR123|Standart|Standart/∅"
bilgi "A7 notu" "bu bir AD yasağı değil: satır kimliksiz kaldığı hâlde 'Naturel' adını alacaktı (renksiz kartta renk yazılamaz). Belirlenmemiş (eski) kartta bugünkü sürükleme sürer (152 Bulgu 1, ayrı karar)"

echo "— T · Temel katmanlar (156 DIŞI; Paket Y / R17 adla davranır — bilgi, karar maddesi)"
# Renkli kart h-ad, varyantı r-std (adı 'Standart'). Fiş yolu varyant çözücüsü (Paket Y stk_varyant_coz) kimlikle var olan varyantı bulur mu?
T() { Q -c "begin" -c "$JW" -c "select 'SONUC ' || coalesce(public.stk_varyant_coz('h-ad', 'r-std', '$1', null, null)::text, '∅')" -c "rollback" 2>&1 | grep -o 'SONUC .*\|KR[0-9]*' | head -1; }
bilgi "T1 stk_varyant_coz(h-ad, r-std, ad 'Standart') — var olan varyant" "$(T Standart)"
bilgi "T2 aynı kayıt ad 'Naturel' ile" "$(T Naturel)"
bilgi "T3 R17 reçete tüketim çözücüsü (rct_varyant_coz, satır 107-108 / 124-125)" "satırın renk ADI yer tutucuysa renk kimliği DÜŞÜRÜLÜR → renkli kartta adı 'Standart' olan gerçek kayda bağlı satır (R12) tüketimde renksiz varyant arar; renkli kartta renksiz varyant açılamaz (KR120) → beklenen: teslim durur (yanlış stoktan düşmez) — KODDAN OKUNDU, uçtan uca sınanmadı. Karar maddesi: R17'de belirlenmiş kartlar için ad yerine kimlik"
echo "SONUÇ: $gecen geçti, $kalan kaldı"
