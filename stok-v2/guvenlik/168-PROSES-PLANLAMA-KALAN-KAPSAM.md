# 168 — Proses Planlama ve tek işlem plan kaydı: kalan kapsam ve test planı (4 Aralık)

Durum (6 Aralık): **İKİSİ DE YEREL DALDA YAPILDI — kurulmadı, yayınlanmadı.** Bölüm 1 → `claude/proses-planlama` (1.744.193 / geri dönüş
194); bölüm 2 → `claude/plan-kaydi-tek-islem` (sunucu 174 + istemci 1.744.195 / geri dönüş 196). Sonuçlar §5. Main, `surum.json`, canlı
kurulum, etkinleştirme YOK. (4 Aralık ilk hâli: "AÇIK — yapılmadı"; #401 bu iki işi içermez, bulgu 166 §7.)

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

## 5. Bölüm 2 yapıldı — tek işlemli plan kaydı (6 Aralık, 174 + 1.744.195; yerel)

**Sunucu `stok-v2/guvenlik/174-plan-kaydi-uygula.sql`** (geri al: `174-plan-kaydi-geri-al.sql`). Önkoşul denetimi (alt_yaz,
fis_kalem_kilitle, fis_alt_karsilanansiz, uretim_sil, stk_yetki yoksa hiçbir şey değiştirmeden durur). İki işlev, tek işlem:
- `uretim_planla(p)`: istek kimliği zorunlu (yoksa 22023 — yoklama); aynı istek ikinci kez gelirse ilk sonuç döner (`pln_istek`, çift emir
  yok). Kilit sırası #400 fiş deseni: istek → sipariş (danışma kilidi + satır) → kalemler kimlik sırasıyla → yazmalar. Kalemin ekrandaki
  önceki hâli (miktar, karşılanan, bağ) kilit altında karşılaştırılır; farklıysa KR131 (başka cihaz). Yük denetimi (KR132): emir adedi =
  Σ (planlanan − önceki karşılanan), miktar korunumu, bağ yalnız bu yükün emrine, yeni kimlik veritabanında yok. Emir numarası sunucuda
  (`uretim_no_ver` kilidi altında en büyük + silinen arşivi + çöp, yer tutucu sırasıyla). Emir + kalem bağı / bölme + rezervasyon aynı
  işlemde; biri reddedilirse hiçbiri yazılmaz. Yetki: uretim ve siparis için ayrı ayrı "kaydetme".
- `uretim_plan_geri_al(p)`: emri `uretim_sil` ile siler, bağı temizler, bölünen kalemi birleştirir, rezervasyonu siler — tek işlem;
  ekranda görünmeyen bağlı kalem varsa KR131; `uretim_sil` reddederse (ör. fişsiz eski cari hareketi) bağ ve rezervasyon yerinde kalır.
  Üretim sunucuda zaten yoksa numarayla bağ / rezervasyon temizliği. Yetki: uretim "silme" + siparis "kaydetme".

**İstemci 1.744.195:** bulut açıkken planlama (078 `uretimPlaniSunucuyaKaydet`) ve plan geri alma (076 hareketli + hareketsiz dal) YALNIZ
bu yoldan; numara yer tutucuyla (`«URTn»`) gider, yanıttaki numarayla doldurulur. Yanıt gelmeden yerel durum değişmez (düşen yazma için geri
alma / bekleyen kayıt gerekmez). Paket yoksa (PGRST202) "174 kurulu değil … hiçbir şey yazılmadı", ağ düşerse "sonuç BİLİNMİYOR … çift emir
oluşmaz", ret (KR…) "… Hiçbir kayıt değişmedi". Eski üç ayrı yazmaya **dönülmez**. Kalem farkı yalnız dokunulan kalemleri taşır (sıra
kayması gitmez); yanıt güncel listeye uygulanır, bekleme sırasında başka kaleme gelen değişiklik ezilmez. Bulut kapalı (yerel) kip eski
hesabın aynısı (`uretimPlaniKur`, numara en büyük + 1).

