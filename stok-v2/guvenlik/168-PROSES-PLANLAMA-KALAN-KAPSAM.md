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
| Sunucu (gerçek PG, istemci rolü) | `test/inceleme/plan-kaydi-sina.js` P1–P11, G1–G6, I1–I10, B1–B4 | 74/74 (kapanış öncesi 62/62) (`sonuc-plan-kaydi-sina.txt`) |
| İnceleme öncesi 174 ile aynı takım | `TABAN=pk174eski` | 14 kırmızı — I1, I2, I2b, I4, I5, I10 ve onların değişiklik-yok denetimleri (`sonuc-plan-kaydi-sina-ESKI-174.txt`) |
| Bozma: kalem + sipariş kilidi kalkar | `BOZMA=kilit` | 3 kırmızı: P4 iki cihazda çift emir; G5 silinen kalem yeniden doğar |
| Bozma: önceki hâl denetimi kalkar | `BOZMA=once` | 10 kırmızı (P2, P3, P4, P6–P8, G5, B3, B4) |
| Ekran + gerçek PG | `test/inceleme/plan-kaydi-ekran.js` E1–E9 | hepsi beklendiği gibi (`sonuc-plan-kaydi-ekran-1.744.209.txt`) |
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

**Kurulum / geri dönüş sırası:** 6 Aralık kapanış ölçümüyle DÜZELTİLDİ — eski metin ("174 önce kurulabilir, eski istemciler etkilenmez") YANLIŞ;
güncel sıra ve güvenli geçiş planı §6'da.

### Bağımsız inceleme (6 Aralık) ve sonucu

Değişen alanlar (174, 076, 078-fis-kes, 078-planlama, testler) ayrı bir inceleyiciye yalnız kodla verildi. Bulgular ve durumları:

| # | Bulgu | Durum |
|---|---|---|
| 1 | `kalemOnce` aynı kalemi iki kez taşırsa denetim yalnız birini karşılaştırıyordu | DÜZELTİLDİ — KR132 (I1) |
| 2 | Eksi / sıfır miktarlı kalem satırı ve başka ürün / renkteki emre bağ kabul ediliyordu | DÜZELTİLDİ — KR132 (I2, I2b) |
| 3 | Bayat ekran koruması yalnız miktar / karşılanan / bağ; kalemin öteki alanları (not, fiyat) bayat kopyayla ezilebilir | DÜZELTİLDİ (6 Aralık, kapanış, §6) — 174 yalnız miktar + bağı yazar; bölünen kalem sunucudaki kaynağın güncel hâlinden kopyalanır (B1–B4, E9) |
| 4 | Geri almada kalem başka siparişe taşınabiliyor ya da başka üretime bağlanabiliyordu | DÜZELTİLDİ — kilit altında DB'deki sipariş / önceki bağ ile karşılaştırma + sipariş başına miktar korunumu, KR132 (I4) |
| 5 | Üretim kimliği yoksa ama aynı numaralı başka üretim varsa numarayla temizlik ona ait bağları silebilirdi | DÜZELTİLDİ — KR133 (I5) |
| 6 | Teslim geçmişli (iptal edilmiş hareketli) kalem birleştirmede `KR002` → üretim silinemiyor | AÇIK — iş durur, veri bozulmaz; açık iletiyle |
| 7 | Yanıttan sonra yeni emir / rezervasyonun sürümü bilinmiyordu: sonraki ilk değişiklik ekleme olarak gidip sahte çakışma verirdi | DÜZELTİLDİ — 078-planlama `kayitSurumunuYukle(…, 1)`; plan geri almada sürüm unutulur (078-fis-kes `fisKesTabandanSil`). Ekranda doğrulandı (6 Aralık, kapanış, §6 E8: kartta "İşi Ver" → sürüm 1→2, çakışma yok) |
| 8 | Sunucu üretimi sildikten sonra hammadde / cari adımı düşerse ileti "Üretim SİLİNMEDİ" diyordu | DÜZELTİLDİ — 076: "sunucuda SİLİNDİ; … adımı kaydedilemedi, bekleyen kayıt olarak duruyor"; günlük de ayrı |
| 9 | `uretim_sil` ek kalem kilidi sırası farklı → nadir 40P01 | AÇIK (kilit sırası) — 030 atomikRpc 40P01 / 40001'de en çok 2 kez, aynı istek kimliğiyle yeniden dener (§6, birim) |
| 10 | Aynı istek kimliği farklı yükle gelirse ilk sonuç dönüyordu; yetki denetimi okumadan sonraydı | DÜZELTİLDİ — `pln_istek.ozet` (yük özeti) farklıysa KR132 (I10); `stk_yetki` kilit ve okumadan önce |
| 11 | 502 / 503 / 504 "Hiçbir kayıt değişmedi" deniyordu; `noTaban` sınırsız | DÜZELTİLDİ — "sonuç BİLİNMİYOR" (birim); `noTaban` en çok 12 hane. AÇIK kalanlar: alış numarası çakışması, geri alma sırasında eşzamanlı rezervasyon ekleme, sunucunun döndürdüğü `karsilanan` istemcide kullanılmıyor |

Doğrulanamayanlar: satış dışı sipariş tiplerinde bağ (sınanmadı), `karsilanan` kayan nokta karşılaştırması (sınanmadı; 056 `stokYuvarla` ile aynı hassasiyet varsayıldı).
Açık maddelerin hiçbiri iki 197 cihazı arasında kayıt kaybı / çift emir üretmez: 6 ve 9 işi durdurur. ESKİ istemciyle karışık geçişte fazla üretim MÜMKÜN — §6.


## 6. Kapanış (6 Aralık, kapanış): bayat alan, ilk düzenleme, kilit tekrarı, eski istemci

> **Numara notu (6 Aralık, on ikinci düzen, 167):** bu bölümler ilk yazıldığında aday 1.744.197, geri dönüş 1.744.198, eski ağaç 1.744.193
> idi; derlemeler src değiştiği için yeniden numaralandı: aday **1.744.221**, geri dönüş **1.744.222** (= 1.744.219 kodu), eski parçalı yolun
> ağacı **1.744.219** (yayındaki 1.744.186 ile planlama yolu aynı). Aşağıdaki ölçümler yeni numaralarla yeniden koşuldu (§8.6).

