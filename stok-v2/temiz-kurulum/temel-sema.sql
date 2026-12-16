-- =====================================================================================================================
--  AÇIK TEMEL ŞEMA TANIMI (17 Aralık 2026; 241 YÖ-3) — temiz kurulum zinciri §4d. YALNIZ YEREL ZİNCİR (canlıya uygulanmaz).
-- =====================================================================================================================
--  NEDEN: Temel tablolar zincirde `stok-v2/test/eski-tablolar.sql` + `test/ekran/sema-tamamla.sql` (TEST dosyaları) ve den210y hizalama
--  dosyalarıyla kuruluyor; depoda canlının ilk şema dosyaları yok. sema-kaynak.py ölçümünde 184 sütunun test dışı kaynağı yoktu
--  (KAYNAKSIZ). Bu dosya o sütunları yeni sistemin kullandığı biçimiyle AÇIKÇA tanımlar ve kurulum sonunda zorlar / doğrular.
--
--  KESİNLEŞTİRME KURALI (ölçüldü, 17 Aralık, taban tk_dar): bir sütun ancak şunlardan biri onu kullanıyorsa tanımda yer alır —
--    (a) sunucu işlevi / görünümü gövdesinde adı geçiyor (sayı yorumda: "sunucu N"), ya da
--    (b) istemcinin satır ↔ sütun eşlemesinde (src/035-sema.jsx) var — istemci PostgREST ile bu sütunları yazar/okur ("istemci eşlemesi").
--  Sonuç: 184 kaynaksız sütunun 184'ü de (a) ya da (b) ile kullanılıyor → çıkarılacak sütun YOK. 183'ü bu dosyada; 184.
--  (stk2_a3_durum_izin.xact, xid8) kaynaksız değildi: kaynağı stok-v2/model2/M3-uretim.sql, ölçüm düzenli ifadesi xid8'i tanımıyordu
--  (sema-kaynak.py düzeltildi). Sunucu kullanımı 0 olan 12 sütun (cariler.resim, onaylar.tip/durum, stok_rezervasyonlari.birim,
--  uretim.termin/not_metni/olusturuldu, uretim_atamalari.verildi_mi/verilme_tarihi/tamir_kaynak_proses/tamir_sebep/tamir_ucret) istemci
--  eşlemesinde: istemci bunları gönderdiği için sütun yokken PostgREST yazması düşer — kalır.
--
--  siparisler.olusturma KARARI: sütun EKLENMEZ. siparisler'de oluşturma bilgisi `olusturuldu` (text, istemci eşlemesi) ve `tarih`.
--  Hiçbir sunucu işlevi / görünümü siparisler.olusturma'yı okumuyor (okusaydı zincirde kurulamazdı); istemcinin tek kullanımı (kabul
--  ekranı sıralaması) 1.744.941'de `order=tarih.desc.nullslast,siparis_no.desc`'e çevrildi; kalan siparis seçimleri (159-stk2-ihtiyac:93,
--  kabul:133, sevk:119) olusturma istemiyor. Mevcut tarih düzeltmesi yeterli — sırf eski şemaya benzemek için sütun eklenmez.
--
--  TÜRLER: zincirdeki türler korunur (tarihler istemcide ISO metin olarak tutulduğu için text; miktar/tutar numeric; yapılar jsonb).
--  Tür DEĞİŞTİRİLMEZ, doğrulanır: `alter column … type` bağımlı görünümler yüzünden aynı türe bile çalışmaz; fark varsa DUR.
--  SEÇİMLER (ölçüyle sınandı: kabul koşuları bu dosya kuruluyken temiz):
--    · `surum` integer NOT NULL DEFAULT 1 (sürüm çakışma denetimi — korumali_yaz / surum_arttir — boş sürümle çalışamaz; istemci yeni
--      satırı surum:1 ile gönderir, 040-esitle.jsx:425; hiçbir yazma yolu boş sürüm göndermiyor).
--    · `olusturma` timestamptz NOT NULL DEFAULT now() (üretim / ürün / çöp; hakediş, işçilik, sevk / kabul faturalanacak görünümleri
--      sıralar / süzer — boş değer sırayı bozar). İstemci göndermez; varsayılan doldurur.
--    · Öteki sütunlar BOŞ OLABİLİR (istemci isteğe bağlı alanları null gönderir); NOT NULL yalnız birincil anahtarlar, cariler.unvan,
--      urunler.ad ve eski_varyantlar'ın tekil anahtar sütunları — zincirde zaten öyleydi.
--  GEREKLİ KISITLAR (yeni sistemin dayandığı, zincirde var — burada varlığı doğrulanır, yoksa DUR): birincil anahtarlar;
--    siparis_kalemleri.siparis_id → siparisler (on delete cascade); uretim_atamalari.uretim_id → uretim (on delete cascade);
--    urunler renk_kullanimi / olcu_kullanimi denetimleri; urunler.stok_no kısmi tekil indeksi; eski_varyantlar (urun_id, renk, beden) tekil.
--  YENİ KISIT EKLENMEDİ (seçim): ör. stok_rezervasyonlari.siparis_id yabancı anahtarı, siparis_no tekilliği — kodun buna dayandığı
--    ölçülmedi; eklemek meşru akışları (iptal / çöp) kırabilir. Gerekirse ayrı karar.
--
--  eski_* TABLOLARI: geçiş işlevlerinin (stk_gecis / car_gecis …) eski adla bıraktığı tablolar. Temiz kurulumda BOŞ. Yalnız geçiş için
--  değiller: eski_muhasebe hâlâ fis_iptal / fis_iptal_toplu / b3a2_tanimlar / yazma_yetkisi … tarafından okunuyor; eski_varyantlar
--  stk_fis_kaydet / hy_varyant_koru tarafından. Öteki eski_* sütunlarını goc / geri_don / gecis işlevleri okur. Bu işlevler zincirde
--  olduğu sürece tablolar ve sütunlar kalır (kaldırmak bu işin kapsamı dışında).
--
--  SIRA: zincirin SONUNDA (§4c'den sonra, D1 açılışından önce). Erken uygulanırsa sonraki hizalama dosyalarının (hiza-uretim-olusturma-asama,
--  taban-cop-olusturma …) `if not exists` önkoşullarını değiştirebilirdi; burada son durumu tanımlar, zorlar ve doğrular. Tekrar çalışır.
-- =====================================================================================================================

