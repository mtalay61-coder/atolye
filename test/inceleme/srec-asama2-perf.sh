#!/usr/bin/env bash
# SİPARİŞ REÇETESİ AŞAMA 2 — PERFORMANS (145 §8 P1–P3; kullanıcı 3 Aralık: "Performansı mevcut yapıyla karşılaştırarak ölç"). YALNIZ YEREL.
# Sentetik kurgu: mamul 5 beden; reçete R satır = R/5 hammadde × 5 beden satırı, 5 adıma dağılmış; D satır siparişte değiştirilmiş (Kahve).
#   P1  sabitleme (srec_emir_ac: sunucu hesabı + emir + bağ + rezervasyon yazımı) — 5 koşu medyanı · kabul 200/10 < 150 ms, 600/50 < 500 ms
#       karşılaştırma: bugünkü emir açma (uretim satırı ekleme, eski yol)
#   P2  teslim (fis_kes içinde rct_teslim_fis_denetle + rct_varyant_coz): AYNI teslim, ürün reçetesiyle (eski emir) ↔ sabit reçeteyle · kabul fark ≤ %20
#       ayrıca 150 kurulu DEĞİLKEN eski emrin teslimi (yamanın eski yola etkisi)
#   P3  tetikleyiciler: 155 satırlık sipariş kaydı (alt_yaz) 150'siz ↔ 150'li (bağsız ve kaleme bağlı satır); iş verme (alt_yaz atama) eski emir ↔
#       sabit emir; onaylı güncelleme (srec_emir_guncelle) · kabul kalem kaydı < 300 ms, atama < 50 ms
# Süreler psql \timing (istemci tarafı, yerel soket); her ölçüm 5 koşu, medyan. Ölçülen işlem her koşuda geri alınır (rollback) ya da yeni kimlikle yazılır.
cd "$(dirname "$0")/../.."; G=stok-v2/guvenlik; SABLON=${1:-b12_vosyr17}; KOSU=${KOSU:-5}
if [ -n "$RDLER" ]; then IFS=, read -ra RDLAR <<< "$RDLER"; else RDLAR=("50 0" "200 0" "200 10" "600 0" "600 50"); fi
Q() { psql -X -q -At -v ON_ERROR_STOP=1 -d "$1" "${@:2}"; }
JW="select set_config('request.jwt.claims', '{\"role\":\"authenticated\",\"email\":\"ali@atolye.local\"}', true), set_config('request.headers', '{\"x-atolye-surum\":\"1.744.69\"}', true)"
# sure <db> <sql> [commit|rollback]: oturum açmış kullanıcı olarak tek ifadenin süresi (ms). Hata olursa "HATA: …".
sure() { local out; out=$(psql -X -q -At -d "$1" -c "begin" -c "$JW" -c "set local role authenticated" -c '\timing on' -c "$2" -c "${3:-rollback}" 2>&1)
  if echo "$out" | grep -q '^ERROR'; then echo "HATA: $(echo "$out" | grep '^ERROR' | head -1 | cut -c1-150)"; else echo "$out" | grep '^Time:' | head -1 | sed 's/Time: \([0-9.]*\) ms.*/\1/'; fi; }
medyan() { tr ' ' '\n' | grep -v '^$' | sort -g | awk '{a[NR]=$1} END {if (NR==0) print "-"; else if (NR%2) print a[(NR+1)/2]; else printf "%.3f\n", (a[NR/2]+a[NR/2+1])/2}'; }
yeni() { psql -X -q -d postgres -c "drop database if exists $1" -c "create database $1 template $2" > /dev/null 2>&1; }

