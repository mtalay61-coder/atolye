-- M14 GERİ ALMA — çöp yazma işlevi, yayın tetikleri ve niyet tablosu kaldırılır; cop'ta authenticated'ın INSERT / UPDATE hakkı M14 öncesi
-- hâline döner (tablo düzeyi; M14 öncesi ACL: authenticated=awdDxt). İdempotent. Yayınlanmış çöp kayıtları (cop satırları) KALIR.
-- DİKKAT: yayınlanmamış niyetler (kaynağı henüz silinmemiş çöp kayıtları) cop_niyet ile birlikte gider — geri almadan önce sayısına bakın:
--   select count(*) from public.cop_niyet where yayin is null;
-- M14 öncesi istemci (≤ 964) çöpü yine PostgREST upsert'iyle yazar ve 42501 alır (249 §10.4) — geri alma bu bulguyu geri getirir.

do $$
declare t text;
begin
  foreach t in array array['urunler', 'cariler', 'siparisler', 'uretim', 'lst_kayit'] loop
    execute format('drop trigger if exists m14_cop_yayinla on public.%I', t);
  end loop;
end $$;
drop function if exists public.cop_yaz(jsonb);
drop function if exists public.m14_cop_yayinla();
drop function if exists public.m14__yayinla(text);
drop function if exists public.m14__kanit(text, text);
drop function if exists public.m14__kaynak(jsonb);
drop function if exists public.m14__tur(text);
drop table if exists public.cop_niyet;
grant insert, update on public.cop to authenticated;
