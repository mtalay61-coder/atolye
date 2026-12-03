# 139 — Numune üretimi mevcut üretim akışına bağlanıyor — tasarım (3 Aralık)

**Yalnız inceleme ve tasarım.** Kod, kurulum SQL'i, canlı veri, `main`, `surum.json` ve yayın değişmedi. R18 ayrı iş olarak kalıyor.
AÇIK-9 bulgusu için bkz. 138: atölye numune emri teslimde hiç tüketim göndermiyor. Geçici K1 düzeltmesi yerine bu tasarım öneriliyor.

## 0. Kullanıcı kararları (3 Aralık)
1. Mevcut üretim ekranında **Normal / Numune** türü seçilir; ek panel açılmaz.
2. Numune aynı akışları kullanır: reçete, iş verme, kısmi teslim, hammadde tüketimi, işçilik, maliyet, geri alma.
3. Tamamlanan numune mamul stoğuna girer, ama **Numune stoku** olarak ayrı izlenir. Mamul stok ekranında satış ve numune miktarı ayrı görünür.
4. Numune miktarı satışa uygun stoğa ve otomatik sipariş karşılama hesabına katılmaz.
5. Aynı mamul, renk ve beden kimlikleri kullanılır; ikinci ürün kartı açılmaz. Mamul kartı olmayan modelin nasıl bağlanacağı açıklanır.
6. Numuneden satış stoğuna geçiş izlenebilir, tek işlemlik bir stok aktarımıdır. Toplam değişmez; yeniden üretim ya da çift giriş olmaz.
7. Kimlik denetimleri ve mevcut sunucu korumaları korunur.

## 1. Mevcut yapı (inceleme bulguları)

### 1.1 Stok kimliği ve miktar
- **Varyant tekil:** `stk_varyant` (ürün, renk kimliği, ölçü kimliği) için tekil dizin var (`stk_varyant_tekil`). Aynı kimliklerle ikinci bir "numune varyantı" açılamaz. Açılmamalı da (karar 5).
- **Miktar hiçbir yerde saklanmıyor:** hareketlerin toplamından türetiliyor.
  - Sunucu: `stk_stok` görünümü, iptal olmayan `stk_hareket` satırlarının varyant başına toplamı. `stk_eski_varyantlar_g`, `stk_bakiye_json` ve portal `site_modeller` bu görünümü okur.
  - İstemci: her `setStok`'ta `012 urunHareketToplami` / `stokMiktarlariniHesapla` bütün hareketleri renk | beden başına toplar (100-app:395).
- **Havuz / depo / konum kavramı yok.** Ne `stk_hareket`'te ne istemci hareketinde böyle bir alan var.
  - Fiziksel stoğun tek alt bölümü koli "Hazır" (233, 255, 315).
  - `Transfer` / `TRF` yalnız fiş öneki ve tür adı olarak tanımlı (`012 FIS_ON_EKLERI`, `stk_kaynak_tur`); onu üreten bir kod yolu yok.

### 1.2 Satışa uygun stoğu okuyan yerler (yardımcı tarama; belirleyicileri ayrıca doğrulandı)
Hepsi varyantın `miktar`'ını okuyor:
- **Sert engel:** `081 siparisTeslim` "Stokta yok". Satışta stoğu aşmayı durduran tek yer burası; sunucuda stok denetimi yok, eksi stok kırpılmıyor.
- **Uyarı ve öneriler:**
  - satış fişi (255 `koliUyarilari`),
  - sevkiyat merkezi "Stoktakilerle doldur" (239 `stokta`),
  - sipariş kartı "elde N" / "hazır" önerisi (340, 245 `siparisHazirKalemleri`),
  - sipariş girişi "stok: N" (325),
  - paketleme (315),
  - Mamul Depo `serbest` / `acik` ("üretilmeli"; 233, 236).
- **Durum ve özet:** rezervasyon / stok durumu (020; mamulde fiilen rezervasyon defteri yok), kritik stok (110, 152, 155, 160), stok değeri (152), katalog (152).
- **Hareketi doğrudan toplayanlar:** finans stok değeri (248) ve gün sonu (264 + sunucu gün sonu); defter / varyant tutarlılık denetimleri (135 `DefterOnarimBolumu`, 160:6427).
- **Portal:** `site_modeller`, renk başına "stokta" işaretini görünümün `miktar`'ından üretir.
- **"Otomatik sipariş karşılama" stoktan yapılmıyor.**
  - `karsilanan`, siparişe ve kaleme bağlı teslim hareketlerinden hesaplanıyor (013, sunucu `fis_kalem_hesap`).
  - Mamul girişi siparişe yazılmıyor; `rezervasyonSiparisId` yalnız iz bilgisi.
  - Planlama ve MRP eldeki mamulü düşmüyor. "Üretilmesi gereken" sayısı yalnız Mamul Depo'nun `acik` değeri.

