-- M20 GERİ DÖNÜŞ — M19 sonrası hâle (P-8 / 1.744.975 envanteri) döner. Tek işlemde koşar (psql -1).
-- Sıra: önce görünümler (ince görünüm düşer, iç görünüm eski adına döner, hak geri verilir), sonra engel işlevi, satır kuralları,
-- okuma işlevleri (M13 metni BİREBİR — md5 önkoşulda beklenenle aynı olmalı; sınama karşılaştırır), en son kaldırılan haklar.
-- Veri değiştirmez; yalnız hak / kural / görünüm / işlev.
do $$
begin
  if to_regclass('public.m20__stk2_bakiye_v_ic') is null or to_regprocedure('public.m20__stk2_uretim_geri_engel_ic(text)') is null then
    raise exception 'M20 geri dönüşü: M20 kurulu değil (m20__ nesneleri yok). Hiçbir şey değişmedi.' using errcode = '55000';
  end if;
end $$;

-- ── Görünümler ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────
drop view public.stk2_bakiye_v, public.stk2_depo_durum_v, public.stk2_ayirma_oneri_v, public.stk2_kabul_v, public.stk2_usta_v,
          public.stk2_uretim_ihtiyac_v, public.stk2_uretim_tuketim_v, public.stk2_ihtiyac_v, public.stk2_tahsis_v, public.stk2_yolda_v,
          public.stk2_ihtiyac_fis_v, public.stk2_kalem_esleme_v, public.stk2_fis_v;
alter view public.m20__stk2_bakiye_v_ic rename to stk2_bakiye_v;
alter view public.m20__stk2_depo_durum_v_ic rename to stk2_depo_durum_v;
alter view public.m20__stk2_ayirma_oneri_v_ic rename to stk2_ayirma_oneri_v;
alter view public.m20__stk2_kabul_v_ic rename to stk2_kabul_v;
alter view public.m20__stk2_usta_v_ic rename to stk2_usta_v;
alter view public.m20__stk2_uretim_ihtiyac_v_ic rename to stk2_uretim_ihtiyac_v;
alter view public.m20__stk2_uretim_tuketim_v_ic rename to stk2_uretim_tuketim_v;
alter view public.m20__stk2_ihtiyac_v_ic rename to stk2_ihtiyac_v;
alter view public.m20__stk2_tahsis_v_ic rename to stk2_tahsis_v;
alter view public.m20__stk2_yolda_v_ic rename to stk2_yolda_v;
alter view public.m20__stk2_ihtiyac_fis_v_ic rename to stk2_ihtiyac_fis_v;
alter view public.m20__stk2_kalem_esleme_v_ic rename to stk2_kalem_esleme_v;
alter view public.m20__stk2_fis_v_ic rename to stk2_fis_v;
alter view public.stk2_ihtiyac_fis_v set (security_invoker = true);
grant select on public.stk2_bakiye_v, public.stk2_depo_durum_v, public.stk2_ayirma_oneri_v, public.stk2_kabul_v, public.stk2_usta_v,
                public.stk2_uretim_ihtiyac_v, public.stk2_uretim_tuketim_v, public.stk2_ihtiyac_v, public.stk2_tahsis_v, public.stk2_yolda_v,
                public.stk2_ihtiyac_fis_v, public.stk2_kalem_esleme_v, public.stk2_fis_v
  to authenticated;

-- ── Geri alma engel hesabı: çağıranın haklarıyla (M19 sonrası hâl) ─────────────────────────────────────────────────────────────────
alter function public.stk2_uretim_geri_engel(text) rename to m20__stk2_uretim_geri_engel_sil;
alter function public.m20__stk2_uretim_geri_engel_ic(text) rename to stk2_uretim_geri_engel;
alter function public.stk2_uretim_geri_engel(text) security invoker;
grant execute on function public.stk2_uretim_geri_engel(text) to authenticated;
create or replace view public.stk2_uretim_geri_v with (security_invoker = true) as
  select e.id as islem_id, e.uretim_id, e.tur, e.atama_id, e.iptal, e.olusturma,
    not exists (select 1 from public.stk2_uretim_geri_engel(e.id)) as geri_alinabilir,
    coalesce((select jsonb_agg(jsonb_build_object('kod', g.kod, 'belge', g.belge, 'aciklama', g.aciklama) order by g.sira, g.belge)
              from public.stk2_uretim_geri_engel(e.id) g), '[]'::jsonb) as engeller
  from public.stk2_uretim_islem e;
