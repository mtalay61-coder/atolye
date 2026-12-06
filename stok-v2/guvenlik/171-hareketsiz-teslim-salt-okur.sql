-- 171 · HAREKETSİZ TESLİM TARAMASI — SALT OKUR (5 Aralık 2026, #400 kesinti doğrulaması; kullanıcı: "geçmişteki hareketsiz teslimleri
-- bulacak salt okur taramayı hazırla; otomatik onarım yapma").
--
-- NE ARAR: eski yazma yolunda (fiş defteri kurulu değilken ya da kurulumdan önce) teslim, ana satır + alt kayıtlar olarak AYRI isteklerle
-- yazılıyordu. Ana satır sunucuya geçip alt kayıtlar (stok hareketi, işçilik, atama) yazılmadan kalınca sunucuda "tamamlandı" görünen ama
-- hareketi olmayan teslim kalır (170 B1; kesinti noktaları a/b/c). Bu sorgu o izleri listeler.
--
-- NE YAPMAZ: TEK SELECT — hiçbir tablo, işlev, hareket DEĞİŞMEZ (yazma deyimi yok). Geçmiş hareketler DÜZELTİLMEZ, otomatik onarım yok
-- (kullanıcı kararı); her satır insan incelemesi ister.
-- İsme dayalı tahmin yoktur: eşleşmeler kimlikle (uretim_id, urun_id, hareketId) ve fiş numarası önekiyle (siparis_no-proses) yapılır.
--
-- GÜVEN SÜTUNU:
--   kesin  — kimlikle çelişki: ör. fiş kalemi var olmayan harekete bakıyor; üretim tamamlandı ama bu üretimin hiç mamul girişi yok.
--   karar  — meşru açıklaması olabilir (ücretsiz ve tüketimsiz ara adım; fire/hurda nedeniyle az giriş; tablolara taşımadan önceki eski kayıt).
--
-- Çalıştırma: dosyanın tamamını Supabase SQL Editor'e yapıştırıp bir kez çalıştırın (Editor yalnız son sorgunun sonucunu gösterir; bu
-- yüzden tek sorgu). Sonuç tek tablo: sinif, guven, uretim_id, siparis_no, proses, ayrinti. İlk satırlar "0 ÖZET": her sınıfın satır
-- sayısı ve taranan üretim / atama sayısı — sonuç temizse sınıflar 0 görünür (kanıt olarak saklayın; boş tablo "kayıt yok" kanıtı değildir).
-- Dördüncü sürüm (5 Aralık): "0 PROJE" — SAT-1013 siparişi, ona bağlı üretim, üretim 10033, taranan üretim(ler) ve sayımlar (proje teyidi).
-- Ayrıca (5 Aralık, ikinci sürüm): "0 YOL" fis_aktif sütunu ve değeri; "0 İŞLEV" teslimin güvenli yolu için gereken sunucu işlevleri (var mı,
-- giriş yapmış kullanıcı çalıştırabilir mi; iç işlev fis_tek_kes KAPALI olmalı); "0 GEÇİŞ" üretim fişlerinin eski yol / fiş defteri yolu
-- dağılımı ve ilk-son tarihi — geçmiş etkinin hangi dönemde olduğunu gösterir. Sınıf satırlarındaki tarihler bu dönemle karşılaştırılır.

with
uretim_adim as (          -- proses_ilerleme içindeki adımlar (ana satırın kendi beyanı)
  select u.id uretim_id, u.siparis_no, u.urun_id, a->>'proses' proses,
         coalesce((a->>'tamamlandiMi')::boolean, false) adim_tamam, a->>'tamamlanmaTarihi' adim_tarih
    from public.uretim u
    cross join lateral jsonb_array_elements(case when jsonb_typeof(u.proses_ilerleme) = 'array' then u.proses_ilerleme else '[]'::jsonb end) a
),
atama as (
  select uretim_id, proses, count(*) toplam, count(*) filter (where coalesce(tamamlandi_mi, false)) tamam, max(tamamlanma_tarihi) son_tamam
    from public.uretim_atamalari group by uretim_id, proses
),
atamali_uretim as (select distinct uretim_id from public.uretim_atamalari),
stk as (                  -- iptal edilmemiş stok hareketleri, üretim kimliğine bağlı
  select h.uretim_id, h.urun_id, h.fis_id, h.miktar from public.stk_hareket h where h.uretim_id is not null and not coalesce(h.iptal, false)
),
iscilik as (
  select c.uretim_id, c.aciklama from public.car_hareket c
   where c.uretim_id is not null and not coalesce(c.iptal, false) and c.ek->>'islemTipi' = 'İşçilik'
),
recete_adim as (          -- ürün reçetesinde bu adımda tüketim var mı (kullanılmaz işaretli satırlar sayılmaz)
  select u.id urun_id, r->>'proses' proses, count(*) satir
    from public.urunler u
    cross join lateral jsonb_array_elements(case when jsonb_typeof(u.recete) = 'array' then u.recete else '[]'::jsonb end) r
   where not coalesce((r->>'kullanilmaz')::boolean, false)
   group by u.id, r->>'proses'
),

