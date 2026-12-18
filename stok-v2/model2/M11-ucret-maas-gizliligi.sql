-- M11 — 7a ÜCRET / MAAŞ GİZLİLİĞİ (Tanımlar maaş / ara proses ücreti / reçete şablonu işçiliği ayrı tabloda, ürün kartı eski ücret alanları,
-- sunucuda maaş tahakkuku). YALNIZ YEREL. Canlıya / deneme projesine kurulmaz. Plan: wplan stok-v2/tasarim/247-7A-UCRET-MAAS-UYGULAMA-PLANI.md.
-- Hata kodları M7A01–M7A09 (+ 42501 yetki). Ölçüm: test/temiz-kurulum/7a.js. Geri alma: M11-ucret-maas-gizliligi-geri-al.sql.
-- Kurulum sırası: kur.sh'ta M7b4'ten (arsiv_oku / cop_oku'yu yeniden kuran son paket) SONRA — bu paket o iki okumayı sarar.
-- Dosya tek işlem; tekrar çalıştırılabilir.
--
-- KULLANICI KARARLARI (mevcut; yeniden onaya açılmadı):
--   * K-6/7-7: "Yetki ve maaş verilerinin ayrılması uygun. Gizli görünüm yeterli değil; temel tablo ve alternatif okuma yolları da kapatılmalı."
--     → değerler `tanimlar` satırında HİÇ durmaz (ayrı, kapalı tablo); taban tablo, arşiv / görüntü kopyası, değişiklik izi, stok aynası,
--     işlem izi bundan sonra onları içeremez. Eski arşiv / çöp kopyaları okumada maskelenir (veri değiştirilmez).
--   * K-6/7-2: gönderilmeyen / "gizli" işaretli alan korunur; null / boş gizli SAYILMAZ — yetkili gerçekten temizler; yetkisizin farklı
--     değeri açık ret. Mali olmayan düzenleme gizli alanı silemez.
--   * K-6/7-3 (deseni): sunucu belirler; bulunamazsa sessizce sıfır YAZILMAZ (maaş tahakkukunda eksik maaş → durur).
--   * 238 §1: personel ücreti / işçilik görme = mevcut `ucret.gor` (yeni anahtar yok); 230 Q2: ücretli tanım yazma = `ucret.tanimla` + `ucret.gor`.
--   * 238 §8 satır 4: maaş tahakkuku yetkisiz oturumda da doğru tutarı yazar (sunucu hesabı) → onay bugünkü para fişi yetkisiyle; tutar
--     yanıtta yalnız `ucret.gor`a.
-- SEÇİMLER (Claude; 247'de işaretli):
--   * Bayrak YOK: ayrım her zaman etkin (taşınan değerin "kapalı bayrak" hâli olmaz).
--   * Öğe (personel, bölüm, ara proses, şablon) listeden çıkarılınca saklanan değer SİLİNMEZ; aynı kimlikle dönerse değeri de döner.
--   * Kimliği olmayan öğede dolu değer saklanamaz → açık ret (22023), sessizce düşürülmez.
--   * Sayı karşılaştırması sayısal ("15000" = 15000); `{}` / null / "" = boş.
--   * `uretim.ek` ücret alanları ve `uretim_atamalari.tamir_ucret`: D1'de yazılamıyor (M2403) → maske eklenmedi; ölçülür.

begin;

-- ── 1. Ayrı, kapalı tablo ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
create table if not exists public.tnm_ucret_gizli (
  yol text not null check (yol in ('maas', 'araProsesUcret', 'sablonIscilik')),
  oge text not null,                 -- maas: bölüm kimliği; araProsesUcret: ara proses kimliği; sablonIscilik: reçete şablonu kimliği
  alt text not null default '',      -- maas: personelin cari kimliği; diğerleri ''
  deger jsonb not null,
  guncelleme timestamptz not null default now(),
  primary key (yol, oge, alt)
);
alter table public.tnm_ucret_gizli enable row level security;
revoke all on public.tnm_ucret_gizli from public, anon, authenticated;
comment on table public.tnm_ucret_gizli is 'M11 (7a): Tanımlar maaş / ara proses ücreti / şablon işçiliği — yalnız sunucu işlevleri okur / yazar (K-6/7-7).';

-- ── 2. Yardımcılar ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────
create or replace function public.m11_ucret_gorur() returns boolean
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.jwt() is null or coalesce(auth.jwt() ->> 'role', '') = 'service_role' then return true; end if;
  if coalesce(auth.jwt() ->> 'role', '') <> 'authenticated' then return false; end if;
  return coalesce(public.yetki_var_mi(array['ucret'], 'gor'), false);
end $$;

create or replace function public.m11_ucret_yazabilir() returns boolean
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.jwt() is null or coalesce(auth.jwt() ->> 'role', '') = 'service_role' then return true; end if;
  if coalesce(auth.jwt() ->> 'role', '') <> 'authenticated' then return false; end if;
  return coalesce(public.yetki_var_mi(array['ucret'], 'gor'), false) and coalesce(public.yetki_var_mi(array['ucret'], 'tanimla'), false);
end $$;

-- Satır başına çağrılan maskeler için (ürün okuması binlerce satır): aynı deyim + aynı jeton içinde bir kez hesaplanır.
create or replace function public.m11_ucret_gorur_bellek() returns boolean
language plpgsql stable security definer set search_path = public as $$
declare
  anahtar text := md5(coalesce(auth.jwt()::text, '-')) || ':' || extract(epoch from statement_timestamp())::text;
  c text := current_setting('m11.ucret_gorur', true);
  v boolean;
begin
  if c is not null and c <> '' and split_part(c, '=', 1) = anahtar then return split_part(c, '=', 2) = '1'; end if;
  v := public.m11_ucret_gorur();
  perform set_config('m11.ucret_gorur', anahtar || '=' || case when v then '1' else '0' end, true);
  return v;
end $$;

create or replace function public.m11__sayi(j jsonb) returns numeric
language plpgsql immutable set search_path = public as $$
declare s text;
begin
  if j is null then return null; end if;
  if jsonb_typeof(j) = 'number' then return (j #>> '{}')::numeric; end if;
  if jsonb_typeof(j) = 'string' then
    s := replace(btrim(j #>> '{}'), ',', '.');
    if s ~ '^[+-]?([0-9]+\.?[0-9]*|\.[0-9]+)$' then return s::numeric; end if;
  end if;
  return null;
end $$;

create or replace function public.m11__bos(j jsonb) returns boolean
language sql immutable set search_path = public as $$
  select j is null or jsonb_typeof(j) = 'null'
      or (jsonb_typeof(j) = 'string' and btrim(j #>> '{}') = '')
      or (jsonb_typeof(j) = 'object' and j = '{}'::jsonb)
$$;

create or replace function public.m11__esit(a jsonb, b jsonb) returns boolean
language sql immutable set search_path = public as $$
  select case
    when public.m11__bos(a) and public.m11__bos(b) then true
    when public.m11__bos(a) or public.m11__bos(b) then false
    when public.m11__sayi(a) is not null and public.m11__sayi(b) is not null then public.m11__sayi(a) = public.m11__sayi(b)
    else a = b end
$$;

-- Tek gizli değerin yazım kuralı (K-6/7-2). Gönderilmeyen değer buraya hiç gelmez (korunur).
create or replace function public.m11__isle(p_yol text, p_oge text, p_alt text, p_gelen jsonb, p_yaz boolean, p_ad text) returns void
language plpgsql security definer set search_path = public as $$
declare s jsonb; var boolean;
begin
  select deger into s from public.tnm_ucret_gizli where yol = p_yol and oge = p_oge and alt = p_alt;
  var := found;
  if var and public.m11__esit(s, p_gelen) then return; end if;
  if not var and public.m11__bos(p_gelen) then return; end if;
  if not p_yaz then
    raise exception 'Yetki yok: % değiştirilemez — kayıt yapılmadı (gereken: ücret · görme ve ücret · tanımlama)', p_ad using errcode = '42501';
  end if;
  if public.m11__bos(p_gelen) then
    delete from public.tnm_ucret_gizli where yol = p_yol and oge = p_oge and alt = p_alt;   -- yetkilinin gerçek temizlemesi
  else
    insert into public.tnm_ucret_gizli (yol, oge, alt, deger) values (p_yol, p_oge, p_alt, p_gelen)
      on conflict (yol, oge, alt) do update set deger = excluded.deger, guncelleme = now();
  end if;
end $$;

-- Kimlikli liste (araProsesler / receteSablonlari): öğedeki gizli anahtarı ayırır, öğeden çıkarır.
create or replace function public.m11__liste_ayir(v jsonb, p_liste text, p_anahtar text, p_yol text, p_yaz boolean, p_ad text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare yeni jsonb := '[]'::jsonb; x jsonb; k text;
begin
  if jsonb_typeof(v -> p_liste) <> 'array' then return v; end if;
  for x in select e from jsonb_array_elements(v -> p_liste) with ordinality a(e, n) order by n loop
    if jsonb_typeof(x) = 'object' and x ? p_anahtar then
      k := nullif(btrim(coalesce(x ->> 'id', '')), '');
      if k is null then
        if not public.m11__bos(x -> p_anahtar) then
          raise exception '% saklanamadı: öğenin kimliği yok — kayıt yapılmadı', p_ad using errcode = '22023';
        end if;
      else
        perform public.m11__isle(p_yol, k, '', x -> p_anahtar, p_yaz, p_ad);
      end if;
      x := x - p_anahtar;
    end if;
    yeni := yeni || jsonb_build_array(x);
  end loop;
  return jsonb_set(v, array[p_liste], yeni);
end $$;

-- ── 3. Ayırma tetikleyicisi (BEFORE INSERT / UPDATE) ────────────────────────────────────────────────────────────────────────────────
-- Adı `a1_…`: `a0_tanim_gizli_anahtar_koru`dan (eksik maaşı ESKİ satırdan geri koyar) SONRA çalışmalı — göçte eski satır değeri taşır;
-- önce çalışsaydı a0 ayrılan değeri satıra geri koyardı. b3a / b3a2 / sürüm tetikleyicileri bundan sonra (ayrılmış veriyi) görür.
create or replace function public.m11_tanim_ucret_ayir() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v jsonb; yaz boolean; b jsonb; p jsonb; yb jsonb; yp jsonb; bid text; cid text;
begin
  if new.id is distinct from 'tekil' or jsonb_typeof(new.veri) <> 'object' then return new; end if;
  v := new.veri - '__gizliAlanlar';   -- okuma işareti; satıra yazılmaz
  yaz := public.m11_ucret_yazabilir();
  if jsonb_typeof(v -> 'bolumler') = 'array' then
    yb := '[]'::jsonb;
    for b in select e from jsonb_array_elements(v -> 'bolumler') with ordinality a(e, n) order by n loop
      if jsonb_typeof(b) = 'object' and jsonb_typeof(b -> 'personel') = 'array' then
        bid := nullif(btrim(coalesce(b ->> 'id', '')), '');
        yp := '[]'::jsonb;
        for p in select e from jsonb_array_elements(b -> 'personel') with ordinality a(e, n) order by n loop
          if jsonb_typeof(p) = 'object' and p ? 'maas' then
            cid := nullif(btrim(coalesce(p ->> 'cariId', '')), '');
            if bid is null or cid is null then
              if not public.m11__bos(p -> 'maas') then
                raise exception 'Maaş saklanamadı: bölümün ya da personelin kimliği yok — kayıt yapılmadı' using errcode = '22023';
              end if;
            else
              perform public.m11__isle('maas', bid, cid, p -> 'maas', yaz, 'maaş');
            end if;
            p := p - 'maas';
          end if;
          yp := yp || jsonb_build_array(p);
        end loop;
        b := jsonb_set(b, '{personel}', yp);
      end if;
      yb := yb || jsonb_build_array(b);
    end loop;
    v := jsonb_set(v, '{bolumler}', yb);
  end if;
  v := public.m11__liste_ayir(v, 'araProsesler', 'ucret', 'araProsesUcret', yaz, 'ara proses ücreti');
  v := public.m11__liste_ayir(v, 'receteSablonlari', 'iscilik', 'sablonIscilik', yaz, 'reçete şablonu işçiliği');
  new.veri := v;
  return new;
end $$;

drop trigger if exists a1_m11_ucret_ayir on public.tanimlar;
create trigger a1_m11_ucret_ayir before insert or update on public.tanimlar
  for each row execute function public.m11_tanim_ucret_ayir();

-- ── 4. Okuma maskeleri ───────────────────────────────────────────────────────────────────────────────────────────────────────────────
-- Görmeyen: anahtar kaldırılır + `__gizliAlanlar` (her kimlikli öğe için yol — değer olsun olmasın; "var mı" bile sızmaz). 7-0b sözleşmesi.
create or replace function public.m11_tanim_gizle(v jsonb) returns jsonb
language plpgsql immutable set search_path = public as $$
declare g jsonb := '[]'::jsonb; yb jsonb := '[]'::jsonb; b jsonb; p jsonb; yp jsonb; x jsonb; y jsonb; l text; k text;
begin
  if v is null or jsonb_typeof(v) <> 'object' then return v; end if;
  if jsonb_typeof(v -> 'bolumler') = 'array' then
    for b in select e from jsonb_array_elements(v -> 'bolumler') with ordinality a(e, n) order by n loop
      if jsonb_typeof(b) = 'object' and jsonb_typeof(b -> 'personel') = 'array' then
        yp := '[]'::jsonb;
        for p in select e from jsonb_array_elements(b -> 'personel') with ordinality a(e, n) order by n loop
          if jsonb_typeof(p) = 'object' then
            if coalesce(p ->> 'cariId', '') <> '' then
              g := g || to_jsonb('bolumler[' || coalesce(b ->> 'id', '') || '].personel[' || (p ->> 'cariId') || '].maas');
            end if;
            p := p - 'maas';
          end if;
          yp := yp || jsonb_build_array(p);
        end loop;
        b := jsonb_set(b, '{personel}', yp);
      end if;
      yb := yb || jsonb_build_array(b);
    end loop;
    v := jsonb_set(v, '{bolumler}', yb);
  end if;
  foreach l in array array['araProsesler:ucret', 'receteSablonlari:iscilik'] loop
    k := split_part(l, ':', 2); l := split_part(l, ':', 1);
    if jsonb_typeof(v -> l) = 'array' then
      y := '[]'::jsonb;
      for x in select e from jsonb_array_elements(v -> l) with ordinality a(e, n) order by n loop
        if jsonb_typeof(x) = 'object' then
          if coalesce(x ->> 'id', '') <> '' then g := g || to_jsonb(l || '[' || (x ->> 'id') || '].' || k); end if;
          x := x - k;
        end if;
        y := y || jsonb_build_array(x);
      end loop;
      v := jsonb_set(v, array[l], y);
    end if;
  end loop;
  return (v - '__gizliAlanlar') || jsonb_build_object('__gizliAlanlar', g);
end $$;

-- Gören: ayrı tablodaki değerler güncel öğelere geri konur (değeri olmayan öğede anahtar YOK = tanımsız).
create or replace function public.m11_tanim_ucret_koy(v jsonb) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare yb jsonb := '[]'::jsonb; b jsonb; p jsonb; yp jsonb; x jsonb; y jsonb; d jsonb; l text; k text; v_yol text;
begin
  if v is null or jsonb_typeof(v) <> 'object' then return v; end if;
  v := v - '__gizliAlanlar';
  if jsonb_typeof(v -> 'bolumler') = 'array' then
    for b in select e from jsonb_array_elements(v -> 'bolumler') with ordinality a(e, n) order by n loop
      if jsonb_typeof(b) = 'object' and jsonb_typeof(b -> 'personel') = 'array' then
        yp := '[]'::jsonb;
        for p in select e from jsonb_array_elements(b -> 'personel') with ordinality a(e, n) order by n loop
          if jsonb_typeof(p) = 'object' then
            select g.deger into d from public.tnm_ucret_gizli g
             where g.yol = 'maas' and g.oge = coalesce(b ->> 'id', '') and g.alt = coalesce(p ->> 'cariId', '');
            p := p - 'maas';
            if found then p := p || jsonb_build_object('maas', d); end if;
          end if;
          yp := yp || jsonb_build_array(p);
        end loop;
        b := jsonb_set(b, '{personel}', yp);
      end if;
      yb := yb || jsonb_build_array(b);
    end loop;
    v := jsonb_set(v, '{bolumler}', yb);
  end if;
  foreach l in array array['araProsesler:ucret:araProsesUcret', 'receteSablonlari:iscilik:sablonIscilik'] loop
    v_yol := split_part(l, ':', 3); k := split_part(l, ':', 2); l := split_part(l, ':', 1);
    if jsonb_typeof(v -> l) = 'array' then
      y := '[]'::jsonb;
      for x in select e from jsonb_array_elements(v -> l) with ordinality a(e, n) order by n loop
        if jsonb_typeof(x) = 'object' then
          select g.deger into d from public.tnm_ucret_gizli g where g.yol = v_yol and g.oge = coalesce(x ->> 'id', '') and g.alt = '';
          x := x - k;
          if found then x := x || jsonb_build_object(k, d); end if;
        end if;
        y := y || jsonb_build_array(x);
      end loop;
      v := jsonb_set(v, array[l], y);
    end if;
  end loop;
  return v;
end $$;

-- Çöp öğesi (`cop.tur = 'tanim'`, veri {alan, kayit}): tek öğeden gizli anahtar çıkar (eski kopyalar; 955 istemcisi zaten koymaz).
create or replace function public.m11_tanim_oge_gizle(p_alan text, k jsonb) returns jsonb
language plpgsql immutable set search_path = public as $$
declare yp jsonb := '[]'::jsonb; p jsonb;
begin
  if k is null or jsonb_typeof(k) <> 'object' then return k; end if;
  if p_alan = 'araProsesler' then return k - 'ucret'; end if;
  if p_alan = 'receteSablonlari' then return k - 'iscilik'; end if;
  if p_alan = 'bolumler' and jsonb_typeof(k -> 'personel') = 'array' then
    for p in select e from jsonb_array_elements(k -> 'personel') with ordinality a(e, n) order by n loop
      yp := yp || jsonb_build_array(case when jsonb_typeof(p) = 'object' then p - 'maas' else p end);
    end loop;
    return jsonb_set(k, '{personel}', yp);
  end if;
  return k;
end $$;

-- tanimlar_oku: kullanıcı maskesi aynen (M7b4), üstüne ücret / maaş.
create or replace function public.tanimlar_oku() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare g boolean;
begin
  if auth.jwt() is null or coalesce(auth.jwt() ->> 'role', '') <> 'authenticated' then
    raise exception 'Tanımlar yalnız oturumla okunur' using errcode = '42501';
  end if;
  g := public.m11_ucret_gorur();
  return coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'surum', t.surum,
           'veri', case when g then public.m11_tanim_ucret_koy(v.x) else public.m11_tanim_gizle(v.x) end) order by t.id)
           from public.tanimlar t
           cross join lateral (select case when jsonb_typeof(t.veri) = 'object' and t.veri ? 'kullanicilar'
                        then jsonb_set(t.veri, '{kullanicilar}', public.iz__kullanicilar_maskele(t.veri -> 'kullanicilar')) else t.veri end as x) v), '[]'::jsonb);
end $$;

-- Arşiv / çöp: önceki paketlerin okuması aynen, sonuç üstüne ücret maskesi (gören için değişmez).
do $$ begin
  if to_regprocedure('public.arsiv_oku__m11(text, integer)') is null then
    alter function public.arsiv_oku(text, integer) rename to arsiv_oku__m11;
  end if;
  if to_regprocedure('public.cop_oku__m11()') is null then
    alter function public.cop_oku() rename to cop_oku__m11;
  end if;
end $$;
revoke all on function public.arsiv_oku__m11(text, integer) from public, anon, authenticated;
revoke all on function public.cop_oku__m11() from public, anon, authenticated;

create or replace function public.m11_arsiv_satir_gizle(x jsonb) returns jsonb
language plpgsql immutable set search_path = public as $$
begin
  if jsonb_typeof(x -> 'veri') <> 'object' then return x; end if;
  if x ->> 'tablo' = 'tanimlar' and jsonb_typeof(x -> 'veri' -> 'veri') = 'object' then
    return jsonb_set(x, '{veri,veri}', public.m11_tanim_gizle(x -> 'veri' -> 'veri'));
  end if;
  if x ->> 'tablo' = 'cop' and x -> 'veri' ->> 'tur' = 'tanim' and jsonb_typeof(x -> 'veri' -> 'veri') = 'object' then
    return jsonb_set(x, '{veri,veri,kayit}', coalesce(public.m11_tanim_oge_gizle(x -> 'veri' -> 'veri' ->> 'alan', x -> 'veri' -> 'veri' -> 'kayit'), 'null'::jsonb));
  end if;
  return x;
end $$;

create or replace function public.arsiv_oku(p_tablo text default null, p_sinir integer default 500) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v jsonb := public.arsiv_oku__m11(p_tablo, p_sinir);
begin
  if public.m11_ucret_gorur() then return v; end if;
  return coalesce((select jsonb_agg(public.m11_arsiv_satir_gizle(x) order by n) from jsonb_array_elements(v) with ordinality e(x, n)), '[]'::jsonb);
end $$;

create or replace function public.cop_oku() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v jsonb := public.cop_oku__m11();
begin
  if public.m11_ucret_gorur() then return v; end if;
  return coalesce((select jsonb_agg(case when x ->> 'tur' = 'tanim' and jsonb_typeof(x -> 'veri') = 'object'
           then jsonb_set(x, '{veri,kayit}', coalesce(public.m11_tanim_oge_gizle(x -> 'veri' ->> 'alan', x -> 'veri' -> 'kayit'), 'null'::jsonb))
           else x end order by n) from jsonb_array_elements(v) with ordinality e(x, n)), '[]'::jsonb);
end $$;

-- ── 5. Ürün kartı eski ücret alanları (urunler.proses_ucretleri, ek.araProsesUcretleri) ─────────────────────────────────────────────
-- Okuma: ürün okuması, arşiv ve çöp aynı `mg_urun_maskele`den geçer → ücret maskesi oraya eklenir (IMMUTABLE → STABLE: oturum izni okunur).
create or replace function public.mg_urun_maskele(r jsonb, p_alis boolean, p_satis boolean, p_bicim text)
 returns jsonb
 language plpgsql
 stable
 set search_path to 'public'
as $function$
declare
  ka text := case when p_bicim = 'satir' then 'alis_fiyati' else 'alisFiyati' end;
  ks text := case when p_bicim = 'satir' then 'satis_fiyati' else 'satisFiyati' end;
  kk text := case when p_bicim = 'satir' then 'fiyat_kurallari' else 'fiyatKurallari' end;
  ku text := case when p_bicim = 'satir' then 'proses_ucretleri' else 'prosesUcretleri' end;   -- M11 (7a)
  g jsonb := '[]'::jsonb;
  ek jsonb;
  ef jsonb;
  k text;
  u boolean;
begin
  if r is null or jsonb_typeof(r) <> 'object' then return r; end if;
  -- M11 (7a): ücret görmeyen için eski ücret alanları kaldırılır + işaret (anahtar yoksa da: "yok" ile "gizli" ayrılamasın).
  u := public.m11_ucret_gorur_bellek();
  if not u then
    r := r - ku; g := g || to_jsonb('proses_ucretleri'::text);
    if p_bicim = 'satir' then
      if jsonb_typeof(r -> 'ek') = 'object' then r := jsonb_set(r, '{ek}', (r -> 'ek') - 'araProsesUcretleri'); end if;
    else
      r := r - 'araProsesUcretleri';
    end if;
    g := g || to_jsonb('ek.araProsesUcretleri'::text);
  end if;
  -- 956 (7a kabul sınırı): "Maliyet OK" kaydı `ek.maliyetOnay.tamTL` işçilik + hammadde alışından TÜRETİLMİŞ tam maliyettir; ücret ya da alış
  -- görmeyen oturum onu görürse gizli ücreti (tam − görünen hammadde) geri çıkarabilir. Tutar kaldırılır, tarih / kim / tür kalır; işaret
  -- anahtar yoksa da konur ("onay yok" ile "tutar gizli" ayrılamasın).
  if not u or not p_alis then
    if p_bicim = 'satir' then
      if jsonb_typeof(r -> 'ek') = 'object' and jsonb_typeof(r -> 'ek' -> 'maliyetOnay') = 'object' then
        r := jsonb_set(r, '{ek,maliyetOnay}', (r -> 'ek' -> 'maliyetOnay') - 'tamTL');
      end if;
    elsif jsonb_typeof(r -> 'maliyetOnay') = 'object' then
      r := jsonb_set(r, '{maliyetOnay}', (r -> 'maliyetOnay') - 'tamTL');
    end if;
    g := g || to_jsonb('ek.maliyetOnay.tamTL'::text);
  end if;
  if p_alis and p_satis then
    return case when jsonb_array_length(g) = 0 then r else r || jsonb_build_object(case when p_bicim = 'satir' then 'gizli_alanlar' else 'gizliAlanlar' end, g) end;
  end if;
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
end $function$;

-- Yazma: farklı değer → yalnız ücret tanımlama + görme; gönderilmeyen alan zaten korunur (7-0a `korumali_yaz` / REST PATCH).
create or replace function public.m11_urun_ucret_koru() returns trigger
language plpgsql security definer set search_path = public as $$
declare d text[] := '{}';
begin
  if tg_op = 'UPDATE' then
    -- `ek` bütün olarak yazıldıysa (REST PATCH) ve gizli anahtar yoksa: YETKİSİZ yazarda eski değer korunur (K-6/7-2 — gönderilmeyen =
    -- korunur; tetikleyici "gönderilmedi" ile korumali_yaz `ek_yama: null` temizlemesini ayıramaz → yetkisizin ikisi de korunur, ölçüm 7a
    -- Y-15). Yetkili yazarda anahtarın kalkması gerçek temizlemedir.
    if not public.m11_ucret_yazabilir() and jsonb_typeof(old.ek) = 'object' and old.ek ? 'araProsesUcretleri' and jsonb_typeof(new.ek) = 'object' and not (new.ek ? 'araProsesUcretleri') then
      new.ek := new.ek || jsonb_build_object('araProsesUcretleri', old.ek -> 'araProsesUcretleri');
    end if;
    if not public.m11__esit(old.proses_ucretleri, new.proses_ucretleri) then d := d || 'proses_ucretleri'::text; end if;
    if not public.m11__esit(old.ek -> 'araProsesUcretleri', new.ek -> 'araProsesUcretleri') then d := d || 'ek.araProsesUcretleri'::text; end if;
    -- 956: maliyet onayı (türetilmiş tam maliyet). Tutarı GÖRMEYEN yazar (ücret ya da alış görmüyor): gönderilmeyen onay / tutar eskisinden
    -- korunur (maskeli okumadan geri yazılan kart onayı silmesin); onayı değiştirmesi (yeni onay, başka tutar, silme) 42501 — tutarını
    -- göremediği maliyeti onaylayamaz. Görebilen yazar (ücret + alış görme) eskisi gibi serbest.
    if not (public.m11_ucret_gorur() and public.gorebilir('alis')) and jsonb_typeof(old.ek -> 'maliyetOnay') = 'object' then
      if jsonb_typeof(new.ek) = 'object' and not (new.ek ? 'maliyetOnay') then
        new.ek := new.ek || jsonb_build_object('maliyetOnay', old.ek -> 'maliyetOnay');
      elsif jsonb_typeof(new.ek -> 'maliyetOnay') = 'object' and not (new.ek -> 'maliyetOnay' ? 'tamTL') and old.ek -> 'maliyetOnay' ? 'tamTL' then
        new.ek := jsonb_set(new.ek, '{maliyetOnay,tamTL}', old.ek -> 'maliyetOnay' -> 'tamTL');
      end if;
      if not public.m11__esit(old.ek -> 'maliyetOnay', new.ek -> 'maliyetOnay') then
        raise exception 'Yetki yok: maliyet onayı değiştirilemez — tutarı bu oturuma gizli (gereken: ücret · görme ve alış fiyatı görme). Kayıt yapılmadı'
          using errcode = '42501';
      end if;
    elsif not (public.m11_ucret_gorur() and public.gorebilir('alis')) and jsonb_typeof(new.ek -> 'maliyetOnay') = 'object' then
      raise exception 'Yetki yok: maliyet onayı yazılamaz — tutarı bu oturuma gizli (gereken: ücret · görme ve alış fiyatı görme). Kayıt yapılmadı'
        using errcode = '42501';
    end if;
  else
    if not public.m11__bos(new.proses_ucretleri) then d := d || 'proses_ucretleri'::text; end if;
    if not public.m11__bos(new.ek -> 'araProsesUcretleri') then d := d || 'ek.araProsesUcretleri'::text; end if;
    -- 957: yeni ürün yolu. Tutarı GÖRMEYEN yazar (ücret ya da alış görmüyor) yeni üründe maliyet onayı OLUŞTURAMAZ — tutarlı, tutarsız
    -- (maskeli kopya) ya da başka biçimde; onaysız (mali olmayan) ürün açma etkilenmez. Sessizce atılmaz (otomatik veri düzeltme yok):
    -- açık 42501. JSON null "onay yok" sayılır. İstemcide ürün kopyalama yolu onayı taşımaz (956 taraması), bu ret yalnız doğrudan yazmada.
    if not (public.m11_ucret_gorur() and public.gorebilir('alis')) and jsonb_typeof(new.ek) = 'object'
       and new.ek ? 'maliyetOnay' and jsonb_typeof(new.ek -> 'maliyetOnay') <> 'null' then
      raise exception 'Yetki yok: yeni üründe maliyet onayı oluşturulamaz — tutarı bu oturuma gizli (gereken: ücret · görme ve alış fiyatı görme). Kayıt yapılmadı'
        using errcode = '42501';
    end if;
  end if;
  if cardinality(d) > 0 and not public.m11_ucret_yazabilir() then
    raise exception 'Yetki yok: ürün işçilik ücreti (%) değiştirilemez — kayıt yapılmadı (gereken: ücret · görme ve ücret · tanımlama)',
      array_to_string(d, ', ') using errcode = '42501';
  end if;
  return new;
end $$;
drop trigger if exists a00_m11_urun_ucret_koru on public.urunler;
create trigger a00_m11_urun_ucret_koru before insert or update on public.urunler
  for each row execute function public.m11_urun_ucret_koru();

-- ── 6. Maaş tahakkuku sunucuda ───────────────────────────────────────────────────────────────────────────────────────────────────────
-- Ay / kişi anahtarı istemcideki `maasFisNo` ile AYNI biçim: MAAS-YYYY-MM-<cari kodu 4 hane> (kod yoksa cari kimliği).
create or replace function public.m11_maas_anahtari(p_ay text, p_cari text) returns text
language sql stable security definer set search_path = public as $$
  select 'MAAS-' || p_ay || '-' || case when c.kod is not null and c.kod > 0 then lpad(c.kod::text, greatest(4, length(c.kod::text)), '0') else c.id end
    from public.cariler c where c.id = p_cari
$$;

-- Bu anahtarla yazılmış (iptal edilmemiş) tahakkuk: tek fiş defterinde (fiş ek'i) ya da eski cari hareketinde.
create or replace function public.m11_maas_yazilmis(p_anahtar text) returns text
language sql stable security definer set search_path = public as $$
  select coalesce(
    (select f.id from public.stk_fis f where not f.iptal and f.tur = 'Maaş' and f.ek ->> 'maasAnahtari' = p_anahtar order by f.olusturma limit 1),
    (select coalesce(h.fis_no, h.id) from public.car_hareket h where not coalesce(h.iptal, false)
        and (h.ek ->> 'maasAnahtari' = p_anahtar or h.fis_no = p_anahtar) order by h.olusturma limit 1))
$$;

create or replace function public.maas_tahakkuk_durumu(p_ay text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare t jsonb; g boolean; sonuc jsonb := '[]'::jsonb; b jsonb; p jsonb; c record; anahtar text; fis text; d jsonb; n numeric; durum text;
begin
  perform public.mg__oturum_denetle();
  if coalesce(p_ay, '') !~ '^[0-9]{4}-(0[1-9]|1[0-2])$' then
    raise exception 'Ay biçimi YYYY-AA olmalı (%)', p_ay using errcode = '22023';
  end if;
  g := public.m11_ucret_gorur();
  if not (g or coalesce(public.yetki_var_mi(array['cari'], 'kaydetme'), false)) then
    raise exception 'Bu işlem için yetkiniz yok (gereken: cari kaydetme ya da ücret görme)' using errcode = '42501';
  end if;
  select veri into t from public.tanimlar where id = 'tekil';
  if jsonb_typeof(t -> 'bolumler') <> 'array' then return sonuc; end if;
  for b in select e from jsonb_array_elements(t -> 'bolumler') with ordinality a(e, i) order by i loop
    if jsonb_typeof(b) <> 'object' or jsonb_typeof(b -> 'personel') <> 'array' or coalesce(b ->> 'id', '') = '' then continue; end if;
    for p in select e from jsonb_array_elements(b -> 'personel') with ordinality a(e, i) order by i loop
      if jsonb_typeof(p) <> 'object' or coalesce(p ->> 'cariId', '') = '' then continue; end if;
      select x.id, x.unvan, x.pasif into c from public.cariler x where x.id = p ->> 'cariId';
      if not found or coalesce(c.pasif, false) then continue; end if;
      anahtar := public.m11_maas_anahtari(p_ay, c.id);
      fis := public.m11_maas_yazilmis(anahtar);
      select deger into d from public.tnm_ucret_gizli where yol = 'maas' and oge = b ->> 'id' and alt = c.id;
      n := case when found then public.m11__sayi(d) end;
      durum := case when fis is not null then 'yazildi'
                    when d is null then 'eksik'
                    when n is null then 'bozuk'
                    when n <= 0 then 'sifir'
                    else 'bekliyor' end;
      sonuc := sonuc || jsonb_build_array(jsonb_build_object('bolumId', b ->> 'id', 'cariId', c.id, 'maasAnahtari', anahtar, 'durum', durum, 'fisNo', fis)
                 || case when g and n is not null then jsonb_build_object('tutar', n) else '{}'::jsonb end);
    end loop;
  end loop;
  return sonuc;
end $$;

-- Onay: istemcinin para fişi yükü TUTARSIZ gelir; tutarı sunucu ayrı tablodan koyar. Eksik / bozuk / sıfır maaşta DURUR (sıfır yazılmaz).
-- Aynı ay anahtarlı fiş varsa (başka cihaz / yeniden gönderim) yazmaz, onu döner; aynı istek kimliği `fis_kes`te zaten tek fiş.
create or replace function public.maas_tahakkuk_kes(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_ay text := p ->> 'ay'; v_bolum text := p ->> 'bolumId'; v_cari text := p ->> 'cariId'; v_istek text := nullif(btrim(coalesce(p ->> 'istek', '')), '');
  y jsonb := p -> 'yuk'; t jsonb; b jsonb; c record; anahtar text; fis text; d jsonb; n numeric; s jsonb; r jsonb;
begin
  perform public.mg__oturum_denetle();
  if coalesce(v_ay, '') !~ '^[0-9]{4}-(0[1-9]|1[0-2])$' then raise exception 'Ay biçimi YYYY-AA olmalı (%)', v_ay using errcode = '22023'; end if;
  if v_istek is null then raise exception 'İstek kimliği yok (yeniden gönderimde çift fiş olmasın diye zorunlu)' using errcode = '22023'; end if;
  -- Onay = cari kaydetme (seçim: durum listesiyle aynı kapı; para fişi yolu bugün herhangi bir yazma yetkisiyle açık — ölçüm 7a M-9).
  if not coalesce(public.yetki_var_mi(array['cari'], 'kaydetme'), false) and auth.jwt() is not null then
    raise exception 'Bu işlem için yetkiniz yok (gereken: cari kaydetme)' using errcode = '42501';
  end if;
  if jsonb_typeof(y) <> 'object' or jsonb_typeof(y -> 'fis') <> 'object' or jsonb_typeof(y -> 'cari' -> 'satirlar') <> 'array'
     or jsonb_array_length(y -> 'cari' -> 'satirlar') <> 1 then
    raise exception 'Maaş fişi yükü geçersiz (tek cari satırı beklenir)' using errcode = 'M7A05';
  end if;
  if y ? 'stok' or y ? 'kasa' or y ? 'bagli' or y ? 'alt' then
    raise exception 'Maaş tahakkuku fişi stok / kasa / bağlı fiş taşıyamaz' using errcode = 'M7A05';
  end if;
  if coalesce(y -> 'fis' ->> 'tur', '') <> 'Maaş' then raise exception 'Maaş tahakkuku yalnız Maaş fişi keser' using errcode = 'M7A05'; end if;
  s := y -> 'cari' -> 'satirlar' -> 0;
  if s ->> 'cari_id' is distinct from v_cari or coalesce(s ->> 'tarih', '') <> v_ay || '-01' then
    raise exception 'Maaş fişi satırı bu personel / ay için değil' using errcode = 'M7A05';
  end if;
  select x.id, x.unvan, x.pasif into c from public.cariler x where x.id = v_cari;
  if not found then raise exception 'Personel carisi bulunamadı (%)', v_cari using errcode = 'M7A03'; end if;
  if coalesce(c.pasif, false) then raise exception 'Personel carisi pasif: % — tahakkuk yazılmadı', c.unvan using errcode = 'M7A03'; end if;
  select veri into t from public.tanimlar where id = 'tekil';
  select e into b from jsonb_array_elements(coalesce(t -> 'bolumler', '[]'::jsonb)) e where e ->> 'id' = v_bolum limit 1;
  if b is null or not exists (select 1 from jsonb_array_elements(coalesce(b -> 'personel', '[]'::jsonb)) q where q ->> 'cariId' = v_cari) then
    raise exception '% bu bölümün personeli değil — tahakkuk yazılmadı', c.unvan using errcode = 'M7A03';
  end if;
  anahtar := public.m11_maas_anahtari(v_ay, v_cari);
  perform pg_advisory_xact_lock(hashtextextended('maas_tahakkuk:' || anahtar, 0));
  fis := public.m11_maas_yazilmis(anahtar);
  if fis is not null then
    return jsonb_build_object('fisNo', fis, 'zatenVar', true, 'maasAnahtari', anahtar);
  end if;
  -- 956 (ölçüm 7a Mİ-5 / Mİ-9): bu istek kimliği zaten bir fişte kullanılmışsa ve o fiş bu ayın AKTİF tahakkuku değilse (iptal edilmiş, ya da
  -- başka ay / kişinin fişi) `fis_kes` onu sessizce "yazıldı" diye dönerdi: iptal edilmiş tahakkuk kesilmiş sanılır (ay boş kalır) ya da başka
  -- ayın fişi bu ayınki sanılır. Açık ret; istemci o kimliği bırakır, yeni kimlikle yeniden dener (yeni fiş tek aktif kalır: kilit + dizin).
  if exists (select 1 from public.stk_fis f where f.istek = v_istek) then
    raise exception 'Bu istek kimliği iptal edilmiş ya da başka bir ay / kişinin maaş fişine ait — tahakkuk yazılmadı. Yeniden deneyin (yeni istek).'
      using errcode = 'M7A06';
  end if;
  select deger into d from public.tnm_ucret_gizli where yol = 'maas' and oge = v_bolum and alt = v_cari;
  if not found then
    raise exception 'Maaş tanımlı değil: % (% bölümü) — tahakkuk yazılmadı, sıfır yazılmaz. Maaşı ücret tanımlama yetkisi olan kullanıcı girmeli.',
      c.unvan, coalesce(b ->> 'ad', v_bolum) using errcode = 'M7A01';
  end if;
  n := public.m11__sayi(d);
  if n is null then raise exception 'Maaş değeri bozuk: % — tahakkuk yazılmadı', c.unvan using errcode = 'M7A02'; end if;
  if n <= 0 then raise exception 'Maaş sıfır / eksi: % — tahakkuk yazılmadı', c.unvan using errcode = 'M7A02'; end if;
  -- Tutar ve anahtar sunucudan; satırın mali `ek` anahtarları (birim fiyat, matrah, KDV…) maaş fişinde anlamsız → kaldırılır.
  s := jsonb_set(s, '{tutar}', to_jsonb(n));
  if jsonb_typeof(s -> 'ek') = 'object' then
    s := jsonb_set(s, '{ek}', ((s -> 'ek') - 'birimFiyat' - 'hamBirimFiyat' - 'matrah' - 'kdvOrani' - 'kdvTutari' - 'hesapTutar')
                               || jsonb_build_object('maasAnahtari', anahtar, 'bolumId', v_bolum));
  else
    s := s || jsonb_build_object('ek', jsonb_build_object('maasAnahtari', anahtar, 'bolumId', v_bolum));
  end if;
  y := jsonb_set(y, '{cari,satirlar}', jsonb_build_array(s));
  y := jsonb_set(y, '{fis}', (y -> 'fis') || jsonb_build_object('tutar', n, 'cariId', v_cari,
         'ek', coalesce(y -> 'fis' -> 'ek', '{}'::jsonb) || jsonb_build_object('maasAnahtari', anahtar, 'bolumId', v_bolum)));
  y := y || jsonb_build_object('istek', v_istek);
  perform set_config('m11.maas_kes', '1', true);
  r := public.fis_kes(y);
  perform set_config('m11.maas_kes', '', true);
  return (r - 'kalemler') || jsonb_build_object('maasAnahtari', anahtar)
         || case when public.m11_ucret_gorur() then jsonb_build_object('tutar', n) else '{}'::jsonb end;
end $$;

-- Tahakkuk fişi (ay anahtarlı Maaş fişi) YALNIZ yukarıdaki işlevle: eski istemcinin istemcide hesaplanmış tutarı yazılamaz; aynı anahtarla
-- ikinci fiş veritabanı düzeyinde de yazılamaz (iptal edilmişse yenisi yazılabilir).
create or replace function public.m11_maas_fis_koru() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.tur = 'Maaş' and coalesce(new.ek ->> 'maasAnahtari', '') <> '' and coalesce(current_setting('m11.maas_kes', true), '') <> '1'
     and auth.jwt() is not null then
    raise exception 'Maaş tahakkuku yalnız sunucu işleviyle yazılır (tutarı sunucu belirler) — kayıt yapılmadı. Uygulamayı güncelleyin.'
      using errcode = 'M7A04';
  end if;
  return new;
end $$;
drop trigger if exists a00_m11_maas_fis_koru on public.stk_fis;
create trigger a00_m11_maas_fis_koru before insert on public.stk_fis for each row execute function public.m11_maas_fis_koru();
create unique index if not exists stk_fis_m11_maas_anahtari on public.stk_fis ((ek ->> 'maasAnahtari'))
  where tur = 'Maaş' and not iptal and (ek ->> 'maasAnahtari') is not null;

-- ── 6b. Tanımlar'dan ücret OKUYAN öteki sunucu yolları ───────────────────────────────────────────────────────────────────────────────
-- (1) E1 ücret önerisi `stk2_a4_ucret_onerileri` (M4) ara proses tanım ücretini `tanimlar.veri -> araProsesler[].ucret`ten okuyordu. Değer artık
--     ayrı tabloda; değiştirilmezse öneri kaynağı 'tanimlar.araProsesler.ucret' SESSİZCE boşalırdı (ücret önerisi kaybolurdu). İşlevin
--     tanimlar okuması, değerleri geri koyan `m11_tanim_ucret_koy` üstünden yapılır. İşlev zaten ucret.gor kapılı çağıranlardan (öneri
--     listesi / onay) çağrılır; gövde başka hiçbir yerde değişmez. Metin değişimi TEK yerde olmalı — değilse kurulum DURUR (sessiz geçiş yok).
do $$
declare d text; eski text := '(select veri from public.tanimlar where id = ''tekil'')';
        yeni text := '(select public.m11_tanim_ucret_koy(veri) from public.tanimlar where id = ''tekil'')';
begin
  d := pg_get_functiondef('public.stk2_a4_ucret_onerileri()'::regprocedure);
  if position(yeni in d) > 0 then return; end if;   -- tekrar çalıştırma
  if (length(d) - length(replace(d, eski, ''))) / length(eski) <> 1 then
    raise exception 'M11: stk2_a4_ucret_onerileri beklenen tanimlar okumasını tam bir kez içermiyor — kurulum durdu' using errcode = 'P0001';
  end if;
  execute replace(d, eski, yeni);
end $$;

-- (2) `veri_sifirla` (yalnız SQL düzenleyicisinden; cariler / tanımlar boşaltılır) ayrı tabloyu bilmiyordu: maaş / ücret değerleri
--     sıfırlamadan sonra sahipsiz kalırdı. Sarmalayıcı: önce özgün işlev (tüm denetimleri, jwt reddi dahil), başarılıysa ayrı tablo da
--     boşaltılır ve sonuca yazılır.
do $$ begin
  if to_regprocedure('public.veri_sifirla__m11(text, text[])') is null then
    alter function public.veri_sifirla(text, text[]) rename to veri_sifirla__m11;
  end if;
end $$;
revoke all on function public.veri_sifirla__m11(text, text[]) from public, anon, authenticated;
create or replace function public.veri_sifirla(p_onay text, p_ek text[] default '{}'::text[])
returns jsonb language plpgsql security definer set search_path = public as $$
declare r jsonb; n bigint;
begin
  r := public.veri_sifirla__m11(p_onay, p_ek);
  select count(*) into n from public.tnm_ucret_gizli;
  delete from public.tnm_ucret_gizli;
  r := jsonb_set(r, '{bosaltilan}', coalesce(r -> 'bosaltilan', '{}'::jsonb) || jsonb_build_object('tnm_ucret_gizli', n));
  if r -> 'veriKalanTablolar' ? 'tnm_ucret_gizli' then r := jsonb_set(r, '{veriKalanTablolar}', (r -> 'veriKalanTablolar') - 'tnm_ucret_gizli'); end if;
  return r;
end $$;
revoke all on function public.veri_sifirla(text, text[]) from public, anon, authenticated;

-- ── 7. Haklar ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
do $$ declare f text; begin
  foreach f in array array['m11_ucret_gorur()', 'm11_ucret_yazabilir()', 'm11_ucret_gorur_bellek()', 'm11__sayi(jsonb)', 'm11__bos(jsonb)',
    'm11__esit(jsonb,jsonb)', 'm11__isle(text,text,text,jsonb,boolean,text)', 'm11__liste_ayir(jsonb,text,text,text,boolean,text)',
    'm11_tanim_ucret_ayir()', 'm11_tanim_gizle(jsonb)', 'm11_tanim_ucret_koy(jsonb)', 'm11_tanim_oge_gizle(text,jsonb)',
    'm11_arsiv_satir_gizle(jsonb)', 'm11_urun_ucret_koru()', 'm11_maas_anahtari(text,text)', 'm11_maas_yazilmis(text)', 'm11_maas_fis_koru()'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
  end loop;
  foreach f in array array['tanimlar_oku()', 'arsiv_oku(text,integer)', 'cop_oku()', 'maas_tahakkuk_durumu(text)', 'maas_tahakkuk_kes(jsonb)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated, service_role', f);
  end loop;
end $$;

-- ── 8. Göç: değerler `tanimlar`dan ayrı tabloya (bir kez; tekrar çalışmada değer kalmamıştır) ──────────────────────────────────────
-- Görüntü kopyası ALINMAZ (göç öncesi satırın — değerli — yeni bir arşiv kopyası doğmasın). Önceki kopyalar okumada maskelenir.
alter table public.tanimlar disable trigger arsiv_goruntu;
update public.tanimlar set veri = veri where id = 'tekil';
alter table public.tanimlar enable trigger arsiv_goruntu;

commit;
