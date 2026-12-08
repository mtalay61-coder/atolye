-- 198b · 196 KURULUMU SONRASI DOĞRULAMA — SALT OKUR (8 Aralık 2026). Tek SELECT; hiçbir şey DEĞİŞMEZ.
-- 196-is-verme-iptal-uygula.sql (sha256 dcd62b441919098236161d2217567d60ea3760a9a74e25e3c5eb9d7905d31cf8) "Success" verdikten hemen
-- sonra, aynı projede çalıştırın. Hepsi TAMAM olmalı; tek FARKLI = DUR, bana bildirin (geri dönüş: 196-is-verme-iptal-geri-al.sql, ayrı onay).
--
-- Parmak izleri yerelde ölçüldü: güncel 196, gerçek şema kopyasına (zincir_3369_g_s1) kuruldu, işlev gövdelerinin md5'i alındı. Gövde
-- satır sonları CR'li gelirse diye CR'siz md5 de kabul edilir. ESKİ 196 (sha 6d6223d8…) kuruluysa satır 3–4 FARKLI çıkar.
-- "veri özeti" satırları 198a'nın aynı satırlarıyla karşılaştırılır: 196 hiçbir veriyi değiştirmez; arada kimse yazmadıysa AYNI olmalı.
with y as (select to_jsonb(a) j from public.stk_ayar a where a.id = 'tekil'),
f as (
  select p.proname ad, md5(p.prosrc) m1, md5(replace(p.prosrc, chr(13), '')) m2, p.prosecdef gv, coalesce(array_to_string(p.proconfig, ','), '-') ay,
         has_function_privilege('anon', p.oid, 'execute') an, has_function_privilege('authenticated', p.oid, 'execute') au, p.prosrc s
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname in ('is_verme_iptal', 'uis_adim_atamalari', 'uis_iptal_atama_koru')
),
k(sira, kontrol, beklenen, bulunan) as (
  select 0, 'Zaman (UTC) · veritabanı', 'bilgi', to_char(now() at time zone 'UTC', 'YYYY-MM-DD HH24:MI:SS') || ' · ' || current_database()
  union all select 1, 'Sürüm kapısı DEĞİŞMEDİ', '1.744.283', (select coalesce(nullif(j ->> 'min_istemci_surum', ''), 'YOK') from y)
  union all select 2, 'is_verme_iptal(jsonb) kurulu', 'var', (select case when to_regprocedure('public.is_verme_iptal(jsonb)') is null then 'YOK' else 'var' end)
  union all select 3, 'is_verme_iptal güncel hâl (KR157 geçiyor)', 'evet', (select case when count(*) = 1 then 'evet' else 'HAYIR' end from f where ad = 'is_verme_iptal' and position('KR157' in s) > 0)
  union all select 4, 'is_verme_iptal gövde md5', 'ccb09ce32380f54cc6c5b6bfea9c058b',
    (select coalesce(max(case when 'ccb09ce32380f54cc6c5b6bfea9c058b' in (m1, m2) then 'ccb09ce32380f54cc6c5b6bfea9c058b' else m1 end), 'YOK') from f where ad = 'is_verme_iptal')
  union all select 5, 'uis_adim_atamalari gövde md5', '95b55a8ad000f17b2d5d7319928bf31b',
    (select coalesce(max(case when '95b55a8ad000f17b2d5d7319928bf31b' in (m1, m2) then '95b55a8ad000f17b2d5d7319928bf31b' else m1 end), 'YOK') from f where ad = 'uis_adim_atamalari')
  union all select 6, 'uis_iptal_atama_koru gövde md5', '08bd095856403bf272d619af2d19a32a',
    (select coalesce(max(case when '08bd095856403bf272d619af2d19a32a' in (m1, m2) then '08bd095856403bf272d619af2d19a32a' else m1 end), 'YOK') from f where ad = 'uis_iptal_atama_koru')
  union all select 7, 'Üç işlev: security definer + search_path=public', '3 / 3', (select count(*) filter (where gv and ay = 'search_path=public')::text || ' / ' || count(*)::text from f)
  union all select 8, 'Çalıştırma yetkisi (anon / authenticated)', 'is_verme_iptal f/t · uis_adim_atamalari f/f · uis_iptal_atama_koru f/f',
    (select coalesce(string_agg(ad || ' ' || left(an::text, 1) || '/' || left(au::text, 1), ' · ' order by ad), 'YOK') from f)
  union all select 9, 'uis_istek: RLS açık · anon okuyamaz · authenticated hiçbir hak yok · satır', 'RLS t · anon f · auth f · 0 satır',
    (select case when to_regclass('public.uis_istek') is null then 'YOK' else
       'RLS ' || left((select relrowsecurity from pg_class where oid = to_regclass('public.uis_istek'))::text, 1) ||
       ' · anon ' || left(has_table_privilege('anon', 'public.uis_istek', 'select')::text, 1) ||
       ' · auth ' || left(has_table_privilege('authenticated', 'public.uis_istek', 'select,insert,update,delete')::text, 1) ||
       ' · ' || (xpath('/row/c/text()', query_to_xml('select count(*) as c from public.uis_istek', false, true, '')))[1]::text || ' satır' end)
  union all select 10, 'uis_istek sütun yapısı md5', 'fe27cd36aca9f27444acf37ac335a4fc',
    (select coalesce(md5(string_agg(a.attname || ':' || format_type(a.atttypid, a.atttypmod) || ':' || a.attnotnull, ',' order by a.attnum)), 'YOK')
       from pg_attribute a where a.attrelid = to_regclass('public.uis_istek') and a.attnum > 0 and not a.attisdropped)
  union all select 11, 'uis_istek dizinleri', 'uis_istek_atama, uis_istek_pkey',
    (select coalesce(string_agg(c.relname, ', ' order by c.relname), 'YOK') from pg_index i join pg_class c on c.oid = i.indexrelid where i.indrelid = to_regclass('public.uis_istek'))
  union all select 12, 'KR156 tetikleyicisi (etkin, yalnız INSERT, satır başına)', 'O · CREATE TRIGGER uis_iptal_atama_koru BEFORE INSERT ON public.uretim_atamalari FOR EACH ROW EXECUTE FUNCTION uis_iptal_atama_koru()',
    (select coalesce(max(t.tgenabled::text || ' · ' || pg_get_triggerdef(t.oid)), 'YOK') from pg_trigger t
      where t.tgrelid = 'public.uretim_atamalari'::regclass and t.tgname = 'uis_iptal_atama_koru' and not t.tgisinternal)
  union all select 13, 'uretim_atamalari tetikleyicileri (198a satır 13 + uis_iptal_atama_koru:O)', 'bilgi',
    (select coalesce(string_agg(t.tgname || ':' || t.tgenabled::text, ', ' order by t.tgname), '-') from pg_trigger t
      where t.tgrelid = 'public.uretim_atamalari'::regclass and not t.tgisinternal)
  union all select 14, '174 / 178 / 180 DEĞİŞMEDİ', 'var · var · var',
    (select case when to_regprocedure('public.uretim_planla(jsonb)') is null then 'YOK' else 'var' end || ' · ' ||
            case when coalesce(j ->> 'rez_tuketim_kurulum', '') = '' then 'YOK' else 'var' end || ' · ' ||
            case when coalesce(j ->> 'car_tutar_kurulum', '') = '' then 'YOK' else 'var' end from y)
  union all select 20, 'veri özeti: uretim (198a satır 20 ile AYNI olmalı)', 'bilgi',
    (select count(*)::text || ' · ' || coalesce(md5(string_agg(u.id || ':' || coalesce(u.surum::text, '-'), ',' order by u.id)), '-') from public.uretim u)
  union all select 21, 'veri özeti: uretim_atamalari (198a satır 21 ile AYNI olmalı)', 'bilgi',
    (select count(*)::text || ' · ' || coalesce(md5(string_agg(a.id || ':' || a.miktar::text || ':' || coalesce(a.verildi_mi::text, '-') || ':' ||
            coalesce(a.tamamlandi_mi::text, '-'), ',' order by a.id)), '-') from public.uretim_atamalari a)
)
select sira, kontrol, beklenen, bulunan,
       case when beklenen = 'bilgi' then 'bilgi' when beklenen = bulunan then 'TAMAM' else 'FARKLI' end as sonuc
  from k order by sira;
