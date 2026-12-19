-- M14 BAKIM YAZMA ENGELİNİ KALDIR (19 Aralık 2026) — YALNIZ YEREL. M14 yeniden kurulup hak okuması temiz çıktıktan SONRA çalıştırılır.
-- Yalnız engel konmadan önce VAR olan hakları (m14_bakim_engeli tablosu) geri verir; sonra kayıt tablosunu kaldırır. M14 kurulu değilse durur
-- (engel M14'süz aralığın tamamını kapsamalı).
do $$
declare r record;
begin
  if to_regclass('public.m14_bakim_engeli') is null then
    raise notice 'M14 bakım engeli kaydı yok — yapılacak bir şey yok.';
    return;
  end if;
  if to_regprocedure('public.cop_yaz(jsonb)') is null or to_regprocedure('public.cop_sil(jsonb)') is null then
    raise exception 'M14 kurulu değil (cop_yaz / cop_sil yok) — engel KALDIRILMADI. Önce M14-cop-yazma.sql.' using errcode = '55000';
  end if;
  for r in select * from public.m14_bakim_engeli order by nesne loop
    if r.tur = 'tablo' then execute format('grant %s on %s to authenticated', r.hak, r.nesne);
    else execute format('grant execute on function %s to authenticated', r.nesne); end if;
  end loop;
  drop table public.m14_bakim_engeli;
end $$;
