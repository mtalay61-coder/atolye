D=$1
psql -X -d $D -Atc "select p.proname||'('||pg_get_function_identity_arguments(p.oid)||')|'||md5(pg_get_functiondef(p.oid))||'|'||coalesce(p.proacl::text,'-') from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' order by 1"
psql -X -d $D -Atc "select c.relname||'|'||coalesce(c.relacl::text,'-') from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind in ('r','v') order by 1"
psql -X -d $D -Atc "select table_name||'.'||column_name||'|'||grantee||'|'||privilege_type x from information_schema.column_privileges where table_schema='public' and grantee in ('authenticated','anon') order by 1" | md5sum
psql -X -d $D -Atc "select conname, pg_get_constraintdef(oid) from pg_constraint where conname='mali_gizlilik_tablo_check'"
psql -X -d $D -Atc "select tablo, etkin from mali_gizlilik order by 1"
psql -X -d $D -Atc "select polrelid::regclass||'|'||polname||'|'||polcmd::text||'|'||polroles::regrole[]::text||'|'||coalesce(pg_get_expr(polqual,polrelid),'-') from pg_policy order by 1"
psql -X -d $D -Atc "select tgrelid::regclass||'|'||tgname||'|'||tgenabled::text from pg_trigger where not tgisinternal order by 1"
