-- M7b2 GERİ ALMA — sipariş kalem fiyatı gizliliğini kaldırır; alt_yaz / arsiv_oku / cop_oku / mali_gizlilik_ayarla M7b1-fk hâline döner
-- (md5 kurulum önkoşulundakiyle aynı — ölçüm: k16 SONRA'nın geri-al adımı). YALNIZ YEREL. İdempotent. Veri değiştirmez.
do $$
begin
  if coalesce((select etkin from public.mali_gizlilik where tablo = 'siparis'), false) then
    raise exception 'M7b2 geri alma: siparis bayrağı açıkken yapılmaz (önce mali_gizlilik_ayarla(''siparis'', false)). Hiçbir şey değişmedi.' using errcode = '55000';
  end if;
end $$;

drop trigger if exists mg_siparis_kalem_fiyat_koru on public.siparis_kalemleri;
drop trigger if exists mg_siparis_tip_koru on public.siparisler;
drop trigger if exists mg_siparis_mali_koru on public.car_hareket;

do $$ begin
  if to_regprocedure('public.alt_yaz__m7b2(jsonb)') is not null then
    drop function if exists public.alt_yaz(jsonb);
    alter function public.alt_yaz__m7b2(jsonb) rename to alt_yaz;
  end if;
  if to_regprocedure('public.arsiv_oku__m7b2(text, integer)') is not null then
    drop function if exists public.arsiv_oku(text, integer);
    alter function public.arsiv_oku__m7b2(text, integer) rename to arsiv_oku;
  end if;
  if to_regprocedure('public.cop_oku__m7b2()') is not null then
    drop function if exists public.cop_oku();
    alter function public.cop_oku__m7b2() rename to cop_oku;
  end if;
end $$;
revoke all on function public.alt_yaz(jsonb) from public, anon;
grant execute on function public.alt_yaz(jsonb) to authenticated;
revoke all on function public.arsiv_oku(text, integer) from public, anon;
grant execute on function public.arsiv_oku(text, integer) to authenticated;
revoke all on function public.cop_oku() from public, anon;
grant execute on function public.cop_oku() to authenticated;

-- Tablo hakkı bayrak kapalı hâline (kurulumdan önceki: authenticated tablo SELECT).
do $$ declare v_tum text; begin
  select string_agg(quote_ident(column_name), ', ' order by ordinal_position) into v_tum
    from information_schema.columns where table_schema = 'public' and table_name = 'siparis_kalemleri';
  execute format('revoke select (%s) on public.siparis_kalemleri from authenticated', v_tum);
  grant select on public.siparis_kalemleri to authenticated;
end $$;

-- mali_gizlilik_ayarla: M7b1-cari gövdesi (birebir).
create or replace function public.mali_gizlilik_ayarla(p_tablo text, p_etkin boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_kim text := coalesce(auth.jwt() ->> 'email', 'sunucu');
  v_onceki boolean;
begin
  -- M7b1-cari: 'cari' eklendi; urunler yolu M7-0b1 ile aynı.
  if auth.jwt() is not null and not public.yonetici_mi() then
    raise exception 'Mali gizlilik ayarını yalnız Yönetici değiştirebilir. Hiçbir şey değişmedi.' using errcode = '42501';
  end if;
  if p_tablo is distinct from 'urunler' and p_tablo is distinct from 'cari' then
    raise exception 'Mali gizlilik bu sürümde yalnız urunler ve cari için açılabilir (%).', p_tablo using errcode = '22023';
  end if;
  if p_etkin and coalesce((select veri ->> 'girisAktifMi' from public.tanimlar where id = 'tekil'), '') <> 'true' then
    raise exception 'Mali gizlilik giriş kapalıyken açılamaz (kimlik yok, kimse fiyat göremezdi). Hiçbir şey değişmedi.' using errcode = '22023';
  end if;
  select etkin into v_onceki from public.mali_gizlilik where tablo = p_tablo for update;
  update public.mali_gizlilik set etkin = p_etkin, degistiren = v_kim, zaman = now() where tablo = p_tablo;
  if p_tablo = 'urunler' then perform public.mg__haklari_uygula(p_etkin);
  else perform public.mg__cari_haklari_uygula(p_etkin); perform public.mg__ortak_haklari_uygula(); end if;
  insert into public.mali_gizlilik_gunluk (tablo, etkin, degistiren) values (p_tablo, p_etkin, v_kim);
  return jsonb_build_object('tablo', p_tablo, 'etkin', p_etkin, 'onceki', v_onceki);
end $function$
;
revoke all on function public.mali_gizlilik_ayarla(text, boolean) from public, anon;
grant execute on function public.mali_gizlilik_ayarla(text, boolean) to authenticated;

drop function if exists public.siparis_kalemleri_oku(int, int, text[]);
drop function if exists public.mg__siparis_haklari_uygula(boolean);
drop function if exists public.mg_siparis_kopya_maskele(jsonb, boolean);
drop function if exists public.mg_siparis_kalem_maskele(jsonb, boolean);
drop function if exists public.mg_siparis_mali_koru();
drop function if exists public.mg_siparis_tip_koru();
drop function if exists public.mg_siparis_kalem_fiyat_koru();
drop function if exists public.mg__siparis_yazma_denetlenir();
drop function if exists public.mg_siparis_fiyat_gorur(text);
drop function if exists public.mg__siparis_tipi(text);
drop function if exists public.mg__siparis_tip_izin(text, boolean, boolean);
drop function if exists public.mg__siparis_bayrak();

delete from public.mali_gizlilik where tablo = 'siparis';
alter table public.mali_gizlilik drop constraint if exists mali_gizlilik_tablo_check;
alter table public.mali_gizlilik add constraint mali_gizlilik_tablo_check check (tablo in ('urunler', 'cari'));
