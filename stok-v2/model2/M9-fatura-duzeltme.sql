-- M9 — E-1: KESİN FATURANIN MALİ DÜZELTMESİ VE FİZİKSEL İADESİ (YALNIZ YEREL). Canlıya / deneme projesine kurulmaz.
-- Kapsam ve kararlar: stok-v2/tasarim/244-E1-FATURA-DUZELTME-KAPSAMI.md (wplan). Hata kodları M2830–M2849. Önkoşul: M8 kurulu.
-- Dosya tek işlemdir. Geri alma: M9-fatura-duzeltme-geri-al.sql (düzeltme / iade kaydı varsa DURUR — veri silinmez).
--
-- UYGULAMA İÇİ MALİ BELGEDİR. Resmî e-fatura / e-arşiv iade ya da iptal entegrasyonu DEĞİLDİR; hiçbir dış servise veri gönderilmez.
--
-- ANA İLKE (M4-4 hakediş düzeltmesiyle aynı; 235 §2): kesin fatura başlığı / satırları / para fişi / cari satırı HİÇ değişmez, silinmez.
-- Düzeltme her zaman YENİ, kaynak faturaya bağlı belgedir (stk2_fatura_duzeltme + satırları); kesinleşince kendi para fişini ve TEK ters cari
-- satırını yazar (satış düzeltmesi → Alacak, alış düzeltmesi → Borç). Ödeme kayıtlarına dokunulmaz; ödeme eşleştirmesi YOK.
--
-- NET HESAP (kaynak fatura satırı başına; stk2_m9_net): kaynak (miktar M, matrah T, KDV K, birim fiyat p, katsayı k, oran r) + o satıra
-- bağlı KESİN düzeltme satırları: net_miktar = M − Σ miktar; net_matrah = T − Σ matrah; net_kdv = K − Σ kdv; geçerli fiyat = son kesin
-- fiyat düzeltmesinin yeni birim fiyatı (yoksa p). KALAN ESASLI hesap (seçim; yuvarlama kayması birikmez, tam düzeltme kuruşu kuruşuna ters yazar):
--   * miktar q (0 < q ≤ net_miktar): yeni kalan matrah = min(net_matrah, round((net_miktar − q) × g / k, 2)); düzeltme matrahı = net_matrah − yeni kalan.
--   * fiyat v (net_miktar > 0, 0 ≤ v < g): yeni kalan matrah = round(net_miktar × v / k, 2); düzeltme matrahı = net_matrah − yeni kalan (> 0 olmalı).
--     Miktar değişmez; yalnız indirim (fiyat artışı ek fatura işidir — kapsam dışı).
--   * KDV: yeni kalan KDV = round(yeni kalan matrah × r / 100, 2) (en çok net_kdv); düzeltme KDV'si = net_kdv − yeni kalan KDV.
--   * Tam düzeltme ('tam'): her satırda q = net_miktar → net 0 / 0 / 0. Faturanın bütün satırları sıfırlanınca TRY karşılığı = kaynak
--     toplam_try − önceki kesin düzeltmelerin TRY karşılıkları (kalan); öteki durumda round(toplam × kaynak kur, 2).
--   Fiyat, KDV oranı, katsayı, para birimi, kur, kur tarihi ve defter KAYNAK FATURADAN (satırda sabitlenmiş değerler) alınır; kalem / ürün
--   bugünkü değerleri OKUNMAZ. Düzeltmenin kendi belge tarihi ayrıca saklanır (cari satırının tarihi = belge tarihi).
--   Hazırlamada hesaplanıp satıra yazılır; onayda kilit altında YENİDEN hesaplanır, farklıysa M2832 (bayat — araya başka düzeltme girdi):
--   aynı satıra hazırlanmış iki düzeltmeden yalnız biri kesinleşir, aynı miktar / bedel iki kez ters yazılamaz.
--
-- YENİDEN FATURALAMA KURALI: mali düzeltme bağ defterine (stk2_s3_bag) DOKUNMAZ → irsaliye / mal kabul satırının faturalanabilir kalanı
-- DEĞİŞMEZ (miktar kendiliğinden yeniden faturalanabilir olmaz). Fiziksel iade de bağ defterine yazılmaz (ayrı tablo) ve sevk edilen
-- miktarı azaltmaz → kalem yeniden sevk edilebilir olmaz. Aynı mal yeniden satılacak / alınacaksa açık yol: kalem miktarı artırılır (mevcut
-- yol, M2521 iletisi), yeni sevk / mal kabul + yeni fatura kesilir.
--
-- FİZİKSEL İADE (stk2_fatura_iade): mali düzeltmeden AYRI işlem. Satış faturası satırı → depoya GİRİŞ (GIR) fişi; alış faturası satırı →
-- depodan ÇIKIŞ (CIK) fişi. Kaynak fatura satırına bağlı; Σ iade ≤ fatura satırı miktarı. Yalnız mali düzeltme stok YAZMAZ.
-- Birlikte seçilirse (düzeltme.fiziksel_iade): düzeltmenin miktar satırları kadar iade, düzeltme ONAYINDA aynı işlemde yazılır; biri
-- reddedilirse hiçbiri kalmaz. Alış iadesi ayrılmış (tahsisli) malı düşmez (M2838). İade fişi sıradan geri alınabilir: bağ çözülür,
-- mali düzeltme değişmez (ayrı işlemler).
--
-- YETKİLER (yeni izin ailesi YOK; mevcutlar):
--   hazırla : satış → fatura.satis; alış → fatura.alis. + kaynak satırların siparişlerinin fiyatını görme (M7b2 mg_siparis_fiyat_gorur).
--   onayla  : satış → fatura.satis; alış → fatura.alis_onay. + fiyat görme. Birlikte iade varsa + stok.sevk (satış) / stok.mal_kabul (alış).
--             Hazırlayan onay yetkisi varsa kendi düzeltmesini onaylar (iz ayrı sütunlarda; görünümde hazirlayan_ayni).
--             Cari satırı yazma koşulu (b2_fis_tur_yetki: muhasebe / fişler / cari [/ sipariş] kaydetme) DEĞİŞMEDİ — düzeltme de geçer.
--   iptal   : yalnız BEKLEYEN düzeltme; hazırlama ya da onay yetkisi + neden.
--   ayrı fiziksel iade: satış → stok.sevk; alış → stok.mal_kabul (tutar görmez, tutar döndürmez).
--   okuma   : stk2_m8_okur (fatura okuma); tutarlar stk2_m8_tutar_gorur ile maskeli (M8 ile aynı).
-- KİLİT SIRASI: istek (danışma) → kapı (stk2_ayar paylaşımlı) → düzeltme satırı (onay / iptal) → KAYNAK FATURA satırı (FOR UPDATE; aynı
--   faturaya bütün düzeltme / iade işlemleri sıraya girer) → [iade: depo → ürün → bakiye] → numara sayacı → para fişi.

begin;

-- ───────────────────────────── ÖNKOŞUL ─────────────────────────────
do $$
declare
  ad text;
begin
  foreach ad in array array['stk2_fatura', 'stk2_fatura_satir', 'stk2_s3_bag', 'stk2_a3_b3a_yedek'] loop
    if to_regclass('public.' || ad) is null and ad <> 'stk2_a3_b3a_yedek' then
      raise exception 'M9 önkoşulu: % yok (M8 kurulu değil) — kurulum yapılmadı', ad;
    end if;
  end loop;
  foreach ad in array array['stk2_fatura_duzeltme', 'stk2_fatura_duzeltme_satir', 'stk2_fatura_iade', 'stk2_fatura_duzeltme_sayac', 'stk2_m9_yedek'] loop
    if to_regclass('public.' || ad) is not null then raise exception 'M9 önkoşulu: % zaten var — kurulum yapılmadı', ad; end if;
  end loop;
  if to_regprocedure('public.stk2_m8_tutar_gorur(text)') is null or to_regprocedure('public.stk2_m8_okur(text)') is null
     or to_regprocedure('public.stk2_a2_hareket(text,text,integer,text,text,text,numeric,text,numeric,numeric)') is null
     or to_regprocedure('public.stk2_a2_kilitler(text,boolean)') is null or to_regprocedure('public.stk2_pv_koru()') is null
     or to_regprocedure('public.stk2_pv_iade_denetle()') is null or to_regprocedure('public.fis_no_al(text)') is null then
    raise exception 'M9 önkoşulu: M8 / A2 / M4-5b işlevlerinden biri yok — kurulum yapılmadı';
  end if;
  if position('''sevk_fatura''' in (select pg_get_constraintdef(oid) from pg_constraint where conname = 'stk2_istek_islem_check')) = 0 then
    raise exception 'M9 önkoşulu: stk2_istek işlem denetimi M8 sürümünde değil — kurulum yapılmadı';
  end if;
end $$;

-- ───────────────────────────── 0. YEDEK (değiştirilen iki M4-5b gövdesi + istek denetimi; geri alma aynen geri yazar) ─────────────────────────────
create table public.stk2_m9_yedek (ad text primary key, tanim text not null);
insert into public.stk2_m9_yedek values
  ('stk2_pv_koru', pg_get_functiondef('public.stk2_pv_koru()'::regprocedure)),
  ('stk2_pv_iade_denetle', pg_get_functiondef('public.stk2_pv_iade_denetle()'::regprocedure)),
  ('stk2_istek_islem_check', (select pg_get_constraintdef(oid) from pg_constraint where conname = 'stk2_istek_islem_check'));
revoke all on public.stk2_m9_yedek from public;

do $$
declare
  v_def text;
begin
  execute 'alter table public.stk2_istek drop constraint stk2_istek_islem_check';
  v_def := (select tanim from public.stk2_m9_yedek where ad = 'stk2_istek_islem_check');
  v_def := replace(v_def, '''sevk_fatura''::text]', '''sevk_fatura''::text, ''fatura_duzeltme''::text, ''fatura_duzeltme_onay''::text, ''fatura_duzeltme_iptal''::text, ''fatura_iade''::text]');
  if position('fatura_duzeltme_onay' in v_def) = 0 then raise exception 'M9: istek denetimi genişletilemedi (beklenen metin yok)'; end if;
  execute 'alter table public.stk2_istek add constraint stk2_istek_islem_check ' || v_def;
end $$;

-- ───────────────────────────── 1. TABLOLAR ─────────────────────────────
create table public.stk2_fatura_duzeltme_sayac (
  seri text not null check (seri in ('SD', 'AD')),   -- satış / alış düzeltmesi İÇ numarası (e-belge numarası DEĞİL)
  yil int not null,
  son int not null check (son > 0),
  primary key (seri, yil)
);

