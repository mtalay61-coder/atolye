-- =====================================================================================================================
--  PİLOT P-7 — SON PAKET (M12–M18) DENE: KUR + GERİ ALMA PROVASI, HEPSİ TEK İŞLEMDE, SONUNDA ROLLBACK (19 Aralık 2026, wplan 249 §16.7 / §16.10)
-- =====================================================================================================================
--  Kullanıcı (19 Aralık): "DENE'nin hangi dosyaları kapsadığını ve hepsinin sonunda geri alındığını açıkça göster. Herhangi bir farkta dur;
--  UYGULA çalıştırma." Bu dosyada UYGULA YOLU YOKTUR (commit deyimi yok; yalnız -v onay=DENE kabul edilir). UYGULA ayrı dosya + ayrı onay.
--
--  1.744.974 (wplan 249 §16.10; kullanıcı: "M18: M12–M17 ile aynı son pakete girsin … paket manifesti, önkoşul, DENE ve hak envanteri
--  güncellensin"): kuruluma M18-onay-uygula (M17'den sonra), geri alma provası 1'in BAŞINA M18-onay-uygula-geri-al eklendi (M18, M15'in
--  onaylar tablosuna ve m15__* işlevlerine bağlı → M15 geri alınmadan önce). Kurulum sonrası beklenen 974 dosyası; geri alma beklenenleri
--  971 dosyalarıyla AYNI kaldı (M18 geri alması iz bırakmaz — ölçüldü, cikti/p7-dene-yerel.txt).
--  KAPSAM (sıra; hepsi AYNI işlemin içinde):
--    0. p7-onkosul-salt-okur.sql (işlem DIŞI, salt okur) — FARK varsa hiçbir şey açılmadan DURUR.
--    1. P-2 envanteri → p7-dene-1-oncesi.txt                         (beklenen: p2-hak-beklenen-1.744.959-pg17.txt)
--    2. begin; lock_timeout 5 s (SEÇİM: pilotta biri tabloyu tutuyorsa beklemek yerine hata verip durur)
--    3. KURULUM: M12-mali-fis-yetkisi → M13-okuma-yetkisi → M14-cop-yazma → M15-onay-cek-erisim → M16-tanim-silme-hakki → M17-eski-tablo-haklari
--       → M18-onay-uygula (ilk kurulum: bakım engeli yok, M14-bakim-yazma-engeli-kaldir gerekmez)
--    4. İşlem içi denetim: işlevler / kayıt tabloları VAR (M18: onay_karar_uygula, onay_uygulama), cek_gorselleri sütunları =
--       arka_yuz,id,on_yuz,surum — değilse DURUR
--    5. P-2 envanteri → p7-dene-2-kurulum-sonrasi.txt                  (beklenen: p2-hak-beklenen-1.744.974-m12-m18-pg17.txt)
--    6. GERİ ALMA PROVASI (249 §16.5 geri dönüş planı 1): M18-geri-al → M17-geri-al → M16-geri-al → M15-geri-al
--       P-2 → p7-dene-3-geri-m15-m17.txt                               (beklenen: p2-hak-beklenen-1.744.971-geri-m15-m17-pg17.txt)
--    7. GERİ ALMA PROVASI (plan 2): M14-bakim-yazma-engeli → bekleyen niyet sayısı (0 olmalı; değilse DURUR) → M14-cop-yazma-geri-al →
--       M13-okuma-yetkisi-geri-al → M12-mali-fis-yetkisi-geri-al (o da ../guvenlik/186-b2-fis-tur-yetkisi-uygula.sql'i çağırır)
--       P-2 → p7-dene-4-geri-tam-engelli.txt                           (beklenen: p2-hak-beklenen-1.744.971-geri-tam-engelli-pg17.txt)
--    8. rollback;  — 3., 6., 7. adımlardaki HER ŞEY geri alınır (pilotta hiçbir değişiklik kalmaz).
--    9. P-2 envanteri → p7-dene-5-rollback-sonrasi.txt                 (beklenen: p7-dene-1-oncesi.txt ile BİREBİR aynı)
--   10. p7-onkosul-salt-okur.sql YENİDEN — işlev izi (649 | 7c26f4b1…), tablo / görünüm sayısı, M12–M18 nesneleri YOK, cek_gorselleri.surum YOK:
--       fark=0 olmalı (rollback'in kanıtı).
--  Herhangi bir adımda hata → ON_ERROR_STOP psql'den çıkar; açık işlem sunucuda kendiliğinden geri alınır (commit yolu yok).
--  Kurulum dosyalarında begin / commit / psql meta komutu yok (denetlendi: yalnız plpgsql `end;`); M12-geri-al'ın tek \ir'ı 186 dosyası, o da
--  işlem denetimi içermez. Bu yüzden içerideki dosyalar dış işlemi BÖLEMEZ.
--  DİKKAT: işlem süresince M12–M18'in dokunduğu tablolar (urunler, cariler, siparisler, uretim, tanimlar, cop, onaylar, cek_gorselleri …) için
--  kilit tutulur — pilotta kimse çalışmıyorken koşulur.
--  Çalıştırma (stok-v2/pilot klasöründen; parola psql'in -W sorusuyla, komuta / dosyaya YAZILMAZ):
--    psql -X -At -W -v ON_ERROR_STOP=1 -v proje=pebqvacukggzgbdpnpab -v onay=DENE -f p7-son-paket-dene.sql
--  Ardından beş diff (hepsi boş olmalı; Windows psql CRLF yazar → --strip-trailing-cr). İlk farkta DUR.
--  Yerel sınama: -v yerel_beklenen=evet (bağlantı koruması atlanır; PG 16'da 'bakim' satırı farklıdır).
-- =====================================================================================================================
\set ON_ERROR_STOP 1
\if :{?onay}
\else
  \set onay ''
\endif
select :'onay' = 'DENE' as p7_onay_dene \gset
\if :p7_onay_dene
\else
  \echo 'DUR: bu dosya yalnız -v onay=DENE ile çalışır (UYGULA yolu bu dosyada YOK) — hiçbir şey yapılmadı.'
  do $$ begin raise exception 'p7-dene: onay=DENE verilmedi — DUR'; end $$;
\endif

\echo '== P7 DENE 0/10: önkoşul (salt okur)'
\ir p7-onkosul-salt-okur.sql

\echo '== P7 DENE 1/10: P-2 envanteri (öncesi) → p7-dene-1-oncesi.txt'
\o p7-dene-1-oncesi.txt
\ir p2-hak-envanteri-salt-okur.sql
\o

\echo '== P7 DENE 2/10: begin (tek işlem; commit YOK)'
begin;
set local lock_timeout = '5s';

\echo '== P7 DENE 3/10: kurulum M12 → M13 → M14 → M15 → M16 → M17 → M18'
\ir ../model2/M12-mali-fis-yetkisi.sql
\ir ../model2/M13-okuma-yetkisi.sql
\ir ../model2/M14-cop-yazma.sql
\ir ../model2/M15-onay-cek-erisim.sql
\ir ../model2/M16-tanim-silme-hakki.sql
\ir ../model2/M17-eski-tablo-haklari.sql
\ir ../model2/M18-onay-uygula.sql

\echo '== P7 DENE 4/10: işlem içi denetim (kurulum sonrası)'
select (select string_agg(column_name::text, ',' order by column_name collate "C") from information_schema.columns
         where table_schema = 'public' and table_name = 'cek_gorselleri') as p7_cek_sutun,
       (select count(*) from (values ('m12_mali_fis_karar'), ('m13__gorur'), ('cop_yaz'), ('cop_sil'), ('m15_onay_koru'), ('onay_karar_uygula')) f(x)
         where exists (select 1 from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = f.x)) as p7_islev,
       (select count(*) from (values ('m17_eski_tablo_hak'), ('cop_niyet'), ('onay_uygulama')) t(x) where to_regclass('public.' || t.x) is not null) as p7_tablo \gset
\echo 'kurulum|cek_gorselleri_sutunlari=' :p7_cek_sutun '|M12_M18_islevleri=' :p7_islev '/6|M14_M18_tablolari=' :p7_tablo '/3'
select :'p7_cek_sutun' = 'arka_yuz,id,on_yuz,surum' and :p7_islev = 6 and :p7_tablo = 3 as p7_kurulum_tamam \gset
\if :p7_kurulum_tamam
\else
  \echo 'DUR: kurulum sonrası beklenen nesneler eksik (yukarıdaki satır) — işlem geri alınıyor.'
  do $$ begin raise exception 'p7-dene: kurulum denetimi FARK — DUR'; end $$;
\endif

\echo '== P7 DENE 5/10: P-2 envanteri (kurulum sonrası) → p7-dene-2-kurulum-sonrasi.txt'
\o p7-dene-2-kurulum-sonrasi.txt
\ir p2-hak-envanteri-salt-okur.sql
\o

\echo '== P7 DENE 6/10: geri alma provası 1 — M18 → M17 → M16 → M15'
\ir ../model2/M18-onay-uygula-geri-al.sql
\ir ../model2/M17-eski-tablo-haklari-geri-al.sql
\ir ../model2/M16-tanim-silme-hakki-geri-al.sql
\ir ../model2/M15-onay-cek-erisim-geri-al.sql
\o p7-dene-3-geri-m15-m17.txt
\ir p2-hak-envanteri-salt-okur.sql
\o

\echo '== P7 DENE 7/10: geri alma provası 2 — bakım engeli → M14 → M13 → M12'
\ir ../model2/M14-bakim-yazma-engeli.sql
select count(*) as p7_bekleyen_niyet from public.cop_niyet where yayin is null \gset
\echo 'geri|bekleyen_niyet=' :p7_bekleyen_niyet
select :p7_bekleyen_niyet = 0 as p7_niyet_yok \gset
\if :p7_niyet_yok
\else
  \echo 'DUR: bekleyen çöp niyeti var — arşiv kararı gerekir (249 §16.5 adım 2); işlem geri alınıyor.'
  do $$ begin raise exception 'p7-dene: bekleyen niyet var — DUR'; end $$;
\endif
\ir ../model2/M14-cop-yazma-geri-al.sql
\ir ../model2/M13-okuma-yetkisi-geri-al.sql
\ir ../model2/M12-mali-fis-yetkisi-geri-al.sql
\o p7-dene-4-geri-tam-engelli.txt
\ir p2-hak-envanteri-salt-okur.sql
\o

\echo '== P7 DENE 8/10: rollback (3., 6., 7. adımların tümü geri alınır)'
rollback;

\echo '== P7 DENE 9/10: P-2 envanteri (rollback sonrası) → p7-dene-5-rollback-sonrasi.txt'
\o p7-dene-5-rollback-sonrasi.txt
\ir p2-hak-envanteri-salt-okur.sql
\o

\echo '== P7 DENE 10/10: önkoşul YENİDEN (rollback kanıtı — fark=0 olmalı)'
\ir p7-onkosul-salt-okur.sql
\echo '== P7 DENE BİTTİ: pilotta değişiklik YOK (rollback). Şimdi beş diff — ilk farkta DUR; UYGULA ayrı onay.'
