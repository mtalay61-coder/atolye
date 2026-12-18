-- =====================================================================================================================
--  PİLOT P-3a — BEKLENEN HAK TABLOSUNDAN FAZLA HAKLARI DAR GERİ ALMA (18 Aralık 2026; plan wplan 248 §2.5). YALNIZ KULLANICI ONAYIYLA.
-- =====================================================================================================================
--  NEDEN: pilot P-3 hak envanteri (276db505 kurulumu, PG 17.12) beklenen tablodan (p2-hak-beklenen-1.744.959.txt; yerel PG 16 kurulumu)
--  şu FAZLA hakları gösterdi (yerel PG 17.12 öykünmesinde birebir yeniden üretildi):
--   · 72 public ilişkide service_role'e TRUNCATE / REFERENCES / TRIGGER, PG 17'de ayrıca MAINTAIN;
--   · 25 public ilişkide authenticated'e MAINTAIN (PG 17'de `grant all` MAINTAIN'i de kapsar; beklenen tablo PG 16'da üretildi, o hak türü yoktu);
--   · postgres'in public varsayılan tablo haklarında aynı fazlalar (bundan sonra postgres'in public'te açacağı tablolara geçerdi).
--  Kaynak (çıkarım, ölçülmedi): Supabase'in proje varsayılan hakları (pilot R-1 satır 12: service_role=Dxtm) + PG 17 MAINTAIN.
--
--  KAPSAM — YALNIZ bunlar geri alınır (HEDEF):
--   A) public şemasında, sahibi postgres olan ilişkilerin (tablo / görünüm / gerçekleşmiş görünüm / bölümlü / yabancı tablo) DOĞRUDAN
--      haklarından (relacl), vereni postgres olan: service_role → TRUNCATE, REFERENCES, TRIGGER, MAINTAIN;  authenticated → MAINTAIN.
--   B) `ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public` tablo kaydından aynı haklar.
--  PG 16'da MAINTAIN hak türü yok: betik sunucu sürümünü okur (server_version_num < 170000 → MAINTAIN hedef dışı, komutta geçmez).
--  DOKUNULMAZ: SELECT / INSERT / UPDATE / DELETE (hiçbir rolde), authenticated'in beklenen TRUNCATE / REFERENCES / TRIGGER'ı, anon, PUBLIC,
--  diziler, işlevler, sütun hakları, politikalar, public şema hakkı, global varsayılan haklar, postgres'in kendi kayıtları, başka rollerin
--  (supabase_admin …) varsayılan kayıtları, public dışındaki bütün şemalar (auth, storage, … , pg_catalog), roller, veri. Yeni nesne EKLENMEZ.
--
--  KORUMALAR (biri tutmazsa HİÇBİR ŞEY değişmez; tek işlem — hata = tam geri sarma):
--   K1 -v onay=DENE ya da UYGULA. DENE her şeyi yapar, denetler, HEDEF listesini ve izini yazar, sonunda GERİ ALIR.
--      UYGULA ayrıca -v hedef_iz=<DENE'nin yazdığı iz> ister: uygulanan küme, gösterilen kümeyle birebir aynı olmak zorunda.
--   K2 oturum rolü postgres; public = 276db505 kurulumu (işlev parmak izi 7c26f4b1f160d026a42181b4c8f5e391, 649 işlev, 140 tablo, 78 görünüm);
--      HEDEF boş değil ve her hedef hakkın vereni postgres (başka verenin hakkı bu rolle geri alınamaz → DUR).
--   K3 SONRA: (a) public hak kümesi (ilişki / sütun / dizi / işlev / public şema / public ve global varsayılan; rol, hak, veren) =
--      ÖNCE − HEDEF, BİREBİR: hiçbir hak AÇILMADI, hedef dışı hiçbir hak gitmedi; (b) etkin SELECT / INSERT / UPDATE / DELETE sayıları
--      (anon / authenticated / service_role) aynı; (c) işlev tanımları, politikalar, public tablo verisi (satır md5) aynı;
--      (d) public dışı her şey (şema başına nesne / hak / tetikleyici / politika md5'i, roller, eklentiler, olay tetikleyicileri, yayınlar,
--      başka rollerin varsayılan hakları) aynı; (e) HEDEF türünden hak kalmadı.
--  ÇALIŞTIRMA:  psql -X -v ON_ERROR_STOP=1 -v onay=DENE -f p3-fazla-hak-daralt.sql
--               psql -X -v ON_ERROR_STOP=1 -v onay=UYGULA -v hedef_iz=<iz> -f p3-fazla-hak-daralt.sql
--  GERİ ALMA:   p3-fazla-hak-daralt-geri-al.sql (yerel öykünmenin HEDEF listesi gömülü; yalnız iz eşleşirse çalışır).
-- =====================================================================================================================
\set ON_ERROR_STOP on
\if :{?onay}
\else
  \echo 'DUR — onay verilmedi (-v onay=DENE ya da -v onay=UYGULA -v hedef_iz=...). Hiçbir şey yapılmadı.'
  \quit