-- 1 · Ana satır adımı "tamamlandı" diyor, atama tablosunda o adımın tamamlanmış ataması yok (alt kayıt alt_yaz yazılmamış).
s1 as (
  select 'ADIM TAMAM — ATAMA TESLİMİ YOK'::text sinif,
         case when au.uretim_id is not null then 'kesin' else 'karar' end guven,
         ua.uretim_id, ua.siparis_no, ua.proses,
         format('proses_ilerleme tamamlandiMi=true (%s); uretim_atamalari: %s atama, %s tamamlanmış%s', coalesce(left(ua.adim_tarih, 16), 'tarih yok'),
                coalesce(a.toplam, 0), coalesce(a.tamam, 0),
                case when au.uretim_id is null then ' (üretimin hiç atama satırı yok: tablolara taşımadan önceki eski kayıt olabilir)' else '' end) ayrinti
    from uretim_adim ua
    left join atama a on a.uretim_id = ua.uretim_id and a.proses = ua.proses
    left join atamali_uretim au on au.uretim_id = ua.uretim_id
   where ua.adim_tamam and coalesce(a.tamam, 0) = 0
),

-- 2 · Üretim tamamlandı / stoğa eklendi, ama bu üretimin bu ürüne hiç (iptal edilmemiş) mamul girişi yok.
s2 as (
  select 'ÜRETİM TAMAM — MAMUL GİRİŞİ YOK'::text, 'kesin'::text, u.id, u.siparis_no, null::text,
         format('asama=%s, stoga_eklendi_mi=%s, adet=%s; bu üretim + ürün için giriş hareketi 0', u.asama, u.stoga_eklendi_mi, u.adet)
    from public.uretim u
   where (u.asama = 'Tamamlandı' or coalesce(u.stoga_eklendi_mi, false)) and coalesce(u.adet, 0) > 0
     and not exists (select 1 from stk s where s.uretim_id = u.id and s.urun_id = u.urun_id and s.miktar > 0)
),

-- 2b · Giriş var ama üretim adedinden az (fire / hurda / tamir meşru olabilir → karar).
s2b as (
  select 'ÜRETİM TAMAM — MAMUL GİRİŞİ ADETTEN AZ'::text, 'karar'::text, u.id, u.siparis_no, null::text,
         format('adet=%s, giriş toplamı=%s (fark %s; hurda/tamir kayıtlarıyla karşılaştırın)', u.adet, g.giris, u.adet - g.giris)
    from public.uretim u
    join (select uretim_id, urun_id, sum(miktar) giris from stk where miktar > 0 group by uretim_id, urun_id) g
      on g.uretim_id = u.id and g.urun_id = u.urun_id
   where (u.asama = 'Tamamlandı' or coalesce(u.stoga_eklendi_mi, false)) and g.giris < coalesce(u.adet, 0)
     and not coalesce(u.hurda_telafisi_mi, false)
),

-- 3 · Atama tamamlanmış, ama o adımın fiş numarası önekiyle (siparis_no-proses) hiç stok hareketi yok ve açıklamasında adım adı geçen
--     işçilik de yok. Reçetede o adımda tüketim varsa kesin; yoksa (ücretsiz, tüketimsiz ara adım meşru olabilir) karar.
s3 as (
  select 'ATAMA TAMAM — ADIMIN HAREKETİ YOK'::text,
         case when coalesce(ra.satir, 0) > 0 then 'kesin' else 'karar' end,
         a.uretim_id, u.siparis_no, a.proses,
         format('tamamlanmış atama: %s (son %s); reçetede bu adımda %s satır; stok hareketi (fiş öneki %s-%s ya da fiş ek.proses) 0; işçilik 0',
                a.tamam, coalesce(to_char(a.son_tamam, 'YYYY-MM-DD HH24:MI'), 'tarih yok'), coalesce(ra.satir, 0), u.siparis_no, a.proses)
    from atama a
    join public.uretim u on u.id = a.uretim_id
    left join recete_adim ra on ra.urun_id = u.urun_id and ra.proses = a.proses
   where a.tamam > 0
     -- Eski yolda fiş numarası "siparis_no-proses…"; fiş defteri yolunda (fis_kes) numara "ÜRT-…", adım fişin ek'inde (proses / uretimFisAdi).
     and not exists (select 1 from stk s where s.uretim_id = a.uretim_id and starts_with(coalesce(s.fis_id, ''), u.siparis_no || '-' || a.proses))
     and not exists (select 1 from stk s join public.stk_fis f on f.id = s.fis_id
                      where s.uretim_id = a.uretim_id and not f.iptal
                        and (f.ek->>'proses' = a.proses or starts_with(coalesce(f.ek->>'uretimFisAdi', ''), u.siparis_no || '-' || a.proses)))
     and not exists (select 1 from iscilik i where i.uretim_id = a.uretim_id and starts_with(coalesce(i.aciklama, ''), a.proses || ' '))
),

