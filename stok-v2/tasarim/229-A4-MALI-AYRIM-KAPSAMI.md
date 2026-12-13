# 229 — A4 Mali ayrım: kapsam ve kabul ölçütleri (1. sürüm, 13 Aralık 2026; BELGE — kod yok)

Kullanıcı (13 Aralık): "Sonraki adım olarak yalnız A4 mali ayrım kapsamını ve kabul ölçütlerini hazırla; kod yazma. Teslimde cari kaydı
oluşmaması, hakedişin onayda kesinleşmesi, mali bilgilerin sunucuda korunması ve stok–mali işlem bütünlüğü esas olsun." Ayrıca:
kapanıştaki kullanıcı kimliği (`olusturan`) için ayrı iş açılmaz; mali okuma yetkileri A4'te incelenirken birlikte değerlendirilir.

Bu belge 220'yi DEĞİŞTİRMEZ. 220 §3.6–3.10a'daki kesin kararları (S1, S2, S3, S4, S7, S8, F1, M, M2, M3, M4) ve 221'in A4 / A4-S3 / A4-O
ölçütlerini uygulanabilir kapsama ve ölçülebilir kabul ölçütlerine böler. Kullanıcının vermediği her seçim §7'de **karar** olarak
listelenir; belgede karar verilmiş gibi yazılmaz. Canlı SQL, main, sürüm kapısı, `surum.json` ve yayın için onay YOK; A4 de A1–A3 gibi
yalnız yerelde (`claude/model2-yerel`) yapılacaktır.

## 1. Bugünkü durum (koddan okundu, 13 Aralık)

### 1.1 Yeni model (yerel, A1–A3)
- Stok fişleri (`stk2_fis`, satırlar) tutar taşımaz. S-3 kapısı `stk2_mali_grup_kapi` (M1) VAR ama hiçbir mali yazıcı onu çağırmıyor —
  A1'de yalnız kural yeri ve sınaması kondu.
- Model 2 Teslim Al (M3) cariye bir şey yazmaz — **ama ücreti dondurmaz ve "hakediş bekliyor" kaydı da tutmaz.** M3'te ücret,
  tahakkuk, hakediş ya da `car_hareket` geçen hiçbir satır yok. Sonuç: **model 2 üretimde işçilik bugün hiçbir yerde kaydedilmiyor.**
  Model 1'in teslim yolu (`-İşçilik` fişi) model 2 üretimde çalışmaz: eski yol sürüm 2 üretimin aşamasını / adedini / ilerlemesini
  değiştiremez (`a3-sinama` A3-E9, M2201). Eski istemcinin işçilik fişini üretimden bağımsız olarak ayrıca yazıp yazamayacağı
  ölçülmedi — A4'ün ilk salt okur incelemesinde ölçülecek (§8 adım 1). Bu, A3'ün bilinçli kapsam dışıdır;
  ama bir sonucu var: **model 2 üretim teslimi A4'ün ücret dondurma kısmı bitmeden canlıya alınamaz** (öneri: geçiş önkoşulu G-A4-1).
- A3 tablolarında `olusturan uuid default auth.uid()` var; M3 hak bloğu bu tabloları `authenticated`'a `select using (true)` ile açar.
  Ekran okumaz. `silinen_arsiv` canlıda kuruluysa UUID oradan e-postaya eşlenebilir (A3-RAPOR §20.4).