### 1.3 Üretim emri
- **Form:** `300 UretimModule addOrder`, yalnız `kategori: "Mamul"` kartlarından seçiyor. Renk ve beden seçenekleri kartın varyantlarından geliyor.
- **Açılış kapıları:**
  - reçete onayı: `055 uretimReceteKapisi`, onay imzası varyantların renk | beden kümesini içerir;
  - renk bağı: `uretimReceteRenkEksigi`.
- **Sunucu:**
  - Emir kimlikleri sunucuda yazılıyor (`ek.renkId`, `ek.olcuIdleri`; `s_kimlik_koru`).
  - Ürün değişmez: `k_uretim_urun_koru` (KR052), koşulsuz.
  - Teslimdeki bütün Paket R denetimleri (KR083–KR099) emrin `urun_id`'sine ve o ürünün reçetesine dayanıyor.

### 1.4 Bugünkü numune yolları
- **Hızlı üret** (`numuneUret`, NUM fişi):
  - reçete × miktar kadar hammadde düşer, reçete bağı yok;
  - mamul girmez, işçilik yok;
  - 0,5 çift destekli.
- **Atölye numune emri** (`numuneUretimiAc`):
  - `urun_id` boş, sanal ürün (`uretimUrunu`), reçete emre kopyalanır;
  - teslimde tüketim yok (138), mamul girmez;
  - iletisi yanlış: "mamul stoğa eklendi".
- **Koleksiyona al** (`modeliKoleksiyonaAl`):
  - yeni mamul kartı açar, varyantsız;
  - reçeteyi olduğu gibi kopyalar: mamul rengi / bedeni ve kimlikleri yok;
  - modelin renk listesi yok, bedeni serbest metin (`bedenSerisi`).

## 2. Veri modeli

### 2.1 Stok havuzu: hareket üzerinde, varyantta değil
- **`stk_hareket.havuz`:** yeni sütun, `text not null default 'satis'`, `check (havuz in ('satis', 'numune'))`.
  - Varsayılan değer sayesinde bugünkü bütün yazma yolları değişmeden `satis` yazar.
  - `numune` yalnız mamul ürününde geçerli (sunucu N1).
- **Bakiye = (varyant, havuz) başına hareket toplamı.** Toplam = satış + numune.
- **Varyant kimliği aynı kalır.** İkinci kart ya da ikinci varyant açılmaz; renk ve ölçü kimlikleri, barkod ve reçete bağı ortaktır.

### 2.2 Görünümlerde `miktar` = SATIŞ havuzu
- **`stk_stok`:**
  - `miktar` sütunu yalnız `havuz = 'satis'` toplamını verir;
  - yeni sütunlar: `numune_miktar` ve `toplam_miktar`.
- **Gerekçe:**
  - §1.2'deki bütün satış ve uygunluk okuyucuları (081 engeli, sevkiyat, sipariş, Mamul Depo, kritik stok) `miktar` okuyor.
  - Böylece numune hepsinden **kendiliğinden** düşer.
  - Portal da numuneyi "stokta" göstermez.
  - Tek tek değiştirilecek 25'ten fazla nokta yerine tek tanım değişir; unutulan bir okuyucu numuneyi satılabilir sanamaz.
- **Fiziksel toplamı bilmesi gerekenler açıkça değişir:**
  - stok değeri (152, 248), gün sonu (264 + sunucu),
  - sayım ve stok giriş formu (150),
  - varyant silme koruması (152:711/736): numune bakiyesi olan varyant silinemez,
  - tutarlılık denetimleri (135, 160:6427).
- `stk_eski_varyantlar_g` ve `stk_bakiye_json` de aynı biçimde `numune_miktar` taşır.

### 2.3 İstemci
- **Hareket:** sunucudan gelen `havuz` alanını taşır. Şema eşlemesi: 035 hareket çocuğu ve `038 STOK_V2_HAREKET_ALANLARI`.
- **Toplama:** `012 urunHareketToplami` havuza göre ayrılır.
  - `variants[].miktar` = satış havuzu (bugünkü bütün okuyucular için anlam aynı kalır).
  - Yeni alan: `variants[].numuneMiktar`.
