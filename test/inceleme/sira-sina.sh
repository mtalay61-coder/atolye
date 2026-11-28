#!/usr/bin/env bash
# DÖRT ADIM SIRAYLA — YEREL SINAMA (28 Kasım): Kahve onarımı → Paket Ö → TABAN ASTARI onarımı → Paket V, tek veritabanı kopyasında.
# Başlangıç: bugünkü canlı kurulum (beş paket + Paket K) ve canlıdaki kimliklerle 27181 / ASTAR DANA / TERMO TABAN / TABAN ASTARI kayıtları.
# Her adımdan sonra: (a) veri parmak izinde (65) YALNIZ beklenen kesitler değişti mi, (b) önceki paketlerin durum sorguları aynı mı.
# Dosyalar SQL Editor gibi CRLF ile çalıştırılır. Yalnız yerel PostgreSQL.
set -uo pipefail
cd "$(dirname "$0")/../.."; G=stok-v2/guvenlik; DB=sira_sina; gecen=0; kalan=0; T=$(mktemp -d)
psql -X -q -d postgres -c "drop database if exists $DB" -c "create database $DB template ${1:-b12_k_crlf}" 2>/dev/null
Q() { psql -X -q -At -v ON_ERROR_STOP=1 -d $DB "$@"; }
k() { if [ "$2" = "$3" ]; then gecen=$((gecen + 1)); echo "  ✓ $1"; else kalan=$((kalan + 1)); echo "  ✗ KALDI $1 — görülen [$2] · beklenen [$3]"; fi; }
Q <<'SQL'
set session_replication_role = replica;
insert into public.stk_renk (id, ad, tur, aktif, kod) values ('renk-mw7p1ue2-b6wc', 'Siyah', 'renk', true, '101'), ('renk-mwnqdfdn-lhy8', 'Kahve', 'renk', true, '166'), ('renk-mvwf90xm-d04e', 'Kahve', 'renk', false, '103');
insert into public.stk_olcu (id, ad, tur, aktif) values ('olcu-mvwf90xm-f30d','36','Beden',true),('olcu-mvwf90xm-aamo','37','Beden',true),('olcu-mvwf90xm-k59x','38','Beden',true),('olcu-mvwf90xm-hfpg','39','Beden',true),('olcu-mvwf90xm-qpqw','40','Beden',true),('olcu-mvwf90xm-07tn','41','Beden',true),('olcu-mwdd947i-1b8s','42','Beden',true),
  ('olcu-mwngldrp-j8oh','36','Boyut',true),('olcu-mwngldrp-wkwq','37','Boyut',true),('olcu-mwngldrp-58si','38','Boyut',true),('olcu-mwngldrp-gt2k','39','Boyut',true),('olcu-mwngldrp-nwtx','40','Boyut',true),('olcu-mwngldrp-192w','41','Boyut',true),('olcu-mwngldrp-xm78','42','Boyut',true),('olcu-mwbunija-1enz','JUT','Boyut',true);
update public.stk_olcu set aktif = false, ad = ad || ' eski' where id in ('b-40', 'b-41');
insert into public.urunler (id, ad, kategori, malzeme_tipi, olcu_tipi, birim, stok_no) values ('h-astar', 'ASTAR DANA', 'Hammadde', 'Deri', null, 'desi', 10), ('h-taban', 'LADY BOSS LIGHT TERMO TABAN', 'Hammadde', 'Taban', 'Beden', 'çift', 5), ('h-ta', 'TABAN ASTARI', 'Hammadde', 'Astar', 'Boyut', 'çift', 7);
insert into public.stk_varyant (id, urun_id, renk_id, olcu_id) values ('vry-414c381d2808416ba7aec74c6d77680a', 'h-astar', 'renk-mvwf90xm-d04e', null), ('v-astar-siyah', 'h-astar', 'renk-mw7p1ue2-b6wc', null),
  ('v-taban-kahve-36', 'h-taban', 'renk-mwnqdfdn-lhy8', 'olcu-mvwf90xm-f30d'), ('v-taban-siyah-36', 'h-taban', 'renk-mw7p1ue2-b6wc', 'olcu-mvwf90xm-f30d'),
  ('vry-f1afa0598d2f464baa37f9aca719726b','h-ta',null,'olcu-mvwf90xm-f30d'),('vry-ddd8cbcbbac3438d85252ef99d0282ab','h-ta',null,'olcu-mvwf90xm-aamo'),('vry-93fb8745f97b40de80f665067dc95252','h-ta',null,'olcu-mvwf90xm-k59x'),('vry-749aa48caf9547068e0342bb157bfa06','h-ta',null,'olcu-mvwf90xm-hfpg'),
  ('vry-1666208574f949ecb5698881b6a31aed','h-ta',null,'olcu-mvwf90xm-qpqw'),('vry-b1fde0f1627748dab6ead09b66146a8f','h-ta',null,'olcu-mvwf90xm-07tn'),('vry-52e47db113c54cb39f60090faf9e55a6','h-ta',null,'olcu-mwdd947i-1b8s'),('vry-f65548e06a9d46b6a60e34231e2532f2','h-ta',null,'olcu-mwbunija-1enz');
