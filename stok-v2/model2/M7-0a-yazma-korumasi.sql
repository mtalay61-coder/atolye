-- M7-0a — YAZMA KORUMASI (mali gizlilik dilim 7-0a; YALNIZ YEREL). Canlıya / deneme projesine kurulmaz. OKUMA DEĞİŞMEZ.
-- Plan: wplan stok-v2/tasarim/238 (3. sürüm) + 239 (öneri, 4. sürüm kararları K-9…K-14). Ölçüm: test/inceleme/g70a (önce), g70b (sonra).
--
-- NEDEN. g70a ölçümü (15 Aralık): istemci ürün / cari satırını TAM gönderiyor ve elinde olmayan alanı `|| 0` / `|| {}` / `|| null` ile
-- dolduruyordu (035 `TABLO_SEMA`); `ek` (jsonb) her yazmada BÜTÜNÜYLE değişiyordu. Okuma gizlendiğinde (7-0b) bu, gizli fiyatı / ücreti
-- sıfırlar. Kullanıcı kararları (15 Aralık):
--   * gönderilmeyen ya da açıkça gizli işaretli alan korunur; boş / null otomatik gizli SAYILMAZ (yetkili gerçekten temizleyebilir);
--   * "Sunucu alanın gönderilmediğini açık null gönderilmesinden ayırabilmeli. Bunu normal tablo güncellemesinden anlayamıyorsa alan bilgisi
--     taşıyan kontrollü yazma işlevi kullan; tetikleyicinin bunu kendiliğinden ayırt ettiğini varsayma. JSON içindeki gönderilmeyen diğer
--     anahtarlar da korunmalı.";
--   * sunucu istemcinin "gizli" beyanını yetki yerine KULLANMAZ (bu paket gizli listesini hiç okumaz; yetki kuralları b3a / b3a2 aynen);
--   * mevcut düzenleme korumaları ilk aşamada çalışır; yetkisiz değişiklik yalnız günlüğe yazılıp KABUL EDİLMEZ (b3a2 reddi aynen).
--
-- NE KURULUR.
--   1) `korumali_ek(eski, yama, sil)` — saf yardımcı: `ek`in ANAHTAR DÜZEYİNDE güncellenmesi. Yamada olmayan anahtar ESKİ değerini korur;
--      yamada JSON null olan ya da `sil` listesindeki anahtar kalkar; öteki yama anahtarları yazılır.
--   2) `korumali_yaz(p_tablo, p_satirlar)` — ALAN BİLGİSİ TAŞIYAN kontrollü yazma işlevi (urunler, cariler, uretim ana satırları). Her satır
--      { alanlar: {sütun: değer …}, kosul_surum?: n, ek_yama?: {…}, ek_sil?: [...] }. Yalnız `alanlar`da ANAHTARI OLAN sütun yazılır
--      (anahtar yok = gönderilmedi = dokunulmaz; anahtar var + null = açık null). `ek` yalnız `ek_yama` / `ek_sil` ile, anahtar düzeyinde.
--      `kosul_surum` varsa sürüm koşullu UPDATE (PATCH `surum=eq.N` ile aynı: tutmazsa satır DÖNMEZ → istemci çakışma yolunu izler); yoksa
--      ekle-ya-da-güncelle (POST merge-duplicates ile aynı, ama yalnız gönderilen sütunlar). SECURITY INVOKER: RLS, b3a / b3a2 ve öteki
--      bütün tetikleyiciler normal PATCH'teki gibi çalışır — yetki genişlemez, yeni istisna yok.
--      7-0a TAMAMLAMA (15 Aralık, ölçüm test/inceleme/g70c-iki-istemci-sonuc.txt):
--      · Satır önce KİLİTLENİR (`select … for update`); karar kilit altında verilir.
--      · `kosul_surum` tutmuyorsa ya da satır yoksa UPDATE HİÇ YAPILMAZ (0 satırlık UPDATE de deyim düzeyindeki `degisiklik_izle`
--        tetikleyicisini çalıştırıp sayaç artırıyordu — yanıt kaybında çift yan etki).
--      · Sürümsüz öğe ALAN DÜZEYİNDE: istemci `degisen` / `beklenen` (sütun) ve `ek_degisen` / `ek_beklenen` (ek anahtarı) gönderir.
--        Her aday için: güncel = yeni → zaten yazılmış, atla; güncel = beklenen eski → uygula; ikisi de değil → ÇAKIŞMA: satıra hiçbir şey
--        yazılmaz, kimlik dönmez (istemci çakışma yolu). Bayat istemci başkasının güncel fiyatını / adını EZEMEZ.
--      · Uygulanacak değişiklik yoksa UPDATE yapılmaz (yanıt kaybı sonrası aynı içerik: sürüm / sayaç / günlük artmaz), kimlik döner.
--      · Yazım kimliği (`ek.__yz`) karşılaştırılmaz; yalnız gerçek değişiklikle birlikte yazılır.
--      · `degisen` göndermeyen eski istemci (1.744.923): gönderilen her sütun / yama anahtarı aday, eski değer denetimi YOK (eski kural),
--        yalnız "değişiklik yoksa yazma yok" geçerli. Satır yoksa EKLEME `alanlar` ile (tam satır).
--   3) `tanimlar` için `a0_tanim_gizli_anahtar_koru` (BEFORE UPDATE, b3a2'den ÖNCE çalışsın diye "a0_"): Tanımlar tek satır jsonb'dir ve
--      istemci (030 `tekilYaz`) bütün `veri`yi PATCH'ler. JSON'da "anahtar yok" ile "anahtar var, değeri null" AYRI şeylerdir; bu tetikleyici
--      yalnız birinciye bakar: iki tarafta da (eski ve yeni) bulunan bir öğede mali anahtar YENİ değerde HİÇ YOKSA eski değer geri konur.
--      Kapsam (ölçülen ve istemcinin anahtarı hiç SİLMEDİĞİ alanlar — temizleme 0 yazar, anahtarı kaldırmaz; 130 / 100 okundu):
--        bolumler[id].personel[cariId].maas · araProsesler[id].ucret · fiyatGruplari[id].marj
--      Öğenin kendisini silmek (bölümden personel çıkarmak, ara prosesi silmek) bugünkü modül kuralına bağlı kalır — öğe silmesi anahtar
--      eksikliği değildir. Değer DEĞİŞTİRME yetkisi bu pakette değişmez (B6 açık bulgusu: `bolumler` maaşı b3a2'de hâlâ yetki denetimsiz —
--      ayrı karar, 7a).
--
-- NE KURULMAZ: görme izni (`gorebilir`), maskeli okuma, yeni yetki kuralı, model 1 / model 2 yazıcı gövdesi değişikliği. Alt kayıtlar
-- (siparis_kalemleri.fiyat, uretim_atamalari.tamir_ucret) için yeni sunucu kodu GEREKMEZ: `alt_yaz` zaten satır başına yalnız gönderilen
-- sütunları yazıyor (den210 gövdesi okundu); REST yolunda istemci gönderilen sütun kümesine göre ayrı istek atar (040).
--
-- ÖNKOŞUL: den210 (canlıya hizalı) şablonu. İdempotent (create or replace / drop if exists).

begin;

create or replace function public.korumali_ek(p_eski jsonb, p_yama jsonb, p_sil text[])
returns jsonb
language sql
immutable
set search_path = public
as $$
  -- Eski `ek` nesne değilse (null / bozuk) boş nesneden başlanır. Yamadaki JSON null "bu anahtarı kaldır" demektir: okuma tarafı (045
  -- `ekiKokeAc`) null ile yokluğu zaten aynı okur; saklanan null'u tutmak "yok" ile "boş" arasında ikinci bir anlam yaratırdı.
  select coalesce(jsonb_object_agg(e.key, e.value), '{}'::jsonb)
    from jsonb_each(
           (case when jsonb_typeof(p_eski) = 'object' then p_eski else '{}'::jsonb end)
           || (case when jsonb_typeof(p_yama) = 'object' then p_yama else '{}'::jsonb end)) e
   where e.value <> 'null'::jsonb
     and e.key <> all (coalesce(p_sil, '{}'::text[]))
$$;

create or replace function public.korumali_yaz(p_tablo text, p_satirlar jsonb)
returns table(id text)
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_satir jsonb;
  v_alanlar jsonb;
  v_id text;
  v_kosul int;
  v_ek_var boolean;
  v_yama jsonb;
  v_sil text[];
  v_kolonlar text[];
  v_bilinmeyen text;
  v_set text;
  v_ins text;
  v_sql text;
  v_donen text;
  -- alan düzeyinde (sürümsüz) yazma — 7-0a tamamlama (g70c)
  v_eski jsonb;          -- satırın kilitli güncel hâli (to_jsonb)
  v_yeni_t jsonb;        -- gönderilen alanlar, sütun türüne çevrilmiş
  v_bek jsonb;           -- istemcinin dayandığı eski değerler (sütun → değer), türüne çevrilmiş
  v_bek_var boolean;
  v_degisen text[];      -- yazılacak aday sütunlar
  v_ek_degisen text[];   -- yazılacak aday `ek` anahtarları
  v_ek_bek jsonb;
  v_uygula text[];
  v_ek_uygula jsonb;
  v_sil_uygula text[];
  v_cakisma boolean;
  v_k text;
  v_su jsonb; v_ye jsonb; v_es jsonb;
  v_kanca jsonb;         -- M7-0b1 fiyat gizliliği kancası (aşağıda)
begin
  -- Yalnız 7-0a'nın korunan alanlarını taşıyan model 1 ana tabloları. Başka tablo bu yoldan yazılmaz (genel bir "her tabloya yaz" kapısı
  -- açılmasın); öteki tablolar bugünkü PATCH / POST yolunda kalır.
  if p_tablo is null or p_tablo not in ('urunler', 'cariler', 'uretim') then
    raise exception 'KR164: korumali_yaz bu tabloyu yazmaz (%) — kayıt değiştirilmedi', coalesce(p_tablo, '∅') using errcode = 'KR164';
  end if;
  if jsonb_typeof(p_satirlar) <> 'array' then
    raise exception 'KR164: korumali_yaz satır listesi bekliyor — kayıt değiştirilmedi' using errcode = 'KR164';
  end if;

  for v_satir in select x from jsonb_array_elements(p_satirlar) x loop
    v_alanlar := v_satir -> 'alanlar';
    if jsonb_typeof(v_alanlar) <> 'object' or coalesce(v_alanlar ->> 'id', '') = '' then
      raise exception 'KR164: % satırında kimlik / alan listesi yok — kayıt değiştirilmedi', p_tablo using errcode = 'KR164';
    end if;
    v_id := v_alanlar ->> 'id';
    -- `ek` yalnız anahtar düzeyinde yazılır: bütün `ek`i alanlarda göndermek tam da kapatılan yol (eksik anahtar = silinir) olurdu.
    if v_alanlar ? 'ek' then
      raise exception 'KR164: % % — `ek` bütün olarak yazılamaz, ek_yama / ek_sil kullanılır; kayıt değiştirilmedi', p_tablo, v_id using errcode = 'KR164';
    end if;
    -- Tanınmayan alan SESSİZCE atlanmaz (alt_yaz KR010 ile aynı ilke): yazım hatası / şema farkı kayıp sayılırdı.
    select string_agg(k, ', ') into v_bilinmeyen
      from (select jsonb_object_keys(v_alanlar) k
            union select jsonb_array_elements_text(case when jsonb_typeof(v_satir -> 'degisen') = 'array' then v_satir -> 'degisen' else '[]'::jsonb end)
            union select jsonb_object_keys(case when jsonb_typeof(v_satir -> 'beklenen') = 'object' then v_satir -> 'beklenen' else '{}'::jsonb end)) s
     where not exists (select 1 from pg_attribute a
                        where a.attrelid = format('public.%I', p_tablo)::regclass and a.attname = k and a.attnum > 0 and not a.attisdropped);
    if v_bilinmeyen is not null then
      raise exception 'KR164: % % — tanınmayan alan (%); kayıt değiştirilmedi', p_tablo, v_id, v_bilinmeyen using errcode = 'KR164';
    end if;
    select array_agg(k order by k) into v_kolonlar from jsonb_object_keys(v_alanlar) k where k <> 'id';
    v_kosul := case when jsonb_typeof(v_satir -> 'kosul_surum') = 'number' then (v_satir ->> 'kosul_surum')::int end;
    v_ek_var := (v_satir ? 'ek_yama') or jsonb_typeof(v_satir -> 'ek_sil') = 'array';
    v_yama := case when jsonb_typeof(v_satir -> 'ek_yama') = 'object' then v_satir -> 'ek_yama' else '{}'::jsonb end;
    v_sil := case when jsonb_typeof(v_satir -> 'ek_sil') = 'array'
                  then array(select jsonb_array_elements_text(v_satir -> 'ek_sil')) else '{}'::text[] end;

    -- Satır kilitlenip okunur (her iki dal): koşul / alan karşılaştırması ile güncelleme arasında başka yazma giremez.
    execute format('select to_jsonb(t) from public.%I t where t.id::text = $1 for update', p_tablo) into v_eski using v_id;
    -- FİYAT GİZLİLİĞİ KANCASI (16 Aralık, 7-0b-1 K2 — test/inceleme/g7b3 "eşitlik kâhini"): M7-0b1 kuruluysa satır, karşılaştırmadan
    -- ÖNCE çağıranın görme iznine göre denetlenir ve güncel hâl MASKELİ alınır. Neden: aşağıdaki alan düzeyi kural (güncel = beklenen ise
    -- yaz, değilse çakışma) ve tetikleyicinin "değer değişti mi" denetimi gizli değeri kullanıyordu; fiyatsız kullanıcı doğru ve yanlış
    -- tahminle iki farklı yanıt alıp gizli fiyatı doğrulayabiliyordu. Kanca gizli alanı ANAN isteği değere bakmadan reddeder (KR167),
    -- sıfır / boş gizli tekil alanı yok sayar, karşılaştırmayı görünen hâlle yaptırır. M7-0b1 yoksa (yalnız 7-0a) hiçbir şey değişmez.
    if to_regprocedure('public.mg__korumali_on(text, jsonb, jsonb)') is not null then
      execute 'select public.mg__korumali_on($1, $2, $3)' into v_kanca using p_tablo, v_satir, v_eski;
      v_satir := v_kanca -> 'satir';
      v_eski := case when jsonb_typeof(v_kanca -> 'eski') = 'object' then v_kanca -> 'eski' end;
      v_alanlar := v_satir -> 'alanlar';
      select array_agg(k order by k) into v_kolonlar from jsonb_object_keys(v_alanlar) k where k <> 'id';
    end if;

    if v_kosul is not null then
      -- SÜRÜM KOŞULLU GÜNCELLEME (PATCH `id=eq.X&surum=eq.N` karşılığı). Koşul tutmazsa (ya da satır yoksa) UPDATE HİÇ ÇALIŞTIRILMAZ
      -- (7-0a tamamlama, g70c R ölçümü): değişiklik sayacı (`degisiklik_izle`) DEYİM düzeyinde tetikleyicidir, 0 satırlık UPDATE'te de
      -- çalışıp sayacı artırıyor, öteki cihazları boşuna yoklamaya sokuyordu (yanıt kaybı sonrası "kendi yazmamız" tanınırken sayaç +2).
      if v_eski is null or (v_eski ->> 'surum')::int is distinct from v_kosul then continue; end if;
      v_set := concat_ws(', ',
        (select string_agg(format('%I = r.%I', k, k), ', ') from unnest(coalesce(v_kolonlar, '{}'::text[])) k),
        case when v_ek_var then 'ek = public.korumali_ek(t.ek, $2, $3)' end);
      -- Hiçbir alan yoksa bile sürüm tetikleyicisi satırı ilerletir; bugünkü PATCH ile aynı (istemci her yazmada `surum` gönderiyor).
      if v_set = '' then v_set := 'id = t.id'; end if;
      v_sql := format('update public.%I t set %s from jsonb_populate_record(null::public.%I, $1) r '
                      || 'where t.id::text = $4 and t.surum = $5 returning t.id::text', p_tablo, v_set, p_tablo);
      v_donen := null;
      execute v_sql into v_donen using v_alanlar, v_yama, v_sil, v_id, v_kosul;
    elsif v_eski is null then
      -- YENİ SATIR: gönderilen bütün alanlarla eklenir (gönderilmeyen sütun tablo varsayılanı). `insert … on conflict do update`
      -- KULLANILMAZ: PostgreSQL NOT NULL denetimini çakışma çözülmeden önce önerilen ekleme satırında yapar (g70t'de ölçüldü). İki istemci
      -- aynı yeni kimliği aynı anda eklerse ikincisi benzersizlik hatasıyla DÜŞER (sessiz üzerine yazma yok).
      v_ins := (select string_agg(format('%I', k), ', ') from unnest(array_prepend('id', coalesce(v_kolonlar, '{}'::text[]))) k);
      v_sql := format('insert into public.%I (%s%s) select %s%s from jsonb_populate_record(null::public.%I, $1) r returning id::text',
                      p_tablo, v_ins, case when v_ek_var then ', ek' end,
                      (select string_agg(format('r.%I', k), ', ') from unnest(array_prepend('id', coalesce(v_kolonlar, '{}'::text[]))) k),
                      case when v_ek_var then ', public.korumali_ek(null, $2, $3)' end,
                      p_tablo);
      v_donen := null;
      execute v_sql into v_donen using v_alanlar, v_yama, v_sil;
    else
      -- VAR OLAN SATIR, SÜRÜMÜ BİLİNMİYOR — ALAN DÜZEYİNDE (7-0a tamamlama, kullanıcı 15 Aralık: "bayat mali yazma güncel fiyatı ezmemeli";
      -- g70c ölçümü: sürümsüz yolda istemci satırın TAMAMINI gönderiyordu, iki istemci yarışında 12 senaryonun 8'inde başkasının adı / güncel
      -- fiyatı bayat değerle ezildi). Kural, her aday sütun / `ek` anahtarı için ayrı:
      --   · güncel = gönderilen  → zaten yazılmış (yanıtı kaybolan kendi yazmamız ya da aynı değişiklik): DOKUNULMAZ;
      --   · güncel = istemcinin dayandığı eski değer (`beklenen`) → yazılır;
      --   · ikisi de değil → başka biri değiştirmiş: satır HİÇ YAZILMAZ, kimlik DÖNMEZ (istemci çakışma yolunu izler — ezme yok).
      -- `beklenen`de olmayan aday (istemcinin tabanı yok) eski kuralla yazılır (güncelden farklıysa). Aday listesi `degisen` / `ek_degisen`
      -- verilmediyse gönderilen bütün sütunlar / yama anahtarlarıdır (eski 1.744.923 biçimi). Hiçbir aday yazılmayacaksa UPDATE ÇALIŞMAZ:
      -- aynı içeriğin ikinci kez gönderilmesi sürümü, değişiklik sayacını ve tetikleyicileri bir daha işletmez (g70c R': sürüm +2, sayaç +2).
      execute format('select to_jsonb(jsonb_populate_record(null::public.%I, $1))', p_tablo) into v_yeni_t using v_alanlar;
      v_bek_var := jsonb_typeof(v_satir -> 'beklenen') = 'object';
      if v_bek_var then
        execute format('select to_jsonb(jsonb_populate_record(null::public.%I, $1))', p_tablo) into v_bek using v_satir -> 'beklenen';
      end if;
      v_degisen := case when jsonb_typeof(v_satir -> 'degisen') = 'array'
                        then array(select jsonb_array_elements_text(v_satir -> 'degisen')) else coalesce(v_kolonlar, '{}'::text[]) end;
      v_ek_degisen := case when jsonb_typeof(v_satir -> 'ek_degisen') = 'array'
                           then array(select jsonb_array_elements_text(v_satir -> 'ek_degisen')) else array(select jsonb_object_keys(v_yama)) end;
      v_ek_bek := case when jsonb_typeof(v_satir -> 'ek_beklenen') = 'object' then v_satir -> 'ek_beklenen' end;
      v_uygula := '{}'; v_ek_uygula := '{}'::jsonb; v_sil_uygula := '{}'; v_cakisma := false;
      foreach v_k in array v_degisen loop
        continue when v_k = 'id' or not (v_alanlar ? v_k);
        v_su := coalesce(v_eski -> v_k, 'null'::jsonb); v_ye := coalesce(v_yeni_t -> v_k, 'null'::jsonb);
        continue when v_su = v_ye;
        if v_bek_var and (v_satir -> 'beklenen') ? v_k then
          v_es := coalesce(v_bek -> v_k, 'null'::jsonb);
          if v_su <> v_es then v_cakisma := true; exit; end if;
        end if;
        v_uygula := v_uygula || v_k;
      end loop;
      if not v_cakisma then
        foreach v_k in array v_ek_degisen loop
          continue when not (v_yama ? v_k);
          v_su := coalesce(v_eski -> 'ek' -> v_k, 'null'::jsonb); v_ye := coalesce(v_yama -> v_k, 'null'::jsonb);
          -- Yazım kimliği (`__yz`) içerik değildir: tek başına güncelleme sebebi olmaz, karşılaştırılmaz (aşağıda içerikle birlikte yazılır).
          continue when v_k = '__yz' or v_su = v_ye;
          if v_ek_bek is not null and v_ek_bek ? v_k and v_su <> coalesce(v_ek_bek -> v_k, 'null'::jsonb) then v_cakisma := true; exit; end if;
          v_ek_uygula := v_ek_uygula || jsonb_build_object(v_k, v_yama -> v_k);
        end loop;
      end if;
      if not v_cakisma then
        foreach v_k in array v_sil loop
          continue when not coalesce((v_eski -> 'ek') ? v_k, false);
          if v_ek_bek is not null and v_ek_bek ? v_k and (v_eski -> 'ek' -> v_k) <> coalesce(v_ek_bek -> v_k, 'null'::jsonb) then v_cakisma := true; exit; end if;
          v_sil_uygula := v_sil_uygula || v_k;
        end loop;
      end if;
      if v_cakisma then continue; end if;   -- başkası değiştirmiş: yazılmaz, kimlik dönmez
      if cardinality(v_uygula) = 0 and v_ek_uygula = '{}'::jsonb and cardinality(v_sil_uygula) = 0 then
        v_donen := v_id;                    -- değişecek bir şey yok: UPDATE yok, yan etki yok
      else
        if v_yama ? '__yz' then v_ek_uygula := v_ek_uygula || jsonb_build_object('__yz', v_yama -> '__yz'); end if;
        v_set := concat_ws(', ',
          (select string_agg(format('%I = r.%I', k, k), ', ') from unnest(v_uygula) k),
          case when v_ek_uygula <> '{}'::jsonb or cardinality(v_sil_uygula) > 0 then 'ek = public.korumali_ek(t.ek, $2, $3)' end);
        v_sql := format('update public.%I t set %s from jsonb_populate_record(null::public.%I, $1) r '
                        || 'where t.id::text = $4 returning t.id::text', p_tablo, v_set, p_tablo);
        v_donen := null;
        execute v_sql into v_donen using v_alanlar, v_ek_uygula, v_sil_uygula, v_id;
      end if;
    end if;
    if v_donen is not null then
      id := v_donen;
      return next;
    end if;
  end loop;
end $$;

revoke all on function public.korumali_yaz(text, jsonb) from public;
revoke all on function public.korumali_yaz(text, jsonb) from anon;
grant execute on function public.korumali_yaz(text, jsonb) to authenticated;
grant execute on function public.korumali_ek(jsonb, jsonb, text[]) to authenticated;

-- TANIMLAR: eksik mali anahtar eski değerini korur (yukarıdaki 3). Saf yardımcı: `liste` içindeki her öğe `kimlik` alanıyla eski listedeki
-- öğeye eşlenir; eşlenen öğede `anahtar` yeni öğede HİÇ YOKSA eskisi eklenir. Liste değilse olduğu gibi döner.
create or replace function public.tanim_eksik_anahtar_koru(p_yeni jsonb, p_eski jsonb, p_kimlik text, p_anahtar text)
returns jsonb
language sql
immutable
set search_path = public
as $$
  select case
    when jsonb_typeof(p_yeni) <> 'array' or jsonb_typeof(p_eski) <> 'array' then p_yeni
    else coalesce((
      select jsonb_agg(
               case when jsonb_typeof(y.o) = 'object' and not (y.o ? p_anahtar) and coalesce(y.o ->> p_kimlik, '') <> ''
                         and e.o is not null and e.o ? p_anahtar
                    then y.o || jsonb_build_object(p_anahtar, e.o -> p_anahtar)
                    else y.o end
               order by y.n)
        from jsonb_array_elements(p_yeni) with ordinality y(o, n)
        left join lateral (
          select x.o from jsonb_array_elements(p_eski) x(o)
           where jsonb_typeof(x.o) = 'object' and x.o ->> p_kimlik = y.o ->> p_kimlik
           limit 1) e on true), '[]'::jsonb)
  end
$$;

create or replace function public.a0_tanim_gizli_anahtar_koru()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_bolumler jsonb;
begin
  if jsonb_typeof(new.veri) <> 'object' or jsonb_typeof(old.veri) <> 'object' then return new; end if;
  -- bolumler[id].personel[cariId].maas — önce bölüm eşlenir, sonra bölümün personel listesi.
  if jsonb_typeof(new.veri -> 'bolumler') = 'array' and jsonb_typeof(old.veri -> 'bolumler') = 'array' then
    select coalesce(jsonb_agg(
             case when jsonb_typeof(b.o) = 'object' and eb.o is not null and jsonb_typeof(b.o -> 'personel') = 'array'
                  then jsonb_set(b.o, '{personel}', public.tanim_eksik_anahtar_koru(b.o -> 'personel', eb.o -> 'personel', 'cariId', 'maas'))
                  else b.o end
             order by b.n), '[]'::jsonb)
      into v_bolumler
      from jsonb_array_elements(new.veri -> 'bolumler') with ordinality b(o, n)
      left join lateral (
        select x.o from jsonb_array_elements(old.veri -> 'bolumler') x(o)
         where jsonb_typeof(x.o) = 'object' and jsonb_typeof(b.o) = 'object' and x.o ->> 'id' = b.o ->> 'id' and coalesce(b.o ->> 'id', '') <> ''
         limit 1) eb on true;
    new.veri := jsonb_set(new.veri, '{bolumler}', v_bolumler);
  end if;
  if new.veri ? 'araProsesler' then
    new.veri := jsonb_set(new.veri, '{araProsesler}', public.tanim_eksik_anahtar_koru(new.veri -> 'araProsesler', old.veri -> 'araProsesler', 'id', 'ucret'));
  end if;
  if new.veri ? 'fiyatGruplari' then
    new.veri := jsonb_set(new.veri, '{fiyatGruplari}', public.tanim_eksik_anahtar_koru(new.veri -> 'fiyatGruplari', old.veri -> 'fiyatGruplari', 'id', 'marj'));
  end if;
  return new;
end $$;

drop trigger if exists a0_tanim_gizli_anahtar_koru on public.tanimlar;
create trigger a0_tanim_gizli_anahtar_koru before update on public.tanimlar
  for each row execute function public.a0_tanim_gizli_anahtar_koru();

commit;