\endif
\if :{?hedef_iz}
\else
  \set hedef_iz '-'
\endif
begin;
select set_config('p3a.onay', :'onay', true) as onay, set_config('p3a.hedef_iz', :'hedef_iz', true) as hedef_iz;
set local client_min_messages = notice;

-- ── Anlık görüntü tanımları (geçici; oturum / işlem sonunda düşer, kalıcı nesne eklemez) ─────────────────────────────────
-- hak: public'teki HER doğrudan hak satırı (rol, hak, veren). Önce / sonra kümesi bundan; HEDEF de bunun alt kümesi.
create temporary view p3a_hak as
  select 'iliski:' || c.relname k, coalesce(pg_get_userbyid(nullif(a.grantee, 0)), 'PUBLIC') rol, a.privilege_type hak, pg_get_userbyid(a.grantor) veren
    from pg_class c cross join lateral aclexplode(c.relacl) a where c.relnamespace = 'public'::regnamespace
  union all select 'sutun:' || c.relname || '.' || t.attname, coalesce(pg_get_userbyid(nullif(a.grantee, 0)), 'PUBLIC'), a.privilege_type, pg_get_userbyid(a.grantor)
    from pg_attribute t join pg_class c on c.oid = t.attrelid cross join lateral aclexplode(t.attacl) a where c.relnamespace = 'public'::regnamespace
  union all select 'islev:' || p.oid::regprocedure::text, coalesce(pg_get_userbyid(nullif(a.grantee, 0)), 'PUBLIC'), a.privilege_type, pg_get_userbyid(a.grantor)
    from pg_proc p cross join lateral aclexplode(p.proacl) a where p.pronamespace = 'public'::regnamespace
  union all select 'sema:public', coalesce(pg_get_userbyid(nullif(a.grantee, 0)), 'PUBLIC'), a.privilege_type, pg_get_userbyid(a.grantor)
    from pg_namespace n cross join lateral aclexplode(n.nspacl) a where n.nspname = 'public'
  union all select 'varsayilan:' || pg_get_userbyid(d.defaclrole) || ':' || case when d.defaclnamespace = 0 then '(global)' else d.defaclnamespace::regnamespace::text end
                   || ':' || d.defaclobjtype::text, coalesce(pg_get_userbyid(nullif(a.grantee, 0)), 'PUBLIC'), a.privilege_type, pg_get_userbyid(a.grantor)
    from pg_default_acl d cross join lateral aclexplode(d.defaclacl) a where d.defaclnamespace in (0, 'public'::regnamespace);

