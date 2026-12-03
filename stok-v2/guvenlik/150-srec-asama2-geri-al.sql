-- =====================================================================================================================
--  150 — SİPARİŞ REÇETESİ AŞAMA 2 — GERİ AL (AYRI ONAYLA)
--  ÜRETİLMİŞ DOSYA (150-srec-asama2-uret.py) — elle düzenlenmez. YALNIZ YEREL SINAMA İÇİN; canlıda kurulum ayrı onay ister.
--  Yeni yapıda kayıt varsa reddeder (hiçbir şey silinmez). R17 teslim işlevleri yamasız hâline döner; 150 nesneleri kalkar. 146 çekirdeği kalır.
--  SQL Editor'e olduğu gibi yapıştırılabilir (LF / CRLF); tek işlem: hata olursa hiçbir şey değişmez.
-- =====================================================================================================================
begin;

do $$
declare tanim text;
begin
  if current_user <> 'postgres' and not (select rolsuper from pg_roles where rolname = current_user) then
    raise exception '150 postgres rolüyle çalıştırılmalı (şu an: %). Hiçbir şey değişmedi.', current_user;
  end if;
  if to_regclass('public.uretim_siparis_bag') is null then
    raise exception '150 kurulu değil. Hiçbir şey değişmedi.';
  end if;
  if exists (select 1 from public.srec_kalem) or exists (select 1 from public.siparis_recete_degisiklik) or exists (select 1 from public.uretim_siparis_bag)
     or exists (select 1 from public.uretim where recete_sabit is not null or recete_sabit_bilgi is not null)
     or exists (select 1 from public.siparis_kalemleri where jsonb_typeof(ek) = 'object' and ek ? 'srecKalemId')
     or exists (select 1 from public.stok_rezervasyonlari where id like 'srez-%') then
    raise exception '150 geri alınamaz: sipariş reçetesi kayıtları var (kalem / değişiklik / bağ / sabit emir / rezervasyon). Veri silinmez; önce kullanıcı kararı. Hiçbir şey değişmedi.';
  end if;
  tanim := pg_get_functiondef(to_regprocedure('public.rct_varyant_coz(jsonb)'));
  tanim := replace(replace(tanim, '  if nullif(btrim(coalesce(s ->> ''uretimId'', '''')), '''') is not null and public.srec_sabit_mi(s ->> ''uretimId'') then return public.srec_varyant_coz(s); end if;   -- 150: sabit sipariş reçetesi' || chr(13) || chr(10), ''), '  if nullif(btrim(coalesce(s ->> ''uretimId'', '''')), '''') is not null and public.srec_sabit_mi(s ->> ''uretimId'') then return public.srec_varyant_coz(s); end if;   -- 150: sabit sipariş reçetesi' || chr(10), '');
  if position('  if nullif(btrim(coalesce(s ->> ''uretimId'', '''')), '''') is not null and public.srec_sabit_mi(s ->> ''uretimId'') then return public.srec_varyant_coz(s); end if;   -- 150: sabit sipariş reçetesi' in tanim) > 0 then
    raise exception 'rct_varyant_coz(jsonb): 150 yaması kaldırılamadı (gövde beklenen biçimde değil). Hiçbir şey değişmedi.';
  end if;
  execute tanim;
  tanim := pg_get_functiondef(to_regprocedure('public.rct_teslim_fis_denetle(jsonb,jsonb,jsonb)'));
  tanim := replace(replace(tanim, chr(13) || chr(10) || '      if public.srec_sabit_mi(coalesce(uid_, f ->> ''uretimId'')) then rec := public.srec_teslim_rec(coalesce(uid_, f ->> ''uretimId'')); end if;   -- 150: sabit sipariş reçetesi', ''), chr(10) || '      if public.srec_sabit_mi(coalesce(uid_, f ->> ''uretimId'')) then rec := public.srec_teslim_rec(coalesce(uid_, f ->> ''uretimId'')); end if;   -- 150: sabit sipariş reçetesi', '');
  if position('      if public.srec_sabit_mi(coalesce(uid_, f ->> ''uretimId'')) then rec := public.srec_teslim_rec(coalesce(uid_, f ->> ''uretimId'')); end if;   -- 150: sabit sipariş reçetesi' in tanim) > 0 then
    raise exception 'rct_teslim_fis_denetle(jsonb,jsonb,jsonb): 150 yaması kaldırılamadı (gövde beklenen biçimde değil). Hiçbir şey değişmedi.';
  end if;
  execute tanim;
  drop trigger if exists srec_tablo_koru on public.srec_istek;
  drop trigger if exists srec_tablo_koru on public.srec_asim_onay;
  drop trigger if exists srec_tablo_koru on public.uretim_siparis_bag;
  drop trigger if exists srec_tablo_koru on public.siparis_recete_degisiklik;
  drop trigger if exists srec_tablo_koru on public.srec_kalem;
  drop trigger if exists srec_uretim_koru on public.uretim;
  drop trigger if exists srec_siparis_satir_koru on public.siparis_kalemleri;
  drop trigger if exists srec_rezervasyon_koru on public.stok_rezervasyonlari;
  drop trigger if exists srec_is_verme_koru on public.uretim_atamalari;
  drop function if exists public.srec_emir_onizleme(text);
  drop function if exists public.srec_siparis_onizleme(text, boolean);
  drop function if exists public.srec_asim_onayla(text, text, numeric, numeric, text);
  drop function if exists public.srec_kalem_birlestir(text, text);
  drop function if exists public.srec_kalem_iptal(text);
  drop function if exists public.srec_bag_iptal(text);
  drop function if exists public.srec_emir_iptal(text);
  drop function if exists public.srec_emir_guncelle(text, text, text);
  drop function if exists public.srec_emir_ac(text, jsonb, jsonb, text);
  drop function if exists public.srec_rezervasyon_yaz(text);
  drop function if exists public.srec_siparis_onayla(text, text);
  drop function if exists public.srec_siparis_durum(text, boolean);
  drop function if exists public.srec_degisiklik_yaz(text, text, text, jsonb);
  drop function if exists public.srec_kalem_olustur(text, text, text[]);
  drop function if exists public.srec_istek_bak(text, text, text);
  drop function if exists public.srec_yetki(text, text);
  drop function if exists public.srec_is_verme_koru();
  drop function if exists public.srec_varyant_coz(jsonb);
  drop function if exists public.srec_teslim_rec(text);
  drop function if exists public.srec_sabit_mi(text);
  drop function if exists public.srec_asim_listesi(text);
  drop function if exists public.srec_sabit_saglam(public.uretim);
  drop function if exists public.srec_emir_baslamis(text, text);
  drop function if exists public.srec_girdi_ozet(jsonb, jsonb, jsonb);
  drop function if exists public.srec_emir_girdi(text);
  drop function if exists public.srec_kalem_g(text, boolean);
  drop function if exists public.srec_katalog(text, jsonb, jsonb, jsonb);
  drop function if exists public.srec_etkin_degisiklikler(text, text, boolean);
  drop function if exists public.srec_kalem_miktarlari(text);
  drop function if exists public.srec_kok(text);
  drop function if exists public.srec_rezervasyon_koru();
  drop function if exists public.srec_siparis_satir_koru();
  drop function if exists public.srec_uretim_koru();
  drop function if exists public.srec_tablo_koru();
  drop function if exists public.srec_kapi(boolean);
  drop function if exists public.srec_kapi_acik();
  drop table if exists public.srec_istek;
  drop table if exists public.srec_asim_onay;
  drop table if exists public.uretim_siparis_bag;
  drop table if exists public.siparis_recete_degisiklik;
  drop table if exists public.srec_kalem;
  alter table public.uretim drop column if exists recete_sabit_bilgi;
  alter table public.uretim drop column if exists recete_sabit;
end
$$;

commit;
