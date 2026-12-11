-- 215 — TEK ÜRETİMİN REZERVASYON DURUMU, SALT OKUR (11 Aralık). Hiçbir şey YAZMAZ: tek SELECT, işlem / kilit / işlev çağrısı yok.
-- NEDEN: 210'dan sonra artanlı (iadeli) teslim denemesi — teslimden ÖNCE ve SONRA aynı sorgu koşulur, fark karşılaştırılır. 214 tek FİŞE
--   bakar; bu dosya ÜRETİME bakar (fiş numarası teslimden önce bilinmez).
-- HEDEF: uretim.siparis_no (ekrandaki üretim numarası, ör. 10004). Başka üretim için yalnız "hedef" satırını değiştir.
-- KİŞİ ADI YOK: fiş / iz kullanıcısı, cari adları seçilmez.
-- BÖLÜMLER:
--   0 HEDEF        — kaç üretim eşleşti (1 olmalı; 0 ya da 2+ ise numarayı denetle)
--   1 ÜRETİM       — model, adet, aşama, rezervasyon bağı
--   2 SİPARİŞ      — bağlı satış siparişi (no, tip, durum)
--   3 REZERVASYON  — siparişin stok rezervasyonları: ürün, renk, beden, miktar, tüketilen, kalan, renk / ölçü kimliği var mı
--   4 RİSK         — 210 geçici güvenli duruşlarının ÖN göstergesi (iadeli teslimde): KR161 = aynı üründe alış rezervasyonu da var;
--                    KR162 = aynı üründe birden çok (renk, ölçü) anahtarı var. Gösterge, kesin sonuç DEĞİL (sunucu teslim anında karar verir)
--   5 FİŞ          — üretimin fişleri: tarih, proses, iptal, sunucu kaydı (rez_sunucu_fis), geri alınmamış iz sayısı
-- Supabase SQL Editor kuralı: dolar işareti yok.
with hedef as (select '10004'::text uretim_no),
u as (select x.* from public.uretim x join hedef on x.siparis_no = hedef.uretim_no),
sp as (select x.* from public.siparisler x join u on x.id = u.rezervasyon_siparis_id),
rz as (select s.* from public.stok_rezervasyonlari s join u on s.siparis_id = u.rezervasyon_siparis_id),
alis as (
  select distinct k.urun_id::text urun_id from public.siparis_kalemleri k join public.siparisler a on a.id = k.siparis_id
   where a.tip = 'Alış' and jsonb_typeof(k.rezervasyonlar) = 'array'
     and exists (select 1 from jsonb_array_elements(k.rezervasyonlar) re join u on re ->> 'siparisId' = u.rezervasyon_siparis_id)),
fis as (select x.* from public.stk_fis x join u on x.uretim_id = u.id),
satir as (
  select 0 sira, 0 alt, 'HEDEF' bolum, 'üretim no ' || (select uretim_no from hedef) kalem,
         (select count(*) from u)::text || ' üretim eşleşti' || case when (select count(*) from u) = 1 then '' else ' — NUMARAYI DENETLE' end deger
  union all select 1, 1, '1 ÜRETİM', 'kimlik · model · renk · adet · aşama',
         u.id || ' · ' || coalesce(u.model, '—') || ' · ' || coalesce(u.renk, '—') || ' · ' || coalesce(u.adet::text, '—') || ' · ' || coalesce(u.asama, '—') from u
  union all select 1, 2, '1 ÜRETİM', 'rezervasyon bağı', coalesce(u.rezervasyon_siparis_id, '(boş — sunucu hesabı bu üretimin fişlerinde devreye girmez)') from u
  union all select 2, 1, '2 SİPARİŞ', 'no · tip · durum · tarih',
         coalesce(sp.siparis_no, '—') || ' · ' || coalesce(sp.tip, '—') || ' · ' || coalesce(sp.durum, '—') || ' · ' || coalesce(sp.tarih::text, '—') from sp
  union all select 3, 0, '3 REZERVASYON', 'satır sayısı', (select count(*)::text from rz)
  union all select 3, row_number() over (order by rz.urun_ad, rz.renk, rz.beden, rz.tarih, rz.id)::int, '3 REZERVASYON',
         'rez ' || rz.id || ' · ' || coalesce(rz.urun_ad, rz.urun_id) || coalesce(' · ' || rz.renk, '') || coalesce(' · ' || rz.beden, ''),
         'miktar ' || coalesce(rz.miktar, 0)::text || ' · tüketilen ' || coalesce(rz.tuketilen, 0)::text
           || ' · kalan ' || greatest(coalesce(rz.miktar, 0) - coalesce(rz.tuketilen, 0), 0)::text || coalesce(' ' || rz.birim, '')
           || ' · renk kimliği ' || case when rz.renk_id is null then 'BOŞ' else 'var' end
           || ' · ölçü kimliği ' || case when rz.olcu_id is null then 'BOŞ' else 'var' end
    from rz
  union all select 4, row_number() over (order by g.urun_ad)::int, '4 RİSK', g.urun_ad,
         case when g.urun_id in (select urun_id from alis) then 'KR161 göstergesi: alış rezervasyonu da var (iadeli teslim reddedilebilir)' else 'alış rezervasyonu yok' end
           || ' · ' || g.anahtar::text || ' (renk, ölçü) anahtarı'
           || case when g.anahtar > 1 then ' — KR162 göstergesi (boş kimlikli satır birden çoğuna uyarsa)' else '' end
    from (select rz.urun_id, min(coalesce(rz.urun_ad, rz.urun_id)) urun_ad, count(distinct (rz.renk_id, rz.olcu_id)) anahtar from rz group by rz.urun_id) g
  union all select 5, row_number() over (order by fis.tarih, fis.id)::int, '5 FİŞ',
         fis.id || ' · ' || coalesce(fis.ek ->> 'proses', '—') || case when coalesce(fis.iptal, false) then ' · İPTAL' else '' end,
         to_char(fis.tarih at time zone 'UTC', 'YYYY-MM-DD HH24:MI:SS') || ' UTC · sunucu kaydı '
           || coalesce((select 'VAR' from public.rez_sunucu_fis r where r.fis_id = fis.id), 'YOK')
           || ' · iz ' || (select count(*) from public.rez_tuketim_iz z where z.fis_id = fis.id and not z.geri_alindi)::text
    from fis
)
select bolum, kalem, deger, sira, alt from satir order by sira, alt;
