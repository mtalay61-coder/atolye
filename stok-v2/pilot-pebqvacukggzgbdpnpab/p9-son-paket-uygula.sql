-- =====================================================================================================================
--  PİLOT P-9 — SON PAKET (M12–M20) UYGULA: YALNIZ pebqvacukggzgbdpnpab PİLOTU; sabit paket = claude/model2-yerel
--  68d3eb9d6b794ac423e5c896f194448139bbabe9, manifest p9-paket-manifest-1.744.976.txt (34 dosya)   (20 Aralık 2026; wplan 249 §16.24)
-- =====================================================================================================================
--  BU DOSYA KALICI KURULUM YAPAR (sonunda COMMIT). Yalnız kullanıcının AYRI UYGULA onayıyla çalıştırılır; hazırlandığı tur onay DEĞİLDİR
--  (kullanıcı, 20 Aralık: "UYGULA dosyasını hazırla, çalıştırma … Kalıcı kurulum için ayrı onay bekle").
--  Kanıt zinciri: aynı paketin pilot P-9 DENE'si 20 Aralık'ta rc=0, yedi karşılaştırma AYNI, rollback (249 §16.23).
--  P-7 / P-8 UYGULA dosyaları KULLANILMAZ (paket değişti; kanıt olarak durur). Kurulan SQL sabit committeki M12…M20 dosyalarıdır
--  (`\ir ../model2/…`, DEĞİŞTİRİLMEDEN); nesne denetimi p9-son-paket-dene.sql 4/12 adımının METNİYLE aynıdır (yalnız değişken öneki p9u_).
--
--  SIRA (DENE ile aynı kurulum; geri alma provası YOK):
--    0. Korumalar: -v onay=UYGULA; -v proje=pebqvacukggzgbdpnpab (hedef proje); yerel sınama kipi Supabase sunucusunda reddedilir.
--    1. p9-onkosul-salt-okur.sql (18 satır; işlem DIŞI, salt okur) — bağlantı pilot projeye değilse ya da FARK varsa hiçbir şey açılmadan
--       DURUR; M12–M20 nesneleri VARSA (ikinci çalıştırma) DURUR.
--    2. Beklenen dosyalar okunur (1313 / 1421 satır); P-2 → p9-uygula-1-oncesi.txt, işlem DIŞINDA 959 pilota özel beklenenle satır satır.
--       Fark → DUR (işlem açılmadan).
--    3. begin; lock_timeout 5 s.
--    4. KURULUM M12 → M13 → M14 → M15 → M16 → M17 → M18 → M19 → M20.
--    5. İşlem içi nesne denetimi (DENE 4/12 ile aynı: P-8 nesneleri + M20 — sipariş bağı kuralı, iki dizin, üç işlev gövdesi md5, işlev hakkı,
--       dört tablonun sahibi / FORCE RLS kapalı, 13 iç / 13 ince görünüm, 2 politika, engel tanımlayıcı, G-1 18, S-4 3). Değilse DUR (COMMIT YOK).
--    6. P-2 → p9-uygula-2-kurulum-sonrasi.txt; İŞLEM İÇİNDE 976-m12-m20 pilota özel beklenenle satır satır; tek satır fark → DUR (COMMIT YOK).
--    7. commit;   ← TEK kalıcı nokta (dosyada tek üst düzey begin ve tek commit).
--    8. Commit sonrası SALT OKUNUR doğrulama: oturum varsayılanı "read only" yapılır (bundan sonra kalıcı tabloya yazma reddedilir; yalnız
--       oturumun geçici tablosuna okuma yapılır); nesne denetimi YENİDEN (aynı metin) + P-2 → p9-uygula-3-commit-sonrasi.txt, aynı beklenenle
--       satır satır. Fark çıkarsa kurulum KALICIDIR → otomatik geri alma YOK; DUR + inceleme + ayrı geri dönüş kararı.
--       Temizse son satır: uygula|SONUC|kuruldu|commit_sonrasi_nesne=tamam|commit_sonrasi_fark=0
--  Karşılaştırma yöntemi P-7 / P-8 UYGULA ile aynı (\o → \copy oturuma özel geçici tablo → satır numarasıyla; yalnız satır sonu \r yok
--  sayılır). `\!`, `\c`, ters tırnak YOK. `\copy` değişken açmadığı için dosya adları SABİT.
--  GEREKEN DOSYALAR (bu dosyayla AYNI klasörde = klonun stok-v2/pilot): p9-onkosul-salt-okur.sql, p2-hak-envanteri-salt-okur.sql (manifestte),
--    plan dalından: p2-hak-beklenen-1.744.959-pg17-pebqvacukggzgbdpnpab.txt, p2-hak-beklenen-1.744.976-m12-m20-pg17-pebqvacukggzgbdpnpab.txt.
--  Çalıştırma (klonun stok-v2/pilot klasöründen; parola yalnız -W sorusuna, komuta / dosyaya YAZILMAZ; pilotta kimse çalışmıyorken):
--    PGHOST=aws-1-eu-west-1.pooler.supabase.com PGPORT=5432 PGUSER=postgres.pebqvacukggzgbdpnpab PGDATABASE=postgres PGSSLMODE=require \
--      psql -X -At -W -v ON_ERROR_STOP=1 -v proje=pebqvacukggzgbdpnpab -v onay=UYGULA -f p9-son-paket-uygula.sql > p9-uygula-pilot-log.txt 2>&1; echo "rc=$?"
--  Yerel sınama: -v yerel_beklenen=evet (yalnız supabase_admin rolü OLMAYAN sunucuda) + beklenen dosyalar aynı adla yerel içerikle.
-- =====================================================================================================================
\set ON_ERROR_STOP 1
\if :{?onay}
\else
  \set onay ''
