-- M3 GERİ AL — M3-uretim.sql'in kurduğu her şeyi kaldırır ve A1 / A2 nesnelerini A2 (M2) hâline döndürür (YALNIZ YEREL).
--
-- VERİ KAYBI KORUMASI:
--   A3 kaydı varsa (sürüm 2 üretim, iş, usta hareketi, üretim işlemi; A3 türünde fiş; A3 istek kaydı; adımı A3 tablosunda olan ihtiyaç)
--   dosya HİÇBİR ŞEY DEĞİŞTİRMEDEN durur ve kayıtları sayar. Onayla silme yolu YOKTUR: A3 kayıtları A1 / A2 defterlerine (fiş, hareket,
--   tahsis, istek) de işlenir; bu defterler silinemez (defter koruması) ve A1 / A2 denetimleri bu satırlarla A2 hâline dönemez. Yol: yerel
--   veritabanı kopyasını yeniden açmak.
-- Mevcut tablolara dokunmaz; yalnız M3'ün eklediği üç tetikleyiciyi (uretim, uretim_atamalari, urunler — A3-R) kaldırır ve b3a_yazma_koru'yu özgün
-- gövdesine (yedekten, parmak izi e415abc3…) döndürür.
-- İstek defteri (stk2_istek) uygulama rollerine KAPALI kalır (A1 / A2 güvenli hâli; okuma hakkı geri verilmez).
-- Sonunda A1 + A2 işlevlerinin parmak izi M2 kurulumundakiyle aynı olmalı (45454d8e…); değilse tüm dosya geri döner.

begin;

do $$
declare
  t text;
  v_sayi bigint;
  v_liste text[] := '{}';
begin
  if to_regclass('public.stk2_uretim') is null then
    raise exception 'M3 kurulu değil (stk2_uretim yok) — geri alınacak bir şey yok';
  end if;
  foreach t in array array['stk2_uretim','stk2_uretim_adim','stk2_atama','stk2_usta_hareket','stk2_usta_bakiye','stk2_usta_kaynak_bag',
                           'stk2_uretim_islem','stk2_uretim_islem_fis','stk2_uretim_hurda','stk2_uretim_kapanis','stk2_yolda_coz_belge',
                           'stk2_recete_dogrulama','stk2_uretim_recete','stk2_uretim_recete_satir','stk2_uretim_teslim_beden',
                           'stk2_hurda_hareket','stk2_uretim_telafi','stk2_hurda_durum','stk2_hurda_durum_gecmis',
                           'stk2_uretim_hurda_beden','stk2_usta_fason','stk2_usta_fason_gecmis','stk2_uretim_tuketim','stk2_uretim_fire'] loop
    execute format('select count(*) from public.%I', t) into v_sayi;
    if v_sayi > 0 then v_liste := v_liste || format('%s %s satır', t, v_sayi); end if;
  end loop;
  select count(*) into v_sayi from public.stk2_fis where tur in ('UST', 'TUK', 'IAD', 'AKT', 'KAP', 'MAM', 'YCZ');
  if v_sayi > 0 then v_liste := v_liste || format('stk2_fis A3 türünde %s fiş', v_sayi); end if;
  select count(*) into v_sayi from public.stk2_istek where islem in ('uretim_baslat', 'is_ver', 'teslim_al', 'iade_al', 'aktar', 'malzeme_kapat', 'is_iptal', 'uretim_geri_al', 'eksikle_kapat', 'yolda_bayat_coz', 'recete_dogrula', 'hurda_telafi', 'hurda_akibet', 'hurda_durum', 'usta_fason');
  if v_sayi > 0 then v_liste := v_liste || format('stk2_istek A3 işleminde %s kayıt', v_sayi); end if;
  -- A3 15. tur: FIRE türlü neden A3 tanımıdır (neden türü A2 tanımına dönerken kalamaz) — sayılır, onaysız silinmez / değiştirilmez.
  select count(*) into v_sayi from public.stk2_neden where 'FIRE' = any (turler);
  if v_sayi > 0 then v_liste := v_liste || format('stk2_neden FIRE türlü %s neden', v_sayi); end if;
  if cardinality(v_liste) > 0 then
    raise exception 'GERİ ALMA YAPILMADI — A3 kayıtları var: %. A3 bu kayıtlarla geri alınamaz (A1 / A2 defterlerine işlendi); yerel kopyayı yeniden açın.',
      array_to_string(v_liste, '; ');
  end if;
