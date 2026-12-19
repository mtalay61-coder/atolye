-- =====================================================================================================================
--  PİLOT — M14 (ÇÖP YAZMA/SİLME) ÖNCESİ / SONRASI HAK OKUMASI (SALT OKUR; 19 Aralık 2026)
-- =====================================================================================================================
--  Hiçbir şey yazmaz, kurmaz, değiştirmez: yalnız katalog okur (pg_class, pg_attribute, pg_proc, pg_trigger, has_*_privilege).
--  Veri okuması TEK yerde var: cop_niyet tablosu VARSA bekleyen niyet SAYISI (geri alma koruması için; içerik okunmaz).
--  Satırlar sıralı, kuruluma özgü değer (oid, tarih, kimlik, e-posta) taşımaz → çıktı `diff` ile beklenenle karşılaştırılır.
--
--  Beklenen:
--    M14 KURULMADAN ÖNCE  → stok-v2/pilot/m14-hak-beklenen-oncesi.txt
--    M14 KURULDUKTAN SONRA → stok-v2/pilot/m14-hak-beklenen-sonrasi.txt   (bu aşamada ÇALIŞTIRILMAZ; kurulum onaylanmadı)
--  Her ikisi de yerel temiz kurulumdan (1.744.961 + M12 + M13 tabanı, PG 16) bu dosyayla üretildi.
--  PG 17 projede tek beklenen fark ilk satırdır ('on|surum=17'); MAINTAIN p2 envanterinde ayrıca okunur.
--  FARK = DUR + inceleme; beklenen dosya kendiliğinden güncellenmez.
--
--  Çalıştırma (bağlantı bilgisi komuta/dosyaya YAZILMAZ; parola istenince elle girilir, ardından `unset PGPASSWORD`):
--    psql -X -At -v ON_ERROR_STOP=1 -f stok-v2/pilot/m14-hak-okuma-salt-okur.sql > m14-gercek.txt
--    diff stok-v2/pilot/m14-hak-beklenen-oncesi.txt m14-gercek.txt
-- =====================================================================================================================
\set QUIET 1
begin transaction read only;

with r(rol) as (values ('PUBLIC'), ('anon'), ('authenticated'), ('service_role')),
hk(h, k) as (values ('select', 'S'), ('insert', 'I'), ('update', 'U'), ('delete', 'D'), ('truncate', 'T'), ('references', 'R'), ('trigger', 'G')),
-- 1) Sürüm (yalnız ana sürüm)
on_ as (select 'on|surum=' || (current_setting('server_version_num')::int / 10000) s),
-- 2) cop ve M14 tablolarının rol başına GERÇEK tablo hakkı (miras dahil; PUBLIC doğrudan ACL'den)
tablo as (
  select 'tablo|' || t.ad || '|' || case when c.oid is null then 'YOK' else
           'rls=' || case when c.relrowsecurity then 'a' else '-' end || '|' ||
           (select string_agg(r.rol || '=' || (select string_agg(case
               when r.rol = 'PUBLIC' then case when exists (select 1 from aclexplode(coalesce(c.relacl, acldefault('r', c.relowner))) x
                                                where x.grantee = 0 and lower(x.privilege_type) = hk.h) then hk.k else '-' end
               when has_table_privilege(r.rol, c.oid, hk.h) then hk.k else '-' end, '' order by hk.k = 'S' desc, hk.k = 'I' desc, hk.k = 'U' desc,
               hk.k = 'D' desc, hk.k = 'T' desc, hk.k = 'R' desc) from hk), ',' order by r.rol collate "C") from r) end s
  from (values ('cop'), ('cop_niyet'), ('m14_cop_niyet_arsiv')) t(ad)
  left join pg_class c on c.relnamespace = 'public'::regnamespace and c.relname = t.ad
),
-- 3) cop sütun hakları: istemci rolünün hangi sütunu SEÇEBİLDİĞİ (veri/silen KAPALI olmalı) ve sütun düzeyinde yazma hakkı olup olmadığı
sutun as (
  select 'sutun|cop.' || a.attname || '|' || (select string_agg(r.rol || '=' ||
           case when has_column_privilege(r.rol, a.attrelid, a.attnum, 'select') then 'S' else '-' end ||
           case when has_column_privilege(r.rol, a.attrelid, a.attnum, 'insert') then 'I' else '-' end ||
           case when has_column_privilege(r.rol, a.attrelid, a.attnum, 'update') then 'U' else '-' end, ',' order by r.rol collate "C")
           from r where r.rol <> 'PUBLIC') s
  from pg_attribute a where a.attrelid = to_regclass('public.cop') and a.attnum > 0 and not a.attisdropped
),
-- 4) İşlevler: M14 işlevleri + önkoşullar (varlık, tanımlayıcı mı, search_path, EXECUTE)
islev_ad(ad) as (values ('cop_yaz'), ('cop_sil'), ('iz_kisi'), ('yetki_var_mi'), ('yonetici_mi'), ('iz_cop_silen_zorla'), ('a0_cop_fiyat_gizlilik'),
                        ('cop_oku')),
