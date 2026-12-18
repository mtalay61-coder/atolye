-- =====================================================================================================================
--  PİLOT P-2 — KURULUM SONRASI HAK ENVANTERİ (SALT OKUR; 18 Aralık 2026, plan: wplan 248 P-2)
-- =====================================================================================================================
--  Hiçbir şey yazmaz. public şemasındaki her nesne için uygulama rollerinin (PUBLIC, anon, authenticated, service_role) GERÇEK hakkını
--  satır satır yazar; satırlar sıralı ve kuruluma özgü değer (oid, tarih, kimlik) taşımaz → iki kurulumun çıktısı `diff` ile karşılaştırılır.
--  Beklenen: stok-v2/pilot/p2-hak-beklenen-1.744.959.txt (paket 42d8725b'nin yerel temiz kurulumundan, aynı dosyayla üretildi).
--  Neden: yerelde Supabase'in varsayılan hakları TAKLİTTİR. 959 son aday koşusunda 16-varsayilan-yetki'nin service_role varsayılanı
--  M10'un yeniden kurulumunda 9 işleve hak düşürdü; gerçek projenin varsayılanları farklıysa fark burada görünür. FARK = DUR + inceleme;
--  "beklenen" kendiliğinden güncellenmez (her fark ayrı karar).
--  MAINTAIN (18 Aralık 2026, P-3a): 'bakim' satırları; PG 16'da 'bakim|surum=pg16|MAINTAIN-hak-turu-yok', PG 17+'da rol başına sayı.
--  Beklenen: PG 16 → p2-hak-beklenen-1.744.959.txt; PG 17+ → p2-hak-beklenen-1.744.959-pg17.txt (aynı + MAINTAIN sayıları 0).
--  Çalıştırma: psql -X -At -v ON_ERROR_STOP=1 -f p2-hak-envanteri-salt-okur.sql > p2-gercek.txt ; diff p2-hak-beklenen-1.744.959.txt p2-gercek.txt
-- =====================================================================================================================
with r(rol) as (values ('anon'), ('authenticated'), ('service_role')),
islev as (
  select 'islev|' || p.oid::regprocedure::text || '|' ||
         case when p.prosecdef then 'tanimlayici' else 'cagiran' end || '|' ||
         coalesce(array_to_string(p.proconfig, ','), '-') || '|' ||
         (select string_agg(rol || '=' || case when has_function_privilege(rol, p.oid, 'execute') then 'x' else '-' end, ',' order by rol collate "C") from r) || '|' ||
         'PUBLIC=' || case when exists (select 1 from aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a where a.grantee = 0) then 'x' else '-' end s
  from pg_proc p where p.pronamespace = 'public'::regnamespace
),
iliski as (
  select 'iliski|' || c.relname || '|' || c.relkind::text || '|rls=' || case when c.relrowsecurity then 'a' else '-' end ||
         case when c.relforcerowsecurity then 'z' else '' end || '|' ||
         (select string_agg(rol || '=' ||
            case when has_table_privilege(rol, c.oid, 'select') then 'S' else '-' end ||
            case when has_table_privilege(rol, c.oid, 'insert') then 'I' else '-' end ||
            case when has_table_privilege(rol, c.oid, 'update') then 'U' else '-' end ||
            case when has_table_privilege(rol, c.oid, 'delete') then 'D' else '-' end ||
            case when has_table_privilege(rol, c.oid, 'truncate') then 'T' else '-' end ||
            case when has_table_privilege(rol, c.oid, 'references') then 'R' else '-' end ||
            case when has_table_privilege(rol, c.oid, 'trigger') then 'G' else '-' end, ',' order by rol collate "C") from r) s
  from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p', 'v', 'm', 'f')
),
dizi as (
  select 'dizi|' || c.relname || '|' ||
         (select string_agg(rol || '=' ||
            case when has_sequence_privilege(rol, c.oid, 'usage') then 'U' else '-' end ||
            case when has_sequence_privilege(rol, c.oid, 'select') then 'S' else '-' end ||
            case when has_sequence_privilege(rol, c.oid, 'update') then 'P' else '-' end, ',' order by rol collate "C") from r) s
  from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'S'
),
sutun as (  -- yalnız AÇIK sütun hakları (tablo hakkından ayrı verilenler); tablo hakkı zaten 'iliski' satırında
  select 'sutun|' || c.relname || '.' || a.attname || '|' || g.rolname || '=' || string_agg(x.privilege_type, '+' order by x.privilege_type collate "C") s
  from pg_attribute a join pg_class c on c.oid = a.attrelid
  cross join lateral aclexplode(a.attacl) x join pg_roles g on g.oid = x.grantee
  where c.relnamespace = 'public'::regnamespace and a.attnum > 0 and not a.attisdropped and a.attacl is not null
    and g.rolname in ('anon', 'authenticated', 'service_role')
  group by c.relname, a.attname, g.rolname
),
politika as (
  select 'politika|' || tablename || '|' || policyname || '|' || cmd || '|' || permissive || '|' || array_to_string(roles, ',') || '|' ||
         md5(coalesce(qual, '') || '¦' || coalesce(with_check, '')) s
  from pg_policies where schemaname = 'public'
),
varsayilan as (  -- postgres'in varsayılan hakları (global + public): yeni nesnenin doğacağı hak
  select 'varsayilan|' || coalesce(n.nspname, '(global)') || '|' || d.defaclobjtype::text || '|' ||
         coalesce((select string_agg(h, ',' order by h collate "C") from (select case when x.grantee = 0 then 'PUBLIC'
                   else (select rolname from pg_roles where oid = x.grantee) end || '=' || x.privilege_type h from aclexplode(d.defaclacl) x) q), '-') s
  from pg_default_acl d join pg_roles o on o.oid = d.defaclrole left join pg_namespace n on n.oid = d.defaclnamespace
  where o.rolname = 'postgres' and (d.defaclnamespace = 0 or n.nspname = 'public')
),
sema as (
  select 'sema|public|' || (select string_agg(rol || '=' ||
           case when has_schema_privilege(rol, 'public', 'usage') then 'U' else '-' end ||
           case when has_schema_privilege(rol, 'public', 'create') then 'C' else '-' end, ',' order by rol collate "C") from r) s
),
yayin as (
  select 'yayin|supabase_realtime|public=' || count(*) s from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public'
),
bakim as (  -- MAINTAIN (PG 17+; VACUUM / ANALYZE / REINDEX / CLUSTER / REFRESH / LOCK): 'iliski' satırının SIUDTRG'sinde yok, PG 16'da hak türü yok.
            -- aclexplode ile (has_table_privilege('maintain') PG 16'da hata verir): doğrudan hak + PUBLIC'e verilen. Uygulama rollerinde beklenen 0.
  select 'bakim|surum=' || case when current_setting('server_version_num')::int >= 170000
           then 'pg17+|' || (select string_agg(r.rol || '=' || (select count(*) from pg_class c where c.relnamespace = 'public'::regnamespace
                  and c.relkind in ('r', 'p', 'v', 'm', 'f') and exists (select 1 from aclexplode(c.relacl) x where x.privilege_type = 'MAINTAIN'
                  and (x.grantee = 0 or x.grantee = r.rol::regrole))), ',' order by r.rol collate "C") from r)
           else 'pg16|MAINTAIN-hak-turu-yok' end s
  union all  -- PG 17+: MAINTAIN'i olan her ilişki ayrı satır (hangi rol)
  select 'bakim|' || c.relname || '|' || string_agg(coalesce(g.rolname, 'PUBLIC'), ',' order by coalesce(g.rolname, 'PUBLIC') collate "C")
  from pg_class c cross join lateral aclexplode(c.relacl) x left join pg_roles g on g.oid = x.grantee
  where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p', 'v', 'm', 'f') and x.privilege_type = 'MAINTAIN'
    and (x.grantee = 0 or g.rolname in ('anon', 'authenticated', 'service_role'))
  group by c.relname
),
ozet as (
  select 'ozet|islev_parmak_izi|' || md5(string_agg(md5(pg_get_functiondef(oid)), '' order by oid::regprocedure::text collate "C")) s
    from pg_proc where pronamespace = 'public'::regnamespace and prokind = 'f'
  union all select 'ozet|sayilar|islev=' || (select count(*) from pg_proc where pronamespace = 'public'::regnamespace and prokind = 'f')
    || ',tablo=' || count(*) filter (where relkind = 'r') || ',gorunum=' || count(*) filter (where relkind = 'v')
    from pg_class where relnamespace = 'public'::regnamespace
)
select s from (select s from islev union all select s from iliski union all select s from dizi union all select s from sutun
  union all select s from politika union all select s from varsayilan union all select s from sema union all select s from yayin union all select s from bakim
  union all select s from ozet) t
order by s collate "C";
