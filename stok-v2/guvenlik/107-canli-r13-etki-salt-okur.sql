-- =====================================================================================================================
--  107-canli-r13-etki-salt-okur.sql — SALT OKUR. Hiçbir şey yazmaz, fonksiyon kurmaz (1 Aralık). 102'nin yerini alır (102 + sürüm 13 + istemci).
--  Soru: istemci 1.744.94 ve Paket R sürüm 13 BUGÜN uygulansa (1) hangi AÇIK üretimin teslimi durur, (2) hangi ürün–renk için YENİ üretim
--  açılamaz? Kurulumdan ÖNCE reçeteleri tamamlamak için. Reçeteler KENDİLİĞİNDEN tamamlanmaz; bu yalnız liste.
--  Önkoşul: Paket R sürüm 11+ kurulu (renk eşleşmesi sunucunun kendi işleviyle: public.rct_mamul_renk_uygun — istemci ve R12/R13 ile aynı kural).
--  Sayılan reçete satırı (R12 / R13 / istemci kapısı ile aynı): kimliği dolu, hammaddesi KAYITLI satır.
--  Bölümler (sira):
--    0 ÖZET
--    1 KR095 · açık üretim: ürünün reçetesinde satır VAR, hiçbiri emrin rengine uymuyor → bu üretimin HER teslimi durur (adım adına bakılmaz;
--      varsayılan "Üretim" adımlı üretimler dahil)
--    2 KR094 · açık adım: ürün düzeyinde uyan satır var ama BU adımın satırları emrin rengine uymuyor → bu adımın teslimi durur
--    3 AÇILIŞ ENGELİ · ürün – renk: ürünün etkin varyant renklerinden, reçetesinde hiç uyan satır olmayanlar → 1.744.94'te bu renkte üretim
--      AÇILAMAZ (elle, planlama, telafi). Açık üretimi olmasa da listelenir.
--    4 BİLGİ · varsayılan "Üretim" adımlı açık üretim (reçeteli ürün): 1'de değilse reçete bugün uyuyordur; adım kümesi eski kuralla kurulmuş
--  Kapsam dışı (durdurmaz): renk uyuyor ama bu teslimin bedeni yok (AÇIK-1); reçetesiz ürün; ürün kartı olmayan (numune) üretim.
--  Ürün / üretim adları sizin verinizdir; paylaşmadan önce bakın. SQL Editor: dosyanın tamamını yapıştırıp bir kez Run.
-- =====================================================================================================================
with satir as (
  select p.id as urun_id, r.x
    from public.urunler p
   cross join lateral jsonb_array_elements(case when jsonb_typeof(p.recete) = 'array' then p.recete else '[]'::jsonb end) as r(x)
   where nullif(btrim(coalesce(r.x ->> 'id', '')), '') is not null
     and exists (select 1 from public.urunler h where h.id = r.x ->> 'hammaddeUrunId')
),
acik as (
  select u.id as uid, coalesce(u.takip_kodu, u.siparis_no) as takip, u.urun_id, u.renk, nullif(btrim(coalesce(u.ek ->> 'renkId', '')), '') as renk_id,
         u.proses_ilerleme
    from public.uretim u
   where exists (select 1 from jsonb_array_elements(case when jsonb_typeof(u.proses_ilerleme) = 'array' then u.proses_ilerleme else '[]'::jsonb end) y
                  where coalesce(y ->> 'tamamlandiMi', '') <> 'true')
),
urun_duzey as (
  select a.uid, count(s.x) as satir, count(s.x) filter (where public.rct_mamul_renk_uygun(s.x, a.urun_id, a.renk, a.renk_id)) as uyan,
         count(s.x) filter (where nullif(btrim(coalesce(s.x ->> 'mamulRenk', '')), '') is null) as bos_renk,
         string_agg(distinct coalesce(nullif(s.x ->> 'mamulRenk', ''), '(boş)'), ', ') as renkler
    from acik a left join satir s on s.urun_id = a.urun_id group by a.uid
),
adim as (
  select a.uid, y ->> 'proses' as proses,
         (nullif(btrim(coalesce(y ->> 'araProsesId', '')), '') is not null or nullif(btrim(coalesce(y ->> 'araProsesCariId', '')), '') is not null) as ara
    from acik a cross join lateral jsonb_array_elements(case when jsonb_typeof(a.proses_ilerleme) = 'array' then a.proses_ilerleme else '[]'::jsonb end) y
   where coalesce(y ->> 'tamamlandiMi', '') <> 'true'
),
adim_duzey as (
  select d.uid, d.proses, d.ara, count(s.x) as satir, count(s.x) filter (where public.rct_mamul_renk_uygun(s.x, a.urun_id, a.renk, a.renk_id)) as uyan,
         string_agg(distinct coalesce(nullif(s.x ->> 'mamulRenk', ''), '(boş)'), ', ') as renkler
    from adim d join acik a on a.uid = d.uid
    left join satir s on s.urun_id = a.urun_id and coalesce(s.x ->> 'proses', '') = coalesce(d.proses, '')
   group by d.uid, d.proses, d.ara
),
urun_renk as (
  select distinct v.urun_id, v.renk_id, r.ad as renk
    from public.stk_varyant v join public.stk_renk r on r.id = v.renk_id
   where coalesce(v.aktif, true) and coalesce(r.aktif, true) and exists (select 1 from satir s where s.urun_id = v.urun_id)
),
acilis as (
  select ur.urun_id, ur.renk, ur.renk_id, count(s.x) as satir, count(s.x) filter (where public.rct_mamul_renk_uygun(s.x, ur.urun_id, ur.renk, ur.renk_id)) as uyan,
         count(s.x) filter (where nullif(btrim(coalesce(s.x ->> 'mamulRenk', '')), '') is null) as bos_renk,
         string_agg(distinct coalesce(nullif(s.x ->> 'mamulRenk', ''), '(boş)'), ', ') as renkler
    from urun_renk ur join satir s on s.urun_id = ur.urun_id group by ur.urun_id, ur.renk, ur.renk_id
),
sonuc as (
  select 1 as sira, 'KR095 · üretimin her teslimi durur' as etki, a.takip, coalesce(p.ad, a.urun_id) as urun, coalesce(a.renk, '?') as renk, '(tüm adımlar)' as proses,
         z.satir as recete_satiri, z.uyan as renge_uyan, z.bos_renk as mamul_rengi_bos, coalesce(z.renkler, '-') as satirlarin_mamul_renkleri
    from acik a join urun_duzey z on z.uid = a.uid left join public.urunler p on p.id = a.urun_id
   where z.satir > 0 and z.uyan = 0
  union all
  select 2, 'KR094 · bu adımın teslimi durur', a.takip, coalesce(p.ad, a.urun_id), coalesce(a.renk, '?'), d.proses || case when d.ara then ' (ara proses)' else '' end,
         d.satir, d.uyan, null, coalesce(d.renkler, '-')
    from adim_duzey d join acik a on a.uid = d.uid join urun_duzey z on z.uid = a.uid left join public.urunler p on p.id = a.urun_id
   where d.satir > 0 and d.uyan = 0 and z.uyan > 0
  union all
  select 3, 'AÇILIŞ ENGELİ · bu renkte yeni üretim açılamaz', null, coalesce(p.ad, o.urun_id), o.renk, '-', o.satir, o.uyan, o.bos_renk, coalesce(o.renkler, '-')
    from acilis o left join public.urunler p on p.id = o.urun_id
   where o.uyan = 0
  union all
  select 4, 'BİLGİ · varsayılan "Üretim" adımlı açık üretim (reçeteli ürün)', a.takip, coalesce(p.ad, a.urun_id), coalesce(a.renk, '?'), 'Üretim', z.satir, z.uyan, z.bos_renk, coalesce(z.renkler, '-')
    from acik a join urun_duzey z on z.uid = a.uid left join public.urunler p on p.id = a.urun_id
   where z.satir > 0 and exists (select 1 from jsonb_array_elements(a.proses_ilerleme) y where y ->> 'proses' = 'Üretim')
)
select * from sonuc
union all
select 0, 'ÖZET', null, 'açık üretim ' || (select count(*) from acik)
       || ' · KR095 (üretim durur) ' || (select count(*) from sonuc where sira = 1)
       || ' · KR094 (adım durur) ' || (select count(*) from sonuc where sira = 2)
       || ' · açılış engeli (ürün–renk) ' || (select count(*) from sonuc where sira = 3)
       || ' · bunlardan mamul rengi boş satırlı ' || (select count(*) from sonuc where sira = 3 and mamul_rengi_bos > 0)
       || ' · "Üretim" adımlı açık üretim ' || (select count(*) from sonuc where sira = 4),
       null, null, null, null, null, null
order by 1, 4, 5, 3;
