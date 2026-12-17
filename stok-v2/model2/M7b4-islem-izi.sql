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

-- ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- 8) KİMLİK OKUMA KAPANIŞI (dilim 6 dar kapanış; 946 ara aşamasının açıkları). YALNIZ YEREL.
--    Ölçüt: hiçbir okuma yanıtında e-posta yok; UUID kimlik bilgisi olarak hiçbir role dönmez (stk2 belge kimliği `id` dışı);
--    kişi adı yalnız `gecmis` ∧ belgeyi gören çağırana. `gecmis` mali gizlilik bayrağından BAĞIMSIZ (bayraklar kapalıyken de uygulanır).
--    Ölçüm: test/inceleme/k21-iz-sunucu.js (İ grubu, k21-iz-yuzey.js tohum taraması).
-- ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════

-- 8a) Kimlik değeri → kullanıcı adı (iç). E-posta: tanımlardaki kullanıcıyla (gorebilir / iz_kisi ile AYNI eşleme); UUID: auth.users varsa
--     e-postası üzerinden (yerel taklitte auth.users yok → NULL); öteki metin zaten ad sayılır (eski istemci damgaları, K-6/7-6). E-posta /
--     UUID ASLA aynen dönmez: eşleşmezse NULL.
create or replace function public.iz__eposta_ad(p_eposta text)
returns text language plpgsql stable security definer set search_path = public as $f$
declare t jsonb; k jsonb; aday text; e text := lower(coalesce(p_eposta, ''));
begin
  if e = '' then return null; end if;
  select veri into t from public.tanimlar where id = 'tekil';
  if t is null or jsonb_typeof(t -> 'kullanicilar') is distinct from 'array' then return null; end if;
  for k in select jsonb_array_elements(t -> 'kullanicilar') loop
    aday := lower(coalesce(k ->> 'eposta', ''));
    if aday = '' then
      aday := regexp_replace(lower(translate(coalesce(k ->> 'kullaniciAdi', ''), 'ÇĞIİÖŞÜçğıöşü', 'CGIIOSUcgiosu')), '[^a-z0-9._-]', '', 'g') || '@atolye.local';
    end if;
    if aday = e then return coalesce(nullif(k ->> 'kullaniciAdi', ''), nullif(k ->> 'ad', '')); end if;
  end loop;
  return null;
end $f$;
revoke all on function public.iz__eposta_ad(text) from public, anon, authenticated;

create or replace function public.iz_ad(p text)
returns text language plpgsql stable security definer set search_path = public as $f$
declare e text;
begin
  if p is null or btrim(p) = '' then return null; end if;
  if position('@' in p) > 0 then return public.iz__eposta_ad(p); end if;
  if p ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    if to_regclass('auth.users') is null then return null; end if;
    execute 'select email::text from auth.users where id = $1::uuid' into e using p;
    return public.iz__eposta_ad(e);
  end if;
  return p;
end $f$;
revoke all on function public.iz_ad(text) from public, anon, authenticated;

-- 8b) Gösterim kuralı: ad yalnız `gecmis` ∧ belgeyi görme. authenticated çağırabilir (security_invoker görünümler kullanır): `gecmis`
--     olmayan her girdide NULL döner, e-posta / UUID hiçbir koşulda dönmez — bu yüzden eşleme "kahini" yalnız zaten ad gören role açık.
create or replace function public.iz_goster(p text, p_belge boolean default true)
returns text language sql stable security definer set search_path = public as $f$
  select case when p is null or not coalesce(p_belge, false) or not public.gorebilir('gecmis') then null else public.iz_ad(p) end
$f$;
revoke all on function public.iz_goster(text, boolean) from public, anon;
grant execute on function public.iz_goster(text, boolean) to authenticated, service_role;

-- Çağıranın kendi kaydı mı (ad açmadan «Siz» için). İç.
create or replace function public.iz_ben(p text)
returns boolean language sql stable security definer set search_path = public as $f$
  select p is not null and auth.jwt() is not null and (
           p = coalesce(auth.jwt() ->> 'sub', '-')
        or lower(p) = lower(coalesce(auth.jwt() ->> 'email', '-'))
        or (position('@' in p) = 0 and p !~* '^[0-9a-f]{8}-' and p = (public.iz_kisi() ->> 'ad')))
$f$;
revoke all on function public.iz_ben(text) from public, anon, authenticated;

