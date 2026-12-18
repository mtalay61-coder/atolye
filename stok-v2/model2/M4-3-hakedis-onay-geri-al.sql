-- M4-3 GERİ AL — M4-3-hakedis-onay.sql'in kurduğu her şeyi kaldırır ve değiştirdiği dilim 2 gövdelerini yedekten AYNEN geri yazar (YALNIZ YEREL).
--
-- VERİ KAYBI / YETİM KAYIT KORUMASI: kesin ya da reddedilmiş hakediş, mali fiş (satırı), 'hakedis-onay:' önekli fiş, hakediş cari satırı,
-- onay / red izi ya da istek kaydı, reddedilmiş satır ya da gözden geçirme sürümü yazılmış taslak varsa dosya HİÇBİR ŞEY DEĞİŞTİRMEDEN durur
-- ve sayar. (Kesin hakedişin cari satırı geri almadan sonra yetim kalırdı; gözden geçirme sürümü dilim 2 şemasında tutulamaz.) Onayla silme
-- yolu YOKTUR; yol: yerel veritabanı kopyasını yeniden açmak.
-- Sonunda A1–A4 + M4-2 işlevlerinin parmak izi M4-2 kurulumundakiyle aynı olmalı (d79af3fb…); değilse tüm dosya geri döner.

begin;

do $$
declare
  v_liste text[] := '{}';
  v_sayi bigint;
  r record;
  v_iz text;
begin
  if to_regclass('public.stk2_mali_fis') is null or to_regclass('public.stk2_a4o_yedek') is null then
    raise exception 'M4-3 kurulu değil (stk2_mali_fis / stk2_a4o_yedek yok) — geri alınacak bir şey yok';
  end if;
  for r in select * from (values
      ('kesin / reddedilmiş hakediş', 'select count(*) from public.stk2_hakedis where durum in (''kesin'', ''reddedildi'')'),
      ('gözden geçirme sürümü yazılmış hakediş', 'select count(*) from public.stk2_hakedis where son_gozden_gecirme_surum is not null'),
      ('reddedilmiş satır', 'select count(*) from public.stk2_hakedis_satir where durum = ''reddedildi'''),
      ('onay / red izi', 'select count(*) from public.stk2_hakedis_iz where olay in (''onay'', ''red'')'),
      ('onay / red istek kaydı', 'select count(*) from public.stk2_hakedis_istek where islem in (''onay_hakedis'', ''red_hakedis'')'),
      ('mali fiş', 'select count(*) from public.stk2_mali_fis'),
      ('mali fiş satırı', 'select count(*) from public.stk2_mali_fis_satir'),
      ('hakediş fişi', 'select count(*) from public.stk_fis where istek like ''hakedis-onay:%'''),
      ('hakediş cari satırı', 'select count(*) from public.car_hareket where ek ? ''hakedisId''')) t(ad, sql) loop
    execute r.sql into v_sayi;
    if v_sayi > 0 then v_liste := v_liste || format('%s %s', r.ad, v_sayi); end if;
  end loop;
  if cardinality(v_liste) > 0 then
    raise exception 'M4-3 geri alınamaz: kayıtlar var (%) — hiçbir şey değişmedi', array_to_string(v_liste, ', ');
  end if;

  drop trigger a1_stk2_a4o_fis_koru on public.stk_fis;
  drop trigger a1_stk2_a4o_fis_koru on public.car_hareket;
  drop trigger stk2_a4o_kesin_koru on public.stk2_iscilik_kayit;
  drop trigger stk2_a4o_koru on public.stk2_hakedis;
  drop trigger stk2_a4o_koru on public.stk2_hakedis_satir;
  drop view public.stk2_mali_denetim_v;
  drop table public.stk2_mali_fis_satir;
  drop table public.stk2_mali_fis;

  -- Dilim 2 gövdeleri ve görünümü yedekten (kurulum anındaki pg_get_functiondef / pg_get_viewdef metni).
  for r in select * from public.stk2_a4o_yedek order by ad loop
    execute r.tanim;
  end loop;
  drop table public.stk2_a4o_yedek;

  for r in select p.oid::regprocedure::text t from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and (p.proname like 'stk2\_a4o\_%' or p.proname in ('stk2_hakedis_onayla', 'stk2_hakedis_reddet',
             'stk2_hakedis_onay_onizle', 'stk2_hakedis_onay_listesi', 'stk2_hakedis_onay_sonuc')) loop
    execute format('drop function %s', r.t);
  end loop;

  alter table public.stk2_hakedis_istek drop constraint stk2_hakedis_istek_islem_check;
  alter table public.stk2_hakedis_istek add constraint stk2_hakedis_istek_islem_check check (islem in ('hakedis_ac', 'hakedis_satir_ekle',
    'hakedis_satir_cikar', 'hakedis_iptal', 'hakedis_gozden_gecir', 'calisan_sinif_tanimla', 'calisan_sinif_kaldir', 'bolum_proses_bagla',
    'bolum_proses_kaldir', 'iscilik_sinif_dogrula'));
  alter table public.stk2_hakedis_iz drop constraint stk2_hakedis_iz_a4o_red;
  alter table public.stk2_hakedis_iz drop constraint stk2_hakedis_iz_olay_check;
  alter table public.stk2_hakedis_iz add constraint stk2_hakedis_iz_olay_check
    check (olay in ('ac', 'satir_ekle', 'satir_cikar', 'satir_dustu', 'gozden_gecir', 'iptal'));
  alter table public.stk2_hakedis_satir drop constraint stk2_hakedis_satir_durum_check;
  alter table public.stk2_hakedis_satir add constraint stk2_hakedis_satir_durum_check check (durum in ('gecerli', 'cikarildi', 'dustu', 'taslak_iptal'));
  alter table public.stk2_hakedis drop constraint stk2_hakedis_a4o_red;
  alter table public.stk2_hakedis drop constraint stk2_hakedis_a4o_kesin;
  alter table public.stk2_hakedis drop constraint stk2_hakedis_durum_check;
  alter table public.stk2_hakedis add constraint stk2_hakedis_durum_check check (durum in ('taslak', 'iptal'));
  alter table public.stk2_hakedis drop column son_gozden_gecirme_surum, drop column onaylayan, drop column onay_zamani, drop column mali_fis_id,
    drop column red_eden, drop column red_zamani, drop column red_gerekce;

  if exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
             where n.nspname = 'public' and (p.proname like 'stk2\_a4o\_%' or p.proname like 'stk2\_hakedis\_onay%' or p.proname = 'stk2_hakedis_reddet')) then
    raise exception 'M4-3 geri alma: kaldırılmamış işlev kaldı — hiçbir şey değişmedi';
  end if;
  select md5(string_agg(pg_get_functiondef(p.oid), chr(10) order by p.oid::regprocedure::text collate "C")) into v_iz
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'stk2%';
  if v_iz is distinct from 'd79af3fb0829ff5f2d0bcd8f53c28c3c' then
    raise exception 'M4-3 geri alma: işlev parmak izi M4-2 hâline dönmedi (%) — hiçbir şey değişmedi', v_iz;
  end if;
end $$;

commit;
