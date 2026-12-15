# 240 — A4 7-0b, ilk uygulama dilimi (7-0b-1) — PLAN (kod yok)

**Tarih:** 15 Aralık 2026. **Durum:** yalnız plan. Kod, SQL ve sınama yazılmadı. Okuma hakları hâlâ açık.
**Kapsam dışı:** canlı, main, yayın, sürüm kapısı ve ücret taşıma.
**Önkoşul:** 7-0a, ölçülen yazma koruması kapsamıyla yerelde kabul edilmiş olmalı (239 §6.10). Bu dilim o kabule dayanır, onu genişletmez.
**Dayanak:** 238 (plan, K-6/7-1…8), 239 (7-0a), kullanıcının 15 Aralık talimatı.

Bu belgede "seçim" diye işaretlenen her şey Claude'un önerisidir; kullanıcı kararı değildir. "Ölçülmedi" denen her şey ölçülmemiştir.

---

## 0. Kısa özet

7-0b-1 tek bir şeyi uçtan uca kanıtlar: **tek bir tablonun fiyat alanlarında** (`urunler.alis_fiyati`, `satis_fiyati`,
`fiyat_kurallari`) sunucu düzeyinde üç şeyin birlikte çalışması:

1. tam tablo yollarının sunucuda engellenmesi,
2. mali görme ve yazma yetkisi,
3. sözleşmeye uygun gerçek maskeli okuma.

Diğer alanlar ve tablolar bu desenle sonraki dilimlerde kapanır.

**Maaş bu dilimde kapanmaz, 7a'da kapanır** (§5). **İndirim, maliyet ve kâr bu dilimde yalnız envantere girer**; kapanışları 7c ve 7b'de
olur (§5).

---

## 1. Neden tek tablo, neden fiyat (seçim)

- `urunler` fiyat alanlarının üç özelliği var: (a) toplu okumada en çok okunan mali alandır, (b) 7-0a'nın en çok ölçülen tablosudur
  (g70a / b / c), (c) okuyan ekranlar çok ama yazan hesap az. Ücret alanlarında ise teslimde istemci hesabı var (238 §3.2) ve hesabın
  önce sunucuya taşınması gerekir.
- `proses_ucretleri` ve `ek.araProsesUcretleri` aynı satırdadır ama **7a'ya kalır**. Bu dilimde görünür kalırlar; maskelenmezler.
  Böylece satırda hem maskeli hem maskesiz mali alan bulunur. Bu bir sınama fırsatıdır: kısmi maskeyle yazma ölçülebilir.
- Önerilen sıra 238 §8 satır 1b ile aynıdır ("maskeli görünüm deseni tek tabloda kanıt").

## 2. Sunucuda tam tablo yollarının engellenmesi

### 2.1 Bugünkü durum (1.744.924, ölçüldü)
- İstemcide KR165 kapısı var (239 §6.9.5). Kapı yalnız istemcide çalışır; sunucuda bir karşılığı yoktur.
- Doğrudan REST ile yapılan tam satır yazması ya da toplu DELETE yetkiye bakılmadan geçer.
- `korumali_yaz` alan düzeyinde korur, ancak:
  - satır silmeyi kapsamaz;
  - Tanımlar'ın `birlestirme:false` PATCH'ini yalnız anahtar geri koyma tetikleyicisi (`a0_tanim_gizli_anahtar_koru`) karşılar.

### 2.2 DÜZELTME — istemci kapısının gerçek kapsamı
**239 §6.9.5'te eksik yazılmıştı; bu turda kaynakta doğrulandı.**
- `tamTabloYoluEngeli`, `gizlilikEtkinMi()` açıkken **tabloya bakmaz**. `topluSilmeIzni` taşıyan her tablo yazmasını kapatır.
- Bugün bu izni kullanan yollar:
  - çöp boşaltma (`077-cop.jsx:180`, `cop` tablosu);
  - ad değiştirme (`082-ad-degistir.jsx:89,150,321`, `urunler` — varyant satırları ad değişince silinip yeniden yazılır);
  - mamul renk kodlaması (`100-app.jsx:4012`, fişsiz eski yol);
  - veritabanı sıfırlama (`100-app.jsx:3339`);
  - yedekten geri yükleme (`093`).