-- cariler
alter table public.cariler
  add column if not exists id text primary key,                           -- sunucu 33 · istemci eşlemesi
  add column if not exists unvan text not null,               -- sunucu 22 · istemci eşlemesi
  add column if not exists tip text,                          -- sunucu 6 · istemci eşlemesi
  add column if not exists ek jsonb,                          -- sunucu 8 · istemci eşlemesi
  add column if not exists telefon text,                      -- sunucu 1 · istemci eşlemesi
  add column if not exists vergi_no text,                     -- sunucu 1 · istemci eşlemesi
  add column if not exists adres text,                        -- sunucu 2 · istemci eşlemesi
  add column if not exists para_birimi text,                  -- sunucu 5 · istemci eşlemesi
  add column if not exists resim text,                        -- sunucu 0 · istemci eşlemesi
  add column if not exists barkod_kodu text,                  -- sunucu 1 · istemci eşlemesi
  add column if not exists bagli_prosesler jsonb,             -- sunucu 1 · istemci eşlemesi
  add column if not exists fiyat_grubu text,                  -- sunucu 1 · istemci eşlemesi
  add column if not exists pasif boolean,                     -- sunucu 5 · istemci eşlemesi
  add column if not exists surum integer default 1 not null;  -- sunucu 10 · istemci eşlemesi
alter table public.cariler alter column unvan set not null, alter column surum set default 1, alter column surum set not null;

-- cop
alter table public.cop
  add column if not exists id text primary key,                                                    -- sunucu 5 · istemci eşlemesi
  add column if not exists tur text,                                                   -- sunucu 5 · istemci eşlemesi
  add column if not exists baslik text,                                                -- sunucu 1 · istemci eşlemesi
  add column if not exists veri jsonb,                                                 -- sunucu 6 · istemci eşlemesi
  add column if not exists silen text,                                                 -- sunucu 1 · istemci eşlemesi
  add column if not exists surum integer default 1 not null,                           -- sunucu 2 · istemci eşlemesi
  add column if not exists olusturma timestamp with time zone default now() not null;  -- sunucu 1
alter table public.cop alter column surum set default 1, alter column surum set not null, alter column olusturma set default now(), alter column olusturma set not null;

-- eski_cari_hareketleri
alter table public.eski_cari_hareketleri
  add column if not exists id text primary key,                         -- sunucu 4 · istemci eşlemesi
  add column if not exists cari_id text,                    -- sunucu 2 · istemci eşlemesi
  add column if not exists tarih date,                      -- sunucu 1 · istemci eşlemesi
  add column if not exists zaman timestamp with time zone,  -- sunucu 1 · istemci eşlemesi
  add column if not exists yon text,                        -- sunucu 2 · istemci eşlemesi
  add column if not exists tutar numeric,                   -- sunucu 2 · istemci eşlemesi
  add column if not exists para_birimi text,                -- sunucu 1 · istemci eşlemesi
  add column if not exists odeme_sekli text,                -- sunucu 1 · istemci eşlemesi
  add column if not exists vade text,                       -- sunucu 1 · istemci eşlemesi
  add column if not exists defter text,                     -- sunucu 1 · istemci eşlemesi
  add column if not exists fis_no text,                     -- sunucu 1 · istemci eşlemesi
  add column if not exists siparis_no text,                 -- sunucu 1 · istemci eşlemesi
  add column if not exists uretim_id text,                  -- sunucu 1 · istemci eşlemesi
  add column if not exists urun_ad text,                    -- sunucu 1 · istemci eşlemesi
  add column if not exists renk text,                       -- sunucu 1 · istemci eşlemesi
  add column if not exists aciklama text,                   -- sunucu 2 · istemci eşlemesi
  add column if not exists ek jsonb;                        -- sunucu 2 · istemci eşlemesi

-- eski_gorevler
alter table public.eski_gorevler
  add column if not exists surum integer default 1 not null;  -- sunucu 1 · istemci eşlemesi
alter table public.eski_gorevler alter column surum set default 1, alter column surum set not null;

-- eski_modeller
alter table public.eski_modeller
  add column if not exists surum integer default 1 not null;  -- sunucu 1 · istemci eşlemesi
