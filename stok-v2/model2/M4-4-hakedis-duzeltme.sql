-- M4-4 — A4 DİLİM 4: KESİN HAKEDİŞ DÜZELTMESİ, KESİN HAKEDİŞE BAĞLI TESLİMİN GERİ ALINMASI, İPTAL TALEBİ (sunucu) — YALNIZ YEREL.
-- Canlıya / deneme projesine kurulmaz. Ekran YOK (bu turda yalnız sunucu + sınama).
-- Kapsam: stok-v2/tasarim/235-A4-4-GERI-ALMA-MALI-DUZELTME-KAPSAMI.md §0 (kullanıcı kararları S-1…S-7, 13. tur) + §10 (uygulama ayrıntısı).
-- Önkoşul: M1–M4 + M4-2 + M4-3 kurulu ve DEĞİŞMEMİŞ (stk2 işlev parmak izi a6861695…). Hata kodları M2450–M2459. Dosya tek işlemdir;
-- önkoşul tutmazsa hiçbir şey değişmez. Geri alma: M4-4-hakedis-duzeltme-geri-al.sql.
--
-- ANA İLKE (235 §2): kesin hakediş başlığı / satırları / İŞ fişi / cari satırı / mali fiş HİÇ değişmez. Düzeltme her zaman YENİ belgedir
-- (stk2_hakedis_duzeltme + kalemleri) ve kesinleşince kaynak hakediş başına YENİ bir İŞ fişi + TEK ters / ek cari satırı yazar.
--
-- KULLANICI KARARLARI (aynen 235 §0):
--   S-1 hakedis.duzelt hazırlar (ayrı yetki); kesinleştirme mevcut onay + görüntüleme yetkileri (stk2_a4o_yetki: hakedis.onayla + ucret.gor +
--       işçilik belgesi); hazırlayan onay yetkisi varsa kendi düzeltmesini kesinleştirir (izde hazirlayan_ayni).
--   S-2 eksik iş miktarı / pay yeni hakedişle; kesin payın yanlış birim ücreti → 'fiyat_arti' (kaynak satıra bağlı, gerekçeli; miktar ya da
--       hakediş hakkı YARATMAZ: dağılım / pay hesabı değişmez).
--   S-3 düzeltme kaynak hakedişin defterine (kaynak mali fişin defteri) yazılır; cari tarihi düzeltmenin kendi onay günü (İstanbul).
--   S-4 ödeme–hakediş eşleştirmesi yok; ödeme hiçbir yolla değişmez. Önizleme cari bakiyesini önce / sonra gösterir; sonrası çalışan aleyhine
--       ise yalnız "Cari bakiyeye göre çalışandan alacak" (bakiye esaslı; "fazla ödeme" / "ödendi" yazılmaz).
--       BAKİYE YÖNÜ (14 Aralık netleştirmesi): bakiye = Σ Borç − Σ Alacak (istemcinin cariBakiyeleri kuralı). > 0 = cari BİZE borçlu →
--       "Cari bakiyeye göre çalışandan alacak"; < 0 = biz cariye borçluyuz → "Cari bakiyeye göre çalışana borç"; 0 → "Cari bakiye sıfır".
--       Eksi düzeltme Borç yazar (bakiyeyi artırır), artı fiyat farkı Alacak yazar (bakiyeyi azaltır).
--       BAKİYE KAPSAMI: kaynak defterin bakışı (istemcinin defterKapsar + hareketDefterde kuralı) ve para birimi. Desteklenmeyen durumda (TRY dışı
--       bakiye, okunamayan Resmi tutar) bakiye "hesaplanamıyor" olarak gösterilir; başka tutarlar toplanmaz. Bu yalnız GÖSTERİMDİR: düzeltmenin
--       tutarı, yönü, defteri ve kesinleşmesi bakiyeden BAĞIMSIZDIR.
--   S-5 yalnız mali eksi düzeltme ('miktar_eksi' / 'fiyat_eksi') işi yeniden hakedişe AÇMAZ (stk2_a4h_dagilim kesin payı BRÜT sayar, değişmez).
--       Miktar ve fiyat düzeltmeleri ayrı türler.
--   S-6 işlem içi kısmi teslim geri alma yok. 'teslim_geri_alma' türü teslimin kesin hakedişlerdeki BÜTÜN net paylarını aynı belgede ters
--       yazar ve A3 geri almasını (stk2_uretim_geri_al) AYNI İŞLEMDE çağırır; biri düşerse hiçbir şey kalmaz. Önceki düzeltmeler net hesapta
--       sayılır (aynı bedel iki kez ters yazılmaz).
--   S-7 iptal talebi: açılması hiçbir stok / üretim / mali kaydı değiştirmez; 'karsilandi' yalnız bağlı teslim düzeltmesi kesinleşen işlemde.
--
-- NET HESAP (satır başına, stk2_a4d_net): kaynak satır (miktar M, tutar T, birim ücret u) + o satıra bağlı KESİN düzeltme kalemleri:
--   net_miktar = M − Σ miktar (teslim_geri_alma + miktar_eksi);  net_tutar = T + Σ tutar_fark;  geçerli birim ücret = son kesin fiyat
--   kaleminin yeni_birim_ucret'i (yoksa u).
--   * teslim_geri_alma: miktar = net_miktar, tutar_fark = −net_tutar (net 0 / 0 olur).
--   * miktar_eksi q (0 < q ≤ net_miktar, teslimde sabitlenen miktar adımının katı): tutar_fark = −(q = net_miktar ? net_tutar
--     : min(round(q × geçerli birim ücret, 2), net_tutar)). Net tutar hiçbir zaman eksiye düşmez; miktar sıfırlanınca tutar da sıfırdır.
--   * fiyat_eksi / fiyat_arti (yeni birim ücret v; net_miktar > 0): tutar_fark = round(net_miktar × v, 2) − net_tutar; eksi < 0, artı > 0
--     olmalı. Miktar değişmez.
--   Hazırlamada hesaplanıp kaleme yazılır; kesinleştirmede kilit altında YENİDEN hesaplanır, farklıysa M2451 (bayat — araya başka düzeltme
--   girdi). Böylece aynı satıra hazırlanmış iki düzeltmeden yalnız biri kesinleşir (çift düzeltme yok).
--
-- DİLİM 2 / 3'TE DEĞİŞENLER (gövdeleri yedeklenir; geri al aynen geri yazar, parmak izi M4-3 hâline döner):
--   * stk2_a4o_kayit_koru (M4-3): kaydın kesin hakedişteki NET payı (yukarıdaki hesap) sıfırdan büyükse her değişiklik yine M2437; net pay
--     sıfırsa (bütün kesin payı kesin düzeltmeyle ters yazılmış) kayıt değişebilir — teslim düzeltmesinin aynı işlemdeki A3 geri alması bu
--     yolla geçer. Düzeltmesiz teslim geri alma yine M2437 (H4-7).
--   * stk2_a4h_kayit_iptal (M4-2): kesin hakedişteki satır net payı sıfırsa atlanır (kilit almadan; kesin satır değişmez), sıfır değilse yine
--     M2437. Taslak payı eskisi gibi düşer.
--   * stk2_a4h_denetim_v: "iptal kayda etkin pay" ve "uygun olmayan kayda etkin pay" kuralları net payı sıfır olan kesin satırı saymaz.

begin;

-- ───────────────────────────── ÖNKOŞUL ─────────────────────────────
do $$
declare
  ad text;
  v_iz text;
begin
  if to_regclass('public.stk2_mali_fis') is null then
    raise exception 'M4-4 önkoşulu: M4-3 (M4-3-hakedis-onay.sql) kurulu değil — kurulum yapılmadı';
  end if;
  foreach ad in array array['stk2_hakedis_duzeltme', 'stk2_hakedis_duzeltme_kalem', 'stk2_mali_duzeltme_fis', 'stk2_hakedis_duzeltme_talep',
      'stk2_a4d_yedek', 'stk2_a4d_denetim_v'] loop
    if to_regclass('public.' || ad) is not null then
      raise exception 'M4-4 önkoşulu: % zaten var — kurulum yapılmadı (önce geri al dosyasını çalıştırın ya da durumu inceleyin)', ad;
    end if;
  end loop;
  select md5(string_agg(pg_get_functiondef(p.oid), chr(10) order by p.oid::regprocedure::text collate "C")) into v_iz
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'stk2%';
  if v_iz is distinct from 'a6861695fd71a99651b25a8479cda3b9' then
    raise exception 'M4-4 önkoşulu: A1–A4 + M4-2 + M4-3 işlevleri beklenen sürümde değil (parmak izi %) — kurulum yapılmadı', v_iz;
  end if;
  if to_regprocedure('public.stk2_uretim_geri_al(jsonb)') is null or to_regprocedure('public.stk2_a4o_yetki()') is null then
    raise exception 'M4-4 önkoşulu: stk2_uretim_geri_al / stk2_a4o_yetki bulunamadı — kurulum yapılmadı';
  end if;
end $$;

-- ───────────────────────────── 0. YEDEK ─────────────────────────────
create table public.stk2_a4d_yedek (
  ad text primary key,
  tanim text not null
);
insert into public.stk2_a4d_yedek (ad, tanim)
  select p.oid::regprocedure::text, pg_get_functiondef(p.oid) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname in ('stk2_a4o_kayit_koru', 'stk2_a4h_kayit_iptal');
insert into public.stk2_a4d_yedek (ad, tanim)
  values ('view:stk2_a4h_denetim_v', 'create or replace view public.stk2_a4h_denetim_v as ' || pg_get_viewdef('public.stk2_a4h_denetim_v'::regclass));
do $$ begin
  if (select count(*) from public.stk2_a4d_yedek) <> 3 then raise exception 'M4-4: yedek eksik — kurulum yapılmadı'; end if;
end $$;

-- ───────────────────────────── 1. ŞEMA ─────────────────────────────
alter table public.stk2_hakedis_istek drop constraint stk2_hakedis_istek_islem_check;
alter table public.stk2_hakedis_istek add constraint stk2_hakedis_istek_islem_check check (islem in ('hakedis_ac', 'hakedis_satir_ekle',
  'hakedis_satir_cikar', 'hakedis_iptal', 'hakedis_gozden_gecir', 'calisan_sinif_tanimla', 'calisan_sinif_kaldir', 'bolum_proses_bagla',
  'bolum_proses_kaldir', 'iscilik_sinif_dogrula', 'onay_hakedis', 'red_hakedis',
  'duzeltme_hazirla', 'duzeltme_kesinlestir', 'duzeltme_reddet', 'duzeltme_iptal', 'duzeltme_talep_ac', 'duzeltme_talep_reddet'));
-- İşlem adları "hakedis_" ile BAŞLAMAZ (M4-3 ile aynı neden): dilim 2'nin sonuç ucu (yalnız hazırla yetkisi) bunları döndürmez.

-- İPTAL TALEBİ (S-7). Yalnız kesin hakedişe bağlı teslim için; aynı işlemde en çok bir açık talep. Durum: acik → karsilandi (bağlı teslim
-- düzeltmesi kesinleşince, aynı işlemde) | reddedildi (onaylayıcı, gerekçeli). Talep açılması başka hiçbir tabloyu değiştirmez.
create table public.stk2_hakedis_duzeltme_talep (
  id text primary key default ('hdt-' || replace(gen_random_uuid()::text, '-', '')),
  istek text not null unique,
  islem_id text not null references public.stk2_uretim_islem (id),
  kayit_id text not null references public.stk2_iscilik_kayit (id),
  kaynak_hakedisler text[] not null check (cardinality(kaynak_hakedisler) > 0),   -- açılış anında net payı olan kesin hakedişler (bilgi)
  gerekce text not null check (btrim(gerekce) <> ''),
  durum text not null default 'acik' check (durum in ('acik', 'karsilandi', 'reddedildi')),
  talep_eden uuid default auth.uid(),
  olusturma timestamptz not null default now(),
  karsilayan_duzeltme_id text,
  kapanis_zamani timestamptz,
  kapatan uuid,
  red_gerekce text,
  check ((durum = 'acik') = (kapanis_zamani is null)),
  check ((durum = 'karsilandi') = (karsilayan_duzeltme_id is not null)),
  check ((durum = 'reddedildi') = (red_gerekce is not null and btrim(red_gerekce) <> ''))
);
create unique index stk2_hakedis_duzeltme_talep_acik on public.stk2_hakedis_duzeltme_talep (islem_id) where durum = 'acik';

