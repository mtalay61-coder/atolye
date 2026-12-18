-- M4-5 — A4 DİLİM 5: S-3 TAM BÜTÜNLÜĞÜ — ORTAK SUNUCU ALTYAPISI (YALNIZ YEREL). Canlıya / deneme projesine kurulmaz. Ekran YOK.
-- Kapsam: stok-v2/tasarim/237-A4-5-S3-BUTUNLUK-KAPSAMI.md (2. sürüm, K-5-1…K-5-5) + 15 Aralık kararları (kısmen faturalanmış sevk, bekleyen fatura).
-- Önkoşul: A1–A3 + M4 + M4-2 + M4-3 + M4-4 kurulu ve DEĞİŞMEMİŞ (stk2 işlev parmak izi aşağıda). Hata kodları M2500–M2519. Dosya tek işlemdir.
-- Geri alma: M4-5-s3-butunluk-geri-al.sql.
--
-- NE DEĞİLDİR: satış sevkiyatı (A5), satış / alış faturası yazıcısı ve ekranı (dilim 8) DEĞİLDİR. Hiçbir mevcut yazıcının gövdesi değişmez;
-- hiçbir uygulama rolüne yeni işlev / tablo açılmaz. Buradaki işlevler İÇ işlevlerdir: A5 ve dilim 8'in yetki denetleyen yazıcıları (security
-- definer) çağıracak. Sınama yazıcıları bu dosyada YOKTUR (yalnız test/model2/a4s3-sinama.js içinde, ayrı şemada kurulur).
--
-- SAĞLANAN ORTAK GÜVENCE (237 §2 ayrım tablosu):
--   1. MALİ ↔ STOK SATIR BAĞI (stk2_s3_bag). Yalnız fatura türleri (satis_faturasi / alis_faturasi) stok satırına bağlanır; bağımsız mali
--      belge (tahsilat, ödeme, virman, hakediş, gider …) bağlanamaz (M2504) ve hiçbir yerde stok fişi şartı görmez.
--      * birlikte: mali satır AYNI işlemde yazılan, AYNI gruptaki, AYNI kullanıcının stok satırına bağlanır; kapı stk2_mali_grup_kapi
--        (M2080) burada çağrılır. Ayrı gönderilen mali yarı, sahte işlem bayrağı, eski / iptal fiş, başka kullanıcının fişi → ret.
--      * sonradan: önceki bir işlemde kesinleşmiş stok satırına bağ (irsaliyeli sevk → sonra fatura; kabul → sonra alış faturası). Kapı
--        ARANMAZ; aynı işlemde yazılmış satıra "sonradan" bağ kurulamaz (M2508). Yeni stok satırı yazılmaz.
--      * MİKTAR TEKİLLİĞİ (A ve D ortak): satır başına Σ etkin bağ (bekleyen + kesin) + Σ etkin iade ≤ |satır miktarı| (M2505). Satır
--        kilitlenerek (FOR UPDATE, kimlik sırası) denetlenir: kısmi faturalama ve çok irsaliyenin tek faturada toplanması serbest, aynı
--        miktar iki kez faturalanamaz.
--   2. GERİ ALMA KORUMASI (stk2_hareket iptal tetikleyicisi; bütün geri alma yolları satırı iptal ettiği için tek yerde):
--      * kesin bağlı satır sıradan geri alınamaz (M2501) — kısmen faturalanmış sevkin TAMAMI geri alınamaz;
--      * bekleyen bağlı satır, bağ AYNI işlemde çözülmeden geri alınamaz (M2502). Bekleyen fatura kesin mali kayıt değildir: çözme
--        stk2_s3_bekleyen_coz_fis ile aynı işlemde yapılır, etkilenen mali belgeler yeniden incelemeye düşmek üzere döndürülür (akış dilim 8);
--      * kaynağa bağlı iadesi yazılmış sevk satırı sıradan geri alınamaz (M2503);
--      * iade satırı geri alınırsa iade bağı çözülür (faturalanmamış kalan geri açılır).
--   3. KAYNAĞA BAĞLI İADE (stk2_s3_iade_bag): faturalanmamış kısmın fiziksel dönüşü. İade (GİR) satırı aynı işlemde yazılır, kaynak sevk (ÇIK)
--      satırına bağlanır; iade ≤ faturalanmamış kalan (M2511). Faturalanmış miktar ve mali kayıt değişmez.
--   4. GRUP İSTEĞİ (stk2_s3_grup_istek): birlikte yazan yazıcının BÜTÜN işlemi için tekrar gönderim anahtarı. Aynı istek + aynı içerik + aynı
--      kullanıcı → kayıtlı sonuç (ikinci stok / mali kayıt yok); farklı içerik ya da başka kullanıcı → M2513.
--   5. MB-7 DENETİMİ (stk2_s3_denetim_v): bozulma türlerini adıyla sayar.
-- KİLİT SIRASI (208 düzeni): istek (danışma) → ortak satır (paylaşımlı, stk2_kapi) → [yazıcının stok kilitleri: depo → ürün → bakiye] →
-- stk2_hareket satırları (FOR UPDATE, kimlik sırası). Geri alma yolları satırı güncellerken aynı satır kilidini alır.

