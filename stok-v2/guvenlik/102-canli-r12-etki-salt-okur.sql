-- =====================================================================================================================
--  102-canli-r12-etki-salt-okur.sql — SALT OKUR. Hiçbir şey yazmaz, fonksiyon kurmaz (1 Aralık).
--  Soru: Paket R sürüm 12 (KR094: "prosesin reçete satırı var ama hiçbiri üretimin mamul rengine uymuyor → teslim durur") BUGÜN kurulsa
--  hangi AÇIK üretimin hangi adımının teslimi durur? Kurulumdan ÖNCE reçeteleri tamamlamak için.
--  Önkoşul: Paket R sürüm 11 kurulu (renk eşleşmesi sunucunun kendi işleviyle yapılır: public.rct_mamul_renk_uygun — R12 ile aynı kural).
--  Kural (R12 ile aynı sayım): adımın reçete satırı = kimliği dolu, prosesi bu adım, hammaddesi KAYITLI satır. Hiçbiri emrin mamul rengine
--  uymuyorsa "DURUR". Satır hiç yoksa "durmaz (reçetesiz adım)". En az biri uyuyorsa "durmaz".
--  Bilgi (durdurmaz ama görülsün): mamul rengi BOŞ satırlar (içe aktarma / taslak) hiçbir renge uymaz — durmanın en olası nedeni.
--  Kapsam dışı (R12 bunları DURDURMAZ): renk uyuyor ama bu teslimin bedeni yok; tamir işinde seçilmeyen hammadde; eski istemci (işaretsiz fiş).
--  Açık üretim = tamamlanmamış en az bir adımı olan üretim kaydı. Adım = proses_ilerleme öğesi (ara proses dahil), tamamlandiMi değil.
--  Çıktı: 0 ÖZET · 1 duracak her açık adım (üretim başına) · 2 REÇETE AÇIĞI (ürün – üretim rengi – proses; etkilenen üretimlerle).
--  Ürün / üretim adları sizin verinizdir; paylaşmadan önce bakın. SQL Editor: dosyanın tamamını yapıştırıp bir kez Run.
-- =====================================================================================================================
with adim as (
  select u.id as uid, coalesce(u.takip_kodu, u.siparis_no) as takip, u.urun_id, u.renk, nullif(btrim(coalesce(u.ek ->> 'renkId', '')), '') as renk_id,
         y ->> 'proses' as proses,
         (nullif(btrim(coalesce(y ->> 'araProsesId', '')), '') is not null or nullif(btrim(coalesce(y ->> 'araProsesCariId', '')), '') is not null) as ara
    from public.uretim u
   cross join lateral jsonb_array_elements(case when jsonb_typeof(u.proses_ilerleme) = 'array' then u.proses_ilerleme else '[]'::jsonb end) as y
   where coalesce(y ->> 'tamamlandiMi', '') <> 'true'
),
say as (
  select a.uid, a.proses,
         count(r.x) as satir,
         count(r.x) filter (where public.rct_mamul_renk_uygun(r.x, a.urun_id, a.renk, a.renk_id)) as uyan,
         count(r.x) filter (where nullif(btrim(coalesce(r.x ->> 'mamulRenk', '')), '') is null) as bos_renk,
         string_agg(distinct coalesce(nullif(r.x ->> 'mamulRenk', ''), '(boş)'), ', ') as satir_renkleri
    from adim a
    join public.urunler p on p.id = a.urun_id
    left join lateral jsonb_array_elements(case when jsonb_typeof(p.recete) = 'array' then p.recete else '[]'::jsonb end) as r(x)
      on nullif(btrim(coalesce(r.x ->> 'id', '')), '') is not null and coalesce(r.x ->> 'proses', '') = coalesce(a.proses, '')
     and exists (select 1 from public.urunler h where h.id = r.x ->> 'hammaddeUrunId')
   group by a.uid, a.proses
),
sonuc as (
  select case when s.satir > 0 and s.uyan = 0 then 'DURUR' when s.satir = 0 then 'durmaz (reçetesiz adım)' else 'durmaz' end as r12,
         a.takip, coalesce(p.ad, a.urun_id) as urun, coalesce(a.renk, '?') as uretim_rengi, a.proses, case when a.ara then 'ara proses' else '' end as tur,
         s.satir as adim_recete_satiri, s.uyan as renge_uyan, s.bos_renk as mamul_rengi_bos, coalesce(s.satir_renkleri, '-') as satirlarin_mamul_renkleri
    from adim a join say s on s.uid = a.uid and s.proses is not distinct from a.proses
    left join public.urunler p on p.id = a.urun_id
)
select 1 as sira, * from sonuc where r12 = 'DURUR'
union all
-- REÇETE AÇIĞI LİSTESİ: DURUR satırları ürün – üretim rengi – proses olarak (her biri tamamlanması gereken bir reçete boşluğu).
-- takip sütununda o boşluktan etkilenen açık üretimler. Reçete KENDİLİĞİNDEN tamamlanmaz; bu yalnız liste.
select 2, 'REÇETE AÇIĞI', count(*) || ' açık üretim: ' || string_agg(takip, ', ' order by takip), urun, uretim_rengi, proses, max(tur),
       max(adim_recete_satiri), 0, max(mamul_rengi_bos), max(satirlarin_mamul_renkleri)
  from sonuc where r12 = 'DURUR' group by urun, uretim_rengi, proses
union all
select 0, 'ÖZET', 'açık adım ' || (select count(*) from sonuc) || ' · DURUR ' || (select count(*) from sonuc where r12 = 'DURUR')
       || ' (üretim ' || (select count(distinct takip) from sonuc where r12 = 'DURUR') || ', ürün ' || (select count(distinct urun) from sonuc where r12 = 'DURUR') || ')'
       || ' · reçetesiz adım ' || (select count(*) from sonuc where r12 = 'durmaz (reçetesiz adım)')
       || ' · DURUR olanlardan mamul rengi boş satırlı ' || (select count(*) from sonuc where r12 = 'DURUR' and mamul_rengi_bos > 0)
       || ' · reçete açığı (ürün–renk–proses) ' || (select count(*) from (select distinct urun, uretim_rengi, proses from sonuc where r12 = 'DURUR') z),
       null, null, null, null, null, null, null, null
order by 1, 3, 5;
