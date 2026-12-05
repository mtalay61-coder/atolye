# 168 — Proses Planlama ve tek işlem plan kaydı: kalan kapsam ve test planı (4 Aralık)

Durum: **AÇIK — yapılmadı, kapanmış sayılmaz.** #401 (Planlama bütünlüğü, 1.744.134; ilk derleme 132) bu iki işi İÇERMEZ. Bulgu 166 §7'de doğrulandı.
Bu belge yalnız kapsamı ve sınama planını sabitler; kod, sunucu paketi, main, `surum.json`, yayın YOK.

## 1. Proses Planlama kısmi işleri düşürüyor

**Bugün (274:13–21 `prosesAdimDurumu`):** adımda tek bir atama (`atamalar.length > 0`) varsa adım kuyruktan TAMAMEN çıkar.
Kesim'de 8 çiftin 3'ü verilmiş bir emrin kalan 5 çifti hiçbir prosesin "Bekleyen" listesinde görünmez; kapasite / bitiş tahmini
(`prosesPlanTakvimi`, `isYukuHesapla`) bu 5 çifti hiç saymaz.

**Kapsam (yapılacak):**
- Adım başına beden başına **verilmemiş adet** = hedef (önceki adımların hurdası düşülmüş) − teslim alınan sağlam/tamir/hurda − açık iş.
  Hesap 056 `uretimKalanIhtiyaci`'nın `adimBilgi` / `yeni` mantığının AYNISI olmalı (iki ayrı formül olmasın: ortak yardımcıya çıkarılır).
- Kuyrukta kalan adet ve "kısmi" işareti; açık işler (kime, kaç çift) ayrı satırda bilgi olarak.
- Tamire dönen çift (hedef prosese `tamir.hedefProses`) tamir işi açılana dek "tamir bekliyor" ayrı sayılır; normal kuyruk adedine eklenmez.
- `tamamlandiMi` işaretli ama teslim kaydı eksik adım: kuyrukta 0, "kesin değil — teslim kaydı yok" notu (056 ile aynı neden metni).
- Plan (`prosesPlani[proses]`) emir başına kalır; kısmi verilen işten sonra plan satırı kalan adetle sürer, kendiliğinden SİLİNMEZ.
- Yük / süre kalan adetten hesaplanır (bugün emrin tüm adedi).

**Test planı:**
| # | Kurgu | Beklenen |
|---|---|---|
| P1 | 8 çift emir, Kesim'de 3 çift verilmiş (açık) | Kesim bekleyen 5, açık iş 3 ayrı; yük 5 çiftten |
| P2 | Kesim'de 3 çift teslim alınmış, 5 verilmemiş | Kesim bekleyen 5; Saya hazır değil (önceki adım bitmedi) ama 3 çift için "kısmen hazır" bilgisi |
| P3 | Kesim'de 1 hurda | Saya hedefi 7; Saya bekleyen 7 |
| P4 | Saya'dan Kesim'e 1 tamir dönüşü, tamir işi yok | Kesim'de "tamir bekliyor 1", bekleyen adede eklenmez |
| P5 | Adım tamamlandı işaretli, teslim kaydı 8'in 5'i | bekleyen 0 + "kesin değil" nedeni |
| P6 | Akışı kurulmamış emir | hiçbir proses kuyruğunda yok + "akış kurulmamış" notu (bugünkü davranış ölçülür, değişirse karar) |
| P7 | Planlı emirde kısmi iş verilir | plan satırı kalır, kalan adetle süre yeniden hesaplanır |
| P8 | Eşitlik | her kurguda Proses Planlama kalan adedi × reçete = 056 `yeniIs` (aynı yardımcı) |
Birim: `test/birim-proses-kuyrugu.js` (yeni). Tarayıcı: `senaryo-proses-planlama` altını bilinçli güncellenir (kısmi satır) + yeni
`senaryo-proses-kismi`.

## 2. Plan kaydı tek işlem değil