-- 8c) JSON belge içindeki kimlik anahtarları (üst düzey + iç içe `veri` nesnesi, 2 kat): gösterilecekse ADA çevrilir (eşleşmezse anahtar
--     düşer), gösterilmeyecekse anahtar düşer. *eposta / *Eposta anahtarları HER ZAMAN düşer. `p_goster` çağıran tarafından true verilse bile
--     `gecmis` yoksa uygulanmaz (authenticated'a açık; kahin olmasın).
create or replace function public.iz_jsonb_maskele(p jsonb, p_goster boolean default true, p_kat integer default 2)
returns jsonb language plpgsql stable security definer set search_path = public as $f$
declare g boolean; r jsonb; k text; v jsonb; ad text;
begin
  if p is null or jsonb_typeof(p) <> 'object' then return p; end if;
  g := coalesce(p_goster, false) and public.gorebilir('gecmis');
  r := p;
  for k, v in select * from jsonb_each(p) loop
    if k ~* 'eposta$' then
      r := r - k;
    elsif k ~ '^(olusturan|kullanici|silen|iptalEden|iptal_eden|onaylayan|hazirlayan|degistiren|yapan|kaydeden|yazan)$' then
      ad := case when g and jsonb_typeof(v) = 'string' then public.iz_ad(v #>> '{}') end;
      r := case when ad is null then r - k else jsonb_set(r, array[k], to_jsonb(ad)) end;
    elsif k = 'veri' and jsonb_typeof(v) = 'object' and coalesce(p_kat, 0) > 1 then
      r := jsonb_set(r, '{veri}', public.iz_jsonb_maskele(v, p_goster, p_kat - 1));
    end if;
  end loop;
  return r;
end $f$;
revoke all on function public.iz_jsonb_maskele(jsonb, boolean, integer) from public, anon;
grant execute on function public.iz_jsonb_maskele(jsonb, boolean, integer) to authenticated, service_role;

-- 8d) Fiş kimlikleri (fis_listesi görünümü security_invoker; kimlik sütunlarının hakkı aşağıda kaldırılır, değer bu işlevle gelir).
--     stk_fis okuma kuralı herkese açık (stk_okuma: true) → "belgeyi görme" = satırın görünmesi.
create or replace function public.iz_fis(p_id text)
returns jsonb language sql stable security definer set search_path = public as $f$
  select coalesce((select jsonb_strip_nulls(jsonb_build_object('kullanici', public.iz_goster(f.kullanici), 'olusturan', public.iz_goster(f.olusturan),
                                                           'iptalEden', public.iz_goster(f.iptal_eden)))
                     from public.stk_fis f where f.id = p_id), '{}'::jsonb)
$f$;
revoke all on function public.iz_fis(text) from public, anon;
grant execute on function public.iz_fis(text) to authenticated, service_role;

-- fis_listesi (security_invoker): kişi alanları görünümden ÇIKTI, iz_fis ile (gecmis) eklenir; cari hareket kopyası açık sütun
-- listesiyle (olusturan / iptal_eden / goc yok; tüm satır okumak kimlik sütunu hakkı isterdi); kasa veri kopyası 8c ile süzülür.
create or replace view public.fis_listesi with (security_invoker=true) as
SELECT id,
    olusturma,
    iptal,
    jsonb_build_object('id', id, 'fisNo', id, 'aile', aile, 'tip', tur, 'kaynak', kaynak, 'onek', onek, 'cariId', cari_id, 'siparisId', siparis_id, 'siparisNo', siparis_no, 'uretimId', uretim_id, 'zaman', olusturma, 'tarih', tarih, 'defter', defter, 'kasaHesapId', kasa_hesap_id, 'paraBirimi', para_birimi, 'kur', kur, 'tutar', tutar, 'kdv', kdv, 'aciklama', aciklama, 'ek', ek, 'kalemler', kalemler, 'bagliFis', bagli_fis, 'iptal', iptal, 'iptalZamani', iptal_zamani, 'iptalSebebi', iptal_sebebi, 'stokHareketleri', COALESCE(( SELECT jsonb_agg(jsonb_build_object('id', h.id, 'urunId', h.urun_id, 'varyantId', h.varyant_id, 'renk', COALESCE(r.ad, 'Standart'::text), 'beden', COALESCE(o.ad, 'Standart'::text), 'miktar', h.miktar, 'kaynak', h.kaynak, 'tarih', h.tarih, 'siparisId', h.siparis_id, 'kalemId', h.kalem_id, 'cariId', h.cari_id, 'uretimId', h.uretim_id, 'iptal', h.iptal, 'ek', h.ek) ORDER BY h.id) AS jsonb_agg
           FROM (((stk_hareket h
             JOIN stk_varyant v ON ((v.id = h.varyant_id)))
             LEFT JOIN stk_renk r ON ((r.id = v.renk_id)))
             LEFT JOIN stk_olcu o ON ((o.id = v.olcu_id)))
          WHERE (h.fis_id = f.id)), '[]'::jsonb), 'cariHareketleri', COALESCE(( SELECT jsonb_agg((jsonb_build_object('id', c.id, 'cari_id', c.cari_id, 'tarih', c.tarih, 'zaman', c.zaman, 'yon', c.yon, 'tutar', c.tutar, 'para_birimi', c.para_birimi, 'odeme_sekli', c.odeme_sekli, 'vade', c.vade, 'defter', c.defter, 'fis_no', c.fis_no, 'siparis_no', c.siparis_no, 'uretim_id', c.uretim_id, 'urun_ad', c.urun_ad, 'renk', c.renk, 'aciklama', c.aciklama, 'ek', c.ek, 'olusturma', c.olusturma, 'guncelleme', c.guncelleme, 'iptal', c.iptal, 'iptal_zamani', c.iptal_zamani, 'fis_id', c.fis_id)) ORDER BY c.id) AS jsonb_agg
           FROM car_hareket c
          WHERE (c.fis_id = f.id)), '[]'::jsonb), 'kasaHareketleri', COALESCE(( SELECT jsonb_agg((jsonb_build_object('id', k.id, 'hesapId', k.hesap_id, 'iptal', k.iptal) || public.iz_jsonb_maskele(k.veri, true)) ORDER BY k.id) AS jsonb_agg
           FROM kas_hareket k
          WHERE (k.fis_id = f.id)), '[]'::jsonb)) || public.iz_fis(f.id) AS veri
   FROM stk_fis f;


-- 8e) stk2 fatura görünümleri: sütun adları / türleri AYNI (istemci ve geri alma bozulmasın; seçim): e-posta sütunu artık yalnız ADI taşır
--     (`gecmis` yoksa NULL). Görünüm süzgeci (stk2_m8_okur) belgeyi görmeyi zaten sağlar.
create or replace view public.stk2_fatura_v with (security_barrier=true) as
SELECT f.id,
    f.no,
    f.tur,
    f.durum,
    f.cari_id,
    c.unvan AS cari_ad,
    f.fatura_tarihi,
    f.para_birimi,
    f.kur,
    f.kur_tarihi,
    f.defter,
    f.tedarikci_belge_no,
    f.aciklama,
    f.stk_fis_id,
    (f.car_hareket_id IS NOT NULL) AS cari_hareketi,
    f.islem_grubu,
    f.sevk_fis_id,
    sf.no AS sevk_fis_no,
    public.iz_goster(f.olusturan_eposta) AS olusturan_eposta,
    f.olusturma,
    public.iz_goster(f.onaylayan_eposta) AS onaylayan_eposta,
    f.onay_zamani,
    public.iz_goster(f.iptal_eden_eposta) AS iptal_eden_eposta,
    f.iptal_zamani,
    f.iptal_nedeni,
    ( SELECT count(*) AS count
           FROM stk2_fatura_satir s
          WHERE (s.fatura_id = f.id)) AS satir_sayisi,
    (NOT stk2_m8_tutar_gorur(f.tur)) AS tutar_gizli,
        CASE
            WHEN stk2_m8_tutar_gorur(f.tur) THEN f.matrah
            ELSE NULL::numeric
        END AS matrah,
        CASE
            WHEN stk2_m8_tutar_gorur(f.tur) THEN f.kdv_tutari
            ELSE NULL::numeric
        END AS kdv_tutari,
        CASE
            WHEN stk2_m8_tutar_gorur(f.tur) THEN f.toplam
            ELSE NULL::numeric
        END AS toplam,
        CASE
            WHEN stk2_m8_tutar_gorur(f.tur) THEN f.toplam_try
            ELSE NULL::numeric
        END AS toplam_try
   FROM ((stk2_fatura f
     LEFT JOIN cariler c ON ((c.id = f.cari_id)))
     LEFT JOIN stk2_fis sf ON ((sf.id = f.sevk_fis_id)))
  WHERE stk2_m8_okur(f.tur);

