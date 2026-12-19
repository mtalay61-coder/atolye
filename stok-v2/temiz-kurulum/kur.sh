#!/usr/bin/env bash
# =====================================================================================================================
#  TEMİZ KURULUM ZİNCİRİ (17 Aralık 2026; plan: wplan stok-v2/tasarim/241-TEMIZ-KURULUM-PLANI.md, kararlar K-T1…K-T5)
# =====================================================================================================================
#  NE YAPAR: BOŞ bir PostgreSQL veritabanına uygulamanın bütün sunucu tarafını TEK SIRAYLA kurar ve sistemi yeni modelle (D1)
#  başlatır: eski tablolar ve işlevler (uygulama hâlâ kullanıyor — Tanımlar, ürün, cari, para fişi, kasa, sipariş, liste, çöp …),
#  yeni stok modeli (M1–M4-5b) ve mali gizlilik paketleri (M7-0a … M7b2). Kullanıcının kararı: "Yeni proje, uygulamanın hâlâ kullandığı
#  eski tablo ve işlevlere olan bağımlılığını ortadan kaldırmaz. Tek kurulum zinciri bunları da içermeli."
#
#  YALNIZ YEREL. Canlıya / Supabase'e bu betikle bir şey kurulmaz (Supabase'de kurulum ayrı, onaylı uygulama planıyla).
#
#  NEDEN BU SIRA: depoda canlının ilk şema dosyaları YOK (kurulum-betigi.sql başlığı). Bilinen en iyi yeniden kuruluş iki yerel zincirdir:
#    1) test/inceleme/codex-dort-taban.js — temel taban (eski tablolar + v2 + geçiş görünümleri + fiş defteri);
#    2) test/model2/den210y-kur.sh — canlıya kurulduğu belgelenen paketler, belgelenen sırada, her biri kendi önkoşul denetimiyle.
#  Bu betik ikisini birleştirir, ardından yeni model + gizlilik paketlerini sınamalarda kullanılan sırayla ekler (208 olduğu gibi kurulamıyor; eşdeğeri §4b-4 — 241 YÖ-1). DENEME VERİSİ
#  (tohum.sql, test/ekran/kurulum.sql, zincir-fikstur.sql) ZİNCİRE ALINMAZ — temiz kurulumda iş verisi yoktur.
#
#  BİLİNEN SINIRLAR (241 §10'da):
#   · Temel şema bir YENİDEN KURULUŞTUR: `stok-v2/test/eski-tablolar.sql` + `test/ekran/sema-tamamla.sql` (sütun türleri istemci şemasından
#     tahmin; depoda kaynağı olan 3 tür + kısıtlar `sema-kaynak-hizala.sql` ile kaynağa çekilir; kalan 183 sütun §4d `temel-sema.sql` ile açıkça tanımlanır, zorlanır, doğrulanır) + dört hizalama dosyası. Canlının şemasıyla aynı olduğu iddia edilmez. Gerçek projede temel şemanın kaynağı ayrı karardır.
#   · `supabase-taklit.sql` yalnız yerel: Supabase'in hazır verdiği auth şeması / rolleri taklit eder (Supabase'de ÇALIŞTIRILMAZ).
#
#  KULLANIM:  YONETICI_EPOSTA=yonetici@ornek.local stok-v2/temiz-kurulum/kur.sh <yeni_veritabani>
#    · veritabanı VARSA betik durur (üstüne kurulmaz; silme yapılmaz).
#    · ilk hatada durur; hangi adımda durduğunu yazar.
#    · TMPDIR verilirse ara dosyalar oraya yazılır.
#    · KUR_HARMANLAMA=en-US (varsayılan C): yerel veritabanı ICU en-US varsayılan harmanlamayla açılır — pilot Supabase `postgres`
#      veritabanının harmanlaması (datlocprovider i, datlocale en-US; 248 §2.3). P-2 adım 75 düşüşü (önkoşul parmak izinin sırası
#      harmanlamaya bağlıydı) bununla yerelde yeniden üretildi. libc lc_collate / lc_ctype C.UTF-8 kalır (en_US libc yereli her ortamda yok).
#  SUPABASE KİPİ (245 Ö-3):  KUR_KIP=supabase YONETICI_EPOSTA=… PGHOST=<yeni proje> PGUSER=… stok-v2/temiz-kurulum/kur.sh postgres
#    · Veritabanı OLUŞTURULMAZ (Supabase projesinde hazır); hedefin public şemasında tek bir tablo bile varsa DUR (canlı / dolu proje
#      üstüne kurulmaz — K-T2 (a): yalnız YENİ proje). Eski canlı proje kimliği host / kullanıcı / veritabanı adında geçerse bağlanmadan DUR.
#    · §0 taklidi ÇALIŞMAZ (gerçek projede auth şeması / roller hazır; taklidin `create or replace auth.jwt()` satırı gerçek işlevi
#      ezerdi). Yerine yalnız okuyan denetim: anon / authenticated / service_role rolleri, auth şeması, auth.jwt() / auth.uid() var mı.
#    · Başlamadan "KUR" yazılması istenir (stdin). Parola betiğe verilmez (psql sorar ya da kullanıcının ~/.pgpass'i).
#    · Gerçek Supabase'de bu kip ÖLÇÜLMEDİ; yalnız yerelde taklitli boş tabanda sınandı (241 §10.8).
#  ÇIKTI: son satırlarda kurulum parmak izi (bütün public işlev tanımlarının md5'i, tablo / görünüm sayısı) — iki temiz kurulumun aynı
#  sonucu verdiğini sınamak için.
# =====================================================================================================================
set -euo pipefail
cd "$(dirname "$0")/../.."
DB=${1:?"kullanım: YONETICI_EPOSTA=… $0 <yeni_veritabani>"}
: "${YONETICI_EPOSTA:?YONETICI_EPOSTA verilmeli (ilk Yönetici hesabı)}"
case "$DB" in *[!a-z0-9_]*|"") echo "veritabanı adı yalnız küçük harf / rakam / _"; exit 2;; esac
case "$YONETICI_EPOSTA" in *"'"*|*" "*) echo "e-posta geçersiz"; exit 2;; esac
export PGUSER=${PGUSER:-postgres} PGHOST=${PGHOST:-localhost}
IS=$(mktemp -d "${TMPDIR:-/tmp}/temiz-kurulum.XXXXXX"); trap 'rm -rf "$IS"' EXIT
E=stok-v2/editor; G=stok-v2/guvenlik; H=test/model2/den210y; M=stok-v2/model2; X=stok-v2/temiz-kurulum/dis
# Kurulum sürümü = istemcinin SURUM'u: sürüm kapısı (min_istemci_surum) bununla başlar → eski istemci yazamaz (241 Z-4).
SURUM=$(sed -n 's/^const SURUM = "\([0-9.]*\)".*/\1/p' src/015-sabitler.jsx | head -1)
[ -n "$SURUM" ] || { echo "SURUM okunamadı"; exit 2; }

