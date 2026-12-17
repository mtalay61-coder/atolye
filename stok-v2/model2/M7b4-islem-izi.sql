-- M7b4 — İŞLEM İZİ (mali gizlilik dilim 6; YALNIZ YEREL). Canlıya / deneme projesine kurulmaz.
-- Plan: wplan stok-v2/tasarim/238 §3.4, 229 K-A4-5 / K-6/7-1 / K-6/7-6, 241 B-6 / E-9; ölçüm ölçütü A4-O4. Ölçüm: test/inceleme/k21-iz-sunucu.js.
-- Önkoşul: M7b3 kurulu (lst_yaz__m7b3 var). Geri alma: M7b4-islem-izi-geri-al.sql. İdempotent.
--
-- YENİ İZİN AİLESİ / MİMARİ YOK: `gecmis.gor` mevcut kararlarda planlıydı (238 §3.4: yetkiler.fiyat.gecmisGor, ayrı aile değil, varsayılan
-- KAPALI, Yönetici atar). Burada yalnız gorebilir()e dördüncü alan olarak eklenir. Eski ad damgalarına dokunulmaz (K-6/7-6).
--
-- NE DEĞİŞİR
--   1) İşlemi yapan = sunucunun doğruladığı kullanıcı. `iz_kisi()` (iç; istemciye açık değil): JWT e-postasını tanimlar.kullanicilar ile eşler
--      (gorebilir ile AYNI eşleme), {id, ad} döner; e-posta DÖNMEZ. `gunluk` BEFORE INSERT/UPDATE tetikleyicisi, oturumlu (authenticated)
--      çağıranın gönderdiği kullanici_id / kullanici_ad değerlerini YOK SAYAR ve sunucu kimliğini yazar (eşleşme yoksa NULL — uydurma ad
--      yazılmaz). service_role / JWT'siz yol değişmez. UPDATE kimlik sütunlarını eski değerinde tutar.
--   2) Geçmiş görme: gunluk_oku — kişi (kullanici_ad / kullanici_id) yalnız `gecmis` ∧ satır maskeli DEĞİLSE döner; aksi hâlde NULL ve `ben`
--      (çağıranın kendi kaydı) bayrağı. Eylem / ayrıntı maskesi `gecmis`ten ETKİLENMEZ (gecmis tutar / açıklama açmaz). Doğrudan REST ile
--      kullanici_ad / kullanici_id sütunlarının SELECT hakkı kaldırılır (yoksa gunluk_oku atlanırdı); bu YALNIZ bir mali gizlilik bayrağı AÇIKKEN
--      geçerlidir (M7-0b1 bayrakların hepsi kapalıyken tablo düzeyi hakkı geri verir): `mali_gizlilik_ayarla` sarmalayıcısı her açma / kapamadan sonra
--      hakkı yeniden kaldırır. SINIR: bayrakların HEPSİ kapalıyken günlük eskisi gibi okunur, geçmiş görme izni orada uygulanmaz.
--   3) Teklif → sipariş dönüşümü: `olusturan` istemciden alınmaz (siparişin ek'inden de çıkar); iz satırı (gunluk) dönüşümle AYNI işlemde
--      sunucu kimliğiyle yazılır; tutar / not içermez; yinelenen (tekrar) gönderimde ikinci iz yazılmaz.
--   4) lst_yaz (teklifler.olusturan / faturalar.kullanici): istemci değeri GÜVENİLMEZ — var olan kayıtta saklı değer korunur (yoksa alan düşer),
--      yeni kayıtta sunucu adı yazılır. teklif_oku / arşiv / çöp: bu damga yalnız `gecmis` ∧ belgeyi gören çağırana döner (teklif bayrağı AÇIKKEN;
--      bayrak kapalıyken okuma yolu değişmez — SINIR, bkz. DEVAM-NOTU).
-- SEÇİM (Claude): gunluk satırı için "belgeyi görmek" = satırın eylem metni maskeli olmaması (cari izni ∨ açık kapsam).
do $$
begin
  if to_regprocedure('public.lst_yaz__m7b3(jsonb)') is null then
    raise exception 'M7b4 önkoşulu eksik: M7b3 kurulu olmalı. Hiçbir şey değişmedi.' using errcode = '55000';
  end if;
