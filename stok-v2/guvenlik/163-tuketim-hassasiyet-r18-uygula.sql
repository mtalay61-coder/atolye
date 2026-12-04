-- 163 — PAKET R SÜRÜM 18: REÇETE TÜKETİMİ KAYIT HASSASİYETİNDE, EŞİTLİKLE (4 Aralık). YEREL HAZIRLIK — canlıya kurulum AYRI ONAY.
-- Canlı bulgu (10001 Temizleme): reçetede Koli çift başı 0,125, beden beden satır; 8 çift (36:1, 37:2, 38:2, 39:2, 40:1) teslimde 1 yerine
-- 1,01 düştü. İstemci her satırı 2 haneye yuvarlıyordu (0,125 → 0,13); sunucu (sürüm ≤ 17) da beklenen tüketimi 2 haneye yuvarlayıp
-- farkı 0,005 TOLERANSLA kabul ediyordu. Kullanıcı: "İstemci ve sunucunun hesabı aynı olsun; toleransa dayanarak farklı sonuçları kabul
-- ettirme." Aynı yuvarlama eksik düşüm de yapar: çift başı 0,004 tek çiftlik bedende 0 → satır hiç beklenmez, hiç düşülmez.
--
-- KAYIT HASSASİYETİ = 6 ONDALIK: stok miktarı sütunları ölçeksiz numeric (sınırsız); istemci her stok değerini 6 haneye indirir (stokYuvarla).
-- ORTAK KURAL (istemci src/050 `receteTuketimi` / `stokOndalik` ile birebir):
--   satır tüketimi = round(round(katsayı, 6) × round(adet, 6), 6)   (adet tamsayı olduğundan çarpım tamdır)
--   elle verilen toplam = round(verilen, 6)
--   karşılaştırma EŞİTLİK: q <> beklenen → KR093 (sürüm 17: abs(fark) > 0,005).
-- Değişen YALNIZ rct_teslim_fis_denetle'nin 4 satırı (aşağıda "SÜRÜM 18" notlu) + rct_surum() → 18. Başka kural, ileti kodu, kapı değişmez.
-- Gövde canlıyla aynı kurulumdan (R17 + 156 yerel şablon b17_156) pg_get_functiondef ile alındı.
--
-- KURULUM SIRASI (ÖNEMLİ): ÖNCE istemci (v1.744.128 ve sonrası) yayınlanır ve bütün cihazlar ona geçer; SONRA bu dosya.
--   Yeni istemci kuralı SUNUCUDAN ALIR: her teslimden ve her İşi Ver'den önce rct_surum() okunur; 18 ve üstü → ortak kural,
--   17 → eski 2 hane kuralı (bugünkü davranış, sonuçlar 1.744.124 ile birebir; sınandı). Yani istemci yayını tek başına davranışı
--   DEĞİŞTİRMEZ; bu dosya kurulunca bütün yeni istemciler bir sonraki teslimde ortak kurala geçer (sınandı: 14/14 tam değer).
--   ESKİ istemci + R18: 2 haneye yuvarlanmış satır (0,13) beklenenle (0,125) EŞİT DEĞİL → KR093, teslim kaydedilmez, hiçbir şey yazılmaz.
--   Eski sürümde kalmış bir cihaz bu yüzden teslim alamaz (veri bozulmaz).
-- Önkoşul: Paket R sürüm 17 kurulu (değilse hiçbir şey değiştirmeden durur). Tekrar çalıştırılabilir (18 üstüne). Geri alma: 163-...-geri-al.sql.
-- Veri DEĞİŞMEZ: geçmiş hareketler düzeltilmez (kullanıcı kararı: otomatik düzeltme yok).
begin;

do $$ begin
  if public.rct_surum() not in (17, 18) then
    raise exception 'Paket R sürüm % kurulu; 163 yalnız 17 (ya da 18) üstüne kurulur — hiçbir şey değiştirilmedi.', public.rct_surum();
  end if;
  -- PARMAK İZİ: değiştirilecek gövde BİLİNEN R17 (ya da zaten bu dosyanın R18) gövdesi olmalı. Başka bir paket (ya da elle düzeltme)
  -- rct_teslim_fis_denetle'yi değiştirdiyse onun korumasını sessizce ezmemek için hiçbir şey yapmadan durur.
  if (select md5(prosrc) from pg_proc where oid = 'public.rct_teslim_fis_denetle(jsonb,jsonb,jsonb)'::regprocedure)
     not in ('01741961d41f811f01c4c0b064bf5832', '03c1278f65ad00c45fb84b81442da431') then
    raise exception '163: rct_teslim_fis_denetle beklenen R17 gövdesi değil (başka bir değişiklik var) — hiçbir şey değiştirilmedi. 164 sorgusunun parmak izi satırını gönderin.';
  end if;
end $$;

