-- 186 GERİ AL — B2 tür yetkisi tetiğini kaldırır; car_hareket yazma kuralı kurulumdan önceki hâline (car_yaz'ın yedi modül kümesi) döner.
-- Veriye dokunmaz. Tekrar çalıştırılabilir.
drop trigger if exists b2_fis_tur_yetki on public.car_hareket;
drop function if exists public.b2_fis_tur_yetki();
select count(*) as kalan_tetik from pg_trigger where tgrelid = 'public.car_hareket'::regclass and tgname = 'b2_fis_tur_yetki';
