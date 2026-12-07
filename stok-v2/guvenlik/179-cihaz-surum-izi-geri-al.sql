-- 179 GERİ AL — cihaz sürüm izi tetikleyicilerini ve işlevi kaldırır. İz tablosu (stk_cihaz_surum) BIRAKILIR (bilgi; silmek isterseniz
-- ayrıca: drop table public.stk_cihaz_surum). Başka hiçbir veri değişmez.
set client_min_messages = warning;
begin;
do $$
declare t regclass;
begin
  for t in select distinct tgrelid::regclass from pg_trigger where tgname = 'stk_cihaz_iz' and not tgisinternal loop
    execute format('drop trigger if exists stk_cihaz_iz on %s', t);
  end loop;
end $$;
drop function if exists public.stk_cihaz_iz_tetik();
commit;
