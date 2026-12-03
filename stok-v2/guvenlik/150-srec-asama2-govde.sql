-- =====================================================================================================================
--  150 — SİPARİŞ REÇETESİ AŞAMA 2: SUNUCU (gövde). ELLE ÇALIŞTIRILMAZ: 150-srec-asama2-uret.py bunu 146 çekirdeği ve R17'nin yamalı
--  teslim işlevleriyle birleştirip 150-srec-asama2-uygula.sql'i üretir. YALNIZ YEREL (kullanıcı, 3 Aralık: "6. bölümdeki 2. aşama
--  kapsamını yalnız yerelde uygulamanı onaylıyorum … Canlı kurulum, eski veri onarımı, main'e birleştirme, surum.json ve yayın için onay yok").
--
--  NE KURAR
--    Tablolar   srec_kalem (reçetenin sahibi kalem; sipariş satırları ek.srecKalemId ile bağlanır) · siparis_recete_degisiklik (taslak /
--               onaylı, sürümlü) · uretim_siparis_bag (açık bağ: emir + kalem + beden + miktar) · srec_asim_onay (O20) · srec_istek (yeniden
--               deneme) · uretim.recete_sabit + recete_sabit_bilgi
--    Kapı       srec.kapi (işlem yerel). Yeni tablolar ve korunan sütunlar YALNIZ bu dosyanın işlevleriyle yazılır; başka her yazma KR108.
--    İşlevler   kalem oluştur / değişiklik yaz / sipariş onayı / emir aç + sabitle + bağ + rezervasyon (tek işlem) / onaylı güncelleme /
--               emir, bağ, kalem iptali / kalem birleştirme (O19) / aşım onayı (O20)
--    Kapılar    iş verme (KR107, KR109, KR111) · teslim: sabit reçeteli emirde R17 denetimi SABİT satırları okur (KR108, KR109, KR110)
--  ESKİ KAYIT: sabit reçetesi olmayan emir, srecKalemId taşımayan sipariş satırı ve ürün reçetesi BUGÜNKÜ (R17) yolda kalır; hiçbir eski
--  kayıt yeni yapıya kendiliğinden alınmaz, dönüştürülmez, silinmez.
--  Hata kodları: KR100 / KR101 (146) · KR105 başlamış / iptal · KR106 değişiklik yok / eski uç · KR107 iş verme durdu · KR108 eski yol /
--  korunan kayda kapısız yazma · KR109 sabit reçete bütünlüğü · KR110 tüketim yok / kaldırıldı satırına · KR111 verilen anahtarı sabit
--  reçetede yok · KR112 planlama / bağ / birleştirme / aşım kuralı.
--  SQL Editor kuralı: dosyada dolar işareti yalnız işlev gövdesini açan / kapatan çift biçimde geçer.
-- =====================================================================================================================

-- ---- TABLOLAR -------------------------------------------------------------------------------------------------------
create table if not exists public.srec_kalem (
  id text primary key,
  siparis_id text not null,
  urun_id text not null,
  renk_id text not null,
  iptal boolean not null default false,
  birlesti_hedef text references public.srec_kalem (id),   -- O19: aynı sonuçlu kalemle birleşti; bağları kendi kimliğiyle durur
  olusturma timestamptz not null default now(),
  guncelleme timestamptz not null default now()
);
create index if not exists srec_kalem_siparis on public.srec_kalem (siparis_id);

create table if not exists public.siparis_recete_degisiklik (
  sira bigserial primary key,
  hedef text not null,                         -- değişikliğin kimliği (veri.id); aynı hedefin sonraki sürümü öncekinin yerine geçer
  siparis_id text not null,
  kalem_id text references public.srec_kalem (id),   -- null = sipariş geneli (ambalaj)
  veri jsonb,                                  -- null = bu hedefi kaldır (onaylanınca)
  durum text not null check (durum in ('taslak', 'onayli', 'vazgecildi')),
  olusturma timestamptz not null default now(),
  onay_zamani timestamptz,
  onaylayan text
);
create index if not exists srd_siparis on public.siparis_recete_degisiklik (siparis_id, durum);

create table if not exists public.uretim_siparis_bag (
  id text primary key,
  emir_id text not null,
  kalem_id text not null references public.srec_kalem (id),
  olcu_id text not null,
  miktar numeric not null check (miktar > 0 and miktar = round(miktar, 6)),
  iptal boolean not null default false,
  olusturma timestamptz not null default now(),
  iptal_zamani timestamptz
);
create unique index if not exists usb_tekil on public.uretim_siparis_bag (emir_id, kalem_id, olcu_id) where not iptal;
create index if not exists usb_kalem on public.uretim_siparis_bag (kalem_id, olcu_id) where not iptal;

create table if not exists public.srec_asim_onay (
  id bigserial primary key,
  kalem_id text not null,                      -- kök kalem
  olcu_id text not null,
  bag_toplam numeric not null,
  kalem_miktar numeric not null,
  onaylayan text,
  gerekce text,
  zaman timestamptz not null default now(),
  unique (kalem_id, olcu_id, bag_toplam, kalem_miktar)
);

create table if not exists public.srec_istek (
  istek text primary key,
  islem text not null,
  girdi_ozet text not null,
  sonuc jsonb not null,
  zaman timestamptz not null default now()
);

alter table public.uretim add column if not exists recete_sabit jsonb;
alter table public.uretim add column if not exists recete_sabit_bilgi jsonb;