alter table public.eski_modeller alter column surum set default 1, alter column surum set not null;

-- eski_muhasebe
alter table public.eski_muhasebe
  add column if not exists id text primary key,     -- sunucu 15 · istemci eşlemesi
  add column if not exists veri jsonb;  -- sunucu 9 · istemci eşlemesi

-- eski_stok_hareketleri
alter table public.eski_stok_hareketleri
  add column if not exists id text primary key,                               -- sunucu 3 · istemci eşlemesi
  add column if not exists urun_id text,                          -- sunucu 2 · istemci eşlemesi
  add column if not exists renk text,                             -- sunucu 1 · istemci eşlemesi
  add column if not exists beden text,                            -- sunucu 1 · istemci eşlemesi
  add column if not exists miktar numeric,                        -- sunucu 1 · istemci eşlemesi
  add column if not exists kaynak text,                           -- sunucu 1 · istemci eşlemesi
  add column if not exists tarih text,                            -- sunucu 2 · istemci eşlemesi
  add column if not exists fis_no text,                           -- sunucu 1 · istemci eşlemesi
  add column if not exists siparis_no text,                       -- sunucu 1 · istemci eşlemesi
  add column if not exists cari_id text,                          -- sunucu 1 · istemci eşlemesi
  add column if not exists uretim_id text,                        -- sunucu 1 · istemci eşlemesi
  add column if not exists siparis_id text,                       -- sunucu 1 · istemci eşlemesi
  add column if not exists kalem_id text,                         -- sunucu 1 · istemci eşlemesi
  add column if not exists rezervasyon_siparis_id text,           -- sunucu 1 · istemci eşlemesi
  add column if not exists fazla_gonderim boolean default false,  -- sunucu 1 · istemci eşlemesi
  add column if not exists aciklama text,                         -- sunucu 1 · istemci eşlemesi
  add column if not exists ek jsonb;                              -- sunucu 1 · istemci eşlemesi
alter table public.eski_stok_hareketleri alter column fazla_gonderim set default false;

-- eski_varyantlar
alter table public.eski_varyantlar
  add column if not exists urun_id text not null,                         -- sunucu 5 · istemci eşlemesi
  add column if not exists renk text default 'Standart'::text not null,   -- sunucu 2 · istemci eşlemesi
  add column if not exists renk_id text,                                  -- sunucu 2 · istemci eşlemesi
  add column if not exists beden text default 'Standart'::text not null,  -- sunucu 2 · istemci eşlemesi
  add column if not exists miktar numeric default 0 not null,             -- sunucu 3 · istemci eşlemesi
  add column if not exists min_stok numeric default 0 not null;           -- sunucu 1 · istemci eşlemesi
alter table public.eski_varyantlar alter column urun_id set not null, alter column renk set default 'Standart'::text, alter column renk set not null, alter column beden set default 'Standart'::text, alter column beden set not null, alter column miktar set default 0, alter column miktar set not null, alter column min_stok set default 0, alter column min_stok set not null;

-- gunluk
alter table public.gunluk
  add column if not exists id text primary key,            -- sunucu 3 · istemci eşlemesi
  add column if not exists veri jsonb,         -- sunucu 3 · istemci eşlemesi
  add column if not exists zaman text,         -- sunucu 4 · istemci eşlemesi
  add column if not exists kullanici_id text,  -- sunucu 1
  add column if not exists kullanici_ad text,  -- sunucu 1
  add column if not exists eylem text,         -- sunucu 2
  add column if not exists kapsam text,        -- sunucu 2 · istemci eşlemesi
  add column if not exists ayrinti jsonb;      -- sunucu 2

-- onaylar
alter table public.onaylar
  add column if not exists id text primary key,                           -- sunucu 1 · istemci eşlemesi
  add column if not exists tip text,                          -- sunucu 0 · istemci eşlemesi
  add column if not exists veri jsonb,                        -- sunucu 1 · istemci eşlemesi
  add column if not exists durum text,                        -- sunucu 0 · istemci eşlemesi
  add column if not exists surum integer default 1 not null;  -- sunucu 1 · istemci eşlemesi
alter table public.onaylar alter column surum set default 1, alter column surum set not null;

-- siparis_kalemleri
alter table public.siparis_kalemleri
  add column if not exists id text primary key,                       -- sunucu 50 · istemci eşlemesi
  add column if not exists siparis_id text,               -- sunucu 34 · istemci eşlemesi
  add column if not exists urun_id text,                  -- sunucu 18 · istemci eşlemesi
  add column if not exists urun_ad text,                  -- sunucu 3 · istemci eşlemesi
  add column if not exists renk text,                     -- sunucu 10 · istemci eşlemesi
  add column if not exists beden text,                    -- sunucu 6 · istemci eşlemesi
  add column if not exists miktar numeric,                -- sunucu 28 · istemci eşlemesi
  add column if not exists karsilanan numeric default 0,  -- sunucu 15 · istemci eşlemesi
  add column if not exists fiyat numeric,                 -- sunucu 9 · istemci eşlemesi
  add column if not exists para_birimi text,              -- sunucu 1 · istemci eşlemesi
  add column if not exists birim text,                    -- sunucu 8 · istemci eşlemesi
  add column if not exists planlama jsonb,                -- sunucu 8 · istemci eşlemesi
  add column if not exists ambalaj jsonb,                 -- sunucu 3 · istemci eşlemesi
  add column if not exists rezervasyonlar jsonb,          -- sunucu 5 · istemci eşlemesi
  add column if not exists sira integer;                  -- sunucu 3 · istemci eşlemesi
