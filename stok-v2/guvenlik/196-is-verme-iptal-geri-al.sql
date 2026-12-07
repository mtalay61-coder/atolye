-- 196 GERİ AL — iş verme iptali TEK SUNUCU İŞLEVİNİ kaldırır. İPTAL EDİLMİŞ ATAMA KORUMASI (KR156) KALIR.
-- SIRA: önce istemci 1.744.292'ye (iki istekli eski yol, UI düzeltmesi dahil) dönülür ve bütün cihazlar ona geçer; SONRA bu dosya.
-- 1.744.293 açıkken bu dosya çalıştırılırsa 293 iş verme iptalini açık iletiyle durdurur (eski yola dönmez) — veri bozulmaz, yalnız iptal
-- yapılamaz. Kapı (stk_ayar.min_istemci_surum) 1.744.293'e yükseltildiyse ÖNCE kapı 292'ye indirilir (ayrı karar), yoksa 292 cihazları
-- AT001 alır.
--
-- NE KALIR, NEDEN: `uis_iptal_atama_koru` tetikleyicisi ve onun okuduğu `uis_istek` defteri SİLİNMEZ. Tetikleyici, 196 ile iptal edilmiş bir
-- atamanın bayat bir cihazın teslim yazmasıyla GERİ EKLENMESİNİ reddeder (KR156; ölçüm: 196 T9 / T10 — fiş defteri yolundaki bayat teslimi ayrıca B4 KR030 reddeder, ekran N6T). İşlev kalkınca defter
-- büyümez (yeni kayıt yazan yok); tetikleyici yalnız ZATEN iptal edilmiş kimlikleri korur. 292'nin iki istekli iptali atamayı SİLER
-- (ekleme değil) — tetikleyiciye takılmaz; yeni iş verme yeni kimlikle gelir — takılmaz. Yani kalan koruma 292'nin işleyişini değiştirmez.
-- 292'nin KENDİ iptal ettiği atamalar deftere girmez: onlar için bu koruma YOKTUR (292'deki bayat cihaz riski sürer).
-- Korumayı da kaldırmak AYRI karardır: 196-is-verme-iptal-koruma-kaldir.sql (riski o dosyada).
--
-- Veri DEĞİŞMEZ: işlevin yazdığı emir güncellemeleri ve sildiği atamalar olağan kayıtlardır (silinen atama silinen_arsiv'de); geri yazılmaz.
-- Supabase SQL Editor kuralı: yalnız düz çift-dolar gövde, iç içe yok, başka yerde dolar işareti yok (bu dosyada gövde yok).
begin;
drop function if exists public.is_verme_iptal(jsonb);
drop function if exists public.uis_adim_atamalari(text, text, jsonb, text);
commit;
