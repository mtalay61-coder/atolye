-- =====================================================================================================================
--  PİLOT P-8 — SON PAKET (M12–M19) UYGULA: YALNIZ pebqvacukggzgbdpnpab PİLOTU, sabit paket = manifest 1.744.975 (commit 249 §16.14'te)
--  (19 Aralık 2026; wplan 249 §16.14)
-- =====================================================================================================================
--  BU DOSYA KALICI KURULUM YAPAR (sonunda COMMIT). Yalnız kullanıcının AYRI UYGULA onayıyla çalıştırılır; hazırlandığı tur onay DEĞİLDİR
--  (kullanıcı, 19 Aralık: "henüz UYGULA yapma"). Önce P-8 DENE provası (p8-son-paket-dene.sql) ve altı karşılaştırma temiz olmalı.
--  P-7 UYGULA dosyası (p7-son-paket-uygula.sql, M12–M18, 974) KULLANILMAZ — paket değişti; kanıt olarak durur.
--  Kurulan dosyalar sabit committeki M12…M19 (manifest 1.744.975 ile doğrulanmış klondan, `\ir ../model2/…`), DEĞİŞTİRİLMEDEN.
--
--  SIRA (DENE ile aynı kurulum; geri alma provası YOK):
--    0. Korumalar: -v onay=UYGULA; yerel sınama kipi Supabase'te reddedilir.
--    1. p8-onkosul-salt-okur.sql (16 satır; işlem DIŞI) — FARK varsa (stk_hareket / stk_fis stok ailesi dolu dahil) hiçbir şey açılmadan DURUR;
--       M12–M19 nesneleri VARSA (ikinci çalıştırma) DURUR.
--    2. P-2 → p8-uygula-1-oncesi.txt; işlem DIŞINDA `p2-hak-beklenen-1.744.959-pg17-pebqvacukggzgbdpnpab.txt` ile satır satır (1313). Fark → DUR.
--    3. begin; lock_timeout 5 s.
--    4. KURULUM M12 → M13 → M14 → M15 → M16 → M17 → M18 → M19.
--    5. İşlem içi nesne denetimi (DENE 4/11 ile aynı: 9/9 işlev, 3/3 tablo, cek_gorselleri sütunları, M19 tetik 1, politika 2, görünüm 3,
--       stk2_eski_bakiye_v okuma yok) — değilse DUR (rollback).
--    6. P-2 → p8-uygula-2-kurulum-sonrasi.txt; İŞLEM İÇİNDE `p2-hak-beklenen-1.744.975-m12-m19-pg17-pebqvacukggzgbdpnpab.txt` (1415) ile satır
--       satır; tek satır fark → DUR (COMMIT'e gelinmez).
--    7. commit;   ← tek kalıcı nokta.
--    8. P-2 → p8-uygula-3-commit-sonrasi.txt; aynı beklenenle yeniden. Fark çıkarsa kurulum KALICIDIR → otomatik geri alma YOK; DUR + inceleme.
--  Karşılaştırma yöntemi P-7 UYGULA ile aynı (\o → \copy geçici tablo → satır numarasıyla; yalnız satır sonu \r yok sayılır). `\!`, `\c`,
--  ters tırnak YOK. `\copy` değişken açmadığı için dosya adları SABİT.
--  Çalıştırma (klonun stok-v2/pilot klasöründen; parola yalnız -W sorusuna):
--    PGSSLMODE=require psql -X -At -W -v ON_ERROR_STOP=1 -v proje=pebqvacukggzgbdpnpab -v onay=UYGULA -h aws-1-eu-west-1.pooler.supabase.com \
--      -p 5432 -U postgres.pebqvacukggzgbdpnpab -d postgres -f p8-son-paket-uygula.sql > p8-uygula-pilot-log.txt 2>&1
--  Yerel sınama: -v yerel_beklenen=evet (yalnız supabase_admin rolü OLMAYAN sunucuda) + beklenen dosyalar aynı adla yerel içerikle.
-- =====================================================================================================================
\set ON_ERROR_STOP 1
\if :{?onay}
\else
  \set onay ''
\endif
\if :{?yerel_beklenen}
\else
  \set yerel_beklenen hayir
\endif
select :'onay' = 'UYGULA' as p8u_onay \gset
\if :p8u_onay
\else
  \echo 'DUR: bu dosya yalnız -v onay=UYGULA ile çalışır — hiçbir şey yapılmadı.'
  do $$ begin raise exception 'p8-uygula: onay=UYGULA verilmedi — DUR'; end $$;
\endif
-- Yerel sınama kipi (önkoşulda bağlantı korumasını atlar) gerçek Supabase'te KULLANILAMAZ.
select :'yerel_beklenen' = 'evet' and exists (select 1 from pg_roles where rolname = 'supabase_admin') as p8u_yerel_pilotta \gset
\if :p8u_yerel_pilotta
  \echo 'DUR: yerel_beklenen=evet bir Supabase sunucusunda verildi — hiçbir şey yapılmadı.'
  do $$ begin raise exception 'p8-uygula: yerel kip Supabase sunucusunda — DUR'; end $$;
\endif

\echo '== P8 UYGULA 1/8: önkoşul (salt okur; M12–M19 nesneleri VARSA durur)'
\ir p8-onkosul-salt-okur.sql

-- Karşılaştırma tabloları: oturuma özel, kalıcı değil.
create temp table p8u_beklenen_once (n bigint generated always as identity, s text);
create temp table p8u_beklenen_sonra (n bigint generated always as identity, s text);
create temp table p8u_gercek (n bigint generated always as identity, s text);
\copy p8u_beklenen_once(s) from 'p2-hak-beklenen-1.744.959-pg17-pebqvacukggzgbdpnpab.txt' with (format csv, delimiter E'\x01', quote E'\x02')
\copy p8u_beklenen_sonra(s) from 'p2-hak-beklenen-1.744.975-m12-m19-pg17-pebqvacukggzgbdpnpab.txt' with (format csv, delimiter E'\x01', quote E'\x02')
select (select count(*) from p8u_beklenen_once) as p8u_bo, (select count(*) from p8u_beklenen_sonra) as p8u_bs \gset
\echo 'beklenen|once_satir=' :p8u_bo '|sonra_satir=' :p8u_bs
-- Pilotta satır sayıları sabit (pilota özel dosyalar); yerel sınamada yerel beklenen kullanıldığı için yalnız boş olmaması aranır.
select (:'yerel_beklenen' = 'evet' and :p8u_bo > 0 and :p8u_bs > 0) or (:p8u_bo = 1313 and :p8u_bs = 1415) as p8u_beklenen_tamam \gset
\if :p8u_beklenen_tamam
\else
  \echo 'DUR: beklenen dosyalar eksik / farklı (1313 ve 1415 satır olmalı) — hiçbir şey açılmadı.'
  do $$ begin raise exception 'p8-uygula: beklenen dosya satır sayısı — DUR'; end $$;
\endif

\echo '== P8 UYGULA 2/8: P-2 (öncesi) → p8-uygula-1-oncesi.txt ve satır satır karşılaştırma (işlem DIŞI)'
\o p8-uygula-1-oncesi.txt
\ir p2-hak-envanteri-salt-okur.sql
\o
truncate p8u_gercek restart identity;
\copy p8u_gercek(s) from 'p8-uygula-1-oncesi.txt' with (format csv, delimiter E'\x01', quote E'\x02')
select count(*) filter (where rtrim(b.s, E'\r') is distinct from rtrim(g.s, E'\r')) as p8u_fark
  from p8u_beklenen_once b full join p8u_gercek g using (n) \gset
\echo 'once|fark_satir=' :p8u_fark
select coalesce(b.n, g.n) || '|beklenen=' || coalesce(b.s, '(yok)') || '|gercek=' || coalesce(rtrim(g.s, E'\r'), '(yok)')
  from p8u_beklenen_once b full join p8u_gercek g using (n)
 where rtrim(b.s, E'\r') is distinct from rtrim(g.s, E'\r') order by 1 limit 10;
select :p8u_fark = 0 as p8u_once_temiz \gset
\if :p8u_once_temiz
\else
  \echo 'DUR: kurulum öncesi hak envanteri pilota özel beklenenden farklı — hiçbir şey açılmadı.'
  do $$ begin raise exception 'p8-uygula: öncesi FARK — DUR'; end $$;
\endif

\echo '== P8 UYGULA 3/8: begin (tek işlem)'
begin;
set local lock_timeout = '5s';

\echo '== P8 UYGULA 4/8: kurulum M12 → M13 → M14 → M15 → M16 → M17 → M18 → M19'
\ir ../model2/M12-mali-fis-yetkisi.sql
\ir ../model2/M13-okuma-yetkisi.sql
\ir ../model2/M14-cop-yazma.sql
\ir ../model2/M15-onay-cek-erisim.sql
\ir ../model2/M16-tanim-silme-hakki.sql
\ir ../model2/M17-eski-tablo-haklari.sql
\ir ../model2/M18-onay-uygula.sql
\ir ../model2/M19-belge-bagli-okuma.sql

\echo '== P8 UYGULA 5/8: işlem içi nesne denetimi'
select (select string_agg(column_name::text, ',' order by column_name collate "C") from information_schema.columns
         where table_schema = 'public' and table_name = 'cek_gorselleri') as p8u_cek_sutun,
       (select count(*) from (values ('m12_mali_fis_karar'), ('m13__gorur'), ('cop_yaz'), ('cop_sil'), ('m15_onay_koru'), ('onay_karar_uygula'),
                                     ('m19__belge_carileri'), ('m19__stk2_fis_gorur'), ('m19_cari_ekleme_koru')) f(x)
         where exists (select 1 from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = f.x)) as p8u_islev,
       (select count(*) from (values ('m17_eski_tablo_hak'), ('cop_niyet'), ('onay_uygulama')) t(x) where to_regclass('public.' || t.x) is not null) as p8u_tablo,
       (select count(*) from pg_trigger where tgrelid = 'public.cariler'::regclass and tgname = 'm19_cari_ekleme_koru' and not tgisinternal and tgenabled = 'O') as p8u_tetik,
       (select count(*) from pg_policy where polname = 'm19_okuma' and polrelid in ('public.stk_hareket'::regclass, 'public.stk2_hareket'::regclass)) as p8u_politika,
       (select count(*) from (values ('stk2_hareket_v'), ('stk2_fis_v'), ('stk2_fis_kullanim_v')) v(x)
         where position('m19__stk2_fis_gorur' in pg_get_viewdef(('public.' || v.x)::regclass)) > 0) as p8u_gorunum,
       has_table_privilege('authenticated', 'public.stk2_eski_bakiye_v', 'select') as p8u_eski_bakiye_okur \gset
\echo 'kurulum|cek_gorselleri_sutunlari=' :p8u_cek_sutun '|islevler=' :p8u_islev '/9|tablolar=' :p8u_tablo '/3|M19_tetik=' :p8u_tetik '/1|M19_politika=' :p8u_politika '/2|M19_gorunum=' :p8u_gorunum '/3|stk2_eski_bakiye_v_okur=' :p8u_eski_bakiye_okur
select :'p8u_cek_sutun' = 'arka_yuz,id,on_yuz,surum' and :p8u_islev = 9 and :p8u_tablo = 3 and :p8u_tetik = 1 and :p8u_politika = 2 and :p8u_gorunum = 3
       and not :'p8u_eski_bakiye_okur'::boolean as p8u_kurulum_tamam \gset
\if :p8u_kurulum_tamam
\else
  \echo 'DUR: kurulum sonrası beklenen nesneler eksik — işlem geri alınıyor, COMMIT YOK.'
  do $$ begin raise exception 'p8-uygula: nesne denetimi FARK — DUR'; end $$;
\endif

\echo '== P8 UYGULA 6/8: P-2 (kurulum sonrası, işlem İÇİNDE) → p8-uygula-2-kurulum-sonrasi.txt ve satır satır karşılaştırma'
\o p8-uygula-2-kurulum-sonrasi.txt
\ir p2-hak-envanteri-salt-okur.sql
\o
truncate p8u_gercek restart identity;
\copy p8u_gercek(s) from 'p8-uygula-2-kurulum-sonrasi.txt' with (format csv, delimiter E'\x01', quote E'\x02')
select count(*) filter (where rtrim(b.s, E'\r') is distinct from rtrim(g.s, E'\r')) as p8u_fark
  from p8u_beklenen_sonra b full join p8u_gercek g using (n) \gset
\echo 'kurulum|fark_satir=' :p8u_fark
select coalesce(b.n, g.n) || '|beklenen=' || coalesce(b.s, '(yok)') || '|gercek=' || coalesce(rtrim(g.s, E'\r'), '(yok)')
  from p8u_beklenen_sonra b full join p8u_gercek g using (n)
 where rtrim(b.s, E'\r') is distinct from rtrim(g.s, E'\r') order by 1 limit 10;
select :p8u_fark = 0 as p8u_sonra_temiz \gset
\if :p8u_sonra_temiz
\else
  \echo 'DUR: kurulum sonrası hak envanteri beklenenden farklı — işlem geri alınıyor, COMMIT YOK.'
  do $$ begin raise exception 'p8-uygula: kurulum sonrası FARK — DUR'; end $$;
\endif

\echo '== P8 UYGULA 7/8: commit (KALICI)'
commit;

\echo '== P8 UYGULA 8/8: P-2 (commit sonrası) → p8-uygula-3-commit-sonrasi.txt ve yeniden karşılaştırma'
\o p8-uygula-3-commit-sonrasi.txt
\ir p2-hak-envanteri-salt-okur.sql
\o
truncate p8u_gercek restart identity;
\copy p8u_gercek(s) from 'p8-uygula-3-commit-sonrasi.txt' with (format csv, delimiter E'\x01', quote E'\x02')
select count(*) filter (where rtrim(b.s, E'\r') is distinct from rtrim(g.s, E'\r')) as p8u_fark
  from p8u_beklenen_sonra b full join p8u_gercek g using (n) \gset
\echo 'commit_sonrasi|fark_satir=' :p8u_fark
select coalesce(b.n, g.n) || '|beklenen=' || coalesce(b.s, '(yok)') || '|gercek=' || coalesce(rtrim(g.s, E'\r'), '(yok)')
  from p8u_beklenen_sonra b full join p8u_gercek g using (n)
 where rtrim(b.s, E'\r') is distinct from rtrim(g.s, E'\r') order by 1 limit 10;
drop table p8u_beklenen_once, p8u_beklenen_sonra, p8u_gercek;
select :p8u_fark = 0 as p8u_son_temiz \gset
\if :p8u_son_temiz
  \echo 'uygula|SONUC|kuruldu|commit_sonrasi_fark=0'
\else
  \echo 'DUR: COMMIT YAPILDI ama commit sonrası envanter beklenenden farklı — otomatik geri alma YOK; inceleme + ayrı geri dönüş kararı.'
  do $$ begin raise exception 'p8-uygula: commit sonrası FARK — DUR (kurulum kalıcı)'; end $$;
\endif
