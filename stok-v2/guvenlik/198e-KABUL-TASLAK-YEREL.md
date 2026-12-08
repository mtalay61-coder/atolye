# 198e — Canlı kabul testi taslağı (seçenek 2): YEREL doğrulama ve tek liste

**Tarih:** 8 Aralık 2026 · **Durum:** yalnız yerel ölçüm. Canlıya hiçbir şey yazılmadı, canlıda hiçbir şey çalıştırılmadı.
Bu belge **canlıya yazma onayı değildir**. Kartlar, açılış stoğu ve test işlemleri için kullanıcının cihazı belirterek açık onay vermesi gerekir.

**Yerel kurulum** (her koşuda doğrulanıp ham çıktıya yazıldı):

| Bileşen | Değer |
|---|---|
| İstemci | **1.744.293** (`test/test.html`) |
| 196 | Güncel (KR157): `is_verme_iptal` var, KR156 tetikleyicisi var |
| Kapı | `min_istemci_surum` **1.744.293** |
| Paket R | `rct_surum()` **18** |
| Şablon | `pk247c180` + `zincir-fikstur.sql` |

Fikstürden yalnız iki şey kullanıldı: personel cari "ZC Usta" ve proses tanımı "Üretim". Canlıda bunların yerine kullanıcının mevcut personeli ve prosesi seçilir.

**Dosyalar:**
- Senaryo: `test/inceleme/claude-198e-kabul-taslak.js` (`U5` ücretli, `U0` ücretsiz).
- Ham çıktı: `test/inceleme/I3-sonuc-198e-kabul-taslak.txt`.

**Sonuç: 362 geçti · 44 kaldı** (U5 ve U0 için her biri 181 / 22). Kalanların hepsi elle yazılmış beklentiden farklı çıkan aynı 7 alandır (§b).
Beklentiler değiştirilmedi; farklar olduğu gibi yazıldı. Kullanıcının asıl sorusunun yanıtı:

> **İş vermeyi iptal etmek hammadde tüketimini ve rezervasyonu DEĞİŞTİRMEDİ.**
> A1 (iptalden önce) ile A3 (iptalden sonra) arasında hammadde stoğu 4 → 4, rezervasyon 6 / 6 → 6 / 6, ÜRT fişleri 1 / 1 → 1 / 1, mamul 2 + 2 → 2 + 2, işçilik 20 → 20 kaldı.
> Bu iki koşuda da aynı çıktı.

Farklı çıkan 7 alanın ikisi (`adım verildiMi` ve `aşama`) yalnız gösterim durumudur. Diğer beşi aynı nedenden gelir: **İşi Ver'de "Verilen hammadde" kutusu boş bırakılınca reçetenin tamamı (6 m) verilmiş sayılıyor ve İLK teslimde tamamı düşülüyor** (§d-1).

---

## (a) Uygulamada oluşturma adımları (ekrandan)

Bütün adımlar yerelde **ekrandan** yapıldı. Fikstürle yapılan tek şey personel ve proses tanımıdır (canlıda zaten var).
Menü yolları ve düğme yazıları ekrandaki gibidir. "→" sonrası, ekranda görülen iletidir.