alter table public.siparis_kalemleri alter column karsilanan set default 0;

-- siparisler
alter table public.siparisler
  add column if not exists id text primary key,                           -- sunucu 37 · istemci eşlemesi
  add column if not exists siparis_no text,                   -- sunucu 17 · istemci eşlemesi
  add column if not exists tip text,                          -- sunucu 20 · istemci eşlemesi
  add column if not exists cari_id text,                      -- sunucu 10 · istemci eşlemesi
  add column if not exists durum text,                        -- sunucu 15 · istemci eşlemesi
  add column if not exists surum integer default 1 not null,  -- sunucu 3 · istemci eşlemesi
  add column if not exists tarih text,                        -- sunucu 6 · istemci eşlemesi
  add column if not exists teslim_tarihi text,                -- sunucu 1 · istemci eşlemesi
  add column if not exists musteri_kodu text,                 -- sunucu 1 · istemci eşlemesi
  add column if not exists defter_tercihi text,               -- sunucu 1 · istemci eşlemesi
  add column if not exists kayit_para_birimi text,            -- sunucu 1 · istemci eşlemesi
  add column if not exists kayit_kurlari text,                -- sunucu 1 · istemci eşlemesi
  add column if not exists ambalaj text,                      -- sunucu 3 · istemci eşlemesi
  add column if not exists not_metni text,                    -- sunucu 1 · istemci eşlemesi
  add column if not exists olusturuldu text;                  -- sunucu 1 · istemci eşlemesi
alter table public.siparisler alter column surum set default 1, alter column surum set not null;

-- stok_rezervasyonlari
alter table public.stok_rezervasyonlari
  add column if not exists id text primary key,                           -- sunucu 16 · istemci eşlemesi
  add column if not exists siparis_id text,                   -- sunucu 10 · istemci eşlemesi
  add column if not exists miktar numeric,                    -- sunucu 7 · istemci eşlemesi
  add column if not exists tuketilen numeric,                 -- sunucu 6 · istemci eşlemesi
  add column if not exists urun_id text,                      -- sunucu 7 · istemci eşlemesi
  add column if not exists urun_ad text,                      -- sunucu 1 · istemci eşlemesi
  add column if not exists renk text,                         -- sunucu 7 · istemci eşlemesi
  add column if not exists beden text,                        -- sunucu 3 · istemci eşlemesi
  add column if not exists birim text,                        -- sunucu 0 · istemci eşlemesi
  add column if not exists siparis_no text,                   -- sunucu 5 · istemci eşlemesi
  add column if not exists uretim_no text,                    -- sunucu 4 · istemci eşlemesi
  add column if not exists tarih text,                        -- sunucu 1 · istemci eşlemesi
  add column if not exists surum integer default 1 not null;  -- sunucu 2 · istemci eşlemesi
alter table public.stok_rezervasyonlari alter column surum set default 1, alter column surum set not null;

-- tanimlar
alter table public.tanimlar
  add column if not exists id text primary key,                           -- sunucu 42 · istemci eşlemesi
  add column if not exists veri jsonb,                        -- sunucu 26 · istemci eşlemesi
  add column if not exists surum integer default 1 not null;  -- sunucu 5 · istemci eşlemesi
alter table public.tanimlar alter column surum set default 1, alter column surum set not null;

-- uretim
alter table public.uretim
  add column if not exists id text primary key,                                                    -- sunucu 82 · istemci eşlemesi
  add column if not exists siparis_no text,                                            -- sunucu 21 · istemci eşlemesi
  add column if not exists urun_id text,                                               -- sunucu 36 · istemci eşlemesi
  add column if not exists asama text default 'Planlandı'::text,                       -- sunucu 8 · istemci eşlemesi
  add column if not exists surum integer default 1 not null,                           -- sunucu 4 · istemci eşlemesi
  add column if not exists rezervasyon_siparis_id text,                                -- sunucu 16 · istemci eşlemesi
  add column if not exists takip_kodu text,                                            -- sunucu 2 · istemci eşlemesi
  add column if not exists model text,                                                 -- sunucu 6 · istemci eşlemesi
  add column if not exists renk text,                                                  -- sunucu 18 · istemci eşlemesi
  add column if not exists adet numeric,                                               -- sunucu 26 · istemci eşlemesi
  add column if not exists beden_miktarlari jsonb,                                     -- sunucu 8 · istemci eşlemesi
  add column if not exists proses_ilerleme jsonb,                                      -- sunucu 9 · istemci eşlemesi
  add column if not exists ambalaj jsonb,                                              -- sunucu 5 · istemci eşlemesi
  add column if not exists termin text,                                                -- sunucu 0 · istemci eşlemesi
  add column if not exists stoga_eklendi_mi boolean,                                   -- sunucu 9 · istemci eşlemesi
  add column if not exists hurda_telafisi_mi boolean,                                  -- sunucu 2 · istemci eşlemesi
  add column if not exists hurda_kaynak_uretim_no text,                                -- sunucu 1 · istemci eşlemesi
  add column if not exists not_metni text,                                             -- sunucu 0 · istemci eşlemesi
  add column if not exists olusturuldu text,                                           -- sunucu 0 · istemci eşlemesi
  add column if not exists olusturma timestamp with time zone default now() not null;  -- sunucu 10