end $$;

-- 1) gorebilir: 'gecmis'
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
  -- M7b1-cari: 'cari' → yetkiler.fiyat.cariGor (seçim). Varsayılan ret; Yönetici her zaman görür.
  -- M7b4: 'gecmis' → yetkiler.fiyat.gecmisGor ("işlemi kimin yaptığını görme"; wplan 238 §3.4 / 229 K-A4-5; yeni aile DEĞİL, aynı yetki kutusu).
  if p_alan not in ('alis', 'satis', 'cari', 'gecmis') then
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

-- 2) İşlemi yapan kişi (iç).
create or replace function public.iz_kisi()
returns jsonb language plpgsql stable security definer set search_path = public as $f$
declare
  t jsonb; eposta text; k jsonb; aday text;
begin
  if auth.jwt() is null or coalesce(auth.jwt() ->> 'role', '') <> 'authenticated' then return null; end if;
  select veri into t from public.tanimlar where id = 'tekil';
  if t is null or jsonb_typeof(t) <> 'object' or jsonb_typeof(t -> 'kullanicilar') is distinct from 'array' then return null; end if;
  eposta := lower(coalesce(auth.jwt() ->> 'email', ''));
  if eposta = '' then return null; end if;
  for k in select jsonb_array_elements(t -> 'kullanicilar') loop
    aday := lower(coalesce(k ->> 'eposta', ''));
    if aday = '' then
      aday := regexp_replace(lower(translate(coalesce(k ->> 'kullaniciAdi', ''), 'ÇĞIİÖŞÜçğıöşü', 'CGIIOSUcgiosu')), '[^a-z0-9._-]', '', 'g') || '@atolye.local';
    end if;
    if aday <> eposta then continue; end if;
    return jsonb_build_object('id', k ->> 'id', 'ad', coalesce(nullif(k ->> 'kullaniciAdi', ''), nullif(k ->> 'ad', '')));
  end loop;
  return null;
end $f$;
revoke all on function public.iz_kisi() from public, anon, authenticated;

-- 3) gunluk kimliği sunucudan.
create or replace function public.gunluk_kimlik_zorla()
returns trigger language plpgsql security definer set search_path = public as $f$
declare z jsonb;
begin
  if auth.jwt() is null or coalesce(auth.jwt() ->> 'role', '') <> 'authenticated' then return new; end if;
  if tg_op = 'UPDATE' then
    new.kullanici_id := old.kullanici_id; new.kullanici_ad := old.kullanici_ad;
    return new;
  end if;
  z := public.iz_kisi();
  new.kullanici_id := z ->> 'id';
  new.kullanici_ad := z ->> 'ad';
  return new;
end $f$;
revoke all on function public.gunluk_kimlik_zorla() from public, anon, authenticated;
drop trigger if exists gunluk_kimlik_zorla on public.gunluk;
create trigger gunluk_kimlik_zorla before insert or update on public.gunluk for each row execute function public.gunluk_kimlik_zorla();
revoke select (kullanici_id, kullanici_ad) on public.gunluk from authenticated;

-- 3b) Bayrak açılıp kapanırken M7-0b1 gunluk sütun haklarını yeniden kurar (açıkken id/zaman/kullanici_*/kapsam geri verilir). Kişi sütunlarının
--     doğrudan okunamaması BAYRAK AÇIKKEN kalıcı olsun diye açma / kapama sonrası aynı hak yeniden kaldırılır. Bayrakların HEPSİ kapalıyken
--     gunluk tablo düzeyinde okunur (eski davranış değişmez; SINIR: bu durumda geçmiş görme izni günlükte uygulanmaz).
do $$ begin
  if to_regprocedure('public.mali_gizlilik_ayarla__m7b4(text, boolean)') is null then alter function public.mali_gizlilik_ayarla(text, boolean) rename to mali_gizlilik_ayarla__m7b4; end if;
  revoke all on function public.mali_gizlilik_ayarla__m7b4(text, boolean) from public, anon, authenticated;