### 1.2 Canlı düzen (model 1; `den210` = canlıya hizalı yerel kopya + `src/`)
- Tek fiş kapısı `fis_kes` (+ `fis_iptal`). `car_hareket`, `stk_fis`, `stk_hareket` okuma ilkesi: `authenticated`, `using (true)` →
  **oturumlu her kullanıcı bütün cari hareketlerini ve tutarlarını okur** (`den210` `pg_policies`'ten okundu).
- Teslimde işçilik (`src/079-uretim-teslim.jsx` ~903–944): proses bölüme bağlı değilse personel carisine `islemTipi: İşçilik` alacağı,
  ayrı `…-İşçilik` fişiyle, **teslim anında**; bölüme bağlıysa cariye yazılmaz, bölüm tahakkuku üretim kaydına yazılır. Tamir işinde
  atamaya özel tamir ücreti; hurdaya ücret yok.
- **Proses ücreti proses ADIYLA anahtarlı:** `urunler.prosesUcretleri[prosesAdi]` (`079` ~908, `280` ~64 / ~439, `310` ~1357). Kimlik
  kuralına aykırı; proses adı değişince ücret bağı kopar ya da yanlış prosese gider.
- Gömülü mali alanlar ana kayıtlarda (220 §3.9 tablosu: `urunler.alisFiyati / satisFiyati / prosesUcretleri / fiyatKurallari`,
  `tanimlar.fiyatGruplari`, `cariler.maas`, `uretim` içinde `tamirUcret` / `bolumTahakkuklari`, sipariş / teklif kalem fiyatları,
  `stk_fis` tutarları). Hepsi `authenticated`'a okunur.
- Önceki ayrı bir çalışmada ücret onayı / tamir ücreti onayı üzerine sunucu ve istemci işi yapılmıştı; hangi dalda durduğu ve canlıda
  olup olmadığı bu belgede **doğrulanmadı**. A4 başlamadan salt okur olarak kontrol edilecek (tahmin edilmedi).

## 2. A4 ile A6'nın sınırı — KARAR GEREKİR (K-A4-1)

221 §4: A4 = "mali ayrım: mali fiş ↔ stok fişi bağı, S1 muhasebe onayı, M3 sunucu koruması, fiyat / fatura durumu, maliyet (3.8), M4
belgeleri"; A6 = "fason ve dönem hakedişi … teslimde cari yok; hakediş S1 onayıyla cariye; aynı iş miktarı iki hakedişe girmez; mahsup
toplamı ≤ ödeme". Kullanıcının bu turdaki yönergesi "teslimde cari yok" ve "hakedişin onayda kesinleşmesi"ni A4'ün esası yapıyor.

**Önerim:** "teslimde cari yok" tek başına uygulanırsa işçilik alacağı hiçbir yoldan kesinleşemez (§1.1). Bu yüzden ikisi aynı aşamada
olmalı. A4'e girsin: teslim satırında ücret dondurma ve "hakediş bekliyor" defteri; hakediş belgesinin çekirdeği (taslak → S1 onay →
aynı işlemde mali fiş + cari alacak, çift hakediş engeli, red / silme serbest bırakır); teslim geri almanın hakedişle bütünlüğü (düzeltme
belgesi dahil). A6'da kalsın: ek bedel / kesinti nedenleri (S8), avans ve ödeme mahsubu, fason belge adları ve irsaliye bilgileri,
dönem ekranının zenginlikleri (proses ara toplamları, ücret–cari para birimi farkında kur satırı). Kullanıcı başka bir sınır isterse bu
bölüm ona göre değişir.

## 3. Kapsam (A4'e girenler; K-A4-1 önerisine göre)

### A4-1 Mali fiş ailesi ve stok fişine bağ (karar M, M4)
- Yeni mali başlık + satır (220 §3.6 adlarıyla `mal_fis` / `mal_fis_satir`; yeni modelde `stk2_` önekiyle): tür, cari kimliği, para
  birimi, kur, defter, **durum** (`bekliyor` / `kesin` / `reddedildi` / `iptal`), işlem grubu; satırda tutar, birim fiyat, KDV ve bağlı
  stok satırı kimliği (metin fiş no ile değil).
- Kesin `car_hareket` **yalnız kesin mali fişten** doğar; bekleyen / reddedilen talep cariye satır yazmaz (220 kural 11).
- AYR / ÇÖZ / DEV / YOL / UST / AKT / TRF / TÜK / İAD fişine mali fiş bağlanamaz (220 kural 11).
- Bugünkü `fis_kes` kuralları (numarayı sunucu verir, istek kimliğiyle ikinci yazma yok, fiş silinmez, KDV / yuvarlama, defter)
  yeni mali yazıcıda aynen geçerlidir. Yeni mali yazıcının `fis_kes`'i mi çağıracağı, yanında mı duracağı → K-A4-6.

### A4-2 Muhasebe onayı (S1)
- Yeni yetki: muhasebe onayı (sunucuda; ekran yalnız yansıtır). İzinli kişi kendi hazırladığını tek adımda kesinleştirir; izinsizin
  hazırladığı onaya düşer.
