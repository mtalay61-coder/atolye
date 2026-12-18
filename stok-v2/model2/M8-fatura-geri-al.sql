-- M8 GERİ ALMA (YALNIZ YEREL). M8-fatura.sql'in eklediklerini kaldırır, değiştirdiği iki şeyi M8 öncesine döndürür: stk2_istek işlem listesi ve
-- stk2_a2_fis_ac (M2 özgün metni, aşağıda birebir).
-- VERİ SİLMEZ: fatura kaydı, fatura bağı ya da fatura işlem isteği varsa HİÇBİR ŞEY yapmadan durur. Fatura kayıtları mali kayıttır; ancak ayrı
-- onaylı bir plana göre kaldırılabilir. Doğrulama: test/temiz-kurulum/m8-geri-al.sh (M8 kur → geri al → şema, M8'siz zincirle birebir).

begin;

do $$
begin
  if to_regclass('public.stk2_fatura') is null then raise exception 'M8 kurulu değil — geri alma yapılmadı'; end if;
  if exists (select 1 from public.stk2_fatura) or exists (select 1 from public.stk2_fatura_satir) or exists (select 1 from public.stk2_fatura_sayac) then
    raise exception 'Fatura kaydı / numara sayacı var — geri alma yapılmadı (veri silinmez)';
  end if;
  if exists (select 1 from public.stk2_istek where islem in ('satis_faturasi', 'alis_faturasi', 'alis_fatura_onay', 'alis_fatura_iptal', 'sevk_fatura')) then
    raise exception 'Fatura işlem isteği kaydı var — geri alma yapılmadı (veri silinmez)';
  end if;
  if exists (select 1 from public.stk_fis where istek like 'fatura:%' or kaynak = 'fatura') then
    raise exception 'Fatura para fişi var — geri alma yapılmadı (veri silinmez)';
  end if;
end $$;

drop view public.stk2_m8_denetim_v;
drop view public.stk2_sevk_faturalanacak_v;
drop view public.stk2_kabul_faturalanacak_v;
drop view public.stk2_fatura_satir_v;
drop view public.stk2_fatura_v;

drop trigger a3_stk2_m8_fis_koru on public.stk_fis;
drop trigger a3_stk2_m8_fis_koru on public.car_hareket;
drop function public.stk2_fatura_istek_sonuc(text);
drop function public.stk2_sevk_faturali_yaz(jsonb);
drop function public.stk2_alis_faturasi_iptal(jsonb);
drop function public.stk2_alis_faturasi_onayla(jsonb);
drop function public.stk2_alis_faturasi_yaz(jsonb);
drop function public.stk2_satis_faturasi_yaz(jsonb);
drop function public.stk2_m8_fatura_yaz(jsonb, text);
drop function public.stk2_m8_sonuc(public.stk2_fatura, int);
drop function public.stk2_m8_fatura_ic(text, jsonb, jsonb, text, text, text, text, text);
drop function public.stk2_m8_iz(text, jsonb);
drop function public.stk2_m8_sevk_hesap(jsonb, text);
drop function public.stk2_fatura_onizle(jsonb);
drop function public.stk2_m8_cari_yaz(public.stk2_fatura);
drop function public.stk2_m8_no(text, date);
drop function public.stk2_m8_baslik(jsonb, text);
drop function public.stk2_m8_cari_kilit(text);
drop function public.stk2_m8_hesap(text, jsonb, boolean, text);
drop function public.stk2_m8_yetki_ad(text, text);
drop function public.stk2_m8_pb(text);
drop function public.stk2_m8_tutar_gorur(text);
drop function public.stk2_m8_okur(text);

drop table public.stk2_fatura_satir;
drop table public.stk2_fatura;
drop table public.stk2_fatura_sayac;
drop function public.stk2_m8_tablo_koru();
drop function public.stk2_m8_fis_koru();

alter table public.stk2_istek drop constraint stk2_istek_islem_check;
alter table public.stk2_istek add constraint stk2_istek_islem_check
  check (islem in ('fis', 'geri_al', 'tahsis', 'tahsis_transfer', 'yolda', 'esleme', 'kabul', 'kabul_tartim', 'kabul_sayim', 'kabul_onay',
                   'uretim_baslat', 'is_ver', 'teslim_al', 'iade_al', 'aktar', 'malzeme_kapat', 'is_iptal', 'uretim_geri_al', 'eksikle_kapat',
                   'yolda_bayat_coz', 'recete_dogrula', 'hurda_telafi', 'hurda_akibet', 'hurda_durum', 'usta_fason',
                   'satis_esleme', 'satis_ihtiyac', 'sevk', 'sevk_bilgi'));

-- M2-ayirma.sql özgün stk2_a2_fis_ac (birebir; create or replace yetkileri korur).
create or replace function public.stk2_a2_fis_ac(p_tur text, p_donem text, p_istek text, p_kaynak text, p_hedef text, p_neden text, p_aciklama text)
  returns public.stk2_fis
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  f public.stk2_fis;
begin
  insert into public.stk2_fis (no, tur, donem_id, istek, kaynak_depo_id, hedef_depo_id, neden_id, aciklama, olusturan)
    values (p_tur || '-' || to_char(now(), 'YYMMDD') || lpad(nextval('public.stk2_fis_no_seq')::text, 6, '0'), p_tur, p_donem, p_istek,
      p_kaynak, p_hedef, p_neden, nullif(p_aciklama, ''), auth.uid())
    returning * into f;
  return f;
end $$;

commit;
