-- 196 GERİ AL — iş verme iptali TEK SUNUCU İŞLEVİNİ kaldırır. İPTAL EDİLMİŞ ATAMA KORUMASI (KR156) KALIR.
-- SIRA (8 Aralık, yirmi birinci düzen): önce `surum.json` → 1.744.294 (geri dönüş istemcisi = 1.744.283 KODU, iki istekli eski yol; 292
-- hiç yayınlanmadı, terk) ve bütün cihazların 294'e geçtiği 181 cihaz sürümü sorgusuyla ölçülür; SONRA bu dosya.
-- 1.744.293 açıkken bu dosya çalıştırılırsa 293 iş verme iptalini açık iletiyle durdurur (eski yola dönmez) — veri bozulmaz, yalnız iptal
-- yapılamaz. Kapı (stk_ayar.min_istemci_surum) 1.744.293'e yükseltilmiş olsa da 294 > 293 olduğundan geri dönen cihaz AT001 ALMAZ; kapı
-- indirilmez. (Ölçüm: 294 + 196 kurulu ve 294 + olağan geri alma — I3K / I3C150 eski yolla çalışır, I3 atama kaybı GERİ GELİR.)
--
-- NE KALIR, NEDEN: `uis_iptal_atama_koru` tetikleyicisi ve onun okuduğu `uis_istek` defteri SİLİNMEZ. Tetikleyici, 196 ile iptal edilmiş bir
-- atamanın bayat bir cihazın teslim yazmasıyla GERİ EKLENMESİNİ reddeder (KR156; ölçüm: 196 T9 / T10 — fiş defteri yolundaki bayat teslimi ayrıca B4 KR030 reddeder, ekran N6T). İşlev kalkınca defter
-- büyümez (yeni kayıt yazan yok); tetikleyici yalnız ZATEN iptal edilmiş kimlikleri korur. 294'ün (283 kodu) iki istekli iptali atamayı SİLER
-- (ekleme değil) — tetikleyiciye takılmaz; yeni iş verme yeni kimlikle gelir — takılmaz. Yani kalan koruma 294'ün işleyişini değiştirmez.
-- 294'ün KENDİ iptal ettiği atamalar deftere girmez: onlar için bu koruma YOKTUR (eski yoldaki bayat cihaz riski sürer).
-- Korumayı da kaldırmak AYRI karardır: 196-is-verme-iptal-koruma-kaldir.sql (riski o dosyada).
--
-- Veri DEĞİŞMEZ: işlevin yazdığı emir güncellemeleri ve sildiği atamalar olağan kayıtlardır (silinen atama silinen_arsiv'de); geri yazılmaz.
-- Supabase SQL Editor kuralı: yalnız düz çift-dolar gövde, iç içe yok, başka yerde dolar işareti yok (bu dosyada gövde yok).
begin;
drop function if exists public.is_verme_iptal(jsonb);
drop function if exists public.uis_adim_atamalari(text, text, jsonb, text);
commit;