KIP=${KUR_KIP:-yerel}
case "$KIP" in yerel|supabase) ;; *) echo "KUR_KIP yalnız 'yerel' ya da 'supabase'"; exit 2;; esac
if [ "$KIP" = yerel ]; then
  if [ "$(psql -X -At -d postgres -c "select count(*) from pg_database where datname = '$DB'")" != 0 ]; then
    echo "DUR — '$DB' zaten var. Temiz kurulum yalnız yeni veritabanına yapılır (silme bu betiğin işi değil)."; exit 1
  fi
  case "${KUR_HARMANLAMA:-C}" in
    C)     harm="lc_collate 'C.UTF-8' lc_ctype 'C.UTF-8'";;
    en-US) harm="locale_provider icu icu_locale 'en-US' lc_collate 'C.UTF-8' lc_ctype 'C.UTF-8'";;
    *) echo "KUR_HARMANLAMA yalnız 'C' ya da 'en-US'"; exit 2;;
  esac
  psql -X -q -d postgres -c "create database $DB template template0 encoding 'UTF8' $harm" > /dev/null
else
  # Eski canlı proje kimliği (prova-geri-yukle.sh ile aynı sabit): adlarda geçerse BAĞLANMADAN dur. Yeni proje kimliği bilinmediği için
  # olumlu eşleşme yapılamaz; ikinci koruma "public boş mu" denetimi (canlıda onlarca tablo var).
  case "$(printf '%s %s %s' "$PGHOST" "$PGUSER" "$DB" | tr '[:upper:]' '[:lower:]')" in
    *mqdgucoomgqcvhvgixbl*) echo "DUR — hedef ESKİ CANLI proje. Temiz kurulum yalnız yeni projeye yapılır (K-T2 (a))."; exit 1;; esac
  tablo=$(psql -X -At -v ON_ERROR_STOP=1 -d "$DB" -c "select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind in ('r','p','v','m')") \
    || { echo "DUR — hedefe bağlanılamadı"; exit 1; }
  [ "$tablo" = 0 ] || { echo "DUR — hedefin public şemasında $tablo tablo / görünüm var. Temiz kurulum yalnız BOŞ projeye yapılır (silme bu betiğin işi değil)."; exit 1; }
  echo "Hedef boş. Supabase kipinde kurulum başlayacak; onay için KUR yazın:"
  read -r onay || onay=""
  [ "$onay" = KUR ] || { echo "DUR — onay verilmedi; hiçbir şey kurulmadı."; exit 1; }
