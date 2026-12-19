-- =====================================================================================================================
--  PİLOT P-7 — SON PAKET (M12–M18) UYGULA: YALNIZ pebqvacukggzgbdpnpab PİLOTU, sabit paket c7b4e451 / manifest 1.744.974 (19 Aralık 2026; wplan 249 §16.13)
-- =====================================================================================================================
--  BU DOSYA KALICI KURULUM YAPAR (sonunda COMMIT). Yalnız kullanıcının AYRI UYGULA onayıyla çalıştırılır; hazırlandığı tur onay DEĞİLDİR.
--  §16.4 yetki seçimleri (S-1…S-8 M13'ün İÇİNDE) karara bağlanmadan çalıştırılmaz: M13 kurulursa o seçimler pilota girer.
--  Paket DEĞİŞTİRİLMEDİ: kurulan dosyalar c7b4e451'deki M12…M18 (manifest 26/26 ile doğrulanmış klondan, `\ir ../model2/…`). Bu dosya ve iki
--  pilota özel beklenen dosya plan dalındadır; kullanıcı klonun `stok-v2/pilot/` klasörüne kopyalar (sha256 249 §16.13'te).
--
--  SIRA (DENE ile aynı kurulum; geri alma provası YOK):
--    0. Korumalar: -v onay=UYGULA; bağlantı pilot (önkoşul satır 01 + proje kimliği); yerel sınama kipi pilotta reddedilir.
--    1. p7-onkosul-salt-okur.sql (işlem DIŞI, salt okur) — FARK varsa hiçbir şey açılmadan DURUR. M12–M18 nesneleri VARSA (ikinci çalıştırma) DURUR.
--    2. P-2 envanteri → p7-uygula-1-oncesi.txt; işlem DIŞINDA, beklenen `p2-hak-beklenen-1.744.959-pg17-pebqvacukggzgbdpnpab.txt` ile SATIR SATIR
--       karşılaştırılır (kullanıcının kabul ettiği üç satırlık postgres varsayılan hak farkı bu dosyanın İÇİNDE; süzgeç yok). Fark → DUR.
--    3. begin; lock_timeout 5 s.
--    4. KURULUM M12 → M13 → M14 → M15 → M16 → M17 → M18 (c7b4e451 dosyaları, değiştirilmeden).
--    5. İşlem içi nesne denetimi (DENE 4/10 ile aynı: 6/6 işlev, 3/3 tablo, cek_gorselleri sütunları) — değilse DUR (rollback).
--    6. P-2 → p7-uygula-2-kurulum-sonrasi.txt; İŞLEM İÇİNDE `p2-hak-beklenen-1.744.974-m12-m18-pg17-pebqvacukggzgbdpnpab.txt` ile satır satır;
--       tek satır fark → DUR (exception → işlem sunucuda geri alınır, COMMIT'e gelinmez).
--    7. commit;   ← tek kalıcı nokta.
--    8. P-2 → p7-uygula-3-commit-sonrasi.txt; aynı beklenenle yeniden karşılaştırma (COMMIT'in kalıcı ve aynı olduğunun kanıtı). Bu noktada fark
--       çıkarsa kurulum KALICIDIR → otomatik geri alma YOK; DUR + inceleme; geri dönüş (M18→…→M12 geri-al) ayrı karar.
--  Karşılaştırma yöntemi: çıktı psql'in kendi `\o` dosyasına yazılır, `\copy` ile oturuma özel GEÇİCİ tabloya (pg_temp, bağlantı kapanınca yok olur)
--  okunur, beklenen dosya da aynı yolla; satır numarasıyla birebir karşılaştırılır (yalnız satır sonu \r yok sayılır — Windows psql CRLF yazar).
--  Geçici tablo dışında hiçbir yazma yok; `\!`, `\c`, ters tırnak YOK (kabuk komutu çalıştırılmaz). `\copy` değişken açmadığı için dosya adları SABİT.
--  Çalıştırma (klonun stok-v2/pilot klasöründen; parola yalnız -W sorusuna):
--    PGSSLMODE=require psql -X -At -W -v ON_ERROR_STOP=1 -v proje=pebqvacukggzgbdpnpab -v onay=UYGULA -h aws-1-eu-west-1.pooler.supabase.com \
--      -p 5432 -U postgres.pebqvacukggzgbdpnpab -d postgres -f p7-son-paket-uygula.sql > p7-uygula-pilot-log.txt 2>&1
--  Yerel sınama: -v yerel_beklenen=evet (yalnız supabase_admin rolü OLMAYAN sunucuda kabul edilir) + beklenen dosyalar aynı adla yerel içerikle.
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
select :'onay' = 'UYGULA' as p7u_onay \gset
\if :p7u_onay
\else
  \echo 'DUR: bu dosya yalnız -v onay=UYGULA ile çalışır — hiçbir şey yapılmadı.'
  do $$ begin raise exception 'p7-uygula: onay=UYGULA verilmedi — DUR'; end $$;
\endif
-- Yerel sınama kipi (önkoşulda bağlantı korumasını atlar) gerçek Supabase'te KULLANILAMAZ.
select :'yerel_beklenen' = 'evet' and exists (select 1 from pg_roles where rolname = 'supabase_admin') as p7u_yerel_pilotta \gset
\if :p7u_yerel_pilotta
  \echo 'DUR: yerel_beklenen=evet bir Supabase sunucusunda verildi — hiçbir şey yapılmadı.'
  do $$ begin raise exception 'p7-uygula: yerel kip Supabase sunucusunda — DUR'; end $$;
\endif

\echo '== P7 UYGULA 1/8: önkoşul (salt okur; M12–M18 nesneleri VARSA durur)'
\ir p7-onkosul-salt-okur.sql

-- Karşılaştırma tabloları: oturuma özel, kalıcı değil.
create temp table p7u_beklenen_once (n bigint generated always as identity, s text);
create temp table p7u_beklenen_sonra (n bigint generated always as identity, s text);
create temp table p7u_gercek (n bigint generated always as identity, s text);
\copy p7u_beklenen_once(s) from 'p2-hak-beklenen-1.744.959-pg17-pebqvacukggzgbdpnpab.txt' with (format csv, delimiter E'\x01', quote E'\x02')
\copy p7u_beklenen_sonra(s) from 'p2-hak-beklenen-1.744.974-m12-m18-pg17-pebqvacukggzgbdpnpab.txt' with (format csv, delimiter E'\x01', quote E'\x02')
select (select count(*) from p7u_beklenen_once) as p7u_bo, (select count(*) from p7u_beklenen_sonra) as p7u_bs \gset
\echo 'beklenen|once_satir=' :p7u_bo '|sonra_satir=' :p7u_bs
-- Pilotta satır sayıları sabit (pilota özel dosyalar); yerel sınamada yerel beklenen kullanıldığı için yalnız boş olmaması aranır.
select (:'yerel_beklenen' = 'evet' and :p7u_bo > 0 and :p7u_bs > 0) or (:p7u_bo = 1313 and :p7u_bs = 1410) as p7u_beklenen_tamam \gset
\if :p7u_beklenen_tamam
\else
  \echo 'DUR: beklenen dosyalar eksik / farklı (1313 ve 1410 satır olmalı) — hiçbir şey açılmadı.'
  do $$ begin raise exception 'p7-uygula: beklenen dosya satır sayısı — DUR'; end $$;
\endif

\echo '== P7 UYGULA 2/8: P-2 (öncesi) → p7-uygula-1-oncesi.txt ve satır satır karşılaştırma (işlem DIŞI)'
\o p7-uygula-1-oncesi.txt
\ir p2-hak-envanteri-salt-okur.sql
\o
truncate p7u_gercek restart identity;
\copy p7u_gercek(s) from 'p7-uygula-1-oncesi.txt' with (format csv, delimiter E'\x01', quote E'\x02')
select count(*) filter (where rtrim(b.s, E'\r') is distinct from rtrim(g.s, E'\r')) as p7u_fark
  from p7u_beklenen_once b full join p7u_gercek g using (n) \gset
\echo 'once|fark_satir=' :p7u_fark
select coalesce(b.n, g.n) || '|beklenen=' || coalesce(b.s, '(yok)') || '|gercek=' || coalesce(rtrim(g.s, E'\r'), '(yok)')
  from p7u_beklenen_once b full join p7u_gercek g using (n)
 where rtrim(b.s, E'\r') is distinct from rtrim(g.s, E'\r') order by 1 limit 10;
select :p7u_fark = 0 as p7u_once_temiz \gset
\if :p7u_once_temiz
\else
  \echo 'DUR: kurulum öncesi hak envanteri pilota özel beklenenden farklı — hiçbir şey açılmadı.'
  do $$ begin raise exception 'p7-uygula: öncesi FARK — DUR'; end $$;
\endif

\echo '== P7 UYGULA 3/8: begin (tek işlem)'
begin;
set local lock_timeout = '5s';

\echo '== P7 UYGULA 4/8: kurulum M12 → M13 → M14 → M15 → M16 → M17 → M18'
\ir ../model2/M12-mali-fis-yetkisi.sql
\ir ../model2/M13-okuma-yetkisi.sql
\ir ../model2/M14-cop-yazma.sql
\ir ../model2/M15-onay-cek-erisim.sql
\ir ../model2/M16-tanim-silme-hakki.sql
\ir ../model2/M17-eski-tablo-haklari.sql
\ir ../model2/M18-onay-uygula.sql

\echo '== P7 UYGULA 5/8: işlem içi nesne denetimi'
select (select string_agg(column_name::text, ',' order by column_name collate "C") from information_schema.columns
         where table_schema = 'public' and table_name = 'cek_gorselleri') as p7u_cek_sutun,
       (select count(*) from (values ('m12_mali_fis_karar'), ('m13__gorur'), ('cop_yaz'), ('cop_sil'), ('m15_onay_koru'), ('onay_karar_uygula')) f(x)
         where exists (select 1 from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = f.x)) as p7u_islev,
       (select count(*) from (values ('m17_eski_tablo_hak'), ('cop_niyet'), ('onay_uygulama')) t(x) where to_regclass('public.' || t.x) is not null) as p7u_tablo \gset
\echo 'kurulum|cek_gorselleri_sutunlari=' :p7u_cek_sutun '|M12_M18_islevleri=' :p7u_islev '/6|M14_M18_tablolari=' :p7u_tablo '/3'
select :'p7u_cek_sutun' = 'arka_yuz,id,on_yuz,surum' and :p7u_islev = 6 and :p7u_tablo = 3 as p7u_kurulum_tamam \gset
\if :p7u_kurulum_tamam
\else
  \echo 'DUR: kurulum sonrası beklenen nesneler eksik — işlem geri alınıyor, COMMIT YOK.'
  do $$ begin raise exception 'p7-uygula: nesne denetimi FARK — DUR'; end $$;
\endif

\echo '== P7 UYGULA 6/8: P-2 (kurulum sonrası, işlem İÇİNDE) → p7-uygula-2-kurulum-sonrasi.txt ve satır satır karşılaştırma'
\o p7-uygula-2-kurulum-sonrasi.txt
\ir p2-hak-envanteri-salt-okur.sql
\o
truncate p7u_gercek restart identity;
\copy p7u_gercek(s) from 'p7-uygula-2-kurulum-sonrasi.txt' with (format csv, delimiter E'\x01', quote E'\x02')
select count(*) filter (where rtrim(b.s, E'\r') is distinct from rtrim(g.s, E'\r')) as p7u_fark
  from p7u_beklenen_sonra b full join p7u_gercek g using (n) \gset
\echo 'kurulum|fark_satir=' :p7u_fark
select coalesce(b.n, g.n) || '|beklenen=' || coalesce(b.s, '(yok)') || '|gercek=' || coalesce(rtrim(g.s, E'\r'), '(yok)')
  from p7u_beklenen_sonra b full join p7u_gercek g using (n)
 where rtrim(b.s, E'\r') is distinct from rtrim(g.s, E'\r') order by 1 limit 10;
select :p7u_fark = 0 as p7u_sonra_temiz \gset
\if :p7u_sonra_temiz
\else
  \echo 'DUR: kurulum sonrası hak envanteri beklenenden farklı — işlem geri alınıyor, COMMIT YOK.'
  do $$ begin raise exception 'p7-uygula: kurulum sonrası FARK — DUR'; end $$;
\endif

\echo '== P7 UYGULA 7/8: commit (KALICI)'
commit;

\echo '== P7 UYGULA 8/8: P-2 (commit sonrası) → p7-uygula-3-commit-sonrasi.txt ve yeniden karşılaştırma'
\o p7-uygula-3-commit-sonrasi.txt
\ir p2-hak-envanteri-salt-okur.sql
\o
truncate p7u_gercek restart identity;
\copy p7u_gercek(s) from 'p7-uygula-3-commit-sonrasi.txt' with (format csv, delimiter E'\x01', quote E'\x02')
select count(*) filter (where rtrim(b.s, E'\r') is distinct from rtrim(g.s, E'\r')) as p7u_fark
  from p7u_beklenen_sonra b full join p7u_gercek g using (n) \gset
\echo 'commit_sonrasi|fark_satir=' :p7u_fark
select coalesce(b.n, g.n) || '|beklenen=' || coalesce(b.s, '(yok)') || '|gercek=' || coalesce(rtrim(g.s, E'\r'), '(yok)')
  from p7u_beklenen_sonra b full join p7u_gercek g using (n)
 where rtrim(b.s, E'\r') is distinct from rtrim(g.s, E'\r') order by 1 limit 10;
drop table p7u_beklenen_once, p7u_beklenen_sonra, p7u_gercek;
select :p7u_fark = 0 as p7u_son_temiz \gset
\if :p7u_son_temiz
  \echo 'uygula|SONUC|kuruldu|commit_sonrasi_fark=0'
\else
  \echo 'DUR: COMMIT YAPILDI ama commit sonrası envanter beklenenden farklı — otomatik geri alma YOK; inceleme + ayrı geri dönüş kararı.'
  do $$ begin raise exception 'p7-uygula: commit sonrası FARK — DUR (kurulum kalıcı)'; end $$;
\endif
