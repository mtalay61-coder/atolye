-- 180 GERİ AL — cari tutar denetimini kaldırır (tetikleyici + işlevler). Veri değişmez; car_tutar_kurulum boşaltılır.
begin;
drop trigger if exists car_tutar_denetle on public.stk_fis;
drop function if exists public.car_tutar_tetik();
drop function if exists public.car_tutar_bulgu(text);
do $$ begin
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'stk_ayar' and column_name = 'car_tutar_kurulum') then
    update public.stk_ayar set car_tutar_kurulum = null where id = 'tekil';
  end if;
end $$;
commit;