begin;

-- ───────────────────────────── ÖNKOŞUL ─────────────────────────────
do $$
declare
  ad text;
  v_iz text;
begin
  if to_regclass('public.stk2_hakedis_duzeltme') is null then
    raise exception 'M4-5 önkoşulu: M4-4 (M4-4-hakedis-duzeltme.sql) kurulu değil — kurulum yapılmadı';
  end if;
  foreach ad in array array['stk2_s3_bag', 'stk2_s3_iade_bag', 'stk2_s3_grup_istek', 'stk2_s3_denetim_v'] loop
    if to_regclass('public.' || ad) is not null then
      raise exception 'M4-5 önkoşulu: % zaten var — kurulum yapılmadı', ad;
    end if;
  end loop;
  select md5(string_agg(pg_get_functiondef(p.oid), chr(10) order by p.oid::regprocedure::text collate "C")) into v_iz
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'stk2%';
  if v_iz is distinct from '0804273908275a4a110e88861a2697e9' then
    raise exception 'M4-5 önkoşulu: A1–A4 + M4-2 + M4-3 + M4-4 işlevleri beklenen sürümde değil (parmak izi %) — kurulum yapılmadı', v_iz;
  end if;
  if to_regprocedure('public.stk2_mali_grup_kapi(text)') is null then
    raise exception 'M4-5 önkoşulu: stk2_mali_grup_kapi bulunamadı — kurulum yapılmadı';
  end if;
end $$;

-- ───────────────────────────── 1. TABLOLAR ─────────────────────────────
-- Mali satır ↔ stok satırı bağı. Mali belgenin kendisi dilim 8'in tablosundadır (o gelince yabancı anahtar eklenir); burada kimliği metin.
create table public.stk2_s3_bag (
  id bigint generated always as identity primary key,
  mali_belge_tur text not null check (mali_belge_tur in ('satis_faturasi', 'alis_faturasi')),
  mali_belge_id text not null check (btrim(mali_belge_id) <> '' and length(mali_belge_id) <= 120),
  mali_satir_no int not null check (mali_satir_no > 0),
  stok_hareket_id bigint not null references public.stk2_hareket (id),
  miktar numeric not null check (miktar > 0),               -- ana birimde, işaretsiz
  bag_turu text not null check (bag_turu in ('birlikte', 'sonradan')),
  islem_grubu text,
  durum text not null check (durum in ('bekleyen', 'kesin', 'cozuldu')),
  olusturan uuid,
  olusturma timestamptz not null default now(),
  kesinlesme_zamani timestamptz,
  cozulme_zamani timestamptz,
  cozulme_nedeni text,
  check ((bag_turu = 'birlikte') = (islem_grubu is not null)),
  check ((durum = 'cozuldu') = (cozulme_zamani is not null)),
  check (durum <> 'cozuldu' or btrim(coalesce(cozulme_nedeni, '')) <> ''),
  check ((durum = 'kesin') = (kesinlesme_zamani is not null))
);
create unique index stk2_s3_bag_tekil on public.stk2_s3_bag (mali_belge_tur, mali_belge_id, mali_satir_no, stok_hareket_id) where durum <> 'cozuldu';
create index stk2_s3_bag_hareket on public.stk2_s3_bag (stok_hareket_id) where durum <> 'cozuldu';
create index stk2_s3_bag_belge on public.stk2_s3_bag (mali_belge_tur, mali_belge_id);

-- Kaynağa bağlı iade: iade (giriş) satırı → kaynak sevk (çıkış) satırı.
create table public.stk2_s3_iade_bag (
  id bigint generated always as identity primary key,
  kaynak_hareket_id bigint not null references public.stk2_hareket (id),
  iade_hareket_id bigint not null references public.stk2_hareket (id),
  miktar numeric not null check (miktar > 0),
  olusturan uuid,
  olusturma timestamptz not null default now(),
  cozuldu boolean not null default false,
  cozulme_zamani timestamptz,
  check (cozuldu = (cozulme_zamani is not null)),
  check (kaynak_hareket_id <> iade_hareket_id)
);
create unique index stk2_s3_iade_bag_tekil on public.stk2_s3_iade_bag (kaynak_hareket_id, iade_hareket_id) where not cozuldu;
create index stk2_s3_iade_bag_iade on public.stk2_s3_iade_bag (iade_hareket_id) where not cozuldu;

-- Birlikte yazan yazıcının bütün işlemi için istek defteri (stk2_istek stok fişinindir; grup isteği ayrı tutulur ki stok isteğiyle karışmasın).
create table public.stk2_s3_grup_istek (
  istek text primary key check (btrim(istek) <> '' and length(istek) <= 200),
  ozet text not null,
  sonuc jsonb not null,
  kullanici uuid,
  zaman timestamptz not null default now()
);

