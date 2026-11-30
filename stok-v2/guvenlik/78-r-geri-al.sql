-- =====================================================================================================================
--  78-r-geri-al.sql — ÜRETİLDİ (stok-v2/guvenlik/78-r-uret.py; ELLE DÜZENLENMEZ).
--  PAKET R — GERİ ALMA (AYRI ONAYLA): tetikleyici ve fonksiyonlar kalkar, fiş yolu (stk_yaz, stk_fis_kaydet) Paket Y çağrısına döner.
--  VERİYE DOKUNMAZ: reçete satırları, hareketler ve varyantlar yerinde kalır. Paket Y, Ö, V korumaları yerinde kalır.
--  SQL Editor: dosyanın TAMAMINI yapıştırıp bir kez Run. İlk ifade (do bloğu) ya bütünüyle uygulanır ya hiç; ikinci ifade salt okur.
-- =====================================================================================================================
do $$
declare
  tanim text; n int;
begin
  if current_user <> 'postgres' and not (select rolsuper from pg_roles where rolname = current_user) then
    raise exception 'Paket R postgres rolüyle çalıştırılmalı (şu an: %). Hiçbir şey değişmedi.', current_user;
  end if;
  if to_regprocedure('public.fis_kes(jsonb)') is not null then
    tanim := pg_get_functiondef(to_regprocedure('public.fis_kes(jsonb)'));
    tanim := replace(replace(tanim, '  perform set_config(''rct.fis_kes'', ''1'', true);   -- Paket R: reçeteye bağlı tüketim yalnız bu yoldan (KR091)' || chr(13) || chr(10), ''), '  perform set_config(''rct.fis_kes'', ''1'', true);   -- Paket R: reçeteye bağlı tüketim yalnız bu yoldan (KR091)' || chr(10), '');
    if position('  perform set_config(''rct.fis_kes'', ''1'', true);   -- Paket R: reçeteye bağlı tüketim yalnız bu yoldan (KR091)' in tanim) > 0 then
      raise exception 'fis_kes beklenen biçimde değil (Paket R sürüm 8 geri alması). Hiçbir şey değişmedi — sonucu gönderin.';
    end if;
    tanim := replace(replace(tanim, '  perform public.rct_teslim_denetle(p);   -- Paket R sürüm 8: tüketim × bu teslimin beden dağılımı (KR092 / KR093)' || chr(13) || chr(10), ''), '  perform public.rct_teslim_denetle(p);   -- Paket R sürüm 8: tüketim × bu teslimin beden dağılımı (KR092 / KR093)' || chr(10), '');
    if position('  perform public.rct_teslim_denetle(p);   -- Paket R sürüm 8: tüketim × bu teslimin beden dağılımı (KR092 / KR093)' in tanim) > 0 then
      raise exception 'fis_kes beklenen biçimde değil (Paket R sürüm 8 geri alması). Hiçbir şey değişmedi — sonucu gönderin.';
    end if;
    execute tanim;
  end if;
  tanim := pg_get_functiondef(to_regprocedure('public.stk_yaz(jsonb)'));
  n := (length(tanim) - length(replace(tanim, 'public.rct_varyant_coz(s)', ''))) / length('public.rct_varyant_coz(s)');
  if n = 0 and (length(tanim) - length(replace(tanim, 'public.stk_varyant_coz_k(s)', ''))) / length('public.stk_varyant_coz_k(s)') = 2 then
    null;   -- zaten bu hâlde
  elsif n <> 2 then
    raise exception 'stk_yaz(jsonb) beklenen biçimde değil (% yer, beklenen 2). Hiçbir şey değişmedi — sonucu gönderin.', n;
  else
    execute replace(tanim, 'public.rct_varyant_coz(s)', 'public.stk_varyant_coz_k(s)');
  end if;
  tanim := pg_get_functiondef(to_regprocedure('public.stk_fis_kaydet(jsonb)'));
  n := (length(tanim) - length(replace(tanim, 'public.rct_varyant_coz(s)', ''))) / length('public.rct_varyant_coz(s)');
  if n = 0 and (length(tanim) - length(replace(tanim, 'public.stk_varyant_coz_k(s)', ''))) / length('public.stk_varyant_coz_k(s)') = 1 then
    null;   -- zaten bu hâlde
  elsif n <> 1 then
    raise exception 'stk_fis_kaydet(jsonb) beklenen biçimde değil (% yer, beklenen 1). Hiçbir şey değişmedi — sonucu gönderin.', n;
  else
    execute replace(tanim, 'public.rct_varyant_coz(s)', 'public.stk_varyant_coz_k(s)');
  end if;
  drop trigger if exists rct_recete_koru on public.urunler;
  drop function if exists public.rct_satir_denetle(jsonb, jsonb);
  drop function if exists public.rct_surum();
  drop function if exists public.rct_teslim_denetle(jsonb);
  drop function if exists public.rct_teslim_fis_denetle(jsonb, jsonb, jsonb);
  drop function if exists public.rct_teslim_bedeni(jsonb, urun text, jsonb, jsonb);
  drop function if exists public.rct_mamul_renk_uygun(jsonb, urun text, u_renk text, u_rid text);
  drop function if exists public.rct_mamul_kimligi(p_tur text, p_urun text, p_ad text, p_yazili text);
  drop function if exists public.rct_js(jsonb);
  drop function if exists public.rct_sayi(jsonb);
  drop function if exists public.rct_varyant_coz(jsonb);
  drop function if exists public.rct_recete_koru();
  drop function if exists public.rct_mamul_renk_ayri(jsonb, jsonb, mamul text);
  drop function if exists public.rct_kopya_anahtar(jsonb);
  drop function if exists public.rct_yerine_anahtar(jsonb);
  drop function if exists public.rct_satir_denetle(jsonb, jsonb, mamul text);