create or replace view public.stk2_fatura_duzeltme_v with (security_barrier=true) as
SELECT d.id,
    d.no,
    d.kaynak_fatura_id,
    f.no AS kaynak_no,
    d.tur,
    d.kip,
    d.durum,
    d.cari_id,
    c.unvan AS cari_ad,
    d.belge_tarihi,
    d.para_birimi,
    d.kur,
    d.kur_tarihi,
    d.defter,
    d.gerekce,
    d.fiziksel_iade,
    d.iade_fis_id,
    ( SELECT x.no
           FROM stk2_fis x
          WHERE (x.id = d.iade_fis_id)) AS iade_fis_no,
    d.stk_fis_id,
    (d.car_hareket_id IS NOT NULL) AS cari_hareketi,
    public.iz_goster(d.olusturan_eposta) AS hazirlayan,
    d.olusturma,
    public.iz_goster(d.onaylayan_eposta) AS onaylayan,
    d.onay_zamani,
    ((NOT (d.olusturan IS DISTINCT FROM d.onaylayan)) AND (d.onaylayan IS NOT NULL)) AS hazirlayan_ayni,
    public.iz_goster(d.iptal_eden_eposta) AS iptal_eden,
    d.iptal_zamani,
    d.iptal_nedeni,
        CASE
            WHEN (d.tur = 'satis'::text) THEN 'Alacak'::text
            ELSE 'Borç'::text
        END AS cari_yon,
    (NOT stk2_m8_tutar_gorur(d.tur)) AS tutar_gizli,
        CASE
            WHEN stk2_m8_tutar_gorur(d.tur) THEN d.matrah
            ELSE NULL::numeric
        END AS matrah,
        CASE
            WHEN stk2_m8_tutar_gorur(d.tur) THEN d.kdv_tutari
            ELSE NULL::numeric
        END AS kdv_tutari,
        CASE
            WHEN stk2_m8_tutar_gorur(d.tur) THEN d.toplam
            ELSE NULL::numeric
        END AS toplam,
        CASE
            WHEN stk2_m8_tutar_gorur(d.tur) THEN d.toplam_try
            ELSE NULL::numeric
        END AS toplam_try
   FROM ((stk2_fatura_duzeltme d
     JOIN stk2_fatura f ON ((f.id = d.kaynak_fatura_id)))
     LEFT JOIN cariler c ON ((c.id = d.cari_id)))
  WHERE stk2_m8_okur(d.tur);

create or replace view public.stk2_fatura_iade_v with (security_barrier=true) as
SELECT i.id,
    i.kaynak_fatura_id,
    f.no AS fatura_no,
    f.tur,
    i.kaynak_satir_no,
    i.miktar,
    i.iade_fis_id,
    x.no AS iade_fis_no,
    x.tur AS iade_fis_tur,
    i.duzeltme_id,
    d.no AS duzeltme_no,
    public.iz_goster(i.olusturan_eposta) AS yazan,
    i.olusturma,
    i.cozuldu,
    i.cozulme_zamani
   FROM (((stk2_fatura_iade i
     JOIN stk2_fatura f ON ((f.id = i.kaynak_fatura_id)))
     JOIN stk2_fis x ON ((x.id = i.iade_fis_id)))
     LEFT JOIN stk2_fatura_duzeltme d ON ((d.id = i.duzeltme_id)))
  WHERE stk2_m9_iade_okur(f.tur);


-- 8f) stk2_iz: stk2 belgesinin işlem izi (hazırlayan / onaylayan / iptal eden). UUID ve e-posta DÖNMEZ. Belge, çağıranın görebildiği
--     görünümde yoksa yalnız {gorunur:false}. Ad yalnız `gecmis` ile; `ben` her zaman (kendi işlemi).
create or replace function public.stk2_iz(p_tur text, p_id text)
returns jsonb language plpgsql stable security definer set search_path = public as $f$
declare gor boolean := false; o text; o_e text; n text; n_e text; i text; i_e text;
  kisi jsonb;
begin
  perform public.mg__oturum_denetle();
  if p_tur = 'fatura' then
    gor := exists (select 1 from public.stk2_fatura_v v where v.id = p_id);
    select f.olusturan::text, f.olusturan_eposta, f.onaylayan::text, f.onaylayan_eposta, f.iptal_eden::text, f.iptal_eden_eposta
      into o, o_e, n, n_e, i, i_e from public.stk2_fatura f where f.id = p_id;
  elsif p_tur = 'fatura_duzeltme' then
    gor := exists (select 1 from public.stk2_fatura_duzeltme_v v where v.id = p_id);
    select f.olusturan::text, f.olusturan_eposta, f.onaylayan::text, f.onaylayan_eposta, f.iptal_eden::text, f.iptal_eden_eposta
      into o, o_e, n, n_e, i, i_e from public.stk2_fatura_duzeltme f where f.id = p_id;
  elsif p_tur = 'fatura_iade' then
    gor := p_id ~ '^[0-9]+$' and exists (select 1 from public.stk2_fatura_iade_v v where v.id = p_id::bigint);
    if gor then select f.olusturan::text, f.olusturan_eposta into o, o_e from public.stk2_fatura_iade f where f.id = p_id::bigint; end if;
  elsif p_tur = 'fis' then
    gor := exists (select 1 from public.stk2_fis_v v where v.id = p_id);
    select f.olusturan::text, f.iptal_eden::text into o, i from public.stk2_fis f where f.id = p_id;
  elsif p_tur = 'kabul' then
    gor := exists (select 1 from public.stk2_kabul_v v where v.kabul_id = p_id);
    select f.olusturan::text into o from public.stk2_kabul f where f.id = p_id;
  elsif p_tur = 'uretim_islem' then
    gor := exists (select 1 from public.stk2_uretim_islem_v v where v.islem_id = p_id);
    select f.olusturan::text into o from public.stk2_uretim_islem f where f.id = p_id;
  else
    raise exception 'stk2_iz: bilinmeyen belge türü (%)', p_tur using errcode = '22023';
  end if;
  if not gor then return jsonb_build_object('tur', p_tur, 'id', p_id, 'gorunur', false); end if;
  kisi := jsonb_build_object('tur', p_tur, 'id', p_id, 'gorunur', true);
  if o is not null or o_e is not null then
    kisi := kisi || jsonb_build_object('olusturan', jsonb_build_object('ad', public.iz_goster(coalesce(o_e, o)), 'ben', public.iz_ben(o) or public.iz_ben(o_e)));
  end if;
  if n is not null or n_e is not null then
    kisi := kisi || jsonb_build_object('onaylayan', jsonb_build_object('ad', public.iz_goster(coalesce(n_e, n)), 'ben', public.iz_ben(n) or public.iz_ben(n_e)));
  end if;
  if i is not null or i_e is not null then
    kisi := kisi || jsonb_build_object('iptal_eden', jsonb_build_object('ad', public.iz_goster(coalesce(i_e, i)), 'ben', public.iz_ben(i) or public.iz_ben(i_e)));
  end if;
  return kisi;
end $f$;
revoke all on function public.stk2_iz(text, text) from public, anon;
grant execute on function public.stk2_iz(text, text) to authenticated;

