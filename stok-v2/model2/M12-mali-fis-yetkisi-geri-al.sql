-- M12 GERİ ALMA — kasa tetiğini kaldırır, b2_fis_tur_yetki'yi 186 gövdesine döndürür (186 uygula dosyası yeniden çalıştırılır), ortak karar
-- işlevini siler. Veri değişmez. İdempotent. Çalıştırma: psql -v ON_ERROR_STOP=1 -f M12-mali-fis-yetkisi-geri-al.sql (bu klasörden göreli \ir).
drop trigger if exists m12_kasa_fis_yetki on public.kas_hareket;
drop function if exists public.m12_kasa_fis_yetki();
\ir ../guvenlik/186-b2-fis-tur-yetkisi-uygula.sql
drop function if exists public.m12_mali_fis_karar(text, text, boolean);
select 'M12 geri alındı: b2 md5=' || md5(prosrc) || case when md5(prosrc) = '45338431c58e5a5ee1a74daec66f0212' then ' (186 ile aynı)' else ' (FARKLI)' end
  from pg_proc where oid = 'public.b2_fis_tur_yetki()'::regprocedure;