- İz: hazırlayan kimliği + zamanı; onaylayan / reddeden kimliği + zamanı + red nedeni. Tek adımda kesinleşmede ikisi aynı kişi, aynı işlem.
- Onay bekleyen kesin bakiyeye KATILMAZ; ayrı "Onay bekleyen" toplamında, yalnız görme izni olana.
- Stok onay beklemez. Red: stok fişi geçerli kalır, stok tarafında "mali kaydı reddedildi — muhasebe ile çözülmeli" görünür; sessiz
  yeniden deneme yok.
- A4'te S1'e bağlanan türler: işçilik hakedişi ve (A4-7 kapsama alınırsa) alış faturası. Satış faturası, tahsilat / ödeme, virman
  bugünkü yetkileriyle sürer (220 S1).

### A4-3 Teslimde cari yok + ücretin teslim anında dondurulması (F1, S4, S7)
- Model 2 Teslim Al aynı sunucu işleminde, teslim satırı başına bir **işçilik teslim kaydı** yazar (mali tablo; stok fişinde tutar
  yok): atama, adım / proses **kimliği**, teslim edilen sağlam ve hurda adet, **hakedişe esas miktar** (= sağlam; hurdaya ücret yok;
  tamir işinde tamir edilen), birim ücret + para birimi, ücret kaynağı (proses ücreti / tamir ücreti), çalışan türü (fasoncu / parça
  başı personel / bölüme bağlı).
- **Cariye hiçbir şey yazılmaz** — fasoncu, parça başı personel, bölüme bağlı proses için de (bölümde bugünkü gibi cari etkisiz bölüm
  tahakkuku; hakedişe girmez).
- Ücret sunucunun kayıtlı ücret tanımından okunur; istemci ücret göndermez, teslim alan kişi ücreti ne girer ne görür.
- **Ücret tanımı proses kimliğiyle** tutulur (bugünkü ad anahtarı yerine). Mevcut ad anahtarlı ücretlerin taşınması → K-A4-3.
- Ücret tanımı yoksa ne olur → K-A4-4 (öneri: teslim durmaz, satır "ücret tanımsız" işaretiyle hakedişe giremez ve muhasebe listesinde
  görünür; "0 ücret" ile karışmaz).
- Tamir ücretini girmek ayrı bir mali yetkidir (220 §3.7).
- Model 1 üretimin teslimi (eski yol, `-İşçilik` fişi) DEĞİŞMEZ; iki model karışmaz.

### A4-4 Hakediş çekirdeği: taslak → onay (S1, S7, 3.10)
- Yetkili kişi çalışanı (fasoncu ya da parça başı personel) ve dönemi seçer; o çalışanın **bekleyen** işçilik teslim kayıtları belge
  belge listelenir: teslim / hesaba alınan / taslakta / bekleyen. Satır ya da satırın bir kısmı alınabilir.
