-- =====================================================================================================================
--  71-s-geri-al.sql — ÜRETİLDİ (stok-v2/guvenlik/71-s-uret.py; ELLE DÜZENLENMEZ).
--  PAKET S — GERİ ALMA (AYRI ONAYLA): tetikleyiciler, fonksiyonlar ve rezervasyondaki iki kimlik sütunu kalkar.
--  Ad sütunlarına ve diğer verilere dokunmaz. Sipariş kalemi ve üretimde ek alanına yazılmış kimlikler YERİNDE KALIR (zararsız; ad esas alınır).
--  SQL Editor: dosyanın TAMAMINI yapıştırıp bir kez Run. İlk ifade (do bloğu) ya bütünüyle uygulanır ya hiç; ikinci ifade salt okur.
-- =====================================================================================================================
do $$
begin
  if current_user <> 'postgres' and not (select rolsuper from pg_roles where rolname = current_user) then
    raise exception 'Paket S postgres rolüyle çalıştırılmalı (şu an: %). Hiçbir şey değişmedi.', current_user;
  end if;
  drop trigger if exists tanim_kimlik_koru on public.siparis_kalemleri;
  drop trigger if exists tanim_kimlik_koru on public.uretim;
  drop trigger if exists tanim_kimlik_koru on public.stok_rezervasyonlari;
  drop function if exists public.s_kimlik_koru();
  drop function if exists public.s_kimlik(p_tur text, p_urun text, p_ad text, p_id text, p_eski_ad text, p_eski_id text, p_yer text);
  drop function if exists public.s_olcu_coz(p_urun text, p_ad text);
  drop function if exists public.s_renk_coz(p_urun text, p_ad text);
  drop function if exists public.s_eski_istemci();
  alter table public.stok_rezervasyonlari drop column if exists renk_id;
  alter table public.stok_rezervasyonlari drop column if exists olcu_id;
end $$;
select 'Paket S' as paket, case when to_regprocedure('public.s_kimlik_koru()') is null and not exists (select 1 from pg_trigger g where not g.tgisinternal and g.tgname = 'tanim_kimlik_koru') then 'KURULU DEĞİL' else 'YARIM — sonucu gönder' end as durum;
