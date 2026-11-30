-- =====================================================================================================================
--  86-canli-kart-varyant-gecmis-salt-okur.sql — SALT OKUR. Hiçbir şey yazmaz, hiçbir paket gerektirmez (30 Kasım).
--  Soru (kullanıcı, ekran görüntüsü): "DENEME HAMMADDE" kartında iki satır var — "Bej" ve adı boş (kodlar 0021 · 109) — başlık
--  "1 renk" diyor. Neden iki varyant kaldı? Bu sorgu kartın HER varyantını, bağlı olduğu renk / ölçü kaydını, stok ve hareketini,
--  kaydın ad geçmişini, Tanımlar listesindeki karşılığını, kartı kullanan reçete satırlarını, silinen / eski varyant izlerini ve
--  uygulama günlüğündeki kayıtları tek tabloda verir. Ürün adı aşağıdaki `ara` satırında; başka kart için yalnız orayı değiştirin.
--  Ürün ve kullanıcı adları sizin verinizdir; paylaşmadan önce bakın. SQL Editor: dosyanın tamamını yapıştırıp bir kez Run.
-- =====================================================================================================================
with ara as (select 'DENEME HAMMADDE'::text as ad),
p as (select u.* from public.urunler u, ara where lower(btrim(u.ad)) = lower(btrim(ara.ad))),
v as (select v.*, r.ad as r_ad, r.kod as r_kod, r.barkod_kodu as r_barkod, r.aktif as r_aktif, r.tur as r_tur, r.guncelleme as r_guncelleme,
             o.ad as o_ad, o.aktif as o_aktif,
             (select count(*) from public.stk_hareket h where h.varyant_id = v.id and not coalesce(h.iptal, false)) as h_n,
             (select count(*) from public.stk_hareket h where h.varyant_id = v.id and coalesce(h.iptal, false)) as h_iptal,
             (select coalesce(sum(h.miktar), 0) from public.stk_hareket h where h.varyant_id = v.id and not coalesce(h.iptal, false)) as h_top,
             (select min(h.tarih) from public.stk_hareket h where h.varyant_id = v.id) as h_ilk,
             (select max(h.tarih) from public.stk_hareket h where h.varyant_id = v.id) as h_son
        from public.stk_varyant v join p on p.id = v.urun_id
        left join public.stk_renk r on r.id = v.renk_id left join public.stk_olcu o on o.id = v.olcu_id),
rid as (select distinct renk_id as id from v where renk_id is not null),
tr as (select x from public.tanimlar t, jsonb_array_elements(case when jsonb_typeof(t.veri -> 'renkler') = 'array' then t.veri -> 'renkler' else '[]'::jsonb end) x),
rc as (select u.ad as urun_ad, o.ord, o.x from public.urunler u
         cross join lateral jsonb_array_elements(case when jsonb_typeof(u.recete) = 'array' then u.recete else '[]'::jsonb end) with ordinality o(x, ord)
        where o.x ->> 'hammaddeUrunId' in (select id from p)),
g as (select gg.* from public.gunluk gg where gg.ayrinti::text like any (array(select '%' || id || '%' from p)) or gg.ayrinti::text ilike '%' || (select ad from ara) || '%')
select '0 · kart' as bolum, 1 as no, 'adı eşleşen ürün sayısı (1 olmalı)' as kontrol, (select count(*) from p)::text as durum
union all select '0 · kart', 2, 'ürün', id || ' · kategori ' || coalesce(kategori, '-') || ' · ölçü tipi ' || coalesce(olcu_tipi, '-') || ' · pasif ' || coalesce(pasif::text, '-') || ' · oluşturma ' || coalesce(olusturma::text, '-') from p
union all select '1 · varyant', 10 + (row_number() over (order by olusturma, id))::int,
       'varyant ' || id,
       'renk_id ' || coalesce(renk_id, 'BOŞ') || coalesce(' → kayıt "' || r_ad || '" (tür ' || coalesce(r_tur, '-') || ', kod ' || coalesce(r_kod, '-') || ', barkod kodu ' || coalesce(r_barkod, '-') || ', aktif ' || r_aktif || ', güncelleme ' || coalesce(r_guncelleme::text, '-') || ')', case when renk_id is not null then ' → KAYIT YOK' else '' end)
       || ' · olcu_id ' || coalesce(olcu_id, 'BOŞ') || coalesce(' → "' || o_ad || '"', '')
       || ' · varyant aktif ' || coalesce(aktif::text, '-') || ' · oluşturma ' || coalesce(olusturma::text, '-')
       || ' · hareket ' || h_n || ' (iptal ' || h_iptal || '), toplam ' || h_top || coalesce(' · ilk ' || h_ilk::text || ' son ' || h_son::text, '')
       || ' · stok görünümü ' || coalesce((select s.miktar::text || ' (renk_ad "' || coalesce(s.renk_ad, '') || '")' from public.stk_stok s where s.varyant_id = v.id), '-')
  from v
