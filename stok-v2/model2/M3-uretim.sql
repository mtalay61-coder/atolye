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
--   * USTA ROLÜ (A3 11. tur, kullanıcı kararı 13 Aralık): iş etkin PERSONEL ya da FASON cariye verilir; müşteri / tedarikçi olmak tek başına
--     yetmez ("Her İkisi" = müşteri + tedarikçi, personel DEĞİL). Rol cari kaydının kimliğiyle sunucuda denetlenir (stk2_usta_rol) ve işe
--     yazılır (stk2_atama.usta_rol); ekran listesi aynı kuraldan (stk2_usta_aday_v).
--   * HURDA TELAFİSİ (226 §10.4-a): hurda kapasiteyi kendiliğinden AÇMAZ; yeniden üretim kaynak hurda kaydına bağlı açık telafi işlemiyle
--     (stk2_uretim_telafi) açılır. Bir hurdanın geçerli telafileri toplamı o hurdanın adedini aşamaz (aynı hurda ikinci kez kapasite
--     açmaz); telafiyle verilen iş telafi kimliğini taşır ve yalnız o telafinin kovasından düşer.
--   * HURDA AKIBETİ (226 §10.4-c): serbest metin yerine Tanımlar'dan durum (stk2_hurda_durum, ad geçmişli) + açıklama + konum (depo
--     kimliği); her değişiklik EKLENEN bir hareket satırı (stk2_hurda_hareket; önceki satır değişmez). Hurda stok değildir: akıbet ve
--     telafi hiçbir stok / tahsis / usta satırı yazmaz (tüketilmiş hammadde TÜK'te bir kez düşer).
-- A1 / A2 NESNELERİNDE DEĞİŞEN (hepsi geri al dosyasında A2 hâline döner; şema dökümüyle ölçülür)
--   stk2_fis.tur ve stk2_istek.islem denetimleri yeni değerlerle genişler · stk2_a2_ihtiyac_kilitle / _denetle (kural 7 usta terimi) ·
--   stk2_istek_sonuc (A3 işlem türleri için yetki + iki alan: islem_id, uretim_id) · stk2_ihtiyac_v'nin eksik sütunu usta terimini içerir ·
--   stk2_fis'e A3 fişi koruma tetikleyicisi.
-- MEVCUT (CANLIDA OLAN) İŞLEVDE DEĞİŞEN: YALNIZ b3a_yazma_koru'ya TEK DAR İSTİSNA (uretim + UPDATE + bu işlemin durum izni; bkz. DURUM
--   YAZIMI İÇİN DAR İZİN). Önkoşul: gövde bilinen sürümde (e415abc3…). Özgün gövde yedeklenir, geri al aynen geri yazar ve parmak izini ölçer.
-- MEVCUT (CANLIDA OLAN) TABLOLARA EKLENEN: YALNIZ ÜÇ TETİKLEYİCİ
--   uretim / uretim_atamalari: sürüm 2 üretimin malzeme / ilerleme alanlarını eski yol değiştiremez, atama ekleyemez, satırı silemez (M2201).
--   Sürüm 1 üretimlerde hiçbir şey yapmaz. Satır, sütun, işlev gövdesi değişmez.
--   urunler (A3-R): yeni dönem açıkken reçete düzenlemesi eski istemciden reddedilir, yeni istemcide değişen satırın prosesi / birimi kimlikle
--   olmalı (M2283 / M2284). D0'da hiçbir şey yapmaz. Paket R (model 1) işlevleri ve tetikleyicileri DEĞİŞMEZ.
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
  -- A3-R'nin dayandığı mevcut yardımcılar (canlıda var; burada yalnız varlıkları denetlenir, gövdeleri değişmez).
  if to_regprocedure('public.stk_nrm(text)') is null or to_regprocedure('public.stk_yer_tutucu_mu(text)') is null
     or to_regclass('public.tanimlar') is null or to_regclass('public.urun_birim') is null or to_regclass('public.urun_stok_ayar') is null then
    raise exception 'M3 önkoşulu: A3-R için stk_nrm / stk_yer_tutucu_mu / tanimlar / urun_birim / urun_stok_ayar bulunamadı — kurulum yapılmadı';
  end if;
  foreach ad in array array['stk2_uretim','stk2_uretim_adim','stk2_atama','stk2_usta_hareket','stk2_usta_bakiye','stk2_usta_kaynak_bag',
                            'stk2_uretim_islem'] loop
    if to_regclass('public.' || ad) is not null then
      raise exception 'M3 önkoşulu: % zaten var — kurulum yapılmadı (önce geri al dosyasını çalıştırın ya da durumu inceleyin)', ad;
    end if;
  end loop;
  select md5(string_agg(pg_get_functiondef(p.oid), chr(10) order by p.oid::regprocedure::text collate "C")) into v_iz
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
                   'yolda_bayat_coz', 'recete_dogrula', 'hurda_telafi', 'hurda_akibet', 'hurda_durum', 'usta_fason'));
-- A3 15. tur: fire nedeni Tanımlar'dan KİMLİKLE seçilir (220 §1588) — neden türlerine FIRE eklenir (A2'nin DEV eklemesiyle aynı düzen;
-- geri alma A2 tanımına döner, FIRE türlü neden varsa geri alma durur).
alter table public.stk2_neden drop constraint stk2_neden_turler_check;
alter table public.stk2_neden add constraint stk2_neden_turler_check
  check (cardinality(turler) > 0 and turler <@ array['CIK', 'SAY', 'ACD', 'GERI', 'DEV', 'FIRE']);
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
-- usta_rol: iş verildiği anda sunucunun cari kimliğinden okuduğu rol (personel | fason; stk2_usta_rol). Sonradan cari tipi değişse de işin
-- hangi rolle verildiği belgede kalır (fason işin sevk belgesi A3-E sonrası bu alana dayanır).
-- telafi_islem_id: işin kapasitesi bir HURDA TELAFİSİNDEN geliyorsa o telafi (yalnız normal iş). Boşsa planlanan adet kovasından düşer.
create table public.stk2_atama (
  id text primary key default ('atm-' || replace(gen_random_uuid()::text, '-', '')),
  donem_id text not null references public.stk2_donem (id),
  uretim_id text not null references public.stk2_uretim (uretim_id),
  adim_id text not null references public.stk2_uretim_adim (id),
  personel_id text not null check (btrim(personel_id) <> ''),
  usta_rol text not null check (usta_rol in ('personel', 'fason')),
  telafi_islem_id text,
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
  check (tur = 'normal' or telafi_islem_id is null),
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
  tur text not null check (tur in ('baslat', 'is_ver', 'teslim_al', 'iade_al', 'aktar', 'kapat', 'is_iptal', 'eksikle_kapat', 'telafi', 'hurda_akibet')),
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
  -- A3 12. tur (kullanıcı kuralı): iş verme iptalinin gerekçesi zorunlu; öbür işlemlerde boş.
  gerekce text,
  check (iptal = (iptal_zamani is not null)),
  check ((tur = 'is_iptal') = (gerekce is not null and btrim(gerekce) <> ''))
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

-- HURDA KAYDI (Teslim Al'ın parçası): yapıldı ve bozuldu. Stok / usta satırı YOK (hammadde TÜK'te bir kez düşer); geçerliliği bağlı
-- işlemin geçerliliğidir (işlem geri alınınca kayıt geçersiz, satır değişmez). gerekce = neden bozuldu. HURDA KAYDININ KİMLİĞİ = Teslim Al
-- işleminin kimliği (islem_id; telafi ve akıbet hareketleri buna bağlanır). Akıbet (durum / konum / açıklama) bu satırda DEĞİL,
-- stk2_hurda_hareket'te (ilk hareket aynı Teslim Al işleminde yazılır; sonrakiler stk2_hurda_akibet ile eklenir).
create table public.stk2_uretim_hurda (
  islem_id text primary key references public.stk2_uretim_islem (id),
  donem_id text not null references public.stk2_donem (id),
  uretim_id text not null references public.stk2_uretim (uretim_id),
  atama_id text not null references public.stk2_atama (id),
  adim_id text not null references public.stk2_uretim_adim (id),
  adet numeric not null check (adet > 0),
  gerekce text not null check (btrim(gerekce) <> ''),
  olusturma timestamptz not null default now()
);
create index stk2_uretim_hurda_atama on public.stk2_uretim_hurda (atama_id);

-- HURDA DURUM TANIMLARI (Tanımlar; 226 §10.4-c): kimlik, ad, sıra, etkin, konum_gerekli (true: bu durumda hurdanın fiziksel yeri bir depo
-- kimliğiyle yazılır — ör. "hurda alanında tutuluyor"; false: tesis dışı / yok edildi — konum yazılmaz). Silinmez (pasif yapılır); pasif
-- durum yeni harekette seçilemez, eski harekette kimliğiyle (güncel adıyla) görünür. Kurulum VARSAYILAN DURUM EKLEMEZ (liste kullanıcının):
-- etkin tanım yoksa hurda kaydı yapılamaz (M2227). Yalnız stk2_hurda_durum_kaydet yazar; her alan değişikliği geçmişe eklenir.
create table public.stk2_hurda_durum (
  id text primary key default ('hdr-' || replace(gen_random_uuid()::text, '-', '')),
  ad text not null check (btrim(ad) <> ''),
  konum_gerekli boolean not null,
  aktif boolean not null default true,
  sira int not null default 0,
  olusturma timestamptz not null default now(),
  guncelleme timestamptz not null default now()
);
-- Etkin durumlar arasında ad tekil (büyük / küçük harf ve baş / son boşluk duyarsız; stk_depo D-1 kalıbı).
create unique index stk2_hurda_durum_ad_aktif on public.stk2_hurda_durum (lower(btrim(ad))) where aktif;
create table public.stk2_hurda_durum_gecmis (
  id bigint generated always as identity primary key,
  durum_id text not null references public.stk2_hurda_durum (id),
  istek text not null references public.stk2_istek (istek),
  alan text not null check (alan in ('olusturma', 'ad', 'konum_gerekli', 'aktif', 'sira')),
  eski text,
  yeni text,
  olusturan uuid default auth.uid(),
  olusturma timestamptz not null default now()
);
create index stk2_hurda_durum_gecmis_durum on public.stk2_hurda_durum_gecmis (durum_id);

-- HURDA HAREKETİ (akıbet izi): her durum / konum değişikliği EKLENEN satır; önceki satır değişmez. onceki_hareket_id = yazılırken geçerli
-- son hareket (ilk harekette boş). Geçerlilik = yazan işlemin (islem_id) ve hurdanın geçerliliği; geri alınan hareketin yerine önceki
-- geçerli hareket "son" olur. Stok / tahsis / usta defterine YAZMAZ, fiş yoktur. olusturan = oturum kimliği (görünümlerde gösterilmez).
create table public.stk2_hurda_hareket (
  id text primary key default ('hhr-' || replace(gen_random_uuid()::text, '-', '')),
  donem_id text not null references public.stk2_donem (id),
  hurda_islem_id text not null references public.stk2_uretim_hurda (islem_id),
  islem_id text not null references public.stk2_uretim_islem (id),
  onceki_hareket_id text references public.stk2_hurda_hareket (id),
  durum_id text not null references public.stk2_hurda_durum (id),
  konum_depo_id text references public.stk_depo (id),
  aciklama text,
  olusturan uuid default auth.uid(),
  olusturma timestamptz not null default now()
);
create index stk2_hurda_hareket_hurda on public.stk2_hurda_hareket (hurda_islem_id);
create unique index stk2_hurda_hareket_islem on public.stk2_hurda_hareket (islem_id);

-- HURDA TELAFİSİ (226 §10.4-a): kaynak hurda kaydına bağlı açık telafi; KİMLİĞİ = telafi işleminin kimliği. adim_id = hurdanın adımı:
-- telafi, sırası bu adıma kadar (dahil) olan adımlarda o kadar adet ek iş kapasitesi açar (bozulan parça baştan o adıma kadar yeniden
-- yapılır; sonraki adımlar zaten o parçayı almamıştır — planlanan kapasiteleri yeter). Σ geçerli telafi (hurda başına) ≤ hurda adedi.
-- Geçerlilik = işlemin geçerliliği. Stok / usta satırı yazmaz; malzeme, telafi işine olağan İşi Ver (UST) ile verilir.
-- A3 12. tur (kullanıcı kuralı): telafi kaynak hurdaya, MAMUL VARYANTINA ve BEDENİNE bağlıdır (olcu_id + varyant_id = hurdanın o bedeni,
-- stk2_uretim_hurda_beden); bir bedendeki hurda başka bedenin tavanını artırmaz. baslangic_adim_id = telafinin başladığı adım (hurda
-- adımı ya da öncesi; kimlikle seçilir). Telafi TEK BİR AKIŞTIR: başlangıç adımında telafi adedi kadar iş verilebilir; sonraki her adımda
-- (hurda adımına kadar) yalnız bir önceki adımda bu telafiyle SAĞLAM teslim alınan kadar (stk2_a3_telafi_kapasite) — aynı hurda için
-- her adımda ayrı bir telafi hakkı doğmaz. Hurda adımından sonraki adımlara geçiş normal üretim sırasıdır (planlanan kova: hurdalı
-- birim oraya hiç ulaşmamıştı).
create table public.stk2_uretim_telafi (
  islem_id text primary key references public.stk2_uretim_islem (id),
  donem_id text not null references public.stk2_donem (id),
  uretim_id text not null references public.stk2_uretim (uretim_id),
  hurda_islem_id text not null references public.stk2_uretim_hurda (islem_id),
  adim_id text not null references public.stk2_uretim_adim (id),
  baslangic_adim_id text not null references public.stk2_uretim_adim (id),
  olcu_id text,
  varyant_id text not null,
  adet numeric not null check (adet > 0),
  gerekce text not null check (btrim(gerekce) <> ''),
  olusturan uuid default auth.uid(),
  olusturma timestamptz not null default now()
);
create index stk2_uretim_telafi_hurda on public.stk2_uretim_telafi (hurda_islem_id);

-- HURDANIN BEDEN / VARYANT DAĞILIMI (A3 12. tur): Teslim Al'da hurda adedinin hangi bedenden olduğu (çok bedenli emirde açıkça girilir,
-- tahmin edilmez; tek bedenli emirde o beden). varyant_id = mamulün (ürün + emrin rengi + beden) varyant kaydı — hurda anında kimlikle
-- çözülür ve SABİTLENİR (emrin rengi sonradan değişse de telafinin bağı değişmez). Geçerliliği hurdanın geçerliliğidir.
create table public.stk2_uretim_hurda_beden (
  id bigint generated always as identity primary key,
  islem_id text not null references public.stk2_uretim_hurda (islem_id),
  donem_id text not null references public.stk2_donem (id),
  olcu_id text,
  varyant_id text not null,
  adet numeric not null check (adet > 0)
);
create unique index stk2_uretim_hurda_beden_tekil on public.stk2_uretim_hurda_beden (islem_id, coalesce(olcu_id, ''));

-- FASON ROLÜ KİMLİKLE (A3 12. tur, kullanıcı kuralı): "Fason rolü kimlikle tutulsun; «Fasoncu» adının değişmesi iş alma hakkını
-- değiştirmesin; mevcut etiket yalnız kontrollü ilk eşleme için kullanılsın." Model 1'de cari tipi etiketi (ek->>'altTip') kimliksiz bir
-- addır ve Tanımlar'da yeniden adlandırılınca bütün carilerde değişir. Bu tablo cari KİMLİĞİNE bağlı rol kaydıdır: aktif = fason ustadır;
-- aktif false = açıkça fason DEĞİL (karar verilmiş). Satır yoksa karar verilmemiştir. Silinmez; her değişiklik geçmişe eklenir.
-- Yazanlar: stk2_usta_fason_ilk_esleme (etiketi bugün «Fasoncu» olan carileri, kullanıcı tek tek onaylayarak — kaynak 'ilk_esleme', o
-- anki etiket geçmişe kanıt olarak yazılır) ve stk2_usta_fason_kaydet (elle ekle / çıkar — kaynak 'elle'). İş verme kuralı bu tablodan
-- okur, etiketten OKUMAZ (stk2_usta_rol). cari_id yabancı anahtar DEĞİL (stk2_atama.personel_id gibi; model 1 cari silme yolunu
-- değiştirmemek için) — yazılırken cari varlığı denetlenir.
create table public.stk2_usta_fason (
  cari_id text primary key check (btrim(cari_id) <> ''),
  aktif boolean not null,
  kaynak text not null check (kaynak in ('ilk_esleme', 'elle')),
  olusturma timestamptz not null default now(),
  guncelleme timestamptz not null default now()
);
create table public.stk2_usta_fason_gecmis (
  id bigint generated always as identity primary key,
  cari_id text not null references public.stk2_usta_fason (cari_id),
  istek text not null references public.stk2_istek (istek),
  eski boolean,
  yeni boolean not null,
  kaynak text not null check (kaynak in ('ilk_esleme', 'elle')),
  etiket text,
  olusturan uuid default auth.uid(),
  olusturma timestamptz not null default now()
);
create index stk2_usta_fason_gecmis_cari on public.stk2_usta_fason_gecmis (cari_id);
alter table public.stk2_atama add constraint stk2_atama_telafi_fk foreign key (telafi_islem_id) references public.stk2_uretim_telafi (islem_id);
create index stk2_atama_telafi on public.stk2_atama (telafi_islem_id) where telafi_islem_id is not null;