end $$;
create or replace function public.mali_gizlilik_ayarla(p_tablo text, p_etkin boolean)
returns jsonb language plpgsql security definer set search_path = public as $f$
declare r jsonb;
begin
  r := public.mali_gizlilik_ayarla__m7b4(p_tablo, p_etkin);
  if exists (select 1 from public.mali_gizlilik where etkin) then
    revoke select (kullanici_id, kullanici_ad) on public.gunluk from authenticated;
  end if;
  return r;
end $f$;
revoke all on function public.mali_gizlilik_ayarla(text, boolean) from public, anon;
grant execute on function public.mali_gizlilik_ayarla(text, boolean) to authenticated;
do $$ begin
  if exists (select 1 from public.mali_gizlilik where etkin) then revoke select (kullanici_id, kullanici_ad) on public.gunluk from authenticated; end if;
end $$;

-- 4) gunluk_oku sarmalayıcısı.
do $$ begin
  if to_regprocedure('public.gunluk_oku__m7b4(integer)') is null then alter function public.gunluk_oku(integer) rename to gunluk_oku__m7b4; end if;
  revoke all on function public.gunluk_oku__m7b4(integer) from public, anon, authenticated;
end $$;
create or replace function public.gunluk_oku(p_sinir integer default 300)
returns jsonb language plpgsql stable security definer set search_path = public as $f$
declare
  v jsonb; gec boolean; c boolean; benim text;
  acik_kapsam text[] := array['oturum', 'tanimlar', 'modelhane', 'koli'];
begin
  -- M7b3 hâli (eylem / ayrıntı maskeleri) aynen; üstüne kişi alanı. `gecmis` eylem / ayrıntıyı AÇMAZ.
  v := public.gunluk_oku__m7b4(p_sinir);
  gec := public.gorebilir('gecmis');
  c := public.gorebilir('cari');
  benim := public.iz_kisi() ->> 'id';
  return coalesce((select jsonb_agg(
      case when gec and (c or x ->> 'kapsam' = any (acik_kapsam)) then x || jsonb_build_object('ben', benim is not null and x ->> 'kullanici_id' = benim)
           else (x - 'kullanici_ad' - 'kullanici_id') || jsonb_build_object('kullanici_ad', null, 'kullanici_id', null,
                   'ben', benim is not null and x ->> 'kullanici_id' = benim) end order by n)
    from jsonb_array_elements(v) with ordinality e(x, n)), '[]'::jsonb);
end $f$;
revoke all on function public.gunluk_oku(integer) from public, anon;
grant execute on function public.gunluk_oku(integer) to authenticated;

-- 5) Damga alanları: teklif.olusturan / fatura.kullanici — yazmada sunucu, okumada gecmis.
create or replace function public.mg__damga_anahtar(p_tablo text) returns text language sql immutable set search_path = public as
$f$ select case p_tablo when 'teklifler' then 'olusturan' when 'faturalar' then 'kullanici' end $f$;
revoke all on function public.mg__damga_anahtar(text) from public, anon, authenticated;

do $$ begin
  if to_regprocedure('public.lst_yaz__m7b4(jsonb)') is null then alter function public.lst_yaz(jsonb) rename to lst_yaz__m7b4; end if;
  revoke all on function public.lst_yaz__m7b4(jsonb) from public, anon, authenticated;
end $$;
create or replace function public.lst_yaz(p jsonb)
returns jsonb language plpgsql security definer set search_path = public as $f$
declare
  t text := p ->> 'tablo';
  an text := public.mg__damga_anahtar(p ->> 'tablo');
  ad text;
  yeni jsonb;
