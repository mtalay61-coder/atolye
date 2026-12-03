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
--  SQL Editor kuralı: dosyada dolar işareti yalnız işlev gövdesini açan / kapatan çift biçimde geçer.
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
-- O18 (3 Aralık): renksiz / ölçüsüz malzeme AÇIK işaretle (renkYok / olcuYok tam olarak JSON true). Ad hiçbir şey ifade etmez.
-- JS srecHammaddeKimlikHatalari ile aynı: işaret + kimlik → *_CELISKI; işaret yok + kimlik yok → *_KIMLIKSIZ.
create or replace function srec_kimlik_hatalari(r jsonb, rid text, renk_de boolean) returns jsonb language plpgsql immutable as $$
declare
  h jsonb := '[]'::jsonb;
  ryok boolean := coalesce(r -> 'renkYok' = 'true'::jsonb, false);
  oyok boolean := coalesce(r -> 'olcuYok' = 'true'::jsonb, false);
begin
  if renk_de then
    if ryok and srec_m(r -> 'renkId') <> '' then h := h || jsonb_build_array(srec_hata('SATIR_RENK_CELISKI', rid));
    elsif not ryok and srec_m(r -> 'renkId') = '' then h := h || jsonb_build_array(srec_hata('SATIR_RENK_KIMLIKSIZ', rid));
    end if;
  end if;
  if oyok and srec_m(r -> 'olcuId') <> '' then h := h || jsonb_build_array(srec_hata('SATIR_OLCU_CELISKI', rid));
  elsif not oyok and srec_m(r -> 'olcuId') = '' then h := h || jsonb_build_array(srec_hata('SATIR_OLCU_KIMLIKSIZ', rid));
  end if;
  return h;
end
$$;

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
  -- PERFORMANS (150 ölçümü, 3 Aralık): katalog bir kez sözlüğe çevrilir; satır başına dizi taraması yok. Anahtar başına İLK kayıt
  -- (katalog sırası) — srec_hammadde / srec_varyant / srec_varyant_kimlik ile birebir aynı seçim (eşdeğerlik testi PO + kurgular).
  hmap jsonb; vmap jsonb; vkey jsonb;
  sat jsonb[] := '{}'; son jsonb[] := '{}';
