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
--      · gizli sütunu FARKLI değerle (açık null dahil) yazarsa KR167 (satır yazılmaz; doğrudan REST yolunda bu sütunların hakkı kapalı,
--        korumali_yaz kancası değere bakmadan önce reddeder — karşılaştırmaya yalnız tanımlı işlevler ulaşır);
--      · gizli kural / ek fiyat alt kümesi: gönderilen gizli öğeler HER ZAMAN yok sayılır, eski alt küme GERİ KONUR (16 Aralık, g7b3:
--        önceki "farklı gönderirse KR167" kuralı eşitlik kâhiniydi). Doğrudan REST UPDATE'te fiyat sütunlarının hakkı bayrak açıkken
--        kapalıdır (§4); gizli öğe gönderme niyeti korumali_yaz kancasında (§7a) değere bakılmadan KR167 ile reddedilir;
--      · yeni satırda (INSERT) gizli fiyat veremez (0 / boş dışı → KR167); aynı kimlikle `silinen_arsiv`de kopya varsa (çöpten geri
--        yükleme) gizli alanlar SUNUCUDAKİ son kopyadan doldurulur — yetkisiz oturumun maskeli kopyası fiyatı silmez.
--      Silme (DELETE) bugünkü kurallarla kalır (KR055, yetki): silinen satır `arsiv_silinen` ile fiyatıyla arşivlenir ve arşiv okuması
--      kısıtlıdır. Plan §2.3'teki KR166 bu yüzden KURULMADI (seçim; değer yok olmuyor, arşivde kalıyor — g7b2 Ö-3 ölçer).
--   6) `a0_cop_fiyat_gizlilik` (cop BEFORE INSERT / UPDATE): ürün kopyasında (tur='urun') yetkisiz oturumun yazdığı kopyaya gizli alanlar
--      sunucudaki ürün satırından (yoksa son arşiv kopyasından) konur; gizli tekil alan sıfır / boş dışıysa değere bakılmadan KR167,
--      gizli liste öğeleri yok sayılıp eskisi geri konur (16 Aralık, g7b3).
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

-- ÇÖP KAYDI MASKESİ (16 Aralık, hedefli sınama `test/inceleme/g7b3-cop-bicimi`). İstemcinin GERÇEK biçimi: `cop.veri` = uygulama
-- kaydı ({ id: "cop-…", tur, baslik, ozet, veri: <ürünün TAM kopyası>, … } — 077 `copaAt`, 035 `satir: veri: c`). İlk sürüm maskeyi
-- `cop.veri`nin KÖKÜNE uyguluyordu (sınamalar ürünü köke koyarak tohumlamıştı); gerçek kayıtta fiyatlar `veri.veri` altında AÇIK
-- dönüyordu (ölçüldü: fiyat görme yetkisi olmayan oturum `cop_oku`dan alış / satış / alış kuralını okudu). İki biçim de desteklenir:
--   `veri` alt nesnesi varsa → ürün kopyası odur, maske ona; yoksa → kök ürün kopyasıdır (eski / elle tohumlanmış biçim).
create or replace function public.mg_cop_veri_maskele(cv jsonb, p_alis boolean, p_satis boolean)
returns jsonb language sql immutable set search_path = public as $$
  select case
           when cv is null or jsonb_typeof(cv) <> 'object' then cv
           when jsonb_typeof(cv -> 'veri') = 'object' then jsonb_set(cv, '{veri}', public.mg_urun_maskele(cv -> 'veri', p_alis, p_satis, 'kopya'))
           else public.mg_urun_maskele(cv, p_alis, p_satis, 'kopya') end
$$;