drop function public.m20__stk2_uretim_geri_engel_sil(text);

-- ── Satır kuralları ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
drop policy if exists m20_okuma on public.stk2_usta_hareket;
drop policy if exists m20_okuma on public.stk2_fis;
drop policy if exists m13_okuma on public.car_hareket;
create policy m13_okuma on public.car_hareket as restrictive for select to authenticated
  using ((select public.m13__gorur(array['cari', 'muhasebe', 'fisler']))
         or (uretim_id is not null and (select public.m13__gorur(array['uretim'])))
         or (siparis_no is not null and (select public.m13__gorur(array['siparis', 'stok']))));

-- ── Okuma işlevleri: M13 metni (M13-okuma-yetkisi.sql'den birebir) ──────────────────────────────────────────────────────────────
create or replace function public.siparisler_oku(p_sutunlar text[] default null, p_sinir integer default null, p_atla integer default 0,
                                                 p_idler text[] default null, p_durum_hesap boolean default false)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare t boolean;
begin
  -- M13: sipariş okuma (tam satır Sipariş görüntüleme ister)
  perform public.mg__oturum_denetle();
  t := public.m13__gorur(array['siparis']);
  return coalesce((select jsonb_agg(public.m13_siparis_maskele(
           case when p_sutunlar is null then s.j
                else (select coalesce(jsonb_object_agg(e.key, e.value), '{}'::jsonb) from jsonb_each(s.j) e
                       where e.key = 'id' or e.key = any (p_sutunlar)) end, t) order by s.id)
    from (select x.id, to_jsonb(x) || case when p_durum_hesap then jsonb_build_object('durum', public.siparis_durum_hesap(x.id, x.durum))
                                           else '{}'::jsonb end j
            from public.siparisler x where p_idler is null or x.id = any (p_idler) order by x.id
           offset greatest(coalesce(p_atla, 0), 0) limit p_sinir) s), '[]'::jsonb);
end $$;
revoke all on function public.siparisler_oku(text[], integer, integer, text[], boolean) from public, anon;
grant execute on function public.siparisler_oku(text[], integer, integer, text[], boolean) to authenticated;

create or replace function public.m13_siparis_yazma_koru()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- M13: görmediği sipariş alanını değiştiremez (M1302)
  if public.m13__gorur(array['siparis']) then return new; end if;
  if new.musteri_kodu is distinct from old.musteri_kodu or new.not_metni is distinct from old.not_metni
     or (coalesce(new.ek, '{}'::jsonb) - '__yz') is distinct from (coalesce(old.ek, '{}'::jsonb) - '__yz') then
    raise exception 'M1302: Siparişin görme yetkiniz olmayan bilgisi (müşteri kodu / not / ek bilgiler) değiştirilemez; kayıt yazılmadı.'
      using errcode = '42501';
  end if;
  return new;
end $$;
revoke all on function public.m13_siparis_yazma_koru() from public, anon, authenticated;

create or replace function public.fis_listesi_oku(p_sinir integer default null, p_atla integer default 0)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare c boolean; a boolean; s boolean; mh boolean;
begin
  -- M13: satır stk_fis kuralıyla; cari / muhasebe / fişler görmeyene hareket kopyaları kimliğe iner
  perform public.mg__oturum_denetle();
  c := public.gorebilir('cari'); a := public.gorebilir('alis'); s := public.gorebilir('satis');
  mh := public.m13__gorur(array['cari', 'muhasebe', 'fisler']);
  return coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'olusturma', x.olusturma, 'iptal', x.iptal,
                                     'veri', public.m13__fis_hareket_kis(
                                               case when public.mg_cari_satir_gorur(x.id, c, a, s) then x.veri else public.mg_fis_veri_maskele(x.veri) end, mh))
                                     order by x.olusturma desc, x.id)
    from (select v.id, v.olusturma, v.iptal, v.veri from public.fis_listesi v join public.stk_fis f on f.id = v.id
           where public.m13_fis_gorur(f.aile, f.tur, f.siparis_id, f.uretim_id)
           order by v.olusturma desc, v.id
           offset greatest(coalesce(p_atla, 0), 0) limit p_sinir) x), '[]'::jsonb);
