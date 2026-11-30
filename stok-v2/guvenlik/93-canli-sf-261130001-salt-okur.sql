-- =====================================================================================================================
--  93-canli-sf-261130001-salt-okur.sql — SALT OKUR. Hiçbir şey yazmaz, paket gerektirmez (30 Kasım).
--  Soru: Fişler ekranında SF-261130001'in BR. FİYAT / TUTAR sütunları "—". Bu bir GÖSTERİM sorunu mu (veri tam, ekran eşleştiremiyor),
--  yoksa VERİ EKSİKLİĞİ mi (cari satırında fiyat yok / stok ile cari satırı ortak kimliği taşımıyor)?
--  Ekran bugün fiyatı cari satırından ÜRÜN ADI + renk + beden anahtarıyla taşıyor; kart adı değiştiyse anahtar tutmaz.
--  Bu sorgu fişin üç parçasını yan yana koyar:
--    A · fiş başlığı (stk_fis): tür, iptal, kalem sayısı
--    B · stok satırları (stk_hareket): kimlik, ürün kimliği, ürünün GÜNCEL adı, renk / ölçü, miktar
--    C · cari satırları (car_hareket): kimlik, satırdaki ad (işlem anındaki), renk, beden, miktar, birim fiyat, tutar,
--        aynı kimlikte stok satırı var mı, satırdaki ad güncel kart adıyla aynı mı
--    D · fiş kalemleri (stk_fis.kalemler): ürün kimliği, ad, fiyat
--    Z · HÜKÜM: ortak kimlikle eşleşen satır sayısı, fiyatı dolu satır sayısı, ad farkı → gösterim mi veri mi
--  Ürün / cari adları sizin verinizdir; paylaşmadan önce bakın. SQL Editor: dosyanın tamamını yapıştırıp bir kez Run.
-- =====================================================================================================================
with fis as (select 'SF-261130001'::text as no),
sh as (select h.id, h.urun_id, u.ad as guncel_ad, coalesce(r.ad, 'Standart') as renk, coalesce(o.ad, 'Standart') as olcu, h.miktar, h.iptal
         from public.stk_hareket h join fis on h.fis_id = fis.no
         join public.stk_varyant v on v.id = h.varyant_id
         left join public.stk_renk r on r.id = v.renk_id left join public.stk_olcu o on o.id = v.olcu_id
         left join public.urunler u on u.id = h.urun_id),
ch as (select c.id, c.urun_ad, c.renk, c.ek ->> 'beden' as beden, c.ek ->> 'miktar' as miktar, c.ek ->> 'birimFiyat' as birim_fiyat,
              c.ek ->> 'urunId' as urun_id_ek, c.tutar, c.para_birimi, c.iptal,
              (select s.urun_id from sh s where s.id = c.id) as ortak_urun_id,
              (select s.guncel_ad from sh s where s.id = c.id) as ortak_guncel_ad
         from public.car_hareket c join fis on c.fis_no = fis.no),
sonuc as (
  select 1 as sira, 'A · fiş' as bolum,
         concat_ws(' · ', 'id ' || f.id, 'tür ' || f.tur, 'iptal ' || f.iptal::text, 'kalem ' || jsonb_array_length(case when jsonb_typeof(f.kalemler) = 'array' then f.kalemler else '[]'::jsonb end)) as satir
    from public.stk_fis f join fis on f.id = fis.no
  union all
  select 2, 'B · stok satırı',
         concat_ws(' · ', 'id ' || id, 'ürün ' || coalesce(urun_id, '?'), 'güncel ad ' || coalesce(guncel_ad, '(kart yok)'), renk || ' / ' || olcu,
                   'miktar ' || miktar::text, case when iptal then 'İPTAL' end)
    from sh
  union all
  select 3, 'C · cari satırı',
         concat_ws(' · ', 'id ' || id, 'satırdaki ad ' || coalesce(urun_ad, '(boş)'), coalesce(renk, '') || ' / ' || coalesce(beden, ''),
                   'miktar ' || coalesce(miktar, '(yok)'), 'birim fiyat ' || coalesce(birim_fiyat, '(YOK)'), 'tutar ' || tutar::text || ' ' || coalesce(para_birimi, ''),
                   case when ortak_urun_id is null then 'AYNI KİMLİKTE STOK SATIRI YOK' else 'ortak kimlik var (ürün ' || ortak_urun_id || ')' end,
                   case when ortak_guncel_ad is not null and ortak_guncel_ad is distinct from urun_ad then 'AD FARKLI: kart şimdi ' || ortak_guncel_ad end,
                   case when urun_id_ek is not null then 'satırda ürün kimliği ' || urun_id_ek end,
                   case when iptal then 'İPTAL' end)
    from ch
  union all
  select 4, 'D · fiş kalemi',
         concat_ws(' · ', 'ürün ' || coalesce(k ->> 'urunId', '?'), 'ad ' || coalesce(k ->> 'urunAd', '?'), coalesce(k ->> 'renk', '') || ' / ' || coalesce(k ->> 'beden', ''),
                   'miktar ' || coalesce(k ->> 'miktar', '?'), 'fiyat ' || coalesce(k ->> 'birimFiyat', '(yok)'))
    from public.stk_fis f join fis on f.id = fis.no,
         jsonb_array_elements(case when jsonb_typeof(f.kalemler) = 'array' then f.kalemler else '[]'::jsonb end) k
  union all
  select 9, 'Z · HÜKÜM',
         concat_ws(' · ',
           'stok satırı ' || (select count(*) from sh where not iptal),
           'cari satırı ' || (select count(*) from ch where not iptal),
           'ortak kimlikle eşleşen ' || (select count(*) from ch where not iptal and ortak_urun_id is not null),
           'birim fiyatı dolu cari satırı ' || (select count(*) from ch where not iptal and birim_fiyat is not null and birim_fiyat <> ''),
           'adı güncel karttan farklı ' || (select count(*) from ch where not iptal and ortak_guncel_ad is distinct from urun_ad and ortak_guncel_ad is not null),
           case
             when (select count(*) from sh where not iptal) = 0 and (select count(*) from ch where not iptal) = 0 then 'FİŞ BULUNAMADI (numara / iptal kontrol)'
             when (select count(*) from ch where not iptal and (birim_fiyat is null or birim_fiyat = '')) > 0 then 'VERİ EKSİK: fiyatı olmayan cari satırı var'
             when (select count(*) from sh s where not s.iptal and not exists (select 1 from ch c where c.id = s.id and not c.iptal)) > 0 then 'VERİ EKSİK: ortak kimliği olmayan stok satırı var'
             when (select count(*) from ch where not iptal and ortak_guncel_ad is distinct from urun_ad) > 0 then 'GÖSTERİM SORUNU: veri tam, ekran fiyatı adla arıyor ve ad değişmiş'
             else 'veri tam, ad da aynı — "—" bu sorgunun açıklamadığı başka bir nedenden'
           end)
)
select sira, bolum, satir from sonuc order by sira, satir;
