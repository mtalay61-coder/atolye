# 155 — Hammadde kartında renk / ölçü kullanımı baştan belirlenir (tasarım, 4 Aralık)

Kullanıcı kararı (4 Aralık): "Hammadde baştan belirlensin, renk beden kullanımını onaylıyorum." Önceki adım: "Hammadde açarken renk,
beden, boyut durumunu netleştirelim ve değiştirilmesin." Gerekçe ve bugünkü durum: rapor 152 (yer tutucu "Standart" adına yüklenen
anlam, adı "Standart" olan gerçek kaydın ad değişikliğinde renksiz satırları sürüklemesi, aynı kartta renksiz + renkli / beden + boyut).

Bu belge TASARIMDIR; kod yazılmadı. Canlı veri, `main`, `surum.json`, yayın değişmedi.

## 1. Bugün (yayındaki 1.744.114 + Paket R 17)

- Kartın `olcu_tipi` (Beden / Boyut) alanı yalnız varsayılan: düzenlemede değiştirilebilir; ekleme sırasında öbür tipte ölçü de
  eklenebilir (`160` "EKLEME SIRASINDAKİ tip … katı bir kural değil": kutu hem boyut hem beden taşıyabiliyordu).
- Renk kullanımı kartta hiç yok: renksiz olduğu varyantın `renk_id` NULL olmasından anlaşılır; aynı kartta renksiz + renkli varyant
  durabilir, "Renksiz varyanta renk ata" (1.744.73) renksiz varyanta sonradan renk verir.
- Reçete satırının renksiz olduğu ADDAN çıkarılır ("Standart" / boş — 152 §2 A sınıfı).
- Sunucuda varyant tek kapıdan açılır (`stk_varyant_coz`); doğrudan eklemeyi `stk_istemci_koru` ve `v_ikiz_varyant_koru` tetikleyicileri
  denetler.

## 2. Model

Hammadde (kategori Mamul OLMAYAN her kart) iki yeni alan taşır — `urunler` tablosunda sütun (sunucu kısıtı ve tetikleyici doğrudan
okuyabilsin; `ek` içinde değil):

| Alan | Değerler | Anlamı |
|---|---|---|
| `renk_kullanimi` | `renkli` · `renksiz` · NULL | renkli: her varyant gerçek bir renk kaydına bağlı · renksiz: hiçbir varyantın rengi yok |
| `olcu_kullanimi` | `olcusuz` · `beden` · `boyut` · NULL | varyantların ölçü kaydı türü |

NULL = **belirlenmemiş (eski kart)**: bugünkü davranış aynen sürer; hiçbir eski karta değer OTOMATİK yazılmaz.
Mamul kapsam dışı (her zaman renkli + beden; mevcut kurallar).

## 3. Kurallar

**Kart açılışı (istemci):** hammadde açarken iki alan ZORUNLU seçilir. Seçime göre form yalnız uygun girişleri gösterir (renksizde renk
alanı yok; ölçüsüzde ölçü alanı yok; beden / boyutta yalnız o türün kayıtları).

**Varyant (sunucu, `stk_varyant` BEFORE INSERT / UPDATE tetikleyicisi — bütün yolları kapsar):** kartın alanı doluysa:
- renksiz → `renk_id` NULL olmalı · renkli → `renk_id` dolu ve adı yer tutucu ("Standart" / boş) OLMAYAN bir kayıt olmalı
- ölçüsüz → `olcu_id` NULL · beden / boyut → `olcu_id` dolu ve kaydın türü o tür
- aykırı varyant açılmaz (yeni KR kodu, açıklayıcı ileti). Alan NULL ise bugünkü kural.

**Reçete satırı (sunucu `rct_satir_denetle`, yalnız YENİ / DEĞİŞEN hammadde tarafı — değişmeyen eski satıra dokunulmaz):**
- renksiz kart → satırın rengi yer tutucu ve kimliği boş olmalı · renkli kart → gerçek renk adı + kimlik zorunlu (152 D sınıfı yeni
  satırda oluşamaz) · ölçü tarafı aynı mantıkla. İstemcide reçete ekranı renksiz / ölçüsüz hammaddede seçiciyi hiç göstermez.

