#!/usr/bin/env bash
# 162 GERİ ALMA ve 156 YENİDEN KURULUM KİLİDİ — sunucu sınaması (4 Aralık). Yalnız yerel PostgreSQL.
# Kullanıcı kararı: "162'den sonra 156'nın yeniden çalıştırılması korumayı düşürmemeli. Eski paket yeniden kurulmaya çalışılırsa güvenle
# reddeden sürüm kontrolü." Eski 156 kopyası = main'deki (denetimsiz) dosya; yeni 156 = bu daldaki (dostça ret). SQL dosyaları
# /tmp altına kopyalanmış olmalı (postgres kullanıcısı çalışma ağacını okuyamaz):
#   /tmp/u156.sql (yeni 156) · /tmp/g156.sql (yeni 156 geri al) · /tmp/eski156.sql · /tmp/eski156g.sql (main'deki iki 156 dosyası)
#   /tmp/u162.sql · /tmp/g162.sql
# Durum: önce pasif-varyant-sina.sh b17_162 koşulur (Sünger kartı ölçüsüz yapılmış, 4 MM / 8 MM pasif, eski fişler iptal) → kopyası.
# GA: 162 geri alma · GK: 156 yeniden kurulum / geri alma kilidi, 162 tekrar, tam kaldırma, ilk kurulum.
cd "$(dirname "$0")"; gecen=0; kalan=0
bash pasif-varyant-sina.sh b17_162 >/dev/null 2>&1
DB=pv_kilit; psql -X -q -d postgres -c "drop database if exists $DB" -c "create database $DB template pv_sina"
Q() { psql -X -q -At -d $DB "$@"; }
JW="select set_config('request.jwt.claims', '{\"role\":\"authenticated\",\"email\":\"ali@atolye.local\"}', true)"
J() { Q -c "begin" -c "$JW" -c "$1" -c "commit" 2>&1 | grep -o 'KR[0-9]*' | head -1; }
ali() { Q -c "begin" -c "$JW" -c "set local role authenticated" -c "$1" -c "commit" 2>&1 | grep -o 'KR[0-9]*' | head -1; }
k() { if [ "$2" = "$3" ]; then gecen=$((gecen + 1)); echo "  ✓ $1"; else kalan=$((kalan + 1)); echo "  ✗ KALDI $1 — görülen [$2] · beklenen [$3]"; fi; }
# Dosyayı çalıştır: $2 = dur (ON_ERROR_STOP, SQL Editor gibi ilk hatada biter) ya da devam (hatadan sonra da satırları gönderir).
calis() { if [ "$2" = devam ]; then Q -f "$1" 2>&1; else Q -v ON_ERROR_STOP=1 -f "$1" 2>&1; fi; }
ilkhata() { grep -m1 'ERROR' | sed 's/^.*ERROR: *//' | cut -c1-150; }
surum() { Q -c 'select public.hy_surum()'; }
donus() { Q -c "select pg_get_function_result('public.hy_varyant_uygun(text,text,text,text)'::regprocedure)"; }
tetik() { Q -c "select string_agg(tgname, ',' order by tgname) from pg_trigger where not tgisinternal and tgname in ('hy_varyant_koru','hy_kart_koru','rct_recete_koru_hy','hy_hareket_koru','hy_varyant_etkin_koru')"; }
aktif_izler() { Q -c "select pg_get_triggerdef(oid) like '%aktif%' from pg_trigger where tgname = 'hy_varyant_koru'"; }
etkinlestir() { J "update public.stk_varyant set aktif = true where id = 'v-8'"; }
fis_geri() { J "update public.stk_hareket set iptal = false where id = 'hs-1'"; }
TETIK="hy_hareket_koru,hy_kart_koru,hy_varyant_etkin_koru,hy_varyant_koru,rct_recete_koru_hy"