Sürüm: aday **1.744.221** (bayat alan düzeltmesiyle; 195 derlemesinin yerine — 195 / 196 TERK), geri dönüş **1.744.222** (219 kodu).

**6.1 Bayat ekran not / fiyat ezmesi — DÜZELTİLDİ.** Önce: 174 kalem satırını ekranın TAM kopyasıyla `alt_yaz`'a veriyordu; kilit altındaki
denetim yalnız miktar / karşılanan / bağ'a bakıyordu. Gerçek PG'de iki cihaz: B kalemin fiyatını 99 USD, adını ve notunu değiştirdi; bayat A
planladı → B'nin değerleri A'nın eski kopyasıyla ezildi (`sonuc-plan-kaydi-sina-ONCE-bayat.txt`, 70/4 — B1/B2 kırmızı).
Sonra: `uretim_planla` var olan kalem için YALNIZ `{id, siparis_id, miktar, planlama}` yazar (alt_yaz yalnız verilen anahtarları günceller);
kısmi planlamada bölünen yeni kalem, istemcinin bildirdiği kaynağın (`kalemKaynak: {yeniId: kaynakId}`) SUNUCUDAKİ güncel satırından
kopyalanır (kaynak bu planın kalemi değilse / bildirilmemişse KR132). `uretim_plan_geri_al` da yalnız miktar + bağı yazar. Miktar / bağ
başka cihazda değişmişse eskisi gibi KR131 açık ret, hiçbir şey yazılmaz (B3). İstemci (078-fis-kes `fisKesKalemTabaniKur`,
`planKalemleriUygula`) yanıtı uygularken de güncel kalemin yalnız miktar + planlamasını değiştirir. Sınama `plan-kaydi-sina.js` 74/74
(B1 fiyat / para birimi / ad / not korunur, B2 bölünen kalem güncel kaynağı alır + geri almada korunur, B3 KR131, B4 kaynak yok / yanlış
KR132); ekran E9 (bayat ekrandan planlama: B'nin 99 USD + notu sunucuda kaldı, kalem yazma isteği yok).

**6.2 Planlamadan sonra ilk düzenleme — DOĞRULANDI (ekran E8).** Planlanan emrin kartında olağan "İşi Ver": yazmalar
`PATCH uretim?id=eq.…&surum=eq.1` + `rpc/alt_yaz`; sürüm çakışması iletisi yok, sunucuda sürüm 1→2, atama "Üretim / usta / verildi / 5",
bekleyen ve inceleme defterleri boş.

**6.3 Nadir kilit çakışmasında yeniden deneme — DOĞRULANDI (birim, `test/birim-plan-kilit-tekrar.js`, kosu.sh).** 030 `atomikRpc`
40P01 / 40001'de en çok 2 yeniden deneme (toplam 3 istek, 40 / 80 ms); her istek AYNI gövde (aynı istek kimliği → sunucu ikinci kez
işlese de `pln_istek` ilk sonucu döner). Sürekli çakışma: 3 istek sonra "yapılmadı … Hiçbir kayıt değişmedi". KR131 yeniden denenmez
(1 istek). Ağ yeniden denemesi (700 / 1500 / 3000 ms) ile iç içe en kötü durum 12 istek, hepsi aynı gövde; yalnız ağ düşerse 4 istek ve
"sonuç BİLİNMİYOR".

**6.4 Eski istemci (1.744.219 parçalı yol) + 174 — KORUMA AŞILABİLİYORDU (korumasız 174; §7 ile kapatıldı).** Ölçüm `test/inceleme/plan-kaydi-eski-istemci.js` (aynı gerçek PG,
iki ekran: yeni = bu dal, eski = 219 ağacı; `sonuc-plan-kaydi-eski-istemci.txt`):
| # | Durum | Sonuç |
|---|---|---|
| O1 | Aynı anda | Eski önce yazdı (emir + bağ), yeni KR131 açık ret → tek emir |
| O2 | Yeni planladı, bayat eski aynı kalemi planladı | Eski aynı numarayı (10001) hesapladı: emri tekil indekse takıldı (409), bağ yine 10001'e yazıldı → tek emir; eski cihazda kalıcı "bekleyen yazma" |
| O3 | Eski planladı, bayat yeni | Yeni ekran tazelendi, satır kalmadı → tek emir |
| O4 | Başka cihaz emir sildi, sonra yeni + bayat eski | Yine numara çakıştı (409) → tek emir; eski cihazda bekleyen yazma |
| O5 | Bayat eskinin görmediği başka siparişin 10001 emri var; yeni 10002 açtı, sonra eski planladı | **FAZLA ÜRETİM:** eskinin emri 409'a takıldı ama ayrı istekteki kalem bağı (`alt_yaz`) yeninin 10002 bağını başka siparişin 10001 emrine çevirdi; 10002 (5 adet) bağsız kaldı. Yeni cihaz yerelde hâlâ 10002 bağlı görüyor |

Neden: eski istemci kilit almaz, önceki hâli denetlemez; emri ve kalem bağını AYRI isteklerle yazar ve emir reddedilse de bağı yazar.
`uretim_planlama_koru` yalnız bağın SİLİNMESİNİ engeller, bir emirden başka bir emre çevrilmesini değil. O1–O4'te çift emir çıkmaması
iki istemcinin rastlantıyla aynı numarayı hesaplamasındandır, koruma değildir. Bu yüzden önceki "174 önce kurulabilir, eski istemciler
etkilenmez" ifadesi YANLIŞ: 174 eski istemcinin yazma biçimini değiştirmez, ama yeni istemcinin koruması eski istemcinin yazmasına karşı
geçerli değildir.

**6.5 Güvenli geçiş planı (hepsi ayrı onay; 174 ve yayın bu işte YAPILMADI):**
1. **Pencere:** 174 kurulumu ve `surum.json` → 221 AYNI kısa bakım penceresinde. Pencere başından bütün cihazlar 221'e geçtiği doğrulanana
   kadar hiçbir cihazda Tedarik Planlama / "Üretime gönder" ve üretim silme yapılmaz (kullanıcıya önceden duyuru).
2. **Sıra:** önce 174 (221 paketsiz sunucuda planlamayı açık iletiyle durdurur, eski yola dönmez), hemen ardından `surum.json` → 221.
3. **Cihazların geçişi:** uygulama açılışta ve 10 dk'dan uzun arka plandan dönüşte kendiliğinden geçer; açık sekmede yalnız şerit çıkar →
   her cihazda sayfa yenilenir (kurulu uygulamalar dahil).