# KURGU <db> <R> <D>
KURGU() { Q $1 <<SQL
set session_replication_role = replica;
insert into public.stk_renk (id, ad, tur, aktif) values ('r-kahve', 'Kahve', 'renk', true) on conflict (id) do nothing;
insert into public.stk_olcu (id, ad, tur, aktif) select 'pb-' || b, 'X3' || b, 'Beden', true from generate_series(1, 5) b on conflict (id) do nothing;
insert into public.urunler (id, ad, kategori, birim, recete) values ('p-m', 'PERF-MAMUL', 'Mamul', 'çift',
  (select jsonb_agg(jsonb_build_object('id', 'r-' || g || '-' || b, 'proses', (array['Kesim','Saya','Montaj','Paket','Son'])[g % 5 + 1], 'hammaddeUrunId', 'ph-' || g,
     'hammaddeAd', 'H' || g, 'mamulRenk', 'Siyah', 'mamulRenkId', 'r-siyah', 'mamulBeden', 'X3' || b, 'mamulOlcuId', 'pb-' || b, 'renk', 'Siyah', 'renkId', 'r-siyah',
     'olcuId', '', 'olcuYok', true, 'miktar', 0.5, 'eklemeId', 'e-' || g) order by g, b) from generate_series(0, $2 / 5 - 1) g, generate_series(1, 5) b));
insert into public.urunler (id, ad, kategori, birim) select 'ph-' || g, 'H' || g, 'Hammadde', 'adet' from generate_series(0, $2 / 5 - 1) g;
insert into public.stk_varyant (id, urun_id, renk_id, olcu_id, aktif) select 'pv-' || g || '-s', 'ph-' || g, 'r-siyah', null, true from generate_series(0, $2 / 5 - 1) g
  union all select 'pv-' || g || '-k', 'ph-' || g, 'r-kahve', null, true from generate_series(0, $2 / 5 - 1) g
  union all select 'pmv-' || b, 'p-m', 'r-siyah', 'pb-' || b, true from generate_series(1, 5) b;
insert into public.siparisler (id, siparis_no, tip, durum, cari_id) values ('ps-1', 'PS-1', 'satis', 'Bekliyor', 'ekr-musteri');
insert into public.siparis_kalemleri (id, siparis_id, urun_id, renk, beden, miktar, ek)
  select 'psk-' || b, 'ps-1', 'p-m', 'Siyah', 'X3' || b, 100000, jsonb_build_object('renkId', 'r-siyah', 'olcuId', 'pb-' || b) from generate_series(1, 5) b;
-- ESKİ emir (ürün reçetesi, R17 yolu) ve atamaları
insert into public.uretim (id, siparis_no, urun_id, renk, beden_miktarlari, ek, proses_ilerleme) values ('po-eski', 'PO-ESKI', 'p-m', 'Siyah',
  (select jsonb_agg(jsonb_build_object('beden', 'X3' || b, 'miktar', 20) order by b) from generate_series(1, 5) b),
  jsonb_build_object('renkId', 'r-siyah', 'olcuIdleri', (select jsonb_object_agg('X3' || b, 'pb-' || b) from generate_series(1, 5) b)),
  '[{"proses":"Kesim"},{"proses":"Saya"},{"proses":"Montaj"},{"proses":"Paket"},{"proses":"Son"}]');
SQL
}
PI='[{"proses":"Kesim"},{"proses":"Saya"},{"proses":"Montaj"},{"proses":"Paket"},{"proses":"Son"}]'
BM='{"pb-1":20,"pb-2":20,"pb-3":20,"pb-4":20,"pb-5":20}'
BAG() { echo "[{\"kalemId\":\"$1\",\"olcuId\":\"pb-1\",\"miktar\":20},{\"kalemId\":\"$1\",\"olcuId\":\"pb-2\",\"miktar\":20},{\"kalemId\":\"$1\",\"olcuId\":\"pb-3\",\"miktar\":20},{\"kalemId\":\"$1\",\"olcuId\":\"pb-4\",\"miktar\":20},{\"kalemId\":\"$1\",\"olcuId\":\"pb-5\",\"miktar\":20}]"; }
ozet() { Q $1 -c "select (srec_emir_sonucu(jsonb_build_object('$2', public.srec_kalem_g('$2', false)), (select jsonb_agg(jsonb_build_object('kalemId', '$2', 'olcuId', 'pb-' || b)) from generate_series(1, 5) b), '$3', '[\"pb-1\",\"pb-2\",\"pb-3\",\"pb-4\",\"pb-5\"]'::jsonb)) ->> 'ozet'"; }
# Teslim yükü: emrin (sabit ya da ürün) reçetesinden <proses> adımının X31 bedeni × 20 tüketimi — istemcinin kuracağı yük
YUK() { Q $1 -c "select jsonb_build_object('istek', 'pt-' || md5(random()::text), 'fis', jsonb_build_object('tur', 'Üretim', 'onek', 'ÜRT', 'kaynak', 'Üretim', 'aile', 'stok', 'defter', 'Genel', 'uretimId', '$2', 'kalemler', '[]'::jsonb,
    'ek', jsonb_build_object('proses', '$3', 'uretimFisAdi', 'PF-' || md5(random()::text), 'receteTuketimi', true)),
  'stok', jsonb_build_object('satirlar', (select jsonb_agg(jsonb_build_object('id', 'pt-' || (r ->> 'id') || md5(random()::text), 'urunId', r ->> 'hammaddeUrunId', 'renkId', r ->> 'renkId',
      'renk', case r ->> 'renkId' when 'r-kahve' then 'Kahve' else 'Siyah' end, 'olcuId', null, 'miktar', -(r ->> 'miktar')::numeric * 20, 'receteSatirId', r ->> 'id', 'receteUrunId', 'p-m',
      'uretimId', '$2', 'receteMiktar', (r ->> 'miktar')::numeric, 'receteProses', r ->> 'proses', 'ek', '{}'::jsonb))
    from public.uretim u, jsonb_array_elements(coalesce(nullif(to_jsonb(u) -> 'recete_sabit', 'null'::jsonb), (select recete from public.urunler where id = 'p-m'))) r
   where u.id = '$2' and r ->> 'proses' = '$3' and r ->> 'mamulOlcuId' = 'pb-1' and coalesce(r ->> 'durum', 'etkin') = 'etkin')),
  'alt', jsonb_build_object('uretim_atamalari', jsonb_build_object('sil', '[]'::jsonb, 'satirlar', jsonb_build_array(jsonb_build_object('id', '$4', 'uretim_id', '$2', 'proses', '$3',
    'beden_miktarlari', '{\"X31\":20}'::jsonb, 'miktar', 20, 'verildi_mi', true, 'tamamlandi_mi', true, 'sonuc', '{\"saglam\":{\"X31\":20},\"tamir\":[],\"hurda\":[]}'::jsonb, 'ek', '{}'::jsonb)))))::text"; }