-- DÜZELTME BELGESİ. Tek tür, tek çalışan; kalemler bir ya da birden çok kesin hakedişin satırlarına bağlı. Taslak içerik DEĞİŞMEZ
-- (değişiklik = iptal + yeni taslak; BENİM SEÇİMİM: dilim 2'nin satır düzenleme yolunu tekrar etmemek için). Durum: taslak → kesin
-- (onaylayıcı) | reddedildi (onaylayıcı, gerekçeli) | iptal (hazırlayıcı, gerekçeli). surum: 1 → 2 (tek geçiş).
create table public.stk2_hakedis_duzeltme (
  id text primary key default ('hkz-' || replace(gen_random_uuid()::text, '-', '')),
  istek text not null unique,
  tur text not null check (tur in ('teslim_geri_alma', 'miktar_eksi', 'fiyat_eksi', 'fiyat_arti')),
  personel_id text not null,
  islem_id text references public.stk2_uretim_islem (id),
  kayit_id text references public.stk2_iscilik_kayit (id),
  gerekce text not null check (btrim(gerekce) <> ''),
  durum text not null default 'taslak' check (durum in ('taslak', 'kesin', 'reddedildi', 'iptal')),
  surum int not null default 1 check (surum in (1, 2)),
  olusturan uuid default auth.uid(),
  olusturma timestamptz not null default now(),
  onaylayan uuid,
  onay_zamani timestamptz,
  kapatan uuid,
  kapanis_zamani timestamptz,
  kapanis_gerekce text,
  check ((tur = 'teslim_geri_alma') = (islem_id is not null and kayit_id is not null)),
  check ((durum = 'kesin') = (onay_zamani is not null)),
  check ((durum in ('reddedildi', 'iptal')) = (kapanis_zamani is not null and kapanis_gerekce is not null and btrim(kapanis_gerekce) <> '')),
  check ((durum = 'taslak') = (surum = 1))
);
create index stk2_hakedis_duzeltme_islem on public.stk2_hakedis_duzeltme (islem_id) where islem_id is not null;

-- KALEM: kaynak kesin hakediş satırına bağlı; hesap girdileri (net önce) ve sonuç (miktar, tutar_fark) hazırlamada yazılır, hiç değişmez.
create table public.stk2_hakedis_duzeltme_kalem (
  id text primary key default ('hkk-' || replace(gen_random_uuid()::text, '-', '')),
  duzeltme_id text not null references public.stk2_hakedis_duzeltme (id),
  kaynak_hakedis_id text not null references public.stk2_hakedis (id),
  kaynak_satir_id text not null references public.stk2_hakedis_satir (id),
  kayit_id text not null references public.stk2_iscilik_kayit (id),
  net_miktar_once numeric not null check (net_miktar_once >= 0),
  net_tutar_once numeric not null check (net_tutar_once >= 0),
  birim_ucret_once numeric not null check (birim_ucret_once >= 0),
  miktar numeric not null check (miktar >= 0),
  yeni_birim_ucret numeric check (yeni_birim_ucret >= 0),
  tutar_fark numeric not null check (tutar_fark = round(tutar_fark, 2)),
  unique (duzeltme_id, kaynak_satir_id),
  check (miktar <= net_miktar_once and net_tutar_once + tutar_fark >= 0)
);
create index stk2_hakedis_duzeltme_kalem_satir on public.stk2_hakedis_duzeltme_kalem (kaynak_satir_id);

-- MALİ DÜZELTME FİŞİ (kesinleştirmede; kaynak hakediş başına tek). Tutarı sıfır olan kaynak için yazılmaz (yalnız teslim türünde olabilir:
-- net tutarı önceden sıfırlanmış satır). Defter = kaynak mali fişin defteri (S-3). bakiye: yazma anında okunan çalışan cari bakiyesi, defterin
-- bakışları başına (Genel → [Genel]; Resmi → [Resmi]; Muhasebe → [Genel, Resmi]) — stk2_a4d_bakiye biçimi + 'sonra' (= once − fark).
-- Yalnız bilgi kaydıdır; "hesaplanamiyor" olabilir, fiş yine yazılır.
create table public.stk2_mali_duzeltme_fis (
  id text primary key default ('mdf-' || replace(gen_random_uuid()::text, '-', '')),
  duzeltme_id text not null references public.stk2_hakedis_duzeltme (id),
  kaynak_hakedis_id text not null references public.stk2_hakedis (id),
  kaynak_mali_fis_id text not null references public.stk2_mali_fis (id),
  olay_anahtari text not null unique,
  cari_id text not null references public.cariler (id),
  yon text not null check (yon in ('Borç', 'Alacak')),
  tutar numeric not null check (tutar > 0 and tutar = round(tutar, 2)),
  defter text not null check (defter in ('Genel', 'Resmi', 'Muhasebe')),
  kdv_durumu text not null check (kdv_durumu = 'hesaplanmadi'),
  cari_tarih date not null,
  stk_fis_id text not null unique references public.stk_fis (id),
  car_hareket_id text not null unique references public.car_hareket (id),
  bakiye jsonb not null check (jsonb_typeof(bakiye) = 'array' and jsonb_array_length(bakiye) between 1 and 2),
  olusturma timestamptz not null default now(),
  unique (duzeltme_id, kaynak_hakedis_id),
  check (olay_anahtari = 'hakedis-duzeltme:' || duzeltme_id || ':' || kaynak_hakedis_id)
);

-- ───────────────────────────── 2. KORUMALAR ─────────────────────────────
-- Yeni tablolar: yalnız bu dosyanın işlevleri (işlem içi bayrak stk2.a4d) yazar; silme hiçbir yoldan yok; güncelleme yalnız tek durum geçişi.
create function public.stk2_a4d_koru() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if tg_op = 'DELETE' then
    raise exception '% satırı silinemez — kayıt yapılmadı', tg_table_name using errcode = 'M2455';
  end if;
  if coalesce(current_setting('stk2.a4d', true), '') <> '1' then
    raise exception '% tablosuna doğrudan yazılamaz (yalnız hakediş düzeltme işlevleri yazar) — kayıt yapılmadı', tg_table_name using errcode = 'M2455';
  end if;
  if tg_op = 'UPDATE' then
    if tg_table_name = 'stk2_hakedis_duzeltme' then
      if old.durum <> 'taslak' or new.durum = 'taslak' or new.surum <> old.surum + 1
         or (to_jsonb(new) - array['durum', 'surum', 'onaylayan', 'onay_zamani', 'kapatan', 'kapanis_zamani', 'kapanis_gerekce'])
            is distinct from (to_jsonb(old) - array['durum', 'surum', 'onaylayan', 'onay_zamani', 'kapatan', 'kapanis_zamani', 'kapanis_gerekce']) then
        raise exception 'Düzeltme belgesi bu şekilde değiştirilemez (yalnız taslak bir kez kesinleşir / reddedilir / iptal edilir) — kayıt yapılmadı'
          using errcode = 'M2455';
      end if;
    elsif tg_table_name = 'stk2_hakedis_duzeltme_talep' then
      if old.durum <> 'acik' or new.durum = 'acik'
         or (to_jsonb(new) - array['durum', 'karsilayan_duzeltme_id', 'kapanis_zamani', 'kapatan', 'red_gerekce'])
            is distinct from (to_jsonb(old) - array['durum', 'karsilayan_duzeltme_id', 'kapanis_zamani', 'kapatan', 'red_gerekce']) then
        raise exception 'İptal talebi bu şekilde değiştirilemez (yalnız açık talep bir kez kapanır) — kayıt yapılmadı' using errcode = 'M2455';
      end if;
    else
      raise exception '% satırı değiştirilemez — kayıt yapılmadı', tg_table_name using errcode = 'M2455';
    end if;
  end if;
  return new;
end $$;
create trigger stk2_a4d_koru before insert or update or delete on public.stk2_hakedis_duzeltme for each row execute function public.stk2_a4d_koru();
create trigger stk2_a4d_koru before insert or update or delete on public.stk2_hakedis_duzeltme_kalem for each row execute function public.stk2_a4d_koru();
create trigger stk2_a4d_koru before insert or update or delete on public.stk2_mali_duzeltme_fis for each row execute function public.stk2_a4d_koru();
create trigger stk2_a4d_koru before insert or update or delete on public.stk2_hakedis_duzeltme_talep for each row execute function public.stk2_a4d_koru();
create trigger stk2_a4d_koru before insert or update or delete on public.stk2_a4d_yedek for each row execute function public.stk2_a4d_koru();

-- DÜZELTME FİŞİ / CARİ SATIRI ESKİ YOLDAN DOKUNULMAZ. 'hakedis-duzeltme:' önekli istek ayrılmıştır; bu fişler ve ek'inde duzeltmeId taşıyan
-- cari satırları yalnız düzeltme kesinleştirmesinden doğar ve hiçbir yolla (fis_iptal dahil) değiştirilemez / iptal edilemez — karşı düzeltme
-- yeni belgedir (235 §2.5). Ad "a2_": M4 (a0_) ve M4-3 (a1_) korumalarından sonra, S-3'ten (aa_) önce.
create function public.stk2_a4d_fis_koru() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if coalesce(current_setting('stk2.a4d', true), '') = '1' then
    return case when tg_op = 'DELETE' then old else new end;
  end if;
  if tg_table_name = 'stk_fis' then
    if tg_op <> 'DELETE' and coalesce(new.istek, '') like 'hakedis-duzeltme:%' then
      raise exception 'Hakediş düzeltme anahtarı ayrılmıştır: düzeltme fişi yalnız düzeltme kesinleştirmesiyle yazılır — kayıt yapılmadı' using errcode = 'M2457';
    end if;
    if tg_op <> 'INSERT' and (coalesce(old.istek, '') like 'hakedis-duzeltme:%' or exists (select 1 from public.stk2_mali_duzeltme_fis m where m.stk_fis_id = old.id)) then
      raise exception 'Hakediş düzeltme fişi % değiştirilemez / iptal edilemez — karşı düzeltme yeni belgedir; kayıt yapılmadı', old.id using errcode = 'M2457';
    end if;
    return case when tg_op = 'DELETE' then old else new end;
  end if;
  if tg_op <> 'INSERT' and ((old.ek ? 'duzeltmeId') or exists (select 1 from public.stk2_mali_duzeltme_fis m where m.car_hareket_id = old.id or m.stk_fis_id = old.fis_id)) then
    raise exception 'Hakediş düzeltme cari satırı % değiştirilemez / iptal edilemez — kayıt yapılmadı', old.id using errcode = 'M2457';
  end if;
  if tg_op <> 'DELETE' and ((new.ek ? 'duzeltmeId')
     or exists (select 1 from public.stk_fis f where f.id = new.fis_id and coalesce(f.istek, '') like 'hakedis-duzeltme:%')) then
    raise exception 'Hakediş düzeltme cari satırı yalnız düzeltme kesinleştirmesiyle yazılır — kayıt yapılmadı' using errcode = 'M2457';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
create trigger a2_stk2_a4d_fis_koru before insert or update or delete on public.stk_fis for each row execute function public.stk2_a4d_fis_koru();
create trigger a2_stk2_a4d_fis_koru before insert or update or delete on public.car_hareket for each row execute function public.stk2_a4d_fis_koru();

-- ───────────────────────────── 3. HESAP YARDIMCILARI ─────────────────────────────
-- Kaynak satırın KESİN düzeltmelerden sonraki net hâli (yukarıdaki NET HESAP). Yalnız kesin hakedişin geçerli satırı için anlamlıdır.
create function public.stk2_a4d_net(p_satir text, out net_miktar numeric, out net_tutar numeric, out birim_ucret numeric)
language sql stable security definer set search_path = public, pg_temp as $$
  select s.miktar - coalesce((select sum(k.miktar) from public.stk2_hakedis_duzeltme_kalem k join public.stk2_hakedis_duzeltme d on d.id = k.duzeltme_id
                               where k.kaynak_satir_id = s.id and d.durum = 'kesin'), 0),
         s.tutar + coalesce((select sum(k.tutar_fark) from public.stk2_hakedis_duzeltme_kalem k join public.stk2_hakedis_duzeltme d on d.id = k.duzeltme_id
                              where k.kaynak_satir_id = s.id and d.durum = 'kesin'), 0),
         coalesce((select k.yeni_birim_ucret from public.stk2_hakedis_duzeltme_kalem k join public.stk2_hakedis_duzeltme d on d.id = k.duzeltme_id
                    where k.kaynak_satir_id = s.id and d.durum = 'kesin' and k.yeni_birim_ucret is not null order by d.onay_zamani desc, d.id desc limit 1),
                  s.birim_ucret)
    from public.stk2_hakedis_satir s where s.id = p_satir
$$;

-- Bir işçilik kaydının kesin hakedişlerde NET payı kalan satırları (teslim türünün kalem kümesi; kayıt korumasının ölçütü).
create function public.stk2_a4d_kayit_kesin(p_kayit text)
  returns table (satir_id text, hakedis_id text, net_miktar numeric, net_tutar numeric, birim_ucret numeric)
language sql stable security definer set search_path = public, pg_temp as $$
  select s.id, s.hakedis_id, n.net_miktar, n.net_tutar, n.birim_ucret
    from public.stk2_hakedis_satir s join public.stk2_hakedis h on h.id = s.hakedis_id
    cross join lateral public.stk2_a4d_net(s.id) n
   where s.kayit_id = p_kayit and s.durum = 'gecerli' and h.durum = 'kesin' and n.net_miktar > 0
   order by s.id
$$;

-- Kalem hesabı (tek kaynak). p_miktar: miktar_eksi için istenen; p_yeni: fiyat türleri için yeni birim ücret. Kural ihlalinde açık hata.
create function public.stk2_a4d_hesap(p_tur text, p_satir text, p_miktar numeric, p_yeni numeric,
  out net_miktar numeric, out net_tutar numeric, out birim_ucret numeric, out miktar numeric, out tutar_fark numeric)
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_adim numeric;
begin
  select n.net_miktar, n.net_tutar, n.birim_ucret into net_miktar, net_tutar, birim_ucret from public.stk2_a4d_net(p_satir) n;
  if p_tur = 'teslim_geri_alma' then
    miktar := net_miktar; tutar_fark := -net_tutar;
  elsif p_tur = 'miktar_eksi' then
    if p_miktar is null or p_miktar <= 0 then raise exception 'Kalem %: miktar sıfırdan büyük olmalı', p_satir using errcode = 'M2453'; end if;
    if p_miktar > net_miktar then
      raise exception 'Kalem %: düşülecek miktar (%) satırın kalan net miktarını (%) aşıyor — önceki düzeltmeler sayıldı; kayıt yapılmadı', p_satir,
        trim_scale(p_miktar), trim_scale(net_miktar) using errcode = 'M2452';
    end if;
    select e.miktar_adim into v_adim from public.stk2_hakedis_satir s join public.stk2_iscilik_sinif e on e.kayit_id = s.kayit_id where s.id = p_satir;
    if v_adim is null or mod(p_miktar, v_adim) <> 0 then
      raise exception 'Kalem %: miktar teslimde sabitlenen miktar adımının (%) katı olmalı', p_satir, coalesce(trim_scale(v_adim)::text, 'yok') using errcode = 'M2453';
    end if;
    miktar := p_miktar;
    tutar_fark := -(case when p_miktar = net_miktar then net_tutar else least(round(p_miktar * birim_ucret, 2), net_tutar) end);
  elsif p_tur in ('fiyat_eksi', 'fiyat_arti') then
    if net_miktar <= 0 then
      raise exception 'Kalem %: satırın net miktarı kalmadı — fiyat farkı yazılamaz (yeni iş miktarı yaratılmaz)', p_satir using errcode = 'M2452';
    end if;
    if p_yeni is null or p_yeni < 0 or p_yeni <> round(p_yeni, 4) then
      raise exception 'Kalem %: yeni birim ücret sıfır ya da pozitif, en çok 4 ondalık olmalı', p_satir using errcode = 'M2453';
    end if;
    miktar := 0;
    tutar_fark := round(net_miktar * p_yeni, 2) - net_tutar;
    if p_tur = 'fiyat_eksi' and not (p_yeni < birim_ucret and tutar_fark < 0) then
      raise exception 'Kalem %: eksi fiyat farkında yeni birim ücret (%) geçerli ücretten (%) düşük olmalı ve tutar azalmalı', p_satir, trim_scale(p_yeni),
        trim_scale(birim_ucret) using errcode = 'M2453';
    end if;
    if p_tur = 'fiyat_arti' and not (p_yeni > birim_ucret and tutar_fark > 0) then
      raise exception 'Kalem %: artı fiyat farkında yeni birim ücret (%) geçerli ücretten (%) yüksek olmalı ve tutar artmalı', p_satir, trim_scale(p_yeni),
        trim_scale(birim_ucret) using errcode = 'M2453';
    end if;
  else
    raise exception 'Düzeltme türü geçersiz: %', coalesce(p_tur, '(boş)') using errcode = 'M2453';
  end if;
end $$;

-- ÇALIŞAN CARİ BAKİYESİ — istemcinin TEK bakiye kuralının sunucu karşılığı (src/200-cari-sabit.jsx cariBakiyeleri + cariDefterHareketleri +
-- defterKapsar + hareketDefterde; okuma car_eski_hareketler_g gibi iptal satırı dışarıda bırakır). Bir BAKIŞ ('Genel' / 'Resmi') için:
--   * kapsam: cari_id, iptal değil, kaydın defteri (boşsa Genel) bakışla aynı ya da 'Muhasebe' (Muhasebe kaydı iki deftere de girer);
--   * tutar / para birimi: Resmi bakışında kayıt ek.resmiPB (dolu) + ek.resmiTutar (boş değil) taşıyorsa ONLAR, yoksa asıl tutar /
--     para_birimi (boşsa TRY);
--   * para birimi başına Σ (Borç ise +, değilse −); 1e-6'ya yuvarlanınca sıfır olan para birimi düşer (istemci stokYuvarla).
-- Sonuç: {bakis, durum: 'hesaplandi', para_birimi: 'TRY', once} ya da {bakis, durum: 'hesaplanamiyor', neden}. HESAPLANAMIYOR:
--   (a) kapsamda TRY dışı sıfır olmayan bakiye var — kur çevrimi yapılmaz, TRY ile toplanmaz (istemci de para birimlerini ayrı gösterir;
--       hakediş düzeltmesi TRY olduğundan tek "çalışandan alacak / çalışana borç" hükmü verilemez);
--   (b) Resmi bakışında resmiTutar sayı değil (istemci bunu metin olarak toplar — anlamsız sonuç; sunucu üretmez).
-- Tutarlar ya da para birimi adları dışında hiçbir şey açıklanmaz.
create function public.stk2_a4d_bakiye(p_cari text, p_bakis text) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  with r as (
    select c.yon,
           (p_bakis = 'Resmi' and nullif(c.ek ->> 'resmiPB', '') is not null and coalesce(jsonb_typeof(c.ek -> 'resmiTutar'), 'null') <> 'null') resmi,
           c.tutar, coalesce(nullif(c.para_birimi, ''), 'TRY') pb, c.ek
      from public.car_hareket c
     where c.cari_id = p_cari and not coalesce(c.iptal, false) and coalesce(nullif(c.defter, ''), 'Genel') in (p_bakis, 'Muhasebe')
  ), t as (
    select case when resmi then (case when jsonb_typeof(ek -> 'resmiTutar') = 'number' then (ek ->> 'resmiTutar')::numeric end) else tutar end tutar,
           case when resmi then ek ->> 'resmiPB' else pb end pb, yon, resmi and jsonb_typeof(ek -> 'resmiTutar') <> 'number' okunamaz
      from r
  ), pbs as (
    select pb, round(sum(case when yon = 'Borç' then tutar else -tutar end), 6) b from t where not okunamaz group by pb
  )
  select case
    when exists (select 1 from t where okunamaz) then
      jsonb_build_object('bakis', p_bakis, 'durum', 'hesaplanamiyor',
        'neden', 'Resmi tutarı sayı olarak okunamayan Muhasebe kaydı var')
    when exists (select 1 from pbs where pb <> 'TRY' and b <> 0) then
      jsonb_build_object('bakis', p_bakis, 'durum', 'hesaplanamiyor',
        'neden', format('Carinin bu kapsamda TRY dışı bakiyesi var (%s); kur çevrimi yapılmaz, TRY ile toplanmaz',
          (select string_agg(pb, ', ' order by pb) from pbs where pb <> 'TRY' and b <> 0)))
    else jsonb_build_object('bakis', p_bakis, 'durum', 'hesaplandi', 'para_birimi', 'TRY',
      'once', trim_scale(coalesce((select b from pbs where pb = 'TRY'), 0)))
  end
$$;
-- Kaynak defterin bakışları: Genel → [Genel]; Resmi → [Resmi]; Muhasebe → [Genel, Resmi] (Muhasebe kaydı iki deftere de girer; ayrı ayrı).
-- p_fark verilirse hesaplanan bakışa 'sonra' = once − fark eklenir (eksi fark Borç yazar → bakiye artar; artı fark Alacak → azalır).
create function public.stk2_a4d_bakislar(p_cari text, p_defter text, p_fark numeric) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_agg(case when x ->> 'durum' = 'hesaplandi' then x || jsonb_build_object('sonra', trim_scale((x ->> 'once')::numeric - p_fark)) else x end
                   order by o)
    from (select public.stk2_a4d_bakiye(p_cari, v.b) x, v.o
            from (values ('Genel', 1), ('Resmi', 2)) v (b, o)
           where p_defter = v.b or p_defter = 'Muhasebe') y
$$;

-- Yetkiler. Hazırla / iptal: hakedis.duzelt + ücret görme + işçilik belgesi (S-1). Kesinleştir / red: stk2_a4o_yetki (onay + ücret + belge).
-- Okuma: ikisinden biri.
create function public.stk2_a4d_yetki() returns void
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform public.stk2_yetki(array['hakedis'], 'duzelt');
  perform public.stk2_yetki(array['ucret'], 'gor');
  perform public.stk2_a4_iscilik_belge();
end $$;
create function public.stk2_a4d_okur_yetki() returns void
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if auth.jwt() is not null and auth.jwt() ->> 'role' is distinct from 'service_role'
     and not coalesce(public.yetki_var_mi(array['hakedis'], 'duzelt'), false) and not coalesce(public.yetki_var_mi(array['hakedis'], 'onayla'), false) then
    raise exception 'Bu işlem için yetkiniz yok (gereken: hakedis modülünde duzelt ya da onayla)' using errcode = '42501';
  end if;
  perform public.stk2_yetki(array['ucret'], 'gor');
  perform public.stk2_a4_iscilik_belge();
end $$;
-- Talep açma: A3 teslim geri almasının yetkisi (stok.silme + uretim.teslim_al; stk2_uretim_geri_al ile aynı) + Üretim görüntüleme.
-- Tutar görmez (talep tutar taşımaz).
create function public.stk2_a4d_talep_yetki() returns void
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform public.stk2_yetki(array['stok'], 'silme');
  perform public.stk2_yetki(array['uretim'], 'teslim_al');
end $$;

-- Düzeltmenin kalemleri — kesinleştirme / önizleme için tek kaynak.
create function public.stk2_a4d_kalemler(p_id text)
  returns table (kalem_id text, kaynak_hakedis_id text, kaynak_satir_id text, kayit_id text, net_miktar_once numeric, net_tutar_once numeric,
    birim_ucret_once numeric, miktar numeric, yeni_birim_ucret numeric, tutar_fark numeric)
language sql stable security definer set search_path = public, pg_temp as $$
  select k.id, k.kaynak_hakedis_id, k.kaynak_satir_id, k.kayit_id, k.net_miktar_once, k.net_tutar_once, k.birim_ucret_once, k.miktar,
         k.yeni_birim_ucret, k.tutar_fark
    from public.stk2_hakedis_duzeltme_kalem k where k.duzeltme_id = p_id order by k.kaynak_satir_id
$$;

-- Defter özeti (önizleme ve görülen içerik): kaynak mali fişin defteri başına [defter, Σ fark, bakışlar (ŞU ANKİ bakiye ve sonrası ya da
-- "hesaplanamiyor")].
create function public.stk2_a4d_defterler(p_id text) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_array(g.defter, g.fark,
           public.stk2_a4d_bakislar((select personel_id from public.stk2_hakedis_duzeltme where id = p_id), g.defter, g.fark)) order by g.defter), '[]'::jsonb)
    from (select m.defter, sum(k.tutar_fark) fark from public.stk2_a4d_kalemler(p_id) k
            join public.stk2_hakedis h on h.id = k.kaynak_hakedis_id join public.stk2_mali_fis m on m.id = h.mali_fis_id group by m.defter) g
