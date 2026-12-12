-- M1 — YENİ STOK MODELİ A1: STOK TEMELİ (YALNIZ YEREL SINAMA İÇİN; canlıya / deneme projesine KURULMAZ)
-- Dayanak: stok-v2/tasarim/221-YEREL-UYGULAMA-PLANI.md (2. sürüm) A1.1–A1.6 ve 220 §3.1–3.5, §4, §9.3, §9.7.
--
-- NE KURAR
--   Depo (stk_depo) · birim / genel dönüşüm / ürüne özgü dönüşüm (birim, birim_donusum, urun_birim, urun_stok_ayar) · dönem
--   (stk2_donem, stk2_ayar.acik_donem) · yeni stok defteri (stk2_fis, stk2_hareket, stk_bakiye, stk_kaynak_bag, stk2_istek, stk2_neden)
--   · yazma işlevleri stk2_* · ortak okuma görünümleri · denetim görünümü · durdurma anahtarı.
-- NEYE DOKUNMAZ
--   Mevcut tabloların SÜTUNLARINA, satırlarına, işlev / görünüm gövdelerine dokunmaz. Mevcut beş tabloya (stk_fis, stk_hareket,
--   stok_rezervasyonlari, car_hareket, siparis_kalemleri) yalnız YOL KORUMA tetikleyicisi eklenir: D0 açıkken hiçbir şey yapmaz (yalnız
--   ortak kilit satırını paylaşımlı kilitler), D1 açılınca eski yolun stok yazmasını, stoklu grubun mali yarısını ve alış
--   rezervasyonu değişikliğini reddeder. Neden ayrı defter: 221 "Teknik kararlar".
-- KURALLAR
--   Dosya tek işlemdir (begin / commit); önkoşul tutmazsa hiçbir şey değişmez. Dolar işareti yalnız işlev gövdelerinin düz çift
--   sınırlayıcısında. Hata kodları M2xxx (eski KRxxx dizisiyle karışmaz).

begin;

-- ÖNKOŞUL: hiçbir M1 nesnesi olmamalı (yarım ya da ikinci kurulum yok); mevcut stok tabloları olmalı.
do $$
declare
  ad text;
begin
  foreach ad in array array['stk2_ayar','stk2_donem','stk_depo','birim','birim_donusum','urun_stok_ayar','urun_birim','stk2_neden',
                            'stk2_istek','stk2_fis','stk2_hareket','stk_bakiye','stk_kaynak_bag'] loop
    if to_regclass('public.' || ad) is not null then
      raise exception 'M1 önkoşulu: % zaten var — kurulum yapılmadı (önce geri al dosyasını çalıştırın ya da durumu inceleyin)', ad;
    end if;
  end loop;
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'stk2%') then
    raise exception 'M1 önkoşulu: stk2 adlı işlev zaten var — kurulum yapılmadı';
  end if;
  foreach ad in array array['stk_fis','stk_hareket','stok_rezervasyonlari','stk_varyant','urunler','stk_stok','car_hareket',
                            'siparis_kalemleri'] loop
    if to_regclass('public.' || ad) is null then
      raise exception 'M1 önkoşulu: % yok — bu dosya canlıya hizalı stok v2 şeması bekler', ad;
    end if;
  end loop;
end $$;

-- ───────────────────────────── DÖNEM VE ORTAK KİLİT SATIRI ─────────────────────────────
-- stk2_donem: D0 = mevcut (eski model) stok tabloları bütünüyle; D1… = yeni defter. Aynı anda yalnız bir dönem açık (tekil kısmi dizin).
create table public.stk2_donem (
  id text primary key check (length(id) >= 2 and left(id, 1) = 'D' and ltrim(substr(id, 2), '0123456789') = ''),
  sira int not null unique check (sira >= 0),
  baslangic timestamptz not null default now(),
  durum text not null check (durum in ('acik', 'kapali'))
);
create unique index stk2_donem_tek_acik on public.stk2_donem ((true)) where durum = 'acik';
insert into public.stk2_donem (id, sira, durum) values ('D0', 0, 'acik');

-- stk2_ayar: TEK satır. İki yolun yazma kapısı bu satırdan okunur: eski yol tetikleyicisi FOR SHARE, yeni yol işlevleri FOR SHARE,
-- dönem açma ve durdurma FOR UPDATE. Böylece açma işlemi sürerken başlamış her yazma ya önce (eski yolla) ya sonra (yeni yolla)
-- kesinleşir; ikisinin birlikte kabul edildiği an yoktur (221 Ö-2a).
create table public.stk2_ayar (
  id text primary key default 'tekil' check (id = 'tekil'),
  acik_donem text not null references public.stk2_donem (id),
  stok_yazma_durduruldu boolean not null default false,
  durdurma_nedeni text,
  durdurma_zamani timestamptz,
  guncelleme timestamptz not null default now()
);
insert into public.stk2_ayar (id, acik_donem) values ('tekil', 'D0');

-- ───────────────────────────── TANIMLAR: DEPO, BİRİM, NEDEN ─────────────────────────────
create table public.stk_depo (
  id text primary key default ('dep-' || replace(gen_random_uuid()::text, '-', '')),
  ad text not null check (btrim(ad) <> ''),
  aciklama text,
  aktif boolean not null default true,
  sira int not null default 0,
  olusturma timestamptz not null default now()
);
-- D-1: aktif depolar arasında ad tekil (büyük / küçük harf ve baş / son boşluk duyarsız). Pasif depo adı yeniden kullanılabilir;
-- pasif depo yeniden aktif edilirken aynı adlı aktif depo varsa dizin reddeder.
create unique index stk_depo_ad_aktif on public.stk_depo (lower(btrim(ad))) where aktif;

create table public.birim (
  id text primary key default ('brm-' || replace(gen_random_uuid()::text, '-', '')),
  ad text not null check (btrim(ad) <> ''),
  kisa text,
  aktif boolean not null default true,
  olusturma timestamptz not null default now()
);
create unique index birim_ad_aktif on public.birim (lower(btrim(ad))) where aktif;

-- Genel dönüşüm: 1 kaynak = katsayi hedef. Yalnız ÖNERİ kaynağıdır; fişte kullanılan katsayı her zaman ürüne özgü satırdan (urun_birim)
-- gelir ve zincir çıkarımı yapılmaz (B-1).
create table public.birim_donusum (
  kaynak_birim_id text not null references public.birim (id),
  hedef_birim_id text not null references public.birim (id),
  katsayi numeric not null check (katsayi > 0),
  primary key (kaynak_birim_id, hedef_birim_id),
  check (kaynak_birim_id <> hedef_birim_id)
);

-- Ürünün stok ayarı AYRI tabloda: urunler'e sütun eklenmez (istemci ürün kartını bütün satır olarak yazar; mevcut tablo değişmez).
-- urun_id için yabancı anahtar YOK: urunler'e iç tetikleyici eklememek için; varlık işlevde denetlenir.
create table public.urun_stok_ayar (
  urun_id text primary key,
  ana_birim_id text not null references public.birim (id),
  varsayilan_depo_id text references public.stk_depo (id),
  ondalik int not null default 0 check (ondalik between 0 and 6),
  adim numeric check (adim > 0),
  guncelleme timestamptz not null default now(),
  check (adim is null or adim = round(adim, ondalik))
);

-- Ürüne özgü dönüşüm: 1 birim = katsayi ANA birim. Ana birimin kendisi burada tutulmaz (katsayısı her zaman 1, her alanda izinli).
create table public.urun_birim (
  urun_id text not null references public.urun_stok_ayar (urun_id),
  birim_id text not null references public.birim (id),
  katsayi numeric not null check (katsayi > 0),
  kaynak text not null check (kaynak in ('genel', 'urun')),
  kullanim text[] not null check (cardinality(kullanim) > 0
    and kullanim <@ array['giris', 'cikis', 'transfer', 'sayim', 'acilis', 'satis', 'alis', 'uretim']),
  aktif boolean not null default true,
  guncelleme timestamptz not null default now(),
  primary key (urun_id, birim_id)
);

-- Kimlikli neden listesi (ÇIK, SAY, AÇD ve geri alma için). Kullanılmış neden silinmez (yabancı anahtar).
create table public.stk2_neden (
  id text primary key default ('ndn-' || replace(gen_random_uuid()::text, '-', '')),
  ad text not null check (btrim(ad) <> ''),
  turler text[] not null check (cardinality(turler) > 0 and turler <@ array['CIK', 'SAY', 'ACD', 'GERI']),
  aktif boolean not null default true
);
create unique index stk2_neden_ad_aktif on public.stk2_neden (lower(btrim(ad))) where aktif;

-- ───────────────────────────── YENİ STOK DEFTERİ ─────────────────────────────
-- İstek kaydı: her yazma isteği (fiş ya da geri alma) bir kez işlenir. Aynı kimlik + aynı içerik → kayıtlı sonuç aynen döner;
-- aynı kimlik + farklı içerik → ret (221 F-2).
create table public.stk2_istek (
  istek text primary key check (btrim(istek) <> '' and length(istek) <= 200),
  islem text not null check (islem in ('fis', 'geri_al')),
  ozet text not null,
  sonuc jsonb not null,
  zaman timestamptz not null default now()
);

create sequence public.stk2_fis_no_seq;

create table public.stk2_fis (
  id text primary key default ('f2-' || replace(gen_random_uuid()::text, '-', '')),
  no text not null unique,
  tur text not null check (tur in ('GIR', 'CIK', 'TRF', 'SAY', 'ACL', 'ACD')),
  donem_id text not null references public.stk2_donem (id),
  istek text not null unique references public.stk2_istek (istek),
  kaynak_depo_id text references public.stk_depo (id),
  hedef_depo_id text references public.stk_depo (id),
  neden_id text references public.stk2_neden (id),
  aciklama text,
  olusturan uuid,
  olusturma timestamptz not null default now(),
  -- S-3: stok + mali yarıları olan kullanıcı işleminin ortak kimliği. Mali yarı (A4) yazılırken stk2_mali_grup_kapi bu kimlikle aynı
  -- veritabanı işleminde yazılmış, geri alınmamış stok fişi arar. '|' yasak: işlem içi işaret dizisinde ayraç.
  islem_grubu text check (islem_grubu is null or (btrim(islem_grubu) <> '' and length(islem_grubu) <= 120 and position('|' in islem_grubu) = 0)),
  iptal boolean not null default false,
  iptal_zamani timestamptz,
  iptal_istek text unique references public.stk2_istek (istek),
  iptal_neden_id text references public.stk2_neden (id),
  iptal_aciklama text,
  iptal_eden uuid,
  check (tur <> 'TRF' or (kaynak_depo_id is not null and hedef_depo_id is not null and kaynak_depo_id <> hedef_depo_id)),
  check (iptal = (iptal_zamani is not null))
);
create index stk2_fis_islem_grubu on public.stk2_fis (islem_grubu) where islem_grubu is not null;

