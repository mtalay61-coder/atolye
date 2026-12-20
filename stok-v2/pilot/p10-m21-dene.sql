-- =====================================================================================================================
--  PİLOT P-10 — M21 (kasa / banka silme tek sunucu işlemi) DENE: KUR + GERİ ALMA PROVASI, HEPSİ TEK İŞLEMDE, SONUNDA ROLLBACK
--  (21 Aralık 2026, wplan 249 §16.29). Sabit paket: claude/model2-yerel 94dd5929 (M21 + geri-al; aşağıdaki md5'ler).
-- =====================================================================================================================
--  Bu dosyada UYGULA YOLU YOKTUR (commit deyimi yok; yalnız -v onay=DENE kabul edilir). Kalıcı kurulum ayrı dosya + ayrı onay.
--  Kullanıcı (21 Aralık): "M21'in sabit commit, dosya özetleri, hak envanteri ve geri alma dosyasını doğrula; pilot kurulum provasını sun.
--  Kalıcı kurulum ayrı onayla."
--  SIRA:
--    0. Bağlantı ve önkoşul (işlem DIŞI, salt okur): pilot proje, rol postgres, PG 17, M20 kurulu, M21 YOK. Değilse DUR (hiçbir şey açılmaz).
--    1. P-2 envanteri → p10-dene-1-oncesi.txt          (beklenen: p2-hak-beklenen-1.744.976-m12-m20-pg17-pebqvacukggzgbdpnpab.txt)
--    2. begin; lock_timeout 5 s
--    3. KURULUM: ../model2/M21-kasa-sil-tek-islem.sql
--    4. İşlem içi denetim: 3 işlev (kasa_hesap_sil tanımlayıcı, m21__hata, m21_kasa_kapat_kapisi tanımlayıcı) + kas_hesap üzerinde
--       m21_kasa_kapat_kapisi tetiği (BEFORE UPDATE OF aktif) + haklar (kasa_hesap_sil: authenticated EXECUTE var, anon / PUBLIC yok;
--       iki iç işlev: authenticated / anon / PUBLIC yok) + iki kasa ve niyetleri DEĞİŞMEDİ (kanıt özeti aynı). Değilse DUR.
--    5. P-2 envanteri → p10-dene-2-kurulum-sonrasi.txt  (beklenen: p2-hak-beklenen-1.744.977-m12-m21-pg17-pebqvacukggzgbdpnpab.txt)
--    6. GERİ ALMA PROVASI: ../model2/M21-kasa-sil-tek-islem-geri-al.sql; M21 izi KALMADI denetimi
--       P-2 → p10-dene-3-geri-m21.txt                   (beklenen: 1. adımın beklenenine BİREBİR — 976-m12-m20 pilota özel)
--    7. rollback;  — 3. ve 6. adımlardaki HER ŞEY geri alınır.
--    8. P-2 → p10-dene-4-rollback-sonrasi.txt           (beklenen: p10-dene-1-oncesi.txt ile BİREBİR)
--  Kurulum / geri alma dosyalarında begin / commit / psql meta komutu yok (denetlendi) — dış işlemi BÖLEMEZ. M21 veri DEĞİŞTİRMEZ
--  (yalnız işlev + tetik); iki pilot kasası KH005 kapsamında DOKUNULMADAN kalır.
--  DİKKAT: işlem süresince kas_hesap üzerinde tetik kilidi tutulur — pilotta kimse çalışmıyorken ve pilot sunucusu kapalıyken koşulur.
--  Dosya özetleri (md5, CR'siz): M21-kasa-sil-tek-islem.sql 4ff1e5d16165cdb05cf1cfd92907ba2c ·
--    M21-kasa-sil-tek-islem-geri-al.sql ccea082ae15ab0cebb8dd036939ff79f · p2-hak-envanteri-salt-okur.sql (manifestteki ile aynı).
--  Çalıştırma (uygulama klonunun stok-v2/pilot klasöründen; parola psql'in -W sorusuyla, komuta / dosyaya YAZILMAZ):
--    psql -X -At -W -v ON_ERROR_STOP=1 -v proje=pebqvacukggzgbdpnpab -v onay=DENE -f p10-m21-dene.sql > p10-dene-log.txt 2>&1 ; echo rc=$?
--  Ardından dört diff (--strip-trailing-cr). İlk beklenmeyen farkta DUR. Yerel sınama: -v yerel_beklenen=evet.
-- =====================================================================================================================
\set ON_ERROR_STOP 1
\set QUIET 1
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
select :'onay' = 'DENE' as p10_onay_dene \gset
\if :p10_onay_dene
\else
  \echo 'DUR: bu dosya yalnız -v onay=DENE ile çalışır (UYGULA yolu bu dosyada YOK) — hiçbir şey yapılmadı.'
  do $$ begin raise exception 'p10-dene: onay=DENE verilmedi — DUR'; end $$;
\endif
select (:'yerel_beklenen' = 'evet')
    or (:'proje' = 'pebqvacukggzgbdpnpab'
        and (position('pebqvacukggzgbdpnpab' in :'USER') > 0 or position('pebqvacukggzgbdpnpab' in :'HOST') > 0)
        and exists (select 1 from pg_roles where rolname = 'supabase_admin')) as p10_baglanti \gset
\if :p10_baglanti
\else
  \echo 'DUR: bu bağlantı pilot proje (pebqvacukggzgbdpnpab) değil ya da -v proje=pebqvacukggzgbdpnpab verilmedi — hiçbir şey yapılmadı.'
  do $$ begin raise exception 'p10-dene: bağlantı pilot projeye değil — DUR'; end $$;
\endif

\echo '== P10 DENE 0/8: önkoşul (salt okur)'
select string_agg(s, E'\n' order by s) as p10_satirlar, bool_and(s like '%|UYGUN') as p10_onk_tamam from (
  select 'onk|rol|beklenen=postgres|gercek=' || current_user || '|' || case when current_user = 'postgres' then 'UYGUN' else 'FARK' end
  union all select 'onk|sunucu_pg17|' || case when current_setting('server_version_num')::int >= 170000 or :'yerel_beklenen' = 'evet' then 'UYGUN' else 'FARK:' || current_setting('server_version') end
  union all select 'onk|M20_kurulu|' || case when exists (select 1 from pg_proc where pronamespace = 'public'::regnamespace and proname = 'm20__car_siparis_bagli') then 'UYGUN' else 'FARK' end
  union all select 'onk|M14_cop_yaz_kas_yaz|' || case when to_regprocedure('public.cop_yaz(jsonb)') is not null and to_regprocedure('public.kas_yaz(jsonb)') is not null
                                                          and to_regclass('public.cop_niyet') is not null then 'UYGUN' else 'FARK' end
  union all select 'onk|M21_yok|' || case when not exists (select 1 from pg_proc where pronamespace = 'public'::regnamespace
                                                            and proname in ('kasa_hesap_sil', 'm21__hata', 'm21_kasa_kapat_kapisi'))
                                             and not exists (select 1 from pg_trigger where tgname = 'm21_kasa_kapat_kapisi') then 'UYGUN' else 'FARK' end
) q(s) \gset
\echo :p10_satirlar
\if :p10_onk_tamam
\else
  \echo 'DUR: önkoşul tutmadı (yukarıdaki FARK satırı) — hiçbir şey açılmadı.'
  do $$ begin raise exception 'p10-dene: önkoşul — DUR'; end $$;
\endif

\echo '== P10 DENE 1/8: P-2 envanteri (öncesi) → p10-dene-1-oncesi.txt'
\o p10-dene-1-oncesi.txt
\ir p2-hak-envanteri-salt-okur.sql
\o

\echo '== P10 DENE 2/8: begin (tek işlem; commit YOK)'
begin;
set local lock_timeout = '5s';
-- İki kasa + niyetleri: kurulumdan önceki özet (4. adımda aynı olmalı — M21 veri değiştirmez).
select md5(coalesce((select string_agg(to_jsonb(h)::text, '|' order by id) from public.kas_hesap h), '')
        || coalesce((select string_agg(id || coalesce(yayin::text, '-') || ozet, '|' order by id) from public.cop_niyet), '')
        || coalesce((select string_agg(id, '|' order by id) from public.cop), '')) as p10_veri_once \gset

\echo '== P10 DENE 3/8: kurulum M21'
\ir ../model2/M21-kasa-sil-tek-islem.sql

\echo '== P10 DENE 4/8: işlem içi nesne / hak / veri denetimi'
select string_agg(s, E'\n' order by s) as p10_satirlar, bool_and(s like '%|UYGUN') as p10_kur_tamam from (
  select 'kurulum|kasa_hesap_sil|' || case when exists (select 1 from pg_proc where oid = to_regprocedure('public.kasa_hesap_sil(jsonb)') and prosecdef)
         then 'UYGUN' else 'FARK' end
  union all select 'kurulum|m21_kasa_kapat_kapisi_islev|' || case when exists (select 1 from pg_proc where oid = to_regprocedure('public.m21_kasa_kapat_kapisi()') and prosecdef) then 'UYGUN' else 'FARK' end
  union all select 'kurulum|m21__hata|' || case when to_regprocedure('public.m21__hata(text,text)') is not null then 'UYGUN' else 'FARK' end
  union all select 'kurulum|tetik|' || case when exists (select 1 from pg_trigger t where t.tgrelid = 'public.kas_hesap'::regclass and t.tgname = 'm21_kasa_kapat_kapisi'
                                                          and not t.tgisinternal and t.tgenabled = 'O') then 'UYGUN' else 'FARK' end
  union all select 'kurulum|hak_kasa_hesap_sil|' || case when has_function_privilege('authenticated', 'public.kasa_hesap_sil(jsonb)', 'execute')
                                                           and not has_function_privilege('anon', 'public.kasa_hesap_sil(jsonb)', 'execute')
                                                           and not exists (select 1 from pg_proc p, aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
                                                                           where p.oid = 'public.kasa_hesap_sil(jsonb)'::regprocedure and a.grantee = 0) then 'UYGUN' else 'FARK' end
  union all select 'kurulum|hak_ic_islevler|' || case when not has_function_privilege('authenticated', 'public.m21__hata(text,text)', 'execute')
                                                        and not has_function_privilege('anon', 'public.m21__hata(text,text)', 'execute')
                                                        and not has_function_privilege('authenticated', 'public.m21_kasa_kapat_kapisi()', 'execute')
                                                        and not has_function_privilege('anon', 'public.m21_kasa_kapat_kapisi()', 'execute') then 'UYGUN' else 'FARK' end
  union all select 'kurulum|veri_degismedi|' || case when md5(coalesce((select string_agg(to_jsonb(h)::text, '|' order by id) from public.kas_hesap h), '')
        || coalesce((select string_agg(id || coalesce(yayin::text, '-') || ozet, '|' order by id) from public.cop_niyet), '')
        || coalesce((select string_agg(id, '|' order by id) from public.cop), '')) = :'p10_veri_once' then 'UYGUN' else 'FARK' end
) q(s) \gset
\echo :p10_satirlar
\if :p10_kur_tamam
\else
  \echo 'DUR: kurulum sonrası denetim tutmadı (yukarıdaki FARK satırı) — işlem geri alınıyor.'
  rollback;
  do $$ begin raise exception 'p10-dene: kurulum denetimi — DUR (rollback yapıldı)'; end $$;
\endif

\echo '== P10 DENE 5/8: P-2 envanteri (kurulum sonrası) → p10-dene-2-kurulum-sonrasi.txt'
\o p10-dene-2-kurulum-sonrasi.txt
\ir p2-hak-envanteri-salt-okur.sql
\o

\echo '== P10 DENE 6/8: geri alma provası (M21-geri-al)'
\ir ../model2/M21-kasa-sil-tek-islem-geri-al.sql
select case when not exists (select 1 from pg_proc where pronamespace = 'public'::regnamespace and proname in ('kasa_hesap_sil', 'm21__hata', 'm21_kasa_kapat_kapisi'))
             and not exists (select 1 from pg_trigger where tgname = 'm21_kasa_kapat_kapisi') then 'geri|M21_izi_yok|UYGUN' else 'geri|M21_izi_yok|FARK' end as p10_geri \gset
\echo :p10_geri
\o p10-dene-3-geri-m21.txt
\ir p2-hak-envanteri-salt-okur.sql
\o

\echo '== P10 DENE 7/8: rollback (kurulum ve geri alma provası geri alınır)'
rollback;

\echo '== P10 DENE 8/8: P-2 envanteri (rollback sonrası) → p10-dene-4-rollback-sonrasi.txt'
\o p10-dene-4-rollback-sonrasi.txt
\ir p2-hak-envanteri-salt-okur.sql
\o
\echo 'p10|SONUC|dene_tamam|rollback — şimdi dört diff (--strip-trailing-cr):'
\echo '  diff --strip-trailing-cr p10-dene-1-oncesi.txt            <plan>/p2-hak-beklenen-1.744.976-m12-m20-pg17-pebqvacukggzgbdpnpab.txt'
\echo '  diff --strip-trailing-cr p10-dene-2-kurulum-sonrasi.txt   <plan>/p2-hak-beklenen-1.744.977-m12-m21-pg17-pebqvacukggzgbdpnpab.txt'
\echo '  diff --strip-trailing-cr p10-dene-3-geri-m21.txt          <plan>/p2-hak-beklenen-1.744.976-m12-m20-pg17-pebqvacukggzgbdpnpab.txt'
\echo '  diff --strip-trailing-cr p10-dene-4-rollback-sonrasi.txt  p10-dene-1-oncesi.txt'
