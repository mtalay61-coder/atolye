-- =====================================================================================================================
--  PİLOT P-3a GERİ ALMA — p3-fazla-hak-daralt.sql'in geri aldığı hakları BİREBİR geri verir (18 Aralık 2026; wplan 248 §2.5)
-- =====================================================================================================================
--  Yalnız daraltma sorun çıkarırsa ve kullanıcı ayrıca onaylarsa. Gömülü LİSTE = daraltmanın HEDEF'i: yerel PG 17.12 öykünmesinde
--  (taban + Supabase benzeri varsayılan haklar + 276db505 kur.sh) ölçüldü, iz 7d034defe78f982c5163beb5b2306123 — pilotta DENE'nin yazdığı
--  iz bununla aynı olmalı; değilse pilot için bu dosya KULLANILMAZ (yeni liste gerekir).
--  LİSTE: 72 ilişkide service_role TRUNCATE / REFERENCES / TRIGGER / MAINTAIN, 25 ilişkide authenticated MAINTAIN, postgres'in public
--  varsayılan tablo kaydında aynı haklar (318 kalem). PG 16'da MAINTAIN satırları atlanır (o hak türü yok; daraltma da onlara dokunmaz).
--  KORUMALAR: -v onay=DENE ya da GERIAL; oturum rolü postgres; public = 276db505 (7c26f4b1…, 649 / 140 / 78); gömülü liste izi doğru;
--  listedeki hakların HİÇBİRİ şu an yok (daraltma uygulanmış durum). SONRA: hak kümesi = ÖNCE ∪ LİSTE birebir (başka hak açılmadı,
--  hiçbir hak gitmedi), veri / işlev / politika / public dışı aynı. Tek işlem; DENE sonunda geri alır.
--  ÇALIŞTIRMA: psql -X -v ON_ERROR_STOP=1 -v onay=DENE|GERIAL -f p3-fazla-hak-daralt-geri-al.sql
-- =====================================================================================================================
\set ON_ERROR_STOP on
\if :{?onay}
\else
  \echo 'DUR — onay verilmedi (-v onay=DENE ya da -v onay=GERIAL). Hiçbir şey yapılmadı.'
  \quit
\endif
begin;
select set_config('p3g.onay', :'onay', true) as onay;
set local client_min_messages = notice;

-- ── Anlık görüntü tanımları (p3-fazla-hak-daralt.sql ile AYNI) ──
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

