-- M7b2 — SİPARİŞ KALEM FİYATI GİZLİLİĞİ (mali gizlilik dilim 7b-2; YALNIZ YEREL). Canlıya / deneme projesine kurulmaz.
-- Plan: wplan stok-v2/tasarim/240 §28.2, §29. Ölçüm: test/inceleme/k16-siparis-fiyat-sunucu.js (ÖNCE / SONRA).
-- Önkoşul: M7-0a, M7-0b1, M7b1-cari, M7b1 fiş / kasa (M7b1-fk) kurulu; değiştirilen dört işlevin md5'i M7b1-fk hâliyle aynı.
-- Geri alma: M7b2-siparis-fiyat-gizliligi-geri-al.sql. İdempotent.
--
-- SIRA (kullanıcı, 17 Aralık): "önce veriyi koruyup sonra görünürlüğü kapatma". Bu paket ikisini birlikte kurar ama bayrak açılmadan
-- hiçbir şey değişmez; ölçüm önce YAZMA korumasını (bayrak açık, okuma henüz kapatılmadan veri kaybı yok) sonra okumayı ölçer.
--
-- KAPSAM: siparis_kalemleri.fiyat ve birebir kopyaları (silinen arşivi satırı, çöpteki sipariş kopyasının kalemleri).
-- KAPSAM DIŞI (AÇIK — bu paket kurulu ve bayrak açıkken bile "sipariş fiyatı gizli" DENMEZ):
--   teklif / fatura (lst_kayit 'teklifler' / 'faturalar' — 7b-3); siparisler.not_metni / ek içindeki serbest metin ("İndirim %N" gibi);
--   kalem `ek` içindeki anahtarlar (bilinen yazıcılarda tutar yok: kdvOrani oran, stk2 kimlik — 159 doğrudan okuyor, kapatılmadı);
--   stk_fis başlığı / kalemleri (M7b1-fk kapsamı); Realtime yayını; istemcinin yerel kopyası (istemci dilimi); gerçek Supabase.
--
-- KARARLAR (kullanıcı, 17 Aralık): Satış siparişinde satış, Alış siparişinde alış fiyatı izni; türü belirsiz / "Her İkisi" → iki izin.
--   Üretim siparişi: iş kuralına göre sipariş türü değildir (üretim emirleri `uretim` tablosunda; kalem planlama.tip "Üretim" siparişin
--   türünü değiştirmez) — tahminle satış / alış sayılmaz; siparisler.tip yalnız "Satış" / "Alış" alır (form 325), başka her değer iki izin.
--   Fiziksel sipariş / üretim işlemleri (miktar, planlama, rezervasyon, silme, teslim edilen adet) gizli fiyat yüzünden durmaz;
--   mali işlem (fiyat yazma, kalem bağlı cari hareketi = teslim / cari fişi tutarı) fiyat görme iznini ister.
-- SEÇİMLER (Claude; kullanıcı kararı değil):
--   * Var olan kalemde `fiyat` ANAHTARI gelirse (değeri ne olursa olsun — aynı değer dahil) izinsiz oturuma KR168: değer bağımsız ret,
--     eşitlik kâhini yok (KR167 kalıbı). Anahtar yoksa fiyat aynen kalır (istemci 036 gizli / okunmamış fiyatı göndermez).
--   * Yeni kalemde fiyat 0 / boş kabul (form varsayılanı); başka değer KR168. Boş / 0 yeni kalem silinen arşivinde aynı kimlikle
--     duruyorsa (çöpten geri alma) fiyat arşivden doldurulur — maskeli kopyadan geri alma veri kaybetmez.
--   * `uretim_planla` içinden gelen yazma muaf: bölünen yeni kalem kaynağın SUNUCUDAKİ satırının kopyasıdır (fiyat yükten okunmaz);
--     çağrı yığını (PG_CONTEXT) ile tanınır. fis_kes / fis_yaz / fis_iptal muaf DEĞİL (alt satırları istemciden gelir).
--   * Kalem bağlı cari hareketi (ek.kalemId dolu) ekleyen izinsiz oturuma KR168 (teslim / cari fişi atomik: fiş + cari birlikte reddedilir).
--   * Sipariş türü değişikliği ve kalemi başka siparişe taşıma, fiyatlı kalemde eski VE yeni türün iznini ister (izin yükseltme yolu).
--   * Okuma: bayrak açıkken siparis_kalemleri tablo hakkı fiyat sütunu HARİÇ sütunlara iner (select=* 42501, Yönetici dahil);
--     okuma siparis_kalemleri_oku (satır başına maske + gizli_alanlar). Açık sütun listesiyle okuma (159 stk2) çalışmaya devam eder.