\endif
\if :{?proje}
\else
  \set proje ''
\endif
\if :{?yerel_beklenen}
\else
  \set yerel_beklenen hayir
\endif
select :'onay' = 'UYGULA' as p9u_onay \gset
\if :p9u_onay
\else
  \echo 'DUR: bu dosya yalnız -v onay=UYGULA ile çalışır — hiçbir şey yapılmadı.'
  do $$ begin raise exception 'p9-uygula: onay=UYGULA verilmedi — DUR'; end $$;
\endif
-- Yerel sınama kipi (önkoşulda bağlantı korumasını atlar) gerçek Supabase'te KULLANILAMAZ.
select :'yerel_beklenen' = 'evet' and exists (select 1 from pg_roles where rolname = 'supabase_admin') as p9u_yerel_pilotta \gset
\if :p9u_yerel_pilotta
  \echo 'DUR: yerel_beklenen=evet bir Supabase sunucusunda verildi — hiçbir şey yapılmadı.'
  do $$ begin raise exception 'p9-uygula: yerel kip Supabase sunucusunda — DUR'; end $$;
\endif
-- Hedef proje: -v proje pilot kimliği olmalı; bağlantı kullanıcısı / adresi bu kimliği içermeli ve sunucu Supabase olmalı (önkoşul aynı
-- denetimi yeniden yapar; burada ilk iş olarak ve açık satırla).
select :'yerel_beklenen' = 'evet'
    or (:'proje' = 'pebqvacukggzgbdpnpab'
        and (position('pebqvacukggzgbdpnpab' in :'USER') > 0 or position('pebqvacukggzgbdpnpab' in :'HOST') > 0)
        and exists (select 1 from pg_roles where rolname = 'supabase_admin')) as p9u_hedef \gset
\echo 'hedef|proje=' :proje '|kullanici=' :USER '|adres=' :HOST '|veritabani=' :DBNAME '|uygun=' :p9u_hedef
\if :p9u_hedef
\else
  \echo 'DUR: bağlantı pilot proje (pebqvacukggzgbdpnpab) değil ya da -v proje=pebqvacukggzgbdpnpab verilmedi — hiçbir şey yapılmadı.'
  do $$ begin raise exception 'p9-uygula: hedef proje değil — DUR'; end $$;
\endif

\echo '== P9 UYGULA 1/8: önkoşul (salt okur; FARK ya da M12–M20 nesneleri VARSA durur)'
\ir p9-onkosul-salt-okur.sql

-- Karşılaştırma tabloları: oturuma özel, kalıcı değil (bağlantı kapanınca yok olur). Commit sonrası okuma ayrı tabloya (truncate gerekmez —
-- 8. adım salt okur kipte).
create temp table p9u_beklenen_once (n bigint generated always as identity, s text);
create temp table p9u_beklenen_sonra (n bigint generated always as identity, s text);
create temp table p9u_gercek (n bigint generated always as identity, s text);
create temp table p9u_gercek_son (n bigint generated always as identity, s text);
\copy p9u_beklenen_once(s) from 'p2-hak-beklenen-1.744.959-pg17-pebqvacukggzgbdpnpab.txt' with (format csv, delimiter E'\x01', quote E'\x02')
\copy p9u_beklenen_sonra(s) from 'p2-hak-beklenen-1.744.976-m12-m20-pg17-pebqvacukggzgbdpnpab.txt' with (format csv, delimiter E'\x01', quote E'\x02')
select (select count(*) from p9u_beklenen_once) as p9u_bo, (select count(*) from p9u_beklenen_sonra) as p9u_bs \gset
\echo 'beklenen|once_satir=' :p9u_bo '|sonra_satir=' :p9u_bs
-- Pilotta satır sayıları sabit (pilota özel dosyalar); yerel sınamada yerel beklenen kullanıldığı için yalnız boş olmaması aranır.
select (:'yerel_beklenen' = 'evet' and :p9u_bo > 0 and :p9u_bs > 0) or (:p9u_bo = 1313 and :p9u_bs = 1421) as p9u_beklenen_tamam \gset
\if :p9u_beklenen_tamam
\else
  \echo 'DUR: beklenen dosyalar eksik / farklı (1313 ve 1421 satır olmalı) — hiçbir şey açılmadı.'
  do $$ begin raise exception 'p9-uygula: beklenen dosya satır sayısı — DUR'; end $$;