end $$;

-- Canlı b3a_yazma_koru: özgün gövde yedekten AYNEN (satır sonları dahil) geri yazılır; parmak izi kurulum öncesiyle aynı olmalı.
do $$
declare
  v_src text;
  v_iz text;
begin
  select prosrc, iz into v_src, v_iz from public.stk2_a3_b3a_yedek where id = 'tekil';
  if v_src is null then raise exception 'M3 geri alma: b3a yedeği yok — geri alma yapılmadı'; end if;
  execute format('create or replace function public.b3a_yazma_koru() returns trigger language plpgsql security definer set search_path to %L as %s',
    'public', '$b3a_ozgun$' || v_src || '$b3a_ozgun$');
  if md5(pg_get_functiondef('public.b3a_yazma_koru()'::regprocedure)) is distinct from v_iz
     or v_iz is distinct from 'e415abc32780664b561bfd48a14d7f6c' then
    raise exception 'M3 geri alma: b3a_yazma_koru özgün hâline dönmedi — geri alma yapılmadı';
  end if;
end $$;
drop table if exists public.stk2_a3_durum_izin;
drop table if exists public.stk2_a3_b3a_yedek;

drop trigger if exists a1_stk2_a3_eski_uretim_koru on public.uretim;
drop trigger if exists a1_stk2_a3_eski_uretim_koru on public.uretim_atamalari;
drop trigger if exists stk2_a3_fis_koru on public.stk2_fis;
-- A3-R: urunler üzerindeki reçete koruması (eski istemci / kimliksiz satır). Doğrulamanın urunler'e yazdığı kimlik alanları kayıt sayılır:
-- doğrulama kaydı varsa dosya yukarıda zaten durur.
drop trigger if exists a1_stk2_a3r_recete_koru on public.urunler;

drop view if exists public.stk2_uretim_fire_v;
drop view if exists public.stk2_uretim_tuketim_v;
drop view if exists public.stk2_uretim_mamul_aday_v;
drop view if exists public.stk2_hurda_beden_v;
drop view if exists public.stk2_usta_fason_gecmis_v;
drop view if exists public.stk2_usta_fason_v;
drop view if exists public.stk2_uretim_telafi_v;
drop view if exists public.stk2_hurda_hareket_v;
drop view if exists public.stk2_hurda_v;
drop view if exists public.stk2_usta_aday_v;
drop view if exists public.stk2_uretim_recete_v;
drop view if exists public.stk2_uretim_liste_v;
drop view if exists public.stk2_ihtiyac_fis_v;
drop view if exists public.stk2_uretim_geri_v;
drop view if exists public.stk2_uretim_islem_fis_v;
drop view if exists public.stk2_uretim_adim_v;
drop view if exists public.stk2_a3_denetim_v;
drop view if exists public.stk2_ayirma_oneri_v;
drop view if exists public.stk2_uretim_islem_v;
drop view if exists public.stk2_uretim_v;
drop view if exists public.stk2_atama_v;
drop view if exists public.stk2_usta_v;
drop view if exists public.stk2_uretim_ihtiyac_v;