-- 0) ÖNKOŞUL — hiçbir şey değişmeden durur.
do $$
declare
  beklenen jsonb := '{"alt_yaz":"9322d92f813fa7ebaf203d8e5872abe8","arsiv_oku":"df085af05233faec7b6dbd4d71f7687f",
    "cop_oku":"9a1398882d0da35ace0de4518a797639","mali_gizlilik_ayarla":"aa684bb4de7232ffabe4186cf4786653"}';
  ad text; v text;
begin
  if to_regprocedure('public.fis_iptal__m7b1fk(jsonb)') is null or to_regprocedure('public.mg_cari_satir_gorur(text, boolean, boolean, boolean)') is null then
    raise exception 'M7b2 önkoşulu eksik: M7b1-cari ve M7b1 fiş / kasa kurulu olmalı. Hiçbir şey değişmedi.' using errcode = '55000';
  end if;
  if to_regprocedure('public.alt_yaz__m7b2(jsonb)') is null then
    for ad in select jsonb_object_keys(beklenen) loop
      select md5(pg_get_functiondef(p.oid)) into v from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname = 'public' and p.proname = ad;
      if v is distinct from beklenen ->> ad then
        raise exception 'M7b2 önkoşulu: % gövdesi M7b1-fk hâlinden farklı (md5 %). Hiçbir şey değişmedi.', ad, v using errcode = '55000';
      end if;
    end loop;
  end if;
  if exists (select 1 from public.mali_gizlilik where etkin) then
    raise exception 'M7b2: bir mali gizlilik bayrağı açıkken kurulmaz (önce kapatın). Hiçbir şey değişmedi.' using errcode = '55000';
  end if;
end $$;

-- 1) BAYRAK SATIRI ----------------------------------------------------------------------------------------------------------------
alter table public.mali_gizlilik drop constraint if exists mali_gizlilik_tablo_check;
alter table public.mali_gizlilik add constraint mali_gizlilik_tablo_check check (tablo in ('urunler', 'cari', 'siparis'));
insert into public.mali_gizlilik (tablo, etkin) values ('siparis', false) on conflict (tablo) do nothing;

create or replace function public.mg__siparis_bayrak()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select etkin from public.mali_gizlilik where tablo = 'siparis'), false)
$$;
revoke all on function public.mg__siparis_bayrak() from public, anon, authenticated;

-- 2) GÖRME KURALI -------------------------------------------------------------------------------------------------------------------
-- Tür → izin: 'Satış' → satış; 'Alış' → alış; başka her değer (boş, 'Her İkisi', bilinmeyen) → ikisi birden (EN SIKI).
create or replace function public.mg__siparis_tip_izin(p_tip text, p_alis boolean, p_satis boolean)
returns boolean language sql immutable set search_path = public as $$
  select case btrim(coalesce(p_tip, '')) when 'Satış' then coalesce(p_satis, false) when 'Alış' then coalesce(p_alis, false)
              else coalesce(p_alis, false) and coalesce(p_satis, false) end
$$;

-- Siparişin türü: canlı satırdan; yoksa (sipariş silinmiş) son silinen arşivi kopyasından; o da yoksa bilinmiyor (→ iki izin).
create or replace function public.mg__siparis_tipi(p_siparis text)
returns text language sql stable security definer set search_path = public as $$
  select coalesce(
    (select s.tip::text from public.siparisler s where s.id::text = p_siparis),
    (select r.veri ->> 'tip' from public.silinen_arsiv r where r.tablo = 'siparisler' and r.satir_id::text = p_siparis order by r.id desc limit 1))
$$;
revoke all on function public.mg__siparis_tipi(text) from public, anon, authenticated;

-- Bu oturum bu siparişin kalem fiyatını görebilir mi? Bayrak kapalı / oturumsuz (sunucu) / Yönetici → evet (gorebilir kuralı).
create or replace function public.mg_siparis_fiyat_gorur(p_siparis text)
returns boolean language plpgsql stable security definer set search_path = public as $$
begin
  -- M7b2:
  if not public.mg__siparis_bayrak() then return true; end if;
  return public.mg__siparis_tip_izin(public.mg__siparis_tipi(p_siparis), public.gorebilir('alis'), public.gorebilir('satis'));
