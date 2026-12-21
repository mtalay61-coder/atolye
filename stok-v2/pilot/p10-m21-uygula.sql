-- =====================================================================================================================
--  PİLOT P-10 — M21 (kasa / banka silme tek sunucu işlemi) UYGULA: YALNIZ pebqvacukggzgbdpnpab PİLOTU. SONUNDA COMMIT — KALICI.
--  (21 Aralık 2026, wplan 249 §16.30). Kullanıcı onayı (21 Aralık): "B'yi de belirtilen kapsamla onaylıyorum. Onay yalnız
--  pebqvacukggzgbdpnpab pilotu içindir."  Kanıt zinciri: aynı paketin pilot P-10 DENE'si 21 Aralık rc=0, dört diff boş (249 §16.29b).
--  Yöntem P-9 UYGULA (p9-son-paket-uygula.sql) ile aynı: \o → \copy oturuma özel geçici tablo → satır numarasıyla karşılaştırma
--  (yalnız satır sonu \r yok sayılır). `\!`, `\c`, ters tırnak YOK. Kurulan SQL ../model2/M21-kasa-sil-tek-islem.sql (DEĞİŞTİRİLMEDEN);
--  önkoşul ve işlem içi denetim p10-m21-dene.sql ile AYNI METİN (değişken adları aynı).
--  SIRA:
--    0. Korumalar: -v onay=UYGULA; -v proje=pebqvacukggzgbdpnpab; yerel sınama kipi Supabase sunucusunda reddedilir.
--    1. Önkoşul (işlem DIŞI, salt okur): rol postgres, PG17, M14 + M20 kurulu, M21 YOK (ikinci çalıştırma burada DURUR).
--    2. Beklenen dosyalar (bu klasörde; pilota özel: p2-hak-beklenen-1.744.976-m12-m20-pg17-pebqvacukggzgbdpnpab.txt 1421 satır,
--       p2-hak-beklenen-1.744.977-m12-m21-pg17-pebqvacukggzgbdpnpab.txt 1424 satır) okunur; P-2 → p10-uygula-1-oncesi.txt, 976 beklenenle satır satır. Fark → DUR (işlem açılmadan).
--    3. begin; lock_timeout 5 s; iki kasa + niyet + çöp veri özeti.
--    4. KURULUM M21.
--    5. İşlem içi denetim (DENE 4/8 ile aynı 7 satır; veri_degismedi dahil). FARK → DUR, COMMIT YOK.
--    6. P-2 (işlem İÇİNDE) → p10-uygula-2-kurulum-sonrasi.txt, 977 beklenenle satır satır. Tek satır fark → DUR, COMMIT YOK.
--    7. commit;   ← TEK kalıcı nokta (dosyada tek üst düzey begin ve tek commit).
--    8. Commit sonrası SALT OKUNUR doğrulama: oturum "read only"; 7 satırlık denetim YENİDEN + P-2 → p10-uygula-3-commit-sonrasi.txt, 977
--       beklenenle satır satır. Fark → kurulum KALICIDIR, otomatik geri alma YOK; DUR + inceleme + ayrı geri dönüş kararı (M21-geri-al).
--    9. Temizse son satır: uygula|SONUC|kuruldu|commit_sonrasi_denetim=tamam|commit_sonrasi_fark=0
--  Veri DEĞİŞMEZ (yalnız 3 işlev + 1 tetik + kasa_hesap_sil'e authenticated EXECUTE). İki pilot kasası (onarım yapıldıysa) M21'de `zaten`.
--  DİKKAT: işlem süresince kas_hesap üzerinde tetik kilidi — pilotta kimse çalışmıyorken, hiçbir bilgisayarda 976 / 977 açık değilken.
--  Çalıştırma (uygulama klonunun stok-v2/pilot klasöründen; parola yalnız -W sorusuna, komuta / dosyaya YAZILMAZ):
--    PGSSLMODE=require psql -X -At -W -h aws-1-eu-west-1.pooler.supabase.com -p 5432 -U postgres.pebqvacukggzgbdpnpab -d postgres \
--      -v ON_ERROR_STOP=1 -v proje=pebqvacukggzgbdpnpab -v onay=UYGULA -f p10-m21-uygula.sql > p10-uygula-log.txt 2>&1 ; echo rc=$?
--  Geri dönüş (ayrı karar): ../model2/M21-kasa-sil-tek-islem-geri-al.sql (DENE 6/8'de pilotta provası yapıldı: M21 izi yok, envanter = 976).
--  Yerel sınama: -v yerel_beklenen=evet (yalnız supabase_admin rolü OLMAYAN sunucuda) + aynı adlı beklenen dosyalar yerel içerikle.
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
select :'onay' = 'UYGULA' as p10u_onay \gset
\if :p10u_onay
\else
  \echo 'DUR: bu dosya yalnız -v onay=UYGULA ile çalışır — hiçbir şey yapılmadı.'
  do $$ begin raise exception 'p10-uygula: onay=UYGULA verilmedi — DUR'; end $$;
\endif
select :'yerel_beklenen' = 'evet' and exists (select 1 from pg_roles where rolname = 'supabase_admin') as p10u_yerel_pilotta \gset
\if :p10u_yerel_pilotta
  \echo 'DUR: yerel_beklenen=evet bir Supabase sunucusunda verildi — hiçbir şey yapılmadı.'
  do $$ begin raise exception 'p10-uygula: yerel kip Supabase sunucusunda — DUR'; end $$;
\endif
select :'yerel_beklenen' = 'evet'
    or (:'proje' = 'pebqvacukggzgbdpnpab'
        and (position('pebqvacukggzgbdpnpab' in :'USER') > 0 or position('pebqvacukggzgbdpnpab' in :'HOST') > 0)
        and exists (select 1 from pg_roles where rolname = 'supabase_admin')) as p10u_hedef \gset
\echo 'hedef|proje=' :proje '|uygun=' :p10u_hedef
\if :p10u_hedef
\else
  \echo 'DUR: bağlantı pilot proje (pebqvacukggzgbdpnpab) değil ya da -v proje=pebqvacukggzgbdpnpab verilmedi — hiçbir şey yapılmadı.'
  do $$ begin raise exception 'p10-uygula: hedef proje değil — DUR'; end $$;
\endif

\echo '== P10 UYGULA 1/9: önkoşul (salt okur; M21 VARSA durur)'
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
  do $$ begin raise exception 'p10-uygula: önkoşul — DUR'; end $$;
\endif


-- Karşılaştırma tabloları: oturuma özel, kalıcı değil.
create temp table p10u_beklenen_once (n bigint generated always as identity, s text);
create temp table p10u_beklenen_sonra (n bigint generated always as identity, s text);
create temp table p10u_gercek (n bigint generated always as identity, s text);
create temp table p10u_gercek_son (n bigint generated always as identity, s text);
\copy p10u_beklenen_once(s) from 'p2-hak-beklenen-1.744.976-m12-m20-pg17-pebqvacukggzgbdpnpab.txt' with (format csv, delimiter E'\x01', quote E'\x02')
\copy p10u_beklenen_sonra(s) from 'p2-hak-beklenen-1.744.977-m12-m21-pg17-pebqvacukggzgbdpnpab.txt' with (format csv, delimiter E'\x01', quote E'\x02')
select (select count(*) from p10u_beklenen_once) as p10u_bo, (select count(*) from p10u_beklenen_sonra) as p10u_bs \gset
\echo 'beklenen|once_satir=' :p10u_bo '|sonra_satir=' :p10u_bs
select (:'yerel_beklenen' = 'evet' and :p10u_bo > 0 and :p10u_bs > 0) or (:p10u_bo = 1421 and :p10u_bs = 1424) as p10u_beklenen_tamam \gset
\if :p10u_beklenen_tamam
\else
  \echo 'DUR: beklenen dosyalar eksik / farklı (1421 ve 1424 satır olmalı) — hiçbir şey açılmadı.'
  do $$ begin raise exception 'p10-uygula: beklenen dosya satır sayısı — DUR'; end $$;
\endif

\echo '== P10 UYGULA 2/9: P-2 (öncesi) → p10-uygula-1-oncesi.txt ve satır satır karşılaştırma (işlem DIŞI)'
\o p10-uygula-1-oncesi.txt
\ir p2-hak-envanteri-salt-okur.sql
\o
truncate p10u_gercek restart identity;
\copy p10u_gercek(s) from 'p10-uygula-1-oncesi.txt' with (format csv, delimiter E'\x01', quote E'\x02')
select count(*) filter (where rtrim(b.s, E'\r') is distinct from rtrim(g.s, E'\r')) as p10u_fark
  from p10u_beklenen_once b full join p10u_gercek g using (n) \gset
\echo 'once|fark_satir=' :p10u_fark
select coalesce(b.n, g.n) || '|beklenen=' || coalesce(b.s, '(yok)') || '|gercek=' || coalesce(rtrim(g.s, E'\r'), '(yok)')
  from p10u_beklenen_once b full join p10u_gercek g using (n)
 where rtrim(b.s, E'\r') is distinct from rtrim(g.s, E'\r') order by 1 limit 10;
select :p10u_fark = 0 as p10u_temiz \gset
\if :p10u_temiz
\else
  \echo 'DUR: kurulum öncesi hak envanteri pilota özel 976 beklenenden farklı — hiçbir şey açılmadı.'
  do $$ begin raise exception 'p10-uygula: öncesi FARK — DUR'; end $$;
\endif

\echo '== P10 UYGULA 3/9: begin (tek işlem)'
begin;
set local lock_timeout = '5s';
-- İki kasa + niyetleri: kurulumdan önceki özet (4. adımda aynı olmalı — M21 veri değiştirmez).
select md5(coalesce((select string_agg(to_jsonb(h)::text, '|' order by id) from public.kas_hesap h), '')
        || coalesce((select string_agg(id || coalesce(yayin::text, '-') || ozet, '|' order by id) from public.cop_niyet), '')
        || coalesce((select string_agg(id, '|' order by id) from public.cop), '')) as p10_veri_once \gset


\echo '== P10 UYGULA 4/9: kurulum M21'
\ir ../model2/M21-kasa-sil-tek-islem.sql

\echo '== P10 UYGULA 5/9: işlem içi nesne / hak / veri denetimi (DENE 4/8 ile aynı metin)'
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
  \echo 'DUR: kurulum denetimi tutmadı (yukarıdaki FARK satırı) — işlem geri alınıyor, COMMIT YOK.'
  rollback;
  do $$ begin raise exception 'p10-uygula: kurulum denetimi — DUR (rollback, commit yok)'; end $$;
\endif


\echo '== P10 UYGULA 6/9: P-2 (kurulum sonrası, işlem İÇİNDE) → p10-uygula-2-kurulum-sonrasi.txt ve satır satır karşılaştırma'
\o p10-uygula-2-kurulum-sonrasi.txt
\ir p2-hak-envanteri-salt-okur.sql
\o
truncate p10u_gercek restart identity;
\copy p10u_gercek(s) from 'p10-uygula-2-kurulum-sonrasi.txt' with (format csv, delimiter E'\x01', quote E'\x02')
select count(*) filter (where rtrim(b.s, E'\r') is distinct from rtrim(g.s, E'\r')) as p10u_fark
  from p10u_beklenen_sonra b full join p10u_gercek g using (n) \gset
\echo 'kurulum|fark_satir=' :p10u_fark
select coalesce(b.n, g.n) || '|beklenen=' || coalesce(b.s, '(yok)') || '|gercek=' || coalesce(rtrim(g.s, E'\r'), '(yok)')
  from p10u_beklenen_sonra b full join p10u_gercek g using (n)
 where rtrim(b.s, E'\r') is distinct from rtrim(g.s, E'\r') order by 1 limit 10;
select :p10u_fark = 0 as p10u_temiz \gset
\if :p10u_temiz
\else
  \echo 'DUR: kurulum sonrası hak envanteri 977 beklenenden farklı — işlem geri alınıyor, COMMIT YOK.'
  do $$ begin raise exception 'p10-uygula: kurulum sonrası FARK — DUR'; end $$;
\endif

\echo '== P10 UYGULA 7/9: commit (KALICI)'
commit;

\echo '== P10 UYGULA 8/9: commit sonrası SALT OKUNUR doğrulama (aynı denetim + P-2 → p10-uygula-3-commit-sonrasi.txt)'
set session characteristics as transaction read only;
show transaction_read_only \gset p10u_
\echo 'dogrulama|salt_okur=' :p10u_transaction_read_only
select string_agg(s, E'\n' order by s) as p10_satirlar, bool_and(s like '%|UYGUN') as p10_son_tamam from (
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
\if :p10_son_tamam
\else
  \echo 'DUR: COMMIT YAPILDI ama commit sonrası nesne / hak denetimi FARK — otomatik geri alma YOK; inceleme + ayrı geri dönüş kararı (M21-geri-al).'
  do $$ begin raise exception 'p10-uygula: commit sonrası denetim FARK — DUR (kurulum kalıcı)'; end $$;
\endif


\o p10-uygula-3-commit-sonrasi.txt
\ir p2-hak-envanteri-salt-okur.sql
\o
-- p10u_gercek_son boş ve yalnız burada dolar: truncate YOK (salt okur işlemde reddedilir; yerel sınama U-B7'de görüldü).
\copy p10u_gercek_son(s) from 'p10-uygula-3-commit-sonrasi.txt' with (format csv, delimiter E'\x01', quote E'\x02')
select count(*) filter (where rtrim(b.s, E'\r') is distinct from rtrim(g.s, E'\r')) as p10u_fark
  from p10u_beklenen_sonra b full join p10u_gercek_son g using (n) \gset
\echo 'commit_sonrasi|fark_satir=' :p10u_fark
select coalesce(b.n, g.n) || '|beklenen=' || coalesce(b.s, '(yok)') || '|gercek=' || coalesce(rtrim(g.s, E'\r'), '(yok)')
  from p10u_beklenen_sonra b full join p10u_gercek_son g using (n)
 where rtrim(b.s, E'\r') is distinct from rtrim(g.s, E'\r') order by 1 limit 10;
select :p10u_fark = 0 as p10u_temiz \gset
\if :p10u_temiz
\else
  \echo 'DUR: COMMIT YAPILDI ama commit sonrası envanter 977 beklenenden farklı — otomatik geri alma YOK; inceleme + ayrı geri dönüş kararı.'
  do $$ begin raise exception 'p10-uygula: commit sonrası FARK — DUR (kurulum kalıcı)'; end $$;
\endif

\echo '== P10 UYGULA 9/9: sonuç'
\echo 'uygula|SONUC|kuruldu|commit_sonrasi_denetim=tamam|commit_sonrasi_fark=0'
