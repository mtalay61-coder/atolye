-- M7b1-cari — CARİ HAREKETİ TUTAR GİZLİLİĞİ (mali gizlilik dilim 7b-1, okuma tarafı; YALNIZ YEREL). Canlıya / deneme projesine kurulmaz.
-- Plan: wplan stok-v2/tasarim/240 §19.3, §19.4 (S-1…S-3 kullanıcı kararları), §23–§24. Ölçüm: test/model2/m7b1-cari-gizlilik-olcum.js.
-- Önkoşul: M7-0a + M7-0b1 (bu dosyanın DEĞİŞTİRDİĞİ altı işlevin md5'i M7-0b1'in kurduğu hâlle aynı olmalı) + M7b1 fis_satir_koru.
-- Geri alma: M7b1-cari-tutar-gizliligi-geri-al.sql (altı işlevi M7-0b1 gövdesine birebir döndürür). İdempotent.
--
-- KAPSAM (yalnız cari hareketi ve onun birebir kopyaları):
--   car_hareket: tutar, aciklama (S-1: yetkisize serbest açıklama TÜMDEN gizli), ek içindeki her anahtar — güvenli liste DIŞINDAKİ
--   (resmiTutar, birimFiyat, hamBirimFiyat, matrah, kdvOrani, kdvTutari, hesapTutar, kur, kurHedef, cek … hepsi) gizlenir.
--   Görünümler cari_hareketleri / car_eski_hareketler_g (security_invoker → taban hakkına bağlı), eski_cari_hareketleri.
--   Kopyalar: çöpteki cari kopyası (cop tur='cari', hareketler), silinen arşivi (car_hareket / cariler / cop cari), günlük (kapsam cari).
--   Türetilmiş: bakiye (cari_bakiye_oku — S-2: yetkisize kapalı; kısmi görünürlükte de kapalı), fis_gece_denetimi yanıtındaki tutar.
-- KAPSAM DIŞI (AÇIK; bu paket kurulu ve bayrak açıkken bile "cari tutarı gizli" DENMEZ — 240 §24 yol / koruma tablosu):
--   stk_fis tutar / kdv / kur / kalemler (fiş bağlantısı: aynı tutar fiş başlığından okunur — ölçülür, kapatılmaz); kas_hareket / muhasebe
--   (kasa karşılığı); fis_defteri tekil belgesi; teklifler / faturalar; stk2 model 2 okuma işlevleri; gün sonu (sunucu dışı işlev);
--   Realtime yayını; istemcinin yerel kopyaları (istemci dilimi).
--
-- KARARLAR (kullanıcı, 16 Aralık, 240 §19.4):
--   S-1 serbest açıklama yetkisize tümden gizli; belge türü / numarası ayrı gösterilebilir (fis_no sütunu açık kalır).
--   S-2 yalnız cari görüntüleme hakkı olan → hareketler tutarsız; bakiye, toplam ve mali dışa aktarım kapalı.
--   S-3 fiş kaynaklı satırda toplam / KDV / kur / cari etkisi gor.cari VE ilgili alış / satış izni; eksik izinle AÇILMAZ.
--   K-6/7-1 yeni izin Yönetici olmayanlara kendiliğinden verilmez (varsayılan ret).
-- SEÇİMLER (Claude; kullanıcı kararı değil):
--   * İzin anahtarı yetkiler.fiyat.cariGor (alisGor / satisGor ile aynı grup).
--   * S-3 türe göre ayrım (mg_cari_satir_gorur): fiş yok (fis_id boş) → gor.cari; stok fişi önek 'AF' → +alış, 'SF' → +satış, başka
--     önek → +alış +satış; para fişi tür 'Alış' → +alış, 'Satış' → +satış, öteki para fişleri (Tahsilat / Ödeme / Virman / Maaş / Mesai /
--     Çek …) → yalnız gor.cari (fiyat taşımaz); fiş bulunamadı → +alış +satış. Ayırt edilemeyen durumda EN SIKI koşul.
--   * ek GÜVENLİ LİSTE (mg__cari_ek_guvenli): yalnız tutar taşımayan anahtarlar açık kalır; listede olmayan her anahtar gizlidir.
--   * Bayrak 'cari' ayrı satır (mali_gizlilik); urunler bayrağından bağımsız. Ortak içerik sütunları (cop.veri, silinen_arsiv.veri,
--     gunluk.eylem / ayrinti) iki bayraktan BİRİ açıksa kapalıdır.