begin
  if an is not null and auth.jwt() is not null and coalesce(auth.jwt() ->> 'role', '') = 'authenticated'
     and jsonb_typeof(p -> 'kayitlar') = 'array' then
    ad := public.iz_kisi() ->> 'ad';
    select jsonb_agg(
             case when jsonb_typeof(e.x -> 'veri') = 'object' then
               jsonb_set(e.x, '{veri}',
                 case when ek.id is not null
                        then case when ek.veri ? an then (e.x -> 'veri') || jsonb_build_object(an, ek.veri -> an) else (e.x -> 'veri') - an end
                      when ad is not null then (e.x -> 'veri') || jsonb_build_object(an, ad)
                      else (e.x -> 'veri') - an end)
             else e.x end order by e.n)
      into yeni
      from jsonb_array_elements(p -> 'kayitlar') with ordinality e(x, n)
      left join public.lst_kayit ek on ek.tablo = t and ek.id = e.x ->> 'id';
    p := jsonb_set(p, '{kayitlar}', coalesce(yeni, '[]'::jsonb));
  end if;
  return public.lst_yaz__m7b4(p);
end $f$;
revoke all on function public.lst_yaz(jsonb) from public, anon;
grant execute on function public.lst_yaz(jsonb) to authenticated;

-- 6) Okuma: damga yalnız gecmis ∧ belgeyi gören çağırana. teklif bayrağı kapalıyken değişmez.
create or replace function public.mg__damga_sil(p_veri jsonb, p_tablo text, p_tut boolean) returns jsonb
language sql stable set search_path = public as
$f$ select case when p_tut or jsonb_typeof(p_veri) <> 'object' or public.mg__damga_anahtar(p_tablo) is null then p_veri
               else p_veri - public.mg__damga_anahtar(p_tablo) end $f$;
revoke all on function public.mg__damga_sil(jsonb, text, boolean) from public, anon, authenticated;

do $$ begin
  if to_regprocedure('public.teklif_oku__m7b4(text)') is null then alter function public.teklif_oku(text) rename to teklif_oku__m7b4; end if;
  if to_regprocedure('public.arsiv_oku__m7b4(text, integer)') is null then alter function public.arsiv_oku(text, integer) rename to arsiv_oku__m7b4; end if;
  if to_regprocedure('public.cop_oku__m7b4()') is null then alter function public.cop_oku() rename to cop_oku__m7b4; end if;
  revoke all on function public.teklif_oku__m7b4(text) from public, anon, authenticated;
  revoke all on function public.arsiv_oku__m7b4(text, integer) from public, anon, authenticated;
  revoke all on function public.cop_oku__m7b4() from public, anon, authenticated;
end $$;

create or replace function public.teklif_oku(p_tablo text default 'teklifler')
returns jsonb language plpgsql stable security definer set search_path = public as $f$
declare v jsonb; tut boolean;
begin
  v := public.teklif_oku__m7b4(p_tablo);
  tut := public.gorebilir('gecmis') and case p_tablo when 'teklifler' then public.mg_teklif_gorur() else public.mg_fatura_gorur() end;
  if tut then return v; end if;
  return (select jsonb_agg(jsonb_set(x, '{veri}', coalesce((select jsonb_agg(public.mg__damga_sil(y, p_tablo, false) order by m)
                                                           from jsonb_array_elements(x -> 'veri') with ordinality f(y, m)), '[]'::jsonb)) order by n)
            from jsonb_array_elements(v) with ordinality e(x, n));
end $f$;
revoke all on function public.teklif_oku(text) from public, anon;
grant execute on function public.teklif_oku(text) to authenticated;

create or replace function public.arsiv_oku(p_tablo text default null, p_sinir integer default 500)
returns jsonb language plpgsql stable security definer set search_path = public as $f$
declare v jsonb; gec boolean; t boolean; f boolean;
begin
  v := public.arsiv_oku__m7b4(p_tablo, p_sinir);
  gec := public.gorebilir('gecmis'); t := public.mg_teklif_gorur(); f := public.mg_fatura_gorur();
  return coalesce((select jsonb_agg(case
           when x ->> 'tablo' = 'lst_kayit' and x -> 'veri' ->> 'tablo' in ('teklifler', 'faturalar') and jsonb_typeof(x -> 'veri' -> 'veri') = 'object'
                and not (gec and case x -> 'veri' ->> 'tablo' when 'teklifler' then t else f end)
             then jsonb_set(x, '{veri,veri}', public.mg__damga_sil(x -> 'veri' -> 'veri', x -> 'veri' ->> 'tablo', false))
           else x end order by n) from jsonb_array_elements(v) with ordinality e(x, n)), '[]'::jsonb);