| # | Menü yolu · düğmeler | Görülen ileti / not |
|---|---|---|
| 1 | **Depo › Stok › "Ürün Ekle"**<br>· Ad `TEST Kabul 293 Hammadde`<br>· Birim **metre**<br>· Renk kullanımı **Renksiz**<br>· "Bu üründe beden/ölçü yok" işaretli<br>· **"Matris Oluştur"** › **"Kaydet"** | → "Ürün ve matris kaydedildi" · "barkod oluşturuldu"<br>Uygulama adı **"Test Kabul 293 Hammadde"** olarak kaydeder (büyük harf düzeni). Bu durum aramayı etkilemez. |
| 2 | **Depo › Stok › "Stok Girişi"**<br>· Ürün `Test Kabul 293 Hammadde`<br>· Renk **Standart** (renksiz kartta tek seçenek)<br>· Miktar **10** › **"Kaydet"** | → "Stok girişi kaydedildi — fiş: **MNL-…**"<br>Manuel Giriş fişi, defter Genel. |
| 3 | **Depo › Ürün Stok › "Ürün Ekle"**<br>· Ad `TEST Kabul 293`<br>· Birim **çift**<br>· Renk ara → mevcut bir renk (yerelde "1055 - Siyah")<br>· Beden düğmeleri **40**, **41**<br>· **"Matris Oluştur"** › **"Kaydet"** | → "barkod oluşturuldu"<br>Renk **canlıdaki mevcut bir renk** olmalı; kullanıcı seçer. Yeni renk açılmaz. |
| 4 | **Depo › Ürün Stok › "Test Kabul 293" kartı › "Reçete"** sekmesi<br>· Proses **Üretim** (canlıda kullanıcının seçtiği proses)<br>· "Hammadde ara…" → `Test Kabul 293 Hammadde`<br>· Miktar **1** (Tüm Bedenler) › **"Reçeteye Ekle"**<br>· [isteğe bağlı] "İşçilik (₺/adet):" (bkz. §d-4)<br>· **"Reçeteyi onayla"** | → "1 reçete satırı "Üretim" prosesine eklendi" · "reçete onaylandı" |
| 5 | **Finans › Cari › "Cari Ekle"**<br>· Unvan `TEST Kabul 293 Müşteri`<br>· Tip **Müşteri** › **"Kaydet"** | → "Cari eklendi"<br>**Rezervasyon için gerekli** (§d-2). Sipariş formunda "Müşteri ara…" yeni cari açmaz ("eşleşen cari yok"); cari önce burada açılır. |
| 6 | **Siparişler › Sipariş › "Yeni Sipariş"**<br>· Müşteri ara "Kabul 293" → seç<br>· Ürün ara "Kabul 293" → `Test Kabul 293`<br>· Renk (adım 3'teki)<br>· Miktar **40: 3, 41: 3**<br>· Birim Fiyat **0** › **"Ekle"** › **"Siparişi Kaydet"** | → "2 kalem eklendi" · "Sipariş oluşturuldu" (SAT-…)<br>Fiyat 0 kabul edildi. Teslim tarihi boş kabul edildi. |
| 7 | **Siparişler › Sipariş › o siparişin satırı (tam ekran) › "Tedarik Planlama"**<br>· satırın Tip'i **"Üretilecek"**<br>· beden kutuları **40: 3, 41: 3** › **"Onayla"** | → "**<emir no>** üretim siparişi oluşturuldu"<br>Emir ve **rezervasyon (6 m)** burada oluşur. |
| 8 | **Üretim › Üretim › "Tümü" › emir kartı**<br>· (kutular "40 kalan 3 · 41 kalan 3")<br>· Personel seçici "⚠ Personel seçin" → personel<br>· "Verilen hammadde" kutusu **boş** (bkz. §d-1) › **"İşi Ver"** | → "6 adet (40:3, 41:3) <personel>'a verildi" |
| 9 | Emir kartı › **"Teslim Al · 6 adet verilmişti"** formu<br>· SAĞLAM satırı 40 / 41 kutuları (önceden **3 / 3** dolu) → **2 / 2** › **"Teslim Al"** | → "ÜRT-… · 6 adetlik atama teslim alındı (Test Kabul 293 Hammadde **-6 metre [elle verilen 6]**) — … 2 çift ustada kaldı … — rezervasyon kapandı" |
| 10 | Emir kartı › **"Teslim Al · 2 adet verilmişti"**<br>· SAĞLAM **1 / 1** (önceden dolu) › **"Teslim Al"** | → "ÜRT-… · <emir> tüm prosesler tamamlandı — mamul stoğa eklendi" — **A0** |
| 11 | **A1** · Emir kartı › 2 çiftlik işin teslim satırı › **"Teslimi geri al"**<br>(gerekirse önce "detay / geri al") | → ""Üretim" için 2 adetlik teslim alma işlemi geri alındı — hammadde ve işçilik geri alındı" |
| 12 | **A2** · Emir kartı › 2 çiftlik işte **"İş vermeyi iptal et"** › onay paneli › **"Vazgeç"** | İleti yok, değişiklik yok. Panel metni:<br>"Personel: … · Proses: Üretim · Miktar: 2 adet (40: 1, 41: 1) · Kaldırılacak malzeme kaydı: bu işe kayıtlı malzeme yok · Önceki kısmi teslimde stoktan düşülmüş malzeme (Test Kabul 293 Hammadde · Standart) bu iptalle stoğa geri DÖNMEZ. Stok ve cari değişmez. Atama silinir; 2 adet yeniden dağıtılabilir." |
| 13 | **A2 → A3** · aynı düğme › onay paneli › **"Evet, iş vermeyi iptal et"** | → ""Üretim" için 2 adetlik iş verme iptal edildi (<personel>) — sunucuda tek işlemde yapıldı"<br>Kart yeniden açılınca iptal düğmesi de teslim formu da yok. |

**İşlerin bedenlere dağılımı (ölçüldü):**
- İşi Ver tek atama açar: 6 = {40: 3, 41: 3}.
- Teslim 4 (40: 2, 41: 2) atamayı böler: teslimli **4 = {40: 2, 41: 2}** ve ustada kalan **2 = {40: 1, 41: 1}**.
- İkinci teslim bu 2'yi kapatır.

---

## (b) Her aşamada beklenen değerler (ekran + 197 sorgusu)

**Ölçüm yöntemi:**
- 197 sorgusu `197-kabul-testi-salt-okur.sql` **birebir** çalıştırıldı. Yalnız `'<YENİ-TEST-EMİR>'` ve proses yerine kondu.
- Ek ölçümler aynı yerel kopyada sunucudan yapıldı: `stk_stok`, hareket toplamı, rezervasyon, işçilik cari, müşteri cari, MNL fişi.
- Planlama kalanı **ekrandan** okundu: Planlama › Proses › Üretim satırındaki `data-proses-kalan` değeri. Her aşamada 197'deki "basit kalan" ile aynı çıktı.

Hücrelerin anlamı:
- Tek değer: ölçülen = elle beklenen.
- **ölçülen (beklenen X)**: fark var. Bu farklar beklentiye yazılmadı; olduğu gibi duruyor.

| Alan | T0 planlama sonrası | T1 İşi Ver 6 | T2 teslim 4 | **A0** iki iş teslimli | **A1** 2'linin teslimi geri alındı | **A2** Vazgeç | **A3** iptal (Evet) |
|---|---|---|---|---|---|---|---|
| 197 emir aşaması | Planlandı | **Planlandı** (beklenen Üretim) | Üretim | Tamamlandı | Üretim | Üretim | Üretim |
| 197 stoğa | false | false | false | true | false | false | false |
| 197 adım verildiMi / tamamlandiMi | **-** (beklenen false) / false | true / false | true / false | true / true | true / false | true / false | **false** / false |
| 197 atamalar (miktar, v = verildi, t = teslim) | — | 6v- | 4vt, 2v- | 4vt, 2vt | 4vt, 2v- | 4vt, 2v- | **4vt** |
| 197 basit kalan = **Planlama kalanı (ekran)** | 6 = 6 | 0 = 0 | 0 = 0 | 0 = 0 | 0 = 0 | 0 = 0 | **2 = 2** |
| 197 açık iş / teslim alınan | 0 / 0 | 6 / 0 | 2 / 4 | 0 / 6 | 2 / 4 | 2 / 4 | 0 / 4 |
| 197 ÜRT fişi (geçerli / iptal) | 0 / 0 | 0 / 0 | 1 / 0 | 2 / 0 | 1 / 1 | 1 / 1 | 1 / 1 |
| 197 istek defteri (196) / arşivde atama silmesi | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | **1 / 1** |
| 197 rezervasyon miktar / tüketilen / açık | 6 / 0 / 6 | 6 / 0 / 6 | 6 / **6** / **0** (beklenen 4 / 2) | 6 / 6 / 0 | 6 / **6** / **0** (beklenen 4 / 2) | aynı (beklenen 4 / 2) | aynı (beklenen 4 / 2) |
| Hammadde stok (`stk_stok` = hareket Σ) | 10 | 10 | **4** (beklenen 6) | 4 | **4** (beklenen 6) | **4** (beklenen 6) | **4** (beklenen 6) |
| Hammadde ayrılmış | 6 | 6 | **0** (beklenen 2) | 0 | **0** (beklenen 2) | **0** (beklenen 2) | **0** (beklenen 2) |
| Mamul 40 / 41 | 0 / 0 | 0 / 0 | 2 / 2 | 3 / 3 | 2 / 2 | 2 / 2 | 2 / 2 |
| İşçilik (personel cari Σ) — U5 (5 ₺) | 0 | 0 | 20 | 30 | 20 (1 iptal satırı) | 20 | 20 |
| İşçilik — U0 (boş) | 0 | 0 | 0 | 0 | 0 | 0 | 0 (hiç satır yok) |
| MNL fişi / müşteri cari satırı | 1 / 0 | 1 / 0 | 1 / 0 | 1 / 0 | 1 / 0 | 1 / 0 | 1 / 0 |
| 197 günlük | — | — | teslim ÜRT-1 | + teslim ÜRT-2 | aynı | aynı | + "İş verme iptal edildi: … 2 adet … sonuç tamam" |

**Geçti / kaldı** (her aşama, U5 ve U0 aynı):

| Aşama | Sonuç |
|---|---|
| T0 | 28 / 29 |
| T1 | 28 / 29 |
| T2 | 24 / 29 |
| A0 | 29 / 29 |
| A1 | 24 / 29 |
| A2 | 24 / 29 |
| A3 | 24 / 29 |

**Farkların açıklaması:**
- **T0 `adım verildiMi "-"`**: İşi Ver öncesinde adımda `verildiMi` anahtarı henüz yok. 197 sorgusu bunu "-" diye yazar. Canlıda da "-" görülecek.
- **T1 `aşama Planlandı`**: İşi Ver emri "Üretim" aşamasına geçirmiyor. Aşama ilk teslimde "Üretim" oluyor.
- **T2 ve sonrası hammadde / rezervasyon**: §d-1. Tüketim teslim edilen çift sayısına göre değil, **verilen** malzemeye göre: 6 m ilk teslimde düşüyor. Bu yüzden A1'deki geri alma hammaddeyi geri getirmiyor (ikinci teslim 0 m düşmüştü), rezervasyon da 6 / 6 kalıyor.

**Canlıda bakılacak değerler.** Yukarıdaki **ölçülen** değerler esas alınmalı:
- A0: hammadde 4, rezervasyon 6 / 6.
- A1 ve A3: hammadde 4, rezervasyon 6 / 6, mamul 2 + 2.
- U5 ile işçilik 20.

Kabul ölçütü: **A1 = A2 = A3** (hammadde, rezervasyon, mamul, işçilik, ÜRT fişleri). A3'te değişen yalnız şunlar olmalı:
- atama 2 kalkar;
- adım verildiMi false olur;
- kalan 2 olur, Planlama'da 2 görünür;
- defter 1, arşiv 1, günlükte 1 satır eklenir.

---

## (c) Testten sonra canlıda KALACAK kayıtlar

Yerel A3 sonundaki sunucu dökümüne göre (ham çıktı "KALAN KAYITLAR"). Hiçbiri test bitince kendiliğinden silinmez.

| Kayıt | Adet / durum |
|---|---|
| Ürün kartı | 2: `Test Kabul 293 Hammadde` (metre), `Test Kabul 293` (çift) |
| Varyant | 3: hammadde 1, mamul 40 ve 41 |
| Barkod / stok no | 2 kartın barkodu (otomatik "stok no" atandı) |
| Reçete | Mamulde 1 satır, **onaylı**. U5'te ayrıca "İşçilik Üretim 5 ₺/adet" (proses ücreti) |
| Stok fişi | 3:<br>· **MNL** (açılış 10 m, geçerli)<br>· **ÜRT-1** (geçerli: hammadde −6, mamul +2 / +2)<br>· **ÜRT-2** (iptal) |
| Stok hareketi | 6 satır (2'si iptal) |
| Stok bakiyesi | **Hammadde 4 m.**<br>**Mamul 40: 2, 41: 2 çift.**<br>6 m'nin 2 m'si üretilmemiş 2 çift için düşülmüş durumda (§d-1). |
| Rezervasyon | 1: hammadde, miktar 6, tüketilen 6 (açık 0) |
| Cari | `TEST Kabul 293 Müşteri` (Müşteri). Hareketi yok (fiyat 0, sevk yok). |
| Satış siparişi | 1: SAT-…, durum **Bekliyor**, 2 kalem (40: 3, 41: 3). Planlama kaydı "Üretilecek". |
| Üretim emri | 1: adet 6, aşama **Üretim**, **dağıtılacak kalan 2**. Proses Planlama'da açık iş olarak görünmeye devam eder. |
| Atama | 1: 4 çift, verildi + teslimli |
| İşçilik (personel cari) | U5: 2 satır (biri iptal), **Σ 20 ₺ personel alacağı**.<br>U0: hiç satır yok. |
| Sunucu istek defteri (196, `uis_istek`) | 1 (iptal kaydı) |
| Silinen arşivi | 1 (`uretim_atamalari DELETE`, 2'lik atama) |
| Günlük | Bu emre ait 9 satır (teslimler, geri alma, iptal) |

**Yerelde ayrıca görülen bir otomatik yazma** (fikstür kaynaklı, test kaydı değil): uygulama açılınca "İşçilik gider kartları açılıp proseslere bağlandı (Finans › Gelir / Gider)". Bu, fikstür tanımlarında proses gider kartı olmamasından geliyor. Canlıda kartlar zaten varsa yazılmaz; doğrulanmadı.

---

## (d) Açık noktalar / riskler

1. **Hammadde tüketimi "verilen" malzemeye göre (beklentiden en büyük fark).**
   - İşi Ver'deki "Verilen hammadde" kutusunun açıklaması: "boş bırakırsanız reçete kadar verilmiş sayılır — artan teslim alırken hesaplanır".
   - Kutu boş bırakıldı, 6 m verilmiş sayıldı. İlk teslimde (4 çift) **6 m'nin tamamı** düştü: "-6 metre [elle verilen 6]". Rezervasyon da kapandı.
   - İkinci teslim (2 çift) 0 m düştü. Bu yüzden A1'de teslimi geri almak hammaddeyi geri getirmedi (iade edilecek tüketim yoktu).
   - İptal paneli bunu açıkça söylüyor: "… stoktan düşülmüş malzeme … bu iptalle stoğa geri DÖNMEZ".
   - Sonuç: testten sonra 2 m hammadde, üretilmemiş 2 çift için düşülmüş kalır.
   - Seçenekler (karar kullanıcının):
     - a) Taslak olduğu gibi kalır; canlıda §b'deki **ölçülen** değerler beklenir.
     - b) Teslim 4'te "Artan" kutusuna 2 yazılır. Bu yolu yerelde **ölçmedim**.
     - c) İşi Ver'de "Verilen hammadde" kutusuna 6 dışında bir değer girilir. Bu yolu yerelde **ölçmedim**.

   Asıl ölçüt (iptal hammaddeyi / rezervasyonu değiştirmiyor mu) her seçenekte A1 ↔ A3 karşılaştırmasıyla sınanır.

