-- M4-2 — A4 DİLİM 2: HAKEDİŞ TASLAĞI (sunucu) — YALNIZ YEREL. Canlıya / deneme projesine kurulmaz.
-- Kapsam ve kabul ölçütleri: stok-v2/tasarim/231-A4-2-HAKEDIS-TASLAGI-KAPSAMI.md (2. sürüm: kullanıcı kararları K-H1–K-H8 + Ö-1 ölçümü).
-- Önkoşul: M1–M4 kurulu ve DEĞİŞMEMİŞ (stk2 işlev parmak izi b47eb0e7…). Hata kodları M2430–M2439 (dilim 1 M2420–M2427).
-- Dosya tek işlemdir; önkoşul tutmazsa hiçbir şey değişmez. Geri alma: M4-2-hakedis-taslak-geri-al.sql.
--
-- NE YAPAR: dönem hakedişi TASLAĞI — işçilik kayıtlarından miktar AYIRIR. Cari, mali fiş, stok YAZILMAZ; onay / red / kesin hakediş YOK
-- (dilim 3). Kullanıcı (14 Aralık): "Taslak cari veya mali fiş oluşturmasın."
--
-- KULLANICI KARARLARI (14 Aralık; 231 §9):
--   K-H1  Ayrı "Hakediş hazırla" yetkisi: hakedis.hazirla. Hazırlama muhasebe onayı ya da ödeme yetkisi VERMEZ (onay dilim 3'te ayrı anahtar).
--         Taslak tutar gösterdiği ve işçilik belgesine dokunduğu için ayrıca ücret görme + Üretim ve Cari görüntüleme ister (dilim 1'in
--         "görmediğini onaylamasın" ve işçilik belge kuralının aynısı — 231 K-H1 önerisi, kullanıcı itiraz etmedi).
--   K-H2  Başlangıç / bitiş tarihi (haftalık / aylık hızlı seçim ekranın işidir). Dönem dışı kayıt açık seçim + gerekçeyle alınır ve satırda
--         ayrı işaretlenir (donem_disi). Teslim tarihi Europe/Istanbul saatine göre (BENİM SEÇİMİM: atölyenin yerel günü).
--   K-H3  Aynı kişi için birden çok açık taslak olabilir. Bir işçilik kaydı için taslaklara ayrılan + kesin hakedişe giren toplam, kaydın
--         hakedişe esas miktarını (adet; hurda hariç) AŞAMAZ — sayı taslağa değil miktara bakar; kayıt kilitlenerek denetlenir.
--   K-H4  Fiziksel silme YOK: taslak "iptal" durumuna geçer, gerekçe zorunlu, ayrılan miktar serbest kalır, satırlar ve iz korunur.
--   K-H5  Miktar kaynak işçilik kaydının BİRİM HASSASİYETİNE uyar. 2. tur düzeltmesi (kullanıcı, 14 Aralık): "Miktar hassasiyeti kaydın
--         sayısından çıkarılmamalı … Birim ve miktar adımı teslimde sabitlenmeli; taslak bunu kullanmalı." → Teslimde, aynı işlemde, üretilen
--         ürünün yeni stok ayarından (urun_stok_ayar: ana birim + adım ya da 10^-ondalık) birim ve miktar adımı işçilik kaydının ekine
--         (stk2_iscilik_sinif) yazılır ve bir daha değişmez; ürün ayarı sonradan değişse de geçmiş teslim değişmez. Miktar adımın tam katı
--         olmalı (M2436; yuvarlanmaz). Sabitlenmemişse (eski kayıt / ürün ayarı yok) açık doğrulama gerekir, tahmin yok.
--         Tutar (kullanıcı: "Ara tutarları sürekli aşağı kesmek yerine para biriminin belirlenmiş yuvarlama kuralı uygulanmalı. Son parça
--         kalan kuruş farkını kapatmalı; satır çıkarma/iptal ve yeniden paylaştırmada toplam kaynak tutarı aşmamalı."): ara parça =
--         para kuralıyla yuvarlanmış (miktar × birim ücret) — TRY: 2 ondalık, yarım yukarı (M4'teki kayıt tutarı kuralı round(·, 2) ile
--         aynı); ancak kalan kaynak tutarını (kaynak − bugün etkin diğer parçalar) aşamaz, aşarsa kalanla sınırlanır (iz: sinirlandi).
--         Kaydı TAMAMLAYAN parça kalanı alır. Çıkarma / iptal yalnız toplamı azaltır, her eklemede sınır yeniden hesaplanır → Σ ≤ kaynak
--         her an, tamamlanınca Σ = kaynak.
--   K-H6  Yalnız TASLAKTAKİ teslim geri alınırsa ilgili pay aynı işlemde taslaktan düşer (satır 'dustu', geçmiş saklanır), taslak
--         "değişti — yeniden kontrol gerekli" işaretlenir. Kesin hakediş bu yolu kullanmaz (dilim 3'te kesin durum doğunca bu tetikleyici
--         taslak DIŞINDAKİ başlıkta işlemi durdurur; düzeltme dilim 4).
--   K-H7  Ayrı belirsiz işlem kaydı (istemci; ekran yok bu turda). Sunucu: istek defteri (aynı istek + aynı içerik → ilk sonuç; farklı
--         içerik → ret) ve sonuç sorgusu stk2_hakedis_istek_sonuc.
--   K-H8  "Kalanın tamamını al" ekranın işidir; sunucu kaydetmeden ÖNCE özet için salt okur önizleme verir (stk2_hakedis_onizle: miktar,
--         tutar ve son parça kuralı kaydetmeyle aynı hesap).
--
-- Ö-1 ÖLÇÜMÜ (231; kullanıcı: "maaşlı / bölüm personeli ile hakedişe tabi fason / parça başı ayrımı güvenilir değilse tahminle dahil etme"):
--   * Fason: güvenilir. İş verilirken rol cari KİMLİĞİYLE (stk2_usta_fason) belirlenir, işe (stk2_atama.usta_rol) ve teslimde işçilik
--     kaydına (stk2_iscilik_kayit.usta_rol) sabitlenir; sonradan etiket / tip değişse de kayıt değişmez.
--   * Personel (cariler.tip = 'Personel'): GÜVENİLİR DEĞİL. Model 1 (015 iscilikBolumu) maaşlı bölüm ile parça başını üç işaretle ayırır:
--     Fasoncu etiketi (ad), bölümün personel listesi (tanimlar.bolumler[].personel[].cariId — kimlik ama sabitlenmemiş, sonradan değişir) ve
--     prosesin bölüme bağlanması (tanimlar.bolumler[].prosesler — proses ADI). Model 2 işçilik kaydı bunların hiçbirini teslim anında
--     sabitlemez. Yerel tabanlarda (den210, den210_208) bölüm ve personel verisi yok — dağılım ölçülemedi.
--   → Kullanıcı Ö-1 önerisini kabul etti (14 Aralık, 2. tur): "çalışan için kimlikli, geçmişli ücretlendirme sınıfı kur — fason / parça
--     başı / maaşlı bölüm. Bölüm–proses bağı kimlikle tutulsun. Sınıf teslim anında işçilik kaydına sabitlensin; sonraki değişiklik geçmiş
--     teslimi değiştirmesin. Fason ve parça başı kayıtlar uygunluk koşullarıyla hakedişe girebilsin; maaşlı bölüm kayıtları bu hakedişe
--     girmesin. Eski personel kayıtlarını tahminle sınıflandırma; açık doğrulama gereksin."
--   Uygulama:
--   * stk2_calisan_sinif (cari kimliği → sınıf; maaşlı bölümde bölüm kimliği; geçmişli: değişiklik = yeni satır + eskinin geçersizi).
--   * stk2_bolum_proses (bölüm kimliği ↔ proses kimliği + adım türü; geçmişli; ÇOKLU — kullanıcı, 3. tur: "aynı proses farklı bölümlerde
--     yapılabilir; bölüm–proses bağı çoklu olabilsin". Tekillik yalnız aynı (bölüm, proses) çiftinin aynı anda iki geçerli satırı olmaması).
--   * stk2_iscilik_sinif: işçilik kaydının teslimde yazılan eki (sınıf, kaynak, bölüm, prosesin o anki bölümleri, birim, miktar adımı).
--     NORMAL YOLLA DEĞİŞMEZ; tek istisna: teslimde BOŞ kalan alanın açık doğrulamayla doldurulması (dolu alan değişmez). Doğrulanmış ek de
--     normal doğrulamayla değişmez; yanlış doğrulamanın GEREKÇELİ DÜZELTME YOLU ileride ayrıca tanımlanacak (bu dilimde YOK — bkz. A4-2-RAPOR).
--   * Teslimde sınıf kuralı (kullanıcı, 3. tur: "teslimin bölümünü çalışanın geçerli sınıfı ve iş bağlamı belirlesin; belirsizlikte tahmin
--     yapılmasın"). Belirsizse sınıf BOŞ + neden:
--       iş fason rolüyle verildiyse (usta_rol kimlikle, A3): 'fason' — çalışan sınıfı yoksa ya da 'fason' ise; başka sınıfsa çelişki.
--       değilse çalışan sınıfı: yok → sinif_tanimsiz; 'fason' → celiski_fason_rol (iş personel rolüyle verildi);
--       'maasli_bolum' (bölüm X) → proses X'e bağlıysa maaşlı bölüm (bölüm X, bağ kimliği sabitlenir); proses hiçbir bölüme bağlı değilse
--         bolum_proses_tanimsiz; proses yalnız BAŞKA bölümlere bağlıysa celiski_bolum_proses (hangi bölümün işi olduğu tahmin edilmez);
--       'parca_basi' → parça başı (prosesin bölüm bağları ne olursa olsun; bağ "bu proses bu bölümde de yapılır" demektir, çalışanın sınıfını
--         değiştirmez — BENİM SEÇİMİM, 2. turdaki "bağlı proseste parça başı = çelişki" kuralının yerine; çoklu bağla o kural her bağlı
--         proseste parça başı çalışanı belirsize düşürürdü).
--   * Eski (M4-2'den önceki, eki olmayan) kayıt ve belirsiz kayıt: stk2_iscilik_sinif_dogrula ile tek tek, gerekçeli açık doğrulama.
--   * Yetki: yeni anahtar hakedis.sinif_yonet (+ Üretim ve Cari görüntüleme) — BENİM SEÇİMİM; hazırlama yetkisi sınıf yönetemez,
--     sınıf yöneten taslak hazırlayamaz.
--
-- UYGUNLUK (ZORUNLU, 229 7. sürüm): taslağa yalnız stk2_a4_hakedise_uygun true (iptalsiz ve 'sabit') kayıt girer — dilim 1'in işlevi TEK
--   kaynaktır, kural kopyalanmaz (stk2_a4h_engel onu çağırır). Üstüne: sınıf 'fason' ya da 'parca_basi' (maaşlı bölüm ve belirsiz M2431),
--   birim + miktar adımı sabit ve teslim adedi adıma oturuyor (M2436). tanimsiz / cakismali / ucretsiz / iptal → M2430.
--
-- KİLİT SIRASI (231 §3.7; teslim geri alma yolu kaydı kilitleyip sonra taslağa dokunduğu için HER yol aynı sırayı izler):
--   işçilik kaydı(ları) kimlik sırasıyla FOR UPDATE → taslak başlığı FOR UPDATE → satır.
--   Teslim geri alma: stk2_uretim_islem → (M4 stk2_a4_teslim_iptal) işçilik kaydı → (bu dosya stk2_a4h_kayit_iptal) başlık → satır.
--   Gözden geçirme yalnız başlığı kilitler (kayda dokunmaz; döngü oluşmaz).
--
-- YAZMA DÖNÜŞLERİ VE İLETİLER TUTAR TAŞIMAZ (A4-O6). Tutar yalnız okuma işlevlerinde, ücret görme yetkisiyle.

begin;

-- ───────────────────────────── ÖNKOŞUL ─────────────────────────────
do $$
declare
  ad text;
  v_iz text;
begin
  if to_regclass('public.stk2_iscilik_kayit') is null or to_regprocedure('public.stk2_a4_hakedise_uygun(text)') is null then
    raise exception 'M4-2 önkoşulu: A4 dilim 1 (M4-mali.sql) kurulu değil — kurulum yapılmadı';
  end if;
  if to_regclass('public.urun_stok_ayar') is null or to_regclass('public.birim') is null then
    raise exception 'M4-2 önkoşulu: urun_stok_ayar / birim (A1) bulunamadı — kurulum yapılmadı';
  end if;
  foreach ad in array array['stk2_hakedis', 'stk2_hakedis_satir', 'stk2_hakedis_iz', 'stk2_hakedis_istek', 'stk2_a4h_denetim_v',
      'stk2_calisan_sinif', 'stk2_bolum_proses', 'stk2_iscilik_sinif', 'stk2_iscilik_sinif_istisna'] loop
    if to_regclass('public.' || ad) is not null then
      raise exception 'M4-2 önkoşulu: % zaten var — kurulum yapılmadı (önce geri al dosyasını çalıştırın ya da durumu inceleyin)', ad;
    end if;
  end loop;
  select md5(string_agg(pg_get_functiondef(p.oid), chr(10) order by p.oid::regprocedure::text collate "C")) into v_iz
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'stk2%';
  if v_iz is distinct from 'b47eb0e74834f78293c1cc3339f23236' then
    raise exception 'M4-2 önkoşulu: A1–A4 işlevleri beklenen sürümde değil (parmak izi %) — kurulum yapılmadı', v_iz;
  end if;
end $$;

-- ───────────────────────────── 1. TABLOLAR ─────────────────────────────
-- Taslak başlığı. Silinmez. surum her değişiklikte bir artar: ekran gördüğü sürümü geri gönderir, farklıysa yazma yok (M2434 — bayat ekran).
create table public.stk2_hakedis (
  id text primary key default ('hkd-' || replace(gen_random_uuid()::text, '-', '')),
  istek text not null unique,
  personel_id text not null check (btrim(personel_id) <> ''),
  donem_bas date not null,
  donem_bit date not null,
  durum text not null default 'taslak' check (durum in ('taslak', 'iptal')),
  degisti boolean not null default false,
  degisti_neden text,
  surum int not null default 1 check (surum >= 1),
  olusturan uuid default auth.uid(),
  olusturma timestamptz not null default now(),
  guncelleme timestamptz not null default now(),
  iptal_zamani timestamptz,
  iptal_eden uuid,
  iptal_gerekce text,
  check (donem_bit >= donem_bas),
  check (degisti = (degisti_neden is not null)),
  check ((durum = 'iptal') = (iptal_zamani is not null)),
  check (durum <> 'iptal' or (iptal_gerekce is not null and btrim(iptal_gerekce) <> ''))
);
create index stk2_hakedis_personel on public.stk2_hakedis (personel_id) where durum = 'taslak';

-- Taslak satırı: bir işçilik kaydından ayrılan pay. birim_ucret kayıttan kopyadır (dondurulmuş; değişmez). Etkin pay = durum 'gecerli'.
-- Aynı taslakta aynı kayıt bir kez etkin olur (miktar değişikliği = çıkar + yeniden ekle; ikisi de izde).
create table public.stk2_hakedis_satir (
  id text primary key default ('hks-' || replace(gen_random_uuid()::text, '-', '')),
  hakedis_id text not null references public.stk2_hakedis (id),
  kayit_id text not null references public.stk2_iscilik_kayit (id),
  miktar numeric not null check (miktar > 0),
  birim_ucret numeric not null check (birim_ucret > 0),
  tutar numeric not null check (tutar >= 0 and tutar = round(tutar, 2)),
  son_parca boolean not null,
  sinirlandi boolean not null default false,   -- ara parça, para kuralıyla yuvarlanmış değeri kalan kaynak tutarını aştığı için kalanla sınırlandı
  donem_disi boolean not null,
  donem_disi_gerekce text,
  durum text not null default 'gecerli' check (durum in ('gecerli', 'cikarildi', 'dustu', 'taslak_iptal')),
  cikis_gerekce text,
  olusturma timestamptz not null default now(),
  guncelleme timestamptz not null default now(),
  check (donem_disi = (donem_disi_gerekce is not null and btrim(donem_disi_gerekce) <> '')),
  check (durum <> 'cikarildi' or (cikis_gerekce is not null and btrim(cikis_gerekce) <> ''))
);
create unique index stk2_hakedis_satir_tek on public.stk2_hakedis_satir (hakedis_id, kayit_id) where durum = 'gecerli';
create index stk2_hakedis_satir_kayit on public.stk2_hakedis_satir (kayit_id) where durum = 'gecerli';

-- İz: her olay eklenir, değişmez, silinmez. Teslim geri almayla düşen pay da iz bırakır (istek yok, gerekçe sistem metni).
create table public.stk2_hakedis_iz (
  id bigserial primary key,
  hakedis_id text not null references public.stk2_hakedis (id),
  satir_id text references public.stk2_hakedis_satir (id),
  istek text,
  olay text not null check (olay in ('ac', 'satir_ekle', 'satir_cikar', 'satir_dustu', 'gozden_gecir', 'iptal')),
  eski jsonb,
  yeni jsonb,
  gerekce text,
  yapan uuid default auth.uid(),
  zaman timestamptz not null default now(),
  check (olay not in ('satir_cikar', 'iptal', 'satir_dustu') or (gerekce is not null and btrim(gerekce) <> ''))
);

-- İstek defteri (dilim 1 kalıbı; ayrı tablo — stk2_ucret_istek'in işlem listesi dilim 1'de sabittir, değiştirilmez).
create table public.stk2_hakedis_istek (
  istek text primary key,
  islem text not null check (islem in ('hakedis_ac', 'hakedis_satir_ekle', 'hakedis_satir_cikar', 'hakedis_iptal', 'hakedis_gozden_gecir',
    'calisan_sinif_tanimla', 'calisan_sinif_kaldir', 'bolum_proses_bagla', 'bolum_proses_kaldir', 'iscilik_sinif_dogrula')),
  ozet text not null,
  sonuc jsonb not null,
  kullanici uuid default auth.uid(),
  zaman timestamptz not null default now()
);

-- Çalışanın ücretlendirme sınıfı (Ö-1 kararı). Kimlik = cari kimliği. Geçmişli: değişiklik yeni satır (onceki_id zinciri) + eskinin geçersiz
-- kılınması, aynı işlemde; kaldırma yalnız geçersiz kılma. Silinmez. Bir çalışanın aynı anda en çok bir geçerli sınıfı olur.
-- Maaşlı bölümde bölüm kimliği zorunlu (Tanımlar bolumler[].id; tanımlamada var olduğu denetlenir).
create table public.stk2_calisan_sinif (
  id text primary key default ('cs-' || replace(gen_random_uuid()::text, '-', '')),
  istek text not null unique,
  cari_id text not null references public.cariler (id),
  sinif text not null check (sinif in ('fason', 'parca_basi', 'maasli_bolum')),
  bolum_id text,
  onceki_id text unique references public.stk2_calisan_sinif (id),
  gerekce text,
  olusturan uuid default auth.uid(),
  olusturma timestamptz not null default now(),
  gecersiz_zamani timestamptz,
  gecersiz_eden uuid,
  gecersiz_gerekce text,
  check ((sinif = 'maasli_bolum') = (bolum_id is not null)),
  check ((gecersiz_zamani is null) = (gecersiz_gerekce is null)),
  check (gecersiz_gerekce is null or btrim(gecersiz_gerekce) <> ''),
  check (onceki_id is null or (gerekce is not null and btrim(gerekce) <> ''))
);
create unique index stk2_calisan_sinif_gecerli on public.stk2_calisan_sinif (cari_id) where gecersiz_zamani is null;

-- Bölüm–proses bağı KİMLİKLE (Model 1'deki ada dayalı bolumler[].prosesler yerine). ÇOKLU: bir proses aynı anda birden çok bölüme bağlı
-- olabilir; aynı (bölüm, proses) çiftinin en çok bir geçerli satırı olur. Değişiklik = kaldır + bağla (her biri ayrı istek, izde ayrı satır).
-- Geçmişli, silinmez.
create table public.stk2_bolum_proses (
  id text primary key default ('bp-' || replace(gen_random_uuid()::text, '-', '')),
  istek text not null unique,
  bolum_id text not null check (btrim(bolum_id) <> ''),
  adim_turu text not null check (adim_turu in ('proses', 'ara_proses')),
  proses_id text not null check (btrim(proses_id) <> ''),
  gerekce text,
  olusturan uuid default auth.uid(),
  olusturma timestamptz not null default now(),
  gecersiz_zamani timestamptz,
  gecersiz_eden uuid,
  gecersiz_gerekce text,
  check ((gecersiz_zamani is null) = (gecersiz_gerekce is null)),
  check (gecersiz_gerekce is null or btrim(gecersiz_gerekce) <> '')
);
create unique index stk2_bolum_proses_gecerli on public.stk2_bolum_proses (adim_turu, proses_id, bolum_id) where gecersiz_zamani is null;

-- İşçilik kaydının TESLİMDE yazılan eki (M4'ün tablosu ve işlevleri değiştirilmez; ek, kaydın yazıldığı işlemde AFTER INSERT ile doğar).
--   birim_id / miktar_adim : üretilen ürünün o anki yeni stok ayarı (ana birim; adım ya da 10^-ondalık). Sonra değişen ayar ekini değiştirmez.
--   para_birimi            : ücret tanımları yalnız TRY (M4 stk2_ucret_tanim kısıtı); yuvarlama kuralı bu alana göre seçilir.
--   sinif / sinif_kaynak   : 'usta_rol' (iş fason rolüyle verildi), 'calisan_sinif' (çalışanın geçerli sınıfı), 'dogrulama' (açık doğrulama).
--   belirsiz_neden         : teslimde sınıf belirlenemediyse neden (sinif_tanimsiz | celiski_fason_rol | celiski_bolum_proses |
--                            bolum_proses_tanimsiz); doğrulamadan sonra da GEÇMİŞ olarak kalır.
--   proses_bolumleri       : prosesin teslim anındaki GEÇERLİ bağlarının bölümleri (sıralı; bağ yoksa boş dizi) — iş bağlamının kaydı.
--   bolum_proses_id        : maaşlı bölüm sınıfında çalışanın bölümünü prosese bağlayan bağın kimliği (eşleşme kanıtı).
--   teslimde               : true = teslim anında yazıldı; false = M4-2'den önceki kayda açık doğrulamayla sonradan yazıldı.
-- Normal yolla değişmez; tek istisna: BOŞ alanın açık doğrulamayla doldurulması (stk2_iscilik_sinif_dogrula). Dolu alan ve doğrulanmış ek
-- normal doğrulamayla değişmez; yanlış doğrulamanın gerekçeli düzeltme yolu ileride ayrı tanımlanacak (ek yerinde değişmez; düzeltme ayrı kayıt).
create table public.stk2_iscilik_sinif (
  kayit_id text primary key references public.stk2_iscilik_kayit (id),
  birim_id text references public.birim (id),
  miktar_adim numeric check (miktar_adim > 0 and miktar_adim = round(miktar_adim, 6)),
  para_birimi text not null default 'TRY' check (para_birimi = 'TRY'),
  sinif text check (sinif in ('fason', 'parca_basi', 'maasli_bolum')),
  sinif_kaynak text check (sinif_kaynak in ('usta_rol', 'calisan_sinif', 'dogrulama')),
  calisan_sinif_id text references public.stk2_calisan_sinif (id),
  bolum_id text,
  proses_bolumleri text[] not null default '{}',
  bolum_proses_id text references public.stk2_bolum_proses (id),
  belirsiz_neden text check (belirsiz_neden in ('sinif_tanimsiz', 'celiski_fason_rol', 'celiski_bolum_proses', 'bolum_proses_tanimsiz')),
  teslimde boolean not null,
  olusturma timestamptz not null default now(),
  dogrulama_zamani timestamptz,
  dogrulayan uuid,
  dogrulama_gerekce text,
  check ((birim_id is null) = (miktar_adim is null)),
  check ((sinif is null) = (sinif_kaynak is null)),
  check (sinif is not null or belirsiz_neden is not null),
  check (sinif is distinct from 'maasli_bolum' or bolum_id is not null),
  check (bolum_proses_id is null or sinif_kaynak = 'calisan_sinif' and sinif = 'maasli_bolum'),
  check ((dogrulama_zamani is null) = (dogrulama_gerekce is null)),
  check (dogrulama_gerekce is null or btrim(dogrulama_gerekce) <> ''),
  check (sinif_kaynak is distinct from 'dogrulama' or dogrulama_zamani is not null),
  check (teslimde or dogrulama_zamani is not null)
);

-- 4. tur (kullanıcı, 14 Aralık: "Maaşlı doğrulamada bölüm normalde teslim anındaki iş bağlamından seçilsin. O bağlam eksik veya yanlışsa kayıt
-- çıkmazda kalmasın: yalnız sınıf yönetimi yetkisiyle, zorunlu gerekçe ve ayrı düzeltme iziyle farklı bölüm seçilebilsin. Eski anlık kayıt
-- değiştirilmesin."): BAĞLAM DIŞI BÖLÜM İZİ. Maaşlı doğrulamada seçilen bölüm teslim ekinin proses_bolumleri'nde (teslim anındaki iş bağlamı)
-- yoksa — bağlam boşsa (bağsız proses / M4-2 öncesi eski kayıt) ya da bağlam o kişinin gerçek bölümünü içermiyorsa — doğrulama yalnız açık
-- "bağlam dışı" işareti + AYRI gerekçeyle yapılır ve bu tabloya bir satır yazılır. Ek'in proses_bolumleri (anlık kayıt) DEĞİŞMEZ; tablo
-- teslim bağlamının o anki kopyasını ayrıca saklar (karşılaştırma ve denetim için). Ekleme-yalnız: güncelleme / silme yok. Kayıt başına en çok
-- bir satır (doğrulama tek seferdir). Tutar / ücret yok.
create table public.stk2_iscilik_sinif_istisna (
  id text primary key default ('bi-' || replace(gen_random_uuid()::text, '-', '')),
  istek text not null unique,
  kayit_id text not null unique references public.stk2_iscilik_sinif (kayit_id),
  bolum_id text not null check (btrim(bolum_id) <> ''),
  teslim_proses_bolumleri text[] not null,
  gerekce text not null check (btrim(gerekce) <> ''),
  yapan uuid default auth.uid(),
  zaman timestamptz not null default now(),
  check (not (bolum_id = any (teslim_proses_bolumleri)))
);

-- Yazma koruması: yalnız bu dosyanın işlevleri yazar (işlem içi bayrak stk2.a4h). Silme yok. Güncelleme yalnız izinli geçişler:
--   başlık  : değişmez sütunlar (kimlik, istek, kişi, dönem, hazırlayan, oluşturma) aynı; iptal edilmiş başlık değişmez; sürüm tam bir artar.
--   satır   : yalnız 'gecerli' → çıkarıldı / düştü / taslak iptal (bir kez); pay, ücret, tutar değişmez.
--   iz, istek: değişmez.
create function public.stk2_a4h_yazma_koru() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if coalesce(current_setting('stk2.a4h', true), '') <> '1' then
    raise exception '% tablosuna doğrudan yazılamaz (yalnız hakediş taslağı işlevleri yazar) — kayıt yapılmadı', tg_table_name using errcode = 'M2425';
  end if;
  if tg_op = 'DELETE' then
    raise exception '% satırı silinemez — kayıt yapılmadı', tg_table_name using errcode = 'M2425';
  end if;
  if tg_op = 'UPDATE' then
    if tg_table_name = 'stk2_hakedis' then
      if old.durum <> 'taslak' or new.surum <> old.surum + 1
         or (new.id, new.istek, new.personel_id, new.donem_bas, new.donem_bit, new.olusturan, new.olusturma)
            is distinct from (old.id, old.istek, old.personel_id, old.donem_bas, old.donem_bit, old.olusturan, old.olusturma) then
        raise exception 'Hakediş taslağı bu şekilde değiştirilemez — kayıt yapılmadı' using errcode = 'M2425';
      end if;
    elsif tg_table_name = 'stk2_hakedis_satir' then
      if old.durum <> 'gecerli' or new.durum = 'gecerli'
         or (to_jsonb(new) - array['durum', 'cikis_gerekce', 'guncelleme']) is distinct from (to_jsonb(old) - array['durum', 'cikis_gerekce', 'guncelleme']) then
        raise exception 'Hakediş satırı bu şekilde değiştirilemez (yalnız geçerli → çıkarıldı / düştü / taslak iptal) — kayıt yapılmadı' using errcode = 'M2425';
      end if;
    elsif tg_table_name in ('stk2_calisan_sinif', 'stk2_bolum_proses') then
      -- Yalnız geçerli satırın bir kez geçersiz kılınması; içerik değişmez (değişiklik = yeni satır).
      if old.gecersiz_zamani is not null or (to_jsonb(new) - array['gecersiz_zamani', 'gecersiz_eden', 'gecersiz_gerekce'])
         is distinct from (to_jsonb(old) - array['gecersiz_zamani', 'gecersiz_eden', 'gecersiz_gerekce']) then
        raise exception '% satırı değiştirilemez (değişiklik yeni satırla; yalnız geçerli satır bir kez geçersiz kılınır) — kayıt yapılmadı', tg_table_name
          using errcode = 'M2425';
      end if;
    elsif tg_table_name = 'stk2_iscilik_sinif' then
      -- Teslim eki: dolu alan değişmez; boş alan yalnız açık doğrulamayla dolar; doğrulanmış ek normal yolla değişmez (düzeltme yolu ileride).
      if old.dogrulama_zamani is not null or new.dogrulama_zamani is null
         or exists (select 1 from jsonb_each(to_jsonb(old)) o where o.value <> 'null'::jsonb and o.value is distinct from to_jsonb(new) -> o.key)
         or exists (select 1 from jsonb_each(to_jsonb(new)) n where to_jsonb(old) -> n.key = 'null'::jsonb and n.value <> 'null'::jsonb
                      and n.key not in ('sinif', 'sinif_kaynak', 'bolum_id', 'birim_id', 'miktar_adim', 'dogrulama_zamani', 'dogrulayan', 'dogrulama_gerekce')) then
        raise exception 'İşçilik kaydının teslim eki değiştirilemez (yalnız boş alan açık doğrulamayla dolar; doğrulanmış ek normal yolla değişmez) — kayıt yapılmadı' using errcode = 'M2425';
      end if;
    else
      raise exception '% satırı değiştirilemez — kayıt yapılmadı', tg_table_name using errcode = 'M2425';
    end if;
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;

create trigger stk2_a4h_yazma_koru before insert or update or delete on public.stk2_hakedis
  for each row execute function public.stk2_a4h_yazma_koru();
create trigger stk2_a4h_yazma_koru before insert or update or delete on public.stk2_hakedis_satir
  for each row execute function public.stk2_a4h_yazma_koru();
create trigger stk2_a4h_yazma_koru before insert or update or delete on public.stk2_hakedis_iz
  for each row execute function public.stk2_a4h_yazma_koru();
create trigger stk2_a4h_yazma_koru before insert or update or delete on public.stk2_hakedis_istek
  for each row execute function public.stk2_a4h_yazma_koru();
create trigger stk2_a4h_yazma_koru before insert or update or delete on public.stk2_calisan_sinif
  for each row execute function public.stk2_a4h_yazma_koru();
create trigger stk2_a4h_yazma_koru before insert or update or delete on public.stk2_bolum_proses
  for each row execute function public.stk2_a4h_yazma_koru();
create trigger stk2_a4h_yazma_koru before insert or update or delete on public.stk2_iscilik_sinif
  for each row execute function public.stk2_a4h_yazma_koru();
create trigger stk2_a4h_yazma_koru before insert or update or delete on public.stk2_iscilik_sinif_istisna
  for each row execute function public.stk2_a4h_yazma_koru();

-- ───────────────────────────── 2. YARDIMCILAR ─────────────────────────────
-- Yetki (K-H1): sıra hazırla → ücret görme → işçilik belgesi (Üretim + Cari görüntüleme). Okuma ve yazma aynı kuralı kullanır.
create function public.stk2_a4h_yetki() returns void
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform public.stk2_yetki(array['hakedis'], 'hazirla');
  perform public.stk2_yetki(array['ucret'], 'gor');
  perform public.stk2_a4_iscilik_belge();
end $$;

-- İSTEK DEFTERİ. Her yazma ucu ÖNCE yetkiyi, SONRA bunu çağırır (4. tur düzeltmesi, ekran sınaması H2E-Y): önce defter okunuyordu — yetkisiz
-- kullanıcı başkasının istek kimliğini aynı içerikle gönderince yazma olmadan ilk sonucu 200 ile alıyordu (sonuç sızıntısı, yanıltıcı başarı).
create function public.stk2_a4h_istek(p jsonb, p_islem text, p_alanlar text[]) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_istek text;
  v_var public.stk2_hakedis_istek;
  v_anahtar text;
begin
  if p is null or jsonb_typeof(p) <> 'object' then raise exception 'Yük nesne olmalı' using errcode = 'M2420'; end if;
  select string_agg(k, ', ') into v_anahtar from jsonb_object_keys(p) k where not (k = any (p_alanlar || array['istek']));
  if v_anahtar is not null then
    raise exception 'Tanınmayan alan: % — istek reddedildi (sessizce yok sayılmaz)', v_anahtar using errcode = 'M2420';
  end if;
  v_istek := btrim(coalesce(p ->> 'istek', ''));
  if v_istek = '' then raise exception 'İstek kimliği zorunlu' using errcode = 'M2420'; end if;
  perform pg_advisory_xact_lock(hashtextextended('stk2a4h:' || v_istek, 0));
  select * into v_var from public.stk2_hakedis_istek where istek = v_istek;
  if found then
    -- SAHİPLİK (kabul öncesi tur): kayıtlı sonuç yalnız isteği yazan kullanıcıya döner (dilim 1 stk2_a4_istek ile aynı kural).
    if auth.uid() is not null and v_var.kullanici is distinct from auth.uid() then
      raise exception 'Bu istek kimliği başka bir kullanıcıya ait (%) — sonuç döndürülmedi, kayıt yapılmadı', v_istek using errcode = 'M2426';
    end if;
    if v_var.islem = p_islem and v_var.ozet = md5((p - 'istek')::text) then return v_var.sonuc; end if;
    raise exception 'Aynı istek kimliği farklı içerikle geldi (%) — kayıt yapılmadı', v_istek using errcode = 'M2426';
  end if;
  return null;
end $$;

create function public.stk2_a4h_istek_kapat(p jsonb, p_islem text, p_sonuc jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform set_config('stk2.a4h', '1', true);
  insert into public.stk2_hakedis_istek (istek, islem, ozet, sonuc) values (btrim(p ->> 'istek'), p_islem, md5((p - 'istek')::text), p_sonuc);
  return p_sonuc;
end $$;

create function public.stk2_a4h_metin(p jsonb, p_alan text, p_ad text) returns text
language plpgsql immutable set search_path = public, pg_temp as $$
declare
  v text := nullif(btrim(coalesce(p ->> p_alan, '')), '');
begin
  if v is null then raise exception '% zorunlu', p_ad using errcode = case when p_alan = 'gerekce' then 'M2424' else 'M2420' end; end if;
  return v;
end $$;

create function public.stk2_a4h_surum(p jsonb) returns int
language plpgsql immutable set search_path = public, pg_temp as $$
begin
  if jsonb_typeof(p -> 'surum') is distinct from 'number' then
    raise exception 'Ekranın gördüğü taslak sürümü (surum) zorunlu' using errcode = 'M2420';
  end if;
  return (p ->> 'surum')::int;
exception when invalid_text_representation or numeric_value_out_of_range then
  raise exception 'surum tam sayı olmalı' using errcode = 'M2420';
end $$;

-- Teslim günü (K-H2): atölyenin yerel günü.
create function public.stk2_a4h_gun(p_zaman timestamptz) returns date
language sql immutable set search_path = public, pg_temp as $$
  select (p_zaman at time zone 'Europe/Istanbul')::date
$$;

-- Bir kayıt neden alınamaz? null = alınabilir. Sıra: dilim 1 uygunluğu (TEK kaynak) → teslim eki var mı → sınıf (fason / parça başı) →
-- birim + miktar adımı sabit mi → teslim adedi adıma oturuyor mu.
create function public.stk2_a4h_engel(p_kayit text) returns text
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  k public.stk2_iscilik_kayit;
  s public.stk2_iscilik_sinif;
begin
  select * into k from public.stk2_iscilik_kayit where id = p_kayit;
  if not found then return 'yok'; end if;
  if not public.stk2_a4_hakedise_uygun(k.id) then
    return case when k.iptal then 'iptal' else k.durum end;   -- tanimsiz | cakismali | ucretsiz
  end if;
  select * into s from public.stk2_iscilik_sinif where kayit_id = k.id;
  if not found then return 'sinif_dogrulanmamis'; end if;
  if s.sinif is null then return s.belirsiz_neden; end if;
  if s.sinif = 'maasli_bolum' then return 'maasli_bolum'; end if;
  if s.miktar_adim is null then return 'birim_tanimsiz'; end if;
  if mod(k.adet, s.miktar_adim) <> 0 then return 'adim_uyumsuz'; end if;
  return null;
end $$;

create function public.stk2_a4h_engel_kodu(p_engel text) returns text
language sql immutable set search_path = public, pg_temp as $$
  select case when p_engel in ('sinif_dogrulanmamis', 'sinif_tanimsiz', 'celiski_fason_rol', 'celiski_bolum_proses', 'bolum_proses_tanimsiz', 'maasli_bolum') then 'M2431'
              when p_engel in ('birim_tanimsiz', 'adim_uyumsuz') then 'M2436' else 'M2430' end
$$;

create function public.stk2_a4h_engel_metni(p_engel text) returns text
language sql immutable set search_path = public, pg_temp as $$
  select case p_engel
    when 'iptal' then 'teslim geri alınmış'
    when 'tanimsiz' then 'ücret tanımsız — önce E3''te tamamlanmalı'
    when 'cakismali' then 'ücret çakışmalı — önce E3''te çözülmeli'
    when 'ucretsiz' then 'ücretsiz — kapandı (hakedişe girmez)'
    when 'sinif_dogrulanmamis' then 'ücretlendirme sınıfı ve birim teslimde sabitlenmemiş (eski kayıt) — açık doğrulama gerekir, tahminle sınıflandırılmaz'
    when 'sinif_tanimsiz' then 'çalışanın ücretlendirme sınıfı teslim anında tanımsızdı — açık doğrulama gerekir, tahminle sınıflandırılmaz'
    when 'celiski_fason_rol' then 'iş verilirkenki rol (fason / personel) ile çalışanın ücretlendirme sınıfı çelişiyor — açık doğrulama gerekir'
    when 'celiski_bolum_proses' then 'maaşlı bölüm çalışanının bölümü, prosesin bağlı olduğu bölümler arasında değil — hangi bölümün işi olduğu tahmin edilmez; açık doğrulama gerekir'
    when 'bolum_proses_tanimsiz' then 'maaşlı bölüm çalışanı, hiçbir bölüme bağlanmamış proseste çalıştı — bölüm işi mi değil mi tahmin edilmez; açık doğrulama gerekir'
    when 'maasli_bolum' then 'maaşlı bölüm işi — bu hakedişe girmez'
    when 'birim_tanimsiz' then 'birim / miktar adımı teslimde sabitlenmemiş — açık doğrulama gerekir'
    when 'adim_uyumsuz' then 'teslim adedi, teslimde sabitlenen miktar adımına oturmuyor'
    when 'yok' then 'işçilik kaydı bulunamadı'
    else p_engel end
$$;

-- Para biriminin belirlenmiş yuvarlama kuralı (kullanıcı, 2. tur). TRY: 2 ondalık, yarım yukarı (PostgreSQL numeric round: yarım sıfırdan
-- uzağa; tutarlar pozitif) — M4'te kayıt tutarının kuralıyla (round(adet × birim, 2)) AYNI. Tanımsız para birimi → hata (sessiz varsayım yok).
create function public.stk2_a4h_para_yuvarla(p_tutar numeric, p_para text) returns numeric
language plpgsql immutable set search_path = public, pg_temp as $$
begin
  if p_para = 'TRY' then return round(p_tutar, 2); end if;
  raise exception 'Para birimi % için yuvarlama kuralı tanımlı değil — kayıt yapılmadı', coalesce(p_para, '(boş)') using errcode = 'M2437';
end $$;

-- Sınıf / bağ / doğrulama yetkisi (BENİM SEÇİMİM): hakedis.sinif_yonet + Üretim ve Cari görüntüleme (işçilik belge kuralı).
create function public.stk2_a4h_sinif_yetki() returns void
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform public.stk2_yetki(array['hakedis'], 'sinif_yonet');
  perform public.stk2_a4_iscilik_belge();
end $$;

-- Bölüm Tanımlar'da var mı (kimlikle) / adı (yalnız gösterim).
create function public.stk2_a4h_bolum_ad(p_id text) returns text
language sql stable security definer set search_path = public, pg_temp as $$
  select min(x ->> 'ad') from public.tanimlar t,
    jsonb_array_elements(case when jsonb_typeof(t.veri -> 'bolumler') = 'array' then t.veri -> 'bolumler' else '[]'::jsonb end) x
  where x ->> 'id' = p_id
$$;
create function public.stk2_a4h_bolum_var(p_id text) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from public.tanimlar t,
    jsonb_array_elements(case when jsonb_typeof(t.veri -> 'bolumler') = 'array' then t.veri -> 'bolumler' else '[]'::jsonb end) x
    where x ->> 'id' = p_id)
$$;

-- Kaydın etkin dağılımı: taslaklardaki etkin pay (miktar, tutar). Kesin hakediş dilim 3'te eklenecek; formül şimdiden "taslak + kesin".
create function public.stk2_a4h_dagilim(p_kayit text, out taslakta numeric, out kesin numeric, out dolu_tutar numeric)
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(sum(s.miktar), 0), 0::numeric, coalesce(sum(s.tutar), 0)
    from public.stk2_hakedis_satir s join public.stk2_hakedis h on h.id = s.hakedis_id
   where s.kayit_id = p_kayit and s.durum = 'gecerli' and h.durum = 'taslak'
$$;

-- Parça tutarı (K-H5, 2. tur). Kaydı tamamlayan parça (bu pay + dolu = adet) kalanı alır (kuruş farkı burada kapanır). Ara parça = para
-- kuralıyla yuvarlanmış (miktar × birim); kalan kaynak tutarını (kaynak − bugün etkin diğer parçalar) AŞAMAZ — aşarsa kalanla sınırlanır
-- (sinirlandi). Çıkarma / iptal toplamı yalnız azaltır ve sınır her eklemede kilit altında yeniden hesaplanır → Σ ≤ kaynak her an.
create function public.stk2_a4h_parca(p_adet numeric, p_birim numeric, p_tutar numeric, p_miktar numeric, p_dolu_miktar numeric, p_dolu_tutar numeric,
  p_para text, out tutar numeric, out son_parca boolean, out sinirlandi boolean)
language plpgsql immutable set search_path = public, pg_temp as $$
declare
  v_kalan numeric := p_tutar - p_dolu_tutar;
  v_ham numeric;
begin
  if v_kalan < 0 then
    raise exception 'Kaynak tutar zaten aşılmış — kayıt yapılmadı (denetim hatası)' using errcode = 'M2437';
  end if;
  son_parca := (p_miktar + p_dolu_miktar = p_adet);
  sinirlandi := false;
  if son_parca then
    tutar := v_kalan;
  else
    v_ham := public.stk2_a4h_para_yuvarla(p_miktar * p_birim, p_para);
    sinirlandi := v_ham > v_kalan;
    tutar := least(v_ham, v_kalan);
  end if;
end $$;

-- Miktar: sayı, > 0, teslimde sabitlenen miktar adımının tam katı (K-H5, 2. tur). Yuvarlanmaz; iletide en yakın iki geçerli değer.
create function public.stk2_a4h_miktar(p jsonb, p_adim numeric) returns numeric
language plpgsql immutable set search_path = public, pg_temp as $$
declare
  v numeric;
begin
  if jsonb_typeof(p -> 'miktar') is distinct from 'number' then raise exception 'Miktar sayı olmalı' using errcode = 'M2420'; end if;
  v := (p ->> 'miktar')::numeric;
  if v <= 0 then raise exception 'Miktar sıfırdan büyük olmalı' using errcode = 'M2432'; end if;
  if mod(v, p_adim) <> 0 then
    raise exception 'Miktar %, teslimde sabitlenen miktar adımının (%) katı değil — yuvarlanmaz; en yakın geçerli değerler % / %',
      trim_scale(v), trim_scale(p_adim), coalesce(nullif(trim_scale(floor(v / p_adim) * p_adim), 0)::text, '—'), trim_scale(ceil(v / p_adim) * p_adim)
      using errcode = 'M2436';
  end if;
  return v;
end $$;

-- ───────────────────────────── 3. YAZMA İŞLEVLERİ ─────────────────────────────
-- TASLAK AÇ. Yük: {istek, personel_id, donem_bas, donem_bit} (tarih 'YYYY-AA-GG'). Dönüş: {hakedis_id, surum, istek}.
create function public.stk2_hakedis_taslak_ac(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_onceki jsonb;
  v_kisi text;
  v_bas date;
  v_bit date;
  v_id text;
begin
  perform public.stk2_a4h_yetki();
  v_onceki := public.stk2_a4h_istek(p, 'hakedis_ac', array['personel_id', 'donem_bas', 'donem_bit']);
  if v_onceki is not null then return v_onceki; end if;
  v_kisi := public.stk2_a4h_metin(p, 'personel_id', 'Çalışan (personel_id)');
  begin
    v_bas := (p ->> 'donem_bas')::date;
    v_bit := (p ->> 'donem_bit')::date;
  exception when others then
    raise exception 'Dönem tarihleri YYYY-AA-GG olmalı' using errcode = 'M2420';
  end;
  if v_bas is null or v_bit is null then raise exception 'Dönem başlangıcı ve bitişi zorunlu' using errcode = 'M2420'; end if;
  if v_bit < v_bas then raise exception 'Dönem bitişi başlangıçtan önce olamaz' using errcode = 'M2420'; end if;
  if not exists (select 1 from public.cariler c where c.id = v_kisi) then
    raise exception 'Çalışan bulunamadı: %', v_kisi using errcode = 'M2433';
  end if;
  perform set_config('stk2.a4h', '1', true);
  insert into public.stk2_hakedis (istek, personel_id, donem_bas, donem_bit) values (btrim(p ->> 'istek'), v_kisi, v_bas, v_bit) returning id into v_id;
  insert into public.stk2_hakedis_iz (hakedis_id, istek, olay, yeni)
    values (v_id, btrim(p ->> 'istek'), 'ac', jsonb_build_object('personel_id', v_kisi, 'donem_bas', v_bas, 'donem_bit', v_bit));
  return public.stk2_a4h_istek_kapat(p, 'hakedis_ac', jsonb_build_object('hakedis_id', v_id, 'surum', 1, 'istek', btrim(p ->> 'istek')));
end $$;

-- SATIR EKLE. Yük: {istek, hakedis_id, surum, kayit_id, miktar, donem_disi_gerekce?}. Dönüş: {hakedis_id, satir_id, surum, istek} — tutar YOK.
-- İstemci tutar / birim ücret / uygunluk göndermez (tanınmayan alan M2420). Kilit: kayıt → başlık.
create function public.stk2_hakedis_satir_ekle(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_onceki jsonb;
  k public.stk2_iscilik_kayit;
  h public.stk2_hakedis;
  v_surum int;
  v_miktar numeric;
  v_engel text;
  d record;
  v_bekleyen numeric;
  v_gun date;
  v_disi_gerekce text;
  pc record;
  ek public.stk2_iscilik_sinif;
  v_satir text;
begin
  perform public.stk2_a4h_yetki();
  v_onceki := public.stk2_a4h_istek(p, 'hakedis_satir_ekle', array['hakedis_id', 'surum', 'kayit_id', 'miktar', 'donem_disi_gerekce']);
  if v_onceki is not null then return v_onceki; end if;
  v_surum := public.stk2_a4h_surum(p);
  select * into k from public.stk2_iscilik_kayit where id = p ->> 'kayit_id' for update;
  if not found then raise exception 'İşçilik kaydı bulunamadı: %', coalesce(p ->> 'kayit_id', '(boş)') using errcode = 'M2433'; end if;
  select * into h from public.stk2_hakedis where id = p ->> 'hakedis_id' for update;
  if not found then raise exception 'Hakediş taslağı bulunamadı: %', coalesce(p ->> 'hakedis_id', '(boş)') using errcode = 'M2433'; end if;
  if h.durum <> 'taslak' then raise exception 'Hakediş taslağı iptal edilmiş: % — kayıt yapılmadı', h.id using errcode = 'M2433'; end if;
  if h.surum <> v_surum then
    raise exception 'Taslak başka bir işlemle değişti (ekranın sürümü %, güncel %) — listeyi yenileyin, kayıt yapılmadı', v_surum, h.surum using errcode = 'M2434';
  end if;
  if k.personel_id is distinct from h.personel_id then
    raise exception 'İşçilik kaydı % bu taslağın çalışanına ait değil — kayıt yapılmadı', k.id using errcode = 'M2433';
  end if;
  v_engel := public.stk2_a4h_engel(k.id);
  if v_engel is not null then
    raise exception 'İşçilik kaydı % hakedişe alınamaz: % — kayıt yapılmadı', k.id, public.stk2_a4h_engel_metni(v_engel)
      using errcode = public.stk2_a4h_engel_kodu(v_engel);
  end if;
  if exists (select 1 from public.stk2_hakedis_satir s where s.hakedis_id = h.id and s.kayit_id = k.id and s.durum = 'gecerli') then
    raise exception 'İşçilik kaydı % bu taslakta zaten var — miktarı değiştirmek için satırı çıkarıp yeniden ekleyin', k.id using errcode = 'M2432';
  end if;
  select * into ek from public.stk2_iscilik_sinif where kayit_id = k.id;
  v_miktar := public.stk2_a4h_miktar(p, ek.miktar_adim);
  d := public.stk2_a4h_dagilim(k.id);
  v_bekleyen := k.adet - d.taslakta - d.kesin;
  if v_miktar > v_bekleyen then
    raise exception 'Miktar bekleyeni aşıyor (istenen %, bekleyen %; kayıt %) — kayıt yapılmadı', trim_scale(v_miktar), trim_scale(v_bekleyen), k.id
      using errcode = 'M2432';
  end if;
  v_gun := public.stk2_a4h_gun(k.olusturma);
  v_disi_gerekce := nullif(btrim(coalesce(p ->> 'donem_disi_gerekce', '')), '');
  if v_gun between h.donem_bas and h.donem_bit then
    if v_disi_gerekce is not null then
      raise exception 'Teslim dönem içinde; dönem dışı gerekçesi gönderilmemeli (kayıt %)', k.id using errcode = 'M2435';
    end if;
  elsif v_disi_gerekce is null then
    raise exception 'Teslim (%) taslağın dönemi dışında: açık seçim için dönem dışı gerekçesi zorunlu — kayıt yapılmadı', v_gun using errcode = 'M2435';
  end if;
  pc := public.stk2_a4h_parca(k.adet, k.birim_ucret, k.tutar, v_miktar, d.taslakta + d.kesin, d.dolu_tutar, ek.para_birimi);
  perform set_config('stk2.a4h', '1', true);
  insert into public.stk2_hakedis_satir (hakedis_id, kayit_id, miktar, birim_ucret, tutar, son_parca, sinirlandi, donem_disi, donem_disi_gerekce)
    values (h.id, k.id, v_miktar, k.birim_ucret, pc.tutar, pc.son_parca, pc.sinirlandi, v_disi_gerekce is not null, v_disi_gerekce) returning id into v_satir;
  update public.stk2_hakedis set surum = surum + 1, guncelleme = now() where id = h.id;
  insert into public.stk2_hakedis_iz (hakedis_id, satir_id, istek, olay, yeni, gerekce)
    values (h.id, v_satir, btrim(p ->> 'istek'), 'satir_ekle', jsonb_build_object('kayit_id', k.id, 'miktar', v_miktar, 'birim_ucret', k.birim_ucret,
      'tutar', pc.tutar, 'son_parca', pc.son_parca, 'sinirlandi', pc.sinirlandi, 'birim_id', ek.birim_id, 'miktar_adim', ek.miktar_adim,
      'ucret_sinifi', ek.sinif, 'donem_disi', v_disi_gerekce is not null), v_disi_gerekce);
  return public.stk2_a4h_istek_kapat(p, 'hakedis_satir_ekle',
    jsonb_build_object('hakedis_id', h.id, 'satir_id', v_satir, 'surum', h.surum + 1, 'istek', btrim(p ->> 'istek')));
end $$;

-- SATIR ÇIKAR. Yük: {istek, hakedis_id, surum, satir_id, gerekce}. Pay serbest kalır; satır 'cikarildi' olarak kalır (silinmez).
create function public.stk2_hakedis_satir_cikar(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_onceki jsonb;
  v_surum int;
  v_gerekce text;
  v_kayit text;
  h public.stk2_hakedis;
  s public.stk2_hakedis_satir;
begin
  perform public.stk2_a4h_yetki();
  v_onceki := public.stk2_a4h_istek(p, 'hakedis_satir_cikar', array['hakedis_id', 'surum', 'satir_id', 'gerekce']);
  if v_onceki is not null then return v_onceki; end if;
  v_surum := public.stk2_a4h_surum(p);
  v_gerekce := public.stk2_a4h_metin(p, 'gerekce', 'Gerekçe');
  select kayit_id into v_kayit from public.stk2_hakedis_satir where id = p ->> 'satir_id' and hakedis_id = p ->> 'hakedis_id';
  if not found then raise exception 'Taslak satırı bulunamadı: %', coalesce(p ->> 'satir_id', '(boş)') using errcode = 'M2433'; end if;
  perform 1 from public.stk2_iscilik_kayit where id = v_kayit for update;
  select * into h from public.stk2_hakedis where id = p ->> 'hakedis_id' for update;
  if h.durum <> 'taslak' then raise exception 'Hakediş taslağı iptal edilmiş: % — kayıt yapılmadı', h.id using errcode = 'M2433'; end if;
  if h.surum <> v_surum then
    raise exception 'Taslak başka bir işlemle değişti (ekranın sürümü %, güncel %) — listeyi yenileyin, kayıt yapılmadı', v_surum, h.surum using errcode = 'M2434';
  end if;
  select * into s from public.stk2_hakedis_satir where id = p ->> 'satir_id' for update;
  if s.durum <> 'gecerli' then
    raise exception 'Taslak satırı artık geçerli değil (%): % — kayıt yapılmadı', s.durum, s.id using errcode = 'M2433';
  end if;
  perform set_config('stk2.a4h', '1', true);
  update public.stk2_hakedis_satir set durum = 'cikarildi', cikis_gerekce = v_gerekce, guncelleme = now() where id = s.id;
  update public.stk2_hakedis set surum = surum + 1, guncelleme = now() where id = h.id;
  insert into public.stk2_hakedis_iz (hakedis_id, satir_id, istek, olay, eski, gerekce)
    values (h.id, s.id, btrim(p ->> 'istek'), 'satir_cikar', jsonb_build_object('kayit_id', s.kayit_id, 'miktar', s.miktar, 'tutar', s.tutar), v_gerekce);
  return public.stk2_a4h_istek_kapat(p, 'hakedis_satir_cikar',
    jsonb_build_object('hakedis_id', h.id, 'satir_id', s.id, 'surum', h.surum + 1, 'istek', btrim(p ->> 'istek')));
end $$;

-- TASLAK İPTAL (K-H4). Yük: {istek, hakedis_id, surum, gerekce}. Fiziksel silme yok; etkin satırlar 'taslak_iptal', pay serbest.
-- Kilit: taslağın etkin satırlarının kayıtları kimlik sırasıyla → başlık. Kayıt kilitleri ile başlık kilidi arasında eklenen satır başlığın
-- sürümünü artırır → sürüm denetimi (M2434) yakalar; kilitlenmemiş kayda dokunulmaz.
create function public.stk2_hakedis_taslak_iptal(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_onceki jsonb;
  v_surum int;
  v_gerekce text;
  h public.stk2_hakedis;
  v_eski jsonb;
begin
  perform public.stk2_a4h_yetki();
  v_onceki := public.stk2_a4h_istek(p, 'hakedis_iptal', array['hakedis_id', 'surum', 'gerekce']);
  if v_onceki is not null then return v_onceki; end if;
  v_surum := public.stk2_a4h_surum(p);
  v_gerekce := public.stk2_a4h_metin(p, 'gerekce', 'Gerekçe');
  perform 1 from public.stk2_iscilik_kayit k
    where k.id in (select s.kayit_id from public.stk2_hakedis_satir s where s.hakedis_id = p ->> 'hakedis_id' and s.durum = 'gecerli')
    order by k.id for update;
  select * into h from public.stk2_hakedis where id = p ->> 'hakedis_id' for update;
  if not found then raise exception 'Hakediş taslağı bulunamadı: %', coalesce(p ->> 'hakedis_id', '(boş)') using errcode = 'M2433'; end if;
  if h.durum <> 'taslak' then raise exception 'Hakediş taslağı zaten iptal: % — kayıt yapılmadı', h.id using errcode = 'M2433'; end if;
  if h.surum <> v_surum then
    raise exception 'Taslak başka bir işlemle değişti (ekranın sürümü %, güncel %) — listeyi yenileyin, kayıt yapılmadı', v_surum, h.surum using errcode = 'M2434';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('satir_id', s.id, 'kayit_id', s.kayit_id, 'miktar', s.miktar, 'tutar', s.tutar) order by s.id), '[]'::jsonb)
    into v_eski from public.stk2_hakedis_satir s where s.hakedis_id = h.id and s.durum = 'gecerli';
  perform set_config('stk2.a4h', '1', true);
  update public.stk2_hakedis_satir set durum = 'taslak_iptal', guncelleme = now() where hakedis_id = h.id and durum = 'gecerli';
  update public.stk2_hakedis set durum = 'iptal', iptal_zamani = now(), iptal_eden = auth.uid(), iptal_gerekce = v_gerekce,
    surum = surum + 1, guncelleme = now() where id = h.id;
  insert into public.stk2_hakedis_iz (hakedis_id, istek, olay, eski, gerekce)
    values (h.id, btrim(p ->> 'istek'), 'iptal', jsonb_build_object('satirlar', v_eski), v_gerekce);
  return public.stk2_a4h_istek_kapat(p, 'hakedis_iptal', jsonb_build_object('hakedis_id', h.id, 'surum', h.surum + 1, 'istek', btrim(p ->> 'istek')));
end $$;

-- GÖZDEN GEÇİRİLDİ (K-H6 "değişti — yeniden kontrol gerekli" işaretini kaldırır). Yük: {istek, hakedis_id, surum}. İşaret yoksa M2433.
create function public.stk2_hakedis_gozden_gecir(p jsonb) returns jsonb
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
  if h.durum <> 'taslak' then raise exception 'Hakediş taslağı iptal edilmiş: % — kayıt yapılmadı', h.id using errcode = 'M2433'; end if;
  if h.surum <> v_surum then
    raise exception 'Taslak başka bir işlemle değişti (ekranın sürümü %, güncel %) — listeyi yenileyin, kayıt yapılmadı', v_surum, h.surum using errcode = 'M2434';
  end if;
  if not h.degisti then raise exception 'Taslakta "değişti" işareti yok: %', h.id using errcode = 'M2433'; end if;
  perform set_config('stk2.a4h', '1', true);
  update public.stk2_hakedis set degisti = false, degisti_neden = null, surum = surum + 1, guncelleme = now() where id = h.id;
  insert into public.stk2_hakedis_iz (hakedis_id, istek, olay, eski)
    values (h.id, btrim(p ->> 'istek'), 'gozden_gecir', jsonb_build_object('degisti_neden', h.degisti_neden));
  return public.stk2_a4h_istek_kapat(p, 'hakedis_gozden_gecir', jsonb_build_object('hakedis_id', h.id, 'surum', h.surum + 1, 'istek', btrim(p ->> 'istek')));
end $$;

-- ───────────────────────────── 4. TESLİM GERİ ALMA → TASLAKTAN DÜŞME (K-H6) ─────────────────────────────
-- M4 stk2_a4_teslim_iptal işçilik kaydını iptal ederken (kayıt kilitli) aynı işlemde çalışır. Kesin hakediş dilim 2'de yoktur; taslak DIŞI
-- bir başlıkta etkin pay bulunursa (dilim 3 sonrası kesin) işlemi DURDURUR — kesinleşmiş hakediş bu yolla değişmez (düzeltme dilim 4).
create function public.stk2_a4h_kayit_iptal() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  s record;
  v_neden text;
begin
  if not (new.iptal and not old.iptal) then return null; end if;
  for s in select x.id, x.hakedis_id, x.miktar, x.tutar from public.stk2_hakedis_satir x
            where x.kayit_id = new.id and x.durum = 'gecerli' order by x.hakedis_id, x.id loop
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

create trigger stk2_a4h_kayit_iptal after update of iptal on public.stk2_iscilik_kayit
  for each row execute function public.stk2_a4h_kayit_iptal();

-- ───────────────────────────── 5. OKUMA (hazırla + ücret görme + belge) ─────────────────────────────
-- ADAYLAR: çalışanın iptalsiz işçilik kayıtları — dönem içindekilerin HEPSİ (alınamayanlar nedeniyle), dönem dışından yalnız bekleyeni
-- olanlar (önceki dönemden kalan; donem_ici false). Her satırda teslim / taslakta / kesin / bekleyen ve alınabilirlik + neden.
-- Ekran için (3. tur): tutar = kaynak tutar; ayrilan_tutar = etkin parçaların tutar toplamı; kalan_tutar = kaynak − ayrılan. Miktar ile tutar
-- ayrı ayrı gösterilir; kuruş kalanı nedeniyle 0 tutarlı ara pay olabilir ve bu "ücretsiz iş" DEĞİLDİR (kayıt durumu 'sabit' kalır).
create function public.stk2_hakedis_adaylari(p_personel text, p_bas date, p_bit date)
  returns table (kayit_id text, teslim_zamani timestamptz, teslim_gunu date, donem_ici boolean, uretim_id text, siparis_no text, urun_id text, urun_ad text,
    adim_turu text, proses_id text, proses_ad text, atama_tur text, telafi boolean, usta_rol text, durum text, adet numeric, taslakta numeric,
    kesin numeric, bekleyen numeric, birim_ucret numeric, tutar numeric, ayrilan_tutar numeric, kalan_tutar numeric, birim_id text, birim_ad text,
    miktar_adim numeric, ucret_sinifi text, alinabilir boolean, neden text, neden_metni text)
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform public.stk2_a4h_yetki();
  if p_bas is null or p_bit is null or p_bit < p_bas then raise exception 'Geçerli bir dönem gerekli' using errcode = 'M2420'; end if;
  return query
    with x as (
      select k.*, d.taslakta d_t, d.kesin d_k, d.dolu_tutar d_tutar, public.stk2_a4h_engel(k.id) engel, public.stk2_a4h_gun(k.olusturma) gun,
          e.birim_id e_birim, e.miktar_adim e_adim, e.sinif e_sinif
        from public.stk2_iscilik_kayit k cross join lateral public.stk2_a4h_dagilim(k.id) d
        left join public.stk2_iscilik_sinif e on e.kayit_id = k.id
       where k.personel_id = p_personel and not k.iptal)
    select x.id, x.olusturma, x.gun, x.gun between p_bas and p_bit, x.uretim_id,
        (select u.siparis_no from public.uretim u where u.id = x.uretim_id), x.urun_id, (select u.ad from public.urunler u where u.id = x.urun_id),
        x.adim_turu, x.proses_id, public.stk2_a4_proses_ad(x.adim_turu, x.proses_id), x.atama_tur, x.telafi, x.usta_rol, x.durum, x.adet, x.d_t,
        x.d_k, x.adet - x.d_t - x.d_k, x.birim_ucret, x.tutar, x.d_tutar, x.tutar - x.d_tutar, x.e_birim, (select b.ad from public.birim b where b.id = x.e_birim), x.e_adim,
        x.e_sinif, x.engel is null and x.adet - x.d_t - x.d_k > 0, x.engel, public.stk2_a4h_engel_metni(x.engel)
      from x
     where x.gun between p_bas and p_bit or (x.engel is null and x.adet - x.d_t - x.d_k > 0)
     order by x.olusturma, x.id;
end $$;

-- ÖNİZLEME (K-H8): kaydetmeden önce seçilen miktarın tutarı (son parça kuralı dahil) ve sonrası bekleyen. Yazmaz, kilit almaz; kayıt
-- anında aynı hesap kilit altında yeniden yapılır (araya giren değişiklik → kayıt anındaki değer geçerli). Yük: {kayit_id, miktar}.
create function public.stk2_hakedis_onizle(p jsonb) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  k public.stk2_iscilik_kayit;
  v_anahtar text;
  v_miktar numeric;
  v_engel text;
  d record;
  pc record;
  ek public.stk2_iscilik_sinif;
begin
  perform public.stk2_a4h_yetki();
  if p is null or jsonb_typeof(p) <> 'object' then raise exception 'Yük nesne olmalı' using errcode = 'M2420'; end if;
  select string_agg(x, ', ') into v_anahtar from jsonb_object_keys(p) x where x not in ('kayit_id', 'miktar');
  if v_anahtar is not null then raise exception 'Tanınmayan alan: %', v_anahtar using errcode = 'M2420'; end if;
  select * into k from public.stk2_iscilik_kayit where id = p ->> 'kayit_id';
  if not found then raise exception 'İşçilik kaydı bulunamadı: %', coalesce(p ->> 'kayit_id', '(boş)') using errcode = 'M2433'; end if;
  v_engel := public.stk2_a4h_engel(k.id);
  d := public.stk2_a4h_dagilim(k.id);
  if v_engel is not null then
    return jsonb_build_object('kayit_id', k.id, 'alinabilir', false, 'neden', v_engel, 'neden_metni', public.stk2_a4h_engel_metni(v_engel));
  end if;
  select * into ek from public.stk2_iscilik_sinif where kayit_id = k.id;
  v_miktar := public.stk2_a4h_miktar(p, ek.miktar_adim);
  if v_miktar > k.adet - d.taslakta - d.kesin then
    return jsonb_build_object('kayit_id', k.id, 'alinabilir', false, 'neden', 'bekleyeni_asiyor', 'bekleyen', k.adet - d.taslakta - d.kesin,
      'kaynak_tutar', k.tutar, 'ayrilan_tutar', d.dolu_tutar, 'kalan_tutar', k.tutar - d.dolu_tutar);
  end if;
  pc := public.stk2_a4h_parca(k.adet, k.birim_ucret, k.tutar, v_miktar, d.taslakta + d.kesin, d.dolu_tutar, ek.para_birimi);
  return jsonb_build_object('kayit_id', k.id, 'alinabilir', true, 'miktar', v_miktar, 'birim_ucret', k.birim_ucret, 'tutar', pc.tutar,
    'son_parca', pc.son_parca, 'sinirlandi', pc.sinirlandi, 'bekleyen_once', k.adet - d.taslakta - d.kesin,
    'bekleyen_sonra', k.adet - d.taslakta - d.kesin - v_miktar, 'kaynak_tutar', k.tutar, 'ayrilan_tutar', d.dolu_tutar,
    'kalan_tutar_once', k.tutar - d.dolu_tutar, 'kalan_tutar_sonra', k.tutar - d.dolu_tutar - pc.tutar,
    'sifir_tutar_nedeni', case when pc.tutar = 0 and k.tutar > 0 then 'kurus_kalan_sifir' end, 'para_birimi', ek.para_birimi, 'birim_id', ek.birim_id,
    'birim_ad', (select b.ad from public.birim b where b.id = ek.birim_id), 'miktar_adim', ek.miktar_adim, 'ucret_sinifi', ek.sinif);
end $$;

-- TASLAK LİSTESİ. p_personel null = hepsi; iptal edilmişler p_iptal = true ile. Hazırlayan kimliği DÖNMEZ (yalnız "ben miyim"; K-A4-5).
create function public.stk2_hakedis_taslaklari(p_personel text default null, p_iptal boolean default false)
  returns table (id text, personel_id text, personel_ad text, donem_bas date, donem_bit date, durum text, degisti boolean, degisti_neden text,
    surum int, satir_sayisi int, toplam_miktar numeric, toplam_tutar numeric, donem_disi_satir int, olusturma timestamptz, guncelleme timestamptz,
    hazirlayan_ben boolean, iptal_gerekce text)
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform public.stk2_a4h_yetki();
  return query
    select h.id, h.personel_id, (select c.unvan from public.cariler c where c.id = h.personel_id), h.donem_bas, h.donem_bit, h.durum, h.degisti,
        h.degisti_neden, h.surum, count(s.id)::int, coalesce(sum(s.miktar), 0), coalesce(sum(s.tutar), 0), count(s.id) filter (where s.donem_disi)::int,
        h.olusturma, h.guncelleme, h.olusturan is not distinct from auth.uid(), h.iptal_gerekce
      from public.stk2_hakedis h
      left join public.stk2_hakedis_satir s on s.hakedis_id = h.id and s.durum = 'gecerli'
     where (p_personel is null or h.personel_id = p_personel) and (coalesce(p_iptal, false) or h.durum = 'taslak')
     group by h.id
     order by h.olusturma, h.id;
end $$;

-- TASLAK AYRINTISI: başlık + bütün satırlar (etkin ve çıkmış) + iz. Yapan kimliği dönmez (yapan_ben).
create function public.stk2_hakedis_ayrinti(p_id text) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  h public.stk2_hakedis;
begin
  perform public.stk2_a4h_yetki();
  select * into h from public.stk2_hakedis where id = p_id;
  if not found then raise exception 'Hakediş taslağı bulunamadı: %', coalesce(p_id, '(boş)') using errcode = 'M2433'; end if;
  return jsonb_build_object(
    'baslik', jsonb_build_object('id', h.id, 'personel_id', h.personel_id, 'personel_ad', (select c.unvan from public.cariler c where c.id = h.personel_id),
      'donem_bas', h.donem_bas, 'donem_bit', h.donem_bit, 'durum', h.durum, 'degisti', h.degisti, 'degisti_neden', h.degisti_neden, 'surum', h.surum,
      'olusturma', h.olusturma, 'hazirlayan_ben', h.olusturan is not distinct from auth.uid(), 'iptal_zamani', h.iptal_zamani, 'iptal_gerekce', h.iptal_gerekce,
      'toplam_miktar', (select coalesce(sum(s.miktar), 0) from public.stk2_hakedis_satir s where s.hakedis_id = h.id and s.durum = 'gecerli'),
      'toplam_tutar', (select coalesce(sum(s.tutar), 0) from public.stk2_hakedis_satir s where s.hakedis_id = h.id and s.durum = 'gecerli'),
      'para_birimi', 'TRY'),
    'satirlar', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'kayit_id', s.kayit_id, 'miktar', s.miktar, 'birim_ucret', s.birim_ucret,
        'tutar', s.tutar, 'son_parca', s.son_parca, 'sinirlandi', s.sinirlandi, 'kaynak_adet', k.adet, 'kaynak_tutar', k.tutar,
        'sifir_tutar_nedeni', case when s.tutar = 0 and k.tutar > 0 then 'kurus_kalan_sifir' end,
        'birim_id', e.birim_id, 'birim_ad', (select b.ad from public.birim b where b.id = e.birim_id), 'miktar_adim', e.miktar_adim,
        'ucret_sinifi', e.sinif, 'donem_disi', s.donem_disi, 'donem_disi_gerekce', s.donem_disi_gerekce, 'durum', s.durum,
        'cikis_gerekce', s.cikis_gerekce, 'olusturma', s.olusturma, 'teslim_zamani', k.olusturma, 'uretim_id', k.uretim_id, 'proses_id', k.proses_id,
        'adim_turu', k.adim_turu, 'atama_tur', k.atama_tur, 'telafi', k.telafi) order by s.olusturma, s.id), '[]'::jsonb)
      from public.stk2_hakedis_satir s join public.stk2_iscilik_kayit k on k.id = s.kayit_id
      left join public.stk2_iscilik_sinif e on e.kayit_id = s.kayit_id where s.hakedis_id = h.id),
    'iz', (select coalesce(jsonb_agg(jsonb_build_object('olay', i.olay, 'satir_id', i.satir_id, 'eski', i.eski, 'yeni', i.yeni, 'gerekce', i.gerekce,
        'zaman', i.zaman, 'yapan_ben', i.yapan is not distinct from auth.uid() and i.yapan is not null) order by i.id), '[]'::jsonb)
      from public.stk2_hakedis_iz i where i.hakedis_id = h.id));
end $$;

-- İSTEK SONUCU (K-H7, "Sonucu doğrula"): istek işlendiyse ilk sonuç (tutar taşımaz), işlenmediyse null. Yalnız hazırla + görme + belge.
create function public.stk2_hakedis_istek_sonuc(p_istek text) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform public.stk2_a4h_yetki();
  -- Yalnız taslak işlemleri (hakedis_*): sınıf işlemlerinin sonucu hazırlayıcıya dönmez (iki yetki birbirini vermez; sınıf ekranı
  -- "Sonucu doğrula"da aynı istek + gövdeyi yeniden gönderir, bu ucu kullanmaz). 4. tur ekran sınamasında bulundu (H2E-Y).
  return (select jsonb_build_object('islem', i.islem, 'sonuc', i.sonuc) from public.stk2_hakedis_istek i
           where i.istek = btrim(coalesce(p_istek, '')) and i.islem like 'hakedis\_%'
             -- Sahiplik (kabul öncesi tur): başkasının isteği "işlenmedi" (null) gibi görünür; sonucu sızmaz. İstemci null'da AYNI istek +
             -- gövdeyi yeniden gönderir; o da stk2_a4h_istek'te sahiplik ile reddedilir (yeni kayıt oluşmaz).
             and (auth.uid() is null or i.kullanici is not distinct from auth.uid()));
end $$;

-- ───────────────────────────── 5b. ÜCRETLENDİRME SINIFI, BÖLÜM–PROSES BAĞI, TESLİM EKİ (Ö-1 kararı + K-H5 2. tur) ─────────────────────────────
-- TESLİM EKİ: M4 teslim sabitlemesi (stk2_a4_teslim_sabitle) işçilik kaydını yazdığı AYNI işlemde ek doğar. Birim / adım ürünün o anki yeni
-- stok ayarından; sınıf başlıktaki kuralla (tahmin yok: belirsizse sınıf boş + neden). M4'ün tablosu ve işlevi değişmez.
create function public.stk2_a4h_kayit_sabitle() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  a public.urun_stok_ayar;
  c public.stk2_calisan_sinif;
  v_bolumler text[];
  v_bag text;
  v_sinif text;
  v_kaynak text;
  v_neden text;
begin
  select * into a from public.urun_stok_ayar where urun_id = new.urun_id;
  select * into c from public.stk2_calisan_sinif where cari_id = new.personel_id and gecersiz_zamani is null;
  -- İş bağlamı: prosesin teslim anındaki geçerli bağları (çoklu). Sıralı dizi; bağ yoksa boş.
  select coalesce(array_agg(b.bolum_id order by b.bolum_id), '{}') into v_bolumler
    from public.stk2_bolum_proses b where b.adim_turu = new.adim_turu and b.proses_id = new.proses_id and b.gecersiz_zamani is null;
  if new.usta_rol = 'fason' then
    if c.id is null or c.sinif = 'fason' then v_sinif := 'fason'; v_kaynak := 'usta_rol'; else v_neden := 'celiski_fason_rol'; end if;
  elsif c.id is null then v_neden := 'sinif_tanimsiz';
  elsif c.sinif = 'fason' then v_neden := 'celiski_fason_rol';
  elsif c.sinif = 'maasli_bolum' then
    select b.id into v_bag from public.stk2_bolum_proses b
     where b.adim_turu = new.adim_turu and b.proses_id = new.proses_id and b.bolum_id = c.bolum_id and b.gecersiz_zamani is null;
    if v_bag is not null then v_sinif := 'maasli_bolum'; v_kaynak := 'calisan_sinif';
    elsif cardinality(v_bolumler) = 0 then v_neden := 'bolum_proses_tanimsiz';
    else v_neden := 'celiski_bolum_proses';
    end if;
  else v_sinif := 'parca_basi'; v_kaynak := 'calisan_sinif';
  end if;
  perform set_config('stk2.a4h', '1', true);
  insert into public.stk2_iscilik_sinif (kayit_id, birim_id, miktar_adim, sinif, sinif_kaynak, calisan_sinif_id, bolum_id, proses_bolumleri,
      bolum_proses_id, belirsiz_neden, teslimde)
    values (new.id, a.ana_birim_id,
      case when a.urun_id is not null then trim_scale(coalesce(a.adim, round(power(10::numeric, -a.ondalik), a.ondalik))) end,
      v_sinif, v_kaynak, c.id, case when v_sinif = 'maasli_bolum' then c.bolum_id end, v_bolumler, v_bag, v_neden, true);
  return null;
end $$;

create trigger stk2_a4h_kayit_sabitle after insert on public.stk2_iscilik_kayit
  for each row execute function public.stk2_a4h_kayit_sabitle();

create function public.stk2_a4h_secim(p jsonb, p_alan text, p_izin text[], p_ad text) returns text
language plpgsql immutable set search_path = public, pg_temp as $$
declare
  v text := nullif(btrim(coalesce(p ->> p_alan, '')), '');
begin
  if v is not null and not (v = any (p_izin)) then
    raise exception '% geçersiz: % (izinli: %)', p_ad, v, array_to_string(p_izin, ', ') using errcode = 'M2420';
  end if;
  return v;
end $$;

-- ÇALIŞAN SINIFI TANIMLA / DEĞİŞTİR. Yük: {istek, cari_id, sinif, bolum_id?, onceki_id?, gerekce?}. Geçerli sınıf varsa değişiklik:
-- onceki_id = geçerli sınıfın kimliği (bayat ekran → M2434) + gerekçe (M2424); eski satır geçersiz, yeni satır, aynı işlemde.
-- Geçmiş teslimler DEĞİŞMEZ (ekleri teslimde yazıldı). Kilit: cari başına danışma kilidi → geçerli satır.
create function public.stk2_calisan_sinif_tanimla(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_onceki jsonb;
  v_cari text;
  v_sinif text;
  v_bolum text;
  v_eski text;
  v_gerekce text;
  c public.stk2_calisan_sinif;
  v_id text;
begin
  perform public.stk2_a4h_sinif_yetki();
  v_onceki := public.stk2_a4h_istek(p, 'calisan_sinif_tanimla', array['cari_id', 'sinif', 'bolum_id', 'onceki_id', 'gerekce']);
  if v_onceki is not null then return v_onceki; end if;
  v_cari := public.stk2_a4h_metin(p, 'cari_id', 'Çalışan (cari_id)');
  v_sinif := public.stk2_a4h_secim(p, 'sinif', array['fason', 'parca_basi', 'maasli_bolum'], 'Ücretlendirme sınıfı');
  if v_sinif is null then raise exception 'Ücretlendirme sınıfı zorunlu' using errcode = 'M2420'; end if;
  v_bolum := nullif(btrim(coalesce(p ->> 'bolum_id', '')), '');
  if (v_sinif = 'maasli_bolum') <> (v_bolum is not null) then
    raise exception 'Bölüm yalnız ve zorunlu olarak maaşlı bölüm sınıfında verilir' using errcode = 'M2420';
  end if;
  if v_bolum is not null and not public.stk2_a4h_bolum_var(v_bolum) then
    raise exception 'Bölüm Tanımlar''da bulunamadı: %', v_bolum using errcode = 'M2438';
  end if;
  if not exists (select 1 from public.cariler x where x.id = v_cari) then raise exception 'Çalışan bulunamadı: %', v_cari using errcode = 'M2433'; end if;
  v_eski := nullif(btrim(coalesce(p ->> 'onceki_id', '')), '');
  v_gerekce := nullif(btrim(coalesce(p ->> 'gerekce', '')), '');
  perform pg_advisory_xact_lock(hashtextextended('stk2a4h-cs:' || v_cari, 0));
  select * into c from public.stk2_calisan_sinif where cari_id = v_cari and gecersiz_zamani is null for update;
  perform set_config('stk2.a4h', '1', true);
  if c.id is null then
    if v_eski is not null then
      raise exception 'Çalışanın geçerli sınıfı yok (önceki % artık geçerli değil) — listeyi yenileyin, kayıt yapılmadı', v_eski using errcode = 'M2434';
    end if;
  else
    if v_eski is distinct from c.id then
      raise exception 'Çalışanın geçerli sınıfı % — değişiklik için ekranın gördüğü sınıf kimliği (onceki_id) bununla aynı olmalı; kayıt yapılmadı', c.id
        using errcode = 'M2434';
    end if;
    if v_gerekce is null then raise exception 'Sınıf değişikliği için gerekçe zorunlu' using errcode = 'M2424'; end if;
    if c.sinif = v_sinif and c.bolum_id is not distinct from v_bolum then
      raise exception 'Bu sınıf zaten geçerli — değişiklik yok, kayıt yapılmadı' using errcode = 'M2438';
    end if;
    update public.stk2_calisan_sinif set gecersiz_zamani = now(), gecersiz_eden = auth.uid(), gecersiz_gerekce = v_gerekce where id = c.id;
  end if;
  begin
    insert into public.stk2_calisan_sinif (istek, cari_id, sinif, bolum_id, onceki_id, gerekce)
      values (btrim(p ->> 'istek'), v_cari, v_sinif, v_bolum, c.id, v_gerekce) returning id into v_id;
  exception when unique_violation then
    raise exception 'Çalışanın sınıfı aynı anda başka bir işlemle değişti — listeyi yenileyin, kayıt yapılmadı' using errcode = 'M2434';
  end;
  return public.stk2_a4h_istek_kapat(p, 'calisan_sinif_tanimla', jsonb_build_object('sinif_id', v_id, 'onceki_id', c.id, 'istek', btrim(p ->> 'istek')));
end $$;

-- ÇALIŞAN SINIFINI KALDIR (yalnız geçersiz kılma; sonraki teslimler "sınıf tanımsız" olur). Yük: {istek, sinif_id, gerekce}.
create function public.stk2_calisan_sinif_kaldir(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_onceki jsonb;
  v_gerekce text;
  c public.stk2_calisan_sinif;
begin
  perform public.stk2_a4h_sinif_yetki();
  v_onceki := public.stk2_a4h_istek(p, 'calisan_sinif_kaldir', array['sinif_id', 'gerekce']);
  if v_onceki is not null then return v_onceki; end if;
  v_gerekce := public.stk2_a4h_metin(p, 'gerekce', 'Gerekçe');
  select * into c from public.stk2_calisan_sinif where id = p ->> 'sinif_id';
  if not found then raise exception 'Sınıf kaydı bulunamadı: %', coalesce(p ->> 'sinif_id', '(boş)') using errcode = 'M2433'; end if;
  perform pg_advisory_xact_lock(hashtextextended('stk2a4h-cs:' || c.cari_id, 0));
  select * into c from public.stk2_calisan_sinif where id = c.id for update;
  if c.gecersiz_zamani is not null then
    raise exception 'Sınıf kaydı artık geçerli değil: % — listeyi yenileyin, kayıt yapılmadı', c.id using errcode = 'M2434';
  end if;
  perform set_config('stk2.a4h', '1', true);
  update public.stk2_calisan_sinif set gecersiz_zamani = now(), gecersiz_eden = auth.uid(), gecersiz_gerekce = v_gerekce where id = c.id;
  return public.stk2_a4h_istek_kapat(p, 'calisan_sinif_kaldir', jsonb_build_object('sinif_id', c.id, 'istek', btrim(p ->> 'istek')));
end $$;

-- BÖLÜM–PROSES BAĞLA. Yük: {istek, bolum_id, adim_turu, proses_id, gerekce?}. Proses kimlikle denetlenir (stk2_a4_proses_ad; ad eşlemesi
-- YOK). Çoklu: prosesin başka bölümlere bağları dokunulmadan kalır; aynı çift zaten bağlıysa M2438. Kilit çift başına (eşzamanlı aynı çift
-- sırayla; ikincisi "zaten bağlı" görür). Geçmiş teslimler değişmez. Dönüş: {bag_id, istek}.
create function public.stk2_bolum_proses_bagla(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_onceki jsonb;
  v_bolum text;
  v_tur text;
  v_proses text;
  v_id text;
begin
  perform public.stk2_a4h_sinif_yetki();
  v_onceki := public.stk2_a4h_istek(p, 'bolum_proses_bagla', array['bolum_id', 'adim_turu', 'proses_id', 'gerekce']);
  if v_onceki is not null then return v_onceki; end if;
  v_bolum := public.stk2_a4h_metin(p, 'bolum_id', 'Bölüm (bolum_id)');
  v_tur := public.stk2_a4h_secim(p, 'adim_turu', array['proses', 'ara_proses'], 'Adım türü');
  if v_tur is null then raise exception 'Adım türü zorunlu' using errcode = 'M2420'; end if;
  v_proses := public.stk2_a4h_metin(p, 'proses_id', 'Proses (proses_id)');
  if not public.stk2_a4h_bolum_var(v_bolum) then raise exception 'Bölüm Tanımlar''da bulunamadı: %', v_bolum using errcode = 'M2438'; end if;
  if public.stk2_a4_proses_ad(v_tur, v_proses) is null then
    raise exception 'Proses bulunamadı (% / %) — bağ kimlikle kurulur', v_tur, v_proses using errcode = 'M2438';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('stk2a4h-bp:' || v_tur || ':' || v_proses || ':' || v_bolum, 0));
  if exists (select 1 from public.stk2_bolum_proses b
              where b.adim_turu = v_tur and b.proses_id = v_proses and b.bolum_id = v_bolum and b.gecersiz_zamani is null) then
    raise exception 'Proses zaten bu bölüme bağlı — kayıt yapılmadı' using errcode = 'M2438';
  end if;
  perform set_config('stk2.a4h', '1', true);
  begin
    insert into public.stk2_bolum_proses (istek, bolum_id, adim_turu, proses_id, gerekce)
      values (btrim(p ->> 'istek'), v_bolum, v_tur, v_proses, nullif(btrim(coalesce(p ->> 'gerekce', '')), '')) returning id into v_id;
  exception when unique_violation then
    raise exception 'Proses zaten bu bölüme bağlı (aynı anda başka bir işlemle bağlandı) — kayıt yapılmadı' using errcode = 'M2438';
  end;
  return public.stk2_a4h_istek_kapat(p, 'bolum_proses_bagla', jsonb_build_object('bag_id', v_id, 'istek', btrim(p ->> 'istek')));
end $$;

-- BÖLÜM–PROSES BAĞINI KALDIR. Yük: {istek, bag_id, gerekce}.
create function public.stk2_bolum_proses_kaldir(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_onceki jsonb;
  v_gerekce text;
  b public.stk2_bolum_proses;
begin
  perform public.stk2_a4h_sinif_yetki();
  v_onceki := public.stk2_a4h_istek(p, 'bolum_proses_kaldir', array['bag_id', 'gerekce']);
  if v_onceki is not null then return v_onceki; end if;
  v_gerekce := public.stk2_a4h_metin(p, 'gerekce', 'Gerekçe');
  select * into b from public.stk2_bolum_proses where id = p ->> 'bag_id';
  if not found then raise exception 'Bölüm–proses bağı bulunamadı: %', coalesce(p ->> 'bag_id', '(boş)') using errcode = 'M2433'; end if;
  perform pg_advisory_xact_lock(hashtextextended('stk2a4h-bp:' || b.adim_turu || ':' || b.proses_id || ':' || b.bolum_id, 0));
  select * into b from public.stk2_bolum_proses where id = b.id for update;
  if b.gecersiz_zamani is not null then
    raise exception 'Bağ artık geçerli değil: % — listeyi yenileyin, kayıt yapılmadı', b.id using errcode = 'M2434';
  end if;
  perform set_config('stk2.a4h', '1', true);
  update public.stk2_bolum_proses set gecersiz_zamani = now(), gecersiz_eden = auth.uid(), gecersiz_gerekce = v_gerekce where id = b.id;
  return public.stk2_a4h_istek_kapat(p, 'bolum_proses_kaldir', jsonb_build_object('bag_id', b.id, 'istek', btrim(p ->> 'istek')));
end $$;

-- AÇIK DOĞRULAMA (tahmin yerine). Yük: {istek, kayit_id, sinif?, bolum_id?, birim_id?, miktar_adim?, gerekce}.
--   * Eki olmayan (M4-2'den önceki) kayıt: sınıf + birim + miktar adımı BİRLİKTE verilir; ek teslimde=false ile yazılır.
--   * Eki olan kayıt: yalnız teslimde BOŞ kalan alanlar ve HEPSİ tek doğrulamada; dolu alan verilirse M2439.
--   * Doğrulanmış kayıt normal doğrulamayla DEĞİŞMEZ (M2439). Bu "geri dönülmez" demek değildir: yanlış doğrulamanın gerekçeli düzeltme yolu
--     (ayrı yetki, ayrı ekleme-yalnız kayıt, etkin paya etkisi) ileride açıkça tanımlanacak; bu dilimde yok.
--   * fason yalnız iş fason rolüyle verildiyse; parça başı / maaşlı bölüm yalnız personel rolünde (rolle çelişen sınıf M2438).
--   * Teslim adedi adımın tam katı olmalı (M2436). Kilit: işçilik kaydı → ek.
create function public.stk2_iscilik_sinif_dogrula(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_onceki jsonb;
  v_gerekce text;
  k public.stk2_iscilik_kayit;
  e public.stk2_iscilik_sinif;
  v_sinif text;
  v_bolum text;
  v_birim text;
  v_adim numeric;
  v_yeni_adim numeric;
  v_disi boolean;
  v_disi_gerekce text;
  v_baglam text[];
begin
  perform public.stk2_a4h_sinif_yetki();
  v_onceki := public.stk2_a4h_istek(p, 'iscilik_sinif_dogrula',
    array['kayit_id', 'sinif', 'bolum_id', 'birim_id', 'miktar_adim', 'gerekce', 'baglam_disi_bolum', 'baglam_disi_gerekce']);
  if v_onceki is not null then return v_onceki; end if;
  v_gerekce := public.stk2_a4h_metin(p, 'gerekce', 'Gerekçe');
  v_sinif := public.stk2_a4h_secim(p, 'sinif', array['fason', 'parca_basi', 'maasli_bolum'], 'Ücretlendirme sınıfı');
  v_bolum := nullif(btrim(coalesce(p ->> 'bolum_id', '')), '');
  v_birim := nullif(btrim(coalesce(p ->> 'birim_id', '')), '');
  if p ? 'miktar_adim' and jsonb_typeof(p -> 'miktar_adim') <> 'null' then
    if jsonb_typeof(p -> 'miktar_adim') <> 'number' then raise exception 'Miktar adımı sayı olmalı' using errcode = 'M2420'; end if;
    v_adim := (p ->> 'miktar_adim')::numeric;
    if v_adim <= 0 or v_adim <> round(v_adim, 6) then
      raise exception 'Miktar adımı sıfırdan büyük ve en çok 6 ondalık olmalı' using errcode = 'M2420';
    end if;
  end if;
  if (v_birim is null) <> (v_adim is null) then raise exception 'Birim ve miktar adımı birlikte verilir' using errcode = 'M2420'; end if;
  if (v_sinif is not distinct from 'maasli_bolum') <> (v_bolum is not null) then
    raise exception 'Bölüm yalnız ve zorunlu olarak maaşlı bölüm sınıfında verilir' using errcode = 'M2420';
  end if;
  if v_bolum is not null and not public.stk2_a4h_bolum_var(v_bolum) then
    raise exception 'Bölüm Tanımlar''da bulunamadı: %', v_bolum using errcode = 'M2438';
  end if;
  -- Bağlam dışı bölüm işareti: yalnız JSON true / false (ya da yok). Gerekçe yalnız işaretle birlikte ve zorunlu.
  if p ? 'baglam_disi_bolum' and jsonb_typeof(p -> 'baglam_disi_bolum') not in ('boolean', 'null') then
    raise exception 'Bağlam dışı bölüm işareti true / false olmalı' using errcode = 'M2420';
  end if;
  v_disi := coalesce((p ->> 'baglam_disi_bolum')::boolean, false);
  v_disi_gerekce := nullif(btrim(coalesce(p ->> 'baglam_disi_gerekce', '')), '');
  if v_disi and v_bolum is null then
    raise exception 'Bağlam dışı bölüm işareti yalnız maaşlı bölüm sınıfı doğrulanırken verilir' using errcode = 'M2420';
  end if;
  if v_disi and v_disi_gerekce is null then
    raise exception 'Bağlam dışı bölüm için ayrı gerekçe zorunlu (baglam_disi_gerekce) — doğrulanmadı' using errcode = 'M2420';
  end if;
  if not v_disi and v_disi_gerekce is not null then
    raise exception 'Bağlam dışı gerekçesi yalnız bağlam dışı bölüm işaretiyle verilir' using errcode = 'M2420';
  end if;
  if v_birim is not null and not exists (select 1 from public.birim x where x.id = v_birim) then
    raise exception 'Birim bulunamadı: %', v_birim using errcode = 'M2433';
  end if;
  select * into k from public.stk2_iscilik_kayit where id = p ->> 'kayit_id' for update;
  if not found then raise exception 'İşçilik kaydı bulunamadı: %', coalesce(p ->> 'kayit_id', '(boş)') using errcode = 'M2433'; end if;
  if k.iptal then raise exception 'İşçilik kaydı % teslimi geri alınmış — doğrulanmaz', k.id using errcode = 'M2430'; end if;
  if v_sinif = 'fason' and k.usta_rol is distinct from 'fason' then
    raise exception 'Fason sınıfı yalnız iş fason rolüyle verildiyse doğrulanır (kayıt %: rol %)', k.id, coalesce(k.usta_rol, '(yok)') using errcode = 'M2438';
  end if;
  if v_sinif in ('parca_basi', 'maasli_bolum') and k.usta_rol = 'fason' then
    raise exception 'İş fason rolüyle verildi; % sınıfı doğrulanamaz (kayıt %)', v_sinif, k.id using errcode = 'M2438';
  end if;
  select * into e from public.stk2_iscilik_sinif where kayit_id = k.id for update;
  -- Teslim anındaki iş bağlamı (ek yoksa — M4-2 öncesi kayıt — bağlam yok sayılır: boş dizi). Maaşlı bölüm normalde bu bağlamdan seçilir;
  -- dışındaysa yalnız açık işaret + ayrı gerekçe + iz satırıyla. Bağlamdaki bölüme işaret verilirse ret (iz anlamsız kalmasın).
  v_baglam := coalesce(e.proses_bolumleri, '{}');
  if v_bolum is not null and v_bolum = any (v_baglam) and v_disi then
    raise exception 'Seçilen bölüm teslim anındaki iş bağlamında (%); bağlam dışı işareti verilmez', array_to_string(v_baglam, ', ') using errcode = 'M2420';
  end if;
  if v_bolum is not null and not (v_bolum = any (v_baglam)) and not v_disi then
    raise exception 'Seçilen bölüm teslim anındaki iş bağlamında değil (bağlam: %) — farklı bölüm yalnız bağlam dışı işaretiyle ve ayrı gerekçeyle seçilir',
      coalesce(nullif(array_to_string(v_baglam, ', '), ''), 'yok') using errcode = 'M2438';
  end if;
  perform set_config('stk2.a4h', '1', true);
  if e.kayit_id is null then
    if v_sinif is null or v_birim is null then
      raise exception 'Eki olmayan (eski) kayıt: sınıf, birim ve miktar adımı birlikte doğrulanır' using errcode = 'M2420';
    end if;
    if mod(k.adet, v_adim) <> 0 then
      raise exception 'Teslim adedi % miktar adımının (%) katı değil — doğrulanmadı', trim_scale(k.adet), trim_scale(v_adim) using errcode = 'M2436';
    end if;
    insert into public.stk2_iscilik_sinif (kayit_id, birim_id, miktar_adim, sinif, sinif_kaynak, bolum_id, teslimde, dogrulama_zamani, dogrulayan,
        dogrulama_gerekce)
      values (k.id, v_birim, trim_scale(v_adim), v_sinif, 'dogrulama', v_bolum, false, now(), auth.uid(), v_gerekce);
  else
    if e.dogrulama_zamani is not null then raise exception 'Kayıt % zaten doğrulandı — doğrulanmış kayıt normal doğrulamayla değişmez; yanlışsa gerekçeli düzeltme yolu gerekir (henüz tanımlı değil)', k.id using errcode = 'M2439'; end if;
    if v_sinif is not null and e.sinif is not null then
      raise exception 'Sınıf teslimde sabitlendi (%); değiştirilemez — kayıt %', e.sinif, k.id using errcode = 'M2439';
    end if;
    if v_birim is not null and e.birim_id is not null then
      raise exception 'Birim / miktar adımı teslimde sabitlendi; değiştirilemez — kayıt %', k.id using errcode = 'M2439';
    end if;
    if e.sinif is not null and e.birim_id is not null then
      raise exception 'Doğrulanacak boş alan yok — kayıt %', k.id using errcode = 'M2439';
    end if;
    if e.sinif is null and v_sinif is null then raise exception 'Teslimde boş kalan sınıf da doğrulanmalı (eksik alan bırakılmaz)' using errcode = 'M2420'; end if;
    if e.birim_id is null and v_birim is null then
      raise exception 'Teslimde boş kalan birim / miktar adımı da doğrulanmalı (eksik alan bırakılmaz)' using errcode = 'M2420';
    end if;
    v_yeni_adim := coalesce(e.miktar_adim, v_adim);
    if mod(k.adet, v_yeni_adim) <> 0 then
      raise exception 'Teslim adedi % miktar adımının (%) katı değil — doğrulanmadı', trim_scale(k.adet), trim_scale(v_yeni_adim) using errcode = 'M2436';
    end if;
    update public.stk2_iscilik_sinif set
        sinif = coalesce(e.sinif, v_sinif),
        sinif_kaynak = case when e.sinif is null then 'dogrulama' else e.sinif_kaynak end,
        bolum_id = case when e.sinif is null then v_bolum else e.bolum_id end,
        birim_id = coalesce(e.birim_id, v_birim),
        miktar_adim = coalesce(e.miktar_adim, trim_scale(v_adim)),
        dogrulama_zamani = now(), dogrulayan = auth.uid(), dogrulama_gerekce = v_gerekce
      where kayit_id = k.id;
  end if;
  if v_disi then
    insert into public.stk2_iscilik_sinif_istisna (istek, kayit_id, bolum_id, teslim_proses_bolumleri, gerekce)
      values (btrim(p ->> 'istek'), k.id, v_bolum, v_baglam, v_disi_gerekce);
  end if;
  return public.stk2_a4h_istek_kapat(p, 'iscilik_sinif_dogrula', jsonb_build_object('kayit_id', k.id, 'istek', btrim(p ->> 'istek')));
end $$;

-- OKUMA: çalışan sınıfları (geçerliler; p_gecmis = true ile geçmiş de). Yapan kimliği dönmez.
create function public.stk2_calisan_siniflari(p_gecmis boolean default false)
  returns table (id text, cari_id text, cari_ad text, sinif text, bolum_id text, bolum_ad text, onceki_id text, gerekce text, olusturma timestamptz,
    gecerli boolean, gecersiz_zamani timestamptz, gecersiz_gerekce text, olusturan_ben boolean)
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform public.stk2_a4h_sinif_yetki();
  return query
    select c.id, c.cari_id, (select x.unvan from public.cariler x where x.id = c.cari_id), c.sinif, c.bolum_id, public.stk2_a4h_bolum_ad(c.bolum_id),
        c.onceki_id, c.gerekce, c.olusturma, c.gecersiz_zamani is null, c.gecersiz_zamani, c.gecersiz_gerekce, c.olusturan is not distinct from auth.uid()
      from public.stk2_calisan_sinif c
     where coalesce(p_gecmis, false) or c.gecersiz_zamani is null
     order by c.cari_id, c.olusturma, c.id;
end $$;

create function public.stk2_bolum_prosesleri(p_gecmis boolean default false)
  returns table (id text, bolum_id text, bolum_ad text, adim_turu text, proses_id text, proses_ad text, gerekce text,
    olusturma timestamptz, gecerli boolean, gecersiz_zamani timestamptz, gecersiz_gerekce text, olusturan_ben boolean)
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform public.stk2_a4h_sinif_yetki();
  return query
    select b.id, b.bolum_id, public.stk2_a4h_bolum_ad(b.bolum_id), b.adim_turu, b.proses_id, public.stk2_a4_proses_ad(b.adim_turu, b.proses_id),
        b.gerekce, b.olusturma, b.gecersiz_zamani is null, b.gecersiz_zamani, b.gecersiz_gerekce, b.olusturan is not distinct from auth.uid()
      from public.stk2_bolum_proses b
     where coalesce(p_gecmis, false) or b.gecersiz_zamani is null
     order by b.adim_turu, b.proses_id, b.bolum_id, b.olusturma, b.id;
end $$;

-- DOĞRULAMA BEKLEYENLER: iptalsiz, eki yok ya da sınıfı / birimi boş kayıtlar. "teslim_*" alanları teslim anında sabitlenen bilgi (iş bağlamı =
-- prosesin o anki bölümleri; çalışanın o anki sınıf kaydı) — doğrulamanın esası. "bugunku_*" alanları YALNIZ BİLGİ — teslimde sabitlenmemiştir,
-- doğrulayan kişi açıkça seçer (sunucu bunları kendiliğinden yazmaz). Tutar dönmez.
create function public.stk2_iscilik_sinif_bekleyenler(p_personel text default null)
  returns table (kayit_id text, personel_id text, personel_ad text, teslim_zamani timestamptz, uretim_id text, urun_id text, adim_turu text,
    proses_id text, proses_ad text, usta_rol text, adet numeric, ek_var boolean, sinif text, birim_id text, miktar_adim numeric, neden text,
    neden_metni text, teslim_proses_bolumleri text[], teslim_calisan_sinif text, teslim_calisan_bolum_id text, bugunku_sinif text, bugunku_bolum_id text, bugunku_proses_bolumleri text[], bugunku_birim_id text, bugunku_miktar_adim numeric)
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform public.stk2_a4h_sinif_yetki();
  return query
    select k.id, k.personel_id, (select x.unvan from public.cariler x where x.id = k.personel_id), k.olusturma, k.uretim_id, k.urun_id, k.adim_turu,
        k.proses_id, public.stk2_a4_proses_ad(k.adim_turu, k.proses_id), k.usta_rol, k.adet, e.kayit_id is not null, e.sinif, e.birim_id, e.miktar_adim,
        coalesce(case when e.kayit_id is null then 'sinif_dogrulanmamis' end, e.belirsiz_neden, case when e.birim_id is null then 'birim_tanimsiz' end),
        public.stk2_a4h_engel_metni(coalesce(case when e.kayit_id is null then 'sinif_dogrulanmamis' end, e.belirsiz_neden,
          case when e.birim_id is null then 'birim_tanimsiz' end)),
        coalesce(e.proses_bolumleri, '{}'), tc.sinif, tc.bolum_id,
        c.sinif, c.bolum_id,
        coalesce((select array_agg(b.bolum_id order by b.bolum_id) from public.stk2_bolum_proses b
                   where b.adim_turu = k.adim_turu and b.proses_id = k.proses_id and b.gecersiz_zamani is null), '{}'), a.ana_birim_id,
        case when a.urun_id is not null then trim_scale(coalesce(a.adim, round(power(10::numeric, -a.ondalik), a.ondalik))) end
      from public.stk2_iscilik_kayit k
      left join public.stk2_iscilik_sinif e on e.kayit_id = k.id
      left join public.stk2_calisan_sinif tc on tc.id = e.calisan_sinif_id
      left join public.stk2_calisan_sinif c on c.cari_id = k.personel_id and c.gecersiz_zamani is null
      left join public.urun_stok_ayar a on a.urun_id = k.urun_id
     where not k.iptal and (p_personel is null or k.personel_id = p_personel) and (e.kayit_id is null or e.sinif is null or e.birim_id is null)
     order by k.olusturma, k.id;
end $$;

-- SINIF AYRINTISI (4. tur): tek işçilik kaydının teslim eki, teslim anındaki çalışan sınıf kaydı, bağlam dışı bölüm izi ve — AYRI, yalnız bilgi —
-- bugünkü sınıf / bağlar / ürün ayarı. Doğrulanmış kayıt için de okunur (iz görünsün). Tutar / ücret DÖNMEZ. Yapan kimliği dönmez (yalnız "ben").
create function public.stk2_iscilik_sinif_ayrinti(p_kayit text) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  k public.stk2_iscilik_kayit;
  e public.stk2_iscilik_sinif;
  tc public.stk2_calisan_sinif;
  c public.stk2_calisan_sinif;
  a public.urun_stok_ayar;
  i public.stk2_iscilik_sinif_istisna;
  v_neden text;
  v_bugun text[];
begin
  perform public.stk2_a4h_sinif_yetki();
  select * into k from public.stk2_iscilik_kayit where id = p_kayit;
  if not found then raise exception 'İşçilik kaydı bulunamadı: %', coalesce(p_kayit, '(boş)') using errcode = 'M2433'; end if;
  select * into e from public.stk2_iscilik_sinif where kayit_id = k.id;
  select * into tc from public.stk2_calisan_sinif where id = e.calisan_sinif_id;
  select * into c from public.stk2_calisan_sinif where cari_id = k.personel_id and gecersiz_zamani is null;
  select * into a from public.urun_stok_ayar where urun_id = k.urun_id;
  select * into i from public.stk2_iscilik_sinif_istisna where kayit_id = k.id;
  v_neden := coalesce(case when e.kayit_id is null then 'sinif_dogrulanmamis' end, case when e.sinif is null then e.belirsiz_neden end,
    case when e.birim_id is null then 'birim_tanimsiz' end);
  select coalesce(array_agg(b.bolum_id order by b.bolum_id), '{}') into v_bugun from public.stk2_bolum_proses b
   where b.adim_turu = k.adim_turu and b.proses_id = k.proses_id and b.gecersiz_zamani is null;
  return jsonb_build_object(
    'kayit', jsonb_build_object('id', k.id, 'personel_id', k.personel_id, 'personel_ad', (select x.unvan from public.cariler x where x.id = k.personel_id),
      'teslim_zamani', k.olusturma, 'uretim_id', k.uretim_id, 'urun_id', k.urun_id, 'adim_turu', k.adim_turu, 'proses_id', k.proses_id,
      'proses_ad', public.stk2_a4_proses_ad(k.adim_turu, k.proses_id), 'usta_rol', k.usta_rol, 'adet', k.adet, 'iptal', k.iptal),
    'teslim', case when e.kayit_id is null then null else jsonb_build_object(
      'teslimde', e.teslimde, 'sinif', e.sinif, 'sinif_kaynak', e.sinif_kaynak, 'bolum_id', e.bolum_id, 'bolum_ad', public.stk2_a4h_bolum_ad(e.bolum_id),
      'proses_bolumleri', coalesce((select jsonb_agg(jsonb_build_object('id', x, 'ad', public.stk2_a4h_bolum_ad(x)) order by x)
                                      from unnest(e.proses_bolumleri) x), '[]'::jsonb),
      'bolum_proses_id', e.bolum_proses_id, 'birim_id', e.birim_id, 'miktar_adim', e.miktar_adim, 'belirsiz_neden', e.belirsiz_neden,
      'calisan_sinif', case when tc.id is null then null else jsonb_build_object('id', tc.id, 'sinif', tc.sinif, 'bolum_id', tc.bolum_id,
        'bolum_ad', public.stk2_a4h_bolum_ad(tc.bolum_id), 'olusturma', tc.olusturma, 'bugun_gecerli', tc.gecersiz_zamani is null) end,
      'dogrulama_zamani', e.dogrulama_zamani, 'dogrulama_gerekce', e.dogrulama_gerekce, 'dogrulayan_ben', e.dogrulayan is not distinct from auth.uid()
        and e.dogrulayan is not null) end,
    'bekleyen', not k.iptal and v_neden is not null,
    'neden', v_neden, 'neden_metni', public.stk2_a4h_engel_metni(v_neden),
    'baglam_disi', case when i.id is null then null else jsonb_build_object('bolum_id', i.bolum_id, 'bolum_ad', public.stk2_a4h_bolum_ad(i.bolum_id),
      'teslim_proses_bolumleri', to_jsonb(i.teslim_proses_bolumleri), 'gerekce', i.gerekce, 'zaman', i.zaman,
      'yapan_ben', i.yapan is not distinct from auth.uid() and i.yapan is not null) end,
    'bugun_bilgi', jsonb_build_object('calisan_sinif', c.sinif, 'bolum_id', c.bolum_id, 'bolum_ad', public.stk2_a4h_bolum_ad(c.bolum_id),
      'proses_bolumleri', coalesce((select jsonb_agg(jsonb_build_object('id', x, 'ad', public.stk2_a4h_bolum_ad(x)) order by x) from unnest(v_bugun) x), '[]'::jsonb),
      'birim_id', a.ana_birim_id,
      'miktar_adim', case when a.urun_id is not null then trim_scale(coalesce(a.adim, round(power(10::numeric, -a.ondalik), a.ondalik))) end));
end $$;

-- ───────────────────────────── 6. DENETİM (MB-3 ve taslak bütünlüğü) ─────────────────────────────
-- Her sınamadan sonra 0 satır. Uygulama rollerine kapalı.
create view public.stk2_a4h_denetim_v as
  with pay as (
    select s.kayit_id, sum(s.miktar) miktar, sum(s.tutar) tutar
      from public.stk2_hakedis_satir s join public.stk2_hakedis h on h.id = s.hakedis_id
     where s.durum = 'gecerli' and h.durum = 'taslak' group by s.kayit_id)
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
   where s.durum = 'gecerli' and h.durum <> 'taslak'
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

-- ───────────────────────────── 7. ERİŞİM ─────────────────────────────
-- Tablolar, dizi ve denetim görünümü uygulama rollerine KAPALI (RLS açık, politika yok, hak yok). İç işlevler (stk2_a4h_*) açılmaz;
-- yalnız 19 uç işlev (10 taslak + 9 sınıf) authenticated'a açılır.
do $$
declare
  t text;
  r text;
  roller text[];
  uc text[] := array['stk2_hakedis_taslak_ac', 'stk2_hakedis_satir_ekle', 'stk2_hakedis_satir_cikar', 'stk2_hakedis_taslak_iptal',
    'stk2_hakedis_gozden_gecir', 'stk2_hakedis_adaylari', 'stk2_hakedis_onizle', 'stk2_hakedis_taslaklari', 'stk2_hakedis_ayrinti', 'stk2_hakedis_istek_sonuc',
    'stk2_calisan_sinif_tanimla', 'stk2_calisan_sinif_kaldir', 'stk2_bolum_proses_bagla', 'stk2_bolum_proses_kaldir', 'stk2_iscilik_sinif_dogrula',
    'stk2_calisan_siniflari', 'stk2_bolum_prosesleri', 'stk2_iscilik_sinif_bekleyenler', 'stk2_iscilik_sinif_ayrinti'];
begin
  select coalesce(array_agg(rolname order by rolname), '{}') into roller from pg_roles where rolname in ('anon', 'authenticated', 'service_role');
  foreach t in array array['stk2_hakedis', 'stk2_hakedis_satir', 'stk2_hakedis_iz', 'stk2_hakedis_istek', 'stk2_calisan_sinif', 'stk2_bolum_proses',
      'stk2_iscilik_sinif', 'stk2_iscilik_sinif_istisna'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public', t);
    foreach r in array roller loop execute format('revoke all on public.%I from %I', t, r); end loop;
  end loop;
  revoke all on public.stk2_a4h_denetim_v from public;
  foreach r in array roller loop execute format('revoke all on public.stk2_a4h_denetim_v from %I', r); end loop;
  revoke all on sequence public.stk2_hakedis_iz_id_seq from public;
  foreach r in array roller loop execute format('revoke all on sequence public.stk2_hakedis_iz_id_seq from %I', r); end loop;
  for t in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and (p.proname like 'stk2_a4h%' or p.proname = any (uc)) loop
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
