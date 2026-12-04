-- =====================================================================================================================
--  161-harici-barkod-kdv-iz-salt-okur.sql — SALT OKUR. Hiçbir şey yazmaz, hiçbir şeyi onarmaz (4 Aralık).
--  Konu: 1.744.121 ve öncesi (1.744.120 dahil) istemcilerde stok tazelemesinden sonra (değişiklik yoklaması; 1.744.120'de ayrıca renk /
--  ölçü "Belirle") kartın KDV oranı ve harici barkodları cihazın BELLEĞİNDEN düşüyordu (gerçek PG sınaması ekran-kdv-harici-tazeleme.js):
--    • o hâldeyken Barkodlar sekmesinde bir bedenin harici barkodu yazılınca liste boş bellekten kurulup gidiyor → ÖTEKİ bedenlerin harici
--      barkodları SUNUCUDA siliniyordu;
--    • KDV açıksa o hâldeyken kesilen fişe kartın oranı yerine Tanımlar'daki varsayılan oran gidiyordu.
--  ÖNEMLİ: Sunucu harici barkodun ÖNCEKİ değerini SAKLAMIYOR (ürün güncellemesinin geçmiş tablosu yok; gunluk değer yazmaz). Bu sorgu
--  bugünkü durumu ve BULUNABİLEN dolaylı izleri gösterir. İz çıkmaması "kayıp yok" DEMEK DEĞİLDİR. Otomatik onarım YOK.
--  Bölümler (tek tablo: sira | kart | konu | ayrinti):
--    1  BUGÜNKÜ HARİCİ BARKODLAR: her ürünün her harici kodu (renk / beden) + o renk-bedende varyant var mı + ürün sürümü.
--    2  HARİCİ BARKODU OLAN ÜRÜNLERDE BARKODSUZ VARYANTLAR: harici kodu bir kısım varyantta olup bir kısmında olmayan kartlar —
--       silinmiş kod ADAYI olabilir de, hiç girilmemiş de olabilir (ayırt EDİLEMEZ; kart sahibine sorulmalı).
--    3  SİLİNEN ÜRÜN ARŞİVİ / ÇÖP: silinmiş kayıtların anlık görüntüsündeki harici kodlar (bugün yaşayan bir üründe de var mı).
--    4  GÜNLÜK İZİ: "Başka cihazdan güncellendi" kayıtlarında kdv_orani / harici_barkodlar farkı çıkan ürünler (zaman, sürüm, cihaz
--       sayısı; değer YAZILMAZ). Bu iz İKİ şey olabilir: başka cihazın GERÇEK değişikliği (her sürümde normal) ya da 1.744.121 ve öncesinde
--       alanın bellekten düşmesi. Ayırt EDİLEMEZ; yalnız hangi kartın o alanına ne zaman dokunulduğunu gösterir (sınamada: 1.744.122
--       koşusundaki gerçek değişiklikler de burada çıktı).
--    5  KDV: kartında oran olan ürünlerin fiş satırları (car_hareket) — satırın oranı karttakinden farklıysa ADAY (satırda elle seçilmiş
--       de olabilir; ayırt EDİLEMEZ). Satırın oranı Tanımlar varsayılanına eşitse ayrıca belirtilir.
--    6  ÖZET ve SINIR: hangi iz kaynağının boş / dolu olduğu; geçmiş kanıtı olmayan noktalar açıkça yazılır.
--  SQL Editor: tamamını yapıştırıp Run.
-- =====================================================================================================================
with
hb as (   -- bugünkü harici barkodlar
  select u.id, u.ad, u.surum, x ->> 'kod' as kod, coalesce(x ->> 'renk', '') as renk, coalesce(x ->> 'beden', '') as beden
    from public.urunler u, jsonb_array_elements(case when jsonb_typeof(u.harici_barkodlar) = 'array' then u.harici_barkodlar else '[]'::jsonb end) x
),
var as (  -- varyantların renk / ölçü ADI (harici kod adla eşleşiyor: 077 hariciBarkodCoz)
  select v.urun_id, v.aktif, coalesce(r.ad, '') as renk, coalesce(o.ad, '') as beden
    from public.stk_varyant v left join public.stk_renk r on r.id = v.renk_id left join public.stk_olcu o on o.id = v.olcu_id
),
hb_urun as (select distinct id from hb),
arsiv as (
  select 'silinen_arsiv' as kaynak, a.satir_id as id, a.veri ->> 'ad' as ad, a.zaman, x ->> 'kod' as kod, x ->> 'renk' as renk, x ->> 'beden' as beden
    from public.silinen_arsiv a,
         jsonb_array_elements(case when jsonb_typeof(a.veri -> 'harici_barkodlar') = 'array' then a.veri -> 'harici_barkodlar' else '[]'::jsonb end) x
   where a.tablo = 'urunler'
  union all
  select 'cop', c.id, coalesce(c.veri ->> 'ad', c.baslik), c.olusturma, x ->> 'kod', x ->> 'renk', x ->> 'beden'
    from public.cop c,
         jsonb_array_elements(case when jsonb_typeof(c.veri -> 'hariciBarkodlar') = 'array' then c.veri -> 'hariciBarkodlar' else '[]'::jsonb end) x
),
glk as (  -- "Başka cihazdan güncellendi" farklarında bu iki alan
  select g.zaman, g.ayrinti ->> 'surum' as surum, g.ayrinti ->> 'cihaz' as cihaz, m[1] as urun_id, m[2] as alan
    from public.gunluk g,
         regexp_matches(coalesce(g.ayrinti -> 'farklar' ->> 'stok', ''), 'urunler\|([^:]+): (kdv_orani|harici_barkodlar)', 'g') m
   where g.eylem like 'Başka cihazdan güncellendi%'
),
fb as (select (veri -> 'firmaBilgileri') as f from public.tanimlar where id = 'tekil'),
kdv_satir as (
  select u.id, u.ad, u.kategori, u.kdv_orani as kart_oran, h.fis_no, h.tarih, h.olusturma, h.iptal,
         nullif(h.ek ->> 'kdvOrani', '')::numeric as satir_oran,
         case when u.kategori = 'Mamul' then nullif((select f ->> 'kdvMamul' from fb), '')::numeric
              else nullif((select f ->> 'kdvDiger' from fb), '')::numeric end as varsayilan
    from public.car_hareket h join public.urunler u on u.id = h.ek ->> 'urunId'
   where u.kdv_orani is not null and h.ek ? 'kdvOrani'
)
-- 1 BUGÜNKÜ HARİCİ BARKODLAR
select 1 as sira, hb.ad as kart, 'harici ' || hb.kod as konu,
       hb.renk || ' / ' || hb.beden || ' · varyant ' ||
       case when exists (select 1 from var where var.urun_id = hb.id and lower(var.renk) = lower(hb.renk) and lower(var.beden) = lower(hb.beden))
            then 'VAR' else 'YOK (adla eşleşmedi)' end || ' · ürün sürümü ' || coalesce(hb.surum::text, '-') as ayrinti
  from hb