-- 4 · Eski yol fiş defteri (lst_kayit, tablo fis_defteri): kalemin hareketId'si sunucuda yok ya da iptal.
s4 as (
  select 'FİŞ KALEMİ — HAREKET YOK'::text, 'kesin'::text, l.veri->>'uretimId', coalesce(l.veri->>'siparisNo', ''), null::text,
         format('fiş %s (%s, kaynak %s, %s): kalem hareketId %s sunucuda %s', l.id, l.veri->>'tip', l.veri->>'kaynak', left(coalesce(l.veri->>'zaman', ''), 16), k->>'hareketId',
                case when h.id is null then 'YOK' else 'İPTAL' end)
    from public.lst_kayit l
    cross join lateral jsonb_array_elements(case when jsonb_typeof(l.veri->'kalemler') = 'array' then l.veri->'kalemler' else '[]'::jsonb end) k
    left join public.stk_hareket h on h.id = k->>'hareketId'
   where l.tablo = 'fis_defteri' and not coalesce(l.iptal, false) and not coalesce((l.veri->>'iptal')::boolean, false)
     and coalesce(k->>'hareketId', '') <> '' and (h.id is null or coalesce(h.iptal, false))
),

-- 4b · Fiş defteri yolu (stk_fis.kalemler): kalemin hareketId'si sunucuda yok ya da iptal (fis_kes tek işlemde yazar; beklenen 0).
s4b as (
  select 'FİŞ KALEMİ — HAREKET YOK'::text, 'kesin'::text, f.uretim_id, coalesce(f.siparis_no, ''), f.ek->>'proses',
         format('stk_fis %s (%s, %s): kalem hareketId %s sunucuda %s', f.id, f.kaynak, to_char(f.tarih, 'YYYY-MM-DD HH24:MI'), k->>'hareketId',
                case when h.id is null then 'YOK' else 'İPTAL' end)
    from public.stk_fis f
    cross join lateral jsonb_array_elements(case when jsonb_typeof(f.kalemler) = 'array' then f.kalemler else '[]'::jsonb end) k
    left join public.stk_hareket h on h.id = k->>'hareketId'
   where f.uretim_id is not null and not f.iptal and coalesce(k->>'hareketId', '') <> '' and (h.id is null or coalesce(h.iptal, false))
),

-- 5 · Üretime bağlı, iptal edilmemiş fiş başlığı (stk_fis) — hiç stok ya da cari satırı yok.
s5 as (
  select 'FİŞ BAŞLIĞI — SATIRSIZ'::text, 'kesin'::text, f.uretim_id, coalesce(f.siparis_no, ''), null::text,
         format('stk_fis %s (%s, kaynak %s, %s): stk_hareket 0, car_hareket 0', f.id, f.tur, f.kaynak, to_char(f.tarih, 'YYYY-MM-DD HH24:MI'))
    from public.stk_fis f
   where f.uretim_id is not null and not f.iptal
     and not exists (select 1 from public.stk_hareket h where h.fis_id = f.id)
     and not exists (select 1 from public.car_hareket c where c.fis_id = f.id)
),

