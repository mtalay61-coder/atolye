-- PAKET Y DURUMU — SALT OKUR. Hiçbir şey yazmaz.
select 1 as no, 'doğrulama fonksiyonu stk_varyant_coz_k' as kontrol, case when to_regprocedure('public.stk_varyant_coz_k(jsonb)') is null then 'yok' else 'var' end as durum
union all select 2, 'fiş kesici (stk_fis_kaydet) doğrulamadan geçiyor', (select case when position('stk_varyant_coz_k(s)' in prosrc) > 0 then 'evet' else 'hayır' end from pg_proc where oid = to_regprocedure('public.stk_fis_kaydet(jsonb)'))
union all select 3, 'köprü (stk_yaz) doğrulamadan geçiyor', (select case when (length(prosrc) - length(replace(prosrc, 'stk_varyant_coz_k(s)', ''))) / length('stk_varyant_coz_k(s)') = 2 then 'evet (2 yer)' else 'hayır' end from pg_proc where oid = to_regprocedure('public.stk_yaz(jsonb)'))
union all select 4, 'varyant açma (stk_varyant_ac) doğrulamadan geçiyor', (select case when position('stk_varyant_coz_k(p)' in prosrc) > 0 then 'evet' else 'hayır' end from pg_proc where oid = to_regprocedure('public.stk_varyant_ac(jsonb)'))
union all select 5, 'doğrulama fonksiyonu yalnız sunucu içinden çağrılır (anon / authenticated çalıştıramaz)', (select case when to_regprocedure('public.stk_varyant_coz_k(jsonb)') is null then '-' when has_function_privilege('anon', 'public.stk_varyant_coz_k(jsonb)', 'execute') or has_function_privilege('authenticated', 'public.stk_varyant_coz_k(jsonb)', 'execute') then 'HAYIR — açık' else 'evet' end)
union all select 6, 'aynı üründe aynı renk ve ölçü kimliğiyle ikinci varyantı engelleyen tekil dizin (stk_varyant_tekil)', (select case when count(*) = 1 then 'var' else 'YOK' end from pg_indexes where schemaname = 'public' and indexname = 'stk_varyant_tekil')
union all select 99, 'GENEL', case when to_regprocedure('public.stk_varyant_coz_k(jsonb)') is not null
    and (select position('stk_varyant_coz_k(s)' in prosrc) > 0 from pg_proc where oid = to_regprocedure('public.stk_fis_kaydet(jsonb)'))
    and (select (length(prosrc) - length(replace(prosrc, 'stk_varyant_coz_k(s)', ''))) / length('stk_varyant_coz_k(s)') = 2 from pg_proc where oid = to_regprocedure('public.stk_yaz(jsonb)'))
    and (select position('stk_varyant_coz_k(p)' in prosrc) > 0 from pg_proc where oid = to_regprocedure('public.stk_varyant_ac(jsonb)')) then 'KURULU'
  when to_regprocedure('public.stk_varyant_coz_k(jsonb)') is null
    and (select position('stk_varyant_coz_k' in prosrc) = 0 from pg_proc where oid = to_regprocedure('public.stk_fis_kaydet(jsonb)'))
    and (select position('stk_varyant_coz_k' in prosrc) = 0 from pg_proc where oid = to_regprocedure('public.stk_yaz(jsonb)'))
    and (select position('stk_varyant_coz_k' in prosrc) = 0 from pg_proc where oid = to_regprocedure('public.stk_varyant_ac(jsonb)')) then 'KURULU DEĞİL' else 'YARIM — sonucu gönder' end
order by 1;