-- Fiziksel satır. konum A1'de yalnız 'depo' (usta konumu A3'te). miktar ANA birimde ve işaretli; |miktar| = girilen × katsayı
-- veritabanı kuralı (B-4: dört değer birlikte saklanır, katsayı sonradan değişse de satır kendi katsayısını taşır).
create table public.stk2_hareket (
  id bigint generated always as identity primary key,
  fis_id text not null references public.stk2_fis (id),
  donem_id text not null references public.stk2_donem (id),
  satir_no int not null check (satir_no > 0),
  varyant_id text not null,
  urun_id text not null,
  konum text not null check (konum = 'depo'),
  depo_id text not null references public.stk_depo (id),
  girilen_miktar numeric not null check (girilen_miktar > 0),
  girilen_birim_id text not null references public.birim (id),
  katsayi numeric not null check (katsayi > 0),
  miktar numeric not null check (miktar <> 0),
  maliyet_durumu text check (maliyet_durumu in ('belirlenmedi')),
  olusturma timestamptz not null default now(),
  iptal boolean not null default false,
  iptal_zamani timestamptz,
  unique (fis_id, satir_no),
  check (abs(miktar) = girilen_miktar * katsayi),
  check (iptal = (iptal_zamani is not null))
);
create index stk2_hareket_urun on public.stk2_hareket (urun_id);
create index stk2_hareket_depo on public.stk2_hareket (depo_id);
create index stk2_hareket_anahtar on public.stk2_hareket (donem_id, varyant_id, depo_id, id) where not iptal and miktar > 0;

-- Bakiye: (dönem, varyant, depo). Kilit noktası bu satırdır; eksi olamaz (K-1, veritabanı kuralı — kırpma yok, işlem geri alınır).
create table public.stk_bakiye (
  donem_id text not null references public.stk2_donem (id),
  varyant_id text not null,
  depo_id text not null references public.stk_depo (id),
  urun_id text not null,
  miktar numeric not null default 0 check (miktar >= 0),
  primary key (donem_id, varyant_id, depo_id)
);

-- Kaynak bağı: her azaltan satır, beslendiği artıran satırlara (aynı dönem + varyant + depo; en eski açık giriş önce). Geri almada
-- bağ silinmez, çözülür (iz kalır).
create table public.stk_kaynak_bag (
  id bigint generated always as identity primary key,
  donem_id text not null references public.stk2_donem (id),
  cikis_hareket_id bigint not null references public.stk2_hareket (id),
  giris_hareket_id bigint not null references public.stk2_hareket (id),
  miktar numeric not null check (miktar > 0),
  cozuldu boolean not null default false,
  cozulme_zamani timestamptz,
  check (cozuldu = (cozulme_zamani is not null))
);
create index stk_kaynak_bag_giris on public.stk_kaynak_bag (giris_hareket_id) where not cozuldu;
create index stk_kaynak_bag_cikis on public.stk_kaynak_bag (cikis_hareket_id);

-- ───────────────────────────── YARDIMCILAR ─────────────────────────────
-- Tanım yetkisi: oturumsuz (yerel / servis) çağrı serbest; oturumlu çağrıda mevcut yetki tablosu (yetki_var_mi) okunur — eski yetki
-- işlevleri DEĞİŞMEZ, yalnız çağrılır.
create function public.stk2_yetki(p_moduller text[], p_islem text) returns void
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if auth.jwt() is null or auth.jwt() ->> 'role' = 'service_role' then return; end if;
  if not coalesce(public.yetki_var_mi(p_moduller, p_islem), false) then
    raise exception 'Bu işlem için yetkiniz yok (gereken: % modüllerinden birinde %)', array_to_string(p_moduller, ', '), p_islem
      using errcode = '42501';
  end if;
end $$;

create function public.stk2_yonetici() returns void
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if auth.jwt() is null or auth.jwt() ->> 'role' = 'service_role' then return; end if;
  if not coalesce(public.yonetici_mi(), false) then
    raise exception 'Bu işlem yalnız Yönetici rolüyle yapılır' using errcode = '42501';
  end if;
end $$;

-- Yeni yolun yazma kapısı: ortak satırı PAYLAŞIMLI kilitler, açık dönemi döndürür. D0 açıksa (anahtar kapalı) ya da stok yazma
-- durdurulmuşsa reddeder. Kilit işlem sonuna kadar tutulur → dönem açma / durdurma bu yazma bitene kadar bekler.
-- A1-E ileti eki (12 Aralık): ret iletileri kimlik yerine ad göstersin. YALNIZ ileti metni içindir — hiçbir karar adla verilmez, ad
-- değişse de işlem mantığı değişmez. Kayıt yoksa kimlik yazılır. İç işlev: uygulama rollerine açılmaz (ERİŞİM bloğu stk2% hepsini kapatır).
create function public.stk2_ad(p_tur text, p_id text) returns text
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(
    case p_tur
      when 'birim' then (select '«' || ad || '»' from public.birim where id = p_id)
      when 'depo' then (select '«' || ad || '»' from public.stk_depo where id = p_id)
      when 'urun' then (select '«' || ad || '»' from public.urunler where id = p_id)
      when 'neden' then (select '«' || ad || '»' from public.stk2_neden where id = p_id)
      when 'varyant' then (select '«' || coalesce(u.ad, v.urun_id) || ' / ' || coalesce(r.ad, 'renksiz') || ' / ' || coalesce(o.ad, 'ölçüsüz') || '»'
                           from public.stk_varyant v left join public.urunler u on u.id = v.urun_id
                           left join public.stk_renk r on r.id = v.renk_id left join public.stk_olcu o on o.id = v.olcu_id where v.id = p_id)
    end,
    'kayıt yok (' || coalesce(p_id, 'boş') || ')')
$$;

create function public.stk2_kapi() returns text
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  a public.stk2_ayar;
begin
  select * into a from public.stk2_ayar where id = 'tekil' for share;
  if a.acik_donem = 'D0' then
    raise exception 'Yeni stok yolu kapalı: açık dönem D0 (eski model). Yeni stok fişi yazılamaz' using errcode = 'M2001';
  end if;
  if a.stok_yazma_durduruldu then
    raise exception 'Stok yazmaları durduruldu: % — işlem kaydedilmedi', coalesce(nullif(a.durdurma_nedeni, ''), 'neden yazılmadı')
      using errcode = 'M2002';
  end if;
  return a.acik_donem;
end $$;

-- ───────────────────────────── ESKİ YOL KORUMASI (mevcut beş tabloya tetikleyici) ─────────────────────────────
-- D0 açıkken yalnız paylaşımlı kilit alır ve geçer (eski yol bugünkü gibi yazar). D1 açıkken eski yolun stok yazmasını reddeder:
-- stk_fis'te para ailesi DIŞINDAKİ her ekleme / güncelleme / silme (iptal dahil), stk_hareket ve stok_rezervasyonlari'nda her yazma.
-- Bağımsız mali fiş (aile = 'para') sürer (220 §9.7).
-- car_hareket (S-3): mal taşıyan cari satırı (urun_ad, ek.urunId ya da ek.miktar dolu — eski alış / satış fişinin mal satırı) D1'de
--   eklenemez / değiştirilemez / silinemez (M2080): stoklu grubun mali yarısı stok yarısı olmadan yazılmasın. Ürünsüz para satırı geçer.
--   SINIR: ürünsüz bir para satırı, "bağımsız ürünsüz alış / satış" ile ayırt edilemez; "bağlı stok satırı zorunlu" kuralı A4'te.
-- siparis_kalemleri (alış rezervasyonu): D1'de rezervasyonlar alanı dolu kalem eklenemez, alan değiştirilemez, dolu kalem silinemez
--   (M2003). Kalemin diğer alanları (fiyat vb.) ve sipariş başlığı serbest. Sütun adları to_jsonb ile okunur (satır alanı çözümü
--   tabloya göre değişmesin).
create function public.stk2_eski_yol_koru() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_donem text;
  v_aile text;
  v_eski jsonb;
  v_yeni jsonb;
begin
  select acik_donem into v_donem from public.stk2_ayar where id = 'tekil' for share;
  if v_donem is null or v_donem = 'D0' then
    return case when tg_op = 'DELETE' then old else new end;
  end if;
  if tg_op <> 'INSERT' then v_eski := to_jsonb(old); end if;
  if tg_op <> 'DELETE' then v_yeni := to_jsonb(new); end if;
  if tg_table_name = 'car_hareket' then
    if (v_eski is not null and (v_eski ->> 'urun_ad' is not null or v_eski -> 'ek' ->> 'urunId' is not null or v_eski -> 'ek' ->> 'miktar' is not null))
       or (v_yeni is not null and (v_yeni ->> 'urun_ad' is not null or v_yeni -> 'ek' ->> 'urunId' is not null or v_yeni -> 'ek' ->> 'miktar' is not null)) then
      raise exception 'Eski yol kapalı: açık dönem % (yeni model). Mal taşıyan cari satırı (stoklu işlemin mali yarısı) stok yarısı olmadan yazılamaz — kayıt yapılmadı',
        v_donem using errcode = 'M2080';
    end if;
    return case when tg_op = 'DELETE' then old else new end;
  end if;
  if tg_table_name = 'siparis_kalemleri' then
    v_eski := coalesce(nullif(v_eski -> 'rezervasyonlar', 'null'::jsonb), '[]'::jsonb);
    v_yeni := coalesce(nullif(v_yeni -> 'rezervasyonlar', 'null'::jsonb), '[]'::jsonb);
    if (tg_op = 'INSERT' and v_yeni <> '[]'::jsonb) or (tg_op = 'UPDATE' and v_eski <> v_yeni) or (tg_op = 'DELETE' and v_eski <> '[]'::jsonb) then
      raise exception 'Eski stok yolu kapalı: açık dönem % (yeni model). Alış kalemindeki rezervasyon eski yoldan değiştirilemez — kayıt yapılmadı',
        v_donem using errcode = 'M2003';
    end if;
    return case when tg_op = 'DELETE' then old else new end;
  end if;
  if tg_table_name = 'stk_fis' then
    v_aile := coalesce(case when tg_op = 'DELETE' then old.aile else new.aile end, 'stok');
    if tg_op = 'UPDATE' and coalesce(old.aile, 'stok') <> 'para' then v_aile := 'stok'; end if;
    if v_aile = 'para' then
      return case when tg_op = 'DELETE' then old else new end;
    end if;
  end if;
  raise exception 'Eski stok yolu kapalı: açık dönem % (yeni model). % tablosuna eski yoldan stok yazılamaz — kayıt yapılmadı',
    v_donem, tg_table_name using errcode = 'M2003';
end $$;

-- Ad "aa_" ile başlar: BEFORE tetikleyicileri ad sırasıyla çalışır; koruma eski tetikleyicilerden ÖNCE ve kendi iletisiyle reddetsin.
create trigger aa_stk2_eski_yol_koru before insert or update or delete on public.stk_fis
  for each row execute function public.stk2_eski_yol_koru();
