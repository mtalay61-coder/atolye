-- 199 GERİ AL — üretim silme korumasını (KR158 / KR159) ve "bu işlemde iptal" işaretini kaldırır. Veri DEĞİŞMEZ.
-- Sonrası: 199 öncesi davranış — silme yetkisi olan (Yönetici her zaman) teslimli üretimi `uretim_sil` ile fişleriyle birlikte silebilir;
-- 12'nin korumaları (KR010 yarım silme, uretim_silinen izi) aynen kalır. İstemci kuralı (1.744.433) yine ekranda engeller; sunucu
-- yalnız ekranı atlatan yolu (eski istemci, doğrudan istek) artık durdurmaz.
-- Supabase SQL Editor kuralı: bu dosyada gövde yok.
begin;
drop trigger if exists a_uretim_hareketli_silme_koru on public.uretim;
drop function if exists public.uretim_hareketli_silme_koru();
drop trigger if exists uretim_iptal_isaret on public.stk_fis;
drop trigger if exists uretim_iptal_isaret on public.stk_hareket;
drop trigger if exists uretim_iptal_isaret on public.car_hareket;
drop function if exists public.uretim_iptal_isaretle();
commit;