2. **Rezervasyon için satış siparişi şart.**
   - Elle açılan emirde rezervasyon **oluşmuyor**. Ölçüm: Üretim › "Yeni Üretim Siparişi" ile emir açıldı, sonuç **0 rezervasyon satırı**.
   - Rezervasyon yalnız satış siparişinin **Tedarik Planlama › "Üretilecek" › "Onayla"** adımında oluşuyor.
   - Bu yüzden taslağa adım 5–7 eklendi: TEST müşteri carisi, TEST satış siparişi, planlama. Bunlar canlıda kalan kayıtlara eklenir (§c).
   - Mevcut bir müşteri kullanılabilir. Bu cari açmaz ama gerçek müşterinin sipariş listesine bir TEST siparişi düşer. Öneri: yeni TEST müşteri.

3. **Testten sonra açık kalanlar.**
   - Emirde dağıtılacak 2 çift kalır. Proses Planlama'da görünür.
   - Sipariş "Bekliyor" durumunda kalır. Mamul stoğunda 4 TEST çifti olur.
   - Bunların nasıl kapatılacağı (emri / siparişi silmek veya iptal etmek, stoğu düzeltmek) **bu taslağın kapsamında değil ve yerelde sınanmadı**. Ayrı karar ve ayrı onay gerekir.