-- 8g) Doğrudan tablo okuma: kimlik sütunlarının SELECT hakkı authenticated / anon'dan kaldırılır (tablo düzeyi hak sütun hakkına çevrilir).
--     Değişiklik `iz_hak_degisiklik`e yazılır (geri alma bunu okur). Bayrak açıp kapamak M7-0b1 / M7b1 haklarını yeniden kurduğundan
--     `mali_gizlilik_ayarla` sarmalayıcısı her seferinde bunu yeniden çağırır → `gecmis` bayraktan bağımsız kalır.
--     SINIR: sonradan eklenen sütun, tablo düzeyi hak sütun hakkına çevrilmiş tabloda authenticated'a kendiliğinden açılmaz (ekleyen geri verir).
create table if not exists public.iz_hak_degisiklik (
  id bigserial primary key, zaman timestamptz not null default now(), tablo text not null, rol text not null,
  tablo_duzeyi boolean not null, sutunlar text[] not null,
  verilen text[] not null default '{}',   -- tablo düzeyi hak çevrilirken verilen sütun hakları
  onceki text[] not null default '{}');   -- o anda zaten sütun düzeyi hakkı olan sütunlar (geri almada dokunulmaz)
alter table public.iz_hak_degisiklik enable row level security;
revoke all on public.iz_hak_degisiklik from public, anon, authenticated;

create or replace function public.iz_haklari_uygula()
returns integer language plpgsql security definer set search_path = public as $f$
declare r record; rol text; tablo_h boolean; kim text[]; dig text[]; n integer := 0;
begin
  for r in select c.oid, c.oid::regclass::text t from pg_class c
            where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p') and c.relname <> 'iz_hak_degisiklik' loop
    select array_agg(a.attname::text order by a.attnum) filter (where a.attname ~ '^(olusturan|iptal_eden|onaylayan|kullanici|silen|degistiren|yapan|hazirlayan|eposta|kaydeden|kullanici_id|kullanici_ad)$' or a.attname ~ '_eposta$'),
           array_agg(quote_ident(a.attname) order by a.attnum) filter (where not (a.attname ~ '^(olusturan|iptal_eden|onaylayan|kullanici|silen|degistiren|yapan|hazirlayan|eposta|kaydeden|kullanici_id|kullanici_ad)$' or a.attname ~ '_eposta$'))
      into kim, dig
      from pg_attribute a where a.attrelid = r.oid and a.attnum > 0 and not a.attisdropped;
    -- gunluk: yalnız kişi sütunları (kullanici_id / kullanici_ad); öteki tablolarda kullanici_id / kullanici_ad kimlik sayılmaz.
    if r.t = 'gunluk' then kim := array(select x from unnest(kim) x where x in ('kullanici_id', 'kullanici_ad'));
    else kim := array(select x from unnest(kim) x where x not in ('kullanici_id', 'kullanici_ad')); end if;
    -- cop.veri: silinen kaydın tam kopyası (iç içe ad damgaları) → doğrudan okunmaz; okuma cop_oku (istemcide zaten yedek yol).
    if r.t = 'cop' then
      kim := kim || array['veri'];
      dig := array(select quote_ident(a.attname) from pg_attribute a where a.attrelid = r.oid and a.attnum > 0 and not a.attisdropped
                    and not (a.attname = any (kim)) order by a.attnum);
    end if;
    if r.t = 'gunluk' then dig := array(select quote_ident(a.attname) from pg_attribute a where a.attrelid = r.oid and a.attnum > 0 and not a.attisdropped
                                         and a.attname not in ('kullanici_id', 'kullanici_ad') order by a.attnum); end if;
    -- tanimlar.veri (948 §10): kullanıcı listesi (e-posta, yetkiler) — doğrudan okunmaz; okuma tanimlar_oku (Yönetici tam, öteki en az bilgi).
    if r.t = 'tanimlar' then
      kim := array['veri'];
      dig := array(select quote_ident(a.attname) from pg_attribute a where a.attrelid = r.oid and a.attnum > 0 and not a.attisdropped
                    and a.attname <> 'veri' order by a.attnum);
    end if;
    if coalesce(cardinality(kim), 0) = 0 then continue; end if;
    foreach rol in array array['authenticated', 'anon'] loop
      tablo_h := has_table_privilege(rol, r.oid, 'SELECT');
      if not tablo_h and not exists (select 1 from unnest(kim) x where has_column_privilege(rol, r.oid, x, 'SELECT')) then continue; end if;
      -- Tablo düzeyi hak: kaldırılır, kimlik dışı sütunlara sütun hakkı verilir (önceki okuma yolları aynı kalır).
      if exists (select 1 from pg_class c, aclexplode(c.relacl) a where c.oid = r.oid and a.grantee = rol::regrole and a.privilege_type = 'SELECT') then
        insert into public.iz_hak_degisiklik (tablo, rol, tablo_duzeyi, sutunlar, verilen, onceki)
        values (r.t, rol, true, kim, coalesce(array(select trim(both '"' from x) from unnest(dig) x), '{}'),
                coalesce(array(select a.attname::text from pg_attribute a, aclexplode(a.attacl) x where a.attrelid = r.oid and a.attnum > 0
                                 and x.grantee = rol::regrole and x.privilege_type = 'SELECT'), '{}'));
        execute format('revoke select on %s from %I', r.t, rol);
        if cardinality(dig) > 0 then execute format('grant select (%s) on %s to %I', array_to_string(dig, ', '), r.t, rol); end if;
      else
        insert into public.iz_hak_degisiklik (tablo, rol, tablo_duzeyi, sutunlar)
          select r.t, rol, false, array_agg(x) from unnest(kim) x where has_column_privilege(rol, r.oid, x, 'SELECT') having count(*) > 0;
      end if;
      execute format('revoke select (%s) on %s from %I', (select string_agg(quote_ident(x), ', ') from unnest(kim) x), r.t, rol);
      n := n + 1;
    end loop;
  end loop;
  return n;
end $f$;
revoke all on function public.iz_haklari_uygula() from public, anon, authenticated;

-- mali_gizlilik_ayarla sarmalayıcısı (3b'deki koşullu gunluk geri alma yerine): her açma / kapamadan sonra kimlik hakları yeniden kaldırılır.
create or replace function public.mali_gizlilik_ayarla(p_tablo text, p_etkin boolean)
returns jsonb language plpgsql security definer set search_path = public as $f$
declare r jsonb;
begin
  r := public.mali_gizlilik_ayarla__m7b4(p_tablo, p_etkin);
  perform public.iz_haklari_uygula();
  return r;
end $f$;
revoke all on function public.mali_gizlilik_ayarla(text, boolean) from public, anon;
grant execute on function public.mali_gizlilik_ayarla(text, boolean) to authenticated;

-- 8h) gunluk_oku: bayrakların HEPSİ kapalıyken eylem / ayrıntı ham döner (mali maske bayrağa bağlı; davranış eskisi gibi) ama kişi alanı
--     YİNE `gecmis` ile süzülür. Bayrak açıkken M7b4 (4) davranışı aynen.
create or replace function public.gunluk_oku(p_sinir integer default 300)
returns jsonb language plpgsql stable security definer set search_path = public as $f$
declare
  v jsonb; gec boolean; c boolean; benim text; acik boolean;
  acik_kapsam text[] := array['oturum', 'tanimlar', 'modelhane', 'koli'];
