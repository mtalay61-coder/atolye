-- =====================================================================================================================
--  71-s-geri-al.sql — ÜRETİLDİ (stok-v2/guvenlik/71-s-uret.py; ELLE DÜZENLENMEZ).
--  PAKET S — GERİ ALMA (AYRI ONAYLA): yalnız tetikleyiciler ve fonksiyonlar kalkar (doğrulama ve doldurma durur).
--  KİMLİK BAĞLARI SİLİNMEZ: rezervasyondaki renk_id / olcu_id sütunları ve içerikleri, sipariş kalemi ve üretimde ek alanındaki kimlikler
--  ve varyant görünümüne eklenen kimlik sütunları YERİNDE KALIR. Ad sütunlarına ve diğer verilere dokunmaz.
--  SQL Editor: dosyanın TAMAMINI yapıştırıp bir kez Run. İlk ifade (do bloğu) ya bütünüyle uygulanır ya hiç; ikinci ifade salt okur.
-- =====================================================================================================================
do $$
begin
  if current_user <> 'postgres' and not (select rolsuper from pg_roles where rolname = current_user) then
    raise exception 'Paket S postgres rolüyle çalıştırılmalı (şu an: %). Hiçbir şey değişmedi.', current_user;
  end if;
  if to_regprocedure('public.rct_varyant_coz(jsonb)') is not null or exists (select 1 from pg_trigger g where not g.tgisinternal and g.tgname = 'rct_recete_koru') then
    raise exception 'Paket R (reçete) kurulu: Paket S ondan önce geri alınamaz — Paket R üretim emrinin kimliğini bu paketten bekler. Önce 78-r-geri-al.sql çalıştırılmalı. Hiçbir şey değişmedi.';
  end if;
  drop trigger if exists tanim_kimlik_koru on public.siparis_kalemleri;
  drop trigger if exists tanim_kimlik_koru on public.uretim;
  drop trigger if exists tanim_kimlik_koru on public.stok_rezervasyonlari;
  drop function if exists public.s_kimlik_koru();
  drop function if exists public.s_kimlik(p_tur text, p_urun text, p_ad text, p_id text, p_eski_urun text, p_eski_ad text, p_eski_id text, p_iz jsonb, p_yer text);
  drop function if exists public.s_coz(p_tur text, p_urun text, p_ad text);
  drop function if exists public.s_bag(p_tur text, p_urun text, p_id text, p_ad text);
  drop function if exists public.s_eski_istemci();
  drop function if exists public.s_renk_coz(text,text);
  drop function if exists public.s_olcu_coz(text,text);
end $$;
select 'Paket S' as paket, case when to_regprocedure('public.s_kimlik_koru()') is null and not exists (select 1 from pg_trigger g where not g.tgisinternal and g.tgname = 'tanim_kimlik_koru') then 'KURULU DEĞİL (kimlik bağları yerinde)' else 'YARIM — sonucu gönder' end as durum,
       (select count(*) from public.stok_rezervasyonlari z where z.renk_id is not null or z.olcu_id is not null) as kimlikli_rezervasyon;