-- 0) ÖNKOŞUL — hiçbir şey değişmeden durur.
do $$
declare
  beklenen jsonb := '{"gorebilir":"36292b7b431172113851788633fbc1fb","mali_gizlilik_ayarla":"815e0f70604c8a5a52f07f0fa4735b68",
    "mg__haklari_uygula":"56d02f252080dcb5dd12a24ca4de62b5","cop_oku":"3417cbe780d0c6e3c41f3d654eadc02a",
    "arsiv_oku":"53eacaaacc4c9acc0fb1d3a2cbb979f9","gunluk_oku":"194aa794178ce8e9a980da74e3a57130"}';
  ad text; v text; isaretli boolean;
begin
  if to_regprocedure('public.korumali_yaz(text, jsonb)') is null or to_regprocedure('public.urunler_oku(text[], integer, integer, text[])') is null then
    raise exception 'M7b1-cari önkoşulu eksik: M7-0a ve M7-0b1 kurulu olmalı. Hiçbir şey değişmedi.' using errcode = '55000';
  end if;
  if position('M7b1:' in coalesce((select prosrc from pg_proc where oid = 'public.fis_satir_koru'::regproc), '')) = 0 then
    raise exception 'M7b1-cari önkoşulu eksik: M7b1 fis_satir_koru kurulu değil. Hiçbir şey değişmedi.' using errcode = '55000';
  end if;
  isaretli := position('M7b1-cari:' in coalesce((select prosrc from pg_proc where oid = 'public.gorebilir'::regproc), '')) > 0;
  if not isaretli then
    for ad in select jsonb_object_keys(beklenen) loop
      select md5(pg_get_functiondef(p.oid)) into v from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname = 'public' and p.proname = ad;
      if v is distinct from beklenen ->> ad then
        raise exception 'M7b1-cari önkoşulu: % gövdesi M7-0b1 hâlinden farklı (md5 %). Hiçbir şey değişmedi.', ad, v using errcode = '55000';
      end if;
    end loop;
  end if;
  if exists (select 1 from public.mali_gizlilik where etkin) then
    raise exception 'M7b1-cari: bir mali gizlilik bayrağı açıkken kurulmaz (önce kapatın). Hiçbir şey değişmedi.' using errcode = '55000';
  end if;
end $$;

-- 1) BAYRAK SATIRI --------------------------------------------------------------------------------------------------------------
alter table public.mali_gizlilik drop constraint if exists mali_gizlilik_tablo_check;
alter table public.mali_gizlilik add constraint mali_gizlilik_tablo_check check (tablo in ('urunler', 'cari'));
insert into public.mali_gizlilik (tablo, etkin) values ('cari', false) on conflict (tablo) do nothing;

-- 2) GÖRME İZNİ — 'cari' eklendi; 'alis' / 'satis' gövdesi M7-0b1 ile AYNI.
create or replace function public.gorebilir(p_alan text)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  t jsonb;
  eposta text;
  k jsonb;
  aday text;
  rol text;
begin
  -- M7b1-cari: 'cari' → yetkiler.fiyat.cariGor (seçim). Varsayılan ret; Yönetici her zaman görür.
  if p_alan not in ('alis', 'satis', 'cari') then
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
end $$;

-- 3) SATIR GÖRME KURALI (S-3) VE MASKE ------------------------------------------------------------------------------------------
-- ek içinde tutar TAŞIMAYAN anahtarlar (güvenli liste; seçim). Listede olmayan her anahtar gizlidir (bilinmeyen = gizli).
create or replace function public.mg__cari_ek_guvenli()
returns text[] language sql immutable as $$
  select array['beden', 'miktar', 'birim', 'kalemParaBirimi', 'esId', 'siparisId', 'kalemId', 'cariAd', 'kullanici', 'muhasebeBagId',
               'hesapAd', 'hesapPB', 'islemTipi', 'uretimFisAdi', 'giderKartId', 'karsiCariId', 'cekId', 'cekNo', 'bolumId',
               'demirbasId', 'faturaNo', 'faturaId', 'yazimKimligi', 'urunId', 'renkId']