-- Doğrudan yazma koruması: yalnız bu dosyanın işlevleri (işlem içi stk2.s3_yaz işaretiyle) yazar. Silme yok; bağ yalnız bekleyen → kesin /
-- bekleyen → çözüldü geçer (kesin bağ çözülmez), iade bağı yalnız çözülür, istek kaydı değişmez.
create function public.stk2_s3_tablo_koru() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if coalesce(current_setting('stk2.s3_yaz', true), '') <> '1' then
    raise exception 'S-3 bağ defterine (%) yalnız stk2_s3_ işlevleriyle yazılır — kayıt yapılmadı', tg_table_name using errcode = 'M2500';
  end if;
  if tg_op = 'DELETE' then
    raise exception 'S-3 bağ defterinden (%) satır silinmez', tg_table_name using errcode = 'M2500';
  end if;
  if tg_op = 'UPDATE' then
    if tg_table_name = 'stk2_s3_bag' then
      if (to_jsonb(new) - 'durum' - 'kesinlesme_zamani' - 'cozulme_zamani' - 'cozulme_nedeni')
         is distinct from (to_jsonb(old) - 'durum' - 'kesinlesme_zamani' - 'cozulme_zamani' - 'cozulme_nedeni')
         or not ((to_jsonb(old) ->> 'durum') = 'bekleyen' and (to_jsonb(new) ->> 'durum') in ('kesin', 'cozuldu')) then
        raise exception 'S-3 bağı yalnız bekleyen → kesin ya da bekleyen → çözüldü geçer (kesin bağ çözülmez)' using errcode = 'M2509';
      end if;
    elsif tg_table_name = 'stk2_s3_iade_bag' then
      if (to_jsonb(new) - 'cozuldu' - 'cozulme_zamani') is distinct from (to_jsonb(old) - 'cozuldu' - 'cozulme_zamani')
         or (to_jsonb(old) ->> 'cozuldu')::boolean then
        raise exception 'İade bağı değiştirilemez (yalnız bir kez çözülür)' using errcode = 'M2510';
      end if;
    else
      raise exception 'Grup isteği değiştirilemez' using errcode = 'M2513';
    end if;
  end if;
  return coalesce(new, old);
end $$;
create trigger stk2_s3_tablo_koru before insert or update or delete on public.stk2_s3_bag for each row execute function public.stk2_s3_tablo_koru();
create trigger stk2_s3_tablo_koru before insert or update or delete on public.stk2_s3_iade_bag for each row execute function public.stk2_s3_tablo_koru();
create trigger stk2_s3_tablo_koru before insert or update or delete on public.stk2_s3_grup_istek for each row execute function public.stk2_s3_tablo_koru();

-- ───────────────────────────── 2. YARDIMCILAR ─────────────────────────────
-- Satırın faturalanabilir / iade edilebilir kalanı: |miktar| − Σ etkin bağ (bekleyen + kesin) − Σ etkin iade. Çağıran satırı kilitlemiş olmalı.
create function public.stk2_s3_kalan(p_hareket bigint) returns numeric
language sql stable security definer set search_path = public, pg_temp as $$
  select abs(h.miktar)
       - coalesce((select sum(b.miktar) from public.stk2_s3_bag b where b.stok_hareket_id = h.id and b.durum <> 'cozuldu'), 0)
       - coalesce((select sum(i.miktar) from public.stk2_s3_iade_bag i where i.kaynak_hareket_id = h.id and not i.cozuldu), 0)
    from public.stk2_hareket h where h.id = p_hareket
$$;

-- ───────────────────────────── 3. GRUP İSTEĞİ ─────────────────────────────
-- Yazıcının ilk adımı: danışma kilidi + kayıt varsa sonuç. NULL dönerse yazıcı işini yapar ve sonunda stk2_s3_grup_istek_kaydet çağırır.
create function public.stk2_s3_grup_istek_bak(p_istek text, p_yuk jsonb) returns jsonb
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  v_istek text := btrim(coalesce(p_istek, ''));
  v public.stk2_s3_grup_istek;
begin
  if v_istek = '' or length(v_istek) > 200 then
    raise exception 'Grup isteği kimliği zorunlu (en çok 200 karakter)' using errcode = 'M2500';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('stk2s3:' || v_istek, 0));
  select * into v from public.stk2_s3_grup_istek where istek = v_istek;
  if not found then return null; end if;
  if v.ozet = md5((coalesce(p_yuk, '{}'::jsonb) - 'istek')::text) and v.kullanici is not distinct from auth.uid() then
    return v.sonuc || jsonb_build_object('zaten_var', true);
  end if;
  raise exception 'Aynı grup isteği (%) farklı içerikle ya da başka kullanıcıdan geldi — kayıt yapılmadı', v_istek using errcode = 'M2513';
end $$;