-- dis: public dışı her şey + public'in hak dışı tanımları (işlev gövdesi, politika) — md5 kalemleri
create temporary view p3a_dis as
  with n as (select oid, nspname from pg_namespace where nspname not in ('public', 'pg_toast') and nspname not like 'pg\_temp\_%' and nspname not like 'pg\_toast\_temp\_%')
  select 'sema:' || n.nspname k, md5(coalesce((select string_agg(x, chr(10) order by x collate "C") from (
      select 'r:' || c.relkind::text || ':' || c.relname || ':' || pg_get_userbyid(c.relowner) || ':' || coalesce(array_to_string(c.relacl, ' '), '') x from pg_class c where c.relnamespace = n.oid
      union all select 'f:' || p.oid::regprocedure::text || ':' || md5(coalesce(p.prosrc, '')) || ':' || coalesce(array_to_string(p.proacl, ' '), '') from pg_proc p where p.pronamespace = n.oid
      union all select 't:' || t.typname from pg_type t where t.typnamespace = n.oid
      union all select 'g:' || c.relname || '.' || g.tgname || ':' || g.tgenabled::text from pg_trigger g join pg_class c on c.oid = g.tgrelid where c.relnamespace = n.oid
      union all select 'p:' || tablename || '.' || policyname from pg_policies where schemaname = n.nspname) q), '')) v from n
  union all select 'roller', md5(string_agg(rolname || ':' || rolsuper::text || rolcanlogin::text || rolbypassrls::text, ',' order by rolname collate "C")) from pg_roles
  union all select 'uyelik', md5(coalesce(string_agg(roleid::regrole::text || '>' || member::regrole::text, ',' order by roleid::regrole::text collate "C", member::regrole::text collate "C"), '')) from pg_auth_members
  union all select 'eklenti', md5(string_agg(extname || ':' || extversion || ':' || extnamespace::regnamespace::text, ',' order by extname collate "C")) from pg_extension
  union all select 'olay', md5(coalesce(string_agg(evtname || ':' || evtenabled::text || ':' || evtfoid::regproc::text, ',' order by evtname collate "C"), '')) from pg_event_trigger
  union all select 'yayin', md5(coalesce(string_agg(schemaname || '.' || tablename || '@' || pubname, ',' order by pubname collate "C", schemaname collate "C", tablename collate "C"), '')) from pg_publication_tables
  union all select 'vars_hak_oteki', md5(coalesce(string_agg(pg_get_userbyid(defaclrole) || ':' || defaclnamespace::regnamespace::text || ':' || defaclobjtype::text || ':' || array_to_string(defaclacl, ' '), ','
                   order by pg_get_userbyid(defaclrole) collate "C", defaclnamespace::regnamespace::text collate "C", defaclobjtype::text collate "C"), ''))
    from pg_default_acl where defaclnamespace not in (0, 'public'::regnamespace)
  union all select 'public:islev_tanim', md5(coalesce(string_agg(md5(pg_get_functiondef(oid)), '' order by oid::regprocedure::text collate "C"), ''))
    from pg_proc where pronamespace = 'public'::regnamespace and prokind in ('f', 'p')
  union all select 'public:politika', md5(coalesce(string_agg(tablename || '.' || policyname || ':' || cmd || ':' || permissive || ':' || array_to_string(roles, ',')
                   || ':' || coalesce(qual, '') || ':' || coalesce(with_check, ''), chr(10) order by tablename collate "C", policyname collate "C"), ''))
    from pg_policies where schemaname = 'public'
  union all select 'public:nesne', md5(string_agg(c.relkind::text || ':' || c.relname || ':' || pg_get_userbyid(c.relowner) || ':' || c.relrowsecurity::text || c.relforcerowsecurity::text,
                   ',' order by c.relname collate "C")) from pg_class c where c.relnamespace = 'public'::regnamespace
  union all select 'etkin:' || r.rol, string_agg(h.hak || '=' || (select count(*) from pg_class c where c.relnamespace = 'public'::regnamespace
                   and c.relkind in ('r', 'p', 'v', 'm', 'f') and has_table_privilege(r.rol, c.oid, h.hak)), ',' order by h.hak)
    from (values ('anon'), ('authenticated'), ('service_role')) r(rol) cross join (values ('SELECT'), ('INSERT'), ('UPDATE'), ('DELETE')) h(hak) group by r.rol;

