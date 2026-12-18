-- M4-3 — A4 DİLİM 3: HAKEDİŞ ONAYI, RED, MALİ FİŞ (sunucu) — YALNIZ YEREL. Canlıya / deneme projesine kurulmaz.
-- Kapsam ve kabul ölçütleri: stok-v2/tasarim/233-A4-3-HAKEDIS-ONAY-MALI-FIS-KAPSAMI.md (K3-1–K3-7) + A4-3-ON-RAPOR.md (Ö-3a ölçümü,
-- seçenek B kararı) + KD-1–KD-4 (kullanıcı, 14 Aralık 8. tur).
-- Önkoşul: M1–M4 + M4-2 kurulu ve DEĞİŞMEMİŞ (stk2 işlev parmak izi d79af3fb…). Hata kodları M2440–M2448 (dilim 1 M2420–M2427, dilim 2
-- M2430–M2439). Dosya tek işlemdir; önkoşul tutmazsa hiçbir şey değişmez. Geri alma: M4-3-hakedis-onay-geri-al.sql.
--
-- NE YAPAR: gözden geçirilmiş hakediş taslağını TEK İŞLEMDE kesinleştirir: başlık 'kesin' + mali fiş (stk2_mali_fis, kesin) + 'İŞ' para fişi
-- (stk2_a4o_fis_yaz, dar iç yazıcı) + çalışanın carisine TEK alacak satırı + bağlar + iz + istek defteri. Biri düşerse HİÇBİRİ yazılmaz (PostgreSQL
-- işlemi; sınamada her adım ayrı ayrı bozularak ölçülür). Red: gerekçeli, paylar serbest, cari / mali yazma yok.
--
-- KULLANICI KARARLARI:
--   B (8. tur) "hakediş, ödeme veya fatura yerine geçen bir belge değil, ayrı bir işçilik tahakkuku olsun."
--   KD-1 "Defteri sunucu Tanımlar'dan okusun. Onay önizlemesinde gösterilsin; onaya kadar ayar değişirse işlem "bayat" diye reddedilsin.
--        Başlık ve cari satırı aynı defteri kullansın, kesinleşince değişmesin."
--        → stk2_a4o_defter(): tanimlar.veri.firmaBilgileri.iscilikDefteri; YALNIZ tam 'Genel' / 'Resmi' / 'Muhasebe' geçerli. Eksik ya da
--          tanınmayan değer "Genel" SAYILMAZ (kullanıcı, 9. tur madde 1): null döner; önizlemede engel M2448, onay M2448 ile durur, hiçbir
--          kayıt yazılmaz. (İstemcinin eski 077 iscilikDefteri kuralı tanınmayanı Genel sayıyordu; hakediş onay ekranı defteri istemciden
--          değil sunucu önizlemesinden gösterir — ekran kapsam belgesi.) Önizleme defteri döndürür; onay yükü ekranın gördüğü defteri taşır
--          (defter); onayın kilit altında okuduğu değer farklıysa M2441 "bayat".
--          YARIŞ (kullanıcı, 9. tur madde 3): onay, ilk yetki denetiminden hemen sonra — istek defterinden ve her yazmadan ÖNCE — Tanımlar
--          satırını FOR SHARE kilitler ve işlem sonuna dek tutar. Açık bir Tanımlar yazması varsa onay onun kesinleşmesini bekler ve yeni
--          değeri okur (değiştiyse M2441); onay açıkken gelen Tanımlar yazması onayın kesinleşmesini bekler. Böylece onayın okuduğu defter
--          (ve yetki) onay kesinleşene dek değişemez. Önizleme ve red kilit almaz (yazmaz / cari yazmaz).
--          Başlık ve cari satırı aynı değişkenden yazılır; kesilmiş fiş ve satırı fis_baslik_koru / fis_satir_koru + bu dosyanın hakediş fişi
--          koruması (M2447) ile değişmez.
--   KD-2 "Fason faturası ayrı dilimde kalsın. Bu dilimde hakediş KDV hesaplamasın; sonradan fatura bağlandığında aynı işçilik bedeli ikinci
--        kez borç yazılmasın. Fatura farkları ve vergiler ayrı ele alınsın. "KDV hesaplanmıyor" ile "KDV oranı sıfır" aynı sayılmasın."
--        → stk_fis.kdv BOŞ (null, 0 değil); cari satırının ek'inde kdvOrani / kdvTutari / matrah YOK; mali fişte kdv_durumu = 'hesaplanmadi'
--          (oran sütunu yok — "oran 0" yazılamaz). Fatura yolu bu dilimde YOK; mali fiş, ileride bağlanacak faturanın tek bağ noktasıdır
--          (kaynak başına tek kesin mali fiş). "İkinci kez borç yazılmasın" kuralı fatura diliminin kabul ölçütüdür (233 §7 KD-2).
--   KD-3 "Ödeme şekli boş kalsın. Hakediş onayı kasa/banka hareketi veya ödeme oluşturmasın." → odeme_sekli null; kasa yükü gönderilmez;
--        denetim görünümü hakediş fişine bağlı kas_hareket'i ve dolu ödeme şeklini satır olarak gösterir.
--   KD-4 "Eski teslim fişindeki defter ayrışması açık bulgu olarak kalsın; bu çalışmayı genişletme. Yeni hakediş yolunda ayrışma sunucuda
--        engellensin." → fiş yazıldıktan SONRA aynı işlemde: fişin cari satırları başlığın defterinde değilse M2446 (işlem geri döner);
--        denetim görünümü de ayrışmayı satır olarak gösterir. Eski ÜRT / İŞ yolu DEĞİŞMEZ.
--   K3-1 hakedis.onayla ayrı yetki (alış faturası onayını vermez). K3-2 hazırlayan, onay yetkisi varsa kendi taslağını onaylar; iz ayrı
--   olay ('onay'). K3-3 taslak değişirse yeniden gözden geçirme zorunlu (son_gozden_gecirme_surum = surum). K3-4 red gerekçeli, paylar
--   serbest, geçmiş korunur, yeni taslak açılabilir. K3-5 cari tarihi onay günü (İstanbul), dönem mali fişte ve cari ek'inde ayrıca.
--   K3-7 "onaya sunuldu" durumu yok; onay listesi gözden geçirilmiş + güncel taslakları "onay bekleyen" grubunda verir.
--   3.5 kesin hakedişe bağlı teslimin geri alınması (ve kaydın her değişikliği) reddedilir (M2437); düzeltme yolu dilim 4.
--
-- DİLİM 2'DE DEĞİŞENLER (gövdeleri yedeklenir; geri al aynen geri yazar ve parmak izi M4-2 hâline döner):
--   * stk2_a4h_dagilim: 'kesin' payı da sayar (MB-3: Σ taslak + kesin ≤ adet; bekleyen = adet − taslak − kesin).
--   * stk2_hakedis_gozden_gecir: K3-3 — "değişti" işareti olmasa da güncel sürüm gözden geçirilmemişse gözden geçirilebilir; gözden geçirilen
--     sürüm (son_gozden_gecirme_surum) yazılır. Aynı sürüm ikinci kez → M2433 (dilim 2'nin "işaret yokken ikinci kez" davranışı korunur).
--   * stk2_hakedis_satir_ekle / satir_cikar / taslak_iptal: yalnız ret İLETİSİ (kesin / reddedilmiş hakedişi "iptal edilmiş" diye anmasın).
--     Kod (M2433) ve mantık aynı.
--   * stk2_a4h_denetim_v: MB-3 kesin payı da sayar; "taslak dışı başlıkta etkin satır" kuralı kesin başlığı hariç tutar.

begin;

-- ───────────────────────────── ÖNKOŞUL ─────────────────────────────
do $$
declare
  ad text;
  v_iz text;
begin
  if to_regclass('public.stk2_hakedis') is null then
    raise exception 'M4-3 önkoşulu: M4-2 (M4-2-hakedis-taslak.sql) kurulu değil — kurulum yapılmadı';
  end if;
  foreach ad in array array['stk2_mali_fis', 'stk2_mali_fis_satir', 'stk2_a4o_yedek', 'stk2_mali_denetim_v'] loop
    if to_regclass('public.' || ad) is not null then
      raise exception 'M4-3 önkoşulu: % zaten var — kurulum yapılmadı (önce geri al dosyasını çalıştırın ya da durumu inceleyin)', ad;
    end if;
  end loop;
  select md5(string_agg(pg_get_functiondef(p.oid), chr(10) order by p.oid::regprocedure::text collate "C")) into v_iz
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'stk2%';
  if v_iz is distinct from 'd79af3fb0829ff5f2d0bcd8f53c28c3c' then
    raise exception 'M4-3 önkoşulu: A1–A4 + M4-2 işlevleri beklenen sürümde değil (parmak izi %) — kurulum yapılmadı', v_iz;
  end if;
  if to_regprocedure('public.fis_no_al(text)') is null or to_regprocedure('public.v2_yazma_acik(text)') is null
     or to_regprocedure('public.fis_kapi_acik()') is null or to_regclass('public.stk_fis_istek') is null
     or to_regclass('public.car_hareket') is null or to_regclass('public.kas_hareket') is null then
    raise exception 'M4-3 önkoşulu: fis_no_al / v2_yazma_acik / fis_kapi_acik / stk_fis_istek dizini / car_hareket / kas_hareket bulunamadı — kurulum yapılmadı';
  end if;
end $$;

-- ───────────────────────────── 0. YEDEK (geri al için; değiştirilen dilim 2 gövdeleri) ─────────────────────────────
create table public.stk2_a4o_yedek (
  ad text primary key,
  tanim text not null
);
insert into public.stk2_a4o_yedek (ad, tanim)
  select p.oid::regprocedure::text, pg_get_functiondef(p.oid) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname in ('stk2_a4h_dagilim', 'stk2_hakedis_gozden_gecir', 'stk2_hakedis_satir_ekle', 'stk2_hakedis_satir_cikar',
     'stk2_hakedis_taslak_iptal');
insert into public.stk2_a4o_yedek (ad, tanim)
  values ('view:stk2_a4h_denetim_v', 'create or replace view public.stk2_a4h_denetim_v as ' || pg_get_viewdef('public.stk2_a4h_denetim_v'::regclass));
do $$ begin
  if (select count(*) from public.stk2_a4o_yedek) <> 6 then raise exception 'M4-3: yedek eksik — kurulum yapılmadı'; end if;
end $$;

-- ───────────────────────────── 1. ŞEMA ─────────────────────────────
alter table public.stk2_hakedis
  add column son_gozden_gecirme_surum int,
  add column onaylayan uuid,
  add column onay_zamani timestamptz,
  add column mali_fis_id text,
  add column red_eden uuid,
  add column red_zamani timestamptz,
  add column red_gerekce text;
alter table public.stk2_hakedis drop constraint stk2_hakedis_durum_check;
alter table public.stk2_hakedis add constraint stk2_hakedis_durum_check check (durum in ('taslak', 'iptal', 'kesin', 'reddedildi'));
alter table public.stk2_hakedis add constraint stk2_hakedis_a4o_kesin check ((durum = 'kesin') = (onay_zamani is not null and mali_fis_id is not null));
alter table public.stk2_hakedis add constraint stk2_hakedis_a4o_red
  check ((durum = 'reddedildi') = (red_zamani is not null and red_gerekce is not null and btrim(red_gerekce) <> ''));
alter table public.stk2_hakedis_satir drop constraint stk2_hakedis_satir_durum_check;
alter table public.stk2_hakedis_satir add constraint stk2_hakedis_satir_durum_check
  check (durum in ('gecerli', 'cikarildi', 'dustu', 'taslak_iptal', 'reddedildi'));
alter table public.stk2_hakedis_iz drop constraint stk2_hakedis_iz_olay_check;
alter table public.stk2_hakedis_iz add constraint stk2_hakedis_iz_olay_check
  check (olay in ('ac', 'satir_ekle', 'satir_cikar', 'satir_dustu', 'gozden_gecir', 'iptal', 'onay', 'red'));
alter table public.stk2_hakedis_iz add constraint stk2_hakedis_iz_a4o_red check (olay <> 'red' or (gerekce is not null and btrim(gerekce) <> ''));
alter table public.stk2_hakedis_istek drop constraint stk2_hakedis_istek_islem_check;
alter table public.stk2_hakedis_istek add constraint stk2_hakedis_istek_islem_check check (islem in ('hakedis_ac', 'hakedis_satir_ekle',
  'hakedis_satir_cikar', 'hakedis_iptal', 'hakedis_gozden_gecir', 'calisan_sinif_tanimla', 'calisan_sinif_kaldir', 'bolum_proses_bagla',
  'bolum_proses_kaldir', 'iscilik_sinif_dogrula', 'onay_hakedis', 'red_hakedis'));
-- İşlem adları "hakedis_" ile BAŞLAMAZ (BENİM SEÇİMİM): dilim 2'nin sonuç ucu (stk2_hakedis_istek_sonuc, yalnız hazırla yetkisi ister)
-- 'hakedis\_%' işlemlerini döndürür; onay / red sonucu oradan sızmasın — yalnız onay yetkisi isteyen stk2_hakedis_onay_sonuc döndürür.

-- MALİ FİŞ (229 A4-1 'mal_fis'in model 2 karşılığı). Yalnız 'kesin' doğar (onay aynı işlemde). Kaynak başına tek kesin fiş.
create table public.stk2_mali_fis (
  id text primary key default ('mf-' || replace(gen_random_uuid()::text, '-', '')),
  tur text not null check (tur = 'iscilik_hakedis'),
  kaynak_tur text not null check (kaynak_tur = 'hakedis'),
  kaynak_id text not null references public.stk2_hakedis (id),
  olay_anahtari text not null unique,
  durum text not null check (durum = 'kesin'),
  cari_id text not null references public.cariler (id),
  para_birimi text not null check (para_birimi = 'TRY'),
  tutar numeric not null check (tutar > 0 and tutar = round(tutar, 2)),
  defter text not null check (defter in ('Genel', 'Resmi', 'Muhasebe')),
  -- KD-2: KDV bu belgede HESAPLANMAZ. 'hesaplanmadi' ≠ "oran 0": oran sütunu bilerek yok; fatura / vergi ayrı dilimde.
  kdv_durumu text not null check (kdv_durumu = 'hesaplanmadi'),
  donem_bas date not null,
  donem_son date not null,
  cari_tarih date not null,
  stk_fis_id text not null unique references public.stk_fis (id),
  car_hareket_id text not null unique references public.car_hareket (id),
  olusturan uuid default auth.uid(),
  olusturma timestamptz not null default now(),
  check (olay_anahtari = 'hakedis-onay:' || kaynak_id),
  check (donem_son >= donem_bas)
);
create unique index stk2_mali_fis_kaynak_kesin on public.stk2_mali_fis (kaynak_tur, kaynak_id) where durum = 'kesin';

create table public.stk2_mali_fis_satir (
  id text primary key default ('mfs-' || replace(gen_random_uuid()::text, '-', '')),
  mali_fis_id text not null references public.stk2_mali_fis (id),
  hakedis_satir_id text not null unique references public.stk2_hakedis_satir (id),
  kayit_id text not null references public.stk2_iscilik_kayit (id),
  miktar numeric not null check (miktar > 0),
  birim_ucret numeric not null check (birim_ucret > 0),
  tutar numeric not null check (tutar >= 0 and tutar = round(tutar, 2))
);
create index stk2_mali_fis_satir_fis on public.stk2_mali_fis_satir (mali_fis_id);

-- ───────────────────────────── 2. KORUMALAR (tetikleyiciler) ─────────────────────────────
-- Mali fiş tabloları: yalnız onay işlevi (işlem içi bayrak stk2.a4o) EKLER; güncelleme / silme hiçbir yoldan yok (düzeltme belgesi dilim 4).
create function public.stk2_a4o_mali_koru() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if tg_op <> 'INSERT' then
    raise exception '% satırı değiştirilemez / silinemez (kesin mali fiş; düzeltme belgesi dilim 4) — kayıt yapılmadı', tg_table_name using errcode = 'M2445';
  end if;
  if coalesce(current_setting('stk2.a4o', true), '') <> '1' then
    raise exception '% tablosuna doğrudan yazılamaz (yalnız hakediş onayı yazar) — kayıt yapılmadı', tg_table_name using errcode = 'M2445';
  end if;
  return new;
end $$;
create trigger stk2_a4o_mali_koru before insert or update or delete on public.stk2_mali_fis
  for each row execute function public.stk2_a4o_mali_koru();
create trigger stk2_a4o_mali_koru before insert or update or delete on public.stk2_mali_fis_satir
  for each row execute function public.stk2_a4o_mali_koru();
create trigger stk2_a4o_mali_koru before insert or update or delete on public.stk2_a4o_yedek
  for each row execute function public.stk2_a4o_mali_koru();

-- Başlık / satır. Dilim 2 koruması (stk2_a4h_yazma_koru, ad sırasıyla ÖNCE çalışır) taslak dışı başlığın hiçbir güncellemesine izin vermez.
-- Bu ek: kesin / red geçişi ve onay / red alanları yalnız onay / red işlevinden (stk2.a4o); kesin başlığın satırı hiçbir yoldan değişmez;
-- taslak dışı başlığa satır eklenmez.
create function public.stk2_a4o_hakedis_koru() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_bayrak boolean := coalesce(current_setting('stk2.a4o', true), '') = '1';
  v_durum text;
begin
  if tg_table_name = 'stk2_hakedis' then
    if tg_op = 'UPDATE' and not v_bayrak and (new.durum in ('kesin', 'reddedildi')
       or (new.onaylayan, new.onay_zamani, new.mali_fis_id, new.red_eden, new.red_zamani, new.red_gerekce)
          is distinct from (old.onaylayan, old.onay_zamani, old.mali_fis_id, old.red_eden, old.red_zamani, old.red_gerekce)) then
      raise exception 'Hakediş onay / red alanları yalnız onay / red işleviyle yazılır — kayıt yapılmadı' using errcode = 'M2445';
    end if;
    if tg_op = 'UPDATE' and new.son_gozden_gecirme_surum is distinct from old.son_gozden_gecirme_surum
       and new.son_gozden_gecirme_surum is distinct from new.surum then
      raise exception 'Gözden geçirilen sürüm yalnız taslağın güncel sürümü olabilir — kayıt yapılmadı' using errcode = 'M2445';
    end if;
    if tg_op = 'INSERT' and (new.durum <> 'taslak' or new.son_gozden_gecirme_surum is not null or new.onay_zamani is not null or new.red_zamani is not null) then
      raise exception 'Hakediş yalnız taslak olarak açılır — kayıt yapılmadı' using errcode = 'M2445';
    end if;
    return new;
  end if;
  -- stk2_hakedis_satir
  select h.durum into v_durum from public.stk2_hakedis h where h.id = new.hakedis_id;
  if tg_op = 'INSERT' and v_durum is distinct from 'taslak' then
    raise exception 'Taslak dışındaki hakedişe (%) satır eklenemez — kayıt yapılmadı', new.hakedis_id using errcode = 'M2445';
  end if;
  if tg_op = 'UPDATE' then
    if v_durum = 'kesin' then
      raise exception 'Kesinleşmiş hakedişin (%) satırı değiştirilemez — düzeltme belgesi gerekir (dilim 4); kayıt yapılmadı', new.hakedis_id using errcode = 'M2445';
    end if;
    if new.durum = 'reddedildi' and not v_bayrak then
      raise exception 'Hakediş satırı yalnız red işleviyle "reddedildi" olur — kayıt yapılmadı' using errcode = 'M2445';
    end if;
  end if;
  return new;
end $$;
create trigger stk2_a4o_koru before insert or update on public.stk2_hakedis
  for each row execute function public.stk2_a4o_hakedis_koru();
create trigger stk2_a4o_koru before insert or update on public.stk2_hakedis_satir
  for each row execute function public.stk2_a4o_hakedis_koru();

-- 3.5: KESİN HAKEDİŞE BAĞLI İŞÇİLİK KAYDI DEĞİŞMEZ. Teslim geri alma (stk2_a4_teslim_iptal → iptal), ücret tamamlama / çözme / ücretsiz
-- doğrulama ve başka her yol kaydı güncelleyerek etkiler; kaydın kesin hakedişte etkin payı (kısmi de olsa) varsa HER güncelleme reddedilir
-- ve çağıran işlem bütünüyle geri döner (stok, işlem, kayıt, taslak payı, hakediş, mali fiş, cari — hiçbiri değişmez). Aynı kaydın taslak
-- payı da düşmez (işlem geri döner). İleti hakediş kimliğini söyler, tutar söylemez. Düzeltme belgesi dilim 4.
create function public.stk2_a4o_kayit_koru() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_hk text;
begin
  select string_agg(distinct h.id, ', ' order by h.id) into v_hk
    from public.stk2_hakedis_satir s join public.stk2_hakedis h on h.id = s.hakedis_id
   where s.kayit_id = old.id and s.durum = 'gecerli' and h.durum = 'kesin';
  if v_hk is not null and (tg_op = 'DELETE' or to_jsonb(new) is distinct from to_jsonb(old)) then
    raise exception 'Bu teslim kesinleşmiş hakedişe (hakediş %) bağlı — geri alınamaz / değiştirilemez. Düzeltme belgesi gerekir (henüz yok; dilim 4). Kayıt yapılmadı',
      v_hk using errcode = 'M2437';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
create trigger stk2_a4o_kesin_koru before update or delete on public.stk2_iscilik_kayit
  for each row execute function public.stk2_a4o_kayit_koru();

-- HAKEDİŞ FİŞİ ESKİ YOLDAN DOKUNULMAZ (H3-P2). 'hakedis-onay:' önekli istek ayrılmıştır: public fis_kes (ya da başka yol) bu anahtarla fiş
-- kesemez; hakediş fişi ve cari satırı iptal edilemez / değiştirilemez (fis_iptal dahil — düzeltme belgesi dilim 4); cari satırı ek'inde
-- hakedisId taşıyan satır yalnız onay işlevinden doğar. Ad "a1_": A4 korumasından (a0_) sonra, S-3'ten (aa_) önce.
create function public.stk2_a4o_fis_koru() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_fis text;
begin
  if coalesce(current_setting('stk2.a4o', true), '') = '1' then
    return case when tg_op = 'DELETE' then old else new end;
  end if;
  if tg_table_name = 'stk_fis' then
    if tg_op = 'INSERT' and coalesce(new.istek, '') like 'hakedis-onay:%' then
      raise exception 'Hakediş onay anahtarı (%) ayrılmıştır: hakediş fişi yalnız hakediş onayıyla kesilir — kayıt yapılmadı', new.istek using errcode = 'M2447';
    end if;
    if tg_op <> 'INSERT' and (coalesce(old.istek, '') like 'hakedis-onay:%' or exists (select 1 from public.stk2_mali_fis m where m.stk_fis_id = old.id)) then
      raise exception 'Hakediş fişi % bu yolla iptal edilemez / değiştirilemez — kesin hakediş düzeltme belgesiyle düzeltilir (dilim 4); kayıt yapılmadı', old.id
        using errcode = 'M2447';
    end if;
    if tg_op = 'UPDATE' and coalesce(new.istek, '') like 'hakedis-onay:%' then
      raise exception 'Hakediş onay anahtarı ayrılmıştır — kayıt yapılmadı' using errcode = 'M2447';
    end if;
    return case when tg_op = 'DELETE' then old else new end;
  end if;
  -- car_hareket
  if tg_op <> 'INSERT' then
    v_fis := old.fis_id;
    if exists (select 1 from public.stk2_mali_fis m where m.stk_fis_id = v_fis or m.car_hareket_id = old.id) or (old.ek ? 'hakedisId') then
      raise exception 'Hakediş cari satırı % bu yolla değiştirilemez / iptal edilemez — düzeltme belgesi dilim 4; kayıt yapılmadı', old.id using errcode = 'M2447';
    end if;
  end if;
  if tg_op <> 'DELETE' and ((new.ek ? 'hakedisId')
     or exists (select 1 from public.stk_fis f where f.id = new.fis_id and coalesce(f.istek, '') like 'hakedis-onay:%')) then
    raise exception 'Hakediş cari satırı yalnız hakediş onayıyla yazılır — kayıt yapılmadı' using errcode = 'M2447';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
create trigger a1_stk2_a4o_fis_koru before insert or update or delete on public.stk_fis
  for each row execute function public.stk2_a4o_fis_koru();
create trigger a1_stk2_a4o_fis_koru before insert or update or delete on public.car_hareket
  for each row execute function public.stk2_a4o_fis_koru();

-- ───────────────────────────── 3. DİLİM 2 DEĞİŞİKLİKLERİ ─────────────────────────────
create or replace function public.stk2_a4h_dagilim(p_kayit text, out taslakta numeric, out kesin numeric, out dolu_tutar numeric)
language sql stable security definer set search_path = public, pg_temp as $$
  -- M4-3: kesin hakedişin payı da sayılır (MB-3). Reddedilen / iptal / çıkarılan / düşen satır pay değildir.
  select coalesce(sum(s.miktar) filter (where h.durum = 'taslak'), 0), coalesce(sum(s.miktar) filter (where h.durum = 'kesin'), 0), coalesce(sum(s.tutar), 0)
    from public.stk2_hakedis_satir s join public.stk2_hakedis h on h.id = s.hakedis_id
   where s.kayit_id = p_kayit and s.durum = 'gecerli' and h.durum in ('taslak', 'kesin')
$$;

-- Durumun okunur adı (ileti için).
create function public.stk2_a4o_durum_ad(p_durum text) returns text
language sql immutable set search_path = public, pg_temp as $$
  select case p_durum when 'taslak' then 'taslak' when 'kesin' then 'kesinleşmiş' when 'reddedildi' then 'reddedilmiş' when 'iptal' then 'iptal edilmiş'
    else coalesce(p_durum, '(boş)') end
$$;

-- Ret iletileri (yalnız metin): kesin / reddedilmiş hakediş "iptal edilmiş" diye anılmasın. Gövdenin geri kalanı birebir aynı kalır.
do $$
declare
  r record;
  v_tanim text;
begin
  for r in select * from (values
      ('stk2_hakedis_satir_ekle(jsonb)', $a$'Hakediş taslağı iptal edilmiş: % — kayıt yapılmadı', h.id$a$,
        $b$'Hakediş taslak durumunda değil (%): % — kesinleşmiş, reddedilmiş ya da iptal edilmiş hakediş değiştirilemez; kayıt yapılmadı', public.stk2_a4o_durum_ad(h.durum), h.id$b$),
      ('stk2_hakedis_satir_cikar(jsonb)', $a$'Hakediş taslağı iptal edilmiş: % — kayıt yapılmadı', h.id$a$,
        $b$'Hakediş taslak durumunda değil (%): % — kesinleşmiş, reddedilmiş ya da iptal edilmiş hakediş değiştirilemez; kayıt yapılmadı', public.stk2_a4o_durum_ad(h.durum), h.id$b$),
      ('stk2_hakedis_taslak_iptal(jsonb)', $a$'Hakediş taslağı zaten iptal: % — kayıt yapılmadı', h.id$a$,
        $b$'Hakediş taslağı iptal edilemez (%): % — kayıt yapılmadı', case h.durum when 'iptal' then 'zaten iptal' else public.stk2_a4o_durum_ad(h.durum) end, h.id$b$)
    ) t(imza, eski, yeni) loop
    v_tanim := pg_get_functiondef(r.imza::regprocedure);
    if (length(v_tanim) - length(replace(v_tanim, r.eski, ''))) / length(r.eski) <> 1 then
      raise exception 'M4-3: % gövdesinde beklenen ileti tam bir kez bulunamadı — kurulum yapılmadı', r.imza;
    end if;
    execute replace(v_tanim, r.eski, r.yeni);
  end loop;
end $$;

-- GÖZDEN GEÇİRİLDİ (K3-3). Yük: {istek, hakedis_id, surum}. "Değişti" işaretini kaldırır ve gözden geçirilen sürümü yazar. İşaret yoksa da
-- güncel sürüm henüz gözden geçirilmemişse yapılabilir (onaydan önce zorunlu adım). Güncel sürüm zaten gözden geçirilmişse M2433.
create or replace function public.stk2_hakedis_gozden_gecir(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_onceki jsonb;
  v_surum int;
  h public.stk2_hakedis;
begin
  perform public.stk2_a4h_yetki();
  v_onceki := public.stk2_a4h_istek(p, 'hakedis_gozden_gecir', array['hakedis_id', 'surum']);
  if v_onceki is not null then return v_onceki; end if;
  v_surum := public.stk2_a4h_surum(p);
  select * into h from public.stk2_hakedis where id = p ->> 'hakedis_id' for update;
  if not found then raise exception 'Hakediş taslağı bulunamadı: %', coalesce(p ->> 'hakedis_id', '(boş)') using errcode = 'M2433'; end if;
  if h.durum <> 'taslak' then
    raise exception 'Hakediş taslak durumunda değil (%): % — kesinleşmiş, reddedilmiş ya da iptal edilmiş hakediş değiştirilemez; kayıt yapılmadı',
      public.stk2_a4o_durum_ad(h.durum), h.id using errcode = 'M2433';
  end if;
  if h.surum <> v_surum then
    raise exception 'Taslak başka bir işlemle değişti (ekranın sürümü %, güncel %) — listeyi yenileyin, kayıt yapılmadı', v_surum, h.surum using errcode = 'M2434';
  end if;
  if not h.degisti and h.son_gozden_gecirme_surum is not distinct from h.surum then
    raise exception 'Taslakta "değişti" işareti yok ve güncel sürümü zaten gözden geçirildi: %', h.id using errcode = 'M2433';
  end if;
  perform set_config('stk2.a4h', '1', true);
  update public.stk2_hakedis set degisti = false, degisti_neden = null, son_gozden_gecirme_surum = surum + 1, surum = surum + 1, guncelleme = now()
   where id = h.id;
  insert into public.stk2_hakedis_iz (hakedis_id, istek, olay, eski, yeni)
    values (h.id, btrim(p ->> 'istek'), 'gozden_gecir', jsonb_build_object('degisti_neden', h.degisti_neden), jsonb_build_object('surum', h.surum + 1));
  return public.stk2_a4h_istek_kapat(p, 'hakedis_gozden_gecir', jsonb_build_object('hakedis_id', h.id, 'surum', h.surum + 1, 'istek', btrim(p ->> 'istek')));
end $$;

-- ───────────────────────────── 4. YARDIMCILAR ─────────────────────────────
-- Yetki (K3-1): onayla → ücret görme (görmediği tutarı onaylamasın) → işçilik belgesi (Üretim + Cari görüntüleme). Okuma, red VE ONAY bu kadar
-- (kullanıcı, 9. tur madde 2: "hakedis.onayla ve gereken görüntüleme hakları esas olsun; herhangi bir modülde kaydetme gibi ilgisiz bir ek koşul
-- kullanma"). Önceki sürümdeki stk2_a4o_yaz_yetki (car_yaz'ın 7 modülden birinde kaydetme kuralı) KALDIRILDI; onay cari satırını car_yaz /
-- fis_tek_kes ile değil aşağıdaki dar iç yazıcıyla yazar. car_yaz / fis_tek_kes ve onların genel yetki kuralı DEĞİŞMEDİ, gevşetilmedi.
create function public.stk2_a4o_yetki() returns void
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform public.stk2_yetki(array['hakedis'], 'onayla');
  perform public.stk2_yetki(array['ucret'], 'gor');
  perform public.stk2_a4_iscilik_belge();
end $$;

-- KD-1 + 9. tur madde 1: işçilik defteri (Tanımlar › Firma). YALNIZ tam 'Genel' / 'Resmi' / 'Muhasebe'; eksik, boş, metin olmayan ya da
-- tanınmayan değer → null (Genel SAYILMAZ). null: önizlemede engel M2448, onayda M2448 (hiçbir kayıt yazılmaz). Büyük-küçük harf / boşluk
-- düzeltmesi YAPILMAZ (BENİM SEÇİMİM: Tanımlar ekranı bu üç değerden birini seçtirir; başka bir yazım ayarın bozulduğunu gösterir, tahmin
-- edilmez).
create function public.stk2_a4o_defter() returns text
language sql stable security definer set search_path = public, pg_temp as $$
  select case when jsonb_typeof(x) = 'string' and x #>> '{}' in ('Genel', 'Resmi', 'Muhasebe') then x #>> '{}' end
    from (select (select t.veri -> 'firmaBilgileri' -> 'iscilikDefteri' from public.tanimlar t where t.id = 'tekil') x) q
$$;
-- Ayarın ham hâli (ileti için; tutar / kişi bilgisi içermez).
create function public.stk2_a4o_defter_ham() returns text
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(left((select t.veri -> 'firmaBilgileri' -> 'iscilikDefteri' from public.tanimlar t where t.id = 'tekil')::text, 40), 'yok')
$$;

-- DAR İÇ YAZICI (9. tur madde 2: "ortak yazıcı bunu gerektiriyorsa genel yetkiyi gevşetmeden dar bir iç yol kur"). Hakediş onayının 'İŞ'
-- para fişini ve TEK cari satırını yazar; fis_tek_kes + car_yaz'ın bu yük için yaptığının AYNISI (fiş no, fiş kapısı, aynı sütunlar,
-- olusturan = oturum e-postası, v2_yazma_acik('cari') geri dönüş kapısı), YALNIZ car_yaz'ın "7 modülden birinde kaydetme" denetimi yok —
-- o denetimin yerini çağıranın (stk2_hakedis_onayla) hakedis.onayla + ücret görme + belge yetkisi alır.
-- Kim çağırabilir: uygulama rollerinden (public / anon / authenticated) EXECUTE kaldırılır (doğrudan çağrı 42501). İçeriden de yalnız onay
-- bayrağı (stk2.a4o = '1', onay işlevi koyar) ve 'hakedis-onay:' istek anahtarıyla çalışır; başka işlev / anahtar ile M2447.
-- Tablo tetikleyicileri (fis_baslik_koru, fis_satir_koru, stk_istemci_koru, b2_fis_tur_yetki, car_tutar_denetle, degisiklik_izle, bu
-- dosyanın hakediş fişi koruması) olduğu gibi çalışır; hiçbiri atlanmaz. Defter üç değerden biri değilse M2448 (onay zaten önce durur).
create function public.stk2_a4o_fis_yaz(p_fis jsonb, p_car jsonb, p_istek text) returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  fid text;
begin
  if coalesce(current_setting('stk2.a4o', true), '') <> '1' or p_istek is null or p_istek not like 'hakedis-onay:%' then
    raise exception 'Hakediş fişi yalnız hakediş onayıyla yazılır — kayıt yapılmadı' using errcode = 'M2447';
  end if;
  perform public.v2_yazma_acik('cari');
  if (p_fis ->> 'defter') is null or (p_fis ->> 'defter') not in ('Genel', 'Resmi', 'Muhasebe')
     or (p_car ->> 'defter') is distinct from (p_fis ->> 'defter') then
    raise exception 'İşçilik defteri geçersiz ya da başlık / cari satırı ayrışıyor — kayıt yapılmadı' using errcode = 'M2448';
  end if;
  fid := public.fis_no_al('İŞ');
  perform set_config('fis.kapi', 'acik', true);
  perform set_config('fis.aktif', fid, true);
  insert into public.stk_fis (id, aile, onek, istek, tur, kaynak, tarih, cari_id, siparis_id, siparis_no, uretim_id, aciklama,
                              kullanici, olusturan, ek, defter, kasa_hesap_id, para_birimi, kur, tutar, kdv, kalemler)
  values (fid, 'para', 'İŞ', p_istek, 'İşçilik', 'hakedis', now(), p_fis ->> 'cariId', null, null, null, p_fis ->> 'aciklama',
          null, lower(auth.jwt() ->> 'email'), p_fis -> 'ek', p_fis ->> 'defter', null, 'TRY', null, (p_fis ->> 'tutar')::numeric, null, '[]'::jsonb);
  insert into public.car_hareket (id, cari_id, tarih, zaman, yon, tutar, para_birimi, odeme_sekli, vade, defter, fis_no,
                                  siparis_no, uretim_id, urun_ad, renk, aciklama, ek, olusturan)
  values (p_car ->> 'id', p_car ->> 'cari_id', p_car ->> 'tarih', p_car ->> 'zaman', 'Alacak', (p_car ->> 'tutar')::numeric, 'TRY', null, null,
          p_car ->> 'defter', fid, null, null, null, null, p_car ->> 'aciklama', p_car -> 'ek', lower(auth.jwt() ->> 'email'));
  if not exists (select 1 from public.car_hareket where fis_id = fid) then
    raise exception 'Para fişinde cari satırı yok (İşçilik)' using errcode = '23514';
  end if;
  perform set_config('fis.aktif', '', true);
  perform set_config('fis.kapi', '', true);
  return fid;
end $$;

-- İstanbul günü (K3-5) ve ISO zaman (cari satırı biçimi: 'YYYY-AA-GGTSS:DD:ss.sssZ', UTC).
create function public.stk2_a4o_zaman(p timestamptz) returns text
language sql immutable set search_path = public, pg_temp as $$
  select to_char(p at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
$$;

-- Taslağın etkin satırları — onay ve önizleme için TEK kaynak (satır kimliği sırası).
create function public.stk2_a4o_satirlar(p_id text)
  returns table (satir_id text, kayit_id text, miktar numeric, birim_ucret numeric, tutar numeric)
language sql stable security definer set search_path = public, pg_temp as $$
  select s.id, s.kayit_id, s.miktar, s.birim_ucret, s.tutar from public.stk2_hakedis_satir s
   where s.hakedis_id = p_id and s.durum = 'gecerli' order by s.id
$$;

-- Onay ENGELLERİ (önizleme ve onay aynı listeyi kullanır; onay ilk satırın kodu ve iletisiyle reddeder). Tutar iletide yok.
-- tur: 'gozden' (yeniden gözden geçirme gerekir — K3-3), 'diger'.
create function public.stk2_a4o_engeller(p_id text) returns table (kod text, tur text, neden text)
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  h public.stk2_hakedis;
  r record;
  v_n int;
  v_top numeric;
begin
  select * into h from public.stk2_hakedis where id = p_id;
  if not found then kod := 'M2433'; tur := 'diger'; neden := format('Hakediş bulunamadı: %s', coalesce(p_id, '(boş)')); return next; return; end if;
  if h.durum <> 'taslak' then
    kod := 'M2440'; tur := 'diger';
    neden := format('Hakediş %s %s — onaylanamaz / reddedilemez', h.id, case h.durum when 'kesin' then 'zaten onaylandı (kesin)' else public.stk2_a4o_durum_ad(h.durum) end);
    return next; return;
  end if;
  if h.degisti then
    kod := 'M2441'; tur := 'gozden'; neden := format('Taslak değişti — yeniden kontrol gerekli (%s); önce "Gözden geçirdim"', h.degisti_neden); return next;
  elsif h.son_gozden_gecirme_surum is distinct from h.surum then
    kod := 'M2441'; tur := 'gozden';
    neden := case when h.son_gozden_gecirme_surum is null then 'Taslak henüz gözden geçirilmedi — önce "Gözden geçirdim"'
      else 'Taslak gözden geçirildikten sonra değişti — yeniden gözden geçirme zorunlu' end;
    return next;
  end if;
  for r in select s.satir_id, s.kayit_id, s.birim_ucret, k.birim_ucret k_birim, k.adet, k.iptal, public.stk2_a4h_engel(s.kayit_id) engel,
             (select d.taslakta + d.kesin from public.stk2_a4h_dagilim(s.kayit_id) d) pay
             from public.stk2_a4o_satirlar(h.id) s join public.stk2_iscilik_kayit k on k.id = s.kayit_id loop
    if r.engel is not null then
      kod := 'M2443'; tur := 'diger'; neden := format('İşçilik kaydı %s artık hakedişe uygun değil: %s', r.kayit_id, public.stk2_a4h_engel_metni(r.engel)); return next;
    elsif r.birim_ucret is distinct from r.k_birim then
      kod := 'M2443'; tur := 'diger'; neden := format('İşçilik kaydı %s birim ücreti satırdakinden farklı', r.kayit_id); return next;
    elsif r.pay > r.adet then
      kod := 'M2443'; tur := 'diger'; neden := format('İşçilik kaydı %s: ayrılan miktar teslim adedini aşıyor', r.kayit_id); return next;
    end if;
  end loop;
  select count(*), coalesce(sum(s.tutar), 0) into v_n, v_top from public.stk2_a4o_satirlar(h.id) s;
  if v_n = 0 then kod := 'M2442'; tur := 'diger'; neden := 'Taslakta etkin satır yok — boş hakediş onaylanmaz'; return next;
  elsif v_top = 0 then kod := 'M2442'; tur := 'diger'; neden := 'Taslağın net tutarı sıfır — sıfır tutarlı cari satırı yazılmaz'; return next;
  end if;
  if not exists (select 1 from public.cariler c where c.id = h.personel_id) then
    kod := 'M2444'; tur := 'diger'; neden := format('Çalışanın cari kaydı bulunamadı: %s', h.personel_id); return next;
  end if;
  if public.stk2_a4o_defter() is null then
    kod := 'M2448'; tur := 'diger';
    neden := format('İşçilik defteri ayarı eksik ya da geçersiz (%s): Tanımlar › Firma''da Genel / Resmi / Muhasebe seçilmeli', public.stk2_a4o_defter_ham());
    return next;
  end if;
end $$;

-- Ekranın gördüğü içerik ({satirlar: [[satir_id, kayit_id, miktar, tutar], …], toplam}) sunucunun güncel hesabıyla BİREBİR mi (sayılar sayı
-- olarak karşılaştırılır; sıra önemsiz).
create function public.stk2_a4o_gorulen_esit(p_id text, p_gorulen jsonb) returns boolean
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_say int;
  v_esit int;
  v_top numeric;
begin
  if jsonb_typeof(p_gorulen) is distinct from 'object' or jsonb_typeof(p_gorulen -> 'satirlar') is distinct from 'array'
     or jsonb_typeof(p_gorulen -> 'toplam') is distinct from 'number' then
    return false;
  end if;
  if exists (select 1 from jsonb_array_elements(p_gorulen -> 'satirlar') x
              where jsonb_typeof(x) <> 'array' or jsonb_array_length(x) <> 4 or jsonb_typeof(x -> 2) <> 'number' or jsonb_typeof(x -> 3) <> 'number') then
    return false;
  end if;
  select count(*) into v_say from public.stk2_a4o_satirlar(p_id);
  select count(*) into v_esit from jsonb_array_elements(p_gorulen -> 'satirlar') x
    join public.stk2_a4o_satirlar(p_id) s on s.satir_id = x ->> 0 and s.kayit_id = x ->> 1 and s.miktar = (x ->> 2)::numeric and s.tutar = (x ->> 3)::numeric;
  select coalesce(sum(s.tutar), 0) into v_top from public.stk2_a4o_satirlar(p_id) s;
  return v_say = jsonb_array_length(p_gorulen -> 'satirlar') and v_esit = v_say and v_top = (p_gorulen ->> 'toplam')::numeric;
end $$;

-- ───────────────────────────── 5. ONAY ─────────────────────────────
-- Yük: {istek, hakedis_id, surum, defter, gorulen: {satirlar: [[satir_id, kayit_id, miktar, tutar], …], toplam}}. İstemci tutar / cari /
-- birim ücret / tarih / KDV / ödeme şekli GÖNDERMEZ (tanınmayan alan M2420). Dönüş: {hakedis_id, durum, surum, istek, mali_fis_id, fis_no}.
-- SIRA: yetki → Tanımlar satırı FOR SHARE (9. tur madde 3) → yetki yeniden (kilit altında) → istek defteri → kilitler (etkin satırların
-- kayıtları kimlik sırasıyla → başlık; teslim geri alma ile aynı sıra) → durum → sürüm → engeller (gözden geçirme, kayıt uygunluğu, ücret,
-- Σ pay, sıfır, cari, defter ayarı M2448) → defter (KD-1, kilit altında) → görülen içerik → yazma (dar iç yazıcı).
-- KİLİT SIRASI: Tanımlar yazıcısı tanimlar → (degisiklik_izle) sayaç; onay tanimlar (paylaşımlı) → … → sayaç. İkisi de önce tanimlar'ı
-- aldığından döngü yok. Onay, Tanımlar'ı DEĞİŞTİRMEZ; yalnız onay sürerken değişmesini engeller (paylaşımlı: iki onay birbirini beklemez).
create function public.stk2_hakedis_onayla(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_onceki jsonb;
  v_surum int;
  v_id text;
  h public.stk2_hakedis;
  e record;
  v_defter text;
  v_top numeric;
  v_mf text := 'mf-' || replace(gen_random_uuid()::text, '-', '');
  v_car text;
  v_olay text;
  v_simdi timestamptz := now();
  v_gun date;
  v_aciklama text;
  v_ek jsonb;
  v_fis text;
  v_n int;
begin
  perform public.stk2_a4o_yetki();
  -- 9. tur madde 3: önizlemede görülen defter onay boyunca geçerli kalsın. Satır kilidi işlem sonuna dek tutulur; açık bir Tanımlar yazması
  -- varsa burada onun bitmesi beklenir ve aşağıdaki okumalar (yetki, defter) yeni değeri görür.
  perform 1 from public.tanimlar where id = 'tekil' for share;
  perform public.stk2_a4o_yetki(); -- kilit altında: beklerken kaldırılmış yetki burada düşer (istek defterine yazılmadan)
  v_onceki := public.stk2_a4h_istek(p, 'onay_hakedis', array['hakedis_id', 'surum', 'defter', 'gorulen']);
  if v_onceki is not null then return v_onceki; end if;
  v_surum := public.stk2_a4h_surum(p);
  v_id := public.stk2_a4h_metin(p, 'hakedis_id', 'Hakediş (hakedis_id)');
  perform 1 from public.stk2_iscilik_kayit k
    where k.id in (select s.kayit_id from public.stk2_hakedis_satir s where s.hakedis_id = v_id and s.durum = 'gecerli')
    order by k.id for update;
  select * into h from public.stk2_hakedis where id = v_id for update;
  if not found then raise exception 'Hakediş bulunamadı: %', v_id using errcode = 'M2433'; end if;
  if h.durum <> 'taslak' then
    raise exception 'Hakediş % %: onaylanamaz — kayıt yapılmadı', h.id,
      case h.durum when 'kesin' then 'zaten onaylandı (kesin; fiş ' || coalesce((select m.stk_fis_id from public.stk2_mali_fis m where m.id = h.mali_fis_id), '?') || ')'
        else public.stk2_a4o_durum_ad(h.durum) end using errcode = 'M2440';
  end if;
  if h.surum <> v_surum then
    raise exception 'Taslak siz bakarken değişti (ekranın sürümü %, güncel %) — yeniden okuyun; kayıt yapılmadı', v_surum, h.surum using errcode = 'M2434';
  end if;
  select * into e from public.stk2_a4o_engeller(h.id) limit 1;
  if found then raise exception '% — onaylanmadı, kayıt yapılmadı', e.neden using errcode = e.kod; end if;
  v_defter := public.stk2_a4o_defter();
  if v_defter is null then -- engeller zaten yakalar; savunma (kilit altında okunan değer)
    raise exception 'İşçilik defteri ayarı eksik ya da geçersiz (%): Genel / Resmi / Muhasebe seçilmeli — onaylanmadı, kayıt yapılmadı',
      public.stk2_a4o_defter_ham() using errcode = 'M2448';
  end if;
  if (p ->> 'defter') is distinct from v_defter or jsonb_typeof(p -> 'defter') is distinct from 'string' then
    raise exception 'İşçilik defteri ayarı önizlemeden sonra değişti (ekran %, güncel %) — bayat önizleme; yeniden okuyun, kayıt yapılmadı',
      coalesce(p ->> 'defter', '(boş)'), v_defter using errcode = 'M2441';
  end if;
  if not public.stk2_a4o_gorulen_esit(h.id, p -> 'gorulen') then
    raise exception 'Ekranın gördüğü satırlar / tutarlar taslağın güncel hâliyle aynı değil — bayat önizleme; yeniden okuyun, kayıt yapılmadı' using errcode = 'M2441';
  end if;
  select coalesce(sum(s.tutar), 0) into v_top from public.stk2_a4o_satirlar(h.id) s;

  -- Yazma. Cari tarihi = onay günü (İstanbul); dönem ayrıca (K3-5). Defter tek değişkenden (KD-1); KDV hesaplanmaz, oran yazılmaz (KD-2);
  -- ödeme şekli boş, kasa yükü yok (KD-3).
  perform set_config('stk2.a4h', '1', true);
  perform set_config('stk2.a4o', '1', true);
  v_gun := (v_simdi at time zone 'Europe/Istanbul')::date;
  v_car := 'car-' || v_mf;
  v_olay := 'hakedis-onay:' || h.id;
  v_aciklama := format('İşçilik hakedişi %s (dönem %s – %s)', h.id, h.donem_bas, h.donem_bit);
  v_ek := jsonb_build_object('islemTipi', 'İşçilik', 'hakedisId', h.id, 'maliFisId', v_mf, 'donemBas', h.donem_bas, 'donemSon', h.donem_bit,
    'kdvDurumu', 'hesaplanmadi');
  v_fis := public.stk2_a4o_fis_yaz(
    jsonb_build_object('cariId', h.personel_id, 'aciklama', v_aciklama, 'defter', v_defter, 'tutar', v_top, 'ek', v_ek),
    jsonb_build_object('id', v_car, 'cari_id', h.personel_id, 'tarih', v_gun::text, 'zaman', public.stk2_a4o_zaman(v_simdi), 'tutar', v_top,
      'defter', v_defter, 'aciklama', v_aciklama, 'ek', v_ek),
    v_olay);
  -- KD-4 / D3-3 iç denetimi (aynı işlem): tek cari satırı, başlığın defterinde, tutar = başlık; kasa hareketi yok; KDV boş.
  select count(*) into v_n from public.car_hareket where fis_id = v_fis;
  if v_n <> 1 or exists (select 1 from public.car_hareket c join public.stk_fis f on f.id = c.fis_id
                          where c.fis_id = v_fis and (c.defter is distinct from f.defter or c.tutar <> f.tutar or c.odeme_sekli is not null))
     or exists (select 1 from public.kas_hareket where fis_id = v_fis)
     or exists (select 1 from public.stk_fis f where f.id = v_fis and (f.defter is distinct from v_defter or f.kdv is not null or f.tutar <> v_top)) then
    raise exception 'Hakediş fişi % iç denetimi tutmadı (defter ayrışması / cari satır sayısı / tutar / kasa / KDV) — hiçbir şey yazılmadı', v_fis
      using errcode = 'M2446';
  end if;
  insert into public.stk2_mali_fis (id, tur, kaynak_tur, kaynak_id, olay_anahtari, durum, cari_id, para_birimi, tutar, defter, kdv_durumu,
      donem_bas, donem_son, cari_tarih, stk_fis_id, car_hareket_id)
    values (v_mf, 'iscilik_hakedis', 'hakedis', h.id, v_olay, 'kesin', h.personel_id, 'TRY', v_top, v_defter, 'hesaplanmadi',
      h.donem_bas, h.donem_bit, v_gun, v_fis, v_car);
  insert into public.stk2_mali_fis_satir (mali_fis_id, hakedis_satir_id, kayit_id, miktar, birim_ucret, tutar)
    select v_mf, s.satir_id, s.kayit_id, s.miktar, s.birim_ucret, s.tutar from public.stk2_a4o_satirlar(h.id) s;
  update public.stk2_hakedis set durum = 'kesin', onaylayan = auth.uid(), onay_zamani = v_simdi, mali_fis_id = v_mf, surum = surum + 1, guncelleme = now()
   where id = h.id;
  insert into public.stk2_hakedis_iz (hakedis_id, istek, olay, yeni)
    values (h.id, btrim(p ->> 'istek'), 'onay', jsonb_build_object('mali_fis_id', v_mf, 'stk_fis_id', v_fis, 'car_hareket_id', v_car, 'tutar', v_top,
      'defter', v_defter, 'kdv_durumu', 'hesaplanmadi', 'cari_tarih', v_gun, 'surum', h.surum + 1,
      'hazirlayan_ayni', h.olusturan is not null and h.olusturan is not distinct from auth.uid()));
  -- SON YETKİ DENETİMİ: Tanımlar satırı baştan beri paylaşımlı kilitli olduğundan yetki onay sürerken değişemez; bu denetim savunmadır
  -- (yetki Tanımlar dışında bir yerden okunmaya başlarsa da düşsün). Düşerse HİÇBİR ŞEY yazılmamış olur.
  perform public.stk2_a4o_yetki();
  return public.stk2_a4h_istek_kapat(p, 'onay_hakedis', jsonb_build_object('hakedis_id', h.id, 'durum', 'kesin', 'surum', h.surum + 1,
    'istek', btrim(p ->> 'istek'), 'mali_fis_id', v_mf, 'fis_no', v_fis));
end $$;

-- ───────────────────────────── 6. RED (K3-4) ─────────────────────────────
-- Yük: {istek, hakedis_id, surum, gerekce}. Etkin satırlar 'reddedildi' (pay serbest; satır silinmez), başlık 'reddedildi' (yeniden açılmaz /
-- onaylanmaz), iz 'red'. Cari / mali yazma YOK. Bayat: sürüm (M2434). "Değişti" işaretli taslak da reddedilebilir (BENİM SEÇİMİM: 233 §3.7
-- "surum ve degisti" diyordu; ret cari yazmaz ve onaylayanın gözden geçirme — hazırla — yetkisi olmayabilir, o durumda değişmiş taslak
-- hiç kapatılamazdı. Sürüm denetimi, ekranın gördüğünden başka bir taslağın reddedilmesini zaten engeller.)
create function public.stk2_hakedis_reddet(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_onceki jsonb;
  v_surum int;
  v_id text;
  v_gerekce text;
  h public.stk2_hakedis;
  v_eski jsonb;
begin
  perform public.stk2_a4o_yetki();
  v_onceki := public.stk2_a4h_istek(p, 'red_hakedis', array['hakedis_id', 'surum', 'gerekce']);
  if v_onceki is not null then return v_onceki; end if;
  v_surum := public.stk2_a4h_surum(p);
  v_id := public.stk2_a4h_metin(p, 'hakedis_id', 'Hakediş (hakedis_id)');
  v_gerekce := public.stk2_a4h_metin(p, 'gerekce', 'Red gerekçesi');
  perform 1 from public.stk2_iscilik_kayit k
    where k.id in (select s.kayit_id from public.stk2_hakedis_satir s where s.hakedis_id = v_id and s.durum = 'gecerli')
    order by k.id for update;
  select * into h from public.stk2_hakedis where id = v_id for update;
  if not found then raise exception 'Hakediş bulunamadı: %', v_id using errcode = 'M2433'; end if;
  if h.durum <> 'taslak' then
    raise exception 'Hakediş % %: reddedilemez — kayıt yapılmadı', h.id,
      case h.durum when 'kesin' then 'zaten onaylandı (kesin)' else public.stk2_a4o_durum_ad(h.durum) end using errcode = 'M2440';
  end if;
  if h.surum <> v_surum then
    raise exception 'Taslak siz bakarken değişti (ekranın sürümü %, güncel %) — yeniden okuyun; kayıt yapılmadı', v_surum, h.surum using errcode = 'M2434';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('satir_id', s.satir_id, 'kayit_id', s.kayit_id, 'miktar', s.miktar, 'tutar', s.tutar) order by s.satir_id), '[]'::jsonb)
    into v_eski from public.stk2_a4o_satirlar(h.id) s;
  perform set_config('stk2.a4h', '1', true);
  perform set_config('stk2.a4o', '1', true);
  update public.stk2_hakedis_satir set durum = 'reddedildi', guncelleme = now() where hakedis_id = h.id and durum = 'gecerli';
  update public.stk2_hakedis set durum = 'reddedildi', red_eden = auth.uid(), red_zamani = now(), red_gerekce = v_gerekce, surum = surum + 1, guncelleme = now()
   where id = h.id;
  insert into public.stk2_hakedis_iz (hakedis_id, istek, olay, eski, gerekce)
    values (h.id, btrim(p ->> 'istek'), 'red', jsonb_build_object('satirlar', v_eski), v_gerekce);
  perform public.stk2_a4o_yetki(); -- son yetki denetimi (onaydaki gibi)
  return public.stk2_a4h_istek_kapat(p, 'red_hakedis', jsonb_build_object('hakedis_id', h.id, 'durum', 'reddedildi', 'surum', h.surum + 1,
    'istek', btrim(p ->> 'istek')));
end $$;

-- ───────────────────────────── 7. OKUMA (onayla + ücret görme + belge) ─────────────────────────────
-- ÖNİZLEME: onay penceresinin gösterdiği her şey + onay yükünün "gördüm" kısmı (defter, gorulen). Yazmaz, kilit almaz.
create function public.stk2_hakedis_onay_onizle(p_id text) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  h public.stk2_hakedis;
  m public.stk2_mali_fis;
begin
  perform public.stk2_a4o_yetki();
  select * into h from public.stk2_hakedis where id = p_id;
  if not found then raise exception 'Hakediş bulunamadı: %', coalesce(p_id, '(boş)') using errcode = 'M2433'; end if;
  select * into m from public.stk2_mali_fis where id = h.mali_fis_id;
  return jsonb_build_object(
    'hakedis_id', h.id, 'personel_id', h.personel_id, 'personel_ad', (select c.unvan from public.cariler c where c.id = h.personel_id),
    'donem_bas', h.donem_bas, 'donem_bit', h.donem_bit, 'durum', h.durum, 'surum', h.surum, 'degisti', h.degisti, 'degisti_neden', h.degisti_neden,
    'gozden_gecirildi', h.son_gozden_gecirme_surum is not distinct from h.surum and not h.degisti,
    'hazirlayan_ben', h.olusturan is not distinct from auth.uid(),
    -- 10. tur sonu (kullanıcı: "Önizlemeye teslimde sabitlenen birim kimliği/adını ekle; miktarları birimleriyle göster. Farklı birimleri tek
    -- miktar toplamında birleştirme."): birim kimliği işçilik kaydının TESLİMDE yazılan ekinden (stk2_iscilik_sinif.birim_id; sonradan değişmez),
    -- ad o kimliğin birim tanımından. Ek / birim yoksa null döner — ekran "birim yok" yazar, tahmin etmez (bu durumda onay zaten M2436 ile durur).
    'satirlar', (select coalesce(jsonb_agg(jsonb_build_object('satir_id', s.satir_id, 'kayit_id', s.kayit_id, 'miktar', s.miktar, 'birim_ucret', s.birim_ucret,
        'tutar', s.tutar, 'teslim_zamani', k.olusturma, 'uretim_id', k.uretim_id, 'proses_ad', public.stk2_a4_proses_ad(k.adim_turu, k.proses_id),
        'birim_id', e.birim_id, 'birim_ad', b.ad, 'birim_kisa', b.kisa)
        order by s.satir_id), '[]'::jsonb) from public.stk2_a4o_satirlar(h.id) s join public.stk2_iscilik_kayit k on k.id = s.kayit_id
        left join public.stk2_iscilik_sinif e on e.kayit_id = s.kayit_id left join public.birim b on b.id = e.birim_id),
    -- Miktar toplamı YALNIZ birim başına (farklı birimler toplanmaz); birimsiz satırlar kendi grubunda (birim_id null).
    'miktar_birimleri', (select coalesce(jsonb_agg(jsonb_build_object('birim_id', g.birim_id, 'birim_ad', g.birim_ad, 'birim_kisa', g.birim_kisa,
        'miktar', g.miktar, 'satir_sayisi', g.n) order by g.birim_ad nulls last, g.birim_id), '[]'::jsonb)
        from (select e.birim_id, b.ad birim_ad, b.kisa birim_kisa, sum(s.miktar) miktar, count(*)::int n
                from public.stk2_a4o_satirlar(h.id) s left join public.stk2_iscilik_sinif e on e.kayit_id = s.kayit_id
                left join public.birim b on b.id = e.birim_id group by e.birim_id, b.ad, b.kisa) g),
    'toplam', (select coalesce(sum(s.tutar), 0) from public.stk2_a4o_satirlar(h.id) s),
    'para_birimi', 'TRY',
    'gorulen', jsonb_build_object('satirlar', (select coalesce(jsonb_agg(jsonb_build_array(s.satir_id, s.kayit_id, s.miktar, s.tutar) order by s.satir_id), '[]'::jsonb)
        from public.stk2_a4o_satirlar(h.id) s), 'toplam', (select coalesce(sum(s.tutar), 0) from public.stk2_a4o_satirlar(h.id) s)),
    -- Kesin hakedişte fişe yazılmış değer; taslakta sunucunun ŞU ANKİ ayarı (KD-1).
    'defter', coalesce(m.defter, public.stk2_a4o_defter()),
    'kdv_durumu', 'hesaplanmadi', 'odeme_sekli', null::text, 'cari_satir_sayisi', 1, 'cari_yon', 'Alacak',
    'cari_tarih', coalesce(m.cari_tarih, (now() at time zone 'Europe/Istanbul')::date),
    'onaylanabilir', h.durum = 'taslak' and not exists (select 1 from public.stk2_a4o_engeller(h.id)),
    'engeller', (select coalesce(jsonb_agg(jsonb_build_object('kod', x.kod, 'tur', x.tur, 'neden', x.neden)), '[]'::jsonb) from public.stk2_a4o_engeller(h.id) x),
    'mali_fis_id', m.id, 'fis_no', m.stk_fis_id, 'onay_zamani', h.onay_zamani, 'onaylayan_ben', h.onaylayan is not null and h.onaylayan is not distinct from auth.uid(),
    'red_zamani', h.red_zamani, 'red_gerekce', h.red_gerekce);
end $$;

-- ONAY LİSTESİ (K3-7). grup: onay_bekleyen (gözden geçirilmiş + güncel + engelsiz), gozden_gecirme_bekliyor (onay düğmesiz), engelli,
-- kesin, reddedildi. p_kapali = true ise kesin / reddedilmiş de gelir. İptal edilmiş taslak gelmez. Hazırlayan / onaylayan kimliği DÖNMEZ.
create function public.stk2_hakedis_onay_listesi(p_kapali boolean default false)
  returns table (id text, personel_id text, personel_ad text, donem_bas date, donem_bit date, durum text, grup text, surum int, degisti boolean,
    satir_sayisi int, toplam_tutar numeric, hazirlayan_ben boolean, onaylayan_ben boolean, onay_zamani timestamptz, fis_no text)
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform public.stk2_a4o_yetki();
  return query
    select h.id, h.personel_id, (select c.unvan from public.cariler c where c.id = h.personel_id), h.donem_bas, h.donem_bit, h.durum,
        case when h.durum <> 'taslak' then h.durum
             when exists (select 1 from public.stk2_a4o_engeller(h.id) e where e.tur = 'gozden') then 'gozden_gecirme_bekliyor'
             when exists (select 1 from public.stk2_a4o_engeller(h.id)) then 'engelli'
             else 'onay_bekleyen' end,
        h.surum, h.degisti,
        (select count(*)::int from public.stk2_hakedis_satir s where s.hakedis_id = h.id and s.durum = 'gecerli'),
        (select coalesce(sum(s.tutar), 0) from public.stk2_hakedis_satir s where s.hakedis_id = h.id and s.durum = 'gecerli'),
        h.olusturan is not distinct from auth.uid(), h.onaylayan is not null and h.onaylayan is not distinct from auth.uid(), h.onay_zamani,
        (select m.stk_fis_id from public.stk2_mali_fis m where m.id = h.mali_fis_id)
      from public.stk2_hakedis h
     where h.durum = 'taslak' or (coalesce(p_kapali, false) and h.durum in ('kesin', 'reddedildi'))
     order by h.olusturma, h.id;
end $$;

-- İSTEK SONUCU (onay / red; "Sonucu doğrula"). Güncel onay yetkisi + sahiplik; işlenmediyse ya da başkasınınsa null.
create function public.stk2_hakedis_onay_sonuc(p_istek text) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform public.stk2_a4o_yetki();
  return (select jsonb_build_object('islem', i.islem, 'sonuc', i.sonuc) from public.stk2_hakedis_istek i
           where i.istek = btrim(coalesce(p_istek, '')) and i.islem in ('onay_hakedis', 'red_hakedis')
             and (auth.uid() is null or i.kullanici is not distinct from auth.uid()));
end $$;

-- ───────────────────────────── 8. DENETİM ─────────────────────────────
-- Dilim 2 görünümü: MB-3 kesin payı da sayar; kesin başlıktaki etkin satır "taslak dışı başlıkta etkin satır" sayılmaz.
create or replace view public.stk2_a4h_denetim_v as
  with pay as (
    select s.kayit_id, sum(s.miktar) miktar, sum(s.tutar) tutar
      from public.stk2_hakedis_satir s join public.stk2_hakedis h on h.id = s.hakedis_id
     where s.durum = 'gecerli' and h.durum in ('taslak', 'kesin') group by s.kayit_id)
  select 'MB-3 ayrılan > hakedişe esas' kural, k.id kimlik, format('ayrılan %s, adet %s', trim_scale(p.miktar), trim_scale(k.adet)) ayrinti
    from pay p join public.stk2_iscilik_kayit k on k.id = p.kayit_id where p.miktar > k.adet
  union all
  select 'parça tutarları > kaynak tutar', k.id, 'kaynak tutarı aşıldı' from pay p join public.stk2_iscilik_kayit k on k.id = p.kayit_id where p.tutar > k.tutar
  union all
  select 'tamamlanan kayıtta tutar ≠ kaynak', k.id, 'son parça kuralı tutmadı' from pay p join public.stk2_iscilik_kayit k on k.id = p.kayit_id
   where p.miktar = k.adet and p.tutar <> k.tutar
  union all
  select 'iptal kayda etkin pay', s.kayit_id, s.id from public.stk2_hakedis_satir s join public.stk2_iscilik_kayit k on k.id = s.kayit_id
   where s.durum = 'gecerli' and k.iptal
  union all
  select 'uygun olmayan kayda etkin pay', s.kayit_id, s.id from public.stk2_hakedis_satir s
   where s.durum = 'gecerli' and public.stk2_a4h_engel(s.kayit_id) is not null
  union all
  select 'iptal taslakta etkin satır', s.hakedis_id, s.id from public.stk2_hakedis_satir s join public.stk2_hakedis h on h.id = s.hakedis_id
   where s.durum = 'gecerli' and h.durum not in ('taslak', 'kesin')
  union all
  select 'satır ücreti kayıttan farklı', s.id, s.kayit_id from public.stk2_hakedis_satir s join public.stk2_iscilik_kayit k on k.id = s.kayit_id
   where s.birim_ucret is distinct from k.birim_ucret
  union all
  select 'satır başka çalışanın kaydı', s.id, s.kayit_id from public.stk2_hakedis_satir s join public.stk2_hakedis h on h.id = s.hakedis_id
   join public.stk2_iscilik_kayit k on k.id = s.kayit_id where k.personel_id is distinct from h.personel_id
  union all
  select 'satır miktarı adımın katı değil', s.id, s.kayit_id from public.stk2_hakedis_satir s join public.stk2_iscilik_sinif e on e.kayit_id = s.kayit_id
   where s.durum = 'gecerli' and (e.miktar_adim is null or mod(s.miktar, e.miktar_adim) <> 0)
  union all
  select 'ara parça yuvarlanmış değerden büyük', s.id, s.kayit_id from public.stk2_hakedis_satir s
   where not s.son_parca and s.tutar > round(s.miktar * s.birim_ucret, 2)
  union all
  select 'maaşlı bölüm kaydına etkin pay', s.id, s.kayit_id from public.stk2_hakedis_satir s join public.stk2_iscilik_sinif e on e.kayit_id = s.kayit_id
   where s.durum = 'gecerli' and e.sinif is distinct from 'fason' and e.sinif is distinct from 'parca_basi'
  union all
  select 'geçerli sınıf zinciri bozuk', c.id, c.cari_id from public.stk2_calisan_sinif c
   where c.onceki_id is not null and exists (select 1 from public.stk2_calisan_sinif o where o.id = c.onceki_id and o.gecersiz_zamani is null)
  union all
  select 'maaşlı ekin bölüm bağı tutarsız', e.kayit_id, e.bolum_proses_id from public.stk2_iscilik_sinif e
    join public.stk2_bolum_proses b on b.id = e.bolum_proses_id join public.stk2_iscilik_kayit k on k.id = e.kayit_id
   where b.bolum_id is distinct from e.bolum_id or b.proses_id is distinct from k.proses_id or b.adim_turu is distinct from k.adim_turu
      or not (b.bolum_id = any (e.proses_bolumleri))
  union all
  select 'bağlam dışı maaşlı doğrulama izsiz', e.kayit_id, e.bolum_id from public.stk2_iscilik_sinif e
   where e.sinif_kaynak = 'dogrulama' and e.sinif = 'maasli_bolum' and not (e.bolum_id = any (e.proses_bolumleri))
     and not exists (select 1 from public.stk2_iscilik_sinif_istisna i where i.kayit_id = e.kayit_id)
  union all
  select 'bağlam dışı izi ekle uyuşmuyor', i.kayit_id, i.id from public.stk2_iscilik_sinif_istisna i
    join public.stk2_iscilik_sinif e on e.kayit_id = i.kayit_id
   where e.sinif_kaynak is distinct from 'dogrulama' or e.sinif is distinct from 'maasli_bolum' or e.bolum_id is distinct from i.bolum_id
      or e.proses_bolumleri is distinct from i.teslim_proses_bolumleri or e.dogrulama_zamani is null;

-- MALİ DENETİM (MB-1, MB-4, KD-1–KD-4, K3-5, D3-3). Her sınamadan sonra 0 satır. Uygulama rollerine kapalı.
create view public.stk2_mali_denetim_v as
  with mf as (
    select m.*, f.id f_id, f.iptal f_iptal, f.istek f_istek, f.onek f_onek, f.tur f_tur, f.aile f_aile, f.defter f_defter, f.kdv f_kdv, f.tutar f_tutar,
        f.para_birimi f_pb, f.cari_id f_cari, h.durum h_durum, h.personel_id h_kisi, h.donem_bas h_bas, h.donem_bit h_bit, h.onay_zamani h_onay,
        h.mali_fis_id h_mf
      from public.stk2_mali_fis m left join public.stk_fis f on f.id = m.stk_fis_id left join public.stk2_hakedis h on h.id = m.kaynak_id)
  select 'kesin hakedişin mali fişi yok / bağı tutarsız' kural, h.id kimlik, coalesce(h.mali_fis_id, '(boş)') ayrinti
    from public.stk2_hakedis h where h.durum = 'kesin'
     and not exists (select 1 from public.stk2_mali_fis m where m.id = h.mali_fis_id and m.kaynak_id = h.id and m.durum = 'kesin')
  union all
  select 'kesin olmayan hakedişe mali fiş / hakediş fişi / cari satırı', h.id, h.durum from public.stk2_hakedis h
   where h.durum <> 'kesin' and (exists (select 1 from public.stk2_mali_fis m where m.kaynak_id = h.id)
     or exists (select 1 from public.stk_fis f where f.istek = 'hakedis-onay:' || h.id)
     or exists (select 1 from public.car_hareket c where c.ek ->> 'hakedisId' = h.id))
  union all
  select 'mali fiş ↔ hakediş / fiş bağı tutarsız', m.id, m.kaynak_id from mf m
   where m.h_durum is distinct from 'kesin' or m.h_mf is distinct from m.id or m.f_id is null or m.f_istek is distinct from m.olay_anahtari
      or m.f_iptal or m.f_onek is distinct from 'İŞ' or m.f_tur is distinct from 'İşçilik' or m.f_aile is distinct from 'para'
      or m.f_cari is distinct from m.cari_id or m.cari_id is distinct from m.h_kisi or m.f_pb is distinct from m.para_birimi
  union all
  select 'MB-4 tutar: hakediş satırları ≠ mali fiş ≠ fiş ≠ cari', m.id,
      format('satır %s / mali %s / fiş %s / cari %s', (select sum(s.tutar) from public.stk2_hakedis_satir s where s.hakedis_id = m.kaynak_id and s.durum = 'gecerli'),
        m.tutar, m.f_tutar, (select sum(c.tutar) from public.car_hareket c where c.fis_id = m.stk_fis_id and not c.iptal))
    from mf m
   where m.tutar is distinct from (select sum(s.tutar) from public.stk2_hakedis_satir s where s.hakedis_id = m.kaynak_id and s.durum = 'gecerli')
      or m.tutar is distinct from m.f_tutar
      or m.tutar is distinct from (select sum(c.tutar) from public.car_hareket c where c.fis_id = m.stk_fis_id and not c.iptal)
      or m.tutar is distinct from (select sum(x.tutar) from public.stk2_mali_fis_satir x where x.mali_fis_id = m.id)
  union all
  select 'mali fiş satırları ≠ hakediş etkin satırları', m.id, m.kaynak_id from mf m
   where exists ((select s.id, s.kayit_id, s.miktar, s.birim_ucret, s.tutar from public.stk2_hakedis_satir s where s.hakedis_id = m.kaynak_id and s.durum = 'gecerli')
                 except (select x.hakedis_satir_id, x.kayit_id, x.miktar, x.birim_ucret, x.tutar from public.stk2_mali_fis_satir x where x.mali_fis_id = m.id))
      or exists ((select x.hakedis_satir_id, x.kayit_id, x.miktar, x.birim_ucret, x.tutar from public.stk2_mali_fis_satir x where x.mali_fis_id = m.id)
                 except (select s.id, s.kayit_id, s.miktar, s.birim_ucret, s.tutar from public.stk2_hakedis_satir s where s.hakedis_id = m.kaynak_id and s.durum = 'gecerli'))
  union all
  select 'D3-3 hakediş başına cari satırı ≠ 1', m.id, (select count(*) from public.car_hareket c where c.fis_id = m.stk_fis_id)::text from mf m
   where (select count(*) from public.car_hareket c where c.fis_id = m.stk_fis_id) <> 1
      or not exists (select 1 from public.car_hareket c where c.id = m.car_hareket_id and c.fis_id = m.stk_fis_id and not c.iptal)
  union all
  select 'KD-4 defter ayrışması (fiş başlığı / cari satırı / mali fiş)', m.id, format('mali %s / fiş %s', m.defter, m.f_defter) from mf m
   where m.f_defter is distinct from m.defter
      or exists (select 1 from public.car_hareket c where c.fis_id = m.stk_fis_id and c.defter is distinct from m.f_defter)
  union all
  select 'KD-2 KDV yazılmış (hesaplanmadı olmalı; oran 0 da değil)', m.id, coalesce(m.f_kdv::text, 'satır ek') from mf m
   where m.f_kdv is not null or m.kdv_durumu is distinct from 'hesaplanmadi'
      or exists (select 1 from public.car_hareket c where c.fis_id = m.stk_fis_id
                  and (c.ek ? 'kdvOrani' or c.ek ? 'kdvTutari' or c.ek ? 'matrah' or c.ek ->> 'kdvDurumu' is distinct from 'hesaplanmadi'))
  union all
  select 'KD-3 ödeme şekli / kasa hareketi', m.id, m.stk_fis_id from mf m
   where exists (select 1 from public.car_hareket c where c.fis_id = m.stk_fis_id and c.odeme_sekli is not null)
      or exists (select 1 from public.kas_hareket k where k.fis_id = m.stk_fis_id)
  union all
  select 'K3-5 cari tarihi ≠ onay günü / dönem ek''te değil', m.id, m.car_hareket_id from mf m join public.car_hareket c on c.id = m.car_hareket_id
   where c.tarih is distinct from ((m.h_onay at time zone 'Europe/Istanbul')::date)::text or m.cari_tarih is distinct from (m.h_onay at time zone 'Europe/Istanbul')::date
      or m.donem_bas is distinct from m.h_bas or m.donem_son is distinct from m.h_bit
      or c.ek ->> 'donemBas' is distinct from m.h_bas::text or c.ek ->> 'donemSon' is distinct from m.h_bit::text
      or c.ek ->> 'hakedisId' is distinct from m.kaynak_id or c.yon is distinct from 'Alacak' or c.cari_id is distinct from m.cari_id
  union all
  select 'yetim hakediş fişi (mali fişsiz)', f.id, f.istek from public.stk_fis f
   where f.istek like 'hakedis-onay:%' and not exists (select 1 from public.stk2_mali_fis m where m.stk_fis_id = f.id)
  union all
  select 'yetim hakediş cari satırı', c.id, c.ek ->> 'hakedisId' from public.car_hareket c
   where c.ek ? 'hakedisId' and not exists (select 1 from public.stk2_mali_fis m where m.car_hareket_id = c.id);

-- ───────────────────────────── 9. ERİŞİM ─────────────────────────────
-- Yeni tablolar, yedek ve iki görünüm uygulama rollerine KAPALI (RLS açık, politika yok, hak yok). İç işlevler (stk2_a4o_*) açılmaz;
-- yalnız 5 uç işlev authenticated'a açılır. Değiştirilen dilim 2 işlevlerinin hakları CREATE OR REPLACE ile aynen kalır.
do $$
declare
  t text;
  r text;
  roller text[];
  uc text[] := array['stk2_hakedis_onayla', 'stk2_hakedis_reddet', 'stk2_hakedis_onay_onizle', 'stk2_hakedis_onay_listesi', 'stk2_hakedis_onay_sonuc'];
begin
  select coalesce(array_agg(rolname order by rolname), '{}') into roller from pg_roles where rolname in ('anon', 'authenticated', 'service_role');
  foreach t in array array['stk2_mali_fis', 'stk2_mali_fis_satir', 'stk2_a4o_yedek'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public', t);
    foreach r in array roller loop execute format('revoke all on public.%I from %I', t, r); end loop;
  end loop;
  revoke all on public.stk2_mali_denetim_v from public;
  foreach r in array roller loop execute format('revoke all on public.stk2_mali_denetim_v from %I', r); end loop;
  for t in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and (p.proname like 'stk2\_a4o\_%' or p.proname = any (uc)) loop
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