create function public.stk2_s3_grup_istek_kaydet(p_istek text, p_yuk jsonb, p_sonuc jsonb) returns void
language plpgsql volatile security definer set search_path = public, pg_temp as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('stk2s3:' || btrim(coalesce(p_istek, '')), 0));
  perform set_config('stk2.s3_yaz', '1', true);
  insert into public.stk2_s3_grup_istek (istek, ozet, sonuc, kullanici)
    values (btrim(p_istek), md5((coalesce(p_yuk, '{}'::jsonb) - 'istek')::text), coalesce(p_sonuc, '{}'::jsonb), auth.uid());
  perform set_config('stk2.s3_yaz', '', true);
end $$;

-- ───────────────────────────── 4. MALİ ↔ STOK BAĞI ─────────────────────────────
-- Yük: {mali_belge_tur, mali_belge_id, bag_turu: birlikte|sonradan, islem_grubu (yalnız birlikte), durum: bekleyen|kesin,
--       satirlar: [{mali_satir_no, stok_hareket_id, miktar}]}. Döner {bag_ids}.
create function public.stk2_s3_bagla(p jsonb) returns jsonb
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  v_anahtar text;
  v_tur text;
  v_belge text;
  v_bag_turu text;
  v_durum text;
  v_grup text;
  s jsonb;
  h record;
  v_no int;
  v_hid bigint;
  v_m numeric;
  v_kalan numeric;
  v_id bigint;
  v_ids bigint[] := '{}';
begin
  if p is null or jsonb_typeof(p) <> 'object' then raise exception 'Bağ yükü nesne olmalı' using errcode = 'M2500'; end if;
  select string_agg(k, ', ') into v_anahtar from jsonb_object_keys(p) k
    where k not in ('mali_belge_tur', 'mali_belge_id', 'bag_turu', 'islem_grubu', 'durum', 'satirlar');
  if v_anahtar is not null then raise exception 'Tanınmayan alan: % — bağ kurulmadı', v_anahtar using errcode = 'M2500'; end if;
  v_tur := coalesce(p ->> 'mali_belge_tur', '');
  if v_tur not in ('satis_faturasi', 'alis_faturasi') then
    raise exception 'Bu mali belge türü («%») stok satırına bağlanamaz: bağımsız mali işlemdir (tahsilat, ödeme, virman, hakediş, gider …) ve stok fişi gerektirmez — bağ kurulmadı',
      v_tur using errcode = 'M2504';
  end if;
  v_belge := btrim(coalesce(p ->> 'mali_belge_id', ''));
  if v_belge = '' then raise exception 'Mali belge kimliği zorunlu' using errcode = 'M2500'; end if;
  v_bag_turu := coalesce(p ->> 'bag_turu', '');
  if v_bag_turu not in ('birlikte', 'sonradan') then raise exception 'Bağ türü birlikte ya da sonradan olmalı' using errcode = 'M2500'; end if;
  v_durum := coalesce(p ->> 'durum', '');
  if v_durum not in ('bekleyen', 'kesin') then raise exception 'Bağ durumu bekleyen ya da kesin olmalı' using errcode = 'M2500'; end if;
  v_grup := nullif(btrim(coalesce(p ->> 'islem_grubu', '')), '');
  if jsonb_typeof(p -> 'satirlar') is distinct from 'array' or jsonb_array_length(p -> 'satirlar') = 0 or jsonb_array_length(p -> 'satirlar') > 500 then
    raise exception 'Bağda 1–500 satır olmalı' using errcode = 'M2500';
  end if;

  if v_bag_turu = 'birlikte' then
    -- S-3 kapısı: bu işlemde bu grubun stok fişi yazılmış olmalı (işaret + olusturma = now()). Ayrı gönderilen mali yarı burada düşer.
    perform public.stk2_mali_grup_kapi(v_grup);
  else
    perform public.stk2_kapi();
    if v_grup is not null then
      raise exception 'Sonradan bağda işlem grubu verilmez: kaynak satır önceki bir işlemde kesinleşmiştir — bağ kurulmadı' using errcode = 'M2508';
    end if;
  end if;

  -- Satır kilitleri kimlik sırasıyla (iki yazıcı aynı satırları farklı sırada istese de kilitlenme olmaz).
  perform 1 from public.stk2_hareket where id in (select (x ->> 'stok_hareket_id')::bigint from jsonb_array_elements(p -> 'satirlar') x)
    order by id for update;

  perform set_config('stk2.s3_yaz', '1', true);
  for s in select x from jsonb_array_elements(p -> 'satirlar') x order by (x ->> 'stok_hareket_id')::bigint, (x ->> 'mali_satir_no')::int loop
    if jsonb_typeof(s) <> 'object' or (select count(*) from jsonb_object_keys(s) k where k not in ('mali_satir_no', 'stok_hareket_id', 'miktar')) > 0 then
      raise exception 'Bağ satırı yalnız mali_satir_no, stok_hareket_id, miktar taşır' using errcode = 'M2500';
    end if;
    begin
      v_no := (s ->> 'mali_satir_no')::int; v_hid := (s ->> 'stok_hareket_id')::bigint; v_m := (s ->> 'miktar')::numeric;
    exception when others then
      raise exception 'Bağ satırında sayı alanları geçersiz' using errcode = 'M2500';
    end;
    if v_no is null or v_no <= 0 or v_hid is null or v_m is null or v_m <= 0 then
      raise exception 'Bağ satırında mali satır no / stok satırı / pozitif miktar zorunlu' using errcode = 'M2500';
    end if;
    select hh.id, hh.miktar, hh.iptal, hh.varyant_id, f.id fis_id, f.no fis_no, f.tur, f.iptal fis_iptal, f.islem_grubu, f.olusturma, f.olusturan
      into h from public.stk2_hareket hh join public.stk2_fis f on f.id = hh.fis_id where hh.id = v_hid;
    if not found then raise exception 'Stok satırı % bulunamadı — bağ kurulmadı', v_hid using errcode = 'M2506'; end if;
    if h.iptal or h.fis_iptal then
      raise exception 'Stok satırı % (fiş %) geri alınmış — bağ kurulmadı', v_hid, h.fis_no using errcode = 'M2506';
    end if;
    if (v_tur = 'satis_faturasi' and not (h.tur = 'CIK' and h.miktar < 0))
       or (v_tur = 'alis_faturasi' and not (h.tur in ('GIR', 'ALG') and h.miktar > 0)) then
      raise exception 'Stok satırı % (fiş % / %) bu mali belge türüne uymuyor (satış faturası → çıkış, alış faturası → giriş / mal kabul)',
        v_hid, h.fis_no, h.tur using errcode = 'M2506';
    end if;
    if v_bag_turu = 'birlikte' then
      if h.islem_grubu is distinct from v_grup or h.olusturma <> now() then
        raise exception 'Stok satırı % bu işlemde yazılan «%» grubunun fişinde değil — birlikte bağ kurulamaz', v_hid, v_grup using errcode = 'M2507';
      end if;
      if h.olusturan is distinct from auth.uid() then
        raise exception 'Stok fişi % başka kullanıcının işlemi — birlikte bağ kurulamaz', h.fis_no using errcode = 'M2507';
      end if;
    elsif h.olusturma = now() then
      raise exception 'Stok satırı % bu işlemde yazıldı: sonradan bağ kurulamaz, birlikte bağ (işlem grubu + kapı) kullanılır', v_hid using errcode = 'M2508';
    end if;
    v_kalan := public.stk2_s3_kalan(v_hid);
    if v_m > v_kalan then
      raise exception 'Stok satırı % (fiş %) için bağlanabilir kalan % — istenen %: aynı miktar iki kez faturalanamaz — bağ kurulmadı',
        v_hid, h.fis_no, trim_scale(v_kalan), trim_scale(v_m) using errcode = 'M2505';
    end if;
    insert into public.stk2_s3_bag (mali_belge_tur, mali_belge_id, mali_satir_no, stok_hareket_id, miktar, bag_turu, islem_grubu, durum, olusturan,
                                    kesinlesme_zamani)
      values (v_tur, v_belge, v_no, v_hid, v_m, v_bag_turu, case when v_bag_turu = 'birlikte' then v_grup end, v_durum, auth.uid(),
              case when v_durum = 'kesin' then now() end)
      returning id into v_id;
    v_ids := v_ids || v_id;
  end loop;
  perform set_config('stk2.s3_yaz', '', true);
  return jsonb_build_object('bag_ids', to_jsonb(v_ids));