$$;

-- Fiş kaynaklı satırın mali alanlarını bu oturum görebilir mi (S-3). c / a / s: gorebilir('cari' / 'alis' / 'satis') önceden hesaplanmış.
create or replace function public.mg_cari_satir_gorur(p_fis_id text, c boolean, a boolean, s boolean)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare f record;
begin
  if not c then return false; end if;
  if p_fis_id is null or p_fis_id = '' then return true; end if;
  if a and s then return true; end if;
  select aile, onek, tur into f from public.stk_fis where id = p_fis_id;
  if not found then return a and s; end if;
  if f.aile = 'stok' then
    return case f.onek when 'AF' then a when 'SF' then s else a and s end;
  end if;
  if f.aile = 'para' then
    return case f.tur when 'Alış' then a when 'Satış' then s else true end;
  end if;
  return a and s;
end $$;
revoke all on function public.mg_cari_satir_gorur(text, boolean, boolean, boolean) from public, anon, authenticated;

-- Satır maskesi (DB sütun adları). Görünmüyorsa tutar + aciklama kaldırılır, ek güvenli listeye indirilir; gizli_alanlar eklenir.
create or replace function public.mg_cari_hareket_maskele(r jsonb, p_gorur boolean)
returns jsonb language plpgsql immutable set search_path = public as $$
declare
  ek jsonb := case when jsonb_typeof(r -> 'ek') = 'object' then r -> 'ek' else '{}'::jsonb end;
  guvenli text[] := public.mg__cari_ek_guvenli();
  yeni_ek jsonb;
  gizli jsonb := '[]'::jsonb;
begin
  if p_gorur or r is null then return r; end if;
  select coalesce(jsonb_object_agg(e.key, e.value) filter (where e.key = any (guvenli)), '{}'::jsonb),
         coalesce(jsonb_agg(to_jsonb('ek.' || e.key) order by e.key) filter (where not (e.key = any (guvenli))), '[]'::jsonb)
    into yeni_ek, gizli
    from jsonb_each(ek) e;
  if r ? 'tutar' then gizli := '["tutar"]'::jsonb || gizli; end if;
  if r ? 'aciklama' then gizli := gizli || '["aciklama"]'::jsonb; end if;
  return (r - 'tutar' - 'aciklama') || jsonb_build_object('ek', yeni_ek, 'gizli_alanlar', gizli);
end $$;

-- Uygulama biçimli hareket (çöp / arşiv kopyası: tutar, aciklama ve ek anahtarları KÖKTE; fisId uygulama adıyla).
create or replace function public.mg_cari_kopya_hareket_maskele(h jsonb, c boolean, a boolean, s boolean)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  guvenli text[] := public.mg__cari_ek_guvenli() || array['id', 'cariId', 'tarih', 'zaman', 'yon', 'paraBirimi', 'odemeSekli', 'vade',
                     'defter', 'fisNo', 'siparisNo', 'uretimId', 'urunAd', 'renk', 'fisId', 'surum'];
  gizli jsonb;
begin
  if jsonb_typeof(h) <> 'object' then return h; end if;
  if public.mg_cari_satir_gorur(coalesce(h ->> 'fisId', h ->> 'fis_id'), c, a, s) then return h; end if;
  select coalesce(jsonb_agg(to_jsonb(e.key) order by e.key) filter (where not (e.key = any (guvenli))), '[]'::jsonb) into gizli from jsonb_each(h) e;
  return (select coalesce(jsonb_object_agg(e.key, e.value), '{}'::jsonb) from jsonb_each(h) e where e.key = any (guvenli))
         || jsonb_build_object('gizliAlanlar', gizli);
end $$;
revoke all on function public.mg_cari_kopya_hareket_maskele(jsonb, boolean, boolean, boolean) from public, anon, authenticated;

-- Cari kopyası (uygulama biçimi; çöp veri): hareketler maskelenir. Cari kartının kendi alanları tutar taşımaz (ad, iletişim).
create or replace function public.mg_cari_kopya_maskele(cv jsonb, c boolean, a boolean, s boolean)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if jsonb_typeof(cv) <> 'object' or jsonb_typeof(cv -> 'hareketler') <> 'array' then return cv; end if;
  return jsonb_set(cv, '{hareketler}', (select coalesce(jsonb_agg(public.mg_cari_kopya_hareket_maskele(h, c, a, s) order by o), '[]'::jsonb)
                                          from jsonb_array_elements(cv -> 'hareketler') with ordinality x(h, o)));
