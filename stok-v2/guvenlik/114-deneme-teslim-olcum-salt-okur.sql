-- =====================================================================================================================
--  114-deneme-teslim-olcum-salt-okur.sql — SALT OKUR. Hiçbir şey yazmaz, fonksiyon kurmaz (1 Aralık).
--  Paket R sürüm 15 kurulduktan sonra yayındaki 1.744.90 ile yapılan KONTROLLÜ DENEME TESLİMİ ve GERİ ALMASI için ölçüm.
--  Aynı dosya üç kez çalıştırılır ve çıktılar yan yana karşılaştırılır:
--    Ö0 · deneme üretimi açıldı, iş verildi, TESLİM ALINMADAN ÖNCE
--    Ö1 · teslim alındıktan SONRA
--    Ö2 · teslim geri alındıktan SONRA
--  TEK DEĞİŞTİRİLECEK YER: aşağıdaki `'BURAYA-TAKIP-KODU'` yerine deneme üretiminin takip kodunu yazın (ör. '10002').
--  Kod bulunamazsa ya da birden çok üretime uyarsa tablo yalnız "UYARI" satırı verir — başka hiçbir şey okunmaz.
--  Bölümler (tek sonuç tablosu, her çalıştırmada aynı sırada):
--    A · üretim ve adımları          B · atamalar (personel, miktar, verildi / teslim)
--    C · bu üretimin stok fişleri (iptaller DAHİL — fiş izi)          D · bu fişlerin stok satırları
--    E · reçete satırları (beklenen tüketim = satır miktarı × teslim adedi)
--    S · STOK: mamulün ve reçete hammaddelerinin bütün varyantlarının stoğu (stk_stok görünümü: iptal fiş / satır sayılmaz)
--    K · CARİ: atamalardaki personel carilerinin bakiyesi (para birimi bazında, iptal sayılmaz) ve bu üretimin cari satırları
--    X · aynı varyantlara son 1 günde BU ÜRETİM DIŞINDAN yazılan hareket (karşılaştırmayı bozabilecek başka işlem)
--    Z · özet
--  Ürün / cari / personel adları sizin verinizdir; paylaşmadan önce bakın. SQL Editor: dosyanın tamamını yapıştırıp bir kez Run.
-- =====================================================================================================================
with parametre as (select 'BURAYA-TAKIP-KODU'::text as kod),
aday as (select u.* from public.uretim u, parametre p where u.takip_kodu = p.kod or u.siparis_no = p.kod),
ur as (select * from aday where (select count(*) from aday) = 1),
fis as (
  select f.* from public.stk_fis f
   where f.uretim_id in (select id from ur)
      or exists (select 1 from public.stk_hareket x where x.fis_id = f.id and x.uretim_id in (select id from ur))
),
rec as (
  select s.x from public.urunler p join ur on ur.urun_id = p.id
   cross join lateral jsonb_array_elements(case when jsonb_typeof(p.recete) = 'array' then p.recete else '[]'::jsonb end) as s(x)
),
urunler_k as (
  select urun_id as id from ur
  union select x ->> 'hammaddeUrunId' from rec where coalesce(x ->> 'hammaddeUrunId', '') <> ''
),
personel as (select distinct a.personel_id as id from public.uretim_atamalari a where a.uretim_id in (select id from ur) and coalesce(a.personel_id, '') <> ''),
cari_satir as (
  select c.* from public.car_hareket c
   where c.uretim_id in (select id from ur) or c.fis_no in (select id from fis)
),
sonuc as (
  select 0 as sira, 'UYARI' as bolum,
         'takip kodu ' || (select kod from parametre) || ' için ' || (select count(*) from aday) || ' üretim bulundu — tam 1 olmalı; kodu düzeltip yeniden çalıştırın' as satir
   where (select count(*) from aday) <> 1
  union all
  select 1, 'A · üretim',
         concat_ws(' · ', 'id ' || u.id, 'takip ' || coalesce(u.takip_kodu, u.siparis_no, '?'), 'ürün ' || coalesce(p.ad, u.urun_id), 'renk ' || coalesce(u.renk, '?'),
                   'adet ' || u.adet::text, 'bedenler ' || coalesce(u.beden_miktarlari::text, '-'), 'aşama ' || coalesce(u.asama, '?'),
                   'stoğa eklendi ' || coalesce(u.stoga_eklendi_mi::text, '-'), 'sipariş bağı ' || coalesce(nullif(u.rezervasyon_siparis_id, ''), 'YOK'))
    from ur u left join public.urunler p on p.id = u.urun_id
  union all
  select 2, 'A · adım',
         lpad(y.n::text, 2, '0') || ' · ' || coalesce(y.x ->> 'proses', '?') || case when y.x ->> 'araProsesMi' = 'true' then ' (ara)' else '' end
         || ' · verildi ' || coalesce(y.x ->> 'verildiMi', '-') || ' · tamamlandı ' || coalesce(y.x ->> 'tamamlandiMi', '-')
    from ur u cross join lateral jsonb_array_elements(case when jsonb_typeof(u.proses_ilerleme) = 'array' then u.proses_ilerleme else '[]'::jsonb end)
         with ordinality as y(x, n)
  union all
  select 3, 'B · atama',
         concat_ws(' · ', 'proses ' || a.proses, 'personel ' || coalesce(c.unvan, a.personel_id, '-'), 'miktar ' || a.miktar::text,
                   'bedenler ' || coalesce(a.beden_miktarlari::text, '-'), 'verildi ' || coalesce(a.verildi_mi::text, '-'),
                   'teslim ' || coalesce(a.tamamlandi_mi::text, '-'), 'tamir ' || coalesce(a.tamir_mi::text, '-'), 'atama ' || a.id)
    from public.uretim_atamalari a left join public.cariler c on c.id = a.personel_id where a.uretim_id in (select id from ur)
  union all
  select 4, 'C · stok fişi',
         concat_ws(' · ', 'fiş ' || f.id, 'tür ' || coalesce(f.tur, '?'), 'kaynak ' || coalesce(f.kaynak, '?'),
                   case when f.iptal then 'İPTAL ' || coalesce(to_char(f.iptal_zamani at time zone 'UTC', 'YYYY-MM-DD HH24:MI'), '') || ' UTC · sebep ' || coalesce(f.iptal_sebebi, '-')
                        else 'geçerli' end,
                   'işaret receteTuketimi ' || coalesce(f.ek ->> 'receteTuketimi', 'YOK'), 'eski ad ' || coalesce(f.ek ->> 'uretimFisAdi', '-'),
                   'satır ' || (select count(*) from public.stk_hareket h where h.fis_id = f.id)
                   || ' (iptal işaretli ' || (select count(*) from public.stk_hareket h where h.fis_id = f.id and h.iptal) || ')',
                   'oluşturma ' || to_char(f.olusturma at time zone 'UTC', 'YYYY-MM-DD HH24:MI') || ' UTC')
    from fis f
  union all
  select 5, 'D · stok satırı',
         concat_ws(' · ', 'fiş ' || h.fis_id, 'ürün ' || coalesce(p.ad, h.urun_id), coalesce(r.ad, 'renksiz') || ' / ' || coalesce(o.ad, 'ölçüsüz'),
                   'miktar ' || h.miktar::text, 'kaynak ' || coalesce(h.kaynak, '?'),
                   case when h.iptal or f.iptal then 'İPTAL' else 'geçerli' end,
                   'reçete satırı ' || coalesce(nullif(h.ek ->> 'receteSatirId', ''), 'YOK'), 'satır ' || h.id)
    from public.stk_hareket h join fis f on f.id = h.fis_id
    left join public.urunler p on p.id = h.urun_id left join public.stk_varyant v on v.id = h.varyant_id
    left join public.stk_renk r on r.id = v.renk_id left join public.stk_olcu o on o.id = v.olcu_id
  union all
  select 6, 'E · reçete satırı',
         concat_ws(' · ', 'satır ' || coalesce(x ->> 'id', '?'), 'hammadde ' || coalesce(hp.ad, x ->> 'hammaddeUrunId', '?'),
                   'renk ' || coalesce(x ->> 'renk', '-'), 'ölçü ' || coalesce(x ->> 'beden', '-'),
                   'mamul rengi ' || coalesce(x ->> 'mamulRenk', '-'), 'mamul bedeni ' || coalesce(x ->> 'mamulBeden', '-'),
                   'miktar (adet başı) ' || coalesce(x ->> 'miktar', '?'), 'proses ' || coalesce(x ->> 'proses', '-'))
    from rec left join public.urunler hp on hp.id = x ->> 'hammaddeUrunId'
  union all
  select 7, 'S · stok',
         concat_ws(' · ', coalesce(p.ad, s.urun_id), coalesce(s.renk_ad, 'renksiz') || ' / ' || coalesce(s.olcu_ad, 'ölçüsüz'),
                   case when s.urun_id in (select urun_id from ur) then 'MAMUL' else 'hammadde' end,
                   'stok ' || s.miktar::text, 'varyant ' || s.varyant_id)
    from public.stk_stok s left join public.urunler p on p.id = s.urun_id where s.urun_id in (select id from urunler_k)
  union all
  select 8, 'K · cari bakiye',
         concat_ws(' · ', coalesce(c.unvan, pr.id), 'para ' || coalesce(nullif(h.para_birimi, ''), 'TRY'),
                   'Borç ' || coalesce(sum(h.tutar) filter (where h.yon = 'Borç'), 0)::text,
                   'Alacak ' || coalesce(sum(h.tutar) filter (where h.yon = 'Alacak'), 0)::text,
                   'net (Borç − Alacak) ' || (coalesce(sum(h.tutar) filter (where h.yon = 'Borç'), 0) - coalesce(sum(h.tutar) filter (where h.yon = 'Alacak'), 0))::text,
                   'geçerli satır ' || count(h.id))
    from personel pr left join public.cariler c on c.id = pr.id
    left join public.car_hareket h on h.cari_id = pr.id and not h.iptal
   group by c.unvan, pr.id, coalesce(nullif(h.para_birimi, ''), 'TRY')
  union all
  select 9, 'K · bu üretimin cari satırı',
         concat_ws(' · ', 'fiş ' || coalesce(h.fis_no, '-'), 'cari ' || coalesce(c.unvan, h.cari_id), 'yön ' || coalesce(h.yon, '?'),
                   'tutar ' || h.tutar::text || ' ' || coalesce(nullif(h.para_birimi, ''), 'TRY'), case when h.iptal then 'İPTAL' else 'geçerli' end,
                   'açıklama ' || coalesce(h.aciklama, '-'), 'satır ' || h.id)
    from cari_satir h left join public.cariler c on c.id = h.cari_id
  union all
  select 10, 'X · bu üretim DIŞI hareket (son 1 gün)',
         concat_ws(' · ', 'fiş ' || h.fis_id, coalesce(p.ad, h.urun_id), 'miktar ' || h.miktar::text, case when h.iptal or f.iptal then 'İPTAL' else 'geçerli' end,
                   to_char(h.tarih at time zone 'UTC', 'YYYY-MM-DD HH24:MI') || ' UTC')
    from public.stk_hareket h join public.stk_fis f on f.id = h.fis_id left join public.urunler p on p.id = h.urun_id
   where h.urun_id in (select id from urunler_k) and h.tarih > now() - interval '1 day' and h.fis_id not in (select id from fis)
  union all
  select 11, 'Z · özet',
         concat_ws(' · ', 'fiş ' || (select count(*) from fis) || ' (geçerli ' || (select count(*) from fis where not iptal) || ', iptal ' || (select count(*) from fis where iptal) || ')',
                   'mamul geçerli hareket toplamı ' || coalesce((select sum(h.miktar) from public.stk_hareket h join fis f on f.id = h.fis_id
                                                              where not h.iptal and not f.iptal and h.urun_id in (select urun_id from ur)), 0)::text,
                   'hammadde geçerli hareket toplamı ' || coalesce((select sum(h.miktar) from public.stk_hareket h join fis f on f.id = h.fis_id
                                                              where not h.iptal and not f.iptal and h.urun_id not in (select urun_id from ur)), 0)::text,
                   'cari satır ' || (select count(*) from cari_satir) || ' (geçerli ' || (select count(*) from cari_satir where not iptal)
                   || ', toplam geçerli tutar ' || coalesce((select sum(tutar) from cari_satir where not iptal), 0)::text || ')')
   where (select count(*) from ur) = 1
)
select sira, bolum, satir from sonuc order by sira, satir;
