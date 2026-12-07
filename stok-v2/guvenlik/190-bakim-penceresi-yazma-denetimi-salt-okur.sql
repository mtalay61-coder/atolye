-- 190 — BAKIM PENCERESİ YAZMA DENETİMİ (`191` bakım penceresi planı) — SALT OKUR
--
-- NEDEN: kullanıcı (7 Aralık): "bakım penceresi sonunda test fişleri hariç gerçek iş fişi sayısı sıfır olmalı. Ayrıca yalnız fiş sayımı,
-- fiş oluşturmayan bütün yazmaların durduğunu kanıtlamaz." Fiş açmadan yazan çok yol var (sipariş / ürün / cari kartı düzenleme, Tanımlar,
-- üretim ataması, rezervasyon, çöp, kasa ayarı, görsel …). Bu sorgu pencerenin başında `public` şemasının HER tablosunun özetini alır
-- (satır sayısı + bütün satırların içeriğinden md5), sonunda aynısını alıp karşılaştırır. Test siparişinin satırları karşılaştırma dışında
-- tutulur; geri kalan tek bir satırın eklenmesi, silinmesi ya da TEK BİR ALANININ değişmesi o tabloyu FARK yapar.
--
-- NASIL (iki koşu, aynı dosya):
--   1. BAŞLANGIÇ — pencere açılır açılmaz, hiçbir kurulumdan ve test işleminden ÖNCE: `girdi`de `baslangic` null bırakılır, çalıştırılır.
--      İlk satırın (sıra 0, "ANLIK GÖRÜNTÜ") `simdi` hücresindeki metin OLDUĞU GİBİ kopyalanıp saklanır (kayıt defterine de yapıştırılır).
--   2. BİTİŞ — test ve 189 bittikten sonra: o metin `baslangic`a (tek tırnak içinde) yapıştırılır, `siparis` ve `dokunulan` doldurulur,
--      çalıştırılır. FARK satırı kalmamalı; BİLGİ satırları okunur (aşağıda).
--   Ara koşu (ör. 283'e geçen cihazlar açıldıktan sonra) aynı biçimde yapılabilir: aradaki yazmaları ayrıca gösterir.
--
-- KARŞILAŞTIRMA KURALLARI:
--   * Test kapsamı (sayılmaz): test siparişi, kalemleri (bölünen dahil; sipariş çöpteyse çöp kaydı), emir(ler) ve atamaları, rezervasyonu,
--     test fişleri ve onların stok / cari / kasa satırları, 178 izi, 174 plan istek kaydı, bunların silinme arşivi. Kapsam `189` ile aynı
--     bağlarla bulunur.
--   * `dokunulan`: testin bilerek DEĞİŞTİRDİĞİ, pencereden önce var olan kartlar — test müşterisi, test ürünü, reçetedeki hammadde(ler), işi
--     alan personel (cariler / urunler kimlikleri). Yerel provada ölçüldü: teslim ve geri alma bu kartların `ek` (yazma izi), `surum` ve
--     mamulde `recete_gerceklesme` alanlarını yazar. Bu satırlar YALNIZ bu dört alan dışında karşılaştırılır (ad, fiyat, reçete, bakiye
--     alanı … değişirse FARK). Liste pencereden ÖNCE belirlenir ve iki koşuda AYNI girilir (görüntü bu listeyle alınır; farklıysa FARK).
--     Bitişte testin dokunduğu bir kart listede yoksa ayrıca FARK verilir.
--   * Günlük tabloları (`gunluk`, `silinen_arsiv`, `stk_istemci_iz`): yalnız eklenir. Pencereden ÖNCEKİ satırlar aynı kalmalı (geç gelen
--     eski tarihli kayıt da FARK); pencerede eklenenler kullanıcı / cihaz / sürüm kırılımıyla BİLGİ. `test_cihazlar` doldurulursa başka
--     cihazdan gelen günlük satırı FARK. `silinen_arsiv`de test kapsamı ve Tanımlar açılış görüntüsü dışındaki yeni satır FARK.
--   * Sayaçlar (`degisiklik` — tablo başına yazma sayacı; `fis_sayac` — günlük fiş numarası): pencere günü öncesi aynı kalmalı; pencerede
--     artan sayaçlar BİLGİ (hangi tablolara yazıldığını gösterir).
--   * `stk_ayar`: yalnız kapı (`min_istemci_surum` = 1.744.283) ve 178 / 180'in eklediği kurulum damgaları (`rez_tuketim_kurulum`,
--     `car_tutar_kurulum`, dolu) değişebilir; başka her değişiklik — izin listesinde olmayan YENİ alan ve kaldırılan alan dahil — FARK.
--   * Pencerede yeni açılan tablolar (`pln_istek` 174, `rez_tuketim_iz` 178): test kapsamı dışında satır FARK.
--   * Ayrıca açıkça: pencerede oluşturulan ya da iptal edilen TEST DIŞI fiş = 0; `storage.objects`'te pencerede yeni ya da güncellenen
--     dosya = 0 (0 TAMAM, pozitif FARK; tablo / yetki / zaman sütunu yoksa ÖLÇÜLEMEDİ).
--   * `pg_stat_user_tables` yazma sayıları (ekleme + güncelleme + silme) yalnız BİLGİ: içeriği aynı kalan ama yazılmış tabloyu gösterir
--     (ör. test rezervasyonu eklendi + silindi). Bu sayılar sunucu yeniden başlarsa sıfırlanır; kanıt değil, ipucudur.
--
--   * Personel dışı yazanlar da FARK verir (bilerek susturulmadı): müşteri sitesi / portal (`site_*` tabloları: talep, kayıt, giriş,
--     oturum), zamanlanmış görevler (`gun_sonu_gonderim` — gün sonu raporu günde bir satır; site bildirimi kaydı). Bunlar açıklamada
--     "DIŞ KAYNAK" diye işaretlenir; pencere gün sonu saatine denk getirilmez, site talebi gelirse kullanıcı satırı görüp açıklar.
--
-- NE KANITLAMAZ (sınırlar): `public` dışındaki şemalar (`auth` oturumları, girişler) karşılaştırılmaz — girişler `gunluk`te görünür.
-- Pencerede yazılıp aynı değere geri döndürülen satır içerik olarak görünmez (yalnız pg_stat ipucu). md5 karşılaştırması tablonun bütün
-- satırlarını okur: büyük tablolarda birkaç saniye sürebilir. Başlangıç koşusu sırasında yazılan satır iki tarafa da girmeyebilir —
-- başlangıç ancak bütün cihazlar kapatıldıktan / iş durduktan sonra alınır.
--
-- YEREL SINAMA: `test/inceleme/claude-pencere-190.js` (sonuç `…-sonuc.txt`).
-- SQL Editor kuralı: dosyada dolar işareti yok. Tek SELECT; dinamik okuma `query_to_xml` ile (yalnız SELECT çalıştırır).

