-- I3 KANIT DÖKÜMÜ (I4'ten ÖNCE) — test siparişi test siparişi'nın emri, silinen atamaların arşiv kopyaları, dört fiş ve satırları,
-- rezervasyon ve tüketim izi, bugünkü günlük. I4 (plan geri al) emri sileceği için emrin şimdiki hâli burada saklanır.
-- SALT OKUR: yalnız SELECT. Kişi alanları çıkarılır (kullanici, olusturan, iptal_eden, silen, silen_eposta, kullanici_id, kullanici_ad).
-- Çıktı: tur · anahtar · json (tam satır). Supabase'te sonucu "Export → CSV" ile ya da kopyalayarak saklayın.
with sip as (select id from public.siparisler where siparis_no = 'BURAYA-TEST-SIPARIS-NO'),
k as (select kl.planlama ->> 'referansNo' no from public.siparis_kalemleri kl where kl.siparis_id in (select id from sip)),
u as (select x.* from public.uretim x
      where x.rezervasyon_siparis_id in (select id from sip) or x.siparis_no in (select no from k where coalesce(no, '') <> '')),
fis as (select f.* from public.stk_fis f where f.id in ('BURAYA-FIS-1', 'BURAYA-FIS-2', 'BURAYA-FIS-3', 'BURAYA-FIS-4')),
bugun as (select date_trunc('day', now() at time zone 'UTC') at time zone 'UTC' + interval '18 hours' t)
select 'a-siparis' tur, s.id anahtar, (to_jsonb(s) - 'kullanici' - 'olusturan')::text json
  from public.siparisler s where s.id in (select id from sip)
union all
select 'b-kalem', kl.id, to_jsonb(kl)::text from public.siparis_kalemleri kl where kl.siparis_id in (select id from sip)
union all
select 'c-emir', u.id, (to_jsonb(u) - 'kullanici' - 'olusturan')::text from u
union all
select 'd-atama-tablo', t.id, to_jsonb(t)::text from public.uretim_atamalari t where t.uretim_id in (select id from u)
union all
select 'e-arsiv', a.tablo || ' ' || a.islem || ' ' || coalesce(a.satir_id, '-') || ' @ ' || to_char(a.zaman at time zone 'UTC', 'HH24:MI:SS.MS'),
       a.veri::text
  from public.silinen_arsiv a, bugun
 where a.zaman >= bugun.t
   and (a.veri::text like '%BURAYA-TEST-SIPARIS-NO%' or exists (select 1 from u where a.veri::text like '%' || u.id || '%')
        or exists (select 1 from sip where a.veri::text like '%' || sip.id || '%'))
union all
select 'f-fis', f.id, (to_jsonb(f) - 'kullanici' - 'olusturan' - 'iptal_eden')::text from fis f
union all
select 'g-stok-satiri', h.fis_id || ' ' || h.id, (to_jsonb(h) - 'iptal_eden')::text from public.stk_hareket h where h.fis_id in (select id from fis)
union all
select 'h-cari-satiri', c.fis_id || ' ' || c.id, (to_jsonb(c) - 'olusturan' - 'iptal_eden')::text from public.car_hareket c where c.fis_id in (select id from fis)
union all
select 'i-kasa-satiri', x.fis_id || ' ' || x.id, (to_jsonb(x) - 'olusturan' - 'iptal_eden')::text from public.kas_hareket x where x.fis_id in (select id from fis)
union all
select 'j-rezervasyon', r.id, to_jsonb(r)::text from public.stok_rezervasyonlari r where r.siparis_id in (select id from sip)
union all
select 'k-tuketim-izi', z.fis_id || ' ' || z.id, (to_jsonb(z) - 'kullanici')::text from public.rez_tuketim_iz z where z.fis_id in (select id from fis)
union all
select 'l-gunluk', to_char(g.zaman at time zone 'UTC', 'HH24:MI:SS.MS') || ' ' || g.id,
       (to_jsonb(g) - 'kullanici_id' - 'kullanici_ad')::text
  from public.gunluk g, bugun
 where g.zaman >= bugun.t
   and (g.eylem ilike '%BURAYA-TEST-SIPARIS-NO%' or exists (select 1 from u where g.ayrinti::text like '%' || u.id || '%'))
order by 1, 2;
