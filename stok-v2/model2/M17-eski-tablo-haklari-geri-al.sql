-- M17 GERİ ALMA (19 Aralık 2026) — YALNIZ YEREL. `m17_eski_tablo_hak` kaydındaki (M17 kurulmadan önce VAR olan) anon / authenticated tablo
-- haklarını eski_gorevler / eski_modeller'e geri verir; kayıt tablosunu kaldırır. Kayıt yoksa hiçbir şey yapmaz (M17 kurulmamış).
do $$
declare r record;
begin
  if to_regclass('public.m17_eski_tablo_hak') is null then
    raise notice 'M17 kaydı yok — yapılacak bir şey yok.';
    return;
  end if;
  for r in select * from public.m17_eski_tablo_hak order by tablo, rol, hak loop
    execute format('grant %s on %s to %I', r.hak, r.tablo, r.rol);
  end loop;
  drop table public.m17_eski_tablo_hak;
end $$;
