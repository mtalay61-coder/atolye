-- M4 GERİ AL — M4-mali.sql'in kurduğu her şeyi kaldırır (YALNIZ YEREL).
--
-- VERİ KAYBI KORUMASI: A4 kaydı varsa (ücret tanımı, işçilik kaydı, iz, ücret isteği) dosya HİÇBİR ŞEY DEĞİŞTİRMEDEN durur ve kayıtları
-- sayar. Onayla silme yolu YOKTUR (sabitlenmiş ücret silinmez); yol: yerel veritabanı kopyasını yeniden açmak.
-- Mevcut tablolara dokunmaz; yalnız M4'ün eklediği tetikleyicileri kaldırır (car_hareket, stk_fis, uretim, stk2_ayar, stk2_uretim_islem).
-- M4 mevcut hiçbir işlevin gövdesini değiştirmez; sonunda A1 + A2 + A3 işlevlerinin parmak izi M3 kurulumundakiyle aynı olmalı
-- (0e67d43b…); değilse tüm dosya geri döner.

begin;

do $$
declare
  t text;
  v_sayi bigint;
  v_liste text[] := '{}';
  v_iz text;
begin
  if to_regclass('public.stk2_ucret_tanim') is null then
    raise exception 'M4 kurulu değil (stk2_ucret_tanim yok) — geri alınacak bir şey yok';
  end if;
  foreach t in array array['stk2_ucret_tanim', 'stk2_iscilik_kayit', 'stk2_iscilik_iz', 'stk2_ucret_istek'] loop
    execute format('select count(*) from public.%I', t) into v_sayi;
    if v_sayi > 0 then v_liste := v_liste || format('%s %s satır', t, v_sayi); end if;
  end loop;
  if cardinality(v_liste) > 0 then
    raise exception 'M4 geri alınamaz: A4 kayıtları var (%) — hiçbir şey değişmedi', array_to_string(v_liste, ', ');
  end if;

  drop trigger a0_stk2_a4_iscilik_koru on public.car_hareket;
  drop trigger a0_stk2_a4_iscilik_koru on public.stk_fis;
  drop trigger a0_stk2_a4_uretim_mali_koru on public.uretim;
  drop trigger stk2_a4_gecis_onkosul on public.stk2_ayar;
  drop trigger stk2_a4_teslim_sabitle on public.stk2_uretim_islem;
  drop trigger stk2_a4_teslim_iptal on public.stk2_uretim_islem;

  drop function public.stk2_ucret_gecmisi(text, text);
  drop function public.stk2_a4_hakedise_uygun(text);
  drop function public.stk2_iscilik_cakisma_coz(jsonb);
  drop function public.stk2_ucret_oneri_onayla(jsonb);
  drop function public.stk2_ucret_tasima_onerileri();
  drop function public.stk2_a4_ucret_onerileri();
  drop function public.stk2_iscilik_kayitlari(text, text, boolean);
  drop function public.stk2_ucret_tanimlari(boolean);
  drop function public.stk2_iscilik_ucretsiz_dogrula(jsonb);
  drop function public.stk2_iscilik_tamamla(jsonb);
  drop function public.stk2_ucret_tanim_kaldir(jsonb);
  drop function public.stk2_ucret_tanimla(jsonb);
  drop function public.stk2_a4_gerekce(jsonb);
  drop function public.stk2_a4_istek_kapat(jsonb, text, jsonb);
  drop function public.stk2_a4_istek(jsonb, text, text[]);

  drop table public.stk2_iscilik_iz;
  drop table public.stk2_iscilik_kayit;
  drop table public.stk2_ucret_istek;
  drop table public.stk2_ucret_tanim;
  drop view public.stk2_a4_acik_eski_uretim_v;

  drop function public.stk2_a4_teslim_iptal();
  drop function public.stk2_a4_teslim_sabitle();
  drop function public.stk2_a4_ucret_bul(text, text, text, text);
  drop function public.stk2_a4_proses_ad(text, text);
drop function public.stk2_a4_iscilik_belge();
drop function public.stk2_a4_tanim_belge_gor(text, text);
  drop function public.stk2_a4_modul_gor(text);
  drop function public.stk2_a4_izin(text);
  drop function public.stk2_a4_yazma_koru();
  drop function public.stk2_a4_gecis_onkosul();
  drop function public.stk2_a4_uretim_mali_koru();
  drop function public.stk2_a4_yalniz_cikarma(jsonb, jsonb);
  drop function public.stk2_a4_iscilik_koru();
  drop function public.stk2_a4_uretim_ad(text);
  drop function public.stk2_a4_mal_tasir_mi(jsonb);
  drop function public.stk2_a4_iscilik_mi(jsonb);
  drop function public.stk2_a4_surum2_mi(text);

  select md5(string_agg(pg_get_functiondef(p.oid), chr(10) order by p.oid::regprocedure::text collate "C")) into v_iz
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'stk2%';
  if v_iz is distinct from '0e67d43b6730eeedcaf36f4b3140d31d' then
    raise exception 'M4 geri alma: işlev parmak izi M3 hâline dönmedi (%) — hiçbir şey değişmedi', v_iz;
  end if;
end $$;

commit;
