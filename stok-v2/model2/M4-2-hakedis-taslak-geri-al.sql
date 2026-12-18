-- M4-2 GERİ AL — M4-2-hakedis-taslak.sql'in kurduğu her şeyi kaldırır (YALNIZ YEREL).
--
-- VERİ KAYBI KORUMASI: hakediş taslağı kaydı (başlık, satır, iz, istek), çalışan sınıfı, bölüm–proses bağı ya da işçilik kaydının teslim eki
-- (stk2_iscilik_sinif) ya da bağlam dışı bölüm izi (stk2_iscilik_sinif_istisna) varsa dosya HİÇBİR ŞEY DEĞİŞTİRMEDEN durur ve kayıtları sayar. Teslim eki de veridir: teslim anında sabitlenen sınıf /
-- birim / adım sonradan yeniden üretilemez (ürün ayarı ve sınıf değişmiş olabilir) — bu yüzden M4-2 kurulduktan sonra teslim yapılmışsa geri
-- alınamaz. Onayla silme yolu YOKTUR; yol: yerel veritabanı kopyasını yeniden açmak.
-- M4-2 mevcut hiçbir işlevin gövdesini değiştirmez; yalnız stk2_iscilik_kayit'e iki tetikleyici ekler (iptal → taslaktan düşme; teslim eki). Sonunda A1–A4 işlevlerinin parmak izi
-- M4 kurulumundakiyle aynı olmalı (b47eb0e7…); değilse tüm dosya geri döner.
-- SIRA: M4-2 geri alınmadan M4 geri alınamaz (M4-2'nin yabancı anahtarı ve tetikleyicisi M4'ün tablosuna bağlı; M4 geri alması hata verir).

begin;

do $$
declare
  t text;
  v_sayi bigint;
  v_liste text[] := '{}';
  v_iz text;
begin
  if to_regclass('public.stk2_hakedis') is null then
    raise exception 'M4-2 kurulu değil (stk2_hakedis yok) — geri alınacak bir şey yok';
  end if;
  foreach t in array array['stk2_hakedis', 'stk2_hakedis_satir', 'stk2_hakedis_iz', 'stk2_hakedis_istek', 'stk2_calisan_sinif', 'stk2_bolum_proses',
      'stk2_iscilik_sinif', 'stk2_iscilik_sinif_istisna'] loop
    execute format('select count(*) from public.%I', t) into v_sayi;
    if v_sayi > 0 then v_liste := v_liste || format('%s %s satır', t, v_sayi); end if;
  end loop;
  if cardinality(v_liste) > 0 then
    raise exception 'M4-2 geri alınamaz: kayıtlar var (%) — hiçbir şey değişmedi', array_to_string(v_liste, ', ');
  end if;

  drop trigger stk2_a4h_kayit_iptal on public.stk2_iscilik_kayit;
  drop trigger stk2_a4h_kayit_sabitle on public.stk2_iscilik_kayit;
  drop view public.stk2_a4h_denetim_v;

  drop table public.stk2_hakedis_iz;
  drop table public.stk2_hakedis_satir;
  drop table public.stk2_hakedis_istek;
  drop table public.stk2_hakedis;
  drop table public.stk2_iscilik_sinif_istisna;
  drop table public.stk2_iscilik_sinif;
  drop table public.stk2_calisan_sinif;
  drop table public.stk2_bolum_proses;

  -- İşlevler ad kalıbıyla (imza listesi elle tutulmaz; kalan olursa aşağıdaki denetim ve parmak izi yakalar). Bu adlarla M1–M4'te işlev YOK
  -- (önkoşul parmak izi M4 hâlini kanıtlar; aşağıdaki son parmak izi aynı hâle dönüldüğünü kanıtlar).
  for t in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and (p.proname like 'stk2\_a4h\_%' or p.proname like 'stk2\_hakedis\_%' or p.proname in
             ('stk2_calisan_sinif_tanimla', 'stk2_calisan_sinif_kaldir', 'stk2_calisan_siniflari', 'stk2_bolum_proses_bagla', 'stk2_bolum_proses_kaldir',
              'stk2_bolum_prosesleri', 'stk2_iscilik_sinif_dogrula', 'stk2_iscilik_sinif_bekleyenler',
              'stk2_iscilik_sinif_ayrinti')) loop
    execute format('drop function %s', t);
  end loop;

  if exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
             where n.nspname = 'public' and (p.proname like 'stk2\_a4h\_%' or p.proname like 'stk2\_hakedis\_%' or p.proname like 'stk2\_calisan\_sinif%'
               or p.proname like 'stk2\_bolum\_proses%' or p.proname like 'stk2\_iscilik\_sinif%')) then
    raise exception 'M4-2 geri alma: kaldırılmamış işlev kaldı — hiçbir şey değişmedi';
  end if;
  select md5(string_agg(pg_get_functiondef(p.oid), chr(10) order by p.oid::regprocedure::text collate "C")) into v_iz
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'stk2%';
  if v_iz is distinct from 'b47eb0e74834f78293c1cc3339f23236' then
    raise exception 'M4-2 geri alma: işlev parmak izi M4 hâline dönmedi (%) — hiçbir şey değişmedi', v_iz;
  end if;
end $$;

commit;
