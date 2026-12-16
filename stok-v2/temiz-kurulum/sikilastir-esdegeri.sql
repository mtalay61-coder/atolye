-- TEMİZ KURULUM: 2-sikilastir.sql'in (canlıda 4 Kasım) ERP kısmının KİLİTSİZ eşleniği. Yalnız temiz kurulum zincirinde (kur.sh) çalışır.
-- Neden ayrı dosya: 2-sikilastir canlının 3 Kasım fonksiyon listesine KİLİTLİ (listede olup tabanda olmayan fonksiyonda HİÇBİR ŞEY yapmadan
-- durur; zincirde site_pb / guncelleme_yaz yok → durdu, 17 Aralık ölçümü). Bu adım yokken anon 55 public fonksiyon çalıştırabiliyordu
-- (hepsi PUBLIC üzerinden); canlıda 2-sikilastir sonrası 8 site fonksiyonu + yonetici_mi. Portal kapalı (K-T5) → site fonksiyonu yok.
--
-- 2. SÜRÜM (kullanıcı, 17 Aralık): "anon yalnız yonetici_mi" tek başına kanıt değil; PUBLIC'ten alınan hak oturumlu kullanıcıya TOPTAN geri
-- verilirse dar yetkili kullanıcı iç yardımcıyı doğrudan çağırabilir. Bu sürüm uygulamaya açık uçla iç yardımcıyı AYIRIR:
--   * Oturumlu kullanıcı (authenticated) yalnız KULLANICI BAĞLAMINDA çalışan bir koddan çağrılan fonksiyonu çalıştırabilmeli. Kullanıcı
--     bağlamı = çağıranın yetkisiyle (security invoker) çalışan tetikleyici fonksiyonları + authenticated'ın zaten doğrudan çağırabildiği
--     invoker fonksiyonlar; bunların gövdesinde adı geçen fonksiyon da (invoker ise) bağlama girer (kapanış). security definer bir
--     fonksiyonun içinden çağrılan yardımcı sahibin (postgres) yetkisiyle çalışır → oturumlu kullanıcıya hak gerekmez.
--   * Görünüm / politika / varsayılan değer ifadesinde geçen fonksiyon da açık kalır (bu zincirde 54'ünden hiçbiri yok; kural genel).
--   * İstemcinin doğrudan çağırdığı RPC'ler bu 54'ün içinde YOK (src/*.jsx `rpc/…` kesişimi 0; dinamik adlar yalnız stk2_* uçları).
--   * Tetikleyici fonksiyonunun kendisine EXECUTE gerekmez (PostgreSQL tetikleyiciyi çalıştırırken denetlemez); verilmez.
--   * service_role (sunucu işlevleri) PUBLIC'ten aldığı hakkı açıkça geri alır — sunucu davranışı değişmez.
-- Ad eşleşmesi gövde metniyle yapılır (yorumdaki ad da eşleşir): yanılgı yalnız GEREKSİZ bir hakkı açık bırakır, gerekli hakkı kapatmaz;
-- kalan açık yardımcılar a5/sina sınamalarında dar kullanıcıyla tek tek ölçülür.
--   * search_path'i sabit olmayan public fonksiyonlara `public, extensions, pg_temp` (2-sikilastir madde 2 ile aynı değer).
-- Sonuç NOTICE olarak yazılır (açık kalan yardımcıların adları); geri dönüş = zinciri bu adım
-- olmadan yeniden kurmak (temiz kurulumda önceki hâl yok).
begin;
do $$
declare
  f record;
  v_hedef oid[];
  v_baglam oid[];
  v_gerekli oid[] := '{}';
  v_eklendi boolean := true;
  v_anon text;
  v_yol int;
  v_kapanan text;
  v_acik text;
begin
  -- Hedef: anon'un (PUBLIC üzerinden) çalıştırabildiği public fonksiyonlar; yonetici_mi storage politikası için açık kalır (canlıyla aynı).
  select coalesce(array_agg(p.oid), '{}') into v_hedef from pg_proc p
    where p.pronamespace = 'public'::regnamespace and has_function_privilege('anon', p.oid, 'execute') and p.proname <> 'yonetici_mi';
  -- Kullanıcı bağlamı başlangıcı: invoker tetikleyiciler + hedef DIŞINDA olup authenticated'ın doğrudan çağırabildiği invoker fonksiyonlar.
  select coalesce(array_agg(p.oid), '{}') into v_baglam from pg_proc p
    where p.pronamespace = 'public'::regnamespace and not p.prosecdef
      and (p.prorettype = 'trigger'::regtype or (not (p.oid = any (v_hedef)) and has_function_privilege('authenticated', p.oid, 'execute')));
  -- Görünüm / politika / varsayılan değerde geçenler doğrudan gerekli.
  select coalesce(array_agg(distinct h), '{}') into v_gerekli from unnest(v_hedef) h
    where exists (select 1 from pg_depend d where d.refclassid = 'pg_proc'::regclass and d.refobjid = h and d.classid in ('pg_rewrite'::regclass, 'pg_attrdef'::regclass))
       or exists (select 1 from pg_policies pp, pg_proc p where p.oid = h and coalesce(pp.qual, '') || ' ' || coalesce(pp.with_check, '') ~ ('\m' || p.proname || '\M'));
  -- Kapanış: bağlamdaki bir gövdede adı geçen hedef fonksiyon gerekli; invoker ise o da bağlama girer.
  while v_eklendi loop
    v_eklendi := false;
    for f in select h.oid, h.proname, h.prosecdef from pg_proc h where h.oid = any (v_hedef) and not (h.oid = any (v_gerekli))
               and exists (select 1 from pg_proc g where g.oid = any (v_baglam || v_gerekli) and g.oid <> h.oid and g.prosrc ~ ('\m' || h.proname || '\M')) loop
      v_gerekli := v_gerekli || f.oid;
      if not f.prosecdef then v_baglam := v_baglam || f.oid; end if;
      v_eklendi := true;
    end loop;
  end loop;

  for f in select p.oid, p.oid::regprocedure::text ad, p.prorettype = 'trigger'::regtype tetik from pg_proc p where p.oid = any (v_hedef) loop
    if not f.tetik then execute format('grant execute on function %s to service_role', f.ad); end if;
    if f.oid = any (v_gerekli) and not f.tetik then execute format('grant execute on function %s to authenticated', f.ad); end if;
    execute format('revoke execute on function %s from public', f.ad);
    execute format('revoke execute on function %s from anon', f.ad);
    if not (f.oid = any (v_gerekli)) or f.tetik then execute format('revoke execute on function %s from authenticated', f.ad); end if;
  end loop;
  for f in select p.oid::regprocedure::text ad from pg_proc p
           where p.pronamespace = 'public'::regnamespace and p.prokind = 'f'
             and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%') loop
    execute format('alter function %s set search_path = public, extensions, pg_temp', f.ad);
  end loop;

  -- Doğrulama
  select string_agg(p.proname, ',' order by p.proname) filter (where has_function_privilege('anon', p.oid, 'execute')),
         count(*) filter (where p.prokind = 'f' and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%'))
    into v_anon, v_yol from pg_proc p where p.pronamespace = 'public'::regnamespace;
  if coalesce(v_anon, '') not in ('', 'yonetici_mi') then raise exception 'Sıkılaştırma eşleniği: anon hâlâ çalıştırabiliyor: % — geri alındı', v_anon; end if;
  if v_yol <> 0 then raise exception 'Sıkılaştırma eşleniği: % fonksiyonda search_path sabit değil — geri alındı', v_yol; end if;
  if exists (select 1 from pg_proc p where p.oid = any (v_hedef) and not has_function_privilege('service_role', p.oid, 'execute') and p.prorettype <> 'trigger'::regtype) then
    raise exception 'Sıkılaştırma eşleniği: service_role bir hedef fonksiyonu kaybetti — geri alındı';
  end if;
  select string_agg(p.proname, ',' order by p.proname) filter (where has_function_privilege('authenticated', p.oid, 'execute')),
         string_agg(p.proname, ',' order by p.proname) filter (where not has_function_privilege('authenticated', p.oid, 'execute'))
    into v_acik, v_kapanan from pg_proc p where p.oid = any (v_hedef);
  raise notice 'sıkılaştırma: hedef %, oturumlu kullanıcıya açık kalan % (%), kapanan %', cardinality(v_hedef),
    coalesce(array_length(string_to_array(v_acik, ','), 1), 0), coalesce(v_acik, '-'), coalesce(array_length(string_to_array(v_kapanan, ','), 1), 0);
end $$;
commit;