with girdi as (   -- >>> GİRDİ (yalnız bu bölüm düzenlenir)
  select
    'BURAYA-TEST-SIPARIS-NO'::text  as siparis,      -- test siparişinin no'su ya da kimliği (başlangıçta henüz yoksa da yazılabilir)
    array[]::text[]                 as dokunulan,    -- BAŞLANGIÇTA DA AYNI liste girilir (görüntü bu listeyle alınır); ör. array['test-musteri-id','test-urun-id','hammadde-id','personel-cari-id']
    array[]::text[]                 as test_cihazlar,-- testin yapıldığı cihaz(lar)ın kimliği (gunluk.ayrinti->>'cihaz'); boşsa yalnız BİLGİ
    null::text                      as baslangic     -- BİTİŞ koşusunda: başlangıç koşusunun "ANLIK GÖRÜNTÜ" metni '…' içinde
),                 -- <<< GİRDİ
b as (select g.*, g.baslangic::jsonb bj, (g.baslangic::jsonb ->> 'zaman')::timestamptz bz from girdi g),
oynak as (select array['ek', 'surum', 'recete_gerceklesme', 'guncelleme']::text[] v),
-- ── TEST KAPSAMI (189 ile aynı bağlar) ──
sip_t as (select s.id, s.cari_id from public.siparisler s, girdi g where s.id = g.siparis or s.siparis_no = g.siparis),
sip_c as (select distinct x.veri -> 'veri' ->> 'id' id, x.veri -> 'veri' ->> 'cariId' cari_id
          from public.cop x, girdi g where x.tur = 'siparis' and (x.veri -> 'veri' ->> 'id' = g.siparis or x.veri -> 'veri' ->> 'siparisNo' = g.siparis)
            and not exists (select 1 from sip_t)),
