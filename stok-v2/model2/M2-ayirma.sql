-- M2 — YENİ STOK MODELİ A2: AYIRMA, YOLDA BAĞI, MAL KABULÜ, TARTIM (YALNIZ YEREL SINAMA İÇİN; canlıya / deneme projesine KURULMAZ)
-- Dayanak: stok-v2/tasarim/223-A2-KAPSAM.md (2. sürüm, 12 Aralık; kullanıcı kararları S-A2-1, S-A2-2, transfer ayrımı) ve 220 §3.1–3.3,
-- §3.5b, §3.7, §4, §5, §6.
--
-- NE KURAR
--   İhtiyaç (stk2_ihtiyac; sahip türü üretim ya da satış kalemi — S-A2-2: altyapı hammaddeye özel değil) · tahsis defteri (stk_tahsis +
--   bakiye + kaynak bağı) · yolda defteri (stk_yolda_bag + bakiye + kaynak bağı) · alış kalemi eşlemesi (stk2_kalem_esleme; S-A2-1) ·
--   mal kabulü (stk2_kabul, stk2_kabul_satir) · tartım (stk_tartim, stk2_tartim_ayar, stk2_ambalaj_dara) · kural 2 tetikleyicileri ·
--   AYR / ÇÖZ / DEV / YOL / ALG / ayrılmış mal transferi (TRF) işlevleri · A2'yi de geri alan stk2_geri_al · okuma görünümleri · denetim.
-- A1 NESNELERİNDE DEĞİŞEN (hepsi geri al dosyasında A1 hâline döner; şema dökümüyle ölçülür)
--   stk2_fis.tur, stk2_istek.islem, stk2_neden.turler denetimleri yeni değerlerle genişler · stk2_geri_al gövdesi A2 satırlarını da
--   işler (A1 fişlerinde davranış aynı + kural 2) · stk_bakiye'ye kural 2 denetim tetikleyicisi · stk_depo'ya A2 pasife alma tetikleyicisi.
-- MEVCUT (CANLIDA OLAN) TABLOLARA EKLENEN: YALNIZ İKİ TETİKLEYİCİ
--   uretim: A2-R — D1'de eski yolun rezervasyon_siparis_id'yi eklemesi / değiştirmesi / kaldırması reddedilir (D0'da hiçbir şey yapmaz).
--   siparis_kalemleri: D1'de geçerli eşlemesi olan alış kalemi eski yoldan silinemez (açık yolda bağı sahipsiz kalmasın).
--   Satır, sütun, işlev gövdesi değişmez.
-- KURALLAR
--   Dosya tek işlemdir (begin / commit); önkoşul tutmazsa hiçbir şey değişmez. Dolar işareti yalnız işlev gövdelerinin düz çift
--   sınırlayıcısında. Hata kodları M21xx (A1: M20xx).

begin;

-- ÖNKOŞUL: A1 (M1) kurulu ve DEĞİŞMEMİŞ olmalı (stk2 işlev tanımlarının parmak izi), hiçbir A2 nesnesi olmamalı.
do $$
declare
  ad text;
  v_iz text;
begin
  if to_regclass('public.stk2_fis') is null then
    raise exception 'M2 önkoşulu: A1 (M1-temel.sql) kurulu değil — kurulum yapılmadı';
  end if;
  foreach ad in array array['stk2_ihtiyac','stk_tahsis','stk2_tahsis_bakiye','stk2_tahsis_kaynak_bag','stk_yolda_bag','stk2_yolda_bakiye',
                            'stk2_yolda_kaynak_bag','stk2_kalem_esleme','stk2_kabul','stk2_kabul_satir','stk_tartim','stk2_tartim_ayar',
                            'stk2_ambalaj_dara','stk2_tartim_gecmis'] loop
    if to_regclass('public.' || ad) is not null then
      raise exception 'M2 önkoşulu: % zaten var — kurulum yapılmadı (önce geri al dosyasını çalıştırın ya da durumu inceleyin)', ad;
    end if;
  end loop;
  select md5(string_agg(pg_get_functiondef(p.oid), chr(10) order by p.oid::regprocedure::text)) into v_iz
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'stk2%';
  if v_iz is distinct from '319b4e665114172f21fa58dfc9f60886' then
    raise exception 'M2 önkoşulu: A1 işlevleri beklenen sürümde değil (parmak izi %) — kurulum yapılmadı', v_iz;
  end if;
end $$;

-- ───────────────────────────── A1 DENETİMLERİNİN GENİŞLETİLMESİ ─────────────────────────────
-- Fiş türleri: AYR (ayırma), COZ (serbest bırakma), DEV (devir), YOL (alışa bağlama / bağ çözme), ALG (mal kabulü). Ayrılmış mal
-- transferi yeni tür DEĞİL: 220 §3.3'teki TRF (satır kaynağı ihtiyaç), ayrı işlevle yazılır.
alter table public.stk2_fis drop constraint stk2_fis_tur_check;
alter table public.stk2_fis add constraint stk2_fis_tur_check
  check (tur in ('GIR', 'CIK', 'TRF', 'SAY', 'ACL', 'ACD', 'AYR', 'COZ', 'DEV', 'YOL', 'ALG'));
alter table public.stk2_istek drop constraint stk2_istek_islem_check;
alter table public.stk2_istek add constraint stk2_istek_islem_check
  check (islem in ('fis', 'geri_al', 'tahsis', 'tahsis_transfer', 'yolda', 'esleme', 'kabul', 'kabul_tartim', 'kabul_sayim', 'kabul_onay'));
-- İsteği yazan oturum (A2-E kapanışı): `stk2_istek_sonuc` saklı sonucu YALNIZ isteği yazan oturuma döndürür. Varsayılan değer yazma
-- işlevlerinin içinde (security definer) çağıranın JWT'sinden okunur; A1 işlevleri de aynı tabloya yazdığı için onlara dokunmadan dolar.
-- Oturumsuz (SQL düzenleyicisi) yazma null bırakır. Kurulumdan önceki satırlar null (yalnız A1 'fis' / 'geri_al'; sonuç işlevi onları zaten vermez).
alter table public.stk2_istek add column kullanici uuid default auth.uid();
-- DEV nedeni zorunlu ve kimlikli (Tanımlar neden listesi).
alter table public.stk2_neden drop constraint stk2_neden_turler_check;
alter table public.stk2_neden add constraint stk2_neden_turler_check
  check (cardinality(turler) > 0 and turler <@ array['CIK', 'SAY', 'ACD', 'GERI', 'DEV']);

-- ───────────────────────────── İHTİYAÇ (S-A2-2: genel) ─────────────────────────────
-- Bir işin bir varyanttan ana birimde istediği miktar. sahip_tur: 'uretim' (A3 "Üretime başlat") ya da 'satis_kalem' (A5 mamul ayırma).
-- Tahsis / yolda / kural 2 / geri alma sahip türüne hiç bakmaz. A2'de bu tabloya yazan KULLANICI işlevi yok (iç stk2_ihtiyac_ac).
create table public.stk2_ihtiyac (
  id text primary key default ('ihy-' || replace(gen_random_uuid()::text, '-', '')),
  donem_id text not null references public.stk2_donem (id),
  sahip_tur text not null check (sahip_tur in ('uretim', 'satis_kalem')),
  sahip_id text not null check (btrim(sahip_id) <> ''),
  adim_id text,
  varyant_id text not null,
  urun_id text not null,
  miktar numeric not null check (miktar > 0),
  iptal boolean not null default false,
  iptal_zamani timestamptz,
  olusturma timestamptz not null default now(),
  check (iptal = (iptal_zamani is not null))
);
create index stk2_ihtiyac_sahip on public.stk2_ihtiyac (sahip_tur, sahip_id);

-- ───────────────────────────── TAHSİS DEFTERİ ─────────────────────────────
-- Sanal satır: bir deponun içindeki malın bir ihtiyaca ayrılmış kısmı (220 §3.1). Depo ZORUNLU. miktar ana birimde, işaretli.
create table public.stk_tahsis (
  id bigint generated always as identity primary key,
  fis_id text not null references public.stk2_fis (id),
  donem_id text not null references public.stk2_donem (id),
  satir_no int not null check (satir_no > 0),
  ihtiyac_id text not null references public.stk2_ihtiyac (id),
  varyant_id text not null,
  urun_id text not null,
  depo_id text not null references public.stk_depo (id),
  girilen_miktar numeric not null check (girilen_miktar > 0),
  girilen_birim_id text not null references public.birim (id),
  katsayi numeric not null check (katsayi > 0),
  miktar numeric not null check (miktar <> 0),
  olusturma timestamptz not null default now(),
  iptal boolean not null default false,
  iptal_zamani timestamptz,
  unique (fis_id, satir_no),
  check (abs(miktar) = girilen_miktar * katsayi),
  check (iptal = (iptal_zamani is not null))
);
create index stk_tahsis_anahtar on public.stk_tahsis (donem_id, ihtiyac_id, depo_id, id) where not iptal and miktar > 0;

-- Kilit noktası (ihtiyaç, depo). Kural 2'nin toplamı (dönem, varyant, depo) dizininden okunur.
create table public.stk2_tahsis_bakiye (
  donem_id text not null references public.stk2_donem (id),
  ihtiyac_id text not null references public.stk2_ihtiyac (id),
  depo_id text not null references public.stk_depo (id),
  varyant_id text not null,
  urun_id text not null,
  miktar numeric not null default 0 check (miktar >= 0),
  primary key (donem_id, ihtiyac_id, depo_id)
);
create index stk2_tahsis_bakiye_depo on public.stk2_tahsis_bakiye (donem_id, varyant_id, depo_id);

-- Azaltan tahsis satırı → beslendiği artıran tahsis satırı (aynı dönem + ihtiyaç + depo, en eski açık önce). Geri alma dayanağı (220 §5).
create table public.stk2_tahsis_kaynak_bag (
  id bigint generated always as identity primary key,
  donem_id text not null references public.stk2_donem (id),
  azaltan_id bigint not null references public.stk_tahsis (id),
  artiran_id bigint not null references public.stk_tahsis (id),
  miktar numeric not null check (miktar > 0),
  cozuldu boolean not null default false,
  cozulme_zamani timestamptz,
  check (cozuldu = (cozulme_zamani is not null))
);
create index stk2_tahsis_kaynak_bag_artiran on public.stk2_tahsis_kaynak_bag (artiran_id) where not cozuldu;
create index stk2_tahsis_kaynak_bag_azaltan on public.stk2_tahsis_kaynak_bag (azaltan_id);

-- ───────────────────────────── ALIŞ KALEMİ EŞLEMESİ (S-A2-1) ─────────────────────────────
-- Mevcut siparis_kalemleri satırı → kimlikli varyant + birim. Ayrı alış defteri YOK. Ad sütunu YOK (ad hiçbir kararda kullanılmaz).
-- kalem_iz: eşleme anındaki kalem alanlarının (ürün, miktar, karşılanan, birim metni, kimlik alanları, sipariş) özeti; değişirse eşleme
-- bayattır ve YOL / ALG durur. Kalem başına tek geçerli satır; değişince eskisi geçersiz işaretlenir, silinmez.
create table public.stk2_kalem_esleme (
  id bigint generated always as identity primary key,
  donem_id text not null references public.stk2_donem (id),
  kalem_id text not null,
  siparis_id text not null,
  urun_id text not null,
  varyant_id text not null,
  birim_id text not null references public.birim (id),
  katsayi numeric not null check (katsayi > 0),
  kalem_miktar numeric not null check (kalem_miktar > 0),
  kalem_karsilanan numeric not null check (kalem_karsilanan >= 0),
  ana_miktar numeric not null check (ana_miktar > 0),
  d0_karsilanan_ana numeric not null check (d0_karsilanan_ana >= 0),
  kaynak text not null check (kaynak in ('kimlik', 'dogrulama')),
  kalem_iz text not null,
  esleyen uuid,
  olusturma timestamptz not null default now(),
  gecerli boolean not null default true,
  gecersiz_zamani timestamptz,
  check (ana_miktar = kalem_miktar * katsayi),
  check (d0_karsilanan_ana = kalem_karsilanan * katsayi),
  check (gecerli = (gecersiz_zamani is null))
);
create unique index stk2_kalem_esleme_gecerli on public.stk2_kalem_esleme (kalem_id) where gecerli;

-- ───────────────────────────── YOLDA DEFTERİ ─────────────────────────────
-- Alış kalemindeki henüz gelmemiş miktarın bir ihtiyaca bağlanması. Stok değil.
create table public.stk_yolda_bag (
  id bigint generated always as identity primary key,
  fis_id text not null references public.stk2_fis (id),
  donem_id text not null references public.stk2_donem (id),
  satir_no int not null check (satir_no > 0),
  alis_kalem_id text not null,
  esleme_id bigint not null references public.stk2_kalem_esleme (id),
  ihtiyac_id text not null references public.stk2_ihtiyac (id),
  varyant_id text not null,
  urun_id text not null,
  girilen_miktar numeric not null check (girilen_miktar > 0),
  girilen_birim_id text not null references public.birim (id),
  katsayi numeric not null check (katsayi > 0),
  miktar numeric not null check (miktar <> 0),
  olusturma timestamptz not null default now(),
  iptal boolean not null default false,
  iptal_zamani timestamptz,
  unique (fis_id, satir_no),
  check (abs(miktar) = girilen_miktar * katsayi),
  check (iptal = (iptal_zamani is not null))
);
create index stk_yolda_bag_anahtar on public.stk_yolda_bag (donem_id, ihtiyac_id, alis_kalem_id, id) where not iptal and miktar > 0;

-- sira: bağ sırası (bakiye satırının ilk açıldığı sıra). ALG'de bağlı pay "en eski bağ önce" bu sırayla dağılır (223 §2.2).
create sequence public.stk2_yolda_sira_seq;
create table public.stk2_yolda_bakiye (
  donem_id text not null references public.stk2_donem (id),
  ihtiyac_id text not null references public.stk2_ihtiyac (id),
  alis_kalem_id text not null,
  varyant_id text not null,
  urun_id text not null,
  miktar numeric not null default 0 check (miktar >= 0),
  sira bigint not null default nextval('public.stk2_yolda_sira_seq'),
  primary key (donem_id, ihtiyac_id, alis_kalem_id)
);
create index stk2_yolda_bakiye_kalem on public.stk2_yolda_bakiye (donem_id, alis_kalem_id, sira);

create table public.stk2_yolda_kaynak_bag (
  id bigint generated always as identity primary key,
  donem_id text not null references public.stk2_donem (id),
  azaltan_id bigint not null references public.stk_yolda_bag (id),
  artiran_id bigint not null references public.stk_yolda_bag (id),
  miktar numeric not null check (miktar > 0),
  cozuldu boolean not null default false,
  cozulme_zamani timestamptz,
  check (cozuldu = (cozulme_zamani is not null))
);
create index stk2_yolda_kaynak_bag_artiran on public.stk2_yolda_kaynak_bag (artiran_id) where not cozuldu;
create index stk2_yolda_kaynak_bag_azaltan on public.stk2_yolda_kaynak_bag (azaltan_id);

-- ───────────────────────────── TARTIM TANIMLARI ─────────────────────────────
-- Ağırlık bir özellik, stok birimi değil (220 §3.5b). A1 tablolarına sütun EKLENMEZ (223 2. sürüm teknik kararı).
-- net_agirlik_g: ana birim başına gram. Çözüm sırası varyant → ürün. sapma_yuzde boşsa "sınır tanımsız" (kapı çalışmaz).
create table public.stk2_tartim_ayar (
  id bigint generated always as identity primary key,
  urun_id text not null,
  varyant_id text,
  net_agirlik_g numeric check (net_agirlik_g > 0),
  sapma_yuzde numeric check (sapma_yuzde >= 0),
  guncelleme timestamptz not null default now()
);
create unique index stk2_tartim_ayar_urun on public.stk2_tartim_ayar (urun_id) where varyant_id is null;
create unique index stk2_tartim_ayar_varyant on public.stk2_tartim_ayar (varyant_id) where varyant_id is not null;

-- Bir boş ambalajın ağırlığı (gram). Ambalaj = ürüne özgü birim (A1 urun_birim: 1 koli = 25 çift, 1 top = 50 m). Ana birim için dara 0.
create table public.stk2_ambalaj_dara (
  urun_id text not null,
  birim_id text not null references public.birim (id),
  dara_g numeric not null check (dara_g >= 0),
  guncelleme timestamptz not null default now(),
  primary key (urun_id, birim_id)
);

-- Tartım tanımı DEĞİŞİKLİK GEÇMİŞİ (kullanıcı kararı, 12 Aralık: "Sapma sınırı ve dara kabul sonucunu etkilediği için kimin, neyi
-- değiştirdiği izlenmeli"). Her gerçek değişiklik (aynı değerle yazma değişiklik sayılmaz) tanım satırıyla AYNI İŞLEMDE buraya düşer;
-- geçmiş yazılamazsa tanım da değişmez (tek işlem). Kim: oturum kimliği (auth.uid) + oturum e-postası (uygulamanın yetki anahtarı;
-- ekran kullanıcı adını buradan eşler). Oturumsuz çağrı (yerel / servis) rolüyle kaydedilir, kimliksiz değil "yerel" / "service_role" olarak.
-- Zaman SUNUCUNUN işlem zamanı (tetikleyici yazar; istemci gönderemez). Satır eklenir, değiştirilmez, silinmez (tetikleyici); uygulama
-- rolleri doğrudan okuyamaz ve yazamaz (ERİŞİM); okuma yalnız stk2_tartim_gecmis_oku ile, sapma onayı yetkisiyle.
-- GÜVENCE SINIRI: uygulama rolleri (anon / authenticated / service_role) engelleniyor; veritabanı yönetici erişimi (tablo sahibi, SQL
-- düzenleyicisi) bu korumanın dışında — tetikleyiciyi kapatabilir ya da tabloyu kaldırabilir.
create table public.stk2_tartim_gecmis (
  id bigint generated always as identity primary key,
  tanim text not null check (tanim in ('ayar', 'dara')),
  urun_id text not null,
  varyant_id text,
  birim_id text,
  eski jsonb,
  yeni jsonb not null,
  degistiren uuid,
  degistiren_eposta text,
  rol text not null check (rol in ('authenticated', 'service_role', 'yerel')),
  zaman timestamptz not null default now(),
  check (rol <> 'authenticated' or degistiren is not null),
  check ((tanim = 'dara') = (birim_id is not null)),
  check (tanim = 'ayar' or varyant_id is null)
);
create index stk2_tartim_gecmis_urun on public.stk2_tartim_gecmis (urun_id, id);

-- ───────────────────────────── MAL KABULÜ ─────────────────────────────
create sequence public.stk2_kabul_no_seq;
create table public.stk2_kabul (
  id text primary key default ('kbl-' || replace(gen_random_uuid()::text, '-', '')),
  no text not null unique,
  donem_id text not null references public.stk2_donem (id),
  tur text not null check (tur in ('siparisli', 'siparissiz')),
  siparis_id text,
  cari_id text not null,
  depo_id text not null references public.stk_depo (id),
  istek text not null unique references public.stk2_istek (istek),
  aciklama text,
  olusturan uuid,
  olusturma timestamptz not null default now(),
  check ((tur = 'siparisli') = (siparis_id is not null))
);

-- Kabul satırı (220 §3.5b "Belgede saklananlar"). Fiyat / tutar alanı YOK (A4). Ağırlık değerleri o anki kart değerlerinin KOPYASI.
-- durum: kesin (ALG yazıldı) · bekliyor (tartım sapması; stok hareketi yok) · reddedildi · geri_alindi (ALG geri alındı).
create table public.stk2_kabul_satir (
  id bigint generated always as identity primary key,
  kabul_id text not null references public.stk2_kabul (id),
  donem_id text not null references public.stk2_donem (id),
  satir_no int not null check (satir_no > 0),
  alis_kalem_id text,
  esleme_id bigint references public.stk2_kalem_esleme (id),
  varyant_id text not null,
  urun_id text not null,
  kaynak text not null check (kaynak in ('sayim', 'ambalaj', 'tartim')),
  ambalaj_birim_id text references public.birim (id),
  ambalaj_adet numeric check (ambalaj_adet > 0),
  ambalaj_katsayi numeric check (ambalaj_katsayi > 0),
  beklenen numeric check (beklenen > 0),
  net_agirlik_g numeric,
  net_kaynak text check (net_kaynak in ('varyant', 'urun')),
  dara_g numeric,
  sapma_sinir_yuzde numeric,
  onerilen_girilen numeric,
  onerilen_birim_id text references public.birim (id),
  onerilen_katsayi numeric,
  onerilen numeric,
  sayilan numeric check (sayilan > 0),
  sayan uuid,
  sayim_zamani timestamptz,
  kesin_girilen numeric,
  kesin_birim_id text references public.birim (id),
  kesin_katsayi numeric,
  kesin numeric check (kesin > 0),
  durum text not null check (durum in ('kesin', 'bekliyor', 'reddedildi', 'geri_alindi')),
  isaret text[] not null default '{}' check (isaret <@ array['yeniden_tartildi', 'sayimla_dogrulandi', 'sapmali_onayli']),
  onay_karar text check (onay_karar in ('onay', 'red')),
  onaylayan uuid,
  onay_zamani timestamptz,
  onay_gerekce text,
  alg_fis_id text references public.stk2_fis (id),
  alg_hareket_id bigint references public.stk2_hareket (id),
  olusturma timestamptz not null default now(),
  guncelleme timestamptz not null default now(),
  unique (kabul_id, satir_no),
  check ((durum in ('kesin', 'geri_alindi')) = (kesin is not null and alg_fis_id is not null)),
  check (kesin is null or kesin = kesin_girilen * kesin_katsayi),
  check (onerilen is null or onerilen = onerilen_girilen * onerilen_katsayi)
);
create index stk2_kabul_satir_kalem on public.stk2_kabul_satir (alis_kalem_id) where alis_kalem_id is not null;

-- Her tartım ayrı satır, silinmez. Hesaba giren kart değerlerinin kopyası tartımda da durur.
create table public.stk_tartim (
  id bigint generated always as identity primary key,
  kabul_satir_id bigint not null references public.stk2_kabul_satir (id),
  donem_id text not null references public.stk2_donem (id),
  sira int not null check (sira > 0),
  brut_g numeric not null check (brut_g > 0),
  net_agirlik_g numeric not null check (net_agirlik_g > 0),
  dara_g numeric not null check (dara_g >= 0),
  ambalaj_adet numeric not null check (ambalaj_adet > 0),
  toplam_dara_g numeric not null,
  beklenen numeric not null,
  beklenen_net_g numeric not null,
  tahmini numeric not null,
  fark numeric not null,
  sapma_yuzde numeric not null,
  sinir_yuzde numeric,
  asildi boolean,
  tartan uuid,
  zaman timestamptz not null default now(),
  kullanildi boolean not null default false,
  unique (kabul_satir_id, sira)
);

-- ───────────────────────────── A2 DEFTER YAZMA KORUMASI ─────────────────────────────
-- A1 kalıbı: yalnız stk2_ işlevleri yazar (işlem içi bayrak); satır silinmez; dönem açık dönem olmalı; güncellemede yalnız tetikleyici
-- bağımsız değişkeninde sayılan sütunlar değişebilir; iptal / çözülme geri dönmez.
create function public.stk2_a2_defter_koru() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_donem text;
  v_izinli text[];
  v_fark text;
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
  if (to_jsonb(new) ->> 'donem_id') is distinct from v_donem then
    raise exception 'Kapalı döneme (%) yazılamaz; açık dönem %', to_jsonb(new) ->> 'donem_id', v_donem using errcode = 'M2004';
  end if;
  if tg_op = 'UPDATE' then
    v_izinli := string_to_array(coalesce(tg_argv[0], ''), ',');
    select string_agg(k, ', ') into v_fark from jsonb_object_keys(to_jsonb(new)) k
      where (to_jsonb(new) -> k) is distinct from (to_jsonb(old) -> k) and not (k = any (v_izinli));
    if v_fark is not null then
      raise exception '% satırında değiştirilemeyen alan: % — geri alma kullanın', tg_table_name, v_fark using errcode = 'M2010';
    end if;
    if coalesce((to_jsonb(old) ->> 'iptal')::boolean, false) and not coalesce((to_jsonb(new) ->> 'iptal')::boolean, false)
       or coalesce((to_jsonb(old) ->> 'cozuldu')::boolean, false) and not coalesce((to_jsonb(new) ->> 'cozuldu')::boolean, false)
       or (to_jsonb(old) ->> 'gecerli') = 'false' and (to_jsonb(new) ->> 'gecerli') = 'true' then
      raise exception 'Geri alınmış / çözülmüş / geçersiz kayıt yeniden açılamaz (%)', tg_table_name using errcode = 'M2010';
    end if;
  end if;
  return new;
end $$;

create trigger stk2_a2_defter_koru before insert or update or delete on public.stk2_ihtiyac
  for each row execute function public.stk2_a2_defter_koru('iptal,iptal_zamani');
create trigger stk2_a2_defter_koru before insert or update or delete on public.stk_tahsis
  for each row execute function public.stk2_a2_defter_koru('iptal,iptal_zamani');
create trigger stk2_a2_defter_koru before insert or update or delete on public.stk2_tahsis_bakiye
  for each row execute function public.stk2_a2_defter_koru('miktar');
create trigger stk2_a2_defter_koru before insert or update or delete on public.stk2_tahsis_kaynak_bag
  for each row execute function public.stk2_a2_defter_koru('cozuldu,cozulme_zamani');
create trigger stk2_a2_defter_koru before insert or update or delete on public.stk2_kalem_esleme
  for each row execute function public.stk2_a2_defter_koru('gecerli,gecersiz_zamani');
create trigger stk2_a2_defter_koru before insert or update or delete on public.stk_yolda_bag
  for each row execute function public.stk2_a2_defter_koru('iptal,iptal_zamani');
create trigger stk2_a2_defter_koru before insert or update or delete on public.stk2_yolda_bakiye
  for each row execute function public.stk2_a2_defter_koru('miktar');
create trigger stk2_a2_defter_koru before insert or update or delete on public.stk2_yolda_kaynak_bag
  for each row execute function public.stk2_a2_defter_koru('cozuldu,cozulme_zamani');
create trigger stk2_a2_defter_koru before insert or update or delete on public.stk2_kabul
  for each row execute function public.stk2_a2_defter_koru('');
create trigger stk2_a2_defter_koru before insert or update or delete on public.stk2_kabul_satir
  for each row execute function public.stk2_a2_defter_koru('durum,isaret,sayilan,sayan,sayim_zamani,kesin_girilen,kesin_birim_id,kesin_katsayi,kesin,onay_karar,onaylayan,onay_zamani,onay_gerekce,alg_fis_id,alg_hareket_id,guncelleme,onerilen_girilen,onerilen_birim_id,onerilen_katsayi,onerilen');
create trigger stk2_a2_defter_koru before insert or update or delete on public.stk_tartim
  for each row execute function public.stk2_a2_defter_koru('kullanildi');

-- Tartım tanımları ve geçmişi: yalnız iki tanım işlevi yazar (işlem içi bayrak stk2.tartim_tanim). Böylece geçmişe düşmeyen bir tanım
-- değişikliği de, tanımsız bir geçmiş satırı da olmaz. Tanım satırı silinmez (değer boşaltmak işlevle: net / sınır null). Geçmiş satırı
-- değişmez / silinmez / boşaltılmaz; zamanı sunucu yazar. Dönem kapısına bağlı DEĞİL (tanımlar D0'da da yazılır).
-- Tetikleyici tablo sahibini de durdurur; ama tablo sahibi tetikleyiciyi kapatabilir → güvence sınırı: uygulama rolleri engelleniyor,
-- veritabanı yönetici erişimi bu korumanın dışında.
create function public.stk2_a2_tartim_tanim_koru() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if coalesce(current_setting('stk2.tartim_tanim', true), '') <> '1' then
    raise exception 'Tartım tanımlarına (%) yalnız stk2_tartim_ayar_yaz / stk2_ambalaj_dara_yaz yazar (değişiklik geçmişiyle) — kayıt yapılmadı',
      tg_table_name using errcode = 'M2010';
  end if;
  if tg_op = 'DELETE' then
    raise exception 'Tartım tanımı satırı silinmez (%)', tg_table_name using errcode = 'M2010';
  end if;
  new.guncelleme := now();
  return new;
end $$;
create trigger stk2_a2_tartim_tanim_koru before insert or update or delete on public.stk2_tartim_ayar
  for each row execute function public.stk2_a2_tartim_tanim_koru();
create trigger stk2_a2_tartim_tanim_koru before insert or update or delete on public.stk2_ambalaj_dara
  for each row execute function public.stk2_a2_tartim_tanim_koru();
create trigger stk2_a2_tartim_tanim_bosaltma before truncate on public.stk2_tartim_ayar
  for each statement execute function public.stk2_a2_tartim_tanim_koru();
create trigger stk2_a2_tartim_tanim_bosaltma before truncate on public.stk2_ambalaj_dara
  for each statement execute function public.stk2_a2_tartim_tanim_koru();

create function public.stk2_a2_tartim_gecmis_koru() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if tg_op <> 'INSERT' then
    raise exception 'Tartım tanımı geçmişi değiştirilemez, silinemez (%)', tg_op using errcode = 'M2010';
  end if;
  if coalesce(current_setting('stk2.tartim_tanim', true), '') <> '1' then
    raise exception 'Tartım tanımı geçmişine yalnız tanım işlevleri yazar — kayıt yapılmadı' using errcode = 'M2010';
  end if;
  new.zaman := now();
  return new;
end $$;
create trigger stk2_a2_tartim_gecmis_koru before insert or update or delete on public.stk2_tartim_gecmis
  for each row execute function public.stk2_a2_tartim_gecmis_koru();
create trigger stk2_a2_tartim_gecmis_bosaltma before truncate on public.stk2_tartim_gecmis
  for each statement execute function public.stk2_a2_tartim_gecmis_koru();

-- ───────────────────────────── ADLAR (yalnız ileti metni) ─────────────────────────────
-- Ret iletileri kod + ad taşır (A1-E kuralı). Hiçbir karar adla verilmez. Kişi adı yok.
-- Alış kalemi ileti adı: «sipariş no / ürün adı» (kalem kimliği). Cari / kişi adı YOK; ürün adı yalnız gösterim (kimlik ayrıca yazılır).
create function public.stk2_a2_kalem_ad(p_kalem text) returns text
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce((select format('«%s / %s» (kalem %s)', coalesce(s.siparis_no, k.siparis_id), coalesce(u.ad, k.urun_ad, k.urun_id), k.id)
    from public.siparis_kalemleri k left join public.siparisler s on s.id = k.siparis_id left join public.urunler u on u.id = k.urun_id
    where k.id = p_kalem), 'kalem yok (' || coalesce(p_kalem, 'boş') || ')')
$$;

create function public.stk2_a2_ihtiyac_ad(p_id text) returns text
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce((select format('%s ihtiyacı %s (%s %s)', public.stk2_ad('varyant', i.varyant_id),
           i.id, case i.sahip_tur when 'uretim' then 'üretim' else 'satış kalemi' end, i.sahip_id)
         from public.stk2_ihtiyac i where i.id = p_id), 'ihtiyaç kayıt yok (' || coalesce(p_id, 'boş') || ')')
$$;

-- ───────────────────────────── KURAL 2 (220 §4): her depoda Σ tahsis ≤ depoda ─────────────────────────────
-- A1 işlev gövdeleri değişmez; A1'in depo bakiyesi azalınca ve tahsis bakiyesi artınca denetlenir. Her yazıcı depo bakiyesi satırını
-- (dönem, varyant, depo) tahsis satırlarından ÖNCE özel kilitler → denetim sıraya girer (TOCTOU yok). Sonuç: A1'in ÇIK / TRF'si
-- yalnız serbestten yapılır; ayrılmış mal ayrı işlemle taşınır (kullanıcı kararı, transfer ayrımı).
create function public.stk2_a2_serbest_koru() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_depoda numeric;
  v_ayrilan numeric;
  v_liste text;
begin
  if tg_table_name = 'stk_bakiye' then
    if new.miktar >= old.miktar then return null; end if;
    v_depoda := new.miktar;
  else
    if tg_op = 'UPDATE' and new.miktar <= old.miktar or tg_op = 'INSERT' and new.miktar <= 0 then return null; end if;
    select miktar into v_depoda from public.stk_bakiye where donem_id = new.donem_id and varyant_id = new.varyant_id and depo_id = new.depo_id;
    v_depoda := coalesce(v_depoda, 0);
  end if;
  select coalesce(sum(miktar), 0), string_agg(format('%s: %s', public.stk2_a2_ihtiyac_ad(ihtiyac_id), trim_scale(miktar)), '; ' order by ihtiyac_id)
    into v_ayrilan, v_liste
    from public.stk2_tahsis_bakiye where donem_id = new.donem_id and varyant_id = new.varyant_id and depo_id = new.depo_id and miktar > 0;
  if v_ayrilan > v_depoda then
    if tg_table_name = 'stk_bakiye' then
      raise exception '% deposunda % için serbest stok yetmiyor: depoda % (işlemden önce), ayrılmış % [%], serbest % — ayrılmış mal normal çıkış / transfer / geri almayla kullanılamaz; taşımak için ayrı «ayrılmış mal transferi», serbest bırakmak için ÇÖZ',
        public.stk2_ad('depo', new.depo_id), public.stk2_ad('varyant', new.varyant_id), trim_scale(old.miktar), trim_scale(v_ayrilan),
        v_liste, trim_scale(greatest(old.miktar - v_ayrilan, 0)) using errcode = 'M2101';
    end if;
    raise exception '% deposunda % için ayrılmış toplam (%) depodakini (%) aşamaz — kayıt yapılmadı', public.stk2_ad('depo', new.depo_id),
      public.stk2_ad('varyant', new.varyant_id), trim_scale(v_ayrilan), trim_scale(v_depoda) using errcode = 'M2101';
  end if;
  return null;
end $$;
create trigger stk2_a2_serbest_koru after update on public.stk_bakiye
  for each row execute function public.stk2_a2_serbest_koru();
create trigger stk2_a2_serbest_koru after insert or update on public.stk2_tahsis_bakiye
  for each row execute function public.stk2_a2_serbest_koru();

-- ───────────────────────────── DEPO PASİFE ALMA (D-3 genişler) ─────────────────────────────
-- Ad "stk2_a2_" → A1'in stk2_depo_koru'sundan ÖNCE çalışır; A2 nedeni varsa A1 nedenlerini de aynı iletide sayar (hepsi listelenir).
create function public.stk2_a2_depo_koru() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  nedenler text[] := '{}';
  v_sayi bigint;
  v_donem text;
begin
  if not (old.aktif and not new.aktif) then return new; end if;
  select acik_donem into v_donem from public.stk2_ayar where id = 'tekil';
  select count(*) into v_sayi from public.stk2_tahsis_bakiye where donem_id = v_donem and depo_id = old.id and miktar <> 0;
  if v_sayi > 0 then nedenler := nedenler || format('ayrılmış (tahsis) kalanı olan %s ihtiyaç', v_sayi); end if;
  select count(*) into v_sayi from public.stk2_kabul_satir s join public.stk2_kabul k on k.id = s.kabul_id
    where k.depo_id = old.id and s.durum = 'bekliyor';
  if v_sayi > 0 then nedenler := nedenler || format('bu depoya bekleyen (tartım sapmalı) %s kabul satırı', v_sayi); end if;
  if cardinality(nedenler) = 0 then return new; end if;
  select count(*) into v_sayi from public.stk_bakiye where donem_id = v_donem and depo_id = old.id and miktar <> 0;
  if v_sayi > 0 then nedenler := nedenler || format('fiziksel bakiyesi olan %s varyant', v_sayi); end if;
  select count(*) into v_sayi from public.urun_stok_ayar where varsayilan_depo_id = old.id;
  if v_sayi > 0 then nedenler := nedenler || format('varsayılan deposu bu depo olan %s ürün', v_sayi); end if;
  raise exception 'Depo pasife alınamaz (%): %', old.ad, array_to_string(nedenler, '; ') using errcode = 'M2141';
end $$;
create trigger stk2_a2_depo_koru before update on public.stk_depo
  for each row execute function public.stk2_a2_depo_koru();

-- ───────────────────────────── A2-R: ÜRETİM REZERVASYON BAĞI (mevcut uretim tablosuna tetikleyici) ─────────────────────────────
-- D1'de eski yol rezervasyon_siparis_id'yi ekleyemez / değiştiremez / kaldıramaz (satırı silmek de bağı kaldırır). Yeni modelde bu bilgi
-- tahsis kaydından gelir; eski bağ hiçbir A2 hesabına girmez (çift sayılmaz). D0'da yalnız paylaşımlı kilit alır, geçer. Ad "a0_": eski
-- tetikleyicilerden ÖNCE ve kendi iletisiyle. Sütun to_jsonb ile okunur.
create function public.stk2_a2_uretim_rez_koru() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_donem text;
  v_eski text;
  v_yeni text;
begin
  select acik_donem into v_donem from public.stk2_ayar where id = 'tekil' for share;
  if v_donem is null or v_donem = 'D0' then
    return case when tg_op = 'DELETE' then old else new end;
  end if;
  if tg_op <> 'INSERT' then v_eski := nullif(to_jsonb(old) ->> 'rezervasyon_siparis_id', ''); end if;
  if tg_op <> 'DELETE' then v_yeni := nullif(to_jsonb(new) ->> 'rezervasyon_siparis_id', ''); end if;
  if (tg_op = 'INSERT' and v_yeni is not null) or (tg_op = 'UPDATE' and v_eski is distinct from v_yeni)
     or (tg_op = 'DELETE' and v_eski is not null) then
    raise exception 'Eski yol kapalı: açık dönem % (yeni model). Üretimin rezervasyon bağı eski yoldan % — kayıt yapılmadı (yeni modelde ayırma tahsis kaydıyla yapılır)',
      v_donem, case tg_op when 'INSERT' then 'eklenemez' when 'UPDATE' then 'değiştirilemez' else 'kaldırılamaz (bağlı üretim silinemez)' end
      using errcode = 'M2130';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
create trigger a0_stk2_uretim_rez_koru before insert or update or delete on public.uretim
  for each row execute function public.stk2_a2_uretim_rez_koru();

-- Eşlemeli alış kalemi silinemez (D1). Diğer alan değişiklikleri engellenmez: bayatlıkla yakalanır (eski alış ekranı değişmez).
create function public.stk2_a2_kalem_sil_koru() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_donem text;
begin
  select acik_donem into v_donem from public.stk2_ayar where id = 'tekil' for share;
  if v_donem is null or v_donem = 'D0' then return old; end if;
  if exists (select 1 from public.stk2_kalem_esleme where kalem_id = old.id and gecerli) then
    raise exception 'Eski yol kapalı: açık dönem %. Bu alış kalemi yeni modele eşlenmiş (%) — silinemez (yolda bağı / kabul sahipsiz kalır)',
      v_donem, public.stk2_a2_kalem_ad(old.id) using errcode = 'M2119';
  end if;
  return old;
end $$;
create trigger ab_stk2_kalem_esleme_koru before delete on public.siparis_kalemleri
  for each row execute function public.stk2_a2_kalem_sil_koru();

-- ───────────────────────────── ORTAK YARDIMCILAR (iç) ─────────────────────────────
-- İstek başı: yük doğrulama + istek kimliği (F-2): aynı kimlik sırayla işlenir; aynı içerik → kayıtlı sonuç, farklı içerik → ret.
create function public.stk2_a2_istek(p jsonb, p_islem text, p_alanlar text[]) returns jsonb
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  v_istek text;
  v_var public.stk2_istek;
  v_anahtar text;
begin
  if p is null or jsonb_typeof(p) <> 'object' then raise exception 'Yük nesne olmalı' using errcode = 'M2012'; end if;
  if p ? 'donem_id' then
    raise exception 'Dönem istemciden gönderilmez; sunucu açık dönemi yazar — istek reddedildi' using errcode = 'M2011';
  end if;
  select string_agg(k, ', ') into v_anahtar from jsonb_object_keys(p) k where not (k = any (p_alanlar || array['istek']));
  if v_anahtar is not null then
    raise exception 'Tanınmayan alan: % — istek reddedildi (sessizce yok sayılmaz)', v_anahtar using errcode = 'M2012';
  end if;
  v_istek := btrim(coalesce(p ->> 'istek', ''));
  if v_istek = '' then raise exception 'İstek kimliği zorunlu' using errcode = 'M2012'; end if;
  perform pg_advisory_xact_lock(hashtextextended('stk2:' || v_istek, 0));
  select * into v_var from public.stk2_istek where istek = v_istek;
  if found then
    if v_var.islem = p_islem and v_var.ozet = md5((p - 'istek')::text) then return v_var.sonuc; end if;
    raise exception 'Aynı istek kimliği farklı içerikle geldi (%) — kayıt yapılmadı', v_istek using errcode = 'M2013';
  end if;
  return null;
end $$;

create function public.stk2_a2_istek_ac(p jsonb, p_islem text) returns text
language plpgsql volatile security definer set search_path = public, pg_temp as $$
begin
  -- Bu işlemden sonraki tüm A2 defter yazmaları işlem içi bayrakla izinli (A1 kalıbı; tablolara doğrudan yazma yetkisi yok).
  perform set_config('stk2.yaz', '1', true);
  insert into public.stk2_istek (istek, islem, ozet, sonuc) values (btrim(p ->> 'istek'), p_islem, md5((p - 'istek')::text), '{}'::jsonb);
  return btrim(p ->> 'istek');
end $$;

create function public.stk2_a2_fis_ac(p_tur text, p_donem text, p_istek text, p_kaynak text, p_hedef text, p_neden text, p_aciklama text)
  returns public.stk2_fis
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  f public.stk2_fis;
begin
  insert into public.stk2_fis (no, tur, donem_id, istek, kaynak_depo_id, hedef_depo_id, neden_id, aciklama, olusturan)
    values (p_tur || '-' || to_char(now(), 'YYMMDD') || lpad(nextval('public.stk2_fis_no_seq')::text, 6, '0'), p_tur, p_donem, p_istek,
      p_kaynak, p_hedef, p_neden, nullif(p_aciklama, ''), auth.uid())
    returning * into f;
  return f;
end $$;

-- Satır miktarı: girilen + birim → katsayı + ana. birim verilmezse ana birim. İstemcinin beklediği katsayı / ana farklıysa ret (bayat).
-- urun_stok_ayar satırı çağıranca PAYLAŞIMLI kilitli olmalı (A1 kalıbı).
create function public.stk2_a2_miktar(s jsonb, p_urun text, p_alan text, p_sira int, out girilen numeric, out birim_id text,
  out katsayi numeric, out ana numeric)
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  h record;
begin
  begin
    girilen := (s ->> 'girilen_miktar')::numeric;
  exception when others then
    raise exception 'Satır %: girilen miktar sayı değil', p_sira using errcode = 'M2050';
  end;
  if girilen is null or girilen <= 0 then raise exception 'Satır %: girilen miktar sıfırdan büyük olmalı', p_sira using errcode = 'M2050'; end if;
  birim_id := coalesce(nullif(s ->> 'birim_id', ''), (select ana_birim_id from public.urun_stok_ayar where urun_id = p_urun));
  select * into h from public.stk2_cevir(p_urun, birim_id, girilen, p_alan);
  katsayi := h.katsayi;
  ana := h.ana;
  if s ? 'katsayi' and (s ->> 'katsayi')::numeric <> katsayi then
    raise exception 'Satır %: katsayı değişmiş (ekranda %, sunucuda %) — ekranı yenileyip yeniden deneyin', p_sira,
      s ->> 'katsayi', trim_scale(katsayi) using errcode = 'M2055';
  end if;
  if s ? 'ana_miktar' and (s ->> 'ana_miktar')::numeric <> ana then
    raise exception 'Satır %: ana miktar uyuşmuyor (ekranda %, sunucuda %) — yeniden deneyin', p_sira, s ->> 'ana_miktar', trim_scale(ana)
      using errcode = 'M2055';
  end if;
end $$;

-- İhtiyaç kilidi (ÖZEL, kimlik sırası çağıranda): AYR / YOL+ / DEV-giriş / geri almadaki artışlar ihtiyacın açık kalanını (eksik) aşmasın.
create function public.stk2_a2_ihtiyac_kilitle(p_ids text[], p_donem text) returns void
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  i record;
begin
  for i in select * from public.stk2_ihtiyac where id = any (p_ids) order by id for update loop
    if i.donem_id <> p_donem then
      raise exception 'İhtiyaç açık dönemde değil: %', public.stk2_a2_ihtiyac_ad(i.id) using errcode = 'M2100';
    end if;
  end loop;
  if (select count(*) from public.stk2_ihtiyac where id = any (p_ids)) <> (select count(distinct x) from unnest(p_ids) x) then
    raise exception 'İhtiyaç bulunamadı: %', (select string_agg(x, ', ') from unnest(p_ids) x where not exists (select 1 from public.stk2_ihtiyac where id = x))
      using errcode = 'M2100';
  end if;
end $$;

-- Kural 7 (A2 terimi): ihtiyaç ≥ Σ tahsis + Σ yolda (aşırı ayırma / bağ yok). A3 usta terimini ekler.
create function public.stk2_a2_ihtiyac_denetle(p_ids text[], p_donem text) returns void
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  r record;
begin
  for r in
    select i.id, i.miktar,
      coalesce((select sum(t.miktar) from public.stk2_tahsis_bakiye t where t.donem_id = p_donem and t.ihtiyac_id = i.id), 0) as ayrilan,
      coalesce((select sum(y.miktar) from public.stk2_yolda_bakiye y where y.donem_id = p_donem and y.ihtiyac_id = i.id), 0) as yolda
    from public.stk2_ihtiyac i where i.id = any (p_ids) order by i.id
  loop
    if r.ayrilan + r.yolda > r.miktar then
      raise exception '% için ayrılan (%) + yolda (%) ihtiyacı (%) aşıyor — aşırı ayırma / bağ yapılmaz', public.stk2_a2_ihtiyac_ad(r.id),
        trim_scale(r.ayrilan), trim_scale(r.yolda), trim_scale(r.miktar) using errcode = 'M2102';
    end if;
  end loop;
end $$;

-- Fiziksel satır yazar (A1 stk2_fis_yaz ile aynı kurallar; bakiye satırı çağıranca kilitli). Azaltanda kaynak bağı: en eski açık giriş önce.
create function public.stk2_a2_hareket(p_fis text, p_donem text, p_satir int, p_varyant text, p_urun text, p_depo text, p_girilen numeric,
  p_birim text, p_katsayi numeric, p_miktar numeric) returns bigint
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  v_id bigint;
  v_bak numeric;
  v_kalan numeric;
  v_al numeric;
  g record;
begin
  insert into public.stk2_hareket (fis_id, donem_id, satir_no, varyant_id, urun_id, konum, depo_id, girilen_miktar, girilen_birim_id, katsayi,
    miktar, maliyet_durumu)
  values (p_fis, p_donem, p_satir, p_varyant, p_urun, 'depo', p_depo, p_girilen, p_birim, p_katsayi, p_miktar,
    case when p_miktar > 0 then 'belirlenmedi' end)
  returning id into v_id;
  if p_miktar > 0 then
    update public.stk_bakiye set miktar = miktar + p_miktar where donem_id = p_donem and varyant_id = p_varyant and depo_id = p_depo;
    return v_id;
  end if;
  select miktar into v_bak from public.stk_bakiye where donem_id = p_donem and varyant_id = p_varyant and depo_id = p_depo;
  if coalesce(v_bak, 0) < -p_miktar then
    raise exception '% deposunda % yeterli değil (var %, gereken %) — başka depodan düşülmez', public.stk2_ad('depo', p_depo),
      public.stk2_ad('varyant', p_varyant), trim_scale(coalesce(v_bak, 0)), trim_scale(-p_miktar) using errcode = 'M2060';
  end if;
  update public.stk_bakiye set miktar = miktar + p_miktar where donem_id = p_donem and varyant_id = p_varyant and depo_id = p_depo;
  v_kalan := -p_miktar;
  for g in
    select x.id, x.miktar - coalesce((select sum(k.miktar) from public.stk_kaynak_bag k where k.giris_hareket_id = x.id and not k.cozuldu), 0) as acik
      from public.stk2_hareket x
      where x.donem_id = p_donem and x.varyant_id = p_varyant and x.depo_id = p_depo and x.miktar > 0 and not x.iptal
      order by x.id
  loop
    exit when v_kalan <= 0;
    continue when g.acik <= 0;
    v_al := least(g.acik, v_kalan);
    insert into public.stk_kaynak_bag (donem_id, cikis_hareket_id, giris_hareket_id, miktar) values (p_donem, v_id, g.id, v_al);
    v_kalan := v_kalan - v_al;
  end loop;
  if v_kalan <> 0 then
    raise exception 'İç tutarsızlık: bakiye yeterli göründü ama açık giriş yetmedi — kayıt yapılmadı; denetim çalıştırın' using errcode = 'M2061';
  end if;
  return v_id;
end $$;

-- Tahsis satırı yazar. Bakiye satırı çağıranca kilitli (yoksa açılmış). Azaltanda tahsis kaynak bağı (en eski açık artıran önce).
create function public.stk2_a2_tahsis(p_fis text, p_donem text, p_satir int, p_ihtiyac text, p_varyant text, p_urun text, p_depo text,
  p_girilen numeric, p_birim text, p_katsayi numeric, p_miktar numeric) returns bigint
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  v_id bigint;
  v_bak numeric;
  v_kalan numeric;
  v_al numeric;
  g record;
begin
  insert into public.stk_tahsis (fis_id, donem_id, satir_no, ihtiyac_id, varyant_id, urun_id, depo_id, girilen_miktar, girilen_birim_id, katsayi, miktar)
    values (p_fis, p_donem, p_satir, p_ihtiyac, p_varyant, p_urun, p_depo, p_girilen, p_birim, p_katsayi, p_miktar)
    returning id into v_id;
  if p_miktar < 0 then
    select miktar into v_bak from public.stk2_tahsis_bakiye where donem_id = p_donem and ihtiyac_id = p_ihtiyac and depo_id = p_depo;
    if coalesce(v_bak, 0) < -p_miktar then
      raise exception '% deposunda % için ayrılmış miktar yetmiyor (ayrılmış %, gereken %)', public.stk2_ad('depo', p_depo),
        public.stk2_a2_ihtiyac_ad(p_ihtiyac), trim_scale(coalesce(v_bak, 0)), trim_scale(-p_miktar) using errcode = 'M2103';
    end if;
  end if;
  update public.stk2_tahsis_bakiye set miktar = miktar + p_miktar where donem_id = p_donem and ihtiyac_id = p_ihtiyac and depo_id = p_depo;
  if p_miktar < 0 then
    v_kalan := -p_miktar;
    for g in
      select x.id, x.miktar - coalesce((select sum(k.miktar) from public.stk2_tahsis_kaynak_bag k where k.artiran_id = x.id and not k.cozuldu), 0) as acik
        from public.stk_tahsis x
        where x.donem_id = p_donem and x.ihtiyac_id = p_ihtiyac and x.depo_id = p_depo and x.miktar > 0 and not x.iptal
        order by x.id
    loop
      exit when v_kalan <= 0;
      continue when g.acik <= 0;
      v_al := least(g.acik, v_kalan);
      insert into public.stk2_tahsis_kaynak_bag (donem_id, azaltan_id, artiran_id, miktar) values (p_donem, v_id, g.id, v_al);
      v_kalan := v_kalan - v_al;
    end loop;
    if v_kalan <> 0 then
      raise exception 'İç tutarsızlık: tahsis bakiyesi yeterli göründü ama açık tahsis girişi yetmedi — denetim çalıştırın' using errcode = 'M2061';
    end if;
  end if;
  return v_id;
end $$;

-- Yolda satırı yazar (bakiye satırı çağıranca kilitli / açılmış). Azaltanda yolda kaynak bağı.
create function public.stk2_a2_yolda(p_fis text, p_donem text, p_satir int, p_kalem text, p_esleme bigint, p_ihtiyac text, p_varyant text,
  p_urun text, p_girilen numeric, p_birim text, p_katsayi numeric, p_miktar numeric) returns bigint
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  v_id bigint;
  v_bak numeric;
  v_kalan numeric;
  v_al numeric;
  g record;
begin
  insert into public.stk_yolda_bag (fis_id, donem_id, satir_no, alis_kalem_id, esleme_id, ihtiyac_id, varyant_id, urun_id, girilen_miktar,
    girilen_birim_id, katsayi, miktar)
    values (p_fis, p_donem, p_satir, p_kalem, p_esleme, p_ihtiyac, p_varyant, p_urun, p_girilen, p_birim, p_katsayi, p_miktar)
    returning id into v_id;
  if p_miktar < 0 then
    select miktar into v_bak from public.stk2_yolda_bakiye where donem_id = p_donem and ihtiyac_id = p_ihtiyac and alis_kalem_id = p_kalem;
    if coalesce(v_bak, 0) < -p_miktar then
      raise exception 'Alış kalemi % ile % arasındaki yolda bağı yetmiyor (bağlı %, gereken %)', public.stk2_a2_kalem_ad(p_kalem), public.stk2_a2_ihtiyac_ad(p_ihtiyac),
        trim_scale(coalesce(v_bak, 0)), trim_scale(-p_miktar) using errcode = 'M2116';
    end if;
  end if;
  update public.stk2_yolda_bakiye set miktar = miktar + p_miktar where donem_id = p_donem and ihtiyac_id = p_ihtiyac and alis_kalem_id = p_kalem;
  if p_miktar < 0 then
    v_kalan := -p_miktar;
    for g in
      select x.id, x.miktar - coalesce((select sum(k.miktar) from public.stk2_yolda_kaynak_bag k where k.artiran_id = x.id and not k.cozuldu), 0) as acik
        from public.stk_yolda_bag x
        where x.donem_id = p_donem and x.ihtiyac_id = p_ihtiyac and x.alis_kalem_id = p_kalem and x.miktar > 0 and not x.iptal
        order by x.id
    loop
      exit when v_kalan <= 0;
      continue when g.acik <= 0;
      v_al := least(g.acik, v_kalan);
      insert into public.stk2_yolda_kaynak_bag (donem_id, azaltan_id, artiran_id, miktar) values (p_donem, v_id, g.id, v_al);
      v_kalan := v_kalan - v_al;
    end loop;
    if v_kalan <> 0 then
      raise exception 'İç tutarsızlık: yolda bakiyesi yeterli göründü ama açık bağ girişi yetmedi — denetim çalıştırın' using errcode = 'M2061';
    end if;
  end if;
  return v_id;
end $$;

-- Depo, ürün ayarı (paylaşımlı) ve bakiye satırları (özel) — kimlik sırasıyla. pg_temp.stk2_a2_anahtar(tur, a, b, c) tablosundan okur:
-- tur 'depo' (a = depo), 'urun' (a = ürün), 'fiz' (a = varyant, b = depo, c = ürün), 'tah' (a = ihtiyaç, b = depo, c = varyant|ürün),
-- 'yol' (a = ihtiyaç, b = kalem, c = varyant|ürün). Yoksa açar, sonra kilitler. Sıra: depo → ürün → fiziksel → tahsis → yolda.
create function public.stk2_a2_kilitler(p_donem text, p_aktif_depo boolean) returns void
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  r record;
begin
  for r in select distinct n.a from pg_temp.stk2_a2_anahtar n where n.tur = 'depo' order by n.a loop
    perform 1 from public.stk_depo where id = r.a for share;
    if not found then raise exception 'Depo yok: %', r.a using errcode = 'M2031'; end if;
    if p_aktif_depo and not (select aktif from public.stk_depo where id = r.a) then
      raise exception 'Pasif depoya yazılamaz: %', public.stk2_ad('depo', r.a) using errcode = 'M2030';
    end if;
  end loop;
  for r in select distinct n.a from pg_temp.stk2_a2_anahtar n where n.tur = 'urun' order by n.a loop
    perform 1 from public.urun_stok_ayar where urun_id = r.a for share;
    if not found then raise exception 'Ürünün ana birimi tanımlı değil: %', public.stk2_ad('urun', r.a) using errcode = 'M2041'; end if;
  end loop;
  perform set_config('stk2.yaz', '1', true);
  insert into public.stk_bakiye (donem_id, varyant_id, depo_id, urun_id)
    select distinct p_donem, n.a, n.b, n.c from pg_temp.stk2_a2_anahtar n where n.tur = 'fiz' order by 2, 3 on conflict do nothing;
  perform 1 from public.stk_bakiye x where x.donem_id = p_donem
    and (x.varyant_id, x.depo_id) in (select n.a, n.b from pg_temp.stk2_a2_anahtar n where n.tur = 'fiz')
    order by x.varyant_id, x.depo_id for update;
  insert into public.stk2_tahsis_bakiye (donem_id, ihtiyac_id, depo_id, varyant_id, urun_id)
    select distinct p_donem, n.a, n.b, split_part(n.c, '|', 1), split_part(n.c, '|', 2) from pg_temp.stk2_a2_anahtar n where n.tur = 'tah' order by 2, 3
    on conflict do nothing;
  perform 1 from public.stk2_tahsis_bakiye x where x.donem_id = p_donem
    and (x.ihtiyac_id, x.depo_id) in (select n.a, n.b from pg_temp.stk2_a2_anahtar n where n.tur = 'tah')
    order by x.ihtiyac_id, x.depo_id for update;
  insert into public.stk2_yolda_bakiye (donem_id, ihtiyac_id, alis_kalem_id, varyant_id, urun_id)
    select distinct p_donem, n.a, n.b, split_part(n.c, '|', 1), split_part(n.c, '|', 2) from pg_temp.stk2_a2_anahtar n where n.tur = 'yol' order by 2, 3
    on conflict do nothing;
  perform 1 from public.stk2_yolda_bakiye x where x.donem_id = p_donem
    and (x.ihtiyac_id, x.alis_kalem_id) in (select n.a, n.b from pg_temp.stk2_a2_anahtar n where n.tur = 'yol')
    order by x.ihtiyac_id, x.alis_kalem_id for update;
end $$;

create function public.stk2_a2_anahtar_hazirla() returns void
language plpgsql volatile security definer set search_path = public, pg_temp as $$
begin
  create temp table if not exists stk2_a2_anahtar (tur text, a text, b text, c text) on commit drop;
  truncate pg_temp.stk2_a2_anahtar;
end $$;

-- ───────────────────────────── KALEM KİLİDİ VE EŞLEME (S-A2-1) ─────────────────────────────
-- Kalem kilidi: danışma kilidi (kimlik) + kalem satırı PAYLAŞIMLI (eski yolun silmesi / değiştirmesi beklesin). Kalemin bütün yolda / kabul
-- değişiklikleri bu kilit altında: aynı kalemde iki ALG ya da ALG ↔ YOL sıraya girer.
create function public.stk2_a2_kalem_kilitle(p_kalemler text[]) returns void
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  k text;
begin
  for k in select distinct x from unnest(p_kalemler) x where x is not null order by 1 loop
    perform pg_advisory_xact_lock(hashtextextended('stk2kalem:' || k, 0));
    perform 1 from public.siparis_kalemleri where id = k for share;
  end loop;
end $$;

create function public.stk2_a2_kalem_iz(k public.siparis_kalemleri) returns text
language sql immutable as $$
  select md5(jsonb_build_array(k.siparis_id, k.urun_id, k.miktar, k.karsilanan, k.birim, k.ek -> 'stk2', k.ek -> 'renkId', k.ek -> 'olcuId')::text)
$$;

-- Kalem alış kalemi mi, kimlik alanları seçilen varyant / birimle çelişiyor mu (ad hiç okunmaz).
create function public.stk2_a2_kalem_kimlik_denetle(k public.siparis_kalemleri, p_varyant text, p_birim text) returns boolean
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v public.stk_varyant;
  v_tip text;
begin
  select tip into v_tip from public.siparisler where id = k.siparis_id;
  if v_tip is distinct from 'Alış' then
    raise exception 'Kalem % bir alış siparişi kalemi değil (sipariş türü %) — yolda bağı / alış kabulü yapılamaz', public.stk2_a2_kalem_ad(k.id), coalesce(v_tip, 'yok')
      using errcode = 'M2110';
  end if;
  select * into v from public.stk_varyant where id = p_varyant;
  if not found then raise exception 'Varyant yok: %', p_varyant using errcode = 'M2040'; end if;
  if v.urun_id is distinct from k.urun_id then
    raise exception 'Kalem % ürünü % iken seçilen varyant % başka ürüne ait — eşleme yapılmadı', public.stk2_a2_kalem_ad(k.id), public.stk2_ad('urun', k.urun_id),
      public.stk2_ad('varyant', p_varyant) using errcode = 'M2112';
  end if;
  if (k.ek -> 'stk2' ->> 'varyant_id') is not null and (k.ek -> 'stk2' ->> 'varyant_id') <> p_varyant then
    raise exception 'Kalem % kendi varyant kimliğini taşıyor (%); istenen % ile çelişiyor — eşleme yapılmadı', public.stk2_a2_kalem_ad(k.id),
      public.stk2_ad('varyant', k.ek -> 'stk2' ->> 'varyant_id'), public.stk2_ad('varyant', p_varyant) using errcode = 'M2112';
  end if;
  if (k.ek -> 'stk2' ->> 'birim_id') is not null and (k.ek -> 'stk2' ->> 'birim_id') <> p_birim then
    raise exception 'Kalem % kendi birim kimliğini taşıyor (%); istenen % ile çelişiyor — eşleme yapılmadı', public.stk2_a2_kalem_ad(k.id),
      public.stk2_ad('birim', k.ek -> 'stk2' ->> 'birim_id'), public.stk2_ad('birim', p_birim) using errcode = 'M2112';
  end if;
  if nullif(k.ek ->> 'renkId', '') is not null and (k.ek ->> 'renkId') is distinct from v.renk_id then
    raise exception 'Kalem % renk kimliği (%) seçilen varyantın rengiyle çelişiyor (%) — eşleme yapılmadı', public.stk2_a2_kalem_ad(k.id), k.ek ->> 'renkId',
      public.stk2_ad('varyant', p_varyant) using errcode = 'M2112';
  end if;
  if nullif(k.ek ->> 'olcuId', '') is not null and (k.ek ->> 'olcuId') is distinct from v.olcu_id then
    raise exception 'Kalem % ölçü kimliği (%) seçilen varyantın ölçüsüyle çelişiyor (%) — eşleme yapılmadı', public.stk2_a2_kalem_ad(k.id), k.ek ->> 'olcuId',
      public.stk2_ad('varyant', p_varyant) using errcode = 'M2112';
  end if;
  return (k.ek -> 'stk2' ->> 'varyant_id') is not null and (k.ek -> 'stk2' ->> 'birim_id') is not null;
end $$;

-- Eşleme satırı yazar: miktar × katsayı (alan 'alis') = ana, hassasiyete oturmalı (stk2_cevir sessiz yuvarlamaz).
create function public.stk2_a2_esleme_yaz(k public.siparis_kalemleri, p_varyant text, p_birim text, p_kaynak text, p_donem text)
  returns public.stk2_kalem_esleme
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  h record;
  e public.stk2_kalem_esleme;
begin
  if k.miktar is null or k.miktar <= 0 then
    raise exception 'Kalem % miktarı sıfırdan büyük değil — eşlenemez', public.stk2_a2_kalem_ad(k.id) using errcode = 'M2110';
  end if;
  perform 1 from public.urun_stok_ayar where urun_id = k.urun_id for share;
  if not found then raise exception 'Ürünün ana birimi tanımlı değil: %', public.stk2_ad('urun', k.urun_id) using errcode = 'M2041'; end if;
  select * into h from public.stk2_cevir(k.urun_id, p_birim, k.miktar, 'alis');
  perform set_config('stk2.yaz', '1', true);
  insert into public.stk2_kalem_esleme (donem_id, kalem_id, siparis_id, urun_id, varyant_id, birim_id, katsayi, kalem_miktar, kalem_karsilanan,
    ana_miktar, d0_karsilanan_ana, kaynak, kalem_iz, esleyen)
  values (p_donem, k.id, k.siparis_id, k.urun_id, p_varyant, p_birim, h.katsayi, k.miktar, coalesce(k.karsilanan, 0), h.ana,
    coalesce(k.karsilanan, 0) * h.katsayi, p_kaynak, public.stk2_a2_kalem_iz(k), auth.uid())
  returning * into e;
  return e;
end $$;

-- YOL / ALG için geçerli eşlemeyi verir: yoksa kimlikli kalemde (ek.stk2) kendisi kurar, eski kalemde "doğrulama gerekli" der; bayatsa durur.
-- Kalem kilidi çağıranda alınmış olmalı.
create function public.stk2_a2_esleme_al(p_kalem text, p_donem text) returns public.stk2_kalem_esleme
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  k public.siparis_kalemleri;
  e public.stk2_kalem_esleme;
begin
  select * into k from public.siparis_kalemleri where id = p_kalem;
  if not found then raise exception 'Alış kalemi yok: %', p_kalem using errcode = 'M2110'; end if;
  select * into e from public.stk2_kalem_esleme where kalem_id = p_kalem and gecerli;
  if found then
    if e.kalem_iz <> public.stk2_a2_kalem_iz(k) then
      raise exception 'Kalem % eşlemesi bayat: kalemin ürünü / miktarı / karşılananı / birimi ya da kimlik alanları eşlemeden sonra değişti (eşlemede % ana; kalem şimdi % %) — yeni eşleme gerekli',
        public.stk2_a2_kalem_ad(p_kalem), trim_scale(e.ana_miktar), trim_scale(k.miktar), coalesce(k.birim, '') using errcode = 'M2114';
    end if;
    return e;
  end if;
  if (k.ek -> 'stk2' ->> 'varyant_id') is null or (k.ek -> 'stk2' ->> 'birim_id') is null then
    raise exception 'Kalem % yeni modele eşlenmemiş ve kendi varyant / birim kimliğini taşımıyor — kullanıcı doğrulamasıyla eşleme gerekli (adla eşleme yapılmaz)',
      public.stk2_a2_kalem_ad(p_kalem) using errcode = 'M2111';
  end if;
  perform public.stk2_a2_kalem_kimlik_denetle(k, k.ek -> 'stk2' ->> 'varyant_id', k.ek -> 'stk2' ->> 'birim_id');
  return public.stk2_a2_esleme_yaz(k, k.ek -> 'stk2' ->> 'varyant_id', k.ek -> 'stk2' ->> 'birim_id', 'kimlik', p_donem);
end $$;

-- Kabul edilmemiş (ana) = eşleme ana − D0'da karşılanan − Σ kesin kabul (geçerli ALG).
create function public.stk2_a2_kalem_kalan(e public.stk2_kalem_esleme) returns numeric
language sql stable security definer set search_path = public, pg_temp as $$
  select e.ana_miktar - e.d0_karsilanan_ana
    - coalesce((select sum(s.kesin) from public.stk2_kabul_satir s where s.alis_kalem_id = e.kalem_id and s.durum = 'kesin'), 0)
$$;

-- Kural 6: kalem başına Σ yolda ≤ kabul edilmemiş.
create function public.stk2_a2_kalem_denetle(p_kalemler text[], p_donem text) returns void
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  e public.stk2_kalem_esleme;
  v_kalan numeric;
  v_yolda numeric;
begin
  for e in select * from public.stk2_kalem_esleme where kalem_id = any (p_kalemler) and gecerli order by kalem_id loop
    v_kalan := public.stk2_a2_kalem_kalan(e);
    select coalesce(sum(miktar), 0) into v_yolda from public.stk2_yolda_bakiye where donem_id = p_donem and alis_kalem_id = e.kalem_id;
    if v_kalan < 0 then
      raise exception 'Alış kalemi %: kabul edilen toplam siparişi aşıyor (sipariş % ana, D0 karşılanan %, kalan %) — fazlası siparişsiz kabul olarak ayrı yazılır',
        public.stk2_a2_kalem_ad(e.kalem_id), trim_scale(e.ana_miktar), trim_scale(e.d0_karsilanan_ana), trim_scale(v_kalan) using errcode = 'M2115';
    end if;
    if v_yolda > v_kalan then
      raise exception 'Alış kalemi %: yolda bağları (%) kabul edilmemiş miktarı (%) aşıyor — kayıt yapılmadı', public.stk2_a2_kalem_ad(e.kalem_id), trim_scale(v_yolda),
        trim_scale(v_kalan) using errcode = 'M2115';
    end if;
  end loop;
end $$;

-- ───────────────────────────── İHTİYAÇ AÇMA (İÇ — A3 / A5 kullanıcı işlevleri çağırır) ─────────────────────────────
-- Yük: {sahip_tur, sahip_id, varyant_id, miktar (ana), adim_id?}. Hiçbir uygulama rolüne açılmaz.
create function public.stk2_ihtiyac_ac(p jsonb) returns text
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  v_donem text;
  v_urun text;
  v_id text;
  v_tip text;
begin
  v_donem := public.stk2_kapi();
  select urun_id into v_urun from public.stk_varyant where id = p ->> 'varyant_id';
  if not found then raise exception 'Varyant yok: %', p ->> 'varyant_id' using errcode = 'M2040'; end if;
  if p ->> 'sahip_tur' = 'uretim' then
    if not exists (select 1 from public.uretim where id = p ->> 'sahip_id') then
      raise exception 'Üretim yok: %', p ->> 'sahip_id' using errcode = 'M2100';
    end if;
  elsif p ->> 'sahip_tur' = 'satis_kalem' then
    select s.tip into v_tip from public.siparis_kalemleri k join public.siparisler s on s.id = k.siparis_id where k.id = p ->> 'sahip_id';
    if v_tip is distinct from 'Satış' then
      raise exception 'Satış siparişi kalemi değil: % (tür %)', p ->> 'sahip_id', coalesce(v_tip, 'yok') using errcode = 'M2100';
    end if;
  else
    raise exception 'İhtiyaç sahibi türü geçersiz: %', coalesce(p ->> 'sahip_tur', '(boş)') using errcode = 'M2100';
  end if;
  perform set_config('stk2.yaz', '1', true);
  insert into public.stk2_ihtiyac (donem_id, sahip_tur, sahip_id, adim_id, varyant_id, urun_id, miktar)
    values (v_donem, p ->> 'sahip_tur', p ->> 'sahip_id', p ->> 'adim_id', p ->> 'varyant_id', v_urun, (p ->> 'miktar')::numeric)
    returning id into v_id;
  return v_id;
end $$;

-- ───────────────────────────── AYR / ÇÖZ / DEV ─────────────────────────────
-- Yük: {istek, tur: AYR|COZ|DEV, neden_id? (DEV zorunlu), aciklama?,
--        satirlar:[{ihtiyac_id, depo_id, girilen_miktar, birim_id?, varyant_id?, hedef_ihtiyac_id? (DEV), ana_miktar?, katsayi?}]}
-- AYR: seçilen DEPONUN serbestinden (başka depoya bakılmaz; ileti diğer depoları yalnız gösterir). ÇÖZ: tahsis → serbest. DEV: aynı depoda
-- A → B (ayrı izin, neden zorunlu). Hiçbiri fiziksel stoğu değiştirmez (kural 8). Kilit: istek → kapı → ihtiyaçlar → depo → ürün →
-- depo bakiyesi → tahsis bakiyesi.
create function public.stk2_tahsis_yaz(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_onceki jsonb;
  v_donem text;
  v_tur text;
  v_neden text;
  v_istek text;
  f public.stk2_fis;
  s jsonb;
  v_i int := 0;
  v_n int := 0;
  i public.stk2_ihtiyac;
  ih public.stk2_ihtiyac;
  m record;
  c record;
  v_ihtiyaclar text[] := '{}';
  v_depoda numeric;
  v_ayrilan numeric;
  v_diger text;
  v_anahtar text;
  v_satirlar jsonb := '[]'::jsonb;
  v_sonuc jsonb;
begin
  v_onceki := public.stk2_a2_istek(p, 'tahsis', array['tur', 'neden_id', 'aciklama', 'satirlar']);
  if v_onceki is not null then return v_onceki; end if;
  v_donem := public.stk2_kapi();
  v_tur := p ->> 'tur';
  if v_tur is null or v_tur not in ('AYR', 'COZ', 'DEV') then
    raise exception 'Tahsis fişi türü AYR / COZ / DEV olmalı: %', coalesce(v_tur, '(boş)') using errcode = 'M2014';
  end if;
  perform public.stk2_yetki(array['stok'], case v_tur when 'DEV' then 'devir' else 'ayirma' end);
  v_neden := nullif(p ->> 'neden_id', '');
  if v_tur = 'DEV' and v_neden is null then raise exception 'Devirde neden zorunlu (Tanımlar neden listesi)' using errcode = 'M2104'; end if;
  if v_neden is not null and not exists (select 1 from public.stk2_neden where id = v_neden and aktif and v_tur = any (turler)) then
    raise exception 'Neden bu fiş türü için geçerli değil: %', public.stk2_ad('neden', v_neden) using errcode = 'M2016';
  end if;
  if jsonb_typeof(p -> 'satirlar') is distinct from 'array' or jsonb_array_length(p -> 'satirlar') = 0 then
    raise exception 'Fişte en az bir satır olmalı' using errcode = 'M2015';
  end if;
  if jsonb_array_length(p -> 'satirlar') > 500 then raise exception 'Bir fişte en çok 500 satır' using errcode = 'M2015'; end if;

  -- Satır yapısı ve ihtiyaç kimlikleri (kilitten önce yalnız okuma).
  for s in select value from jsonb_array_elements(p -> 'satirlar') loop
    v_i := v_i + 1;
    if jsonb_typeof(s) <> 'object' then raise exception 'Satır % nesne değil', v_i using errcode = 'M2012'; end if;
    select string_agg(k, ', ') into v_anahtar from jsonb_object_keys(s) k
      where k not in ('ihtiyac_id', 'depo_id', 'girilen_miktar', 'birim_id', 'varyant_id', 'hedef_ihtiyac_id', 'ana_miktar', 'katsayi');
    if v_anahtar is not null then raise exception 'Satır %: tanınmayan alan % — istek reddedildi', v_i, v_anahtar using errcode = 'M2012'; end if;
    if nullif(s ->> 'ihtiyac_id', '') is null then raise exception 'Satır %: ihtiyaç zorunlu', v_i using errcode = 'M2100'; end if;
    if nullif(s ->> 'depo_id', '') is null then raise exception 'Satır %: depo zorunlu', v_i using errcode = 'M2036'; end if;
    if v_tur = 'DEV' then
      if nullif(s ->> 'hedef_ihtiyac_id', '') is null then raise exception 'Satır %: devirde hedef ihtiyaç zorunlu', v_i using errcode = 'M2104'; end if;
      if s ->> 'hedef_ihtiyac_id' = s ->> 'ihtiyac_id' then
        raise exception 'Satır %: devirde kaynak ve hedef ihtiyaç aynı olamaz', v_i using errcode = 'M2104';
      end if;
      v_ihtiyaclar := v_ihtiyaclar || (s ->> 'hedef_ihtiyac_id');
    elsif s ? 'hedef_ihtiyac_id' then
      raise exception 'Satır %: hedef ihtiyaç yalnız devirde verilir', v_i using errcode = 'M2012';
    end if;
    v_ihtiyaclar := v_ihtiyaclar || (s ->> 'ihtiyac_id');
  end loop;

  perform public.stk2_a2_ihtiyac_kilitle(v_ihtiyaclar, v_donem);
  perform public.stk2_a2_anahtar_hazirla();
  create temp table if not exists stk2_a2_tsatir (sira int, ihtiyac_id text, hedef text, varyant_id text, urun_id text, depo_id text,
    girilen numeric, birim_id text, katsayi numeric, ana numeric) on commit drop;
  truncate pg_temp.stk2_a2_tsatir;
  v_i := 0;
  for s in select value from jsonb_array_elements(p -> 'satirlar') loop
    v_i := v_i + 1;
    select * into i from public.stk2_ihtiyac where id = s ->> 'ihtiyac_id';
    if i.iptal then raise exception 'Satır %: ihtiyaç iptal edilmiş: %', v_i, public.stk2_a2_ihtiyac_ad(i.id) using errcode = 'M2100'; end if;
    if s ? 'varyant_id' and s ->> 'varyant_id' is distinct from i.varyant_id then
      raise exception 'Satır %: seçilen varyant % ihtiyacın varyantı değil (%)', v_i, public.stk2_ad('varyant', s ->> 'varyant_id'),
        public.stk2_a2_ihtiyac_ad(i.id) using errcode = 'M2105';
    end if;
    if v_tur = 'DEV' then
      select * into ih from public.stk2_ihtiyac where id = s ->> 'hedef_ihtiyac_id';
      if ih.iptal then raise exception 'Satır %: hedef ihtiyaç iptal edilmiş: %', v_i, public.stk2_a2_ihtiyac_ad(ih.id) using errcode = 'M2100'; end if;
      if ih.varyant_id <> i.varyant_id then
        raise exception 'Satır %: devirde iki ihtiyacın varyantı aynı olmalı (% → %)', v_i, public.stk2_a2_ihtiyac_ad(i.id),
          public.stk2_a2_ihtiyac_ad(ih.id) using errcode = 'M2104';
      end if;
      insert into pg_temp.stk2_a2_anahtar values ('tah', ih.id, s ->> 'depo_id', ih.varyant_id || '|' || ih.urun_id);
    end if;
    insert into pg_temp.stk2_a2_anahtar values ('depo', s ->> 'depo_id', null, null), ('urun', i.urun_id, null, null),
      ('fiz', i.varyant_id, s ->> 'depo_id', i.urun_id), ('tah', i.id, s ->> 'depo_id', i.varyant_id || '|' || i.urun_id);
    insert into pg_temp.stk2_a2_tsatir values (v_i, i.id, case when v_tur = 'DEV' then ih.id end, i.varyant_id, i.urun_id, s ->> 'depo_id',
      null, null, null, null);
  end loop;
  perform public.stk2_a2_kilitler(v_donem, true);
  v_i := 0;
  for s in select value from jsonb_array_elements(p -> 'satirlar') loop
    v_i := v_i + 1;
    select * into c from pg_temp.stk2_a2_tsatir where sira = v_i;
    select * into m from public.stk2_a2_miktar(s, c.urun_id, case (select sahip_tur from public.stk2_ihtiyac where id = c.ihtiyac_id)
      when 'satis_kalem' then 'satis' else 'uretim' end, v_i);
    update pg_temp.stk2_a2_tsatir set girilen = m.girilen, birim_id = m.birim_id, katsayi = m.katsayi, ana = m.ana where sira = v_i;
  end loop;

  v_istek := public.stk2_a2_istek_ac(p, 'tahsis');
  f := public.stk2_a2_fis_ac(v_tur, v_donem, v_istek, null, null, v_neden, p ->> 'aciklama');
  -- Önce azaltanlar (ÇÖZ, DEV kaynağı), sonra artıranlar (AYR, DEV hedefi): ara adımda kural 2 yanlış ret vermesin.
  for c in select * from pg_temp.stk2_a2_tsatir order by sira loop
    if v_tur in ('COZ', 'DEV') then
      v_n := v_n + 1;
      perform public.stk2_a2_tahsis(f.id, v_donem, v_n, c.ihtiyac_id, c.varyant_id, c.urun_id, c.depo_id, c.girilen, c.birim_id, c.katsayi, -c.ana);
      v_satirlar := v_satirlar || jsonb_build_object('satir_no', v_n, 'ihtiyac_id', c.ihtiyac_id, 'depo_id', c.depo_id, 'miktar', -c.ana);
    end if;
  end loop;
  for c in select * from pg_temp.stk2_a2_tsatir order by sira loop
    if v_tur in ('AYR', 'DEV') then
      if v_tur = 'AYR' then
        -- Seçilen deponun serbesti (kilit altında). Yetmezse başka depoya bakılmaz; ileti diğer depoların serbest / ayrılmışını gösterir.
        select coalesce(miktar, 0) into v_depoda from public.stk_bakiye where donem_id = v_donem and varyant_id = c.varyant_id and depo_id = c.depo_id;
        select coalesce(sum(miktar), 0) into v_ayrilan from public.stk2_tahsis_bakiye where donem_id = v_donem and varyant_id = c.varyant_id and depo_id = c.depo_id;
        if coalesce(v_depoda, 0) - v_ayrilan < c.ana then
          select string_agg(format('%s: depoda %s, ayrılmış %s, serbest %s', d.ad, trim_scale(b.miktar), trim_scale(coalesce(t.ay, 0)),
            trim_scale(b.miktar - coalesce(t.ay, 0))), '; ' order by d.ad) into v_diger
            from public.stk_bakiye b join public.stk_depo d on d.id = b.depo_id
            left join (select depo_id, sum(miktar) ay from public.stk2_tahsis_bakiye where donem_id = v_donem and varyant_id = c.varyant_id group by 1) t
              on t.depo_id = b.depo_id
            where b.donem_id = v_donem and b.varyant_id = c.varyant_id and b.depo_id <> c.depo_id and b.miktar > 0;
          raise exception 'Satır %: % deposunda % için serbest yetmiyor (depoda %, ayrılmış %, serbest %, istenen %). Diğer depolar: % — başka depodan ayrılmaz; önce transfer edin',
            c.sira, public.stk2_ad('depo', c.depo_id), public.stk2_ad('varyant', c.varyant_id), trim_scale(coalesce(v_depoda, 0)),
            trim_scale(v_ayrilan), trim_scale(coalesce(v_depoda, 0) - v_ayrilan), trim_scale(c.ana), coalesce(v_diger, 'yok')
            using errcode = 'M2101';
        end if;
      end if;
      v_n := v_n + 1;
      perform public.stk2_a2_tahsis(f.id, v_donem, v_n, coalesce(c.hedef, c.ihtiyac_id), c.varyant_id, c.urun_id, c.depo_id, c.girilen,
        c.birim_id, c.katsayi, c.ana);
      v_satirlar := v_satirlar || jsonb_build_object('satir_no', v_n, 'ihtiyac_id', coalesce(c.hedef, c.ihtiyac_id), 'depo_id', c.depo_id, 'miktar', c.ana);
    end if;
  end loop;
  perform public.stk2_a2_ihtiyac_denetle(v_ihtiyaclar, v_donem);

  v_sonuc := jsonb_build_object('fis_id', f.id, 'no', f.no, 'tur', v_tur, 'donem_id', v_donem, 'istek', v_istek, 'tahsis', v_satirlar);
  update public.stk2_istek set sonuc = v_sonuc where istek = v_istek;
  return v_sonuc;
end $$;

-- ───────────────────────────── AYRILMIŞ MAL TRANSFERİ (TRF, satır kaynağı ihtiyaç) ─────────────────────────────
-- Kullanıcı kararı: ayrı, açık işlem; hedef depoda aynı işe ayrılmış kalır. Fiş türü TRF (220 §3.3). Bütün satırlar ihtiyaç kaynaklı;
-- serbest satır bu işlevde kabul edilmez (serbest transfer A1 stk2_fis_yaz). Toplam fiziksel ve ihtiyacın depolar toplamı değişmez.
-- Yük: {istek, kaynak_depo_id, hedef_depo_id, aciklama?, satirlar:[{ihtiyac_id, girilen_miktar, birim_id?, varyant_id?, ana_miktar?, katsayi?}]}
create function public.stk2_tahsis_transfer(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_onceki jsonb;
  v_donem text;
  v_kaynak text;
  v_hedef text;
  v_istek text;
  f public.stk2_fis;
  s jsonb;
  v_i int := 0;
  v_ht int := 0;
  v_tt int := 0;
  i public.stk2_ihtiyac;
  m record;
  c record;
  v_ihtiyaclar text[] := '{}';
  v_anahtar text;
  v_sonuc jsonb;
begin
  v_onceki := public.stk2_a2_istek(p, 'tahsis_transfer', array['kaynak_depo_id', 'hedef_depo_id', 'aciklama', 'satirlar']);
  if v_onceki is not null then return v_onceki; end if;
  v_donem := public.stk2_kapi();
  perform public.stk2_yetki(array['stok'], 'ayirma');
  v_kaynak := nullif(p ->> 'kaynak_depo_id', '');
  v_hedef := nullif(p ->> 'hedef_depo_id', '');
  if v_kaynak is null or v_hedef is null then raise exception 'Transferde kaynak ve hedef depo zorunlu' using errcode = 'M2032'; end if;
  if v_kaynak = v_hedef then raise exception 'Transferde kaynak ve hedef depo aynı olamaz' using errcode = 'M2032'; end if;
  if jsonb_typeof(p -> 'satirlar') is distinct from 'array' or jsonb_array_length(p -> 'satirlar') = 0 then
    raise exception 'Fişte en az bir satır olmalı' using errcode = 'M2015';
  end if;
  if jsonb_array_length(p -> 'satirlar') > 500 then raise exception 'Bir fişte en çok 500 satır' using errcode = 'M2015'; end if;
  for s in select value from jsonb_array_elements(p -> 'satirlar') loop
    v_i := v_i + 1;
    if jsonb_typeof(s) <> 'object' then raise exception 'Satır % nesne değil', v_i using errcode = 'M2012'; end if;
    select string_agg(k, ', ') into v_anahtar from jsonb_object_keys(s) k
      where k not in ('ihtiyac_id', 'girilen_miktar', 'birim_id', 'varyant_id', 'ana_miktar', 'katsayi');
    if v_anahtar is not null then raise exception 'Satır %: tanınmayan alan % — istek reddedildi', v_i, v_anahtar using errcode = 'M2012'; end if;
    if nullif(s ->> 'ihtiyac_id', '') is null then
      raise exception 'Satır %: ayrılmış mal transferinde her satırın kaynağı bir ihtiyaç olmalı — serbest mal normal transferle taşınır (ikisi aynı fişte karışmaz)', v_i
        using errcode = 'M2106';
    end if;
    v_ihtiyaclar := v_ihtiyaclar || (s ->> 'ihtiyac_id');
  end loop;

  perform public.stk2_a2_ihtiyac_kilitle(v_ihtiyaclar, v_donem);
  perform public.stk2_a2_anahtar_hazirla();
  create temp table if not exists stk2_a2_tsatir (sira int, ihtiyac_id text, hedef text, varyant_id text, urun_id text, depo_id text,
    girilen numeric, birim_id text, katsayi numeric, ana numeric) on commit drop;
  truncate pg_temp.stk2_a2_tsatir;
  insert into pg_temp.stk2_a2_anahtar values ('depo', v_kaynak, null, null), ('depo', v_hedef, null, null);
  v_i := 0;
  for s in select value from jsonb_array_elements(p -> 'satirlar') loop
    v_i := v_i + 1;
    select * into i from public.stk2_ihtiyac where id = s ->> 'ihtiyac_id';
    if i.iptal then raise exception 'Satır %: ihtiyaç iptal edilmiş: %', v_i, public.stk2_a2_ihtiyac_ad(i.id) using errcode = 'M2100'; end if;
    if s ? 'varyant_id' and s ->> 'varyant_id' is distinct from i.varyant_id then
      raise exception 'Satır %: seçilen varyant % ihtiyacın varyantı değil (%)', v_i, public.stk2_ad('varyant', s ->> 'varyant_id'),
        public.stk2_a2_ihtiyac_ad(i.id) using errcode = 'M2105';
    end if;
    insert into pg_temp.stk2_a2_anahtar values ('urun', i.urun_id, null, null), ('fiz', i.varyant_id, v_kaynak, i.urun_id),
      ('fiz', i.varyant_id, v_hedef, i.urun_id), ('tah', i.id, v_kaynak, i.varyant_id || '|' || i.urun_id),
      ('tah', i.id, v_hedef, i.varyant_id || '|' || i.urun_id);
    insert into pg_temp.stk2_a2_tsatir values (v_i, i.id, null, i.varyant_id, i.urun_id, v_kaynak, null, null, null, null);
  end loop;
  perform public.stk2_a2_kilitler(v_donem, true);
  v_i := 0;
  for s in select value from jsonb_array_elements(p -> 'satirlar') loop
    v_i := v_i + 1;
    select * into c from pg_temp.stk2_a2_tsatir where sira = v_i;
    select * into m from public.stk2_a2_miktar(s, c.urun_id, 'transfer', v_i);
    update pg_temp.stk2_a2_tsatir set girilen = m.girilen, birim_id = m.birim_id, katsayi = m.katsayi, ana = m.ana where sira = v_i;
  end loop;

  v_istek := public.stk2_a2_istek_ac(p, 'tahsis_transfer');
  f := public.stk2_a2_fis_ac('TRF', v_donem, v_istek, v_kaynak, v_hedef, null, p ->> 'aciklama');
  -- Sıra: tahsis(X, A) − → fiziksel A − → fiziksel B + → tahsis(X, B) + (kural 2 ara adımda da tutar).
  for c in select * from pg_temp.stk2_a2_tsatir order by sira loop
    v_tt := v_tt + 1;
    perform public.stk2_a2_tahsis(f.id, v_donem, v_tt, c.ihtiyac_id, c.varyant_id, c.urun_id, v_kaynak, c.girilen, c.birim_id, c.katsayi, -c.ana);
  end loop;
  for c in select * from pg_temp.stk2_a2_tsatir order by sira loop
    v_ht := v_ht + 1;
    perform public.stk2_a2_hareket(f.id, v_donem, v_ht, c.varyant_id, c.urun_id, v_kaynak, c.girilen, c.birim_id, c.katsayi, -c.ana);
  end loop;
  for c in select * from pg_temp.stk2_a2_tsatir order by sira loop
    v_ht := v_ht + 1;
    perform public.stk2_a2_hareket(f.id, v_donem, v_ht, c.varyant_id, c.urun_id, v_hedef, c.girilen, c.birim_id, c.katsayi, c.ana);
  end loop;
  for c in select * from pg_temp.stk2_a2_tsatir order by sira loop
    v_tt := v_tt + 1;
    perform public.stk2_a2_tahsis(f.id, v_donem, v_tt, c.ihtiyac_id, c.varyant_id, c.urun_id, v_hedef, c.girilen, c.birim_id, c.katsayi, c.ana);
  end loop;

  v_sonuc := jsonb_build_object('fis_id', f.id, 'no', f.no, 'tur', 'TRF', 'kaynak', 'ihtiyac', 'donem_id', v_donem, 'istek', v_istek);
  update public.stk2_istek set sonuc = v_sonuc where istek = v_istek;
  return v_sonuc;
end $$;

-- ───────────────────────────── KALEM EŞLEME (S-A2-1, kullanıcı işlemi) ─────────────────────────────
-- Yük: {istek, kalem_id, varyant_id, birim_id, kalem_miktar (ekranda gösterilen), dogrulama: true}.
-- Kimlikli kalemde (ek.stk2) istek kalemin kimlikleriyle aynı olmalı (doğrulama işareti gerekmez). Eski kalemde dogrulama = true ZORUNLU.
-- Değişiklik: geçerli ALG ya da açık yolda bağı varken ret (bağlı fiş numaraları); düzeltme o fişleri geri alarak.
create function public.stk2_kalem_esle(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_onceki jsonb;
  v_donem text;
  v_kalem text;
  k public.siparis_kalemleri;
  e public.stk2_kalem_esleme;
  v_yeni public.stk2_kalem_esleme;
  v_kimlikli boolean;
  v_engel text;
  v_istek text;
  v_sonuc jsonb;
  v_ekran_miktar numeric;
begin
  v_onceki := public.stk2_a2_istek(p, 'esleme', array['kalem_id', 'varyant_id', 'birim_id', 'kalem_miktar', 'dogrulama']);
  if v_onceki is not null then return v_onceki; end if;
  v_donem := public.stk2_kapi();
  perform public.stk2_yetki(array['stok'], 'mal_kabul');
  v_kalem := nullif(p ->> 'kalem_id', '');
  if v_kalem is null or nullif(p ->> 'varyant_id', '') is null or nullif(p ->> 'birim_id', '') is null then
    raise exception 'Eşlemede kalem, varyant ve birim kimliği zorunlu' using errcode = 'M2012';
  end if;
  perform public.stk2_a2_kalem_kilitle(array[v_kalem]);
  select * into k from public.siparis_kalemleri where id = v_kalem;
  if not found then raise exception 'Alış kalemi yok: %', v_kalem using errcode = 'M2110'; end if;
  begin
    v_ekran_miktar := (p ->> 'kalem_miktar')::numeric;
  exception when others then
    raise exception 'Kalem miktarı sayı değil: %', p ->> 'kalem_miktar' using errcode = 'M2118';
  end;
  if v_ekran_miktar is null or v_ekran_miktar is distinct from k.miktar then
    raise exception 'Kalem % miktarı ekrandakiyle aynı değil (ekranda %, sunucuda %) — ekranı yenileyip yeniden doğrulayın', public.stk2_a2_kalem_ad(v_kalem),
      coalesce(p ->> 'kalem_miktar', 'yok'), trim_scale(k.miktar) using errcode = 'M2118';
  end if;
  v_kimlikli := public.stk2_a2_kalem_kimlik_denetle(k, p ->> 'varyant_id', p ->> 'birim_id');
  if not v_kimlikli and (p -> 'dogrulama') is distinct from 'true'::jsonb then
    raise exception 'Kalem % kendi varyant / birim kimliğini taşımıyor: eşleme kullanıcı doğrulamasıyla yapılır (dogrulama işareti yok) — adla eşleme yapılmaz', public.stk2_a2_kalem_ad(v_kalem)
      using errcode = 'M2117';
  end if;
  select * into e from public.stk2_kalem_esleme where kalem_id = v_kalem and gecerli;
  v_istek := public.stk2_a2_istek_ac(p, 'esleme');
  if e.id is not null and e.varyant_id = p ->> 'varyant_id' and e.birim_id = p ->> 'birim_id' and e.kalem_iz = public.stk2_a2_kalem_iz(k) then
    v_sonuc := jsonb_build_object('esleme_id', e.id, 'kalem_id', v_kalem, 'degisti', false, 'kaynak', e.kaynak, 'ana_miktar', e.ana_miktar,
      'katsayi', e.katsayi, 'istek', v_istek);
    update public.stk2_istek set sonuc = v_sonuc where istek = v_istek;
    return v_sonuc;
  end if;
  if e.id is not null then
    -- İlk kabulden sonra değişmez (bekleyen kabul satırı da eşlemeye bağlıdır); açık yolda bağı varken de (bağ eşlemenin varyantına dayanır). Bağlı fişler sayılır, zincirleme geri alınmaz.
    select string_agg(distinct f.no, ', ') into v_engel from public.stk2_kabul_satir s join public.stk2_fis f on f.id = s.alg_fis_id
      where s.alis_kalem_id = v_kalem and s.durum = 'kesin';
    if v_engel is not null then
      raise exception 'Kalem % eşlemesi değiştirilemez: ilk kabulden sonra eşleme sabittir. Bağlı kabul fişleri: % — düzeltme için önce bunları geri alın (sondan başa)',
        public.stk2_a2_kalem_ad(v_kalem), v_engel using errcode = 'M2113';
    end if;
    select string_agg(distinct k2.no || ' satır ' || s.satir_no, ', ') into v_engel from public.stk2_kabul_satir s
      join public.stk2_kabul k2 on k2.id = s.kabul_id where s.alis_kalem_id = v_kalem and s.durum = 'bekliyor';
    if v_engel is not null then
      raise exception 'Kalem % eşlemesi değiştirilemez: bekleyen kabul satırı var (%) — önce sonuçlandırın (red / onay)', public.stk2_a2_kalem_ad(v_kalem), v_engel
        using errcode = 'M2113';
    end if;
    select string_agg(distinct f.no, ', ') into v_engel from public.stk_yolda_bag y join public.stk2_fis f on f.id = y.fis_id
      where y.alis_kalem_id = v_kalem and not y.iptal and y.miktar > 0
        and y.miktar > coalesce((select sum(b.miktar) from public.stk2_yolda_kaynak_bag b where b.artiran_id = y.id and not b.cozuldu), 0);
    if v_engel is not null then
      raise exception 'Kalem % eşlemesi değiştirilemez: açık yolda bağı var (bağ fişleri: %) — önce bağları çözün ya da bu fişleri geri alın',
        public.stk2_a2_kalem_ad(v_kalem), v_engel using errcode = 'M2113';
    end if;
    perform set_config('stk2.yaz', '1', true);
    update public.stk2_kalem_esleme set gecerli = false, gecersiz_zamani = now() where id = e.id;
  end if;
  v_yeni := public.stk2_a2_esleme_yaz(k, p ->> 'varyant_id', p ->> 'birim_id', case when v_kimlikli then 'kimlik' else 'dogrulama' end, v_donem);
  v_sonuc := jsonb_build_object('esleme_id', v_yeni.id, 'kalem_id', v_kalem, 'degisti', e.id is not null, 'onceki_esleme_id', e.id,
    'kaynak', v_yeni.kaynak, 'ana_miktar', v_yeni.ana_miktar, 'katsayi', v_yeni.katsayi, 'istek', v_istek);
  update public.stk2_istek set sonuc = v_sonuc where istek = v_istek;
  return v_sonuc;
end $$;

-- ───────────────────────────── YOL: alışa bağlama / bağ çözme ─────────────────────────────
-- Yük: {istek, aciklama?, satirlar:[{alis_kalem_id, ihtiyac_id, yon: bagla|coz, girilen_miktar, birim_id?, ana_miktar?, katsayi?}]}
-- Kilit: istek → kapı → kalemler → ihtiyaçlar → ürün → yolda bakiyesi.
create function public.stk2_yolda_yaz(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_onceki jsonb;
  v_donem text;
  v_istek text;
  f public.stk2_fis;
  s jsonb;
  v_i int := 0;
  i public.stk2_ihtiyac;
  e public.stk2_kalem_esleme;
  m record;
  v_kalemler text[] := '{}';
  v_ihtiyaclar text[] := '{}';
  v_anahtar text;
  v_sonuc jsonb;
begin
  v_onceki := public.stk2_a2_istek(p, 'yolda', array['aciklama', 'satirlar']);
  if v_onceki is not null then return v_onceki; end if;
  v_donem := public.stk2_kapi();
  perform public.stk2_yetki(array['stok'], 'mal_kabul');
  if jsonb_typeof(p -> 'satirlar') is distinct from 'array' or jsonb_array_length(p -> 'satirlar') = 0 then
    raise exception 'Fişte en az bir satır olmalı' using errcode = 'M2015';
  end if;
  if jsonb_array_length(p -> 'satirlar') > 500 then raise exception 'Bir fişte en çok 500 satır' using errcode = 'M2015'; end if;
  for s in select value from jsonb_array_elements(p -> 'satirlar') loop
    v_i := v_i + 1;
    if jsonb_typeof(s) <> 'object' then raise exception 'Satır % nesne değil', v_i using errcode = 'M2012'; end if;
    select string_agg(k, ', ') into v_anahtar from jsonb_object_keys(s) k
      where k not in ('alis_kalem_id', 'ihtiyac_id', 'yon', 'girilen_miktar', 'birim_id', 'ana_miktar', 'katsayi');
    if v_anahtar is not null then raise exception 'Satır %: tanınmayan alan % — istek reddedildi', v_i, v_anahtar using errcode = 'M2012'; end if;
    if nullif(s ->> 'alis_kalem_id', '') is null or nullif(s ->> 'ihtiyac_id', '') is null then
      raise exception 'Satır %: alış kalemi ve ihtiyaç zorunlu', v_i using errcode = 'M2012';
    end if;
    if coalesce(s ->> 'yon', '') not in ('bagla', 'coz') then raise exception 'Satır %: yön bagla ya da coz olmalı', v_i using errcode = 'M2017'; end if;
    v_kalemler := v_kalemler || (s ->> 'alis_kalem_id');
    v_ihtiyaclar := v_ihtiyaclar || (s ->> 'ihtiyac_id');
  end loop;

  perform public.stk2_a2_kalem_kilitle(v_kalemler);
  perform public.stk2_a2_ihtiyac_kilitle(v_ihtiyaclar, v_donem);
  perform public.stk2_a2_anahtar_hazirla();
  create temp table if not exists stk2_a2_ysatir (sira int, kalem text, esleme bigint, ihtiyac_id text, varyant_id text, urun_id text,
    yon int, girilen numeric, birim_id text, katsayi numeric, ana numeric) on commit drop;
  truncate pg_temp.stk2_a2_ysatir;
  v_i := 0;
  for s in select value from jsonb_array_elements(p -> 'satirlar') loop
    v_i := v_i + 1;
    e := public.stk2_a2_esleme_al(s ->> 'alis_kalem_id', v_donem);
    select * into i from public.stk2_ihtiyac where id = s ->> 'ihtiyac_id';
    if i.iptal and s ->> 'yon' = 'bagla' then
      raise exception 'Satır %: ihtiyaç iptal edilmiş: %', v_i, public.stk2_a2_ihtiyac_ad(i.id) using errcode = 'M2100';
    end if;
    if i.varyant_id <> e.varyant_id then
      raise exception 'Satır %: alış kalemi % varyantı % iken ihtiyacın varyantı farklı (%)', v_i, e.kalem_id, public.stk2_ad('varyant', e.varyant_id),
        public.stk2_a2_ihtiyac_ad(i.id) using errcode = 'M2105';
    end if;
    insert into pg_temp.stk2_a2_anahtar values ('urun', i.urun_id, null, null), ('yol', i.id, e.kalem_id, i.varyant_id || '|' || i.urun_id);
    insert into pg_temp.stk2_a2_ysatir values (v_i, e.kalem_id, e.id, i.id, i.varyant_id, i.urun_id, case s ->> 'yon' when 'bagla' then 1 else -1 end,
      null, null, null, null);
  end loop;
  perform public.stk2_a2_kilitler(v_donem, true);
  v_i := 0;
  for s in select value from jsonb_array_elements(p -> 'satirlar') loop
    v_i := v_i + 1;
    select * into m from public.stk2_a2_miktar(s, (select urun_id from pg_temp.stk2_a2_ysatir where sira = v_i), 'alis', v_i);
    update pg_temp.stk2_a2_ysatir set girilen = m.girilen, birim_id = m.birim_id, katsayi = m.katsayi, ana = m.ana where sira = v_i;
  end loop;

  v_istek := public.stk2_a2_istek_ac(p, 'yolda');
  f := public.stk2_a2_fis_ac('YOL', v_donem, v_istek, null, null, null, p ->> 'aciklama');
  v_i := 0;
  for m in select * from pg_temp.stk2_a2_ysatir order by (yon > 0), sira loop
    v_i := v_i + 1;
    perform public.stk2_a2_yolda(f.id, v_donem, v_i, m.kalem, m.esleme, m.ihtiyac_id, m.varyant_id, m.urun_id, m.girilen, m.birim_id, m.katsayi,
      m.yon * m.ana);
  end loop;
  perform public.stk2_a2_ihtiyac_denetle(v_ihtiyaclar, v_donem);
  perform public.stk2_a2_kalem_denetle(v_kalemler, v_donem);
  v_sonuc := jsonb_build_object('fis_id', f.id, 'no', f.no, 'tur', 'YOL', 'donem_id', v_donem, 'istek', v_istek);
  update public.stk2_istek set sonuc = v_sonuc where istek = v_istek;
  return v_sonuc;
end $$;

-- ───────────────────────────── TARTIM HESABI (220 §3.5b) ─────────────────────────────
-- Sunucu belgedeki KOPYALARDAN hesaplar: tahmini = (brüt − adet × dara) ÷ birim net (YUVARLANMAZ); sapma = (tahmini − beklenen) ÷ beklenen.
-- İstemcinin gönderdiği beklenen / tahmini (6 basamakta) uyuşmazsa ret (bayat kart).
create function public.stk2_a2_tartim_hesap(p_satir bigint, p_t jsonb, p_sira int) returns public.stk_tartim
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  s public.stk2_kabul_satir;
  t public.stk_tartim;
  v_brut numeric;
begin
  select * into s from public.stk2_kabul_satir where id = p_satir;
  begin
    v_brut := (p_t ->> 'brut_g')::numeric;
  exception when others then
    raise exception 'Tartım brüt ağırlığı sayı değil' using errcode = 'M2121';
  end;
  if v_brut is null or v_brut <= 0 then raise exception 'Tartım brüt ağırlığı (g) sıfırdan büyük olmalı' using errcode = 'M2121'; end if;
  t.kabul_satir_id := s.id;
  t.donem_id := s.donem_id;
  t.sira := p_sira;
  t.brut_g := v_brut;
  t.net_agirlik_g := s.net_agirlik_g;
  t.dara_g := s.dara_g;
  t.ambalaj_adet := s.ambalaj_adet;
  t.toplam_dara_g := s.ambalaj_adet * s.dara_g;
  t.beklenen := s.beklenen;
  t.beklenen_net_g := s.beklenen * s.net_agirlik_g;
  t.tahmini := (v_brut - t.toplam_dara_g) / s.net_agirlik_g;
  t.fark := t.tahmini - s.beklenen;
  t.sapma_yuzde := t.fark / s.beklenen * 100;
  t.sinir_yuzde := s.sapma_sinir_yuzde;
  t.asildi := case when s.sapma_sinir_yuzde is null then null else abs(t.sapma_yuzde) > s.sapma_sinir_yuzde end;
  t.tartan := auth.uid();
  if p_t ? 'beklenen' and round((p_t ->> 'beklenen')::numeric, 6) <> round(t.beklenen, 6) then
    raise exception 'Beklenen miktar uyuşmuyor (ekranda %, sunucuda %) — kart değişmiş olabilir; ekranı yenileyin', p_t ->> 'beklenen',
      trim_scale(t.beklenen) using errcode = 'M2121';
  end if;
  if p_t ? 'tahmini' and round((p_t ->> 'tahmini')::numeric, 6) <> round(t.tahmini, 6) then
    raise exception 'Tahmini miktar uyuşmuyor (ekranda %, sunucuda %) — kart değişmiş olabilir; ekranı yenileyin', p_t ->> 'tahmini',
      trim_scale(round(t.tahmini, 6)) using errcode = 'M2121';
  end if;
  perform set_config('stk2.yaz', '1', true);
  insert into public.stk_tartim (kabul_satir_id, donem_id, sira, brut_g, net_agirlik_g, dara_g, ambalaj_adet, toplam_dara_g, beklenen,
    beklenen_net_g, tahmini, fark, sapma_yuzde, sinir_yuzde, asildi, tartan)
  values (t.kabul_satir_id, t.donem_id, t.sira, t.brut_g, t.net_agirlik_g, t.dara_g, t.ambalaj_adet, t.toplam_dara_g, t.beklenen,
    t.beklenen_net_g, t.tahmini, t.fark, t.sapma_yuzde, t.sinir_yuzde, t.asildi, t.tartan)
  returning * into t;
  return t;
end $$;

-- ───────────────────────────── ALG (kesin kabul satırlarından tek fiş) ─────────────────────────────
-- Kesinleşecek satırlar önce işlem içi geçici listeye eklenir (stk2_a2_kesin_ekle); stk2_a2_alg listeyi okur, her satıra kesin miktarı ve
-- ALG bağını TEK güncellemede yazar (tablo denetimi: kesin ⇔ ALG) ve listeyi boşaltır. Siparişli satırda kalemin açık yolda bağları
-- "en eski bağ önce" karşılanır: aynı fişte yolda − ve tahsis(ihtiyaç, kabul deposu) +. Cari YAZMAZ (S3; mali yarı A4).
-- Kalem kilidi çağıranda alınmış olmalı (kalemin yolda bağları bu kilit altında değişmez).
create function public.stk2_a2_kesin_ekle(p_satir bigint, p_girilen numeric, p_birim text, p_katsayi numeric, p_ana numeric) returns void
language plpgsql volatile security definer set search_path = public, pg_temp as $$
begin
  create temp table if not exists stk2_a2_kesin (id bigint primary key, girilen numeric, birim_id text, katsayi numeric, ana numeric) on commit drop;
  insert into pg_temp.stk2_a2_kesin values (p_satir, p_girilen, p_birim, p_katsayi, p_ana);
end $$;

create function public.stk2_a2_alg(p_donem text, p_istek text, p_kabul text) returns public.stk2_fis
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  k public.stk2_kabul;
  f public.stk2_fis;
  s record;
  y record;
  v_ht int := 0;
  v_tt int := 0;
  v_yt int := 0;
  v_hid bigint;
  v_pay numeric;
  v_al numeric;
  v_ana_birim text;
  v_ihtiyaclar text[];
  v_kalemler text[];
begin
  select * into k from public.stk2_kabul where id = p_kabul;
  select coalesce(array_agg(distinct x.alis_kalem_id), '{}') into v_kalemler
    from public.stk2_kabul_satir x join pg_temp.stk2_a2_kesin g on g.id = x.id where x.alis_kalem_id is not null;
  select coalesce(array_agg(distinct b.ihtiyac_id), '{}') into v_ihtiyaclar from public.stk2_yolda_bakiye b
    where b.donem_id = p_donem and b.miktar > 0 and b.alis_kalem_id = any (v_kalemler);
  perform public.stk2_a2_ihtiyac_kilitle(v_ihtiyaclar, p_donem);
  perform public.stk2_a2_anahtar_hazirla();
  insert into pg_temp.stk2_a2_anahtar values ('depo', k.depo_id, null, null);
  insert into pg_temp.stk2_a2_anahtar select 'urun', x.urun_id, null, null from public.stk2_kabul_satir x join pg_temp.stk2_a2_kesin g on g.id = x.id;
  insert into pg_temp.stk2_a2_anahtar select 'fiz', x.varyant_id, k.depo_id, x.urun_id from public.stk2_kabul_satir x join pg_temp.stk2_a2_kesin g on g.id = x.id;
  insert into pg_temp.stk2_a2_anahtar select 'tah', b.ihtiyac_id, k.depo_id, b.varyant_id || '|' || b.urun_id from public.stk2_yolda_bakiye b
    where b.donem_id = p_donem and b.miktar > 0 and b.alis_kalem_id = any (v_kalemler);
  insert into pg_temp.stk2_a2_anahtar select 'yol', b.ihtiyac_id, b.alis_kalem_id, b.varyant_id || '|' || b.urun_id from public.stk2_yolda_bakiye b
    where b.donem_id = p_donem and b.miktar > 0 and b.alis_kalem_id = any (v_kalemler);
  perform public.stk2_a2_kilitler(p_donem, true);
  f := public.stk2_a2_fis_ac('ALG', p_donem, p_istek, null, k.depo_id, null, 'kabul ' || k.no);
  for s in select x.id, x.alis_kalem_id, x.esleme_id, x.varyant_id, x.urun_id, g.girilen, g.birim_id, g.katsayi, g.ana
           from public.stk2_kabul_satir x join pg_temp.stk2_a2_kesin g on g.id = x.id order by x.satir_no loop
    v_ht := v_ht + 1;
    v_hid := public.stk2_a2_hareket(f.id, p_donem, v_ht, s.varyant_id, s.urun_id, k.depo_id, s.girilen, s.birim_id, s.katsayi, s.ana);
    perform set_config('stk2.yaz', '1', true);
    update public.stk2_kabul_satir set kesin_girilen = s.girilen, kesin_birim_id = s.birim_id, kesin_katsayi = s.katsayi, kesin = s.ana,
      alg_fis_id = f.id, alg_hareket_id = v_hid, durum = 'kesin', guncelleme = now()
      where id = s.id;
    if s.alis_kalem_id is not null then
      v_pay := s.ana;
      for y in select * from public.stk2_yolda_bakiye where donem_id = p_donem and alis_kalem_id = s.alis_kalem_id and miktar > 0
               order by sira, ihtiyac_id loop
        exit when v_pay <= 0;
        v_al := least(y.miktar, v_pay);
        select ana_birim_id into v_ana_birim from public.urun_stok_ayar where urun_id = y.urun_id;
        v_yt := v_yt + 1;
        perform public.stk2_a2_yolda(f.id, p_donem, v_yt, s.alis_kalem_id, s.esleme_id, y.ihtiyac_id, y.varyant_id, y.urun_id, v_al,
          v_ana_birim, 1, -v_al);
        v_tt := v_tt + 1;
        perform public.stk2_a2_tahsis(f.id, p_donem, v_tt, y.ihtiyac_id, y.varyant_id, y.urun_id, k.depo_id, v_al, v_ana_birim, 1, v_al);
        v_pay := v_pay - v_al;
      end loop;
    end if;
  end loop;
  delete from pg_temp.stk2_a2_kesin;
  perform public.stk2_a2_kalem_denetle(v_kalemler, p_donem);
  return f;
end $$;

-- Kabul miktarı (kesin ya da önerilen): {girilen_miktar, birim_id?, ana_miktar?} (alan 'alis') → ana; hassasiyete oturmalı (sessiz yuvarlama yok).
create function public.stk2_a2_kabul_miktar(p_k jsonb, p_urun text, p_sira int, out girilen numeric, out birim_id text, out katsayi numeric,
  out ana numeric)
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_fazla text;
begin
  if p_k is null or jsonb_typeof(p_k) <> 'object' then
    raise exception 'Satır %: kabul miktarı zorunlu ({girilen_miktar, birim_id?})', p_sira using errcode = 'M2123';
  end if;
  select string_agg(x, ', ') into v_fazla from jsonb_object_keys(p_k) x where x not in ('girilen_miktar', 'birim_id', 'ana_miktar');
  if v_fazla is not null then raise exception 'Satır %: kabul miktarında tanınmayan alan %', p_sira, v_fazla using errcode = 'M2012'; end if;
  select m.girilen, m.birim_id, m.katsayi, m.ana into girilen, birim_id, katsayi, ana from public.stk2_a2_miktar(p_k, p_urun, 'alis', p_sira) m;
end $$;

-- ───────────────────────────── MAL KABULÜ ─────────────────────────────
-- Yük: {istek, tur: siparisli|siparissiz, siparis_id?, cari_id, depo_id, aciklama?,
--        satirlar:[{alis_kalem_id?, varyant_id, kaynak: sayim|ambalaj|tartim, kabul?: {girilen_miktar, birim_id?, ana_miktar?},
--                   ambalaj?: {birim_id?, adet}, tartim?: {brut_g, beklenen?, tahmini?}, sayilan? (ana)}]}
-- Satır durumu: tartım sınırı aşıldıysa ve sayılan yoksa "bekliyor" (ALG yok, yolda bağı açık kalır); diğerleri kesin → tek ALG fişi.
-- Fiyat / tutar YOK; cari YAZILMAZ (S3). Siparişli satır kalemin kabul edilmemiş miktarını aşamaz (fazlası ayrı siparişsiz kabul).
create function public.stk2_kabul_yaz(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_onceki jsonb;
  v_donem text;
  v_istek text;
  v_tur text;
  v_depo text;
  k public.stk2_kabul;
  s jsonb;
  v_i int := 0;
  v_urun text;
  v_kalem public.siparis_kalemleri;
  e public.stk2_kalem_esleme;
  v_kalemler text[] := '{}';
  v_anahtar text;
  v_satir public.stk2_kabul_satir;
  m record;
  v_amb_birim text;
  v_amb_adet numeric;
  v_amb_kats numeric;
  v_beklenen numeric;
  t public.stk_tartim;
  v_net numeric;
  v_net_kaynak text;
  v_sinir numeric;
  v_dara numeric;
  v_durum text;
  v_isaret text[];
  v_sayilan numeric;
  v_kesin_var boolean := false;
  f public.stk2_fis;
  v_cikti jsonb := '[]'::jsonb;
  v_sonuc jsonb;
begin
  v_onceki := public.stk2_a2_istek(p, 'kabul', array['tur', 'siparis_id', 'cari_id', 'depo_id', 'aciklama', 'satirlar']);
  if v_onceki is not null then return v_onceki; end if;
  v_donem := public.stk2_kapi();
  perform public.stk2_yetki(array['stok'], 'mal_kabul');
  v_tur := p ->> 'tur';
  if v_tur is null or v_tur not in ('siparisli', 'siparissiz') then
    raise exception 'Kabul türü siparisli ya da siparissiz olmalı: %', coalesce(v_tur, '(boş)') using errcode = 'M2120';
  end if;
  if v_tur = 'siparisli' and nullif(p ->> 'siparis_id', '') is null then raise exception 'Siparişli kabulde sipariş zorunlu' using errcode = 'M2120'; end if;
  if v_tur = 'siparissiz' and p ? 'siparis_id' then raise exception 'Siparişsiz kabulde sipariş verilmez' using errcode = 'M2120'; end if;
  if nullif(p ->> 'cari_id', '') is null or not exists (select 1 from public.cariler where id = p ->> 'cari_id') then
    raise exception 'Tedarikçi (cari) zorunlu ve kayıtlı olmalı: %', coalesce(p ->> 'cari_id', '(boş)') using errcode = 'M2120';
  end if;
  v_depo := nullif(p ->> 'depo_id', '');
  if v_depo is null then raise exception 'Kabul deposu zorunlu' using errcode = 'M2036'; end if;
  if jsonb_typeof(p -> 'satirlar') is distinct from 'array' or jsonb_array_length(p -> 'satirlar') = 0 then
    raise exception 'Kabulde en az bir satır olmalı' using errcode = 'M2015';
  end if;
  if jsonb_array_length(p -> 'satirlar') > 500 then raise exception 'Bir kabulde en çok 500 satır' using errcode = 'M2015'; end if;
  for s in select value from jsonb_array_elements(p -> 'satirlar') loop
    v_i := v_i + 1;
    if jsonb_typeof(s) <> 'object' then raise exception 'Satır % nesne değil', v_i using errcode = 'M2012'; end if;
    select string_agg(x, ', ') into v_anahtar from jsonb_object_keys(s) x
      where x not in ('alis_kalem_id', 'varyant_id', 'kaynak', 'kabul', 'ambalaj', 'tartim', 'sayilan');
    if v_anahtar is not null then raise exception 'Satır %: tanınmayan alan % — istek reddedildi', v_i, v_anahtar using errcode = 'M2012'; end if;
    if v_tur = 'siparisli' and nullif(s ->> 'alis_kalem_id', '') is null then
      raise exception 'Satır %: siparişli kabulde alış kalemi zorunlu (siparişsiz mal ayrı siparişsiz kabulle)', v_i using errcode = 'M2120';
    end if;
    if v_tur = 'siparissiz' and s ? 'alis_kalem_id' then raise exception 'Satır %: siparişsiz kabulde alış kalemi verilmez', v_i using errcode = 'M2120'; end if;
    if v_tur = 'siparisli' then v_kalemler := v_kalemler || (s ->> 'alis_kalem_id'); end if;
  end loop;

  -- Kilit: kalemler → (ALG'de) ihtiyaçlar → depo → ürün → bakiyeler. Depo burada da paylaşımlı kilitlenir (bekleyen satır pasife almayla sıraya girsin).
  perform public.stk2_a2_kalem_kilitle(v_kalemler);
  perform 1 from public.stk_depo where id = v_depo for share;
  if not found then raise exception 'Depo yok: %', v_depo using errcode = 'M2031'; end if;
  if not (select aktif from public.stk_depo where id = v_depo) then
    raise exception 'Pasif depoya kabul yazılamaz: %', public.stk2_ad('depo', v_depo) using errcode = 'M2030';
  end if;
  v_istek := public.stk2_a2_istek_ac(p, 'kabul');
  perform set_config('stk2.yaz', '1', true);
  insert into public.stk2_kabul (no, donem_id, tur, siparis_id, cari_id, depo_id, istek, aciklama, olusturan)
    values ('KBL-' || to_char(now(), 'YYMMDD') || lpad(nextval('public.stk2_kabul_no_seq')::text, 6, '0'), v_donem, v_tur,
      nullif(p ->> 'siparis_id', ''), p ->> 'cari_id', v_depo, v_istek, nullif(p ->> 'aciklama', ''), auth.uid())
    returning * into k;

  v_i := 0;
  for s in select value from jsonb_array_elements(p -> 'satirlar') loop
    v_i := v_i + 1;
    -- Her satırda tüm ara değerler sıfırlanır (önceki satırdan taşınmasın).
    e := null; t := null; m := null;
    v_amb_birim := null; v_amb_adet := null; v_amb_kats := null; v_beklenen := null;
    v_net := null; v_net_kaynak := null; v_sinir := null; v_dara := null;
    select urun_id into v_urun from public.stk_varyant where id = s ->> 'varyant_id';
    if not found then raise exception 'Satır %: varyant yok (%)', v_i, s ->> 'varyant_id' using errcode = 'M2040'; end if;
    if v_tur = 'siparisli' then
      select * into v_kalem from public.siparis_kalemleri where id = s ->> 'alis_kalem_id';
      if not found or v_kalem.siparis_id <> k.siparis_id then
        raise exception 'Satır %: alış kalemi % bu siparişin (%) kalemi değil', v_i, public.stk2_a2_kalem_ad(s ->> 'alis_kalem_id'),
          coalesce((select siparis_no from public.siparisler where id = k.siparis_id), k.siparis_id) using errcode = 'M2110';
      end if;
      e := public.stk2_a2_esleme_al(s ->> 'alis_kalem_id', v_donem);
      if e.varyant_id <> s ->> 'varyant_id' then
        raise exception 'Satır %: alış kalemi % eşlemesi % iken kabul satırı % — kimlik çelişkisi, kayıt yapılmadı', v_i, e.kalem_id,
          public.stk2_ad('varyant', e.varyant_id), public.stk2_ad('varyant', s ->> 'varyant_id') using errcode = 'M2112';
      end if;
    end if;
    perform 1 from public.urun_stok_ayar where urun_id = v_urun for share;
    if not found then raise exception 'Ürünün ana birimi tanımlı değil: %', public.stk2_ad('urun', v_urun) using errcode = 'M2041'; end if;
    if coalesce(s ->> 'kaynak', '') not in ('sayim', 'ambalaj', 'tartim') then
      raise exception 'Satır %: miktar kaynağı sayim / ambalaj / tartim olmalı', v_i using errcode = 'M2120';
    end if;
    if s ->> 'kaynak' in ('ambalaj', 'tartim') and (s -> 'ambalaj') is null then
      raise exception 'Satır %: % kaynağında ambalaj ve adet zorunlu', v_i, s ->> 'kaynak' using errcode = 'M2120';
    end if;
    if s ->> 'kaynak' = 'tartim' and (s -> 'tartim') is null then
      raise exception 'Satır %: tartım kaynağında tartım zorunlu', v_i using errcode = 'M2120';
    end if;
    if s ->> 'kaynak' <> 'tartim' and (s -> 'tartim') is not null then
      raise exception 'Satır %: tartım yalnız tartım kaynağında verilir', v_i using errcode = 'M2120';
    end if;
    -- Ambalaj: adet × katsayı = beklenen (ana).
    if (s -> 'ambalaj') is not null then
      if jsonb_typeof(s -> 'ambalaj') <> 'object' then raise exception 'Satır %: ambalaj nesne olmalı', v_i using errcode = 'M2012'; end if;
      select x.birim_id, x.girilen, x.katsayi, x.ana into v_amb_birim, v_amb_adet, v_amb_kats, v_beklenen
        from public.stk2_a2_miktar(jsonb_build_object('girilen_miktar', s -> 'ambalaj' -> 'adet', 'birim_id', s -> 'ambalaj' -> 'birim_id'),
          v_urun, 'alis', v_i) x;
    end if;
    -- Tartım kart değerleri (kopya olarak satıra girer): birim net ağırlık varyanttan, yoksa üründen; sınır aynı sırayla.
    if (s -> 'tartim') is not null then
      select x.net_agirlik_g, x.sapma_yuzde into v_net, v_sinir from public.stk2_tartim_ayar x where x.varyant_id = s ->> 'varyant_id';
      if v_net is not null then v_net_kaynak := 'varyant'; end if;
      if v_net is null or v_sinir is null then
        select coalesce(v_net, x.net_agirlik_g), coalesce(v_sinir, x.sapma_yuzde), coalesce(v_net_kaynak, case when x.net_agirlik_g is not null then 'urun' end)
          into v_net, v_sinir, v_net_kaynak
          from public.stk2_tartim_ayar x where x.urun_id = v_urun and x.varyant_id is null;
      end if;
      if v_net is null then
        raise exception 'Satır %: % için birim net ağırlık tanımsız — tartım hesabı yapılamaz; kabul sayım ya da ambalaj hesabıyla yapılır', v_i,
          public.stk2_ad('varyant', s ->> 'varyant_id') using errcode = 'M2121';
      end if;
      if v_amb_birim = (select ana_birim_id from public.urun_stok_ayar where urun_id = v_urun) then
        v_dara := 0;
      else
        select dara_g into v_dara from public.stk2_ambalaj_dara where urun_id = v_urun and birim_id = v_amb_birim;
        if v_dara is null then
          raise exception 'Satır %: % ürününde % ambalajının darası tanımsız — tartım hesabı yapılamaz', v_i, public.stk2_ad('urun', v_urun),
            public.stk2_ad('birim', v_amb_birim) using errcode = 'M2121';
        end if;
      end if;
    end if;
    -- Kabul miktarı.
    if s ->> 'kaynak' = 'ambalaj' then
      if (s -> 'kabul') is not null then
        select * into m from public.stk2_a2_kabul_miktar(s -> 'kabul', v_urun, v_i);
        if m.ana <> v_beklenen then
          raise exception 'Satır %: ambalaj hesabında kabul = beklenen (%) olmalı; girilen %', v_i, trim_scale(v_beklenen), trim_scale(m.ana)
            using errcode = 'M2123';
        end if;
      else
        select v_amb_adet as girilen, v_amb_birim as birim_id, v_amb_kats as katsayi, v_beklenen as ana into m;
      end if;
    elsif (s -> 'kabul') is not null then
      select * into m from public.stk2_a2_kabul_miktar(s -> 'kabul', v_urun, v_i);
    elsif s ? 'sayilan' then
      select * into m from public.stk2_a2_kabul_miktar(jsonb_build_object('girilen_miktar', s -> 'sayilan'), v_urun, v_i);
    else
      raise exception 'Satır %: kabul miktarı zorunlu', v_i using errcode = 'M2123';
    end if;
    v_sayilan := null;
    if s ? 'sayilan' then
      begin
        v_sayilan := (s ->> 'sayilan')::numeric;
      exception when others then
        raise exception 'Satır %: sayılan miktar sayı değil', v_i using errcode = 'M2123';
      end;
      if v_sayilan is null or v_sayilan <= 0 or v_sayilan <> m.ana then
        raise exception 'Satır %: sayılan miktar (%) > 0 olmalı ve kabul miktarına (%) eşit olmalı', v_i, coalesce(s ->> 'sayilan', 'yok'),
          trim_scale(m.ana) using errcode = 'M2123';
      end if;
    end if;
    -- Satır TEK eklemede: kopya alanları sonradan değişmez (defter koruması).
    perform set_config('stk2.yaz', '1', true);
    insert into public.stk2_kabul_satir (kabul_id, donem_id, satir_no, alis_kalem_id, esleme_id, varyant_id, urun_id, kaynak,
      ambalaj_birim_id, ambalaj_adet, ambalaj_katsayi, beklenen, net_agirlik_g, net_kaynak, dara_g, sapma_sinir_yuzde,
      onerilen_girilen, onerilen_birim_id, onerilen_katsayi, onerilen, sayilan, sayan, sayim_zamani, durum)
      values (k.id, v_donem, v_i, nullif(s ->> 'alis_kalem_id', ''), e.id, s ->> 'varyant_id', v_urun, s ->> 'kaynak',
        v_amb_birim, v_amb_adet, v_amb_kats, v_beklenen, v_net, v_net_kaynak, v_dara, v_sinir,
        m.girilen, m.birim_id, m.katsayi, m.ana, v_sayilan, case when v_sayilan is not null then auth.uid() end,
        case when v_sayilan is not null then now() end, 'bekliyor')
      returning * into v_satir;
    if (s -> 'tartim') is not null then
      t := public.stk2_a2_tartim_hesap(v_satir.id, s -> 'tartim', 1);
    end if;
    v_durum := 'kesin';
    v_isaret := '{}';
    if coalesce(t.asildi, false) then
      if v_sayilan is not null then
        v_isaret := array['sayimla_dogrulandi'];
      else
        v_durum := 'bekliyor';
      end if;
    end if;
    if t.id is not null and v_durum = 'kesin' then
      update public.stk_tartim set kullanildi = true where id = t.id;
    end if;
    if v_isaret <> '{}' then
      update public.stk2_kabul_satir set isaret = v_isaret where id = v_satir.id;
    end if;
    if v_durum = 'kesin' then
      perform public.stk2_a2_kesin_ekle(v_satir.id, m.girilen, m.birim_id, m.katsayi, m.ana);
      v_kesin_var := true;
    end if;
    v_cikti := v_cikti || jsonb_build_object('satir_id', v_satir.id, 'satir_no', v_i, 'durum', v_durum, 'isaret', to_jsonb(v_isaret),
      'onerilen', m.ana, 'beklenen', v_beklenen, 'tahmini', t.tahmini, 'sapma_yuzde', round(t.sapma_yuzde, 4), 'asildi', t.asildi,
      'sinir_tanimsiz', (t.id is not null and t.sinir_yuzde is null));
  end loop;

  if v_kesin_var then
    f := public.stk2_a2_alg(v_donem, v_istek, k.id);
  end if;
  v_sonuc := jsonb_build_object('kabul_id', k.id, 'no', k.no, 'tur', v_tur, 'donem_id', v_donem, 'istek', v_istek, 'alg_fis_id', f.id,
    'alg_no', f.no, 'satirlar', v_cikti);
  update public.stk2_istek set sonuc = v_sonuc where istek = v_istek;
  return v_sonuc;
end $$;

-- Bekleyen satırı kilitler ve kimlik / durum denetler; kalem kilidi de alınır (ALG yazılacaksa). Kilit: satır → kalem → ihtiyaç → ...
create function public.stk2_a2_bekleyen(p jsonb) returns public.stk2_kabul_satir
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  s public.stk2_kabul_satir;
begin
  select * into s from public.stk2_kabul_satir where id = (p ->> 'satir_id')::bigint for update;
  if not found then raise exception 'Kabul satırı yok: %', p ->> 'satir_id' using errcode = 'M2122'; end if;
  if s.durum <> 'bekliyor' then
    raise exception 'Kabul satırı % bekleyen değil (durum %) — işlem yapılmadı', s.id, s.durum using errcode = 'M2122';
  end if;
  perform public.stk2_a2_kalem_kilitle(array[s.alis_kalem_id]);
  if s.alis_kalem_id is not null then perform public.stk2_a2_esleme_al(s.alis_kalem_id, s.donem_id); end if;
  return s;
end $$;

-- Yeniden tartım (yalnız bekleyen satır). Yük: {istek, satir_id, tartim: {brut_g, beklenen?, tahmini?}, kabul?: {girilen_miktar, birim_id?}}
-- Son tartım sınır içindeyse ve kabul verilmişse kesinleşir (ALG); önceki tartımlar belgede kalır; işaret "yeniden tartıldı".
create function public.stk2_kabul_tartim(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_onceki jsonb;
  v_donem text;
  v_istek text;
  s public.stk2_kabul_satir;
  t public.stk_tartim;
  m record;
  f public.stk2_fis;
  v_durum text := 'bekliyor';
  v_sonuc jsonb;
begin
  v_onceki := public.stk2_a2_istek(p, 'kabul_tartim', array['satir_id', 'tartim', 'kabul']);
  if v_onceki is not null then return v_onceki; end if;
  v_donem := public.stk2_kapi();
  perform public.stk2_yetki(array['stok'], 'mal_kabul');
  s := public.stk2_a2_bekleyen(p);
  if s.net_agirlik_g is null then raise exception 'Kabul satırı % tartımlı değil', s.id using errcode = 'M2122'; end if;
  if (p -> 'tartim') is null then raise exception 'Tartım zorunlu' using errcode = 'M2121'; end if;
  v_istek := public.stk2_a2_istek_ac(p, 'kabul_tartim');
  update public.stk_tartim set kullanildi = false where kabul_satir_id = s.id and kullanildi;
  t := public.stk2_a2_tartim_hesap(s.id, p -> 'tartim', (select max(sira) + 1 from public.stk_tartim where kabul_satir_id = s.id));
  update public.stk2_kabul_satir set isaret = (select array_agg(distinct x) from unnest(isaret || array['yeniden_tartildi']) x), guncelleme = now()
    where id = s.id;
  if not coalesce(t.asildi, false) then
    if (p -> 'kabul') is null then
      raise exception 'Son tartım sınır içinde: kesinleştirmek için kabul miktarı zorunlu (tahmini miktar kendiliğinden yazılmaz)' using errcode = 'M2123';
    end if;
    select * into m from public.stk2_a2_kabul_miktar(p -> 'kabul', s.urun_id, 1);
    if s.kaynak = 'ambalaj' and m.ana <> s.beklenen then
      raise exception 'Ambalaj hesabında kabul = beklenen (%) olmalı; girilen %', trim_scale(s.beklenen), trim_scale(m.ana) using errcode = 'M2123';
    end if;
    update public.stk_tartim set kullanildi = true where id = t.id;
    perform public.stk2_a2_kesin_ekle(s.id, m.girilen, m.birim_id, m.katsayi, m.ana);
    f := public.stk2_a2_alg(v_donem, v_istek, s.kabul_id);
    v_durum := 'kesin';
  end if;
  v_sonuc := jsonb_build_object('satir_id', s.id, 'durum', v_durum, 'tartim_sira', t.sira, 'tahmini', t.tahmini, 'sapma_yuzde', round(t.sapma_yuzde, 4),
    'asildi', t.asildi, 'alg_fis_id', f.id, 'alg_no', f.no, 'istek', v_istek);
  update public.stk2_istek set sonuc = v_sonuc where istek = v_istek;
  return v_sonuc;
end $$;

-- Sayımla doğrulama (yalnız bekleyen satır). Yük: {istek, satir_id, sayilan (ana)}. Kabul = sayılan; işaret kalıcı.
create function public.stk2_kabul_sayim(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_onceki jsonb;
  v_donem text;
  v_istek text;
  s public.stk2_kabul_satir;
  m record;
  f public.stk2_fis;
  v_sonuc jsonb;
begin
  v_onceki := public.stk2_a2_istek(p, 'kabul_sayim', array['satir_id', 'sayilan']);
  if v_onceki is not null then return v_onceki; end if;
  v_donem := public.stk2_kapi();
  perform public.stk2_yetki(array['stok'], 'mal_kabul');
  s := public.stk2_a2_bekleyen(p);
  if (p ->> 'sayilan') is null then raise exception 'Sayılan miktar zorunlu (> 0)' using errcode = 'M2123'; end if;
  select * into m from public.stk2_a2_kabul_miktar(jsonb_build_object('girilen_miktar', p -> 'sayilan'), s.urun_id, 1);
  v_istek := public.stk2_a2_istek_ac(p, 'kabul_sayim');
  update public.stk2_kabul_satir set sayilan = m.ana, sayan = auth.uid(), sayim_zamani = now(),
    isaret = (select array_agg(distinct x) from unnest(isaret || array['sayimla_dogrulandi']) x), guncelleme = now() where id = s.id;
  perform public.stk2_a2_kesin_ekle(s.id, m.girilen, m.birim_id, m.katsayi, m.ana);
  f := public.stk2_a2_alg(v_donem, v_istek, s.kabul_id);
  v_sonuc := jsonb_build_object('satir_id', s.id, 'durum', 'kesin', 'kesin', m.ana, 'alg_fis_id', f.id, 'alg_no', f.no, 'istek', v_istek);
  update public.stk2_istek set sonuc = v_sonuc where istek = v_istek;
  return v_sonuc;
end $$;

-- Sapma onayı (ayrı izin, gerekçe zorunlu). Yük: {istek, satir_id, karar: onay|red, gerekce, kabul?: {girilen_miktar, birim_id?}}.
-- onay: kesin = verilen kabul ya da önerilen (ikisi ayrı saklanır), işaret "sapmalı · onaylı" kalıcı. red: satır reddedildi, stok hareketi yok.
create function public.stk2_kabul_onay(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_onceki jsonb;
  v_donem text;
  v_istek text;
  s public.stk2_kabul_satir;
  m record;
  f public.stk2_fis;
  v_sonuc jsonb;
begin
  v_onceki := public.stk2_a2_istek(p, 'kabul_onay', array['satir_id', 'karar', 'gerekce', 'kabul']);
  if v_onceki is not null then return v_onceki; end if;
  v_donem := public.stk2_kapi();
  perform public.stk2_yetki(array['stok'], 'tartim_sapma_onay');
  if coalesce(p ->> 'karar', '') not in ('onay', 'red') then raise exception 'Karar onay ya da red olmalı' using errcode = 'M2124'; end if;
  if nullif(btrim(coalesce(p ->> 'gerekce', '')), '') is null then
    raise exception 'Sapma kararında gerekçe zorunlu' using errcode = 'M2124';
  end if;
  s := public.stk2_a2_bekleyen(p);
  v_istek := public.stk2_a2_istek_ac(p, 'kabul_onay');
  perform set_config('stk2.yaz', '1', true);
  if p ->> 'karar' = 'red' then
    update public.stk2_kabul_satir set durum = 'reddedildi', onay_karar = 'red', onaylayan = auth.uid(), onay_zamani = now(),
      onay_gerekce = btrim(p ->> 'gerekce'), guncelleme = now() where id = s.id;
    v_sonuc := jsonb_build_object('satir_id', s.id, 'durum', 'reddedildi', 'istek', v_istek);
  else
    if (p -> 'kabul') is not null then
      select * into m from public.stk2_a2_kabul_miktar(p -> 'kabul', s.urun_id, 1);
    elsif s.onerilen is not null then
      select s.onerilen_girilen as girilen, s.onerilen_birim_id as birim_id, s.onerilen_katsayi as katsayi, s.onerilen as ana into m;
    else
      raise exception 'Önerilen kabul miktarı yok: onayda kabul miktarı zorunlu' using errcode = 'M2123';
    end if;
    update public.stk2_kabul_satir set onay_karar = 'onay', onaylayan = auth.uid(), onay_zamani = now(), onay_gerekce = btrim(p ->> 'gerekce'),
      isaret = (select array_agg(distinct x) from unnest(isaret || array['sapmali_onayli']) x), guncelleme = now() where id = s.id;
    update public.stk_tartim set kullanildi = (sira = (select max(sira) from public.stk_tartim where kabul_satir_id = s.id)) where kabul_satir_id = s.id;
    perform public.stk2_a2_kesin_ekle(s.id, m.girilen, m.birim_id, m.katsayi, m.ana);
    f := public.stk2_a2_alg(v_donem, v_istek, s.kabul_id);
    v_sonuc := jsonb_build_object('satir_id', s.id, 'durum', 'kesin', 'onerilen', s.onerilen, 'kesin', m.ana, 'alg_fis_id', f.id, 'alg_no', f.no,
      'istek', v_istek);
  end if;
  update public.stk2_istek set sonuc = v_sonuc where istek = v_istek;
  return v_sonuc;
end $$;

-- ───────────────────────────── TARTIM TANIMLARI (kullanıcı işlevleri) ─────────────────────────────
-- YETKİ (A2 ek düzeltme, 12 Aralık): net ağırlık, sapma sınırı ve dara, tartım kapısının girdileridir. Sınırı genişletmek ya da
-- net / darayı oynatmak, sınırı aşan bir tartımı onaysız kesinleştirmekle aynı sonucu verir; bu yüzden yalnız "stok düzenleme" yetmez,
-- sapma onayı yetkisi (tartim_sapma_onay) de gerekir. İkisi birlikte aranır (kesişim): onaycı tanım düzenleyemez, düzenleyici kapıyı
-- gevşetemez. Tablolara doğrudan yazma uygulama rollerine (anon / authenticated / service_role) kapalı (ERİŞİM bloğu; sınama A2-T10).
-- Her gerçek değişiklik stk2_tartim_gecmis'e aynı işlemde düşer (kim / sunucu zamanı / eski / yeni; sınama A2-T11).
-- Geçmiş satırı (iç işlev): kim + eski / yeni. Oturumlu çağrıda kimlik okunamıyorsa tanım değişikliği de yapılmaz.
create function public.stk2_a2_tartim_gecmis_yaz(p_tanim text, p_urun_id text, p_varyant_id text, p_birim_id text, p_eski jsonb, p_yeni jsonb)
returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_rol text := case when auth.jwt() is null then 'yerel' else coalesce(auth.jwt() ->> 'role', '') end;
begin
  if v_rol not in ('authenticated', 'service_role', 'yerel') then
    raise exception 'Tartım tanımı bu rolle değiştirilemez (%)', v_rol using errcode = '42501';
  end if;
  if v_rol = 'authenticated' and auth.uid() is null then
    raise exception 'Oturum kimliği okunamadı — tartım tanımı değişikliği kaydedilmedi' using errcode = '42501';
  end if;
  insert into public.stk2_tartim_gecmis (tanim, urun_id, varyant_id, birim_id, eski, yeni, degistiren, degistiren_eposta, rol)
    values (p_tanim, p_urun_id, p_varyant_id, p_birim_id, p_eski, p_yeni, auth.uid(), nullif(lower(auth.jwt() ->> 'email'), ''), v_rol);
end $$;

create function public.stk2_tartim_ayar_yaz(p_urun_id text, p_varyant_id text, p_net_agirlik_g numeric, p_sapma_yuzde numeric) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_eski public.stk2_tartim_ayar;
  v_vardi boolean;
begin
  perform public.stk2_yetki(array['stok'], 'duzenleme');
  perform public.stk2_yetki(array['stok'], 'tartim_sapma_onay');
  if not exists (select 1 from public.urunler where id = p_urun_id) then raise exception 'Ürün yok: %', p_urun_id using errcode = 'M2042'; end if;
  if p_varyant_id is not null and not exists (select 1 from public.stk_varyant where id = p_varyant_id and urun_id = p_urun_id) then
    raise exception 'Varyant bu ürüne ait değil: %', public.stk2_ad('varyant', p_varyant_id) using errcode = 'M2040';
  end if;
  -- Aynı tanıma eşzamanlı iki yazma sıraya girer: ikincisi birincinin yazdığını "eski" olarak görür (geçmişte boşluk / çift ilk kayıt yok).
  perform pg_advisory_xact_lock(hashtextextended('stk2:tartim:ayar:' || p_urun_id || ':' || coalesce(p_varyant_id, ''), 0));
  select * into v_eski from public.stk2_tartim_ayar where urun_id = p_urun_id and varyant_id is not distinct from p_varyant_id;
  v_vardi := found;
  if v_vardi and v_eski.net_agirlik_g is not distinct from p_net_agirlik_g and v_eski.sapma_yuzde is not distinct from p_sapma_yuzde then
    return; -- değişiklik yok: tanım da geçmiş de yazılmaz
  end if;
  perform set_config('stk2.tartim_tanim', '1', true);
  if p_varyant_id is null then
    insert into public.stk2_tartim_ayar (urun_id, net_agirlik_g, sapma_yuzde) values (p_urun_id, p_net_agirlik_g, p_sapma_yuzde)
      on conflict (urun_id) where varyant_id is null do update set net_agirlik_g = excluded.net_agirlik_g, sapma_yuzde = excluded.sapma_yuzde,
        guncelleme = now();
  else
    insert into public.stk2_tartim_ayar (urun_id, varyant_id, net_agirlik_g, sapma_yuzde) values (p_urun_id, p_varyant_id, p_net_agirlik_g, p_sapma_yuzde)
      on conflict (varyant_id) where varyant_id is not null do update set net_agirlik_g = excluded.net_agirlik_g,
        sapma_yuzde = excluded.sapma_yuzde, guncelleme = now();
  end if;
  perform public.stk2_a2_tartim_gecmis_yaz('ayar', p_urun_id, p_varyant_id, null,
    case when v_vardi then jsonb_build_object('net_agirlik_g', v_eski.net_agirlik_g, 'sapma_yuzde', v_eski.sapma_yuzde) end,
    jsonb_build_object('net_agirlik_g', p_net_agirlik_g, 'sapma_yuzde', p_sapma_yuzde));
  perform set_config('stk2.tartim_tanim', '', true);
end $$;

create function public.stk2_ambalaj_dara_yaz(p_urun_id text, p_birim_id text, p_dara_g numeric) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_eski numeric;
  v_vardi boolean;
begin
  perform public.stk2_yetki(array['stok'], 'duzenleme');
  perform public.stk2_yetki(array['stok'], 'tartim_sapma_onay');
  if not exists (select 1 from public.urun_birim where urun_id = p_urun_id and birim_id = p_birim_id and aktif) then
    raise exception 'Bu ürün için % birimi (ambalaj) tanımlı değil — dara yalnız ürüne özgü ambalaja yazılır', public.stk2_ad('birim', p_birim_id)
      using errcode = 'M2142';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('stk2:tartim:dara:' || p_urun_id || ':' || p_birim_id, 0));
  select dara_g into v_eski from public.stk2_ambalaj_dara where urun_id = p_urun_id and birim_id = p_birim_id;
  v_vardi := found;
  if v_vardi and v_eski is not distinct from p_dara_g then return; end if;
  perform set_config('stk2.tartim_tanim', '1', true);
  insert into public.stk2_ambalaj_dara (urun_id, birim_id, dara_g) values (p_urun_id, p_birim_id, p_dara_g)
    on conflict (urun_id, birim_id) do update set dara_g = excluded.dara_g, guncelleme = now();
  perform public.stk2_a2_tartim_gecmis_yaz('dara', p_urun_id, null, p_birim_id,
    case when v_vardi then jsonb_build_object('dara_g', v_eski) end, jsonb_build_object('dara_g', p_dara_g));
  perform set_config('stk2.tartim_tanim', '', true);
end $$;

-- Geçmişi okuma: yalnız sapma onayı yetkisiyle (tartım kapısının denetçisi; Yönetici dahil). Kişi kimliği + e-posta döner; ekran
-- yalnız bu yetkiye sahip kullanıcıya gösterir.
create function public.stk2_tartim_gecmis_oku(p_urun_id text)
returns table (id bigint, tanim text, urun_id text, varyant_id text, birim_id text, eski jsonb, yeni jsonb, degistiren uuid,
               degistiren_eposta text, rol text, zaman timestamptz)
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform public.stk2_yetki(array['stok'], 'tartim_sapma_onay');
  return query select g.id, g.tanim, g.urun_id, g.varyant_id, g.birim_id, g.eski, g.yeni, g.degistiren, g.degistiren_eposta, g.rol, g.zaman
    from public.stk2_tartim_gecmis g where g.urun_id = p_urun_id order by g.id desc;
end $$;

-- ───────────────────────────── BELİRSİZ SONUÇ DOĞRULAMASI (A2-E, salt okur) ─────────────────────────────
-- Yanıtı kaybolan bir A2 yazmasının (kabul, yeniden tartım, sayım, onay, eşleme, …) sunucuda işlenip işlenmediğini istek kimliğiyle
-- söyler: işlendiyse işlem türü + saklı sonucun DAR bir özeti, işlenmediyse null. Yazmaz. Fiş / geri alma (A1) A1 görünümlerinden
-- doğrulanır, burada döndürülmez.
-- OKUMA SINIRI (A2-E kapanışı, kullanıcı: "mevcut okuma yetkilerini aşarak başka kullanıcıya kapalı belge veya mali bilgi döndürmesin"):
--   1. Yalnız isteği YAZAN oturum (stk2_istek.kullanici = auth.uid()) sonucu görür. Başka kullanıcı — Yönetici dahil — aynı istek
--      kimliğini bilse de null alır ("bu oturumda böyle bir istek yok"); varlığı da sızmaz. Belirsiz sonuç her zaman aynı cihazın,
--      aynı oturumun sorusudur; başkasının sonucunu doğrulamaya gerek yok. Oturum kimliği okunamayan (uid boş) uygulama çağrısı da null alır.
--   2. Yetki: stok görüntüleme ya da A2 yazma anahtarlarından biri (yazmayı yapan kullanıcı görüntüleme yetkisi taşımayabilir).
--   3. Dönen alanlar BEYAZ LİSTE: belge kimliği / numarası, fiş türü, satır kimliği ve durumu. Miktar, satır dökümü, tahsis / kalem
--      ayrıntısı döndürülmez (onlar kendi görünümlerinden, kendi yetkileriyle okunur). Saklı sonuçta zaten fiyat / tutar / cari / kişi yok
--      (kabul fiyat alanını reddeder, Y5); liste bu güvenceyi sonuca bağlı olmaktan çıkarır.
--   Oturumsuz (tablo sahibi / SQL) çağrı süzülmez: o rol zaten tablonun kendisini okur.
create function public.stk2_istek_sonuc(p_istek text) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  i text;
  v_var boolean := false;
  x public.stk2_istek;
  v_dar jsonb;
begin
  if auth.jwt() is not null and coalesce(auth.jwt() ->> 'role', '') <> 'service_role' then
    foreach i in array array['goruntuleme', 'mal_kabul', 'ayirma', 'devir', 'tartim_sapma_onay'] loop
      if coalesce(public.yetki_var_mi(array['stok'], i), false) then v_var := true; exit; end if;
    end loop;
    if not v_var then
      raise exception 'Bu işlem için yetkiniz yok (gereken: stok görüntüleme ya da bir stok yazma yetkisi)' using errcode = '42501';
    end if;
    select * into x from public.stk2_istek s
      where s.istek = p_istek and s.islem not in ('fis', 'geri_al') and s.kullanici is not null and s.kullanici = auth.uid();
  else
    select * into x from public.stk2_istek s where s.istek = p_istek and s.islem not in ('fis', 'geri_al');
  end if;
  if not found then return null; end if;
  select coalesce(jsonb_object_agg(e.key, e.value), '{}'::jsonb) into v_dar
    from jsonb_each(x.sonuc) e
    where e.key in ('kabul_id', 'no', 'tur', 'fis_id', 'alg_fis_id', 'alg_no', 'satir_id', 'durum', 'esleme_id', 'kalem_id', 'istek');
  return jsonb_build_object('islem', x.islem, 'sonuc', v_dar, 'zaman', x.zaman);
end $$;

-- ───────────────────────────── GERİ ALMA (A1 + A2) ─────────────────────────────
-- A1 stk2_geri_al'ın yerine geçer (geri al dosyası A1 gövdesini aynen geri yazar). A1 fişlerinde davranış aynı; ek olarak tahsis ve
-- yolda satırları, kaynak bağları ve kabul satırı durumu birlikte geri döner. Bir fişin ARTIRAN satırı (fiziksel / tahsis / yolda) sonraki
-- geçerli bir fişi beslemişse ret; ileti engelleyen fişleri numarayla sayar (toplam bakiye yetse bile — 220 §5). Zincirleme geri alma yok.
-- Kilit: istek → kapı → fiş → kabul satırları → kalemler → ihtiyaçlar → depolar → bakiyeler (fiziksel → tahsis → yolda).
create or replace function public.stk2_geri_al(p jsonb) returns jsonb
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
  v_kalemler text[];
  v_ihtiyaclar text[];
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
  -- A2 fişleri kendi izniyle de (silme izninin üstüne).
  if f.tur in ('AYR', 'COZ') or (f.tur = 'TRF' and exists (select 1 from public.stk_tahsis where fis_id = f.id)) then
    perform public.stk2_yetki(array['stok'], 'ayirma');
  elsif f.tur = 'DEV' then
    perform public.stk2_yetki(array['stok'], 'devir');
  elsif f.tur in ('YOL', 'ALG') then
    perform public.stk2_yetki(array['stok'], 'mal_kabul');
  end if;
  v_neden := nullif(p ->> 'neden_id', '');
  if v_neden is not null and not exists (select 1 from public.stk2_neden where id = v_neden and aktif and 'GERI' = any (turler)) then
    raise exception 'Neden geri alma için geçerli değil: %', public.stk2_ad('neden', v_neden) using errcode = 'M2016';
  end if;

  -- A2 kilitleri: kabul satırları → kalemler → ihtiyaçlar (yazma işlevleriyle aynı yön).
  perform 1 from public.stk2_kabul_satir where alg_fis_id = f.id order by id for update;
  -- Kalemler: fişin yolda satırlarından VE kabul satırlarından (siparişli ALG kalemin kabul edilmemiş miktarını değiştirir).
  select coalesce(array_agg(distinct x), '{}') into v_kalemler from (select alis_kalem_id x from public.stk_yolda_bag where fis_id = f.id
    union select alis_kalem_id from public.stk2_kabul_satir where alg_fis_id = f.id and alis_kalem_id is not null) z;
  perform public.stk2_a2_kalem_kilitle(v_kalemler);
  select coalesce(array_agg(distinct x), '{}') into v_ihtiyaclar from (select ihtiyac_id x from public.stk_tahsis where fis_id = f.id
    union select ihtiyac_id from public.stk_yolda_bag where fis_id = f.id) z;
  perform public.stk2_a2_ihtiyac_kilitle(v_ihtiyaclar, v_donem);

  for c in select distinct depo_id from (select depo_id from public.stk2_hareket where fis_id = f.id
             union select depo_id from public.stk_tahsis where fis_id = f.id) z order by depo_id loop
    perform 1 from public.stk_depo where id = c.depo_id for share;
    if not (select aktif from public.stk_depo where id = c.depo_id) then
      raise exception 'Pasif depoyu etkileyen fiş geri alınamaz (%) — önce depoyu aktif edin', (select ad from public.stk_depo where id = c.depo_id)
        using errcode = 'M2073';
    end if;
  end loop;
  perform set_config('stk2.yaz', '1', true);
  insert into public.stk_bakiye (donem_id, varyant_id, depo_id, urun_id)
    select distinct v_donem, varyant_id, depo_id, urun_id from public.stk_tahsis where fis_id = f.id order by 2, 3 on conflict do nothing;
  perform 1 from public.stk_bakiye b where b.donem_id = v_donem
    and ((b.varyant_id, b.depo_id) in (select varyant_id, depo_id from public.stk2_hareket where fis_id = f.id)
      or (b.varyant_id, b.depo_id) in (select varyant_id, depo_id from public.stk_tahsis where fis_id = f.id))
    order by b.varyant_id, b.depo_id for update;
  perform 1 from public.stk2_tahsis_bakiye b where b.donem_id = v_donem
    and (b.ihtiyac_id, b.depo_id) in (select ihtiyac_id, depo_id from public.stk_tahsis where fis_id = f.id)
    order by b.ihtiyac_id, b.depo_id for update;
  perform 1 from public.stk2_yolda_bakiye b where b.donem_id = v_donem
    and (b.ihtiyac_id, b.alis_kalem_id) in (select ihtiyac_id, alis_kalem_id from public.stk_yolda_bag where fis_id = f.id)
    order by b.ihtiyac_id, b.alis_kalem_id for update;

  -- Önce fişin kendi azaltanlarının bağları çözülür (aynı fişte giriş + çıkış olabilir), sonra artıranlarda başka fişten açık bağ aranır.
  update public.stk_kaynak_bag set cozuldu = true, cozulme_zamani = now()
    where not cozuldu and cikis_hareket_id in (select id from public.stk2_hareket where fis_id = f.id and miktar < 0);
  update public.stk2_tahsis_kaynak_bag set cozuldu = true, cozulme_zamani = now()
    where not cozuldu and azaltan_id in (select id from public.stk_tahsis where fis_id = f.id and miktar < 0);
  update public.stk2_yolda_kaynak_bag set cozuldu = true, cozulme_zamani = now()
    where not cozuldu and azaltan_id in (select id from public.stk_yolda_bag where fis_id = f.id and miktar < 0);
  select string_agg(distinct x.no, ', ') into v_bagli
    from public.stk_kaynak_bag k join public.stk2_hareket hc on hc.id = k.cikis_hareket_id join public.stk2_fis x on x.id = hc.fis_id
    where not k.cozuldu and k.giris_hareket_id in (select id from public.stk2_hareket where fis_id = f.id and miktar > 0);
  if v_bagli is not null then
    raise exception 'Fiş % geri alınamaz: girişi şu fişlerde kullanıldı: % — önce onları geri alın', f.no, v_bagli using errcode = 'M2074';
  end if;
  select string_agg(distinct x.no, ', ') into v_bagli
    from public.stk2_tahsis_kaynak_bag k join public.stk_tahsis tc on tc.id = k.azaltan_id join public.stk2_fis x on x.id = tc.fis_id
    where not k.cozuldu and k.artiran_id in (select id from public.stk_tahsis where fis_id = f.id and miktar > 0);
  if v_bagli is not null then
    raise exception 'Fiş % geri alınamaz: ayırdığı (tahsis) miktar şu fişlerde kullanıldı: % — önce onları geri alın (toplam ayrılmış yetse bile)',
      f.no, v_bagli using errcode = 'M2140';
  end if;
  select string_agg(distinct x.no, ', ') into v_bagli
    from public.stk2_yolda_kaynak_bag k join public.stk_yolda_bag yc on yc.id = k.azaltan_id join public.stk2_fis x on x.id = yc.fis_id
    where not k.cozuldu and k.artiran_id in (select id from public.stk_yolda_bag where fis_id = f.id and miktar > 0);
  if v_bagli is not null then
    raise exception 'Fiş % geri alınamaz: yolda bağı şu fişlerde kullanıldı (kabul / bağ çözme): % — önce onları geri alın', f.no, v_bagli
      using errcode = 'M2140';
  end if;

  -- Bakiye sırası (kural 2 ara adımda da tutsun): tahsis artışlarının geri alınması → fiziksel (önce çıkışların geri dönüşü, sonra
  -- girişlerin geri alınması) → tahsis azalışlarının geri alınması → yolda.
  for c in select * from public.stk_tahsis where fis_id = f.id and miktar > 0 order by satir_no loop
    update public.stk2_tahsis_bakiye set miktar = miktar - c.miktar where donem_id = v_donem and ihtiyac_id = c.ihtiyac_id and depo_id = c.depo_id;
  end loop;
  for c in select * from public.stk2_hareket where fis_id = f.id order by (miktar > 0), satir_no loop
    update public.stk_bakiye set miktar = miktar - c.miktar where donem_id = v_donem and varyant_id = c.varyant_id and depo_id = c.depo_id;
  end loop;
  for c in select * from public.stk_tahsis where fis_id = f.id and miktar < 0 order by satir_no loop
    update public.stk2_tahsis_bakiye set miktar = miktar - c.miktar where donem_id = v_donem and ihtiyac_id = c.ihtiyac_id and depo_id = c.depo_id;
  end loop;
  for c in select * from public.stk_yolda_bag where fis_id = f.id order by (miktar < 0), satir_no loop
    update public.stk2_yolda_bakiye set miktar = miktar - c.miktar where donem_id = v_donem and ihtiyac_id = c.ihtiyac_id and alis_kalem_id = c.alis_kalem_id;
  end loop;
  update public.stk2_hareket set iptal = true, iptal_zamani = now() where fis_id = f.id;
  update public.stk_tahsis set iptal = true, iptal_zamani = now() where fis_id = f.id;
  update public.stk_yolda_bag set iptal = true, iptal_zamani = now() where fis_id = f.id;
  update public.stk2_kabul_satir set durum = 'geri_alindi', guncelleme = now() where alg_fis_id = f.id and durum = 'kesin';
  -- Geri alma ihtiyacın / kalemin sınırını aşan bir artış doğurmasın (ör. ÇÖZ'ün geri alınması, ayrılacak serbest kalmamışsa trigger;
  -- ihtiyaç kalanı ve kalem kalanı burada).
  perform public.stk2_a2_ihtiyac_denetle(v_ihtiyaclar, v_donem);
  perform public.stk2_a2_kalem_denetle(v_kalemler, v_donem);

  insert into public.stk2_istek (istek, islem, ozet, sonuc) values (v_istek, 'geri_al', v_ozet, '{}'::jsonb);
  update public.stk2_fis set iptal = true, iptal_zamani = now(), iptal_istek = v_istek, iptal_neden_id = v_neden,
    iptal_aciklama = nullif(p ->> 'aciklama', ''), iptal_eden = auth.uid() where id = f.id;
  v_sonuc := jsonb_build_object('fis_id', f.id, 'no', f.no, 'geri_alindi', true, 'donem_id', v_donem, 'istek', v_istek);
  update public.stk2_istek set sonuc = v_sonuc where istek = v_istek;
  return v_sonuc;
end $$;

-- ───────────────────────────── OKUMA GÖRÜNÜMLERİ (salt okur, mali alansız, kişi adı yok) ─────────────────────────────
-- Açık dönem; kimlik sütunları + gösterim adları. Ekran kendi bakiye hesabını yapmaz.
create view public.stk2_ihtiyac_v as
  select i.id, i.donem_id, i.sahip_tur, i.sahip_id, i.adim_id, i.varyant_id, i.urun_id, u.ad as urun_ad, r.ad as renk_ad, o.ad as olcu_ad,
    i.miktar, coalesce(t.ayrilan, 0) as ayrilan, coalesce(y.yolda, 0) as yolda,
    greatest(i.miktar - coalesce(t.ayrilan, 0) - coalesce(y.yolda, 0), 0) as eksik, i.iptal
  from public.stk2_ihtiyac i
  join public.stk2_ayar a on a.id = 'tekil' and i.donem_id = a.acik_donem
  left join public.stk_varyant v on v.id = i.varyant_id
  left join public.urunler u on u.id = i.urun_id
  left join public.stk_renk r on r.id = v.renk_id
  left join public.stk_olcu o on o.id = v.olcu_id
  left join (select ihtiyac_id, sum(miktar) ayrilan from public.stk2_tahsis_bakiye group by 1) t on t.ihtiyac_id = i.id
  left join (select ihtiyac_id, sum(miktar) yolda from public.stk2_yolda_bakiye group by 1) y on y.ihtiyac_id = i.id;

create view public.stk2_tahsis_v as
  select t.donem_id, t.ihtiyac_id, i.sahip_tur, i.sahip_id, t.varyant_id, t.urun_id, t.depo_id, d.ad as depo_ad, t.miktar as ayrilan
  from public.stk2_tahsis_bakiye t
  join public.stk2_ayar a on a.id = 'tekil' and t.donem_id = a.acik_donem
  join public.stk2_ihtiyac i on i.id = t.ihtiyac_id
  join public.stk_depo d on d.id = t.depo_id
  where t.miktar > 0;

create view public.stk2_yolda_v as
  select y.donem_id, y.ihtiyac_id, i.sahip_tur, i.sahip_id, y.alis_kalem_id, e.siparis_id, y.varyant_id, y.urun_id, y.miktar as yolda, y.sira
  from public.stk2_yolda_bakiye y
  join public.stk2_ayar a on a.id = 'tekil' and y.donem_id = a.acik_donem
  join public.stk2_ihtiyac i on i.id = y.ihtiyac_id
  left join public.stk2_kalem_esleme e on e.kalem_id = y.alis_kalem_id and e.gecerli
  where y.miktar > 0;

-- Depo depo: depoda / ayrılmış / serbest (kural 2'nin görünür hâli).
create view public.stk2_depo_durum_v as
  select b.donem_id, b.varyant_id, b.urun_id, b.depo_id, d.ad as depo_ad, b.miktar as depoda, coalesce(t.ayrilan, 0) as ayrilan,
    b.miktar - coalesce(t.ayrilan, 0) as serbest
  from public.stk_bakiye b
  join public.stk2_ayar a on a.id = 'tekil' and b.donem_id = a.acik_donem
  join public.stk_depo d on d.id = b.depo_id
  left join (select donem_id, varyant_id, depo_id, sum(miktar) ayrilan from public.stk2_tahsis_bakiye group by 1, 2, 3) t
    on t.donem_id = b.donem_id and t.varyant_id = b.varyant_id and t.depo_id = b.depo_id;

-- Kalem eşlemesi + kalan (S-A2-1). bayat: kalem eşlemeden sonra değişti mi (ekran "yeniden eşle" gösterir).
create view public.stk2_kalem_esleme_v as
  select e.id as esleme_id, e.kalem_id, e.siparis_id, e.urun_id, e.varyant_id, e.birim_id, b.ad as birim_ad, e.katsayi, e.kalem_miktar,
    e.ana_miktar, e.d0_karsilanan_ana,
    coalesce((select sum(s.kesin) from public.stk2_kabul_satir s where s.alis_kalem_id = e.kalem_id and s.durum = 'kesin'), 0) as kabul_edilen,
    -- İfadeler satır içi: görünüm kullanıcısının iç işlevlere çalıştırma hakkı yok (iç işlev = stk2_a2_kalem_kalan / _kalem_iz ile aynı).
    (e.ana_miktar - e.d0_karsilanan_ana
      - coalesce((select sum(s2.kesin) from public.stk2_kabul_satir s2 where s2.alis_kalem_id = e.kalem_id and s2.durum = 'kesin'), 0)) as kabul_edilmemis,
    coalesce((select sum(y.miktar) from public.stk2_yolda_bakiye y where y.alis_kalem_id = e.kalem_id), 0) as yolda,
    e.kaynak, e.gecerli, e.olusturma,
    (k.id is null or md5(jsonb_build_array(k.siparis_id, k.urun_id, k.miktar, k.karsilanan, k.birim, k.ek -> 'stk2', k.ek -> 'renkId',
      k.ek -> 'olcuId')::text) <> e.kalem_iz) as bayat
  from public.stk2_kalem_esleme e
  join public.birim b on b.id = e.birim_id
  left join public.siparis_kalemleri k on k.id = e.kalem_id;

create view public.stk2_kabul_v as
  select s.id as satir_id, k.id as kabul_id, k.no as kabul_no, k.tur, k.siparis_id, k.cari_id, k.depo_id, d.ad as depo_ad, k.olusturma,
    s.satir_no, s.alis_kalem_id, s.varyant_id, s.urun_id, s.kaynak, s.ambalaj_birim_id, s.ambalaj_adet, s.ambalaj_katsayi, s.beklenen,
    s.net_agirlik_g, s.net_kaynak, s.dara_g, s.sapma_sinir_yuzde, s.onerilen, s.sayilan, s.kesin, s.durum, s.isaret, s.onay_karar,
    s.onay_zamani, s.onay_gerekce, s.alg_fis_id, f.no as alg_no,
    (select count(*) from public.stk_tartim t where t.kabul_satir_id = s.id) as tartim_sayisi
  from public.stk2_kabul_satir s
  join public.stk2_kabul k on k.id = s.kabul_id
  join public.stk_depo d on d.id = k.depo_id
  left join public.stk2_fis f on f.id = s.alg_fis_id;

create view public.stk2_tartim_v as
  select t.id, t.kabul_satir_id, t.sira, t.brut_g, t.net_agirlik_g, t.dara_g, t.ambalaj_adet, t.toplam_dara_g, t.beklenen, t.beklenen_net_g,
    t.tahmini, t.fark, t.sapma_yuzde, t.sinir_yuzde, t.asildi, t.zaman, t.kullanildi
  from public.stk_tartim t;

-- A2 denetimi (salt okur): her satır bir sınıf; sayi 0 = temiz. Bakiyeler defterden yeniden ölçülür.
create view public.stk2_a2_denetim_v as
  with a as (select acik_donem from public.stk2_ayar where id = 'tekil')
  select 'T1' as kod, 'Σ geçerli tahsis satırı ≠ tahsis bakiyesi' as aciklama, count(*) as sayi
    from (select coalesce(b.donem_id, t.donem_id) d, coalesce(b.miktar, 0) bm, coalesce(t.top, 0) tm
          from public.stk2_tahsis_bakiye b
          full join (select donem_id, ihtiyac_id, depo_id, sum(miktar) top from public.stk_tahsis where not iptal group by 1, 2, 3) t
            on t.donem_id = b.donem_id and t.ihtiyac_id = b.ihtiyac_id and t.depo_id = b.depo_id) x, a
    where x.d = a.acik_donem and x.bm <> x.tm
  union all
  select 'T2', 'Σ geçerli yolda satırı ≠ yolda bakiyesi', count(*)
    from (select coalesce(b.donem_id, t.donem_id) d, coalesce(b.miktar, 0) bm, coalesce(t.top, 0) tm
          from public.stk2_yolda_bakiye b
          full join (select donem_id, ihtiyac_id, alis_kalem_id, sum(miktar) top from public.stk_yolda_bag where not iptal group by 1, 2, 3) t
            on t.donem_id = b.donem_id and t.ihtiyac_id = b.ihtiyac_id and t.alis_kalem_id = b.alis_kalem_id) x, a
    where x.d = a.acik_donem and x.bm <> x.tm
  union all
  select 'T3', 'kural 2: depoda Σ tahsis > depoda', count(*)
    from (select donem_id, varyant_id, depo_id, sum(miktar) ay from public.stk2_tahsis_bakiye group by 1, 2, 3) t
    left join public.stk_bakiye b on b.donem_id = t.donem_id and b.varyant_id = t.varyant_id and b.depo_id = t.depo_id
    where t.ay > coalesce(b.miktar, 0)
  union all
  select 'T4', 'kural 7: ihtiyaç < ayrılan + yolda', count(*) from public.stk2_ihtiyac i
    where i.miktar < coalesce((select sum(miktar) from public.stk2_tahsis_bakiye t where t.ihtiyac_id = i.id), 0)
                    + coalesce((select sum(miktar) from public.stk2_yolda_bakiye y where y.ihtiyac_id = i.id), 0)
  union all
  select 'T5', 'kural 6: kalem yolda > kabul edilmemiş ya da kalan < 0', count(*) from public.stk2_kalem_esleme e
    where e.gecerli and ((e.ana_miktar - e.d0_karsilanan_ana
      - coalesce((select sum(s2.kesin) from public.stk2_kabul_satir s2 where s2.alis_kalem_id = e.kalem_id and s2.durum = 'kesin'), 0)) < 0
      or coalesce((select sum(miktar) from public.stk2_yolda_bakiye y where y.alis_kalem_id = e.kalem_id), 0) > (e.ana_miktar - e.d0_karsilanan_ana
      - coalesce((select sum(s2.kesin) from public.stk2_kabul_satir s2 where s2.alis_kalem_id = e.kalem_id and s2.durum = 'kesin'), 0)))
  union all
  select 'T6', 'azaltan tahsis / yolda satırının açık bağ toplamı ≠ kendi miktarı', count(*) from (
    select t.id from public.stk_tahsis t where t.miktar < 0 and not t.iptal
      and coalesce((select sum(k.miktar) from public.stk2_tahsis_kaynak_bag k where k.azaltan_id = t.id and not k.cozuldu), 0) <> -t.miktar
    union all
    select y.id from public.stk_yolda_bag y where y.miktar < 0 and not y.iptal
      and coalesce((select sum(k.miktar) from public.stk2_yolda_kaynak_bag k where k.azaltan_id = y.id and not k.cozuldu), 0) <> -y.miktar) z
  union all
  select 'T7', 'tahsis / yolda satırı fişiyle iptal uyumsuz ya da iptal satıra açık bağ', count(*) from (
    select t.id from public.stk_tahsis t join public.stk2_fis f on f.id = t.fis_id where t.iptal <> f.iptal
    union all select y.id from public.stk_yolda_bag y join public.stk2_fis f on f.id = y.fis_id where y.iptal <> f.iptal
    union all select k.id from public.stk2_tahsis_kaynak_bag k join public.stk_tahsis x on x.id = k.azaltan_id join public.stk_tahsis g on g.id = k.artiran_id
      where not k.cozuldu and (x.iptal or g.iptal)
    union all select k.id from public.stk2_yolda_kaynak_bag k join public.stk_yolda_bag x on x.id = k.azaltan_id join public.stk_yolda_bag g on g.id = k.artiran_id
      where not k.cozuldu and (x.iptal or g.iptal)) z
  union all
  select 'T8', 'kesin kabul satırı ≠ ALG fiziksel satırı (miktar / varyant / iptal)', count(*) from public.stk2_kabul_satir s
    left join public.stk2_hareket h on h.id = s.alg_hareket_id
    where s.durum in ('kesin', 'geri_alindi') and (h.id is null or h.miktar <> s.kesin or h.varyant_id <> s.varyant_id or h.iptal <> (s.durum = 'geri_alindi'))
  union all
  select 'T9', 'bekleyen / reddedilmiş satıra stok hareketi', count(*) from public.stk2_kabul_satir s
    where s.durum in ('bekliyor', 'reddedildi') and s.alg_fis_id is not null
  union all
  select 'T10', 'AYR / ÇÖZ / DEV / YOL fişinde fiziksel satır', count(*) from public.stk2_hareket h join public.stk2_fis f on f.id = h.fis_id
    where f.tur in ('AYR', 'COZ', 'DEV', 'YOL');

-- ───────────────────────────── ERİŞİM ─────────────────────────────
-- A1 kalıbı: her nesnede ÖNCE üç uygulama rolünden her hak geri alınır, SONRA yalnız gereken verilir. Tablolar oturumlu kullanıcıya
-- yalnız okunur (RLS okuma ilkesi); yazma yalnız aşağıdaki kullanıcı işlevleriyle. İç işlevler (stk2_a2_*, stk2_ihtiyac_ac, tetikleyici
-- işlevleri) hiçbir uygulama rolüne açılmaz. Değiştirilen stk2_geri_al'ın A1 hakları (create or replace) korunur.
do $$
declare
  t text;
  r text;
  roller text[];
begin
  select coalesce(array_agg(rolname order by rolname), '{}') into roller from pg_roles
    where rolname in ('anon', 'authenticated', 'service_role');
  foreach t in array array['stk2_ihtiyac','stk_tahsis','stk2_tahsis_bakiye','stk2_tahsis_kaynak_bag','stk_yolda_bag','stk2_yolda_bakiye',
                           'stk2_yolda_kaynak_bag','stk2_kalem_esleme','stk2_kabul','stk2_kabul_satir','stk_tartim','stk2_tartim_ayar',
                           'stk2_ambalaj_dara','stk2_tartim_gecmis'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public', t);
    foreach r in array roller loop execute format('revoke all on public.%I from %I', t, r); end loop;
    -- Tartım geçmişi oturumlu kullanıcıya da doğrudan AÇILMAZ (okuma stk2_tartim_gecmis_oku ile, yetkiyle).
    if 'authenticated' = any (roller) and t <> 'stk2_tartim_gecmis' then
      execute format('grant select on public.%I to authenticated', t);
      execute format('create policy m2_okuma on public.%I for select to authenticated using (true)', t);
    end if;
  end loop;
  -- A2-E kapanışı: istek defteri (stk2_istek) A1'de oturumlu kullanıcıya doğrudan okunurdu (m1_okuma). A2 ile defter kabul / eşleme /
  -- tahsis sonuçlarını (satır dökümü, miktar, tahsis) da taşıdığından tablo DOĞRUDAN OKUMAYA KAPATILIR; sonuç yalnız stk2_istek_sonuc
  -- ile — yetkiyle, yalnız isteği yazan oturuma, dar alan listesiyle — okunur. İstemci tabloyu hiç doğrudan okumaz. Geri alma A1 hakkını
  -- (select + m1_okuma) aynen geri verir.
  drop policy if exists m1_okuma on public.stk2_istek;
  foreach r in array roller loop execute format('revoke all on public.stk2_istek from %I', r); end loop;
  foreach t in array array['stk2_ihtiyac_v','stk2_tahsis_v','stk2_yolda_v','stk2_depo_durum_v','stk2_kalem_esleme_v','stk2_kabul_v',
                           'stk2_tartim_v','stk2_a2_denetim_v'] loop
    execute format('revoke all on public.%I from public', t);
    foreach r in array roller loop execute format('revoke all on public.%I from %I', t, r); end loop;
    if 'authenticated' = any (roller) then execute format('grant select on public.%I to authenticated', t); end if;
  end loop;
  for t in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and (p.proname like 'stk2_a2%' or p.proname in ('stk2_ihtiyac_ac','stk2_tahsis_yaz',
             'stk2_tahsis_transfer','stk2_kalem_esle','stk2_yolda_yaz','stk2_kabul_yaz','stk2_kabul_tartim','stk2_kabul_sayim','stk2_kabul_onay',
             'stk2_tartim_ayar_yaz','stk2_ambalaj_dara_yaz','stk2_tartim_gecmis_oku','stk2_istek_sonuc')) loop
    execute format('revoke all on function %s from public', t);
    foreach r in array roller loop execute format('revoke all on function %s from %I', t, r); end loop;
  end loop;
  if 'authenticated' = any (roller) then
    for t in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
             where n.nspname = 'public' and p.proname in ('stk2_tahsis_yaz','stk2_tahsis_transfer','stk2_kalem_esle','stk2_yolda_yaz',
               'stk2_kabul_yaz','stk2_kabul_tartim','stk2_kabul_sayim','stk2_kabul_onay','stk2_tartim_ayar_yaz','stk2_ambalaj_dara_yaz',
               'stk2_tartim_gecmis_oku','stk2_istek_sonuc') loop
      execute format('grant execute on function %s to authenticated', t);
    end loop;
  end if;
  foreach t in array array['stk2_kabul_no_seq', 'stk2_yolda_sira_seq', 'stk2_tartim_gecmis_id_seq'] loop
    execute format('revoke all on sequence public.%I from public', t);
    foreach r in array roller loop execute format('revoke all on sequence public.%I from %I', t, r); end loop;
  end loop;
end $$;

commit;