end $$;

create or replace function public.cari_hareketleri_oku(p_cari_idler text[] default null, p_sinir integer default null, p_atla integer default 0)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  c boolean; a boolean; s boolean; g_tam boolean; g_ur boolean; g_sp boolean;
begin
  -- M13: satır car_hareket kuralıyla (sayfalamadan önce)
  perform public.mg__oturum_denetle();
  c := public.gorebilir('cari'); a := public.gorebilir('alis'); s := public.gorebilir('satis');
  g_tam := public.m13__gorur(array['cari', 'muhasebe', 'fisler']); g_ur := public.m13__gorur(array['uretim']);
  g_sp := public.m13__gorur(array['siparis', 'stok']);
  return coalesce((select jsonb_agg(public.mg_cari_hareket_maskele(x.j, public.mg_cari_satir_gorur(x.fis_id, c, a, s)) order by x.cari_id, x.id)
    from (select h.id, h.cari_id, h.fis_id,
                 jsonb_build_object('id', h.id, 'cari_id', h.cari_id, 'tarih', h.tarih, 'zaman', h.zaman, 'yon', h.yon, 'tutar', h.tutar,
                   'para_birimi', h.para_birimi, 'odeme_sekli', h.odeme_sekli, 'vade', h.vade, 'defter', h.defter, 'fis_no', h.fis_no,
                   'siparis_no', h.siparis_no, 'uretim_id', h.uretim_id, 'urun_ad', h.urun_ad, 'renk', h.renk, 'aciklama', h.aciklama,
                   'ek', h.ek) j
            from public.car_hareket h
           where not h.iptal and (p_cari_idler is null or h.cari_id = any (p_cari_idler))
             and (g_tam or (h.uretim_id is not null and g_ur) or (h.siparis_no is not null and g_sp))
           order by h.cari_id, h.id
           offset greatest(coalesce(p_atla, 0), 0) limit p_sinir) x), '[]'::jsonb);
end $$;

drop function public.m20__fis_hareket_kis(jsonb, boolean, boolean, boolean, boolean);
drop function public.m20__siparis_defter_maskele(jsonb, boolean);
-- §16.19 sipariş bağı (tablo kuralı ve iki okuma işlevi yukarıda M19 / M13 hâline döndü; artık çağıran yok)
drop function public.m20__car_siparis_bagli(text);
drop index public.m20__siparisler_siparis_no_ix;
drop index public.m20__uretim_siparis_no_ix;

-- ── Kaldırılan haklar ───────────────────────────────────────────────────────────────────────────────────────────────────────────
grant select (defter_tercihi, kayit_para_birimi, kayit_kurlari) on public.siparisler to authenticated;
grant select on public.stk_bakiye, public.stk2_tahsis_bakiye, public.stk2_tahsis_kaynak_bag, public.stk2_yolda_bakiye,
                public.stk2_yolda_kaynak_bag, public.stk_tahsis, public.stk_yolda_bag, public.stk2_usta_bakiye, public.stk2_usta_kaynak_bag,
                public.stk2_uretim_fire, public.stk2_ihtiyac, public.stk2_kalem_esleme, public.stk_kaynak_bag,
                public.stk2_uretim_fire_v, public.stk2_denetim_v, public.stk2_a2_denetim_v, public.stk2_a5_denetim_v
  to authenticated;
-- stk2_yolda_coz_belge önceden yalnız sütun hakkıyla açıktı (olusturan hariç)
grant select (fis_id, donem_id, alis_kalem_id, ihtiyac_id, esleme_id, esleme_iz, kalem_iz, miktar, gerekce, olusturma)
  on public.stk2_yolda_coz_belge to authenticated;

notify pgrst, 'reload schema';