end $$;

-- Bekleyen bağları kesinleştirir (onay gerektiren fatura kesinleşince; dilim 8). Satırlar geri alınmamış olmalı.
create function public.stk2_s3_bag_kesinlestir(p_tur text, p_belge text) returns int
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  v_n int;
begin
  perform public.stk2_kapi();
  perform 1 from public.stk2_hareket where id in (select stok_hareket_id from public.stk2_s3_bag where mali_belge_tur = p_tur and mali_belge_id = p_belge
    and durum = 'bekleyen') order by id for update;
  if exists (select 1 from public.stk2_s3_bag b join public.stk2_hareket h on h.id = b.stok_hareket_id
             where b.mali_belge_tur = p_tur and b.mali_belge_id = p_belge and b.durum = 'bekleyen' and h.iptal) then
    raise exception 'Bağlı stok satırı geri alınmış — fatura kesinleşemez' using errcode = 'M2506';
  end if;
  perform set_config('stk2.s3_yaz', '1', true);
  update public.stk2_s3_bag set durum = 'kesin', kesinlesme_zamani = now() where mali_belge_tur = p_tur and mali_belge_id = p_belge and durum = 'bekleyen';
  get diagnostics v_n = row_count;
  perform set_config('stk2.s3_yaz', '', true);
  if v_n = 0 then raise exception 'Kesinleşecek bekleyen bağ yok' using errcode = 'M2500'; end if;
  return v_n;
end $$;

