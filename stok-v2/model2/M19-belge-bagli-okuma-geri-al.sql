-- M19 GERİ ALMA — M13'ün dört işlev gövdesi ve stk_fis politikası BİREBİR (M13 dosyasından), üç görünüm M19 öncesi tanımla, yeni tetik /
-- politikalar / işlevler kaldırılır, stk2_eski_bakiye_v okuma hakkı geri verilir. İdempotent; M19 kurulu değilken de çalışır (no-op).
-- Doğrulama: geri almadan sonra P-2 hak envanteri 974 (M12 … M18) beklenen dosyasıyla AYNI olmalı (p7-onkosul / p2 envanteri).

-- Görünümler önce (m19__stk2_fis_gorur'a bağlılar). Tanımlar M19 öncesi pg_get_viewdef çıktısı.
create or replace view public.stk2_hareket_v as
 SELECT h.id, h.fis_id, h.donem_id, h.satir_no, h.varyant_id, h.urun_id, u.ad AS urun_ad, v.renk_id, r.ad AS renk_ad, r.kod AS renk_kod,
    v.olcu_id, o.ad AS olcu_ad, h.depo_id, d.ad AS depo_ad, h.girilen_miktar, h.girilen_birim_id, bg.ad AS girilen_birim_ad, h.katsayi,
    h.miktar, a.ana_birim_id, ba.ad AS ana_birim_ad, h.iptal
   FROM stk2_hareket h
     LEFT JOIN stk_varyant v ON v.id = h.varyant_id
     LEFT JOIN urunler u ON u.id = h.urun_id
     LEFT JOIN stk_renk r ON r.id = v.renk_id
     LEFT JOIN stk_olcu o ON o.id = v.olcu_id
     JOIN stk_depo d ON d.id = h.depo_id
     JOIN birim bg ON bg.id = h.girilen_birim_id
     LEFT JOIN urun_stok_ayar a ON a.urun_id = h.urun_id
     LEFT JOIN birim ba ON ba.id = a.ana_birim_id;

create or replace view public.stk2_fis_kullanim_v as
 SELECT g.fis_id AS giris_fis_id, c.fis_id AS kullanan_fis_id, fc.no AS kullanan_fis_no, sum(k.miktar) AS miktar
   FROM stk_kaynak_bag k
     JOIN stk2_hareket g ON g.id = k.giris_hareket_id
     JOIN stk2_hareket c ON c.id = k.cikis_hareket_id
     JOIN stk2_fis fc ON fc.id = c.fis_id
  WHERE NOT k.cozuldu AND g.fis_id <> c.fis_id
  GROUP BY g.fis_id, c.fis_id, fc.no;

create or replace view public.stk2_fis_v as
 SELECT f.id, f.no, f.tur, f.donem_id, f.istek, f.olusturma, f.kaynak_depo_id, dk.ad AS kaynak_depo_ad, f.hedef_depo_id, dh.ad AS hedef_depo_ad,
    f.neden_id, n.ad AS neden_ad, f.aciklama, f.islem_grubu, f.iptal, f.iptal_zamani, f.iptal_istek, f.iptal_neden_id, ni.ad AS iptal_neden_ad,
    f.iptal_aciklama,
    ( SELECT count(*) AS count FROM stk2_hareket h WHERE h.fis_id = f.id) AS satir_sayisi,
    ( SELECT string_agg(DISTINCT d.ad, ', '::text) AS string_agg FROM stk2_hareket h JOIN stk_depo d ON d.id = h.depo_id WHERE h.fis_id = f.id) AS depolar
   FROM stk2_fis f
     LEFT JOIN stk_depo dk ON dk.id = f.kaynak_depo_id
     LEFT JOIN stk_depo dh ON dh.id = f.hedef_depo_id
     LEFT JOIN stk2_neden n ON n.id = f.neden_id
     LEFT JOIN stk2_neden ni ON ni.id = f.iptal_neden_id;

drop policy if exists m19_okuma on public.stk2_hareket;
drop policy if exists m19_okuma on public.stk_hareket;
grant select on public.stk2_eski_bakiye_v to authenticated;
drop trigger if exists m19_cari_ekleme_koru on public.cariler;

-- M13 gövdeleri (M13-okuma-yetkisi.sql'den birebir).
create or replace function public.m13__cari_ek_izinli(p_fatura boolean, p_sevk boolean)
returns text[] language sql immutable set search_path = public as $$
  select array['fiyatGrubuId', 'altTip', 'resmiUnvan', 'ulke', '__yz']
         || case when p_fatura then array['vergiDairesi', 'tckn', 'il', 'ilce', 'eposta', 'efaturaMukellef', 'efaturaEtiket'] else '{}'::text[] end
         || case when p_sevk then array['subeler'] else '{}'::text[] end
$$;

create or replace function public.cariler_oku(p_sutunlar text[] default null, p_sinir integer default null, p_atla integer default 0,
                                              p_idler text[] default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare t boolean; fa boolean; sv boolean; rs boolean;
begin
  -- M13: cari okuma (kişisel bilgi Cari görüntüleme ister)
  perform public.mg__oturum_denetle();
  t := public.m13__gorur(array['cari']); fa := public.m13__gorur(array['fisler']); sv := public.m13__gorur(array['stok']);
  rs := public.m13__gorur(array['uretim', 'siparis']);
  return coalesce((select jsonb_agg(public.m13_cari_maskele(
           case when p_sutunlar is null then to_jsonb(c)
                else (select coalesce(jsonb_object_agg(e.key, e.value), '{}'::jsonb) from jsonb_each(to_jsonb(c)) e
                       where e.key = 'id' or e.key = any (p_sutunlar)) end, t, fa, sv, rs) order by c.id)
    from (select * from public.cariler x where p_idler is null or x.id = any (p_idler) order by x.id
           offset greatest(coalesce(p_atla, 0), 0) limit p_sinir) c), '[]'::jsonb);
end $$;

create or replace function public.m13_cari_yazma_koru()
returns trigger language plpgsql security definer set search_path = public as $$
declare fa boolean; sv boolean; rs boolean;
begin
  -- M13: görmediği cari alanını değiştiremez (M1301)
  if public.m13__gorur(array['cari']) then return new; end if;
  fa := public.m13__gorur(array['fisler']); sv := public.m13__gorur(array['stok']); rs := public.m13__gorur(array['uretim', 'siparis']);
  if public.m13__cari_gizli_kisim(to_jsonb(old), fa, sv, rs) is distinct from public.m13__cari_gizli_kisim(to_jsonb(new), fa, sv, rs) then
    raise exception 'M1301: Cari kartının görme yetkiniz olmayan bilgisi (iletişim / kimlik / adres) değiştirilemez; kayıt yazılmadı.'
      using errcode = '42501';
  end if;
  return new;
end $$;

create or replace function public.m13_fis_gorur(p_aile text, p_tur text, p_siparis_id text, p_uretim_id text)
returns boolean language sql stable security definer set search_path = public as $$
  -- M13: fiş başlığı
  select case when p_aile = 'para'
              then public.m13__gorur(array['cari', 'muhasebe', 'fisler'])
                   or ((p_tur = 'Satış' or p_siparis_id is not null) and public.m13__gorur(array['siparis']))
                   or (p_uretim_id is not null and public.m13__gorur(array['uretim']))
              else public.m13__gorur(array['stok', 'fisler', 'uretim', 'siparis', 'cari', 'muhasebe']) end
$$;
drop policy if exists m13_okuma on public.stk_fis;
create policy m13_okuma on public.stk_fis as restrictive for select to authenticated
  using (case when aile = 'para'
              then (select public.m13__gorur(array['cari', 'muhasebe', 'fisler']))
                   or ((tur = 'Satış' or siparis_id is not null) and (select public.m13__gorur(array['siparis'])))
                   or (uretim_id is not null and (select public.m13__gorur(array['uretim'])))
              else (select public.m13__gorur(array['stok', 'fisler', 'uretim', 'siparis', 'cari', 'muhasebe'])) end);

drop function if exists public.m19_cari_ekleme_koru();
drop function if exists public.m19__stk2_fis_gorur(text);
drop function if exists public.m19__belge_carileri();
