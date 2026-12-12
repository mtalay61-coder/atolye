-- M3 — YENİ STOK MODELİ A3: ÜRETİM MALZEMESİ (YALNIZ YEREL SINAMA İÇİN; canlıya / deneme projesine KURULMAZ)
-- Dayanak: stok-v2/tasarim/225-A3-KAPSAM.md (2. sürüm, 12 Aralık; kullanıcı kararları K-A3-1..K-A3-5) ve 220 §3.1–3.3, §4, §5, §6, §8;
-- 221 A3 / A3-R ölçütleri.
--
-- NE KURAR
--   Model sürümü kaydı (stk2_uretim) · üretim adımları (stk2_uretim_adim) · iş / atama (stk2_atama) · USTA DEFTERİ (stk2_usta_hareket
--   + bakiye + kaynak bağı) · kullanıcı işlemi kaydı (stk2_uretim_islem: geri almanın birimi) + işlemin BAĞLI FİŞLERİ
--   (stk2_uretim_islem_fis: bir işlem birden çok fiş yazabilir, hepsi tek sunucu işleminde) · sekiz kullanıcı işlevi:
--   stk2_uretim_baslat ("Üretime başlat": adımlar + ihtiyaç + yalnız AÇIKÇA seçilen depo satırlarıyla AYR), stk2_is_ver ("İşi Ver": atama
--   + UST; tamir / yeniden işleme kaynak işe bağlı AYRI iş), stk2_teslim_al ("Teslim Al": teslim adedi + TÜK (tüketim / fire) + yalnız
--   "Malzeme fiziksel olarak geri geldi" açıkça seçilirse AYRI İAD fişi + son adımda kabul edilen adet kadar MAM (mamul girişi) fişi),
--   stk2_iade_al (bağımsız İAD), stk2_aktar (AKT), stk2_malzeme_kapat (kalan fire / iade + kalan tahsis için ÇÖZ + hesap kapanışı),
--   stk2_is_iptal (iş verme iptali: işin teslim alınmamış kalanı serbest kalır), stk2_uretim_geri_al (işlem birimiyle, bütün bağlı fişleriyle
--   geri alma) · üretim durumu (yeni modelde asıl kayıt; eski aşama / ilerleme alanları aynı işlemde ondan yazılır) · okuma görünümleri
--   (bağlı fişler, geri alma engelleri — çağıranın okuma haklarıyla) · A3 denetimi.
--
-- TEKNİK KARARLAR (225'te açık bırakılan uygulama ayrıntıları; gerekçeleri A3-RAPOR'da)
--   * Model sürümü üretim başına, AYRI tabloda: stk2_uretim satırı olan üretim sürüm 2, olmayan sürüm 1 (stk2_malzeme_modeli). Mevcut
--     `uretim` tablosuna sütun EKLENMEZ (A1 / A2 ilkesi: mevcut tabloların sütunu ve satırı değişmez; yalnız tetikleyici). K-A3-3: yalnız
--     yeni dönemde açılmış, hiç işlem görmemiş üretim sürüm 2'ye alınabilir; eski üretimlerin satırına yazılmaz.
--   * Usta konumu ayrı defterde (stk2_usta_hareket): A1'in fiziksel defteri (stk2_hareket, konum = 'depo') ve A1 denetimi DEĞİŞMEZ.
--     Toplam fiziksel = Σ depo bakiyesi + Σ usta bakiyesi (kural 8). Usta bakiyesi (atama, ihtiyaç) başına: ihtiyaç varyantı belirler,
--     kural 7'nin usta terimi doğrudan ihtiyaca bağlanır.
--   * Bir kullanıcı işlemi = bir istek = BİR VEYA DAHA ÇOK BAĞLI FİŞ (her türden en çok bir: A1'in "istek başına tek fiş" kısıtı
--     "istek + tür başına tek fiş"e genişler). Teslim Al: TÜK (tüketim + fire) + İAD (yalnız açıkça seçilen fiziksel dönüş) + MAM (son adımda
--     mamul girişi) — hepsi aynı işlemde yazılır, biri reddedilirse hiçbiri kalmaz; geri alma hepsini birlikte alır, biri bile sonra
--     kullanıldıysa hiçbirine dokunmaz. Kapanıştaki ÇÖZ satırları KAP fişinde tahsis azaltan satırlardır.
--   * Üretim durumu (220 §8 "iki ayrı durum"un üretim tarafı): ASIL kayıt yeni modelde (stk2_uretim.tamamlanma, stk2_uretim_adim.tamamlanma).
--     Tek hesap (stk2_a3_durum_hesap) hem bunları hem eski listelerin okuduğu uretim.asama / proses_ilerleme / stoga_eklendi_mi alanlarını
--     üretir; durumu değiştirebilen her işlem (geri alma dahil) sonunda aynı işlevle yazar — iki ayrı hesap yok, geri alma durumu da geri
--     getirir. Eski yol bu alanları yine değiştiremez (M2201); yalnız bu işlev, işlem içi bayrakla (stk2.a3_eski) yazar.
--   * İş adedi: bir adımda iptal edilmemiş NORMAL işlerin (adet − iptal edilen kalan) toplamı üretim adedini aşamaz. Kısmi teslim kapasite
--     açmaz; kalan yalnız iş verme iptaliyle (stk2_is_iptal ya da İşi Ver'in geri alınması) serbest kalır. Tamir / yeniden işleme normal
--     toplama girmez: kaynak işe bağlı ayrı iş (tur 'tamir'), toplamı kaynak işin teslim alınan adedini aşamaz; teslimi mamul girişi yapmaz,
--     açıkken adım / üretim tamamlanmaz (eski yolun G1 kuralı).
--   * Kural 7 sınırı GEÇİŞ denetimi olarak: bir işlem bir ihtiyacın karşılanan toplamını (ayrılan + yolda + ustada + tüketilen + fire)
--     ARTIRIYORSA ve sonuç ihtiyacı aşıyorsa ret (aşırı ayırma yok). Fazla verme (K-A3-2, gerekçeli) ve usta arası aktarım fiziksel
--     gerçeği kaydeder, bu sınıra takılmaz; görünüm "fazla verilen"i ayrı sütunda gösterir. Bunun için A2'nin iki iç işlevi
--     (stk2_a2_ihtiyac_kilitle / _denetle) değiştirilir — geri al dosyası A2 gövdesini aynen geri yazar.
--   * Yetki: yeni anahtarlar `uretim.uretim_baslat` (Üretime başlat), `uretim.malzeme_ver` (Ustaya malzeme ver: İşi Ver / İade /
--     Aktar / Kapat / iş verme iptali) ve `uretim.teslim_al` (Üretim teslim al: Teslim Al ve geri alınması; malzeme_ver bunu KAPSAMAZ,
--     teslim_al da genel üretim düzenleme yetkisi VERMEZ — durum yazımı dar izinle, bkz. DURUM YAZIMI İÇİN DAR İZİN) ve
--     `uretim.eksikle_kapat` (Üretimi eksikle kapat ve geri alınması; teslim_al bunu KAPSAMAZ).
--     Ayırma ve çözme satırı varsa ayrıca `stok.ayirma`; geri almada ayrıca `stok.silme`. Mali yetki yok, ücret / tutar yok.
--   * HURDA ile ÜRETİLMEYEN EKSİK ayrı (kullanıcı kararı, 12 Aralık; 226 §10): hurda = yapıldı ve bozuldu — Teslim Al'da sağlamdan ayrı
--     adet + gerekçe + fiziksel akıbet (stk2_uretim_hurda); işin açık kalanını kapatır, iş adedi kapasitesini AÇMAZ (yerine üretim yeni
--     işle değil, eksik olarak görünür), mamul girişi YAZMAZ ve hiçbir stok / usta satırı yazmaz (hammadde yalnız Teslim Al'ın TÜK
--     satırlarıyla bir kez düşer — ikinci düşüş yok). Üretilmeyen eksik = eksik − hurda; ikisi ayrı sütun.
--   * EKSİKLE KAPATMA (stk2_uretim_eksikle_kapat): ayrı yetki, gerekçe zorunlu, açık iş / tamir yokken; ekranın gördüğü sayılar sunucunun
--     hesabıyla aynı olmalı (bayat ekran reddi). Kullanıcı (auth.uid), sunucu zamanı ve planlanan / sağlam / hurda / üretilmeyen ayrı
--     kaydedilir (stk2_uretim_kapanis). Durum "Tamamlandı" OLMAZ: ayrı değer (eski aşama "Eksikle kapandı", stoğa eklendi işareti false;
--     eski liste filtreleri için uyumluluk görünümü stk2_uretim_liste_v). Malzeme hesabını KAPATMAZ: ustadaki malzeme ayrıca İade / Aktar /
--     Kapat (fire satırı gerekçeyle) ile sonuçlanır. Siparişe dokunmaz.
-- A1 / A2 NESNELERİNDE DEĞİŞEN (hepsi geri al dosyasında A2 hâline döner; şema dökümüyle ölçülür)
--   stk2_fis.tur ve stk2_istek.islem denetimleri yeni değerlerle genişler · stk2_a2_ihtiyac_kilitle / _denetle (kural 7 usta terimi) ·
--   stk2_istek_sonuc (A3 işlem türleri için yetki + iki alan: islem_id, uretim_id) · stk2_ihtiyac_v'nin eksik sütunu usta terimini içerir ·
--   stk2_fis'e A3 fişi koruma tetikleyicisi.
-- MEVCUT (CANLIDA OLAN) İŞLEVDE DEĞİŞEN: YALNIZ b3a_yazma_koru'ya TEK DAR İSTİSNA (uretim + UPDATE + bu işlemin durum izni; bkz. DURUM
--   YAZIMI İÇİN DAR İZİN). Önkoşul: gövde bilinen sürümde (e415abc3…). Özgün gövde yedeklenir, geri al aynen geri yazar ve parmak izini ölçer.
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
  -- Canlı eski yazma koruması (b3a_yazma_koru) bilinen sürümde olmalı: M3 ona TEK dar istisna ekler (aşağıda), geri al özgün gövdeyi
  -- yedekten aynen geri yazar. Başka bir sürümün üstüne yazılmasın.
  if to_regprocedure('public.b3a_yazma_koru()') is null
     or md5(pg_get_functiondef('public.b3a_yazma_koru()'::regprocedure)) is distinct from 'e415abc32780664b561bfd48a14d7f6c' then
    raise exception 'M3 önkoşulu: b3a_yazma_koru beklenen sürümde değil — kurulum yapılmadı (dar istisna yalnız bilinen gövdeye eklenir)';
  end if;
end $$;

-- ───────────────────────────── A1 DENETİMLERİNİN GENİŞLETİLMESİ ─────────────────────────────
-- Fiş türleri: UST (ustaya teslim), TUK (Teslim Al: tüketim + fire + gelen iade), IAD (iade al), AKT (usta / iş arası aktarım),
-- KAP (malzeme hesabını kapat: kalan fire / iade + kalan tahsisin çözülmesi), YCZ (bayat alış kaleminde tek yolda bağının çözülmesi; bkz. 8). "Üretime başlat"ın ayırması olağan AYR fişidir.
alter table public.stk2_fis drop constraint stk2_fis_tur_check;
alter table public.stk2_fis add constraint stk2_fis_tur_check
  check (tur in ('GIR', 'CIK', 'TRF', 'SAY', 'ACL', 'ACD', 'AYR', 'COZ', 'DEV', 'YOL', 'ALG', 'UST', 'TUK', 'IAD', 'AKT', 'KAP', 'MAM', 'YCZ'));
alter table public.stk2_istek drop constraint stk2_istek_islem_check;
alter table public.stk2_istek add constraint stk2_istek_islem_check
  check (islem in ('fis', 'geri_al', 'tahsis', 'tahsis_transfer', 'yolda', 'esleme', 'kabul', 'kabul_tartim', 'kabul_sayim', 'kabul_onay',
                   'uretim_baslat', 'is_ver', 'teslim_al', 'iade_al', 'aktar', 'malzeme_kapat', 'is_iptal', 'uretim_geri_al', 'eksikle_kapat',
                   'yolda_bayat_coz'));
-- Çok fişli işlem: A1'in istek başına (ve geri alma isteği başına) TEK fiş kısıtı, istek + TÜR başına tek fişe genişler. A1 / A2 yazıcıları
-- işlem başına yine tek fiş yazar (davranış aynı); yalnız A3 işlemleri bir istekte farklı türden birden çok bağlı fiş yazar / geri alır.
alter table public.stk2_fis drop constraint stk2_fis_istek_key;
alter table public.stk2_fis add constraint stk2_fis_istek_tur_key unique (istek, tur);
alter table public.stk2_fis drop constraint stk2_fis_iptal_istek_key;
alter table public.stk2_fis add constraint stk2_fis_iptal_istek_tur_key unique (iptal_istek, tur);

-- ───────────────────────────── MODEL SÜRÜMÜ, ADIM, ATAMA ─────────────────────────────
-- Satırı olan üretim sürüm 2. Yalnız stk2_uretim_baslat yazar. Silinmez (üretim satırı da silinemez: yabancı anahtar + tetikleyici).
create table public.stk2_uretim (
  uretim_id text primary key references public.uretim (id),
  donem_id text not null references public.stk2_donem (id),
  malzeme_modeli int not null default 2 check (malzeme_modeli = 2),
  durum text not null default 'acik' check (durum in ('acik', 'iptal')),
  malzeme_hesabi text not null default 'acik' check (malzeme_hesabi in ('acik', 'kapali')),
  -- Üretim durumu (asıl kayıt): bütün adımlar tamamlanınca dolar (stk2_a3_durum_hesap); boş = sürüyor. Malzeme hesabından AYRI.
  tamamlanma timestamptz,
  -- Eksikle kapanma (asıl kayıt; durum hesabından): geçerli "Üretimi eksikle kapat" işleminin zamanı; boş = kapatılmadı. tamamlanma ile
  -- birlikte dolu olamaz (eksikle kapanan üretim tamamlanmış SAYILMAZ).
  eksikle_kapanma timestamptz,
  olusturma timestamptz not null default now(),
  guncelleme timestamptz not null default now(),
  check (tamamlanma is null or eksikle_kapanma is null)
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
  -- Adım üretim durumu: normal işlerin teslim alınan toplamı üretim adedine ulaştı ve açık tamir yok (stk2_a3_durum_hesap).
  tamamlanma timestamptz,
  olusturma timestamptz not null default now(),
  unique (uretim_id, sira)
);

-- İş: adımın bir ustaya verilen parçası. personel_id = cari kimliği (ad yalnız gösterim; ücret / tutar BU TABLODA YOK).
-- Üretim durumu (adet, teslim) ve malzeme hesabı AYRI alanlar (220 §8 "iki ayrı durum").
-- tur: 'normal' (adımın üretim adedine sayılır) | 'tamir' (kaynak işe bağlı yeniden işleme; normal toplama girmez).
-- iptal_adet: iş verme iptaliyle serbest bırakılan kalan (stk2_is_iptal). hurda_adet: Teslim Al'da sağlamdan ayrı kabul edilen hurda
-- (yalnız normal işte; kapasite açmaz). Açık kalan = adet − teslim_adet − iptal_adet − hurda_adet.
-- durum: verildi (açık kalan var) · teslim_alindi (tamamı teslim) · kapandi (kalanı iptal edildi) · iptal (İşi Ver geri alındı).
create table public.stk2_atama (
  id text primary key default ('atm-' || replace(gen_random_uuid()::text, '-', '')),
  donem_id text not null references public.stk2_donem (id),
  uretim_id text not null references public.stk2_uretim (uretim_id),
  adim_id text not null references public.stk2_uretim_adim (id),
  personel_id text not null check (btrim(personel_id) <> ''),
  tur text not null default 'normal' check (tur in ('normal', 'tamir')),
  kaynak_atama_id text references public.stk2_atama (id),
  adet numeric not null check (adet > 0),
  teslim_adet numeric not null default 0 check (teslim_adet >= 0),
  iptal_adet numeric not null default 0 check (iptal_adet >= 0),
  hurda_adet numeric not null default 0 check (hurda_adet >= 0),
  durum text not null default 'verildi' check (durum in ('verildi', 'teslim_alindi', 'kapandi', 'iptal')),
  malzeme_hesabi text not null default 'acik' check (malzeme_hesabi in ('acik', 'kapali')),
  olusturma timestamptz not null default now(),
  guncelleme timestamptz not null default now(),
  check (teslim_adet + iptal_adet + hurda_adet <= adet),
  check (tur = 'normal' or hurda_adet = 0),
  check ((tur = 'tamir') = (kaynak_atama_id is not null))
);
create index stk2_atama_adim on public.stk2_atama (adim_id);
create index stk2_atama_uretim on public.stk2_atama (uretim_id);
create index stk2_atama_kaynak on public.stk2_atama (kaynak_atama_id) where kaynak_atama_id is not null;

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