insert into public.stk_fis (id, tur, tarih) values ('f-acilis', 'Sayım', now());
insert into public.stk_hareket (id, fis_id, varyant_id, urun_id, miktar, kaynak, tarih) values ('ha-1', 'f-acilis', 'vry-414c381d2808416ba7aec74c6d77680a', 'h-astar', 100, 'Sayım', now()), ('ha-2', 'f-acilis', 'v-taban-kahve-36', 'h-taban', 50, 'Sayım', now()), ('ha-3', 'f-acilis', 'vry-f1afa0598d2f464baa37f9aca719726b', 'h-ta', 70, 'Sayım', now());
insert into public.urunler (id, ad, kategori, mamul_tipi, olcu_tipi, birim, stok_no, recete) values ('stok-mwnj9g21-nyx6', '27181', 'Mamul', 'Ayakkabı', 'Beden', 'çift', 55,
  (select jsonb_agg(case when i = 7 then jsonb_build_object('id', 'rc-' || i, 'hammaddeUrunId', 'h-astar', 'renk', 'KAHVE', 'renkId', 'renk-mw7p1ue2-b6wc', 'beden', 'Standart', 'mamulRenk', '1052 - Kahve', 'proses', 'Kesim', 'miktar', 2)
                       when i between 84 and 88 then jsonb_build_object('id', 'rc-' || i, 'hammaddeUrunId', 'h-taban', 'renk', 'KAHVE', 'renkId', 'renk-mw7p1ue2-b6wc', 'beden', (36 + i - 84)::text, 'mamulRenk', '1052 - Kahve', 'proses', 'Üste', 'miktar', 1)
                       else jsonb_build_object('id', 'rc-' || i, 'hammaddeUrunId', 'h-ta', 'renk', 'Standart', 'beden', '36', 'mamulRenk', 'Başka', 'proses', 'Kesim', 'miktar', 1) end order by i) from generate_series(1, 114) i));
