-- =====================================================================================================================
--  M7b1-fis-satir-koru.sql — fis_satir_koru TABLO AYRIMI (16 Aralık; YALNIZ YEREL sınama kopyaları — canlıya kurulmadı).
--  NE DÜZELİR: den210 gövdesinde (canlı editor/18, CRLF) `bag_sil` istisnası new.gecmis_siparis_id / new.gecmis_kalem_id'ye doğrudan
--  erişir; car_hareket / kas_hareket'te bu alanlar yok → herhangi bir değişiklik denemesi 42703 ile düşer (ret var, anlam yok).
--  NE DEĞİŞMEZ (korumayı gevşetme yok): DELETE reddi, fiş kapısı, fişsiz INSERT, ortak `bag` istisnası, iptalin geri açılmaması,
--  errcode kuralı (KR009 / 42501). Stok satırı istisnaları (varyant, bag_sil) aynı koşullarla yalnız stk_hareket'te. Cari / kasa
--  satırına yeni istisna AÇILMAZ; genel tutar düzenleme yolu yok (düzeltme bağlı mali belge yolundan).
--  ÖNKOŞUL: fis_satir_koru tam tanımı den210 değeri (md5(pg_get_functiondef) 4cf338541a76c4626ef96801ba29f347) ya da bu paket
--  (gövdede "M7b1:" işareti — tekrar çalıştırmak zararsız). Başka bir hâlde HİÇBİR ŞEY DEĞİŞMEZ. Geri alma: M7b1-fis-satir-koru-geri-al.sql.
--  Gövde dosyada LF; canlı hâliyle aynı satır sonu düzeni için kurulumda CRLF'e çevrilir.
-- =====================================================================================================================
begin;
do $$
declare
  t text := pg_get_functiondef('public.fis_satir_koru()'::regprocedure);
begin
  if t like '%M7b1:%' then
    raise notice 'M7b1 zaten kurulu — yeniden kuruluyor (aynı gövde)';
  elsif md5(t) <> '4cf338541a76c4626ef96801ba29f347' then
    raise exception 'M7b1 önkoşulu: fis_satir_koru beklenen den210 hâli değil (md5 %) — paket kurulmadı, hiçbir şey değişmedi', md5(t);
  end if;
