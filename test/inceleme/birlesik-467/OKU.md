# Birleşik son aday 1.744.467 / geri dönüş 1.744.468 (10 Aralık)

Dal `claude/birlesik-uc-ozellik`. **Sabit baş: main `3d63b45`** (yayında 1.744.370). Bu başın üzerine iki dal birleşti:
1. birleşik 435 dalı `claude/birlesik-renk-silme` baş `01ebd06` (PR #423): renk açı fotoğrafları + üretim silme koruması
   (o dal sonra `76db208`'e ilerledi; bu commit yalnız belge: D1 cümlesi gözleme çevrildi; aynı düzeltme bu dalda da var),
2. açılış giriş kapısı dalı `claude/acilis-giris-kapisi` baş `2a533fb` (PR #424).
Çakışmalar yalnız belge ve sürüm dosyalarında çıktı (015 sürüm alanları, 167, DEVAM-NOTU, `birim-surum-sirasi.js`, .satir-haritasi); kod dosyalarında çakışma çıkmadı.

**Yapılmayanlar:** main'e birleştirme, `surum.json`, etkinleştirme (451 dahil), canlı SQL, sürüm kapısı değişikliği (1.744.293 kalır).
#421 / #422 / #423 / #424 taslak kalır.

## Paketler

| Paket | İçerik | sha256 |
|---|---|---|
| `atolye-erp-v1.744.467.html` (aday) | 370 + açılış giriş kapısı + renk açı fotoğrafları + üretim silme koruması | `b940a77eef7a43d20ee95857d23d0176d4cf870f977ed601df2d75cafbc69585` |
| `atolye-erp-v1.744.468.html` (geri dönüş) | 370 kodu (main `3d63b45` kaynağı, yalnız 015 sürüm alanları) | `05c3b89f24ba81fad9e8efc5a4a460bce8248ab44d7e6bd6576a5e66827d7148` |
| `atolye-erp-v1.744.370.html` (yayında, karşılaştırma) | — | `cdfcf06244a90e6f494b8abbbb3390771075a9a4f872dd55ab50dfc2a78f7f37` |

`fark-370-468.diff`: 11 satır. Değişenler yalnız başlık, `SURUM`, `SURUM_TARIHI`, `SURUM_NOTU`, bir geçmiş kaydı ve durma ekranındaki sürüm metni.

Paket hash'leri, aşağıdaki "İlk koşu hatası" düzeltmesinden SONRAKİ derlemenin hash'leridir. İlk derlemenin hash'leri (467 `f88bad85…a21b`,
468 `7243657a…6163`) geçersizdir; o paketlerde Sürüm geçmişi ekranı çöküyordu. Hiçbiri commit'lenmedi.

## SQL paketleri (sha256)

| Dosya | sha256 |
|---|---|
| `urun-renk-gorselleri.sql` | `b320cce2c322a4ce58ca34914a07edc845d5ca627b7e7deca516dd75d137097b` |
| `urun-renk-gorselleri-geri-al.sql` | `d19eca5d0f206779ed4e9210970015858f57eb65b12f85612ea0e02899b9adbd` |
| `stok-v2/guvenlik/199-uretim-silme-koruma-uygula.sql` | `126cf53087a3c5aea00bfd632e481d0bf27ed837876ac477010a8c54e633ad07` |
| `stok-v2/guvenlik/199-uretim-silme-koruma-geri-al.sql` | `53e7379b98a43641b346bb3083dc74ce36a046d2200b80c24512cc305c8ebed2` |
| `stok-v2/guvenlik/199-uretim-silme-koruma-dogrula-salt-okur.sql` (YENİ) | `23906368cbf0df6f457f5ac5b6eb556928186ce3af8838b097bfcfbcfdd11671` |
| `stok-v2/guvenlik/196-is-verme-iptal-uygula.sql` (canlıda kurulu, değişmedi) | `dcd62b441919098236161d2217567d60ea3760a9a74e25e3c5eb9d7905d31cf8` |

## Numaralar (167 otuz üçüncü düzen)
- 467 aday, 468 geri dönüş (370 kodu). Ambalaj 469 / 470 (geri dönüş kodu 467), derin 471–482 yalnız ayrıldı, derlenmedi.
- 435 / 436 ve 451 / 452 derlendi ama yayınlanmadı. Bunlar terk; 467 / 468 ikisinden de büyük. Son kapsam kontrolünde bu dört HTML'in
  birleşmeyle dala girdiği görüldü; dağıtıma girmesinler diye `git rm` ile çıkarıldı (kanıt olarak #423 / #424 geçmişinde duruyorlar).
- **468'den 467'ye otomatik dönüş YOK:** cihaz yalnız daha büyük numaraya geçer. Üç özellik yeniden istenirse 468'den büyük yeni bir numara gerekir.
- `test/birim-surum-sirasi.js`: 0 kaldı.

## Okuma erişimi (düzeltme)

Önceki plan metninde "okuma kararı açık, öneri B" yazıyordu. **Bu YANLIŞTI.** Karar 9 Aralık'ta kullanıcı tarafından verilmişti:
"Açı fotoğrafları: Normal ana fotoğrafla aynı okuma/görünürlük kuralını kullansın; bu karar yazma ve silme yetkilerini genişletmesin."
- **Okuma:** uygulama içinde ana fotoğrafla aynı kural geçerli ve onaylı. SQL buna uygun: giriş yapmış kullanıcı okur (`giris_yapmis_hersey`, authenticated, `using(true)`).
- **Yazma ve silme:** stok yetkisinde kalır (`urg_satir_koru`, sunucu kuralı).
- **Herkese açık vitrin (giriş yapmamış okuma):** kapsam dışı.
- Öneri B (yalnız listede olan ve pasif olmayan hesap) uygulanmayacak (`test/inceleme/renk-aci-417/OKUMA-ERISIMI-ONERI.md` başı).

## Sınamalar — ilk koşular ve tekrarlar ayrı

| Sınama | İlk koşu | Tekrar | Dosya(lar) |
|---|---|---|---|
| `./yap.sh` 467 / 468 | temiz | — | `yap-467.txt`, `yap-468.txt` (düzeltme sonrası derleme) |
| Tam koşu `./test/kosu.sh` (KOSU_IS=6), 467 | **BAŞARISIZ** rc=1: `surum-duyuru` HATALI, `github-yayin` FARKLI; diğer 283 senaryo AYNI | aşağıda | `kosu-467-ilk-BASARISIZ.txt`, `ilk-hata-*.txt` |
| ↳ iki senaryo tek başına, düzeltmeden ÖNCE | — | **yine başarısız** (oynaklık değil, gerçek hata) | `tekrar-1-duzeltme-oncesi-*.txt` |
| ↳ iki senaryo tek başına, düzeltmeden SONRA | — | ikisi de AYNI | `tekrar-2-duzeltme-sonrasi-*.txt` |
| ↳ tam koşu, düzeltmeden SONRA (ikinci tam koşu) | — | **temiz**: rc=0, 285 senaryo AYNI | `kosu-467-ikinci-duzeltme-sonrasi.txt` |
| Açılış 12 durum, 467 | kararlar öncesi menü 12 / 12 durumda 0; açı isteği 0 | — | `olcum-acilis-467.json`, `ozet-acilis-467.txt` |
| Açılış 12 durum, 468 | 12 / 12 durumda kararlar öncesi menü 1 (370 davranışı) | — | `olcum-acilis-468.json`, `ozet-acilis-468.txt` |
| Renk açı A–D (`zincir_3369_g_s3`, renk + 196 + 199) | 46 / 0 | — | `ekran-renk-aci-196-199-ilk.txt` |
| 199 sunucu, renk tablosu da kurulu | 49 / 0 | — | `sunucu-199-renk-kurulu-ilk.txt` |
| 199 sunucu, yalnız 199 | 49 / 0 | — | `sunucu-199-yalniz-ilk.txt` |
| 199 ekran akışı, renk tablosu kurulu | 13 / 0 | — | `ekran-199-renk-kurulu-ilk.txt` |
| Deneme firmasında silme | 8 / 0 | — | `ekran-uretim-silme-demo-ilk.txt` |
| Geri dönüş 467 → 468, belirsiz yazma (196 kurulu) | 11 / 0 | — | `ekran-geri-donus-467-468-ilk.txt` |
| 468'de üretim silme (sunucu koruması / veri) | 9 / 0 | — | `ekran-468-uretim-silme-ilk.txt` |
| 199 doğrulama sorgusu (salt okur), 6 durum | 6 / 6 doğru | — | `dogrula-199-salt-okur.txt` |

### İlk koşu hatası: sürüm geçmişi kaydı (bu dalın kendi hatası)
- **Belirti:** Tanımlar → Sürüm geçmişi açılınca ekran çöküyordu (`Cannot read properties of undefined (reading 'length')`).
- **Neden:** Bu dalda yazılan 1.744.467 ve 1.744.468 `SURUM_GECMISI` kayıtlarında `duzeltilen` dizisi yoktu. `137 SurumGecmisi` her kaydın
  `eklenen`, `degisen` ve `duzeltilen` dizilerinin uzunluğunu okur.
- **Kapsam:** Yalnız bu iki yeni kayıt etkileniyordu. 436 ve 452 ağaçlarında, PR #423 ve #424 başlarında eksik yok (denetlendi).
- **Düzeltme:** İki kayda `duzeltilen: []` eklendi, iki paket yeniden derlendi.
- **Yeni denetim:** `surumdenetim.js` (yap.sh, 10 sürüm koşulu) artık her geçmiş kaydında üç dizinin de bulunduğunu denetler. Düzeltme
  öncesi birleştirilmiş kaynakta denetim "1.744.467 kaydında duzeltilen dizisi yok" bulgusunu verdi (olumsuz örnek); düzeltmeden sonra TEMİZ.
- Altın dosyalar değiştirilmedi.

### Açılış kapısı sınırları (#424'ten, değişmedi)
- **Giriş öncesi okumalar sürüyor:** Kapı yalnız menü ve uygulamanın çizilmesini bekletir. Veri okumaları (GET) giriş kararından önce de yapılır.
  Örneğin A durumunda 467'de 29 GET var.
- **Sahte sunucu:** Ölçümler gerçek Supabase'le değil, sahte sunucuyla (istek yakalama) yapıldı.
- **"Oturum doğrulandı" ne demek:** YEREL bir denetimdir (`oturumDenetlendi`), sunucuya ayrı bir istek gitmez. Açılış okumasından sonra
  `oturum:aktif` kaydı var mı, 12 saatten eski değil mi, kullanıcı Tanımlar listesinde var ve pasif değil mi diye bakılır. Bulut jetonu
  bu denetimde AYRICA doğrulanmaz; onu Supabase her istekte kendisi denetler (401 → bulut girişi; kullanımda düşerse `oturumDustu`).
- **Açı isteği 0:** Açı fotoğrafları yalnız pencere açılınca okunduğu için açılışta açı isteği hiç gitmedi. Bu ölçüm, açılışta erken bir
  açı isteği olmadığını gösterir; açı penceresinin kendisini sınamaz (onu renk A–D sınar).

### D1 (renk açı, PR #423 ilk koşusu) — GÖZLEM
#423'teki ilk tam renk koşusunda D1'de bir ölçüm iki React çizimi arasına denk gelip başarısız oldu; sonraki koşular temizdi. Kullanıcıya
etkisi bir GÖZLEMdir. Süre ölçülmedi ve bir üst sınırı kanıtlanmadı; "en fazla bir kare" gibi bir süre iddiası YOK. Veri ve sunucu tarafı
doğruydu (201, tek kayıt). Bu dalın renk koşusunda (46 / 0) D1 ilk denemede geçti.

## Geçiş planı (her adım AYRI kullanıcı onayı; Claude canlı SQL çalıştırmaz)
1. **main'e birleştirme** (onay).
2. **`surum.json` → 1.744.467** (onay). Bu adımla cihazlar 467'ye geçer.
3. **`urun-renk-gorselleri.sql`** canlıda (onay, kullanıcı SQL Editor'da çalıştırır). Tablo yokken özellik kapalı kalır ("Açı fotoğrafları kapalı: sunucuda tablo yok",
   116); ana renk fotoğrafı ve kayıtlar etkilenmez.
4. **`199-uretim-silme-koruma-uygula.sql`** canlıda (onay). Ardından **`199-uretim-silme-koruma-dogrula-salt-okur.sql`** çalıştırılır;
   son satır **"199 DOĞRULANDI | evet"** olmalı.
   **199 kurulup bu sorguyla doğrulanana kadar gerçek firmada üretim SİLİNMEZ.** 467 istemcisi, hiç iş verilmemiş üretim için silmeyi yine
   önerir (istemci kuralı). Sunucu koruması kurulmadan bu bir işletme kuralıdır; istemci bunu kendisi engellemez.
   Sorgu "hayır" verirse (EKSİK / FARKLI / KAPALI), silme yasağı sürer ve 199 yeniden kurulup sorgu yeniden çalıştırılır.
- 4 doğrulanmadan üretim silinmez. 196 canlıda kurulu (kapı 293 bunu gerektiriyor). 199'un önerdiği yol, işi önce "İş vermeyi iptal et"
  (196) ile geri almaktır; 199 ise 196 olmadan da kurulabiliyor (`atolye_ekran` şablonunda yalnız 199 ile sınandı, #423).

**Geri dönüş:** `surum.json` → 1.744.468 (onay). SQL geri almaları ayrı kararlardır (`urun-renk-gorselleri-geri-al.sql`,
`199-uretim-silme-koruma-geri-al.sql`). 468'e dönülünce sunucudaki açı fotoğrafları silinmez. 199 kurulu kalırsa sunucu koruması
sürer (468'de silme sınaması 9 / 0). 468'den 467'ye otomatik dönüş yoktur.
