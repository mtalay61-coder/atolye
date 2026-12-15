-- M7-0b1 — ÜRÜN KART FİYATI GİZLİLİĞİ (mali gizlilik dilim 7-0b-1; YALNIZ YEREL). Canlıya / deneme projesine kurulmaz.
-- Plan: wplan stok-v2/tasarim/240 (§8–§12) + kullanıcının 15 Aralık kararları. Ölçüm: test/inceleme/g7b2-fiyat-gizliligi.js.
-- Önkoşul: M7-0a (korumali_yaz) kurulu, den210 tabanı. İdempotent.
--
-- KAPSAM (yalnız `urunler` kart fiyatı ve onun birebir kopyaları):
--   alış: urunler.alis_fiyati · fiyat_kurallari içindeki tip='Alış' kurallar · ek.ekFiyatlar içindeki tip='Alış' öğeler
--   satış: urunler.satis_fiyati · fiyat_kurallari içindeki öteki kurallar (tip boş = Satış, b3a2 ile aynı) · ek.ekFiyatlar öteki öğeler
--   `ek.ekFiyatlar` 240 §8 envanterinde YOKTU; bu turda istemci kaynağında bulundu (152 `ekFiyatEkle`, 160 kartta "Alış: / Satış:" rozeti).
-- KAPSAM DIŞI (açık, 240 §9.4): işlem belgeleri (Y7 — cari hareket kalemi birimFiyat, sonAlisFiyatlari, siparis_kalemleri.fiyat,
--   stk_fis), proses ücretleri (7a), maaş (B6, 7a), fiyat grubu marjı (7c). Bu paket kurulu ve bayrak açıkken bile "ürün fiyatı gizli"
--   DENMEZ.
--
-- KARARLAR (kullanıcı, 15 Aralık):
--   * Gizlilik YETKİYE bağlıdır; istemci sürüm beyanına, başlığa, gövde alanına bakılmaz. Görme izni sunucudaki yetki kaydından
--     (tanimlar.kullanicilar[].yetkiler.fiyat.alisGor / satisGor — anahtar adı seçim) ve JWT kimliğinden hesaplanır.
--   * Bayrak (`mali_gizlilik`) yalnız Yönetici tarafından, ayrı işlemle açılır; açma / kapama günlüğe girer. Canlıda açmak ayrı onaydır.
--   * Müşteri portalı bilinçli istisna: müşteri yalnız kendi hesabı için geçerli SATIŞ fiyatını görür; müşteri kimliği ve fiyat grubu
--     sunucuda portal kodundan bulunur (`portal(p_kod)` → `site_kod_cari` → cari.ek.fiyatGrubuId); `site_modeller(p_cari_id, p_grup)`
--     anon / authenticated tarafından çağrılamaz. Bu paket portala DOKUNMAZ; g7b2 ölçer.
--   * Eski günlükler DEĞİŞTİRİLMEZ; okuma yolu (`gunluk_oku`) okuyanın görme iznine göre süzer. Yönetici olmayan ama ilgili izni olan
--     kullanıcı o ayrıntıyı görür.
--
-- YAPI (seçim; 240 §9.3'teki "taban hakların tamamen kaldırılması"ndan BİLEREK ayrılır, nedeni aşağıda):
--   1) `mali_gizlilik` bayrak tablosu + `mali_gizlilik_gunluk` + `mali_gizlilik_ayarla(tablo, etkin)` (Yönetici).
--   2) `gorebilir(alan)` — 'alis' | 'satis'.
--   3) Bayrak AÇIKKEN `authenticated` / `anon` rolünün `urunler` üzerindeki SELECT hakkı SÜTUN düzeyine iner: üç fiyat sütunu
--      (alis_fiyati, satis_fiyati, fiyat_kurallari) ve `ek` hariç bütün sütunlar okunur. `select=*`, fiyat sütununa süzgeç / sıralama,
--      `ek` okuma → 42501. INSERT / UPDATE / DELETE hakları KALIR (aşağıdaki tetikleyici korur): tam kaldırma, istemcinin bütün
--      `urunler` yazma yollarının (varyant / reçete / hareket köprüleri, stk_* / rct_* invoker yolları) aynı dilimde işleve taşınmasını
--      gerektirirdi; sütun düzeyi okuma kapatmayı aynı güçle verir, yazmayı tetikleyici korur.
--      `ek` neden kapalı: `ek.ekFiyatlar` fiyat taşır; `ek` jsonb olduğundan sütun hakkıyla parçalanamaz → okuma `urunler_oku` ile.
--      Aynı desen `cop` (veri), `silinen_arsiv` (veri, silen, silen_eposta) ve `gunluk` (eylem, ayrinti) için: içerik sütunları kapanır,
--      kimlik / sayım sütunları açık kalır (istemcinin sürüm okuması, sayım ve DELETE süzgeçleri çalışsın).
--   4) Okuma işlevleri (security definer; anon çalıştıramaz): `urunler_oku`, `cop_oku`, `arsiv_oku`, `gunluk_oku`. Gizli değer çıplak
--      null DÖNMEZ: anahtar kaldırılır, satıra `gizli_alanlar` eklenir (239 §6.9.6 sözleşmesi). Kısmi gizlilikte (yalnız alış ya da yalnız
--      satış) dizi alanları süzülür ve işaret "fiyat_kurallari[Alış]" biçimindedir — istemci (036) bu işareti tam alan adı saymaz,
--      görebildiği kuralları düzenleyip gönderir; sunucu gizli alt kümeyi geri koyar.
--   5) `a0_urun_fiyat_gizlilik` (BEFORE INSERT / UPDATE, b3a2'den ÖNCE): bayrak açıkken görme izni olmayan oturum
--      · gizli sütunu FARKLI değerle (açık null dahil) yazarsa KR167 (satır yazılmaz);
--      · gizli kural / ek fiyat alt kümesini HİÇ göndermezse (maskeli okuduğu için) eski alt küme GERİ KONUR; farklı gönderirse KR167;
--      · yeni satırda (INSERT) gizli fiyat veremez (0 / boş dışı → KR167); aynı kimlikle `silinen_arsiv`de kopya varsa (çöpten geri
--        yükleme) gizli alanlar SUNUCUDAKİ son kopyadan doldurulur — yetkisiz oturumun maskeli kopyası fiyatı silmez.
--      Silme (DELETE) bugünkü kurallarla kalır (KR055, yetki): silinen satır `arsiv_silinen` ile fiyatıyla arşivlenir ve arşiv okuması
--      kısıtlıdır. Plan §2.3'teki KR166 bu yüzden KURULMADI (seçim; değer yok olmuyor, arşivde kalıyor — g7b2 Ö-3 ölçer).
--   6) `a0_cop_fiyat_gizlilik` (cop BEFORE INSERT / UPDATE): ürün kopyasında (tur='urun') yetkisiz oturumun yazdığı kopyaya gizli alanlar
--      sunucudaki ürün satırından (yoksa son arşiv kopyasından) konur; güncellemede gizli anahtar yoksa eskisi geri konur, farklıysa KR167.
--   7) `korumali_yaz` SECURITY DEFINER olur (sütun düzeyi okumada invoker işlev satırı kilitleyip okuyamaz). Yetki kuralları değişmez:
--      b3a / b3a2 / KR tetikleyicileri JWT'ye bakar, rol adına değil (den210 gövdeleri okundu). anon / kimliksiz rol çağıramaz.
--
-- BAYRAK KAPALIYKEN: haklar bugünkü gibi tablo düzeyindedir, tetikleyiciler hiçbir şey yapmaz, okuma işlevleri maskelemez. 7-0a davranışı
-- aynen sürer (`korumali_yaz` definer olması dışında — g70a/b/c ve a takımları bayrak kapalıyken yeniden koşulur).
-- BİLİNEN SINIR: bayrak açıkken `urunler`e eklenen YENİ sütun `authenticated`e otomatik açılmaz (sütun hakkı listesi açılış anındaki
-- sütunlardır); bayrağı kapatıp açmak listeyi yeniler. Realtime yayını (Y12) ölçülmedi.

