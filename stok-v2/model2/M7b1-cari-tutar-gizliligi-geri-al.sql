-- M7b1-cari GERİ AL (yalnız yerel). M7b1-cari-tutar-gizliligi.sql'in değiştirdiği altı işlevi M7-0b1 gövdesine BİREBİR döndürür
-- (gövdeler kurulu M7-0b1'den pg_get_functiondef ile alındı; geri alma sonrası md5 önkoşuldaki değerlerle aynı olmalı — ölçümde sınanır),
-- fis_gece_denetimi'ni özgün gövdesine geri adlandırır, eklenen işlevleri ve 'cari' bayrak satırını kaldırır.
-- Önkoşul: cari bayrağı KAPALI (açıkken taban hakları kısılmış olur; önce mali_gizlilik_ayarla('cari', false)).
do $$ begin
  if exists (select 1 from public.mali_gizlilik where tablo = 'cari' and etkin) then
    raise exception 'M7b1-cari geri al: cari bayrağı açık; önce kapatın. Hiçbir şey değişmedi.' using errcode = '55000';
  end if;
end $$;

CREATE OR REPLACE FUNCTION public.gorebilir(p_alan text)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  t jsonb;
  eposta text;
  k jsonb;
  aday text;
  rol text;
begin
  if p_alan not in ('alis', 'satis') then
    raise exception 'gorebilir: bilinmeyen alan (%)', p_alan using errcode = '22023';
  end if;
  if auth.jwt() is null then return true; end if;
  rol := coalesce(auth.jwt() ->> 'role', '');
  if rol = 'service_role' then return true; end if;
  if rol <> 'authenticated' then return false; end if;
  select veri into t from public.tanimlar where id = 'tekil';
  if t is null or jsonb_typeof(t) <> 'object' or jsonb_typeof(t -> 'kullanicilar') is distinct from 'array' then return false; end if;
  if coalesce(t ->> 'girisAktifMi', '') <> 'true' then return false; end if;
  eposta := lower(coalesce(auth.jwt() ->> 'email', ''));
  if eposta = '' then return false; end if;
  for k in select jsonb_array_elements(t -> 'kullanicilar') loop
    aday := lower(coalesce(k ->> 'eposta', ''));
    if aday = '' then
      aday := regexp_replace(lower(translate(coalesce(k ->> 'kullaniciAdi', ''), 'ÇĞIİÖŞÜçğıöşü', 'CGIIOSUcgiosu')), '[^a-z0-9._-]', '', 'g') || '@atolye.local';
    end if;
    if aday <> eposta then continue; end if;
    if coalesce(k ->> 'rol', '') = 'Yönetici' then return true; end if;
    return coalesce(jsonb_typeof(k -> 'yetkiler' -> 'fiyat' -> (p_alan || 'Gor')) = 'boolean'
                    and (k -> 'yetkiler' -> 'fiyat' ->> (p_alan || 'Gor'))::boolean, false);
  end loop;
  return false;
end $function$

;

CREATE OR REPLACE FUNCTION public.mali_gizlilik_ayarla(p_tablo text, p_etkin boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_kim text := coalesce(auth.jwt() ->> 'email', 'sunucu');
  v_onceki boolean;
begin
  if auth.jwt() is not null and not public.yonetici_mi() then
    raise exception 'Mali gizlilik ayarını yalnız Yönetici değiştirebilir. Hiçbir şey değişmedi.' using errcode = '42501';
  end if;
  if p_tablo is distinct from 'urunler' then
    raise exception 'Mali gizlilik bu sürümde yalnız urunler için açılabilir (%).', p_tablo using errcode = '22023';
  end if;
  if p_etkin and coalesce((select veri ->> 'girisAktifMi' from public.tanimlar where id = 'tekil'), '') <> 'true' then
    raise exception 'Mali gizlilik giriş kapalıyken açılamaz (kimlik yok, kimse fiyat göremezdi). Hiçbir şey değişmedi.' using errcode = '22023';
  end if;
  select etkin into v_onceki from public.mali_gizlilik where tablo = p_tablo for update;
  update public.mali_gizlilik set etkin = p_etkin, degistiren = v_kim, zaman = now() where tablo = p_tablo;
  perform public.mg__haklari_uygula(p_etkin);
  insert into public.mali_gizlilik_gunluk (tablo, etkin, degistiren) values (p_tablo, p_etkin, v_kim);
  return jsonb_build_object('tablo', p_tablo, 'etkin', p_etkin, 'onceki', v_onceki);
end $function$

;

CREATE OR REPLACE FUNCTION public.mg__haklari_uygula(p_etkin boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_urun text;
  v_tum_urun text;
begin
  select string_agg(quote_ident(column_name), ', ' order by ordinal_position) into v_tum_urun
    from information_schema.columns where table_schema = 'public' and table_name = 'urunler';
  select string_agg(quote_ident(column_name), ', ' order by ordinal_position) into v_urun
    from information_schema.columns where table_schema = 'public' and table_name = 'urunler'
     and column_name not in ('alis_fiyati', 'satis_fiyati', 'fiyat_kurallari', 'ek');
  if p_etkin then
    revoke select on public.urunler from authenticated, anon;
    execute format('grant select (%s) on public.urunler to authenticated', v_urun);
    -- Fiyat sütunlarına DOĞRUDAN yazma da kapanır (16 Aralık, g7b3): tetikleyici gizli tekil fiyatı yalnız DEĞİŞTİYSE reddedebilir (UPDATE'te
    -- sütunun gönderilip gönderilmediğini göremez) → PATCH ile "doğru tahmin geçer, yanlışı KR167" kâhini. Uygulama bu sütunları yalnız
    -- `korumali_yaz` (tanımlayıcı) ile yazar; o yol niyeti görür (mg__korumali_on). INSERT hakkı kalır: yeni kartta gizli fiyat kuralı
    -- değerden bağımsızdır (sıfır değilse ret), çakışmada birleştiren ekleme UPDATE hakkı ister.
    revoke update on public.urunler from authenticated, anon;
    execute format('grant update (%s) on public.urunler to authenticated', v_urun);
    revoke select on public.cop from authenticated, anon;
    grant select (id, tur, baslik, silen, surum, olusturma) on public.cop to authenticated;
    revoke select on public.silinen_arsiv from authenticated, anon;
    grant select (id, tablo, islem, satir_id, zaman) on public.silinen_arsiv to authenticated;
    revoke select on public.gunluk from authenticated, anon;
    grant select (id, zaman, kullanici_id, kullanici_ad, kapsam) on public.gunluk to authenticated;
  else
    execute format('revoke select (%s) on public.urunler from authenticated', v_tum_urun);
    grant select on public.urunler to authenticated;
    execute format('revoke update (%s) on public.urunler from authenticated', v_tum_urun);
    grant update on public.urunler to authenticated;
    revoke select (id, tur, baslik, veri, silen, surum, olusturma) on public.cop from authenticated;
    grant select on public.cop to authenticated;
    revoke select (id, tablo, islem, satir_id, veri, silen, silen_eposta, zaman) on public.silinen_arsiv from authenticated;
    grant select on public.silinen_arsiv to authenticated;
    revoke select (id, zaman, kullanici_id, kullanici_ad, eylem, kapsam, ayrinti) on public.gunluk from authenticated;
    grant select on public.gunluk to authenticated;
  end if;
end $function$

;

CREATE OR REPLACE FUNCTION public.cop_oku()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  a boolean;
  s boolean;
begin
  perform public.mg__oturum_denetle();
  a := public.gorebilir('alis');
  s := public.gorebilir('satis');
  return coalesce((select jsonb_agg(case when c.tur = 'urun'
                                         then jsonb_set(to_jsonb(c), '{veri}', public.mg_cop_veri_maskele(c.veri, a, s))
                                         else to_jsonb(c) end order by c.id)
                     from public.cop c), '[]'::jsonb);
end $function$

;

CREATE OR REPLACE FUNCTION public.arsiv_oku(p_tablo text DEFAULT NULL::text, p_sinir integer DEFAULT 500)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  a boolean;
  s boolean;
  yon boolean;
begin
  perform public.mg__oturum_denetle();
  yon := auth.jwt() is null or public.yonetici_mi();
  a := public.gorebilir('alis');
  s := public.gorebilir('satis');
  return coalesce((select jsonb_agg(x order by (x ->> 'id')::bigint desc) from (
    select case
             when yon then to_jsonb(r)
             when r.tablo = 'urunler' then jsonb_set(to_jsonb(r) - 'silen_eposta', '{veri}', public.mg_urun_maskele(r.veri, a, s, 'satir'))
             when r.tablo = 'cop' and r.veri ->> 'tur' = 'urun'
               then jsonb_set(to_jsonb(r) - 'silen_eposta', '{veri,veri}', public.mg_cop_veri_maskele(r.veri -> 'veri', a, s))
             else to_jsonb(r) - 'silen_eposta' end as x
      from public.silinen_arsiv r
     where p_tablo is null or r.tablo = p_tablo
     order by r.id desc
     limit greatest(least(coalesce(p_sinir, 500), 5000), 1)) q), '[]'::jsonb);
end $function$

;

CREATE OR REPLACE FUNCTION public.gunluk_oku(p_sinir integer DEFAULT 300)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  a boolean;
  s boolean;
begin
  perform public.mg__oturum_denetle();
  a := public.gorebilir('alis');
  s := public.gorebilir('satis');
  return coalesce((select jsonb_agg(x order by x ->> 'zaman' desc) from (
    select case when a and s then to_jsonb(g)
                else jsonb_set(jsonb_set(to_jsonb(g), '{eylem}', to_jsonb(public.mg_gunluk_metni(g.eylem, a, s))),
                               '{ayrinti}',
                               case when jsonb_typeof(g.ayrinti -> 'degisiklikler') = 'string'
                                    then jsonb_set(g.ayrinti, '{degisiklikler}', to_jsonb(public.mg_gunluk_metni(g.ayrinti ->> 'degisiklikler', a, s)))
                                    else coalesce(g.ayrinti, 'null'::jsonb) end) end as x
      from public.gunluk g
     order by g.zaman desc
     limit greatest(least(coalesce(p_sinir, 300), 1000), 1)) q), '[]'::jsonb);
end $function$

;

do $$ begin
  if to_regprocedure('public.fis_gece_denetimi__m7b1c(text)') is not null then
    drop function if exists public.fis_gece_denetimi(text);
    alter function public.fis_gece_denetimi__m7b1c(text) rename to fis_gece_denetimi;
    revoke all on function public.fis_gece_denetimi(text) from service_role;  -- özgün ACL sırası: authenticated, service_role
    grant execute on function public.fis_gece_denetimi(text) to authenticated;
    grant execute on function public.fis_gece_denetimi(text) to service_role;
  end if;
end $$;
do $$ begin
  if to_regprocedure('public.car_yaz__m7b1c(jsonb)') is not null then
    drop function if exists public.car_yaz(jsonb);
    alter function public.car_yaz__m7b1c(jsonb) rename to car_yaz;
    grant execute on function public.car_yaz(jsonb) to authenticated;
  end if;
end $$;
drop function if exists public.cari_hareketleri_oku(text[], int, int);
drop function if exists public.cari_bakiye_oku(text[]);
drop function if exists public.mg__cari_haklari_uygula(boolean);
drop function if exists public.mg__ortak_haklari_uygula();
drop function if exists public.mg_cop_cari_maskele(text, jsonb, boolean, boolean, boolean);
drop function if exists public.mg_cari_kopya_maskele(jsonb, boolean, boolean, boolean);
drop function if exists public.mg_cari_kopya_hareket_maskele(jsonb, boolean, boolean, boolean);
drop function if exists public.mg_cari_hareket_maskele(jsonb, boolean);
drop function if exists public.mg_cari_satir_gorur(text, boolean, boolean, boolean);
drop function if exists public.mg__cari_ek_guvenli();
drop function if exists public.mg__cari_ayrinti_suz(jsonb);
delete from public.mali_gizlilik where tablo = 'cari';
alter table public.mali_gizlilik drop constraint if exists mali_gizlilik_tablo_check;
alter table public.mali_gizlilik add constraint mali_gizlilik_tablo_check check (tablo = 'urunler');