end $f$;
revoke all on function public.arsiv_oku(text, integer) from public, anon;
grant execute on function public.arsiv_oku(text, integer) to authenticated;

create or replace function public.cop_oku()
returns jsonb language plpgsql stable security definer set search_path = public as $f$
declare v jsonb; gec boolean; t boolean; f boolean;
begin
  v := public.cop_oku__m7b4();
  gec := public.gorebilir('gecmis'); t := public.mg_teklif_gorur(); f := public.mg_fatura_gorur();
  return coalesce((select jsonb_agg(case
           when x ->> 'tur' in ('teklif', 'fatura') and jsonb_typeof(x -> 'veri') = 'object'
                and not (gec and case x ->> 'tur' when 'teklif' then t else f end)
             then jsonb_set(x, '{veri}', case when jsonb_typeof(x -> 'veri' -> 'veri') = 'object'
                                              then jsonb_set(x -> 'veri', '{veri}', public.mg__damga_sil(x -> 'veri' -> 'veri', case x ->> 'tur' when 'teklif' then 'teklifler' else 'faturalar' end, false))
                                              else public.mg__damga_sil(x -> 'veri', case x ->> 'tur' when 'teklif' then 'teklifler' else 'faturalar' end, false) end)
           else x end order by n) from jsonb_array_elements(v) with ordinality e(x, n)), '[]'::jsonb);
end $f$;
revoke all on function public.cop_oku() from public, anon;
grant execute on function public.cop_oku() to authenticated;