-- EKSİKLE KAPANIŞ KAYDI: "Üretimi eksikle kapat" işleminin sayıları (kapatma anındaki sunucu hesabı) + gerekçe + kullanıcı + sunucu zamanı.
-- Geçerliliği bağlı işlemin geçerliliğidir (geri alınınca kayıt geçersiz; satır değişmez).
create table public.stk2_uretim_kapanis (
  islem_id text primary key references public.stk2_uretim_islem (id),
  donem_id text not null references public.stk2_donem (id),
  uretim_id text not null references public.stk2_uretim (uretim_id),
  planlanan numeric not null check (planlanan > 0),
  saglam numeric not null check (saglam >= 0),
  hurda numeric not null check (hurda >= 0),
  telafi numeric not null default 0 check (telafi >= 0),
  -- A3 12. tur: açılan telafi (telafi) ile TAMAMLANAN telafi (hurda adımında telafi işiyle sağlam teslim) ve BEKLEYEN telafi (açılmış,
  -- ne tamamlanmış ne telafi işinde hurdaya çıkmış) ayrı; üretilmeyen hesabı açılan telafiyi DEĞİL üretime GİREN telafiyi kullanır.
  telafi_tamamlanan numeric not null default 0 check (telafi_tamamlanan >= 0),
  telafi_bekleyen numeric not null default 0 check (telafi_bekleyen >= 0),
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
create trigger stk2_a2_defter_koru before insert or update or delete on public.stk2_hurda_hareket
  for each row execute function public.stk2_a2_defter_koru('');
create trigger stk2_a2_defter_koru before insert or update or delete on public.stk2_uretim_telafi
  for each row execute function public.stk2_a2_defter_koru('');
create trigger stk2_a2_defter_koru before insert or update or delete on public.stk2_uretim_hurda_beden
  for each row execute function public.stk2_a2_defter_koru('');
-- Tanım tablosu dönemsizdir (defter koruması dönem ister): ayrı koruma — yalnız işlev bayrağıyla yazılır, silinmez; geçmiş satırı değişmez.
create function public.stk2_a3_tanim_koru() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if coalesce(current_setting('stk2.yaz', true), '') <> '1' then
    raise exception '% yalnız stk2_hurda_durum_kaydet ile yazılır — kayıt yapılmadı', tg_table_name using errcode = 'M2010';
  end if;
  if tg_op = 'DELETE' then
    raise exception '% satırı silinmez — durum pasif yapılır', tg_table_name using errcode = 'M2010';
  end if;
  if tg_op = 'UPDATE' and (tg_table_name <> 'stk2_hurda_durum' or new.id <> old.id or new.olusturma <> old.olusturma) then
    raise exception '% satırında değiştirilemeyen alan', tg_table_name using errcode = 'M2010';
  end if;
  return new;
end $$;
create trigger stk2_a3_tanim_koru before insert or update or delete on public.stk2_hurda_durum
  for each row execute function public.stk2_a3_tanim_koru();
create trigger stk2_a3_tanim_koru before insert or update or delete on public.stk2_hurda_durum_gecmis
  for each row execute function public.stk2_a3_tanim_koru();
-- Fason rol kaydı (dönemsiz tanım): yalnız iki işlevin bayrağıyla yazılır; silinmez; yalnız aktif / kaynak / guncelleme değişir; geçmiş
-- satırı hiç değişmez.
create function public.stk2_a3_fason_koru() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if coalesce(current_setting('stk2.yaz', true), '') <> '1' then
    raise exception '% yalnız stk2_usta_fason_ilk_esleme / stk2_usta_fason_kaydet ile yazılır — kayıt yapılmadı', tg_table_name using errcode = 'M2010';
  end if;
  if tg_op = 'DELETE' then raise exception '% satırı silinmez — fason rolü pasif yapılır', tg_table_name using errcode = 'M2010'; end if;
  if tg_op = 'UPDATE' and (tg_table_name <> 'stk2_usta_fason' or new.cari_id <> old.cari_id or new.olusturma <> old.olusturma) then
    raise exception '% satırında değiştirilemeyen alan', tg_table_name using errcode = 'M2010';
  end if;
  return new;
end $$;
create trigger stk2_a3_fason_koru before insert or update or delete on public.stk2_usta_fason
  for each row execute function public.stk2_a3_fason_koru();
create trigger stk2_a3_fason_koru before insert or update or delete on public.stk2_usta_fason_gecmis
  for each row execute function public.stk2_a3_fason_koru();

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

-- Beden (ölçü) adı: A1'in stk2_ad'ı 'olcu' türünü bilmez ("kayıt yok (b-41)" döner) ve A1 işlev parmak izi değişmesin diye ona
-- dokunulmaz; A3 iletileri bedeni bu yardımcıyla yazar. Boş kimlik = bedensiz emir; bilinmeyen kimlik açıkça "kayıt yok" der (tahmin yok).
create function public.stk2_a3_olcu_ad(p_id text) returns text
language sql stable security definer set search_path = public, pg_temp as $$
  select case when nullif(btrim(coalesce(p_id, '')), '') is null then 'bedensiz'
    else coalesce((select '«' || o.ad || '»' from public.stk_olcu o where o.id = p_id), 'ölçü kayıt yok (' || p_id || ')') end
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

-- ───────────────────────────── A3-R: REÇETEDEN ÜRETİM İHTİYACI ─────────────────────────────
-- Dayanak: 227-RECETEDEN-IHTIYAC-KAPSAMI.md (2. sürüm) ve kullanıcı kararları (12 Aralık):
--   (1) Reçete doğrulaması ZORUNLU: model 2'de kullanılan reçete sürümünün kimlikleri, birimleri ve katsayıları doğrulanmış olmalı. Her
--       üretimde yeniden onay istenmez; aynı doğrulanmış sürüm kullanılır. İlgili alan değişirse yeni sürüm yeniden doğrulanır.
--   (2) Eski istemcide reçete düzenlemesi SUNUCUDA reddedilir (ekranı gizlemek koruma sayılmaz); ret iletisi güncel reçete ekranına yönlendirir.
--   (3) Model 2 teslimi SABİTLENMİŞ üretim reçetesini okur; sonradan değişen canlı reçete başlamış üretimi etkilemez. Model 1 (Paket R)
--       davranışı DEĞİŞMEZ: iki yol üretimin model sürümüne göre ayrı çalışır (Paket R yalnız eski fiş yolunda, bu bölüm yalnız stk2 yolunda).
--   Yuvarlama: sessiz yuvarlama yok, dönüşüm sırası tanımlı. Geçmiş: başlatma geri alınınca reçete kopyası silinmez, işaretlenir.
-- KİMLİK: mevcut alanlar kullanılır — hammaddeUrunId, renkId / olcuId (hammadde rengi / ölçüsü), mamulRenkId / mamulOlcuId; yeni iki alan:
--   prosesId (Tanımlar'daki proses kaydı) ve birimId (birim tablosu). Hammaddesiz prosesler (ek.receteEkProsesler, adla) için
--   ek.receteEkProsesKimlik = { ad: prosesId }. Adlar yalnız gösterimdir; karar kimlikle verilir. Eksik eski bağ yalnız kullanıcının
--   doğrulamasıyla (stk2_recete_dogrula) yazılır; tek aday yalnız ÖNERİ olarak gösterilir, kendiliğinden yazılmaz; belirsizlikte kayıt durur.
-- DÖNÜŞÜM SIRASI (sessiz yuvarlama yok):
--   (1) katsayı = reçete satırının miktarı, REÇETE BİRİMİ cinsinden, 1 mamul için; en çok 6 ondalık (fazlası doğrulamada RET, yuvarlanmaz).
--   (2) adet = emrin toplam adedi ("Tüm Bedenler") ya da satırın bedeninin adedi; teslimde bu teslimin İŞLENEN (sağlam + hurda) adedi.
--   (3) reçete birimi miktarı = katsayı × adet (tam çarpım, ara yuvarlama yok).
--   (4) ana miktar = (3) × birim katsayısı (ürüne özgü dönüşüm urun_birim; ana birimse 1; tam çarpım).
--   (5) aynı (adım, varyant) satırları toplanır.
--   (6) toplam, hammaddenin ana birim hassasiyetine (urun_stok_ayar.ondalik / adim) oturmalı; oturmuyorsa HATA (en yakın iki geçerli değer
--       gösterilir; stk2_cevir ile aynı kural, M2054). Paket R'nin 6 hane kuralı (R18) model 1 tüketimine aittir; burada uygulanmaz:
--       hassasiyet en çok 6 ondalık olduğundan 6'dan fazla ondalıklı sonuç (6)'da zaten reddedilir — yuvarlanmaz.
-- KAPSAM DIŞI (açık; başlatmayı DURDURUR, sessizce atlanmaz): ara prosesler (ek.araProsesEklentileri ya da ara proses kaydına bağlı satır).
-- Kodlar: M2275 eşleme / hesap hatası (başlatma durur) · M2276 reçetenin bu sürümü doğrulanmamış · M2277 ekranın gördüğü hesap değişti ·
--   M2278 teslimde tüketim sabit reçeteyle uyuşmuyor · M2279 teslim beden dağılımı · M2280 doğrulamada kalan hata · M2281 doğrulama ataması
--   (var olan kimliğin üstüne yazılmaz / geçersiz) · M2282 reçete doğrulama ekranından sonra değişti · M2283 eski istemciyle reçete
--   düzenleme · M2285 fire satırında kimlikli fire nedeni yok / geçersiz (A3 15. tur) · M2284 yeni istemcide değişen / yeni satırın proses kimliği eksik ya da adıyla çelişkili, yazılmış birim kimliği adıyla
--   çelişkili ya da etkin değil (eksik birim kimliği ret DEĞİL: satır doğrulanmamış kalır, M2276), hammaddesiz prosesin kimliği yok.

-- Doğrulanmış reçete sürümü. ozet = reçetenin model 2'yi ilgilendiren alanlarının (kimlikler, kapsam, birim + dönüşüm katsayısı, katsayı,
-- "bu renkte kullanılmaz", değişken ambalaj, hammaddesiz prosesler) özeti. Ad alanları özete GİRMEZ (ad değişikliği doğrulamayı bozmaz);
-- birim dönüşüm katsayısı GİRER (katsayı değişirse sürüm yeniden doğrulanır). Aynı özet bir kez doğrulanır. Satır değişmez, silinmez.
create table public.stk2_recete_dogrulama (
  id text primary key default ('rdg-' || replace(gen_random_uuid()::text, '-', '')),
  donem_id text not null references public.stk2_donem (id),
  urun_id text not null references public.urunler (id),
  ozet text not null check (ozet ~ '^[0-9a-f]{32}$'),
  icerik jsonb not null,
  istek text not null unique references public.stk2_istek (istek),
  dogrulayan uuid default auth.uid(),
  olusturma timestamptz not null default now(),
  unique (urun_id, ozet)
);
create trigger stk2_a2_defter_koru before insert or update or delete on public.stk2_recete_dogrulama
  for each row execute function public.stk2_a2_defter_koru('');

-- Başlatılan üretimin SABİT reçetesi (R5). Başlatma anındaki doğrulanmış sürüm + hesap; teslim yalnız bunu okur. Başlatma geri alınınca
-- SİLİNMEZ: durum 'geri_alindi' + zaman + geri alma isteği (izlenebilir). Üretim başına en çok bir kopya (sürüm 2 üretim yeniden
-- başlatılamaz — M2204).
create table public.stk2_uretim_recete (
  uretim_id text primary key references public.stk2_uretim (uretim_id),
  donem_id text not null references public.stk2_donem (id),
  urun_id text not null,
  dogrulama_id text not null references public.stk2_recete_dogrulama (id),
  ozet text not null,
  icerik jsonb not null,
  hesap jsonb not null,
  hesap_iz text not null,
  bedenler jsonb not null,
  hesap_surumu int not null default 1,
  baslat_islem_id text not null unique references public.stk2_uretim_islem (id),
  durum text not null default 'gecerli' check (durum in ('gecerli', 'geri_alindi')),
  geri_alma_zamani timestamptz,
  geri_istek text references public.stk2_istek (istek),
  olusturma timestamptz not null default now(),
  check ((durum = 'geri_alindi') = (geri_alma_zamani is not null and geri_istek is not null))
);
create trigger stk2_a2_defter_koru before insert or update or delete on public.stk2_uretim_recete
  for each row execute function public.stk2_a2_defter_koru('durum,geri_alma_zamani,geri_istek');

-- Sabit kopyanın satırları: hangi reçete satırı hangi adımın hangi ihtiyacına, hangi katsayı / birim / kapsamla. Teslim tüketimi bunlardan
-- hesaplanır. kapsam 'tum' = Tüm Bedenler; 'beden' = yalnız mamul_olcu_id bedeni.
create table public.stk2_uretim_recete_satir (
  id bigint generated always as identity primary key,
  uretim_id text not null references public.stk2_uretim_recete (uretim_id),
  donem_id text not null references public.stk2_donem (id),
  adim_id text not null references public.stk2_uretim_adim (id),
  ihtiyac_id text not null references public.stk2_ihtiyac (id),
  recete_satir_id text not null,
  proses_id text not null,
  varyant_id text not null,
  hammadde_urun_id text not null,
  kapsam text not null check (kapsam in ('tum', 'beden')),
  mamul_olcu_id text,
  katsayi numeric not null check (katsayi > 0),
  birim_id text not null,
  birim_katsayi numeric not null check (birim_katsayi > 0),
  adet numeric not null check (adet > 0),
  ana_miktar numeric not null check (ana_miktar > 0),
  check ((kapsam = 'beden') = (mamul_olcu_id is not null))
);
create index stk2_uretim_recete_satir_adim on public.stk2_uretim_recete_satir (adim_id);
create trigger stk2_a2_defter_koru before insert or update or delete on public.stk2_uretim_recete_satir
  for each row execute function public.stk2_a2_defter_koru('');

-- Teslimin beden dağılımı (işlenen = sağlam + hurda). Bedene özel reçete satırı olan adımda zorunlu; geçerliliği bağlı işlemin
-- geçerliliğidir (işlem geri alınınca sayılmaz, satır değişmez). olcu_id null = bedensiz emir.
create table public.stk2_uretim_teslim_beden (
  id bigint generated always as identity primary key,
  islem_id text not null references public.stk2_uretim_islem (id),
  donem_id text not null references public.stk2_donem (id),
  uretim_id text not null,
  adim_id text not null references public.stk2_uretim_adim (id),
  olcu_id text,
  adet numeric not null check (adet > 0)
);
create index stk2_uretim_teslim_beden_adim on public.stk2_uretim_teslim_beden (adim_id);
create trigger stk2_a2_defter_koru before insert or update or delete on public.stk2_uretim_teslim_beden
  for each row execute function public.stk2_a2_defter_koru('');

-- TESLİM TÜKETİMİ (A3 14. tur — 220 §1588 "reçete önerir, gerçek tüketim ve fire ayrı"): normal işin her tesliminde ihtiyaç başına
-- sabit reçetenin ÖNERİSİ (oneri = katsayı × işlenen adet × birim katsayısı), FİİLÎ tüketim (TÜK fişinin tüketim satırları) ve fire (TÜK
-- fişinin fire satırları) AYRI saklanır. Öneriden farklı tüketim yalnız kullanıcının yazdığı gerekçeyle kabul edilir (gerekçe ancak fark
-- varken yazılır — check). Az kullanılan malzeme ustada kalır; fazla kullanım fire SAYILMAZ (fire ayrı satır, ayrı karardır). Miktarlar
-- fişin kendisinde de vardır; bu tablo yalnız öneri ↔ fiilî karşılaştırmasını ve gerekçeyi taşır (denetim tutarlılığı sınar). Geçerliliği
-- bağlı işlemin geçerliliğidir (işlem geri alınınca sayılmaz, satır değişmez). Mali alan yok. Tamir işinde yazılmaz (sabit reçete denetimi
-- tamire uygulanmaz — açık nokta).
create table public.stk2_uretim_tuketim (
  id bigint generated always as identity primary key,
  islem_id text not null references public.stk2_uretim_islem (id),
  donem_id text not null references public.stk2_donem (id),
  uretim_id text not null,
  atama_id text not null references public.stk2_atama (id),
  adim_id text not null references public.stk2_uretim_adim (id),
  ihtiyac_id text not null references public.stk2_ihtiyac (id),
  oneri numeric not null check (oneri >= 0),
  tuketim numeric not null check (tuketim >= 0),
  fire numeric not null check (fire >= 0),
  gerekce text check (gerekce is null or btrim(gerekce) <> ''),
  unique (islem_id, ihtiyac_id),
  check ((oneri = tuketim) = (gerekce is null))
);
create index stk2_uretim_tuketim_atama on public.stk2_uretim_tuketim (atama_id);
create trigger stk2_a2_defter_koru before insert or update or delete on public.stk2_uretim_tuketim
  for each row execute function public.stk2_a2_defter_koru('');

-- A3 15. tur: FİRE KAYDI — her fire satırının nedeni (Tanımlar, FIRE türlü etkin neden, KİMLİKLE) ve serbest ek açıklaması. Fire satırı
-- yazan iki yol (Teslim Al'ın TÜK'ü, malzeme hesabını kapat'ın KAP'ı) aynı işlemde yazar; miktar ana birimde, usta defterindeki fire
-- satırının mutlak değeri (denetim U26). Defter: güncelleme / silme yok; geçerlilik bağlı işlemin geçerliliği.
create table public.stk2_uretim_fire (
  id bigint generated always as identity primary key,
  islem_id text not null references public.stk2_uretim_islem (id),
  donem_id text not null references public.stk2_donem (id),
  uretim_id text not null,
  atama_id text not null references public.stk2_atama (id),
  ihtiyac_id text not null references public.stk2_ihtiyac (id),
  miktar numeric not null check (miktar > 0),
  neden_id text not null references public.stk2_neden (id),
  aciklama text check (aciklama is null or btrim(aciklama) <> '')
);
create index stk2_uretim_fire_islem on public.stk2_uretim_fire (islem_id);
create trigger stk2_a2_defter_koru before insert or update or delete on public.stk2_uretim_fire
  for each row execute function public.stk2_a2_defter_koru('');

-- Reçete satırında prosesId / birimId yazan istemcinin en düşük sürümü (eski istemci reddi, karar 2).
create function public.stk2_a3r_istemci_surumu() returns text
language sql immutable set search_path = public, pg_temp as $$ select '1.744.905'::text $$;

-- Sayı (jsonb sayı ya da sayı metni; başka her şey null). Paket R'ye bağımlı olmamak için ayrı.
create function public.stk2_a3r_sayi(v jsonb) returns numeric
language plpgsql immutable set search_path = public, pg_temp as $$
begin
  if jsonb_typeof(v) = 'number' then return (v #>> '{}')::numeric; end if;
  if jsonb_typeof(v) = 'string' and btrim(v #>> '{}') ~ '^-?[0-9]+([.][0-9]+)?\Z' then return btrim(v #>> '{}')::numeric; end if;
  return null;
end $$;

-- Ürünün varyantlarında adı tek kayda çıkan renk / ölçü (YALNIZ ÖNERİ; hiçbir yere kendiliğinden yazılmaz). Döner: (sayı, tek adayın kimliği).
create function public.stk2_a3r_aday(p_tur text, p_urun text, p_ad text, out sayi int, out aday text)
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if public.stk_yer_tutucu_mu(p_ad) then sayi := 0; return; end if;
  if p_tur = 'renk' then
    select count(distinct v.renk_id), min(v.renk_id) into sayi, aday from public.stk_varyant v join public.stk_renk r on r.id = v.renk_id
      where v.urun_id = p_urun and public.stk_nrm(r.ad) = public.stk_nrm(p_ad);
  else
    select count(distinct v.olcu_id), min(v.olcu_id) into sayi, aday from public.stk_varyant v join public.stk_olcu o on o.id = v.olcu_id
      where v.urun_id = p_urun and public.stk_nrm(o.ad) = public.stk_nrm(p_ad);
  end if;
  if sayi <> 1 then aday := null; end if;
end $$;

-- A3-E3 netleştirmesi — KİMLİK EKİ ANLAMI KORUR MU (varyant düzeyi). Model 1 satırın hammadde varyantını ADLA bulur (renk adı + beden adı,
-- yer tutucu = o boyut aranmaz); model 2 kimlikle (renkId + olcuId). Kimlik eki ancak ikisi AYNI TEK varyantı gösteriyorsa "davranışı
-- değiştirmeyen" sayılır: ad belirsizse (iki kayıt), adla bulunan başka varyantsa ya da hiçbiri tek değilse → false (onay taşınmaz).
create function public.stk2_a3r_varyant_esdeger(p_urun text, p_renk_ad text, p_beden_ad text, p_renk_id text, p_olcu_id text)
returns boolean language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  a record;
  b record;
begin
  select count(*) n, min(v.id) id into a from public.stk_varyant v left join public.stk_renk r on r.id = v.renk_id left join public.stk_olcu o on o.id = v.olcu_id
    where v.urun_id = p_urun
      and (case when public.stk_yer_tutucu_mu(p_renk_ad) then true else public.stk_nrm(r.ad) = public.stk_nrm(p_renk_ad) end)
      and (case when public.stk_yer_tutucu_mu(p_beden_ad) then true else public.stk_nrm(o.ad) = public.stk_nrm(p_beden_ad) end);
  select count(*) n, min(v.id) id into b from public.stk_varyant v
    where v.urun_id = p_urun and (p_renk_id is null or v.renk_id = p_renk_id) and (p_olcu_id is null or v.olcu_id = p_olcu_id);
  return a.n = 1 and b.n = 1 and a.id = b.id;
end $$;

-- Hammaddenin reçete biriminden ana birime katsayısı (ana birimse 1; ürüne özgü dönüşüm, "uretim" kullanımı). Yoksa null + neden.
create function public.stk2_a3r_birim_katsayi(p_urun text, p_birim text, out katsayi numeric, out neden text)
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  a public.urun_stok_ayar;
  ub public.urun_birim;
begin
  select * into a from public.urun_stok_ayar where urun_id = p_urun;
  if not found then neden := 'hammaddenin yeni stok ana birimi tanımlı değil'; return; end if;
  if not exists (select 1 from public.birim where id = p_birim and aktif) then neden := 'birim pasif ya da yok'; return; end if;
  if p_birim = a.ana_birim_id then katsayi := 1; return; end if;
  select * into ub from public.urun_birim where urun_id = p_urun and birim_id = p_birim and aktif;
  if not found then neden := 'bu hammadde için birimin ana birime dönüşümü tanımlı değil (zincirleme hesaplanmaz)'; return; end if;
  if not ('uretim' = any (ub.kullanim)) then neden := 'birim bu hammaddede üretim işleminde izinli değil'; return; end if;
  katsayi := ub.katsayi;
end $$;

-- Miktar hammaddenin ana birim hassasiyetine oturuyor mu; oturmuyorsa ileti (en yakın iki geçerli değer). Sessiz yuvarlama yok.
create function public.stk2_a3r_hassasiyet(p_urun text, p_ana numeric) returns text
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  a public.urun_stok_ayar;
  v_adim numeric;
begin
  select * into a from public.urun_stok_ayar where urun_id = p_urun;
  if not found then return 'hammaddenin yeni stok ana birimi tanımlı değil'; end if;
  v_adim := coalesce(a.adim, power(10::numeric, -a.ondalik));
  if p_ana = round(p_ana, a.ondalik) and mod(p_ana, v_adim) = 0 then return null; end if;
  return format('ana miktar %s ürünün hassasiyetine (%s ondalık%s) oturmuyor; en yakın geçerli değerler %s / %s — sessiz yuvarlama yapılmaz',
    trim_scale(p_ana), a.ondalik, case when a.adim is not null then ', adım ' || trim_scale(a.adim) else '' end,
    case when floor(p_ana / v_adim) * v_adim > 0 then trim_scale(floor(p_ana / v_adim) * v_adim)::text else '—' end,
    trim_scale(ceil(p_ana / v_adim) * v_adim));
end $$;

-- REÇETENİN MODEL 2 İÇERİĞİ (R1 / R2 / R3'ün ortak çekirdeği; salt okur). Ürünün reçetesini kimliklerle denetler, her eksik / çelişkili bağı
-- satır satır HATA olarak listeler (öneri yalnız tek aday varsa), hatasızsa özet üretir. Ad yalnız ileti / gösterim içindir.
-- Döner: { urun_id, recete_iz (ham reçetenin izi — doğrulama ekranı bayatlık denetimi), ozet (hatasızsa), icerik, hatalar[], satirlar[],
--          ek_prosesler[], ara_baglar[] }. Hata: { satir_id, sira, alan, sinif, ileti, oneri_id, adaylar[{id, ad}] }.
-- Proses / ara proses görünen adı (ileti için; kimlik yoksa kimliğin kendisi).
create function public.stk2_a3r_proses_ad(p_id text) returns text
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce((select '«' || (p ->> 'ad') || '»' from public.tanimlar t,
      jsonb_array_elements(coalesce(case when jsonb_typeof(t.veri -> 'prosesler') = 'array' then t.veri -> 'prosesler' end, '[]'::jsonb)
        || coalesce(case when jsonb_typeof(t.veri -> 'araProsesler') = 'array' then t.veri -> 'araProsesler' end, '[]'::jsonb)) p
    where t.id = 'tekil' and p ->> 'id' = p_id limit 1), 'kayıt yok (' || coalesce(p_id, 'boş') || ')')
$$;

-- A3-R2: çekirdek ürün kaydından AYRI (p_recete / p_ek doğrudan): ürün kartı (p_urun dolu) ve Modelhane ön denetimi (p_urun boş — mamulün
-- henüz renk / beden kaydı yok, mamul rengi / bedeni denetimi atlanır; geri kalan kural BİREBİR aynı) aynı işlevden geçer.
create function public.stk2_a3r_icerik_cekirdek(p_urun text, p_ad text, p_recete jsonb, p_ek jsonb) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  u record;
  v_model boolean := p_urun is null;
  v_araek jsonb;
  v_asilk jsonb;
  v_bagli text[] := '{}';
  v_asil_ids text[] := '{}';
  v_baglar jsonb := '[]'::jsonb;
  v_liste jsonb;
  eb record;
  aid text;
  v_pros jsonb;
  v_ara jsonb;
  x jsonb;
  v_i int := 0;
  h jsonb;
  v_hatalar jsonb := '[]'::jsonb;
  v_satirlar jsonb := '[]'::jsonb;
  v_icerik jsonb := '[]'::jsonb;
  v_ekler jsonb := '[]'::jsonb;
  v_ek_ids jsonb := '[]'::jsonb;
  v_idler text[] := '{}';
  sid text;
  v_kul boolean;
  pad text; pid text;
  hid text; h_kat text; h_tip text; h_birim text; h_ad text;
  v_amb boolean;
  rid text; oid_ text; vid text;
  mrid text; mb text; moid text; v_kapsam text;
  bid text; bad text; bk record; v_bk numeric;
  k numeric;
  c record;
  v_ad text;
  v_map jsonb;
  v_iz text;
  v_ozet text;
  sat jsonb;
  v_amz text[] := '{}';
  v_mz jsonb;
begin
  select p_urun as id, p_ad as ad, p_recete as recete, coalesce(case when jsonb_typeof(p_ek) = 'object' then p_ek end, '{}'::jsonb) as ek into u;
  select coalesce(case when jsonb_typeof(veri -> 'prosesler') = 'array' then veri -> 'prosesler' end, '[]'::jsonb),
         coalesce(case when jsonb_typeof(veri -> 'araProsesler') = 'array' then veri -> 'araProsesler' end, '[]'::jsonb)
    into v_pros, v_ara from public.tanimlar where id = 'tekil';
  v_pros := coalesce(v_pros, '[]'::jsonb); v_ara := coalesce(v_ara, '[]'::jsonb);
  v_iz := md5(coalesce(u.recete, 'null'::jsonb)::text || '|' || coalesce(u.ek -> 'receteEkProsesler', 'null'::jsonb)::text || '|'
    || coalesce(u.ek -> 'receteEkProsesKimlik', 'null'::jsonb)::text || '|' || coalesce(u.ek -> 'araProsesEklentileri', 'null'::jsonb)::text
    || '|' || coalesce(u.ek -> 'araProsesAsilKimlik', 'null'::jsonb)::text || '|' || coalesce(u.ek -> 'araProsesMalzemesiz', 'null'::jsonb)::text);
  -- ARA PROSES BAĞLARI (A3-R2): ek.araProsesEklentileri = { "<asıl proses adı>": [ara proses kimliği, …] } (model 1 yapısı; eski kayıtta
  -- tek kimlik) + ek.araProsesAsilKimlik = { "<asıl proses adı>": "<asıl proses kimliği>" } (asıl prosesin KİMLİĞİ; ad yalnız anahtar).
  v_araek := case when jsonb_typeof(u.ek -> 'araProsesEklentileri') = 'object' then u.ek -> 'araProsesEklentileri' else '{}'::jsonb end;
  v_asilk := case when jsonb_typeof(u.ek -> 'araProsesAsilKimlik') = 'object' then u.ek -> 'araProsesAsilKimlik' else '{}'::jsonb end;
  select coalesce(array_agg(btrim(t)), '{}') into v_bagli from jsonb_each(v_araek) q,
    jsonb_array_elements_text(case jsonb_typeof(q.value) when 'array' then q.value when 'string' then jsonb_build_array(q.value) else '[]'::jsonb end) t
    where btrim(t) <> '';
  -- A3-E3 netleştirmesi — ARA PROSES "MALZEME GEREKTİRMEZ" AÇIK TANIMI: ek.araProsesMalzemesiz = [ara proses kimliği, …]. Satırı olmayan
  -- ara proses artık sırf satırı yok diye malzemesiz SAYILMAZ (unutulmuş satır ile gerçekten malzeme kullanmayan ara proses aynı
  -- görünüyordu); ya reçete satırı olur ya da bu listede açıkça işaretlenir. İşaret yalnız bağlı ara prosesler için anlamlı.
  select coalesce(array_agg(distinct btrim(t)), '{}') into v_amz
    from jsonb_array_elements_text(case when jsonb_typeof(u.ek -> 'araProsesMalzemesiz') = 'array' then u.ek -> 'araProsesMalzemesiz' else '[]'::jsonb end) t
    where btrim(t) <> '';

  for x in select value from jsonb_array_elements(case when jsonb_typeof(u.recete) = 'array' then u.recete else '[]'::jsonb end) loop
    v_i := v_i + 1;
    h := '[]'::jsonb;
    sid := nullif(btrim(coalesce(x ->> 'id', '')), '');
    hid := nullif(btrim(coalesce(x ->> 'hammaddeUrunId', '')), '');
    h_ad := coalesce(nullif(btrim(coalesce(x ->> 'hammaddeAd', '')), ''), hid, '?');
    if sid is null then
      h := h || jsonb_build_object('alan', 'id', 'sinif', 'satir', 'ileti', format('%s. satır («%s»): satır kimliği yok — reçeteyi güncel sürümde bir kez kaydedin', v_i, h_ad));
    elsif sid = any (v_idler) then
      h := h || jsonb_build_object('alan', 'id', 'sinif', 'satir', 'ileti', format('%s. satır («%s»): satır kimliği (%s) iki kez geçiyor', v_i, h_ad, sid));
    end if;
    v_idler := v_idler || coalesce(sid, '');
    v_kul := coalesce(x ->> 'kullanilmaz', '') = 'true';
    -- PROSES (bütün satırlarda; "bu renkte kullanılmaz" satırı da adımı belirler — model 1 ile aynı adım kümesi).
    pad := nullif(btrim(coalesce(x ->> 'proses', '')), '');
    pid := nullif(btrim(coalesce(x ->> 'prosesId', '')), '');
    if pid is null then
      if pad is null then
        h := h || jsonb_build_object('alan', 'prosesId', 'sinif', 'proses', 'ileti', format('%s. satır («%s»): prosesi yok', v_i, h_ad));
      elsif exists (select 1 from jsonb_array_elements(v_ara) a where public.stk_nrm(a ->> 'ad') = public.stk_nrm(pad)) then
        select count(*), min(a ->> 'id') into c from jsonb_array_elements(v_ara) a where public.stk_nrm(a ->> 'ad') = public.stk_nrm(pad);
        h := h || jsonb_build_object('alan', 'prosesId', 'sinif', 'ara_proses', 'ileti',
          format('%s. satır («%s»): «%s» ara prosesinin kimliği yok — Tanımlar''daki ara prosesi seçin%s', v_i, h_ad, pad,
            case when c.count = 1 then ' (öneri: adı aynı tek kayıt)' else format(' (adı aynı %s kayıt — belirsiz)', c.count) end),
          'oneri_id', case when c.count = 1 then c.min end);
      else
        select count(*), min(p ->> 'id') into c from jsonb_array_elements(v_pros) p where public.stk_nrm(p ->> 'ad') = public.stk_nrm(pad);
        h := h || jsonb_build_object('alan', 'prosesId', 'sinif', 'proses', 'ileti',
          format('%s. satır («%s»): «%s» prosesinin kimliği yok — Tanımlar''daki prosesi seçin%s', v_i, h_ad, pad,
            case when c.count = 1 then ' (öneri: adı aynı tek kayıt)' when c.count > 1 then format(' (adı aynı %s kayıt — belirsiz)', c.count) else ' (adı aynı kayıt yok)' end),
          'oneri_id', case when c.count = 1 then c.min end);
      end if;
    elsif exists (select 1 from jsonb_array_elements(v_pros) p where p ->> 'id' = pid) then
      v_asil_ids := v_asil_ids || pid;
    elsif exists (select 1 from jsonb_array_elements(v_ara) a where a ->> 'id' = pid) then
      -- Ara prosese bağlı hammadde satırı: ara proses bir asıl prosesin altına KİMLİKLE bağlı olmalı (adım sırası oradan gelir).
      if not (pid = any (v_bagli)) then
        h := h || jsonb_build_object('alan', 'prosesId', 'sinif', 'ara_proses', 'ileti',
          format('%s. satır («%s»): ara proses %s ürünün hiçbir asıl prosesine bağlı değil — ürün kartında bir asıl prosesin altına ekleyin',
            v_i, h_ad, public.stk2_a3r_proses_ad(pid)));
      end if;
    else
      h := h || jsonb_build_object('alan', 'prosesId', 'sinif', 'proses',
        'ileti', format('%s. satır («%s»): proses kimliği (%s) Tanımlar''daki proses / ara proseslerde yok', v_i, h_ad, pid));
    end if;
    -- MAMUL RENGİ (kimlikle; yer tutucu = renksiz mamul).
    mrid := null;
    if not v_model and not public.stk_yer_tutucu_mu(x ->> 'mamulRenk') then
      mrid := nullif(btrim(coalesce(x ->> 'mamulRenkId', '')), '');
      if mrid is null then
        select * into c from public.stk2_a3r_aday('renk', p_urun, x ->> 'mamulRenk');
        h := h || jsonb_build_object('alan', 'mamulRenkId', 'sinif', 'mamul_renk', 'ileti',
          format('%s. satır («%s»): mamul rengi «%s» kimliksiz — mamulün renk kaydını seçin%s', v_i, h_ad, btrim(x ->> 'mamulRenk'),
            case when c.sayi = 1 then ' (öneri: tek kayıt)' when c.sayi > 1 then ' (belirsiz)' else '' end), 'oneri_id', c.aday);
      elsif not exists (select 1 from public.stk_varyant v where v.urun_id = p_urun and v.renk_id = mrid) then
        h := h || jsonb_build_object('alan', 'mamulRenkId', 'sinif', 'mamul_renk', 'ileti',
          format('%s. satır («%s»): mamul rengi kimliği (%s) mamulün renklerinde yok', v_i, h_ad, mrid));
      end if;
    end if;
    -- MAMUL BEDENİ: "Tüm Bedenler" kapsam; boş / yer tutucu belirsizdir (Tüm Bedenler mi, bir beden mi — kullanıcı seçer).
    mb := btrim(coalesce(x ->> 'mamulBeden', ''));
    moid := null; v_kapsam := null;
    if mb = 'Tüm Bedenler' then
      v_kapsam := 'tum';
    elsif v_model then
      null;   -- Modelhane: mamulün beden kaydı henüz yok; kapsam koleksiyona alındıktan sonra ürün kartında denetlenir
    elsif public.stk_yer_tutucu_mu(mb) then
      h := h || jsonb_build_object('alan', 'mamulBeden', 'sinif', 'mamul_beden', 'ileti',
        format('%s. satır («%s»): mamul bedeni boş — «Tüm Bedenler» ya da bir beden seçilmeli (tahmin edilmez)', v_i, h_ad));
    else
      v_kapsam := 'beden';
      moid := nullif(btrim(coalesce(x ->> 'mamulOlcuId', '')), '');
      if moid is null then
        select * into c from public.stk2_a3r_aday('olcu', p_urun, mb);
        h := h || jsonb_build_object('alan', 'mamulOlcuId', 'sinif', 'mamul_beden', 'ileti',
          format('%s. satır («%s»): mamul bedeni «%s» kimliksiz — mamulün beden kaydını seçin%s', v_i, h_ad, mb,
            case when c.sayi = 1 then ' (öneri: tek kayıt)' when c.sayi > 1 then ' (belirsiz)' else '' end), 'oneri_id', c.aday);
      elsif not exists (select 1 from public.stk_varyant v where v.urun_id = p_urun and v.olcu_id = moid) then
        h := h || jsonb_build_object('alan', 'mamulOlcuId', 'sinif', 'mamul_beden', 'ileti',
          format('%s. satır («%s»): mamul bedeni kimliği (%s) mamulün bedenlerinde yok', v_i, h_ad, moid));
      end if;
    end if;
    rid := null; oid_ := null; vid := null; bid := null; k := null; v_bk := null; v_amb := false;
    if not v_kul then
      -- HAMMADDE
      select kategori, coalesce(malzeme_tipi, ''), birim into h_kat, h_tip, h_birim from public.urunler where id = hid;
      if hid is null or not found then
        h := h || jsonb_build_object('alan', 'hammaddeUrunId', 'sinif', 'hammadde', 'ileti', format('%s. satır («%s»): hammadde kaydı yok', v_i, h_ad));
      else
        v_amb := case when x ? 'ambalajDegisken' then coalesce(x ->> 'ambalajDegisken', '') = 'true'
                      else coalesce(h_kat, '') <> 'Mamul' and h_tip = 'Ambalaj' end;
        -- HAMMADDE RENGİ (değişken ambalajda renk emirdeki kutu tercihinden gelir).
        if not v_amb and not public.stk_yer_tutucu_mu(x ->> 'renk') then
          rid := nullif(btrim(coalesce(x ->> 'renkId', '')), '');
          if rid is null then
            select * into c from public.stk2_a3r_aday('renk', hid, x ->> 'renk');
            h := h || jsonb_build_object('alan', 'renkId', 'sinif', 'renk', 'ileti',
              format('%s. satır («%s»): renk «%s» kimliksiz — hammaddenin renk kaydını seçin%s', v_i, h_ad, btrim(x ->> 'renk'),
                case when c.sayi = 1 then ' (öneri: tek kayıt)' when c.sayi > 1 then ' (belirsiz)' else '' end), 'oneri_id', c.aday);
          elsif not exists (select 1 from public.stk_varyant v where v.urun_id = hid and v.renk_id = rid) then
            h := h || jsonb_build_object('alan', 'renkId', 'sinif', 'renk', 'ileti', format('%s. satır («%s»): renk kimliği (%s) hammaddenin renklerinde yok', v_i, h_ad, rid));
            rid := null;
          end if;
        end if;
        -- HAMMADDE ÖLÇÜSÜ
        if not public.stk_yer_tutucu_mu(x ->> 'beden') then
          oid_ := nullif(btrim(coalesce(x ->> 'olcuId', '')), '');
          if oid_ is null then
            select * into c from public.stk2_a3r_aday('olcu', hid, x ->> 'beden');
            h := h || jsonb_build_object('alan', 'olcuId', 'sinif', 'olcu', 'ileti',
              format('%s. satır («%s»): ölçü «%s» kimliksiz — hammaddenin ölçü kaydını seçin%s', v_i, h_ad, btrim(x ->> 'beden'),
                case when c.sayi = 1 then ' (öneri: tek kayıt)' when c.sayi > 1 then ' (belirsiz)' else '' end), 'oneri_id', c.aday);
          elsif not exists (select 1 from public.stk_varyant v where v.urun_id = hid and v.olcu_id = oid_) then
            h := h || jsonb_build_object('alan', 'olcuId', 'sinif', 'olcu', 'ileti', format('%s. satır («%s»): ölçü kimliği (%s) hammaddenin ölçülerinde yok', v_i, h_ad, oid_));
            oid_ := null;
          end if;
        end if;
        -- VARYANT (değişken ambalaj hariç): kimliklerle tek etkin kayıt.
        if not v_amb and not (h @> '[{"alan": "renkId"}]' or h @> '[{"alan": "olcuId"}]') then
          select v.id into vid from public.stk_varyant v where v.urun_id = hid and v.renk_id is not distinct from rid and v.olcu_id is not distinct from oid_ and v.aktif;
          if vid is null then
            h := h || jsonb_build_object('alan', 'varyant', 'sinif', 'varyant', 'ileti',
              format('%s. satır («%s»): hammaddenin bu renk / ölçüde etkin stok kartı satırı yok (%s / %s)', v_i, h_ad,
                coalesce(nullif(btrim(coalesce(x ->> 'renk', '')), ''), 'renksiz'), coalesce(nullif(btrim(coalesce(x ->> 'beden', '')), ''), 'ölçüsüz')));
          end if;
        end if;
        -- BİRİM (kimlik + ürüne özgü dönüşüm).
        bad := nullif(btrim(coalesce(x ->> 'birim', '')), '');
        bid := nullif(btrim(coalesce(x ->> 'birimId', '')), '');
        if bid is null then
          select count(*), min(b.id) into c from public.birim b where b.aktif
            and (public.stk_nrm(b.ad) = public.stk_nrm(coalesce(bad, h_birim)) or public.stk_nrm(b.kisa) = public.stk_nrm(coalesce(bad, h_birim)));
          h := h || jsonb_build_object('alan', 'birimId', 'sinif', 'birim', 'ileti',
            format('%s. satır («%s»): birim «%s» kimliksiz — birim kaydını seçin%s', v_i, h_ad, coalesce(bad, h_birim, 'boş'),
              case when c.count = 1 then ' (öneri: adı aynı tek kayıt)' when c.count > 1 then ' (belirsiz)' else '' end),
            'oneri_id', case when c.count = 1 then c.min end);
        else
          select * into bk from public.stk2_a3r_birim_katsayi(hid, bid);
          v_bk := bk.katsayi;   -- skaler kopya: "kullanılmaz" satırında kayıt (bk) hiç atanmaz
          if bk.katsayi is null then
            h := h || jsonb_build_object('alan', 'birimId', 'sinif', 'birim', 'ileti',
              format('%s. satır («%s»): birim %s — %s', v_i, h_ad, public.stk2_ad('birim', bid), bk.neden));
          end if;
        end if;
        -- KATSAYI: > 0, en çok 6 ondalık (yuvarlanmaz).
        k := public.stk2_a3r_sayi(x -> 'miktar');
        if k is null or k <= 0 then
          h := h || jsonb_build_object('alan', 'miktar', 'sinif', 'katsayi', 'ileti', format('%s. satır («%s»): miktar (katsayı) sıfırdan büyük sayı olmalı', v_i, h_ad));
          k := null;
        elsif k <> round(k, 6) then
          h := h || jsonb_build_object('alan', 'miktar', 'sinif', 'katsayi', 'ileti',
            format('%s. satır («%s»): katsayı %s en çok 6 ondalık olabilir — yuvarlanmaz, reçetede düzeltin', v_i, h_ad, trim_scale(k)));
          k := null;
        end if;
      end if;
    end if;
    v_hatalar := v_hatalar || (select coalesce(jsonb_agg(e || jsonb_build_object('satir_id', sid, 'sira', v_i)), '[]'::jsonb) from jsonb_array_elements(h) e);
    v_satirlar := v_satirlar || jsonb_build_object('satir_id', sid, 'sira', v_i, 'hammadde_ad', h_ad, 'hammadde_urun_id', hid,
      'proses', pad, 'proses_id', pid, 'birim', bad, 'birim_id', bid, 'renk', x ->> 'renk', 'renk_id', x ->> 'renkId', 'beden', x ->> 'beden',
      'olcu_id', x ->> 'olcuId', 'mamul_renk', x ->> 'mamulRenk', 'mamul_renk_id', x ->> 'mamulRenkId', 'mamul_beden', x ->> 'mamulBeden',
      'mamul_olcu_id', x ->> 'mamulOlcuId', 'miktar', x -> 'miktar', 'kullanilmaz', v_kul, 'ambalaj', v_amb, 'hatalar', h);
    v_icerik := v_icerik || jsonb_build_object('id', sid, 'proses_id', pid, 'kullanilmaz', v_kul, 'mamul_renk_id', mrid, 'kapsam', v_kapsam,
      'mamul_olcu_id', moid, 'hammadde_urun_id', case when not v_kul then hid end, 'renk_id', rid, 'olcu_id', oid_, 'varyant_id', vid,
      'ambalaj', v_amb, 'ambalaj_secenekleri', case when v_amb and jsonb_typeof(x -> 'ambalajSecenekleri') = 'array'
        and jsonb_array_length(x -> 'ambalajSecenekleri') > 0 then (select jsonb_agg(public.stk_nrm(e) order by public.stk_nrm(e))
        from jsonb_array_elements_text(x -> 'ambalajSecenekleri') e) end,
      'birim_id', case when not v_kul then bid end, 'birim_katsayi', trim_scale(v_bk), 'katsayi', trim_scale(k));
  end loop;

  -- HAMMADDESİZ PROSESLER (ek.receteEkProsesler adla; kimlik ek.receteEkProsesKimlik).
  v_map := case when jsonb_typeof(u.ek -> 'receteEkProsesKimlik') = 'object' then u.ek -> 'receteEkProsesKimlik' else '{}'::jsonb end;
  for v_ad in select distinct btrim(e) from jsonb_array_elements_text(case when jsonb_typeof(u.ek -> 'receteEkProsesler') = 'array'
              then u.ek -> 'receteEkProsesler' else '[]'::jsonb end) e where btrim(e) <> '' order by 1 loop
    pid := nullif(btrim(coalesce(v_map ->> v_ad, '')), '');
    h := '[]'::jsonb;
    if pid is null then
      if exists (select 1 from jsonb_array_elements(v_ara) a where public.stk_nrm(a ->> 'ad') = public.stk_nrm(v_ad)) then
        h := h || jsonb_build_object('alan', 'ekProses', 'sinif', 'ara_proses', 'ileti',
          format('hammaddesiz proses «%s» bir ara prosesin adı — ara proses hammaddesiz proses olarak eklenmez; bir asıl prosesin altına bağlayın', v_ad));
      else
        select count(*), min(p ->> 'id') into c from jsonb_array_elements(v_pros) p where public.stk_nrm(p ->> 'ad') = public.stk_nrm(v_ad);
        h := h || jsonb_build_object('alan', 'ekProses', 'sinif', 'proses', 'ileti', format('hammaddesiz proses «%s» kimliksiz — Tanımlar''daki prosesi seçin%s', v_ad,
          case when c.count = 1 then ' (öneri: adı aynı tek kayıt)' when c.count > 1 then ' (belirsiz)' else ' (adı aynı kayıt yok)' end),
          'oneri_id', case when c.count = 1 then c.min end);
      end if;
    elsif not exists (select 1 from jsonb_array_elements(v_pros) p where p ->> 'id' = pid) then
      h := h || jsonb_build_object('alan', 'ekProses', 'sinif', 'proses', 'ileti', format('hammaddesiz proses «%s»: kimlik (%s) Tanımlar''da yok', v_ad, pid));
    else
      v_ek_ids := v_ek_ids || to_jsonb(pid);
    end if;
    v_ekler := v_ekler || jsonb_build_object('ad', v_ad, 'proses_id', pid, 'hatalar', h);
    v_hatalar := v_hatalar || (select coalesce(jsonb_agg(e || jsonb_build_object('ek_ad', v_ad)), '[]'::jsonb) from jsonb_array_elements(h) e);
  end loop;
  -- ARA PROSESLER (A3-R2): her bağ asıl prosese KİMLİKLE bağlanır. Asıl kimlik bu ürünün reçete adımı (satır ya da hammaddesiz proses)
  -- olmalı ve adı bağın anahtarıyla aynı olmalı (model 1 bağı adla okur — ikisi farklı adımı göstermesin); ara kimlikler Tanımlar'daki ara
  -- proseslerde olmalı; bir ara proses tek yere bağlanır (adım sırası belirsiz kalmasın). Eksik / çelişkili bağ = hata (başlatma durur).
  v_asil_ids := v_asil_ids || coalesce((select array_agg(z #>> '{}') from jsonb_array_elements(v_ek_ids) z), '{}');
  for eb in select q.key, q.value from jsonb_each(v_araek) q order by q.key loop
    select coalesce(jsonb_agg(btrim(t) order by o), '[]'::jsonb) into v_liste
      from jsonb_array_elements_text(case jsonb_typeof(eb.value) when 'array' then eb.value when 'string' then jsonb_build_array(eb.value) else '[]'::jsonb end)
           with ordinality q(t, o) where btrim(t) <> '';
    if jsonb_array_length(v_liste) = 0 then continue; end if;
    h := '[]'::jsonb;
    for aid in select jsonb_array_elements_text(v_liste) loop
      if not exists (select 1 from jsonb_array_elements(v_ara) a where a ->> 'id' = aid) then
        h := h || jsonb_build_object('alan', 'araProses', 'sinif', 'ara_proses',
          'ileti', format('«%s» altına bağlı ara proses kimliği (%s) Tanımlar''daki ara proseslerde yok', eb.key, aid));
      elsif (select count(*) from unnest(v_bagli) z where z = aid) > 1 then
        h := h || jsonb_build_object('alan', 'araProses', 'sinif', 'ara_proses',
          'ileti', format('ara proses %s birden çok kez bağlı — bir ara proses tek asıl prosesin altında, bir kez olmalı', public.stk2_a3r_proses_ad(aid)));
      elsif aid = any (v_amz) and exists (select 1 from jsonb_array_elements(v_icerik) s where s ->> 'proses_id' = aid) then
        h := h || jsonb_build_object('alan', 'araProsesMalzemesiz', 'sinif', 'ara_proses', 'ara_proses_id', aid,
          'ileti', format('ara proses %s «malzeme gerektirmez» işaretli ama reçete satırı var — ikisinden biri kalmalı', public.stk2_a3r_proses_ad(aid)));
      elsif not (aid = any (v_amz)) and not exists (select 1 from jsonb_array_elements(v_icerik) s where s ->> 'proses_id' = aid) then
        h := h || jsonb_build_object('alan', 'araProsesMalzemesiz', 'sinif', 'ara_proses', 'ara_proses_id', aid,
          'ileti', format('ara proses %s için malzeme tanımı yok — reçete satırı ekleyin ya da «malzeme gerektirmez» olarak işaretleyin (satırsız ara proses kendiliğinden malzemesiz sayılmaz)',
            public.stk2_a3r_proses_ad(aid)));
      end if;
    end loop;
    select coalesce(jsonb_agg(t order by o), '[]'::jsonb) into v_mz from jsonb_array_elements_text(v_liste) with ordinality q(t, o) where t = any (v_amz);
    pid := nullif(btrim(coalesce(v_asilk ->> eb.key, '')), '');
    if pid is null then
      select count(*), min(p ->> 'id') into c from jsonb_array_elements(v_pros) p
        where public.stk_nrm(p ->> 'ad') = public.stk_nrm(eb.key) and (p ->> 'id') = any (v_asil_ids);
      h := h || jsonb_build_object('alan', 'araProsesAsil', 'sinif', 'ara_proses', 'ileti',
        format('«%s» altına bağlı ara prosesler asıl prosesin kimliğiyle bağlı değil — asıl prosesi seçin%s', eb.key,
          case when c.count = 1 then ' (öneri: reçetede adı aynı tek proses)' when c.count > 1 then ' (belirsiz)' else ' (reçetede adı aynı proses yok)' end),
        'oneri_id', case when c.count = 1 then c.min end);
    elsif not exists (select 1 from jsonb_array_elements(v_pros) p where p ->> 'id' = pid) then
      h := h || jsonb_build_object('alan', 'araProsesAsil', 'sinif', 'ara_proses',
        'ileti', format('«%s» bağının asıl proses kimliği (%s) Tanımlar''daki proseslerde yok', eb.key, pid));
    elsif not (pid = any (v_asil_ids)) then
      h := h || jsonb_build_object('alan', 'araProsesAsil', 'sinif', 'ara_proses',
        'ileti', format('%s bu ürünün reçetesinde adım değil (satırı ya da hammaddesiz prosesi yok) — ara proses bağlanamaz', public.stk2_a3r_proses_ad(pid)));
    elsif not exists (select 1 from jsonb_array_elements(v_pros) p where p ->> 'id' = pid and public.stk_nrm(p ->> 'ad') = public.stk_nrm(eb.key)) then
      h := h || jsonb_build_object('alan', 'araProsesAsil', 'sinif', 'ara_proses',
        'ileti', format('«%s» bağının asıl proses kimliği %s adıyla uyuşmuyor — bağı yeniden kurun', eb.key, public.stk2_a3r_proses_ad(pid)));
    end if;
    v_baglar := v_baglar || jsonb_build_object('asil_ad', eb.key, 'asil_proses_id', pid, 'ara_proses_ids', v_liste, 'malzemesiz_ids', v_mz, 'hatalar', h);
    v_hatalar := v_hatalar || (select coalesce(jsonb_agg(q || jsonb_build_object('ek_ad', eb.key)), '[]'::jsonb) from jsonb_array_elements(h) q);
  end loop;
  if v_i = 0 and jsonb_array_length(v_ekler) = 0 then
    v_hatalar := v_hatalar || jsonb_build_object('alan', 'recete', 'sinif', 'recete', 'ileti', 'ürünün reçetesi yok');
  end if;
  -- Özet: ara bağı yoksa A3-R ile aynı yapı (var olan doğrulamalar geçerli kalır); varsa bağlar (asıl kimliğe göre sıralı, ara sırası
  -- korunur — adım sırası içeriğin parçası) özete girer.
  if jsonb_array_length(v_hatalar) = 0 then
    v_ozet := md5((jsonb_build_object('satirlar', (select jsonb_agg(q order by q ->> 'id') from jsonb_array_elements(v_icerik) q),
      'ek_prosesler', (select coalesce(jsonb_agg(distinct q), '[]'::jsonb) from jsonb_array_elements(v_ek_ids) q))
      || case when jsonb_array_length(v_baglar) = 0 then '{}'::jsonb else jsonb_build_object('ara_baglar', (select jsonb_agg(q - 'hatalar' - 'asil_ad'
           order by q ->> 'asil_proses_id') from jsonb_array_elements(v_baglar) q)) end)::text);
  end if;
  return jsonb_build_object('urun_id', p_urun, 'urun_ad', u.ad, 'recete_iz', v_iz, 'ozet', v_ozet,
    'icerik', jsonb_build_object('satirlar', (select coalesce(jsonb_agg(q order by q ->> 'id'), '[]'::jsonb) from jsonb_array_elements(v_icerik) q),
      'ek_prosesler', (select coalesce(jsonb_agg(distinct q), '[]'::jsonb) from jsonb_array_elements(v_ek_ids) q),
      'ara_baglar', (select coalesce(jsonb_agg(q - 'hatalar' - 'asil_ad' order by q ->> 'asil_proses_id'), '[]'::jsonb) from jsonb_array_elements(v_baglar) q)),
    'hatalar', v_hatalar, 'satirlar', v_satirlar, 'ek_prosesler', v_ekler, 'ara_baglar', v_baglar);
end $$;

-- Ürün kaydından içerik (eski imza; doğrulama / durum / ihtiyaç bunu çağırır).
create function public.stk2_a3r_icerik(p_urun text) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  u record;
begin
  select id, ad, recete, ek into u from public.urunler where id = p_urun;
  if not found or p_urun is null then
    return jsonb_build_object('urun_id', p_urun, 'hatalar', jsonb_build_array(jsonb_build_object('alan', 'urun', 'sinif', 'urun',
      'ileti', format('ürün kayıtlı değil (%s)', coalesce(p_urun, 'boş')))), 'satirlar', '[]'::jsonb, 'ek_prosesler', '[]'::jsonb);
  end if;
  return public.stk2_a3r_icerik_cekirdek(u.id, u.ad, u.recete, u.ek);
end $$;

-- HATALARIN SEÇİLEBİLİR KAYITLARI (salt okur): her hataya alanına göre adaylar [{id, ad}] eklenir. p_urun boşsa (Modelhane) mamul adayı yok.
create function public.stk2_a3r_adaylar(r jsonb, p_urun text) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  e jsonb;
  v_hatalar jsonb := '[]'::jsonb;
  v_ad jsonb;
  v_hid text;
  v_pros jsonb;
  v_ara jsonb;
  v_asil text[];
begin
  select coalesce(case when jsonb_typeof(veri -> 'prosesler') = 'array' then veri -> 'prosesler' end, '[]'::jsonb),
         coalesce(case when jsonb_typeof(veri -> 'araProsesler') = 'array' then veri -> 'araProsesler' end, '[]'::jsonb)
    into v_pros, v_ara from public.tanimlar where id = 'tekil';
  v_pros := coalesce(v_pros, '[]'::jsonb); v_ara := coalesce(v_ara, '[]'::jsonb);
  -- Ara bağının asıl adayları: reçetenin asıl proses adımları (satır ya da hammaddesiz proses).
  select coalesce(array_agg(distinct z), '{}') into v_asil from (
    select s ->> 'proses_id' z from jsonb_array_elements(coalesce(r -> 'satirlar', '[]'::jsonb)) s
    union select k ->> 'proses_id' from jsonb_array_elements(coalesce(r -> 'ek_prosesler', '[]'::jsonb)) k) q where z is not null;
  for e in select value from jsonb_array_elements(coalesce(r -> 'hatalar', '[]'::jsonb)) loop
    v_hid := (select s ->> 'hammadde_urun_id' from jsonb_array_elements(r -> 'satirlar') s where s ->> 'satir_id' = e ->> 'satir_id' limit 1);
    v_ad := case
      when e ->> 'alan' = 'prosesId' and e ->> 'sinif' = 'ara_proses' then (select coalesce(jsonb_agg(jsonb_build_object('id', p ->> 'id', 'ad', p ->> 'ad')
        order by p ->> 'ad'), '[]'::jsonb) from jsonb_array_elements(v_ara) p)
      when e ->> 'alan' in ('prosesId', 'ekProses') then (select coalesce(jsonb_agg(jsonb_build_object('id', p ->> 'id', 'ad', p ->> 'ad')
        order by (p ->> 'sira')::numeric nulls last, p ->> 'ad'), '[]'::jsonb) from jsonb_array_elements(v_pros) p)
      when e ->> 'alan' = 'araProsesAsil' then (select coalesce(jsonb_agg(jsonb_build_object('id', p ->> 'id', 'ad', p ->> 'ad')
        order by (p ->> 'sira')::numeric nulls last, p ->> 'ad'), '[]'::jsonb) from jsonb_array_elements(v_pros) p where (p ->> 'id') = any (v_asil))
      when e ->> 'alan' = 'birimId' then (select coalesce(jsonb_agg(jsonb_build_object('id', b.id, 'ad', b.ad) order by b.ad), '[]'::jsonb) from public.birim b
        where b.aktif and (b.id = (select ana_birim_id from public.urun_stok_ayar where urun_id = v_hid)
          or exists (select 1 from public.urun_birim ub where ub.urun_id = v_hid and ub.birim_id = b.id and ub.aktif and 'uretim' = any (ub.kullanim))))
      when e ->> 'alan' = 'renkId' then (select coalesce(jsonb_agg(distinct jsonb_build_object('id', r0.id, 'ad', r0.ad)), '[]'::jsonb) from public.stk_varyant v
        join public.stk_renk r0 on r0.id = v.renk_id where v.urun_id = v_hid)
      when e ->> 'alan' = 'olcuId' then (select coalesce(jsonb_agg(distinct jsonb_build_object('id', o.id, 'ad', o.ad)), '[]'::jsonb) from public.stk_varyant v
        join public.stk_olcu o on o.id = v.olcu_id where v.urun_id = v_hid)
      when e ->> 'alan' = 'mamulRenkId' and p_urun is not null then (select coalesce(jsonb_agg(distinct jsonb_build_object('id', r0.id, 'ad', r0.ad)), '[]'::jsonb)
        from public.stk_varyant v join public.stk_renk r0 on r0.id = v.renk_id where v.urun_id = p_urun)
      when e ->> 'alan' = 'mamulOlcuId' and p_urun is not null then (select coalesce(jsonb_agg(distinct jsonb_build_object('id', o.id, 'ad', o.ad)), '[]'::jsonb)
        from public.stk_varyant v join public.stk_olcu o on o.id = v.olcu_id where v.urun_id = p_urun)
      when e ->> 'alan' = 'mamulBeden' then jsonb_build_array(jsonb_build_object('id', 'Tüm Bedenler', 'ad', 'Tüm Bedenler'))
      else '[]'::jsonb end;
    v_hatalar := v_hatalar || (e || jsonb_build_object('adaylar', v_ad));
  end loop;
  return v_hatalar;
end $$;

-- DOĞRULAMA EKRANININ OKUMASI (salt okur, mali alansız, kişi adı yok): içerik + doğrulama durumu + her hatanın seçilebilir kayıtları.
-- durum: 'dogrulandi' (bu sürüm doğrulanmış — üretimde kullanılabilir) · 'dogrulanmadi' (hatasız, doğrulama bekliyor) · 'taslak' (eksik /
-- çelişkili kimlik var — kaydedilebilir ama doğrulanmış gösterilmez, üretimde kullanılamaz).
create function public.stk2_recete_durum(p_urun text) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  r jsonb;
  d public.stk2_recete_dogrulama;
begin
  r := public.stk2_a3r_icerik(p_urun);
  if r ->> 'ozet' is not null then
    select * into d from public.stk2_recete_dogrulama where urun_id = p_urun and ozet = r ->> 'ozet';
  end if;
  return (r - 'icerik') || jsonb_build_object('hatalar', public.stk2_a3r_adaylar(r, p_urun), 'dogrulandi', d.id is not null, 'dogrulama_id', d.id,
    'dogrulama_zamani', d.olusturma, 'istemci_surumu', public.stk2_a3r_istemci_surumu(),
    'durum', case when d.id is not null then 'dogrulandi' when r ->> 'ozet' is not null then 'dogrulanmadi' else 'taslak' end,
    'eksik_sayisi', jsonb_array_length(r -> 'hatalar'));
end $$;

-- MODELHANE ÖN DENETİMİ (A3-R2; salt okur, yazmaz). Henüz ürün olmayan modelin reçetesi ürün kartıyla AYNI çekirdekten geçer (mamul rengi /
-- bedeni hariç — mamulün kaydı yok). Koleksiyona alınan ürün yine kendi kartında doğrulanır; bu yalnız erken uyarıdır, doğrulama değildir.
create function public.stk2_recete_on_denetim(p_recete jsonb, p_ek jsonb default '{}'::jsonb) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  r jsonb;
begin
  r := public.stk2_a3r_icerik_cekirdek(null, null, p_recete, coalesce(p_ek, '{}'::jsonb));
  return (r - 'icerik' - 'ozet' - 'urun_id' - 'urun_ad') || jsonb_build_object('hatalar', public.stk2_a3r_adaylar(r, null),
    'durum', case when jsonb_array_length(r -> 'hatalar') = 0 then 'kimlikler_tam' else 'taslak' end, 'eksik_sayisi', jsonb_array_length(r -> 'hatalar'));
end $$;

-- R1 — BİR DEFALIK DOĞRULAMA (kullanıcı işlemi). Yük: {istek, urun_id, recete_iz (ekranın gördüğü ham reçete izi),
--   atamalar?: [{satir_id, alan: prosesId | birimId | renkId | olcuId | mamulRenkId | mamulOlcuId | mamulBeden, deger}],
--   ek_prosesler?: [{ad, proses_id}], ara_baglar?: [{asil_ad, proses_id}] (A3-R2: ara proses bağının asıl proses kimliği)}
-- A3-R2 — MODEL 1 PLANLAMA ONAYI: yalnız kimlik EKLEMEK reçetenin içeriğini değiştirmez; ama model 1 onay imzası (istemci receteImzasi,
-- sunucu 174 pln_recete_ozet) satırın bütün alanlarını özetler, eklenen kimlik onayı "değişti"ye düşürüyordu. Çözüm onayı kaldırmadan:
-- onay doğrulamadan ÖNCE güncelse (174 kuruluysa sunucu damgası eski reçeteyle aynı; kurulu değilse istemci kendi imzasıyla doğrular) ve bu
-- doğrulamanın BÜTÜN yazmaları "davranışı değiştirmeyen kimlik eki" ise, eklenenler ek.receteOnay.kimlikEkleri'ne [{satir_id, alan, deger}]
-- yazılır: istemci imzayı bu alanlar çıkarılmış satırlarla yeniden hesaplar (aynıysa onaylı), 174 damgası onay kaydı değiştiği için yeni
-- reçeteyle yeniden basılır. Davranışı değiştirmeyen ek: prosesId / birimId (model 1 bunları okumaz; ayrıca adıyla tutarlı olmak zorunda),
-- renk / ölçü kimlikleri yalnız aynı ad o üründe TEK kayda çıkıyorsa ve o kayıtsa (model 1 adla aynı kaydı bulur). "Tüm Bedenler" ataması
-- içerik değişikliğidir (boş → kapsam): taşınmaz, onay yenilenmelidir. Tek bir taşınamaz yazma varsa hiçbiri taşınmaz.
-- Kural: yalnız BOŞ kimlik alanına yazar (var olanın üstüne yazmaz — M2281); değer kaydı gerçekten o hammaddenin / mamulün / Tanımlar'ın
-- kaydı olmalı. Atamalardan sonra reçetede hata kalırsa hiçbir şey yazılmaz (M2280, hepsi listelenir). Hatasızsa sürüm (özet) kaydedilir;
-- aynı özet zaten doğrulanmışsa yeni kayıt açılmaz (aynı sonuç döner). Yetki: uretim.recete_dogrula.
create function public.stk2_recete_dogrula(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_onceki jsonb;
  v_donem text;
  v_urun text;
  u record;
  r jsonb;
  s jsonb;
  v_i int := 0;
  v_recete jsonb;
  v_ek jsonb;
  v_map jsonb;
  v_idx int;
  x jsonb;
  v_alan text;
  v_deger text;
  v_eski text;
  v_hid text;
  v_ok boolean;
  v_pros jsonb;
  v_istek text;
  d public.stk2_recete_dogrulama;
  v_sonuc jsonb;
  v_degisti boolean := false;
  v_ara jsonb;
  v_asilk jsonb;
  v_tasinir jsonb := '[]'::jsonb;
  v_tasinmaz boolean := false;
  v_onay jsonb;
  v_taze boolean;
  c record;
begin
  v_onceki := public.stk2_a2_istek(p, 'recete_dogrula', array['urun_id', 'recete_iz', 'atamalar', 'ek_prosesler', 'ara_baglar']);
  if v_onceki is not null then return v_onceki; end if;
  v_donem := public.stk2_kapi();
  perform public.stk2_yetki(array['uretim'], 'recete_dogrula');
  v_urun := nullif(btrim(coalesce(p ->> 'urun_id', '')), '');
  select id, ad, recete, coalesce(case when jsonb_typeof(ek) = 'object' then ek end, '{}'::jsonb) as ek into u
    from public.urunler where id = v_urun for update;
  if not found then raise exception 'Ürün bulunamadı: %', coalesce(v_urun, '(boş)') using errcode = 'M2281'; end if;
  r := public.stk2_a3r_icerik(v_urun);
  if (p ->> 'recete_iz') is distinct from (r ->> 'recete_iz') then
    raise exception '«%» reçetesi doğrulama ekranı açıldıktan sonra değişti — ekranı yenileyip yeniden bakın; hiçbir şey yazılmadı', u.ad using errcode = 'M2282';
  end if;
  select coalesce(case when jsonb_typeof(veri -> 'prosesler') = 'array' then veri -> 'prosesler' end, '[]'::jsonb),
         coalesce(case when jsonb_typeof(veri -> 'araProsesler') = 'array' then veri -> 'araProsesler' end, '[]'::jsonb)
    into v_pros, v_ara from public.tanimlar where id = 'tekil';
  v_pros := coalesce(v_pros, '[]'::jsonb); v_ara := coalesce(v_ara, '[]'::jsonb);
  v_recete := case when jsonb_typeof(u.recete) = 'array' then u.recete else '[]'::jsonb end;
  for s in select value from jsonb_array_elements(public.stk2_a3_dizi(p, 'atamalar', false)) loop
    v_i := v_i + 1;
    perform public.stk2_a3_alanlar(s, v_i, array['satir_id', 'alan', 'deger']);
    v_alan := s ->> 'alan';
    v_deger := nullif(btrim(coalesce(s ->> 'deger', '')), '');
    if v_alan is null or v_alan not in ('prosesId', 'birimId', 'renkId', 'olcuId', 'mamulRenkId', 'mamulOlcuId', 'mamulBeden') or v_deger is null then
      raise exception 'Atama %: alan / değer geçersiz (%)', v_i, coalesce(v_alan, 'boş') using errcode = 'M2281';
    end if;
    select (o - 1)::int, e into v_idx, x from jsonb_array_elements(v_recete) with ordinality q(e, o) where e ->> 'id' = s ->> 'satir_id';
    if x is null then raise exception 'Atama %: reçete satırı yok (%)', v_i, coalesce(s ->> 'satir_id', 'boş') using errcode = 'M2281'; end if;
    v_hid := x ->> 'hammaddeUrunId';
    if v_alan = 'mamulBeden' then
      if v_deger <> 'Tüm Bedenler' then raise exception 'Atama %: mamul bedeni yalnız «Tüm Bedenler» olarak atanır; beden kimlikle (mamulOlcuId) seçilir', v_i using errcode = 'M2281'; end if;
      v_eski := btrim(coalesce(x ->> 'mamulBeden', ''));
      if v_eski = 'Tüm Bedenler' then continue; end if;
      if not public.stk_yer_tutucu_mu(v_eski) then
        raise exception 'Atama %: «%» satırının mamul bedeni «%» — dolu alanın üstüne yazılmaz', v_i, coalesce(x ->> 'hammaddeAd', '?'), v_eski using errcode = 'M2281';
      end if;
      x := (x - 'mamulOlcuId') || jsonb_build_object('mamulBeden', 'Tüm Bedenler');
      v_tasinmaz := true;   -- kapsam değişikliği: model 1 onayı yenilenmeli
    else
      v_eski := nullif(btrim(coalesce(x ->> v_alan, '')), '');
      if v_eski = v_deger then continue; end if;
      if v_eski is not null then
        raise exception 'Atama %: «%» satırında % zaten yazılı (%) — var olan kimliğin üstüne yazılmaz (reçeteyi düzenleyin)', v_i,
          coalesce(x ->> 'hammaddeAd', '?'), v_alan, v_eski using errcode = 'M2281';
      end if;
      v_ok := case v_alan
        -- Proses / birim kimliği satırın adıyla TUTARLI olmalı (model 1 adı okur, model 2 kimliği — ikisi farklı kaydı göstermesin).
        when 'prosesId' then nullif(btrim(coalesce(x ->> 'proses', '')), '') is not null and exists (select 1 from jsonb_array_elements(v_pros || v_ara) q
          where q ->> 'id' = v_deger and public.stk_nrm(q ->> 'ad') = public.stk_nrm(x ->> 'proses'))
        when 'birimId' then exists (select 1 from public.birim b where b.id = v_deger and b.aktif and public.stk_nrm(coalesce(nullif(btrim(coalesce(x ->> 'birim', '')), ''),
          (select h0.birim from public.urunler h0 where h0.id = v_hid))) in (public.stk_nrm(b.ad), public.stk_nrm(b.kisa)))
        when 'renkId' then not public.stk_yer_tutucu_mu(x ->> 'renk') and exists (select 1 from public.stk_varyant v where v.urun_id = v_hid and v.renk_id = v_deger)
        when 'olcuId' then not public.stk_yer_tutucu_mu(x ->> 'beden') and exists (select 1 from public.stk_varyant v where v.urun_id = v_hid and v.olcu_id = v_deger)
        when 'mamulRenkId' then not public.stk_yer_tutucu_mu(x ->> 'mamulRenk') and exists (select 1 from public.stk_varyant v where v.urun_id = v_urun and v.renk_id = v_deger)
        when 'mamulOlcuId' then btrim(coalesce(x ->> 'mamulBeden', '')) <> 'Tüm Bedenler' and not public.stk_yer_tutucu_mu(x ->> 'mamulBeden')
          and exists (select 1 from public.stk_varyant v where v.urun_id = v_urun and v.olcu_id = v_deger)
      end;
      if not v_ok then
        raise exception 'Atama %: «%» satırı için % değeri (%) geçerli bir kayıt değil (Tanımlar / hammaddenin / mamulün kaydı olmalı; boş adlı alana kimlik yazılmaz)',
          v_i, coalesce(x ->> 'hammaddeAd', '?'), v_alan, v_deger using errcode = 'M2281';
      end if;
      x := x || jsonb_build_object(v_alan, v_deger);
      if v_alan = 'prosesId' then
        -- A3-E3 netleştirmesi: ad Tanımlar'da (asıl + ara) TEK prosese çıkmıyorsa seçilen kimliğin model 1'in adla okuduğuyla aynı olduğu
        -- gösterilemez → taşınmaz.
        if (select count(*) from jsonb_array_elements(v_pros || v_ara) q where public.stk_nrm(q ->> 'ad') = public.stk_nrm(x ->> 'proses')) = 1 then
          v_tasinir := v_tasinir || jsonb_build_object('satir_id', s ->> 'satir_id', 'alan', v_alan, 'deger', v_deger);
        else
          v_tasinmaz := true;
        end if;
      elsif v_alan = 'birimId' then
        if (select count(*) from public.birim b where b.aktif and public.stk_nrm(coalesce(nullif(btrim(coalesce(x ->> 'birim', '')), ''),
              (select h0.birim from public.urunler h0 where h0.id = v_hid))) in (public.stk_nrm(b.ad), public.stk_nrm(b.kisa))) = 1 then
          v_tasinir := v_tasinir || jsonb_build_object('satir_id', s ->> 'satir_id', 'alan', v_alan, 'deger', v_deger);
        else
          v_tasinmaz := true;
        end if;
      else
        select * into c from public.stk2_a3r_aday(case when v_alan in ('renkId', 'mamulRenkId') then 'renk' else 'olcu' end,
          case when v_alan like 'mamul%' then v_urun else v_hid end,
          x ->> case v_alan when 'renkId' then 'renk' when 'olcuId' then 'beden' when 'mamulRenkId' then 'mamulRenk' else 'mamulBeden' end);
        if c.sayi = 1 and c.aday = v_deger then
          v_tasinir := v_tasinir || jsonb_build_object('satir_id', s ->> 'satir_id', 'alan', v_alan, 'deger', v_deger);
        else
          v_tasinmaz := true;   -- ad belirsiz ya da başka kayda çıkıyor: model 1 davranışı aynı kalacağı gösterilemez
        end if;
      end if;
    end if;
    v_recete := jsonb_set(v_recete, array[v_idx::text], x);
    v_degisti := true;
  end loop;
  -- Hammaddesiz prosesler.
  v_ek := u.ek;
  v_map := case when jsonb_typeof(v_ek -> 'receteEkProsesKimlik') = 'object' then v_ek -> 'receteEkProsesKimlik' else '{}'::jsonb end;
  v_i := 0;
  for s in select value from jsonb_array_elements(public.stk2_a3_dizi(p, 'ek_prosesler', false)) loop
    v_i := v_i + 1;
    perform public.stk2_a3_alanlar(s, v_i, array['ad', 'proses_id']);
    if not exists (select 1 from jsonb_array_elements_text(case when jsonb_typeof(v_ek -> 'receteEkProsesler') = 'array' then v_ek -> 'receteEkProsesler'
                   else '[]'::jsonb end) e where btrim(e) = btrim(coalesce(s ->> 'ad', ''))) then
      raise exception 'Hammaddesiz proses %: «%» üründe yok', v_i, coalesce(s ->> 'ad', 'boş') using errcode = 'M2281';
    end if;
    if not exists (select 1 from jsonb_array_elements(v_pros) q where q ->> 'id' = s ->> 'proses_id') then
      raise exception 'Hammaddesiz proses %: kimlik (%) Tanımlar''da yok', v_i, coalesce(s ->> 'proses_id', 'boş') using errcode = 'M2281';
    end if;
    v_eski := nullif(btrim(coalesce(v_map ->> btrim(s ->> 'ad'), '')), '');
    if v_eski = s ->> 'proses_id' then continue; end if;
    if v_eski is not null then
      raise exception 'Hammaddesiz proses «%» için kimlik zaten yazılı (%) — üstüne yazılmaz', s ->> 'ad', v_eski using errcode = 'M2281';
    end if;
    v_map := v_map || jsonb_build_object(btrim(s ->> 'ad'), s ->> 'proses_id');
    v_degisti := true;
  end loop;
  -- Ara proses bağlarının asıl kimliği (A3-R2): bağ ürünce var olmalı, kimlik Tanımlar'daki adı bağın adıyla aynı proses olmalı; dolu
  -- kimliğin üstüne yazılmaz. Bu alan model 1 onay imzasına girmez.
  v_asilk := case when jsonb_typeof(v_ek -> 'araProsesAsilKimlik') = 'object' then v_ek -> 'araProsesAsilKimlik' else '{}'::jsonb end;
  v_i := 0;
  for s in select value from jsonb_array_elements(public.stk2_a3_dizi(p, 'ara_baglar', false)) loop
    v_i := v_i + 1;
    perform public.stk2_a3_alanlar(s, v_i, array['asil_ad', 'proses_id']);
    if jsonb_typeof(v_ek -> 'araProsesEklentileri') <> 'object' or not ((v_ek -> 'araProsesEklentileri') ? (s ->> 'asil_ad')) then
      raise exception 'Ara bağ %: «%» altına bağlı ara proses yok', v_i, coalesce(s ->> 'asil_ad', 'boş') using errcode = 'M2281';
    end if;
    if not exists (select 1 from jsonb_array_elements(v_pros) q where q ->> 'id' = s ->> 'proses_id' and public.stk_nrm(q ->> 'ad') = public.stk_nrm(s ->> 'asil_ad')) then
      raise exception 'Ara bağ %: kimlik (%) Tanımlar''da «%» adlı proses değil', v_i, coalesce(s ->> 'proses_id', 'boş'), s ->> 'asil_ad' using errcode = 'M2281';
    end if;
    v_eski := nullif(btrim(coalesce(v_asilk ->> (s ->> 'asil_ad'), '')), '');
    if v_eski = s ->> 'proses_id' then continue; end if;
    if v_eski is not null then
      raise exception 'Ara bağ «%» için asıl proses kimliği zaten yazılı (%) — üstüne yazılmaz', s ->> 'asil_ad', v_eski using errcode = 'M2281';
    end if;
    v_asilk := v_asilk || jsonb_build_object(s ->> 'asil_ad', s ->> 'proses_id');
    v_degisti := true;
  end loop;
  if v_asilk <> '{}'::jsonb then v_ek := v_ek || jsonb_build_object('araProsesAsilKimlik', v_asilk); end if;
  -- A3-E3 netleştirmesi — VARYANT DÜZEYİ: renk / ölçü kimliği eklenen her hammadde satırında son kimlikler (renkId + olcuId) model 1'in
  -- adla bulacağı TEK varyantı göstermeli (stk2_a3r_varyant_esdeger). Alan alan tek ad yetmez: farklı varyanta yönlendiren ek onayı korumaz.
  for x in select e from jsonb_array_elements(v_recete) e where e ->> 'id' in (select q ->> 'satir_id' from jsonb_array_elements(v_tasinir) q
             where q ->> 'alan' in ('renkId', 'olcuId')) loop
    if not public.stk2_a3r_varyant_esdeger(x ->> 'hammaddeUrunId', x ->> 'renk', x ->> 'beden', nullif(btrim(coalesce(x ->> 'renkId', '')), ''),
                                          nullif(btrim(coalesce(x ->> 'olcuId', '')), '')) then
      v_tasinmaz := true;
    end if;
  end loop;
  -- Model 1 onayının taşınması (başlıktaki kural).
  v_onay := case when jsonb_typeof(v_ek -> 'receteOnay') = 'object' and nullif(btrim(coalesce(v_ek -> 'receteOnay' ->> 'imza', '')), '') is not null
                 then v_ek -> 'receteOnay' end;
  if v_onay is not null and jsonb_array_length(v_tasinir) > 0 and not v_tasinmaz then
    if to_regprocedure('public.pln_recete_ozet(jsonb,jsonb)') is null then
      v_taze := true;   -- 174 kurulu değil: tazeliği istemci kendi imzasıyla sınar (eklenenleri çıkarınca imza onaydakiyle aynı olmalı)
    else
      execute 'select $1 = public.pln_recete_ozet($2, $3)' into v_taze using v_onay ->> 'sunucuOzet', u.recete, u.ek;
      v_taze := coalesce(v_taze, false);   -- damgasız eski onay: tazeliği bilinemez → taşınmaz
    end if;
    if v_taze then
      v_ek := jsonb_set(v_ek, '{receteOnay,kimlikEkleri}', coalesce(case when jsonb_typeof(v_onay -> 'kimlikEkleri') = 'array' then v_onay -> 'kimlikEkleri' end,
        '[]'::jsonb) || v_tasinir);
    end if;
  end if;
  if v_degisti then
    -- Yalnız bu işlem yazar (eski istemci koruması stk2.recete_yaz bayrağını tanır; Paket R koruması değişen satırları kendi kuralıyla denetler).
    perform set_config('stk2.recete_yaz', '1', true);
    update public.urunler set recete = v_recete, ek = case when v_map = '{}'::jsonb then v_ek else v_ek || jsonb_build_object('receteEkProsesKimlik', v_map) end
      where id = v_urun;
    perform set_config('stk2.recete_yaz', '', true);
    r := public.stk2_a3r_icerik(v_urun);
  end if;
  if jsonb_array_length(r -> 'hatalar') > 0 then
    raise exception '«%» reçetesi doğrulanamadı — % hata kaldı: % — hiçbir şey yazılmadı', u.ad, jsonb_array_length(r -> 'hatalar'),
      (select string_agg(e ->> 'ileti', '; ') from (select e from jsonb_array_elements(r -> 'hatalar') e limit 12) q) using errcode = 'M2280';
  end if;
  v_istek := public.stk2_a2_istek_ac(p, 'recete_dogrula');
  select * into d from public.stk2_recete_dogrulama where urun_id = v_urun and ozet = r ->> 'ozet';
  if not found then
    insert into public.stk2_recete_dogrulama (donem_id, urun_id, ozet, icerik, istek) values (v_donem, v_urun, r ->> 'ozet', r -> 'icerik', v_istek)
      returning * into d;
  end if;
  v_sonuc := jsonb_build_object('urun_id', v_urun, 'dogrulama_id', d.id, 'ozet', d.ozet, 'istek', v_istek);
  update public.stk2_istek set sonuc = v_sonuc where istek = v_istek;
  return v_sonuc;
end $$;

-- R3 — REÇETEDEN İHTİYAÇ (salt okur; önizleme ve başlatma AYNI işlevi kullanır). Girdi: doğrulanmış reçete × emir adedi / beden dağılımı.
-- Kurallar (model 1 ile aynı kapsam, kimlikle): mamul rengi kimlik eşitliği (renksiz = renksiz); "bu renkte kullanılmaz" düşer; "Tüm Bedenler"
-- emrin toplam adedi, bedene özel satır yalnız o bedenin adedi; değişken ambalajda renk emirdeki kutu tercihinden (kutusuz → düşer; seçilmemiş →
-- hata); adımlar = uygun satırların + hammaddesiz proseslerin prosesleri, Tanımlar sırasıyla. Dönüşüm sırası bölüm başında.
-- Döner: { uretim_id, urun_id, adet, bedenler[], ozet, dogrulandi, dogrulama_id, adimlar[], ihtiyaclar[], hatalar[], hesap_iz }.
create function public.stk2_recete_ihtiyac(p_uretim text) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  u record;
  r jsonb;
  d public.stk2_recete_dogrulama;
  v_hatalar jsonb := '[]'::jsonb;
  e_rid text;
  v_bed jsonb := '[]'::jsonb;
  b jsonb;
  v_bm numeric;
  v_top numeric := 0;
  v_oid text;
  x jsonb;
  v_adet numeric;
  v_vid text;
  v_amb_renk text;
  v_n int;
  v_satirlar jsonb := '[]'::jsonb;
  v_pros jsonb;
  v_adimlar jsonb;
  v_ihtiyaclar jsonb;
  v_ekler jsonb;
  g record;
  v_has text;
  v_ara jsonb;
  ga record;
  v_aid text;
begin
  select id, urun_id, adet, renk, coalesce(case when jsonb_typeof(ek) = 'object' then ek end, '{}'::jsonb) ek,
         case when jsonb_typeof(beden_miktarlari) = 'array' then beden_miktarlari else '[]'::jsonb end bm,
         case when jsonb_typeof(ambalaj) = 'object' then ambalaj else '{}'::jsonb end amb, siparis_no
    into u from public.uretim where id = p_uretim;
  if not found then
    return jsonb_build_object('uretim_id', p_uretim, 'hatalar', jsonb_build_array(jsonb_build_object('sinif', 'emir', 'ileti', 'üretim emri kayıtlı değil')));
  end if;
  r := public.stk2_a3r_icerik(u.urun_id);
  v_hatalar := r -> 'hatalar';
  if r ->> 'ozet' is not null then
    select * into d from public.stk2_recete_dogrulama where urun_id = u.urun_id and ozet = r ->> 'ozet';
  end if;
  -- EMRİN KİMLİKLERİ (KR088 karşılığı): renk ve her beden kimlikle yazılmış olmalı; adla eşleme yapılmaz.
  if public.stk_yer_tutucu_mu(u.renk) then e_rid := null;
  else
    e_rid := nullif(btrim(coalesce(u.ek ->> 'renkId', '')), '');
    if e_rid is null then
      v_hatalar := v_hatalar || jsonb_build_object('sinif', 'emir', 'alan', 'renkId', 'ileti', format('üretim emrinin rengi «%s» kimliksiz — emir yeniden kaydedilmeli', u.renk));
    end if;
  end if;
  if jsonb_array_length(u.bm) > 0 then
    for b in select value from jsonb_array_elements(u.bm) loop
      v_bm := public.stk2_a3r_sayi(b -> 'miktar');
      if v_bm is null or v_bm < 0 then
        v_hatalar := v_hatalar || jsonb_build_object('sinif', 'emir', 'alan', 'beden', 'ileti', format('emrin «%s» beden adedi sayı değil', coalesce(b ->> 'beden', '?')));
        continue;
      end if;
      if v_bm = 0 then continue; end if;
      if public.stk_yer_tutucu_mu(b ->> 'beden') then v_oid := null;
      else
        v_oid := nullif(btrim(coalesce(case when jsonb_typeof(u.ek -> 'olcuIdleri') = 'object' then u.ek -> 'olcuIdleri' ->> (b ->> 'beden') end, '')), '');
        if v_oid is null then
          v_hatalar := v_hatalar || jsonb_build_object('sinif', 'emir', 'alan', 'olcuId', 'ileti', format('emrin «%s» bedeni kimliksiz — emir yeniden kaydedilmeli', b ->> 'beden'));
          continue;
        end if;
      end if;
      -- Aynı beden iki satırda: toplanır (056 kuralı).
      if exists (select 1 from jsonb_array_elements(v_bed) q where q ->> 'olcu_id' is not distinct from v_oid) then
        select jsonb_agg(case when q ->> 'olcu_id' is not distinct from v_oid then jsonb_set(q, '{adet}', to_jsonb(trim_scale((q ->> 'adet')::numeric + v_bm))) else q end)
          into v_bed from jsonb_array_elements(v_bed) q;
      else
        v_bed := v_bed || jsonb_build_object('beden', b ->> 'beden', 'olcu_id', v_oid, 'adet', trim_scale(v_bm));
      end if;
      v_top := v_top + v_bm;
    end loop;
    if u.adet is null or v_top <> u.adet then
      v_hatalar := v_hatalar || jsonb_build_object('sinif', 'emir', 'alan', 'adet', 'ileti',
        format('emrin beden toplamı (%s) üretim adedine (%s) eşit değil', trim_scale(v_top), coalesce(trim_scale(u.adet)::text, 'boş')));
    end if;
  elsif u.adet is null or u.adet <= 0 then
    v_hatalar := v_hatalar || jsonb_build_object('sinif', 'emir', 'alan', 'adet', 'ileti', 'üretim adedi yok');
  else
    v_bed := jsonb_build_array(jsonb_build_object('beden', null, 'olcu_id', null, 'adet', trim_scale(u.adet)));
  end if;
  v_top := coalesce((select sum((q ->> 'adet')::numeric) from jsonb_array_elements(v_bed) q), 0);

  -- SATIRLAR (yalnız içerik hatasızsa anlamlı; hatalıysa yine hesaplanır ama başlatma durur).
  for x in select value from jsonb_array_elements(coalesce(r -> 'icerik' -> 'satirlar', '[]'::jsonb)) loop
    if (x ->> 'mamul_renk_id') is distinct from e_rid then continue; end if;
    if (x ->> 'kullanilmaz')::boolean then continue; end if;
    if x ->> 'proses_id' is null or x ->> 'katsayi' is null or x ->> 'birim_katsayi' is null then continue; end if;
    v_adet := case x ->> 'kapsam' when 'tum' then v_top
      when 'beden' then coalesce((select sum((q ->> 'adet')::numeric) from jsonb_array_elements(v_bed) q where q ->> 'olcu_id' = x ->> 'mamul_olcu_id'), 0)
      else 0 end;
    if v_adet <= 0 then continue; end if;
    v_vid := x ->> 'varyant_id';
    if (x ->> 'ambalaj')::boolean then
      if coalesce(u.amb ->> 'kutusuz', '') = 'true' then continue; end if;
      v_amb_renk := nullif(btrim(coalesce(u.amb ->> 'renk', '')), '');
      if v_amb_renk is null then
        v_hatalar := v_hatalar || jsonb_build_object('sinif', 'kutu', 'satir_id', x ->> 'id', 'ileti',
          format('«%s» değişken ambalaj: emirde kutu seçilmemiş', public.stk2_ad('urun', x ->> 'hammadde_urun_id')));
        continue;
      end if;
      if coalesce(u.amb ->> 'urunId', '') <> '' and u.amb ->> 'urunId' <> x ->> 'hammadde_urun_id' then continue; end if;
      -- A3-R2: emirde kutu rengi KİMLİĞİ varsa o kayıt esastır; adı emirdeki adla aynı olmalı (ikisi farklı kaydı göstermesin — durur).
      if nullif(u.amb ->> 'renkId', '') is not null
         and not exists (select 1 from public.stk_renk rr where rr.id = u.amb ->> 'renkId' and public.stk_nrm(rr.ad) = public.stk_nrm(v_amb_renk)) then
        v_hatalar := v_hatalar || jsonb_build_object('sinif', 'kutu', 'satir_id', x ->> 'id', 'ileti',
          format('«%s»: emirdeki kutu rengi «%s» ile kutu rengi kimliği (%s) uyuşmuyor ya da kimlik kayıtlı değil — emirde kutu yeniden seçilmeli',
            public.stk2_ad('urun', x ->> 'hammadde_urun_id'), v_amb_renk, u.amb ->> 'renkId'));
        continue;
      end if;
      if jsonb_typeof(x -> 'ambalaj_secenekleri') = 'array' and not (x -> 'ambalaj_secenekleri') ? public.stk_nrm(v_amb_renk) then
        v_hatalar := v_hatalar || jsonb_build_object('sinif', 'kutu', 'satir_id', x ->> 'id', 'ileti',
          format('«%s»: emirdeki kutu rengi «%s» reçetenin izin verdiği seçeneklerde yok', public.stk2_ad('urun', x ->> 'hammadde_urun_id'), v_amb_renk));
        continue;
      end if;
      select count(*), min(v.id) into v_n, v_vid from public.stk_varyant v join public.stk_renk rr on rr.id = v.renk_id
        where v.urun_id = x ->> 'hammadde_urun_id' and v.aktif and rr.aktif and v.olcu_id is not distinct from (x ->> 'olcu_id')
          and (case when nullif(u.amb ->> 'renkId', '') is not null then rr.id = u.amb ->> 'renkId' else public.stk_nrm(rr.ad) = public.stk_nrm(v_amb_renk) end);
      if v_n <> 1 then
        v_hatalar := v_hatalar || jsonb_build_object('sinif', 'kutu', 'satir_id', x ->> 'id', 'ileti',
          format('«%s»: kutu rengi «%s» hammaddede %s etkin kayda çıkıyor — tek kayıt olmalı (tahmin edilmez)',
            public.stk2_ad('urun', x ->> 'hammadde_urun_id'), v_amb_renk, v_n));
        continue;
      end if;
    elsif v_vid is null or not exists (select 1 from public.stk_varyant v where v.id = v_vid and v.aktif) then
      v_hatalar := v_hatalar || jsonb_build_object('sinif', 'varyant', 'satir_id', x ->> 'id', 'ileti',
        format('«%s» satırının varyantı etkin değil', public.stk2_ad('urun', x ->> 'hammadde_urun_id')));
      continue;
    end if;
    v_satirlar := v_satirlar || jsonb_build_object('satir_id', x ->> 'id', 'proses_id', x ->> 'proses_id', 'varyant_id', v_vid,
      'hammadde_urun_id', x ->> 'hammadde_urun_id', 'kapsam', x ->> 'kapsam', 'mamul_olcu_id', x ->> 'mamul_olcu_id',
      'katsayi', (x ->> 'katsayi')::numeric, 'birim_id', x ->> 'birim_id', 'birim_katsayi', (x ->> 'birim_katsayi')::numeric, 'adet', trim_scale(v_adet),
      'recete_miktar', trim_scale((x ->> 'katsayi')::numeric * v_adet),
      'ana_miktar', trim_scale((x ->> 'katsayi')::numeric * v_adet * (x ->> 'birim_katsayi')::numeric));
  end loop;

  -- ADIMLAR (A3-R2): ASIL prosesler = uygun satırların (kullanılmaz / bedeni olmayan dahil — model 1 adım kümesi) ve hammaddesiz
  -- proseslerin Tanımlar prosesleri, Tanımlar sırasıyla; her asılın HEMEN ardından ona KİMLİKLE bağlı ara prosesler bağdaki sırayla (model 1
  -- uretimProsesAdimlari ile aynı düzen). Ara proses adımı satırı olmasa da açılır (bağ açık tanımdır). Ara adımın proses_id'si ara proses
  -- kimliğidir; adım kaydında ara_proses_id ile işaretlenir.
  select coalesce(case when jsonb_typeof(veri -> 'prosesler') = 'array' then veri -> 'prosesler' end, '[]'::jsonb),
         coalesce(case when jsonb_typeof(veri -> 'araProsesler') = 'array' then veri -> 'araProsesler' end, '[]'::jsonb)
    into v_pros, v_ara from public.tanimlar where id = 'tekil';
  v_pros := coalesce(v_pros, '[]'::jsonb); v_ara := coalesce(v_ara, '[]'::jsonb);
  v_adimlar := '[]'::jsonb;
  for ga in select z.pid, pp.p ->> 'ad' as ad from (
              select distinct y ->> 'proses_id' as pid from jsonb_array_elements(coalesce(r -> 'icerik' -> 'satirlar', '[]'::jsonb)) y
                where (y ->> 'mamul_renk_id') is not distinct from e_rid and y ->> 'proses_id' is not null
              union select e #>> '{}' from jsonb_array_elements(coalesce(r -> 'icerik' -> 'ek_prosesler', '[]'::jsonb)) e) z
            join lateral (select p from jsonb_array_elements(v_pros) p where p ->> 'id' = z.pid limit 1) pp on true
            order by coalesce(public.stk2_a3r_sayi(pp.p -> 'sira'), 999), z.pid loop
    v_adimlar := v_adimlar || jsonb_build_object('sira', jsonb_array_length(v_adimlar) + 1, 'proses_id', ga.pid, 'proses_ad', ga.ad, 'ara', false);
    for v_aid in select t from jsonb_array_elements(coalesce(r -> 'icerik' -> 'ara_baglar', '[]'::jsonb)) bg,
                   jsonb_array_elements_text(bg -> 'ara_proses_ids') with ordinality q(t, o) where bg ->> 'asil_proses_id' = ga.pid order by o loop
      v_adimlar := v_adimlar || jsonb_build_object('sira', jsonb_array_length(v_adimlar) + 1, 'proses_id', v_aid,
        'proses_ad', (select a ->> 'ad' from jsonb_array_elements(v_ara) a where a ->> 'id' = v_aid limit 1), 'ara', true, 'asil_proses_id', ga.pid);
    end loop;
  end loop;
  -- Bu emirde adımı olmayan satır (ör. ara prosesin asılı bu renkte adım değil): ihtiyacı sessizce düşmez — hata.
  for x in select value from jsonb_array_elements(v_satirlar) where not exists (select 1 from jsonb_array_elements(v_adimlar) a
             where a ->> 'proses_id' = value ->> 'proses_id') loop
    v_hatalar := v_hatalar || jsonb_build_object('sinif', 'recete', 'satir_id', x ->> 'satir_id', 'ileti',
      format('«%s» satırının prosesi %s bu emirde adım değil (ara prosesin bağlı olduğu asıl proses bu renkte reçetede yok)',
        public.stk2_ad('urun', x ->> 'hammadde_urun_id'), public.stk2_a3r_proses_ad(x ->> 'proses_id')));
  end loop;
  if jsonb_array_length(v_adimlar) = 0 and jsonb_array_length(v_hatalar) = 0 then
    v_hatalar := v_hatalar || jsonb_build_object('sinif', 'recete', 'ileti', 'bu emrin rengine uygun reçete satırı / proses yok');
  end if;
  -- İHTİYAÇLAR: (adım, varyant) toplamı; hassasiyet (sessiz yuvarlama yok).
  v_ihtiyaclar := '[]'::jsonb;
  for g in select a.value ->> 'sira' as adim_sira, s.value ->> 'proses_id' as proses_id, s.value ->> 'varyant_id' as varyant_id,
                  min(s.value ->> 'hammadde_urun_id') as urun_id, sum((s.value ->> 'ana_miktar')::numeric) as ana,
                  jsonb_agg(s.value order by s.value ->> 'satir_id') as satirlar
             from jsonb_array_elements(v_satirlar) s join jsonb_array_elements(v_adimlar) a on a.value ->> 'proses_id' = s.value ->> 'proses_id'
             group by 1, 2, 3 order by (a.value ->> 'sira')::int, 3 loop
    v_has := public.stk2_a3r_hassasiyet(g.urun_id, g.ana);
    if v_has is not null then
      v_hatalar := v_hatalar || jsonb_build_object('sinif', 'hassasiyet', 'ileti', format('%s (%s): %s', public.stk2_ad('varyant', g.varyant_id),
        coalesce((select q.value ->> 'proses_ad' from jsonb_array_elements(v_adimlar) q where q.value ->> 'proses_id' = g.proses_id), g.proses_id), v_has));
    end if;
    v_ihtiyaclar := v_ihtiyaclar || jsonb_build_object('sira', jsonb_array_length(v_ihtiyaclar) + 1, 'adim_sira', g.adim_sira::int, 'proses_id', g.proses_id,
      'varyant_id', g.varyant_id, 'varyant_ad', public.stk2_ad('varyant', g.varyant_id), 'urun_id', g.urun_id, 'ana_miktar', trim_scale(g.ana),
      'ana_birim', public.stk2_ad('birim', (select ana_birim_id from public.urun_stok_ayar where urun_id = g.urun_id)), 'satirlar', g.satirlar);
  end loop;
  -- MALZEMESİZ ADIM (A3-R2): ihtiyacı olmayan adım tüketimsiz teslim edilir; nedeni AÇIKÇA yazılır (unutulmuş satırla karışmasın —
  -- malzemeli adımda tüketim satırı zorunludur, stk2_a3r_teslim_denetle). Her adım ya reçete satırından ya açık tanımdan (hammaddesiz proses,
  -- ara bağı) doğar; bu yüzden ihtiyaçsız adımın nedeni her zaman tanımlıdır:
  --   hammaddesiz (Hammaddesiz proses olarak eklendi) · ara_proses (ara bağı, satırı yok) · bu_renkte_kullanilmaz (satırları bu renkte
  --   "kullanılmaz" işaretli) · kapsam (satırları var ama bu emrin bedenlerine / kutu tercihine düşmüyor).
  select coalesce(jsonb_agg(a || case when exists (select 1 from jsonb_array_elements(v_ihtiyaclar) i where i ->> 'proses_id' = a ->> 'proses_id')
      then jsonb_build_object('malzemesiz', false)
      else jsonb_build_object('malzemesiz', true, 'malzemesiz_neden', case
        when not exists (select 1 from jsonb_array_elements(coalesce(r -> 'icerik' -> 'satirlar', '[]'::jsonb)) y
                         where y ->> 'proses_id' = a ->> 'proses_id' and (y ->> 'mamul_renk_id') is not distinct from e_rid)
          then case when not (a ->> 'ara')::boolean then 'hammaddesiz'
                    when exists (select 1 from jsonb_array_elements(coalesce(r -> 'icerik' -> 'ara_baglar', '[]'::jsonb)) bg
                                 where bg ->> 'asil_proses_id' = a ->> 'asil_proses_id' and (bg -> 'malzemesiz_ids') ? (a ->> 'proses_id')) then 'ara_proses'
                    else 'tanimsiz' end
        when not exists (select 1 from jsonb_array_elements(coalesce(r -> 'icerik' -> 'satirlar', '[]'::jsonb)) y
                         where y ->> 'proses_id' = a ->> 'proses_id' and (y ->> 'mamul_renk_id') is not distinct from e_rid and not (y ->> 'kullanilmaz')::boolean)
          then 'bu_renkte_kullanilmaz'
        else 'kapsam' end) end order by (a ->> 'sira')::int), '[]'::jsonb)
    into v_adimlar from jsonb_array_elements(v_adimlar) a;
  -- Satırı bu renkte olmayan ve «malzeme gerektirmez» işaretli olmayan ara adım: malzemesiz SAYILMAZ — başlatma durur (açık tanım gerekir).
  for x in select value from jsonb_array_elements(v_adimlar) where value ->> 'malzemesiz_neden' = 'tanimsiz' loop
    v_hatalar := v_hatalar || jsonb_build_object('sinif', 'recete', 'ileti',
      format('ara proses %s bu emrin renginde reçete satırı yok ve «malzeme gerektirmez» işaretli değil — satır ekleyin ya da işaretleyin',
        coalesce(x ->> 'proses_ad', x ->> 'proses_id')));
  end loop;
  if r ->> 'ozet' is not null and d.id is null then
    v_hatalar := v_hatalar || jsonb_build_object('sinif', 'dogrulama', 'ileti',
      format('«%s» reçetesinin bu sürümü doğrulanmamış — Reçete doğrulama ekranından bir kez doğrulayın', r ->> 'urun_ad'));
  end if;
  return jsonb_build_object('uretim_id', u.id, 'urun_id', u.urun_id, 'urun_ad', r ->> 'urun_ad', 'adet', trim_scale(u.adet), 'bedenler', v_bed,
    'ozet', r ->> 'ozet', 'dogrulandi', d.id is not null, 'dogrulama_id', d.id, 'adimlar', v_adimlar, 'ihtiyaclar', v_ihtiyaclar, 'hatalar', v_hatalar,
    'hesap_iz', md5(coalesce(r ->> 'ozet', '-') || '|' || v_bed::text || '|' || v_adimlar::text || '|'
      || (select coalesce(jsonb_agg(jsonb_build_array(q ->> 'adim_sira', q ->> 'varyant_id', q ->> 'ana_miktar') order by (q ->> 'sira')::int), '[]'::jsonb)
          from jsonb_array_elements(v_ihtiyaclar) q)::text));
end $$;

-- R2 — ESKİ İSTEMCİ VE KİMLİKSİZ SATIR KORUMASI (urunler tetikleyicisi). Yeni dönem açıkken (D0'da hiçbir şey yapmaz — eski istemciyle
-- davranış eşitliği) reçeteyi ya da hammaddesiz / ara proses alanlarını değiştiren yazma:
--   * uygulama sürümü stk2_a3r_istemci_surumu()'nden eskiyse REDDEDİLİR (M2283) — ekranı gizlemek koruma sayılmaz;
--   * A3-R2 — TASLAK: eksik kimlik (prosesId / birimId / hammaddesiz proses ya da ara bağ kimliği) kaydı DURDURMAZ; reçete taslak olarak
--     tutulur, doğrulanmış gösterilmez ve üretimde kullanılamaz (stk2_recete_durum 'taslak'; başlatma M2275 / M2276). Yeni istemcinin
--     editörü yeni / değişen satırda proses ve birimi kimlikle seçtirir (addan kimlik bulma kalıcı yöntem değil);
--   * YAZILMIŞ kimlik ise doğru olmalı: değişen / yeni satırın prosesId'si Tanımlar'daki (asıl ya da ara) prosesin kimliği ve adıyla
--     tutarlı, birimId etkin ve adıyla tutarlı, hammaddesiz prosesin ve ara bağının asıl proses kimliği adıyla tutarlı — aksi RET (M2284);
--     bayat / çelişkili kimlik sessizce kalmasın.
-- Yönetim bağlantısı (oturumsuz) ve doğrulama işlevinin kendi yazması (stk2.recete_yaz) muaf. Değişmeyen eski satır denetlenmez (doğrulama
-- ekranının işi).
create function public.stk2_a3r_recete_koru() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_donem text;
  v_eski jsonb := 'null'::jsonb;
  v_eek jsonb := '{}'::jsonb;
  v_yek jsonb;
  v_surum text;
  v_baslik jsonb;
  x jsonb;
  o jsonb;
  v_pros jsonb;
  v_ara jsonb;
  v_ad text;
  v_map jsonb;
  pid text;
begin
  if auth.jwt() is null or coalesce(auth.jwt() ->> 'role', '') = 'service_role' then return new; end if;
  if coalesce(current_setting('stk2.recete_yaz', true), '') = '1' then return new; end if;
  select acik_donem into v_donem from public.stk2_ayar where id = 'tekil';
  if v_donem is null or v_donem = 'D0' then return new; end if;
  v_yek := coalesce(case when jsonb_typeof(new.ek) = 'object' then new.ek end, '{}'::jsonb);
  -- A3-E3 netleştirmesi — MODEL 1 ONAYINI KORUYAN KİMLİK EKİ yalnız doğrulama işlevinin yazmasıdır (orada anlamı değiştirmediği denetlenir).
  -- Uygulamadan receteOnay.kimlikEkleri'ne YENİ kayıt eklenemez (çıkarmak / onayı yenilemek serbest): aksi hâlde başka varyanta yönlendiren
  -- bir kimlik "ek" diye yazılıp eski onayı koruyabilirdi.
  if exists (select 1 from jsonb_array_elements(case when jsonb_typeof(v_yek -> 'receteOnay' -> 'kimlikEkleri') = 'array' then v_yek -> 'receteOnay' -> 'kimlikEkleri'
               else '[]'::jsonb end) e
             where tg_op = 'INSERT' or not coalesce(case when jsonb_typeof(old.ek -> 'receteOnay' -> 'kimlikEkleri') = 'array'
               then (old.ek -> 'receteOnay' -> 'kimlikEkleri') @> jsonb_build_array(e) end, false)) then
    raise exception '«%» ürününün model 1 reçete onayına kimlik eki uygulamadan yazılamaz — kimlik ekini yalnız Reçete doğrulama işlemi (anlamı değiştirmediğini denetleyerek) yazar; kayıt yapılmadı (ürün %)',
      coalesce(new.ad, new.id), new.id using errcode = 'M2284';
  end if;
  if tg_op = 'UPDATE' then
    v_eski := coalesce(old.recete, 'null'::jsonb);
    v_eek := coalesce(case when jsonb_typeof(old.ek) = 'object' then old.ek end, '{}'::jsonb);
    if coalesce(new.recete, 'null'::jsonb) = v_eski
       and (v_yek -> 'receteEkProsesler') is not distinct from (v_eek -> 'receteEkProsesler')
       and (v_yek -> 'receteEkProsesKimlik') is not distinct from (v_eek -> 'receteEkProsesKimlik')
       and (v_yek -> 'araProsesEklentileri') is not distinct from (v_eek -> 'araProsesEklentileri')
       and (v_yek -> 'araProsesAsilKimlik') is not distinct from (v_eek -> 'araProsesAsilKimlik')
       and (v_yek -> 'araProsesMalzemesiz') is not distinct from (v_eek -> 'araProsesMalzemesiz') then
      return new;
    end if;
  elsif coalesce(jsonb_array_length(case when jsonb_typeof(new.recete) = 'array' then new.recete end), 0) = 0
        and coalesce(jsonb_array_length(case when jsonb_typeof(v_yek -> 'receteEkProsesler') = 'array' then v_yek -> 'receteEkProsesler' end), 0) = 0
        and coalesce(v_yek -> 'araProsesEklentileri', '{}'::jsonb) in ('{}'::jsonb, 'null'::jsonb) then
    return new;
  end if;
  begin v_baslik := coalesce(nullif(current_setting('request.headers', true), ''), '{}')::jsonb;
  exception when others then v_baslik := '{}'::jsonb; end;
  v_surum := v_baslik ->> 'x-atolye-surum';
  if coalesce(v_surum, '') !~ '\A[0-9]{1,5}\.[0-9]{1,5}\.[0-9]{1,5}\Z'
     or string_to_array(v_surum, '.')::int[] < string_to_array(public.stk2_a3r_istemci_surumu(), '.')::int[] then
    raise exception '«%» reçetesi bu uygulama sürümünde (%) düzenlenemez: yeni stok modeli açık, reçete proses ve birim kimlikleriyle kaydedilir. Uygulamayı yenileyip (en az %) reçeteyi güncel sürümün Reçete ekranından (Stok › ürün kartı › Reçete) düzenleyin — kayıt yapılmadı (ürün %)',
      coalesce(new.ad, new.id), coalesce(v_surum, 'bilinmiyor'), public.stk2_a3r_istemci_surumu(), new.id using errcode = 'M2283';
  end if;
  select coalesce(case when jsonb_typeof(veri -> 'prosesler') = 'array' then veri -> 'prosesler' end, '[]'::jsonb),
         coalesce(case when jsonb_typeof(veri -> 'araProsesler') = 'array' then veri -> 'araProsesler' end, '[]'::jsonb)
    into v_pros, v_ara from public.tanimlar where id = 'tekil';
  for x in select value from jsonb_array_elements(case when jsonb_typeof(new.recete) = 'array' then new.recete else '[]'::jsonb end) loop
    o := null;
    if jsonb_typeof(v_eski) = 'array' then select e into o from jsonb_array_elements(v_eski) e where e ->> 'id' = x ->> 'id' limit 1; end if;
    if o is not null and o = x then continue; end if;   -- değişmeyen satır
    pid := nullif(btrim(coalesce(x ->> 'prosesId', '')), '');
    if pid is not null and not exists (select 1 from jsonb_array_elements(v_pros || v_ara) p where p ->> 'id' = pid
                                       and public.stk_nrm(p ->> 'ad') = public.stk_nrm(coalesce(x ->> 'proses', ''))) then
      raise exception '«%» reçetesinde «%» satırının proses kimliği (%) prosesin adıyla («%») çelişiyor ya da Tanımlar''da yok — kayıt yapılmadı. Prosesi Tanımlar listesinden yeniden seçin.',
        coalesce(new.ad, new.id), coalesce(x ->> 'hammaddeAd', '?'), pid, coalesce(nullif(btrim(x ->> 'proses'), ''), 'boş') using errcode = 'M2284';
    end if;
    -- BİRİM: eksik birimId kaydı DURDURMAZ (taslak); yazılmış ama adıyla çelişen ya da pasif / olmayan birimId RET.
    if nullif(btrim(coalesce(x ->> 'birimId', '')), '') is not null
       and not exists (select 1 from public.birim b where b.id = btrim(x ->> 'birimId') and b.aktif
                       and (public.stk_nrm(b.ad) = public.stk_nrm(x ->> 'birim') or public.stk_nrm(b.kisa) = public.stk_nrm(x ->> 'birim'))) then
      raise exception '«%» reçetesinde «%» satırının birimi «%» ile birim kimliği (%) çelişiyor ya da birim pasif — kayıt yapılmadı. Birimi Reçete doğrulama ekranında yeniden seçin.',
        coalesce(new.ad, new.id), coalesce(x ->> 'hammaddeAd', '?'), btrim(x ->> 'birim'), coalesce(x ->> 'birimId', 'yok') using errcode = 'M2284';
    end if;
  end loop;
  v_map := case when jsonb_typeof(v_yek -> 'receteEkProsesKimlik') = 'object' then v_yek -> 'receteEkProsesKimlik' else '{}'::jsonb end;
  for v_ad in select distinct btrim(e) from jsonb_array_elements_text(case when jsonb_typeof(v_yek -> 'receteEkProsesler') = 'array'
              then v_yek -> 'receteEkProsesler' else '[]'::jsonb end) e where btrim(e) <> ''
              except select distinct btrim(e) from jsonb_array_elements_text(case when jsonb_typeof(v_eek -> 'receteEkProsesler') = 'array'
              then v_eek -> 'receteEkProsesler' else '[]'::jsonb end) e loop
    pid := nullif(btrim(coalesce(v_map ->> v_ad, '')), '');
    if pid is not null and not exists (select 1 from jsonb_array_elements(v_pros) p where p ->> 'id' = pid and public.stk_nrm(p ->> 'ad') = public.stk_nrm(v_ad)) then
      raise exception '«%» ürününe eklenen hammaddesiz proses «%» kimliği (%) adıyla çelişiyor ya da Tanımlar''da yok — kayıt yapılmadı. Prosesi Tanımlar listesinden yeniden seçin.',
        coalesce(new.ad, new.id), v_ad, pid using errcode = 'M2284';
    end if;
  end loop;
  -- Ara bağlarının asıl proses kimliği: yazılmış / değişmiş her kimlik bağın adıyla aynı adlı Tanımlar prosesi olmalı.
  v_map := case when jsonb_typeof(v_yek -> 'araProsesAsilKimlik') = 'object' then v_yek -> 'araProsesAsilKimlik' else '{}'::jsonb end;
  for v_ad, pid in select q.key, nullif(btrim(q.value #>> '{}'), '') from jsonb_each(v_map) q
                   where q.value is distinct from (case when jsonb_typeof(v_eek -> 'araProsesAsilKimlik') = 'object' then v_eek -> 'araProsesAsilKimlik' -> q.key end) loop
    if pid is not null and not exists (select 1 from jsonb_array_elements(v_pros) p where p ->> 'id' = pid and public.stk_nrm(p ->> 'ad') = public.stk_nrm(v_ad)) then
      raise exception '«%» ürününde «%» altına bağlı ara proseslerin asıl proses kimliği (%) adıyla çelişiyor ya da Tanımlar''da yok — kayıt yapılmadı. Asıl prosesi yeniden seçin.',
        coalesce(new.ad, new.id), v_ad, pid using errcode = 'M2284';
    end if;
  end loop;
  -- «Malzeme gerektirmez» işaretli ara prosesler Tanımlar'daki ara proseslerin kimliği olmalı (yazılmış kimlik doğru olmalı).
  for pid in select btrim(t) from jsonb_array_elements_text(case when jsonb_typeof(v_yek -> 'araProsesMalzemesiz') = 'array'
               then v_yek -> 'araProsesMalzemesiz' else '[]'::jsonb end) t loop
    if not exists (select 1 from jsonb_array_elements(coalesce(v_ara, '[]'::jsonb)) p where p ->> 'id' = pid) then
      raise exception '«%» ürününde «malzeme gerektirmez» işaretli ara proses kimliği (%) Tanımlar''daki ara proseslerde yok — kayıt yapılmadı. Ara prosesi yeniden seçin.',
        coalesce(new.ad, new.id), pid using errcode = 'M2284';
    end if;
  end loop;
  return new;
end $$;
create trigger a1_stk2_a3r_recete_koru before insert or update on public.urunler
  for each row execute function public.stk2_a3r_recete_koru();

-- TESLİM ↔ SABİT REÇETE (karar 3: Model 2 teslimi sabit üretim reçetesini OKUR). Sabit kopya, bu teslimin işlenen (sağlam + hurda) adediyle
-- ihtiyaç başına tüketim ÖNERİSİ verir; FİİLÎ tüketim kullanıcının yazdığıdır (220 §1588: "reçete önerir, kullanıcı düzeltir; fire ayrı
-- satır; ustadakini aşamaz").
--   * A3 14. tur DÜZELTMESİ: 8. turdan beri burada "tüketim öneriye TAM eşit olmalı" kuralı vardı — bu kullanıcının kararı DEĞİLDİ, uygulamanın
--     yorumuydu ve 220'den sapıyordu (daha az kullanılan malzemede kullanıcıyı yanlış tüketim yazmaya, fazla kullanımda her fazlayı fire
--     saymaya zorluyordu). Şimdi: tüketim öneriden FARKLI olabilir, ancak o ihtiyaç için kullanıcının yazdığı GEREKÇEYLE
--     (p_farklar = [{ihtiyac_id, gerekce}]). Az tüketimde kalan ustada kalır (sonra İade / Aktar / Malzeme hesabını kapat); fazla tüketim
--     fire SAYILMAZ (fire ayrı satır, ayrı karar). Gerekçesiz fark yine RET (M2278) — yanlışlıkla değişen miktar sessiz geçmez.
--   * Tüketim satırı hiç yoksa (A3-R2): önerisi > 0 olan ihtiyaçta yine RET — unutulmuş satır ile "bu teslimde kullanılmadı" ayrılır;
--     "kullanılmadı" yalnız o ihtiyaç için açık fark gerekçesiyle (fiilî 0) yazılır. Malzemesiz adımda (sabit kopyada ihtiyacı yok; nedeni
--     hesapta açık: hammaddesiz / ara_proses / bu_renkte_kullanilmaz / kapsam) tüketimsiz teslim gerekçesiz geçer.
--   * Bu adımın sabit reçetesinde OLMAYAN ihtiyaçtan tüketim ret (kimlik kapsamı; gerekçe bunu açmaz). Fark gerekçesi yalnız bu adımın
--     reçetesindeki ihtiyaç için ve yalnız fark VARKEN yazılır (fark yokken gerekçe ret: eski önizlemeyle kalmış gerekçe sessiz kaydedilmez).
--   * Üst sınır (tüketim + fire + iade ≤ ustadaki) BURADA değil, usta defterinin her azaltan satırında (stk2_a3_usta, M2220): satırlar aynı
--     veritabanı işleminde sırayla düşüldüğü için toplam ustadakini aşan ilk satır reddedilir, hiçbiri kalmaz.
--   Tamir işi bu denetimin dışında (açık nokta). Bedene özel satırı olan adımda beden dağılımı zorunlu (emir tek bedense o bedendir).
--   Canlı reçete OKUNMAZ.
-- p_bedenler: [{olcu_id, adet}] ya da null. p_farklar: [{ihtiyac_id, gerekce}] ya da null.
-- Döner: {dag: kaydedilecek beden dağılımı [{olcu_id, adet}], tuketim: [{ihtiyac_id, oneri, tuketim, fire, gerekce}]} (stk2_uretim_tuketim).
create function public.stk2_a3r_teslim_denetle(a public.stk2_atama, p_islenen numeric, p_bedenler jsonb, p_farklar jsonb) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  k public.stk2_uretim_recete;
  v_bed jsonb;
  v_dag jsonb := '[]'::jsonb;
  s jsonb;
  v_i int := 0;
  v_n numeric;
  v_top numeric := 0;
  v_plan numeric;
  v_once numeric;
  v_bedenli boolean;
  g record;
  v_has text;
  v_fark text[] := '{}';
  v_tk numeric;
  v_frk jsonb := '[]'::jsonb;
  v_tuk jsonb := '[]'::jsonb;
begin
  select * into k from public.stk2_uretim_recete where uretim_id = a.uretim_id and durum = 'gecerli';
  if not found then
    raise exception '% sabit reçete kopyası yok — teslim yapılmadı (yeni modelde başlatılan her üretimin kopyası olmalı; denetim çalıştırın)',
      public.stk2_a3_uretim_ad(a.uretim_id) using errcode = 'M2278';
  end if;
  v_bed := k.bedenler;
  v_bedenli := exists (select 1 from public.stk2_uretim_recete_satir t where t.adim_id = a.adim_id and t.kapsam = 'beden');
  if p_bedenler is not null and jsonb_typeof(p_bedenler) <> 'null' then
    if jsonb_typeof(p_bedenler) <> 'array' then raise exception 'bedenler dizi olmalı' using errcode = 'M2279'; end if;
    for s in select value from jsonb_array_elements(p_bedenler) loop
      v_i := v_i + 1;
      perform public.stk2_a3_alanlar(s, v_i, array['olcu_id', 'adet']);
      v_n := public.stk2_a3r_sayi(s -> 'adet');
      if v_n is null or v_n < 0 then raise exception 'Beden %: adet sıfır ya da pozitif sayı olmalı', v_i using errcode = 'M2279'; end if;
      if not exists (select 1 from jsonb_array_elements(v_bed) q where q ->> 'olcu_id' is not distinct from nullif(s ->> 'olcu_id', '')) then
        raise exception 'Beden %: % bu üretim emrinin bedenlerinde yok', v_i, public.stk2_a3_olcu_ad(s ->> 'olcu_id') using errcode = 'M2279';
      end if;
      if exists (select 1 from jsonb_array_elements(v_dag) q where q ->> 'olcu_id' is not distinct from nullif(s ->> 'olcu_id', '')) then
        raise exception 'Beden %: aynı beden iki kez', v_i using errcode = 'M2279';
      end if;
      if v_n > 0 then v_dag := v_dag || jsonb_build_object('olcu_id', nullif(s ->> 'olcu_id', ''), 'adet', trim_scale(v_n)); end if;
      v_top := v_top + v_n;
    end loop;
    if v_top <> p_islenen then
      raise exception 'Beden dağılımının toplamı (%) bu teslimin işlenen adedine (sağlam + hurda = %) eşit olmalı', trim_scale(v_top), trim_scale(p_islenen)
        using errcode = 'M2279';
    end if;
  elsif p_islenen > 0 then
    if a.telafi_islem_id is not null then
      -- Telafi işi telafinin bedenindedir (kaynak hurdanın bedeni): dağılım ondan gelir, tahmin değildir.
      v_dag := jsonb_build_array(jsonb_build_object('olcu_id', (select t.olcu_id from public.stk2_uretim_telafi t where t.islem_id = a.telafi_islem_id),
        'adet', trim_scale(p_islenen)));
    elsif jsonb_array_length(v_bed) = 1 then
      v_dag := jsonb_build_array(jsonb_build_object('olcu_id', v_bed -> 0 ->> 'olcu_id', 'adet', trim_scale(p_islenen)));
    elsif v_bedenli then
      raise exception '% teslimi: bu adımda bedene özel reçete satırı var — teslimin beden dağılımı (bedenler) zorunlu (tahmin edilmez)',
        public.stk2_a3_atama_ad(a.id) using errcode = 'M2279';
    end if;
  end if;
  -- Beden başına üst sınır (A3 12. tur — telafi beden / varyant bağlı): NORMAL (telafisiz) işlerde bu adımın telafisiz işlerinin geçerli
  -- teslimleri + bu teslim ≤ emrin o bedeni (telafi kapasitesi EKLENMEZ: bir bedendeki hurda hiçbir bedenin emir tavanını artırmaz).
  -- TELAFİ işinde dağılım yalnız telafinin bedeni olabilir; o bedende bu telafinin bu adımdaki teslimleri ≤ bu adımın telafi kapasitesi
  -- (stk2_a3_telafi_kapasite). Telafi kendi kovasıyla sınırlı, emir tavanına karışmaz.
  if a.telafi_islem_id is not null then
    select t.olcu_id into v_has from public.stk2_uretim_telafi t where t.islem_id = a.telafi_islem_id;
    v_tk := public.stk2_a3_telafi_kapasite(a.telafi_islem_id, a.adim_id);
  end if;
  for s in select value from jsonb_array_elements(v_dag) loop
    if a.telafi_islem_id is not null then
      if (s ->> 'olcu_id') is distinct from v_has then
        raise exception '% telafi işi: teslim yalnız telafinin bedeninde (%) olur — % bedeni bu telafiye ait değil (bir bedenin hurdası başka bedenin tavanını artırmaz)',
          public.stk2_a3_atama_ad(a.id), public.stk2_a3_olcu_ad(v_has), public.stk2_a3_olcu_ad(s ->> 'olcu_id')
          using errcode = 'M2279';
      end if;
      v_plan := coalesce(v_tk, 0);
      select coalesce(sum(t.adet), 0) into v_once from public.stk2_uretim_teslim_beden t join public.stk2_uretim_islem i on i.id = t.islem_id
        join public.stk2_atama x on x.id = i.atama_id
        where t.adim_id = a.adim_id and not i.iptal and x.telafi_islem_id = a.telafi_islem_id;
    else
      v_plan := coalesce((select sum((q ->> 'adet')::numeric) from jsonb_array_elements(v_bed) q where q ->> 'olcu_id' is not distinct from s ->> 'olcu_id'), 0);
      select coalesce(sum(t.adet), 0) into v_once from public.stk2_uretim_teslim_beden t join public.stk2_uretim_islem i on i.id = t.islem_id
        join public.stk2_atama x on x.id = i.atama_id
        where t.adim_id = a.adim_id and not i.iptal and x.telafi_islem_id is null and t.olcu_id is not distinct from s ->> 'olcu_id';
    end if;
    if v_once + (s ->> 'adet')::numeric > v_plan then
      raise exception '% teslimi: % bedeninde işlenen toplam % aşıyor (sınır %, önce %, bu teslim %)', public.stk2_a3_atama_ad(a.id),
        public.stk2_a3_olcu_ad(s ->> 'olcu_id'), case when a.telafi_islem_id is null then 'emri' else 'telafi kapasitesini' end,
        trim_scale(v_plan), trim_scale(v_once), s ->> 'adet' using errcode = 'M2279';
    end if;
  end loop;
  v_has := null;
  -- Fark gerekçeleri: kimlikle, ihtiyaç başına bir kez, boş olmayan metin.
  if p_farklar is not null and jsonb_typeof(p_farklar) <> 'null' then
    if jsonb_typeof(p_farklar) <> 'array' then raise exception 'tuketim_farklari dizi olmalı' using errcode = 'M2012'; end if;
    v_i := 0;
    for s in select value from jsonb_array_elements(p_farklar) loop
      v_i := v_i + 1;
      perform public.stk2_a3_alanlar(s, v_i, array['ihtiyac_id', 'gerekce']);
      if nullif(btrim(coalesce(s ->> 'ihtiyac_id', '')), '') is null then
        raise exception 'Tüketim farkı %: ihtiyaç kimliği zorunlu', v_i using errcode = 'M2012';
      end if;
      if nullif(btrim(coalesce(s ->> 'gerekce', '')), '') is null then
        raise exception 'Tüketim farkı % (%): gerekçe zorunlu — öneriden farklı tüketim yalnız gerekçeyle yazılır', v_i,
          public.stk2_a2_ihtiyac_ad(s ->> 'ihtiyac_id') using errcode = 'M2278';
      end if;
      if exists (select 1 from jsonb_array_elements(v_frk) q where q ->> 'ihtiyac_id' = s ->> 'ihtiyac_id') then
        raise exception 'Tüketim farkı %: aynı ihtiyaç (%) iki kez', v_i, public.stk2_a2_ihtiyac_ad(s ->> 'ihtiyac_id') using errcode = 'M2012';
      end if;
      v_frk := v_frk || jsonb_build_object('ihtiyac_id', s ->> 'ihtiyac_id', 'gerekce', btrim(s ->> 'gerekce'));
    end loop;
  end if;
  -- Öneri (ihtiyaç başına, sabit kopyadan) ↔ fiilî tüketim ve fire (pg_temp.stk2_a3_satir, TUK grubu) ↔ fark gerekçesi.
  for g in
    with bek as (
      select t.ihtiyac_id, sum(t.katsayi * (case when t.kapsam = 'tum' then p_islenen
               else coalesce((select sum((q ->> 'adet')::numeric) from jsonb_array_elements(v_dag) q where q ->> 'olcu_id' = t.mamul_olcu_id), 0) end)
             * t.birim_katsayi) as beklenen
        from public.stk2_uretim_recete_satir t where t.adim_id = a.adim_id group by 1),
    gir as (
      select x.ihtiyac_id, coalesce(sum(-x.ana) filter (where x.satir_turu = 'tuketim'), 0) as girilen,
             bool_or(x.satir_turu = 'tuketim') as tuk_var, coalesce(sum(-x.ana) filter (where x.satir_turu = 'fire'), 0) as fire
        from pg_temp.stk2_a3_satir x where x.defter = 'ust' and x.grup = 'TUK' group by 1),
    frk as (select q ->> 'ihtiyac_id' as ihtiyac_id, q ->> 'gerekce' as gerekce from jsonb_array_elements(v_frk) q)
    select coalesce(b.ihtiyac_id, g0.ihtiyac_id, f.ihtiyac_id) as ihtiyac_id, coalesce(b.beklenen, 0) as beklenen,
           coalesce(g0.girilen, 0) as girilen, coalesce(g0.fire, 0) as fire, (b.ihtiyac_id is null) as baska,
           not coalesce(g0.tuk_var, false) as yok, f.gerekce, (f.ihtiyac_id is not null) as farkli
      from bek b full join gir g0 on g0.ihtiyac_id = b.ihtiyac_id
        full join frk f on f.ihtiyac_id = coalesce(b.ihtiyac_id, g0.ihtiyac_id)
      order by 1
  loop
    if g.baska then
      -- Bu adımın sabit reçetesinde olmayan ihtiyaç: tüketimi ve fark gerekçesi ret; yalnız fire satırı (eski kural) geçer.
      if not g.yok then
        v_fark := v_fark || format('%s bu adımın sabit reçetesinde yok (girilen %s)', public.stk2_a2_ihtiyac_ad(g.ihtiyac_id), trim_scale(g.girilen));
        continue;
      end if;
      if g.farkli then
        v_fark := v_fark || format('%s bu adımın sabit reçetesinde yok — tüketim farkı gerekçesi yalnız bu adımın reçetesindeki ihtiyaç için yazılır',
          public.stk2_a2_ihtiyac_ad(g.ihtiyac_id));
        continue;
      end if;
    elsif g.farkli then
      if g.girilen = g.beklenen then
        v_fark := v_fark || format('%s: tüketim öneriyle aynı (%s) — fark yokken gerekçe yazılmaz', public.stk2_a2_ihtiyac_ad(g.ihtiyac_id),
          trim_scale(g.beklenen));
        continue;
      end if;
    else
      -- Tüketim satırı yok: öneri 0 ise (bu teslimin bedenlerine düşmeyen bedene özel satır) sorun yok; > 0 ise malzemeli adımda unutulmuş
      -- satır — ret (A3-R2); "bu teslimde kullanılmadı" yalnız açık fark gerekçesiyle.
      if g.yok and g.beklenen > 0 then
        v_fark := v_fark || format('%s: tüketim satırı yok (sabit reçetenin önerisi %s) — bu adım malzemeli; tüketimsiz teslim yalnız malzemesiz adımda ya da bu ihtiyaç için yazılan fark gerekçesiyle',
          public.stk2_a2_ihtiyac_ad(g.ihtiyac_id), trim_scale(g.beklenen));
        continue;
      end if;
      if g.beklenen > 0 then
        v_has := public.stk2_a3r_hassasiyet((select urun_id from public.stk2_ihtiyac where id = g.ihtiyac_id), g.beklenen);
        if v_has is not null then
          v_fark := v_fark || format('%s: önerilen tüketim için %s — öneri bu birimle yazılamaz; fiilî tüketim fark gerekçesiyle yazılır',
            public.stk2_a2_ihtiyac_ad(g.ihtiyac_id), v_has);
          continue;
        end if;
      end if;
      if g.beklenen <> g.girilen then
        v_fark := v_fark || format('%s: sabit reçeteye göre %s, girilen %s (gerekçe yok)', public.stk2_a2_ihtiyac_ad(g.ihtiyac_id),
          trim_scale(g.beklenen), trim_scale(g.girilen));
        continue;
      end if;
    end if;
    if g.beklenen > 0 or g.girilen > 0 or g.fire > 0 then
      v_tuk := v_tuk || jsonb_build_object('ihtiyac_id', g.ihtiyac_id, 'oneri', g.beklenen, 'tuketim', g.girilen, 'fire', g.fire,
        'gerekce', case when g.farkli then g.gerekce end);
    end if;
  end loop;
  if cardinality(v_fark) > 0 then
    raise exception '% teslimi: tüketim denetimi geçmedi — üretimin başlatıldığı (sabit) reçetenin önerisi ↔ fiilî tüketim (işlenen % = sağlam + hurda): % — teslim yapılmadı (fiilî tüketim öneriden farklıysa ihtiyaç başına gerekçe yazılır; fire ayrı satırdır)',
      public.stk2_a3_atama_ad(a.id), trim_scale(p_islenen), array_to_string(v_fark, '; ') using errcode = 'M2278';
  end if;
  return jsonb_build_object('dag', v_dag, 'tuketim', v_tuk);
end $$;

-- Teslim önizlemesi (salt okur): bir işin verilen işlenen adedi + beden dağılımıyla sabit reçetenin tüketim ÖNERİSİ. Ekran tüketim
-- alanlarını bununla DOLDURUR; kullanıcı fiilî tüketimi düzeltebilir (öneriden farklıysa ihtiyaç başına gerekçe — A3 14. tur). Sunucu
-- teslimde aynı öneriyi yeniden hesaplar ve fiilîyle birlikte saklar.
create function public.stk2_teslim_tuketim(p_atama text, p_islenen numeric, p_bedenler jsonb default null) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  a public.stk2_atama;
  k public.stk2_uretim_recete;
begin
  select * into a from public.stk2_atama where id = p_atama;
  if not found then return jsonb_build_object('hata', 'iş bulunamadı'); end if;
  select * into k from public.stk2_uretim_recete where uretim_id = a.uretim_id and durum = 'gecerli';
  if not found then return jsonb_build_object('hata', 'sabit reçete kopyası yok'); end if;
  -- Satır başına beklenen önce hesaplanır, sonra ihtiyaç başına toplanır (toplama iç içe olmasın diye iki düzey).
  return jsonb_build_object('atama_id', a.id, 'islenen', p_islenen, 'bedenler', k.bedenler, 'satirlar', (
    select coalesce(jsonb_agg(jsonb_build_object('ihtiyac_id', g.ihtiyac_id, 'varyant_id', g.varyant_id, 'beklenen', trim_scale(g.beklenen),
      'bedene_ozel', g.bedene_ozel) order by g.ihtiyac_id), '[]'::jsonb)
    from (select t.ihtiyac_id, min(t.varyant_id) as varyant_id, bool_or(t.kapsam = 'beden') as bedene_ozel,
            sum(t.katsayi * t.birim_katsayi * (case when t.kapsam = 'tum' then p_islenen
              else coalesce((select sum(public.stk2_a3r_sayi(q -> 'adet')) from jsonb_array_elements(coalesce(p_bedenler, '[]'::jsonb)) q
                             where q ->> 'olcu_id' = t.mamul_olcu_id), 0) end)) as beklenen
          from public.stk2_uretim_recete_satir t where t.adim_id = a.adim_id group by t.ihtiyac_id) g));
end $$;

-- ───────────────────────────── 1. ÜRETİME BAŞLAT ─────────────────────────────
-- Yük (A3-R): {istek, uretim_id, hesap_iz, aciklama?,
--        ayirma?:[{proses_id, varyant_id (ihtiyacı belirler), depo_id, girilen_miktar, birim_id?, ana_miktar?, katsayi?}]}
-- Adımlar ve ihtiyaçlar artık YÜKTE GELMEZ (eski adimlar / ihtiyaclar anahtarları tanınmayan alan olarak reddedilir): sunucu
-- stk2_recete_ihtiyac ile doğrulanmış reçeteden ve emrin adet / beden dağılımından hesaplar. hesap_iz ekranın gösterdiği hesabın izidir;
-- arada reçete, doğrulama ya da emir değiştiyse M2277 (ekran yenilenir). Hesapta hata varsa M2275 (hepsi listelenir), reçetenin bu sürümü
-- doğrulanmamışsa M2276. Başlatma reçetenin o anki doğrulanmış sürümünü ve hesabı SABİTLER (stk2_uretim_recete + satırları); teslim
-- yalnız bu kopyayı okur, sonradan değişen canlı reçete başlamış üretimi etkilemez.
-- K-A3-1: AYR yalnız ayirma dizisinde AÇIKÇA adı geçen (depo, miktar) satırlarıyla yazılır; sunucu varsayılan depoyu ya da başka depoyu
-- KENDİLİĞİNDEN kullanmaz, eksik kalan eksik görünür. Seçilen deponun serbesti yetmezse ret (diğer depoları yalnız gösterir).
-- Yeni üretim koşulu (K-A3-3): üretim satırı açık dönemde açılmış, hiç işlem görmemiş (aşama Planlandı, proses ilerlemesi boş, stoğa
-- eklenmemiş, eski ataması yok) ve rezervasyon bağı BOŞ (sürüm 2'de bağ yalnız tahsisle kurulur).
create function public.stk2_uretim_baslat(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_onceki jsonb;
  v_donem text;
  v_uretim text;
  u record;
  v_neden text[] := '{}';
  h jsonb;
  v_ayirma jsonb;
  s jsonb;
  x jsonb;
  t jsonb;
  v_i int := 0;
  v_isira int;
  v_adim_id text;
  v_adim jsonb := '{}'::jsonb;
  m record;
  v_ih_ids text[] := '{}';
  v_ih_liste jsonb := '[]'::jsonb;
  v_ih text;
  v_ih_urun text[] := '{}';
  v_ih_varyant text[] := '{}';
  v_ih_anahtar text[] := '{}';
  v_depoda numeric;
  v_ayrilan numeric;
  v_diger text;
  c record;
  v_istek text;
  f public.stk2_fis;
  v_islem text;
  v_sonuc jsonb;
begin
  v_onceki := public.stk2_a2_istek(p, 'uretim_baslat', array['uretim_id', 'hesap_iz', 'ayirma', 'aciklama']);
  if v_onceki is not null then return v_onceki; end if;
  v_donem := public.stk2_kapi();
  perform public.stk2_yetki(array['uretim'], 'uretim_baslat');
  v_uretim := nullif(btrim(coalesce(p ->> 'uretim_id', '')), '');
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

  -- REÇETEDEN HESAP (R3). Ürün satırı paylaşımlı kilitlenir: hesap ile sabit kopya arasında reçete değişemez (doğrulama ve düzenleme özel
  -- kilitle bekler).
  perform 1 from public.urunler where id = u.urun_id for share;
  h := public.stk2_recete_ihtiyac(v_uretim);
  if jsonb_array_length(h -> 'hatalar') > 0 then
    if (h ->> 'ozet') is not null and not (h ->> 'dogrulandi')::boolean
       and not exists (select 1 from jsonb_array_elements(h -> 'hatalar') e where e ->> 'sinif' <> 'dogrulama') then
      raise exception '% başlatılamadı: «%» reçetesinin bu sürümü doğrulanmamış — Reçete doğrulama ekranından bir kez doğrulayın (aynı sürüm sonraki üretimlerde yeniden onay istemez)',
        public.stk2_a3_uretim_ad(v_uretim), h ->> 'urun_ad' using errcode = 'M2276';
    end if;
    raise exception '% başlatılamadı — reçeteden ihtiyaç hesabı tamamlanamadı (% sorun): % — hiçbir şey yazılmadı',
      public.stk2_a3_uretim_ad(v_uretim), jsonb_array_length(h -> 'hatalar'),
      (select string_agg(e ->> 'ileti', '; ') from (select e from jsonb_array_elements(h -> 'hatalar') e limit 12) q) using errcode = 'M2275';
  end if;
  if (p ->> 'hesap_iz') is distinct from (h ->> 'hesap_iz') then
    raise exception '% başlatılamadı: ekranda gösterilen ihtiyaç hesabı artık geçerli değil (reçete, doğrulama ya da emir değişti) — ekranı yenileyip yeniden bakın; hiçbir şey yazılmadı',
      public.stk2_a3_uretim_ad(v_uretim) using errcode = 'M2277';
  end if;
  for x in select value from jsonb_array_elements(h -> 'ihtiyaclar') order by (value ->> 'sira')::int loop
    v_ih_urun := v_ih_urun || (x ->> 'urun_id');
    v_ih_varyant := v_ih_varyant || ((x ->> 'adim_sira') || '|' || (x ->> 'varyant_id'));
    v_ih_anahtar := v_ih_anahtar || ((x ->> 'proses_id') || '|' || (x ->> 'varyant_id'));
  end loop;

  -- Ayırma satırları: (proses, varyant) hesaptaki bir ihtiyacı belirlemeli; depo zorunlu; (ihtiyaç, depo) tekil.
  perform public.stk2_a3_hazirla();
  create temp table if not exists stk2_a3_ayr (sira int, ihtiyac_sira int, depo_id text, s jsonb) on commit drop;
  truncate pg_temp.stk2_a3_ayr;
  for s in select value from jsonb_array_elements(v_ayirma) loop
    v_i := v_i + 1;
    perform public.stk2_a3_alanlar(s, v_i, array['proses_id', 'varyant_id', 'depo_id', 'girilen_miktar', 'birim_id', 'ana_miktar', 'katsayi']);
    v_isira := array_position(v_ih_anahtar, coalesce(s ->> 'proses_id', '') || '|' || coalesce(s ->> 'varyant_id', ''));
    if v_isira is null then
      raise exception 'Ayırma %: bu proses ve varyant (%) reçeteden hesaplanan ihtiyaçlarda yok', v_i,
        coalesce(public.stk2_ad('varyant', s ->> 'varyant_id'), s ->> 'varyant_id', 'boş') using errcode = 'M2012';
    end if;
    if nullif(s ->> 'depo_id', '') is null then
      raise exception 'Ayırma %: depo zorunlu — sunucu depo seçmez (varsayılan depo yalnız ekranda önerilir)', v_i using errcode = 'M2036';
    end if;
    v_diger := s ->> 'depo_id';
    if exists (select 1 from pg_temp.stk2_a3_ayr k where k.ihtiyac_sira = v_isira and k.depo_id = v_diger) then
      raise exception 'Ayırma %: aynı ihtiyaç ve depo iki kez — tek satırda toplayın', v_i using errcode = 'M2012';
    end if;
    insert into pg_temp.stk2_a3_ayr values (v_i, v_isira, s ->> 'depo_id', s);
    insert into pg_temp.stk2_a3_anahtar values ('depo', s ->> 'depo_id', null, null),
      ('fiz', split_part(v_ih_varyant[v_isira], '|', 2), s ->> 'depo_id', v_ih_urun[v_isira]);
  end loop;
  insert into pg_temp.stk2_a3_anahtar select distinct 'urun', x0, null, null from unnest(v_ih_urun) x0;
  perform public.stk2_a3_kilitler(v_donem);

  v_istek := public.stk2_a2_istek_ac(p, 'uretim_baslat');
  insert into public.stk2_uretim (uretim_id, donem_id) values (v_uretim, v_donem);
  for x in select value from jsonb_array_elements(h -> 'adimlar') order by (value ->> 'sira')::int loop
    insert into public.stk2_uretim_adim (donem_id, uretim_id, sira, proses_id, ara_proses_id)
      values (v_donem, v_uretim, (x ->> 'sira')::int, x ->> 'proses_id', case when (x ->> 'ara')::boolean then x ->> 'proses_id' end)
      returning id into v_adim_id;
    v_adim := v_adim || jsonb_build_object(x ->> 'sira', v_adim_id);
  end loop;
  for x in select value from jsonb_array_elements(h -> 'ihtiyaclar') order by (value ->> 'sira')::int loop
    v_ih := public.stk2_ihtiyac_ac(jsonb_build_object('sahip_tur', 'uretim', 'sahip_id', v_uretim, 'adim_id', v_adim ->> (x ->> 'adim_sira'),
      'varyant_id', x ->> 'varyant_id', 'miktar', (x ->> 'ana_miktar')::numeric));
    v_ih_ids := v_ih_ids || v_ih;
    v_ih_liste := v_ih_liste || jsonb_build_object('sira', (x ->> 'sira')::int, 'ihtiyac_id', v_ih, 'adim_id', v_adim ->> (x ->> 'adim_sira'),
      'proses_id', x ->> 'proses_id', 'varyant_id', x ->> 'varyant_id', 'miktar', x -> 'ana_miktar');
  end loop;
  perform public.stk2_a2_ihtiyac_kilitle(v_ih_ids, v_donem);

  if jsonb_array_length(v_ayirma) > 0 then
    for c in select a.*, i.id as ihtiyac_id, i.varyant_id, i.urun_id from pg_temp.stk2_a3_ayr a
             join public.stk2_ihtiyac i on i.id = v_ih_ids[a.ihtiyac_sira] order by a.sira loop
      select * into m from public.stk2_a2_miktar(c.s - 'proses_id' - 'varyant_id' - 'depo_id', c.urun_id, 'uretim', c.sira::int);
      insert into public.stk2_tahsis_bakiye (donem_id, ihtiyac_id, depo_id, varyant_id, urun_id) values (v_donem, c.ihtiyac_id, c.depo_id, c.varyant_id, c.urun_id)
        on conflict do nothing;
      -- Seçilen deponun serbesti (kilit altında); bu işlemin önceki ayırma satırları (henüz yazılmadı) da düşülür.
      select coalesce(miktar, 0) into v_depoda from public.stk_bakiye where donem_id = v_donem and varyant_id = c.varyant_id and depo_id = c.depo_id;
      select coalesce(sum(miktar), 0) into v_ayrilan from public.stk2_tahsis_bakiye where donem_id = v_donem and varyant_id = c.varyant_id and depo_id = c.depo_id;
      v_ayrilan := v_ayrilan + coalesce((select sum(x1.ana) from pg_temp.stk2_a3_satir x1 where x1.defter = 'tah' and x1.varyant_id = c.varyant_id
        and x1.depo_id = c.depo_id), 0);
      if coalesce(v_depoda, 0) - v_ayrilan < m.ana then
        select string_agg(format('%s: depoda %s, ayrılmış %s, serbest %s', d.ad, trim_scale(b.miktar), trim_scale(coalesce(t0.ay, 0)),
          trim_scale(b.miktar - coalesce(t0.ay, 0))), '; ' order by d.ad) into v_diger
          from public.stk_bakiye b join public.stk_depo d on d.id = b.depo_id
          left join (select depo_id, sum(miktar) ay from public.stk2_tahsis_bakiye where donem_id = v_donem and varyant_id = c.varyant_id group by 1) t0
            on t0.depo_id = b.depo_id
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
  -- SABİT REÇETE KOPYASI (R5): doğrulanmış sürüm + hesap + satır bazında katsayı / birim / kapsam.
  insert into public.stk2_uretim_recete (uretim_id, donem_id, urun_id, dogrulama_id, ozet, icerik, hesap, hesap_iz, bedenler, baslat_islem_id)
    select v_uretim, v_donem, u.urun_id, d.id, d.ozet, d.icerik, h - 'hatalar', h ->> 'hesap_iz', h -> 'bedenler', v_islem
      from public.stk2_recete_dogrulama d where d.id = h ->> 'dogrulama_id';
  for x in select value from jsonb_array_elements(h -> 'ihtiyaclar') loop
    for t in select value from jsonb_array_elements(x -> 'satirlar') loop
      insert into public.stk2_uretim_recete_satir (uretim_id, donem_id, adim_id, ihtiyac_id, recete_satir_id, proses_id, varyant_id, hammadde_urun_id,
        kapsam, mamul_olcu_id, katsayi, birim_id, birim_katsayi, adet, ana_miktar)
      values (v_uretim, v_donem, v_adim ->> (x ->> 'adim_sira'), v_ih_ids[(x ->> 'sira')::int], t ->> 'satir_id', t ->> 'proses_id', t ->> 'varyant_id',
        t ->> 'hammadde_urun_id', t ->> 'kapsam', t ->> 'mamul_olcu_id', (t ->> 'katsayi')::numeric, t ->> 'birim_id', (t ->> 'birim_katsayi')::numeric,
        (t ->> 'adet')::numeric, (t ->> 'ana_miktar')::numeric);
    end loop;
  end loop;
  -- Eski listeler adımları görsün (aşama Planlandı kalır; ilk teslimde değişir).
  perform public.stk2_a3_durum_yaz(v_uretim);
  v_sonuc := jsonb_build_object('islem_id', v_islem, 'uretim_id', v_uretim, 'fis_id', f.id, 'no', f.no, 'tur', f.tur, 'istek', v_istek,
    'ihtiyaclar', v_ih_liste, 'dogrulama_id', h ->> 'dogrulama_id');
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
-- USTA ROLÜ — TEK KURAL (sunucu İşi Ver denetimi ve ekran listesi stk2_usta_aday_v aynı işlevi çağırır; ayrışamaz).
-- A3 12. tur (kullanıcı kuralı): fason rolü KİMLİKLE tutulur (stk2_usta_fason, cari kimliğine bağlı); cari tipi etiketinin adı (model 1
-- ek->>'altTip', ör. «Fasoncu») KARAR VERMEZ — etiket yeniden adlandırılsa ya da kaldırılsa da kayıtlı fason iş almaya devam eder.
--   fason    : stk2_usta_fason.aktif = true (temel tipi ne olursa olsun — fason usta tedarikçi gibi tanımlanmış olabilir)
--   personel : cariler.tip = 'Personel' (model 1'in SABİT temel tipi; yeniden adlandırılamaz) ve fason kaydı aktif değil
--   null     : Müşteri / Tedarikçi / Her İkisi (aktif fason kaydı yoksa) — iş verilemez.
-- Saf işlev: veri okumaz; çağıran fason bilgisini (p_fason) kendi okur.
create function public.stk2_usta_rol(p_tip text, p_fason boolean) returns text
language sql immutable set search_path = public, pg_temp as $$
  select case when coalesce(p_fason, false) then 'fason' when p_tip = 'Personel' then 'personel' end
$$;

-- Etiket yalnız KORUMA için okunur (karar vermez): cari kartında bugün «Fasoncu» etiketi var ama fason kaydı hiç yoksa (ne fason ne
-- "fason değil" kararı verilmiş) iş VERİLMEZ — eşleme yapılmadan personel sayılıp yanlış rolle iş açılmasın (belirsizlikte kayıt durur).
-- İlk eşleme / elle karar verildikten sonra etiket bir daha okunmaz.
create function public.stk2_a3_fason_esleme_bekliyor(p_ek jsonb, p_kayit_var boolean) returns boolean
language sql immutable set search_path = public, pg_temp as $$
  select not coalesce(p_kayit_var, false) and coalesce(p_ek ->> 'altTip', '') = 'Fasoncu'
$$;

-- TELAFİ AKIŞI (A3 12. tur): bir telafinin bir adımdaki iş kapasitesi. Adım telafinin başlangıç adımı ile hurda adımı (dahil) arasında
-- değilse null (bu adım telafiden iş alamaz). Başlangıç adımında telafi adedi; sonraki adımda bir önceki adımda BU telafinin geçerli
-- işlerinden SAĞLAM teslim alınan toplam (telafi işinde çıkan hurda akıştan düşer — o birim yeni hurdadır, ayrı telafi ister). Böylece
-- aynı hurda için her adımda bağımsız bir telafi hakkı doğmaz; birimler normal üretim sırasıyla adım adım ilerler.
create function public.stk2_a3_telafi_kapasite(p_telafi text, p_adim text) returns numeric
language plpgsql stable security invoker set search_path = public, pg_temp as $$
declare
  t public.stk2_uretim_telafi;
  v_s int;
  v_bs int;
  v_hs int;
  v_onceki text;
begin
  select * into t from public.stk2_uretim_telafi where islem_id = p_telafi;
  if not found then return null; end if;
  select sira into v_s from public.stk2_uretim_adim where id = p_adim and uretim_id = t.uretim_id;
  select sira into v_bs from public.stk2_uretim_adim where id = t.baslangic_adim_id;
  select sira into v_hs from public.stk2_uretim_adim where id = t.adim_id;
  if v_s is null or v_s < v_bs or v_s > v_hs then return null; end if;
  if v_s = v_bs then return t.adet; end if;
  select id into v_onceki from public.stk2_uretim_adim where uretim_id = t.uretim_id and sira < v_s order by sira desc limit 1;
  return coalesce((select sum(a.teslim_adet) from public.stk2_atama a
                   where a.telafi_islem_id = p_telafi and a.adim_id = v_onceki and a.tur = 'normal' and a.durum <> 'iptal'), 0);
end $$;

create function public.stk2_is_ver(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_rol text;
  v_cari record;
  v_fason public.stk2_usta_fason;
  v_telafi text;
  v_tkap numeric;
  tf public.stk2_uretim_telafi;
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
  v_onceki := public.stk2_a2_istek(p, 'is_ver', array['atama_id', 'adim_id', 'personel_id', 'adet', 'tamir_kaynak_atama_id', 'telafi_islem_id',
    'gerekce', 'aciklama', 'satirlar']);
  if v_onceki is not null then return v_onceki; end if;
  v_donem := public.stk2_kapi();
  perform public.stk2_yetki(array['uretim'], 'malzeme_ver');
  v_satirlar := public.stk2_a3_dizi(p, 'satirlar', false);
  v_gerekce := nullif(btrim(coalesce(p ->> 'gerekce', '')), '');
  v_atama := nullif(p ->> 'atama_id', '');
  if v_atama is not null then
    if p ? 'adim_id' or p ? 'personel_id' or p ? 'adet' or p ? 'tamir_kaynak_atama_id' or p ? 'telafi_islem_id' then
      raise exception 'Var olan işe malzeme verirken adım / usta / adet / tamir kaynağı / telafi gönderilmez (iş kimliği yeter)' using errcode = 'M2012';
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
    -- Cari satırı ve fason rol kaydı PAYLAŞIMLI kilitlenir: rol / etkinlik denetimi ile işin yazılması arasında cari tipi ya da fason
    -- kaydı değişemez (rol belgeye doğru yazılsın). Kilit sırası: üretim → adım → cari → fason kaydı.
    select id, unvan, tip, ek, coalesce(pasif, false) as pasif into v_cari from public.cariler where id = v_personel for share;
    if v_personel is null or not found or v_cari.pasif then
      raise exception 'Usta kaydı yok ya da pasif: % — kimlikle seçilir', coalesce(nullif(v_cari.unvan, '') || ' (' || v_personel || ')', v_personel, '(boş)')
        using errcode = 'M2206';
    end if;
    select * into v_fason from public.stk2_usta_fason where cari_id = v_personel for share;
    -- A3 11-12. tur (kullanıcı kuralları): usta etkin PERSONEL ya da FASON caridir; fason rolü kimlikle (stk2_usta_fason) okunur, etiket
    -- adından değil. Müşteri / tedarikçi / "Her İkisi" tek başına iş alma yetkisi vermez. Normal iş, tamir ve telafi işi aynı kuraldan geçer.
    if public.stk2_a3_fason_esleme_bekliyor(v_cari.ek, v_fason.cari_id is not null) then
      raise exception 'Usta «%» (%) cari kartında «Fasoncu» etiketi taşıyor ama kimlikli fason kaydı yok — önce Stok (yeni model) › Üretim tanımları › Fason ustalar''dan eşleyin (rol tahmin edilmez). İş verilmedi',
        v_cari.unvan, v_personel using errcode = 'M2206';
    end if;
    v_rol := public.stk2_usta_rol(v_cari.tip, coalesce(v_fason.aktif, false));
    if v_rol is null then
      raise exception 'Usta olarak seçilen cari personel ya da fason değil: «%» (%), cari tipi «%», fason kaydı % — iş yalnız Personel ya da kayıtlı fason cariye verilir (müşteri / tedarikçi rolü yetmez)',
        v_cari.unvan, v_personel, v_cari.tip, case when v_fason.cari_id is null then 'yok' else 'pasif' end using errcode = 'M2206';
    end if;
    begin
      v_adet := (p ->> 'adet')::numeric;
    exception when others then v_adet := null;
    end;
    if v_adet is null or v_adet <= 0 then raise exception 'İş adedi sıfırdan büyük olmalı' using errcode = 'M2213'; end if;
    v_kaynak := nullif(p ->> 'tamir_kaynak_atama_id', '');
    v_telafi := nullif(p ->> 'telafi_islem_id', '');
    if v_telafi is not null and v_kaynak is not null then
      raise exception 'Telafi işi tamir değildir: telafi ve tamir kaynağı birlikte gönderilmez' using errcode = 'M2012';
    end if;
    select coalesce(adet, 0) into v_hedef from public.uretim where id = v_uretim;
    if v_kaynak is null and v_telafi is null then
      -- Normal iş (PLANLANAN kovası): adımın telafisiz, verilmiş (iptal edilmemiş) normal iş toplamı üretim adedini aşamaz. Üretim satırı
      -- kilitli (sıra garanti). Hurda bu kovayı AÇMAZ (hurda adedi verilen içinde kalır); yerine üretim yalnız telafi kovasından.
      select coalesce(sum(adet - iptal_adet), 0) into v_verilen from public.stk2_atama
        where adim_id = d.id and tur = 'normal' and durum <> 'iptal' and telafi_islem_id is null;
      if v_verilen + v_adet > v_hedef then
        raise exception '% adım % için iş adedi üretim adedini aşar: üretim %, verilmiş (iptal edilmemiş) %, bu iş %, verilebilecek kalan %. Kısmi teslim kalan işi serbest bırakmaz; kalan yalnız iş verme iptaliyle serbest kalır. Hurdanın yerine üretim kaynak hurdaya bağlı telafiyle verilir; tamir / yeniden işleme ayrı işle (tamir kaynağı seçilerek)',
          public.stk2_a3_uretim_ad(v_uretim), d.sira, trim_scale(v_hedef), trim_scale(v_verilen), trim_scale(v_adet),
          trim_scale(greatest(v_hedef - v_verilen, 0)) using errcode = 'M2217';
      end if;
    elsif v_telafi is not null then
      -- TELAFİ KOVASI (A3 12. tur — tek akış): geçerli telafi, bu üretimin; adım telafinin başlangıç adımı ile hurda adımı arasında; bu
      -- adımda bu telafiyle verilmiş (iptal edilmemiş) + bu iş ≤ adımın telafi kapasitesi (stk2_a3_telafi_kapasite: başlangıç adımında
      -- telafi adedi, sonraki adımda önceki adımın bu telafiyle sağlam teslimi). Telafi satırı kilitlenir (aynı telafiye iki eşzamanlı iş
      -- sıraya girer; telafinin geri alınması da bu satırı kilitler). Üretim satırı özel kilitli: önceki adımın teslimi arada değişemez.
      select t.* into tf from public.stk2_uretim_telafi t join public.stk2_uretim_islem e on e.id = t.islem_id
        where t.islem_id = v_telafi and not e.iptal for share of t;
      if not found or tf.uretim_id <> v_uretim then
        raise exception 'Telafi bulunamadı, geri alınmış ya da bu üretimin değil: % — telafi işi yalnız geçerli telafi kimliğiyle verilir', v_telafi
          using errcode = 'M2224';
      end if;
      v_tkap := public.stk2_a3_telafi_kapasite(v_telafi, d.id);
      if v_tkap is null then
        raise exception 'Telafi (%) adım % ile adım % arasındadır (başlangıç → hurda adımı); adım % telafiden iş alamaz — hurda adımından sonraki adımlar normal üretim sırasıyla (planlanan kapasiteden) verilir',
          v_telafi, (select sira from public.stk2_uretim_adim where id = tf.baslangic_adim_id), (select sira from public.stk2_uretim_adim where id = tf.adim_id),
          d.sira using errcode = 'M2224';
      end if;
      select coalesce(sum(adet - iptal_adet), 0) into v_verilen from public.stk2_atama
        where adim_id = d.id and tur = 'normal' and durum <> 'iptal' and telafi_islem_id = v_telafi;
      if v_verilen + v_adet > v_tkap then
        raise exception '% adım % için telafi işi telafi akışını aşar: telafi % adet (hurda %), bu adımın telafi kapasitesi % (%), bu adımda bu telafiyle verilmiş %, bu iş %, kalan % — aynı hurda için her adımda ayrı telafi hakkı doğmaz',
          public.stk2_a3_uretim_ad(v_uretim), d.sira, trim_scale(tf.adet), tf.hurda_islem_id, trim_scale(v_tkap),
          case when d.id = tf.baslangic_adim_id then 'başlangıç adımı: telafi adedi' else 'önceki adımda bu telafiyle sağlam teslim alınan' end,
          trim_scale(v_verilen), trim_scale(v_adet), trim_scale(greatest(v_tkap - v_verilen, 0)) using errcode = 'M2217';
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
    insert into public.stk2_atama (id, donem_id, uretim_id, adim_id, personel_id, usta_rol, telafi_islem_id, adet, tur, kaynak_atama_id)
      values (v_atama, v_donem, v_uretim, d.id, v_personel, v_rol, v_telafi, v_adet, case when v_kaynak is null then 'normal' else 'tamir' end, v_kaynak);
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
    perform public.stk2_a3_alanlar(s, v_i, array['ihtiyac_id', 'tur', 'girilen_miktar', 'birim_id', 'ana_miktar', 'katsayi', 'depo_id', 'hedef', 'geldi', 'atama_id',
      'neden_id', 'aciklama']);
    v_tur := coalesce(s ->> 'tur', case when p_izinli_tur = array['iade'] then 'iade' end);
    if v_tur is null or not (v_tur = any (p_izinli_tur)) then
      raise exception 'Satır %: tür % olmalı (gelen: %)', v_i, array_to_string(p_izinli_tur, ' / '), coalesce(s ->> 'tur', '(boş)') using errcode = 'M2012';
    end if;
    select * into i from public.stk2_ihtiyac where id = s ->> 'ihtiyac_id';
    if not found then raise exception 'Satır %: ihtiyaç bulunamadı: %', v_i, coalesce(s ->> 'ihtiyac_id', '(boş)') using errcode = 'M2100'; end if;
    -- A3 15. tur: fire satırı nedenini Tanımlar'dan KİMLİKLE taşır (FIRE türlü, etkin); açıklama serbest ve isteğe bağlı. Neden satırı
    -- PAYLAŞIMLI kilitlenir (denetim ile kaydın yazılması arasında pasifleşemez). Başka satır türünde neden / açıklama yazılmaz.
    if v_tur = 'fire' then
      if nullif(btrim(coalesce(s ->> 'neden_id', '')), '') is null then
        raise exception 'Satır %: fire nedeni zorunlu — Tanımlar''daki fire nedenlerinden kimlikle seçilir (%)', v_i, public.stk2_a2_ihtiyac_ad(i.id)
          using errcode = 'M2285';
      end if;
      perform 1 from public.stk2_neden where id = s ->> 'neden_id' and aktif and 'FIRE' = any (turler) for share;
      if not found then
        raise exception 'Satır %: fire nedeni geçerli değil (yok, pasif ya da fire nedeni değil): % — %', v_i,
          coalesce((select format('«%s» (%s)', ad, id) from public.stk2_neden where id = s ->> 'neden_id'), s ->> 'neden_id'), public.stk2_a2_ihtiyac_ad(i.id)
          using errcode = 'M2285';
      end if;
      if s ? 'aciklama' and jsonb_typeof(s -> 'aciklama') <> 'string' then
        raise exception 'Satır %: fire açıklaması metin olmalı', v_i using errcode = 'M2012';
      end if;
    elsif s ? 'neden_id' or s ? 'aciklama' then
      raise exception 'Satır %: neden / açıklama yalnız fire satırında yazılır', v_i using errcode = 'M2012';
    end if;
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
    select * into m from public.stk2_a2_miktar(s - 'ihtiyac_id' - 'tur' - 'depo_id' - 'hedef' - 'geldi' - 'atama_id' - 'neden_id' - 'aciklama',
      i.urun_id, 'uretim', v_i);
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

-- A3 15. tur: fire satırlarının neden kaydı (stk2_uretim_fire). Satırlar stk2_a3_usta_satirlari'ndan geçmiş olmalı (neden denetimi orada);
-- miktar aynı dönüşümle (stk2_a2_miktar) ana birime çevrilir. p_atama boşsa satırın atama_id'si (malzeme hesabını kapat).
create function public.stk2_a3_fire_yaz(p_satirlar jsonb, p_atama text, p_islem text, p_donem text, p_uretim text) returns void
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  s jsonb;
  v_i int := 0;
  i public.stk2_ihtiyac;
  m record;
begin
  for s in select value from jsonb_array_elements(p_satirlar) loop
    v_i := v_i + 1;
    continue when coalesce(s ->> 'tur', '') <> 'fire';
    select * into i from public.stk2_ihtiyac where id = s ->> 'ihtiyac_id';
    select * into m from public.stk2_a2_miktar(s - 'ihtiyac_id' - 'tur' - 'depo_id' - 'hedef' - 'geldi' - 'atama_id' - 'neden_id' - 'aciklama',
      i.urun_id, 'uretim', v_i);
    insert into public.stk2_uretim_fire (islem_id, donem_id, uretim_id, atama_id, ihtiyac_id, miktar, neden_id, aciklama)
      values (p_islem, p_donem, p_uretim, coalesce(nullif(s ->> 'atama_id', ''), p_atama), i.id, m.ana, s ->> 'neden_id',
        nullif(btrim(coalesce(s ->> 'aciklama', '')), ''));
  end loop;
end $$;

-- TESLİM AL — tek kullanıcı işlemi, birbirine bağlı fişler, tek veritabanı işlemi (biri reddedilirse hiçbiri kalmaz).
-- Yük: {istek, atama_id, adet (bu teslimde KABUL edilen iş adedi, ≥ 0), aciklama?,
--        satirlar?:[{ihtiyac_id, tur: tuketim | fire, girilen_miktar, birim_id?, ana_miktar?, katsayi?}]            → TÜK fişi
--        iade_geldi?: true  ("Malzeme fiziksel olarak geri geldi" — varsayılan YOK; yalnız açıkça true),
--        iade_satirlar?:[{ihtiyac_id, girilen_miktar, birim_id?, ana_miktar?, katsayi?, depo_id, hedef: ihtiyac | serbest}] → AYRI İAD fişi
--        mamul?:[{varyant_id, depo_id, girilen_miktar, birim_id?, ana_miktar?, katsayi?}],                         → MAM fişi
--        hurda_adet?, hurda_gerekce?, hurda_durum_id?, hurda_konum_depo_id?, hurda_aciklama?,                      → hurda kaydı + ilk
--                                                                                                                  akıbet hareketi
--        hurda_bedenler?:[{olcu_id, varyant_id?, adet}]  (A3 12. tur: hurdanın beden + MAMUL VARYANTI dağılımı → stk2_uretim_hurda_beden;
--                         telafi bu dağılıma bağlanır — stk2_a3_hurda_bedenleri),
--        bedenler?:[{olcu_id, adet}]}  (A3-R: işlenen = sağlam + hurda adedinin beden dağılımı; bedene özel reçete satırı olan adımda zorunlu)
--        tuketim_farklari?:[{ihtiyac_id, gerekce}]  (A3 14. tur: fiilî tüketimi sabit reçete önerisinden farklı olan ihtiyacın gerekçesi)
--   * A3-R (karar 3) + A3 14. tur: normal işte sabit reçete (stk2_uretim_recete_satir) işlenen adetle ihtiyaç başına tüketim ÖNERİR; fiilî
--     tüketim öneriden farklı olabilir, ancak o ihtiyaç için gerekçeyle (tuketim_farklari; gerekçesiz fark M2278). Az tüketimde kalan
--     ustada kalır; fazla tüketim fire sayılmaz; fire ayrı satır. Önerisi > 0 olan ihtiyaçta tüketim satırı hiç yoksa ret (unutulmuş satır),
--     "kullanılmadı" yalnız gerekçeyle. Öneri / fiilî / fire / gerekçe stk2_uretim_tuketim'e yazılır. Tüketim + fire + iade ustadakini
--     aşamaz (her azaltan usta satırında M2220). Canlı reçete okunmaz. Tamir işi bu denetimin dışında.
-- Kurallar (kullanıcı kararı, 12 Aralık):
--   * HURDA AKIBETİ (A3 11. tur): serbest metin YOK — Tanımlar'dan etkin durum kimliği (M2227), durum konum istiyorsa etkin depo kimliği,
--     istemiyorsa konum yazılmaz (M2228), açıklama isteğe bağlı. Bu teslimde ilk hurda hareketi olarak yazılır (stk2_hurda_hareket).
--   * HURDA sağlamdan ayrı: hurda_adet ≥ 0; > 0 ise gerekçe ve akıbet durumu zorunlu (M2223). Yalnız NORMAL işte (tamir işinin hurdası
--     kaynak adımın sağlam sayısını bozar; o yol tasarlanmadı — M2222). teslim + hurda + önceki teslim / hurda / iptal ≤ iş adedi. Hurda
--     mamul girişi YAZMAZ, stok / usta satırı YAZMAZ: hurdanın tükettiği hammadde ustada ya TÜK satırlarıyla (tüketim / fire) bu teslimde
--     ya da sonra İade / Aktar / Kapat ile sonuçlanır — iki kez düşmez. Hurdanın akıbet KONUMU bir depo kimliği olabilir, ama bu yalnız
--     yer bilgisidir: stk2_hareket / stk_bakiye yazılmaz, hurda o deponun satılabilir ya da serbest mamul stoğuna KARIŞMAZ. Hurda işin açık kalanını kapatır, adımın iş adedi kapasitesini
--     AÇMAZ (yerine üretim yalnız kaynak hurdaya bağlı telafiyle: stk2_uretim_telafi).
--   * İade satırları `satirlar` içinde YAZILMAZ (M2212). iade_satirlar yalnız iade_geldi = true ile kabul edilir (M2212); seçildiyse en az
--     bir satır ve açık miktar zorunlu (M2015). Seçilmezse malzeme ustada kalır. Bağımsız İade al (stk2_iade_al) ayrıca durur.
--   * Son adımın (en büyük sıra) NORMAL işinde adet > 0 ise mamul girişi ZORUNLU ve Σ ana miktar = adet (yalnız kabul edilen adet stoğa
--     girer); varyant kimlikle seçilir ve üretimin ürününe ait olmalı; depo açıkça seçilir (sunucu varsayılan depoyu kendiliğinden
--     kullanmaz). Başka adımda, tamir işinde ya da adet 0 iken mamul satırı ret (M2216). Renk / beden eşlemesi adla yapılmaz: varyantı
--     ekran kimlikle seçer, sunucu ürün + toplamı doğrular.
--   * Tamamlanma (üretim durumu) gerekli toplam karşılanınca oluşur (stk2_a3_durum_hesap); eski aşama / ilerleme aynı işlemde yazılır.
-- Hurda akıbeti girdisinin tek denetimi (Teslim Al'ın ilk hareketi ve stk2_hurda_akibet aynı kuraldan geçer). Durum ve depo satırları
-- PAYLAŞIMLI kilitlenir: denetim ile hareketin yazılması arasında durum pasifleşemez / konum kuralı değişemez.
create function public.stk2_a3_hurda_akibet_denetle(p_durum text, p_konum text) returns void
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  r public.stk2_hurda_durum;
  v_depo public.stk_depo;
begin
  if p_durum is null then
    raise exception 'Hurda akıbeti: durum (Stok (yeni model) › Üretim tanımları › Hurda durumları) kimlikle seçilir — kayıt yapılmadı' using errcode = 'M2223';
  end if;
  select * into r from public.stk2_hurda_durum where id = p_durum for share;
  if not found or not r.aktif then
    -- A3 12. tur (kullanıcı kuralı: durum tanımlama ekranı ve yetkisi olmadan kullanıcı çıkmazda bırakılmaz): ileti nereden ve hangi
    -- yetkiyle tanımlanacağını söyler.
    raise exception 'Hurda durumu yok ya da pasif: % — yalnız etkin durum seçilir (etkin durum: %). Durumlar Stok (yeni model) › Üretim tanımları › Hurda durumları''ndan tanımlanır / etkinleştirilir (yetki: Tanımlar düzenleme)',
      coalesce(r.ad || ' (' || p_durum || ')', p_durum),
      coalesce((select string_agg(format('«%s» (%s)', ad, id), ', ' order by sira, ad) from public.stk2_hurda_durum where aktif), 'tanımlı değil')
      using errcode = 'M2227';
  end if;
  if r.konum_gerekli then
    if p_konum is null then
      raise exception 'Hurda durumu «%» fiziksel konum ister: hurdanın bulunduğu depo kimlikle seçilir — kayıt yapılmadı', r.ad using errcode = 'M2228';
    end if;
    select * into v_depo from public.stk_depo where id = p_konum for share;
    if not found or not v_depo.aktif then
      raise exception 'Hurda konumu: depo yok ya da pasif: %', public.stk2_ad('depo', p_konum) using errcode = 'M2228';
    end if;
  elsif p_konum is not null then
    raise exception 'Hurda durumu «%» konum almaz (tesis dışı / yok edildi): konum yazılmaz', r.ad using errcode = 'M2228';
  end if;
end $$;

-- HURDANIN BEDEN / VARYANT DAĞILIMI (A3 12. tur). p_hb: yükteki hurda_bedenler [{olcu_id, varyant_id?, adet}] ya da null. p_dag: bu
-- teslimin işlenen (sağlam + hurda) beden dağılımı (stk2_a3r_teslim_denetle sonucu). Döner: [{olcu_id, varyant_id, adet}].
--   * telafi işinde hurda telafinin bedeni / varyantıdır (yük verilirse onunla aynı olmalı);
--   * tek bedenli emirde hurda_bedenler verilmezse o beden; çok bedenli emirde hurdanın bedeni AÇIKÇA girilir (tahmin edilmez) ve
--     işlenen dağılımı da (bedenler) bulunmalıdır; her bedenin hurdası o bedenin işleneninden büyük olamaz;
--   * varyant = mamul ürünün varyantı, beden (ölçü) kimliği aynı, emrin renk kimliği yazılıysa rengi aynı. Kendiliğinden seçim yalnız
--     kimlikli kapsamdan (ürün + ölçü + emrin renk kimliği; emir renksizse ürün + ölçü) KESİN tek aday çıkınca; emrin rengi yalnız adla
--     yazılıysa ya da birden çok aday varsa varyant kimlikle seçilir (mamul girişindeki gibi). Toplam = hurda adedi.
create function public.stk2_a3_hurda_bedenleri(a public.stk2_atama, p_hurda numeric, p_hb jsonb, p_dag jsonb) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  t public.stk2_uretim_telafi;
  k public.stk2_uretim_recete;
  u record;
  v_rid text;
  v_liste jsonb := '[]'::jsonb;
  v_son jsonb := '[]'::jsonb;
  e jsonb;
  v_i int := 0;
  v_n numeric;
  v_top numeric := 0;
  v_oid text;
  v_vid text;
  v_aday int;
  v_tek text;
  v_isl numeric;
begin
  if a.telafi_islem_id is not null then
    select * into t from public.stk2_uretim_telafi where islem_id = a.telafi_islem_id;
    if p_hb is not null and jsonb_typeof(p_hb) <> 'null' and (jsonb_typeof(p_hb) <> 'array' or jsonb_array_length(p_hb) <> 1
        or (p_hb -> 0 ->> 'olcu_id') is distinct from t.olcu_id or coalesce(p_hb -> 0 ->> 'varyant_id', t.varyant_id) <> t.varyant_id) then
      raise exception '% telafi işi: hurda yalnız telafinin bedeni / varyantıdır (%)', public.stk2_a3_atama_ad(a.id), public.stk2_ad('varyant', t.varyant_id)
        using errcode = 'M2279';
    end if;
    return jsonb_build_array(jsonb_build_object('olcu_id', t.olcu_id, 'varyant_id', t.varyant_id, 'adet', trim_scale(p_hurda)));
  end if;
  select * into k from public.stk2_uretim_recete where uretim_id = a.uretim_id and durum = 'gecerli';
  select x.urun_id, x.renk, coalesce(case when jsonb_typeof(x.ek) = 'object' then x.ek end, '{}'::jsonb) ek into u from public.uretim x where x.id = a.uretim_id;
  v_rid := nullif(btrim(coalesce(u.ek ->> 'renkId', '')), '');
  if p_hb is null or jsonb_typeof(p_hb) = 'null' then
    if jsonb_array_length(k.bedenler) <> 1 then
      raise exception '% hurda kaydı: emir çok bedenli — hurdanın bedeni (hurda_bedenler) açıkça girilir, tahmin edilmez. Kayıt yapılmadı',
        public.stk2_a3_atama_ad(a.id) using errcode = 'M2279';
    end if;
    v_liste := jsonb_build_array(jsonb_build_object('olcu_id', k.bedenler -> 0 ->> 'olcu_id', 'adet', p_hurda));
  elsif jsonb_typeof(p_hb) <> 'array' then
    raise exception 'hurda_bedenler dizi olmalı' using errcode = 'M2279';
  else
    v_liste := p_hb;
  end if;
  if jsonb_array_length(k.bedenler) <> 1 and jsonb_array_length(coalesce(p_dag, '[]'::jsonb)) = 0 then
    raise exception '% hurda kaydı: çok bedenli emirde teslimin işlenen beden dağılımı (bedenler) da zorunlu — hurdanın bedeni ona göre denetlenir',
      public.stk2_a3_atama_ad(a.id) using errcode = 'M2279';
  end if;
  for e in select value from jsonb_array_elements(v_liste) loop
    v_i := v_i + 1;
    perform public.stk2_a3_alanlar(e, v_i, array['olcu_id', 'varyant_id', 'adet']);
    v_n := public.stk2_a3r_sayi(e -> 'adet');
    v_oid := nullif(e ->> 'olcu_id', '');
    if v_n is null or v_n <= 0 then raise exception 'Hurda bedeni %: adet sıfırdan büyük olmalı', v_i using errcode = 'M2279'; end if;
    if not exists (select 1 from jsonb_array_elements(k.bedenler) q where q ->> 'olcu_id' is not distinct from v_oid) then
      raise exception 'Hurda bedeni %: % bu üretim emrinin bedenlerinde yok', v_i, public.stk2_a3_olcu_ad(v_oid) using errcode = 'M2279';
    end if;
    if exists (select 1 from jsonb_array_elements(v_son) q where q ->> 'olcu_id' is not distinct from v_oid) then
      raise exception 'Hurda bedeni %: aynı beden iki kez', v_i using errcode = 'M2279';
    end if;
    if jsonb_array_length(coalesce(p_dag, '[]'::jsonb)) > 0 then
      v_isl := coalesce((select sum((q ->> 'adet')::numeric) from jsonb_array_elements(p_dag) q where q ->> 'olcu_id' is not distinct from v_oid), 0);
      if v_n > v_isl then
        raise exception 'Hurda bedeni %: % bedeninde hurda (%) bu teslimin o bedendeki işleneninden (sağlam + hurda = %) büyük', v_i,
          public.stk2_a3_olcu_ad(v_oid), trim_scale(v_n), trim_scale(v_isl) using errcode = 'M2279';
      end if;
    end if;
    select count(*), min(v.id) into v_aday, v_tek from public.stk_varyant v
      where v.urun_id = u.urun_id and (v_oid is null or v.olcu_id = v_oid) and (v_rid is null or v.renk_id = v_rid);
    v_vid := nullif(e ->> 'varyant_id', '');
    if v_vid is null then
      -- A3 13. tur (kullanıcı): kendiliğinden seçim yalnız KİMLİKLİ kapsamdan kesin tek aday çıkınca. Emrin rengi yalnız ADLA yazılıysa
      -- (renk var, renk kimliği yok) kapsam kimlikli değildir — tek aday görünse de ad eşleşmesine dayanılmaz, varyant açıkça seçilir.
      if v_rid is null and nullif(btrim(coalesce(u.renk, '')), '') is not null then
        raise exception 'Hurda bedeni %: emrin rengi («%») kimliksiz — % için mamul varyantı kimlikle seçilir, adla eşlenmez. Kayıt yapılmadı',
          v_i, u.renk, public.stk2_a3_olcu_ad(v_oid) using errcode = 'M2279';
      end if;
      if v_aday <> 1 then
        raise exception 'Hurda bedeni %: % için mamul varyantı kimlikle seçilir (% aday) — hurda mamul varyantına bağlanır, tahmin edilmez',
          v_i, public.stk2_a3_olcu_ad(v_oid), v_aday using errcode = 'M2279';
      end if;
      v_vid := v_tek;
    elsif not exists (select 1 from public.stk_varyant v where v.id = v_vid and v.urun_id = u.urun_id and (v_oid is null or v.olcu_id = v_oid)
                      and (v_rid is null or v.renk_id = v_rid)) then
      raise exception 'Hurda bedeni %: varyant % bu üretimin mamulü / bedeni / rengi değil', v_i, public.stk2_ad('varyant', v_vid) using errcode = 'M2279';
    end if;
    v_son := v_son || jsonb_build_object('olcu_id', v_oid, 'varyant_id', v_vid, 'adet', trim_scale(v_n));
    v_top := v_top + v_n;
  end loop;
  if v_top <> p_hurda then
    raise exception 'Hurda beden dağılımının toplamı (%) hurda adedine (%) eşit olmalı', trim_scale(v_top), trim_scale(p_hurda) using errcode = 'M2279';
  end if;
  return v_son;
end $$;

create function public.stk2_teslim_al(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_h_durum text;
  v_h_konum text;
  v_h_aciklama text;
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
  v_bed_dag jsonb := '[]'::jsonb;
  v_hb jsonb := '[]'::jsonb;
  v_den jsonb;
  v_tuk jsonb := '[]'::jsonb;
begin
  v_onceki := public.stk2_a2_istek(p, 'teslim_al', array['atama_id', 'adet', 'aciklama', 'satirlar', 'iade_geldi', 'iade_satirlar', 'mamul',
    'hurda_adet', 'hurda_gerekce', 'hurda_durum_id', 'hurda_konum_depo_id', 'hurda_aciklama', 'bedenler', 'hurda_bedenler', 'tuketim_farklari']);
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
  v_h_durum := nullif(btrim(coalesce(p ->> 'hurda_durum_id', '')), '');
  v_h_konum := nullif(btrim(coalesce(p ->> 'hurda_konum_depo_id', '')), '');
  v_h_aciklama := nullif(btrim(coalesce(p ->> 'hurda_aciklama', '')), '');
  if v_hurda > 0 and (v_h_gerekce is null or v_h_durum is null) then
    raise exception 'Hurda kaydında gerekçe (neden bozuldu) ve akıbet durumu (Tanımlar''dan, kimlikle) zorunlu — kayıt yapılmadı' using errcode = 'M2223';
  end if;
  if v_hurda = 0 and (v_h_gerekce is not null or v_h_durum is not null or v_h_konum is not null or v_h_aciklama is not null
      or (p ? 'hurda_bedenler' and p -> 'hurda_bedenler' <> 'null'::jsonb)) then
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
  -- Akıbet tanımı kilit sırasında üretimden SONRA (istek → kapı → üretim → iş → tanım / depo).
  if v_hurda > 0 then perform public.stk2_a3_hurda_akibet_denetle(v_h_durum, v_h_konum); end if;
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
  -- A3-R (karar 3) + 14. tur: normal işte sabit reçete tüketimi ÖNERİR; fiilî tüketim öneriden farklıysa ihtiyaç başına gerekçe zorunlu
  -- (tuketim_farklari); fire ayrı satır. Beden dağılımı denetlenir. Tamir işi kapsam dışı (açık nokta).
  if a.tur = 'normal' then
    v_den := public.stk2_a3r_teslim_denetle(a, v_adet + v_hurda, p -> 'bedenler', p -> 'tuketim_farklari');
    v_bed_dag := v_den -> 'dag';
    v_tuk := v_den -> 'tuketim';
    if v_hurda > 0 then v_hb := public.stk2_a3_hurda_bedenleri(a, v_hurda, p -> 'hurda_bedenler', v_bed_dag); end if;
  else
    if p ? 'bedenler' and p -> 'bedenler' <> 'null'::jsonb then
      raise exception 'Tamir işinin tesliminde beden dağılımı yazılmaz — %', public.stk2_a3_atama_ad(a.id) using errcode = 'M2279';
    end if;
    if p ? 'tuketim_farklari' and p -> 'tuketim_farklari' <> 'null'::jsonb then
      raise exception 'Tamir işinin tesliminde tüketim farkı gerekçesi yazılmaz (sabit reçete önerisi tamire uygulanmaz) — %',
        public.stk2_a3_atama_ad(a.id) using errcode = 'M2278';
    end if;
  end if;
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
    insert into public.stk2_uretim_hurda (islem_id, donem_id, uretim_id, atama_id, adim_id, adet, gerekce)
      values (v_islem, v_donem, v_uretim, a.id, a.adim_id, v_hurda, v_h_gerekce);
    insert into public.stk2_hurda_hareket (donem_id, hurda_islem_id, islem_id, onceki_hareket_id, durum_id, konum_depo_id, aciklama)
      values (v_donem, v_islem, v_islem, null, v_h_durum, v_h_konum, v_h_aciklama);
    insert into public.stk2_uretim_hurda_beden (islem_id, donem_id, olcu_id, varyant_id, adet)
      select v_islem, v_donem, x ->> 'olcu_id', x ->> 'varyant_id', (x ->> 'adet')::numeric from jsonb_array_elements(v_hb) x;
  end if;
  perform public.stk2_a3_islem_fis(v_islem, v_donem, v_fisler);
  insert into public.stk2_uretim_teslim_beden (islem_id, donem_id, uretim_id, adim_id, olcu_id, adet)
    select v_islem, v_donem, v_uretim, a.adim_id, nullif(x ->> 'olcu_id', ''), (x ->> 'adet')::numeric from jsonb_array_elements(v_bed_dag) x;
  insert into public.stk2_uretim_tuketim (islem_id, donem_id, uretim_id, atama_id, adim_id, ihtiyac_id, oneri, tuketim, fire, gerekce)
    select v_islem, v_donem, v_uretim, a.id, a.adim_id, x ->> 'ihtiyac_id', (x ->> 'oneri')::numeric, (x ->> 'tuketim')::numeric,
      (x ->> 'fire')::numeric, x ->> 'gerekce' from jsonb_array_elements(v_tuk) x;
  perform public.stk2_a3_fire_yaz(v_satirlar, a.id, v_islem, v_donem, v_uretim);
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

-- İŞ VERME İPTALİ (kalanı iptal et): işin teslim alınmamış açık kalanı iptal edilir, adımın iş adedi sınırında serbest kalır. Teslim
-- alınan kısım ve ustadaki malzeme DEĞİŞMEZ (malzeme Teslim Al / İade al / Aktar / Kapat ile kapanır). Yük: {istek, atama_id, kalan_adet, gerekce, aciklama?}
-- A3 12. tur (kullanıcı kuralları):
--   * kalan_adet = ekranın GÖRDÜĞÜ kalan (iş − teslim − hurda − önceki iptal) ve ZORUNLUDUR. Üretim + adım + iş satırı kilit altındayken
--     sunucu kalanı yeniden hesaplar; farklıysa (arada teslim / hurda / başka iptal olmuş) istek BAYAT sayılır, reddedilir (M2266) — kullanıcı
--     görmediği bir miktarı iptal etmiş olmaz. Kısmi iptal yok: kalanın tamamı iptal edilir.
--   * gerekce zorunlu (boş / yalnız boşluk ret, M2266); işlem satırında saklanır (stk2_uretim_islem.gerekce).
--   * İptal ustadaki malzemeye DOKUNMAZ: usta bakiyesi, usta defteri ve kaynak bağları değişmez; malzeme ustada kalır ve ayrıca İade Al /
--     Aktar / Malzeme kapat ile çözülür (iptal kendiliğinden depoya döndürmez).
create function public.stk2_is_iptal(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_onceki jsonb;
  v_donem text;
  a public.stk2_atama;
  v_uretim text;
  v_kalan numeric;
  v_gorulen numeric;
  v_gerekce text;
  v_istek text;
  v_islem text;
  v_sonuc jsonb;
begin
  v_onceki := public.stk2_a2_istek(p, 'is_iptal', array['atama_id', 'kalan_adet', 'gerekce', 'aciklama']);
  if v_onceki is not null then return v_onceki; end if;
  v_donem := public.stk2_kapi();
  perform public.stk2_yetki(array['uretim'], 'malzeme_ver');
  v_gerekce := nullif(btrim(coalesce(p ->> 'gerekce', '')), '');
  if v_gerekce is null then
    raise exception 'İş verme iptali: gerekçe zorunlu — iptal yapılmadı' using errcode = 'M2266';
  end if;
  if jsonb_typeof(p -> 'kalan_adet') is distinct from 'number' then
    raise exception 'İş verme iptali: ekranda görülen kalan adet (kalan_adet) sayı olarak zorunlu — iptal yapılmadı' using errcode = 'M2266';
  end if;
  v_gorulen := (p ->> 'kalan_adet')::numeric;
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
  if v_gorulen <> v_kalan then
    raise exception 'İş verme iptali bayat: % için ekranda görülen kalan %, güncel kalan % (iş %, teslim %, hurda %, iptal edilmiş %) — liste yenilenmeli, iptal yapılmadı',
      public.stk2_a3_atama_ad(a.id), trim_scale(v_gorulen), trim_scale(v_kalan), trim_scale(a.adet), trim_scale(a.teslim_adet),
      trim_scale(a.hurda_adet), trim_scale(a.iptal_adet) using errcode = 'M2266';
  end if;
  v_istek := public.stk2_a2_istek_ac(p, 'is_iptal');
  perform set_config('stk2.yaz', '1', true);
  update public.stk2_atama set iptal_adet = iptal_adet + v_kalan, durum = 'kapandi', guncelleme = now() where id = a.id;
  insert into public.stk2_uretim_islem (donem_id, istek, tur, uretim_id, atama_id, adet, gerekce)
    values (v_donem, v_istek, 'is_iptal', v_uretim, a.id, v_kalan, v_gerekce) returning id into v_islem;
  perform public.stk2_a3_durum_yaz(v_uretim);
  v_sonuc := jsonb_build_object('islem_id', v_islem, 'uretim_id', v_uretim, 'iptal_adet', v_kalan, 'istek', v_istek);
  update public.stk2_istek set sonuc = v_sonuc where istek = v_istek;
  return v_sonuc;
end $$;

-- ÜRETİM SAYIMI — TEK TANIM (A3 12. tur; stk2_uretim_v ve stk2_uretim_eksikle_kapat aynı işlevi okur, ayrışamaz):
--   planlanan          = üretim adedi;
--   saglam             = son adımın normal (telafi işleri dahil) teslimi (= MAM ile stoğa giren);
--   hurda              = bütün adımların normal işlerinde kayıtlı hurda (telafi işinde çıkan hurda dahil — o da yeni bir hurdadır);
--   telafi             = geçerli telafilerin AÇILAN toplamı (kapasite kararı; üretim değil);
--   telafi_giren       = telafi işleriyle başlangıç adımında İŞLENEN (sağlam + hurda) — telafi birimlerinin üretime fiilen girdiği an;
--   telafi_tamamlanan  = telafi işleriyle telafinin HURDA ADIMINDA sağlam teslim alınan (hurdanın yerini almış birim);
--   telafi_bekleyen    = telafi − telafi_tamamlanan − telafi işlerinde çıkan hurda (açılmış ama henüz tamamlanmamış, bozulmamış);
--   eksik              = greatest(planlanan − sağlam, 0);
--   uretilmeyen        = greatest(eksik − greatest(plan_hurdası − telafi_tamamlanan, 0), 0). plan_hurdası = telafi İŞİ OLMAYAN normal
--                        işlerin hurdası (planlanan birimlerin bozulan kısmı; telafi işinde çıkan hurda aynı plan yuvasının ikinci kaybıdır,
--                        iki kez sayılmaz). Eksik tek bir AYRIŞTIRMA ile açıklanır:
--                            eksik = (plan hurdası − tamamlanan telafi) + üretilmeyen,
--                        ilk parça "yeri henüz doldurulmamış hurda"dır (bunun açılmış ama tamamlanmamış kısmı telafi_bekleyen'de AYRI
--                        görünür), ikinci parça hiç yapılmamış ya da normal akışta yolda kalan planlanan birimdir. Kullanıcı kuralı: açılmış
--                        telafi işi tamamlanmış telafiyle karıştırılmaz — yalnız TAMAMLANAN telafi hurdanın yerini almış sayılır; önceki
--                        adımdan başlamış ve henüz hurda adımına varmamış telafi birimi telafi_bekleyen'dedir, üretilmeyen'e İKİNCİ KEZ
--                        yazılmaz. Telafi yoksa önceki tanımla aynı (eksik − hurda).
create function public.stk2_a3_uretim_sayim(p_uretim text,
  out planlanan numeric, out saglam numeric, out hurda numeric, out telafi numeric, out telafi_giren numeric, out telafi_tamamlanan numeric,
  out telafi_bekleyen numeric, out son_adim_acik numeric, out eksik numeric, out uretilmeyen numeric)
language plpgsql stable security invoker set search_path = public, pg_temp as $$
declare
  v_son int;
  v_thurda numeric;
  v_hplan numeric;
begin
  select coalesce(x.adet, 0) into planlanan from public.uretim x where x.id = p_uretim;
  select max(d.sira) into v_son from public.stk2_uretim_adim d where d.uretim_id = p_uretim;
  select coalesce(sum(a.teslim_adet), 0), coalesce(sum(a.adet - a.teslim_adet - a.iptal_adet - a.hurda_adet), 0) into saglam, son_adim_acik
    from public.stk2_atama a join public.stk2_uretim_adim d on d.id = a.adim_id
    where d.uretim_id = p_uretim and a.tur = 'normal' and a.durum <> 'iptal' and d.sira = v_son;
  select coalesce(sum(a.hurda_adet), 0), coalesce(sum(a.hurda_adet) filter (where a.telafi_islem_id is null), 0) into hurda, v_hplan
    from public.stk2_atama a where a.uretim_id = p_uretim and a.tur = 'normal' and a.durum <> 'iptal';
  select coalesce(sum(t.adet), 0),
         coalesce(sum((select coalesce(sum(a.teslim_adet + a.hurda_adet), 0) from public.stk2_atama a
                        where a.telafi_islem_id = t.islem_id and a.adim_id = t.baslangic_adim_id and a.durum <> 'iptal')), 0),
         coalesce(sum((select coalesce(sum(a.teslim_adet), 0) from public.stk2_atama a
                        where a.telafi_islem_id = t.islem_id and a.adim_id = t.adim_id and a.durum <> 'iptal')), 0),
         coalesce(sum((select coalesce(sum(a.hurda_adet), 0) from public.stk2_atama a where a.telafi_islem_id = t.islem_id and a.durum <> 'iptal')), 0)
    into telafi, telafi_giren, telafi_tamamlanan, v_thurda
    from public.stk2_uretim_telafi t join public.stk2_uretim_islem e on e.id = t.islem_id
    where t.uretim_id = p_uretim and not e.iptal;
  telafi_bekleyen := greatest(telafi - telafi_tamamlanan - v_thurda, 0);
  eksik := greatest(planlanan - saglam, 0);
  uretilmeyen := greatest(eksik - greatest(v_hplan - telafi_tamamlanan, 0), 0);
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
-- telafi / telafi_tamamlanan / telafi_bekleyen ve üretilmeyen: stk2_a3_uretim_sayim (A3 12. tur — açılan telafi ile tamamlanan telafi
-- ayrı; eksik = (plan hurdası − tamamlanan telafi) + üretilmeyen). Ekran eksik_adet olarak bu üretilmeyen sayısını gönderir. Geri alma: stk2_uretim_geri_al (işlem birimi; aynı yetki).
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
  v_telafi numeric;
  v_uretilmeyen numeric;
  v_say record;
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
  select * into v_say from public.stk2_a3_uretim_sayim(v_uretim);
  v_hedef := v_say.planlanan; v_saglam := v_say.saglam; v_hurda := v_say.hurda; v_telafi := v_say.telafi; v_uretilmeyen := v_say.uretilmeyen;
  if v_hedef <= 0 or v_saglam >= v_hedef then
    raise exception '% için eksik yok (üretim %, sağlam %) — eksikle kapatılmaz', public.stk2_a3_uretim_ad(v_uretim), trim_scale(v_hedef), trim_scale(v_saglam)
      using errcode = 'M2262';
  end if;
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
  insert into public.stk2_uretim_kapanis (islem_id, donem_id, uretim_id, planlanan, saglam, hurda, telafi, telafi_tamamlanan, telafi_bekleyen, uretilmeyen, gerekce)
    values (v_islem, v_donem, v_uretim, v_hedef, v_saglam, v_hurda, v_telafi, v_say.telafi_tamamlanan, v_say.telafi_bekleyen, v_uretilmeyen, v_gerekce);
  perform public.stk2_a3_durum_yaz(v_uretim);
  v_sonuc := jsonb_build_object('islem_id', v_islem, 'uretim_id', v_uretim, 'istek', v_istek);
  update public.stk2_istek set sonuc = v_sonuc where istek = v_istek;
  return v_sonuc;
end $$;

-- ───────────────────────────── 4c. HURDA TELAFİSİ ─────────────────────────────
-- 226 §10.4-a (kullanıcı kuralı): hurda normal iş kapasitesini kendiliğinden açmaz; hurdanın yerine yeniden üretilecek miktar, KAYNAK HURDA
-- KAYDINA bağlı açık bir telafi işlemi ister. Bu işlev telafiyi açar; iş ayrıca İşi Ver'de `telafi_islem_id` ile verilir (o telafinin
-- kovasından düşer; planlanan kovasına dokunmaz).
-- Yük: {istek, hurda_islem_id (hurda kaydının kimliği = hurdayı yazan Teslim Al işlemi), baslangic_adim_id (telafinin başladığı adım:
--        hurda adımı ya da öncesi, kimlikle), olcu_id (hurdanın bedeni; hurda tek bedendeyse verilmeyebilir), adet, gerekce, aciklama?}
-- Kurallar (A3 12. tur): telafi kaynak hurdaya, mamul varyantına ve bedenine bağlıdır (stk2_uretim_hurda_beden); Σ bu hurdanın O
-- BEDENDEKİ geçerli telafileri + adet ≤ hurdanın o bedendeki adedi (M2225) — aynı hurda tekrar tekrar kapasite AÇMAZ; başlangıç adımı
-- aynı üretimin, sırası hurda adımından büyük olmayan bir adım (M2224); üretim eksikle kapanmış ya da tamamlanmışsa ret (M2262). Yetki: ayrı anahtar `uretim.hurda_telafi` (kapasite açan karar;
-- eksikle_kapat kalıbı — malzeme_ver / teslim_al bunu sağlamaz). Stok / tahsis / usta satırı YAZMAZ (malzeme telafi işine olağan İşi Ver
-- ile verilir; hurdanın tükettiği malzeme ikinci kez düşmez).
-- Kilit: istek → kapı → hurdanın işlemi (PAYLAŞIMLI; Teslim Al geri alması bu satırı özel kilitler) → üretim. Aynı hurdaya iki eşzamanlı
-- telafi üretim satırında sıraya girer; ikincisi birincinin sonucunu görür.
-- Geri alma: stk2_uretim_geri_al (aynı yetki). Engel: telafiyle verilmiş geçerli iş varsa (önce o iş geri alınır — M2259); kapanış
-- dururken M2258 (üretilmeyen sayısını değiştirir).
create function public.stk2_uretim_telafi(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_onceki jsonb;
  v_donem text;
  h public.stk2_uretim_hurda;
  hb public.stk2_uretim_hurda_beden;
  v_bas public.stk2_uretim_adim;
  v_adet numeric;
  v_gerekce text;
  v_onceki_top numeric;
  v_istek text;
  v_islem text;
  v_sonuc jsonb;
begin
  v_onceki := public.stk2_a2_istek(p, 'hurda_telafi', array['hurda_islem_id', 'baslangic_adim_id', 'olcu_id', 'adet', 'gerekce', 'aciklama']);
  if v_onceki is not null then return v_onceki; end if;
  v_donem := public.stk2_kapi();
  perform public.stk2_yetki(array['uretim'], 'hurda_telafi');
  v_gerekce := nullif(btrim(coalesce(p ->> 'gerekce', '')), '');
  if v_gerekce is null then raise exception 'Telafide gerekçe zorunlu — kayıt yapılmadı' using errcode = 'M2015'; end if;
  begin
    v_adet := (p ->> 'adet')::numeric;
  exception when others then v_adet := null;
  end;
  if v_adet is null or v_adet <= 0 then raise exception 'Telafi adedi sıfırdan büyük olmalı' using errcode = 'M2213'; end if;
  if nullif(p ->> 'baslangic_adim_id', '') is null then
    raise exception 'Telafinin başlayacağı adım kimlikle seçilir (baslangic_adim_id; hurda adımı ya da öncesi) — tahmin edilmez' using errcode = 'M2224';
  end if;
  perform 1 from public.stk2_uretim_islem where id = p ->> 'hurda_islem_id' for share;
  select * into h from public.stk2_uretim_hurda where islem_id = p ->> 'hurda_islem_id';
  if not found then
    raise exception 'Hurda kaydı bulunamadı: % — telafi yalnız kaynak hurda kaydının kimliğiyle açılır', coalesce(p ->> 'hurda_islem_id', '(boş)')
      using errcode = 'M2226';
  end if;
  perform public.stk2_a3_uretim_kilitle(h.uretim_id);
  if (select iptal from public.stk2_uretim_islem where id = h.islem_id) then
    raise exception 'Hurda kaydı (%) geri alınmış — geçersiz hurdaya telafi açılmaz', h.islem_id using errcode = 'M2226';
  end if;
  perform public.stk2_a3_uretim_acik_mi(h.uretim_id);
  if (select tamamlanma from public.stk2_uretim where uretim_id = h.uretim_id) is not null then
    raise exception '% tamamlanmış — telafi açılmaz', public.stk2_a3_uretim_ad(h.uretim_id) using errcode = 'M2262';
  end if;
  select * into v_bas from public.stk2_uretim_adim where id = p ->> 'baslangic_adim_id';
  if not found or v_bas.uretim_id <> h.uretim_id or v_bas.sira > (select sira from public.stk2_uretim_adim where id = h.adim_id) then
    raise exception 'Telafinin başlangıç adımı bu üretimin, hurda adımı (%) ya da önceki bir adımı olmalı: %', (select sira from public.stk2_uretim_adim where id = h.adim_id),
      coalesce(p ->> 'baslangic_adim_id', '(boş)') using errcode = 'M2224';
  end if;
  -- Beden: hurdanın beden satırlarından biri (tek satırsa verilmeyebilir); çok bedenli hurdada açıkça (tahmin edilmez).
  if p ? 'olcu_id' then
    select * into hb from public.stk2_uretim_hurda_beden where islem_id = h.islem_id and olcu_id is not distinct from nullif(p ->> 'olcu_id', '');
    if not found then
      raise exception '% hurdası (%) % bedeninde değil — telafi hurdanın bedenine bağlanır (başka bedenin hurdası bu bedene telafi açmaz)',
        public.stk2_a3_atama_ad(h.atama_id), h.islem_id,
        public.stk2_a3_olcu_ad(p ->> 'olcu_id')
        using errcode = 'M2224';
    end if;
  else
    if (select count(*) from public.stk2_uretim_hurda_beden where islem_id = h.islem_id) <> 1 then
      raise exception '% hurdası (%) birden çok bedende — telafinin bedeni (olcu_id) açıkça seçilir', public.stk2_a3_atama_ad(h.atama_id), h.islem_id
        using errcode = 'M2224';
    end if;
    select * into hb from public.stk2_uretim_hurda_beden where islem_id = h.islem_id;
  end if;
  select coalesce(sum(t.adet), 0) into v_onceki_top from public.stk2_uretim_telafi t join public.stk2_uretim_islem e on e.id = t.islem_id
    where t.hurda_islem_id = h.islem_id and t.olcu_id is not distinct from hb.olcu_id and not e.iptal;
  if v_onceki_top + v_adet > hb.adet then
    raise exception 'Telafi hurda adedini aşar: % hurdası % (% bedeni %), önce açılmış geçerli telafi %, bu telafi %, açılabilecek kalan % — aynı hurda ikinci kez kapasite açmaz',
      public.stk2_a3_atama_ad(h.atama_id), h.islem_id, public.stk2_a3_olcu_ad(hb.olcu_id), trim_scale(hb.adet), trim_scale(v_onceki_top), trim_scale(v_adet),
      trim_scale(greatest(hb.adet - v_onceki_top, 0)) using errcode = 'M2225';
  end if;
  v_istek := public.stk2_a2_istek_ac(p, 'hurda_telafi');
  insert into public.stk2_uretim_islem (donem_id, istek, tur, uretim_id, atama_id, adet)
    values (v_donem, v_istek, 'telafi', h.uretim_id, h.atama_id, v_adet) returning id into v_islem;
  insert into public.stk2_uretim_telafi (islem_id, donem_id, uretim_id, hurda_islem_id, adim_id, baslangic_adim_id, olcu_id, varyant_id, adet, gerekce)
    values (v_islem, v_donem, h.uretim_id, h.islem_id, h.adim_id, v_bas.id, hb.olcu_id, hb.varyant_id, v_adet, v_gerekce);
  v_sonuc := jsonb_build_object('islem_id', v_islem, 'telafi_islem_id', v_islem, 'hurda_islem_id', h.islem_id, 'uretim_id', h.uretim_id,
    'baslangic_adim_id', v_bas.id, 'olcu_id', hb.olcu_id, 'varyant_id', hb.varyant_id, 'adet', v_adet, 'istek', v_istek);
  update public.stk2_istek set sonuc = v_sonuc where istek = v_istek;
  return v_sonuc;
end $$;

-- ───────────────────────────── 4d. HURDA AKIBETİ (durum / konum hareketi) ─────────────────────────────
-- 226 §10.4-c: her durum / konum değişikliği EKLENEN hareket satırı; önceki satır değişmez. Hurda stok değildir: fiş, stok / tahsis / usta
-- satırı YOK (tüketilmiş malzeme ikinci kez düşmez). Eksikle kapanmış üretimde de yapılır (fiziksel izleme kapanıştan bağımsız).
-- Yük: {istek, hurda_islem_id, onceki_hareket_id (ekranın GÖRDÜĞÜ son hareket), durum_id, konum_depo_id?, aciklama?}
-- Kurallar: hurda geçerli (M2226); ekranın son hareketi sunucununkiyle aynı değilse ret (bayat ekran / araya başka hareket — M2229);
-- durum ya da konum değişmeli (M2229); durum etkin (M2227), konum durumun kuralına uygun (M2228). Yetki: `uretim.teslim_al` (hurdayı
-- yazan yetki; ayrı anahtar açılmadı — rapor 11. tur kararı bekler).
-- Kilit: istek → kapı → hurdanın işlemi (PAYLAŞIMLI) → hurda satırı (ÖZEL: aynı hurdanın hareketleri ve geri almaları sıraya girer) →
-- durum / depo. Geri alma: stk2_uretim_geri_al, yalnız SON geçerli hareket (sonraki geçerli hareket varsa M2252).
create function public.stk2_hurda_akibet(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_onceki jsonb;
  v_donem text;
  h public.stk2_uretim_hurda;
  s public.stk2_hurda_hareket;
  v_durum text;
  v_konum text;
  v_aciklama text;
  v_istek text;
  v_islem text;
  v_hareket text;
  v_sonuc jsonb;
begin
  v_onceki := public.stk2_a2_istek(p, 'hurda_akibet', array['hurda_islem_id', 'onceki_hareket_id', 'durum_id', 'konum_depo_id', 'aciklama']);
  if v_onceki is not null then return v_onceki; end if;
  v_donem := public.stk2_kapi();
  perform public.stk2_yetki(array['uretim'], 'teslim_al');
  v_durum := nullif(btrim(coalesce(p ->> 'durum_id', '')), '');
  v_konum := nullif(btrim(coalesce(p ->> 'konum_depo_id', '')), '');
  v_aciklama := nullif(btrim(coalesce(p ->> 'aciklama', '')), '');
  if not p ? 'onceki_hareket_id' then
    raise exception 'Akıbet hareketi ekranın gördüğü son hareketle onaylanır (onceki_hareket_id zorunlu)' using errcode = 'M2015';
  end if;
  perform 1 from public.stk2_uretim_islem where id = p ->> 'hurda_islem_id' for share;
  select * into h from public.stk2_uretim_hurda where islem_id = p ->> 'hurda_islem_id' for update;
  if not found or (select iptal from public.stk2_uretim_islem where id = h.islem_id) then
    raise exception 'Hurda kaydı yok ya da geri alınmış: %', coalesce(p ->> 'hurda_islem_id', '(boş)') using errcode = 'M2226';
  end if;
  select x.* into s from public.stk2_hurda_hareket x join public.stk2_uretim_islem e on e.id = x.islem_id
    where x.hurda_islem_id = h.islem_id and not e.iptal order by x.olusturma desc, x.id desc limit 1;
  if s.id is distinct from nullif(p ->> 'onceki_hareket_id', '') then
    raise exception 'Hurda akıbeti güncel değil: ekranın gördüğü son hareket %, sunucuda %, — arada başka hareket / geri alma olmuş; güncel durumla yeniden deneyin. Kayıt yapılmadı',
      coalesce(nullif(p ->> 'onceki_hareket_id', ''), 'yok'), coalesce(s.id, 'yok') using errcode = 'M2229';
  end if;
  if s.durum_id = v_durum and s.konum_depo_id is not distinct from v_konum then
    raise exception 'Hurda akıbetinde değişiklik yok (durum ve konum aynı) — hareket yazılmadı' using errcode = 'M2229';
  end if;
  perform public.stk2_a3_hurda_akibet_denetle(v_durum, v_konum);
  v_istek := public.stk2_a2_istek_ac(p, 'hurda_akibet');
  insert into public.stk2_uretim_islem (donem_id, istek, tur, uretim_id, atama_id, adet)
    values (v_donem, v_istek, 'hurda_akibet', h.uretim_id, h.atama_id, 0) returning id into v_islem;
  insert into public.stk2_hurda_hareket (donem_id, hurda_islem_id, islem_id, onceki_hareket_id, durum_id, konum_depo_id, aciklama)
    values (v_donem, h.islem_id, v_islem, s.id, v_durum, v_konum, v_aciklama) returning id into v_hareket;
  v_sonuc := jsonb_build_object('islem_id', v_islem, 'hareket_id', v_hareket, 'hurda_islem_id', h.islem_id, 'uretim_id', h.uretim_id, 'istek', v_istek);
  update public.stk2_istek set sonuc = v_sonuc where istek = v_istek;
  return v_sonuc;
end $$;

-- ───────────────────────────── 4e. HURDA DURUM TANIMI (Tanımlar) ─────────────────────────────
-- Yük: {istek, id? (boşsa yeni), ad, konum_gerekli, aktif?, sira?}. Yetki: tanımlar düzenleme (A3 13. tur; stok düzenleme tek başına yetmez). Dönem
-- kapısı YOK (tanım dönemsiz). Etkin durumlar arasında ad tekil (M2265). Her değişen alan geçmişe EKLENİR (eski / yeni, oturum kimliği,
-- sunucu zamanı); silme yok (pasif). Değişiklik yoksa ret (M2265). Kilit: istek → durum satırı.
create function public.stk2_hurda_durum_kaydet(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_onceki jsonb;
  r public.stk2_hurda_durum;
  v_id text;
  v_ad text;
  v_konum boolean;
  v_aktif boolean;
  v_sira int;
  v_istek text;
  v_sonuc jsonb;
  v_n int := 0;
begin
  v_onceki := public.stk2_a2_istek(p, 'hurda_durum', array['id', 'ad', 'konum_gerekli', 'aktif', 'sira']);
  if v_onceki is not null then return v_onceki; end if;
  -- A3 13. tur (kullanıcı): hurda durumlarını yönetmek Tanımlar düzenleme yetkisi ister; stok düzenleme tek başına yetmez.
  perform public.stk2_yetki(array['tanimlar'], 'duzenleme');
  v_id := nullif(btrim(coalesce(p ->> 'id', '')), '');
  v_ad := nullif(btrim(coalesce(p ->> 'ad', '')), '');
  if v_ad is null then raise exception 'Hurda durumu adı boş olamaz' using errcode = 'M2265'; end if;
  if jsonb_typeof(p -> 'konum_gerekli') is distinct from 'boolean' then
    raise exception 'Hurda durumu: "konum gerekir mi" açıkça seçilir (true / false)' using errcode = 'M2265';
  end if;
  v_konum := (p ->> 'konum_gerekli')::boolean;
  if p ? 'aktif' and jsonb_typeof(p -> 'aktif') <> 'boolean' then raise exception 'aktif true / false olmalı' using errcode = 'M2265'; end if;
  begin
    v_sira := coalesce((p ->> 'sira')::int, 0);
  exception when others then raise exception 'sira tam sayı olmalı' using errcode = 'M2265';
  end;
  if v_id is not null then
    select * into r from public.stk2_hurda_durum where id = v_id for update;
    if not found then raise exception 'Hurda durumu bulunamadı: %', v_id using errcode = 'M2265'; end if;
  end if;
  v_aktif := coalesce((p ->> 'aktif')::boolean, r.aktif, true);
  if v_aktif and exists (select 1 from public.stk2_hurda_durum x where x.aktif and lower(btrim(x.ad)) = lower(v_ad) and x.id is distinct from v_id) then
    raise exception 'Aynı adla etkin hurda durumu var: «%» — ad etkin durumlar arasında tekildir', v_ad using errcode = 'M2265';
  end if;
  v_istek := public.stk2_a2_istek_ac(p, 'hurda_durum');
  if v_id is null then
    insert into public.stk2_hurda_durum (ad, konum_gerekli, aktif, sira) values (v_ad, v_konum, v_aktif, v_sira) returning id into v_id;
    insert into public.stk2_hurda_durum_gecmis (durum_id, istek, alan, eski, yeni)
      values (v_id, v_istek, 'olusturma', null, jsonb_build_object('ad', v_ad, 'konum_gerekli', v_konum, 'aktif', v_aktif, 'sira', v_sira)::text);
    v_n := 1;
  else
    insert into public.stk2_hurda_durum_gecmis (durum_id, istek, alan, eski, yeni)
      select v_id, v_istek, x.alan, x.eski, x.yeni from (values
        ('ad', r.ad, v_ad), ('konum_gerekli', r.konum_gerekli::text, v_konum::text), ('aktif', r.aktif::text, v_aktif::text),
        ('sira', r.sira::text, v_sira::text)) x(alan, eski, yeni)
      where x.eski is distinct from x.yeni;
    get diagnostics v_n = row_count;
    if v_n = 0 then raise exception 'Hurda durumunda değişiklik yok: «%»', r.ad using errcode = 'M2265'; end if;
    update public.stk2_hurda_durum set ad = v_ad, konum_gerekli = v_konum, aktif = v_aktif, sira = v_sira, guncelleme = now() where id = v_id;
  end if;
  v_sonuc := jsonb_build_object('id', v_id, 'degisen', v_n, 'istek', v_istek);
  update public.stk2_istek set sonuc = v_sonuc where istek = v_istek;
  return v_sonuc;
end $$;

-- FASON USTA KAYDI (A3 12. tur; kullanıcı kuralı: fason rolü kimlikle tutulur, «Fasoncu» adının değişmesi iş alma hakkını değiştirmez,
-- mevcut etiket yalnız KONTROLLÜ İLK EŞLEME için kullanılır). Yetki: cari düzenleme (fason rolü carinin niteliğidir; üretim yetkisi
-- rol vermez). İki yol, ikisi de istek kimlikli (tekrar = aynı sonuç), satır kilidi altında, her değişiklik geçmişe yazılır:
--
-- stk2_usta_fason_ilk_esleme — Yük: {istek, cari_ids:[...]}
--   Kullanıcının TEK TEK seçtiği cariler; her biri BUGÜN «Fasoncu» etiketini taşımalı ve henüz fason kararı (satır) olmamalı. Biri bile
--   uymazsa hiçbiri yazılmaz (adlı ret). Etiket o anki değeriyle geçmişe kanıt olarak yazılır. Etiketin sonradan değişmesi kaydı
--   etkilemez; ilk eşleme bir daha aynı cari için çalışmaz (satır var). Seçilmeyen etiketli cari eşleme bekler: iş verilemez
--   (stk2_a3_fason_esleme_bekliyor), "fason değil" kararı stk2_usta_fason_kaydet ile verilir.
create function public.stk2_usta_fason_ilk_esleme(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_onceki jsonb;
  v_ids text[];
  v_id text;
  c record;
  v_istek text;
  v_sonuc jsonb;
begin
  v_onceki := public.stk2_a2_istek(p, 'usta_fason', array['cari_ids']);
  if v_onceki is not null then return v_onceki; end if;
  perform public.stk2_yetki(array['cari'], 'duzenleme');
  if jsonb_typeof(p -> 'cari_ids') is distinct from 'array' or jsonb_array_length(p -> 'cari_ids') = 0 then
    raise exception 'İlk eşleme: en az bir cari açıkça seçilir (cari_ids)' using errcode = 'M2268';
  end if;
  select array_agg(x order by x) into v_ids from (select distinct btrim(e) x from jsonb_array_elements_text(p -> 'cari_ids') e) q;
  if (select count(*) from jsonb_array_elements_text(p -> 'cari_ids')) <> cardinality(v_ids) or '' = any (v_ids) then
    raise exception 'İlk eşleme: cari listesi tekrar ya da boş kimlik içeriyor' using errcode = 'M2268';
  end if;
  -- Kilit sırası: cari kimliği sırasıyla (iki eşzamanlı eşleme kilitlenmez); fason satırı yoksa yarışan ikinci eşleme birincil anahtarda
  -- durur (aynı cariye iki satır yazılamaz).
  foreach v_id in array v_ids loop
    select id, unvan, kod, ek into c from public.cariler where id = v_id for share;
    if not found then raise exception 'İlk eşleme: cari bulunamadı (%)', v_id using errcode = 'M2268'; end if;
    if exists (select 1 from public.stk2_usta_fason where cari_id = v_id) then
      raise exception 'İlk eşleme: % (%) için fason kararı zaten verilmiş — değişiklik Fason ustalar listesinden elle yapılır', c.unvan,
        coalesce(c.kod::text, v_id) using errcode = 'M2268';
    end if;
    if coalesce(c.ek ->> 'altTip', '') <> 'Fasoncu' then
      raise exception 'İlk eşleme: % (%) bugün «Fasoncu» etiketini taşımıyor (etiket: %) — ilk eşleme yalnız bu etiketli carilere uygulanır',
        c.unvan, coalesce(c.kod::text, v_id), coalesce(c.ek ->> 'altTip', 'yok') using errcode = 'M2268';
    end if;
  end loop;
  v_istek := public.stk2_a2_istek_ac(p, 'usta_fason');
  perform set_config('stk2.yaz', '1', true);
  insert into public.stk2_usta_fason (cari_id, aktif, kaynak) select x, true, 'ilk_esleme' from unnest(v_ids) x;
  insert into public.stk2_usta_fason_gecmis (cari_id, istek, eski, yeni, kaynak, etiket)
    select c2.id, v_istek, null, true, 'ilk_esleme', c2.ek ->> 'altTip' from public.cariler c2 where c2.id = any (v_ids);
  v_sonuc := jsonb_build_object('eslenen', cardinality(v_ids), 'cari_ids', to_jsonb(v_ids), 'istek', v_istek);
  update public.stk2_istek set sonuc = v_sonuc where istek = v_istek;
  return v_sonuc;
end $$;

-- stk2_usta_fason_kaydet — Yük: {istek, cari_id, fason: true|false, onceki: null|true|false}
--   Elle ekle / çıkar / "fason değil" kararı. onceki = ekranın GÖRDÜĞÜ durum (null: kayıt yok) ve zorunludur: kilit altındaki gerçek
--   durumla aynı değilse BAYAT — reddedilir (M2267), ekran yenilenir. fason=true için cari etkin olmalı (pasif cariye iş hakkı açılmaz);
--   temel tip (Müşteri dahil) engel değildir, cari kartı değişmez (A3 13. tur). Rol değişikliği açık işleri etkilemez (iş verme anındaki rolle açıldılar); yeni iş verme yeni
--   rolü okur.
create function public.stk2_usta_fason_kaydet(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_onceki jsonb;
  v_id text;
  v_yeni boolean;
  v_gorulen boolean;
  c record;
  f public.stk2_usta_fason;
  v_istek text;
  v_sonuc jsonb;
begin
  v_onceki := public.stk2_a2_istek(p, 'usta_fason', array['cari_id', 'fason', 'onceki']);
  if v_onceki is not null then return v_onceki; end if;
  perform public.stk2_yetki(array['cari'], 'duzenleme');
  v_id := nullif(btrim(coalesce(p ->> 'cari_id', '')), '');
  if v_id is null then raise exception 'Fason kaydı: cari seçilmedi' using errcode = 'M2268'; end if;
  if jsonb_typeof(p -> 'fason') is distinct from 'boolean' then
    raise exception 'Fason kaydı: "fason mu" açıkça seçilir (true / false)' using errcode = 'M2268';
  end if;
  if not (p ? 'onceki') or jsonb_typeof(p -> 'onceki') not in ('boolean', 'null') then
    raise exception 'Fason kaydı: ekranın gördüğü önceki durum (onceki: null / true / false) zorunlu' using errcode = 'M2268';
  end if;
  v_yeni := (p ->> 'fason')::boolean;
  v_gorulen := case when jsonb_typeof(p -> 'onceki') = 'boolean' then (p ->> 'onceki')::boolean end;
  select id, unvan, kod, tip, ek, coalesce(pasif, false) as pasif into c from public.cariler where id = v_id for share;
  if not found then raise exception 'Fason kaydı: cari bulunamadı (%)', v_id using errcode = 'M2268'; end if;
  select * into f from public.stk2_usta_fason where cari_id = v_id for update;
  if (case when found then f.aktif end) is distinct from v_gorulen then
    raise exception 'Fason kaydı bayat: % (%) için ekranın gördüğü durum «%», güncel durum «%» — liste yenilenmeli, kayıt yapılmadı',
      c.unvan, coalesce(c.kod::text, v_id), coalesce(v_gorulen::text, 'kayıt yok'),
      coalesce(case when f.cari_id is not null then f.aktif::text end, 'kayıt yok') using errcode = 'M2267';
  end if;
  if f.cari_id is not null and f.aktif = v_yeni then
    raise exception 'Fason kaydında değişiklik yok: % (%)', c.unvan, coalesce(c.kod::text, v_id) using errcode = 'M2268';
  end if;
  if v_yeni and c.pasif then
    raise exception 'Fason kaydı: % (%) pasif cari — fason yapılmaz', c.unvan, coalesce(c.kod::text, v_id) using errcode = 'M2268';
  end if;
  -- A3 13. tur (kullanıcı): temel tip (Müşteri dahil) tek başına engel DEĞİL — açıkça verilen fason rolü esastır. Cari kaydına (tip, ek)
  -- dokunulmaz: carinin müşteri rolü olduğu gibi korunur, fason rolü yalnız bu kimlikli kayıtta tutulur.
  v_istek := public.stk2_a2_istek_ac(p, 'usta_fason');
  perform set_config('stk2.yaz', '1', true);
  if f.cari_id is null then
    insert into public.stk2_usta_fason (cari_id, aktif, kaynak) values (v_id, v_yeni, 'elle');
  else
    update public.stk2_usta_fason set aktif = v_yeni, kaynak = 'elle', guncelleme = now() where cari_id = v_id;
  end if;
  insert into public.stk2_usta_fason_gecmis (cari_id, istek, eski, yeni, kaynak, etiket)
    values (v_id, v_istek, case when f.cari_id is not null then f.aktif end, v_yeni, 'elle', c.ek ->> 'altTip');
  v_sonuc := jsonb_build_object('cari_id', v_id, 'fason', v_yeni, 'istek', v_istek);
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
  perform public.stk2_a3_fire_yaz(v_satirlar, null, v_islem, v_donem, v_uretim);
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
    -- Kova (A3 11. tur): telafisiz normal iş planlanan kovasına, telafi işi kendi telafisinin (aynı adım) kovasına sayılır.
    if a.tur = 'normal' and a.telafi_islem_id is null then
      select coalesce(u.adet, 0) into v_hedef from public.uretim u where u.id = e.uretim_id;
      select coalesce(sum(t.adet - t.iptal_adet), 0) into v_top from public.stk2_atama t where t.adim_id = a.adim_id and t.tur = 'normal' and t.durum <> 'iptal'
        and t.telafi_islem_id is null;
    elsif a.tur = 'normal' then
      -- A3 12. tur: telafi işinin sınırı telafinin BU ADIMDAKİ akış kapasitesidir (başlangıç adımında telafi adedi, sonrakilerde önceki
      -- adımda bu telafiyle sağlam teslim alınan) — iş verme ile aynı ölçü.
      v_hedef := coalesce(public.stk2_a3_telafi_kapasite(a.telafi_islem_id, a.adim_id), 0);
      select coalesce(sum(t.adet - t.iptal_adet), 0) into v_top from public.stk2_atama t where t.adim_id = a.adim_id and t.tur = 'normal' and t.durum <> 'iptal'
        and t.telafi_islem_id = a.telafi_islem_id;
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
          and ((a.tur = 'normal' and t.adim_id = a.adim_id and t.tur = 'normal' and t.telafi_islem_id is not distinct from a.telafi_islem_id)
               or (a.tur = 'tamir' and t.kaynak_atama_id = a.kaynak_atama_id))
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
          return query select 7, 'M2257'::text, coalesce((select f2.no from public.stk2_uretim_islem_fis x2 join public.stk2_fis f2 on f2.id = x2.fis_id
                where x2.islem_id = k.id and f2.tur = 'MAM' order by x2.sira limit 1), f.no, k.id), -- belge: teslimin MAM fişi (ilk fiş TÜK olabilir)
              format('geri alınırsa tamirdeki adet (%s) stoğa girmemiş adedi (%s) aşar — stoğa giren son adım teslimi (%s) önce geri alınır',
                trim_scale(v_Ak + v_dA), trim_scale(greatest(v_Tk + v_dT - v_Ts, 0)), k.id)
            from public.stk2_uretim_islem k join public.stk2_atama t on t.id = k.atama_id join public.stk2_uretim_adim d on d.id = t.adim_id
            left join public.stk2_fis f on f.id = k.fis_id
            where k.tur = 'teslim_al' and not k.iptal and k.adet > 0 and t.tur = 'normal' and k.uretim_id = e.uretim_id and k.id <> e.id
              and d.sira = (select max(d2.sira) from public.stk2_uretim_adim d2 where d2.uretim_id = e.uretim_id)
            order by k.olusturma desc, k.id;
          get diagnostics v_n = row_count;
          if v_n = 0 then
            return query select 7, 'M2257'::text, coalesce((select f2.no from public.stk2_uretim_islem_fis x2 join public.stk2_fis f2 on f2.id = x2.fis_id
                where x2.islem_id = k.id and f2.tur = 'MAM' order by x2.sira limit 1), f.no, k.id), -- belge: teslimin MAM fişi (ilk fiş TÜK olabilir)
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
  -- HURDA TELAFİSİ / AKIBETİ (A3 11. tur): telafiyle verilmiş geçerli iş dururken telafi geri alınmaz; geçerli telafisi olan hurdayı
  -- taşıyan Teslim Al geri alınmaz (önce telafi); sonraki geçerli akıbet hareketi dururken hurda (Teslim Al) ya da önceki hareket geri
  -- alınmaz (önce sonraki hareket — hareket zinciri bozulmasın).
  if e.tur = 'telafi' then
    return query select 7, 'M2259'::text, coalesce(f.no, k.id), format('bu telafiyle verilmiş iş var (%s, iş %s) — önce o iş geri alınır', k.id, t.id)
      from public.stk2_atama t join public.stk2_uretim_islem k on k.atama_id = t.id and k.tur = 'is_ver' and k.atama_yeni and not k.iptal
      left join public.stk2_fis f on f.id = k.fis_id
      where t.telafi_islem_id = e.id and t.durum <> 'iptal' order by k.olusturma, k.id;
  end if;
  -- Telafi akışı (A3 12. tur): telafi işinin sağlam teslimi, aynı telafinin SONRAKİ adımdaki kapasitesidir. Geri alınırsa sonraki adımda
  -- bu telafiyle verilmiş açık iş kapasiteyi aşacaksa engel — önce sonraki adımın telafi işi geri alınır / kalanı iptal edilir.
  if e.tur = 'teslim_al' and e.adet > 0 and a.tur = 'normal' and a.telafi_islem_id is not null then
    declare
      v_sonraki text;
      v_kap numeric;
      v_acik numeric;
    begin
      select d2.id into v_sonraki from public.stk2_uretim_adim d1 join public.stk2_uretim_adim d2 on d2.uretim_id = d1.uretim_id and d2.sira > d1.sira
        where d1.id = a.adim_id order by d2.sira limit 1;
      v_kap := public.stk2_a3_telafi_kapasite(a.telafi_islem_id, v_sonraki);
      if v_sonraki is not null and v_kap is not null then
        select coalesce(sum(t.adet - t.iptal_adet), 0) into v_acik from public.stk2_atama t
          where t.adim_id = v_sonraki and t.tur = 'normal' and t.durum <> 'iptal' and t.telafi_islem_id = a.telafi_islem_id;
        if v_acik > v_kap - e.adet then
          return query select 7, 'M2259'::text, coalesce(f.no, k.id),
              format('bu telafi teslimi sonraki adımdaki telafi işinin dayanağı (sonraki adım kapasitesi %s → %s, verilmiş %s; iş %s) — önce o iş geri alınır / kalanı iptal edilir',
                trim_scale(v_kap), trim_scale(v_kap - e.adet), trim_scale(v_acik), t.id)
            from public.stk2_atama t join public.stk2_uretim_islem k on k.atama_id = t.id and k.tur = 'is_ver' and k.atama_yeni and not k.iptal
            left join public.stk2_fis f on f.id = k.fis_id
            where t.adim_id = v_sonraki and t.telafi_islem_id = a.telafi_islem_id and t.durum <> 'iptal' order by k.olusturma desc, k.id;
        end if;
      end if;
    end;
  end if;
  if e.tur = 'teslim_al' and exists (select 1 from public.stk2_uretim_hurda h where h.islem_id = e.id) then
    return query select 7, 'M2259'::text, k.id, format('bu teslimin hurdasına bağlı geçerli telafi var (%s, %s adet) — önce telafi geri alınır', k.id, trim_scale(tf.adet))
      from public.stk2_uretim_telafi tf join public.stk2_uretim_islem k on k.id = tf.islem_id
      where tf.hurda_islem_id = e.id and not k.iptal order by k.olusturma, k.id;
    return query select 7, 'M2252'::text, k.id, format('hurdanın sonraki akıbet hareketi var (%s) — önce o hareket geri alınır', k.id)
      from public.stk2_hurda_hareket hx join public.stk2_uretim_islem k on k.id = hx.islem_id
      where hx.hurda_islem_id = e.id and hx.islem_id <> e.id and not k.iptal order by k.olusturma desc, k.id;
  end if;
  if e.tur = 'hurda_akibet' then
    return query select 7, 'M2252'::text, k.id, format('hurdanın sonraki akıbet hareketi var (%s) — önce o hareket geri alınır', k.id)
      from public.stk2_hurda_hareket hb join public.stk2_hurda_hareket hx on hx.hurda_islem_id = hb.hurda_islem_id and hx.id <> hb.id
        and (hx.olusturma, hx.id) > (hb.olusturma, hb.id)
      join public.stk2_uretim_islem k on k.id = hx.islem_id
      where hb.islem_id = e.id and not k.iptal order by k.olusturma desc, k.id;
  end if;
  -- Eksikle kapanmış üretimde üretim sayısını değiştiren geri alma (başlatma, İşi Ver, Teslim Al, iş verme iptali) kapanışın kaydettiği
  -- sayıları bayatlatır: önce kapanış geri alınır. Malzeme işlemleri (İade al, Aktar, Kapat, var olan işe ek malzeme, yalnız satırlı
  -- Teslim Al) kapanıştan bağımsızdır, engel yok.
  if e.tur in ('baslat', 'is_iptal', 'telafi') or (e.tur = 'is_ver' and e.atama_yeni)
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
    when 'eksikle_kapat' then 'eksikle_kapat' when 'telafi' then 'hurda_telafi' when 'hurda_akibet' then 'teslim_al' else 'malzeme_ver' end);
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
  -- Hurda satırı (Teslim Al / akıbet hareketi geri alması): stk2_hurda_akibet ile aynı satır kilidi — yeni hareket ile geri alma sıraya girer,
  -- hareket zinciri engel hesabı kilit altında okunur.
  perform 1 from public.stk2_uretim_hurda
    where islem_id = case when e.tur = 'hurda_akibet' then (select hx.hurda_islem_id from public.stk2_hurda_hareket hx where hx.islem_id = e.id) else e.id end
    for update;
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
  -- A3-R: başlatma geri alınınca sabit reçete kopyası SİLİNMEZ; işaretlenir (izlenebilir geçmiş).
  if e.tur = 'baslat' then
    perform set_config('stk2.yaz', '1', true);
    update public.stk2_uretim_recete set durum = 'geri_alindi', geri_alma_zamani = now(), geri_istek = v_istek where uretim_id = e.uretim_id and durum = 'gecerli';
  end if;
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
      foreach i in array array['uretim_baslat', 'malzeme_ver', 'teslim_al', 'eksikle_kapat', 'recete_dogrula'] loop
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
                    'islem_id', 'uretim_id', 'fisler', 'urun_id', 'dogrulama_id');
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
  select a.id as atama_id, a.uretim_id, a.adim_id, d.sira as adim_sira, d.proses_id, a.personel_id, a.usta_rol, a.tur, a.kaynak_atama_id,
    a.telafi_islem_id, a.adet,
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
    -- A3 12. tur: sayılar TEK TANIMDAN (stk2_a3_uretim_sayim; eksikle kapatma da onu okur). telafi = açılan; telafi_tamamlanan /
    -- telafi_bekleyen ayrı; üretilmeyen = eksik − max(plan hurdası − tamamlanan telafi, 0) (açılmış telafi tamamlanmış sayılmaz).
    z.planlanan, z.saglam, z.hurda, z.telafi, z.telafi_giren, z.telafi_tamamlanan, z.telafi_bekleyen, z.son_adim_acik, z.eksik, z.uretilmeyen
  from public.stk2_uretim u join public.uretim x on x.id = u.uretim_id
  cross join lateral public.stk2_a3_uretim_sayim(u.uretim_id) z;

-- Adım: verilen (normal, iptal edilmemiş, iptal edilen kalan düşülmüş) / teslim alınan / verilebilecek kalan / açık tamir + iki ayrı durum.
create view public.stk2_uretim_adim_v as
  select d.id as adim_id, d.uretim_id, d.sira, d.proses_id, x.adet as uretim_adedi,
    d.ara_proses_id is not null as ara_proses,
    -- Malzemesiz adım (A3-R2): sabit kopyada satırı yok → tüketimsiz teslim edilir; neden stk2_uretim_recete.hesap içinde.
    -- A3-E3 netleştirmesi: malzemesiz SABİT HESAPTAN okunur (açık tanım: hammaddesiz / işaretli ara proses / kullanılmaz / kapsam); satır
    -- yokluğundan çıkarılmaz. Sabit kopyası olmayan (reçeteden başlatılmamış) eski kayıtta satır yokluğu.
    coalesce((select (a ->> 'malzemesiz')::boolean from jsonb_array_elements(rr.hesap -> 'adimlar') a where (a ->> 'sira')::int = d.sira limit 1),
      not exists (select 1 from public.stk2_uretim_recete_satir t where t.adim_id = d.id)) as malzemesiz,
    (select a ->> 'malzemesiz_neden' from jsonb_array_elements(rr.hesap -> 'adimlar') a where (a ->> 'sira')::int = d.sira limit 1) as malzemesiz_neden,
    -- verilen = bütün normal işler (planlanan + telafi kovası); verilebilir = PLANLANAN kovasının kalanı (telafisiz işler); telafi_kapasite =
    -- bu adımdaki telafi akışı (A3 12. tur: her geçerli telafi için stk2_a3_telafi_kapasite — başlangıç adımında telafi adedi, sonraki
    -- adımda önceki adımın bu telafiyle sağlam teslimi); telafi_verilebilir = kapasite − bu adımda telafiyle verilen.
    coalesce(n.verilen, 0) as verilen, coalesce(n.teslim, 0) as teslim_alinan, greatest(coalesce(x.adet, 0) - coalesce(n.plan_verilen, 0), 0) as verilebilir,
    coalesce(tk.kapasite, 0) as telafi_kapasite, coalesce(tk.kapasite, 0) - coalesce(n.telafi_verilen, 0) as telafi_verilebilir,
    coalesce(t.acik, 0) as acik_tamir, d.tamamlanma, d.malzeme_hesabi,
    -- Ayrı sayılar: teslim_alinan = SAĞLAM; hurda = yapıldı ve bozuldu (kapasite açmaz: verilen içinde kalır); iptal_edilen = iş verme
    -- iptaliyle kapanan kalan (hurda DEĞİL, üretilmiş de değil; kapasite açar); acik_kalan = ustada süren; eksik = üretim adedi − sağlam.
    coalesce(n.hurda, 0) as hurda, coalesce(n.iptal, 0) as iptal_edilen, coalesce(n.acik, 0) as acik_kalan,
    greatest(coalesce(x.adet, 0) - coalesce(n.teslim, 0), 0) as eksik
  from public.stk2_uretim_adim d join public.uretim x on x.id = d.uretim_id
  left join public.stk2_uretim_recete rr on rr.uretim_id = d.uretim_id
  left join (select adim_id, sum(adet - iptal_adet) verilen, sum(teslim_adet) teslim, sum(hurda_adet) hurda, sum(iptal_adet) iptal,
               sum(adet - teslim_adet - iptal_adet - hurda_adet) acik,
               sum(adet - iptal_adet) filter (where telafi_islem_id is null) plan_verilen,
               sum(adet - iptal_adet) filter (where telafi_islem_id is not null) telafi_verilen
             from public.stk2_atama where tur = 'normal' and durum <> 'iptal'
             group by 1) n on n.adim_id = d.id
  left join lateral (select sum(public.stk2_a3_telafi_kapasite(t.islem_id, d.id)) kapasite from public.stk2_uretim_telafi t
                     join public.stk2_uretim_islem e on e.id = t.islem_id
                     where t.uretim_id = d.uretim_id and not e.iptal) tk on true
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

-- USTA ADAYLARI (A3 11-12. tur): İşi Ver ekranının usta listesi sunucu kuralının AYNISI (stk2_usta_rol + eşleme bekleyen koruması);
-- yalnız etkin cari. Fason rolü kimlikli kayıttan (stk2_usta_fason). Kimlik + ünvan + rol; cari kartının başka alanı (iletişim, bakiye,
-- ücret) YOK.
create view public.stk2_usta_aday_v as
  select c.id, c.unvan, public.stk2_usta_rol(c.tip, coalesce(f.aktif, false)) as rol
  from public.cariler c left join public.stk2_usta_fason f on f.cari_id = c.id
  where not coalesce(c.pasif, false) and public.stk2_usta_rol(c.tip, coalesce(f.aktif, false)) is not null
    and not public.stk2_a3_fason_esleme_bekliyor(c.ek, f.cari_id is not null);

-- FASON USTALAR (Üretim tanımları ekranı): bütün cariler (Müşteri dahil — A3 13. tur: temel tip fason rolüne engel değil; pasifler dahil,
-- gösterim için) + kimlikli fason kaydı +
-- eşleme bekleyen işareti (kartında bugün «Fasoncu» etiketi olan, kaydı hiç olmayan — kontrollü ilk eşlemenin adayı). etiket = cari tipi
-- etiketi (yalnız GÖSTERİM ve ilk eşleme adayı; karar vermez). Kişisel / mali alan YOK.
create view public.stk2_usta_fason_v as
  select c.id as cari_id, c.unvan, c.tip, nullif(c.ek ->> 'altTip', '') as etiket, coalesce(c.pasif, false) as cari_pasif,
    f.aktif as fason, f.kaynak, f.guncelleme,
    public.stk2_a3_fason_esleme_bekliyor(c.ek, f.cari_id is not null) as esleme_bekliyor,
    public.stk2_usta_rol(c.tip, coalesce(f.aktif, false)) as rol
  from public.cariler c left join public.stk2_usta_fason f on f.cari_id = c.id;
create view public.stk2_usta_fason_gecmis_v as
  select g.id, g.cari_id, g.eski, g.yeni, g.kaynak, g.etiket, g.olusturma from public.stk2_usta_fason_gecmis g;

-- HURDA (A3 11. tur): hurda kaydı + güncel akıbet (son geçerli hareket) + telafi edilen / kalan. Kişi kimliği / adı YOK.
create view public.stk2_hurda_v as
  select h.islem_id as hurda_islem_id, h.uretim_id, h.atama_id, h.adim_id, d.sira as adim_sira, h.adet, h.gerekce, h.olusturma,
    not e.iptal as gecerli,
    s.id as son_hareket_id, s.durum_id, hd.ad as durum_ad, hd.aktif as durum_aktif, s.konum_depo_id, dp.ad as konum_ad, s.aciklama as son_aciklama,
    s.olusturma as son_hareket_zamani,
    (select count(*) from public.stk2_hurda_hareket x join public.stk2_uretim_islem k on k.id = x.islem_id where x.hurda_islem_id = h.islem_id and not k.iptal)
      as hareket_sayisi,
    coalesce(tt.telafi, 0) as telafi_edilen, h.adet - coalesce(tt.telafi, 0) as telafi_kalan
  from public.stk2_uretim_hurda h
  join public.stk2_uretim_islem e on e.id = h.islem_id
  join public.stk2_uretim_adim d on d.id = h.adim_id
  left join lateral (select x.* from public.stk2_hurda_hareket x join public.stk2_uretim_islem k on k.id = x.islem_id
                     where x.hurda_islem_id = h.islem_id and not k.iptal order by x.olusturma desc, x.id desc limit 1) s on true
  left join public.stk2_hurda_durum hd on hd.id = s.durum_id
  left join public.stk_depo dp on dp.id = s.konum_depo_id
  left join lateral (select sum(t.adet) telafi from public.stk2_uretim_telafi t join public.stk2_uretim_islem k on k.id = t.islem_id
                     where t.hurda_islem_id = h.islem_id and not k.iptal) tt on true;

-- HURDA HAREKETLERİ (akıbet izi; eklenen satırlar). Geçerlilik = yazan işlemin ve hurdanın geçerliliği. Oturum kimliği (olusturan)
-- GÖSTERİLMEZ. Durum adı güncel tanım adıdır (ad değişikliği stk2_hurda_durum_gecmis'te).
create view public.stk2_hurda_hareket_v as
  select x.id as hareket_id, x.hurda_islem_id, h.uretim_id, x.islem_id, k.tur as islem_tur, x.onceki_hareket_id, x.durum_id, hd.ad as durum_ad,
    x.konum_depo_id, dp.ad as konum_ad, x.aciklama, x.olusturma, not k.iptal and not he.iptal as gecerli
  from public.stk2_hurda_hareket x
  join public.stk2_uretim_hurda h on h.islem_id = x.hurda_islem_id
  join public.stk2_uretim_islem k on k.id = x.islem_id
  join public.stk2_uretim_islem he on he.id = x.hurda_islem_id
  left join public.stk2_hurda_durum hd on hd.id = x.durum_id
  left join public.stk_depo dp on dp.id = x.konum_depo_id;

-- TELAFİLER: kaynak hurda, adet, bu telafiyle verilen (adım adım değil toplam), geçerlilik. Kişi kimliği YOK.
-- A3 14. tur: varyant_ad stk2_ad('varyant') ile AYNI metin ama BİRLEŞTİRMEYLE (kayıt yoksa aynı «kayıt yok (kimlik)»): görünümdeki işlev
-- çağrısının EXECUTE hakkı ÇAĞIRANDA aranır ve uygulama rollerinin iç işlev stk2_ad'a hakkı yok (bilerek) — görünüm 42501 ile hiç
-- okunamıyordu (sütun seçilmese de, boş tabloda da). İç işleve toplu hak verilmez; görünüm görünüm düzeltilir.
create view public.stk2_uretim_telafi_v as
  select t.islem_id as telafi_islem_id, t.uretim_id, t.hurda_islem_id, t.adim_id as hurda_adim_id, d.sira as hurda_adim_sira,
    t.baslangic_adim_id, b.sira as baslangic_adim_sira, t.olcu_id, o.ad as olcu_ad, t.varyant_id,
    coalesce(case when xv.id is not null then '«' || coalesce(xu.ad, xv.urun_id) || ' / ' || coalesce(xr.ad, 'renksiz') || ' / ' || coalesce(xo.ad, 'ölçüsüz') || '»' end,
      'kayıt yok (' || coalesce(t.varyant_id, 'boş') || ')') as varyant_ad,
    t.adet, t.gerekce, t.olusturma, not k.iptal as gecerli,
    coalesce((select sum(a.adet - a.iptal_adet) from public.stk2_atama a where a.telafi_islem_id = t.islem_id and a.durum <> 'iptal'), 0) as verilen,
    coalesce((select sum(a.teslim_adet) from public.stk2_atama a where a.telafi_islem_id = t.islem_id and a.adim_id = t.adim_id and a.durum <> 'iptal'), 0)
      as tamamlanan,
    coalesce((select sum(a.hurda_adet) from public.stk2_atama a where a.telafi_islem_id = t.islem_id and a.durum <> 'iptal'), 0) as telafide_hurda
  from public.stk2_uretim_telafi t join public.stk2_uretim_islem k on k.id = t.islem_id join public.stk2_uretim_adim d on d.id = t.adim_id
  join public.stk2_uretim_adim b on b.id = t.baslangic_adim_id left join public.stk_olcu o on o.id = t.olcu_id
  left join public.stk_varyant xv on xv.id = t.varyant_id left join public.urunler xu on xu.id = xv.urun_id
  left join public.stk_renk xr on xr.id = xv.renk_id left join public.stk_olcu xo on xo.id = xv.olcu_id;

-- HURDANIN BEDEN / VARYANT DAĞILIMI + beden başına telafi edilen / kalan (A3 12. tur). varyant_ad birleştirmeyle (A3 14. tur, yukarıdaki not).
create view public.stk2_hurda_beden_v as
  select hb.islem_id as hurda_islem_id, h.uretim_id, hb.olcu_id, o.ad as olcu_ad, hb.varyant_id,
    coalesce(case when xv.id is not null then '«' || coalesce(xu.ad, xv.urun_id) || ' / ' || coalesce(xr.ad, 'renksiz') || ' / ' || coalesce(xo.ad, 'ölçüsüz') || '»' end,
      'kayıt yok (' || coalesce(hb.varyant_id, 'boş') || ')') as varyant_ad,
    hb.adet, not e.iptal as gecerli,
    coalesce((select sum(t.adet) from public.stk2_uretim_telafi t join public.stk2_uretim_islem k on k.id = t.islem_id
              where t.hurda_islem_id = hb.islem_id and t.olcu_id is not distinct from hb.olcu_id and not k.iptal), 0) as telafi_edilen
  from public.stk2_uretim_hurda_beden hb join public.stk2_uretim_hurda h on h.islem_id = hb.islem_id
  join public.stk2_uretim_islem e on e.id = hb.islem_id left join public.stk_olcu o on o.id = hb.olcu_id
  left join public.stk_varyant xv on xv.id = hb.varyant_id left join public.urunler xu on xu.id = xv.urun_id
  left join public.stk_renk xr on xr.id = xv.renk_id left join public.stk_olcu xo on xo.id = xv.olcu_id;

-- MAMUL VARYANT ADAYLARI (A3-E4 Teslim Al ekranı, A3 13. tur): üretimin sabit kopyasındaki her beden için ürünün varyantları. KURAL
-- stk2_a3_hurda_bedenleri ile AYNI: aday = ürün + bedenin ölçü kimliği + emrin renk KİMLİĞİ (emir renksizse renk süzülmez). kimlikli =
-- kapsam kimlikle kurulmuş (emrin renk kimliği var ya da emir renksiz); emrin rengi yalnız ADLA yazılıysa false — o zaman aday listesi
-- ürün + beden kapsamıdır ve ekran TEK aday görse de kendiliğinden seçmez (kullanıcı kimlikle seçer; ad eşleşmesine dayanılmaz).
-- Ekran kendiliğinden seçimi yalnız kimlikli = true ve aday sayısı = 1 iken yapar (sunucu hurda için aynı sayımı yapar). Emrin ek alanı
-- dışarı VERİLMEZ (yalnız türetilmiş kimlikler); mali alan / kişi adı yok.
-- varyant_ad stk2_ad('varyant') ile AYNI biçimde ama BİRLEŞTİRMEYLE kurulur: görünümdeki işlev çağrısının EXECUTE hakkı ÇAĞIRANA bakılır
-- ve uygulama rollerinin stk2_ad'a hakkı yok — sütun seçilince okuma 42501 ile düşüyordu (A3-E4 ekran sınamasında yakalandı).
create view public.stk2_uretim_mamul_aday_v as
  select k.uretim_id, nullif(b ->> 'olcu_id', '') as olcu_id, o.ad as olcu_ad, v.id as varyant_id,
    '«' || coalesce(u.ad, v.urun_id) || ' / ' || coalesce(vr.ad, 'renksiz') || ' / ' || coalesce(vo.ad, 'ölçüsüz') || '»' as varyant_ad,
    v.aktif, (r.renk_id is not null or r.renk_ad is null) as kimlikli
  from public.stk2_uretim_recete k
  cross join lateral jsonb_array_elements(k.bedenler) b
  cross join lateral (select x.urun_id, nullif(btrim(coalesce(case when jsonb_typeof(x.ek) = 'object' then x.ek ->> 'renkId' end, '')), '') as renk_id,
                        nullif(btrim(coalesce(x.renk, '')), '') as renk_ad
                      from public.uretim x where x.id = k.uretim_id) r
  left join public.stk_olcu o on o.id = nullif(b ->> 'olcu_id', '')
  join public.stk_varyant v on v.urun_id = r.urun_id and (nullif(b ->> 'olcu_id', '') is null or v.olcu_id = nullif(b ->> 'olcu_id', ''))
    and (r.renk_id is null or v.renk_id = r.renk_id)
  left join public.urunler u on u.id = v.urun_id
  left join public.stk_renk vr on vr.id = v.renk_id
  left join public.stk_olcu vo on vo.id = v.olcu_id
  where k.durum = 'gecerli';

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
  select 'U11', 'iş adedi: adımın telafisiz normal işleri (iptal edilmemiş, kalan iptali düşülmüş) üretim adedini, bir telafinin o adımdaki işleri telafi adedini ya da tamirler kaynak işin teslim adedini aşıyor',
    count(*) from (
    select d.id from public.stk2_uretim_adim d join public.uretim u on u.id = d.uretim_id
      where (select coalesce(sum(a.adet - a.iptal_adet), 0) from public.stk2_atama a where a.adim_id = d.id and a.tur = 'normal' and a.durum <> 'iptal'
               and a.telafi_islem_id is null) > coalesce(u.adet, 0)
    union all select a.adim_id || '/' || a.telafi_islem_id from public.stk2_atama a join public.stk2_uretim_telafi t on t.islem_id = a.telafi_islem_id
      where a.durum <> 'iptal' group by a.adim_id, a.telafi_islem_id, t.adet having sum(a.adet - a.iptal_adet) > t.adet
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
      where v.son_adim_acik > 0 or v.saglam <> k.saglam or v.hurda <> k.hurda or v.telafi <> k.telafi or v.uretilmeyen <> k.uretilmeyen
         or v.planlanan <> k.planlanan or v.telafi_tamamlanan <> k.telafi_tamamlanan or v.telafi_bekleyen <> k.telafi_bekleyen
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
                          and y.ihtiyac_id = b.ihtiyac_id and y.esleme_id = b.esleme_id)) z
  union all
  select 'U17', 'A3-R: geçerli başlatılmış üretimin sabit reçete kopyası yok ya da iptal üretimin kopyası hâlâ geçerli / geri alma bilgisi eksik',
    count(*) from public.stk2_uretim s
    where (s.durum <> 'iptal' and not exists (select 1 from public.stk2_uretim_recete k where k.uretim_id = s.uretim_id and k.durum = 'gecerli'))
       or (s.durum = 'iptal' and exists (select 1 from public.stk2_uretim_recete k where k.uretim_id = s.uretim_id and k.durum = 'gecerli'))
  union all
  select 'U18', 'A3-R: sabit reçete satırlarının toplamı ihtiyaç miktarına eşit değil (ya da ihtiyacın kopya satırı yok)',
    count(*) from public.stk2_ihtiyac i join public.stk2_uretim_recete k on k.uretim_id = i.sahip_id and i.sahip_tur = 'uretim'
    where i.miktar <> coalesce((select sum(t.ana_miktar) from public.stk2_uretim_recete_satir t where t.ihtiyac_id = i.id), 0)
  union all
  select 'U19', 'hurda telafisi: geçerli telafiler hurda adedini ya da hurdanın o bedendeki adedini aşıyor, telafi bedeni / varyantı hurdada yok, hurda beden dağılımı hurda adedine eşit değil, geçersiz hurdaya geçerli telafi, telafi kaydı / işlemi / hurdası uyumsuz, başlangıç adımı üretim dışı ya da hurda adımından sonra, telafi işi geçersiz telafiye ya da başlangıç..hurda aralığı dışına bağlı, adımdaki telafi işi akış kapasitesini aşıyor, telafi işleminde fiş',
    count(*) from (
    select h.islem_id from public.stk2_uretim_hurda h
      where (select coalesce(sum(t.adet), 0) from public.stk2_uretim_telafi t join public.stk2_uretim_islem e on e.id = t.islem_id
             where t.hurda_islem_id = h.islem_id and not e.iptal) > h.adet
    union all select t.islem_id from public.stk2_uretim_telafi t join public.stk2_uretim_islem e on e.id = t.islem_id
      join public.stk2_uretim_hurda h on h.islem_id = t.hurda_islem_id join public.stk2_uretim_islem he on he.id = h.islem_id
      where (not e.iptal and he.iptal) or e.tur <> 'telafi' or e.uretim_id <> t.uretim_id or t.uretim_id <> h.uretim_id or t.adim_id <> h.adim_id
         or e.fis_id is not null or exists (select 1 from public.stk2_uretim_islem_fis x where x.islem_id = e.id)
    union all select e.id from public.stk2_uretim_islem e where e.tur = 'telafi' and not exists (select 1 from public.stk2_uretim_telafi t where t.islem_id = e.id)
    union all select a.id from public.stk2_atama a join public.stk2_uretim_telafi t on t.islem_id = a.telafi_islem_id
      join public.stk2_uretim_islem e on e.id = t.islem_id join public.stk2_uretim_adim d on d.id = a.adim_id join public.stk2_uretim_adim hd on hd.id = t.adim_id
      join public.stk2_uretim_adim bd on bd.id = t.baslangic_adim_id
      where a.durum <> 'iptal' and (e.iptal or a.uretim_id <> t.uretim_id or d.sira > hd.sira or d.sira < bd.sira)
    -- A3 12. tur: başlangıç adımı aynı üretimde ve hurda adımından önce / aynı; telafinin bedeni + varyantı hurdanın beden kaydında olmalı.
    union all select t.islem_id from public.stk2_uretim_telafi t join public.stk2_uretim_adim bd on bd.id = t.baslangic_adim_id
      join public.stk2_uretim_adim hd on hd.id = t.adim_id
      where bd.uretim_id <> t.uretim_id or bd.sira > hd.sira
         or not exists (select 1 from public.stk2_uretim_hurda_beden hb where hb.islem_id = t.hurda_islem_id
                          and hb.olcu_id is not distinct from t.olcu_id and hb.varyant_id = t.varyant_id)
    -- Beden tavanı: bir bedenin geçerli telafileri o bedenin hurdasını aşamaz (başka bedenin hurdası tavanı büyütmez).
    union all select hb.islem_id from public.stk2_uretim_hurda_beden hb
      where (select coalesce(sum(t.adet), 0) from public.stk2_uretim_telafi t join public.stk2_uretim_islem e on e.id = t.islem_id
             where t.hurda_islem_id = hb.islem_id and t.olcu_id is not distinct from hb.olcu_id and not e.iptal) > hb.adet
    -- Hurdanın beden dağılımı: toplam = hurda adedi, dönem / işlem uyumlu.
    union all select h.islem_id from public.stk2_uretim_hurda h
      where h.adet <> coalesce((select sum(hb.adet) from public.stk2_uretim_hurda_beden hb where hb.islem_id = h.islem_id), 0)
    -- Akış: bir adımdaki geçerli telafi işleri (iş − iptal) o adımın telafi kapasitesini aşamaz (aynı hurda her adımda ayrı hak doğurmaz).
    union all select t.islem_id from public.stk2_uretim_telafi t join public.stk2_uretim_islem e on e.id = t.islem_id and not e.iptal
      join public.stk2_uretim_adim d on d.uretim_id = t.uretim_id
      where (select coalesce(sum(a.adet - a.iptal_adet), 0) from public.stk2_atama a where a.telafi_islem_id = t.islem_id and a.adim_id = d.id
               and a.durum <> 'iptal') > coalesce(public.stk2_a3_telafi_kapasite(t.islem_id, d.id), 0)) z
  union all
  select 'U20', 'hurda akıbeti: geçerli hurdanın geçerli hareketi yok, ilk hareket hurdayı yazan Teslim Al''da değil, hareket zinciri bozuk (önceki geçerli son hareket değil), hareket işlemi türü / işi uyumsuz ya da akıbet işleminde fiş / stok / usta satırı',
    count(*) from (
    select h.islem_id from public.stk2_uretim_hurda h join public.stk2_uretim_islem e on e.id = h.islem_id
      where not e.iptal and not exists (select 1 from public.stk2_hurda_hareket x join public.stk2_uretim_islem k on k.id = x.islem_id
                                        where x.hurda_islem_id = h.islem_id and not k.iptal)
    union all select h.islem_id from public.stk2_uretim_hurda h
      where (select count(*) from public.stk2_hurda_hareket x where x.hurda_islem_id = h.islem_id and x.islem_id = h.islem_id and x.onceki_hareket_id is null) <> 1
    union all select x.id from public.stk2_hurda_hareket x join public.stk2_uretim_islem k on k.id = x.islem_id
      join public.stk2_uretim_hurda h on h.islem_id = x.hurda_islem_id
      where (k.tur = 'teslim_al' and x.islem_id <> x.hurda_islem_id) or k.tur not in ('teslim_al', 'hurda_akibet') or k.atama_id is distinct from h.atama_id
         or (k.tur = 'hurda_akibet' and (k.fis_id is not null or exists (select 1 from public.stk2_uretim_islem_fis f where f.islem_id = k.id)))
         or (x.onceki_hareket_id is null) <> (x.islem_id = x.hurda_islem_id)
    union all select x.id from public.stk2_hurda_hareket x join public.stk2_uretim_islem k on k.id = x.islem_id
      join public.stk2_hurda_hareket o on o.id = x.onceki_hareket_id join public.stk2_uretim_islem ko on ko.id = o.islem_id
      where not k.iptal and (ko.iptal or o.hurda_islem_id <> x.hurda_islem_id
        or exists (select 1 from public.stk2_hurda_hareket y join public.stk2_uretim_islem ky on ky.id = y.islem_id
                   where y.hurda_islem_id = x.hurda_islem_id and not ky.iptal and y.id not in (x.id, o.id)
                     and (y.olusturma, y.id) > (o.olusturma, o.id) and (y.olusturma, y.id) < (x.olusturma, x.id)))
    union all select e.id from public.stk2_uretim_islem e where e.tur = 'hurda_akibet' and not exists (select 1 from public.stk2_hurda_hareket x where x.islem_id = e.id)) z
  union all
  -- A3 14. tur: öneri / fiilî / fire kaydı fişle tutarlı — fiilî tüketim ve fire, işlemin TÜK fişindeki satırların toplamı; normal işin
  -- TÜK satırı olan her ihtiyacın kaydı var; kayıt yalnız normal işin Teslim Al işleminde.
  select 'U21', 'teslim tüketimi: öneri / fiilî / fire kaydı TÜK fişiyle uyuşmuyor, normal işin TÜK satırının kaydı yok ya da kayıt Teslim Al dışı / tamir işinde',
    count(*) from (
    select t.id::text from public.stk2_uretim_tuketim t join public.stk2_uretim_islem e on e.id = t.islem_id
      join public.stk2_atama a on a.id = t.atama_id
      where e.tur <> 'teslim_al' or e.atama_id is distinct from t.atama_id or e.uretim_id <> t.uretim_id or a.tur <> 'normal' or a.adim_id <> t.adim_id
         or t.tuketim <> coalesce((select sum(-x.miktar) from public.stk2_usta_hareket x join public.stk2_uretim_islem_fis f on f.fis_id = x.fis_id
              join public.stk2_fis ff on ff.id = x.fis_id where f.islem_id = t.islem_id and ff.tur = 'TUK' and x.ihtiyac_id = t.ihtiyac_id
              and x.satir_turu = 'tuketim'), 0)
         or t.fire <> coalesce((select sum(-x.miktar) from public.stk2_usta_hareket x join public.stk2_uretim_islem_fis f on f.fis_id = x.fis_id
              join public.stk2_fis ff on ff.id = x.fis_id where f.islem_id = t.islem_id and ff.tur = 'TUK' and x.ihtiyac_id = t.ihtiyac_id
              and x.satir_turu = 'fire'), 0)
    union all select x.id::text from public.stk2_usta_hareket x join public.stk2_uretim_islem_fis f on f.fis_id = x.fis_id
      join public.stk2_fis ff on ff.id = x.fis_id and ff.tur = 'TUK' join public.stk2_uretim_islem e on e.id = f.islem_id and e.tur = 'teslim_al'
      join public.stk2_atama a on a.id = e.atama_id and a.tur = 'normal'
      where x.satir_turu in ('tuketim', 'fire') and not exists (select 1 from public.stk2_uretim_tuketim t where t.islem_id = e.id and t.ihtiyac_id = x.ihtiyac_id)) z
  union all
  -- A3 15. tur: her fire usta satırının neden kaydı var — işlem + iş + ihtiyaç başına usta defterindeki fire toplamı = fire kaydı toplamı;
  -- kayıt yalnız Teslim Al / malzeme kapat işleminde; nedeni FIRE türlü (kayıt anında etkin olduğu yazma işlevinde denetlenir).
  select 'U22', 'fire nedeni: usta defterindeki fire ile fire kaydı (neden) uyuşmuyor, kayıt Teslim Al / Kapat dışı ya da neden fire nedeni değil',
    count(*) from (
    select f.islem_id || '|' || f.atama_id || '|' || f.ihtiyac_id from public.stk2_uretim_fire f join public.stk2_uretim_islem e on e.id = f.islem_id
      join public.stk2_neden n on n.id = f.neden_id
      where e.tur not in ('teslim_al', 'kapat') or e.uretim_id <> f.uretim_id or not ('FIRE' = any (n.turler))
    union all
    select coalesce(a.k, b.k) from (
      select f.islem_id || '|' || f.atama_id || '|' || f.ihtiyac_id k, sum(f.miktar) m from public.stk2_uretim_fire f group by 1) a
      full join (
      select fi.islem_id || '|' || x.atama_id || '|' || x.ihtiyac_id k, sum(-x.miktar) m from public.stk2_usta_hareket x
        join public.stk2_uretim_islem_fis fi on fi.fis_id = x.fis_id where x.satir_turu = 'fire' group by 1) b on b.k = a.k
      where a.m is distinct from b.m) z;

-- A3 14. tur: teslim tüketimi (öneri / fiilî / fire / gerekçe) — salt okur, mali alan yok, kişi adı yok. Ad alanları kimlikten JOIN ile
-- kurulur (stk2_ad iç işlevine okuyucu hakkı açılmaz). Geçerlilik bağlı işlemin geçerliliğidir (gecerli = işlem geri alınmamış).
create view public.stk2_uretim_tuketim_v as
  select t.islem_id, t.uretim_id, t.atama_id, t.adim_id, t.ihtiyac_id, i.varyant_id, u.ad as urun_ad, coalesce(vr.ad, 'renksiz') as renk_ad,
    coalesce(vo.ad, 'ölçüsüz') as olcu_ad, t.oneri, t.tuketim, t.fire, t.tuketim - t.oneri as fark, t.gerekce, not e.iptal as gecerli, e.olusturma
  from public.stk2_uretim_tuketim t
  join public.stk2_uretim_islem e on e.id = t.islem_id
  join public.stk2_ihtiyac i on i.id = t.ihtiyac_id
  left join public.stk_varyant v on v.id = i.varyant_id
  left join public.urunler u on u.id = i.urun_id
  left join public.stk_renk vr on vr.id = v.renk_id
  left join public.stk_olcu vo on vo.id = v.olcu_id;

-- A3 15. tur: fire kayıtları (neden kimliği + adı, serbest açıklama) — salt okur; mali alan, kişi adı yok; adlar JOIN ile.
create view public.stk2_uretim_fire_v as
  select f.id, f.islem_id, e.tur as islem_tur, f.uretim_id, f.atama_id, f.ihtiyac_id, i.varyant_id, u.ad as urun_ad, coalesce(vr.ad, 'renksiz') as renk_ad,
    coalesce(vo.ad, 'ölçüsüz') as olcu_ad, f.miktar, f.neden_id, n.ad as neden_ad, f.aciklama, not e.iptal as gecerli, e.olusturma
  from public.stk2_uretim_fire f
  join public.stk2_uretim_islem e on e.id = f.islem_id
  join public.stk2_neden n on n.id = f.neden_id
  join public.stk2_ihtiyac i on i.id = f.ihtiyac_id
  left join public.stk_varyant v on v.id = i.varyant_id
  left join public.urunler u on u.id = i.urun_id
  left join public.stk_renk vr on vr.id = v.renk_id
  left join public.stk_olcu vo on vo.id = v.olcu_id;

-- A3-R: üretimin sabit reçetesi (salt okur, mali alan yok, kişi adı yok; doğrulayan kimliği gösterilmez). varyant_ad birleştirmeyle
-- (A3 14. tur — stk2_uretim_telafi_v üstündeki not).
create view public.stk2_uretim_recete_v as
  select k.uretim_id, k.donem_id, k.urun_id, u.ad as urun_ad, k.dogrulama_id, d.olusturma as dogrulama_zamani, k.ozet, k.bedenler,
    k.durum, k.geri_alma_zamani, k.olusturma, t.adim_id, a.sira as adim_sira, t.proses_id, t.ihtiyac_id, t.recete_satir_id, t.varyant_id,
    coalesce(case when xv.id is not null then '«' || coalesce(xu.ad, xv.urun_id) || ' / ' || coalesce(xr.ad, 'renksiz') || ' / ' || coalesce(xo.ad, 'ölçüsüz') || '»' end,
      'kayıt yok (' || coalesce(t.varyant_id, 'boş') || ')') as varyant_ad, t.kapsam, t.mamul_olcu_id, o.ad as mamul_olcu_ad, t.katsayi, t.birim_id, b.ad as birim_ad,
    t.birim_katsayi, t.adet, t.ana_miktar
  from public.stk2_uretim_recete k
  join public.stk2_recete_dogrulama d on d.id = k.dogrulama_id
  left join public.urunler u on u.id = k.urun_id
  left join public.stk2_uretim_recete_satir t on t.uretim_id = k.uretim_id
  left join public.stk2_uretim_adim a on a.id = t.adim_id
  left join public.stk_olcu o on o.id = t.mamul_olcu_id
  left join public.birim b on b.id = t.birim_id
  left join public.stk_varyant xv on xv.id = t.varyant_id left join public.urunler xu on xu.id = xv.urun_id
  left join public.stk_renk xr on xr.id = xv.renk_id left join public.stk_olcu xo on xo.id = xv.olcu_id;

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
                           'stk2_uretim_islem','stk2_uretim_islem_fis','stk2_uretim_hurda','stk2_uretim_kapanis','stk2_yolda_coz_belge',
                           'stk2_recete_dogrulama','stk2_uretim_recete','stk2_uretim_recete_satir','stk2_uretim_teslim_beden',
                           'stk2_hurda_durum','stk2_hurda_durum_gecmis','stk2_hurda_hareket','stk2_uretim_telafi',
                           'stk2_uretim_hurda_beden','stk2_usta_fason','stk2_usta_fason_gecmis','stk2_uretim_tuketim','stk2_uretim_fire'] loop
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
                           'stk2_ayirma_oneri_v','stk2_uretim_islem_fis_v','stk2_uretim_geri_v','stk2_ihtiyac_fis_v',
                           'stk2_uretim_liste_v','stk2_uretim_recete_v','stk2_usta_aday_v','stk2_hurda_v','stk2_hurda_hareket_v','stk2_uretim_telafi_v',
                           'stk2_usta_fason_v','stk2_usta_fason_gecmis_v','stk2_hurda_beden_v','stk2_uretim_mamul_aday_v','stk2_uretim_tuketim_v',
                           'stk2_uretim_fire_v'] loop
    execute format('revoke all on public.%I from public', t);
    foreach r in array roller loop execute format('revoke all on public.%I from %I', t, r); end loop;
    if 'authenticated' = any (roller) then execute format('grant select on public.%I to authenticated', t); end if;
  end loop;
  -- A3 13. tur: stk2_a3_denetim_v İÇ DENETİMDİR (sınamalar ve yönetici bağlantısı okur; hiçbir ekran okumaz) — uygulama rollerine
  -- HİÇBİR hak yok. (Önceden authenticated'a okuma verilmişti ama iç yardımcı stk2_a3_durum_hesap'a hakkı olmadığından okuma yetki
  -- hatasıyla düşüyordu.) Kullanıcı ekranı gerekirse mali alansız, kendi yetkisiyle çalışan ayrı bir okuma yolu açılır.
  revoke all on public.stk2_a3_denetim_v from public;
  foreach r in array roller loop execute format('revoke all on public.stk2_a3_denetim_v from %I', r); end loop;
  for t in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and (p.proname like 'stk2_a3%' or p.proname in ('stk2_uretim_baslat','stk2_is_ver','stk2_teslim_al',
             'stk2_iade_al','stk2_aktar','stk2_malzeme_kapat','stk2_is_iptal','stk2_uretim_geri_al','stk2_uretim_geri_engel','stk2_uretim_eksikle_kapat',
             'stk2_yolda_bayat_coz','stk2_recete_dogrula','stk2_recete_durum','stk2_recete_on_denetim','stk2_recete_ihtiyac','stk2_teslim_tuketim',
             'stk2_uretim_telafi','stk2_hurda_akibet','stk2_hurda_durum_kaydet','stk2_usta_rol','stk2_usta_fason_ilk_esleme','stk2_usta_fason_kaydet')) loop
    execute format('revoke all on function %s from public', t);
    foreach r in array roller loop execute format('revoke all on function %s from %I', t, r); end loop;
  end loop;
  if 'authenticated' = any (roller) then
    for t in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
             where n.nspname = 'public' and p.proname in ('stk2_uretim_baslat','stk2_is_ver','stk2_teslim_al','stk2_iade_al','stk2_aktar',
               'stk2_malzeme_kapat','stk2_is_iptal','stk2_uretim_geri_al','stk2_uretim_geri_engel','stk2_uretim_eksikle_kapat','stk2_yolda_bayat_coz',
               'stk2_recete_dogrula','stk2_recete_durum','stk2_recete_on_denetim','stk2_recete_ihtiyac','stk2_teslim_tuketim',
               'stk2_uretim_telafi','stk2_hurda_akibet','stk2_hurda_durum_kaydet','stk2_usta_rol','stk2_usta_fason_ilk_esleme',
               'stk2_usta_fason_kaydet') loop
      -- stk2_usta_rol saf (immutable) kural işlevi: stk2_usta_aday_v okuyucusu çağırabilsin diye açık; veri okumaz, yazmaz.
      -- stk2_uretim_geri_engel salt okur ve ÇAĞIRANIN haklarıyla çalışır (security invoker): açılması okuma hakkını genişletmez.
      execute format('grant execute on function %s to authenticated', t);
    end loop;
    -- A3 12. tur: görünümlerin (stk2_uretim_v, stk2_uretim_adim_v, stk2_usta_aday_v, stk2_usta_fason_v) çağırdığı üç SALT OKUR iç işlev.
    -- Görünümde çağrılan işlevin yürütme hakkı OKUYUCUDA aranır. Üçü de ÇAĞIRANIN haklarıyla çalışır (security invoker / saf sql): okuyucu
    -- zaten okuyabildiği tablolardan sayım yapar — açılmaları okuma hakkını genişletmez, yazmaz, mali alan döndürmez.
    for t in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
             where n.nspname = 'public' and p.proname in ('stk2_a3_uretim_sayim', 'stk2_a3_telafi_kapasite', 'stk2_a3_fason_esleme_bekliyor')
               and not p.prosecdef loop
      execute format('grant execute on function %s to authenticated', t);
    end loop;
  end if;
  foreach t in array array['stk2_usta_hareket_id_seq', 'stk2_usta_kaynak_bag_id_seq', 'stk2_uretim_recete_satir_id_seq',
                           'stk2_uretim_teslim_beden_id_seq', 'stk2_hurda_durum_gecmis_id_seq', 'stk2_uretim_hurda_beden_id_seq',
                           'stk2_usta_fason_gecmis_id_seq', 'stk2_uretim_tuketim_id_seq', 'stk2_uretim_fire_id_seq'] loop
    execute format('revoke all on sequence public.%I from public', t);
    foreach r in array roller loop execute format('revoke all on sequence public.%I from %I', t, r); end loop;
  end loop;
end $$;

commit;
