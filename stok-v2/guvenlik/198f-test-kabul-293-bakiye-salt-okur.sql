-- 198f · CANLI KABUL TESTİ — "TEST Kabul 293" KARTLARININ BAKİYESİ — SALT OKUR (8 Aralık 2026). Tek SELECT; hiçbir şey DEĞİŞMEZ.
-- Ne zaman: testten ÖNCE (kart yokken: "kart 0" görülmeli), açılış stoğundan sonra, A0 / A1 / A3'te ve K2 kapanışından SONRA.
-- 197 sorgusu emir bazlıdır (emir silinince "emir bulundu: 0" der); bu sorgu kart bazlıdır: stok, hareket, fiş, rezervasyon, emir,
-- sipariş kalemi ve çöp kutusu. Süzgeç: ürün adı "test kabul 293" ile başlayan kartlar (kullanıcının bu test için açacağı iki kart;
-- uygulama adı "Test Kabul 293…" diye kaydeder — büyük/küçük harf duyarsız). Eski TEST kartları bu süzgece girmez.
-- K2 sonrası beklenen: hammadde 10, mamul 0 / 0, rezervasyon 0 satır, emir 0, sipariş kalemi 0 (sipariş çöpte), ÜRT fişi 0 geçerli / 2 iptal.
with t as (select u.id, u.ad from public.urunler u where u.ad ilike 'test kabul 293%'),
h as (select x.* from public.stk_hareket x where x.urun_id in (select id from t)),
f as (select distinct y.id, y.tur, y.iptal, y.olusturma from public.stk_fis y where y.id in (select fis_id from h))
select 0 sira, 'ÖZET' bolum,
       format('kart %s · hareket %s (iptal %s) · fiş %s (iptal %s) · rezervasyon %s · emir %s · sipariş kalemi %s · zaman (UTC) %s',
              (select count(*) from t), (select count(*) from h), (select count(*) from h where iptal),
              (select count(*) from f), (select count(*) from f where iptal),
              (select count(*) from public.stok_rezervasyonlari r where r.urun_id in (select id from t)),
              (select count(*) from public.uretim e where e.urun_id in (select id from t)),
              (select count(*) from public.siparis_kalemleri k where k.urun_id in (select id from t)),
              to_char(now() at time zone 'UTC', 'YYYY-MM-DD HH24:MI:SS')) deger
union all
select 1, 'KART', format('%s · stok %s · geçerli hareket Σ %s · %s', t.ad,
       coalesce((select string_agg(coalesce(s.renk_ad, '-') || '/' || coalesce(s.olcu_ad, '-') || ': ' || s.miktar::float, ', ' order by s.olcu_ad)
                   from public.stk_stok s where s.urun_id = t.id), 'stok satırı yok'),
       coalesce((select sum(miktar)::float from h where h.urun_id = t.id and not h.iptal), 0),
       case when (select coalesce(sum(s.miktar), 0) from public.stk_stok s where s.urun_id = t.id)
               = (select coalesce(sum(miktar), 0) from h where h.urun_id = t.id and not h.iptal) then 'stok = hareket ✓' else 'stok ≠ hareket ✗' end)
  from t
union all
select 2, 'FİŞ', format('%s · tür %s · %s · %s', f.id, coalesce(f.tur, '-'), case when f.iptal then 'İPTAL' else 'geçerli' end,
       (select string_agg((select ad from t where t.id = h.urun_id) || ' ' || h.miktar::float || case when h.iptal then ' (iptal)' else '' end, ', ')
          from h where h.fis_id = f.id))
  from f
union all
select 3, 'REZERVASYON', format('%s · miktar %s · tüketilen %s · sipariş %s · emir %s', r.urun_ad, r.miktar::float, coalesce(r.tuketilen, 0)::float,
       coalesce(r.siparis_no, '-'), coalesce(r.uretim_no, '-'))
  from public.stok_rezervasyonlari r where r.urun_id in (select id from t)
union all
select 4, 'EMİR', format('emir %s · aşama %s · adet %s · stoğa %s', e.siparis_no, coalesce(e.asama, '-'), coalesce(e.adet::text, '-'), coalesce(e.stoga_eklendi_mi::text, '-'))
  from public.uretim e where e.urun_id in (select id from t)
union all
select 5, 'SİPARİŞ KALEMİ', format('%s · beden %s · miktar %s · karşılanan %s', k.urun_ad, coalesce(k.beden, '-'), k.miktar::float, coalesce(k.karsilanan, 0)::float)
  from public.siparis_kalemleri k where k.urun_id in (select id from t)
union all
select 6, 'ÇÖP', format('%s · %s · %s', c.tur, coalesce(c.baslik, '-'), to_char(c.olusturma at time zone 'UTC', 'YYYY-MM-DD HH24:MI'))
  from public.cop c where c.veri::text ilike '%test kabul 293%'
order by sira, deger;
