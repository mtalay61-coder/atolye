-- S3 doğrulaması — test siparişi emrinin atamalarında sunucuya yazılmış VERİLEN hammadde (uretim_atamalari.ek.verilenHammaddeler)
-- SALT OKUR: tek SELECT, hiçbir tabloya yazmaz, işlev çağırmaz.
-- Satır türleri: "atama" (her atama bir satır) · "verilen" (atamadaki her verilen hammadde anahtarı) · "toplam" (verilen toplamı).
with sip as (select id from public.siparisler where siparis_no = 'BURAYA-TEST-SIPARIS-NO'),
k as (select kl.planlama ->> 'referansNo' no from public.siparis_kalemleri kl where kl.siparis_id in (select id from sip)),
u as (select x.id, x.siparis_no from public.uretim x
      where x.rezervasyon_siparis_id in (select id from sip) or x.siparis_no in (select no from k where coalesce(no, '') <> '')),
a as (select t.* from public.uretim_atamalari t where t.uretim_id in (select id from u)),
v as (
  select a.id atama_id, kv.key anahtar, kv.value deger
    from a, jsonb_each(case when jsonb_typeof(a.ek -> 'verilenHammaddeler') = 'object' then a.ek -> 'verilenHammaddeler' else '{}'::jsonb end) kv
)
select 'atama' tur, a.id kimlik, a.proses, a.miktar::text miktar,
       'verildi ' || a.verildi_mi || ' · tamamlandı ' || a.tamamlandi_mi
       || ' · verilenHammaddeler ' || coalesce(jsonb_typeof(a.ek -> 'verilenHammaddeler'), 'YOK')
       || ' · dusulenHammaddeler ' || coalesce((a.ek -> 'dusulenHammaddeler')::text, 'YOK')
       || ' · hammaddeDusuldu ' || coalesce((a.ek ->> 'hammaddeDusuldu'), 'YOK') ayrinti
  from a
union all
select 'verilen', v.atama_id, v.anahtar, v.deger ->> 'verilen',
       'beklenen ' || coalesce(v.deger ->> 'beklenen', '?') || ' · birim ' || coalesce(v.deger ->> 'birim', '?') || ' · ad ' || coalesce(v.deger ->> 'ad', '?')
  from v
union all
select 'toplam', null, 'verilen hammadde toplamı (bütün atamalar)', coalesce(sum((v.deger ->> 'verilen')::numeric), 0)::text,
       'emir sayısı ' || (select count(*) from u) || ' · atama sayısı ' || (select count(*) from a)
  from v
order by 1, 2, 3;