-- A2 ihtiyaç görünümü A2 gövdesiyle (usta tablolarına bağlılığı kalksın; M2-ayirma.sql'den AYNEN, create or replace).
create or replace view public.stk2_ihtiyac_v as
  select i.id, i.donem_id, i.sahip_tur, i.sahip_id, i.adim_id, i.varyant_id, i.urun_id, u.ad as urun_ad, r.ad as renk_ad, o.ad as olcu_ad,
    i.miktar, coalesce(t.ayrilan, 0) as ayrilan, coalesce(y.yolda, 0) as yolda,
    greatest(i.miktar - coalesce(t.ayrilan, 0) - coalesce(y.yolda, 0), 0) as eksik, i.iptal
  from public.stk2_ihtiyac i
  join public.stk2_ayar a on a.id = 'tekil' and i.donem_id = a.acik_donem
  left join public.stk_varyant v on v.id = i.varyant_id
  left join public.urunler u on u.id = i.urun_id
  left join public.stk_renk r on r.id = v.renk_id
  left join public.stk_olcu o on o.id = v.olcu_id
  left join (select ihtiyac_id, sum(miktar) ayrilan from public.stk2_tahsis_bakiye group by 1) t on t.ihtiyac_id = i.id
  left join (select ihtiyac_id, sum(miktar) yolda from public.stk2_yolda_bakiye group by 1) y on y.ihtiyac_id = i.id;


-- Tetikleyici olmayan işlevler tablolardan ÖNCE (A3 satır türlerine bağlılar); tetikleyici işlevleri tablolardan SONRA.
do $$
declare
  f text;
begin
  for f in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and (p.proname like 'stk2_a3%' or p.proname in ('stk2_uretim_baslat','stk2_is_ver','stk2_teslim_al','stk2_iade_al','stk2_aktar','stk2_malzeme_kapat','stk2_is_iptal','stk2_uretim_geri_al','stk2_uretim_geri_engel','stk2_uretim_eksikle_kapat','stk2_yolda_bayat_coz','stk2_recete_dogrula','stk2_recete_durum','stk2_recete_on_denetim','stk2_recete_ihtiyac','stk2_teslim_tuketim','stk2_uretim_telafi','stk2_hurda_akibet','stk2_hurda_durum_kaydet','stk2_usta_rol','stk2_usta_fason_ilk_esleme','stk2_usta_fason_kaydet'))
             and p.prorettype <> 'trigger'::regtype loop
    execute format('drop function %s', f);
  end loop;
end $$;

drop table if exists public.stk2_uretim_fire;
drop table if exists public.stk2_uretim_tuketim;
drop table if exists public.stk2_uretim_teslim_beden;
drop table if exists public.stk2_uretim_recete_satir;
drop table if exists public.stk2_uretim_recete;
drop table if exists public.stk2_recete_dogrulama;
drop table if exists public.stk2_yolda_coz_belge;
drop table if exists public.stk2_uretim_kapanis;
alter table if exists public.stk2_atama drop constraint if exists stk2_atama_telafi_fk;
drop table if exists public.stk2_usta_fason_gecmis;
drop table if exists public.stk2_usta_fason;
drop table if exists public.stk2_uretim_hurda_beden;
drop table if exists public.stk2_uretim_telafi;
drop table if exists public.stk2_hurda_hareket;
drop table if exists public.stk2_hurda_durum_gecmis;
drop table if exists public.stk2_hurda_durum;
drop table if exists public.stk2_uretim_hurda;
drop table if exists public.stk2_uretim_islem_fis;
drop table if exists public.stk2_uretim_islem;
drop table if exists public.stk2_usta_kaynak_bag;
drop table if exists public.stk2_usta_bakiye;
drop table if exists public.stk2_usta_hareket;
drop table if exists public.stk2_atama;
drop table if exists public.stk2_uretim_adim;
drop table if exists public.stk2_uretim;

do $$
declare
  f text;
begin
  for f in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname like 'stk2_a3%' and p.prorettype = 'trigger'::regtype loop
    execute format('drop function %s', f);
  end loop;
end $$;

-- A1 denetimleri A2 hâline (M2-ayirma.sql ile aynı tanım).
alter table public.stk2_neden drop constraint stk2_neden_turler_check;
alter table public.stk2_neden add constraint stk2_neden_turler_check
  check (cardinality(turler) > 0 and turler <@ array['CIK', 'SAY', 'ACD', 'GERI', 'DEV']);
alter table public.stk2_fis drop constraint stk2_fis_tur_check;
alter table public.stk2_fis add constraint stk2_fis_tur_check
  check (tur in ('GIR', 'CIK', 'TRF', 'SAY', 'ACL', 'ACD', 'AYR', 'COZ', 'DEV', 'YOL', 'ALG'));
-- İstek (ve geri alma isteği) başına TEK fiş (A1 tanımı; çok fişli işlem yalnız A3'te).
alter table public.stk2_fis drop constraint stk2_fis_istek_tur_key;
alter table public.stk2_fis add constraint stk2_fis_istek_key unique (istek);
alter table public.stk2_fis drop constraint stk2_fis_iptal_istek_tur_key;
alter table public.stk2_fis add constraint stk2_fis_iptal_istek_key unique (iptal_istek);
alter table public.stk2_istek drop constraint stk2_istek_islem_check;
alter table public.stk2_istek add constraint stk2_istek_islem_check
  check (islem in ('fis', 'geri_al', 'tahsis', 'tahsis_transfer', 'yolda', 'esleme', 'kabul', 'kabul_tartim', 'kabul_sayim', 'kabul_onay'));
-- İstek defteri kapalı (M3 kurulumunda da kapalıydı; burada yeniden güvenceye alınır — okuma hakkı geri verilmez).
do $$
declare
  r text;
begin
  for r in select rolname from pg_roles where rolname in ('anon', 'authenticated', 'service_role') loop
    execute format('revoke all on public.stk2_istek from %I', r);
  end loop;
end $$;

-- A2 gövdeleri AYNEN (M2-ayirma.sql'den; create or replace — haklar korunur).
create or replace function public.stk2_a2_ihtiyac_kilitle(p_ids text[], p_donem text) returns void
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  i record;
begin
  for i in select * from public.stk2_ihtiyac where id = any (p_ids) order by id for update loop
    if i.donem_id <> p_donem then
      raise exception 'İhtiyaç açık dönemde değil: %', public.stk2_a2_ihtiyac_ad(i.id) using errcode = 'M2100';
    end if;
  end loop;
  if (select count(*) from public.stk2_ihtiyac where id = any (p_ids)) <> (select count(distinct x) from unnest(p_ids) x) then
    raise exception 'İhtiyaç bulunamadı: %', (select string_agg(x, ', ') from unnest(p_ids) x where not exists (select 1 from public.stk2_ihtiyac where id = x))
      using errcode = 'M2100';
  end if;
end $$;

create or replace function public.stk2_a2_ihtiyac_denetle(p_ids text[], p_donem text) returns void
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  r record;
begin
  for r in
    select i.id, i.miktar,
      coalesce((select sum(t.miktar) from public.stk2_tahsis_bakiye t where t.donem_id = p_donem and t.ihtiyac_id = i.id), 0) as ayrilan,
      coalesce((select sum(y.miktar) from public.stk2_yolda_bakiye y where y.donem_id = p_donem and y.ihtiyac_id = i.id), 0) as yolda
    from public.stk2_ihtiyac i where i.id = any (p_ids) order by i.id
  loop
    if r.ayrilan + r.yolda > r.miktar then
      raise exception '% için ayrılan (%) + yolda (%) ihtiyacı (%) aşıyor — aşırı ayırma / bağ yapılmaz', public.stk2_a2_ihtiyac_ad(r.id),
        trim_scale(r.ayrilan), trim_scale(r.yolda), trim_scale(r.miktar) using errcode = 'M2102';
    end if;
  end loop;
end $$;

create or replace function public.stk2_istek_sonuc(p_istek text) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  i text;
  v_var boolean := false;
  x public.stk2_istek;
  v_dar jsonb;
begin
  if auth.jwt() is not null and coalesce(auth.jwt() ->> 'role', '') <> 'service_role' then
    foreach i in array array['goruntuleme', 'mal_kabul', 'ayirma', 'devir', 'tartim_sapma_onay'] loop
      if coalesce(public.yetki_var_mi(array['stok'], i), false) then v_var := true; exit; end if;
    end loop;
    if not v_var then
      raise exception 'Bu işlem için yetkiniz yok (gereken: stok görüntüleme ya da bir stok yazma yetkisi)' using errcode = '42501';
    end if;
    select * into x from public.stk2_istek s
      where s.istek = p_istek and s.islem not in ('fis', 'geri_al') and s.kullanici is not null and s.kullanici = auth.uid();
  else
    select * into x from public.stk2_istek s where s.istek = p_istek and s.islem not in ('fis', 'geri_al');
  end if;
  if not found then return null; end if;
  select coalesce(jsonb_object_agg(e.key, e.value), '{}'::jsonb) into v_dar
    from jsonb_each(x.sonuc) e
    where e.key in ('kabul_id', 'no', 'tur', 'fis_id', 'alg_fis_id', 'alg_no', 'satir_id', 'durum', 'esleme_id', 'kalem_id', 'istek');
  return jsonb_build_object('islem', x.islem, 'sonuc', v_dar, 'zaman', x.zaman);
end $$;

-- SON DENETİM: A1 + A2 işlevleri M2 kurulumundaki hâlinde mi (parmak izi)?
do $$
declare
  v_iz text;
begin
  select md5(string_agg(pg_get_functiondef(p.oid), chr(10) order by p.oid::regprocedure::text collate "C")) into v_iz
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'stk2%';
  if v_iz is distinct from '45454d8e00c4ac6aaea1ad75eb87d886' then
    raise exception 'M3 geri alma: A1 + A2 işlevleri M2 hâline dönmedi (parmak izi %) — geri alma yapılmadı', v_iz;
  end if;
end $$;

commit;