-- RLS: okuma açık (giriş yapmış), yazma YOK — yazma yalnız security definer işlevlerden (tablo sahibi) ve onlar da kapıyı açar.
do $$
declare t text;
begin
  foreach t in array array['srec_kalem', 'siparis_recete_degisiklik', 'uretim_siparis_bag', 'srec_asim_onay', 'srec_istek'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists srec_oku on public.%I', t);
    if exists (select 1 from pg_roles where rolname = 'authenticated') then
      execute format('create policy srec_oku on public.%I for select to authenticated using (true)', t);
      execute format('revoke insert, update, delete, truncate on public.%I from anon, authenticated', t);
      execute format('grant select on public.%I to authenticated', t);
    end if;
  end loop;
end
$$;

-- ---- KAPI -----------------------------------------------------------------------------------------------------------
create or replace function public.srec_kapi_acik() returns boolean language sql stable as $$
  select coalesce(current_setting('srec.kapi', true), '') = 'acik'
$$;
create or replace function public.srec_kapi(ac boolean) returns void language sql volatile as $$
  select set_config('srec.kapi', case when ac then 'acik' else '' end, true)
$$;

-- Yeni tablolara kapısız yazma: istemci, SQL Editor ya da başka işlev (kapıyı açan bu dosyanın işlevleri dışında) yazamaz.
create or replace function public.srec_tablo_koru() returns trigger language plpgsql as $$
begin
  if not public.srec_kapi_acik() then
    raise exception 'KR108: % tablosu yalnız sipariş reçetesi işlevleriyle yazılır — hiçbir şey değişmedi.', tg_table_name using errcode = 'KR108';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end
$$;

-- ÜRETİM EMRİ: sabit reçeteli emrin reçetesi, bilgisi, ürünü, rengi ve bedenleri eski yoldan değişmez; silinmez (iptal işlevle).
-- Sabit reçetesiz (eski) emir bu tetikleyiciye takılmaz. Eski yoldan sabit reçeteli emir AÇILAMAZ (yalnız srec_emir_ac).
create or replace function public.srec_uretim_koru() returns trigger language plpgsql as $$
begin
  if public.srec_kapi_acik() then return case when tg_op = 'DELETE' then old else new end; end if;
  -- UPSERT (insert … on conflict do update; alt_yaz ve istemci böyle yazar): satır zaten varsa ekleme denemesi güncellemeye döner ve
  -- BEFORE UPDATE tetikleyicisi eski / yeni değerle ayrıca çalışır. Ekleme aşamasında karar verilmez (var olan satır "yeni" sanılmasın).
  if tg_op = 'INSERT' and exists (select 1 from public.uretim x where x.id = new.id) then return new; end if;
  if tg_op = 'INSERT' then
    if new.recete_sabit is not null or new.recete_sabit_bilgi is not null then
      raise exception 'KR108: Sipariş reçetesine sabit üretim emri yalnız planlama işleviyle açılır — kaydedilmedi.' using errcode = 'KR108';
    end if;
    return new;
  end if;
  if tg_op = 'DELETE' then
    if old.recete_sabit is not null or old.recete_sabit_bilgi is not null then
      raise exception 'KR108: "%" emri sipariş reçetesine bağlı — silinmez; iptal işleviyle iptal edilir. Hiçbir şey değişmedi.', old.siparis_no using errcode = 'KR108';
    end if;
    return old;
  end if;
  if old.recete_sabit is null and old.recete_sabit_bilgi is null then
    if new.recete_sabit is not null or new.recete_sabit_bilgi is not null then
      raise exception 'KR108: Eski emre sipariş reçetesi eski yoldan yazılamaz — hiçbir şey değişmedi.' using errcode = 'KR108';
    end if;
    return new;
  end if;
  if new.recete_sabit is distinct from old.recete_sabit or new.recete_sabit_bilgi is distinct from old.recete_sabit_bilgi
     or new.urun_id is distinct from old.urun_id or new.renk is distinct from old.renk
     or new.beden_miktarlari is distinct from old.beden_miktarlari
     or (new.ek -> 'renkId') is distinct from (old.ek -> 'renkId') or (new.ek -> 'olcuIdleri') is distinct from (old.ek -> 'olcuIdleri') then
    raise exception 'KR108: "%" emri sipariş reçetesine sabit — reçete, ürün, renk ve beden miktarları eski yoldan değişmez (güncelleme onaylı işlemle). Hiçbir şey değişmedi.', old.siparis_no
      using errcode = 'KR108';
  end if;
  return new;
end
$$;

-- SİPARİŞ SATIRI: yeni yapıya bağlı satır (ek.srecKalemId) eski yoldan başka kaleme taşınamaz, bağı kaldırılamaz, ürünü / rengi / bedeni
-- değişmez, silinmez (kalem iptali işlevle), eski planlamaya (078: satır bölme + planlama.referansNo) giremez. Miktar değişir (sipariş
-- düzeltmesi; azalınca O20). Eski satıra bağ eski yoldan yazılamaz (eski kayıt yeni kurala YANLIŞLIKLA alınmaz; yalnız srec_kalem_olustur).
create or replace function public.srec_siparis_satir_koru() returns trigger language plpgsql as $$
declare eski text; yeni text;
begin
  if public.srec_kapi_acik() then return case when tg_op = 'DELETE' then old else new end; end if;
  -- UPSERT (insert … on conflict do update; alt_yaz ve istemci böyle yazar): satır zaten varsa ekleme denemesi güncellemeye döner ve
  -- BEFORE UPDATE tetikleyicisi eski / yeni değerle ayrıca çalışır. Ekleme aşamasında karar verilmez (var olan satır "yeni" sanılmasın).
  if tg_op = 'INSERT' and exists (select 1 from public.siparis_kalemleri x where x.id = new.id) then return new; end if;
  eski := case when tg_op <> 'INSERT' and jsonb_typeof(old.ek) = 'object' then nullif(old.ek ->> 'srecKalemId', '') end;
  yeni := case when tg_op <> 'DELETE' and jsonb_typeof(new.ek) = 'object' then nullif(new.ek ->> 'srecKalemId', '') end;
  if tg_op = 'DELETE' then
    if eski is not null then
      raise exception 'KR108: Sipariş satırı sipariş reçetesi kalemine bağlı — silinmez (miktarı düzeltin ya da kalemi iptal edin). Hiçbir şey değişmedi.' using errcode = 'KR108';
    end if;
    return old;
  end if;
  if eski is distinct from yeni then
    raise exception 'KR108: Sipariş satırının sipariş reçetesi kalemi bağı eski yoldan değişmez — hiçbir şey değişmedi.' using errcode = 'KR108';
  end if;
  if eski is not null and (new.urun_id is distinct from old.urun_id or new.renk is distinct from old.renk or new.beden is distinct from old.beden
       or (new.ek -> 'renkId') is distinct from (old.ek -> 'renkId') or (new.ek -> 'olcuId') is distinct from (old.ek -> 'olcuId')
       or new.planlama is distinct from old.planlama) then
    raise exception 'KR108: Sipariş satırı sipariş reçetesi kalemine bağlı — ürün, renk, beden ve planlama eski yoldan değişmez (planlama bağ kaydıyla). Hiçbir şey değişmedi.'
      using errcode = 'KR108';
  end if;
  return new;
end
$$;

-- REZERVASYON: sipariş reçetesinin yazdığı satırlar (kimlik "srez-") eski yoldan yalnız TÜKETİLEN alanında değişir (teslimde düşüm);
-- silinmez, miktarı / malzemesi değişmez. Sabit reçeteli emir adına eski yoldan yeni rezervasyon açılmaz.
create or replace function public.srec_rezervasyon_koru() returns trigger language plpgsql as $$
begin
  if public.srec_kapi_acik() then return case when tg_op = 'DELETE' then old else new end; end if;
  if tg_op in ('UPDATE', 'DELETE') and old.id like 'srez-%' then
    if tg_op = 'DELETE' or (to_jsonb(new) - 'tuketilen' - 'surum') is distinct from (to_jsonb(old) - 'tuketilen' - 'surum') then
      raise exception 'KR108: Sipariş reçetesi rezervasyonu eski yoldan değişmez (yalnız tüketim düşümü) — hiçbir şey değişmedi.' using errcode = 'KR108';
    end if;
  end if;
  -- UPSERT (insert … on conflict do update; alt_yaz ve istemci böyle yazar): satır zaten varsa ekleme denemesi güncellemeye döner ve
  -- BEFORE UPDATE tetikleyicisi eski / yeni değerle ayrıca çalışır. Ekleme aşamasında karar verilmez (var olan satır "yeni" sanılmasın).
  if tg_op = 'INSERT' and exists (select 1 from public.stok_rezervasyonlari x where x.id = new.id) then return new; end if;
  if tg_op = 'INSERT' and (new.id like 'srez-%' or exists (select 1 from public.uretim u where u.siparis_no = new.uretim_no and u.recete_sabit is not null)) then
    raise exception 'KR108: Sipariş reçetesine sabit emrin rezervasyonu eski yoldan açılamaz — hiçbir şey değişmedi.' using errcode = 'KR108';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end
$$;

-- ---- OKUMA YARDIMCILARI ---------------------------------------------------------------------------------------------
create or replace function public.srec_kok(p_kalem text) returns text language sql stable as $$
  select coalesce(k.birlesti_hedef, k.id) from public.srec_kalem k where k.id = p_kalem
$$;

-- Kalemin (kök + ona birleşenler) beden miktarları { olcuId: n } — sipariş satırlarının GÜNCEL miktarından (azalma O20'ye düşer).
create or replace function public.srec_kalem_miktarlari(p_kok text) returns jsonb language sql stable as $$
  select coalesce(jsonb_object_agg(o, m), '{}'::jsonb) from (
    select sk.ek ->> 'olcuId' as o, sum(coalesce(sk.miktar, 0)) as m
      from public.siparis_kalemleri sk join public.srec_kalem k on k.id = sk.ek ->> 'srecKalemId'
     where coalesce(k.birlesti_hedef, k.id) = p_kok and jsonb_typeof(sk.ek) = 'object'
     group by 1) q where o is not null
$$;

-- Etkin değişiklikler: her hedefin son ONAYLI sürümü (taslak_dahil: taslak sürüm onaylıdan sonra gelirse o). veri null = kaldırılmış.
create or replace function public.srec_etkin_degisiklikler(p_siparis text, p_kalem text, p_taslak boolean) returns jsonb language sql stable as $$
  select coalesce(jsonb_agg(q.veri order by q.ilk), '[]'::jsonb) from (
    select distinct on (d.hedef) d.hedef, d.veri, min(d.sira) over (partition by d.hedef) as ilk
      from public.siparis_recete_degisiklik d
     where d.siparis_id = p_siparis and d.kalem_id is not distinct from p_kalem
       and (d.durum = 'onayli' or (p_taslak and d.durum = 'taslak'))
     order by d.hedef, d.sira desc) q
   where q.veri is not null
$$;

-- Katalog: sunucu KENDİ tablolarından kurar (istemciden gelmez). Hammadde: reçete satırları + değişikliklerin hedef / varyant kartları.
create or replace function public.srec_katalog(p_urun text, standart jsonb, degs jsonb, sipg jsonb) returns jsonb language sql stable as $$
  with h as (
    select distinct x as id from (
      select r ->> 'hammaddeUrunId' as x from jsonb_array_elements(standart) r where jsonb_typeof(r) = 'object'
      union all select d ->> 'hedefHammaddeId' from jsonb_array_elements(degs || sipg) d where jsonb_typeof(d) = 'object'
      union all select v.urun_id from jsonb_array_elements(degs) d join public.stk_varyant v on v.id = d ->> 'varyantId' where jsonb_typeof(d) = 'object') q
     where x is not null and x <> '')
  select jsonb_build_object(
    'hammaddeler', (select coalesce(jsonb_agg(jsonb_build_object('id', u.id, 'ad', u.ad, 'birimId', coalesce(u.birim, ''),
                       'ambalaj', coalesce(u.kategori, '') <> 'Mamul' and coalesce(u.malzeme_tipi, '') = 'Ambalaj',
                       'siparisteDegisen', coalesce(u.ek -> 'siparisteDegisen' = 'true'::jsonb, false),
                       'sipariseCikarilabilir', coalesce(u.ek -> 'sipariseCikarilabilir' = 'true'::jsonb, false)) order by u.id collate "C"), '[]'::jsonb)
                      from public.urunler u where u.id in (select id from h)),
    'varyantlar', (select coalesce(jsonb_agg(jsonb_build_object('id', v.id, 'hammaddeId', v.urun_id, 'renkId', coalesce(v.renk_id, ''), 'renkAd', coalesce(r.ad, ''),
                       'olcuId', coalesce(v.olcu_id, ''), 'aktif', v.aktif and coalesce(r.aktif, true) and coalesce(o.aktif, true)) order by v.id collate "C"), '[]'::jsonb)
                     from public.stk_varyant v left join public.stk_renk r on r.id = v.renk_id left join public.stk_olcu o on o.id = v.olcu_id
                    where v.urun_id in (select id from h)),
    'urunProsesleri', jsonb_build_object(p_urun, (
        select coalesce(jsonb_agg(p order by p collate "C"), '[]'::jsonb) from (
          select distinct p from (
            select r ->> 'proses' as p from jsonb_array_elements(standart) r where jsonb_typeof(r) = 'object'
            union all select e #>> '{}' from public.urunler u, jsonb_array_elements(case when jsonb_typeof(u.ek -> 'receteEkProsesler') = 'array' then u.ek -> 'receteEkProsesler' else '[]'::jsonb end) e
             where u.id = p_urun) q0 where coalesce(p, '') <> '') q1)))
$$;

-- Kalemin sonuç girdisi (g). Kök kaleme çözülür (birleşmiş kalem kökün reçetesini kullanır). Yalnız ONAYLI değişiklikler (O16);
-- p_taslak yalnız sipariş onayının "onaylanırsa" önizlemesi için.
create or replace function public.srec_kalem_g(p_kalem text, p_taslak boolean) returns jsonb language plpgsql stable as $$
declare k public.srec_kalem; std jsonb; degs jsonb; sipg jsonb;
begin
  select * into k from public.srec_kalem where id = public.srec_kok(p_kalem);
  if not found then return null; end if;
  select case when jsonb_typeof(u.recete) = 'array' then u.recete else '[]'::jsonb end into std from public.urunler u where u.id = k.urun_id;
  std := coalesce(std, '[]'::jsonb);
  degs := public.srec_etkin_degisiklikler(k.siparis_id, k.id, p_taslak);
  sipg := public.srec_etkin_degisiklikler(k.siparis_id, null, p_taslak);
  return jsonb_build_object('standart', std, 'kalem', jsonb_build_object('urunId', k.urun_id, 'renkId', k.renk_id),
                            'degisiklikler', degs, 'siparisGeneli', sipg, 'katalog', public.srec_katalog(k.urun_id, std, degs, sipg));
end
$$;

-- Emrin girdisi: aktif bağlar (bağ iptal değil, emir iptal değil); gler yalnız iptal OLMAYAN (kökü iptal olmayan) kalemler; bedenler
-- emrin sabitlenirken yazılan beden miktarlarından.
create or replace function public.srec_emir_girdi(p_emir text) returns jsonb language plpgsql stable as $$
declare u public.uretim; baglar jsonb; gler jsonb := '{}'::jsonb; kid text;
begin
  select * into u from public.uretim where id = p_emir;
  if not found or u.recete_sabit_bilgi is null then return null; end if;
  select coalesce(jsonb_agg(jsonb_build_object('kalemId', b.kalem_id, 'olcuId', b.olcu_id) order by b.kalem_id collate "C", b.olcu_id collate "C"), '[]'::jsonb)
    into baglar from public.uretim_siparis_bag b where b.emir_id = p_emir and not b.iptal and coalesce(u.recete_sabit_bilgi ->> 'iptal', '') <> 'true';
  for kid in select distinct b.kalem_id from public.uretim_siparis_bag b join public.srec_kalem k on k.id = b.kalem_id
              join public.srec_kalem kk on kk.id = coalesce(k.birlesti_hedef, k.id)
             where b.emir_id = p_emir and not b.iptal and not k.iptal and not kk.iptal loop
    gler := gler || jsonb_build_object(kid, public.srec_kalem_g(kid, false));
  end loop;
  return jsonb_build_object('gler', gler, 'baglar', baglar,
    'bedenler', (select coalesce(jsonb_agg(key order by key collate "C"), '[]'::jsonb) from jsonb_each(coalesce(u.recete_sabit_bilgi -> 'bedenler', '{}'::jsonb)) where srec_sayi(value) > 0),
    'bedenMiktarlari', coalesce(u.recete_sabit_bilgi -> 'bedenler', '{}'::jsonb));
end
$$;

-- Girdi özeti (iş verme hızlandırması): emrin sonucu YALNIZ (gler, bağların kalem|beden kümesi, beden kümesi)nden hesaplanır — gler
-- kalemin standart reçetesini, onaylı değişikliklerini ve katalog parçasını (hammadde / varyant / proses) içerir; emir kimliği yalnız
-- hata metnine girer. Sabit reçete yazılırken (emir açma, onaylı güncelleme) bu üçlünün özeti saklanır; iş vermede yeniden hesaplanan özet
-- aynıysa sonuç da aynıdır (deterministik), pahalı srec_emir_sonucu atlanır. Özet farklıysa (sipariş / katalog değişti) tam kapı çalışır;
-- biçim farkı yalnız atlamayı kaçırır, yanlış geçirmez. Sabit reçetenin bütünlüğü (KR109) bundan bağımsız ayrıca denetlenir.
create or replace function public.srec_girdi_ozet(gler jsonb, baglar jsonb, bedenler jsonb) returns text language sql immutable as $$
  -- jsonb metni kanoniktir (anahtarlar sıralı); gler olduğu gibi, bağ ve beden listeleri sıralanıp tekilleştirilerek özetlenir.
  -- (Nesne yeniden kurulmaz: 600 satırlık gler ~200 KB, kopyası ~10 ms.)
  select encode(sha256(convert_to(coalesce(gler, '{}'::jsonb)::text || chr(30)
    || coalesce((select string_agg(q.x, chr(29) order by q.x collate "C")
                   from (select distinct (x ->> 'kalemId') || chr(31) || (x ->> 'olcuId') as x
                           from jsonb_array_elements(case when jsonb_typeof(baglar) = 'array' then baglar else '[]'::jsonb end) x) q), '') || chr(30)
    || coalesce((select string_agg(q.x, chr(29) order by q.x collate "C")
                   from (select distinct e #>> '{}' as x from jsonb_array_elements(case when jsonb_typeof(bedenler) = 'array' then bedenler else '[]'::jsonb end) e) q), ''),
    'UTF8')), 'hex')
$$;

-- Başlamış emir (145 / O14): verilen iş, geçerli tüketim / üretim hareketi ya da tamamlanmış adım. p_haric: denetlenen atamanın kendisi.
create or replace function public.srec_emir_baslamis(p_emir text, p_haric text) returns boolean language sql stable as $$
  select exists (select 1 from public.uretim_atamalari a where a.uretim_id = p_emir and a.verildi_mi and a.id is distinct from p_haric)
      or exists (select 1 from public.uretim u, jsonb_array_elements(case when jsonb_typeof(u.proses_ilerleme) = 'array' then u.proses_ilerleme else '[]'::jsonb end) y
                  where u.id = p_emir and coalesce(y ->> 'tamamlandiMi', '') = 'true')
      or exists (select 1 from public.stk_hareket h where h.uretim_id = p_emir and not coalesce(h.iptal, false))
$$;

-- Sabit reçetenin bütünlüğü (KR109): satırların özeti bilgideki özete eşit olmalı. Kapı ve sütun koruması yazmayı engeller; bu denetim
-- kapı dışı bir yoldan (ör. tetikleyici kapatılarak, yedekten geri yükleme) bozulmuş reçeteyle tüketim / iş verme yapılmasını da durdurur.
create or replace function public.srec_sabit_saglam(u public.uretim) returns void language plpgsql volatile as $$
declare anahtar text;
begin
  -- İŞLEM İÇİ ÖNBELLEK (performans, 150 ölçümü): teslimde her tüketim satırı (rct_varyant_coz) ve denetimin iki okuması aynı emri doğrular;
  -- 600 satırda özet ~20 ms. Aynı işlemde aynı SÜRÜM bir kez doğrulanır. Anahtar: emir + surum (her güncellemede surum_arttir artırır) +
  -- bilginin özeti + sabit reçetenin bayt boyu. Önbellek işlem yereldir (set_config … true): işlem bitince silinir, başka işleme taşınmaz.
  -- Aynı işlem içinde tetikleyicileri atlatıp (session_replication_role, yalnız süper kullanıcı) içeriği değiştirmek önbelleği şaşırtabilir;
  -- o yetki zaten her denetimi atlatır — bu denetimin hedefi kapı dışı yazmanın SONRAKİ işlemlerde kullanılmamasıdır (T9 / T10 / T11).
  anahtar := u.id || '|' || coalesce(u.surum::text, '') || '|' || coalesce(u.recete_sabit_bilgi ->> 'ozet', '') || '|' || coalesce(pg_column_size(u.recete_sabit)::text, '');
  if position(chr(30) || anahtar || chr(30) in coalesce(current_setting('srec.saglam', true), '')) > 0 then return; end if;
  -- İçerik özeti (performans): sabit reçete yazılırken (yalnız kapı içinde) jsonb metninin sha256'sı da saklanır; ham metin özeti 600 satırda
  -- ~3 ms, satır özeti (srec_ozet) ~22 ms. Güç aynı: kapı dışından içeriği değiştiren saklı özeti de uydurmak zorunda — bugün de 'ozet'i
  -- uydurmak zorunda. Saklı içerik özeti yoksa (silinmiş / eski biçim) tam satır özeti denetlenir.
  if jsonb_typeof(u.recete_sabit) is distinct from 'array' or jsonb_typeof(u.recete_sabit_bilgi) is distinct from 'object'
     or (case when u.recete_sabit_bilgi ? 'icerikOzet'
              then encode(sha256(convert_to(u.recete_sabit::text, 'UTF8')), 'hex') is distinct from (u.recete_sabit_bilgi ->> 'icerikOzet')
              else srec_ozet(u.recete_sabit) is distinct from (u.recete_sabit_bilgi ->> 'ozet') end) then
    raise exception 'KR109: "%" emrinin sabit sipariş reçetesi bozuk (özet tutmuyor) — işlem yapılmadı, hiçbir şey yazılmadı. Yöneticinize bildirin.', u.siparis_no
      using errcode = 'KR109';
  end if;
  perform set_config('srec.saglam', right(coalesce(current_setting('srec.saglam', true), ''), 4000) || chr(30) || anahtar || chr(30), true);
end
$$;

-- O20 AŞIM: kök kalem + beden için aktif bağ toplamı sipariş miktarını aşıyor mu, aşım onaylı mı (onay yalnız AYNI durum için geçerli).
create or replace function public.srec_asim_listesi(p_emir text) returns jsonb language sql stable as $$
  with emrin as (   -- bu emrin aktif bağlarının kök kalem + bedenleri
    select distinct coalesce(k.birlesti_hedef, k.id) as kok, b.olcu_id
      from public.uretim_siparis_bag b join public.srec_kalem k on k.id = b.kalem_id where b.emir_id = p_emir and not b.iptal),
  toplam as (       -- her kök + beden için BÜTÜN emirlerin aktif (bağ ve emir iptal değil) bağ toplamı
    select e.kok, e.olcu_id, coalesce(sum(b2.miktar), 0) as bag
      from emrin e left join (public.uretim_siparis_bag b2 join public.srec_kalem k2 on k2.id = b2.kalem_id join public.uretim u2 on u2.id = b2.emir_id)
        on not b2.iptal and coalesce(u2.recete_sabit_bilgi ->> 'iptal', '') <> 'true' and coalesce(k2.birlesti_hedef, k2.id) = e.kok and b2.olcu_id = e.olcu_id
     group by e.kok, e.olcu_id),
  q as (select t.kok, t.olcu_id, t.bag, coalesce(srec_sayi(public.srec_kalem_miktarlari(t.kok) -> t.olcu_id), 0) as km from toplam t)
  select coalesce(jsonb_agg(jsonb_build_object('kalemId', q.kok, 'olcuId', q.olcu_id, 'bagToplam', q.bag, 'kalemMiktar', q.km) order by q.kok collate "C", q.olcu_id collate "C"), '[]'::jsonb)
    from q
   where q.bag > q.km
     and not exists (select 1 from public.srec_asim_onay o where o.kalem_id = q.kok and o.olcu_id = q.olcu_id and o.bag_toplam = q.bag and o.kalem_miktar = q.km)
$$;

-- ---- TESLİM: sabit reçeteyi R17 denetiminin okuduğu biçime çevir --------------------------------------------------
-- R17 (rct_teslim_fis_denetle) ürün reçetesi satırı biçimini okur. Sabit reçeteli emirde aynı gövde SABİT satırları okur:
--   · id = sabit satır kimliği (tüketim satırının receteSatirId'si bu olmalı), proses, hammadde, açıklama, eklemeId
--   · mamul rengi / bedeni KİMLİKLE (emrin rengi; satırın mamulOlcuId'si) → R17'nin kimlik karşılaştırması aynen işler
--   · renk / beden alanı KİMLİK (elle verilen anahtarı "hammadde|renkId|olcuId"; ad tahmini yok)
--   · durum etkin değilse (yok / kaldırıldı) kullanilmaz: true → kartı ve bedeni KAPSAR, tüketim beklenmez (O17; KR096 / KR098 açığı doğmaz)
--   · ambalajDegisken: false → ambalaj sipariş reçetesinde çözüldü; emirdeki kutu tercihi (u_amb) okunmaz, KR099 tahmini yok
-- Satırlar yalnız sunucunun hesaplayıp yazdığı sabit reçeteden gelir ve özet doğrulanır (KR109): "yok / kaldırıldı" satırı eksik tüketimi
-- gizlemek için eklenemez.
create or replace function public.srec_sabit_mi(p_emir text) returns boolean language sql stable as $$
  select exists (select 1 from public.uretim u where u.id = p_emir and u.recete_sabit is not null)
$$;

create or replace function public.srec_teslim_rec(p_emir text) returns jsonb language plpgsql volatile as $$
declare u public.uretim; olcu_ad jsonb;
begin
  select * into u from public.uretim where id = p_emir;
  perform public.srec_sabit_saglam(u);
  select coalesce(jsonb_object_agg(value #>> '{}', key), '{}'::jsonb) into olcu_ad
    from jsonb_each(case when jsonb_typeof(u.ek -> 'olcuIdleri') = 'object' then u.ek -> 'olcuIdleri' else '{}'::jsonb end);
  return (select coalesce(jsonb_agg(jsonb_build_object(
            'id', s ->> 'id', 'proses', srec_m(s -> 'proses'), 'hammaddeUrunId', s ->> 'hammaddeUrunId', 'hammaddeAd', coalesce(h.ad, s ->> 'hammaddeUrunId'),
            'mamulRenk', u.renk, 'mamulRenkId', s ->> 'mamulRenkId',
            'mamulBeden', coalesce(olcu_ad ->> (s ->> 'mamulOlcuId'), s ->> 'mamulOlcuId'), 'mamulOlcuId', s ->> 'mamulOlcuId',
            'renk', srec_m(s -> 'renkId'), 'renkId', srec_m(s -> 'renkId'), 'beden', srec_m(s -> 'olcuId'), 'olcuId', srec_m(s -> 'olcuId'),
            'miktar', s -> 'miktar', 'aciklama', srec_m(s -> 'aciklama'), 'eklemeId', srec_m(s -> 'eklemeId'),
            'ambalajDegisken', false, 'kullanilmaz', (s ->> 'durum') <> 'etkin', 'varyantId', s ->> 'varyantId') order by i), '[]'::jsonb)
            from jsonb_array_elements(u.recete_sabit) with ordinality t(s, i) left join public.urunler h on h.id = s ->> 'hammaddeUrunId');
end
$$;

-- Tüketim satırı → varyant (sabit reçeteli emir). rct_varyant_coz bu işlevi KR090 / KR091 / KR085 denetimlerinden SONRA çağırır.
create or replace function public.srec_varyant_coz(s jsonb) returns text language plpgsql volatile as $$
declare
  u public.uretim; x jsonb; v_aktif boolean; v_renk text; v_olcu text; g_mik numeric;
  rsid text := nullif(btrim(coalesce(s ->> 'receteSatirId', '')), '');
  g_vid text := nullif(btrim(coalesce(s ->> 'varyantId', '')), '');
begin
  select * into u from public.uretim where id = s ->> 'uretimId';
  perform public.srec_sabit_saglam(u);
  if (s ->> 'receteUrunId') is distinct from u.urun_id then
    raise exception 'KR083: Tüketim satırı başka bir ürünün reçetesine bağlı; "%" emri o ürünün değil — teslim kaydedilmedi, hiçbir şey yazılmadı.', u.siparis_no using errcode = 'KR083';
  end if;
  select e into x from jsonb_array_elements(u.recete_sabit) e where e ->> 'id' = rsid limit 1;
  if x is null then
    -- Eski istemci ürün reçetesinin satır kimliğini gönderir: sabit reçeteli emirde geçmez (ürün reçetesi emrin reçetesi değil).
    raise exception 'KR108: "%" emri sipariş reçetesine sabit; tüketim satırı emrin reçetesinde yok (eski uygulama ya da bayat ekran) — teslim kaydedilmedi, hiçbir şey yazılmadı. Sayfayı yenileyin.', u.siparis_no
      using errcode = 'KR108';
  end if;
  if (x ->> 'durum') <> 'etkin' then
    raise exception 'KR110: "%" emrinin reçetesinde bu malzeme bu bedende % — tüketilmez; teslim kaydedilmedi, hiçbir şey yazılmadı.', u.siparis_no,
      case x ->> 'durum' when 'yok' then 'yok' else 'kaldırıldı' end using errcode = 'KR110';
  end if;
  if not exists (select 1 from jsonb_each_text(case when jsonb_typeof(u.ek -> 'olcuIdleri') = 'object' then u.ek -> 'olcuIdleri' else '{}'::jsonb end) b where b.value = x ->> 'mamulOlcuId') then
    raise exception 'KR089: Tüketim satırı "%" emrinde olmayan bedenin satırı — teslim kaydedilmedi, hiçbir şey yazılmadı.', u.siparis_no using errcode = 'KR089';
  end if;
  begin g_mik := (s ->> 'receteMiktar')::numeric; exception when others then g_mik := null; end;
  if g_mik is null or not (s ? 'receteProses') then
    raise exception 'KR085: Tüketim satırının reçete bağı eksik (görülen birim miktarı / proses yok) — teslim kaydedilmedi, hiçbir şey yazılmadı.' using errcode = 'KR085';
  end if;
  if g_mik is distinct from srec_sayi(x -> 'miktar') or btrim(coalesce(s ->> 'receteProses', '')) is distinct from srec_m(x -> 'proses') then
    raise exception 'KR087: "%" emrinin reçetesinde satırın miktarı / prosesi ekrandakinden farklı (şimdi % / "%") — teslim kaydedilmedi, hiçbir şey yazılmadı. Sayfayı yenileyin.',
      u.siparis_no, srec_sayi_metni(srec_sayi(x -> 'miktar')), srec_m(x -> 'proses') using errcode = 'KR087';
  end if;
  if (x ->> 'hammaddeUrunId') is distinct from (s ->> 'urunId')
     or (g_vid is not null and g_vid <> (x ->> 'varyantId'))
     or (s ? 'renkId' and nullif(btrim(coalesce(s ->> 'renkId', '')), '') is distinct from nullif(srec_m(x -> 'renkId'), ''))
     or (s ? 'olcuId' and nullif(btrim(coalesce(s ->> 'olcuId', '')), '') is distinct from nullif(srec_m(x -> 'olcuId'), '')) then
    raise exception 'KR083: Tüketim satırının malzemesi / rengi / ölçüsü "%" emrinin reçetesindeki satırla aynı değil — teslim kaydedilmedi, hiçbir şey yazılmadı.', u.siparis_no
      using errcode = 'KR083';
  end if;
  select v.aktif, r.ad, o.ad into v_aktif, v_renk, v_olcu from public.stk_varyant v
    left join public.stk_renk r on r.id = v.renk_id and not r.aktif left join public.stk_olcu o on o.id = v.olcu_id and not o.aktif
   where v.id = x ->> 'varyantId';
  if not coalesce(v_aktif, false) or v_renk is not null or v_olcu is not null then
    raise exception 'KR082: "%" emrinin reçetesindeki varyant ya da renk / ölçü kaydı PASİF — tüketim yapılmadı, hiçbir şey yazılmadı.', u.siparis_no using errcode = 'KR082';
  end if;
  return x ->> 'varyantId';
end
$$;

-- ---- İŞ VERME KAPISI (uretim_atamalari) -----------------------------------------------------------------------------
-- Sabit reçeteli emirde YENİ iş verme (verildi_mi false → true ya da verilmiş olarak ekleme). Kısmi teslimin kalanı (ek.kismiKalanKaynak)
-- yeni iş değildir (verilmiş işin devamı; teslimle aynı istekte açılır) — durdurulmaz. Sırasıyla:
--   KR109 sabit reçete bozuk · KR107 emir iptal · KR107 O14 (başlamamış: güncel ≠ sabit ya da hesaplanamıyor) ·
--   KR107 O20 (sipariş azaldı, bağ aşımı çözülmemiş ve onaylanmamış — başlamış emirde de) · KR111 elle verilen anahtar sabit reçetede yok.
-- Başlamış iş, verilmiş atamalar ve geçmiş fişler DEĞİŞMEZ: tetikleyici yalnız yeni verilen satırı durdurur.
create or replace function public.srec_is_verme_koru() returns trigger language plpgsql as $$
declare u public.uretim; gir jsonb; asim jsonb; anahtar text; yeni_verme boolean;
begin
  if public.srec_kapi_acik() then return new; end if;
  -- UPSERT (insert … on conflict do update; alt_yaz ve istemci böyle yazar): satır zaten varsa ekleme denemesi güncellemeye döner ve
  -- BEFORE UPDATE tetikleyicisi eski / yeni değerle ayrıca çalışır. Ekleme aşamasında karar verilmez (var olan satır "yeni" sanılmasın).
  if tg_op = 'INSERT' and exists (select 1 from public.uretim_atamalari x where x.id = new.id) then return new; end if;
  select * into u from public.uretim where id = new.uretim_id;
  if not found or u.recete_sabit is null then return new; end if;   -- eski emir: bugünkü yol
  yeni_verme := coalesce(new.verildi_mi, false) and (tg_op = 'INSERT' or not coalesce(old.verildi_mi, false))
                and coalesce(new.ek ->> 'kismiKalanKaynak', '') = '';
  if yeni_verme then
    perform public.srec_sabit_saglam(u);
    if coalesce(u.recete_sabit_bilgi ->> 'iptal', '') = 'true' then
      raise exception 'KR107: "%" emri iptal edildi — iş verilemez.', u.siparis_no using errcode = 'KR107';
    end if;
    if not public.srec_emir_baslamis(u.id, new.id) then
      gir := public.srec_emir_girdi(u.id);
      -- girdi sabitlemedekiyle aynıysa sonuç da aynıdır: tam hesap gereksiz (bkz. srec_girdi_ozet)
      if (u.recete_sabit_bilgi ->> 'girdiOzet') is distinct from public.srec_girdi_ozet(gir -> 'gler', gir -> 'baglar', gir -> 'bedenler') then
        perform srec_is_verme_kapisi(gir -> 'gler', gir -> 'baglar', u.id, gir -> 'bedenler', false, false, u.recete_sabit_bilgi ->> 'ozet');
      end if;
    end if;
    asim := public.srec_asim_listesi(u.id);
    if jsonb_array_length(asim) > 0 then
      raise exception 'KR107: "%" emrinde sipariş azaldı: bağlanan miktar siparişi aşıyor (%) — aşım çözülene ya da yetkili onaylayana kadar yeni iş verilmez.',
        u.siparis_no, (select string_agg((a ->> 'olcuId') || ' ' || (a ->> 'bagToplam') || ' > ' || (a ->> 'kalemMiktar'), ', ') from jsonb_array_elements(asim) a)
        using errcode = 'KR107';
    end if;
  end if;
  -- Elle verilen anahtar (yeni ya da değişen): sabit reçetenin bu adımdaki ETKİN bir satırının "hammadde|renkId|olcuId"u olmalı.
  if jsonb_typeof(new.ek -> 'verilenHammaddeler') = 'object'
     and (tg_op = 'INSERT' or (new.ek -> 'verilenHammaddeler') is distinct from (old.ek -> 'verilenHammaddeler')) then
    for anahtar in select jsonb_object_keys(new.ek -> 'verilenHammaddeler') loop
      if not exists (select 1 from jsonb_array_elements(u.recete_sabit) s
                      where s ->> 'durum' = 'etkin' and srec_m(s -> 'proses') = coalesce(new.proses, '')
                        and (s ->> 'hammaddeUrunId') || '|' || srec_m(s -> 'renkId') || '|' || srec_m(s -> 'olcuId') = anahtar) then
        raise exception 'KR111: "%" emrine elle verilen "%" sabit reçetenin "%" adımında etkin bir satır değil — iş verilmedi.', u.siparis_no, anahtar, new.proses
          using errcode = 'KR111';
      end if;
    end loop;
  end if;
  return new;
end
$$;

-- ---- YAZMA İŞLEVLERİ (security definer; her biri kapıyı açar, sonunda kapatır; hata = hiçbir şey yazılmaz) --------
create or replace function public.srec_yetki(p_modul text, p_islem text) returns void language plpgsql stable as $$
begin
  if to_regprocedure('public.stk_yetki(text[],text)') is not null then perform public.stk_yetki(array[p_modul], p_islem); end if;
end
$$;

create or replace function public.srec_istek_bak(p_istek text, p_islem text, p_girdi text) returns jsonb language plpgsql volatile as $$
declare r public.srec_istek;
begin
  if nullif(btrim(coalesce(p_istek, '')), '') is null then
    raise exception 'KR112: İstek kimliği yok — yeniden denemede çift kayıt olmasın diye her istek kimlik taşır. Hiçbir şey yazılmadı.' using errcode = 'KR112';
  end if;
  perform pg_advisory_xact_lock(hashtext('srec_istek:' || p_istek));
  select * into r from public.srec_istek where istek = p_istek;
  if not found then return null; end if;
  if r.islem <> p_islem or r.girdi_ozet <> p_girdi then
    raise exception 'KR112: Bu istek kimliği başka bir işlemde / içerikte kullanılmış — hiçbir şey yazılmadı.' using errcode = 'KR112';
  end if;
  return r.sonuc;   -- aynı istek yeniden geldi: aynı sonuç, ikinci kayıt yok
end
$$;

-- KALEM OLUŞTUR: sipariş satırlarını (aynı sipariş, ürün, renk kimliği; her biri ölçü kimlikli) bir sipariş reçetesi kalemine bağlar.
-- Eski kayıt yeni yapıya YALNIZ bu açık işlemle girer. Planlanmış (planlama.referansNo) ya da başka kaleme bağlı satır alınmaz.
create or replace function public.srec_kalem_olustur(p_istek text, p_siparis text, p_satirlar text[]) returns jsonb
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare onceki jsonb; kid text; n int; ur text; rk text; sp public.siparisler; sonuc jsonb; gir text;
begin
  perform public.srec_yetki('siparis', 'kaydetme');
  gir := md5(coalesce(p_siparis, '') || '|' || coalesce(array_to_string(array(select x from unnest(p_satirlar) x order by x collate "C"), ','), ''));
  onceki := public.srec_istek_bak(p_istek, 'kalem_olustur', gir);
  if onceki is not null then return onceki; end if;
  select * into sp from public.siparisler where id = p_siparis for update;
  if not found or lower(coalesce(sp.tip, '')) in ('alış', 'alis') or coalesce(sp.durum, '') in ('İptal', 'Tamamlandı') then
    raise exception 'KR112: Sipariş bulunamadı ya da açık bir satış siparişi değil — kalem oluşturulmadı.' using errcode = 'KR112';
  end if;
  if coalesce(array_length(p_satirlar, 1), 0) = 0 then raise exception 'KR112: Kalem için sipariş satırı yok.' using errcode = 'KR112'; end if;
  perform 1 from public.siparis_kalemleri where id = any (p_satirlar) order by id for update;
  select count(*), min(urun_id), min(ek ->> 'renkId') into n, ur, rk from public.siparis_kalemleri where id = any (p_satirlar);
  if n <> (select count(distinct x) from unnest(p_satirlar) x) then raise exception 'KR112: Sipariş satırlarından biri bulunamadı.' using errcode = 'KR112'; end if;
  if exists (select 1 from public.siparis_kalemleri where id = any (p_satirlar)
              and (siparis_id is distinct from p_siparis or urun_id is distinct from ur or nullif(ek ->> 'renkId', '') is distinct from rk
                   or nullif(ek ->> 'olcuId', '') is null or nullif(ek ->> 'srecKalemId', '') is not null
                   or (jsonb_typeof(planlama) = 'object' and nullif(btrim(coalesce(planlama ->> 'referansNo', '')), '') is not null))) then
    raise exception 'KR112: Sipariş satırları aynı sipariş, ürün ve renk kimliğinde, ölçü kimlikli, planlanmamış ve başka kaleme bağlı olmamalı — kalem oluşturulmadı.' using errcode = 'KR112';
  end if;
  if rk is null then raise exception 'KR112: Sipariş satırının renk kimliği yok — kalem oluşturulmadı (tahmin yok).' using errcode = 'KR112'; end if;
  if exists (select 1 from public.siparis_kalemleri where id = any (p_satirlar) group by ek ->> 'olcuId' having count(*) > 1) then
    raise exception 'KR112: Aynı bedende iki sipariş satırı — önce satırları birleştirin.' using errcode = 'KR112';
  end if;
  kid := 'srk-' || md5(p_istek);
  perform public.srec_kapi(true);
  insert into public.srec_kalem (id, siparis_id, urun_id, renk_id) values (kid, p_siparis, ur, rk);
  update public.siparis_kalemleri set ek = coalesce(ek, '{}'::jsonb) || jsonb_build_object('srecKalemId', kid) where id = any (p_satirlar);
  sonuc := jsonb_build_object('kalemId', kid);
  insert into public.srec_istek (istek, islem, girdi_ozet, sonuc) values (p_istek, 'kalem_olustur', gir, sonuc);
  perform public.srec_kapi(false);
  return sonuc;
end
$$;

-- DEĞİŞİKLİK YAZ (taslak). p_kalem null = sipariş geneli ambalaj. p_veri null = hedefi kaldır. Doğrulama onayda (tam hesapla).
create or replace function public.srec_degisiklik_yaz(p_siparis text, p_kalem text, p_hedef text, p_veri jsonb) returns jsonb
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare k public.srec_kalem; s int;
begin
  perform public.srec_yetki('siparis', 'kaydetme');
  if nullif(btrim(coalesce(p_hedef, '')), '') is null or (p_veri is not null and (jsonb_typeof(p_veri) <> 'object' or p_veri ->> 'id' is distinct from p_hedef)) then
    raise exception 'KR112: Değişikliğin kimliği yok ya da veri kimliğiyle aynı değil — yazılmadı.' using errcode = 'KR112';
  end if;
  if p_kalem is not null then
    select * into k from public.srec_kalem where id = p_kalem for update;
    if not found or k.siparis_id <> p_siparis or k.iptal or k.birlesti_hedef is not null then
      raise exception 'KR112: Kalem bu siparişin açık (iptal / birleşmiş olmayan) kalemi değil — yazılmadı.' using errcode = 'KR112';
    end if;
  elsif p_veri is not null and p_veri ->> 'islem' is distinct from 'ambalaj' then
    raise exception 'KR112: Sipariş geneli değişiklik yalnız ambalajdır — yazılmadı.' using errcode = 'KR112';
  end if;
  perform 1 from public.siparisler where id = p_siparis for update;
  if not found then raise exception 'KR112: Sipariş bulunamadı.' using errcode = 'KR112'; end if;
  perform public.srec_kapi(true);
  update public.siparis_recete_degisiklik set durum = 'vazgecildi' where siparis_id = p_siparis and hedef = p_hedef and durum = 'taslak';
  insert into public.siparis_recete_degisiklik (hedef, siparis_id, kalem_id, veri, durum) values (p_hedef, p_siparis, p_kalem, p_veri, 'taslak') returning sira into s;
  perform public.srec_kapi(false);
  return jsonb_build_object('sira', s);
end
$$;

-- Siparişin onay girdisi (taslak dahil ya da değil) ve birleşik özet (kalem kimliği : kalem sonucunun özeti, kimlik sırasıyla).
create or replace function public.srec_siparis_durum(p_siparis text, p_taslak boolean) returns jsonb language plpgsql stable as $$
declare k public.srec_kalem; g jsonb; olc jsonb; kalemler jsonb := '[]'::jsonb; std jsonb := '{}'::jsonb; ozetler text := ''; ks jsonb; kat jsonb := null; sipg jsonb;
begin
  sipg := public.srec_etkin_degisiklikler(p_siparis, null, p_taslak);
  for k in select * from public.srec_kalem where siparis_id = p_siparis and not iptal and birlesti_hedef is null order by id collate "C" loop
    g := public.srec_kalem_g(k.id, p_taslak);
    olc := (select coalesce(jsonb_agg(key order by key collate "C"), '[]'::jsonb) from jsonb_each(public.srec_kalem_miktarlari(k.id)) where srec_sayi(value) > 0);
    kalemler := kalemler || jsonb_build_array(jsonb_build_object('kalemId', k.id, 'urunId', k.urun_id, 'renkId', k.renk_id, 'olcuIdleri', olc, 'degisiklikler', g -> 'degisiklikler'));
    std := std || jsonb_build_object(k.urun_id, g -> 'standart');
    -- Katalog birleşimi: her kalemin kartları (aynı kart iki kez gelirse içerik aynıdır)
    kat := case when kat is null then g -> 'katalog' else jsonb_build_object(
             'hammaddeler', (select jsonb_agg(distinct e) from jsonb_array_elements((kat -> 'hammaddeler') || (g -> 'katalog' -> 'hammaddeler')) e),
             'varyantlar', (select jsonb_agg(distinct e) from jsonb_array_elements((kat -> 'varyantlar') || (g -> 'katalog' -> 'varyantlar')) e),
             'urunProsesleri', (kat -> 'urunProsesleri') || (g -> 'katalog' -> 'urunProsesleri')) end;
    ks := srec_kalem_sonucu(g, olc);
    ozetler := ozetler || k.id || ':' || (ks ->> 'ozet') || chr(10);
  end loop;
  -- Sipariş geneli hammaddesinin kartı (kalemsiz sipariş geneli de doğrulansın)
  kat := coalesce(kat, public.srec_katalog('', '[]'::jsonb, '[]'::jsonb, sipg));
  return jsonb_build_object('s', jsonb_build_object('siparisGeneli', sipg, 'kalemler', kalemler, 'standartlar', std, 'katalog', kat),
                            'ozet', encode(sha256(convert_to(ozetler, 'UTF8')), 'hex'));
end
$$;

-- SİPARİŞ ONAYI (O12 / O16): taslakları onaylı yapar. İstemci yalnız ekranda gördüğü birleşik özeti gönderir; sunucu taslak dahil sonucu
-- KENDİ hesaplar: hata varsa KR101, özet farklıysa KR100; ikisi de yoksa bütün taslaklar tek işlemde onaylanır. Taslak yoksa değişen yok.
create or replace function public.srec_siparis_onayla(p_siparis text, p_ozet text) returns jsonb
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare d jsonb; hatalar jsonb; n int;
begin
  perform public.srec_yetki('siparis', 'duzenleme');
  perform 1 from public.siparisler where id = p_siparis for update;
  if not found then raise exception 'KR112: Sipariş bulunamadı.' using errcode = 'KR112'; end if;
  perform 1 from public.srec_kalem where siparis_id = p_siparis order by id for update;
  d := public.srec_siparis_durum(p_siparis, true);
  hatalar := srec_siparis_onay_hatalari(d -> 's');
  if jsonb_array_length(hatalar) > 0 then
    raise exception 'KR101: Sipariş reçetesi eksik / geçersiz (%) — onaylanmadı.', (select string_agg((h ->> 'kod') || ' ' || (h ->> 'ref'), ', ') from (select h from jsonb_array_elements(hatalar) h limit 8) q)
      using errcode = 'KR101';
  end if;
  if p_ozet is null or p_ozet <> (d ->> 'ozet') then
    raise exception 'KR100: Ekrandaki sipariş reçetesi sunucudakiyle aynı değil — yenileyip yeniden onaylayın.' using errcode = 'KR100';
  end if;
  perform public.srec_kapi(true);
  update public.siparis_recete_degisiklik set durum = 'onayli', onay_zamani = now(), onaylayan = coalesce(auth.jwt() ->> 'email', current_user)
   where siparis_id = p_siparis and durum = 'taslak';
  get diagnostics n = row_count;
  perform public.srec_kapi(false);
  return jsonb_build_object('ozet', d ->> 'ozet', 'onaylanan', n);
end
$$;

-- Rezervasyonu sabit reçeteden yaz (yalnız etkin satırlar; varyant başına). Kimlik "srez-<emir>-<varyant>": yeniden yazma aynı satırı
-- günceller, çift satır doğmaz. Yeni kümede olmayan eski satır silinir (başlamamış emir; tüketilen 0).
create or replace function public.srec_rezervasyon_yaz(p_emir text) returns void language plpgsql volatile as $$
declare u public.uretim; r jsonb; ilk_siparis text;
begin
  select * into u from public.uretim where id = p_emir;
  select k.siparis_id into ilk_siparis from public.uretim_siparis_bag b join public.srec_kalem k on k.id = b.kalem_id
   where b.emir_id = p_emir and not b.iptal order by b.kalem_id collate "C", b.olcu_id collate "C" limit 1;
  delete from public.stok_rezervasyonlari z where z.id like 'srez-' || p_emir || '-%'
     and z.id not in (select 'srez-' || p_emir || '-' || (e ->> 'varyantId') from jsonb_array_elements(srec_emir_rezervasyon(u.recete_sabit, u.recete_sabit_bilgi -> 'bedenler', p_emir)) e);
  for r in select e from jsonb_array_elements(srec_emir_rezervasyon(u.recete_sabit, u.recete_sabit_bilgi -> 'bedenler', p_emir)) e loop
    insert into public.stok_rezervasyonlari (id, siparis_id, miktar, tuketilen, urun_id, urun_ad, renk, beden, birim, siparis_no, uretim_no, renk_id, olcu_id)
    select 'srez-' || p_emir || '-' || (r ->> 'varyantId'), ilk_siparis, (r ->> 'miktar')::numeric, 0, r ->> 'hammaddeUrunId', h.ad, rr.ad, oo.ad, nullif(r ->> 'birimId', ''),
           (select siparis_no from public.siparisler where id = ilk_siparis), u.siparis_no, nullif(r ->> 'renkId', ''), nullif(r ->> 'olcuId', '')
      from (select 1) x left join public.urunler h on h.id = r ->> 'hammaddeUrunId'
      left join public.stk_renk rr on rr.id = nullif(r ->> 'renkId', '') left join public.stk_olcu oo on oo.id = nullif(r ->> 'olcuId', '')
    on conflict (id) do update set miktar = excluded.miktar;
  end loop;
end
$$;

-- EMİR AÇ + SABİTLE + BAĞ + REZERVASYON (tek işlem). Kısmi planlama = kalemin bir kısmına bağ (kalem bölünmez).
--   p_emir  { id, siparisNo, urunId, renkId, bedenMiktarlari: { olcuId: tam sayı }, prosesIlerleme?, termin?, model?, takipKodu?, notMetni? }
--   p_baglar [{ kalemId, olcuId, miktar }]
--   p_ozet  istemcinin önizlediği emir reçetesinin özeti
-- Eşzamanlılık: bağlanan kök kalemler kimlik sırasıyla kilitlenir; ikinci planlayıcı birincinin bağını görür, aşamaz (KR112).
-- Yeniden deneme: aynı istek kimliği aynı içerikle → ilk sonucu döner, ikinci emir / bağ / rezervasyon yazılmaz.
create or replace function public.srec_emir_ac(p_istek text, p_emir jsonb, p_baglar jsonb, p_ozet text) returns jsonb
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  onceki jsonb; gir text; eid text; b jsonb; k public.srec_kalem; kk public.srec_kalem; o text; adet numeric; mevcut numeric; km numeric;
  bedenler jsonb; olcu_ad jsonb := '{}'::jsonb; bm jsonb := '[]'::jsonb; gler jsonb := '{}'::jsonb; baglar jsonb := '[]'::jsonb;
  sonuc jsonb; renk_ad text; toplam numeric := 0; kid text; n int;
begin
  perform public.srec_yetki('uretim', 'kaydetme');
  gir := md5(coalesce(p_emir::text, '') || '|' || coalesce(p_baglar::text, '') || '|' || coalesce(p_ozet, ''));
  onceki := public.srec_istek_bak(p_istek, 'emir_ac', gir);
  if onceki is not null then return onceki; end if;
  eid := coalesce(nullif(btrim(coalesce(p_emir ->> 'id', '')), ''), 'ure-' || md5(p_istek));
  bedenler := case when jsonb_typeof(p_emir -> 'bedenMiktarlari') = 'object' then p_emir -> 'bedenMiktarlari' else '{}'::jsonb end;
  if nullif(btrim(coalesce(p_emir ->> 'siparisNo', '')), '') is null or nullif(p_emir ->> 'urunId', '') is null or nullif(p_emir ->> 'renkId', '') is null
     or not exists (select 1 from jsonb_each(bedenler)) then
    raise exception 'KR112: Emrin numarası, ürünü, renk kimliği ve beden miktarları gerekli — emir açılmadı.' using errcode = 'KR112';
  end if;
  if exists (select 1 from jsonb_each(bedenler) e where jsonb_typeof(e.value) <> 'number' or (e.value #>> '{}')::numeric <= 0 or (e.value #>> '{}')::numeric <> trunc((e.value #>> '{}')::numeric)) then
    raise exception 'KR112: Emrin beden miktarları pozitif tam sayı olmalı — emir açılmadı.' using errcode = 'KR112';
  end if;
  select ad into renk_ad from public.stk_renk where id = p_emir ->> 'renkId';
  if renk_ad is null then raise exception 'KR112: Emrin renk kimliği kayıtlı değil.' using errcode = 'KR112'; end if;
  for o, adet in select key, (value #>> '{}')::numeric from jsonb_each(bedenler) order by key collate "C" loop
    if not exists (select 1 from public.stk_varyant v where v.urun_id = p_emir ->> 'urunId' and v.renk_id = p_emir ->> 'renkId' and v.olcu_id = o) then
      raise exception 'KR112: Ürünün bu renkte "%" ölçü kimlikli varyantı yok — emir açılmadı.', o using errcode = 'KR112';
    end if;
    select jsonb_build_object(ad, o) into b from public.stk_olcu where id = o;
    if b is null or olcu_ad ? (select key from jsonb_each(b) limit 1) then
      raise exception 'KR112: "%" ölçüsü kayıtlı değil ya da aynı adlı iki ölçü — emir açılmadı.', o using errcode = 'KR112';
    end if;
    olcu_ad := olcu_ad || b;
    bm := bm || jsonb_build_array(jsonb_build_object('beden', (select key from jsonb_each(b) limit 1), 'miktar', adet));
    toplam := toplam + adet;
  end loop;
  if jsonb_typeof(p_baglar) is distinct from 'array' or jsonb_array_length(p_baglar) = 0 then
    raise exception 'KR112: Emrin sipariş bağı yok — sipariş reçetesiyle emir bağ olmadan açılmaz.' using errcode = 'KR112';
  end if;
  -- kök kalemleri kimlik sırasıyla kilitle (eşzamanlı iki planlamada sıra garantisi: kilitlenme yok, ikinci bekler)
  perform 1 from public.srec_kalem where id in (select coalesce(k0.birlesti_hedef, k0.id) from public.srec_kalem k0
                                                 where k0.id in (select e ->> 'kalemId' from jsonb_array_elements(p_baglar) e)) order by id for update;
  for b in select e from jsonb_array_elements(p_baglar) e loop
    select * into k from public.srec_kalem where id = b ->> 'kalemId';
    if not found then raise exception 'KR112: BAG_KALEM_YOK — bağın kalemi bulunamadı.' using errcode = 'KR112'; end if;
    select * into kk from public.srec_kalem where id = coalesce(k.birlesti_hedef, k.id);
    if k.iptal or kk.iptal then raise exception 'KR112: BAG_KALEM_IPTAL — kalem iptal edildi.' using errcode = 'KR112'; end if;
    if kk.urun_id <> p_emir ->> 'urunId' or kk.renk_id <> p_emir ->> 'renkId' then
      raise exception 'KR112: BAG_URUN_UYUMSUZ — kalemin ürünü / rengi emrinkiyle aynı değil.' using errcode = 'KR112';
    end if;
    if exists (select 1 from public.siparisler s where s.id = kk.siparis_id and (lower(coalesce(s.tip, '')) in ('alış', 'alis') or coalesce(s.durum, '') in ('İptal', 'Tamamlandı'))) then
      raise exception 'KR112: Kalemin siparişi açık değil.' using errcode = 'KR112';
    end if;
    if exists (select 1 from public.siparis_recete_degisiklik d where d.siparis_id = kk.siparis_id and d.durum = 'taslak'
                and (d.kalem_id is null or public.srec_kok(d.kalem_id) = kk.id)) then
      raise exception 'KR112: Kalemde onay bekleyen reçete değişikliği var (O16) — önce siparişi onaylayın; emir açılmadı.' using errcode = 'KR112';
    end if;
    if jsonb_typeof(b -> 'miktar') <> 'number' or (b ->> 'miktar')::numeric <= 0 or (b ->> 'miktar')::numeric <> round((b ->> 'miktar')::numeric, 6) then
      raise exception 'KR112: BAG_MIKTAR — bağ miktarı pozitif sayı olmalı.' using errcode = 'KR112';
    end if;
    if not bedenler ? (b ->> 'olcuId') then raise exception 'KR112: BAG_BEDEN_EMIRDE_YOK — emrin bu bedende üretimi yok.' using errcode = 'KR112'; end if;
    if exists (select 1 from jsonb_array_elements(baglar) x where x ->> 'kalemId' = b ->> 'kalemId' and x ->> 'olcuId' = b ->> 'olcuId') then
      raise exception 'KR112: BAG_TEKRAR — aynı kalem ve bedene iki bağ.' using errcode = 'KR112';
    end if;
    baglar := baglar || jsonb_build_array(jsonb_build_object('kalemId', b ->> 'kalemId', 'olcuId', b ->> 'olcuId', 'miktar', (b ->> 'miktar')::numeric));
    if not gler ? (b ->> 'kalemId') then gler := gler || jsonb_build_object(b ->> 'kalemId', public.srec_kalem_g(b ->> 'kalemId', false)); end if;
  end loop;
  -- emir tarafı: beden başına bağ toplamı ≤ emir miktarı
  for o, adet in select x ->> 'olcuId', sum((x ->> 'miktar')::numeric) from jsonb_array_elements(baglar) x group by 1 loop
    if adet > (bedenler ->> o)::numeric then raise exception 'KR112: BAG_EMRI_ASIYOR — % bedeninde bağlanan %, emrin miktarı %.', o, adet, bedenler ->> o using errcode = 'KR112'; end if;
  end loop;
  -- sipariş tarafı (kilit altında): mevcut aktif bağlar + yeni ≤ kalemin bu bedendeki miktarı. Var olan aşım (O20) da yeni bağı durdurur.
  for kid, o, adet in select public.srec_kok(x ->> 'kalemId'), x ->> 'olcuId', sum((x ->> 'miktar')::numeric) from jsonb_array_elements(baglar) x group by 1, 2 loop
    select coalesce(sum(b2.miktar), 0) into mevcut from public.uretim_siparis_bag b2 join public.srec_kalem k2 on k2.id = b2.kalem_id join public.uretim u2 on u2.id = b2.emir_id
     where not b2.iptal and coalesce(u2.recete_sabit_bilgi ->> 'iptal', '') <> 'true' and coalesce(k2.birlesti_hedef, k2.id) = kid and b2.olcu_id = o;
    km := coalesce(srec_sayi(public.srec_kalem_miktarlari(kid) -> o), 0);
    if mevcut + adet > km then
      raise exception 'KR112: BAG_SIPARISI_ASIYOR — % kaleminin % bedeninde planlanmamış %, bağlanmak istenen % (başka planlama aynı anda bağlamış olabilir). Emir açılmadı.',
        kid, o, greatest(km - mevcut, 0), adet using errcode = 'KR112';
    end if;
  end loop;
  -- reçete: sunucu kendi hesaplar; hata KR101, özet farklı KR100
  sonuc := srec_emir_sonucu(gler, (select jsonb_agg(jsonb_build_object('kalemId', x ->> 'kalemId', 'olcuId', x ->> 'olcuId')) from jsonb_array_elements(baglar) x),
                            eid, (select jsonb_agg(key order by key collate "C") from jsonb_each(bedenler)));
  if jsonb_array_length(sonuc -> 'hatalar') > 0 then
    raise exception 'KR101: Emrin sipariş reçetesi eksik / geçersiz (%) — emir açılmadı.', (select string_agg((h ->> 'kod') || ' ' || (h ->> 'ref'), ', ') from jsonb_array_elements(sonuc -> 'hatalar') h)
      using errcode = 'KR101';
  end if;
  if p_ozet is null or p_ozet <> (sonuc ->> 'ozet') then
    raise exception 'KR100: Ekrandaki emir reçetesi sunucudakiyle aynı değil — yenileyip yeniden deneyin. Emir açılmadı.' using errcode = 'KR100';
  end if;
  if exists (select 1 from public.uretim where id = eid or siparis_no = p_emir ->> 'siparisNo') then
    raise exception 'KR112: Bu emir kimliği / numarası kullanılmış — emir açılmadı.' using errcode = 'KR112';
  end if;
  perform public.srec_kapi(true);
  insert into public.uretim (id, siparis_no, urun_id, renk, asama, ek, beden_miktarlari, adet, proses_ilerleme, termin, model, takip_kodu, not_metni,
                             recete_sabit, recete_sabit_bilgi)
  values (eid, p_emir ->> 'siparisNo', p_emir ->> 'urunId', renk_ad, 'Planlandı',
          jsonb_build_object('renkId', p_emir ->> 'renkId', 'olcuIdleri', olcu_ad, 'siparisRecetesi', true),
          bm, toplam, case when jsonb_typeof(p_emir -> 'prosesIlerleme') = 'array' then p_emir -> 'prosesIlerleme' else '[]'::jsonb end,
          nullif(p_emir ->> 'termin', '')::date, p_emir ->> 'model', p_emir ->> 'takipKodu', p_emir ->> 'notMetni',
          sonuc -> 'satirlar', jsonb_build_object('surum', 1, 'ozet', sonuc ->> 'ozet', 'bedenler', bedenler, 'guncellemeSayisi', 0, 'sabitleme', now(), 'istek', p_istek,
                                       'girdiOzet', public.srec_girdi_ozet(gler, baglar, (select jsonb_agg(key order by key collate "C") from jsonb_each(bedenler))),
                                       'icerikOzet', encode(sha256(convert_to((sonuc -> 'satirlar')::text, 'UTF8')), 'hex')));
  for b in select x from jsonb_array_elements(baglar) x loop
    insert into public.uretim_siparis_bag (id, emir_id, kalem_id, olcu_id, miktar)
    values ('bag-' || md5(p_istek || '|' || (b ->> 'kalemId') || '|' || (b ->> 'olcuId')), eid, b ->> 'kalemId', b ->> 'olcuId', (b ->> 'miktar')::numeric);
  end loop;
  perform public.srec_rezervasyon_yaz(eid);
  sonuc := jsonb_build_object('emirId', eid, 'ozet', sonuc ->> 'ozet');
  insert into public.srec_istek (istek, islem, girdi_ozet, sonuc) values (p_istek, 'emir_ac', gir, sonuc);
  perform public.srec_kapi(false);
  return sonuc;
end
$$;

-- ONAYLI GÜNCELLEME (O14): reçete + rezervasyon tek işlemde. Kurallar 146 srec_emir_guncelle_dogrula (KR105 / 106 / 101 / 100).
create or replace function public.srec_emir_guncelle(p_emir text, p_eski text, p_yeni text) returns jsonb
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare u public.uretim; gir jsonb; r jsonb;
begin
  perform public.srec_yetki('uretim', 'duzenleme');
  select * into u from public.uretim where id = p_emir for update;
  if not found then raise exception 'KR112: Emir bulunamadı.' using errcode = 'KR112'; end if;
  if u.recete_sabit is null then raise exception 'KR106: Emrin sabit sipariş reçetesi yok (eski kayıt) — bu işlem uygulanmaz.' using errcode = 'KR106'; end if;
  perform public.srec_sabit_saglam(u);
  perform 1 from public.srec_kalem where id in (select public.srec_kok(b.kalem_id) from public.uretim_siparis_bag b where b.emir_id = p_emir) order by id for share;
  gir := public.srec_emir_girdi(p_emir);
  r := srec_emir_guncelle_dogrula(gir -> 'gler', gir -> 'baglar', p_emir, gir -> 'bedenler', gir -> 'bedenMiktarlari',
                                  public.srec_emir_baslamis(p_emir, null), coalesce(u.recete_sabit_bilgi ->> 'iptal', '') = 'true',
                                  u.recete_sabit_bilgi ->> 'ozet', p_eski, p_yeni);
  perform public.srec_kapi(true);
  update public.uretim set recete_sabit = r -> 'receteSabit',
         recete_sabit_bilgi = recete_sabit_bilgi || jsonb_build_object('ozet', r ->> 'ozet', 'oncekiOzet', r ->> 'oncekiOzet',
           'guncellemeSayisi', coalesce((recete_sabit_bilgi ->> 'guncellemeSayisi')::int, 0) + 1, 'guncelleme', now(),
           'girdiOzet', public.srec_girdi_ozet(gir -> 'gler', gir -> 'baglar', gir -> 'bedenler'),
           'icerikOzet', encode(sha256(convert_to((r -> 'receteSabit')::text, 'UTF8')), 'hex'))
   where id = p_emir;
  perform public.srec_rezervasyon_yaz(p_emir);
  perform public.srec_kapi(false);
  return jsonb_build_object('ozet', r ->> 'ozet', 'oncekiOzet', r ->> 'oncekiOzet');
end
$$;

-- EMİR İPTALİ: yalnız başlamamış emir (başlamış emir ve geçmiş fişleri değişmez — KR105). Tekrar = değişiklik yok. Rezervasyon silinir;
-- bağlar kayıt olarak durur ama emir iptal olduğu için hiçbir adet bağlamaz (planlanmamışa döner).
create or replace function public.srec_emir_iptal(p_emir text) returns jsonb
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare u public.uretim;
begin
  perform public.srec_yetki('uretim', 'silme');
  select * into u from public.uretim where id = p_emir for update;
  if not found or u.recete_sabit is null then raise exception 'KR106: Emir sipariş reçetesine bağlı değil (eski kayıt) — bu işlem uygulanmaz.' using errcode = 'KR106'; end if;
  if coalesce(u.recete_sabit_bilgi ->> 'iptal', '') = 'true' then return jsonb_build_object('iptal', true, 'degisen', false); end if;
  if public.srec_emir_baslamis(p_emir, null) then raise exception 'KR105: "%" emri başlamış — iptal edilmez.', u.siparis_no using errcode = 'KR105'; end if;
  perform 1 from public.srec_kalem where id in (select public.srec_kok(b.kalem_id) from public.uretim_siparis_bag b where b.emir_id = p_emir) order by id for update;
  perform public.srec_kapi(true);
  update public.uretim set recete_sabit_bilgi = recete_sabit_bilgi || jsonb_build_object('iptal', true, 'iptalZamani', now()), asama = 'İptal' where id = p_emir;
  delete from public.stok_rezervasyonlari where id like 'srez-' || p_emir || '-%';
  perform public.srec_kapi(false);
  return jsonb_build_object('iptal', true, 'degisen', true);
end
$$;

-- BAĞ İPTALİ: bağın adedi planlanmamışa döner; emrin reçetesi DEĞİŞMEZ (bağsız kalan beden emri "güncellenemez" yapar: iş verme durur).
create or replace function public.srec_bag_iptal(p_bag text) returns jsonb
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare b public.uretim_siparis_bag;
begin
  perform public.srec_yetki('uretim', 'duzenleme');
  select * into b from public.uretim_siparis_bag where id = p_bag;
  if not found then raise exception 'KR112: Bağ bulunamadı.' using errcode = 'KR112'; end if;
  perform 1 from public.srec_kalem where id = public.srec_kok(b.kalem_id) for update;
  select * into b from public.uretim_siparis_bag where id = p_bag for update;
  if b.iptal then return jsonb_build_object('iptal', true, 'degisen', false); end if;
  perform public.srec_kapi(true);
  update public.uretim_siparis_bag set iptal = true, iptal_zamani = now() where id = p_bag;
  perform public.srec_kapi(false);
  return jsonb_build_object('iptal', true, 'degisen', true);
end
$$;

-- KALEM İPTALİ: kalemin planlanmamışı 0; bağlı başlamamış emir bağsız kalır (güncellenemez, iş verme durur — T10). Sipariş satırları durur.
create or replace function public.srec_kalem_iptal(p_kalem text) returns jsonb
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare k public.srec_kalem;
begin
  perform public.srec_yetki('siparis', 'duzenleme');
  select * into k from public.srec_kalem where id = p_kalem for update;
  if not found then raise exception 'KR112: Kalem bulunamadı.' using errcode = 'KR112'; end if;
  if k.iptal then return jsonb_build_object('iptal', true, 'degisen', false); end if;
  perform public.srec_kapi(true);
  update public.srec_kalem set iptal = true, guncelleme = now() where id = p_kalem;
  perform public.srec_kapi(false);
  return jsonb_build_object('iptal', true, 'degisen', true);
end
$$;

-- KALEM BİRLEŞTİRME (O19, "Tekrarları Birleştir"in yeni yapı karşılığı): yalnız aynı sipariş + ürün + renkte, taslaksız ve iki kalemin
-- bedenlerinin HEPSİNDE sonuç reçetesi aynıysa. Kaynak kalem SİLİNMEZ: kökü hedef olur; sipariş satırları ve bağları kendi kimliğiyle
-- durur (kaynak kalem + beden bağı korunur), reçetesi ve planlanmamışı kök üzerinden hesaplanır.
create or replace function public.srec_kalem_birlestir(p_hedef text, p_kaynak text) returns jsonb
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare h public.srec_kalem; k public.srec_kalem; gh jsonb; gk jsonb; o text; fark text := null;
begin
  perform public.srec_yetki('siparis', 'duzenleme');
  perform 1 from public.srec_kalem where id in (p_hedef, p_kaynak) order by id for update;
  select * into h from public.srec_kalem where id = p_hedef;
  select * into k from public.srec_kalem where id = p_kaynak;
  if h.id is null or k.id is null or h.id = k.id or h.iptal or k.iptal or h.birlesti_hedef is not null or k.birlesti_hedef is not null
     or exists (select 1 from public.srec_kalem x where x.birlesti_hedef = k.id) then
    raise exception 'KR112: Birleştirme yalnız iki ayrı, açık, kök kalem arasında — birleştirilmedi.' using errcode = 'KR112';
  end if;
  if h.siparis_id <> k.siparis_id or h.urun_id <> k.urun_id or h.renk_id <> k.renk_id then
    raise exception 'KR112: Farklı sipariş / ürün / renkteki kalemler birleşmez.' using errcode = 'KR112';
  end if;
  if exists (select 1 from public.siparis_recete_degisiklik d where d.siparis_id = h.siparis_id and d.durum = 'taslak') then
    raise exception 'KR112: Siparişte onay bekleyen reçete değişikliği var — önce onaylayın; birleştirilmedi.' using errcode = 'KR112';
  end if;
  gh := public.srec_kalem_g(h.id, false); gk := public.srec_kalem_g(k.id, false);
  for o in select distinct key from (select key from jsonb_each(public.srec_kalem_miktarlari(h.id)) union select key from jsonb_each(public.srec_kalem_miktarlari(k.id))) q order by key loop
    if srec_ozet((srec_beden_sonucu(gh, o)) -> 'satirlar') is distinct from srec_ozet((srec_beden_sonucu(gk, o)) -> 'satirlar')
       or jsonb_array_length(srec_beden_sonucu(gh, o) -> 'hatalar') > 0 or jsonb_array_length(srec_beden_sonucu(gk, o) -> 'hatalar') > 0 then
      fark := o; exit;
    end if;
  end loop;
  if fark is not null then
    raise exception 'KR112: Kalemlerin sonuç reçetesi farklı (% bedeni) — farklı reçeteli kalemler birleşmez.', fark using errcode = 'KR112';
  end if;
  perform public.srec_kapi(true);
  update public.srec_kalem set birlesti_hedef = h.id, guncelleme = now() where id = k.id;
  perform public.srec_kapi(false);
  return jsonb_build_object('kok', h.id, 'birlesen', k.id);
end
$$;

-- AŞIM ONAYI (O20): yetkili kişi fazla üretimi AÇIKÇA onaylar. Onay yalnız gönderilen duruma (bağ toplamı, sipariş miktarı) geçerlidir;
-- durum değişirse (sipariş yine azalır / bağ eklenir) onay geçmez, yeniden onay gerekir. Bağ kırpılmaz, başlamış iş değişmez.
-- Yetki: yetkiler.siparisRecete.onay (tanımlarda kullanıcıya verilir) ya da Yönetici.
create or replace function public.srec_asim_onayla(p_kalem text, p_olcu text, p_bag_toplam numeric, p_kalem_miktar numeric, p_gerekce text) returns jsonb
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare kok text := public.srec_kok(p_kalem); bag numeric; km numeric;
begin
  perform public.srec_yetki('siparisRecete', 'onay');
  if kok is null then raise exception 'KR112: Kalem bulunamadı.' using errcode = 'KR112'; end if;
  perform 1 from public.srec_kalem where id = kok for update;
  select coalesce(sum(b.miktar), 0) into bag from public.uretim_siparis_bag b join public.srec_kalem k on k.id = b.kalem_id join public.uretim u on u.id = b.emir_id
   where not b.iptal and coalesce(u.recete_sabit_bilgi ->> 'iptal', '') <> 'true' and coalesce(k.birlesti_hedef, k.id) = kok and b.olcu_id = p_olcu;
  km := coalesce(srec_sayi(public.srec_kalem_miktarlari(kok) -> p_olcu), 0);
  if bag <= km then raise exception 'KR112: Bu kalem ve bedende aşım yok — onay gerekmez.' using errcode = 'KR112'; end if;
  if bag is distinct from p_bag_toplam or km is distinct from p_kalem_miktar then
    raise exception 'KR112: Aşım durumu ekrandakinden farklı (bağ %, sipariş %) — yenileyip yeniden onaylayın.', bag, km using errcode = 'KR112';
  end if;
  if nullif(btrim(coalesce(p_gerekce, '')), '') is null then raise exception 'KR112: Aşım onayı gerekçe ister.' using errcode = 'KR112'; end if;
  perform public.srec_kapi(true);
  insert into public.srec_asim_onay (kalem_id, olcu_id, bag_toplam, kalem_miktar, onaylayan, gerekce)
  values (kok, p_olcu, bag, km, coalesce(auth.jwt() ->> 'email', current_user), p_gerekce) on conflict do nothing;
  perform public.srec_kapi(false);
  return jsonb_build_object('kalemId', kok, 'olcuId', p_olcu, 'bagToplam', bag, 'kalemMiktar', km);
end
$$;

-- OKUMA (istemci önizlemesi): siparişin durumu ve özeti (taslak dahil / değil), emrin güncel sonucu ve farkı için girdi.
create or replace function public.srec_siparis_onizleme(p_siparis text, p_taslak boolean) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare d jsonb;
begin
  perform public.srec_yetki('siparis', 'goruntuleme');
  d := public.srec_siparis_durum(p_siparis, p_taslak);
  return jsonb_build_object('ozet', d ->> 'ozet', 'hatalar', srec_siparis_onay_hatalari(d -> 's'));
end
$$;
create or replace function public.srec_emir_onizleme(p_emir text) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare gir jsonb; u public.uretim;
begin
  perform public.srec_yetki('uretim', 'goruntuleme');
  select * into u from public.uretim where id = p_emir;
  gir := public.srec_emir_girdi(p_emir);
  if gir is null then return null; end if;
  return jsonb_build_object('sabitOzet', u.recete_sabit_bilgi ->> 'ozet', 'guncel', srec_emir_sonucu(gir -> 'gler', gir -> 'baglar', p_emir, gir -> 'bedenler'),
                            'asim', public.srec_asim_listesi(p_emir), 'baslamis', public.srec_emir_baslamis(p_emir, null));
end
$$;

-- ---- TETİKLEYİCİLER ---------------------------------------------------------------------------------------------------
drop trigger if exists srec_tablo_koru on public.srec_kalem;
create trigger srec_tablo_koru before insert or update or delete on public.srec_kalem for each row execute function public.srec_tablo_koru();
drop trigger if exists srec_tablo_koru on public.siparis_recete_degisiklik;
create trigger srec_tablo_koru before insert or update or delete on public.siparis_recete_degisiklik for each row execute function public.srec_tablo_koru();
drop trigger if exists srec_tablo_koru on public.uretim_siparis_bag;
create trigger srec_tablo_koru before insert or update or delete on public.uretim_siparis_bag for each row execute function public.srec_tablo_koru();
drop trigger if exists srec_tablo_koru on public.srec_asim_onay;
create trigger srec_tablo_koru before insert or update or delete on public.srec_asim_onay for each row execute function public.srec_tablo_koru();
drop trigger if exists srec_tablo_koru on public.srec_istek;
create trigger srec_tablo_koru before insert or update or delete on public.srec_istek for each row execute function public.srec_tablo_koru();
drop trigger if exists srec_uretim_koru on public.uretim;
create trigger srec_uretim_koru before insert or update or delete on public.uretim for each row execute function public.srec_uretim_koru();
drop trigger if exists srec_siparis_satir_koru on public.siparis_kalemleri;
create trigger srec_siparis_satir_koru before insert or update or delete on public.siparis_kalemleri for each row execute function public.srec_siparis_satir_koru();
drop trigger if exists srec_rezervasyon_koru on public.stok_rezervasyonlari;
create trigger srec_rezervasyon_koru before insert or update or delete on public.stok_rezervasyonlari for each row execute function public.srec_rezervasyon_koru();
drop trigger if exists srec_is_verme_koru on public.uretim_atamalari;
create trigger srec_is_verme_koru before insert or update on public.uretim_atamalari for each row execute function public.srec_is_verme_koru();