create trigger aa_stk2_eski_yol_koru before insert or update or delete on public.stk_hareket
  for each row execute function public.stk2_eski_yol_koru();
create trigger aa_stk2_eski_yol_koru before insert or update or delete on public.stok_rezervasyonlari
  for each row execute function public.stk2_eski_yol_koru();
create trigger aa_stk2_eski_yol_koru before insert or update or delete on public.car_hareket
  for each row execute function public.stk2_eski_yol_koru();
create trigger aa_stk2_eski_yol_koru before insert or update or delete on public.siparis_kalemleri
  for each row execute function public.stk2_eski_yol_koru();

-- ───────────────────────────── YENİ DEFTER YAZMA KORUMASI ─────────────────────────────
-- Yeni defter tablolarına yalnız stk2_ işlevleri yazar (işlem içi bayrak). Doğrudan yazma — sahibi bile olsa — reddedilir; satır
-- silinmez; satır yalnız iptal alanlarıyla güncellenir; satırın dönemi açık dönem olmalıdır (D0 açıkken yeni defter yazılamaz).
create function public.stk2_defter_koru() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_donem text;
begin
  if coalesce(current_setting('stk2.yaz', true), '') <> '1' then
    raise exception 'Yeni stok defterine (%) yalnız stk2_ işlevleriyle yazılır — kayıt yapılmadı', tg_table_name using errcode = 'M2010';
  end if;
  if tg_op = 'DELETE' then
    raise exception 'Yeni stok defterinden (%) satır silinmez — geri alma kullanın', tg_table_name using errcode = 'M2010';
  end if;
  select acik_donem into v_donem from public.stk2_ayar where id = 'tekil';
  if v_donem = 'D0' then
    raise exception 'Yeni stok yolu kapalı (D0 açık): % yazılamaz', tg_table_name using errcode = 'M2001';
  end if;
  if new.donem_id is distinct from v_donem then
    raise exception 'Kapalı döneme (%) yazılamaz; açık dönem %', new.donem_id, v_donem using errcode = 'M2004';
  end if;
  -- Alan erişimi tabloya göre iç içe: plpgsql kayıt alanını koşul yanlış olsa da çözmeye çalışır.
  if tg_op = 'UPDATE' then
    if tg_table_name = 'stk2_hareket' then
      if (to_jsonb(new) - 'iptal' - 'iptal_zamani') is distinct from (to_jsonb(old) - 'iptal' - 'iptal_zamani') then
        raise exception 'Stok satırı değiştirilemez — fişi geri alın' using errcode = 'M2010';
      end if;
      if (to_jsonb(old) ->> 'iptal')::boolean and not (to_jsonb(new) ->> 'iptal')::boolean then
        raise exception 'Geri alınmış kayıt yeniden açılamaz' using errcode = 'M2010';
      end if;
    elsif tg_table_name = 'stk2_fis' then
      if (to_jsonb(new) - 'iptal' - 'iptal_zamani' - 'iptal_istek' - 'iptal_neden_id' - 'iptal_aciklama' - 'iptal_eden')
         is distinct from (to_jsonb(old) - 'iptal' - 'iptal_zamani' - 'iptal_istek' - 'iptal_neden_id' - 'iptal_aciklama' - 'iptal_eden') then
        raise exception 'Stok fişi değiştirilemez — geri alın' using errcode = 'M2010';
      end if;
      if (to_jsonb(old) ->> 'iptal')::boolean and not (to_jsonb(new) ->> 'iptal')::boolean then
        raise exception 'Geri alınmış kayıt yeniden açılamaz' using errcode = 'M2010';
      end if;
    elsif tg_table_name = 'stk_kaynak_bag' then
      if (to_jsonb(new) - 'cozuldu' - 'cozulme_zamani') is distinct from (to_jsonb(old) - 'cozuldu' - 'cozulme_zamani')
         or ((to_jsonb(old) ->> 'cozuldu')::boolean and not (to_jsonb(new) ->> 'cozuldu')::boolean) then
        raise exception 'Kaynak bağı değiştirilemez (yalnız çözülür)' using errcode = 'M2010';
      end if;
    elsif tg_table_name = 'stk_bakiye' then
      if (to_jsonb(new) - 'miktar') is distinct from (to_jsonb(old) - 'miktar') then
        raise exception 'Bakiye anahtarı değiştirilemez' using errcode = 'M2010';
      end if;
    end if;
  end if;
  if tg_table_name = 'stk2_hareket' and tg_op = 'INSERT' then
    -- Ö-6 ikinci denetim + D-4: depo boş olamaz (NOT NULL), depo aktif olmalı.
    if not exists (select 1 from public.stk_depo where id = new.depo_id and aktif) then
      raise exception 'Pasif ya da bulunmayan depoya stok satırı yazılamaz: %', public.stk2_ad('depo', new.depo_id) using errcode = 'M2030';
    end if;
    if new.donem_id is distinct from (select donem_id from public.stk2_fis where id = new.fis_id) then
      raise exception 'Satırın dönemi fişin dönemiyle aynı olmalı' using errcode = 'M2004';
    end if;
  end if;
  return new;
end $$;

create trigger stk2_defter_koru before insert or update or delete on public.stk2_fis
  for each row execute function public.stk2_defter_koru();
create trigger stk2_defter_koru before insert or update or delete on public.stk2_hareket
  for each row execute function public.stk2_defter_koru();
create trigger stk2_defter_koru before insert or update or delete on public.stk_bakiye
  for each row execute function public.stk2_defter_koru();
create trigger stk2_defter_koru before insert or update or delete on public.stk_kaynak_bag
  for each row execute function public.stk2_defter_koru();

-- ───────────────────────────── TANIM KURALLARI (tetikleyici: doğrudan yazma da uyar) ─────────────────────────────
-- D-3 / D-5: pasife alma ve silme reddi — bütün nedenler tek iletide.
create function public.stk2_depo_koru() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  nedenler text[] := '{}';
  v_sayi bigint;
begin
  if tg_op = 'UPDATE' and old.aktif and not new.aktif then
    select count(*) into v_sayi from public.stk_bakiye b join public.stk2_ayar a on a.id = 'tekil' and b.donem_id = a.acik_donem
      where b.depo_id = old.id and b.miktar <> 0;
    if v_sayi > 0 then nedenler := nedenler || format('fiziksel bakiyesi olan %s varyant', v_sayi); end if;
    select count(*) into v_sayi from public.urun_stok_ayar where varsayilan_depo_id = old.id;
    if v_sayi > 0 then nedenler := nedenler || format('varsayılan deposu bu depo olan %s ürün', v_sayi); end if;
    if cardinality(nedenler) > 0 then
      raise exception 'Depo pasife alınamaz (%): %', old.ad, array_to_string(nedenler, '; ') using errcode = 'M2033';
    end if;
  elsif tg_op = 'DELETE' then
    select count(*) into v_sayi from public.stk2_hareket where depo_id = old.id;
    if v_sayi > 0 then nedenler := nedenler || format('%s stok satırı', v_sayi); end if;
    select count(*) into v_sayi from public.stk2_fis where kaynak_depo_id = old.id or hedef_depo_id = old.id;
    if v_sayi > 0 then nedenler := nedenler || format('%s transfer fişi', v_sayi); end if;
    select count(*) into v_sayi from public.urun_stok_ayar where varsayilan_depo_id = old.id;
    if v_sayi > 0 then nedenler := nedenler || format('varsayılan deposu bu depo olan %s ürün', v_sayi); end if;
    if cardinality(nedenler) > 0 then
      raise exception 'Depo silinemez (%): %', old.ad, array_to_string(nedenler, '; ') using errcode = 'M2034';
    end if;
    return old;
  end if;
  return new;
end $$;
create trigger stk2_depo_koru before update or delete on public.stk_depo
  for each row execute function public.stk2_depo_koru();

-- B-5 + varsayılan depo: ana birim ürünün ilk stok satırından sonra değişmez; varsayılan depo aktif olmalı (paylaşımlı kilitle —
-- eşzamanlı pasife almayla sıraya girer).
create function public.stk2_urun_ayar_koru() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  -- Ana birim aktif olmalı. Birim satırı PAYLAŞIMLI kilitlenir: eşzamanlı pasife alma (özel satır kilidi) ile sıraya girer; kilitten
  -- sonra aktiflik yeniden okunur (READ COMMITTED: kilitli satırın son hâli).
  if tg_op = 'INSERT' or new.ana_birim_id is distinct from old.ana_birim_id then
    perform 1 from public.birim where id = new.ana_birim_id and aktif for share;
    if not found then raise exception 'Ana birim pasif ya da yok: %', public.stk2_ad('birim', new.ana_birim_id) using errcode = 'M2049'; end if;
  end if;
  if tg_op = 'UPDATE' and new.ana_birim_id is distinct from old.ana_birim_id then
    if exists (select 1 from public.stk2_hareket where urun_id = old.urun_id) then
      raise exception 'Ürünün stok hareketi var: ana birim değiştirilemez (%)', public.stk2_ad('urun', old.urun_id) using errcode = 'M2044';
    end if;
    if exists (select 1 from public.urun_birim where urun_id = old.urun_id and aktif) then
      raise exception 'Ürüne özgü dönüşümler eski ana birime göre tanımlı: önce onları pasife alın (%)', public.stk2_ad('urun', old.urun_id) using errcode = 'M2045';
    end if;
  end if;
  if new.varsayilan_depo_id is not null and (tg_op = 'INSERT' or new.varsayilan_depo_id is distinct from old.varsayilan_depo_id) then
    perform 1 from public.stk_depo where id = new.varsayilan_depo_id and aktif for share;
    if not found then
      raise exception 'Varsayılan depo pasif ya da yok: %', public.stk2_ad('depo', new.varsayilan_depo_id) using errcode = 'M2030';
    end if;
  end if;
  new.guncelleme := now();
  return new;
end $$;
create trigger stk2_urun_ayar_koru before insert or update on public.urun_stok_ayar
  for each row execute function public.stk2_urun_ayar_koru();

-- urun_birim değişikliği ürünün ayar satırını ÖZEL kilitler: aynı ürüne fiş yazan işlem (paylaşımlı) ile sıraya girer → fiş ya eski
-- ya yeni katsayıyı bütünüyle kullanır.
create function public.stk2_urun_birim_koru() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_ana text;
begin
  select ana_birim_id into v_ana from public.urun_stok_ayar where urun_id = new.urun_id for update;
  if new.birim_id = v_ana then
    raise exception 'Ana birim için ayrı dönüşüm tanımlanmaz (katsayısı her zaman 1)' using errcode = 'M2047';
  end if;
  -- Aktif ürün birimi yalnız aktif birimle (kilit sırası: ürün ayarı → birim; pasife alma yalnız birimi kilitler, döngü yok).
  if new.aktif then
    perform 1 from public.birim where id = new.birim_id and aktif for share;
    if not found then raise exception 'Birim pasif ya da yok: % — ürüne bağlanamaz', public.stk2_ad('birim', new.birim_id) using errcode = 'M2049'; end if;
  end if;
  new.guncelleme := now();
  return new;