-- Bir mali belgenin bekleyen bağlarını çözer (bekleyen fatura reddedildi / iptal). Kesin bağ çözülmez (düzeltme belgesi — dilim 8).
create function public.stk2_s3_bag_coz(p_tur text, p_belge text, p_neden text) returns int
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  v_n int;
begin
  perform public.stk2_kapi();
  if btrim(coalesce(p_neden, '')) = '' then raise exception 'Çözme nedeni zorunlu' using errcode = 'M2500'; end if;
  if exists (select 1 from public.stk2_s3_bag where mali_belge_tur = p_tur and mali_belge_id = p_belge and durum = 'kesin') then
    raise exception 'Kesin faturanın bağı çözülemez: kesin mali kayıt ancak ayrı düzeltme / iade belgesiyle değişir' using errcode = 'M2509';
  end if;
  perform 1 from public.stk2_hareket where id in (select stok_hareket_id from public.stk2_s3_bag where mali_belge_tur = p_tur and mali_belge_id = p_belge
    and durum = 'bekleyen') order by id for update;
  perform set_config('stk2.s3_yaz', '1', true);
  update public.stk2_s3_bag set durum = 'cozuldu', cozulme_zamani = now(), cozulme_nedeni = p_neden
   where mali_belge_tur = p_tur and mali_belge_id = p_belge and durum = 'bekleyen';
  get diagnostics v_n = row_count;
  perform set_config('stk2.s3_yaz', '', true);
  return v_n;
end $$;

-- Stok fişinin satırlarına bağlı BEKLEYEN bağları çözer — fişin geri alınmasıyla AYNI işlemde çağrılır (kabul geri alınacaksa bekleyen
-- alış faturası payı serbest kalır, fatura yeniden incelemeye düşer). Kesin bağ varsa çözmez: o fiş sıradan geri alınamaz (M2501).
-- Döner: [{mali_belge_tur, mali_belge_id, satir_sayisi}] — yazıcı bu belgeleri "yeniden incele" durumuna alır (akış dilim 8).
create function public.stk2_s3_bekleyen_coz_fis(p_fis_id text, p_neden text) returns jsonb
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  v_sonuc jsonb;
begin
  perform public.stk2_kapi();
  if btrim(coalesce(p_neden, '')) = '' then raise exception 'Çözme nedeni zorunlu' using errcode = 'M2500'; end if;
  perform 1 from public.stk2_hareket where fis_id = p_fis_id order by id for update;
  if exists (select 1 from public.stk2_s3_bag b join public.stk2_hareket h on h.id = b.stok_hareket_id
             where h.fis_id = p_fis_id and b.durum = 'kesin') then
    raise exception 'Fişin satırlarında kesin fatura bağı var: sıradan geri alınamaz (iade + düzeltme belgesi) — hiçbir bağ çözülmedi'
      using errcode = 'M2501';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('mali_belge_tur', t, 'mali_belge_id', b, 'satir_sayisi', n) order by t, b), '[]'::jsonb) into v_sonuc
    from (select b.mali_belge_tur t, b.mali_belge_id b, count(*)::int n from public.stk2_s3_bag b join public.stk2_hareket h on h.id = b.stok_hareket_id
           where h.fis_id = p_fis_id and b.durum = 'bekleyen' group by 1, 2) q;
  perform set_config('stk2.s3_yaz', '1', true);
  update public.stk2_s3_bag b set durum = 'cozuldu', cozulme_zamani = now(), cozulme_nedeni = p_neden
    from public.stk2_hareket h where h.id = b.stok_hareket_id and h.fis_id = p_fis_id and b.durum = 'bekleyen';
  perform set_config('stk2.s3_yaz', '', true);
  return v_sonuc;
end $$;

-- ───────────────────────────── 5. KAYNAĞA BAĞLI İADE ─────────────────────────────
-- Yük: {satirlar: [{kaynak_hareket_id, iade_hareket_id, miktar}]}. İade satırı AYNI işlemde yazılmış giriş (GİR) satırı, kaynak önceki işlemde
-- kesinleşmiş sevk (ÇIK) satırı; aynı varyant; iade ≤ faturalanmamış kalan. Faturalanmış miktar ve mali kayıt değişmez.
create function public.stk2_s3_iade_bagla(p jsonb) returns jsonb
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  s jsonb;
  k record;
  i record;
  v_k bigint;
  v_i bigint;
  v_m numeric;
  v_kalan numeric;
  v_iade_kalan numeric;
  v_id bigint;
  v_ids bigint[] := '{}';
