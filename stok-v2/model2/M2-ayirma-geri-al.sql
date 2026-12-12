-- M2 GERİ AL — M2-ayirma.sql'in kurduğu her şeyi kaldırır ve A1 (M1) nesnelerini M1 hâline döndürür (YALNIZ YEREL).
--
-- VERİ KAYBI KORUMASI (221 Y2 kalıbı):
--   A2 tablolarında kayıt varsa dosya HİÇBİR ŞEY DEĞİŞTİRMEDEN durur ve kaybolacak kayıtları tablo tablo sayar. Bilerek silmek için
--   aynı oturumda önce:  set stk2.geri_al_onay = 'VERILER-SILINSIN';
--   A2 kayıtları A1 defterlerine de işlenmişse (AYR / ÇÖZ / DEV / YOL / ALG fişi, A2 istek kaydı, DEV nedeni) A2 TEK BAŞINA geri
--   ALINAMAZ — onayla bile: A1 defteri silinemez (M1 defter koruması) ve A1 denetimleri bu satırlarla M1 hâline dönemez. Bu durumda
--   ileti sayıları verir; yol: yerel veritabanı kopyasını yeniden açmak (ya da M2 + M1'i birlikte kaldıran ayrı bir karar).
-- Mevcut tablolara dokunmaz; yalnız M2'nin eklediği iki tetikleyiciyi (uretim, siparis_kalemleri) kaldırır.
-- Sonunda A1 işlevlerinin parmak izi M1 kurulumundakiyle aynı olmalı (319b4e66…); değilse tüm dosya geri döner.

begin;

do $$
declare
  t text;
  v_sayi bigint;
  v_liste text[] := '{}';
  v_a1 text[] := '{}';
begin
  if to_regclass('public.stk_tahsis') is null then
    raise exception 'M2 kurulu değil (stk_tahsis yok) — geri alınacak bir şey yok';
  end if;
  select count(*) into v_sayi from public.stk2_fis where tur in ('AYR', 'COZ', 'DEV', 'YOL', 'ALG');
  if v_sayi > 0 then v_a1 := v_a1 || format('stk2_fis A2 türünde %s fiş', v_sayi); end if;
  select count(*) into v_sayi from public.stk2_fis f where f.tur = 'TRF' and exists (select 1 from public.stk_tahsis x where x.fis_id = f.id);
  if v_sayi > 0 then v_a1 := v_a1 || format('ayrılmış mal transferi %s fiş', v_sayi); end if;
  select count(*) into v_sayi from public.stk2_istek where islem not in ('fis', 'geri_al');
  if v_sayi > 0 then v_a1 := v_a1 || format('stk2_istek A2 işleminde %s kayıt', v_sayi); end if;
  select count(*) into v_sayi from public.stk2_neden where 'DEV' = any (turler);
  if v_sayi > 0 then v_a1 := v_a1 || format('stk2_neden DEV türlü %s neden', v_sayi); end if;
  if cardinality(v_a1) > 0 then
    raise exception 'GERİ ALMA YAPILMADI — A2 kayıtları A1 defterlerine de işlenmiş: %. A2 tek başına geri alınamaz (onayla bile).',
      array_to_string(v_a1, '; ');
  end if;
  foreach t in array array['stk2_ihtiyac','stk_tahsis','stk2_tahsis_bakiye','stk2_tahsis_kaynak_bag','stk2_kalem_esleme','stk_yolda_bag',
                           'stk2_yolda_bakiye','stk2_yolda_kaynak_bag','stk2_tartim_ayar','stk2_ambalaj_dara','stk2_kabul','stk2_kabul_satir',
                           'stk_tartim','stk2_tartim_gecmis'] loop
    execute format('select count(*) from public.%I', t) into v_sayi;
    if v_sayi > 0 then v_liste := v_liste || format('%s %s satır', t, v_sayi); end if;
  end loop;
  if cardinality(v_liste) > 0 and coalesce(current_setting('stk2.geri_al_onay', true), '') <> 'VERILER-SILINSIN' then
    raise exception 'GERİ ALMA YAPILMADI — veri kaybettirir: %. Bilerek silmek için önce: set stk2.geri_al_onay = ''VERILER-SILINSIN'';',
      array_to_string(v_liste, '; ');
  end if;
  if cardinality(v_liste) > 0 then
    raise notice 'Onaylı geri alma — silinen: %', array_to_string(v_liste, '; ');
  end if;
end $$;

drop trigger if exists a0_stk2_uretim_rez_koru on public.uretim;
drop trigger if exists ab_stk2_kalem_esleme_koru on public.siparis_kalemleri;
drop trigger if exists stk2_a2_serbest_koru on public.stk_bakiye;
drop trigger if exists stk2_a2_depo_koru on public.stk_depo;

drop view if exists public.stk2_a2_denetim_v;
drop view if exists public.stk2_tartim_v;
drop view if exists public.stk2_kabul_v;
drop view if exists public.stk2_kalem_esleme_v;
drop view if exists public.stk2_depo_durum_v;
drop view if exists public.stk2_yolda_v;
drop view if exists public.stk2_tahsis_v;
drop view if exists public.stk2_ihtiyac_v;


-- Tetikleyici olmayan işlevler tablolardan ÖNCE (A2 satır türlerine bağlılar); tetikleyici işlevleri tablolardan SONRA.
do $$
declare
  f text;
begin
  for f in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and (p.proname like 'stk2_a2%' or p.proname in ('stk2_ihtiyac_ac','stk2_tahsis_yaz','stk2_tahsis_transfer',
             'stk2_kalem_esle','stk2_yolda_yaz','stk2_kabul_yaz','stk2_kabul_tartim','stk2_kabul_sayim','stk2_kabul_onay','stk2_tartim_ayar_yaz',
             'stk2_ambalaj_dara_yaz','stk2_tartim_gecmis_oku','stk2_istek_sonuc'))
             and p.prorettype <> 'trigger'::regtype loop
    execute format('drop function %s', f);
  end loop;
end $$;

drop table if exists public.stk2_tartim_gecmis;
drop table if exists public.stk_tartim;
drop table if exists public.stk2_kabul_satir;
drop table if exists public.stk2_kabul;
drop table if exists public.stk2_ambalaj_dara;
drop table if exists public.stk2_tartim_ayar;
drop table if exists public.stk2_yolda_kaynak_bag;
drop table if exists public.stk2_yolda_bakiye;
drop table if exists public.stk_yolda_bag;
drop table if exists public.stk2_kalem_esleme;
drop table if exists public.stk2_tahsis_kaynak_bag;
drop table if exists public.stk2_tahsis_bakiye;
drop table if exists public.stk_tahsis;
drop table if exists public.stk2_ihtiyac;
drop sequence if exists public.stk2_kabul_no_seq;
drop sequence if exists public.stk2_yolda_sira_seq;

-- Tetikleyici işlevleri (tablolarla birlikte tetikleyicileri düştü).
do $$
declare
  f text;
begin
  for f in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and (p.proname like 'stk2_a2%' or p.proname in ('stk2_ihtiyac_ac','stk2_tahsis_yaz','stk2_tahsis_transfer',
             'stk2_kalem_esle','stk2_yolda_yaz','stk2_kabul_yaz','stk2_kabul_tartim','stk2_kabul_sayim','stk2_kabul_onay','stk2_tartim_ayar_yaz',
             'stk2_ambalaj_dara_yaz','stk2_tartim_gecmis_oku','stk2_istek_sonuc'))
             and p.prorettype = 'trigger'::regtype loop
    execute format('drop function %s', f);
  end loop;
end $$;


-- A1 denetimleri M1 hâline (M1-temel.sql ile aynı tanım).
alter table public.stk2_fis drop constraint stk2_fis_tur_check;
alter table public.stk2_fis add constraint stk2_fis_tur_check check (tur in ('GIR', 'CIK', 'TRF', 'SAY', 'ACL', 'ACD'));
alter table public.stk2_istek drop constraint stk2_istek_islem_check;
alter table public.stk2_istek add constraint stk2_istek_islem_check check (islem in ('fis', 'geri_al'));
alter table public.stk2_istek drop column kullanici;   -- A2-E kapanışı: istek sahibi sütunu (M2'de eklenir)
-- A2-E kapanışı: M2 istek defterinin doğrudan okumasını kapatmıştı; A1 hakkı (M1-temel ERİŞİM kalıbı) aynen geri verilir.
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant select on public.stk2_istek to authenticated';
    if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'stk2_istek' and policyname = 'm1_okuma') then
      execute 'create policy m1_okuma on public.stk2_istek for select to authenticated using (true)';
    end if;
  end if;
end $$;
alter table public.stk2_neden drop constraint stk2_neden_turler_check;
alter table public.stk2_neden add constraint stk2_neden_turler_check check (cardinality(turler) > 0 and turler <@ array['CIK', 'SAY', 'ACD', 'GERI']);

-- stk2_geri_al: M1-temel.sql'deki gövde AYNEN (create or replace; hakları korunur).
create or replace function public.stk2_geri_al(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_istek text;
  v_ozet text;
  v_var public.stk2_istek;
  v_donem text;
  f public.stk2_fis;
  v_neden text;
  c record;
  v_bagli text;
  v_sonuc jsonb;
  v_anahtar text;
begin
  if p is null or jsonb_typeof(p) <> 'object' then raise exception 'Yük nesne olmalı' using errcode = 'M2012'; end if;
  if p ? 'donem_id' then raise exception 'Dönem istemciden gönderilmez' using errcode = 'M2011'; end if;
  select string_agg(k, ', ') into v_anahtar from jsonb_object_keys(p) k where k not in ('istek', 'fis_id', 'neden_id', 'aciklama');
  if v_anahtar is not null then raise exception 'Tanınmayan alan: %', v_anahtar using errcode = 'M2012'; end if;
  v_istek := btrim(coalesce(p ->> 'istek', ''));
  if v_istek = '' then raise exception 'İstek kimliği zorunlu' using errcode = 'M2012'; end if;
  v_ozet := md5((p - 'istek')::text);
  perform pg_advisory_xact_lock(hashtextextended('stk2:' || v_istek, 0));
  select * into v_var from public.stk2_istek where istek = v_istek;
  if found then
    if v_var.islem = 'geri_al' and v_var.ozet = v_ozet then return v_var.sonuc; end if;
    raise exception 'Aynı istek kimliği farklı içerikle geldi (%) — kayıt yapılmadı', v_istek using errcode = 'M2013';
  end if;

  v_donem := public.stk2_kapi();
  perform public.stk2_yetki(array['stok'], 'silme');

  select * into f from public.stk2_fis where id = p ->> 'fis_id' for update;
  if not found then raise exception 'Fiş yok: %', p ->> 'fis_id' using errcode = 'M2070'; end if;
  if f.donem_id <> v_donem then
    raise exception 'Kapalı dönemin (%) fişi geri alınamaz — ileri düzeltme fişi kesin', f.donem_id using errcode = 'M2071';
  end if;
  if f.iptal then raise exception 'Fiş zaten geri alınmış: %', f.no using errcode = 'M2072'; end if;
  if f.tur in ('ACL', 'ACD') then perform public.stk2_yonetici(); end if;
  v_neden := nullif(p ->> 'neden_id', '');
  if v_neden is not null and not exists (select 1 from public.stk2_neden where id = v_neden and aktif and 'GERI' = any (turler)) then
    raise exception 'Neden geri alma için geçerli değil: %', public.stk2_ad('neden', v_neden) using errcode = 'M2016';
  end if;

  for c in select distinct depo_id from public.stk2_hareket where fis_id = f.id order by depo_id loop
    perform 1 from public.stk_depo where id = c.depo_id for share;
    if not (select aktif from public.stk_depo where id = c.depo_id) then
      raise exception 'Pasif depoyu etkileyen fiş geri alınamaz (%) — önce depoyu aktif edin', (select ad from public.stk_depo where id = c.depo_id)
        using errcode = 'M2073';
    end if;
  end loop;
  perform set_config('stk2.yaz', '1', true);
  perform 1 from public.stk_bakiye b where b.donem_id = v_donem
    and (b.varyant_id, b.depo_id) in (select varyant_id, depo_id from public.stk2_hareket where fis_id = f.id)
    order by b.varyant_id, b.depo_id for update;

  -- Önce fişin kendi çıkışlarının bağları çözülür (aynı fişte giriş + çıkış olabilir: SAY / AÇD), sonra girişlerde açık bağ aranır.
  update public.stk_kaynak_bag set cozuldu = true, cozulme_zamani = now()
    where not cozuldu and cikis_hareket_id in (select id from public.stk2_hareket where fis_id = f.id and miktar < 0);
  select string_agg(distinct x.no, ', ') into v_bagli
    from public.stk_kaynak_bag k join public.stk2_hareket hc on hc.id = k.cikis_hareket_id join public.stk2_fis x on x.id = hc.fis_id
    where not k.cozuldu and k.giris_hareket_id in (select id from public.stk2_hareket where fis_id = f.id and miktar > 0);
  if v_bagli is not null then
    raise exception 'Fiş % geri alınamaz: girişi şu fişlerde kullanıldı: % — önce onları geri alın', f.no, v_bagli using errcode = 'M2074';
  end if;

  -- Bakiye: önce çıkışların geri dönüşü (artış), sonra girişlerin geri alınması (azalış) — ara adımda eksi görülmez.
  for c in select * from public.stk2_hareket where fis_id = f.id order by (miktar > 0), satir_no loop
    update public.stk_bakiye set miktar = miktar - c.miktar where donem_id = v_donem and varyant_id = c.varyant_id and depo_id = c.depo_id;
  end loop;
  update public.stk2_hareket set iptal = true, iptal_zamani = now() where fis_id = f.id;

  insert into public.stk2_istek (istek, islem, ozet, sonuc) values (v_istek, 'geri_al', v_ozet, '{}'::jsonb);
  update public.stk2_fis set iptal = true, iptal_zamani = now(), iptal_istek = v_istek, iptal_neden_id = v_neden,
    iptal_aciklama = nullif(p ->> 'aciklama', ''), iptal_eden = auth.uid() where id = f.id;
  v_sonuc := jsonb_build_object('fis_id', f.id, 'no', f.no, 'geri_alindi', true, 'donem_id', v_donem, 'istek', v_istek);
  update public.stk2_istek set sonuc = v_sonuc where istek = v_istek;
  return v_sonuc;
end $$;

-- Son denetim: A1 işlevlerinin parmak izi M1 kurulumundakiyle aynı olmalı.
do $$
declare
  v_iz text;
begin
  select md5(string_agg(pg_get_functiondef(p.oid), chr(10) order by p.oid::regprocedure::text)) into v_iz
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'stk2%';
  if v_iz is distinct from '319b4e665114172f21fa58dfc9f60886' then
    raise exception 'M2 geri al: A1 işlevleri M1 hâline dönmedi (parmak izi %) — geri alma yapılmadı', v_iz;
  end if;
end $$;

commit;