SQL
[ "${YALNIZ_TOHUM:-0}" = 1 ] && { echo "tohum hazır: $DB"; exit 0; }
iz() { Q -F '|' -f $G/65-canli-veri-parmak-izi-salt-okur.sql > $T/$1; }
degisen() { join -t'|' -j1 <(sort -t'|' -k1,1 $T/$1) <(sort -t'|' -k1,1 $T/$2) | awk -F'|' '$3 != $6 || $4 != $7 { printf "%s ", $1 }' | tr ' ' '\n' | sort -n | tr '\n' ' ' | sed 's/^ *//; s/ *$//'; }
durum() { echo "41: $(Q -f $G/41-canli-paket-durum-salt-okur.sql | tail -1 | cut -d'|' -f3 | cut -c1-8) · B1: $(Q -f $G/26-b1-onkosul-salt-okur.sql | tail -1 | cut -d'|' -f5) · K: $(Q -f $G/52-k-durum-salt-okur.sql | tail -1 | cut -d'|' -f5)"; }
calistir() { sed 's/$/\r/' $G/$1 > $T/c.sql; Q -f $T/c.sql > $T/cikti.txt 2>$T/hata.txt || { echo "    HATA: $(head -2 $T/hata.txt | tr '\n' ' ' | cut -c1-200)"; return 1; }; Q -f $T/c.sql > /dev/null 2>&1; }
echo "sira-sina · başlangıç şablonu ${1:-b12_k_crlf} (beş paket + Paket K)"; iz 0; D0=$(durum); echo "  başlangıç korumalar: $D0"
echo "■ 1 · KAHVE ONARIMI (61-kahve-onarim-uygula.sql, iki kez)"; calistir 61-kahve-onarim-uygula.sql; iz 1
k "parmak izinde yalnız 21, 23, 25 değişti (ürün TAM, reçete TAM, varyant TAM); 22, 24, 26, 27 ve bütün diğer tablolar aynı" "$(degisen 0 1)" "21 23 25"; k "önceki korumalar aynı" "$(durum)" "$D0"
echo "■ 2 · PAKET Ö (62-o-uygula.sql, iki kez)"; calistir 62-o-uygula.sql; iz 2
k "parmak izinde yalnız 32 değişti (stk_varyant_coz gövdesi); hiçbir veri kesiti değişmedi" "$(degisen 1 2)" "32"; k "önceki korumalar aynı" "$(durum)" "$D0"
k "bu arada TABAN ASTARI'na adla istek açık hatayla reddedilir (KR062), veri değişmez" "$(Q -c "begin" -c "select set_config('request.jwt.claims', '{\"role\":\"authenticated\",\"email\":\"ali@atolye.local\"}', true), set_config('request.headers', '{\"x-atolye-surum\":\"1.744.48\"}', true)" -c "set local role authenticated" -c "select public.stk_varyant_ac('{\"urunId\":\"h-ta\",\"renk\":\"Standart\",\"olcu\":\"36\"}'::jsonb)" -c "commit" 2>&1 | grep -o KR062 | head -1)" "KR062"
echo "■ 3 · TABAN ASTARI ONARIMI (64-taban-astari-uygula.sql, iki kez)"; calistir 64-taban-astari-uygula.sql; iz 3
k "parmak izinde yalnız 25 değişti (varyant TAM); 26 (bağ dışı sütunlar), 27 (stok bakiyesi) ve bütün diğerleri aynı" "$(degisen 2 3)" "25"; k "önceki korumalar aynı" "$(durum)" "$D0"
echo "■ 4 · PAKET V (59-v-uygula.sql, iki kez)"; calistir 59-v-uygula.sql; iz 4
k "parmak izinde yalnız 33 ve 34 değişti (yeni fonksiyon + tetikleyici); hiçbir veri kesiti değişmedi" "$(degisen 3 4)" "33 34"; k "önceki korumalar aynı" "$(durum)" "$D0"
echo "■ SON DURUM"
k "Paket Ö ve V durum sorguları KURULU" "$(Q -f $G/62-o-durum-salt-okur.sql | head -1 | grep -o 'YENİ')|$(Q -f $G/59-v-durum-salt-okur.sql | tail -1 | cut -d'|' -f5)" "YENİ|KURULU"
k "baştan sona stok bakiyesi (27), varyant kimlikleri (26), reçetenin renkId dışındaki alanları (24) ve ürünlerin diğer alanları (22) hiç değişmedi" "$(degisen 0 4 | tr ' ' '\n' | grep -c -x '22\|24\|26\|27')" "0"
ac() { Q -c "begin" -c "select set_config('request.jwt.claims', '{\"role\":\"authenticated\",\"email\":\"ali@atolye.local\"}', true), set_config('request.headers', '{\"x-atolye-surum\":\"1.744.48\"}', true)" -c "set local role authenticated" -c "select public.stk_varyant_ac('$1'::jsonb) ->> 'varyantId'" -c "commit" 2>&1 | grep -v '^$\|^{\|^|' | tail -1 | cut -c1-90; }
k "dört adımdan sonra adla istek doğru MEVCUT varyantı bulur: astar Kahve, TABAN ASTARI 36" "$(ac '{"urunId":"h-astar","renk":"Kahve","olcu":"Standart"}')|$(ac '{"urunId":"h-ta","renk":"Standart","olcu":"36"}')" "vry-414c381d2808416ba7aec74c6d77680a|vry-f1afa0598d2f464baa37f9aca719726b"
k "ve hiçbir yeni varyant açılmadı (toplam sayı baştaki ile aynı)" "$(grep '^25|' $T/0 | cut -d'|' -f3)" "$(Q -c 'select count(*) from public.stk_varyant')"
rm -rf $T; echo "SONUÇ: $gecen geçti · $kalan kaldı"