echo "# 156 YENİDEN KURULUM KİLİDİ (162 kurulu)"
for kip in dur devam; do
  h=$(calis /tmp/eski156.sql $kip | ilkhata)
  k "GK1-$kip ESKİ 156 kopyası reddedilir (dönüş türü)" "$(echo "$h" | grep -c 'return type\|dönüş')" "1"
  k "GK1-$kip hiçbir şey değişmedi: sürüm 3, dönüş hy_neden, tetikleyiciler, hy_varyant_koru aktif'i izler" "$(surum)|$(donus)|$(tetik)|$(aktif_izler)" "3|hy_neden|$TETIK|t"
  k "GK1-$kip korumalar yerinde: etkinleştirme KR120, eski fişi geri alma KR126" "$(etkinlestir)|$(fis_geri)" "KR120|KR126"
done
echo "  · eski 156 hatası: $h"
h=$(calis /tmp/u156.sql dur | ilkhata)
k "GK2 YENİ 156 dostça reddeder (162 kurulu, hiçbir şey değişmedi)" "$(echo "$h" | grep -c '162')|$(surum)|$(donus)|$(aktif_izler)" "1|3|hy_neden|t"
echo "  · yeni 156 iletisi: $h"
# Eski geri alma kendi denetimiyle de durur (alanı dolu kart varsa). Kilidin kendisini görmek için alanların BOŞ olduğu kopya da sınanır.
h=$(calis /tmp/eski156g.sql dur | ilkhata)
k "GK3a ESKİ 156 GERİ ALMA (alanı dolu kartlar var) reddedilir, tetikleyiciler kalır" "$(echo "$h" | grep -c 'hiçbir şey değişmedi')|$(tetik)" "1|$TETIK"
echo "  · eski 156 geri alma iletisi: $h"
ASIL=$DB; DB=pv_kilit_bos; psql -X -q -d postgres -c "drop database if exists $DB" -c "create database $DB template $ASIL" 2>/dev/null
Q -c "set session_replication_role = replica" -c "update public.urunler set renk_kullanimi = null, olcu_kullanimi = null" >/dev/null
for kip in dur devam; do
  h=$(calis /tmp/eski156g.sql $kip | ilkhata)
  k "GK3b-$kip alanlar boşken ESKİ 156 GERİ ALMA bağımlılık kilidiyle reddedilir; tetikleyici / işlev / sütun kalır" "$(echo "$h" | grep -c 'depend\|bağımlı')|$(surum)|$(tetik)|$(Q -c "select count(*) from information_schema.columns where table_name = 'urunler' and column_name in ('renk_kullanimi','olcu_kullanimi')")" "1|3|$TETIK|2"
done
echo "  · kilit hatası: $h"
DB=$ASIL
k "GK3 korumalar yerinde" "$(etkinlestir)|$(fis_geri)" "KR120|KR126"
h=$(calis /tmp/g156.sql dur | ilkhata)
k "GK4 YENİ 156 geri alma dostça reddeder" "$(echo "$h" | grep -c '162')|$(tetik)" "1|$TETIK"
k "GK5 162 yeniden çalıştırılabilir (hata yok), sürüm 3, kilit yerinde" "$(calis /tmp/u162.sql dur | grep -c ERROR)|$(surum)|$(donus)|$(etkinlestir)" "0|3|hy_neden|KR120"

echo "# 162 geri alma"
rep() { Q -c "set session_replication_role = replica" "$@" >/dev/null; }
rep -c "insert into public.urunler (id, ad, kategori, renk_kullanimi, olcu_kullanimi) values ('h-gr', 'GERİ', 'Hammadde', 'renksiz', 'boyut')" \
    -c "insert into public.stk_varyant (id, urun_id, olcu_id, aktif) values ('v-gr', 'h-gr', 'o-4', false)" \
    -c "insert into public.stk_hareket (id, fis_id, varyant_id, urun_id, miktar, kaynak, iptal) values ('hgr', 'f-c', 'v-gr', 'h-gr', 1, 'Giriş', true)"
