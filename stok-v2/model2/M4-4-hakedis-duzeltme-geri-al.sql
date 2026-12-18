-- M4-4 GERİ AL — M4-4-hakedis-duzeltme.sql'in kurduğu her şeyi kaldırır ve değiştirdiği dilim 2 / 3 gövdelerini yedekten AYNEN geri yazar
-- (YALNIZ YEREL).
--
-- VERİ KAYBI / YETİM KAYIT KORUMASI: düzeltme belgesi (her durumda), kalem, mali düzeltme fişi, 'hakedis-duzeltme:' önekli fiş, duzeltmeId
-- taşıyan cari satırı, iptal talebi ya da düzeltme istek kaydı varsa dosya HİÇBİR ŞEY DEĞİŞTİRMEDEN durur ve sayar. (Kesin teslim
-- düzeltmesinden sonra kayıt iptal ve kesin satır geçerli kalır; M4-4 kaldırılırsa M4-3 denetimi bunu bozulma sayardı — yol: yerel
-- veritabanı kopyasını yeniden açmak.)
-- Sonunda stk2 işlevlerinin parmak izi M4-3 kurulumundakiyle aynı olmalı (a6861695…); değilse tüm dosya geri döner.

begin;

do $$
declare
  v_liste text[] := '{}';
  v_sayi bigint;
  r record;
  v_iz text;
begin
  if to_regclass('public.stk2_hakedis_duzeltme') is null or to_regclass('public.stk2_a4d_yedek') is null then
    raise exception 'M4-4 kurulu değil (stk2_hakedis_duzeltme / stk2_a4d_yedek yok) — geri alınacak bir şey yok';
  end if;
  for r in select * from (values
      ('düzeltme belgesi', 'select count(*) from public.stk2_hakedis_duzeltme'),
      ('düzeltme kalemi', 'select count(*) from public.stk2_hakedis_duzeltme_kalem'),
      ('mali düzeltme fişi', 'select count(*) from public.stk2_mali_duzeltme_fis'),
      ('iptal talebi', 'select count(*) from public.stk2_hakedis_duzeltme_talep'),
      ('düzeltme istek kaydı', 'select count(*) from public.stk2_hakedis_istek where islem like ''duzeltme\_%'''),
      ('düzeltme fişi', 'select count(*) from public.stk_fis where istek like ''hakedis-duzeltme:%'''),
      ('düzeltme cari satırı', 'select count(*) from public.car_hareket where ek ? ''duzeltmeId''')) t(ad, sql) loop
    execute r.sql into v_sayi;
    if v_sayi > 0 then v_liste := v_liste || format('%s %s', r.ad, v_sayi); end if;
  end loop;
  if cardinality(v_liste) > 0 then
    raise exception 'M4-4 geri alınamaz: kayıtlar var (%) — hiçbir şey değişmedi', array_to_string(v_liste, ', ');
  end if;

  drop trigger a2_stk2_a4d_fis_koru on public.stk_fis;
  drop trigger a2_stk2_a4d_fis_koru on public.car_hareket;
  drop view public.stk2_a4d_denetim_v;

  -- Gövdeler ve dilim 2 görünümü yedekten (stk2_a4d_net'e bağımlı oldukları için işlevler silinmeden önce).
  for r in select * from public.stk2_a4d_yedek order by ad loop
    execute r.tanim;
  end loop;
  drop table public.stk2_a4d_yedek;
  drop table public.stk2_mali_duzeltme_fis;
  drop table public.stk2_hakedis_duzeltme_kalem;
  drop table public.stk2_hakedis_duzeltme;
  drop table public.stk2_hakedis_duzeltme_talep;

  for r in select p.oid::regprocedure::text t from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and (p.proname like 'stk2\_a4d\_%' or p.proname like 'stk2\_hakedis\_duzeltme\_%') loop
    execute format('drop function %s', r.t);
  end loop;

  alter table public.stk2_hakedis_istek drop constraint stk2_hakedis_istek_islem_check;
  alter table public.stk2_hakedis_istek add constraint stk2_hakedis_istek_islem_check check (islem in ('hakedis_ac', 'hakedis_satir_ekle',
    'hakedis_satir_cikar', 'hakedis_iptal', 'hakedis_gozden_gecir', 'calisan_sinif_tanimla', 'calisan_sinif_kaldir', 'bolum_proses_bagla',
    'bolum_proses_kaldir', 'iscilik_sinif_dogrula', 'onay_hakedis', 'red_hakedis'));

  select md5(string_agg(pg_get_functiondef(p.oid), chr(10) order by p.oid::regprocedure::text collate "C")) into v_iz
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'stk2%';
  if v_iz is distinct from 'a6861695fd71a99651b25a8479cda3b9' then
    raise exception 'M4-4 geri alma: işlev parmak izi M4-3 hâline dönmedi (%) — hiçbir şey değişmedi', v_iz;
  end if;
end $$;

commit;
