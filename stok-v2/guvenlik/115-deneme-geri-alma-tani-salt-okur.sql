-- =====================================================================================================================
--  115-deneme-geri-alma-tani-salt-okur.sql — SALT OKUR. Hiçbir şey yazmaz, fonksiyon kurmaz (1 Aralık).
--  Soru: 10002 deneme teslimi (ÜRT-261201008) geri alınmak istendi; Ö2'de 008 hâlâ GEÇERLİ, 10002'nin ataması hâlâ teslimli, buna karşılık
--  Ö1'de geçerli olan ÜRT-261201007 (önceki deneme üretimi 10001'in fişi) İPTAL görünüyor. Hangi fiş, ne zaman, kimin isteğiyle, hangi
--  sebep metniyle iptal edildi; isteği hangi üretim / atama adına gönderilen geri alma yaptı?
--  Bölümler (tek sonuç tablosu):
--    F · ÜRT-261201007 ve ÜRT-261201008: bağlı üretim (takip), iptal zamanı / eden / sebep, eski ad, oluşturan
--    H · bu iki fişin satırları: iptal işareti, zamanı, eden
--    U · Deneme Ürün'ün bütün üretimleri: aşama, stoğa eklendi, bölüm tahakkuku, her atamanın teslim durumu / zamanı / fisNo
--    G · uygulama günlüğü (gunluk), son 6 saat: üretim kapsamlı ya da 10001 / 10002 / bu iki fişi anan kayıtlar — kullanıcı, eylem,
--        üretim / atama kimliği, istemci sürümü, cihaz tarifi
--    C · bu iki fişe bağlı cari satırları (beklenen: yok)
--  Kullanıcı / cihaz adları sizin verinizdir. SQL Editor: dosyanın tamamını yapıştırıp bir kez Run.
-- =====================================================================================================================
with fis as (select f.* from public.stk_fis f where f.id in ('ÜRT-261201007', 'ÜRT-261201008')),
urun as (select distinct u.urun_id from public.uretim u where u.takip_kodu in ('10001', '10002') or u.siparis_no in ('10001', '10002')),
ur as (select u.* from public.uretim u where u.urun_id in (select urun_id from urun)),
sonuc as (
  select 1 as sira, 'F · fiş' as bolum,
         concat_ws(' · ', 'fiş ' || f.id, 'üretim ' || coalesce(f.uretim_id, '-') || ' (takip ' || coalesce((select coalesce(u.takip_kodu, u.siparis_no) from public.uretim u where u.id = f.uretim_id), '?') || ')',
                   case when f.iptal then 'İPTAL ' || coalesce(to_char(f.iptal_zamani at time zone 'UTC', 'YYYY-MM-DD HH24:MI:SS'), '?') || ' UTC · eden ' || coalesce(f.iptal_eden, '?')
                                          || ' · sebep ' || coalesce(f.iptal_sebebi, '-') else 'geçerli' end,
                   'eski ad ' || coalesce(f.ek ->> 'uretimFisAdi', '-'), 'proses ' || coalesce(f.ek ->> 'proses', '-'),
                   'oluşturma ' || to_char(f.olusturma at time zone 'UTC', 'YYYY-MM-DD HH24:MI:SS') || ' UTC · ' || coalesce(f.kullanici, f.olusturan, '?')) as satir
    from fis f
  union all
  select 2, 'H · fiş satırı',
         concat_ws(' · ', 'fiş ' || h.fis_id, coalesce(p.ad, h.urun_id), 'miktar ' || h.miktar::text, 'üretim ' || coalesce(h.uretim_id, '-'),
                   case when h.iptal then 'satır İPTAL ' || coalesce(to_char(h.iptal_zamani at time zone 'UTC', 'YYYY-MM-DD HH24:MI:SS'), '?') || ' UTC · eden ' || coalesce(h.iptal_eden, '?')
                        else 'satır iptal işaretsiz' end, 'satır ' || h.id)
    from public.stk_hareket h join fis f on f.id = h.fis_id left join public.urunler p on p.id = h.urun_id
  union all
  select 3, 'U · üretim',
         concat_ws(' · ', 'takip ' || coalesce(u.takip_kodu, u.siparis_no, '?'), 'id ' || u.id, 'renk ' || coalesce(u.renk, '?'), 'bedenler ' || coalesce(u.beden_miktarlari::text, '-'),
                   'aşama ' || coalesce(u.asama, '?'), 'stoğa eklendi ' || coalesce(u.stoga_eklendi_mi::text, '-'),
                   'bölüm tahakkuku ' || coalesce(jsonb_array_length(case when jsonb_typeof(u.ek -> 'bolumTahakkuklari') = 'array' then u.ek -> 'bolumTahakkuklari' end), 0),
                   'tahakkuk fişleri ' || coalesce((select string_agg(t ->> 'fisNo' || ' ' || coalesce(t ->> 'tutar', '?'), ', ') from jsonb_array_elements(case when jsonb_typeof(u.ek -> 'bolumTahakkuklari') = 'array' then u.ek -> 'bolumTahakkuklari' else '[]'::jsonb end) t), '-'),
                   'oluşturma ' || coalesce(u.olusturma::text, u.olusturuldu::text, '?'))
    from ur u
  union all
  select 4, 'U · atama',
         concat_ws(' · ', 'takip ' || coalesce(u.takip_kodu, u.siparis_no, '?'), 'proses ' || a.proses, 'personel ' || coalesce(c.unvan, a.personel_id, '-'), 'bedenler ' || coalesce(a.beden_miktarlari::text, '-'),
                   'verildi ' || coalesce(a.verildi_mi::text, '-'), 'teslim ' || coalesce(a.tamamlandi_mi::text, '-'), 'teslim zamanı ' || coalesce(a.tamamlanma_tarihi::text, 'yok'),
                   'fisNo ' || coalesce(a.ek ->> 'fisNo', 'yok'), 'atama ' || a.id)
    from public.uretim_atamalari a join ur u on u.id = a.uretim_id left join public.cariler c on c.id = a.personel_id
  union all
  select 5, 'G · günlük',
         concat_ws(' · ', to_char(g.zaman at time zone 'UTC', 'YYYY-MM-DD HH24:MI:SS') || ' UTC', coalesce(g.kullanici_ad, g.kullanici_id, '?'), 'kapsam ' || coalesce(g.kapsam, '-'),
                   'eylem ' || coalesce(g.eylem, '-'),
                   'üretim ' || coalesce(g.ayrinti ->> 'uretimId', '-') || ' (takip ' || coalesce((select coalesce(u.takip_kodu, u.siparis_no) from public.uretim u where u.id = g.ayrinti ->> 'uretimId'), '?') || ')',
                   'atama ' || coalesce(g.ayrinti ->> 'atamaId', '-'), 'fiş ' || coalesce(g.ayrinti ->> 'fisNo', '-'),
                   'sürüm ' || coalesce(g.ayrinti ->> 'surum', '?'), 'cihaz ' || coalesce(g.ayrinti ->> 'cihazTarifi', '?') || ' ' || coalesce(left(g.ayrinti ->> 'cihaz', 8), ''))
    from public.gunluk g
   where g.zaman > now() - interval '6 hours'
     and (g.kapsam = 'uretim' or g.eylem like '%10001%' or g.eylem like '%10002%' or g.eylem like '%ÜRT-261201007%' or g.eylem like '%ÜRT-261201008%'
          or g.ayrinti ->> 'uretimId' in (select id from ur))
  union all
  select 6, 'C · cari satırı',
         concat_ws(' · ', 'fiş ' || coalesce(h.fis_no, '-'), 'cari ' || h.cari_id, 'yön ' || coalesce(h.yon, '?'), 'tutar ' || h.tutar::text, case when h.iptal then 'İPTAL' else 'geçerli' end)
    from public.car_hareket h where h.fis_no in (select id from fis)
)
select sira, bolum, satir from sonuc order by sira, satir;