begin;

-- 0) ÖNKOŞUL (açık ret; den210 düz tabanında 7. adımda "korumali_yaz yok" ile yarıda düşüyordu — işlem geri alınıyordu ama nedeni
-- belirsizdi). Hiçbir şey değişmeden durur.
do $$ begin
  if to_regprocedure('public.korumali_yaz(text, jsonb)') is null then
    raise exception 'M7-0b1 önkoşulu eksik: M7-0a (public.korumali_yaz) kurulu değil. Önce M7-0a. Hiçbir şey değişmedi.' using errcode = '55000';
  end if;
end $$;

-- 1) BAYRAK ---------------------------------------------------------------------------------------------------------------------
create table if not exists public.mali_gizlilik (
  tablo text primary key check (tablo in ('urunler')),
  etkin boolean not null default false,
  degistiren text,
  zaman timestamptz not null default now()
);
create table if not exists public.mali_gizlilik_gunluk (
  id bigserial primary key,
  tablo text not null,
  etkin boolean not null,
  degistiren text,
  zaman timestamptz not null default now()
);
insert into public.mali_gizlilik (tablo, etkin) values ('urunler', false) on conflict (tablo) do nothing;
alter table public.mali_gizlilik enable row level security;
alter table public.mali_gizlilik_gunluk enable row level security;
drop policy if exists mg_okuma on public.mali_gizlilik;
create policy mg_okuma on public.mali_gizlilik for select to authenticated using (true);
revoke all on public.mali_gizlilik, public.mali_gizlilik_gunluk from anon, authenticated;
grant select on public.mali_gizlilik to authenticated;   -- bayrak durumu gizli değildir; istemci okuma yolunu buna göre seçer
-- günlük yalnız Yönetici'ye işlevle (aşağıda); tabloya doğrudan hak yok.