s1 as (select * from (select * from sip_t union all select * from sip_c) z where (select count(*) from sip_t) + (select count(*) from sip_c) = 1),
k as (select kl.id, kl.urun_id, kl.planlama from public.siparis_kalemleri kl join s1 on kl.siparis_id = s1.id
      union all
      select x ->> 'id', x ->> 'urunId', x -> 'planlama' from public.cop y, s1, jsonb_array_elements(y.veri -> 'veri' -> 'kalemler') x
      where y.tur = 'siparis' and y.veri -> 'veri' ->> 'id' = s1.id and not exists (select 1 from sip_t)),
u_id as (select x.id from public.uretim x, s1 where x.rezervasyon_siparis_id = s1.id
           or x.siparis_no in (select planlama ->> 'referansNo' from k where coalesce(planlama ->> 'referansNo', '') <> '')
         union select h.uretim_id from public.stk_hareket h, s1 where h.uretim_id is not null and h.rezervasyon_siparis_id = s1.id),
f as (select x.id, x.cari_id, x.olusturma from public.stk_fis x, s1
      where x.siparis_id = s1.id or x.cari_id = s1.cari_id or x.uretim_id in (select id from u_id)
         or x.id in (select h.fis_id from public.stk_hareket h where h.siparis_id = s1.id or h.gecmis_siparis_id = s1.id
                       or h.rezervasyon_siparis_id = s1.id or h.uretim_id in (select id from u_id)
                       or h.kalem_id in (select id from k) or h.gecmis_kalem_id in (select id from k))),
kimlik as (   -- test kapsamındaki bütün satır kimlikleri (tablo ayrımı gerekmez: kimlikler önekli ve tekil)
  select id from s1 union select id from k union select id from u_id
  union select id from public.uretim_atamalari where uretim_id in (select id from u_id)
  union select id from public.stok_rezervasyonlari where siparis_id in (select id from s1)
  union select id from f
  union select id from public.stk_hareket where fis_id in (select id from f)
  union select id from public.car_hareket where fis_id in (select id from f)
  union select id from public.kas_hareket where fis_id in (select id from f)
  union select id from public.cop where tur = 'siparis' and veri -> 'veri' ->> 'id' in (select id from s1)
  union select id from public.uretim_silinen where id in (select id from u_id)),
-- 174 / 178 tabloları kurulumdan önce yok: kimlikleri dinamik okunur (tablo yoksa boş)
iz_k as (select case when to_regclass('public.rez_tuketim_iz') is null then '{}'::text[]
           else string_to_array(coalesce((xpath('/row/a/text()', query_to_xml(format(
             'select string_agg(id::text, %L) a from public.rez_tuketim_iz where fis_id = any(%L::text[])',
             ',', (select coalesce(array_agg(id), '{}') from f)::text), false, true, '')))[1]::text, ''), ',') end a),
pln_k as (select case when to_regclass('public.pln_istek') is null then '{}'::text[]
           else string_to_array(coalesce((xpath('/row/a/text()', query_to_xml(format(
             'select string_agg(istek, %L) a from public.pln_istek where sonuc::text like any(%L::text[])',
             ',', (select coalesce(array_agg('%"' || id || '"%'), '{}') from (select id from k union select id from u_id) z)::text), false, true, '')))[1]::text, ''), ',') end a),