**Sınamalar:**
| Katman | Dosya | Sonuç |
|---|---|---|
| Sunucu (gerçek PG, istemci rolü) | `test/inceleme/plan-kaydi-sina.js` P1–P11, G1–G6, I1–I10 | 62/62 (`sonuc-plan-kaydi-sina.txt`) |
| İnceleme öncesi 174 ile aynı takım | `TABAN=pk174eski` | 14 kırmızı — I1, I2, I2b, I4, I5, I10 ve onların değişiklik-yok denetimleri (`sonuc-plan-kaydi-sina-ESKI-174.txt`) |
| Bozma: kalem + sipariş kilidi kalkar | `BOZMA=kilit` | 3 kırmızı: P4 iki cihazda çift emir; G5 silinen kalem yeniden doğar |
| Bozma: önceki hâl denetimi kalkar | `BOZMA=once` | 7 kırmızı (P2, P3, P4, P6–P8, G5) |
| Ekran + gerçek PG | `test/inceleme/plan-kaydi-ekran.js` E1–E7 | hepsi beklendiği gibi (`sonuc-plan-kaydi-ekran-1.744.195.txt`) |
| İstemci yardımcıları | `test/birim-plan-kaydi.js` (kosu.sh) | temiz |

Ekran senaryoları: E1 olağan (tek emir, iki kalem bağlı, yeniden açılışta aynı); E2 yanıt kaybı (sunucu işledi, yanıt kayboldu → aynı istek
kimliğiyle yeniden deneme → `zatenVar`, tek emir); E3 kesinti (istek hiç ulaşmadı: emir yok, bağ yok, açık ileti; ağ gelince tek emir);
E4 kesinti + kapanış (sunucu işledi, yanıt asılı, tarayıcı kapandı → yeniden açılışta emir ve bağ sunucudan geliyor, satır yeniden
planlanamıyor); E5 iki cihaz aynı anda (bir emir, öteki KR131 iletisini görüyor, yerelde emir yok); E6 paket yok (tek istek
`rpc/uretim_planla` 404, başka hiçbir yazma isteği yok, emir yok); E7 plan geri alma yanıt kaybıyla (tek kez işlendi, bağ boşaldı; yeniden
planlamada numara 10002 — geri alınan 10001 yeniden verilmedi).

