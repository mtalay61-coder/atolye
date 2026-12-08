-- 196 YETKİ ETKİSİ — SALT OKUR (yalnız SELECT; hiçbir şey yazmaz). Canlıda kullanıcı çalıştırır; sonuç kullanıcı adlarını içerir, depoya konmaz.
-- Soru: iş verme iptali 1.744.293 + 196 ile kimin için değişiyor?
--
-- ESKİ YOL (≤ 1.744.292, iki istek) sunucuda iki ayrı kurala takılıyordu:
--   (1) emir satırı PATCH uretim      → b3a_yazma_koru: 7 modülün (tanimlar, stok, uretim, siparis, cari, fisler, muhasebe) HERHANGİ birinde
--                                        kaydetme / düzenleme / silme.
--   (2) atama silme rpc/alt_yaz        → stk_yetki: uretim, fisler, stok, cari modüllerinden birinde KAYDETME.
--   (1) geçip (2) reddedilirse emir "verilmedi" der, atama sunucuda kalır: YARIM KAYIT (195 §5 ölçülen sınıf).
-- YENİ YOL (196 is_verme_iptal, tek işlem): stk_yetki(array['uretim'], 'kaydetme') — yalnız ÜRETİM modülünde kaydetme (Yönetici her zaman).
-- Düğme yetkiye göre gizlenmez (310): Üretim sekmesini açabilen herkes görür; yetkisiz basış yeni yolda "yapılmadı — hiçbir kayıt değişmedi".
-- Giriş kapalıysa (tanimlar.veri.girisAktifMi = false) herkes her şeyi yapabilir — o durumda tablo "giriş kapalı" der, kimse etkilenmez.
--
-- SINIFLAR:
--   ETKİLENMEZ (izinli)        Yönetici ya da üretim kaydetme: eskide de yenide de iptal edebilir.
--   YETKİ KAYBEDER             üretim kaydetme YOK ama fişler / stok / cari kaydetme VAR: eskide tam iptal edebiliyordu, yenide reddedilir.
--   YARIM YERİNE TEMİZ RET     yukarıdakilerin hiçbiri yok ama başka bir modülde yazma yetkisi var: eskide emir yazılıp atama
--                              reddediliyordu (YARIM); yenide hiçbir şey yazılmaz.
--   ETKİLENMEZ (izinsiz)       hiçbir modülde yazma yetkisi yok: eskide de yenide de reddedilir.
-- "uretim_gorur" sütunu: üretim görüntüleme işareti (Yönetici için evet). Sekmenin bu işarete bağlı gösterildiği varsayılmaz — sütun bilgi içindir.
with t as (select veri from public.tanimlar where id = 'tekil'),
k as (
  select k.value as u from t, jsonb_array_elements(case when jsonb_typeof(t.veri -> 'kullanicilar') = 'array' then t.veri -> 'kullanicilar' else '[]'::jsonb end) k
),
y as (
  select coalesce(u ->> 'kullaniciAdi', '?') as kullanici,
         coalesce(u ->> 'rol', '') as rol,
         coalesce(u ->> 'rol', '') = 'Yönetici' as yonetici,
         coalesce((u -> 'yetkiler' -> 'uretim' ->> 'kaydetme')::boolean, false) as uretim_kaydetme,
         coalesce((u -> 'yetkiler' -> 'uretim' ->> 'goruntuleme')::boolean, false) as uretim_goruntuleme,
         exists (select 1 from unnest(array['fisler', 'stok', 'cari']) m where coalesce((u -> 'yetkiler' -> m ->> 'kaydetme')::boolean, false)) as alt_yaz_izni,
         exists (select 1 from unnest(array['tanimlar', 'stok', 'uretim', 'siparis', 'cari', 'fisler', 'muhasebe']) m, unnest(array['kaydetme', 'duzenleme', 'silme']) i
                 where coalesce((u -> 'yetkiler' -> m ->> i)::boolean, false)) as herhangi_yazma
  from k
)
select kullanici, rol,
       case when yonetici or uretim_goruntuleme then 'evet' else 'hayır' end as uretim_gorur,
       case when (select coalesce((veri ->> 'girisAktifMi')::boolean, true) from t) = false then 'giriş kapalı — herkes izinli, etkilenmez'
            when yonetici or uretim_kaydetme then 'ETKİLENMEZ (izinli)'
            when alt_yaz_izni then 'YETKİ KAYBEDER'
            when herhangi_yazma then 'YARIM YERİNE TEMİZ RET'
            else 'ETKİLENMEZ (izinsiz)' end as sinif
from y
order by case when yonetici or uretim_kaydetme then 3 when alt_yaz_izni then 0 when herhangi_yazma then 1 else 4 end, kullanici;