end $$;
create trigger stk2_urun_birim_koru before insert or update on public.urun_birim
  for each row execute function public.stk2_urun_birim_koru();

-- Genel dönüşüm yalnız aktif birimler arasında yazılır (iki birim de paylaşımlı kilitlenir, kimlik sırasıyla).
create function public.stk2_birim_donusum_koru() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_sayi int;
begin
  select count(*) into v_sayi from (select 1 from public.birim where id in (new.kaynak_birim_id, new.hedef_birim_id) and aktif
    order by id for share) x;
  if v_sayi < 2 then
    raise exception 'Genel dönüşümde birimlerden biri pasif ya da yok (% → %)', public.stk2_ad('birim', new.kaynak_birim_id),
      public.stk2_ad('birim', new.hedef_birim_id) using errcode = 'M2049';
  end if;
  return new;
end $$;
create trigger stk2_birim_donusum_koru before insert or update on public.birim_donusum
  for each row execute function public.stk2_birim_donusum_koru();

-- Birim pasife alma (doğrudan yazma da uyar): ürünün ana birimiyse ya da aktif ürün biriminde kullanılıyorsa ret — bütün nedenler tek
-- iletide. Geçmiş stok satırları (stk2_hareket.girilen_birim_id, katsayı) ENGEL değildir ve DEĞİŞMEZ: satır kendi katsayısını taşır.
-- Satır kilidini UPDATE alır (tetikleyiciden önce, son hâl üzerinde) → eşzamanlı ürün birimi / ana birim tanımıyla sıraya girer.
create function public.stk2_birim_koru() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  nedenler text[] := '{}';
  v_sayi bigint;
begin
  if old.aktif and not new.aktif then
    select count(*) into v_sayi from public.urun_stok_ayar where ana_birim_id = old.id;
    if v_sayi > 0 then nedenler := nedenler || format('ana birimi bu birim olan %s ürün', v_sayi); end if;
    select count(*) into v_sayi from public.urun_birim where birim_id = old.id and aktif;
    if v_sayi > 0 then nedenler := nedenler || format('bu birimi aktif kullanan %s ürün birimi', v_sayi); end if;
    if cardinality(nedenler) > 0 then
      raise exception 'Birim pasife alınamaz (%): %', old.ad, array_to_string(nedenler, '; ') using errcode = 'M2056';
    end if;
  end if;
  return new;
end $$;
create trigger stk2_birim_koru before update on public.birim
  for each row execute function public.stk2_birim_koru();

-- ───────────────────────────── TANIM İŞLEVLERİ ─────────────────────────────
create function public.stk2_depo_ekle(p_ad text, p_aciklama text default null, p_sira int default 0) returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_id text;
begin
  perform public.stk2_yetki(array['tanimlar', 'stok'], 'duzenleme');
  insert into public.stk_depo (ad, aciklama, sira) values (btrim(p_ad), p_aciklama, coalesce(p_sira, 0)) returning id into v_id;
  return v_id;
exception when unique_violation then
  raise exception 'Aynı adla aktif depo var: %', btrim(p_ad) using errcode = 'M2035';
end $$;

create function public.stk2_depo_guncelle(p_id text, p_ad text, p_aciklama text default null, p_sira int default null) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.stk2_yetki(array['tanimlar', 'stok'], 'duzenleme');
  update public.stk_depo set ad = btrim(p_ad), aciklama = coalesce(p_aciklama, aciklama), sira = coalesce(p_sira, sira) where id = p_id;
  if not found then raise exception 'Depo yok: %', p_id using errcode = 'M2031'; end if;
exception when unique_violation then
  raise exception 'Aynı adla aktif depo var: %', btrim(p_ad) using errcode = 'M2035';
end $$;

create function public.stk2_depo_aktif(p_id text, p_aktif boolean) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.stk2_yetki(array['tanimlar', 'stok'], 'duzenleme');
  update public.stk_depo set aktif = p_aktif where id = p_id;
  if not found then raise exception 'Depo yok: %', p_id using errcode = 'M2031'; end if;
exception when unique_violation then
  raise exception 'Aynı adla aktif depo var: yeniden aktif edilemez' using errcode = 'M2035';
end $$;