-- Kullanıcı işlemi: geri almanın birimi (bir istek = bir işlem = sıfır, bir ya da daha çok BAĞLI fiş + fiş dışı durum değişiklikleri).
-- fis_id = işlemin ilk (ana) fişi (eski okuyucular için); bütün fişler stk2_uretim_islem_fis'te.
create table public.stk2_uretim_islem (
  id text primary key default ('uis-' || replace(gen_random_uuid()::text, '-', '')),
  donem_id text not null references public.stk2_donem (id),
  istek text not null unique references public.stk2_istek (istek),
  tur text not null check (tur in ('baslat', 'is_ver', 'teslim_al', 'iade_al', 'aktar', 'kapat', 'is_iptal', 'eksikle_kapat')),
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

-- İşlemin bağlı fişleri: her fiş en çok bir işleme bağlı; sıra yazılış sırası. Geri alma bu listenin TAMAMINI birlikte alır.
create table public.stk2_uretim_islem_fis (
  islem_id text not null references public.stk2_uretim_islem (id),
  fis_id text primary key references public.stk2_fis (id),
  donem_id text not null references public.stk2_donem (id),
  sira int not null check (sira > 0),
  unique (islem_id, sira)
);

-- HURDA KAYDI (Teslim Al'ın parçası): bozulan adedin fiziksel akıbeti. Stok / usta satırı YOK (hammadde TÜK'te bir kez düşer); geçerliliği
-- bağlı işlemin geçerliliğidir (işlem geri alınınca kayıt geçersiz, satır değişmez). gerekce = neden bozuldu; akibet = hurda parça ne oldu
-- (ör. ayrıldı / imha edildi / atölyede bekliyor — serbest metin; sabit liste kararı yok).
create table public.stk2_uretim_hurda (
  islem_id text primary key references public.stk2_uretim_islem (id),
  donem_id text not null references public.stk2_donem (id),
  uretim_id text not null references public.stk2_uretim (uretim_id),
  atama_id text not null references public.stk2_atama (id),
  adim_id text not null references public.stk2_uretim_adim (id),
  adet numeric not null check (adet > 0),
  gerekce text not null check (btrim(gerekce) <> ''),
  akibet text not null check (btrim(akibet) <> ''),
  olusturma timestamptz not null default now()
);
create index stk2_uretim_hurda_atama on public.stk2_uretim_hurda (atama_id);

-- EKSİKLE KAPANIŞ KAYDI: "Üretimi eksikle kapat" işleminin sayıları (kapatma anındaki sunucu hesabı) + gerekçe + kullanıcı + sunucu zamanı.
-- Geçerliliği bağlı işlemin geçerliliğidir (geri alınınca kayıt geçersiz; satır değişmez).
create table public.stk2_uretim_kapanis (
  islem_id text primary key references public.stk2_uretim_islem (id),
  donem_id text not null references public.stk2_donem (id),
  uretim_id text not null references public.stk2_uretim (uretim_id),
  planlanan numeric not null check (planlanan > 0),
  saglam numeric not null check (saglam >= 0),
  hurda numeric not null check (hurda >= 0),
  uretilmeyen numeric not null check (uretilmeyen >= 0),
  gerekce text not null check (btrim(gerekce) <> ''),
  olusturan uuid default auth.uid(),
  olusturma timestamptz not null default now(),
  check (saglam < planlanan)
);
create index stk2_uretim_kapanis_uretim on public.stk2_uretim_kapanis (uretim_id);

-- Defter yazma koruması (A2 tetikleyici işlevi; izinli güncelleme alanları argümanda).
create trigger stk2_a2_defter_koru before insert or update or delete on public.stk2_uretim
  for each row execute function public.stk2_a2_defter_koru('durum,malzeme_hesabi,tamamlanma,eksikle_kapanma,guncelleme');
create trigger stk2_a2_defter_koru before insert or update or delete on public.stk2_uretim_adim
  for each row execute function public.stk2_a2_defter_koru('malzeme_hesabi,tamamlanma');
create trigger stk2_a2_defter_koru before insert or update or delete on public.stk2_atama
  for each row execute function public.stk2_a2_defter_koru('teslim_adet,iptal_adet,hurda_adet,durum,malzeme_hesabi,guncelleme');
create trigger stk2_a2_defter_koru before insert or update or delete on public.stk2_usta_hareket
  for each row execute function public.stk2_a2_defter_koru('iptal,iptal_zamani');
create trigger stk2_a2_defter_koru before insert or update or delete on public.stk2_usta_bakiye
  for each row execute function public.stk2_a2_defter_koru('miktar');
create trigger stk2_a2_defter_koru before insert or update or delete on public.stk2_usta_kaynak_bag
  for each row execute function public.stk2_a2_defter_koru('cozuldu,cozulme_zamani');
create trigger stk2_a2_defter_koru before insert or update or delete on public.stk2_uretim_islem
  for each row execute function public.stk2_a2_defter_koru('iptal,iptal_zamani,iptal_istek');
create trigger stk2_a2_defter_koru before insert or update or delete on public.stk2_uretim_islem_fis
  for each row execute function public.stk2_a2_defter_koru('');
create trigger stk2_a2_defter_koru before insert or update or delete on public.stk2_uretim_hurda
  for each row execute function public.stk2_a2_defter_koru('');
create trigger stk2_a2_defter_koru before insert or update or delete on public.stk2_uretim_kapanis
  for each row execute function public.stk2_a2_defter_koru('');

-- BAYAT KALEM ÇÖZME BELGESİ (YCZ fişinin ayrıntısı; bkz. 8): hangi bağ, hangi eşleme, eşlemenin izi ile kalemin o anki izi (bayatlık
-- kanıtı), çözülen ana miktar ve gerekçe. Geçerliliği fişin geçerliliğidir (fiş geri alınınca belge geçersiz sayılır, satır değişmez).
create table public.stk2_yolda_coz_belge (
  fis_id text primary key references public.stk2_fis (id),
  donem_id text not null references public.stk2_donem (id),
  alis_kalem_id text not null,
  ihtiyac_id text not null references public.stk2_ihtiyac (id),
  esleme_id bigint not null references public.stk2_kalem_esleme (id),
  esleme_iz text not null,
  kalem_iz text not null,
  miktar numeric not null check (miktar > 0),
  gerekce text not null check (btrim(gerekce) <> ''),
  olusturan uuid default auth.uid(),
  olusturma timestamptz not null default now(),
  check (esleme_iz <> kalem_iz)
);
create index stk2_yolda_coz_belge_kalem on public.stk2_yolda_coz_belge (alis_kalem_id);
create trigger stk2_a2_defter_koru before insert or update or delete on public.stk2_yolda_coz_belge
  for each row execute function public.stk2_a2_defter_koru('');

-- ───────────────────────────── ESKİ YOL ↔ SÜRÜM 2 (mevcut iki tabloya tetikleyici) ─────────────────────────────
-- Sürüm 2 üretimde eski yol: atama ekleyemez / değiştiremez / silemez; üretim satırının malzeme ve ilerleme alanlarını (ürün, adet,
-- bedenler, aşama, proses ilerlemesi, stoğa ekleme, rezervasyon bağı, ambalaj) değiştiremez; satırı silemez. Not, termin, ad gibi
-- gösterim alanları serbest (Tanımlar'daki ad değişikliği eski tetikleyiciyle üretim satırına yazabilsin). D0'da ve sürüm 1 üretimde
-- hiçbir şey yapmaz. Üretim satırı PAYLAŞIMLI kilitlenir (atama yolunda): "Üretime başlat" aynı satırı ÖZEL kilitleyip eski atama
-- olmadığını doğrular → ikisi birlikte kabul edilemez.
-- Tek istisna: aşama / proses ilerlemesi / stoğa ekleme alanlarını YALNIZ stk2_a3_durum_yaz (yeni modelin durumundan) yazar; işlem içi
-- bayrak stk2.a3_eski = '1' iken bu üç alan serbest, öteki malzeme alanları yine korunur.
create function public.stk2_a3_eski_uretim_koru() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_donem text;
  v_uretim text;
  v_alan text;
  v_izin text;
begin
  -- Dar durum izni (stk2_a3_durum_izin; b3a'nın tek istisnası) varken bu tetikleyici DAHA SIKI: yalnız izindeki üretim satırı, yalnız
  -- UPDATE ve yalnız üç durum alanı. İzin satırı yalnız stk2_a3_durum_yaz'ın tek deyimi süresince vardır.
  if tg_table_name = 'uretim' then
    select z.uretim_id into v_izin from public.stk2_a3_durum_izin z where z.pid = pg_backend_pid() and z.xact = pg_current_xact_id();
    if v_izin is not null then
      if tg_op = 'UPDATE' then
        select string_agg(k, ', ' order by k) into v_alan from jsonb_object_keys(to_jsonb(new)) k
          where k not in ('asama', 'proses_ilerleme', 'stoga_eklendi_mi') and (to_jsonb(new) -> k) is distinct from (to_jsonb(old) -> k);
      end if;
      if tg_op <> 'UPDATE' or old.id is distinct from v_izin or new.id is distinct from v_izin or v_alan is not null then
        raise exception 'Durum yazım izni yalnız % üretiminin aşama / ilerleme / stoğa ekleme alanlarını kapsar — % reddedildi (%)',
          public.stk2_a3_uretim_ad(v_izin), tg_op, coalesce(v_alan, 'başka satır') using errcode = 'M2201';
      end if;
      return new;
    end if;
  end if;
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
    'stoga_eklendi_mi', 'rezervasyon_siparis_id', 'ambalaj']) k where (to_jsonb(new) -> k) is distinct from (to_jsonb(old) -> k)
    and not (coalesce(current_setting('stk2.a3_eski', true), '') = '1' and k in ('asama', 'proses_ilerleme', 'stoga_eklendi_mi'));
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

-- A3 fişi (UST / TUK / IAD / AKT / KAP / MAM) yalnız stk2_uretim_geri_al ile geri alınır: A2'nin stk2_geri_al'ı usta defterini bilmez.
-- İşlem içi bayrak stk2.a3_geri. Ret, başka yolun bütün yazmalarıyla birlikte geri döner (tek işlem).
create function public.stk2_a3_fis_koru() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not old.iptal and new.iptal and old.tur in ('UST', 'TUK', 'IAD', 'AKT', 'KAP', 'MAM')
     and coalesce(current_setting('stk2.a3_geri', true), '') <> '1' then
    raise exception 'Fiş % üretim malzeme fişi: yalnız "üretim işlemini geri al" ile geri alınır (usta defteri birlikte döner) — kayıt yapılmadı', old.no
      using errcode = 'M2230';
  end if;
  -- YCZ (bayat kalem bağ çözme) olağan geri alma ile geri alınır; ek koşullar: YOL / ALG gibi mal kabul yetkisi, ve çözülen bağın eşlemesi
  -- HÂLÂ kalemin geçerli eşlemesi olmalı (arada yeniden eşlenmişse eski eşlemeye bağ geri açılmaz: başka varyanta / miktara dayanırdı).
  if not old.iptal and new.iptal and old.tur = 'YCZ' then
    perform public.stk2_yetki(array['stok'], 'mal_kabul');
    if exists (select 1 from public.stk2_yolda_coz_belge b join public.stk2_kalem_esleme e on e.id = b.esleme_id
               where b.fis_id = old.id and not e.gecerli) then
      raise exception 'Fiş % geri alınamaz: kalem bu çözmeden sonra yeniden eşlendi — bağ eski eşlemeye geri açılmaz (gerekirse yeni bağ kurun)', old.no
        using errcode = 'M2274';
    end if;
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
-- 'tah' (a ihtiyaç, b depo, c varyant|ürün). Satır tablosu: yazılacak her defter satırı (işaretli ana miktar); grup = hangi fişe yazılacağı
-- (çok fişli işlemde fiş türü; tek fişli işlemde boş).
create function public.stk2_a3_hazirla() returns void
language plpgsql volatile security definer set search_path = public, pg_temp as $$
begin
  create temp table if not exists stk2_a3_anahtar (tur text, a text, b text, c text) on commit drop;
  truncate pg_temp.stk2_a3_anahtar;
  create temp table if not exists stk2_a3_satir (sira int, defter text, ihtiyac_id text, atama_id text, varyant_id text, urun_id text,
    depo_id text, satir_turu text, kaynak_depo_id text, iade_depo_id text, iade_hedef text, gerekce text, girilen numeric, birim_id text,
    katsayi numeric, ana numeric, grup text) on commit drop;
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

-- Fiş yazar: satır tablosundaki (p_grup verildiyse yalnız o grubun) her satırı kendi defterine, kural 2'yi ara adımda da koruyan
-- sırayla: tahsis azaltan → depo azaltan → usta azaltan → usta artıran → depo artıran → tahsis artıran. Kilitler çağıranca alınmıştır.
-- Çok fişli işlemde her fiş aynı istekle, farklı türle açılır (stk2_fis_istek_tur_key); hepsi aynı veritabanı işleminde.
create function public.stk2_a3_fis_yaz(p_tur text, p_donem text, p_istek text, p_aciklama text, p_grup text default null) returns public.stk2_fis
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  f public.stk2_fis;
  s record;
  v_h int := 0;
  v_t int := 0;
  v_u int := 0;
begin
  f := public.stk2_a2_fis_ac(p_tur, p_donem, p_istek, null, null, null, p_aciklama);
  for s in select * from pg_temp.stk2_a3_satir where p_grup is null or grup = p_grup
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

-- İşlemin bağlı fişlerini kaydeder (yazılış sırasıyla). fis_id dizisindeki boşlar atlanır.
create function public.stk2_a3_islem_fis(p_islem text, p_donem text, p_fisler text[]) returns void
language plpgsql volatile security definer set search_path = public, pg_temp as $$
begin
  perform set_config('stk2.yaz', '1', true);
  insert into public.stk2_uretim_islem_fis (islem_id, fis_id, donem_id, sira)
    select p_islem, x.f, p_donem, row_number() over (order by x.o) from unnest(p_fisler) with ordinality x(f, o) where x.f is not null;
end $$;

-- ───────────────────────────── DURUM YAZIMI İÇİN DAR İZİN (canlı b3a korumasına tek istisna) ─────────────────────────────
-- Sorun: eski listelerin okuduğu uretim.asama / proses_ilerleme / stoga_eklendi_mi alanlarını durum hesabı yazar (Q-E1). Canlı b3a
-- koruması (deyim düzeyi, uretim dahil 15 tabloda) oturumlu hesabın HERHANGİ bir modülde kaydetme / düzenleme / silme yetkisi olmasını
-- ister; yalnız "Üretim teslim al" (uretim.teslim_al) taşıyan bir kullanıcının teslimi bu yüzden reddedilirdi. O kullanıcıya genel
-- düzenleme yetkisi VERMEDEN ve b3a'yı topluca gevşetmeden çözüm:
--   * İzin satırı: yalnız stk2_a3_durum_yaz yazar, tek UPDATE deyiminin hemen önünde; deyimden hemen sonra siler. Satır (sunucu süreci,
--     işlem kimliği, üretim) ile anahtarlıdır: başka bağlantı ya da başka işlem onu görmez; aynı işlemin sonraki deyimleri de görmez (silindi).
--     Tabloya hiçbir uygulama rolünün hakkı yok (ERİŞİM bloğu), yalnız tanımlayıcı haklı işlev yazar.
--   * b3a istisnası YALNIZ: tablo uretim + işlem UPDATE + bu işlemin izin satırı var. Öteki 14 tablo, INSERT / DELETE ve izin dışı her
--     UPDATE eskisi gibi denetlenir.
--   * Satır koruması (stk2_a3_eski_uretim_koru) izin varken daha DAR: yalnız izindeki üretim satırı ve yalnız üç durum alanı değişebilir;
--     başka satır / alan değişirse ret (M2201). Not, termin gibi gösterim alanları da izinle değişemez.
--   * İstemci sürüm kapısı (stk_istemci_koru, AT001) ve öteki satır korumaları DEĞİŞMEZ: başlıksız / eski istemci yine reddedilir.
-- Kural yetkisi işlevin kendisinde kalır: Teslim Al uretim.teslim_al, İşi Ver uretim.malzeme_ver ... ister (stk2_yetki); izin yalnız
-- o denetimden geçmiş sunucu işleminin kendi durum yazımını kapsar. Yönetici erişimi (postgres / servis rolü) bu korumanın dışında.
create table public.stk2_a3_durum_izin (
  pid int not null,
  xact xid8 not null,
  uretim_id text not null,
  primary key (pid, xact)
);

-- Özgün b3a gövdesi (geri al dosyası bunu AYNEN geri yazar; satır sonları dahil — parmak izi e415abc3…).
create table public.stk2_a3_b3a_yedek (
  id text primary key check (id = 'tekil'),
  prosrc text not null,
  iz text not null
);
insert into public.stk2_a3_b3a_yedek (id, prosrc, iz)
  select 'tekil', p.prosrc, md5(pg_get_functiondef(p.oid)) from pg_proc p where p.oid = 'public.b3a_yazma_koru()'::regprocedure;

-- b3a: özgün gövde + tek istisna (yetki denetiminden ÖNCE, jwt denetiminden SONRA). Başka hiçbir satır değişmez.
create or replace function public.b3a_yazma_koru() returns trigger
language plpgsql security definer set search_path to 'public' as $b3a$
  declare
    v_mod text[] := array['tanimlar', 'stok', 'uretim', 'siparis', 'cari', 'fisler', 'muhasebe'];
  begin
    if auth.jwt() is null or coalesce(auth.jwt() ->> 'role', '') <> 'authenticated' then
      return null;
    end if;
    -- M3 (yeni stok modeli A3) dar istisnası: üretim durumunun eski alanlarını yalnız stk2_a3_durum_yaz, kendi yetki denetiminden geçmiş
    -- sunucu işlemi içinde ve tek deyim için yazar (stk2_a3_durum_izin). Satır koruması yalnız üç durum alanına izin verir.
    if tg_table_name = 'uretim' and tg_op = 'UPDATE'
       and exists (select 1 from public.stk2_a3_durum_izin z where z.pid = pg_backend_pid() and z.xact = pg_current_xact_id()) then
      return null;
    end if;
    if public.yetki_var_mi(v_mod, 'kaydetme') or public.yetki_var_mi(v_mod, 'duzenleme') or public.yetki_var_mi(v_mod, 'silme') then
      return null;
    end if;
    raise exception 'Bu işlem için yetkiniz yok: hesap ERP kullanıcı listesinde değil ya da hiçbir modülde yazma yetkisi yok (tablo %, %). Hiçbir şey değişmedi.',
      tg_table_name, tg_op using errcode = '42501';
  end $b3a$;

-- ÜRETİM DURUMU — TEK HESAP (asıl kayıt yeni modelde; eski alanlar bundan türetilir). Salt okur.
--   hedef = üretim adedi (uretim.adet; sürüm 2'de eski yol değiştiremez).
--   adım tamam = normal işlerin (iptal edilmemiş) teslim alınan toplamı ≥ hedef VE adımda açık tamir yok (eski yolun G1 kuralı).
--     tamamlanma = adımın işlerindeki geçerli son teslim / iş iptali işleminin zamanı (durumdan türetilir: geri alma aynı sonucu verir).
--   üretim tamam = üretim iptal değil, en az bir adım var ve bütün adımlar tamam; tamamlanma = adımların en geç tamamlanması.
--   eski alanlar: asama = 'Tamamlandı' | son geçerli teslimin adımının proses adı | 'Planlandı'; proses_ilerleme = adım başına
--     {proses, sira, tamamlandiMi, tamamlanmaTarihi, personelId: null, stk2AdimId} (eski okuyucunun beklediği adım nesnesi; iş ayrıntısı
--     eski atama tablosuna YAZILMAZ — U7); stoga_eklendi_mi = üretim tamam (eski yolda "üretim kapandı" işareti; mamul girişi ayrıca
--     her son adım tesliminde MAM fişiyle yapılır). İptal üretim: başlatma öncesi hâl (Planlandı, [], false).
--   EKSİKLE KAPANAN üretim (geçerli eksikle_kapat işlemi; tamamlanmamışsa): tamamlandi = false, kapanis = 'eksikle', eksikle_kapanma =
--     işlemin zamanı; eski alanlar: asama = 'Eksikle kapandı' (ASLA 'Tamamlandı'), proses_ilerleme = adımların GERÇEK hâli (tamamlanmayan
--     adım tamamlandiMi = false kalır), stoga_eklendi_mi = false (eski yolda "üretim kapandı / Üretildi" anlamına gelir: sipariş özeti ve
--     planlama onu tamamlanmış sayardı — eksik sessizce tamam sayılmasın). Eski liste filtrelerinin bu değeri tanımaması stk2_uretim_liste_v
--     (uyumluluk görünümü) ile çözülür; eski alan "Tamamlandı"ya çevrilmez.
create function public.stk2_a3_durum_hesap(p_uretim text) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  u public.stk2_uretim;
  v_hedef numeric;
  v_prosesler jsonb;
  v_adimlar jsonb;
  v_tamam boolean;
  v_tamamlanma timestamptz;
  v_asama text;
  v_eksikle timestamptz;
begin
  select * into u from public.stk2_uretim where uretim_id = p_uretim;
  if not found then return null; end if;
  if u.durum = 'iptal' then
    return jsonb_build_object('tamamlandi', false, 'tamamlanma', null,
      'adimlar', coalesce((select jsonb_agg(jsonb_build_object('id', d.id, 'tamamlanma', null) order by d.sira) from public.stk2_uretim_adim d
                           where d.uretim_id = p_uretim), '[]'::jsonb),
      'asama', 'Planlandı', 'proses_ilerleme', '[]'::jsonb, 'stoga_eklendi_mi', false, 'kapanis', null, 'eksikle_kapanma', null);
  end if;
  select coalesce(adet, 0) into v_hedef from public.uretim where id = p_uretim;
  select coalesce(veri -> 'prosesler', '[]'::jsonb) into v_prosesler from public.tanimlar where id = 'tekil';
  with ad as (
    select d.id, d.sira, d.proses_id,
      coalesce((select x ->> 'ad' from jsonb_array_elements(coalesce(v_prosesler, '[]'::jsonb)) x where x ->> 'id' = d.proses_id limit 1), d.proses_id) as ad,
      coalesce((select sum(a.teslim_adet) from public.stk2_atama a where a.adim_id = d.id and a.tur = 'normal' and a.durum <> 'iptal'), 0) as teslim,
      exists (select 1 from public.stk2_atama a where a.adim_id = d.id and a.tur = 'tamir' and a.durum <> 'iptal'
              and a.teslim_adet + a.iptal_adet + a.hurda_adet < a.adet) as acik_tamir,
      (select max(e.olusturma) from public.stk2_uretim_islem e join public.stk2_atama a on a.id = e.atama_id
        where a.adim_id = d.id and not e.iptal and e.tur in ('teslim_al', 'is_iptal') and e.adet > 0) as son
    from public.stk2_uretim_adim d where d.uretim_id = p_uretim
  ), t as (
    select ad.*, (v_hedef > 0 and ad.teslim >= v_hedef and not ad.acik_tamir) as tamam from ad
  )
  select jsonb_agg(jsonb_build_object('id', t.id, 'sira', t.sira, 'ad', t.ad, 'tamam', t.tamam,
           'tamamlanma', case when t.tamam then t.son end) order by t.sira),
         count(*) > 0 and bool_and(t.tamam), max(case when t.tamam then t.son end)
    into v_adimlar, v_tamam, v_tamamlanma from t;
  v_tamam := coalesce(v_tamam, false);
  if not v_tamam then v_tamamlanma := null; end if;
  select coalesce((select x ->> 'ad' from jsonb_array_elements(coalesce(v_adimlar, '[]'::jsonb)) x where x ->> 'id' = a.adim_id), a.adim_id)
    into v_asama
    from public.stk2_uretim_islem e join public.stk2_atama a on a.id = e.atama_id
    where e.uretim_id = p_uretim and not e.iptal and e.tur = 'teslim_al' and e.adet > 0
    order by e.olusturma desc, e.id desc limit 1;
  if not v_tamam then
    select max(e.olusturma) into v_eksikle from public.stk2_uretim_islem e
      where e.uretim_id = p_uretim and e.tur = 'eksikle_kapat' and not e.iptal;
  end if;
  return jsonb_build_object('tamamlandi', v_tamam, 'tamamlanma', v_tamamlanma, 'adimlar', coalesce(v_adimlar, '[]'::jsonb),
    'kapanis', case when v_tamam then 'tamamlandi' when v_eksikle is not null then 'eksikle' end, 'eksikle_kapanma', v_eksikle,
    'asama', case when v_tamam then 'Tamamlandı' when v_eksikle is not null then 'Eksikle kapandı' else coalesce(v_asama, 'Planlandı') end,
    'proses_ilerleme', coalesce((select jsonb_agg(jsonb_build_object('proses', x ->> 'ad', 'sira', (x ->> 'sira')::int,
        'tamamlandiMi', (x ->> 'tamam')::boolean,
        'tamamlanmaTarihi', case when (x ->> 'tamam')::boolean
          then to_char((x ->> 'tamamlanma')::timestamptz at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') end,
        'personelId', null, 'stk2AdimId', x ->> 'id') order by (x ->> 'sira')::int)
      from jsonb_array_elements(coalesce(v_adimlar, '[]'::jsonb)) x), '[]'::jsonb),
    'stoga_eklendi_mi', v_tamam);
end $$;

-- Durumu yazar: yeni modelin alanları + eski listelerin üç alanı (yalnız değiştiyse). Eski satıra yazma DAR İZİNLE yapılır (yukarıda):
-- b3a genel yazma yetkisi istemez, ama istemci sürüm kapısı (AT001) ve öteki satır korumaları geçerlidir. (Önceki tur: genel yetkisi
-- olmayan hesap burada M2260 ile durduruluyordu — yetki ayrımı kararıyla kaldırıldı.) Kilit: üretim satırı çağıranca alınmıştır.
create function public.stk2_a3_durum_yaz(p_uretim text) returns void
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  h jsonb;
  x jsonb;
  o record;
begin
  h := public.stk2_a3_durum_hesap(p_uretim);
  if h is null then return; end if;
  perform set_config('stk2.yaz', '1', true);
  update public.stk2_uretim set tamamlanma = (h ->> 'tamamlanma')::timestamptz, eksikle_kapanma = (h ->> 'eksikle_kapanma')::timestamptz,
      guncelleme = now()
    where uretim_id = p_uretim and (tamamlanma is distinct from (h ->> 'tamamlanma')::timestamptz
      or eksikle_kapanma is distinct from (h ->> 'eksikle_kapanma')::timestamptz);
  for x in select value from jsonb_array_elements(h -> 'adimlar') loop
    update public.stk2_uretim_adim set tamamlanma = (x ->> 'tamamlanma')::timestamptz
      where id = x ->> 'id' and tamamlanma is distinct from (x ->> 'tamamlanma')::timestamptz;
  end loop;
  select asama, proses_ilerleme, stoga_eklendi_mi into o from public.uretim where id = p_uretim;
  if o.asama is distinct from h ->> 'asama' or o.proses_ilerleme is distinct from h -> 'proses_ilerleme'
     or o.stoga_eklendi_mi is distinct from (h ->> 'stoga_eklendi_mi')::boolean then
    -- Dar izin (yukarıdaki blok): yalnız bu deyim için; satır koruması yalnız bu üretimin üç durum alanına izin verir.
    insert into public.stk2_a3_durum_izin (pid, xact, uretim_id) values (pg_backend_pid(), pg_current_xact_id(), p_uretim);
    perform set_config('stk2.a3_eski', '1', true);
    update public.uretim set asama = h ->> 'asama', proses_ilerleme = h -> 'proses_ilerleme', stoga_eklendi_mi = (h ->> 'stoga_eklendi_mi')::boolean
      where id = p_uretim;
    perform set_config('stk2.a3_eski', '', true);
    delete from public.stk2_a3_durum_izin where pid = pg_backend_pid() and xact = pg_current_xact_id();
  end if;
end $$;

-- TAMİR ↔ STOKTAKİ MAMUL (kullanıcı kararı, 12 Aralık: "stoktan çıkan mamul tamire veriliyorsa bağlı çıkış / aktarım belgesi oluşsun;
-- bu yol tamamlanana kadar stoktaki mamulü tamire verme işlemi açıkça reddedilsin; dönüş ikinci üretim girişi sayılmasın").
-- Bağlı çıkış / dönüş belgesi henüz YOK (öneri: 226 §10). O yüzden tamir yalnız STOĞA GİRMEMİŞ adetle yapılır; ölçü adım düzeyinde:
--   T(k)   = adım k'nın normal işlerinin (iptal edilmemiş) teslim alınan toplamı
--   T(son) = son adımın aynı toplamı = MAM fişiyle stoğa girmiş adet (mamul girişi yalnız son adımın normal tesliminde)
--   AÇIK(k)= kaynağı adım k'da olan tamir işlerinin açık kalanı (adet − iptal − teslim)
--   kural: kaynak son adımda ise tamir YOK (o adet stoktaki mamuldür); k < son için AÇIK(k) ≤ T(k) − T(son)
--          (adım k'dan geçip henüz stoğa girmemiş adetten fazlası tamirde olamaz).
-- Kural her yönden korunur: yeni tamir (İşi Ver), son adım teslimi (T(son) artar: tamirdeki adet stoğa giremez), geri alma (T(k) azalır
-- ya da tamir yeniden açılır — engel M2257 aynı hesabı önceden gösterir). Tamir teslimi mamul girişi YAZMAZ (M2216) ve normal teslim
-- toplamına girmez: dönüş ikinci üretim girişi olamaz; Σ MAM ≤ son adımın normal iş toplamı ≤ üretim adedi (M2217).
create function public.stk2_a3_tamir_denetle(p_uretim text) returns void
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  r record;
begin
  for r in
    with ad as (
      select d.id, d.sira, d.sira = max(d.sira) over () as son,
        coalesce((select sum(a.teslim_adet) from public.stk2_atama a where a.adim_id = d.id and a.tur = 'normal' and a.durum <> 'iptal'), 0) as teslim
      from public.stk2_uretim_adim d where d.uretim_id = p_uretim
    ), ac as (
      select k.adim_id, sum(t.adet - t.iptal_adet - t.teslim_adet - t.hurda_adet) as acik
      from public.stk2_atama t join public.stk2_atama k on k.id = t.kaynak_atama_id
      where t.uretim_id = p_uretim and t.tur = 'tamir' and t.durum <> 'iptal' group by 1
    )
    select ad.sira, ad.son, ad.teslim, (select s.teslim from ad s where s.son) as son_teslim, ac.acik
    from ad join ac on ac.adim_id = ad.id where ac.acik > 0 order by ad.sira
  loop
    if r.son then
      raise exception '% son adımda teslim alınan adet stoğa girmiş mamuldür (MAM): tamire verilemez (açık tamir %). Stoktaki mamulün tamiri bağlı çıkış / dönüş belgesi ister; o yol henüz yok — işlem yapılmadı',
        public.stk2_a3_uretim_ad(p_uretim), trim_scale(r.acik) using errcode = 'M2221';
    end if;
    if r.acik > greatest(r.teslim - r.son_teslim, 0) then
      raise exception '% adım %: tamirdeki adet stoğa girmemiş adedi aşar — adımda teslim alınan %, son adımda teslim alınıp stoğa giren %, stoğa girmemiş %, açık tamir %. Stoğa girmiş mamul tamire verilemez, tamirdeki adet de stoğa giremez (bağlı çıkış / dönüş belgesi yolu henüz yok) — işlem yapılmadı',
        public.stk2_a3_uretim_ad(p_uretim), r.sira, trim_scale(r.teslim), trim_scale(r.son_teslim), trim_scale(greatest(r.teslim - r.son_teslim, 0)),
        trim_scale(r.acik) using errcode = 'M2221';
    end if;
  end loop;
end $$;

-- Üretim (sürüm 2) satırını kilitler ve doğrular. Sürüm 1 ise ret (yeni işlevler eski üretimi değiştirmez — K-A3-3). Ardından eski üretim
-- satırı da kilitlenir (durum yazımı için; eski yol bu satırı kilitleyip stk2_uretim'i yalnız okur → döngü yok).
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
  perform 1 from public.uretim where id = p_uretim for no key update;
  return u;
end $$;

-- Eksikle kapanmış üretimde ÜRETİM işlemi (İşi Ver, Teslim Al, tamir) yapılmaz; malzeme işlemleri (İade al, Aktar, Kapat) serbesttir —
-- ustadaki malzeme kapanıştan sonra da sonuçlandırılabilsin. Önce kapanış geri alınır.
create function public.stk2_a3_uretim_acik_mi(p_uretim text) returns void
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if exists (select 1 from public.stk2_uretim_islem e where e.uretim_id = p_uretim and e.tur = 'eksikle_kapat' and not e.iptal) then
    raise exception '% eksikle kapandı: yeni iş / teslim yapılmaz (ustadaki malzeme İade al / Aktar / Kapat ile sonuçlanır). Devam edilecekse önce kapanış geri alınır — işlem yapılmadı',
      public.stk2_a3_uretim_ad(p_uretim) using errcode = 'M2262';
  end if;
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
  perform public.stk2_a3_islem_fis(v_islem, v_donem, array[f.id]);
  -- Eski listeler adımları görsün (aşama Planlandı kalır; ilk teslimde değişir).
  perform public.stk2_a3_durum_yaz(v_uretim);
  v_sonuc := jsonb_build_object('islem_id', v_islem, 'uretim_id', v_uretim, 'fis_id', f.id, 'no', f.no, 'tur', f.tur, 'istek', v_istek,
    'ihtiyaclar', v_ih_liste);
  update public.stk2_istek set sonuc = v_sonuc where istek = v_istek;
  return v_sonuc;
end $$;

-- ───────────────────────────── 2. İŞİ VER (atama + UST) ─────────────────────────────
-- Yük: {istek, atama_id? | (adim_id, personel_id, adet, tamir_kaynak_atama_id?), gerekce?, aciklama?,
--        satirlar?:[{ihtiyac_id, depo_id, girilen_miktar, birim_id?, ana_miktar?, katsayi?}]}
-- İŞ ADEDİ (kullanıcı kararı, 12 Aralık): normal yeni işte adımın iptal edilmemiş normal işlerinin (adet − iptal edilen kalan) toplamı +
-- bu iş ≤ üretim adedi (M2217). Teslim kapasite açmaz. Tamir / yeniden işleme: tamir_kaynak_atama_id ile AYRI iş (tur 'tamir'), kaynak
-- aynı üretimin normal işi ve hedef adım kaynağın adımı ya da öncesi; kaynağın açık tamirlerinin toplamı + bu iş ≤ kaynağın teslim alınan
-- adedi (M2218). Normal toplama sayılmaz.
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
  v_kaynak text;
  k public.stk2_atama;
  v_hedef numeric;
  v_verilen numeric;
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
  v_onceki := public.stk2_a2_istek(p, 'is_ver', array['atama_id', 'adim_id', 'personel_id', 'adet', 'tamir_kaynak_atama_id', 'gerekce', 'aciklama', 'satirlar']);
  if v_onceki is not null then return v_onceki; end if;
  v_donem := public.stk2_kapi();
  perform public.stk2_yetki(array['uretim'], 'malzeme_ver');
  v_satirlar := public.stk2_a3_dizi(p, 'satirlar', false);
  v_gerekce := nullif(btrim(coalesce(p ->> 'gerekce', '')), '');
  v_atama := nullif(p ->> 'atama_id', '');
  if v_atama is not null then
    if p ? 'adim_id' or p ? 'personel_id' or p ? 'adet' or p ? 'tamir_kaynak_atama_id' then
      raise exception 'Var olan işe malzeme verirken adım / usta / adet / tamir kaynağı gönderilmez (iş kimliği yeter)' using errcode = 'M2012';
    end if;
    if jsonb_array_length(v_satirlar) = 0 then raise exception 'Var olan işe malzeme satırı olmadan İşi Ver yapılmaz' using errcode = 'M2015'; end if;
    select uretim_id into v_uretim from public.stk2_atama where id = v_atama;
    if not found then raise exception 'İş (atama) bulunamadı: %', v_atama using errcode = 'M2207'; end if;
    perform public.stk2_a3_uretim_kilitle(v_uretim);
    perform public.stk2_a3_uretim_acik_mi(v_uretim);
    select * into d from public.stk2_uretim_adim where id = (select adim_id from public.stk2_atama where id = v_atama) for share;
    a := public.stk2_a3_atama_al(v_atama, true);
  else
    select * into d from public.stk2_uretim_adim where id = p ->> 'adim_id';
    if not found then
      raise exception 'Adım bulunamadı: % — eski üretimin adımı yeni işlemle verilemez', coalesce(p ->> 'adim_id', '(boş)') using errcode = 'M2205';
    end if;
    v_uretim := d.uretim_id;
    perform public.stk2_a3_uretim_kilitle(v_uretim);
    perform public.stk2_a3_uretim_acik_mi(v_uretim);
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
    v_kaynak := nullif(p ->> 'tamir_kaynak_atama_id', '');
    select coalesce(adet, 0) into v_hedef from public.uretim where id = v_uretim;
    if v_kaynak is null then
      -- Normal iş: adımın verilmiş (iptal edilmemiş) normal iş toplamı üretim adedini aşamaz. Üretim satırı kilitli (sıra garanti).
      select coalesce(sum(adet - iptal_adet), 0) into v_verilen from public.stk2_atama
        where adim_id = d.id and tur = 'normal' and durum <> 'iptal';
      if v_verilen + v_adet > v_hedef then
        raise exception '% adım % için iş adedi üretim adedini aşar: üretim %, verilmiş (iptal edilmemiş) %, bu iş %, verilebilecek kalan %. Kısmi teslim kalan işi serbest bırakmaz; kalan yalnız iş verme iptaliyle serbest kalır. Tamir / yeniden işleme ayrı işle verilir (tamir kaynağı seçilerek)',
          public.stk2_a3_uretim_ad(v_uretim), d.sira, trim_scale(v_hedef), trim_scale(v_verilen), trim_scale(v_adet),
          trim_scale(greatest(v_hedef - v_verilen, 0)) using errcode = 'M2217';
      end if;
    else
      select * into k from public.stk2_atama where id = v_kaynak for update;
      if not found or k.uretim_id <> v_uretim or k.durum = 'iptal' or k.tur <> 'normal' then
        raise exception 'Tamir kaynağı bu üretimin geçerli (iptal edilmemiş) normal işi olmalı: %', public.stk2_a3_atama_ad(v_kaynak) using errcode = 'M2218';
      end if;
      if d.sira > (select sira from public.stk2_uretim_adim where id = k.adim_id) then
        raise exception 'Tamir yalnız kaynak işin adımında ya da önceki bir adımda yapılır (kaynak %)', public.stk2_a3_atama_ad(k.id) using errcode = 'M2218';
      end if;
      -- Son adımın teslimi stoğa girmiş mamuldür (MAM): bağlı çıkış / dönüş belgesi yolu olmadan tamire verilemez (stk2_a3_tamir_denetle).
      if (select sira from public.stk2_uretim_adim where id = k.adim_id) = (select max(sira) from public.stk2_uretim_adim where uretim_id = v_uretim) then
        raise exception 'Kaynak iş (%) son adımda: teslim alınan adet stoğa girmiş mamuldür (MAM fişi) ve stoktaki mamul tamire verilemez — bağlı çıkış / dönüş belgesi yolu henüz yok. İşlem yapılmadı',
          public.stk2_a3_atama_ad(k.id) using errcode = 'M2221';
      end if;
      select coalesce(sum(adet - iptal_adet), 0) into v_verilen from public.stk2_atama where kaynak_atama_id = k.id and durum <> 'iptal';
      if v_verilen + v_adet > k.teslim_adet then
        raise exception 'Tamir adedi kaynak işin teslim alınan adedini aşar: kaynak % teslim %, açık / verilmiş tamir %, bu tamir %',
          public.stk2_a3_atama_ad(k.id), trim_scale(k.teslim_adet), trim_scale(v_verilen), trim_scale(v_adet) using errcode = 'M2218';
      end if;
    end if;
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
    if exists (select 1 from pg_temp.stk2_a3_anahtar q where q.tur = 'tah' and q.a = i.id and q.b = s ->> 'depo_id') then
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
    insert into public.stk2_atama (id, donem_id, uretim_id, adim_id, personel_id, adet, tur, kaynak_atama_id)
      values (v_atama, v_donem, v_uretim, d.id, v_personel, v_adet, case when v_kaynak is null then 'normal' else 'tamir' end, v_kaynak);
    if v_kaynak is not null then perform public.stk2_a3_tamir_denetle(v_uretim); end if;
  end if;
  if jsonb_array_length(v_satirlar) > 0 then
    f := public.stk2_a3_fis_yaz('UST', v_donem, v_istek, p ->> 'aciklama');
  end if;
  insert into public.stk2_uretim_islem (donem_id, istek, tur, uretim_id, atama_id, atama_yeni, fis_id)
    values (v_donem, v_istek, 'is_ver', v_uretim, v_atama, v_yeni, f.id) returning id into v_islem;
  perform public.stk2_a3_islem_fis(v_islem, v_donem, array[f.id]);
  -- Açılan tamir, tamamlanmış adımı yeniden açar (eski yolun G1 kuralı); normal işte durum değişmez (yazma olmaz).
  perform public.stk2_a3_durum_yaz(v_uretim);
  v_sonuc := jsonb_build_object('islem_id', v_islem, 'uretim_id', v_uretim, 'atama_id', v_atama, 'fis_id', f.id, 'no', f.no, 'tur', f.tur, 'istek', v_istek);
  update public.stk2_istek set sonuc = v_sonuc where istek = v_istek;
  return v_sonuc;
end $$;

-- ───────────────────────────── 3–4. TESLİM AL / İADE AL (usta çıkışı) ─────────────────────────────
-- Usta satırı: {ihtiyac_id, tur: tuketim | fire | iade, girilen_miktar, birim_id?, ana_miktar?, katsayi?,
--               iade için: depo_id, hedef: ihtiyac | serbest, geldi: true}
-- İade yalnız fiilen gelen (220 §8): fiziksel dönüş açıkça doğrulanmadan iade satırı ret (M2212). hedef 'ihtiyac' = aynı ihtiyaca, iade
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

create function public.stk2_a3_usta_satir_yaz(p_satirlar jsonb, p_atama text, p_grup text default null) returns void
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  s jsonb;
  v_i int := 0;
  i public.stk2_ihtiyac;
  m record;
  v_tur text;
  v_atama text;
  v_taban int;
begin
  -- Satır sırası grup içinde tekil kalsın diye tablo doluysa üstüne eklenir.
  select coalesce(max(sira), 0) into v_taban from pg_temp.stk2_a3_satir;
  for s in select value from jsonb_array_elements(p_satirlar) loop
    v_i := v_i + 1;
    v_atama := coalesce(nullif(s ->> 'atama_id', ''), p_atama);
    select * into i from public.stk2_ihtiyac where id = s ->> 'ihtiyac_id';
    v_tur := coalesce(s ->> 'tur', 'iade');
    select * into m from public.stk2_a2_miktar(s - 'ihtiyac_id' - 'tur' - 'depo_id' - 'hedef' - 'geldi' - 'atama_id', i.urun_id, 'uretim', v_i);
    insert into pg_temp.stk2_a3_satir (sira, defter, ihtiyac_id, atama_id, varyant_id, urun_id, satir_turu, iade_depo_id, iade_hedef, girilen, birim_id, katsayi, ana, grup)
      values (v_taban + v_i, 'ust', i.id, v_atama, i.varyant_id, i.urun_id, v_tur, case when v_tur = 'iade' then s ->> 'depo_id' end,
        case when v_tur = 'iade' then s ->> 'hedef' end, m.girilen, m.birim_id, m.katsayi, -m.ana, p_grup);
    if v_tur = 'iade' then
      insert into pg_temp.stk2_a3_satir (sira, defter, ihtiyac_id, varyant_id, urun_id, depo_id, satir_turu, girilen, birim_id, katsayi, ana, grup)
        values (v_taban + v_i, 'fiz', i.id, i.varyant_id, i.urun_id, s ->> 'depo_id', 'iade', m.girilen, m.birim_id, m.katsayi, m.ana, p_grup);
      if s ->> 'hedef' = 'ihtiyac' then
        insert into pg_temp.stk2_a3_satir (sira, defter, ihtiyac_id, varyant_id, urun_id, depo_id, satir_turu, girilen, birim_id, katsayi, ana, grup)
          values (v_taban + v_i, 'tah', i.id, i.varyant_id, i.urun_id, s ->> 'depo_id', 'iade', m.girilen, m.birim_id, m.katsayi, m.ana, p_grup);
      end if;
    end if;
  end loop;
end $$;

-- TESLİM AL — tek kullanıcı işlemi, birbirine bağlı fişler, tek veritabanı işlemi (biri reddedilirse hiçbiri kalmaz).
-- Yük: {istek, atama_id, adet (bu teslimde KABUL edilen iş adedi, ≥ 0), aciklama?,
--        satirlar?:[{ihtiyac_id, tur: tuketim | fire, girilen_miktar, birim_id?, ana_miktar?, katsayi?}]            → TÜK fişi
--        iade_geldi?: true  ("Malzeme fiziksel olarak geri geldi" — varsayılan YOK; yalnız açıkça true),
--        iade_satirlar?:[{ihtiyac_id, girilen_miktar, birim_id?, ana_miktar?, katsayi?, depo_id, hedef: ihtiyac | serbest}] → AYRI İAD fişi
--        mamul?:[{varyant_id, depo_id, girilen_miktar, birim_id?, ana_miktar?, katsayi?}],                         → MAM fişi
--        hurda_adet?, hurda_gerekce?, hurda_akibet?}                                                               → hurda kaydı
-- Kurallar (kullanıcı kararı, 12 Aralık):
--   * HURDA sağlamdan ayrı: hurda_adet ≥ 0; > 0 ise gerekçe ve fiziksel akıbet zorunlu (M2223). Yalnız NORMAL işte (tamir işinin hurdası
--     kaynak adımın sağlam sayısını bozar; o yol tasarlanmadı — M2222). teslim + hurda + önceki teslim / hurda / iptal ≤ iş adedi. Hurda
--     mamul girişi YAZMAZ, stok / usta satırı YAZMAZ: hurdanın tükettiği hammadde ustada ya TÜK satırlarıyla (tüketim / fire) bu teslimde
--     ya da sonra İade / Aktar / Kapat ile sonuçlanır — iki kez düşmez. Hurda işin açık kalanını kapatır, adımın iş adedi kapasitesini
--     AÇMAZ (eksik olarak görünür; eksikle kapatma ya da ayrı karar).
--   * İade satırları `satirlar` içinde YAZILMAZ (M2212). iade_satirlar yalnız iade_geldi = true ile kabul edilir (M2212); seçildiyse en az
--     bir satır ve açık miktar zorunlu (M2015). Seçilmezse malzeme ustada kalır. Bağımsız İade al (stk2_iade_al) ayrıca durur.
--   * Son adımın (en büyük sıra) NORMAL işinde adet > 0 ise mamul girişi ZORUNLU ve Σ ana miktar = adet (yalnız kabul edilen adet stoğa
--     girer); varyant kimlikle seçilir ve üretimin ürününe ait olmalı; depo açıkça seçilir (sunucu varsayılan depoyu kendiliğinden
--     kullanmaz). Başka adımda, tamir işinde ya da adet 0 iken mamul satırı ret (M2216). Renk / beden eşlemesi adla yapılmaz: varyantı
--     ekran kimlikle seçer, sunucu ürün + toplamı doğrular.
--   * Tamamlanma (üretim durumu) gerekli toplam karşılanınca oluşur (stk2_a3_durum_hesap); eski aşama / ilerleme aynı işlemde yazılır.
create function public.stk2_teslim_al(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_onceki jsonb;
  v_donem text;
  v_satirlar jsonb;
  v_iade_ham jsonb;
  v_iade jsonb := '[]'::jsonb;
  v_mamul jsonb;
  v_geldi jsonb;
  a public.stk2_atama;
  d public.stk2_uretim_adim;
  v_uretim text;
  v_urun text;
  v_son boolean;
  v_adet numeric;
  v_ih_ids text[];
  s jsonb;
  v_i int := 0;
  v_var record;
  m record;
  v_toplam numeric := 0;
  v_istek text;
  f public.stk2_fis;
  v_fisler text[] := '{}';
  v_fis_liste jsonb := '[]'::jsonb;
  v_islem text;
  v_sonuc jsonb;
  v_hurda numeric;
  v_h_gerekce text;
  v_h_akibet text;
begin
  v_onceki := public.stk2_a2_istek(p, 'teslim_al', array['atama_id', 'adet', 'aciklama', 'satirlar', 'iade_geldi', 'iade_satirlar', 'mamul',
    'hurda_adet', 'hurda_gerekce', 'hurda_akibet']);
  if v_onceki is not null then return v_onceki; end if;
  v_donem := public.stk2_kapi();
  -- Yetki ayrımı: Teslim Al "Üretim teslim al" (uretim.teslim_al) ister; "Ustaya malzeme ver" (uretim.malzeme_ver) yetmez.
  perform public.stk2_yetki(array['uretim'], 'teslim_al');
  v_satirlar := public.stk2_a3_dizi(p, 'satirlar', false);
  v_iade_ham := public.stk2_a3_dizi(p, 'iade_satirlar', false);
  v_mamul := public.stk2_a3_dizi(p, 'mamul', false);
  if exists (select 1 from jsonb_array_elements(v_satirlar) x where x ? 'atama_id') then
    raise exception 'Satırda iş (atama) kimliği yalnız kapanış ekranında yazılır; Teslim Al işin kendi satırlarıdır' using errcode = 'M2012';
  end if;
  if exists (select 1 from jsonb_array_elements(v_satirlar) x where x ->> 'tur' = 'iade' or x ? 'geldi' or x ? 'depo_id' or x ? 'hedef') then
    raise exception 'Teslim Al''da iade tüketim / fire satırlarının içinde yazılmaz: "Malzeme fiziksel olarak geri geldi" açıkça seçilip miktar iade satırlarına girilir (ayrı İAD fişi) — kayıt yapılmadı'
      using errcode = 'M2212';
  end if;
  v_geldi := p -> 'iade_geldi';
  if v_geldi is not null and v_geldi not in ('true'::jsonb, 'false'::jsonb, 'null'::jsonb) then
    raise exception 'iade_geldi yalnız true / false olabilir' using errcode = 'M2012';
  end if;
  if jsonb_array_length(v_iade_ham) > 0 and v_geldi is distinct from 'true'::jsonb then
    raise exception 'İade yalnız "Malzeme fiziksel olarak geri geldi" açıkça seçilince yazılır; seçilmeden iade kaydı yapılmaz, malzeme ustada kalır — kayıt yapılmadı'
      using errcode = 'M2212';
  end if;
  if v_geldi = 'true'::jsonb and jsonb_array_length(v_iade_ham) = 0 then
    raise exception '"Malzeme fiziksel olarak geri geldi" seçildi ama iade satırı yok — geri gelen miktar açıkça girilir' using errcode = 'M2015';
  end if;
  for s in select value from jsonb_array_elements(v_iade_ham) loop
    v_i := v_i + 1;
    perform public.stk2_a3_alanlar(s, v_i, array['ihtiyac_id', 'girilen_miktar', 'birim_id', 'ana_miktar', 'katsayi', 'depo_id', 'hedef']);
    if not s ? 'girilen_miktar' then raise exception 'İade satırı %: geri gelen miktar açıkça girilir', v_i using errcode = 'M2015'; end if;
    v_iade := v_iade || jsonb_build_array(s || '{"tur": "iade", "geldi": true}'::jsonb);
  end loop;
  begin
    v_adet := coalesce((p ->> 'adet')::numeric, 0);
  exception when others then v_adet := null;
  end;
  if v_adet is null or v_adet < 0 then raise exception 'Teslim adedi sıfır ya da pozitif sayı olmalı' using errcode = 'M2213'; end if;
  begin
    v_hurda := coalesce((p ->> 'hurda_adet')::numeric, 0);
  exception when others then v_hurda := null;
  end;
  if v_hurda is null or v_hurda < 0 then raise exception 'Hurda adedi sıfır ya da pozitif sayı olmalı' using errcode = 'M2213'; end if;
  v_h_gerekce := nullif(btrim(coalesce(p ->> 'hurda_gerekce', '')), '');
  v_h_akibet := nullif(btrim(coalesce(p ->> 'hurda_akibet', '')), '');
  if v_hurda > 0 and (v_h_gerekce is null or v_h_akibet is null) then
    raise exception 'Hurda kaydında gerekçe (neden bozuldu) ve fiziksel akıbet (hurda parça ne oldu) zorunlu — kayıt yapılmadı' using errcode = 'M2223';
  end if;
  if v_hurda = 0 and (v_h_gerekce is not null or v_h_akibet is not null) then
    raise exception 'Hurda gerekçesi / akıbeti yalnız hurda adedi > 0 iken yazılır' using errcode = 'M2223';
  end if;
  if v_adet = 0 and v_hurda = 0 and jsonb_array_length(v_satirlar) = 0 and jsonb_array_length(v_iade) = 0 then
    raise exception 'Teslim Al: teslim adedi, hurda adedi, tüketim / fire ya da iade satırı olmalı' using errcode = 'M2015';
  end if;

  select uretim_id into v_uretim from public.stk2_atama where id = p ->> 'atama_id';
  if not found then raise exception 'İş (atama) bulunamadı: % — eski üretimin işi yeni işlemle teslim alınamaz', coalesce(p ->> 'atama_id', '(boş)') using errcode = 'M2207'; end if;
  perform public.stk2_a3_uretim_kilitle(v_uretim);
  select * into d from public.stk2_uretim_adim where id = (select adim_id from public.stk2_atama where id = p ->> 'atama_id') for share;
  perform public.stk2_a3_uretim_acik_mi(v_uretim);
  a := public.stk2_a3_atama_al(p ->> 'atama_id', jsonb_array_length(v_satirlar) + jsonb_array_length(v_iade) > 0);
  if v_hurda > 0 and a.tur <> 'normal' then
    raise exception '% tamir işi: tamirde hurda kaydı yok (kaynak adımın sağlam sayısını değiştirir; bu yol tasarlanmadı) — tamir işinin bozulan adedi kalan iptaliyle kapanır, hurda kaydı yapılmadı',
      public.stk2_a3_atama_ad(a.id) using errcode = 'M2222';
  end if;
  if a.teslim_adet + a.iptal_adet + a.hurda_adet + v_adet + v_hurda > a.adet then
    raise exception '% için teslim + hurda işin açık kalanını aşıyor: iş %, önce teslim alınan %, önce hurda %, iptal edilen kalan %, bu teslim %, bu hurda %',
      public.stk2_a3_atama_ad(a.id), trim_scale(a.adet), trim_scale(a.teslim_adet), trim_scale(a.hurda_adet), trim_scale(a.iptal_adet),
      trim_scale(v_adet), trim_scale(v_hurda) using errcode = 'M2213';
  end if;
  v_son := d.sira = (select max(sira) from public.stk2_uretim_adim where uretim_id = v_uretim);
  select urun_id into v_urun from public.uretim where id = v_uretim;
  if v_adet > 0 and v_son and a.tur = 'normal' then
    if jsonb_array_length(v_mamul) = 0 then
      raise exception '% son adım teslimi: kabul edilen % adet için mamul girişi (varyant ve depo açıkça seçilerek) zorunlu — kayıt yapılmadı',
        public.stk2_a3_atama_ad(a.id), trim_scale(v_adet) using errcode = 'M2216';
    end if;
  elsif jsonb_array_length(v_mamul) > 0 then
    raise exception 'Mamul girişi yalnız son adımın normal işinin tesliminde (kabul edilen adet > 0) yazılır — %', public.stk2_a3_atama_ad(a.id)
      using errcode = 'M2216';
  end if;

  perform public.stk2_a3_hazirla();
  v_ih_ids := public.stk2_a3_usta_satirlari(v_satirlar, a, v_donem, array['tuketim', 'fire'], true)
           || public.stk2_a3_usta_satirlari(v_iade, a, v_donem, array['iade'], true);
  v_i := 0;
  for s in select value from jsonb_array_elements(v_mamul) loop
    v_i := v_i + 1;
    perform public.stk2_a3_alanlar(s, v_i, array['varyant_id', 'depo_id', 'girilen_miktar', 'birim_id', 'ana_miktar', 'katsayi']);
    select * into v_var from public.stk_varyant where id = s ->> 'varyant_id';
    if not found then raise exception 'Mamul satırı %: varyant yok: %', v_i, coalesce(s ->> 'varyant_id', '(boş)') using errcode = 'M2040'; end if;
    if v_var.urun_id is distinct from v_urun then
      raise exception 'Mamul satırı %: varyant (%) bu üretimin ürününe ait değil (%) — mamul kimlikle seçilir', v_i,
        public.stk2_ad('varyant', v_var.id), public.stk2_ad('urun', v_urun) using errcode = 'M2216';
    end if;
    if nullif(s ->> 'depo_id', '') is null then
      raise exception 'Mamul satırı %: depo zorunlu — sunucu depo seçmez (ürünün varsayılan deposu yalnız ekranda önerilir)', v_i using errcode = 'M2036';
    end if;
    if exists (select 1 from pg_temp.stk2_a3_anahtar q where q.tur = 'mam' and q.a = v_var.id and q.b = s ->> 'depo_id') then
      raise exception 'Mamul satırı %: aynı varyant ve depo iki kez — tek satırda toplayın', v_i using errcode = 'M2012';
    end if;
    insert into pg_temp.stk2_a3_anahtar values ('mam', v_var.id, s ->> 'depo_id', null), ('depo', s ->> 'depo_id', null, null),
      ('urun', v_urun, null, null), ('fiz', v_var.id, s ->> 'depo_id', v_urun);
  end loop;
  perform public.stk2_a2_ihtiyac_kilitle(v_ih_ids, v_donem);
  perform public.stk2_a3_kilitler(v_donem);
  perform public.stk2_a3_usta_satir_yaz(v_satirlar, a.id, 'TUK');
  perform public.stk2_a3_usta_satir_yaz(v_iade, a.id, 'IAD');
  v_i := 0;
  for s in select value from jsonb_array_elements(v_mamul) loop
    v_i := v_i + 1;
    select * into m from public.stk2_a2_miktar(s - 'varyant_id' - 'depo_id', v_urun, 'uretim', v_i);
    insert into pg_temp.stk2_a3_satir (sira, defter, varyant_id, urun_id, depo_id, satir_turu, girilen, birim_id, katsayi, ana, grup)
      values (v_i, 'fiz', s ->> 'varyant_id', v_urun, s ->> 'depo_id', 'mamul', m.girilen, m.birim_id, m.katsayi, m.ana, 'MAM');
    v_toplam := v_toplam + m.ana;
  end loop;
  if jsonb_array_length(v_mamul) > 0 and v_toplam <> v_adet then
    raise exception 'Mamul girişi toplamı (% ana birim) kabul edilen teslim adedine (%) eşit olmalı — yalnız kabul edilen mamul stoğa girer',
      trim_scale(v_toplam), trim_scale(v_adet) using errcode = 'M2216';
  end if;

  v_istek := public.stk2_a2_istek_ac(p, 'teslim_al');
  if exists (select 1 from pg_temp.stk2_a3_satir where grup = 'TUK') then
    f := public.stk2_a3_fis_yaz('TUK', v_donem, v_istek, p ->> 'aciklama', 'TUK');
    v_fisler := v_fisler || f.id; v_fis_liste := v_fis_liste || jsonb_build_object('fis_id', f.id, 'no', f.no, 'tur', f.tur);
  end if;
  if exists (select 1 from pg_temp.stk2_a3_satir where grup = 'IAD') then
    f := public.stk2_a3_fis_yaz('IAD', v_donem, v_istek, p ->> 'aciklama', 'IAD');
    v_fisler := v_fisler || f.id; v_fis_liste := v_fis_liste || jsonb_build_object('fis_id', f.id, 'no', f.no, 'tur', f.tur);
  end if;
  if exists (select 1 from pg_temp.stk2_a3_satir where grup = 'MAM') then
    f := public.stk2_a3_fis_yaz('MAM', v_donem, v_istek, p ->> 'aciklama', 'MAM');
    v_fisler := v_fisler || f.id; v_fis_liste := v_fis_liste || jsonb_build_object('fis_id', f.id, 'no', f.no, 'tur', f.tur);
  end if;
  if v_adet > 0 or v_hurda > 0 then
    perform set_config('stk2.yaz', '1', true);
    update public.stk2_atama set teslim_adet = teslim_adet + v_adet, hurda_adet = hurda_adet + v_hurda,
      durum = case when teslim_adet + v_adet + hurda_adet + v_hurda + iptal_adet < adet then 'verildi' when iptal_adet = 0 then 'teslim_alindi' else 'kapandi' end,
      guncelleme = now() where id = a.id;
    -- Son adım teslimi stoğa giren adedi artırır: tamirdeki adet stoğa giremez (M2221).
    perform public.stk2_a3_tamir_denetle(v_uretim);
  end if;
  perform public.stk2_a2_ihtiyac_denetle(v_ih_ids, v_donem);
  insert into public.stk2_uretim_islem (donem_id, istek, tur, uretim_id, atama_id, fis_id, adet)
    values (v_donem, v_istek, 'teslim_al', v_uretim, a.id, v_fisler[1], v_adet) returning id into v_islem;
  if v_hurda > 0 then
    insert into public.stk2_uretim_hurda (islem_id, donem_id, uretim_id, atama_id, adim_id, adet, gerekce, akibet)
      values (v_islem, v_donem, v_uretim, a.id, a.adim_id, v_hurda, v_h_gerekce, v_h_akibet);
  end if;
  perform public.stk2_a3_islem_fis(v_islem, v_donem, v_fisler);
  perform public.stk2_a3_durum_yaz(v_uretim);
  v_sonuc := jsonb_build_object('islem_id', v_islem, 'uretim_id', v_uretim, 'fis_id', v_fisler[1], 'no', v_fis_liste -> 0 ->> 'no',
    'tur', v_fis_liste -> 0 ->> 'tur', 'fisler', v_fis_liste, 'istek', v_istek);
  update public.stk2_istek set sonuc = v_sonuc where istek = v_istek;
  return v_sonuc;
end $$;

-- BAĞIMSIZ İADE AL (fiziksel dönüş, tek İAD fişi). Yük: {istek, atama_id, aciklama?, satirlar:[{ihtiyac_id, girilen_miktar, …, depo_id,
-- hedef, geldi: true}]}
create function public.stk2_iade_al(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_onceki jsonb;
  v_donem text;
  v_satirlar jsonb;
  a public.stk2_atama;
  v_uretim text;
  v_ih_ids text[];
  v_istek text;
  f public.stk2_fis;
  v_islem text;
  v_sonuc jsonb;
begin
  v_onceki := public.stk2_a2_istek(p, 'iade_al', array['atama_id', 'aciklama', 'satirlar']);
  if v_onceki is not null then return v_onceki; end if;
  v_donem := public.stk2_kapi();
  perform public.stk2_yetki(array['uretim'], 'malzeme_ver');
  v_satirlar := public.stk2_a3_dizi(p, 'satirlar', true);
  if exists (select 1 from jsonb_array_elements(v_satirlar) x where x ? 'atama_id') then
    raise exception 'Satırda iş (atama) kimliği yalnız kapanış ekranında yazılır; İade al işin kendi satırlarıdır' using errcode = 'M2012';
  end if;
  select uretim_id into v_uretim from public.stk2_atama where id = p ->> 'atama_id';
  if not found then raise exception 'İş (atama) bulunamadı: % — eski üretimin işi yeni işlemle teslim alınamaz', coalesce(p ->> 'atama_id', '(boş)') using errcode = 'M2207'; end if;
  perform public.stk2_a3_uretim_kilitle(v_uretim);
  perform 1 from public.stk2_uretim_adim where id = (select adim_id from public.stk2_atama where id = p ->> 'atama_id') for share;
  a := public.stk2_a3_atama_al(p ->> 'atama_id', true);
  perform public.stk2_a3_hazirla();
  v_ih_ids := public.stk2_a3_usta_satirlari(v_satirlar, a, v_donem, array['iade'], true);
  perform public.stk2_a2_ihtiyac_kilitle(v_ih_ids, v_donem);
  perform public.stk2_a3_kilitler(v_donem);
  perform public.stk2_a3_usta_satir_yaz(v_satirlar, a.id);
  v_istek := public.stk2_a2_istek_ac(p, 'iade_al');
  f := public.stk2_a3_fis_yaz('IAD', v_donem, v_istek, p ->> 'aciklama');
  perform public.stk2_a2_ihtiyac_denetle(v_ih_ids, v_donem);
  insert into public.stk2_uretim_islem (donem_id, istek, tur, uretim_id, atama_id, fis_id, adet)
    values (v_donem, v_istek, 'iade_al', v_uretim, a.id, f.id, 0) returning id into v_islem;
  perform public.stk2_a3_islem_fis(v_islem, v_donem, array[f.id]);
  v_sonuc := jsonb_build_object('islem_id', v_islem, 'uretim_id', v_uretim, 'fis_id', f.id, 'no', f.no, 'tur', f.tur, 'istek', v_istek);
  update public.stk2_istek set sonuc = v_sonuc where istek = v_istek;
  return v_sonuc;
end $$;

-- İŞ VERME İPTALİ (kalan): işin teslim alınmamış açık kalanı iptal edilir, adımın iş adedi sınırında serbest kalır. Teslim alınan kısım ve
-- ustadaki malzeme DEĞİŞMEZ (malzeme Teslim Al / İade al / Aktar / Kapat ile kapanır). Yük: {istek, atama_id, aciklama?}
create function public.stk2_is_iptal(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_onceki jsonb;
  v_donem text;
  a public.stk2_atama;
  v_uretim text;
  v_kalan numeric;
  v_istek text;
  v_islem text;
  v_sonuc jsonb;
begin
  v_onceki := public.stk2_a2_istek(p, 'is_iptal', array['atama_id', 'aciklama']);
  if v_onceki is not null then return v_onceki; end if;
  v_donem := public.stk2_kapi();
  perform public.stk2_yetki(array['uretim'], 'malzeme_ver');
  select uretim_id into v_uretim from public.stk2_atama where id = p ->> 'atama_id';
  if not found then raise exception 'İş (atama) bulunamadı: %', coalesce(p ->> 'atama_id', '(boş)') using errcode = 'M2207'; end if;
  perform public.stk2_a3_uretim_kilitle(v_uretim);
  perform 1 from public.stk2_uretim_adim where id = (select adim_id from public.stk2_atama where id = p ->> 'atama_id') for share;
  a := public.stk2_a3_atama_al(p ->> 'atama_id', false);
  v_kalan := a.adet - a.teslim_adet - a.iptal_adet - a.hurda_adet;
  if v_kalan <= 0 then
    raise exception '% için iptal edilecek açık kalan yok (iş %, teslim %, hurda %, iptal edilmiş %)', public.stk2_a3_atama_ad(a.id), trim_scale(a.adet),
      trim_scale(a.teslim_adet), trim_scale(a.hurda_adet), trim_scale(a.iptal_adet) using errcode = 'M2219';
  end if;
  v_istek := public.stk2_a2_istek_ac(p, 'is_iptal');
  perform set_config('stk2.yaz', '1', true);
  update public.stk2_atama set iptal_adet = iptal_adet + v_kalan, durum = 'kapandi', guncelleme = now() where id = a.id;
  insert into public.stk2_uretim_islem (donem_id, istek, tur, uretim_id, atama_id, adet)
    values (v_donem, v_istek, 'is_iptal', v_uretim, a.id, v_kalan) returning id into v_islem;
  perform public.stk2_a3_durum_yaz(v_uretim);
  v_sonuc := jsonb_build_object('islem_id', v_islem, 'uretim_id', v_uretim, 'istek', v_istek);
  update public.stk2_istek set sonuc = v_sonuc where istek = v_istek;
  return v_sonuc;
end $$;

-- ───────────────────────────── 4b. ÜRETİMİ EKSİKLE KAPAT ─────────────────────────────
-- Kullanıcı kararı (12 Aralık, Q-E4 / Q-E5): ayrı yetki `uretim.eksikle_kapat` (Teslim Al yetkisi bunu SAĞLAMAZ); gerekçe zorunlu;
-- kullanıcı (auth.uid), sunucu zamanı ve sayılar (planlanan / sağlam / hurda / üretilmeyen) kaydedilir; durum "Tamamlandı" değil,
-- "Eksikle kapandı". Siparişin karşılanmayan miktarı açık kalır (sipariş kaydına DOKUNULMAZ; stoğa eklendi işareti false kalır).
-- Malzeme hesabı KENDİLİĞİNDEN kapanmaz: ustadaki / ayrılmış malzeme ayrıca İade al, Aktar ya da Kapat (fire satırı gerekçeyle) ile
-- sonuçlanır — kapanış o işlemleri açık bırakır.
-- Yük: {istek, uretim_id, gerekce, saglam_adet, hurda_adet, eksik_adet (ekranın GÖRDÜĞÜ sayılar), aciklama?}
-- Koşullar: üretim (sürüm 2) iptal değil, tamamlanmamış, zaten eksikle kapanmamış; HİÇBİR adımda açık iş (normal ya da tamir: verilmiş,
-- teslim / hurda / iptal edilmemiş kalan) yok; eksik (= üretim adedi − sağlam) > 0. Ekranın gönderdiği sağlam / hurda / üretilmeyen
-- sunucunun aynı kilit altındaki hesabından farklıysa ret (bayat ekran: arada teslim / geri alma oldu) — kullanıcı güncel sayıyla onaylar.
-- Sayılar: sağlam = son adımın normal teslim toplamı (= MAM ile stoğa giren); hurda = bütün adımların normal işlerindeki hurda toplamı;
-- üretilmeyen = greatest(eksik − hurda, 0). Geri alma: stk2_uretim_geri_al (işlem birimi; aynı yetki).
create function public.stk2_uretim_eksikle_kapat(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_onceki jsonb;
  v_donem text;
  v_uretim text;
  v_gerekce text;
  v_hedef numeric;
  v_saglam numeric;
  v_hurda numeric;
  v_uretilmeyen numeric;
  v_ek jsonb;
  v_acik text;
  v_istek text;
  v_islem text;
  v_sonuc jsonb;
begin
  v_onceki := public.stk2_a2_istek(p, 'eksikle_kapat', array['uretim_id', 'gerekce', 'saglam_adet', 'hurda_adet', 'eksik_adet', 'aciklama']);
  if v_onceki is not null then return v_onceki; end if;
  v_donem := public.stk2_kapi();
  perform public.stk2_yetki(array['uretim'], 'eksikle_kapat');
  v_uretim := nullif(btrim(coalesce(p ->> 'uretim_id', '')), '');
  v_gerekce := nullif(btrim(coalesce(p ->> 'gerekce', '')), '');
  if v_gerekce is null then
    raise exception 'Eksikle kapatmada gerekçe zorunlu — kayıt yapılmadı' using errcode = 'M2015';
  end if;
  if not (p ? 'saglam_adet' and p ? 'hurda_adet' and p ? 'eksik_adet') then
    raise exception 'Eksikle kapatma ekranın gördüğü sağlam / hurda / üretilmeyen eksik sayılarıyla onaylanır (üçü de zorunlu)' using errcode = 'M2015';
  end if;
  perform public.stk2_a3_uretim_kilitle(v_uretim);
  perform 1 from public.stk2_uretim_adim where uretim_id = v_uretim order by id for share;
  perform 1 from public.stk2_atama where uretim_id = v_uretim order by id for update;
  perform public.stk2_a3_uretim_acik_mi(v_uretim);
  if (select tamamlanma from public.stk2_uretim where uretim_id = v_uretim) is not null then
    raise exception '% tamamlanmış — eksikle kapatılacak bir şey yok', public.stk2_a3_uretim_ad(v_uretim) using errcode = 'M2262';
  end if;
  select string_agg(format('adım %s iş %s (%s, açık %s)', d.sira, a.id, a.tur, trim_scale(a.adet - a.teslim_adet - a.iptal_adet - a.hurda_adet)), '; '
           order by d.sira, a.id)
    into v_acik from public.stk2_atama a join public.stk2_uretim_adim d on d.id = a.adim_id
    where a.uretim_id = v_uretim and a.durum <> 'iptal' and a.adet - a.teslim_adet - a.iptal_adet - a.hurda_adet > 0;
  if v_acik is not null then
    raise exception '% eksikle kapatılamaz: ustada açık iş var — % (önce teslim alın / hurda yazın / kalanı iptal edin)', public.stk2_a3_uretim_ad(v_uretim), v_acik
      using errcode = 'M2261';
  end if;
  select coalesce(u.adet, 0) into v_hedef from public.uretim u where u.id = v_uretim;
  select coalesce(sum(a.teslim_adet), 0) into v_saglam from public.stk2_atama a join public.stk2_uretim_adim d on d.id = a.adim_id
    where d.uretim_id = v_uretim and a.tur = 'normal' and a.durum <> 'iptal'
      and d.sira = (select max(d2.sira) from public.stk2_uretim_adim d2 where d2.uretim_id = v_uretim);
  select coalesce(sum(a.hurda_adet), 0) into v_hurda from public.stk2_atama a where a.uretim_id = v_uretim and a.tur = 'normal' and a.durum <> 'iptal';
  if v_hedef <= 0 or v_saglam >= v_hedef then
    raise exception '% için eksik yok (üretim %, sağlam %) — eksikle kapatılmaz', public.stk2_a3_uretim_ad(v_uretim), trim_scale(v_hedef), trim_scale(v_saglam)
      using errcode = 'M2262';
  end if;
  v_uretilmeyen := greatest(v_hedef - v_saglam - v_hurda, 0);
  begin
    v_ek := jsonb_build_array((p ->> 'saglam_adet')::numeric, (p ->> 'hurda_adet')::numeric, (p ->> 'eksik_adet')::numeric);
  exception when others then
    raise exception 'sağlam / hurda / eksik adet sayı olmalı' using errcode = 'M2012';
  end;
  if v_ek <> jsonb_build_array(v_saglam, v_hurda, v_uretilmeyen) then
    raise exception 'Ekrandaki sayılar güncel değil (ekran: sağlam %, hurda %, üretilmeyen %; sunucu: sağlam %, hurda %, üretilmeyen %) — arada teslim ya da geri alma olmuş; güncel sayılarla yeniden onaylayın. Kayıt yapılmadı',
      v_ek ->> 0, v_ek ->> 1, v_ek ->> 2, trim_scale(v_saglam), trim_scale(v_hurda), trim_scale(v_uretilmeyen) using errcode = 'M2263';
  end if;
  v_istek := public.stk2_a2_istek_ac(p, 'eksikle_kapat');
  perform set_config('stk2.yaz', '1', true);
  insert into public.stk2_uretim_islem (donem_id, istek, tur, uretim_id, adet)
    values (v_donem, v_istek, 'eksikle_kapat', v_uretim, v_uretilmeyen) returning id into v_islem;
  insert into public.stk2_uretim_kapanis (islem_id, donem_id, uretim_id, planlanan, saglam, hurda, uretilmeyen, gerekce)
    values (v_islem, v_donem, v_uretim, v_hedef, v_saglam, v_hurda, v_uretilmeyen, v_gerekce);
  perform public.stk2_a3_durum_yaz(v_uretim);
  v_sonuc := jsonb_build_object('islem_id', v_islem, 'uretim_id', v_uretim, 'istek', v_istek);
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
  perform public.stk2_a3_islem_fis(v_islem, v_donem, array[f.id]);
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
  -- Eksikle kapanmış üretimde ustada kalan malzeme "gerekçeli tüketim" (fire) ile kapanırsa gerekçe zorunlu (kullanıcı kararı, 12 Aralık).
  if exists (select 1 from jsonb_array_elements(v_satirlar) xs where xs.value ->> 'tur' = 'fire')
     and exists (select 1 from public.stk2_uretim_islem e where e.uretim_id = v_uretim and e.tur = 'eksikle_kapat' and not e.iptal)
     and nullif(btrim(coalesce(p ->> 'aciklama', '')), '') is null then
    raise exception '% eksikle kapandı: ustada kalan malzemenin fire (tüketim) ile kapanması gerekçe ister (açıklama) — kayıt yapılmadı',
      public.stk2_a3_uretim_ad(v_uretim) using errcode = 'M2264';
  end if;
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
  perform public.stk2_a3_islem_fis(v_islem, v_donem, array[f.id]);
  v_sonuc := jsonb_build_object('islem_id', v_islem, 'uretim_id', v_uretim, 'fis_id', f.id, 'no', f.no, 'tur', f.tur, 'istek', v_istek);
  update public.stk2_istek set sonuc = v_sonuc where istek = v_istek;
  return v_sonuc;
end $$;

-- ───────────────────────────── 7. ÜRETİM İŞLEMİNİ GERİ AL ─────────────────────────────
-- GERİ ALMA ENGELLERİ — TEK HESAP. Geri alma işlevi ve okuma görünümü (stk2_uretim_geri_v) AYNI işlevi çağırır; ikisi ayrışamaz.
-- ÇAĞIRANIN HAKLARIYLA çalışır (security invoker, salt okur): görünümden çağrıldığında okuyucunun okuyamadığı tabloyu okuyamaz (yetki
-- aşımı yok); geri alma işlevinin içinden çağrıldığında o işlevin haklarıyla. İstek defterini (kapalı) ve iç ad işlevlerini kullanmaz;
-- kişi adı, mali alan döndürmez. Her satır bir engel: kod (geri almanın vereceği hata kodu), belge (engelleyen fiş no / işlem), açıklama.
-- Sıra = önem: dönem → zaten geri alınmış → başlatma / İşi Ver sonrası işlemler → kapalı malzeme hesabı → iş adedi / tamir sınırı /
-- tamir ↔ stoğa girmiş mamul (M2257) → eksikle kapanmış üretim (M2258) →
-- bağlı fişlerin sonraki kullanımı (kaynak bağı; zincirleme yok) → başlatma dışı ayırma / yolda bağı → pasif depo.
create function public.stk2_uretim_geri_engel(p_islem text)
  returns table (sira int, kod text, belge text, aciklama text)
language plpgsql stable security invoker set search_path = public, pg_temp as $$
declare
  e public.stk2_uretim_islem;
  a public.stk2_atama;
  v_fisler text[];
  v_hedef numeric;
  v_top numeric;
begin
  select * into e from public.stk2_uretim_islem x where x.id = p_islem;
  if not found then return; end if;
  select coalesce(array_agg(x.fis_id order by x.sira), '{}') into v_fisler from public.stk2_uretim_islem_fis x
    join public.stk2_fis f on f.id = x.fis_id where x.islem_id = e.id and not f.iptal;
  if e.atama_id is not null then select * into a from public.stk2_atama x where x.id = e.atama_id; end if;
  if e.donem_id is distinct from (select acik_donem from public.stk2_ayar where id = 'tekil') then
    return query select 1, 'M2071'::text, e.donem_id, 'kapalı dönemin işlemi geri alınamaz'::text;
  end if;
  if e.iptal then
    return query select 2, 'M2251'::text, e.id, 'işlem zaten geri alınmış'::text;
    return;
  end if;
  if e.tur = 'baslat' then
    return query select 3, 'M2253'::text, coalesce(f.no, k.id), format('verilmiş iş var (İşi Ver %s) — önce onu geri alın', k.id)
      from public.stk2_atama t join public.stk2_uretim_islem k on k.atama_id = t.id and k.tur = 'is_ver' and k.atama_yeni and not k.iptal
      left join public.stk2_fis f on f.id = k.fis_id
      where t.uretim_id = e.uretim_id and t.durum <> 'iptal' order by k.olusturma, k.id;
  elsif e.tur = 'is_ver' and e.atama_yeni then
    return query select 4, 'M2252'::text, coalesce(f.no, k.id), format('aynı iş üzerinde sonraki işlem (%s %s) — önce onu geri alın', k.tur, k.id)
      from public.stk2_uretim_islem k left join public.stk2_fis f on f.id = k.fis_id
      where not k.iptal and k.id <> e.id
        and (k.atama_id = e.atama_id
             or exists (select 1 from public.stk2_uretim_islem_fis kf join public.stk2_usta_hareket h on h.fis_id = kf.fis_id
                        where kf.islem_id = k.id and h.atama_id = e.atama_id)
             or (k.tur = 'is_ver' and k.atama_yeni and exists (select 1 from public.stk2_atama t where t.id = k.atama_id and t.kaynak_atama_id = e.atama_id
                                                                and t.durum <> 'iptal')))
      order by k.olusturma, k.id;
  end if;
  if e.tur <> 'kapat' then
    return query select 5, 'M2245'::text, coalesce(f.no, k.id), format('malzeme hesabı kapalı (iş %s) — önce kapanışı (%s) geri alın', t.id, k.id)
      from public.stk2_atama t
      left join lateral (select k0.* from public.stk2_uretim_islem k0 where k0.tur = 'kapat' and not k0.iptal and t.id = any (k0.kapanan_atamalar)
                         order by k0.olusturma desc limit 1) k on true
      left join public.stk2_fis f on f.id = k.fis_id
      where t.malzeme_hesabi = 'kapali' and t.id in (select h.atama_id from public.stk2_usta_hareket h where h.fis_id = any (v_fisler));
  end if;
  -- İş verme iptalinin geri alınması kalanı yeniden açar: sınır yine tutmalı (arada verilen işler engeldir).
  if e.tur = 'is_iptal' then
    if a.tur = 'normal' then
      select coalesce(u.adet, 0) into v_hedef from public.uretim u where u.id = e.uretim_id;
      select coalesce(sum(t.adet - t.iptal_adet), 0) into v_top from public.stk2_atama t where t.adim_id = a.adim_id and t.tur = 'normal' and t.durum <> 'iptal';
    else
      select t.teslim_adet into v_hedef from public.stk2_atama t where t.id = a.kaynak_atama_id;
      select coalesce(sum(t.adet - t.iptal_adet), 0) into v_top from public.stk2_atama t where t.kaynak_atama_id = a.kaynak_atama_id and t.durum <> 'iptal';
    end if;
    if v_top + e.adet > v_hedef then
      return query select 6, 'M2255'::text, coalesce(f.no, k.id),
          format('kalan yeniden açılırsa iş adedi sınırı aşılır (sınır %s, açık %s, açılacak %s) — sonra verilen iş (%s) önce geri alınır / iptal edilir',
            trim_scale(v_hedef), trim_scale(v_top), trim_scale(e.adet), k.id)
        from public.stk2_uretim_islem k join public.stk2_atama t on t.id = k.atama_id left join public.stk2_fis f on f.id = k.fis_id
        where k.tur = 'is_ver' and k.atama_yeni and not k.iptal and t.durum <> 'iptal' and k.olusturma >= e.olusturma and k.id <> e.id
          and ((a.tur = 'normal' and t.adim_id = a.adim_id and t.tur = 'normal') or (a.tur = 'tamir' and t.kaynak_atama_id = a.kaynak_atama_id))
        order by k.olusturma, k.id;
    end if;
  end if;
  -- Teslimin geri alınması kaynak işin teslim adedini düşürür: o işe bağlı tamirler teslim alınandan fazla kalamaz.
  if e.tur = 'teslim_al' and e.adet > 0 then
    select coalesce(sum(t.adet - t.iptal_adet), 0) into v_top from public.stk2_atama t where t.kaynak_atama_id = e.atama_id and t.durum <> 'iptal';
    if v_top > a.teslim_adet - e.adet then
      return query select 7, 'M2256'::text, coalesce(f.no, k.id),
          format('bu teslime dayanan tamir işi var (%s) — önce tamiri geri alın / kalanını iptal edin', k.id)
        from public.stk2_uretim_islem k join public.stk2_atama t on t.id = k.atama_id left join public.stk2_fis f on f.id = k.fis_id
        where k.tur = 'is_ver' and k.atama_yeni and not k.iptal and t.kaynak_atama_id = e.atama_id and t.durum <> 'iptal'
        order by k.olusturma, k.id;
    end if;
  end if;
  -- Tamir ↔ stoktaki mamul (yazma yollarındaki tamir denetimiyle aynı ölçü): normal teslimin geri alınması adımın T(k)'sını düşürür; tamir teslimi /
  -- tamir iş iptalinin geri alınması tamiri yeniden açar. Sonuçta AÇIK(k) > T(k) − T(son) olacaksa engel: stoğa girmiş adet tamirde sayılırdı.
  -- Belge: o adetleri stoğa sokan son adım teslimleri (MAM fişi) — önce onlar geri alınır; yoksa açık tamir işleri.
  if (e.tur = 'teslim_al' and e.adet > 0) or (e.tur = 'is_iptal' and a.tur = 'tamir') then
    declare
      v_adim text;
      v_dT numeric := 0;
      v_dA numeric := 0;
      v_son boolean;
      v_Tk numeric;
      v_Ts numeric;
      v_Ak numeric;
      v_n int;
    begin
      if a.tur = 'tamir' then
        select k.adim_id into v_adim from public.stk2_atama k where k.id = a.kaynak_atama_id;
        v_dA := e.adet;
      else
        v_adim := a.adim_id;
        v_dT := -e.adet;
      end if;
      select d.sira = (select max(d2.sira) from public.stk2_uretim_adim d2 where d2.uretim_id = e.uretim_id) into v_son
        from public.stk2_uretim_adim d where d.id = v_adim;
      if not coalesce(v_son, true) then
        select coalesce(sum(t.teslim_adet), 0) into v_Tk from public.stk2_atama t where t.adim_id = v_adim and t.tur = 'normal' and t.durum <> 'iptal';
        select coalesce(sum(t.teslim_adet), 0) into v_Ts from public.stk2_atama t join public.stk2_uretim_adim d on d.id = t.adim_id
          where d.uretim_id = e.uretim_id and d.sira = (select max(d2.sira) from public.stk2_uretim_adim d2 where d2.uretim_id = e.uretim_id)
            and t.tur = 'normal' and t.durum <> 'iptal';
        select coalesce(sum(t.adet - t.iptal_adet - t.teslim_adet - t.hurda_adet), 0) into v_Ak from public.stk2_atama t join public.stk2_atama k on k.id = t.kaynak_atama_id
          where t.uretim_id = e.uretim_id and t.tur = 'tamir' and t.durum <> 'iptal' and k.adim_id = v_adim;
        if v_Ak + v_dA > 0 and v_Ak + v_dA > greatest(v_Tk + v_dT - v_Ts, 0) then
          return query select 7, 'M2257'::text, coalesce(f.no, k.id),
              format('geri alınırsa tamirdeki adet (%s) stoğa girmemiş adedi (%s) aşar — stoğa giren son adım teslimi (%s) önce geri alınır',
                trim_scale(v_Ak + v_dA), trim_scale(greatest(v_Tk + v_dT - v_Ts, 0)), k.id)
            from public.stk2_uretim_islem k join public.stk2_atama t on t.id = k.atama_id join public.stk2_uretim_adim d on d.id = t.adim_id
            left join public.stk2_fis f on f.id = k.fis_id
            where k.tur = 'teslim_al' and not k.iptal and k.adet > 0 and t.tur = 'normal' and k.uretim_id = e.uretim_id and k.id <> e.id
              and d.sira = (select max(d2.sira) from public.stk2_uretim_adim d2 where d2.uretim_id = e.uretim_id)
            order by k.olusturma desc, k.id;
          get diagnostics v_n = row_count;
          if v_n = 0 then
            return query select 7, 'M2257'::text, coalesce(f.no, k.id),
                format('geri alınırsa tamirdeki adet (%s) stoğa girmemiş adedi (%s) aşar — açık tamir işi (%s) önce teslim alınır / kalanı iptal edilir',
                  trim_scale(v_Ak + v_dA), trim_scale(greatest(v_Tk + v_dT - v_Ts, 0)), k.id)
              from public.stk2_uretim_islem k join public.stk2_atama t on t.id = k.atama_id join public.stk2_atama q on q.id = t.kaynak_atama_id
              left join public.stk2_fis f on f.id = k.fis_id
              where k.tur = 'is_ver' and k.atama_yeni and not k.iptal and t.tur = 'tamir' and t.durum <> 'iptal' and q.adim_id = v_adim
                and t.adet - t.iptal_adet - t.teslim_adet - t.hurda_adet > 0
              order by k.olusturma, k.id;
          end if;
        end if;
      end if;
    end;
  end if;
  -- Eksikle kapanmış üretimde üretim sayısını değiştiren geri alma (başlatma, İşi Ver, Teslim Al, iş verme iptali) kapanışın kaydettiği
  -- sayıları bayatlatır: önce kapanış geri alınır. Malzeme işlemleri (İade al, Aktar, Kapat, var olan işe ek malzeme, yalnız satırlı
  -- Teslim Al) kapanıştan bağımsızdır, engel yok.
  if e.tur in ('baslat', 'is_iptal') or (e.tur = 'is_ver' and e.atama_yeni)
     or (e.tur = 'teslim_al' and (e.adet > 0 or exists (select 1 from public.stk2_uretim_hurda h where h.islem_id = e.id))) then
    return query select 7, 'M2258'::text, k.id, format('üretim eksikle kapandı (kapanış işlemi %s) — önce kapanış geri alınır', k.id)
      from public.stk2_uretim_islem k where k.uretim_id = e.uretim_id and k.tur = 'eksikle_kapat' and not k.iptal order by k.olusturma, k.id;
  end if;
  -- Bağlı fişlerin ARTIRAN satırları (depo / tahsis / usta) işlem DIŞINDAKİ geçerli bir fişi beslemişse engel (220 §5 kaynak bağı).
  return query select distinct 8, 'M2250'::text, z.no, format('bağlı fiş %s ile gelen / ayrılan malzeme sonra %s fişinde kullanıldı — önce onu geri alın', z.kendi, z.no)
    from (
      select fx.no, fk.no as kendi from public.stk_kaynak_bag kb join public.stk2_hareket hg on hg.id = kb.giris_hareket_id
        join public.stk2_hareket hc on hc.id = kb.cikis_hareket_id join public.stk2_fis fx on fx.id = hc.fis_id join public.stk2_fis fk on fk.id = hg.fis_id
        where not kb.cozuldu and hg.fis_id = any (v_fisler) and hg.miktar > 0 and not (hc.fis_id = any (v_fisler))
      union all
      select fx.no, fk.no from public.stk2_tahsis_kaynak_bag kb join public.stk_tahsis tg on tg.id = kb.artiran_id
        join public.stk_tahsis tc on tc.id = kb.azaltan_id join public.stk2_fis fx on fx.id = tc.fis_id join public.stk2_fis fk on fk.id = tg.fis_id
        where not kb.cozuldu and tg.fis_id = any (v_fisler) and tg.miktar > 0 and not (tc.fis_id = any (v_fisler))
      union all
      select fx.no, fk.no from public.stk2_usta_kaynak_bag kb join public.stk2_usta_hareket ug on ug.id = kb.artiran_id
        join public.stk2_usta_hareket uc on uc.id = kb.azaltan_id join public.stk2_fis fx on fx.id = uc.fis_id join public.stk2_fis fk on fk.id = ug.fis_id
        where not kb.cozuldu and ug.fis_id = any (v_fisler) and ug.miktar > 0 and not (uc.fis_id = any (v_fisler))) z;
  -- Bakiye yeterliliği (kaynak bağı kurulmamış tüketim: ör. mamul girişinden sonra aynı depodan genel ÇIK / TRF / AYR). Bütün bağlı
  -- fişler BİRLİKTE geri alınınca (varyant, depo) serbesti, (ihtiyaç, depo) tahsisi ve (iş, ihtiyaç) usta bakiyesi eksiye düşecekse
  -- engel; belge = o bakiyeyi işlemden SONRA azaltan, işlem dışındaki geçerli fişler. Geri alma aynı denetimi yazmadan önce yapar —
  -- fiş geri alma çekirdeğinin genel bakiye hatasına (M2101 / M2060) düşmeden, engelleyen belgeyle durur. Adlandırma yardımcıları
  -- (stk2_ad vb.) uygulama rolüne kapalı olduğundan kimlik + depo adı doğrudan okunur (invoker okuma hakkı).
  return query select distinct 8, 'M2250'::text, coalesce(z.belgeler, z.yer), z.aciklama from (
    select format('bağlı fişlerle %s deposuna giren %s sonra kullanıldı: geri almak için serbest %s gerekir, şu an %s — önce kullanan fişi geri alın',
        coalesce((select d.ad from public.stk_depo d where d.id = n.depo_id), n.depo_id), n.varyant_id, trim_scale(n.d - n.t),
        trim_scale(coalesce(b.miktar, 0) - coalesce(ay.miktar, 0))) as aciklama,
      n.varyant_id || '/' || n.depo_id as yer,
      (select string_agg(distinct f.no, ', ') from public.stk2_fis f
        where not f.iptal and not (f.id = any (v_fisler)) and f.olusturma >= e.olusturma
          and (exists (select 1 from public.stk2_hareket h where h.fis_id = f.id and h.varyant_id = n.varyant_id and h.depo_id = n.depo_id and h.miktar < 0)
            or exists (select 1 from public.stk_tahsis t where t.fis_id = f.id and not t.iptal and t.varyant_id = n.varyant_id and t.depo_id = n.depo_id
                       and t.miktar > 0))) as belgeler
    from (select x.varyant_id, x.depo_id, sum(x.d) d, sum(x.t) t from (
            select h.varyant_id, h.depo_id, h.miktar d, 0::numeric t from public.stk2_hareket h where h.fis_id = any (v_fisler)
            union all
            select t.varyant_id, t.depo_id, 0, t.miktar from public.stk_tahsis t where t.fis_id = any (v_fisler) and not t.iptal) x
          group by 1, 2) n
    left join public.stk_bakiye b on b.donem_id = e.donem_id and b.varyant_id = n.varyant_id and b.depo_id = n.depo_id
    left join (select varyant_id, depo_id, sum(miktar) miktar from public.stk2_tahsis_bakiye where donem_id = e.donem_id group by 1, 2) ay
      on ay.varyant_id = n.varyant_id and ay.depo_id = n.depo_id
    where n.d - n.t > 0 and coalesce(b.miktar, 0) - n.d - (coalesce(ay.miktar, 0) - n.t) < 0
    union all
    select format('bağlı fişlerle %s ihtiyacına %s deposunda ayrılan sonra kullanıldı / çözüldü: geri almak için %s gerekir, şu an %s',
        n.ihtiyac_id, coalesce((select d.ad from public.stk_depo d where d.id = n.depo_id), n.depo_id), trim_scale(n.t), trim_scale(coalesce(tb.miktar, 0))),
      n.ihtiyac_id || '/' || n.depo_id,
      (select string_agg(distinct f.no, ', ') from public.stk_tahsis t join public.stk2_fis f on f.id = t.fis_id
        where not t.iptal and t.ihtiyac_id = n.ihtiyac_id and t.depo_id = n.depo_id and t.miktar < 0 and not (t.fis_id = any (v_fisler)) and t.olusturma >= e.olusturma)
    from (select ihtiyac_id, depo_id, sum(miktar) t from public.stk_tahsis where fis_id = any (v_fisler) and not iptal group by 1, 2) n
    left join public.stk2_tahsis_bakiye tb on tb.donem_id = e.donem_id and tb.ihtiyac_id = n.ihtiyac_id and tb.depo_id = n.depo_id
    where n.t > 0 and coalesce(tb.miktar, 0) - n.t < 0
    union all
    select format('bağlı fişlerle ustaya (iş %s) verilen %s sonra kullanıldı: geri almak için %s gerekir, şu an %s',
        n.atama_id, n.ihtiyac_id, trim_scale(n.u), trim_scale(coalesce(ub.miktar, 0))),
      n.atama_id || '/' || n.ihtiyac_id,
      (select string_agg(distinct f.no, ', ') from public.stk2_usta_hareket h join public.stk2_fis f on f.id = h.fis_id
        where not f.iptal and h.atama_id = n.atama_id and h.ihtiyac_id = n.ihtiyac_id and h.miktar < 0 and not (h.fis_id = any (v_fisler))
          and f.olusturma >= e.olusturma)
    from (select atama_id, ihtiyac_id, sum(miktar) u from public.stk2_usta_hareket where fis_id = any (v_fisler) group by 1, 2) n
    left join public.stk2_usta_bakiye ub on ub.donem_id = e.donem_id and ub.atama_id = n.atama_id and ub.ihtiyac_id = n.ihtiyac_id
    where n.u > 0 and coalesce(ub.miktar, 0) - n.u < 0) z;
  -- Başlatmanın geri alınması = üretim iptali: işlemin kendi fişleri dışında ayırma / yolda bağı kalmamalı.
  if e.tur = 'baslat' then
    return query select 9, 'M2254'::text, z.belge, z.aciklama from (
      select coalesce((select string_agg(distinct f.no, ', ') from public.stk_tahsis t join public.stk2_fis f on f.id = t.fis_id
                        where t.ihtiyac_id = i.id and not t.iptal and not (t.fis_id = any (v_fisler))), i.id) as belge,
        format('ihtiyaç %s ayrılmış %s (başlatma dışı) — önce ÇÖZ', i.id,
          trim_scale(coalesce((select sum(b.miktar) from public.stk2_tahsis_bakiye b where b.ihtiyac_id = i.id), 0)
            - coalesce((select sum(t2.miktar) from public.stk_tahsis t2 where t2.ihtiyac_id = i.id and not t2.iptal and t2.fis_id = any (v_fisler)), 0))) as aciklama
        from public.stk2_ihtiyac i
        where i.sahip_tur = 'uretim' and i.sahip_id = e.uretim_id
          and coalesce((select sum(b.miktar) from public.stk2_tahsis_bakiye b where b.ihtiyac_id = i.id), 0)
            - coalesce((select sum(t2.miktar) from public.stk_tahsis t2 where t2.ihtiyac_id = i.id and not t2.iptal and t2.fis_id = any (v_fisler)), 0) <> 0
      union all
      select coalesce((select string_agg(distinct f.no, ', ') from public.stk_yolda_bag y join public.stk2_fis f on f.id = y.fis_id
                        where y.ihtiyac_id = i.id and not y.iptal), i.id),
        format('ihtiyaç %s yolda bağı %s — önce bağ çözme (alış ekranı, YOL)', i.id,
          trim_scale((select sum(b.miktar) from public.stk2_yolda_bakiye b where b.ihtiyac_id = i.id)))
        from public.stk2_ihtiyac i
        where i.sahip_tur = 'uretim' and i.sahip_id = e.uretim_id
          and coalesce((select sum(b.miktar) from public.stk2_yolda_bakiye b where b.ihtiyac_id = i.id), 0) <> 0) z
      order by 3;
  end if;
  return query select distinct 10, 'M2030'::text, d.id, format('pasif depoyu etkileyen fiş geri alınmaz (depo %s)', d.ad)
    from public.stk_depo d where not d.aktif and d.id in (
      select h.depo_id from public.stk2_hareket h where h.fis_id = any (v_fisler)
      union select t.depo_id from public.stk_tahsis t where t.fis_id = any (v_fisler));
end $$;

-- Yük: {istek, islem_id, neden_id?, aciklama?}. Birim: kullanıcı işlemi — BÜTÜN bağlı fişleri + fiş dışı durum (atama, adet, iş iptali,
-- kapanış, üretim iptali, üretim durumu). Engel varsa (stk2_uretim_geri_engel) HİÇBİR ŞEY değişmez ve bütün engelleyen belgeler sayılır.
-- Kilit: istek → kapı → işlem → üretim(ler) (+ eski üretim satırı) → adım → atama(lar) → fişler → ihtiyaçlar → depo → ürün → depo bakiyesi
-- → usta → tahsis.
create function public.stk2_uretim_geri_al(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_onceki jsonb;
  v_donem text;
  e public.stk2_uretim_islem;
  v_fisler text[];
  v_no text[];
  v_neden text;
  x record;
  c record;
  v_atamalar text[];
  v_ih_ids text[];
  v_engel record;
  v_kod text;
  v_ileti text;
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
  perform public.stk2_yetki(array['uretim'], case e.tur when 'baslat' then 'uretim_baslat' when 'teslim_al' then 'teslim_al'
    when 'eksikle_kapat' then 'eksikle_kapat' else 'malzeme_ver' end);
  v_neden := nullif(p ->> 'neden_id', '');
  if v_neden is not null and not exists (select 1 from public.stk2_neden where id = v_neden and aktif and 'GERI' = any (turler)) then
    raise exception 'Neden geri alma için geçerli değil: %', public.stk2_ad('neden', v_neden) using errcode = 'M2016';
  end if;
  select coalesce(array_agg(x0.fis_id order by x0.sira), '{}'), coalesce(array_agg(f0.no order by x0.sira), '{}') into v_fisler, v_no
    from public.stk2_uretim_islem_fis x0 join public.stk2_fis f0 on f0.id = x0.fis_id where x0.islem_id = e.id and not f0.iptal;
  -- Etkilenen atamalar: işlemin işi + fişlerin usta satırları + kapanışın listesi (+ tamirin kaynağı).
  select coalesce(array_agg(distinct z order by z), '{}') into v_atamalar from (
    select e.atama_id z where e.atama_id is not null
    union select atama_id from public.stk2_usta_hareket where fis_id = any (v_fisler)
    union select unnest(e.kapanan_atamalar)
    union select kaynak_atama_id from public.stk2_atama where id = e.atama_id) q where z is not null;
  for x in select distinct uretim_id from (select e.uretim_id union select uretim_id from public.stk2_atama where id = any (v_atamalar)) q order by 1 loop
    perform 1 from public.stk2_uretim where uretim_id = x.uretim_id for update;
    perform 1 from public.uretim where id = x.uretim_id for no key update;
  end loop;
  perform 1 from public.stk2_uretim_adim where uretim_id = e.uretim_id or id in (select adim_id from public.stk2_atama where id = any (v_atamalar))
    order by id for share;
  perform 1 from public.stk2_atama where id = any (v_atamalar) order by id for update;
  perform 1 from public.stk2_fis where id = any (v_fisler) order by id for update;
  perform set_config('stk2.yaz', '1', true);
  if exists (select 1 from public.stk_tahsis where fis_id = any (v_fisler)) and e.tur in ('baslat', 'kapat') then
    perform public.stk2_yetki(array['stok'], 'ayirma');
  end if;

  -- Bakiye kilitleri ENGEL DENETİMİNDEN ÖNCE (ihtiyaç → depo / varyant / usta / tahsis satırları, diğer yazma yollarıyla aynı sıra):
  -- engel hesabı bu satırlar kilitliyken okunur; araya giren ÇIK / AYR / TRF önce kesinleşir ve görülür, ya da bekler (A3-K13).
  if cardinality(v_fisler) > 0 then
    select coalesce(array_agg(distinct z), '{}') into v_ih_ids from (select ihtiyac_id z from public.stk_tahsis where fis_id = any (v_fisler)
      union select ihtiyac_id from public.stk2_usta_hareket where fis_id = any (v_fisler)) q;
    perform public.stk2_a2_ihtiyac_kilitle(v_ih_ids, v_donem);
    perform public.stk2_a3_hazirla();
    insert into pg_temp.stk2_a3_anahtar
      select 'depo', depo_id, null, null from public.stk2_hareket where fis_id = any (v_fisler)
      union select 'depo', depo_id, null, null from public.stk_tahsis where fis_id = any (v_fisler)
      union select 'urun', urun_id, null, null from public.stk2_hareket where fis_id = any (v_fisler)
      union select 'urun', urun_id, null, null from public.stk_tahsis where fis_id = any (v_fisler)
      union select 'urun', urun_id, null, null from public.stk2_usta_hareket where fis_id = any (v_fisler)
      union select 'fiz', varyant_id, depo_id, urun_id from public.stk2_hareket where fis_id = any (v_fisler)
      union select 'fiz', varyant_id, depo_id, urun_id from public.stk_tahsis where fis_id = any (v_fisler)
      union select 'ust', atama_id, ihtiyac_id, varyant_id || '|' || urun_id from public.stk2_usta_hareket where fis_id = any (v_fisler)
      union select 'tah', ihtiyac_id, depo_id, varyant_id || '|' || urun_id from public.stk_tahsis where fis_id = any (v_fisler);
    perform public.stk2_a3_kilitler(v_donem);
  end if;

  -- ENGELLER (kilit altında, yazmadan önce): varsa hiçbir şey değişmez, hepsi sayılır.
  select string_agg(format('%s [%s]', g.aciklama, g.belge), '; ' order by g.sira, g.belge), (array_agg(g.kod order by g.sira, g.belge))[1]
    into v_ileti, v_kod from public.stk2_uretim_geri_engel(e.id) g;
  if v_kod is not null then
    raise exception 'Üretim işlemi (% %; fişler: %) geri alınamaz — engelleyen belgeler: %', e.tur, e.id,
      coalesce(nullif(array_to_string(v_no, ', '), ''), 'yok'), v_ileti using errcode = v_kod;
  end if;

  if e.tur = 'kapat' then
    -- Kapanışın geri alınması: önce hesaplar açılır (sonraki satırlar açık hesaba döner).
    update public.stk2_atama set malzeme_hesabi = 'acik', guncelleme = now() where id = any (e.kapanan_atamalar);
    update public.stk2_uretim_adim set malzeme_hesabi = 'acik' where id = any (e.kapanan_adimlar);
    if e.kapanan_uretim then update public.stk2_uretim set malzeme_hesabi = 'acik', guncelleme = now() where uretim_id = e.uretim_id; end if;
  end if;

  -- Bütün bağlı fişlerin birlikte geri alınması.
  if cardinality(v_fisler) > 0 then
    -- Fişlerin kendi azaltanlarının bağları çözülür (engel denetimi işlem dışı kullanımı zaten reddetti).
    update public.stk_kaynak_bag set cozuldu = true, cozulme_zamani = now()
      where not cozuldu and cikis_hareket_id in (select id from public.stk2_hareket where fis_id = any (v_fisler) and miktar < 0);
    update public.stk2_tahsis_kaynak_bag set cozuldu = true, cozulme_zamani = now()
      where not cozuldu and azaltan_id in (select id from public.stk_tahsis where fis_id = any (v_fisler) and miktar < 0);
    update public.stk2_usta_kaynak_bag set cozuldu = true, cozulme_zamani = now()
      where not cozuldu and azaltan_id in (select id from public.stk2_usta_hareket where fis_id = any (v_fisler) and miktar < 0);
    -- Bakiye sırası (kural 2 ara adımda da tutsun): tahsis artışlarının geri alınması → depo (önce çıkışların geri dönüşü) → usta (önce
    -- çıkışların geri dönüşü) → tahsis azalışlarının geri alınması.
    for c in select * from public.stk_tahsis where fis_id = any (v_fisler) and miktar > 0 order by fis_id, satir_no loop
      update public.stk2_tahsis_bakiye set miktar = miktar - c.miktar where donem_id = v_donem and ihtiyac_id = c.ihtiyac_id and depo_id = c.depo_id;
    end loop;
    for c in select * from public.stk2_hareket where fis_id = any (v_fisler) order by (miktar > 0), fis_id, satir_no loop
      update public.stk_bakiye set miktar = miktar - c.miktar where donem_id = v_donem and varyant_id = c.varyant_id and depo_id = c.depo_id;
    end loop;
    for c in select * from public.stk2_usta_hareket where fis_id = any (v_fisler) order by (miktar > 0), fis_id, satir_no loop
      update public.stk2_usta_bakiye set miktar = miktar - c.miktar where donem_id = v_donem and atama_id = c.atama_id and ihtiyac_id = c.ihtiyac_id;
    end loop;
    for c in select * from public.stk_tahsis where fis_id = any (v_fisler) and miktar < 0 order by fis_id, satir_no loop
      update public.stk2_tahsis_bakiye set miktar = miktar - c.miktar where donem_id = v_donem and ihtiyac_id = c.ihtiyac_id and depo_id = c.depo_id;
    end loop;
    update public.stk2_hareket set iptal = true, iptal_zamani = now() where fis_id = any (v_fisler);
    update public.stk_tahsis set iptal = true, iptal_zamani = now() where fis_id = any (v_fisler);
    update public.stk2_usta_hareket set iptal = true, iptal_zamani = now() where fis_id = any (v_fisler);
    perform public.stk2_a2_ihtiyac_denetle(v_ih_ids, v_donem);
  end if;

  -- Fiş dışı durumun geri alınması.
  if e.tur = 'baslat' then
    update public.stk2_ihtiyac set iptal = true, iptal_zamani = now() where sahip_tur = 'uretim' and sahip_id = e.uretim_id and not iptal;
    update public.stk2_uretim set durum = 'iptal', guncelleme = now() where uretim_id = e.uretim_id;
  elsif e.tur = 'is_ver' and e.atama_yeni then
    update public.stk2_atama set durum = 'iptal', guncelleme = now() where id = e.atama_id;
  elsif e.tur = 'teslim_al' and (e.adet > 0 or exists (select 1 from public.stk2_uretim_hurda h where h.islem_id = e.id)) then
    -- Sağlam ve (varsa) hurda birlikte geri alınır; hurda kaydı işlemle birlikte geçersizleşir (satır değişmez).
    update public.stk2_atama t set teslim_adet = t.teslim_adet - e.adet, hurda_adet = t.hurda_adet - coalesce(h.adet, 0),
      durum = case when t.teslim_adet - e.adet + t.hurda_adet - coalesce(h.adet, 0) + t.iptal_adet < t.adet then 'verildi'
                   when t.iptal_adet = 0 then 'teslim_alindi' else 'kapandi' end,
      guncelleme = now()
      from (select coalesce((select hk.adet from public.stk2_uretim_hurda hk where hk.islem_id = e.id), 0) as adet) h
      where t.id = e.atama_id;
  elsif e.tur = 'is_iptal' then
    update public.stk2_atama set iptal_adet = iptal_adet - e.adet,
      durum = case when teslim_adet + hurda_adet + iptal_adet - e.adet < adet then 'verildi' when iptal_adet - e.adet = 0 then 'teslim_alindi' else 'kapandi' end,
      guncelleme = now() where id = e.atama_id;
  end if;

  v_istek := public.stk2_a2_istek_ac(p, 'uretim_geri_al');
  if cardinality(v_fisler) > 0 then
    perform set_config('stk2.a3_geri', '1', true);
    update public.stk2_fis set iptal = true, iptal_zamani = now(), iptal_istek = v_istek, iptal_neden_id = v_neden,
      iptal_aciklama = nullif(p ->> 'aciklama', ''), iptal_eden = auth.uid() where id = any (v_fisler);
    perform set_config('stk2.a3_geri', '', true);
  end if;
  update public.stk2_uretim_islem set iptal = true, iptal_zamani = now(), iptal_istek = v_istek where id = e.id;
  -- Tamir ↔ stoktaki mamul kuralı geri almadan sonra da tutmalı (engel M2257 bunu önceden gösterir; bu son güvence).
  perform public.stk2_a3_tamir_denetle(e.uretim_id);
  -- Üretim durumu aynı hesapla yeniden yazılır (geri alınan teslim / iş iptali / başlatma durumu da geri getirir).
  for x in select distinct uretim_id from (select e.uretim_id union select uretim_id from public.stk2_atama where id = any (v_atamalar)) q order by 1 loop
    perform public.stk2_a3_durum_yaz(x.uretim_id);
  end loop;
  v_sonuc := jsonb_build_object('islem_id', e.id, 'uretim_id', e.uretim_id, 'fis_id', v_fisler[1], 'no', v_no[1],
    'fisler', coalesce((select jsonb_agg(jsonb_build_object('fis_id', f1, 'no', n1) order by o) from unnest(v_fisler, v_no) with ordinality q(f1, n1, o)), '[]'::jsonb),
    'geri_alindi', true, 'istek', v_istek);
  update public.stk2_istek set sonuc = v_sonuc where istek = v_istek;
  return v_sonuc;
end $$;

-- ───────────────────────────── 8. BAYAT ALIŞ KALEMİNDE YOLDA BAĞINI ÇÖZ (YCZ) ─────────────────────────────
-- Neden: eşlemesi bayat kalemde (eski yol kalemin miktar / birim / karşılanan / kimlik alanını değiştirdi) olağan "Bağı çöz" (YOL) M2114
-- ile durur, yeniden eşleme açık bağ varken M2113 ile durur; tek çıkış bütün YOL fişini geri almaktı ve o fişin İLGİSİZ ihtiyaçlara bağladığı
-- satırları da çözüyordu (kullanıcı kararı, 12 Aralık: yalnız seçilen bağ çözülsün, ayrı belgeyle izlensin).
-- Yük: {istek, alis_kalem_id, ihtiyac_id, beklenen_miktar (ekranda görülen bağ kalanı, ana birim), gerekce}.
-- YALNIZ: seçilen (kalem × ihtiyaç) yolda bakiyesinin TAMAMI çözülür (kısmi çözme yok — o olağan yolun işi). Yeni kabul, ayırma, fiziksel
-- hareket YOK; kabul satırına, eşlemeye, başka ihtiyacın bağına dokunmaz. Belge: YCZ fişi (tek yolda azaltan satırı, en eski bağ önce kaynak
-- bağıyla) + stk2_yolda_coz_belge (eşlemenin izi ve kalemin O ANKİ izi: neden bayat olduğu kanıtı + gerekçe).
-- Yalnız eşleme GERÇEKTEN bayatken çalışır (taze kalemde olağan yol kullanılır: M2271). Ekran bayatsa (beklenen ≠ sunucu bakiyesi) ret
-- (M2273); aynı istek yeniden gelirse kayıtlı sonuç döner (yanıt kaybı).
-- Kilit: istek → kapı → kalem (danışma + satır PAYLAŞIMLI; ALG / YOL / kabul ile aynı kilit) → ihtiyaç → ürün → yolda bakiyesi
-- (stk2_yolda_yaz ile aynı sıra: aynı kalemde kabul ya da başka çözme sıraya girer).
-- Geri alma: olağan stk2_geri_al (fişin kendisi); ek koşullar stk2_a3_fis_koru'da (mal_kabul yetkisi; eşleme hâlâ geçerli olmalı — M2274).
create function public.stk2_yolda_bayat_coz(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_onceki jsonb;
  v_donem text;
  v_istek text;
  v_kalem text;
  v_ihtiyac text;
  v_beklenen numeric;
  v_gerekce text;
  k public.siparis_kalemleri;
  e public.stk2_kalem_esleme;
  i public.stk2_ihtiyac;
  v_bak numeric;
  v_ana_birim text;
  f public.stk2_fis;
  v_sonuc jsonb;
begin
  v_onceki := public.stk2_a2_istek(p, 'yolda_bayat_coz', array['alis_kalem_id', 'ihtiyac_id', 'beklenen_miktar', 'gerekce']);
  if v_onceki is not null then return v_onceki; end if;
  v_donem := public.stk2_kapi();
  perform public.stk2_yetki(array['stok'], 'mal_kabul');
  v_kalem := nullif(btrim(coalesce(p ->> 'alis_kalem_id', '')), '');
  v_ihtiyac := nullif(btrim(coalesce(p ->> 'ihtiyac_id', '')), '');
  v_gerekce := nullif(btrim(coalesce(p ->> 'gerekce', '')), '');
  if v_kalem is null or v_ihtiyac is null then
    raise exception 'Bağ çözmede alış kalemi ve ihtiyaç kimliği zorunlu' using errcode = 'M2270';
  end if;
  if v_gerekce is null then
    raise exception 'Bayat kalemde bağ çözmede gerekçe zorunlu (neden çözülüyor) — kayıt yapılmadı' using errcode = 'M2270';
  end if;
  begin
    v_beklenen := (p ->> 'beklenen_miktar')::numeric;
  exception when others then
    raise exception 'Beklenen miktar sayı değil: %', p ->> 'beklenen_miktar' using errcode = 'M2270';
  end;
  if v_beklenen is null or v_beklenen <= 0 then
    raise exception 'Beklenen miktar (ekranda görülen bağ kalanı) sıfırdan büyük olmalı' using errcode = 'M2270';
  end if;

  perform public.stk2_a2_kalem_kilitle(array[v_kalem]);
  perform public.stk2_a2_ihtiyac_kilitle(array[v_ihtiyac], v_donem);
  select * into k from public.siparis_kalemleri where id = v_kalem;
  if not found then raise exception 'Alış kalemi yok: %', v_kalem using errcode = 'M2110'; end if;
  select * into e from public.stk2_kalem_esleme where kalem_id = v_kalem and gecerli;
  if not found then
    raise exception 'Kalem % için geçerli eşleme yok — yolda bağı da olamaz; bu yol yalnız bayat eşlemeli kalem içindir', public.stk2_a2_kalem_ad(v_kalem)
      using errcode = 'M2271';
  end if;
  if e.kalem_iz = public.stk2_a2_kalem_iz(k) then
    raise exception 'Kalem % eşlemesi güncel (bayat değil) — bağı olağan "Bağı çöz" ile çözün (bu yol yalnız bayat kalem içindir)',
      public.stk2_a2_kalem_ad(v_kalem) using errcode = 'M2271';
  end if;
  select * into i from public.stk2_ihtiyac where id = v_ihtiyac;

  perform public.stk2_a2_anahtar_hazirla();
  insert into pg_temp.stk2_a2_anahtar values ('urun', i.urun_id, null, null), ('yol', i.id, v_kalem, i.varyant_id || '|' || i.urun_id);
  perform public.stk2_a2_kilitler(v_donem, true);
  select miktar into v_bak from public.stk2_yolda_bakiye where donem_id = v_donem and ihtiyac_id = v_ihtiyac and alis_kalem_id = v_kalem;
  if coalesce(v_bak, 0) <= 0 then
    raise exception 'Kalem % ile % arasında çözülecek açık yolda bağı yok (kabul edilmiş ya da zaten çözülmüş olabilir) — ekranı yenileyin',
      public.stk2_a2_kalem_ad(v_kalem), public.stk2_a2_ihtiyac_ad(v_ihtiyac) using errcode = 'M2272';
  end if;
  if v_bak <> v_beklenen then
    raise exception 'Kalem % ile % arasındaki bağ kalanı değişmiş (ekranda %, sunucuda %) — ekranı yenileyip yeniden deneyin',
      public.stk2_a2_kalem_ad(v_kalem), public.stk2_a2_ihtiyac_ad(v_ihtiyac), trim_scale(v_beklenen), trim_scale(v_bak) using errcode = 'M2273';
  end if;
  select ana_birim_id into v_ana_birim from public.urun_stok_ayar where urun_id = i.urun_id;

  v_istek := public.stk2_a2_istek_ac(p, 'yolda_bayat_coz');
  f := public.stk2_a2_fis_ac('YCZ', v_donem, v_istek, null, null, null, v_gerekce);
  perform public.stk2_a2_yolda(f.id, v_donem, 1, v_kalem, e.id, i.id, i.varyant_id, i.urun_id, v_bak, v_ana_birim, 1, -v_bak);
  insert into public.stk2_yolda_coz_belge (fis_id, donem_id, alis_kalem_id, ihtiyac_id, esleme_id, esleme_iz, kalem_iz, miktar, gerekce)
    values (f.id, v_donem, v_kalem, v_ihtiyac, e.id, e.kalem_iz, public.stk2_a2_kalem_iz(k), v_bak, v_gerekce);
  perform public.stk2_a2_ihtiyac_denetle(array[v_ihtiyac], v_donem);
  perform public.stk2_a2_kalem_denetle(array[v_kalem], v_donem);
  v_sonuc := jsonb_build_object('fis_id', f.id, 'no', f.no, 'tur', 'YCZ', 'donem_id', v_donem, 'kalem_id', v_kalem, 'istek', v_istek);
  update public.stk2_istek set sonuc = v_sonuc where istek = v_istek;
  return v_sonuc;
end $$;

-- ───────────────────────────── BELİRSİZ SONUÇ (A2 işlevinin yerine; A2 sınırı AYNEN + A3 türleri) ─────────────────────────────
-- Sahip + beyaz liste sınırı değişmez (yalnız isteği yazan oturum; dar alan listesi). A3 için: yetki listesine üretim malzeme anahtarları,
-- beyaz listeye islem_id, uretim_id ve fisler (işlemin bağlı fişlerinin kimlik / no / tür listesi — belge kimlikleri). İş (atama) / usta / personel kimliği, miktar, satır dökümü EKLENMEZ.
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
      foreach i in array array['uretim_baslat', 'malzeme_ver', 'teslim_al', 'eksikle_kapat'] loop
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
                    'islem_id', 'uretim_id', 'fisler');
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
  select a.id as atama_id, a.uretim_id, a.adim_id, d.sira as adim_sira, d.proses_id, a.personel_id, a.tur, a.kaynak_atama_id, a.adet,
    a.teslim_adet, a.iptal_adet, a.hurda_adet, a.adet - a.teslim_adet - a.iptal_adet - a.hurda_adet as acik_kalan, a.durum, a.malzeme_hesabi, a.olusturma
  from public.stk2_atama a join public.stk2_uretim_adim d on d.id = a.adim_id;

-- Üretim: ÜRETİM DURUMU (uretim_durumu / tamamlanma / eksikle_kapanma) ile MALZEME HESABI (malzeme_hesabi) ayrı sütunlar (220 §8 "iki
-- ayrı durum"). Eksikle kapanan üretim 'eksikle_kapandi' (tamamlandi DEĞİL); malzeme hesabı o kapanıştan bağımsız açık kalabilir.
create view public.stk2_uretim_v as
  select u.uretim_id, u.malzeme_modeli, u.durum,
    case when u.durum = 'iptal' then 'iptal' when u.tamamlanma is not null then 'tamamlandi' when u.eksikle_kapanma is not null then 'eksikle_kapandi'
         else 'suruyor' end as uretim_durumu,
    u.tamamlanma, u.eksikle_kapanma, u.malzeme_hesabi, x.adet as uretim_adedi, u.olusturma,
    (select count(*) from public.stk2_uretim_adim d where d.uretim_id = u.uretim_id) as adim_sayisi,
    (select count(*) from public.stk2_atama a where a.uretim_id = u.uretim_id and a.durum <> 'iptal') as is_sayisi,
    -- PLANLANAN / SAĞLAM / HURDA / ÜRETİLMEYEN AYRI (kullanıcı kararı 12 Aralık): planlanan = üretim adedi; saglam = son adımın normal
    -- teslimi (= MAM ile stoğa giren); hurda = bütün adımların normal işlerinde kayıtlı hurda (yapıldı, bozuldu; stoğa girmedi);
    -- son_adim_acik = son adımda verilmiş, teslim / hurda / iptal edilmemiş; eksik = planlanan − sağlam (iş verme iptali eksiği KAPATMAZ:
    -- tamamlanma yalnız sağlam ≥ adet ile); uretilmeyen = eksik − hurda (hiç yapılmamış). Eksikle kapanışta bu sayılar kapanış kaydında da
    -- (stk2_uretim_kapanis) o anki hâliyle durur.
    x.adet as planlanan, coalesce(s.saglam, 0) as saglam, coalesce(hh.hurda, 0) as hurda, coalesce(s.acik, 0) as son_adim_acik,
    greatest(coalesce(x.adet, 0) - coalesce(s.saglam, 0), 0) as eksik,
    greatest(coalesce(x.adet, 0) - coalesce(s.saglam, 0) - coalesce(hh.hurda, 0), 0) as uretilmeyen
  from public.stk2_uretim u join public.uretim x on x.id = u.uretim_id
  left join lateral (select sum(a.hurda_adet) hurda from public.stk2_atama a where a.uretim_id = u.uretim_id and a.tur = 'normal' and a.durum <> 'iptal') hh on true
  left join lateral (select sum(a.teslim_adet) saglam, sum(a.adet - a.teslim_adet - a.iptal_adet - a.hurda_adet) acik
                     from public.stk2_atama a join public.stk2_uretim_adim d on d.id = a.adim_id
                     where d.uretim_id = u.uretim_id and a.tur = 'normal' and a.durum <> 'iptal'
                       and d.sira = (select max(d2.sira) from public.stk2_uretim_adim d2 where d2.uretim_id = u.uretim_id)) s on true;

-- Adım: verilen (normal, iptal edilmemiş, iptal edilen kalan düşülmüş) / teslim alınan / verilebilecek kalan / açık tamir + iki ayrı durum.
create view public.stk2_uretim_adim_v as
  select d.id as adim_id, d.uretim_id, d.sira, d.proses_id, x.adet as uretim_adedi,
    coalesce(n.verilen, 0) as verilen, coalesce(n.teslim, 0) as teslim_alinan, greatest(coalesce(x.adet, 0) - coalesce(n.verilen, 0), 0) as verilebilir,
    coalesce(t.acik, 0) as acik_tamir, d.tamamlanma, d.malzeme_hesabi,
    -- Ayrı sayılar: teslim_alinan = SAĞLAM; hurda = yapıldı ve bozuldu (kapasite açmaz: verilen içinde kalır); iptal_edilen = iş verme
    -- iptaliyle kapanan kalan (hurda DEĞİL, üretilmiş de değil; kapasite açar); acik_kalan = ustada süren; eksik = üretim adedi − sağlam.
    coalesce(n.hurda, 0) as hurda, coalesce(n.iptal, 0) as iptal_edilen, coalesce(n.acik, 0) as acik_kalan,
    greatest(coalesce(x.adet, 0) - coalesce(n.teslim, 0), 0) as eksik
  from public.stk2_uretim_adim d join public.uretim x on x.id = d.uretim_id
  left join (select adim_id, sum(adet - iptal_adet) verilen, sum(teslim_adet) teslim, sum(hurda_adet) hurda, sum(iptal_adet) iptal,
               sum(adet - teslim_adet - iptal_adet - hurda_adet) acik
             from public.stk2_atama where tur = 'normal' and durum <> 'iptal'
             group by 1) n on n.adim_id = d.id
  left join (select adim_id, count(*) acik from public.stk2_atama where tur = 'tamir' and durum <> 'iptal' and teslim_adet + iptal_adet + hurda_adet < adet group by 1) t
    on t.adim_id = d.id;

-- ESKİ LİSTE UYUMLULUK GÖRÜNÜMÜ (yalnız sürüm 2 üretim; kullanıcı kararı 12 Aralık): eski istemcinin üretim listeleri aşamayı
-- uretim.proses_ilerleme'den (ilk tamamlanmamış adım) ya da asama = 'Tamamlandı' / stoga_eklendi_mi ile süzer; "Eksikle kapandı" o
-- filtrelerde bilinmeyen bir aşama olduğundan eksikle kapanan üretim ATÖLYE / BARKOD / PLANLAMA / aktif üretim listelerinde AÇIK görünürdü.
-- Eski alan "Tamamlandı"ya ÇEVRİLMEZ; A3-E bu listelerde sürüm 2 üretimi için bu görünümün kapali / aktif / liste_asama sütunlarını okur
-- (etkilenen yerlerin listesi 226 §10.2). Sayılar stk2_uretim_v ile aynı tanımdan; mali alan / kişi adı yok.
create view public.stk2_uretim_liste_v as
  select v.uretim_id, v.uretim_durumu,
    case v.uretim_durumu when 'tamamlandi' then 'Tamamlandı' when 'eksikle_kapandi' then 'Eksikle kapandı' when 'iptal' then 'Planlandı'
      else coalesce((select coalesce((select px ->> 'ad' from public.tanimlar t cross join jsonb_array_elements(coalesce(t.veri -> 'prosesler', '[]'::jsonb)) px
                                      where t.id = 'tekil' and px ->> 'id' = d.proses_id limit 1), d.proses_id)
                     from public.stk2_uretim_adim d where d.uretim_id = v.uretim_id and d.tamamlanma is null order by d.sira limit 1), 'Planlandı')
    end as liste_asama,
    v.uretim_durumu in ('tamamlandi', 'eksikle_kapandi') as kapali,
    v.uretim_durumu = 'suruyor' as aktif,
    v.uretim_durumu = 'tamamlandi' as tamamlandi,
    v.planlanan, v.saglam, v.hurda, v.eksik, v.uretilmeyen, v.malzeme_hesabi
  from public.stk2_uretim_v v;

-- İşlem listesi (geri alma ekranı): ana fiş numarası ve türüyle + bağlı fiş sayısı. Kişi (olusturan) sütunu yok.
create view public.stk2_uretim_islem_v as
  select e.id as islem_id, e.tur, e.uretim_id, e.atama_id, e.fis_id, f.no as fis_no, f.tur as fis_tur,
    (select count(*) from public.stk2_uretim_islem_fis x where x.islem_id = e.id) as fis_sayisi, e.adet,
    coalesce((select h.adet from public.stk2_uretim_hurda h where h.islem_id = e.id), 0) as hurda_adet, e.olusturma, e.iptal, e.iptal_zamani
  from public.stk2_uretim_islem e left join public.stk2_fis f on f.id = e.fis_id;

-- BAĞLI FİŞLER VE GERİ ALMA ENGELLERİ (S-A3-5). Üçü de ÇAĞIRANIN HAKLARIYLA (security_invoker): okuyucunun okuyamadığı tabloyu
-- görünüm de okumaz; istek defteri (kapalı) kullanılmaz; kişi adı / mali alan yok.
-- (a) İşlem → bağlı fişleri (yazılış sırasıyla).
create view public.stk2_uretim_islem_fis_v with (security_invoker = true) as
  select x.islem_id, e.uretim_id, e.tur as islem_tur, e.iptal as islem_iptal, x.sira, x.fis_id, f.no as fis_no, f.tur as fis_tur, f.iptal as fis_iptal
  from public.stk2_uretim_islem_fis x join public.stk2_uretim_islem e on e.id = x.islem_id join public.stk2_fis f on f.id = x.fis_id;

-- (b) İşlem → geri alınabilir mi + engeller. Engel hesabı geri alma işleviyle AYNI işlev (stk2_uretim_geri_engel). Görünüm bayat olabilir:
-- geri alma düğmesinde sunucu yine aynı işlevle denetler.
create view public.stk2_uretim_geri_v with (security_invoker = true) as
  select e.id as islem_id, e.uretim_id, e.tur, e.atama_id, e.iptal, e.olusturma,
    not exists (select 1 from public.stk2_uretim_geri_engel(e.id)) as geri_alinabilir,
    coalesce((select jsonb_agg(jsonb_build_object('kod', g.kod, 'belge', g.belge, 'aciklama', g.aciklama) order by g.sira, g.belge)
              from public.stk2_uretim_geri_engel(e.id) g), '[]'::jsonb) as engeller
  from public.stk2_uretim_islem e;

-- (c) İhtiyaç → bağlı fişler: tahsis (AYR / ÇÖZ / DEV / ayrılmış transfer / KAP'ın ÇÖZ'ü / ihtiyaca dönen iade), yolda bağı (YOL / ALG),
-- usta defteri (UST / TÜK / İAD / AKT / KAP). Fiş başına defter başına işaretli ana miktar toplamı; geri alınmış fiş de görünür (fis_iptal).
create view public.stk2_ihtiyac_fis_v with (security_invoker = true) as
  select z.ihtiyac_id, i.sahip_tur, i.sahip_id, z.defter, z.fis_id, f.no as fis_no, f.tur as fis_tur, f.iptal as fis_iptal, z.miktar, f.olusturma
  from (select ihtiyac_id, 'tahsis'::text as defter, fis_id, sum(miktar) as miktar from public.stk_tahsis group by 1, 2, 3
        union all select ihtiyac_id, 'yolda', fis_id, sum(miktar) from public.stk_yolda_bag group by 1, 2, 3
        union all select ihtiyac_id, 'usta', fis_id, sum(miktar) from public.stk2_usta_hareket group by 1, 2, 3) z
  join public.stk2_ihtiyac i on i.id = z.ihtiyac_id join public.stk2_fis f on f.id = z.fis_id;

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
  select 'U9', 'iptal işin (atama) açık usta bakiyesi ya da teslim + hurda + iptal edilen kalan işi aşıyor', count(*) from public.stk2_atama t
    where (t.durum = 'iptal' and exists (select 1 from public.stk2_usta_bakiye b where b.atama_id = t.id and b.miktar <> 0))
       or t.teslim_adet + t.iptal_adet + t.hurda_adet > t.adet
  union all
  select 'U10', 'MAM fişi: depo girişi ≠ işlemin kabul edilen teslim adedi, üretimin ürünü dışında satır, depo dışı satır ya da son adım normal işi değil',
    count(*) from (
    select f.id from public.stk2_fis f
      left join public.stk2_uretim_islem_fis x on x.fis_id = f.id left join public.stk2_uretim_islem e on e.id = x.islem_id
      left join public.stk2_atama t on t.id = e.atama_id left join public.uretim u on u.id = e.uretim_id
      where f.tur = 'MAM' and not f.iptal
        and (e.id is null or e.tur <> 'teslim_al' or t.tur <> 'normal'
          or (select d.sira from public.stk2_uretim_adim d where d.id = t.adim_id) <> (select max(d.sira) from public.stk2_uretim_adim d where d.uretim_id = e.uretim_id)
          or coalesce((select sum(h.miktar) from public.stk2_hareket h where h.fis_id = f.id), 0) <> e.adet
          or exists (select 1 from public.stk2_hareket h where h.fis_id = f.id and (h.urun_id is distinct from u.urun_id or h.miktar <= 0))
          or exists (select 1 from public.stk2_usta_hareket h where h.fis_id = f.id) or exists (select 1 from public.stk_tahsis h where h.fis_id = f.id))) z
  union all
  select 'U11', 'iş adedi: adımın normal işleri (iptal edilmemiş, kalan iptali düşülmüş) üretim adedini ya da tamirler kaynak işin teslim adedini aşıyor',
    count(*) from (
    select d.id from public.stk2_uretim_adim d join public.uretim u on u.id = d.uretim_id
      where (select coalesce(sum(a.adet - a.iptal_adet), 0) from public.stk2_atama a where a.adim_id = d.id and a.tur = 'normal' and a.durum <> 'iptal') > coalesce(u.adet, 0)
    union all select k.id from public.stk2_atama k
      where (select coalesce(sum(a.adet - a.iptal_adet), 0) from public.stk2_atama a where a.kaynak_atama_id = k.id and a.durum <> 'iptal') > k.teslim_adet) z
  union all
  select 'U12', 'üretim durumu: kayıtlı tamamlanma (üretim / adım) ya da eski aşama / ilerleme / stoğa ekleme alanı tek hesaptan (stk2_a3_durum_hesap) farklı',
    count(*) from (
    select s.uretim_id from public.stk2_uretim s join public.uretim u on u.id = s.uretim_id
      cross join lateral (select public.stk2_a3_durum_hesap(s.uretim_id) h) q
      where s.tamamlanma is distinct from (q.h ->> 'tamamlanma')::timestamptz
         or u.stoga_eklendi_mi is distinct from (q.h ->> 'stoga_eklendi_mi')::boolean
         or (u.asama = 'Tamamlandı') is distinct from (q.h ->> 'tamamlandi')::boolean
         or (u.asama = 'Eksikle kapandı') is distinct from coalesce(q.h ->> 'kapanis' = 'eksikle', false)
         or s.eksikle_kapanma is distinct from (q.h ->> 'eksikle_kapanma')::timestamptz
         or u.proses_ilerleme is distinct from q.h -> 'proses_ilerleme' and jsonb_array_length(coalesce(u.proses_ilerleme, '[]'::jsonb)) <> jsonb_array_length(q.h -> 'proses_ilerleme')
         or exists (select 1 from public.stk2_uretim_adim d cross join lateral jsonb_array_elements(q.h -> 'adimlar') x
                    where d.uretim_id = s.uretim_id and x ->> 'id' = d.id and d.tamamlanma is distinct from (x ->> 'tamamlanma')::timestamptz)
         or exists (select 1 from jsonb_array_elements(coalesce(u.proses_ilerleme, '[]'::jsonb)) y cross join lateral jsonb_array_elements(q.h -> 'adimlar') x
                    where y ->> 'stk2AdimId' = x ->> 'id' and (y ->> 'tamamlandiMi')::boolean is distinct from (x ->> 'tamam')::boolean)) z
  union all
  select 'U13', 'işlem ↔ fiş: A3 türünde fiş tek işleme bağlı değil, işlemin ana fişi bağlı fişlerinde yok ya da fiş iptali işlem iptaliyle uyumsuz',
    count(*) from (
    select f.id from public.stk2_fis f where f.tur in ('UST', 'TUK', 'IAD', 'AKT', 'KAP', 'MAM')
      and (select count(*) from public.stk2_uretim_islem_fis x where x.fis_id = f.id) <> 1
    union all select e.id from public.stk2_uretim_islem e where e.fis_id is not null
      and not exists (select 1 from public.stk2_uretim_islem_fis x where x.islem_id = e.id and x.fis_id = e.fis_id)
    union all select x.fis_id from public.stk2_uretim_islem_fis x join public.stk2_uretim_islem e on e.id = x.islem_id join public.stk2_fis f on f.id = x.fis_id
      where f.tur <> 'AYR' and f.iptal <> e.iptal) z
  union all
  select 'U14', 'hurda: işin hurda adedi ≠ geçerli hurda kayıtları toplamı, hurda kaydı Teslim Al dışı işleme / başka işe bağlı ya da hurda işleminde stok / usta satırı dışı yazım',
    count(*) from (
    select t.id from public.stk2_atama t
      where t.hurda_adet <> coalesce((select sum(h.adet) from public.stk2_uretim_hurda h join public.stk2_uretim_islem e on e.id = h.islem_id
                                       where h.atama_id = t.id and not e.iptal), 0)
    union all select h.islem_id from public.stk2_uretim_hurda h join public.stk2_uretim_islem e on e.id = h.islem_id
      where e.tur <> 'teslim_al' or e.atama_id is distinct from h.atama_id or e.uretim_id <> h.uretim_id) z
  union all
  select 'U15', 'eksikle kapanış: kayıt / işlem uyumsuz, kapanmış üretimde açık iş, kapanış sayıları güncel sayılardan farklı ya da tamamlanma ile birlikte',
    count(*) from (
    select e.id from public.stk2_uretim_islem e where e.tur = 'eksikle_kapat' and not exists (select 1 from public.stk2_uretim_kapanis k where k.islem_id = e.id)
    union all select k.islem_id from public.stk2_uretim_kapanis k join public.stk2_uretim_islem e on e.id = k.islem_id
      where e.tur <> 'eksikle_kapat' or e.uretim_id <> k.uretim_id
    union all select s.uretim_id from public.stk2_uretim s where s.eksikle_kapanma is not null and s.tamamlanma is not null
    union all select (select count(*) from public.stk2_uretim_islem e2 where e2.uretim_id = s.uretim_id and e2.tur = 'eksikle_kapat' and not e2.iptal)::text
      from public.stk2_uretim s where (select count(*) from public.stk2_uretim_islem e2 where e2.uretim_id = s.uretim_id and e2.tur = 'eksikle_kapat' and not e2.iptal) > 1
    union all select k.islem_id from public.stk2_uretim_kapanis k join public.stk2_uretim_islem e on e.id = k.islem_id and not e.iptal
      join public.stk2_uretim_v v on v.uretim_id = k.uretim_id
      where v.son_adim_acik > 0 or v.saglam <> k.saglam or v.hurda <> k.hurda or v.uretilmeyen <> k.uretilmeyen or v.planlanan <> k.planlanan
         or exists (select 1 from public.stk2_atama a where a.uretim_id = k.uretim_id and a.durum <> 'iptal' and a.adet - a.teslim_adet - a.iptal_adet - a.hurda_adet > 0)) z
  union all
  select 'U16', 'bayat kalem çözme (YCZ): belgesiz fiş, fiziksel / tahsis / usta satırı, tek yolda azaltan satırı dışında satır ya da belge ile satır uyumsuz',
    count(*) from (
    select f.id from public.stk2_fis f where f.tur = 'YCZ' and not exists (select 1 from public.stk2_yolda_coz_belge b where b.fis_id = f.id)
    union all select b.fis_id from public.stk2_yolda_coz_belge b join public.stk2_fis f on f.id = b.fis_id where f.tur <> 'YCZ'
    union all select f.id from public.stk2_fis f where f.tur = 'YCZ' and (exists (select 1 from public.stk2_hareket h where h.fis_id = f.id)
      or exists (select 1 from public.stk_tahsis t where t.fis_id = f.id) or exists (select 1 from public.stk2_usta_hareket u where u.fis_id = f.id))
    union all select b.fis_id from public.stk2_yolda_coz_belge b
      where (select count(*) from public.stk_yolda_bag y where y.fis_id = b.fis_id) <> 1
         or not exists (select 1 from public.stk_yolda_bag y where y.fis_id = b.fis_id and y.miktar = -b.miktar and y.alis_kalem_id = b.alis_kalem_id
                          and y.ihtiyac_id = b.ihtiyac_id and y.esleme_id = b.esleme_id)) z;

-- ───────────────────────────── ERİŞİM ─────────────────────────────
-- A1 / A2 kalıbı: her nesnede ÖNCE üç uygulama rolünden her hak geri alınır, SONRA yalnız gereken verilir. Tablolar oturumlu kullanıcıya
-- yalnız okunur; yazma yalnız sekiz kullanıcı işleviyle. İç işlevler (stk2_a3_*) hiçbir uygulama rolüne açılmaz. İstek defteri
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
                           'stk2_uretim_islem','stk2_uretim_islem_fis','stk2_uretim_hurda','stk2_uretim_kapanis','stk2_yolda_coz_belge'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public', t);
    foreach r in array roller loop execute format('revoke all on public.%I from %I', t, r); end loop;
    if 'authenticated' = any (roller) then
      execute format('grant select on public.%I to authenticated', t);
      execute format('create policy m3_okuma on public.%I for select to authenticated using (true)', t);
    end if;
  end loop;
  foreach r in array roller loop execute format('revoke all on public.stk2_istek from %I', r); end loop;
  -- Dar durum izni ve b3a yedeği: hiçbir uygulama rolüne HİÇBİR hak yok (okuma dahil); yalnız tanımlayıcı haklı işlevler.
  foreach t in array array['stk2_a3_durum_izin', 'stk2_a3_b3a_yedek'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public', t);
    foreach r in array roller loop execute format('revoke all on public.%I from %I', t, r); end loop;
  end loop;
  foreach t in array array['stk2_uretim_ihtiyac_v','stk2_usta_v','stk2_atama_v','stk2_uretim_v','stk2_uretim_adim_v','stk2_uretim_islem_v',
                           'stk2_ayirma_oneri_v','stk2_a3_denetim_v','stk2_uretim_islem_fis_v','stk2_uretim_geri_v','stk2_ihtiyac_fis_v',
                           'stk2_uretim_liste_v'] loop
    execute format('revoke all on public.%I from public', t);
    foreach r in array roller loop execute format('revoke all on public.%I from %I', t, r); end loop;
    if 'authenticated' = any (roller) then execute format('grant select on public.%I to authenticated', t); end if;
  end loop;
  for t in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and (p.proname like 'stk2_a3%' or p.proname in ('stk2_uretim_baslat','stk2_is_ver','stk2_teslim_al',
             'stk2_iade_al','stk2_aktar','stk2_malzeme_kapat','stk2_is_iptal','stk2_uretim_geri_al','stk2_uretim_geri_engel','stk2_uretim_eksikle_kapat',
             'stk2_yolda_bayat_coz')) loop
    execute format('revoke all on function %s from public', t);
    foreach r in array roller loop execute format('revoke all on function %s from %I', t, r); end loop;
  end loop;
  if 'authenticated' = any (roller) then
    for t in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
             where n.nspname = 'public' and p.proname in ('stk2_uretim_baslat','stk2_is_ver','stk2_teslim_al','stk2_iade_al','stk2_aktar',
               'stk2_malzeme_kapat','stk2_is_iptal','stk2_uretim_geri_al','stk2_uretim_geri_engel','stk2_uretim_eksikle_kapat','stk2_yolda_bayat_coz') loop
      -- stk2_uretim_geri_engel salt okur ve ÇAĞIRANIN haklarıyla çalışır (security invoker): açılması okuma hakkını genişletmez.
      execute format('grant execute on function %s to authenticated', t);
    end loop;
  end if;
  foreach t in array array['stk2_usta_hareket_id_seq', 'stk2_usta_kaynak_bag_id_seq'] loop
    execute format('revoke all on sequence public.%I from public', t);
    foreach r in array roller loop execute format('revoke all on sequence public.%I from %I', t, r); end loop;
  end loop;
end $$;

commit;
