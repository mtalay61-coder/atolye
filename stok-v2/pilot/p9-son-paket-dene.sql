-- =====================================================================================================================
--  PİLOT P-9 — SON PAKET (M12–M20) DENE: KUR + GERİ ALMA PROVASI, HEPSİ TEK İŞLEMDE, SONUNDA ROLLBACK (20 Aralık 2026, wplan 249 §16.17)
-- =====================================================================================================================
--  P-8 DENE'sinin (p8-son-paket-dene.sql — pilotta 19 Aralık'ta çalıştı, kanıt olarak durur) AYNISI + M20. Bu dosyada UYGULA YOLU YOKTUR
--  (commit deyimi yok; yalnız -v onay=DENE kabul edilir). UYGULA ayrı dosya + ayrı onay.
--  Kullanıcı (20 Aralık): "Hedefli testlerden sonra yeni manifest ve envanteri sabitle. Ardından son adayda bir kez tam regresyon; pilotta
--  tek güncel DENE planla. Yeni özellik ekleme, UYGULA çalıştırma."
--  KAPSAM (sıra; hepsi AYNI işlemin içinde):
--    0. p9-onkosul-salt-okur.sql (işlem DIŞI, salt okur; 18 satır) — FARK varsa hiçbir şey açılmadan DURUR.
--    1. P-2 envanteri → p9-dene-1-oncesi.txt                         (beklenen: 959 pilota özel)
--    2. begin; lock_timeout 5 s
--    3. KURULUM: M12 → M13 → M14 → M15 → M16 → M17 → M18 → M19 → M20-stok-okuma-daralt
--    4. İşlem içi denetim: P-8'in denetimi (9 işlev, 3 tablo, cek_gorselleri, M19 tetik / politika / görünüm, stk2_eski_bakiye_v) + M20:
--       4 m20 işlevi (m20__car_siparis_bagli dahil) + car_hareket kuralı sipariş bağına bağlı + 2 siparis_no dizini (§16.19) + 3 işlev gövdesi md5, işlev hakları, 4 tablonun sahibi = işlev sahibi ve FORCE RLS kapalı (§16.22); 13 m20__*_ic görünümü (authenticated / anon hak YOK); 13 ince görünümde authenticated YALNIZ SELECT, anon hak YOK;
--       2 m20_okuma politikası; stk2_uretim_geri_engel tanımlayıcı; 18 G-1 nesnesinde authenticated SELECT YOK; siparisler'in 3 defter
--       sütununda authenticated SELECT YOK — değilse DURUR
--    5. P-2 envanteri → p9-dene-2-kurulum-sonrasi.txt                  (beklenen: 976-m12-m20 pilota özel)
--    6. GERİ ALMA PROVASI 0: M20-geri-al; m20 izi KALMADI denetimi
--       P-2 → p9-dene-3-geri-m20.txt                                   (beklenen: 975-m12-m19 pilota özel)
--    7. GERİ ALMA PROVASI 1: M19-geri-al; M19 izi KALMADI denetimi
--       P-2 → p9-dene-4-geri-m19.txt                                   (beklenen: 974-m12-m18 pilota özel)
--    8. GERİ ALMA PROVASI 2: M18 → M17 → M16 → M15 geri-al
--       P-2 → p9-dene-5-geri-m15-m17.txt                               (beklenen: 971-geri-m15-m17 pilota özel)
--    9. GERİ ALMA PROVASI 3: M14-bakim-yazma-engeli → bekleyen niyet 0 → M14 → M13 → M12 geri-al
--       P-2 → p9-dene-6-geri-tam-engelli.txt                           (beklenen: 971-geri-tam-engelli pilota özel)
--   10. rollback;  — 3., 6., 7., 8., 9. adımlardaki HER ŞEY geri alınır.
--   11. P-2 envanteri → p9-dene-7-rollback-sonrasi.txt                 (beklenen: p9-dene-1-oncesi.txt ile BİREBİR aynı)
--   12. p9-onkosul-salt-okur.sql YENİDEN — fark=0 olmalı (rollback'in kanıtı).
--  Pilotta beklenen dosyalar pilota özgü olanlardır (wplan stok-v2/pilot-pebqvacukggzgbdpnpab/, kabul edilmiş 3 satırlık postgres
--  varsayılan hak farkı içlerinde AÇIKÇA yazılı; genel süzgeç YOK).
--  Kurulum dosyalarında begin / commit / psql meta komutu yok; M20 ve geri-al'ı da öyle (denetlendi). İçerideki dosyalar dış işlemi BÖLEMEZ.
--  DİKKAT: işlem süresince dokunulan tablolar için kilit tutulur — pilotta kimse çalışmıyorken koşulur.
--  Çalıştırma (stok-v2/pilot klasöründen; parola psql'in -W sorusuyla, komuta / dosyaya YAZILMAZ):
--    psql -X -At -W -v ON_ERROR_STOP=1 -v proje=pebqvacukggzgbdpnpab -v onay=DENE -f p9-son-paket-dene.sql
--  Ardından yedi diff (--strip-trailing-cr). İlk beklenmeyen farkta DUR. Yerel sınama: -v yerel_beklenen=evet.
-- =====================================================================================================================
\set ON_ERROR_STOP 1
\if :{?onay}
\else
  \set onay ''
\endif
select :'onay' = 'DENE' as p9_onay_dene \gset
\if :p9_onay_dene
\else
  \echo 'DUR: bu dosya yalnız -v onay=DENE ile çalışır (UYGULA yolu bu dosyada YOK) — hiçbir şey yapılmadı.'
  do $$ begin raise exception 'p9-dene: onay=DENE verilmedi — DUR'; end $$;
\endif
\ir p9-onkosul-salt-okur.sql

\echo '== P9 DENE 1/12: P-2 envanteri (öncesi) → p9-dene-1-oncesi.txt'
\o p9-dene-1-oncesi.txt
\ir p2-hak-envanteri-salt-okur.sql
\o

\echo '== P9 DENE 2/12: begin (tek işlem; commit YOK)'
begin;
set local lock_timeout = '5s';

\echo '== P9 DENE 3/12: kurulum M12 → M13 → M14 → M15 → M16 → M17 → M18 → M19 → M20'
\ir ../model2/M12-mali-fis-yetkisi.sql
\ir ../model2/M13-okuma-yetkisi.sql
\ir ../model2/M14-cop-yazma.sql
\ir ../model2/M15-onay-cek-erisim.sql
\ir ../model2/M16-tanim-silme-hakki.sql
\ir ../model2/M17-eski-tablo-haklari.sql
\ir ../model2/M18-onay-uygula.sql
\ir ../model2/M19-belge-bagli-okuma.sql
\ir ../model2/M20-stok-okuma-daralt.sql

\echo '== P9 DENE 4/12: işlem içi denetim (kurulum sonrası)'
select (select string_agg(column_name::text, ',' order by column_name collate "C") from information_schema.columns
         where table_schema = 'public' and table_name = 'cek_gorselleri') as p9_cek_sutun,
       (select count(*) from (values ('m12_mali_fis_karar'), ('m13__gorur'), ('cop_yaz'), ('cop_sil'), ('m15_onay_koru'), ('onay_karar_uygula'),
                                     ('m19__belge_carileri'), ('m19__stk2_fis_gorur'), ('m19_cari_ekleme_koru')) f(x)
         where exists (select 1 from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = f.x)) as p9_islev,
       (select count(*) from (values ('m17_eski_tablo_hak'), ('cop_niyet'), ('onay_uygulama')) t(x) where to_regclass('public.' || t.x) is not null) as p9_tablo,
       (select count(*) from pg_trigger where tgrelid = 'public.cariler'::regclass and tgname = 'm19_cari_ekleme_koru' and not tgisinternal and tgenabled = 'O') as p9_tetik,
       (select count(*) from pg_policy where polname = 'm19_okuma' and polrelid in ('public.stk_hareket'::regclass, 'public.stk2_hareket'::regclass)) as p9_politika,
       (select count(*) from (values ('stk2_hareket_v'), ('stk2_fis_v'), ('stk2_fis_kullanim_v')) v(x)
         where position('m19__stk2_fis_gorur' in pg_get_viewdef(('public.' || v.x)::regclass)) > 0) as p9_gorunum,
       has_table_privilege('authenticated', 'public.stk2_eski_bakiye_v', 'select') as p9_eski_bakiye_okur \gset
\echo 'kurulum|cek_gorselleri_sutunlari=' :p9_cek_sutun '|islevler=' :p9_islev '/9|tablolar=' :p9_tablo '/3|M19_tetik=' :p9_tetik '/1|M19_politika=' :p9_politika '/2|M19_gorunum=' :p9_gorunum '/3|stk2_eski_bakiye_v_okur=' :p9_eski_bakiye_okur
select :'p9_cek_sutun' = 'arka_yuz,id,on_yuz,surum' and :p9_islev = 9 and :p9_tablo = 3 and :p9_tetik = 1 and :p9_politika = 2 and :p9_gorunum = 3
       and not :'p9_eski_bakiye_okur'::boolean as p9_kurulum_tamam \gset
\if :p9_kurulum_tamam
\else
  \echo 'DUR: kurulum sonrası beklenen nesneler eksik (yukarıdaki satır) — işlem geri alınıyor.'
  do $$ begin raise exception 'p9-dene: kurulum denetimi FARK — DUR'; end $$;
\endif
-- M20 işlem içi denetimi (yukarıdaki P-8 denetimi M19'un görünüm kuralını stk2_fis_v üzerinde de arar: M20 sonrası stk2_fis_v'nin
-- kuralı da m19__stk2_fis_gorur'dur — ince görünümde — bu yüzden 3/3 beklenir; ölçüldü).
select (select count(*) from pg_proc p where p.pronamespace = 'public'::regnamespace
         and p.proname in ('m20__fis_hareket_kis', 'm20__siparis_defter_maskele', 'm20__stk2_uretim_geri_engel_ic', 'm20__car_siparis_bagli')) as p9_m20_islev,
       -- §16.19 sipariş bağı: car_hareket okuma kuralı m20__car_siparis_bagli'yi kullanır, siparis_no'yu tek başına bağ saymaz
       (select count(*) from pg_policy where polrelid = 'public.car_hareket'::regclass and polname = 'm13_okuma'
         and position('m20__car_siparis_bagli' in pg_get_expr(polqual, polrelid)) > 0
         and position('siparis_no IS NOT NULL' in pg_get_expr(polqual, polrelid)) = 0) as p9_m20_s6,
       (select count(*) from pg_class where relnamespace = 'public'::regnamespace and relkind = 'i'
         and relname in ('m20__siparisler_siparis_no_ix', 'm20__uretim_siparis_no_ix')) as p9_m20_dizin,
       -- §16.22 işlev gövdesi: sipariş bağı işlevi + onu kullanan iki okuma işlevi BEKLENEN metinde (md5(prosrc); yerel PG16'da ölçüldü,
       -- prosrc dosyadaki metindir → sürümden bağımsız)
       (select count(*) from (values ('public.m20__car_siparis_bagli(text)', 'ccb6ddeadc50fd73dd78df9386aeb779'),
                                     ('public.cari_hareketleri_oku(text[],integer,integer)', '53161b0c1d673775e382afa4b4f59806'),
                                     ('public.m20__fis_hareket_kis(jsonb,boolean,boolean,boolean,boolean)', 'bb8a8628cde7bb45b5bdfe8459520fba')) b(f, m)
         join pg_proc p on p.oid = to_regprocedure(b.f) where md5(p.prosrc) = b.m) as p9_m20_govde,
       -- §16.22 çalıştırma hakkı: tanımlayıcı, search_path sabit; authenticated çalıştırır (tablo kuralı kullanıcı haklarıyla değerlenir —
       -- hak yoksa herkesin car_hareket okuması hata verir), anon / PUBLIC çalıştıramaz
       (select count(*) from pg_proc p where p.oid = to_regprocedure('public.m20__car_siparis_bagli(text)') and p.prosecdef
         and p.proconfig = array['search_path=public']
         and has_function_privilege('authenticated', p.oid, 'execute') and not has_function_privilege('anon', p.oid, 'execute')
         and not exists (select 1 from aclexplode(p.proacl) a where a.grantee = 0)) as p9_m20_hak,
       -- §16.22 sahiplik: işlev car_hareket'in KENDİ kuralı içinden car_hareket / siparisler / uretim / stk_fis okur → tablo sahibi işlev
       -- sahibiyle aynı ve FORCE RLS kapalı olmalı (yoksa satır kuralı içerde de uygulanır: sonsuz özyineleme ya da eksik sonuç). Yerelde
       -- ölçülemeyen pilot koşulu (inceleme bulgusu) burada ölçülür.
       (select count(*) from pg_class c, pg_proc p where p.oid = to_regprocedure('public.m20__car_siparis_bagli(text)')
         and c.oid in ('public.car_hareket'::regclass, 'public.siparisler'::regclass, 'public.uretim'::regclass, 'public.stk_fis'::regclass)
         and c.relowner = p.proowner and not c.relforcerowsecurity) as p9_m20_sahip,
       (select count(*) from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'v' and c.relname like 'm20\_\_stk2\_%\_ic'
         and not has_table_privilege('authenticated', c.oid, 'select') and not has_table_privilege('anon', c.oid, 'select')) as p9_m20_ic,
       (select count(*) from (values ('stk2_bakiye_v'), ('stk2_depo_durum_v'), ('stk2_ayirma_oneri_v'), ('stk2_kabul_v'), ('stk2_usta_v'),
                                     ('stk2_uretim_ihtiyac_v'), ('stk2_uretim_tuketim_v'), ('stk2_ihtiyac_v'), ('stk2_tahsis_v'), ('stk2_yolda_v'),
                                     ('stk2_ihtiyac_fis_v'), ('stk2_kalem_esleme_v'), ('stk2_fis_v')) v(x)
         where has_table_privilege('authenticated', ('public.' || v.x)::regclass, 'select')
           and not has_table_privilege('authenticated', ('public.' || v.x)::regclass, 'insert, update, delete, truncate, references, trigger')
           and not has_table_privilege('anon', ('public.' || v.x)::regclass, 'select, insert, update, delete, truncate, references, trigger')
           and position('m20__' in pg_get_viewdef(('public.' || v.x)::regclass)) > 0) as p9_m20_ince,
       (select count(*) from pg_policy where polname = 'm20_okuma' and polpermissive = false
         and polrelid in ('public.stk2_usta_hareket'::regclass, 'public.stk2_fis'::regclass)) as p9_m20_politika,
       (select bool_and(prosecdef) from pg_proc where oid in ('public.stk2_uretim_geri_engel(text)'::regprocedure, 'public.m20__stk2_uretim_geri_engel_ic(text)'::regprocedure)) as p9_m20_engel_tanimlayici,
       (select count(*) from (values ('stk_bakiye'), ('stk2_tahsis_bakiye'), ('stk2_tahsis_kaynak_bag'), ('stk2_yolda_bakiye'), ('stk2_yolda_kaynak_bag'),
                                     ('stk2_yolda_coz_belge'), ('stk_tahsis'), ('stk_yolda_bag'), ('stk2_usta_bakiye'), ('stk2_usta_kaynak_bag'),
                                     ('stk2_uretim_fire'), ('stk2_ihtiyac'), ('stk2_kalem_esleme'), ('stk_kaynak_bag'), ('stk2_uretim_fire_v'),
                                     ('stk2_denetim_v'), ('stk2_a2_denetim_v'), ('stk2_a5_denetim_v')) g(x)
         where not has_table_privilege('authenticated', ('public.' || g.x)::regclass, 'select')
           and not has_any_column_privilege('authenticated', ('public.' || g.x)::regclass, 'select')
           and not has_any_column_privilege('anon', ('public.' || g.x)::regclass, 'select')) as p9_m20_g1,
       (select count(*) from (values ('defter_tercihi'), ('kayit_para_birimi'), ('kayit_kurlari')) s(x)
         where not has_column_privilege('authenticated', 'public.siparisler', s.x, 'select')) as p9_m20_s4 \gset
\echo 'kurulum_m20|islev=' :p9_m20_islev '/4|S6_siparis_bagi_kurali=' :p9_m20_s6 '/1|siparis_no_dizini=' :p9_m20_dizin '/2|islev_govdesi=' :p9_m20_govde '/3|islev_hak=' :p9_m20_hak '/1|tablo_sahibi_ve_force_kapali=' :p9_m20_sahip '/4|ic_gorunum_kapali=' :p9_m20_ic '/13|ince_gorunum_yalniz_select=' :p9_m20_ince '/13|politika=' :p9_m20_politika '/2|engel_tanimlayici=' :p9_m20_engel_tanimlayici '|G1_kapali=' :p9_m20_g1 '/18|S4_defter_sutun_kapali=' :p9_m20_s4 '/3'
select :p9_m20_islev = 4 and :p9_m20_s6 = 1 and :p9_m20_dizin = 2 and :p9_m20_govde = 3 and :p9_m20_hak = 1 and :p9_m20_sahip = 4 and :p9_m20_ic = 13 and :p9_m20_ince = 13 and :p9_m20_politika = 2 and :'p9_m20_engel_tanimlayici'::boolean
       and :p9_m20_g1 = 18 and :p9_m20_s4 = 3 as p9_m20_tamam \gset
\if :p9_m20_tamam
\else
  \echo 'DUR: M20 kurulum denetimi FARK (yukarıdaki satır) — işlem geri alınıyor.'
  do $$ begin raise exception 'p9-dene: M20 kurulum denetimi FARK — DUR'; end $$;
\endif

\echo '== P9 DENE 5/12: P-2 envanteri (kurulum sonrası) → p9-dene-2-kurulum-sonrasi.txt'
\o p9-dene-2-kurulum-sonrasi.txt
\ir p2-hak-envanteri-salt-okur.sql
\o

\echo '== P9 DENE 6/12: geri alma provası 0 — M20'
\ir ../model2/M20-stok-okuma-daralt-geri-al.sql
select (select count(*) from pg_proc where pronamespace = 'public'::regnamespace and proname like 'm20\_\_%')
     + (select count(*) from pg_class where relnamespace = 'public'::regnamespace and relname like 'm20\_\_%')
     + (select count(*) from pg_policy where polname = 'm20_okuma')
     + (select count(*) from pg_proc where oid = 'public.stk2_uretim_geri_engel(text)'::regprocedure and prosecdef) as p9_m20_iz \gset
\echo 'geri0|M20_islev_gorunum_politika_tanimlayici_izi=' :p9_m20_iz
select :p9_m20_iz = 0 as p9_m20_temiz \gset
\if :p9_m20_temiz
\else
  \echo 'DUR: M20 geri alındıktan sonra iz kaldı — işlem geri alınıyor.'
  do $$ begin raise exception 'p9-dene: M20 geri alma izi — DUR'; end $$;
\endif
\o p9-dene-3-geri-m20.txt
\ir p2-hak-envanteri-salt-okur.sql
\o

\echo '== P9 DENE 7/12: geri alma provası 1 — M19'
\ir ../model2/M19-belge-bagli-okuma-geri-al.sql
select (select count(*) from pg_trigger where tgrelid = 'public.cariler'::regclass and tgname = 'm19_cari_ekleme_koru')
     + (select count(*) from pg_policy where polname = 'm19_okuma')
     + (select count(*) from (values ('stk2_hareket_v'), ('stk2_fis_v'), ('stk2_fis_kullanim_v')) v(x)
         where position('m19__' in pg_get_viewdef(('public.' || v.x)::regclass)) > 0) as p9_m19_iz \gset
\echo 'geri1|M19_tetik_politika_gorunum_izi=' :p9_m19_iz
select :p9_m19_iz = 0 as p9_m19_temiz \gset
\if :p9_m19_temiz
\else
  \echo 'DUR: M19 geri alındıktan sonra iz kaldı — işlem geri alınıyor.'
  do $$ begin raise exception 'p9-dene: M19 geri alma izi — DUR'; end $$;
\endif
\o p9-dene-4-geri-m19.txt
\ir p2-hak-envanteri-salt-okur.sql
\o

\echo '== P9 DENE 8/12: geri alma provası 2 — M18 → M17 → M16 → M15'
\ir ../model2/M18-onay-uygula-geri-al.sql
\ir ../model2/M17-eski-tablo-haklari-geri-al.sql
\ir ../model2/M16-tanim-silme-hakki-geri-al.sql
\ir ../model2/M15-onay-cek-erisim-geri-al.sql
\o p9-dene-5-geri-m15-m17.txt
\ir p2-hak-envanteri-salt-okur.sql
\o

\echo '== P9 DENE 9/12: geri alma provası 3 — bakım engeli → M14 → M13 → M12'
\ir ../model2/M14-bakim-yazma-engeli.sql
select count(*) as p9_bekleyen_niyet from public.cop_niyet where yayin is null \gset
\echo 'geri|bekleyen_niyet=' :p9_bekleyen_niyet
select :p9_bekleyen_niyet = 0 as p9_niyet_yok \gset
\if :p9_niyet_yok
\else
  \echo 'DUR: bekleyen çöp niyeti var — arşiv kararı gerekir (249 §16.5 adım 2); işlem geri alınıyor.'
  do $$ begin raise exception 'p9-dene: bekleyen niyet var — DUR'; end $$;
\endif
\ir ../model2/M14-cop-yazma-geri-al.sql
\ir ../model2/M13-okuma-yetkisi-geri-al.sql
\ir ../model2/M12-mali-fis-yetkisi-geri-al.sql
\o p9-dene-6-geri-tam-engelli.txt
\ir p2-hak-envanteri-salt-okur.sql
\o

\echo '== P9 DENE 10/12: rollback (3., 6., 7., 8., 9. adımların tümü geri alınır)'
rollback;

\echo '== P9 DENE 11/12: P-2 envanteri (rollback sonrası) → p9-dene-7-rollback-sonrasi.txt'
\o p9-dene-7-rollback-sonrasi.txt
\ir p2-hak-envanteri-salt-okur.sql
\o

\echo '== P9 DENE 12/12: önkoşul YENİDEN (rollback kanıtı — fark=0 olmalı)'
\ir p9-onkosul-salt-okur.sql
\echo '== P9 DENE BİTTİ: pilotta değişiklik YOK (rollback). Şimdi yedi diff — ilk beklenmeyen farkta DUR; UYGULA ayrı onay.'