tum_kimlik as (select array_remove(array(select id from kimlik) || (select a from iz_k) || (select a from pln_k), '') a),
-- ── TABLOLAR ──
ozel as (select array['stk_ayar', 'gunluk', 'silinen_arsiv', 'stk_istemci_iz', 'degisiklik', 'fis_sayac']::text[] a),
tablo as (
  select c.relname::text t,
         case when exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attname = 'id' and not a.attisdropped) then 't.id::text'
              when exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attname = 'istek' and not a.attisdropped) then 't.istek'
              else null end anahtar
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind = 'r' and not (c.relname::text = any((select a from ozel)::text[]))),
ozet as (
  select t.t, t.anahtar,
    (xpath('/row/n/text()', q))[1]::text::bigint n,
    coalesce((xpath('/row/m/text()', q))[1]::text, '') m,
    coalesce((select s.n_tup_ins + s.n_tup_upd + s.n_tup_del from pg_stat_user_tables s where s.schemaname = 'public' and s.relname = t.t), 0) yazma
  from tablo t cross join lateral query_to_xml(format(
    'select count(*) n, coalesce(md5(string_agg(h, %L order by h)), %L) m from (select md5(case when %s then (to_jsonb(t) - %L::text[])::text else to_jsonb(t)::text end) h from public.%I t where not coalesce(%s, false)) z',   -- coalesce: kimliği boş satır özetten düşmesin
    '', '',
    case when t.anahtar is null then 'false' else format('%s = any(%L::text[])', t.anahtar, (select dokunulan from girdi)::text) end,
    (select v from oynak)::text, t.t,
    case when t.anahtar is null then 'false' else format('%s = any(%L::text[])', t.anahtar, (select a from tum_kimlik)::text) end
  ), false, true, '') q),
-- Günlük tabloları: pencereden ÖNCEKİ satırlar (başlangıçta: hepsi)
gun_sinir as (select coalesce((select bz from b), now()) z),
log_ozet as (
  select l.t,
    (xpath('/row/n/text()', q))[1]::text::bigint n, coalesce((xpath('/row/m/text()', q))[1]::text, '') m
  from (values ('gunluk'), ('silinen_arsiv'), ('stk_istemci_iz')) l(t)
  cross join lateral query_to_xml(format(
    'select count(*) n, coalesce(md5(string_agg(md5(to_jsonb(t)::text), %L order by md5(to_jsonb(t)::text))), %L) m from public.%I t where t.zaman < %L::timestamptz',
    '', '', l.t, (select z from gun_sinir)::text), false, true, '') q
  where to_regclass('public.' || l.t) is not null),
fs_ozet as (select count(*) n, coalesce(md5(string_agg(onek || '|' || gun || '|' || son, ',' order by onek, gun)), '') m
            from public.fis_sayac where gun < to_char((select z from gun_sinir) at time zone 'Europe/Istanbul', 'YYMMDD')),
ayar as (select to_jsonb(a) j from public.stk_ayar a where id = 'tekil'),
sayac as (select sayaclar j from public.degisiklik where id = 'tekil'),
-- Görseller (storage.objects): tablo yoksa, okuma yetkisi yoksa ya da zaman sütunları yoksa SAYILMAZ → ÖLÇÜLEMEDİ (sorgu hata verip
-- bütün sonucu düşürmesin diye önce denetlenir). Yeni dosya = pencerede oluşturulan; güncellenen = önceden var olup pencerede değişen.
dosya as (
  select case when to_regclass('storage.objects') is null then 'storage.objects tablosu yok'
              when not has_table_privilege(to_regclass('storage.objects'), 'SELECT') then 'storage.objects okuma yetkisi yok'
              when (select count(*) from pg_attribute a where a.attrelid = to_regclass('storage.objects') and a.attname in ('created_at', 'updated_at') and not a.attisdropped) <> 2
                then 'storage.objects zaman sütunları (created_at / updated_at) yok'
              when (select bz from b) is null then 'başlangıç zamanı yok' end engel),
dosya_say as (
  select (select engel from dosya) engel,
         case when (select engel from dosya) is null then (xpath('/row/y/text()', q))[1]::text::bigint end yeni,
         case when (select engel from dosya) is null then (xpath('/row/g/text()', q))[1]::text::bigint end guncel
  from (select case when (select engel from dosya) is null then query_to_xml(format(
          'select count(*) filter (where created_at >= %L::timestamptz) y, count(*) filter (where created_at < %L::timestamptz and updated_at >= %L::timestamptz) g from storage.objects',
          (select bz from b)::text, (select bz from b)::text, (select bz from b)::text), false, true, '') end q) z),
