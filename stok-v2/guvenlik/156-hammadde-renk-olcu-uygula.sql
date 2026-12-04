-- 156 — HAMMADDE RENK / ÖLÇÜ KULLANIMI: SUNUCU PAKETİ (4 Aralık, 2. sürüm; tasarım 155). YEREL HAZIRLIK — canlıya kurulum ayrı onay.
-- Kullanıcı kararları (4 Aralık): "Hammadde baştan belirlensin, renk beden kullanımını onaylıyorum" · kilit: "kullanılmadıysa
-- düzeltilebilir" · ölçü: "her kart tek tür" (Ölçüsüz / Beden / Boyut).
-- 2. sürüm (kullanıcı, 4 Aralık): "'Standart' adına göre yasak koyma. Gerçek renk/ölçü kaydı ile renksiz/ölçüsüz durumunu kimlik ve kart
-- yapısıyla ayır. Ad değişikliği davranışı değiştirmesin." · kullanım kilidine üretimde verilen malzeme ve sipariş ambalaj tercihleri ·
-- "eski dolu değeri geri göndermesiyle yeni yapıyı değiştiremesin" · "yalnız miktar değişince korunacak eski satırları, yeni veya
-- malzemesi değişmiş satırlardan kesin ayır".
-- Ne yapar:
--   1. urunler.renk_kullanimi ('renkli' | 'renksiz') ve urunler.olcu_kullanimi ('olcusuz' | 'beden' | 'boyut'). NULL = belirlenmemiş
--      (eski kart): bugünkü davranış AYNEN sürer. Hiçbir karta değer YAZILMAZ (otomatik sınıflama yok).
--   2. Kurallar KİMLİK + KART YAPISIYLA: renkli = renk kaydı kimliği dolu (kaydın ADI ne olursa olsun — adı "Standart" olan gerçek kayıt da
--      gerçek renktir); renksiz = renk kimliği YOK. Ölçü aynı mantıkla + kaydın türü (Beden / Boyut). Kaydın adı hiçbir kararda okunmaz;
--      ad değiştirmek bu paketin kararını değiştirmez (sınama A bölümü).
--   3. stk_varyant tetikleyicisi (hy_varyant_koru): alanı dolu hammaddede kartın yapısına aykırı varyant açılmaz / değiştirilmez (KR120).
--   4. Alanın DEĞİŞMESİ YALNIZ hy_kart_kullanim_degistir() işleviyle: istemci bildiği ESKİ değerleri gönderir, sunucudakiyle tutmazsa
--      KR124 (bayat cihaz). Olağan tablo yazması (UPDATE / toplu yazma) var olan kartta bu iki alanı HİÇ değiştiremez — gönderilen değer
--      ne olursa olsun (boş, eski dolu değer, başka değer) sunucudaki değer kalır; yazmanın öteki alanları kaydedilir. Böylece eski
--      değeri tutan cihaz kartın yeni yapısını geri çeviremez. Yeni kart (INSERT) değerleriyle açılır.
--      İşlevde: değer → başka değer yalnız kart hiç kullanılmamışsa (KR121); yeni yapı mevcut BÜTÜN varyantlara uymalı (KR122);
--      değer → boş, mamul, olmayan kart: KR125.
--   5. "Kullanılmış" (hy_kart_kullanim_nedeni): iptal edilmemiş stok hareketi · stok rezervasyonu · herhangi bir reçetede hammadde ·
--      üretim işinde VERİLEN malzeme (uretim_atamalari.ek.verilenHammaddeler) ya da tamirde yeniden çıkacak hammadde
--      (uretim_atamalari.tamir_hammaddeler) · sipariş / sipariş kalemi / üretim AMBALAJ tercihinde kartın kimliği.
--   6. Reçete (rct_recete_koru_hy — ad sırası R17'nin rct_recete_koru'sundan SONRA): KORUNAN satır = kimliği dolu, eski ve yeni reçetede
--      o kimlikle TAM BİR satır var ve miktar dışında HER ALANI aynı. Öteki her satır (yeni, kimliksiz, kimliği yinelenen, hammaddesi /
--      rengi / ölçüsü / prosesi / mamul tarafı değişen) hammaddenin alanı doluysa kartın yapısına uymalı (KR123).
-- Yönetim bağlantısı (SQL Editor, auth.jwt() boş) denetlenmez — R17 ve öteki paketlerle aynı elle düzeltme yolu.
-- Tekrar çalıştırılabilir (create or replace / if not exists). Geri alma: 156-hammadde-renk-olcu-geri-al.sql.
begin;