4. **Doğrulama (salt okur):** `gunluk` her kayda cihaz kimliği ve sürüm yazar. Pencereden sonra işlem yapan her cihazın son kaydı 221 olmalı:
   `select ayrinti->>'cihaz' cihaz, max(zaman) son, array_agg(distinct ayrinti->>'surum') surumler from public.gunluk where zaman > now() - interval '1 day' group by 1 order by 2 desc;`
   — son kaydı 221'den eski olan cihaz yenilenmeden planlamaya açılmaz. (Kayıt yazmamış cihaz görünmez: o cihazlar elle kontrol edilir.)
5. **Geçiş sonrası denetim (salt okur):** bağsız emir — hiçbir kalemin `planlama.referansNo`'su göstermeyen, sipariş kaynaklı (`rezervasyon_siparis_id` dolu)
   üretim: `select u.siparis_no, u.adet from public.uretim u where u.rezervasyon_siparis_id is not null and not exists (select 1 from public.siparis_kalemleri k where k.planlama->>'referansNo' = u.siparis_no);`
   Çıkan satır otomatik düzeltilmez; kullanıcıya listelenir.
6. **Geri dönüş:** 222 (219 kodu) da parçalı yolla yazar; 221 ↔ 222 karışık dönem aynı riski taşır. Önce yine planlama durdurulur, `surum.json` → 222,
   bütün cihazların geçtiği (4. adımdaki sorgu, 222) doğrulanır, SONRA `174-plan-kaydi-geri-al.sql`. Ters sırada (221 açıkken 174 kaldırılırsa)
   221 planlamayı açık iletiyle durdurur — veri bozulmaz, iş durur.
7. **YAPILDI → §7 (kapanış 3).** Önceki not: eski yolu sunucuda kapatmak için kalem bağının bir emirden başka emre `alt_yaz` ile çevrilmesini reddeden
   tetikleyici (yalnız `uretim_planla` içinden izin) eski istemcinin bu yazmasını açık hataya çevirir; kurulursa 219 / 222 ile planlama durur.

**6.6 Tam koşu:** commit `36140af` (221 kodu), `KOSU_IS=6 ./kosu.sh` → birim testleri temiz, 280/280 senaryo AYNI (`test/inceleme/sonuc-tam-kosu-1.744.221.txt`).

## 7. Plan bağı sunucu koruması (6 Aralık, kapanış 3) — YEREL, 174 içinde; KURULMADI

Kullanıcı: "Eski istemcinin O5'te yaptığı bağ bozmayı engelleyen sunucu korumasını yerelde hazırla. Yalnız emirden emre geçişi değil;
bağın silinmesini, planlı kalemin yeniden planlanmasını ve eski yoldan ayrı emir açılmasını da değerlendir. Meşru plan geri alma işlemi
çalışmaya devam etsin. Amaç: eski istemci yeni planı bozamamalı veya fazla üretim oluşturamamalı; güvenli olmayan yazma açık hatayla
durmalı. Bakım penceresi ek önlem olarak kalsın."

**7.1 Tasarım.** Koruma 174'ün sonunda, aynı paketle kurulur / geri alınır (`174-plan-kaydi-geri-al.sql` önce tetikleyicileri kaldırır).
`uretim_planla` ve `uretim_plan_geri_al` kilitlerden hemen sonra işlem yerel bayrak koyar (`set_config('pln.plan_islem','1', true)`); istemci
PostgREST'ten bunu ayarlayamaz (set_config açık değil, her istek ayrı işlem). Üç BEFORE tetikleyicisi bayrak yokken (ve oturumlu istemci
isteğinde — `auth.jwt()` boşsa SQL Editor / yönetici serbest) karar verir:

| Kod | Tablo / olay | Ne durur |
|---|---|---|
| KR135 | siparis_kalemleri UPDATE / yeni satır INSERT | Bağı olmayan kaleme Üretim bağı yazmak = eski yoldan planlama (kısmi planlamada bölünen parça dahil); plan geri alındıktan sonra eski yoldan yeniden planlama |
| KR136 | siparis_kalemleri UPDATE | Üretim bağlı kalemin bağını başka dolu referansa çevirmek (başka emir ya da Satınalma) — **O5'teki bozma** |
| KR012 | siparis_kalemleri UPDATE (mevcut `uretim_planlama_koru`, dokunulmadı) | Emir dururken bağı boşaltmak |
| KR137 | siparis_kalemleri DELETE | Bağlı emir hâlâ BU siparişe bağlıyken (rezervasyon_siparis_id = kalemin siparişi) planlı kalemi silmek |
| KR138 | uretim INSERT / UPDATE OF rezervasyon_siparis_id | Siparişe bağlı emri planlama dışından açmak, var olan emri siparişe bağlamak / başka siparişe çevirmek. İstisna: hurda telafisi (`hurda_telafisi_mi`) |
| KR139 | stok_rezervasyonlari INSERT / UPDATE OF uretim_no, siparis_id | Üretim numaralı rezervasyonu planlama dışından eklemek ya da emrini / siparişini değiştirmek |

Upsert (`insert … on conflict (id) do update`, PostgREST ve alt_yaz): BEFORE INSERT yalnız gönderilen sütunları görür; kimlik zaten varsa
INSERT denetimi atlanır, karar BEFORE UPDATE'te gerçek eski satırla verilir (teslim / proses yazmaları takılmaz).