ATA() { Q $1 -c "set session_replication_role = replica" -c "insert into public.uretim_atamalari (id, uretim_id, proses, beden_miktarlari, miktar, verildi_mi, tamamlandi_mi, ek) values ('$3', '$2', '$4', '{\"X31\":20}', 20, true, false, '{}')" > /dev/null; }

echo "srec-asama2-perf · şablon $SABLON (+150) · $(psql -X -At -d postgres -c 'show server_version') · $KOSU koşu medyanı, ms · $(date -u +%FT%TZ)"
for RD in "${RDLAR[@]:-}"; do [ -z "$RD" ] && continue; set -- $RD; R=$1; D=$2; DB=sp_$R_$D; DB=sp_${R}_${D}; D0=sp0_${R}
  yeni $DB $SABLON; Q $DB -f $G/150-srec-asama2-uygula.sql > /dev/null 2>&1; KURGU $DB $R $D
  K=$(sure $DB "select public.srec_kalem_olustur('pk', 'ps-1', array['psk-1','psk-2','psk-3','psk-4','psk-5']) ->> 'kalemId'" commit >/dev/null; Q $DB -c "select id from public.srec_kalem")
  if [ $D -gt 0 ]; then for g in $(seq 0 $((D - 1))); do sure $DB "select public.srec_degisiklik_yaz('ps-1', '$K', 'pd-$g', '{\"id\":\"pd-$g\",\"islem\":\"degistir\",\"hedefSatirId\":\"r-$g-1\",\"varyantId\":\"pv-$g-k\"}'::jsonb)" commit > /dev/null; done
    sure $DB "select public.srec_siparis_onayla('ps-1', '$(Q $DB -c "select (public.srec_siparis_durum('ps-1', true)) ->> 'ozet'")')" commit > /dev/null; fi
  # P1 sabitleme: 5 emir (yeni istek / emir kimliği), her biri 5 beden × 20, bağ 5
  p1=""; for i in $(seq 1 $(( KOSU < 5 ? 5 : KOSU ))); do p1="$p1 $(sure $DB "select public.srec_emir_ac('pe-$i', '{\"id\":\"pe-$i\",\"siparisNo\":\"PE-$i\",\"urunId\":\"p-m\",\"renkId\":\"r-siyah\",\"bedenMiktarlari\":$BM,\"prosesIlerleme\":$PI}', '$(BAG $K)', '$(ozet $DB $K pe-$i)')" commit)"; done
  hesap=""; for i in $(seq 1 $KOSU); do hesap="$hesap $(sure $DB "select srec_emir_sonucu(jsonb_build_object('$K', public.srec_kalem_g('$K', false)), '$(BAG $K)'::jsonb, 'x', '[\"pb-1\",\"pb-2\",\"pb-3\",\"pb-4\",\"pb-5\"]'::jsonb) ->> 'ozet'")"; done
  eski_ac=""; for i in $(seq 1 $KOSU); do eski_ac="$eski_ac $(sure $DB "insert into public.uretim (id, siparis_no, urun_id, renk, beden_miktarlari, ek, proses_ilerleme) values ('pu-$i', 'PU-$i', 'p-m', 'Siyah', '[{\"beden\":\"X31\",\"miktar\":20},{\"beden\":\"X32\",\"miktar\":20},{\"beden\":\"X33\",\"miktar\":20},{\"beden\":\"X34\",\"miktar\":20},{\"beden\":\"X35\",\"miktar\":20}]', '{\"renkId\":\"r-siyah\",\"olcuIdleri\":{\"X31\":\"pb-1\",\"X32\":\"pb-2\",\"X33\":\"pb-3\",\"X34\":\"pb-4\",\"X35\":\"pb-5\"}}', '$PI')")"; done
  SB=$(Q $DB -c "select octet_length(recete_sabit::text) from public.uretim where id = 'pe-1'")
  NS=$(Q $DB -c "select jsonb_array_length(recete_sabit) from public.uretim where id = 'pe-1'"); NZ=$(Q $DB -c "select count(*) from public.stok_rezervasyonlari where id like 'srez-pe-1-%'")
  echo "== R=$R D=$D · sabit reçete $NS satır, $SB bayt, rezervasyon $NZ satır"
  echo "P1 sabitleme (emir aç + sabitle + bağ + rezervasyon, tek işlem): $(echo $p1 | medyan) ms  [$p1 ]"
  echo "   yalnız sonuç hesabı (srec_emir_sonucu): $(echo $hesap | medyan) ms · bugünkü emir açma (uretim ekleme): $(echo $eski_ac | medyan) ms"
  # P2 teslim: Kesim adımı, X31 × 20. Atamalar önceden verilmiş; ölçülen fis_kes geri alınır (aynı atama 5 kez).
  ATA $DB po-eski pa-eski Kesim; ATA $DB pe-1 pa-sabit Kesim
  yo=$(YUK $DB po-eski Kesim pa-eski); ys=$(YUK $DB pe-1 Kesim pa-sabit)
  te=""; ts=""; for i in $(seq 1 $KOSU); do te="$te $(sure $DB "select public.fis_kes('$yo'::jsonb)")"; ts="$ts $(sure $DB "select public.fis_kes('$ys'::jsonb)")"; done
  # 150 kurulu değilken eski emrin aynı teslimi
  yeni $D0 $SABLON; KURGU $D0 $R 0; ATA $D0 po-eski pa-eski Kesim; y0=$(YUK $D0 po-eski Kesim pa-eski)
  t0=""; for i in $(seq 1 $KOSU); do t0="$t0 $(sure $D0 "select public.fis_kes('$y0'::jsonb)")"; done
  me=$(echo $te | medyan); ms=$(echo $ts | medyan); m0=$(echo $t0 | medyan)
  echo "P2 teslim (Kesim, X31 × 20, $(echo "$ys" | grep -o receteSatirId | wc -l) tüketim satırı): ürün reçetesi (eski emir) $me ms · sabit reçete $ms ms · fark $(awk -v a=$me -v b=$ms 'BEGIN{printf "%+.1f%%", (b-a)/a*100}')"
  echo "   150'siz eski emir teslimi $m0 ms → 150'li eski emir $me ms ($(awk -v a=$m0 -v b=$me 'BEGIN{printf "%+.1f%%", (b-a)/a*100}'))   [ürün: $te ] [sabit: $ts ] [150'siz: $t0 ]"
  # P3 iş verme (alt_yaz ile atama): eski emir ↔ sabit, başlamamış emir (kapı güncel sonucu hesaplar) ↔ başlamış emir
  ae=""; as=""; ab=""; a0=""; for i in $(seq 1 $KOSU); do
    ae="$ae $(sure $DB "select public.alt_yaz('{\"uretim_atamalari\":{\"satirlar\":[{\"id\":\"pq-e-$i\",\"uretim_id\":\"po-eski\",\"proses\":\"Saya\",\"beden_miktarlari\":{\"X31\":20},\"miktar\":20,\"verildi_mi\":true,\"tamamlandi_mi\":false,\"ek\":{}}],\"sil\":[]}}'::jsonb)")"
    as="$as $(sure $DB "select public.alt_yaz('{\"uretim_atamalari\":{\"satirlar\":[{\"id\":\"pq-s-$i\",\"uretim_id\":\"pe-2\",\"proses\":\"Saya\",\"beden_miktarlari\":{\"X31\":20},\"miktar\":20,\"verildi_mi\":true,\"tamamlandi_mi\":false,\"ek\":{}}],\"sil\":[]}}'::jsonb)")"
    ab="$ab $(sure $DB "select public.alt_yaz('{\"uretim_atamalari\":{\"satirlar\":[{\"id\":\"pq-b-$i\",\"uretim_id\":\"pe-1\",\"proses\":\"Saya\",\"beden_miktarlari\":{\"X31\":20},\"miktar\":20,\"verildi_mi\":true,\"tamamlandi_mi\":false,\"ek\":{}}],\"sil\":[]}}'::jsonb)")"
    a0="$a0 $(sure $D0 "select public.alt_yaz('{\"uretim_atamalari\":{\"satirlar\":[{\"id\":\"pq-0-$i\",\"uretim_id\":\"po-eski\",\"proses\":\"Saya\",\"beden_miktarlari\":{\"X31\":20},\"miktar\":20,\"verildi_mi\":true,\"tamamlandi_mi\":false,\"ek\":{}}],\"sil\":[]}}'::jsonb)")"; done
  GE=$(Q $DB -c "select case when (u.recete_sabit_bilgi ->> 'girdiOzet') = public.srec_girdi_ozet(g -> 'gler', g -> 'baglar', g -> 'bedenler') then 'aynı: tam hesap atlandı' else 'FARKLI: tam hesap' end from public.uretim u, public.srec_emir_girdi(u.id) g where u.id = 'pe-2'")
  echo "P3 iş verme (alt_yaz atama): 150'siz eski emir $(echo $a0 | medyan) · 150'li eski emir $(echo $ae | medyan) · sabit başlamamış $(echo $as | medyan) (girdi özeti $GE) · sabit başlamış $(echo $ab | medyan) ms"
  psql -X -q -d postgres -c "drop database if exists $D0" > /dev/null 2>&1
  [ "$R" = 600 ] && [ "$D" = 50 ] || psql -X -q -d postgres -c "drop database if exists $DB" > /dev/null 2>&1