create temporary table p3g_liste on commit drop as
  select split_part(x, '|', 1) k, split_part(x, '|', 2) rol, split_part(x, '|', 3) hak, 'postgres'::text veren
  from unnest(string_to_array($liste$iliski:car_eski_hareketler_g|service_role|MAINTAIN
iliski:car_eski_hareketler_g|service_role|REFERENCES
iliski:car_eski_hareketler_g|service_role|TRIGGER
iliski:car_eski_hareketler_g|service_role|TRUNCATE
iliski:car_hareket|service_role|MAINTAIN
iliski:car_hareket|service_role|REFERENCES
iliski:car_hareket|service_role|TRIGGER
iliski:car_hareket|service_role|TRUNCATE
iliski:cari_hareketleri|service_role|MAINTAIN
iliski:cari_hareketleri|service_role|REFERENCES
iliski:cari_hareketleri|service_role|TRIGGER
iliski:cari_hareketleri|service_role|TRUNCATE
iliski:cariler|authenticated|MAINTAIN
iliski:cariler|service_role|MAINTAIN
iliski:cariler|service_role|REFERENCES
iliski:cariler|service_role|TRIGGER
iliski:cariler|service_role|TRUNCATE
iliski:cek_gorselleri|authenticated|MAINTAIN
iliski:cek_gorselleri|service_role|MAINTAIN
iliski:cek_gorselleri|service_role|REFERENCES
iliski:cek_gorselleri|service_role|TRIGGER
iliski:cek_gorselleri|service_role|TRUNCATE
iliski:cop|authenticated|MAINTAIN
iliski:cop|service_role|MAINTAIN
iliski:cop|service_role|REFERENCES
iliski:cop|service_role|TRIGGER
iliski:cop|service_role|TRUNCATE
iliski:degisiklik|authenticated|MAINTAIN
iliski:degisiklik|service_role|MAINTAIN
iliski:degisiklik|service_role|REFERENCES
iliski:degisiklik|service_role|TRIGGER
iliski:degisiklik|service_role|TRUNCATE
iliski:eski_cari_hareketleri|authenticated|MAINTAIN
iliski:eski_cari_hareketleri|service_role|MAINTAIN
iliski:eski_cari_hareketleri|service_role|REFERENCES
iliski:eski_cari_hareketleri|service_role|TRIGGER
iliski:eski_cari_hareketleri|service_role|TRUNCATE
iliski:eski_faturalar|authenticated|MAINTAIN
iliski:eski_faturalar|service_role|MAINTAIN
iliski:eski_faturalar|service_role|REFERENCES
iliski:eski_faturalar|service_role|TRIGGER
iliski:eski_faturalar|service_role|TRUNCATE
iliski:eski_fis_defteri|authenticated|MAINTAIN
iliski:eski_fis_defteri|service_role|MAINTAIN
iliski:eski_fis_defteri|service_role|REFERENCES
iliski:eski_fis_defteri|service_role|TRIGGER
iliski:eski_fis_defteri|service_role|TRUNCATE
iliski:eski_gorevler|authenticated|MAINTAIN
iliski:eski_gorevler|service_role|MAINTAIN
iliski:eski_gorevler|service_role|REFERENCES
iliski:eski_gorevler|service_role|TRIGGER
iliski:eski_gorevler|service_role|TRUNCATE
iliski:eski_koliler|authenticated|MAINTAIN
iliski:eski_koliler|service_role|MAINTAIN
iliski:eski_koliler|service_role|REFERENCES
iliski:eski_koliler|service_role|TRIGGER
iliski:eski_koliler|service_role|TRUNCATE
iliski:eski_mesajlar|authenticated|MAINTAIN
iliski:eski_mesajlar|service_role|MAINTAIN
iliski:eski_mesajlar|service_role|REFERENCES
iliski:eski_mesajlar|service_role|TRIGGER
iliski:eski_mesajlar|service_role|TRUNCATE
iliski:eski_modeller|authenticated|MAINTAIN
iliski:eski_modeller|service_role|MAINTAIN
iliski:eski_modeller|service_role|REFERENCES
iliski:eski_modeller|service_role|TRIGGER
iliski:eski_modeller|service_role|TRUNCATE
iliski:eski_muhasebe|authenticated|MAINTAIN
iliski:eski_muhasebe|service_role|MAINTAIN
iliski:eski_muhasebe|service_role|REFERENCES
iliski:eski_muhasebe|service_role|TRIGGER
iliski:eski_muhasebe|service_role|TRUNCATE
iliski:eski_stok_hareketleri|authenticated|MAINTAIN
iliski:eski_stok_hareketleri|service_role|MAINTAIN
iliski:eski_stok_hareketleri|service_role|REFERENCES
iliski:eski_stok_hareketleri|service_role|TRIGGER
iliski:eski_stok_hareketleri|service_role|TRUNCATE
iliski:eski_teklifler|authenticated|MAINTAIN
iliski:eski_teklifler|service_role|MAINTAIN
iliski:eski_teklifler|service_role|REFERENCES
iliski:eski_teklifler|service_role|TRIGGER
iliski:eski_teklifler|service_role|TRUNCATE
iliski:eski_varyantlar|authenticated|MAINTAIN
iliski:eski_varyantlar|service_role|MAINTAIN
iliski:eski_varyantlar|service_role|REFERENCES
iliski:eski_varyantlar|service_role|TRIGGER
iliski:eski_varyantlar|service_role|TRUNCATE
iliski:faturalar|service_role|MAINTAIN
iliski:faturalar|service_role|REFERENCES
iliski:faturalar|service_role|TRIGGER
iliski:faturalar|service_role|TRUNCATE
iliski:fis_cek_iz|service_role|MAINTAIN
iliski:fis_cek_iz|service_role|REFERENCES
iliski:fis_cek_iz|service_role|TRIGGER
iliski:fis_cek_iz|service_role|TRUNCATE
iliski:fis_defteri|service_role|MAINTAIN
iliski:fis_defteri|service_role|REFERENCES
iliski:fis_defteri|service_role|TRIGGER
iliski:fis_defteri|service_role|TRUNCATE
iliski:fis_karsilanan_iz|service_role|MAINTAIN
iliski:fis_karsilanan_iz|service_role|REFERENCES
iliski:fis_karsilanan_iz|service_role|TRIGGER
iliski:fis_karsilanan_iz|service_role|TRUNCATE
iliski:fis_listesi|service_role|MAINTAIN
iliski:fis_listesi|service_role|REFERENCES
iliski:fis_listesi|service_role|TRIGGER
iliski:fis_listesi|service_role|TRUNCATE
iliski:fis_sayac|service_role|MAINTAIN
iliski:fis_sayac|service_role|REFERENCES
iliski:fis_sayac|service_role|TRIGGER
iliski:fis_sayac|service_role|TRUNCATE
iliski:gorevler|service_role|MAINTAIN
iliski:gorevler|service_role|REFERENCES
iliski:gorevler|service_role|TRIGGER
iliski:gorevler|service_role|TRUNCATE
iliski:gunluk|authenticated|MAINTAIN
iliski:gunluk|service_role|MAINTAIN
iliski:gunluk|service_role|REFERENCES
iliski:gunluk|service_role|TRIGGER
iliski:gunluk|service_role|TRUNCATE
iliski:islem_izi|service_role|MAINTAIN
iliski:islem_izi|service_role|REFERENCES
iliski:islem_izi|service_role|TRIGGER
iliski:islem_izi|service_role|TRUNCATE
iliski:iz_hak_degisiklik|service_role|MAINTAIN
iliski:iz_hak_degisiklik|service_role|REFERENCES
iliski:iz_hak_degisiklik|service_role|TRIGGER
iliski:iz_hak_degisiklik|service_role|TRUNCATE
iliski:kas_ayar|service_role|MAINTAIN
iliski:kas_ayar|service_role|REFERENCES
iliski:kas_ayar|service_role|TRIGGER
iliski:kas_ayar|service_role|TRUNCATE
iliski:kas_cek|service_role|MAINTAIN
iliski:kas_cek|service_role|REFERENCES
iliski:kas_cek|service_role|TRIGGER
iliski:kas_cek|service_role|TRUNCATE
iliski:kas_hareket|service_role|MAINTAIN
iliski:kas_hareket|service_role|REFERENCES
iliski:kas_hareket|service_role|TRIGGER
iliski:kas_hareket|service_role|TRUNCATE
iliski:kas_hesap|service_role|MAINTAIN
iliski:kas_hesap|service_role|REFERENCES
iliski:kas_hesap|service_role|TRIGGER
iliski:kas_hesap|service_role|TRUNCATE
iliski:kas_muhasebe_g|service_role|MAINTAIN
iliski:kas_muhasebe_g|service_role|REFERENCES
iliski:kas_muhasebe_g|service_role|TRIGGER
iliski:kas_muhasebe_g|service_role|TRUNCATE
iliski:koliler|service_role|MAINTAIN
iliski:koliler|service_role|REFERENCES
iliski:koliler|service_role|TRIGGER
iliski:koliler|service_role|TRUNCATE
iliski:lst_kayit|service_role|MAINTAIN
iliski:lst_kayit|service_role|REFERENCES
iliski:lst_kayit|service_role|TRIGGER
iliski:lst_kayit|service_role|TRUNCATE
iliski:mali_gizlilik|service_role|MAINTAIN
iliski:mali_gizlilik|service_role|REFERENCES
iliski:mali_gizlilik|service_role|TRIGGER
iliski:mali_gizlilik|service_role|TRUNCATE
iliski:mali_gizlilik_gunluk|service_role|MAINTAIN
iliski:mali_gizlilik_gunluk|service_role|REFERENCES
iliski:mali_gizlilik_gunluk|service_role|TRIGGER
iliski:mali_gizlilik_gunluk|service_role|TRUNCATE
iliski:mesajlar|service_role|MAINTAIN
iliski:mesajlar|service_role|REFERENCES
iliski:mesajlar|service_role|TRIGGER
iliski:mesajlar|service_role|TRUNCATE
iliski:modeller|service_role|MAINTAIN
iliski:modeller|service_role|REFERENCES
iliski:modeller|service_role|TRIGGER
iliski:modeller|service_role|TRUNCATE
iliski:muhasebe|service_role|MAINTAIN
iliski:muhasebe|service_role|REFERENCES
iliski:muhasebe|service_role|TRIGGER
iliski:muhasebe|service_role|TRUNCATE
iliski:onaylar|authenticated|MAINTAIN
iliski:onaylar|service_role|MAINTAIN
iliski:onaylar|service_role|REFERENCES
iliski:onaylar|service_role|TRIGGER
iliski:onaylar|service_role|TRUNCATE
iliski:pln_istek|service_role|MAINTAIN
iliski:pln_istek|service_role|REFERENCES
iliski:pln_istek|service_role|TRIGGER
iliski:pln_istek|service_role|TRUNCATE
iliski:rez_sunucu_fis|service_role|MAINTAIN
iliski:rez_sunucu_fis|service_role|REFERENCES
iliski:rez_sunucu_fis|service_role|TRIGGER
iliski:rez_sunucu_fis|service_role|TRUNCATE
iliski:rez_tuketim_iz|service_role|MAINTAIN
iliski:rez_tuketim_iz|service_role|REFERENCES
iliski:rez_tuketim_iz|service_role|TRIGGER
iliski:rez_tuketim_iz|service_role|TRUNCATE
iliski:silinen_arsiv|service_role|MAINTAIN
iliski:silinen_arsiv|service_role|REFERENCES
iliski:silinen_arsiv|service_role|TRIGGER
iliski:silinen_arsiv|service_role|TRUNCATE
iliski:siparis_kalemleri|authenticated|MAINTAIN
iliski:siparis_kalemleri|service_role|MAINTAIN
iliski:siparis_kalemleri|service_role|REFERENCES
iliski:siparis_kalemleri|service_role|TRIGGER
iliski:siparis_kalemleri|service_role|TRUNCATE
iliski:siparisler|authenticated|MAINTAIN
iliski:siparisler|service_role|MAINTAIN
iliski:siparisler|service_role|REFERENCES
iliski:siparisler|service_role|TRIGGER
iliski:siparisler|service_role|TRUNCATE
iliski:siparisler_okuma|authenticated|MAINTAIN
iliski:siparisler_okuma|service_role|MAINTAIN
iliski:siparisler_okuma|service_role|REFERENCES
iliski:siparisler_okuma|service_role|TRIGGER
iliski:siparisler_okuma|service_role|TRUNCATE
iliski:stk2_uretim_koken|service_role|MAINTAIN
iliski:stk2_uretim_koken|service_role|REFERENCES
iliski:stk2_uretim_koken|service_role|TRIGGER
iliski:stk2_uretim_koken|service_role|TRUNCATE
iliski:stk2_uretim_koken_v|service_role|MAINTAIN
iliski:stk2_uretim_koken_v|service_role|REFERENCES
iliski:stk2_uretim_koken_v|service_role|TRIGGER
iliski:stk2_uretim_koken_v|service_role|TRUNCATE
iliski:stk_ayar|service_role|MAINTAIN
iliski:stk_ayar|service_role|REFERENCES
iliski:stk_ayar|service_role|TRIGGER
iliski:stk_ayar|service_role|TRUNCATE
iliski:stk_eski_hareketler_g|service_role|MAINTAIN
iliski:stk_eski_hareketler_g|service_role|REFERENCES
iliski:stk_eski_hareketler_g|service_role|TRIGGER
iliski:stk_eski_hareketler_g|service_role|TRUNCATE
iliski:stk_eski_varyantlar_g|service_role|MAINTAIN
iliski:stk_eski_varyantlar_g|service_role|REFERENCES
iliski:stk_eski_varyantlar_g|service_role|TRIGGER
iliski:stk_eski_varyantlar_g|service_role|TRUNCATE
iliski:stk_fis|service_role|MAINTAIN
iliski:stk_fis|service_role|REFERENCES
iliski:stk_fis|service_role|TRIGGER
iliski:stk_fis|service_role|TRUNCATE
iliski:stk_hareket|service_role|MAINTAIN
iliski:stk_hareket|service_role|REFERENCES
iliski:stk_hareket|service_role|TRIGGER
iliski:stk_hareket|service_role|TRUNCATE
iliski:stk_istemci_iz|service_role|MAINTAIN
iliski:stk_istemci_iz|service_role|REFERENCES
iliski:stk_istemci_iz|service_role|TRIGGER
iliski:stk_istemci_iz|service_role|TRUNCATE
iliski:stk_olcu|service_role|MAINTAIN
iliski:stk_olcu|service_role|REFERENCES
iliski:stk_olcu|service_role|TRIGGER
iliski:stk_olcu|service_role|TRUNCATE
iliski:stk_renk|service_role|MAINTAIN
iliski:stk_renk|service_role|REFERENCES
iliski:stk_renk|service_role|TRIGGER
iliski:stk_renk|service_role|TRUNCATE
iliski:stk_stok|service_role|MAINTAIN
iliski:stk_stok|service_role|REFERENCES
iliski:stk_stok|service_role|TRIGGER
iliski:stk_stok|service_role|TRUNCATE
iliski:stk_varyant|service_role|MAINTAIN
iliski:stk_varyant|service_role|REFERENCES
iliski:stk_varyant|service_role|TRIGGER
iliski:stk_varyant|service_role|TRUNCATE
iliski:stok_hareketleri|service_role|MAINTAIN
iliski:stok_hareketleri|service_role|REFERENCES
iliski:stok_hareketleri|service_role|TRIGGER
iliski:stok_hareketleri|service_role|TRUNCATE
iliski:stok_rezervasyonlari|authenticated|MAINTAIN
iliski:stok_rezervasyonlari|service_role|MAINTAIN
iliski:stok_rezervasyonlari|service_role|REFERENCES
iliski:stok_rezervasyonlari|service_role|TRIGGER
iliski:stok_rezervasyonlari|service_role|TRUNCATE
iliski:tanim_ad_gecmisi|service_role|MAINTAIN
iliski:tanim_ad_gecmisi|service_role|REFERENCES
iliski:tanim_ad_gecmisi|service_role|TRIGGER
iliski:tanim_ad_gecmisi|service_role|TRUNCATE
iliski:tanimlar|authenticated|MAINTAIN
iliski:tanimlar|service_role|MAINTAIN
iliski:tanimlar|service_role|REFERENCES
iliski:tanimlar|service_role|TRIGGER
iliski:tanimlar|service_role|TRUNCATE
iliski:teklifler|service_role|MAINTAIN
iliski:teklifler|service_role|REFERENCES
iliski:teklifler|service_role|TRIGGER
iliski:teklifler|service_role|TRUNCATE
iliski:tnm_ucret_gizli|service_role|MAINTAIN
iliski:tnm_ucret_gizli|service_role|REFERENCES
iliski:tnm_ucret_gizli|service_role|TRIGGER
iliski:tnm_ucret_gizli|service_role|TRUNCATE
iliski:uis_istek|service_role|MAINTAIN
iliski:uis_istek|service_role|REFERENCES
iliski:uis_istek|service_role|TRIGGER
iliski:uis_istek|service_role|TRUNCATE
iliski:uretim|authenticated|MAINTAIN
iliski:uretim|service_role|MAINTAIN
iliski:uretim|service_role|REFERENCES
iliski:uretim|service_role|TRIGGER
iliski:uretim|service_role|TRUNCATE
iliski:uretim_atamalari|authenticated|MAINTAIN
iliski:uretim_atamalari|service_role|MAINTAIN
iliski:uretim_atamalari|service_role|REFERENCES
iliski:uretim_atamalari|service_role|TRIGGER
iliski:uretim_atamalari|service_role|TRUNCATE
iliski:uretim_silinen|service_role|MAINTAIN
iliski:uretim_silinen|service_role|REFERENCES
iliski:uretim_silinen|service_role|TRIGGER
iliski:uretim_silinen|service_role|TRUNCATE
iliski:urunler|authenticated|MAINTAIN
iliski:urunler|service_role|MAINTAIN
iliski:urunler|service_role|REFERENCES
iliski:urunler|service_role|TRIGGER
iliski:urunler|service_role|TRUNCATE
iliski:varyantlar|service_role|MAINTAIN
iliski:varyantlar|service_role|REFERENCES
iliski:varyantlar|service_role|TRIGGER
iliski:varyantlar|service_role|TRUNCATE
varsayilan:postgres:public:r|authenticated|MAINTAIN
varsayilan:postgres:public:r|service_role|MAINTAIN
varsayilan:postgres:public:r|service_role|REFERENCES
varsayilan:postgres:public:r|service_role|TRIGGER
varsayilan:postgres:public:r|service_role|TRUNCATE$liste$, chr(10))) x;