CREATE OR REPLACE FUNCTION public.rct_teslim_fis_denetle(f jsonb, satirlar jsonb, atamalar jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $$declare
  isaret boolean := coalesce(f -> 'ek' ->> 'receteTuketimi', '') = 'true';
  bagli jsonb; un int; uid_ text;
  u_urun text; u_renk text; u_no text; u_ek jsonb; u_bm jsonb; u_pi jsonb; u_amb jsonb;
  rec jsonb; mad text; pr text; ne int; n jsonb; e public.uretim_atamalari;
  dag jsonb; toplam numeric; tamir boolean; tamir_h jsonb; dusuldu boolean; verilen jsonb; dagmetin text; isad text; dusulen jsonb; kl jsonb; kn int; gerek jsonb; yazili jsonb;
  x jsonb; s jsonb; hid text; hadi text; b text; adet numeric; birim numeric; tutar numeric; anahtar text; degisken boolean; etkin text;
  a_kat text; a_tip text; bek jsonb; gruplar jsonb; q numeric; rid text; sayi int; gtut numeric; tercih jsonb; pn int; rn int; kg text; kb text;
begin
  select coalesce(jsonb_agg(s0), '[]'::jsonb) into bagli from jsonb_array_elements(coalesce(satirlar, '[]'::jsonb)) s0
   where nullif(btrim(coalesce(s0 ->> 'receteSatirId', '')), '') is not null and nullif(btrim(coalesce(s0 ->> 'receteUrunId', '')), '') is not null;
  -- SÜRÜM 15 — İŞARETSİZ / BAĞSIZ ÜRETİM FİŞİ (KR097; AÇIK-2). Her şeyden ÖNCE: üretim fişi (türü / kaynağı Üretim, öneki ÜRT, fişte ya da
  -- herhangi bir stok satırında üretim kimliği) (1) reçete tüketim işaretini taşımalı — üretim fişini yalnız 1.744.69+ istemcinin teslim
  -- yükü (079 teslim, 080 ara proses) kurar ve HER zaman işaretler; işaretsiz fiş eski istemcidir (1.744.48 kuşağı, 1.744.91 dahil —
  -- sürüm başlığından bağımsız); (2) fişin üretim kimliği dolu olmalı ve sunucudaki bir üretimi göstermeli — boş bırakılırsa R8–R14
  -- denetimleri (hepsi üretim kaydından başlar) atlanırdı; (3) satırların üretim kimliği varsa fişinkiyle aynı olmalı.
  -- Kural fis_kes içinde, satır doğrulamalarından SONRA, alt kayıtlardan (atama) ÖNCE: ret = hiçbir fiş / hareket / atama yazılmaz.
  -- Fiş iptali (geri alma, fis_iptal) bu yoldan geçmez — eski işaretsiz teslimler geri alınabilir.
  if coalesce(f ->> 'tur', '') = 'Üretim' or coalesce(f ->> 'kaynak', '') = 'Üretim' or coalesce(f ->> 'onek', '') = 'ÜRT'
     or nullif(btrim(coalesce(f ->> 'uretimId', '')), '') is not null
     or exists (select 1 from jsonb_array_elements(coalesce(satirlar, '[]'::jsonb)) s0 where nullif(btrim(coalesce(s0 ->> 'uretimId', '')), '') is not null)
     -- Aynı istekte üretim işi (atama) yazılıyorsa fiş de üretim fişidir: türü "Giriş" yapılmış bağsız bir fişle iş tüketimsiz "teslim
     -- alındı" olarak kapatılamasın.
     or jsonb_array_length(coalesce(atamalar, '[]'::jsonb)) > 0 then
    if not isaret then
      raise exception 'KR097: Üretim teslimi reçete tüketim işareti taşımıyor (eski uygulama) — teslim kaydedilmedi. Uygulamayı yenileyip yeniden deneyin.' using errcode = 'KR097'; end if;
    if nullif(btrim(coalesce(f ->> 'uretimId', '')), '') is null or not exists (select 1 from public.uretim where id = f ->> 'uretimId') then
      raise exception 'KR097: Üretim fişinin üretim bağı yok ya da üretim sunucuda bulunamadı (%) — teslim kaydedilmedi. Sayfayı yenileyin.', coalesce(nullif(f ->> 'uretimId', ''), 'boş') using errcode = 'KR097'; end if;
    if exists (select 1 from jsonb_array_elements(coalesce(satirlar, '[]'::jsonb)) s0
                where nullif(btrim(coalesce(s0 ->> 'uretimId', '')), '') is not null and s0 ->> 'uretimId' <> f ->> 'uretimId') then
      raise exception 'KR097: Üretim fişinde başka bir üretime bağlı satır var — teslim kaydedilmedi.' using errcode = 'KR097'; end if;
  end if;
  -- SÜRÜM 13 — ÜRÜN DÜZEYİ RENK AÇIĞI (KR095; AÇIK-4). İŞARETTEN ve BAĞLI SATIRDAN ÖNCE: eski (işaretsiz) istemci ve reçete bağı taşımayan
  -- teslim de denetlenir. Adım adına ("Üretim") bakılmaz: üretimin ürününün reçetesinde kimlikli, hammaddesi kayıtlı satır VAR ve hiçbiri
  -- emrin mamul rengine (`rct_mamul_renk_uygun`, tüketimle aynı kimlik esaslı kural) uymuyorsa bu üretime teslim kabul edilmez. Reçetesiz
  -- ürün (sayılacak satır yok) ve ürün kartı olmayan üretim (numune) bugünkü yoldan geçer.
  if coalesce(f ->> 'tur', '') = 'Üretim' and nullif(btrim(coalesce(f ->> 'uretimId', '')), '') is not null then
    select urun_id, renk, case when jsonb_typeof(ek) = 'object' then ek else '{}'::jsonb end into u_urun, u_renk, u_ek from public.uretim where id = f ->> 'uretimId';
    if found then
      select u0.ad, case when jsonb_typeof(u0.recete) = 'array' then u0.recete else '[]'::jsonb end into mad, rec from public.urunler u0 where u0.id = u_urun;
      if found then
        select count(*), count(*) filter (where public.rct_mamul_renk_uygun(r, u_urun, u_renk, nullif(btrim(coalesce(u_ek ->> 'renkId', '')), '')))
          into pn, rn from jsonb_array_elements(coalesce(rec, '[]'::jsonb)) r
         where nullif(btrim(coalesce(r ->> 'id', '')), '') is not null and exists (select 1 from public.urunler h where h.id = r ->> 'hammaddeUrunId');
        -- İleti kısa, önemli kısım başta (istemciler ilk 160 karakteri gösterir).
        if pn > 0 and rn = 0 then
          raise exception 'KR095: Reçetede bu üretimin "%" rengine bağlı hiçbir satır yok — teslim kaydedilmedi. Reçeteye bu rengin satırlarını ekleyin (ürün: %, reçete satırı: %).',
            coalesce(u_renk, '?'), coalesce(mad, u_urun), pn using errcode = 'KR095'; end if;
      end if;
    end if;
  end if;
  if jsonb_array_length(bagli) = 0 and not isaret then return; end if;   -- eski istemci / reçetesiz fiş: bugünkü yol
  select count(distinct z), min(z) into un, uid_ from (
    select nullif(btrim(coalesce(s0 ->> 'uretimId', '')), '') as z from jsonb_array_elements(bagli) s0
    union all select nullif(btrim(coalesce(f ->> 'uretimId', '')), '')) q0 where z is not null;
  if un = 0 then return; end if;
  if un > 1 then
    raise exception 'KR093: Bir fişte birden çok üretim emrinin reçeteye bağlı tüketimi var — teslim kaydedilmedi, hiçbir şey yazılmadı.' using errcode = 'KR093'; end if;
  select urun_id, renk, siparis_no, case when jsonb_typeof(ek) = 'object' then ek else '{}'::jsonb end,
         case when jsonb_typeof(beden_miktarlari) = 'array' then beden_miktarlari else '[]'::jsonb end,
         case when jsonb_typeof(proses_ilerleme) = 'array' then proses_ilerleme else '[]'::jsonb end, to_jsonb(ambalaj)
    into u_urun, u_renk, u_no, u_ek, u_bm, u_pi, u_amb from public.uretim where id = uid_;
  if not found then return; end if;   -- bağlı satırda emir yoksa satır doğrulaması (KR086) zaten reddetti
  select u0.ad, case when jsonb_typeof(u0.recete) = 'array' then u0.recete else '[]'::jsonb end into mad, rec from public.urunler u0 where u0.id = u_urun;
  rec := coalesce(rec, '[]'::jsonb); mad := coalesce(mad, u_urun);
  if exists (select 1 from jsonb_array_elements(bagli) s0 where coalesce(public.rct_sayi(s0 -> 'miktar'), 0) >= 0) then
    raise exception 'KR093: Reçeteye bağlı satır tüketim (eksi miktar) olmalı — teslim kaydedilmedi, hiçbir şey yazılmadı.' using errcode = 'KR093'; end if;
  for pr in select distinct coalesce(s0 ->> 'receteProses', '') from jsonb_array_elements(bagli) s0
            union select coalesce(f -> 'ek' ->> 'proses', '') where isaret loop
    -- BAĞLAM: bu istekte teslim alınan iş ya da ara proses
    select count(*) into ne from jsonb_array_elements(coalesce(atamalar, '[]'::jsonb)) a
     where coalesce((a ->> 'tamamlandi_mi')::boolean, false) and a ->> 'uretim_id' = uid_ and coalesce(a ->> 'proses', '') = pr;
    if ne > 1 then
      raise exception 'KR093: "%" üretiminde "%" adımında aynı istekte birden çok iş teslim ediliyor — reçeteye bağlı tüketim hangi teslime ait belli değil; teslim kaydedilmedi, hiçbir şey yazılmadı.', coalesce(u_no, uid_), pr using errcode = 'KR093'; end if;
    tamir := false; tamir_h := '[]'::jsonb; dusuldu := false; verilen := '{}'::jsonb; dusulen := '[]'::jsonb; n := null; e := null;
    if ne = 1 then
      select a into n from jsonb_array_elements(atamalar) a
       where coalesce((a ->> 'tamamlandi_mi')::boolean, false) and a ->> 'uretim_id' = uid_ and coalesce(a ->> 'proses', '') = pr;
      select * into e from public.uretim_atamalari where id = n ->> 'id';
      if not found then
        raise exception 'KR093: Teslim alınan iş sunucuda yok (atama %) — teslim kaydedilmedi, hiçbir şey yazılmadı. Sayfayı yenileyin.', n ->> 'id' using errcode = 'KR093'; end if;
      select coalesce(jsonb_object_agg(z.bd, z.m), '{}'::jsonb) into dag from (
        select bd, sum(m) as m from (
          select kv.key as bd, public.rct_sayi(kv.value) as m from jsonb_each(case when jsonb_typeof(n -> 'sonuc' -> 'saglam') = 'object' then n -> 'sonuc' -> 'saglam' else '{}'::jsonb end) kv
          union all select y ->> 'beden', public.rct_sayi(y -> 'miktar') from jsonb_array_elements(case when jsonb_typeof(n -> 'sonuc' -> 'tamir') = 'array' then n -> 'sonuc' -> 'tamir' else '[]'::jsonb end) y
          union all select y ->> 'beden', public.rct_sayi(y -> 'miktar') from jsonb_array_elements(case when jsonb_typeof(n -> 'sonuc' -> 'hurda') = 'array' then n -> 'sonuc' -> 'hurda' else '[]'::jsonb end) y
        ) w where coalesce(bd, '') <> '' and m is not null group by bd having sum(m) > 0) z;
      for b, q in select key, value::numeric from jsonb_each_text(dag) loop
        if q > coalesce(public.rct_sayi(case when jsonb_typeof(e.beden_miktarlari) = 'object' then e.beden_miktarlari -> b end), 0) then
          raise exception 'KR093: "%" üretiminde "%" işinin teslimi % bedeninden % adet gösteriyor; iş bu bedenden % adet verilmiş — teslim kaydedilmedi, hiçbir şey yazılmadı. Sayfayı yenileyin.',
            coalesce(u_no, uid_), pr, b, q, coalesce(public.rct_sayi(case when jsonb_typeof(e.beden_miktarlari) = 'object' then e.beden_miktarlari -> b end), 0) using errcode = 'KR093'; end if;
      end loop;
      tamir := coalesce(e.tamir_mi, false);
      tamir_h := case when jsonb_typeof(e.tamir_hammaddeler) = 'array' then e.tamir_hammaddeler else '[]'::jsonb end;
      -- SÜRÜM 9: kalan işte karar ANAHTAR başına. Liste (ek.dusulenHammaddeler) varsa: listedeki anahtarın elle verilen toplamı önceki
      -- teslimde tamamen düşüldü (tüketim yok), öteki anahtarlar reçeteden bu teslimin adedi kadar. Liste YOKSA eski kalan iş (1.744.71
      -- öncesi; genel bayrak) → bugünkü gibi hiç tüketim (eski emirlere dokunulmaz).
      dusulen := case when jsonb_typeof(e.ek -> 'dusulenHammaddeler') = 'array' then e.ek -> 'dusulenHammaddeler' else '[]'::jsonb end;
      dusuldu := coalesce(e.ek ->> 'hammaddeDusuldu', '') = 'true' and jsonb_typeof(e.ek -> 'dusulenHammaddeler') is distinct from 'array';
      verilen := case when jsonb_typeof(e.ek -> 'verilenHammaddeler') = 'object' then e.ek -> 'verilenHammaddeler' else '{}'::jsonb end;
      isad := 'teslim edilen iş';
    else
      if not exists (select 1 from jsonb_array_elements(u_pi) y where coalesce(y ->> 'proses', '') = pr
                       and coalesce(nullif(btrim(coalesce(y ->> 'araProsesId', '')), ''), nullif(btrim(coalesce(y ->> 'araProsesCariId', '')), '')) is not null) then
        if not exists (select 1 from jsonb_array_elements(bagli) s0 where coalesce(s0 ->> 'receteProses', '') = pr) then continue; end if;
        raise exception 'KR092: "%" reçetesinin "%" adımı için reçeteye bağlı tüketim var ama bu istekte o adımın teslim edilen işi yok (ara proses de değil) — tüketim yalnız teslimle birlikte yapılır; teslim kaydedilmedi, hiçbir şey yazılmadı. Sayfayı yenileyip yeniden deneyin.', mad, pr using errcode = 'KR092'; end if;
      select coalesce(jsonb_object_agg(z.bd, z.m), '{}'::jsonb) into dag from (
        select y ->> 'beden' as bd, sum(public.rct_sayi(y -> 'miktar')) as m from jsonb_array_elements(u_bm) y
         where coalesce(y ->> 'beden', '') <> '' group by 1 having sum(public.rct_sayi(y -> 'miktar')) > 0) z;
      isad := 'ara proses (emrin tamamı)';
    end if;
    select coalesce(sum(value::numeric), 0) into toplam from jsonb_each_text(dag);
    dagmetin := coalesce((select string_agg(key || ' × ' || value, ', ' order by key) from jsonb_each_text(dag)), 'yok');
    -- BEKLENEN: güncel reçeteden (istemci 079 / 080 ile aynı seçim)
    bek := '{}'::jsonb; gruplar := '{}'::jsonb;
    pn := 0; rn := 0;
    if not dusuldu then
      for x in select r from jsonb_array_elements(rec) r where nullif(btrim(coalesce(r ->> 'id', '')), '') is not null and coalesce(r ->> 'proses', '') = pr loop
        hid := x ->> 'hammaddeUrunId';
        select kategori, coalesce(malzeme_tipi, '') into a_kat, a_tip from public.urunler where id = hid;
        if not found then continue; end if;
        if tamir and not (tamir_h ? hid) then continue; end if;
        pn := pn + 1;   -- sürüm 12: bu prosesin (tamirde: seçilen hammaddenin) kayıtlı hammaddeli reçete satırı
        if not public.rct_mamul_renk_uygun(x, u_urun, u_renk, nullif(btrim(coalesce(u_ek ->> 'renkId', '')), '')) then continue; end if;
        rn := rn + 1;   -- … ve emrin mamul rengine uyan
        -- SÜRÜM 16 — "BU RENKTE KULLANILMAZ" (AÇIK-8): kullanıcının bu mamul rengi için hammaddeyi BİLİNÇLİ olarak dışarıda bıraktığı satır
        -- (`kullanilmaz: true`). Grubu bu renk için KAPSAR (KR094 / KR096 / KR098 saymaz eksik), ama TÜKETİM BEKLENMEZ: miktarı ne olursa olsun
        -- beklenene girmez; böyle bir satıra bağlı tüketim gelirse aşağıda KR093 ("bu teslimde tüketilemez") ile reddedilir — tahminle tüketim yok.
        if coalesce(x ->> 'kullanilmaz', '') = 'true' then continue; end if;
        if btrim(coalesce(x ->> 'mamulBeden', '')) = 'Tüm Bedenler' then b := 'Tüm Bedenler'; adet := toplam;
        else b := public.rct_teslim_bedeni(x, u_urun, dag, u_ek -> 'olcuIdleri'); adet := coalesce(public.rct_sayi(dag -> b), 0); end if;
        -- ELLE VERİLEN (anahtar istemcideki gibi: hammadde | siparişin kutu rengi uygulanmış renk | boy)
        degisken := case when x ? 'ambalajDegisken' then coalesce(x ->> 'ambalajDegisken', '') = 'true' else coalesce(a_kat, '') <> 'Mamul' and a_tip = 'Ambalaj' end;
        tercih := case when jsonb_typeof(u_amb) = 'object' then u_amb else null end;
        -- SÜRÜM 16 — KUTU SEÇİMİ (KR099; kullanıcı: "kutu seçimi ambalajlama aşamasında yapılıyorsa kontrol o aşamada çalışsın; önceki üretim
        -- teslimlerini kutu henüz seçilmedi diye durdurmasın. Bilinçli 'kutusuz' seçim ile eksik kutu seçimi ayrı olsun"). Değişken ambalaj (kutu)
        -- satırı yalnız KENDİ adımında beklenir (bu döngü yalnız bu adımın satırları) — önceki adımların teslimi kutu yüzünden durmaz. Bu adımda:
        --   · emirde bilinçli "kutusuz" (ambalaj.kutusuz) → kutu TÜKETİLMEZ (satır kapsar, tüketim beklenmez; gelirse KR093)
        --   · kutu rengi seçilmiş (ambalaj.renk; eski kayıtta ambalaj.urunId ile) → o renk (aşağıda, değişmedi)
        --   · hiçbiri yoksa reçetedeki varsayılan renk TAHMİNLE tüketilmez → KR099: mamul / tüketim / işçilik / atama birlikte reddedilir.
        -- SÜRÜM 17 — OTOMATİK KUTU SEÇİM SAYILMAZ (2 Aralık; kullanıcı: "'İşi Ver' sırasında otomatik doldurulan varsayılan kutu, kullanıcının
        -- bilinçli kutu seçimi sayılmamalı. Sunucu, istemci ekranından bağımsız olarak bunu ayırt etmeli; mevcut açık işlerdeki otomatik kutu
        -- kayıtları da korumayı aşmamalı. Kaynağı belirsiz kayıtlarda tahmin yapma."). Sürüm 16 iş verilirken yazılan verilen anahtarını
        -- (hammadde | renk | boy) seçim sayıyordu; oysa "İşi Ver" dokunulmayan hücreye reçete beklentisini yazar ve kutu satırı o anda
        -- reçetedeki VARSAYILAN renkle girer. Bu anahtar hiçbir zaman bir renk SEÇİMİ taşımaz (iş verme ekranında renk seçilmez, yalnız miktar),
        -- elle mi otomatik mi yazıldığı da kayıttan anlaşılamaz. Bu yüzden seçim YALNIZ emirdeki ambalaj kaydıdır (renk ya da kutusuz);
        -- verilen anahtarı ne olursa olsun KR099'u aşmaz. Seçimden sonra verilen miktar, anahtarın rengi seçilen renkle aynıysa yine kullanılır.
        if degisken then
          if tercih is not null and coalesce(tercih ->> 'kutusuz', '') = 'true' then continue; end if;
          if (tercih is null or coalesce(tercih ->> 'renk', '') = '') and adet > 0 then
            raise exception 'KR099: "%" üretiminde "%" adımında kutu seçilmemiş ("%") — teslim kaydedilmedi. Üretim kartında kutu rengini ya da "Kutusuz"u seçin.',
              coalesce(u_no, uid_), pr, coalesce(x ->> 'hammaddeAd', hid) using errcode = 'KR099';
          end if;
        end if;
        if tercih is null or coalesce(tercih ->> 'renk', '') = '' then etkin := public.rct_js(x -> 'renk');
        elsif coalesce(tercih ->> 'urunId', '') <> '' then etkin := case when hid = tercih ->> 'urunId' then tercih ->> 'renk' else public.rct_js(x -> 'renk') end;
        else etkin := case when degisken then tercih ->> 'renk' else public.rct_js(x -> 'renk') end;
        end if;
        anahtar := hid || '|' || etkin || '|' || public.rct_js(x -> 'beden');
        birim := public.rct_sayi(x -> 'miktar');
        -- Elle verilen toplamı önceki kısmi teslimde düşülmüş anahtar: bu teslimde tüketilmez (sürüm 9).
        if dusulen ? anahtar then continue; end if;
        -- Elle verilen anahtar ADETTEN BAĞIMSIZ: toplamın tamamı işin ilk tesliminde, tek satırda (bu teslimde o bedeni olmasa da).
        if not (verilen ? anahtar and public.rct_sayi(verilen -> anahtar -> 'verilen') is not null) and adet <= 0 then continue; end if;
        if verilen ? anahtar and public.rct_sayi(verilen -> anahtar -> 'verilen') is not null then
          if not gruplar ? anahtar then gruplar := gruplar || jsonb_build_object(anahtar, round(public.rct_sayi(verilen -> anahtar -> 'verilen'), 6)); end if;
          bek := bek || jsonb_build_object(x ->> 'id', jsonb_build_object('grup', anahtar, 'beden', b, 'adet', adet));
        else
          if birim is null then continue; end if;
          -- SÜRÜM 18: ortak kural — round(round(birim, 6) × round(adet, 6), 6); 2 hane yuvarlama fazla / eksik düşüm yapıyordu.
          tutar := round(round(birim, 6) * round(adet, 6), 6);
          if tutar <= 0 then continue; end if;
          bek := bek || jsonb_build_object(x ->> 'id', jsonb_build_object('tutar', tutar, 'beden', b, 'adet', adet, 'birim', birim));
        end if;
      end loop;
    end if;
    -- SÜRÜM 12 — REÇETE AÇIĞI (KR094): prosesin reçete satırı VAR ama hiçbiri emrin mamul rengine uymuyor → beklenen boş kalır ve teslim
    -- yalnız mamul yazardı (canlı: silinen 10001'in teslimleri). Satır hiç yoksa (tüketimi olmayan proses) bugünkü meşru yol sürer.
    if pn > 0 and rn = 0 then
      -- İleti kısa ve önemli kısım başta: istemciler (1.744.90 / 1.744.92 / 1.744.93) ret iletisinin ilk 160 karakterini gösterir.
      raise exception 'KR094: Reçetede "%" adımının "%" rengine uyan satırı yok — teslim kaydedilmedi. Reçeteye bu rengin satırını ekleyin (ürün: %, adımın satırı: %).',
        pr, coalesce(u_renk, '?'), mad, pn using errcode = 'KR094'; end if;
    -- SÜRÜM 14 — BEDEN KAPSAMI (KR096; AÇIK-1). Bu teslimde adedi olan HER beden için: adımın emrin rengine uyan (beklenenle aynı aday
    -- kümesi: kimlikli, prosesi bu adım, hammaddesi kayıtlı; tamirde seçilen) her hammadde grubunda (hammadde + açıklama — istemcinin onay
    -- kapısı `receteKapsamEksikleri` ile aynı gruplama) o bedene düşen bir satır (`rct_teslim_bedeni`, ölçü KİMLİĞİYLE; kimlik yoksa ad) ya da
    -- "Tüm Bedenler" satırı olmalı. Yoksa o bedenin teslimi hammaddesiz yalnız mamul yazardı → mamul girişi ve tüketim birlikte reddedilir.
    -- Yalnız BU teslimin bedenlerine bakılır: 40 + 41'li emirde yalnız 41 teslim edilirken 40'ın kapsamı aranmaz (kısmi teslim meşru).
    -- Elle verilen ya da önceki kısmi teslimde düşülen hammadde (verilen / dusulen anahtarı) adetten bağımsızdır, gruba bakılmaz.
    -- Sürüm 16: grup KART başınadır (hammadde + açıklama + eklemeId — ekrandaki kart); aynı adımda aynı hammaddenin iki kartı ayrı denetlenir.
    if not dusuldu then
      select g.grup, d.key into kg, kb
        from jsonb_each(dag) d
        cross join (select distinct (r ->> 'hammaddeUrunId') || '|' || coalesce(r ->> 'aciklama', '') || '|' || coalesce(r ->> 'eklemeId', '') as grup from jsonb_array_elements(rec) r
                     where nullif(btrim(coalesce(r ->> 'id', '')), '') is not null and coalesce(r ->> 'proses', '') = pr
                       and exists (select 1 from public.urunler h where h.id = r ->> 'hammaddeUrunId')
                       and (not tamir or tamir_h ? (r ->> 'hammaddeUrunId'))
                       and public.rct_mamul_renk_uygun(r, u_urun, u_renk, nullif(btrim(coalesce(u_ek ->> 'renkId', '')), ''))) g
       where coalesce(public.rct_sayi(d.value), 0) > 0
         and not exists (select 1 from jsonb_object_keys(verilen) k where k like split_part(g.grup, '|', 1) || '|%')
         and not exists (select 1 from jsonb_array_elements_text(dusulen) k where k like split_part(g.grup, '|', 1) || '|%')
         and not exists (select 1 from jsonb_array_elements(rec) r
                          where nullif(btrim(coalesce(r ->> 'id', '')), '') is not null and coalesce(r ->> 'proses', '') = pr
                            and (r ->> 'hammaddeUrunId') || '|' || coalesce(r ->> 'aciklama', '') || '|' || coalesce(r ->> 'eklemeId', '') = g.grup
                            and public.rct_mamul_renk_uygun(r, u_urun, u_renk, nullif(btrim(coalesce(u_ek ->> 'renkId', '')), ''))
                            and (btrim(coalesce(r ->> 'mamulBeden', '')) = 'Tüm Bedenler'
                                 or public.rct_teslim_bedeni(r, u_urun, jsonb_build_object(d.key, 1), u_ek -> 'olcuIdleri') = d.key))
       order by d.key, g.grup limit 1;
      if found then
        select coalesce(ad, split_part(kg, '|', 1)) into hadi from public.urunler where id = split_part(kg, '|', 1);
        -- İleti kısa, önemli kısım başta (istemciler ilk 160 karakteri gösterir).
        raise exception 'KR096: Reçetede "%" adımında "%" için "%" bedeninin satırı yok — teslim kaydedilmedi. Reçeteye bu bedenin satırını ekleyin (ürün: %).',
          pr, coalesce(hadi, split_part(kg, '|', 1)), kb, mad using errcode = 'KR096';
      end if;
    end if;
    -- SÜRÜM 16 — HAMMADDE KARTI RENK KAPSAMI (KR098; AÇIK-8). Beklenen kartlar EMRİN RENGİNE UYAN satırlardan DEĞİL, adımın BÜTÜN satırlarından
    -- çıkarılır: adımdaki (kimlikli, prosesi bu adım, hammaddesi kayıtlı; tamirde seçilen) her KART — hammadde + açıklama + eklemeId; ekrandaki
    -- kart, istemcinin onay kapısıyla aynı (kullanıcı: "aynı adımda aynı hammaddeye ait kartlar bağımsız tüketim kalemleriyse her kart ayrı
    -- denetlenmeli": 4 MM ve 8 MM SÜNGER iki karttır) — emrin rengine uyan en az bir satır taşımalı: tüketen satır ya da "bu renkte kullanılmaz"
    -- satırı. Yoksa kart bu renkte EŞLEŞTİRİLMEMİŞTİR → mamul girişi, tüketim, işçilik ve atama birlikte reddedilir (fis_kes içinde, tek işlem).
    -- POZİSYON: "N. Renk" açıklamalı kart yalnız N'inci bileşeni OLAN mamul rengi için gereklidir (istemci `grupYeniRenkSatirlari` (b) ile aynı:
    -- "1004 - Kırmızı/Bej" iki bileşenli; "1028 - Siyah" ve düz "Siyah" tek bileşenli → "2. Renk" kartı aranmaz).
    -- DEĞİŞKEN AMBALAJ (kutu) artık muaf DEĞİL (kullanıcı: "kutu da denetlensin"); kart yalnız kendi adımında aranır. Emir bilinçli "kutusuz" ise
    -- (ambalaj.kutusuz) kutu kartı aranmaz.
    -- Muaf: önceki kısmi teslimde elle verilen toplamı düşülmüş hammadde (`dusulen`); eski kalan iş (`dusuldu`). Elle verilen muaf DEĞİL.
    -- ESKİ PARÇALI KARTLAR (aynı kullanım renklere göre iki karta bölünmüş) bu kuralda eksik görünür; OTOMATİK birleştirilmez — kurulumdan önce
    -- 129 ile listelenip kullanıcı kararıyla düzeltilir.
    if not dusuldu and exists (select 1 from jsonb_each(dag) d where coalesce(public.rct_sayi(d.value), 0) > 0) then
      select g.grup into kg
        from (select distinct (r ->> 'hammaddeUrunId') || '|' || coalesce(r ->> 'aciklama', '') || '|' || coalesce(r ->> 'eklemeId', '') as grup,
                     coalesce(r ->> 'aciklama', '') as aciklama, r ->> 'hammaddeUrunId' as ghid
                from jsonb_array_elements(rec) r
               where nullif(btrim(coalesce(r ->> 'id', '')), '') is not null and coalesce(r ->> 'proses', '') = pr
                 and exists (select 1 from public.urunler h where h.id = r ->> 'hammaddeUrunId')
                 and (not tamir or tamir_h ? (r ->> 'hammaddeUrunId'))) g
       where (not (g.aciklama similar to '[0-9]+. Renk')
              or case when coalesce(u_renk, '') ~ '^[0-9]+\s*-\s*\S'
                      then coalesce(array_length(string_to_array(substring(btrim(coalesce(u_renk, '')) from '^.+ - (.+)'), '/'), 1), 0) >= substring(g.aciklama from '^[0-9]+')::int
                      else substring(g.aciklama from '^[0-9]+')::int = 1 end)
         and not (coalesce(case when jsonb_typeof(u_amb) = 'object' then u_amb ->> 'kutusuz' end, '') = 'true'
                  and exists (select 1 from jsonb_array_elements(rec) r join public.urunler h on h.id = r ->> 'hammaddeUrunId'
                               where (r ->> 'hammaddeUrunId') || '|' || coalesce(r ->> 'aciklama', '') || '|' || coalesce(r ->> 'eklemeId', '') = g.grup
                                 and coalesce(r ->> 'proses', '') = pr
                                 and case when r ? 'ambalajDegisken' then coalesce(r ->> 'ambalajDegisken', '') = 'true'
                                          else coalesce(h.kategori, '') <> 'Mamul' and coalesce(h.malzeme_tipi, '') = 'Ambalaj' end))
         and not exists (select 1 from jsonb_array_elements_text(dusulen) k where k like g.ghid || '|%')
         and not exists (select 1 from jsonb_array_elements(rec) r
                          where nullif(btrim(coalesce(r ->> 'id', '')), '') is not null and coalesce(r ->> 'proses', '') = pr
                            and (r ->> 'hammaddeUrunId') || '|' || coalesce(r ->> 'aciklama', '') || '|' || coalesce(r ->> 'eklemeId', '') = g.grup
                            and public.rct_mamul_renk_uygun(r, u_urun, u_renk, nullif(btrim(coalesce(u_ek ->> 'renkId', '')), '')))
       order by g.grup limit 1;
      if found then
        select coalesce(ad, split_part(kg, '|', 1)) into hadi from public.urunler where id = split_part(kg, '|', 1);
        hadi := coalesce(hadi, split_part(kg, '|', 1)) || case when split_part(kg, '|', 2) <> '' then ' (' || split_part(kg, '|', 2) || ')' else '' end;
        -- İleti kısa, önemli kısım başta (istemciler ilk 160 karakteri gösterir).
        raise exception 'KR098: Reçetede "%" adımında "%" için "%" rengi eşleştirilmemiş — teslim kaydedilmedi. Reçetede bu hücreyi eşleştirin ya da "Bu renkte kullanılmaz" seçin (ürün: %).',
          pr, hadi, coalesce(u_renk, '?'), mad using errcode = 'KR098';
      end if;
    end if;
    -- KARŞILAŞTIRMA
    for s in select s0 from jsonb_array_elements(bagli) s0 where coalesce(s0 ->> 'receteProses', '') = pr loop
      rid := s ->> 'receteSatirId'; q := abs(public.rct_sayi(s -> 'miktar'));
      select r into x from jsonb_array_elements(rec) r where r ->> 'id' = rid limit 1;
      hadi := coalesce(x ->> 'hammaddeAd', s ->> 'urunId', '?');
      if not bek ? rid then
        if x is not null and dusulen ? (coalesce(x ->> 'hammaddeUrunId', '') || '|' || public.rct_js(x -> 'renk') || '|' || public.rct_js(x -> 'beden')) then
          raise exception 'KR093: "%" üretiminde "%" işinde "%" elle verilen toplamı ilk (kısmi) teslimde tamamen düşüldü — kalan teslimde yeniden tüketilmez; teslim kaydedilmedi, hiçbir şey yazılmadı. Sayfayı yenileyin.', coalesce(u_no, uid_), pr, hadi using errcode = 'KR093'; end if;
        if dusuldu then
          raise exception 'KR093: "%" üretiminde "%" işinin hammaddesi ilk (kısmi) teslimde düşüldü — kalan teslimde reçeteden ("%") yeniden tüketim yapılmaz; teslim kaydedilmedi, hiçbir şey yazılmadı. Sayfayı yenileyin.', coalesce(u_no, uid_), pr, hadi using errcode = 'KR093'; end if;
        if tamir and not (tamir_h ? (x ->> 'hammaddeUrunId')) then
          raise exception 'KR093: "%" üretiminin "%" tamir işinde "%" hammaddesi seçilmemiş — tamirde yalnız seçilen hammaddeler tüketilir; teslim kaydedilmedi, hiçbir şey yazılmadı.', coalesce(u_no, uid_), pr, hadi using errcode = 'KR093'; end if;
        raise exception 'KR093: "%" reçetesinde "%" satırı (mamul bedeni "%") bu teslimde tüketilemez — bu teslim (%): %. Satır bu teslimde olmayan bedenin satırı ya da reçete form açıkken değişmiş; sayfayı yenileyip yeniden deneyin. Teslim kaydedilmedi, hiçbir şey yazılmadı.',
          mad, hadi, coalesce(x ->> 'mamulBeden', '?'), isad, dagmetin using errcode = 'KR093'; end if;
      select count(*) into sayi from jsonb_array_elements(bagli) s0 where s0 ->> 'receteSatirId' = rid and coalesce(s0 ->> 'receteProses', '') = pr;
      if sayi > 1 then
        raise exception 'KR093: "%" reçetesinde "%" satırı bu teslimde % kez tüketiliyor — teslim kaydedilmedi, hiçbir şey yazılmadı.', mad, hadi, sayi using errcode = 'KR093'; end if;
      -- SÜRÜM 18: EŞİTLİK (tolerans yok). İstemci (v1.744.128) aynı kuralla hesaplar; farklı sonuç kabul edilmez.
      if bek -> rid ? 'tutar' and q <> (bek -> rid ->> 'tutar')::numeric then
        raise exception 'KR093: "%" reçetesinde "%" satırının tüketimi %; bu teslime göre % olmalı (birim % × % — %, bu teslim: %). Reçete form açıkken değişmiş olabilir; sayfayı yenileyip yeniden deneyin. Teslim kaydedilmedi, hiçbir şey yazılmadı.',
          mad, hadi, q, bek -> rid ->> 'tutar', bek -> rid ->> 'birim', bek -> rid ->> 'adet', bek -> rid ->> 'beden', dagmetin using errcode = 'KR093'; end if;
    end loop;
    for anahtar, gtut in select key, value::numeric from jsonb_each_text(gruplar) loop
      select count(*), coalesce(sum(abs(public.rct_sayi(s0 -> 'miktar'))), 0) into sayi, q from jsonb_array_elements(bagli) s0
       where coalesce(s0 ->> 'receteProses', '') = pr and (bek -> (s0 ->> 'receteSatirId') ->> 'grup') = anahtar;
      if (gtut > 0 and (sayi <> 1 or q <> gtut)) or (gtut <= 0 and sayi > 0) then   -- sürüm 18: eşitlik
        raise exception 'KR093: "%" üretiminde "%" işi verilirken "%" elle % verildi; bu teslimde tüketim % (% satır) — elle verilen miktar tek satırda tüketilir. Teslim kaydedilmedi, hiçbir şey yazılmadı.', coalesce(u_no, uid_), pr, split_part(anahtar, '|', 1), gtut, q, sayi using errcode = 'KR093'; end if;
    end loop;
    for rid in select key from jsonb_each(bek) where value ? 'tutar' loop
      if not exists (select 1 from jsonb_array_elements(bagli) s0 where s0 ->> 'receteSatirId' = rid and coalesce(s0 ->> 'receteProses', '') = pr) then
        select r into x from jsonb_array_elements(rec) r where r ->> 'id' = rid limit 1;
        raise exception 'KR093: "%" reçetesinde "%" satırı (mamul bedeni "%") bu teslimde tüketilmedi — bu teslim (%): %, beklenen tüketim %. Reçete form açıkken değişmiş olabilir; sayfayı yenileyip yeniden deneyin. Teslim kaydedilmedi, hiçbir şey yazılmadı.',
          mad, coalesce(x ->> 'hammaddeAd', '?'), coalesce(x ->> 'mamulBeden', '?'), isad, dagmetin, bek -> rid ->> 'tutar' using errcode = 'KR093'; end if;
    end loop;
    -- KALAN İŞ (sürüm 9): bu teslim kısmiyse aynı istekte açılan kalan iş (ek.kismiKalanKaynak = bu iş) elle verilen toplamı bu teslimde
    -- (ya da daha önce) tamamen düşülen anahtarları TAM olarak taşımalı: eksik liste ikinci teslimde elle verileni yeniden düşürür, fazla
    -- liste reçeteden düşülmesi gerekeni atlatır, listesiz (eski biçim) kalan iş reçeteden hiç düşmez. Kalan iş "verilen" de taşımaz.
    if n is not null and isaret then
      select count(*), min(a::text)::jsonb into kn, kl from jsonb_array_elements(coalesce(atamalar, '[]'::jsonb)) a
       where coalesce(a -> 'ek' ->> 'kismiKalanKaynak', '') = n ->> 'id' and a ->> 'uretim_id' = uid_
         and not exists (select 1 from public.uretim_atamalari a0 where a0.id = a ->> 'id');
      if kn > 1 then
        raise exception 'KR093: "%" üretiminde "%" işinin kısmi tesliminde birden çok kalan iş açılıyor — teslim kaydedilmedi, hiçbir şey yazılmadı.', coalesce(u_no, uid_), pr using errcode = 'KR093'; end if;
      if kn = 1 then
        select coalesce(jsonb_agg(distinct z order by z), '[]'::jsonb) into gerek from (
          select jsonb_array_elements_text(dusulen) z union select jsonb_object_keys(gruplar)) q;
        yazili := case when jsonb_typeof(kl -> 'ek' -> 'dusulenHammaddeler') = 'array'
                       then (select coalesce(jsonb_agg(distinct z order by z), '[]'::jsonb) from jsonb_array_elements_text(kl -> 'ek' -> 'dusulenHammaddeler') z) end;
        if dusuldu then gerek := null; end if;   -- eski kalan işin kalanı: eski biçim sürer (liste yok)
        if yazili is distinct from gerek or (jsonb_typeof(kl -> 'ek' -> 'verilenHammaddeler') = 'object' and kl -> 'ek' -> 'verilenHammaddeler' <> '{}'::jsonb) then
          raise exception 'KR093: "%" üretiminde "%" işinin kalan işi düşülen hammadde listesini yanlış taşıyor (yazılan %, olması gereken %) — kalan teslimde tüketim yanlış olurdu; teslim kaydedilmedi, hiçbir şey yazılmadı. Sayfayı yenileyin.',
            coalesce(u_no, uid_), pr, coalesce(yazili::text, 'liste yok'), coalesce(gerek::text, 'liste yok') using errcode = 'KR093'; end if;
      end if;
    end if;
  end loop;
end$$;

CREATE OR REPLACE FUNCTION public.rct_surum()
 RETURNS integer
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $$begin return 18; end$$;

commit;
