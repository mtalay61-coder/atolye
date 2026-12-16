-- M7b1-fk GERİ ALMA — M7b1-cari-fis-kasa-gizliligi.sql'in yaptığını birebir geri alır (YALNIZ YEREL). Cari bayrağı açıkken çalışmaz.
-- Döner: mg__cari_haklari_uygula, gunluk_oku, lst_belge M7b1-cari gövdesine (aşağıdaki metinler kurulu hâlden alınmıştır);
-- kas_yaz / lst_yaz / fis_bilgi / fis_iptal (937) sarmalayıcıları kalkar, özgün gövdeler adlarına ve authenticated hakkına döner; lst_okuma kuralı
-- `true`ya döner; eski_cari_hareketleri tetikleyicisi ve yeni işlevler kaldırılır. İdempotent (kurulu değilse yine aynı son hâl).
do $$ begin
  if exists (select 1 from public.mali_gizlilik where tablo = 'cari' and etkin) then
    raise exception 'M7b1-fk geri alma: cari bayrağı açıkken yapılmaz (önce kapatın). Hiçbir şey değişmedi.' using errcode = '55000';
  end if;
end $$;

drop policy if exists lst_okuma on public.lst_kayit;
create policy lst_okuma on public.lst_kayit for select to authenticated using (true);

drop trigger if exists mg_eski_cari_koru on public.eski_cari_hareketleri;

do $$ begin
  if to_regprocedure('public.kas_yaz__m7b1fk(jsonb)') is not null then
    drop function if exists public.kas_yaz(jsonb);
    alter function public.kas_yaz__m7b1fk(jsonb) rename to kas_yaz;
    grant execute on function public.kas_yaz(jsonb) to authenticated;
  end if;
  if to_regprocedure('public.lst_yaz__m7b1fk(jsonb)') is not null then
    drop function if exists public.lst_yaz(jsonb);
    alter function public.lst_yaz__m7b1fk(jsonb) rename to lst_yaz;
    grant execute on function public.lst_yaz(jsonb) to authenticated;
  end if;
  if to_regprocedure('public.fis_iptal__m7b1fk(jsonb)') is not null then
    drop function if exists public.fis_iptal(jsonb);
    alter function public.fis_iptal__m7b1fk(jsonb) rename to fis_iptal;
    grant execute on function public.fis_iptal(jsonb) to authenticated;
  end if;
  if to_regprocedure('public.fis_bilgi__m7b1fk(jsonb)') is not null then
    drop function if exists public.fis_bilgi(jsonb);
    alter function public.fis_bilgi__m7b1fk(jsonb) rename to fis_bilgi;
    grant execute on function public.fis_bilgi(jsonb) to authenticated;
  end if;
end $$;

-- mg__cari_haklari_uygula (M7b1-cari gövdesi)
CREATE OR REPLACE FUNCTION public.mg__cari_haklari_uygula(p_etkin boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  t text;
  v_acik text;
  v_tum text;
begin
  foreach t in array array['car_hareket', 'eski_cari_hareketleri'] loop
    select string_agg(quote_ident(column_name), ', ' order by ordinal_position) into v_tum
      from information_schema.columns where table_schema = 'public' and table_name = t;
    select string_agg(quote_ident(column_name), ', ' order by ordinal_position) into v_acik
      from information_schema.columns where table_schema = 'public' and table_name = t and column_name not in ('tutar', 'aciklama', 'ek');
    if p_etkin then
      execute format('revoke select on public.%I from authenticated, anon', t);
      execute format('grant select (%s) on public.%I to authenticated', v_acik, t);
    else
      execute format('revoke select (%s) on public.%I from authenticated', v_tum, t);
      execute format('grant select on public.%I to authenticated', t);
    end if;
  end loop;
end $function$

;

-- gunluk_oku (M7b1-cari gövdesi)
CREATE OR REPLACE FUNCTION public.gunluk_oku(p_sinir integer DEFAULT 300)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  a boolean;
  s boolean;
  c boolean;
begin
  -- M7b1-cari
  perform public.mg__oturum_denetle();
  a := public.gorebilir('alis');
  s := public.gorebilir('satis');
  c := public.gorebilir('cari');
  return coalesce((select jsonb_agg(x order by x ->> 'zaman' desc) from (
    select case when c or g.kapsam not in ('cari', 'muhasebe') then y
                else jsonb_set(jsonb_set(y, '{eylem}', to_jsonb(split_part(coalesce(y ->> 'eylem', ''), ':', 1)
                                                                 || case when position(':' in coalesce(y ->> 'eylem', '')) > 0 then ': (ayrıntı gizli)' else '' end)),
                               '{ayrinti}', public.mg__cari_ayrinti_suz(coalesce(y -> 'ayrinti', 'null'::jsonb))) end as x
      from (select g0.*, case when a and s then to_jsonb(g0)
                else jsonb_set(jsonb_set(to_jsonb(g0), '{eylem}', to_jsonb(public.mg_gunluk_metni(g0.eylem, a, s))),
                               '{ayrinti}',
                               case when jsonb_typeof(g0.ayrinti -> 'degisiklikler') = 'string'
                                    then jsonb_set(g0.ayrinti, '{degisiklikler}', to_jsonb(public.mg_gunluk_metni(g0.ayrinti ->> 'degisiklikler', a, s)))
                                    else coalesce(g0.ayrinti, 'null'::jsonb) end) end y
              from public.gunluk g0
             order by g0.zaman desc
             limit greatest(least(coalesce(p_sinir, 300), 1000), 1)) g) q), '[]'::jsonb);
end $function$

;

-- lst_belge (M7b1-cari gövdesi)
CREATE OR REPLACE FUNCTION public.lst_belge(p_tablo text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  select coalesce((select jsonb_agg(x.veri order by x.sira, x.id) from public.lst_kayit x where x.tablo = p_tablo and not x.iptal),
                  '[]'::jsonb)
$function$

;

revoke all on function public.mg__cari_haklari_uygula(boolean) from public, anon, authenticated;

drop function if exists public.mg_fis_mali_etkili(text);
drop function if exists public.mg_eski_cari_koru();
drop function if exists public.mg__yazma_kapisi_acik();
drop function if exists public.fis_defteri_oku();
drop function if exists public.muhasebe_oku();
drop function if exists public.fis_listesi_oku(int, int);
drop function if exists public.mg_fis_defteri_tam();
drop function if exists public.mg_defter_kaydi_maskele(jsonb);
drop function if exists public.mg_defter_kaydi_gorur(jsonb, boolean, boolean, boolean);
drop function if exists public.mg_fis_veri_maskele(jsonb);
drop function if exists public.mg__dizi_suz(jsonb, text[]);
drop function if exists public.mg__nesne_suz(jsonb, text[]);
drop function if exists public.mg__cari_kopya_guvenli();
drop function if exists public.mg__cek_guvenli();
drop function if exists public.mg__kasa_guvenli();
drop function if exists public.mg__stok_hareket_guvenli();
drop function if exists public.mg__kalem_guvenli();
drop function if exists public.mg__fis_guvenli();