islev as (
  select 'islev|' || coalesce(p.oid::regprocedure::text, i.ad || '|YOK') ||
         case when p.oid is null then '' else '|' || case when p.prosecdef then 'tanimlayici' else 'cagiran' end || '|' ||
           coalesce(array_to_string(p.proconfig, ','), '-') || '|' ||
           (select string_agg(r.rol || '=' || case
              when r.rol = 'PUBLIC' then case when exists (select 1 from aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) x where x.grantee = 0) then 'x' else '-' end
              when has_function_privilege(r.rol, p.oid, 'execute') then 'x' else '-' end, ',' order by r.rol collate "C") from r) end s
  from islev_ad i left join pg_proc p on p.pronamespace = 'public'::regnamespace and p.proname = i.ad
  union all  -- m14 iç yardımcıları (kurulmadan önce hiç satır yok)
  select 'islev|' || p.oid::regprocedure::text || '|' || case when p.prosecdef then 'tanimlayici' else 'cagiran' end || '|' ||
         coalesce(array_to_string(p.proconfig, ','), '-') || '|' ||
         (select string_agg(r.rol || '=' || case
            when r.rol = 'PUBLIC' then case when exists (select 1 from aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) x where x.grantee = 0) then 'x' else '-' end
            when has_function_privilege(r.rol, p.oid, 'execute') then 'x' else '-' end, ',' order by r.rol collate "C") from r)
  from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname like 'm14%'
),
-- 5) Tetikler: cop üstündeki tüm kullanıcı tetikleri + her yerdeki m14_* tetikleri
tetik as (
  select 'tetik|' || c.relname || '|' || t.tgname || '|' || p.proname || '|' || case when t.tgenabled = 'D' then 'kapali' else 'acik' end s
  from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_proc p on p.oid = t.tgfoid
  where not t.tgisinternal and c.relnamespace = 'public'::regnamespace and (c.relname = 'cop' or t.tgname like 'm14%')
),
-- 6) M14 önkoşul sütunları (kanıt kuralı bunlara dayanır: M14 önkoşul bloğunun 14'ü + silinen_arsiv.tablo/satir_id/islem)
onkosul(tablo, sutun) as (values ('silinen_arsiv', 'silen'), ('silinen_arsiv', 'zaman'), ('silinen_arsiv', 'tablo'), ('silinen_arsiv', 'satir_id'), ('silinen_arsiv', 'islem'),
  ('lst_kayit', 'iptal'), ('lst_kayit', 'iptal_eden'), ('lst_kayit', 'iptal_zamani'),
  ('stk_hareket', 'iptal'), ('stk_hareket', 'iptal_eden'), ('stk_hareket', 'iptal_zamani'),
  ('car_hareket', 'iptal'), ('car_hareket', 'iptal_eden'), ('car_hareket', 'iptal_zamani'),
  ('kas_cek', 'iptal'), ('kas_cek', 'iptal_eden'), ('kas_cek', 'iptal_zamani')),
onk as (
  select 'onkosul|' || o.tablo || '.' || o.sutun || '|' || case when exists (select 1 from pg_attribute a
           where a.attrelid = to_regclass('public.' || o.tablo) and a.attname = o.sutun and not a.attisdropped) then 'var' else 'YOK' end s
  from onkosul o
),
-- 7) M14 kaynak tablolarında istemci rolünün GENEL silme/temizleme hakkı (bilgi: M14 bunlara dokunmaz; kaynak silme yetkisi buradan değil RLS/yazma işlevlerinden gelir)
kaynak as (
  select 'kaynak|' || t.ad || '|' || case when c.oid is null then 'YOK' else (select string_agg(r.rol || '=' ||
           case when has_table_privilege(r.rol, c.oid, 'delete') then 'D' else '-' end ||
           case when has_table_privilege(r.rol, c.oid, 'truncate') then 'T' else '-' end, ',' order by r.rol collate "C")
           from r where r.rol in ('anon', 'authenticated')) || '|rls=' || case when c.relrowsecurity then 'a' else '-' end end s
  from (values ('urunler'), ('cariler'), ('siparisler'), ('uretim'), ('tanimlar'), ('lst_kayit'), ('stk_hareket'), ('car_hareket'), ('kas_cek'),
               ('silinen_arsiv')) t(ad)
  left join pg_class c on c.relnamespace = 'public'::regnamespace and c.relname = t.ad
),
-- 8) Bilgi: public'te anon/authenticated'e TRUNCATE kalan ilişkiler (M14 yalnız cop'tan kaldırır; ötekiler ayrı karar)
temizle as (
  select 'truncate|' || c.relname || '|' || (select string_agg(r.rol, ',' order by r.rol collate "C") from r
           where r.rol in ('anon', 'authenticated') and has_table_privilege(r.rol, c.oid, 'truncate')) s
  from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p')
    and (has_table_privilege('anon', c.oid, 'truncate') or has_table_privilege('authenticated', c.oid, 'truncate'))
),
-- 9) Bekleyen niyet sayısı (yalnız cop_niyet varsa; geri alma bu sayı > 0 iken durur)
niyet as (
  select 'niyet|' || case when to_regclass('public.cop_niyet') is null then 'tablo-yok'
           else 'bekleyen=' || (xpath('/row/n/text()', query_to_xml(
             'select count(*) n from public.cop_niyet where yayin is null', false, true, '')))[1]::text end s  -- geri almanın saydığıyla aynı koşul
)
select s from (select s from on_ union all select s from tablo union all select s from sutun union all select s from islev
  union all select s from tetik union all select s from onk union all select s from kaynak union all select s from temizle
  union all select s from niyet) t
order by s collate "C";

rollback;