fi

ADIM=0
# ver: kip (crlf|lf) dosya — canlıya Editor'e yapıştırılarak kurulan dosyalar CRLF (den210y-kur.sh ile aynı kip: fis_satir_koru md5 önkoşulu).
ver() {
  ADIM=$((ADIM + 1))
  if [ "$1" = crlf ]; then sed 's/\r$//; s/$/\r/' "$2" > "$IS/adim.sql"; else cp "$2" "$IS/adim.sql"; fi
  # ON_ERROR_STOP: dosyadaki ilk hatada dur. Bilinen tek ihmal (den210y-kur.sh): Paket K'nin sonundaki salt okur doğrulama sorgusu
  # yerel tabanda olmayan eski `hesaplar` tablosuna bakar — paketin do bloğu kurulmuştur; bu hata için dosya hatasız sayılır.
  if ! psql -X -q -v ON_ERROR_STOP=1 -d "$DB" -f "$IS/adim.sql" > "$IS/cikti.txt" 2>&1; then
    if grep -q 'relation "public.hesaplar" does not exist' "$IS/cikti.txt" && [ "$(grep -c ERROR "$IS/cikti.txt")" = 1 ]; then
      printf '  ✓ %3d %-4s %s (bilinen ihmal: hesaplar)\n' "$ADIM" "$1" "$2"; return 0
    fi
    echo "DUR — adım $ADIM ($2): $(grep -m1 ERROR "$IS/cikti.txt" | cut -c1-300)"; exit 1
  fi
  printf '  ✓ %3d %-4s %s\n' "$ADIM" "$1" "$2"
}
sql() { ADIM=$((ADIM + 1)); printf '%s\n' "$2" > "$IS/adim.sql"
  if ! psql -X -q -v ON_ERROR_STOP=1 -d "$DB" -f "$IS/adim.sql" > "$IS/cikti.txt" 2>&1; then echo "DUR — adım $ADIM ($1): $(grep -m1 ERROR "$IS/cikti.txt" | cut -c1-300)"; exit 1; fi
  printf '  ✓ %3d sql  %s\n' "$ADIM" "$1"; }