end $$;
revoke all on function public.mg_cari_kopya_maskele(jsonb, boolean, boolean, boolean) from public, anon, authenticated;

-- Çöp kaydı (cop.veri; gerçek istemci biçimi 077 copaAt: {id, tur, baslik, ozet, veri: <TAM kopya>, ustKayit, …}; eski / kök biçim de
-- tanınır). tur 'cari' → kopyadaki hareketler; tur 'cariHareketi' → tek hareket + `ozet` (100-app: "<yön> <tutar> <PB> — <açıklama>") .
create or replace function public.mg_cop_cari_maskele(p_tur text, cv jsonb, c boolean, a boolean, s boolean)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare ic jsonb; yeni jsonb;
begin
  if jsonb_typeof(cv) <> 'object' then return cv; end if;
  ic := case when jsonb_typeof(cv -> 'veri') = 'object' then cv -> 'veri' else cv end;
  if p_tur = 'cari' then yeni := public.mg_cari_kopya_maskele(ic, c, a, s);
  elsif p_tur = 'cariHareketi' then yeni := public.mg_cari_kopya_hareket_maskele(ic, c, a, s);
  else return cv; end if;
  if ic is distinct from cv then
    cv := jsonb_set(cv, '{veri}', yeni);
    -- Özet metni tutarı ve açıklamayı taşır: hareket gizliyse özet de gizli (kayıt değişmez; yalnız okuma).
    if p_tur = 'cariHareketi' and yeni ? 'gizliAlanlar' and cv ? 'ozet' then
      cv := jsonb_set(cv - 'ozet', '{gizliAlanlar}', '["ozet"]'::jsonb);
    end if;
    return cv;
  end if;
  return yeni;
end $$;
revoke all on function public.mg_cop_cari_maskele(text, jsonb, boolean, boolean, boolean) from public, anon, authenticated;

-- 4) HAK GEÇİŞİ ------------------------------------------------------------------------------------------------------------------
-- urunler kısmı M7-0b1 ile AYNI; ortak içerik sütunları (cop / silinen_arsiv / gunluk) iki bayraktan biri açıksa kapalı.
create or replace function public.mg__haklari_uygula(p_etkin boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_urun text;
  v_tum_urun text;
  v_ortak boolean;
begin
  -- M7b1-cari: p_etkin yalnız urunler bayrağı içindir; ortak sütunlar mg__ortak_haklari_uygula'da.
  select string_agg(quote_ident(column_name), ', ' order by ordinal_position) into v_tum_urun
    from information_schema.columns where table_schema = 'public' and table_name = 'urunler';
  select string_agg(quote_ident(column_name), ', ' order by ordinal_position) into v_urun
    from information_schema.columns where table_schema = 'public' and table_name = 'urunler'
     and column_name not in ('alis_fiyati', 'satis_fiyati', 'fiyat_kurallari', 'ek');
  if p_etkin then
    revoke select on public.urunler from authenticated, anon;
    execute format('grant select (%s) on public.urunler to authenticated', v_urun);
    revoke update on public.urunler from authenticated, anon;
    execute format('grant update (%s) on public.urunler to authenticated', v_urun);
  else
    execute format('revoke select (%s) on public.urunler from authenticated', v_tum_urun);
    grant select on public.urunler to authenticated;
    execute format('revoke update (%s) on public.urunler from authenticated', v_tum_urun);
    grant update on public.urunler to authenticated;
  end if;
  perform public.mg__ortak_haklari_uygula();
end $$;
revoke all on function public.mg__haklari_uygula(boolean) from public, anon, authenticated;

create or replace function public.mg__ortak_haklari_uygula()
returns void language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.mali_gizlilik where etkin) then
    revoke select on public.cop from authenticated, anon;
    grant select (id, tur, baslik, silen, surum, olusturma) on public.cop to authenticated;
    revoke select on public.silinen_arsiv from authenticated, anon;
    grant select (id, tablo, islem, satir_id, zaman) on public.silinen_arsiv to authenticated;
    revoke select on public.gunluk from authenticated, anon;
    grant select (id, zaman, kullanici_id, kullanici_ad, kapsam) on public.gunluk to authenticated;
  else
    revoke select (id, tur, baslik, veri, silen, surum, olusturma) on public.cop from authenticated;
    grant select on public.cop to authenticated;
    revoke select (id, tablo, islem, satir_id, veri, silen, silen_eposta, zaman) on public.silinen_arsiv from authenticated;
    grant select on public.silinen_arsiv to authenticated;
    revoke select (id, zaman, kullanici_id, kullanici_ad, eylem, kapsam, ayrinti) on public.gunluk from authenticated;
    grant select on public.gunluk to authenticated;
  end if;
