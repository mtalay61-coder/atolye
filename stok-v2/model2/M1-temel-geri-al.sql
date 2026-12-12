-- M1 GERİ AL — M1-temel.sql'in kurduğu her şeyi kaldırır (YALNIZ YEREL; canlıya / deneme projesine uygulanmaz).
--
-- VERİ KAYBI KORUMASI (221 Y2, kullanıcı: "veri kaybettirecek geri alma sessizce çalışmasın"):
--   Yeni tablolarda kurulumun kendi satırları (stk2_ayar tekil satırı, stk2_donem D0) DIŞINDA kayıt varsa ya da açık dönem D0 değilse
--   dosya HİÇBİR ŞEY DEĞİŞTİRMEDEN durur ve kaybolacak kayıtları tablo tablo sayar. Bilerek silmek için aynı oturumda önce:
--       set stk2.geri_al_onay = 'VERILER-SILINSIN';
--   Mevcut tablolara dokunmaz; yalnız M1'in eklediği yol koruma tetikleyicilerini (stk_fis, stk_hareket, stok_rezervasyonlari,
--   car_hareket, siparis_kalemleri) kaldırır. Yeni tabloların kendi tetikleyicileri tablolarla birlikte düşer.

begin;

do $$
declare
  t text;
  v_sayi bigint;
  v_liste text[] := '{}';
  v_donem text;
begin
  if to_regclass('public.stk2_ayar') is null then
    raise exception 'M1 kurulu değil (stk2_ayar yok) — geri alınacak bir şey yok';
  end if;
  foreach t in array array['stk_depo','birim','birim_donusum','urun_stok_ayar','urun_birim','stk2_neden','stk2_istek','stk2_fis',
                           'stk2_hareket','stk_bakiye','stk_kaynak_bag'] loop
    if to_regclass('public.' || t) is not null then
      execute format('select count(*) from public.%I', t) into v_sayi;
      if v_sayi > 0 then v_liste := v_liste || format('%s %s satır', t, v_sayi); end if;
    end if;
  end loop;
  select count(*) - 1 into v_sayi from public.stk2_donem;
  if v_sayi > 0 then v_liste := v_liste || format('stk2_donem D0 dışında %s dönem', v_sayi); end if;
  select acik_donem into v_donem from public.stk2_ayar where id = 'tekil';
  if v_donem is distinct from 'D0' then v_liste := v_liste || format('açık dönem %s (eski yol kapalı)', v_donem); end if;
  if cardinality(v_liste) > 0 and coalesce(current_setting('stk2.geri_al_onay', true), '') <> 'VERILER-SILINSIN' then
    raise exception 'GERİ ALMA YAPILMADI — veri kaybettirir: %. Bilerek silmek için önce: set stk2.geri_al_onay = ''VERILER-SILINSIN'';',
      array_to_string(v_liste, '; ');
  end if;
  if cardinality(v_liste) > 0 then
    raise notice 'Onaylı geri alma — silinen: %', array_to_string(v_liste, '; ');
  end if;
end $$;

drop trigger if exists aa_stk2_eski_yol_koru on public.stk_fis;
drop trigger if exists aa_stk2_eski_yol_koru on public.stk_hareket;
drop trigger if exists aa_stk2_eski_yol_koru on public.stok_rezervasyonlari;
drop trigger if exists aa_stk2_eski_yol_koru on public.car_hareket;
drop trigger if exists aa_stk2_eski_yol_koru on public.siparis_kalemleri;

drop view if exists public.stk2_fis_kullanim_v;
drop view if exists public.stk2_hareket_v;
drop view if exists public.stk2_fis_v;
drop view if exists public.stk2_varyant_v;
drop view if exists public.stk2_denetim_v;
drop view if exists public.stk2_birim_eslesme_onerisi;
drop view if exists public.stk2_acik_donem_v;
drop view if exists public.stk2_eski_bakiye_v;
drop view if exists public.stk2_bakiye_v;

drop table if exists public.stk_kaynak_bag;
drop table if exists public.stk_bakiye;
drop table if exists public.stk2_hareket;
drop table if exists public.stk2_fis;
drop table if exists public.stk2_istek;
drop sequence if exists public.stk2_fis_no_seq;
drop table if exists public.stk2_neden;
drop table if exists public.urun_birim;
drop table if exists public.urun_stok_ayar;
drop table if exists public.birim_donusum;
drop table if exists public.birim;
drop table if exists public.stk_depo;
drop table if exists public.stk2_ayar;
drop table if exists public.stk2_donem;

do $$
declare
  f text;
begin
  for f in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname like 'stk2%' loop
    execute 'drop function ' || f;
  end loop;
end $$;

commit;
