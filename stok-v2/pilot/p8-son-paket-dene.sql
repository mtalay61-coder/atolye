-- =====================================================================================================================
--  PİLOT P-8 — SON PAKET (M12–M19) DENE: KUR + GERİ ALMA PROVASI, HEPSİ TEK İŞLEMDE, SONUNDA ROLLBACK (19 Aralık 2026, wplan 249 §16.14)
-- =====================================================================================================================
--  P-7 DENE'sinin (p7-son-paket-dene.sql — pilotta 19 Aralık'ta çalıştı, kanıt olarak durur) AYNISI + M19. Bu dosyada UYGULA YOLU YOKTUR
--  (commit deyimi yok; yalnız -v onay=DENE kabul edilir). UYGULA ayrı dosya + ayrı onay.
--  Kullanıcı (19 Aralık): "Değişen yolları hedefli sına, yeni sabit paket ve envanteri hazırla. Önceki kanıtları koru. Paket değiştiği için
--  gerekli pilot provasını planla; henüz UYGULA yapma."
--  KAPSAM (sıra; hepsi AYNI işlemin içinde):
--    0. p8-onkosul-salt-okur.sql (işlem DIŞI, salt okur; 16 satır) — FARK varsa hiçbir şey açılmadan DURUR.
--    1. P-2 envanteri → p8-dene-1-oncesi.txt                         (beklenen: p2-hak-beklenen-1.744.959-pg17.txt)
--    2. begin; lock_timeout 5 s
--    3. KURULUM: M12 → M13 → M14 → M15 → M16 → M17 → M18 → M19-belge-bagli-okuma
--    4. İşlem içi denetim: P-7'nin 6 işlevi + M19'un 3 işlevi = 9; 3 kayıt tablosu; cek_gorselleri sütunları; M19 tetiği (cariler,
--       m19_cari_ekleme_koru), iki politika (stk_hareket / stk2_hareket m19_okuma), üç görünüm kuralı (stk2_hareket_v, stk2_fis_v,
--       stk2_fis_kullanim_v tanımında m19__stk2_fis_gorur), stk2_eski_bakiye_v authenticated okuma YOK — değilse DURUR
--    5. P-2 envanteri → p8-dene-2-kurulum-sonrasi.txt                  (beklenen: p2-hak-beklenen-1.744.975-m12-m19-pg17.txt)
--    6. GERİ ALMA PROVASI 0: M19-geri-al; tetik / politika / görünüm kuralı KALMADI denetimi
--       P-2 → p8-dene-3-geri-m19.txt                                   (beklenen: p2-hak-beklenen-1.744.974-m12-m18-pg17.txt)
--    7. GERİ ALMA PROVASI 1: M18 → M17 → M16 → M15 geri-al
--       P-2 → p8-dene-4-geri-m15-m17.txt                               (beklenen: p2-hak-beklenen-1.744.971-geri-m15-m17-pg17.txt)
--    8. GERİ ALMA PROVASI 2: M14-bakim-yazma-engeli → bekleyen niyet 0 → M14 → M13 → M12 geri-al
--       P-2 → p8-dene-5-geri-tam-engelli.txt                           (beklenen: p2-hak-beklenen-1.744.971-geri-tam-engelli-pg17.txt)
--    9. rollback;  — 3., 6., 7., 8. adımlardaki HER ŞEY geri alınır.
--   10. P-2 envanteri → p8-dene-6-rollback-sonrasi.txt                 (beklenen: p8-dene-1-oncesi.txt ile BİREBİR aynı)
--   11. p8-onkosul-salt-okur.sql YENİDEN — fark=0 olmalı (rollback'in kanıtı).
--  Pilotta beklenen dosyalar pilota özgü olanlardır (wplan stok-v2/pilot-pebqvacukggzgbdpnpab/, kabul edilmiş 3 satırlık postgres
--  varsayılan hak farkı içlerinde AÇIKÇA yazılı; genel süzgeç YOK).
--  Kurulum dosyalarında begin / commit / psql meta komutu yok; M19 ve geri-al'ı da öyle (denetlendi). İçerideki dosyalar dış işlemi BÖLEMEZ.
--  DİKKAT: işlem süresince dokunulan tablolar için kilit tutulur — pilotta kimse çalışmıyorken koşulur.
--  Çalıştırma (stok-v2/pilot klasöründen; parola psql'in -W sorusuyla, komuta / dosyaya YAZILMAZ):
--    psql -X -At -W -v ON_ERROR_STOP=1 -v proje=pebqvacukggzgbdpnpab -v onay=DENE -f p8-son-paket-dene.sql
--  Ardından altı diff (--strip-trailing-cr). İlk beklenmeyen farkta DUR. Yerel sınama: -v yerel_beklenen=evet.
-- =====================================================================================================================
\set ON_ERROR_STOP 1
\if :{?onay}
\else
  \set onay ''
\endif
select :'onay' = 'DENE' as p8_onay_dene \gset
\if :p8_onay_dene
\else
  \echo 'DUR: bu dosya yalnız -v onay=DENE ile çalışır (UYGULA yolu bu dosyada YOK) — hiçbir şey yapılmadı.'
  do $$ begin raise exception 'p8-dene: onay=DENE verilmedi — DUR'; end $$;
\endif
\ir p8-onkosul-salt-okur.sql

\echo '== P8 DENE 1/11: P-2 envanteri (öncesi) → p8-dene-1-oncesi.txt'
\o p8-dene-1-oncesi.txt
\ir p2-hak-envanteri-salt-okur.sql
\o

\echo '== P8 DENE 2/11: begin (tek işlem; commit YOK)'
begin;
set local lock_timeout = '5s';

\echo '== P8 DENE 3/11: kurulum M12 → M13 → M14 → M15 → M16 → M17 → M18 → M19'
\ir ../model2/M12-mali-fis-yetkisi.sql
\ir ../model2/M13-okuma-yetkisi.sql
\ir ../model2/M14-cop-yazma.sql
\ir ../model2/M15-onay-cek-erisim.sql
\ir ../model2/M16-tanim-silme-hakki.sql
\ir ../model2/M17-eski-tablo-haklari.sql
\ir ../model2/M18-onay-uygula.sql
\ir ../model2/M19-belge-bagli-okuma.sql

\echo '== P8 DENE 4/11: işlem içi denetim (kurulum sonrası)'
select (select string_agg(column_name::text, ',' order by column_name collate "C") from information_schema.columns
         where table_schema = 'public' and table_name = 'cek_gorselleri') as p8_cek_sutun,
       (select count(*) from (values ('m12_mali_fis_karar'), ('m13__gorur'), ('cop_yaz'), ('cop_sil'), ('m15_onay_koru'), ('onay_karar_uygula'),
                                     ('m19__belge_carileri'), ('m19__stk2_fis_gorur'), ('m19_cari_ekleme_koru')) f(x)
         where exists (select 1 from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = f.x)) as p8_islev,
       (select count(*) from (values ('m17_eski_tablo_hak'), ('cop_niyet'), ('onay_uygulama')) t(x) where to_regclass('public.' || t.x) is not null) as p8_tablo,
       (select count(*) from pg_trigger where tgrelid = 'public.cariler'::regclass and tgname = 'm19_cari_ekleme_koru' and not tgisinternal and tgenabled = 'O') as p8_tetik,
       (select count(*) from pg_policy where polname = 'm19_okuma' and polrelid in ('public.stk_hareket'::regclass, 'public.stk2_hareket'::regclass)) as p8_politika,
       (select count(*) from (values ('stk2_hareket_v'), ('stk2_fis_v'), ('stk2_fis_kullanim_v')) v(x)
         where position('m19__stk2_fis_gorur' in pg_get_viewdef(('public.' || v.x)::regclass)) > 0) as p8_gorunum,
       has_table_privilege('authenticated', 'public.stk2_eski_bakiye_v', 'select') as p8_eski_bakiye_okur \gset
\echo 'kurulum|cek_gorselleri_sutunlari=' :p8_cek_sutun '|islevler=' :p8_islev '/9|tablolar=' :p8_tablo '/3|M19_tetik=' :p8_tetik '/1|M19_politika=' :p8_politika '/2|M19_gorunum=' :p8_gorunum '/3|stk2_eski_bakiye_v_okur=' :p8_eski_bakiye_okur
select :'p8_cek_sutun' = 'arka_yuz,id,on_yuz,surum' and :p8_islev = 9 and :p8_tablo = 3 and :p8_tetik = 1 and :p8_politika = 2 and :p8_gorunum = 3
       and not :'p8_eski_bakiye_okur'::boolean as p8_kurulum_tamam \gset
\if :p8_kurulum_tamam
\else
  \echo 'DUR: kurulum sonrası beklenen nesneler eksik (yukarıdaki satır) — işlem geri alınıyor.'
  do $$ begin raise exception 'p8-dene: kurulum denetimi FARK — DUR'; end $$;
\endif

\echo '== P8 DENE 5/11: P-2 envanteri (kurulum sonrası) → p8-dene-2-kurulum-sonrasi.txt'
\o p8-dene-2-kurulum-sonrasi.txt
\ir p2-hak-envanteri-salt-okur.sql
\o

\echo '== P8 DENE 6/11: geri alma provası 0 — M19'
\ir ../model2/M19-belge-bagli-okuma-geri-al.sql
select (select count(*) from pg_trigger where tgrelid = 'public.cariler'::regclass and tgname = 'm19_cari_ekleme_koru')
     + (select count(*) from pg_policy where polname = 'm19_okuma')
     + (select count(*) from (values ('stk2_hareket_v'), ('stk2_fis_v'), ('stk2_fis_kullanim_v')) v(x)
         where position('m19__' in pg_get_viewdef(('public.' || v.x)::regclass)) > 0) as p8_m19_iz \gset
\echo 'geri0|M19_tetik_politika_gorunum_izi=' :p8_m19_iz
select :p8_m19_iz = 0 as p8_m19_temiz \gset
\if :p8_m19_temiz
\else
  \echo 'DUR: M19 geri alındıktan sonra iz kaldı — işlem geri alınıyor.'
  do $$ begin raise exception 'p8-dene: M19 geri alma izi — DUR'; end $$;
\endif
\o p8-dene-3-geri-m19.txt
\ir p2-hak-envanteri-salt-okur.sql
\o

\echo '== P8 DENE 7/11: geri alma provası 1 — M18 → M17 → M16 → M15'
\ir ../model2/M18-onay-uygula-geri-al.sql
\ir ../model2/M17-eski-tablo-haklari-geri-al.sql
\ir ../model2/M16-tanim-silme-hakki-geri-al.sql
\ir ../model2/M15-onay-cek-erisim-geri-al.sql
\o p8-dene-4-geri-m15-m17.txt
\ir p2-hak-envanteri-salt-okur.sql
\o

\echo '== P8 DENE 8/11: geri alma provası 2 — bakım engeli → M14 → M13 → M12'
\ir ../model2/M14-bakim-yazma-engeli.sql
select count(*) as p8_bekleyen_niyet from public.cop_niyet where yayin is null \gset
\echo 'geri|bekleyen_niyet=' :p8_bekleyen_niyet
select :p8_bekleyen_niyet = 0 as p8_niyet_yok \gset
\if :p8_niyet_yok
\else
  \echo 'DUR: bekleyen çöp niyeti var — arşiv kararı gerekir (249 §16.5 adım 2); işlem geri alınıyor.'
  do $$ begin raise exception 'p8-dene: bekleyen niyet var — DUR'; end $$;
\endif
\ir ../model2/M14-cop-yazma-geri-al.sql
\ir ../model2/M13-okuma-yetkisi-geri-al.sql
\ir ../model2/M12-mali-fis-yetkisi-geri-al.sql
\o p8-dene-5-geri-tam-engelli.txt
\ir p2-hak-envanteri-salt-okur.sql
\o

\echo '== P8 DENE 9/11: rollback (3., 6., 7., 8. adımların tümü geri alınır)'
rollback;

\echo '== P8 DENE 10/11: P-2 envanteri (rollback sonrası) → p8-dene-6-rollback-sonrasi.txt'
\o p8-dene-6-rollback-sonrasi.txt
\ir p2-hak-envanteri-salt-okur.sql
\o

\echo '== P8 DENE 11/11: önkoşul YENİDEN (rollback kanıtı — fark=0 olmalı)'
\ir p8-onkosul-salt-okur.sql
\echo '== P8 DENE BİTTİ: pilotta değişiklik YOK (rollback). Şimdi altı diff — ilk beklenmeyen farkta DUR; UYGULA ayrı onay.'