$$;

-- Kesinleştirme ENGELLERİ (önizleme ve kesinleştirme aynı listeyi kullanır). kod / neden; tutar iletide yok.
create function public.stk2_a4d_engeller(p_id text) returns table (kod text, neden text)
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  d public.stk2_hakedis_duzeltme;
  k record;
  x record;
  v_kume text[];
  v_islem public.stk2_uretim_islem;
begin
  select * into d from public.stk2_hakedis_duzeltme where id = p_id;
  if not found then kod := 'M2450'; neden := format('Düzeltme belgesi bulunamadı: %s', coalesce(p_id, '(boş)')); return next; return; end if;
  if d.durum <> 'taslak' then
    kod := 'M2450'; neden := format('Düzeltme belgesi %s %s — kesinleştirilemez / reddedilemez', d.id,
      case d.durum when 'kesin' then 'zaten kesinleşti' when 'reddedildi' then 'reddedilmiş' else 'iptal edilmiş' end);
    return next; return;
  end if;
  for k in select * from public.stk2_a4d_kalemler(d.id) loop
    if (select h.durum from public.stk2_hakedis h where h.id = k.kaynak_hakedis_id) is distinct from 'kesin' then
      kod := 'M2450'; neden := format('Kaynak hakediş %s kesin değil', k.kaynak_hakedis_id); return next; continue;
    end if;
    begin
      select * into x from public.stk2_a4d_hesap(d.tur, k.kaynak_satir_id, k.miktar, k.yeni_birim_ucret);
    exception when others then
      kod := 'M2451'; neden := format('Kaynak satır %s artık bu düzeltmeyi kaldırmıyor (araya başka kesin düzeltme girdi): %s', k.kaynak_satir_id, sqlerrm);
      return next; continue;
    end;
    if (x.net_miktar, x.net_tutar, x.birim_ucret, x.miktar, x.tutar_fark)
       is distinct from (k.net_miktar_once, k.net_tutar_once, k.birim_ucret_once, k.miktar, k.tutar_fark) then
      kod := 'M2451'; neden := format('Kaynak satır %s hazırlamadan sonra başka bir kesin düzeltmeyle değişti — bu taslak bayat; iptal edip yeniden hazırlayın',
        k.kaynak_satir_id);
      return next;
    end if;
  end loop;
  if d.tur = 'teslim_geri_alma' then
    select * into v_islem from public.stk2_uretim_islem where id = d.islem_id;
    if v_islem.iptal then kod := 'M2454'; neden := format('Teslim işlemi %s zaten geri alınmış', d.islem_id); return next; end if;
    select coalesce(array_agg(z.satir_id order by z.satir_id), '{}') into v_kume from public.stk2_a4d_kayit_kesin(d.kayit_id) z;
    if v_kume is distinct from (select coalesce(array_agg(k2.kaynak_satir_id order by k2.kaynak_satir_id), '{}') from public.stk2_a4d_kalemler(d.id) k2) then
      kod := 'M2451'; neden := 'Teslimin kesin hakediş payları hazırlamadan sonra değişti (yeni kesin hakediş ya da düzeltme) — bu taslak bayat; iptal edip yeniden hazırlayın';
      return next;
    end if;
  end if;
  if not exists (select 1 from public.cariler c where c.id = d.personel_id) then
    kod := 'M2459'; neden := format('Çalışanın cari kaydı bulunamadı: %s', d.personel_id); return next;
  end if;
