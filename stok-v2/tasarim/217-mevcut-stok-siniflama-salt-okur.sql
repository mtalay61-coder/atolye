-- 217 — MEVCUT STOK SINIFLAMASI (SALT OKUR). Fiş esaslı stok–üretim tasarımı (220) öncesi: bugünkü yanlış görünen stokları
-- KAYIT hatası / HESAP hatası / YANLIŞ ADLANDIRILMIŞ EKRAN değeri olarak ayırır. Hiçbir şey yazmaz, düzeltmez.
-- Supabase SQL Editor kuralı: dolar işareti yok. Kişi adı seçilmez (personel / kullanıcı / cari adı yok).
--
-- SINIFLAR
--   K  KAYIT HATASI — kayıt eksik ya da bütünlüğü bozuk; fiziksel gerçeği sayım söyler, hesap değil.
--     K1 eksi stok, hiç giriş yok              (tüketim / çıkış yazılmış, mal girişi hiç yazılmamış)
--     K2 eksi stok, girişten fazla çıkış        (giriş var ama yetmiyor — eksik alış / açılış / sayım girişi ya da fazla çıkış)
--     K3 fişi olmayan geçerli hareket           (fiş_id boş ya da fiş kaydı yok — "fişsiz hareket olmaz" kuralına aykırı)
--     K4 varyantı olmayan hareket               (stoğa hiç yansımıyor)
--     K5 geçerli fişte iptal işaretli satır     (kısmi iptal — fişin bir kısmı geçerli)
--   H  HESAP HATASI — defter / sayaç tutarsız; kayıtlar var ama birbirini tutmuyor.
--     H1 rezervasyon tüketileni miktarı aşıyor ya da eksi
--     H2 sahipsiz stok rezervasyonu             (siparişi yok / iptal / silinmiş, ya da üretim numarası artık yok)
--     H3 alış kaleminde açık rezervasyon, kalem tamamen teslim alınmış (yolda sayılmaz, defter açık kalmış)
--     H4 silinmiş üretime bağlı geçerli stok hareketi
--     H5 aynı üretim fişinde iade > çıkış       (ürün bazında; artan iadesi tüketimi aşmış)
--   E  YANLIŞ ADLANDIRILMIŞ EKRAN DEĞERİ — veri doğru olabilir, ekrandaki ad yanıltıyor.
--     E1 "rezerve" (defter kalanı) > fiziksel stok   (ekran talebi "ayrılmış" gibi okutuyor; fiziksel ayrım yok)
--     E2 eksi stok varyantı: ekranda serbest 0       (020 `serbest` eksiyi 0'a kırpıyor — açık gizleniyor)
--     E3 açık iş (verildi, teslim alınmadı)          (malzeme ustada ama depo stoğunda sayılıyor: çıkış teslimde yazılıyor)
--     E4 açık işte elle verilen malzeme kaydı         (verilen miktar yalnız atamada; stokta ustada diye görünmüyor)
--
-- SÜTUNLAR: sinif · kod · aciklama · sayi · ornek (en çok 5 kimlik / ürün · varyant)
with
st as (select s.varyant_id, s.urun_id, s.miktar from public.stk_stok s),
hg as (
  select h.varyant_id,
         sum(case when h.miktar > 0 then h.miktar else 0 end) giris,
         sum(case when h.miktar < 0 then -h.miktar else 0 end) cikis
    from public.stk_hareket h join public.stk_fis f on f.id = h.fis_id
   where not coalesce(f.iptal, false) and not coalesce(h.iptal, false)
   group by h.varyant_id
),
eksi as (
  select st.varyant_id, st.urun_id, st.miktar, coalesce(hg.giris, 0) giris, coalesce(hg.cikis, 0) cikis
    from st left join hg on hg.varyant_id = st.varyant_id
   where st.miktar < 0
),
etiket as (
  select v.id varyant_id, coalesce(u.ad, v.urun_id) || ' · ' || coalesce(r.ad, '—') || ' · ' || coalesce(o.ad, '—') ad
    from public.stk_varyant v left join public.urunler u on u.id = v.urun_id
         left join public.stk_renk r on r.id = v.renk_id left join public.stk_olcu o on o.id = v.olcu_id
),
rezkalan as (
  select s.urun_id, s.renk_id, s.olcu_id, sum(greatest(coalesce(s.miktar, 0) - coalesce(s.tuketilen, 0), 0)) kalan
    from public.stok_rezervasyonlari s group by 1, 2, 3
),
acik_is as (
  select a.* from public.uretim_atamalari a
   where coalesce(a.verildi_mi, false) and not coalesce(a.tamamlandi_mi, false)
),
satir as (
  -- K1 / K2
  select 1 s, 'K' sinif, 'K1' kod, 'eksi stok, hiç giriş yok' aciklama, count(*) sayi,
         string_agg(e2.ad || ' = ' || round(e.miktar, 4)::text, ' | ' order by e.miktar) filter (where e.rn <= 5) ornek
    from (select eksi.*, row_number() over (order by miktar) rn from eksi where giris = 0) e join etiket e2 on e2.varyant_id = e.varyant_id
  union all
  select 2, 'K', 'K2', 'eksi stok, girişten fazla çıkış', count(*),
         string_agg(e2.ad || ' = ' || round(e.miktar, 4)::text || ' (giriş ' || round(e.giris, 4)::text || ', çıkış ' || round(e.cikis, 4)::text || ')', ' | ' order by e.miktar) filter (where e.rn <= 5)
    from (select eksi.*, row_number() over (order by miktar) rn from eksi where giris > 0) e join etiket e2 on e2.varyant_id = e.varyant_id
  union all
  select 3, 'K', 'K3', 'fişi olmayan geçerli hareket', count(*), string_agg(x.id, ' | ') filter (where x.rn <= 5)
    from (select h.id, row_number() over (order by h.id) rn from public.stk_hareket h
           where not coalesce(h.iptal, false) and (h.fis_id is null or not exists (select 1 from public.stk_fis f where f.id = h.fis_id))) x
  union all
  select 4, 'K', 'K4', 'varyantı olmayan hareket', count(*), string_agg(x.id, ' | ') filter (where x.rn <= 5)
    from (select h.id, row_number() over (order by h.id) rn from public.stk_hareket h
           where h.varyant_id is null or not exists (select 1 from public.stk_varyant v where v.id = h.varyant_id)) x
  union all
  select 5, 'K', 'K5', 'geçerli fişte iptal işaretli satır (fiş sayısı)', count(distinct x.fis_id), string_agg(distinct x.fis_id, ' | ')
    from (select h.fis_id from public.stk_hareket h join public.stk_fis f on f.id = h.fis_id
           where not coalesce(f.iptal, false) and coalesce(h.iptal, false)) x
  -- H1–H5
  union all
  select 6, 'H', 'H1', 'rezervasyon tüketileni miktarı aşıyor ya da eksi', count(*), string_agg(x.id, ' | ') filter (where x.rn <= 5)
    from (select s.id, row_number() over (order by s.id) rn from public.stok_rezervasyonlari s
           where coalesce(s.tuketilen, 0) < 0 or coalesce(s.tuketilen, 0) > coalesce(s.miktar, 0) + 0.000001) x
  union all
  select 7, 'H', 'H2', 'sahipsiz stok rezervasyonu (sipariş yok / iptal ya da üretim no yok)', count(*),
         string_agg(x.id || ' (' || coalesce(x.siparis_no, '?') || ' / ' || coalesce(x.uretim_no, '?') || ')', ' | ') filter (where x.rn <= 5)
    from (select s.*, row_number() over (order by s.id) rn from public.stok_rezervasyonlari s
           where not exists (select 1 from public.siparisler p where p.id = s.siparis_id and coalesce(p.durum, '') <> 'İptal')
              or (nullif(btrim(coalesce(s.uretim_no, '')), '') is not null
                  and not exists (select 1 from public.uretim u where u.siparis_no::text = s.uretim_no::text))) x
  union all
  select 8, 'H', 'H3', 'teslim alınmış alış kaleminde açık rezervasyon (kalem sayısı)', count(*), string_agg(x.no, ' | ') filter (where x.rn <= 5)
    from (select p.siparis_no || ' / ' || k.id no, row_number() over (order by p.siparis_no, k.id) rn
            from public.siparis_kalemleri k join public.siparisler p on p.id = k.siparis_id
           where p.tip = 'Alış' and coalesce(p.durum, '') <> 'İptal'
             and coalesce(k.karsilanan, 0) >= coalesce(k.miktar, 0) and jsonb_typeof(k.rezervasyonlar) = 'array'
             and exists (select 1 from jsonb_array_elements(k.rezervasyonlar) r
                          where coalesce((r ->> 'miktar')::numeric, 0) - coalesce((r ->> 'tuketilen')::numeric, 0) > 0.000001)) x
  union all
  select 9, 'H', 'H4', 'silinmiş üretime bağlı geçerli stok hareketi (fiş sayısı)', count(distinct x.fis_id), string_agg(distinct x.fis_id, ' | ')
    from (select h.fis_id from public.stk_hareket h join public.stk_fis f on f.id = h.fis_id
           where not coalesce(f.iptal, false) and not coalesce(h.iptal, false) and h.uretim_id is not null
             and not exists (select 1 from public.uretim u where u.id::text = h.uretim_id)) x
  union all
  select 10, 'H', 'H5', 'aynı üretim fişinde iade > çıkış (fiş · ürün)', count(*), string_agg(x.fis_id || ' · ' || x.urun_id, ' | ') filter (where x.rn <= 5)
    from (select h.fis_id, h.urun_id, row_number() over (order by h.fis_id, h.urun_id) rn
            from public.stk_hareket h join public.stk_fis f on f.id = h.fis_id
           where not coalesce(f.iptal, false) and not coalesce(h.iptal, false) and f.uretim_id is not null
           group by h.fis_id, h.urun_id
          having sum(case when h.miktar > 0 and coalesce(h.ek ->> 'uretimFisAdi', '') like '%-İade' then h.miktar else 0 end)
               > sum(case when h.miktar < 0 then -h.miktar else 0 end) + 0.000001) x
  -- E1–E4
  union all
  select 11, 'E', 'E1', '"rezerve" (defter kalanı) > fiziksel stok', count(*),
         string_agg(e2.ad || ' : defter ' || round(x.kalan, 4)::text || ' / stok ' || round(x.miktar, 4)::text, ' | ') filter (where x.rn <= 5)
    from (select v.id varyant_id, rk.kalan, st.miktar, row_number() over (order by rk.kalan - st.miktar desc) rn
            from rezkalan rk join public.stk_varyant v on v.urun_id = rk.urun_id
                 and v.renk_id is not distinct from rk.renk_id and v.olcu_id is not distinct from rk.olcu_id
                 join st on st.varyant_id = v.id
           where rk.kalan > greatest(st.miktar, 0) + 0.000001) x join etiket e2 on e2.varyant_id = x.varyant_id
  union all
  select 12, 'E', 'E2', 'eksi stok varyantı: ekranda serbest 0 görünür (= K1 + K2)', count(*), null from eksi
  union all
  select 13, 'E', 'E3', 'açık iş (verildi, teslim alınmadı): malzemesi hâlâ depo stoğunda', count(*),
         string_agg(x.id || ' · ' || coalesce(x.proses, '—'), ' | ') filter (where x.rn <= 5)
    from (select a.*, row_number() over (order by a.id) rn from acik_is a) x
  union all
  select 14, 'E', 'E4', 'açık işte elle verilen malzeme kaydı (yalnız atamada)', count(*),
         string_agg(x.id || ' · ' || coalesce(x.proses, '—'), ' | ') filter (where x.rn <= 5)
    from (select a.*, row_number() over (order by a.id) rn from acik_is a
           where jsonb_typeof(a.ek -> 'verilenHammaddeler') = 'object' and a.ek -> 'verilenHammaddeler' <> '{}'::jsonb) x
)
select sinif, kod, aciklama, sayi, ornek from satir order by s;