-- ── ANLIK GÖRÜNTÜ (her koşuda üretilir; BAŞLANGIÇ koşusununki saklanır) ──
goruntu as (
  select jsonb_build_object(
    'zaman', now(),
    'dokunulan', to_jsonb((select dokunulan from girdi)),
    't', (select jsonb_object_agg(t, jsonb_build_array(n, m, yazma)) from ozet),
    'log', (select jsonb_object_agg(t, jsonb_build_array(n, m)) from log_ozet),
    'fs', (select jsonb_build_array(n, m) from fs_ozet),
    'ayar', (select j from ayar),
    'sayac', (select j from sayac))::text metin),
-- ── KARŞILAŞTIRMA (yalnız baslangic doluysa) ──
d(sira, bolum, denetim, bas, simdi, durum, aciklama) as (
  select 0, 'Görüntü', 'ANLIK GÖRÜNTÜ (başlangıç koşusunda bu hücre saklanır)', null::text, (select metin from goruntu), 'BİLGİ',
         case when (select baslangic from girdi) is null then 'BAŞLANGIÇ koşusu: bu metni kopyala, bitişte girdi.baslangic''a yapıştır'
              else 'bitiş koşusunun kendi görüntüsü (karşılaştırma aşağıda)' end
  union all
  select 1, 'Pencere', 'başlangıç zamanı → şimdi', (select bz::text from b), now()::text, 'BİLGİ',
         'geçen: ' || (now() - (select bz from b))::text
  where (select baslangic from girdi) is not null
  union all
  -- Tablo başına (test kapsamı hariç, dokunulan kartlar oynak alanlar dışında)
  select 10, 'Tablo', coalesce(o.t, bt.key),
         case when bt.key is null then 'yok (yeni tablo)' else (bt.value ->> 0) || ' satır' end,
         case when o.t is null then 'yok (silinmiş tablo)' else o.n || ' satır' end,
         case when bt.key is null and o.t in ('pln_istek', 'rez_tuketim_iz') and o.n = 0 then 'TAMAM'
              when bt.key is null then 'FARK'
              when o.t is null then 'FARK'
              when (bt.value ->> 1) = o.m and (bt.value ->> 0)::bigint = o.n then 'TAMAM'
              else 'FARK' end,
         case when bt.key is null and o.t in ('pln_istek', 'rez_tuketim_iz') then 'pencerede kurulan tablo: test kapsamı dışında satır olmamalı'
              when bt.key is null then 'başlangıçta olmayan tablo'
              when (bt.value ->> 1) = o.m and (bt.value ->> 0)::bigint = o.n then
                case when o.yazma - (bt.value ->> 2)::bigint > 0 then 'içerik aynı; pg_stat ' || (o.yazma - (bt.value ->> 2)::bigint) || ' yazma (ipucu)' else '' end
              else case when coalesce(o.t, bt.key) like 'site%' or coalesce(o.t, bt.key) = 'gun_sonu_gonderim'
                        then 'DIŞ KAYNAK (müşteri sitesi / portal ya da zamanlanmış gün sonu–site bildirimi; personel işi değil ama yazma) — kaynağı açıklanmadan TAMAM sayılmaz: '
                        else '' end || 'test dışı satır eklendi / silindi / değişti' ||
                   case when o.yazma - (bt.value ->> 2)::bigint > 0 then ' · pg_stat ' || (o.yazma - (bt.value ->> 2)::bigint) || ' yazma' else '' end end
  from ozet o full join (select * from jsonb_each((select bj from b) -> 't')) bt on bt.key = o.t
  where (select baslangic from girdi) is not null
  union all
  -- Günlük tabloları: önceki satırlar aynı
  select 20, 'Günlük', l.t || ' — pencereden önceki satırlar',
         ((select bj from b) -> 'log' -> l.t ->> 0) || ' satır', l.n || ' satır',
         case when ((select bj from b) -> 'log' -> l.t ->> 1) = l.m then 'TAMAM' else 'FARK' end,
         'yalnız eklenir; eski tarihli geç kayıt da FARK'
  from log_ozet l where (select baslangic from girdi) is not null
  union all
  select 21, 'Günlük', 'gunluk — pencerede: ' || coalesce(x.kullanici_ad, '?') || ' · cihaz ' || coalesce(x.cihaz, '?') || ' · sürüm ' || coalesce(x.surum, '?'),
         null, x.n || ' satır (' || x.kapsam || ')',
         case when cardinality((select test_cihazlar from girdi)) = 0 then 'BİLGİ'
              when x.cihaz = any((select test_cihazlar from girdi)::text[]) then 'TAMAM' else 'FARK' end,
         'örnek: ' || x.ornek
  from (select kullanici_ad, ayrinti ->> 'cihaz' cihaz, ayrinti ->> 'surum' surum, count(*) n,
               string_agg(distinct kapsam, ', ') kapsam, left(string_agg(eylem, ' | ' order by zaman), 300) ornek
        from public.gunluk where zaman >= (select bz from b) group by 1, 2, 3) x
  where (select baslangic from girdi) is not null
  union all
  select 22, 'Günlük', 'silinen_arsiv — pencerede test dışı yeni satır', '0', count(*)::text,
         case when count(*) = 0 then 'TAMAM' else 'FARK' end,
         coalesce('örnek: ' || left(string_agg(tablo || '/' || islem || '/' || satir_id, ' '), 300), 'Tanımlar açılış görüntüsü (GORUNTU) sayılmaz')
  from public.silinen_arsiv a
  where (select baslangic from girdi) is not null and a.zaman >= (select bz from b)
    and not (a.tablo = 'tanimlar' and a.islem = 'GORUNTU')
    -- coalesce şart: veride bu alanlar yoksa (null) koşul bilinmez olur ve satır sessizce elenirdi (yerel sınamada yakalandı)
    and not coalesce(a.satir_id = any((select a from tum_kimlik)::text[]) or a.veri ->> 'siparis_id' in (select id from s1)
             or a.veri ->> 'uretim_id' in (select id from u_id) or a.veri ->> 'rezervasyon_siparis_id' in (select id from s1), false)
  union all
  select 23, 'Günlük', 'silinen_arsiv — pencerede Tanımlar açılış görüntüsü', null, count(*)::text, 'BİLGİ',
         'uygulama açılışta Tanımlar''ı bulutla birleştirirken görüntü saklar (yerel ölçüm)'
  from public.silinen_arsiv a where (select baslangic from girdi) is not null and a.zaman >= (select bz from b) and a.tablo = 'tanimlar' and a.islem = 'GORUNTU'
  union all
  -- Sayaçlar
  select 30, 'Sayaç', 'fis_sayac — pencere gününden önceki satırlar', (select bj from b) -> 'fs' ->> 0, (select n::text from fs_ozet),
         case when ((select bj from b) -> 'fs' ->> 1) = (select m from fs_ozet) then 'TAMAM' else 'FARK' end, ''
  where (select baslangic from girdi) is not null
  union all
  select 31, 'Sayaç', 'degisiklik — pencerede yazılan tablo: ' || s.key,
         coalesce((select bj from b) -> 'sayac' ->> s.key, '0'), s.value::text, 'BİLGİ',
         'artış ' || (s.value::text::bigint - coalesce(((select bj from b) -> 'sayac' ->> s.key)::bigint, 0))
  from jsonb_each((select j from sayac)) s
  where (select baslangic from girdi) is not null
    and s.value::text is distinct from ((select bj from b) -> 'sayac' -> s.key)::text
  union all
  -- stk_ayar
  select 40, 'Ayar', 'stk_ayar.' || coalesce(n.key, e.key),
         coalesce(e.value::text, 'yok'), coalesce(n.value::text, 'yok'),
         case when coalesce(n.key, e.key) = 'min_istemci_surum' then case when n.value #>> '{}' = '1.744.283' then 'TAMAM' else 'FARK' end
              when e.key is null and n.key in ('rez_tuketim_kurulum', 'car_tutar_kurulum') then case when n.value <> 'null'::jsonb then 'TAMAM' else 'FARK' end
              else 'FARK' end,   -- açıkça izin verilmeyen her değişiklik (yeni alan dahil) FARK — eskiden yeni alan BİLGİ'ydi (bağımsız inceleme, 7 Aralık)
         case when coalesce(n.key, e.key) = 'min_istemci_surum' then 'kapı: 1.744.283 beklenir'
              when e.key is null and n.key in ('rez_tuketim_kurulum', 'car_tutar_kurulum') then 'izin verilen kurulum alanı (178 / 180 damgası); boşsa FARK'
              when e.key is null then 'beklenmeyen YENİ ayar alanı — izin listesinde yok'
              when n.key is null then 'ayar alanı kaldırıldı'
              else 'beklenmeyen ayar değişikliği' end
  from jsonb_each((select j from ayar)) n full join jsonb_each((select bj from b) -> 'ayar') e on e.key = n.key
  where (select baslangic from girdi) is not null and n.value is distinct from e.value
  union all
  -- Açık sayımlar
  select 50, 'Fiş', 'pencerede OLUŞTURULAN test dışı fiş', '0', count(*)::text, case when count(*) = 0 then 'TAMAM' else 'FARK' end,
         coalesce('örnek: ' || left(string_agg(id || '(' || tur || ')', ' '), 300), '')
  from public.stk_fis x where (select baslangic from girdi) is not null and x.olusturma >= (select bz from b) and x.id not in (select id from f)
  union all
  select 51, 'Fiş', 'pencerede İPTAL EDİLEN test dışı fiş', '0', count(*)::text, case when count(*) = 0 then 'TAMAM' else 'FARK' end,
         coalesce('örnek: ' || left(string_agg(id || '(' || tur || ')', ' '), 300), '')
  from public.stk_fis x where (select baslangic from girdi) is not null and x.iptal_zamani >= (select bz from b) and x.id not in (select id from f)
  union all
  select 52, 'Fiş', 'test fişleri (bilgi)', null, count(*)::text, 'BİLGİ', coalesce(left(string_agg(id, ' ' order by id), 300), '')
  from f where (select baslangic from girdi) is not null
  union all
  select 53, 'Dosya', 'storage.objects — pencerede yeni + güncellenen dosya (görseller)', '0',
         case when x.engel is null then (x.yeni + x.guncel)::text end,
         case when x.engel is not null or x.yeni is null or x.guncel is null then 'ÖLÇÜLEMEDİ'
              when x.yeni + x.guncel = 0 then 'TAMAM' else 'FARK' end,
         case when x.engel is not null then 'ölçülemedi: ' || x.engel || ' — görsel yüklemenin durduğu bu sorguyla kanıtlanmış sayılmaz'
              else 'yeni ' || x.yeni || ' · güncellenen ' || x.guncel end
  from dosya_say x where (select baslangic from girdi) is not null
  union all
  -- dokunulan listesi testin dokunduklarını kapsıyor mu
  select 60, 'Kapsam', 'testin dokunduğu ama dokunulan listesinde olmayan kart', '0', count(*)::text,
         case when count(*) = 0 then 'TAMAM' else 'FARK' end, coalesce('eksik: ' || string_agg(x, ' '), 'liste yeterli')
  from (select distinct cari_id x from f where cari_id is not null
        union select distinct urun_id from public.stk_hareket where fis_id in (select id from f) and urun_id is not null
        union select distinct cari_id from public.car_hareket where fis_id in (select id from f) and cari_id is not null) z
  where (select baslangic from girdi) is not null and not (x = any((select dokunulan from girdi)::text[]))
  union all
  select 62, 'Kapsam', 'dokunulan listesi başlangıçtakiyle aynı', (select bj from b) ->> 'dokunulan', to_jsonb((select dokunulan from girdi))::text,
         case when ((select bj from b) -> 'dokunulan') = to_jsonb((select dokunulan from girdi)) then 'TAMAM' else 'FARK' end,
         'kartlar başlangıçta da bu listeyle özetlenir; liste değişirse tablo karşılaştırması anlamsız'
  where (select baslangic from girdi) is not null
  union all
  select 61, 'Kapsam', 'test siparişi bulundu', '1', (select count(*)::text from s1),
         case when (select count(*) from s1) = 1 then 'TAMAM' else 'ÖLÇÜLEMEDİ' end, 'bulunamazsa test satırları ayrılamaz: tablo FARK''ları anlamsız'
  where (select baslangic from girdi) is not null
)
select sira, bolum, denetim, bas as baslangic, simdi,
       coalesce(durum, 'ÖLÇÜLEMEDİ') as durum, aciklama   -- güvenlik ağı: boş durum asla TAMAM sayılmasın (yerel sınama boş durum görmez)
from d
where d.sira = 0 or (select baslangic from girdi) is not null   -- toplama satırları WHERE'e rağmen tek satır döndürür: başlangıçta yalnız görüntü
order by sira, durum desc, denetim;
