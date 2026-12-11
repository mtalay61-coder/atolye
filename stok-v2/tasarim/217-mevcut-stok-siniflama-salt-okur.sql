-- 217 — MEVCUT STOK SINIFLAMASI (SALT OKUR), 2. sürüm. Fiş esaslı stok–üretim tasarımı (220) öncesi.
-- Hiçbir şey yazmaz, düzeltmez. Supabase SQL Editor kuralı: dolar işareti yok. Kişi adı seçilmez (personel / kullanıcı / cari adı yok).
--
-- ÜÇ GRUP (kullanıcı düzeltmesi 6, 11 Aralık: "bazı sınıflar kesin hata değil, inceleme adayı ... otomatik hatalı kayıt sayılmamalı"):
--   İHLAL  — mevcut modelin KENDİ kurallarına göre de olamayacak durum (bütünlük ihlali).
--   ADAY   — hata OLABİLİR, meşru açıklaması da olabilir; tek tek incelenir. Sorgu karar vermez.
--   NORMAL — mevcut modelin olağan davranışı ya da ekrandaki adın yanıltması; veri hatası değildir, yeni modelde ayrı ad / defter alır.
--
--   İ1 fişi olmayan geçerli hareket                 fiş kaydı yok ("fişsiz hareket olmaz")
--   İ2 varyantı olmayan hareket                     stok görünümüne hiç yansımaz
--   İ3 rezervasyon tüketileni miktarı aşıyor / eksi 210 üst sınırı ve 0 alt sınırı var; aşan değer kural dışı
--   İ4 sipariş kaydı hiç olmayan stok rezervasyonu  sahibi yok (iptal / silme rezervasyonu da siler)
--   A1 eksi stok, hiç giriş yok                     giriş yazılmamış olabilir; mevcut model eksiyi ENGELLEMEZ (kırpılmaz kuralı)
--   A2 eksi stok, girişten fazla çıkış              eksik alış / açılış / sayım girişi ya da fazla çıkış — sayım söyler
--   A3 geçerli fişte iptal işaretli satır            kısmi iptal; hangi yoldan geldiği incelenir
--   A4 rezervasyonun siparişi İptal ya da üretim no bulunamıyor   eski sürümlerden kalmış olabilir (hayalet rezervasyon geçmişi)
--   A5 silinmiş üretime bağlı geçerli stok hareketi  silme fiş ailesini geri alır; geçerli kalmışsa yol incelenir
--   A6a üretim fişinde iade > aynı fişin çıkışı, ama ≤ üretimin BÜTÜN çıkışı   önceki teslimden kalanı getirmiş olabilir (muhtemelen normal)
--   A6b üretim fişinde iade > üretimin BÜTÜN çıkışı (ürün bazında)               güçlü aday
--   N1 teslim alınmış alış kaleminde açık rezervasyon    malzeme hâlâ o siparişe ayrılmış olabilir (tüketim üretimde düşer)
--   N2 "rezerve" (defter kalanı) > fiziksel stok         defter TAM ihtiyacı tutar; fiziksel ayırma değildir
--   N3 eksi stok varyantında ekranda serbest 0            020 eksiyi 0'a kırpar (A1 + A2'nin ekrandaki görünüşü)
--   N4 açık iş (verildi, teslim alınmadı)                 malzemesi ustada ama depo stoğunda sayılır (çıkış teslimde yazılır)
--   N5 açık işte elle verilen malzeme kaydı               verilen miktar yalnız atamada; stokta ustada diye görünmez
--
-- SÜTUNLAR: grup · kod · aciklama · sayi · ornek (en çok 5)
with
st as (select s.varyant_id, s.urun_id, s.miktar from public.stk_stok s),
gh as (
  select h.* from public.stk_hareket h join public.stk_fis f on f.id = h.fis_id
   where not coalesce(f.iptal, false) and not coalesce(h.iptal, false)
),
hg as (
  select varyant_id, sum(case when miktar > 0 then miktar else 0 end) giris, sum(case when miktar < 0 then -miktar else 0 end) cikis
    from gh group by varyant_id
),
eksi as (
  select st.varyant_id, st.miktar, coalesce(hg.giris, 0) giris, coalesce(hg.cikis, 0) cikis
    from st left join hg on hg.varyant_id = st.varyant_id where st.miktar < 0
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
acik_is as (select a.* from public.uretim_atamalari a where coalesce(a.verildi_mi, false) and not coalesce(a.tamamlandi_mi, false)),
-- üretim fişi × ürün: bu fişin çıkışı / iadesi ve aynı üretimin bütün geçerli fişlerindeki çıkış / iade
ufis as (
  select h.fis_id, h.uretim_id, h.urun_id,
         sum(case when h.miktar < 0 then -h.miktar else 0 end) cikis,
         sum(case when h.miktar > 0 and coalesce(h.ek ->> 'uretimFisAdi', '') like '%-İade' then h.miktar else 0 end) iade
    from gh h join public.stk_fis f on f.id = h.fis_id where f.uretim_id is not null and h.uretim_id is not null
   group by 1, 2, 3
),
utop as (select uretim_id, urun_id, sum(cikis) cikis, sum(iade) iade from ufis group by 1, 2),
iadefazla as (
  select u.fis_id, u.urun_id, u.cikis, u.iade, t.cikis ut_cikis, t.iade ut_iade
    from ufis u join utop t on t.uretim_id = u.uretim_id and t.urun_id = u.urun_id
   where u.iade > u.cikis + 0.000001
),
satir as (
  -- İHLAL
  select 1 s, 'İHLAL' grup, 'İ1' kod, 'fişi olmayan geçerli hareket' aciklama, count(*) sayi, string_agg(x.id, ' | ') filter (where x.rn <= 5) ornek
    from (select h.id, row_number() over (order by h.id) rn from public.stk_hareket h
           where not coalesce(h.iptal, false) and (h.fis_id is null or not exists (select 1 from public.stk_fis f where f.id = h.fis_id))) x
  union all
  select 2, 'İHLAL', 'İ2', 'varyantı olmayan hareket', count(*), string_agg(x.id, ' | ') filter (where x.rn <= 5)
    from (select h.id, row_number() over (order by h.id) rn from public.stk_hareket h
           where h.varyant_id is null or not exists (select 1 from public.stk_varyant v where v.id = h.varyant_id)) x
  union all
  select 3, 'İHLAL', 'İ3', 'rezervasyon tüketileni miktarı aşıyor ya da eksi', count(*), string_agg(x.id, ' | ') filter (where x.rn <= 5)
    from (select s.id, row_number() over (order by s.id) rn from public.stok_rezervasyonlari s
           where coalesce(s.tuketilen, 0) < 0 or coalesce(s.tuketilen, 0) > coalesce(s.miktar, 0) + 0.000001) x
  union all
  select 4, 'İHLAL', 'İ4', 'sipariş kaydı hiç olmayan stok rezervasyonu', count(*), string_agg(x.id, ' | ') filter (where x.rn <= 5)
    from (select s.id, row_number() over (order by s.id) rn from public.stok_rezervasyonlari s
           where not exists (select 1 from public.siparisler p where p.id = s.siparis_id)) x
  -- ADAY
  union all
  select 5, 'ADAY', 'A1', 'eksi stok, hiç giriş yok', count(*),
         string_agg(e2.ad || ' = ' || round(e.miktar, 4)::text, ' | ' order by e.miktar) filter (where e.rn <= 5)
    from (select eksi.*, row_number() over (order by miktar) rn from eksi where giris = 0) e join etiket e2 on e2.varyant_id = e.varyant_id
  union all
  select 6, 'ADAY', 'A2', 'eksi stok, girişten fazla çıkış', count(*),
         string_agg(e2.ad || ' = ' || round(e.miktar, 4)::text || ' (giriş ' || round(e.giris, 4)::text || ', çıkış ' || round(e.cikis, 4)::text || ')', ' | ' order by e.miktar) filter (where e.rn <= 5)
    from (select eksi.*, row_number() over (order by miktar) rn from eksi where giris > 0) e join etiket e2 on e2.varyant_id = e.varyant_id
  union all
  select 7, 'ADAY', 'A3', 'geçerli fişte iptal işaretli satır (fiş sayısı)', count(distinct x.fis_id), string_agg(distinct x.fis_id, ' | ')
    from (select h.fis_id from public.stk_hareket h join public.stk_fis f on f.id = h.fis_id
           where not coalesce(f.iptal, false) and coalesce(h.iptal, false)) x
  union all
  select 8, 'ADAY', 'A4', 'rezervasyonun siparişi İptal ya da üretim no bulunamıyor', count(*),
         string_agg(x.id || ' (' || x.neden || ')', ' | ') filter (where x.rn <= 5)
    from (select s.id, case when p.durum = 'İptal' then 'sipariş İptal' else 'üretim no ' || coalesce(s.uretim_no, '?') || ' yok' end neden,
                 row_number() over (order by s.id) rn
            from public.stok_rezervasyonlari s join public.siparisler p on p.id = s.siparis_id
           where coalesce(p.durum, '') = 'İptal'
              or (nullif(btrim(coalesce(s.uretim_no, '')), '') is not null
                  and not exists (select 1 from public.uretim u where u.siparis_no::text = s.uretim_no::text))) x
  union all
  select 9, 'ADAY', 'A5', 'silinmiş üretime bağlı geçerli stok hareketi (fiş sayısı)', count(distinct x.fis_id), string_agg(distinct x.fis_id, ' | ')
    from (select h.fis_id from gh h where h.uretim_id is not null
             and not exists (select 1 from public.uretim u where u.id::text = h.uretim_id)) x
  union all
  select 10, 'ADAY', 'A6a', 'üretim fişinde iade > fişin çıkışı, ≤ üretimin bütün çıkışı (önceki teslimden kalan olabilir)', count(*),
         string_agg(x.fis_id || ' · ' || x.urun_id || ' (fiş ' || round(x.cikis, 4)::text || ' / ' || round(x.iade, 4)::text
                    || ', üretim ' || round(x.ut_cikis, 4)::text || ' / ' || round(x.ut_iade, 4)::text || ')', ' | ') filter (where x.rn <= 5)
    from (select i.*, row_number() over (order by i.fis_id, i.urun_id) rn from iadefazla i where i.ut_iade <= i.ut_cikis + 0.000001) x
  union all
  select 11, 'ADAY', 'A6b', 'üretimin bütün iadesi bütün çıkışını aşıyor (ürün bazında)', count(*),
         string_agg(x.fis_id || ' · ' || x.urun_id || ' (üretim çıkış ' || round(x.ut_cikis, 4)::text || ' / iade ' || round(x.ut_iade, 4)::text || ')', ' | ') filter (where x.rn <= 5)
    from (select i.*, row_number() over (order by i.fis_id, i.urun_id) rn from iadefazla i where i.ut_iade > i.ut_cikis + 0.000001) x
  -- NORMAL
  union all
  select 12, 'NORMAL', 'N1', 'teslim alınmış alış kaleminde açık rezervasyon (kalem sayısı)', count(*), string_agg(x.no, ' | ') filter (where x.rn <= 5)
    from (select p.siparis_no || ' / ' || k.id no, row_number() over (order by p.siparis_no, k.id) rn
            from public.siparis_kalemleri k join public.siparisler p on p.id = k.siparis_id
           where p.tip = 'Alış' and coalesce(p.durum, '') <> 'İptal'
             and coalesce(k.karsilanan, 0) >= coalesce(k.miktar, 0) and jsonb_typeof(k.rezervasyonlar) = 'array'
             and exists (select 1 from jsonb_array_elements(k.rezervasyonlar) r
                          where coalesce((r ->> 'miktar')::numeric, 0) - coalesce((r ->> 'tuketilen')::numeric, 0) > 0.000001)) x
  union all
  select 13, 'NORMAL', 'N2', '"rezerve" (defter kalanı) > fiziksel stok', count(*),
         string_agg(e2.ad || ' : defter ' || round(x.kalan, 4)::text || ' / stok ' || round(x.miktar, 4)::text, ' | ') filter (where x.rn <= 5)
    from (select v.id varyant_id, rk.kalan, st.miktar, row_number() over (order by rk.kalan - st.miktar desc) rn
            from rezkalan rk join public.stk_varyant v on v.urun_id = rk.urun_id
                 and v.renk_id is not distinct from rk.renk_id and v.olcu_id is not distinct from rk.olcu_id
                 join st on st.varyant_id = v.id
           where rk.kalan > greatest(st.miktar, 0) + 0.000001) x join etiket e2 on e2.varyant_id = x.varyant_id
  union all
  select 14, 'NORMAL', 'N3', 'eksi stok varyantı: ekranda serbest 0 görünür (= A1 + A2)', count(*), null from eksi
  union all
  select 15, 'NORMAL', 'N4', 'açık iş (verildi, teslim alınmadı): malzemesi hâlâ depo stoğunda', count(*),
         string_agg(x.id || ' · ' || coalesce(x.proses, '—'), ' | ') filter (where x.rn <= 5)
    from (select a.*, row_number() over (order by a.id) rn from acik_is a) x
  union all
  select 16, 'NORMAL', 'N5', 'açık işte elle verilen malzeme kaydı (yalnız atamada)', count(*),
         string_agg(x.id || ' · ' || coalesce(x.proses, '—'), ' | ') filter (where x.rn <= 5)
    from (select a.*, row_number() over (order by a.id) rn from acik_is a
           where jsonb_typeof(a.ek -> 'verilenHammaddeler') = 'object' and a.ek -> 'verilenHammaddeler' <> '{}'::jsonb) x
)
select grup, kod, aciklama, sayi, ornek from satir order by s;