begin
  perform public.stk2_kapi();
  if p is null or jsonb_typeof(p) <> 'object' or (select count(*) from jsonb_object_keys(p) x where x <> 'satirlar') > 0
     or jsonb_typeof(p -> 'satirlar') is distinct from 'array' or jsonb_array_length(p -> 'satirlar') = 0 then
    raise exception 'İade bağı yükü {satirlar:[…]} olmalı' using errcode = 'M2510';
  end if;
  perform 1 from public.stk2_hareket where id in (select (x ->> 'kaynak_hareket_id')::bigint from jsonb_array_elements(p -> 'satirlar') x
    union select (x ->> 'iade_hareket_id')::bigint from jsonb_array_elements(p -> 'satirlar') x) order by id for update;
  perform set_config('stk2.s3_yaz', '1', true);
  for s in select x from jsonb_array_elements(p -> 'satirlar') x order by (x ->> 'kaynak_hareket_id')::bigint loop
    begin
      v_k := (s ->> 'kaynak_hareket_id')::bigint; v_i := (s ->> 'iade_hareket_id')::bigint; v_m := (s ->> 'miktar')::numeric;
    exception when others then raise exception 'İade bağı satırında sayı alanları geçersiz' using errcode = 'M2510';
    end;
    if v_k is null or v_i is null or v_m is null or v_m <= 0 then
      raise exception 'İade bağında kaynak satır, iade satırı ve pozitif miktar zorunlu' using errcode = 'M2510';
    end if;
    select h.id, h.miktar, h.iptal, h.varyant_id, f.no fis_no, f.tur, f.iptal fis_iptal, f.olusturma into k
      from public.stk2_hareket h join public.stk2_fis f on f.id = h.fis_id where h.id = v_k;
    if not found or k.iptal or k.fis_iptal or k.tur <> 'CIK' or k.miktar >= 0 or k.olusturma = now() then
      raise exception 'Kaynak satır % önceki bir işlemde kesinleşmiş, geri alınmamış sevk (çıkış) satırı olmalı', v_k using errcode = 'M2510';
    end if;
    select h.id, h.miktar, h.iptal, h.varyant_id, f.no fis_no, f.tur, f.iptal fis_iptal, f.olusturma, f.olusturan into i
      from public.stk2_hareket h join public.stk2_fis f on f.id = h.fis_id where h.id = v_i;
    if not found or i.iptal or i.fis_iptal or i.tur <> 'GIR' or i.miktar <= 0 or i.olusturma <> now() then
      raise exception 'İade satırı % bu işlemde yazılan giriş satırı olmalı', v_i using errcode = 'M2510';
    end if;
    if i.olusturan is distinct from auth.uid() then
      raise exception 'İade fişi % başka kullanıcının işlemi — iade bağı kurulamaz', i.fis_no using errcode = 'M2510';
    end if;
    if i.varyant_id <> k.varyant_id then
      raise exception 'İade satırı kaynak sevk satırıyla aynı ürün / varyantta olmalı' using errcode = 'M2510';
    end if;
    v_iade_kalan := i.miktar - coalesce((select sum(miktar) from public.stk2_s3_iade_bag where iade_hareket_id = v_i and not cozuldu), 0);
    if v_m > v_iade_kalan then
      raise exception 'İade satırı % için bağlanabilir kalan % — istenen %', v_i, trim_scale(v_iade_kalan), trim_scale(v_m) using errcode = 'M2510';
    end if;
    v_kalan := public.stk2_s3_kalan(v_k);
    if v_m > v_kalan then
      raise exception 'Sevk satırı % (fiş %) faturalanmamış ve iade edilmemiş kalan % — istenen %: faturalanmış miktar bu yolla iade edilemez (iade faturası + düzeltme gerekir) — kayıt yapılmadı',
        v_k, k.fis_no, trim_scale(v_kalan), trim_scale(v_m) using errcode = 'M2511';
    end if;
    insert into public.stk2_s3_iade_bag (kaynak_hareket_id, iade_hareket_id, miktar, olusturan) values (v_k, v_i, v_m, auth.uid()) returning id into v_id;
    v_ids := v_ids || v_id;
  end loop;
  perform set_config('stk2.s3_yaz', '', true);
  return jsonb_build_object('iade_bag_ids', to_jsonb(v_ids));
end $$;

-- ───────────────────────────── 6. GERİ ALMA KORUMASI ─────────────────────────────
-- Bütün geri alma yolları (stk2_geri_al, stk2_uretim_geri_al, …) satırı iptal eder → koruma tek yerde, satır güncellemesinde.
create function public.stk2_s3_hareket_koru() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_fis text;
begin
  if old.iptal or not new.iptal then return new; end if;
  select no into v_fis from public.stk2_fis where id = old.fis_id;
  if exists (select 1 from public.stk2_s3_bag where stok_hareket_id = old.id and durum = 'kesin') then
    raise exception 'Fiş % satırı kesin faturaya bağlı (kısmen ya da tamamen faturalanmış): sıradan geri alınamaz — fiziksel dönüş kaynağa bağlı iade belgesiyle, mali düzeltme ayrı belgeyle yapılır',
      v_fis using errcode = 'M2501';
  end if;
  if exists (select 1 from public.stk2_s3_bag where stok_hareket_id = old.id and durum = 'bekleyen') then
    raise exception 'Fiş % satırı onay bekleyen faturaya bağlı: bekleyen bağ aynı işlemde çözülmeden (fatura yeniden incelemeye düşer) geri alınamaz',
      v_fis using errcode = 'M2502';
  end if;
  if exists (select 1 from public.stk2_s3_iade_bag where kaynak_hareket_id = old.id and not cozuldu) then
    raise exception 'Fiş % satırının kaynağa bağlı iadesi yazılmış: sevk sıradan geri alınamaz', v_fis using errcode = 'M2503';
  end if;
  if exists (select 1 from public.stk2_s3_iade_bag where iade_hareket_id = old.id and not cozuldu) then
    perform set_config('stk2.s3_yaz', '1', true);
    update public.stk2_s3_iade_bag set cozuldu = true, cozulme_zamani = now() where iade_hareket_id = old.id and not cozuldu;
    perform set_config('stk2.s3_yaz', '', true);
  end if;
  return new;
