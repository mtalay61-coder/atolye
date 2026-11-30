-- =====================================================================================================================
--  90-canli-barkod-tam-tekrar-salt-okur.sql — SALT OKUR. Hiçbir şey yazmaz, paket gerektirmez (30 Kasım). 89'un kapsamını genişletir.
--  89 ölçü kodunu ADLA buldu, yalnız ETKİN varyantlara baktı ve tam barkod tekrarını hesaplamadı; "temiz" sonucu yalnız o kapsam için geçerli.
--  Bu sorgu (1.744.74 kuralıyla): HER varyant (etkin + PASİF) için tam barkodu hesaplar:
--    renk kodu: renk_id doluysa Tanımlar'da KİMLİKLE (renk kaydı ya da model rengi kombinasyonu); renk_id boşsa (renksiz) 0000.
--    ölçü kodu: olcu_id doluysa Tanımlar'ın ölçü listesinde ÖNCE KİMLİKLE, bulunamazsa adla + ölçü tipiyle; olcu_id boşsa "Standart" (00).
--  Denetler: A · kimlikle ve adla bulunan ölçü kodu farklı olan varyant (uygulama adla arar — fark etiket hatasıdır)
--            B · barkodu hesaplanamayan varyant (stok no / renk kodu / ölçü kodu yok)
--            C · TAM BARKOD TEKRARI: aynı barkodu taşıyan iki ya da daha çok varyant (etkin + pasif), liste
--            D · aynı ürün + ölçüde renksiz ve Standart kaydına bağlı varyant (pasif dahil) — eski 0021 etiketi belirsiz, 1.744.74 çözmez
--  Ürün adları sizin verinizdir; paylaşmadan önce bakın. SQL Editor: dosyanın tamamını yapıştırıp bir kez Run.
-- =====================================================================================================================
with tr as (select x from public.tanimlar t, jsonb_array_elements(case when jsonb_typeof(t.veri -> 'renkler') = 'array' then t.veri -> 'renkler' else '[]'::jsonb end) x),
tk as (select x from public.tanimlar t, jsonb_array_elements(case when jsonb_typeof(t.veri -> 'renkKombinasyonlari') = 'array' then t.veri -> 'renkKombinasyonlari' else '[]'::jsonb end) x),
tb as (select x from public.tanimlar t, jsonb_array_elements(case when jsonb_typeof(t.veri -> 'bedenler') = 'array' then t.veri -> 'bedenler' else '[]'::jsonb end) x),
std as (select x ->> 'id' as id from tr where lower(btrim(x ->> 'ad')) = 'standart'),
v as (select v.id, v.aktif, v.urun_id, u.ad as urun_ad, u.stok_no, v.renk_id, v.olcu_id, o.ad as olcu_ad, coalesce(nullif(btrim(u.olcu_tipi), ''), 'Beden') as tip
        from public.stk_varyant v join public.urunler u on u.id = v.urun_id left join public.stk_olcu o on o.id = v.olcu_id),
k as (select v.*,
        case when v.renk_id is null then '0'
             else coalesce((select x ->> 'barkodKodu' from tr where x ->> 'id' = v.renk_id limit 1), (select x ->> 'kod' from tk where x ->> 'id' = v.renk_id limit 1)) end as rkod,
        case when v.olcu_id is null then coalesce((select x ->> 'barkodKodu' from tb where lower(btrim(x ->> 'ad')) = 'standart' and coalesce(x ->> 'tip', 'Beden') = v.tip limit 1), '0')
             else (select x ->> 'barkodKodu' from tb where x ->> 'id' = v.olcu_id limit 1) end as okod_kimlik,
        case when v.olcu_id is null then coalesce((select x ->> 'barkodKodu' from tb where lower(btrim(x ->> 'ad')) = 'standart' and coalesce(x ->> 'tip', 'Beden') = v.tip limit 1), '0')
             else (select x ->> 'barkodKodu' from tb where lower(btrim(x ->> 'ad')) = lower(btrim(v.olcu_ad)) and coalesce(x ->> 'tip', 'Beden') = v.tip limit 1) end as okod_ad
        from v),
b as (select k.*, coalesce(okod_kimlik, okod_ad) as okod,
        case when stok_no is null or rkod is null or btrim(rkod) = '' or coalesce(okod_kimlik, okod_ad) is null then null
             else '90' || lpad(stok_no::text, 4, '0') || lpad(btrim(rkod), 4, '0') || lpad(btrim(coalesce(okod_kimlik, okod_ad)), 2, '0') end as barkod
        from k),
tekrar as (select barkod, count(*) as n, string_agg(coalesce(urun_ad, urun_id) || ' [' || id || case when aktif then '' else ', pasif' end || ']', ' · ' order by urun_ad, id) as kimler
             from b where barkod is not null group by barkod having count(*) > 1)
select 'A · ölçü kodu' as bolum, 1 as no, 'kimlikle ve adla bulunan ölçü kodu FARKLI olan varyant (etkin / pasif)' as kontrol,
       (select count(*) from b where aktif and okod_kimlik is distinct from okod_ad and olcu_id is not null)::text || ' / ' || (select count(*) from b where not aktif and okod_kimlik is distinct from okod_ad and olcu_id is not null)::text as durum
union all select 'A · ölçü kodu', 1 + (row_number() over (order by urun_ad, olcu_ad))::int, coalesce(urun_ad, urun_id) || ' · ölçü ' || coalesce(olcu_ad, '?') || case when aktif then '' else ' (pasif)' end,
       'kimlikle ' || coalesce(okod_kimlik, 'YOK') || ' · adla ' || coalesce(okod_ad, 'YOK') from b where okod_kimlik is distinct from okod_ad and olcu_id is not null
union all select 'B · hesaplanamayan', 100, 'barkodu hesaplanamayan varyant: stok no yok / renk kodu yok / ölçü kodu yok (etkin + pasif)',
       (select count(*) from b where stok_no is null)::text || ' / ' || (select count(*) from b where stok_no is not null and (rkod is null or btrim(rkod) = ''))::text || ' / ' || (select count(*) from b where stok_no is not null and okod is null)::text
union all select 'C · tam barkod tekrarı', 200, 'aynı tam barkodu taşıyan varyant grubu (etkin + pasif; 0 olmalı)', (select count(*) from tekrar)::text
union all select 'C · tam barkod tekrarı', 200 + (row_number() over (order by barkod))::int, barkod || ' (' || n || ' varyant)', kimler from tekrar
union all select 'D · renksiz + Standart', 400, 'aynı ürün + ölçüde renksiz ve Standart kaydına bağlı varyant, pasif dahil (eski 0021 etiketi belirsiz)',
       (select count(*) from (select urun_id, olcu_id from v where renk_id is null intersect select urun_id, olcu_id from v where renk_id in (select id from std)) z)::text
union all select 'E · kapsam', 500, 'taranan varyant (etkin / pasif) · barkodu hesaplanan',
       (select count(*) from b where aktif)::text || ' / ' || (select count(*) from b where not aktif)::text || ' · ' || (select count(*) from b where barkod is not null)::text
order by 2;