create or replace function public.mali_gizlilik_etkin(p_tablo text)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select etkin from public.mali_gizlilik where tablo = p_tablo), false)
$$;

-- 2) GÖRME İZNİ -----------------------------------------------------------------------------------------------------------------
-- 'alis' | 'satis'. Kimlik: JWT e-postası → tanimlar.kullanicilar[] (yetki_var_mi ile aynı eşleme; ilk eşleşen karar verir).
--   JWT yok (sunucu içi, postgres) ya da service_role → true. anon → false. Yönetici → true.
--   girisAktifMi true değilse → false (giriş kapalıyken kimlik yok; bayrak giriş açıkken anlamlıdır — `mali_gizlilik_ayarla` açarken
--   ister). İzin anahtarı: yetkiler.fiyat.alisGor / yetkiler.fiyat.satisGor (seçim; varsayılan ret).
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
  if p_alan not in ('alis', 'satis') then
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

-- 3) YARDIMCILAR (saf) ----------------------------------------------------------------------------------------------------------
-- Dizi öğelerini tipe göre ayırır, SIRAYI KORUR. Tip boş = Satış (b3a2_kurallar ile aynı).
create or replace function public.mg_tip_suz(p jsonb, p_alis boolean)
returns jsonb language sql immutable set search_path = public as $$
  select coalesce(jsonb_agg(x order by o), '[]'::jsonb)
    from jsonb_array_elements(case when jsonb_typeof(p) = 'array' then p else '[]'::jsonb end) with ordinality as e(x, o)
   where (coalesce(x ->> 'tip', 'Satış') = 'Alış') = p_alis
$$;
-- Sıradan bağımsız eşitlik (alt küme karşılaştırması).
create or replace function public.mg_kume(p jsonb)
returns jsonb language sql immutable set search_path = public as $$
  select coalesce(jsonb_agg(x order by x::text), '[]'::jsonb)
    from jsonb_array_elements(case when jsonb_typeof(p) = 'array' then p else '[]'::jsonb end) x
$$;

-- `ek` içinde öğe başına `tip` taşıyan fiyat dizileri. `fiyatGecmisi` 15 Aralık ölçümünde eklendi (160 `fiyatGecmisi`: her fiyat kuralı /
-- liste değişikliğinde eskiFiyat → yeniFiyat günlüğü; 240 §8 envanterinde yoktu). Yeni bir tipli dizi bulunursa YALNIZ buraya eklenir.
create or replace function public.mg__ek_fiyat_dizileri()
returns text[] language sql immutable as $$ select array['ekFiyatlar', 'fiyatGecmisi']::text[] $$;

-- Ürün satırı / kopyası maskesi. p_bicim 'satir' (DB sütun adları, ekFiyatlar `ek` içinde) | 'kopya' (uygulama alanları, ekFiyatlar
-- kökte — çöp kopyası). Görebilen için değişmez döner (gizli_alanlar eklenmez).
create or replace function public.mg_urun_maskele(r jsonb, p_alis boolean, p_satis boolean, p_bicim text)
returns jsonb
language plpgsql
immutable
set search_path = public
as $$
declare
  ka text := case when p_bicim = 'satir' then 'alis_fiyati' else 'alisFiyati' end;
  ks text := case when p_bicim = 'satir' then 'satis_fiyati' else 'satisFiyati' end;
  kk text := case when p_bicim = 'satir' then 'fiyat_kurallari' else 'fiyatKurallari' end;
  g jsonb := '[]'::jsonb;
  ek jsonb;
  ef jsonb;
  k text;
begin
  if r is null or jsonb_typeof(r) <> 'object' or (p_alis and p_satis) then return r; end if;
  if not p_alis then r := r - ka; g := g || to_jsonb('alis_fiyati'::text); end if;
  if not p_satis then r := r - ks; g := g || to_jsonb('satis_fiyati'::text); end if;
  if not p_alis and not p_satis then
    r := r - kk; g := g || to_jsonb('fiyat_kurallari'::text);
  elsif r ? kk then
    r := jsonb_set(r, array[kk], public.mg_tip_suz(r -> kk, p_alis));
    g := g || to_jsonb(case when p_alis then 'fiyat_kurallari[Satış]' else 'fiyat_kurallari[Alış]' end);
  end if;
  -- `ek` içindeki tipli fiyat dizileri: ekFiyatlar (ek fiyat rozetleri) ve fiyatGecmisi (fiyat değişiklik günlüğü: eskiFiyat / yeniFiyat).
  -- İkisi de öğe başına `tip` taşır ('Alış' / 'Satış'; boş = Satış). Aynı kural: görmeyen tipin öğeleri çıkar, işaret eklenir.
  if p_bicim = 'satir' then ek := r -> 'ek'; else ek := r; end if;
  foreach k in array public.mg__ek_fiyat_dizileri() loop
    if jsonb_typeof(ek) = 'object' and ek ? k then
      if not p_alis and not p_satis then
        ek := ek - k; g := g || to_jsonb('ek.' || k);
      else
        ef := public.mg_tip_suz(ek -> k, p_alis);
        ek := jsonb_set(ek, array[k], ef);
        g := g || to_jsonb('ek.' || k || case when p_alis then '[Satış]' else '[Alış]' end);
      end if;
    elsif not p_alis and not p_satis then
      -- anahtar yoksa da işaretlenir: "yok" ile "gizli" ayrılamasın diye (yetkisiz oturum dizinin varlığını da öğrenmez).
      g := g || to_jsonb('ek.' || k);
    end if;
  end loop;
  if jsonb_typeof(ek) = 'object' then
    if p_bicim = 'satir' then r := jsonb_set(r, '{ek}', ek); else r := ek; end if;
  end if;
  return r || jsonb_build_object(case when p_bicim = 'satir' then 'gizli_alanlar' else 'gizliAlanlar' end, g);