create temporary table p3a_hak_once on commit drop as select * from p3a_hak;
create temporary table p3a_dis_once on commit drop as select * from p3a_dis union all select * from pg_temp.p3a_veri();

do $p3g$
declare
  onay text := current_setting('p3g.onay');
  v17 boolean := current_setting('server_version_num')::int >= 170000;
  v_iz text; v_tablo int; v_gorunum int; v_islev int; v_x int; r record; v_komut int := 0;
begin
  if onay not in ('GERIAL', 'DENE') then raise exception 'DUR — onay yalnız DENE ya da GERIAL; hiçbir şey yapılmadı'; end if;
  if current_user <> 'postgres' then raise exception 'DUR — oturum rolü postgres değil (%); hiçbir şey yapılmadı', current_user; end if;
  select count(*), md5(string_agg(md5(pg_get_functiondef(oid)), '' order by oid::regprocedure::text collate "C")) into v_islev, v_iz
    from pg_proc where pronamespace = 'public'::regnamespace and prokind = 'f';
  select count(*) filter (where relkind = 'r'), count(*) filter (where relkind = 'v') into v_tablo, v_gorunum from pg_class where relnamespace = 'public'::regnamespace;
  if v_iz is distinct from '7c26f4b1f160d026a42181b4c8f5e391' or v_islev <> 649 or v_tablo <> 140 or v_gorunum <> 78 then
    raise exception 'DUR — public, 276db505 kurulumu değil (işlev % iz %, tablo %, görünüm %); hiçbir şey yapılmadı', v_islev, v_iz, v_tablo, v_gorunum;
  end if;
  select md5(string_agg(k || '|' || rol || '|' || hak, chr(10) order by k collate "C", rol collate "C", hak collate "C")), count(*) into v_iz, v_x from p3g_liste;
  if v_iz is distinct from '7d034defe78f982c5163beb5b2306123' or v_x <> 318 then raise exception 'DUR — gömülü liste bozuk (% kalem, iz %); hiçbir şey yapılmadı', v_x, v_iz; end if;
  if not v17 then delete from p3g_liste where hak = 'MAINTAIN'; end if;
  select count(*) into v_x from p3g_liste l where not exists (select 1 from pg_class c where c.relnamespace = 'public'::regnamespace and 'iliski:' || c.relname = l.k
                                                                and c.relowner = 'postgres'::regrole) and l.k like 'iliski:%';
  if v_x > 0 then raise exception 'DUR — listedeki % ilişki public''te yok ya da sahibi postgres değil; hiçbir şey yapılmadı', v_x; end if;
  select count(*) into v_x from (select k, rol, hak from p3g_liste intersect select k, rol, hak from p3a_hak) q;
  if v_x > 0 then raise exception 'DUR — listedeki % hak ŞU AN VAR: daraltma uygulanmamış ya da kısmen uygulanmış; hiçbir şey yapılmadı', v_x; end if;
  for r in select k, rol, string_agg(hak, ', ' order by hak) haklar from p3g_liste where k like 'iliski:%' group by k, rol order by k collate "C", rol collate "C" loop
    execute format('grant %s on table public.%I to %I', r.haklar, substr(r.k, 8), r.rol); v_komut := v_komut + 1;
  end loop;
  for r in select rol, string_agg(hak, ', ' order by hak) haklar from p3g_liste where k = 'varsayilan:postgres:public:r' group by rol order by rol collate "C" loop
    execute format('alter default privileges for role postgres in schema public grant %s on tables to %I', r.haklar, r.rol); v_komut := v_komut + 1;
  end loop;
  raise notice 'P-3a GERİ ALMA: sunucu %, % kalem, % GRANT komutu', current_setting('server_version'), (select count(*) from p3g_liste), v_komut;