end $$;
revoke all on function public.mg_siparis_fiyat_gorur(text) from public, anon;
grant execute on function public.mg_siparis_fiyat_gorur(text) to authenticated;

-- Yazma kapısı bu oturumda denetlenir mi? Bayrak açık, kullanıcı oturumu var ve çağrı uretim_planla'nın sunucu kopyası değil.
create or replace function public.mg__siparis_yazma_denetlenir()
returns boolean language plpgsql stable security definer set search_path = public as $$
declare v_ctx text;
begin
  if not public.mg__siparis_bayrak() or auth.jwt() is null then return false; end if;
  get diagnostics v_ctx = pg_context;
  return v_ctx !~ 'function (public\.)?uretim_planla\(jsonb\)';
end $$;
revoke all on function public.mg__siparis_yazma_denetlenir() from public, anon, authenticated;

-- 3) YAZMA — alt_yaz SARMALAYICISI (bütün istemci yazma yolları: REST alt, fis_kes / fis_yaz / fis_iptal alt'ı, bekleyen defter) ----
do $$ begin
  if to_regprocedure('public.alt_yaz__m7b2(jsonb)') is null then
    alter function public.alt_yaz(jsonb) rename to alt_yaz__m7b2;
  end if;
  revoke all on function public.alt_yaz__m7b2(jsonb) from public, anon, authenticated;
end $$;

create or replace function public.alt_yaz(p jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  d jsonb;
  x jsonb;
  v_sid text;
begin
  -- M7b2: fiyatı göremeyen oturum fiyat ANAHTARI gönderemez (değer bağımsız; aynı değer dahil — kâhin yok). Fiyat dışı alanlar serbest.
  d := case when jsonb_typeof(p) = 'object' then p -> 'siparis_kalemleri' end;
  if jsonb_typeof(d) = 'object' and public.mg__siparis_yazma_denetlenir() then
    for x in select e from jsonb_array_elements(public.stk_dizi(d -> 'satirlar')) e loop
      continue when jsonb_typeof(x) <> 'object' or not (x ? 'fiyat');
      select k.siparis_id::text into v_sid from public.siparis_kalemleri k where k.id::text = x ->> 'id';
      if found then
        if not public.mg_siparis_fiyat_gorur(v_sid) or (x ? 'siparis_id' and not public.mg_siparis_fiyat_gorur(x ->> 'siparis_id')) then
          raise exception 'KR168: Bu siparişin fiyatını görme izniniz yok; kalem fiyatı gönderilemez (kalem %). Hiçbir kayıt değişmedi.', x ->> 'id'
            using errcode = 'KR168';
        end if;
      elsif jsonb_typeof(x -> 'fiyat') <> 'null' and not (jsonb_typeof(x -> 'fiyat') = 'number' and (x ->> 'fiyat')::numeric = 0)
            and not public.mg_siparis_fiyat_gorur(x ->> 'siparis_id') then
        raise exception 'KR168: Bu siparişin fiyatını görme izniniz yok; yeni kaleme fiyat yazılamaz (kalem %). Hiçbir kayıt değişmedi.', x ->> 'id'
          using errcode = 'KR168';
      end if;
    end loop;
  end if;
  return public.alt_yaz__m7b2(p);
end $$;
revoke all on function public.alt_yaz(jsonb) from public, anon;
grant execute on function public.alt_yaz(jsonb) to authenticated;

-- 4) YAZMA — TABLO YEDEĞİ (alt_yaz dışındaki her yazar; çöpten geri almada arşivden doldurma) ---------------------------------------
create or replace function public.mg_siparis_kalem_fiyat_koru()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_arsiv jsonb;
begin
  -- M7b2
  if not public.mg__siparis_yazma_denetlenir() then return new; end if;
  if tg_op = 'UPDATE' then
    if (new.fiyat is distinct from old.fiyat
        or (new.siparis_id::text is distinct from old.siparis_id::text and old.fiyat is not null))
       and not (public.mg_siparis_fiyat_gorur(old.siparis_id::text) and public.mg_siparis_fiyat_gorur(new.siparis_id::text)) then
      raise exception 'KR168: Bu siparişin fiyatını görme izniniz yok; kalem fiyatı değiştirilemez (kalem %). Hiçbir kayıt değişmedi.', new.id
        using errcode = 'KR168';
    end if;
    return new;
  end if;
  if public.mg_siparis_fiyat_gorur(new.siparis_id::text) then return new; end if;
  if coalesce(new.fiyat, 0) = 0 then
    -- alt_yaz upsert'i önce INSERT tetikleyicisinden geçer: kalem zaten varsa çakışma UPDATE'e döner (yukarıdaki kural) — arşiv taranmaz.
    if exists (select 1 from public.siparis_kalemleri k where k.id::text = new.id::text) then return new; end if;
    select r.veri into v_arsiv from public.silinen_arsiv r
     where r.tablo = 'siparis_kalemleri' and r.satir_id::text = new.id::text order by r.id desc limit 1;
    if v_arsiv is not null and v_arsiv ? 'fiyat' and coalesce(v_arsiv ->> 'siparis_id', '') = new.siparis_id::text then
      new.fiyat := (v_arsiv ->> 'fiyat')::numeric;
    end if;
    return new;
  end if;
  raise exception 'KR168: Bu siparişin fiyatını görme izniniz yok; yeni kaleme fiyat yazılamaz (kalem %). Hiçbir kayıt değişmedi.', new.id
    using errcode = 'KR168';
end $$;
revoke all on function public.mg_siparis_kalem_fiyat_koru() from public, anon, authenticated;
drop trigger if exists mg_siparis_kalem_fiyat_koru on public.siparis_kalemleri;
create trigger mg_siparis_kalem_fiyat_koru before insert or update on public.siparis_kalemleri
  for each row execute function public.mg_siparis_kalem_fiyat_koru();

-- Sipariş türü değişikliği: fiyatlı kalemi olan siparişte eski VE yeni türün izni (Satış → Alış ile alış izniyle görme yükseltmesi yok).
create or replace function public.mg_siparis_tip_koru()
returns trigger language plpgsql security definer set search_path = public as $$
declare a boolean; s boolean;
begin
  -- M7b2
  if new.tip is not distinct from old.tip or not public.mg__siparis_yazma_denetlenir() then return new; end if;
  if not exists (select 1 from public.siparis_kalemleri k where k.siparis_id::text = new.id::text and coalesce(k.fiyat, 0) <> 0) then return new; end if;
  a := public.gorebilir('alis'); s := public.gorebilir('satis');
  if not (public.mg__siparis_tip_izin(old.tip, a, s) and public.mg__siparis_tip_izin(new.tip, a, s)) then
    raise exception 'KR168: Bu siparişin fiyatını görme izniniz yok; fiyatlı siparişin türü değiştirilemez (sipariş %). Hiçbir kayıt değişmedi.', new.id
      using errcode = 'KR168';
  end if;
  return new;
end $$;
revoke all on function public.mg_siparis_tip_koru() from public, anon, authenticated;
drop trigger if exists mg_siparis_tip_koru on public.siparisler;
create trigger mg_siparis_tip_koru before update of tip on public.siparisler
  for each row execute function public.mg_siparis_tip_koru();

-- 5) MALİ İŞLEM — kalem bağlı cari hareketi (sipariş teslimi, cari fişinde siparişe bağlı kalem). Tutar istemcide kalem fiyatından
--    hesaplanır; fiyatı göremeyen oturum doğru tutar üretemez → fiş + cari + stok tek işlemde reddedilir (fis_kes atomik).
create or replace function public.mg_siparis_mali_koru()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_kalem text; v_sid text;
begin
  -- M7b2
  v_kalem := nullif(btrim(coalesce(new.ek ->> 'kalemId', '')), '');
  if v_kalem is null or not public.mg__siparis_yazma_denetlenir() then return new; end if;
  select k.siparis_id::text into v_sid from public.siparis_kalemleri k where k.id::text = v_kalem;
  if not public.mg_siparis_fiyat_gorur(coalesce(v_sid, nullif(new.ek ->> 'siparisId', '')))
     or (nullif(new.ek ->> 'siparisId', '') is not null and not public.mg_siparis_fiyat_gorur(new.ek ->> 'siparisId')) then
    raise exception 'KR168: Bu siparişin fiyatını görme izniniz yok; siparişe bağlı mali kayıt (teslim / cari fişi tutarı) oluşturulamaz. Hiçbir kayıt değişmedi.'
      using errcode = 'KR168';
  end if;
  return new;
