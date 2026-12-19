-- M13 GERİ ALMA (19 Aralık 2026; YALNIZ YEREL). M13-okuma-yetkisi.sql'in yaptığını birebir döndürür:
--   · cariler / siparisler: tablo düzeyinde SELECT authenticated'a geri (M13 öncesi hâl; sütun hakları REVOKE ile birlikte düşer);
--   · m13_okuma kısıtlayıcı politikaları (car_hareket, kas_hareket, kas_hesap, kas_cek, stk_fis, siparis_kalemleri) ve yazma tetikleri kalkar;
--   · altı okuma işlevinin gövdesi M13 öncesi hâline (aşağıdaki gövdeler kurulu 959 tabanından pg_get_functiondef ile alındı, değiştirilmedi);
--   · M13'ün eklediği işlevler kaldırılır. İdempotent.
drop trigger if exists m13_cari_yazma_koru on public.cariler;
drop trigger if exists m13_siparis_yazma_koru on public.siparisler;
drop policy if exists m13_okuma on public.car_hareket;
drop policy if exists m13_okuma on public.kas_hareket;
drop policy if exists m13_okuma on public.kas_hesap;
drop policy if exists m13_okuma on public.kas_cek;
drop policy if exists m13_okuma on public.stk_fis;
drop policy if exists m13_okuma on public.siparis_kalemleri;
revoke select on public.cariler from authenticated;
grant select on public.cariler to authenticated;
revoke select on public.siparisler from authenticated;
grant select on public.siparisler to authenticated;
CREATE OR REPLACE FUNCTION public.fis_listesi_oku(p_sinir integer DEFAULT NULL::integer, p_atla integer DEFAULT 0)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare c boolean; a boolean; s boolean;
begin
  perform public.mg__oturum_denetle();
  c := public.gorebilir('cari'); a := public.gorebilir('alis'); s := public.gorebilir('satis');
  return coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'olusturma', x.olusturma, 'iptal', x.iptal,
                                     'veri', case when public.mg_cari_satir_gorur(x.id, c, a, s) then x.veri else public.mg_fis_veri_maskele(x.veri) end)
                                     order by x.olusturma desc, x.id)
    from (select v.id, v.olusturma, v.iptal, v.veri from public.fis_listesi v order by v.olusturma desc, v.id
           offset greatest(coalesce(p_atla, 0), 0) limit p_sinir) x), '[]'::jsonb);
end $function$

;

CREATE OR REPLACE FUNCTION public.cari_hareketleri_oku(p_cari_idler text[] DEFAULT NULL::text[], p_sinir integer DEFAULT NULL::integer, p_atla integer DEFAULT 0)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  c boolean; a boolean; s boolean;
begin
  perform public.mg__oturum_denetle();
  c := public.gorebilir('cari'); a := public.gorebilir('alis'); s := public.gorebilir('satis');
  return coalesce((select jsonb_agg(public.mg_cari_hareket_maskele(x.j, public.mg_cari_satir_gorur(x.fis_id, c, a, s)) order by x.cari_id, x.id)
    from (select h.id, h.cari_id, h.fis_id,
                 jsonb_build_object('id', h.id, 'cari_id', h.cari_id, 'tarih', h.tarih, 'zaman', h.zaman, 'yon', h.yon, 'tutar', h.tutar,
                   'para_birimi', h.para_birimi, 'odeme_sekli', h.odeme_sekli, 'vade', h.vade, 'defter', h.defter, 'fis_no', h.fis_no,
                   'siparis_no', h.siparis_no, 'uretim_id', h.uretim_id, 'urun_ad', h.urun_ad, 'renk', h.renk, 'aciklama', h.aciklama,
                   'ek', h.ek) j
            from public.car_hareket h
           where not h.iptal and (p_cari_idler is null or h.cari_id = any (p_cari_idler))
           order by h.cari_id, h.id
           offset greatest(coalesce(p_atla, 0), 0) limit p_sinir) x), '[]'::jsonb);
end $function$

;

CREATE OR REPLACE FUNCTION public.muhasebe_oku()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare c boolean; a boolean; s boolean; v jsonb;
begin
  perform public.mg__oturum_denetle();
  c := public.gorebilir('cari'); a := public.gorebilir('alis'); s := public.gorebilir('satis');
  select coalesce((select ay.veri from public.kas_ayar ay where ay.id = 'tekil'), '{}'::jsonb)
    || jsonb_build_object(
      'kasalar', coalesce((select jsonb_agg(h.veri || jsonb_build_object('id', h.id, 'hareketler', coalesce((
          select jsonb_agg(case when public.mg_cari_satir_gorur(coalesce(x.fis_id, x.veri ->> 'fisNo'), c, a, s) then x.veri
                                else public.mg__nesne_suz(x.veri, public.mg__kasa_guvenli()) end order by x.sira desc, x.id)
            from public.kas_hareket x where x.hesap_id = h.id and not x.iptal), '[]'::jsonb)) order by h.sira, h.id)
        from public.kas_hesap h where h.tur = 'kasa' and h.aktif), '[]'::jsonb),
      'bankalar', coalesce((select jsonb_agg(h.veri || jsonb_build_object('id', h.id, 'hareketler', coalesce((
          select jsonb_agg(case when public.mg_cari_satir_gorur(coalesce(x.fis_id, x.veri ->> 'fisNo'), c, a, s) then x.veri
                                else public.mg__nesne_suz(x.veri, public.mg__kasa_guvenli()) end order by x.sira desc, x.id)
            from public.kas_hareket x where x.hesap_id = h.id and not x.iptal), '[]'::jsonb)) order by h.sira, h.id)
        from public.kas_hesap h where h.tur = 'banka' and h.aktif), '[]'::jsonb),
      'cekler', coalesce((select jsonb_agg(case when c then k.veri else public.mg__nesne_suz(k.veri, public.mg__cek_guvenli()) end
                                           order by k.sira desc, k.id)
        from public.kas_cek k where not k.iptal), '[]'::jsonb))
    into v;
  return jsonb_build_array(jsonb_build_object('id', 'tekil', 'veri', v));