end $$;
do $$
begin
  execute replace($g$CREATE OR REPLACE FUNCTION public.fis_satir_koru()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
declare
  duzen text := coalesce(current_setting('fis.duzen', true), '');
  yeni_j jsonb;
  eski_j jsonb;
  korunan boolean := false;
begin
  if not public.fis_kural_aktif() then
    if tg_op <> 'INSERT' then
      select exists(select 1 from public.stk_fis where id=old.fis_id and istek is not null) into korunan;
    end if;
    if tg_op <> 'DELETE' and not korunan then
      select exists(select 1 from public.stk_fis where id=new.fis_id and istek is not null) into korunan;
    end if;
    if not korunan then return case when tg_op = 'DELETE' then old else new end; end if;
  end if;
  if tg_op = 'DELETE' then
    raise exception 'Hareket silinmez — fişi iptal edin (% %)', tg_table_name, old.id using errcode = case when exists(select 1 from public.stk_ayar where nullif(min_istemci_surum,'') is not null) then 'KR009' else '42501' end;
  end if;
  if not public.fis_kapi_acik() then
    raise exception 'Hareket yalnız fiş kesilerek yazılır (% %) — eski yazma yolu kapalı', tg_table_name, new.id using errcode = case when exists(select 1 from public.stk_ayar where nullif(min_istemci_surum,'') is not null) then 'KR009' else '42501' end;
  end if;
  if tg_op = 'INSERT' then
    if new.fis_id is null then
      raise exception 'Fişsiz hareket yazılamaz (% %)', tg_table_name, new.id using errcode = '23502';
    end if;
    return new;
  end if;
  yeni_j := to_jsonb(new) - 'iptal' - 'iptal_zamani' - 'iptal_eden' - 'guncelleme';
  eski_j := to_jsonb(old) - 'iptal' - 'iptal_zamani' - 'iptal_eden' - 'guncelleme';
  if yeni_j is distinct from eski_j then
    if duzen = 'bag'
       and (yeni_j - 'siparis_id' - 'siparis_no' - 'kalem_id' - 'rezervasyon_siparis_id' - 'ek' - 'gecmis_siparis_id' - 'gecmis_kalem_id' - 'bag_cozum_zamani')
         = (eski_j - 'siparis_id' - 'siparis_no' - 'kalem_id' - 'rezervasyon_siparis_id' - 'ek' - 'gecmis_siparis_id' - 'gecmis_kalem_id' - 'bag_cozum_zamani')
       and ((yeni_j -> 'ek') is not distinct from (eski_j -> 'ek')
         or (yeni_j -> 'ek') is not distinct from ((eski_j -> 'ek') - 'siparisId' - 'kalemId' - 'rezervasyonSiparisId')
         or (yeni_j -> 'ek') is not distinct from ((eski_j -> 'ek') - 'siparisId' - 'kalemId')
         or (yeni_j -> 'ek') is not distinct from ((eski_j -> 'ek') - 'rezervasyonSiparisId')) then
      return new;
    end if;
    -- M7b1: stok satırına özgü iki istisna YALNIZ stk_hareket dalında değerlendirilir. Önceki gövde `bag_sil` koşulunda
    -- new.gecmis_siparis_id / new.gecmis_kalem_id alanlarına doğrudan erişiyordu; car_hareket / kas_hareket satırında bu alanlar
    -- yok → PL/pgSQL ifadeyi bütün olarak derlediği için (tg_table_name koşulu kısa devre garantisi vermez) 42703 "kayıtta alan yok".
    -- Ret yine oluyordu ama anlamsız ileti ve yanlış hata koduyla. Alanlar artık jsonb kopyadan okunur (yeni_j ->>), dal tabloya göre ayrılır.
    if tg_table_name = 'stk_hareket' then
      if duzen = 'varyant' and (yeni_j - 'varyant_id') = (eski_j - 'varyant_id') then
        return new;
      end if;
      if duzen = 'bag_sil' and old.iptal and new.iptal
         and (yeni_j ->> 'gecmis_siparis_id') is null and (yeni_j ->> 'gecmis_kalem_id') is null
         and (yeni_j - 'gecmis_siparis_id' - 'gecmis_kalem_id' - 'ek') = (eski_j - 'gecmis_siparis_id' - 'gecmis_kalem_id' - 'ek')
         and ((yeni_j -> 'ek') - 'silinenSiparis') is not distinct from coalesce(eski_j -> 'ek', '{}'::jsonb) then
        return new;
      end if;
    end if;
    -- car_hareket / kas_hareket: yalnız ortak `bag` istisnası (yukarıda). Tutar / tarih / açıklama düzenleme yolu AÇILMAZ; düzeltme
    -- bağlı mali belge yolundan (fiş iptali + yeni fiş, M4-4) yapılır. Aşağıdaki ret (KR009 «Hareket değiştirilemez») üç tabloda ortak.
    raise exception 'Hareket değiştirilemez — fişi iptal edip yeniden kesin (% %)', tg_table_name, new.id using errcode = case when exists(select 1 from public.stk_ayar where nullif(min_istemci_surum,'') is not null) then 'KR009' else '42501' end;
  end if;
  if old.iptal and not new.iptal then
    raise exception 'İptal edilmiş hareket geri açılamaz — yeni fiş kesin (% %)', tg_table_name, new.id using errcode = case when exists(select 1 from public.stk_ayar where nullif(min_istemci_surum,'') is not null) then 'KR009' else '42501' end;
  end if;
  return new;
end $function$
$g$, chr(10), chr(13) || chr(10));
end $$;
do $$ begin
  if pg_get_functiondef('public.fis_satir_koru()'::regprocedure) not like '%M7b1:%' then raise exception 'M7b1 doğrulama tutmadı — GERİ ALINDI'; end if;
end $$;
commit;
select 'fis_satir_koru' as islev, md5(prosrc) as govde_md5, md5(pg_get_functiondef(oid)) as tanim_md5 from pg_proc where oid = 'public.fis_satir_koru()'::regprocedure;