end $$;
with satir as (
  select s.x ->> 'hammaddeUrunId' as hid, s.x ->> 'renk' as renk, nullif(btrim(coalesce(s.x ->> 'renkId', '')), '') as renk_id, s.x ->> 'beden' as beden, nullif(btrim(coalesce(s.x ->> 'olcuId', '')), '') as olcu_id, nullif(btrim(coalesce(s.x ->> 'mamulRenkId', '')), '') as mamul_renk_id, nullif(btrim(coalesce(s.x ->> 'mamulOlcuId', '')), '') as mamul_olcu_id, s.x ->> 'mamulBeden' as mamul_beden
    from public.urunler u cross join lateral jsonb_array_elements(case when jsonb_typeof(u.recete) = 'array' then u.recete else '[]'::jsonb end) as s(x)
)
select 1 as no, 'reçete tetikleyicisi (urunler.recete)' as kontrol, (select count(*) from pg_trigger g where not g.tgisinternal and g.tgenabled = 'O' and g.tgname = 'rct_recete_koru' and g.tgrelid = 'public.urunler'::regclass)::text || ' tetikleyici' as durum
union all select 2, 'fonksiyonlar (rct_satir_denetle, rct_recete_koru, rct_varyant_coz, rct_surum)', (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in ('rct_satir_denetle', 'rct_recete_koru', 'rct_varyant_coz', 'rct_surum'))::text || ' / 4'
union all select 3, 'fiş yolu reçete denetiminden geçiyor (stk_yaz 2 yer, stk_fis_kaydet 1 yer → rct_varyant_coz)', (select case when (length(prosrc) - length(replace(prosrc, 'rct_varyant_coz(s)', ''))) / length('rct_varyant_coz(s)') = 2 then 'stk_yaz evet' else 'stk_yaz HAYIR' end from pg_proc where oid = to_regprocedure('public.stk_yaz(jsonb)'))
       || ' · ' || (select case when position('rct_varyant_coz(s)' in prosrc) > 0 then 'stk_fis_kaydet evet' else 'stk_fis_kaydet HAYIR' end from pg_proc where oid = to_regprocedure('public.stk_fis_kaydet(jsonb)'))