done

# P3 sipariş kaydı (155 satır, alt_yaz) ve onaylı güncelleme — 600/50 kurgusunda
DB=sp_600_50; D0=sp0_kayit; yeni $D0 $SABLON; KURGU $D0 600 0
SAT() { echo "{\"siparis_kalemleri\":{\"satirlar\":[$(for i in $(seq 1 155); do printf '%s{"id":"pk-%s","siparis_id":"ps-1","urun_id":"p-m","renk":"Siyah","beden":"X3%s","miktar":%s,"ek":{"renkId":"r-siyah","olcuId":"pb-%s"}}' "$([ $i -gt 1 ] && echo ,)" $i $(( i % 5 + 1 )) $1 $(( i % 5 + 1 )); done)],\"sil\":[]}}"; }
k0=""; k1=""; for i in $(seq 1 $KOSU); do k0="$k0 $(sure $D0 "select public.alt_yaz('$(SAT 3)'::jsonb)")"; k1="$k1 $(sure $DB "select public.alt_yaz('$(SAT 3)'::jsonb)")"; done
# kaleme bağlı 155 satırın miktar güncellemesi (bağlı satır koruması çalışır): satırlar önce yazılıp bağlanır
sure $DB "select public.alt_yaz('$(SAT 3)'::jsonb)" commit > /dev/null; sure $D0 "select public.alt_yaz('$(SAT 3)'::jsonb)" commit > /dev/null
# kalem beden başına tek satır ister (KR112): ardışık 5 satır (5 ayrı beden) bir kalem → 31 kalem × 5 satır
for j in $(seq 0 30); do sure $DB "select public.srec_kalem_olustur('pkb-$j', 'ps-1', array(select 'pk-' || i from generate_series($((5 * j + 1)), $((5 * j + 5))) i))" commit > /dev/null; done
BAGLI=$(Q $DB -c "select count(*) from public.siparis_kalemleri where ek ? 'srecKalemId' and id like 'pk-%'")
SATB() { Q $1 -c "select jsonb_build_object('siparis_kalemleri', jsonb_build_object('sil', '[]'::jsonb, 'satirlar', jsonb_agg((to_jsonb(k) - 'olusturma') || jsonb_build_object('miktar', 4))))::text from public.siparis_kalemleri k where id like 'pk-%'"; }
u0=""; u1=""; YB0=$(SATB $D0); YB1=$(SATB $DB); for i in $(seq 1 $KOSU); do u0="$u0 $(sure $D0 "select public.alt_yaz('$YB0'::jsonb)")"; u1="$u1 $(sure $DB "select public.alt_yaz('$YB1'::jsonb)")"; done
echo "== P3 sipariş kaydı 155 satır (alt_yaz): yeni satırlar 150'siz $(echo $k0 | medyan) · 150'li $(echo $k1 | medyan) ms; güncelleme 150'siz $(echo $u0 | medyan) · 150'li ($BAGLI satır kaleme bağlı) $(echo $u1 | medyan) ms"
# Onaylı güncelleme: başlamamış pe-3'ün reçetesi siparişteki yeni değişiklikle güncellenir (600 satır / 50+1 değişiklik); ölçülen işlem geri alınır
K=$(Q $DB -c "select kalem_id from public.uretim_siparis_bag where emir_id = 'pe-3' limit 1")
sure $DB "select public.srec_degisiklik_yaz('ps-1', '$K', 'pd-yeni', '{\"id\":\"pd-yeni\",\"islem\":\"degistir\",\"hedefSatirId\":\"r-60-1\",\"varyantId\":\"pv-60-k\"}'::jsonb)" commit > /dev/null
sure $DB "select public.srec_siparis_onayla('ps-1', '$(Q $DB -c "select (public.srec_siparis_durum('ps-1', true)) ->> 'ozet'")')" commit > /dev/null
ES=$(Q $DB -c "select recete_sabit_bilgi ->> 'ozet' from public.uretim where id = 'pe-3'"); YS=$(Q $DB -c "select (srec_emir_sonucu(jsonb_build_object('$K', public.srec_kalem_g('$K', false)), (select jsonb_agg(jsonb_build_object('kalemId', '$K', 'olcuId', 'pb-' || b)) from generate_series(1, 5) b), 'pe-3', '[\"pb-1\",\"pb-2\",\"pb-3\",\"pb-4\",\"pb-5\"]'::jsonb)) ->> 'ozet'")
g=""; for i in $(seq 1 $KOSU); do g="$g $(sure $DB "select public.srec_emir_guncelle('pe-3', '$ES', '$YS')")"; done
echo "== P3 onaylı güncelleme (600 satır, 51 değişiklik; reçete + rezervasyon tek işlem): $(echo $g | medyan) ms  [$g ]"
[ -n "$KEEP" ] || psql -X -q -d postgres -c "drop database if exists $D0" -c "drop database if exists $DB" > /dev/null 2>&1