do $$
begin
  if to_regproc('public.stk_yer_tutucu_mu') is null or to_regproc('public.rct_satir_denetle') is null
     or not exists (select 1 from pg_trigger where tgname = 'rct_recete_koru' and tgrelid = 'public.urunler'::regclass) then
    raise exception '156: önkoşul yok — Paket Y (stk_yer_tutucu_mu) ve Paket R (rct_recete_koru) kurulu olmalı; hiçbir şey değişmedi';
  end if;
end $$;
-- 162 (pasif varyant, sürüm 3) kuruluysa 156 YENİDEN ÇALIŞTIRILAMAZ: hy_varyant_koru'yu `aktif`siz kurar ve hy_surum'u 2'ye indirirdi —
-- 162'nin "pasif varyant yeni yapıya aykırıyken etkinleştirilemez" koruması sessizce düşerdi. hy_surum ÇAĞRILMAZ (ilk kurulumda yok);
-- 162'nin bıraktığı iki iz kataloğdan okunur. Bu denetimden ÖNCEKİ 156 kopyaları için ayrıca veritabanı kilidi var (162: hy_neden).
do $$
begin
  if to_regproc('public.hy_pasif_varyant_engeli') is not null
     or exists (select 1 from pg_proc where oid = to_regprocedure('public.hy_varyant_uygun(text, text, text, text)')
                                        and prorettype <> 'text'::regtype) then
    raise exception '156: daha yeni paket (162, pasif varyant) kurulu — 156 yeniden çalıştırılamaz (162''nin etkinleştirme korumasını düşürürdü); hiçbir şey değişmedi. 156''nın işlevleri 162 ile birlikte güncel; 162 dosyası yeniden çalıştırılabilir.';
  end if;
end $$;

