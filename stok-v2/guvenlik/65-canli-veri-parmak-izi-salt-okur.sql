-- VERİ PARMAK İZİ — SALT OKUR (28 Kasım). Hiçbir şey yazmaz. Her kurulum / onarım adımından ÖNCE ve SONRA çalıştırılır; iki çıktı karşılaştırılır.
-- Her satır: tablo (ya da tablonun bir kesiti), satır sayısı, içeriğin özeti (md5). Özet aynıysa o tablo / kesit bayt bayt aynıdır.
-- Adımların BEKLENEN etkisi:   Kahve onarımı → yalnız 21, 23, 25 değişir (22, 24, 26 AYNI kalır)   ·   Paket Ö → yalnız 32 değişir (tek fonksiyon gövdesi)
--                              TABAN ASTARI onarımı → yalnız 25 değişir (26 AYNI kalır)            ·   Paket V → yalnız 33 ve 34 değişir (fonksiyon + tetikleyici)
-- 30–33: korumaların özeti (fonksiyon gövdeleri ve tetikleyiciler); bir paket kurulunca yalnız O paketin satırı değişmelidir.
-- Not: adımlar arasında uygulamada kayıt yapılırsa ilgili tablonun özeti de değişir; karşılaştırma en sağlıklı işlem yapılmayan bir anda olur.
with p(no, kesit, satir, ozet) as (
  select 1, 'cariler', (select count(*) from public.cariler), (select coalesce(md5(string_agg(md5(to_jsonb(x)::text), '' order by md5(to_jsonb(x)::text))), '-') from public.cariler x)
  union all
  select 2, 'car_hareket', (select count(*) from public.car_hareket), (select coalesce(md5(string_agg(md5(to_jsonb(x)::text), '' order by md5(to_jsonb(x)::text))), '-') from public.car_hareket x)
  union all
  select 3, 'stk_fis', (select count(*) from public.stk_fis), (select coalesce(md5(string_agg(md5(to_jsonb(x)::text), '' order by md5(to_jsonb(x)::text))), '-') from public.stk_fis x)
  union all
  select 4, 'stk_hareket', (select count(*) from public.stk_hareket), (select coalesce(md5(string_agg(md5(to_jsonb(x)::text), '' order by md5(to_jsonb(x)::text))), '-') from public.stk_hareket x)
  union all
  select 5, 'kas_hareket', (select count(*) from public.kas_hareket), (select coalesce(md5(string_agg(md5(to_jsonb(x)::text), '' order by md5(to_jsonb(x)::text))), '-') from public.kas_hareket x)
  union all
  select 6, 'kas_cek', (select count(*) from public.kas_cek), (select coalesce(md5(string_agg(md5(to_jsonb(x)::text), '' order by md5(to_jsonb(x)::text))), '-') from public.kas_cek x)
  union all
  select 7, 'kas_hesap', (select count(*) from public.kas_hesap), (select coalesce(md5(string_agg(md5(to_jsonb(x)::text), '' order by md5(to_jsonb(x)::text))), '-') from public.kas_hesap x)
  union all
  select 8, 'siparisler', (select count(*) from public.siparisler), (select coalesce(md5(string_agg(md5(to_jsonb(x)::text), '' order by md5(to_jsonb(x)::text))), '-') from public.siparisler x)
  union all
  select 9, 'siparis_kalemleri', (select count(*) from public.siparis_kalemleri), (select coalesce(md5(string_agg(md5(to_jsonb(x)::text), '' order by md5(to_jsonb(x)::text))), '-') from public.siparis_kalemleri x)
  union all
  select 10, 'uretim', (select count(*) from public.uretim), (select coalesce(md5(string_agg(md5(to_jsonb(x)::text), '' order by md5(to_jsonb(x)::text))), '-') from public.uretim x)
  union all
  select 11, 'uretim_atamalari', (select count(*) from public.uretim_atamalari), (select coalesce(md5(string_agg(md5(to_jsonb(x)::text), '' order by md5(to_jsonb(x)::text))), '-') from public.uretim_atamalari x)
  union all
  select 12, 'stok_rezervasyonlari', (select count(*) from public.stok_rezervasyonlari), (select coalesce(md5(string_agg(md5(to_jsonb(x)::text), '' order by md5(to_jsonb(x)::text))), '-') from public.stok_rezervasyonlari x)
  union all
  select 13, 'lst_kayit', (select count(*) from public.lst_kayit), (select coalesce(md5(string_agg(md5(to_jsonb(x)::text), '' order by md5(to_jsonb(x)::text))), '-') from public.lst_kayit x)
  union all
  select 14, 'stk_renk', (select count(*) from public.stk_renk), (select coalesce(md5(string_agg(md5(to_jsonb(x)::text), '' order by md5(to_jsonb(x)::text))), '-') from public.stk_renk x)
  union all
  select 15, 'stk_olcu', (select count(*) from public.stk_olcu), (select coalesce(md5(string_agg(md5(to_jsonb(x)::text), '' order by md5(to_jsonb(x)::text))), '-') from public.stk_olcu x)
  union all
  select 16, 'tanimlar', (select count(*) from public.tanimlar), (select coalesce(md5(string_agg(md5(to_jsonb(x)::text), '' order by md5(to_jsonb(x)::text))), '-') from public.tanimlar x)
  union all
  select 17, 'site_hesaplari', (select count(*) from public.site_hesaplari), (select coalesce(md5(string_agg(md5(to_jsonb(x)::text), '' order by md5(to_jsonb(x)::text))), '-') from public.site_hesaplari x)
  union all
  select 18, 'site_talepleri', (select count(*) from public.site_talepleri), (select coalesce(md5(string_agg(md5(to_jsonb(x)::text), '' order by md5(to_jsonb(x)::text))), '-') from public.site_talepleri x)
  union all
  select 19, 'silinen_arsiv', (select count(*) from public.silinen_arsiv), (select coalesce(md5(string_agg(md5(to_jsonb(x)::text), '' order by md5(to_jsonb(x)::text))), '-') from public.silinen_arsiv x)
  union all
  select 20, 'tanim_ad_gecmisi', (select count(*) from public.tanim_ad_gecmisi), (select coalesce(md5(string_agg(md5(to_jsonb(x)::text), '' order by md5(to_jsonb(x)::text))), '-') from public.tanim_ad_gecmisi x)
  union all
  select 21, 'urunler — TAM', (select count(*) from public.urunler), (select md5(string_agg(md5(to_jsonb(x)::text), '' order by x.id)) from public.urunler x)
  union all
  select 22, 'urunler — reçete ve sürüm sayacı DIŞINDA her alan', (select count(*) from public.urunler), (select md5(string_agg(md5((to_jsonb(x) - 'recete' - 'surum')::text), '' order by x.id)) from public.urunler x)
  union all
  select 23, 'reçete satırları — TAM', (select count(*) from public.urunler u, jsonb_array_elements(case when jsonb_typeof(u.recete) = 'array' then u.recete else '[]'::jsonb end) t), (select md5(string_agg(md5(u.id || t.sira::text || t.r::text), '' order by u.id, t.sira)) from public.urunler u, jsonb_array_elements(case when jsonb_typeof(u.recete) = 'array' then u.recete else '[]'::jsonb end) with ordinality t(r, sira))
  union all
  select 24, 'reçete satırları — renkId DIŞINDA her alan', (select count(*) from public.urunler u, jsonb_array_elements(case when jsonb_typeof(u.recete) = 'array' then u.recete else '[]'::jsonb end) t), (select md5(string_agg(md5(u.id || t.sira::text || (t.r - 'renkId')::text), '' order by u.id, t.sira)) from public.urunler u, jsonb_array_elements(case when jsonb_typeof(u.recete) = 'array' then u.recete else '[]'::jsonb end) with ordinality t(r, sira))
  union all
  select 25, 'stk_varyant — TAM', (select count(*) from public.stk_varyant), (select md5(string_agg(md5(to_jsonb(x)::text), '' order by x.id)) from public.stk_varyant x)
  union all
  select 26, 'stk_varyant — renk ve ölçü bağı DIŞINDA her sütun (kimlik, ürün, etkinlik, min stok, açılış)', (select count(*) from public.stk_varyant), (select md5(string_agg(md5((to_jsonb(x) - 'renk_id' - 'olcu_id')::text), '' order by x.id)) from public.stk_varyant x)
  union all
  select 27, 'stok bakiyesi — varyant başına geçerli hareket toplamı', (select count(*) from (select 1 from public.stk_hareket h where not coalesce(h.iptal, false) group by h.varyant_id) q), (select coalesce(md5(string_agg(v || ':' || m, ',' order by v)), '-') from (select h.varyant_id v, sum(h.miktar)::text m from public.stk_hareket h where not coalesce(h.iptal, false) group by h.varyant_id) q)
  union all
  select 30, 'koruma fonksiyonları — B4/B5, B3a, B3a-2, B1, Paket K (gövde özetleri)', (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and (left(p.proname, 3) in ('b4_', 'b3a') or left(p.proname, 2) = 'k_' or p.proname like 'tanim_%' or p.proname in ('stk_yetki', 'yetki_var_mi', 'yonetici_mi'))), (select coalesce(md5(string_agg(p.proname || md5(btrim(regexp_replace(p.prosrc, '\s+', ' ', 'g'))), '' order by p.proname, p.oid::regprocedure::text)), '-') from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and (left(p.proname, 3) in ('b4_', 'b3a') or left(p.proname, 2) = 'k_' or p.proname like 'tanim_%' or p.proname in ('stk_yetki', 'yetki_var_mi', 'yonetici_mi')))
  union all
  select 31, 'stok çekirdek fonksiyonları — stk_varyant_coz DIŞINDA (fis_kes, stk_*, kas_*, car_*)', (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and ((left(p.proname, 4) in ('stk_', 'kas_', 'car_') or p.proname like 'fis_%') and p.proname <> 'stk_varyant_coz')), (select coalesce(md5(string_agg(p.proname || md5(btrim(regexp_replace(p.prosrc, '\s+', ' ', 'g'))), '' order by p.proname, p.oid::regprocedure::text)), '-') from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and ((left(p.proname, 4) in ('stk_', 'kas_', 'car_') or p.proname like 'fis_%') and p.proname <> 'stk_varyant_coz'))
  union all
  select 32, 'stk_varyant_coz (yalnız Paket Ö değiştirir)', (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and (p.proname = 'stk_varyant_coz')), (select coalesce(md5(string_agg(p.proname || md5(btrim(regexp_replace(p.prosrc, '\s+', ' ', 'g'))), '' order by p.proname, p.oid::regprocedure::text)), '-') from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and (p.proname = 'stk_varyant_coz'))
  union all
  select 33, 'Paket V fonksiyonu (yalnız Paket V ekler)', (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and (p.proname = 'v_ikiz_varyant_koru')), (select coalesce(md5(string_agg(p.proname || md5(btrim(regexp_replace(p.prosrc, '\s+', ' ', 'g'))), '' order by p.proname, p.oid::regprocedure::text)), '-') from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and (p.proname = 'v_ikiz_varyant_koru'))
  union all
  select 34, 'etkin tetikleyiciler (tablo.ad listesi)', (select count(*) from pg_trigger g join pg_class c on c.oid = g.tgrelid join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and not g.tgisinternal and g.tgenabled = 'O'), (select md5(string_agg(c.relname || '.' || g.tgname, ',' order by c.relname, g.tgname)) from pg_trigger g join pg_class c on c.oid = g.tgrelid join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and not g.tgisinternal and g.tgenabled = 'O')
  union all
  select 35, 'yabancı anahtarlar ve kısıtlar (ad listesi)', (select count(*) from pg_constraint k join pg_namespace n on n.oid = k.connamespace where n.nspname = 'public'), (select md5(string_agg(k.conname, ',' order by k.conname)) from pg_constraint k join pg_namespace n on n.oid = k.connamespace where n.nspname = 'public')
)
select no, kesit, satir, ozet from p order by no;