4. **Ücretli mi, ücretsiz işçilik mi.**
   - Ölçüldü:
     - U5 (5 ₺/çift): teslimlerde +20 ve +10 (iki satır); geri almada ikinci satır (10) iptal edildi. İptal işçiliği değiştirmedi; sonunda **20 ₺ gerçek personelin carisinde alacak olarak kalır**.
     - U0: hiçbir cari hareketi oluşmadı. Hammadde, rezervasyon ve atama ölçümleri U5 ile birebir aynı.
   - **Öneri: ücretsiz (U0).** Kabul testinin sorusu (iptal hammaddeyi / rezervasyonu değiştiriyor mu) işçilikten bağımsız. Ücretli seçenek gerçek personelin bakiyesine ve maaş / hakediş hesabına test kaydı bırakır.
   - "Geri alma işçiliği de geri alıyor mu" sorusu ayrıca canlıda görülmek istenirse U5 seçilir; o zaman 20 ₺'lik kalıntı da kabul edilmiş olur.

5. **Proses ve personel.**
   - Yerelde "Üretim" ve fikstür personeli kullanıldı. Canlıda kullanıcı **mevcut** bir proses ve o prosese bağlı bir personel seçer.
   - 197 sorgusundaki `'Üretim'::text as proses` o proses adıyla değiştirilir.
   - Personel seçicide yalnız o prosese bağlı personel çıkar; uygun personel yoksa İşi Ver yapılamaz.

6. **Renk.** Mamul kartında canlıdaki mevcut bir renk seçilmeli (yerelde "1055 - Siyah"). Hammadde renksiz; Stok Girişi'nde "Standart" görünür.

7. **Ad düzeni.** "TEST Kabul 293" ekranda ve kayıtta "Test Kabul 293" olur. Arama ve 197 sorgusu emir no ile çalıştığı için etkisi yok. Canlı SQL'de adla arama yapılacaksa büyük / küçük harf duyarsız (`ilike`) yazılmalı.

8. **Emir numarası.** Planlamanın açtığı emir no ekranda iletide görünür ("<no> üretim siparişi oluşturuldu"). 197 sorgusuna bu no yazılır. Önceki test emri kullanılmaz.

9. **Sınanmayanlar** (bu taslakta yok):
   - iki cihaz;
   - bağlantı kesintisi;
   - tamir işi;
   - T0 / T1'in canlıdaki süresi;
   - müşteri carisinin canlıda başka bir otomatik işlem (ör. site kaydı) tetikleyip tetiklemediği.

---

# NETLEŞTİRME (8 Aralık, ikinci tur) — §e, §f, §g

Yukarıdaki bölümler ve ilk koşunun ham çıktısı **değiştirilmedi**: `I3-sonuc-198e-kabul-taslak.txt`, sonuç **362 geçti / 44 kaldı**.

Bu turun dosyaları:
- Senaryo: `test/inceleme/claude-198e-netlestirme.js`. Senaryo adları: N, K0, K1a, K1b, K2.
  - İlk dosyadaki kurulum, ekran ve ölçüm yardımcılarını AYNEN kullanır.
  - İlk dosyaya tek değişiklik yapıldı: yardımcıları dışa veriyor; doğrudan çalıştırılınca eskisi gibi U5,U0 koşar.
- Ham çıktı: `test/inceleme/I3-sonuc-198e-netlestirme.txt`.
- Sonuç: **89 geçti · 0 kaldı.** Bu sayı yalnız kapanış seçeneklerinin önceden yazılmış beklentilerini kapsar (N yalnız kanıt döker, sayım yapmaz).

Kurulum ilk turla aynı: istemci 1.744.293, 196, kapı 293, R18, ücretsiz işçilik (U0). N koşusunun kimlikleri ilk koşudan farklıdır (yeni veritabanı).

## (e) 44 farkın gruplaması

Her koşu (U5, U0) aynı 22 farkı verdi; toplam 44. **Hiçbiri beklentiye yazılarak kapatılmadı.**

| Grup | Kontroller | Aşama | Beklenen | Ölçülen | Sayı | Karar |
|---|---|---|---|---|---|---|
| **G1** hammadde ve rezervasyon | `hamStok`, `hamHareket`, `hamAyrilmis`, 197 `rezTuketilen`, 197 `acikRez` | T2, A1, A2, A3 | 6, 6, 2, 4, 2 | 4, 4, 0, 6, 0 | 5 alan × 4 aşama × 2 koşu = **40** | **(A)** Test beklentisi, önceden belirlenmiş kurala aykırı |
| **G2** adım "verildi" gösterimi | 197 `adimVerildi` | T0 | false | "-" | 1 × 2 = **2** | **(C)** 197 sorgusunun gösterimi |
| **G3** emir aşaması | 197 `asama` | T1 | Üretim | Planlandı | 1 × 2 = **2** | **(C)** Aşama İşi Ver'de değil, ilk teslimde değişir; beklenti kod davranışından farklı |

**(B) gerçek uygulama kusuru: 44'ün içinde yok.** 44'ün dışında bir ileti kusuru var: §f-4.

### G1 kanıtı

Kanıtın kimlikleri N koşusundan (aynı akış, ücretsiz). `I3-sonuc-198e-netlestirme.txt` "KANIT T1 … A3".

1. **İşi Ver (T1).** Atamanın `ek.verilenHammaddeler` alanı:
   `…|Standart|Standart → verilen 6 / beklenen 6 metre`.
   "Verilen hammadde" kutusu boştu (ekrandaki yer tutucu 6).
2. **Teslim 4 (T2).**
   - Fiş `ÜRT-261208001`: `HAM -6, MAM 41 +2, MAM 40 +2` (MAM satırları siparişe bağlı).
   - `rez_tuketim_iz`: `ÜRT-261208001 · kes · artış 6 · önce 0 → sonra 6`. Rezervasyon `6 / tüketilen 6 / açık 0`.
   - Bölünen kalan atama (2 çift): `ek.verilenHammaddeler: null`, `ek.dusulenHammaddeler: ["…|Standart|Standart"]`, `ek.hammaddeDusuldu: true`.
