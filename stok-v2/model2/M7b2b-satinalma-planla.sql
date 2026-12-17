-- M7b2b — SATIN ALMA PLANLAMASI TEK SUNUCU İŞLEMİ (`satinalma_planla`; E-4 bulgusu B-1, 17 Aralık; YALNIZ YEREL).
-- Canlıya / deneme projesine kurulmaz. Ölçüm: test/temiz-kurulum/satinalma-planla.js (oturumlu SQL), test/inceleme/k20-e4-fiyatsiz-ekran.js (ekran).
-- Önkoşul: M7b2 + M7b3 kurulu (mg__siparis_yazma_denetlenir M7b3 hâliyle; teklif_siparise_cevir, pln_istek, pln_kalem_once_denetle,
-- fis_kalem_kilitle var). Geri alma: M7b2b-satinalma-planla-geri-al.sql. İdempotent.
--
-- NEDEN (B-1, K20 ölçümü 17 Aralık): istemci satın alma planlamasında satış kalemini ikiye bölüyor ve bölünen parçayı ekrandaki kopyadan
-- (`{...k}`) yazıyordu. Fiyatı görmeyen kullanıcının ekranında fiyat yok → yeni parça fiyatsız (null) yazılıyordu: gerçek satış fiyatı
-- kayboluyordu. Fiyat kopyası istemciden gelemez (gizli değeri istemci bilmez, bildirdiği değere de güvenilmez).
-- KULLANICI KARARI (17 Aralık): "B-1 için dar bir sunucu satın alma planlama işlemi kullan. Genel alt_yaz işlevine, istemcinin bildirdiği
-- kaynak kimliğiyle fiyat kopyalama ayrıcalığı ekleme. Sunucu kaynak kalemi kilitlesin; güncel yetkiyi, miktarı ve kaynak durumunu doğrulasın.
-- Bölünen parçaların mevcut fiyat ve mali alanları sunucudaki kaynaktan korunsun. Kaynak güncellemesi, kalan parça ve alış siparişi aynı
-- işlemde yazılsın; herhangi bir ret hepsini geri alsın. Yeni alış kaleminin fiyatını satış fiyatından türetme; mevcut alış fiyatı kuralını koru."
--
-- NE YAPAR: istemciden yalnız NİYET gelir (hangi satış kalemi, ne kadar, hangi tedarikçi, yeni kimlikler, alış fiyatı). Satış kaleminin
-- bütün içeriği (ürün, renk, beden, birim, fiyat, para birimi, ek, ambalaj) SUNUCUDAKİ satırdan okunur; bölünen kalan parça o satırın
-- kopyasıdır (yalnız kimlik / miktar / sıra yeni; bağ boş; karşılanan 0). Alış siparişi + alış kalemleri + satış kalemi bağı + kalan parça
-- tek işlemde; herhangi bir ret (yetki, bayat ekran, iptal, numara, tetikleyici) hepsini geri alır.
-- YENİ İŞ KURALI YOK — bugünkü istemci kuralları sunucuda aynen:
--   * kalem önceden planlanmamış olmalı; planlanan ≤ miktar − karşılanan (istemci Math.min ile kırpıyordu; sunucu kırpmaz, reddeder);
--   * planlanan < kalan → kalem ikiye bölünür (planlanan + karşılanan / kalan); = kalan → bölünmez, yalnız bağ;
--   * alış kalemi fiyatı = istemcinin gönderdiği alış fiyatı (bugün ürün kartının alış fiyatı; satış fiyatından TÜRETİLMEZ). Alış fiyatını
--     görmeyen oturum fiyat gönderemez (KR168) — istemci zaten göndermiyordu (078 `alisFiyatAlani` → gizliAlanlar); alış kalemi fiyatsız kalır;
--   * numara "ALS-n": istemcinin `sonrakiSiparisNo` kuralı (en büyük + 1, taban 1000, çöp dahil) — sunucuya taşındı (seçim: eşzamanlı iki
--     planlama aynı numarayı almasın; üretim numarasıyla aynı yöntem, kilit altında).
-- SEÇİMLER (Claude; kullanıcı kararı değil):
--   * Tedarikçi sunucuda doğrulanır: var, türü Tedarikçi / Her İkisi, pasif değil (ekranın bugünkü süzgeci; KR132).
--   * Yalnız Satış siparişi planlanır (ekran yalnız satıştan çağırıyor); İptal → KR006 (kendi iletisi).
--   * Yetki: sipariş · kaydetme (alış siparişi + satış kalemi aynı modül). Alış fiyatı görme izni yalnız fiyat ALANI için aranır;
--     fiziksel planlama fiyat görme iznine bağlı DEĞİL (E-4: "fiziksel planlama fiyat görme izni yüzünden durmasın").
--   * Tekrar: aynı istek + aynı içerik → ilk sonuç (zatenVar); aynı istek farklı içerik ya da başka işlem → KR132 (174 deseni, pln_istek).
--   * Kilit sırası 174 `uretim_planla` ile aynı: istek → sipariş (fis_siparis_iptal anahtarı + for share) → kalemler (kimlik sırasıyla)
--     → numara. İki planlama işlevi aynı kalemde birbirini bekler, kilitlenme döngüsü kurmaz.
--   * M7b2 yazma kapısı bu işlevin içinden gelen yazmaları denetlemez (çağrı yığınıyla tanınır; uretim_planla / teklif_siparise_cevir ile
--     aynı yöntem) — çünkü fiyat burada istemciden değil sunucudaki satırdan kopyalanır, alış fiyatı izni de işlev içinde aranır.
--     Genel alt_yaz'a HİÇBİR ayrıcalık eklenmedi.
--   * SAHİPLİK (B-1c, 17 Aralık; kullanıcı: "Aynı istekle doğrulama/yeniden denemede tek alış oluştuğunu ve başka kullanıcının
--     gönderemediğini ölç"): istek kaydı yazan kullanıcıyla (`auth.uid()`) saklanır; kayıtlı sonuç YALNIZ ona döner. Başka kullanıcı aynı
--     istek kimliğini (aynı gövdeyle bile) gönderirse sonuç döndürülmez, kayıt yapılmaz → M2426 (M4 `stk2_a4_istek` kuralının aynısı; yeni
--     kural değil). `pln_istek.kullanici` sütunu eklenir (boş olabilir: 174 `uretim_planla` doldurmaz, onun davranışı DEĞİŞMEDİ).
--     Oturumsuz çağrı (auth.uid() boş — sınama / bakım) bu denetimden muaf (M4 ile aynı). Bu sütun olmadan yazılmış eski satınalma istek
--     kaydı (yalnız yerel ölçüm tabanlarında olur) oturumlu çağırana DÖNMEZ (sahibi bilinmiyor → M2426; güvenli taraf).

-- 0) ÖNKOŞUL — hiçbir şey değişmeden durur.
do $$
declare v_md5 text; v_govde text;
begin
  if to_regprocedure('public.teklif_siparise_cevir(jsonb)') is null or to_regprocedure('public.pln_kalem_once_denetle(jsonb)') is null
     or to_regprocedure('public.fis_kalem_kilitle(text[])') is null or to_regclass('public.pln_istek') is null
     or to_regprocedure('public.mg__siparis_tip_izin(text,boolean,boolean)') is null or to_regprocedure('public.gorebilir(text)') is null then
    raise exception 'M7b2b önkoşulu eksik: 174 plan kaydı, M7b2 ve M7b3 kurulu olmalı. Hiçbir şey değişmedi.' using errcode = '55000';
  end if;
  select pg_get_functiondef('public.mg__siparis_yazma_denetlenir()'::regprocedure) into v_govde;
  v_md5 := md5(v_govde);
  if v_md5 <> '879a6207b663128f92fb7d1b85b5b21d' and v_govde !~ 'satinalma_planla' then
    raise exception 'M7b2b önkoşulu: mg__siparis_yazma_denetlenir M7b3 hâlinden farklı (md5 %). Hiçbir şey değişmedi.', v_md5 using errcode = '55000';
  end if;