end $$;
revoke all on function public.mg_siparis_mali_koru() from public, anon, authenticated;
drop trigger if exists mg_siparis_mali_koru on public.car_hareket;
create trigger mg_siparis_mali_koru before insert on public.car_hareket
  for each row execute function public.mg_siparis_mali_koru();

-- 6) OKUMA — maskeli işlev + tablo hakları ------------------------------------------------------------------------------------------
create or replace function public.mg_siparis_kalem_maskele(v jsonb, p_gorur boolean)
returns jsonb language sql immutable set search_path = public as $$
  select case when p_gorur or v is null or jsonb_typeof(v) <> 'object' then v
              else (v - 'fiyat') || jsonb_build_object('gizli_alanlar', '["fiyat"]'::jsonb) end
$$;

-- Çöpteki sipariş kopyası (uygulama biçimi: kalemler[].birimFiyat). Gizli kalemden birimFiyat kalkar, gizliAlanlar yazılır (036).
create or replace function public.mg_siparis_kopya_maskele(v jsonb, p_gorur boolean)
returns jsonb language sql immutable set search_path = public as $$
  select case when p_gorur or v is null or jsonb_typeof(v) <> 'object' or jsonb_typeof(v -> 'kalemler') <> 'array' then v
              else jsonb_set(v, '{kalemler}', coalesce((select jsonb_agg(case when jsonb_typeof(k) = 'object'
                       then (k - 'birimFiyat') || jsonb_build_object('gizliAlanlar', '["birimFiyat"]'::jsonb) else k end order by n)
                     from jsonb_array_elements(v -> 'kalemler') with ordinality e(k, n)), '[]'::jsonb)) end