# İŞ VERİSİ YOK DENETİMİ: bölüm sonlarında public şemasındaki her tablonun satır sayısı; kurulumun kendi ayar satırları dışında satır varsa
# DUR. İzinli ayar / kayıt satırları (paketlerin kurduğu tekil satırlar ve geri alma hak yedekleri) adıyla listelidir.
IZINLI="degisiklik kas_ayar stk_ayar stk2_ayar stk2_donem mali_gizlilik tanimlar stk2_a3_b3a_yedek stk2_a4o_yedek stk2_a4d_yedek stk2_m9_yedek fis_sayac stk2_neden birim"
veri_yok() {
  local dolu
  dolu=$(psql -X -At -d "$DB" -c "select string_agg(format('%s=%s', relname, n), ' ' order by relname) from (select c.relname,
    (xpath('/row/n/text()', query_to_xml(format('select count(*) n from public.%I', c.relname), false, true, '')))[1]::text::int n
    from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r') q
    where n > 0 and not relname = any(string_to_array('$IZINLI', ' '))")
  if [ -n "$dolu" ]; then echo "DUR — $1 sonrasında iş verisi var: $dolu"; exit 1; fi
  echo "  · $1: iş verisi satırı yok"
}

if [ "$KIP" = yerel ]; then
  echo "── 0. Supabase taklidi (YALNIZ YEREL)"
  ver lf stok-v2/test/supabase-taklit.sql
else
  echo "── 0. Supabase önkoşul denetimi (taklit ATLANDI; yalnız okur)"
  denetim=$(cat <<'SQL'
do $d$ declare eksik text[] := array[]::text[]; r text; begin
  foreach r in array array['anon', 'authenticated', 'service_role'] loop
    if not exists (select 1 from pg_roles where rolname = r) then eksik := eksik || ('rol ' || r); end if; end loop;
  if not exists (select 1 from pg_namespace where nspname = 'auth') then eksik := eksik || 'şema auth'::text; end if;
  if to_regprocedure('auth.jwt()') is null then eksik := eksik || 'auth.jwt()'::text; end if;
  if to_regprocedure('auth.uid()') is null then eksik := eksik || 'auth.uid()'::text; end if;
  if cardinality(eksik) > 0 then raise exception 'Supabase önkoşulu eksik: %', array_to_string(eksik, ', '); end if; end $d$;
SQL
)
  sql "roller + auth şeması + auth.jwt() / auth.uid()" "$denetim"
fi

echo "── 1. Temel taban (codex-dort-taban.js sırası; deneme verisi yok)"
# eski-tablolar.sql deneme satırları taşır (ür. 10032, S-100, c-1 …); geçiş işlevleri bunları v2 tablolarına TAŞIRDI (eski zincir sonra
# "clear" adımıyla kısmen siliyordu — lst_kayit, kas_cek, silinen_arsiv kalıyordu). Temiz zincirde yalnız YAPI alınır: satır başında
# `insert` ile başlayan bloklar ayıklanır (blok = sütun 0'da harfle başlayan satırdan bir sonrakine kadar).
awk '/^[A-Za-z]/ { tut = ($0 !~ /^insert/) } tut' stok-v2/test/eski-tablolar.sql > "$IS/eski-tablolar-yapi.sql"
grep -qi '^insert' "$IS/eski-tablolar-yapi.sql" && { echo "DUR — eski tablo yapısında insert kaldı"; exit 1; }
ver lf "$IS/eski-tablolar-yapi.sql"
perl -0ne 'print $1 if /(create or replace function public\.yetki_var_mi[\s\S]*?end \$\$;)/' rls-yazma.sql > "$IS/yetki.sql"
[ -s "$IS/yetki.sql" ] || { echo "DUR — rls-yazma.sql içinde yetki_var_mi bulunamadı"; exit 1; }
ver lf "$IS/yetki.sql"
for f in degisiklik-sayaci.sql silinen-arsiv.sql stok-v2/stok-v2.sql stok-v2/stok-v2-goc.sql stok-v2/cari-v2.sql stok-v2/cari-v2-goc.sql \
         stok-v2/alt-v2.sql stok-v2/kasa-v2.sql stok-v2/kasa-v2-goc.sql stok-v2/liste-v2.sql stok-v2/liste-v2-goc.sql rls-kimlik.sql \
         test/ekran/sema-tamamla.sql; do ver lf "$f"; done
# KAYNAKLI TÜR HİZALAMASI (A-1, görev 19): sema-tamamla'nın tahmin ettiği türlerden depoda kaynağı olanlar kaynak türüne çevrilir; sonra
# o kaynak dosyalar OLDUĞU GİBİ çalışır (sütunları artık var — `if not exists` geçer; tekil indeksleri kurulur). Ayrıntı dosya başında.
ver lf stok-v2/temiz-kurulum/sema-kaynak-hizala.sql
for f in cari-kodu.sql sezon-yili.sql barkod-semasi.sql satis-para-birimi.sql recete-gerceklesme.sql harici-barkod.sql kdv-orani.sql \
         siparis-ek.sql tablo-ek.sql; do ver crlf "$f"; done
# Geçiş işlevleri boş eski tablolarla çalışır: v2 tablolarına geçişi ve uygulamanın okuduğu uyum görünümlerini kurar (veri taşımaz — yok).
sql "v2 geçişi (görünümler)" "select public.stk_gecis(); select public.car_gecis(); select public.alt_gecis(); select public.kas_gecis(); select public.lst_gecis();"
ver lf stok-v2/fis-defteri.sql
ver lf stok-v2/fis-gece-denetimi.sql
veri_yok "temel taban"

echo "── 2. Canlıya kurulduğu belgelenen paketler (den210y-kur.sh sırası; zincir-fikstur.sql deneme verisi olduğu için YOK)"
for f in 1-kurulum 4-cari-kurulum 7-siparis-uretim-kurulum 9-kasa-kurulum 12-liste-kurulum 15-duzeltme 16-sifirla-kurulum 18-fis-defteri \
         19-fis-kural-ac 20-gece-denetimi 21-siparis-durum-kontrol; do ver crlf $E/$f.sql; done
ver crlf $G/12-uretim-sil-kur.sql; ver lf rls-yazma.sql; ver lf $H/hiza-surum.sql
ver crlf $G/27-b4-uygula.sql; ver crlf $G/28-b3a-uygula.sql; ver crlf $G/29-b3a2-uygula.sql; ver lf $G/31-yetki-ileti-uygula-satirsonu.sql
# 26 (B1, ad geçmişi: tanim_ad_gecmisi + renk adı değiştirme) CANLIDA KURULU (44-B1-B2-PAKET-1744-46.md: 27 Kasım; canlı sırası 27, 28, 29, 31, 26).
# den210y zincirinde de yoktu; 174 plan koruması (pln_bag_koru) bu tabloyu okur, yokken satış kaleminin miktar güncellemesi (alt_yaz) 42P01 ile düştü (a5.js S5-9b; başka güncelleme türleri ayrıca ölçülmedi).
ver crlf $G/26-b1-uygula.sql
for f in 52-k-uygula 59-v-uygula 62-o-uygula 71-s-uygula 73-y-uygula; do ver crlf $X/$f.sql; done
ver lf $X/78-r-uygula.sql
ver lf $G/156-hammadde-renk-olcu-uygula.sql; ver lf $H/kapi-186.sql; ver lf $G/163-tuketim-hassasiyet-r18-uygula.sql
ver lf $G/174-plan-kaydi-uygula.sql; ver lf $H/kapi-283.sql; ver lf $X/178-rezervasyon-tuketim-uygula.sql; ver lf $G/180-cari-tutar-denetimi-uygula.sql
ver lf $H/hiza-sonuc-jsonb.sql; ver lf $H/hiza-uretim-ambalaj-jsonb.sql; ver lf $H/hiza-uretim-olusturma-asama.sql
ver lf $G/196-is-verme-iptal-uygula.sql; ver lf $H/kapi-293.sql; ver lf $G/186-b2-fis-tur-yetkisi-uygula.sql
ver lf urun-renk-gorselleri.sql; ver lf $G/199-uretim-silme-koruma-uygula.sql
ver lf $H/kapi-485.sql; ver lf $G/210-rez-sunucu-hesap-uygula.sql
# 208 (üretim silme kilit sırası; canlıda kurulu — 229 §7) OLDUĞU GİBİ ZİNCİRE GİREMEZ: önkoşulu canlıya hizalı gövdeleri ister (zincirde uretim_sil
# yalnız yorumlarla farklı, fis_iptal M7b1 sarmalayıcısı). Eşdeğeri §4b-4'te: temiz-kurulum/208-esdegeri.sql (17 Aralık; 241 YÖ-1, k208.js R-5 / R-6).
veri_yok "belgelenen paketler"

echo "── 3. Yeni stok modeli (M1–M4-5b) — model 2 sınamalarındaki sıra: M7-0a önce (den210_m70a şablonu), sonra M1…"
ver lf $M/M7-0a-yazma-korumasi.sql
for f in M1-temel M2-ayirma M3-uretim M4-mali M4-2-hakedis-taslak M4-3-hakedis-onay M4-4-hakedis-duzeltme M4-5-s3-butunluk M4-5b-pasif-varyant; do
  ver lf $M/$f.sql; done

echo "── 4. Mali gizlilik paketleri (den210y_m7b … m7g sırası)"
ver lf $M/M7b1-fis-satir-koru.sql
ver lf $M/M7-0b1-fiyat-gizliligi.sql
ver lf test/model2/taban-cop-olusturma.sql
ver lf $M/M7b1-cari-tutar-gizliligi.sql
ver lf $M/M7b1-cari-fis-kasa-gizliligi.sql
ver lf $M/M7b2-siparis-fiyat-gizliligi.sql
ver lf $M/M7b3-teklif-fatura-gizliligi.sql   # 7b-3 (17 Aralık): teklif / fatura (eski liste) maskesi + sunucudan güvenli teklif → sipariş dönüşümü (M7b2'den SONRA: mg__siparis_yazma_denetlenir'i genişletir)
ver lf $M/M7b2b-satinalma-planla.sql   # B-1 (17 Aralık): satın alma planlaması tek sunucu işlemi — bölünen kalan parça fiyatı sunucudaki satırdan (M7b3'ten SONRA: aynı yazma kapısı listesine bir ad)

echo "── 4b. A5 satış sevki (M5; kapsam 242) — gizlilik paketlerinden SONRA: stk2_ihtiyac_v / stk2_a3_ih_toplam / stk2_s3_bagla son tanımları üstüne kurulur"
ver lf $M/M5-satis-sevki.sql
echo "── 4b-2. Dilim 8 fatura (M8; kapsam 243) — M5'ten SONRA (bagla SEV koşulu), sıkılaştırmadan ÖNCE"
ver lf $M/M8-fatura.sql
echo "── 4b-3. D-7 ürün kartı yetkisi (241 §10.5 YÖ-4) — yalnız cari yazma yetkisi ürün kartını değiştiremez; stok / tanımlar düzenleme aranır"
ver lf stok-v2/temiz-kurulum/d7-urun-karti-yetkisi.sql
echo "── 4b-4. 208 eşdeğeri (241 §10.5 YÖ-1) — fiş ↔ üretim kilit sırası tek yöne: ÜRETİM → fiş (208 gövdeleri; fis_iptal özgün gövdesi M7b1 adıyla)"
ver lf stok-v2/temiz-kurulum/208-esdegeri.sql
echo "── 4b-5. E-1 kesin fatura mali düzeltmesi + fiziksel iade (M9; kapsam 244) — M8'den SONRA, sıkılaştırmadan ÖNCE"
ver lf $M/M9-fatura-duzeltme.sql
echo "── 4b-6. D1 sipariş → üretim akışı (M10; tasarım 246) — M9'dan SONRA, sıkılaştırmadan ÖNCE: köken tablosu, planlama, plan geri alma, köken korumaları, Teslim Al + kaynak siparişe ayırma"
ver lf $M/M10-siparis-uretim.sql
veri_yok "yeni model + gizlilik + A5"

echo "── 4c. Canlıdaki yetki sıkılaştırmalarının eşleniği (2-sikilastir ERP kısmı kilitsiz + 16 özgün) — 17 Aralık ölçümü: bu adım yokken anon 55 fonksiyon çalıştırıyordu"
ver lf stok-v2/temiz-kurulum/sikilastir-esdegeri.sql
ver crlf $G/16-varsayilan-yetki-kapat.sql
# 6-fk-dogrula (canlıda 4 Kasım; ACIK-ISLER.md): stk_hareket kalem FK'leri NOT VALID kalmasın (bu adım yokken zincirde ikisi doğrulanmamıştı).
ver crlf $G/6-fk-dogrula.sql
sql "anon yalnız yonetici_mi" "do \$\$ begin if (select count(*) from pg_proc p where p.pronamespace = 'public'::regnamespace and has_function_privilege('anon', p.oid, 'execute') and p.proname <> 'yonetici_mi') <> 0 then raise exception 'anon çalıştırabiliyor'; end if; end \$\$;"

echo "── 4d. Açık temel şema tanımı (241 YÖ-3) — kaynaksız 183 sütunun türü / varsayılanı / boş bırakılabilirliği + gerekli kısıtlar; fark → DUR"
ver lf stok-v2/temiz-kurulum/temel-sema.sql

echo "── 4e. İşlem izi (M7b4; dilim 6) — EN SONDA: stk2 fatura görünümlerini (M8 / M9) ve sıkılaştırma sonrası sütun haklarını kimlik kuralıyla yeniden kurar"
# 17 Aralık (dar kapanış): M7b3'ün hemen ardındayken M8 / M9 sonradan kurulduğundan stk2_fatura_v / _duzeltme_v / _iade_v e-posta sütunlarını geri getirirdi.
ver lf $M/M7b4-islem-izi.sql   # işlemi yapan sunucu kimliğinden; gecmis izni bayraktan bağımsız; e-posta / uuid okuma yanıtlarında yok; zorunlu iz (islem_izi) aynı işlemde

echo "── 4f. Eski fatura arşivi (eski_faturalar) uygulama rollerine yazmaya kapalı (E-7 / 5-K1 açığı; kullanıcı kararı 17 Aralık) — tablo / veri / okuma aynen"
# Hak düzenlemesi olduğundan hak yeniden kuran adımların (4c sıkılaştırma, 4e M7b4) ARDINDA. İstemci bu tabloyu kullanmaz (faturalar → lst_kayit).
ver lf stok-v2/temiz-kurulum/eski-faturalar-yazma-kapat.sql

echo "── 4g. 7a ücret / maaş gizliliği (M11; plan 247) — M7b4'ten SONRA: arsiv_oku / cop_oku'yu sarar; Tanımlar maaş / ücret ayrı kapalı tabloda"
ver lf $M/M11-ucret-maas-gizliligi.sql   # okuma ucret.gor; yazma ucret.tanimla + gor (B6); sunucuda maaş tahakkuku (maas_tahakkuk_durumu / _kes)

echo "── 4h. Elle mali fişte türe özel işlem yetkisi + tutar görme (M12; pilot K-1 bulgusu, 19 Aralık) — 186 tetiğini yeniden tanımlar, kasa tetiği ekler"
ver lf $M/M12-mali-fis-yetkisi.sql   # Alış / Tahsilat / Ödeme / Gider: muhasebe / fişler; Satış + sipariş; cari kaydetme tek başına yetmez; S-3 görme

echo "── 4i. Okuma yetkisi (M13; pilot K-1 açık okuma bulgusu, 19 Aralık) — cari kişisel bilgi / tam sipariş / fiş ve kasa hareketi modül görüntülemesine bağlı"
ver lf $M/M13-okuma-yetkisi.sql   # cariler / siparisler sütun hakkı + cariler_oku / siparisler_oku; fiş-kasa kısıtlayıcı politika; okuma işlevleri satır kuralı

echo "── 5. Başlangıç: ilk Yönetici, D1, sürüm kapısı, gizlilik bayrakları"
# Tanımlar: yalnız ilk Yönetici + giriş açık (öteki tanımlar uygulamadan girilir — 241 Z-6). Hesap ve yetkiler açıkça atanır (K-T4).
sql "ilk Yönetici + giriş açık" "insert into public.tanimlar (id, veri) values ('tekil', '{}'::jsonb) on conflict (id) do nothing;
update public.tanimlar set veri = coalesce(veri, '{}'::jsonb)
  || jsonb_build_object('girisAktifMi', true,
       'kullanicilar', jsonb_build_array(jsonb_build_object('id', 'u-yonetici', 'kullaniciAdi', 'Yönetici', 'eposta', lower('$YONETICI_EPOSTA'), 'rol', 'Yönetici')))
 where id = 'tekil';"
# D1 (K-T1): kurulum D0 ile başlar; veri olmadığından G-1 / G-2 boş geçer. Açma Yönetici işlevi; SQL Editor (jwt boş) bunu çağırabilir.
sql "D1 açılışı" "select public.stk2_donem_ac('D1');"
sql "sürüm kapısı = $SURUM" "update public.stk_ayar set min_istemci_surum = '$SURUM' where id = 'tekil';"
sql "gizlilik bayrakları (urunler, cari, siparis, teklif) AÇIK" "select public.mali_gizlilik_ayarla('urunler', true); select public.mali_gizlilik_ayarla('cari', true); select public.mali_gizlilik_ayarla('siparis', true); select public.mali_gizlilik_ayarla('teklif', true);"

echo "── 6. Kurulum özeti"
psql -X -At -v ON_ERROR_STOP=1 -d "$DB" -c "select 'açık dönem: ' || acik_donem from public.stk2_ayar where id = 'tekil'" \
  -c "select 'sürüm kapısı: ' || min_istemci_surum from public.stk_ayar where id = 'tekil'" \
  -c "select 'gizlilik: ' || string_agg(tablo || '=' || case when etkin then 'açık' else 'kapalı' end, ', ' order by tablo) from public.mali_gizlilik" \
  -c "select 'tablolar: ' || count(*) filter (where relkind = 'r') || ' · görünümler: ' || count(*) filter (where relkind = 'v') from pg_class where relnamespace = 'public'::regnamespace" \
  -c "select 'harmanlama: ' || d.datlocprovider::text || ' / ' || coalesce(to_jsonb(d) ->> 'datlocale', to_jsonb(d) ->> 'daticulocale', d.datcollate) from pg_database d where d.datname = current_database()" \
  -c "select 'işlevler: ' || count(*) || ' · parmak izi: ' || md5(string_agg(md5(pg_get_functiondef(oid)), '' order by oid::regprocedure::text collate \"C\")) from pg_proc where pronamespace = 'public'::regnamespace and prokind = 'f'" \
  -c "select 'iş verisi satırı: ' || (select count(*) from public.urunler) + (select count(*) from public.cariler) + (select count(*) from public.siparisler) + (select count(*) from public.stk2_fis) + (select count(*) from public.car_hareket) + (select count(*) from public.stk_fis)"
echo "TEMİZ KURULUM TAMAM: $DB ($ADIM adım)"