end $$;

-- Görülen içerik: {kalemler: [[kalem_id, kaynak_satir_id, miktar, tutar_fark], …], defterler: [[defter, fark, bakışlar], …],
-- toplam}. Sunucunun güncel hesabıyla BİREBİR mi (sayılar sayı olarak; bakiye dahil — S-4 gösterimi görülen içeriğin parçası).
create function public.stk2_a4d_gorulen(p_id text) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'kalemler', (select coalesce(jsonb_agg(jsonb_build_array(k.kalem_id, k.kaynak_satir_id, k.miktar, k.tutar_fark) order by k.kaynak_satir_id), '[]'::jsonb)
                   from public.stk2_a4d_kalemler(p_id) k),
    'defterler', public.stk2_a4d_defterler(p_id),
    'toplam', (select coalesce(sum(k.tutar_fark), 0) from public.stk2_a4d_kalemler(p_id) k))
$$;
create function public.stk2_a4d_gorulen_esit(p_id text, p_gorulen jsonb) returns boolean
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  g jsonb := public.stk2_a4d_gorulen(p_id);
  v_say int;
begin
  if jsonb_typeof(p_gorulen) is distinct from 'object' or jsonb_typeof(p_gorulen -> 'kalemler') is distinct from 'array'
     or jsonb_typeof(p_gorulen -> 'defterler') is distinct from 'array' or jsonb_typeof(p_gorulen -> 'toplam') is distinct from 'number' then
    return false;
  end if;
  if exists (select 1 from jsonb_array_elements(p_gorulen -> 'kalemler') x
              where jsonb_typeof(x) <> 'array' or jsonb_array_length(x) <> 4 or jsonb_typeof(x -> 2) <> 'number' or jsonb_typeof(x -> 3) <> 'number')
     or exists (select 1 from jsonb_array_elements(p_gorulen -> 'defterler') x
              where jsonb_typeof(x) <> 'array' or jsonb_array_length(x) <> 3 or jsonb_typeof(x -> 1) <> 'number' or jsonb_typeof(x -> 2) <> 'array') then
    return false;
  end if;
  if jsonb_array_length(p_gorulen -> 'kalemler') <> jsonb_array_length(g -> 'kalemler')
     or jsonb_array_length(p_gorulen -> 'defterler') <> jsonb_array_length(g -> 'defterler')
     or (p_gorulen ->> 'toplam')::numeric <> (g ->> 'toplam')::numeric then
    return false;
  end if;
  select count(*) into v_say from jsonb_array_elements(p_gorulen -> 'kalemler') x join jsonb_array_elements(g -> 'kalemler') y
    on x ->> 0 = y ->> 0 and x ->> 1 = y ->> 1 and (x ->> 2)::numeric = (y ->> 2)::numeric and (x ->> 3)::numeric = (y ->> 3)::numeric;
  if v_say <> jsonb_array_length(g -> 'kalemler') then return false; end if;
  select count(*) into v_say from jsonb_array_elements(p_gorulen -> 'defterler') x join jsonb_array_elements(g -> 'defterler') y
    on x ->> 0 = y ->> 0 and (x ->> 1)::numeric = (y ->> 1)::numeric and (x -> 2) = (y -> 2); -- bakışlar: jsonb eşitliği (sayılar sayı olarak)
  return v_say = jsonb_array_length(g -> 'defterler');
end $$;

