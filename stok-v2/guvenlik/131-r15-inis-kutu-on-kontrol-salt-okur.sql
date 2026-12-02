-- =====================================================================================================================
--  131 — R15'E İNİŞ ÖNCESİ KUTU ÖN KONTROLÜ — SALT OKUR. Hiçbir şey yazmaz. R15'te de R16'da da çalışır.
--  Yalnız Paket R 16 → 15 inişi ZORUNLU olursa kullanılır (bkz. 130 §6.3). İnişten önce, inişten hemen sonra ve
--  istemci 1.744.107'ye geçmeden önce yeniden çalıştırılır.
--  Listeler: kutu adımı TAMAMLANMAMIŞ üretimler (reçetede o renkte tüketen kutu kartı var):
--    K  emirde "Kutusuz"  → R15 + 1.744.107 bu emri kabul eder ve reçetedeki varsayılan kutuyu DÜŞER (yanlış tüketim)
--    S  emirde kutu seçimi yok → R15 + 1.744.107 reçetedeki varsayılan kutuyu DÜŞER (tahmin; R16 bunu KR099 ile durduruyordu)
--  Her satırda: kutu adımında verilmiş açık iş var mı ("adımda açık iş") yoksa henüz adıma gelmemiş mi ("adım önünde"),
--  kutu elle verilmiş mi (elle verilen kutu teslimde yeniden düşülmez). R16 dönemi kutu adımı teslimleri sayılmaz (tamamlanmış).
--  SQL Editor: tamamını yapıştırıp Run. Tek sonuç tablosu: sira | bolum | anahtar | ayrinti.
-- =====================================================================================================================
with rec as (
  select u.id as urun_id, u.ad as urun_ad, r.x
    from public.urunler u cross join lateral jsonb_array_elements(case when jsonb_typeof(u.recete) = 'array' then u.recete else '[]'::jsonb end) as r(x)
   where nullif(btrim(coalesce(r.x ->> 'id', '')), '') is not null
     and exists (select 1 from public.urunler h where h.id = r.x ->> 'hammaddeUrunId')
),
kutu_kart as (
  select distinct rec.urun_id, rec.urun_ad, coalesce(rec.x ->> 'proses', '') as proses, rec.x ->> 'hammaddeUrunId' as hid, h.ad as hammadde_ad
    from rec join public.urunler h on h.id = rec.x ->> 'hammaddeUrunId'
   where case when rec.x ? 'ambalajDegisken' then coalesce(rec.x ->> 'ambalajDegisken', '') = 'true'
              else coalesce(h.kategori, '') <> 'Mamul' and coalesce(h.malzeme_tipi, '') = 'Ambalaj' end
),
uretim_kutu as (
  select u.id as uretim_id, u.siparis_no, u.renk, k.urun_ad, k.proses, k.hid, k.hammadde_ad,
         case when jsonb_typeof(to_jsonb(u.ambalaj)) = 'object' then to_jsonb(u.ambalaj) else '{}'::jsonb end as amb
    from public.uretim u join kutu_kart k on k.urun_id = u.urun_id
   where exists (select 1 from jsonb_array_elements(case when jsonb_typeof(u.proses_ilerleme) = 'array' then u.proses_ilerleme else '[]'::jsonb end) y
                  where coalesce(y ->> 'proses', '') = k.proses and coalesce(y ->> 'tamamlandiMi', '') <> 'true')
     and exists (select 1 from rec r where r.urun_id = k.urun_id and coalesce(r.x ->> 'proses', '') = k.proses and r.x ->> 'hammaddeUrunId' = k.hid
                   and coalesce(r.x ->> 'kullanilmaz', '') <> 'true'
                   and public.rct_mamul_renk_uygun(r.x, k.urun_id, u.renk, nullif(btrim(coalesce(u.ek ->> 'renkId', '')), '')))
),
liste as (
  select case when coalesce(uk.amb ->> 'kutusuz', '') = 'true' then 'K' else 'S' end as tur, uk.*,
         exists (select 1 from public.uretim_atamalari a where a.uretim_id = uk.uretim_id and a.proses = uk.proses
                   and coalesce(a.verildi_mi, false) and not coalesce(a.tamamlandi_mi, false)) as adimda_is,
         exists (select 1 from public.uretim_atamalari a cross join lateral jsonb_object_keys(case when jsonb_typeof(a.ek -> 'verilenHammaddeler') = 'object' then a.ek -> 'verilenHammaddeler' else '{}'::jsonb end) z
                  where a.uretim_id = uk.uretim_id and a.proses = uk.proses and z like uk.hid || '|%') as elle_verildi
    from uretim_kutu uk
   where coalesce(uk.amb ->> 'kutusuz', '') = 'true' or coalesce(uk.amb ->> 'renk', '') = ''
)
select 0 as sira, 'ÖZET' as bolum, 'sürüm' as anahtar,
       'Paket R ' || public.rct_surum()::text || ' · K kutusuz ' || (select count(distinct uretim_id) from liste where tur = 'K')::text
       || ' · S seçimsiz ' || (select count(distinct uretim_id) from liste where tur = 'S')::text as ayrinti
union all select 1, 'K · "Kutusuz" emir, kutu adımı bitmemiş', 'toplam',
       (select count(distinct uretim_id) from liste where tur = 'K')::text || ' üretim · adımda açık iş ' || (select count(*) from liste where tur = 'K' and adimda_is)::text
union all select 2, 'K · "Kutusuz" emir, kutu adımı bitmemiş', coalesce(siparis_no, '-') || ' · ' || urun_ad || ' · ' || coalesce(renk, '?'),
       proses || ' · ' || hammadde_ad || ' · ' || case when adimda_is then 'adımda açık iş' else 'adım önünde' end || case when elle_verildi then ' · kutu elle verilmiş' else '' end
  from liste where tur = 'K'
union all select 3, 'S · kutu seçilmemiş, kutu adımı bitmemiş', 'toplam',
       (select count(distinct uretim_id) from liste where tur = 'S')::text || ' üretim · adımda açık iş ' || (select count(*) from liste where tur = 'S' and adimda_is)::text
union all select 4, 'S · kutu seçilmemiş, kutu adımı bitmemiş', coalesce(siparis_no, '-') || ' · ' || urun_ad || ' · ' || coalesce(renk, '?'),
       proses || ' · ' || hammadde_ad || ' · ' || case when adimda_is then 'adımda açık iş' else 'adım önünde' end || case when elle_verildi then ' · kutu elle verilmiş' else '' end
  from liste where tur = 'S'
order by 1, 3, 4;