-- 6 · TERS YÖN (fiş defteri yolu, kesinti M): fis_kes tek işlemde hareket + atama + işçiliği yazdı, ardından giden ana satır (uretim
--     PATCH) kayboldu → adımın bütün atamaları tamamlanmış, ana satır adımı hâlâ açık diyor. Kısmi teslimde (adet dolmadı) adım meşru
--     olarak açık kalabileceği için karar.
s6 as (
  select 'ATAMALAR TAMAM — ANA SATIR ADIMI AÇIK'::text, 'karar'::text, ua.uretim_id, ua.siparis_no, ua.proses,
         format('uretim_atamalari: %s atamanın %s tanesi tamamlanmış (son %s); proses_ilerleme tamamlandiMi=false (asama=%s, stoga_eklendi_mi=%s)',
                a.toplam, a.tamam, coalesce(to_char(a.son_tamam, 'YYYY-MM-DD HH24:MI'), 'tarih yok'), u.asama, u.stoga_eklendi_mi)
    from uretim_adim ua
    join atama a on a.uretim_id = ua.uretim_id and a.proses = ua.proses
    join public.uretim u on u.id = ua.uretim_id
   where not ua.adim_tamam and a.toplam > 0 and a.tamam = a.toplam
),

hepsi (sinif, guven, uretim_id, siparis_no, proses, ayrinti) as (
  select * from s1 union all select * from s2 union all select * from s2b
  union all select * from s3 union all select * from s4 union all select * from s4b union all select * from s5 union all select * from s6
),
-- 0 İŞLEV: teslimin güvenli yolu için gereken sunucu işlevleri (yalnız sütun yetmez — kullanıcı, 5 Aralık). Var mı, giriş yapmış kullanıcı
-- (authenticated) çalıştırabilir mi. fis_tek_kes iç işlevdir: authenticated'e KAPALI olmalı (fis_kes onu içeriden çağırır).
islev (ad, imza, beklenen_yetki, sira) as (values
  ('fis_kes', 'public.fis_kes(jsonb)', true, 1), ('fis_iptal', 'public.fis_iptal(jsonb)', true, 2), ('fis_bilgi', 'public.fis_bilgi(jsonb)', true, 3),
  ('alt_yaz', 'public.alt_yaz(jsonb)', true, 4), ('fis_tek_kes (iç)', 'public.fis_tek_kes(jsonb,jsonb,jsonb,jsonb,text,text)', false, 5)),
-- 0 GEÇİŞ: üretime bağlı fiş başlıkları — eski yol (istek boş: stk_yaz/fis_yaz) ile fiş defteri yolu (istek dolu: fis_kes) ilk/son tarihi.
gecis as (
  select case when f.istek is null then 'eski yol (istek boş)' else 'fiş defteri yolu (fis_kes, istek dolu)' end yol,
         count(*) adet, min(f.tarih) ilk, max(f.tarih) son
    from public.stk_fis f where f.uretim_id is not null and not f.iptal
   group by 1
),
sinif_adi (ad, sira) as (values ('ADIM TAMAM — ATAMA TESLİMİ YOK', 1), ('ÜRETİM TAMAM — MAMUL GİRİŞİ YOK', 2),
  ('ÜRETİM TAMAM — MAMUL GİRİŞİ ADETTEN AZ', 3), ('ATAMA TAMAM — ADIMIN HAREKETİ YOK', 4), ('FİŞ KALEMİ — HAREKET YOK', 5), ('FİŞ BAŞLIĞI — SATIRSIZ', 6), ('ATAMALAR TAMAM — ANA SATIR ADIMI AÇIK', 7))
select '0 YOL'::text sinif, null::text guven, null::text uretim_id, null::text siparis_no, null::text proses,
       (select format('fiş defteri: %s (fis_aktif=%s, fis_aktif_zamani=%s) — istemci (045) fis_aktif SÜTUNU varsa değerine bakmadan fiş defteri yolunu (fis_kes) kullanır; eski yol izleri kurulumdan önceki tarihlere düşmeli',
                      case when to_jsonb(a) ? 'fis_aktif' then 'KURULU' else 'KURULU DEĞİL (teslimler eski yoldan)' end,
                      coalesce(to_jsonb(a)->>'fis_aktif', '-'), coalesce(to_jsonb(a)->>'fis_aktif_zamani', '-'))
          from public.stk_ayar a limit 1) ayrinti, 0 sira, 0 alt
