-- 218 — GEÇİŞ AKIBET LİSTESİ VE ARŞİV HACMİ (SALT OKUR), 2. sürüm (11 Aralık: yalnız iki etiket düzeltildi; sayılar aynı). Fiş esaslı stok–üretim tasarımı (220 §9.4) için.
-- Hiçbir şey yazmaz, düzeltmez, karar vermez. Supabase SQL Editor kuralı: dolar işareti yok. Kişi adı seçilmez (personel / kullanıcı /
-- cari adı ve kimliği, oluşturan / iptal eden alanları seçilmez). Ürün adı yalnız sipariş kaleminin kendi alanından.
--
-- NEDEN: 217'nin 16 sınıfının hepsi 0 çıktı (11 Aralık). 217 yalnız SORUNLU sınıfları sayar; açık işin, açık siparişin, hazır kolinin
-- ya da arşivlenecek kaydın kendisini saymaz. Bu sorgu açık kayıtları DOĞRUDAN sayar ve tek tek listeler; kesimden önce her biri için
-- akıbet kararı verilir (220 §9.4).
--
-- TANIMLAR (koddan; tahmin değil):
--   açık sipariş    siparisler.durum ne 'Tamamlandı' ne 'İptal' (320-siparis-sabit / 325-siparis). Kalem kalanı = miktar − karsilanan.
--   açık üretim     uretim.asama ne 'Tamamlandı' ne 'İptal' (207 ile aynı koşul).
--   açık atama      uretim_atamalari: verildi_mi ve tamamlandi_mi değil (217 N4 ile aynı).
--   koli            092: durum 'Hazır' / 'Sevk edildi'; siparisId, sevkFisNo, kalemler[].adet. Liste v2 etkinse (stk_ayar.liste_tablolari)
--                   kayıtlar lst_kayit'ta (tablo = 'koliler', iptal değil; o durumda `koliler` yalnız bir görünümdür), değilse koliler
--                   tablosunun 'koli:data' satırında dizi. Etkin olan okunur; hangisi olduğu Ö07 ve HAZIR KOLİ satırlarında yazar.
--   fatura          faturalar listesi = SATIŞ e-faturaları (080-efatura, faturaTipi SATIS). Bugünkü modelde ALIŞ FATURASI KAYDI YOK:
--                   alış fişi (AF) cariye fişin tutarıyla yazar. Bu yüzden "fatura bekleyen alış" bugünkü veriden okunamaz; yerine
--                   (a) kabul bekleyen alış kalemleri, (b) tutarı 0 / boş geçerli alış fişleri (fiyat bekliyor OLABİLİR — ADAY) listelenir.
--
-- SÜTUNLAR: sira · bolum · kod · kayit_kimligi · numara · durum · bagli (bağlı kayıt sayıları) · sayi
--   sira 1 = ÖZET (sayılar), 2.. = akıbet listesi satırları (kayıt kayıt), 9 = arşiv hacmi.
with
ayar as (
  select coalesce(bool_or('koliler' = any(a.liste_tablolari)), false) koli_v2,
         coalesce(bool_or('faturalar' = any(a.liste_tablolari)), false) fatura_v2
    from public.stk_ayar a
),
koli_lst as (
  select k.id::text id, k.veri from public.lst_kayit k where k.tablo = 'koliler' and not coalesce(k.iptal, false)
),
koli_eski as (
  select coalesce(e.value ->> 'id', '') id, e.value veri
    from public.koliler t
    cross join lateral jsonb_array_elements(case when jsonb_typeof(t.veri) = 'array' then t.veri else '[]'::jsonb end) e
   where t.id = 'koli:data'
),
koli as (
  select 'lst_kayit' kaynak, x.* from koli_lst x where (select koli_v2 from ayar)
  union all
  select 'koliler (eski tek satır)', x.* from koli_eski x where not (select koli_v2 from ayar)
),
koli_adet as (
  select k.id, sum(case when jsonb_typeof(i.value -> 'adet') = 'number' then (i.value ->> 'adet')::numeric else 0 end) adet,
         count(i.value) kalem
    from koli k
    left join lateral jsonb_array_elements(case when jsonb_typeof(k.veri -> 'kalemler') = 'array' then k.veri -> 'kalemler' else '[]'::jsonb end) i on true
   group by k.id
),
fatura as (
  select x.veri from public.lst_kayit x where (select fatura_v2 from ayar) and x.tablo = 'faturalar' and not coalesce(x.iptal, false)
  union all
  select e.value from public.faturalar t
    cross join lateral jsonb_array_elements(case when jsonb_typeof(t.veri) = 'array' then t.veri else '[]'::jsonb end) e
   where not (select fatura_v2 from ayar) and t.id = 'fatura:data'
),
acik_sip as (
  select s.* from public.siparisler s where coalesce(s.durum, '') not in ('Tamamlandı', 'İptal')
),
kalem as (
  select k.siparis_id, count(*) kalem, count(*) filter (where coalesce(k.miktar, 0) - coalesce(k.karsilanan, 0) > 0.000001) kalan_kalem,
         sum(greatest(coalesce(k.miktar, 0) - coalesce(k.karsilanan, 0), 0)) kalan_miktar,
         count(*) filter (where jsonb_typeof(k.rezervasyonlar) = 'array' and jsonb_array_length(k.rezervasyonlar) > 0) rezli_kalem
    from public.siparis_kalemleri k group by k.siparis_id
),
gfis as (select f.* from public.stk_fis f where not coalesce(f.iptal, false)),
acik_ur as (
  select u.* from public.uretim u where coalesce(u.asama, '') not in ('Tamamlandı', 'İptal')
),
acik_ata as (
  select a.* from public.uretim_atamalari a where coalesce(a.verildi_mi, false) and not coalesce(a.tamamlandi_mi, false)
),
rez_acik as (
  select r.* from public.stok_rezervasyonlari r where coalesce(r.miktar, 0) - coalesce(r.tuketilen, 0) > 0.000001
),
satir as (
  -- ── 1 ÖZET: doğrudan sayılar ──
  select 1 sira, 'ÖZET' bolum, 'Ö01' kod, null::text kayit_kimligi, null::text numara, 'açık satış siparişi' durum, null::text bagli,
         (select count(*) from acik_sip where tip = 'Satış')::numeric sayi
  union all select 1, 'ÖZET', 'Ö02', null, null, 'açık alış siparişi', null, (select count(*) from acik_sip where tip = 'Alış')
  union all select 1, 'ÖZET', 'Ö03', null, null, 'kabul bekleyen alış kalemi (kalan > 0, açık alışta)', null,
         (select count(*) from public.siparis_kalemleri k join acik_sip s on s.id = k.siparis_id
           where s.tip = 'Alış' and coalesce(k.miktar, 0) - coalesce(k.karsilanan, 0) > 0.000001)
  union all select 1, 'ÖZET', 'Ö04', null, null, 'tutarı 0 / boş geçerli alış fişi (fiyat bekliyor olabilir — ADAY)', null,
         (select count(*) from gfis f where f.tur = 'Alış' and coalesce(f.aile, 'stok') = 'stok' and coalesce(f.tutar, 0) = 0)
  union all select 1, 'ÖZET', 'Ö05', null, null, 'açık üretim', null, (select count(*) from acik_ur)
  union all select 1, 'ÖZET', 'Ö06', null, null, 'AÇIK İŞ (verilmiş, tamamlanmamış atama)', null, (select count(*) from acik_ata)
  union all select 1, 'ÖZET', 'Ö07', null, null, 'hazır koli', (select case when koli_v2 then 'kaynak lst_kayit' else 'kaynak koliler (eski tek satır)' end from ayar),
         (select count(*) from koli where coalesce(veri ->> 'durum', '') = 'Hazır')
  union all select 1, 'ÖZET', 'Ö08', null, null, 'açık stok rezervasyonu (miktar − tüketilen > 0)', null, (select count(*) from rez_acik)
  union all select 1, 'ÖZET', 'Ö09', null, null, 'rezervasyonu dolu alış kalemi (jsonb)', null,
         (select count(*) from public.siparis_kalemleri k join public.siparisler s on s.id = k.siparis_id
           where s.tip = 'Alış' and jsonb_typeof(k.rezervasyonlar) = 'array' and jsonb_array_length(k.rezervasyonlar) > 0)
  union all select 1, 'ÖZET', 'Ö10', null, null, 'geçerli satış fişi, numara almış e-faturası yok (bilgi)', null,
         (select count(*) from gfis f where f.tur = 'Satış' and coalesce(f.aile, 'stok') = 'stok'
             and not exists (select 1 from fatura z where z.veri ->> 'fisNo' = f.id and coalesce(z.veri ->> 'faturaNo', '') <> ''
                               and coalesce(z.veri ->> 'durum', '') not in ('İptal', 'Silindi')))
  union all select 1, 'ÖZET', 'Ö11', null, null, 'açık sipariş, tipi Satış / Alış DIŞINDA (ayrıca listelenir; karar gerekir)', null,
         (select count(*) from acik_sip where coalesce(tip, '') not in ('Satış', 'Alış'))

  -- ── 2 AÇIK SATIŞ SİPARİŞLERİ ──
  union all
  select 2, 'AÇIK SATIŞ', 'S', s.id::text, s.siparis_no, s.durum,
         'kalem ' || coalesce(k.kalem, 0) || ' · kalanı olan ' || coalesce(k.kalan_kalem, 0) || ' · kalan miktar ' || coalesce(k.kalan_miktar, 0)
         || ' · açık üretim ' || (select count(*) from acik_ur u where u.rezervasyon_siparis_id = s.id::text)
         || ' · açık rezervasyon ' || (select count(*) from rez_acik r where r.siparis_id = s.id::text)
         || ' · hazır koli ' || (select count(*) from koli c where c.veri ->> 'siparisId' = s.id::text and coalesce(c.veri ->> 'durum', '') = 'Hazır')
         || ' · geçerli sevk fişi ' || (select count(*) from gfis f where f.siparis_id = s.id::text and f.tur = 'Satış'),
         coalesce(k.kalan_miktar, 0)
    from acik_sip s left join kalem k on k.siparis_id = s.id::text where s.tip = 'Satış'

  union all
  select 2, 'AÇIK SİPARİŞ (DİĞER TİP)', 'SX', s.id::text, s.siparis_no, coalesce(s.durum, '—') || ' · tip ' || coalesce(s.tip, 'boş'),
         'kalem ' || coalesce(k.kalem, 0) || ' · kalanı olan ' || coalesce(k.kalan_kalem, 0) || ' · kalan miktar ' || coalesce(k.kalan_miktar, 0)
         || ' · geçerli fiş ' || (select count(*) from gfis f where f.siparis_id = s.id::text),
         coalesce(k.kalan_miktar, 0)
    from acik_sip s left join kalem k on k.siparis_id = s.id::text where coalesce(s.tip, '') not in ('Satış', 'Alış')

  -- ── 3 KABUL / FİYAT BEKLEYEN ALIŞLAR ──
  union all
  select 3, 'AÇIK ALIŞ', 'A', s.id::text, s.siparis_no, s.durum,
         'kalem ' || coalesce(k.kalem, 0) || ' · kabul bekleyen ' || coalesce(k.kalan_kalem, 0) || ' · kalan miktar ' || coalesce(k.kalan_miktar, 0)
         || ' · rezervasyonu dolu kalem ' || coalesce(k.rezli_kalem, 0)
         || ' · geçerli kabul fişi ' || (select count(*) from gfis f where f.siparis_id = s.id::text and f.tur = 'Alış'),
         coalesce(k.kalan_miktar, 0)
    from acik_sip s left join kalem k on k.siparis_id = s.id::text where s.tip = 'Alış'
  union all
  select 3, 'ALIŞ FİYATSIZ (ADAY)', 'AF0', f.id, f.siparis_no, 'tutar ' || coalesce(f.tutar::text, 'boş'),
         'geçerli stok satırı ' || (select count(*) from public.stk_hareket h where h.fis_id = f.id and not coalesce(h.iptal, false))
         || ' · bağlı fiş ' || coalesce(f.bagli_fis, '—'),
         null
    from gfis f where f.tur = 'Alış' and coalesce(f.aile, 'stok') = 'stok' and coalesce(f.tutar, 0) = 0

  -- ── 4 AÇIK ÜRETİMLER VE ATAMALAR ──
  union all
  select 4, 'AÇIK ÜRETİM', 'U', u.id::text, u.siparis_no, coalesce(u.asama, '—') || case when coalesce(u.stoga_eklendi_mi, false) then ' · stoğa eklendi' else '' end,
         'atama ' || (select count(*) from public.uretim_atamalari a where a.uretim_id = u.id::text)
         || ' · açık atama ' || (select count(*) from acik_ata a where a.uretim_id = u.id::text)
         || ' · geçerli fiş ' || (select count(*) from gfis f where f.uretim_id = u.id::text)
         || ' · bağlı sipariş ' || coalesce((select s.siparis_no || ' (' || coalesce(s.durum, '—') || ')' from public.siparisler s
                                              where s.id::text = u.rezervasyon_siparis_id limit 1), '—'),
         u.adet
    from acik_ur u
  union all
  select 4, 'AÇIK ATAMA', 'T', a.id, coalesce(u.siparis_no, '(üretim yok)'),
         coalesce(a.proses, '—') || case when coalesce(a.tamir_mi, false) then ' · tamir' else '' end
         || case when u.id is not null and coalesce(u.asama, '') in ('Tamamlandı', 'İptal') then ' · ÜRETİMİ ' || u.asama else '' end,
         'üretim ' || coalesce(a.uretim_id, '—') || ' · verilme ' || coalesce(to_char(a.verilme_tarihi, 'YYYY-MM-DD'), '—')
         || ' · elle verilen hammadde satırı ' || case when jsonb_typeof(a.tamir_hammaddeler) = 'array' then jsonb_array_length(a.tamir_hammaddeler) else 0 end,
         a.miktar
    from acik_ata a left join public.uretim u on u.id::text = a.uretim_id

  -- ── 5 HAZIR KOLİLER ──
  union all
  select 5, 'HAZIR KOLİ', 'K', c.id, c.veri ->> 'kod', c.veri ->> 'durum',
         'kaynak ' || c.kaynak || ' · kalem ' || coalesce(ka.kalem, 0)
         || ' · sipariş ' || coalesce((select s.siparis_no || ' (' || coalesce(s.durum, '—') || ')' from public.siparisler s
                                        where s.id::text = c.veri ->> 'siparisId' limit 1), case when coalesce(c.veri ->> 'siparisId', '') = '' then '—' else 'BULUNAMADI' end)
         || case when coalesce(c.veri ->> 'sevkFisNo', '') <> '' or coalesce(c.veri ->> 'sevkZamani', '') <> '' then ' · SEVK İZİ VAR' else '' end,
         ka.adet
    from koli c left join koli_adet ka on ka.id = c.id where coalesce(c.veri ->> 'durum', '') = 'Hazır'

  -- ── 6 REZERVASYONLAR ──
  union all
  select 6, 'AÇIK REZERVASYON', 'R', r.id, r.siparis_no, coalesce(s.durum, 'SİPARİŞ YOK'),
         'ürün ' || coalesce(r.urun_ad, r.urun_id, '—') || ' · ' || coalesce(r.renk, '—') || ' · ' || coalesce(r.beden, '—')
         || ' · üretim no ' || coalesce(r.uretim_no, '—') || ' · miktar ' || coalesce(r.miktar, 0) || ' · tüketilen ' || coalesce(r.tuketilen, 0),
         coalesce(r.miktar, 0) - coalesce(r.tuketilen, 0)
    from rez_acik r left join public.siparisler s on s.id::text = r.siparis_id
  union all
  select 6, 'ALIŞ KALEMİ REZERVASYONU', 'RA', k.id, s.siparis_no, s.durum,
         'ürün ' || coalesce(k.urun_ad, k.urun_id, '—') || ' · kalan ' || greatest(coalesce(k.miktar, 0) - coalesce(k.karsilanan, 0), 0)
         || ' · rezervasyon girdisi ' || jsonb_array_length(k.rezervasyonlar),
         jsonb_array_length(k.rezervasyonlar)
    from public.siparis_kalemleri k join public.siparisler s on s.id = k.siparis_id
   where s.tip = 'Alış' and jsonb_typeof(k.rezervasyonlar) = 'array' and jsonb_array_length(k.rezervasyonlar) > 0

  -- ── 9 ARŞİV HACMİ: kesimde D0 olacak kayıtların sayısı ──
  union all select 9, 'ARŞİV', 'H01', null, null, 'stk_fis (bütün satırlar)', 'geçerli ' || (select count(*) from gfis), (select count(*) from public.stk_fis)
  union all select 9, 'ARŞİV', 'H02', null, null, 'stk_fis aile = stok', null, (select count(*) from public.stk_fis where coalesce(aile, 'stok') = 'stok')
  union all select 9, 'ARŞİV', 'H03', null, null, 'stk_fis aile = para (mali; arşivde kalmaz, sürer)', null, (select count(*) from public.stk_fis where aile = 'para')
  union all select 9, 'ARŞİV', 'H04', null, null, 'stk_hareket (bütün satırlar)',
         'iptal işaretli ' || (select count(*) from public.stk_hareket where coalesce(iptal, false)), (select count(*) from public.stk_hareket)
  union all select 9, 'ARŞİV', 'H05', null, null, 'stok_rezervasyonlari (bütün)', 'açık ' || (select count(*) from rez_acik), (select count(*) from public.stok_rezervasyonlari)
  union all select 9, 'ARŞİV', 'H06', null, null, 'rez_tuketim_iz', null, (select count(*) from public.rez_tuketim_iz)
  union all select 9, 'ARŞİV', 'H07', null, null, 'rez_sunucu_fis', null, (select count(*) from public.rez_sunucu_fis)
  union all select 9, 'ARŞİV', 'H08', null, null, 'fis_karsilanan_iz', null, (select count(*) from public.fis_karsilanan_iz)
  union all select 9, 'ARŞİV', 'H09', null, null, 'stok_hareketleri — GÖRÜNÜM: stk_hareket geçerli satırları (ayrı arşiv DEĞİL, H04 içinde)', null, (select count(*) from public.stok_hareketleri)
  union all select 9, 'ARŞİV', 'H10', null, null, 'stk_eski_hareketler_g — GÖRÜNÜM: aynı (ayrı arşiv DEĞİL)', null, (select count(*) from public.stk_eski_hareketler_g)
  union all select 9, 'ARŞİV', 'H11', null, null, 'uretim (bütün)', 'açık ' || (select count(*) from acik_ur), (select count(*) from public.uretim)
  union all select 9, 'ARŞİV', 'H12', null, null, 'uretim_atamalari (bütün)', 'açık ' || (select count(*) from acik_ata), (select count(*) from public.uretim_atamalari)
  union all select 9, 'ARŞİV', 'H13', null, null, 'siparisler (bütün)', 'açık ' || (select count(*) from acik_sip), (select count(*) from public.siparisler)
  union all select 9, 'ARŞİV', 'H14', null, null, 'koli (etkin kaynak, bütün durumlar)',
         'Hazır ' || (select count(*) from koli where coalesce(veri ->> 'durum', '') = 'Hazır')
         || ' · Sevk edildi ' || (select count(*) from koli where coalesce(veri ->> 'durum', '') = 'Sevk edildi'), (select count(*) from koli)
  union all select 9, 'ARŞİV', 'H15', null, null, 'stk_varyant (korunur, bilgi)', null, (select count(*) from public.stk_varyant)
  union all select 9, 'ARŞİV', 'H16', null, null, 'stk_stok eksi / sıfır dışı varyant (eski Σ, bilgi)',
         'eksi ' || (select count(*) from public.stk_stok where miktar < 0), (select count(*) from public.stk_stok where coalesce(miktar, 0) <> 0)
)
select sira, bolum, kod, kayit_kimligi, numara, durum, bagli, sayi from satir order by sira, bolum, numara nulls first, kayit_kimligi, kod;
