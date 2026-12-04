#!/usr/bin/env bash
# 156 HAMMADDE RENK / ÖLÇÜ KULLANIMI — sunucu sınaması (4 Aralık). Yalnız yerel PostgreSQL. Şablon: b17_156 (= b12_vosyr17 + 156).
# Varyant ve kart yazmaları oturum bilgisiyle (auth.jwt() dolu) yönetici bağlantısından; reçete kaydı oturum açmış kullanıcı rolüyle
# (R17 rct_recete_koru gerçek yolu). SQL Editor yolu (auth.jwt() boş) ayrıca sınanır.
cd "$(dirname "$0")/../.."; DB=hy_sina; SABLON=${1:-b17_156}; gecen=0; kalan=0
psql -X -q -d postgres -c "drop database if exists $DB" -c "create database $DB template $SABLON" 2>/dev/null
Q() { psql -X -q -At -v ON_ERROR_STOP=1 -d $DB "$@"; }
k() { if [ "$2" = "$3" ]; then gecen=$((gecen + 1)); echo "  ✓ $1"; else kalan=$((kalan + 1)); echo "  ✗ KALDI $1 — görülen [$2] · beklenen [$3]"; fi; }
JW="select set_config('request.jwt.claims', '{\"role\":\"authenticated\",\"email\":\"ali@atolye.local\"}', true), set_config('request.headers', '{\"x-atolye-surum\":\"1.744.116\"}', true)"
kod() { grep '^ERROR' | sed 's/^ERROR: *//' | grep -o 'KR[0-9]*' | head -1; }
J() { Q -c "begin" -c "$JW" -c "$1" -c "commit" 2>&1 | kod; }          # oturumlu yazma (tetikleyiciler devrede)
ali() { Q -c "begin" -c "$JW" -c "set local role authenticated" -c "$1" -c "commit" 2>&1 | kod; }
ham() { Q -c "begin" -c "$1" -c "commit" 2>&1 | kod; }                 # SQL Editor (auth.jwt() boş)
alan() { Q -c "select coalesce(renk_kullanimi, '∅') || '/' || coalesce(olcu_kullanimi, '∅') from public.urunler where id = '$1'"; }
Q -q <<'SQL'
set session_replication_role = replica;
insert into public.stk_renk (id, ad, tur) values ('r-std', 'Standart', 'renk');
insert into public.stk_olcu (id, ad, tur) values ('o-16', '16 cm', 'Boyut'), ('o-std', 'Standart', 'Beden');
insert into public.urunler (id, ad, kategori, olcu_tipi, renk_kullanimi, olcu_kullanimi) values
 ('h-rs', 'SÜNGER', 'Hammadde', 'Beden', 'renksiz', 'olcusuz'), ('h-rb', 'ASTAR', 'Hammadde', 'Beden', 'renkli', 'beden'),
 ('h-ry', 'BAĞCIK', 'Hammadde', 'Boyut', 'renkli', 'boyut'), ('h-es', 'ESKİ', 'Hammadde', 'Beden', null, null),
 ('h-bos', 'YENİ BOŞ', 'Hammadde', 'Beden', null, null), ('h-kul', 'KULLANILAN', 'Hammadde', 'Beden', null, null),
 ('m-1', 'MODEL', 'Mamul', 'Beden', null, null);
insert into public.stk_varyant (id, urun_id, renk_id, olcu_id, aktif) values
 ('v-bos', 'h-bos', null, null, true), ('v-kul', 'h-kul', null, null, true), ('v-m1', 'm-1', 'r-siyah', 'b-40', true);
