#!/usr/bin/env bash
# ÜÇ ADIM TEK İŞLEMDE + GERİ DÖNÜŞ KOŞULU — YEREL SINAMA (28 Kasım). Yalnız yerel PostgreSQL (şablon b12_k_crlf = bugünkü canlı kurulum).
# Canlıdaki kimliklerle kopya (sira-sina tohumu); onarılan sekiz varyantta canlıdaki gibi HAREKET YOK. Dosyalar CRLF ile çalıştırılır.
set -uo pipefail
cd "$(dirname "$0")/../.."; G=stok-v2/guvenlik; DB=sira_sina; gecen=0; kalan=0; T=$(mktemp -d)
Q() { psql -X -q -At -v ON_ERROR_STOP=1 -d $DB "$@"; }
k() { if [ "$2" = "$3" ]; then gecen=$((gecen + 1)); echo "  ✓ $1"; else kalan=$((kalan + 1)); echo "  ✗ KALDI $1 — görülen [$2] · beklenen [$3]"; fi; }
tohum() { YALNIZ_TOHUM=1 bash test/inceleme/sira-sina.sh > /dev/null 2>&1; Q -c "set session_replication_role = replica; delete from public.stk_hareket where id in ('ha-1', 'ha-3')"; }
for f in 69-uc-adim-uygula 69-uc-adim-geri-al 59-v-geri-al 68-toplu-onarim-geri-al 62-o-geri-al; do sed 's/$/\r/' $G/$f.sql > $T/$f.sql; done
iz() { Q -F '|' -f $G/65-canli-veri-parmak-izi-salt-okur.sql > $T/$1; }
degisen() { diff $T/$1 $T/$2 | grep '^>' | cut -d'|' -f1 | tr -d '> ' | tr '\n' ' ' | sed 's/ *$//'; }
calistir() { Q -f $T/$1.sql > $T/c.txt 2> $T/h.txt && echo tamam || grep -m1 "ERROR" $T/h.txt | sed 's/.*ERROR: *//' | cut -c1-${2:-150}; }
durum() { Q -F '|' -f $G/69-uc-adim-durum-salt-okur.sql | cut -d'|' -f3 | tr '\n' '|' | cut -c1-200; }
AV=vry-414c381d2808416ba7aec74c6d77680a; TA36=vry-f1afa0598d2f464baa37f9aca719726b
hareket() { Q -c "set session_replication_role = replica; insert into public.stk_hareket (id, fis_id, varyant_id, urun_id, miktar, kaynak, tarih) values ('$1', 'f-acilis', '$2', (select urun_id from public.stk_varyant where id = '$2'), 25, 'Giriş', now())" > /dev/null; }
echo "uc-adim-sina · şablon b12_k_crlf (beş paket + Paket K) · onarılan varyantlarda hareket yok (canlıdaki gibi)"
echo "■ 1 · TEK İŞLEMDE UYGULAMA"; tohum; iz 0; r=$(calistir 69-uc-adim-uygula); iz 1
k "üç adım tek işlemde uygulandı; parmak izinde yalnız 21 23 25 (ürün / reçete / varyant TAM) ve 32 33 34 (Ö gövdesi, V fonksiyonu, tetikleyici) değişti" "$r|$(degisen 0 1)" "tamam|21 23 25 32 33 34"
k "durum: Ö KURULU · onarım UYGULANMIŞ · V KURULU · geri dönüş AÇIK" "$(durum | cut -d'|' -f1-3)|$(durum | cut -d'|' -f5 | grep -o '^AÇIK')" "KURULU|UYGULANMIŞ|KURULU|AÇIK"
r=$(calistir 69-uc-adim-uygula); iz 1b; k "ikinci çalıştırma hata vermedi ve hiçbir şeyi değiştirmedi" "$r|$(degisen 1 1b)" "tamam|"
echo "■ 2 · UYGULAMADA ATOMİKLİK: 14 kayıttan biri beklenmeyen durumda"; tohum; Q -c "set session_replication_role = replica; update public.urunler set recete = jsonb_set(recete, '{86,renkId}', '\"baska\"') where id = 'stok-mwnj9g21-nyx6'" > /dev/null; iz 2; r=$(calistir 69-uc-adim-uygula 110); iz 2b
echo "    $r"; k "dosya durdu; Paket Ö ve V dahil HİÇBİR ŞEY değişmedi" "$(echo "$r" | grep -c 'aynı başlangıç durumunda değil')|$(degisen 2 2b)|$(durum | cut -d'|' -f1,3)" "1||kurulu değil|kurulu değil"
echo "■ 3 · GERİ DÖNÜŞ, HAREKET YOKKEN (tek işlem)"; tohum; iz 3; calistir 69-uc-adim-uygula > /dev/null; r=$(calistir 69-uc-adim-geri-al); iz 3b
k "üç adım birlikte geri alındı; başlangıca göre yalnız 21 (27181'in sürüm sayacı) farklı — reçete (23), varyant bağları (25), fonksiyonlar ve tetikleyiciler başlangıçla aynı" "$r|$(degisen 3 3b)" "tamam|21"
echo "■ 4 · GERİ DÖNÜŞ, ONARILAN VARYANTTA HAREKET VARKEN"; tohum; calistir 69-uc-adim-uygula > /dev/null; hareket h-sonra $AV; iz 4
echo "    salt okur durum: $(durum | cut -d'|' -f4,5)"
k "salt okur kontrol geri dönüşü KAPALI gösteriyor" "$(durum | cut -d'|' -f5 | grep -o '^KAPALI')" "KAPALI"
for f in 69-uc-adim-geri-al 59-v-geri-al 68-toplu-onarim-geri-al 62-o-geri-al; do r=$(calistir $f 95); iz 4b; echo "    $f → $r"; k "$f BAŞLAMADI; hiçbir şey değişmedi, Ö ve V yerinde" "$(echo "$r" | grep -c 'BAŞLATILMADI')|$(degisen 4 4b)|$(durum | cut -d'|' -f1,3)" "1||KURULU|KURULU"; done
echo "■ 5 · AYRI DOSYALARDA SIRA: hareket yok, onarım uygulanmışken Paket Ö tek başına geri alınmak istenirse"; tohum; calistir 69-uc-adim-uygula > /dev/null; iz 5; r=$(calistir 62-o-geri-al 110); iz 5b
echo "    $r"; k "Paket Ö geri alınmadı (önce toplu onarım geri alınmalı); hiçbir şey değişmedi" "$(echo "$r" | grep -c 'geri alınamaz')|$(degisen 5 5b)" "1|"
echo "■ 6 · EŞZAMANLILIK: geri dönüşten HEMEN ÖNCE başlamış, henüz bitmemiş bir stok girişi"; tohum; calistir 69-uc-adim-uygula > /dev/null
( psql -X -q -d $DB -c "begin" -c "set session_replication_role = replica" -c "insert into public.stk_hareket (id, fis_id, varyant_id, urun_id, miktar, kaynak, tarih) values ('h-yaris', 'f-acilis', '$AV', 'h-astar', 7, 'Giriş', now())" -c "select pg_sleep(3)" -c "commit" > /dev/null 2>&1 ) &
sleep 1; t0=$(date +%s%N); r=$(calistir 69-uc-adim-geri-al 95); ms=$(( ($(date +%s%N) - t0) / 1000000 )); wait
echo "    geri dönüş $ms ms bekledi → $r"
k "geri dönüş açık girişin bitmesini bekledi, hareketi GÖRDÜ ve başlamadı; giriş kaybolmadı, bağlar onarılmış hâlinde" "$(echo "$r" | grep -c 'BAŞLATILMADI')|$(Q -c "select count(*) from public.stk_hareket where id = 'h-yaris'")|$(durum | cut -d'|' -f1-3)" "1|1|KURULU|UYGULANMIŞ|KURULU"
echo "■ 7 · EŞZAMANLILIK: geri dönüş SÜRERKEN bir cihaz stok girişi ve tüketim gönderiyor"; tohum; calistir 69-uc-adim-uygula > /dev/null; iz 7
( psql -X -q -v ON_ERROR_STOP=1 -d $DB -f $T/69-uc-adim-geri-al.sql > $T/g7.txt 2> $T/g7h.txt ) &
sleep 1; t0=$(date +%s%N); psql -X -q -d $DB -c "set session_replication_role = replica; insert into public.stk_hareket (id, fis_id, varyant_id, urun_id, miktar, kaynak, tarih) values ('h-surerken', 'f-acilis', '$TA36', 'h-ta', 9, 'Giriş', now()), ('h-surerken-2', 'f-acilis', '$AV', 'h-astar', -4, 'Üretim', now())" > /dev/null 2>&1; ms=$(( ($(date +%s%N) - t0) / 1000000 )); wait
r=$(grep -m1 "ERROR" $T/g7h.txt | sed 's/.*ERROR: *//' | cut -c1-120); echo "    geri dönüş → ${r:-tamam} · gönderilen kayıt $ms ms bekledi"
k "geri dönüş bekleyen yazmayı gördü ve İPTAL oldu; üç adım uygulanmış hâlinde, Paket Ö ve V yerinde" "$(echo "$r" | grep -c 'Geri dönüş İPTAL')|$(durum | cut -d'|' -f1-3)" "1|KURULU|UYGULANMIŞ|KURULU"
k "bekleyen giriş ve tüketim kaybolmadı, AYNI varyantlara yazıldı; yeni varyant açılmadı" "$(Q -c "select count(*) from public.stk_hareket where id in ('h-surerken', 'h-surerken-2')")|$(Q -c "select count(*) from public.stk_varyant where urun_id in ('h-astar', 'h-ta')")" "2|10"
echo "■ 8 · EŞZAMANLILIK: UYGULAMA sürerken gelen stok girişi"; tohum
( { echo "begin;"; cat $T/69-uc-adim-uygula.sql; echo "select pg_sleep(3); commit;"; } | psql -X -q -d $DB > /dev/null 2>&1 ) &
sleep 1; t0=$(date +%s%N); psql -X -q -d $DB -c "set session_replication_role = replica; insert into public.stk_hareket (id, fis_id, varyant_id, urun_id, miktar, kaynak, tarih) values ('h-uyg', 'f-acilis', '$TA36', 'h-ta', 11, 'Giriş', now())" > /dev/null 2>&1; ms=$(( ($(date +%s%N) - t0) / 1000000 )); wait
k "uygulama bitene kadar hareket yazılamadı; sonra aynı varyanta yazıldı; üç adım uygulanmış" "$([ $ms -ge 1500 ] && echo bekledi)|$(Q -c "select count(*) from public.stk_hareket where id = 'h-uyg' and varyant_id = '$TA36'")|$(durum | cut -d'|' -f1-3)" "bekledi|1|KURULU|UYGULANMIŞ|KURULU"
rm -rf $T; echo "SONUÇ: $gecen geçti · $kalan kaldı"