3. **Teslim 2 (A0).** Fiş `ÜRT-261208002`: yalnız `MAM 40 +1, MAM 41 +1`. **HAM satırı yok.**
4. **A1.** `ÜRT-261208002` iptal; satırları `MAM 40 1 (iptal), MAM 41 1 (iptal)`. HAM satırı olmadığı için hammadde değişmedi. `rez_tuketim_iz`'e yeni satır düşmedi.

**Kural kaynağı (önceden belirlenmiş):**

- **Kod**
  - `src/310-uretimkarti.jsx:1076`: İşi Ver ekranındaki metin, "boş bırakırsanız reçete kadar verilmiş sayılır — artan teslim alırken hesaplanır".
  - `src/310-uretimkarti.jsx:1168–1177`: "Dokunulmayan hücrede reçete beklentisi gönderiliyor: en sık durum 'reçete kadar verdim'". Kodda: `verilen: girilen === undefined || girilen === "" ? h2.beklenen : …`.
  - `src/079-uretim-teslim.jsx:754–760`: "elle verilen anahtar … toplamın TAMAMI bu işin İLK teslimde düşülür (… malzeme ustaya bütünüyle verildi) ve anahtar kalan işin `dusulenHammaddeler` listesine yazılır".
  - `src/079-uretim-teslim.jsx:801–805`: "sunucu elle verilen toplamı işin İLK tesliminde bekler … İşi Ver dokunulmayan hücreye de reçete kadarını yazdığı için her hammaddenin anahtarı vardır".
  - Sunucu tarafı: Paket R sürüm 9 ve sonrası, KR093 "elle verilen miktar tek satırda tüketilir" (079:795).
- **Karar kaydı**
  - `DEVAM-NOTU.md:1110–1123`, "### v1.744.71 (30 Kasım) — kısmi teslimin kalanı hammadde başına". Kullanıcı alıntısı: "elle verilen toplam ilk teslimde tamamen düşüldü ile reçeteden yalnız teslim edilen adet kadar düşüldü durumlarını ayır". Karar: "Elle verilen anahtar: toplamın TAMAMI işin ilk tesliminde, tek satırda".
  - `DEVAM-NOTU.md:12298–12301`: "Kullanıcı gerçekte verdiğini yazıyor; boş bırakırsa reçete kadar verilmiş sayılıyor (en sık durum bu)".

İlk turdaki beklentiler, tüketimi "teslim edilen çift × 1 m" diye yazmıştı. Bu, yukarıdaki kurala aykırı bir **test beklentisi** hatasıdır.

### G2 kanıtı ve kaynağı

- 197 sorgusunun T0 satırı: `adım | Üretim · verildiMi - · tamamlandiMi false`.
- Sorgu, anahtar olmayınca "-" yazıyor: `197-kabul-testi-salt-okur.sql:33`, `coalesce(e ->> 'verildiMi', '-')`.
- Planlamanın açtığı emrin adımında `verildiMi` anahtarı henüz yok; İşi Ver'den sonra `true` oluyor (T1).
- Bunun bilinçli bir karar olup olmadığı için **kural kaynağı bulunamadı.** Veride bir eksiklik yok: "-" ile false aynı anlama geliyor.

### G3 kanıtı ve kaynağı

- `src/079-uretim-teslim.jsx:1105`: aşama teslimde yazılıyor, `asama: emirTamam ? "Tamamlandı" : prosesAdi`.
- İşi Ver işlevi (`src/080-proses-ver.jsx:271–470`) aşamaya dokunmuyor.
- Ölçüm: T1'de "Planlandı", T2'de "Üretim".
- "Aşama ilk teslimde değişir" için bir karar kaydı **DEVAM-NOTU'nda bulunamadı.** Beklenti kod davranışından farklı; kusur diye sınıflandırmadım.

## (f) Malzemenin anlamı: verilmiş mi, tüketilmiş mi?

Ham satırlar `I3-sonuc-198e-netlestirme.txt` "KANIT" bloklarındadır. Her aşamada üç yer ayrı ayrı izlendi:
- **(i) Depo:** `stk_stok` ve fiş satırları.
- **(ii) Personel tarafı:** atamanın `ek` alanı. Ekrandaki karşılığı sipariş kartı › Hammadde İhtiyacı satırının açıklaması (`src/340-sipariskarti.jsx:1358–1362`). Ayrı bir "personeldeki malzeme" ekranı ya da tablosu **yok**: yalnız atamanın `ek` alanı ve bu açıklama var.
- **(iii) Rezervasyon:** `stok_rezervasyonlari` ve `rez_tuketim_iz`.

