-- M7b3 GERİ ALMA — teklif / fatura gizliliği + sunucudan teklif → sipariş dönüşümü paketini kaldırır (YALNIZ YEREL).
-- Önkoşul: 'teklif' bayrağı KAPALI (açıksa durur). Özgün işlevler M7b2 hâlindeki gövdelerine döner (md5 önkoşulu kurulumla aynı).
-- İdempotent. Teklif / fatura satırlarına, siparişlere ve dönüştürülmüş tekliflere dokunmaz (veri silinmez).
do $$
begin
  if to_regprocedure('public.lst_yaz__m7b3(jsonb)') is null then
    raise notice 'M7b3 kurulu değil; yapılacak bir şey yok.';
    return;
  end if;
  -- M7b2b (17 Aralık) aynı yazma kapısı listesini genişletir; bu geri alma kapıyı M7b2 hâline döndürürken satinalma_planla kalırsa onun
  -- yazmaları kapıya takılırdı. Önce M7b2b geri alınır.
  if to_regprocedure('public.satinalma_planla(jsonb)') is not null then
    raise exception 'M7b3 geri alma: M7b2b (satinalma_planla) kurulu — önce M7b2b-satinalma-planla-geri-al.sql. Hiçbir şey değişmedi.' using errcode = '55000';
  end if;
  if public.mg__teklif_bayrak() then
    raise exception 'M7b3 geri alma: teklif bayrağı açık — önce mali_gizlilik_ayarla(''teklif'', false). Hiçbir şey değişmedi.' using errcode = '55000';
  end if;
end $$;

-- 1) Sarmalayıcıları kaldır, özgün adlarına döndür.
do $$ begin
  if to_regprocedure('public.lst_yaz__m7b3(jsonb)') is not null then
    drop function if exists public.lst_yaz(jsonb);
    alter function public.lst_yaz__m7b3(jsonb) rename to lst_yaz;
    grant execute on function public.lst_yaz(jsonb) to authenticated;
  end if;
  if to_regprocedure('public.arsiv_oku__m7b3(text, integer)') is not null then
    drop function if exists public.arsiv_oku(text, integer);
    alter function public.arsiv_oku__m7b3(text, integer) rename to arsiv_oku;
    grant execute on function public.arsiv_oku(text, integer) to authenticated;
  end if;
  if to_regprocedure('public.cop_oku__m7b3()') is not null then
    drop function if exists public.cop_oku();
    alter function public.cop_oku__m7b3() rename to cop_oku;
    grant execute on function public.cop_oku() to authenticated;
  end if;
end $$;

-- 2) Yeni işlevler.
drop function if exists public.teklif_siparise_cevir(jsonb);
drop function if exists public.teklif_oku(text);
drop function if exists public.mg__teklif_maskele(jsonb);
drop function if exists public.mg__fatura_maskele(jsonb);
drop function if exists public.mg_teklif_dogrudan_kapali(text);

-- 3) Satır kuralı (M7b1-fk hâli) — işlevler kaldırılmadan ÖNCE politika değişir (politika onlara bağlı).
drop policy if exists lst_okuma on public.lst_kayit;
create policy lst_okuma on public.lst_kayit for select to authenticated using (tablo <> 'fis_defteri' or public.mg_fis_defteri_tam());
drop function if exists public.mg_teklif_gorur();
drop function if exists public.mg_fatura_gorur();

-- 4) Yerinde değiştirilen üç işlev: M7b2 hâli (tk_son'dan alınan tam gövdeler).
CREATE OR REPLACE FUNCTION public.lst_belge(p_tablo text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public'
AS $function$
begin
  -- M7b1-fk: fiş defteri tam görmeyen oturuma doğrudan dönmez (satır kuralı zaten süzer; sessiz boş liste yerine açık ret → istemci
  -- fis_defteri_oku'ya geçer). Öteki listeler aynı.
  if p_tablo = 'fis_defteri' and not public.mg_fis_defteri_tam() then
    raise exception 'permission denied: fiş defteri mali alanları maskeli okunur (fis_defteri_oku)' using errcode = '42501';
  end if;
  return coalesce((select jsonb_agg(x.veri order by x.sira, x.id) from public.lst_kayit x where x.tablo = p_tablo and not x.iptal),
                  '[]'::jsonb);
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
  -- M7b2: 'siparis' eklendi; urunler / cari yolu M7b1-cari ile aynı.
  if auth.jwt() is not null and not public.yonetici_mi() then
    raise exception 'Mali gizlilik ayarını yalnız Yönetici değiştirebilir. Hiçbir şey değişmedi.' using errcode = '42501';
  end if;
  if p_tablo is null or p_tablo not in ('urunler', 'cari', 'siparis') then
    raise exception 'Mali gizlilik bu sürümde yalnız urunler, cari ve siparis için açılabilir (%).', p_tablo using errcode = '22023';
  end if;
  if p_etkin and coalesce((select veri ->> 'girisAktifMi' from public.tanimlar where id = 'tekil'), '') <> 'true' then
    raise exception 'Mali gizlilik giriş kapalıyken açılamaz (kimlik yok, kimse fiyat göremezdi). Hiçbir şey değişmedi.' using errcode = '22023';
  end if;
  select etkin into v_onceki from public.mali_gizlilik where tablo = p_tablo for update;
  update public.mali_gizlilik set etkin = p_etkin, degistiren = v_kim, zaman = now() where tablo = p_tablo;
  if p_tablo = 'urunler' then perform public.mg__haklari_uygula(p_etkin);
  elsif p_tablo = 'cari' then perform public.mg__cari_haklari_uygula(p_etkin); perform public.mg__ortak_haklari_uygula();
  else perform public.mg__siparis_haklari_uygula(p_etkin); perform public.mg__ortak_haklari_uygula(); end if;
  insert into public.mali_gizlilik_gunluk (tablo, etkin, degistiren) values (p_tablo, p_etkin, v_kim);
  return jsonb_build_object('tablo', p_tablo, 'etkin', p_etkin, 'onceki', v_onceki);
end $function$

;

CREATE OR REPLACE FUNCTION public.mg__siparis_yazma_denetlenir()
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_ctx text;
begin
  if not public.mg__siparis_bayrak() or auth.jwt() is null then return false; end if;
  get diagnostics v_ctx = pg_context;
  return v_ctx !~ 'function (public\.)?uretim_planla\(jsonb\)';
end $function$

;

revoke all on function public.mg__siparis_yazma_denetlenir() from public, anon, authenticated;

-- 5) Bayrak satırı + CHECK.
drop function if exists public.mg__teklif_bayrak();
delete from public.mali_gizlilik where tablo = 'teklif';
alter table public.mali_gizlilik drop constraint if exists mali_gizlilik_tablo_check;
alter table public.mali_gizlilik add constraint mali_gizlilik_tablo_check check (tablo in ('urunler', 'cari', 'siparis'));
