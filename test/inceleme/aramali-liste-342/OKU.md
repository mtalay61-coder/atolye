# Reçetede aramalı listeler — önce (317) / sonra (342)

9 Aralık. Dal `claude/recete-arama-listeleri` (main `1562adc`'den). Yayın yok, `surum.json` değişmedi.

> **DÜZELTME (yirmi altıncı düzen):** Bu belgenin ilk hâli birleşik aday için "342 yeniden derlenir (yayınlanmadığı için aynı
> numara)" diyordu. Bu proje kuralıyla çelişir: `yap.sh` commit'li bir HTML'in kaynağı değişmişse üstüne yazmayı reddeder ve 167'deki
> yerleşik uygulama "commit'li olduğundan üstüne yazılmaz, yeni numara alınır". 342 bu dalda commit'li olduğu için birleşik aday
> **1.744.356**, geri dönüşü **1.744.357 (= 329 kodu)**; 342 ve 343–355 terk. Ayrıntı ve sonuçlar en altta ("Birleşik aday 356 / 357").
> Aşağıdaki önce/sonra ölçümü 342 derlemesiyle yapıldı ve olduğu gibi kayıt için duruyor.

## Ne ölçüldü

`test/senaryo-recete-aramali-liste.js` aynı veriyle iki derlemeyi sürer; hangi arayüz varsa onu kullanır:

- **Önce**: 317 kaynağı (`git archive 1562adc src` → `birlestir.js` → `test/derle.js` → `paket-test.js`), `TEST_HTML` ile.
- **Sonra**: bu dalın 342 kodu.