**Bugün (078 `planlaUretim`):** üç AYRI yazma — `tabloYaz("uretim:siparisler")` (yeni emir), `tabloYaz("stokrez:data")` (hammadde
rezervasyonu), sipariş kalemlerinin bölünmesi / `planlama.referansNo` (sipariş yazması). Biri düşerse: emir var ama kalem planlı
görünmüyor (ikinci planlamada ÇİFT emir), ya da kalem planlı ama rezervasyon yok. Yazma katmanı düşen yazmayı geri alır ve bekleyen
kayıt defterine yazar (v1.556) — bu korumalar kalır; ama üçü arasında bütünlük yok.

**Kapsam (yapılacak; sunucu paketi gerekir, ayrı onay):**
- Sunucu işlevi `uretim_planla(p_siparis_id, p_girdiler jsonb, p_beklenen_surumler jsonb)` — tek işlemde: sipariş kaleminin kalanını
  ve sürümünü kilitleyip doğrular, emir numarasını sunucuda verir (en büyük numara + silinenler, 078 kuralı), emri yazar, kalemi böler
  ve bağlar, rezervasyon defterine yazar. Hata = hiçbir şey yazılmaz, açıklayıcı ret kodu.
- Yeniden deneme güvenliği: istemci üretilen `istek_id`; aynı istek ikinci kez gelirse ilk sonuç döner (çift emir olmaz).
- İstemci: üç `tabloYaz` yerine tek çağrı; dönen kayıtlar yerel duruma işlenir. Sunucu paketi kurulu değilse bugünkü yol AÇIK
  NEDENLE sürer mü yoksa durur mu — kullanıcı kararı (öneri: durur, "sunucu paketi kurulu değil").
- Reçete onay ve renk kapıları (v1.634.0, v1.744.94) sunucuda da denetlenir (istemci kapısı kalır).
- Rezervasyon miktarı 056 ortak çekirdeğin "defter" kuralıyla tutarlı (kalan ihtiyaçla sınırlı); kesin olmayan satırdan otomatik
  rezervasyon YOK (1.744.132 / 134 kuralı sunucuda da; elle rezervasyonsuz alım onaylı ve ihtiyacı kapatmaz).

**Test planı (yerel PG + istemci):**
| # | Kurgu | Beklenen |
|---|---|---|
| T1 | Olağan plan | emir + kalem bağı + rezervasyon aynı işlemde; üçü de var |
| T2 | Rezervasyon adımında hata (zorla) | hiçbiri yazılmaz; sipariş kalemi planlanmamış kalır |
| T3 | Aynı istek iki kez (yanıt kaybı) | tek emir; ikinci çağrı ilk sonucu döner |
| T4 | İki cihaz aynı kalemi aynı anda planlar | biri başarır, öteki sürüm çakışmasıyla açık ret; çift emir yok |
| T5 | Kalem bu arada kısmen sevk edildi | kalan yeniden hesaplanır; fazlası planlanmaz |
| T6 | Reçetesi onaysız model | sunucu reddeder, hiçbir şey yazılmaz |
| T7 | Kısmi planlama (kalem bölünür) | planlanan parça + kalan parça ayrı kayıt; toplam değişmez |
| T8 | İptal / geri alma | emir silinince kalem planı ve rezervasyon birlikte geri döner (ayrı işlev, aynı tek işlem kuralı) |
| T9 | Eski istemci + yeni sunucu, yeni istemci + eski sunucu | eski yol / açık ret — sessiz yarım kayıt yok |
| T10 | Çevrimdışı | kilit (v1.557) — plan girilmez |

## 3. Sıra ve bağımlılık

1. #400 → #401 yayın sırası (167). 2. Bölüm 1 (yalnız istemci, sunucusuz) ayrı dal, 167 tablosuna yeni numara. 3. Bölüm 2 sunucu paketi
   + istemci, ayrı dal, kurulum ve geri dönüş planıyla. 4. Ambalaj dalı, Planlama çekirdeğine (056) bağlandıktan sonra.
Hiçbiri tamamlanmadan "Planlama bütünlüğü kapandı" denmez.

## 4. Küçük açık (5 Aralık, #401 dördüncü tur)

`src/236-depo-okut.jsx` (derlenmiş `React.createElement` hâlinde) 233'ün Mamul Deposu tablosunu okuyor; 1.744.136'da eklenen
"Belirsiz koli" satırını göstermiyor (serbest sayı doğru, belirsiz ayrı yazmıyor). Dokunulursa CLAUDE.md gereği JSX'e çevrilir.