end $$;
revoke all on function public.mg__ortak_haklari_uygula() from public, anon, authenticated;

-- Cari taban hakları. Açıkken car_hareket / eski_cari_hareketleri'nde tutar, aciklama, ek sütunlarının SELECT hakkı kalkar (görünümler
-- security_invoker → `select=*` 42501); okuma cari_hareketleri_oku ile. Yazma hakları DEĞİŞMEZ (car_hareket'e doğrudan yazma zaten
-- yok — 42501; eski_cari_hareketleri bugünkü gibi).
create or replace function public.mg__cari_haklari_uygula(p_etkin boolean)
returns void language plpgsql security definer set search_path = public as $$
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
end $$;
revoke all on function public.mg__cari_haklari_uygula(boolean) from public, anon, authenticated;

create or replace function public.mali_gizlilik_ayarla(p_tablo text, p_etkin boolean)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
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
end $$;
revoke all on function public.mali_gizlilik_ayarla(text, boolean) from public, anon;
grant execute on function public.mali_gizlilik_ayarla(text, boolean) to authenticated;

-- 5) OKUMA İŞLEVLERİ ------------------------------------------------------------------------------------------------------------
-- cari_hareketleri_oku: REST `cari_hareketleri?select=…` yerine (aynı satırlar: iptal olmayan car_hareket). Dönüş jsonb dizi
-- (cari_id, id sırası). Maske yalnız gorebilir'den; bayrak kapalıyken de maskeler (taban zaten açık; tutarlılık — urunler_oku gibi).
create or replace function public.cari_hareketleri_oku(p_cari_idler text[] default null, p_sinir int default null, p_atla int default 0)
returns jsonb
language plpgsql stable security definer set search_path = public as $$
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
end $$;
revoke all on function public.cari_hareketleri_oku(text[], int, int) from public, anon;
grant execute on function public.cari_hareketleri_oku(text[], int, int) to authenticated;

-- cari_bakiye_oku (S-2): cari başına para birimi bakiyesi (Borç +, Alacak −; iptal hariç). Yalnız o carinin BÜTÜN satırlarını gören
-- oturuma döner; tek bir satır bile gizliyse bakiye gizlidir (kısmi toplam gizli tutarı ele verirdi). Yön dışındaki türler toplanmaz.
create or replace function public.cari_bakiye_oku(p_cari_idler text[] default null)
returns jsonb
language plpgsql stable security definer set search_path = public as $$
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
end $$;
revoke all on function public.cari_bakiye_oku(text[]) from public, anon;
grant execute on function public.cari_bakiye_oku(text[]) to authenticated;

-- cop_oku: ürün kopyası M7-0b1 ile aynı; cari kopyası (tur 'cari' / 'cariHareketi') mg_cop_cari_maskele ile.
create or replace function public.cop_oku()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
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
  return coalesce((select jsonb_agg(case when c2.tur = 'urun'
                                         then jsonb_set(to_jsonb(c2), '{veri}', public.mg_cop_veri_maskele(c2.veri, a, s))
                                         when c2.tur in ('cari', 'cariHareketi')
                                         then jsonb_set(to_jsonb(c2), '{veri}', public.mg_cop_cari_maskele(c2.tur, c2.veri, c, a, s))
                                         else to_jsonb(c2) end order by c2.id)
                     from public.cop c2), '[]'::jsonb);
end $$;
revoke all on function public.cop_oku() from public, anon;
grant execute on function public.cop_oku() to authenticated;

