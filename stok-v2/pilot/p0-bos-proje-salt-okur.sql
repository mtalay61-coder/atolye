-- =====================================================================================================================
--  PİLOT P-0 — YENİ PROJE BOŞ MU? (SALT OKUR; 18 Aralık 2026, plan: wplan stok-v2/tasarim/248-PILOT-SUPABASE-KURULUM-PLANI.md)
-- =====================================================================================================================
--  Hiçbir şey yazmaz, oluşturmaz, değiştirmez (yalnız SELECT). Pilot kurulumundan ÖNCE yeni projenin SQL Editor'ünde (ya da
--  `psql -X -At -f`) çalıştırılır. Son satır "99 GENEL" tamam = true değilse kurulum BAŞLAMAZ.
--  PROJE KİMLİĞİ SQL'den okunamaz: kimlik, panelin adres çubuğundaki / Project Settings'teki proje kimliğiyle ELLE karşılaştırılır
--  (248 P-0a). Bu sorgu ikinci korumadır: eski canlı (onlarca tablo) ve G-25 / B4 deneme projeleri (uygulama tabloları kurulu) burada
--  "dolu" çıkar. Boş ama YANLIŞ bir projeyi ayırt edemez — o yüzden P-0a elle kimlik denetimi zorunlu.
-- =====================================================================================================================
with v as (
  select
    (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind in ('r', 'p', 'v', 'm', 'S', 'f'))                                   as pub_iliski,
    (select count(*) from pg_proc p where p.pronamespace = 'public'::regnamespace)                                    as pub_islev,
    (select count(*) from pg_type t where t.typnamespace = 'public'::regnamespace and t.typtype in ('e', 'c', 'd')
      and not exists (select 1 from pg_class c where c.reltype = t.oid))                                             as pub_tur,
    (select count(*) from pg_trigger g join pg_class c on c.oid = g.tgrelid where c.relnamespace = 'public'::regnamespace) as pub_tetik,
    (select count(*) from pg_policies where schemaname = 'public')                                                    as pub_politika,
    to_regclass('auth.users') is not null                                                                             as auth_var,
    (select count(*) from pg_roles where rolname in ('anon', 'authenticated', 'service_role'))                        as rol,
    to_regprocedure('auth.jwt()') is not null and to_regprocedure('auth.uid()') is not null                           as jwt_var,
    (select count(*) from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public')        as yayin,
    (select count(*) from pg_namespace where nspname in ('guvenlik'))                                                 as uyg_sema
), s as (
  select 1 no, 'veritabanı / sürüm' ad, current_database() || ' · ' || split_part(version(), ' ', 2) deger, true tamam from v
  union all select 2, 'public tablo / görünüm / dizi (0 olmalı)', pub_iliski::text, pub_iliski = 0 from v
  union all select 3, 'public işlev (0 olmalı)', pub_islev::text, pub_islev = 0 from v
  union all select 4, 'public tür / tetikleyici / politika (0 olmalı)', pub_tur || ' / ' || pub_tetik || ' / ' || pub_politika,
                      pub_tur = 0 and pub_tetik = 0 and pub_politika = 0 from v
  union all select 5, 'uygulama şeması guvenlik (yok olmalı)', uyg_sema::text, uyg_sema = 0 from v
  union all select 6, 'Supabase rolleri anon / authenticated / service_role (3)', rol::text, rol = 3 from v
  union all select 7, 'auth.users + auth.jwt() / auth.uid() var', (auth_var and jwt_var)::text, auth_var and jwt_var from v
  union all select 8, 'Realtime yayınında public tablo (0 olmalı)', yayin::text, yayin = 0 from v
)
select no, ad, deger, tamam from s
union all
select 99, 'GENEL: ' || case when bool_and(tamam) then 'BOŞ — P-1''e geçilebilir (P-0a kimlik denetimi ELLE yapıldıysa)'
                             else 'DUR — proje boş değil ya da Supabase önkoşulu eksik; kurulum YAPILMAZ' end, '', bool_and(tamam) from s
order by no;