union all
-- 2 HARİCİ KODU OLAN ÜRÜNLERDE KODSUZ VARYANTLAR (aday; ayırt edilemez)
select 2, u.ad, 'kodsuz varyant ' || var.renk || ' / ' || var.beden,
       'bu kartın ' || (select count(*) from hb where hb.id = u.id) || ' harici kodu var, bu varyantın YOK — silinmiş de olabilir, hiç girilmemiş de (ayırt edilemez)'
       || case when var.aktif then '' else ' · varyant pasif' end
  from public.urunler u join hb_urun on hb_urun.id = u.id join var on var.urun_id = u.id
 where not exists (select 1 from hb where hb.id = u.id and lower(hb.renk) = lower(var.renk) and lower(hb.beden) = lower(var.beden))
union all
-- 3 SİLİNEN ARŞİV / ÇÖP
select 3, coalesce(a.ad, a.id), a.kaynak || ' · harici ' || coalesce(a.kod, '?'),
       coalesce(a.renk, '') || ' / ' || coalesce(a.beden, '') || ' · ' || to_char(a.zaman, 'YYYY-MM-DD HH24:MI') ||
       case when exists (select 1 from hb where upper(replace(hb.kod, ' ', '')) = upper(replace(coalesce(a.kod, ''), ' ', ''))) then ' · bugün yaşayan bir üründe de VAR' else ' · yaşayan üründe YOK' end
  from arsiv a