- **Denetimler:** iki tutarlılık denetimi (135, 160) aynı işlevi kullanır; yoksa havuz ayrımı "defter farkı" diye görünür.

### 2.4 Üretim emri türü
- **`uretim.tur`:** yeni sütun, `text not null default 'normal'`, `check in ('normal', 'numune')`.
  - `ek` içinde değil: sunucu kuralları buna dayanacak; serbest `ek` alanı denetim dayanağı olmaz.
- **Tür değişmez.** `k_uretim_urun_koru` (KR052) ile aynı mantıkla, koşulsuz: dolu tür başka türe çevrilemez. Yanlış türle açılan emir iptal edilir, yenisi açılır.
- **Numune emri:**
  - `urun_id` dolu: gerçek mamul kartı;
  - renk ve beden kimlikleri normal emirdeki gibi sunucuda yazılır;
  - sipariş / rezervasyon bağı (`rezervasyon_siparis_id`) taşıyamaz.

### 2.5 Ürün kartı durumu: model için "geliştirme" kartı
- Mamul kartı olmayan model için **tek kart** açılır, durumu geliştirme: `urunler.ek.urunDurumu = "gelistirme"`.
  - Sunucu kuralı gerekirse ayrı sütun yapılabilir; bkz. N8.
- **Karttan sonrası normal:**
  - varyantlar renk / ölçü kimlikleriyle kurulur;
  - reçete kart ekranında matrisle girilir ve onaylanır, mevcut kapı;
  - Paket R olduğu gibi çalışır.
- **Geliştirme kartı nerede görünmez:** sipariş, teklif, satış fişi, sevkiyat, vitrin / portal ve planlama seçicileri. Stok listesinde ayrı rozet ve süzgeçle görünür.
- **Üretim formu:** geliştirme kartı yalnız **Numune** türünde seçilebilir.
- **Koleksiyona alma:** durum `gelistirme` → `koleksiyon`. Yeni kart açılmaz, kimlik aynı kalır; numune stoğu ve geçmişi kartta durur.
- **Bugünkü `modeliKoleksiyonaAl`:**
  - kartı olmayan model için önce geliştirme kartını açar;
  - kartı olan model için durumu çevirir;
  - bugün "zaten ürüne dönüştürülmüş" deyip duruyor.
- **Reçetenin tek kaynağı:**
  - Model kartla bağlanınca modelin reçetesi karta **taslak** olarak kopyalanır.
  - Kimlikleri (mamul rengi / bedeni) kart ekranında tamamlanmadan onay kapısı açılmaz; tahminle kimlik yazılmaz.
  - Model reçete sekmesi bundan sonra salt okunur olur ve kartı gösterir. Bağlanmış modelde iki reçete ayrışmaz.

### 2.6 Aktarım fişi (numune → satış)
- Fiş türü **`Transfer`** (öneki TRF, zaten tanımlı); `ek.aktarim = "numune>satis"`.
- **Satırlar:**
  - iki satır, **aynı varyant**, `−n` (`havuz numune`) ve `+n` (`havuz satis`);
  - açıklama zorunlu (neden: koleksiyona girdi, müşteriye gösterildi ve satılacak vb.).
- **Toplam değişmez.** Üretim, tüketim, işçilik ya da yeni giriş yok.
- **Geri alma:** aynı fişin iptali; satırlar ters döner.
- **Ters yön** (satış → numune; satış stoğundan numune ayırmak) bu tasarımın kapsamında değil. İstenirse aynı fişin ters yönlüsü olur; açık karar A4.

## 3. Ekran değişiklikleri (ek panel yok)

| Yer | Değişiklik |
|---|---|
| **Üretim › Yeni üretim** (300) | Formun başında **Tür: Normal / Numune**. Numunede ürün seçicide geliştirme kartları da var. Sipariş / planlama bağı yok. Kapılar aynı: reçete onayı, renk bağı. Miktar beden başına; yarım çift için A5 |
| **Üretim listesi ve kartı** (300, 310) | "NUMUNE" rozeti ve liste süzgecinde "Numune". Kart içi akış aynı: İş Ver, kısmi teslim, tamir, hurda, ara proses, geri alma |
| **Teslim iletisi** (079) | Son adımda "… numune stoğuna eklendi". Yanlış "mamul stoğa eklendi" iletisi numunede kalkar |
| **Ürün kartı › Stok** (160) ve **stok listesi** (152, 155) | Varyant tablosunda **Satış · Numune · Toplam**. Numune bakiyesi olan satırda **"Satışa aktar"** (miktar + açıklama; tek işlem). Kritik stok ve satış değeri satış sütunundan |
| **Mamul Depo** (233) | `stok` / `serbest` / `acik` satış havuzundan (görünüm sayesinde değişmez); yanında bilgi olarak "numune N" |
| **Modelhane › Numune** (390) | "Atölyede numune emri aç" Üretim formunu **Numune türü ve modelin kartı seçili** açar. Kart yoksa önce "Numune için ürün kartı aç" adımı (§2.5). "Numune üret — hammadde düş" (hızlı yol) için bkz. §6 |
| **Fişler** | TRF fişi "Numune → Satış aktarımı" olarak listelenir; geri alma mevcut fiş geri alma ekranından |
| **Stok değeri / gün sonu / finans** | Numune ayrı satır (değerleme için A3) |

