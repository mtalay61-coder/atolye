-- =====================================================================================================================
--  73-y-geri-al.sql — PAKET Y: STOK YAZMA YOLLARINDA KİMLİK DOĞRULAMASI (28 Kasım)
--  GERİ ALMA (AYRI ONAYLA): üç yazma yolu önceki çağrıya döner, doğrulama fonksiyonu kalkar.
--  VERİYE DOKUNMAZ: bu arada yazılan hareketler, varyantlar ve kimlik bağları yerinde kalır. Paket Ö ve V korumaları yerinde kalır.
--  Supabase SQL Editor'e TAMAMI yapıştırılır; tek blok, ya hep ya hiç. Beklenmeyen durumda hiçbir şey değişmez ve açık hata verir.
-- =====================================================================================================================
do $$
declare
  tanim text; n int;
begin
  if current_user <> 'postgres' and not (select rolsuper from pg_roles where rolname = current_user) then
    raise exception 'Paket Y postgres rolüyle çalıştırılmalı (şu an: %). Hiçbir şey değişmedi.', current_user;
  end if;
  if to_regprocedure('public.rct_varyant_coz(jsonb)') is not null then
    raise exception 'Paket R (reçete) kurulu: önce o geri alınmalı (78-r-geri-al.sql). Hiçbir şey değişmedi.';
  end if;
  tanim := pg_get_functiondef(to_regprocedure('public.stk_fis_kaydet(jsonb)'));
  n := (length(tanim) - length(replace(tanim, 'public.stk_varyant_coz_k(s)', ''))) / length('public.stk_varyant_coz_k(s)');
  if n = 0 and (length(tanim) - length(replace(tanim, 'public.stk_varyant_coz(s ->> ''urunId'', s ->> ''renkId'', s ->> ''renk'', s ->> ''olcuId'', coalesce(s ->> ''olcu'', s ->> ''beden''))', ''))) / length('public.stk_varyant_coz(s ->> ''urunId'', s ->> ''renkId'', s ->> ''renk'', s ->> ''olcuId'', coalesce(s ->> ''olcu'', s ->> ''beden''))') = 1 then
    null;   -- zaten bu hâlde
  elsif n <> 1 then
    raise exception 'stk_fis_kaydet(jsonb) beklenen biçimde değil (% yer, beklenen 1). Hiçbir şey değişmedi — sonucu gönderin.', n;
  else
    execute replace(tanim, 'public.stk_varyant_coz_k(s)', 'public.stk_varyant_coz(s ->> ''urunId'', s ->> ''renkId'', s ->> ''renk'', s ->> ''olcuId'', coalesce(s ->> ''olcu'', s ->> ''beden''))');
  end if;
  tanim := pg_get_functiondef(to_regprocedure('public.stk_yaz(jsonb)'));
  n := (length(tanim) - length(replace(tanim, 'public.stk_varyant_coz_k(s)', ''))) / length('public.stk_varyant_coz_k(s)');
  if n = 0 and (length(tanim) - length(replace(tanim, 'public.stk_varyant_coz(s ->> ''urunId'', s ->> ''renkId'', s ->> ''renk'', s ->> ''olcuId'', coalesce(s ->> ''olcu'', s ->> ''beden''))', ''))) / length('public.stk_varyant_coz(s ->> ''urunId'', s ->> ''renkId'', s ->> ''renk'', s ->> ''olcuId'', coalesce(s ->> ''olcu'', s ->> ''beden''))') = 2 then
    null;   -- zaten bu hâlde
  elsif n <> 2 then
    raise exception 'stk_yaz(jsonb) beklenen biçimde değil (% yer, beklenen 2). Hiçbir şey değişmedi — sonucu gönderin.', n;
  else
    execute replace(tanim, 'public.stk_varyant_coz_k(s)', 'public.stk_varyant_coz(s ->> ''urunId'', s ->> ''renkId'', s ->> ''renk'', s ->> ''olcuId'', coalesce(s ->> ''olcu'', s ->> ''beden''))');
  end if;
  tanim := pg_get_functiondef(to_regprocedure('public.stk_varyant_ac(jsonb)'));
  n := (length(tanim) - length(replace(tanim, 'public.stk_varyant_coz_k(p)', ''))) / length('public.stk_varyant_coz_k(p)');
  if n = 0 and (length(tanim) - length(replace(tanim, 'public.stk_varyant_coz(p ->> ''urunId'', p ->> ''renkId'', p ->> ''renk'', p ->> ''olcuId'', coalesce(p ->> ''olcu'', p ->> ''beden''))', ''))) / length('public.stk_varyant_coz(p ->> ''urunId'', p ->> ''renkId'', p ->> ''renk'', p ->> ''olcuId'', coalesce(p ->> ''olcu'', p ->> ''beden''))') = 1 then
    null;   -- zaten bu hâlde
  elsif n <> 1 then
    raise exception 'stk_varyant_ac(jsonb) beklenen biçimde değil (% yer, beklenen 1). Hiçbir şey değişmedi — sonucu gönderin.', n;
  else
    execute replace(tanim, 'public.stk_varyant_coz_k(p)', 'public.stk_varyant_coz(p ->> ''urunId'', p ->> ''renkId'', p ->> ''renk'', p ->> ''olcuId'', coalesce(p ->> ''olcu'', p ->> ''beden''))');
  end if;
  drop function if exists public.stk_varyant_coz_k(jsonb);
