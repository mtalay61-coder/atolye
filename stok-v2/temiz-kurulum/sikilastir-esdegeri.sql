-- TEMİZ KURULUM: 2-sikilastir.sql'in (canlıda 4 Kasım) ERP kısmının KİLİTSİZ eşleniği. Yalnız temiz kurulum zincirinde (kur.sh) çalışır.
-- Neden ayrı dosya: 2-sikilastir canlının 3 Kasım fonksiyon listesine KİLİTLİ (listede olup tabanda olmayan fonksiyonda HİÇBİR ŞEY yapmadan
-- durur; zincirde site_pb / guncelleme_yaz yok → durdu, 17 Aralık ölçümü). Zincir sonunda anon'un çalıştırabildiği public fonksiyon 55 idi;
-- canlıda 2-sikilastir sonrası yalnız 8 site fonksiyonu + yonetici_mi (storage politikası). Portal kapalı (K-T5) → site fonksiyonu yok.
-- Yaptığı (tek işlem; sonda doğrulanır, tutmazsa hepsi geri alınır):
--   1) anon'un çalıştırabildiği her public fonksiyon (yonetici_mi dışında): bugün authenticated / service_role çalıştırabiliyorsa onlara
--      AÇIKÇA verilir, sonra PUBLIC ve anon'dan alınır (2-sikilastir madde 1 ile aynı kural).
--   2) search_path'i sabit olmayan public fonksiyonlara `public, extensions, pg_temp` (2-sikilastir madde 2 ile aynı değer).
-- 2-sikilastir'in yedek tablosu (guvenlik.yedek) burada YOK: temiz kurulumda geri dönülecek önceki hâl yok; geri dönüş = zinciri bu adım
-- olmadan yeniden kurmak.
begin;
do $$
declare
  f record;
  v_auth_once text;
  v_srv_once text;
  v_auth_sonra text;
  v_srv_sonra text;
  v_anon text;
  v_yol int;
begin
  select string_agg(p.oid::regprocedure::text, ',' order by p.oid::regprocedure::text) filter (where has_function_privilege('authenticated', p.oid, 'execute')),
         string_agg(p.oid::regprocedure::text, ',' order by p.oid::regprocedure::text) filter (where has_function_privilege('service_role', p.oid, 'execute'))
    into v_auth_once, v_srv_once from pg_proc p where p.pronamespace = 'public'::regnamespace;
  for f in select p.oid, p.oid::regprocedure::text ad from pg_proc p
           where p.pronamespace = 'public'::regnamespace and has_function_privilege('anon', p.oid, 'execute') and p.proname <> 'yonetici_mi' loop
    if has_function_privilege('authenticated', f.oid, 'execute') then execute format('grant execute on function %s to authenticated', f.ad); end if;
    if has_function_privilege('service_role', f.oid, 'execute') then execute format('grant execute on function %s to service_role', f.ad); end if;
    execute format('revoke execute on function %s from public', f.ad);
    execute format('revoke execute on function %s from anon', f.ad);
  end loop;
  for f in select p.oid::regprocedure::text ad from pg_proc p
           where p.pronamespace = 'public'::regnamespace and p.prokind = 'f'
             and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%') loop
    execute format('alter function %s set search_path = public, extensions, pg_temp', f.ad);
  end loop;
  -- Doğrulama
  select string_agg(p.oid::regprocedure::text, ',' order by p.oid::regprocedure::text) filter (where has_function_privilege('authenticated', p.oid, 'execute')),
         string_agg(p.oid::regprocedure::text, ',' order by p.oid::regprocedure::text) filter (where has_function_privilege('service_role', p.oid, 'execute')),
         string_agg(p.proname, ',' order by p.proname) filter (where has_function_privilege('anon', p.oid, 'execute')),
         count(*) filter (where p.prokind = 'f' and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%'))
    into v_auth_sonra, v_srv_sonra, v_anon, v_yol from pg_proc p where p.pronamespace = 'public'::regnamespace;
  if v_auth_sonra is distinct from v_auth_once or v_srv_sonra is distinct from v_srv_once then
    raise exception 'Sıkılaştırma eşleniği: authenticated / service_role çalıştırma kümesi değişti — geri alındı';
  end if;
  if coalesce(v_anon, '') not in ('', 'yonetici_mi') then raise exception 'Sıkılaştırma eşleniği: anon hâlâ çalıştırabiliyor: % — geri alındı', v_anon; end if;
  if v_yol <> 0 then raise exception 'Sıkılaştırma eşleniği: % fonksiyonda search_path sabit değil — geri alındı', v_yol; end if;
end $$;
commit;