- **Sonuç:** maskeleme açıldığında çöp boşaltma ve ad değiştirme de KR165 ile durur.
- Bugün maskeleme kapalı, bu yüzden davranış değişmedi; ölçümler bunu doğruluyor (kosu.sh 285 AYNI, 239 §6.10.3). Ama 7-0b etkinleşince bu yollar
  işlevsel kısıt olur. Bu durum **çözülmüş sayılmaz**; 7-0b-1 kapsamına girer (§2.3 madde 4).

### 2.3 Öneri (seçim)

| # | Ne | Nasıl | Neden |
|---|---|---|---|
| 1 | **Sunucu gizlilik bayrağı** | Tek satırlık ayar, örneğin `mali_gizlilik(tablo, alan, etkin)`. Yalnız Yönetici değiştirir; açma ve kapama günlüğe yazılır. İstemci bayrağı okumadan maskeleme başlamaz. | Gizliliğin tablo tablo açılması (K-14). İstemcinin "gizlilik etkin" bilgisi sunucudan gelsin; bugün ilk `gizli_alanlar` görülünce öğreniliyor |
| 2 | **Satır silme koruması** | `urunler` üzerinde BEFORE DELETE tetikleyicisi. Bayrak etkinken silen kişi satırın gizli alanlarını göremiyorsa satır yalnız çöpe taşınabilir ve bu sunucu işleviyle olur; doğrudan DELETE açık retle reddedilir (yeni kod, seçim: KR166). Yönetici ve görme yetkilisi bugünkü gibi siler. | Satır silmek gizli değeri de yok eder (238 §2.2). Satır düzeyinde koruma bu yolu kapatmıyordu |
| 3 | **Toplu silme sunucu kilidi** | Bayrak etkinken, Yönetici olmayan bir oturumun tek deyimde N'den çok satırı sildiği DELETE reddedilir (deyim düzeyi tetikleyici, geçiş tablosuyla sayım; N seçim, istemcinin `topluSilmeEngeliMi` eşiğiyle aynı). | İstemcideki toplu silme kilidinin sunucu karşılığı. Eski ya da değiştirilmiş istemci bu kilidi atlayamaz |
| 4 | **İstemci kapısının daraltılması** | KR165 yalnız (a) bayrağı etkin bir tabloya yapılan tam tablo yazmasında, (b) o yazma ana satır silecek ya da gizli alanı değiştirecekse devreye girsin. Ad değiştirmede ana satırlar `korumali_yaz` ile alan düzeyinde gider, yalnız gizli olmayan varyant satırları silinir; bu yol açık kalabilir. Çöp boşaltma `cop_bosalt(gun)` sunucu işlevine taşınır. | §2.2'deki işlevsel kısıt. Kapıyı gevşetmek değil, doğru yere koymak: koruma sunucuya geçtiği ölçüde istemci kapısı daralır |
| 5 | **Yedek geri yükleme ve sıfırlama** | Bayrak etkinken yalnız Yönetici yapabilir. Sunucu ayrıca, yedekteki gizli alan değeri ile sunucudaki güncel değer farklıysa satır başına açık bildirim üretir ve yazmaz (seçim; "yedekteki eski fiyat güncel fiyatı ezmesin"). | Kullanıcı kararı: "koruma hazır değilse bu yollar açıkça kapalı kalsın." 7-0b-1'de koruma tam değil; bu yüzden Yönetici dışında kapalı |
| 6 | **Tanımlar `birlestirme:false`** | Bu dilimde değişmez; `tanimlar` maskelenmez (fiyat grupları 7c'de, maaş 7a'da). İstemci kapısı aynen kalır. | Kapsamı tek tabloda tutmak |

**Kabul ölçütleri (yerel PG; rol rol):**
- Yetkisiz rolün REST DELETE'i: bir satır → KR166; çok satır → toplu kilit. Satır sayısı değişmez.
- Aynı yollar Yönetici ve görme yetkilisiyle çalışır.
- Yedek geri yükleme Yönetici dışında reddedilir. Yönetici'de, eski yedekteki fiyat güncel fiyatı ezmez.
- Ad değiştirme ve çöp boşaltma maske etkinken çalışır (§2.2 düzeltmesinin kapanışı), gizli değer kaybı 0.
- Eski istemci (1.744.923) ile aynı ölçümler yapılır. Beklenen: sunucu kilidi eski istemciyi de durdurur.

## 3. Mali görme ve yazma yetkileri

**Anahtarlar** (238 §1; adlar hâlâ kullanıcı onayına açık):