-- DAR İÇ YAZICI (M4-3 stk2_a4o_fis_yaz kalıbı; aynı fiş no / kapı / sütunlar; car_yaz'ın 7 modül kuralı yerine çağıranın onay yetkisi).
-- Yalnız düzeltme bayrağı (stk2.a4d) ve 'hakedis-duzeltme:' anahtarıyla; uygulama rollerine kapalı.
create function public.stk2_a4d_fis_yaz(p_fis jsonb, p_car jsonb, p_istek text) returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  fid text;
begin
  if coalesce(current_setting('stk2.a4d', true), '') <> '1' or p_istek is null or p_istek not like 'hakedis-duzeltme:%' then
    raise exception 'Hakediş düzeltme fişi yalnız düzeltme kesinleştirmesiyle yazılır — kayıt yapılmadı' using errcode = 'M2457';
  end if;
  perform public.v2_yazma_acik('cari');
  if (p_fis ->> 'defter') is null or (p_fis ->> 'defter') not in ('Genel', 'Resmi', 'Muhasebe') or (p_car ->> 'defter') is distinct from (p_fis ->> 'defter')
     or (p_car ->> 'yon') not in ('Borç', 'Alacak') then
    raise exception 'Düzeltme defteri / yönü geçersiz ya da başlık / cari satırı ayrışıyor — kayıt yapılmadı' using errcode = 'M2456';
  end if;
  fid := public.fis_no_al('İŞ');
  perform set_config('fis.kapi', 'acik', true);
  perform set_config('fis.aktif', fid, true);
  insert into public.stk_fis (id, aile, onek, istek, tur, kaynak, tarih, cari_id, siparis_id, siparis_no, uretim_id, aciklama,
                              kullanici, olusturan, ek, defter, kasa_hesap_id, para_birimi, kur, tutar, kdv, kalemler)
  values (fid, 'para', 'İŞ', p_istek, 'İşçilik', 'hakedis_duzeltme', now(), p_fis ->> 'cariId', null, null, null, p_fis ->> 'aciklama',
          null, lower(auth.jwt() ->> 'email'), p_fis -> 'ek', p_fis ->> 'defter', null, 'TRY', null, (p_fis ->> 'tutar')::numeric, null, '[]'::jsonb);
  insert into public.car_hareket (id, cari_id, tarih, zaman, yon, tutar, para_birimi, odeme_sekli, vade, defter, fis_no,
                                  siparis_no, uretim_id, urun_ad, renk, aciklama, ek, olusturan)
  values (p_car ->> 'id', p_car ->> 'cari_id', p_car ->> 'tarih', p_car ->> 'zaman', p_car ->> 'yon', (p_car ->> 'tutar')::numeric, 'TRY', null, null,
          p_car ->> 'defter', fid, null, null, null, null, p_car ->> 'aciklama', p_car -> 'ek', lower(auth.jwt() ->> 'email'));
  if not exists (select 1 from public.car_hareket where fis_id = fid) then
    raise exception 'Para fişinde cari satırı yok (İşçilik düzeltme)' using errcode = '23514';
  end if;
  perform set_config('fis.aktif', '', true);
  perform set_config('fis.kapi', '', true);
  return fid;
end $$;

-- ───────────────────────────── 4. DİLİM 2 / 3 DEĞİŞİKLİKLERİ ─────────────────────────────
create or replace function public.stk2_a4o_kayit_koru() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_hk text;
begin
  -- M4-4: ölçüt kesin hakedişteki NET pay (kesin düzeltmeler sayılır). Net pay sıfır değilse kayıt değişmez (M2437, M4-3 ile aynı);
  -- düzeltmeyle birlikte geri alma yolu iletide adlandırılır. Net pay sıfırsa (bütün kesin payı kesin düzeltmeyle ters yazılmış) serbest.
  select string_agg(distinct z.hakedis_id, ', ' order by z.hakedis_id) into v_hk from public.stk2_a4d_kayit_kesin(old.id) z;
  if v_hk is not null and (tg_op = 'DELETE' or to_jsonb(new) is distinct from to_jsonb(old)) then
    raise exception 'Bu teslim kesinleşmiş hakedişe (hakediş %) bağlı — tek başına geri alınamaz / değiştirilemez. Düzeltme belgesi (teslim geri alma türü) ile birlikte geri alınır ya da iptal talebi açılır; kayıt yapılmadı',
      v_hk using errcode = 'M2437';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;

create or replace function public.stk2_a4h_kayit_iptal() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  s record;
  v_neden text;
  v_durum text;
begin
  if not (new.iptal and not old.iptal) then return null; end if;
  for s in select x.id, x.hakedis_id, x.miktar, x.tutar from public.stk2_hakedis_satir x
            where x.kayit_id = new.id and x.durum = 'gecerli' order by x.hakedis_id, x.id loop
    -- M4-4: kesin hakediş satırı DEĞİŞMEZ; net payı kesin düzeltmeyle sıfırlanmışsa atlanır (kilit yok — kesin satır dondurulmuştur),
    -- sıfırlanmamışsa yine M2437 (savunma: kayıt koruması bunu zaten önce yakalar).
    select h.durum into v_durum from public.stk2_hakedis h where h.id = s.hakedis_id;
    if v_durum = 'kesin' then
      if (select n.net_miktar from public.stk2_a4d_net(s.id) n) = 0 then continue; end if;
      raise exception 'Teslim (işçilik kaydı %) kesin hakedişte net payı olan bir satırda — düzeltme belgesi gerekir', new.id using errcode = 'M2437';
    end if;
    if (select h.durum from public.stk2_hakedis h where h.id = s.hakedis_id for update) <> 'taslak' then
      raise exception 'Teslim (işçilik kaydı %) taslak dışındaki bir hakedişte — bu yolla geri alınamaz (düzeltme belgesi gerekir)', new.id
        using errcode = 'M2437';
    end if;
    v_neden := format('Teslim geri alındı (işçilik kaydı %s) — pay taslaktan düştü; yeniden kontrol gerekli', new.id);
    perform set_config('stk2.a4h', '1', true);
    update public.stk2_hakedis_satir set durum = 'dustu', guncelleme = now() where id = s.id;
    update public.stk2_hakedis set degisti = true, degisti_neden = v_neden, surum = surum + 1, guncelleme = now() where id = s.hakedis_id;
    insert into public.stk2_hakedis_iz (hakedis_id, satir_id, olay, eski, gerekce)
      values (s.hakedis_id, s.id, 'satir_dustu', jsonb_build_object('kayit_id', new.id, 'miktar', s.miktar, 'tutar', s.tutar), v_neden);
  end loop;
  return null;
end $$;

-- ───────────────────────────── 5. HAZIRLA (S-1: hakedis.duzelt) ─────────────────────────────
-- Yük: teslim türünde {istek, tur: 'teslim_geri_alma', islem_id, gerekce}; diğerlerinde {istek, tur, gerekce, kalemler: [{kaynak_satir_id,
-- miktar} (miktar_eksi) | {kaynak_satir_id, yeni_birim_ucret} (fiyat_*)]}. Tutar / net / cari / defter istemciden GELMEZ; sunucu hesaplar.
-- Dönüş: {duzeltme_id, surum, istek}. Hazırlama kilit almaz ve hiçbir mali / stok kaydı yazmaz (yalnız taslak); doğruluk kesinleştirmede
-- kilit altında yeniden hesaplanır.
create function public.stk2_hakedis_duzeltme_hazirla(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_onceki jsonb;
  v_tur text;
  v_gerekce text;
  v_id text := 'hkz-' || replace(gen_random_uuid()::text, '-', '');
  v_kisi text;
  v_islem public.stk2_uretim_islem;
  v_kayit text;
  r record;
  x record;
  v_satir text;
  v_n int := 0;
  v_top numeric := 0;
  v_alanlar text[];
begin
  perform public.stk2_a4d_yetki();
  v_tur := p ->> 'tur';
  v_alanlar := case when v_tur = 'teslim_geri_alma' then array['tur', 'islem_id', 'gerekce'] else array['tur', 'gerekce', 'kalemler'] end;
  v_onceki := public.stk2_a4h_istek(p, 'duzeltme_hazirla', v_alanlar);
  if v_onceki is not null then return v_onceki; end if;
  if v_tur is null or v_tur not in ('teslim_geri_alma', 'miktar_eksi', 'fiyat_eksi', 'fiyat_arti') then
    raise exception 'Düzeltme türü teslim_geri_alma / miktar_eksi / fiyat_eksi / fiyat_arti olmalı' using errcode = 'M2453';
  end if;
  v_gerekce := public.stk2_a4h_metin(p, 'gerekce', 'Düzeltme gerekçesi');
  perform set_config('stk2.a4d', '1', true);
  if v_tur = 'teslim_geri_alma' then
    select * into v_islem from public.stk2_uretim_islem where id = public.stk2_a4h_metin(p, 'islem_id', 'Teslim işlemi (islem_id)');
    if not found or v_islem.tur <> 'teslim_al' then
      raise exception 'Teslim işlemi bulunamadı ya da teslim değil: %', p ->> 'islem_id' using errcode = 'M2454';
    end if;
    if v_islem.iptal then raise exception 'Teslim işlemi % zaten geri alınmış', v_islem.id using errcode = 'M2454'; end if;
    select k.id, k.personel_id into v_kayit, v_kisi from public.stk2_iscilik_kayit k where k.islem_id = v_islem.id;
    if v_kayit is null or not exists (select 1 from public.stk2_a4d_kayit_kesin(v_kayit)) then
      raise exception 'Teslim % kesin hakedişte net payı olan bir işçilik kaydı taşımıyor — düzeltme gerekmez (olağan geri alma kullanılır)', v_islem.id
        using errcode = 'M2454';
    end if;
    insert into public.stk2_hakedis_duzeltme (id, istek, tur, personel_id, islem_id, kayit_id, gerekce)
      values (v_id, btrim(p ->> 'istek'), v_tur, v_kisi, v_islem.id, v_kayit, v_gerekce);
    for r in select * from public.stk2_a4d_kayit_kesin(v_kayit) loop
      select * into x from public.stk2_a4d_hesap(v_tur, r.satir_id, null, null);
      insert into public.stk2_hakedis_duzeltme_kalem (duzeltme_id, kaynak_hakedis_id, kaynak_satir_id, kayit_id, net_miktar_once, net_tutar_once,
          birim_ucret_once, miktar, yeni_birim_ucret, tutar_fark)
        values (v_id, r.hakedis_id, r.satir_id, v_kayit, x.net_miktar, x.net_tutar, x.birim_ucret, x.miktar, null, x.tutar_fark);
      v_n := v_n + 1; v_top := v_top + x.tutar_fark;
    end loop;
  else
    if jsonb_typeof(p -> 'kalemler') is distinct from 'array' or jsonb_array_length(p -> 'kalemler') = 0 then
      raise exception 'Kalemler zorunlu (boş olamaz)' using errcode = 'M2420';
    end if;
    for r in select e.value v, e.ordinality i from jsonb_array_elements(p -> 'kalemler') with ordinality e loop
      if jsonb_typeof(r.v) <> 'object' or exists (select 1 from jsonb_object_keys(r.v) k where k not in ('kaynak_satir_id',
          case when v_tur = 'miktar_eksi' then 'miktar' else 'yeni_birim_ucret' end)) then
        raise exception 'Kalem %: tanınmayan alan ya da biçim (beklenen kaynak_satir_id + %)', r.i, case when v_tur = 'miktar_eksi' then 'miktar' else 'yeni_birim_ucret' end
          using errcode = 'M2420';
      end if;
      v_satir := nullif(btrim(coalesce(r.v ->> 'kaynak_satir_id', '')), '');
      if v_satir is null or not exists (select 1 from public.stk2_hakedis_satir s join public.stk2_hakedis h on h.id = s.hakedis_id
                                          where s.id = v_satir and s.durum = 'gecerli' and h.durum = 'kesin') then
        raise exception 'Kalem %: kaynak satır kesin hakedişin geçerli satırı değil: %', r.i, coalesce(v_satir, '(boş)') using errcode = 'M2450';
      end if;
      if v_n = 0 then
        select h.personel_id into v_kisi from public.stk2_hakedis_satir s join public.stk2_hakedis h on h.id = s.hakedis_id where s.id = v_satir;
        insert into public.stk2_hakedis_duzeltme (id, istek, tur, personel_id, gerekce) values (v_id, btrim(p ->> 'istek'), v_tur, v_kisi, v_gerekce);
      elsif (select h.personel_id from public.stk2_hakedis_satir s join public.stk2_hakedis h on h.id = s.hakedis_id where s.id = v_satir) is distinct from v_kisi then
        raise exception 'Kalem %: başka çalışanın hakedişi — bir düzeltme belgesi tek çalışan içindir', r.i using errcode = 'M2459';
      end if;
      if exists (select 1 from public.stk2_hakedis_duzeltme_kalem k where k.duzeltme_id = v_id and k.kaynak_satir_id = v_satir) then
        raise exception 'Kalem %: aynı kaynak satır iki kez', r.i using errcode = 'M2453';
      end if;
      if v_tur = 'miktar_eksi' and jsonb_typeof(r.v -> 'miktar') is distinct from 'number' then
        raise exception 'Kalem %: miktar sayı olmalı', r.i using errcode = 'M2420';
      end if;
      if v_tur <> 'miktar_eksi' and jsonb_typeof(r.v -> 'yeni_birim_ucret') is distinct from 'number' then
        raise exception 'Kalem %: yeni_birim_ucret sayı olmalı', r.i using errcode = 'M2420';
      end if;
      select * into x from public.stk2_a4d_hesap(v_tur, v_satir, (r.v ->> 'miktar')::numeric, (r.v ->> 'yeni_birim_ucret')::numeric);
      insert into public.stk2_hakedis_duzeltme_kalem (duzeltme_id, kaynak_hakedis_id, kaynak_satir_id, kayit_id, net_miktar_once, net_tutar_once,
          birim_ucret_once, miktar, yeni_birim_ucret, tutar_fark)
        select v_id, s.hakedis_id, s.id, s.kayit_id, x.net_miktar, x.net_tutar, x.birim_ucret, x.miktar,
               case when v_tur <> 'miktar_eksi' then (r.v ->> 'yeni_birim_ucret')::numeric end, x.tutar_fark
          from public.stk2_hakedis_satir s where s.id = v_satir;
      v_n := v_n + 1; v_top := v_top + x.tutar_fark;
    end loop;
    if v_top = 0 then
      raise exception 'Düzeltmenin toplam tutar farkı sıfır — sıfır tutarlı düzeltme belgesi yazılmaz' using errcode = 'M2452';
    end if;
  end if;
  return public.stk2_a4h_istek_kapat(p, 'duzeltme_hazirla', jsonb_build_object('duzeltme_id', v_id, 'surum', 1, 'istek', btrim(p ->> 'istek')));
end $$;

-- ───────────────────────────── 6. KESİNLEŞTİR (S-1: onay + görüntüleme; S-3; S-6; S-7) ─────────────────────────────
-- Yük: {istek, duzeltme_id, surum, gorulen}. SIRA: yetki → Tanımlar FOR SHARE (M4-3 ile aynı neden) → yetki → istek defteri → belge kilidi →
-- durum / sürüm → KAYNAK HAKEDİŞLER (kimlik sırasıyla FOR UPDATE: aynı kaynağa dokunan bütün düzeltmeler sıraya girer — çift düzeltme yok) →
-- engeller (kilit altında yeniden hesap; bayat M2451) → görülen içerik → yazma: belge kesin → kaynak hakediş başına İŞ fişi + tek cari satırı
-- (Σ fark ≠ 0 ise) + mali düzeltme fişi → teslim türünde açık talepler 'karsilandi' + A3 geri alma (aynı işlem) → iç denetim → son yetki →
-- istek kapat. Herhangi bir adım düşerse HİÇBİR ŞEY yazılmaz.
-- Teslim türünde A3 geri alması KESİNLEŞTİRENİN kendi yetkisiyle çalışır (stok.silme + uretim.teslim_al; BENİM SEÇİMİM: yetki aktarımı yok).
create function public.stk2_hakedis_duzeltme_kesinlestir(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_onceki jsonb;
  v_surum int;
  v_id text;
  d public.stk2_hakedis_duzeltme;
  e record;
  g record;
  v_simdi timestamptz := now();
  v_gun date := (now() at time zone 'Europe/Istanbul')::date;
  v_mdf text;
  v_car text;
  v_fis text;
  v_olay text;
  v_aciklama text;
  v_ek jsonb;
  v_yon text;
  v_bakiye jsonb;
  v_fisler jsonb := '[]'::jsonb;
  v_geri jsonb;
  v_talep int := 0;
begin
  perform public.stk2_a4o_yetki();
  perform 1 from public.tanimlar where id = 'tekil' for share;
  perform public.stk2_a4o_yetki();
  v_onceki := public.stk2_a4h_istek(p, 'duzeltme_kesinlestir', array['duzeltme_id', 'surum', 'gorulen']);
  if v_onceki is not null then return v_onceki; end if;
  v_surum := public.stk2_a4h_surum(p);
  v_id := public.stk2_a4h_metin(p, 'duzeltme_id', 'Düzeltme belgesi (duzeltme_id)');
  select * into d from public.stk2_hakedis_duzeltme where id = v_id for update;
  if not found then raise exception 'Düzeltme belgesi bulunamadı: %', v_id using errcode = 'M2450'; end if;
  if d.durum <> 'taslak' then
    raise exception 'Düzeltme belgesi % %: kesinleştirilemez — kayıt yapılmadı', d.id,
      case d.durum when 'kesin' then 'zaten kesinleşti' when 'reddedildi' then 'reddedilmiş' else 'iptal edilmiş' end using errcode = 'M2450';
  end if;
  if d.surum <> v_surum then
    raise exception 'Düzeltme belgesi siz bakarken değişti (ekranın sürümü %, güncel %) — yeniden okuyun; kayıt yapılmadı', v_surum, d.surum using errcode = 'M2451';
  end if;
  -- KİLİT SIRASI (A3 ve M4-3 ile aynı yön; kilitlenme yok): teslim işlemi (A3 geri alma: işlem → … → kayıt) → işçilik kayıtları (M4-3 onay:
  -- kayıt → hakediş; kimlik sırasıyla) → kaynak hakedişler (kimlik sırasıyla). Kayıt kilidi aynı teslimin yeni payının onayıyla bu işlemi
  -- SIRAYA sokar: onay önce kesinleşirse aşağıdaki engel denetimi yeni kesin payı görür (M2451, bayat); düzeltme önce kesinleşirse onay
  -- düşen taslak payı görür (M4-3: bayat).
  if d.tur = 'teslim_geri_alma' then
    perform 1 from public.stk2_uretim_islem where id = d.islem_id for update;
  end if;
  perform 1 from public.stk2_iscilik_kayit x
    where x.id in (select k.kayit_id from public.stk2_a4d_kalemler(d.id) k union select d.kayit_id where d.kayit_id is not null)
    order by x.id for update;
  perform 1 from public.stk2_hakedis h where h.id in (select k.kaynak_hakedis_id from public.stk2_a4d_kalemler(d.id) k) order by h.id for update;
  select * into e from public.stk2_a4d_engeller(d.id) limit 1;
  if found then raise exception '% — kesinleşmedi, kayıt yapılmadı', e.neden using errcode = e.kod; end if;
  if not public.stk2_a4d_gorulen_esit(d.id, p -> 'gorulen') then
    raise exception 'Ekranın gördüğü kalemler / tutarlar / cari bakiyesi düzeltmenin güncel hâliyle aynı değil — bayat önizleme; yeniden okuyun, kayıt yapılmadı'
      using errcode = 'M2451';
  end if;

  perform set_config('stk2.a4d', '1', true);
  update public.stk2_hakedis_duzeltme set durum = 'kesin', surum = 2, onaylayan = auth.uid(), onay_zamani = v_simdi where id = d.id;
  for g in select k.kaynak_hakedis_id hid, h.mali_fis_id mf, m.defter, sum(k.tutar_fark) fark
             from public.stk2_a4d_kalemler(d.id) k join public.stk2_hakedis h on h.id = k.kaynak_hakedis_id join public.stk2_mali_fis m on m.id = h.mali_fis_id
            group by k.kaynak_hakedis_id, h.mali_fis_id, m.defter order by k.kaynak_hakedis_id loop
    continue when g.fark = 0;
    v_mdf := 'mdf-' || replace(gen_random_uuid()::text, '-', '');
    v_car := 'car-' || v_mdf;
    v_olay := 'hakedis-duzeltme:' || d.id || ':' || g.hid;
    v_yon := case when g.fark < 0 then 'Borç' else 'Alacak' end;
    v_aciklama := format('İşçilik hakedişi düzeltmesi %s (kaynak hakediş %s, %s)', d.id, g.hid,
      case d.tur when 'teslim_geri_alma' then 'teslim geri alma' when 'miktar_eksi' then 'miktar eksi' when 'fiyat_eksi' then 'fiyat farkı eksi' else 'fiyat farkı artı' end);
    v_ek := jsonb_build_object('islemTipi', 'İşçilik', 'duzeltmeId', d.id, 'duzeltmeTuru', d.tur, 'kaynakHakedisId', g.hid, 'kaynakMaliFisId', g.mf,
      'maliDuzeltmeFisId', v_mdf, 'kdvDurumu', 'hesaplanmadi');
    v_bakiye := public.stk2_a4d_bakislar(d.personel_id, g.defter, g.fark);
    v_fis := public.stk2_a4d_fis_yaz(
      jsonb_build_object('cariId', d.personel_id, 'aciklama', v_aciklama, 'defter', g.defter, 'tutar', abs(g.fark), 'ek', v_ek),
      jsonb_build_object('id', v_car, 'cari_id', d.personel_id, 'tarih', v_gun::text, 'zaman', public.stk2_a4o_zaman(v_simdi), 'tutar', abs(g.fark),
        'yon', v_yon, 'defter', g.defter, 'aciklama', v_aciklama, 'ek', v_ek),
      v_olay);
    -- Bakiye 'sonra' = once − fark (yazılan satırın etkisi), yazmadan ÖNCE okunan bakiyeden. Bakiyeyi yeniden OKUMAK yerine yazılan satır
    -- denetlenir: READ COMMITTED'da iki okuma arasında ilgisiz bir cari hareketi (ödeme, başka hakediş onayı) kesinleşirse bakiye farkı bu
    -- işlemi yanlışlıkla düşürürdü (sınama D-E6'nın ilk sürümünde ölçüldü). Satırın tutarı / yönü / defteri / para birimi / iptal durumu
    -- aşağıda tek tek doğrulanır. Bakiye "hesaplanamiyor" olsa da fiş yazılır (bakiye yalnız bilgi).
    if (select count(*) from public.car_hareket where fis_id = v_fis) <> 1
       or exists (select 1 from public.car_hareket c join public.stk_fis f on f.id = c.fis_id where c.fis_id = v_fis
                   and (c.defter is distinct from f.defter or c.defter is distinct from g.defter or c.tutar <> f.tutar or c.tutar <> abs(g.fark)
                        or c.odeme_sekli is not null or c.yon is distinct from v_yon or c.cari_id is distinct from d.personel_id
                        or coalesce(c.para_birimi, 'TRY') <> 'TRY' or coalesce(c.iptal, false)))
       or exists (select 1 from public.kas_hareket where fis_id = v_fis)
       or exists (select 1 from public.stk_fis f where f.id = v_fis and f.kdv is not null) then
      raise exception 'Düzeltme fişi % iç denetimi tutmadı (defter / yön / tutar / para birimi / cari satır sayısı / kasa / KDV) — hiçbir şey yazılmadı', v_fis
        using errcode = 'M2456';
    end if;
    insert into public.stk2_mali_duzeltme_fis (id, duzeltme_id, kaynak_hakedis_id, kaynak_mali_fis_id, olay_anahtari, cari_id, yon, tutar, defter,
        kdv_durumu, cari_tarih, stk_fis_id, car_hareket_id, bakiye)
      values (v_mdf, d.id, g.hid, g.mf, v_olay, d.personel_id, v_yon, abs(g.fark), g.defter, 'hesaplanmadi', v_gun, v_fis, v_car, v_bakiye);
    v_fisler := v_fisler || jsonb_build_object('kaynak_hakedis_id', g.hid, 'fis_no', v_fis, 'yon', v_yon, 'defter', g.defter);
  end loop;
  if d.tur = 'teslim_geri_alma' then
    -- S-6: A3 geri alması aynı işlemde; düşerse (engel, yetki, kapı) bütün düzeltme geri döner. İstek kimliği düzeltmeden türetilir
    -- (yanıt kaybında düzeltmenin kendi istek defteri ilk sonucu döndürür; A3 isteği bir daha çağrılmaz).
    v_geri := public.stk2_uretim_geri_al(jsonb_build_object('istek', 'hkz-geri:' || d.id, 'islem_id', d.islem_id,
      'aciklama', format('Hakediş düzeltmesiyle geri alma (%s)', d.id)));
    if not (select iptal from public.stk2_uretim_islem where id = d.islem_id) or not (select iptal from public.stk2_iscilik_kayit where id = d.kayit_id) then
      raise exception 'Teslim geri alması tamamlanmadı (işlem / işçilik kaydı iptal değil) — hiçbir şey yazılmadı' using errcode = 'M2456';
    end if;
    update public.stk2_hakedis_duzeltme_talep set durum = 'karsilandi', karsilayan_duzeltme_id = d.id, kapanis_zamani = v_simdi, kapatan = auth.uid()
     where islem_id = d.islem_id and durum = 'acik';
    get diagnostics v_talep = row_count;
  end if;
  -- İç denetim: her kalemin kaynak satırında net ≥ 0; teslim türünde kaydın net kesin payı kalmadı.
  if exists (select 1 from public.stk2_a4d_kalemler(d.id) k cross join lateral public.stk2_a4d_net(k.kaynak_satir_id) n where n.net_miktar < 0 or n.net_tutar < 0)
     or (d.tur = 'teslim_geri_alma' and exists (select 1 from public.stk2_a4d_kayit_kesin(d.kayit_id))) then
    raise exception 'Düzeltme iç denetimi tutmadı (net miktar / tutar eksi ya da teslimde net pay kaldı) — hiçbir şey yazılmadı' using errcode = 'M2456';
  end if;
  perform public.stk2_a4o_yetki();
  return public.stk2_a4h_istek_kapat(p, 'duzeltme_kesinlestir', jsonb_build_object('duzeltme_id', d.id, 'durum', 'kesin', 'surum', 2,
    'istek', btrim(p ->> 'istek'), 'fisler', v_fisler, 'teslim_geri_alindi', d.tur = 'teslim_geri_alma', 'karsilanan_talep', v_talep,
    'hazirlayan_ayni', d.olusturan is not null and d.olusturan is not distinct from auth.uid()));
end $$;

-- ───────────────────────────── 7. RED (onaylayıcı) / İPTAL (hazırlayıcı) ─────────────────────────────
-- Yük: {istek, duzeltme_id, surum, gerekce}. Yalnız taslak; hiçbir mali / stok / talep kaydı değişmez.
create function public.stk2_a4d_kapat(p jsonb, p_islem text, p_durum text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_onceki jsonb;
  v_surum int;
  v_gerekce text;
  d public.stk2_hakedis_duzeltme;
begin
  v_onceki := public.stk2_a4h_istek(p, p_islem, array['duzeltme_id', 'surum', 'gerekce']);
  if v_onceki is not null then return v_onceki; end if;
  v_surum := public.stk2_a4h_surum(p);
  v_gerekce := public.stk2_a4h_metin(p, 'gerekce', 'Gerekçe');
  select * into d from public.stk2_hakedis_duzeltme where id = public.stk2_a4h_metin(p, 'duzeltme_id', 'Düzeltme belgesi (duzeltme_id)') for update;
  if not found then raise exception 'Düzeltme belgesi bulunamadı: %', p ->> 'duzeltme_id' using errcode = 'M2450'; end if;
  if d.durum <> 'taslak' then
    raise exception 'Düzeltme belgesi % taslak değil (%) — kayıt yapılmadı', d.id, d.durum using errcode = 'M2450';
  end if;
  if d.surum <> v_surum then raise exception 'Düzeltme belgesi siz bakarken değişti — yeniden okuyun' using errcode = 'M2451'; end if;
  perform set_config('stk2.a4d', '1', true);
  update public.stk2_hakedis_duzeltme set durum = p_durum, surum = 2, kapatan = auth.uid(), kapanis_zamani = now(), kapanis_gerekce = v_gerekce where id = d.id;
  return public.stk2_a4h_istek_kapat(p, p_islem, jsonb_build_object('duzeltme_id', d.id, 'durum', p_durum, 'surum', 2, 'istek', btrim(p ->> 'istek')));
end $$;
create function public.stk2_hakedis_duzeltme_reddet(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.stk2_a4o_yetki();
  return public.stk2_a4d_kapat(p, 'duzeltme_reddet', 'reddedildi');
end $$;
create function public.stk2_hakedis_duzeltme_iptal(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.stk2_a4d_yetki();
  return public.stk2_a4d_kapat(p, 'duzeltme_iptal', 'iptal');
end $$;

-- ───────────────────────────── 8. İPTAL TALEBİ (S-7) ─────────────────────────────
-- Aç: {istek, islem_id, gerekce}. Yalnız kesin hakedişte net payı olan teslim için (yoksa olağan geri alma). Aynı işlemde ikinci açık talep
-- M2458. Talep başka hiçbir tabloyu değiştirmez (sınama: yalnız talep + istek tablosu değişir).
create function public.stk2_hakedis_duzeltme_talep_ac(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_onceki jsonb;
  v_islem public.stk2_uretim_islem;
  v_kayit text;
  v_hk text[];
  v_id text := 'hdt-' || replace(gen_random_uuid()::text, '-', '');
begin
  perform public.stk2_a4d_talep_yetki();
  v_onceki := public.stk2_a4h_istek(p, 'duzeltme_talep_ac', array['islem_id', 'gerekce']);
  if v_onceki is not null then return v_onceki; end if;
  select * into v_islem from public.stk2_uretim_islem where id = public.stk2_a4h_metin(p, 'islem_id', 'Teslim işlemi (islem_id)') for update;
  if not found or v_islem.tur <> 'teslim_al' then raise exception 'Teslim işlemi bulunamadı ya da teslim değil' using errcode = 'M2458'; end if;
  if v_islem.iptal then raise exception 'Teslim işlemi % zaten geri alınmış — talep gerekmez', v_islem.id using errcode = 'M2458'; end if;
  select id into v_kayit from public.stk2_iscilik_kayit where islem_id = v_islem.id;
  select array_agg(distinct z.hakedis_id order by z.hakedis_id) into v_hk from public.stk2_a4d_kayit_kesin(v_kayit) z;
  if v_hk is null then
    raise exception 'Teslim % kesin hakedişe bağlı değil — iptal talebi gerekmez (olağan geri alma kullanılır)', v_islem.id using errcode = 'M2458';
  end if;
  if exists (select 1 from public.stk2_hakedis_duzeltme_talep t where t.islem_id = v_islem.id and t.durum = 'acik') then
    raise exception 'Bu teslim için zaten açık bir iptal talebi var — ikinci talep açılmaz' using errcode = 'M2458';
  end if;
  perform set_config('stk2.a4d', '1', true);
  insert into public.stk2_hakedis_duzeltme_talep (id, istek, islem_id, kayit_id, kaynak_hakedisler, gerekce)
    values (v_id, btrim(p ->> 'istek'), v_islem.id, v_kayit, v_hk, public.stk2_a4h_metin(p, 'gerekce', 'Talep gerekçesi'));
  return public.stk2_a4h_istek_kapat(p, 'duzeltme_talep_ac', jsonb_build_object('talep_id', v_id, 'durum', 'acik', 'istek', btrim(p ->> 'istek')));
end $$;
-- Reddet (onaylayıcı): {istek, talep_id, gerekce}. Yalnız açık talep.
create function public.stk2_hakedis_duzeltme_talep_reddet(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_onceki jsonb;
  t public.stk2_hakedis_duzeltme_talep;
begin
  perform public.stk2_a4o_yetki();
  v_onceki := public.stk2_a4h_istek(p, 'duzeltme_talep_reddet', array['talep_id', 'gerekce']);
  if v_onceki is not null then return v_onceki; end if;
  select * into t from public.stk2_hakedis_duzeltme_talep where id = public.stk2_a4h_metin(p, 'talep_id', 'Talep (talep_id)') for update;
  if not found then raise exception 'Talep bulunamadı' using errcode = 'M2458'; end if;
  if t.durum <> 'acik' then raise exception 'Talep % açık değil (%) — kayıt yapılmadı', t.id, t.durum using errcode = 'M2458'; end if;
  perform set_config('stk2.a4d', '1', true);
  update public.stk2_hakedis_duzeltme_talep set durum = 'reddedildi', red_gerekce = public.stk2_a4h_metin(p, 'gerekce', 'Red gerekçesi'),
    kapanis_zamani = now(), kapatan = auth.uid() where id = t.id;
  return public.stk2_a4h_istek_kapat(p, 'duzeltme_talep_reddet', jsonb_build_object('talep_id', t.id, 'durum', 'reddedildi', 'istek', btrim(p ->> 'istek')));
end $$;

-- ───────────────────────────── 9. OKUMA ─────────────────────────────
-- Kaynak hakedişin satır başına net durumu (hazırlama ekranı için; duzelt ya da onayla + ücret + belge). Ekran yok; sınama okur.
create function public.stk2_hakedis_duzeltme_kaynak(p_hakedis text) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  h public.stk2_hakedis;
begin
  perform public.stk2_a4d_okur_yetki();
  select * into h from public.stk2_hakedis where id = p_hakedis;
  if not found then raise exception 'Hakediş bulunamadı: %', coalesce(p_hakedis, '(boş)') using errcode = 'M2450'; end if;
  return jsonb_build_object('hakedis_id', h.id, 'durum', h.durum, 'personel_id', h.personel_id,
    'defter', (select m.defter from public.stk2_mali_fis m where m.id = h.mali_fis_id),
    'satirlar', (select coalesce(jsonb_agg(jsonb_build_object('satir_id', s.id, 'kayit_id', s.kayit_id, 'miktar', s.miktar, 'tutar', s.tutar,
        'birim_ucret', s.birim_ucret, 'net_miktar', n.net_miktar, 'net_tutar', n.net_tutar, 'gecerli_birim_ucret', n.birim_ucret,
        'birim_id', e.birim_id, 'birim_ad', b.ad, 'kayit_iptal', k.iptal) order by s.id), '[]'::jsonb)
      from public.stk2_hakedis_satir s cross join lateral public.stk2_a4d_net(s.id) n join public.stk2_iscilik_kayit k on k.id = s.kayit_id
      left join public.stk2_iscilik_sinif e on e.kayit_id = s.kayit_id left join public.birim b on b.id = e.birim_id
      where s.hakedis_id = h.id and s.durum = 'gecerli'),
    'duzeltmeler', (select coalesce(jsonb_agg(jsonb_build_object('duzeltme_id', d.id, 'tur', d.tur, 'durum', d.durum) order by d.olusturma, d.id), '[]'::jsonb)
      from public.stk2_hakedis_duzeltme d where exists (select 1 from public.stk2_hakedis_duzeltme_kalem k where k.duzeltme_id = d.id and k.kaynak_hakedis_id = h.id)));
end $$;

-- KESİN HAKEDİŞ LİSTESİ (düzeltme hazırlama ekranının kaynak seçimi; 236 §8.1, kullanıcı 14 Aralık). Salt okur.
-- Yetki = HAZIRLAMA yetkisi (stk2_a4d_yetki): hakedis.duzelt + ucret.gor + Üretim ve Cari görüntüleme. Onay yetkisi GEREKMEZ (onaylayıcının
-- kendi listesi var: stk2_hakedis_onay_listesi); düzelt tek başına yetmez (ücret + belge görme de aranır). Yalnız kesin hakedişler ve yalnız
-- kaynak seçmek için gereken alanlar: kişi kimliği (hazırlayan / onaylayan) dönmez, iç mali fiş / cari satırı kimliği dönmez (fiş no görünen
-- belge numarasıdır). Net değerler stk2_a4d_net ile (önceki kesin düzeltmeler sayılır).
create function public.stk2_hakedis_duzeltme_kaynaklari(p_personel text default null)
  returns table (hakedis_id text, personel_id text, personel_ad text, donem_bas date, donem_bit date, defter text, cari_tarih date, fis_no text,
    satir_sayisi int, net_satir_sayisi int, kesin_tutar numeric, net_tutar numeric, taslak_duzeltme_sayisi int)
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform public.stk2_a4d_yetki();
  return query
    select h.id, h.personel_id, (select c.unvan from public.cariler c where c.id = h.personel_id), h.donem_bas, h.donem_bit, m.defter, m.cari_tarih,
        m.stk_fis_id,
        (select count(*)::int from public.stk2_hakedis_satir s where s.hakedis_id = h.id and s.durum = 'gecerli'),
        (select count(*)::int from public.stk2_hakedis_satir s cross join lateral public.stk2_a4d_net(s.id) n
          where s.hakedis_id = h.id and s.durum = 'gecerli' and n.net_miktar > 0),
        (select coalesce(sum(s.tutar), 0) from public.stk2_hakedis_satir s where s.hakedis_id = h.id and s.durum = 'gecerli'),
        (select coalesce(sum(n.net_tutar), 0) from public.stk2_hakedis_satir s cross join lateral public.stk2_a4d_net(s.id) n
          where s.hakedis_id = h.id and s.durum = 'gecerli'),
        (select count(distinct k.duzeltme_id)::int from public.stk2_hakedis_duzeltme_kalem k join public.stk2_hakedis_duzeltme d on d.id = k.duzeltme_id
          where k.kaynak_hakedis_id = h.id and d.durum = 'taslak')
      from public.stk2_hakedis h join public.stk2_mali_fis m on m.id = h.mali_fis_id
     where h.durum = 'kesin' and (p_personel is null or h.personel_id = p_personel)
     order by h.onay_zamani, h.id;
end $$;

-- ÖNİZLEME (kesinleştirme penceresinin gösterdiği her şey + "gördüm" yükü). S-4 metni burada üretilir, defter başına ve bakış başına:
-- sonra > 0 → "Cari bakiyeye göre çalışandan alacak: <tutar> TRY"; < 0 → "Cari bakiyeye göre çalışana borç: <tutar> TRY"; 0 → "Cari bakiye
-- sıfır"; hesaplanamıyorsa "Bu kapsamda bakiye hesaplanamıyor: <neden>" (sayı YOK). Ödeme / ödendi / fazla ödeme ifadesi YOK.
-- Bakış dizisine S-4 metni ekler (önizleme ve kesinleşmiş fiş gösterimi aynı metni kullanır).
create function public.stk2_a4d_bakiye_metinli(p jsonb) returns jsonb
language sql immutable security definer set search_path = public, pg_temp as $$
  select coalesce(jsonb_agg(x || jsonb_build_object('bakiye_metni', case
      when x ->> 'durum' <> 'hesaplandi' then 'Bu kapsamda bakiye hesaplanamıyor: ' || (x ->> 'neden')
      when x ? 'sonra' and (x ->> 'sonra')::numeric > 0 then format('Cari bakiyeye göre çalışandan alacak: %s TRY', trim_scale((x ->> 'sonra')::numeric))
      when x ? 'sonra' and (x ->> 'sonra')::numeric < 0 then format('Cari bakiyeye göre çalışana borç: %s TRY', trim_scale(-(x ->> 'sonra')::numeric))
      when x ? 'sonra' then 'Cari bakiye sıfır' end) order by o), '[]'::jsonb)
    from jsonb_array_elements(p) with ordinality e (x, o)
$$;

create function public.stk2_hakedis_duzeltme_onizle(p_id text) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  d public.stk2_hakedis_duzeltme;
  v_def jsonb;
begin
  perform public.stk2_a4d_okur_yetki();
  select * into d from public.stk2_hakedis_duzeltme where id = p_id;
  if not found then raise exception 'Düzeltme belgesi bulunamadı: %', coalesce(p_id, '(boş)') using errcode = 'M2450'; end if;
  v_def := public.stk2_a4d_defterler(d.id);
  return jsonb_build_object('duzeltme_id', d.id, 'tur', d.tur, 'durum', d.durum, 'surum', d.surum, 'personel_id', d.personel_id,
    'personel_ad', (select c.unvan from public.cariler c where c.id = d.personel_id), 'gerekce', d.gerekce, 'islem_id', d.islem_id,
    'hazirlayan_ben', d.olusturan is not distinct from auth.uid(),
    'kalemler', (select coalesce(jsonb_agg(jsonb_build_object('kalem_id', k.kalem_id, 'kaynak_hakedis_id', k.kaynak_hakedis_id, 'kaynak_satir_id', k.kaynak_satir_id,
        'kayit_id', k.kayit_id, 'net_miktar_once', k.net_miktar_once, 'net_tutar_once', k.net_tutar_once, 'birim_ucret_once', k.birim_ucret_once,
        'miktar', k.miktar, 'yeni_birim_ucret', k.yeni_birim_ucret, 'tutar_fark', k.tutar_fark, 'birim_id', e.birim_id, 'birim_ad', b.ad)
        order by k.kaynak_satir_id), '[]'::jsonb)
      from public.stk2_a4d_kalemler(d.id) k left join public.stk2_iscilik_sinif e on e.kayit_id = k.kayit_id left join public.birim b on b.id = e.birim_id),
    'cari', (select coalesce(jsonb_agg(jsonb_build_object('defter', x ->> 0, 'tutar_fark', (x ->> 1)::numeric,
        'yon', case when (x ->> 1)::numeric < 0 then 'Borç' when (x ->> 1)::numeric > 0 then 'Alacak' end,
        'bakiye', public.stk2_a4d_bakiye_metinli(x -> 2))), '[]'::jsonb) from jsonb_array_elements(v_def) x),
    'odeme_notu', 'Ödeme / kasa / banka hareketi değişmez; ödeme–hakediş eşleştirmesi yoktur (bakiye esaslı).',
    'bakiye_notu', 'Cari bakiyesi yalnız bilgi içindir: düzeltmenin tutarı, yönü ve defteri bakiyeden bağımsızdır. Bakiye hesaplanamasa da düzeltme kesinleştirilebilir.',
    'kdv_durumu', 'hesaplanmadi', 'odeme_sekli', null::text,
    'cari_tarih', coalesce((select min(m.cari_tarih) from public.stk2_mali_duzeltme_fis m where m.duzeltme_id = d.id), (now() at time zone 'Europe/Istanbul')::date),
    'teslim_geri_alma', case when d.tur = 'teslim_geri_alma' then jsonb_build_object('islem_id', d.islem_id, 'kayit_id', d.kayit_id,
        'not', 'Teslim geri alma üretim işlemini tersine çevirir; tüketilen malzeme ustanın hesabına döner, depoya dönüş ayrı iade belgesiyle izlenir.') end,
    'acik_talepler', (select coalesce(jsonb_agg(t.id order by t.id), '[]'::jsonb) from public.stk2_hakedis_duzeltme_talep t
        where d.islem_id is not null and t.islem_id = d.islem_id and t.durum = 'acik'),
    'kesinlestirilebilir', d.durum = 'taslak' and not exists (select 1 from public.stk2_a4d_engeller(d.id)),
    'engeller', (select coalesce(jsonb_agg(jsonb_build_object('kod', x.kod, 'neden', x.neden)), '[]'::jsonb) from public.stk2_a4d_engeller(d.id) x),
    'gorulen', public.stk2_a4d_gorulen(d.id),
    'fisler', (select coalesce(jsonb_agg(jsonb_build_object('kaynak_hakedis_id', m.kaynak_hakedis_id, 'fis_no', m.stk_fis_id, 'yon', m.yon, 'tutar', m.tutar,
        'defter', m.defter, 'bakiye', public.stk2_a4d_bakiye_metinli(m.bakiye)) order by m.kaynak_hakedis_id), '[]'::jsonb)
      from public.stk2_mali_duzeltme_fis m where m.duzeltme_id = d.id),
    'onay_zamani', d.onay_zamani, 'kapanis_zamani', d.kapanis_zamani, 'kapanis_gerekce', d.kapanis_gerekce);
end $$;

create function public.stk2_hakedis_duzeltme_listesi(p_kapali boolean default false)
  returns table (id text, tur text, durum text, personel_id text, islem_id text, kalem_sayisi int, toplam_fark numeric, hazirlayan_ben boolean, olusturma timestamptz)
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform public.stk2_a4d_okur_yetki();
  return query select d.id, d.tur, d.durum, d.personel_id, d.islem_id,
      (select count(*)::int from public.stk2_hakedis_duzeltme_kalem k where k.duzeltme_id = d.id),
      (select coalesce(sum(k.tutar_fark), 0) from public.stk2_hakedis_duzeltme_kalem k where k.duzeltme_id = d.id),
      d.olusturan is not distinct from auth.uid(), d.olusturma
    from public.stk2_hakedis_duzeltme d where d.durum = 'taslak' or coalesce(p_kapali, false) order by d.olusturma, d.id;
end $$;

-- Talepler: duzelt ya da onayla + ücret + belge (talep tutar taşımaz; kaynak hakediş kimlikleri bilgi).
create function public.stk2_hakedis_duzeltme_talepleri(p_kapali boolean default false)
  returns table (id text, islem_id text, kayit_id text, kaynak_hakedisler text[], gerekce text, durum text, talep_eden_ben boolean,
    olusturma timestamptz, karsilayan_duzeltme_id text, red_gerekce text)
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform public.stk2_a4d_okur_yetki();
  return query select t.id, t.islem_id, t.kayit_id, t.kaynak_hakedisler, t.gerekce, t.durum, t.talep_eden is not distinct from auth.uid(), t.olusturma,
      t.karsilayan_duzeltme_id, t.red_gerekce
    from public.stk2_hakedis_duzeltme_talep t where t.durum = 'acik' or coalesce(p_kapali, false) order by t.olusturma, t.id;
end $$;

-- İSTEK SONUCU ("Sonucu doğrula"): bu dosyanın işlemleri; sahiplik + güncel okur yetkisi (talep açan için talep yetkisi yeterli).
create function public.stk2_hakedis_duzeltme_sonuc(p_istek text) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  i public.stk2_hakedis_istek;
  v_var boolean;
begin
  select * into i from public.stk2_hakedis_istek x where x.istek = btrim(coalesce(p_istek, ''))
     and x.islem in ('duzeltme_hazirla', 'duzeltme_kesinlestir', 'duzeltme_reddet', 'duzeltme_iptal', 'duzeltme_talep_ac', 'duzeltme_talep_reddet');
  v_var := found;
  -- Yetki her durumda denetlenir (kayıt yoksa da): talep açma sonucu talep yetkisiyle, diğerleri okur yetkisiyle.
  if i.islem = 'duzeltme_talep_ac' then perform public.stk2_a4d_talep_yetki(); else perform public.stk2_a4d_okur_yetki(); end if;
  if not v_var or (auth.uid() is not null and i.kullanici is distinct from auth.uid()) then return null; end if;
  return jsonb_build_object('islem', i.islem, 'sonuc', i.sonuc);
end $$;

-- ───────────────────────────── 10. DENETİM ─────────────────────────────
-- Dilim 2 görünümü: net payı kesin düzeltmeyle sıfırlanmış kesin satır "iptal / uygun olmayan kayda etkin pay" sayılmaz.
do $$
declare
  v text := (select tanim from public.stk2_a4d_yedek where ad = 'view:stk2_a4h_denetim_v');
  v_yeni text;
  -- pg_get_viewdef biçimi (parantezli); son ')' koşulu kapatır, ek ondan önce girer.
  v_eski1 text := 'WHERE ((s.durum = ''gecerli''::text) AND k.iptal)';
  v_eski2 text := 'WHERE ((s.durum = ''gecerli''::text) AND (stk2_a4h_engel(s.kayit_id) IS NOT NULL))';
  v_ek text := ' AND NOT (EXISTS ( SELECT 1 FROM stk2_hakedis hx WHERE hx.id = s.hakedis_id AND hx.durum = ''kesin''::text AND (( SELECT n.net_miktar FROM stk2_a4d_net(s.id) n(net_miktar, net_tutar, birim_ucret))) = 0::numeric))';
begin
  if (length(v) - length(replace(v, v_eski1, ''))) / length(v_eski1) <> 1 or (length(v) - length(replace(v, v_eski2, ''))) / length(v_eski2) <> 1 then
    raise exception 'M4-4: stk2_a4h_denetim_v gövdesinde beklenen iki kural tam birer kez bulunamadı — kurulum yapılmadı';
  end if;
  v_yeni := replace(replace(v, v_eski1, left(v_eski1, -1) || v_ek || ')'), v_eski2, left(v_eski2, -1) || v_ek || ')');
  execute v_yeni;
end $$;

-- DÜZELTME DENETİMİ (her sınamadan sonra 0 satır; uygulama rollerine kapalı).
create view public.stk2_a4d_denetim_v as
  select 'kesin düzeltme: kaynak başına Σ fark ≠ mali düzeltme fişi (işaretli)' kural, d.id kimlik, k.kaynak_hakedis_id ayrinti
    from public.stk2_hakedis_duzeltme d join public.stk2_hakedis_duzeltme_kalem k on k.duzeltme_id = d.id
   where d.durum = 'kesin' group by d.id, k.kaynak_hakedis_id
  having sum(k.tutar_fark) is distinct from coalesce((select case m.yon when 'Borç' then -m.tutar else m.tutar end from public.stk2_mali_duzeltme_fis m
           where m.duzeltme_id = d.id and m.kaynak_hakedis_id = k.kaynak_hakedis_id), 0)
  union all
  select 'kesin olmayan düzeltmeye mali fiş / fiş / cari satırı', d.id, d.durum from public.stk2_hakedis_duzeltme d
   where d.durum <> 'kesin' and (exists (select 1 from public.stk2_mali_duzeltme_fis m where m.duzeltme_id = d.id)
     or exists (select 1 from public.stk_fis f where f.istek like 'hakedis-duzeltme:' || d.id || ':%')
     or exists (select 1 from public.car_hareket c where c.ek ->> 'duzeltmeId' = d.id))
  union all
  select 'mali düzeltme fişi ↔ fiş / cari satırı tutarsız', m.id, m.stk_fis_id from public.stk2_mali_duzeltme_fis m
    left join public.stk_fis f on f.id = m.stk_fis_id left join public.car_hareket c on c.id = m.car_hareket_id
   where f.id is null or c.id is null or f.iptal or c.iptal or f.istek is distinct from m.olay_anahtari or f.tutar <> m.tutar or c.tutar <> m.tutar
      or c.yon is distinct from m.yon or c.fis_id is distinct from f.id or c.cari_id is distinct from m.cari_id or f.cari_id is distinct from m.cari_id
      or (select count(*) from public.car_hareket x where x.fis_id = f.id) <> 1
  union all
  select 'S-3 defter: düzeltme fişi / cari ≠ kaynak mali fiş defteri', m.id, format('%s / %s', m.defter, k.defter) from public.stk2_mali_duzeltme_fis m
    join public.stk2_mali_fis k on k.id = m.kaynak_mali_fis_id left join public.stk_fis f on f.id = m.stk_fis_id left join public.car_hareket c on c.id = m.car_hareket_id
   where m.defter is distinct from k.defter or f.defter is distinct from k.defter or c.defter is distinct from k.defter
  union all
  select 'S-3 cari tarihi ≠ düzeltme onay günü', m.id, m.car_hareket_id from public.stk2_mali_duzeltme_fis m join public.stk2_hakedis_duzeltme d on d.id = m.duzeltme_id
    join public.car_hareket c on c.id = m.car_hareket_id
   where c.tarih is distinct from ((d.onay_zamani at time zone 'Europe/Istanbul')::date)::text or m.cari_tarih is distinct from (d.onay_zamani at time zone 'Europe/Istanbul')::date
  union all
  select 'KDV / ödeme şekli / kasa hareketi (düzeltme fişi)', m.id, m.stk_fis_id from public.stk2_mali_duzeltme_fis m
   where exists (select 1 from public.stk_fis f where f.id = m.stk_fis_id and f.kdv is not null)
      or exists (select 1 from public.car_hareket c where c.fis_id = m.stk_fis_id and (c.odeme_sekli is not null or c.ek ? 'kdvOrani'))
      or exists (select 1 from public.kas_hareket k where k.fis_id = m.stk_fis_id)
  union all
  select 'net miktar / tutar eksi', s.id, format('%s / %s', n.net_miktar, n.net_tutar) from public.stk2_hakedis_satir s join public.stk2_hakedis h on h.id = s.hakedis_id
    cross join lateral public.stk2_a4d_net(s.id) n where h.durum = 'kesin' and s.durum = 'gecerli' and (n.net_miktar < 0 or n.net_tutar < 0)
  union all
  select 'net miktar sıfır, net tutar sıfır değil', s.id, n.net_tutar::text from public.stk2_hakedis_satir s join public.stk2_hakedis h on h.id = s.hakedis_id
    cross join lateral public.stk2_a4d_net(s.id) n where h.durum = 'kesin' and s.durum = 'gecerli' and n.net_miktar = 0 and n.net_tutar <> 0
  union all
  select 'iptal kayıtta kesin net pay (düzeltmesiz geri alma)', k.id, z.hakedis_id from public.stk2_iscilik_kayit k cross join lateral public.stk2_a4d_kayit_kesin(k.id) z
   where k.iptal
  union all
  select 'kesin teslim düzeltmesi ama işlem / kayıt iptal değil', d.id, d.islem_id from public.stk2_hakedis_duzeltme d
    join public.stk2_uretim_islem i on i.id = d.islem_id join public.stk2_iscilik_kayit k on k.id = d.kayit_id
   where d.durum = 'kesin' and d.tur = 'teslim_geri_alma' and not (i.iptal and k.iptal)
  union all
  select 'karşılandı talebin kesin teslim düzeltmesi yok', t.id, coalesce(t.karsilayan_duzeltme_id, '(boş)') from public.stk2_hakedis_duzeltme_talep t
   where t.durum = 'karsilandi' and not exists (select 1 from public.stk2_hakedis_duzeltme d where d.id = t.karsilayan_duzeltme_id and d.durum = 'kesin'
     and d.tur = 'teslim_geri_alma' and d.islem_id = t.islem_id)
  union all
  select 'geri alınmış teslimde açık talep', t.id, t.islem_id from public.stk2_hakedis_duzeltme_talep t join public.stk2_uretim_islem i on i.id = t.islem_id
   where t.durum = 'acik' and i.iptal
  union all
  select 'kalem kaynak satırı / hakedişi / kaydı tutarsız', k.id, k.kaynak_satir_id from public.stk2_hakedis_duzeltme_kalem k
    join public.stk2_hakedis_duzeltme d on d.id = k.duzeltme_id left join public.stk2_hakedis_satir s on s.id = k.kaynak_satir_id
    left join public.stk2_hakedis h on h.id = k.kaynak_hakedis_id
   where s.hakedis_id is distinct from k.kaynak_hakedis_id or s.kayit_id is distinct from k.kayit_id or h.durum is distinct from 'kesin'
      or h.personel_id is distinct from d.personel_id or (d.tur = 'teslim_geri_alma' and k.kayit_id is distinct from d.kayit_id)
      or (d.tur in ('teslim_geri_alma', 'miktar_eksi') and (k.miktar <= 0 or k.yeni_birim_ucret is not null or k.tutar_fark > 0))
      or (d.tur = 'fiyat_eksi' and (k.miktar <> 0 or k.yeni_birim_ucret is null or k.tutar_fark >= 0))
      or (d.tur = 'fiyat_arti' and (k.miktar <> 0 or k.yeni_birim_ucret is null or k.tutar_fark <= 0))
  union all
  select 'yetim düzeltme fişi / cari satırı', coalesce(f.id, c.id), 'mali düzeltme fişi yok' from public.stk_fis f full join public.car_hareket c on false
   where (f.istek like 'hakedis-duzeltme:%' and not exists (select 1 from public.stk2_mali_duzeltme_fis m where m.stk_fis_id = f.id))
      or (c.ek ? 'duzeltmeId' and not exists (select 1 from public.stk2_mali_duzeltme_fis m where m.car_hareket_id = c.id));

-- ───────────────────────────── 11. ERİŞİM ─────────────────────────────
do $$
declare
  t text;
  r text;
  roller text[];
  uc text[] := array['stk2_hakedis_duzeltme_hazirla', 'stk2_hakedis_duzeltme_kesinlestir', 'stk2_hakedis_duzeltme_reddet', 'stk2_hakedis_duzeltme_iptal',
    'stk2_hakedis_duzeltme_talep_ac', 'stk2_hakedis_duzeltme_talep_reddet', 'stk2_hakedis_duzeltme_kaynak', 'stk2_hakedis_duzeltme_onizle',
    'stk2_hakedis_duzeltme_listesi', 'stk2_hakedis_duzeltme_talepleri', 'stk2_hakedis_duzeltme_sonuc', 'stk2_hakedis_duzeltme_kaynaklari'];
begin
  select coalesce(array_agg(rolname order by rolname), '{}') into roller from pg_roles where rolname in ('anon', 'authenticated', 'service_role');
  foreach t in array array['stk2_hakedis_duzeltme', 'stk2_hakedis_duzeltme_kalem', 'stk2_mali_duzeltme_fis', 'stk2_hakedis_duzeltme_talep', 'stk2_a4d_yedek'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public', t);
    foreach r in array roller loop execute format('revoke all on public.%I from %I', t, r); end loop;
  end loop;
  revoke all on public.stk2_a4d_denetim_v from public;
  foreach r in array roller loop execute format('revoke all on public.stk2_a4d_denetim_v from %I', r); end loop;
  for t in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and (p.proname like 'stk2\_a4d\_%' or p.proname = any (uc)) loop
    execute format('revoke all on function %s from public', t);
    foreach r in array roller loop execute format('revoke all on function %s from %I', t, r); end loop;
  end loop;
  if 'authenticated' = any (roller) then
    for t in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
             where n.nspname = 'public' and p.proname = any (uc) loop
      execute format('grant execute on function %s to authenticated', t);
    end loop;
  end if;
end $$;

commit;
