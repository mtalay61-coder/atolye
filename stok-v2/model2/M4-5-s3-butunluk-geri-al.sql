-- M4-5 GERİ AL — M4-5-s3-butunluk.sql'in kurduğu her şeyi kaldırır (YALNIZ YEREL). Mevcut hiçbir gövde değiştirilmediği için geri yazılacak
-- gövde yoktur. VERİ KAYBI KORUMASI: bağ, iade bağı ya da grup isteği kaydı varsa dosya HİÇBİR ŞEY DEĞİŞTİRMEDEN durur ve sayar.
-- Sonunda stk2 işlev parmak izi M4-4 kurulumundakiyle aynı olmalı; değilse tüm dosya geri döner.

begin;

do $$
declare
  v_liste text[] := '{}';
  v_sayi bigint;
  r record;
  v_iz text;
begin
  if to_regclass('public.stk2_s3_bag') is null then
    raise exception 'M4-5 kurulu değil (stk2_s3_bag yok) — geri alınacak bir şey yok';
  end if;
  for r in select * from (values
      ('mali–stok bağı', 'select count(*) from public.stk2_s3_bag'),
      ('iade bağı', 'select count(*) from public.stk2_s3_iade_bag'),
      ('grup isteği', 'select count(*) from public.stk2_s3_grup_istek')) t(ad, sql) loop
    execute r.sql into v_sayi;
    if v_sayi > 0 then v_liste := v_liste || format('%s %s', r.ad, v_sayi); end if;
  end loop;
  if cardinality(v_liste) > 0 then
    raise exception 'M4-5 geri alınamaz: kayıtlar var (%) — hiçbir şey değişmedi', array_to_string(v_liste, ', ');
  end if;

  drop trigger stk2_s3_hareket_koru on public.stk2_hareket;
  drop view public.stk2_s3_denetim_v;
  drop table public.stk2_s3_bag;
  drop table public.stk2_s3_iade_bag;
  drop table public.stk2_s3_grup_istek;
  for r in select p.oid::regprocedure::text t from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname like 'stk2\_s3\_%' loop
    execute format('drop function %s', r.t);
  end loop;

  select md5(string_agg(pg_get_functiondef(p.oid), chr(10) order by p.oid::regprocedure::text collate "C")) into v_iz
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'stk2%';
  if v_iz is distinct from '0804273908275a4a110e88861a2697e9' then
    raise exception 'M4-5 geri al: stk2 işlevleri M4-4 hâline dönmedi (parmak izi %) — hiçbir şey değişmedi', v_iz;
  end if;
end $$;

commit;