| İzin | Bu dilimde açtığı alan |
|---|---|
| `gor.alis` | `urunler.alis_fiyati` |
| `gor.satis` | `urunler.satis_fiyati`, `urunler.fiyat_kurallari` |

`ucret.gor` var ama bu dilimde kullanılmaz (7a). `gor.cari` bu dilimde doğmaz (7b).

- **Sunucu:** `gorebilir(alan text)` — `security definer` ve `stable`; `tanimlar.kullanicilar[].yetkiler`'i okur (`stk2_yetki` deseni).
  Yönetici her şeyi görür. İzin yoksa görmez; varsayılan ret.
- **Atama:** izinler kapalı doğar; Yönetici açıkça atar (K-6/7-1). Eski `finansRaporlari` anahtarından türetme yapılmaz.
  - İstemci yetki ekranına iki satır eklenir.
  - Geçiş anında Yönetici'ye kullanıcı × izin tablosu gösterilir; bu ekran dilimin parçasıdır.
  - Geçiş gününün planlanması ise yayın kararıdır, bu dilime girmez.
- **Yazma yetkisi** (238 §2.2 tablosu; K-14: görme şartı okuma geçişiyle, tablo tablo):
  - Bayrak etkinken `gorebilir` sonucu false olan kullanıcı gizli alanı farklı bir değerle ya da açık null ile yazarsa açık ret alır
    (yeni kod, seçim: KR167). Satır yazılmaz.
  - Alan gönderilmemişse eski değer korunur (7-0a).
  - Bu kural `korumali_yaz`'a ve doğrudan REST yazmasını yakalayan BEFORE UPDATE / INSERT tetikleyicisine birlikte girer.
  - Yeni satır (INSERT): yetkisiz kullanıcı fiyat veremez, alan boş doğar (238 §2.2).
- **K-6/7-3 bağlantısı:** fiyat önerisi bu dilimde sunucuya taşınmaz. Yetkisiz kullanıcı fiş ve siparişte fiyatı görmez; öneri gelmez ve
  açık ileti gösterilir; sessizce 0 yazılmaz.
  - Ölçüt: yetkisiz kullanıcının kestiği fişte fiyat alanı **ya boş ve uyarılı ya da işlem durur**; 0 yazılmaz.
  - Sunucu fiyat önerisi işlevi 7c'nin işidir.

**Kabul ölçütleri:**
- `gorebilir` dört rolle ölçülür (Yönetici, ikisi, yalnız `gor.alis`, hiçbiri).
- Yetkisiz kullanıcının alış fiyatını değiştirmesi: REST ve RPC yolunun ikisi de KR167 verir.
- Yetkili kullanıcının değiştirmesi yazılır; yetkili kullanıcının açık temizlemesi (null) yazılır.
- 7-0a'nın Y / YC / YU yarışları bayrak etkinken yeniden koşulur; kayıp 0.

## 4. Gerçek maskeli okuma (sözleşmeye uygun)

**Sözleşme** (239 §6.9.6): gizli değer çıplak `null` olarak dönmez. Alan kaldırılır ve satır `gizli_alanlar` listesini taşır. Gerçek
`null` yalnız açık temizleme demektir.

