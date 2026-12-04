-- 162 — PASİF VARYANT ve KART YAPISI DEĞİŞİKLİĞİ (156 üstüne; 4 Aralık). YEREL HAZIRLIK — canlıya kurulum ayrı onay.
-- Kullanıcı kararı (4 Aralık, Sünger örneği: renksiz / boyut kartın 4 MM ve 8 MM varyantı PASİF, stok 0, yalnız 10'ar İPTAL edilmiş hareket;
-- "Ölçüsüz"e geçiş KR122 ile reddediliyordu çünkü 156 pasifleri de sayıyor):
--   "Pasif varyant ancak stok sıfır, geçerli hareket yok, açık rezervasyon ve verilmiş iş bağı yoksa yapı denetiminden çıkarılabilsin.
--    İptal edilmiş geçmiş silinmesin." · "Eski fişi geri alma / yeniden etkinleştirme veya varyantı açma yoluyla yeni kart yapısına aykırı
--    stok oluşamasın." · Pasife alma ile kart yapısı değişikliğinin eşzamanlılığı kapsansın.
-- UYARI (işletme): ör. Sünger ÖLÇÜSÜZ yapılınca 4 MM / 8 MM ayrımı artık kullanılamaz. Bu paket TEKNİK engeli kaldırır; o seçimin işletme
-- açısından doğru olduğunu göstermez. Pasif varyantlar ve iptal edilmiş hareketleri SİLİNMEZ, DEĞİŞMEZ; yalnız yapı denetiminde sayılmazlar.
--
-- Ne yapar:
--   1. hy_pasif_varyant_engeli(varyant): pasif varyantın yapı denetiminde SAYILMASI için neden (NULL = sayılmaz, "serbest"). Koşullar
--      (hepsi gerekli): varyant pasif · stoğu 0 (stk_stok yok ya da 0) · İPTAL EDİLMEMİŞ hareketi yok · AÇIK rezervasyonu yok · kartta
--      üretimde VERİLMİŞ / tamirde seçilmiş malzeme bağı yok.
--      - Rezervasyon: 156 hy_kart_kullanim_nedeni ile aynı "açık" tanımı (kalan > 0 ve üretimi duruyor / numarasız; numara biçim farkı
--        güvenli yöne). Varyanta bağlama KİMLİKLE: rezervasyonun renk_id / olcu_id'si DOLU ve varyantınkinden FARKLIYSA o varyanta ait
--        değildir; kimlik boşsa ait OLABİLİR → sayılır (ad okunmaz, tahmin yok).
--      - Verilen malzeme renk / boyu ADLA tutuyor (anahtar "hammaddeId|renk|boy") → varyanta bağlanamaz: kartta böyle bir bağ varsa HİÇBİR
--        pasif varyant serbest değildir (güvenli yön).
--   2. hy_kart_koru (156'nın yerine, aynı davranış + 1): KR122 sayımı serbest pasif varyantları atlar; ileti uymayan varyantlardan kaçının
--      pasif olduğunu ve atlanmayan pasifin nedenini söyler.
--   3. hy_varyant_koru (156'nın yerine): tetikleyici `aktif` sütununu da izler — pasif varyantı ETKİNLEŞTİRMEK (stk_varyant_ac, stk_yaz
--      varyantAc, elle UPDATE) kartın BUGÜNKÜ yapısına uymuyorsa KR120. Pasife almak ve min stok değiştirmek denetlenmez.
--   4. hy_hareket_koru (YENİ, stk_hareket): GEÇERLİ hale gelen hareket — yeni satır, iptali kaldırılan satır (stk_yaz aynı satırı yeniden
--      gönderince iptal = false yapar: eski fişi geri alma / yeniden etkinleştirme), varyantı değişen satır — varyantı kartın bugünkü
--      yapısına uymuyorsa KR126. Zaten geçerli satırın miktar / açıklama düzeltmesi ve iptali denetlenmez.
--   5. EŞZAMANLILIK: 3 ve 4 kartın satırını FOR SHARE ile okur; yapı değişikliği (hy_kart_kullanim_degistir) kartı FOR UPDATE kilitler.
--      Hangisi önce kilidi alırsa öteki bekler ve SON durumu görür: önce yapı değişirse etkinleştirme / hareket yeni yapıya göre reddedilir;
--      önce hareket / etkinleştirme işlenirse yapı değişikliği onu görür (varyant artık serbest değil → KR122). Pasife alma kilit almaz:
--      yalnız serbestliği ARTTIRIR; yapı değişikliği o işlem bitmeden pasifi görmezse varyantı ETKİN sayar (KR122, güvenli yön).
--   6. hy_pasif_varyantlar(kart): istemcinin kartta gösterdiği liste — her pasif varyant: kimlik, renk / ölçü adı ve türü, iptal edilmiş
--      hareket sayısı, engel (NULL = serbest). Salt okur.
--   7. hy_surum() → 3.
-- Yönetim bağlantısı (SQL Editor, auth.jwt() boş) 156 gibi denetlenmez.
--   8. 156 YENİDEN KURULUM KİLİDİ: 162'den sonra 156 (eski kopyası dahil) yeniden çalıştırılamaz, 156 geri alma dosyası çalışamaz —
--      ikisi de tek işlem olarak HİÇBİR ŞEY değiştirmeden reddedilir (ayrıntı aşağıda, sınama GK1–GK9).
-- KURULUM SIRASI: 156'dan SONRA.
-- Tekrar çalıştırılabilir. Geri alma: 162-pasif-varyant-yapi-geri-al.sql (yalnız KR122'yi 156'daki katı hâline döndürür; 3 ve 4 kalır —
-- gerekçesi o dosyada).
begin;

do $$
begin
  if to_regproc('public.hy_surum') is null or public.hy_surum() < 2 or to_regproc('public.hy_varyant_uygun') is null then
    raise exception '162: önkoşul yok — 156 (hammadde renk / ölçü kullanımı, sürüm 2) kurulu olmalı; hiçbir şey değişmedi';
  end if;
end $$;

-- 156 YENİDEN KURULUM KİLİDİ. 156 162'den sonra yeniden çalıştırılırsa hy_varyant_koru'yu `aktif`siz kurar, hy_surum'u 2 yapar: pasif
-- varyantı yeni yapıya aykırıyken etkinleştirme koruması düşer. Depodaki 156 bunu artık kendisi reddeder; ama önceden indirilmiş / elde
-- kalmış ESKİ 156 kopyası bu denetimi taşımaz. Bu yüzden veritabanı da reddeder:
--   a) hy_varyant_uygun'un dönüş türü `hy_neden` (text üstüne alan türü; davranış aynı). Eski 156'daki
--      "create or replace function public.hy_varyant_uygun(...) returns text" PostgreSQL'de "dönüş türü değiştirilemez" hatası verir;
--      156 tek işlem (begin … commit) olduğundan HİÇBİR ŞEY değişmez (o satırdan önceki adımlar da geri döner).
--   b) hy_paket_kilidi görünümü hy_surum'a, hy_varyant_uygun'a ve kartın iki alanına BAĞLI: eski 156 GERİ ALMA dosyasındaki
--      "drop function hy_surum()" bağımlı nesne yüzünden reddedilir (162 kuruluyken 156'yı kaldırmak hareket korumasını bozardı) — o dosya
--      da tek işlem, hiçbir şey değişmez.
--   c) İŞLEM DIŞI (satır satır) çalıştırmaya karşı: etkinleştirme koruması ayrıca hy_varyant_etkin_koru tetikleyicisinde (156 bu adı bilmez),
--      hareket koruması hy_hareket_koru'da; hy_varyant_uygun değiştirilemez, sütunlar düşürülemez. SINIR: o kipte eski 156'nın başarılı
--      satırları 156'nın KENDİ nesnelerini eski hâline çevirebilir (KR122 yeniden katı → güvenli yön; hy_surum 2 → istemci pasifleri "engel"
--      gösterir); eski 156 GERİ ALMA satır satır çalıştırılırsa 156'nın kart / reçete tetikleyicilerini ve hy_kart_kullanim_degistir'i
--      kaldırır (156 koruması düşer; 162'nin etkinleştirme / hareket korumaları ve kartların alanları KALIR). Sınama GK12–GK13.
-- Kilit 162 geri alındığında da KALIR (162'nin etkinleştirme / hareket korumaları da kalıyor). Bilerek kaldırmak: geri alma dosyasında
-- "TAM KALDIRMA".
do $$
begin
  if to_regtype('public.hy_neden') is null then
    create domain public.hy_neden as text;
  end if;
  -- İlk kurulumda işlev text döndürür: dönüş türü yerinde değiştirilemediği için düşürülüp aynı gövdeyle yeniden kurulur. Çağıranlar
  -- (156/162 tetikleyicileri, plpgsql) adla çağırır, bağımlılık kaydı yok; aynı işlemde yeniden kurulduğu için arada çağrı düşmez.
  if exists (select 1 from pg_proc where oid = to_regprocedure('public.hy_varyant_uygun(text, text, text, text)') and prorettype = 'text'::regtype) then
    drop function public.hy_varyant_uygun(text, text, text, text);
  end if;
end $$;
comment on domain public.hy_neden is '162: hy_varyant_uygun dönüş türü — eski 156 kopyasının 162 korumalarını düşürmesini engeller (bkz. 162 dosyası)';

-- Gövde 156-hammadde-renk-olcu-uygula.sql'deki ile birebir aynı; yalnız dönüş türü hy_neden. (Yeniden çalıştırmada işlev zaten hy_neden
-- döndürür: create or replace ile güncellenir.)
create or replace function public.hy_varyant_uygun(p_renk text, p_olcu text, p_rk text, p_ok text) returns public.hy_neden
language plpgsql stable security definer set search_path = public as $$
declare o_ad text; o_tur text;
begin
  if p_rk = 'renksiz' and p_renk is not null then return 'kart RENKSİZ, varyant bir renk kaydına bağlı'; end if;
  if p_rk = 'renkli' then
    if p_renk is null then return 'kart RENKLİ, varyantın renk kaydı yok'; end if;
    if not exists (select 1 from public.stk_renk where id = p_renk) then return 'kart RENKLİ, varyantın renk kaydı bulunamadı'; end if;
  end if;
  if p_ok = 'olcusuz' and p_olcu is not null then return 'kart ÖLÇÜSÜZ, varyant bir ölçü kaydına bağlı'; end if;
  if p_ok in ('beden', 'boyut') then
    if p_olcu is null then return 'kart ' || upper(p_ok) || ' kullanıyor, varyantın ölçü kaydı yok'; end if;
    select ad, tur into o_ad, o_tur from public.stk_olcu where id = p_olcu;
    if not found then return 'kart ' || upper(p_ok) || ' kullanıyor, varyantın ölçü kaydı bulunamadı'; end if;
    if lower(coalesce(o_tur, '')) <> p_ok then return 'kart ' || upper(p_ok) || ' kullanıyor, varyantın ölçüsü "' || coalesce(o_ad, '?') || '" ' || coalesce(o_tur, 'türsüz'); end if;
  end if;
  return null;
end $$;

-- Görünüm kartın iki alanını da okur: eski 156 geri alma kopyası işlem dışında satır satır çalıştırılsa bile "drop column renk_kullanimi /
-- olcu_kullanimi" bağımlı nesne yüzünden düşer (kullanıcının seçimleri silinmez; 162 tetikleyicileri o sütunları okuyor).
create or replace view public.hy_paket_kilidi as
  select public.hy_surum() as surum, public.hy_varyant_uygun(null, null, null, null) as ornek,
         (select count(*) from public.urunler u where u.renk_kullanimi is not null or u.olcu_kullanimi is not null) as belirlenmis_kart;
comment on view public.hy_paket_kilidi is '162: bağımlılık kilidi — eski 156 geri alma kopyası hy_surum / hy_varyant_uygun düşüremesin; veri tutmaz';
revoke all on public.hy_paket_kilidi from public, anon, authenticated;

-- Rezervasyon "açık" mı (156 hy_kart_kullanim_nedeni ile aynı tanım; tek yerde).
create or replace function public.hy_rezervasyon_acik(p_miktar numeric, p_tuketilen numeric, p_uretim_no text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(p_miktar, 0) - coalesce(p_tuketilen, 0) > 0
     and (nullif(btrim(coalesce(p_uretim_no, '')), '') is null
          or exists (select 1 from public.uretim ur
                      where ur.siparis_no::text = p_uretim_no
                         or lower(regexp_replace(btrim(ur.siparis_no::text), '^0+', '')) = lower(regexp_replace(btrim(p_uretim_no), '^0+', ''))
                         or ur.id::text = btrim(p_uretim_no)))
$$;

-- Pasif varyantın yapı denetiminde SAYILMA nedeni; NULL = sayılmaz (serbest).
create or replace function public.hy_pasif_varyant_engeli(p_varyant text) returns text
language plpgsql stable security definer set search_path = public as $$
declare v record; m numeric; n int;
begin
  select id, urun_id, renk_id, olcu_id, aktif into v from public.stk_varyant where id = p_varyant;
  if not found then return 'varyant bulunamadı'; end if;
  if v.aktif then return 'varyant etkin'; end if;
  select miktar into m from public.stk_stok where varyant_id = v.id;
  if coalesce(m, 0) <> 0 then return 'stoğu var (' || m::text || ')'; end if;
  select count(*) into n from public.stk_hareket where varyant_id = v.id and not iptal;
  if n > 0 then return n::text || ' geçerli stok hareketi var'; end if;
  if exists (select 1 from public.stok_rezervasyonlari s
              where s.urun_id = v.urun_id
                and public.hy_rezervasyon_acik(s.miktar, s.tuketilen, s.uretim_no::text)
                and not (s.renk_id is not null and s.renk_id is distinct from v.renk_id)
                and not (s.olcu_id is not null and s.olcu_id is distinct from v.olcu_id)) then
    return 'açık stok rezervasyonu var (ya da renk / ölçü kimliği boş, bu varyanta ait olabilir)';
  end if;
  if exists (select 1 from public.uretim_atamalari a,
                    jsonb_each(case when jsonb_typeof(a.ek -> 'verilenHammaddeler') = 'object' then a.ek -> 'verilenHammaddeler' else '{}'::jsonb end) kv
              where split_part(kv.key, '|', 1) = v.urun_id or kv.value ->> 'urunId' = v.urun_id)
     or exists (select 1 from public.uretim_atamalari a where jsonb_typeof(a.tamir_hammaddeler) = 'array' and a.tamir_hammaddeler ? v.urun_id) then
    return 'kartın üretimde verilmiş / tamirde seçilmiş malzeme bağı var (renk / boy adla tutulduğu için varyanta ayrılamıyor)';
  end if;
  return null;
end $$;

-- 2. Kart yapısı (156 hy_kart_koru; değişen yalnız KR122 sayımı ve iletisi).
create or replace function public.hy_kart_koru() returns trigger
language plpgsql security definer set search_path = public as $$
declare neden text; n int; n_pasif int; ornek text; pasif_engel text;
begin
  if coalesce(new.kategori, '') = 'Mamul' then new.renk_kullanimi := null; new.olcu_kullanimi := null; return new; end if;
  if auth.jwt() is null then return new; end if;
  if tg_op = 'INSERT' then return new; end if;
  if coalesce(current_setting('hy.kart_degistir', true), '') is distinct from new.id then
    new.renk_kullanimi := old.renk_kullanimi; new.olcu_kullanimi := old.olcu_kullanimi;
    return new;
  end if;
  if new.renk_kullanimi is not distinct from old.renk_kullanimi and new.olcu_kullanimi is not distinct from old.olcu_kullanimi then return new; end if;
  if (old.renk_kullanimi is not null and new.renk_kullanimi is distinct from old.renk_kullanimi)
     or (old.olcu_kullanimi is not null and new.olcu_kullanimi is distinct from old.olcu_kullanimi) then
    neden := public.hy_kart_kullanim_nedeni(new.id);
    if neden is not null then
      raise exception 'KR121: "%" hammaddesi kullanılmış (%) — renk / ölçü kullanımı artık değiştirilemez. Hiçbir şey kaydedilmedi.', new.ad, neden using errcode = 'KR121';
    end if;
  end if;
  -- Yeni yapı mevcut varyantlara uymalı: ETKİN olanların hepsi + SERBEST OLMAYAN pasifler (162). Serbest pasif (stok 0, geçerli hareket,
  -- açık rezervasyon, verilen malzeme bağı yok) sayılmaz; onu yeniden etkinleştirmek / ona hareket yazmak 3 ve 4 ile kapalı.
  select count(*), count(*) filter (where not u.aktif), min(u.neden), min(u.engel)
    into n, n_pasif, ornek, pasif_engel
    from (select v.aktif, public.hy_varyant_uygun(v.renk_id, v.olcu_id, new.renk_kullanimi, new.olcu_kullanimi) as neden,
                 case when v.aktif then null else public.hy_pasif_varyant_engeli(v.id) end as engel
            from public.stk_varyant v where v.urun_id = new.id) u
   where u.neden is not null and (u.aktif or u.engel is not null);
  if n > 0 then
    raise exception 'KR122: "%" hammaddesinin % varyantı (% pasif) seçilen renk / ölçü kullanımına uymuyor (ör. %)% — önce varyantları düzeltin. Hiçbir şey kaydedilmedi.',
      new.ad, n, n_pasif, ornek, case when n_pasif > 0 then '; pasif varyant sayılıyor çünkü: ' || pasif_engel else '' end using errcode = 'KR122';
  end if;
  return new;
end $$;

-- 3. Varyant: açılış / renk-ölçü değişikliği (156) + pasiften ETKİNE geçiş (162).
create or replace function public.hy_varyant_koru() returns trigger
language plpgsql security definer set search_path = public as $$
declare k_kat text; k_ad text; k_rk text; k_ok text; neden text;
begin
  if auth.jwt() is null then return new; end if;
  if tg_op = 'UPDATE' and new.urun_id is not distinct from old.urun_id and new.renk_id is not distinct from old.renk_id
     and new.olcu_id is not distinct from old.olcu_id and not (new.aktif and not old.aktif) then
    return new;   -- pasife alma / min stok / zaten etkin: yapı denetimi gerekmez
  end if;
  -- FOR SHARE: kartın yapısı aynı anda hy_kart_kullanim_degistir ile değişiyorsa onun bitmesini bekler ve SON değeri okur.
  select kategori, ad, renk_kullanimi, olcu_kullanimi into k_kat, k_ad, k_rk, k_ok from public.urunler where id = new.urun_id for share;
  if not found or coalesce(k_kat, '') = 'Mamul' or (k_rk is null and k_ok is null) then return new; end if;
  neden := public.hy_varyant_uygun(new.renk_id, new.olcu_id, k_rk, k_ok);
  if neden is not null then
    if tg_op = 'UPDATE' and new.aktif and not old.aktif and new.renk_id is not distinct from old.renk_id and new.olcu_id is not distinct from old.olcu_id then
      raise exception 'KR120: "%" hammaddesinde bu pasif varyant yeniden etkinleştirilemez — %. Kartın renk / ölçü kullanımı değişmiş. Hiçbir şey kaydedilmedi.', k_ad, neden using errcode = 'KR120';
    end if;
    raise exception 'KR120: "%" hammaddesinde bu varyant açılamaz — %. Hiçbir şey kaydedilmedi.', k_ad, neden using errcode = 'KR120';
  end if;
  return new;
end $$;
drop trigger if exists hy_varyant_koru on public.stk_varyant;
create trigger hy_varyant_koru before insert or update of urun_id, renk_id, olcu_id, aktif on public.stk_varyant
  for each row execute function public.hy_varyant_koru();

-- ETKİNLEŞTİRME KORUMASI AYRI TETİKLEYİCİDE de (156'nın bilmediği ad). Neden: eski bir 156 kopyası işlem DIŞINDA, satır satır çalıştırılırsa
-- (SQL Editor'da parça seçip çalıştırma, begin / commit'i silinmiş kopya) hy_varyant_uygun satırı reddedilir ama sonraki satırlar tek tek
-- işlenir ve hy_varyant_koru'yu `aktif`siz yeniden kurar (yerel sınamada görüldü: etkinleştirme geçti). 156 bu adı hiç anmadığı için bu
-- tetikleyici her durumda KALIR. Yalnız pasif → etkin geçişine bakar; hy_varyant_koru ile aynı kural, aynı ileti (ikisi birden çalışırsa
-- ilk reddeden durdurur, sonuç aynı).
create or replace function public.hy_varyant_etkin_koru() returns trigger
language plpgsql security definer set search_path = public as $$
declare k_kat text; k_ad text; k_rk text; k_ok text; neden text;
begin
  if auth.jwt() is null then return new; end if;
  if not (new.aktif and not old.aktif) then return new; end if;
  select kategori, ad, renk_kullanimi, olcu_kullanimi into k_kat, k_ad, k_rk, k_ok from public.urunler where id = new.urun_id for share;
  if not found or coalesce(k_kat, '') = 'Mamul' or (k_rk is null and k_ok is null) then return new; end if;
  neden := public.hy_varyant_uygun(new.renk_id, new.olcu_id, k_rk, k_ok);
  if neden is not null then
    raise exception 'KR120: "%" hammaddesinde bu pasif varyant yeniden etkinleştirilemez — %. Kartın renk / ölçü kullanımı değişmiş. Hiçbir şey kaydedilmedi.', k_ad, neden using errcode = 'KR120';
  end if;
  return new;
end $$;
drop trigger if exists hy_varyant_etkin_koru on public.stk_varyant;
create trigger hy_varyant_etkin_koru before update of aktif on public.stk_varyant
  for each row execute function public.hy_varyant_etkin_koru();

-- 4. Hareket: GEÇERLİ hale gelen satırın varyantı kartın bugünkü yapısına uymalı.
create or replace function public.hy_hareket_koru() returns trigger
language plpgsql security definer set search_path = public as $$
declare v record; k_kat text; k_ad text; k_rk text; k_ok text; neden text;
begin
  if auth.jwt() is null or new.iptal then return new; end if;
  if tg_op = 'UPDATE' and not old.iptal and new.varyant_id is not distinct from old.varyant_id then return new; end if;
  select urun_id, renk_id, olcu_id into v from public.stk_varyant where id = new.varyant_id;
  if not found then return new; end if;   -- varyant bütünlüğü başka katmanın işi
  select kategori, ad, renk_kullanimi, olcu_kullanimi into k_kat, k_ad, k_rk, k_ok from public.urunler where id = v.urun_id for share;
  if not found or coalesce(k_kat, '') = 'Mamul' or (k_rk is null and k_ok is null) then return new; end if;
  neden := public.hy_varyant_uygun(v.renk_id, v.olcu_id, k_rk, k_ok);
  if neden is not null then
    raise exception 'KR126: "%" hammaddesinde bu varyanta stok hareketi yazılamaz — %. Kartın renk / ölçü kullanımı değişmiş; eski fiş geri alınamaz / yeniden etkinleştirilemez. Hiçbir şey kaydedilmedi.',
      k_ad, neden using errcode = 'KR126';
  end if;
  return new;
end $$;
drop trigger if exists hy_hareket_koru on public.stk_hareket;
create trigger hy_hareket_koru before insert or update of iptal, varyant_id on public.stk_hareket
  for each row execute function public.hy_hareket_koru();

-- 6. İstemci için liste (salt okur).
create or replace function public.hy_pasif_varyantlar(p_urun text) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'varyantId', v.id, 'renkId', v.renk_id, 'olcuId', v.olcu_id, 'renk', r.ad, 'olcu', o.ad, 'olcuTur', o.tur,
           'iptalHareket', (select count(*) from public.stk_hareket h where h.varyant_id = v.id and h.iptal),
           'engel', public.hy_pasif_varyant_engeli(v.id)) order by o.ad, r.ad, v.id), '[]'::jsonb)
    from public.stk_varyant v left join public.stk_renk r on r.id = v.renk_id left join public.stk_olcu o on o.id = v.olcu_id
   where v.urun_id = p_urun and not v.aktif
$$;

create or replace function public.hy_surum() returns int language sql stable as $$ select 3 $$;

revoke all on function public.hy_varyant_uygun(text, text, text, text) from public, anon;
grant execute on function public.hy_varyant_uygun(text, text, text, text) to authenticated;
revoke all on function public.hy_surum(), public.hy_rezervasyon_acik(numeric, numeric, text), public.hy_pasif_varyant_engeli(text),
  public.hy_pasif_varyantlar(text) from public, anon;
grant execute on function public.hy_surum(), public.hy_rezervasyon_acik(numeric, numeric, text), public.hy_pasif_varyant_engeli(text),
  public.hy_pasif_varyantlar(text) to authenticated;

commit;