-- 7) Teklif → sipariş dönüşümü: istemci adı yok, iz aynı işlemde.
CREATE OR REPLACE FUNCTION public.teklif_siparise_cevir(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_tid text := p ->> 'teklif_id';
  v_imza text := p ->> 'imza';
  v_sid text := p ->> 'siparis_id';
  v_sno text := p ->> 'siparis_no';
  v_idler jsonb := public.stk_dizi(p -> 'kalem_idler');
  r public.lst_kayit%rowtype;
  t jsonb;
  k jsonb;
  i int := 0;
  v_say int;
  v_fiyat numeric;
  v_miktar numeric;
  v_kek jsonb;
  v_hek jsonb;
  v_simdi timestamptz := now();
  v_yeni_imza text;
  v_gor boolean;
begin
  perform public.mg__oturum_denetle();
  perform public.v2_yazma_acik('liste');
  perform public.stk_yetki(array['siparis'], 'kaydetme');
  if coalesce(v_tid, '') = '' or coalesce(v_imza, '') = '' or coalesce(v_sid, '') = '' or coalesce(v_sno, '') = '' then
    raise exception 'Dönüşüm isteğinde teklif, imza, sipariş kimliği ya da numarası eksik. Hiçbir şey değişmedi.' using errcode = '22023';
  end if;

  select * into r from public.lst_kayit where tablo = 'teklifler' and id = v_tid for update;
  if not found or r.iptal then
    raise exception 'Teklif bulunamadı (silinmiş olabilir). Hiçbir şey değişmedi.' using errcode = 'KR171';
  end if;
  -- Yanıtı kaybolan çağrının AYNI kimliklerle yeniden gönderimi: teklif zaten bu siparişe dönüşmüşse ikinci sipariş kurulmaz, var olan sonuç
  -- döner (tekrar = true). Başka bir sipariş kimliğiyle gelen ikinci dönüşüm aşağıda reddedilir.
  if r.veri ->> 'durum' = 'Siparişe dönüştü' and r.veri ->> 'siparisId' = v_sid and r.veri ->> 'siparisNo' = v_sno then
    return jsonb_build_object('teklif_id', v_tid, 'siparis_id', v_sid, 'siparis_no', v_sno,
      'kalem', (select count(*) from public.siparis_kalemleri where siparis_id = v_sid), 'tekrar', true,
      'imza', (extract(epoch from r.guncelleme) * 1000000)::bigint::text);
  end if;
  if (extract(epoch from r.guncelleme) * 1000000)::bigint::text is distinct from v_imza then
    raise exception 'Teklif, siz okuduktan sonra değişti; ekrandaki hâl bayat. Listeyi yenileyip kontrol ettikten sonra yeniden dönüştürün. Hiçbir şey değişmedi.'
      using errcode = 'KR169';
  end if;
  t := r.veri;
  -- Teklif notu / kalem notları görmeyen çağıran için maskelidir (fiyat içerebilir); sipariş notu herkese açık olduğundan bu notlar SİPARİŞE
  -- KOPYALANMAZ (teklifte kalır, görenler orada okur; sipariş `ek.teklifId` ile bağlı). Seçim — kaynak belge değişmez, veri kaybı yok.
  v_gor := public.mg_teklif_gorur();
  if t ->> 'durum' = 'Siparişe dönüştü' then
    raise exception 'Bu teklif zaten siparişe dönüştü. Hiçbir şey değişmedi.' using errcode = 'KR171';
  end if;
  if coalesce(t ->> 'cariId', '') = '' then
    raise exception 'Teklifin carisi yok. Hiçbir şey değişmedi.' using errcode = 'KR171';
  end if;
  if exists (select 1 from public.siparisler s where s.id::text = v_sid or s.siparis_no = v_sno) then
    raise exception 'Sipariş kimliği ya da numarası zaten var (%). Hiçbir şey değişmedi.', v_sno using errcode = 'KR171';
  end if;

  select count(*) into v_say from jsonb_array_elements(case when jsonb_typeof(t -> 'kalemler') = 'array' then t -> 'kalemler' else '[]'::jsonb end) x
   where coalesce(public.stk_sayi(x ->> 'miktar'), 0) > 0;
  if v_say = 0 then
    raise exception 'Teklifte miktarlı kalem yok. Hiçbir şey değişmedi.' using errcode = 'KR171';
  end if;
  if jsonb_array_length(v_idler) <> v_say then
    raise exception 'Kalem kimlikleri eksik: % kalem için % kimlik geldi. Hiçbir şey değişmedi.', v_say, jsonb_array_length(v_idler) using errcode = '22023';
  end if;

  -- Başlık: istemcinin 035 şeması ile aynı sütunlar; şema dışı alanlar `ek`e (belgeNo, sezon, teklif bağı). M7b4: `olusturan` İSTEMCİDEN ALINMAZ
  -- (istemci adı güvenilir değil); işlemi yapan sunucunun doğruladığı kimlikle `gunluk`a, bu işlemin içinde yazılır (aşağıda).
  v_hek := jsonb_strip_nulls(jsonb_build_object('teklifId', v_tid, 'teklifNo', t -> 'teklifNo',
             'belgeNo', nullif(t ->> 'belgeNo', ''), 'sezon', nullif(t ->> 'sezon', '')));
  insert into public.siparisler (id, siparis_no, tip, cari_id, tarih, teslim_tarihi, durum, musteri_kodu, defter_tercihi,
                                 kayit_para_birimi, kayit_kurlari, not_metni, olusturuldu, ek)
  values (v_sid, v_sno, 'Satış', t ->> 'cariId', coalesce(nullif(p ->> 'tarih', ''), to_char(v_simdi, 'YYYY-MM-DD')),
          nullif(t ->> 'teslimTarihi', ''), 'Bekliyor', nullif(t ->> 'musteriKodu', ''), coalesce(nullif(t ->> 'defterTercihi', ''), 'Genel'),
          nullif(t ->> 'kayitParaBirimi', ''), case when jsonb_typeof(t -> 'kayitKurlari') = 'object' then (t -> 'kayitKurlari')::text else '{}' end,
          case when v_gor then nullif(t ->> 'not', '') else null end, coalesce(p ->> 'olusturuldu', to_char(v_simdi, 'YYYY-MM-DD"T"HH24:MI:SS"Z"')), v_hek);

  for k in select x from jsonb_array_elements(t -> 'kalemler') x where coalesce(public.stk_sayi(x ->> 'miktar'), 0) > 0 loop
    v_miktar := public.stk_sayi(k ->> 'miktar');
    v_fiyat := public.stk_sayi(k ->> 'birimFiyat');
    if jsonb_typeof(k -> 'birimFiyat') not in ('number', 'string') or v_fiyat is null or v_fiyat < 0 then
      raise exception 'Teklif kaleminin fiyatı eksik ya da geçersiz (% · % · %). Fiyatsız sipariş oluşturulmaz. Hiçbir şey değişmedi.',
        coalesce(k ->> 'urunAd', '?'), coalesce(k ->> 'renk', '-'), coalesce(k ->> 'beden', '-') using errcode = 'KR170';
    end if;
    v_kek := k - array['id', 'urunId', 'urunAd', 'renk', 'beden', 'miktar', 'karsilanan', 'birimFiyat', 'paraBirimi', 'birim', 'planlama',
                       'ambalaj', 'rezervasyonlar', 'ek', 'siparisId', 'sira', 'surum', 'gizliAlanlar', 'fiyat']
             - case when v_gor then array[]::text[] else array['not', 'notlar', 'ozelNot', 'kalemNotu'] end;
    insert into public.siparis_kalemleri (id, siparis_id, urun_id, urun_ad, renk, beden, miktar, karsilanan, fiyat, para_birimi, birim,
                                          planlama, ambalaj, rezervasyonlar, sira, ek)
    values (v_idler ->> i, v_sid, nullif(k ->> 'urunId', ''), k ->> 'urunAd', nullif(k ->> 'renk', ''), nullif(k ->> 'beden', ''), v_miktar, 0,
            v_fiyat, coalesce(nullif(k ->> 'paraBirimi', ''), 'TRY'), coalesce(nullif(k ->> 'birim', ''), 'çift'), null,
            case when jsonb_typeof(k -> 'ambalaj') = 'object' then k -> 'ambalaj' else null end, '[]'::jsonb, i,
            case when v_kek = '{}'::jsonb then null else v_kek end);
    i := i + 1;
  end loop;

  update public.lst_kayit
     set veri = veri || jsonb_build_object('durum', 'Siparişe dönüştü', 'siparisId', v_sid, 'siparisNo', v_sno,
                                           'durumZamani', to_char(v_simdi, 'YYYY-MM-DD"T"HH24:MI:SS"Z"')),
         guncelleme = v_simdi
   where tablo = 'teklifler' and id = v_tid;
  v_yeni_imza := (extract(epoch from v_simdi) * 1000000)::bigint::text;
  -- M7b4: İZ — işlemle AYNI işlemde (hata olursa sipariş de teklif durumu da geri alınır; iz tek başına kalmaz). Tutar / açıklama YOK;
  -- kimlik gunluk tetikleyicisinde sunucudan yazılır. Yinelenen (tekrar) gönderim yukarıda erken döndü: ikinci iz yazılmaz.
  insert into public.gunluk (id, zaman, eylem, kapsam, ayrinti)
  values ('log_sunucu_' || md5(random()::text || clock_timestamp()::text), to_char(v_simdi, 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
          'Teklif siparişe dönüştü: ' || coalesce(t ->> 'teklifNo', v_tid) || ' → ' || v_sno, 'siparis',
          jsonb_build_object('teklifId', v_tid, 'siparisId', v_sid, 'kalem', i, 'sunucu', true));
  return jsonb_build_object('teklif_id', v_tid, 'siparis_id', v_sid, 'siparis_no', v_sno, 'kalem', i, 'imza', v_yeni_imza);
end $function$
;

revoke all on function public.teklif_siparise_cevir(jsonb) from public, anon;
grant execute on function public.teklif_siparise_cevir(jsonb) to authenticated;
