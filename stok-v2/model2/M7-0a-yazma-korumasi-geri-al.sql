-- M7-0a GERİ AL (YALNIZ YEREL). M7-0a-yazma-korumasi.sql'in kurduklarını kaldırır; veri değiştirmez.
-- Not: geri alındıktan sonra 7-0a istemcisi `korumali_yaz`ı bulamaz (PGRST202) ve bugünkü PATCH / POST yoluna döner (040 yorumu).
begin;
drop trigger if exists a0_tanim_gizli_anahtar_koru on public.tanimlar;
drop function if exists public.a0_tanim_gizli_anahtar_koru();
drop function if exists public.tanim_eksik_anahtar_koru(jsonb, jsonb, text, text);
drop function if exists public.korumali_yaz(text, jsonb);
drop function if exists public.korumali_ek(jsonb, jsonb, text[]);
commit;
