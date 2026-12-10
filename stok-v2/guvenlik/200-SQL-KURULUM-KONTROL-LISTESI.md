# 200 — Renk açı tablosu ve 199 kurulumu: tek kontrol listesi (10 Aralık)

1.744.467 yayına girdiğinde (#425, merge `5b1d44d`) iki sunucu paketi bekliyor: **renk açı fotoğrafları tablosu** ve
**199 üretim silme koruması**. Her SQL'i kullanıcı Supabase SQL Editor'da çalıştırır; **Claude canlı SQL çalıştırmaz**.
Her kurulum ve her geri alma **ayrı onaydır**. Sürüm kapısı (`min_istemci_surum` = 1.744.293) bu listede DEĞİŞMEZ.

**Temel kural:** 199 kurulup `199-…-dogrula-salt-okur.sql` "199 DOĞRULANDI | evet" verene kadar **gerçek firmada üretim silinmez**.
467 istemcisi, hiç iş verilmemiş üretim için silmeyi önermeye devam eder. Bu yüzden kural, sunucu koruması kurulana kadar bir işletme
kuralıdır; uygulama kendisi engellemez.

## 0. Dosyalar (sha256 — çalıştırmadan önce depodaki dosyayla karşılaştırın)

| Dosya | Ne yapar | sha256 |
|---|---|---|
| `stok-v2/guvenlik/8-yedek-envanter-salt-okur.sql` | yedek envanteri (salt okur; sayılar ve özetler, kişisel veri yok) | `4d80f8e74b53cf001c4d8c2d01b51fdb5cc231e19e4ffadbebd50196a6a541d7` |
| `stok-v2/guvenlik/200-sql-kurulum-on-durum-salt-okur.sql` | ön / son durum, tek satır (salt okur) | `587b105a6582b70eb9818c15281ca1288852a1d038166155ff194ef581cd6faa` |
| `urun-renk-gorselleri.sql` | renk açı tablosu KUR (yazar) | `b320cce2c322a4ce58ca34914a07edc845d5ca627b7e7deca516dd75d137097b` |
| `urun-renk-gorselleri-geri-al.sql` | renk açı tablosunu KAPAT (yazar; tablo silinmez, adı `_kapali` olur) | `d19eca5d0f206779ed4e9210970015858f57eb65b12f85612ea0e02899b9adbd` |
| `stok-v2/guvenlik/199-uretim-silme-koruma-uygula.sql` | 199 KUR (yazar; veriye dokunmaz) | `126cf53087a3c5aea00bfd632e481d0bf27ed837876ac477010a8c54e633ad07` |
| `stok-v2/guvenlik/199-uretim-silme-koruma-geri-al.sql` | 199 KALDIR (yazar; veriye dokunmaz) | `53e7379b98a43641b346bb3083dc74ce36a046d2200b80c24512cc305c8ebed2` |
| `stok-v2/guvenlik/199-uretim-silme-koruma-dogrula-salt-okur.sql` | 199 doğrulama (salt okur) | `23906368cbf0df6f457f5ac5b6eb556928186ce3af8838b097bfcfbcfdd11671` |

Not: `urun-renk-gorselleri.sql`'in başındaki yorum okuma erişimi için hâlâ "kabul edilmedi, kullanıcıda" diyor; bu yorum 9 Aralık
kararından önce yazıldı. Karar verildi: uygulama içinde ana fotoğrafla aynı okuma kuralı, yazma ve silme stok yetkisinde, herkese açık
vitrin kapsam dışı. SQL'in davranışı bu karara zaten uygun. Hash değişmesin diye yorum düzeltilmedi.

## 1. Yedek (her iki kurulumdan önce, bir kez)

- [ ] **Y1 — Veritabanı yedeği** alınır ve kaydı yazılır (`188` §4.1 biçimi; tarih yetmez):
  yedeğin türü ve yeri (Supabase günlük yedeği / zaman noktasına dönüş / `pg_dump`), **bittiği** saat, kapsamı (`public`, `auth`,
  işlevler / tetikleyiciler / politikalar; Storage dosyaları ayrıca ya da "kapsam dışı"), geri yükleme yolu.
  Uygulamanın kendi "Yedek al" düğmesi cihazın yerel deposuna yazar; veritabanı yedeğinin yerine GEÇMEZ.
- [ ] **Y2 — Geri yükleme provası:** son bilinen durum (7 Aralık, `188` §4.1) **YAPILMADI**. Prova yapılmadan geçiliyorsa bu kayda
  açıkça yazılır. Bu iki kurulumda veri değişmez; geri dönüş yolu `…-geri-al.sql` dosyalarıdır. Yedek yalnız beklenmedik veri bozulması
  için son çaredir.
- [ ] **Y3 — Envanter "önce":** `8-yedek-envanter-salt-okur.sql` çalıştırılır, sonuç CSV olarak saklanır (ör. `envanter-canli-<tarih>-once.csv`).

## 2. Ön durum (salt okur)

- [ ] **Ö1 —** `200-sql-kurulum-on-durum-salt-okur.sql`. Beklenen:

| Sütun | Beklenen | Değilse |
|---|---|---|
| `renk_tablosu_var` | `false` | Tablo zaten kurulu: R1 atlanır, doğrulama için yalnız `urun-renk-gorselleri.sql`'in son SELECT'i çalıştırılır. |
| `renk_kapali_tablo_var` | `false` | Daha önce geri alınmış: R1 ÇALIŞTIRILMAZ (yeni, boş tablo açardı). Eski veriyle açmak `urun-renk-gorselleri-geri-al.sql` başındaki iki satırla yapılır; ayrı karar. |
| `onkosul_yetki_var_mi` | `true` | Renk SQL'i durur ("Hiçbir şey değişmedi"); önce `rls-yazma.sql` durumu incelenir. |
| `onkosul_12_uretim_silme_koru`, `onkosul_uretim_atamalari` | `true` | 199 durur ("hiçbir şey değiştirilmedi"); önce 12 incelenir. |
| `k196_is_verme_iptal` | `true` | Canlıda 196 olmalı (kapı 293 bunu gerektiriyor). `false` ise DUR ve incele. |
| `k199_kurulu` | `false` | 199 zaten kurulu: 199 doğrulama sorgusu çalıştırılır; "evet" ise K1 atlanır. |
| `surum_kapisi` | `1.744.293` | Farklıysa DUR (bu liste kapıyı değiştirmez). |

- [ ] **Ö2 —** `199-uretim-silme-koruma-dogrula-salt-okur.sql` → son satır **"199 DOĞRULANDI | hayır"** beklenir. 199 satırları EKSİK,
  `uretim.uretim_silme_koru` (12) TAMAM olmalı.
- [ ] **Ö3 —** Kurulumu, fiş / teslim / iptal işlemlerinin yapılmadığı sakin bir zamanda yapın. 199, `uretim`, `stk_fis`,
  `stk_hareket` ve `car_hareket` tablolarına tetikleyici ekler; bunun için kısa bir tablo kilidi alır. Süresi canlıda ölçülmedi.

## 3. Renk açı tablosu

- [ ] **R1 — Kur:** `urun-renk-gorselleri.sql`'in TAMAMI, bir kez Run (postgres rolü; SQL Editor varsayılanı). İlk blok ya bütünüyle
  uygulanır ya hiç uygulanmaz. Hata iletisi "Hiçbir şey değişmedi" ile biterse dur ve iletiyi kaydet.
- [ ] **R2 — Doğrula (dosyanın son SELECT'i, otomatik çıkar):** `GENEL = KURULU`. Ayrıca `anon yetkisi = 0`,
  `authenticated yetkisi = DELETE,INSERT,SELECT,UPDATE`, `TRUNCATE / REFERENCES / TRIGGER … = 0`, tetikleyicide `urg_satir_koru` olmalı.
- [ ] **R3 — Ön durum yeniden:** `renk_tablosu_var = true`, öteki sütunlar Ö1 ile aynı.
- [ ] **R4 — Ekranda (467):** stok kartında bir rengin kamera düğmesiyle açı penceresi açılır ve "Açı fotoğrafları kapalı: sunucuda tablo
  yok" yazmaz. Deneme gerekiyorsa bir deneme ürününe eklenip silinir; gerçek ürünlere deneme fotoğrafı eklenmez.
- **Geri dönüş (ayrı onay):** `urun-renk-gorselleri-geri-al.sql` → son SELECT: "açık tablo = yok (doğru)", "authenticated yetkisi (kapalı tablo) = 0"; Ö1'de `renk_tablosu_var = false`,
  `renk_kapali_tablo_var = true`. Fotoğraflar kapalı tabloda kalır; ana renk fotoğrafları etkilenmez.

## 4. 199 üretim silme koruması

- [ ] **K1 — Kur:** `199-uretim-silme-koruma-uygula.sql`'in TAMAMI, bir kez Run. Dosya tek işlem (`begin … commit`). Önkoşul yoksa hiçbir
  şey değiştirmeden durur. `drop trigger if exists` satırlarının "NOTICE … does not exist, skipping" bildirimleri hata değildir.
  Dosya ikinci kez çalıştırılırsa aynı nesneleri yeniden kurar.
- [ ] **K2 — Doğrula:** `199-uretim-silme-koruma-dogrula-salt-okur.sql` → bütün satırlar TAMAM, son satır **"199 DOĞRULANDI | evet"**.
  "hayır" (EKSİK / FARKLI / KAPALI) çıkarsa üretim silme yasağı sürer. 199 yeniden kurulur ve K2 tekrarlanır.
- [ ] **K3 — Ön durum yeniden:** `k199_kurulu = true`, `surum_kapisi = 1.744.293`.
- [ ] **K4 — Kayıt:** K2 "evet" sonucunun tarihi ve saati DEVAM-NOTU'na yazılır. **Gerçek firmada üretim silme ancak bundan sonra serbesttir.**
- **Geri dönüş (ayrı onay):** `199-uretim-silme-koruma-geri-al.sql` → K2 "hayır" (199 satırları EKSİK). Veri değişmez; 12'nin
  korumaları kalır. Geri alındıktan sonra üretim silme yasağı YENİDEN geçerlidir.

## 5. Kapanış

- [ ] **S1 — Envanter "sonra":** `8-yedek-envanter-salt-okur.sql` → Y3 ile karşılaştırılır. Beklenen fark: yalnız yeni tablo
  `urun_renk_gorselleri` (0 satır), public işlev sayısı / tanım özeti ve yapı (politika, tetikleyici) özeti. İş tablolarının satır
  sayıları değişmez; arada iş yapıldıysa yalnız o işin satırları değişir.
- [ ] **S2 —** Site `surum.json` ve kapı değişmedi: Ö1 `surum_kapisi = 1.744.293`.

## Sıra ve bağımlılık

- `surum.json` → 467 (ayrı onay; dal `claude/etkinlestir-467`), renk kurulumu (R) ve 199 kurulumu (K) birbirinden bağımsızdır.
  467 tablo yoksa açı penceresini kapalı gösterir; 370 tabloyu hiç bilmez; 199 istemciden bağımsız sunucu kuralıdır.
- Önerilen sıra: Y → Ö → R → K → S. R ve K ayrı pencerelerde de yapılabilir; her biri öncesinde Ö1 yeniden çalıştırılır.
- İstemci geri dönüşü `surum.json` → 1.744.468 (ayrı onay), SQL geri almalarından bağımsızdır. 468'e dönülünce açı fotoğrafları sunucuda
  kalır; 199 kuruluysa sunucu koruması sürer. 468'den 467'ye kendiliğinden geçiş yoktur.
