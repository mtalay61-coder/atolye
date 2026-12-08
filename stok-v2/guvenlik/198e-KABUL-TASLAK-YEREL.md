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
