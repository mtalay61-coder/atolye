-- I3 — test siparişi emrinin silinen atamaları SUNUCU ARŞİVİNDE (silinen_arsiv, silme tetikleyicisinin kopyası). SALT OKUR: yalnız SELECT.
-- Kim sildi yazdırılmaz (silen / silen_eposta sütunları okunmaz). Saat UTC (yerel = UTC+3).
with sip as (select id from public.siparisler where siparis_no = 'BURAYA-TEST-SIPARIS-NO'),
k as (select kl.planlama ->> 'referansNo' no from public.siparis_kalemleri kl where kl.siparis_id in (select id from sip)),
u as (select x.id from public.uretim x
      where x.rezervasyon_siparis_id in (select id from sip) or x.siparis_no in (select no from k where coalesce(no, '') <> ''))
select to_char(a.zaman at time zone 'UTC', 'HH24:MI:SS.MS') || ' UTC' silinme,
       a.islem, a.satir_id atama,
       a.veri ->> 'proses' proses,
       a.veri ->> 'miktar' miktar,
       'verildi ' || coalesce(a.veri ->> 'verildi_mi', '-') || ' · tamamlandı ' || coalesce(a.veri ->> 'tamamlandi_mi', '-')
       || ' · verilenHammaddeler ' || coalesce(jsonb_typeof(a.veri -> 'ek' -> 'verilenHammaddeler'), 'YOK')
       || ' · dusulenHammaddeler ' || coalesce((a.veri -> 'ek' -> 'dusulenHammaddeler')::text, 'YOK')
       || ' · kismiKalanKaynak ' || coalesce(a.veri -> 'ek' ->> 'kismiKalanKaynak', '-') durum
  from public.silinen_arsiv a
 where a.tablo = 'uretim_atamalari'
   and a.zaman >= date_trunc('day', now() at time zone 'UTC') at time zone 'UTC' + interval '18 hours'
   and a.veri ->> 'uretim_id' in (select id from u)
 order by a.zaman, a.satir_id;
