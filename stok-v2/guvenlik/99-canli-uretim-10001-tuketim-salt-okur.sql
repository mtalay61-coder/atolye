-- =====================================================================================================================
--  99-canli-uretim-10001-tuketim-salt-okur.sql — SALT OKUR. Hiçbir şey yazmaz, paket gerektirmez (1 Aralık).
--  Soru: Üretim 10001 (Deneme Ürün · 1009 - Bordo Süet · 40:2) Kesim TAMAMLANDI ve stoğa eklendi, ama ekranda DENEME HAMMADDE · Bej
--  "0/2 · ÇIKAN 0 · 2 eksik". Hammadde tüketimi gerçekten yazılmadı mı (sunucu reddi / eski istemci / reçete kapsamı), yoksa yalnız
--  gösterim mi? Ayrıca aynı ürünün SİLİNEN önceki üretiminde ne olmuştu (fişleri iptal olarak kalır)?
--  Bölümler (tek sonuç tablosu):
--    A · aynı ürünün üretim kayıtları (takip, renk, beden, aşama, stoğa eklendi)
--    B · atamalar (proses, miktar, bedenler, verildi / tamamlandı, kayıt ek alanının anahtarları)
--    C · üretime bağlı stok fişleri (iptal edilenler DAHİL — silinen üretimin izi) ve kim / ne zaman / hangi istemci
--    D · bu fişlerin stok hareketleri (ürün, renk / ölçü, miktar, reçete satırı bağı)
--    E · ürünün reçete satırları (hammadde, renk + kimlik, mamul rengi / bedeni, miktar, proses)
--    F · hammaddenin aynı varyantına bugün yazılmış bütün hareketler (üretime bağlı olmayan dahil)
--  Ürün / cari / personel adları sizin verinizdir; paylaşmadan önce bakın. SQL Editor: dosyanın tamamını yapıştırıp bir kez Run.
-- =====================================================================================================================
with hedef as (select distinct urun_id from public.uretim where takip_kodu = '10001' or siparis_no = '10001'),
ur as (select u.* from public.uretim u join hedef h on h.urun_id = u.urun_id),
fis as (
  select f.* from public.stk_fis f
   where f.uretim_id in (select id from ur)
      or exists (select 1 from public.stk_hareket x where x.fis_id = f.id and x.uretim_id is not null and x.urun_id in (select urun_id from hedef))
      or exists (select 1 from public.stk_hareket x where x.fis_id = f.id and x.kaynak = 'Üretim' and x.urun_id in (select urun_id from hedef))
),
rec as (
  select s.x from public.urunler p join hedef h on h.urun_id = p.id
   cross join lateral jsonb_array_elements(case when jsonb_typeof(p.recete) = 'array' then p.recete else '[]'::jsonb end) as s(x)
),
hm as (select distinct x ->> 'hammaddeUrunId' as id from rec where coalesce(x ->> 'hammaddeUrunId', '') <> ''),
sonuc as (
  select 1 as sira, 'A · üretim' as bolum,
         concat_ws(' · ', 'id ' || u.id, 'takip ' || coalesce(u.takip_kodu, u.siparis_no, '?'), 'model ' || coalesce(u.model, '?'), 'renk ' || coalesce(u.renk, '?'),
                   'adet ' || u.adet::text, 'bedenler ' || u.beden_miktarlari::text, 'aşama ' || coalesce(u.asama, '?'),
                   'stoğa eklendi ' || u.stoga_eklendi_mi::text, 'oluşturma ' || coalesce(u.olusturma::text, u.olusturuldu::text, '?')) as satir
    from ur u
  union all
  select 2, 'B · atama',
         concat_ws(' · ', 'üretim ' || a.uretim_id, 'proses ' || a.proses, 'miktar ' || a.miktar::text, 'bedenler ' || a.beden_miktarlari::text,
                   'verildi ' || a.verildi_mi::text, 'tamamlandı ' || a.tamamlandi_mi::text, 'tamamlanma ' || coalesce(a.tamamlanma_tarihi::text, '-'),
                   'tamir ' || a.tamir_mi::text, 'ek anahtarları ' || coalesce((select string_agg(k, ',') from jsonb_object_keys(case when jsonb_typeof(a.ek) = 'object' then a.ek else '{}'::jsonb end) k), '-'))
    from public.uretim_atamalari a where a.uretim_id in (select id from ur)
  union all
  select 3, 'C · stok fişi',
         concat_ws(' · ', 'fiş ' || f.id, 'tür ' || coalesce(f.tur, '?'), 'kaynak ' || coalesce(f.kaynak, '?'), 'üretim ' || coalesce(f.uretim_id, '-'),
                   case when f.iptal then 'İPTAL ' || coalesce(f.iptal_zamani::text, '') || ' ' || coalesce(f.iptal_sebebi, '') else 'geçerli' end,
                   'oluşturma ' || f.olusturma::text, 'kullanıcı ' || coalesce(f.kullanici, '?'),
                   'istemci ' || coalesce(f.ek ->> 'istemciSurum', f.ek ->> 'surum', f.ek ->> 'istemci', '?'),
                   'ek anahtarları ' || coalesce((select string_agg(k, ',') from jsonb_object_keys(case when jsonb_typeof(f.ek) = 'object' then f.ek else '{}'::jsonb end) k), '-'))
    from fis f
  union all
  select 4, 'D · stok hareketi',
         concat_ws(' · ', 'fiş ' || h.fis_id, 'ürün ' || coalesce(p.ad, h.urun_id), coalesce(r.ad, 'renksiz') || ' / ' || coalesce(o.ad, 'ölçüsüz'),
                   'miktar ' || h.miktar::text, 'kaynak ' || coalesce(h.kaynak, '?'),
                   case when h.iptal or f.iptal then 'İPTAL' else 'geçerli' end,
                   'reçete satırı ' || coalesce(nullif(h.ek ->> 'receteSatirId', ''), 'YOK'),
                   'üretim ' || coalesce(h.uretim_id, '-'))
    from public.stk_hareket h join fis f on f.id = h.fis_id
    left join public.urunler p on p.id = h.urun_id
    left join public.stk_varyant v on v.id = h.varyant_id
    left join public.stk_renk r on r.id = v.renk_id left join public.stk_olcu o on o.id = v.olcu_id
  union all
  select 5, 'E · reçete satırı',
         concat_ws(' · ', 'satır ' || coalesce(x ->> 'id', '?'), 'hammadde ' || coalesce(hp.ad, x ->> 'hammaddeAd', x ->> 'hammaddeUrunId', '?'),
                   'renk ' || coalesce(x ->> 'renk', '-') || ' (kimlik ' || coalesce(nullif(x ->> 'renkId', ''), 'yok') || ')',
                   'ölçü ' || coalesce(x ->> 'beden', '-'),
                   'mamul rengi ' || coalesce(x ->> 'mamulRenk', '-') || ' (kimlik ' || coalesce(nullif(x ->> 'mamulRenkId', ''), 'yok') || ')',
                   'mamul bedeni ' || coalesce(x ->> 'mamulBeden', '-'), 'miktar ' || coalesce(x ->> 'miktar', '?'), 'proses ' || coalesce(x ->> 'proses', '-'))
    from rec left join public.urunler hp on hp.id = x ->> 'hammaddeUrunId'
  union all
  select 6, 'F · hammadde hareketi (son 2 gün)',
         concat_ws(' · ', 'fiş ' || h.fis_id, 'ürün ' || coalesce(p.ad, h.urun_id), coalesce(r.ad, 'renksiz') || ' / ' || coalesce(o.ad, 'ölçüsüz'),
                   'miktar ' || h.miktar::text, 'kaynak ' || coalesce(h.kaynak, '?'), case when h.iptal or f.iptal then 'İPTAL' else 'geçerli' end,
                   'tarih ' || h.tarih::text, 'üretim ' || coalesce(h.uretim_id, '-'), 'reçete satırı ' || coalesce(nullif(h.ek ->> 'receteSatirId', ''), 'YOK'))
    from public.stk_hareket h join public.stk_fis f on f.id = h.fis_id
    left join public.urunler p on p.id = h.urun_id
    left join public.stk_varyant v on v.id = h.varyant_id
    left join public.stk_renk r on r.id = v.renk_id left join public.stk_olcu o on o.id = v.olcu_id
   where h.urun_id in (select id from hm) and h.tarih > now() - interval '2 days'
  union all
  select 9, 'Z · özet',
         concat_ws(' · ', 'üretim ' || (select count(*) from ur), 'atama ' || (select count(*) from public.uretim_atamalari a where a.uretim_id in (select id from ur)),
                   'fiş ' || (select count(*) from fis) || ' (iptal ' || (select count(*) from fis where iptal) || ')',
                   'hammadde tüketim hareketi (geçerli) ' || (select count(*) from public.stk_hareket h join fis f on f.id = h.fis_id where not h.iptal and not f.iptal and h.urun_id in (select id from hm)),
                   'reçete satırı ' || (select count(*) from rec))
)
select sira, bolum, satir from sonuc order by sira, satir;
