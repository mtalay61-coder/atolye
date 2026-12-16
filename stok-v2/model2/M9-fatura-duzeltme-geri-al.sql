-- M9 GERİ ALMA (yalnız yerel). Düzeltme / iade / numara / istek kaydı VARSA DURUR: mali belge ve stok bağı silinmez (veri silme kapsam dışı).
-- Kayıt yoksa: görünümler, işlevler, tetikleyiciler, tablolar kaldırılır; değiştirilen iki M4-5b gövdesi (stk2_pv_koru, stk2_pv_iade_denetle) ve
-- stk2_istek işlem denetimi kurulumdaki yedekten (stk2_m9_yedek) AYNEN geri yazılır. Tek işlem.
begin;

do $$
declare
  n bigint;
begin
  if to_regclass('public.stk2_m9_yedek') is null then raise exception 'M9 kurulu değil (stk2_m9_yedek yok) — geri alma yapılmadı'; end if;
  select (select count(*) from public.stk2_fatura_duzeltme) + (select count(*) from public.stk2_fatura_iade) + (select count(*) from public.stk2_fatura_duzeltme_sayac)
       + (select count(*) from public.stk2_istek where islem in ('fatura_duzeltme', 'fatura_duzeltme_onay', 'fatura_duzeltme_iptal', 'fatura_iade'))
    into n;
  if n > 0 then
    raise exception 'M9 geri alınamaz: % düzeltme / iade / numara / istek kaydı var (mali belge silinmez) — geri alma yapılmadı', n;
  end if;
end $$;

drop view public.stk2_m9_denetim_v, public.stk2_fatura_iade_v, public.stk2_fatura_net_v, public.stk2_fatura_duzeltme_satir_v, public.stk2_fatura_duzeltme_v;

drop trigger a3_stk2_m9_fis_koru on public.stk_fis;
drop trigger a3_stk2_m9_fis_koru on public.car_hareket;
drop trigger stk2_m9_hareket_koru on public.stk2_hareket;

-- Gövdeleri ve istek denetimini yedekten geri yaz (tablolar düşmeden önce).
do $$
begin
  execute (select tanim from public.stk2_m9_yedek where ad = 'stk2_pv_koru');
  execute (select tanim from public.stk2_m9_yedek where ad = 'stk2_pv_iade_denetle');
  execute 'alter table public.stk2_istek drop constraint stk2_istek_islem_check';
  execute 'alter table public.stk2_istek add constraint stk2_istek_islem_check ' || (select tanim from public.stk2_m9_yedek where ad = 'stk2_istek_islem_check');
end $$;

drop function public.stk2_fatura_duzeltme_istek_sonuc(text), public.stk2_fatura_iade_yaz(jsonb), public.stk2_fatura_duzeltme_iptal(jsonb),
  public.stk2_fatura_duzeltme_onayla(jsonb), public.stk2_fatura_duzeltme_hazirla(jsonb), public.stk2_fatura_duzeltme_onizle(jsonb),
  public.stk2_m9_iade_ic(public.stk2_fatura, jsonb, text, text, text, text), public.stk2_m9_cari_yaz(public.stk2_fatura_duzeltme, public.stk2_fatura),
  public.stk2_m9_no(text, date), public.stk2_m9_yetki(text, text), public.stk2_m9_iz(public.stk2_fatura, jsonb, jsonb, date),
  public.stk2_m9_tarih(jsonb, public.stk2_fatura), public.stk2_m9_kaynak(jsonb, boolean), public.stk2_m9_hesap(public.stk2_fatura, jsonb),
  public.stk2_m9_bakiye(text, text, text, numeric), public.stk2_m9_net(text), public.stk2_m9_iade_okur(text);

drop table public.stk2_fatura_iade, public.stk2_fatura_duzeltme_satir, public.stk2_fatura_duzeltme, public.stk2_fatura_duzeltme_sayac;
drop function public.stk2_m9_hareket_koru(), public.stk2_m9_fis_koru(), public.stk2_m9_tablo_koru();
drop table public.stk2_m9_yedek;

do $$
begin
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public'
             and (p.proname like 'stk2_m9%' or p.proname like 'stk2_fatura_duzeltme%' or p.proname = 'stk2_fatura_iade_yaz'))
     or exists (select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public'
             and (c.relname like 'stk2_fatura_duzeltme%' or c.relname like 'stk2_fatura_iade%' or c.relname like 'stk2_m9%' or c.relname = 'stk2_fatura_net_v'))
     or position('fatura_duzeltme' in (select pg_get_constraintdef(oid) from pg_constraint where conname = 'stk2_istek_islem_check')) > 0
     or position('m9' in (select prosrc from pg_proc where proname = 'stk2_pv_koru')) > 0
     or position('stk2_fatura_iade' in (select prosrc from pg_proc where proname = 'stk2_pv_iade_denetle')) > 0 then
    raise exception 'M9 geri alma doğrulaması: kalıntı var';
  end if;
end $$;

commit;