begin
  perform public.mg__oturum_denetle();
  acik := exists (select 1 from public.mali_gizlilik where etkin);
  if acik then
    v := public.gunluk_oku__m7b4(p_sinir);
    c := public.gorebilir('cari');
  else
    v := coalesce((select jsonb_agg(to_jsonb(g0) order by g0.zaman desc) from (select * from public.gunluk order by zaman desc
                     limit greatest(least(coalesce(p_sinir, 300), 1000), 1)) g0), '[]'::jsonb);
    c := true;
  end if;
  gec := public.gorebilir('gecmis');
  benim := public.iz_kisi() ->> 'id';
  return coalesce((select jsonb_agg(
      case when gec and (c or x ->> 'kapsam' = any (acik_kapsam)) then x || jsonb_build_object('ben', benim is not null and x ->> 'kullanici_id' = benim)
           else (x - 'kullanici_ad' - 'kullanici_id') || jsonb_build_object('kullanici_ad', null, 'kullanici_id', null,
                   'ben', benim is not null and x ->> 'kullanici_id' = benim) end order by n)
    from jsonb_array_elements(v) with ordinality e(x, n)), '[]'::jsonb);
end $f$;
revoke all on function public.gunluk_oku(integer) from public, anon;
grant execute on function public.gunluk_oku(integer) to authenticated;

-- 8i) Teklif / fatura belgeleri. Doğrudan yol (lst_belge; bayrak kapalıyken teklifler / faturalar görünümü) de kimliği süzer; teklif_oku
--     yanıtındaki e-postalar da düşer. Ad: `gecmis` ∧ belgenin fiyatını gören (M7b4 (6) kuralı; bayrak kapalıyken herkes "gören").
do $$ begin
  if to_regprocedure('public.lst_belge__m7b4(text)') is null then alter function public.lst_belge(text) rename to lst_belge__m7b4; end if;
  revoke all on function public.lst_belge__m7b4(text) from public, anon, authenticated;
  grant execute on function public.lst_belge__m7b4(text) to authenticated, service_role;
end $$;
-- lst_belge__m7b4 INVOKER kalır (lst_kayit satır kuralı çağıranla uygulanır); sarmalayıcı da invoker.
-- Teklif / fatura satırları oturumlu çağırana DOĞRUDAN (lst_kayit REST) dönmez (aşağıdaki kısıtlayıcı satır kuralı): belge içindeki damga
-- süzülmeden okunurdu. Okuma bu yardımcıdan: lst_okuma kuralının teklif / fatura koşulu (mg_teklif_gorur / mg_fatura_gorur) burada aynen.
create or replace function public.iz__lst_teklif_belge(p_tablo text)
returns jsonb language plpgsql stable security definer set search_path = public as $f$
declare g boolean;
begin
  if p_tablo not in ('teklifler', 'faturalar') then
    raise exception 'iz__lst_teklif_belge yalnız teklifler / faturalar içindir (%)', p_tablo using errcode = '22023';
  end if;
  g := case p_tablo when 'teklifler' then public.mg_teklif_gorur() else public.mg_fatura_gorur() end;
  if not g then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(public.iz_jsonb_maskele(x.veri, true) order by x.sira, x.id)
                     from public.lst_kayit x where x.tablo = p_tablo and not x.iptal), '[]'::jsonb);
end $f$;
revoke all on function public.iz__lst_teklif_belge(text) from public, anon;
grant execute on function public.iz__lst_teklif_belge(text) to authenticated, service_role;

create or replace function public.lst_belge(p_tablo text)
returns jsonb language plpgsql stable set search_path = public as $f$
begin
  if p_tablo not in ('teklifler', 'faturalar') then return public.lst_belge__m7b4(p_tablo); end if;
  if public.mg_teklif_dogrudan_kapali(p_tablo) then
    raise exception 'permission denied: % maskeli okunur (teklif_oku)', p_tablo using errcode = '42501';
  end if;
  if auth.jwt() is null or coalesce(auth.jwt() ->> 'role', '') <> 'authenticated' then return public.lst_belge__m7b4(p_tablo); end if;
  return public.iz__lst_teklif_belge(p_tablo);
end $f$;
revoke all on function public.lst_belge(text) from public, anon;
grant execute on function public.lst_belge(text) to authenticated, service_role;
drop policy if exists iz_teklif_dogrudan on public.lst_kayit;
create policy iz_teklif_dogrudan on public.lst_kayit as restrictive for select
  using (tablo not in ('teklifler', 'faturalar') or coalesce(auth.jwt() ->> 'role', '') <> 'authenticated');

create or replace function public.teklif_oku(p_tablo text default 'teklifler')
returns jsonb language plpgsql stable security definer set search_path = public as $f$
declare v jsonb; g boolean;
begin
  v := public.teklif_oku__m7b4(p_tablo);
  g := case p_tablo when 'teklifler' then public.mg_teklif_gorur() else public.mg_fatura_gorur() end;
  return (select jsonb_agg(jsonb_set(x, '{veri}', coalesce((select jsonb_agg(public.iz_jsonb_maskele(y, g) order by m)
                                                           from jsonb_array_elements(x -> 'veri') with ordinality f(y, m)), '[]'::jsonb)) order by n)
            from jsonb_array_elements(v) with ordinality e(x, n));
end $f$;
revoke all on function public.teklif_oku(text) from public, anon;
grant execute on function public.teklif_oku(text) to authenticated;

-- lst_yaz: okuma artık kimlik anahtarlarını süzdüğü için istemci kaydı geri yazarken bu anahtarlar eksik gelir; var olan kayıtta saklı
-- kimlik anahtarları (8c listesi) korunur (damga anahtarı M7b4 (5) ile ayrıca sunucudan). Yalnız teklifler / faturalar.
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
                        then (select coalesce(jsonb_object_agg(s.key, s.value), '{}'::jsonb) from jsonb_each(ek.veri) s
                               where s.key ~ '^(olusturan|kullanici|silen|iptalEden|iptal_eden|onaylayan|hazirlayan|degistiren|yapan|kaydeden|yazan)$|eposta$'
                                 and s.key <> an)
                             || ((e.x -> 'veri') - an)
                             || case when ek.veri ? an then jsonb_build_object(an, ek.veri -> an) else '{}'::jsonb end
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