begin
  select coalesce(jsonb_object_agg(q.k, q.e), '{}'::jsonb) into hmap from (
    select distinct on (e0 ->> 'id') e0 ->> 'id' as k, e0 as e from jsonb_array_elements(case when jsonb_typeof(kat -> 'hammaddeler') = 'array' then kat -> 'hammaddeler' else '[]'::jsonb end)
      with ordinality t(e0, n0) where e0 ->> 'id' is not null order by e0 ->> 'id', n0) q;
  select coalesce(jsonb_object_agg(q.k, q.e), '{}'::jsonb) into vmap from (
    select distinct on (e0 ->> 'id') e0 ->> 'id' as k, e0 as e from jsonb_array_elements(case when jsonb_typeof(kat -> 'varyantlar') = 'array' then kat -> 'varyantlar' else '[]'::jsonb end)
      with ordinality t(e0, n0) where e0 ->> 'id' is not null order by e0 ->> 'id', n0) q;
  select coalesce(jsonb_object_agg(q.k, q.e), '{}'::jsonb) into vkey from (
    select distinct on (1) (e0 ->> 'hammaddeId') || chr(31) || srec_m(e0 -> 'renkId') || chr(31) || srec_m(e0 -> 'olcuId') as k, e0 as e
      from jsonb_array_elements(case when jsonb_typeof(kat -> 'varyantlar') = 'array' then kat -> 'varyantlar' else '[]'::jsonb end)
      with ordinality t(e0, n0) where e0 ->> 'hammaddeId' is not null order by 1, n0) q;
  -- KİMLİK DENETİMİ (O15): JS srecBedenSonucu başındaki döngüyle aynı. Kimliksiz satır tahminle bağlanmaz, sessizce de düşmez.
  for r in select x from jsonb_array_elements(case when jsonb_typeof(g -> 'standart') = 'array' then g -> 'standart' else '[]'::jsonb end) with ordinality t(x, i)
            where jsonb_typeof(x) = 'object' and srec_dolu(x -> 'hammaddeUrunId') order by i loop
    if not srec_dolu(r -> 'id') then
      hatalar := hatalar || jsonb_build_array(srec_hata('SATIR_KIMLIKSIZ', srec_m(r -> 'hammaddeUrunId')));
    elsif not srec_dolu(r -> 'mamulRenkId') then
      hatalar := hatalar || jsonb_build_array(srec_hata('SATIR_KIMLIKSIZ', srec_m(r -> 'id')));
    elsif kalem_renk <> '' and srec_m(r -> 'mamulRenkId') = kalem_renk and srec_m(r -> 'mamulBeden') <> 'Tüm Bedenler' and not srec_dolu(r -> 'mamulOlcuId') then
      hatalar := hatalar || jsonb_build_array(srec_hata('SATIR_KIMLIKSIZ', srec_m(r -> 'id')));
    end if;
  end loop;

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
      'birimId', case when srec_dolu(r -> 'birimId') then srec_m(r -> 'birimId') else srec_m((hmap -> (r ->> 'hammaddeUrunId')) -> 'birimId') end,
      'proses', srec_m(r -> 'proses'), 'aciklama', srec_m(r -> 'aciklama'), 'eklemeId', srec_m(r -> 'eklemeId'),
      'mamulRenkId', kalem_renk, 'mamulOlcuId', coalesce(p_olcu, ''));

    if srec_dolu(r -> 'kullanilmaz') then
      sat := sat || (temel || jsonb_build_object('durum', 'kaldirildi', 'miktar', 0));
      continue;
    end if;

    -- satıra yönelik kalem işlemi (ilk eşleşen)
    select x into d from jsonb_array_elements(degs) with ordinality t(x, i)
     where x ->> 'islem' in ('kaldir', 'degistir') and srec_m(x -> 'hedefSatirId') = rid and srec_kapsamda(x, p_olcu)
     order by i limit 1;
    if d is not null and d ->> 'islem' = 'kaldir' then
      sat := sat || (temel || jsonb_build_object('id', rid || '~' || srec_m(d -> 'id'), 'durum', 'kaldirildi',
        'kaynak', 'kalem', 'degisiklikId', srec_m(d -> 'id'), 'miktar', 0));
      continue;
    end if;
    if d is not null and d ->> 'islem' = 'degistir' then
      v := (vmap -> (d ->> 'varyantId'));
      if v is null then sat := sat || (temel); continue; end if;
      sat := sat || (temel || jsonb_build_object('id', rid || '~' || srec_m(d -> 'id'), 'kaynak', 'kalem',
        'degisiklikId', srec_m(d -> 'id'), 'hammaddeUrunId', srec_m(v -> 'hammaddeId'), 'renkId', srec_m(v -> 'renkId'), 'olcuId', srec_m(v -> 'olcuId'),
        'miktar', case when d ? 'miktar' and jsonb_typeof(d -> 'miktar') <> 'null' then to_jsonb(srec_sayi(d -> 'miktar')) else temel -> 'miktar' end,
        'birimId', case when srec_dolu(d -> 'birimId') then srec_m(d -> 'birimId') else srec_m((hmap -> (v ->> 'hammaddeId')) -> 'birimId') end,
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
        h := (hmap -> (r ->> 'hammaddeUrunId'));
        if h is not null and srec_dolu(h -> 'sipariseCikarilabilir') then
          sat := sat || (temel || jsonb_build_object('id', rid || '~' || srec_m(sec -> 'id'), 'durum', 'kaldirildi',
            'kaynak', kaynak, 'degisiklikId', srec_m(sec -> 'id'), 'miktar', 0));
          continue;
        end if;
        hatalar := hatalar || jsonb_build_array(srec_hata('AMBALAJ_CIKARILAMAZ', srec_m(sec -> 'id')));
      elsif srec_dolu(sec -> 'renkId') then
        izinli := srec_izinli(r, kat);
        v := vkey -> ((r ->> 'hammaddeUrunId') || chr(31) || srec_m(sec -> 'renkId') || chr(31) || srec_m(r -> 'olcuId'));
        if izinli is not null and not (izinli ? srec_m(sec -> 'renkId')) then
          hatalar := hatalar || jsonb_build_array(srec_hata(case when kalem_amb is not null then 'AMBALAJ_IZINSIZ' else 'AMBALAJ_IZINSIZ_KALEMDE_SEC' end, rid));
        elsif v is null or not srec_dolu(v -> 'aktif') then
          hatalar := hatalar || jsonb_build_array(srec_hata('AMBALAJ_VARYANT_YOK', rid));
        else
          hatalar := hatalar || srec_kimlik_hatalari(r, rid, false);
          sat := sat || (temel || jsonb_build_object('id', rid || '~' || srec_m(sec -> 'id'), 'kaynak', kaynak,
            'degisiklikId', srec_m(sec -> 'id'), 'renkId', srec_m(v -> 'renkId')));
          continue;
        end if;
      end if;
    end if;
    hatalar := hatalar || srec_kimlik_hatalari(r, rid, true);
    sat := sat || (temel);
  end loop;

  -- eklenen malzeme: kapsamda etkin, dışında açık "yok"
  for d in select x from jsonb_array_elements(degs) with ordinality t(x, i) where x ->> 'islem' = 'ekle' order by i loop
    v := (vmap -> (d ->> 'varyantId'));
    continue when v is null;
    ic := srec_kapsamda(d, p_olcu);
    sat := sat || (jsonb_build_object('id', srec_m(d -> 'id'), 'durum', case when ic then 'etkin' else 'yok' end,
      'kaynak', 'kalem', 'degisiklikId', srec_m(d -> 'id'), 'standartSatirId', '', 'hammaddeUrunId', srec_m(v -> 'hammaddeId'), 'varyantId', '',
      'renkId', srec_m(v -> 'renkId'), 'olcuId', srec_m(v -> 'olcuId'), 'miktar', case when ic then srec_sayi(d -> 'miktar') else 0 end,
      'birimId', case when srec_dolu(d -> 'birimId') then srec_m(d -> 'birimId') else srec_m((hmap -> (v ->> 'hammaddeId')) -> 'birimId') end,
      'proses', srec_m(d -> 'proses'), 'aciklama', srec_m(d -> 'aciklama'), 'eklemeId', srec_m(d -> 'id'),
      'mamulRenkId', kalem_renk, 'mamulOlcuId', coalesce(p_olcu, '')));
  end loop;

  -- varyant çözümü + beden eki; etkin satırın varyantı yok / pasif → "eksik" hatası
  foreach s in array sat loop
    v := vkey -> ((s ->> 'hammaddeUrunId') || chr(31) || coalesce(s ->> 'renkId', '') || chr(31) || coalesce(s ->> 'olcuId', ''));
    if s ->> 'durum' = 'etkin' and (v is null or not srec_dolu(v -> 'aktif')) then
      hatalar := hatalar || jsonb_build_array(srec_hata('VARYANT_YOK', s ->> 'id'));
    end if;
    son := son || (s || jsonb_build_object('varyantId', coalesce(srec_m(v -> 'id'), ''), 'id', (s ->> 'id') || '@' || coalesce(p_olcu, '')));
  end loop;

  return jsonb_build_object(
    'satirlar', (select coalesce(jsonb_agg(x order by srec_m(x -> 'id') collate "C", i), '[]'::jsonb) from unnest(son) with ordinality t(x, i)),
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

-- =====================================================================================================================
--  EMİR DÜZEYİ (3 Aralık eki): açık üretim–sipariş kalemi bağı + O14 onaylı güncelleme + iş verme kapısı
--  Kullanıcı: "Üretim–sipariş kalemi bağını kimlik ve beden miktarıyla açık kur." · O14: "Otomatik yeniden sabitleme yapma. Başlamamış
--  emirde farkı göster; kullanıcı onayıyla reçete ve rezervasyonu tek işlemde güncelle. Güncellenene kadar o emirde iş verme dursun.
--  Başlamış emir değişmesin."
--  Girdi (Aşama 2'de sunucu KENDİ tablolarından kurar; istemciden gelmez):
--    gler     = { kalemId: g }  — emrin ürün + rengindeki, İPTAL OLMAYAN kalemlerin srec_beden_sonucu girdisi
--    baglar   = [{ kalemId, olcuId }] — emrin AKTİF bağları (bağ iptal değil, emir iptal değil)
--    bedenler = emrin üretim miktarı > 0 olan bedenleri
--  JS karşılığı: srecEmirSonucu / srecEmirRezervasyonlari / srecEmirReceteGuncelle / srecIsVermeKapisi.
-- =====================================================================================================================

create or replace function srec_hata_tekil(hatalar jsonb) returns jsonb language sql immutable as $$
  select coalesce(jsonb_agg(h order by (h ->> 'kod') || '|' || (h ->> 'ref') collate "C"), '[]'::jsonb)
    from (select distinct on ((x ->> 'kod') || '|' || (x ->> 'ref')) x as h from jsonb_array_elements(coalesce(hatalar, '[]'::jsonb)) x
           order by (x ->> 'kod') || '|' || (x ->> 'ref')) q
$$;

-- Emrin her bedeni o bedende bağlı kalem(ler)in sonucundan. Aynı bedende farklı sonuç → EMIR_RECETE_CAKISMA (ayrı emir gerekir);
-- bağsız beden → EMIR_BEDEN_BAGSIZ. İkisi de tahminle çözülmez.
create or replace function srec_emir_sonucu(gler jsonb, baglar jsonb, p_emir text, bedenler jsonb) returns jsonb language plpgsql stable as $$
declare
  o text; kid text; kids text[]; b jsonb; ilk text; oz text; cakisma boolean; secili jsonb;
  satirlar jsonb := '[]'::jsonb; hatalar jsonb := '[]'::jsonb; sirali jsonb;
begin
  for o in select q.x from (select distinct e #>> '{}' as x from jsonb_array_elements(case when jsonb_typeof(bedenler) = 'array' then bedenler else '[]'::jsonb end) e) q
           order by q.x collate "C" loop
    kids := array(select q.k from (select distinct x ->> 'kalemId' as k
                                     from jsonb_array_elements(case when jsonb_typeof(baglar) = 'array' then baglar else '[]'::jsonb end) x
                                    where x ->> 'olcuId' = o and coalesce(gler, '{}'::jsonb) ? (x ->> 'kalemId')) q
                  order by q.k collate "C");
    if coalesce(array_length(kids, 1), 0) = 0 then
      hatalar := hatalar || jsonb_build_array(srec_hata('EMIR_BEDEN_BAGSIZ', p_emir || '@' || o));
      continue;
    end if;
    ilk := null; cakisma := false; secili := null;
    foreach kid in array kids loop
      b := srec_beden_sonucu(gler -> kid, o);
      hatalar := hatalar || (b -> 'hatalar');
      oz := srec_ozet(b -> 'satirlar');
      if ilk is null then ilk := oz; secili := b -> 'satirlar';
      elsif oz <> ilk then cakisma := true;
      end if;
    end loop;
    if cakisma then
      hatalar := hatalar || jsonb_build_array(srec_hata('EMIR_RECETE_CAKISMA', p_emir || '@' || o));
      continue;
    end if;
    satirlar := satirlar || secili;
  end loop;
  sirali := (select coalesce(jsonb_agg(x order by srec_m(x -> 'id') collate "C", i), '[]'::jsonb) from jsonb_array_elements(satirlar) with ordinality t(x, i));
  return jsonb_build_object('satirlar', sirali, 'hatalar', srec_hata_tekil(hatalar), 'ozet', srec_ozet(sirali));
end
$$;

-- Rezervasyon = etkin satır × emrin o bedendeki miktarı, varyant başına toplam (sabit reçeteden). Emir beden miktarı tam sayıdır.
create or replace function srec_emir_rezervasyon(satirlar jsonb, beden_miktarlari jsonb, p_emir text) returns jsonb language sql stable as $$
  select coalesce(jsonb_agg(jsonb_build_object('emirId', p_emir, 'varyantId', q.v, 'hammaddeUrunId', q.ilk -> 'hammaddeUrunId', 'renkId', q.ilk -> 'renkId',
                                               'olcuId', q.ilk -> 'olcuId', 'birimId', q.ilk -> 'birimId', 'miktar', q.m) order by q.v collate "C"), '[]'::jsonb)
    from (select srec_m(s -> 'varyantId') as v,
                 (array_agg(s order by srec_m(s -> 'id') collate "C"))[1] as ilk,
                 trim_scale(round(sum(round(srec_sayi(s -> 'miktar') * srec_sayi(beden_miktarlari -> (s ->> 'mamulOlcuId')), 6)), 6)) as m
            from jsonb_array_elements(coalesce(satirlar, '[]'::jsonb)) s
           where s ->> 'durum' = 'etkin' and srec_sayi(beden_miktarlari -> (s ->> 'mamulOlcuId')) > 0
           group by srec_m(s -> 'varyantId')) q
$$;

-- ONAYLI GÜNCELLEME (tek işlem). İstemci satır göndermez; yalnız ekranda onayladığı farkın iki ucunun özetini gönderir.
--   KR105: emir başlamış ya da iptal — reçete ve rezervasyon değişmez.
--   KR101: güncel sonuç eksik / geçersiz (bağsız beden, çakışma, varyant yok …).
--   KR106: değişiklik yok ya da onaylanan farkın "eski" ucu artık emrin reçetesi değil (arada başka güncelleme oldu).
--   KR100: onaylanan "yeni" uç sunucunun hesapladığı değil (sipariş arada yine değişti).
-- Döner: sunucunun KENDİ hesapladığı satırlar + aynı satırlardan rezervasyon. Aşama 2'de ikisi aynı transaction'da yazılır.
create or replace function srec_emir_guncelle_dogrula(gler jsonb, baglar jsonb, p_emir text, bedenler jsonb, beden_miktarlari jsonb,
                                                      p_baslamis boolean, p_iptal boolean, sabit_ozet text, onay_eski text, onay_yeni text)
returns jsonb language plpgsql stable as $$
declare k jsonb;
begin
  if sabit_ozet is null then
    raise exception 'KR106: Emrin sabit sipariş reçetesi yok (eski kayıt) — bu işlem uygulanmaz' using errcode = 'P0001';
  end if;
  if coalesce(p_baslamis, true) or coalesce(p_iptal, true) then
    raise exception 'KR105: Emir başlamış ya da iptal — reçetesi ve rezervasyonu değişmez' using errcode = 'P0001';
  end if;
  k := srec_emir_sonucu(gler, baglar, p_emir, bedenler);
  if jsonb_array_length(k -> 'hatalar') > 0 then
    raise exception 'KR101: Emrin güncel reçetesi eksik / geçersiz (%) — güncellenmedi', (select string_agg((h ->> 'kod') || ' ' || (h ->> 'ref'), ', ') from jsonb_array_elements(k -> 'hatalar') h)
      using errcode = 'P0001';
  end if;
  if (k ->> 'ozet') = sabit_ozet then
    raise exception 'KR106: Emrin reçetesi zaten güncel — değişiklik yok' using errcode = 'P0001';
  end if;
  if onay_eski is null or onay_eski <> sabit_ozet then
    raise exception 'KR106: Onaylanan fark emrin şu anki reçetesine göre değil (arada güncellendi) — farkı yeniden açın' using errcode = 'P0001';
  end if;
  if onay_yeni is null or onay_yeni <> (k ->> 'ozet') then
    raise exception 'KR100: Onaylanan reçete sunucudakiyle aynı değil (sipariş arada değişti) — farkı yeniden açın' using errcode = 'P0001';
  end if;
  return jsonb_build_object('receteSabit', k -> 'satirlar', 'ozet', k ->> 'ozet', 'oncekiOzet', sabit_ozet,
                            'rezervasyonlar', srec_emir_rezervasyon(k -> 'satirlar', beden_miktarlari, p_emir));
end
$$;

-- İŞ VERME KAPISI: başlamamış, yeni yapıdaki emirde güncel sonuç sabit reçeteden farklı ya da hesaplanamıyorsa iş verilmez (KR107).
-- Başlamış emir ve eski kayıt (sabit_ozet yok) bu kapıya takılmaz; iptal emre iş verilmez.
create or replace function srec_is_verme_kapisi(gler jsonb, baglar jsonb, p_emir text, bedenler jsonb, p_baslamis boolean, p_iptal boolean, sabit_ozet text)
returns void language plpgsql stable as $$
declare k jsonb;
begin
  if sabit_ozet is null then return; end if;
  if coalesce(p_iptal, false) then
    raise exception 'KR107: Emir iptal edildi — iş verilemez' using errcode = 'P0001';
  end if;
  if coalesce(p_baslamis, false) then return; end if;
  k := srec_emir_sonucu(gler, baglar, p_emir, bedenler);
  if jsonb_array_length(k -> 'hatalar') > 0 then
    raise exception 'KR107: Emrin güncel reçetesi hesaplanamıyor (%) — iş verilemez', (select string_agg((h ->> 'kod') || ' ' || (h ->> 'ref'), ', ') from jsonb_array_elements(k -> 'hatalar') h)
      using errcode = 'P0001';
  end if;
  if (k ->> 'ozet') <> sabit_ozet then
    raise exception 'KR107: Sipariş reçetesi değişti; emrin reçetesi onayla güncellenmeden iş verilemez' using errcode = 'P0001';
  end if;
end
$$;

-- =====================================================================================================================
--  DEĞİŞİKLİK DOĞRULAMASI + SİPARİŞ ONAY KAPISI (Aşama 2, 3 Aralık) — JS srecDegisiklikHatalari / srecStandartKimlikHatalari /
--  srecSiparisOnayKapisi ile birebir (eşdeğerlik: test/birim-sonuc-recete-esdeger.js PO). Sunucu sipariş onayını KENDİ hesabıyla verir;
--  istemcinin "hata yok" demesine güvenmez. JS'teki doğruluk (truthy) ve katı eşitlik (===) karşılıkları: srec_dolu ve jsonb eşitliği.
-- =====================================================================================================================
-- JS Map anahtarı: alan yok (undefined) ile JSON null ayrı anahtardır.
create or replace function srec_anahtar(d jsonb, alan text) returns text language sql immutable as $$
  select case when d ? alan then 'J' || (d -> alan)::text else 'U' end
$$;

create or replace function srec_satir_kalemde(r jsonb, kalem jsonb) returns boolean language sql immutable as $$
  select srec_dolu(r -> 'mamulRenkId') and srec_dolu(kalem -> 'renkId') and (r -> 'mamulRenkId') = (kalem -> 'renkId')
$$;

create or replace function srec_satir_bedende(r jsonb, o jsonb) returns boolean language sql immutable as $$
  select (r -> 'mamulBeden') = '"Tüm Bedenler"'::jsonb or (srec_dolu(r -> 'mamulOlcuId') and (r -> 'mamulOlcuId') = o)
$$;

create or replace function srec_degisiklik_hatalari(g jsonb, olcu_idleri jsonb) returns jsonb language plpgsql stable as $$
declare
  kat jsonb := case when jsonb_typeof(g -> 'katalog') = 'object' then g -> 'katalog' else '{}'::jsonb end;
  kalem jsonb := case when jsonb_typeof(g -> 'kalem') = 'object' then g -> 'kalem' else '{}'::jsonb end;
  bedenler jsonb := case when jsonb_typeof(olcu_idleri) = 'array' then olcu_idleri else '[]'::jsonb end;
  prosesler jsonb;
  std jsonb;
  hatalar jsonb := '[]'::jsonb;
  hedef_n jsonb := '{}'::jsonb; amb_n jsonb := '{}'::jsonb;
  d jsonb; r jsonb; v jsonb; h jsonb; izinli jsonb; kapsam jsonb; a text; n int; did text; islem text;
begin
  prosesler := case when jsonb_typeof(kat -> 'urunProsesleri') = 'object' and srec_dolu(kat -> 'urunProsesleri' -> (kalem ->> 'urunId'))
                    then kat -> 'urunProsesleri' -> (kalem ->> 'urunId') else null end;
  std := (select coalesce(jsonb_agg(x order by i), '[]'::jsonb)
            from jsonb_array_elements(case when jsonb_typeof(g -> 'standart') = 'array' then g -> 'standart' else '[]'::jsonb end) with ordinality t(x, i)
           where jsonb_typeof(x) = 'object' and srec_dolu(x -> 'id'));
  for d in select x from jsonb_array_elements(case when jsonb_typeof(g -> 'degisiklikler') = 'array' then g -> 'degisiklikler' else '[]'::jsonb end) with ordinality t(x, i) order by i loop
    islem := case when jsonb_typeof(d) = 'object' and jsonb_typeof(d -> 'islem') = 'string' then d ->> 'islem' end;
    if jsonb_typeof(d) is distinct from 'object' or not srec_dolu(d -> 'id') or coalesce(islem, '') not in ('kaldir', 'degistir', 'ekle', 'ambalaj') then
      hatalar := hatalar || jsonb_build_array(srec_hata('ISLEM_GECERSIZ', case when jsonb_typeof(d) = 'object' then srec_m(d -> 'id') else '' end));
      continue;
    end if;
    did := srec_m(d -> 'id');
    if jsonb_typeof(d -> 'bedenOlcuIdleri') = 'array' and (jsonb_array_length(d -> 'bedenOlcuIdleri') = 0
        or exists (select 1 from jsonb_array_elements(d -> 'bedenOlcuIdleri') e where not bedenler @> jsonb_build_array(e))) then
      hatalar := hatalar || jsonb_build_array(srec_hata('KAPSAM_GECERSIZ', did));
    end if;
    if islem = 'ambalaj' then
      a := srec_anahtar(d, 'hedefHammaddeId'); n := coalesce((amb_n ->> a)::int, 0) + 1; amb_n := amb_n || jsonb_build_object(a, n);
      if n > 1 then hatalar := hatalar || jsonb_build_array(srec_hata('CAKISMA', did)); end if;
      if not srec_dolu(d -> 'kullanilmaz') and not srec_dolu(d -> 'renkId') then hatalar := hatalar || jsonb_build_array(srec_hata('AMBALAJ_SECIM_BOS', did)); end if;
      continue;
    end if;
    if islem in ('kaldir', 'degistir') then
      a := srec_anahtar(d, 'hedefSatirId'); n := coalesce((hedef_n ->> a)::int, 0) + 1; hedef_n := hedef_n || jsonb_build_object(a, n);
      if n > 1 then hatalar := hatalar || jsonb_build_array(srec_hata('CAKISMA', did)); end if;
      r := (select x from jsonb_array_elements(std) with ordinality t(x, i) where (x -> 'id') = (d -> 'hedefSatirId') order by i limit 1);
      if r is null or not srec_satir_kalemde(r, kalem) then hatalar := hatalar || jsonb_build_array(srec_hata('HEDEF_YOK', did)); continue; end if;
      if srec_dolu(r -> 'kullanilmaz') then hatalar := hatalar || jsonb_build_array(srec_hata('HEDEF_KULLANILMAZ', did)); end if;
      kapsam := case when jsonb_typeof(d -> 'bedenOlcuIdleri') = 'array' then d -> 'bedenOlcuIdleri' else bedenler end;
      if not exists (select 1 from jsonb_array_elements(kapsam) o where srec_satir_bedende(r, o)) then
        hatalar := hatalar || jsonb_build_array(srec_hata('HEDEF_BEDEN_DISI', did));
      end if;
      if islem = 'kaldir' then continue; end if;
    end if;
    v := srec_varyant_kimlik(kat, d ->> 'varyantId');
    if (d -> 'varyantId') is null or jsonb_typeof(d -> 'varyantId') <> 'string' then v := null; end if;
    if v is null or not srec_dolu(v -> 'aktif') then hatalar := hatalar || jsonb_build_array(srec_hata('VARYANT_YOK', did)); continue; end if;
    if (d ? 'renkId' and srec_m(d -> 'renkId') <> srec_m(v -> 'renkId')) or (d ? 'olcuId' and srec_m(d -> 'olcuId') <> srec_m(v -> 'olcuId')) then
      hatalar := hatalar || jsonb_build_array(srec_hata('VARYANT_UYUMSUZ', did));
    end if;
    h := (select x from jsonb_array_elements(case when jsonb_typeof(kat -> 'hammaddeler') = 'array' then kat -> 'hammaddeler' else '[]'::jsonb end) with ordinality t(x, i)
           where (x -> 'id') = (v -> 'hammaddeId') order by i limit 1);
    if h is null then hatalar := hatalar || jsonb_build_array(srec_hata('HAMMADDE_YOK', did)); continue; end if;
    if srec_dolu(d -> 'birimId') and (d -> 'birimId') is distinct from (h -> 'birimId') then hatalar := hatalar || jsonb_build_array(srec_hata('BIRIM_UYUMSUZ', did)); end if;
    if islem = 'ekle' and not srec_dolu(d -> 'birimId') and not srec_dolu(h -> 'birimId') then hatalar := hatalar || jsonb_build_array(srec_hata('BIRIM_YOK', did)); end if;
    if (islem = 'ekle' or (d ? 'miktar' and jsonb_typeof(d -> 'miktar') <> 'null')) and not (srec_sayi(d -> 'miktar') > 0) then
      hatalar := hatalar || jsonb_build_array(srec_hata('MIKTAR_GECERSIZ', did));
    end if;
    if islem = 'ekle' and not srec_dolu(d -> 'proses') then hatalar := hatalar || jsonb_build_array(srec_hata('PROSES_YOK', did)); end if;
    if srec_dolu(d -> 'proses') and prosesler is not null and jsonb_typeof(prosesler) = 'array' and not prosesler @> jsonb_build_array(d -> 'proses') then
      hatalar := hatalar || jsonb_build_array(srec_hata('PROSES_YOK', did));
    end if;
    if islem = 'degistir' then
      r := (select x from jsonb_array_elements(std) with ordinality t(x, i) where (x -> 'id') = (d -> 'hedefSatirId') order by i limit 1);
      if r is not null and (v -> 'hammaddeId') = (r -> 'hammaddeUrunId') and srec_amb_degisken(r, kat) then
        izinli := srec_izinli(r, kat);
        if izinli is not null and not izinli @> jsonb_build_array(coalesce(v -> 'renkId', 'null'::jsonb)) then
          hatalar := hatalar || jsonb_build_array(srec_hata('AMBALAJ_IZINSIZ', did));
        end if;
      end if;
    end if;
  end loop;
  return srec_hata_tekil(hatalar);
end
$$;

-- Standart reçetede kimliği eksik satırlar (JS srecStandartKimlikHatalari).
create or replace function srec_standart_kimlik_hatalari(standart jsonb) returns jsonb language sql stable as $$
  select srec_hata_tekil(coalesce(jsonb_agg(case when not srec_dolu(r -> 'id') then srec_hata('SATIR_KIMLIKSIZ', srec_m(r -> 'hammaddeUrunId'))
                                                 else srec_hata('SATIR_KIMLIKSIZ', srec_m(r -> 'id')) end order by i), '[]'::jsonb))
    from jsonb_array_elements(case when jsonb_typeof(standart) = 'array' then standart else '[]'::jsonb end) with ordinality t(r, i)
   where jsonb_typeof(r) = 'object' and srec_dolu(r -> 'hammaddeUrunId')
     and (not srec_dolu(r -> 'id') or not srec_dolu(r -> 'mamulRenkId')
          or ((r -> 'mamulBeden') is distinct from '"Tüm Bedenler"'::jsonb and not srec_dolu(r -> 'mamulOlcuId')))
$$;

-- SİPARİŞ ONAY KAPISI. s = { siparisGeneli, kalemler: [{ kalemId?, urunId, renkId, olcuIdleri, degisiklikler }], standartlar: { urunId: recete }, katalog }.
-- Döner: [{kod, ref, kalem: {urunId, renkId} | null, kalemId?}] — boş = onaylanabilir. Tekilleştirme JS ile aynı (kod|ref|kalem, ilk gelen).
create or replace function srec_siparis_onay_hatalari(s jsonb) returns jsonb language plpgsql stable as $$
declare
  kat jsonb := case when jsonb_typeof(s -> 'katalog') = 'object' then s -> 'katalog' else '{}'::jsonb end;
  sipg jsonb := case when jsonb_typeof(s -> 'siparisGeneli') = 'array' then s -> 'siparisGeneli' else '[]'::jsonb end;
  tum jsonb := '[]'::jsonb; d jsonb; h jsonb; k jsonb; std jsonb; g jsonb; etiket jsonb; ks jsonb; x jsonb;
begin
  for d in select e from jsonb_array_elements(sipg) with ordinality t(e, i) order by i loop
    h := (select x0 from jsonb_array_elements(case when jsonb_typeof(kat -> 'hammaddeler') = 'array' then kat -> 'hammaddeler' else '[]'::jsonb end) with ordinality t(x0, i)
           where (x0 -> 'id') = (d -> 'hedefHammaddeId') order by i limit 1);
    if h is null then tum := tum || jsonb_build_array(srec_hata('HAMMADDE_YOK', srec_m(d -> 'id')) || '{"kalem":null}');
    elsif srec_dolu(d -> 'kullanilmaz') and not srec_dolu(h -> 'sipariseCikarilabilir') then tum := tum || jsonb_build_array(srec_hata('AMBALAJ_CIKARILAMAZ', srec_m(d -> 'id')) || '{"kalem":null}');
    elsif not srec_dolu(d -> 'kullanilmaz') and not srec_dolu(d -> 'renkId') then tum := tum || jsonb_build_array(srec_hata('AMBALAJ_SECIM_BOS', srec_m(d -> 'id')) || '{"kalem":null}');
    end if;
  end loop;
  for k in select e from jsonb_array_elements(case when jsonb_typeof(s -> 'kalemler') = 'array' then s -> 'kalemler' else '[]'::jsonb end) with ordinality t(e, i) order by i loop
    std := coalesce(case when jsonb_typeof(s -> 'standartlar' -> (k ->> 'urunId')) = 'array' then s -> 'standartlar' -> (k ->> 'urunId') end, '[]'::jsonb);
    g := jsonb_build_object('standart', std, 'kalem', jsonb_build_object('urunId', k -> 'urunId', 'renkId', k -> 'renkId'), 'siparisGeneli', sipg,
                            'degisiklikler', coalesce(k -> 'degisiklikler', '[]'::jsonb), 'katalog', kat);
    etiket := jsonb_build_object('kalem', jsonb_build_object('urunId', k -> 'urunId', 'renkId', k -> 'renkId')) || case when k ? 'kalemId' then jsonb_build_object('kalemId', k -> 'kalemId') else '{}'::jsonb end;
    for x in select e from jsonb_array_elements(srec_standart_kimlik_hatalari(
               (select coalesce(jsonb_agg(r order by i), '[]'::jsonb) from jsonb_array_elements(std) with ordinality t(r, i)
                 where jsonb_typeof(r) <> 'object' or not srec_dolu(r -> 'mamulRenkId') or (r -> 'mamulRenkId') = (k -> 'renkId')))) e loop
      tum := tum || jsonb_build_array(x || etiket);
    end loop;
    for x in select e from jsonb_array_elements(srec_degisiklik_hatalari(g, k -> 'olcuIdleri')) e loop tum := tum || jsonb_build_array(x || etiket); end loop;
    ks := srec_kalem_sonucu(g, k -> 'olcuIdleri');
    for x in select e from jsonb_array_elements(ks -> 'hatalar') e loop tum := tum || jsonb_build_array(x || etiket); end loop;
    if jsonb_array_length(ks -> 'satirlar') = 0 then
      tum := tum || jsonb_build_array(srec_hata('RECETE_BOS', srec_m(k -> 'urunId') || '|' || srec_m(k -> 'renkId')) || etiket);
    end if;
  end loop;
  return (select coalesce(jsonb_agg(h0 order by i), '[]'::jsonb) from (
            select distinct on (a) e as h0, i, a from (
              select e, i, (e ->> 'kod') || '|' || (e ->> 'ref') || '|' || coalesce(e ->> 'kalemId', case when jsonb_typeof(e -> 'kalem') = 'object' then srec_m(e -> 'kalem' -> 'urunId') || '|' || srec_m(e -> 'kalem' -> 'renkId') else '' end) as a
                from jsonb_array_elements(tum) with ordinality t(e, i)) q0 order by a, i) q1);
end
$$;