-- arsiv_oku: M7-0b1 + car_hareket satırı (DB biçimi), eski_cari_hareketleri, cop'un cari kopyası, cariler kopyası (hareketler varsa).
create or replace function public.arsiv_oku(p_tablo text default null, p_sinir int default 500)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  a boolean;
  s boolean;
  c boolean;
  yon boolean;
begin
  -- M7b1-cari
  perform public.mg__oturum_denetle();
  yon := auth.jwt() is null or public.yonetici_mi();
  a := public.gorebilir('alis');
  s := public.gorebilir('satis');
  c := public.gorebilir('cari');
  return coalesce((select jsonb_agg(x order by (x ->> 'id')::bigint desc) from (
    select case
             when yon then to_jsonb(r)
             when r.tablo = 'urunler' then jsonb_set(to_jsonb(r) - 'silen_eposta', '{veri}', public.mg_urun_maskele(r.veri, a, s, 'satir'))
             when r.tablo = 'cop' and r.veri ->> 'tur' = 'urun'
               then jsonb_set(to_jsonb(r) - 'silen_eposta', '{veri,veri}', public.mg_cop_veri_maskele(r.veri -> 'veri', a, s))
             when r.tablo in ('car_hareket', 'eski_cari_hareketleri')
               then jsonb_set(to_jsonb(r) - 'silen_eposta', '{veri}', public.mg_cari_hareket_maskele(r.veri, public.mg_cari_satir_gorur(r.veri ->> 'fis_id', c, a, s)))
             when r.tablo = 'cop' and r.veri ->> 'tur' in ('cari', 'cariHareketi')
               then jsonb_set(to_jsonb(r) - 'silen_eposta', '{veri,veri}', public.mg_cop_cari_maskele(r.veri ->> 'tur', r.veri -> 'veri', c, a, s))
             when r.tablo = 'cariler' then jsonb_set(to_jsonb(r) - 'silen_eposta', '{veri}', public.mg_cari_kopya_maskele(r.veri, c, a, s))
             else to_jsonb(r) - 'silen_eposta' end as x
      from public.silinen_arsiv r
     where p_tablo is null or r.tablo = p_tablo
     order by r.id desc
     limit greatest(least(coalesce(p_sinir, 500), 5000), 1)) q), '[]'::jsonb);
end $$;
revoke all on function public.arsiv_oku(text, int) from public, anon;
grant execute on function public.arsiv_oku(text, int) to authenticated;

-- gunluk_oku: M7-0b1 fiyat süzgeci + cari (gor.cari yoksa): ayrıntıdaki mali anahtarlar (tutar / bakiye / toplam / fiyat / kdv / matrah
-- / kur adı geçen her anahtar, iç içe) kaldırılır; kapsam 'cari' / 'muhasebe' kaydının eylem metni ilk ':' sonrasında kesilir (seçim:
-- metin biçimleri çok — "Fiş iptal — cari satırı: <ünvan> Borç 100" gibi; kalıp araması yerine kesme). Kayıt DEĞİŞTİRİLMEZ.
create or replace function public.mg__cari_ayrinti_suz(j jsonb)
returns jsonb language plpgsql immutable as $$
begin
  if jsonb_typeof(j) = 'object' then
    return (select coalesce(jsonb_object_agg(e.key, public.mg__cari_ayrinti_suz(e.value)), '{}'::jsonb) from jsonb_each(j) e
             where e.key !~* '(tutar|bakiye|toplam|fiyat|kdv|matrah|kur|ucret|tahsil|odeme|borc|alacak)');
  elsif jsonb_typeof(j) = 'array' then
    return (select coalesce(jsonb_agg(public.mg__cari_ayrinti_suz(v) order by o), '[]'::jsonb) from jsonb_array_elements(j) with ordinality x(v, o));
  end if;
  return j;
end $$;
create or replace function public.gunluk_oku(p_sinir int default 300)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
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
end $$;
revoke all on function public.gunluk_oku(int) from public, anon;
grant execute on function public.gunluk_oku(int) to authenticated;

