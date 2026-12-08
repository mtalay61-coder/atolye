-- 186 SALT OKUR — B2 önerisi kurulursa kim neyi kaybeder (kurulmadan önce çalıştırılır; hiçbir şey yazmaz).
-- 1) Kullanıcı listesindeki Yönetici OLMAYAN her hesap için: siparişe bağlı olmayan Alış (K1) / Satış (K2) fişini bugün kesebiliyor mu,
--    öneriden sonra kesebilecek mi. 2) Son 90 günde siparişe bağlı olmadan kesilmiş, cari satırlı Alış / Satış fişleri: kesen kullanıcı ve
--    öneriye göre o kullanıcının bugünkü yetkisi yetiyor mu (yetmeyecek olanlar = kurulumdan sonra bu işi yapamayacak kişiler). Siparişe bağlı
--    fişler de bağ sınıfıyla listelenir (geçerli bağ = muaf). 8 Aralık (üçüncü tur): tipi fişin türüyle uyuşmayan sipariş bağı (Satış
--    siparişine bağlı Alış, Alış siparişine bağlı Satış) ayrı sınıf — "tip uyumsuz bağ"; muaf DEĞİL, kesenin tür yetkisine bakılır.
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

-- 2) Bağ sınıfı tetikle aynı kuralla (sipariş var, İptal değil, carisi fişin carisi, tipi fişin türü; kalem o siparişin). Sipariş durumu BUGÜNKÜ hâliyle okunur:
--    fiş kesildiğinde açık olup sonra iptal edilen sipariş burada "geçersiz bağ" görünür (o gün geçerliydi) — yalnız etki tahmini içindir.
with t as (select veri from public.tanimlar where id = 'tekil'),
f0 as (select f.id, f.tur, f.kullanici, f.cari_id, f.siparis_id, f.olusturma::date as gun from public.stk_fis f
        where f.tur in ('Alış', 'Satış') and not coalesce(f.iptal, false) and f.olusturma > now() - interval '90 days'
          and exists (select 1 from public.car_hareket c where c.fis_id = f.id)),
bag as (select f0.id as fis, f0.siparis_id as sid, null::text as kid from f0 where f0.siparis_id is not null
        union all
        select h.fis_id, h.siparis_id, h.kalem_id from public.stk_hareket h join f0 on f0.id = h.fis_id
         where h.siparis_id is not null or h.kalem_id is not null),
den as (select b.fis, count(*) as n,
               bool_or(s.id is null or s.durum = 'İptal' or s.cari_id is distinct from f0.cari_id
                       or (b.kid is not null and k.id is not null and k.siparis_id is distinct from s.id)) as gecersiz,
               bool_or(s.id is not null and s.tip is distinct from f0.tur) as tip_uyumsuz
          from bag b join f0 on f0.id = b.fis
          left join public.siparis_kalemleri k on k.id = b.kid
          left join public.siparisler s on s.id = coalesce(b.sid, k.siparis_id)
         group by b.fis),
f as (select f0.*, case when d.fis is null then 'bağsız' when d.gecersiz then 'geçersiz bağ (bugünkü sipariş durumuyla)'
                        when d.tip_uyumsuz then 'tip uyumsuz bağ (sipariş tipi ≠ fiş türü)' else 'geçerli bağ' end as bag_sinifi
        from f0 left join den d on d.fis = f0.id),
u as (select x as k from t, jsonb_array_elements(coalesce(t.veri -> 'kullanicilar', '[]'::jsonb)) x)
select '2-son-90-gun' as bolum, f.tur, f.bag_sinifi, coalesce(f.kullanici, '(boş)') as kullanici, count(distinct f.id) as fis_sayisi, min(f.gun) as ilk, max(f.gun) as son,
       case when f.bag_sinifi = 'geçerli bağ' then 'muaf — etkilenmez'
            when bool_or(coalesce(u.k ->> 'rol', '') = 'Yönetici') then 'Yönetici — etkilenmez'
            when bool_and(u.k is null) then 'kullanıcı listesinde eşleşmedi (adı değişmiş olabilir) — elle bakın'
            when f.tur = 'Alış' and bool_or(exists (select 1 from unnest(array['muhasebe','fisler','cari']) m where coalesce((u.k -> 'yetkiler' -> m ->> 'kaydetme')::boolean, false))) then 'yetkisi yetiyor'
            when f.tur = 'Satış' and bool_or(exists (select 1 from unnest(array['muhasebe','fisler','cari','siparis']) m where coalesce((u.k -> 'yetkiler' -> m ->> 'kaydetme')::boolean, false))) then 'yetkisi yetiyor'
            else 'KURULUMDAN SONRA YAPAMAZ' end as oneri_sonra
  from f left join u on u.k ->> 'ad' = f.kullanici or u.k ->> 'kullaniciAdi' = f.kullanici
 group by f.tur, f.bag_sinifi, f.kullanici order by f.tur, f.bag_sinifi, fis_sayisi desc;
