-- =====================================================================================================================
--  PİLOT — M14 (ÇÖP YAZMA/SİLME) ÖNCESİ / SONRASI HAK OKUMASI (SALT OKUR; 19 Aralık 2026; 3. tur güncellemesi, 4. turda §10 önkoşul parmak izleri eklendi)
-- =====================================================================================================================
--  Hiçbir şey yazmaz, kurmaz, değiştirmez: yalnız katalog okur (pg_class, pg_attribute, pg_proc, pg_trigger, has_*_privilege).
--  Veri okuması TEK yerde var: cop_niyet tablosu VARSA bekleyen niyet SAYISI (geri alma koruması için; içerik okunmaz).
--  Satırlar sıralı, kuruluma özgü değer (oid, tarih, kimlik, e-posta) taşımaz → çıktı `diff` ile beklenenle karşılaştırılır.
--
--  BAĞLANTI KORUMASI (3. tur — kullanıcı: "Pilot bağlantısını `pebqvacukggzgbdpnpab` olarak açıkça belirterek … Örnekteki bağlantı
--  parametresiz `psql` komutu yanlışlıkla yerel veritabanına bağlanmasın."). Dosya, HİÇBİR şey okumadan önce bağlantıyı denetler ve uymazsa
--  hata ile DURUR (ON_ERROR_STOP dosyanın içinde açılır; komutta unutulsa da durur):
--    · `-v proje=pebqvacukggzgbdpnpab` verilmiş olmalı (başka değer / yok → DUR);
--    · bağlanılan kullanıcı adı (psql :USER) ya da sunucu adresi (psql :HOST) bu proje kimliğini İÇERMELİ (oturum havuzu: kullanıcı
--      `postgres.pebqvacukggzgbdpnpab`; doğrudan bağlantı: adres `db.pebqvacukggzgbdpnpab.supabase.co`);
--    · sunucuda Supabase'in `supabase_admin` rolü bulunmalı (yerel kurulumlarda yok).
--  Parametresiz `psql` yerel sokete bağlanır → kullanıcı / adres proje kimliğini içermez → DUR, hiçbir satır basılmaz.
--  YALNIZ beklenen dosyaları yerelde üretmek için: `-v yerel_beklenen=evet` (denetimleri atlar; pilotta KULLANILMAZ).
--
--  Beklenen (yerel temiz kurulumdan bu dosyayla üretildi, PG 16; pilotta tek beklenen fark ilk satır 'on|surum=17'):
--    M14 KURULMADAN ÖNCE (pilotun bugünkü hâli 959 + P-3a) → stok-v2/pilot/m14-hak-beklenen-oncesi.txt
--    M12 + M13 + M14 KURULDUKTAN SONRA                     → stok-v2/pilot/m14-hak-beklenen-sonrasi.txt  (kurulum onaylanmadı; çalıştırılmaz)
--    M14 GERİ ALINDIKTAN SONRA (M12 + M13 duruyor)         → stok-v2/pilot/m14-hak-beklenen-geri-al.txt
--  FARK = DUR + inceleme; beklenen dosya kendiliğinden güncellenmez.
--
--  Çalıştırma: adım adım komutlar 249 §13.6'da (bağlantı adresi ve parola komuta / dosyaya YAZILMAZ; parola istenince elle girilir).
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
  do $$ begin raise exception 'm14-hak-okuma: bağlantı pilot projeye değil — DUR'; end $$;
\endif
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
  from (values ('cop'), ('cop_niyet'), ('m14_cop_niyet_arsiv'), ('m14_cop_geri')) t(ad)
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
-- 6) M14 önkoşul sütunları (M14 önkoşul bloğunun 22'si — 3. tur: kas_hareket iptal, fis_id, kas_hesap.aktif, stk_fis.iptal — + silinen_arsiv.tablo/satir_id/islem)
onkosul(tablo, sutun) as (values ('silinen_arsiv', 'silen'), ('silinen_arsiv', 'zaman'), ('silinen_arsiv', 'tablo'), ('silinen_arsiv', 'satir_id'), ('silinen_arsiv', 'islem'),
  ('lst_kayit', 'iptal'), ('lst_kayit', 'iptal_eden'), ('lst_kayit', 'iptal_zamani'),
  ('stk_hareket', 'iptal'), ('stk_hareket', 'iptal_eden'), ('stk_hareket', 'iptal_zamani'), ('stk_hareket', 'fis_id'),
  ('car_hareket', 'iptal'), ('car_hareket', 'iptal_eden'), ('car_hareket', 'iptal_zamani'), ('car_hareket', 'fis_id'),
  ('kas_cek', 'iptal'), ('kas_cek', 'iptal_eden'), ('kas_cek', 'iptal_zamani'),
  ('kas_hareket', 'iptal'), ('kas_hareket', 'iptal_eden'), ('kas_hareket', 'iptal_zamani'), ('kas_hareket', 'fis_id'),
  ('kas_hesap', 'aktif'), ('stk_fis', 'iptal')),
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
               ('kas_hareket'), ('kas_hesap'), ('stk_fis'), ('silinen_arsiv')) t(ad)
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
,
-- 10) M14 4. tur önkoşulları (4. tur): satır tablolarının silme_koruma tetiği (tanımı) ve kopyalanan yetki kurallarının gövde parmak izi
--     (CR'siz md5 — M14 kurulumu bunlar farklıysa 55000 ile durur; burada yalnız okunur).
onk4 as (
  select 'onk4|silme_koruma|' || c.relname || '|' || pg_get_triggerdef(t.oid) s
  from pg_trigger t join pg_class c on c.oid = t.tgrelid
  where not t.tgisinternal and t.tgname = 'silme_koruma' and c.relnamespace = 'public'::regnamespace
  union all
  select 'onk4|govde|' || p.proname || '|' || md5(replace(p.prosrc, chr(13), ''))
  from pg_proc p where p.pronamespace = 'public'::regnamespace
    and p.proname in ('b3a2_tanimlar', 'tanimlar_kullanici_koruma', 'yazma_yetkisi_koruma', 'b3a2_serbest', 'b3a2_y', 'b3a2_yazar')
)
select s from (select s from on_ union all select s from tablo union all select s from sutun union all select s from islev
  union all select s from tetik union all select s from onk union all select s from kaynak union all select s from temizle
  union all select s from niyet union all select s from onk4) t
order by s collate "C";

rollback;