union all select 4, 'fonksiyonlar yalnız sunucu içinden çağrılır (anon / authenticated çalıştıramaz)', (select case when count(*) = 0 then '-' when bool_or(has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute')) then 'HAYIR — açık' else 'evet' end
       from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in ('rct_satir_denetle', 'rct_recete_koru', 'rct_varyant_coz'))
union all select 5, 'önkoşul: Paket Y yer tutucu kuralıyla kurulu', (select case when to_regprocedure('public.stk_varyant_coz_k(jsonb)') is null then 'Paket Y YOK' when (select position('KR077' in prosrc) > 0 from pg_proc where oid = to_regprocedure('public.stk_varyant_coz_k(jsonb)')) then 'evet' else 'Paket Y ESKİ sürüm (yer tutucu kuralı yok)' end)
union all select 6, 'reçete satırı (bilgi; paket mevcut satırlara dokunmaz)', (select count(*) from satir)::text || ' satır · renk kimliği dolu ' || (select count(*) from satir where renk_id is not null)::text || ' · ölçü kimliği dolu ' || (select count(*) from satir where olcu_id is not null)::text || ' · mamul rengi kimliği dolu ' || (select count(*) from satir where mamul_renk_id is not null)::text || ' · mamul bedeni kimliği dolu ' || (select count(*) from satir where mamul_olcu_id is not null)::text || ' · "Tüm Bedenler" kapsamlı ' || (select count(*) from satir where btrim(coalesce(mamul_beden, '')) = 'Tüm Bedenler')::text
       || ' · rengi yer tutucu olup kimlik alanı dolu (yok sayılır) ' || (select count(*) from satir where renk_id is not null and public.stk_yer_tutucu_mu(renk))::text
union all select 7, 'bugün tüketimi reddedilecek satır (bilgi): ad–kimlik çelişkili / kaydı yok / pasif renk', (select count(*) filter (where r.id is not null and public.stk_nrm(r.ad) is distinct from public.stk_nrm(s.renk))::text || ' / ' || count(*) filter (where r.id is null)::text || ' / ' || count(*) filter (where r.id is not null and not r.aktif)::text
       from satir s left join public.stk_renk r on r.id = s.renk_id where s.renk_id is not null and not public.stk_yer_tutucu_mu(s.renk))
union all select 9, 'önkoşul: Paket S (üretim emrine kimlik yazan tetikleyici)', (select case when count(*) = 1 then 'evet' else 'HAYIR' end from pg_trigger g where not g.tgisinternal and g.tgenabled = 'O' and g.tgname = 'tanim_kimlik_koru' and g.tgrelid = 'public.uretim'::regclass)
union all select 10, 'kimlik taşımayan üretim emri (bilgi; bu emirlerde kimlikli tüketim KR088 ile durur — emirler silinmez, değiştirilmez)', (select count(*) filter (where k)::text || ' / ' || count(*)::text || ' emir' from (select (not public.stk_yer_tutucu_mu(u.renk) and coalesce(u.ek ->> 'renkId', '') = '')
       or exists (select 1 from jsonb_array_elements(case when jsonb_typeof(u.beden_miktarlari) = 'array' then u.beden_miktarlari else '[]'::jsonb end) b where not public.stk_yer_tutucu_mu(b ->> 'beden') and coalesce(case when jsonb_typeof(u.ek -> 'olcuIdleri') = 'object' then u.ek -> 'olcuIdleri' ->> (b ->> 'beden') else null end, '') = '') as k from public.uretim u) q)
union all select 8, 'paket sürümü (istemci rct_surum ile sorar; yoksa / eskiyse reçeteye bağlı tüketimi göndermez)', (select case when to_regprocedure('public.rct_surum()') is null then 'ESKİ sürüm (rct_surum yok) — 78-r-uygula.sql yeniden çalıştırılmalı' else (select case when substring(p.prosrc from 'return ([0-9]+)') = '0' then 'DURDURULDU (rct_surum 0: reçeteye bağlı tüketim KR090 ile reddedilir; sürdürmek için 78-r-surdur.sql)' else 'sürüm ' || coalesce(substring(p.prosrc from 'return ([0-9]+)'), '?') end || ' · oturum açmış kullanıcı sorabilir: ' || case when has_function_privilege('authenticated', p.oid, 'execute') then 'evet' else 'HAYIR' end from pg_proc p where p.oid = to_regprocedure('public.rct_surum()')) end)
union all select 99, 'GENEL', case
    when (select count(*) from pg_trigger g where not g.tgisinternal and g.tgenabled = 'O' and g.tgname = 'rct_recete_koru') = 1
     and (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in ('rct_satir_denetle', 'rct_recete_koru', 'rct_varyant_coz', 'rct_surum')) = 4
     and (select position('rct_varyant_coz(s)' in prosrc) > 0 from pg_proc where oid = to_regprocedure('public.stk_fis_kaydet(jsonb)'))
     and (select (length(prosrc) - length(replace(prosrc, 'rct_varyant_coz(s)', ''))) / length('rct_varyant_coz(s)') = 2 from pg_proc where oid = to_regprocedure('public.stk_yaz(jsonb)'))
     and (select position('rct_teslim_denetle(p)' in prosrc) > 0 and position('rct.fis_kes' in prosrc) > 0 from pg_proc where oid = to_regprocedure('public.fis_kes(jsonb)'))
     and to_regprocedure('public.rct_teslim_fis_denetle(jsonb,jsonb,jsonb)') is not null then case when (select substring(prosrc from 'return ([0-9]+)') = '0' from pg_proc where oid = to_regprocedure('public.rct_surum()')) then 'KURULU — DURDURULDU' else 'KURULU' end
    when (select count(*) from pg_trigger g where not g.tgisinternal and g.tgname = 'rct_recete_koru') = 0
     and (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in ('rct_satir_denetle', 'rct_recete_koru', 'rct_varyant_coz', 'rct_surum')) = 0
     and (select position('rct_varyant_coz' in prosrc) = 0 from pg_proc where oid = to_regprocedure('public.stk_fis_kaydet(jsonb)'))
     and (select position('rct_varyant_coz' in prosrc) = 0 from pg_proc where oid = to_regprocedure('public.stk_yaz(jsonb)'))
     and coalesce((select position('rct_teslim_denetle' in prosrc) = 0 and position('rct.fis_kes' in prosrc) = 0 from pg_proc where oid = to_regprocedure('public.fis_kes(jsonb)')), true)
     and to_regprocedure('public.rct_teslim_denetle(jsonb)') is null then 'KURULU DEĞİL' else 'YARIM — sonucu gönder' end
order by 1;
