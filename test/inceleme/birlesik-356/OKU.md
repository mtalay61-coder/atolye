# Birleşik aday 1.744.356 + geri dönüş 1.744.357 (= 329 kodu) — yirmi altıncı düzen

9 Aralık. Dal `claude/recete-arama-listeleri` (#417), main `22253a2` ile birleştirildi (#416 kullanıcı onayıyla main'de: baş `140e197`).
Yayın yok: `surum.json` **317**, #417 main'e birleştirilmedi, canlı SQL yok.

## Numara

342 bu dalda main'den (317) derlenip commit'lenmişti ve 329'u içermiyordu. `yap.sh` commit'li HTML'in kaynağı değişmişse üstüne yazmayı
reddeder; 167'nin kuralı "commit'li olduğundan üstüne yazılmaz, yeni numara alınır". Bu yüzden 342 aynı numarayla yeniden derlenmedi:
**342 terk, 343–355 terk, aday 356, geri dönüş 357** (ambalaj 358 / 359, derin 360–369). Ayrıntı: `stok-v2/guvenlik/167-YAYIN-SIRASI.md`
yirmi altıncı düzen; `test/birim-surum-sirasi.js` 82 denetim, 20481 zincir adımı, 0 kaldı.

## HTML'ler

| Dosya | sha256 | Kod |
|---|---|---|
| `atolye-erp-v1.744.356.html` | `2d52d166ed0c4a69df19a8d44c49ad99aec20c68dde2af6926ea463551e1b390` | 329 kart birleştirme + aramalı listeler (birleşik kaynak) |
| `atolye-erp-v1.744.357.html` | `ce9c9406570f448f2f21611e57defaf77dbaef46b5bf054051567e54e58d4917` | 329 kodu (main `22253a2` kaynağı + yalnız sürüm alanları) |
| `atolye-erp-v1.744.329.html` (karşılaştırma) | `48e65f45f8c97e368b54911f7746431c42c0eb0b44792c981c6f22d707ff3f75` | 329 |

İşlev adı sayıları (`grep -o`; satır sayısı parantez içinde):

| HTML | `receteBekleyenKartSatiriMi` (329) | `receteBekleyenKimligi` (329) | `AramaliAcilirListe` (aramalı liste) |
|---|---|---|---|
| 317 | 0 | 0 | 0 |
| 329 | 6 | 8 (6) | 0 |
| 342 (terk) | 0 | 0 | 7 |
| **356** | **6** | **8 (6)** | **7** |
| **357** | **6** | **8 (6)** | **0** |

357'nin 329'dan farkı (`fark-329-357.diff`) yalnız 5 yer: `<title>`, `SURUM`, `SURUM_NOTU`, `SURUM_GECMISI` başına 357 kaydı, hata
ekranındaki sürüm. Bu satırlar çıkarılınca iki dosyanın özeti aynı: `88b702cba027e5d9f858d8faa6214086943e37e7d583624f261850292478e95d`.

## 356 sınamaları

- `./yap.sh`: tüm denetimler temiz, ölü kod temiz, derleme OK.
- `tam-kosu-356.txt`: `./test/kosu.sh` rc=0 — bütün birim testleri tamam, 284 senaryonun 284'ü AYNI; `recete-bekleyen-birlesme`
  (329, aramalı listeyle "27162" yazıp seçiyor) ve `recete-aramali-liste` kendi altınlarıyla AYNI; `surum-sirasi` 0 kaldı.
- `birim-recete-kopyalama-356.txt`: 90 ✓, 0 ✗, TAMAM; bölüm 9 (bekleyen pozisyon kaynaktaki kartında, v1.744.329) 20 ✓.

## 357 geri dönüş sınamaları

- **Yayın paketi kabulü** (`yayin-kabul.js` = 330 betiği, yalnız başlık; yerel PG `zincir_3369_g_s4` kopyası + 196, kapı 1.744.293):
  - `yayin-357.txt`: teslimi geri al + iş vermeyi iptal et tamam, yazmalar `x-atolye-surum=1.744.357`, sayfa hatası yok, canlı/deneme
    projesine istek yok. Sunucu: stok Σ 23 → 21 → 21, işçilik Σ 30 → 20 → 20.
  - `yayin-329.txt`: aynı adımlar 329 paketiyle; cihaz kimliği, sürüm ve sha dışında 357 çıktısıyla satır satır AYNI.
  - `yayin-357-kapi358.txt` (ters kapı 1.744.358): 357 `AT001` ile reddedildi ("en az 1.744.358 gerekiyor"), sunucu başlangıçla aynı
    (stok Σ 23, işçilik Σ 30), sayfa hatası yok.
- **Davranış** (357 kodu = 329 kaynağının test derlemesi):
  - `senaryo-bekleyen-birlesme-357kodu.txt`: altınla AYNI → kart birleştirme düzeltmesi 357'de KALIR.
  - `senaryo-aramali-liste-357kodu.txt`: 342 incelemesindeki 317 "önce" çıktısıyla AYNI (renk kutuları `select` + ayrı "ara…" kutuları,
    şablon / stok listelerinde arama yok) → aramalı listeler 357'de GERİ ALINIR; reçeteye yazılan satırlar 356 ile aynı.

## Kullanmadan önce (bu dal yapmaz)

- #417 main'e birleşmeden 356 / 357 HTML'leri sitede olmaz; `surum.json` 356'yı gösteremez. Her adım ayrı onay ister.
- 329 ayrıca etkinleştirilmek zorunda değil. 317'den doğrudan 356'ya geçilirse 357 geçerli geri dönüş (329 kodu, hiç canlı olmamış);
  317 koduna dönüş 330 DEĞİL, derin 361 (derlenmedi).
- Bulut `public.surum` 357'den yüksek olmamalı; sunucu paketi yok, eşik değişmez (5a 293).
