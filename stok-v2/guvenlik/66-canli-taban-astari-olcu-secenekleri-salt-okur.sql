-- TABAN ASTARI — ÜRÜN KARTI AYARI VE ÖLÇÜ SEÇENEKLERİ, SALT OKUR (28 Kasım). Hiçbir şey yazmaz.
-- A: ürün kartındaki ayarlar (ölçü tipi buradan gelir).   B: Tanımlar'daki BOYUT ölçüleri ve bu ürünün kartında seçenek olarak
-- görünüp görünmediği (uygulamanın kuralı: ölçünün malzeme tipi listesi boşsa her üründe, doluysa yalnız o malzeme tiplerinde görünür).
-- C: Tanımlar'daki BEDEN ölçüleri (karşılaştırma).   D: ürünü kullanan reçeteler hangi ölçü adlarını istiyor.
-- E: ölçü tipi Boyut olan diğer hammaddeler hangi ölçülerle tutuluyor (benzer ürünlerle karşılaştırma).
with u as (select * from public.urunler where ad = 'TABAN ASTARI' and kategori = 'Hammadde'),
b as (select x ->> 'id' as id, x ->> 'ad' as ad, coalesce(nullif(x ->> 'tip', ''), 'Beden') as tip, t.ord,
             case when jsonb_typeof(x -> 'malzemeTipleri') = 'array' then (select coalesce(string_agg(m, ', '), '') from jsonb_array_elements_text(x -> 'malzemeTipleri') m) else coalesce(x ->> 'malzemeTipi', '') end as tipler,
             case when jsonb_typeof(x -> 'malzemeTipleri') = 'array' then x -> 'malzemeTipleri' when coalesce(x ->> 'malzemeTipi', '') <> '' then jsonb_build_array(x ->> 'malzemeTipi') else '[]'::jsonb end as tip_dizi
        from public.tanimlar tn, jsonb_array_elements(case when jsonb_typeof(tn.veri -> 'bedenler') = 'array' then tn.veri -> 'bedenler' else '[]'::jsonb end) with ordinality t(x, ord) where tn.id = 'tekil'),
cikti(bolum, sira, kayit, bilgi_1, bilgi_2) as (
  select 'A ürün kartı', 1, u.ad || ' [' || coalesce(u.stok_no::text, '-') || '] · ' || u.id, 'ölçü tipi ' || coalesce(u.olcu_tipi, '(boş)') || ' · malzeme tipi ' || coalesce(u.malzeme_tipi, '(boş)') || ' · birim ' || coalesce(u.birim, '-') || ' · kategori ' || u.kategori,
         'kart açılışı ' || coalesce(to_char(u.olusturma at time zone 'Europe/Istanbul', 'DD.MM.YYYY HH24:MI'), '-') || ' · sürüm sayacı ' || coalesce(u.surum::text, '-') || ' · varyant ' || (select count(*) from public.stk_varyant v where v.urun_id = u.id) from u
  union all
  select 'B Boyut ölçüsü (Tanımlar)', b.ord, '"' || b.ad || '" · ' || b.id, 'malzeme tipleri: ' || case when b.tipler = '' then '(genel — her üründe görünür)' else b.tipler end
           || ' · bu ürünün kartında seçenek: ' || case when jsonb_array_length(b.tip_dizi) = 0 or b.tip_dizi ? (select malzeme_tipi from u) then 'EVET' else 'hayır' end,
         'bu üründe bu kayda bağlı varyant: ' || (select count(*) from public.stk_varyant v, u where v.urun_id = u.id and v.olcu_id = b.id) || ' · bütün ürünlerde: ' || (select count(*) from public.stk_varyant v where v.olcu_id = b.id)
           || coalesce(' (' || (select string_agg(distinct x.ad, ', ') from public.stk_varyant v join public.urunler x on x.id = v.urun_id where v.olcu_id = b.id) || ')', '') from b where b.tip = 'Boyut'
  union all
  select 'C Beden ölçüsü (Tanımlar)', b.ord, '"' || b.ad || '" · ' || b.id, 'bu üründe bu kayda bağlı varyant: ' || (select count(*) from public.stk_varyant v, u where v.urun_id = u.id and v.olcu_id = b.id), 'bütün ürünlerde: ' || (select count(*) from public.stk_varyant v where v.olcu_id = b.id) from b where b.tip = 'Beden'
  union all
  select 'D reçete kullanımı', row_number() over (order by m.ad), 'ürün ' || m.ad || ' [' || coalesce(m.stok_no::text, '-') || '] · ölçü tipi ' || coalesce(m.olcu_tipi, '(boş)'),
         'TABAN ASTARI satırı ' || count(*) || ' · istenen hammadde ölçüleri: ' || string_agg(distinct coalesce(t.r ->> 'beden', '-'), ', '), 'mamul bedenleri: ' || string_agg(distinct coalesce(t.r ->> 'mamulBeden', '-'), ', ')
    from u join public.urunler m on jsonb_typeof(m.recete) = 'array', jsonb_array_elements(m.recete) t(r) where t.r ->> 'hammaddeUrunId' = u.id group by m.id, m.ad, m.stok_no, m.olcu_tipi
  union all
  select 'E Boyut tipli diğer hammaddeler', row_number() over (order by x.ad), x.ad || ' [' || coalesce(x.stok_no::text, '-') || '] · malzeme tipi ' || coalesce(x.malzeme_tipi, '(boş)'),
         'varyant ölçüleri: ' || coalesce((select string_agg(o.ad || ' [' || o.tur || ']', ', ' order by o.ad) from public.stk_varyant v join public.stk_olcu o on o.id = v.olcu_id where v.urun_id = x.id), '(ölçüsüz)'), ''
    from public.urunler x where x.olcu_tipi = 'Boyut' and x.kategori = 'Hammadde'
)
select bolum, kayit, bilgi_1, bilgi_2 from cikti order by bolum, sira;