end $p3g$;

do $k$
declare v_x int; v_y int; v_fark text;
begin
  -- SONRA = ÖNCE ∪ LİSTE, birebir
  select count(*) into v_x from (select * from p3a_hak except select * from p3a_hak_once except select * from p3g_liste) q;
  if v_x > 0 then raise exception 'DUR — listede olmayan % hak açıldı; geri sarıldı', v_x; end if;
  select count(*) into v_x from (select * from p3a_hak_once except select * from p3a_hak) q;
  if v_x > 0 then raise exception 'DUR — % hak gitti; geri sarıldı', v_x; end if;
  select count(*) into v_y from (select * from p3g_liste except select * from p3a_hak) q;
  if v_y > 0 then raise exception 'DUR — listedeki % hak verilemedi; geri sarıldı', v_y; end if;
  select string_agg(coalesce(o.k, s.k), ' ' order by coalesce(o.k, s.k) collate "C") into v_fark
    from p3a_dis_once o full join (select * from p3a_dis union all select * from pg_temp.p3a_veri()) s on s.k = o.k where o.v is distinct from s.v;
  if v_fark is not null then raise exception 'DUR — değişmemesi gereken kalem değişti: %; geri sarıldı', v_fark; end if;
  raise notice 'DENETİM TEMİZ — hak satırı önce % / sonra % (= önce + liste %); giden 0; % değişmez kalem aynı',
    (select count(*) from p3a_hak_once), (select count(*) from p3a_hak), (select count(*) from p3g_liste), (select count(*) from p3a_dis_once);
  if current_setting('p3g.onay') = 'DENE' then raise exception 'DENE — bütün denetimler geçti; işlem GERİ ALINDI, projede değişiklik YOK (uygulamak için onay=GERIAL).'; end if;
end $k$;
drop view p3a_dis; drop view p3a_hak; drop function pg_temp.p3a_veri();
commit;
\echo 'P-3a GERİ ALMA TAMAM — liste hakları geri verildi; başka değişiklik yok.'
