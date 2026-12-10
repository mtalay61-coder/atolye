#!/bin/bash
# 206 YARIŞ SINAMASI (SQL düzeyi, 10 Aralık) — iki cihazın AYNI ANDA iadeli teslimi. Ekran sınaması gerçek eşzamanlılık üretemez
# (iki tarayıcı ardışık tıklar); burada iki ayrı veritabanı oturumu aynı siparişin aynı rezervasyonu için 206 hesabını üst üste çalıştırır.
# Kaynak: 206 ekran koşusunun TUTULAN İC2 veritabanı (ZINCIR_TUT=1) — son hâlde iki teslim de geri alınmış, rezervasyon 3 m / tüketilen 0.
# Kurgu: o koşunun iadeli teslim fişinin deri satırları iki yeni fişe kopyalanır (session_replication_role = replica: koruma tetikleyicileri
# devre dışı — bu yüzden 206 işlevi DOĞRUDAN çağrılır, ertelenmiş tetikleyici değil):
#   X: çıkış 3, iade 0.5 · Y: çıkış 1, iade 0.5
# Bağımsız beklenti (sıralı): X → düş 3, iade 0.5 rezervasyona → tük 2.5. Y → K 0.5, T0 2.5, net(X) 2.5 → önceki 0, düş 0.5, rezsiz 0.5,
#   iadeR 0 (iade rezsize mahsup) → fark +0.5 → tük 3.
# Bayat okuyan Y (X'i görmeyen): K 3, T0 0, net 0 → düş 1, rezsiz 0, iadeR 0.5 → hedef 0.5 — X'in yazdığı 2.5'in ÜSTÜNE yazar (kayıp güncelleme).
# Üç koşu: (1) SIRALI, (2) YARIŞ — X'in işlemi kilidi tutup 4 sn bekler, Y 1 sn sonra başlar, (3) KARŞI-OLGU — aynı yarış, işlevin
# FOR UPDATE kilitleri kaldırılmış kopyasıyla (kilit olmasaydı ne olurdu).
# Kullanım: sunucu-206-yaris.sh <kaynak_db>
set -euo pipefail
KAYNAK=${1:?kaynak veritabanı}
P="psql -U postgres -h localhost -X -q -At -v ON_ERROR_STOP=1"
kopya() {   # $1 = hedef db
  $P -d postgres -c "drop database if exists $1" -c "create database $1 template $KAYNAK"
  $P -d "$1" <<'SQL'
set session_replication_role = replica;
create temp table kf as select * from public.stk_fis where id = (select h.fis_id from public.stk_hareket h where h.urun_id = 'zc-deri'
  and h.miktar > 0 and coalesce(h.ek ->> 'uretimFisAdi', '') like '%-İade' order by h.tarih limit 1);
create temp table kh as select * from public.stk_hareket where fis_id = (select id from kf) and urun_id = 'zc-deri';
insert into public.stk_fis select (x).* from (select (jsonb_populate_record(null::public.stk_fis, to_jsonb(kf) || jsonb_build_object('id', 'YARIS-' || s, 'iptal', false, 'iptal_zamani', null, 'istek', null))) x from kf, unnest(array['X', 'Y']) s) y;
select count(*) from public.stk_fis where id like 'YARIS-%';
SQL
}
satirlar() {   # $1 db, $2 fiş (X/Y), $3 çıkış, $4 iade — satırlar işlemin İÇİNDE eklenir (fiş satırı ile etkisi aynı anda görünür)
  echo "insert into public.stk_hareket select (jsonb_populate_record(null::public.stk_hareket, to_jsonb(h) || jsonb_build_object('id', h.id || '-$2', 'fis_id', 'YARIS-$2', 'iptal', false, 'miktar', case when h.miktar < 0 then -$3 else $4 end))).* from public.stk_hareket h where h.fis_id = (select f.id from public.stk_fis f join public.stk_hareket i on i.fis_id = f.id where f.iptal and i.urun_id = 'zc-deri' and i.miktar > 0 and coalesce(i.ek ->> 'uretimFisAdi', '') like '%-İade' order by i.tarih limit 1) and h.urun_id = 'zc-deri';"
}
islem() {   # $1 db, $2 fiş, $3 çıkış, $4 iade, $5 bekleme sn
  $P -d "$1" <<SQL
set session_replication_role = replica;
begin;
$(satirlar "$1" "$2" "$3" "$4")
select 'oturum $2 başladı ' || to_char(clock_timestamp(), 'HH24:MI:SS.MS');
select 'oturum $2 hesap satırları ' || array_to_string(public.rez_iade_sunucu_uygula(array['YARIS-$2'], 'sp-inc-1'), ',');
select 'oturum $2 hesap bitti (kilit alındı) ' || to_char(clock_timestamp(), 'HH24:MI:SS.MS');
select pg_sleep($5);
commit;
select 'oturum $2 bitti ' || to_char(clock_timestamp(), 'HH24:MI:SS.MS');
SQL
}
sonuc() {
  $P -d "$1" -c "select '$2 SONUÇ rezervasyon ' || string_agg(miktar::float || ' m / tük ' || tuketilen::float, ', ') from public.stok_rezervasyonlari where siparis_id = 'sp-inc-1' and urun_id = 'zc-deri'" \
             -c "select '$2 iz ' || string_agg(fis_id || ' ' || artis::float || ' (' || once::float || '→' || sonra::float || ')', ' · ' order by id) from public.rez_tuketim_iz where fis_id like 'YARIS-%'"
}
D1=${KAYNAK}_y1; D2=${KAYNAK}_y2; D3=${KAYNAK}_y3
echo "Kaynak $KAYNAK · başlangıç: $($P -d "$KAYNAK" -c "select string_agg(miktar::float || ' m / tük ' || tuketilen::float, ', ') from public.stok_rezervasyonlari where siparis_id = 'sp-inc-1' and urun_id = 'zc-deri'")"
echo "── (1) SIRALI"; kopya $D1 >/dev/null; islem $D1 X 3 0.5 0; islem $D1 Y 1 0.5 0; sonuc $D1 "(1)"
echo "── (2) YARIŞ (206, kilitli)"; kopya $D2 >/dev/null
islem $D2 X 3 0.5 4 & sleep 1; islem $D2 Y 1 0.5 0; wait; sonuc $D2 "(2)"
echo "── (3) KARŞI-OLGU (kilitsiz kopya)"; kopya $D3 >/dev/null
$P -d $D3 -c "select pg_get_functiondef('public.rez_iade_sunucu_uygula(text[],text)'::regprocedure)" | sed 's/ order by s.id for update;/;/' > "${TMPDIR:-/tmp}/kilitsiz-$$.sql"
{ grep -c "for update" "${TMPDIR:-/tmp}/kilitsiz-$$.sql" || true; } | sed 's/^/kilitsiz kopyada kalan for update: /'
$P -d $D3 -f "${TMPDIR:-/tmp}/kilitsiz-$$.sql"; rm -f "${TMPDIR:-/tmp}/kilitsiz-$$.sql"
islem $D3 X 3 0.5 4 & sleep 1; islem $D3 Y 1 0.5 0; wait; sonuc $D3 "(3)"
for d in $D1 $D2 $D3; do $P -d postgres -c "drop database if exists $d"; done