k "GA0 geri alma hatasız" "$(calis /tmp/g162.sql dur | grep -c ERROR)" "0"
k "GA1 geri almadan sonra serbest pasif yeniden SAYILIR (156 katı): KR122" "$(ali "select public.hy_kart_kullanim_degistir('h-gr', 'renksiz', 'boyut', 'renksiz', 'olcusuz')")" "KR122"
k "GA2 162 ile değiştirilmiş Sünger kartı OLDUĞU GİBİ kalır" "$(Q -c "select renk_kullanimi || '/' || olcu_kullanimi from public.urunler where id = 'h-sg'")" "renksiz/olcusuz"
k "GA3 etkinleştirme koruması kalır: Sünger 8 MM KR120" "$(etkinlestir)" "KR120"
k "GA4 hareket koruması kalır: Sünger eski fişi geri alma KR126" "$(fis_geri)" "KR126"
k "GA5 veri değişmedi: Sünger varyant / hareket" "$(Q -c "select string_agg(id || '=' || aktif, ',' order by id) from public.stk_varyant where id in ('v-4','v-8')")|$(Q -c "select string_agg(id || '=' || iptal, ',' order by id) from public.stk_hareket where id in ('hs-1','hs-2')")" "v-4=false,v-8=false|hs-1=true,hs-2=true"
h=$(calis /tmp/eski156.sql dur | ilkhata)
k "GK6 162 geri alındıktan sonra da ESKİ 156 reddedilir, korumalar kalır" "$(echo "$h" | grep -c 'return type\|dönüş')|$(surum)|$(aktif_izler)|$(etkinlestir)" "1|3|t|KR120"
k "GK6 YENİ 156 da reddeder" "$(calis /tmp/u156.sql dur | ilkhata | grep -c 162)" "1"
ASIL=$DB; DB=pv_kilit_bos2; psql -X -q -d postgres -c "drop database if exists $DB" -c "create database $DB template $ASIL" 2>/dev/null
Q -c "set session_replication_role = replica" -c "update public.urunler set renk_kullanimi = null, olcu_kullanimi = null" >/dev/null
k "GK7 ESKİ 156 geri alma da (alanlar boşken) bağımlılık kilidiyle reddedilir" "$(calis /tmp/eski156g.sql dur | ilkhata | grep -c 'depend\|bağımlı')|$(tetik)" "1|$TETIK"
DB=$ASIL

echo "# TAM KALDIRMA (162 geri alma dosyasındaki elle blok) + 156 yeniden + 162 yeniden"
sed -n '/^--     begin;/,/^--     commit;/p' /tmp/g162.sql | sed 's/^--     //' > /tmp/tam162.sql
k "GK8 tam kaldırma bloğu dosyadan okundu ve hatasız" "$(wc -l < /tmp/tam162.sql)|$(calis /tmp/tam162.sql dur | grep -c ERROR)" "12|0"
k "GK8 arada 156 tetikleyicisi işlevi bulamaz: varyant yazması HATAYLA reddedilir (veri değişmez)" "$(Q -c "begin" -c "$JW" -c "update public.stk_varyant set aktif = true where id = 'v-8'" -c "commit" 2>&1 | grep ERROR | grep -c 'hy_varyant_uygun')|$(Q -c "select aktif from public.stk_varyant where id = 'v-8'")" "1|f"
k "GK8 sonra YENİ 156 kurulur: sürüm 2, dönüş text, aktif izlenmez (162'siz 156 hâli)" "$(calis /tmp/u156.sql dur | grep -c ERROR)|$(surum)|$(donus)|$(aktif_izler)" "0|2|text|f"
k "GK8 162 yeniden kurulur: sürüm 3, hy_neden, etkinleştirme KR120, fiş KR126" "$(calis /tmp/u162.sql dur | grep -c ERROR)|$(surum)|$(donus)|$(etkinlestir)|$(fis_geri)" "0|3|hy_neden|KR120|KR126"