SQL
echo "hammadde-yapi-sina · şablon $SABLON"
echo "— V · Varyant (stk_varyant tetikleyicisi)"
V() { J "insert into public.stk_varyant (id, urun_id, renk_id, olcu_id) values ('$1', '$2', $3, $4)"; }
k "V1 renksiz+ölçüsüz kartta renksiz/ölçüsüz varyant: kabul" "$(V va1 h-rs null null)" ""
k "V2 renksiz kartta renkli varyant: KR120" "$(V va2 h-rs "'r-siyah'" null)" "KR120"
k "V3 ölçüsüz kartta ölçülü varyant: KR120" "$(V va3 h-rs null "'b-40'")" "KR120"
k "V4 renkli+beden kartta Siyah/40: kabul" "$(V va4 h-rb "'r-siyah'" "'b-40'")" ""
k "V5 renkli kartta renksiz varyant: KR120" "$(V va5 h-rb null "'b-41'")" "KR120"
k "V6 renkli kartta adı 'Standart' olan renk kaydı: KR120" "$(V va6 h-rb "'r-std'" "'b-41'")" "KR120"
k "V7 beden kartında Boyut ölçüsü: KR120" "$(V va7 h-rb "'r-siyah'" "'o-16'")" "KR120"
k "V8 beden kartında ölçüsüz varyant: KR120" "$(V va8 h-rb "'r-siyah'" null)" "KR120"
k "V9 beden kartında adı 'Standart' olan ölçü kaydı: KR120" "$(V va9 h-rb "'r-siyah'" "'o-std'")" "KR120"
k "V10 boyut kartında Boyut ölçüsü: kabul" "$(V va10 h-ry "'r-siyah'" "'o-16'")" ""
k "V11 boyut kartında Beden ölçüsü: KR120" "$(V va11 h-ry "'r-siyah'" "'b-40'")" "KR120"
k "V12 belirlenmemiş (eski) kartta her şey bugünkü gibi: kabul" "$(V va12 h-es null null)$(V va13 h-es "'r-siyah'" "'o-16'")" ""
k "V13 mamul kapsam dışı: kabul" "$(V va14 m-1 "'r-vizon'" "'b-41'")" ""
k "V14 var olan varyantın rengini aykırı değere çevirmek (UPDATE): KR120" "$(J "update public.stk_varyant set renk_id = 'r-siyah' where id = 'va1'")" "KR120"
k "V15 SQL Editor (oturumsuz) yolu denetlenmez" "$(ham "insert into public.stk_varyant (id, urun_id, renk_id, olcu_id) values ('va15', 'h-rs', 'r-siyah', null)")" ""
Q -c "delete from public.stk_varyant where id = 'va15'" >/dev/null
k "V16 fiş yolu (stk_varyant_coz): renksiz karta renkli giriş: KR120" "$(J "select public.stk_varyant_coz('h-rs', 'r-siyah', 'Siyah', null, null)")" "KR120"
echo "— K · Kart alanı (urunler tetikleyicisi)"
k "K1 yeni kart değerlerle açılır: kabul" "$(J "insert into public.urunler (id, ad, kategori, renk_kullanimi, olcu_kullanimi) values ('h-yeni', 'YENİ', 'Hammadde', 'renkli', 'beden')")|$(alan h-yeni)" "|renkli/beden"
k "K2 belirlenmemiş kart, varyantları uyuyor (renksiz/ölçüsüz): belirlenir" "$(J "update public.urunler set renk_kullanimi = 'renksiz', olcu_kullanimi = 'olcusuz' where id = 'h-bos'")|$(alan h-bos)" "|renksiz/olcusuz"
k "K3 belirlenmemiş kart, varyantları uymuyor: KR122" "$(J "update public.urunler set renk_kullanimi = 'renkli' where id = 'h-es'")|$(alan h-es)" "KR122|∅/∅"
k "K4 kullanılmamış kartta değer düzeltilir (renksiz → renkli, varyantı uymuyor): KR122" "$(J "update public.urunler set renk_kullanimi = 'renkli' where id = 'h-bos'")" "KR122"
Q -c "set session_replication_role = replica" -c "delete from public.stk_varyant where id = 'v-bos'" >/dev/null
k "K5 kullanılmamış, varyantsız kartta değer düzeltilir: kabul" "$(J "update public.urunler set renk_kullanimi = 'renkli', olcu_kullanimi = 'beden' where id = 'h-bos'")|$(alan h-bos)" "|renkli/beden"
J "update public.urunler set renk_kullanimi = 'renksiz', olcu_kullanimi = 'olcusuz' where id = 'h-kul'" >/dev/null
Q -c "set session_replication_role = replica" -c "insert into public.stk_fis (id, tur) values ('f-1', 'Giriş')" -c "insert into public.stk_hareket (id, fis_id, varyant_id, urun_id, miktar, kaynak) values ('hk-1', 'f-1', 'v-kul', 'h-kul', 5, 'Giriş')" >/dev/null
k "K6 kullanılmış (stok hareketi) kartta değişiklik: KR121" "$(J "update public.urunler set olcu_kullanimi = 'beden' where id = 'h-kul'")|$(alan h-kul)" "KR121|renksiz/olcusuz"
Q -c "set session_replication_role = replica" -c "update public.stk_hareket set iptal = true where id = 'hk-1'" -c "insert into public.stok_rezervasyonlari (id, urun_id, renk, beden, miktar) values ('rz-1', 'h-kul', 'Standart', 'Standart', 1)" >/dev/null
k "K7 kullanılmış (rezervasyon) kartta değişiklik: KR121" "$(J "update public.urunler set renk_kullanimi = 'renkli' where id = 'h-kul'")" "KR121"
Q -c "set session_replication_role = replica" -c "delete from public.stok_rezervasyonlari where id = 'rz-1'" -c "update public.urunler set recete = '[{\"id\":\"x\",\"hammaddeUrunId\":\"h-kul\",\"renk\":\"Standart\",\"beden\":\"Standart\"}]' where id = 'm-1'" >/dev/null
k "K8 kullanılmış (reçetede) kartta değişiklik: KR121" "$(J "update public.urunler set renk_kullanimi = 'renkli' where id = 'h-kul'")" "KR121"
k "K9 iptal edilmiş hareket kullanım sayılmaz (reçete kaldırılınca değişir — varyant uymadığı için KR122)" "$(Q -c "set session_replication_role = replica" -c "update public.urunler set recete = '[]' where id = 'm-1'" >/dev/null; J "update public.urunler set renk_kullanimi = 'renkli' where id = 'h-kul'")" "KR122"
k "K10 bayat cihaz alanı boş gönderir: değer korunur, yazma reddedilmez" "$(J "update public.urunler set renk_kullanimi = null, olcu_kullanimi = null, birim = 'metre' where id = 'h-rs'")|$(alan h-rs)|$(Q -c "select birim from public.urunler where id = 'h-rs'")" "|renksiz/olcusuz|metre"
k "K11 toplu yazma (insert … on conflict, alanlar yok): değer korunur" "$(J "insert into public.urunler (id, ad, kategori) values ('h-rs', 'SÜNGER 2', 'Hammadde') on conflict (id) do update set ad = excluded.ad")|$(alan h-rs)" "|renksiz/olcusuz"
k "K12 mamulde alan tutulmaz" "$(J "update public.urunler set renk_kullanimi = 'renksiz' where id = 'm-1'")|$(alan m-1)" "|∅/∅"
k "K13 geçersiz değer: kısıt" "$(J "update public.urunler set renk_kullanimi = 'karisik' where id = 'h-es'" ; Q -c "select 1" >/dev/null)|$(alan h-es)" "|∅/∅"
k "K14 SQL Editor yolu: kullanılmış kartta değişebilir (elle düzeltme)" "$(ham "update public.urunler set olcu_kullanimi = 'beden' where id = 'h-kul'")|$(alan h-kul)" "|renksiz/beden"
echo "— R · Reçete satırı (oturum açmış kullanıcı; R17 rct_recete_koru + rct_recete_koru_hy)"
RS() { echo "{\"id\":\"$1\",\"proses\":\"Kesim\",\"hammaddeUrunId\":\"$2\",\"hammaddeAd\":\"X\",\"renk\":\"$3\",$4\"beden\":\"$5\",$6\"mamulRenk\":\"Siyah\",\"mamulRenkId\":\"r-siyah\",\"mamulBeden\":\"Tüm Bedenler\",\"miktar\":1$7}"; }
REC() { ali "update public.urunler set recete = '[$1]'::jsonb where id = 'm-1'"; }
Q -c "set session_replication_role = replica" -c "update public.urunler set recete = '[]' where id = 'm-1'" >/dev/null
k "R1 renksiz/ölçüsüz hammadde, 'Standart' satır: kabul" "$(REC "$(RS r1 h-rs Standart '' Standart '')")" ""
k "R2 aynı satır boş adlarla: kabul" "$(REC "$(RS r1 h-rs '' '' '' '')")" ""
k "R3 renksiz hammaddede renkli satır: KR123" "$(REC "$(RS r1 h-rs Siyah '"renkId":"r-siyah",' Standart '')")" "KR123"
k "R4 ölçüsüz hammaddede ölçülü satır: KR123" "$(REC "$(RS r1 h-rs Standart '' 40 '"olcuId":"b-40",')")" "KR123"
k "R5 renkli+beden hammadde, Siyah/40 kimlikli: kabul" "$(REC "$(RS r1 h-rb Siyah '"renkId":"r-siyah",' 40 '"olcuId":"b-40",')")" ""
k "R6 renkli hammaddede 'Standart' renk: KR123" "$(REC "$(RS r1 h-rb Standart '' 40 '"olcuId":"b-40",')")" "KR123"
k "R7 renkli hammaddede renk adı var, kimlik yok (ad hammaddenin varyantında yok): KR123" "$(REC "$(RS r1 h-rb 'Vizon Yılan' '' 40 '"olcuId":"b-40",')")" "KR123"
k "R8 beden hammaddesinde ölçü 'Standart': KR123" "$(REC "$(RS r1 h-rb Siyah '"renkId":"r-siyah",' Standart '')")" "KR123"
k "R9 boyut hammaddesinde Beden ölçüsü: R17 önce reddeder (KR062, ölçü grubu) — satır kaydedilmez" "$(REC "$(RS r1 h-ry Siyah '"renkId":"r-siyah",' 40 '"olcuId":"b-40",')")" "KR062"
k "R10 'bu renkte kullanılmaz' satırı (renk boş) renkli hammaddede: kabul" "$(REC "$(RS r1 h-rb '' '' 40 '"olcuId":"b-40",' ',"kullanilmaz":true')")" ""
k "R11 belirlenmemiş hammadde: bugünkü gibi (renk adı, kimlik yok): kabul" "$(REC "$(RS r1 h-es Siyah '' Standart '')")" ""
Q -c "set session_replication_role = replica" -c "update public.urunler set recete = '[$(RS r9 h-rb Standart '' Standart '')]' where id = 'm-1'" >/dev/null
k "R12 eski (aykırı) satırın yalnız miktarı değişir: kabul (değişmeyen taraf denetlenmez)" "$(REC "$(RS r9 h-rb Standart '' Standart '' | sed 's/"miktar":1/"miktar":2/')")" ""
k "R13 eski aykırı satırın rengi değişir: KR123" "$(REC "$(RS r9 h-rb Standart '' Bot '')")" "KR123"
echo "SONUÇ: $gecen geçti, $kalan kaldı"