union all
-- 4 GÜNLÜK İZİ
select 4, coalesce((select u.ad from public.urunler u where u.id = g.urun_id), g.urun_id || ' (silinmiş?)'), 'tazelemede fark: ' || g.alan || ' (gerçek değişiklik ya da düşme)',
       count(*) || ' kez · ' || count(distinct g.cihaz) || ' cihaz · sürümler ' || string_agg(distinct coalesce(g.surum, '?'), ', ') ||
       ' · ilk ' || to_char(min(g.zaman), 'YYYY-MM-DD HH24:MI') || ' · son ' || to_char(max(g.zaman), 'YYYY-MM-DD HH24:MI')
  from glk g group by g.urun_id, g.alan
union all
-- 5 KDV ADAYLARI
select 5, k.ad, 'fiş ' || coalesce(k.fis_no, '?') || ' · satır %' || coalesce(k.satir_oran::text, '?') || ' / kart %' || k.kart_oran,
       case when k.satir_oran = k.kart_oran then 'uyumlu'
            when k.satir_oran = k.varsayilan then 'ADAY: satır oranı Tanımlar varsayılanına (%' || k.varsayilan || ') eşit — tazeleme sonrası düşmüş oran OLABİLİR ya da satırda elle seçilmiş'
            else 'ADAY: satırda farklı oran — büyük olasılıkla elle seçilmiş (ayırt edilemez)' end
       || ' · ' || to_char(coalesce(k.olusturma, k.tarih::timestamptz), 'YYYY-MM-DD HH24:MI') || case when k.iptal then ' · İPTAL' else '' end
  from kdv_satir k
 where k.satir_oran is distinct from k.kart_oran
union all
-- 6 ÖZET ve SINIR
select 6, '(özet)', 'bugün harici kodu olan ürün / kod', (select count(*) from hb_urun) || ' ürün · ' || (select count(*) from hb) || ' kod'
union all
select 6, '(özet)', 'kodsuz varyantlı kart (aday)', (select count(distinct u.id) from public.urunler u join hb_urun on hb_urun.id = u.id join var on var.urun_id = u.id
   where not exists (select 1 from hb where hb.id = u.id and lower(hb.renk) = lower(var.renk) and lower(hb.beden) = lower(var.beden)))::text
union all
select 6, '(özet)', 'arşiv / çöp izi', (select count(*) from arsiv)::text || ' kod (yalnız SİLİNMİŞ kayıtlar; güncellemenin eski değeri burada YOK)'
union all
select 6, '(özet)', 'günlük izi (alan tazelemede farklı bulundu)', (select count(*) from glk)::text || ' kayıt · gerçek değişiklik de olabilir, bellekten düşme de (ayırt edilemez) · değer yazılmaz'
union all
select 6, '(özet)', 'KDV aday fiş satırı', (select count(*) from kdv_satir where satir_oran is distinct from kart_oran)::text
       || ' · Firma KDV açık mı: ' || coalesce((select f ->> 'kdvAktif' from fb), 'belirsiz')
union all
select 6, '(özet)', 'SINIR', 'Sunucu harici barkodun önceki değerini tutmuyor. İz çıkmaması kayıp olmadığını GÖSTERMEZ. Başka kanıt yeri: '
       || 'cihazların yerel yedeği (IndexedDB), Supabase yedekleri, basılı etiketler / tedarikçi listeleri. Otomatik onarım yapılmadı.'
order by 1, 2, 3;
