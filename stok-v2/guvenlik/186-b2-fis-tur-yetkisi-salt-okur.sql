-- 186 SALT OKUR — B2 önerisi kurulursa kim neyi kaybeder (kurulmadan önce çalıştırılır; hiçbir şey yazmaz).
-- 1) Kullanıcı listesindeki Yönetici OLMAYAN her hesap için: siparişe bağlı olmayan Alış (K1) / Satış (K2) fişini bugün kesebiliyor mu,
--    öneriden sonra kesebilecek mi. 2) Son 90 günde siparişe bağlı olmadan kesilmiş, cari satırlı Alış / Satış fişleri: kesen kullanıcı ve
--    öneriye göre o kullanıcının bugünkü yetkisi yetiyor mu (yetmeyecek olanlar = kurulumdan sonra bu işi yapamayacak kişiler).
with t as (select veri from public.tanimlar where id = 'tekil'),
k as (select x as k from t, jsonb_array_elements(coalesce(t.veri -> 'kullanicilar', '[]'::jsonb)) x where coalesce(x ->> 'rol', '') <> 'Yönetici'),
y as (select coalesce(k ->> 'ad', k ->> 'kullaniciAdi') as kullanici,
        (select string_agg(m, ',' order by m) from jsonb_each(coalesce(k -> 'yetkiler', '{}'::jsonb)) e(m, v) where coalesce((v ->> 'kaydetme')::boolean, false)) as kaydetme_moduller,
        exists (select 1 from unnest(array['cari','fisler','muhasebe','siparis','uretim','stok','tanimlar']) m where coalesce((k -> 'yetkiler' -> m ->> 'kaydetme')::boolean, false)) as bugun,
        exists (select 1 from unnest(array['muhasebe','fisler','cari']) m where coalesce((k -> 'yetkiler' -> m ->> 'kaydetme')::boolean, false)) as alis_sonra,
        exists (select 1 from unnest(array['muhasebe','fisler','cari','siparis']) m where coalesce((k -> 'yetkiler' -> m ->> 'kaydetme')::boolean, false)) as satis_sonra
      from k)
select '1-kullanici' as bolum, kullanici, kaydetme_moduller, bugun as bugun_alis_satis,
       alis_sonra as oneri_sonra_alis, satis_sonra as oneri_sonra_satis,
       case when bugun and not alis_sonra then 'Alış kaybeder' else '' end || case when bugun and not satis_sonra then ' · Satış kaybeder' else '' end as etki
  from y order by kullanici;

with t as (select veri from public.tanimlar where id = 'tekil'),
f as (select f.id, f.tur, f.kullanici, f.olusturma::date as gun from public.stk_fis f
       where f.tur in ('Alış', 'Satış') and not coalesce(f.iptal, false) and f.olusturma > now() - interval '90 days'
         and f.siparis_id is null
         and not exists (select 1 from public.stk_hareket h where h.fis_id = f.id and (h.siparis_id is not null or h.kalem_id is not null))
         and exists (select 1 from public.car_hareket c where c.fis_id = f.id)),
u as (select x as k from t, jsonb_array_elements(coalesce(t.veri -> 'kullanicilar', '[]'::jsonb)) x)
select '2-son-90-gun' as bolum, f.tur, coalesce(f.kullanici, '(boş)') as kullanici, count(distinct f.id) as fis_sayisi, min(f.gun) as ilk, max(f.gun) as son,
       case when bool_or(coalesce(u.k ->> 'rol', '') = 'Yönetici') then 'Yönetici — etkilenmez'
            when bool_and(u.k is null) then 'kullanıcı listesinde eşleşmedi (adı değişmiş olabilir) — elle bakın'
            when f.tur = 'Alış' and bool_or(exists (select 1 from unnest(array['muhasebe','fisler','cari']) m where coalesce((u.k -> 'yetkiler' -> m ->> 'kaydetme')::boolean, false))) then 'yetkisi yetiyor'
            when f.tur = 'Satış' and bool_or(exists (select 1 from unnest(array['muhasebe','fisler','cari','siparis']) m where coalesce((u.k -> 'yetkiler' -> m ->> 'kaydetme')::boolean, false))) then 'yetkisi yetiyor'
            else 'KURULUMDAN SONRA YAPAMAZ' end as oneri_sonra
  from f left join u on u.k ->> 'ad' = f.kullanici or u.k ->> 'kullaniciAdi' = f.kullanici
 group by f.tur, f.kullanici order by f.tur, fis_sayisi desc;