**İleti biçimi (ölçümle karar).** İlk sürüm iletide `(kalem <id>:` yazıyordu. Eski istemci (030 `kuralReddiOku`) bu biçimi görünce
reddedilen satırı "inceleme"ye alıp AYNI tablonun kalan satırlarını hemen yeniden gönderiyor (O1'de ikinci `alt_yaz` 200 döndü). Kısmi
planlamada bu, bölünen bağsız kalan parçayı tek başına yazıp sipariş miktarını şişirebilirdi. İletiler bu biçimden çıkarıldı: kalem
kimliği yine yazıyor (`— kalem kl-…`) ama satır ayrılmıyor; bütün tablo yazması "inceleme gerekiyor (kendiliğinden denenmez)" olur.

**7.2 Eski istemcinin (≤ 1.744.219 ve geri dönüş 1.744.222) DURDUĞU işlemler** (174 kuruluyken; hepsi açık KR iletisiyle, sunucuda hiçbir şey yazılmaz):
1. Tedarik Planlama / "Üretime gönder" ile üretim planlama — tam ya da kısmi (POST uretim KR138, kalem bağı KR135, rezervasyon KR139).
2. Bayat ekrandan aynı kalemi başka emre planlama / bağı başka emre veya Satınalma'ya çevirme (KR136).
3. Bayat sipariş düzenlemesiyle planlı kalemin bağını boşaltma (KR012) ya da planlı kalemi silme (KR137).
4. Siparişe bağlı ayrı emir açma, bağsız emri sonradan siparişe bağlama (KR138); emir rezervasyonu ekleme / başka emre çevirme (KR139).
5. Çöpten PLANLI (siparişe bağlı) emir geri yükleme ve yedekten geri yüklemede siparişe bağlı emir / emir rezervasyonu / Üretim bağlı kalem
   yeniden ekleme — **221'de de durur** (bilinçli: bağsız geri gelen emir aynı sipariş için ikinci üretim olur; ileti "Siparişten yeniden
   planlayın"; yönetici gerekirse SQL Editor'den yapar).

**Çalışmaya devam eden** (ölçüldü): 221 planla / geri al (E1–E9, sunucu M), eski istemcinin plan geri alması (rpc/uretim_sil → bağ boşaltma +
bölünen kalemi birleştirme → rezervasyon silme; sunucu M + ekran O7), sipariş düzenleme (bağ aynı), teslim / proses / İşi Ver upsert'leri,
rezervasyonun tüketileni, hurda telafisi, bağsız (stoğa) emir, sipariş iptali ve silme (fis_bag_coz ve eski sıra: önce emir bağı, sonra
sipariş), emri silinmiş geçersiz bağın temizliği, siparişe (emirsiz) rezervasyon.

**Eski ekranda görünen (O1–O7, 219 ekranı):** 219 başarı iletisini yazmadan ÖNCE gösterir ("10001 üretim siparişi oluşturuldu") — sunucu
düzeyinde değiştirilemez, 219 davranışı. Sunucu reddi ardından hata şeridine düşer: «Üretim — inceleme gerekiyor (kendiliğinden denenmez)
‖ Siparişler — inceleme gerekiyor (kendiliğinden denenmez) ‖ Buluta yazılamadı: siparisler»; bekleyen defterde KR iletisi. Eski cihazın
yerel görünümü sayfa yenilenene dek sunucuda olmayan emri gösterir; sunucu doğru kalır. Bu yüzden bakım penceresi (6.5) ek önlem olarak
kalır: eski cihazlar planlama yapmadan önce 221'e geçirilir.

**7.3 Ekran ölçümü** (`plan-kaydi-eski-istemci.js`, aynı gerçek PG, yeni = 221, eski = 219 ağacı; `sonuc-plan-kaydi-eski-istemci.txt`):
| # | Durum | Eski istemcinin istekleri | Sunucu son hâli |
|---|---|---|---|
| O1 | Aynı anda | POST uretim KR138 · alt_yaz KR135 (tek istek; kalan satır yeniden gönderilmedi) | Yeninin emri 10001, bağ doğru — tek emir |
| O2 | Yeni planladı, bayat eski | POST uretim KR138 · alt_yaz 200 (bağ zaten AYNI 10001 — değişiklik yok) | Tek emir, bağ doğru |
| O3 | Eski planlamak ister (boş kalem), sonra yeni | POST uretim KR138 · alt_yaz KR135 | Eski hiçbir şey yazamadı; yeni planladı — tek emir |
| O4 | Başka cihaz emir sildi, yeni + bayat eski | POST uretim KR138 · alt_yaz 200 (bağ AYNI) | Tek emir 10002, bağ doğru |
| O5 | **Önceki bozma**: eskinin görmediği başka siparişin 10001'i; yeni 10002 açtı, eski 10001'e bağlamak ister | POST uretim KR138 · alt_yaz **KR136** | Kalemler 10002'de kaldı; fazla üretim YOK (10001 başka siparişin düzenek emri, hesap dışı) |
| O6 | Eski KISMİ planlama (40 → 2, 41 → 1/3) | POST uretim KR138 · alt_yaz KR135 | Hiçbir şey yazılmadı; bölünen kalan parça sunucuya gitmedi |
| O7 | Yeni planladı; eski emri Üretim'den siler (plan geri alma) | rpc/uretim_sil 200 · alt_yaz 200 · DELETE uretim 204 | Emir silindi, bağ boş — **meşru eski yol çalışıyor** |
Her senaryoda hüküm "fazla / çift üretim yok". Eski ekranda (O1–O6): başarı iletisi + şerit «Üretim — inceleme gerekiyor (kendiliğinden
denenmez) ‖ Siparişler — inceleme gerekiyor (kendiliğinden denenmez) ‖ Buluta yazılamadı: siparisler»; bekleyen defterde KR138 / KR135 /
KR136 iletisi. 221 regresyonu `plan-kaydi-ekran.js` E1–E9 (`sonuc-plan-kaydi-ekran-1.744.221.txt`): korumasız kayıtla aynı — E2 yanıt
kaybı tek emir, E5 iki cihaz tek emir + öteki KR131 (kazanan cihaz yarışa göre A ya da B), E7 plan geri alma (yanıt kaybıyla) tek kez,
E8 İşi Ver sürüm koşullu güncelleme takılmadı.

**7.4 Sunucu sınaması** `plan-kaydi-sina.js` (gerçek yetki: authenticated + JWT; eski yol REST / alt_yaz / uretim_sil taklidi):
123/123 (`sonuc-plan-kaydi-sina.txt`). K-O üç eski istek boş siparişte (KR138 / KR135 / KR139, hiçbir şey yazılmadı; doğrudan REST kalem
yazması zaten 42501), K-O5 (KR138, KR136, KR139 ×2, hedef emir varken de KR136, Satınalma'ya çevirme KR136, KR012, KR137), K3b (geri
almadan sonra eski yoldan yeniden planlama KR135; çöpten planlı emir KR138 "Siparişten yeniden planlayın"; 221 yeniden planlama çalışır),
M eski geri alma 3 adım, M sipariş düzenleme / teslim upsert'i / rezervasyon tüketileni / hurda telafisi / bağsız emir / geçersiz bağ
temizliği, K4 bağsız emri sonradan siparişe bağlama KR138, K5 rezervasyonu başka emre çevirme KR139, M sipariş silme (fis_bag_coz ve
eski sıra) ve iptal, A tek alt_yaz çağrısında bir satır reddi → hiçbiri, Y yönetici serbest. Bozma: `BOZMA=koruma` (üç tetikleyici
kalkar) 26 kırmızı; `kilit` 3, `once` 10 (koruma öncesiyle aynı). Geri al dosyası: tetikleyiciler ve işlevler kalkar, mevcut
`uretim_planlama_koru` kalır.

Hash (son hâl): `174-plan-kaydi-uygula.sql` sha256 `e7bd5c8f6882c12d779a373bd88ea695c0cd5a8afd0ad73842f8c65341aaa2b1`,
`174-plan-kaydi-geri-al.sql` `242bd6b7b51d7c6e27c78090a2e3e4a7a8fa2f58742c399c2f1cda42bf6c2d1a`. İstemci değişmedi: 221 / 222 HTML
hash'leri §6 ile aynı.

**7.5 221 / 222 karışık dönem ve geri dönüş.** 222 = 219 kodu (yalnız sürüm satırları farklı); eski istemci ölçümleri (ESKI = 219 ağacı)
222 için de geçerli.
- 174 kurulu, cihazların bir kısmı 221, bir kısmı 222: 222 cihazlarda planlama 7.2'deki iletilerle durur, 221 cihazların planı bozulmaz;
  222'nin plan geri alması çalışır. Fazla üretim oluşmaz (O1–O7).
- Geri dönüş (yalnız 221 görülen en yüksek numarayken 222; sonra derin 225 = 219 kodu): planlama durdurulur → `surum.json` 222 → bütün cihazların
  geçtiği doğrulanır (6.5/4) → `174-plan-kaydi-geri-al.sql`. Geri almadan önce 222 cihazlar planlayamaz (koruma); geri aldıktan sonra açık kalmış
  221 cihaz planlayamaz (E6: "174 kurulu değil", eski yola dönmez). İki aşamada da veri bozulmaz, yalnız iş durur.
- Geri al dosyası korumayı da kaldırır: ondan sonra eski parçalı yol yeniden planlayabilir (222'nin kendi riski, 6.4) — bu yüzden geri dönüş de
  bakım penceresinde.

**7.6 Bakım penceresi** (6.5) değişmeden geçerli, ek önlem. 6.5/7'deki "ileride" maddesi bu bölümle yapıldı (emirden emre geçişle sınırlı
değil, K1–K5).

## 8. Planlama sunucu doğrulamaları (6 Aralık, kapanış 4) — YEREL, 174 içinde; KURULMADI

Kullanıcı: "Reçete onayı, ürün/renk/beden uygunluğu ve rezervasyon miktarı sunucuda doğrulansın. İstemciden gelen hesap doğrudan doğru
kabul edilmesin. Eski/yeni iki cihaz, doğrudan REST isteği, yanıt kaybı ve geri dönüş birleşimlerini sına."

**8.1 Ne denetleniyor.** `uretim_planla`, KR132 (ürün / renk eşleşmesi) denetiminden hemen sonra ve İLK YAZMADAN ÖNCE
`pln_plan_dogrula(üretim, kalemler, önceki hâl, rezervasyonlar)` çağırır. Hepsi sunucudaki satırlardan; istemcinin gönderdiği miktar /
rezervasyon yalnız karşılaştırılır:

| Kod | Ne durur |
|---|---|
| KR140 | Ürün kartı Mamul değil, pasif ya da satın alınan (`ek.satinAlinan`). (Kartı hiç olmayan ürün KR132.) |
| KR141 | Emrin beden dağılımı ≠ bağlanan kalemlerin SUNUCUDAKİ kalan miktarı (miktar − karşılanan), bedeni sunucudaki kalemden |
| KR142 | Reçete boş; kullanılmaz olmayan satırda miktar ≤ 0; onaylanmamış geçmiş rengi (`renkGecmisten`); emrin rengine satır yok; onay yok / imza boş; onaydan sonra reçete değişmiş (sunucu damgası ≠ güncel özet) |
| KR143 | Rezervasyon çoklu kümesi (hammadde \| renk \| beden \| 6 hane miktar) ≠ `pln_rez_beklenen`; tüketilen ≠ 0 |

**8.2 Reçete onayı ve sunucu damgası.** İstemcinin onay imzası (055 `receteImzasi`, djb2) sunucuda yeniden üretilemez (istemci kod
yorumuna bağlı). Bunun yerine `zz_pln_recete_onay_damga` (urunler BEFORE INSERT / UPDATE OF ek, recete) YENİ onayda (imza değişti, ilk
onay ya da onay alanları değişti) `ek.receteOnay.sunucuOzet := pln_recete_ozet(reçete, ek)` yazar. Özet: kimlik / ekleme / ad / görünüm
alanları atılmış, boş değerler atılmış, sayılar `trim_scale` ile (0.50 = 0.5) satırların sıralı md5'i + `receteEkProsesler`. Ad "zz_":
BEFORE tetikleyicileri ad sırasıyla çalışır, `rct_recete_koru` reçeteyi tamamlayabilir; damga en son, kayda geçen reçeteden alınır.
Aynı imzayla geri yazmada eski damga korunur (bayat istemci damgasız onay gönderse de). Damgasız eski onay (174'ten önce) aynı imzayla
geri yazılırken istemcinin gönderdiği `sunucuOzet` ATILIR (önce: istemci kendi özetini yazıp değişmiş reçeteyi onaylı gösterebiliyordu —
D6, önce 185/186, sonra 186/186).
**Bilerek açık:** 174'ten önce verilmiş, damgası olmayan onay yalnız VARLIĞIYLA kabul edilir (sunucu o onayın hangi reçeteye verildiğini
bilemez). İstemci kapısı (imza ≠ güncel reçete → "onaysız") yerinde. İlk yeniden onayla damga oluşur. 175'te "onaylı / damgalı" sayısı.
Kapsam yalnız siparişten planlama; elle bağsız emir, hurda telafisi, numune yalnız istemci kapısında (değişmedi).

**8.3 Rezervasyon aynası.** `pln_rez_beklenen` istemcinin 078 `uretimPlaniKur` otomatik rezervasyonunun satır satır aynası: kullanılmaz
atlanır, kutusuz emirde değişken ambalaj atlanır, `rct_mamul_renk_uygun`, "Tüm Bedenler" = toplam adet / değilse `rct_teslim_bedeni`,
ambalaj tercihli etkin renk, anahtar ham metin (`undefined` dahil), miktar round(round(k,6)×round(adet,6),6). Eşitlik: `plan-rez-js-pg.js`
3000 rastgele reçete (2490 rezervasyonlu) gerçek istemci işleviyle → **fark 0**. Sınır: düğümde stokV2 kapalı → renk eşleşmesi adla;
canlıda renk kimliği yolunda istemci ile sunucu ayrışırsa sonuç KR143 (planlama durur, veri yazılmaz) — açık risk, 175 / ilk planlamada
gözlenecek.

**8.4 Sınamalar** (gerçek PG, authenticated + JWT):
- (kapanış 4 koşusu; güncel sonuçlar §8.6) `plan-kaydi-sina.js` **186/186** (önceki 123 madde + D0–D6 yeni 63 madde). Damga düzeltmesinin önce kanıtı: eski tetikleyiciyle 185/186, kalan tek madde "damgasız onaya istemcinin yazdığı sahte damga" (`sonuc-plan-kaydi-sina-ONCE-damga.txt`).
- Bozma (beklenen kırmızı): `BOZMA=dogrula` (doğrulama çağrısı kalkar) 42 kırmızı — D1–D5 hep geçersiz yükü yazıyor; `koruma` 26, `kilit` 3, `once` 9 (önceki gibi). Dosyalar `sonuc-plan-kaydi-sina-BOZMA-*.txt`.
- Ekran E1–E9 (yeni şablon, fikstürlü reçete): hepsi beklendiği gibi, ✗ yok (`sonuc-plan-kaydi-ekran-1.744.221.txt`).
- Eski istemci O1–O7 (219 ağacı, aynı PG): O1–O7 hepsi "fazla/çift üretim yok", ✗ yok (`sonuc-plan-kaydi-eski-istemci.txt`; yeni istemci fikstürlü onaylı reçeteyle planladı, doğrulamalardan geçti). Ekran ve eski istemci koşuları damga düzeltmesinden önceki şablonla; düzeltme yalnız damgasız onayın geri yazılmasını etkiler, bu koşularda o yol yok.
- Doğrudan REST: D6 (onay yolu), sina'nın eski yol taklitleri (POST uretim / alt_yaz / stok_rezervasyonlari) KR135–KR139 ile durur;
  `uretim_planla` doğrudan çağrısı (D0–D5) aynı doğrulamalardan geçer — istemci sürümünden bağımsız.

**8.5 Geri dönüş.** 222 (219 kodu) bu işlevleri çağırmaz; plan bağı koruması (§7) eski yolu zaten durdurur. `174-plan-kaydi-geri-al.sql`
doğrulama işlevlerini ve damga tetikleyicisini de kaldırır; `urunler.ek.receteOnay.sunucuOzet` alanı yerinde kalır (zararsız, istemci okumaz).

**8.6 Kapanış 5 — bağımsız inceleme #404 bulguları kapatıldı (6 Aralık; 174 içinde, KURULMADI).** Kullanıcı: "Eski istemci yeni emrin bağını
değiştiremesin, silemesin veya aynı miktara fazladan üretim açamasın. Meşru plan geri alma çalışmaya devam etsin. … İstemciden gelen hesap
doğrudan doğru kabul edilmesin." İnceleme, değişen 174 alanlarında üç açık ve üç küçük madde buldu; hepsi düzeltmesiz 174'te önce ölçüldü
(`sonuc-plan-kaydi-sina-ONCE-kapanis5.txt`, 21 kırmızı), sonra düzeltildi.

| # | Açık (önce, ölçüm) | Düzeltme | Sınama |
|---|---|---|---|
| 1 | `uretim_plan_geri_al` başka emrin kalemine dokunabiliyordu: yükte 10002'ye bağlı kl-yeni kalemOnce + kalemSil ile gönderilince silindi, 10002 bağsız kaldı (G1a geçti); aynı numarayla Satınalma'ya çevrildi (G1b geçti); bağsız miktar 10002'nin kalemine katıldı (G1d geçti). Boşaltmayı yalnız mevcut KR012 durduruyordu (G1c). | Bağ GRUBU kuralı: kalan dolu bağ sunucudakiyle tip DAHİL aynı; geri alınan üretim dışındaki her [tip, numara] grubunda sunucudaki toplam = yükte kalan toplam. Meşru istemci (075 `bekleyenKalemleriBirlestir`) aynı plana bağlı parçaları birleştirebildiği için kalem başına değil grup başına. | G1a–d KR132, kayıt değişmez; G1e meşru geri alma ve G1f aynı plana bağlı iki parçanın birleşmesi çalışır |
| 2 | İşlem bayrağı (`pln.plan_islem`) tekrar (zatenVar) denetiminden ÖNCE konuyor, işlem sonuna dek kalıyordu: aynı işlemde sonraki eski yol yazması korumayı atlıyordu (G2a–c geçti: bağ Satınalma'ya, zatenVar sonrası da; geri almadan sonra siparişe bağlı emir). | Bayrak tekrar dönüşünden sonra konur, başarılı dönüşten hemen önce silinir (iki işlevde). Hata olursa işlem zaten geri alınır. | G2a/b KR136, G2c KR138 |
| 3 | Sayı alanı metin olarak geçiyordu: tuketilen "1e3" denetimde 0 sayılıp tabloya 1000 yazıldı (G3a); metin miktar / adet / beden miktarı (G3b–d); emir hurda telafisi (sonradan KR138'i atlar), stoğa eklenmiş, tamamlanmış proses / atama ile açılabiliyordu (G3e–h); kalemsiz 0 adetli ikinci emir açılabiliyordu (G3i). | Emir adedi, beden miktarları, rezervasyon miktarı JSON SAYISI ve > 0; tuketilen yok / boş / 0; yeni emir hurda telafisi değil, stoğa eklenmemiş, prosesi başlamamış. Denetimler `case` içinde (metin sayıya çevrilmeye çalışılmaz). | G3a–i KR132 + kayıt değişmez; G3j tuketilen gönderilmeyen eski biçim çalışır |
| küçük | KR141 null ile "" bedeni ayrı anahtar; KR143 anahtarında '\|' çakışması; 0 adetli emir. | KR141 `coalesce(beden,'')`; KR143 anahtarı JSON dizisi; 0 adet madde 3'te. | regresyon (D1–D5) |
| belge | `pln_recete_ozet` varyant kümesini (renk\|beden) kapsamıyor, istemci imzası kapsıyor. | Değiştirilmedi: sunucu damgası reçete satırları + reçete ayarlarından; varyant eklenince istemci onayı "değişti" gösterir, sunucu göstermez → istemci yeniden onay ister, sunucu engellemez. Açık risk olarak raporda. | — |

D4 "tüketilmiş rezervasyon" maddesi artık KR143'ten önce yük denetiminde (KR132) duruyor; beklenti buna göre güncellendi.

Sonuçlar (gerçek PG, authenticated + JWT; şablon b17_156_r18 + bu 174 + fikstür):
- `plan-kaydi-sina.js` **210/210** (`sonuc-plan-kaydi-sina.txt`; 186 + G1–G3 24 madde). Önce: düzeltmesiz 174'te 189/210.
- Bozma (beklenen kırmızı): `dogrula` 40, `koruma` 29, `kilit` 3, `once` 9 (`sonuc-plan-kaydi-sina-BOZMA-*.txt`).
- Ekran E1–E9 (1.744.221): ✗ yok (`sonuc-plan-kaydi-ekran-1.744.221.txt`). Eski istemci O1–O7 (1.744.219 ağacı = geri dönüş 222 kodu,
  yayındaki 186 ile aynı planlama yolu): hepsi "fazla/çift üretim yok", ✗ yok (`sonuc-plan-kaydi-eski-istemci.txt`).
- `plan-rez-js-pg.js` 3000 reçete, FARK 0.
- Dosya özetleri: `174-plan-kaydi-uygula.sql` `25b2aef4066c1e6236b91346364a03ab7e625ecc43002c4bc246ba591bb41255`,
  `174-plan-kaydi-geri-al.sql` `e991bf5b92bf0edfa78cfde36b9e9e1a12b79a8008ee3e5ca8bd1dc836f0013b` (geri al değişmedi: yeni nesne yok).


**8.7 Kapanış 6 — ikinci bağımsız inceleme #404 (6 Aralık; 174 içinde, KURULMADI).** On üçüncü yayın düzeninde numaralar değişti
(167 "on üçüncü düzen"): aday **1.744.221** (eski 209), geri dönüş **1.744.222** (= 1.744.219 kodu; eski 210), eski parçalı yolun ağacı
**1.744.219** (#403 adayı; eski 207). Bu belgedeki önceki bölümler de yeni numaralara çevrildi; ölçümler yeni numaralarla yeniden koşuldu.
İnceleme değişen 174 alanlarında altı madde buldu; beşi kapatıldı, biri açık risk. Hepsi önce düzeltmesiz (kapanış 5) 174'te ölçüldü
(`sonuc-plan-kaydi-sina-ONCE-kapanis6.txt`: 219/237, 18 kırmızı — tam bu maddeler), sonra düzeltildi.

| # | Açık (önce, ölçüm) | Düzeltme | Sınama |
|---|---|---|---|
| 1 | `pln_bag_koru` yalnız `planlama` sütununa bakıyordu: eski istemci bağı AYNI bırakıp planlı kalemin miktarını (1 → 3), bedenini, ürününü, rengini değiştirebiliyordu; emir 1'lik kalırken sipariş 3 oldu ya da bölme (2 → 1 + bağsız 1'lik yeni kalem) sonradan yeniden planlanıp fazla üretim açabiliyordu (G4a–e geçti). | **KR144**: tetikleyici sütun listesiz (her UPDATE); bağ doluyken ve bu sipariş için emir dururken miktar / ürün / beden / sipariş değişirse durur. Renk değişikliği yalnız aynı işlemde `tanim_ad_gecmisi` kaydı varsa (tanim_renk_ad_degistir — ad değişikliği) serbest. | G4a–e KR144 + kayıt değişmez; meşru: fiyat (G4f), bağsız kalemin miktarı (G4g), eski istemcinin geri alması uretim_sil'den sonra (G4h), renk adı değişikliği planlı kalemde (G4i), ad değişikliğinden sonra bayat cihazın eski adla yazması (G4j) çalışır |
| 2 | Satınalma bağı tablo düzeyinde korumasız: bağsız kaleme Satınalma numarası yazmak (eski yol) durmuyor. | **Açık risk, düzeltilmedi.** Satınalma planı bu paketin (Üretim planı) kapsamı dışında; fazla ÜRETİM açmaz, yalnız satınalma görünümünü bozabilir. Raporda. | — |
| 3 | Geri almada korunum sipariş başına, başka plan grubu [tip, numara] idi: aynı siparişte 41 bedenin 2 çifti 40'a taşınıp toplam korunursa geçiyordu (G5b geçti). | Korunum anahtarı [sipariş, ürün, renk, beden] (sunucudaki kalemden); grup anahtarı [tip, numara, ürün, renk, beden]. | G5b KR132 + kayıt değişmez; meşru geri alma (41 + bölünen parça birleşir) çalışır |
| 4 | Yeni emir işaretleri metin karşılaştırmasıyla: adımda personel / tamamlanma tarihi dolu, aşama "Tamamlandı", ek alanında beden dışı anahtar geçiyordu (G6b-c/d/g/h geçti). | İşaretler JSON türüyle (`false` ya da null); aşama yok ya da "Planlandı"; ek yok ya da yalnız `beden`; adımda personel / tamamlanma tarihi boş, atama yok. | G6b-a..h KR132; gerçek istemci yükü (G6b-m) ve aşamasız eski biçim (G6b-n) çalışır |
| 5 | 7 ondalıklı sayı denetimde 6 haneye yuvarlanıp tabloya tam yazılıyordu (kalem 1.0000001 + 1.9999999, emir 3.0000001, beden, rezervasyon; G7a–d geçti). | Kalem miktarı (planla + geri al), emir adedi, beden miktarları, rezervasyon miktarı en çok 6 ondalık — denetlenen ile yazılan aynı sayı. | G7a–d KR132 |
| 6 | Numara karşılaştırmaları boşluğa duyarlıydı: bağı " 10001 " yazılmış kalem geri almada görünmüyor, emir silinip kalem silinmiş emre bağlı kalıyordu (G7e geçti). | Geri alma, x tarafı, KR137 ve bulgu-4 farklılık denetiminde `btrim`. | G7e KR131, emir durur |

K2 (bayat bölünmemiş görünüm, 41 → 3 bağ boş) artık KR012 değil KR144 ile duruyor: tetikleyiciler ad sırasıyla çalışır, `pln_bag_koru`
`uretim_planlama_koru`'dan önce gelir. Ret aynı, kod farklı; yeni madde "K2 bağ boş, miktar aynı → KR012" eski kodu ayrıca sınar.

Sonuçlar (gerçek PG, authenticated + JWT; şablon b17_156_r18 + bu 174 + fikstür):
- `plan-kaydi-sina.js` **240/240** (`sonuc-plan-kaydi-sina.txt`; 210 + G4–G7 ve G4j 30 madde). Önce: kapanış 5 174'ünde 219/237 (G4j eklenmeden).
- Bozma (beklenen kırmızı, 237 maddelik betikle): `dogrula` 40, `koruma` 35, `kilit` 3, `once` 9 (`sonuc-plan-kaydi-sina-BOZMA-*.txt`).
- Ekran E1–E9 (1.744.221): ✗ yok (`sonuc-plan-kaydi-ekran-1.744.221.txt`; E5 iki cihaz yarışını bu koşuda B kazandı, yine tek emir).
  Eski istemci O1–O7 (ESKİ = 1.744.219 ağacı = geri dönüş 222 kodu): hepsi "fazla/çift üretim yok", ✗ yok (`sonuc-plan-kaydi-eski-istemci.txt`).
  Ekran ve eski istemci koşuları son 174 ile aynı işlev tanımlarına sahip şablonda (pln* / uretim_pl* tanımlarının md5'i eşit) yapıldı.
- `plan-rez-js-pg.js` 3000 reçete, FARK 0.
- Dosya özetleri: `174-plan-kaydi-uygula.sql` `a8973f8efbf7369d1c5de8f1cb57962dff8a0fb7d6e7285722bd0e1aadd01492`, `174-plan-kaydi-geri-al.sql` `183b1827208e00fecc4b390601fbfdb1c867dc8ca4483b5b8a926d41e012b317`
  (geri al dosyasında yalnız sürüm numarası metinleri değişti; yeni nesne yok, tetikleyici adı aynı).

**Üçüncü bağımsız inceleme (kapanış 6 değişiklikleri üzerinde, 6 Aralık).** İki madde #404'e ait:
- *KR144 renk dalı, eski renk adıyla gelen bayat yazmayı durdurur (B1 `tanim_ad_guncelle` ad sırasıyla `pln_bag_koru`'dan sonra çalışır)* —
  ÖLÇÜLDÜ, gerçek yetkiyle OLUŞMUYOR: oturumlu istemcinin `siparis_kalemleri`'nde yalnız SELECT yetkisi var (düz UPDATE / PATCH → 42501);
  tek yazma yolu `alt_yaz` upsert'i ve orada BEFORE INSERT çeviriyi ZATEN yapar, on conflict güncellemesi çevrilmiş satırı yazar (G4j: eski
  adla fiyat yazması kabul, ad güncel ada çevrildi; eski adla başka renge geçiş KR144). Sunucuda kalemin rengini güncelleyen tek işlev B1'in
  ad değişikliği (G4i). Düzeltme denendi, gerekmediği ölçülünce geri alındı; G4j yetki değişirse bu dalın yeniden ele alınacağını kayda geçirir.
- *`pln_emir_koru` emrin sipariş bağını boşaltmaya (rezervasyon_siparis_id = null) izin verir; bağ çözülünce KR137 / KR144 düşer* — önceden var,
  **açık risk**. Eski istemcinin meşru sipariş iptali / silmesi tam bu sırayla yazar (önce emir bağı, sonra sipariş; §7.2 "çalışmaya devam
  eden"), ayırt edecek sunucu bilgisi yok. Fazla üretim için bilinçli iki adımlı yazma (bağı çöz + kalemi değiştir + yeniden planla) gerekir.
  → **KAPANDI (6 Aralık, dört bölüm kapanışı — §9).**

## 9. Emrin sipariş bağı boşaltma koruması — KR145 (6 Aralık, dört bölüm kapanışı) — YEREL, 174 içinde; KURULMADI

§8'in son açık riski ölçüldü ve kapatıldı. "Ayırt edecek sunucu bilgisi yok" varsayımı yanlıştı: meşru iptal / silme sunucuda `fis_bag_coz`
üzerinden gider ve o siparişin iptal danışma kilidini (`hashtextextended('fis_siparis_iptal:' || id, 0)`) tutar; plan geri alma
`uretim_plan_geri_al` (plan işlemi işareti). Eski istemcinin "önce emir bağı, sonra sipariş" sırası yalnız fiş defteri OLMAYAN sunucuda
oluşur (canlıda fiş defteri var).

`pln_emir_koru` yeni sıra: (1) JWT yok ya da plan işlemi → geç. (2) Yeni bağ boş ve eski bağ doluysa: sipariş var + İptal değil + o
siparişin bir kalemi bu emre planlı (`pln_uretim_ref(planlama) = btrim(old.siparis_no)`) + bu oturum iptal kilidini tutmuyor
(`pg_locks`, `objsubid = 1`, `pid = pg_backend_pid()`) → **KR145**; değilse geç. (3) Hurda telafisi → geç. (4) KR138 (önceki gibi).
Geri al dosyası değişmez (işlevi 174 öncesine döndürür).

Sınama `test/inceleme/emir-bag-sina.js` (`sonuc-emir-bag-sina.txt`): önce (eski 174) 16 / 8 — bağ boşaltılınca bağsız 2 → 5, ikinci emir
planlanabiliyor, planlı kalem silinebiliyor. Sonra (`pk174k`) 23 / 23; R17'de (`r17_174k` = pk174k + 163 geri al) 23 / 23 ve plan kaydı
sınaması 240 / 240 (`sonuc-174-r17.txt`). Meşru yollar (EB3) ve eşzamanlı meşru iptal + eski cihaz (EB4) çalışır. Kapsam dışı: bağlı emrin
`siparis_no`'sunu değiştirmek, emri silmek.
