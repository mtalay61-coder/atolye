-- =====================================================================================================================
--  PİLOT — AÇIK DELETE / TRUNCATE HAKKI OLAN DÖRT TABLO: KULLANIM SAYIMI (SALT OKUR; 19 Aralık 2026, M14 3. tur; 4. turda bağımlılık satırları)
-- =====================================================================================================================
--  Kullanıcı (19 Aralık): "Diğer dört tablodaki açık DELETE/TRUNCATE haklarını ayrı kaydet. Kullanılan tablolar mı, eski ve boş tablolar mı
--  belirle; kapsamlı yeni geliştirme başlatmadan kullanıma geçiş kararına sun."
--  Tablolar: cek_gorselleri, eski_gorevler, eski_modeller, onaylar (yerelde RLS kapalı, authenticated'de SELECT/INSERT/UPDATE/DELETE/TRUNCATE).
--  Okunan: satır SAYISI (içerik okunmaz), RLS, istemci rollerinin hakları, tetikler, politika sayısı. Hiçbir şey yazmaz.
--  Bu çıktı beklenen dosyayla karşılaştırılmaz (satır sayıları projeye özgü); karar belgesi 249 §13.5'e girdi olur.
--  Bağlantı koruması m14-hak-okuma-salt-okur.sql ile aynı: `-v proje=pebqvacukggzgbdpnpab` + kullanıcı / adres proje kimliğini içermeli.
-- =====================================================================================================================
\set ON_ERROR_STOP 1
\set QUIET 1
\if :{?proje}
\else
  \set proje ''
\endif
\if :{?yerel_beklenen}
\else
  \set yerel_beklenen hayir
\endif
select (:'yerel_beklenen' = 'evet')
    or (:'proje' = 'pebqvacukggzgbdpnpab'
        and (position('pebqvacukggzgbdpnpab' in :'USER') > 0 or position('pebqvacukggzgbdpnpab' in :'HOST') > 0)
        and exists (select 1 from pg_roles where rolname = 'supabase_admin')) as baglanti_dogru \gset
\if :baglanti_dogru
\else
  \echo 'DUR: bu bağlantı pilot proje (pebqvacukggzgbdpnpab) değil ya da -v proje=pebqvacukggzgbdpnpab verilmedi — hiçbir şey okunmadı.'
  do $$ begin raise exception 'dort-tablo-sayim: bağlantı pilot projeye değil — DUR'; end $$;
\endif
begin transaction read only;
with r(rol) as (values ('anon'), ('authenticated')),
hk(h, k) as (values ('select', 'S'), ('insert', 'I'), ('update', 'U'), ('delete', 'D'), ('truncate', 'T')),
t(ad) as (values ('cek_gorselleri'), ('eski_gorevler'), ('eski_modeller'), ('onaylar'))
select s from (select 'dort|' || t.ad || '|' || case when c.oid is null then 'YOK' else
         'satir=' || (xpath('/row/n/text()', query_to_xml(format('select count(*) n from public.%I', t.ad), false, true, '')))[1]::text
         || '|rls=' || case when c.relrowsecurity then 'a' else '-' end
         || '|' || (select string_agg(r.rol || '=' || (select string_agg(case when has_table_privilege(r.rol, c.oid, hk.h) then hk.k else '-' end, ''
                      order by hk.k = 'S' desc, hk.k = 'I' desc, hk.k = 'U' desc, hk.k = 'D' desc) from hk), ',' order by r.rol collate "C") from r)
         || '|politika=' || (select count(*) from pg_policies p where p.schemaname = 'public' and p.tablename = t.ad)
         || '|tetik=' || coalesce((select string_agg(g.tgname, '+' order by g.tgname collate "C") from pg_trigger g where g.tgrelid = c.oid and not g.tgisinternal), '-')
       end s
from t left join pg_class c on c.relnamespace = 'public'::regnamespace and c.relname = t.ad) x
order by s collate "C";
-- 4. tur (kullanıcı: "Eski iki tabloyu silme; bağımlılık kontrolünden sonra gereksiz istemci haklarını kaldırmayı öner."): eski_gorevler /
-- eski_modeller'e bağımlı nesne var mı — görünüm / kural, dış anahtar, işlev gövdesinde ad geçişi, yayın (Realtime). Her biri sayı.
select s from (select 'bagimlilik|' || t.ad || '|' || case when c.oid is null then 'YOK' else
         'gorunum=' || (select count(distinct r.ev_class) from pg_depend d join pg_rewrite r on r.oid = d.objid
                          where d.classid = 'pg_rewrite'::regclass and d.refobjid = c.oid and r.ev_class <> c.oid)
         || '|dis_anahtar=' || (select count(*) from pg_constraint k where k.confrelid = c.oid)
         || '|islev_metni=' || (select count(*) from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prosrc ~ ('\m' || t.ad || '\M'))
         || '|yayin=' || (select count(*) from pg_publication_rel pr where pr.prrelid = c.oid)
       end s
from (values ('eski_gorevler'), ('eski_modeller')) t(ad) left join pg_class c on c.relnamespace = 'public'::regnamespace and c.relname = t.ad) x
order by s collate "C";
rollback;