-- 8j) Arşiv ve çöp: `silen_eposta` ve `silen` (UUID) HİÇBİR role dönmez (Yönetici dahil; Yönetici `gecmis`i her zaman taşır → adı görür).
--     Yerine `silen_ad` (gecmis ile). Kopya `veri` içindeki kimlik anahtarları 8c kuralıyla; teklif / fatura kopyasında ad ayrıca belgenin
--     fiyatını görmeye bağlı (M7b4 (6)).
create or replace function public.arsiv_oku(p_tablo text default null, p_sinir integer default 500)
returns jsonb language plpgsql stable security definer set search_path = public as $f$
declare v jsonb; t boolean; f boolean;
begin
  v := public.arsiv_oku__m7b4(p_tablo, p_sinir);
  t := public.mg_teklif_gorur(); f := public.mg_fatura_gorur();
  return coalesce((select jsonb_agg(
           (case when jsonb_typeof(x -> 'veri') = 'object'
                 then jsonb_set(x, '{veri}', public.iz_jsonb_maskele(x -> 'veri',
                        case when x ->> 'tablo' = 'lst_kayit' and x -> 'veri' ->> 'tablo' = 'teklifler' then t
                             when x ->> 'tablo' = 'lst_kayit' and x -> 'veri' ->> 'tablo' = 'faturalar' then f
                             when x ->> 'tablo' = 'cop' and x -> 'veri' ->> 'tur' = 'teklif' then t
                             when x ->> 'tablo' = 'cop' and x -> 'veri' ->> 'tur' = 'fatura' then f else true end, 3))
                 else x end - 'silen' - 'silen_eposta')
           || jsonb_build_object('silen_ad', public.iz_goster(coalesce(x ->> 'silen_eposta', x ->> 'silen')))
           order by n) from jsonb_array_elements(v) with ordinality e(x, n)), '[]'::jsonb);
end $f$;
revoke all on function public.arsiv_oku(text, integer) from public, anon;
grant execute on function public.arsiv_oku(text, integer) to authenticated;

create or replace function public.cop_oku()
returns jsonb language plpgsql stable security definer set search_path = public as $f$
declare v jsonb; t boolean; f boolean; g boolean;
begin
  -- Bayrakların HEPSİ kapalıyken içerik ham (M7-0b1 o durumda tabloyu doğrudan açıyordu; cop.veri artık hep kapalı olduğundan aynı sonuç
  -- buradan verilir). Kişi alanları her durumda `gecmis` ile.
  if exists (select 1 from public.mali_gizlilik where etkin) then v := public.cop_oku__m7b4();
  else perform public.mg__oturum_denetle(); v := coalesce((select jsonb_agg(to_jsonb(c2) order by c2.id) from public.cop c2), '[]'::jsonb); end if;
  t := public.mg_teklif_gorur(); f := public.mg_fatura_gorur();
  return coalesce((select jsonb_agg(
           public.iz_jsonb_maskele(x, case x ->> 'tur' when 'teklif' then t when 'fatura' then f else true end, 3)
           order by n) from jsonb_array_elements(v) with ordinality e(x, n)), '[]'::jsonb);
end $f$;
revoke all on function public.cop_oku() from public, anon;
grant execute on function public.cop_oku() to authenticated;

-- Çöp `silen`: istemci adı güvenilmez (M7b4 1 ile aynı ilke). Oturumlu eklemede sunucu adı, güncellemede saklı değer korunur (okuma artık
-- `silen`i süzdüğünden geri yazılan kayıt onu boşaltmasın).
create or replace function public.iz_cop_silen_zorla()
returns trigger language plpgsql security definer set search_path = public as $f$
begin
  if auth.jwt() is null or coalesce(auth.jwt() ->> 'role', '') <> 'authenticated' then return new; end if;
  if tg_op = 'UPDATE' then new.silen := old.silen; else new.silen := public.iz_kisi() ->> 'ad'; end if;
  return new;
end $f$;
revoke all on function public.iz_cop_silen_zorla() from public, anon, authenticated;
drop trigger if exists iz_cop_silen_zorla on public.cop;
create trigger iz_cop_silen_zorla before insert or update on public.cop for each row execute function public.iz_cop_silen_zorla();

-- ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- 9) ZORUNLU İŞLEM İZİ (gunlukYaz sınıflaması: stok-v2/model2/gunluk-cagri-siniflari.tsv; ölçüm test/inceleme/k23-iz-yollari.js).
--    Z sınıfı olup sunucuda izi OLMAYAN çağrıların yazdığı tablolarda, yazmayla AYNI işlemde (AFTER STATEMENT, geçiş tabloları).
--    948 (kullanıcı, 17 Aralık: "başarılı işlemde tek kayıt, işlem reddedildiğinde / geri alındığında sıfır kayıt ve aynı istek tekrarında
--    ikinci iz oluşmaması"):
--      · TEK KAYIT: bir sunucu işlemi (txid) = bir iz satırı. Aynı işlemdeki öteki deyimler / tablolar o satıra eklenir (islem_no tekil,
--        upsert). İstemcinin birden çok isteğe böldüğü bir ekran işlemi her istek için ayrı satır üretir (istek = sunucu işlemi; sınır).
--      · RET / GERİ ALMA: iz yazmayla aynı işlemde → işlem geri alınınca iz de yok.
--      · TEKRAR: yalnız İÇERİĞİ değişen satır izlenir; `surum` / `guncelleme` (sunucunun her yazmada artırdığı damgalar) karşılaştırmaya
--        girmez → aynı içeriğin yeniden gönderimi iz üretmez. Ekleme tekrarı çakışmada (on conflict) satır üretmez.
--      · MEVCUT SUNUCU İZİ ÇOĞALTILMAZ: silme (silinen_arsiv), olusturan varsayılanlı ekleme (stk_fis / car_hareket / kas_* / lst_kayit),
--        iptal_eden'in dolduğu güncelleme ve AŞAĞIDAKİ kendi izini yazan sunucu işlevlerinin İÇİNDE yapılan değişiklikler (deyim bağlamı
--        PG_CONTEXT ile) izlenmez. Liste: fiş kesme / iptal (stk_fis.olusturan / iptal_eden), üretim silme / plan geri alma (fiş iptali +
--        silinen_arsiv), iş verme iptali (uis_istek.kullanici), renk adı değiştirme (tanim_ad_gecmisi.eposta), teklif dönüşümü (gunluk
--        sunucu izi), model-2 işlevleri (stk2_*: tetikleyicili tabloya yazan giriş noktalarının hepsi kimliği stk2_istek.kullanici / *.olusturan = auth.uid()
--        ya da hazirlayan / onaylayan ile zaten tutuyor — 948'de kaynakla tek tek doğrulandı: a3_durum_yaz'ı çağıran 6 işlev, a4d / a4o / m8 / m9,
--        recete_dogrula). Genel yazıcılar (stk_yaz, car_yaz, kas_yaz,
--        alt_yaz, lst_yaz, korumali_yaz) LİSTEDE DEĞİL: bunlarda olusturan yalnız YENİ fiş / hareket satırındadır, öteki değişiklikler izlenir.
--    Tutar / açıklama / satır içeriği YOK: tablo → işlem → değişen satır anahtarları. service_role / JWT'siz yazma izlenmez.
--    Okuma ekranı YOK (yeni geçmiş ekranı açılmadı — kullanıcı kararı); authenticated okuyamaz. Mevcut ekranlara bağlı olmayan iz okuması
--    ayrı sınır olarak kayıtlı (DEVAM-NOTU devamı 46).
-- ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════
do $$
begin
  -- 947 ara biçimi (tablo / islem / satirlar sütunlu, işlem başına çok satır) yalnız yerel kurulumlarda vardı. BOŞSA yeni biçimle yeniden
  -- kurulur; DOLUYSA iz silinmez — kurulum durur (elle karar).
  if to_regclass('public.islem_izi') is not null
     and not exists (select 1 from pg_attribute where attrelid = to_regclass('public.islem_izi') and attname = 'tablolar' and not attisdropped) then
    if exists (select 1 from public.islem_izi) then
      raise exception 'islem_izi eski biçimde ve dolu — iz silinmez; M7b4 948 kurulumu durdu (elle karar gerekir)';
    end if;
    drop table public.islem_izi;
  end if;