Satış ekranları (081, 239, 255, 315, 325, 340) **değişmez**: `miktar` artık satış havuzu. Değişmediklerini ekran sınaması ayrıca doğrular (§7).

## 4. Sunucu ihtiyacı (yeni paket, çalışma adı "Paket N")
Paket R'ye dokunulmaz. Numune emri gerçek ürüne bağlı olduğu için R'nin bütün kimlik ve reçete denetimleri olduğu gibi işler (KR083, KR084, KR088, KR089, KR093, KR095, KR098, KR099). Paket N bunlara **ek** denetim getirir; gevşetme yok.

| | Kural | Nerede |
|---|---|---|
| **Şema** | `stk_hareket.havuz`, `uretim.tur` (varsayılanlı sütun ekleme). `stk_stok`, `stk_eski_varyantlar_g`, `stk_bakiye_json`: `miktar` = satış, `numune_miktar`, `toplam_miktar` | kurulum |
| **N1** | `havuz = 'numune'` yalnız mamul ürününde | `stk_hareket` BEFORE INSERT tetiği |
| **N2** | Üretim fişinde mamul girişi: numune emri → `numune`, normal emir → `satis`. Uyumsuzsa bütün fiş reddedilir (tek işlem) | aynı tetik (fiş türü + `uretim.tur`) |
| **N3** | `numune` satırı sipariş / kalem / rezervasyon bağı (`siparis_id`, `kalem_id`, `rezervasyon_siparis_id`) taşıyamaz. Satış / sipariş teslim fişinde `numune` çıkışı yok. Böylece karşılama ve fazla teslim hesapları numuneyi hiç görmez | aynı tetik |
| **N4** | `numune` havuzuna yazan yalnız üç yol: numune emrinin mamul girişi, Transfer aktarımı, iptal. Sayım, manuel, açılış, satış yazamaz | aynı tetik |
| **N5** | Aktarım: iki satır, aynı varyant, eşit ve ters miktar, açıklama dolu. Numune bakiyesi varyant kilidiyle (`for update`) okunur ve `n`'den az olamaz. Çift basış: istek anahtarı (mevcut `istek` sütunu) | `fis_kes` içinde `Transfer` doğrulaması ya da ayrı `stk_numune_aktar(p)`; **tek işlem** |
| **N6** | Geri alma: numune üretim fişinin iptali numune bakiyesini eksiye düşürecekse (mal aktarılmış) ret: "önce aktarımı geri alın". Emsal: çek KR008 "Çekin daha yeni işlemi var — önce son işlemi geri alın". Aktarımın iptali satış bakiyesini eksiye düşürecekse (aktarılan mal satılmış) için bkz. A2 | `stk_fis` iptal tetiği / `fis_iptal` |
| **N7** | `uretim.tur` değişmez (KR052 gibi, koşulsuz). Numune emri `rezervasyon_siparis_id` taşıyamaz | `uretim` tetiği |
| **N8** (isteğe bağlı) | Geliştirme kartı sipariş kalemine / satış fişine giremez | `siparis_kalemleri` / fiş tetiği; ürün durumu sütunu gerektirir |
| **Gece denetimi** | `fis_gece_denetimi`'ne numune bakiyesi ≥ 0 ve "numune satırının bağı yok" eklenir | denetim |
| **Eski istemci** | Paket N, `stk_ayar.min_istemci_surum`'u numuneyi bilen sürüme yükseltir. Neden: eski istemci hareketleri havuz ayırmadan toplar ve numuneyi satılabilir sanar. Geri dönüş istemcisi de numuneyi bilen bir sürüm olmalı (geri dönüş sürümü adaydan büyük kuralı korunur) | kurulum |