create table public.stk2_fatura_duzeltme (
  id text primary key default 'fd-' || replace(gen_random_uuid()::text, '-', ''),
  no text not null unique,
  kaynak_fatura_id text not null references public.stk2_fatura (id),
  tur text not null check (tur in ('satis', 'alis')),
  kip text not null check (kip in ('tam', 'kismi')),
  durum text not null check (durum in ('bekleyen', 'kesin', 'iptal')),
  donem_id text not null,
  cari_id text not null references public.cariler (id),
  belge_tarihi date not null,                     -- düzeltmenin KENDİ tarihi (cari satırının tarihi)
  para_birimi text not null,                      -- kaynak faturadan (sabit)
  kur numeric not null check (kur > 0),
  kur_tarihi date not null,
  defter text not null,
  gerekce text not null check (btrim(gerekce) <> '' and length(gerekce) <= 500),
  fiziksel_iade boolean not null default false,   -- birlikte: miktar satırları kadar iade, onayla aynı işlemde
  matrah numeric not null check (matrah >= 0),
  kdv_tutari numeric not null check (kdv_tutari >= 0),
  toplam numeric not null check (toplam >= 0),
  toplam_try numeric not null check (toplam_try >= 0),
  stk_fis_id text,
  car_hareket_id text,
  iade_fis_id text,                               -- birlikte iadenin stok fişi (stk2_fis)
  istek text not null unique,
  olusturan uuid default auth.uid(),
  olusturan_eposta text,
  olusturma timestamptz not null default now(),
  onaylayan uuid,
  onaylayan_eposta text,
  onay_zamani timestamptz,
  onay_istek text unique,
  iptal_eden uuid,
  iptal_eden_eposta text,
  iptal_zamani timestamptz,
  iptal_nedeni text,
  check (toplam = matrah + kdv_tutari),
  check ((durum = 'kesin' and toplam > 0) = (stk_fis_id is not null)),
  check ((stk_fis_id is null) = (car_hareket_id is null)),
  check ((durum = 'kesin') = (onay_zamani is not null)),
  check ((durum = 'iptal') = (iptal_zamani is not null and btrim(coalesce(iptal_nedeni, '')) <> '')),
  check ((durum = 'kesin' and fiziksel_iade) = (iade_fis_id is not null))
);
create index stk2_fatura_duzeltme_kaynak on public.stk2_fatura_duzeltme (kaynak_fatura_id);
create unique index stk2_fatura_duzeltme_fis_tekil on public.stk2_fatura_duzeltme (stk_fis_id) where stk_fis_id is not null;

create table public.stk2_fatura_duzeltme_satir (
  id bigint generated always as identity primary key,
  duzeltme_id text not null references public.stk2_fatura_duzeltme (id),
  satir_no int not null check (satir_no > 0),
  kaynak_satir_no int not null,                   -- stk2_fatura_satir.satir_no (kaynak faturada)
  tur text not null check (tur in ('miktar', 'fiyat')),
  miktar numeric not null check (miktar >= 0),    -- ana birim; fiyat türünde 0
  yeni_birim_fiyat numeric check (yeni_birim_fiyat >= 0),
  birim_fiyat numeric not null,                   -- kaynak satırın sabit fiyatı (kopya)
  gecerli_fiyat_once numeric not null,            -- hazırlamadaki geçerli fiyat (son kesin fiyat düzeltmesi ya da kaynak)
  katsayi numeric not null check (katsayi > 0),
  kdv_orani numeric not null,
  net_miktar_once numeric not null,
  net_matrah_once numeric not null,
  net_kdv_once numeric not null,
  matrah numeric not null check (matrah >= 0),
  kdv_tutari numeric not null check (kdv_tutari >= 0),
  toplam numeric not null,
  iade_depo_id text,                              -- birlikte iade (miktar satırı)
  check (toplam = matrah + kdv_tutari),
  check ((tur = 'miktar') = (miktar > 0)),
  check ((tur = 'fiyat') = (yeni_birim_fiyat is not null)),
  check (iade_depo_id is null or tur = 'miktar'),
  check (miktar <= net_miktar_once and matrah <= net_matrah_once and kdv_tutari <= net_kdv_once),
  unique (duzeltme_id, satir_no),
  unique (duzeltme_id, kaynak_satir_no)
);

create table public.stk2_fatura_iade (
  id bigint generated always as identity primary key,
  kaynak_fatura_id text not null references public.stk2_fatura (id),
  kaynak_satir_no int not null,
  kaynak_hareket_id bigint not null references public.stk2_hareket (id),   -- faturanın irsaliye / mal kabul satırı
  iade_hareket_id bigint not null references public.stk2_hareket (id),     -- iade GIR (satış) / CIK (alış) satırı
  iade_fis_id text not null references public.stk2_fis (id),
  miktar numeric not null check (miktar > 0),
  duzeltme_id text references public.stk2_fatura_duzeltme (id),            -- birlikte ise
  istek text not null,
  olusturan uuid default auth.uid(),
  olusturan_eposta text,
  olusturma timestamptz not null default now(),
  cozuldu boolean not null default false,          -- iade fişi geri alındı
  cozulme_zamani timestamptz,
  check (cozuldu = (cozulme_zamani is not null))
);
create index stk2_fatura_iade_kaynak on public.stk2_fatura_iade (kaynak_fatura_id, kaynak_satir_no) where not cozuldu;
create unique index stk2_fatura_iade_hareket on public.stk2_fatura_iade (iade_hareket_id);

-- Tablolara yalnız M9 işlevleri (işlem içi işaret stk2.m9) yazar; satır asla değişmez / silinmez; başlıkta yalnız durum geçişi alanları,
-- iade bağında yalnız çözülme değişir.
create function public.stk2_m9_tablo_koru() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if tg_op = 'DELETE' then raise exception 'Fatura düzeltme / iade kaydı silinmez (%)', tg_table_name using errcode = 'M2840'; end if;
  if coalesce(current_setting('stk2.m9', true), '') <> '1' then
    raise exception 'Fatura düzeltme tabloları yalnız düzeltme işlevleriyle yazılır (%) — kayıt yapılmadı', tg_table_name using errcode = 'M2840';
  end if;
  if tg_op = 'UPDATE' then
    if tg_table_name = 'stk2_fatura_duzeltme' then
      if old.durum <> 'bekleyen'
         or (to_jsonb(new) - array['durum', 'stk_fis_id', 'car_hareket_id', 'iade_fis_id', 'onaylayan', 'onaylayan_eposta', 'onay_zamani', 'onay_istek',
                                   'iptal_eden', 'iptal_eden_eposta', 'iptal_zamani', 'iptal_nedeni'])
            is distinct from (to_jsonb(old) - array['durum', 'stk_fis_id', 'car_hareket_id', 'iade_fis_id', 'onaylayan', 'onaylayan_eposta', 'onay_zamani',
                                   'onay_istek', 'iptal_eden', 'iptal_eden_eposta', 'iptal_zamani', 'iptal_nedeni']) then
        raise exception 'Düzeltme % değiştirilemez: yalnız bekleyen düzeltme onaylanır ya da iptal edilir', old.no using errcode = 'M2840';
      end if;
    elsif tg_table_name = 'stk2_fatura_iade' then
      if old.cozuldu or not new.cozuldu or (to_jsonb(new) - 'cozuldu' - 'cozulme_zamani') is distinct from (to_jsonb(old) - 'cozuldu' - 'cozulme_zamani') then
        raise exception 'İade bağı değiştirilemez (yalnız iade fişi geri alınınca çözülür)' using errcode = 'M2840';
      end if;
    elsif tg_table_name <> 'stk2_fatura_duzeltme_sayac' then
      raise exception 'Düzeltme satırı değişmez (miktar / fiyat / tutar sabittir)' using errcode = 'M2840';
    end if;
  end if;
  return new;
end $$;
create trigger stk2_m9_tablo_koru before insert or update or delete on public.stk2_fatura_duzeltme for each row execute function public.stk2_m9_tablo_koru();
create trigger stk2_m9_tablo_koru before insert or update or delete on public.stk2_fatura_duzeltme_satir for each row execute function public.stk2_m9_tablo_koru();
create trigger stk2_m9_tablo_koru before insert or update or delete on public.stk2_fatura_iade for each row execute function public.stk2_m9_tablo_koru();
create trigger stk2_m9_tablo_koru before insert or update or delete on public.stk2_fatura_duzeltme_sayac for each row execute function public.stk2_m9_tablo_koru();

-- Düzeltmenin para fişi ve cari satırı da kesin faturanınki gibi hiçbir yoldan değişmez / iptal edilmez; düzeltme işaretli fiş / cari satırı
-- yalnız M9 işleviyle doğar.
create function public.stk2_m9_fis_koru() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if tg_table_name = 'stk_fis' then
    if tg_op <> 'INSERT' and exists (select 1 from public.stk2_fatura_duzeltme d where d.stk_fis_id = old.id) then
      raise exception 'Fiş % bir fatura düzeltmesinin mali kaydı: değiştirilemez / iptal edilemez — kayıt yapılmadı', old.id using errcode = 'M2840';
    end if;
    if tg_op <> 'DELETE' and (coalesce(new.istek, '') like 'fatura-duzeltme:%' or new.kaynak = 'fatura_duzeltme')
       and coalesce(current_setting('stk2.m9', true), '') <> '1' then
      raise exception 'Fatura düzeltme fişi yalnız düzeltme işleviyle yazılır — kayıt yapılmadı' using errcode = 'M2840';
    end if;
    return case when tg_op = 'DELETE' then old else new end;
  end if;
  if tg_op <> 'INSERT' and exists (select 1 from public.stk2_fatura_duzeltme d where d.car_hareket_id = old.id or d.stk_fis_id = old.fis_id) then
    raise exception 'Cari satırı % bir fatura düzeltmesinin mali kaydı: değiştirilemez / iptal edilemez — kayıt yapılmadı', old.id using errcode = 'M2840';
  end if;
  if tg_op <> 'DELETE' and coalesce(current_setting('stk2.m9', true), '') <> '1'
     and ((new.ek ? 'faturaDuzeltmeId') or exists (select 1 from public.stk_fis f where f.id = new.fis_id and coalesce(f.istek, '') like 'fatura-duzeltme:%')) then
    raise exception 'Fatura düzeltme cari satırı yalnız düzeltme işleviyle yazılır — kayıt yapılmadı' using errcode = 'M2840';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
create trigger a3_stk2_m9_fis_koru before insert or update or delete on public.stk_fis for each row execute function public.stk2_m9_fis_koru();
create trigger a3_stk2_m9_fis_koru before insert or update or delete on public.car_hareket for each row execute function public.stk2_m9_fis_koru();

-- İade fişi geri alınırsa (stk2_geri_al) iade bağı çözülür; mali düzeltme değişmez. Kaynak irsaliye / mal kabul satırı zaten kesin faturaya
-- bağlı olduğu için sıradan geri alınamaz (M4-5 M2501).
create function public.stk2_m9_hareket_koru() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if old.iptal or not new.iptal then return new; end if;
  if exists (select 1 from public.stk2_fatura_iade where iade_hareket_id = old.id and not cozuldu) then
    perform set_config('stk2.m9', '1', true);
    update public.stk2_fatura_iade set cozuldu = true, cozulme_zamani = now() where iade_hareket_id = old.id and not cozuldu;
    perform set_config('stk2.m9', '', true);
  end if;
  return new;
end $$;
create trigger stk2_m9_hareket_koru before update on public.stk2_hareket for each row execute function public.stk2_m9_hareket_koru();

-- Pasif varyant (M4-5b): kaynağa bağlı iade serbesttir — faturalı iade de kaynağa bağlıdır. İki gövdeye birer satır eklenir (yedekten
-- üretilir; çapa metni tam bir kez bulunmazsa kurulum durur). pv_koru: yalnız M9 iade yazımı sırasında (stk2.m9_iade) stok satırı geçer;
-- pv_iade_denetle: pasif varyanta GİRİŞ, kaynak sevk iade bağı + FATURA iade bağı toplamı satır miktarına eşitse geçer.
do $$
declare
  v text;
  a text;