alter table public.urunler add column if not exists renk_kullanimi text;
alter table public.urunler add column if not exists olcu_kullanimi text;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'urunler_renk_kullanimi_kontrol') then
    alter table public.urunler add constraint urunler_renk_kullanimi_kontrol check (renk_kullanimi in ('renkli', 'renksiz'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'urunler_olcu_kullanimi_kontrol') then
    alter table public.urunler add constraint urunler_olcu_kullanimi_kontrol check (olcu_kullanimi in ('olcusuz', 'beden', 'boyut'));
  end if;
end $$;
comment on column public.urunler.renk_kullanimi is '155: hammaddenin renk kullanımı (renkli / renksiz); NULL = belirlenmemiş eski kart';
comment on column public.urunler.olcu_kullanimi is '155: hammaddenin ölçü kullanımı (olcusuz / beden / boyut); NULL = belirlenmemiş eski kart';

-- Bir varyantın (renk kaydı kimliği, ölçü kaydı kimliği) kartın yapısına uyup uymadığı. Uyuyorsa NULL, uymuyorsa kısa neden.
-- YALNIZ kimlik ve kaydın TÜRÜ okunur; kaydın adı karar vermez (ad iletide yalnız bilgi için).
create or replace function public.hy_varyant_uygun(p_renk text, p_olcu text, p_rk text, p_ok text) returns text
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

create or replace function public.hy_varyant_koru() returns trigger
language plpgsql security definer set search_path = public as $$
declare k_kat text; k_ad text; k_rk text; k_ok text; neden text;
begin
  if auth.jwt() is null then return new; end if;
  -- FOR SHARE: kartın alanı aynı anda hy_kart_kullanim_degistir ile değişiyorsa onun bitmesini bekler ve SON değeri okur — yoksa eski
  -- yapıya uyan varyant, yeni yapının "bütün varyantlar uyuyor" denetimini aynı anda atlatabilirdi.
  select kategori, ad, renk_kullanimi, olcu_kullanimi into k_kat, k_ad, k_rk, k_ok from public.urunler where id = new.urun_id for share;
  if not found or coalesce(k_kat, '') = 'Mamul' or (k_rk is null and k_ok is null) then return new; end if;
  neden := public.hy_varyant_uygun(new.renk_id, new.olcu_id, k_rk, k_ok);
  if neden is not null then
    raise exception 'KR120: "%" hammaddesinde bu varyant açılamaz — %. Hiçbir şey kaydedilmedi.', k_ad, neden using errcode = 'KR120';
  end if;
  return new;
end $$;
drop trigger if exists hy_varyant_koru on public.stk_varyant;
create trigger hy_varyant_koru before insert or update of urun_id, renk_id, olcu_id on public.stk_varyant
  for each row execute function public.hy_varyant_koru();

-- Kart neden "kullanılmış"? NULL = hiç kullanılmamış. İlk bulunan nedeni döner (ileti için); hepsi aynı ağırlıkta kilitler.
create or replace function public.hy_kart_kullanim_nedeni(p_urun text) returns text
language sql stable security definer set search_path = public as $$
  select case
    when exists (select 1 from public.stk_hareket h where h.urun_id = p_urun and not h.iptal) then 'stok hareketi var'
    -- REZERVASYON (4 Aralık, 158 canlı: 25 satırın 25'i yetim): yalnız GERÇEKTEN BEKLEYEN ihtiyaç kilitler — kalan > 0 ve bağlı
    -- üretim duruyor (ya da üretim numarası yok). Uygulamanın kendi görünümüyle aynı kural (020 gecerliRezervasyonlar: üretimi
    -- listede olmayan rezervasyon kapanmış sayılır). Yetim / tamamen tüketilmiş satır kartı kilitlemez; tüketildiyse stok hareketi
    -- zaten ilk koşulda kilitler.
    when exists (select 1 from public.stok_rezervasyonlari s where s.urun_id = p_urun
                  and coalesce(s.miktar, 0) - coalesce(s.tuketilen, 0) > 0
                  and (nullif(btrim(coalesce(s.uretim_no, '')), '') is null
                       or exists (select 1 from public.uretim ur
                                  where ur.siparis_no::text = s.uretim_no::text
                                     -- BELİRSİZ BAĞ GÜVENLİ YÖNE (4 Aralık, kullanıcı: "boşluklu numarayı uygulama da yetim sayıyor diye güvenli
                                     -- kabul etmeyelim"): numara birebir tutmasa da boşluk / büyük-küçük harf / baştaki sıfırlar atılınca
                                     -- tutuyorsa ya da üretimin KİMLİĞİNE eşitse rezervasyon bağlı SAYILIR ve kartı kilitler. Yalnız hiçbir
                                     -- biçimde üretime bağlanamayan satır yetimdir. Liste: 158 bölüm 4 (otomatik eşleştirme / temizlik yok).
                                     or lower(regexp_replace(btrim(ur.siparis_no::text), '^0+', '')) = lower(regexp_replace(btrim(s.uretim_no::text), '^0+', ''))
                                     or ur.id::text = btrim(s.uretim_no::text)))) then 'stok rezervasyonu var'
    when exists (select 1 from public.urunler u, jsonb_array_elements(case when jsonb_typeof(u.recete) = 'array' then u.recete else '[]'::jsonb end) x
                  where x ->> 'hammaddeUrunId' = p_urun) then 'bir reçetede hammadde'
    -- Üretim işinde ELLE VERİLEN malzeme: anahtar "hammaddeId|renk|boy", değerde urunId. Tamamlanmış işler de sayılır (açık işin
    -- üst kümesi; tamamlanan işin hareketi zaten ilk koşula takılır).
    when exists (select 1 from public.uretim_atamalari a,
                        jsonb_each(case when jsonb_typeof(a.ek -> 'verilenHammaddeler') = 'object' then a.ek -> 'verilenHammaddeler' else '{}'::jsonb end) kv
                  where split_part(kv.key, '|', 1) = p_urun or kv.value ->> 'urunId' = p_urun) then 'üretimde verilen malzeme'
    when exists (select 1 from public.uretim_atamalari a
                  where jsonb_typeof(a.tamir_hammaddeler) = 'array' and a.tamir_hammaddeler ? p_urun) then 'tamir işinde seçilen hammadde'
    -- AMBALAJ TERCİHİ: bugün { renk } / { kutusuz } (kart kimliği yok — kart reçeteden gelir, o da yukarıda sayılır); eski kayıtta
    -- { urunId }. Sipariş genelinde Kutu / Pelur / Koli ayrı seçimi gelince biçim iç içe olabilir: bu yüzden ambalaj kaydının HERHANGİ bir
    -- derinliğinde kartın kimliği (JSON metni olarak tırnaklı) aranır (biçim değişince kilit sessizce boşa düşmesin; SQL Editor kuralı gereği
    -- jsonpath değil — dosyada işlev gövdesi sınırı dışında dolar işareti yok).
    when exists (select 1 from public.siparisler s where strpos(s.ambalaj::text, to_jsonb(p_urun)::text) > 0)
      or exists (select 1 from public.siparis_kalemleri k where strpos(k.ambalaj::text, to_jsonb(p_urun)::text) > 0)
      or exists (select 1 from public.uretim u where strpos(u.ambalaj::text, to_jsonb(p_urun)::text) > 0)
      then 'sipariş / üretim ambalaj tercihinde'
  end
$$;

-- Olağan tablo yazması: alan YALNIZ yeni kartta (INSERT) verilir; var olan kartta gönderilen değer yok sayılır. Değişiklik yalnız
-- hy_kart_kullanim_degistir() içinden (işlem içi işaret hy.kart_degistir = kart kimliği) geçer.
create or replace function public.hy_kart_koru() returns trigger
language plpgsql security definer set search_path = public as $$
declare n int; ornek text; neden text;
begin
  -- Mamul kapsam dışı: alanlar boş tutulur (her zaman renkli + beden; mevcut kurallar).
  if coalesce(new.kategori, '') = 'Mamul' then new.renk_kullanimi := null; new.olcu_kullanimi := null; return new; end if;
  if auth.jwt() is null then return new; end if;
  -- Yeni kart: varyantı yok, her değer serbest. Toplu yazma (insert … on conflict) var olan satırda INSERT tetikleyicisinden sonra
  -- UPDATE tetikleyicisine de girer: asıl koruma UPDATE'te.
  if tg_op = 'INSERT' then return new; end if;
  if coalesce(current_setting('hy.kart_degistir', true), '') is distinct from new.id then
    -- Bayat / eski cihaz ya da yeni alanı bilmeyen istemci: alan değişmez, yazmanın geri kalanı kaydedilir (ret değil — toplu ürün yazması
    -- düşmesin). Gönderilen değer boş, eski dolu değer ya da başka değer olabilir; sonuç hep sunucudaki değer.
    new.renk_kullanimi := old.renk_kullanimi; new.olcu_kullanimi := old.olcu_kullanimi;
    return new;
  end if;
  if new.renk_kullanimi is not distinct from old.renk_kullanimi and new.olcu_kullanimi is not distinct from old.olcu_kullanimi then return new; end if;
  -- Belirlenmiş değer BAŞKA değere: yalnız kart hiç kullanılmamışsa (kullanıcı kararı: "kullanılmadıysa düzeltilebilir").
  if (old.renk_kullanimi is not null and new.renk_kullanimi is distinct from old.renk_kullanimi)
     or (old.olcu_kullanimi is not null and new.olcu_kullanimi is distinct from old.olcu_kullanimi) then
    neden := public.hy_kart_kullanim_nedeni(new.id);
    if neden is not null then
      raise exception 'KR121: "%" hammaddesi kullanılmış (%) — renk / ölçü kullanımı artık değiştirilemez. Hiçbir şey kaydedilmedi.', new.ad, neden using errcode = 'KR121';
    end if;
  end if;
  -- Yeni yapı mevcut BÜTÜN varyantlara (pasifler dahil — yeniden etkinleştirilebilirler) uymalı.
  select count(*), min(public.hy_varyant_uygun(v.renk_id, v.olcu_id, new.renk_kullanimi, new.olcu_kullanimi))
    into n, ornek
    from public.stk_varyant v where v.urun_id = new.id and public.hy_varyant_uygun(v.renk_id, v.olcu_id, new.renk_kullanimi, new.olcu_kullanimi) is not null;
  if n > 0 then
    raise exception 'KR122: "%" hammaddesinin % varyantı seçilen renk / ölçü kullanımına uymuyor (ör. %) — önce varyantları düzeltin. Hiçbir şey kaydedilmedi.', new.ad, n, ornek using errcode = 'KR122';
  end if;
  return new;
end $$;
drop trigger if exists hy_kart_koru on public.urunler;
create trigger hy_kart_koru before insert or update on public.urunler
  for each row execute function public.hy_kart_koru();

-- Kartın renk / ölçü kullanımını belirleme ya da düzeltme: TEK yol. İstemci kartta GÖRDÜĞÜ değerleri (eski) ve istediğini (yeni) gönderir.
-- Çağıranın hakları geçerli (security invoker: RLS ve yazma yetkisi aynen). Dönen: kartın yeni değerleri.
create or replace function public.hy_kart_kullanim_degistir(p_urun text, p_eski_renk text, p_eski_olcu text, p_yeni_renk text, p_yeni_olcu text)
returns jsonb language plpgsql security invoker set search_path = public as $$
declare k record;
begin
  -- Satır kilidi: aynı karta eşzamanlı iki değişiklik ve varyant açılışı (hy_varyant_koru FOR SHARE) sırayla görülür.
  select id, ad, kategori, renk_kullanimi, olcu_kullanimi into k from public.urunler where id = p_urun for update;
  if not found then raise exception 'KR125: kart bulunamadı (%). Hiçbir şey kaydedilmedi.', p_urun using errcode = 'KR125'; end if;
  if coalesce(k.kategori, '') = 'Mamul' then
    raise exception 'KR125: "%" mamul — renk / ölçü kullanımı yalnız hammaddede seçilir. Hiçbir şey kaydedilmedi.', k.ad using errcode = 'KR125';
  end if;
  if k.renk_kullanimi is distinct from nullif(p_eski_renk, '') or k.olcu_kullanimi is distinct from nullif(p_eski_olcu, '') then
    raise exception 'KR124: "%" kartının renk / ölçü kullanımı bu ekran açıldıktan sonra değişmiş (sunucuda %, ekranda %) — sayfayı yenileyip yeniden deneyin. Hiçbir şey kaydedilmedi.',
      k.ad, coalesce(k.renk_kullanimi, 'belirlenmemiş') || ' / ' || coalesce(k.olcu_kullanimi, 'belirlenmemiş'),
      coalesce(nullif(p_eski_renk, ''), 'belirlenmemiş') || ' / ' || coalesce(nullif(p_eski_olcu, ''), 'belirlenmemiş') using errcode = 'KR124';
  end if;
  if (k.renk_kullanimi is not null and nullif(p_yeni_renk, '') is null) or (k.olcu_kullanimi is not null and nullif(p_yeni_olcu, '') is null) then
    raise exception 'KR125: "%" kartında belirlenmiş renk / ölçü kullanımı boşaltılamaz. Hiçbir şey kaydedilmedi.', k.ad using errcode = 'KR125';
  end if;
  perform set_config('hy.kart_degistir', p_urun, true);
  update public.urunler set renk_kullanimi = nullif(p_yeni_renk, ''), olcu_kullanimi = nullif(p_yeni_olcu, '') where id = p_urun;
  perform set_config('hy.kart_degistir', '', true);
  select renk_kullanimi, olcu_kullanimi into k from public.urunler where id = p_urun;
  return jsonb_build_object('id', p_urun, 'renk_kullanimi', k.renk_kullanimi, 'olcu_kullanimi', k.olcu_kullanimi);
end $$;

-- Reçete satırı (hammadde tarafı) kartın yapısına uymalı. R17 normalleştirmesinden SONRA çalışır (tetikleyici adı sırası).
create or replace function public.hy_recete_koru() returns trigger
language plpgsql security definer set search_path = public as $$
declare x jsonb; e jsonb; k_kat text; k_ad text; k_rk text; k_ok text; o_tur text; neden text; rid text; oid_ text;
begin
  if auth.jwt() is null or new.recete is null or jsonb_typeof(new.recete) <> 'array' then return new; end if;
  if tg_op = 'UPDATE' and new.recete is not distinct from old.recete then return new; end if;
  for x in select * from jsonb_array_elements(new.recete) loop
    continue when nullif(btrim(coalesce(x ->> 'hammaddeUrunId', '')), '') is null;
    -- "Bu renkte kullanılmaz" satırı (v1.744.102) tüketilmez; rengi bilerek boş.
    continue when coalesce(x -> 'kullanilmaz' = 'true'::jsonb, false);
    -- KORUNAN ESKİ SATIR — kesin tanım: kimliği dolu; ESKİ reçetede o kimlikle tam bir satır; YENİ reçetede de tam bir satır; miktar
    -- dışındaki BÜTÜN alanlar (hammadde, renk, renk kimliği, ölçü, ölçü kimliği, proses, mamul rengi / bedeni, işaretler) birebir aynı.
    -- Yalnız miktarı değişen ya da hiç değişmeyen satır budur; mevcut veri bu katmanda yeniden yargılanmaz. Kimliksiz, kimliği yinelenen,
    -- yeni ya da herhangi bir alanı değişen satır denetlenir.
    e := null;
    if tg_op = 'UPDATE' and jsonb_typeof(old.recete) = 'array' and coalesce(x ->> 'id', '') <> ''
       and (select count(*) from jsonb_array_elements(new.recete) z where z ->> 'id' = x ->> 'id') = 1
       and (select count(*) from jsonb_array_elements(old.recete) o where o ->> 'id' = x ->> 'id') = 1 then
      select o into e from jsonb_array_elements(old.recete) o where o ->> 'id' = x ->> 'id';
    end if;
    continue when e is not null and (e - 'miktar') = (x - 'miktar');
    -- FOR SHARE: kartın alanı aynı anda değişiyorsa son değerle denetlenir (hy_varyant_koru ile aynı neden).
    select kategori, ad, renk_kullanimi, olcu_kullanimi into k_kat, k_ad, k_rk, k_ok from public.urunler where id = x ->> 'hammaddeUrunId' for share;
    continue when not found or coalesce(k_kat, '') = 'Mamul' or (k_rk is null and k_ok is null);
    rid := nullif(btrim(coalesce(x ->> 'renkId', '')), '');
    oid_ := nullif(btrim(coalesce(x ->> 'olcuId', '')), '');
    neden := null;
    -- RENKSİZ: satır hiçbir renk kaydına bağlanmaz (kimlik yok) ve renk YAZILMAZ. Yazılmamış renk bugünkü biçimde boş ya da yer tutucu
    -- ("Standart") görünür — bu bir kayda bağ değil, "renk verilmedi" demektir (R17 / Paket Y aynı biçimi renksiz okur). Kimlikli satır,
    -- kaydın adı ne olursa olsun, renklidir → red.
    if k_rk = 'renksiz' and (rid is not null or not public.stk_yer_tutucu_mu(x ->> 'renk')) then
      neden := 'hammadde RENKSİZ, satır bir renge bağlı (' || coalesce('kimlik ' || rid, '"' || btrim(x ->> 'renk') || '"') || ')';
    -- RENKLİ: renk kaydı kimliği zorunlu ve kayıt var olmalı; kaydın ADI okunmaz.
    elsif k_rk = 'renkli' and (rid is null or not exists (select 1 from public.stk_renk where id = rid)) then
      neden := 'hammadde RENKLİ, satır bir renk kaydına bağlı değil';
    elsif k_ok = 'olcusuz' and (oid_ is not null or not public.stk_yer_tutucu_mu(x ->> 'beden')) then
      neden := 'hammadde ÖLÇÜSÜZ, satır bir ölçüye bağlı (' || coalesce('kimlik ' || oid_, '"' || btrim(x ->> 'beden') || '"') || ')';
    elsif k_ok in ('beden', 'boyut') then
      select tur into o_tur from public.stk_olcu where id = oid_;
      if oid_ is null or not found then
        neden := 'hammadde ' || upper(k_ok) || ' kullanıyor, satır bir ölçü kaydına bağlı değil';
      elsif lower(coalesce(o_tur, '')) <> k_ok then
        neden := 'hammadde ' || upper(k_ok) || ' kullanıyor, satırın ölçüsü ' || coalesce(o_tur, 'türsüz');
      end if;
    end if;
    if neden is not null then
      raise exception 'KR123: "%" reçetesinde "%" satırı hammaddenin renk / ölçü kullanımına uymuyor — %. Reçete kaydedilmedi.', new.ad, k_ad, neden using errcode = 'KR123';
    end if;
  end loop;
  return new;
end $$;
drop trigger if exists rct_recete_koru_hy on public.urunler;
create trigger rct_recete_koru_hy before insert or update of recete on public.urunler
  for each row execute function public.hy_recete_koru();

-- İstemci yeni kartı alanlarla açmadan önce paketin kurulu olduğunu sorar (yoksa sütun yok: alanı gönderen toplu ürün yazması düşerdi).
create or replace function public.hy_surum() returns int language sql stable as $$ select 2 $$;

-- 1. sürümden kalan işlev (adı değişti).
drop function if exists public.hy_kart_kullanilmis(text);

revoke all on function public.hy_surum(), public.hy_varyant_uygun(text, text, text, text), public.hy_kart_kullanim_nedeni(text),
  public.hy_kart_kullanim_degistir(text, text, text, text, text) from public, anon;
grant execute on function public.hy_surum(), public.hy_varyant_uygun(text, text, text, text), public.hy_kart_kullanim_nedeni(text),
  public.hy_kart_kullanim_degistir(text, text, text, text, text) to authenticated;

commit;