| Aşama | (i) Depo | (ii) Personel: atama `ek` + ekran | (iii) Rezervasyon |
|---|---|---|---|
| T0 | MNL +10 · HAM 10 | Atama yok · ekran "Kalan ihtiyaç 6 (verilmemiş iş 6) · ayrılmış 6" | 6 / 0 / açık 6 |
| T1 İşi Ver 6 | HAM 10 (fiş yok) | Atama 6: `verilen 6 / beklenen 6` · ekran "açık işte elle verilen 6" | 6 / 0 / açık 6 |
| T2 teslim 4 | `ÜRT-…001`: HAM **−6** · HAM 4 | Atama 4 (teslimli): `verilen 6`. Kalan atama 2: `verilenHammaddeler null`, `dusulenHammaddeler [anahtar]`. Ekran: "Kalan ihtiyaç 0 · Gerçekleşen tüketim 6" | 6 / **6** / 0 · iz `kes +6` |
| A0 teslim 2 | `ÜRT-…002`: yalnız MAM · HAM 4 | Aynı | 6 / 6 / 0 |
| A1 geri al | `ÜRT-…002` iptal (yalnız MAM satırları) · HAM 4 | Aynı (2'lik atama teslimsiz, `dusulen` listesi duruyor) | 6 / 6 / 0 · iz değişmedi |
| A3 iptal | HAM 4 | 2'lik atama silindi. Arşivdeki kopyası: `verilenHammaddeler null`, `dusulenHammaddeler [anahtar]` (miktar yok). Ekran: "**Kalan ihtiyaç 2 m (verilmemiş iş 2)** · Gerçekleşen tüketim 6 · Serbest stoktan pay 2" | 6 / 6 / 0 |

**Bulgular:**

1. **6 m'nin anlamı.** İşi Ver'de 6 m personele **verildi** (atama `verilen 6`; depo değişmedi). İlk teslimde 6 m'nin tamamı depodan **tüketildi** (`ÜRT-…001 HAM −6`, rezervasyon tüketimi +6). O andan sonra kayıtta "personelde duran malzeme" yok: uygulama 6 m'yi tüketilmiş sayıyor.
   - Gerçekte 4 çifte 4 m kullanıldı. Kalan **2 m fiziksel olarak personelde.**
2. **İptal edilen 2 çiftin payı (2 m) üç yerde de miktarıyla temsil edilmiyor:**
   - (i) Depo: −6 tek satırda `ÜRT-…001`'e, yani 4 çiftin teslimine yazılı.
   - (ii) Kalan atamada yalnız "bu anahtar düşüldü" listesi var, miktar yok. Atama silinince bu liste de yalnız arşivde kalıyor.
   - (iii) Rezervasyon 6/6 kapalı.
   - **Bu bulgudur:** A3'ten sonra 2 m hiçbir yerde "personelde" görünmüyor.
   - Aynı anda ekran kalan 2 çift için **yeniden 2 m ihtiyaç** gösteriyor ("verilmemiş iş 2", "Serbest stoktan pay 2"). Gerçekleşen 6 m tüketim bu ihtiyaçtan düşülmüyor.
   - Uygulama bunu iptal panelinde açıkça söylüyor: "Önceki kısmi teslimde stoktan düşülmüş malzeme … bu iptalle stoğa geri DÖNMEZ" (`src/310-uretimkarti.jsx:905`, tasarım `src/081-is-verme-iptal.jsx:30–36`). Yani bu, **tasarım gereği bir temsil kaybı.** Kusur sayılıp sayılmayacağı kullanıcının kararı.
3. **İptalin etkisi yok (asıl soru):** A1 ile A3 arasında (i), (iii) ve fişler aynı. (ii)'de yalnız atama silindi.
4. **A1 iletisi gerçekte ne geri aldı?**
   - İleti: "hammadde ve işçilik geri alındı".
   - Gerçekte yalnız `ÜRT-261208002` iptal edildi; satırları `MAM 40 +1, MAM 41 +1`. Hammadde satırı yoktu (ilk teslimde düşülmüştü); işçilik satırı yoktu (U0).
   - İleti metni sabit: `src/100-app.jsx:2330` her geri almada bu cümleyi yazıyor. **Yanıltıcı ileti; (B) uygulama kusuru adayı** (yalnız metin, veri doğru).
   - U5'te işçilik gerçekten geri alındı: 10 ₺'lik satır iptal edildi (§b).

## (g) Testin kapanışı (A3 kopyasından)

- A3 anlık görüntüsü `k198e_n_a3`; her seçenek ayrı kopyada.
- Adımlar ve beklenen son bakiyeler koşudan **önce** yazıldı: senaryo dosyasında `BEK_K`.
- Hepsi ekrandan, uygulamanın olağan düğmeleriyle yapıldı. Sayım fişi ya da elle düzeltme yok.

Bütünlük her seçenekte denetlendi:
- 175 salt okur sınıfları.
- `fis_gece_denetimi()`. Şablonda yoktu; `stok-v2/fis-gece-denetimi.sql` kopyalara kuruldu. Salt okur işlev, canlıyla ilgisi yok.
- Ayrıca doğrudan: fişsiz hareket, eksi stok, yetim rezervasyon, açık iş.

**Seçenekler ve adımlar:**

| Seçenek | Adımlar (ekran) |
|---|---|
| **K0** olduğu gibi bırak | — |
| **K1a** tamamla, malzeme verilmeden | Emir kartı · personel · "Verilen hammadde" kutusuna **0** · "İşi Ver" (40: 1, 41: 1) → "Teslim Al" (1 / 1) |
| **K1b** tamamla, kutu boş | Aynısı, "Verilen hammadde" **boş** (uygulama 2 m verilmiş sayar) |
| **K2** geri alma yolu | 1) 4 çiftin "Teslimi geri al" düğmesi<br>2) emir şeridi sağ tık › "Üretimi sil" › "Evet, Sil"<br>3) sipariş tam ekran › üst şerit sağ tık › "Sil" › "Evet, Sil" |

**Ölçülen son bakiyeler** (hepsi önceden yazılan beklentiyle aynı çıktı):