Ağsız tarayıcı senaryoları (`test/ortak.js`) için düzenek, `fis_kes`'te olduğu gibi paketin KABUL yanıtını taklit eder (numara noTaban + 1…);
sunucu kuralları yalnız gerçek PG'de sınanır. `senaryo-sapma-silinen-uretim` kendi "her yazmaya `[]`" rotasında plan paketini düzeneğe
bırakır (istemci `[]`'ı geçersiz sonuç sayıp silmeyi durduruyordu — doğru davranış). Altın dosyası değişmedi.

**Kapsam dışı kalan / açık (bilerek):**
- T6 reçete onay ve renk kapıları sunucuda denetlenmiyor; istemci kapısı (078) yerinde. Eski / kurcalanmış istemci onaysız reçeteyle
  plan açabilir (bugünkü durumla aynı).
- Rezervasyon miktarının kalan ihtiyaçla sınırı sunucuda yeniden hesaplanmıyor; sunucu yalnız rezervasyonun bu siparişe ve bu emre ait
  olduğunu denetler. Miktar istemcinin ortak çekirdeğinden (056) gelir.
- Ekran sınamasında reçetesiz ürün kullanıldı (rezervasyon 0); rezervasyonun birlikte yazılması / birlikte geri alınması ve son adım
  hatasında hiçbirinin yazılmaması sunucu sınamasında (P1, P5, G1) ölçüldü.
- Kısmi planlama (kalem bölme) ve kısmi planın geri alınması sunucu sınamasında (P1, G1) ve birimde; ekranda tam satır planlandı.

**Kurulum / geri dönüş sırası (önerilen; hepsi ayrı onay):** 174 SQL önce kurulabilir (eski istemciler etkilenmez: tablolara yazmaya devam
ederler). Sonra `surum.json` → 195. Geri dönüş: önce `surum.json` → **196** (193 kodu, eski parçalı yol) ve bütün cihazların geçmesi; SONRA
`174-plan-kaydi-geri-al.sql`. Ters sırada (195 açıkken 174 kaldırılırsa) 195 planlamayı ve plan geri almayı açık iletiyle durdurur — veri
bozulmaz, yalnız iş durur.
Geçiş süresi: 195'e geçmemiş cihazlar (186 / 188 / 193) eski parçalı yolla yazar; 174 onları kilitlemez. Eşzamanlı planlama koruması
(KR131, tek emir) yalnız iki 195 cihazı arasında tam; 195 eski cihazın yazdığı bağı önceki hâl denetiminde görür ve reddeder, ama eski
cihaz 195'in yazdığını görmeden yazabilir (bugünkü durum). Bütün cihazlar 195'e geçtikten sonra kapanır.

### Bağımsız inceleme (6 Aralık) ve sonucu

Değişen alanlar (174, 076, 078-fis-kes, 078-planlama, testler) ayrı bir inceleyiciye yalnız kodla verildi. Bulgular ve durumları:

| # | Bulgu | Durum |
|---|---|---|
| 1 | `kalemOnce` aynı kalemi iki kez taşırsa denetim yalnız birini karşılaştırıyordu | DÜZELTİLDİ — KR132 (I1) |
| 2 | Eksi / sıfır miktarlı kalem satırı ve başka ürün / renkteki emre bağ kabul ediliyordu | DÜZELTİLDİ — KR132 (I2, I2b) |
| 3 | Bayat ekran koruması yalnız miktar / karşılanan / bağ; kalemin öteki alanları (not, fiyat) bayat kopyayla ezilebilir | AÇIK — bugünkü sipariş yazmasıyla aynı; olağan sipariş yazması sürüm koşullu |
| 4 | Geri almada kalem başka siparişe taşınabiliyor ya da başka üretime bağlanabiliyordu | DÜZELTİLDİ — kilit altında DB'deki sipariş / önceki bağ ile karşılaştırma + sipariş başına miktar korunumu, KR132 (I4) |
| 5 | Üretim kimliği yoksa ama aynı numaralı başka üretim varsa numarayla temizlik ona ait bağları silebilirdi | DÜZELTİLDİ — KR133 (I5) |
| 6 | Teslim geçmişli (iptal edilmiş hareketli) kalem birleştirmede `KR002` → üretim silinemiyor | AÇIK — iş durur, veri bozulmaz; açık iletiyle |
| 7 | Yanıttan sonra yeni emir / rezervasyonun sürümü bilinmiyordu: sonraki ilk değişiklik ekleme olarak gidip sahte çakışma verirdi | DÜZELTİLDİ — 078-planlama `kayitSurumunuYukle(…, 1)`; plan geri almada sürüm unutulur (078-fis-kes `fisKesTabandanSil`). Kod incelemesiyle doğrulandı; ekranda üretime sonradan yazan kısa yol olmadığı için ayrı ekran ölçümü YOK |
| 8 | Sunucu üretimi sildikten sonra hammadde / cari adımı düşerse ileti "Üretim SİLİNMEDİ" diyordu | DÜZELTİLDİ — 076: "sunucuda SİLİNDİ; … adımı kaydedilemedi, bekleyen kayıt olarak duruyor"; günlük de ayrı |
| 9 | `uretim_sil` ek kalem kilidi sırası farklı → nadir 40P01 | AÇIK — 030 atomikRpc 40P01'de yeniden dener |
| 10 | Aynı istek kimliği farklı yükle gelirse ilk sonuç dönüyordu; yetki denetimi okumadan sonraydı | DÜZELTİLDİ — `pln_istek.ozet` (yük özeti) farklıysa KR132 (I10); `stk_yetki` kilit ve okumadan önce |
| 11 | 502 / 503 / 504 "Hiçbir kayıt değişmedi" deniyordu; `noTaban` sınırsız | DÜZELTİLDİ — "sonuç BİLİNMİYOR" (birim); `noTaban` en çok 12 hane. AÇIK kalanlar: alış numarası çakışması, geri alma sırasında eşzamanlı rezervasyon ekleme, sunucunun döndürdüğü `karsilanan` istemcide kullanılmıyor |

Doğrulanamayanlar: satış dışı sipariş tiplerinde bağ (sınanmadı), `karsilanan` kayan nokta karşılaştırması (sınanmadı; 056 `stokYuvarla` ile aynı hassasiyet varsayıldı).
Açık maddelerin hiçbiri kayıt kaybı / çift emir üretmez: 3 bayat ekrandan kalem alanı ezme (bugünkü durum), 6 ve 9 işi durdurur.

