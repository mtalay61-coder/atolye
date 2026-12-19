-- M13 — CARİ KİŞİSEL BİLGİ, TAM SİPARİŞ SATIRI, FİŞ VE KASA HAREKETİ OKUMASI MODÜL GÖRÜNTÜLEME YETKİSİNE BAĞLANIR (19 Aralık 2026;
-- YALNIZ YEREL — pilota / canlıya kurulmadı).
-- Önkoşul: M7b1 (gorebilir / mg_cari_satir_gorur, okuma işlevleri), M7b2 (siparis_kalemleri_oku), M12. kur.sh'ta M12'den sonra (4i).
-- Geri alma: M13-okuma-yetkisi-geri-al.sql (okuma işlevlerinin önceki gövdeleri birebir, tablo hakları, politika / tetik / yeni işlevler
-- kaldırılır). İdempotent.
--
-- NEDEN (k1-okuma ölçümü, 19 Aralık; 248 §2.7): planlama / depo / fiyatsız / cari görmeyen kullanıcılar
--   · cariler'in TAMAMINI (telefon, vergi no, adres, ek içinde TC kimlik no / e-posta / vergi dairesi / WhatsApp) okuyabiliyordu
--     (tablo hakkı authenticated'a tam, RLS true);
--   · siparisler'in tam satırını (müşteri kodu, not, ek) okuyabiliyordu;
--   · fiş / kasa hareketlerinin tutar dışı bilgisini (fiş no, tarih, yön, işlem türü, kasa adı, satır sayısı) hem tablolardan hem okuma
--     işlevlerinden alabiliyordu — işlevler tutarı maskeliyordu ama satırı modül yetkisine bağlamıyordu.
-- KULLANICI (19 Aralık): "Mevcut modül yetkilerini kullan: müşteri seçimi için gereken kimlik, unvan, kod ve tür okunabilsin; tam cari kartındaki
-- kişisel bilgiler Cari görüntüleme yetkisi istesin. Tam sipariş satırları Sipariş görüntüleme yetkisi istesin. Başka modüllerin gereken dar
-- okumalarını ayrı değerlendir. Fiş ve kasa hareket bilgileri ilgili görüntüleme yetkisine bağlansın; mevcut tutar gizliliği korunsun."
--
-- KURAL (görüntüleme = tanimlar.kullanicilar[].yetkiler.<modül>.goruntuleme; Yönetici, JWT'siz bakım ve service_role serbest — m13__gorur):
--   cariler     herkes (giriş yapmış): id, unvan, tip, kod, pasif, para_birimi, fiyat_grubu, surum, barkod_kodu, bagli_prosesler
--                                     + ek{fiyatGrubuId, altTip, resmiUnvan, ulke, __yz}
--               Cari görüntüleme:      tam satır
--               [S-1] Fişler görüntüleme: + fatura alıcı bilgisi (telefon, vergi_no, adres, ek{vergiDairesi, tckn, il, ilce, eposta,
--                                     efaturaMukellef, efaturaEtiket}) — fatura / irsaliye basımı (277, 080)
--               [S-2] Stok görüntüleme: + adres, ek{subeler} — sevk / irsaliye teslim adresi (159 sevk, 239)
--               [S-3] Üretim / Sipariş görüntüleme: + resim (personel fotoğrafı / firma logosu: üretim paneli 280/285/300, sipariş 330)
--               Öteki ek anahtarları (whatsapp, iban, notlar …) yalnız Cari görüntüleme.
--   siparisler  herkes: id, siparis_no, tip, cari_id, durum, tarih, teslim_tarihi, ambalaj, olusturuldu, surum,
--                       [S-4] defter_tercihi, kayit_para_birimi, kayit_kurlari (teslim / sevk / fiş yükü bunları taşır; kişisel değil)
--               Sipariş görüntüleme: + musteri_kodu, not_metni, ek (tam satır). Görmeyene ek yalnız {__yz} (yazım kimliği; 040 yanıt kaybı).
--   siparis_kalemleri  [S-5] satırlar: Sipariş / Üretim / Stok / Fişler görüntüleme (fiyat gizliliği M7b2 aynen)
--   car_hareket        Cari / Muhasebe / Fişler görüntüleme; [S-6] ayrıca üretime bağlı satır → Üretim, siparişe bağlı satır → Sipariş / Stok
--   kas_hareket, kas_hesap, kas_cek   Muhasebe / Fişler görüntüleme
--   stk_fis (fiş başlığı)  para ailesi: Cari / Muhasebe / Fişler; [S-7] Satış türü ya da siparişe bağlı → + Sipariş; üretime bağlı → + Üretim
--                          stok ailesi: Stok / Fişler / Üretim / Sipariş / Cari / Muhasebe (tanımlar-yalnız kullanıcı görmez)
--   Okuma işlevleri (definer; RLS'yi atlar → kural İÇERİDE, sayfalamadan ÖNCE):
--     fis_listesi_oku   stk_fis kuralı; [S-8] Cari / Muhasebe / Fişler görmeyene satırdaki cari hareketleri {id, cari_id, fis_id, iptal,
--                       siparis_no, uretim_id}'e, kasa hareketleri {id, iptal}'e iner (tutar maskesi M7b1 aynen, üstüne)
--     cari_hareketleri_oku  car_hareket kuralı;  cari_bakiye_oku  Cari / Muhasebe / Fişler (yoksa boş)
--     muhasebe_oku      Muhasebe / Fişler: bugünkü gibi; görmeyene kur ayarları (kas_ayar) + kasalar / bankalar / çekler BOŞ
--                       (gizliAlanlar) — kasa v2 yazması fark tabanlı, boş taban hiçbir şeyi silemez (030 kasaV2)
--     fis_defteri_oku   Cari / Muhasebe / Fişler (yoksa boş defter)
--     siparis_kalemleri_oku  [S-5] kuralı (yoksa boş)
--   Yeni okuma işlevleri: cariler_oku, siparisler_oku (urunler_oku biçimi; gizli alan kaldırılır, `gizli_alanlar`a yazılır).
--   YAZMA KORUMASI (görmeyenin yazması görmediği alanı EZMESİN — ret, sessiz düzeltme yok): cariler / siparisler GÜNCELLEME ÖNCESİ tetik:
--     görmediği sütun ya da ek anahtarı değişiyorsa 42501 (M1301 cari, M1302 sipariş). İstemci 961 bu alanları yüke koymaz (036).
-- SEÇİMLER (Claude; kullanıcı kararı değil — S-1 … S-8 yukarıda, kurulum öncesi onaya sunulur). Yeni izin anahtarı AÇILMADI.
-- BİLİNEN SINIRLAR: stk_hareket (stok hareketi) bu pakette yok (stok bilgisi; fiş / kasa değil). stk2_* görünümleri (A5 ve öncesi kendi
-- kuralları) yalnız unvan taşır. "Yetkisiz hızlı cari ekleme" (yazma yetkisi bulgusu) bu paketin konusu değil — açık bulgu olarak kalır.

do $$
declare v text; f text; beklenen jsonb := jsonb_build_object(
  'fis_listesi_oku', '847e201c1ad6cce772ace6df786707a7', 'cari_hareketleri_oku', '987ce41aee5d027a08ebaf689de72c9d',
  'muhasebe_oku', 'b8d508b614cc559d6ca37b59bc6cc2e5', 'fis_defteri_oku', '89e327b00fbf46ccf854f9b69c533403',
  'cari_bakiye_oku', '224ce838f52b1f52a6c3a82713d30b63', 'siparis_kalemleri_oku', 'c84d88d23188b98c10e728d6a1954e6b');
begin
  if to_regprocedure('public.m12_mali_fis_karar(text, text, boolean)') is null or to_regprocedure('public.yetki_var_mi(text[], text)') is null
     or to_regprocedure('public.mg_cari_satir_gorur(text, boolean, boolean, boolean)') is null
     or to_regprocedure('public.siparis_durum_hesap(text, text)') is null then
    raise exception 'M13 önkoşulu eksik: M12 / M7b1 / sipariş durum hesabı yok. Hiçbir şey değişmedi.' using errcode = '55000';
  end if;
  for f in select jsonb_object_keys(beklenen) loop
    select md5(prosrc) into v from pg_proc where pronamespace = 'public'::regnamespace and proname = f;
    if v is null or (v <> beklenen ->> f and position('M13:' in (select prosrc from pg_proc where pronamespace = 'public'::regnamespace and proname = f)) = 0) then
      raise exception 'M13 önkoşulu: % beklenen hâlde değil (md5 %). Hiçbir şey değişmedi.', f, coalesce(v, 'yok') using errcode = '55000';
    end if;
  end loop;
end $$;

-- ── Ortak: oturumdaki kullanıcı bu modüllerden birini GÖRÜNTÜLEYEBİLİR mi? ─────────────────────────────────────────────────────────
-- yetki_var_mi JWT'siz çağrıda (bakım, SQL düzenleyici) "hayır" diyebiliyor; okuma kuralı gorebilir ile aynı: JWT'siz / service_role serbest,
-- authenticated dışı rol hayır. Yalnız kendi yetkisini söyler (sır değil) — RLS politikası çağırdığı için authenticated'a açık.
create or replace function public.m13__gorur(p_mod text[])
returns boolean language plpgsql stable security definer set search_path = public as $$
declare rol text;
begin
  -- M13: modül görüntüleme
  if auth.jwt() is null then return true; end if;
  rol := coalesce(auth.jwt() ->> 'role', '');
  if rol = 'service_role' then return true; end if;
  if rol <> 'authenticated' then return false; end if;
  return public.yetki_var_mi(p_mod, 'goruntuleme');
end $$;
revoke all on function public.m13__gorur(text[]) from public, anon;
grant execute on function public.m13__gorur(text[]) to authenticated;

-- ── CARİLER ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
-- Görünür ek anahtarları (bayraklara göre). Saf.
create or replace function public.m13__cari_ek_izinli(p_fatura boolean, p_sevk boolean)
returns text[] language sql immutable set search_path = public as $$
  select array['fiyatGrubuId', 'altTip', 'resmiUnvan', 'ulke', '__yz']
         || case when p_fatura then array['vergiDairesi', 'tckn', 'il', 'ilce', 'eposta', 'efaturaMukellef', 'efaturaEtiket'] else '{}'::text[] end
         || case when p_sevk then array['subeler'] else '{}'::text[] end
$$;
-- Gizli sütunlar (bayraklara göre). Saf.
create or replace function public.m13__cari_gizli_kolon(p_fatura boolean, p_sevk boolean, p_resim boolean)
returns text[] language sql immutable set search_path = public as $$
  select array(select k from unnest(array['telefon', 'vergi_no', 'adres', 'resim']) k
                where not ((k in ('telefon', 'vergi_no', 'adres') and p_fatura) or (k = 'adres' and p_sevk) or (k = 'resim' and p_resim)))
$$;
-- Satır (jsonb, DB sütun adları) → görünür hâl. Gizli sütun KALDIRILIR (null yazılmaz — 036 "gizli ≠ boş"), adı `gizli_alanlar`a;
-- ek'ten izinsiz anahtar kaldırılırsa `gizli_alanlar`a "ek". Tam gören için satır aynen.
create or replace function public.m13_cari_maskele(j jsonb, p_tam boolean, p_fatura boolean, p_sevk boolean, p_resim boolean)
returns jsonb language plpgsql immutable set search_path = public as $$
declare g text[] := '{}'; k text; izin text[]; e jsonb;
begin
  if p_tam or jsonb_typeof(j) is distinct from 'object' then return j; end if;
  foreach k in array public.m13__cari_gizli_kolon(p_fatura, p_sevk, p_resim) loop
    if j ? k then j := j - k; g := g || k; end if;
  end loop;
  if jsonb_typeof(j -> 'ek') = 'object' then
    izin := public.m13__cari_ek_izinli(p_fatura, p_sevk);
    select coalesce(jsonb_object_agg(x.key, x.value), '{}'::jsonb) into e from jsonb_each(j -> 'ek') x where x.key = any (izin);
    if e <> (j -> 'ek') then j := jsonb_set(j, '{ek}', e); g := g || 'ek'::text; end if;
  end if;
  if cardinality(g) > 0 then j := j || jsonb_build_object('gizli_alanlar', to_jsonb(g)); end if;
  return j;
end $$;
-- Görmeyenin GÖREMEDİĞİ kısım (yazma tetiği karşılaştırır). Saf.
create or replace function public.m13__cari_gizli_kisim(j jsonb, p_fatura boolean, p_sevk boolean, p_resim boolean)
returns jsonb language sql immutable set search_path = public as $$
  select jsonb_build_object(
    'kolon', (select coalesce(jsonb_object_agg(k, j -> k), '{}'::jsonb) from unnest(public.m13__cari_gizli_kolon(p_fatura, p_sevk, p_resim)) k),
    'ek', (select coalesce(jsonb_object_agg(x.key, x.value), '{}'::jsonb)
             from jsonb_each(case when jsonb_typeof(j -> 'ek') = 'object' then j -> 'ek' else '{}'::jsonb end) x
            where not x.key = any (public.m13__cari_ek_izinli(p_fatura, p_sevk))))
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
revoke all on function public.cariler_oku(text[], integer, integer, text[]) from public, anon;
grant execute on function public.cariler_oku(text[], integer, integer, text[]) to authenticated;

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
revoke all on function public.m13_cari_yazma_koru() from public, anon, authenticated;
drop trigger if exists m13_cari_yazma_koru on public.cariler;
create trigger m13_cari_yazma_koru before update on public.cariler for each row execute function public.m13_cari_yazma_koru();

revoke select on public.cariler from authenticated, anon;
grant select (id, unvan, tip, kod, pasif, para_birimi, fiyat_grubu, surum, barkod_kodu, bagli_prosesler) on public.cariler to authenticated;

-- ── SİPARİŞLER ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
create or replace function public.m13_siparis_maskele(j jsonb, p_tam boolean)
returns jsonb language plpgsql immutable set search_path = public as $$
declare g text[] := '{}'; k text; e jsonb;
begin
  if p_tam or jsonb_typeof(j) is distinct from 'object' then return j; end if;
  foreach k in array array['musteri_kodu', 'not_metni'] loop
    if j ? k then j := j - k; g := g || k; end if;
  end loop;
  if j ? 'ek' then
    e := case when jsonb_typeof(j -> 'ek') = 'object' and (j -> 'ek') ? '__yz' then jsonb_build_object('__yz', j -> 'ek' -> '__yz') else '{}'::jsonb end;
    if e is distinct from (j -> 'ek') then j := jsonb_set(j, '{ek}', e); g := g || 'ek'::text; end if;
  end if;
  if cardinality(g) > 0 then j := j || jsonb_build_object('gizli_alanlar', to_jsonb(g)); end if;
  return j;
end $$;

-- p_durum_hesap: siparisler_okuma görünümüyle aynı durum (sunucu hesabı; 045 `_siparisDurumSunucu`).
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
drop trigger if exists m13_siparis_yazma_koru on public.siparisler;
create trigger m13_siparis_yazma_koru before update on public.siparisler for each row execute function public.m13_siparis_yazma_koru();

revoke select on public.siparisler from authenticated, anon;
grant select (id, siparis_no, tip, cari_id, durum, tarih, teslim_tarihi, ambalaj, olusturuldu, surum, defter_tercihi, kayit_para_birimi,
              kayit_kurlari) on public.siparisler to authenticated;

-- ── SATIR KURALLARI (doğrudan tablo okuması; kısıtlayıcı SELECT politikası — mevcut izin veren politikalar aynen) ─────────────────────
-- (select …) biçimi: satır başına değil sorgu başına bir kez hesaplanır.
create or replace function public.m13_fis_gorur(p_aile text, p_tur text, p_siparis_id text, p_uretim_id text)
returns boolean language sql stable security definer set search_path = public as $$
  -- M13: fiş başlığı
  select case when p_aile = 'para'
              then public.m13__gorur(array['cari', 'muhasebe', 'fisler'])
                   or ((p_tur = 'Satış' or p_siparis_id is not null) and public.m13__gorur(array['siparis']))
                   or (p_uretim_id is not null and public.m13__gorur(array['uretim']))
              else public.m13__gorur(array['stok', 'fisler', 'uretim', 'siparis', 'cari', 'muhasebe']) end
$$;
revoke all on function public.m13_fis_gorur(text, text, text, text) from public, anon, authenticated;

drop policy if exists m13_okuma on public.car_hareket;
create policy m13_okuma on public.car_hareket as restrictive for select to authenticated
  using ((select public.m13__gorur(array['cari', 'muhasebe', 'fisler']))
         or (uretim_id is not null and (select public.m13__gorur(array['uretim'])))
         or (siparis_no is not null and (select public.m13__gorur(array['siparis', 'stok']))));
drop policy if exists m13_okuma on public.kas_hareket;
create policy m13_okuma on public.kas_hareket as restrictive for select to authenticated using ((select public.m13__gorur(array['muhasebe', 'fisler'])));
drop policy if exists m13_okuma on public.kas_hesap;
create policy m13_okuma on public.kas_hesap as restrictive for select to authenticated using ((select public.m13__gorur(array['muhasebe', 'fisler'])));
drop policy if exists m13_okuma on public.kas_cek;
create policy m13_okuma on public.kas_cek as restrictive for select to authenticated using ((select public.m13__gorur(array['muhasebe', 'fisler'])));
drop policy if exists m13_okuma on public.stk_fis;
create policy m13_okuma on public.stk_fis as restrictive for select to authenticated
  using (case when aile = 'para'
              then (select public.m13__gorur(array['cari', 'muhasebe', 'fisler']))
                   or ((tur = 'Satış' or siparis_id is not null) and (select public.m13__gorur(array['siparis'])))
                   or (uretim_id is not null and (select public.m13__gorur(array['uretim'])))
              else (select public.m13__gorur(array['stok', 'fisler', 'uretim', 'siparis', 'cari', 'muhasebe'])) end);
drop policy if exists m13_okuma on public.siparis_kalemleri;
create policy m13_okuma on public.siparis_kalemleri as restrictive for select to authenticated
  using ((select public.m13__gorur(array['siparis', 'uretim', 'stok', 'fisler'])));

-- ── OKUMA İŞLEVLERİ (definer: RLS'yi atlar — kural içeride, SAYFALAMADAN ÖNCE) ─────────────────────────────────────────────────────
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

create or replace function public.m13__fis_hareket_kis(v jsonb, p_gorur boolean)
returns jsonb language plpgsql immutable set search_path = public as $$
begin
  if p_gorur or jsonb_typeof(v) is distinct from 'object' then return v; end if;
  if jsonb_typeof(v -> 'cariHareketleri') = 'array' then
    v := v || jsonb_build_object('cariHareketleri', public.mg__dizi_suz(v -> 'cariHareketleri',
                                   array['id', 'cari_id', 'fis_id', 'iptal', 'siparis_no', 'uretim_id']));
  end if;
  if jsonb_typeof(v -> 'kasaHareketleri') = 'array' then
    v := v || jsonb_build_object('kasaHareketleri', public.mg__dizi_suz(v -> 'kasaHareketleri', array['id', 'iptal']));
  end if;
  return v || jsonb_build_object('gizliAlanlar', coalesce(v -> 'gizliAlanlar', '[]'::jsonb) || '["cariHareketleri", "kasaHareketleri"]'::jsonb);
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

create or replace function public.cari_bakiye_oku(p_cari_idler text[] default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  c boolean; a boolean; s boolean;
begin
  -- M13: Cari / Muhasebe / Fişler görüntüleme (yoksa boş)
  perform public.mg__oturum_denetle();
  if not public.m13__gorur(array['cari', 'muhasebe', 'fisler']) then return '[]'::jsonb; end if;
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

create or replace function public.muhasebe_oku()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare c boolean; a boolean; s boolean; v jsonb;
begin
  -- M13: kasa / banka / çek Muhasebe / Fişler görüntüleme ister; kur ayarları herkese
  perform public.mg__oturum_denetle();
  if not public.m13__gorur(array['muhasebe', 'fisler']) then
    v := coalesce((select ay.veri from public.kas_ayar ay where ay.id = 'tekil'), '{}'::jsonb)
         || jsonb_build_object('kasalar', '[]'::jsonb, 'bankalar', '[]'::jsonb, 'cekler', '[]'::jsonb,
                               'gizliAlanlar', '["kasalar", "bankalar", "cekler"]'::jsonb);
    return jsonb_build_array(jsonb_build_object('id', 'tekil', 'veri', v));
  end if;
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
end $$;

create or replace function public.fis_defteri_oku()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare c boolean; a boolean; s boolean;
begin
  -- M13: Cari / Muhasebe / Fişler görüntüleme (yoksa boş defter)
  perform public.mg__oturum_denetle();
  if not public.m13__gorur(array['cari', 'muhasebe', 'fisler']) then
    return jsonb_build_array(jsonb_build_object('id', 'tekil', 'veri', '[]'::jsonb));
  end if;
  c := public.gorebilir('cari'); a := public.gorebilir('alis'); s := public.gorebilir('satis');
  return jsonb_build_array(jsonb_build_object('id', 'tekil', 'veri', coalesce((
    select jsonb_agg(case when public.mg_defter_kaydi_gorur(x.veri, c, a, s) then x.veri else public.mg_defter_kaydi_maskele(x.veri) end
                     order by x.sira, x.id)
      from public.lst_kayit x where x.tablo = 'fis_defteri' and not x.iptal), '[]'::jsonb)));
end $$;

create or replace function public.siparis_kalemleri_oku(p_sinir integer default 1000, p_atla integer default 0, p_siparis_idler text[] default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare a boolean; s boolean; yon boolean;
begin
  -- M7b2: sıra istemcinin doğrudan okumasıyla aynı (sira, id) — sayfalama kararlı.
  -- M13: Sipariş / Üretim / Stok / Fişler görüntüleme (yoksa boş)
  perform public.mg__oturum_denetle();
  if not public.m13__gorur(array['siparis', 'uretim', 'stok', 'fisler']) then return '[]'::jsonb; end if;
  yon := not public.mg__siparis_bayrak();
  a := public.gorebilir('alis'); s := public.gorebilir('satis');
  return coalesce((select jsonb_agg(public.mg_siparis_kalem_maskele(to_jsonb(k), yon or public.mg__siparis_tip_izin(
             coalesce(sp.tip::text, public.mg__siparis_tipi(k.siparis_id::text)), a, s)) order by k.sira, k.id)
    from (select * from public.siparis_kalemleri k0
           where p_siparis_idler is null or k0.siparis_id::text = any(p_siparis_idler)
           order by k0.sira, k0.id
           offset greatest(coalesce(p_atla, 0), 0) limit greatest(least(coalesce(p_sinir, 1000), 5000), 1)) k
    left join public.siparisler sp on sp.id::text = k.siparis_id::text), '[]'::jsonb);
end $$;

revoke all on function public.m13__fis_hareket_kis(jsonb, boolean) from public, anon, authenticated;
revoke all on function public.m13_cari_maskele(jsonb, boolean, boolean, boolean, boolean) from public, anon, authenticated;
revoke all on function public.m13__cari_gizli_kisim(jsonb, boolean, boolean, boolean) from public, anon, authenticated;
revoke all on function public.m13__cari_ek_izinli(boolean, boolean) from public, anon, authenticated;
revoke all on function public.m13__cari_gizli_kolon(boolean, boolean, boolean) from public, anon, authenticated;
revoke all on function public.m13_siparis_maskele(jsonb, boolean) from public, anon, authenticated;
