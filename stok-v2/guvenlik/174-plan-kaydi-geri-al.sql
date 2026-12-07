-- 174 GERİ AL — plan kaydı tek sunucu işlemini kaldırır (174-plan-kaydi-uygula.sql'in tersi).
-- SIRA: önce istemci 1.744.222'ye (1.744.219 kodu: eski parçalı yol) dönülür ve bütün cihazlar ona geçer; SONRA bu dosya. 1.744.221 açıkken
-- bu dosya çalıştırılırsa 221 planlama ve plan geri almayı açık iletiyle durdurur (eski yola dönmez) — veri bozulmaz, yalnız iş durur.
-- Koruma da kalkar: geri alındıktan sonra eski parçalı yol (1.744.222) yeniden planlayabilir — bu yüzden ÖNCE bütün cihazlar 222'ye
-- geçer, 221 açık cihaz kalmaz (bakım penceresi).
-- Veri DEĞİŞMEZ: işlevlerin yazdığı üretim / kalem / rezervasyon satırları olağan satırlardır, yerinde kalır. pln_istek yalnız yeniden
-- gönderim sonuçlarını tutar (iş verisi değil); silinir.
begin;
-- Plan bağı koruması (kapanış 3) önce kalkar: tetikleyiciler işlevlerden önce.
drop trigger if exists pln_rez_koru on public.stok_rezervasyonlari;
drop trigger if exists pln_emir_koru on public.uretim;
drop trigger if exists pln_bag_koru on public.siparis_kalemleri;
drop trigger if exists zz_pln_recete_onay_damga on public.urunler;
drop function if exists public.pln_rez_koru();
drop function if exists public.pln_recete_onay_damga();
drop function if exists public.pln_recete_ozet(jsonb, jsonb);
drop function if exists public.pln_emir_koru();
drop function if exists public.pln_bag_koru();
drop function if exists public.pln_plan_islemi_mi();
drop function if exists public.pln_uretim_ref(jsonb);
drop function if exists public.uretim_plan_geri_al(jsonb);
drop function if exists public.uretim_planla(jsonb);
drop function if exists public.pln_plan_dogrula(jsonb, jsonb, jsonb, jsonb);
drop function if exists public.pln_rez_beklenen(text, text, jsonb, jsonb);
drop function if exists public.pln_siparis_kilitle(text[]);
drop function if exists public.pln_kalem_once_denetle(jsonb);
drop function if exists public.pln_satir_ekle(text, jsonb);
drop table if exists public.pln_istek;
commit;
