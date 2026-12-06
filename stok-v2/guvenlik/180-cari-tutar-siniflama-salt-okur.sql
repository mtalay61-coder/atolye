-- 180 SALT OKUR — geçerli fişlerin cari tutar sınıflaması (180-cari-tutar-denetimi-uygula.sql kurallarıyla AYNI ifadeler; kurulum gerekmez,
-- hiçbir şey yazmaz). Canlıda kurulumdan ÖNCE: kaç geçmiş fiş hangi kurala uymuyor, hangileri sınıf dışı / karışık birimli (denetlenmez).
-- Geçmiş veri DÜZELTİLMEZ; bu çıktı yalnız bilgi. Satır başına: fiş, sınıf (S ürünlü alış-satış / sipariş teslimi · P para fişi · U üretim ·
-- dış), karışık birim, bulgular. Sonda sınıf × kural sayımı. Supabase SQL Editor'da tek seferde çalışır (salt okur işlem).
begin transaction read only;

with f as (
  select f.* from public.stk_fis f where not f.iptal
), h as (
  select h.* from public.car_hareket h join f on f.id = h.fis_id where not h.iptal
), ozet as (
  select f.id, f.onek, f.aile, f.tutar, f.para_birimi, coalesce(f.defter, 'Genel') defter,
         case when f.onek = 'ÜRT' then 'U' when f.aile = 'stok' and f.onek in ('AF', 'SF') then 'S' when f.aile = 'para' then 'P' else 'dış' end sinif,
         count(h.id) n, count(distinct coalesce(h.para_birimi, '')) pb, coalesce(sum(h.tutar), 0) top,
         coalesce(sum(h.tutar) filter (where coalesce(h.defter, 'Genel') <> 'Resmi'), 0) top_resmisiz
    from f join h on h.fis_id = f.id
   group by 1, 2, 3, 4, 5, 6
), bulgu as (
  select o.id, 'KDV' kural from ozet o
   where exists (select 1 from h where h.fis_id = o.id and jsonb_typeof(h.ek -> 'kdvOrani') = 'number'
                   and (public.stk_sayi(h.ek ->> 'matrah') is null or public.stk_sayi(h.ek ->> 'kdvTutari') is null
                        or abs(public.stk_sayi(h.ek ->> 'matrah') + public.stk_sayi(h.ek ->> 'kdvTutari') - h.tutar) > 0.01
                        or abs(public.stk_sayi(h.ek ->> 'kdvTutari') - round(public.stk_sayi(h.ek ->> 'matrah') * coalesce(public.stk_sayi(h.ek ->> 'kdvOrani'), 0) / 100, 2)) > 0.01))
  union all
  select o.id, 'KUR' from ozet o
   where exists (select 1 from public.kas_hareket m where m.fis_id = o.id and not m.iptal and public.stk_sayi(m.veri ->> 'kur') is not null and public.stk_sayi(m.veri ->> 'cariTutar') is not null
                   and (abs(round(public.stk_sayi(m.veri ->> 'cariTutar') * public.stk_sayi(m.veri ->> 'kur'), 2) - public.stk_sayi(m.veri ->> 'tutar')) > 0.011
                        or not exists (select 1 from h where h.fis_id = o.id and h.para_birimi is not distinct from coalesce(m.veri ->> 'cariPB', h.para_birimi))))
  union all
  select o.id, 'KASA' from ozet o
    join lateral (select count(*) n, count(*) filter (where public.stk_sayi(m.veri ->> 'cariTutar') is not null) n_ct,
                         coalesce(sum(public.stk_sayi(m.veri ->> 'cariTutar')), 0) top_ct, coalesce(sum(public.stk_sayi(m.veri ->> 'tutar')), 0) top_t
                    from public.kas_hareket m where m.fis_id = o.id and not m.iptal) k on k.n > 0
   where o.sinif = 'P' and o.onek in ('TH', 'ÖD')
     and ((k.n = k.n_ct and (o.tutar is null or abs(o.tutar - k.top_ct) > 0.00001))
          or (k.n_ct = 0 and not exists (select 1 from h where h.fis_id = o.id
                                           and (public.stk_sayi(h.ek ->> 'hesapTutar') is null or h.ek ->> 'hesapPB' is distinct from h.para_birimi))
              and (o.tutar is null or abs(o.tutar - k.top_t) > 0.00001)))
  union all
  select o.id, 'BİRİM' from ozet o
   where o.sinif in ('S', 'P') and o.para_birimi is not null and exists (select 1 from h where h.fis_id = o.id and h.para_birimi is distinct from o.para_birimi)
  union all
  select o.id, 'DEFTER' from ozet o
   where o.sinif in ('S', 'P') and exists (select 1 from h where h.fis_id = o.id and coalesce(h.defter, 'Genel') <> o.defter)
  union all
  select o.id, 'TOPLAM' from ozet o
   where (o.sinif = 'S' and o.pb = 1 and (o.tutar is null or (abs(o.tutar - round(o.top_resmisiz, 6)) > 0.00001 and abs(o.tutar - round(o.top, 6)) > 0.00001)))
      or (o.sinif = 'U' and o.pb = 1 and abs(coalesce(o.tutar, 0) - round(o.top, 6)) > 0.00001)
      or (o.sinif = 'P' and exists (select 1 from (select sum(h.tutar) t from h where h.fis_id = o.id group by h.yon) y where o.tutar is null or abs(o.tutar - y.t) > 0.00001))
), satir as (
  select o.id fis, o.sinif, o.pb > 1 karisik_birim,
         -- B-R bilgisi: Resmi defterli S fişinde başlık = Resmi olmayan toplam (0) — bugünkü istemcinin yazdığı; denetim kabul eder
         (o.sinif = 'S' and o.defter = 'Resmi' and abs(coalesce(o.tutar, 0) - round(o.top_resmisiz, 6)) <= 0.00001 and abs(round(o.top, 6) - round(o.top_resmisiz, 6)) > 0.00001) resmi_baslik_sifir,
         coalesce((select string_agg(b.kural, ',' order by b.kural) from bulgu b where b.id = o.id), '') bulgular
    from ozet o
)
select 'fiş' tur, fis, sinif, karisik_birim::text, resmi_baslik_sifir::text, bulgular from satir where bulgular <> '' or sinif = 'dış' or karisik_birim or resmi_baslik_sifir
union all
select 'sayım', sinif, count(*)::text || ' fiş', count(*) filter (where karisik_birim)::text || ' karışık birim',
       count(*) filter (where resmi_baslik_sifir)::text || ' Resmi başlık 0',
       count(*) filter (where bulgular <> '')::text || ' uyumsuz (' || coalesce(string_agg(distinct nullif(bulgular, ''), ' ; '), '-') || ')'
  from satir group by sinif
order by 1, 2, 3;

rollback;