\endif

\echo '== P9 UYGULA 2/8: P-2 (öncesi) → p9-uygula-1-oncesi.txt ve satır satır karşılaştırma (işlem DIŞI)'
\o p9-uygula-1-oncesi.txt
\ir p2-hak-envanteri-salt-okur.sql
\o
\copy p9u_gercek(s) from 'p9-uygula-1-oncesi.txt' with (format csv, delimiter E'\x01', quote E'\x02')
select count(*) filter (where rtrim(b.s, E'\r') is distinct from rtrim(g.s, E'\r')) as p9u_fark
  from p9u_beklenen_once b full join p9u_gercek g using (n) \gset
\echo 'once|fark_satir=' :p9u_fark
select coalesce(b.n, g.n) || '|beklenen=' || coalesce(b.s, '(yok)') || '|gercek=' || coalesce(rtrim(g.s, E'\r'), '(yok)')
  from p9u_beklenen_once b full join p9u_gercek g using (n)
 where rtrim(b.s, E'\r') is distinct from rtrim(g.s, E'\r') order by 1 limit 10;
select :p9u_fark = 0 as p9u_once_temiz \gset
\if :p9u_once_temiz
\else
  \echo 'DUR: kurulum öncesi hak envanteri pilota özel beklenenden farklı — hiçbir şey açılmadı.'
  do $$ begin raise exception 'p9-uygula: öncesi FARK — DUR'; end $$;
\endif

\echo '== P9 UYGULA 3/8: begin (tek işlem)'
begin;
set local lock_timeout = '5s';

\echo '== P9 UYGULA 4/8: kurulum M12 → M13 → M14 → M15 → M16 → M17 → M18 → M19 → M20'
\ir ../model2/M12-mali-fis-yetkisi.sql
\ir ../model2/M13-okuma-yetkisi.sql
\ir ../model2/M14-cop-yazma.sql
\ir ../model2/M15-onay-cek-erisim.sql
\ir ../model2/M16-tanim-silme-hakki.sql
\ir ../model2/M17-eski-tablo-haklari.sql
\ir ../model2/M18-onay-uygula.sql
\ir ../model2/M19-belge-bagli-okuma.sql
\ir ../model2/M20-stok-okuma-daralt.sql

\echo '== P9 UYGULA 5/8: işlem içi nesne denetimi (DENE 4/12 ile aynı metin)'
select (select string_agg(column_name::text, ',' order by column_name collate "C") from information_schema.columns
         where table_schema = 'public' and table_name = 'cek_gorselleri') as p9u_cek_sutun,
       (select count(*) from (values ('m12_mali_fis_karar'), ('m13__gorur'), ('cop_yaz'), ('cop_sil'), ('m15_onay_koru'), ('onay_karar_uygula'),
                                     ('m19__belge_carileri'), ('m19__stk2_fis_gorur'), ('m19_cari_ekleme_koru')) f(x)
         where exists (select 1 from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = f.x)) as p9u_islev,
       (select count(*) from (values ('m17_eski_tablo_hak'), ('cop_niyet'), ('onay_uygulama')) t(x) where to_regclass('public.' || t.x) is not null) as p9u_tablo,
       (select count(*) from pg_trigger where tgrelid = 'public.cariler'::regclass and tgname = 'm19_cari_ekleme_koru' and not tgisinternal and tgenabled = 'O') as p9u_tetik,
       (select count(*) from pg_policy where polname = 'm19_okuma' and polrelid in ('public.stk_hareket'::regclass, 'public.stk2_hareket'::regclass)) as p9u_politika,
       (select count(*) from (values ('stk2_hareket_v'), ('stk2_fis_v'), ('stk2_fis_kullanim_v')) v(x)
         where position('m19__stk2_fis_gorur' in pg_get_viewdef(('public.' || v.x)::regclass)) > 0) as p9u_gorunum,
       has_table_privilege('authenticated', 'public.stk2_eski_bakiye_v', 'select') as p9u_eski_bakiye_okur \gset
\echo 'kurulum|cek_gorselleri_sutunlari=' :p9u_cek_sutun '|islevler=' :p9u_islev '/9|tablolar=' :p9u_tablo '/3|M19_tetik=' :p9u_tetik '/1|M19_politika=' :p9u_politika '/2|M19_gorunum=' :p9u_gorunum '/3|stk2_eski_bakiye_v_okur=' :p9u_eski_bakiye_okur
select :'p9u_cek_sutun' = 'arka_yuz,id,on_yuz,surum' and :p9u_islev = 9 and :p9u_tablo = 3 and :p9u_tetik = 1 and :p9u_politika = 2 and :p9u_gorunum = 3
       and not :'p9u_eski_bakiye_okur'::boolean as p9u_kurulum_tamam \gset