end $$;

-- Gizli alt kümeyi eski değerden geri koyma / ihlal denetimi (dizi alanları). Döner yeni dizi; ihlalde KR167.
--   yeni dizide gizli tipte öğe YOK → görünür öğeler (yeni) + gizli öğeler (eski). Görünür kısım eskisiyle aynıysa eski dizi AYNEN
--   (sıra korunur, "bayt bayt aynı").
--   gizli tipte öğe VAR ve eski gizli küme ile aynı değil → KR167.
create or replace function public.mg_dizi_koru(p_yeni jsonb, p_eski jsonb, p_gizli_alis boolean, p_ad text, p_urun text)
returns jsonb
language plpgsql
immutable
set search_path = public
as $$
declare
  yeni_gizli jsonb := public.mg_tip_suz(p_yeni, p_gizli_alis);
  eski_gizli jsonb := public.mg_tip_suz(p_eski, p_gizli_alis);
  yeni_acik jsonb := public.mg_tip_suz(p_yeni, not p_gizli_alis);
  eski_acik jsonb := public.mg_tip_suz(p_eski, not p_gizli_alis);
begin
  if yeni_gizli <> '[]'::jsonb and public.mg_kume(yeni_gizli) is distinct from public.mg_kume(eski_gizli) then
    raise exception 'KR167: "%" — % içindeki % fiyatları görme yetkiniz yok; bu değerleri değiştiremezsiniz. Kayıt yazılmadı.',
      coalesce(p_urun, '?'), p_ad, case when p_gizli_alis then 'alış' else 'satış' end using errcode = 'KR167';
  end if;
  if eski_gizli = '[]'::jsonb then
    return p_yeni;   -- korunacak gizli öğe yok: gönderilen aynen (açık temizleme dahil)
  end if;
  if public.mg_kume(yeni_acik) is not distinct from public.mg_kume(eski_acik) and jsonb_typeof(p_eski) = 'array' then
    return p_eski;
  end if;
  return yeni_acik || eski_gizli;
end $$;