create function public.stk2_depo_sil(p_id text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.stk2_yetki(array['tanimlar', 'stok'], 'silme');
  delete from public.stk_depo where id = p_id;
  if not found then raise exception 'Depo yok: %', p_id using errcode = 'M2031'; end if;
end $$;

create function public.stk2_birim_ekle(p_ad text, p_kisa text default null) returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_id text;
begin
  perform public.stk2_yetki(array['tanimlar', 'stok'], 'duzenleme');
  insert into public.birim (ad, kisa) values (btrim(p_ad), nullif(btrim(p_kisa), '')) returning id into v_id;
  return v_id;
exception when unique_violation then
  raise exception 'Aynı adla aktif birim var: %', btrim(p_ad) using errcode = 'M2048';
end $$;

-- B-7: ad değişikliği yalnız ad alanını değiştirir; bakiye anahtarında birim yoktur.
create function public.stk2_birim_guncelle(p_id text, p_ad text, p_kisa text default null) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.stk2_yetki(array['tanimlar', 'stok'], 'duzenleme');
  update public.birim set ad = btrim(p_ad), kisa = coalesce(nullif(btrim(p_kisa), ''), kisa) where id = p_id;
  if not found then raise exception 'Birim yok: %', p_id using errcode = 'M2049'; end if;
exception when unique_violation then
  raise exception 'Aynı adla aktif birim var: %', btrim(p_ad) using errcode = 'M2048';
end $$;

-- Yetkili pasife alma / yeniden aktif etme yolu. Kurallar tetikleyicide (stk2_birim_koru); burada yetki, satır kilidi ve iletiler.
-- Yeniden aktif ederken aynı adla aktif birim varsa ad dizini reddeder (M2048).
create function public.stk2_birim_aktif(p_id text, p_aktif boolean) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.stk2_yetki(array['tanimlar', 'stok'], 'duzenleme');
  if p_aktif is null then raise exception 'Aktiflik değeri verilmeli' using errcode = 'M2012'; end if;
  perform 1 from public.birim where id = p_id for update;
  if not found then raise exception 'Birim yok: %', p_id using errcode = 'M2049'; end if;
  update public.birim set aktif = p_aktif where id = p_id;
exception when unique_violation then
  raise exception 'Aynı adla aktif birim var: yeniden aktif edilemez' using errcode = 'M2048';
end $$;

create function public.stk2_birim_donusum_tanimla(p_kaynak text, p_hedef text, p_katsayi numeric) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.stk2_yetki(array['tanimlar', 'stok'], 'duzenleme');
  insert into public.birim_donusum (kaynak_birim_id, hedef_birim_id, katsayi) values (p_kaynak, p_hedef, p_katsayi)
  on conflict (kaynak_birim_id, hedef_birim_id) do update set katsayi = excluded.katsayi;
end $$;

-- Ürünün stok ayarı: ana birim, varsayılan depo, hassasiyet. Ana birim kilidi ve varsayılan depo denetimi tetikleyicide.
create function public.stk2_urun_stok_ayar(p_urun_id text, p_ana_birim_id text, p_varsayilan_depo_id text default null,
  p_ondalik int default 0, p_adim numeric default null) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.stk2_yetki(array['stok'], 'duzenleme');
  if not exists (select 1 from public.urunler where id = p_urun_id) then
    raise exception 'Ürün yok: %', p_urun_id using errcode = 'M2042';
  end if;
  if not exists (select 1 from public.birim where id = p_ana_birim_id and aktif) then
    raise exception 'Ana birim pasif ya da yok: %', public.stk2_ad('birim', p_ana_birim_id) using errcode = 'M2049';
  end if;
  insert into public.urun_stok_ayar (urun_id, ana_birim_id, varsayilan_depo_id, ondalik, adim)
  values (p_urun_id, p_ana_birim_id, p_varsayilan_depo_id, coalesce(p_ondalik, 0), p_adim)
  on conflict (urun_id) do update set ana_birim_id = excluded.ana_birim_id, varsayilan_depo_id = excluded.varsayilan_depo_id,
    ondalik = excluded.ondalik, adim = excluded.adim;
end $$;

-- Ürüne izinli birim. Katsayı verilmezse yalnız DOĞRUDAN genel dönüşümden (birim → ana birim) alınır; zincir yok (B-1).
create function public.stk2_urun_birim_tanimla(p_urun_id text, p_birim_id text, p_katsayi numeric, p_kullanim text[],
  p_aktif boolean default true) returns numeric
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_ana text;
  v_k numeric;
  v_kaynak text := 'urun';
begin
  perform public.stk2_yetki(array['stok'], 'duzenleme');
  select ana_birim_id into v_ana from public.urun_stok_ayar where urun_id = p_urun_id for update;
  if not found then raise exception 'Ürünün ana birimi tanımlı değil: %', public.stk2_ad('urun', p_urun_id) using errcode = 'M2041'; end if;
  v_k := p_katsayi;
  if v_k is null then
    select katsayi into v_k from public.birim_donusum where kaynak_birim_id = p_birim_id and hedef_birim_id = v_ana;
    if not found then
      raise exception 'Bu birimden ana birime doğrudan genel dönüşüm yok (zincirleme hesaplanmaz) — katsayıyı ürüne özgü girin'
        using errcode = 'M2046';
    end if;
    v_kaynak := 'genel';
  end if;
  insert into public.urun_birim (urun_id, birim_id, katsayi, kaynak, kullanim, aktif)
  values (p_urun_id, p_birim_id, v_k, v_kaynak, p_kullanim, coalesce(p_aktif, true))
  on conflict (urun_id, birim_id) do update set katsayi = excluded.katsayi, kaynak = excluded.kaynak, kullanim = excluded.kullanim,
    aktif = excluded.aktif;
  return v_k;
end $$;

create function public.stk2_neden_ekle(p_ad text, p_turler text[]) returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_id text;
begin
  perform public.stk2_yetki(array['tanimlar', 'stok'], 'duzenleme');
  insert into public.stk2_neden (ad, turler) values (btrim(p_ad), p_turler) returning id into v_id;
  return v_id;
-- A1-E kapanışı (12 Aralık): aynı adla aktif neden (stk2_neden_ad_aktif) ham 23505 yerine adlı + kodlu ret. Depo (M2035) ve birim (M2048)
-- eklemeyle aynı düzen: istemci bu kodu "önceki deneme yazmış olabilir" diye sunucudan doğrular (çift kayıt yok, yanlış "kaydedilmedi" yok).
exception when unique_violation then
  raise exception 'Aynı adla aktif neden var: «%»', btrim(p_ad) using errcode = 'M2018';
end $$;

-- ───────────────────────────── DÖNEM AÇMA VE DURDURMA ─────────────────────────────
-- Dönem açma: YALNIZ yerel sınamada çağrılır (gerçek açma kesim işidir, kapsam dışı). Ortak satırı ÖZEL kilitler: sürmekte olan her
-- eski / yeni yazma bitene kadar bekler, sonra eski dönemi kapatıp yenisini açar.
create function public.stk2_donem_ac(p_yeni text) returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  a public.stk2_ayar;
begin
  perform public.stk2_yonetici();
  select * into a from public.stk2_ayar where id = 'tekil' for update;
  if exists (select 1 from public.stk2_donem where id = p_yeni) then
    raise exception 'Dönem zaten var: %', p_yeni using errcode = 'M2005';
  end if;
  update public.stk2_donem set durum = 'kapali' where id = a.acik_donem;
  insert into public.stk2_donem (id, sira, durum) select p_yeni, max(sira) + 1, 'acik' from public.stk2_donem;
  update public.stk2_ayar set acik_donem = p_yeni, guncelleme = now() where id = 'tekil';
  return p_yeni;
end $$;

-- Durdurma anahtarı (220 §9.7): yalnız Yönetici. Açıkken her stk2_ stok yazma işlevi grubun başında reddeder.
create function public.stk2_durdurma(p_durdur boolean, p_neden text default null) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.stk2_yonetici();
  perform 1 from public.stk2_ayar where id = 'tekil' for update;
  if p_durdur and nullif(btrim(coalesce(p_neden, '')), '') is null then
    raise exception 'Durdurma nedeni yazılmalı' using errcode = 'M2006';
  end if;
  update public.stk2_ayar set stok_yazma_durduruldu = p_durdur, durdurma_nedeni = case when p_durdur then btrim(p_neden) end,
    durdurma_zamani = case when p_durdur then now() end, guncelleme = now() where id = 'tekil';
end $$;

-- ───────────────────────────── BİRİM ÇEVİRME (sunucu hesaplar) ─────────────────────────────
-- Girilen miktar + birim → katsayı + ana miktar. urun_stok_ayar satırı çağıran tarafından kilitlenmiş olmalı. Hassasiyete oturmayan
-- ana miktar sessizce yuvarlanmaz: en yakın iki geçerli değer iletide (B-3).
create function public.stk2_cevir(p_urun_id text, p_birim_id text, p_girilen numeric, p_alan text,
  out katsayi numeric, out ana numeric)
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  u public.urun_stok_ayar;
  ub public.urun_birim;
  v_adim numeric;
  v_alt numeric;
  v_ust numeric;
  v_birim_ad text;
begin
  select * into u from public.urun_stok_ayar where urun_id = p_urun_id;
  if not found then raise exception 'Ürünün ana birimi tanımlı değil: %', public.stk2_ad('urun', p_urun_id) using errcode = 'M2041'; end if;
  if p_girilen is null or p_girilen <= 0 then
    raise exception 'Girilen miktar sıfırdan büyük olmalı' using errcode = 'M2050';
  end if;
  if not exists (select 1 from public.birim where id = coalesce(p_birim_id, u.ana_birim_id) and aktif) then
    raise exception 'Birim pasif ya da yok: %', public.stk2_ad('birim', p_birim_id) using errcode = 'M2053';
  end if;
  if p_birim_id is null or p_birim_id = u.ana_birim_id then
    katsayi := 1;
  else
    select ad into v_birim_ad from public.birim where id = p_birim_id;
    select * into ub from public.urun_birim where urun_id = p_urun_id and birim_id = p_birim_id and aktif;
    if not found then
      raise exception 'Bu ürün için % biriminin ana birime dönüşümü tanımlı değil (zincirleme hesaplanmaz)', coalesce(v_birim_ad, p_birim_id)
        using errcode = 'M2051';
    end if;
    if not (p_alan = any (ub.kullanim)) then
      raise exception 'Bu ürün için % birimi "%" işleminde izinli değil', v_birim_ad, p_alan using errcode = 'M2052';
    end if;
    katsayi := ub.katsayi;
  end if;
  ana := p_girilen * katsayi;
  v_adim := coalesce(u.adim, power(10::numeric, -u.ondalik));
  if ana <> round(ana, u.ondalik) or mod(ana, v_adim) <> 0 then
    v_alt := floor(ana / v_adim) * v_adim;
    v_ust := ceil(ana / v_adim) * v_adim;
    raise exception 'Ana miktar % ürünün hassasiyetine oturmuyor; en yakın geçerli değerler: % / % (sessiz yuvarlama yapılmaz)',
      trim_scale(ana), case when v_alt > 0 then trim_scale(v_alt)::text else '—' end, trim_scale(v_ust) using errcode = 'M2054';
  end if;
  if ana <= 0 then
    raise exception 'Ana miktar sıfır olamaz' using errcode = 'M2054';
  end if;
end $$;

-- ───────────────────────────── S-3: MALİ YARI KAPISI (A4 mali yazıcıları çağırır) ─────────────────────────────
-- Stok satırı içeren bir kullanıcı işleminin mali yarısı (cari / kasa) ayrıca yazılamaz: mali yazıcı önce bu kapıyı çağırır; kapı,
-- AYNI veritabanı işleminde bu grup kimliğiyle stok fişinin yazıldığını (işlem içi işaret) ve fişin defterde geri alınmamış durduğunu
-- (olusturma = now() → aynı işlem) ister. Stok fişi reddedildiyse işlem / alt işlem geri döndüğünden işaret de fiş de yoktur → ret.
-- Hiçbir role açılmaz (iç işlev). Tam mali akış A4'te; A1'de yalnız kural yeri ve sınaması var.
create function public.stk2_mali_grup_kapi(p_islem_grubu text) returns text
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  v_donem text;
  v_grup text;
begin
  v_donem := public.stk2_kapi();
  v_grup := btrim(coalesce(p_islem_grubu, ''));
  if v_grup = '' then
    raise exception 'Mali yarı için işlem grubu kimliği zorunlu — kayıt yapılmadı' using errcode = 'M2080';
  end if;
  if position('|' || v_grup || '|' in coalesce(current_setting('stk2.grup_yazildi', true), '')) = 0
     or not exists (select 1 from public.stk2_fis where islem_grubu = v_grup and not iptal and olusturma = now()) then
    raise exception 'Stok satırı içeren işlem grubunun (%) mali yarısı ayrıca yazılamaz: bu işlemde grubun stok fişi yazılmadı ya da reddedildi — kayıt yapılmadı',
      v_grup using errcode = 'M2080';
  end if;
  return v_donem;
end $$;

-- ───────────────────────────── STOK FİŞİ YAZMA ─────────────────────────────
-- Tek giriş noktası. Bir çağrı = bir kullanıcı işlemi = tek veritabanı işlemi = bir fiş: ya bütünüyle yazılır ya hiç.
-- Kilit sırası (her yazma yolu aynı): istek (danışma kilidi) → ortak satır (paylaşımlı) → depolar (paylaşımlı, kimlik sırası) →
-- ürün ayarları (paylaşımlı, kimlik sırası) → bakiye satırları (özel, (varyant, depo) sırası).
-- Yük: {istek, tur, satirlar:[{varyant_id, depo_id, girilen_miktar, birim_id, yon?, ana_miktar?, katsayi?}], kaynak_depo_id?,
--        hedef_depo_id?, neden_id?, aciklama?}. donem_id gönderilirse ret (sunucu yazar).
create function public.stk2_fis_yaz(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_istek text;
  v_ozet text;
  v_var public.stk2_istek;
  v_donem text;
  v_tur text;
  v_alan text;
  v_fis_id text;
  v_no text;
  v_kaynak text;
  v_hedef text;
  v_neden text;
  s jsonb;
  v_satir_no int := 0;
  v_i int := 0;
  v_varyant text;
  v_urun text;
  v_depo text;
  v_birim text;
  v_girilen numeric;
  v_yon int;
  c record;
  v_satirlar jsonb := '[]'::jsonb;
  h record;
  v_bak numeric;
  v_kalan numeric;
  g record;
  v_al numeric;
  v_diger text;
  v_sonuc jsonb;
  v_anahtar text;
  v_grup text;
begin
  if p is null or jsonb_typeof(p) <> 'object' then
    raise exception 'Fiş yükü nesne olmalı' using errcode = 'M2012';
  end if;
  if p ? 'donem_id' then
    raise exception 'Dönem istemciden gönderilmez; sunucu açık dönemi yazar — istek reddedildi' using errcode = 'M2011';
  end if;
  select string_agg(k, ', ') into v_anahtar from jsonb_object_keys(p) k
    where k not in ('istek', 'tur', 'satirlar', 'kaynak_depo_id', 'hedef_depo_id', 'neden_id', 'aciklama', 'islem_grubu');
  if v_anahtar is not null then
    raise exception 'Tanınmayan alan: % — istek reddedildi (sessizce yok sayılmaz)', v_anahtar using errcode = 'M2012';
  end if;
  v_istek := btrim(coalesce(p ->> 'istek', ''));
  if v_istek = '' then raise exception 'İstek kimliği zorunlu' using errcode = 'M2012'; end if;
  v_ozet := md5((p - 'istek')::text);
  v_grup := nullif(btrim(coalesce(p ->> 'islem_grubu', '')), '');
  if v_grup is not null and (length(v_grup) > 120 or position('|' in v_grup) > 0) then
    raise exception 'İşlem grubu kimliği en çok 120 karakter olur ve | içeremez' using errcode = 'M2012';
  end if;

  -- İSTEK: aynı kimlik sırayla işlenir. Kayıt varsa: aynı içerik → kayıtlı sonuç aynen; farklı içerik → ret.
  perform pg_advisory_xact_lock(hashtextextended('stk2:' || v_istek, 0));
  select * into v_var from public.stk2_istek where istek = v_istek;
  if found then
    if v_var.islem = 'fis' and v_var.ozet = v_ozet then return v_var.sonuc; end if;
    raise exception 'Aynı istek kimliği farklı içerikle geldi (%) — kayıt yapılmadı', v_istek using errcode = 'M2013';
  end if;

  v_donem := public.stk2_kapi();
  perform public.stk2_yetki(array['stok'], 'kaydetme');

  v_tur := p ->> 'tur';
  if v_tur is null or v_tur not in ('GIR', 'CIK', 'TRF', 'SAY', 'ACL', 'ACD') then
    raise exception 'Fiş türü geçersiz: %', coalesce(v_tur, '(boş)') using errcode = 'M2014';
  end if;
  if v_tur in ('ACL', 'ACD') then perform public.stk2_yonetici(); end if;
  v_alan := case v_tur when 'GIR' then 'giris' when 'CIK' then 'cikis' when 'TRF' then 'transfer' when 'SAY' then 'sayim' else 'acilis' end;
  if jsonb_typeof(p -> 'satirlar') is distinct from 'array' or jsonb_array_length(p -> 'satirlar') = 0 then
    raise exception 'Fişte en az bir satır olmalı' using errcode = 'M2015';
  end if;
  if jsonb_array_length(p -> 'satirlar') > 500 then
    raise exception 'Bir fişte en çok 500 satır' using errcode = 'M2015';
  end if;

  v_neden := nullif(p ->> 'neden_id', '');
  if v_tur in ('CIK', 'SAY', 'ACD') and v_neden is null then
    raise exception 'Bu fiş türünde neden zorunlu' using errcode = 'M2016';
  end if;
  if v_neden is not null and not exists (select 1 from public.stk2_neden where id = v_neden and aktif and v_tur = any (turler)) then
    raise exception 'Neden bu fiş türü için geçerli değil: %', public.stk2_ad('neden', v_neden) using errcode = 'M2016';
  end if;

  if v_tur = 'TRF' then
    v_kaynak := nullif(p ->> 'kaynak_depo_id', '');
    v_hedef := nullif(p ->> 'hedef_depo_id', '');
    if v_kaynak is null or v_hedef is null then
      raise exception 'Transferde kaynak ve hedef depo zorunlu' using errcode = 'M2032';
    end if;
    if v_kaynak = v_hedef then
      raise exception 'Transferde kaynak ve hedef depo aynı olamaz' using errcode = 'M2032';
    end if;
  elsif p ? 'kaynak_depo_id' or p ? 'hedef_depo_id' then
    raise exception 'Kaynak / hedef depo yalnız transferde verilir' using errcode = 'M2012';
  end if;

  -- Satırları çöz (varyant → ürün, depo, yön). Henüz kilit yok; kilitler aşağıda sıralı alınır.
  create temp table if not exists stk2_tmp_satir (
    sira int, varyant_id text, urun_id text, depo_id text, girilen numeric, birim_id text, yon int, istemci_ana numeric,
    istemci_katsayi numeric, katsayi numeric, ana numeric) on commit drop;
  truncate pg_temp.stk2_tmp_satir;
  for s in select value from jsonb_array_elements(p -> 'satirlar') loop
    v_i := v_i + 1;
    if jsonb_typeof(s) <> 'object' then raise exception 'Satır % nesne değil', v_i using errcode = 'M2012'; end if;
    select string_agg(k, ', ') into v_anahtar from jsonb_object_keys(s) k
      where k not in ('varyant_id', 'urun_id', 'depo_id', 'girilen_miktar', 'birim_id', 'yon', 'ana_miktar', 'katsayi');
    if v_anahtar is not null then
      raise exception 'Satır %: tanınmayan alan % — istek reddedildi', v_i, v_anahtar using errcode = 'M2012';
    end if;
    v_varyant := s ->> 'varyant_id';
    select urun_id into v_urun from public.stk_varyant where id = v_varyant;
    if not found then raise exception 'Satır %: varyant yok (%)', v_i, v_varyant using errcode = 'M2040'; end if;
    -- A1-E: ekran ürünü kimlikle seçer ve satıra yazar; varyant başka ürüne aitse (bayat liste, yanlış eşleme) satır yazılmaz.
    if s ? 'urun_id' and (s ->> 'urun_id') is distinct from v_urun then
      raise exception 'Satır %: varyant % seçilen ürüne ait değil (%) — kayıt yapılmadı', v_i, public.stk2_ad('varyant', v_varyant),
        public.stk2_ad('urun', s ->> 'urun_id') using errcode = 'M2040';
    end if;
    begin
      v_girilen := (s ->> 'girilen_miktar')::numeric;
    exception when others then
      raise exception 'Satır %: girilen miktar sayı değil', v_i using errcode = 'M2050';
    end;
    if v_girilen is null or v_girilen <= 0 then
      raise exception 'Satır %: girilen miktar sıfırdan büyük olmalı', v_i using errcode = 'M2050';
    end if;
    v_birim := nullif(s ->> 'birim_id', '');
    if v_tur = 'TRF' then
      if s ? 'depo_id' then raise exception 'Satır %: transferde satır deposu verilmez', v_i using errcode = 'M2012'; end if;
      if s ? 'yon' then raise exception 'Satır %: transferde yön verilmez', v_i using errcode = 'M2012'; end if;
      insert into pg_temp.stk2_tmp_satir values (v_i, v_varyant, v_urun, v_kaynak, v_girilen, v_birim, -1, (s ->> 'ana_miktar')::numeric,
        (s ->> 'katsayi')::numeric, null, null);
      insert into pg_temp.stk2_tmp_satir values (v_i, v_varyant, v_urun, v_hedef, v_girilen, v_birim, 1, (s ->> 'ana_miktar')::numeric,
        (s ->> 'katsayi')::numeric, null, null);
    else
      v_depo := nullif(s ->> 'depo_id', '');
      if v_depo is null then raise exception 'Satır %: depo zorunlu', v_i using errcode = 'M2036'; end if;
      if v_tur in ('SAY', 'ACD') then
        if coalesce(s ->> 'yon', '') not in ('arti', 'eksi') then
          raise exception 'Satır %: yön arti ya da eksi olmalı', v_i using errcode = 'M2017';
        end if;
        v_yon := case s ->> 'yon' when 'arti' then 1 else -1 end;
      else
        if s ? 'yon' then raise exception 'Satır %: bu fiş türünde yön verilmez', v_i using errcode = 'M2012'; end if;
        v_yon := case when v_tur in ('GIR', 'ACL') then 1 else -1 end;
      end if;
      insert into pg_temp.stk2_tmp_satir values (v_i, v_varyant, v_urun, v_depo, v_girilen, v_birim, v_yon, (s ->> 'ana_miktar')::numeric,
        (s ->> 'katsayi')::numeric, null, null);
    end if;
  end loop;

  -- Depolar: paylaşımlı kilit, kimlik sırası. Pasife alma (özel kilit) ile sıraya girer; kilitten sonra aktiflik yeniden okunur.
  for c in select distinct depo_id from pg_temp.stk2_tmp_satir order by depo_id loop
    perform 1 from public.stk_depo where id = c.depo_id for share;
    if not found then raise exception 'Depo yok: %', c.depo_id using errcode = 'M2031'; end if;
    if not (select aktif from public.stk_depo where id = c.depo_id) then
      raise exception 'Pasif depoya stok fişi yazılamaz: %', (select ad from public.stk_depo where id = c.depo_id) using errcode = 'M2030';
    end if;
  end loop;

  -- Ürün ayarları: paylaşımlı kilit, kimlik sırası (ana birim / katsayı değişikliği özel kilitle sıraya girer).
  for c in select distinct urun_id from pg_temp.stk2_tmp_satir order by urun_id loop
    perform 1 from public.urun_stok_ayar where urun_id = c.urun_id for share;
    if not found then raise exception 'Ürünün ana birimi tanımlı değil: %', public.stk2_ad('urun', c.urun_id) using errcode = 'M2041'; end if;
  end loop;

  -- Birim çevirme (kilit altında okunan katsayıyla). İstemcinin beklediği ana miktar / katsayı farklıysa ret (bayat katsayı).
  for c in select * from pg_temp.stk2_tmp_satir order by sira, yon loop
    select * into h from public.stk2_cevir(c.urun_id, c.birim_id, c.girilen, v_alan);
    if c.istemci_katsayi is not null and c.istemci_katsayi <> h.katsayi then
      raise exception 'Satır %: katsayı değişmiş (ekranda %, sunucuda %) — ekranı yenileyip yeniden deneyin', c.sira,
        trim_scale(c.istemci_katsayi), trim_scale(h.katsayi) using errcode = 'M2055';
    end if;
    if c.istemci_ana is not null and c.istemci_ana <> h.ana then
      raise exception 'Satır %: ana miktar uyuşmuyor (ekranda %, sunucuda %) — katsayı değişmiş olabilir, yeniden deneyin', c.sira,
        trim_scale(c.istemci_ana), trim_scale(h.ana) using errcode = 'M2055';
    end if;
    update pg_temp.stk2_tmp_satir set katsayi = h.katsayi, ana = h.ana, birim_id = coalesce(birim_id,
      (select ana_birim_id from public.urun_stok_ayar where urun_id = c.urun_id))
      where sira = c.sira and yon = c.yon and depo_id = c.depo_id;
  end loop;

  -- Bakiye satırları: yoksa aç, sonra (varyant, depo) sırasıyla özel kilitle.
  perform set_config('stk2.yaz', '1', true);
  insert into public.stk_bakiye (donem_id, varyant_id, depo_id, urun_id)
    select distinct v_donem, varyant_id, depo_id, urun_id from pg_temp.stk2_tmp_satir order by 2, 3
    on conflict do nothing;
  perform 1 from public.stk_bakiye b where b.donem_id = v_donem
    and (b.varyant_id, b.depo_id) in (select varyant_id, depo_id from pg_temp.stk2_tmp_satir)
    order by b.varyant_id, b.depo_id for update;

  -- Fiş ve satırlar.
  v_no := v_tur || '-' || to_char(now(), 'YYMMDD') || lpad(nextval('public.stk2_fis_no_seq')::text, 6, '0');
  insert into public.stk2_istek (istek, islem, ozet, sonuc) values (v_istek, 'fis', v_ozet, '{}'::jsonb);
  insert into public.stk2_fis (no, tur, donem_id, istek, kaynak_depo_id, hedef_depo_id, neden_id, aciklama, olusturan, islem_grubu)
    values (v_no, v_tur, v_donem, v_istek, v_kaynak, v_hedef, v_neden, nullif(p ->> 'aciklama', ''), auth.uid(), v_grup)
    returning id into v_fis_id;
  -- S-3 işareti: işlem içi (true = yerel). Fiş aşağıda reddedilirse işlem / alt işlem geri döner, işaret de onunla kalkar.
  if v_grup is not null then
    perform set_config('stk2.grup_yazildi', coalesce(current_setting('stk2.grup_yazildi', true), '') || '|' || v_grup || '|', true);
  end if;

  for c in select * from pg_temp.stk2_tmp_satir order by sira, yon loop
    v_satir_no := v_satir_no + 1;
    insert into public.stk2_hareket (fis_id, donem_id, satir_no, varyant_id, urun_id, konum, depo_id, girilen_miktar, girilen_birim_id,
      katsayi, miktar, maliyet_durumu)
    values (v_fis_id, v_donem, v_satir_no, c.varyant_id, c.urun_id, 'depo', c.depo_id, c.girilen, c.birim_id, c.katsayi,
      c.yon * c.ana, case when c.yon > 0 then 'belirlenmedi' end)
    returning * into h;

    if c.yon > 0 then
      update public.stk_bakiye set miktar = miktar + c.ana where donem_id = v_donem and varyant_id = c.varyant_id and depo_id = c.depo_id;
    else
      select miktar into v_bak from public.stk_bakiye where donem_id = v_donem and varyant_id = c.varyant_id and depo_id = c.depo_id;
      if v_bak < c.ana then
        -- F-4: seçilen depo yetmiyor. Başka depodan düşülmez, bölünmez; diğer depolardaki miktar yalnız bilgi olarak gösterilir.
        select string_agg(format('%s %s', d.ad, trim_scale(b.miktar)), ', ' order by d.ad) into v_diger
          from public.stk_bakiye b join public.stk_depo d on d.id = b.depo_id
          where b.donem_id = v_donem and b.varyant_id = c.varyant_id and b.depo_id <> c.depo_id and b.miktar > 0;
        raise exception 'Satır %: % deposunda yeterli stok yok (var %, gereken %). Diğer depolarda: % — başka depodan düşülmez',
          c.sira, (select ad from public.stk_depo where id = c.depo_id), trim_scale(v_bak), trim_scale(c.ana), coalesce(v_diger, 'yok')
          using errcode = 'M2060';
      end if;
      update public.stk_bakiye set miktar = miktar - c.ana where donem_id = v_donem and varyant_id = c.varyant_id and depo_id = c.depo_id;
      -- Kaynak bağı: aynı dönem + varyant + depo, en eski açık giriş önce. Bakiye satırı kilitli olduğundan bu anahtara başka yazan yok.
      v_kalan := c.ana;
      for g in
        select x.id, x.miktar - coalesce((select sum(k.miktar) from public.stk_kaynak_bag k where k.giris_hareket_id = x.id and not k.cozuldu), 0) as acik
          from public.stk2_hareket x
          where x.donem_id = v_donem and x.varyant_id = c.varyant_id and x.depo_id = c.depo_id and x.miktar > 0 and not x.iptal
          order by x.id
      loop
        exit when v_kalan <= 0;
        continue when g.acik <= 0;
        v_al := least(g.acik, v_kalan);
        insert into public.stk_kaynak_bag (donem_id, cikis_hareket_id, giris_hareket_id, miktar) values (v_donem, h.id, g.id, v_al);
        v_kalan := v_kalan - v_al;
      end loop;
      if v_kalan <> 0 then
        raise exception 'İç tutarsızlık: bakiye yeterli göründü ama açık giriş yetmedi (satır %) — kayıt yapılmadı; denetim çalıştırın', c.sira
          using errcode = 'M2061';
      end if;
    end if;
    v_satirlar := v_satirlar || jsonb_build_object('satir_no', h.satir_no, 'hareket_id', h.id, 'varyant_id', h.varyant_id,
      'depo_id', h.depo_id, 'girilen_miktar', h.girilen_miktar, 'birim_id', h.girilen_birim_id, 'katsayi', h.katsayi, 'miktar', h.miktar);
  end loop;

  v_sonuc := jsonb_build_object('fis_id', v_fis_id, 'no', v_no, 'tur', v_tur, 'donem_id', v_donem, 'istek', v_istek, 'satirlar', v_satirlar);
  update public.stk2_istek set sonuc = v_sonuc where istek = v_istek;
  return v_sonuc;
end $$;

-- ───────────────────────────── GERİ ALMA ─────────────────────────────
-- Fişin bütünü geri alınır (iptal işareti + kaynak bağı). Tüketilmiş (açık bağı olan) giriş geri alınamaz, bağlı çıkışlar listelenir.
-- Çıkışın geri alınması bağlarını çözer. Kilit sırası: istek → ortak satır → fiş → depolar → bakiye (fiş yazmayla aynı yön).
create function public.stk2_geri_al(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_istek text;
  v_ozet text;
  v_var public.stk2_istek;
  v_donem text;
  f public.stk2_fis;
  v_neden text;
  c record;
  v_bagli text;
  v_sonuc jsonb;
  v_anahtar text;
begin
  if p is null or jsonb_typeof(p) <> 'object' then raise exception 'Yük nesne olmalı' using errcode = 'M2012'; end if;
  if p ? 'donem_id' then raise exception 'Dönem istemciden gönderilmez' using errcode = 'M2011'; end if;
  select string_agg(k, ', ') into v_anahtar from jsonb_object_keys(p) k where k not in ('istek', 'fis_id', 'neden_id', 'aciklama');
  if v_anahtar is not null then raise exception 'Tanınmayan alan: %', v_anahtar using errcode = 'M2012'; end if;
  v_istek := btrim(coalesce(p ->> 'istek', ''));
  if v_istek = '' then raise exception 'İstek kimliği zorunlu' using errcode = 'M2012'; end if;
  v_ozet := md5((p - 'istek')::text);
  perform pg_advisory_xact_lock(hashtextextended('stk2:' || v_istek, 0));
  select * into v_var from public.stk2_istek where istek = v_istek;
  if found then
    if v_var.islem = 'geri_al' and v_var.ozet = v_ozet then return v_var.sonuc; end if;
    raise exception 'Aynı istek kimliği farklı içerikle geldi (%) — kayıt yapılmadı', v_istek using errcode = 'M2013';
  end if;

  v_donem := public.stk2_kapi();
  perform public.stk2_yetki(array['stok'], 'silme');

  select * into f from public.stk2_fis where id = p ->> 'fis_id' for update;
  if not found then raise exception 'Fiş yok: %', p ->> 'fis_id' using errcode = 'M2070'; end if;
  if f.donem_id <> v_donem then
    raise exception 'Kapalı dönemin (%) fişi geri alınamaz — ileri düzeltme fişi kesin', f.donem_id using errcode = 'M2071';
  end if;
  if f.iptal then raise exception 'Fiş zaten geri alınmış: %', f.no using errcode = 'M2072'; end if;
  if f.tur in ('ACL', 'ACD') then perform public.stk2_yonetici(); end if;
  v_neden := nullif(p ->> 'neden_id', '');
  if v_neden is not null and not exists (select 1 from public.stk2_neden where id = v_neden and aktif and 'GERI' = any (turler)) then
    raise exception 'Neden geri alma için geçerli değil: %', public.stk2_ad('neden', v_neden) using errcode = 'M2016';
  end if;

  for c in select distinct depo_id from public.stk2_hareket where fis_id = f.id order by depo_id loop
    perform 1 from public.stk_depo where id = c.depo_id for share;
    if not (select aktif from public.stk_depo where id = c.depo_id) then
      raise exception 'Pasif depoyu etkileyen fiş geri alınamaz (%) — önce depoyu aktif edin', (select ad from public.stk_depo where id = c.depo_id)
        using errcode = 'M2073';
    end if;
  end loop;
  perform set_config('stk2.yaz', '1', true);
  perform 1 from public.stk_bakiye b where b.donem_id = v_donem
    and (b.varyant_id, b.depo_id) in (select varyant_id, depo_id from public.stk2_hareket where fis_id = f.id)
    order by b.varyant_id, b.depo_id for update;

  -- Önce fişin kendi çıkışlarının bağları çözülür (aynı fişte giriş + çıkış olabilir: SAY / AÇD), sonra girişlerde açık bağ aranır.
  update public.stk_kaynak_bag set cozuldu = true, cozulme_zamani = now()
    where not cozuldu and cikis_hareket_id in (select id from public.stk2_hareket where fis_id = f.id and miktar < 0);
  select string_agg(distinct x.no, ', ') into v_bagli
    from public.stk_kaynak_bag k join public.stk2_hareket hc on hc.id = k.cikis_hareket_id join public.stk2_fis x on x.id = hc.fis_id
    where not k.cozuldu and k.giris_hareket_id in (select id from public.stk2_hareket where fis_id = f.id and miktar > 0);
  if v_bagli is not null then
    raise exception 'Fiş % geri alınamaz: girişi şu fişlerde kullanıldı: % — önce onları geri alın', f.no, v_bagli using errcode = 'M2074';
  end if;

  -- Bakiye: önce çıkışların geri dönüşü (artış), sonra girişlerin geri alınması (azalış) — ara adımda eksi görülmez.
  for c in select * from public.stk2_hareket where fis_id = f.id order by (miktar > 0), satir_no loop
    update public.stk_bakiye set miktar = miktar - c.miktar where donem_id = v_donem and varyant_id = c.varyant_id and depo_id = c.depo_id;
  end loop;
  update public.stk2_hareket set iptal = true, iptal_zamani = now() where fis_id = f.id;

  insert into public.stk2_istek (istek, islem, ozet, sonuc) values (v_istek, 'geri_al', v_ozet, '{}'::jsonb);
  update public.stk2_fis set iptal = true, iptal_zamani = now(), iptal_istek = v_istek, iptal_neden_id = v_neden,
    iptal_aciklama = nullif(p ->> 'aciklama', ''), iptal_eden = auth.uid() where id = f.id;
  v_sonuc := jsonb_build_object('fis_id', f.id, 'no', f.no, 'geri_alindi', true, 'donem_id', v_donem, 'istek', v_istek);
  update public.stk2_istek set sonuc = v_sonuc where istek = v_istek;
  return v_sonuc;
end $$;

-- ───────────────────────────── ORTAK OKUMA GÖRÜNÜMLERİ ─────────────────────────────
-- Açık dönemin bakiyesi (bütün ekran / rapor / işlevler buradan okur; kendi süzgecini yazmaz). İki dönemi toplayan bakiye yoktur.
create view public.stk2_bakiye_v as
  select b.donem_id, b.varyant_id, b.urun_id, b.depo_id, d.ad as depo_ad, b.miktar
  from public.stk_bakiye b
  join public.stk2_ayar a on a.id = 'tekil' and b.donem_id = a.acik_donem
  join public.stk_depo d on d.id = b.depo_id;

-- "Eski bakiye (arşiv)": D0 = mevcut stok tabloları; yalnız karşılaştırma için.
create view public.stk2_eski_bakiye_v as
  select 'D0'::text as donem_id, s.varyant_id, s.urun_id, s.miktar from public.stk_stok s;

create view public.stk2_acik_donem_v as
  select a.acik_donem, a.stok_yazma_durduruldu, a.durdurma_nedeni, a.durdurma_zamani from public.stk2_ayar a where a.id = 'tekil';

-- B-8: bugünkü ürün birim adı → kimlikli birim eşleme önerisi (yalnız okur; ürünlere yazmaz, tahminle bağlamaz).
create view public.stk2_birim_eslesme_onerisi as
  select u.id as urun_id, u.birim as urun_birim_adi,
    case when e.sayi = 1 then e.birim_id end as birim_id,
    case when coalesce(btrim(u.birim), '') = '' then 'birim adı boş' when e.sayi = 0 then 'eşleşmedi'
         when e.sayi = 1 then 'eşleşti' else 'birden çok aday' end as durum
  from public.urunler u
  cross join lateral (
    select count(*) as sayi, min(b.id) as birim_id from public.birim b
    where b.aktif and (lower(btrim(b.ad)) = lower(btrim(u.birim)) or lower(btrim(b.kisa)) = lower(btrim(u.birim)))
  ) e;

-- Denetim (salt okur; K-2, K-3, Ö-6). Her satır bir sınıf; sayi 0 = temiz.
create view public.stk2_denetim_v as
  with a as (select acik_donem from public.stk2_ayar where id = 'tekil'),
  t as (
    select h.donem_id, h.varyant_id, h.depo_id, sum(h.miktar) as toplam
    from public.stk2_hareket h where not h.iptal group by 1, 2, 3
  )
  select 'D1' as kod, 'Σ geçerli satır ≠ bakiye (açık dönem)' as aciklama, count(*) as sayi
    from public.stk_bakiye b join a on b.donem_id = a.acik_donem
    full join t on t.donem_id = b.donem_id and t.varyant_id = b.varyant_id and t.depo_id = b.depo_id
    where coalesce(t.donem_id, b.donem_id) = (select acik_donem from a) and coalesce(t.toplam, 0) <> coalesce(b.miktar, 0)
  union all
  select 'D2', 'eksi bakiye', count(*) from public.stk_bakiye where miktar < 0
  union all
  select 'D3', 'azaltan satırın açık bağ toplamı ≠ kendi miktarı', count(*) from public.stk2_hareket h
    where h.miktar < 0 and not h.iptal
      and coalesce((select sum(k.miktar) from public.stk_kaynak_bag k where k.cikis_hareket_id = h.id and not k.cozuldu), 0) <> -h.miktar
  union all
  select 'D4', 'bağın iki ucu farklı varyant / depo / dönem', count(*) from public.stk_kaynak_bag k
    join public.stk2_hareket c on c.id = k.cikis_hareket_id join public.stk2_hareket g on g.id = k.giris_hareket_id
    where c.varyant_id <> g.varyant_id or c.depo_id <> g.depo_id or c.donem_id <> g.donem_id or k.donem_id <> c.donem_id
  union all
  select 'D5', 'girişin açık bağ toplamı > giriş miktarı', count(*) from public.stk2_hareket g
    where g.miktar > 0 and coalesce((select sum(k.miktar) from public.stk_kaynak_bag k where k.giris_hareket_id = g.id and not k.cozuldu), 0) > g.miktar
  union all
  select 'D6', 'iptal satıra açık bağ', count(*) from public.stk_kaynak_bag k
    join public.stk2_hareket c on c.id = k.cikis_hareket_id join public.stk2_hareket g on g.id = k.giris_hareket_id
    where not k.cozuldu and (c.iptal or g.iptal)
  union all
  select 'D7', 'satır dönemi ≠ fiş dönemi / iptal uyumsuz', count(*) from public.stk2_hareket h join public.stk2_fis f on f.id = h.fis_id
    where h.donem_id <> f.donem_id or h.iptal <> f.iptal
  union all
  select 'D8', 'açık dönemde konumu / deposu boş satır', count(*) from public.stk2_hareket h, a
    where h.donem_id = a.acik_donem and (h.konum is null or h.depo_id is null)
  union all
  select 'D9', 'D0 açıkken yeni defter satırı', count(*) from public.stk2_hareket h, a where a.acik_donem = 'D0' or h.donem_id = 'D0';

-- ───────────────────────────── A1-E OKUMA GÖRÜNÜMLERİ (12 Aralık) ─────────────────────────────
-- Ekranların ad gösterebilmesi için. Kurallar:
--  * Kimlik esas, ad yalnız gösterim: her görünüm kimlik sütunlarını taşır; ekran seçimi ve yazmayı kimlikle yapar. Aynı adlı iki renk / ölçü
--    ayrı satır olarak görünür (renk kodu ayırt etmeye yardım eder); ad değişikliği hiçbir kimliği değiştirmez.
--  * Salt okur: birden çok tabloyu birleştirdikleri için PostgreSQL'de kendiliğinden yazılabilir değiller; ayrıca ERİŞİM bloğunda yalnız
--    SELECT verilir (anon / service_role hiç).
--  * Mali alan YOK: ürün fiyatı, maliyet, tutar, maliyet_durumu, kişi (olusturan / iptal_eden) sütunu seçilmez.

-- Fiş ekranının ürün → renk × ölçü → varyant seçimi. Varyant YARATMAZ; olmayan birleşim ekranda seçilemez.
create view public.stk2_varyant_v as
  select v.id as varyant_id, v.urun_id, u.ad as urun_ad, v.renk_id, r.ad as renk_ad, r.kod as renk_kod, v.olcu_id, o.ad as olcu_ad,
    v.aktif
  from public.stk_varyant v
  join public.urunler u on u.id = v.urun_id
  left join public.stk_renk r on r.id = v.renk_id
  left join public.stk_olcu o on o.id = v.olcu_id;

-- Fiş başlığı (adlarla). depolar: GİR / ÇIK satırlarının depo adları (TRF'de kaynak / hedef ayrı sütunda).
create view public.stk2_fis_v as
  select f.id, f.no, f.tur, f.donem_id, f.istek, f.olusturma, f.kaynak_depo_id, dk.ad as kaynak_depo_ad, f.hedef_depo_id,
    dh.ad as hedef_depo_ad, f.neden_id, n.ad as neden_ad, f.aciklama, f.islem_grubu, f.iptal, f.iptal_zamani, f.iptal_istek,
    f.iptal_neden_id, ni.ad as iptal_neden_ad, f.iptal_aciklama,
    (select count(*) from public.stk2_hareket h where h.fis_id = f.id) as satir_sayisi,
    (select string_agg(distinct d.ad, ', ') from public.stk2_hareket h join public.stk_depo d on d.id = h.depo_id
      where h.fis_id = f.id) as depolar
  from public.stk2_fis f
  left join public.stk_depo dk on dk.id = f.kaynak_depo_id
  left join public.stk_depo dh on dh.id = f.hedef_depo_id
  left join public.stk2_neden n on n.id = f.neden_id
  left join public.stk2_neden ni on ni.id = f.iptal_neden_id;

-- Fiş satırı (adlarla): girilen miktar + birim, katsayı, ana miktar (işaretli) + ana birim.
create view public.stk2_hareket_v as
  select h.id, h.fis_id, h.donem_id, h.satir_no, h.varyant_id, h.urun_id, u.ad as urun_ad, v.renk_id, r.ad as renk_ad, r.kod as renk_kod,
    v.olcu_id, o.ad as olcu_ad, h.depo_id, d.ad as depo_ad, h.girilen_miktar, h.girilen_birim_id, bg.ad as girilen_birim_ad,
    h.katsayi, h.miktar, a.ana_birim_id, ba.ad as ana_birim_ad, h.iptal
  from public.stk2_hareket h
  left join public.stk_varyant v on v.id = h.varyant_id
  left join public.urunler u on u.id = h.urun_id
  left join public.stk_renk r on r.id = v.renk_id
  left join public.stk_olcu o on o.id = v.olcu_id
  join public.stk_depo d on d.id = h.depo_id
  join public.birim bg on bg.id = h.girilen_birim_id
  left join public.urun_stok_ayar a on a.urun_id = h.urun_id
  left join public.birim ba on ba.id = a.ana_birim_id;

-- Kullanım: giriş fişinin girişlerinden AÇIK bağla çıkış yapmış geçerli fişler (geri almada M2074'ün önceden görünmesi).
create view public.stk2_fis_kullanim_v as
  select g.fis_id as giris_fis_id, c.fis_id as kullanan_fis_id, fc.no as kullanan_fis_no, sum(k.miktar) as miktar
  from public.stk_kaynak_bag k
  join public.stk2_hareket g on g.id = k.giris_hareket_id
  join public.stk2_hareket c on c.id = k.cikis_hareket_id
  join public.stk2_fis fc on fc.id = c.fis_id
  where not k.cozuldu and g.fis_id <> c.fis_id
  group by g.fis_id, c.fis_id, fc.no;

-- ───────────────────────────── ERİŞİM ─────────────────────────────
-- Yeni tablolara istemciden doğrudan yazma yok; okuma oturumlu kullanıcıya. Yazma yalnız aşağıda adı geçen kullanıcı işlevleriyle.
-- Supabase'in varsayılan hakları (ALTER DEFAULT PRIVILEGES: yeni işlev / tablo / sıra anon, authenticated, service_role'e açılır) bu
-- dosyanın nesnelerine de uygulanır; bu yüzden her nesnede ÖNCE üç uygulama rolünden de her hak geri alınır, SONRA yalnız gereken verilir.
-- İç işlevler (stk2_kapi, stk2_cevir, stk2_yetki, stk2_yonetici, stk2_mali_grup_kapi, tetikleyici işlevleri) ve stk2_donem_ac
-- (YALNIZ yerel sınama: sahibi çağırır) hiçbir uygulama rolüne açılmaz.
do $$
declare
  t text;
  r text;
  roller text[];
begin
  select coalesce(array_agg(rolname order by rolname), '{}') into roller from pg_roles
    where rolname in ('anon', 'authenticated', 'service_role');
  foreach t in array array['stk2_ayar','stk2_donem','stk_depo','birim','birim_donusum','urun_stok_ayar','urun_birim','stk2_neden',
                           'stk2_istek','stk2_fis','stk2_hareket','stk_bakiye','stk_kaynak_bag'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public', t);
    foreach r in array roller loop execute format('revoke all on public.%I from %I', t, r); end loop;
    -- İstek defteri (stk2_istek) uygulama rollerine OKUNMAZ: saklı sonuç başka kullanıcının belge numarasını / satır dökümünü taşır.
    -- İstemci tabloyu okumaz; sonucu yalnız yazma işlevinin dönüşünden (A2'de ayrıca sahibine özel stk2_istek_sonuc) alır.
    -- (A2-E kapanışında bulunan açık: önceden burada da m1_okuma using(true) veriliyordu.)
    if 'authenticated' = any (roller) and t <> 'stk2_istek' then
      execute format('grant select on public.%I to authenticated', t);
      execute format('create policy m1_okuma on public.%I for select to authenticated using (true)', t);
    end if;
  end loop;
  foreach t in array array['stk2_bakiye_v','stk2_eski_bakiye_v','stk2_acik_donem_v','stk2_birim_eslesme_onerisi','stk2_denetim_v',
                           'stk2_varyant_v','stk2_fis_v','stk2_hareket_v','stk2_fis_kullanim_v'] loop
    execute format('revoke all on public.%I from public', t);
    foreach r in array roller loop execute format('revoke all on public.%I from %I', t, r); end loop;
    if 'authenticated' = any (roller) then execute format('grant select on public.%I to authenticated', t); end if;
  end loop;
  for t in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname like 'stk2%' loop
    execute format('revoke all on function %s from public', t);
    foreach r in array roller loop execute format('revoke all on function %s from %I', t, r); end loop;
  end loop;
  if 'authenticated' = any (roller) then
    for t in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
             where n.nspname = 'public' and p.proname in ('stk2_depo_ekle','stk2_depo_guncelle','stk2_depo_aktif','stk2_depo_sil',
               'stk2_birim_ekle','stk2_birim_guncelle','stk2_birim_aktif','stk2_birim_donusum_tanimla','stk2_urun_stok_ayar',
               'stk2_urun_birim_tanimla','stk2_neden_ekle','stk2_durdurma','stk2_fis_yaz','stk2_geri_al') loop
      execute format('grant execute on function %s to authenticated', t);
    end loop;
  end if;
  revoke all on sequence public.stk2_fis_no_seq from public;
  foreach r in array roller loop execute format('revoke all on sequence public.stk2_fis_no_seq from %I', r); end loop;
end $$;

commit;
