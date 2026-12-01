-- =====================================================================================================================
--  119-deneme-1047-recete-renksiz-salt-okur.sql — SALT OKUR. Hiçbir şey yazmaz (2 Aralık).
--  Soru: Deneme Ürün reçetesinde DENEME HAMMADDE satırları hangi hammadde varyantına bağlı? Reçete tablosunda "Standart" görünen hücre
--  (1068 - Siyah, 1047 - BEJ NAPA) RENKSİZ varyant mı, yoksa "Standart" adlı gerçek bir renk kaydı mı? Ürün, 10002 / 10003 üretimlerinin
--  ürün KİMLİĞİYLE bulunur (adla değil). Ayrıca hammaddenin bütün varyantları (renk kimliği dolu mu) listelenir.
--  SQL Editor: dosyanın tamamını yapıştırıp bir kez Run.
-- =====================================================================================================================
with urun as (select distinct urun_id as id from public.uretim where takip_kodu in ('10002', '10003')),
rec as (select x from public.urunler p join urun u on u.id = p.id
         cross join lateral jsonb_array_elements(case when jsonb_typeof(p.recete) = 'array' then p.recete else '[]'::jsonb end) as s(x)),
hm as (select distinct x ->> 'hammaddeUrunId' as id from rec where coalesce(x ->> 'hammaddeUrunId', '') <> '')
select 1 as sira, 'reçete satırı' as bolum,
       concat_ws(' · ', 'mamul ' || coalesce(x ->> 'mamulRenk', '-'), 'hammadde rengi "' || coalesce(x ->> 'renk', '') || '"',
                 'renk kimliği ' || coalesce(nullif(x ->> 'renkId', ''), 'YOK'),
                 'kimlik → ' || coalesce((select r.ad from public.stk_renk r where r.id = x ->> 'renkId'), case when coalesce(x ->> 'renkId', '') = '' then '-' else 'kayıt yok' end),
                 'yer tutucu mu ' || public.stk_yer_tutucu_mu(x ->> 'renk')::text, 'ölçü "' || coalesce(x ->> 'beden', '') || '"',
                 'satır ' || coalesce(x ->> 'id', '?')) as satir
  from rec
union all
select 2, 'hammadde varyantı',
       concat_ws(' · ', coalesce(p.ad, v.urun_id), 'renk ' || coalesce(r.ad, 'RENKSİZ (kimlik yok)'), 'renk kimliği ' || coalesce(v.renk_id, 'YOK'),
                 'ölçü ' || coalesce(o.ad, 'ölçüsüz'), 'aktif ' || v.aktif::text, 'stok ' || coalesce(s.miktar, 0)::text, 'varyant ' || v.id)
  from public.stk_varyant v join hm on hm.id = v.urun_id left join public.urunler p on p.id = v.urun_id
  left join public.stk_renk r on r.id = v.renk_id left join public.stk_olcu o on o.id = v.olcu_id left join public.stk_stok s on s.varyant_id = v.id
union all
select 3, '"Standart" adlı renk kaydı', coalesce(string_agg(r.id || ' · ' || r.ad || ' · aktif ' || r.aktif::text, ' | '), 'YOK')
  from public.stk_renk r where lower(btrim(r.ad)) = 'standart'
order by 1, 3;