**Seçilen yol** (seçim; 238 §2.1'deki "maskeli görünüm" önerisinden bilerek ayrılır):
- **Neden görünüm değil:** SQL görünümünde sütun her satırda vardır. Gizli alanı kaldırmak mümkün değildir; ancak `null` verilebilir, bu da
  sözleşmeyi bozar.
- Bu yüzden okuma bir sunucu işleviyle yapılır: `urunler_oku(p_sonra timestamptz default null)`.
  - Dönüş jsonb dizisidir.
  - Her satırda yetkisiz alanlar `jsonb - 'alis_fiyati'` ile çıkarılır ve `gizli_alanlar` eklenir.
- `authenticated`'ın `urunler` taban tablosundaki `select` hakkı bayrak etkinken kaldırılır.

**Bu yolun dokunduğu yerler** (her biri ayrı ölçüt):
1. **Toplu okuma** (`045-oku.jsx`): `urunler` için REST `select=*` yerine işlev kullanılır.
   - Sayfalama işlevin içinde yapılır.
   - Performans bugünkü toplu okumayla karşılaştırılır (151'deki ölçüm deseni) — **ölçülmedi**.
2. **Değişiklik dinleme** (`047`): aynı işlev `p_sonra` ile çağrılır. Realtime yükü satır içeriği taşıyorsa (taşıyıp taşımadığı
   **ölçülmedi**) fiyat sızar; bu yüzden dinleme yalnız "değişti" bilgisini almalı ve içerik işlevden okunmalı.
3. **Yan kanallar** (238 §5, kullanıcı kuralı: "aynı dilimde kapanmazsa kabul edilmez"):

   | Kanal | Ne yapılır |
   |---|---|
   | `cop` | `urunler` kopyalarında fiyat anahtarları aynı işlevle süzülür |
   | `silinen_arsiv` | Okuma yalnız Yönetici'ye |
   | IndexedDB okuma önbelleği ve günlük yedek | Kullanıcıya bağlanır; maskeleme ilk açıldığında tek seferlik temizlik yapılır (238 §7) |
   | Excel özeti | Yalnız Yönetici |
   | Fiyat listesi, rapor Excel'i, yazdırma | Maskeli veriden üretilir; sınanır |
   | Gün sonu | K-6/7-8 uygulanır: deneme gönderimi yalnız Yönetici; içerik alıcının izinleriyle süzülür |

4. **Ekranlar:** gizli alan "—, yetkiniz yok" gösterir; 0 gösterilmez.
   - İzlenecek yerler: ürün kartı, fiyat listesi (157), hammadde maliyeti (`015:2467`), fiş fiyat önerisi, sipariş, gün sonu ekranı.
   - Her ekran için yetkisiz kullanıcıyla tarayıcı sınaması yapılır (ekran sınaması `a7b1-ekran.js`, seçim).
5. **Eski istemci** (K-12): taban `select` kalkınca eski istemci `urunler`'i okuyamaz (42501) ve açılışta kilitlenir ya da boş görür.
   - Yerelde ölçülür.
   - Etkinleştirmenin önkoşulu sürüm kapısıdır; o kapı **yayın kararıdır, bu dilime girmez**.

**Kabul ölçütleri:**
- Yetkisiz rol REST ile `urunler`'den fiyat alamaz: hem taban tablo hem işlev denenir; ayrıca `cop`, arşiv ve dinleme denenir.
- Yetkili rol değeri alır.
- Yetkisiz kullanıcı okuyup geri yazdığında değer değişmez (7-0a ölçütü bayrak etkinken).
- IndexedDB dökümünde, günlük yedekte, Excel'de, yazdırmada ve gün sonu içeriğinde gizli değer sayısı 0'dır.
- A1–A4 takımları, ilgili ekran sınamaları ve `kosu.sh` AYNI çıkar; bilinçli değişiklikler gerekçesiyle yazılır.

## 5. Maaş ile indirim / maliyet / kâr — hangi dilimde kapanır

| Konu | Bugün | 7-0b-1'de | Kapanacağı dilim | Neden orada |
|---|---|---|---|---|
| **Maaş okuma gizliliği** (`tanimlar…personel[].maas`) | Herkese açık (`tanimlar` tek satır, `using(true)`) | Değişmez | **7a** | K-6/7-7: maaş **ayrı tabloya** taşınır, `tanimlar` taban okuması kapanır. Aylık maaş tahakkuku istemcide herhangi bir oturumda hesaplanıyor (`100-app.jsx:3579-3612`); bu hesap sunucuya taşınmadan maaşı görmeyen oturum tahakkuku bozar |
| **Maaş yazma yetkisi (B6)** | Sunucuda yetkiyle korunmuyor; b3a2 `bolumler`'i atlıyor. 7-0a yalnız gönderilmeyen anahtarı geri koyuyor | Değişmez | **7a** (seçim) | K-14: görme ve yazma şartı okuma geçişiyle, tablo tablo. **Seçenek:** kullanıcı isterse B6 yazma reddi (`ucret.gor` yoksa farklı maaş değeri → ret) 7a'yı beklemeden ayrı küçük bir dilimde açılabilir. Bedeli: bugün maaşı düzenleyen ama `ucret.gor` izni olmayan kullanıcılar durur — bu kişiler **ölçülmedi** |
| **İndirim** | Ayrı alan olarak tutulmuyor. Site talebinde ve siparişte birim fiyata işleniyor (`325-siparis.jsx:988-997`); yüzde sipariş notuna metin olarak yazılıyor (`:1004`). Fiyat listesinde toplu zam / indirim (`157`) yalnız hesap aracı | **Envanter:** canlı veri biçimi yerel kopyada ölçülür; notlardaki "İndirim %" metinleri sayılır (salt okur sorgu yazılır, çalıştırılmaz) | **7c** (fiyat) | İndirim fiyatın türevidir; birim fiyat gizlenince indirimli fiyat da gizlenir. Nottaki yüzde K-6/7-4 kuralıyla yetkisizden gizlenir (metin değişmez) |
| **Maliyet** | Çoğu türetilmiş: alış fiyatı + işçilik + reçete (`015:2467`, `156`, `160`). Kartta saklanan bir maliyet alanı var mı **ölçülmedi** (`078-fisyaz.jsx:221` "son alış / maliyet `ek` içinde") | **Envanter:** `urunler.ek` ve `stk_hareket.ek` içinde saklanan maliyet anahtarları yerel kopyada ölçülür | Alış kısmı **7c**, işçilik kısmı **7a** | Türetilmiş değer, kaynak alanların en dar iznini ister (seçim: hem `gor.alis` hem `ucret.gor`). Saklanan bir maliyet anahtarı çıkarsa 7-0a korumasına da eklenir |
| **Kâr** | Türetilmiş: ürün kartında kâr ve kâr marjı (`160-urunkarti.jsx:796,1808`); kâr-zarar ve bölüm verimi (`247`, `015:2261-2386`) maaş ve ücret içeriyor. `product.karMarji` (`160:5832`) kartta saklanıyor olabilir | **Envanter:** `karMarji` saklanıyor mu ölçülür | Ürün kartı kârı **7c**; kâr-zarar ekranı **7a + 7b** (maaş + cari) | Kâr, satış ve maliyetin türevidir. Kâr-zarar ekranı maaş ve cari tutarlarına dayandığı için o iki dilim kapanmadan gizlenemez |
| **Fiş indirim / toplam / KDV** | `stk_fis.tutar / kdv / kur` herkese açık | Değişmez | **7b** | K-6/7-5: fiş toplamı `gor.cari` **ve** ilgili fiyat izni ister |

**Kısaca:** maaş 7a'da kapanır. İndirim ve ürün kartı kârı 7c'de kapanır. Maliyet 7c ile 7a arasında paylaşılır. Kâr-zarar ve fiş tutarı
7a ile 7b'de kapanır. 7-0b-1 bunların hiçbirini kapatmaz; yalnız üç envanteri ölçer (indirim notu, saklanan maliyet ve marj anahtarları,
`stk_hareket.ek`).

## 6. Yapım sırası (öneri) ve dilim dışı kalanlar

**Yapım sırası:**
1. Önce ölçüm (yerel kopya):
   - envanterler (§5);
   - realtime yükünün içeriği;
   - toplu okumada işlev ile REST karşılaştırması;
   - eski istemci + taban `select` kapalı durumu.
2. Sunucu: bayrak, `gorebilir`, tam tablo tetikleyicileri (§2), yazma yetkisi (§3), `urunler_oku` (§4) ve geri alma betiği.
3. İstemci: okuma yolu, ekran gösterimi, KR165 daraltması, yan kanallar, önbellek bağlama.
4. Sınamalar, ardından tüm regresyonlar.

**Dilim dışı:**
- canlı, main, yayın, sürüm kapısı, ücret taşıma;
- `tanimlar` ayrıştırması;
- 7a, 7b, 7c ve 6;
- sunucu fiyat önerisi;
- cari, üretim ve sipariş tablolarının maskelenmesi.

## 7. Açık riskler ve sorular (kullanıcıya)

1. **Okuma yolu:** sunucu işleviyle okuma, 238 §2.1'deki "maskeli görünüm" kararından ayrılıyor. Neden §4'te. Onay gerekir.
2. **Sunucu gizlilik bayrağı:** Yönetici açar. Açma işinin yayından ayrı bir işlem olup olmadığı yayın kararıdır.
3. **B6 maaş yazma reddi:** 7a'yı bekleyecek mi (öneri), yoksa öne mi alınacak?
4. **KR166 / KR167 kodları ve toplu silme eşiği N:** seçimdir.
5. **Eski istemcinin taban okuma kapanınca açılamaması:** sürüm kapısı olmadan bayrak açılmamalı. Bu, 7-0b-1'in yerel kabulünden sonra
   ayrı bir karardır.
