-- =====================================================================================================================
--  89-canli-renksiz-0000-cakisma-salt-okur.sql — SALT OKUR. Hiçbir şey yazmaz, paket gerektirmez (30 Kasım). 88'in tamamlayıcısı.
--  Kullanıcı: "0000 kodunun başka varyantla çakışmadığını ve gerçek 'Standart' renk kaydına bağlı barkodların değişmediğini kontrol et."
--  Kural (1.744.73 + renksiz 0000): renk kimliği BOŞ olan varyant 0000 alır; renk kimliği Tanımlar'daki bir kayda (gerçek "Standart"
--  dahil) bağlı varyant o kaydın kodunu korur. Bu sorgu kuralın canlıda tek anlamlı olup olmadığını denetler:
--   A · 0 kodunu taşıyan renk / model rengi var mı (0000 başka bir renge de çıkar mıydı)
--   B · gerçek "Standart" kaydına KİMLİKLE bağlı varyantlar (barkodları değişmemeli) — liste
--   C · aynı ürün + aynı ölçüde birden çok etkin renksiz varyant (0000 iki varyanta çıkar mıydı)
--   D · aynı ürün + aynı ölçüde hem renksiz hem "Standart" kaydına bağlı varyant (eski 0021 etiketi ikisine birden çıkardı)
--   E · stok numarası tekrarı (farklı ürünlerin barkodu çakışır)  F · yeni 0000'lı barkodlarla aynı tedarikçi (harici) barkodu
--  Ürün adları sizin verinizdir; paylaşmadan önce bakın. SQL Editor: dosyanın tamamını yapıştırıp bir kez Run.
-- =====================================================================================================================
with tr as (select x from public.tanimlar t, jsonb_array_elements(case when jsonb_typeof(t.veri -> 'renkler') = 'array' then t.veri -> 'renkler' else '[]'::jsonb end) x),
tk as (select x from public.tanimlar t, jsonb_array_elements(case when jsonb_typeof(t.veri -> 'renkKombinasyonlari') = 'array' then t.veri -> 'renkKombinasyonlari' else '[]'::jsonb end) x),
tb as (select x from public.tanimlar t, jsonb_array_elements(case when jsonb_typeof(t.veri -> 'bedenler') = 'array' then t.veri -> 'bedenler' else '[]'::jsonb end) x),
std as (select x ->> 'id' as id, x ->> 'barkodKodu' as kod from tr where lower(btrim(x ->> 'ad')) = 'standart'),
v as (select v.id, v.urun_id, u.ad as urun_ad, u.stok_no, v.renk_id, v.olcu_id, o.ad as olcu_ad, coalesce(nullif(btrim(u.olcu_tipi), ''), 'Beden') as tip
        from public.stk_varyant v join public.urunler u on u.id = v.urun_id left join public.stk_olcu o on o.id = v.olcu_id where v.aktif),
yeni as (select v.*, '90' || lpad(v.stok_no::text, 4, '0') || '0000' || lpad(coalesce(case when v.olcu_ad is null or lower(btrim(v.olcu_ad)) in ('standart', '') then coalesce((select x ->> 'barkodKodu' from tb where lower(btrim(x ->> 'ad')) = 'standart' and coalesce(x ->> 'tip', 'Beden') = v.tip limit 1), '0')
           else (select x ->> 'barkodKodu' from tb where lower(btrim(x ->> 'ad')) = lower(btrim(v.olcu_ad)) and coalesce(x ->> 'tip', 'Beden') = v.tip limit 1) end, '?'), 2, '0') as barkod
        from v where v.renk_id is null and v.stok_no is not null),
har as (select u.id as urun_id, u.ad as urun_ad, regexp_replace(coalesce(h ->> 'kod', ''), '\s', '', 'g') as kod from public.urunler u
          cross join lateral jsonb_array_elements(case when jsonb_typeof(u.harici_barkodlar) = 'array' then u.harici_barkodlar else '[]'::jsonb end) h)
select 'A · 0 kodu' as bolum, 1 as no, 'barkod kodu 0 olan renk kaydı / model rengi (0 olmalı)' as kontrol,
       (select count(*) from tr where btrim(coalesce(x ->> 'barkodKodu', '')) <> '' and translate(btrim(x ->> 'barkodKodu'), '0', '') = '')::text || ' / ' || (select count(*) from tk where btrim(coalesce(x ->> 'kod', '')) <> '' and translate(btrim(x ->> 'kod'), '0', '') = '')::text as durum
union all select 'B · Standart kaydına bağlı', 10, 'gerçek "Standart" renk kaydına KİMLİKLE bağlı etkin varyant (barkodu kaydın kodunu korur)',
       (select count(*) from v where renk_id in (select id from std))::text
union all select 'B · Standart kaydına bağlı', 10 + (row_number() over (order by urun_ad, olcu_ad))::int, coalesce(urun_ad, urun_id) || coalesce(' · ölçü ' || olcu_ad, ''),
       'varyant ' || id || ' · renk_id ' || renk_id || ' · barkodunun renk kısmı ' || lpad(coalesce((select kod from std where std.id = v.renk_id), '?'), 4, '0') || ' (değişmez)'
  from v where renk_id in (select id from std)
union all select 'C · renksiz tekrar', 100, 'aynı ürün + ölçüde birden çok etkin renksiz varyant (0 olmalı)',
       (select count(*) from (select urun_id, olcu_id from v where renk_id is null group by 1, 2 having count(*) > 1) z)::text
union all select 'D · renksiz + Standart', 110, 'aynı ürün + ölçüde hem renksiz hem Standart kaydına bağlı varyant (eski 0021 etiketi ikisine çıkardı)',
       (select count(*) from (select urun_id, olcu_id from v where renk_id is null intersect select urun_id, olcu_id from v where renk_id in (select id from std)) z)::text
union all select 'E · stok no', 120, 'birden çok üründe kullanılan stok numarası (0 olmalı)',
       (select count(*) from (select stok_no from public.urunler where stok_no is not null group by 1 having count(*) > 1) z)::text
union all select 'F · harici barkod', 130, 'yeni 0000''lı barkodlardan biriyle AYNI tedarikçi barkodu (0 olmalı)',
       (select count(*) from har join yeni on yeni.barkod = har.kod)::text
union all select 'F · harici barkod', 131, 'yeni barkodu hesaplanamayan renksiz varyant (ölçü kodu Tanımlar''da yok)', (select count(*) from yeni where barkod like '%?%')::text
order by 2;