| Seçenek | Hammadde | Mamul 40 / 41 | Rezervasyon (miktar / tüketilen) | Emir | Sipariş |
|---|---|---|---|---|---|
| **K0** | 4 | 2 / 2 | 6 / 6 | Üretim, kalan 2 | Bekliyor, karşılanan 0 |
| **K1a** | **4** | 3 / 3 | 6 / 6 | **Tamamlandı**, stoğa true, kalan 0 | Bekliyor, karşılanan 0 |
| **K1b** | **2** | 3 / 3 | 6 / 6 | Tamamlandı | Bekliyor, karşılanan 0 |
| **K2** | **10** | 0 / 0 | yok | yok (silindi) | yok (Çöp Kutusu'nda 1) |

Bütün seçeneklerde ortak: personel cari 0 satır (U0); fişsiz hareket, eksi stok, yetim rezervasyon 0; 175 temiz (15 sınıf); gece denetimi temiz.

Seçeneklere göre değişenler:

| Seçenek | ÜRT fişi (geçerli / iptal) | Açık iş | Sonuç |
|---|---|---|---|
| **K0** | 1 / 1 | 0 | 15 / 15 ✓ |
| **K1a** | 2 / 1 | 0 | 15 / 15 ✓ |
| **K1b** | 2 / 1 | 0 | 15 / 15 ✓ |
| **K2** | 0 / 2 | 0 | 15 + 15 + 14 ✓ |

**Notlar:**

- **K0:** Emir Proses Planlama'da "kalan 2" olarak durur. Sipariş kartında "Kalan ihtiyaç 2 m" görünür. Personeldeki 2 m kayıtta görünmez (§f-2).
- **K1a:** Yeni atama `verilen 0 / beklenen 2`. Teslim fişi `ÜRT-…003`: yalnız `MAM 40 +1, MAM 41 +1`, **HAM satırı yok.** Dayanak: `079:805` "verilen 0 ise tüketim de beklenmez". 6 çift için toplam 6 m tüketim. Kayıt fiziksel duruma uyar: personeldeki 2 m kullanıldı.
- **K1b:** Yeni atama `verilen 2`. `ÜRT-…003`: `HAM −2`. Uygulama uyarısı: "⚠ rezervasyon dışı tüketim: … 2 metre. Başka siparişlerin rezervesi etkilenmiş olabilir." 6 çifte **8 m** tüketim yazılır. Fiziksel olarak personelde kalan 2 m ikinci kez düşülür.
- **K2:**
  - Adım 1 iletisi: "… 4 adetlik teslim alma işlemi geri alındı — hammadde ve işçilik geri alındı · rezervasyon payları serbest bırakıldı". `ÜRT-…001` iptal: `HAM −6 (iptal)`, MAM satırları iptal. `rez_tuketim_iz` `iptal −6 · 6 → 0`. HAM 10, rezervasyon 6/0, açık iş 4.
  - Adım 2: "Üretim siparişi silindi — bağlı satış kalemi yeniden planlanabilir". Panel ilerlemiş uyarısı vermedi: düz "silmek istediğinize emin misiniz?". Emir, atama ve rezervasyon kalktı; atama arşive yazıldı.
  - Adım 3: "Bu siparişin fiş girişi yok. Silmek istediğinize emin misiniz? (Çöp Kutusu'ndan geri alınabilir)" → "SAT-9002 silindi".
  - **Kalanlar:** iki ürün kartı ve varyantları, onaylı reçete, MNL fişi (10 m), iki iptal ÜRT fişi ve iptal hareketleri, TEST müşteri carisi, Çöp Kutusu'nda sipariş, silinen arşivinde iki atama, istek defterinde 1 kayıt, günlük satırları.
  - Not: K2 akışı personelin elindeki 6 m'nin geri alındığını varsayar. Hammadde 10'a döner; fiziksel malzeme de depoya geri konmalıdır.

**Öneri:** **K1a.**
- Olağan yoldur (İşi Ver + Teslim Al). Emri gerçekten tamamlar. Personeldeki 2 m'yi yeniden stoktan düşmez; kayıt fiziksel durumla tutarlı kalır.
- Fişsiz hareket, eksi stok, yetim rezervasyon ve açık iş bırakmaz.
- Kabul testinin asıl ölçütünü (A1 = A3) etkilemez; kapanış testten sonra yapılır.
- K1b önerilmez: aynı 2 m'yi ikinci kez düşürür ve "rezervasyon dışı tüketim" uyarısı verir.
- K2, kayıtları ve stoğu sıfırlamak isteniyorsa uygundur, ama personeldeki malzemenin fiziksel olarak depoya dönmesini gerektirir.

**Açık noktalar (kapanış):**

1. K1a ve K1b'de sipariş "Bekliyor" kalır (6 çift hazır, sevk yok). Siparişi kapatmak bir satış fişi (sevk) gerektirir; bu, yeni bir fiş ve cari satırı demektir. **Sınanmadı.**
2. K2'den sonra TEST kartları, MNL fişi ve TEST müşteri carisi durur. Kartın ya da carinin silinmesi **sınanmadı** (hareketli kartın silinip silinemeyeceği ayrı konu).
3. Canlıda personel gerçek bir kişi olacak. K1a "malzeme personelde" varsayımına dayanır; personelden teyit alınmalı.
4. U5 (ücretli) ile kapanış ölçülmedi. K1a'da ikinci teslim 2 × 5 = 10 ₺ işçilik yazar (kuraldan beklenen; **ölçülmedi**).

---

## (h) Kullanıcı kararları ve canlı test taslağının son hâli (8 Aralık 2026)

Bu bölüm (a)–(g)'yi değiştirmez; ilk koşu (362 / 44) ve netleştirme (89 / 0) olduğu gibi durur.

### h-1. 44 farkın sonucu (daraltıldı)

§e'deki "(B) uygulama kusuru 44'ün içinde yok" cümlesi şöyle **daraltılır** (kullanıcı):
- **40 (G1):** kayıtlı tüketim kuralına (DEVAM-NOTU v1.744.71; elle / boş bırakılan verilen malzemenin tamamı ilk teslimde) aykırı
  **test beklentisi**.
- **2 (G2):** 197 sorgusunun **gösterim** farkı ("-" = anahtar yok).
- **2 (G3):** **karar kaydı bulunamayan mevcut davranış** (aşama İşi Ver'de değil ilk teslimde "Üretim" olur). Kusur ya da doğru
  davranış diye sınıflandırılmadı; kararı açık.

### h-2. Ayrı açık iş — AÇIK-M1 personeldeki malzeme takibi (şimdi değiştirilmez)

- **Kullanıcı kararı:** personelde kalan malzemenin miktarıyla izlenmemesi, daha önce belirlenen iş kuralına göre **eksikliktir**
  ("kimde ne kadar malzeme var ve ne kadarı iade bekliyor?"). İptal panelindeki "stoğa geri DÖNMEZ" uyarısı bu eksikliği kapatmaz.
- **Kanıt:** §f-2 — iptal edilen 2 çiftin 2 m'si depoda (tek −6 satırı), atamada (miktarsız `dusulenHammaddeler`, iptalde yalnız
  arşivde) ve rezervasyonda (6 / 6) miktarıyla görünmüyor; ekran aynı 2 m'yi yeniden "kalan ihtiyaç" sayıyor.
- **Kapsam (ileride, ayrı tasarım + onay):** personel başına verilen / tüketilen / elde kalan / iade bekleyen malzeme miktarı; iade
  (depoya dönüş, fişli) ve yeniden işe verme (elde kalandan) yolları; iş iptali ve teslim geri almada bu miktarın korunması.
- **Şimdi YAPILMAYAN:** tüketim kuralı (v1.744.71) değiştirilmez. 293 + 196 iptal düzeltmesinin kabulü bundan **ayrı** değerlendirilir.

### h-3. Ayrı düzeltme maddesi — D-İ1 teslim geri alma iletisi

- İleti her geri almada sabit: "… teslim alma işlemi geri alındı — hammadde ve işçilik geri alındı" (`src/100-app.jsx:2330`).
- A1'de gerçekte yalnız mamul satırları iptal oldu (hammadde ilk teslimde düşülmüştü; işçilik U0'da yoktu) — ileti yanıltıcı. K2
  adım 1'de ise hammadde gerçekten geri alındı (−6 iptal) — ileti doğru.
- **Düzeltme yönü (ayrı değişiklik, ayrı onay):** ileti iptal edilen fişin gerçek satırlarından kurulsun (hammadde / işçilik /
  rezervasyon payı yalnız gerçekten geri alındıysa yazılsın). Veri doğru; yalnız metin.

### h-4. Canlı kabul testi taslağı — SON HÂL (ücretsiz işçilik, K2 kapanış)

**Henüz onaylı DEĞİL.** Cihaz ve TEST tanımları kesinleşince kullanıcı tek, açık test onayı verir. Yer tutucular:
`<CİHAZ>` (kullanıcının 293'teki üç cihazından biri), `<RENK>` (canlıda mevcut bir renk; yeni renk açılmaz), `<PROSES>` (canlıda
mevcut bir proses), `<PERSONEL>` (o prosese bağlı mevcut personel). İşçilik **ücretsiz**: reçetede "İşçilik (₺/adet)" boş bırakılır.
Test sırasında öteki cihazlarda gerçek işlem yapılmaz. Her aşamanın sonucu görülmeden sonrakine geçilmez.

