-- =====================================================================================================================
--  109-canli-107-payda-salt-okur.sql — SALT OKUR. Hiçbir şey yazmaz, fonksiyon kurmaz (1 Aralık).
--  Soru: 107 her bölümde 0 verdi. Bu "bakılacak bir şey yoktu" mu, "bakıldı ve sorun yok" mu? 107'nin PAYDALARI: kaç reçeteli ürün, kaç
--  ürün–renk çifti değerlendirildi, kaç reçeteli ürünün hiç renkli varyantı yok (bölüm 3 bu ürünlere BAKAMAZ). Sayım kuralı 107 ile aynı.
--  Önkoşul: Paket R sürüm 11+ (public.rct_mamul_renk_uygun). Ürün adları sizin verinizdir. SQL Editor: tamamını yapıştırıp bir kez Run.
-- =====================================================================================================================
with satir as (
  select p.id as urun_id, r.x
    from public.urunler p
   cross join lateral jsonb_array_elements(case when jsonb_typeof(p.recete) = 'array' then p.recete else '[]'::jsonb end) as r(x)
   where nullif(btrim(coalesce(r.x ->> 'id', '')), '') is not null
     and exists (select 1 from public.urunler h where h.id = r.x ->> 'hammaddeUrunId')
),
receteli as (select distinct urun_id from satir),
urun_renk as (
  select distinct v.urun_id, v.renk_id, r.ad as renk
    from public.stk_varyant v join public.stk_renk r on r.id = v.renk_id
   where coalesce(v.aktif, true) and coalesce(r.aktif, true) and v.urun_id in (select urun_id from receteli)
),
cift as (
  select ur.urun_id, ur.renk, count(s.x) filter (where public.rct_mamul_renk_uygun(s.x, ur.urun_id, ur.renk, ur.renk_id)) as uyan
    from urun_renk ur join satir s on s.urun_id = ur.urun_id group by ur.urun_id, ur.renk, ur.renk_id
),
renksiz as (select rc.urun_id from receteli rc where not exists (select 1 from urun_renk ur where ur.urun_id = rc.urun_id))
select 0 as sira, 'ÖZET' as bolum,
       'reçeteli ürün ' || (select count(*) from receteli) || ' · reçete satırı (sayılan) ' || (select count(*) from satir)
       || ' · değerlendirilen ürün–renk çifti ' || (select count(*) from cift) || ' (uyan ' || (select count(*) from cift where uyan > 0)
       || ', açılış engeli ' || (select count(*) from cift where uyan = 0) || ')'
       || ' · renkli varyantı OLMAYAN reçeteli ürün ' || (select count(*) from renksiz)
       || ' · üretim kaydı ' || (select count(*) from public.uretim) as satir
union all
select 1, 'değerlendirilen ürün–renk', coalesce(p.ad, c.urun_id) || ' · ' || c.renk || ' · uyan satır ' || c.uyan
  from cift c left join public.urunler p on p.id = c.urun_id
union all
select 2, 'BAKILAMAYAN: reçeteli ama renkli varyantı yok', coalesce(p.ad, r.urun_id) || ' · reçete renkleri: '
       || coalesce((select string_agg(distinct coalesce(nullif(s.x ->> 'mamulRenk', ''), '(boş)'), ', ') from satir s where s.urun_id = r.urun_id), '-')
  from renksiz r left join public.urunler p on p.id = r.urun_id
order by 1, 3;