end $$;

-- 0b) İSTEK SAHİBİ SÜTUNU (B-1c). Geri almada KALIR (veri sütunu; kaldırmak kayıtlı sahipliği silerdi — geri al betiği notu).
alter table public.pln_istek add column if not exists kullanici uuid;

-- 1) YAZMA KAPISI — bu işlevin içinden gelen sipariş / kalem yazması da muaf (M7b3 listesine bir ad).
create or replace function public.mg__siparis_yazma_denetlenir()
returns boolean language plpgsql stable security definer set search_path = public as $$
declare v_ctx text;
begin
  if not public.mg__siparis_bayrak() or auth.jwt() is null then return false; end if;
  get diagnostics v_ctx = pg_context;
  return v_ctx !~ 'function (public\.)?(uretim_planla|teklif_siparise_cevir|satinalma_planla)\(jsonb\)';
end $$;
revoke all on function public.mg__siparis_yazma_denetlenir() from public, anon, authenticated;

-- 2) İŞLEV
-- p = { istek, siparisId (satış), cariId (tedarikçi), noTaban?, tarih?, olusturuldu?, olusturan?,
--       alislar: [{ yer: "«ALS1»", id }],
--       kalemler: [{ id (satış kalemi), miktar (planlanan), once: { miktar, karsilanan }, alis: "«ALS1»", alisKalemId,
--                    kalanKalemId? (yalnız kısmi planlamada), kalanSira?, fiyat? (alış fiyatı) }] }
-- Döner: { zatenVar, numaralar: { "«ALS1»": "ALS-1001" }, alisIdler: [...], kalemler: [{ id, miktar }] } — fiyat / tutar DÖNMEZ.
create or replace function public.satinalma_planla(p jsonb)
returns jsonb language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare
  v_istek text := nullif(btrim(coalesce(p ->> 'istek', '')), '');
  v_sid text := nullif(btrim(coalesce(p ->> 'siparisId', '')), '');
  v_cari text := nullif(btrim(coalesce(p ->> 'cariId', '')), '');
  v_alislar jsonb := public.stk_dizi(p -> 'alislar');
  v_kalemler jsonb := public.stk_dizi(p -> 'kalemler');
  v_ozet text := md5((p - 'istemci')::text);
  v_onceki jsonb;
  v_onceki_islem text;
  v_onceki_ozet text;
  v_onceki_kullanici uuid;
  v_hata text;
  v_idler text[];
  v_yeni_idler text[];
  v_s public.siparisler%rowtype;
  v_c public.cariler%rowtype;
  v_k public.siparis_kalemleri%rowtype;
  v_alis_gor boolean;
  v_no bigint;
  v_aday bigint;
  v_harita jsonb := '{}'::jsonb;
  v_a jsonb;
  v_x jsonb;
  v_sira int;
  v_kalan numeric;
  v_miktar numeric;
  v_no_metin text;
  v_tarih text;
  v_sonuc jsonb;
  v_kalem_sonuc jsonb := '[]'::jsonb;
  v_simdi timestamptz := now();