-- veri: public'teki her tablonun satır md5'i (sıralı). Pilotta iş verisi 0, yalnız ayar satırları — hızlı.
create function pg_temp.p3a_veri() returns table (k text, v text) language plpgsql as $f$
declare r record; x text;
begin
  for r in select c.oid::regclass t, c.relname n from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p') order by c.relname collate "C" loop
    execute format('select count(*) || '':'' || coalesce(md5(string_agg(md5(x::text), '''' order by md5(x::text) collate "C")), ''-'') from %s x', r.t) into x;
    k := 'veri:' || r.n; v := x; return next;
  end loop;
end $f$;

create temporary table p3a_hak_once on commit drop as select * from p3a_hak;
create temporary table p3a_dis_once on commit drop as select * from p3a_dis union all select * from pg_temp.p3a_veri();
create temporary table p3a_hedef on commit drop as select * from p3a_hak where false;

do $p3a$
declare
  onay text := current_setting('p3a.onay');
  v17 boolean := current_setting('server_version_num')::int >= 170000;
  sr text[]; au text[];
  v_iz text; v_tablo int; v_gorunum int; v_islev int; v_x int; r record; v_hedef_iz text; v_komut int := 0;
begin
  -- K1
  if onay not in ('UYGULA', 'DENE') then raise exception 'DUR (K1) — onay yalnız DENE ya da UYGULA; hiçbir şey yapılmadı'; end if;
  -- K2
  if current_user <> 'postgres' then raise exception 'DUR (K2) — oturum rolü postgres değil (%); hiçbir şey yapılmadı', current_user; end if;
  select count(*), md5(string_agg(md5(pg_get_functiondef(oid)), '' order by oid::regprocedure::text collate "C")) into v_islev, v_iz
    from pg_proc where pronamespace = 'public'::regnamespace and prokind = 'f';
  select count(*) filter (where relkind = 'r'), count(*) filter (where relkind = 'v') into v_tablo, v_gorunum from pg_class where relnamespace = 'public'::regnamespace;
  if v_iz is distinct from '7c26f4b1f160d026a42181b4c8f5e391' or v_islev <> 649 or v_tablo <> 140 or v_gorunum <> 78 then
    raise exception 'DUR (K2) — public, 276db505 kurulumu değil (işlev % iz %, tablo %, görünüm %); hiçbir şey yapılmadı', v_islev, v_iz, v_tablo, v_gorunum;
  end if;
  sr := array['TRUNCATE', 'REFERENCES', 'TRIGGER'] || case when v17 then array['MAINTAIN'] else array[]::text[] end;
  au := case when v17 then array['MAINTAIN'] else array[]::text[] end;
  insert into p3a_hedef
    select h.* from p3a_hak h
    where (h.rol = 'service_role' and h.hak = any(sr) or h.rol = 'authenticated' and h.hak = any(au))
      and (h.k = 'varsayilan:postgres:public:r'
           or h.k like 'iliski:%' and exists (select 1 from pg_class c where c.relnamespace = 'public'::regnamespace and 'iliski:' || c.relname = h.k
                                              and c.relkind in ('r', 'p', 'v', 'm', 'f') and c.relowner = 'postgres'::regrole));
  select count(*) into v_x from p3a_hedef;
  if v_x = 0 then raise exception 'DUR (K2) — HEDEF boş: geri alınacak fazla hak yok (daha önce uygulanmış olabilir); hiçbir şey yapılmadı'; end if;
  select count(*) into v_x from p3a_hedef where veren <> 'postgres';
  if v_x > 0 then raise exception 'DUR (K2) — % hedef hakkın vereni postgres değil; bu rolle geri alınamaz, hiçbir şey yapılmadı', v_x; end if;
  select md5(string_agg(k || '|' || rol || '|' || hak, chr(10) order by k collate "C", rol collate "C", hak collate "C")) into v_hedef_iz from p3a_hedef;
  perform set_config('p3a.hedef_hesap', v_hedef_iz, true);
  raise notice 'P-3a sunucu %, MAINTAIN %', current_setting('server_version'), case when v17 then 'VAR (hedefte)' else 'YOK (PG 16: hedef dışı)' end;
  for r in select rol, hak, count(*) filter (where k like 'iliski:%') n_il, count(*) filter (where k like 'varsayilan:%') n_va
           from p3a_hedef group by rol, hak order by rol collate "C", hak collate "C" loop
    raise notice 'HEDEF % % : % ilişki, % varsayılan kaydı', r.rol, r.hak, r.n_il, r.n_va;
  end loop;
  raise notice 'HEDEF toplam % kalem (% ilişki), iz %', (select count(*) from p3a_hedef), (select count(distinct k) from p3a_hedef where k like 'iliski:%'), v_hedef_iz;
  if onay = 'UYGULA' and current_setting('p3a.hedef_iz') is distinct from v_hedef_iz then
    raise exception 'DUR (K1) — UYGULA için -v hedef_iz=% gerekli (DENE çıktısındaki iz); verilen: %. Hiçbir şey yapılmadı', v_hedef_iz, current_setting('p3a.hedef_iz');
  end if;

  -- UYGULAMA: ilişki başına tek REVOKE (yalnız o ilişkide bulunan hedef haklar), sonra varsayılan kaydı
  for r in select k, rol, string_agg(hak, ', ' order by hak) haklar from p3a_hedef where k like 'iliski:%' group by k, rol order by k collate "C", rol collate "C" loop
    execute format('revoke %s on table public.%I from %I', r.haklar, substr(r.k, 8), r.rol); v_komut := v_komut + 1;
  end loop;
  for r in select rol, string_agg(hak, ', ' order by hak) haklar from p3a_hedef where k = 'varsayilan:postgres:public:r' group by rol order by rol collate "C" loop
    execute format('alter default privileges for role postgres in schema public revoke %s on tables from %I', r.haklar, r.rol); v_komut := v_komut + 1;
  end loop;
  raise notice 'P-3a: % REVOKE komutu çalıştı', v_komut;
end $p3a$;

-- K3 denetimi
do $k3$
declare v_fazla int; v_eksik int; v_kalan int; v_fark text; r record;
begin
  -- (a) SONRA = ÖNCE − HEDEF, birebir
  select count(*) into v_fazla from (select * from p3a_hak except select * from p3a_hak_once) x;
  select count(*) into v_eksik from (select * from p3a_hak_once except select * from p3a_hak except select * from p3a_hedef) x;
  select count(*) into v_kalan from (select * from p3a_hedef intersect select * from p3a_hak) x;
  if v_fazla > 0 then
    for r in select * from p3a_hak except select * from p3a_hak_once limit 10 loop raise notice 'YENİ HAK: % % % (veren %)', r.k, r.rol, r.hak, r.veren; end loop;
    raise exception 'DUR (K3a) — % YENİ hak satırı oluştu; geri sarıldı', v_fazla;
  end if;
  if v_eksik > 0 then
    for r in select * from p3a_hak_once except select * from p3a_hak except select * from p3a_hedef limit 10 loop raise notice 'HEDEF DIŞI GİDEN: % % %', r.k, r.rol, r.hak; end loop;
    raise exception 'DUR (K3a) — hedef dışı % hak satırı gitti; geri sarıldı', v_eksik;
  end if;
  if v_kalan > 0 then raise exception 'DUR (K3e) — % hedef hak hâlâ duruyor; geri sarıldı', v_kalan; end if;
  -- (b)(c)(d) etkin SIUD, işlev tanımı, politika, nesne, veri, public dışı
  select string_agg(coalesce(o.k, s.k), ' ' order by coalesce(o.k, s.k) collate "C") into v_fark
    from p3a_dis_once o full join (select * from p3a_dis union all select * from pg_temp.p3a_veri()) s on s.k = o.k where o.v is distinct from s.v;
  if v_fark is not null then raise exception 'DUR (K3) — değişmemesi gereken kalem değişti: %; geri sarıldı', v_fark; end if;
  raise notice 'K3 TEMİZ — hak satırı önce % / sonra % / giden % (= HEDEF); yeni hak 0; hedef dışı giden 0; % değişmez kalem aynı (veri: % tablo)',
    (select count(*) from p3a_hak_once), (select count(*) from p3a_hak), (select count(*) from p3a_hedef),
    (select count(*) from p3a_dis_once), (select count(*) from p3a_dis_once where k like 'veri:%');
  if current_setting('p3a.onay') = 'DENE' then
    raise exception 'DENE — bütün denetimler geçti; işlem GERİ ALINDI, projede değişiklik YOK. UYGULA için: -v onay=UYGULA -v hedef_iz=%', current_setting('p3a.hedef_hesap');
  end if;
end $k3$;
drop view p3a_dis; drop view p3a_hak; drop function pg_temp.p3a_veri();
commit;
\echo 'P-3a TAMAM — HEDEF haklar geri alındı; yeni hak yok, veri / işlev / politika / public dışı aynı. Sıradaki: P-3 envanteri yeniden (MAINTAIN satırlı).'
