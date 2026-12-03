-- =====================================================================================================================
--  138-numune-emri-etki-salt-okur.sql — SALT OKUR. Hiçbir şey yazmaz (3 Aralık). AÇIK-9 incelemesi: modelhane numunesi.
--  Atölye numune emri (Modelhane → "Atölyede numune emri aç") ürün kartı OLMADAN açılır: urun_id boş, reçete emre kopyalanır
--  (ek.numuneMi, ek.modelId, ek.recete). Yerel ölçüm (istemci 1.744.112 + Paket R 17): model reçete satırında mamul bedeni olmadığı ve
--  adımı seçilmemiş satır "Üretim" adımına uymadığı için teslimde HİÇ tüketim oluşmuyor; teslim başarılı görünüyor, hammadde düşmüyor.
--  Bu sorgu canlıda kaç numune emri olduğunu ve teslimlerinde hammadde düşüp düşmediğini listeler. Hızlı numune üretimi (NUM fişi)
--  ayrı sayılır (o yol reçete bağı taşımaz, hammadde düşer).
--  Sütunlar: sira | bolum | anahtar | ayrinti.
--    0 ÖZET
--    1 EMİR  — her numune emri: model, aşama, adımlar, reçete satırı (mamul bedenli / adımı emirde olmayan), iş (tamam / toplam),
--              bu emre bağlı geçerli hammadde çıkışı (satır, toplam, reçeteye bağlı satır)
--    2 RİSK  — işi TAMAMLANMIŞ ama hiç hammadde çıkışı olmayan emir (reçetesi olduğu hâlde düşmemiş tüketim)
--  SQL Editor: tamamını yapıştırıp Run.
-- =====================================================================================================================
with emir as (
  select u.id, u.siparis_no, coalesce(u.model, '?') as model, coalesce(u.asama, '?') as asama, u.olusturuldu,
         coalesce(u.ek ->> 'modelKod', '') as model_kod,
         case when jsonb_typeof(u.ek -> 'recete') = 'array' then u.ek -> 'recete' else '[]'::jsonb end as recete,
         coalesce((select array_agg(p ->> 'proses') from jsonb_array_elements(case when jsonb_typeof(u.proses_ilerleme) = 'array' then u.proses_ilerleme else '[]'::jsonb end) p), '{}'::text[]) as adimlar
    from public.uretim u
   where coalesce(u.ek ->> 'numuneMi', '') = 'true'
),
ozet as (
  select e.*,
         jsonb_array_length(e.recete) as satir_n,
         (select count(*) from jsonb_array_elements(e.recete) r where coalesce(r ->> 'mamulBeden', '') <> '') as bedenli_n,
         (select count(*) from jsonb_array_elements(e.recete) r where not (coalesce(r ->> 'proses', '') = any (e.adimlar))) as adimsiz_n,
         (select count(*) from public.uretim_atamalari a where a.uretim_id = e.id) as is_n,
         (select count(*) from public.uretim_atamalari a where a.uretim_id = e.id and coalesce(a.tamamlandi_mi, false)) as tamam_n,
         (select count(*) from public.stk_hareket h join public.stk_fis f on f.id = h.fis_id
           where h.uretim_id = e.id and h.miktar < 0 and not coalesce(h.iptal, false) and not coalesce(f.iptal, false)) as cikis_n,
         (select coalesce(sum(-h.miktar), 0) from public.stk_hareket h join public.stk_fis f on f.id = h.fis_id
           where h.uretim_id = e.id and h.miktar < 0 and not coalesce(h.iptal, false) and not coalesce(f.iptal, false)) as cikis_top,
         (select count(*) from public.stk_hareket h join public.stk_fis f on f.id = h.fis_id
           where h.uretim_id = e.id and h.miktar < 0 and not coalesce(h.iptal, false) and not coalesce(f.iptal, false)
             and nullif(btrim(coalesce(h.ek ->> 'receteSatirId', '')), '') is not null) as bagli_n
    from emir e
)
select 0 as sira, 'ÖZET' as bolum, 'numune' as anahtar,
       'Paket R ' || public.rct_surum()::text
       || ' · numune emri ' || (select count(*) from ozet)::text
       || ' · tamamlanan iş ' || (select coalesce(sum(tamam_n), 0) from ozet)::text
       || ' · hammadde çıkışlı emir ' || (select count(*) from ozet where cikis_n > 0)::text
       || ' · RİSK (iş tamam, reçete var, çıkış yok) ' || (select count(*) from ozet where tamam_n > 0 and satir_n > 0 and cikis_n = 0)::text
       || ' · hızlı numune fişi (NUM) ' || (select count(*) from public.stk_fis f where f.tur = 'Numune' and not coalesce(f.iptal, false))::text as ayrinti
union all
select 1, 'EMİR', coalesce(siparis_no, '-') || ' · ' || model,
       'model ' || coalesce(nullif(model_kod, ''), '?') || ' · aşama ' || asama || ' · açılış ' || coalesce(to_char(olusturuldu, 'YYYY-MM-DD'), '?')
       || ' · adımlar ' || coalesce(array_to_string(adimlar, ','), '-')
       || ' · reçete satırı ' || satir_n::text || ' (mamul bedenli ' || bedenli_n::text || ', adımı emirde yok ' || adimsiz_n::text || ')'
       || ' · iş ' || tamam_n::text || '/' || is_n::text
       || ' · hammadde çıkışı ' || cikis_n::text || ' satır, toplam ' || cikis_top::text || ' (reçeteye bağlı ' || bagli_n::text || ')'
  from ozet
union all
select 2, 'RİSK · iş tamamlanmış, reçete var, hammadde çıkışı yok', coalesce(siparis_no, '-') || ' · ' || model,
       'reçete satırı ' || satir_n::text || ' · iş ' || tamam_n::text || '/' || is_n::text || ' · adımlar ' || coalesce(array_to_string(adimlar, ','), '-')
  from ozet where tamam_n > 0 and satir_n > 0 and cikis_n = 0
order by 1, 3;