end $$;
create table if not exists public.islem_izi (
  id bigserial primary key, zaman timestamptz not null default now(), islem_no bigint not null default txid_current(),
  kullanici_id text, kullanici_ad text, sayi integer not null, tablolar jsonb not null);
create unique index if not exists islem_izi_islem_no on public.islem_izi (islem_no);
alter table public.islem_izi enable row level security;
revoke all on public.islem_izi from public, anon, authenticated;
revoke all on sequence public.islem_izi_id_seq from public, anon, authenticated;

-- Kendi izini yazan sunucu işlevleri (yukarıdaki liste). Ad eşleşmesi PG_CONTEXT satırlarındaki "function [public.]<ad>(" ile.
create or replace function public.iz__kendi_izli_baglam()
returns boolean language plpgsql stable set search_path = public as $f$
declare b text;
begin
  get diagnostics b = pg_context;
  -- PG_CONTEXT adı arama yolunda görünen işlevde ŞEMASIZ yazar ("PL/pgSQL function fis_kes(jsonb) line …"; işlevlerin hepsi
  -- search_path = public) — 948 K23 B2 ölçümü: yalnız "public." aranınca hiçbir bağlam eşleşmiyordu (kendi izli yolda ikinci iz). Şema
  -- öneki isteğe bağlı; başka şemadaki aynı adlı işlev ("pg_temp_3.fis_kes(") eşleşmez.
  return b ~ ('function (public\.)?(fis_kes|fis_kes_rez|fis_tek_kes|fis_iptal|fis_iptal__m7b1fk|fis_iptal_toplu|fis_iptal_rez|stk_fis_iptal|stk_fis_kaydet'
              || '|fis_kalem_karsilanan_yenile|uretim_sil|uretim_plan_geri_al|is_verme_iptal|tanim_renk_ad_degistir|teklif_siparise_cevir'
              || '|stk2_[a-z0-9_]+)\(');
end $f$;
revoke all on function public.iz__kendi_izli_baglam() from public, anon, authenticated;

create or replace function public.iz_islem_yaz()
returns trigger language plpgsql security definer set search_path = public as $f$
declare s text[]; z jsonb; op text := case tg_op when 'INSERT' then 'ekleme' else 'guncelleme' end; ek jsonb;
begin
  if auth.jwt() is null or coalesce(auth.jwt() ->> 'role', '') <> 'authenticated' then return null; end if;
  if public.iz__kendi_izli_baglam() then return null; end if;
  if tg_op = 'INSERT' then
    select array_agg(distinct coalesce((to_jsonb(n) ->> 'tablo') || '/', '') || coalesce(to_jsonb(n) ->> 'id', to_jsonb(n) ->> 'istek', '?')) into s from yeni_satir n;
  else
    select array_agg(distinct coalesce((to_jsonb(n) ->> 'tablo') || '/', '') || coalesce(to_jsonb(n) ->> 'id', to_jsonb(n) ->> 'istek', '?')) into s
      from yeni_satir n join eski_satir o
        on coalesce((to_jsonb(o) ->> 'tablo') || '/', '') || coalesce(to_jsonb(o) ->> 'id', to_jsonb(o) ->> 'istek')
         = coalesce((to_jsonb(n) ->> 'tablo') || '/', '') || coalesce(to_jsonb(n) ->> 'id', to_jsonb(n) ->> 'istek')
     where (to_jsonb(n) - array['surum', 'guncelleme']) is distinct from (to_jsonb(o) - array['surum', 'guncelleme'])
       and not ((to_jsonb(o) ->> 'iptal_eden') is null and (to_jsonb(n) ->> 'iptal_eden') is not null);
  end if;
  if coalesce(cardinality(s), 0) = 0 then return null; end if;
  z := public.iz_kisi();
  ek := jsonb_build_object(tg_table_name, jsonb_build_object(op, to_jsonb(s)));
  insert into public.islem_izi as i (kullanici_id, kullanici_ad, sayi, tablolar)
  values (z ->> 'id', z ->> 'ad', cardinality(s), ek)
  on conflict (islem_no) do update
    set tablolar = i.tablolar || jsonb_build_object(tg_table_name,
          coalesce(i.tablolar -> tg_table_name, '{}'::jsonb) || jsonb_build_object(op,
            (select jsonb_agg(distinct x) from jsonb_array_elements(coalesce(i.tablolar -> tg_table_name -> op, '[]'::jsonb) || to_jsonb(s)) x)));
  update public.islem_izi i
     set sayi = (select count(*) from jsonb_each(i.tablolar) t, jsonb_each(t.value) o, jsonb_array_elements(o.value) x)
   where i.islem_no = txid_current();
  return null;
end $f$;
revoke all on function public.iz_islem_yaz() from public, anon, authenticated;

do $$
declare t text;
begin
  -- ekleme + güncelleme (kimlik sütunu olmayan tablolar)
  foreach t in array array['tanimlar', 'urunler', 'cariler', 'siparisler', 'siparis_kalemleri', 'uretim', 'uretim_atamalari',
                           'stok_rezervasyonlari', 'stk_varyant', 'pln_istek', 'onaylar'] loop
    if to_regclass('public.' || t) is null then continue; end if;
    execute format('drop trigger if exists iz_islem_ekle on public.%I', t);
    execute format('create trigger iz_islem_ekle after insert on public.%I referencing new table as yeni_satir for each statement execute function public.iz_islem_yaz()', t);
    execute format('drop trigger if exists iz_islem_guncelle on public.%I', t);
    execute format('create trigger iz_islem_guncelle after update on public.%I referencing old table as eski_satir new table as yeni_satir for each statement execute function public.iz_islem_yaz()', t);
  end loop;
  -- yalnız güncelleme (eklemede olusturan varsayılanı zaten iz)
  foreach t in array array['lst_kayit', 'kas_hesap', 'kas_hareket', 'kas_cek', 'car_hareket', 'stk_hareket', 'stk_fis'] loop
    if to_regclass('public.' || t) is null then continue; end if;
    execute format('drop trigger if exists iz_islem_guncelle on public.%I', t);
    execute format('create trigger iz_islem_guncelle after update on public.%I referencing old table as eski_satir new table as yeni_satir for each statement execute function public.iz_islem_yaz()', t);
  end loop;
