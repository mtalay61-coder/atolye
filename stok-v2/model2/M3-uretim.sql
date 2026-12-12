-- M3 — YENİ STOK MODELİ A3: ÜRETİM MALZEMESİ (YALNIZ YEREL SINAMA İÇİN; canlıya / deneme projesine KURULMAZ)
-- Dayanak: stok-v2/tasarim/225-A3-KAPSAM.md (2. sürüm, 12 Aralık; kullanıcı kararları K-A3-1..K-A3-5) ve 220 §3.1–3.3, §4, §5, §6, §8;
-- 221 A3 / A3-R ölçütleri.
--
-- NE KURAR
--   Model sürümü kaydı (stk2_uretim) · üretim adımları (stk2_uretim_adim) · iş / atama (stk2_atama) · USTA DEFTERİ (stk2_usta_hareket
--   + bakiye + kaynak bağı) · kullanıcı işlemi kaydı (stk2_uretim_islem: geri almanın birimi) · yedi kullanıcı işlevi:
--   stk2_uretim_baslat ("Üretime başlat": adımlar + ihtiyaç + yalnız AÇIKÇA seçilen depo satırlarıyla AYR), stk2_is_ver ("İşi Ver": atama
--   + UST), stk2_teslim_al ("Teslim Al": teslim adedi + TÜK / fire + yalnız "geldi" denen İAD), stk2_iade_al (İAD), stk2_aktar (AKT),
--   stk2_malzeme_kapat (kalan fire / iade + kalan tahsis için ÇÖZ + hesap kapanışı), stk2_uretim_geri_al (işlem birimiyle geri alma) ·
--   okuma görünümleri · A3 denetimi.
--
-- TEKNİK KARARLAR (225'te açık bırakılan uygulama ayrıntıları; gerekçeleri A3-RAPOR'da)
--   * Model sürümü üretim başına, AYRI tabloda: stk2_uretim satırı olan üretim sürüm 2, olmayan sürüm 1 (stk2_malzeme_modeli). Mevcut
--     `uretim` tablosuna sütun EKLENMEZ (A1 / A2 ilkesi: mevcut tabloların sütunu ve satırı değişmez; yalnız tetikleyici). K-A3-3: yalnız
--     yeni dönemde açılmış, hiç işlem görmemiş üretim sürüm 2'ye alınabilir; eski üretimlerin satırına yazılmaz.
--   * Usta konumu ayrı defterde (stk2_usta_hareket): A1'in fiziksel defteri (stk2_hareket, konum = 'depo') ve A1 denetimi DEĞİŞMEZ.
--     Toplam fiziksel = Σ depo bakiyesi + Σ usta bakiyesi (kural 8). Usta bakiyesi (atama, ihtiyaç) başına: ihtiyaç varyantı belirler,
--     kural 7'nin usta terimi doğrudan ihtiyaca bağlanır.
--   * Bir kullanıcı işlemi = bir istek = en çok bir fiş. Teslim Al'daki iade satırları TÜK fişinin içinde satır türü 'iade' olarak yazılır
--     (220'deki İAD satırı); kapanıştaki ÇÖZ satırları KAP fişinde tahsis azaltan satırlardır. Kurallar satır türünden ölçülür.
--   * Kural 7 sınırı GEÇİŞ denetimi olarak: bir işlem bir ihtiyacın karşılanan toplamını (ayrılan + yolda + ustada + tüketilen + fire)
--     ARTIRIYORSA ve sonuç ihtiyacı aşıyorsa ret (aşırı ayırma yok). Fazla verme (K-A3-2, gerekçeli) ve usta arası aktarım fiziksel
--     gerçeği kaydeder, bu sınıra takılmaz; görünüm "fazla verilen"i ayrı sütunda gösterir. Bunun için A2'nin iki iç işlevi
--     (stk2_a2_ihtiyac_kilitle / _denetle) değiştirilir — geri al dosyası A2 gövdesini aynen geri yazar.
--   * Yetki: yeni anahtarlar `uretim.uretim_baslat` (Üretime başlat) ve `uretim.malzeme_ver` (İşi Ver / Teslim Al / İade / Aktar /
--     Kapat). Ayırma ve çözme satırı varsa ayrıca `stok.ayirma`; geri almada ayrıca `stok.silme`. Mali yetki yok, ücret / tutar yok.
-- A1 / A2 NESNELERİNDE DEĞİŞEN (hepsi geri al dosyasında A2 hâline döner; şema dökümüyle ölçülür)
--   stk2_fis.tur ve stk2_istek.islem denetimleri yeni değerlerle genişler · stk2_a2_ihtiyac_kilitle / _denetle (kural 7 usta terimi) ·
--   stk2_istek_sonuc (A3 işlem türleri için yetki + iki alan: islem_id, uretim_id) · stk2_ihtiyac_v'nin eksik sütunu usta terimini içerir ·
--   stk2_fis'e A3 fişi koruma tetikleyicisi.
-- MEVCUT (CANLIDA OLAN) TABLOLARA EKLENEN: YALNIZ İKİ TETİKLEYİCİ
--   uretim / uretim_atamalari: sürüm 2 üretimin malzeme / ilerleme alanlarını eski yol değiştiremez, atama ekleyemez, satırı silemez (M2201).
--   Sürüm 1 üretimlerde hiçbir şey yapmaz. Satır, sütun, işlev gövdesi değişmez.
-- KURALLAR
--   Dosya tek işlemdir; önkoşul tutmazsa hiçbir şey değişmez. Hata kodları M22xx (A1 M20xx, A2 M21xx).

begin;

-- ÖNKOŞUL: A2 (M2) kurulu ve DEĞİŞMEMİŞ olmalı (stk2 işlev tanımlarının parmak izi), hiçbir A3 nesnesi olmamalı.
do $$
declare
  ad text;
  v_iz text;
begin
  if to_regclass('public.stk_tahsis') is null then
    raise exception 'M3 önkoşulu: A2 (M2-ayirma.sql) kurulu değil — kurulum yapılmadı';
  end if;
  foreach ad in array array['stk2_uretim','stk2_uretim_adim','stk2_atama','stk2_usta_hareket','stk2_usta_bakiye','stk2_usta_kaynak_bag',
                            'stk2_uretim_islem'] loop
    if to_regclass('public.' || ad) is not null then
      raise exception 'M3 önkoşulu: % zaten var — kurulum yapılmadı (önce geri al dosyasını çalıştırın ya da durumu inceleyin)', ad;
    end if;
  end loop;
  select md5(string_agg(pg_get_functiondef(p.oid), chr(10) order by p.oid::regprocedure::text)) into v_iz
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'stk2%';
  if v_iz is distinct from '45454d8e00c4ac6aaea1ad75eb87d886' then
    raise exception 'M3 önkoşulu: A1 + A2 işlevleri beklenen sürümde değil (parmak izi %) — kurulum yapılmadı', v_iz;
  end if;
end $$;

-- ───────────────────────────── A1 DENETİMLERİNİN GENİŞLETİLMESİ ─────────────────────────────
-- Fiş türleri: UST (ustaya teslim), TUK (Teslim Al: tüketim + fire + gelen iade), IAD (iade al), AKT (usta / iş arası aktarım),
-- KAP (malzeme hesabını kapat: kalan fire / iade + kalan tahsisin çözülmesi). "Üretime başlat"ın ayırması olağan AYR fişidir.
alter table public.stk2_fis drop constraint stk2_fis_tur_check;
alter table public.stk2_fis add constraint stk2_fis_tur_check
  check (tur in ('GIR', 'CIK', 'TRF', 'SAY', 'ACL', 'ACD', 'AYR', 'COZ', 'DEV', 'YOL', 'ALG', 'UST', 'TUK', 'IAD', 'AKT', 'KAP'));
alter table public.stk2_istek drop constraint stk2_istek_islem_check;
alter table public.stk2_istek add constraint stk2_istek_islem_check
  check (islem in ('fis', 'geri_al', 'tahsis', 'tahsis_transfer', 'yolda', 'esleme', 'kabul', 'kabul_tartim', 'kabul_sayim', 'kabul_onay',
                   'uretim_baslat', 'is_ver', 'teslim_al', 'iade_al', 'aktar', 'malzeme_kapat', 'uretim_geri_al'));

-- ───────────────────────────── MODEL SÜRÜMÜ, ADIM, ATAMA ─────────────────────────────
-- Satırı olan üretim sürüm 2. Yalnız stk2_uretim_baslat yazar. Silinmez (üretim satırı da silinemez: yabancı anahtar + tetikleyici).
create table public.stk2_uretim (
  uretim_id text primary key references public.uretim (id),
  donem_id text not null references public.stk2_donem (id),
  malzeme_modeli int not null default 2 check (malzeme_modeli = 2),
  durum text not null default 'acik' check (durum in ('acik', 'iptal')),
  malzeme_hesabi text not null default 'acik' check (malzeme_hesabi in ('acik', 'kapali')),
  olusturma timestamptz not null default now(),
  guncelleme timestamptz not null default now()
);

-- Proses adımı kimlikle (proses_id = Tanımlar'daki proses kaydının kimliği; ad yalnız gösterim).
create table public.stk2_uretim_adim (
  id text primary key default ('adm-' || replace(gen_random_uuid()::text, '-', '')),
  donem_id text not null references public.stk2_donem (id),
  uretim_id text not null references public.stk2_uretim (uretim_id),
  sira int not null check (sira > 0),
  proses_id text not null check (btrim(proses_id) <> ''),
  ara_proses_id text,
  malzeme_hesabi text not null default 'acik' check (malzeme_hesabi in ('acik', 'kapali')),
  olusturma timestamptz not null default now(),
  unique (uretim_id, sira)
);

-- İş: adımın bir ustaya verilen parçası. personel_id = cari kimliği (ad yalnız gösterim; ücret / tutar BU TABLODA YOK).
-- Üretim durumu (adet, teslim) ve malzeme hesabı AYRI alanlar (220 §8 "iki ayrı durum").
create table public.stk2_atama (
  id text primary key default ('atm-' || replace(gen_random_uuid()::text, '-', '')),
  donem_id text not null references public.stk2_donem (id),
  uretim_id text not null references public.stk2_uretim (uretim_id),
  adim_id text not null references public.stk2_uretim_adim (id),
  personel_id text not null check (btrim(personel_id) <> ''),
  adet numeric not null check (adet > 0),
  teslim_adet numeric not null default 0 check (teslim_adet >= 0),
  durum text not null default 'verildi' check (durum in ('verildi', 'teslim_alindi', 'iptal')),
  malzeme_hesabi text not null default 'acik' check (malzeme_hesabi in ('acik', 'kapali')),
  olusturma timestamptz not null default now(),
  guncelleme timestamptz not null default now(),
  check (teslim_adet <= adet)
);
create index stk2_atama_adim on public.stk2_atama (adim_id);
create index stk2_atama_uretim on public.stk2_atama (uretim_id);

-- ───────────────────────────── USTA DEFTERİ ─────────────────────────────
-- Fiziksel satır, konum = usta (atama). miktar ana birimde, işaretli. satir_turu:
--   ust (+, kaynak bu işin tahsisi) · ust_fazla (+, kaynak aynı deponun serbesti, gerekçe zorunlu — K-A3-2) · akt_giris (+) ·
--   tuketim (−) · fire (−) · iade (−; karşılığı aynı fişte depo +, hedef ihtiyaçsa tahsis +) · akt_cikis (−).
create table public.stk2_usta_hareket (
  id bigint generated always as identity primary key,
  fis_id text not null references public.stk2_fis (id),
  donem_id text not null references public.stk2_donem (id),
  satir_no int not null check (satir_no > 0),
  atama_id text not null references public.stk2_atama (id),
  ihtiyac_id text not null references public.stk2_ihtiyac (id),
  varyant_id text not null,
  urun_id text not null,
  satir_turu text not null check (satir_turu in ('ust', 'ust_fazla', 'akt_giris', 'tuketim', 'fire', 'iade', 'akt_cikis')),
  kaynak_depo_id text references public.stk_depo (id),
  iade_depo_id text references public.stk_depo (id),
  iade_hedef text check (iade_hedef in ('ihtiyac', 'serbest')),
  fazla_gerekce text,
  girilen_miktar numeric not null check (girilen_miktar > 0),
  girilen_birim_id text not null references public.birim (id),
  katsayi numeric not null check (katsayi > 0),
  miktar numeric not null check (miktar <> 0),
  olusturma timestamptz not null default now(),
  iptal boolean not null default false,
  iptal_zamani timestamptz,
  unique (fis_id, satir_no),
  check (abs(miktar) = girilen_miktar * katsayi),
  check ((satir_turu in ('ust', 'ust_fazla', 'akt_giris')) = (miktar > 0)),
  check ((satir_turu in ('ust', 'ust_fazla')) = (kaynak_depo_id is not null)),
  check ((satir_turu = 'iade') = (iade_depo_id is not null and iade_hedef is not null)),
  check ((satir_turu = 'ust_fazla') = (fazla_gerekce is not null and btrim(fazla_gerekce) <> '')),
  check (iptal = (iptal_zamani is not null))
);
create index stk2_usta_hareket_anahtar on public.stk2_usta_hareket (donem_id, atama_id, ihtiyac_id, id) where not iptal and miktar > 0;
create index stk2_usta_hareket_ihtiyac on public.stk2_usta_hareket (ihtiyac_id);

-- Kilit noktası (atama, ihtiyaç). Eksi olamaz (kural 1).
create table public.stk2_usta_bakiye (
  donem_id text not null references public.stk2_donem (id),
  atama_id text not null references public.stk2_atama (id),
  ihtiyac_id text not null references public.stk2_ihtiyac (id),
  varyant_id text not null,
  urun_id text not null,
  miktar numeric not null default 0 check (miktar >= 0),
  primary key (donem_id, atama_id, ihtiyac_id)
);
create index stk2_usta_bakiye_ihtiyac on public.stk2_usta_bakiye (ihtiyac_id);

create table public.stk2_usta_kaynak_bag (
  id bigint generated always as identity primary key,
  donem_id text not null references public.stk2_donem (id),
  azaltan_id bigint not null references public.stk2_usta_hareket (id),
  artiran_id bigint not null references public.stk2_usta_hareket (id),
  miktar numeric not null check (miktar > 0),
  cozuldu boolean not null default false,
  cozulme_zamani timestamptz,
  check (cozuldu = (cozulme_zamani is not null))
);
create index stk2_usta_kaynak_bag_artiran on public.stk2_usta_kaynak_bag (artiran_id) where not cozuldu;
create index stk2_usta_kaynak_bag_azaltan on public.stk2_usta_kaynak_bag (azaltan_id);

-- Kullanıcı işlemi: geri almanın birimi (bir istek = bir işlem = en çok bir fiş + fiş dışı durum değişiklikleri).
create table public.stk2_uretim_islem (
  id text primary key default ('uis-' || replace(gen_random_uuid()::text, '-', '')),
  donem_id text not null references public.stk2_donem (id),
  istek text not null unique references public.stk2_istek (istek),
  tur text not null check (tur in ('baslat', 'is_ver', 'teslim_al', 'iade_al', 'aktar', 'kapat')),
  uretim_id text not null references public.stk2_uretim (uretim_id),
  atama_id text references public.stk2_atama (id),
  atama_yeni boolean not null default false,
  fis_id text references public.stk2_fis (id),
  adet numeric not null default 0 check (adet >= 0),
  kapanan_atamalar text[] not null default '{}',
  kapanan_adimlar text[] not null default '{}',
  kapanan_uretim boolean not null default false,
  olusturan uuid default auth.uid(),
  olusturma timestamptz not null default now(),
  iptal boolean not null default false,
  iptal_zamani timestamptz,
  iptal_istek text unique references public.stk2_istek (istek),
  check (iptal = (iptal_zamani is not null))
);
create index stk2_uretim_islem_uretim on public.stk2_uretim_islem (uretim_id);
create index stk2_uretim_islem_atama on public.stk2_uretim_islem (atama_id);

-- Defter yazma koruması (A2 tetikleyici işlevi; izinli güncelleme alanları argümanda).
create trigger stk2_a2_defter_koru before insert or update or delete on public.stk2_uretim
  for each row execute function public.stk2_a2_defter_koru('durum,malzeme_hesabi,guncelleme');
create trigger stk2_a2_defter_koru before insert or update or delete on public.stk2_uretim_adim
  for each row execute function public.stk2_a2_defter_koru('malzeme_hesabi');
create trigger stk2_a2_defter_koru before insert or update or delete on public.stk2_atama
  for each row execute function public.stk2_a2_defter_koru('teslim_adet,durum,malzeme_hesabi,guncelleme');
create trigger stk2_a2_defter_koru before insert or update or delete on public.stk2_usta_hareket
  for each row execute function public.stk2_a2_defter_koru('iptal,iptal_zamani');
create trigger stk2_a2_defter_koru before insert or update or delete on public.stk2_usta_bakiye
  for each row execute function public.stk2_a2_defter_koru('miktar');
create trigger stk2_a2_defter_koru before insert or update or delete on public.stk2_usta_kaynak_bag
  for each row execute function public.stk2_a2_defter_koru('cozuldu,cozulme_zamani');
create trigger stk2_a2_defter_koru before insert or update or delete on public.stk2_uretim_islem
  for each row execute function public.stk2_a2_defter_koru('iptal,iptal_zamani,iptal_istek');

-- ───────────────────────────── ESKİ YOL ↔ SÜRÜM 2 (mevcut iki tabloya tetikleyici) ─────────────────────────────
-- Sürüm 2 üretimde eski yol: atama ekleyemez / değiştiremez / silemez; üretim satırının malzeme ve ilerleme alanlarını (ürün, adet,
-- bedenler, aşama, proses ilerlemesi, stoğa ekleme, rezervasyon bağı, ambalaj) değiştiremez; satırı silemez. Not, termin, ad gibi
-- gösterim alanları serbest (Tanımlar'daki ad değişikliği eski tetikleyiciyle üretim satırına yazabilsin). D0'da ve sürüm 1 üretimde
-- hiçbir şey yapmaz. Üretim satırı PAYLAŞIMLI kilitlenir (atama yolunda): "Üretime başlat" aynı satırı ÖZEL kilitleyip eski atama
-- olmadığını doğrular → ikisi birlikte kabul edilemez.
create function public.stk2_a3_eski_uretim_koru() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_donem text;
  v_uretim text;
  v_alan text;
begin
  select acik_donem into v_donem from public.stk2_ayar where id = 'tekil' for share;
  if v_donem is null or v_donem = 'D0' then
    return case when tg_op = 'DELETE' then old else new end;
  end if;
  v_uretim := coalesce(to_jsonb(case when tg_op = 'DELETE' then old else new end) ->> (case when tg_table_name = 'uretim' then 'id' else 'uretim_id' end), '');
  if tg_table_name = 'uretim_atamalari' then
    perform 1 from public.uretim where id = v_uretim for share;
    if tg_op = 'UPDATE' and (to_jsonb(old) ->> 'uretim_id') is distinct from v_uretim then
      perform 1 from public.uretim where id = to_jsonb(old) ->> 'uretim_id' for share;
      if exists (select 1 from public.stk2_uretim where uretim_id = to_jsonb(old) ->> 'uretim_id') then v_uretim := to_jsonb(old) ->> 'uretim_id'; end if;
    end if;
    if exists (select 1 from public.stk2_uretim where uretim_id = v_uretim) then
      raise exception 'Üretim % yeni malzeme modelinde (sürüm 2): eski yoldan atama eklenemez / değiştirilemez / silinemez — işlem İşi Ver / Teslim Al (yeni model) ile yapılır',
        public.stk2_a3_uretim_ad(v_uretim) using errcode = 'M2201';
    end if;
    return case when tg_op = 'DELETE' then old else new end;
  end if;
  if not exists (select 1 from public.stk2_uretim where uretim_id = v_uretim) then
    return case when tg_op = 'DELETE' then old else new end;
  end if;
  if tg_op = 'DELETE' then
    raise exception 'Üretim % yeni malzeme modelinde (sürüm 2): satırı silinemez (malzeme ve ayırma kayıtları sahipsiz kalır)',
      public.stk2_a3_uretim_ad(v_uretim) using errcode = 'M2201';
  end if;
  select string_agg(k, ', ' order by k) into v_alan from unnest(array['id', 'urun_id', 'adet', 'beden_miktarlari', 'asama', 'proses_ilerleme',
    'stoga_eklendi_mi', 'rezervasyon_siparis_id', 'ambalaj']) k where (to_jsonb(new) -> k) is distinct from (to_jsonb(old) -> k);
  if v_alan is not null then
    raise exception 'Üretim % yeni malzeme modelinde (sürüm 2): eski yoldan % değiştirilemez — kayıt yapılmadı', public.stk2_a3_uretim_ad(v_uretim), v_alan
      using errcode = 'M2201';
  end if;
  return new;
end $$;

-- ───────────────────────────── ADLAR (yalnız ileti metni) ─────────────────────────────
create function public.stk2_a3_uretim_ad(p_id text) returns text
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce((select format('«%s» (üretim %s)', coalesce(nullif(u.siparis_no, ''), nullif(u.takip_kodu, ''), u.id), u.id)
    from public.uretim u where u.id = p_id), 'üretim kayıt yok (' || coalesce(p_id, 'boş') || ')')
$$;

create function public.stk2_a3_atama_ad(p_id text) returns text
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce((select format('%s adım %s, iş %s', public.stk2_a3_uretim_ad(a.uretim_id), d.sira, a.id)
    from public.stk2_atama a join public.stk2_uretim_adim d on d.id = a.adim_id where a.id = p_id), 'iş kayıt yok (' || coalesce(p_id, 'boş') || ')')
$$;

create trigger a1_stk2_a3_eski_uretim_koru before update or delete on public.uretim
  for each row execute function public.stk2_a3_eski_uretim_koru();
create trigger a1_stk2_a3_eski_uretim_koru before insert or update or delete on public.uretim_atamalari
  for each row execute function public.stk2_a3_eski_uretim_koru();

-- A3 fişi (UST / TUK / IAD / AKT / KAP) yalnız stk2_uretim_geri_al ile geri alınır: A2'nin stk2_geri_al'ı usta defterini bilmez.
-- İşlem içi bayrak stk2.a3_geri. Ret, başka yolun bütün yazmalarıyla birlikte geri döner (tek işlem).
create function public.stk2_a3_fis_koru() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not old.iptal and new.iptal and old.tur in ('UST', 'TUK', 'IAD', 'AKT', 'KAP')
     and coalesce(current_setting('stk2.a3_geri', true), '') <> '1' then
    raise exception 'Fiş % üretim malzeme fişi: yalnız "üretim işlemini geri al" ile geri alınır (usta defteri birlikte döner) — kayıt yapılmadı', old.no
      using errcode = 'M2230';
  end if;
  return new;
end $$;
create trigger stk2_a3_fis_koru before update on public.stk2_fis
  for each row execute function public.stk2_a3_fis_koru();

-- ───────────────────────────── KURAL 7 (usta terimiyle) ─────────────────────────────
-- Karşılanan toplam = ayrılan + yolda + ustada kalan + tüketilen + fire (220 §4 kural 7'nin köşeli parantezi).
create function public.stk2_a3_ih_toplam(p_ihtiyac text, p_donem text) returns numeric
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce((select sum(miktar) from public.stk2_tahsis_bakiye where donem_id = p_donem and ihtiyac_id = p_ihtiyac), 0)
       + coalesce((select sum(miktar) from public.stk2_yolda_bakiye where donem_id = p_donem and ihtiyac_id = p_ihtiyac), 0)
       + coalesce((select sum(miktar) from public.stk2_usta_bakiye where donem_id = p_donem and ihtiyac_id = p_ihtiyac), 0)
       + coalesce((select -sum(miktar) from public.stk2_usta_hareket where donem_id = p_donem and ihtiyac_id = p_ihtiyac and not iptal
                   and satir_turu in ('tuketim', 'fire')), 0)
$$;

-- A2 iç işlevinin yerine (gövde A2 ile aynı + işlem öncesi toplamın kaydı). Her A2 / A3 yazıcısı ihtiyaçları yazmadan ÖNCE bununla kilitler.
create or replace function public.stk2_a2_ihtiyac_kilitle(p_ids text[], p_donem text) returns void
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
  -- A3: kilit altında işlem ÖNCESİ karşılanan toplam (kural 7 geçiş denetimi için). Aynı işlemde yeniden çağrılırsa güncellenir.
  create temp table if not exists stk2_a3_ih_once (ihtiyac_id text primary key, toplam numeric not null) on commit drop;
  insert into pg_temp.stk2_a3_ih_once (ihtiyac_id, toplam)
    select x.id, public.stk2_a3_ih_toplam(x.id, p_donem) from public.stk2_ihtiyac x where x.id = any (p_ids)
    on conflict (ihtiyac_id) do update set toplam = excluded.toplam;
end $$;

-- A2 iç işlevinin yerine: A2 kuralı (ayrılan + yolda ≤ ihtiyaç) AYNEN + A3 geçiş kuralı: işlem karşılanan toplamı ARTIRDIYSA
-- (AYR, YOL, DEV girişi, ÇÖZ'ün geri alınması …) sonuç ihtiyacı aşamaz ve malzeme hesabı kapalı / iptal üretimin ihtiyacı artamaz.
create or replace function public.stk2_a2_ihtiyac_denetle(p_ids text[], p_donem text) returns void
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  r record;
  v_once numeric;
  v_sonra numeric;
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
  if to_regclass('pg_temp.stk2_a3_ih_once') is null then return; end if;
  for r in
    select i.id, i.miktar, i.sahip_tur, i.sahip_id, i.adim_id from public.stk2_ihtiyac i where i.id = any (p_ids) order by i.id
  loop
    v_sonra := public.stk2_a3_ih_toplam(r.id, p_donem);
    select toplam into v_once from pg_temp.stk2_a3_ih_once where ihtiyac_id = r.id;
    continue when v_once is null or v_sonra <= v_once;
    if r.sahip_tur = 'uretim' and (exists (select 1 from public.stk2_uretim u where u.uretim_id = r.sahip_id and (u.durum = 'iptal' or u.malzeme_hesabi = 'kapali'))
       or exists (select 1 from public.stk2_uretim_adim d where d.id = r.adim_id and d.malzeme_hesabi = 'kapali')) then
      raise exception '% — üretimin / adımın malzeme hesabı kapalı ya da üretim iptal: ayırma / bağ artırılamaz', public.stk2_a2_ihtiyac_ad(r.id)
        using errcode = 'M2241';
    end if;
    if v_sonra > r.miktar then
      raise exception '% için karşılanan toplam (ayrılan + yolda + ustada + tüketilen + fire) % olur, ihtiyaç % — aşırı ayırma / bağ yapılmaz (kural 7)',
        public.stk2_a2_ihtiyac_ad(r.id), trim_scale(v_sonra), trim_scale(r.miktar) using errcode = 'M2203';
    end if;
  end loop;
end $$;

-- ───────────────────────────── ORTAK YARDIMCILAR (iç) ─────────────────────────────
-- Anahtar tablosu: tur 'depo' (a), 'urun' (a), 'fiz' (a varyant, b depo, c ürün), 'ust' (a atama, b ihtiyaç, c varyant|ürün),
-- 'tah' (a ihtiyaç, b depo, c varyant|ürün). Satır tablosu: yazılacak her defter satırı (işaretli ana miktar).
create function public.stk2_a3_hazirla() returns void
language plpgsql volatile security definer set search_path = public, pg_temp as $$
begin
  create temp table if not exists stk2_a3_anahtar (tur text, a text, b text, c text) on commit drop;
  truncate pg_temp.stk2_a3_anahtar;
  create temp table if not exists stk2_a3_satir (sira int, defter text, ihtiyac_id text, atama_id text, varyant_id text, urun_id text,
    depo_id text, satir_turu text, kaynak_depo_id text, iade_depo_id text, iade_hedef text, gerekce text, girilen numeric, birim_id text,
    katsayi numeric, ana numeric) on commit drop;
  truncate pg_temp.stk2_a3_satir;
end $$;

-- Kilit sırası (220 §6): depo (paylaşımlı, aktif) → ürün ayarı (paylaşımlı) → depo bakiyesi → usta bakiyesi → tahsis bakiyesi; her biri
-- kimlik sırasıyla. Üretim / adım / atama / ihtiyaç kilitleri çağıranda bundan ÖNCE alınmıştır.
create function public.stk2_a3_kilitler(p_donem text) returns void
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  r record;
begin
  for r in select distinct n.a from pg_temp.stk2_a3_anahtar n where n.tur = 'depo' order by n.a loop
    perform 1 from public.stk_depo where id = r.a for share;
    if not found then raise exception 'Depo yok: %', r.a using errcode = 'M2031'; end if;
    if not (select aktif from public.stk_depo where id = r.a) then
      raise exception 'Pasif depoya yazılamaz: %', public.stk2_ad('depo', r.a) using errcode = 'M2030';
    end if;
  end loop;
  for r in select distinct n.a from pg_temp.stk2_a3_anahtar n where n.tur = 'urun' order by n.a loop
    perform 1 from public.urun_stok_ayar where urun_id = r.a for share;
    if not found then raise exception 'Ürünün ana birimi tanımlı değil: %', public.stk2_ad('urun', r.a) using errcode = 'M2041'; end if;
  end loop;
  perform set_config('stk2.yaz', '1', true);
  insert into public.stk_bakiye (donem_id, varyant_id, depo_id, urun_id)
    select distinct p_donem, n.a, n.b, n.c from pg_temp.stk2_a3_anahtar n where n.tur = 'fiz' order by 2, 3 on conflict do nothing;
  perform 1 from public.stk_bakiye x where x.donem_id = p_donem
    and (x.varyant_id, x.depo_id) in (select n.a, n.b from pg_temp.stk2_a3_anahtar n where n.tur = 'fiz')
    order by x.varyant_id, x.depo_id for update;
  -- Usta bakiyesi: var olan atamalar için açılır + kilitlenir (yeni atamanın satırı yazıcıda açılır; başka işlem göremez).
  insert into public.stk2_usta_bakiye (donem_id, atama_id, ihtiyac_id, varyant_id, urun_id)
    select distinct p_donem, n.a, n.b, split_part(n.c, '|', 1), split_part(n.c, '|', 2) from pg_temp.stk2_a3_anahtar n
    where n.tur = 'ust' and exists (select 1 from public.stk2_atama x where x.id = n.a) order by 2, 3 on conflict do nothing;
  perform 1 from public.stk2_usta_bakiye x where x.donem_id = p_donem
    and (x.atama_id, x.ihtiyac_id) in (select n.a, n.b from pg_temp.stk2_a3_anahtar n where n.tur = 'ust')
    order by x.atama_id, x.ihtiyac_id for update;
  insert into public.stk2_tahsis_bakiye (donem_id, ihtiyac_id, depo_id, varyant_id, urun_id)
    select distinct p_donem, n.a, n.b, split_part(n.c, '|', 1), split_part(n.c, '|', 2) from pg_temp.stk2_a3_anahtar n where n.tur = 'tah' order by 2, 3
    on conflict do nothing;
  perform 1 from public.stk2_tahsis_bakiye x where x.donem_id = p_donem
    and (x.ihtiyac_id, x.depo_id) in (select n.a, n.b from pg_temp.stk2_a3_anahtar n where n.tur = 'tah')
    order by x.ihtiyac_id, x.depo_id for update;
end $$;

-- Usta satırı yazar (bakiye satırı yoksa açar). Azaltanda bakiye denetimi + usta kaynak bağı (aynı atama + ihtiyaç, en eski açık artıran önce).
create function public.stk2_a3_usta(p_fis text, p_donem text, p_satir int, p_atama text, p_ihtiyac text, p_varyant text, p_urun text,
  p_tur text, p_kaynak text, p_iade_depo text, p_iade_hedef text, p_gerekce text, p_girilen numeric, p_birim text, p_katsayi numeric, p_ana numeric)
  returns bigint
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  s record;
  v_id bigint;
  v_bak numeric;
  v_kalan numeric;
  v_al numeric;
  g record;
begin
  select p_atama as atama_id, p_ihtiyac as ihtiyac_id, p_varyant as varyant_id, p_urun as urun_id, p_tur as satir_turu, p_kaynak as kaynak_depo_id,
    p_iade_depo as iade_depo_id, p_iade_hedef as iade_hedef, p_gerekce as gerekce, p_girilen as girilen, p_birim as birim_id, p_katsayi as katsayi,
    p_ana as ana into s;
  insert into public.stk2_usta_bakiye (donem_id, atama_id, ihtiyac_id, varyant_id, urun_id)
    values (p_donem, s.atama_id, s.ihtiyac_id, s.varyant_id, s.urun_id) on conflict do nothing;
  insert into public.stk2_usta_hareket (fis_id, donem_id, satir_no, atama_id, ihtiyac_id, varyant_id, urun_id, satir_turu, kaynak_depo_id,
    iade_depo_id, iade_hedef, fazla_gerekce, girilen_miktar, girilen_birim_id, katsayi, miktar)
  values (p_fis, p_donem, p_satir, s.atama_id, s.ihtiyac_id, s.varyant_id, s.urun_id, s.satir_turu, s.kaynak_depo_id, s.iade_depo_id,
    s.iade_hedef, nullif(btrim(coalesce(s.gerekce, '')), ''), s.girilen, s.birim_id, s.katsayi, s.ana)
  returning id into v_id;
  if s.ana < 0 then
    select miktar into v_bak from public.stk2_usta_bakiye where donem_id = p_donem and atama_id = s.atama_id and ihtiyac_id = s.ihtiyac_id;
    if coalesce(v_bak, 0) < -s.ana then
      raise exception '% ustasında % için yeterli malzeme yok (ustada %, gereken %)', public.stk2_a3_atama_ad(s.atama_id),
        public.stk2_a2_ihtiyac_ad(s.ihtiyac_id), trim_scale(coalesce(v_bak, 0)), trim_scale(-s.ana) using errcode = 'M2220';
    end if;
  end if;
  update public.stk2_usta_bakiye set miktar = miktar + s.ana where donem_id = p_donem and atama_id = s.atama_id and ihtiyac_id = s.ihtiyac_id;
  if s.ana < 0 then
    v_kalan := -s.ana;
    for g in
      select x.id, x.miktar - coalesce((select sum(k.miktar) from public.stk2_usta_kaynak_bag k where k.artiran_id = x.id and not k.cozuldu), 0) as acik
        from public.stk2_usta_hareket x
        where x.donem_id = p_donem and x.atama_id = s.atama_id and x.ihtiyac_id = s.ihtiyac_id and x.miktar > 0 and not x.iptal
        order by x.id
    loop
      exit when v_kalan <= 0;
      continue when g.acik <= 0;
      v_al := least(g.acik, v_kalan);
      insert into public.stk2_usta_kaynak_bag (donem_id, azaltan_id, artiran_id, miktar) values (p_donem, v_id, g.id, v_al);
      v_kalan := v_kalan - v_al;
    end loop;
    if v_kalan <> 0 then
      raise exception 'İç tutarsızlık: usta bakiyesi yeterli göründü ama açık artıran satır yetmedi — denetim çalıştırın' using errcode = 'M2061';
    end if;
  end if;
  return v_id;
end $$;

-- Fiş yazar: satır tablosundaki her satırı kendi defterine, kural 2'yi ara adımda da koruyan sırayla: tahsis azaltan → depo azaltan →
-- usta azaltan → usta artıran → depo artıran → tahsis artıran. Kilitler çağıranca alınmıştır.
create function public.stk2_a3_fis_yaz(p_tur text, p_donem text, p_istek text, p_aciklama text) returns public.stk2_fis
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  f public.stk2_fis;
  s record;
  v_h int := 0;
  v_t int := 0;
  v_u int := 0;
begin
  f := public.stk2_a2_fis_ac(p_tur, p_donem, p_istek, null, null, null, p_aciklama);
  for s in select * from pg_temp.stk2_a3_satir
           order by case when defter = 'tah' and ana < 0 then 1 when defter = 'fiz' and ana < 0 then 2 when defter = 'ust' and ana < 0 then 3
                         when defter = 'ust' then 4 when defter = 'fiz' then 5 else 6 end, sira loop
    if s.defter = 'tah' then
      v_t := v_t + 1;
      perform public.stk2_a2_tahsis(f.id, p_donem, v_t, s.ihtiyac_id, s.varyant_id, s.urun_id, s.depo_id, s.girilen, s.birim_id, s.katsayi, s.ana);
    elsif s.defter = 'fiz' then
      v_h := v_h + 1;
      perform public.stk2_a2_hareket(f.id, p_donem, v_h, s.varyant_id, s.urun_id, s.depo_id, s.girilen, s.birim_id, s.katsayi, s.ana);
    else
      v_u := v_u + 1;
      perform public.stk2_a3_usta(f.id, p_donem, v_u, s.atama_id, s.ihtiyac_id, s.varyant_id, s.urun_id, s.satir_turu, s.kaynak_depo_id,
        s.iade_depo_id, s.iade_hedef, s.gerekce, s.girilen, s.birim_id, s.katsayi, s.ana);
    end if;
  end loop;
  return f;
end $$;

-- Üretim (sürüm 2) satırını kilitler ve doğrular. Sürüm 1 ise ret (yeni işlevler eski üretimi değiştirmez — K-A3-3).
create function public.stk2_a3_uretim_kilitle(p_uretim text) returns public.stk2_uretim
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  u public.stk2_uretim;
begin
  select * into u from public.stk2_uretim where uretim_id = p_uretim for update;
  if not found then
    if exists (select 1 from public.uretim where id = p_uretim) then
      raise exception 'Üretim % eski malzeme modelinde (sürüm 1): yeni üretim işlemleriyle değiştirilemez — eski üretimler eski yolda kalır',
        public.stk2_a3_uretim_ad(p_uretim) using errcode = 'M2202';
    end if;
    raise exception 'Üretim bulunamadı: %', coalesce(p_uretim, '(boş)') using errcode = 'M2202';
  end if;
  if u.durum = 'iptal' then
    raise exception 'Üretim % iptal edilmiş (başlatma geri alındı) — işlem yapılamaz', public.stk2_a3_uretim_ad(p_uretim) using errcode = 'M2202';
  end if;
  return u;
end $$;

-- Satır yapısı denetimi (tanınmayan alan reddi).
create function public.stk2_a3_alanlar(s jsonb, p_sira int, p_izinli text[]) returns void
language plpgsql immutable security definer set search_path = public, pg_temp as $$
declare
  v text;
begin
  if jsonb_typeof(s) is distinct from 'object' then raise exception 'Satır % nesne değil', p_sira using errcode = 'M2012'; end if;
  select string_agg(k, ', ') into v from jsonb_object_keys(s) k where not (k = any (p_izinli));
  if v is not null then raise exception 'Satır %: tanınmayan alan % — istek reddedildi', p_sira, v using errcode = 'M2012'; end if;
end $$;

-- Dizi alanı: yoksa boş dizi; dizi değilse ret; en çok 500.
create function public.stk2_a3_dizi(p jsonb, p_alan text, p_zorunlu boolean) returns jsonb
language plpgsql immutable security definer set search_path = public, pg_temp as $$
begin
  if not p ? p_alan or p -> p_alan = 'null'::jsonb then
    if p_zorunlu then raise exception '% zorunlu (en az bir satır)', p_alan using errcode = 'M2015'; end if;
    return '[]'::jsonb;
  end if;
  if jsonb_typeof(p -> p_alan) <> 'array' then raise exception '% dizi olmalı', p_alan using errcode = 'M2012'; end if;
  if p_zorunlu and jsonb_array_length(p -> p_alan) = 0 then raise exception '% zorunlu (en az bir satır)', p_alan using errcode = 'M2015'; end if;
  if jsonb_array_length(p -> p_alan) > 500 then raise exception 'Bir işlemde en çok 500 satır (%)', p_alan using errcode = 'M2015'; end if;
  return p -> p_alan;
end $$;

-- Atamayı (ve sürüm 2 üretimini) kilitler; durumu doğrular.
create function public.stk2_a3_atama_al(p_atama text, p_malzeme boolean) returns public.stk2_atama
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  a public.stk2_atama;
begin
  select * into a from public.stk2_atama where id = p_atama for update;
  if not found then raise exception 'İş (atama) bulunamadı: %', coalesce(p_atama, '(boş)') using errcode = 'M2207'; end if;
  if a.durum = 'iptal' then raise exception '% geri alınmış (iptal) — işlem yapılamaz', public.stk2_a3_atama_ad(a.id) using errcode = 'M2207'; end if;
  if p_malzeme and a.malzeme_hesabi = 'kapali' then
    raise exception '% malzeme hesabı kapalı — malzeme işlemi yapılamaz (önce kapanışı geri alın)', public.stk2_a3_atama_ad(a.id) using errcode = 'M2240';
  end if;
  return a;
end $$;

-- ───────────────────────────── 1. ÜRETİME BAŞLAT ─────────────────────────────
-- Yük: {istek, uretim_id, aciklama?,
--        adimlar:[{sira, proses_id, ara_proses_id?}],
--        ihtiyaclar:[{adim_sira, varyant_id, girilen_miktar, birim_id?, ana_miktar?, katsayi?}],
--        ayirma?:[{ihtiyac_sira (ihtiyaclar dizisinde 1'den başlayan yer), depo_id, girilen_miktar, birim_id?, ana_miktar?, katsayi?}]}
-- K-A3-1: AYR yalnız ayirma dizisinde AÇIKÇA adı geçen (depo, miktar) satırlarıyla yazılır; sunucu varsayılan depoyu ya da başka depoyu
-- KENDİLİĞİNDEN kullanmaz, eksik kalan eksik görünür. Öneri ekranı stk2_ayirma_oneri_v'yi okur. Seçilen deponun serbesti yetmezse ret
-- (A2 iletisi gibi diğer depoları yalnız gösterir).
-- Yeni üretim koşulu (K-A3-3): üretim satırı açık dönemde açılmış, hiç işlem görmemiş (aşama Planlandı, proses ilerlemesi boş, stoğa
-- eklenmemiş, eski ataması yok) ve rezervasyon bağı BOŞ (A3-R: sürüm 2'de bağ yalnız tahsisle kurulur).
create function public.stk2_uretim_baslat(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_onceki jsonb;
  v_donem text;
  v_uretim text;
  u record;
  v_neden text[] := '{}';
  v_adimlar jsonb;
  v_ihtiyaclar jsonb;
  v_ayirma jsonb;
  s jsonb;
  v_i int := 0;
  v_varyant record;
  v_prosesler jsonb;
  v_adim_id text;
  v_adim jsonb := '{}'::jsonb;
  m record;
  v_ih_ids text[] := '{}';
  v_ih_liste jsonb := '[]'::jsonb;
  v_ih text;
  v_ih_urun text[] := '{}';
  v_ih_varyant text[] := '{}';
  v_depoda numeric;
  v_ayrilan numeric;
  v_diger text;
  c record;
  v_istek text;
  f public.stk2_fis;
  v_islem text;
  v_sonuc jsonb;
begin
  v_onceki := public.stk2_a2_istek(p, 'uretim_baslat', array['uretim_id', 'adimlar', 'ihtiyaclar', 'ayirma', 'aciklama']);
  if v_onceki is not null then return v_onceki; end if;
  v_donem := public.stk2_kapi();
  perform public.stk2_yetki(array['uretim'], 'uretim_baslat');
  v_uretim := nullif(btrim(coalesce(p ->> 'uretim_id', '')), '');
  v_adimlar := public.stk2_a3_dizi(p, 'adimlar', true);
  v_ihtiyaclar := public.stk2_a3_dizi(p, 'ihtiyaclar', true);
  v_ayirma := public.stk2_a3_dizi(p, 'ayirma', false);
  if jsonb_array_length(v_ayirma) > 0 then perform public.stk2_yetki(array['stok'], 'ayirma'); end if;

  -- Kilit: üretim satırı (ÖZEL) — eski yolun atama yazması (paylaşımlı) ile sıraya girer.
  select * into u from public.uretim where id = v_uretim for update;
  if not found then raise exception 'Üretim bulunamadı: %', coalesce(v_uretim, '(boş)') using errcode = 'M2202'; end if;
  if exists (select 1 from public.stk2_uretim where uretim_id = v_uretim) then
    raise exception 'Üretim % zaten yeni malzeme modelinde başlatılmış — ikinci başlatma yapılmaz', public.stk2_a3_uretim_ad(v_uretim) using errcode = 'M2204';
  end if;
  if u.olusturma is null or u.olusturma < (select baslangic from public.stk2_donem where id = v_donem) then
    v_neden := v_neden || format('açık dönemden (%s) önce açılmış', v_donem);
  end if;
  if coalesce(u.asama, '') <> 'Planlandı' then v_neden := v_neden || format('aşama «%s»', coalesce(u.asama, 'boş')); end if;
  if coalesce(u.proses_ilerleme, '[]'::jsonb) not in ('[]'::jsonb, 'null'::jsonb) then v_neden := v_neden || 'proses ilerlemesi var'::text; end if;
  if coalesce(u.stoga_eklendi_mi, false) then v_neden := v_neden || 'stoğa eklenmiş'::text; end if;
  if nullif(u.rezervasyon_siparis_id, '') is not null then
    v_neden := v_neden || 'eski rezervasyon bağı var (yeni modelde ayırma tahsisle yapılır; eski bağ eski yolda kalır)'::text;
  end if;
  if exists (select 1 from public.uretim_atamalari where uretim_id = v_uretim) then v_neden := v_neden || 'eski ataması var'::text; end if;
  if cardinality(v_neden) > 0 then
    raise exception 'Üretim % yeni modelde başlatılamaz (yalnız yeni açılmış, işlem görmemiş üretim): % — eski üretim eski yolda kalır',
      public.stk2_a3_uretim_ad(v_uretim), array_to_string(v_neden, '; ') using errcode = 'M2204';
  end if;

  -- Adımlar: sıra tekil; proses Tanımlar'daki kimlik.
  select coalesce(veri -> 'prosesler', '[]'::jsonb) into v_prosesler from public.tanimlar where id = 'tekil';
  for s in select value from jsonb_array_elements(v_adimlar) loop
    v_i := v_i + 1;
    perform public.stk2_a3_alanlar(s, v_i, array['sira', 'proses_id', 'ara_proses_id']);
    if jsonb_typeof(s -> 'sira') is distinct from 'number' or (s ->> 'sira')::numeric <= 0 or (s ->> 'sira')::numeric <> floor((s ->> 'sira')::numeric) then
      raise exception 'Adım %: sıra pozitif tam sayı olmalı', v_i using errcode = 'M2205';
    end if;
    if v_adim ? (s ->> 'sira') then raise exception 'Adım sırası tekrar ediyor: %', s ->> 'sira' using errcode = 'M2205'; end if;
    if not exists (select 1 from jsonb_array_elements(coalesce(v_prosesler, '[]'::jsonb)) x where x ->> 'id' = s ->> 'proses_id') then
      raise exception 'Adım %: proses Tanımlar''da yok (kimlik %) — adla eşleme yapılmaz', s ->> 'sira', coalesce(s ->> 'proses_id', '(boş)')
        using errcode = 'M2205';
    end if;
    if nullif(s ->> 'ara_proses_id', '') is not null
       and not exists (select 1 from jsonb_array_elements(coalesce(v_prosesler, '[]'::jsonb)) x where x ->> 'id' = s ->> 'ara_proses_id') then
      raise exception 'Adım %: ara proses Tanımlar''da yok (kimlik %)', s ->> 'sira', s ->> 'ara_proses_id' using errcode = 'M2205';
    end if;
    v_adim := v_adim || jsonb_build_object(s ->> 'sira', 'x');
  end loop;
  -- İhtiyaçlar: (adım, varyant) tekil.
  v_i := 0;
  for s in select value from jsonb_array_elements(v_ihtiyaclar) loop
    v_i := v_i + 1;
    perform public.stk2_a3_alanlar(s, v_i, array['adim_sira', 'varyant_id', 'girilen_miktar', 'birim_id', 'ana_miktar', 'katsayi']);
    if not v_adim ? (s ->> 'adim_sira') then raise exception 'İhtiyaç %: adım sırası % yükte yok', v_i, coalesce(s ->> 'adim_sira', '(boş)') using errcode = 'M2205'; end if;
    select * into v_varyant from public.stk_varyant where id = s ->> 'varyant_id';
    if not found then raise exception 'İhtiyaç %: varyant yok: %', v_i, coalesce(s ->> 'varyant_id', '(boş)') using errcode = 'M2040'; end if;
    if (s ->> 'adim_sira') || '|' || (s ->> 'varyant_id') = any (v_ih_varyant) then
      raise exception 'İhtiyaç %: aynı adımda aynı varyant iki kez (%) — tek satırda toplayın', v_i, public.stk2_ad('varyant', s ->> 'varyant_id') using errcode = 'M2205';
    end if;
    v_ih_varyant := v_ih_varyant || ((s ->> 'adim_sira') || '|' || (s ->> 'varyant_id'));
    v_ih_urun := v_ih_urun || v_varyant.urun_id;
  end loop;
  -- Ayırma satırları: ihtiyaç sırası + depo zorunlu; (ihtiyaç, depo) tekil.
  perform public.stk2_a3_hazirla();
  v_i := 0;
  for s in select value from jsonb_array_elements(v_ayirma) loop
    v_i := v_i + 1;
    perform public.stk2_a3_alanlar(s, v_i, array['ihtiyac_sira', 'depo_id', 'girilen_miktar', 'birim_id', 'ana_miktar', 'katsayi']);
    if jsonb_typeof(s -> 'ihtiyac_sira') is distinct from 'number' or (s ->> 'ihtiyac_sira')::int not between 1 and jsonb_array_length(v_ihtiyaclar) then
      raise exception 'Ayırma %: ihtiyaç sırası geçersiz', v_i using errcode = 'M2012';
    end if;
    if nullif(s ->> 'depo_id', '') is null then
      raise exception 'Ayırma %: depo zorunlu — sunucu depo seçmez (varsayılan depo yalnız ekranda önerilir)', v_i using errcode = 'M2036';
    end if;
    if exists (select 1 from pg_temp.stk2_a3_anahtar k where k.tur = 'tah' and k.a = s ->> 'ihtiyac_sira' and k.b = s ->> 'depo_id') then
      raise exception 'Ayırma %: aynı ihtiyaç ve depo iki kez — tek satırda toplayın', v_i using errcode = 'M2012';
    end if;
    insert into pg_temp.stk2_a3_anahtar values ('tah', s ->> 'ihtiyac_sira', s ->> 'depo_id', null), ('depo', s ->> 'depo_id', null, null),
      ('fiz', v_ih_varyant[(s ->> 'ihtiyac_sira')::int], s ->> 'depo_id', v_ih_urun[(s ->> 'ihtiyac_sira')::int]);
  end loop;
  update pg_temp.stk2_a3_anahtar set a = split_part(a, '|', 2) where tur = 'fiz';
  insert into pg_temp.stk2_a3_anahtar select distinct 'urun', x, null, null from unnest(v_ih_urun) x;
  -- Tahsis anahtarları ihtiyaç kimliği doğunca yeniden yazılır; kilit fazında yalnız depo / ürün / depo bakiyesi.
  create temp table if not exists stk2_a3_ayr (sira int, ihtiyac_sira int, depo_id text, s jsonb) on commit drop;
  truncate pg_temp.stk2_a3_ayr;
  insert into pg_temp.stk2_a3_ayr select row_number() over (), (x ->> 'ihtiyac_sira')::int, x ->> 'depo_id', x from jsonb_array_elements(v_ayirma) x;
  delete from pg_temp.stk2_a3_anahtar where tur = 'tah';
  perform public.stk2_a3_kilitler(v_donem);

  v_istek := public.stk2_a2_istek_ac(p, 'uretim_baslat');
  insert into public.stk2_uretim (uretim_id, donem_id) values (v_uretim, v_donem);
  v_adim := '{}'::jsonb;
  for s in select value from jsonb_array_elements(v_adimlar) order by (value ->> 'sira')::int loop
    insert into public.stk2_uretim_adim (donem_id, uretim_id, sira, proses_id, ara_proses_id)
      values (v_donem, v_uretim, (s ->> 'sira')::int, s ->> 'proses_id', nullif(s ->> 'ara_proses_id', '')) returning id into v_adim_id;
    v_adim := v_adim || jsonb_build_object(s ->> 'sira', v_adim_id);
  end loop;
  v_i := 0;
  for s in select value from jsonb_array_elements(v_ihtiyaclar) loop
    v_i := v_i + 1;
    select * into m from public.stk2_a2_miktar(s - 'adim_sira' - 'varyant_id', v_ih_urun[v_i], 'uretim', v_i);
    v_ih := public.stk2_ihtiyac_ac(jsonb_build_object('sahip_tur', 'uretim', 'sahip_id', v_uretim, 'adim_id', v_adim ->> (s ->> 'adim_sira'),
      'varyant_id', s ->> 'varyant_id', 'miktar', m.ana));
    v_ih_ids := v_ih_ids || v_ih;
    v_ih_liste := v_ih_liste || jsonb_build_object('sira', v_i, 'ihtiyac_id', v_ih, 'adim_id', v_adim ->> (s ->> 'adim_sira'));
  end loop;
  perform public.stk2_a2_ihtiyac_kilitle(v_ih_ids, v_donem);

  if jsonb_array_length(v_ayirma) > 0 then
    for c in select a.*, i.id as ihtiyac_id, i.varyant_id, i.urun_id from pg_temp.stk2_a3_ayr a
             join public.stk2_ihtiyac i on i.id = v_ih_ids[a.ihtiyac_sira] order by a.sira loop
      select * into m from public.stk2_a2_miktar(c.s - 'ihtiyac_sira' - 'depo_id', c.urun_id, 'uretim', c.sira::int);
      insert into public.stk2_tahsis_bakiye (donem_id, ihtiyac_id, depo_id, varyant_id, urun_id) values (v_donem, c.ihtiyac_id, c.depo_id, c.varyant_id, c.urun_id)
        on conflict do nothing;
      -- Seçilen deponun serbesti (kilit altında). Önceki satırların bu işlemde ayırdığı da düşülür (aynı tablo okunur).
      select coalesce(miktar, 0) into v_depoda from public.stk_bakiye where donem_id = v_donem and varyant_id = c.varyant_id and depo_id = c.depo_id;
      select coalesce(sum(miktar), 0) into v_ayrilan from public.stk2_tahsis_bakiye where donem_id = v_donem and varyant_id = c.varyant_id and depo_id = c.depo_id;
      -- Bu işlemin önceki ayırma satırları (henüz yazılmadı) da düşülür.
      v_ayrilan := v_ayrilan + coalesce((select sum(x.ana) from pg_temp.stk2_a3_satir x where x.defter = 'tah' and x.varyant_id = c.varyant_id
        and x.depo_id = c.depo_id), 0);
      if coalesce(v_depoda, 0) - v_ayrilan < m.ana then
        select string_agg(format('%s: depoda %s, ayrılmış %s, serbest %s', d.ad, trim_scale(b.miktar), trim_scale(coalesce(t.ay, 0)),
          trim_scale(b.miktar - coalesce(t.ay, 0))), '; ' order by d.ad) into v_diger
          from public.stk_bakiye b join public.stk_depo d on d.id = b.depo_id
          left join (select depo_id, sum(miktar) ay from public.stk2_tahsis_bakiye where donem_id = v_donem and varyant_id = c.varyant_id group by 1) t
            on t.depo_id = b.depo_id
          where b.donem_id = v_donem and b.varyant_id = c.varyant_id and b.depo_id <> c.depo_id and b.miktar > 0;
        raise exception 'Ayırma %: % deposunda % için serbest yetmiyor (depoda %, ayrılmış %, serbest %, istenen %). Diğer depolar: % — başka depodan kendiliğinden ayrılmaz; o depoyu ayrı satırla seçin',
          c.sira, public.stk2_ad('depo', c.depo_id), public.stk2_ad('varyant', c.varyant_id), trim_scale(coalesce(v_depoda, 0)),
          trim_scale(v_ayrilan), trim_scale(coalesce(v_depoda, 0) - v_ayrilan), trim_scale(m.ana), coalesce(v_diger, 'yok')
          using errcode = 'M2101';
      end if;
      insert into pg_temp.stk2_a3_satir (sira, defter, ihtiyac_id, varyant_id, urun_id, depo_id, girilen, birim_id, katsayi, ana)
        values (c.sira, 'tah', c.ihtiyac_id, c.varyant_id, c.urun_id, c.depo_id, m.girilen, m.birim_id, m.katsayi, m.ana);
    end loop;
    f := public.stk2_a3_fis_yaz('AYR', v_donem, v_istek, p ->> 'aciklama');
  end if;
  perform public.stk2_a2_ihtiyac_denetle(v_ih_ids, v_donem);

  insert into public.stk2_uretim_islem (donem_id, istek, tur, uretim_id, fis_id) values (v_donem, v_istek, 'baslat', v_uretim, f.id)
    returning id into v_islem;
  v_sonuc := jsonb_build_object('islem_id', v_islem, 'uretim_id', v_uretim, 'fis_id', f.id, 'no', f.no, 'tur', f.tur, 'istek', v_istek,
    'ihtiyaclar', v_ih_liste);
  update public.stk2_istek set sonuc = v_sonuc where istek = v_istek;
  return v_sonuc;
end $$;

-- ───────────────────────────── 2. İŞİ VER (atama + UST) ─────────────────────────────
-- Yük: {istek, atama_id? | (adim_id, personel_id, adet), gerekce?, aciklama?,
--        satirlar?:[{ihtiyac_id, depo_id, girilen_miktar, birim_id?, ana_miktar?, katsayi?}]}
-- Satır başına (K-A3-2, 220 §3.3 UST): önce SEÇİLEN depodaki BU işin tahsisi; aşan kısım AYRI satır, kaynak AYNI deponun serbesti,
-- gerekçe zorunlu. Başka depo, başka işin ayrılmışı UST içinde kullanılmaz (başka işin malı yalnız yetkili DEV ile bu işe geçer).
create function public.stk2_is_ver(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_onceki jsonb;
  v_donem text;
  v_satirlar jsonb;
  a public.stk2_atama;
  d public.stk2_uretim_adim;
  v_atama text;
  v_yeni boolean := false;
  v_uretim text;
  v_personel text;
  v_adet numeric;
  v_gerekce text;
  s jsonb;
  v_i int := 0;
  i public.stk2_ihtiyac;
  m record;
  c record;
  v_ih_ids text[] := '{}';
  v_tah numeric;
  v_tahsisten numeric;
  v_fazla numeric;
  v_depoda numeric;
  v_ayrilan numeric;
  v_diger text;
  v_istek text;
  f public.stk2_fis;
  v_islem text;
  v_sonuc jsonb;
begin
  v_onceki := public.stk2_a2_istek(p, 'is_ver', array['atama_id', 'adim_id', 'personel_id', 'adet', 'gerekce', 'aciklama', 'satirlar']);
  if v_onceki is not null then return v_onceki; end if;
  v_donem := public.stk2_kapi();
  perform public.stk2_yetki(array['uretim'], 'malzeme_ver');
  v_satirlar := public.stk2_a3_dizi(p, 'satirlar', false);
  v_gerekce := nullif(btrim(coalesce(p ->> 'gerekce', '')), '');
  v_atama := nullif(p ->> 'atama_id', '');
  if v_atama is not null then
    if p ? 'adim_id' or p ? 'personel_id' or p ? 'adet' then
      raise exception 'Var olan işe malzeme verirken adım / usta / adet gönderilmez (iş kimliği yeter)' using errcode = 'M2012';
    end if;
    if jsonb_array_length(v_satirlar) = 0 then raise exception 'Var olan işe malzeme satırı olmadan İşi Ver yapılmaz' using errcode = 'M2015'; end if;
    select uretim_id into v_uretim from public.stk2_atama where id = v_atama;
    if not found then raise exception 'İş (atama) bulunamadı: %', v_atama using errcode = 'M2207'; end if;
    perform public.stk2_a3_uretim_kilitle(v_uretim);
    select * into d from public.stk2_uretim_adim where id = (select adim_id from public.stk2_atama where id = v_atama) for share;
    a := public.stk2_a3_atama_al(v_atama, true);
  else
    select * into d from public.stk2_uretim_adim where id = p ->> 'adim_id';
    if not found then
      raise exception 'Adım bulunamadı: % — eski üretimin adımı yeni işlemle verilemez', coalesce(p ->> 'adim_id', '(boş)') using errcode = 'M2205';
    end if;
    v_uretim := d.uretim_id;
    perform public.stk2_a3_uretim_kilitle(v_uretim);
    select * into d from public.stk2_uretim_adim where id = d.id for share;
    if d.malzeme_hesabi = 'kapali' then
      raise exception '% adım % malzeme hesabı kapalı — yeni iş verilemez', public.stk2_a3_uretim_ad(v_uretim), d.sira using errcode = 'M2240';
    end if;
    v_personel := nullif(btrim(coalesce(p ->> 'personel_id', '')), '');
    if v_personel is null or not exists (select 1 from public.cariler where id = v_personel and not coalesce(pasif, false)) then
      raise exception 'Usta (personel) kaydı yok ya da pasif: % — kimlikle seçilir', coalesce(v_personel, '(boş)') using errcode = 'M2206';
    end if;
    begin
      v_adet := (p ->> 'adet')::numeric;
    exception when others then v_adet := null;
    end;
    if v_adet is null or v_adet <= 0 then raise exception 'İş adedi sıfırdan büyük olmalı' using errcode = 'M2213'; end if;
    v_atama := 'atm-' || replace(gen_random_uuid()::text, '-', '');
    v_yeni := true;
  end if;

  -- Satırlar: ihtiyaç bu üretimin, bu adımın; (ihtiyaç, depo) tekil.
  perform public.stk2_a3_hazirla();
  for s in select value from jsonb_array_elements(v_satirlar) loop
    v_i := v_i + 1;
    perform public.stk2_a3_alanlar(s, v_i, array['ihtiyac_id', 'depo_id', 'girilen_miktar', 'birim_id', 'ana_miktar', 'katsayi']);
    select * into i from public.stk2_ihtiyac where id = s ->> 'ihtiyac_id';
    if not found or i.sahip_tur <> 'uretim' or i.sahip_id <> v_uretim or i.adim_id is distinct from d.id then
      raise exception 'Satır %: ihtiyaç bu işin adımına ait değil (%)', v_i, public.stk2_a2_ihtiyac_ad(s ->> 'ihtiyac_id') using errcode = 'M2208';
    end if;
    if i.iptal then raise exception 'Satır %: ihtiyaç iptal: %', v_i, public.stk2_a2_ihtiyac_ad(i.id) using errcode = 'M2100'; end if;
    if nullif(s ->> 'depo_id', '') is null then raise exception 'Satır %: depo zorunlu (malzeme seçilen depodan verilir)', v_i using errcode = 'M2036'; end if;
    if exists (select 1 from pg_temp.stk2_a3_anahtar k where k.tur = 'tah' and k.a = i.id and k.b = s ->> 'depo_id') then
      raise exception 'Satır %: aynı ihtiyaç ve depo iki kez — tek satırda toplayın', v_i using errcode = 'M2012';
    end if;
    v_ih_ids := v_ih_ids || i.id;
    insert into pg_temp.stk2_a3_anahtar values ('depo', s ->> 'depo_id', null, null), ('urun', i.urun_id, null, null),
      ('fiz', i.varyant_id, s ->> 'depo_id', i.urun_id), ('ust', v_atama, i.id, i.varyant_id || '|' || i.urun_id),
      ('tah', i.id, s ->> 'depo_id', i.varyant_id || '|' || i.urun_id);
  end loop;
  perform public.stk2_a2_ihtiyac_kilitle(v_ih_ids, v_donem);
  perform public.stk2_a3_kilitler(v_donem);

  v_i := 0;
  for s in select value from jsonb_array_elements(v_satirlar) loop
    v_i := v_i + 1;
    select * into i from public.stk2_ihtiyac where id = s ->> 'ihtiyac_id';
    select * into m from public.stk2_a2_miktar(s - 'ihtiyac_id' - 'depo_id', i.urun_id, 'uretim', v_i);
    select coalesce(miktar, 0) into v_tah from public.stk2_tahsis_bakiye where donem_id = v_donem and ihtiyac_id = i.id and depo_id = s ->> 'depo_id';
    v_tahsisten := least(coalesce(v_tah, 0), m.ana);
    v_fazla := m.ana - v_tahsisten;
    if v_fazla > 0 then
      if v_gerekce is null then
        raise exception 'Satır %: % için % deposunda bu işe ayrılan % , verilen % — fazla % için gerekçe zorunlu (fazla aynı deponun serbest stoğundan verilir)',
          v_i, public.stk2_a2_ihtiyac_ad(i.id), public.stk2_ad('depo', s ->> 'depo_id'), trim_scale(coalesce(v_tah, 0)), trim_scale(m.ana),
          trim_scale(v_fazla) using errcode = 'M2210';
      end if;
      select coalesce(miktar, 0) into v_depoda from public.stk_bakiye where donem_id = v_donem and varyant_id = i.varyant_id and depo_id = s ->> 'depo_id';
      select coalesce(sum(miktar), 0) into v_ayrilan from public.stk2_tahsis_bakiye where donem_id = v_donem and varyant_id = i.varyant_id and depo_id = s ->> 'depo_id';
      -- Bu işlemin önceki satırlarının aynı depodan fazlası da düşülür.
      v_ayrilan := v_ayrilan + coalesce((select sum(-x.ana) from pg_temp.stk2_a3_satir x where x.defter = 'fiz' and x.varyant_id = i.varyant_id
        and x.depo_id = s ->> 'depo_id' and x.satir_turu = 'ust_fazla'), 0);
      if coalesce(v_depoda, 0) - v_ayrilan < v_fazla then
        select string_agg(format('%s: serbest %s', dd.ad, trim_scale(b.miktar - coalesce(t.ay, 0))), '; ' order by dd.ad) into v_diger
          from public.stk_bakiye b join public.stk_depo dd on dd.id = b.depo_id
          left join (select depo_id, sum(miktar) ay from public.stk2_tahsis_bakiye where donem_id = v_donem and varyant_id = i.varyant_id group by 1) t
            on t.depo_id = b.depo_id
          where b.donem_id = v_donem and b.varyant_id = i.varyant_id and b.depo_id <> s ->> 'depo_id' and b.miktar > 0;
        raise exception 'Satır %: % deposunda % için fazla % verilemez: bu işe ayrılan %, deponun serbesti % (başka işlere ayrılmış %). Diğer depolar: % — başka depodan kendiliğinden düşülmez; başka işin ayrılmışı yalnız yetkili devirle (DEV) kullanılır',
          v_i, public.stk2_ad('depo', s ->> 'depo_id'), public.stk2_ad('varyant', i.varyant_id), trim_scale(v_fazla), trim_scale(coalesce(v_tah, 0)),
          trim_scale(greatest(coalesce(v_depoda, 0) - v_ayrilan, 0)), trim_scale(v_ayrilan - coalesce(v_tah, 0)), coalesce(v_diger, 'yok')
          using errcode = 'M2211';
      end if;
    end if;
    -- Satırlar: girilen birim korunur; parçalara bölünen satırda girilen = ana, birim = ana birim, katsayı 1 (birim çevrimi tek satırda kalsın).
    if v_fazla = 0 then
      insert into pg_temp.stk2_a3_satir (sira, defter, ihtiyac_id, atama_id, varyant_id, urun_id, depo_id, satir_turu, kaynak_depo_id, girilen, birim_id, katsayi, ana) values
        (v_i, 'tah', i.id, null, i.varyant_id, i.urun_id, s ->> 'depo_id', null, null, m.girilen, m.birim_id, m.katsayi, -m.ana),
        (v_i, 'fiz', i.id, null, i.varyant_id, i.urun_id, s ->> 'depo_id', 'ust', null, m.girilen, m.birim_id, m.katsayi, -m.ana),
        (v_i, 'ust', i.id, v_atama, i.varyant_id, i.urun_id, null, 'ust', s ->> 'depo_id', m.girilen, m.birim_id, m.katsayi, m.ana);
    else
      if v_tahsisten > 0 then
        insert into pg_temp.stk2_a3_satir (sira, defter, ihtiyac_id, atama_id, varyant_id, urun_id, depo_id, satir_turu, kaynak_depo_id, girilen, birim_id, katsayi, ana) values
          (v_i, 'tah', i.id, null, i.varyant_id, i.urun_id, s ->> 'depo_id', null, null, v_tahsisten, (select ana_birim_id from public.urun_stok_ayar where urun_id = i.urun_id), 1, -v_tahsisten),
          (v_i, 'fiz', i.id, null, i.varyant_id, i.urun_id, s ->> 'depo_id', 'ust', null, v_tahsisten, (select ana_birim_id from public.urun_stok_ayar where urun_id = i.urun_id), 1, -v_tahsisten),
          (v_i, 'ust', i.id, v_atama, i.varyant_id, i.urun_id, null, 'ust', s ->> 'depo_id', v_tahsisten, (select ana_birim_id from public.urun_stok_ayar where urun_id = i.urun_id), 1, v_tahsisten);
      end if;
      insert into pg_temp.stk2_a3_satir (sira, defter, ihtiyac_id, atama_id, varyant_id, urun_id, depo_id, satir_turu, kaynak_depo_id, gerekce, girilen, birim_id, katsayi, ana) values
        (v_i, 'fiz', i.id, null, i.varyant_id, i.urun_id, s ->> 'depo_id', 'ust_fazla', null, null, v_fazla, (select ana_birim_id from public.urun_stok_ayar where urun_id = i.urun_id), 1, -v_fazla),
        (v_i, 'ust', i.id, v_atama, i.varyant_id, i.urun_id, null, 'ust_fazla', s ->> 'depo_id', v_gerekce, v_fazla, (select ana_birim_id from public.urun_stok_ayar where urun_id = i.urun_id), 1, v_fazla);
    end if;
  end loop;
  if v_gerekce is not null and not exists (select 1 from pg_temp.stk2_a3_satir where satir_turu = 'ust_fazla') then
    raise exception 'Gerekçe yalnız fazla verilen satır için yazılır; bu işlemde fazla yok' using errcode = 'M2012';
  end if;

  v_istek := public.stk2_a2_istek_ac(p, 'is_ver');
  if v_yeni then
    insert into public.stk2_atama (id, donem_id, uretim_id, adim_id, personel_id, adet) values (v_atama, v_donem, v_uretim, d.id, v_personel, v_adet);
  end if;
  if jsonb_array_length(v_satirlar) > 0 then
    f := public.stk2_a3_fis_yaz('UST', v_donem, v_istek, p ->> 'aciklama');
  end if;
  insert into public.stk2_uretim_islem (donem_id, istek, tur, uretim_id, atama_id, atama_yeni, fis_id)
    values (v_donem, v_istek, 'is_ver', v_uretim, v_atama, v_yeni, f.id) returning id into v_islem;
  v_sonuc := jsonb_build_object('islem_id', v_islem, 'uretim_id', v_uretim, 'atama_id', v_atama, 'fis_id', f.id, 'no', f.no, 'tur', f.tur, 'istek', v_istek);
  update public.stk2_istek set sonuc = v_sonuc where istek = v_istek;
  return v_sonuc;
end $$;

-- ───────────────────────────── 3–4. TESLİM AL / İADE AL (usta çıkışı) ─────────────────────────────
-- Satır: {ihtiyac_id, tur: tuketim | fire | iade, girilen_miktar, birim_id?, ana_miktar?, katsayi?,
--         iade için: depo_id, hedef: ihtiyac | serbest, geldi: true}
-- İade yalnız fiilen gelen (220 §8): "geldi": true açıkça gönderilmeyen iade satırı ret. hedef 'ihtiyac' = aynı ihtiyaca, iade
-- deposunda yeniden ayrılır (kural 4 "iadeden dönen"); 'serbest' = depoda serbest.
create function public.stk2_a3_usta_satirlari(p_satirlar jsonb, a public.stk2_atama, p_donem text, p_izinli_tur text[], p_hedef_ihtiyac boolean)
  returns text[]
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  s jsonb;
  v_i int := 0;
  i public.stk2_ihtiyac;
  v_tur text;
  v_ih_ids text[] := '{}';
begin
  for s in select value from jsonb_array_elements(p_satirlar) loop
    v_i := v_i + 1;
    perform public.stk2_a3_alanlar(s, v_i, array['ihtiyac_id', 'tur', 'girilen_miktar', 'birim_id', 'ana_miktar', 'katsayi', 'depo_id', 'hedef', 'geldi', 'atama_id']);
    v_tur := coalesce(s ->> 'tur', case when p_izinli_tur = array['iade'] then 'iade' end);
    if v_tur is null or not (v_tur = any (p_izinli_tur)) then
      raise exception 'Satır %: tür % olmalı (gelen: %)', v_i, array_to_string(p_izinli_tur, ' / '), coalesce(s ->> 'tur', '(boş)') using errcode = 'M2012';
    end if;
    select * into i from public.stk2_ihtiyac where id = s ->> 'ihtiyac_id';
    if not found then raise exception 'Satır %: ihtiyaç bulunamadı: %', v_i, coalesce(s ->> 'ihtiyac_id', '(boş)') using errcode = 'M2100'; end if;
    if v_tur = 'iade' then
      if coalesce(s -> 'geldi', 'null'::jsonb) <> 'true'::jsonb then
        raise exception 'Satır %: iade yalnız fiilen gelen malzeme için yazılır — "geldi" işaretlenmeden iade kaydı yapılmaz (%)', v_i,
          public.stk2_a2_ihtiyac_ad(i.id) using errcode = 'M2212';
      end if;
      if nullif(s ->> 'depo_id', '') is null then raise exception 'Satır %: iade deposu zorunlu', v_i using errcode = 'M2036'; end if;
      if coalesce(s ->> 'hedef', '') not in ('ihtiyac', 'serbest') or (s ->> 'hedef' = 'ihtiyac' and not p_hedef_ihtiyac) then
        raise exception 'Satır %: iade hedefi % olmalı', v_i, case when p_hedef_ihtiyac then '«ihtiyac» (aynı işe yeniden ayrılır) ya da «serbest»' else '«serbest»' end
          using errcode = 'M2012';
      end if;
      if s ->> 'hedef' = 'ihtiyac' and i.iptal then
        raise exception 'Satır %: ihtiyaç iptal — iade serbest hedefle alınır', v_i using errcode = 'M2100';
      end if;
      insert into pg_temp.stk2_a3_anahtar values ('depo', s ->> 'depo_id', null, null), ('fiz', i.varyant_id, s ->> 'depo_id', i.urun_id);
      if s ->> 'hedef' = 'ihtiyac' then
        insert into pg_temp.stk2_a3_anahtar values ('tah', i.id, s ->> 'depo_id', i.varyant_id || '|' || i.urun_id);
        v_ih_ids := v_ih_ids || i.id;
      end if;
    elsif s ? 'depo_id' or s ? 'hedef' or s ? 'geldi' then
      raise exception 'Satır %: depo / hedef / geldi yalnız iade satırında', v_i using errcode = 'M2012';
    end if;
    insert into pg_temp.stk2_a3_anahtar values ('urun', i.urun_id, null, null), ('ust', a.id, i.id, i.varyant_id || '|' || i.urun_id);
  end loop;
  return v_ih_ids;
end $$;

create function public.stk2_a3_usta_satir_yaz(p_satirlar jsonb, p_atama text) returns void
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  s jsonb;
  v_i int := 0;
  i public.stk2_ihtiyac;
  m record;
  v_tur text;
  v_atama text;
begin
  for s in select value from jsonb_array_elements(p_satirlar) loop
    v_i := v_i + 1;
    v_atama := coalesce(nullif(s ->> 'atama_id', ''), p_atama);
    select * into i from public.stk2_ihtiyac where id = s ->> 'ihtiyac_id';
    v_tur := coalesce(s ->> 'tur', 'iade');
    select * into m from public.stk2_a2_miktar(s - 'ihtiyac_id' - 'tur' - 'depo_id' - 'hedef' - 'geldi' - 'atama_id', i.urun_id, 'uretim', v_i);
    insert into pg_temp.stk2_a3_satir (sira, defter, ihtiyac_id, atama_id, varyant_id, urun_id, satir_turu, iade_depo_id, iade_hedef, girilen, birim_id, katsayi, ana)
      values (v_i, 'ust', i.id, v_atama, i.varyant_id, i.urun_id, v_tur, case when v_tur = 'iade' then s ->> 'depo_id' end,
        case when v_tur = 'iade' then s ->> 'hedef' end, m.girilen, m.birim_id, m.katsayi, -m.ana);
    if v_tur = 'iade' then
      insert into pg_temp.stk2_a3_satir (sira, defter, ihtiyac_id, varyant_id, urun_id, depo_id, satir_turu, girilen, birim_id, katsayi, ana)
        values (v_i, 'fiz', i.id, i.varyant_id, i.urun_id, s ->> 'depo_id', 'iade', m.girilen, m.birim_id, m.katsayi, m.ana);
      if s ->> 'hedef' = 'ihtiyac' then
        insert into pg_temp.stk2_a3_satir (sira, defter, ihtiyac_id, varyant_id, urun_id, depo_id, satir_turu, girilen, birim_id, katsayi, ana)
          values (v_i, 'tah', i.id, i.varyant_id, i.urun_id, s ->> 'depo_id', 'iade', m.girilen, m.birim_id, m.katsayi, m.ana);
      end if;
    end if;
  end loop;
end $$;

-- Yük: {istek, atama_id, adet (bu teslimde teslim alınan iş adedi, ≥ 0), aciklama?, satirlar?:[tuketim | fire | iade]}
create function public.stk2_teslim_al(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  return public.stk2_a3_usta_cikis(p, 'teslim_al');
end $$;

-- Yük: {istek, atama_id, aciklama?, satirlar:[iade]}
create function public.stk2_iade_al(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  return public.stk2_a3_usta_cikis(p, 'iade_al');
end $$;

create function public.stk2_a3_usta_cikis(p jsonb, p_islem text) returns jsonb
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  v_onceki jsonb;
  v_donem text;
  v_satirlar jsonb;
  a public.stk2_atama;
  v_uretim text;
  v_adet numeric := 0;
  v_ih_ids text[];
  v_istek text;
  f public.stk2_fis;
  v_islem text;
  v_sonuc jsonb;
begin
  v_onceki := public.stk2_a2_istek(p, p_islem, case when p_islem = 'teslim_al' then array['atama_id', 'adet', 'aciklama', 'satirlar']
    else array['atama_id', 'aciklama', 'satirlar'] end);
  if v_onceki is not null then return v_onceki; end if;
  v_donem := public.stk2_kapi();
  perform public.stk2_yetki(array['uretim'], 'malzeme_ver');
  v_satirlar := public.stk2_a3_dizi(p, 'satirlar', p_islem = 'iade_al');
  if exists (select 1 from jsonb_array_elements(v_satirlar) x where x ? 'atama_id') then
    raise exception 'Satırda iş (atama) kimliği yalnız kapanış ekranında yazılır; Teslim Al / İade al işin kendi satırlarıdır' using errcode = 'M2012';
  end if;
  if p_islem = 'teslim_al' then
    begin
      v_adet := coalesce((p ->> 'adet')::numeric, 0);
    exception when others then v_adet := null;
    end;
    if v_adet is null or v_adet < 0 then raise exception 'Teslim adedi sıfır ya da pozitif sayı olmalı' using errcode = 'M2213'; end if;
    if v_adet = 0 and jsonb_array_length(v_satirlar) = 0 then
      raise exception 'Teslim Al: teslim adedi ya da malzeme satırı olmalı' using errcode = 'M2015';
    end if;
  end if;
  select uretim_id into v_uretim from public.stk2_atama where id = p ->> 'atama_id';
  if not found then raise exception 'İş (atama) bulunamadı: % — eski üretimin işi yeni işlemle teslim alınamaz', coalesce(p ->> 'atama_id', '(boş)') using errcode = 'M2207'; end if;
  perform public.stk2_a3_uretim_kilitle(v_uretim);
  perform 1 from public.stk2_uretim_adim where id = (select adim_id from public.stk2_atama where id = p ->> 'atama_id') for share;
  a := public.stk2_a3_atama_al(p ->> 'atama_id', jsonb_array_length(v_satirlar) > 0);
  if a.teslim_adet + v_adet > a.adet then
    raise exception '% için teslim adedi işi aşıyor: iş %, önce teslim alınan %, bu teslim %', public.stk2_a3_atama_ad(a.id), trim_scale(a.adet),
      trim_scale(a.teslim_adet), trim_scale(v_adet) using errcode = 'M2213';
  end if;
  perform public.stk2_a3_hazirla();
  v_ih_ids := public.stk2_a3_usta_satirlari(v_satirlar, a, v_donem,
    case when p_islem = 'teslim_al' then array['tuketim', 'fire', 'iade'] else array['iade'] end, true);
  perform public.stk2_a2_ihtiyac_kilitle(v_ih_ids, v_donem);
  perform public.stk2_a3_kilitler(v_donem);
  perform public.stk2_a3_usta_satir_yaz(v_satirlar, a.id);

  v_istek := public.stk2_a2_istek_ac(p, p_islem);
  if jsonb_array_length(v_satirlar) > 0 then
    f := public.stk2_a3_fis_yaz(case when p_islem = 'teslim_al' then 'TUK' else 'IAD' end, v_donem, v_istek, p ->> 'aciklama');
  end if;
  if v_adet > 0 then
    update public.stk2_atama set teslim_adet = teslim_adet + v_adet, durum = case when teslim_adet + v_adet = adet then 'teslim_alindi' else durum end,
      guncelleme = now() where id = a.id;
  end if;
  perform public.stk2_a2_ihtiyac_denetle(v_ih_ids, v_donem);
  insert into public.stk2_uretim_islem (donem_id, istek, tur, uretim_id, atama_id, fis_id, adet)
    values (v_donem, v_istek, p_islem, v_uretim, a.id, f.id, v_adet) returning id into v_islem;
  v_sonuc := jsonb_build_object('islem_id', v_islem, 'uretim_id', v_uretim, 'fis_id', f.id, 'no', f.no, 'tur', f.tur, 'istek', v_istek);
  update public.stk2_istek set sonuc = v_sonuc where istek = v_istek;
  return v_sonuc;
end $$;

-- ───────────────────────────── 5. AKTAR (usta / iş arası) ─────────────────────────────
-- Yük: {istek, kaynak_atama_id, hedef_atama_id, aciklama?, satirlar:[{ihtiyac_id, hedef_ihtiyac_id, girilen_miktar, birim_id?, ana_miktar?, katsayi?}]}
-- Hedef ihtiyaç hedef işin adımına ait ve aynı varyant. Fiziksel toplam değişmez (kural 8).
create function public.stk2_aktar(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_onceki jsonb;
  v_donem text;
  v_satirlar jsonb;
  ak public.stk2_atama;
  ah public.stk2_atama;
  x record;
  s jsonb;
  v_i int := 0;
  i public.stk2_ihtiyac;
  j public.stk2_ihtiyac;
  m record;
  v_istek text;
  f public.stk2_fis;
  v_islem text;
  v_sonuc jsonb;
begin
  v_onceki := public.stk2_a2_istek(p, 'aktar', array['kaynak_atama_id', 'hedef_atama_id', 'aciklama', 'satirlar']);
  if v_onceki is not null then return v_onceki; end if;
  v_donem := public.stk2_kapi();
  perform public.stk2_yetki(array['uretim'], 'malzeme_ver');
  v_satirlar := public.stk2_a3_dizi(p, 'satirlar', true);
  if coalesce(p ->> 'kaynak_atama_id', '') = coalesce(p ->> 'hedef_atama_id', '') then
    raise exception 'Aktarımda kaynak ve hedef iş farklı olmalı' using errcode = 'M2214';
  end if;
  if not exists (select 1 from public.stk2_atama where id = p ->> 'kaynak_atama_id') or not exists (select 1 from public.stk2_atama where id = p ->> 'hedef_atama_id') then
    raise exception 'Aktarımda iş (atama) bulunamadı: % → %', coalesce(p ->> 'kaynak_atama_id', '(boş)'), coalesce(p ->> 'hedef_atama_id', '(boş)') using errcode = 'M2207';
  end if;
  -- Kilit: üretimler → adımlar → atamalar (kimlik sırası).
  for x in select distinct uretim_id from public.stk2_atama where id in (p ->> 'kaynak_atama_id', p ->> 'hedef_atama_id') order by 1 loop
    perform public.stk2_a3_uretim_kilitle(x.uretim_id);
  end loop;
  perform 1 from public.stk2_uretim_adim where id in (select adim_id from public.stk2_atama where id in (p ->> 'kaynak_atama_id', p ->> 'hedef_atama_id'))
    order by id for share;
  for x in select id from public.stk2_atama where id in (p ->> 'kaynak_atama_id', p ->> 'hedef_atama_id') order by id loop
    if x.id = p ->> 'kaynak_atama_id' then ak := public.stk2_a3_atama_al(x.id, true); else ah := public.stk2_a3_atama_al(x.id, true); end if;
  end loop;
  perform public.stk2_a3_hazirla();
  for s in select value from jsonb_array_elements(v_satirlar) loop
    v_i := v_i + 1;
    perform public.stk2_a3_alanlar(s, v_i, array['ihtiyac_id', 'hedef_ihtiyac_id', 'girilen_miktar', 'birim_id', 'ana_miktar', 'katsayi']);
    select * into i from public.stk2_ihtiyac where id = s ->> 'ihtiyac_id';
    select * into j from public.stk2_ihtiyac where id = s ->> 'hedef_ihtiyac_id';
    if i.id is null or j.id is null then raise exception 'Satır %: ihtiyaç bulunamadı', v_i using errcode = 'M2100'; end if;
    if j.sahip_tur <> 'uretim' or j.sahip_id <> ah.uretim_id or j.adim_id is distinct from ah.adim_id or j.iptal then
      raise exception 'Satır %: hedef ihtiyaç hedef işin adımına ait değil ya da iptal (%)', v_i, public.stk2_a2_ihtiyac_ad(j.id) using errcode = 'M2214';
    end if;
    if i.varyant_id <> j.varyant_id then
      raise exception 'Satır %: aktarımda varyant aynı olmalı (% → %)', v_i, public.stk2_ad('varyant', i.varyant_id), public.stk2_ad('varyant', j.varyant_id)
        using errcode = 'M2214';
    end if;
    insert into pg_temp.stk2_a3_anahtar values ('urun', i.urun_id, null, null), ('ust', ak.id, i.id, i.varyant_id || '|' || i.urun_id),
      ('ust', ah.id, j.id, j.varyant_id || '|' || j.urun_id);
  end loop;
  perform public.stk2_a3_kilitler(v_donem);
  v_i := 0;
  for s in select value from jsonb_array_elements(v_satirlar) loop
    v_i := v_i + 1;
    select * into i from public.stk2_ihtiyac where id = s ->> 'ihtiyac_id';
    select * into m from public.stk2_a2_miktar(s - 'ihtiyac_id' - 'hedef_ihtiyac_id', i.urun_id, 'uretim', v_i);
    insert into pg_temp.stk2_a3_satir (sira, defter, ihtiyac_id, atama_id, varyant_id, urun_id, satir_turu, girilen, birim_id, katsayi, ana) values
      (v_i, 'ust', i.id, ak.id, i.varyant_id, i.urun_id, 'akt_cikis', m.girilen, m.birim_id, m.katsayi, -m.ana),
      (v_i, 'ust', s ->> 'hedef_ihtiyac_id', ah.id, i.varyant_id, i.urun_id, 'akt_giris', m.girilen, m.birim_id, m.katsayi, m.ana);
  end loop;
  v_istek := public.stk2_a2_istek_ac(p, 'aktar');
  f := public.stk2_a3_fis_yaz('AKT', v_donem, v_istek, p ->> 'aciklama');
  insert into public.stk2_uretim_islem (donem_id, istek, tur, uretim_id, atama_id, fis_id)
    values (v_donem, v_istek, 'aktar', ak.uretim_id, ak.id, f.id) returning id into v_islem;
  v_sonuc := jsonb_build_object('islem_id', v_islem, 'uretim_id', ak.uretim_id, 'fis_id', f.id, 'no', f.no, 'tur', f.tur, 'istek', v_istek);
  update public.stk2_istek set sonuc = v_sonuc where istek = v_istek;
  return v_sonuc;
end $$;

-- ───────────────────────────── 6. MALZEME HESABINI KAPAT ─────────────────────────────
-- Yük: {istek, duzey: atama | adim | uretim, id, coz?: true, aciklama?, satirlar?:[{atama_id, ihtiyac_id, tur: fire | iade, girilen_miktar, ...,
--        iade için depo_id, hedef: serbest, geldi: true}]}
-- Kalan için fire / iade (kullanıcı satır satır seçer; aktarım önce Aktar ile) + (adım / üretim düzeyinde, coz ile) kalan tahsisin ÇÖZ'ü.
-- Kapanış koşulu (220 §8): o düzeydeki bütün usta bakiyeleri 0; adım / üretim düzeyinde ihtiyaçların tahsis ve yolda bağı 0. Koşul
-- tutmazsa hiçbir şey yazılmaz, kalanlar adla sayılır. Yolda bağı burada çözülmez (YOL ekranı; K-A3-5).
create function public.stk2_malzeme_kapat(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_onceki jsonb;
  v_donem text;
  v_duzey text;
  v_id text;
  v_uretim text;
  v_atamalar text[];
  v_adimlar text[] := '{}';
  v_satirlar jsonb;
  v_coz boolean;
  x record;
  a public.stk2_atama;
  s jsonb;
  v_i int := 0;
  v_ih_ids text[] := '{}';
  v_tum_ih text[] := '{}';
  v_kalan text;
  v_istek text;
  f public.stk2_fis;
  v_islem text;
  v_sonuc jsonb;
begin
  v_onceki := public.stk2_a2_istek(p, 'malzeme_kapat', array['duzey', 'id', 'coz', 'aciklama', 'satirlar']);
  if v_onceki is not null then return v_onceki; end if;
  v_donem := public.stk2_kapi();
  perform public.stk2_yetki(array['uretim'], 'malzeme_ver');
  v_duzey := p ->> 'duzey';
  v_id := p ->> 'id';
  v_coz := coalesce(p -> 'coz', 'false'::jsonb) = 'true'::jsonb;
  v_satirlar := public.stk2_a3_dizi(p, 'satirlar', false);
  if v_duzey = 'atama' then
    select uretim_id into v_uretim from public.stk2_atama where id = v_id;
    if v_coz then raise exception 'İş (atama) düzeyinde ayırma çözülmez — adım ya da üretim düzeyinde kapatın' using errcode = 'M2012'; end if;
  elsif v_duzey = 'adim' then
    select uretim_id into v_uretim from public.stk2_uretim_adim where id = v_id;
  elsif v_duzey = 'uretim' then
    v_uretim := v_id;
  else
    raise exception 'Kapanış düzeyi atama / adim / uretim olmalı: %', coalesce(v_duzey, '(boş)') using errcode = 'M2012';
  end if;
  if v_uretim is null then raise exception 'Kapanış: % bulunamadı: %', v_duzey, coalesce(v_id, '(boş)') using errcode = 'M2207'; end if;
  if v_coz then perform public.stk2_yetki(array['stok'], 'ayirma'); end if;
  perform public.stk2_a3_uretim_kilitle(v_uretim);
  if v_duzey = 'uretim' and (select malzeme_hesabi from public.stk2_uretim where uretim_id = v_uretim) = 'kapali' then
    raise exception '% malzeme hesabı zaten kapalı', public.stk2_a3_uretim_ad(v_uretim) using errcode = 'M2244';
  end if;
  -- Kilit: adımlar → atamalar (kimlik sırası).
  for x in select id, malzeme_hesabi from public.stk2_uretim_adim
           where (v_duzey = 'uretim' and uretim_id = v_uretim) or (v_duzey = 'adim' and id = v_id)
              or (v_duzey = 'atama' and id = (select adim_id from public.stk2_atama where id = v_id)) order by id for share loop
    if v_duzey <> 'atama' then
      if v_duzey = 'adim' and x.malzeme_hesabi = 'kapali' then raise exception 'Adım malzeme hesabı zaten kapalı' using errcode = 'M2244'; end if;
      if x.malzeme_hesabi = 'acik' then v_adimlar := v_adimlar || x.id; end if;
    end if;
  end loop;
  select coalesce(array_agg(id order by id), '{}') into v_atamalar from public.stk2_atama
    where durum <> 'iptal' and malzeme_hesabi = 'acik' and ((v_duzey = 'atama' and id = v_id) or (v_duzey = 'adim' and adim_id = v_id)
      or (v_duzey = 'uretim' and uretim_id = v_uretim));
  if v_duzey = 'atama' then
    if (select malzeme_hesabi from public.stk2_atama where id = v_id) = 'kapali' then
      raise exception '% malzeme hesabı zaten kapalı', public.stk2_a3_atama_ad(v_id) using errcode = 'M2244';
    end if;
    a := public.stk2_a3_atama_al(v_id, true);
  end if;
  perform 1 from public.stk2_atama where id = any (v_atamalar) order by id for update;
  perform public.stk2_a3_hazirla();
  -- Satırlar: kapsamdaki bir işin fire / iade'si (hedef yalnız serbest).
  for s in select value from jsonb_array_elements(v_satirlar) loop
    v_i := v_i + 1;
    if not coalesce(s ->> 'atama_id', '') = any (v_atamalar) then
      raise exception 'Satır %: iş (atama) kapanış kapsamında değil ya da hesabı kapalı: %', v_i, public.stk2_a3_atama_ad(s ->> 'atama_id') using errcode = 'M2207';
    end if;
    select * into a from public.stk2_atama where id = s ->> 'atama_id';
    perform public.stk2_a3_usta_satirlari(jsonb_build_array(s), a, v_donem, array['fire', 'iade'], false);
  end loop;
  -- ÇÖZ: kapsamdaki ihtiyaçların kalan tahsisi (her depo).
  select coalesce(array_agg(id order by id), '{}') into v_tum_ih from public.stk2_ihtiyac
    where sahip_tur = 'uretim' and sahip_id = v_uretim and adim_id = any (v_adimlar);
  if v_coz then
    insert into pg_temp.stk2_a3_anahtar select 'depo', t.depo_id, null, null from public.stk2_tahsis_bakiye t where t.donem_id = v_donem and t.ihtiyac_id = any (v_tum_ih) and t.miktar > 0;
    insert into pg_temp.stk2_a3_anahtar select 'urun', t.urun_id, null, null from public.stk2_tahsis_bakiye t where t.donem_id = v_donem and t.ihtiyac_id = any (v_tum_ih) and t.miktar > 0;
    insert into pg_temp.stk2_a3_anahtar select 'fiz', t.varyant_id, t.depo_id, t.urun_id from public.stk2_tahsis_bakiye t where t.donem_id = v_donem and t.ihtiyac_id = any (v_tum_ih) and t.miktar > 0;
    insert into pg_temp.stk2_a3_anahtar select 'tah', t.ihtiyac_id, t.depo_id, t.varyant_id || '|' || t.urun_id from public.stk2_tahsis_bakiye t
      where t.donem_id = v_donem and t.ihtiyac_id = any (v_tum_ih) and t.miktar > 0;
    v_ih_ids := v_tum_ih;
  end if;
  v_ih_ids := v_ih_ids || coalesce((select array_agg(distinct b) from pg_temp.stk2_a3_anahtar where tur = 'ust'), '{}');
  perform public.stk2_a2_ihtiyac_kilitle(v_ih_ids, v_donem);
  perform public.stk2_a3_kilitler(v_donem);
  perform public.stk2_a3_usta_satir_yaz(v_satirlar, null);
  if v_coz then
    insert into pg_temp.stk2_a3_satir (sira, defter, ihtiyac_id, varyant_id, urun_id, depo_id, satir_turu, girilen, birim_id, katsayi, ana)
      select 1000 + row_number() over (order by t.ihtiyac_id, t.depo_id), 'tah', t.ihtiyac_id, t.varyant_id, t.urun_id, t.depo_id, 'coz', t.miktar,
        (select ana_birim_id from public.urun_stok_ayar where urun_id = t.urun_id), 1, -t.miktar
      from public.stk2_tahsis_bakiye t where t.donem_id = v_donem and t.ihtiyac_id = any (v_tum_ih) and t.miktar > 0;
  end if;

  v_istek := public.stk2_a2_istek_ac(p, 'malzeme_kapat');
  if exists (select 1 from pg_temp.stk2_a3_satir) then
    f := public.stk2_a3_fis_yaz('KAP', v_donem, v_istek, p ->> 'aciklama');
  end if;
  -- Kapanış koşulu (yazmadan sonra, kilit altında).
  select string_agg(format('%s: %s', public.stk2_a2_ihtiyac_ad(b.ihtiyac_id), trim_scale(b.miktar)), '; ' order by b.atama_id, b.ihtiyac_id) into v_kalan
    from public.stk2_usta_bakiye b where b.donem_id = v_donem and b.atama_id = any (v_atamalar) and b.miktar <> 0;
  if v_kalan is not null then
    raise exception 'Malzeme hesabı kapanamaz: ustada kalan var — %. Kalanı Teslim Al / İade al / Aktar ile ya da bu ekranda fire / iade satırıyla kapatın',
      v_kalan using errcode = 'M2242';
  end if;
  if v_duzey <> 'atama' then
    select string_agg(km, '; ') into v_kalan from (
      select format('%s ayrılmış %s', public.stk2_a2_ihtiyac_ad(t.ihtiyac_id), trim_scale(sum(t.miktar))) km from public.stk2_tahsis_bakiye t
        where t.donem_id = v_donem and t.ihtiyac_id = any (v_tum_ih) group by t.ihtiyac_id having sum(t.miktar) <> 0
      union all
      select format('%s yolda bağı %s', public.stk2_a2_ihtiyac_ad(y.ihtiyac_id), trim_scale(sum(y.miktar))) from public.stk2_yolda_bakiye y
        where y.donem_id = v_donem and y.ihtiyac_id = any (v_tum_ih) group by y.ihtiyac_id having sum(y.miktar) <> 0) z;
    if v_kalan is not null then
      raise exception 'Malzeme hesabı kapanamaz: %. Ayrılmış için «ayırmayı çöz» seçin; yolda bağı alış ekranından (YOL) çözülür', v_kalan using errcode = 'M2243';
    end if;
  end if;
  update public.stk2_atama set malzeme_hesabi = 'kapali', guncelleme = now() where id = any (v_atamalar);
  update public.stk2_uretim_adim set malzeme_hesabi = 'kapali' where id = any (v_adimlar);
  if v_duzey = 'uretim' then update public.stk2_uretim set malzeme_hesabi = 'kapali', guncelleme = now() where uretim_id = v_uretim; end if;
  perform public.stk2_a2_ihtiyac_denetle(v_ih_ids, v_donem);
  insert into public.stk2_uretim_islem (donem_id, istek, tur, uretim_id, atama_id, fis_id, kapanan_atamalar, kapanan_adimlar, kapanan_uretim)
    values (v_donem, v_istek, 'kapat', v_uretim, case when v_duzey = 'atama' then v_id end, f.id, v_atamalar, v_adimlar, v_duzey = 'uretim')
    returning id into v_islem;
  v_sonuc := jsonb_build_object('islem_id', v_islem, 'uretim_id', v_uretim, 'fis_id', f.id, 'no', f.no, 'tur', f.tur, 'istek', v_istek);
  update public.stk2_istek set sonuc = v_sonuc where istek = v_istek;
  return v_sonuc;
end $$;

-- ───────────────────────────── 7. ÜRETİM İŞLEMİNİ GERİ AL ─────────────────────────────
-- Yük: {istek, islem_id, neden_id?, aciklama?}. Birim: kullanıcı işlemi (fişi + fiş dışı durum). Kaynak bağıyla (220 §5): işlemin ARTIRAN
-- satırı (usta / depo / tahsis) sonraki geçerli bir fişi beslemişse ret, engelleyen fişler numarayla sayılır; zincirleme geri alma yok.
-- Başlatmanın geri alınması = üretim iptali: başka işlem (iş) yoksa ve ayırma / yolda bağı kalmadıysa ihtiyaçlar iptal, üretim iptal.
-- Kilit: istek → kapı → işlem → üretim(ler) → adım → atama(lar) → fiş → ihtiyaçlar → depo → ürün → depo bakiyesi → usta → tahsis.
create function public.stk2_uretim_geri_al(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_onceki jsonb;
  v_donem text;
  e public.stk2_uretim_islem;
  f public.stk2_fis;
  v_neden text;
  x record;
  c record;
  v_atamalar text[];
  v_ih_ids text[];
  v_bagli text;
  v_istek text;
  v_sonuc jsonb;
begin
  v_onceki := public.stk2_a2_istek(p, 'uretim_geri_al', array['islem_id', 'neden_id', 'aciklama']);
  if v_onceki is not null then return v_onceki; end if;
  v_donem := public.stk2_kapi();
  perform public.stk2_yetki(array['stok'], 'silme');
  select * into e from public.stk2_uretim_islem where id = p ->> 'islem_id' for update;
  if not found then raise exception 'Üretim işlemi bulunamadı: %', coalesce(p ->> 'islem_id', '(boş)') using errcode = 'M2251'; end if;
  if e.iptal then raise exception 'Üretim işlemi zaten geri alınmış: %', e.id using errcode = 'M2251'; end if;
  if e.donem_id <> v_donem then raise exception 'Kapalı dönemin işlemi geri alınamaz' using errcode = 'M2071'; end if;
  perform public.stk2_yetki(array['uretim'], case e.tur when 'baslat' then 'uretim_baslat' else 'malzeme_ver' end);
  v_neden := nullif(p ->> 'neden_id', '');
  if v_neden is not null and not exists (select 1 from public.stk2_neden where id = v_neden and aktif and 'GERI' = any (turler)) then
    raise exception 'Neden geri alma için geçerli değil: %', public.stk2_ad('neden', v_neden) using errcode = 'M2016';
  end if;
  if e.fis_id is not null then select * into f from public.stk2_fis where id = e.fis_id; end if;
  -- Etkilenen atamalar: işlemin işi + fişin usta satırları + kapanışın listesi.
  select coalesce(array_agg(distinct z order by z), '{}') into v_atamalar from (
    select e.atama_id z where e.atama_id is not null
    union select atama_id from public.stk2_usta_hareket where fis_id = e.fis_id
    union select unnest(e.kapanan_atamalar)) q where z is not null;
  for x in select distinct uretim_id from (select e.uretim_id union select uretim_id from public.stk2_atama where id = any (v_atamalar)) q order by 1 loop
    perform 1 from public.stk2_uretim where uretim_id = x.uretim_id for update;
  end loop;
  perform 1 from public.stk2_uretim_adim where uretim_id = e.uretim_id or id in (select adim_id from public.stk2_atama where id = any (v_atamalar))
    order by id for share;
  perform 1 from public.stk2_atama where id = any (v_atamalar) order by id for update;
  perform set_config('stk2.yaz', '1', true);
  if e.tur = 'baslat' and f.id is not null and not f.iptal and exists (select 1 from public.stk_tahsis where fis_id = f.id) then
    perform public.stk2_yetki(array['stok'], 'ayirma');
  end if;
  if e.tur = 'kapat' and f.id is not null and exists (select 1 from public.stk_tahsis where fis_id = f.id) then
    perform public.stk2_yetki(array['stok'], 'ayirma');
  end if;

  -- Fiş dışı ön koşullar.
  if e.tur = 'baslat' then
    if exists (select 1 from public.stk2_atama where uretim_id = e.uretim_id and durum <> 'iptal') then
      raise exception 'Başlatma geri alınamaz: % üretiminde verilmiş iş var — önce İşi Ver işlemlerini geri alın', public.stk2_a3_uretim_ad(e.uretim_id)
        using errcode = 'M2253';
    end if;
  elsif e.tur = 'is_ver' and e.atama_yeni then
    select string_agg(k.tur || ' ' || k.id, ', ' order by k.olusturma) into v_bagli from public.stk2_uretim_islem k
      where not k.iptal and k.id <> e.id and (k.atama_id = e.atama_id or k.fis_id in (select fis_id from public.stk2_usta_hareket where atama_id = e.atama_id));
    if v_bagli is not null then
      raise exception 'İşi Ver geri alınamaz: % üzerinde sonraki işlemler var (%) — önce onları geri alın', public.stk2_a3_atama_ad(e.atama_id), v_bagli
        using errcode = 'M2252';
    end if;
  end if;
  if e.tur <> 'kapat' then
    select string_agg(distinct public.stk2_a3_atama_ad(a.id), '; ') into v_bagli from public.stk2_atama a
      where a.id in (select atama_id from public.stk2_usta_hareket where fis_id = e.fis_id) and a.malzeme_hesabi = 'kapali';
    if v_bagli is not null then
      raise exception 'Geri alınamaz: malzeme hesabı kapalı (%) — önce kapanışı geri alın', v_bagli using errcode = 'M2245';
    end if;
  else
    -- Kapanışın geri alınması: önce hesaplar açılır (sonraki satırlar açık hesaba döner).
    perform set_config('stk2.yaz', '1', true);
    update public.stk2_atama set malzeme_hesabi = 'acik', guncelleme = now() where id = any (e.kapanan_atamalar);
    update public.stk2_uretim_adim set malzeme_hesabi = 'acik' where id = any (e.kapanan_adimlar);
    if e.kapanan_uretim then update public.stk2_uretim set malzeme_hesabi = 'acik', guncelleme = now() where uretim_id = e.uretim_id; end if;
  end if;

  -- Fişin geri alınması (fiş varsa ve başka yoldan — başlatmanın AYR'si A2 geri almayla — alınmamışsa).
  if f.id is not null and not f.iptal then
    perform 1 from public.stk2_fis where id = f.id for update;
    select coalesce(array_agg(distinct z), '{}') into v_ih_ids from (select ihtiyac_id z from public.stk_tahsis where fis_id = f.id
      union select ihtiyac_id from public.stk2_usta_hareket where fis_id = f.id) q;
    perform public.stk2_a2_ihtiyac_kilitle(v_ih_ids, v_donem);
    perform public.stk2_a3_hazirla();
    insert into pg_temp.stk2_a3_anahtar
      select 'depo', depo_id, null, null from public.stk2_hareket where fis_id = f.id
      union select 'depo', depo_id, null, null from public.stk_tahsis where fis_id = f.id
      union select 'urun', urun_id, null, null from public.stk2_hareket where fis_id = f.id
      union select 'urun', urun_id, null, null from public.stk_tahsis where fis_id = f.id
      union select 'urun', urun_id, null, null from public.stk2_usta_hareket where fis_id = f.id
      union select 'fiz', varyant_id, depo_id, urun_id from public.stk2_hareket where fis_id = f.id
      union select 'fiz', varyant_id, depo_id, urun_id from public.stk_tahsis where fis_id = f.id
      union select 'ust', atama_id, ihtiyac_id, varyant_id || '|' || urun_id from public.stk2_usta_hareket where fis_id = f.id
      union select 'tah', ihtiyac_id, depo_id, varyant_id || '|' || urun_id from public.stk_tahsis where fis_id = f.id;
    -- Pasif depoyu etkileyen fiş geri alınmaz (A1 kuralı); kilitler bunu M2030 ile söyler.
    perform public.stk2_a3_kilitler(v_donem);
    -- Önce fişin kendi azaltanlarının bağları çözülür; sonra artıranlarda başka fişten açık bağ aranır.
    update public.stk_kaynak_bag set cozuldu = true, cozulme_zamani = now()
      where not cozuldu and cikis_hareket_id in (select id from public.stk2_hareket where fis_id = f.id and miktar < 0);
    update public.stk2_tahsis_kaynak_bag set cozuldu = true, cozulme_zamani = now()
      where not cozuldu and azaltan_id in (select id from public.stk_tahsis where fis_id = f.id and miktar < 0);
    update public.stk2_usta_kaynak_bag set cozuldu = true, cozulme_zamani = now()
      where not cozuldu and azaltan_id in (select id from public.stk2_usta_hareket where fis_id = f.id and miktar < 0);
    select string_agg(distinct z, ', ') into v_bagli from (
      select fx.no z from public.stk_kaynak_bag k join public.stk2_hareket hc on hc.id = k.cikis_hareket_id join public.stk2_fis fx on fx.id = hc.fis_id
        where not k.cozuldu and k.giris_hareket_id in (select id from public.stk2_hareket where fis_id = f.id and miktar > 0)
      union select fx.no from public.stk2_tahsis_kaynak_bag k join public.stk_tahsis tc on tc.id = k.azaltan_id join public.stk2_fis fx on fx.id = tc.fis_id
        where not k.cozuldu and k.artiran_id in (select id from public.stk_tahsis where fis_id = f.id and miktar > 0)
      union select fx.no from public.stk2_usta_kaynak_bag k join public.stk2_usta_hareket uc on uc.id = k.azaltan_id join public.stk2_fis fx on fx.id = uc.fis_id
        where not k.cozuldu and k.artiran_id in (select id from public.stk2_usta_hareket where fis_id = f.id and miktar > 0)) q;
    if v_bagli is not null then
      raise exception 'Fiş % geri alınamaz: verdiği / ayırdığı malzeme şu fişlerde kullanıldı: % — önce onları geri alın (toplam yetse bile)', f.no, v_bagli
        using errcode = 'M2250';
    end if;
    -- Bakiye sırası (kural 2 ara adımda da tutsun): tahsis artışlarının geri alınması → depo (önce çıkışların geri dönüşü) → usta (önce
    -- çıkışların geri dönüşü) → tahsis azalışlarının geri alınması.
    for c in select * from public.stk_tahsis where fis_id = f.id and miktar > 0 order by satir_no loop
      update public.stk2_tahsis_bakiye set miktar = miktar - c.miktar where donem_id = v_donem and ihtiyac_id = c.ihtiyac_id and depo_id = c.depo_id;
    end loop;
    for c in select * from public.stk2_hareket where fis_id = f.id order by (miktar > 0), satir_no loop
      update public.stk_bakiye set miktar = miktar - c.miktar where donem_id = v_donem and varyant_id = c.varyant_id and depo_id = c.depo_id;
    end loop;
    for c in select * from public.stk2_usta_hareket where fis_id = f.id order by (miktar > 0), satir_no loop
      update public.stk2_usta_bakiye set miktar = miktar - c.miktar where donem_id = v_donem and atama_id = c.atama_id and ihtiyac_id = c.ihtiyac_id;
    end loop;
    for c in select * from public.stk_tahsis where fis_id = f.id and miktar < 0 order by satir_no loop
      update public.stk2_tahsis_bakiye set miktar = miktar - c.miktar where donem_id = v_donem and ihtiyac_id = c.ihtiyac_id and depo_id = c.depo_id;
    end loop;
    update public.stk2_hareket set iptal = true, iptal_zamani = now() where fis_id = f.id;
    update public.stk_tahsis set iptal = true, iptal_zamani = now() where fis_id = f.id;
    update public.stk2_usta_hareket set iptal = true, iptal_zamani = now() where fis_id = f.id;
    perform public.stk2_a2_ihtiyac_denetle(v_ih_ids, v_donem);
  end if;

  -- Fiş dışı durumun geri alınması.
  if e.tur = 'baslat' then
    select string_agg(km, '; ') into v_bagli from (
      select format('%s ayrılmış %s', public.stk2_a2_ihtiyac_ad(t.ihtiyac_id), trim_scale(sum(t.miktar))) km from public.stk2_tahsis_bakiye t
        join public.stk2_ihtiyac i on i.id = t.ihtiyac_id where i.sahip_tur = 'uretim' and i.sahip_id = e.uretim_id group by t.ihtiyac_id having sum(t.miktar) <> 0
      union all
      select format('%s yolda bağı %s', public.stk2_a2_ihtiyac_ad(y.ihtiyac_id), trim_scale(sum(y.miktar))) from public.stk2_yolda_bakiye y
        join public.stk2_ihtiyac i on i.id = y.ihtiyac_id where i.sahip_tur = 'uretim' and i.sahip_id = e.uretim_id group by y.ihtiyac_id having sum(y.miktar) <> 0) z;
    if v_bagli is not null then
      raise exception 'Başlatma geri alınamaz (üretim iptali): ihtiyaçlarda sonradan yapılmış ayırma / bağ var — %. Önce ÇÖZ / bağ çözme', v_bagli
        using errcode = 'M2254';
    end if;
    perform set_config('stk2.yaz', '1', true);
    update public.stk2_ihtiyac set iptal = true, iptal_zamani = now() where sahip_tur = 'uretim' and sahip_id = e.uretim_id and not iptal;
    update public.stk2_uretim set durum = 'iptal', guncelleme = now() where uretim_id = e.uretim_id;
  elsif e.tur = 'is_ver' and e.atama_yeni then
    update public.stk2_atama set durum = 'iptal', guncelleme = now() where id = e.atama_id;
  elsif e.tur = 'teslim_al' and e.adet > 0 then
    update public.stk2_atama set teslim_adet = teslim_adet - e.adet, durum = 'verildi', guncelleme = now() where id = e.atama_id;
  end if;

  v_istek := public.stk2_a2_istek_ac(p, 'uretim_geri_al');
  if f.id is not null and not f.iptal then
    perform set_config('stk2.a3_geri', '1', true);
    update public.stk2_fis set iptal = true, iptal_zamani = now(), iptal_istek = v_istek, iptal_neden_id = v_neden,
      iptal_aciklama = nullif(p ->> 'aciklama', ''), iptal_eden = auth.uid() where id = f.id;
    perform set_config('stk2.a3_geri', '', true);
  end if;
  update public.stk2_uretim_islem set iptal = true, iptal_zamani = now(), iptal_istek = v_istek where id = e.id;
  v_sonuc := jsonb_build_object('islem_id', e.id, 'uretim_id', e.uretim_id, 'fis_id', f.id, 'no', f.no, 'geri_alindi', true, 'istek', v_istek);
  update public.stk2_istek set sonuc = v_sonuc where istek = v_istek;
  return v_sonuc;
end $$;

-- ───────────────────────────── BELİRSİZ SONUÇ (A2 işlevinin yerine; A2 sınırı AYNEN + A3 türleri) ─────────────────────────────
-- Sahip + beyaz liste sınırı değişmez (yalnız isteği yazan oturum; dar alan listesi). A3 için: yetki listesine üretim malzeme anahtarları,
-- beyaz listeye islem_id ve uretim_id (belge kimlikleri). İş (atama) / usta / personel kimliği, miktar, satır dökümü EKLENMEZ.
create or replace function public.stk2_istek_sonuc(p_istek text) returns jsonb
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
      foreach i in array array['uretim_baslat', 'malzeme_ver'] loop
        if coalesce(public.yetki_var_mi(array['uretim'], i), false) then v_var := true; exit; end if;
      end loop;
    end if;
    if not v_var then
      raise exception 'Bu işlem için yetkiniz yok (gereken: stok görüntüleme, bir stok yazma yetkisi ya da üretim malzeme yetkisi)' using errcode = '42501';
    end if;
    select * into x from public.stk2_istek s
      where s.istek = p_istek and s.islem not in ('fis', 'geri_al') and s.kullanici is not null and s.kullanici = auth.uid();
  else
    select * into x from public.stk2_istek s where s.istek = p_istek and s.islem not in ('fis', 'geri_al');
  end if;
  if not found then return null; end if;
  select coalesce(jsonb_object_agg(e.key, e.value), '{}'::jsonb) into v_dar
    from jsonb_each(x.sonuc) e
    where e.key in ('kabul_id', 'no', 'tur', 'fis_id', 'alg_fis_id', 'alg_no', 'satir_id', 'durum', 'esleme_id', 'kalem_id', 'istek',
                    'islem_id', 'uretim_id');
  return jsonb_build_object('islem', x.islem, 'sonuc', v_dar, 'zaman', x.zaman);
end $$;

-- ───────────────────────────── OKUMA GÖRÜNÜMLERİ (salt okur, mali alansız, kişi adı yok) ─────────────────────────────
-- A2 ihtiyaç görünümü (A2-E bileşeni) aynı sütunlarla; eksik sütunu kural 7'nin tamamı (usta + tüketim + fire terimleriyle).
create or replace view public.stk2_ihtiyac_v as
  select i.id, i.donem_id, i.sahip_tur, i.sahip_id, i.adim_id, i.varyant_id, i.urun_id, u.ad as urun_ad, r.ad as renk_ad, o.ad as olcu_ad,
    i.miktar, coalesce(t.ayrilan, 0) as ayrilan, coalesce(y.yolda, 0) as yolda,
    greatest(i.miktar - coalesce(t.ayrilan, 0) - coalesce(y.yolda, 0) - coalesce(ub.ustada, 0) - coalesce(uh.kullanilan, 0), 0) as eksik, i.iptal
  from public.stk2_ihtiyac i
  join public.stk2_ayar a on a.id = 'tekil' and i.donem_id = a.acik_donem
  left join public.stk_varyant v on v.id = i.varyant_id
  left join public.urunler u on u.id = i.urun_id
  left join public.stk_renk r on r.id = v.renk_id
  left join public.stk_olcu o on o.id = v.olcu_id
  left join (select ihtiyac_id, sum(miktar) ayrilan from public.stk2_tahsis_bakiye group by 1) t on t.ihtiyac_id = i.id
  left join (select ihtiyac_id, sum(miktar) yolda from public.stk2_yolda_bakiye group by 1) y on y.ihtiyac_id = i.id
  left join (select ihtiyac_id, sum(miktar) ustada from public.stk2_usta_bakiye group by 1) ub on ub.ihtiyac_id = i.id
  left join (select ihtiyac_id, -sum(miktar) kullanilan from public.stk2_usta_hareket where not iptal and satir_turu in ('tuketim', 'fire') group by 1) uh
    on uh.ihtiyac_id = i.id;

-- Üretim ihtiyacı (K-A3-2: reçete ihtiyacı, ayrılan ve fazla verilen AYRI sütun). Hepsi ana birimde.
create view public.stk2_uretim_ihtiyac_v as
  select i.id as ihtiyac_id, i.sahip_id as uretim_id, i.adim_id, d.sira as adim_sira, d.proses_id, i.varyant_id, i.urun_id, u.ad as urun_ad,
    r.ad as renk_ad, o.ad as olcu_ad, i.miktar as ihtiyac,
    coalesce(t.ayrilan, 0) as ayrilan, coalesce(y.yolda, 0) as yolda,
    coalesce(h.tahsisten, 0) as tahsisten_verilen, coalesce(h.fazla, 0) as fazla_verilen, coalesce(h.akt_giris, 0) as aktarim_giris,
    coalesce(h.akt_cikis, 0) as aktarim_cikis, coalesce(h.tuketim, 0) as tuketilen, coalesce(h.fire, 0) as fire, coalesce(h.iade, 0) as iade_edilen,
    coalesce(ub.ustada, 0) as ustada,
    greatest(i.miktar - coalesce(t.ayrilan, 0) - coalesce(y.yolda, 0) - coalesce(ub.ustada, 0) - coalesce(h.tuketim, 0) - coalesce(h.fire, 0), 0) as eksik,
    i.iptal, d.malzeme_hesabi as adim_malzeme_hesabi
  from public.stk2_ihtiyac i
  join public.stk2_ayar a on a.id = 'tekil' and i.donem_id = a.acik_donem
  join public.stk2_uretim su on su.uretim_id = i.sahip_id and i.sahip_tur = 'uretim'
  left join public.stk2_uretim_adim d on d.id = i.adim_id
  left join public.stk_varyant v on v.id = i.varyant_id
  left join public.urunler u on u.id = i.urun_id
  left join public.stk_renk r on r.id = v.renk_id
  left join public.stk_olcu o on o.id = v.olcu_id
  left join (select ihtiyac_id, sum(miktar) ayrilan from public.stk2_tahsis_bakiye group by 1) t on t.ihtiyac_id = i.id
  left join (select ihtiyac_id, sum(miktar) yolda from public.stk2_yolda_bakiye group by 1) y on y.ihtiyac_id = i.id
  left join (select ihtiyac_id, sum(miktar) ustada from public.stk2_usta_bakiye group by 1) ub on ub.ihtiyac_id = i.id
  left join (select ihtiyac_id,
      sum(miktar) filter (where satir_turu = 'ust') tahsisten, sum(miktar) filter (where satir_turu = 'ust_fazla') fazla,
      sum(miktar) filter (where satir_turu = 'akt_giris') akt_giris, -sum(miktar) filter (where satir_turu = 'akt_cikis') akt_cikis,
      -sum(miktar) filter (where satir_turu = 'tuketim') tuketim, -sum(miktar) filter (where satir_turu = 'fire') fire,
      -sum(miktar) filter (where satir_turu = 'iade') iade
    from public.stk2_usta_hareket where not iptal group by 1) h on h.ihtiyac_id = i.id;

-- Usta (iş) bakiyesi: kural 3'ün terimleri. personel_id kimlik (ad yalnız ekranda cari kartından); ücret / tutar yok.
create view public.stk2_usta_v as
  select b.atama_id, a.uretim_id, a.adim_id, a.personel_id, b.ihtiyac_id, b.varyant_id, b.urun_id,
    coalesce(h.alinan, 0) as alinan, coalesce(h.fazla, 0) as fazla_alinan, coalesce(h.akt_giris, 0) as aktarim_giris,
    coalesce(h.tuketim, 0) as tuketim, coalesce(h.fire, 0) as fire, coalesce(h.iade, 0) as iade, coalesce(h.akt_cikis, 0) as aktarim_cikis,
    b.miktar as kalan, a.malzeme_hesabi
  from public.stk2_usta_bakiye b
  join public.stk2_ayar s on s.id = 'tekil' and b.donem_id = s.acik_donem
  join public.stk2_atama a on a.id = b.atama_id
  left join (select atama_id, ihtiyac_id,
      sum(miktar) filter (where satir_turu = 'ust') alinan, sum(miktar) filter (where satir_turu = 'ust_fazla') fazla,
      sum(miktar) filter (where satir_turu = 'akt_giris') akt_giris, -sum(miktar) filter (where satir_turu = 'tuketim') tuketim,
      -sum(miktar) filter (where satir_turu = 'fire') fire, -sum(miktar) filter (where satir_turu = 'iade') iade,
      -sum(miktar) filter (where satir_turu = 'akt_cikis') akt_cikis
    from public.stk2_usta_hareket where not iptal group by 1, 2) h on h.atama_id = b.atama_id and h.ihtiyac_id = b.ihtiyac_id;

create view public.stk2_atama_v as
  select a.id as atama_id, a.uretim_id, a.adim_id, d.sira as adim_sira, d.proses_id, a.personel_id, a.adet, a.teslim_adet, a.durum,
    a.malzeme_hesabi, a.olusturma
  from public.stk2_atama a join public.stk2_uretim_adim d on d.id = a.adim_id;

create view public.stk2_uretim_v as
  select u.uretim_id, u.malzeme_modeli, u.durum, u.malzeme_hesabi, u.olusturma,
    (select count(*) from public.stk2_uretim_adim d where d.uretim_id = u.uretim_id) as adim_sayisi,
    (select count(*) from public.stk2_atama a where a.uretim_id = u.uretim_id and a.durum <> 'iptal') as is_sayisi
  from public.stk2_uretim u;

-- İşlem listesi (geri alma ekranı): fiş numarası ve türüyle. Kişi (olusturan) sütunu yok.
create view public.stk2_uretim_islem_v as
  select e.id as islem_id, e.tur, e.uretim_id, e.atama_id, e.fis_id, f.no as fis_no, f.tur as fis_tur, e.adet, e.olusturma, e.iptal, e.iptal_zamani
  from public.stk2_uretim_islem e left join public.stk2_fis f on f.id = e.fis_id;

-- Ayırma önerisi (K-A3-1): varyant × aktif depo: depoda / ayrılmış / serbest + bu depo ürünün varsayılan deposu mu. Ekran varsayılanı
-- önerir; diğer depoların miktarını kullanıcı açıkça seçer. Sunucu bu görünümle kendiliğinden ayırma yapmaz.
create view public.stk2_ayirma_oneri_v as
  select b.varyant_id, b.urun_id, b.depo_id, d.ad as depo_ad, b.miktar as depoda, coalesce(t.ayrilan, 0) as ayrilan,
    b.miktar - coalesce(t.ayrilan, 0) as serbest, (s.varsayilan_depo_id = b.depo_id) as varsayilan
  from public.stk_bakiye b
  join public.stk2_ayar a on a.id = 'tekil' and b.donem_id = a.acik_donem
  join public.stk_depo d on d.id = b.depo_id and d.aktif
  left join public.urun_stok_ayar s on s.urun_id = b.urun_id
  left join (select donem_id, varyant_id, depo_id, sum(miktar) ayrilan from public.stk2_tahsis_bakiye group by 1, 2, 3) t
    on t.donem_id = b.donem_id and t.varyant_id = b.varyant_id and t.depo_id = b.depo_id;

-- A3 denetimi (salt okur): her satır bir sınıf; sayi 0 = temiz. Bakiyeler defterden yeniden ölçülür.
create view public.stk2_a3_denetim_v as
  with a as (select acik_donem from public.stk2_ayar where id = 'tekil')
  select 'U1' as kod, 'Σ geçerli usta satırı ≠ usta bakiyesi (kural 3)' as aciklama, count(*) as sayi
    from (select coalesce(b.donem_id, t.donem_id) d, coalesce(b.miktar, 0) bm, coalesce(t.top, 0) tm
          from public.stk2_usta_bakiye b
          full join (select donem_id, atama_id, ihtiyac_id, sum(miktar) top from public.stk2_usta_hareket where not iptal group by 1, 2, 3) t
            on t.donem_id = b.donem_id and t.atama_id = b.atama_id and t.ihtiyac_id = b.ihtiyac_id) x, a
    where x.d = a.acik_donem and x.bm <> x.tm
  union all
  select 'U2', 'azaltan usta satırının açık bağ toplamı ≠ kendi miktarı', count(*) from public.stk2_usta_hareket h
    where h.miktar < 0 and not h.iptal
      and coalesce((select sum(k.miktar) from public.stk2_usta_kaynak_bag k where k.azaltan_id = h.id and not k.cozuldu), 0) <> -h.miktar
  union all
  select 'U3', 'usta satırı fişiyle iptal uyumsuz / iptal satıra açık bağ / bağın iki ucu farklı iş-ihtiyaç', count(*) from (
    select h.id from public.stk2_usta_hareket h join public.stk2_fis f on f.id = h.fis_id where h.iptal <> f.iptal or h.donem_id <> f.donem_id
    union all select k.id from public.stk2_usta_kaynak_bag k join public.stk2_usta_hareket x on x.id = k.azaltan_id
      join public.stk2_usta_hareket g on g.id = k.artiran_id where not k.cozuldu and (x.iptal or g.iptal or x.atama_id <> g.atama_id or x.ihtiyac_id <> g.ihtiyac_id)) z
  union all
  select 'U4', 'kural 8: UST / IAD / AKT fişinde fiziksel toplam değişti (Σ depo + Σ usta ≠ 0) ya da TUK / KAP fişinde tüketim-fire dışı fark',
    count(*) from (
    select f.id from public.stk2_fis f
      where f.tur in ('UST', 'TUK', 'IAD', 'AKT', 'KAP') and not f.iptal
        and coalesce((select sum(h.miktar) from public.stk2_hareket h where h.fis_id = f.id), 0)
          + coalesce((select sum(u.miktar) from public.stk2_usta_hareket u where u.fis_id = f.id and u.satir_turu not in ('tuketim', 'fire')), 0) <> 0) z
  union all
  select 'U5', 'kural 4: UST fişinde tahsis azalışı ≠ bu işin tahsisinden verilen; TUK / IAD fişinde tahsis artışı ≠ ihtiyaca dönen iade; KAP''ta tahsis artışı',
    count(*) from (
    select f.id, x.ihtiyac_id from public.stk2_fis f
      cross join lateral (select ihtiyac_id from public.stk_tahsis where fis_id = f.id union select ihtiyac_id from public.stk2_usta_hareket where fis_id = f.id) x
      where f.tur in ('UST', 'TUK', 'IAD', 'KAP') and not f.iptal
        and coalesce((select sum(t.miktar) from public.stk_tahsis t where t.fis_id = f.id and t.ihtiyac_id = x.ihtiyac_id and (f.tur <> 'KAP' or t.miktar > 0)), 0)
          <> coalesce((select sum(case when u.satir_turu = 'ust' then -u.miktar when u.satir_turu = 'iade' and u.iade_hedef = 'ihtiyac' then -u.miktar else 0 end)
                       from public.stk2_usta_hareket u where u.fis_id = f.id and u.ihtiyac_id = x.ihtiyac_id), 0)) z
  union all
  select 'U6', 'kapalı malzeme hesabında açık bakiye (iş: ustada ≠ 0; adım / üretim: tahsis / yolda ≠ 0)', count(*) from (
    select b.atama_id x from public.stk2_usta_bakiye b join public.stk2_atama t on t.id = b.atama_id where t.malzeme_hesabi = 'kapali' and b.miktar <> 0
    union all select d.id from public.stk2_uretim_adim d join public.stk2_ihtiyac i on i.adim_id = d.id
      where d.malzeme_hesabi = 'kapali' and (exists (select 1 from public.stk2_tahsis_bakiye t where t.ihtiyac_id = i.id and t.miktar <> 0)
        or exists (select 1 from public.stk2_yolda_bakiye y where y.ihtiyac_id = i.id and y.miktar <> 0))) z
  union all
  select 'U7', 'sürüm 2 üretimde eski yol izi (eski atama ya da eski rezervasyon bağı)', count(*) from public.stk2_uretim s join public.uretim u on u.id = s.uretim_id
    where nullif(u.rezervasyon_siparis_id, '') is not null or exists (select 1 from public.uretim_atamalari x where x.uretim_id = s.uretim_id)
  union all
  select 'U8', 'usta satırının ihtiyacı işin üretimine / adımına ait değil ya da varyant uyumsuz', count(*) from public.stk2_usta_hareket h
    join public.stk2_atama t on t.id = h.atama_id join public.stk2_ihtiyac i on i.id = h.ihtiyac_id
    where i.sahip_tur <> 'uretim' or i.sahip_id <> t.uretim_id or i.adim_id is distinct from t.adim_id or i.varyant_id <> h.varyant_id
  union all
  select 'U9', 'iptal işin (atama) açık usta bakiyesi ya da teslim adedi işi aşıyor', count(*) from public.stk2_atama t
    where (t.durum = 'iptal' and exists (select 1 from public.stk2_usta_bakiye b where b.atama_id = t.id and b.miktar <> 0)) or t.teslim_adet > t.adet;

-- ───────────────────────────── ERİŞİM ─────────────────────────────
-- A1 / A2 kalıbı: her nesnede ÖNCE üç uygulama rolünden her hak geri alınır, SONRA yalnız gereken verilir. Tablolar oturumlu kullanıcıya
-- yalnız okunur; yazma yalnız yedi kullanıcı işleviyle. İç işlevler (stk2_a3_*) hiçbir uygulama rolüne açılmaz. İstek defteri
-- (stk2_istek) KAPALI kalır (sonuç yalnız stk2_istek_sonuc ile). create or replace edilen A2 işlevlerinin hakları korunur.
do $$
declare
  t text;
  r text;
  roller text[];
begin
  select coalesce(array_agg(rolname order by rolname), '{}') into roller from pg_roles
    where rolname in ('anon', 'authenticated', 'service_role');
  foreach t in array array['stk2_uretim','stk2_uretim_adim','stk2_atama','stk2_usta_hareket','stk2_usta_bakiye','stk2_usta_kaynak_bag',
                           'stk2_uretim_islem'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public', t);
    foreach r in array roller loop execute format('revoke all on public.%I from %I', t, r); end loop;
    if 'authenticated' = any (roller) then
      execute format('grant select on public.%I to authenticated', t);
      execute format('create policy m3_okuma on public.%I for select to authenticated using (true)', t);
    end if;
  end loop;
  foreach r in array roller loop execute format('revoke all on public.stk2_istek from %I', r); end loop;
  foreach t in array array['stk2_uretim_ihtiyac_v','stk2_usta_v','stk2_atama_v','stk2_uretim_v','stk2_uretim_islem_v','stk2_ayirma_oneri_v',
                           'stk2_a3_denetim_v'] loop
    execute format('revoke all on public.%I from public', t);
    foreach r in array roller loop execute format('revoke all on public.%I from %I', t, r); end loop;
    if 'authenticated' = any (roller) then execute format('grant select on public.%I to authenticated', t); end if;
  end loop;
  for t in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and (p.proname like 'stk2_a3%' or p.proname in ('stk2_uretim_baslat','stk2_is_ver','stk2_teslim_al',
             'stk2_iade_al','stk2_aktar','stk2_malzeme_kapat','stk2_uretim_geri_al')) loop
    execute format('revoke all on function %s from public', t);
    foreach r in array roller loop execute format('revoke all on function %s from %I', t, r); end loop;
  end loop;
  if 'authenticated' = any (roller) then
    for t in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
             where n.nspname = 'public' and p.proname in ('stk2_uretim_baslat','stk2_is_ver','stk2_teslim_al','stk2_iade_al','stk2_aktar',
               'stk2_malzeme_kapat','stk2_uretim_geri_al') loop
      execute format('grant execute on function %s to authenticated', t);
    end loop;
  end if;
  foreach t in array array['stk2_usta_hareket_id_seq', 'stk2_usta_kaynak_bag_id_seq'] loop
    execute format('revoke all on sequence public.%I from public', t);
    foreach r in array roller loop execute format('revoke all on sequence public.%I from %I', t, r); end loop;
  end loop;
end $$;

commit;