alter table public.uretim alter column asama set default 'Planlandı'::text, alter column surum set default 1, alter column surum set not null, alter column olusturma set default now(), alter column olusturma set not null;

-- uretim_atamalari
alter table public.uretim_atamalari
  add column if not exists id text primary key,                   -- sunucu 15 · istemci eşlemesi
  add column if not exists uretim_id text,            -- sunucu 11 · istemci eşlemesi
  add column if not exists proses text,               -- sunucu 6 · istemci eşlemesi
  add column if not exists personel_id text,          -- sunucu 1 · istemci eşlemesi
  add column if not exists beden_miktarlari jsonb,    -- sunucu 4 · istemci eşlemesi
  add column if not exists miktar numeric,            -- sunucu 7 · istemci eşlemesi
  add column if not exists verildi_mi boolean,        -- sunucu 0 · istemci eşlemesi
  add column if not exists verilme_tarihi text,       -- sunucu 0 · istemci eşlemesi
  add column if not exists tamamlandi_mi boolean,     -- sunucu 7 · istemci eşlemesi
  add column if not exists tamamlanma_tarihi text,    -- sunucu 1 · istemci eşlemesi
  add column if not exists sonuc jsonb,               -- sunucu 6 · istemci eşlemesi
  add column if not exists tamir_mi boolean,          -- sunucu 2 · istemci eşlemesi
  add column if not exists tamir_kaynak_proses text,  -- sunucu 0 · istemci eşlemesi
  add column if not exists tamir_sebep text,          -- sunucu 0 · istemci eşlemesi
  add column if not exists tamir_ucret numeric,       -- sunucu 0 · istemci eşlemesi
  add column if not exists tamir_hammaddeler jsonb;   -- sunucu 2 · istemci eşlemesi

-- urunler
alter table public.urunler
  add column if not exists id text primary key,                                                    -- sunucu 58 · istemci eşlemesi
  add column if not exists ad text not null,                                           -- sunucu 43 · istemci eşlemesi
  add column if not exists kategori text,                                              -- sunucu 9 · istemci eşlemesi
  add column if not exists veri jsonb,                                                 -- sunucu 14 · istemci eşlemesi
  add column if not exists birim text,                                                 -- sunucu 17 · istemci eşlemesi
  add column if not exists malzeme_tipi text,                                          -- sunucu 5 · istemci eşlemesi
  add column if not exists mamul_tipi text,                                            -- sunucu 1 · istemci eşlemesi
  add column if not exists olcu_tipi text,                                             -- sunucu 5 · istemci eşlemesi
  add column if not exists alis_fiyati numeric,                                        -- sunucu 5 · istemci eşlemesi
  add column if not exists alis_para_birimi text,                                      -- sunucu 1 · istemci eşlemesi
  add column if not exists satis_fiyati numeric,                                       -- sunucu 5 · istemci eşlemesi
  add column if not exists tedarikci_id text,                                          -- sunucu 1 · istemci eşlemesi
  add column if not exists varsayilan_proses text,                                     -- sunucu 1 · istemci eşlemesi
  add column if not exists paketleme_notu text,                                        -- sunucu 1 · istemci eşlemesi
  add column if not exists kapak_resmi text,                                           -- sunucu 1 · istemci eşlemesi
  add column if not exists renk_resimleri jsonb,                                       -- sunucu 2 · istemci eşlemesi
  add column if not exists recete jsonb,                                               -- sunucu 11 · istemci eşlemesi
  add column if not exists fiyat_kurallari jsonb,                                      -- sunucu 5 · istemci eşlemesi
  add column if not exists proses_ucretleri jsonb,                                     -- sunucu 2 · istemci eşlemesi
  add column if not exists ozel_kodlar jsonb,                                          -- sunucu 1 · istemci eşlemesi
  add column if not exists pasif boolean,                                              -- sunucu 8 · istemci eşlemesi
  add column if not exists surum integer default 1 not null,                           -- sunucu 3 · istemci eşlemesi
  add column if not exists olusturma timestamp with time zone default now() not null;  -- sunucu 12
alter table public.urunler alter column ad set not null, alter column surum set default 1, alter column surum set not null, alter column olusturma set default now(), alter column olusturma set not null;