union all select '2 · renk kaydının ad geçmişi', 40 + (row_number() over (order by zaman, id))::int, 'renk ' || renk_id,
       coalesce(zaman::text, '-') || ' · "' || coalesce(eski_ad, '') || '" → "' || coalesce(yeni_ad, '') || '"' || case when serbest then ' (serbest)' else '' end
  from public.tanim_ad_gecmisi where renk_id in (select id from rid)
union all select '3 · Tanımlar renk listesi', 60 + (row_number() over (order by x ->> 'ad', x ->> 'id'))::int, 'tanım ' || coalesce(x ->> 'id', '?'),
       'ad "' || coalesce(x ->> 'ad', '') || '" · barkod kodu ' || coalesce(x ->> 'barkodKodu', '-') || ' · ton kodu ' || coalesce(x ->> 'kod', '-')
       || case when (x ->> 'id') in (select id from rid) then ' · BU KARTIN VARYANTINA BAĞLI' else ' · bu kartta yok (adı Standart / Bej)' end
  from tr where (x ->> 'id') in (select id from rid) or lower(btrim(x ->> 'ad')) in ('standart', 'bej', '')
union all select '4 · kartı kullanan reçete satırı', 100 + (row_number() over (order by urun_ad, ord))::int, coalesce(urun_ad, '?') || ' · satır ' || coalesce(x ->> 'id', '(kimliksiz #' || ord || ')'),
       'renk "' || coalesce(x ->> 'renk', '') || '" renkId ' || coalesce(x ->> 'renkId', 'yok') || ' · ölçü "' || coalesce(x ->> 'beden', '') || '" · model "' || coalesce(x ->> 'mamulRenk', '') || '" · proses ' || coalesce(x ->> 'proses', '-') || ' · miktar ' || coalesce(x ->> 'miktar', '-')
       || case when x ? 'renkGecmisten' then ' · renkGecmisten ' || (x ->> 'renkGecmisten') else '' end
  from rc
union all select '5 · silinen varyant arşivi', 200 + (row_number() over (order by zaman, id))::int, coalesce(tablo, '?') || ' ' || coalesce(islem, '?') || ' ' || coalesce(satir_id, '?'),
       coalesce(zaman::text, '-') || ' · renk_id ' || coalesce(veri ->> 'renk_id', '-') || ' · olcu_id ' || coalesce(veri ->> 'olcu_id', '-')
  from public.silinen_arsiv where tablo = 'stk_varyant' and veri ->> 'urun_id' in (select id from p)
union all select '6 · eski varyant tabloları', 300 + (row_number() over (order by renk, beden))::int, 'varyantlar (eski)',
       'renk "' || coalesce(renk, '') || '" renk_id ' || coalesce(renk_id, '-') || ' · beden "' || coalesce(beden, '') || '" · miktar ' || coalesce(miktar::text, '-')
  from public.varyantlar where urun_id in (select id from p)
union all select '6 · eski varyant tabloları', 350 + (row_number() over (order by renk, beden))::int, 'stk_eski_varyantlar_g',
       'renk "' || coalesce(renk, '') || '" renk_id ' || coalesce(renk_id, '-') || ' · beden "' || coalesce(beden, '') || '" · miktar ' || coalesce(miktar::text, '-')
  from public.stk_eski_varyantlar_g where urun_id in (select id from p)
union all select '7 · uygulama günlüğü (son 40)', 400 + (row_number() over (order by zaman desc, id))::int, coalesce(zaman::text, '-') || ' · ' || coalesce(eylem, '-') || ' · ' || coalesce(kapsam, '-'),
       coalesce(kullanici_ad, '-') || ' · ' || left(ayrinti::text, 300)
  from (select * from g order by zaman desc limit 40) gz
union all select '8 · çöp kutusu', 500 + (row_number() over (order by olusturma, id))::int, coalesce(tur, '?') || ' · ' || coalesce(baslik, '-'), coalesce(olusturma::text, '-')
  from public.cop where veri::text like any (array(select '%' || id || '%' from p))
order by 2;