-- 4) HAK GEÇİŞİ -----------------------------------------------------------------------------------------------------------------
create or replace function public.mg__haklari_uygula(p_etkin boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_urun text;
  v_tum_urun text;
begin
  select string_agg(quote_ident(column_name), ', ' order by ordinal_position) into v_tum_urun
    from information_schema.columns where table_schema = 'public' and table_name = 'urunler';
  select string_agg(quote_ident(column_name), ', ' order by ordinal_position) into v_urun
    from information_schema.columns where table_schema = 'public' and table_name = 'urunler'
     and column_name not in ('alis_fiyati', 'satis_fiyati', 'fiyat_kurallari', 'ek');
  if p_etkin then
    revoke select on public.urunler from authenticated, anon;
    execute format('grant select (%s) on public.urunler to authenticated', v_urun);
    revoke select on public.cop from authenticated, anon;
    grant select (id, tur, baslik, silen, surum, olusturma) on public.cop to authenticated;
    revoke select on public.silinen_arsiv from authenticated, anon;
    grant select (id, tablo, islem, satir_id, zaman) on public.silinen_arsiv to authenticated;
    revoke select on public.gunluk from authenticated, anon;
    grant select (id, zaman, kullanici_id, kullanici_ad, kapsam) on public.gunluk to authenticated;
  else
    execute format('revoke select (%s) on public.urunler from authenticated', v_tum_urun);
    grant select on public.urunler to authenticated;
    revoke select (id, tur, baslik, veri, silen, surum, olusturma) on public.cop from authenticated;
    grant select on public.cop to authenticated;
    revoke select (id, tablo, islem, satir_id, veri, silen, silen_eposta, zaman) on public.silinen_arsiv from authenticated;
    grant select on public.silinen_arsiv to authenticated;
    revoke select (id, zaman, kullanici_id, kullanici_ad, eylem, kapsam, ayrinti) on public.gunluk from authenticated;
    grant select on public.gunluk to authenticated;
  end if;
end $$;
revoke all on function public.mg__haklari_uygula(boolean) from public, anon, authenticated;

-- Bayrağı açar / kapar. Yalnız Yönetici (JWT) ya da sunucu içi (JWT yok — sınama kopyası kurulumu). Açarken giriş açık olmalı.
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
  if auth.jwt() is not null and not public.yonetici_mi() then
    raise exception 'Mali gizlilik ayarını yalnız Yönetici değiştirebilir. Hiçbir şey değişmedi.' using errcode = '42501';
  end if;
  if p_tablo is distinct from 'urunler' then
    raise exception 'Mali gizlilik bu sürümde yalnız urunler için açılabilir (%).', p_tablo using errcode = '22023';
  end if;
  if p_etkin and coalesce((select veri ->> 'girisAktifMi' from public.tanimlar where id = 'tekil'), '') <> 'true' then
    raise exception 'Mali gizlilik giriş kapalıyken açılamaz (kimlik yok, kimse fiyat göremezdi). Hiçbir şey değişmedi.' using errcode = '22023';
  end if;
  select etkin into v_onceki from public.mali_gizlilik where tablo = p_tablo for update;
  update public.mali_gizlilik set etkin = p_etkin, degistiren = v_kim, zaman = now() where tablo = p_tablo;
  perform public.mg__haklari_uygula(p_etkin);
  insert into public.mali_gizlilik_gunluk (tablo, etkin, degistiren) values (p_tablo, p_etkin, v_kim);
  return jsonb_build_object('tablo', p_tablo, 'etkin', p_etkin, 'onceki', v_onceki);
end $$;
revoke all on function public.mali_gizlilik_ayarla(text, boolean) from public, anon;
grant execute on function public.mali_gizlilik_ayarla(text, boolean) to authenticated;

create or replace function public.mali_gizlilik_gecmisi()
returns setof public.mali_gizlilik_gunluk
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.jwt() is not null and not public.yonetici_mi() then
    raise exception 'Mali gizlilik geçmişini yalnız Yönetici okur.' using errcode = '42501';
  end if;
  return query select * from public.mali_gizlilik_gunluk order by id desc;
end $$;
revoke all on function public.mali_gizlilik_gecmisi() from public, anon;
grant execute on function public.mali_gizlilik_gecmisi() to authenticated;

-- Ortak giriş denetimi: okuma işlevleri yalnız authenticated / service / sunucu içi.
create or replace function public.mg__oturum_denetle()
returns void language plpgsql stable security definer set search_path = public as $$
begin
  if auth.jwt() is not null and coalesce(auth.jwt() ->> 'role', '') not in ('authenticated', 'service_role') then
    raise exception 'Bu okuma için giriş gerekir.' using errcode = '42501';
  end if;
end $$;
revoke all on function public.mg__oturum_denetle() from public, anon;
grant execute on function public.mg__oturum_denetle() to authenticated;

-- 5) OKUMA İŞLEVLERİ ------------------------------------------------------------------------------------------------------------
-- urunler_oku: REST `urunler?select=…` yerine. Dönüş: jsonb dizi (id sırasıyla). p_sutunlar verilirse yalnız o sütunlar (id her zaman).
-- Hiçbir parametre maskelemeyi etkilemez; maske yalnız `gorebilir`den. Bayrak kapalıyken de maskeler (taban tablo zaten açık; tutarlılık).
create or replace function public.urunler_oku(p_sutunlar text[] default null, p_sinir int default null, p_atla int default 0, p_idler text[] default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  a boolean;
  s boolean;
  sonuc jsonb;
begin
  perform public.mg__oturum_denetle();
  a := public.gorebilir('alis');
  s := public.gorebilir('satis');
  select coalesce(jsonb_agg(public.mg_urun_maskele(
           case when p_sutunlar is null then to_jsonb(u)
                else (select coalesce(jsonb_object_agg(e.key, e.value), '{}'::jsonb) from jsonb_each(to_jsonb(u)) e
                       where e.key = 'id' or e.key = any (p_sutunlar)) end,
           a, s, 'satir') order by u.id), '[]'::jsonb)
    into sonuc
    from (select * from public.urunler x
           where p_idler is null or x.id = any (p_idler)
           order by x.id
           offset greatest(coalesce(p_atla, 0), 0)
           limit p_sinir) u;
  return sonuc;
end $$;
revoke all on function public.urunler_oku(text[], int, int, text[]) from public, anon;
grant execute on function public.urunler_oku(text[], int, int, text[]) to authenticated;

-- cop_oku: çöp satırları; ürün kopyasında (tur='urun') fiyat alanları maskelenir. Öteki türler (cari kopyası — hareket kalemlerinde
-- birimFiyat taşır, Y7) bu dilimde MASKELENMEZ (açık, 7b).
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
begin
  perform public.mg__oturum_denetle();
  a := public.gorebilir('alis');
  s := public.gorebilir('satis');
  return coalesce((select jsonb_agg(case when c.tur = 'urun'
                                         then jsonb_set(to_jsonb(c), '{veri}', public.mg_urun_maskele(c.veri, a, s, 'kopya'))
                                         else to_jsonb(c) end order by c.id)
                     from public.cop c), '[]'::jsonb);
end $$;
revoke all on function public.cop_oku() from public, anon;
grant execute on function public.cop_oku() to authenticated;

-- arsiv_oku: Yönetici tam okur. Öteki roller: urunler kopyası maskeli; cop'un ürün kopyası maskeli; silen_eposta hiç dönmez
-- (gizlilik — kimin sildiği `silen` kimliğiyle kalır). Öteki tabloların arşivi bugünkü gibi (Y7 açık).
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
  yon boolean;
begin
  perform public.mg__oturum_denetle();
  yon := auth.jwt() is null or public.yonetici_mi();
  a := public.gorebilir('alis');
  s := public.gorebilir('satis');
  return coalesce((select jsonb_agg(x order by (x ->> 'id')::bigint desc) from (
    select case
             when yon then to_jsonb(r)
             when r.tablo = 'urunler' then jsonb_set(to_jsonb(r) - 'silen_eposta', '{veri}', public.mg_urun_maskele(r.veri, a, s, 'satir'))
             when r.tablo = 'cop' and r.veri ->> 'tur' = 'urun'
               then jsonb_set(to_jsonb(r) - 'silen_eposta', '{veri,veri}', public.mg_urun_maskele(r.veri -> 'veri', a, s, 'kopya'))
             else to_jsonb(r) - 'silen_eposta' end as x
      from public.silinen_arsiv r
     where p_tablo is null or r.tablo = p_tablo
     order by r.id desc
     limit greatest(least(coalesce(p_sinir, 500), 5000), 1)) q), '[]'::jsonb);
end $$;
revoke all on function public.arsiv_oku(text, int) from public, anon;
grant execute on function public.arsiv_oku(text, int) to authenticated;

-- gunluk_oku: günlük kayıtları; fiyat değişim cümlelerindeki DEĞER okuyanın iznine göre süzülür. Kayıt DEĞİŞTİRİLMEZ (kullanıcı kararı).
-- Biçim (025 `kayitDegisiklikleri`): "alış fiyatı: <eski> → <yeni>", cümleler " · " ya da satır sonuyla ayrılır; eylem 160 karakterde
-- "…" ile kesilebilir (ok olmayabilir) — desen ayırıcıya kadar her şeyi alır.
create or replace function public.mg_gunluk_metni(p text, p_alis boolean, p_satis boolean)
returns text language plpgsql immutable set search_path = public as $$
declare r text := p;
begin
  if r is null then return null; end if;
  if not p_alis then r := regexp_replace(r, '(alış fiyatı): [^·\n]*', '\1 değişti (gizli) ', 'g'); end if;
  if not p_satis then r := regexp_replace(r, '(satış fiyatı): [^·\n]*', '\1 değişti (gizli) ', 'g'); end if;
  return r;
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
begin
  perform public.mg__oturum_denetle();
  a := public.gorebilir('alis');
  s := public.gorebilir('satis');
  return coalesce((select jsonb_agg(x order by x ->> 'zaman' desc) from (
    select case when a and s then to_jsonb(g)
                else jsonb_set(jsonb_set(to_jsonb(g), '{eylem}', to_jsonb(public.mg_gunluk_metni(g.eylem, a, s))),
                               '{ayrinti}',
                               case when jsonb_typeof(g.ayrinti -> 'degisiklikler') = 'string'
                                    then jsonb_set(g.ayrinti, '{degisiklikler}', to_jsonb(public.mg_gunluk_metni(g.ayrinti ->> 'degisiklikler', a, s)))
                                    else coalesce(g.ayrinti, 'null'::jsonb) end) end as x
      from public.gunluk g
     order by g.zaman desc
     limit greatest(least(coalesce(p_sinir, 300), 1000), 1)) q), '[]'::jsonb);
end $$;
revoke all on function public.gunluk_oku(int) from public, anon;
grant execute on function public.gunluk_oku(int) to authenticated;

-- 6) YAZMA KORUMASI -------------------------------------------------------------------------------------------------------------
-- Gizli alanları en son arşiv kopyasından (çöpten geri yükleme) almak için.
create or replace function public.mg__son_arsiv(p_id text)
returns jsonb language sql stable security definer set search_path = public as $$
  select r.veri from public.silinen_arsiv r where r.tablo = 'urunler' and r.satir_id = p_id order by r.id desc limit 1