-- DOĞRULAMA: her sütunun türü / NOT NULL / varsayılanı ve gerekli kısıtlar. Fark → DUR (kurulum burada kesilir).
do $$
declare v_fark text;
begin
  select string_agg(format('%s.%s (beklenen %s%s%s · zincir %s)', b.t, b.c, b.tur, case when b.nn then ' not null' else '' end,
           case when b.d <> '' then ' default ' || b.d else '' end,
           coalesce(format_type(a.atttypid, a.atttypmod) || case when a.attnotnull then ' not null' else '' end
                    || coalesce(' default ' || pg_get_expr(d.adbin, d.adrelid), ''), 'YOK')), '; ')
    into v_fark
    from (values
    ('cariler', 'id', 'text', true, ''),
    ('cariler', 'unvan', 'text', true, ''),
    ('cariler', 'tip', 'text', false, ''),
    ('cariler', 'ek', 'jsonb', false, ''),
    ('cariler', 'telefon', 'text', false, ''),
    ('cariler', 'vergi_no', 'text', false, ''),
    ('cariler', 'adres', 'text', false, ''),
    ('cariler', 'para_birimi', 'text', false, ''),
    ('cariler', 'resim', 'text', false, ''),
    ('cariler', 'barkod_kodu', 'text', false, ''),
    ('cariler', 'bagli_prosesler', 'jsonb', false, ''),
    ('cariler', 'fiyat_grubu', 'text', false, ''),
    ('cariler', 'pasif', 'boolean', false, ''),
    ('cariler', 'surum', 'integer', true, '1'),
    ('cop', 'id', 'text', true, ''),
    ('cop', 'tur', 'text', false, ''),
    ('cop', 'baslik', 'text', false, ''),
    ('cop', 'veri', 'jsonb', false, ''),
    ('cop', 'silen', 'text', false, ''),
    ('cop', 'surum', 'integer', true, '1'),
    ('cop', 'olusturma', 'timestamp with time zone', true, 'now()'),
    ('eski_cari_hareketleri', 'id', 'text', true, ''),
    ('eski_cari_hareketleri', 'cari_id', 'text', false, ''),
    ('eski_cari_hareketleri', 'tarih', 'date', false, ''),
    ('eski_cari_hareketleri', 'zaman', 'timestamp with time zone', false, ''),
    ('eski_cari_hareketleri', 'yon', 'text', false, ''),
    ('eski_cari_hareketleri', 'tutar', 'numeric', false, ''),
    ('eski_cari_hareketleri', 'para_birimi', 'text', false, ''),
    ('eski_cari_hareketleri', 'odeme_sekli', 'text', false, ''),
    ('eski_cari_hareketleri', 'vade', 'text', false, ''),
    ('eski_cari_hareketleri', 'defter', 'text', false, ''),
    ('eski_cari_hareketleri', 'fis_no', 'text', false, ''),
    ('eski_cari_hareketleri', 'siparis_no', 'text', false, ''),
    ('eski_cari_hareketleri', 'uretim_id', 'text', false, ''),
    ('eski_cari_hareketleri', 'urun_ad', 'text', false, ''),
    ('eski_cari_hareketleri', 'renk', 'text', false, ''),
    ('eski_cari_hareketleri', 'aciklama', 'text', false, ''),
    ('eski_cari_hareketleri', 'ek', 'jsonb', false, ''),
    ('eski_gorevler', 'surum', 'integer', true, '1'),
    ('eski_modeller', 'surum', 'integer', true, '1'),
    ('eski_muhasebe', 'id', 'text', true, ''),
    ('eski_muhasebe', 'veri', 'jsonb', false, ''),
    ('eski_stok_hareketleri', 'id', 'text', true, ''),
    ('eski_stok_hareketleri', 'urun_id', 'text', false, ''),
    ('eski_stok_hareketleri', 'renk', 'text', false, ''),
    ('eski_stok_hareketleri', 'beden', 'text', false, ''),
    ('eski_stok_hareketleri', 'miktar', 'numeric', false, ''),
    ('eski_stok_hareketleri', 'kaynak', 'text', false, ''),
    ('eski_stok_hareketleri', 'tarih', 'text', false, ''),
    ('eski_stok_hareketleri', 'fis_no', 'text', false, ''),
    ('eski_stok_hareketleri', 'siparis_no', 'text', false, ''),
    ('eski_stok_hareketleri', 'cari_id', 'text', false, ''),
    ('eski_stok_hareketleri', 'uretim_id', 'text', false, ''),
    ('eski_stok_hareketleri', 'siparis_id', 'text', false, ''),
    ('eski_stok_hareketleri', 'kalem_id', 'text', false, ''),
    ('eski_stok_hareketleri', 'rezervasyon_siparis_id', 'text', false, ''),
    ('eski_stok_hareketleri', 'fazla_gonderim', 'boolean', false, 'false'),
    ('eski_stok_hareketleri', 'aciklama', 'text', false, ''),
    ('eski_stok_hareketleri', 'ek', 'jsonb', false, ''),
    ('eski_varyantlar', 'urun_id', 'text', true, ''),
    ('eski_varyantlar', 'renk', 'text', true, '''Standart''::text'),
    ('eski_varyantlar', 'renk_id', 'text', false, ''),
    ('eski_varyantlar', 'beden', 'text', true, '''Standart''::text'),
    ('eski_varyantlar', 'miktar', 'numeric', true, '0'),
    ('eski_varyantlar', 'min_stok', 'numeric', true, '0'),
    ('gunluk', 'id', 'text', true, ''),
    ('gunluk', 'veri', 'jsonb', false, ''),
    ('gunluk', 'zaman', 'text', false, ''),
    ('gunluk', 'kullanici_id', 'text', false, ''),
    ('gunluk', 'kullanici_ad', 'text', false, ''),
    ('gunluk', 'eylem', 'text', false, ''),
    ('gunluk', 'kapsam', 'text', false, ''),
    ('gunluk', 'ayrinti', 'jsonb', false, ''),
    ('onaylar', 'id', 'text', true, ''),
    ('onaylar', 'tip', 'text', false, ''),
    ('onaylar', 'veri', 'jsonb', false, ''),
    ('onaylar', 'durum', 'text', false, ''),
    ('onaylar', 'surum', 'integer', true, '1'),
    ('siparis_kalemleri', 'id', 'text', true, ''),
    ('siparis_kalemleri', 'siparis_id', 'text', false, ''),
    ('siparis_kalemleri', 'urun_id', 'text', false, ''),
    ('siparis_kalemleri', 'urun_ad', 'text', false, ''),
    ('siparis_kalemleri', 'renk', 'text', false, ''),
    ('siparis_kalemleri', 'beden', 'text', false, ''),
    ('siparis_kalemleri', 'miktar', 'numeric', false, ''),
    ('siparis_kalemleri', 'karsilanan', 'numeric', false, '0'),
    ('siparis_kalemleri', 'fiyat', 'numeric', false, ''),
    ('siparis_kalemleri', 'para_birimi', 'text', false, ''),
    ('siparis_kalemleri', 'birim', 'text', false, ''),
    ('siparis_kalemleri', 'planlama', 'jsonb', false, ''),
    ('siparis_kalemleri', 'ambalaj', 'jsonb', false, ''),
    ('siparis_kalemleri', 'rezervasyonlar', 'jsonb', false, ''),
    ('siparis_kalemleri', 'sira', 'integer', false, ''),
    ('siparisler', 'id', 'text', true, ''),
    ('siparisler', 'siparis_no', 'text', false, ''),
    ('siparisler', 'tip', 'text', false, ''),
    ('siparisler', 'cari_id', 'text', false, ''),
    ('siparisler', 'durum', 'text', false, ''),
    ('siparisler', 'surum', 'integer', true, '1'),
    ('siparisler', 'tarih', 'text', false, ''),
    ('siparisler', 'teslim_tarihi', 'text', false, ''),
    ('siparisler', 'musteri_kodu', 'text', false, ''),
    ('siparisler', 'defter_tercihi', 'text', false, ''),
    ('siparisler', 'kayit_para_birimi', 'text', false, ''),
    ('siparisler', 'kayit_kurlari', 'text', false, ''),
    ('siparisler', 'ambalaj', 'text', false, ''),
    ('siparisler', 'not_metni', 'text', false, ''),
    ('siparisler', 'olusturuldu', 'text', false, ''),
    ('stok_rezervasyonlari', 'id', 'text', true, ''),
    ('stok_rezervasyonlari', 'siparis_id', 'text', false, ''),
    ('stok_rezervasyonlari', 'miktar', 'numeric', false, ''),
    ('stok_rezervasyonlari', 'tuketilen', 'numeric', false, ''),
    ('stok_rezervasyonlari', 'urun_id', 'text', false, ''),
    ('stok_rezervasyonlari', 'urun_ad', 'text', false, ''),
    ('stok_rezervasyonlari', 'renk', 'text', false, ''),
    ('stok_rezervasyonlari', 'beden', 'text', false, ''),
    ('stok_rezervasyonlari', 'birim', 'text', false, ''),
    ('stok_rezervasyonlari', 'siparis_no', 'text', false, ''),
    ('stok_rezervasyonlari', 'uretim_no', 'text', false, ''),
    ('stok_rezervasyonlari', 'tarih', 'text', false, ''),
    ('stok_rezervasyonlari', 'surum', 'integer', true, '1'),
    ('tanimlar', 'id', 'text', true, ''),
    ('tanimlar', 'veri', 'jsonb', false, ''),
    ('tanimlar', 'surum', 'integer', true, '1'),
    ('uretim', 'id', 'text', true, ''),
    ('uretim', 'siparis_no', 'text', false, ''),
    ('uretim', 'urun_id', 'text', false, ''),
    ('uretim', 'asama', 'text', false, '''Planlandı''::text'),
    ('uretim', 'surum', 'integer', true, '1'),
    ('uretim', 'rezervasyon_siparis_id', 'text', false, ''),
    ('uretim', 'takip_kodu', 'text', false, ''),
    ('uretim', 'model', 'text', false, ''),
    ('uretim', 'renk', 'text', false, ''),
    ('uretim', 'adet', 'numeric', false, ''),
    ('uretim', 'beden_miktarlari', 'jsonb', false, ''),
    ('uretim', 'proses_ilerleme', 'jsonb', false, ''),
    ('uretim', 'ambalaj', 'jsonb', false, ''),
    ('uretim', 'termin', 'text', false, ''),
    ('uretim', 'stoga_eklendi_mi', 'boolean', false, ''),
    ('uretim', 'hurda_telafisi_mi', 'boolean', false, ''),
    ('uretim', 'hurda_kaynak_uretim_no', 'text', false, ''),
    ('uretim', 'not_metni', 'text', false, ''),
    ('uretim', 'olusturuldu', 'text', false, ''),
    ('uretim', 'olusturma', 'timestamp with time zone', true, 'now()'),
    ('uretim_atamalari', 'id', 'text', true, ''),
    ('uretim_atamalari', 'uretim_id', 'text', false, ''),
    ('uretim_atamalari', 'proses', 'text', false, ''),
    ('uretim_atamalari', 'personel_id', 'text', false, ''),
    ('uretim_atamalari', 'beden_miktarlari', 'jsonb', false, ''),
    ('uretim_atamalari', 'miktar', 'numeric', false, ''),
    ('uretim_atamalari', 'verildi_mi', 'boolean', false, ''),
    ('uretim_atamalari', 'verilme_tarihi', 'text', false, ''),
    ('uretim_atamalari', 'tamamlandi_mi', 'boolean', false, ''),
    ('uretim_atamalari', 'tamamlanma_tarihi', 'text', false, ''),
    ('uretim_atamalari', 'sonuc', 'jsonb', false, ''),
    ('uretim_atamalari', 'tamir_mi', 'boolean', false, ''),
    ('uretim_atamalari', 'tamir_kaynak_proses', 'text', false, ''),
    ('uretim_atamalari', 'tamir_sebep', 'text', false, ''),
    ('uretim_atamalari', 'tamir_ucret', 'numeric', false, ''),
    ('uretim_atamalari', 'tamir_hammaddeler', 'jsonb', false, ''),
    ('urunler', 'id', 'text', true, ''),
    ('urunler', 'ad', 'text', true, ''),
    ('urunler', 'kategori', 'text', false, ''),
    ('urunler', 'veri', 'jsonb', false, ''),
    ('urunler', 'birim', 'text', false, ''),
    ('urunler', 'malzeme_tipi', 'text', false, ''),
    ('urunler', 'mamul_tipi', 'text', false, ''),
    ('urunler', 'olcu_tipi', 'text', false, ''),
    ('urunler', 'alis_fiyati', 'numeric', false, ''),
    ('urunler', 'alis_para_birimi', 'text', false, ''),
    ('urunler', 'satis_fiyati', 'numeric', false, ''),
    ('urunler', 'tedarikci_id', 'text', false, ''),
    ('urunler', 'varsayilan_proses', 'text', false, ''),
    ('urunler', 'paketleme_notu', 'text', false, ''),
    ('urunler', 'kapak_resmi', 'text', false, ''),
    ('urunler', 'renk_resimleri', 'jsonb', false, ''),
    ('urunler', 'recete', 'jsonb', false, ''),
    ('urunler', 'fiyat_kurallari', 'jsonb', false, ''),
    ('urunler', 'proses_ucretleri', 'jsonb', false, ''),
    ('urunler', 'ozel_kodlar', 'jsonb', false, ''),
    ('urunler', 'pasif', 'boolean', false, ''),
    ('urunler', 'surum', 'integer', true, '1'),
    ('urunler', 'olusturma', 'timestamp with time zone', true, 'now()')
    ) b(t, c, tur, nn, d)
    left join pg_attribute a on a.attrelid = to_regclass('public.' || b.t) and a.attname = b.c and not a.attisdropped
    left join pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum
   where a.attnum is null or format_type(a.atttypid, a.atttypmod) <> b.tur or a.attnotnull <> b.nn
      or coalesce(pg_get_expr(d.adbin, d.adrelid), '') <> b.d;
  if v_fark is not null then raise exception 'temel şema tanımıyla uyuşmayan sütun: %', v_fark; end if;

  select string_agg(k, ', ') into v_fark from (values
      ('cariler_pkey'), ('cop_pkey'), ('gunluk_pkey'), ('onaylar_pkey'), ('siparisler_pkey'), ('siparis_kalemleri_pkey'),
      ('stok_rezervasyonlari_pkey'), ('tanimlar_pkey'), ('uretim_pkey'), ('uretim_atamalari_pkey'), ('urunler_pkey'),
      ('cari_hareketleri_pkey'), ('stok_hareketleri_pkey'), ('muhasebe_pkey'), ('gorevler_pkey'), ('modeller_pkey'),
      ('siparis_kalemleri_siparis_id_fkey'), ('uretim_atamalari_uretim_id_fkey'), ('cari_hareketleri_cari_id_fkey'),
      ('urunler_renk_kullanimi_kontrol'), ('urunler_olcu_kullanimi_kontrol'), ('varyantlar_urun_id_renk_beden_key')) q(k)
   where not exists (select 1 from pg_constraint where connamespace = 'public'::regnamespace and conname = q.k and convalidated);
  if v_fark is not null then raise exception 'temel şemada gerekli kısıt yok / doğrulanmamış: %', v_fark; end if;
  if (select pg_get_constraintdef(oid) from pg_constraint where conname = 'siparis_kalemleri_siparis_id_fkey' and connamespace = 'public'::regnamespace)
       not like '%REFERENCES siparisler(id) ON DELETE CASCADE'
     or (select pg_get_constraintdef(oid) from pg_constraint where conname = 'uretim_atamalari_uretim_id_fkey' and connamespace = 'public'::regnamespace)
       not like '%REFERENCES uretim(id) ON DELETE CASCADE' then
    raise exception 'temel şema: sipariş kalemi / üretim ataması yabancı anahtarı beklenen biçimde değil';
  end if;
  if not exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'urunler_stok_no_tekil'
                   and indexdef like 'CREATE UNIQUE INDEX%(stok_no) WHERE (stok_no IS NOT NULL)') then
    raise exception 'temel şema: urunler.stok_no tekil indeksi yok';
  end if;
end $$;