begin
  perform public.mg__oturum_denetle();
  if v_istek is null then
    raise exception 'İstek kimliği yok (yeniden gönderimde çift alış siparişi olmasın diye zorunlu) — hiçbir kayıt değişmedi' using errcode = '22023';
  end if;
  -- Yetki önce (kayıtlı sonuç yetkisiz çağırana dönmesin; 174 bulgu 10 ile aynı).
  perform public.stk_yetki(array['siparis'], 'kaydetme');
  -- KİLİT SIRASI 1 — aynı istek eşzamanlı: ikincisi birinciyi bekler, sonra onun sonucunu alır.
  perform pg_advisory_xact_lock(hashtext('satinalma_planla:' || v_istek));
  select islem, sonuc, ozet, kullanici into v_onceki_islem, v_onceki, v_onceki_ozet, v_onceki_kullanici from public.pln_istek where istek = v_istek;
  if found then
    -- SAHİPLİK ÖNCE (B-1c): başkasının istek kimliğiyle ne sonuç ne içerik bilgisi döner (KR132 "farklı içerik" bile sızıntıdır).
    if auth.uid() is not null and v_onceki_kullanici is distinct from auth.uid() then
      raise exception 'M2426: Bu istek kimliği başka bir kullanıcıya ait — sonuç döndürülmedi, kayıt yapılmadı' using errcode = 'M2426';
    end if;
    if v_onceki_islem is distinct from 'satinalma_planla' or v_onceki_ozet is distinct from v_ozet then
      raise exception 'KR132: Aynı istek kimliği farklı içerikle gönderildi — hiçbir kayıt değişmedi' using errcode = 'KR132';
    end if;
    return v_onceki || jsonb_build_object('zatenVar', true);
  end if;

  -- YÜK DENETİMİ (yazmadan önce): istemci hatası sessizce yazılmaz, kırpılmaz.
  if v_sid is null or v_cari is null or jsonb_array_length(v_alislar) = 0 or jsonb_array_length(v_kalemler) = 0 then
    raise exception 'KR132: Satın alma planı eksik (sipariş, tedarikçi, alış ya da kalem yok) — hiçbir kayıt değişmedi' using errcode = 'KR132';
  end if;
  select string_agg(coalesce(a ->> 'yer', '?'), ', ') into v_hata from jsonb_array_elements(v_alislar) a
   where jsonb_typeof(a) <> 'object' or coalesce(a ->> 'yer', '') !~ '\A«ALS[0-9]{1,4}»\Z' or nullif(btrim(coalesce(a ->> 'id', '')), '') is null
      or (select count(*) from jsonb_array_elements(v_alislar) b where b ->> 'yer' = a ->> 'yer') <> 1
      or not exists (select 1 from jsonb_array_elements(v_kalemler) y where y ->> 'alis' = a ->> 'yer');
  if v_hata is not null then
    raise exception 'KR132: Alış satırı tutarsız (%) — yer tutucu «ALSn», kimlik dolu, her alışa en az bir kalem. Hiçbir kayıt değişmedi', v_hata using errcode = 'KR132';
  end if;
  select string_agg(coalesce(x ->> 'id', '?'), ', ') into v_hata from jsonb_array_elements(v_kalemler) x
   where jsonb_typeof(x) <> 'object' or nullif(btrim(coalesce(x ->> 'id', '')), '') is null
      or nullif(btrim(coalesce(x ->> 'alisKalemId', '')), '') is null
      or not exists (select 1 from jsonb_array_elements(v_alislar) a where a ->> 'yer' = x ->> 'alis')
      or jsonb_typeof(x -> 'miktar') is distinct from 'number' or (x ->> 'miktar')::numeric <= 0
      or (x ->> 'miktar')::numeric <> round((x ->> 'miktar')::numeric, 6)
      or jsonb_typeof(x -> 'once') is distinct from 'object'
      or jsonb_typeof(x -> 'once' -> 'miktar') is distinct from 'number'
      or jsonb_typeof(x -> 'once' -> 'karsilanan') is distinct from 'number'
      or (x ? 'kalanKalemId' and jsonb_typeof(x -> 'kalanKalemId') <> 'null' and nullif(btrim(coalesce(x ->> 'kalanKalemId', '')), '') is null)
      or (x ? 'kalanSira' and jsonb_typeof(x -> 'kalanSira') not in ('null', 'number'))
      or (x ? 'fiyat' and jsonb_typeof(x -> 'fiyat') not in ('null', 'number'))
      or (jsonb_typeof(x -> 'fiyat') = 'number' and (x ->> 'fiyat')::numeric < 0);
  if v_hata is not null then
    raise exception 'KR132: Kalem satırı tutarsız (%) — kimlik, alış kalemi kimliği, sıfırdan büyük miktar (en çok 6 ondalık), önceki hâl, geçerli alış ve sayı ya da boş fiyat gerekli. Hiçbir kayıt değişmedi', v_hata
      using errcode = 'KR132';
  end if;
  select array_agg(x ->> 'id' order by x ->> 'id') into v_idler from jsonb_array_elements(v_kalemler) x;
  select array_agg(i order by i) into v_yeni_idler from (
    select a ->> 'id' as i from jsonb_array_elements(v_alislar) a
    union all select x ->> 'alisKalemId' from jsonb_array_elements(v_kalemler) x
    union all select x ->> 'kalanKalemId' from jsonb_array_elements(v_kalemler) x where nullif(btrim(coalesce(x ->> 'kalanKalemId', '')), '') is not null) q;
  if (select count(distinct u) from unnest(v_idler || v_yeni_idler) u) <> cardinality(v_idler) + cardinality(v_yeni_idler) then
    raise exception 'KR132: Aynı kimlik iki kez gönderildi — hiçbir kayıt değişmedi' using errcode = 'KR132';
  end if;
  if exists (select 1 from public.siparisler s where s.id::text = any(v_yeni_idler))
     or exists (select 1 from public.siparis_kalemleri k where k.id::text = any(v_yeni_idler)) then
    raise exception 'KR132: Yeni kayıt kimliği zaten var — hiçbir kayıt değişmedi' using errcode = 'KR132';
  end if;

  -- KİLİT SIRASI 2 — satış siparişi (fiş iptaliyle aynı danışma anahtarı + satır paylaşım kilidi; 174 pln_siparis_kilitle sırası).
  perform pg_advisory_xact_lock(hashtextextended('fis_siparis_iptal:' || v_sid, 0));
  select * into v_s from public.siparisler s where s.id::text = v_sid for share;
  if not found then
    raise exception 'KR130: Sipariş bulunamadı (sipariş %) — silinmiş olabilir. Hiçbir kayıt değişmedi', v_sid using errcode = 'KR130';
  end if;
  if v_s.durum = 'İptal' then
    raise exception 'İptal edilmiş siparişe satın alma planlanamaz (sipariş %) — siparişi yenileyin. Hiçbir kayıt değişmedi', v_s.siparis_no using errcode = 'KR006';
  end if;
  if coalesce(v_s.tip, '') <> 'Satış' then
    raise exception 'KR132: Satın alma yalnız satış siparişinden planlanır (sipariş %, tür %) — hiçbir kayıt değişmedi', v_s.siparis_no, coalesce(v_s.tip, '-')
      using errcode = 'KR132';
  end if;
  select * into v_c from public.cariler c where c.id::text = v_cari for share;
  if not found then
    raise exception 'KR130: Tedarikçi bulunamadı (cari %) — silinmiş olabilir. Hiçbir kayıt değişmedi', v_cari using errcode = 'KR130';
  end if;
  if coalesce(v_c.tip, '') not in ('Tedarikçi', 'Her İkisi') or coalesce(v_c.pasif, false) then
    raise exception 'KR132: Seçilen cari etkin bir tedarikçi değil (%) — hiçbir kayıt değişmedi', v_c.unvan using errcode = 'KR132';
  end if;

  -- KİLİT SIRASI 3 — kalemler kimlik sırasıyla; ÖNCEKİ HÂL kilit altında denetlenir (iki cihaz / bayat ekran → KR131). Yalnız bağsız kalem.
  perform public.fis_kalem_kilitle(v_idler);
  if exists (select 1 from unnest(v_idler) i join public.siparis_kalemleri k on k.id::text = i where k.siparis_id::text is distinct from v_sid) then
    raise exception 'KR132: Kalem bu siparişin değil — hiçbir kayıt değişmedi' using errcode = 'KR132';
  end if;
  perform public.pln_kalem_once_denetle((select jsonb_agg(jsonb_build_object('id', x -> 'id', 'miktar', x -> 'once' -> 'miktar',
                                                  'karsilanan', x -> 'once' -> 'karsilanan', 'referansNo', null)) from jsonb_array_elements(v_kalemler) x));
  -- Miktar: planlanan ≤ kalan (sunucudaki satır); kısmi → kalan parça kimliği zorunlu, tam → kalan parça kimliği YOK.
  select string_agg(k.id::text || ' (planlanan ' || (x ->> 'miktar') || ', kalan ' || (k.miktar - coalesce(k.karsilanan, 0))::text || ')', ', ') into v_hata
    from jsonb_array_elements(v_kalemler) x join public.siparis_kalemleri k on k.id::text = x ->> 'id'
   where (x ->> 'miktar')::numeric > k.miktar - coalesce(k.karsilanan, 0)
      or ((x ->> 'miktar')::numeric < k.miktar - coalesce(k.karsilanan, 0)) is distinct from (nullif(btrim(coalesce(x ->> 'kalanKalemId', '')), '') is not null);
  if v_hata is not null then
    raise exception 'KR132: Planlanan miktar kalemin kalanını aşıyor ya da bölme bilgisi uyuşmuyor (%) — hiçbir kayıt değişmedi', v_hata using errcode = 'KR132';
  end if;

  -- ALIŞ FİYATI (mevcut kural, 078 `alisFiyatAlani`): alış fiyatını görmeyen oturum fiyat GÖNDEREMEZ (açık ret; değer bağımsız — kâhin yok).
  v_alis_gor := not public.mg__siparis_bayrak() or public.mg__siparis_tip_izin('Alış', public.gorebilir('alis'), public.gorebilir('satis'));
  if not v_alis_gor and exists (select 1 from jsonb_array_elements(v_kalemler) x where x ? 'fiyat' and jsonb_typeof(x -> 'fiyat') <> 'null') then
    raise exception 'KR168: Alış siparişi fiyatını görme izniniz yok; alış kalemine fiyat yazılamaz. Hiçbir kayıt değişmedi.' using errcode = 'KR168';
  end if;

  -- KİLİT SIRASI 4 — NUMARA: tek yazar. İstemcinin kuralı (060 sonrakiSiparisNo): en büyük ALS-n + 1, taban 1000; çöp ve silinen arşivi dahil.
  perform pg_advisory_xact_lock(hashtext('siparis_no_ver:ALS-'));
  v_no := greatest(1000, case when coalesce(p ->> 'noTaban', '') ~ '\A[0-9]{1,12}\Z' then (p ->> 'noTaban')::bigint else 0 end);
  select coalesce(max((substring(s.siparis_no from '\AALS-([0-9]{1,12})(?![0-9])'))::bigint), 0) into v_aday
    from public.siparisler s where s.siparis_no ~ '\AALS-[0-9]{1,12}(?![0-9])';
  v_no := greatest(v_no, v_aday);
  if to_regclass('public.cop') is not null then
    execute $q$select coalesce(max((substring(coalesce(veri -> 'veri' ->> 'siparisNo', veri ->> 'siparisNo') from '\AALS-([0-9]{1,12})(?![0-9])'))::bigint), 0)
               from public.cop where tur = 'siparis' and coalesce(veri -> 'veri' ->> 'siparisNo', veri ->> 'siparisNo') ~ '\AALS-[0-9]{1,12}(?![0-9])'$q$ into v_aday;
    v_no := greatest(v_no, v_aday);
  end if;
  if to_regclass('public.silinen_arsiv') is not null then
    execute $q$select coalesce(max((substring(veri ->> 'siparis_no' from '\AALS-([0-9]{1,12})(?![0-9])'))::bigint), 0)
               from public.silinen_arsiv where tablo = 'siparisler' and veri ->> 'siparis_no' ~ '\AALS-[0-9]{1,12}(?![0-9])'$q$ into v_aday;
    v_no := greatest(v_no, v_aday);
  end if;
  for v_a in select e from jsonb_array_elements(v_alislar) e order by substring(e ->> 'yer' from '[0-9]+')::int loop
    v_no := v_no + 1;
    v_harita := v_harita || jsonb_build_object(v_a ->> 'yer', 'ALS-' || v_no::text);
  end loop;
  if exists (select 1 from public.siparisler s join jsonb_each_text(v_harita) h on h.value = s.siparis_no) then
    raise exception 'KR134: Alış sipariş numarası başka bir kayıtla çakıştı — yeniden deneyin. Hiçbir kayıt değişmedi' using errcode = 'KR134';
  end if;

  -- YAZMALAR (hepsi tek işlem; buradan sonraki her ret — tetikleyiciler dahil — hepsini geri alır).
  v_tarih := case when coalesce(p ->> 'tarih', '') ~ '\A[0-9]{4}-[0-9]{2}-[0-9]{2}\Z' then p ->> 'tarih' else to_char(v_simdi, 'YYYY-MM-DD') end;
  -- Alış başlıkları: istemcinin 078 `alisSiparisiKur` + 035 şeması ile aynı sütunlar.
  for v_a in select e from jsonb_array_elements(v_alislar) e loop
    insert into public.siparisler (id, siparis_no, tip, cari_id, tarih, teslim_tarihi, durum, musteri_kodu, defter_tercihi,
                                   kayit_para_birimi, kayit_kurlari, ambalaj, not_metni, olusturuldu, ek)
    values (v_a ->> 'id', v_harita ->> (v_a ->> 'yer'), 'Alış', v_c.id, v_tarih, null, 'Bekliyor', null, coalesce(nullif(v_s.defter_tercihi, ''), 'Genel'),
            null, null, null, 'Kaynak: ' || coalesce(v_s.siparis_no, ''),
            coalesce(nullif(p ->> 'olusturuldu', ''), to_char(v_simdi at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')),
            jsonb_strip_nulls(jsonb_build_object('rezervasyonSiparisId', v_sid, 'teslimSayaci', 0,
                                                 'olusturan', nullif(btrim(coalesce(p ->> 'olusturan', '')), ''))));
  end loop;
  -- Alış kalemleri: içerik SUNUCUDAKİ satış kaleminden (ürün / ad / renk / beden / birim); fiyat = gönderilen alış fiyatı ya da boş.
  -- Satış fiyatı, satış kaleminin ek / ambalaj / notu alış kalemine KOPYALANMAZ (bugünkü istemci de kopyalamıyordu).
  for v_a in select e from jsonb_array_elements(v_alislar) e loop
    v_sira := 0;
    for v_x in select y from jsonb_array_elements(v_kalemler) with ordinality as t(y, n) where y ->> 'alis' = v_a ->> 'yer' order by n loop
      select * into v_k from public.siparis_kalemleri k where k.id::text = v_x ->> 'id';
      insert into public.siparis_kalemleri (id, siparis_id, urun_id, urun_ad, renk, beden, miktar, karsilanan, fiyat, para_birimi, birim,
                                            planlama, ambalaj, rezervasyonlar, sira, ek)
      values (v_x ->> 'alisKalemId', v_a ->> 'id', v_k.urun_id, v_k.urun_ad, v_k.renk, v_k.beden, (v_x ->> 'miktar')::numeric, 0,
              case when jsonb_typeof(v_x -> 'fiyat') = 'number' then (v_x ->> 'fiyat')::numeric end, 'TRY', v_k.birim,
              null, null, '[]'::jsonb, v_sira, null);
      v_sira := v_sira + 1;
    end loop;
  end loop;
  -- Satış kalemleri: bağ (+ kısmide miktar); kalan parça sunucudaki satırın birebir kopyası (fiyat, para birimi, ek, ambalaj… korunur).
  for v_x in select y from jsonb_array_elements(v_kalemler) y order by y ->> 'id' loop
    select * into v_k from public.siparis_kalemleri k where k.id::text = v_x ->> 'id';
    v_no_metin := v_harita ->> (v_x ->> 'alis');
    v_miktar := (v_x ->> 'miktar')::numeric;
    v_kalan := v_k.miktar - coalesce(v_k.karsilanan, 0);
    if v_miktar < v_kalan then
      update public.siparis_kalemleri set miktar = v_miktar + coalesce(v_k.karsilanan, 0),
             planlama = jsonb_build_object('tip', 'Satınalma', 'referansNo', v_no_metin)
       where id = v_k.id;
      insert into public.siparis_kalemleri
      select * from jsonb_populate_record(null::public.siparis_kalemleri,
        to_jsonb(v_k) || jsonb_build_object('id', v_x ->> 'kalanKalemId', 'miktar', v_kalan - v_miktar, 'karsilanan', 0, 'planlama', null,
                                            'sira', case when jsonb_typeof(v_x -> 'kalanSira') = 'number' then (v_x ->> 'kalanSira')::numeric::int else v_k.sira end));
      v_kalem_sonuc := v_kalem_sonuc || jsonb_build_array(jsonb_build_object('id', v_k.id, 'miktar', v_miktar + coalesce(v_k.karsilanan, 0)),
                                                          jsonb_build_object('id', v_x ->> 'kalanKalemId', 'miktar', v_kalan - v_miktar, 'kaynak', v_k.id));
    else
      update public.siparis_kalemleri set planlama = jsonb_build_object('tip', 'Satınalma', 'referansNo', v_no_metin) where id = v_k.id;
      v_kalem_sonuc := v_kalem_sonuc || jsonb_build_array(jsonb_build_object('id', v_k.id, 'miktar', v_k.miktar));
    end if;
  end loop;

  v_sonuc := jsonb_build_object('zatenVar', false, 'numaralar', v_harita,
    'alisIdler', (select coalesce(jsonb_agg(a -> 'id'), '[]'::jsonb) from jsonb_array_elements(v_alislar) a),
    'kalemler', v_kalem_sonuc);
  insert into public.pln_istek (istek, islem, sonuc, ozet, kullanici) values (v_istek, 'satinalma_planla', v_sonuc, v_ozet, auth.uid());
  return v_sonuc;
end $$;
revoke all on function public.satinalma_planla(jsonb) from public, anon;
grant execute on function public.satinalma_planla(jsonb) to authenticated;