-- 6) YAN KANAL — fis_gece_denetimi yanıtındaki cari tutarı: üç izin (cari ∧ alış ∧ satış) yoksa mali anahtarlar kaldırılır (sarmalayıcı;
-- gövde değişmez). Seçim: rapor fişsiz satır örneği ile fiş başlık / satır farkını (tutarFarki) karıştırır; satır satır S-3 ayrımı
-- yerine en sıkı koşul (yalnız gor.cari olan rol fişsiz satırlarının tutarını da bu raporda görmez — fazla gizleme, sızıntı değil).
-- Seçim: işlevin adını korumak için özgün gövde fis_gece_denetimi__m7b1c'ye taşınır, yeni fis_gece_denetimi onu çağırıp süzer.
do $$ begin
  if to_regprocedure('public.fis_gece_denetimi__m7b1c(text)') is null and to_regprocedure('public.fis_gece_denetimi(text)') is not null then
    alter function public.fis_gece_denetimi(text) rename to fis_gece_denetimi__m7b1c;
    revoke all on function public.fis_gece_denetimi__m7b1c(text) from public, anon, authenticated;
  end if;
end $$;
create or replace function public.fis_gece_denetimi(p_gun text default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r jsonb;
begin
  -- M7b1-cari sarmalayıcısı
  r := public.fis_gece_denetimi__m7b1c(p_gun);
  if public.gorebilir('cari') and public.gorebilir('alis') and public.gorebilir('satis') then return r; end if;
  return public.mg__cari_ayrinti_suz(r);
end $$;
revoke all on function public.fis_gece_denetimi(text) from public, anon;
grant execute on function public.fis_gece_denetimi(text) to authenticated, service_role;

-- 7) YAZMA KAPISI — görünmeyen mevcut satıra yazma (KR168). car_yaz upsert'ü satır aynıysa güncellemez ve {satir:0} döner; farklıysa
-- fis_satir_koru / KR010 reddeder ya da yazar → tahmini tutarla gönderilen satır "doğru tahmin sessiz geçer" kâhinine dönerdi. Bayrak
-- açıkken, oturumun GÖREMEDİĞİ (mg_cari_satir_gorur yanlış) MEVCUT bir hareket kimliği car_yaz'a gelirse değerden BAĞIMSIZ reddedilir
-- (tahmin doğru da olsa yanlış da olsa aynı yanıt). Yeni kimlik (ekleme) ve iptal listesi dokunulmaz: yeni kaydı giren tutarı zaten
-- bilir; iptal tutar açmaz. Bu, var olan yollara EK bir ret; hiçbir yeni düzenleme yolu açmaz. Seçim: sarmalayıcı (özgün gövde
-- car_yaz__m7b1c, değişmez). Arşivden geri yükleme (078-bulut-sayim → car_yaz) görünmeyen satır için de reddedilir (beklenen).
do $$ begin
  if to_regprocedure('public.car_yaz__m7b1c(jsonb)') is null and to_regprocedure('public.car_yaz(jsonb)') is not null then
    alter function public.car_yaz(jsonb) rename to car_yaz__m7b1c;
    revoke all on function public.car_yaz__m7b1c(jsonb) from public, anon, authenticated;
  end if;
end $$;
create or replace function public.car_yaz(p jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare c boolean; a boolean; s boolean; v_id text;
begin
  -- M7b1-cari sarmalayıcısı
  if exists (select 1 from public.mali_gizlilik where tablo = 'cari' and etkin) and auth.jwt() is not null
     and coalesce(auth.jwt() ->> 'role', '') <> 'service_role' then
    c := public.gorebilir('cari'); a := public.gorebilir('alis'); s := public.gorebilir('satis');
    if not (c and a and s) then
      select h.id into v_id
        from jsonb_array_elements(public.stk_dizi(p -> 'satirlar')) x
        join public.car_hareket h on h.id = x ->> 'id'
       where not public.mg_cari_satir_gorur(h.fis_id, c, a, s)
       limit 1;
      if v_id is not null then
        raise exception 'Bu cari hareketinin tutarını görme yetkiniz yok; hareket bu yoldan değiştirilemez (%). Hiçbir şey değişmedi.', v_id
          using errcode = 'KR168';
      end if;
    end if;
  end if;
  return public.car_yaz__m7b1c(p);
end $$;
revoke all on function public.car_yaz(jsonb) from public, anon;
grant execute on function public.car_yaz(jsonb) to authenticated;
