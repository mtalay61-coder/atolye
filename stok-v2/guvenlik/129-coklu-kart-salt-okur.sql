-- =====================================================================================================================
--  129 — AYNI ADIMDA AYNI HAMMADDENİN BİRDEN ÇOK KARTI — SALT OKUR (2 Aralık). Hiçbir şey yazmaz.
--  Bulgu (27001 ekranı): SÜNGER Kesim'de iki kart (4 MM tam, 8 MM yalnız 1027). Onay (hammadde + adım) ve R16 (hammadde + açıklama) iki kartı TEK
--  grup sayar → 8 MM'in boş renkleri görünmez. Kart kimliğiyle (eklemeId) saymaya geçmeden önce canlıda sınıflar:
--    2 GİZLİ AÇIK — bir kart tam, öteki kısmi (bugün ne onay ne R16 görür)
--    3 PARÇALI    — kartlar ayrı ayrı kısmi, birlikte tam (eski bölünmüş kart; kart bazına geçilirse YANLIŞ ret)
--  Pozisyon: "N. Renk" kartı yalnız N'inci bileşeni olan renkte gerekli (sürüm 2).
--  SQL Editor: tamamını yapıştırıp Run.
-- =====================================================================================================================
with rec as (
  select u.id as urun_id, u.ad as urun_ad, r.x
    from public.urunler u cross join lateral jsonb_array_elements(case when jsonb_typeof(u.recete) = 'array' then u.recete else '[]'::jsonb end) as r(x)
   where u.kategori = 'Mamul' and nullif(btrim(coalesce(r.x ->> 'id', '')), '') is not null
     and exists (select 1 from public.urunler h where h.id = r.x ->> 'hammaddeUrunId')
),
renk as (
  select distinct v.urun_id, r.ad as renk, r.id as renk_id from public.stk_varyant v join public.stk_renk r on r.id = v.renk_id
   where coalesce(v.aktif, true) and v.urun_id in (select urun_id from rec)
),
uygun as (  -- kartın gerekli olduğu renkler: "N. Renk" açıklamalı kart yalnız N'inci bileşeni olan renkte (sunucu R16 ile aynı kural)
  select distinct a.urun_id, a.aciklama, m.renk, m.renk_id
    from (select distinct urun_id, coalesce(x ->> 'aciklama', '') as aciklama from rec) a join renk m on m.urun_id = a.urun_id
   where not (a.aciklama similar to '[0-9]+. Renk')
      or case when coalesce(m.renk, '') ~ '^[0-9]+\s*-\s*\S'
              then coalesce(array_length(string_to_array(substring(btrim(coalesce(m.renk, '')) from '^.+ - (.+)'), '/'), 1), 0) >= substring(a.aciklama from '^[0-9]+')::int
              else substring(a.aciklama from '^[0-9]+')::int = 1 end
),
kart as (   -- kart = ürün × adım × hammadde × açıklama × eklemeId; gerekli renklerden kaçını kapsıyor
  select k.urun_id, k.urun_ad, k.proses, k.hid, k.aciklama, k.ekleme, k.hadi,
         (select count(*) from uygun m where m.urun_id = k.urun_id and m.aciklama = k.aciklama
           and exists (select 1 from rec r where r.urun_id = k.urun_id and coalesce(r.x ->> 'proses', '') = k.proses and r.x ->> 'hammaddeUrunId' = k.hid
                         and coalesce(r.x ->> 'aciklama', '') = k.aciklama and coalesce(r.x ->> 'eklemeId', '') = k.ekleme
                         and public.rct_mamul_renk_uygun(r.x, k.urun_id, m.renk, m.renk_id))) as kapsanan
    from (select distinct urun_id, urun_ad, coalesce(x ->> 'proses', '') as proses, x ->> 'hammaddeUrunId' as hid, coalesce(x ->> 'aciklama', '') as aciklama,
                 coalesce(x ->> 'eklemeId', '') as ekleme, x ->> 'hammaddeAd' as hadi from rec) k
),
grup as (   -- aynı adımda aynı hammaddenin birden çok kartı
  select k.urun_id, k.urun_ad, k.proses, k.hid, k.aciklama, min(k.hadi) as hadi, count(*) as kart_sayisi,
         (select count(*) from uygun m where m.urun_id = k.urun_id and m.aciklama = k.aciklama) as renk_sayisi,
         count(*) filter (where k.kapsanan = (select count(*) from uygun m where m.urun_id = k.urun_id and m.aciklama = k.aciklama)) as tam_kart,
         string_agg(k.kapsanan::text, '+' order by k.kapsanan desc) as kart_kapsami,
         (select count(*) from uygun m where m.urun_id = k.urun_id and m.aciklama = k.aciklama
           and exists (select 1 from rec r where r.urun_id = k.urun_id and coalesce(r.x ->> 'proses', '') = k.proses and r.x ->> 'hammaddeUrunId' = k.hid
                         and coalesce(r.x ->> 'aciklama', '') = k.aciklama and public.rct_mamul_renk_uygun(r.x, k.urun_id, m.renk, m.renk_id))) as birlesik
    from kart k group by k.urun_id, k.urun_ad, k.proses, k.hid, k.aciklama having count(*) > 1
),
sinif as (
  select *, case when tam_kart = kart_sayisi then '1 hepsi tam (sorun yok)'
                 when tam_kart > 0 then '2 GİZLİ AÇIK: bir kart tam, öteki kısmi (bugün görünmez; R16 KR098 ile durdurur)'
                 when birlesik = renk_sayisi then '3 PARÇALI: kartlar ayrı ayrı kısmi, birlikte tam (R16 kart bazında YANLIŞ reddeder — kurulumdan önce karar)'
                 else '4 birleşimi de eksik (R16 zaten yakalar)' end as durum
    from grup
)
select 0 as sira, 'ÖZET' as durum, count(*)::text || ' çok kartlı hammadde grubu · ' || count(distinct urun_id)::text || ' ürün' as anahtar, '' as ayrinti from sinif
union all select 1, durum, count(*)::text || ' grup · ' || count(distinct urun_id)::text || ' ürün', '' from sinif group by durum
union all select 2, durum, urun_ad || ' · ' || proses || ' · ' || hadi || case when aciklama <> '' then ' (' || aciklama || ')' else '' end,
       kart_sayisi::text || ' kart · kart kapsamı ' || kart_kapsami || ' / ' || renk_sayisi::text || ' renk · birleşik ' || birlesik::text
  from sinif where durum not like '1%'
order by 1, 2, 3;