**Tetik mi, `fis_kes` mi?** `fis_kes` fiş defteri paketinin (`fis-defteri.sql`) işlevi ve birçok geri dönüş dosyası onu yeniden tanımlıyor. Havuz kurallarını `stk_hareket` / `stk_fis` tetiklerine koymak, `fis_kes`'i yeniden tanımlamadan her yazma yolunu (`stk_yaz`, `fis_kes`, `fis_tek_kes`) aynı anda kapsar. Aktarım işlevi (N5) ayrıca yazılır. Son karar uygulama aşamasında, `fis_kes` akışı ayrıntılı okunduktan sonra.

**Geri dönüş dosyası:**
- Sütunlar kalır, görünümler eski tanıma döner.
- Numune hareketi varken görünüm eski tanıma dönerse numune satış stoğunda görünür. Bu yüzden geri dönüş önce numune bakiyesini **listeler**, kullanıcı kararı olmadan aktarmaz.

## 5. Akış (uçtan uca)
1. **Kart:**
   - Model için kart yoksa Modelhane'den geliştirme kartı açılır.
   - Varyantlar ve reçete kart ekranında kimlikle kurulur, reçete onaylanır.
2. **Emir:** Üretim › Yeni üretim › **Numune** › kart / renk / beden / adet. Sunucu emre `tur = numune` ve kimlikleri yazar.
3. **İş verme ve teslim:** normal akış.
   - Tüketim reçete bağıyla gider ve R denetimlerinden geçer.
   - İşçilik cariye / bölüme yazılır.
   - Kısmi teslim ve tamir aynı.
4. **Son adım:** mamul girişi `havuz = numune` ile yazılır (N2). Satış stoğu değişmez, numune sütunu artar.
5. **Maliyet:** emir bağlı hareketlerden ve işçilikten hesaplanır, normal emirle aynı. Numune stoğunun değerlemesi için A3.
6. **Satışa aktar:** TRF fişi, `−n` numune / `+n` satış, tek işlem.
   - Toplam aynı.
   - Satış ekranları malı ancak bundan sonra görür.
7. **Geri alma:**
   - Teslim geri alındığında mamul numune havuzundan çıkar. Aktarılmışsa N6 durdurur.
   - Aktarım geri alındığında fişin iptaliyle iki satır ters döner.

## 6. Eski kayıtlar ve hızlı numune yolu
- **Eski atölye numune emirleri** (`urun_id` boş, `ek.numuneMi`):
  - **Dokunulmaz.** Geçmişe tahminle tüketim ya da mamul girişi yazılmaz.
  - Liste ve karar 138 ile (RİSK bölümü).
  - Yeni istemcide açık olanların teslimi açıklayıcı iletiyle durur: "Eski numune emri — ürün kartına bağlı yeni numune emri açın". Emir silinebilir veya iptal edilebilir; silinirse çöpe gider.
  - Tamamlanmış olanlar raporlarda "eski numune (tüketimsiz)" olarak işaretli görünür.
  - Eski sanal ürün yolu (`uretimUrunu` sanal dalı) yalnız bu emirlerin **görüntülenmesi** için kalır; yeni emir bu dalı kullanmaz.
- **Hızlı numune yolu (NUM fişi):**
  - Önerim: **yeni kayıt kapatılır**. Düğmenin yerine "Numune üretimi aç" konur ve üretim formuna yönlendirir. Böylece tek yol kalır; numune emir kaydı, maliyeti ve stoğu olmadan üretilmez.
  - Geçmiş NUM fişleri aynen kalır, fiş listesinde görünür ve geri alınabilir.
  - Modelcinin elinde yapılan tek ayaklık numune için bkz. A5.
  - Hızlı yolun hiç kapatılmaması da seçilebilir (A1). O durumda mamul girmediği ve işçilik yazmadığı açıkça belirtilir.
- **Model reçeteleri:** kart bağlanana kadar modelde kalır. Bağlanınca karta taslak olarak kopyalanır; kimlikleri tamamlanmadan onaylanamaz (§2.5).

## 7. Test planı
**Sunucu (Paket N; yerel PG, LF ve CRLF, önce / sonra; geri dönüş sınaması dahil)**
- **N1–N4:**
  - hammaddeye numune satırı → ret;
  - normal emir numuneye giriş → ret; numune emri satışa giriş → ret;
  - numune satırında kalem / sipariş / rezervasyon → ret;
  - satış / sayım / manuel numuneye → ret.