end $$;
create trigger stk2_s3_hareket_koru before update on public.stk2_hareket for each row execute function public.stk2_s3_hareket_koru();

-- ───────────────────────────── 7. MB-7 DENETİMİ ─────────────────────────────
create view public.stk2_s3_denetim_v as
  select 'etkin bağ geri alınmış satırda' kod, count(*)::int sayi from public.stk2_s3_bag b join public.stk2_hareket h on h.id = b.stok_hareket_id
   where b.durum <> 'cozuldu' and h.iptal
  union all
  select 'birlikte bağın grubu stok fişinin grubu değil', count(*)::int from public.stk2_s3_bag b join public.stk2_hareket h on h.id = b.stok_hareket_id
   join public.stk2_fis f on f.id = h.fis_id where b.bag_turu = 'birlikte' and f.islem_grubu is distinct from b.islem_grubu
  union all
  select 'birlikte bağ fişle aynı işlemde yazılmamış', count(*)::int from public.stk2_s3_bag b join public.stk2_hareket h on h.id = b.stok_hareket_id
   join public.stk2_fis f on f.id = h.fis_id where b.bag_turu = 'birlikte' and b.olusturma <> f.olusturma
  union all
  select 'sonradan bağ fişle aynı işlemde yazılmış', count(*)::int from public.stk2_s3_bag b join public.stk2_hareket h on h.id = b.stok_hareket_id
   join public.stk2_fis f on f.id = h.fis_id where b.bag_turu = 'sonradan' and b.olusturma = f.olusturma
  union all
  select 'bağ yönü belge türüne uymuyor', count(*)::int from public.stk2_s3_bag b join public.stk2_hareket h on h.id = b.stok_hareket_id
   where (b.mali_belge_tur = 'satis_faturasi' and h.miktar >= 0) or (b.mali_belge_tur = 'alis_faturasi' and h.miktar <= 0)
  union all
  select 'satırda faturalanan + iade > miktar', count(*)::int from public.stk2_hareket h
   where exists (select 1 from public.stk2_s3_bag b where b.stok_hareket_id = h.id) and public.stk2_s3_kalan(h.id) < 0
  union all
  select 'iade satırında bağlanan > miktar', count(*)::int from (select i.iade_hareket_id, sum(i.miktar) m from public.stk2_s3_iade_bag i
   where not i.cozuldu group by 1) q join public.stk2_hareket h on h.id = q.iade_hareket_id where q.m > h.miktar
  union all
  select 'etkin iade bağı geri alınmış kaynakta / iade satırında', count(*)::int from public.stk2_s3_iade_bag i
   join public.stk2_hareket k on k.id = i.kaynak_hareket_id join public.stk2_hareket r on r.id = i.iade_hareket_id
   where not i.cozuldu and (k.iptal or r.iptal)
  union all
  select 'iade bağı varyant uyuşmazlığı', count(*)::int from public.stk2_s3_iade_bag i
   join public.stk2_hareket k on k.id = i.kaynak_hareket_id join public.stk2_hareket r on r.id = i.iade_hareket_id where k.varyant_id <> r.varyant_id;

-- ───────────────────────────── 8. ERİŞİM ─────────────────────────────
-- Hiçbir uygulama rolüne açılmaz: tablolar, görünüm ve bütün stk2_s3_ işlevleri iç kullanımdır (A5 / dilim 8 yazıcıları çağırır).
do $$
declare
  t text;
  r text;
  roller text[];
begin
  select coalesce(array_agg(rolname order by rolname), '{}') into roller from pg_roles where rolname in ('anon', 'authenticated', 'service_role');
  foreach t in array array['stk2_s3_bag', 'stk2_s3_iade_bag', 'stk2_s3_grup_istek'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public', t);
    foreach r in array roller loop execute format('revoke all on public.%I from %I', t, r); end loop;
  end loop;
  revoke all on public.stk2_s3_denetim_v from public;
  foreach r in array roller loop execute format('revoke all on public.stk2_s3_denetim_v from %I', r); end loop;
  for t in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname like 'stk2\_s3\_%' loop
    execute format('revoke all on function %s from public', t);
    foreach r in array roller loop execute format('revoke all on function %s from %I', t, r); end loop;
  end loop;
end $$;

commit;