end $$;
select 1 as no, 'doğrulama fonksiyonu stk_varyant_coz_k' as kontrol, case when to_regprocedure('public.stk_varyant_coz_k(jsonb)') is null then 'yok' else 'var' end as durum
union all select 2, 'fiş kesici (stk_fis_kaydet) doğrulamadan geçiyor', (select case when position('stk_varyant_coz_k(s)' in prosrc) > 0 then 'evet' when position('rct_varyant_coz(s)' in prosrc) > 0 then 'evet (Paket R sarmalayıcısı üzerinden)' else 'hayır' end from pg_proc where oid = to_regprocedure('public.stk_fis_kaydet(jsonb)'))
union all select 3, 'köprü (stk_yaz) doğrulamadan geçiyor', (select case when (length(prosrc) - length(replace(prosrc, 'stk_varyant_coz_k(s)', ''))) / length('stk_varyant_coz_k(s)') = 2 then 'evet (2 yer)' when (length(prosrc) - length(replace(prosrc, 'rct_varyant_coz(s)', ''))) / length('rct_varyant_coz(s)') = 2 then 'evet (2 yer, Paket R sarmalayıcısı üzerinden)' else 'hayır' end from pg_proc where oid = to_regprocedure('public.stk_yaz(jsonb)'))
union all select 4, 'varyant açma (stk_varyant_ac) doğrulamadan geçiyor', (select case when position('stk_varyant_coz_k(p)' in prosrc) > 0 then 'evet' else 'hayır' end from pg_proc where oid = to_regprocedure('public.stk_varyant_ac(jsonb)'))
union all select 5, 'doğrulama fonksiyonu yalnız sunucu içinden çağrılır (anon / authenticated çalıştıramaz)', (select case when to_regprocedure('public.stk_varyant_coz_k(jsonb)') is null then '-' when has_function_privilege('anon', 'public.stk_varyant_coz_k(jsonb)', 'execute') or has_function_privilege('authenticated', 'public.stk_varyant_coz_k(jsonb)', 'execute') then 'HAYIR — açık' else 'evet' end)
union all select 6, 'aynı üründe aynı renk ve ölçü kimliğiyle ikinci varyantı engelleyen tekil dizin (stk_varyant_tekil)', (select case when count(*) = 1 then 'var' else 'YOK' end from pg_indexes where schemaname = 'public' and indexname = 'stk_varyant_tekil')
union all select 7, 'yer tutucu adlı renk / ölçü kaydı kimlik sayılmıyor (KR077 son güvence dahil)', (select case when to_regprocedure('public.stk_varyant_coz_k(jsonb)') is null then '-' when position('KR077' in prosrc) > 0 then 'evet' else 'HAYIR — eski sürüm' end from pg_proc where oid = to_regprocedure('public.stk_varyant_coz_k(jsonb)'))
union all select 99, 'GENEL', case when to_regprocedure('public.stk_varyant_coz_k(jsonb)') is not null
    and (select position('stk_varyant_coz_k(s)' in prosrc) > 0 or position('rct_varyant_coz(s)' in prosrc) > 0 from pg_proc where oid = to_regprocedure('public.stk_fis_kaydet(jsonb)'))
    and (select (length(prosrc) - length(replace(prosrc, 'stk_varyant_coz_k(s)', ''))) / length('stk_varyant_coz_k(s)') = 2 or (length(prosrc) - length(replace(prosrc, 'rct_varyant_coz(s)', ''))) / length('rct_varyant_coz(s)') = 2 from pg_proc where oid = to_regprocedure('public.stk_yaz(jsonb)'))
    and (select position('stk_varyant_coz_k(p)' in prosrc) > 0 from pg_proc where oid = to_regprocedure('public.stk_varyant_ac(jsonb)')) then 'KURULU'
  when to_regprocedure('public.stk_varyant_coz_k(jsonb)') is null
    and (select position('stk_varyant_coz_k' in prosrc) = 0 and position('rct_varyant_coz' in prosrc) = 0 from pg_proc where oid = to_regprocedure('public.stk_fis_kaydet(jsonb)'))
    and (select position('stk_varyant_coz_k' in prosrc) = 0 and position('rct_varyant_coz' in prosrc) = 0 from pg_proc where oid = to_regprocedure('public.stk_yaz(jsonb)'))
    and (select position('stk_varyant_coz_k' in prosrc) = 0 from pg_proc where oid = to_regprocedure('public.stk_varyant_ac(jsonb)')) then 'KURULU DEĞİL' else 'YARIM — sonucu gönder' end
order by 1;