- **N5:**
  - aktarım tam, kısmi ve bakiyeden fazla (ret);
  - farklı varyant, eşit olmayan miktar, açıklamasız → ret;
  - eşzamanlı iki aktarım (kilit) ve aynı istek iki kez → tek aktarım.
- **N6:**
  - aktarılmış numunenin teslim iptali → ret;
  - aktarım iptali → ters satırlar;
  - aktarılmış ve satılmış mal → A2 kararına göre.
- **N7:** tür değişikliği ve numune emrine rezervasyon → ret.
- **Görünümler:** `miktar` = satış, `numune_miktar`, `toplam_miktar`; portal "stokta" numuneyi saymaz.
- **Paket R:** `r-*-sina` takımları ve R17 tam takımı Paket N kuruluyken **değişmeden** geçer.
- **Eski istemci:** `min_istemci_surum` ile durur.

**İstemci (birim)**
- `urunHareketToplami` havuz ayrımı.
- Tutarlılık denetimleri (135, 160) yanlış fark üretmez.
- Kapılar: geliştirme kartı Normal türde seçilemez, Numune türde seçilebilir.

**Ekran (yerel PG; sunucu kayıtlarıyla)**
1. Modelden geliştirme kartı → varyant + reçete onayı → Numune emri.
2. İş Ver (verilen hammadde) → kısmi teslim (40, sonra 41) → tüketim reçete bağıyla, iki teslimin toplamı = tam teslim; işçilik cariye.
3. Son adım:
   - numune +n, satış aynı;
   - sipariş kartı "elde", sevkiyat "stoktakilerle doldur", Mamul Depo `serbest`, satış fişi uyarısı ve 081 "Stokta yok" engeli numuneyi **görmez**.
4. Satışa aktar:
   - satış +n, numune −n, toplam aynı;
   - tek TRF fişi;
   - ağ hatası ve yeniden deneme → tek aktarım.
5. Aktarım geri al → eski durum. Teslim geri al → numune −n. Aktarılmışken teslim geri al → N6 iletisi.
6. Koleksiyona al: aynı kart, numune stoğu ve geçmişi duruyor.
7. Eski numune emri (138 kurgusu): teslim açıklayıcı iletiyle durur, hiçbir şey yazılmaz.
8. Hızlı yol kapalı (A1 kararına göre).
9. Stok değeri, gün sonu ve finans raporlarında numune ayrı.

**Regresyon:** `yap.sh` temiz, `kosu.sh` bütün senaryolar AYNI. Normal üretim akışı ve Paket R ekran sınamaları (verilen satır, kutu yolları, barkod ret) değişmez.

## 8. Uygulama sırası (öneri; her adım ayrı onayla)
1. Paket N sunucu dosyaları + doğrulama ve etki sorgusu (salt okur): yerelde, ayrı dal.
2. İstemci (numuneyi bilen sürüm) + geri dönüş istemcisi (o da numuneyi bilir).
3. Canlıda sırasıyla, her biri ayrı açık onayla:
   - önce istemci yayını; havuz sütunu yokken numune türü kapalı kalır;
   - sonra Paket N kurulumu ve `min_istemci_surum`;
   - sonra numune türünün açılması.
4. Eski numune emirleri için 138 sonucuna göre ayrı karar.

## 9. Açık kararlar (kullanıcının)
| | Soru | Önerim |
|---|---|---|
| **A1** | Hızlı numune yolu (NUM) kapatılsın mı? | Kapatılsın; geçmiş kalsın |
| **A2** | Aktarılan mal satıldıysa aktarımın geri alınması (satış bakiyesi eksiye düşer) | Durdurulsun ("önce satışı geri alın"), N6 ile aynı ilke |
| **A3** | Numune stoğunun değerlemesi: maliyetle mi, satış fiyatıyla mı, değer dışı mı? | Maliyetle, ayrı satır |
| **A4** | Satış → numune ters aktarımı gerekli mi? | Şimdilik yok |
| **A5** | Yarım çift (0,5) numune üretim emrinde gerekli mi? | Üretim formu ve teslim girişinin kesirli adedi ölçülmeli; gerekiyorsa ayrı karar |
| **A6** | Geliştirme kartı için sunucu kuralı (N8) şimdi mi, sonra mı? | Sonra; önce istemci süzgeci |

## 10. Kapsam dışı
- R18 (bedenlere dağıtım).
- Eski numune emirlerine geçmiş tüketim yazılması.
- Canlı veri, `main`, `surum.json`, yayın, sunucu kurulumu.
