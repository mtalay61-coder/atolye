-- =====================================================================================================================
--  145 — REÇETE / SİPARİŞ / ÜRETİM BOYUT ÖLÇÜMÜ — SALT OKUR. Hiçbir şey yazmaz (3 Aralık).
--  Amaç: "standart reçete + siparişe özel değişiklik + sabit üretim reçetesi" tasarımının (145 belgesi) yerel performans
--  ölçümünü canlı ölçeklere göre kurmak. Yalnız SAYI ve BOYUT döner; ürün / cari / sipariş adı DÖNMEZ (paylaşmaya uygundur).
--  Tek sonuç tablosu: sira | olcu | deger.  SQL Editor: tamamını yapıştırıp bir kez Run.
-- =====================================================================================================================
with
rc as (
  select p.id, jsonb_array_length(p.recete) as n, pg_column_size(p.recete) as bayt,
         (select count(distinct coalesce(x ->> 'mamulRenkId', x ->> 'mamulRenk', '')) from jsonb_array_elements(p.recete) x) as renk_say,
         (select count(distinct coalesce(x ->> 'proses', '')) from jsonb_array_elements(p.recete) x) as proses_say
    from public.urunler p where jsonb_typeof(p.recete) = 'array' and jsonb_array_length(p.recete) > 0
),
sip_acik as (select s.id from public.siparisler s where coalesce(s.tip, '') <> 'Alış' and coalesce(s.durum, '') not in ('İptal', 'Tamamlandı')),
kal as (
  select k.siparis_id, count(*) as n, count(distinct k.urun_id) as urun_say, count(distinct k.urun_id || '|' || coalesce(k.renk, '')) as model_renk_say
    from public.siparis_kalemleri k where k.siparis_id in (select id from sip_acik) group by k.siparis_id
),
-- Açık siparişin bir kaleminin "uyarlanmış reçetesi" için okunacak satır sayısı: kalemin ürününün reçetesindeki, kalemin rengine
-- uyan satırlar (renk adıyla kaba sayım; kimlik eşleşmesi kesin hesap değil — yalnız ölçek için).
kal_satir as (
  select k.id, (select count(*) from jsonb_array_elements(case when jsonb_typeof(p.recete) = 'array' then p.recete else '[]'::jsonb end) x
                 where coalesce(x ->> 'mamulRenk', '') in ('', 'Tüm Renkler') or x ->> 'mamulRenk' = k.renk) as n
    from public.siparis_kalemleri k join public.urunler p on p.id = k.urun_id where k.siparis_id in (select id from sip_acik)
),
ur_acik as (select u.id, u.urun_id from public.uretim u where coalesce(u.asama, '') <> 'Tamamlandı')
select 1 as sira, 'reçeteli ürün' as olcu, (select count(*) from rc)::text as deger
union all select 2, 'reçete satırı: toplam / en çok / ortalama / p95',
  (select sum(n) from rc)::text || ' / ' || (select max(n) from rc)::text || ' / ' || (select round(avg(n)) from rc)::text || ' / '
  || coalesce((select percentile_disc(0.95) within group (order by n) from rc)::text, '-')
union all select 3, 'reçete boyutu (bayt): toplam / en büyük', (select pg_size_pretty(sum(bayt)::bigint) from rc) || ' / ' || (select pg_size_pretty(max(bayt)::bigint) from rc)
union all select 4, 'ürün başına mamul rengi / proses (en çok)', (select max(renk_say) from rc)::text || ' / ' || (select max(proses_say) from rc)::text
union all select 5, 'açık satış siparişi', (select count(*) from sip_acik)::text
union all select 6, 'açık siparişte kalem: toplam / en çok / ortalama', coalesce((select sum(n) from kal)::text, '0') || ' / ' || coalesce((select max(n) from kal)::text, '-') || ' / ' || coalesce((select round(avg(n)) from kal)::text, '-')
union all select 7, 'açık siparişte ürün / model×renk (en çok)', coalesce((select max(urun_say) from kal)::text, '-') || ' / ' || coalesce((select max(model_renk_say) from kal)::text, '-')
union all select 8, 'açık kalem başına uygulanan reçete satırı: toplam / en çok / ortalama',
  coalesce((select sum(n) from kal_satir)::text, '0') || ' / ' || coalesce((select max(n) from kal_satir)::text, '-') || ' / ' || coalesce((select round(avg(n)) from kal_satir)::text, '-')
union all select 9, 'tüm sipariş / kalem', (select count(*) from public.siparisler)::text || ' / ' || (select count(*) from public.siparis_kalemleri)::text
union all select 10, 'üretim emri: açık / toplam', (select count(*) from ur_acik)::text || ' / ' || (select count(*) from public.uretim)::text
union all select 11, 'açık emrin ürün reçetesi satırı: toplam / en çok',
  coalesce((select sum(rc.n) from ur_acik u join rc on rc.id = u.urun_id)::text, '0') || ' / ' || coalesce((select max(rc.n) from ur_acik u join rc on rc.id = u.urun_id)::text, '-')
union all select 12, 'atama: açık (verilmiş, teslim edilmemiş) / toplam',
  (select count(*) from public.uretim_atamalari where coalesce(verildi_mi, false) and not coalesce(tamamlandi_mi, false))::text || ' / ' || (select count(*) from public.uretim_atamalari)::text
union all select 13, 'stok fişi / hareket satırı', (select count(*) from public.stk_fis)::text || ' / ' || (select count(*) from public.stk_hareket)::text
union all select 14, 'reçeteye bağlı tüketim satırı (ek.receteSatirId)', (select count(*) from public.stk_hareket where ek ? 'receteSatirId')::text
union all select 15, 'en büyük teslim fişi (satır)', coalesce((select max(c)::text from (select count(*) c from public.stk_hareket group by fis_id) q), '-')
order by 1;