end $function$

;

CREATE OR REPLACE FUNCTION public.fis_defteri_oku()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare c boolean; a boolean; s boolean;
begin
  perform public.mg__oturum_denetle();
  c := public.gorebilir('cari'); a := public.gorebilir('alis'); s := public.gorebilir('satis');
  return jsonb_build_array(jsonb_build_object('id', 'tekil', 'veri', coalesce((
    select jsonb_agg(case when public.mg_defter_kaydi_gorur(x.veri, c, a, s) then x.veri else public.mg_defter_kaydi_maskele(x.veri) end
                     order by x.sira, x.id)
      from public.lst_kayit x where x.tablo = 'fis_defteri' and not x.iptal), '[]'::jsonb)));
end $function$

;

CREATE OR REPLACE FUNCTION public.cari_bakiye_oku(p_cari_idler text[] DEFAULT NULL::text[])
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  c boolean; a boolean; s boolean;
begin
  perform public.mg__oturum_denetle();
  c := public.gorebilir('cari'); a := public.gorebilir('alis'); s := public.gorebilir('satis');
  return coalesce((select jsonb_agg(case when q.gorunmez > 0
                                         then jsonb_build_object('cari_id', q.cari_id, 'gizli', true)
                                         else jsonb_build_object('cari_id', q.cari_id, 'gizli', false, 'bakiye', q.bakiye) end order by q.cari_id)
    from (select h.cari_id,
                 count(*) filter (where not public.mg_cari_satir_gorur(h.fis_id, c, a, s)) gorunmez,
                 (select jsonb_object_agg(pb, tp) from (select coalesce(h2.para_birimi, 'TRY') pb,
                          sum(case h2.yon when 'Borç' then h2.tutar when 'Alacak' then -h2.tutar else 0 end) tp
                     from public.car_hareket h2 where h2.cari_id = h.cari_id and not h2.iptal group by 1) b) bakiye
            from public.car_hareket h
           where not h.iptal and (p_cari_idler is null or h.cari_id = any (p_cari_idler))
           group by h.cari_id) q), '[]'::jsonb);
end $function$

;

CREATE OR REPLACE FUNCTION public.siparis_kalemleri_oku(p_sinir integer DEFAULT 1000, p_atla integer DEFAULT 0, p_siparis_idler text[] DEFAULT NULL::text[])
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare a boolean; s boolean; yon boolean;
begin
  -- M7b2: sıra istemcinin doğrudan okumasıyla aynı (sira, id) — sayfalama kararlı.
  perform public.mg__oturum_denetle();
  yon := not public.mg__siparis_bayrak();
  a := public.gorebilir('alis'); s := public.gorebilir('satis');
  return coalesce((select jsonb_agg(public.mg_siparis_kalem_maskele(to_jsonb(k), yon or public.mg__siparis_tip_izin(
             coalesce(sp.tip::text, public.mg__siparis_tipi(k.siparis_id::text)), a, s)) order by k.sira, k.id)
    from (select * from public.siparis_kalemleri k0
           where p_siparis_idler is null or k0.siparis_id::text = any(p_siparis_idler)
           order by k0.sira, k0.id
           offset greatest(coalesce(p_atla, 0), 0) limit greatest(least(coalesce(p_sinir, 1000), 5000), 1)) k
    left join public.siparisler sp on sp.id::text = k.siparis_id::text), '[]'::jsonb);
end $function$

;

drop function if exists public.cariler_oku(text[], integer, integer, text[]);
drop function if exists public.siparisler_oku(text[], integer, integer, text[], boolean);
drop function if exists public.m13_cari_yazma_koru();
drop function if exists public.m13_siparis_yazma_koru();
drop function if exists public.m13_cari_maskele(jsonb, boolean, boolean, boolean, boolean);
drop function if exists public.m13__cari_gizli_kisim(jsonb, boolean, boolean, boolean);
drop function if exists public.m13__cari_ek_izinli(boolean, boolean);
drop function if exists public.m13__cari_gizli_kolon(boolean, boolean, boolean);
drop function if exists public.m13_siparis_maskele(jsonb, boolean);
drop function if exists public.m13_fis_gorur(text, text, text, text);
drop function if exists public.m13__fis_hareket_kis(jsonb, boolean);
drop function if exists public.m13__gorur(text[]);
