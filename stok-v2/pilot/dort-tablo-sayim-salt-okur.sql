-- =====================================================================================================================
--  PİLOT — AÇIK DELETE / TRUNCATE HAKKI OLAN DÖRT TABLO: KULLANIM SAYIMI (SALT OKUR; 19 Aralık 2026, M14 3. tur)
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
rollback;
