-- =====================================================================================================================
--  PİLOT R-2 — YARIM KURULUMU SIFIRLAMA (18 Aralık 2026, plan: wplan 248 §2.4). YALNIZ KULLANICI ONAYIYLA ÇALIŞTIRILIR.
-- =====================================================================================================================
--  KAPSAM: YALNIZ public şemasındaki UYGULAMA nesneleri — 42d8725b paketinin adım 2–74'te kurduğu tablolar, görünümler, diziler,
--  işlevler, türler (tetikleyiciler, politikalar, kısıtlar, dizinler tablolarla birlikte gider). Sonuç: public şeması P-0b'nin "boş"
--  tanımına döner (tablo / görünüm / dizi / işlev / tür / tetikleyici / politika 0) ve 276db505 paketi baştan kurulabilir.
--  DOKUNULMAZ: public ŞEMASININ kendisi ve hakları (nspacl), public varsayılan hakları (pg_default_acl), auth, storage, realtime,
--  extensions, graphql, vault ve öteki bütün Supabase şemaları, roller, eklentiler, olay tetikleyicileri, yayınlar, auth.users.
--  Kurulumun public varsayılan haklarına yaptığı değişiklik (rls-kimlik.sql: anon'dan tablo / dizi varsayılanı geri alındı,
--  authenticated'e verildi) GERİ ALINMAZ: Supabase'in özgün değerini bilmiyoruz (tahminle hak açmak yok); 276db505 kurulumu aynı
--  komutları yeniden uyguladığı için kurulum sonrası durum taze kurulumla aynıdır (yerelde ölçüldü; 248 §2.4).
--
--  KORUMALAR (biri tutmazsa HİÇBİR ŞEY yapılmaz; tek işlem — hata = tam geri sarma):
--   K1  -v onay=SIFIRLA (ya da DENE) verilmeli. DENE: her şeyi yapar, denetler, sonunda GERİ ALIR (proje değişmez).
--   K2  public, 42d8725b adım 74 durumuyla BİREBİR: nesne sayıları + nesne kimliği md5 + işlev tanımı md5 (r1 envanteri satır 2–4),
--       M2 kurulu / M3 kurulu değil. Eski canlı (dolu) ya da başka bir proje bu denetimi geçemez.
--   K3  İŞ VERİSİ YOK: ayar satırı dışında satırı olan tablo varsa DUR (r1 satır 6).
--   K4  public nesnesine bağlı public DIŞI nesne yok (cascade dışarı uzanamaz); yayında public tablo yok; public işlevli olay
--       tetikleyicisi yok; public'te başka role ait ya da eklenti üyesi nesne yok (r1 satır 8–10).
--   K5  SONRA: public P-0b anlamında boş; public DIŞINDAKİ her şey (şema başına nesne kimlikleri md5, roller, eklentiler, olay
--       tetikleyicileri, yayınlar, varsayılan haklar, public şema hakkı) ÖNCESİYLE AYNI — değilse geri sarılır.
--  ÇALIŞTIRMA: psql -X -v ON_ERROR_STOP=1 -v onay=DENE|SIFIRLA -f r2-sifirla-74.sql
-- =====================================================================================================================
\set ON_ERROR_STOP on
\if :{?onay}
\else
  \echo 'DUR — onay verilmedi (-v onay=DENE ya da -v onay=SIFIRLA). Hiçbir şey yapılmadı.'
  \quit
\endif
begin;
select set_config('r2.onay', :'onay', true) as onay;

create temporary table r2_dis_once on commit drop as
with n as (select oid, nspname from pg_namespace where nspname not in ('public', 'pg_toast') and nspname not like 'pg\_temp\_%' and nspname not like 'pg\_toast\_temp\_%')
select 'sema:' || n.nspname k, md5(coalesce((select string_agg(x, chr(10) order by x collate "C") from (
    select 'r:' || c.relkind::text || ':' || c.relname || ':' || pg_get_userbyid(c.relowner) || ':' || coalesce(array_to_string(c.relacl, ' '), '') x from pg_class c where c.relnamespace = n.oid
    union all select 'f:' || p.oid::regprocedure::text || ':' || md5(coalesce(p.prosrc, '')) || ':' || coalesce(array_to_string(p.proacl, ' '), '') from pg_proc p where p.pronamespace = n.oid
    union all select 't:' || t.typname from pg_type t where t.typnamespace = n.oid
    union all select 'g:' || c.relname || '.' || g.tgname || ':' || g.tgenabled::text from pg_trigger g join pg_class c on c.oid = g.tgrelid where c.relnamespace = n.oid
    union all select 'p:' || tablename || '.' || policyname from pg_policies where schemaname = n.nspname) q), '')) v from n
union all select 'roller', md5(string_agg(rolname || ':' || rolsuper::text || rolcanlogin::text || rolbypassrls::text, ',' order by rolname collate "C")) from pg_roles
union all select 'eklenti', md5(string_agg(extname || ':' || extversion || ':' || extnamespace::regnamespace::text, ',' order by extname collate "C")) from pg_extension
union all select 'olay', md5(coalesce(string_agg(evtname || ':' || evtenabled::text || ':' || evtfoid::regproc::text, ',' order by evtname collate "C"), '')) from pg_event_trigger
union all select 'yayin', md5(coalesce(string_agg(schemaname || '.' || tablename || '@' || pubname, ',' order by pubname collate "C", schemaname collate "C", tablename collate "C"), '')) from pg_publication_tables
union all select 'vars_hak', md5(coalesce(string_agg(pg_get_userbyid(defaclrole) || ':' || defaclnamespace::regnamespace::text || ':' || defaclobjtype::text || ':' || array_to_string(defaclacl, ' '), ',' order by pg_get_userbyid(defaclrole) collate "C", defaclnamespace::regnamespace::text collate "C", defaclobjtype), '')) from pg_default_acl
union all select 'public_hak', md5(coalesce(array_to_string(nspacl, ' '), '')) from pg_namespace where nspname = 'public';

do $r2$
declare
  onay text := current_setting('r2.onay');
  izinli text[] := string_to_array('degisiklik kas_ayar stk_ayar stk2_ayar stk2_donem mali_gizlilik tanimlar stk2_a3_b3a_yedek stk2_a4o_yedek stk2_a4d_yedek stk2_m9_yedek fis_sayac stk2_neden birim', ' ');
  v_tablo int; v_gorunum int; v_dizi int; v_islev int; v_kimlik_sayi int; v_kimlik text; v_islev_iz text; v_n bigint; v_t text;
  v_dis int; v_x int; r record; v_silinen int := 0;
begin
  -- K1
  if onay not in ('SIFIRLA', 'DENE') then raise exception 'DUR (K1) — onay yalnız SIFIRLA ya da DENE; hiçbir şey yapılmadı'; end if;
  -- K2
  select count(*) filter (where relkind in ('r', 'p')), count(*) filter (where relkind in ('v', 'm')), count(*) filter (where relkind = 'S')
    into v_tablo, v_gorunum, v_dizi from pg_class where relnamespace = 'public'::regnamespace;
  select count(*) into v_islev from pg_proc where pronamespace = 'public'::regnamespace;
  with kimlik as (
    select 'r:' || c.relkind::text || ':' || c.relname k from pg_class c where c.relnamespace = 'public'::regnamespace
    union all select 'f:' || p.oid::regprocedure::text from pg_proc p where p.pronamespace = 'public'::regnamespace
    union all select 't:' || t.typtype::text || ':' || t.typname from pg_type t where t.typnamespace = 'public'::regnamespace
      and t.typtype in ('e', 'd', 'r', 'm', 'b') and t.typcategory <> 'A'
    union all select 'g:' || c.relname || '.' || g.tgname from pg_trigger g join pg_class c on c.oid = g.tgrelid
      where c.relnamespace = 'public'::regnamespace and not g.tgisinternal
    union all select 'p:' || tablename || '.' || policyname from pg_policies where schemaname = 'public'
    union all select 'k:' || o.conname || '@' || coalesce(c.relname, t.typname) from pg_constraint o
      left join pg_class c on c.oid = o.conrelid left join pg_type t on t.oid = o.contypid where o.connamespace = 'public'::regnamespace)
  select count(*), md5(string_agg(k, chr(10) order by k collate "C")) into v_kimlik_sayi, v_kimlik from kimlik;
  select md5(string_agg(pg_get_functiondef(p.oid), chr(10) order by p.oid::regprocedure::text collate "C")) into v_islev_iz
    from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prokind in ('f', 'p');
  if (v_tablo, v_gorunum, v_dizi, v_islev) is distinct from (75, 35, 19, 256)
     or v_kimlik_sayi <> 1064 or v_kimlik is distinct from 'a56dfa11fdc01feeb19fcfe63f2b4023'
     or v_islev_iz is distinct from '51a4a8a88f24ffdab4542e788450ebd7'
     or to_regclass('public.stk2_ihtiyac') is null or to_regclass('public.stk2_uretim') is not null then
    raise exception 'DUR (K2) — public, 42d8725b adım 74 durumu DEĞİL (tablo/görünüm/dizi/işlev %/%/%/%, kimlik % %, işlev izi %). Hiçbir şey yapılmadı.',
      v_tablo, v_gorunum, v_dizi, v_islev, v_kimlik_sayi, v_kimlik, v_islev_iz;
  end if;
  -- K3
  for v_t in select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relname = any(izinli) loop
    execute format('select count(*) from public.%I', v_t) into v_n;
    if v_n > 0 then raise exception 'DUR (K3) — iş verisi var: public.% = % satır. Hiçbir şey yapılmadı.', v_t, v_n; end if;
  end loop;
  -- K4
  with pub as (
    select 'pg_class'::regclass sinif, oid from pg_class where relnamespace = 'public'::regnamespace
    union all select 'pg_proc'::regclass, oid from pg_proc where pronamespace = 'public'::regnamespace
    union all select 'pg_type'::regclass, oid from pg_type where typnamespace = 'public'::regnamespace)
  select count(*) into v_dis from pg_depend d join pub on pub.sinif = d.refclassid and pub.oid = d.refobjid
    cross join lateral pg_identify_object(d.classid, d.objid, d.objsubid) i
    where d.deptype in ('n', 'a') and coalesce(i.schema, case when i.identity ~ '(^| )public\.' then 'public' end) is distinct from 'public';
  if v_dis > 0 then raise exception 'DUR (K4) — public nesnesine bağlı % public DIŞI nesne var (r1 satır 8). Hiçbir şey yapılmadı.', v_dis; end if;
  select count(*) into v_x from pg_publication_tables where schemaname = 'public';
  if v_x > 0 then raise exception 'DUR (K4) — yayında % public tablo var. Hiçbir şey yapılmadı.', v_x; end if;
  select count(*) into v_x from pg_event_trigger e join pg_proc p on p.oid = e.evtfoid where p.pronamespace = 'public'::regnamespace;
  if v_x > 0 then raise exception 'DUR (K4) — public işlevli olay tetikleyicisi var. Hiçbir şey yapılmadı.'; end if;
  select (select count(*) from pg_class where relnamespace = 'public'::regnamespace and relowner <> current_user::regrole)
       + (select count(*) from pg_proc where pronamespace = 'public'::regnamespace and proowner <> current_user::regrole)
       + (select count(*) from pg_type where typnamespace = 'public'::regnamespace and typowner <> current_user::regrole)
       + (select count(*) from pg_depend d where d.deptype = 'e' and d.refclassid = 'pg_extension'::regclass and (
            (d.classid = 'pg_class'::regclass and d.objid in (select oid from pg_class where relnamespace = 'public'::regnamespace))
         or (d.classid = 'pg_proc'::regclass and d.objid in (select oid from pg_proc where pronamespace = 'public'::regnamespace))
         or (d.classid = 'pg_type'::regclass and d.objid in (select oid from pg_type where typnamespace = 'public'::regnamespace)))) into v_x;
  if v_x > 0 then raise exception 'DUR (K4) — public''te başka role ait ya da eklenti üyesi % nesne var. Hiçbir şey yapılmadı.', v_x; end if;

  -- SİLME: görünümler → tablolar → kalan diziler → işlevler → türler. cascade yalnız public içinde kalır (K4); K5 bunu ölçer.
  perform set_config('client_min_messages', 'warning', true);   -- cascade NOTICE'larını sustur (çıktı okunur kalsın)
  for r in select format('drop %s if exists public.%I cascade', case relkind when 'm' then 'materialized view' else 'view' end, relname) s
           from pg_class where relnamespace = 'public'::regnamespace and relkind in ('v', 'm') order by relname collate "C" loop
    execute r.s; v_silinen := v_silinen + 1; end loop;
  for r in select format('drop table if exists public.%I cascade', relname) s
           from pg_class where relnamespace = 'public'::regnamespace and relkind in ('r', 'p') order by relname collate "C" loop
    execute r.s; v_silinen := v_silinen + 1; end loop;
  for r in select format('drop sequence if exists public.%I cascade', relname) s
           from pg_class where relnamespace = 'public'::regnamespace and relkind = 'S' order by relname collate "C" loop
    execute r.s; v_silinen := v_silinen + 1; end loop;
  for r in select format('drop %s if exists %s cascade', case prokind when 'a' then 'aggregate' when 'p' then 'procedure' else 'function' end,
                         oid::regprocedure::text) s
           from pg_proc where pronamespace = 'public'::regnamespace order by oid::regprocedure::text collate "C" loop
    execute r.s; v_silinen := v_silinen + 1; end loop;
  for r in select format('drop %s if exists public.%I cascade', case typtype when 'd' then 'domain' else 'type' end, typname) s
           from pg_type t where typnamespace = 'public'::regnamespace and typtype in ('e', 'd', 'r', 'm', 'c', 'b') and typcategory <> 'A'
             and not exists (select 1 from pg_class c where c.oid = t.typrelid and c.relkind <> 'c') order by typname collate "C" loop
    execute r.s; v_silinen := v_silinen + 1; end loop;

  perform set_config('client_min_messages', 'notice', true);
  -- K5a public boş (P-0b tanımı)
  select (select count(*) from pg_class where relnamespace = 'public'::regnamespace)
       + (select count(*) from pg_proc where pronamespace = 'public'::regnamespace)
       + (select count(*) from pg_type where typnamespace = 'public'::regnamespace)
       + (select count(*) from pg_policies where schemaname = 'public') into v_x;
  if v_x > 0 then raise exception 'DUR (K5) — silmeden sonra public''te % nesne kaldı; geri sarıldı.', v_x; end if;
  raise notice 'R-2: % üst düzey drop komutu; public boş.', v_silinen;
end $r2$;

-- K5b public DIŞI öncesiyle aynı (yeniden hesapla, karşılaştır)
do $k5$
declare v_fark text;
begin
  with n as (select oid, nspname from pg_namespace where nspname not in ('public', 'pg_toast') and nspname not like 'pg\_temp\_%' and nspname not like 'pg\_toast\_temp\_%'),
  sonra as (
    select 'sema:' || n.nspname k, md5(coalesce((select string_agg(x, chr(10) order by x collate "C") from (
        select 'r:' || c.relkind::text || ':' || c.relname || ':' || pg_get_userbyid(c.relowner) || ':' || coalesce(array_to_string(c.relacl, ' '), '') x from pg_class c where c.relnamespace = n.oid
        union all select 'f:' || p.oid::regprocedure::text || ':' || md5(coalesce(p.prosrc, '')) || ':' || coalesce(array_to_string(p.proacl, ' '), '') from pg_proc p where p.pronamespace = n.oid
        union all select 't:' || t.typname from pg_type t where t.typnamespace = n.oid
        union all select 'g:' || c.relname || '.' || g.tgname || ':' || g.tgenabled::text from pg_trigger g join pg_class c on c.oid = g.tgrelid where c.relnamespace = n.oid
        union all select 'p:' || tablename || '.' || policyname from pg_policies where schemaname = n.nspname) q), '')) v from n
    union all select 'roller', md5(string_agg(rolname || ':' || rolsuper::text || rolcanlogin::text || rolbypassrls::text, ',' order by rolname collate "C")) from pg_roles
    union all select 'eklenti', md5(string_agg(extname || ':' || extversion || ':' || extnamespace::regnamespace::text, ',' order by extname collate "C")) from pg_extension
    union all select 'olay', md5(coalesce(string_agg(evtname || ':' || evtenabled::text || ':' || evtfoid::regproc::text, ',' order by evtname collate "C"), '')) from pg_event_trigger
    union all select 'yayin', md5(coalesce(string_agg(schemaname || '.' || tablename || '@' || pubname, ',' order by pubname collate "C", schemaname collate "C", tablename collate "C"), '')) from pg_publication_tables
    union all select 'vars_hak', md5(coalesce(string_agg(pg_get_userbyid(defaclrole) || ':' || defaclnamespace::regnamespace::text || ':' || defaclobjtype::text || ':' || array_to_string(defaclacl, ' '), ',' order by pg_get_userbyid(defaclrole) collate "C", defaclnamespace::regnamespace::text collate "C", defaclobjtype), '')) from pg_default_acl
    union all select 'public_hak', md5(coalesce(array_to_string(nspacl, ' '), '')) from pg_namespace where nspname = 'public')
  select string_agg(coalesce(o.k, s.k), ' ' order by coalesce(o.k, s.k) collate "C") into v_fark
    from r2_dis_once o full join sonra s on s.k = o.k where o.v is distinct from s.v;
  if v_fark is not null then raise exception 'DUR (K5) — public DIŞINDA değişiklik: %; geri sarıldı.', v_fark; end if;
  raise notice 'R-2: public dışı (% kalem: şemalar, roller, eklentiler, olay tetikleyicileri, yayınlar, varsayılan haklar, public şema hakkı) öncesiyle aynı.',
    (select count(*) from r2_dis_once);
  if current_setting('r2.onay') = 'DENE' then
    raise exception 'DENE — bütün denetimler geçti; işlem GERİ ALINDI, projede değişiklik YOK (uygulamak için onay=SIFIRLA).';
  end if;
end $k5$;
commit;
\echo 'R-2 TAMAM — public uygulama nesneleri silindi; Supabase şemaları / roller / haklar öncesiyle aynı. Sıradaki: R-3 (P-0b + r1).'
