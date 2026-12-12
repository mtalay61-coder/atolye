-- Salt okur: reçete satırlarının kimlik doluluğu (yalnız sayı; ad seçilmez).
with s as (
  select r
  from public.urunler u, jsonb_array_elements(case when jsonb_typeof(u.recete) = 'array' then u.recete else '[]'::jsonb end) r
)
select count(*) as satir,
  count(*) filter (where coalesce(r->>'hammaddeUrunId','') = '') as hammadde_kimliksiz,
  count(*) filter (where coalesce(r->>'proses','') <> '' and coalesce(r->>'prosesId','') = '') as proses_yalniz_ad,
  count(*) filter (where coalesce(r->>'birim','') <> '' and coalesce(r->>'birimId','') = '') as birim_yalniz_ad,
  count(*) filter (where coalesce(r->>'renk','') <> '' and coalesce(r->>'renkId','') = '') as renk_kimliksiz,
  count(*) filter (where coalesce(r->>'beden','') <> '' and coalesce(r->>'olcuId','') = '') as olcu_kimliksiz,
  count(*) filter (where coalesce(r->>'mamulRenk','') <> '' and coalesce(r->>'mamulRenkId','') = '') as mamul_renk_kimliksiz,
  count(*) filter (where coalesce(r->>'mamulBeden','') not in ('', 'Tüm Bedenler') and coalesce(r->>'mamulOlcuId','') = '') as mamul_olcu_kimliksiz,
  count(*) filter (where r->>'miktar' is null or (r->>'miktar') !~ '^[0-9]+(\.[0-9]+)?$') as katsayi_sorunlu
from s;
