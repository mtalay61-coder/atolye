-- 189 — CANLI MUTABAKAT (geçiş adımı F, `185` §7.3, `188` §6 / Ö7) — SALT OKUR
--
-- NE YAPAR: TEK bir test siparişinin kimliğinden yola çıkarak o siparişe ait bütün kayıtları (kalemler, üretim emri ve atamaları,
-- rezervasyon ve tüketim izi, stok / cari / kasa fişleri ve satırları) bulur ve her denetim için bir satır döker:
--   bölüm · denetim · beklenen · görülen · DURUM (TAMAM / FARK / ÖLÇÜLEMEDİ / BİLGİ) · açıklama.
-- Tek SELECT; hiçbir tabloya yazmaz, işlev çağırmaz, kilit almaz. SQL Editor'de olduğu gibi çalıştırılır.
--
-- NEDEN BEKLENENLER ELLE: beklenen değerler uygulamanın hesabından KOPYALANMAZ. Aşağıdaki `girdi` bölümüne test sırasında ekranda
-- girilen ham sayılar yazılır (kaç çift planlandı, kaç teslim edildi, kaç sevk edildi, ne kadar tahsil edildi, hangi iptaller yapıldı);
-- beklenenler bu girdilerden ve ürün kartındaki sabitlerden (fiyat, reçete, işçilik) dört işlemle türetilir (`bek` bölümü, her
-- formülün yanında kuralı). Uygulama yanlış hesaplarsa beklenen de onunla birlikte yanlışlanmaz.
--
-- KAPSAM — yalnız test siparişi: canlıda başka veri vardır; sorgu hiçbir toplamı tüm tablodan almaz (aşağıdaki "BİLGİ" satırları hariç).
-- Test siparişine ait kayıtlar şu bağlarla bulunur (yerel zincirde ölçüldü, 7 Aralık):
--   kalemler      siparis_kalemleri.siparis_id
--   emirler       uretim.rezervasyon_siparis_id = sipariş, ya da kalemin planlama.referansNo = uretim.siparis_no; emir SİLİNSE de
--                 mamul giriş hareketi rezervasyon_siparis_id'yi taşıdığı için kimliği hareketten de toplanır
--   fişler        stk_fis.siparis_id (tahsilat) · stk_fis.uretim_id (üretim fişi; emir silinse de kalır) · fişin bir hareketi siparişe /
--                 kaleme / emre bağlı (satış fişinde siparis_id YOK, bağ harekette; iptalde gecmis_siparis_id / gecmis_kalem_id) ·
--                 stk_fis.cari_id = test müşterisi (müşteri yalnız test için açıldığından onun bütün fişleri kapsamdadır)
--   cari / kasa   car_hareket.fis_id / kas_hareket.fis_id kapsamdaki fişler; fişsiz satır için test müşterisi (car_hareket.cari_id,
--                 kas_hareket.veri->>'cariId')
-- Hammaddenin TOPLAM stoğu karşılaştırılmaz (canlıda başka işler de kullanır); yalnız test fişlerindeki tüketim satırları.
-- Mamul (test ürünü) yalnız test için açıldığından toplam stoğu karşılaştırılır (açılış `mamul_acilis`).
--
-- NASIL KULLANILIR (`188` §6): her adımdan sonra `girdi`yi O ANA KADAR YAPILANLARLA güncelle, çalıştır, FARK ve ÖLÇÜLEMEDİ satırı
-- kalmamalı. FARK = beklenenle görülen ayrı (sonraki adıma geçilmez, geri dönüş kararı kullanıcının). ÖLÇÜLEMEDİ = sipariş bulunamadı /
-- birden çok eşleşti ya da değer okunamadı — "geçti" sayılmaz. BİLGİ = beklenen yok (tüm tabloya bakan sayılar; tabanı `girdi`ye
-- yazılırsa karşılaştırılır).
--
-- YEREL SINAMA (7 Aralık): `test/inceleme/claude-mutabakat-189.js` — yerel zincir ekranla kuruldu (pk247c180 = 283 sunucusu + 178 + 180,
-- istemci 1.744.283): 11 aşamanın (S1–S6 sipariş → tahsilat, I1–I5 iptal zinciri) hepsinde 0 FARK / 0 ÖLÇÜLEMEDİ; bilerek bozulmuş 16
-- kopyanın HER BİRİNDE beklenen denetim FARK; girdisiz dosya / olmayan / iki kayıtlı sipariş hiçbir satırda TAMAM demez; sorgu
-- `begin transaction read only` içinde koşar. Sonuç: `test/inceleme/claude-mutabakat-189-sonuc.txt`.
-- Yerelde YAPISAL OLARAK yazılamayan bozulmalar (canlı şema aynıysa canlıda da olamaz; satırlar yine de koruma olarak durur):
-- fişsiz stok hareketi (stk_hareket.fis_id NOT NULL + yabancı anahtar), aynı istekle iki fiş (stk_fis_istek tekil), stok kırpma
-- (stk_stok bir görünüm: geçerli hareketlerin toplamı).
--
-- SINIRLAR: sorgu SATIRLARI karşılaştırır; ekranın ne gösterdiğini değil (ekran ayrıca gözle karşılaştırılır). Sipariş durumu metni
-- yalnız iptalde beklenir (diğer durum adları uygulamanın kuralıdır, elle türetilmedi → BİLGİ). KDV'li test önerilmez (kdv 0 seç):
-- satış fişi tutarının KDV'yi nasıl taşıdığı bu sorguda formüle edilmedi; kdv_orani > 0 girilirse beklenen tutar fiyat × (1 + kdv/100).

