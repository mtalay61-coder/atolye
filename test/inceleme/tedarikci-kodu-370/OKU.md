# Stok kartında tedarikçi kodu — 1.744.370 aday / 1.744.371 geri dönüş (9 Aralık) — YEREL, YAYINLANMADI

Dal `claude/tedarikci-kodu` (taban main `591a012` = yayındaki 356). main, `surum.json`, yayın ve canlı SQL DEĞİŞMEDİ. Sunucu paketi yok:
`tedarikciKodu` ürünün `ek` jsonb alanında (035 `semaDisiAlanlar`, okurken 045 `ekiKokeAc`).

## Hash'ler (sha256)

| Dosya | sha256 |
|---|---|
| `atolye-erp-v1.744.370.html` (aday, son derleme) | `cdfcf06244a90e6f494b8abbbb3390771075a9a4f872dd55ab50dfc2a78f7f37` |
| 370 ilk derleme (etiketten önce, commit'lenmedi) | `035fb0eb9d74ab23bdd8b2878ac1d857d5a7a5a5855406c98019712a0138b3bf` |
| `atolye-erp-v1.744.371.html` (geri dönüş = 356 kodu) | `0bf17771c9b22a193c93ce89eea12fa46dc884115ecd93b4f32890772bea7988` |
| `atolye-erp-v1.744.356.html` (yayında) | `2d52d166ed0c4a69df19a8d44c49ad99aec20c68dde2af6926ea463551e1b390` |
| `surum.json` (değişmedi, 356) | `e56bc708967ee47469f1b6c700636880e073f3429b4d96943b3014501d31774d` |
| 370 `test/test.html` (tam koşu + ekran sınamaları) | `d408be07d0d5b250ab08a2eddb346d84f910e83a8289ea6b181a20393304ed89` |
| 371 `test/test.html` (ölçümün B aşaması) | `2df22515b9e779e4b35943da8b3f8912f3e1b38c37a148e79b536876846f64b6` |

## 1. Etiketten sonra yeniden derleme — fark (`fark-370ilk-370son.diff`)

İki derleme arasında satır sayısı aynı (83 384); iki satırda ekleme var:
- satır 47443: hammadde kartındaki tedarikçi kutusuna `"data-urun-tedarikci": "1"` (yalnız sınama etiketi; davranış değil).
- satır 2628: 370'in `SURUM_GECMISI` kaydına `degisen: [...]` metni. Bu kod değil, sürüm geçmişi verisi: ilk tam koşuda `surum-duyuru`
  HATALI / `github-yayin` FARKLI çıkmıştı (137 sürüm geçmişi ekranı kayıtta `degisen` bekliyor). Etiketten ÖNCE yapılmış düzeltmedir, aynı
  yeniden derlemeye girdi.
Başka fark yok — uygulama kodunun tek değişikliği sınama etiketi.

## 2. Tam koşu (`tam-kosu-370.txt`)

`./test/kosu.sh` (KOSU_IS=6) son kaynakla: **285 senaryo AYNI, FARKLI / HATALI 0, rc=0**, "tarayıcı testleri temiz".
`tam-kosu-370-disk-dolu-gecersiz.txt`: bir önceki deneme — koşu sırasında disk doldu (17 MB boş), 74 senaryo tarayıcı açılamadan
"Target page, context or browser has been closed" ile HATALI. Kodla ilgisiz; geçersiz sayıldı, yer açılıp koşu baştan tekrarlandı.

## 3. Üç veritabanlı ekran sınaması (gerçek yerel PostgreSQL, `atolye_ekran`, istemci 370)

| Sınama | Sonuç |
|---|---|
| `ekran-stok-370.txt` | 24 geçti, 0 kaldı; ağ 232 istek, hatalı 0 |
| `ekran-stok-tazeleme-370.txt` | ekran sunucuya döndü (ilk fark yok) |
| `ekran-stok-yaris-370.txt` | 8 denemede ekran ≠ sunucu: 0; 10 sn sonra hâlâ farklı: 0 |

Üçü de ürünü yeni aramalı seçiciyle seçiyor (`ortak.js stokGirisUrunSec`). Sırayla koşuldu, başka tarayıcı koşusuyla aynı anda değil.

## 4. 371 geri dönüşü (`fark-356-371.diff`, `yap-371.txt`)

Kaynak main `591a012` (356 kodu) + yalnız `src/015-sabitler.jsx`: `SURUM` 1.744.371, `SURUM_NOTU` başına "Geri dönüş: 1.744.356 ile aynı kod
(…)", `SURUM_GECMISI` başına 371 kaydı (`eklenen: []`, `degisen: [...]`, `duzeltilen: []`). `./yap.sh` temiz. 356 HTML'iyle farkı yalnız
`<title>`, `SURUM`, `SURUM_NOTU`, yeni geçmiş kaydı ve hata ekranındaki sürüm dizesi (5 bölüm, 9 satır).

## 5. 370 → 371 → 370 korunum ölçümü (`ekran-tedarikci-kodu-surum.txt`, betik `test/ekran/ekran-tedarikci-kodu-surum.js`)

Gerçek PG, her aşama ayrı tarayıcı, sırayla. Ürün `ekr-tk` (hammadde), tedarikçiler Ekran Satıcı / Ekran Satıcı 2. **21 geçti, 0 kaldı.**

| Adım | Sürüm | Ölçülen | Sonuç |
|---|---|---|---|
| A1 | 370 | Satıcı + TK-9 kaydet | sunucu `tedarikci_id` ekr-satici, `ek.tedarikciKodu` TK-9; yerel aynı; kartta "Kod: TK-9"; giden istekte alan var |
| A2 | 370 | düzenlemede tedarikçi Satıcı 2'ye (kaydetmeden) | formdaki kod **boşaldı**; aynı anda sunucu ve yerel kayıt **TK-9 / ekr-satici** (değişmedi) |
| A3 | 370 | Vazgeç | sunucu TK-9, ürün `surum` değişmedi (yazma yok); yerel TK-9; kartta TK-9; yeniden Düzenle'de form ekr-satici + TK-9 |
| B0 | 371 | kart / form | kod görünmüyor, kod kutusu yok (356 kodu alanı tanımıyor) |
| B1 | 371 | yalnız alış fiyatı 10 → 12,5 kaydet | sunucu `ek.tedarikciKodu` **TK-9 korundu**, alış 12,5, surum +1; giden PATCH'in `ek`inde `"tedarikciKodu":"TK-9"` var; yerel TK-9 |
| B2 | 371 | tedarikçiyi Satıcı 2 yap + kaydet | sunucu tedarikçi ekr-satici-2, **`ek.tedarikciKodu` TK-9 kaldı** (356 kodu temizlemez) |
| C1 | 370 | B2'den sonra kart / form | kartta "Kod: TK-9" Satıcı 2'nin yanında; form ekr-satici-2 + TK-9 |

Sonuç:
- **Korunum: EVET.** 371'de ürün düzenlenip kaydedilince 370'te girilen kod kaybolmuyor. Neden: okuma `ek`i köke açar, kayıt ürünün
  bütün sütun dışı alanlarını yeniden `ek`e koyar; 356 kodu alanı bilmeden taşır.
- **Tedarikçi değişince temizleme yalnız FORMDA.** Kaydedilmeden kayıt değişmez; Vazgeç'te eski kod korunur.
- **Geri dönüş sırasında bilinen yan etki — yanlış eşleşme (B2 → C1):** 371 açıkken tedarikçi değiştirilirse eski tedarikçinin kodu
  kayıtta kalır. Alanı tanıyan bir sürümde (ölçümde: C aşamasında 370 HTML'i doğrudan açıldı) bu kod YENİ tedarikçinin kodu gibi görünür
  (kartta ve o tedarikçiden alışta). 370 kodu yalnız kendi formunda temizliyor; 371 bu kuralı uygulayamaz. Otomatik düzeltme eklenmedi
  (karar kullanıcının).

## 5a. Geri dönüş koşulu ve sınırları

- **371 kullanılırken ürünlerin tedarikçisi DEĞİŞTİRİLMEMELİ.** Değiştirildiyse, alanı yeniden gösteren bir sürüme geçildiğinde o ürünün
  tedarikçi kodu DOĞRULANMADAN kullanılmamalı (yeni tedarikçiye ait değilse kartta düzeltilmeli / silinmeli).
- **Cihazlar küçük numaraya kendiliğinden dönmez.** 371 yayına alındıktan sonra 370'e "yeniden geçilemez" (370 < 371). Özellik geri
  getirilecekse 371'den BÜYÜK, uygun numaralı yeni bir sürüm derlenip sınanmalı. C aşaması bir yayın yolu değil, yalnız kaydın alanı
  tanıyan istemcide nasıl göründüğünün ölçümü.
- **Derin 374 (ve 375–384) hazır değil:** derlenmedi, sınanmadı. Ambalaj (372) yayınlandıktan sonra 370'i geri almak gerekirse önce 374
  derlenip sınanmalı; o zamana kadar hazır geri dönüş sayılmaz.

Ölçüm betiğinin önceki üç koşusu (`ekran-tedarikci-kodu-surum-onceki-*.txt`) — yalnız B0'daki yerel okuma düştü:
1. yerel ayna kart açılmadan okundu; 2. kart açıkken de boş; 3. 15 sn beklemede de boş. Neden: ölçüm aracı `__depo` uygulamanın yerel
depoya YAZDIKLARININ aynası. Buluttan açılışta ürün buraya yazılmıyor, 370'te de (A0 gözlemi aynı). B0'ın yerel denetimi bu yüzden
gözleme çevrildi. 371'in alanı bellekte taşıdığının kanıtı B1'deki giden `ek`. Diğer bütün beklentiler değişmedi.

## 6. Bu kapsamda DESTEKLENMEYENLER

- **Bir ürünün birden fazla tedarikçisi:** ürünün tek `tedarikciId`'si ve tek `tedarikciKodu` var. Aynı ürünü ikinci bir tedarikçiden
  alırken o tedarikçinin kodu tutulamaz ve gösterilmez (kod yalnız alımın carisi kartın tedarikçisiyse görünür).
- **Varyanta (renk / ölçü) göre farklı kod:** kod ürün düzeyinde tek; renk ya da bedene göre ayrı tedarikçi kodu yok.
- Bunlar gerekiyorsa ayrı tasarım gerekir (ör. ürün başına tedarikçi listesi, varyant başına kod); bu dalda yapılmadı.
