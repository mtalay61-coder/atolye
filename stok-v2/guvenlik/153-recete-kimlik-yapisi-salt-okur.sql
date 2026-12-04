-- 153 — REÇETE KİMLİK YAPISI: SALT OKUR (4 Aralık). Hiçbir şey YAZMAZ; SQL Editor'de çalıştırılır, tek sonuç tablosu döner.
-- Amaç (rapor 152): yayındaki biçimde renksiz / ölçüsüz satırların sınıfı ve adı "Standart" (yer tutucu) olan GERÇEK renk / ölçü
-- kaydının varlığı. Böyle bir kayıt varsa adı değiştirilince (tanim_renk_ad_degistir) kimliksiz "Standart" satırları o kayda bağlanır
-- (yerel sınama: test/inceleme/sonuc-recete-kimlik/sunucu.txt C ve D). Sorgu yalnız SAYAR; kayıt kimliklerini gösterir, düzeltmez.
-- Sınıflar (152 §2): A yer tutucu ad + kimlik yok (renksiz / ölçüsüz, geçerli biçim) · B yer tutucu ad + kimlik dolu (eski "Standart
-- kaydı" bağı; sunucu tüketimde kimliği yok sayar) · C gerçek ad + kimlik · D gerçek ad + kimlik yok (eski satır; sunucu adla çözer) ·
-- E açık işaret (renkYok / olcuYok true; yayındaki istemci yazmaz, beklenen 0).
with
yr as (select id, ad, aktif from public.stk_renk where public.stk_yer_tutucu_mu(ad)),
yo as (select id, ad, tur, aktif from public.stk_olcu where public.stk_yer_tutucu_mu(ad)),
rs as (
  select u.id as urun, coalesce(u.pasif, false) as pasif, x
    from public.urunler u, jsonb_array_elements(case when jsonb_typeof(u.recete) = 'array' then u.recete else '[]'::jsonb end) x
   where nullif(btrim(coalesce(x ->> 'hammaddeUrunId', '')), '') is not null),
sinif as (
  select urun, pasif,
         case when coalesce(x -> 'renkYok' = 'true'::jsonb, false) then 'E'
              when public.stk_yer_tutucu_mu(x ->> 'renk') then case when nullif(btrim(coalesce(x ->> 'renkId', '')), '') is null then 'A' else 'B' end
              else case when nullif(btrim(coalesce(x ->> 'renkId', '')), '') is null then 'D' else 'C' end end as rs,
         case when coalesce(x -> 'olcuYok' = 'true'::jsonb, false) then 'E'
              when public.stk_yer_tutucu_mu(x ->> 'beden') then case when nullif(btrim(coalesce(x ->> 'olcuId', '')), '') is null then 'A' else 'B' end
              else case when nullif(btrim(coalesce(x ->> 'olcuId', '')), '') is null then 'D' else 'C' end end as os,
         x
    from rs)
select * from (
  select 1 as sira, 'RECETE_RENK_SINIFI' as bulgu, rs as sinif, count(*) filter (where not pasif) as etkin_urunde, count(*) as toplam,
         count(distinct urun) filter (where not pasif)::text || ' etkin ürün' as ayrinti
    from sinif group by rs
  union all
  select 2, 'RECETE_OLCU_SINIFI', os, count(*) filter (where not pasif), count(*), count(distinct urun) filter (where not pasif)::text || ' etkin ürün'
    from sinif group by os
  union all
  select 3, 'YER_TUTUCU_ADLI_RENK_KAYDI', null, count(*) filter (where aktif), count(*), coalesce(string_agg(id || ' "' || ad || '"', ', '), '-') from yr
  union all
  select 4, 'YER_TUTUCU_ADLI_OLCU_KAYDI', null, count(*) filter (where aktif), count(*), coalesce(string_agg(id || ' "' || ad || '" ' || tur, ', '), '-') from yo
  union all
  -- Bu kayıtlara bağlı stok varyantı: renksiz varyanttan AYRI stok tutar; reçete tüketimi buraya değil renksiz varyanta düşer (sınama B3).
  select 5, 'YER_TUTUCU_KAYDA_BAGLI_VARYANT', null, count(*) filter (where v.aktif), count(*),
         coalesce(sum((select coalesce(sum(h.miktar) filter (where not h.iptal), 0) from public.stk_hareket h where h.varyant_id = v.id))::text, '0') || ' bakiye toplamı'
    from public.stk_varyant v where v.renk_id in (select id from yr) or v.olcu_id in (select id from yo)
  union all
  -- Yer tutucu adlı renk kaydının adı değişirse sunucunun sürükleyeceği reçete satırları (ad eşleşir, kimlik boş ya da o kayıt).
  select 6, 'AD_DEGISIRSE_SURUKLENECEK_RECETE_HAMMADDE', null, count(*) filter (where not s.pasif), count(*), count(distinct s.urun)::text || ' ürün'
    from sinif s where exists (select 1 from yr where public.stk_nrm(s.x ->> 'renk') = public.stk_nrm(yr.ad)
                                and coalesce(s.x ->> 'renkId', '') in ('', yr.id))
  union all
  select 7, 'AD_DEGISIRSE_SURUKLENECEK_RECETE_MAMUL', null, count(*) filter (where not s.pasif), count(*), count(distinct s.urun)::text || ' ürün'
    from sinif s where exists (select 1 from yr where public.stk_nrm(s.x ->> 'mamulRenk') = public.stk_nrm(yr.ad)
                                and coalesce(s.x ->> 'mamulRenkId', '') in ('', yr.id))
  union all
  select 8, 'AD_DEGISIRSE_SURUKLENECEK_SIPARIS_KALEMI', null, count(*), count(*), '-'
    from public.siparis_kalemleri k where exists (select 1 from yr where public.stk_nrm(k.renk) = public.stk_nrm(yr.ad))
  union all
  select 9, 'AD_DEGISIRSE_SURUKLENECEK_URETIM', null, count(*), count(*), '-'
    from public.uretim u where exists (select 1 from yr where public.stk_nrm(u.renk) = public.stk_nrm(yr.ad))
  union all
  select 10, 'AD_DEGISIRSE_SURUKLENECEK_REZERVASYON', null, count(*), count(*), '-'
    from public.stok_rezervasyonlari r where exists (select 1 from yr where public.stk_nrm(r.renk) = public.stk_nrm(yr.ad))
  union all
  -- İstemcinin ölçü adı değiştirmesi (082 olcuAdDegistir) ADLA ve tür ayırmadan çevirir: aynı adlı birden çok ölçü kaydı.
  select 11, 'AYNI_ADLI_BIRDEN_COK_OLCU_KAYDI', null, count(*), count(*), coalesce(string_agg(n, ', '), '-')
    from (select public.stk_nrm(ad) || ' (' || string_agg(tur, '/' order by tur) || ')' as n from public.stk_olcu group by public.stk_nrm(ad) having count(*) > 1) q
) t order by sira, sinif;