with girdi as (   -- >>> GİRDİ (yalnız bu bölüm düzenlenir)
  select
    -- ── Test siparişi ── siparisler.id ya da ekrandaki sipariş no (SAT-…). TAM BİR kayıt eşleşmezse her satır ÖLÇÜLEMEDİ.
    'BURAYA-TEST-SIPARIS-NO'::text as siparis,
    -- ── Ürün kartı / sipariş sabitleri (test hazırlanırken elle yazılır) ──
    null::numeric           as siparis_adet,        -- siparişin tüm kalemlerinin toplam miktarı (çift)
    null::numeric           as birim_fiyat,         -- kalem satış fiyatı (TRY, KDV'siz)
    0::numeric              as kdv_orani,           -- % (test için 0 önerilir)
    null::numeric           as recete_m_cift,       -- reçete: bir çift için hammadde (m)
    null::numeric           as iscilik_cift,        -- üretim proses ücreti (TRY / çift)
    0::numeric              as mamul_acilis,        -- test ürününün test öncesi stoğu (yeni ürün: 0)
    -- ── O ANA KADAR YAPILANLAR (iptaller ayrıca işaretlenir; burada iptal edilen işlem de yazılır) ──
    0::numeric              as planlanan,           -- üretime planlanan çift
    false                   as is_verildi,          -- İşi Ver yapıldı mı
    null::numeric           as verilen_malzeme_m,   -- İşi Ver'de malzeme ELLE yazıldıysa toplam m; reçeteden bırakıldıysa null
    0::numeric              as teslim_edilen,       -- teslim alınan toplam çift
    0::int                  as teslim_islem,        -- kaç ayrı teslim (her biri bir üretim fişi)
    0::numeric              as sevk_edilen,         -- sevk edilen toplam çift
    0::int                  as sevk_islem,          -- kaç ayrı sevk fişi
    0::numeric              as tahsil_edilen,       -- tahsil edilen toplam (TRY, nakit)
    0::int                  as tahsilat_islem,      -- kaç ayrı tahsilat
    -- ── İptal zinciri (`188` §6 madde 5, sırasıyla) ──
    false                   as tahsilat_iptal,
    false                   as sevk_iptal,
    false                   as teslim_geri,         -- teslimlerin HEPSİ geri alındı
    false                   as plan_geri,           -- emir silindi (planlama geri alındı)
    false                   as siparis_iptal,
    -- ── Tüm tabloya bakan BİLGİ satırlarının tabanı (adım F'den önce bir kez çalıştırılıp yazılır; null = yalnız göster) ──
    null::bigint            as taban_fissiz_stok,
    null::bigint            as taban_fissiz_cari,
    null::bigint            as taban_fissiz_kasa
),                 -- <<< GİRDİ
-- ── BEKLENEN — yalnız girdilerden (uygulama hesabı kullanılmaz) ──
bek as (
  select g.*,
    (g.siparis is not null and g.siparis <> 'BURAYA-TEST-SIPARIS-NO' and g.siparis_adet is not null and g.birim_fiyat is not null
     and g.kdv_orani is not null and g.recete_m_cift is not null and g.iscilik_cift is not null and g.mamul_acilis is not null
     and g.planlanan is not null and g.teslim_edilen is not null and g.sevk_edilen is not null and g.tahsil_edilen is not null) as girdi_tam,
    case when plan_geri then 0 else planlanan end                                   as b_plan,      -- plan geri alınınca planlanan 0
    case when plan_geri then 0 else 1 end                                           as b_emir_say,  -- test tek emirle yapılır
    case when teslim_geri or plan_geri then 0 else teslim_edilen end                as b_teslim,
    case when teslim_geri or plan_geri then 0 else teslim_islem end                 as b_urt_fis,   -- geçerli üretim fişi
    case when teslim_geri or plan_geri then teslim_islem else 0 end                 as b_urt_iptal, -- teslim geri alma fişi iptal eder
    case when sevk_iptal then 0 else sevk_edilen end                                as b_sevk,
    case when sevk_iptal then 0 else sevk_islem end                                 as b_sf_fis,
    case when sevk_iptal then sevk_islem else 0 end                                 as b_sf_iptal,
    case when tahsilat_iptal then 0 else tahsil_edilen end                          as b_tahsil,
    case when tahsilat_iptal then 0 else tahsilat_islem end                         as b_th_fis,
    case when tahsilat_iptal then tahsilat_islem else 0 end                         as b_th_iptal
  from girdi g
),
bek2 as (
  select b.*,
    -- Hammadde tüketimi (kullanıcı kuralı, DEVAM-NOTU "Elle verilen anahtar"): malzeme İşi Ver'de ELLE verildiyse toplamın TAMAMI ilk
    -- teslimde düşer; reçeteden bırakıldıysa teslim edilen × reçete. Teslim yoksa 0.
    case when b_teslim = 0 then 0
         when verilen_malzeme_m is not null then verilen_malzeme_m
         else b_teslim * recete_m_cift end                                          as b_tuketim,
    -- Rezervasyon: planlamada planlanan × reçete ayrılır; plan geri alınınca ya da sipariş iptal edilince kalkar.
    case when plan_geri or siparis_iptal then 0 else b_plan * recete_m_cift end     as b_rez,
    b_teslim - b_sevk + mamul_acilis                                                as b_mamul,
    b_teslim * iscilik_cift                                                         as b_iscilik,
    round(b_sevk * birim_fiyat * (1 + kdv_orani / 100), 2)                          as b_satis,
    case when is_verildi and not plan_geri then b_plan - b_teslim else 0 end        as b_ustada
  from bek b
),
-- ── KAPSAM ──
-- Sipariş tabloda yoksa Çöp Kutusu'nda aranır: bütün fişleri iptal edilmiş sipariş "iptal" edilmez, uygulama onu SİLER (çöpe atar;
-- siparisler + siparis_kalemleri satırları gider, kayıt cop.veri.veri'de kalır) — yerel zincirde I5'te ölçüldü, 7 Aralık.
sip_t as (select s.id, s.siparis_no, s.cari_id, s.durum, 'tablo'::text yer from public.siparisler s, girdi g where s.id = g.siparis or s.siparis_no = g.siparis),
sip_c as (select distinct x.veri -> 'veri' ->> 'id' id, x.veri -> 'veri' ->> 'siparisNo' siparis_no, x.veri -> 'veri' ->> 'cariId' cari_id,
            x.veri -> 'veri' ->> 'durum' durum, 'çöp'::text yer
          from public.cop x, girdi g where x.tur = 'siparis' and (x.veri -> 'veri' ->> 'id' = g.siparis or x.veri -> 'veri' ->> 'siparisNo' = g.siparis)
            and not exists (select 1 from sip_t)),
sip as (select * from sip_t union all select * from sip_c),
sip_say as (select count(distinct id)::int n, count(*)::int satir from sip),
s1 as (select * from sip where (select n from sip_say) = 1 and (select satir from sip_say) = 1),
k as (select kl.id, kl.urun_id, kl.miktar, kl.karsilanan, kl.planlama from public.siparis_kalemleri kl join s1 on kl.siparis_id = s1.id and s1.yer = 'tablo'
      union all
      select x ->> 'id', x ->> 'urunId', (x ->> 'miktar')::numeric, coalesce((x ->> 'karsilanan')::numeric, 0), x -> 'planlama'
      from public.cop y, s1, jsonb_array_elements(y.veri -> 'veri' -> 'kalemler') x
      where s1.yer = 'çöp' and y.tur = 'siparis' and y.veri -> 'veri' ->> 'id' = s1.id),
mamul as (select distinct urun_id from k where urun_id is not null),
emir_no as (select distinct planlama ->> 'referansNo' no from k where coalesce(planlama ->> 'referansNo', '') <> ''),
u as (select x.* from public.uretim x, s1 where x.rezervasyon_siparis_id = s1.id or x.siparis_no in (select no from emir_no)),
u_id as (   -- silinmiş emir dahil: emrin kimliği mamul giriş hareketinde ve üretim fişinde kalır
  select id from u
  union select h.uretim_id from public.stk_hareket h, s1 where h.uretim_id is not null and h.rezervasyon_siparis_id = s1.id),
f as (
  select x.* from public.stk_fis x, s1
  where x.siparis_id = s1.id or x.cari_id = s1.cari_id or x.uretim_id in (select id from u_id)
     or x.id in (select h.fis_id from public.stk_hareket h where h.siparis_id = s1.id or h.gecmis_siparis_id = s1.id
                   or h.rezervasyon_siparis_id = s1.id or h.uretim_id in (select id from u_id)
                   or h.kalem_id in (select id from k) or h.gecmis_kalem_id in (select id from k))),
-- Satırlar: kapsamdaki fişlerin hareketleri (iptal edilenler dahil; ayrım aşağıda)
h as (select x.*, f.tur ftur, coalesce(f.iptal, false) fiptal from public.stk_hareket x join f on f.id = x.fis_id),
c as (select x.*, f.tur ftur, coalesce(f.iptal, false) fiptal from public.car_hareket x join f on f.id = x.fis_id),
ks as (select x.*, f.tur ftur, coalesce(f.iptal, false) fiptal from public.kas_hareket x join f on f.id = x.fis_id),
hg as (select * from h where not coalesce(iptal, false) and not fiptal),     -- geçerli
cg as (select * from c where not coalesce(iptal, false) and not fiptal),
kg as (select * from ks where not coalesce(iptal, false) and not fiptal),
rz as (select r.* from public.stok_rezervasyonlari r join s1 on r.siparis_id = s1.id),
iz as (select i.* from public.rez_tuketim_iz i where i.fis_id in (select id from f)),
-- ── GÖRÜLEN ──
o as (
  select
    (select n from sip_say)                                                                                       as sip_say,
    (select durum from s1)                                                                                        as sip_durum,
    (select yer from s1)                                                                                          as sip_yer,
    (select coalesce(sum(miktar), 0) from k)                                                                      as sip_adet,
    (select coalesce(sum(miktar) filter (where planlama ->> 'tip' = 'Üretim' and coalesce(planlama ->> 'referansNo', '') <> ''), 0) from k) as plan,
    (select coalesce(sum(karsilanan), 0) from k)                                                                  as kars,
    (select count(*) from u)                                                                                      as emir_say,
    (select coalesce(sum(adet), 0) from u)                                                                        as emir_adet,
    (select coalesce(sum(a.miktar) filter (where a.tamamlandi_mi), 0) from public.uretim_atamalari a where a.uretim_id in (select id from u)) as tamam,
    (select coalesce(sum(a.miktar) filter (where a.verildi_mi and not coalesce(a.tamamlandi_mi, false)), 0)
       from public.uretim_atamalari a where a.uretim_id in (select id from u))                                    as ustada,
    (select coalesce(sum(miktar), 0) from hg where ftur = 'Üretim' and urun_id in (select urun_id from mamul))   as giris,
    (select coalesce(-sum(miktar), 0) from hg where ftur = 'Üretim' and urun_id not in (select urun_id from mamul)) as tuketim,
    (select coalesce(-sum(miktar), 0) from hg where ftur = 'Satış' and urun_id in (select urun_id from mamul))    as sevk,
    (select coalesce(-sum(miktar), 0) from hg where ftur = 'Satış' and (siparis_id = (select id from s1) or kalem_id in (select id from k))) as sevk_bagli,
    (select coalesce(sum(miktar), 0) from public.stk_stok where urun_id in (select urun_id from mamul))           as mamul_stok,
    (select count(*) from public.stk_stok where urun_id in (select urun_id from mamul) and miktar < 0)           as mamul_eksi,
    -- Kırpma: test mamulünün ve test fişlerinin dokunduğu hammadde varyantlarının stoğu = geçerli hareketlerinin toplamı
    (select count(*) from public.stk_stok s
      where (s.urun_id in (select urun_id from mamul) or s.varyant_id in (select varyant_id from h))
        and s.miktar <> (select coalesce(sum(x.miktar), 0) from public.stk_hareket x join public.stk_fis y on y.id = x.fis_id
                         where x.varyant_id = s.varyant_id and not coalesce(x.iptal, false) and not coalesce(y.iptal, false))) as kirpma,
    (select coalesce(sum(miktar), 0) from rz)                                                                     as rez,
    (select coalesce(sum(tuketilen), 0) from rz)                                                                  as rez_tuk,
    -- İz (178): fiş başına kesim (+) ve iptal (−) satırları; geçerli fişlerin net toplamı = rezervasyonun tüketileni,
    -- iptal fişinin net toplamı 0 olmalı (yerel ölçüm: iptal "kes" satırını geri_alindi yapar ve −artis'li "iptal" satırı ekler).
    (select coalesce(sum(artis), 0) from iz where fis_id in (select id from f where not coalesce(iptal, false)))  as iz_tuk,
    (select count(*) from (select fis_id from iz where fis_id in (select id from f where coalesce(iptal, false))
       group by fis_id having sum(artis) <> 0) z)                                                                 as iz_iptal_acik,
    (select coalesce(sum(case when yon = 'Alacak' then tutar else -tutar end), 0) from cg where ftur = 'Üretim')   as iscilik,
    (select coalesce(sum(tutar) filter (where yon = 'Borç'), 0) from cg where cari_id = (select cari_id from s1)) as borc,
    (select coalesce(sum(tutar) filter (where yon = 'Alacak'), 0) from cg where cari_id = (select cari_id from s1)) as alacak,
    (select coalesce(sum(tutar), 0) from f where tur = 'Satış' and not coalesce(iptal, false))                   as sf_tutar,
    (select coalesce(sum(case when yon = 'Borç' then tutar else -tutar end), 0) from cg where ftur = 'Satış')     as sf_cari,
    (select coalesce(sum(tutar), 0) from f where tur = 'Tahsilat' and not coalesce(iptal, false))                as th_tutar,
    (select coalesce(sum(tutar) filter (where yon = 'Alacak'), 0) from cg where ftur = 'Tahsilat')               as th_cari,
    (select coalesce(sum(case when veri ->> 'yon' in ('Giriş', 'Gelir', 'Tahsilat') then (veri ->> 'tutar')::numeric
                              else -(veri ->> 'tutar')::numeric end), 0) from kg)                                as kasa,
    (select count(*) from f where tur = 'Üretim' and not coalesce(iptal, false))                                 as urt_fis,
    (select count(*) from f where tur = 'Üretim' and coalesce(iptal, false))                                     as urt_iptal,
    (select count(*) from f where tur = 'Satış' and not coalesce(iptal, false))                                  as sf_fis,
    (select count(*) from f where tur = 'Satış' and coalesce(iptal, false))                                      as sf_iptal,
    (select count(*) from f where tur = 'Tahsilat' and not coalesce(iptal, false))                               as th_fis,
    (select count(*) from f where tur = 'Tahsilat' and coalesce(iptal, false))                                   as th_iptal,
    (select count(*) from f where tur not in ('Üretim', 'Satış', 'Tahsilat'))                                    as diger_fis,
    -- FİŞSİZ (test siparişine / müşterisine / emrine bağlı ama fişi olmayan ya da fişi bulunmayan satır)
    (select count(*) from public.stk_hareket x, s1
      where (x.siparis_id = s1.id or x.gecmis_siparis_id = s1.id or x.rezervasyon_siparis_id = s1.id
             or x.uretim_id in (select id from u_id) or x.urun_id in (select urun_id from mamul))
        and (x.fis_id is null or not exists (select 1 from public.stk_fis y where y.id = x.fis_id)))          as fissiz_stok,
    (select count(*) from public.car_hareket x, s1
      where not coalesce(x.iptal, false) and (x.cari_id = s1.cari_id or x.uretim_id in (select id from u_id))
        and (x.fis_id is null or not exists (select 1 from public.stk_fis y where y.id = x.fis_id)))          as fissiz_cari,
    (select count(*) from public.kas_hareket x, s1
      where not coalesce(x.iptal, false) and x.veri ->> 'cariId' = s1.cari_id
        and (x.fis_id is null or not exists (select 1 from public.stk_fis y where y.id = x.fis_id)))          as fissiz_kasa,
    -- ÇİFT
    (select coalesce(sum(n - 1), 0) from (select count(*) n from f where istek is not null and not coalesce(iptal, false)
       group by istek having count(*) > 1) z)                                                                   as cift_istek,
    (select coalesce(sum(n - 1), 0) from (select count(*) n from hg group by fis_id, varyant_id,
       coalesce(kalem_id, gecmis_kalem_id, ''), coalesce(uretim_id, ''), coalesce(ek ->> 'uretimFisAdi', '') having count(*) > 1) z)
     + (select coalesce(sum(greatest(0, (select count(*) from hg where hg.fis_id = y.id) - jsonb_array_length(y.kalemler))), 0)
          from f y where not coalesce(y.iptal, false) and jsonb_typeof(y.kalemler) = 'array' and jsonb_array_length(y.kalemler) > 0) as cift_stok,
    (select coalesce(sum(greatest(0, (select count(*) from cg where cg.fis_id = y.id)
       - case when y.tur in ('Satış', 'Alış') then jsonb_array_length(coalesce(y.kalemler, '[]'::jsonb)) else 1 end)), 0)
       from f y where not coalesce(y.iptal, false))                                                             as cift_cari,
    (select coalesce(sum(greatest(0, n - 1)), 0) from (select count(*) n from kg group by fis_id) z)           as cift_kasa,
    -- İPTAL SONUCU: iptal fişinde geçerli satır kalmaz; geçerli fişte iptal satırı olmaz; iptal fişi satırsız (silinmiş) olmaz
    (select count(*) from h where fiptal and not coalesce(iptal, false))
     + (select count(*) from c where fiptal and not coalesce(iptal, false))
     + (select count(*) from ks where fiptal and not coalesce(iptal, false))                                    as iptal_acik,
    (select count(*) from h where not fiptal and coalesce(iptal, false))
     + (select count(*) from c where not fiptal and coalesce(iptal, false))
     + (select count(*) from ks where not fiptal and coalesce(iptal, false))                                    as yarim_iptal,
    (select count(*) from f y where coalesce(y.iptal, false)
       and not exists (select 1 from h where h.fis_id = y.id) and not exists (select 1 from c where c.fis_id = y.id)
       and not exists (select 1 from ks where ks.fis_id = y.id))                                                as iptal_satirsiz,
    (select string_agg(y.id || '(' || y.tur || coalesce(',' || trim_scale(y.tutar), '') || case when coalesce(y.iptal, false) then ',iptal' else '' end || ')', ' ' order by y.id) from f y) as fis_listesi,
    -- TÜM TABLO (BİLGİ): geçişten önce tabanı alınır, test sonunda artmamış olmalı
    (select count(*) from public.stk_hareket x where x.fis_id is null or not exists (select 1 from public.stk_fis y where y.id = x.fis_id)) as tum_fissiz_stok,
    (select count(*) from public.car_hareket where fis_id is null and not coalesce(iptal, false))               as tum_fissiz_cari,
    (select count(*) from public.kas_hareket where fis_id is null and not coalesce(iptal, false))               as tum_fissiz_kasa
),
d(sira, bolum, denetim, bn, gn, bm, gm, aciklama) as (
  select v.* from bek2 b, o cross join lateral (values
    (0,  'Girdi',       'girdi eksiksiz',                                 null,                  null,                'evet', case when b.girdi_tam then 'evet' else 'hayır' end, 'eksikse bütün satırlar ÖLÇÜLEMEDİ'),
    (1,  'Sipariş',     'test siparişi tek kayıtla bulundu',              1::numeric,            o.sip_say::numeric,  null::text, null::text, 'girdi.siparis = siparisler.id ya da siparis_no (tabloda yoksa Çöp Kutusu)'),
    (2,  'Sipariş',     'kalemlerin toplam miktarı',                      b.siparis_adet,        o.sip_adet,          null, null, 'kalem bölünse de toplam değişmez'),
    (3,  'Sipariş',     'sipariş durumu',                                 null,                  null,                case when b.siparis_iptal and b.b_urt_fis + b.b_sf_fis + b.b_th_fis > 0 then 'İptal' end, o.sip_durum,
         'geçerli fişi olan sipariş iptalde "İptal" olur; diğer durum adları BİLGİ'),
    (4,  'Sipariş',     'siparişin yeri (tablo / Çöp Kutusu)',            null,                  null,                case when b.siparis_iptal and b.b_urt_fis + b.b_sf_fis + b.b_th_fis = 0 then 'çöp' else 'tablo' end, o.sip_yer,
         'bütün fişleri iptal edilmiş sipariş iptalde silinir (Çöp Kutusu); kalemler çöpteki kayıttan okunur'),
    (10, 'Üretim',      'planlanan (kalem planlama bağı)',                b.b_plan,              o.plan,              null, null, 'planlanan; plan geri alınınca 0'),
    (11, 'Üretim',      'emir sayısı',                                    b.b_emir_say,          o.emir_say,          null, null, 'test tek emirle'),
    (12, 'Üretim',      'emir adedi',                                     b.b_plan,              o.emir_adet,         null, null, 'emir adedi = planlanan'),
    (13, 'Üretim',      'tamamlanan (atamalar)',                          b.b_teslim,            o.tamam,             null, null, 'teslim edilen; geri alınınca 0'),
    (14, 'Üretim',      'ustada bekleyen (atamalar)',                     b.b_ustada,            o.ustada,            null, null, 'İşi Ver yapıldıysa planlanan − teslim'),
    (15, 'Üretim',      'mamul girişi (üretim fişi hareketi)',            b.b_teslim,            o.giris,             null, null, 'teslim edilen çift'),
    (20, 'Hammadde',    'tüketim (üretim fişindeki hammadde satırları)',  b.b_tuketim,           o.tuketim,           null, null, 'elle verildiyse tamamı ilk teslimde; değilse teslim × reçete'),
    (21, 'Hammadde',    'rezervasyon miktarı',                            b.b_rez,               o.rez,               null, null, 'planlanan × reçete; plan geri / sipariş iptalinde 0'),
    (22, 'Hammadde',    'rezervasyonun tüketileni',                       case when b.b_rez = 0 then 0 else b.b_tuketim end, o.rez_tuk, null, null, 'rezervasyon varken = tüketim'),
    (23, 'Hammadde',    'tüketim izi (geçerli fişlerde, geri alınmamış)', case when b.b_rez = 0 then null else b.b_tuketim end, o.iz_tuk, null, null, 'rez_tuketim_iz (178); rezervasyon kalkınca BİLGİ'),
    (24, 'Hammadde',    'net izi sıfır olmayan iptal fişi',               0,                     o.iz_iptal_acik,     null, null, 'iptal edilen fişin izi geri_alindi olmalı'),
    (30, 'Sevk',        'sevk (satış fişi mamul çıkışı)',                 b.b_sevk,              o.sevk,              null, null, 'sevk edilen; sevk iptalinde 0'),
    (31, 'Sevk',        'siparişe bağlı sevk',                            b.b_sevk,              o.sevk_bagli,        null, null, 'satış hareketinin sipariş / kalem bağı'),
    (32, 'Sevk',        'karşılanan (kalemler)',                          case when b.siparis_iptal then null else b.b_sevk end, o.kars, null, null, 'karşılanan = sevk; sipariş iptalinden sonra BİLGİ'),
    (33, 'Stok',        'test mamulü stoğu',                              b.b_mamul,             o.mamul_stok,        null, null, 'açılış + teslim − sevk'),
    (34, 'Stok',        'test mamulünde eksi varyant',                    0,                     o.mamul_eksi,        null, null, 'eksi stok kırpılmaz; olmamalı'),
    (35, 'Stok',        'stok ≠ geçerli hareket toplamı (kırpma)',        0,                     o.kirpma,            null, null, 'test mamulü + test fişlerinin hammadde varyantları'),
    (40, 'Cari',        'işçilik (üretim fişi cari satırları)',           b.b_iscilik,           o.iscilik,           null, null, 'teslim × işçilik ücreti'),
    (41, 'Cari',        'müşteri borcu',                                  b.b_satis,             o.borc,              null, null, 'sevk × fiyat (× KDV)'),
    (42, 'Cari',        'müşteri alacağı (tahsilat)',                     b.b_tahsil,            o.alacak,            null, null, 'tahsil edilen'),
    (43, 'Cari',        'satış fişi tutarı',                              b.b_satis,             o.sf_tutar,          null, null, 'geçerli satış fişleri'),
    (44, 'Cari',        'satış fişinin cari satırları = fiş tutarı',      o.sf_tutar,            o.sf_cari,           null, null, '180 kuralı: borç = fiş tutarı'),
    (45, 'Cari',        'tahsilat fişinin cari satırı = fiş tutarı',      o.th_tutar,            o.th_cari,           null, null, 'tahsilat fişi ↔ cari'),
    (50, 'Kasa',        'kasa (tahsilat fişlerinin kasa satırları)',      b.b_tahsil,            o.kasa,              null, null, 'tahsil edilen; iptalde 0'),
    (51, 'Kasa',        'kasa = tahsilat cari satırı',                    o.th_cari,             o.kasa,              null, null, 'kasa ↔ cari'),
    (60, 'Fiş',         'geçerli üretim fişi',                            b.b_urt_fis,           o.urt_fis,           null, null, 'teslim başına bir; fazlası çift'),
    (61, 'Fiş',         'iptal üretim fişi',                              b.b_urt_iptal,         o.urt_iptal,         null, null, 'teslim geri alma fişi iptal eder, silmez'),
    (62, 'Fiş',         'geçerli satış fişi',                             b.b_sf_fis,            o.sf_fis,            null, null, 'sevk başına bir'),
    (63, 'Fiş',         'iptal satış fişi',                               b.b_sf_iptal,          o.sf_iptal,          null, null, 'sevk iptali'),
    (64, 'Fiş',         'geçerli tahsilat fişi',                          b.b_th_fis,            o.th_fis,            null, null, 'tahsilat başına bir'),
    (65, 'Fiş',         'iptal tahsilat fişi',                            b.b_th_iptal,          o.th_iptal,          null, null, 'tahsilat iptali'),
    (66, 'Fiş',         'beklenmeyen türde fiş (Üretim/Satış/Tahsilat dışı)', 0,                 o.diger_fis,         null, null, 'test müşterisi / siparişi için başka fiş yok'),
    (70, 'Fişsiz',      'fişsiz stok hareketi (test bağlı)',              0,                     o.fissiz_stok,       null, null, 'fişsiz hareket olmaz'),
    (71, 'Fişsiz',      'fişsiz cari satırı (test müşterisi / emri)',     0,                     o.fissiz_cari,       null, null, ''),
    (72, 'Fişsiz',      'fişsiz kasa satırı (test müşterisi)',            0,                     o.fissiz_kasa,       null, null, ''),
    (80, 'Çift',        'aynı istek kimliğiyle iki geçerli fiş',          0,                     o.cift_istek,        null, null, ''),
    (81, 'Çift',        'çift stok satırı',                               0,                     o.cift_stok,         null, null, 'aynı fiş + varyant + kalem; ya da kalem listesinden fazla'),
    (82, 'Çift',        'çift cari satırı',                               0,                     o.cift_cari,         null, null, 'satış: kalem başına bir, diğer: fiş başına bir'),
    (83, 'Çift',        'çift kasa satırı',                               0,                     o.cift_kasa,         null, null, 'fiş başına bir'),
    (90, 'İptal',       'iptal fişinde geçerli satır',                    0,                     o.iptal_acik,        null, null, 'iptal stok / cari / kasa satırlarının hepsini kapatır'),
    (91, 'İptal',       'geçerli fişte iptal satırı (yarım iptal)',       0,                     o.yarim_iptal,       null, null, ''),
    (92, 'İptal',       'satırı silinmiş iptal fişi',                     0,                     o.iptal_satirsiz,    null, null, 'iptal satırları silinmez, işaretli kalır'),
    (95, 'Fiş',         'kapsamdaki fişler',                              null,                  null,                null, o.fis_listesi, 'liste (BİLGİ)'),
    (97, 'Tüm tablo',   'fişsiz stok hareketi (tüm tablo)',               b.taban_fissiz_stok,   o.tum_fissiz_stok,   null, null, 'taban girilirse artmamış olmalı'),
    (98, 'Tüm tablo',   'fişsiz cari satırı (tüm tablo)',                 b.taban_fissiz_cari,   o.tum_fissiz_cari,   null, null, ''),
    (99, 'Tüm tablo',   'fişsiz kasa satırı (tüm tablo)',                 b.taban_fissiz_kasa,   o.tum_fissiz_kasa,   null, null, '')
  ) v(sira, bolum, denetim, bn, gn, bm, gm, aciklama)
)
select d.sira, d.bolum, d.denetim,
  coalesce(trim_scale(d.bn)::text, d.bm, '—') as beklenen,
  coalesce(trim_scale(d.gn)::text, d.gm, '—') as gorulen,
  case
    when d.sira > 0 and not (select girdi_tam from bek) then 'ÖLÇÜLEMEDİ'
    when d.sira > 1 and not exists (select 1 from s1) then 'ÖLÇÜLEMEDİ'
    when d.bn is null and d.bm is null then 'BİLGİ'
    when d.bn is not null and d.gn is null then 'ÖLÇÜLEMEDİ'
    when d.bm is not null and d.gm is null then 'ÖLÇÜLEMEDİ'
    when d.bn is not null and d.bn = d.gn then 'TAMAM'
    when d.bm is not null and d.bm = d.gm then 'TAMAM'
    else 'FARK'
  end as durum,
  d.aciklama
from d
order by d.sira;