**Alanın değişmesi (sunucu, `urunler` BEFORE UPDATE):**
- NULL → değer: yalnız kartın MEVCUT etkin varyantlarının hepsi seçilen yapıya uyuyorsa (154 bölüm 1'de temiz sınıf). Karışık kart
  (154 bölüm 2) önce kullanıcı tarafından düzeltilmeden belirlenemez.
- değer → başka değer: yalnız kart hiç kullanılmamışsa ve mevcut varyantlar yeni değere uyuyorsa (karar 1); kullanıldıysa red.
- değer → NULL: istemciden hiçbir zaman.
- "Kullanılmış": iptal edilmemiş stok hareketi, herhangi bir reçetede hammadde olarak geçmesi ya da stok rezervasyonu (154 ile aynı tanım).

**Kaldırılan / daralan özellikler (alan dolu kartlarda):** "Renksiz varyanta renk ata" renksiz kartta yok (renkli kartta zaten renksiz
varyant yok); kart düzenlemesindeki ölçü tipi seçimi alan doluysa kilitli.

**Rapor 152 riskleriyle ilişki:** alan dolu kartta renksizliğin anlamı addan değil karttan gelir. "Standart" adlı gerçek renk kaydı renkli
kartta kullanılamaz (yer tutucu adlı kayıt reddedilir). 152 Bulgu 1'in sunucu önlemi (yer tutucu adlı kaydın yeniden adlandırılmaması)
yine ayrıca gerekir — eski (NULL) kartlar ve sipariş / rezervasyon kayıtları için.

## 4. Mevcut kartlara geçiş

1. Kullanıcı 154'ü çalıştırır → temiz / karışık dağılım.
2. Temiz kartlarda alan, KULLANICININ kartta seçimiyle yazılır (öneri ekranda gösterilebilir: "varyantlarına göre: Renksiz · Ölçüsüz —
   onayla"); toplu otomatik yazma yok.
3. Karışık kartlar (renksiz + renkli, beden + boyut, "Standart" kaydına bağlı varyant) kullanıcı kararını bekler; o zamana dek NULL
   kalır ve bugünkü gibi çalışır.

## 5. Uygulama planı (onaydan sonra, yerelde)

- SQL paketi (yeni numara): sütunlar + kısıtlar, `stk_varyant` tetikleyicisi, `urunler` değişiklik kilidi, `rct_satir_denetle` ekleri,
  uygula / geri al / salt okur önkoşul; LF + CRLF; Paket R 17 regresyonu; sınama: her kural için kabul + ret + eski (NULL) kart aynı.
- İstemci (yeni sürüm): kart açılış formu, kart düzenleme kilidi, varyant ekleme süzgeci, reçete seçicisi, sunucu iletileri;
  birim + ekran sınaması, `./yap.sh`, `./test/kosu.sh`.
- Sunucu ve istemci birlikte kurulur (sunucu önce: eski istemci NULL kart açar, sunucu buna izin verir — geçiş kırılmaz).

## 6. Kullanıcı kararı bekleyen

1. ~~Kilit~~ — KARAR (4 Aralık): **kart kullanılmadıysa düzeltilebilir**; kullanılmaya başlayınca sunucu değişikliği reddeder.
2. ~~Beden + Boyut~~ — KARAR (4 Aralık): **her kart tek tür** (Ölçüsüz / Beden / Boyut); `beden_boyut` YOK. İki türlü mevcut kartlar
   154 bölüm 2'de KARISIK çıkar, ayrıca karar verilir.
3. 154 sonucu (karışık kartların sayısı ve listesi) — bekleniyor.

## 7. Durum (4 Aralık) — sunucu paketi 156 yerelde hazır

Dosyalar: `156-hammadde-renk-olcu-uygula.sql`, `156-hammadde-renk-olcu-geri-al.sql`. Hata kodları: KR120 varyant kartın yapısına aykırı ·
KR121 kullanılmış kartta değişiklik · KR122 seçilen yapı mevcut varyantlara (pasifler dahil) uymuyor · KR123 reçete satırı (yeni / hammadde
tarafı değişen) kartın yapısına uymuyor. (KR100–112 dalda 150'ye ayrılmış, çakışmasın diye 120'den.)

Uygulama kararları:
- Bayat / eski cihaz alanı BOŞ gönderirse sunucu eski değeri sessizce korur (ret değil: toplu ürün yazması düşmesin). Yeni alanı hiç
  bilmeyen yayındaki istemci (1.744.114) alanı göndermez; birleştirerek yazma (merge-duplicates) sütuna dokunmaz.
- Reçete denetimi R17'ye DOKUNMADAN ayrı tetikleyicide (`rct_recete_koru_hy`, ad sırasıyla R17'den sonra). R17'nin kendi reddi önce
  gelebilir (ör. Boyut hammaddesinde Beden ölçüsü → KR062); satır yine kaydedilmez.
- "Bu renkte kullanılmaz" satırı (rengi bilerek boş) denetlenmez. SQL Editor (oturumsuz) yolu denetlenmez.
- Sunucu istemciden ÖNCE kurulabilir: bütün kartlar boş (belirlenmemiş) olduğundan davranış değişmez.

Sınamalar (`test/inceleme/sonuc-hammadde-yapi/`):
- `156-sunucu.txt` — 43/43 (V varyant 16, K kart 14, R reçete 13).
- `r17-regresyon.txt` — 9 R17 takımı paketli / paketsiz AYNI (`r-sunucu`daki 1 kaldı iki şablonda da var, pakete bağlı değil).
- `156-kurulum-geri-al.txt` — LF ve CRLF: kurulum temiz, ikinci kurulum temiz; alan doluyken geri alma reddedilir, boşken her şeyi kaldırır.
- `154-yerel.txt` — salt okur 154 sınıflaması (LF / CRLF).

Sıradaki: istemci (kart açılış formu, düzenleme kilidi, varyant ekleme süzgeci, reçete seçicisi, KR120–123 iletileri). Canlı kurulum,
`main`, `surum.json`, yayın: ayrı onay.
