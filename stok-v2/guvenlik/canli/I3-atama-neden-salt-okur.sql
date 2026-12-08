-- I3 neden incelemesi — test siparişi emrinin atamaları nereye gitti? SALT OKUR: yalnız SELECT; yazmaz, işlev çağırmaz.
-- Satır türleri:
--   emir    : uretim satırı (aşama, sürüm, stoğa eklendi)
--   adim    : proses_ilerleme içindeki her adım (verildi / tamamlandı / JSON içindeki atama sayısı ve miktarları)
--   tablo   : uretim_atamalari tablosundaki satır sayısı
--   gunluk  : bugün 18:00 UTC sonrası bu emre / siparişe ait günlük kayıtları (kullanıcı adı yazdırılmaz)
with sip as (select id from public.siparisler where siparis_no = 'BURAYA-TEST-SIPARIS-NO'),
k as (select kl.planlama ->> 'referansNo' no from public.siparis_kalemleri kl where kl.siparis_id in (select id from sip)),
u as (select x.* from public.uretim x
      where x.rezervasyon_siparis_id in (select id from sip) or x.siparis_no in (select no from k where coalesce(no, '') <> '')),
adim as (
  select u.id uretim_id, a.ord, a.e
    from u, jsonb_array_elements(case when jsonb_typeof(u.proses_ilerleme) = 'array' then u.proses_ilerleme else '[]'::jsonb end) with ordinality a(e, ord)
)
select 'emir' tur, 0 sira, u.siparis_no ad,
       'aşama ' || coalesce(u.asama, '-') || ' · sürüm ' || coalesce(u.surum::text, '-') || ' · stoğa eklendi ' || coalesce(u.stoga_eklendi_mi::text, '-')
       || ' · adet ' || coalesce(u.adet::text, '-') ayrinti
  from u
union all
select 'adim', adim.ord::int, adim.e ->> 'proses',
       'verildi ' || coalesce(adim.e ->> 'verildiMi', '-') || ' · tamamlandı ' || coalesce(adim.e ->> 'tamamlandiMi', '-')
       || ' · JSON atama sayısı ' || coalesce(jsonb_array_length(case when jsonb_typeof(adim.e -> 'atamalar') = 'array' then adim.e -> 'atamalar' end)::text, 'YOK')
       || ' · JSON atamalar ' || coalesce((select string_agg(coalesce(x ->> 'miktar', '?') || ' adet verildi ' || coalesce(x ->> 'verildiMi', '-')
                                              || ' tamamlandı ' || coalesce(x ->> 'tamamlandiMi', '-'), ' | ')
                                          from jsonb_array_elements(case when jsonb_typeof(adim.e -> 'atamalar') = 'array' then adim.e -> 'atamalar' else '[]'::jsonb end) x), '-')
  from adim
union all
select 'tablo', 0, 'uretim_atamalari satırı',
       (select count(*) from public.uretim_atamalari t where t.uretim_id in (select id from u))::text
union all
select 'gunluk', row_number() over (order by g.zaman)::int, to_char(g.zaman at time zone 'UTC', 'HH24:MI:SS') || ' UTC',
       coalesce(g.kapsam, '-') || ' · ' || left(coalesce(g.eylem, ''), 400)
  from public.gunluk g
 where g.zaman >= date_trunc('day', now() at time zone 'UTC') at time zone 'UTC' + interval '18 hours'
   and (g.eylem ilike '%BURAYA-TEST-SIPARIS-NO%' or exists (select 1 from u where g.ayrinti::text like '%' || u.id || '%'))
order by 1, 2;