$$;

create or replace function public.siparis_kalemleri_oku(p_sinir int default 1000, p_atla int default 0, p_siparis_idler text[] default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare a boolean; s boolean; yon boolean;
begin
  -- M7b2: sıra istemcinin doğrudan okumasıyla aynı (sira, id) — sayfalama kararlı.
  perform public.mg__oturum_denetle();
  yon := not public.mg__siparis_bayrak();
  a := public.gorebilir('alis'); s := public.gorebilir('satis');
  return coalesce((select jsonb_agg(public.mg_siparis_kalem_maskele(to_jsonb(k), yon or public.mg__siparis_tip_izin(
             coalesce(sp.tip::text, public.mg__siparis_tipi(k.siparis_id::text)), a, s)) order by k.sira, k.id)
    from (select * from public.siparis_kalemleri k0
           where p_siparis_idler is null or k0.siparis_id::text = any(p_siparis_idler)
           order by k0.sira, k0.id
           offset greatest(coalesce(p_atla, 0), 0) limit greatest(least(coalesce(p_sinir, 1000), 5000), 1)) k
    left join public.siparisler sp on sp.id::text = k.siparis_id::text), '[]'::jsonb);
end $$;
revoke all on function public.siparis_kalemleri_oku(int, int, text[]) from public, anon;
grant execute on function public.siparis_kalemleri_oku(int, int, text[]) to authenticated;

create or replace function public.mg__siparis_haklari_uygula(p_etkin boolean)
returns void language plpgsql security definer set search_path = public as $$
declare v_acik text; v_tum text;
begin
  select string_agg(quote_ident(column_name), ', ' order by ordinal_position) into v_tum
    from information_schema.columns where table_schema = 'public' and table_name = 'siparis_kalemleri';
  select string_agg(quote_ident(column_name), ', ' order by ordinal_position) into v_acik
    from information_schema.columns where table_schema = 'public' and table_name = 'siparis_kalemleri' and column_name <> 'fiyat';
  if p_etkin then
    revoke select on public.siparis_kalemleri from authenticated, anon;
    execute format('grant select (%s) on public.siparis_kalemleri to authenticated', v_acik);
  else
    execute format('revoke select (%s) on public.siparis_kalemleri from authenticated', v_tum);
    grant select on public.siparis_kalemleri to authenticated;
  end if;
end $$;
revoke all on function public.mg__siparis_haklari_uygula(boolean) from public, anon, authenticated;

-- 7) KOPYALAR — silinen arşivi ve çöp (sarmalayıcı; iç işlev M7b1-fk hâliyle aynen çalışır, sonucu süzülür) -------------------------
do $$ begin
  if to_regprocedure('public.arsiv_oku__m7b2(text, integer)') is null then
    alter function public.arsiv_oku(text, integer) rename to arsiv_oku__m7b2;
  end if;
  revoke all on function public.arsiv_oku__m7b2(text, integer) from public, anon, authenticated;
  if to_regprocedure('public.cop_oku__m7b2()') is null then
    alter function public.cop_oku() rename to cop_oku__m7b2;
  end if;
  revoke all on function public.cop_oku__m7b2() from public, anon, authenticated;
end $$;