end $$;

-- ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- 10) KULLANICI LİSTESİ (948; kullanıcı, 17 Aralık: "Yönetici tam kullanıcı listesini görsün; diğer kullanıcıya uygulamanın çalışması için
--     gereken en az bilgi dönsün. E-posta gerekmeyen yanıtlarda bulunmasın. Giriş ve yetki çözümlemesini bozmayacak dar çözüm.")
--     · tanimlar.veri doğrudan okunmaz (sütun hakkı, §8 iz_haklari_uygula — bayraktan bağımsız); okuma `tanimlar_oku()`.
--     · Yönetici: satır olduğu gibi. Öteki: KENDİ kaydı tam (giriş / yetki çözümlemesi kendi e-postası ve yetkileriyle — kendi bilgisi);
--       ÖTEKİ kullanıcılar yalnız id, kullaniciAdi, ad, rol, pasif + `epostaGizli: true` (yetkiler, e-posta, öteki alanlar YOK).
--       Neden bu alanlar: giriş ekranı kullanıcı adıyla arar (065), görev / sohbet / uyarı alıcıları id + ad + rol (370 / 372 / 100 toplu
--       silme uyarısı "Yönetici"lere), oturum geri yüklemesi id + pasif (100).
--     · YAZMA: Yönetici olmayanın istemcisi maskeli listeyi geri gönderir. Gelen liste, ÇAĞIRANA dönen maskeli hâlle AYNIYSA sunucu saklı
--       listeyi korur (`a0_kullanici_maske_geri`, tanimlar_kullanici_koruma'dan önce); farklıysa koruma eskisi gibi reddeder.
--     · Sunucu işlevleri (gorebilir, yonetici_mi, iz_kisi, gün sonu…) tabloyu tanımlayıcı haklarıyla okur → etkilenmez.
-- ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════
create or replace function public.iz__kullanicilar_maskele(p_liste jsonb)
returns jsonb language plpgsql stable security definer set search_path = public as $f$
declare ben text := (public.iz_kisi() ->> 'id');
begin
  if jsonb_typeof(p_liste) is distinct from 'array' then return p_liste; end if;
  if public.yonetici_mi() then return p_liste; end if;
  return coalesce((select jsonb_agg(
           case when jsonb_typeof(k) <> 'object' then k
                when ben is not null and k ->> 'id' = ben then k
                else jsonb_strip_nulls(jsonb_build_object('id', k -> 'id', 'kullaniciAdi', k -> 'kullaniciAdi', 'ad', k -> 'ad', 'rol', k -> 'rol',
                                                          'pasif', k -> 'pasif', 'epostaGizli', true,
                                                          -- Giriş ekranı (065) kullanıcı adından adres türetir (030 kullaniciEposta). Adres türetilenle
                                                          -- AYNIYSA (ya da boşsa) yalnız bu bayrak döner — adresin kendisi değil; değilse giriş ekranı
                                                          -- e-posta ister (seçim: türetilebilir bilgi dışında e-posta bilgisi yok).
                                                          'epostaTuretilmis', case when coalesce(k ->> 'eposta', '') = ''
                                                            or lower(k ->> 'eposta') = regexp_replace(lower(translate(coalesce(k ->> 'kullaniciAdi', ''), 'ÇĞIİÖŞÜçğıöşü', 'CGIIOSUcgiosu')), '[^a-z0-9._-]', '', 'g') || '@atolye.local'
                                                            then true end)) end order by n)
           from jsonb_array_elements(p_liste) with ordinality e(k, n)), '[]'::jsonb);
end $f$;
revoke all on function public.iz__kullanicilar_maskele(jsonb) from public, anon, authenticated;

create or replace function public.tanimlar_oku()
returns jsonb language plpgsql stable security definer set search_path = public as $f$
begin
  if auth.jwt() is null or coalesce(auth.jwt() ->> 'role', '') <> 'authenticated' then
    raise exception 'Tanımlar yalnız oturumla okunur' using errcode = '42501';
  end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'surum', t.surum,
           'veri', case when jsonb_typeof(t.veri) = 'object' and t.veri ? 'kullanicilar'
                        then jsonb_set(t.veri, '{kullanicilar}', public.iz__kullanicilar_maskele(t.veri -> 'kullanicilar')) else t.veri end) order by t.id)
           from public.tanimlar t), '[]'::jsonb);
end $f$;
revoke all on function public.tanimlar_oku() from public, anon;
grant execute on function public.tanimlar_oku() to authenticated;

create or replace function public.a0_kullanici_maske_geri()
returns trigger language plpgsql security definer set search_path = public as $f$
declare m jsonb; n jsonb; o jsonb;
begin
  if auth.jwt() is null or coalesce(auth.jwt() ->> 'role', '') <> 'authenticated' then return new; end if;
  if jsonb_typeof(new.veri) <> 'object' or jsonb_typeof(old.veri) <> 'object' then return new; end if;
  if public.yonetici_mi() then return new; end if;
  -- Öğe öğe: her kullanıcı ya saklı hâliyle ya maskeli hâliyle aynıysa (aynı sıra, aynı sayı) liste değişmemiş sayılır, saklı liste
  -- korunur. Karışık hâl (948 öncesi önbellekte tam liste, sonra maskeli okuma — üç yönlü birleştirme ikisini karıştırabilir) de
  -- böylece kayıtsız reddedilmez; gerçek bir değişiklik (eklenen / çıkarılan / ad, rol, yetki farkı) korumaya kalır ve reddedilir.
  m := public.iz__kullanicilar_maskele(old.veri -> 'kullanicilar');
  n := new.veri -> 'kullanicilar'; o := old.veri -> 'kullanicilar';
  if n is not distinct from m
     or (jsonb_typeof(n) = 'array' and jsonb_typeof(o) = 'array' and jsonb_array_length(n) = jsonb_array_length(o)
         and not exists (select 1 from generate_series(0, jsonb_array_length(o) - 1) i
                         where (n -> i) is distinct from (o -> i) and (n -> i) is distinct from (m -> i))) then
    new.veri := case when old.veri ? 'kullanicilar' then jsonb_set(new.veri, '{kullanicilar}', o) else new.veri - 'kullanicilar' end;
  end if;
  return new;
end $f$;
revoke all on function public.a0_kullanici_maske_geri() from public, anon, authenticated;
drop trigger if exists a0_kullanici_maske_geri on public.tanimlar;
create trigger a0_kullanici_maske_geri before update on public.tanimlar for each row execute function public.a0_kullanici_maske_geri();

-- Hakları en sonda uygula (yukarıdaki yeni tablolar ve tanimlar.veri dahil).
select public.iz_haklari_uygula();