union all
-- 0 PROJE (5 Aralık, dördüncü sürüm — kullanıcı: "proje doğrulamasında proje kimliğiyle birlikte SAT-1013 ve bağlı üretim kimliğini kontrol
-- et"). Proje kimliği SQL'den okunamaz: SQL Editor adres çubuğundaki `/project/<ref>` ile uygulamanın bağlandığı adres
-- (`https://<ref>.supabase.co`) aynı olmalı — sonuçla birlikte not edin. Eşleşme yalnız kimlikle: sipariş numarası birebir, üretim
-- `rezervasyon_siparis_id` = siparişin id'si; ayrıca kullanıcının 19 Ekim ekranındaki üretim numarası 10033 (`siparis_no` birebir).
select '0 PROJE', null, null, s.siparis_no, 'SAT-1013 siparişi',
       format('id %s · %s', s.id, left((to_jsonb(s) - 'ek' - 'id' - 'siparis_no')::text, 300)), 0, 5
  from public.siparisler s where s.siparis_no = 'SAT-1013'
union all
select '0 PROJE', null, null, 'SAT-1013', 'SAT-1013 siparişi', 'YOK — bu projede SAT-1013 numaralı sipariş bulunamadı', 0, 5
 where not exists (select 1 from public.siparisler s where s.siparis_no = 'SAT-1013')
union all
select '0 PROJE', null, u.id::text, u.siparis_no, 'SAT-1013''e bağlı üretim',
       format('rezervasyon_siparis_id %s · aşama %s', to_jsonb(u)->>'rezervasyon_siparis_id', u.asama), 0, 6
  from public.uretim u join public.siparisler s on s.siparis_no = 'SAT-1013' and to_jsonb(u)->>'rezervasyon_siparis_id' = s.id::text
union all
select '0 PROJE', null, null, 'SAT-1013', 'SAT-1013''e bağlı üretim', 'YOK — rezervasyon_siparis_id ile bağlı üretim kaydı yok', 0, 6
 where not exists (select 1 from public.uretim u join public.siparisler s on s.siparis_no = 'SAT-1013' and to_jsonb(u)->>'rezervasyon_siparis_id' = s.id::text)
union all
select '0 PROJE', null, u.id::text, u.siparis_no, 'üretim 10033',
       format('rezervasyon_siparis_id %s · aşama %s', coalesce(to_jsonb(u)->>'rezervasyon_siparis_id', '—'), u.asama), 0, 7
  from public.uretim u where u.siparis_no = '10033'
union all
select '0 PROJE', null, null, '10033', 'üretim 10033', 'YOK — siparis_no = 10033 olan üretim kaydı yok', 0, 7
 where not exists (select 1 from public.uretim u where u.siparis_no = '10033')
union all
select '0 PROJE', null, u.id::text, u.siparis_no, 'taranan üretim',
       format('rezervasyon_siparis_id %s · aşama %s · atama %s', coalesce(to_jsonb(u)->>'rezervasyon_siparis_id', '—'), u.asama,
              (select count(*) from public.uretim_atamalari a where a.uretim_id = u.id)), 0, 8
  from public.uretim u where (select count(*) from public.uretim) <= 5
union all
select '0 PROJE', null, null, null, 'sayımlar',
       format('sipariş %s · üretim %s · üretim fişi (stk_fis, uretim_id dolu) %s', (select count(*) from public.siparisler),
              (select count(*) from public.uretim), (select count(*) from public.stk_fis where uretim_id is not null)), 0, 9
union all
select '0 İŞLEV', null, null, null, i.ad,
       case when to_regprocedure(i.imza) is null then 'YOK'
            else format('var; authenticated çalıştırabilir: %s (beklenen %s)%s',
                        case when has_function_privilege('authenticated', to_regprocedure(i.imza), 'EXECUTE') then 'evet' else 'hayır' end,
                        case when i.beklenen_yetki then 'evet' else 'hayır' end,
                        case when has_function_privilege('authenticated', to_regprocedure(i.imza), 'EXECUTE') <> i.beklenen_yetki then ' — UYUMSUZ' else '' end)
       end, 0, 10 + i.sira
  from islev i
union all
select '0 GEÇİŞ', null, null, null, g.yol,
       format('üretim fişi %s · ilk %s · son %s', g.adet, to_char(g.ilk, 'YYYY-MM-DD HH24:MI'), to_char(g.son, 'YYYY-MM-DD HH24:MI')), 0, 20
  from gecis g
union all
select '0 ÖZET', null, null, null, null,
       format('%s: kesin %s, karar %s (taranan üretim %s, atama %s, fiş defteri kaydı %s)', sa.ad,
              (select count(*) from hepsi h where h.sinif = sa.ad and h.guven = 'kesin'),
              (select count(*) from hepsi h where h.sinif = sa.ad and h.guven = 'karar'),
              (select count(*) from public.uretim), (select count(*) from public.uretim_atamalari),
              (select count(*) from public.lst_kayit where tablo = 'fis_defteri')) ayrinti, 0 sira, 30 + sa.sira alt
  from sinif_adi sa
union all
select sinif, guven, uretim_id, siparis_no, proses, ayrinti, 1, 0 from hepsi
order by 7, 8, 2 desc, 4, 3, 1, 5;
