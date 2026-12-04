-- 154 — HAMMADDE RENK / ÖLÇÜ YAPISI: SALT OKUR (4 Aralık). Hiçbir şey YAZMAZ; SQL Editor'de çalıştırılır, tek sonuç tablosu döner.
-- Kullanıcı kararı (4 Aralık): "Hammadde baştan belirlensin, renk beden kullanımını onaylıyorum." Kart açılırken renk kullanımı
-- (Renkli / Renksiz) ve ölçü kullanımı (Ölçüsüz / Beden / Boyut) seçilecek, kart kullanılınca değişmeyecek (tasarım 155).
-- Bu sorgu mevcut kartların BUGÜNKÜ yapısını varyantlarından okur; hiçbir karta sınıf YAZMAZ (otomatik sınıflama yok — karışık
-- kartlarda karar kullanıcının).
-- Sınıflama ETKİN varyantlardan yapılır; pasif varyantlar ayrıntıda sayılır.
--   Renk:  RENKSIZ (yalnız renk kaydı olmayan varyant) · RENKLI (yalnız gerçek renk kaydı) · KARISIK (ikisi birden) ·
--          STANDART_KAYDI (adı "Standart" / boş olan gerçek renk kaydına bağlı varyant var — rapor 152 B sınıfı) · VARYANTSIZ
--   Ölçü:  OLCUSUZ · BEDEN · BOYUT · KARISIK (birden çok tür ya da ölçüsüz + ölçülü) · STANDART_KAYDI · DIGER_TUR (Beden / Boyut dışı
--          tür) · VARYANTSIZ
--   Kullanımda: geçerli (iptal edilmemiş) stok hareketi, bir reçetede hammadde olarak geçmesi ya da stok rezervasyonu.
-- Bölüm 1: renk × ölçü özet tablosu (kart sayısı, kullanımda olan). Bölüm 2: kararı kullanıcıya düşen kartlar tek tek (KARISIK,
-- STANDART_KAYDI, DIGER_TUR ya da kartın ölçü tipi alanıyla çelişen ölçü). Çıktıda ürün adları var; depoya konmaz.
with
kart as (
  select u.id, u.ad, coalesce(u.pasif, false) as pasif, coalesce(nullif(btrim(u.olcu_tipi), ''), 'Beden') as olcu_tipi
    from public.urunler u
   where coalesce(u.kategori, '') <> 'Mamul'),
v as (
  select v.urun_id, v.aktif,
         case when v.renk_id is null then 'N' when public.stk_yer_tutucu_mu(r.ad) then 'S' else 'R' end as rk,
         case when v.olcu_id is null then 'N' when public.stk_yer_tutucu_mu(o.ad) then 'S'
              when o.tur = 'Beden' then 'B' when o.tur = 'Boyut' then 'Y' else 'D' end as ok
    from public.stk_varyant v
    left join public.stk_renk r on r.id = v.renk_id
    left join public.stk_olcu o on o.id = v.olcu_id
   where v.urun_id in (select id from kart)),
recetede as (
  select distinct x ->> 'hammaddeUrunId' as id
    from public.urunler u, jsonb_array_elements(case when jsonb_typeof(u.recete) = 'array' then u.recete else '[]'::jsonb end) x),
ozet as (
  select k.id, k.ad, k.pasif, k.olcu_tipi,
         count(v.*) filter (where v.aktif) as n_aktif, count(v.*) filter (where not v.aktif) as n_pasif,
         count(*) filter (where v.aktif and v.rk = 'N') as rn, count(*) filter (where v.aktif and v.rk = 'R') as rr, count(*) filter (where v.aktif and v.rk = 'S') as rs,
         count(*) filter (where v.aktif and v.ok = 'N') as onn, count(*) filter (where v.aktif and v.ok = 'B') as ob, count(*) filter (where v.aktif and v.ok = 'Y') as oy,
         count(*) filter (where v.aktif and v.ok = 'S') as os, count(*) filter (where v.aktif and v.ok = 'D') as od,
         (exists (select 1 from public.stk_hareket h where h.urun_id = k.id and not h.iptal)
          or exists (select 1 from recetede z where z.id = k.id)
          or exists (select 1 from public.stok_rezervasyonlari s where s.urun_id = k.id)) as kullanimda
    from kart k left join v on v.urun_id = k.id
   group by k.id, k.ad, k.pasif, k.olcu_tipi),
sinif as (
  select o.*,
         case when n_aktif = 0 then 'VARYANTSIZ' when rs > 0 then 'STANDART_KAYDI'
              when rn > 0 and rr > 0 then 'KARISIK' when rn > 0 then 'RENKSIZ' else 'RENKLI' end as renk,
         case when n_aktif = 0 then 'VARYANTSIZ' when os > 0 then 'STANDART_KAYDI' when od > 0 then 'DIGER_TUR'
              when (case when onn > 0 then 1 else 0 end) + (case when ob > 0 then 1 else 0 end) + (case when oy > 0 then 1 else 0 end) > 1 then 'KARISIK'
              when onn > 0 then 'OLCUSUZ' when ob > 0 then 'BEDEN' else 'BOYUT' end as olcu
    from ozet o)
select * from (
  select 1 as bolum, renk as renk_durumu, olcu as olcu_durumu, count(*) filter (where not pasif) as etkin_kart,
         count(*) filter (where not pasif and kullanimda) as kullanimda, count(*) as tum_kartlar, null::text as kart_id, null::text as ayrinti
    from sinif group by renk, olcu
  union all
  select 2, renk, olcu, null, null, null, id,
         ad || ' · varyant renksiz ' || rn || ' / renkli ' || rr || ' / Standart kaydı ' || rs
            || ' · ölçüsüz ' || onn || ' / Beden ' || ob || ' / Boyut ' || oy || ' / Standart kaydı ' || os || ' / diğer ' || od
            || ' · pasif varyant ' || n_pasif || ' · kart ölçü tipi ' || olcu_tipi
            || case when kullanimda then ' · KULLANIMDA' else '' end || case when pasif then ' · PASİF KART' else '' end
    from sinif
   where renk in ('KARISIK', 'STANDART_KAYDI') or olcu in ('KARISIK', 'STANDART_KAYDI', 'DIGER_TUR')
      or (olcu = 'BEDEN' and olcu_tipi = 'Boyut') or (olcu = 'BOYUT' and olcu_tipi <> 'Boyut')
) t order by bolum, renk_durumu, olcu_durumu, ayrinti;
