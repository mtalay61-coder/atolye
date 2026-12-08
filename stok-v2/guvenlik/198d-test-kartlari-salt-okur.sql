-- 198d · CANLI KABUL TESTİ ÖNCESİ — TEST KARTLARININ KESİNLEŞTİRİLMESİ — SALT OKUR (8 Aralık 2026). Tek SELECT; hiçbir şey DEĞİŞMEZ.
-- Kullanıcı: "Yalnız TEST kartlarıyla canlı kabul testini onaylıyorum … Ürün, beden, miktar ve proses bilgilerini önce kesinleştirelim."
-- Bu sorgu SEÇMEZ, yalnız listeler: adında "test" geçen ürün kartları (kullanıcının "TEST kartları" tarifi; ad yalnız ARAMA süzgeci,
-- seçimi kullanıcı yapar), her kartın tipi, ölçü tipi, pasifliği, varsayılan prosesi, proses ücreti anahtarları, reçete satırları
-- (hammadde adlarıyla), aktif varyantları (renk · ölçü) ve o karttan açılmış mevcut emirler.
-- ESKİ TEST HAMMADDESİ: 197 §6 gereği KULLANILMAZ. Ham kimliği depoya yazmamak için md5 özetiyle aranır (6ceeda65…dd214); bir kart bu
-- hammaddenin KENDİSİYSE ya da reçetesinde geçiyorsa satırda "ESKİ TEST HAMMADDESİ" yazar — o kartla test YAPILMAZ.
-- Sonuç kullanıcı / ürün adı içerir; depoya maskelenmeden konmaz.
with recursive t as (
  select u.* from public.urunler u where u.ad ilike '%test%'
),
j(urun_id, v) as (
  select t.id, t.recete from t where t.recete is not null
  union all
  select j.urun_id, e.v from j, lateral (
    select a.value v from jsonb_array_elements(case when jsonb_typeof(j.v) = 'array' then j.v else '[]'::jsonb end) a
    union all
    select o.value from jsonb_each(case when jsonb_typeof(j.v) = 'object' then j.v else '{}'::jsonb end) o
  ) e
),
eski as (
  select distinct j.urun_id from j where jsonb_typeof(j.v) = 'string' and md5(j.v #>> '{}') = '6ceeda656a5eecc64355f513e67dd214'
),
rsat as (
  select t.id urun_id, r.value s, r.ordinality n
    from t, lateral jsonb_array_elements(case when jsonb_typeof(t.recete) = 'array' then t.recete else '[]'::jsonb end) with ordinality r
)
select 1 sira, 'TEST KART' bolum, t.id kimlik,
       format('%s · kategori %s · malzeme %s / mamul %s · ölçü tipi %s · pasif %s · varsayılan proses %s · proses ücreti anahtarları %s · reçete satırı %s%s',
              t.ad, coalesce(t.kategori, '-'), coalesce(t.malzeme_tipi, '-'), coalesce(t.mamul_tipi, '-'), coalesce(t.olcu_tipi, '-'),
              coalesce(t.pasif::text, '-'), coalesce(t.varsayilan_proses, '-'),
              coalesce(case when jsonb_typeof(t.proses_ucretleri) = 'object'
                            then (select string_agg(k, ', ' order by k) from jsonb_object_keys(t.proses_ucretleri) k) end, '-'),
              case when jsonb_typeof(t.recete) = 'array' then jsonb_array_length(t.recete)::text else '-' end,
              case when md5(t.id) = '6ceeda656a5eecc64355f513e67dd214' then ' · ESKİ TEST HAMMADDESİNİN KENDİSİ — KULLANILMAZ'
                   when t.id in (select urun_id from eski) then ' · REÇETEDE ESKİ TEST HAMMADDESİ — BU KARTLA TEST YAPILMAZ' else '' end) deger
  from t
union all
select 2, 'REÇETE', s.urun_id,
       format('satır %s · hammadde %s%s · %s', s.n,
              coalesce(h.ad, '(kart bulunamadı)'),
              case when md5(coalesce(s.s ->> 'hammaddeId', '')) = '6ceeda656a5eecc64355f513e67dd214' then ' [ESKİ TEST HAMMADDESİ]' else '' end,
              left((s.s - 'hammaddeId')::text, 300))
  from rsat s left join public.urunler h on h.id = s.s ->> 'hammaddeId'
union all
select 3, 'VARYANT', v.urun_id,
       format('%s aktif varyant: %s', count(*), string_agg(coalesce(r.ad, 'renksiz') || ' · ' || coalesce(o.ad, 'ölçüsüz'), ', ' order by r.ad, o.ad))
  from public.stk_varyant v left join public.stk_renk r on r.id = v.renk_id left join public.stk_olcu o on o.id = v.olcu_id
 where v.urun_id in (select id from t) and v.aktif group by v.urun_id
union all
select 4, 'MEVCUT EMİR', x.urun_id,
       format('emir %s · aşama %s · adet %s · stoğa %s · bedenler %s', x.siparis_no, coalesce(x.asama, '-'), coalesce(x.adet::text, '-'),
              coalesce(x.stoga_eklendi_mi::text, '-'), left(coalesce(x.beden_miktarlari::text, '-'), 120))
  from public.uretim x where x.urun_id in (select id from t)
union all
select 0, 'ÖZET', null,
       format('adında "test" geçen kart %s · eski test hammaddesini reçetesinde taşıyan %s · bu kartlardan açılmış emir %s · zaman (UTC) %s',
              (select count(*) from t), (select count(*) from eski), (select count(*) from public.uretim where urun_id in (select id from t)),
              to_char(now() at time zone 'UTC', 'YYYY-MM-DD HH24:MI:SS'))
order by sira, kimlik, deger;