-- Gizli alt kümeyi eski değerden geri koyma (dizi alanları). Döner yeni dizi; HİÇ hata vermez (aşağıdaki gerekçe).
--   sonuç = görünür öğeler (yeni) + gizli öğeler (eski). Görünür kısım eskisiyle aynıysa eski dizi AYNEN (sıra korunur, "bayt bayt aynı").
--   gönderilen gizli tipte öğeler (aynı da olsa farklı da olsa) yok sayılır.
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
  -- SESSİZ KORUMA, DEĞERDEN BAĞIMSIZ (16 Aralık, g7b3 eşitlik kâhini). Önce gönderilen gizli alt küme eskisinden FARKLIYSA KR167, aynıysa
  -- geçiyordu → fiyatsız kullanıcı tahminini gönderip "geçti / KR167" farkından gizli fiyatı doğruluyordu. "Gizli öğe varsa her zaman ret"
  -- de olmaz: tetikleyici UPDATE'te sütuna hiç dokunulmamasını (yeni = eski, gizli öğeler içinde) gönderilmesinden ayıramaz — yalnız adı
  -- değişen kart reddedilirdi (g7b2 O3'te ölçüldü). Bu yüzden gönderilen gizli alt küme HER ZAMAN yok sayılır, eskisi korunur; yanıt
  -- gizli değere bağlı değildir. Niyetin göründüğü yol (korumali_yaz, `mg__korumali_on`) gizli öğe gönderimini açıkça KR167 ile reddeder.
  -- (Kullanılmayan `p_urun` / `p_ad` imzada kalır: çağıranlar ve geri al aynı imzayı kullanır.)
  if eski_gizli = '[]'::jsonb then
    -- Korunacak gizli öğe yok: gönderilen aynen (açık temizleme dahil). Gizli tipte YENİ öğe gönderildiyse o da yok sayılır.
    if yeni_gizli = '[]'::jsonb then return p_yeni; end if;
    return yeni_acik;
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
    -- Fiyat sütunlarına DOĞRUDAN yazma da kapanır (16 Aralık, g7b3): tetikleyici gizli tekil fiyatı yalnız DEĞİŞTİYSE reddedebilir (UPDATE'te
    -- sütunun gönderilip gönderilmediğini göremez) → PATCH ile "doğru tahmin geçer, yanlışı KR167" kâhini. Uygulama bu sütunları yalnız
    -- `korumali_yaz` (tanımlayıcı) ile yazar; o yol niyeti görür (mg__korumali_on). INSERT hakkı kalır: yeni kartta gizli fiyat kuralı
    -- değerden bağımsızdır (sıfır değilse ret), çakışmada birleştiren ekleme UPDATE hakkı ister.
    revoke update on public.urunler from authenticated, anon;
    execute format('grant update (%s) on public.urunler to authenticated', v_urun);
    revoke select on public.cop from authenticated, anon;
    grant select (id, tur, baslik, silen, surum, olusturma) on public.cop to authenticated;
    revoke select on public.silinen_arsiv from authenticated, anon;
    grant select (id, tablo, islem, satir_id, zaman) on public.silinen_arsiv to authenticated;
    revoke select on public.gunluk from authenticated, anon;
    grant select (id, zaman, kullanici_id, kullanici_ad, kapsam) on public.gunluk to authenticated;
  else
    execute format('revoke select (%s) on public.urunler from authenticated', v_tum_urun);
    grant select on public.urunler to authenticated;
    execute format('revoke update (%s) on public.urunler from authenticated', v_tum_urun);
    grant update on public.urunler to authenticated;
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
                                         then jsonb_set(to_jsonb(c), '{veri}', public.mg_cop_veri_maskele(c.veri, a, s))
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
               then jsonb_set(to_jsonb(r) - 'silen_eposta', '{veri,veri}', public.mg_cop_veri_maskele(r.veri -> 'veri', a, s))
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
  ic boolean;     -- ürün kopyası `veri.veri` altında mı (istemcinin gerçek biçimi; bkz. mg_cop_veri_maskele)
begin
  if not public.mali_gizlilik_etkin('urunler') then return new; end if;
  if new.tur is distinct from 'urun' or jsonb_typeof(new.veri) <> 'object' then return new; end if;
  a := public.gorebilir('alis');
  s := public.gorebilir('satis');
  ic := jsonb_typeof(new.veri -> 'veri') = 'object';
  v := (case when ic then new.veri -> 'veri' else new.veri end) - 'gizliAlanlar';
  if a and s then
    new.veri := case when ic then jsonb_set(new.veri, '{veri}', v) else v end;
    return new;
  end if;

  if tg_op = 'UPDATE' and jsonb_typeof(old.veri) = 'object' then
    kaynak := case when jsonb_typeof(old.veri -> 'veri') = 'object' then old.veri -> 'veri' else old.veri end;
  else
    select to_jsonb(u) into satir from public.urunler u where u.id = v ->> 'id';
    if satir is null then satir := public.mg__son_arsiv(v ->> 'id'); end if;
    if satir is not null then
      kaynak := jsonb_build_object('alisFiyati', satir -> 'alis_fiyati', 'satisFiyati', satir -> 'satis_fiyati',
                                   'fiyatKurallari', satir -> 'fiyat_kurallari', 'ekFiyatlar', satir -> 'ek' -> 'ekFiyatlar',
                                   'fiyatGecmisi', satir -> 'ek' -> 'fiyatGecmisi');
    else
      kaynak := '{}'::jsonb;
    end if;
  end if;

  if not a then
    -- Değerden bağımsız (g7b3): sıfır / boş olmayan gizli değer HER ZAMAN ret; sıfır / boş yok sayılır, değer kaynaktan konur.
    if v ? 'alisFiyati' and coalesce(v ->> 'alisFiyati', '0') not in ('0', '') then
      raise exception 'KR167: çöp kopyası "%" — alış fiyatını görme yetkiniz yok. Kayıt yazılmadı.', new.baslik using errcode = 'KR167';
    end if;
    v := v - 'alisFiyati';
    if kaynak ? 'alisFiyati' and kaynak -> 'alisFiyati' <> 'null'::jsonb then v := v || jsonb_build_object('alisFiyati', kaynak -> 'alisFiyati'); end if;
  end if;
  if not s then
    -- Değerden bağımsız (g7b3): sıfır / boş olmayan gizli değer HER ZAMAN ret; sıfır / boş yok sayılır, değer kaynaktan konur.
    if v ? 'satisFiyati' and coalesce(v ->> 'satisFiyati', '0') not in ('0', '') then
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
  new.veri := case when ic then jsonb_set(new.veri, '{veri}', v) else v end;
  return new;
end $$;
drop trigger if exists a0_cop_fiyat_gizlilik on public.cop;
create trigger a0_cop_fiyat_gizlilik before insert or update on public.cop
  for each row execute function public.a0_cop_fiyat_gizlilik();

-- 7a) korumali_yaz KANCASI (16 Aralık, g7b3 eşitlik kâhini). M7-0a korumali_yaz bu işlevi (varsa) satırı kilitleyip okuduktan hemen sonra,
-- hiçbir karşılaştırmadan ÖNCE çağırır. Bayrak açık ve çağıran fiyatın bir yanını göremiyorsa:
--   · gizli TEKİL alan (alis_fiyati / satis_fiyati) `alanlar` ya da `beklenen` içinde sıfır / boş dışı bir değerle geçiyorsa → KR167,
--     DEĞERE BAKILMADAN (eskiden alan düzeyi kural güncel = beklenen karşılaştırmasını gizli değerle yapıyordu: doğru tahmin KR167,
--     yanlışı "çakışma, boş yanıt"). Sıfır / boş geçiyorsa alan istekten ÇIKARILIR (yok sayılır — form varsayılanı; sonucu gizli
--     değere bağlı olmasın). `degisen` listesinden de çıkar.
--   · LİSTE alanları (fiyat_kurallari; `ek` içindeki mg__ek_fiyat_dizileri — ek_yama / ek_beklenen) gizli TİPTE öğe taşıyorsa → KR167
--     (değerden bağımsız). Görünen tipteki öğeler serbesttir; gizli alt küme tetikleyicide eskisinden korunur.
--   · güncel hâl (`eski`) MASKELİ döner: çakışma karşılaştırması görünen alt kümeyle yapılır (kısmi izinli kullanıcının görünen
--     listesi de böylece kendi tabanıyla tutarlı karşılaştırılır).
-- Uygulamanın kendi yazması (036 `korunanAlanlariSuz`: gizli alan gönderilmez; sunucu maskeli veri verir) bu denetimlerin hiçbirine
-- takılmaz; etkisi yalnız uydurma ya da bayat istek. Görebilen, JWT'siz (sunucu içi) ve bayrak kapalıyken girdi AYNEN döner.
create or replace function public.mg__korumali_on(p_tablo text, p_satir jsonb, p_eski jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  a boolean;
  s boolean;
  v_al jsonb := case when jsonb_typeof(p_satir -> 'alanlar') = 'object' then p_satir -> 'alanlar' else '{}'::jsonb end;
  v_bek jsonb := case when jsonb_typeof(p_satir -> 'beklenen') = 'object' then p_satir -> 'beklenen' end;
  v_deg jsonb := case when jsonb_typeof(p_satir -> 'degisen') = 'array' then p_satir -> 'degisen' end;
  v_ad text := coalesce(p_eski ->> 'ad', p_satir -> 'alanlar' ->> 'ad', p_satir -> 'alanlar' ->> 'id', '?');
  v_tekil text;
  v_gor boolean;
  v_bolum jsonb;
  v_dizi text;
  v_yan boolean;
begin
  if p_tablo is distinct from 'urunler' or auth.jwt() is null or not public.mali_gizlilik_etkin('urunler') then
    return jsonb_build_object('satir', p_satir, 'eski', p_eski);
  end if;
  a := public.gorebilir('alis');
  s := public.gorebilir('satis');
  if a and s then return jsonb_build_object('satir', p_satir, 'eski', p_eski); end if;

  foreach v_tekil in array array['alis_fiyati', 'satis_fiyati'] loop
    v_gor := case when v_tekil = 'alis_fiyati' then a else s end;
    continue when v_gor;
    foreach v_bolum in array array[v_al, coalesce(v_bek, '{}'::jsonb)] loop
      if v_bolum ? v_tekil and coalesce(v_bolum ->> v_tekil, '0') not in ('0', '', '0.0', '0.00') then
        raise exception 'KR167: "%" — % fiyatını görme yetkiniz yok; değiştiremez ya da silemezsiniz. Kayıt yazılmadı.', v_ad,
          case when v_tekil = 'alis_fiyati' then 'alış' else 'satış' end using errcode = 'KR167';
      end if;
    end loop;
    v_al := v_al - v_tekil;
    if v_bek is not null then v_bek := v_bek - v_tekil; end if;
    if v_deg is not null then
      v_deg := coalesce((select jsonb_agg(x) from jsonb_array_elements(v_deg) x where x #>> '{}' <> v_tekil), '[]'::jsonb);
    end if;
  end loop;

  -- Listeler: gizli tipte öğe var mı (a görmüyorsa Alış öğeleri, s görmüyorsa Satış öğeleri).
  foreach v_yan in array array[true, false] loop
    continue when (v_yan and a) or (not v_yan and s);
    if public.mg_tip_suz(v_al -> 'fiyat_kurallari', v_yan) <> '[]'::jsonb
       or public.mg_tip_suz(coalesce(v_bek, '{}'::jsonb) -> 'fiyat_kurallari', v_yan) <> '[]'::jsonb then
      raise exception 'KR167: "%" — fiyat kuralları içindeki % fiyatları görme yetkiniz yok; bu değerleri gönderemezsiniz. Kayıt yazılmadı.', v_ad,
        case when v_yan then 'alış' else 'satış' end using errcode = 'KR167';
    end if;
    foreach v_dizi in array public.mg__ek_fiyat_dizileri() loop
      if public.mg_tip_suz(p_satir -> 'ek_yama' -> v_dizi, v_yan) <> '[]'::jsonb
         or public.mg_tip_suz(p_satir -> 'ek_beklenen' -> v_dizi, v_yan) <> '[]'::jsonb then
        raise exception 'KR167: "%" — ek.% içindeki % fiyatları görme yetkiniz yok; bu değerleri gönderemezsiniz. Kayıt yazılmadı.', v_ad, v_dizi,
          case when v_yan then 'alış' else 'satış' end using errcode = 'KR167';
      end if;
    end loop;
  end loop;

  p_satir := jsonb_set(p_satir, '{alanlar}', v_al);
  if v_bek is not null then p_satir := jsonb_set(p_satir, '{beklenen}', v_bek); end if;
  if v_deg is not null then p_satir := jsonb_set(p_satir, '{degisen}', v_deg); end if;
  return jsonb_build_object('satir', p_satir,
    'eski', case when p_eski is null then null else public.mg_urun_maskele(p_eski, a, s, 'satir') - 'gizli_alanlar' end);
end $$;
revoke all on function public.mg__korumali_on(text, jsonb, jsonb) from public, anon, authenticated;

-- 7) korumali_yaz → SECURITY DEFINER (gövde M7-0a'daki gibi; yalnız güvenlik özelliği ve giriş denetimi).
alter function public.korumali_yaz(text, jsonb) security definer;
revoke all on function public.korumali_yaz(text, jsonb) from public, anon;
grant execute on function public.korumali_yaz(text, jsonb) to authenticated;

commit;