- Satır tutarı = alınan miktar × dondurulmuş birim ücret. (Ek bedel / kesinti / mahsup A6'da — K-A4-1.)
- Taslak kaydı seçilen miktarları teslim kaydında "hakedişte (bekliyor)" olarak ayırır; cariye yazmaz.
- Onay (muhasebe onayı yetkisi) **aynı işlemde**: hakediş kesin → bağlı işçilik tahakkuk mali fişi kesin → çalışan carisine tek satır
  alacak (net tutar). Satırlar "hesaba alındı".
- Red ya da taslak silme ayrılan miktarları serbest bırakır.
- **Çift hakediş engeli (sunucu):** Σ (taslak + kesin hakediş miktarı) ≤ hakedişe esas miktar; teslim kayıtları kilitlenerek denetlenir;
  aşan ret (ad + kod). Malzeme verme / iade satırı hakedişe seçilemez.
- Hakediş ≠ ödeme: hakediş yalnız alacak doğurur; ödeme ayrı kasa / banka belgesidir.

### A4-5 Geri alma ↔ hakediş bütünlüğü (220 §3.10 "Geri alma", M2)
- Hakedişe girmemiş teslimin geri alınması işçilik teslim kaydını **aynı işlemde** iptal eder.
- Taslak hakedişteki teslim: geri alma taslak satırını düşürür; hakediş "değişti — yeniden gözden geçirin" işareti alır.
- Kesin hakedişteki teslim: kesin hakediş değişmez. Mali izinli kişi geri almayı **hakediş düzeltme belgesiyle tek işlemde** yapar
  (aynı teslim kaydına bağlı eksi satır; cariyi aynı tutarda geri alır). İzinsiz kişinin isteği muhasebeye iptal talebidir; o zamana
  kadar hiçbir şey değişmez. A3 "Geri al" ekranı bu engeli adıyla ve bağlı mali belgeyle gösterir (tutar yalnız görme iznine).
- Eksikle kapat, telafi ve tamir yolları: hurdaya ücret yok; tamir işinin ücreti tamir ücretinden; telafi işi normal proses ücretiyle
  (220'de ayrıca yazılmadı → K-A4-7).

### A4-6 S-3: stok satırı içeren grubun mali yarısı ayrıca yazılamaz (A4-S3, zorunlu)
221'deki (a)–(d) aynen: (a) her mali yazıcı stoklu grupta `stk2_mali_grup_kapi`'yı aynı işlemde çağırır, çağırmayan yazma yolu kalmaz
(statik tarama + sınama); (b) mal / ürün taşıyan mali satır aynı grubun geçerli stok satırına bağlı değilse ret; (c) stok fişi reddedilince
ya da geri alınınca grubun mali yarısı yazılmamış / birlikte geri alınmış olur; (d) bağımsız mali işlemler (tahsilat, ödeme, virman,
ürünsüz alış / satış) sürer ve eski yoldaki ürünsüz satır belirsizliği (A1-RAPOR §0.1) yeni modelde kapanır.

### A4-7 Mal kabulünde fiyat / fatura durumu ve fatura eşleştirme (S3, M4) — kapsam önerisi: A4'ün SON adımı
- Kabul anında cari ve mali belge yok (A2'de zaten böyle). Fiyat ekseni (bekliyor / biliniyor) ve fatura ekseni (bekliyor / kısmi /
  tamamlandı) ayrı; fiyat yalnız alış fiyatı görme iznine.
- Alış faturası satırları kabul satırlarına kimlikle bağlanır; **eşleştirme ikinci stok girişi oluşturmaz**; Σ faturalanan (kesin +
  bekleyen) ≤ kabul miktarı (satır kilitli); fazla "mal gelmedi" olarak ayrı kalır.
- Kapsamın büyüklüğü nedeniyle A4-7'nin A4'te mi, ayrı bir alt aşamada mı yapılacağı → K-A4-2'nin parçası.

### A4-8 Mali bilgilerin sunucuda korunması (M3, A4-O) ve okuma yetkileri
- Yeni mali tablolar (A4-1…A4-5'in hepsi) **`authenticated`'a toptan okunmaz**: okuma görme iznine göre RLS ya da yetkili işlevle;
  yetkisiz rol satır da sayı da alamaz. Doğrudan tablo yazması kapalı; yalnız yetkiyi denetleyen sunucu işlevleri yazar.
- Görme izinleri ayrı (220): alış fiyatı / maliyet · satış fiyatı · personel ücreti / işçilik tutarı · cari / kasa. Üretim yetkisi hiçbir
  görme iznini kendiliğinden getirmez.
- Üretim / teslim ekranlarının okuduğu görünüm ve işlevlerde ücret / tutar sütunu YOK (S4) — şemadan ölçülür.
- Ücret tanımı (`prosesUcretleri`'nin yerini alan kimlikli tablo) personel ücreti görme iznine.
- **`olusturan` ve iz sütunları (kullanıcı: A4'te birlikte değerlendirilecek):** mali tablolardaki hazırlayan / onaylayan izleri yalnız
  mali görme iznine; A3 tablolarındaki `olusturan` için seçenekler (sütun düzeyi hak / iz sütunsuz görünüm / bugünkü gibi) → K-A4-5.
- **Eski gömülü mali alanlar** (`car_hareket` okuması, ürün fiyatları, sipariş kalem fiyatları, `maas` …) A4'te ayrıştırılacak mı →
  K-A4-2. Ayrıştırılmazsa A4 kabulü bu alanlar için koruma İDDİA ETMEZ; açık liste olarak kalır.

### A4-9 Maliyet (3.8) — kapsam önerisi: yalnız işçilik tarafı
- Mamul maliyetinde işçilik: kesin hakediş tutarı; hakediş öncesi dondurulmuş ücret "tahmini". Malzeme maliyeti yöntemi (son 3 ay
  ortalaması, hesap anında) bugünkü gibidir; okuma kaynağının kesin alış mali satırlarına geçmesi A4-7'ye bağlıdır.

## 4. Bütünlük denklikleri (sunucu her işlemden sonra denetler; denetim sorgusu defterden yeniden ölçer)

Öneri: A3'ün `stk2_a3_denetim_v` kalıbında `stk2_mali_denetim_v`; her sınamadan sonra 0 satır.

| # | Denklik |
|---|---|
| MB-1 | Yeni yoldan yazılmış her `car_hareket` tam olarak bir **kesin** mali fişe bağlı; bekleyen / reddedilmiş / iptal mali fişin `car_hareket`'i yok. |
| MB-2 | Geçerli (iptal edilmemiş) her model 2 teslim satırının tam bir işçilik teslim kaydı var; geri alınmış teslimin kaydı ya iptal ya da kesin hakedişte ise bağlı düzeltme belgesi var. |
| MB-3 | Her işçilik teslim kaydı için Σ (taslak + kesin hakediş miktarı) − Σ düzeltme ≤ hakedişe esas miktar. |
| MB-4 | Her kesin hakedişin net tutarı = bağlı kesin mali fişin tutarı = carideki alacak satırı; düzeltme belgeleri dahil carideki işçilik toplamı = Σ kesin hakediş − Σ kesin düzeltme. |
| MB-5 | Teslim kaydında dondurulmuş ücret, kayıttan sonra değişmez (koruma tetiği). |
| MB-6 | AYR / ÇÖZ / DEV / YOL / UST / AKT / TRF / TÜK / İAD fişine bağlı mali fiş yok. |
| MB-7 | Stoklu grupta: mali fiş varsa aynı grubun geçerli stok fişi var; mal taşıyan mali satırın bağlı stok satırı aynı grupta ve geçerli; stok fişi iptal ise mali yarı iptal ya da bekleyen talep. |
| MB-8 | (A4-7 kapsamdaysa) Her kabul satırı için Σ faturalanan (kesin + bekleyen) ≤ kabul miktarı. |
| MB-9 | Üretim / teslim görünümlerinin sütun listesinde ücret / tutar / iz sütunu yok. |

## 5. Kabul ölçütleri

Ölçüm biçimi: sunucu sınaması gerçek PostgreSQL'de (A3 kalıbı), ekran sınaması Chromium ile; rol sınamaları `authenticated` rolü + JWT
iddialarıyla (yerel test köprüsü). Canlıda gerçek jetonla REST ölçümü ayrı onay gerektirir ve A4 kabulünün parçası değildir.
Her ret iletisi ad + kod taşır.

**Teslim ve ücret (A4-3)**
| # | Ölçüt |
|---|---|
| A4-T1 | Model 2 Teslim Al cariye yazmaz: teslimden önce / sonra `car_hareket` satır sayısı ve ilgili carinin bakiyesi aynı — fasoncu, parça başı personel, bölüme bağlı proses için ayrı ayrı. Kısmi teslim, son teslim + mamul girişi, hurdalı teslim, tamir teslimi dahil. |
| A4-T2 | Teslim anındaki ücret işçilik teslim kaydına yazılır; sonra ücret tanımı değişir → eski kayıt değişmez, yeni teslim yeni ücretle (220 §3.10 örneği: 12 → 13). Kayıt doğrudan değiştirilemez. |
| A4-T3 | Ücret proses kimliğiyle bağlı: proses adı Tanımlar'da değiştirilince sonraki teslim aynı ücreti bulur. |
| A4-T4 | Hurdaya ücret yok; tamir işinde tamir ücreti; ücret tanımı yoksa K-A4-4'te seçilen davranış (sessiz 0 yok). |
| A4-T5 | İstemci yükünde ücret alanı kabul edilmez (tanınmayan alan reddi). Teslim ekranlarının okuduğu görünüm / işlevlerde ücret alanı yok (MB-9); üretim yetkili rol işçilik kayıt tablosundan satır alamaz. |
| A4-T6 | Model 1 üretimin teslimi değişmedi (eski `-İşçilik` yolu aynı sonuç; önce / sonra). |

**Hakediş (A4-4)**
| # | Ölçüt |
|---|---|
| A4-H1 | Taslak cariye yazmaz; kesin bakiyeye girmez; "Onay bekleyen" toplamında yalnız görme izni olana görünür. |
| A4-H2 | Onay muhasebe onayı yetkisiyle, tek işlemde: hakediş kesin + mali fiş kesin + tek cari alacak satırı (net). Yetkisiz kişi onaylayamaz (ret, hiçbir şey değişmez); yetkili kendi taslağını tek adımda kesinleştirir ve iz bunu gösterir. |
| A4-H3 | Çift hakediş: aynı miktarı ikinci taslağa ya da kesine alma → ret; iki oturumdan eşzamanlı iki taslak aynı satırı aşarsa biri ret (kilit sırası belgeli). |
| A4-H4 | Red ve taslak silme ayrılan miktarı serbest bırakır; bekleyen miktar geri gelir. |
| A4-H5 | Aynı istek kimliğiyle tekrar → önceki sonuç; farklı içerik → ret (F-2 kalıbı); yanıt kaybında çift kayıt yok. |
| A4-H6 | Hakediş ≠ ödeme: ödeme belgesi hakedişi değiştirmez. |

**Geri alma bütünlüğü (A4-5)**
| # | Ölçüt |
|---|---|
| A4-G1 | Hakedişsiz teslimin geri alınması işçilik teslim kaydını aynı işlemde iptal eder; cari değişmez. |
| A4-G2 | Taslaktaki teslim geri alınınca taslak satırı düşer, hakediş "değişti" işareti alır. |
| A4-G3 | Kesin hakedişteki teslim: izinsiz kişide hiçbir şey değişmez, iptal talebi yazılır; izinli kişide teslim geri alma + düzeltme belgesi tek işlemde, cari aynı tutarda geri. Geri alma ekranı engeli ve bağlı belgeyi adıyla gösterir (tutar yalnız görme iznine). |
| A4-G4 | Yarıda kesilen işlem (bir adım başarısız) hiçbir şey yazmaz: stok, işçilik kaydı, hakediş, mali fiş, cari birlikte ya da hiç. |

**S-3 (A4-6) — 221 A4-S3 (a)–(d) ölçüt olarak aynen:**
| # | Ölçüt |
|---|---|
| A4-S3a | Bütün mali yazıcılar statik olarak listelenir; stoklu grupta kapıyı çağırmayan yol sıfır; her biri sınamayla. |
| A4-S3b | Mal taşıyan mali satır, geçerli stok satırına bağlı değilse ret. |
| A4-S3c | Stok fişi reddedilince mali yarı yazılmamış; geri alınınca mali yarı birlikte geri alınmış / talebe dönmüş. |
| A4-S3d | Bağımsız mali işlemler (tahsilat, ödeme, virman, ürünsüz alış / satış) eskisi gibi çalışır. |

**Okuma yetkileri ve sunucu koruması (A4-8)**
| # | Ölçüt |
|---|---|
| A4-O1 | Rol rol: üretim / teslim yetkili, mali görme izni olmayan rol yeni mali tablolardan ve görünümlerden **satır da sayı da** alamaz (doğrudan `select`, `count`, görünüm, RPC). Görme izni olan rol yalnız kendi iznindeki türü alır. |
| A4-O2 | Yeni mali tablolara doğrudan yazma 42501. Yalnız sunucu işlevleri yazar; iç işlevlere toptan hak yok. |
| A4-O3 | `authenticated`'a `using (true)` ile açılan yeni mali tablo / görünüm sıfır (şema taraması). |
| A4-O4 | İz sütunları (hazırlayan / onaylayan / `olusturan`) K-A4-5'te seçilen kurala uyar; ölçülür. |
| A4-O5 | (K-A4-2'ye göre) eski gömülü alanlardan A4'e alınanlar için aynı rol sınaması; alınmayanlar açık listede adıyla. |

**Uçtan uca ve regresyon**
| # | Ölçüt |
|---|---|
| A4-K1 | A3 kabul zinciri (`a3-kabul-ekran`) + işçilik: reçete → başlat → İşi Ver → kısmi teslim → son teslim → hakediş taslağı → onay → cari alacak; sonra bağımlılık sırasıyla geri alma (hakediş düzeltme / iptal dahil) → stok VE cari başlangıca döner; `stk2_mali_denetim_v` ve A3 denetimi temiz. |
| A4-K2 | A1–A3 sunucu ve ekran sınamaları + `test/kosu.sh` AYNI; M4 kur / geri al döngüsü şemayı aynen geri getirir. |

## 6. Kapsam dışı (A4'te yapılmaz)
- A5 (satış birimi, koli, ambalaj, çeki) ve A6'nın K-A4-1'de dışarıda kalan kısmı (S8 nedenleri, avans mahsubu, fason belge adları).
- E-fatura gönderimi (Aşama 3; dış servis ayrı onay).
- Parti (FIFO) maliyeti, maliyet dondurma (220: istenmedikçe yapılmaz).
- Canlı kurulum, geçiş, eski kayıtların taşınması (yalnız taşıma KURALI tasarlanır: K-A4-3).
- Maaş tahakkuku düzeni (değişmez).
- A3'ün açık kalanları: stoktaki mamul tamiri, REZ SINIR D1, 228, R2 (A3-RAPOR §21).

## 7. Senden beklenen kararlar (işi değiştiren)

| # | Soru | Önerim |
|---|---|---|
| K-A4-1 | A4 / A6 sınırı: hakediş çekirdeği A4'te mi? | Evet (§2): ücret dondurma + hakediş taslak / onay / çift engel / geri alma bütünlüğü A4'te; S8, mahsup, fason belge adları A6'da. |
| K-A4-2 | Eski gömülü mali alanlar (`car_hareket` okuması, ürün / sipariş fiyatları, `maas` …) A4'te ayrıştırılsın mı? A4-7 (fatura eşleştirme) A4'te mi? | A4: yeni mali tablolar + ücret tanımı (teslim onu okuduğu için). Eski alanların ayrıştırılması ayrı alt aşama (açılıştaki "bütün tabloları oku" düzenini ve eski istemciyi etkiler); A4 kabulü bunlar için koruma iddia etmez. A4-7 A4'ün son adımı. |
| K-A4-3 | Ad anahtarlı `prosesUcretleri`'nin kimlikli ücret tanımına taşınması: tek aday adlar kendiliğinden mi, her biri onayla mı? | Reçete doğrulamasıyla aynı kalıp: tek aday yalnız öneri, kullanıcı onaylar; belirsiz ad durur; otomatik eşleme yok. |
| K-A4-4 | Ücret tanımı olmayan proseste teslim. | Teslim durmaz; kayıt "ücret tanımsız" işaretli, hakedişe giremez, muhasebe listesinde görünür. Alternatif: teslim ret. |
| K-A4-5 | `olusturan` / iz sütunlarının okunması (A3 tabloları dahil). | Mali tablolarda yalnız mali görme iznine. A3 tablolarında `olusturan`'ı sütun düzeyi hakla `authenticated`'dan çıkarmak (ekran okumuyor). |
| K-A4-6 | Yeni mali yazıcı ile `fis_kes`'in ilişkisi. | Tek defter kuralı korunur (220 §3.7): yeni mali fiş de deftere numarayla girer; teknik biçim (fis_kes'i iç çağrı olarak kullanmak ya da aynı numara / defter kurallarını yeni işlevde uygulamak) A4 sunucu incelemesinde karşılaştırılıp önerilir. |
| K-A4-7 | Telafi işinin ücreti (220'de yazılmadı). | Normal proses ücreti (telafi yeni iştir); hurda edilen ilk işe ücret yok — bu bugünkü kuraldan çıkarım, onayınla kesinleşir. |
| G-A4-1 | Geçiş önkoşulu önerisi | Model 2 üretim teslimi, A4-3 (ücret dondurma) ve A4-4 (hakediş onayı) yerelde kabul edilmeden canlıya alınmaz (aksi halde işçilik hiçbir yerde kaydedilmez). |

## 8. Önerilen iş sırası (kod onayından sonra; her adım ayrı rapor)
1. Salt okur inceleme: önceki ücret onayı çalışmasının yeri, `fis_kes` iç yapısı, bütün mali yazıcıların listesi (A4-S3a'nın tabanı).
2. Ücret tanımı kimlikle + Teslim Al'da ücret dondurma + işçilik teslim kaydı (A4-3, A4-T*).
3. Hakediş çekirdeği + S1 onay + mali fiş + cari (A4-1, A4-2, A4-4, A4-H*).
4. Geri alma bütünlüğü (A4-5, A4-G*) — A3 geri alma ekranı engel iletileriyle.
5. S-3 tam bütünlüğü (A4-6).
6. Okuma yetkileri / RLS ve iz sütunları (A4-8, A4-O*).
7. (K-A4-2'ye göre) A4-7 fatura eşleştirme.
8. A4-E ekran kapsamı ayrı belge (226 kalıbında); sonra ekranlar ve A4-K1.