**Ölçüm araçları (salt okur):**
- `197-kabul-testi-salt-okur.sql` (`main`, sha256 `8fe8cfd0275be9d7eb2cefcf22a6a17fa295b385813a7fe70eabdc06dccb4e62`) — emir no ve `<PROSES>` yerine konur.
- `198f-test-kabul-293-bakiye-salt-okur.sql` (sha256 `445974ab2e5eebdd2c58b97d59ab802a92d3aad8e0d0e84d864fa20f078b8ba2`) — kart bazlı bakiye; emir silindikten sonra da çalışır. Yerelde A3
  ve K2 kopyalarında sınandı (aşağıdaki değerleri verdi).

| # | Adım (ekran; ayrıntı §a) | Sonra ölç | Beklenen (yerel U0 ölçümü; G1 için kayıtlı kurala göre) |
|---|---|---|---|
| Ö | Başlamadan | 198f | kart 0 (bu adla kart yok) |
| 1 | Depo › Stok › Ürün Ekle: `TEST Kabul 293 Hammadde`, metre, Renksiz, beden yok › Matris Oluştur › Kaydet | — | "Ürün ve matris kaydedildi" |
| 2 | Depo › Stok › Stok Girişi: o hammadde, Standart, **10** › Kaydet | 198f | MNL fişi; hammadde 10 |
| 3 | Depo › Ürün Stok › Ürün Ekle: `TEST Kabul 293`, çift, `<RENK>`, beden 40 + 41 › Matris Oluştur › Kaydet | — | — |
| 4 | Kart › Reçete: proses `<PROSES>`, hammadde `TEST Kabul 293 Hammadde`, **1**, Tüm Bedenler › Reçeteye Ekle; işçilik boş › Reçeteyi onayla | — | "reçete onaylandı" |
| 5 | Finans › Cari › Cari Ekle: `TEST Kabul 293 Müşteri`, Müşteri | — | "Cari eklendi" |
| 6 | Siparişler › Yeni Sipariş: o cari, `TEST Kabul 293`, `<RENK>`, 40: 3, 41: 3, fiyat **0** › Siparişi Kaydet | — | "Sipariş oluşturuldu" |
| 7 | Sipariş › Tedarik Planlama: Tip **Üretilecek**, 40: 3, 41: 3 › Onayla | 197 + 198f | emir açılır; rezervasyon 6 / 0; kalan 6; aşama Planlandı; adım verildi "-" (G2) |
| 8 | Emir kartı › `<PERSONEL>` › "Verilen hammadde" **boş** › İşi Ver | 197 | atama 6 verildi; aşama hâlâ Planlandı (G3); hammadde 10 |
| 9 | Teslim Al: 40: **2**, 41: **2** | 197 + 198f | ÜRT-1: hammadde **−6**, mamul +2 / +2; hammadde **4**; rezervasyon **6 / 6**; ustada 2 |
| 10 | Teslim Al: 40: 1, 41: 1 → **A0** | 197 + 198f | ÜRT-2: yalnız mamul +1 / +1; Tamamlandı; hammadde 4; mamul 3 / 3 |
| 11 | **A1** · 2'lik işin "Teslimi geri al" | 197 + 198f | ÜRT-2 iptal; atama 2 korunur (verildi, teslimsiz); hammadde 4; rezervasyon 6 / 6; mamul 2 / 2. İleti "hammadde ve işçilik geri alındı" der (D-İ1) |
| 12 | **A2** · "İş vermeyi iptal et" › **Vazgeç** | 197 + 198f | hiçbir şey değişmez (= A1) |
| 13 | **A3** · aynı düğme › **Evet** | 197 + 198f | atama 2 silinir; adım verildi false; kalan **2** (Planlama da 2); defter 1, arşiv 1, günlük 1; hammadde 4, rezervasyon 6 / 6, mamul 2 / 2, fişler A1 ile **aynı** |
| K2-1 | 4'lük işin "Teslimi geri al" | 197 + 198f | ÜRT-1 iptal (−6 iptal); hammadde **10**; rezervasyon 6 / **0**; mamul 0 / 0; açık iş 4 |
| K2-2 | Emir şeridi sağ tık › Üretimi sil › Evet, Sil | 198f | emir 0; rezervasyon 0 satır; atama arşive |
| K2-3 | Sipariş tam ekran › üst şerit sağ tık › Sil › Evet, Sil | 198f | sipariş kalemi 0; ÇÖP'te sipariş 1 |

**Kabul ölçütü (197 §6, değişmedi):** A1 = A2 = A3 (hammadde, rezervasyon, mamul, ÜRT fişleri); A3'te yalnız atama, adım, kalan,
defter, arşiv, günlük değişir; Planlama kalanı = sunucu. Fark çıkarsa olduğu gibi kaydedilir, beklenti değiştirilmez, veri düzeltilmez.

**K2 sonrası beklenen son bakiyeler (yerel `k198e_k2`, 198f ile ölçüldü):** hammadde **10** (= açılış; stok = geçerli hareket Σ),
mamul 40 / 41 **0 / 0**, rezervasyon **yok**, emir **yok**, sipariş kalemi **yok** (sipariş Çöp Kutusu'nda), fiş 3: MNL geçerli,
ÜRT-1 ve ÜRT-2 **iptal**; personel cari satırı **yok**; fişsiz hareket / eksi stok / yetim rezervasyon / açık iş 0 (175 + gece denetimi
temiz, yerel).

**Testten sonra canlıda AÇIKÇA KALACAK kayıtlar (K2 bunları silmez; silinmeleri sınanmadı, ayrı karar):**
- 2 ürün kartı (`Test Kabul 293 Hammadde`, `Test Kabul 293`) + 3 varyant + barkodları + onaylı reçete.
- **Açılış (MNL) fişi** — geçerli, hammadde 10 m (hammadde stoğu 10 olarak durur).
- İki **iptal** ÜRT fişi ve iptal hareketleri (6 hareket satırı, 5'i iptal).
- `TEST Kabul 293 Müşteri` carisi (hareketsiz).
- Çöp Kutusu'nda satış siparişi (geri alınabilir hâlde).
- Silinen arşivinde 2 atama + emir silme kaydı; istek defterinde (196) 1 iptal kaydı; günlük satırları.
- Not: canlıda hammadde fiziksel olarak kimseye verilmeyecek (kayıt düzeyinde test); K2'nin "personeldeki 6 m depoya döner"
  varsayımı bu yüzden fiziksel bir işlem gerektirmez.

**Bu taslağın dışında (her biri ayrı karar):** AÇIK-M1, D-İ1, G3 kararı, kalan kart / cari / fişlerin temizliği, üretime dönüş,
AÇIK-İ1 kabulü.
