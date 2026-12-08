-- 196 KORUMA KALDIR — İPTAL EDİLMİŞ ATAMA KORUMASINI (KR156) ve istek defterini kaldırır. AYRI KARAR; olağan geri alma bunu YAPMAZ.
-- Önce 196-is-verme-iptal-geri-al.sql çalışmış olmalı (işlev kalkmış, cihazlar 1.744.294'te = 283 kodu).
--
-- RİSK (ölçüldü — 196 T9 / T10): koruma kalkınca, iptal edilmiş atamayı fiş defteri DIŞINDAN (alt_yaz, bekleyen kayıt, eski yazma yolu)
-- yeniden ekleyen bir cihaz atamayı TESLİMLİ olarak geri yazar; emrin adımı "verilmedi" kalır (kayık), iş hem "dağıtılacak" hem "teslim
-- alınmış" görünür. Fiş defteri yolunda (fis_kes) bayat teslimi bugün B4 (b4_teslim_denetle, KR030) reddediyor — 292 ve 293 ekran N6T'de
-- yeni fiş, mamul, tüketim, işçilik 0; o yolda risk B4'ün kurulu kalmasına bağlıdır (B4 de kalkarsa mamul / tüketim / işçilik yazılır).
-- Korumanın kalkması bu sınıfı GERİ AÇAR; geçmiş kayıtlar düzeltilmez.
-- Ayrıca istek defteri (uis_istek) silinince sunucu tarafındaki iptal izi (kim, ne zaman, hangi atama — tarayıcı yanıttan önce kapanırsa
-- istemci günlüğüne düşmeyen iptallerin TEK izi) kaybolur. İz istenirse silmeden ÖNCE dökülür:
--   select * from public.uis_istek order by olusturma;
-- Supabase SQL Editor kuralı: yalnız düz çift-dolar gövde, iç içe yok, başka yerde dolar işareti yok (bu dosyada gövde yok).
begin;
drop trigger if exists uis_iptal_atama_koru on public.uretim_atamalari;
drop function if exists public.uis_iptal_atama_koru();
drop table if exists public.uis_istek;
commit;