\if :p9u_kurulum_tamam
\else
  \echo 'DUR: kurulum sonrası beklenen nesneler eksik (yukarıdaki satır) — işlem geri alınıyor, COMMIT YOK.'
  do $$ begin raise exception 'p9-uygula: kurulum denetimi FARK — DUR'; end $$;
\endif
-- M20 işlem içi denetimi (yukarıdaki P-8 denetimi M19'un görünüm kuralını stk2_fis_v üzerinde de arar: M20 sonrası stk2_fis_v'nin
-- kuralı da m19__stk2_fis_gorur'dur — ince görünümde — bu yüzden 3/3 beklenir; ölçüldü).
select (select count(*) from pg_proc p where p.pronamespace = 'public'::regnamespace
         and p.proname in ('m20__fis_hareket_kis', 'm20__siparis_defter_maskele', 'm20__stk2_uretim_geri_engel_ic', 'm20__car_siparis_bagli')) as p9u_m20_islev,
       -- §16.19 sipariş bağı: car_hareket okuma kuralı m20__car_siparis_bagli'yi kullanır, siparis_no'yu tek başına bağ saymaz
       (select count(*) from pg_policy where polrelid = 'public.car_hareket'::regclass and polname = 'm13_okuma'
         and position('m20__car_siparis_bagli' in pg_get_expr(polqual, polrelid)) > 0
         and position('siparis_no IS NOT NULL' in pg_get_expr(polqual, polrelid)) = 0) as p9u_m20_s6,
       (select count(*) from pg_class where relnamespace = 'public'::regnamespace and relkind = 'i'
         and relname in ('m20__siparisler_siparis_no_ix', 'm20__uretim_siparis_no_ix')) as p9u_m20_dizin,
       -- §16.22 işlev gövdesi: sipariş bağı işlevi + onu kullanan iki okuma işlevi BEKLENEN metinde (md5(prosrc); yerel PG16'da ölçüldü,
       -- prosrc dosyadaki metindir → sürümden bağımsız)
       (select count(*) from (values ('public.m20__car_siparis_bagli(text)', 'ccb6ddeadc50fd73dd78df9386aeb779'),
                                     ('public.cari_hareketleri_oku(text[],integer,integer)', '53161b0c1d673775e382afa4b4f59806'),
                                     ('public.m20__fis_hareket_kis(jsonb,boolean,boolean,boolean,boolean)', 'bb8a8628cde7bb45b5bdfe8459520fba')) b(f, m)
         join pg_proc p on p.oid = to_regprocedure(b.f) where md5(p.prosrc) = b.m) as p9u_m20_govde,
       -- §16.22 çalıştırma hakkı: tanımlayıcı, search_path sabit; authenticated çalıştırır (tablo kuralı kullanıcı haklarıyla değerlenir —
       -- hak yoksa herkesin car_hareket okuması hata verir), anon / PUBLIC çalıştıramaz
       (select count(*) from pg_proc p where p.oid = to_regprocedure('public.m20__car_siparis_bagli(text)') and p.prosecdef
         and p.proconfig = array['search_path=public']
         and has_function_privilege('authenticated', p.oid, 'execute') and not has_function_privilege('anon', p.oid, 'execute')
         and not exists (select 1 from aclexplode(p.proacl) a where a.grantee = 0)) as p9u_m20_hak,
       -- §16.22 sahiplik: işlev car_hareket'in KENDİ kuralı içinden car_hareket / siparisler / uretim / stk_fis okur → tablo sahibi işlev
       -- sahibiyle aynı ve FORCE RLS kapalı olmalı (yoksa satır kuralı içerde de uygulanır: sonsuz özyineleme ya da eksik sonuç). Yerelde
       -- ölçülemeyen pilot koşulu (inceleme bulgusu) burada ölçülür.
       (select count(*) from pg_class c, pg_proc p where p.oid = to_regprocedure('public.m20__car_siparis_bagli(text)')
         and c.oid in ('public.car_hareket'::regclass, 'public.siparisler'::regclass, 'public.uretim'::regclass, 'public.stk_fis'::regclass)
         and c.relowner = p.proowner and not c.relforcerowsecurity) as p9u_m20_sahip,
       (select count(*) from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'v' and c.relname like 'm20\_\_stk2\_%\_ic'
         and not has_table_privilege('authenticated', c.oid, 'select') and not has_table_privilege('anon', c.oid, 'select')) as p9u_m20_ic,
       (select count(*) from (values ('stk2_bakiye_v'), ('stk2_depo_durum_v'), ('stk2_ayirma_oneri_v'), ('stk2_kabul_v'), ('stk2_usta_v'),
                                     ('stk2_uretim_ihtiyac_v'), ('stk2_uretim_tuketim_v'), ('stk2_ihtiyac_v'), ('stk2_tahsis_v'), ('stk2_yolda_v'),
                                     ('stk2_ihtiyac_fis_v'), ('stk2_kalem_esleme_v'), ('stk2_fis_v')) v(x)
         where has_table_privilege('authenticated', ('public.' || v.x)::regclass, 'select')
           and not has_table_privilege('authenticated', ('public.' || v.x)::regclass, 'insert, update, delete, truncate, references, trigger')
           and not has_table_privilege('anon', ('public.' || v.x)::regclass, 'select, insert, update, delete, truncate, references, trigger')
           and position('m20__' in pg_get_viewdef(('public.' || v.x)::regclass)) > 0) as p9u_m20_ince,
       (select count(*) from pg_policy where polname = 'm20_okuma' and polpermissive = false
         and polrelid in ('public.stk2_usta_hareket'::regclass, 'public.stk2_fis'::regclass)) as p9u_m20_politika,
       (select bool_and(prosecdef) from pg_proc where oid in ('public.stk2_uretim_geri_engel(text)'::regprocedure, 'public.m20__stk2_uretim_geri_engel_ic(text)'::regprocedure)) as p9u_m20_engel_tanimlayici,
       (select count(*) from (values ('stk_bakiye'), ('stk2_tahsis_bakiye'), ('stk2_tahsis_kaynak_bag'), ('stk2_yolda_bakiye'), ('stk2_yolda_kaynak_bag'),
                                     ('stk2_yolda_coz_belge'), ('stk_tahsis'), ('stk_yolda_bag'), ('stk2_usta_bakiye'), ('stk2_usta_kaynak_bag'),
                                     ('stk2_uretim_fire'), ('stk2_ihtiyac'), ('stk2_kalem_esleme'), ('stk_kaynak_bag'), ('stk2_uretim_fire_v'),
                                     ('stk2_denetim_v'), ('stk2_a2_denetim_v'), ('stk2_a5_denetim_v')) g(x)
         where not has_table_privilege('authenticated', ('public.' || g.x)::regclass, 'select')
           and not has_any_column_privilege('authenticated', ('public.' || g.x)::regclass, 'select')
           and not has_any_column_privilege('anon', ('public.' || g.x)::regclass, 'select')) as p9u_m20_g1,
       (select count(*) from (values ('defter_tercihi'), ('kayit_para_birimi'), ('kayit_kurlari')) s(x)
         where not has_column_privilege('authenticated', 'public.siparisler', s.x, 'select')) as p9u_m20_s4 \gset
\echo 'kurulum_m20|islev=' :p9u_m20_islev '/4|S6_siparis_bagi_kurali=' :p9u_m20_s6 '/1|siparis_no_dizini=' :p9u_m20_dizin '/2|islev_govdesi=' :p9u_m20_govde '/3|islev_hak=' :p9u_m20_hak '/1|tablo_sahibi_ve_force_kapali=' :p9u_m20_sahip '/4|ic_gorunum_kapali=' :p9u_m20_ic '/13|ince_gorunum_yalniz_select=' :p9u_m20_ince '/13|politika=' :p9u_m20_politika '/2|engel_tanimlayici=' :p9u_m20_engel_tanimlayici '|G1_kapali=' :p9u_m20_g1 '/18|S4_defter_sutun_kapali=' :p9u_m20_s4 '/3'
select :p9u_m20_islev = 4 and :p9u_m20_s6 = 1 and :p9u_m20_dizin = 2 and :p9u_m20_govde = 3 and :p9u_m20_hak = 1 and :p9u_m20_sahip = 4 and :p9u_m20_ic = 13 and :p9u_m20_ince = 13 and :p9u_m20_politika = 2 and :'p9u_m20_engel_tanimlayici'::boolean
       and :p9u_m20_g1 = 18 and :p9u_m20_s4 = 3 as p9u_m20_tamam \gset
\if :p9u_m20_tamam
\else
  \echo 'DUR: M20 kurulum denetimi FARK (yukarıdaki satır) — işlem geri alınıyor, COMMIT YOK.'
  do $$ begin raise exception 'p9-uygula: M20 kurulum denetimi FARK — DUR'; end $$;
\endif

\echo '== P9 UYGULA 6/8: P-2 (kurulum sonrası, işlem İÇİNDE) → p9-uygula-2-kurulum-sonrasi.txt ve satır satır karşılaştırma'
\o p9-uygula-2-kurulum-sonrasi.txt
\ir p2-hak-envanteri-salt-okur.sql
\o
truncate p9u_gercek restart identity;
\copy p9u_gercek(s) from 'p9-uygula-2-kurulum-sonrasi.txt' with (format csv, delimiter E'\x01', quote E'\x02')
select count(*) filter (where rtrim(b.s, E'\r') is distinct from rtrim(g.s, E'\r')) as p9u_fark
  from p9u_beklenen_sonra b full join p9u_gercek g using (n) \gset
\echo 'kurulum|fark_satir=' :p9u_fark
select coalesce(b.n, g.n) || '|beklenen=' || coalesce(b.s, '(yok)') || '|gercek=' || coalesce(rtrim(g.s, E'\r'), '(yok)')
  from p9u_beklenen_sonra b full join p9u_gercek g using (n)
 where rtrim(b.s, E'\r') is distinct from rtrim(g.s, E'\r') order by 1 limit 10;
select :p9u_fark = 0 as p9u_sonra_temiz \gset
\if :p9u_sonra_temiz
\else
  \echo 'DUR: kurulum sonrası hak envanteri beklenenden farklı — işlem geri alınıyor, COMMIT YOK.'
  do $$ begin raise exception 'p9-uygula: kurulum sonrası FARK — DUR'; end $$;
\endif

\echo '== P9 UYGULA 7/8: commit (KALICI)'
commit;

\echo '== P9 UYGULA 8/8: commit sonrası SALT OKUNUR doğrulama (nesne denetimi + P-2 → p9-uygula-3-commit-sonrasi.txt)'
-- Bundan sonraki her deyim salt okur işlemde koşar: kalıcı tabloya / kataloğa yazma reddedilir (yalnız oturumun geçici tablosuna \copy).
set session characteristics as transaction read only;
show transaction_read_only \gset p9u_
\echo 'dogrulama|salt_okur=' :p9u_transaction_read_only
select (select string_agg(column_name::text, ',' order by column_name collate "C") from information_schema.columns
         where table_schema = 'public' and table_name = 'cek_gorselleri') as p9u_cek_sutun,
       (select count(*) from (values ('m12_mali_fis_karar'), ('m13__gorur'), ('cop_yaz'), ('cop_sil'), ('m15_onay_koru'), ('onay_karar_uygula'),
                                     ('m19__belge_carileri'), ('m19__stk2_fis_gorur'), ('m19_cari_ekleme_koru')) f(x)
         where exists (select 1 from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = f.x)) as p9u_islev,
       (select count(*) from (values ('m17_eski_tablo_hak'), ('cop_niyet'), ('onay_uygulama')) t(x) where to_regclass('public.' || t.x) is not null) as p9u_tablo,
       (select count(*) from pg_trigger where tgrelid = 'public.cariler'::regclass and tgname = 'm19_cari_ekleme_koru' and not tgisinternal and tgenabled = 'O') as p9u_tetik,
       (select count(*) from pg_policy where polname = 'm19_okuma' and polrelid in ('public.stk_hareket'::regclass, 'public.stk2_hareket'::regclass)) as p9u_politika,
       (select count(*) from (values ('stk2_hareket_v'), ('stk2_fis_v'), ('stk2_fis_kullanim_v')) v(x)
         where position('m19__stk2_fis_gorur' in pg_get_viewdef(('public.' || v.x)::regclass)) > 0) as p9u_gorunum,
       has_table_privilege('authenticated', 'public.stk2_eski_bakiye_v', 'select') as p9u_eski_bakiye_okur \gset
\echo 'dogrulama|cek_gorselleri_sutunlari=' :p9u_cek_sutun '|islevler=' :p9u_islev '/9|tablolar=' :p9u_tablo '/3|M19_tetik=' :p9u_tetik '/1|M19_politika=' :p9u_politika '/2|M19_gorunum=' :p9u_gorunum '/3|stk2_eski_bakiye_v_okur=' :p9u_eski_bakiye_okur
select :'p9u_cek_sutun' = 'arka_yuz,id,on_yuz,surum' and :p9u_islev = 9 and :p9u_tablo = 3 and :p9u_tetik = 1 and :p9u_politika = 2 and :p9u_gorunum = 3
       and not :'p9u_eski_bakiye_okur'::boolean as p9u_kurulum_tamam \gset
\if :p9u_kurulum_tamam
\else
  \echo 'DUR: kurulum sonrası beklenen nesneler eksik (yukarıdaki satır) — COMMIT YAPILDI, otomatik geri alma YOK; inceleme + ayrı geri dönüş kararı.'
  do $$ begin raise exception 'p9-uygula: kurulum denetimi FARK (commit sonrası) — DUR'; end $$;
\endif
-- M20 denetimi (commit sonrası, salt okur; DENE / işlem içi denetimle aynı metin) (yukarıdaki P-8 denetimi M19'un görünüm kuralını stk2_fis_v üzerinde de arar: M20 sonrası stk2_fis_v'nin
-- kuralı da m19__stk2_fis_gorur'dur — ince görünümde — bu yüzden 3/3 beklenir; ölçüldü).
select (select count(*) from pg_proc p where p.pronamespace = 'public'::regnamespace
         and p.proname in ('m20__fis_hareket_kis', 'm20__siparis_defter_maskele', 'm20__stk2_uretim_geri_engel_ic', 'm20__car_siparis_bagli')) as p9u_m20_islev,
       -- §16.19 sipariş bağı: car_hareket okuma kuralı m20__car_siparis_bagli'yi kullanır, siparis_no'yu tek başına bağ saymaz
       (select count(*) from pg_policy where polrelid = 'public.car_hareket'::regclass and polname = 'm13_okuma'
         and position('m20__car_siparis_bagli' in pg_get_expr(polqual, polrelid)) > 0
         and position('siparis_no IS NOT NULL' in pg_get_expr(polqual, polrelid)) = 0) as p9u_m20_s6,
       (select count(*) from pg_class where relnamespace = 'public'::regnamespace and relkind = 'i'
         and relname in ('m20__siparisler_siparis_no_ix', 'm20__uretim_siparis_no_ix')) as p9u_m20_dizin,
       -- §16.22 işlev gövdesi: sipariş bağı işlevi + onu kullanan iki okuma işlevi BEKLENEN metinde (md5(prosrc); yerel PG16'da ölçüldü,
       -- prosrc dosyadaki metindir → sürümden bağımsız)
       (select count(*) from (values ('public.m20__car_siparis_bagli(text)', 'ccb6ddeadc50fd73dd78df9386aeb779'),
                                     ('public.cari_hareketleri_oku(text[],integer,integer)', '53161b0c1d673775e382afa4b4f59806'),
                                     ('public.m20__fis_hareket_kis(jsonb,boolean,boolean,boolean,boolean)', 'bb8a8628cde7bb45b5bdfe8459520fba')) b(f, m)
         join pg_proc p on p.oid = to_regprocedure(b.f) where md5(p.prosrc) = b.m) as p9u_m20_govde,
       -- §16.22 çalıştırma hakkı: tanımlayıcı, search_path sabit; authenticated çalıştırır (tablo kuralı kullanıcı haklarıyla değerlenir —
       -- hak yoksa herkesin car_hareket okuması hata verir), anon / PUBLIC çalıştıramaz
       (select count(*) from pg_proc p where p.oid = to_regprocedure('public.m20__car_siparis_bagli(text)') and p.prosecdef
         and p.proconfig = array['search_path=public']
         and has_function_privilege('authenticated', p.oid, 'execute') and not has_function_privilege('anon', p.oid, 'execute')
         and not exists (select 1 from aclexplode(p.proacl) a where a.grantee = 0)) as p9u_m20_hak,
       -- §16.22 sahiplik: işlev car_hareket'in KENDİ kuralı içinden car_hareket / siparisler / uretim / stk_fis okur → tablo sahibi işlev
       -- sahibiyle aynı ve FORCE RLS kapalı olmalı (yoksa satır kuralı içerde de uygulanır: sonsuz özyineleme ya da eksik sonuç). Yerelde
       -- ölçülemeyen pilot koşulu (inceleme bulgusu) burada ölçülür.
       (select count(*) from pg_class c, pg_proc p where p.oid = to_regprocedure('public.m20__car_siparis_bagli(text)')
         and c.oid in ('public.car_hareket'::regclass, 'public.siparisler'::regclass, 'public.uretim'::regclass, 'public.stk_fis'::regclass)
         and c.relowner = p.proowner and not c.relforcerowsecurity) as p9u_m20_sahip,
       (select count(*) from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'v' and c.relname like 'm20\_\_stk2\_%\_ic'
         and not has_table_privilege('authenticated', c.oid, 'select') and not has_table_privilege('anon', c.oid, 'select')) as p9u_m20_ic,
       (select count(*) from (values ('stk2_bakiye_v'), ('stk2_depo_durum_v'), ('stk2_ayirma_oneri_v'), ('stk2_kabul_v'), ('stk2_usta_v'),
                                     ('stk2_uretim_ihtiyac_v'), ('stk2_uretim_tuketim_v'), ('stk2_ihtiyac_v'), ('stk2_tahsis_v'), ('stk2_yolda_v'),
                                     ('stk2_ihtiyac_fis_v'), ('stk2_kalem_esleme_v'), ('stk2_fis_v')) v(x)
         where has_table_privilege('authenticated', ('public.' || v.x)::regclass, 'select')
           and not has_table_privilege('authenticated', ('public.' || v.x)::regclass, 'insert, update, delete, truncate, references, trigger')
           and not has_table_privilege('anon', ('public.' || v.x)::regclass, 'select, insert, update, delete, truncate, references, trigger')
           and position('m20__' in pg_get_viewdef(('public.' || v.x)::regclass)) > 0) as p9u_m20_ince,
       (select count(*) from pg_policy where polname = 'm20_okuma' and polpermissive = false
         and polrelid in ('public.stk2_usta_hareket'::regclass, 'public.stk2_fis'::regclass)) as p9u_m20_politika,
       (select bool_and(prosecdef) from pg_proc where oid in ('public.stk2_uretim_geri_engel(text)'::regprocedure, 'public.m20__stk2_uretim_geri_engel_ic(text)'::regprocedure)) as p9u_m20_engel_tanimlayici,
       (select count(*) from (values ('stk_bakiye'), ('stk2_tahsis_bakiye'), ('stk2_tahsis_kaynak_bag'), ('stk2_yolda_bakiye'), ('stk2_yolda_kaynak_bag'),
                                     ('stk2_yolda_coz_belge'), ('stk_tahsis'), ('stk_yolda_bag'), ('stk2_usta_bakiye'), ('stk2_usta_kaynak_bag'),
                                     ('stk2_uretim_fire'), ('stk2_ihtiyac'), ('stk2_kalem_esleme'), ('stk_kaynak_bag'), ('stk2_uretim_fire_v'),
                                     ('stk2_denetim_v'), ('stk2_a2_denetim_v'), ('stk2_a5_denetim_v')) g(x)
         where not has_table_privilege('authenticated', ('public.' || g.x)::regclass, 'select')
           and not has_any_column_privilege('authenticated', ('public.' || g.x)::regclass, 'select')
           and not has_any_column_privilege('anon', ('public.' || g.x)::regclass, 'select')) as p9u_m20_g1,
       (select count(*) from (values ('defter_tercihi'), ('kayit_para_birimi'), ('kayit_kurlari')) s(x)
         where not has_column_privilege('authenticated', 'public.siparisler', s.x, 'select')) as p9u_m20_s4 \gset
\echo 'dogrulama_m20|islev=' :p9u_m20_islev '/4|S6_siparis_bagi_kurali=' :p9u_m20_s6 '/1|siparis_no_dizini=' :p9u_m20_dizin '/2|islev_govdesi=' :p9u_m20_govde '/3|islev_hak=' :p9u_m20_hak '/1|tablo_sahibi_ve_force_kapali=' :p9u_m20_sahip '/4|ic_gorunum_kapali=' :p9u_m20_ic '/13|ince_gorunum_yalniz_select=' :p9u_m20_ince '/13|politika=' :p9u_m20_politika '/2|engel_tanimlayici=' :p9u_m20_engel_tanimlayici '|G1_kapali=' :p9u_m20_g1 '/18|S4_defter_sutun_kapali=' :p9u_m20_s4 '/3'
select :p9u_m20_islev = 4 and :p9u_m20_s6 = 1 and :p9u_m20_dizin = 2 and :p9u_m20_govde = 3 and :p9u_m20_hak = 1 and :p9u_m20_sahip = 4 and :p9u_m20_ic = 13 and :p9u_m20_ince = 13 and :p9u_m20_politika = 2 and :'p9u_m20_engel_tanimlayici'::boolean
       and :p9u_m20_g1 = 18 and :p9u_m20_s4 = 3 as p9u_m20_tamam \gset
\if :p9u_m20_tamam
\else
  \echo 'DUR: M20 kurulum denetimi FARK (yukarıdaki satır) — COMMIT YAPILDI, otomatik geri alma YOK; inceleme + ayrı geri dönüş kararı.'
  do $$ begin raise exception 'p9-uygula: M20 kurulum denetimi FARK (commit sonrası) — DUR'; end $$;
\endif
\o p9-uygula-3-commit-sonrasi.txt
\ir p2-hak-envanteri-salt-okur.sql
\o
\copy p9u_gercek_son(s) from 'p9-uygula-3-commit-sonrasi.txt' with (format csv, delimiter E'\x01', quote E'\x02')
select count(*) filter (where rtrim(b.s, E'\r') is distinct from rtrim(g.s, E'\r')) as p9u_fark
  from p9u_beklenen_sonra b full join p9u_gercek_son g using (n) \gset
\echo 'commit_sonrasi|fark_satir=' :p9u_fark
select coalesce(b.n, g.n) || '|beklenen=' || coalesce(b.s, '(yok)') || '|gercek=' || coalesce(rtrim(g.s, E'\r'), '(yok)')
  from p9u_beklenen_sonra b full join p9u_gercek_son g using (n)
 where rtrim(b.s, E'\r') is distinct from rtrim(g.s, E'\r') order by 1 limit 10;
select :p9u_fark = 0 as p9u_son_temiz \gset
\if :p9u_son_temiz
  \echo 'uygula|SONUC|kuruldu|commit_sonrasi_nesne=tamam|commit_sonrasi_fark=0'
\else
  \echo 'DUR: COMMIT YAPILDI ama commit sonrası envanter beklenenden farklı — otomatik geri alma YOK; inceleme + ayrı geri dönüş kararı.'
  do $$ begin raise exception 'p9-uygula: commit sonrası FARK — DUR (kurulum kalıcı)'; end $$;
\endif
