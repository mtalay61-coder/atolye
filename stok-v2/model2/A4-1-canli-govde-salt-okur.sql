-- A4-1 — CANLI İŞLEV GÖVDESİ KARŞILAŞTIRMASI (SALT OKUR). Yalnız pg_catalog okunur; hiçbir tabloya dokunulmaz, hiçbir şey yazılmaz.
-- Kişi / cari / kullanıcı verisi SEÇİLMEZ — yalnız işlev ve tetikleyici tanımlarının özetleri.
--
-- NEDEN: A4-0 S7'de canlı fis_iptal (c203cec5…) ve fis_kes_rez (f8f1a94b…) md5'i yerel tabandan (den_canli485) farklı çıktı.
-- Yerelde depo geçmişindeki 14 gövde LF ve CRLF hâliyle ölçüldü: canlı md5'ler 208-uretim-silme-kilit-sirasi-uygula.sql (fis_iptal) ve
-- 210-rez-sunucu-hesap-uygula.sql (fis_kes_rez) gövdelerinin CRLF hâliyle birebir eşleşti. Bu yerel çıkarımdır; bu sorgu canlıda
-- doğrular: (1) satır sonu farkını ayırır (md5_ham ↔ md5_crsiz, cr sayısı), (2) gerçek kod farkını ölçer (md5_crsiz + satır özetleri),
-- (3) 208 ve 210'un dokunduğu DİĞER işlevleri ve tetikleyicileri de kapsar (yalnız iki işlevle sınırlı kalmasın).
--
-- ÇIKTI: bolum | islev | sira | deger
--   OZET   her işlev için tek satır (jsonb): imza, md5_ham (S7 ile aynı ölçü), md5_crsiz, cr (CR sayısı), satir, uzunluk, secdef, config;
--          işlev yoksa deger = 'YOK'.
--   TETIK  stk_fis / stk_hareket üzerindeki rez_* tetikleyicileri: ad, etkin mi, md5(pg_get_triggerdef).
--   SATIR  fis_iptal ve fis_kes_rez için CR'siz gövdenin her satırının md5'i (satır no sırasıyla) — kod farkı varsa hangi satırda
--          olduğunu yerelde bulmak için. Kodun kendisi dökülmez; tam metin gerekiyorsa ayrı dosya: A4-1-canli-govde-metin-salt-okur.sql.
-- Sonucu CSV olarak dışa aktarın; yerelde test/model2/govde-karsilastir.js ile karşılaştırılır.
with
hedef(ad) as (values
  ('fis_iptal'), ('fis_kes_rez'),                                                                -- S7 farkı
  ('fis_bag_coz'), ('fis_iptal_toplu'), ('uretim_plan_geri_al'), ('uretim_sil'),                 -- 208'in diğerleri
  ('fis_iptal_rez'), ('rez_fis_iptal_tetik'), ('rez_sunucu_hesap'), ('rez_sunucu_kilit'),        -- 210'un diğerleri
  ('rez_sunucu_tetik'), ('rez_tuketim_uygula'),
  ('fis_kes'), ('fis_tek_kes'), ('rez_tuketim_tamamla')),                                        -- başvuru (S7'de eşitti / 178)
isl as (
  select h.ad, p.oid, p.oid::regprocedure::text as imza, pg_get_functiondef(p.oid) as tanim, p.prosecdef, p.proconfig
    from hedef h left join (pg_proc p join pg_namespace n on n.oid = p.pronamespace and n.nspname = 'public') on p.proname = h.ad),
ozet as (
  select 1 as s, 'OZET'::text as bolum, ad as islev, 0 as sira,
         case when oid is null then 'YOK' else jsonb_build_object(
           'imza', imza,
           'md5_ham', md5(tanim),
           'md5_crsiz', md5(replace(tanim, chr(13), '')),
           'cr', length(tanim) - length(replace(tanim, chr(13), '')),
           'satir', array_length(string_to_array(replace(tanim, chr(13), ''), chr(10)), 1),
           'uzunluk', length(replace(tanim, chr(13), '')),
           'secdef', prosecdef,
           'config', proconfig)::text end as deger
    from isl),
tetik as (
  select 2, 'TETIK', t.tgname::text, 0,
         jsonb_build_object('tablo', t.tgrelid::regclass::text, 'etkin', t.tgenabled::text, 'md5', md5(pg_get_triggerdef(t.oid)))::text
    from pg_trigger t
   where not t.tgisinternal and t.tgrelid in ('public.stk_fis'::regclass, 'public.stk_hareket'::regclass) and t.tgname like 'rez%'),
satir as (
  select 3, 'SATIR', i.ad, x.n::int, md5(x.l)
    from isl i, unnest(string_to_array(replace(i.tanim, chr(13), ''), chr(10))) with ordinality x(l, n)
   where i.ad in ('fis_iptal', 'fis_kes_rez') and i.oid is not null)
select bolum, islev, sira, deger from (select * from ozet union all select * from tetik union all select * from satir) u
 order by s, islev, sira;
