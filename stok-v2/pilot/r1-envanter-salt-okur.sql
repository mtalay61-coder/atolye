-- =====================================================================================================================
--  PİLOT R-1 — YARIM KURULUM ENVANTERİ (SALT OKUR; 18 Aralık 2026, plan: wplan 248 §2.4)
-- =====================================================================================================================
--  Hiçbir şey yazmaz / oluşturmaz / değiştirmez (yalnız SELECT; tablo satır sayıları query_to_xml ile okunur). Pilot projede
--  42d8725b paketi adım 75'te durdu (248 §2.3); bu sorgu projede KURULU olanı ve iş verisi bulunup bulunmadığını gösterir.
--  Beklenen değerler: aynı paketin aynı adımda durdurulduğu YEREL kopya (ICU en-US + Supabase taklidi; test/temiz-kurulum/
--  pilot-sifirla-sina.sh). "99 GENEL" = 74-DURUMU ise r2-sifirla-74.sql'in kapsamı bu envanterle birebir aynıdır.
--  ÇIKTI: no | ad | değer | denetim (true / false / bilgi). Bilgi satırları karşılaştırılmaz — Supabase'in kendi nesneleridir ve
--  sıfırlamada DOKUNULMAZ; sıfırlama sonrası aynı kalmaları R-3'te denetlenir.
-- =====================================================================================================================
with
izinli as (select unnest(string_to_array('degisiklik kas_ayar stk_ayar stk2_ayar stk2_donem mali_gizlilik tanimlar stk2_a3_b3a_yedek stk2_a4o_yedek stk2_a4d_yedek stk2_m9_yedek fis_sayac stk2_neden birim', ' ')) ad),
satir as (
  select c.relname ad, (xpath('/row/n/text()', query_to_xml(format('select count(*) n from public.%I', c.relname), false, true, '')))[1]::text::bigint n
  from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'),
kimlik as (
  select 'r:' || c.relkind::text || ':' || c.relname k from pg_class c where c.relnamespace = 'public'::regnamespace
  union all select 'f:' || p.oid::regprocedure::text from pg_proc p where p.pronamespace = 'public'::regnamespace
  union all select 't:' || t.typtype::text || ':' || t.typname from pg_type t where t.typnamespace = 'public'::regnamespace
    and t.typtype in ('e', 'd', 'r', 'm', 'b') and t.typcategory <> 'A'
  union all select 'g:' || c.relname || '.' || g.tgname from pg_trigger g join pg_class c on c.oid = g.tgrelid
    where c.relnamespace = 'public'::regnamespace and not g.tgisinternal
  union all select 'p:' || tablename || '.' || policyname from pg_policies where schemaname = 'public'
  union all select 'k:' || o.conname || '@' || coalesce(c.relname, t.typname) from pg_constraint o
    left join pg_class c on c.oid = o.conrelid left join pg_type t on t.oid = o.contypid where o.connamespace = 'public'::regnamespace),
-- public nesnesine bağlı, public DIŞINDAKİ nesneler (cascade bunlara uzanırdı): 0 olmalı.
pub_nesne as (
  select 'pg_class'::regclass sinif, oid from pg_class where relnamespace = 'public'::regnamespace
  union all select 'pg_proc'::regclass, oid from pg_proc where pronamespace = 'public'::regnamespace
  union all select 'pg_type'::regclass, oid from pg_type where typnamespace = 'public'::regnamespace),
dis as (
  select distinct i.type || ' ' || i.identity ad
  from pg_depend d join pub_nesne p on p.sinif = d.refclassid and p.oid = d.refobjid
  cross join lateral pg_identify_object(d.classid, d.objid, d.objsubid) i
  where d.deptype in ('n', 'a')
    and coalesce(i.schema, case when i.identity ~ '(^| )public\.' then 'public' end) is distinct from 'public'),
v as (
  select
    (select count(*) from pg_class where relnamespace = 'public'::regnamespace and relkind in ('r', 'p')) tablo,
    (select count(*) from pg_class where relnamespace = 'public'::regnamespace and relkind in ('v', 'm')) gorunum,
    (select count(*) from pg_class where relnamespace = 'public'::regnamespace and relkind = 'S') dizi,
    (select count(*) from pg_proc where pronamespace = 'public'::regnamespace) islev,
    (select count(*) from kimlik) kimlik_sayi,
    (select md5(string_agg(k, chr(10) order by k collate "C")) from kimlik) kimlik_iz,
    (select md5(string_agg(pg_get_functiondef(p.oid), chr(10) order by p.oid::regprocedure::text collate "C"))
       from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prokind in ('f', 'p')) islev_iz,
    (select count(*) from pg_class c join pg_roles r on r.oid = c.relowner where c.relnamespace = 'public'::regnamespace and r.rolname <> current_user)
      + (select count(*) from pg_proc p join pg_roles r on r.oid = p.proowner where p.pronamespace = 'public'::regnamespace and r.rolname <> current_user) yabanci_sahip,
    (select count(*) from pg_depend d join pg_extension e on d.refclassid = 'pg_extension'::regclass and d.refobjid = e.oid
       join pub_nesne p on p.sinif = d.classid and p.oid = d.objid where d.deptype = 'e') eklenti_nesnesi,
    (select coalesce(string_agg(ad || '=' || n, ' ' order by ad collate "C"), '-') from satir where n > 0 and ad not in (select ad from izinli)) is_verisi,
    (select coalesce(string_agg(ad || '=' || n, ' ' order by ad collate "C"), '-') from satir where n > 0 and ad in (select ad from izinli)) ayar_satiri,
    (select count(*) from dis) dis_sayi,
    (select coalesce(string_agg(ad, '; ' order by ad collate "C"), '-') from dis) dis_liste,
    (select count(*) from pg_publication_tables where schemaname = 'public') yayin,
    (select count(*) from pg_event_trigger e join pg_proc p on p.oid = e.evtfoid where p.pronamespace = 'public'::regnamespace) olay_pub,
    to_regclass('public.stk2_uretim') is null and to_regclass('public.stk2_ihtiyac') is not null m2_var_m3_yok
), s as (
  select 1 no, 'veritabanı / sürüm / harmanlama' ad,
    current_database() || ' · ' || split_part(version(), ' ', 2) || ' · ' || (select d.datlocprovider::text || '/' ||
      coalesce(to_jsonb(d) ->> 'datlocale', to_jsonb(d) ->> 'daticulocale', d.datcollate) from pg_database d where d.datname = current_database()) deger,
    'bilgi' denetim
  union all select 2, 'public tablo / görünüm / dizi / işlev (beklenen 75 / 35 / 19 / 256)', tablo || ' / ' || gorunum || ' / ' || dizi || ' / ' || islev,
    (tablo = 75 and gorunum = 35 and dizi = 19 and islev = 256)::text from v
  union all select 3, 'public nesne kimliği (beklenen 1064 · a56dfa11fdc01feeb19fcfe63f2b4023)', kimlik_sayi || ' · ' || kimlik_iz, (kimlik_sayi = 1064 and kimlik_iz = 'a56dfa11fdc01feeb19fcfe63f2b4023')::text from v
  union all select 4, 'public işlev tanımı parmak izi (beklenen 51a4a8a88f24ffdab4542e788450ebd7)', islev_iz, (islev_iz = '51a4a8a88f24ffdab4542e788450ebd7')::text from v
  union all select 5, 'adım 74 (M2) kurulu, adım 75 (M3) kurulu değil', m2_var_m3_yok::text, m2_var_m3_yok::text from v
  union all select 6, 'İŞ VERİSİ (ayar dışı satırlı tablo; - olmalı)', is_verisi, (is_verisi = '-')::text from v
  union all select 7, 'kurulumun ayar satırları (bilgi)', ayar_satiri, 'bilgi' from v
  union all select 8, 'public nesnesine bağlı public DIŞI nesne (0 olmalı)', dis_sayi || ' · ' || dis_liste, (dis_sayi = 0)::text from v
  union all select 9, 'Realtime / yayında public tablo; public işlevli olay tetikleyicisi (0 / 0)', yayin || ' / ' || olay_pub, (yayin = 0 and olay_pub = 0)::text from v
  union all select 10, 'public nesnesi: başka role ait / eklenti üyesi (0 / 0)', yabanci_sahip || ' / ' || eklenti_nesnesi, (yabanci_sahip = 0 and eklenti_nesnesi = 0)::text from v
  union all select 11, 'public şeması hakları (bilgi; sıfırlamada dokunulmaz)', coalesce((select array_to_string(nspacl, ' ') from pg_namespace where nspname = 'public'), '-'), 'bilgi'
  union all select 12, 'public varsayılan hakları (bilgi; sıfırlamada dokunulmaz)', coalesce((select string_agg(pg_get_userbyid(defaclrole) || ':' || defaclobjtype::text || ':' ||
      array_to_string(defaclacl, ' '), ' | ' order by pg_get_userbyid(defaclrole) collate "C", defaclobjtype) from pg_default_acl where defaclnamespace = 'public'::regnamespace), '-'), 'bilgi'
  union all select 13, 'öteki şemalar (bilgi; dokunulmaz)', (select string_agg(nspname, ' ' order by nspname collate "C") from pg_namespace
      where nspname not in ('public', 'information_schema') and nspname not like 'pg\_%'), 'bilgi'
  union all select 14, 'auth.users / storage.buckets satır sayısı (bilgi; dokunulmaz)',
      coalesce((xpath('/row/n/text()', query_to_xml('select count(*) n from auth.users', false, true, '')))[1]::text, '?') || ' / ' ||
      case when to_regclass('storage.buckets') is null then 'yok'
           else (xpath('/row/n/text()', query_to_xml('select count(*) n from storage.buckets', false, true, '')))[1]::text end, 'bilgi'
)
select no, ad, deger, denetim from s
union all
select 99, 'GENEL: ' || case when bool_and(denetim::boolean) filter (where denetim <> 'bilgi') then '74-DURUMU — r2-sifirla-74.sql kapsamı bu proje için geçerli'
                             else 'FARKLI — sıfırlama YAPILMAZ; çıktı incelenir' end, '', '' from s
order by no;
