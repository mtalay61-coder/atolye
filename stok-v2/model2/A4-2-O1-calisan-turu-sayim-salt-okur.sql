-- A4-2 Ö-1 — ÇALIŞAN TÜRÜ AYRIMI SAYIMI (SALT OKUR; isteğe bağlı, kullanıcı çalıştırır — Claude canlıya bağlanmaz).
-- Amaç: Model 1'in maaşlı bölüm / parça başı / fason ayrımının canlı veride ne kadar güvenilir olduğunu SAYI olarak görmek.
-- Ad, unvan, kimlik DÖKMEZ: yalnız sayımlar. Hiçbir şey yazmaz (tek okuma işlemi; begin read only … rollback).
-- Model 1 kuralı (src/015-sabitler.jsx iscilikBolumu): 1) cari ek.altTip = 'Fasoncu' → cariye yazılır (fason); 2) cari bir bölümün
--   personel listesinde (tanimlar.bolumler[].personel[].cariId) → bölüm (maaşlı; cariye yazılmaz); 3) değilse prosesin ADI bir bölümün
--   prosesler listesindeyse bölüm; 4) hiçbiri değilse cariye yazılır (parça başı).
-- Satırlar: olcu | ayrinti | sayi. "celiski_*" satırlarının 0 olmaması, ayrımın tek işaretle belirlenemediğini gösterir.

begin transaction read only;

with b as (
  select e as bolum from tanimlar t, jsonb_array_elements(coalesce(t.veri -> 'bolumler', '[]'::jsonb)) e where t.id = 'tekil'),
bp as (
  select distinct p ->> 'cariId' cari_id from b, jsonb_array_elements(coalesce(b.bolum -> 'personel', '[]'::jsonb)) p where p ->> 'cariId' is not null),
bpr as (
  select x #>> '{}' proses_ad from b, jsonb_array_elements(coalesce(b.bolum -> 'prosesler', '[]'::jsonb)) x),
pr as (
  select e ->> 'ad' ad from tanimlar t, jsonb_array_elements(coalesce(t.veri -> 'prosesler', '[]'::jsonb)) e where t.id = 'tekil'),
c as (
  select c.id, coalesce(c.tip, '(boş)') tip, coalesce(c.ek ->> 'altTip', '') alt, coalesce(c.pasif, false) pasif,
         c.id in (select cari_id from bp) bolumde
    from cariler c where c.tip in ('Personel', 'Tedarikçi', 'Her İkisi') or c.ek ->> 'altTip' = 'Fasoncu')
select 1 s, 'cari' olcu, format('tip=%s altTip=%s pasif=%s bolumde=%s', tip, nullif(alt, ''), pasif, bolumde) ayrinti, count(*)::bigint sayi
  from c group by tip, alt, pasif, bolumde
union all select 2, 'bolum', 'bölüm sayısı', count(*) from b
union all select 2, 'bolum', 'bölüm personel bağı (benzersiz cari)', count(*) from bp
union all select 2, 'bolum', 'bölüm personel bağı — cari bulunamadı', count(*) from bp where cari_id not in (select id from cariler)
union all select 2, 'bolum', 'bölüme bağlı proses adı', count(*) from bpr
union all select 2, 'bolum', 'bölüme bağlı proses adı — tanımlı proseslerde YOK (ada dayalı bağ kopmuş)', count(*) from bpr where proses_ad not in (select ad from pr where ad is not null)
union all select 2, 'bolum', 'aynı proses adı birden çok bölümde', count(*) from (select proses_ad from bpr group by 1 having count(*) > 1) x
union all select 3, 'celiski_fason_ve_bolumde', 'Fasoncu etiketli ama bir bölümün personel listesinde', count(*) from c where alt = 'Fasoncu' and bolumde
union all select 3, 'celiski_personel_bolumsuz', 'tipi Personel, Fasoncu değil, hiçbir bölümde değil (Model 1: proses adına göre ya bölüm ya parça başı)', count(*)
  from c where tip = 'Personel' and alt <> 'Fasoncu' and not bolumde
order by 1, 2, 3;

rollback;