$$;
revoke all on function public.mg__son_arsiv(text) from public, anon, authenticated;

create or replace function public.a0_urun_fiyat_gizlilik()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  a boolean;
  s boolean;
  kaynak jsonb;
  ek_yeni jsonb;
  ek_eski jsonb;
  ak text;
begin
  if not public.mali_gizlilik_etkin('urunler') then return new; end if;
  a := public.gorebilir('alis');
  s := public.gorebilir('satis');
  if a and s then return new; end if;

  if tg_op = 'INSERT' then
    -- Yeni satırda gizli fiyat verilemez; 0 / boş kabul (form varsayılanı). Arşivde kopya varsa (geri yükleme) gizli alanlar oradan.
    if not a and (coalesce(new.alis_fiyati, 0) <> 0 or public.mg_tip_suz(new.fiyat_kurallari, true) <> '[]'::jsonb
                  or exists (select 1 from unnest(public.mg__ek_fiyat_dizileri()) d(k) where public.mg_tip_suz(new.ek -> d.k, true) <> '[]'::jsonb)) then
      raise exception 'KR167: "%" — alış fiyatını görme yetkiniz yok; yeni kartta alış fiyatı veremezsiniz. Kayıt yazılmadı.', coalesce(new.ad, new.id)
        using errcode = 'KR167';
    end if;
    if not s and (coalesce(new.satis_fiyati, 0) <> 0 or public.mg_tip_suz(new.fiyat_kurallari, false) <> '[]'::jsonb
                  or exists (select 1 from unnest(public.mg__ek_fiyat_dizileri()) d(k) where public.mg_tip_suz(new.ek -> d.k, false) <> '[]'::jsonb)) then
      raise exception 'KR167: "%" — satış fiyatını görme yetkiniz yok; yeni kartta satış fiyatı veremezsiniz. Kayıt yazılmadı.', coalesce(new.ad, new.id)
        using errcode = 'KR167';
    end if;
    kaynak := public.mg__son_arsiv(new.id);
    if kaynak is not null then
      -- Gizli alt küme arşiv kopyasından; görünür kısım gönderilenle aynıysa arşivdeki dizi AYNEN (sıra dahil — "bayt bayt aynı").
      if not a then new.alis_fiyati := (kaynak ->> 'alis_fiyati')::numeric; end if;
      if not s then new.satis_fiyati := (kaynak ->> 'satis_fiyati')::numeric; end if;
      declare
        dk jsonb := new.fiyat_kurallari;
        de jsonb;
        ak text;
      begin
        if not a then dk := public.mg_dizi_koru(dk, kaynak -> 'fiyat_kurallari', true, 'fiyat kuralları', new.ad); end if;
        if not s then dk := public.mg_dizi_koru(dk, kaynak -> 'fiyat_kurallari', false, 'fiyat kuralları', new.ad); end if;
        new.fiyat_kurallari := dk;
        foreach ak in array public.mg__ek_fiyat_dizileri() loop
          if jsonb_typeof(kaynak -> 'ek' -> ak) = 'array' then
            de := new.ek -> ak;
            if not a then de := public.mg_dizi_koru(de, kaynak -> 'ek' -> ak, true, 'ek.' || ak, new.ad); end if;
            if not s then de := public.mg_dizi_koru(de, kaynak -> 'ek' -> ak, false, 'ek.' || ak, new.ad); end if;
            new.ek := jsonb_set(coalesce(new.ek, '{}'::jsonb), array[ak], de);
          end if;
        end loop;
      end;
    end if;
    return new;
  end if;

  -- UPDATE
  if not a and new.alis_fiyati is distinct from old.alis_fiyati then
    raise exception 'KR167: "%" — alış fiyatını görme yetkiniz yok; değiştiremez ya da silemezsiniz. Kayıt yazılmadı.', coalesce(old.ad, old.id)
      using errcode = 'KR167';
  end if;
  if not s and new.satis_fiyati is distinct from old.satis_fiyati then
    raise exception 'KR167: "%" — satış fiyatını görme yetkiniz yok; değiştiremez ya da silemezsiniz. Kayıt yazılmadı.', coalesce(old.ad, old.id)
      using errcode = 'KR167';
  end if;
  if not a then new.fiyat_kurallari := public.mg_dizi_koru(new.fiyat_kurallari, old.fiyat_kurallari, true, 'fiyat kuralları', old.ad); end if;
  if not s then new.fiyat_kurallari := public.mg_dizi_koru(new.fiyat_kurallari, old.fiyat_kurallari, false, 'fiyat kuralları', old.ad); end if;
  ek_eski := case when jsonb_typeof(old.ek) = 'object' then old.ek else '{}'::jsonb end;
  ek_yeni := case when jsonb_typeof(new.ek) = 'object' then new.ek else '{}'::jsonb end;
  foreach ak in array public.mg__ek_fiyat_dizileri() loop
    if ek_eski ? ak or ek_yeni ? ak then
      declare d jsonb := ek_yeni -> ak;
      begin
        if not a then d := public.mg_dizi_koru(d, ek_eski -> ak, true, 'ek.' || ak, old.ad); end if;
        if not s then d := public.mg_dizi_koru(d, ek_eski -> ak, false, 'ek.' || ak, old.ad); end if;
        if d is null then
          if new.ek is not null and new.ek ? ak then new.ek := new.ek - ak; end if;
          ek_yeni := ek_yeni - ak;
        elsif not (ek_eski ? ak) and d = '[]'::jsonb and not (ek_yeni ? ak) then
          null;
        else
          ek_yeni := jsonb_set(ek_yeni, array[ak], d);
          new.ek := ek_yeni;
        end if;
      end;
    end if;
  end loop;
  return new;