echo "# İLK KURULUM (156'sız taban: b17_150)"
DB=pv_kilit_taban; psql -X -q -d postgres -c "drop database if exists $DB" -c "create database $DB template b17_150"
k "GK9 YENİ 156 ilk kurulumda hatasız, tekrar çalıştırılabilir (162 yokken)" "$(calis /tmp/u156.sql dur | grep -c ERROR)|$(calis /tmp/u156.sql dur | grep -c ERROR)|$(surum)|$(donus)" "0|0|2|text"
k "GK9 yeni 156 geri alma (162 yokken) çalışır" "$(calis /tmp/g156.sql dur | grep -c ERROR)|$(Q -c "select to_regproc('public.hy_surum') is null")" "0|t"
echo "# GEÇMİŞTEKİ HER 156 SÜRÜMÜ (depo geçmişinde 4 ayrı uygula, 2 ayrı geri alma; /tmp/v156-<commit>.sql, /tmp/v156g-<commit>.sql)"
# Kullanıcı: "önceden gönderilmiş eski 156 dosyasının da 162'nin korumalarını düşüremediğini doğrula". Her sürüm 162 kurulu tabanda, iki
# kipte (ilk hatada dur / devam et). Geri alma kopyaları alanları boşaltılmış tabanda (yoksa kendi alan denetimleriyle zaten dururlar).
DB=pv_kilit_gecmis; psql -X -q -d postgres -c "drop database if exists $DB" -c "create database $DB template pv_sina" 2>/dev/null
for f in /tmp/v156-*.sql; do for kip in dur devam; do
  h=$(calis $f $kip | ilkhata)
  k "GK10 $(basename $f .sql)/$kip reddedilir, korumalar yerinde" "$(echo "$h" | grep -c 'return type')|$(surum)|$(donus)|$(tetik)|$(aktif_izler)|$(etkinlestir)|$(fis_geri)" "1|3|hy_neden|$TETIK|t|KR120|KR126"
done; done
Q -c "set session_replication_role = replica" -c "update public.urunler set renk_kullanimi = null, olcu_kullanimi = null" >/dev/null
for f in /tmp/v156g-*.sql; do for kip in dur devam; do
  h=$(calis $f $kip | ilkhata)
  k "GK11 $(basename $f .sql)/$kip (alanlar boş) bağımlılık kilidiyle reddedilir, korumalar yerinde" "$(echo "$h" | grep -c 'depend')|$(surum)|$(donus)|$(tetik)|$(aktif_izler)" "1|3|hy_neden|$TETIK|t"
done; done
echo "# İŞLEM DIŞI (satır satır) ÇALIŞTIRMA — begin / commit'i silinmiş eski kopyalar (/tmp/p156-*.sql), her biri hatadan sonra DEVAM eder"
# Bu kipte başarılı satırlar tek tek kalıcı olur. Beklenen: 162'nin korumaları (ayrı tetikleyiciler) ve kartların alanları KALIR;
# 156'nın kendi nesneleri eski hâline dönebilir (bilgi satırı).
for f in /tmp/p156-*.sql; do
  DB=pv_parca; psql -X -q -d postgres -c "drop database if exists $DB" -c "create database $DB template pv_sina" 2>/dev/null
  calis $f devam >/dev/null
  k "GK12 $(basename $f .sql) işlem dışı: etkinleştirme KR120, fiş KR126, hy_neden, Sünger alanı yerinde" "$(etkinlestir)|$(fis_geri)|$(donus)|$(Q -c "select renk_kullanimi || '/' || olcu_kullanimi from public.urunler where id = 'h-sg'")" "KR120|KR126|hy_neden|renksiz/olcusuz"
  echo "  · sonrası: hy_surum $(surum) · hy_varyant_koru aktif'i izliyor: $(aktif_izler) · tetikleyiciler $(tetik)"
done
for f in /tmp/p156g-*.sql; do
  DB=pv_parca; psql -X -q -d postgres -c "drop database if exists $DB" -c "create database $DB template pv_sina" 2>/dev/null
  calis $f devam >/dev/null
  k "GK13 $(basename $f .sql) işlem dışı (alanlı kartlar var): sütunlar ve alanlar kalır, etkinleştirme KR120, fiş KR126" "$(Q -c "select count(*) from information_schema.columns where table_name = 'urunler' and column_name in ('renk_kullanimi','olcu_kullanimi')")|$(Q -c "select renk_kullanimi || '/' || olcu_kullanimi from public.urunler where id = 'h-sg'")|$(etkinlestir)|$(fis_geri)" "2|renksiz/olcusuz|KR120|KR126"
  echo "  · sonrası (SINIR — 156'nın kendi korumaları): tetikleyiciler [$(tetik)] · hy_kart_kullanim_degistir $(Q -c "select to_regproc('public.hy_kart_kullanim_degistir') is not null") · hy_surum $(surum)"
done
echo "SONUÇ: $gecen geçti · $kalan kaldı"
