-- 203 — SALT OKUR. Canlı fonksiyon ve tetikleyici gövdelerinin grup parmak izi (denetim 467, 10 Aralık).
-- Neden: yerel denetim kopyasında tetikleyici/dizin/kısıt/politika parmak izleri canlıyla aynı çıktı, ama işlev parmak izi
-- (pg_get_functiondef ile) farklıydı; PG16/17 gösterim farkı mı gövde farkı mı belli değil. Bu sorgu prosrc'yi (CR atılarak)
-- özetler: sürümden bağımsız. Sonuç yerel den467 çıktısıyla grup grup karşılaştırılır. Hiçbir şey yazmaz.
select 'f' tur, left(p.proname, 2) grup, count(*)::int adet,
       left(md5(string_agg(p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')' || md5(replace(p.prosrc, chr(13), '')), ',' order by p.proname, pg_get_function_identity_arguments(p.oid))), 10) ozet
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.prokind = 'f'
 group by 2
union all
select 't', left(c.relname, 2), count(*)::int,
       left(md5(string_agg(c.relname || '.' || t.tgname || ':' || t.tgenabled::text, ',' order by c.relname, t.tgname)), 10)
  from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_namespace n on n.oid = c.relnamespace
 where n.nspname = 'public' and not t.tgisinternal
 group by 2
order by 1, 2;