end $$;
drop trigger if exists a0_urun_fiyat_gizlilik on public.urunler;
create trigger a0_urun_fiyat_gizlilik before insert or update on public.urunler
  for each row execute function public.a0_urun_fiyat_gizlilik();

-- Çöp kopyası: yetkisiz oturumun yazdığı ürün kopyasına gizli alanlar SUNUCUDAN konur.
create or replace function public.a0_cop_fiyat_gizlilik()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  a boolean;
  s boolean;
  kaynak jsonb;   -- uygulama biçiminde (kopya) gizli alanlar
  satir jsonb;
  v jsonb;
  k text;
begin
  if not public.mali_gizlilik_etkin('urunler') then return new; end if;
  if new.tur is distinct from 'urun' or jsonb_typeof(new.veri) <> 'object' then return new; end if;
  a := public.gorebilir('alis');
  s := public.gorebilir('satis');
  v := new.veri - 'gizliAlanlar';
  if a and s then new.veri := v; return new; end if;

  if tg_op = 'UPDATE' and jsonb_typeof(old.veri) = 'object' then
    kaynak := old.veri;
  else
    select to_jsonb(u) into satir from public.urunler u where u.id = new.veri ->> 'id';
    if satir is null then satir := public.mg__son_arsiv(new.veri ->> 'id'); end if;
    if satir is not null then
      kaynak := jsonb_build_object('alisFiyati', satir -> 'alis_fiyati', 'satisFiyati', satir -> 'satis_fiyati',
                                   'fiyatKurallari', satir -> 'fiyat_kurallari', 'ekFiyatlar', satir -> 'ek' -> 'ekFiyatlar',
                                   'fiyatGecmisi', satir -> 'ek' -> 'fiyatGecmisi');
    else
      kaynak := '{}'::jsonb;
    end if;
  end if;

  if not a then
    if v ? 'alisFiyati' and (v -> 'alisFiyati') is distinct from (kaynak -> 'alisFiyati')
       and not (coalesce(v ->> 'alisFiyati', '0') in ('0', '') and coalesce(kaynak ->> 'alisFiyati', '0') in ('0', '')) then
      raise exception 'KR167: çöp kopyası "%" — alış fiyatını görme yetkiniz yok. Kayıt yazılmadı.', new.baslik using errcode = 'KR167';
    end if;
    v := v - 'alisFiyati';
    if kaynak ? 'alisFiyati' and kaynak -> 'alisFiyati' <> 'null'::jsonb then v := v || jsonb_build_object('alisFiyati', kaynak -> 'alisFiyati'); end if;
  end if;
  if not s then
    if v ? 'satisFiyati' and (v -> 'satisFiyati') is distinct from (kaynak -> 'satisFiyati')
       and not (coalesce(v ->> 'satisFiyati', '0') in ('0', '') and coalesce(kaynak ->> 'satisFiyati', '0') in ('0', '')) then
      raise exception 'KR167: çöp kopyası "%" — satış fiyatını görme yetkiniz yok. Kayıt yazılmadı.', new.baslik using errcode = 'KR167';
    end if;
    v := v - 'satisFiyati';
    if kaynak ? 'satisFiyati' and kaynak -> 'satisFiyati' <> 'null'::jsonb then v := v || jsonb_build_object('satisFiyati', kaynak -> 'satisFiyati'); end if;
  end if;
  foreach k in array array['fiyatKurallari'] || public.mg__ek_fiyat_dizileri() loop
    if (v ? k) or (kaynak ? k and kaynak -> k <> 'null'::jsonb) then
      declare d jsonb := v -> k;
      begin
        if not a then d := public.mg_dizi_koru(d, kaynak -> k, true, k, new.baslik); end if;
        if not s then d := public.mg_dizi_koru(d, kaynak -> k, false, k, new.baslik); end if;
        if d is null then v := v - k; else v := jsonb_set(v, array[k], d); end if;
      end;
    end if;
  end loop;
  new.veri := v;
  return new;
end $$;
drop trigger if exists a0_cop_fiyat_gizlilik on public.cop;
create trigger a0_cop_fiyat_gizlilik before insert or update on public.cop
  for each row execute function public.a0_cop_fiyat_gizlilik();

-- 7) korumali_yaz → SECURITY DEFINER (gövde M7-0a'daki gibi; yalnız güvenlik özelliği ve giriş denetimi).
alter function public.korumali_yaz(text, jsonb) security definer;
revoke all on function public.korumali_yaz(text, jsonb) from public, anon;
grant execute on function public.korumali_yaz(text, jsonb) to authenticated;

commit;