begin
  v := (select tanim from public.stk2_m9_yedek where ad = 'stk2_pv_koru');
  a := 'if not found or v_aktif then return new; end if;';
  if (length(v) - length(replace(v, a, ''))) / length(a) <> 1 then raise exception 'M9: stk2_pv_koru çapası bulunamadı — kurulum yapılmadı'; end if;
  execute replace(v, a, a || E'\n  -- M9: kaynak fatura satırına bağlı iade (stk2_fatura_iade) yazımı — kaynağa bağlı iade serbesttir.\n'
    || E'  if tg_table_name = ''stk2_hareket'' and coalesce(current_setting(''stk2.m9_iade'', true), '''') = ''1'' then return new; end if;');
  v := (select tanim from public.stk2_m9_yedek where ad = 'stk2_pv_iade_denetle');
  a := 'where b.iade_hareket_id = h.id and not b.cozuldu and not k.iptal and k.varyant_id = h.varyant_id;';
  if (length(v) - length(replace(v, a, ''))) / length(a) <> 1 then raise exception 'M9: stk2_pv_iade_denetle çapası bulunamadı — kurulum yapılmadı'; end if;
  execute replace(v, a, a || E'\n  -- M9: kaynak fatura satırına bağlı iade.\n'
    || E'  v_bag := v_bag + coalesce((select sum(fi.miktar) from public.stk2_fatura_iade fi join public.stk2_hareket k2 on k2.id = fi.kaynak_hareket_id\n'
    || E'    where fi.iade_hareket_id = h.id and not fi.cozuldu and k2.varyant_id = h.varyant_id), 0);');
end $$;

-- ───────────────────────────── 2. HESAP ─────────────────────────────
-- Kaynak fatura satırlarının net durumu (yalnız KESİN düzeltmeler ve çözülmemiş iadeler sayılır).
create function public.stk2_m9_net(p_fatura text)
  returns table (satir_no int, stok_hareket_id bigint, siparis_id text, urun_id text, varyant_id text, depo_id text, kaynak_miktar numeric,
    kaynak_matrah numeric, kaynak_kdv numeric, birim_fiyat numeric, katsayi numeric, kdv_orani numeric, net_miktar numeric, net_matrah numeric,
    net_kdv numeric, gecerli_fiyat numeric, iade_edilen numeric)
language sql stable security definer set search_path = public, pg_temp as $$
  select s.satir_no, s.stok_hareket_id, s.siparis_id, s.urun_id, s.varyant_id, h.depo_id, s.miktar, s.matrah, s.kdv_tutari, s.birim_fiyat, s.katsayi,
    s.kdv_orani, s.miktar - coalesce(d.m, 0), s.matrah - coalesce(d.mt, 0), s.kdv_tutari - coalesce(d.k, 0),
    coalesce((select ds.yeni_birim_fiyat from public.stk2_fatura_duzeltme_satir ds join public.stk2_fatura_duzeltme dz on dz.id = ds.duzeltme_id
               where dz.kaynak_fatura_id = s.fatura_id and dz.durum = 'kesin' and ds.kaynak_satir_no = s.satir_no and ds.tur = 'fiyat'
               order by dz.onay_zamani desc, ds.id desc limit 1), s.birim_fiyat),
    coalesce((select sum(i.miktar) from public.stk2_fatura_iade i where i.kaynak_fatura_id = s.fatura_id and i.kaynak_satir_no = s.satir_no and not i.cozuldu), 0)
  from public.stk2_fatura_satir s join public.stk2_hareket h on h.id = s.stok_hareket_id
  left join lateral (select sum(ds.miktar) m, sum(ds.matrah) mt, sum(ds.kdv_tutari) k
                       from public.stk2_fatura_duzeltme_satir ds join public.stk2_fatura_duzeltme dz on dz.id = ds.duzeltme_id
                      where dz.kaynak_fatura_id = s.fatura_id and dz.durum = 'kesin' and ds.kaynak_satir_no = s.satir_no) d on true
  where s.fatura_id = p_fatura
$$;

-- Cari bakiyesi (yalnız GÖSTERİM; düzeltmenin tutarı / yönü / kesinleşmesi bakiyeden bağımsız). M4-4 stk2_a4d_bakiye kuralı (istemcinin
-- cariBakiyeleri: Σ Borç − Σ Alacak, iptal hariç, defter bakışı, Resmi'de resmiTutar), para birimi başına; kur çevrimi YOK.
-- Kaynak defterin bakışları: Genel → [Genel]; Resmi → [Resmi]; Muhasebe → [Genel, Resmi]. 'sonra' = once + etki (yalnız faturanın para
-- biriminde); öteki para birimlerindeki bakiye 'diger' altında ayrı (toplanmaz).
create function public.stk2_m9_bakiye(p_cari text, p_defter text, p_pb text, p_etki numeric) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_agg(x order by o) from (
    select v.o, (
      with r as (
        select c.yon, (v.b = 'Resmi' and nullif(c.ek ->> 'resmiPB', '') is not null and coalesce(jsonb_typeof(c.ek -> 'resmiTutar'), 'null') <> 'null') resmi,
               c.tutar, coalesce(nullif(c.para_birimi, ''), 'TRY') pb, c.ek
          from public.car_hareket c
         where c.cari_id = p_cari and not coalesce(c.iptal, false) and coalesce(nullif(c.defter, ''), 'Genel') in (v.b, 'Muhasebe')
      ), t as (
        select case when resmi then (case when jsonb_typeof(ek -> 'resmiTutar') = 'number' then (ek ->> 'resmiTutar')::numeric end) else tutar end tutar,
               case when resmi then ek ->> 'resmiPB' else pb end pb, yon, resmi and jsonb_typeof(ek -> 'resmiTutar') <> 'number' okunamaz
          from r
      ), pbs as (select pb, round(sum(case when yon = 'Borç' then tutar else -tutar end), 6) b from t where not okunamaz group by pb)
      select case when exists (select 1 from t where okunamaz) then
          jsonb_build_object('bakis', v.b, 'durum', 'hesaplanamiyor', 'neden', 'Resmi tutarı sayı olarak okunamayan Muhasebe kaydı var')
        else jsonb_build_object('bakis', v.b, 'durum', 'hesaplandi', 'para_birimi', p_pb,
          'once', trim_scale(coalesce((select b from pbs where pb = p_pb), 0)),
          'sonra', trim_scale(coalesce((select b from pbs where pb = p_pb), 0) + p_etki),
          'diger', coalesce((select jsonb_object_agg(pb, trim_scale(b)) from pbs where pb <> p_pb and b <> 0), '{}'::jsonb)) end) x
    from (values ('Genel', 1), ('Resmi', 2)) v (b, o) where p_defter = v.b or p_defter = 'Muhasebe') y
$$;

-- Düzeltme hesabı. f: kilitli kaynak fatura. p: {kip, satirlar?, fiziksel_iade?, iade_depo_id?} (önizleme / hazırlama / onay yeniden hesap).
-- Döner: {satirlar: [...], matrah, kdv_tutari, toplam, toplam_try, tam_ters: bool}. Hata iletilerine TUTAR yazılmaz.
create function public.stk2_m9_hesap(f public.stk2_fatura, p jsonb) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_kip text := p ->> 'kip';
  v_iade boolean;
  s jsonb;
  n record;
  v_i int := 0;
  v_no int;
  v_q numeric;
  v_v numeric;
  v_tur text;
  v_depo text;
  v_anahtar text;
  v_gorulen int[] := '{}';
  v_istek jsonb := '[]'::jsonb;
  v_kalan_m numeric;
  v_kalan_k numeric;
  v_dm numeric;
  v_dk numeric;
  v_sat jsonb := '[]'::jsonb;
  v_matrah numeric := 0;
  v_kdv numeric := 0;
  v_siparisler text[] := '{}';
  v_iade_say int := 0;
  v_net_kalan numeric;
  v_try numeric;
begin
  if jsonb_typeof(coalesce(p -> 'fiziksel_iade', 'false'::jsonb)) <> 'boolean' then
    raise exception 'fiziksel_iade true / false olmalı' using errcode = 'M2830';
  end if;
  v_iade := coalesce((p ->> 'fiziksel_iade')::boolean, false);
  if p ? 'iade_depo_id' and (not v_iade or v_kip <> 'tam') then
    raise exception 'iade_depo_id yalnız tam düzeltmede, fiziksel iade seçiliyken verilir' using errcode = 'M2831';
  end if;
  if v_kip = 'tam' then
    if p ? 'satirlar' then raise exception 'Tam düzeltmede satır gönderilmez (bütün net kalan ters yazılır)' using errcode = 'M2830'; end if;
    for n in select * from public.stk2_m9_net(f.id) x where x.net_miktar > 0 order by x.satir_no loop
      -- Parantez ŞART: `dizi || nesne || '{}'` soldan birleşir ve boş nesneyi diziye AYRI satır olarak ekler.
      v_istek := v_istek || (jsonb_build_object('satir_no', n.satir_no, 'miktar', n.net_miktar)
        || case when v_iade and nullif(p ->> 'iade_depo_id', '') is not null then jsonb_build_object('iade_depo_id', p ->> 'iade_depo_id') else '{}'::jsonb end);
    end loop;
    if jsonb_array_length(v_istek) = 0 then
      raise exception 'Fatura % zaten tamamen düzeltilmiş (net miktar kalmadı) — düzeltme yazılmadı', f.no using errcode = 'M2833';
    end if;
  elsif v_kip = 'kismi' then
    if jsonb_typeof(p -> 'satirlar') is distinct from 'array' or jsonb_array_length(p -> 'satirlar') = 0 or jsonb_array_length(p -> 'satirlar') > 500 then
      raise exception 'Kısmi düzeltmede 1–500 satır olmalı' using errcode = 'M2830';
    end if;
    v_istek := p -> 'satirlar';
  else
    raise exception 'kip tam ya da kismi olmalı' using errcode = 'M2830';
  end if;

  for s in select x from jsonb_array_elements(v_istek) x loop
    v_i := v_i + 1;
    if jsonb_typeof(s) <> 'object' then raise exception 'Satır % nesne olmalı', v_i using errcode = 'M2830'; end if;
    select string_agg(k, ', ' order by k) into v_anahtar from jsonb_object_keys(s) k where k not in ('satir_no', 'miktar', 'yeni_birim_fiyat', 'iade_depo_id');
    if v_anahtar is not null then
      raise exception 'Satır %: tanınmayan alan % — istek reddedildi (tutar / KDV / fiyat kaynağı gönderilmez; sunucu kaynak faturadan hesaplar)', v_i, v_anahtar
        using errcode = 'M2831';
    end if;
    if (s ? 'miktar') = (s ? 'yeni_birim_fiyat') then
      raise exception 'Satır %: ya miktar (iade / eksik miktar) ya yeni_birim_fiyat (fiyat indirimi) verilir — ikisi birden ya da hiçbiri olmaz', v_i
        using errcode = 'M2830';
    end if;
    begin
      v_no := (s ->> 'satir_no')::int;
      v_q := (s ->> 'miktar')::numeric;
      v_v := (s ->> 'yeni_birim_fiyat')::numeric;
    exception when others then raise exception 'Satır %: satır no / miktar / fiyat sayı olmalı', v_i using errcode = 'M2830';
    end;
    if v_no is null then raise exception 'Satır %: kaynak satır no zorunlu', v_i using errcode = 'M2830'; end if;
    if v_no = any (v_gorulen) then
      raise exception 'Satır %: kaynak satır % aynı düzeltmede iki kez — tek satırda verin', v_i, v_no using errcode = 'M2830';
    end if;
    v_gorulen := v_gorulen || v_no;
    select * into n from public.stk2_m9_net(f.id) x where x.satir_no = v_no;
    if not found then raise exception 'Satır %: kaynak faturada % numaralı satır yok', v_i, v_no using errcode = 'M2830'; end if;
    if not (n.siparis_id = any (v_siparisler)) then
      if not public.mg_siparis_fiyat_gorur(n.siparis_id) then
        raise exception 'Kaynak satırın siparişinin fiyatını görme izniniz yok — düzeltme hesaplanamaz' using errcode = '42501';
      end if;
      v_siparisler := v_siparisler || n.siparis_id;
    end if;
    v_depo := null;
    if s ? 'iade_depo_id' then
      if not v_iade or not (s ? 'miktar') then
        raise exception 'Satır %: iade deposu yalnız fiziksel iade seçiliyken miktar satırında verilir', v_i using errcode = 'M2831';
      end if;
      v_depo := nullif(s ->> 'iade_depo_id', '');
    end if;
    if s ? 'miktar' then
      v_tur := 'miktar';
      if v_q is null or v_q <= 0 then raise exception 'Satır %: miktar pozitif olmalı', v_i using errcode = 'M2834'; end if;
      if v_q > n.net_miktar then
        raise exception 'Satır %: düzeltilebilir net miktar % — istenen % (önceki kesin düzeltmeler düşüldü; aynı miktar iki kez ters yazılamaz)',
          v_i, trim_scale(n.net_miktar), trim_scale(v_q) using errcode = 'M2834';
      end if;
      v_kalan_m := least(n.net_matrah, round((n.net_miktar - v_q) * n.gecerli_fiyat / n.katsayi, 2));
      if v_iade then
        if v_q > n.kaynak_miktar - n.iade_edilen then
          raise exception 'Satır %: fiziksel iade edilebilir kalan % — istenen % (önceki iadeler düşüldü)', v_i, trim_scale(n.kaynak_miktar - n.iade_edilen),
            trim_scale(v_q) using errcode = 'M2838';
        end if;
        v_depo := coalesce(v_depo, n.depo_id);
        if not exists (select 1 from public.stk_depo where id = v_depo and aktif) then
          raise exception 'Satır %: iade deposu yok ya da pasif', v_i using errcode = 'M2838';
        end if;
        v_iade_say := v_iade_say + 1;
      end if;
    else
      v_tur := 'fiyat';
      if v_v is null or v_v < 0 or scale(v_v) > 6 then raise exception 'Satır %: yeni birim fiyat 0 ya da pozitif, en çok 6 ondalık olmalı', v_i using errcode = 'M2835'; end if;
      if n.net_miktar <= 0 then raise exception 'Satır %: net miktar kalmamış satırda fiyat düzeltilmez', v_i using errcode = 'M2835'; end if;
      if v_v >= n.gecerli_fiyat then
        raise exception 'Satır %: yeni birim fiyat geçerli fiyattan düşük olmalı (yalnız indirim; fiyat artışı ek fatura işidir)', v_i using errcode = 'M2835';
      end if;
      v_q := 0;
      v_kalan_m := least(n.net_matrah, round(n.net_miktar * v_v / n.katsayi, 2));
    end if;
    v_dm := n.net_matrah - v_kalan_m;
    v_kalan_k := least(n.net_kdv, round(v_kalan_m * n.kdv_orani / 100, 2));
    v_dk := n.net_kdv - v_kalan_k;
    if v_tur = 'fiyat' and v_dm = 0 and v_dk = 0 then
      raise exception 'Satır %: fiyat farkı kuruşa yuvarlanınca sıfır — düzeltme yok', v_i using errcode = 'M2835';
    end if;
    v_matrah := v_matrah + v_dm;
    v_kdv := v_kdv + v_dk;
    v_sat := v_sat || jsonb_build_object('satir_no', v_i, 'kaynak_satir_no', v_no, 'tur', v_tur, 'miktar', v_q, 'yeni_birim_fiyat', v_v,
      'birim_fiyat', n.birim_fiyat, 'gecerli_fiyat_once', n.gecerli_fiyat, 'katsayi', n.katsayi, 'kdv_orani', n.kdv_orani,
      'net_miktar_once', n.net_miktar, 'net_matrah_once', n.net_matrah, 'net_kdv_once', n.net_kdv, 'matrah', v_dm, 'kdv_tutari', v_dk,
      'toplam', v_dm + v_dk, 'iade_depo_id', v_depo, 'urun_id', n.urun_id, 'varyant_id', n.varyant_id,
      'kalem_miktar', trim_scale(round(v_q / n.katsayi, 6)), 'net_miktar_sonra', n.net_miktar - v_q, 'net_matrah_sonra', v_kalan_m, 'net_kdv_sonra', v_kalan_k);
  end loop;
  if v_iade and v_iade_say = 0 then
    raise exception 'Fiziksel iade seçildi ama miktar satırı yok (fiyat düzeltmesi mal iadesi doğurmaz)' using errcode = 'M2838';
  end if;
  -- Faturanın bütün satırları bu düzeltmeyle sıfırlanıyor mu? (TRY karşılığının kalan yöntemiyle kuruşu kuruşuna ters yazılması için.)
  select coalesce(sum(x.net_matrah + x.net_kdv), 0) into v_net_kalan from public.stk2_m9_net(f.id) x;
  if v_net_kalan = v_matrah + v_kdv and v_net_kalan > 0 then
    v_try := f.toplam_try - coalesce((select sum(d.toplam_try) from public.stk2_fatura_duzeltme d where d.kaynak_fatura_id = f.id and d.durum = 'kesin'), 0);
  else
    v_try := round((v_matrah + v_kdv) * f.kur, 2);
  end if;
  return jsonb_build_object('satirlar', v_sat, 'matrah', v_matrah, 'kdv_tutari', v_kdv, 'toplam', v_matrah + v_kdv, 'toplam_try', v_try,
    'tam_ters', v_net_kalan = v_matrah + v_kdv);
end $$;

-- Ortak yük denetimi + kaynak fatura (kilitli). Döner {f, belge_tarihi, gerekce}.
create function public.stk2_m9_kaynak(p jsonb, p_kilit boolean) returns public.stk2_fatura
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  f public.stk2_fatura;
begin
  if p_kilit then
    select * into f from public.stk2_fatura where id = p ->> 'fatura_id' for update;
  else
    select * into f from public.stk2_fatura where id = p ->> 'fatura_id';
  end if;
  if not found then raise exception 'Kaynak fatura bulunamadı' using errcode = 'M2833'; end if;
  if f.durum <> 'kesin' then
    raise exception 'Fatura % kesin değil (durum %) — bekleyen alış faturası iptal yoluyla düzeltilir; düzeltme / iade yalnız kesin faturaya', f.no, f.durum
      using errcode = 'M2833';
  end if;
  return f;
end $$;

create function public.stk2_m9_tarih(p jsonb, f public.stk2_fatura) returns date
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_bugun date := (now() at time zone 'Europe/Istanbul')::date;
  v date;
begin
  begin v := coalesce(nullif(p ->> 'belge_tarihi', '')::date, v_bugun);
  exception when others then raise exception 'Belge tarihi biçimi geçersiz' using errcode = 'M2836';
  end;
  if v > v_bugun then raise exception 'Düzeltme belge tarihi gelecekte olamaz' using errcode = 'M2836'; end if;
  if v < f.fatura_tarihi then raise exception 'Düzeltme belge tarihi kaynak faturanın tarihinden (%) önce olamaz', f.fatura_tarihi using errcode = 'M2836'; end if;
  return v;
end $$;

create function public.stk2_m9_iz(f public.stk2_fatura, p jsonb, h jsonb, p_tarih date) returns text
language sql immutable set search_path = public, pg_temp as $$
  select md5(jsonb_build_array(f.id, p ->> 'kip', p_tarih, coalesce((p ->> 'fiziksel_iade')::boolean, false),
    (select jsonb_agg(jsonb_build_array(x ->> 'kaynak_satir_no', x ->> 'tur', x ->> 'miktar', x ->> 'yeni_birim_fiyat', x ->> 'matrah', x ->> 'kdv_tutari',
       x ->> 'iade_depo_id', x ->> 'net_miktar_once', x ->> 'net_matrah_once', x ->> 'net_kdv_once') order by (x ->> 'satir_no')::int)
       from jsonb_array_elements(h -> 'satirlar') x), h ->> 'toplam_try')::text)
$$;

create function public.stk2_m9_yetki(p_tur text, p_adim text) returns void
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if p_adim = 'hazirla' then
    perform public.stk2_yetki(array['fatura'], case when p_tur = 'satis' then 'satis' else 'alis' end);
  elsif p_adim = 'onay' then
    perform public.stk2_yetki(array['fatura'], case when p_tur = 'satis' then 'satis' else 'alis_onay' end);
  elsif p_adim = 'iade' then
    perform public.stk2_yetki(array['stok'], case when p_tur = 'satis' then 'sevk' else 'mal_kabul' end);
  elsif p_adim = 'iptal' then
    if auth.jwt() is not null and coalesce(auth.jwt() ->> 'role', '') <> 'service_role'
       and not coalesce(public.yetki_var_mi(array['fatura'], case when p_tur = 'satis' then 'satis' else 'alis' end), false)
       and not coalesce(public.yetki_var_mi(array['fatura'], case when p_tur = 'satis' then 'satis' else 'alis_onay' end), false) then
      raise exception 'Bu işlem için yetkiniz yok (gereken: düzeltmeyi hazırlama ya da onaylama yetkisi)' using errcode = '42501';
    end if;
  end if;
end $$;

create function public.stk2_m9_no(p_seri text, p_tarih date) returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_yil int := extract(year from p_tarih)::int;
  n int;
begin
  insert into public.stk2_fatura_duzeltme_sayac as s (seri, yil, son) values (p_seri, v_yil, 1)
    on conflict (seri, yil) do update set son = s.son + 1 returning son into n;
  return p_seri || '-' || v_yil || '-' || lpad(n::text, 6, '0');
end $$;

-- Düzeltmenin cari kaydı: para fişi (aile para; tür kaynak faturanınki — Satış / Alış: M7b1 cari gizliliği ve b2 yazma koşulu aynen) + TEK
-- ters car_hareket (satış → Alacak, alış → Borç), kaynak faturanın para biriminde / defterinde, tarih = düzeltmenin belge tarihi.
create function public.stk2_m9_cari_yaz(d public.stk2_fatura_duzeltme, f public.stk2_fatura) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_onek text := case when d.tur = 'satis' then 'SF' else 'AF' end;
  v_fid text;
  v_cid text := 'hrk-' || replace(gen_random_uuid()::text, '-', '');
  v_acik text := coalesce(case when d.tur = 'satis' then 'Satış' else 'Alış' end || ' faturası düzeltmesi ' || d.no || ' (kaynak ' || f.no || '): ' || d.gerekce, '');
  v_ek jsonb;
begin
  if d.toplam <= 0 then raise exception 'Sıfır toplamlı düzeltme cari hareketi üretmez (iç hata)' using errcode = 'M2830'; end if;
  v_fid := public.fis_no_al(v_onek);
  v_ek := jsonb_build_object('faturaDuzeltmeId', d.id, 'faturaDuzeltmeNo', d.no, 'kaynakFaturaId', f.id, 'kaynakFaturaNo', f.no, 'matrah', d.matrah,
    'kdvTutari', d.kdv_tutari, 'kur', d.kur, 'kurTarihi', d.kur_tarihi, 'tryKarsiligi', d.toplam_try);
  perform set_config('fis.kapi', 'acik', true);
  perform set_config('fis.aktif', v_fid, true);
  insert into public.stk_fis (id, aile, onek, istek, tur, kaynak, tarih, cari_id, siparis_id, siparis_no, uretim_id, aciklama,
                              kullanici, olusturan, ek, defter, kasa_hesap_id, para_birimi, kur, tutar, kdv, kalemler)
  values (v_fid, 'para', v_onek, 'fatura-duzeltme:' || d.id, case when d.tur = 'satis' then 'Satış' else 'Alış' end, 'fatura_duzeltme', now(), d.cari_id,
          null, null, null, left(v_acik, 500), null, lower(auth.jwt() ->> 'email'),
          jsonb_build_object('faturaDuzeltmeId', d.id, 'faturaDuzeltmeNo', d.no, 'kaynakFaturaId', f.id, 'kaynakFaturaNo', f.no), d.defter, null, d.para_birimi,
          case when d.para_birimi = 'TRY' then null else d.kur end, d.toplam, d.kdv_tutari, '[]'::jsonb);
  insert into public.car_hareket (id, cari_id, tarih, zaman, yon, tutar, para_birimi, odeme_sekli, vade, defter, fis_no,
                                  siparis_no, uretim_id, urun_ad, renk, aciklama, ek, olusturan)
  values (v_cid, d.cari_id, d.belge_tarihi::text, to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
          case when d.tur = 'satis' then 'Alacak' else 'Borç' end, d.toplam, d.para_birimi, null, null, d.defter, v_fid,
          null, null, null, null, left(v_acik, 500), v_ek, lower(auth.jwt() ->> 'email'));
  perform set_config('fis.aktif', '', true);
  perform set_config('fis.kapi', '', true);
  return jsonb_build_object('stk_fis_id', v_fid, 'car_hareket_id', v_cid);
end $$;

-- Fiziksel iade yazıcısı (iç). Satış → GIR (depoya giriş), alış → CIK (depodan çıkış). p_satirlar [{kaynak_satir_no, miktar, depo_id}].
-- Kaynak fatura satırı başına Σ çözülmemiş iade ≤ fatura satırı miktarı (kilit altında). Çağıran: kaynak fatura satırını kilitlemiş,
-- isteği açmış (stk2.yaz), yetkiyi denetlemiş olmalı.
create function public.stk2_m9_iade_ic(f public.stk2_fatura, p_satirlar jsonb, p_istek text, p_donem text, p_duzeltme text, p_aciklama text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  s jsonb;
  n record;
  v_i int := 0;
  v_q numeric;
  v_depo text;
  v_birim text;
  v_depoda numeric;
  v_ayr numeric;
  fs public.stk2_fis;
  v_hid bigint;
  v_sat jsonb := '[]'::jsonb;
  v_toplam jsonb := '{}'::jsonb;
begin
  -- Aynı kaynak satıra aynı istekte birden çok iade satırı: toplamı sınırla.
  for s in select x from jsonb_array_elements(p_satirlar) x loop
    v_toplam := v_toplam || jsonb_build_object(s ->> 'kaynak_satir_no',
      coalesce((v_toplam ->> (s ->> 'kaynak_satir_no'))::numeric, 0) + (s ->> 'miktar')::numeric);
  end loop;
  perform public.stk2_a2_anahtar_hazirla();
  for s in select x from jsonb_array_elements(p_satirlar) x loop
    select * into n from public.stk2_m9_net(f.id) x where x.satir_no = (s ->> 'kaynak_satir_no')::int;
    if not found then raise exception 'Kaynak faturada % numaralı satır yok', s ->> 'kaynak_satir_no' using errcode = 'M2838'; end if;
    if (v_toplam ->> (s ->> 'kaynak_satir_no'))::numeric > n.kaynak_miktar - n.iade_edilen then
      raise exception 'Kaynak satır %: fiziksel iade edilebilir kalan % — istenen % (önceki iadeler düşüldü; fatura miktarını aşan iade olmaz)',
        n.satir_no, trim_scale(n.kaynak_miktar - n.iade_edilen), trim_scale((v_toplam ->> (s ->> 'kaynak_satir_no'))::numeric) using errcode = 'M2838';
    end if;
    insert into pg_temp.stk2_a2_anahtar select 'depo', s ->> 'depo_id', null, null;
    insert into pg_temp.stk2_a2_anahtar select 'urun', n.urun_id, null, null;
    insert into pg_temp.stk2_a2_anahtar select 'fiz', n.varyant_id, s ->> 'depo_id', n.urun_id;
  end loop;
  perform public.stk2_a2_kilitler(p_donem, true);
  fs := public.stk2_a2_fis_ac(case when f.tur = 'satis' then 'GIR' else 'CIK' end, p_donem, p_istek, null, null, null,
    left(coalesce(p_aciklama, (case when f.tur = 'satis' then 'Satış faturası iadesi (giriş) — ' else 'Alış faturası iadesi (çıkış) — ' end) || f.no), 500));
  perform set_config('stk2.m9', '1', true);
  for s in select x from jsonb_array_elements(p_satirlar) x loop
    v_i := v_i + 1;
    select * into n from public.stk2_m9_net(f.id) x where x.satir_no = (s ->> 'kaynak_satir_no')::int;
    v_q := (s ->> 'miktar')::numeric;
    v_depo := s ->> 'depo_id';
    select ana_birim_id into v_birim from public.urun_stok_ayar where urun_id = n.urun_id;
    if f.tur = 'alis' then
      -- Alış iadesi ayrılmış (başka işe tahsisli) malı düşmez; depoda yetmezse stk2_a2_hareket M2060 verir (kırpılmaz).
      select coalesce(miktar, 0) into v_depoda from public.stk_bakiye where donem_id = p_donem and varyant_id = n.varyant_id and depo_id = v_depo;
      select coalesce(sum(miktar), 0) into v_ayr from public.stk2_tahsis_bakiye where donem_id = p_donem and varyant_id = n.varyant_id and depo_id = v_depo;
      if coalesce(v_depoda, 0) >= v_q and coalesce(v_depoda, 0) - v_q < v_ayr then
        raise exception 'Kaynak satır %: % deposunda serbest mal yetmiyor (depoda %, ayrılmış %, iade %) — ayrılmış mal iade edilmez', n.satir_no,
          public.stk2_ad('depo', v_depo), trim_scale(v_depoda), trim_scale(v_ayr), trim_scale(v_q) using errcode = 'M2838';
      end if;
    end if;
    perform set_config('stk2.m9_iade', '1', true);
    v_hid := public.stk2_a2_hareket(fs.id, p_donem, v_i, n.varyant_id, n.urun_id, v_depo, v_q, v_birim, 1, case when f.tur = 'satis' then v_q else -v_q end);
    perform set_config('stk2.m9_iade', '', true);
    insert into public.stk2_fatura_iade (kaynak_fatura_id, kaynak_satir_no, kaynak_hareket_id, iade_hareket_id, iade_fis_id, miktar, duzeltme_id, istek,
      olusturan, olusturan_eposta)
      values (f.id, n.satir_no, n.stok_hareket_id, v_hid, fs.id, v_q, p_duzeltme, p_istek, auth.uid(), lower(auth.jwt() ->> 'email'));
    v_sat := v_sat || jsonb_build_object('kaynak_satir_no', n.satir_no, 'hareket_id', v_hid, 'miktar', v_q, 'depo_id', v_depo);
  end loop;
  return jsonb_build_object('fis_id', fs.id, 'no', fs.no, 'tur', fs.tur, 'satirlar', v_sat);
end $$;

-- ───────────────────────────── 3. AÇIK UÇLAR ─────────────────────────────
-- Önizleme. Yük: {fatura_id, kip: tam|kismi, satirlar? [{satir_no, miktar | yeni_birim_fiyat, iade_depo_id?}], belge_tarihi?, fiziksel_iade?,
-- iade_depo_id? (yalnız tam + iade), gerekce?}. Yazmaz. Döner: hesap + kaynak başlık değerleri + bakiye önce / sonra (tutar görme izniyle) + iz.
create function public.stk2_fatura_duzeltme_onizle(p jsonb) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_anahtar text;
  f public.stk2_fatura;
  h jsonb;
  v_tarih date;
begin
  if p is null or jsonb_typeof(p) <> 'object' then raise exception 'Yük nesne olmalı' using errcode = 'M2830'; end if;
  select string_agg(k, ', ' order by k) into v_anahtar from jsonb_object_keys(p) k
    where k not in ('fatura_id', 'kip', 'satirlar', 'belge_tarihi', 'fiziksel_iade', 'iade_depo_id', 'gerekce');
  if v_anahtar is not null then raise exception 'Tanınmayan alan: % — istek reddedildi', v_anahtar using errcode = 'M2831'; end if;
  f := public.stk2_m9_kaynak(p, false);
  perform public.stk2_m9_yetki(f.tur, 'hazirla');
  h := public.stk2_m9_hesap(f, p);
  v_tarih := public.stk2_m9_tarih(p, f);
  return h || jsonb_build_object('kaynak', jsonb_build_object('fatura_id', f.id, 'no', f.no, 'tur', f.tur, 'cari_id', f.cari_id, 'fatura_tarihi', f.fatura_tarihi,
      'para_birimi', f.para_birimi, 'kur', f.kur, 'kur_tarihi', f.kur_tarihi, 'defter', f.defter, 'toplam', f.toplam),
    'belge_tarihi', v_tarih, 'yon', case when f.tur = 'satis' then 'Alacak' else 'Borç' end,
    'bakiye', case when public.stk2_m8_tutar_gorur(f.tur) then public.stk2_m9_bakiye(f.cari_id, f.defter, f.para_birimi,
                (case when f.tur = 'satis' then -1 else 1 end) * (h ->> 'toplam')::numeric) else '"gizli"'::jsonb end,
    'iz', public.stk2_m9_iz(f, p, h, v_tarih));
end $$;

-- Hazırla (BEKLEYEN; cari / stok yazmaz). Yük: önizleme yükü + {istek, onizleme_iz, gerekce (zorunlu)}.
create function public.stk2_fatura_duzeltme_hazirla(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_onceki jsonb;
  v_donem text;
  v_istek text;
  f public.stk2_fatura;
  h jsonb;
  v_tarih date;
  v_gerekce text;
  d public.stk2_fatura_duzeltme;
  s jsonb;
  v_sonuc jsonb;
begin
  v_onceki := public.stk2_a2_istek(p, 'fatura_duzeltme',
    array['fatura_id', 'kip', 'satirlar', 'belge_tarihi', 'fiziksel_iade', 'iade_depo_id', 'gerekce', 'onizleme_iz']);
  if v_onceki is not null then return v_onceki; end if;
  v_donem := public.stk2_kapi();
  f := public.stk2_m9_kaynak(p, true);
  perform public.stk2_m9_yetki(f.tur, 'hazirla');
  v_gerekce := nullif(btrim(coalesce(p ->> 'gerekce', '')), '');
  if v_gerekce is null then raise exception 'Düzeltme gerekçesi zorunlu' using errcode = 'M2837'; end if;
  if length(v_gerekce) > 500 then raise exception 'Gerekçe en çok 500 karakter' using errcode = 'M2837'; end if;
  h := public.stk2_m9_hesap(f, p);
  v_tarih := public.stk2_m9_tarih(p, f);
  if nullif(p ->> 'onizleme_iz', '') is null then
    raise exception 'Önizleme izi zorunlu: düzeltme önce önizlenir (satırlar, tutarlar, bakiye etkisi) — kayıt yapılmadı' using errcode = 'M2832';
  end if;
  if p ->> 'onizleme_iz' <> public.stk2_m9_iz(f, p, h, v_tarih) then
    raise exception 'Önizleme bayat: önizlemeden sonra faturaya başka düzeltme / iade yazıldı ya da tarih değişti — yeniden önizleyin; kayıt yapılmadı'
      using errcode = 'M2832';
  end if;
  v_istek := public.stk2_a2_istek_ac(p, 'fatura_duzeltme');
  perform set_config('stk2.m9', '1', true);
  d.id := 'fd-' || replace(gen_random_uuid()::text, '-', '');
  d.no := public.stk2_m9_no(case when f.tur = 'satis' then 'SD' else 'AD' end, v_tarih);
  d.kaynak_fatura_id := f.id; d.tur := f.tur; d.kip := p ->> 'kip'; d.durum := 'bekleyen'; d.donem_id := v_donem; d.cari_id := f.cari_id;
  d.belge_tarihi := v_tarih; d.para_birimi := f.para_birimi; d.kur := f.kur; d.kur_tarihi := f.kur_tarihi; d.defter := f.defter; d.gerekce := v_gerekce;
  d.fiziksel_iade := coalesce((p ->> 'fiziksel_iade')::boolean, false);
  d.matrah := (h ->> 'matrah')::numeric; d.kdv_tutari := (h ->> 'kdv_tutari')::numeric; d.toplam := (h ->> 'toplam')::numeric;
  d.toplam_try := (h ->> 'toplam_try')::numeric; d.istek := v_istek; d.olusturan := auth.uid(); d.olusturan_eposta := lower(auth.jwt() ->> 'email');
  d.olusturma := now();
  insert into public.stk2_fatura_duzeltme select d.*;
  for s in select x from jsonb_array_elements(h -> 'satirlar') x loop
    insert into public.stk2_fatura_duzeltme_satir (duzeltme_id, satir_no, kaynak_satir_no, tur, miktar, yeni_birim_fiyat, birim_fiyat, gecerli_fiyat_once,
      katsayi, kdv_orani, net_miktar_once, net_matrah_once, net_kdv_once, matrah, kdv_tutari, toplam, iade_depo_id)
    values (d.id, (s ->> 'satir_no')::int, (s ->> 'kaynak_satir_no')::int, s ->> 'tur', (s ->> 'miktar')::numeric, (s ->> 'yeni_birim_fiyat')::numeric,
      (s ->> 'birim_fiyat')::numeric, (s ->> 'gecerli_fiyat_once')::numeric, (s ->> 'katsayi')::numeric, (s ->> 'kdv_orani')::numeric,
      (s ->> 'net_miktar_once')::numeric, (s ->> 'net_matrah_once')::numeric, (s ->> 'net_kdv_once')::numeric, (s ->> 'matrah')::numeric,
      (s ->> 'kdv_tutari')::numeric, (s ->> 'toplam')::numeric, case when d.fiziksel_iade and s ->> 'tur' = 'miktar' then s ->> 'iade_depo_id' end);
  end loop;
  perform set_config('stk2.m9', '', true);
  -- Yanıt (istek kaydına da yazılır): TUTAR YOK.
  v_sonuc := jsonb_build_object('duzeltme_id', d.id, 'no', d.no, 'durum', d.durum, 'kaynak_fatura_id', f.id, 'kaynak_no', f.no, 'istek', v_istek,
    'satir_sayisi', jsonb_array_length(h -> 'satirlar'));
  update public.stk2_istek set sonuc = v_sonuc where istek = v_istek;
  return v_sonuc;
end $$;

-- Onay (bekleyen → kesin). Yük: {istek, duzeltme_id}. Kilit altında yeniden hesap: saklı satırlarla aynı olmalı (M2832 bayat). Toplam > 0 ise
-- para fişi + TEK ters cari satırı; fiziksel iade seçiliyse iade fişi AYNI işlemde. Biri reddedilirse hiçbiri kalmaz.
create function public.stk2_fatura_duzeltme_onayla(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_onceki jsonb;
  v_donem text;
  v_istek text;
  d public.stk2_fatura_duzeltme;
  f public.stk2_fatura;
  v_yuk jsonb;
  h jsonb;
  v_fark int;
  c jsonb;
  v_iade jsonb;
  v_sonuc jsonb;
begin
  v_onceki := public.stk2_a2_istek(p, 'fatura_duzeltme_onay', array['duzeltme_id']);
  if v_onceki is not null then return v_onceki; end if;
  v_donem := public.stk2_kapi();
  select * into d from public.stk2_fatura_duzeltme where id = p ->> 'duzeltme_id' for update;
  if not found then raise exception 'Düzeltme bulunamadı' using errcode = 'M2839'; end if;
  perform public.stk2_m9_yetki(d.tur, 'onay');
  if d.fiziksel_iade then perform public.stk2_m9_yetki(d.tur, 'iade'); end if;
  if d.durum <> 'bekleyen' then raise exception 'Düzeltme % onay beklemiyor (durum %)', d.no, d.durum using errcode = 'M2839'; end if;
  f := public.stk2_m9_kaynak(jsonb_build_object('fatura_id', d.kaynak_fatura_id), true);
  v_yuk := jsonb_build_object('kip', d.kip, 'fiziksel_iade', d.fiziksel_iade);
  if d.kip = 'kismi' then
    v_yuk := v_yuk || jsonb_build_object('satirlar', (select jsonb_agg(case when s.tur = 'miktar' then jsonb_build_object('satir_no', s.kaynak_satir_no, 'miktar', s.miktar)
                                                                         else jsonb_build_object('satir_no', s.kaynak_satir_no, 'yeni_birim_fiyat', s.yeni_birim_fiyat) end
                                                                    || case when s.iade_depo_id is not null then jsonb_build_object('iade_depo_id', s.iade_depo_id) else '{}'::jsonb end
                                                                    order by s.satir_no)
                                                       from public.stk2_fatura_duzeltme_satir s where s.duzeltme_id = d.id));
  elsif d.fiziksel_iade then
    -- Tam + iade: hazırlamada seçilen depo satırlarda saklı (hepsi aynı ya da kaynak deposu); yeniden hesap satır bazında aynı depoyu verir.
    v_yuk := v_yuk || coalesce((select jsonb_build_object('iade_depo_id', min(s.iade_depo_id)) from public.stk2_fatura_duzeltme_satir s
                                where s.duzeltme_id = d.id having count(distinct s.iade_depo_id) = 1), '{}'::jsonb);
  end if;
  -- Yeniden hesap: hazırlamadan sonra kaynak satırın neti değiştiyse (araya kesin düzeltme / iade girdi) miktar / fiyat / iade sınırı
  -- denetimi de düşebilir; hepsi tek anlamda BAYAT (M2832) bildirilir, özgün neden iletide kalır. Yetki hatası (42501) olduğu gibi geçer.
  begin
    h := public.stk2_m9_hesap(f, v_yuk);
  exception when sqlstate 'M2833' or sqlstate 'M2834' or sqlstate 'M2835' or sqlstate 'M2838' then
    raise exception 'Düzeltme % bayat: hazırlanmasından sonra aynı faturaya başka düzeltme / iade kesinleşti (%) — onaylanmadı; iptal edip yeniden hazırlayın',
      d.no, sqlerrm using errcode = 'M2832';
  end;
  select count(*) into v_fark from (
    select s.kaynak_satir_no, s.tur, s.miktar, s.yeni_birim_fiyat, s.net_miktar_once, s.net_matrah_once, s.net_kdv_once, s.matrah, s.kdv_tutari, s.iade_depo_id
      from public.stk2_fatura_duzeltme_satir s where s.duzeltme_id = d.id
    except
    select (x ->> 'kaynak_satir_no')::int, x ->> 'tur', (x ->> 'miktar')::numeric, (x ->> 'yeni_birim_fiyat')::numeric, (x ->> 'net_miktar_once')::numeric,
      (x ->> 'net_matrah_once')::numeric, (x ->> 'net_kdv_once')::numeric, (x ->> 'matrah')::numeric, (x ->> 'kdv_tutari')::numeric,
      case when d.fiziksel_iade and x ->> 'tur' = 'miktar' then x ->> 'iade_depo_id' end
      from jsonb_array_elements(h -> 'satirlar') x) z;
  if v_fark > 0 or jsonb_array_length(h -> 'satirlar') <> (select count(*) from public.stk2_fatura_duzeltme_satir where duzeltme_id = d.id)
     or (h ->> 'toplam_try')::numeric <> d.toplam_try then
    raise exception 'Düzeltme % bayat: hazırlanmasından sonra aynı faturaya başka düzeltme / iade kesinleşti (% satır farklı) — onaylanmadı; iptal edip yeniden hazırlayın',
      d.no, v_fark using errcode = 'M2832';
  end if;
  v_istek := public.stk2_a2_istek_ac(p, 'fatura_duzeltme_onay');
  if d.fiziksel_iade then
    v_iade := public.stk2_m9_iade_ic(f, (select jsonb_agg(jsonb_build_object('kaynak_satir_no', s.kaynak_satir_no, 'miktar', s.miktar,
                'depo_id', coalesce(s.iade_depo_id, (select x.depo_id from public.stk2_m9_net(f.id) x where x.satir_no = s.kaynak_satir_no))) order by s.satir_no)
              from public.stk2_fatura_duzeltme_satir s where s.duzeltme_id = d.id and s.tur = 'miktar'),
      v_istek, v_donem, d.id, (case when d.tur = 'satis' then 'Satış iadesi (giriş) — ' else 'Alış iadesi (çıkış) — ' end) || d.no || ' / ' || f.no);
  end if;
  perform set_config('stk2.m9', '1', true);
  if d.toplam > 0 then c := public.stk2_m9_cari_yaz(d, f); end if;
  update public.stk2_fatura_duzeltme set durum = 'kesin', stk_fis_id = c ->> 'stk_fis_id', car_hareket_id = c ->> 'car_hareket_id', iade_fis_id = v_iade ->> 'fis_id',
    onaylayan = auth.uid(), onaylayan_eposta = lower(auth.jwt() ->> 'email'), onay_zamani = now(), onay_istek = v_istek where id = d.id returning * into d;
  perform set_config('stk2.m9', '', true);
  v_sonuc := jsonb_build_object('duzeltme_id', d.id, 'no', d.no, 'durum', d.durum, 'kaynak_fatura_id', f.id, 'cari_hareketi', d.car_hareket_id is not null,
    'stk_fis_id', d.stk_fis_id, 'iade_fis_id', v_iade ->> 'fis_id', 'iade_fis_no', v_iade ->> 'no', 'istek', v_istek);
  update public.stk2_istek set sonuc = v_sonuc where istek = v_istek;
  return v_sonuc;
end $$;

-- Bekleyen düzeltme iptali. Yük: {istek, duzeltme_id, neden}. Kesin düzeltme iptal edilmez (gerekirse yeni düzeltme / ayrı belge).
create function public.stk2_fatura_duzeltme_iptal(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_onceki jsonb;
  v_istek text;
  d public.stk2_fatura_duzeltme;
  v_neden text;
  v_sonuc jsonb;
begin
  v_onceki := public.stk2_a2_istek(p, 'fatura_duzeltme_iptal', array['duzeltme_id', 'neden']);
  if v_onceki is not null then return v_onceki; end if;
  perform public.stk2_kapi();
  select * into d from public.stk2_fatura_duzeltme where id = p ->> 'duzeltme_id' for update;
  if not found then raise exception 'Düzeltme bulunamadı' using errcode = 'M2839'; end if;
  perform public.stk2_m9_yetki(d.tur, 'iptal');
  v_neden := nullif(btrim(coalesce(p ->> 'neden', '')), '');
  if v_neden is null then raise exception 'İptal nedeni zorunlu' using errcode = 'M2837'; end if;
  if d.durum = 'kesin' then
    raise exception 'Kesin düzeltme % iptal edilemez (mali kaydı değişmez) — gerekirse kaynak faturadan yeni belge kesilir', d.no using errcode = 'M2839';
  end if;
  if d.durum <> 'bekleyen' then raise exception 'Düzeltme % zaten iptal', d.no using errcode = 'M2839'; end if;
  v_istek := public.stk2_a2_istek_ac(p, 'fatura_duzeltme_iptal');
  perform set_config('stk2.m9', '1', true);
  update public.stk2_fatura_duzeltme set durum = 'iptal', iptal_eden = auth.uid(), iptal_eden_eposta = lower(auth.jwt() ->> 'email'), iptal_zamani = now(),
    iptal_nedeni = v_neden where id = d.id;
  perform set_config('stk2.m9', '', true);
  v_sonuc := jsonb_build_object('duzeltme_id', d.id, 'no', d.no, 'durum', 'iptal', 'istek', v_istek);
  update public.stk2_istek set sonuc = v_sonuc where istek = v_istek;
  return v_sonuc;
end $$;

-- AYRI fiziksel iade (mali düzeltme YOK). Yük: {istek, fatura_id, satirlar: [{satir_no, miktar, depo_id?}], aciklama?}. Tutar okumaz / döndürmez.
create function public.stk2_fatura_iade_yaz(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_onceki jsonb;
  v_donem text;
  v_istek text;
  f public.stk2_fatura;
  s jsonb;
  v_i int := 0;
  v_anahtar text;
  v_q numeric;
  v_no int;
  v_sat jsonb := '[]'::jsonb;
  v_r jsonb;
  v_sonuc jsonb;
begin
  v_onceki := public.stk2_a2_istek(p, 'fatura_iade', array['fatura_id', 'satirlar', 'aciklama']);
  if v_onceki is not null then return v_onceki; end if;
  v_donem := public.stk2_kapi();
  f := public.stk2_m9_kaynak(p, true);
  perform public.stk2_m9_yetki(f.tur, 'iade');
  if jsonb_typeof(p -> 'satirlar') is distinct from 'array' or jsonb_array_length(p -> 'satirlar') = 0 or jsonb_array_length(p -> 'satirlar') > 500 then
    raise exception 'İadede 1–500 satır olmalı' using errcode = 'M2838';
  end if;
  for s in select x from jsonb_array_elements(p -> 'satirlar') x loop
    v_i := v_i + 1;
    if jsonb_typeof(s) <> 'object' then raise exception 'Satır % nesne olmalı', v_i using errcode = 'M2830'; end if;
    select string_agg(k, ', ' order by k) into v_anahtar from jsonb_object_keys(s) k where k not in ('satir_no', 'miktar', 'depo_id');
    if v_anahtar is not null then raise exception 'Satır %: tanınmayan alan % — istek reddedildi', v_i, v_anahtar using errcode = 'M2831'; end if;
    begin v_no := (s ->> 'satir_no')::int; v_q := (s ->> 'miktar')::numeric;
    exception when others then raise exception 'Satır %: satır no / miktar sayı olmalı', v_i using errcode = 'M2830';
    end;
    if v_no is null or v_q is null or v_q <= 0 then raise exception 'Satır %: kaynak satır no ve pozitif miktar zorunlu', v_i using errcode = 'M2838'; end if;
    if not exists (select 1 from public.stk2_fatura_satir where fatura_id = f.id and satir_no = v_no) then
      raise exception 'Satır %: kaynak faturada % numaralı satır yok', v_i, v_no using errcode = 'M2838';
    end if;
    v_sat := v_sat || jsonb_build_object('kaynak_satir_no', v_no, 'miktar', v_q, 'depo_id',
      coalesce(nullif(s ->> 'depo_id', ''), (select x.depo_id from public.stk2_m9_net(f.id) x where x.satir_no = v_no)));
  end loop;
  v_istek := public.stk2_a2_istek_ac(p, 'fatura_iade');
  v_r := public.stk2_m9_iade_ic(f, v_sat, v_istek, v_donem, null, nullif(btrim(coalesce(p ->> 'aciklama', '')), ''));
  -- 'no' = iade fiş no (ekranın ortak "kesinleşti / doğrulandı" iletisi no alanını gösterir).
  v_sonuc := jsonb_build_object('fatura_id', f.id, 'fatura_no', f.no, 'no', v_r ->> 'no', 'iade_fis_id', v_r ->> 'fis_id', 'iade_fis_no', v_r ->> 'no', 'tur', v_r ->> 'tur',
    'satirlar', v_r -> 'satirlar', 'istek', v_istek);
  update public.stk2_istek set sonuc = v_sonuc where istek = v_istek;
  return v_sonuc;
end $$;

-- Belirsiz sonucun doğrulanması (yanıt gelmedi → aynı istek kimliğiyle sor). Yalnız kendi isteği; dar sonuç (tutar yok).
create function public.stk2_fatura_duzeltme_istek_sonuc(p_istek text) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  x public.stk2_istek;
begin
  if auth.jwt() is not null and coalesce(auth.jwt() ->> 'role', '') <> 'service_role' then
    if not coalesce(public.yetki_var_mi(array['fatura'], 'satis'), false) and not coalesce(public.yetki_var_mi(array['fatura'], 'alis'), false)
       and not coalesce(public.yetki_var_mi(array['fatura'], 'alis_onay'), false) and not coalesce(public.yetki_var_mi(array['stok'], 'sevk'), false)
       and not coalesce(public.yetki_var_mi(array['stok'], 'mal_kabul'), false) then
      raise exception 'Bu işlem için yetkiniz yok' using errcode = '42501';
    end if;
    select * into x from public.stk2_istek i where i.istek = p_istek and i.kullanici is not null and i.kullanici = auth.uid()
      and i.islem in ('fatura_duzeltme', 'fatura_duzeltme_onay', 'fatura_duzeltme_iptal', 'fatura_iade');
  else
    select * into x from public.stk2_istek i where i.istek = p_istek and i.islem in ('fatura_duzeltme', 'fatura_duzeltme_onay', 'fatura_duzeltme_iptal', 'fatura_iade');
  end if;
  if not found then return null; end if;
  return jsonb_build_object('islem', x.islem, 'zaman', x.zaman, 'sonuc', (select coalesce(jsonb_object_agg(e.key, e.value), '{}'::jsonb) from jsonb_each(x.sonuc) e
    where e.key in ('duzeltme_id', 'no', 'durum', 'kaynak_fatura_id', 'kaynak_no', 'fatura_id', 'fatura_no', 'iade_fis_id', 'iade_fis_no', 'cari_hareketi', 'istek')));
end $$;

-- ───────────────────────────── 4. OKUMA GÖRÜNÜMLERİ (tutar maskeli; M8 okuma / tutar görme kuralı) ─────────────────────────────
create view public.stk2_fatura_duzeltme_v with (security_barrier) as
  select d.id, d.no, d.kaynak_fatura_id, f.no as kaynak_no, d.tur, d.kip, d.durum, d.cari_id, c.unvan as cari_ad, d.belge_tarihi, d.para_birimi, d.kur,
    d.kur_tarihi, d.defter, d.gerekce, d.fiziksel_iade, d.iade_fis_id, (select x.no from public.stk2_fis x where x.id = d.iade_fis_id) as iade_fis_no,
    d.stk_fis_id, d.car_hareket_id is not null as cari_hareketi, d.olusturan_eposta as hazirlayan, d.olusturma, d.onaylayan_eposta as onaylayan,
    d.onay_zamani, d.olusturan is not distinct from d.onaylayan and d.onaylayan is not null as hazirlayan_ayni, d.iptal_eden_eposta as iptal_eden,
    d.iptal_zamani, d.iptal_nedeni, case when d.tur = 'satis' then 'Alacak' else 'Borç' end as cari_yon,
    not public.stk2_m8_tutar_gorur(d.tur) as tutar_gizli,
    case when public.stk2_m8_tutar_gorur(d.tur) then d.matrah end as matrah,
    case when public.stk2_m8_tutar_gorur(d.tur) then d.kdv_tutari end as kdv_tutari,
    case when public.stk2_m8_tutar_gorur(d.tur) then d.toplam end as toplam,
    case when public.stk2_m8_tutar_gorur(d.tur) then d.toplam_try end as toplam_try
  from public.stk2_fatura_duzeltme d join public.stk2_fatura f on f.id = d.kaynak_fatura_id left join public.cariler c on c.id = d.cari_id
  where public.stk2_m8_okur(d.tur);

create view public.stk2_fatura_duzeltme_satir_v with (security_barrier) as
  select s.duzeltme_id, d.no as duzeltme_no, d.tur as fatura_tur, d.durum, s.satir_no, s.kaynak_satir_no, s.tur, s.miktar,
    trim_scale(round(s.miktar / s.katsayi, 6)) as kalem_miktar, s.katsayi, s.kdv_orani, fs.urun_id, u.ad as urun_ad, fs.varyant_id, s.iade_depo_id,
    not public.stk2_m8_tutar_gorur(d.tur) as tutar_gizli,
    case when public.stk2_m8_tutar_gorur(d.tur) then s.birim_fiyat end as birim_fiyat,
    case when public.stk2_m8_tutar_gorur(d.tur) then s.yeni_birim_fiyat end as yeni_birim_fiyat,
    case when public.stk2_m8_tutar_gorur(d.tur) then s.matrah end as matrah,
    case when public.stk2_m8_tutar_gorur(d.tur) then s.kdv_tutari end as kdv_tutari,
    case when public.stk2_m8_tutar_gorur(d.tur) then s.toplam end as toplam
  from public.stk2_fatura_duzeltme_satir s join public.stk2_fatura_duzeltme d on d.id = s.duzeltme_id
    join public.stk2_fatura_satir fs on fs.fatura_id = d.kaynak_fatura_id and fs.satir_no = s.kaynak_satir_no
    left join public.urunler u on u.id = fs.urun_id
  where public.stk2_m8_okur(d.tur);

-- Kaynak fatura satırı başına net durum (yalnız kesin düzeltmeler) ve fiziksel iade. stk2_m9_net ile AYNI hesap, satır içinde: görünümdeki
-- işlevin çalıştırma hakkı okuyan kullanıcıda aranır; stk2_m9_net'e hak verilseydi doğrudan çağrıyla MASKESİZ tutar okunurdu.
create view public.stk2_fatura_net_v with (security_barrier) as
  with n as (
    select s.fatura_id, s.satir_no, s.stok_hareket_id, s.urun_id, s.varyant_id, h.depo_id, s.katsayi, s.kdv_orani, s.miktar as kaynak_miktar,
      s.matrah as kaynak_matrah, s.kdv_tutari as kaynak_kdv, s.birim_fiyat,
      s.miktar - coalesce(d.m, 0) as net_miktar, s.matrah - coalesce(d.mt, 0) as net_matrah, s.kdv_tutari - coalesce(d.k, 0) as net_kdv,
      coalesce((select ds.yeni_birim_fiyat from public.stk2_fatura_duzeltme_satir ds join public.stk2_fatura_duzeltme dz on dz.id = ds.duzeltme_id
                 where dz.kaynak_fatura_id = s.fatura_id and dz.durum = 'kesin' and ds.kaynak_satir_no = s.satir_no and ds.tur = 'fiyat'
                 order by dz.onay_zamani desc, ds.id desc limit 1), s.birim_fiyat) as gecerli_fiyat,
      coalesce((select sum(i.miktar) from public.stk2_fatura_iade i where i.kaynak_fatura_id = s.fatura_id and i.kaynak_satir_no = s.satir_no and not i.cozuldu), 0)
        as iade_edilen
    from public.stk2_fatura_satir s join public.stk2_hareket h on h.id = s.stok_hareket_id
    left join lateral (select sum(ds.miktar) m, sum(ds.matrah) mt, sum(ds.kdv_tutari) k
                         from public.stk2_fatura_duzeltme_satir ds join public.stk2_fatura_duzeltme dz on dz.id = ds.duzeltme_id
                        where dz.kaynak_fatura_id = s.fatura_id and dz.durum = 'kesin' and ds.kaynak_satir_no = s.satir_no) d on true)
  select f.id as fatura_id, f.no as fatura_no, f.tur, n.satir_no, n.stok_hareket_id, n.urun_id, u.ad as urun_ad, n.varyant_id, n.depo_id, n.katsayi,
    n.kaynak_miktar, n.net_miktar, n.iade_edilen, n.kaynak_miktar - n.iade_edilen as iade_edilebilir, n.kdv_orani,
    not public.stk2_m8_tutar_gorur(f.tur) as tutar_gizli,
    case when public.stk2_m8_tutar_gorur(f.tur) then n.birim_fiyat end as birim_fiyat,
    case when public.stk2_m8_tutar_gorur(f.tur) then n.gecerli_fiyat end as gecerli_fiyat,
    case when public.stk2_m8_tutar_gorur(f.tur) then n.kaynak_matrah end as kaynak_matrah,
    case when public.stk2_m8_tutar_gorur(f.tur) then n.net_matrah end as net_matrah,
    case when public.stk2_m8_tutar_gorur(f.tur) then n.kaynak_kdv end as kaynak_kdv,
    case when public.stk2_m8_tutar_gorur(f.tur) then n.net_kdv end as net_kdv
  from public.stk2_fatura f join n on n.fatura_id = f.id left join public.urunler u on u.id = n.urun_id
  where f.durum = 'kesin' and public.stk2_m8_okur(f.tur);

-- İade listesini fatura okuyucusu ya da iadeyi yazabilen (satış → stok.sevk, alış → stok.mal_kabul) görür; tutar içermez. Görünümde çağrıldığı
-- için oturumlu kullanıcıya açık (yalnız evet / hayır döndürür).
create function public.stk2_m9_iade_okur(p_tur text) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select public.stk2_m8_okur(p_tur)
      or coalesce(public.yetki_var_mi(array['stok'], case when p_tur = 'satis' then 'sevk' else 'mal_kabul' end), false)
$$;

create view public.stk2_fatura_iade_v with (security_barrier) as
  select i.id, i.kaynak_fatura_id, f.no as fatura_no, f.tur, i.kaynak_satir_no, i.miktar, i.iade_fis_id, x.no as iade_fis_no, x.tur as iade_fis_tur,
    i.duzeltme_id, d.no as duzeltme_no, i.olusturan_eposta as yazan, i.olusturma, i.cozuldu, i.cozulme_zamani
  from public.stk2_fatura_iade i join public.stk2_fatura f on f.id = i.kaynak_fatura_id join public.stk2_fis x on x.id = i.iade_fis_id
    left join public.stk2_fatura_duzeltme d on d.id = i.duzeltme_id
  where public.stk2_m9_iade_okur(f.tur);

-- Denetim (M9). Hepsi 0 olmalı. İşlev çağrısı yok (net hesap satır içinde).
create view public.stk2_m9_denetim_v as
  with net as (
    select s.fatura_id, s.satir_no, s.miktar, s.matrah, s.kdv_tutari,
      coalesce(sum(ds.miktar) filter (where dz.durum = 'kesin'), 0) dm, coalesce(sum(ds.matrah) filter (where dz.durum = 'kesin'), 0) dmt,
      coalesce(sum(ds.kdv_tutari) filter (where dz.durum = 'kesin'), 0) dk
    from public.stk2_fatura_satir s
      left join public.stk2_fatura_duzeltme dz on dz.kaynak_fatura_id = s.fatura_id
      left join public.stk2_fatura_duzeltme_satir ds on ds.duzeltme_id = dz.id and ds.kaynak_satir_no = s.satir_no
    group by s.fatura_id, s.satir_no, s.miktar, s.matrah, s.kdv_tutari)
  select 'D1'::text as kod, 'kesin düzeltmenin para fişi / cari satırı yok, iptal ya da tutarı / birimi / carisi / yönü / defteri uyuşmuyor'::text as aciklama, count(*) as sayi
    from public.stk2_fatura_duzeltme d left join public.stk_fis sf on sf.id = d.stk_fis_id left join public.car_hareket ch on ch.id = d.car_hareket_id
    where d.durum = 'kesin' and d.toplam > 0 and (sf.id is null or ch.id is null or sf.iptal or ch.iptal or ch.fis_id is distinct from sf.id
      or ch.tutar <> d.toplam or ch.para_birimi is distinct from d.para_birimi or ch.cari_id <> d.cari_id or sf.tutar <> d.toplam or ch.defter is distinct from d.defter
      or ch.yon is distinct from case when d.tur = 'satis' then 'Alacak' else 'Borç' end or ch.tarih is distinct from d.belge_tarihi::text
      or (select count(*) from public.car_hareket x where x.fis_id = sf.id) <> 1)
  union all
  select 'D2', 'kesin düzeltmeler kaynak satırın miktarını / matrahını / KDV''sini aşıyor (çift ters yazma)', count(*) from net
    where dm > miktar or dmt > matrah or dk > kdv_tutari
  union all
  select 'D3', 'düzeltme başlığı satırların toplamı değil ya da kaynak faturanın para birimi / kur / defter / carisi değil', count(*)
    from public.stk2_fatura_duzeltme d join public.stk2_fatura f on f.id = d.kaynak_fatura_id
    where d.matrah <> coalesce((select sum(s.matrah) from public.stk2_fatura_duzeltme_satir s where s.duzeltme_id = d.id), -1)
       or d.kdv_tutari <> coalesce((select sum(s.kdv_tutari) from public.stk2_fatura_duzeltme_satir s where s.duzeltme_id = d.id), -1)
       or d.para_birimi <> f.para_birimi or d.kur <> f.kur or d.defter <> f.defter or d.cari_id <> f.cari_id or d.tur <> f.tur
  union all
  select 'D4', 'fiziksel iade fatura satırı miktarını aşıyor', count(*) from (
    select i.kaynak_fatura_id, i.kaynak_satir_no, sum(i.miktar) m from public.stk2_fatura_iade i where not i.cozuldu group by 1, 2) z
    join public.stk2_fatura_satir s on s.fatura_id = z.kaynak_fatura_id and s.satir_no = z.kaynak_satir_no where z.m > s.miktar
  union all
  select 'D5', 'iade satırı türü / varyantı / miktarı / yönü kaynakla uyuşmuyor ya da etkin bağın iade satırı geri alınmış', count(*)
    from public.stk2_fatura_iade i join public.stk2_fatura f on f.id = i.kaynak_fatura_id join public.stk2_hareket ih on ih.id = i.iade_hareket_id
      join public.stk2_fis x on x.id = ih.fis_id join public.stk2_hareket kh on kh.id = i.kaynak_hareket_id
    where not i.cozuldu and (ih.iptal or x.tur <> case when f.tur = 'satis' then 'GIR' else 'CIK' end or ih.varyant_id <> kh.varyant_id
      or abs(ih.miktar) <> i.miktar or sign(ih.miktar) <> case when f.tur = 'satis' then 1 else -1 end)
  union all
  select 'D6', 'birlikte (fiziksel iadeli) kesin düzeltmenin iade fişi / bağları miktar satırlarıyla uyuşmuyor', count(*)
    from public.stk2_fatura_duzeltme d where d.durum = 'kesin' and d.fiziksel_iade and (
      (select coalesce(sum(i.miktar), 0) from public.stk2_fatura_iade i where i.duzeltme_id = d.id)
        <> (select coalesce(sum(s.miktar), 0) from public.stk2_fatura_duzeltme_satir s where s.duzeltme_id = d.id and s.tur = 'miktar')
      or exists (select 1 from public.stk2_fatura_iade i where i.duzeltme_id = d.id and i.iade_fis_id <> d.iade_fis_id))
  union all
  select 'D7', 'kesin olmayan düzeltmenin para fişi / cari satırı / iadesi var ya da düzeltmesi olan fatura kesin değil', count(*)
    from public.stk2_fatura_duzeltme d join public.stk2_fatura f on f.id = d.kaynak_fatura_id
    where (d.durum <> 'kesin' and (d.stk_fis_id is not null or exists (select 1 from public.stk2_fatura_iade i where i.duzeltme_id = d.id)
             or exists (select 1 from public.car_hareket ch where ch.ek ->> 'faturaDuzeltmeId' = d.id)))
       or f.durum <> 'kesin'
  union all
  select 'D8', 'kaynak faturanın bağ defteri (faturalanmış miktar) düzeltmeyle değişmiş: kesin fatura satırı ↔ kesin bağ', count(*)
    from public.stk2_fatura f where f.durum = 'kesin' and exists (select 1 from public.stk2_fatura_duzeltme d where d.kaynak_fatura_id = f.id)
      and exists (select fs.satir_no, fs.stok_hareket_id, fs.miktar from public.stk2_fatura_satir fs where fs.fatura_id = f.id
                  except select b.mali_satir_no, b.stok_hareket_id, b.miktar from public.stk2_s3_bag b
                   where b.mali_belge_id = f.id and b.durum = 'kesin');

-- ───────────────────────────── 5. ERİŞİM ─────────────────────────────
do $$
declare
  t text;
  r text;
  roller text[];
begin
  select coalesce(array_agg(rolname order by rolname), '{}') into roller from pg_roles where rolname in ('anon', 'authenticated', 'service_role');
  foreach t in array array['stk2_fatura_duzeltme', 'stk2_fatura_duzeltme_satir', 'stk2_fatura_iade', 'stk2_fatura_duzeltme_sayac', 'stk2_m9_yedek'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public', t);
    foreach r in array roller loop execute format('revoke all on public.%I from %I', t, r); end loop;
  end loop;
  foreach t in array array['stk2_fatura_duzeltme_v', 'stk2_fatura_duzeltme_satir_v', 'stk2_fatura_net_v', 'stk2_fatura_iade_v', 'stk2_m9_denetim_v'] loop
    execute format('revoke all on public.%I from public', t);
    foreach r in array roller loop execute format('revoke all on public.%I from %I', t, r); end loop;
  end loop;
  if 'authenticated' = any (roller) then
    foreach t in array array['stk2_fatura_duzeltme_v', 'stk2_fatura_duzeltme_satir_v', 'stk2_fatura_net_v', 'stk2_fatura_iade_v'] loop
      execute format('grant select on public.%I to authenticated', t);
    end loop;
  end if;
  for t in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and (p.proname like 'stk2_m9%' or p.proname in ('stk2_fatura_duzeltme_onizle', 'stk2_fatura_duzeltme_hazirla',
             'stk2_fatura_duzeltme_onayla', 'stk2_fatura_duzeltme_iptal', 'stk2_fatura_iade_yaz', 'stk2_fatura_duzeltme_istek_sonuc')) loop
    execute format('revoke all on function %s from public', t);
    foreach r in array roller loop execute format('revoke all on function %s from %I', t, r); end loop;
  end loop;
  if 'authenticated' = any (roller) then
    for t in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
             where n.nspname = 'public' and p.proname in ('stk2_fatura_duzeltme_onizle', 'stk2_fatura_duzeltme_hazirla', 'stk2_fatura_duzeltme_onayla',
               'stk2_fatura_duzeltme_iptal', 'stk2_fatura_iade_yaz', 'stk2_fatura_duzeltme_istek_sonuc', 'stk2_m9_iade_okur') loop
      execute format('grant execute on function %s to authenticated', t);
    end loop;
  end if;
end $$;

commit;
