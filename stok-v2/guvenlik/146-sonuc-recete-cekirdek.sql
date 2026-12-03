-- =====================================================================================================================
--  146 — SİPARİŞ REÇETESİ: SONUÇ REÇETESİ ÇEKİRDEĞİ (sunucu karşılığı) — 145 tasarımı, Aşama 1.
--
--  *** KURULMAZ. *** Yalnız yerel sınama içindir (test/birim-sonuc-recete-esdeger.js). Canlıya yükleme ayrı onay ister (Aşama 7).
--  Hiçbir tabloya yazmaz, hiçbir tabloyu okumaz: bütün girdi parametrededir. Aşama 2'de sunucu girdiyi KENDİ tablolarından kuracak
--  (urunler.recete, siparis_recete_degisiklik, stk_varyant); istemcinin gönderdiği satırlar hiçbir zaman kullanılmaz.
--
--  İstemcideki src/056-siparis-recete.jsx (srec*) ile satır satır aynı kuralı uygular. Aynı girdide aynı satırları, aynı hataları
--  (kod + başvuru) ve aynı ÖZETİ (SHA-256) üretmesi zorunludur; eşdeğerlik rastgele kurgularla sınanır.
--
--  Sözleşme notları (iki tarafın bayt bayt aynı olması için):
--    · Sıralama kimliğe göre, COLLATE "C" (bayt sırası). Kimlikler ASCII'dir.
--    · Miktar en çok 6 ondalık taşır (fazlası Aşama 2'de kayıtta reddedilir); özet metni trim_scale(round(x, 6)).
--    · Alan ayırıcı chr(31), satır ayırıcı chr(10); metin UTF-8.
--  SQL Editor kuralı: dosyada düz "$" yalnız "$$" olarak geçer.
-- =====================================================================================================================

-- JS: x === null || x === undefined ? "" : String(x)
create or replace function srec_m(j jsonb) returns text language sql immutable as $$
  select case when j is null or jsonb_typeof(j) = 'null' then '' else j #>> '{}' end
$$;

-- JS doğruluk değeri (truthy): null / false / 0 / "" yanlış.
create or replace function srec_dolu(j jsonb) returns boolean language sql immutable as $$
  select case when j is null then false
              when jsonb_typeof(j) = 'null' then false
              when jsonb_typeof(j) = 'boolean' then (j #>> '{}')::boolean
              when jsonb_typeof(j) = 'number' then (j #>> '{}')::numeric <> 0
              when jsonb_typeof(j) = 'string' then (j #>> '{}') <> ''
              else true end
$$;

-- JS srecSayi: Number(x || 0), 6 ondalık. Sayı olmayan → 0.
create or replace function srec_sayi(j jsonb) returns numeric language sql immutable as $$
  select trim_scale(round(case when j is null then 0
              when jsonb_typeof(j) = 'number' then (j #>> '{}')::numeric
              when jsonb_typeof(j) = 'string' and coalesce(length(substring(btrim(j #>> '{}') from '^-?[0-9]+(?:[.][0-9]+)?')), -1) = length(btrim(j #>> '{}'))
                then btrim(j #>> '{}')::numeric
              else 0 end, 6))
$$;

create or replace function srec_sayi_metni(n numeric) returns text language sql immutable as $$
  select trim_scale(round(coalesce(n, 0), 6))::text
$$;

create or replace function srec_hammadde(kat jsonb, p_id text) returns jsonb language sql immutable as $$
  select h from jsonb_array_elements(case when jsonb_typeof(kat -> 'hammaddeler') = 'array' then kat -> 'hammaddeler' else '[]'::jsonb end)
         with ordinality t(h, i)
   where h ->> 'id' = p_id order by i limit 1
$$;

-- Varyant kimliği = (hammadde, renk kimliği | boş, ölçü kimliği | boş); katalog sırasındaki İLK kayıt (JS find ile aynı).
create or replace function srec_varyant(kat jsonb, p_hid text, p_renk text, p_olcu text) returns jsonb language sql immutable as $$
  select v from jsonb_array_elements(case when jsonb_typeof(kat -> 'varyantlar') = 'array' then kat -> 'varyantlar' else '[]'::jsonb end)
         with ordinality t(v, i)
   where v ->> 'hammaddeId' = p_hid and srec_m(v -> 'renkId') = coalesce(p_renk, '') and srec_m(v -> 'olcuId') = coalesce(p_olcu, '')
   order by i limit 1
$$;

create or replace function srec_varyant_kimlik(kat jsonb, p_id text) returns jsonb language sql immutable as $$
  select v from jsonb_array_elements(case when jsonb_typeof(kat -> 'varyantlar') = 'array' then kat -> 'varyantlar' else '[]'::jsonb end)
         with ordinality t(v, i)
   where v ->> 'id' = p_id order by i limit 1
$$;

create or replace function srec_amb_degisken(r jsonb, kat jsonb) returns boolean language sql immutable as $$
  select case when r -> 'ambalajDegisken' = 'true'::jsonb then true
              when r -> 'ambalajDegisken' = 'false'::jsonb then false
              else coalesce(srec_dolu(srec_hammadde(kat, r ->> 'hammaddeUrunId') -> 'ambalaj'), false) end
$$;

-- İzinli renk kimlikleri (null = sınırsız). Kimlikli liste önce; yoksa kartın ADLA listesi kartın kendi varyantlarında birebir
-- (kırpılmış) adla kimliğe çevrilir. Eşleşmeyen ad izin vermez.
create or replace function srec_izinli(r jsonb, kat jsonb) returns jsonb language sql immutable as $$
  select case
    when jsonb_typeof(r -> 'ambalajSecenekRenkIdleri') = 'array' and jsonb_array_length(r -> 'ambalajSecenekRenkIdleri') > 0 then
      (select coalesce(jsonb_agg(x order by x collate "C"), '[]'::jsonb)
         from (select distinct e #>> '{}' as x from jsonb_array_elements(r -> 'ambalajSecenekRenkIdleri') e) q)
    when jsonb_typeof(r -> 'ambalajSecenekleri') = 'array' and jsonb_array_length(r -> 'ambalajSecenekleri') > 0 then
      (select coalesce(jsonb_agg(x order by x collate "C"), '[]'::jsonb)
         from (select distinct v ->> 'renkId' as x
                 from jsonb_array_elements(case when jsonb_typeof(kat -> 'varyantlar') = 'array' then kat -> 'varyantlar' else '[]'::jsonb end) v
                where v ->> 'hammaddeId' = r ->> 'hammaddeUrunId' and srec_dolu(v -> 'renkId')
                  and btrim(srec_m(v -> 'renkAd')) in (select btrim(coalesce(e #>> '{}', '')) from jsonb_array_elements(r -> 'ambalajSecenekleri') e)) q)
    else null end
$$;

create or replace function srec_kapsamda(d jsonb, p_olcu text) returns boolean language sql immutable as $$
  select jsonb_typeof(d -> 'bedenOlcuIdleri') is distinct from 'array' or (d -> 'bedenOlcuIdleri') ? p_olcu
$$;

create or replace function srec_hata(p_kod text, p_ref text) returns jsonb language sql immutable as $$
  select jsonb_build_object('kod', p_kod, 'ref', coalesce(p_ref, ''))
$$;

-- ---- ÖZET ---------------------------------------------------------------------------------------------------------
create or replace function srec_satir_metni(s jsonb) returns text language sql immutable as $$
  select concat_ws(chr(31), srec_m(s -> 'id'), srec_m(s -> 'durum'), srec_m(s -> 'kaynak'), srec_m(s -> 'degisiklikId'), srec_m(s -> 'standartSatirId'),
                   srec_m(s -> 'hammaddeUrunId'), srec_m(s -> 'varyantId'), srec_m(s -> 'renkId'), srec_m(s -> 'olcuId'),
                   srec_sayi_metni(srec_sayi(s -> 'miktar')), srec_m(s -> 'birimId'), srec_m(s -> 'proses'), srec_m(s -> 'aciklama'),
                   srec_m(s -> 'eklemeId'), srec_m(s -> 'mamulRenkId'), srec_m(s -> 'mamulOlcuId'))
$$;

create or replace function srec_ozet(satirlar jsonb) returns text language sql immutable as $$
  select encode(sha256(convert_to(coalesce(
           (select string_agg(srec_satir_metni(s), chr(10) order by srec_m(s -> 'id') collate "C", i)
              from jsonb_array_elements(coalesce(satirlar, '[]'::jsonb)) with ordinality t(s, i)), ''), 'UTF8')), 'hex')
$$;

-- ---- TEK BEDEN ----------------------------------------------------------------------------------------------------
-- JS srecBedenSonucu ile aynı sıra ve öncelik: satıra yönelik kalem işlemi > kalem ambalajı > sipariş geneli > standart.
create or replace function srec_beden_sonucu(g jsonb, p_olcu text) returns jsonb language plpgsql stable as $$
declare
  kat jsonb := coalesce(g -> 'katalog', '{}'::jsonb);
  kalem_renk text := srec_m(g -> 'kalem' -> 'renkId');
  degs jsonb := case when jsonb_typeof(g -> 'degisiklikler') = 'array' then g -> 'degisiklikler' else '[]'::jsonb end;
  sipg jsonb := case when jsonb_typeof(g -> 'siparisGeneli') = 'array' then g -> 'siparisGeneli' else '[]'::jsonb end;
  satirlar jsonb := '[]'::jsonb;
  hatalar jsonb := '[]'::jsonb;
  sonuc jsonb := '[]'::jsonb;
  r jsonb; temel jsonb; d jsonb; sec jsonb; kalem_amb jsonb; sip_amb jsonb; v jsonb; h jsonb; izinli jsonb; s jsonb;
  kaynak text; rid text; ic boolean;
begin
  for r in
    select x from jsonb_array_elements(case when jsonb_typeof(g -> 'standart') = 'array' then g -> 'standart' else '[]'::jsonb end) with ordinality t(x, i)
     where jsonb_typeof(x) = 'object' and srec_dolu(x -> 'id') and srec_dolu(x -> 'hammaddeUrunId')
       and srec_dolu(x -> 'mamulRenkId') and kalem_renk <> '' and srec_m(x -> 'mamulRenkId') = kalem_renk
       and (srec_m(x -> 'mamulBeden') = 'Tüm Bedenler' or (srec_dolu(x -> 'mamulOlcuId') and srec_m(x -> 'mamulOlcuId') = p_olcu))
     order by srec_m(x -> 'id') collate "C", i
  loop
    rid := srec_m(r -> 'id');
    temel := jsonb_build_object('id', rid, 'durum', 'etkin', 'kaynak', 'standart', 'degisiklikId', '', 'standartSatirId', rid,
      'hammaddeUrunId', srec_m(r -> 'hammaddeUrunId'), 'varyantId', '', 'renkId', srec_m(r -> 'renkId'), 'olcuId', srec_m(r -> 'olcuId'),
      'miktar', srec_sayi(r -> 'miktar'),
      'birimId', case when srec_dolu(r -> 'birimId') then srec_m(r -> 'birimId') else srec_m(srec_hammadde(kat, r ->> 'hammaddeUrunId') -> 'birimId') end,
      'proses', srec_m(r -> 'proses'), 'aciklama', srec_m(r -> 'aciklama'), 'eklemeId', srec_m(r -> 'eklemeId'),
      'mamulRenkId', kalem_renk, 'mamulOlcuId', coalesce(p_olcu, ''));

    if srec_dolu(r -> 'kullanilmaz') then
      satirlar := satirlar || jsonb_build_array(temel || jsonb_build_object('durum', 'kaldirildi', 'miktar', 0));
      continue;
    end if;

    -- satıra yönelik kalem işlemi (ilk eşleşen)
    select x into d from jsonb_array_elements(degs) with ordinality t(x, i)
     where x ->> 'islem' in ('kaldir', 'degistir') and srec_m(x -> 'hedefSatirId') = rid and srec_kapsamda(x, p_olcu)
     order by i limit 1;
    if d is not null and d ->> 'islem' = 'kaldir' then
      satirlar := satirlar || jsonb_build_array(temel || jsonb_build_object('id', rid || '~' || srec_m(d -> 'id'), 'durum', 'kaldirildi',
        'kaynak', 'kalem', 'degisiklikId', srec_m(d -> 'id'), 'miktar', 0));
      continue;
    end if;
    if d is not null and d ->> 'islem' = 'degistir' then
      v := srec_varyant_kimlik(kat, d ->> 'varyantId');
      if v is null then satirlar := satirlar || jsonb_build_array(temel); continue; end if;
      satirlar := satirlar || jsonb_build_array(temel || jsonb_build_object('id', rid || '~' || srec_m(d -> 'id'), 'kaynak', 'kalem',
        'degisiklikId', srec_m(d -> 'id'), 'hammaddeUrunId', srec_m(v -> 'hammaddeId'), 'renkId', srec_m(v -> 'renkId'), 'olcuId', srec_m(v -> 'olcuId'),
        'miktar', case when d ? 'miktar' and jsonb_typeof(d -> 'miktar') <> 'null' then to_jsonb(srec_sayi(d -> 'miktar')) else temel -> 'miktar' end,
        'birimId', case when srec_dolu(d -> 'birimId') then srec_m(d -> 'birimId') else srec_m(srec_hammadde(kat, v ->> 'hammaddeId') -> 'birimId') end,
        'proses', case when srec_dolu(d -> 'proses') then srec_m(d -> 'proses') else temel ->> 'proses' end));
      continue;
    end if;

    -- ambalaj: kalem seçimi > sipariş geneli; yalnız değişken ambalaj satırına
    select x into kalem_amb from jsonb_array_elements(degs) with ordinality t(x, i)
     where x ->> 'islem' = 'ambalaj' and srec_m(x -> 'hedefHammaddeId') = srec_m(r -> 'hammaddeUrunId') order by i limit 1;
    select x into sip_amb from jsonb_array_elements(sipg) with ordinality t(x, i)
     where srec_m(x -> 'hedefHammaddeId') = srec_m(r -> 'hammaddeUrunId') order by i limit 1;
    sec := coalesce(kalem_amb, sip_amb);
    if sec is not null and srec_amb_degisken(r, kat) then
      kaynak := case when kalem_amb is not null then 'kalem' else 'siparis' end;
      if srec_dolu(sec -> 'kullanilmaz') then
        h := srec_hammadde(kat, r ->> 'hammaddeUrunId');
        if h is not null and srec_dolu(h -> 'sipariseCikarilabilir') then
          satirlar := satirlar || jsonb_build_array(temel || jsonb_build_object('id', rid || '~' || srec_m(sec -> 'id'), 'durum', 'kaldirildi',
            'kaynak', kaynak, 'degisiklikId', srec_m(sec -> 'id'), 'miktar', 0));
          continue;
        end if;
        hatalar := hatalar || jsonb_build_array(srec_hata('AMBALAJ_CIKARILAMAZ', srec_m(sec -> 'id')));
      elsif srec_dolu(sec -> 'renkId') then
        izinli := srec_izinli(r, kat);
        v := srec_varyant(kat, r ->> 'hammaddeUrunId', srec_m(sec -> 'renkId'), srec_m(r -> 'olcuId'));
        if izinli is not null and not (izinli ? srec_m(sec -> 'renkId')) then
          hatalar := hatalar || jsonb_build_array(srec_hata(case when kalem_amb is not null then 'AMBALAJ_IZINSIZ' else 'AMBALAJ_IZINSIZ_KALEMDE_SEC' end, rid));
        elsif v is null or not srec_dolu(v -> 'aktif') then
          hatalar := hatalar || jsonb_build_array(srec_hata('AMBALAJ_VARYANT_YOK', rid));
        else
          satirlar := satirlar || jsonb_build_array(temel || jsonb_build_object('id', rid || '~' || srec_m(sec -> 'id'), 'kaynak', kaynak,
            'degisiklikId', srec_m(sec -> 'id'), 'renkId', srec_m(v -> 'renkId')));
          continue;
        end if;
      end if;
    end if;
    satirlar := satirlar || jsonb_build_array(temel);
  end loop;

  -- eklenen malzeme: kapsamda etkin, dışında açık "yok"
  for d in select x from jsonb_array_elements(degs) with ordinality t(x, i) where x ->> 'islem' = 'ekle' order by i loop
    v := srec_varyant_kimlik(kat, d ->> 'varyantId');
    continue when v is null;
    ic := srec_kapsamda(d, p_olcu);
    satirlar := satirlar || jsonb_build_array(jsonb_build_object('id', srec_m(d -> 'id'), 'durum', case when ic then 'etkin' else 'yok' end,
      'kaynak', 'kalem', 'degisiklikId', srec_m(d -> 'id'), 'standartSatirId', '', 'hammaddeUrunId', srec_m(v -> 'hammaddeId'), 'varyantId', '',
      'renkId', srec_m(v -> 'renkId'), 'olcuId', srec_m(v -> 'olcuId'), 'miktar', case when ic then srec_sayi(d -> 'miktar') else 0 end,
      'birimId', case when srec_dolu(d -> 'birimId') then srec_m(d -> 'birimId') else srec_m(srec_hammadde(kat, v ->> 'hammaddeId') -> 'birimId') end,
      'proses', srec_m(d -> 'proses'), 'aciklama', srec_m(d -> 'aciklama'), 'eklemeId', srec_m(d -> 'id'),
      'mamulRenkId', kalem_renk, 'mamulOlcuId', coalesce(p_olcu, '')));
  end loop;

  -- varyant çözümü + beden eki; etkin satırın varyantı yok / pasif → "eksik" hatası
  for s in select x from jsonb_array_elements(satirlar) with ordinality t(x, i) order by i loop
    v := srec_varyant(kat, s ->> 'hammaddeUrunId', s ->> 'renkId', s ->> 'olcuId');
    if s ->> 'durum' = 'etkin' and (v is null or not srec_dolu(v -> 'aktif')) then
      hatalar := hatalar || jsonb_build_array(srec_hata('VARYANT_YOK', s ->> 'id'));
    end if;
    sonuc := sonuc || jsonb_build_array(s || jsonb_build_object('varyantId', coalesce(srec_m(v -> 'id'), ''), 'id', (s ->> 'id') || '@' || coalesce(p_olcu, '')));
  end loop;

  return jsonb_build_object(
    'satirlar', (select coalesce(jsonb_agg(x order by srec_m(x -> 'id') collate "C", i), '[]'::jsonb) from jsonb_array_elements(sonuc) with ordinality t(x, i)),
    'hatalar', hatalar);
end
$$;

-- ---- KALEM (ürün + renk), BİRDEN ÇOK BEDEN -------------------------------------------------------------------------
create or replace function srec_kalem_sonucu(g jsonb, olcu_idleri jsonb) returns jsonb language plpgsql stable as $$
declare
  o text; b jsonb;
  satirlar jsonb := '[]'::jsonb; hatalar jsonb := '[]'::jsonb; sirali jsonb;
begin
  for o in select q.x from (select distinct e #>> '{}' as x from jsonb_array_elements(case when jsonb_typeof(olcu_idleri) = 'array' then olcu_idleri else '[]'::jsonb end) e) q
           order by q.x collate "C" loop
    b := srec_beden_sonucu(g, o);
    satirlar := satirlar || (b -> 'satirlar');
    hatalar := hatalar || (b -> 'hatalar');
  end loop;
  sirali := (select coalesce(jsonb_agg(x order by srec_m(x -> 'id') collate "C", i), '[]'::jsonb) from jsonb_array_elements(satirlar) with ordinality t(x, i));
  return jsonb_build_object('satirlar', sirali,
    'hatalar', (select coalesce(jsonb_agg(h order by (h ->> 'kod') || '|' || (h ->> 'ref') collate "C"), '[]'::jsonb)
                  from (select distinct on ((x ->> 'kod') || '|' || (x ->> 'ref')) x as h from jsonb_array_elements(hatalar) x
                         order by (x ->> 'kod') || '|' || (x ->> 'ref')) q),
    'ozet', srec_ozet(sirali));
end
$$;

-- ---- SABİTLEME DOĞRULAMASI ----------------------------------------------------------------------------------------
-- İstemci yalnız "gördüğüm özet"i gönderir; satır GÖNDERMEZ. Sunucu sonucu kendi girdisinden hesaplar:
--   · hesapta hata varsa (eksik / geçersiz)          → KR101, sabitlenmez;
--   · istemcinin özeti yok ya da sunucununkiyle farklı → KR100 (istemci bayat / farklı veri gördü), sabitlenmez;
--   · aynıysa sunucunun KENDİ hesapladığı satırlar döner (Aşama 2'de uretim.recete_sabit'e bunlar yazılır).
create or replace function srec_sabitle_dogrula(g jsonb, olcu_idleri jsonb, istemci_ozet text) returns jsonb language plpgsql stable as $$
declare k jsonb;
begin
  k := srec_kalem_sonucu(g, olcu_idleri);
  if jsonb_array_length(k -> 'hatalar') > 0 then
    raise exception 'KR101: Sonuç reçetesi eksik / geçersiz (%) — sabitlenmedi', (select string_agg((h ->> 'kod') || ' ' || (h ->> 'ref'), ', ') from jsonb_array_elements(k -> 'hatalar') h)
      using errcode = 'P0001';
  end if;
  if istemci_ozet is null or istemci_ozet <> (k ->> 'ozet') then
    raise exception 'KR100: Ekrandaki reçete sunucudakiyle aynı değil (istemci %, sunucu %) — yenileyip tekrar deneyin', coalesce(left(istemci_ozet, 12), 'yok'), left(k ->> 'ozet', 12)
      using errcode = 'P0001';
  end if;
  return jsonb_build_object('receteSabit', k -> 'satirlar', 'bilgi', jsonb_build_object('surum', 1, 'ozet', k ->> 'ozet'));
end
$$;