create or replace function public.arsiv_oku(p_tablo text default null, p_sinir integer default 500)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v jsonb;
begin
  -- M7b2
  v := public.arsiv_oku__m7b2(p_tablo, p_sinir);
  if not public.mg__siparis_bayrak() then return v; end if;
  return coalesce((select jsonb_agg(case
           when x ->> 'tablo' = 'siparis_kalemleri'
             then jsonb_set(x, '{veri}', public.mg_siparis_kalem_maskele(x -> 'veri', public.mg_siparis_fiyat_gorur(x -> 'veri' ->> 'siparis_id')))
           when x ->> 'tablo' = 'cop' and x -> 'veri' ->> 'tur' = 'siparis' and jsonb_typeof(x -> 'veri' -> 'veri') = 'object'
             then jsonb_set(x, '{veri,veri}', public.mg_siparis_kopya_maskele(x -> 'veri' -> 'veri',
                    public.mg__siparis_tip_izin(x -> 'veri' -> 'veri' ->> 'tip', public.gorebilir('alis'), public.gorebilir('satis'))))
           else x end order by n) from jsonb_array_elements(v) with ordinality e(x, n)), '[]'::jsonb);
end $$;
revoke all on function public.arsiv_oku(text, integer) from public, anon;
grant execute on function public.arsiv_oku(text, integer) to authenticated;

create or replace function public.cop_oku()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v jsonb; a boolean; s boolean;
begin
  -- M7b2
  v := public.cop_oku__m7b2();
  if not public.mg__siparis_bayrak() then return v; end if;
  a := public.gorebilir('alis'); s := public.gorebilir('satis');
  return coalesce((select jsonb_agg(case
           when x ->> 'tur' = 'siparis' and jsonb_typeof(x -> 'veri') = 'object'
             then jsonb_set(x, '{veri}', public.mg_siparis_kopya_maskele(x -> 'veri', public.mg__siparis_tip_izin(x -> 'veri' ->> 'tip', a, s)))
           else x end order by n) from jsonb_array_elements(v) with ordinality e(x, n)), '[]'::jsonb);
end $$;
revoke all on function public.cop_oku() from public, anon;
grant execute on function public.cop_oku() to authenticated;

-- 8) BAYRAK AYARI — 'siparis' eklendi; urunler / cari yolu M7b1-cari ile aynı. -----------------------------------------------------
create or replace function public.mali_gizlilik_ayarla(p_tablo text, p_etkin boolean)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_kim text := coalesce(auth.jwt() ->> 'email', 'sunucu');
  v_onceki boolean;
begin
  -- M7b2: 'siparis' eklendi; urunler / cari yolu M7b1-cari ile aynı.
  if auth.jwt() is not null and not public.yonetici_mi() then
    raise exception 'Mali gizlilik ayarını yalnız Yönetici değiştirebilir. Hiçbir şey değişmedi.' using errcode = '42501';
  end if;
  if p_tablo is null or p_tablo not in ('urunler', 'cari', 'siparis') then
    raise exception 'Mali gizlilik bu sürümde yalnız urunler, cari ve siparis için açılabilir (%).', p_tablo using errcode = '22023';
  end if;
  if p_etkin and coalesce((select veri ->> 'girisAktifMi' from public.tanimlar where id = 'tekil'), '') <> 'true' then
    raise exception 'Mali gizlilik giriş kapalıyken açılamaz (kimlik yok, kimse fiyat göremezdi). Hiçbir şey değişmedi.' using errcode = '22023';
  end if;
  select etkin into v_onceki from public.mali_gizlilik where tablo = p_tablo for update;
  update public.mali_gizlilik set etkin = p_etkin, degistiren = v_kim, zaman = now() where tablo = p_tablo;
  if p_tablo = 'urunler' then perform public.mg__haklari_uygula(p_etkin);
  elsif p_tablo = 'cari' then perform public.mg__cari_haklari_uygula(p_etkin); perform public.mg__ortak_haklari_uygula();
  else perform public.mg__siparis_haklari_uygula(p_etkin); perform public.mg__ortak_haklari_uygula(); end if;
  insert into public.mali_gizlilik_gunluk (tablo, etkin, degistiren) values (p_tablo, p_etkin, v_kim);
  return jsonb_build_object('tablo', p_tablo, 'etkin', p_etkin, 'onceki', v_onceki);
end $$;
revoke all on function public.mali_gizlilik_ayarla(text, boolean) from public, anon;
grant execute on function public.mali_gizlilik_ayarla(text, boolean) to authenticated;
