-- 174 GERİ AL — plan kaydı tek sunucu işlemini kaldırır (174-plan-kaydi-uygula.sql'in tersi).
-- SIRA: önce istemci 1.744.196'ya (1.744.193 kodu: eski parçalı yol) dönülür ve bütün cihazlar ona geçer; SONRA bu dosya. 1.744.195 açıkken
-- bu dosya çalıştırılırsa 195 planlama ve plan geri almayı açık iletiyle durdurur (eski yola dönmez) — veri bozulmaz, yalnız iş durur.
-- Veri DEĞİŞMEZ: işlevlerin yazdığı üretim / kalem / rezervasyon satırları olağan satırlardır, yerinde kalır. pln_istek yalnız yeniden
-- gönderim sonuçlarını tutar (iş verisi değil); silinir.
begin;
drop function if exists public.uretim_plan_geri_al(jsonb);
drop function if exists public.uretim_planla(jsonb);
drop function if exists public.pln_siparis_kilitle(text[]);
drop function if exists public.pln_kalem_once_denetle(jsonb);
drop function if exists public.pln_satir_ekle(text, jsonb);
drop table if exists public.pln_istek;
commit;