| Adım | Önce (317) | Sonra (342) |
|---|---|---|
| Çizme › Deri: renk kutuları | `select,select,select` + 4 ayrı "ara…" kutusu | aramalı liste ×3, "ara…" kutusu 0 |
| "Hepsi →" "be" | select, "ara…" ile Bej, Beyaz | aramalı liste: Bej, Beyaz |
| Kahve Süet "k" | Kahve, Bej (seçili), Kırmızı, Krem | Kahve, Kırmızı, Krem (o anki seçim Bej "k" ile eşleşmediği için listede yok; 317'de seçili değer süzgeçte de kalıyordu) |
| Lacivert Süet "la" | Lacivert | Lacivert |
| Reçete şablonu "yaz" | arama yok: Standart bot (1), Yazlık astar (1) | Yazlık astar (1) |
| Başka stoktan reçete çek "bo" | arama yok: Babet, Bot, Çizme, Terlik | Bot (2 kalem) |

**Yazılan reçete satırları** (Çizme, Terlik, Sandalet; hammadde · proses · mamul renk / beden → renk / beden · miktar) ve ara eşleşme
durumları (`ilk`, `hepsidenSonra`, `son`) önce ve sonra **AYNI** (`fark-once-sonra.diff` yalnız arayüz türü ve süzülen seçenekleri
gösterir).

## Dosyalar

- `senaryo-once-317.txt` — 317 derlemesiyle çıktı (maskeli).
- `senaryo-sonra-342.txt` — 342 çıktısı (= `test/altin-recete-aramali-liste.txt`).
- `fark-once-sonra.diff` — ikisinin farkı.
- `tam-kosu-342.txt` — tam koşu özeti (`./test/kosu.sh`, KOSU_IS=6): rc=0, bütün senaryolar AYNI (yeni `recete-aramali-liste` dahil).
  `recete-kopya-sira-cari` koşu listesinde yok; tek başına koşuldu: 317 derlemesi + 317'deki senaryo ile 342 + uyarlanmış senaryo çıktısı
  satır satır AYNI.
- `ekran-once-317/`, `ekran-sonra-342/` — liste açık ve yazı girilmişken (1 renk eşleştirme "k", 2 reçete şablonu "yaz", 3 başka
  stoktan "bo"); `EKRAN_DIZIN` ile aynı senaryodan alındı, çıktılar altınla / önce çıktısıyla aynı kaldı.

## 342, 329'un kart birleştirme düzeltmesini İÇERMEZ

Dal main'den (317, `1562adc`) açıldı; #416'nın (329) kodu yok. Derlenmiş dosyalarda denetim (işlev adı sayısı):

| HTML | `receteBekleyenKartSatiriMi` (329) | `receteBekleyenKimligi` (329) | `AramaliAcilirListe` (342) |
|---|---|---|---|
| 1.744.317 | 0 | 0 | 0 |
| 1.744.329 (#416) | 6 | 6 | 0 |
| **1.744.342 (bu dal)** | **0** | **0** | 7 |

342 HTML sha256 `ada9ab6579d5920e8c42003a8e8983001cd2a5622dd2f26e0ff2c304dd694258` — TERK (yayınlanmaz; yirmi altıncı düzen).
(Tablodaki sayılar satır sayısıdır; `receteBekleyenKimligi` 329'da 6 satırda 8 kez geçer.)

## İki PR'ın birleşme sırası ve sürüm tablosunun uzlaştırılması

Sıra (167 yirmi beşinci düzen; numaralar yirmi altıncı düzende 356 / 357 oldu): **önce #416 (329 / 330), sonra bu PR**. Tersi olmaz: 342 yayındayken 329 yayınlanırsa
329 < 342 olduğu için cihazlar 329'a kendiliğinden geçmez; 329 düzeltmesi yeni bir numarayla bu dalın üstüne alınmak zorunda kalır.

1. #416 kullanıcı onayıyla main'e birleşir (329 / 330 HTML'leri main'de; etkinleştirme ayrı onay).
2. Bu dal main'le birleştirilir (merge, geçmiş yeniden yazılmaz). Çakışmalar ve çözümü:
   - `src/015-sabitler.jsx`: ~~`SURUM` 342 kalır~~ → `SURUM` **356** (yirmi altıncı düzen); `SURUM_NOTU` başında 342 paragrafı, ardından 329 paragrafı; `SURUM_GECMISI` başında
     342, altında 329 kaydı.
   - `test/birim-surum-sirasi.js`, `stok-v2/guvenlik/167-YAYIN-SIRASI.md`: BU DALIN hâli alınır — yirmi beşinci düzen 329 / 330'u
     zaten içeriyor (8. sıra) ve yirmi dördüncü düzeni GEÇERSİZ olarak saklıyor. `birim-surum-sirasi` 0 kaldı olmalı.
   - `test/kosu.sh`: iki senaryo da kalır (`recete-bekleyen-birlesme` ve `recete-aramali-liste`).
   - `DEVAM-NOTU.md`: iki bölüm de kalır; "Son sürüm / Son iş" birleşik duruma göre yazılır.
   - `test/senaryo-recete-bekleyen-birlesme.js` (#416): "stok seçin" listesine <select> gibi değer yazıyor → `aramaliListeSec`'e
     çevrilir; altını DEĞİŞMEMELİ (değişirse neden not edilir).
   - `src/.satir-haritasi.json`: `yap.sh` yeniden üretir.
3. ~~342 yeniden derlenir (yayınlanmadığı için aynı numara; sha değişir)~~ — YANLIŞTI (commit'li HTML aynı numarayla yeniden
   derlenmez). Birleşik aday **356** derlenir ve **357 = 329 kodu** (main'deki 329 kaynağı + yalnız sürüm alanları) derlenir; 357'nin 329
   HTML'inden farkı yalnız sürüm satırları olmalı.
4. **Kabul — bunlar olmadan 356 yayına hazır sayılmaz:**
   - birleşik 356 HTML'inde üç işlev de var (`receteBekleyenKartSatiriMi`, `receteBekleyenKimligi`, `AramaliAcilirListe` > 0);
   - `birim-recete-kopyalama` (bölüm 9 dahil) TAMAM, `birim-surum-sirasi` 0 kaldı;
   - `recete-bekleyen-birlesme` ve `recete-aramali-liste` senaryoları kendi altınlarıyla AYNI; tam koşu temiz;
   - 357 için yerel PG yayın paketi kabulü (329 ile aynı sonuç) ve ters kapı denemesi.

#416 main'e birleşti (9 Aralık, kullanıcı onayıyla); 329'u ayrıca etkinleştirmek zorunlu değil (167 yirmi altıncı düzen).
