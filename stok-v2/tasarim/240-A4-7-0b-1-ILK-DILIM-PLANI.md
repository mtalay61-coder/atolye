# 240 — A4 7-0b, ilk uygulama dilimi (7-0b-1) — PLAN (kod yok)

**Tarih:** 15 Aralık 2026. **Durum:** yalnız plan. Kod, SQL ve sınama yazılmadı. Okuma hakları hâlâ açık.
**Kapsam dışı:** canlı, main, yayın, sürüm kapısı ve ücret taşıma.
**Önkoşul:** 7-0a, ölçülen yazma koruması kapsamıyla yerelde kabul edilmiş olmalı (239 §6.10). Bu dilim o kabule dayanır, onu genişletmez.
**Dayanak:** 238 (plan, K-6/7-1…8), 239 (7-0a), kullanıcının 15 Aralık talimatı.
**Güncelleme (15 Aralık, ikinci tur):** 7-0a yerelde kabul edildi (239 §6.11). Kullanıcı: dilim ürün alış/satış fiyatıyla sınırlı;
maskeli okuma işlevi kullanılabilir, **ama taban tablo, eski görünüm ya da başka bir uçtan aynı fiyat okunabiliyorsa gizlilik sağlanmış
sayılmaz.** Netleştirmeler §8–§10, soruların önerili hâli §11, ilk yerel uygulamanın kabul ölçütleri §12. **Kod henüz yazılmadı.**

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


---

## 8. Kaynak taraması — aynı fiyatın okunabildiği yerler (den210_m70a + 1.744.924 kaynağı, 15 Aralık)

Kullanıcı kuralı: aynı fiyat başka bir yoldan okunabiliyorsa gizlilik yok. Tarama sunucu şemasında (izinler, ilkeler, görünümler,
`security definer` işlevler, tetikleyiciler) ve istemci kaynağında yapıldı. **Canlıda bakılmadı**; liste yerel kopyaya göredir.

| # | Yer | Ne içeriyor | Bugün kim okur | Bu dilimde |
|---|---|---|---|---|
| Y1 | `urunler` taban tablo | `alis_fiyati`, `satis_fiyati`, `fiyat_kurallari` | her `authenticated` (ilke `using(true)`, SELECT/INSERT/UPDATE/DELETE hakkı) | KAPANIR (§10) |
| Y2 | `silinen_arsiv` | `arsive_kopyala_silinen` tetikleyicisi silinen her satırı `to_jsonb(OLD)` ile **fiyat dahil** kopyalar | her `authenticated` (SELECT) | KAPANIR |
| Y3 | `cop` | çöpe atılan ürünün tam kopyası (istemci yazar; `132-cop-icerik` fiyatı gösterir) | her `authenticated` (ALL) | KAPANIR |
| Y4 | `gunluk` | 025 değişim özeti `alisFiyati` / `satisFiyati` için **eski → yeni değeri metin olarak** yazar (`025-veri-fark.jsx:62`) | her `authenticated` (ALL) | KAPANIR (yeni kayıt + okuma; §11 S-8) |
| Y5 | `portal` / `site_modeller` (anon, müşteri kodu ile) | müşterinin fiyat grubuna göre **satış** fiyatı (`fiyat_kurallari` → `satis`) | portal kodunu bilen | BİLİNÇLİ İSTİSNA önerisi (§11 S-7); alış fiyatı dönmez (kaynakta yok, sınanacak) |
| Y6 | `herkese_acik_vitrin` (anon) | ad, renk, çeviri; kaynakta fiyat alanı yok | herkes | sınanır (fiyat 0 beklenir) |
| Y7 | işlem belgeleri: `cari_hareketleri` / `cariler` hareket kalemleri `ek.birimFiyat` (`078-fisyaz.jsx:225`), `sonAlisFiyatlari` (075:1040), `siparis_kalemleri.fiyat`, `stk_fis` | gerçekleşen **alış** ve **satış** birim fiyatı — çoğu zaman kart fiyatıyla aynı değer | her `authenticated` | **KAPANMAZ** (7b / 7c) → §9.4 |
| Y8 | yerel kopya (IndexedDB, `depo-koprusu.js`) | `stok:items`, `cop:data`, `bekleyen:yazma`, günlük yerel yedek | **firma başına**, kullanıcı başına DEĞİL | KAPANIR (§9.1) |
| Y9 | bellek (React durumu) | çıkışta `kullaniciCikisYap` (100:4861) stok durumunu silmez | aynı sekmede sonraki kullanıcı | KAPANIR (§9.1) |
| Y10 | dışa aktarım: Excel özeti (093:347 "Alış Fiyatı / Satış Fiyatı"), fiyat listesi (157), yazdırma (275:20), gün sonu (264:55 + sunucu gün sonu işlevi) | kart fiyatı | ekrana erişen herkes; gün sonu alıcıları | KAPANIR (§9.1) |
| Y11 | eski görünümler `modeller`, `varyantlar`, `stk_stok`, `stok_hareketleri`, `siparisler_okuma` | taranan sütunlarda kart fiyatı yok; `stok_hareketleri.ek` ve `siparisler_okuma.ek` içeriği **ölçülmedi** | her `authenticated` | ölçülür; fiyat çıkarsa kapanır |
| Y12 | realtime yayını | yerelde `urunler` yayında değil; canlıda **ölçülmedi** | — | ölçülür (canlı ölçümü ayrı onay) |

**Sonuç:** Y1–Y6 ve Y8–Y12 bu dilimin işi. **Y7 bu dilimde kapanmaz.** Bu yüzden 7-0b-1 sonunda "ürün fiyatı gizli" denmez (§9.4).

## 9. Üç netleştirme

### 9.1 Fiyatın stok kartı dışındaki kopyaları (açılış verisi, arşiv, yerel kopya, dışa aktarım)

İlke (seçim): **yetkisi olmayan oturuma gizli değer hiç ulaşmaz.** Kopyalar kaynağında süzülür, sonradan silinerek değil. Sunucudan
maskeli gelen veri cihazda da maskeli durur; yerelde fiyat yalnız fiyatı görebilen kullanıcının kopyasında bulunur.

- **Açılış verisi (090 `useAcilisYukleme`, 045 toplu okuma):**
  - `urunler` yalnız `urunler_oku` ile gelir (Y1).
  - 090 iki durumda yerel kopyayı esas alır: bulut okunamazsa ve bekleyen yazma defterinde kayıt varsa. O kopya **başka bir kullanıcının**
    (ör. Yönetici'nin) tam kopyası olabilir. Bu yüzden yerel kopya sahip etiketi taşır: firma + kullanıcı kimliği + görme izinlerinin
    özeti (`gor.alis` / `gor.satis`).
  - Etiket uymazsa mali alan taşıyan anahtarlar (`stok:items`, `cop:data`) **kullanılmaz ve silinir**; açılış buluttan yapılır. Bulut da
    okunamazsa çevrimdışı kilit zaten devrededir (v1.557, gevşetilmez).
  - Başka sahibin bekleyen yazması bu kullanıcı adına gönderilmez ve gösterilmez (304'teki sahiplik deseni). Silinmez de; sahibi
    döndüğünde gönderilir. **Bu, Jut korumasını gevşetmez.**
- **Arşiv:**
  - `silinen_arsiv` (Y2) bayrak etkinken yalnız Yönetici okur. Öteki roller için `tablo='urunler'` satırları aynı maskeleme işleviyle
    okunur (seçim; arşiv ekranı bugün yalnız sayım yapıyor, 078-bulut-sayim:136).
  - `cop` (Y3): okuma `cop_oku()` ile; `urunler` kopyalarında gizli anahtarlar çıkarılır ve `gizli_alanlar` eklenir. Çöpe yazma da sunucuya
    geçer (§9.2), çünkü maskeli bir oturumun yazdığı kopya fiyatsız olur ve geri yüklemede fiyat kaybolur.
  - Pasif (arşivlenmiş) ürünler aynı `urunler` satırıdır; ayrı yol yok.
  - 130 arşiv dönüşü istemci KR165 kapısında kalır (değişmez).
- **Yerel kopya ve bellek (Y8, Y9):**
  - Sahip etiketi (yukarıda).
  - Bayrak ilk etkinleştiğinde her cihazda bir kez mali anahtarlar temizlenir (238 §7).
  - **Kullanıcı değişiminde** (çıkış, otomatik çıkış, başka kullanıcıyla giriş) uygulama durumu sıfırlanır: sayfa yeniden yüklenir ve yerel
    kopya etiketle denetlenir. Bugün `kullaniciCikisYap` jetonu ve oturum anahtarlarını siliyor, stok durumunu silmiyor.
  - Günlük yerel yedek ve indirilen yedek o anki bellekten üretilir. Yetkisiz kullanıcıda fiyatsızdır ve `gizli_alanlar` işaretini korur.
    Böyle bir yedekle geri yükleme fiyatı silmez (7-0a + §2.3/5).
- **Dışa aktarım (Y10):**
  - Excel özeti, fiyat listesi, yazdırma ve gün sonu ekranı maskeli bellekten üretilir.
  - Gizli alan hücrede **"gizli"** yazar; 0 ya da boş yazılmaz (sözleşme: gizli ≠ 0 ≠ null).
  - Sunucu gün sonu işlevi (`supabase-gun-sonu-fonksiyonu.ts`) servis anahtarıyla her şeyi görür. Fiyat içeren bölümler **alıcının**
    izniyle süzülür, izni yoksa bölüm çıkar (K-6/7-8). Deneme gönderimi yalnız Yönetici yapar.
  - Bu işlev üretilen bir dosyadır; değişirse kullanıcı Supabase'e yeniden yapıştırır. Bu ayrı bir onaydır ve canlı kapsam dışıdır;
    yerelde yalnız rapor çekirdeği sınanır.
- **Günlük (Y4):**
  - Yeni kayıtlarda fiyat alanları için değer yazılmaz, yalnız "alış fiyatı değişti" yazılır (025 `deger:false`).
  - Geçmiş kayıtlar **otomatik düzeltilmez**. Okuma tarafı §11 S-8'deki karara bağlıdır.

### 9.2 Çöp boşaltma ve ad değiştirme — dar sunucu işlemleri (mali alanlara dokunmadan)

Ortak kural (seçim): bu işlevler `urunler` fiyat sütunlarını **güncelleme listesine hiç almaz**. Ayrıca bir denetim tetikleyicisi, işlev
yolundan gelen UPDATE'te `alis_fiyati`, `satis_fiyati` ve `fiyat_kurallari` değerlerinin `IS NOT DISTINCT FROM` ile aynı kaldığını doğrular.
Değer değişirse açık ret verir. İstemci KR165 kapısı bu iki yol için devreden çıkar, çünkü artık tam tablo yazması yoktur.

| İşlem | Bugün | Önerilen sunucu işlemi | Mali alan |
|---|---|---|---|
| **Çöp boşaltma** (077:165) | Yönetici kontrolü istemcide; `cop` tablosu `topluSilmeIzni` ile tam yazılır | `cop_bosalt(p_en_az_gun int)`: Yönetici sunucuda denetlenir; yalnız `cop` satırlarını, sunucu sabiti `COP_EN_AZ_GUN`'dan eski olanları siler; yalnız silinen sayıyı döndürür, içerik döndürmez | `urunler`'e hiç dokunmaz. Silinen `cop` satırı `silinen_arsiv`e gider; arşiv §9.1'e göre kısıtlıdır |
| **Ürünü çöpe taşıma / geri yükleme** | istemci kopyayı belleğinden yazar (maskeli oturumda fiyatsız kopya) | `urun_cope_tasi(id, beklenen_surum)`: kopyayı sunucu **tam satırdan** alır. `coptan_geri_yukle(cop_id)`: aynı kimlikte kayıt varsa ret (bugünkü kural); yoksa tam satırı geri koyar | değer sunucuda taşınır; yetkisiz oturum fiyatı görmez, kaybetmez |
| **Ölçü (beden) adı** (082 `olcuAdDegistir`, `tanimsizOlcuCevir`) | bütün `urunler` satırları + varyantlar bellekten yeniden yazılır; varyant satırları silinip yeniden eklenir | `urun_olcu_ad_degistir(p jsonb {olcu_id \| eski_ad, yeni_ad})`: tek işlem, satır kilidiyle; varyant ve beden adlarını **yerinde UPDATE** eder (silme yok). `fiyat_kurallari` içindeki `kapsam:"beden"` kurallarının **yalnız ad/kimlik başvurusunu** günceller, fiyat değerini değiştirmez | değerler aynı kalır (ölçüt: kural fiyatları ve sütunlar bayt bayt eşit) |
| **Hammadde renk adı** (082 `hammaddeRenkAdDegistir`) | tanım kısmı zaten sunucuda (`tanim_renk_ad_degistir`, B1); ardından `urunler` tam yazılıyor (082:321) | `tanim_renk_ad_degistir` genişletilir ya da yanına `urun_renk_ad_degistir` gelir. Aynı desen: variants, `renkResimleri` anahtarları, reçete, hareket ve harici barkod adları yerinde güncellenir | aynı |
| Sipariş / üretim / koli / rezervasyon ad güncellemeleri (082 aynı akış) | bugünkü yollar | **değişmez.** Bu tablolar bu dilimde maskelenmiyor; 7-0a koruması sürer | — |

Mamul renk kodlaması (100:4012, fişsiz eski yol), veritabanı sıfırlama ve yedekten geri yükleme bu dilimde **açılmaz**: bayrak etkinken
Yönetici dışına kapalı kalır (§2.3/5). İşlevsel kısıt olarak açık tutulur (239 §6.11).

### 9.3 Eski istemciler ve maskeli okuma — sunucuda nasıl engellenir

**İlke:** gizlilik **yetkiye** bağlıdır, sürüme değil. Sunucu istemcinin sürüm beyanına (başlık, gövde alanı, `surum.json`) hiçbir izin
kararında bakmaz. Sürüm kapısı yalnız kullanıcı deneyimidir ("güncelle" ekranı) ve yayın kararıdır; gizlilik onun üstüne kurulmaz.

1. **Taban tablo hakları geri alınır** (bayrak etkinken, tablo bazında):
   - `authenticated` ve `anon` rollerinden `urunler` üzerindeki **SELECT, INSERT, UPDATE ve DELETE** kaldırılır.
   - Bütün erişim `security definer` işlevlerden geçer: `urunler_oku`, `korumali_yaz`, `urun_cope_tasi`, §9.2 işlevleri ve mevcut
     `stk_*` / `rct_*` / `pln_*` işlevleri.
   - Her işlev `gorebilir(alan)` sonucunu **`auth.uid()`'den, sunucudaki yetki kaydından** hesaplar. İşlevlerin hiçbir parametresi maskelemeyi
     etkilemez (ölçüt: aynı çağrıya "yeni istemci" beyanı eklemek çıktıyı değiştirmez).
2. **Eski istemcinin durumu:** bugünkü 485 ve öncesi `urunler`'i doğrudan REST ile okur ve yazar.
   - Bayrak etkinken her okuma 42501 alır. Eski istemci fiyatı **hiçbir yoldan alamaz**; açılışta kilitlenir ya da hata gösterir. Bu,
     kapalı kalarak başarısız olmaktır.
   - Yazmaları da 42501 alır. Jut defteri onları "gönderilemedi" diye tutar; sessiz kayıp olmamalı. Bu ölçülür.
   - Eski istemcinin önbellekteki tam kopyası (bayraktan önce indirilmiş) cihazda kalır. Sunucu onu geri alamaz. Bu yüzden bayrak açılmadan
     önce (a) yeni istemcinin yayında olması, (b) §9.1'deki tek seferlik temizlik gerekir. İkisi de **yayın kararıdır**, bu dilime girmez.
3. **Yetki kaydının kendisi korunmalı.**
   - `gorebilir` izinleri `tanimlar.kullanicilar[].yetkiler`'den okuyacak. `tanimlar` ise bugün her `authenticated` için yazılabilir
     (ilke `ALL using(true)`).
   - Yetkisiz bir kullanıcı kendine `gor.alis` ekleyebiliyorsa gizlilik yoktur. Bu yüzden `kullanicilar[].yetkiler` ve `rol` değişikliği
     sunucuda yalnız Yönetici'ye açık olmalı.
   - Mevcut Tanımlar kilitlerinin (a4o "Tanımlar kilidi", 7-0a tetikleyicisi) bunu kapsayıp kapsamadığı **ölçülmedi**. İlk ölçümlerden biri
     budur; kapsamıyorsa dar bir tetikleyici eklenir.
4. **Başka uçlar:**
   - `portal` / `site_modeller` (anon) Y5 — §11 S-7.
   - `herkese_acik_vitrin` Y6 — sınanır.
   - `stk_goc_karsilastir` yalnız sahip rolde çalıştırılabiliyor; bayrakla ilgisi yok.
   - Yeni eklenen her `security definer` işlev `urunler` satırını `to_jsonb(u)` ile döndürmemeli. Denetleyici öneri (seçim): yeni bir
     `*denetim.js` SQL dosyalarında `to_jsonb(` + `urunler` birlikteliğini işaretler.

### 9.4 Bu dilimin sonunda ne söylenebilir, ne söylenemez

- **Söylenebilir** (ölçülürse): "Kart fiyat alanları ve onların birebir kopyaları (çöp, arşiv, günlük, yerel kopya, bellek, dışa aktarım,
  eski görünümler) yetkisiz oturuma ulaşmıyor; taban tablo ve eski istemci yolu sunucuda kapalı."
- **Söylenemez:** "Ürün fiyatı gizli." Aynı değer işlem belgelerinde (Y7) okunabiliyor.
  - Alış fiyatı cari hareket kalemlerinde ve son alış listesinde,
  - satış fiyatı sipariş kalemlerinde ve satış fişlerinde duruyor.
  - Bunlar 7b (cari / fiş) ve 7c'de (sipariş fiyatı) kapanır.
- **Öneri:** bayrak canlıda **7b ve 7c kapanmadan açılmaz.** 7-0b-1 mekanizmanın yerel kanıtıdır; canlı etkinleştirme değildir.

## 10. Hedef sunucu yapısı (özet; kod yok)

- `mali_gizlilik(tablo, alan, etkin)` bayrak tablosu: Yönetici yazar, değişiklik günlüğe girer.
- `gorebilir(alan)`: `security definer`, `stable`, `auth.uid()` → sunucudaki yetki kaydı.
- Bayrak etkinken `urunler` taban hakları kaldırılır (§9.3/1). Bayrak kapanınca haklar geri verilir. Geri alma betiği aynı pakette olur.
- Okuma işlevleri `urunler_oku(p_sonra)`, `cop_oku()` ve arşiv okuması (§9.1).
- Yazma işlevleri: `korumali_yaz` (+ KR167), `urun_cope_tasi`, `coptan_geri_yukle`, `cop_bosalt`, `urun_olcu_ad_degistir`,
  `urun_renk_ad_degistir` (§9.2).
- Fiyat değişmezliği denetim tetikleyicisi (§9.2).
- `silinen_arsiv` ve `gunluk` okuma kısıtları (§9.1, §11 S-8).

## 11. §7 soruları — önerilerle

| # | Soru | Öneri (seçim) | Neden |
|---|---|---|---|
| S-1 | Okuma yolu: görünüm mü, işlev mi? | **İşlev** (`urunler_oku`, jsonb) — kullanıcı kabul etti | Görünüm sütunu kaldıramaz, yalnız null verebilir; null sözleşmede "açık temizleme" demektir |
| S-2 | Bayrağı kim açar, yayından ayrı mı? | Yönetici açar; açma **ayrı bir işlem** ve ayrı onay. Ön koşulları: yeni istemci yayında, eski sürüm kapısı devrede, §9.4'e göre 7b + 7c kapalı | Bayrak açıldığında eski istemci kilitlenir (§9.3/2); bu yayın kararıdır |
| S-3 | B6 maaş yazma reddi öne mi alınsın? | **7a'yı beklesin** | Bu dilim yalnız ürün fiyatı; maaşı görmeden düzenleyen kullanıcılar ölçülmedi |
| S-4 | Ret kodları ve toplu silme eşiği | KR166 (yetkisiz satır silme), KR167 (yetkisiz fiyat yazma), KR168 (fiyat değişmezliği ihlali — §9.2). Taban haklar kalkınca toplu silme eşiği gereksiz olur (DELETE hakkı yok); **eşik maddesi düşer** | Taban hakkı kaldırmak deyim düzeyi kilitten daha basit ve daha geniş |
| S-5 | Eski istemci açılamaması | Kapalı kalarak başarısız olmak kabul; sürüm beyanı izin sayılmaz (§9.3) | Kullanıcı kuralı |
| S-6 | İzin adları | `gor.alis`, `gor.satis` (satış ve fiyat kuralları birlikte) | 238 §1 ile aynı |
| S-7 | Müşteri portalı satış fiyatı (Y5) | **Bilinçli istisna**: müşteri kendi fiyat grubunun satış fiyatını görür (bugünkü iş kuralı, v1.650). Alış fiyatı ve başka grubun fiyatı dönmemeli (sınanır) | Portal müşteriye fiyat göstermek için var; kapatmak iş akışını bozar. **Kullanıcı kararı gerekir** |
| S-8 | Günlükteki geçmiş fiyat değerleri (Y4) | Yeni kayıtta değer yazılmaz. Geçmiş için: bayrak etkinken Yönetici olmayanlar `gunluk`'u bir okuma işleviyle görür ve fiyat ayrıntısı taşıyan kayıtların ayrıntısı çıkarılır (gizli işaretiyle). Veri **silinmez, düzeltilmez** | Otomatik veri düzeltme yasak. Okumayı daraltmak veriyi korur |
| S-9 | Kullanıcı değişiminde önbellek | Değişimde sayfa yeniden yüklenir; yerel kopya sahip etiketiyle denetlenir, uymazsa mali anahtarlar silinir; başka sahibin bekleyen yazması korunur, gönderilmez | Y8 ve Y9 |
| S-10 | Çöpe taşıma sunucuya mı? | **Evet** (§9.2) | Maskeli oturumun kopyası fiyatsızdır; geri yüklemede fiyat kaybolur |
| S-11 | Yetki kaydının korunması | Önce ölç; kapsanmıyorsa dar tetikleyici: `kullanicilar[].yetkiler` / `rol` farkı yalnız Yönetici'den (§9.3/3) | Kendine izin verme açığı varsa diğer her şey boşa gider |

## 12. İlk yerel uygulamanın kabul ölçütleri (gerçek PG + gerçek istemci; rol rol)

Roller: Yönetici; `gor.alis` + `gor.satis`; yalnız `gor.alis`; hiçbiri (stok düzenleme yetkili); anon.
Bütün ölçütler bayrak **etkin** ve **kapalı** iki hâlde koşulur. Bayrak kapalıyken davranış bugünküyle aynı olmalı: `kosu.sh` AYNI ve A
takımları 0 ✗.

**Ö-1 Yetkisiz doğrudan okuma (taban tablo):**
- REST `urunler?select=*`, `select=alis_fiyati`, `select=satis_fiyati,fiyat_kurallari`, sütun süzgeçli sorgular (`alis_fiyati=gt.0`),
  `order=alis_fiyati` ve HEAD/sayım → hepsi 42501 ya da satırsız.
- Süzgeç ve sıralama yoluyla değer **çıkarımı** da denenir: aralık araması, sıralama sırası. Beklenen sonuç: bilgi 0.

**Ö-2 Alternatif okuma yolları (§8 Y2–Y6, Y11, Y12):**
- `silinen_arsiv`, `cop`, `gunluk` (bayraktan sonra yazılan kayıtlar ve S-8'e göre eski kayıtlar), `portal` / `site_modeller` (alış fiyatı ve
  başka grubun fiyatı dönmez), `herkese_acik_vitrin`, eski görünümler (`stok_hareketleri.ek`, `siparisler_okuma.ek` dahil), `stk_*` /
  `rct_*` / `pln_*` işlevlerinin dönüşleri.
- Gizli değer **sayısı 0**. Sayım, değeri bilinen tohum fiyatların (ör. 1234.56) bütün yanıt gövdelerinde aranmasıyla yapılır.
- Y7 (işlem belgeleri) ayrıca ölçülür ve **"açık — 7b / 7c"** diye raporlanır; geçti sayılmaz.

**Ö-3 Gizli fiyatı ezmeden normal düzenleme (yetkisiz kullanıcı):**
- Ürün adı, kategori, birim, reçete, görsel, varyant ekleme, ölçü adı, renk adı, çöpe taşıma ve geri yükleme, çöp boşaltma (Yönetici),
  Excel içe aktarım (fiyat sütunu dolu → KR167, boş → fiyat korunur).
- Her biri sonrasında üç fiyat sütunu bayt bayt aynı.
- Yetkili kullanıcının fiyat değişikliği yazılır; açık temizleme (null) yazılır.
- 7-0a Y / YC / YU yarışları bayrak etkinken koşulur: kayıp 0.

**Ö-4 Kullanıcı değişiminde önbellek sızıntısı:**
- Aynı tarayıcıda Yönetici girer, fiyatları görür; çıkış yapar ya da otomatik çıkış olur; yetkisiz kullanıcı girer. Şunlarda gizli değer
  sayısı 0 olmalı:
  - IndexedDB dökümü;
  - bellek (ekran ve React durumu);
  - Excel, yazdırma ve fiyat listesi çıktıları;
  - indirilen yedek.
- Ters yön (yetkisizden Yönetici'ye): Yönetici tam veriyi görür ve fiyat kaybı yoktur.
- Bulut okunamazken açılış: yerel kopyada başka sahibin verisi kullanılmaz; çevrimdışı kilit devrede.
- Başka sahibin bekleyen yazması gönderilmez ve kaybolmaz.

**Ö-5 Eski istemci ve sürüm beyanı:**
- 1.744.923 ve 485 sınıfı doğrudan REST istemcisi bayrak etkinken fiyat alamaz (Ö-1 ve Ö-2 aynısı). Yazmaları 42501 alır ve Jut defterinde
  kalır; sessiz kayıp 0.
- Aynı istek sürüm beyanı eklenerek ya da değiştirilerek tekrarlanır: çıktı değişmez.

**Ö-6 Yetki kaydı:** yetkisiz kullanıcı Tanımlar yazmasıyla kendine `gor.alis` / `gor.satis` ekleyemez ve rolünü değiştiremez (REST ve
`korumali_yaz` yolları).

**Ö-7 Yan etkiler:** `degisiklik_izle` sayacı, `surum`, `gunluk` ve tetikleyiciler (7-0a R' deseni). §9.2 işlevlerinde fiyat değişmezliği
tetikleyicisi (KR168) bozma denemesiyle sınanır.

**Ö-8 Regresyon:** a1, a2, a3, a4h, a4o, a4d, a4s3 ve g70a/b/c bayrak kapalı ve etkin; ilgili ekran senaryoları; tam `kosu.sh`.
Bilinçli değişiklikler gerekçesiyle yazılır; otomatik beklenti güncellemesi yapılmaz.

**Ölçülmeyecekler (bu dilimde):** canlı realtime yükü, canlı veri dağılımı, gerçek ağ gecikmesi, gün sonu işlevinin Supabase'de
çalışması (yerelde yalnız rapor çekirdeği).

## 13. İlk yerel uygulama — ölçüm kaydı (15 Aralık, istemci 1.744.925, paket M7-0b1; YALNIZ YEREL)

Kullanıcı kararları (15 Aralık) uygulandı: önce yetki kaydı; portal istisnası (müşteri yalnız kendi hesabı için geçerli satış fiyatı, kimlik ve
grup sunucu oturumundan / portal kodundan); eski günlükler değiştirilmedi, okuma yolu yetkiye göre süzülür; bayrak yalnız sınama
kopyalarında açıldı; canlı bayrak AYRI ONAY; B6 7a'ya kadar açık güvenlik maddesi. Kod: wm2 `claude/model2-yerel`
(`stok-v2/model2/M7-0b1-fiyat-gizliligi.sql` + `-geri-al.sql`, 025 / 030 / 036 / 045 / 049 / 090 / 093 / 100 / 130 / 152 / 157).
YAPI SEÇİMİ (§9.3'ten bilerek ayrılış): taban hakları tamamen kaldırılmadı; bayrak açıkken `urunler` SELECT hakkı SÜTUN düzeyine iner
(fiyat sütunları ve `ek` hariç), yazmayı `a0_urun_fiyat_gizlilik` tetikleyicisi korur (KR167). Gerekçe paketin başında.

| Ölçüt | Durum | Kanıt |
|---|---|---|
| Ö-6 yetki kaydı | Ölçülen 36 saldırı yolunda açık YOK; yeni sunucu koruması gerekmedi (`tanimlar_kullanici_koruma` zaten kapatıyor); mali olmayan Tanımlar düzenlemeleri çalışıyor | `test/inceleme/g7b1-yetki-kaydi-sonuc.txt` (saldırı 36 / değişen 0 / mali olmayan sorun 0). Supabase Auth ayarı (açık kayıt, e-posta değiştirme) ÖLÇÜLMEDİ |
| Ö-1 taban tablo | Yerel PG + köprüde sızıntı 0 (select=*, sütun, süzgeç, sıralama, HEAD) | `g7b2-fiyat-gizliligi-sonuc.txt` O1 (57 satır) |
| Ö-2 alternatif yollar | arşiv / çöp / günlük / portal / eski görünümler sızıntı 0 (tohum fiyat araması). **Y7 işlem belgeleri AÇIK** (sipariş kalemi fiyatı hic ve alis kullanıcısına görünüyor — 2 satır; geçti sayılmaz) | g7b2 O2 / Y7. `stk_*` / `rct_*` / `pln_*` dönüşleri, Realtime ÖLÇÜLMEDİ |
| Ö-3 ezmeden düzenleme | Yetkisiz yazma KR167 ile durur; gizli alt küme geri konur; `fiyatGecmisi` sahte kayıt KR167, boşaltma denemesinde gizli günlük korunur; yetkili açık temizleme yazılır | g7b2 O3 (22). Ekran üzerinden Excel içe aktarım ÖLÇÜLMEDİ |
| Ö-4 kullanıcı değişimi / cihaz | Bayrak açık: 24/24 (yerel kopya sahip etiketi, park, yetkisize fiyat tohumu 0, giriş ekranında kopya ezilmez). Bayrak kapalı: 14/14, 924 ile aynı davranış | `test/inceleme/o4-yerel-kopya-sonuc.txt`. Kilit (çevrimdışı) dalının 049'da çalıştığı ÖLÇÜLMEDİ |
| Ö-5 eski istemci / sürüm beyanı | Sunucu yetkiye bakar, sürüm beyanına bakmaz (O5 10 satır) | g7b2 O5 |
| Ö-7 yan etkiler | sürüm / günlük artışı O3 satırlarında ölçüldü; geri-al döngüsü: şema farkı yalnız bilerek tutulan iki tablo, ürün verisi md5 aynı | g7b2 + geri-al döngüsü (sonuç dosyası başlığı) |
| Ö-8 regresyon | birim-mali-gizlilik TEMİZ; g7b1, g70a (den210 9 / den210_m70a 3 — kayıtla aynı), g70b 84/0, g70c kayıp 0; tam `kosu.sh` birim ✗ 0, senaryo **279 aynı + altı başarılı tekrar** (ilk tam koşuda 6 FARKLI; altısı tek başına yeniden koşuda AYNI). "Tam ilk koşu temiz" DEĞİLDİR; FARKLI çıkışların nedeni kanıtlanmadı (paralellik olası, kesin neden yazılmaz) | a1 / a2 / a3 / a4h / a4o / a4d / a4s3 bu tabloda ölçülmedi → §14 K2'de M7-0a + M7-0b1 kurulu şablonda ölçüldü |

**Bulgu (bu turda bulundu, düzeltildi; 924'te VAR, canlı 485'te büyük olasılıkla var — canlıda ÖLÇÜLMEDİ):** giriş ekranında sayfa
yenilenince anonim açılış 401/403 alır, Tanımlar varsayılan kalır (`girisAktifMi` yok) → `yazmaOturumu` "acik" sayılır → dakikalık
yeniden gönderim `tabloYaz("stok:items","urunler",[])` çağırır, "fark yok" bulut yazması başarılı döner ve `bekleyenYazmaSil` başka
kullanıcının bekleyen yazmasını SİLER. Önce (924, bayrak kapalı + yenileme): 12/14 rc=1, kayıp. Sonra (925): 14/14, kayıp yok.
Düzeltme: 100 `yazmaOturumu` giriş gerekliyken "kapali"; 090 yetki reddinde yazma kapısı kapalı bildirimi; 030 maskeli okuma RPC'leri
kapıdan muaf; 045 oturumsuz 42501 maskeliye geçmez (bayrak kapalıyken davranış değişmez).

**Yeni bulgu:** `ek.fiyatGecmisi` (fiyat geçmişi) ürün satırının içinde alış/satış değerlerini taşıyor — §8 envanterinde yoktu; bu dilime
alındı (maskeli okuma + KR167).

**Açık kalanlar (bu dilim sonunda):** Y7 işlem belgeleri (7b / 7c); B6 maaş (7a'ya kadar açık güvenlik maddesi); türetilmiş maliyet / 275 /
264 (7a); KR165 toplu işlem kısıtları daraltılmadı; başka kullanıcının mali olmayan bekleyen yazması yeni oturumla gönderiliyor (önceden
var); gerçek Supabase PostgREST sütun hakları, Realtime, Auth ayarı, uçtan uca dışa aktarım, canlı `urunler.ek` anahtar taraması ÖLÇÜLMEDİ.
Bu nedenle "fiyat gizli" kabulü VERİLMEZ; canlıda bayrak açılmaz (ayrı onay; ilgili bütün okuma yolları kapanmadan değil).
Canlı / main / yayın / sürüm kapısı / ücret taşıma: YOK.

## 14. Kabul eksikleri K1–K4 (16 Aralık, istemci 1.744.926, paket M7-0b1; YALNIZ YEREL — yerel kapanış VERİLMEDİ)

Kullanıcı (16 Aralık): yeni kapsam açılmadan dört eksik tamamlansın; sonuç yalnız **kart fiyatı ve kapsanan kopyalarının korunması**
olarak raporlansın. Sipariş / fiş fiyatları (Y7), maaş (B6) ve maliyet açıkken genel bir mali gizlilik kabulü yazılmaz. Canlı, main,
yayın ve sürüm kapısı kapsam dışı. Kod: wm2 `claude/model2-yerel`; kayıtlar `test/inceleme/`.

### 14.1 K1 — başkasının bekleyen yazması (bayraktan BAĞIMSIZ)

İstemci 049 (`bekleyenSahiplikKarari`, `bekleyenSahiplikUygula`) + 090 / 100. Kural: bekleyen yazma demeti (tablo defteri, kayıt defteri,
içerik kopyası) yazanın etiketiyle (`bekleyen:sahip@<firma>`) durur. Başka bir kullanıcı girince demet **sahibi adına park edilir**
(`<anahtar>@park:<sahip>#<damga>` + `bekleyen:park@<firma>/<sahip>#<damga>`), gönderim kapısı (`bekleyenGonderimKapaliMi`) karar verilene
kadar kapalıdır; yeni oturum başkasının yazmasını göndermez, içeriğini göstermez. Sahibi dönünce park geri konur ve yazma **sahibinin
kendi jetonu ve güncel yetkisiyle** gider (sunucu `b3a_yazma_koru` → yetki kalktıysa 42501; kayıt silinmez, defterde / incelemede kalır).
Etiketsiz (eski istemciden kalmış) demet "sahipsiz" adına park edilir; **hiçbir kullanıcı otomatik sahiplenmez**, gönderilmez, cihazda durur.

| Ölçüm | Önce (1.744.925) | Sonra (1.744.926) | Kayıt |
|---|---|---|---|
| Sipariş (mali olmayan) yazması, hic oturumu: gönderilmedi, park, ekranda / açık depoda yok; sahibi dönünce kendi jetonuyla (A/B/C) | ✗ (hic jetonuyla gitti, sunucu değişti) | ✓ | `k1-siparis-bekleyen-once-925.txt` 20/14 · `-sonuc.txt` 34/0 |
| R güncel yetki: sahibin yazma yetkisi kaldırıldıktan sonra dönüş → sunucu reddi, kayıp yok, başkasının jetonuyla gitmedi | ✗ | ✓ | aynı |
| S sahipsiz eski kayıt: kimse sahiplenmedi, gönderilmedi, park cihazda | ✗ | ✓ | aynı |
| Ö-4 bayrak açık / kapalı (stok kartı) | — | açık 24/24 · kapalı 15/15 (üç tekrar) | `o4-yerel-kopya-acik-sonuc.txt`, `-kapali-sonuc.txt` |
| Birim: karar tablosu + kapı (U1–U9) | — | tümü geçti | `test/birim-bekleyen-sahip.js` |

Bu turda bulunan ve düzeltilen yan hata (bayrak kapalı Ö-4 C aşaması, ilk koşuda kayıp): GİRİŞ yolunda park geri konup onay hemen
verilince, sayfa yenilenmeden önceki ~50 ms içinde dakikalık gönderim BELLEKTEKİ eski stok kopyasını `tabloYaz` ile yazıp defteri
temizliyordu. Düzeltme: `bekleyenSahiplikUygula(…, { yenidenYuklenecek: true })` demet değiştiyse onay VERMEZ; kapı yenilemeye kadar kapalı
kalır (açılış yolunda bellek bu çağrıdan sonra kurulduğu için onay hemen verilir). Park sırası: içerik kopyası → park kaydı → canlı defter
→ canlı içerik silinir (Tanımlar `tanimlar:data` canlı kopyası SİLİNMEZ — uygulama açılışı ona dayanır; bu kopyanın başka kullanıcıya
gösterdiği içerik ÖLÇÜLMEDİ).

### 14.2 K2 — paketli regresyon (M7-0a + M7-0b1 kurulu şablon, bayrak AÇIK)

| Takım | Sonuç |
|---|---|
| a1 (stok çekirdeği) | 184 ✓ / 0 ✗ / 2 ⚠ (S-3 SINIR, REZ SINIR — önceden kayıtlı güvence sınırları, geçti sayılmaz) |
| a2 / a2R (ayırma, tartım) | 79 ✓ / 0 ✗ · 9 ✓ / 0 ✗ / 1 ⚠ (A2-R5 yönetici erişimi sınırı) |
| a3 (üretim, reçete, planlama yolları) | 260 ✓ / 0 ✗ |
| a4h / a4o / a4d / a4s3 (hakediş taslak / onay / düzeltme / S-3) | 95 / 85 / 95 / 141 ✓, 0 ✗ |
| g7b3 işlev + tablo/görünüm dönüşü tohum taraması | 177 çalıştırılabilir işlev, 144 okunur tablo/görünüm: yetkisiz rollerde görülen kart fiyatı tohumu **0**; düzeltme öncesi **sorun=9** (aşağıda), sonrası 0 |

Kayıt: `test/inceleme/k2-paketli-regresyon-sonuc.txt`, `g7b3-islev-donusu-once.txt` / `-sonuc.txt`. Değişen tablo hakları (fiyat
sütunlarında SELECT / UPDATE hakkı kapalı) stok, reçete, planlama ve hakediş takımlarında 0 ✗ verdi.

**K2'de bulunan ve düzeltilen: eşitlik kâhini.** Fiyat görme yetkisi olmayan kullanıcı, gizli fiyatı tahmin edip gönderdiğinde doğru ve
yanlış tahmin FARKLI yanıt alıyordu (`korumali_yaz` alan düzeyi karşılaştırması, doğrudan PATCH, çöp UPDATE, liste alt kümeleri — 9 yol).
Düzeltme (M7-0a kanca + M7-0b1): gizli tekil alanı anan istek değere bakılmadan KR167; sıfır / boş yok sayılır; gizli liste öğeleri her
zaman yok sayılıp eskisi geri konur; fiyat sütunlarında doğrudan UPDATE hakkı kapalı; karşılaştırma maskeli güncel hâlle yapılır. Çöp
kaydının gerçek biçimi (`veri.veri` altında ürün kopyası) ayrıca düzeltildi — ilk sürümde gerçek biçimde fiyat açık dönüyordu (ölçüldü).

### 14.3 K3 — çıktılar ve çevrimdışı açılış (yetkisiz kullanıcı, uçtan uca ekran)

`test/inceleme/k3-ciktilar.js` → `k3-ciktilar-sonuc.txt`: **26 geçti, 0 kaldı, 1 açık bulgu.** Her çıktı için önce Yönetici'de aynı
çıktının tohum fiyatı taşıdığı kanıtlandı (olumlu denetim); taşımadıysa yetkisiz satır "ölçülmedi" sayılır.

- Fiyat Listesi (Genel satış / Genel alış / grup fiyatı): ekran, Excel, Yazdır — yetkisizde tohum yok.
- Tanımlar › Yedek: JSON yedek indirme, Excel özeti, "Şimdi yedekle" günlük cihaz yedeği (yetkisiz oturumda alınan) — tohum yok.
- Cihaz: açık depo, localStorage, ekran — tohum yok. Çevrimdışı yeniden açılış: giriş ekranı, tohum yok, cihaz kopyası ezilmedi, Fiyat
  Listesi menüsü yok.
- Maliyet kaynağı: Excel / Yazdır düğmeleri kapalı → ÖLÇÜLMEDİ (maliyet bu dilimin dışında, açık).
- **AÇIK BULGU (926 ölçümü; 1.744.927'de kullanıcı kararıyla ele alındı — §15):** Yönetici oturumunda alınan günlük cihaz yedeği (`yedek:<gün>`, 093 `otomatikYedekAl`,
  kullanıcıdan bağımsız tam anlık görüntü) yetkisiz kullanıcı girdikten sonra cihazda 8 tohumla durur; ancak o kullanıcının aynı gün
  yedeği alınınca üzerine yazılır. Ekranda gösterilmedi; içerik cihaz deposunda. Seçenekler: silmek / maskelemek / sahibine bağlamak
  (kullanıcı kararı). Geri yüklemenin bayrak açıkken KR165 ile durduğu koddan çıkarımdır (036 `tamTabloYoluEngeli`), ÖLÇÜLMEDİ; geri yükle
  sekmesi Yönetici'ye özel değil.
- Ölçülmedi: Reçete yazdırma, rapor Excel'leri, gün sonu (264), sipariş / fiş fiyatlı çıktılar (Y7 — açık).

### 14.4 K4 — müşteri portalı (başka müşteri / grup kimliğiyle fiyat)

`test/inceleme/k4-portal.js` → `k4-portal-sonuc.txt`: **24 geçti, 0 kaldı.** A (grup G1) ve B (grup G2 + cari kuralı) iki müşteri.
- A yalnız kendi G1 fiyatını, B yalnız kendi cari kural fiyatını görür; alış, genel satış ve diğer grubun fiyatı görünmez.
- `portal` çağrısına ek `p_grup` / `p_cari_id` / `p_cari` / `p_fiyat_grubu` → yine yalnız A'nın fiyatı; A'nın cari kimliği ya da kullanıcı
  adı kod olarak → GECERSIZ_KOD; geçersiz / süresi dolmuş / boş / null / uydurma 64 hane kod reddedilir.
- `portal_siparis` istemci fiyatı / grubu / carisi / para birimiyle → talep A adına, birim fiyat sunucudan (G1); kalem anahtarları süzülür.
- `portal_hesap(A)` B'nin verisini taşımaz (olumlu denetim: B kendi kaleminde G2 fiyatını görür).
- `site_modeller` / `site_kod_cari` anon ve authenticated için 42501; `site_hesap_bilgi` fiyat döndürmez.
- Sınır: yerel köprü bilinmeyen adlı bağımsız değişkenleri yok sayar; gerçek PostgREST PGRST202 verir — ÖLÇÜLMEDİ.

### 14.5 Supabase'e özgü önkoşullar (AÇIK, canlıda deneme YOK)

- Sütun düzeyi haklar gerçek PostgREST'te (select=*, HEAD, sütun listesi, PATCH): yalnız yerel PG + köprüde ölçüldü → **ölçülmedi**.
- Realtime (`urunler` yayın üyeliği, postgres_changes yükü): yerelde `urunler` yayında değil; canlı / gerçek Supabase → **ölçülmedi**.
- Auth ayarları (açık kayıt, e-posta değiştirme), canlı `urunler.ek` anahtar taraması → **ölçülmedi**.
Bunlar ölçülmeden canlı bayrak açılmaz; ölçüm ayrı onayla ve canlı dışında bir Supabase projesinde yapılır.

### 14.6 Regresyon ve ifade

Tam `kosu.sh` (1.744.926): tam `kosu.sh` (KOSU_IS=6) birim ✗ 0; senaryo 285 içinde 284 AYNI + 1 FARKLI (`otomatik-cikis`). Bu FARKLI oynaklık DEĞİL: tek başına 3/3 FARKLI. Neden ölçüldü: 926 çıkışta gönderilmemiş kayıt varsa sayfayı yeniden yükler (bilinçli); düzenekte sunucu yazmaları gitmediği için bekleyen kayıt hep var, test sayfası yenilemeden sonra kendini çizmez. Senaryo yenilemeden sonra uygulamayı elle kuracak şekilde uyarlandı; altında yalnız `anahtarSilindi` true→false değişti (çıkış anahtarı yenilemeden önce siler — izle doğrulandı; yeni açılış onu yeniden yazar, taze açılışta yazma 1.744.925'te de var). Uyarlanan senaryo tek başına AYNI. Tam koşu bu düzeltmeyle yeniden koşulmadı. Önceki tur (1.744.925) kaydı: **279 aynı + altı başarılı tekrar** — "tam ilk koşu temiz" değil;
FARKLI çıkışların nedeni kanıtlanmadı.

### 14.7 Söylenebilen / söylenemeyen

Söylenebilen (yalnız yerel, bayrak sınama kopyasında açık): stok kartı fiyatı ve bu belgede sayılan kopyaları (arşiv, çöp, günlük,
yerel kopya, Fiyat Listesi çıktıları, JSON / Excel yedek, portal) yetkisiz kullanıcıya ölçülen yollarda verilmedi; başkasının bekleyen
yazması yeni oturumla gönderilmiyor. Söylenemeyen: sipariş / fiş fiyatları (Y7), maaş (B6), maliyet / türetilmiş tutarlar açık; günlük
cihaz yedeği açık bulgusu kararsız; §14.5 ölçülmedi. Yerel kapanış verilmedi; canlı bayrak ayrı onay.

## 15. Günlük cihaz yedeği sahipliği (16 Aralık, istemci 1.744.927; YALNIZ YEREL)

Kullanıcı kararı (16 Aralık): günlük otomatik cihaz yedeği (`yedek:YYYY-AA-GG`, 093 `otomatikYedekAl`) kalıcı arşiv DEĞİL, yeniden
üretilebilir yerel kopyadır. Kullanıcı / firma değişiminde, çıkışta ve mali görme yetkisi daraldığında eski günlük yedeklerin HEPSİ
(yalnız bugünkü değil) silinir; sonraki yedek o anki kullanıcının bellekteki — okuyabildiği — veriden alınır. Bekleyen yazmalar ve sonucu
belirsiz işlemler temizliğe girmez, sahiplerine bağlı kalır.

### 15.1 Uygulama
- 049: sahip etiketi `gunlukYedek:sahip@<firma>` = {firma, kullanıcı, görme özeti} — mali önbellek ve bekleyen demeti etiketlerinden AYRI.
  `gunlukYedekKarari` (etiket yok / başka kullanıcı / başka firma / görme daraldı → temizle), `gunlukYedekleriTemizle` (yalnız
  `^yedek:\d{4}-\d{2}-\d{2}$`), `gunlukYedekSahipligiUygula` (temizlik başarısızsa etiket yazılmaz, hata yukarı çıkar),
  `gunlukYedekleriCikistaTemizle`. Kullanıcı kimliği oturum jetonunun `sub`'ı; jeton yoksa uygulama kullanıcısının kimliği (seçim).
- 093: yedek almadan önce sahiplik uygulanır (anlık görüntü beklemeden önce alınır); temizlik başarısızsa yedek YAZILMAZ. Giriş
  ekranındayken yedek alınmaz (seçim). Açılış etkisi artık tek seferlik değil, `kullanıcı | görme` anahtarı değişince yeniden çalışır.
- 100 çıkış: günlük yedekler silinir, etiket kaldırılır; yeniden yükleme temizliği en çok 3 sn bekler (bitmezse sonraki açılışta etiket
  bulunmaz → yine temizlenir). 032 firma değişimi: eski firmanın deposundaki günlük yedekler yenilemeden önce silinir (aynı bekleme).
- DOKUNULMAYAN: bekleyen demeti (`bekleyen:*`, `tanimlar:bekleyen-taban*`, `fis:dogrulanacak`), parklar, stk2 belirsiz işlemler, veri
  anahtarları. **`yedek:geri-yukleme-oncesi`** (geri yüklemeden hemen önceki kurtarma kopyası) temizliğe GİRMEZ — seçim (veri koruma:
  geri yükleme bulutu değiştirdiği için yeniden üretilemeyebilir); Yönetici geri yükleme yaptıysa kart fiyatıyla cihazda kalır. 1.744.928'de
  ayrı kurala bağlandı (indirme + doğrulama, sahibine gizli, sonuçlanınca temizlik) — bkz. §16; yol AÇIK KABUL SINIRI olarak kalır.

### 15.2 Ölçüm (yalnız yerel PG, şablon den210_m70a + M7-0b1, bayrak yalnız sınama kopyasında açık)
- `test/birim-gunluk-yedek.js` (kosu.sh'a eklendi): karar 8, sahip hesabı 2, sahte pencerede uygulama 9 — tümü geçti. Liste alınamazsa
  hata yukarı çıkar, etiket eski kalır; çıkışta liste alınamazsa etiket yine kaldırılır.
- `test/inceleme/k5-gunluk-yedek.js` → `k5-gunluk-yedek-sonuc.txt`: **26 geçti, 0 kaldı.** Y Yönetici açılış yedeği 8 tohum (olumlu
  denetim) + iki eski gün aynı tohumla + gönderilemeyen sipariş düzeltmesi → C çıkış: üç günlük yedek de silindi, bekleyen demeti ve
  sahip etiketi yerinde → H yetkisiz kullanıcı: yeni yedek alındı, tohum yok; Yönetici'nin bekleyeni onun adına park, gönderilmedi, ekranda
  yok → R yeniden açılış: tohum yok, park duruyor → E çıkış yolu atlanmış kullanıcı değişimi (etiket önceki Yönetici + tohumlu eski gün):
  temizlendi → G aynı kullanıcıda görme daralması (gerçek yetki değişikliği): olumlu denetim 8 tohum, daraltma sonrası eski yedekler
  silindi, yenisinde tohum yok → S Yönetici döndü: kendi parkı geri kondu, kendi oturumuyla gönderildi.
- `k3-ciktilar` yeniden: **27 geçti, 0 kaldı, 0 açık bulgu** (926'daki açık bulgu satırı olağan denetime çevrildi ve geçti).
- `k1-siparis-bekleyen` 34/0; Ö-4 bayrak açık 24/24, kapalı 15/15 (her biri tek koşu).
- İlgili senaryolar (altın karşılaştırması): bekleyen-birak, yazma-kapisi, otomatik-cikis, firma-secimi, json-yedek, oturum, oturum-dustu,
  bekleyen-yazma, cevrimdisi-kilit, bulut-kullanici, kullanici-kisit, demo-firma, kurulum-sihirbazi — 13/13 AYNI. Tam `kosu.sh`
  bu sürümle KOŞULMADI (kullanıcı: yalnız ilgili sınamalar). `otomatik-cikis` kaydı değişmez: 926 tam koşusunda 284 AYNI + gerekçeli
  değişiklik (altın güncellendi) ve başarılı tekil tekrar; 927'de tekil olarak yine AYNI.
- ÖLÇÜLMEDİ: firma değişimi uçtan uca (yalnız birim "başka firma → temizle"); 3 sn bekleme aşıldığında davranış; gerçek tarayıcı
  IndexedDB deposu (düzenek localStorage üzerinde taklit depo kullanır).

### 15.3 Sınır
Bu temizlik yalnız cihaz deposundaki günlük kopyalara ulaşır. Daha önce dışarı İNDİRİLMİŞ JSON / Excel yedek dosyaları kullanıcının
dosya sisteminde ya da paylaşıldığı yerdedir; silinemez, geri alınamaz, geri çağrılamaz. Bu turdan önce başka cihazlarda alınmış günlük
yedekler, o cihazda yeni sürüm ilk açıldığında (etiket yok → temizle) silinir; o ana dek durur.

### 15.4 Söylenebilen / söylenemeyen (§14.7'nin güncellemesi)
Söylenebilen (yalnız yerel, bayrak sınama kopyasında açık): stok kartı fiyatı ve §14'te sayılan kopyaları + günlük cihaz yedekleri,
ölçülen yollarda yetkisiz kullanıcıya verilmedi / cihazda bırakılmadı; bekleyen yazmalar sahibine bağlı korundu. Söylenemeyen: sipariş /
fiş fiyatları ve işlem belgeleri (Y7), maaş (B6), maliyet / türetilmiş tutarlar AÇIK; `yedek:geri-yukleme-oncesi` §16'daki kurala bağlandı ama AÇIK KABUL SINIRI (PG / bayrak açık geri yükleme ölçülmedi); §14.5
Supabase önkoşulları (PostgREST sütun hakları, Realtime, Auth) ÖLÇÜLMEDİ; dışarı indirilmiş dosyalar kapsam dışı. Kart fiyatı ve
kapsanan kopyaların yerel gizlilik dilimi kabule SUNULDU — kabul kullanıcıda; canlı bayrak, main, yayın, sürüm kapısı ayrı onay.

## 16. Geri yükleme öncesi kurtarma kopyası (16 Aralık, istemci 1.744.928; YALNIZ YEREL)

Kullanıcı kararı (16 Aralık): `yedek:geri-yukleme-oncesi` düz metin hâlinde başka kullanıcıya bırakılmaz. Kurtarma ihtiyacı için kopya
korunur, ama ortak cihazda korumasız bırakılmaz. Geri yüklemeden önce Yönetici kopyayı dosya olarak indirir ve indirmeyi doğrular; işlem
sürerken kopya korunur; işlem sonuçlandıktan sonra çıkış / kullanıcı / firma değişiminde cihazdaki kopya temizlenir. Güvenceye alınmamış
ya da sonucu belirsiz kopya sessizce silinmez; gerekirse akış durur; gizli veri sonraki oturuma açılmaz.

### 16.1 Uygulama
- 093 geri yükleme: önce mevcut hâlin kopyası `atolye-kurtarma-<zaman>.json` olarak İNDİRİLİR, ardından kullanıcıya dosya adı, boyut ve
  içerik özeti (SHA-256 ilk 12 hane) gösterilip kaydettiği SORULUR. İptal → geri yükleme DURUR, cihaza kopya yazılmaz, hiçbir şey değişmez
  (günlüğe "kurtarma kopyası doğrulanmadı"). SINIR: tarayıcı dosyanın diske yazıldığını sayfaya bildirmez; doğrulama kullanıcının açık
  onayıdır (seçim — başka güvenilir yol yok).
- Onaydan sonra kopya cihaza yazılır (IndexedDB, firma deposu; bilerek buluta gitmez) ve durum etiketi
  `kurtarmaKopyasi:durum@<firma>` = {firma, kullanıcı, aşama, indirildi, dosya, özet, zaman} yazılır. Aşama `islemde` → sonunda
  `sonuclandi`; yazmaların ortasında hata ya da gönderilemeyen yazma kaldıysa `belirsiz`. Açılışta `islemde` kalmış durum → `belirsiz`
  (sayfa işlem sırasında kapanmış).
- Görünürlük (049 `kurtarmaKopyasiGorunurMu`): panel listesi ve geri yükleme yalnız SAHİBİNE. Sahip kimliği oturum e-postası / stk2
  kullanıcısı (`kurtarmaSahipKimligi`). Etiketsiz (eski sürümden kalan) kopya yalnız Yönetici'ye ve yalnız onarım denetimi depoyu okuyup
  ikinci kaydın da olmadığını gördükten sonra (seçim).
- Karar (049 `kurtarmaKarari`): `sonuclandi` + indirildi → sessiz SİL; sahibi + etkileşimli çıkış → SOR (indirilmemişse önce indirtip
  doğrulatır; indirilmişse silme onayı ister; İPTAL → çıkış YAPILMAZ, kopya ve oturum yerinde); diğer her durum (belirsiz, sahibi değil,
  otomatik çıkış, firma değişimi yenilemesi) → SAKLA (silinmez, etiket korunur, kopya sahibine gizli kalır). Silme en çok 3 sn beklenir;
  silinemezse etiket kalır.
- Depo okunamadığında (`kurtarmaKopyasiDurumu` = bilinmiyor) kopyaya ve etikete DOKUNULMAZ. Önceki yol `get` hatasını "kopya yok"
  sayıp etiketi siliyordu → kopya sahipsiz, yani her Yönetici'ye görünür kalıyordu (k6 5. koşu, zamanlamaya bağlı). Artık yalnız
  başarılı listede bulunmayan kopya "yok"tur.
- İkinci kayıt: durum etiketi IndexedDB'de de (`kurtarmaKopyasi:durum`) tutulur; localStorage etiketi kaybolursa `kurtarmaDurumunuOnar`
  geri koyar. Neden: k6 7. koşuda çıkış yenilemesinden hemen sonra localStorage'da durum etiketi VE bekleyen demeti birlikte yoktu;
  uygulama kodunda bunları silen yol bulunamadı. NEDEN ÖLÇÜLMEDİ (olasılık: Chromium file:// localStorage'ının yenileme anında
  kalıcılığı; kanıt yok). İlk düzeltmeden sonra ikinci kayıttan önce 6 koşuda (9–14) ve ikinci kayıttan sonra 3 koşuda (15–17, iz açık) yinelenmedi; bu,
  nedenin giderildiği anlamına gelmez.
- 100 çıkış: kopya denetimi ≤3 sn + günlük yedek temizliği ≤3 sn (ikisi ayrı yarış). 032 firma değişimi: kurtarma kararı (etkileşimsiz)
  günlük temizlikle aynı 3 sn yarışına eklendi.
- DOKUNULMAYAN: bekleyen demeti, parklar, `stk2:belirsiz`, veri anahtarları — kurtarma temizliği yalnız `yedek:geri-yukleme-oncesi` ve
  kendi etiketlerini değiştirir.

### 16.2 İndirilen dosyanın sorumluluğu (AYRI)
İndirilen kurtarma dosyası TAM veri (kart fiyatı dahil) içerir. Güvenli saklanması kullanıcının ayrı sorumluluğudur ve doğrulama
penceresinde bu açıkça yazılır. Cihazdaki otomatik temizlik bu dosyaya ULAŞMAZ: silemez, geri alamaz, geri çağıramaz. Bu bölümdeki
"temizlendi" ifadeleri yalnız uygulamanın cihaz deposunu anlatır.

### 16.3 Ölçüm (gerçek tarayıcı deposu — Chromium, IndexedDB `atolye-depo`; PG'siz yerel tohum düzeneği)
- `test/birim-kurtarma-kopyasi.js` (kosu.sh'a eklendi): 58 geçti, 0 kaldı (karar, görünürlük, depo okunamıyor, ikinci kayıt / onarım).
- `test/inceleme/k6-kurtarma-kopyasi.js` → `k6-kurtarma-kopyasi-sonuc.txt`: son kodla üç ardışık koşu, her biri **42 geçti, 0 kaldı**.
  - R1 doğrulama İPTAL → geri yükleme durdu, kopya yazılmadı. R2 yazma düşüyor → `belirsiz`, indirilen dosya cihazdakiyle birebir
    (ad, özet, içerik). L1 belirsiz kopyada etkileşimli çıkış → soru → İPTAL → çıkış yapılmadı.
  - **(a) Firma değişimi, gerçek depo:** `sonuclandi` kopya + günlük yedek → yenileme 252 / 266 / 294 ms; eski firmanın IndexedDB'sinde
    günlük yedek ve kurtarma kopyası yok, etiket yok; bekleyen kayıt ve `stk2:belirsiz` korundu. F2: kopya `belirsiz` iken firma
    değişimi → kopya ve etiket KALDI (sessiz silme yok).
  - **(b) 3 sn aşıldığında:** depo silmeleri takılı; çıkış → giriş ekranı 3060 / 3066 / 3069 ms, yenileme 6311 / 6334 / 6282 ms. Temizlik
    BİTMEDİ (eski günler, bugünkü yedek, kurtarma kopyası cihazda). Yeni kullanıcı (yetkisiz) panelde bunların HİÇBİRİNİ görmedi,
    ekranda kurtarma seçeneği yoktu; takılma kalkınca açılış temizliği eski günleri sildi; belirsiz kurtarma kopyası silinmedi, sahibi
    aynı, yeni kullanıcıya görünmedi.
  - **(c) Bekleyen / belirsiz korunuyor:** her adımda bekleyen defter, sahip etiketi, park, `stk2:belirsiz` ve veri anahtarları önce /
    sonra karşılaştırıldı — aynı. Sahibi dönünce (Y2) kopyayı gördü; çıkışta soru → TAMAM → silindi. S: yazma açık geri yükleme →
    `sonuclandi` → çıkışta soru yok, kopya sessizce silindi, `stk2:belirsiz` aynı.
  - Düzenek kurulumu (seçim): S ve F adımlarında okumalar açık (GET 200 []); okumalar kesikken demet hiç boşalamaz ve ürün doğru olarak
    `belirsiz` işaretler — bu bir ürün davranışı değil, düzeneğin hazırlığıdır.
- Yeniden: `k5-gunluk-yedek` 26/0; `k3-ciktilar` 27/0/0 açık bulgu; birim-gunluk-yedek 19/0, birim-bekleyen-sahip 43/0.
- İlgili senaryolar (altın karşılaştırması): otomatik-cikis, firma-secimi, demo-firma, bekleyen-birak, oturum, oturum-dustu, json-yedek
  AYNI; yazma-kapisi ilk koşuda FARKLI (yalnız iki anahtarın sırası: `fisdefter:data` ↔ `stok:items`), tek başına tekrarda AYNI. Tam
  `kosu.sh` KOŞULMADI (kullanıcı: yalnız ilgili sınamalar).
- ÖLÇÜLMEDİ: PG + bayrak açık sınama kopyasında geri yükleme (k6 PG'siz yerel tohum düzeneğinde); otomatik çıkış yalnız birimde
  (etkileşimsiz → sakla); k6 7. koşudaki etiket / demet kayboluşunun nedeni; Safari / Firefox / mobil tarayıcı depoları.

### 16.4 Durum
Bu özel yol yerelde uygulandı ve ölçüldü, ama **AÇIK KABUL SINIRI** olarak kalır (kullanıcı kararı): neden bilinmeyen etiket kaybı, PG /
bayrak açık geri yükleme ölçümü ve indirilen dosyanın cihaz dışı sorumluluğu çözülmüş sayılmaz. Canlı, main, yayın, sürüm kapısı kapsam
dışı.
Sürdürme: §17 (1.744.929) — sahipsiz kopya yalnız açık işlemle, aynı işlem asıl kaydı, çelişkide güvenli taraf, PG/bayrak açık geri yükleme kapısı ölçümü (k7). Etiket kaybının nedeni hâlâ bilinmiyor (§17.3 V-1/V-2).

## 17. Kurtarma kopyası sertleştirmesi — sahipsiz kopya, aynı işlem, çelişki (16 Aralık, istemci 1.744.929; YALNIZ YEREL)

Kullanıcı (16 Aralık): kurtarma akışının ölçülen kısmı olumlu; genel kapanış için iki güvenlik sınırı açık kalır. (1) Sahibi bilinmeyen eski
kopya sırf Yönetici olunduğu için açılmaz; açık bir kurtarma işlemi firma/kaynak doğrulaması, uyarı ve gerekçe ister; normal kullanıcı
geçişinde içerik kapalı kalır. (2) Kopya ile sahiplik/durum bilgisi aynı IndexedDB işleminde saklanır; iki depodaki kayıt çelişirse güvenli
tarafta kalınır: gösterme, gönderme, silme. 7. koşudaki kayıp "düzeltildi" sayılmaz; bekleyen yazmaların kaybı ayrı veri bütünlüğü bulgusu
olarak kalır. Kart fiyatı diliminin dar yerel kabulü korunabilir; tüm cihaz verilerinin güvenliği kabul edilmiş sayılmaz.

### 17.1 Uygulama
- **Asıl kayıt + ayna.** Durum/sahiplik ASIL kaydı kopyayla aynı IndexedDB deposunda (`kurtarmaKopyasi:durum`, firma başına ayrı depo) ve
  kopyayla **aynı işlemde** yazılır/silinir (`depo-koprusu.js` `topluYaz`; ya hepsi ya hiçbiri). localStorage
  `kurtarmaKopyasi:durum@<firma>` yalnız AYNA. Köprü düzeltmesi: işlem içindeki iş eşzamanlı hata verirse işlem açıkça iptal edilir
  (`t.abort()`); önceden kuyruğa girmiş yazmalar kalıcı olabiliyordu.
- **Sınıflandırma** (049 `kurtarmaSiniflandir`; okuma `topluOku` ile tek işlemde, kopya içeriği okunmadan `count`):
  `bilinmiyor` (depo okunamadı) · `yok` · `sahipsiz` (kopya var, iki kayıt da yok) · `celiski` (ayna var asıl yok; asıl bozuk; asıl başka
  firmanın; ayna ile asılın kimlik alanları farklı — firma, kullanıcı, aşama, indirildi, dosya, özet) · `sahipli` (asıl tutarlı; ayna yoksa
  asıldan yeniden yazılır — seçim).
- **Görünürlük ve temizlik yalnız `sahipli` için.** Panel listesi / geri yükleme: `sahipli` ve sahibi oturumdaki kullanıcı. Yönetici olmak
  artık hiçbir kopyayı açmaz. `sahipsiz`, `celiski`, `bilinmiyor` → gösterilmez, geri yüklenmez, gönderilmez, silinmez (çıkış durmaz).
- **Açık kurtarma işlemi (yalnız `sahipsiz`, yalnız Yönetici; 093 `sahipsizKurtarmaIslemi` + 049 `sahipsizKurtarmaDogrula`):** panelde
  "içeriği kapalı" uyarısı ve "Açık kurtarma işlemi…" düğmesi → uyarı (kaynak: firma deposu + kopya özeti; "firma bilgisi YOK" eski kopya
  için) → firma deposu kimliğini aynen yazma → gerekçe (≥ 15 karakter) → güvenlik günlüğü (gerekçe, firma, özet) → NORMAL geri yükleme yolu
  (KR165 / fiş defteri / toplu silme / kurtarma dosyası indirme ve doğrulama kapıları aynen). Kopyada `firma` varsa ve farklıysa reddedilir.
- Yeni kopyalar `firma` + `kaynak: "geri-yukleme-oncesi"` taşır. Kopya cihaza yazılamazsa geri yükleme DURUR (veri değişmez; indirilen
  dosya elde).

### 17.2 Ölçüm
- `test/birim-kurtarma-kopyasi.js`: **71 geçti, 0 kaldı** (sınıflar, aynı işlem — toplu yazma düşerse kopya da yazılmaz, sahipsiz /
  çelişki hiçbir yolda açılmaz/sorulmaz/silinmez, `topluYaz`'sız geri düşüş, açık işlem doğrulaması).
- `test/inceleme/k7-geri-yukleme-kapisi.js` → `k7-geri-yukleme-kapisi-sonuc.txt` — **PG (den210_m70a + M7-0b1), gizlilik bayrağı YALNIZ
  sınama kopyasında açık: 28 geçti, 0 kaldı.** Her adımda ret iletisi, indirme sayısı, cihazdaki kopya / asıl kayıt, sunucu (urunler /
  cariler / siparisler satır + md5) önce/sonra. İki kip, hangi kapının durdurduğu ayrı:
  - GERÇEK ayar (fiş defteri kurulu, canlıya hizalı): Yönetici + temiz yedek → **fiş defteri kapısı** (KR165 değil), indirme 0.
    Gizli işaretli yedek, sahipsiz gizli işaretli kopya (firma + gerekçe doğru), maskeli kullanıcının temiz JSON'u ve paneldeki günlük
    yedeği → **KR165**, indirme 0, sunucu ve cihaz aynı.
  - DÜZENEK (`stk_ayar` yanıtından yalnız `fis_aktif` çıkarıldı — seçim, yalnız sınama): olumlu denetim — Yönetici + temiz yedek ve sahipsiz
    temiz kopya (doğru firma + gerekçe) yolu AÇAR (kurtarma dosyası indirildi; doğrulama İPTAL → durdu, veri aynı). Aynı yerde KR165
    vakaları kapalı kalır. **İndirilen kurtarma dosyası (tam fiyatlı) maskeli kullanıcıya JSON olarak verildi → KR165, indirme 0:
    dosyanın indirilmesi kapalı geri yükleme yolunu açmadı.** Maskeli kullanıcıda sahipsiz kopya için düğme / seçenek yok.
- `test/inceleme/k6-kurtarma-kopyasi.js` (gerçek Chromium IndexedDB, PG'siz tohum) — 929 ekleri: H (sahipsiz eski kopya: Yönetici
  listesinde yok; uyarıda İPTAL, yanlış firma, kısa gerekçe, firma isteminde İPTAL → hiçbir şey değişmedi; doğru firma + gerekçe → normal
  yol, doğrulama İPTAL → sahipsiz kopya aynen yerinde; çıkışta soru yok, silinmedi; ikinci Yönetici de görmedi), Ç (ayna var / asıl yok;
  asıl ile ayna farklı sahip; asıl başka firmanın → `celiski`, listede yok, çıkışta soru / indirme yok, üçü de aynen yerinde), A (gerçek
  IndexedDB'de asıl kaydın `put`'u bozulunca geri yükleme durdu, kopya da yazılmadı; `delete`'i bozulunca çıkış sürdü ama kopya ve asıl
  birlikte yerinde — yarım silme yok). **Son düzenekle üç ardışık tam koşu: **67 geçti, 0 kaldı ×3** (u1, u2, u3; `k6-kurtarma-kopyasi-sonuc.txt`), üçünde de V-1 / V-2 olayı yok.**
  - Düzenek düzeltmesi (ürün kodu değil): S/F'nin "her bulut okuması boş liste döner" kurgusu H/Ç/A'ya taşınınca uygulama çıkıştan sonra
    GİRİŞSİZ açılıyordu (IndexedDB'deki tanımlar sağlam: giriş açık, 2 kullanıcı; köprü IndexedDB'de). H/Ç/A artık bulut okumasız
    (Y–T gibi), F girişten sonra okumayı açar; bu hâlde H/Ç/A geçti. Boş bulut yanıtında uygulamanın girişi neden atladığı İZLENMEDİ —
    gerçek bulutta boş tanım dönmesi beklenmez ama bu ürün davranışı olarak ÖLÇÜLMEDİ (açık not).

### 17.3 Ayrı açık bulgular (DÜZELTİLDİ SAYILMAZ)
- **V-1 Bekleyen yazma kaybı (veri bütünlüğü).** 928'in 7. koşusunda ve 929 koşularının ikisinde (T adımı: depo takılıyken çıkış → yeni
  kullanıcı): `bekleyen:yazma` ve `bekleyen:kayitlar` YOK, sahip etiketi "oturumsuz". Kurtarma kopyasına asıl kayıt eklemek bunu
  çözmez — bekleyen defter ayrı. Neden BİLİNMİYOR. Sıklık: T adımına ulaşan 9 tam k6 koşusunun (929) 2'sinde (ilk koşu ve t2), ayrıca 928 7. koşu; son düzenekle üç ardışık koşuda 0. **Üç temiz tekrar nedeni bilinmeyen kaybın giderildiğini KANITLAMAZ.**
- **V-2 localStorage'ın sayfa yüklemesinde boş/eksik bulunması (önceki adı "köprü yerel kipi" — YANLIŞTI).** Görülen: `atolye:` önekli
  9 kayıt yeniden beliriyor. 929 izi (köprünün IndexedDB açılışı + uyarıları, sessionStorage'a yazılan): köprü HER açılışta IndexedDB'yi
  açtı, geri düşüş uyarısı YOK, köprü kipi IndexedDB; beliren 9 anahtar tohumun 9 anahtarıyla BİREBİR aynı. Yani köprü düşmedi; sınama
  tohumu, işaret anahtarı (`__k6_tohumlandi`) o yüklemede localStorage'da bulunmadığı için yeniden yazıldı. Ürün kodunda localStorage'ı
  toplu silen yol bulunmadı (taranan: `clear`, döngüyle `removeItem`; yalnız bilinen tek tek anahtarlar). V-1 ile aynı olay olması
  olası: localStorage boşalırsa `bekleyen:*` da gider, açılış sahibi "oturumsuz" yazar — 929 t2'de ikisi AYNI adımda görüldü. KANITLANMADI;
  düzenekten mi (Chromium `file://` deposu / Playwright) üründen mi olduğu AYRILMADI. Sıklık: 929 boyunca 4 kez (2 teşhis koşusu, t2 [T], t7 [H]); son üç tam koşuda 0. Sonraki koşular için yükleme izi
  (her yüklemede anahtar sayısı, işaret, bekleyen anahtarları; ayrılışta aynısı) k6'ya eklendi; olay tekrar görülünce hangi geçişte
  boşaldığı okunabilecek.
- **16 Aralık teşhisi (§18):** V-1 ve V-2 için sınama kökeni (düzenek / ortam) sorunu GÜÇLÜ BİÇİMDE DESTEKLENDİ (Playwright Chromium, file:// kökeni + belge başı
  başlangıç betiği → ilk okunan depo zaman zaman boş ve kalıcı boş); ürün kodu olmadan yeniden üretildi, https test kökeninde
  görülmedi. 929 örnekleriyle bağ çıkarımdır (o koşularda iz yoktu). Ürün kodu değişmedi.

### 17.4 Açık sınırlar (bu yolun kalıcı sınırları)
- Sahipsiz eski kopya cihazda DÜZ METİN kalır: otomatik silme yolu yok (sahibi bilinmediği için seçim); yalnız açık işlemle açılır.
- Eski kopyalarda `firma` alanı yok: firma doğrulaması yalnız cihazdaki firma deposu kimliğine dayanır.
- localStorage geri düşüşünde (IndexedDB yok) `topluYaz` bölünmez DEĞİL.
- İndirilen kurtarma dosyasının güvenli saklanması kullanıcının ayrı sorumluluğu (§16.2); cihaz temizliği ona ulaşmaz.
- Doğrulama onayı kullanıcı beyanıdır; tarayıcı dosyanın diske yazıldığını bildirmez.
- KR165 istemci kapısıdır; sunucu tarafı tam tablo kapanışı yok (7-0b önkoşulu, açık).
- Ölçülmedi: Safari / Firefox / mobil tarayıcı depoları; otomatik çıkış uçtan uca; sahipsiz işlemin gerçek geri yüklemeyi tamamladığı
  dal (doğrulama hep İPTAL edildi).

### 17.5 Durum
Bu özel kurtarma yolu yukarıdaki sınırlarla kaydedildi; **AÇIK KABUL SINIRI** olarak kalır. Kart fiyatı diliminin dar yerel kabulü
(§14) korunabilir; **tüm cihaz verilerinin güvenliği kabul edilmiş SAYILMAZ** (V-1, V-2 açık; üç temiz tekrar nedeni bilinmeyen kaybın giderildiğini kanıtlamaz). Canlı, main, yayın, sürüm kapısı kapsam dışı.
16 Aralık ek (§18): V-1 / V-2 için sınama kökeni sorunu güçlü biçimde desteklendi; kullanıcı kararıyla bu kanıt ve sınırlarla TEŞHİS EDİLDİ; kart fiyatı dar yerel kabulü korunur, tüm cihaz verilerinin
güvenliği yine kabul edilmiş SAYILMAZ (bu karar kullanıcınındır).

### 17.6 7a / 7b / 7c — kalanlar, tek öncelik listesi (öneri; sıra seçimdir)
| # | İş | Dilim | Neden bu sırada |
|---|---|---|---|
| 0 | V-1 / V-2 nedeninin bulunması (cihaz verisi; yükleme izi hazır) — **16 Aralık: teşhis edildi — sınama kökeni sorunu güçlü biçimde desteklendi, §18; durdurma kaldırıldı (kullanıcı)** | önkoşul | Her dilimin yerel kopya ölçümleri bu iki bulgu açıkken güvenilmez; yeni dilimden önce |
| 1 | Hakediş / düzeltme cari satırı tutarı + `car_hareket.tutar/ek` okuma kapanışı; bakiyenin sunucu işlevinden okunması | 7b | Bugün yetkisize açık ana delik (238 §3.3); model 2 mali kayıtları bunun üzerinde |
| 2 | `car_hareket.aciklama` içindeki tutar metni (K-6/7-4) | 7b | Sütun kapansa da metinden okunur; 1 ile birlikte karar |
| 3 | İşlem belgelerindeki fiyat (Y7): `siparis_kalemleri.fiyat`, hareket kalemi `ek.birimFiyat`, `sonAlisFiyatlari`, `stk_fis` tutar/kalem | 7c + 7b | Kart fiyatıyla çoğu zaman aynı değer; açıkken "ürün fiyatı gizli" denemez |
| 4 | `teklifler.veri` / `faturalar.veri` içerik yapısı ölçümü, sonra kapanış | 7c / 7b | İçerik incelenmedi (229 §9); ilk iş ölçüm |
| 5 | `tanimlar` ayrıştırması (fiyat grupları, ara proses ücreti, maaş, şablon işçiliği) | 7c + 7a ortak önkoşul | Tek satır `using(true)`; 7a ve 7c'nin Tanımlar alanları buna bağlı |
| 6 | `cariler.fiyat_grubu`, kasa (`kas_*`, `muhasebe`) | 7c / 7b | Daha dar etki |
| 7 | 7a önkoşulları: teslim ücreti sunucuda (ya da D1), aylık maaş tahakkuku sunucu işlevine; B6 maaş yazma reddi | 7a | Ücreti görmeyen oturum bugün teslim / tahakkuku doğru yazamaz |
| 8 | 7a alanları: `proses_ucretleri`, ara proses ücretleri, `bolumTahakkuklari`, `tamir_ucret` (ücret taşıma YOK) | 7a | 7'ye bağlı |
| 9 | Sunucu tarafı tam tablo kapanışı (KR165 yalnız istemcide) | 7a–7c ortak | Eski istemci / doğrudan REST yolunu kapatır |
| 10 | İndirim / maliyet / kâr alanları | 7c | Envanter eksik; önce kaynak taraması |
Canlı bayrak, sürüm kapısı, main, yayın bu listenin dışında ve ayrı onay ister.


## 18. V-1 / V-2 teşhisi (16 Aralık; YALNIZ YEREL, yalnız sınama düzeneği — ürün kodu DEĞİŞMEDİ)

Kullanıcı (aynen özet): kart fiyatı diliminin dar yerel kabulü korunsun; yalnız V-1/V-2 teşhisi, 7b'ye geçilmez. Başlangıç verisi
bir kez kurulsun, sonraki yüklemelerde kendiliğinden yeniden tohumlama olmasın. Bekleyen kayıtların ve kurtarma kopyasının bütün
yazma/silme yolları, firma taşıma ve depo işlemleri kimlikleriyle izlensin; aynı kaydın hangi adımda kaybolduğu gösterilsin. İlk
kayıpta koşu durup tarayıcı deposu ve izler korunsun; temiz tekrarlar başarısız kanıtın üstünü örtmesin. Kök neden düzenekten
çıkarsa önce/sonra kanıtlansın; ürün hatasıysa yalnız gerekli düzeltme. Boş bulut yanıtında girişsiz açılma ayrı açık kayıtta.

### 18.1 Düzenek değişikliği (test/inceleme)
- **Tohum bir kez:** `k6-kurtarma-kopyasi.js` başlangıç verisini YALNIZ bir kez, uygulama açılmadan önce boş bir sayfada
  (`ortak.uygulamaAc` yeni `ilkKanca` seçeneği) localStorage'a yazar; yükleme başına tohum betiği ve "eksikse yeniden yaz" KALDIRILDI.
  `yerelKipDenetle` artık iyileştirmez: `atolye:` kaydı belirirse koşu DURUR (V-2).
- **İz (`test/inceleme/k6-iz.js`, yeni):** `Storage.prototype` (yalnız localStorage) setItem/removeItem/clear; IndexedDB
  `put/add/delete/clear` (`atolye-depo*`), `deleteDatabase`. Her yüklemede sayfanın hiçbir betiği çalışmadan ÖNCE beklenen hâl ile
  gerçek karşılaştırılır (localStorage eşzamanlı, IndexedDB 1,5 sn sonra yeniden). Olaysız eksilme → `KAYIP-LS` / `KAYIP-IDB`;
  toplu silme → `LS-CLEAR` / `IDB-DELETEDB`. Bekleyen kimlikleri (`Y:<tablo anahtarı>`, `K:tablo/id`, `K:tablo/alt/id`)
  `bekleyen:yazma`, `bekleyen:kayitlar`, `bekleyen:park…` ve `firma:sakli:…` değerlerinden çıkarılır; her kimliğin hangi anahtara
  hangi adımda girdiği / çıktığı ve çıkaran işlevin yığını "kimlik çizelgesi"ne yazılır.
- **Durma ve kanıt:** ilk kayıpta koşu durur (çıkış kodu 3), `kanitAl`: `neden.json`, localStorage / sessionStorage / IndexedDB
  dökümü, ekran görüntüsü, `iz.jsonl`, `kimlik-cizelgesi.txt`.
- **sessionStorage sıfırlanması kör noktası (bu turda kapatıldı):** iz beklenen hâli sessionStorage'da tutar; sessionStorage boş
  gelen yüklemede (18.3) sayfa içi karşılaştırma yapılamıyordu. Node tarafına ayna eklendi (ilgili anahtar → özet, LS olaylarından);
  böyle bir yüklemede karşılaştırmayı ayna yapar. sessionStorage sıfırlanması DÜZENEK OLAYI olarak ayrı sayılır, koşuyu durdurmaz
  (seçim: veri kaybı değildir; durdurmak V-1 avını kısaltırdı).
- **Negatif kontroller** (`K6_SINAMA_KAYIP`, tarayıcı tarafından CDP ile, sayfa JS'i atlanarak silip yenileme):
  `ls` (`bekleyen:yazma`) → "KAYIP-LS · adım R2", çizelgede "OLAYSIZ KAYBOLDU"; `idb` (kurtarma kopyası) → "KAYIP-IDB · adım R2";
  `ssls` (sessionStorage + `bekleyen:yazma` birlikte) → "KAYIP-LS · sessionStorage sıfırlanan yüklemede Node aynasıyla · adım R2".
  Üçünde de çıkış 3, kanıt dizini dolu.
- **Köken:** k6 varsayılanı https test kökeni (`https://atolye-test.invalid/`, ortak `TEST_KOK`; k5 ile aynı) — bkz. 18.3.
- `test/inceleme/k6-eski-iz.js` (teşhis aracı): 663bd990'daki eski düzenek AYNEN (yükleme başına koşullu yeniden tohum, iyileştiren
  `yerelKipDenetle`) + yalnız edilgen iz. V-1/V-2'nin ilk görüldüğü düzenekte avlamak için.

### 18.2 Ölçümler (hepsi yerel; Playwright Chromium, kalıcı olmayan bağlam; köken satır satır)
Hepsi bu turda, yerelde; "koşu" = tam k6 akışı (Y → R1 → R2 → L1 → T → … → F2), "geçiş" = tek gezinme denemesi.

| # | Düzenek | Köken | Ölçüm | localStorage kaybı | sessionStorage boş gelen yükleme |
|---|---|---|---|---|---|
| 1 | Yeni (tohum bir kez + iz) | file:// | 18 koşu (a1–a18) + 1 (k1): hepsi 68 geçti / 0 kaldı | 0 | 3 (a7, a8, a18 — hepsi boş sayfa → test.html İLK geçişi) |
| 2 | Eski (663bd990, yükleme başına koşullu tohum) + edilgen iz | file:// | 12 koşu (e1–e6, f1–f6): 11 × 67/0; e6 DURDU | 0 | 1 (e6 — T çıkışının uygulama yenilemesinde; o sürümde iz eşiği bunu "kayıp" sayıp durdurdu; localStorage 10 anahtar SAĞLAM) |
| 3 | Uygulamasız, başlangıç betiksiz (iki boş sayfa) | file:// / http | 900 geçiş (goto / reload / JS reload) | 0 | 0 |
| 4 | ortak başlangıç betikleri + köprü + iz, gerçek test.html, uygulama çizilmeden | file:// | 480 geçiş (3×40 yineleme × 4) | 0 | 17 (hepsi boş sayfa → test.html) |
| 5 | 4 ile aynı, hedef UYGULAMA KODSUZ ikinci boş dosya | file:// | 320 geçiş | 0 | 7 |
| 6 | 4 ile aynı, yazma ile gezinme arasında 500 ms bekleme | file:// | 320 geçiş | 0 | 10 (bekleme düzeltmiyor → yazma-gezinme yarışı DEĞİL) |
| 7 | 5 ile aynı ama İZ YOK (yalnız ortak + köprü) | file:// | 320 geçiş | **13** | 0 |
| 8 | **ÜRÜN KODU YOK** (`k6-depo-koken.js`: köprü/ortak/uygulama yok), başlangıç betiği önce localStorage okur | file:// | 40 yineleme | **7/40, sonraki yenilemede de YOK (kalıcı)** | 0 |
| 9 | 8 ile aynı, başlangıç betiği önce sessionStorage okur | file:// | 40 | 0 | **6/40, kalıcı** |
| 10 | 8 ile aynı, başlangıç betiği YOK | file:// | 40 | 0 | 0 |
| 11 | 8 ile aynı | **http** (127.0.0.1) | 40 | 0 | 0 |
| 12 | Yeni düzenek | **https test kökeni** | h0 + hy1–hy6: 7 koşu, hepsi 68 geçti / 0 kaldı; iz: her koşuda YUKLEME-ILK 1, KAYIP 0 | 0 | 0 |
| 13 | Eski düzenek + iz (`K6_KOKEN=https`) | **https test kökeni** | hg1–hg6: 6 koşu, hepsi 67 geçti / 0 kaldı; iz: her koşuda YUKLEME-ILK 1, KAYIP 0 | 0 | 0 |

https koşu sayısı (satır 12–13): **13** = h0 (ilk doğrulama, tek koşu) + 12 toplu ölçüm (hy1–hy6, hg1–hg6). Ara raporlardaki
"12/12 temiz" yalnız toplu ölçümü sayar; h0 ile birlikte 13/13 temiz (rc 0, iz kaybı 0, sessionStorage boş yükleme 0).

Negatif kontroller (dedektör çalışıyor mu): file:// — `ls` → KAYIP-LS · R2, `idb` → KAYIP-IDB · R2, `ssls` → KAYIP-LS (Node
aynasıyla) · R2; https — `ls` → KAYIP-LS · R2, `ssls` → KAYIP-LS (Node aynasıyla) · R2. Hepsinde çıkış 3, depo + iz dökümü alındı.
Kanıt dizinleri çalışma alanında (`<calisma>/v12/…`); seçilmiş maskeli özet `test/inceleme/k6-v1v2-teshis-sonuc.txt`.
Ürünün sessionStorage kullanımı tarandı: yalnız sürüm geçişi (030), açık pencereler (095), kilit yeniden açılış zamanı (100); hiçbiri
bekleyen kayıtlara / kurtarma kopyasına dokunmuyor. Ürün kodunda localStorage'ı toplu silen yol yok (§17.3 taraması geçerli).

### 18.3 Kök neden — sınama kökeni (düzenek / ortam) sorunu güçlü biçimde desteklendi (önce / sonra)
- **Olgu (ürün kodu olmadan yeniden üretildi, satır 8–11):** Playwright Chromium'da file:// kökeninde, gezinmeden sonra belge
  başında çalışan bir başlangıç betiği (`addInitScript`) bir depoya İLK kez eriştiğinde o depo (localStorage YA DA sessionStorage —
  hangisine önce erişildiyse) zaman zaman BOŞ görünür ve sonraki yenilemede de boş kalır. Başlangıç betiği yoksa ya da köken
  http(s) ise görülmedi. Bekleme süresi düzeltmiyor (satır 6).
- **Bu projede zaten bilinen olgu:** `test/ortak.js` 17 Kasım notu (v1.744.24) "file:// kökeninde Chromium, taze tarayıcının ilk
  belgesinin yerel depo yazmalarını … bazen tümüyle düşürüyor — https'te 0" der ve `TEST_KOK` (https test kökeni) getirir; k5 bu
  kökeni kullanır. **k6 (928'de k5'ten türetilirken) file:// ile yazıldı — düzenek hatası.**
- **V-1 / V-2 ile ilişki (çıkarım — 929 koşularında iz yoktu, doğrudan gözlenmedi):** 929 düzeneğinde her yüklemenin ilk başlangıç
  betikleri localStorage'ı okuyordu (yükleme izi + tohum işareti). Olgu localStorage'a denk gelince: işaret yok → tohum yeniden
  yazıldı (V-2'nin 9 `atolye:` anahtarı) ve `bekleyen:*` gitti, açılış sahibi "oturumsuz" yazdı (V-1). Bu turdaki izli düzeneklerde
  ilk erişilen depo sessionStorage olduğundan olgu sessionStorage'a düştü (satır 1, 2, 4–6); iz kaldırılınca yine localStorage'a
  döndü (satır 7). Belirtiler, yer (yükleme başı) ve sıklık V-1/V-2 ile uyumlu.
- **Önce / sonra:** önce = file:// (satır 1, 2, 4–9: olgu var); sonra = https test kökeni (satır 11–13: olgu yok). Düzeltme yalnız
  düzenekte: k6 varsayılanı https test kökeni (`K6_KOKEN=file` eski düzeni yeniden üretmek için kalır); `k6-eski-iz.js`
  `K6_KOKEN=https` ile aynı karşılaştırmayı yapar.

### 18.4 Durum
- V-1 / V-2: sınama kökeni sorunu (file:// + Playwright başlangıç betiği) GÜÇLÜ BİÇİMDE DESTEKLENDİ — olgu ürün kodu olmadan yeniden
  üretildi, https kökeninde görülmedi. "Kesin ürün hatası değildi" DENMEZ: 929 örnekleriyle bağ doğrudan izlenmedi. Ürün kodunda değişiklik GEREKMEDİ ve YAPILMADI (src, sürüm, HTML değişmedi).
- Sınırlar: (a) 929'daki somut V-1/V-2 örneklerinin bu olaydan geldiği izle doğrudan gösterilemez (o koşularda iz yoktu) — güçlü
  çıkarım; (b) https "sonra" ölçümü 13 tam koşu (7 yeni + 6 eski düzenek) + 40 yineleme: seyrek bir olayın yokluğu bu sayıyla sınırlı güvence verir;
  (c) Safari / Firefox / mobil tarayıcılar ve gerçek kullanıcı tarayıcısı ÖLÇÜLMEDİ (gerçek uygulama https'ten, başlangıç betiği
  olmadan açılır; olgunun ön koşulu orada yok — bu da bir çıkarım).
- Yan etki (açık iş, bu turun dışında): `ortak.uygulamaAc` varsayılanı file:// ve firma başlangıç betiği localStorage'ı ilk okur →
  gezinme / yenileme içeren öteki senaryolar da aynı olguya açık (CLAUDE.md'deki "paralel koşuda oynak senaryolar"ın bir kısmını
  açıklayabilir; ÖLÇÜLMEDİ).
- Kart fiyatı diliminin dar yerel kabulü korunur. TÜM cihaz verilerinin güvenliği kabul edilmiş SAYILMAZ (bu karar kullanıcınındır;
  bu tur V-1/V-2 için yalnız sınama kökeni sorununu güçlü biçimde destekledi). 7b'ye geçilmedi. Canlı, main, yayın, sürüm kapısı kapsam dışı.

### 18.4a Kullanıcı kaydı (16 Aralık)
Kullanıcı: teşhis V-1/V-2'nin geliştirmeyi durdurmasını kaldırmak için yeterli; ifade "kesin ürün hatası değildi" değil,
"sınama kökeni sorunu güçlü biçimde desteklendi". **V-1 / V-2 bu kanıt ve 18.4 sınırlarıyla TEŞHİS EDİLMİŞ kaydedildi.** Ek tekrar
koşusu AÇILMAYACAK. Yenileme ve kalıcı depo kullanan sonraki sınamalar https test kökeninden açılır (§19.1). Tüm cihaz verileri için
genel güvenlik kabulü VERİLMEDİ; kart fiyatı diliminin dar yerel kabulü korunur; kalan mali gizlilik işlerine ilerlenebilir.

### 18.5 Ayrı açık kayıt — boş bulut yanıtında girişsiz açılış (KANITLANMADI, ÖLÇÜLMEDİ)
- Gözlem (929 düzenek geliştirmesi sırasında): sınama düzeneği her bulut okumasına boş liste (`[]`) döndürürken, çıkıştan sonra
  uygulama GİRİŞ EKRANI GÖSTERMEDEN açıldı; IndexedDB'deki tanımlar sağlamdı (giriş açık, 2 kullanıcı).
- Gereken davranış (kullanıcı): gerçek firma boş veriden kendiliğinden "giriş gerekmiyor" sonucuna GEÇMEMELİ.
- **16 Aralık güncellemesi: hedefli ölçüm yapıldı — §19.2; mevcut firmada VAR (M-BOS).** Aşağıdaki ilk satır tarihsel kayıttır.
- Durum (ilk kayıt): bu davranışın ürün davranışı olarak VARLIĞI KANITLANMADI; nedeni izlenmedi; tek gözlem düzenek kurgusunda (her okuma boş).
  Ürün kodu değiştirilmedi. Ayrı iş: boş bulut yanıtı + yerel tanımlar sağlam hâlinde açılış kararının hedefli ölçümü.


## 19. Sınama kökeni kuralı, boş bulut yanıtında açılış ölçümü, 7b ilk dilim önerisi (16 Aralık; YALNIZ YEREL — ürün kodu DEĞİŞMEDİ)

### 19.1 Sınama kökeni kuralı (kullanıcı kararı, §18.4a)
- Yenileme / gezinme yapıp kalıcı depoyu (IndexedDB, localStorage) denetleyen YENİ sınamalar https test kökeninden açılır
  (`ortak.uygulamaAc({adres: TEST_KOK+"test.html"})`; ortak yardımcının varsayılanı DEĞİŞMEDİ, file:// kalır).
- `test/kok-denetim.js` (kosu.sh başında; rc≠0 → koşu HATA): `reload` / `.goto(` içeren ve https / http kökeni kullanmayan dosyayı
  yakalar; bilinçli istisna `// kok-denetim: file-gerekli <neden>`. Bugünkü 19 eski dosya ESKİ listesinde: **ÖLÇÜLMEDİ, çözülmüş
  SAYILMAZ**; liste yalnız küçülür (listeden çıkan / silinen dosya denetimi düşürür). CLAUDE.md'ye 3 satır kural.
- İlgili regresyon (yalnız bu değişiklik): 8 senaryo (firma-secimi, oturum, bekleyen-yazma, yenileme-ekran, depo-koprusu,
  cevrimdisi-kilit, surum-duyuru, oturum-dustu) çıkış 0, altınla AYNI. Eski oynaklıkların hiçbiri bununla çözülmüş SAYILMAZ.

### 19.2 Boş / hatalı bulut okumasında açılış — tek, sınırlı hedefli ölçüm
Betik `test/inceleme/k8-bos-bulut-acilis.js`, çıktı `test/inceleme/k8-bos-bulut-acilis-sonuc.txt` (https kökeni; istemci 1.744.929
paketi; bulut REST taklidi; tek koşu, tekrar yok). Hazırlık her çeşitte aynı: mevcut firma (tanımlarda giriş AÇIK), Yönetici olmayan
test kullanıcısı girer; bulut okumaları düşerken uygulamanın kendi yazma yolu bir ürün adı değişikliğini bekleyen deftere düşürür.
**Düzenek müdahalesi (seçim, betikte yazılı):** M-BOS / M-HATA / M-BOS-O'da defterde yalnız `stok:items` bırakıldı (tanım / fiş defteri
yeniden gönderimi sunucu okuması istediği için kendiliğinden boşalmıyor); 929 gözlemine benzer koşul budur. M-BOS-T özgün defteri korur.
Sonra çıkış (M-BOS-O hariç), bulut okuması boş (`200 []`) ya da hata (`500`), yazmalar açık, yenile, `online` olayı.

| Çeşit | Koşul | Açılış | GET dışı istekler (oturum jetonu) | Sonuç |
|---|---|---|---|---|
| **M-BOS** | mevcut firma, oturum yok, okuma `[]`, defter = `stok:items` | **GİRİŞSİZ açıldı** (menü + "TK"; giriş ekranı YOK) | `rpc/site_kayit_listesi` ×2, `gunluk` (onarım kaydı, kullanıcı "Bilinmeyen"), **`rpc/korumali_yaz` tablo `urunler`, 1 satır, satır bekleyen ad değişikliğini TAŞIYOR** — hepsi JETONSUZ (anon anahtar) | **İHLAL** (açılış, ürün yazması, veri yazması, günlük — 4 ölçüt kaldı; bekleyen cihazda duruyor geçti): yetkili oturum varmış gibi açıldı ve bekleyen yazma oturumsuz GÖNDERİLDİ. Defterde kayıt kaldı (taklit `[]` döndürdü; gerçek sunucunun anon `korumali_yaz`'ı kabul edip etmeyeceği ÖLÇÜLMEDİ) |
| M-BOS-T | aynı, defterde tanımlar da bekliyor | giriş ekranı | yalnız `gunluk` (onarım, jetonsuz) | açılış ve veri yazması doğru; oturumsuz günlük yazması var |
| M-HATA | okuma `500` | giriş ekranı | yalnız `gunluk` (onarım, jetonsuz) | açılış ve veri yazması doğru; oturumsuz günlük yazması var. Açılıştan sonra deftere `tanimlar:data` eklendi — hangi yazmanın düştüğü İZLENMEDİ |
| M-BOS-O | kayıtlı oturum (jeton) ile, okuma `[]` | açıldı (oturum var) | aynı istekler JETONLU; bekleyen ürün satırı jetonla gönderildi | ölçüt (tanımlar `girisAktifMi=false` ile buluta YAZILMADI) geçti; oturumlu gönderim beklenen davranış |
| YENİ | boş cihaz + boş bulut (yeni firma kurulumu) | girişsiz açıldı | yalnız `rpc/site_kayit_listesi` ×4 (okuma); veri yazması yok | **ayrı durum** — yeni firma kurulumu; ihlal sayılmadı, kural kararı kullanıcının |

Toplam 18 geçti / 6 kaldı (rc=1, temiz DEĞİL): M-BOS'ta 4 ölçüt; M-BOS-T ve M-HATA'da birer ölçüt ("oturumsuz günlük yazması yok").
- **Neden (koddan çıkarım, ölçümle tutarlı; satır satır izlenmedi):** `090-yukleme` bulut `tanimlar` okuması boş dizi dönünce
  `bulut.tanimlar` null kalır, yerel IndexedDB tanımları yalnız `bekleyenler["tanimlar:data"]` varsa kullanılır; yoksa varsayılan
  `t` (`girisAktifMi:false`) ile `yazmaGirisDurumuBildir(false)` → `girisGerekli` false → `yazmaOturumu` "acik" → bekleyen ve açılış
  yazmaları oturumsuz gider. Hata (500) yolu yerel kopyaya düştüğü için giriş korunuyor; ayrım yalnız "başarılı ama boş" yanıtta.
- Gerçekçi risk (çıkarım, ölçülmedi): RLS'nin anon / süresi geçmiş oturuma hata değil `200 []` döndürmesi bu yolu canlıda açar.
- Ayrı küçük bulgu: açılıştaki "Fiş defterinden eksik alan onarımı" günlük kaydı (`100-app.jsx:959-968`) giriş beklenirken
  oturumsuz ve "Bilinmeyen" adıyla yazılıyor (mevcut firmanın tüm çeşitlerinde).
- **Dar düzeltme önerisi (UYGULANMADI; ayrı onay, sürüm artışı + tam akış ister):** (a) bulut tanımlar okuması başarılı ama BOŞ
  döner ve cihazda bu firmanın yerel tanımları giriş AÇIK gösteriyorsa (ya da `_girisAktifIpucu` daha önce true idiyse) açılış
  varsayılana DÜŞMEZ: giriş kararı yerel tanımlardan verilir (giriş ekranı), yazma kapısı gerçek giriş olana kadar kapalı kalır;
  bulut "boş" yanıtı firma verisini silmiş gibi yorumlanmaz. (b) Yerelde tanım hiç yoksa (YENİ) bugünkü kurulum davranışı değişmez.
  (c) Onarım günlük kaydı oturum açılana kadar bekletilir (yazma kapısından geçer). Sınama: k8 çeşitleri sonrası ölçüt, ilgili
  senaryolar (oturum, firma-secimi, bekleyen-yazma, cevrimdisi-kilit, acilis-giris).

### 19.3 7b — ilk dar uygulama dilimi ÖNERİSİ (7b-1; kod yok, yalnız öneri — kullanıcı onayı bekler)
Kaynak yalnız mevcut envanter: 238 §3.3, §5, §7, §8 sıra 5, §9 (K-6/7-4, K-6/7-5); 237 K-5-5 / 5-K12; 239 §2 (yazma koruması
tablosu: fiş / `car_hareket` "alan bekçisi yok, ölçülmedi"); §17.6 satır 1–2. Yeni kapsam eklenmedi.

**Kapsam (yalnız `car_hareket` tutarı — §17.6 satır 1 + 2):**
1. **Önce ölçüm (238 §0.4 kuralı: okuma, yazma koruması sınanmadan kapanmaz):** `car_hareket` yazma yolları — model 1 fiş yazımı
   (`078-fisyaz.jsx:243-251`), bekleyen defter (Jut) yeniden gönderimi, model 2 hakediş / düzeltme işlevleri — tutar / `ek` tutar
   anahtarları (`resmiTutar`, `birimFiyat`, `miktar`) EKSİK / boş gelen tam satırla siliniyor mu (§2.2 (i)–(v), yerel PG).
2. **Yazma bekçisi** (7-0a deseni): `car_hareket.tutar` + `ek` tutar anahtarları; `gor.cari` izni bu dilimde doğar, Yönetici dışına
   kapalı (K-6/7-1).
3. **Okuma kapanışı (bayrakla, 7-0b-1 deseni):** taban `car_hareket` okuması kapanır; istemcinin okuduğu `cari_hareketleri` /
   `car_eski_hareketler_g` maskeli olur (`gorebilir('gor.cari')` değilse tutar / `ek` tutar anahtarları null + `gizli_alanlar`).
   Model 2 hakediş / düzeltme satırları aynı görünümden geçtiği için ana delik (§17.6 satır 1) burada kapanır.
4. **Açıklama (K-6/7-4):** yetkisiz okumada tutar sızdıran eski açıklama gizlenir, metin veritabanında aynen kalır; yeni kayıtta tutar
   açıklamaya yazılmaz. Tespit biçimi KARAR İSTER (aşağıda S-1).
5. **Bakiye:** sunucu işlevinden (emsal `stk2_a4d_bakiye`); yetkiliye tutar, yetkisize "—, yetkiniz yok". İstemci bakiye hesabı
   (`200-cari-sabit.jsx:251`) yetkisizde çalıştırılmaz; yetkilide sunucu ile aynı sonuç ölçütü.
6. **Aynı dilimdeki yan kanallar (238 §5, §7 — yalnız `car_hareket` için):** değişiklik dinleme, çöp / silinen arşiv kopyası, IndexedDB
   okuma önbelleği (7-0b-1 sahipliği üstünde), günlük yedek, Excel özeti cari bakiyesi (`093:331-377`), cari ekstre yazdırma / Excel,
   `fis_listesi`'nin cari satırı, gün sonu cari içeriği (K-6/7-8).

**Dilim DIŞI (sonraki dilimler, sıra §17.6):** `stk_fis` tutar / KDV / kur ve kalem fiyatı, `siparis_kalemleri.fiyat`,
`ek.birimFiyat` (hareket kalemi), `sonAlisFiyatlari` (satır 3); `teklifler` / `faturalar` (4); kasa / `muhasebe` (6); indirim /
maliyet / kâr (10); canlı bayrak, sürüm kapısı, main, yayın.

**Kabul ölçütleri (yerel; rol rol):** yetkisiz rol REST ve istemciyle `car_hareket` tutarını / tutarlı açıklamayı alamaz; yetkili alır;
yetkilide her mali kayıt (hakediş, düzeltme) ekstre ve bakiyede **bir kez** (5-K12), sunucu bakiyesi = istemci bakiyesi; yetkisiz
okuyup geri yazınca tutar değişmez, farklı tutar → açık ret, bekleyen defter tekrarında ezilmez (§2.2 (i)–(v)); yan kanalların her
birinde yetkisizde gizli değer = 0 (biri ölçülmezse "ölçülmedi" ile sunulur); eski istemci + maskeli sunucu ayrıca ölçülür;
A1–A4 takımları + ilgili ekranlar + `kosu.sh` AYNI.

**Kullanıcı kararı gereken sorular** (16 Aralık: KARARA BAĞLANDI — §19.4; aşağıdaki seçenekler tarihsel kayıttır):
- S-1 Açıklama: (a) yetkisize `car_hareket.aciklama` tümden gizli (en az sızıntı; tutarsız açıklama da kaybolur — öneri, seçim) mi,
  (b) yalnız tutar kalıbı ("× … ₺", "İndirim %N") eşleşen açıklama mı gizlensin (kalıp kaçırabilir)?
- S-2 Yetkisiz cari ekranı: hareket listesi tutarsız ("—") gösterilsin mi (öneri), yoksa ekstre bütünüyle kapalı mı?
- S-3 Fiş kaynaklı `car_hareket` satırı tutarı (fiş toplamı) K-6/7-5 gereği `gor.cari` VE ilgili fiyat izni ister; 7b-1'de yalnız
  `gor.cari` ile maskelenip fiyat izni koşulu satır 3 dilimine mi bırakılsın (öneri), yoksa birlikte mi?

### 19.4 7b kararları (kullanıcı, 16 Aralık — kayıt; 7b KODUNA BU TURDA BAŞLANMADI)
Kullanıcının sözleri aynen; "Plana etkisi" Claude'un çevirisidir (seçim olan yerler işaretli).

| # | Kullanıcı kararı | Plana etkisi (7b-1 ve sonrası) |
|---|---|---|
| **S-1** | "Serbest açıklama yetkisize tümden gizlensin; güvenli belge türü/numarası ayrı gösterilebilir." | Maskeli görünümde yetkisize `car_hareket.aciklama` hiç dönmez (kalıp araması YOK). Belge türü ve numarası (fiş / makbuz / hakediş türü ve no) ayrı, tutar taşımayan alanlardan gösterilebilir — hangi sütunların "güvenli" olduğu 7b-1 envanter adımında satır satır listelenir (seçim: yalnız tür + numara + tarih). Veritabanındaki metin değişmez (K-6/7-4). |
| **S-2** | "Yalnız cari görüntüleme hakkı olan kullanıcı hareketleri tutarsız görebilsin; bakiye, toplam ve mali dışa aktarım kapalı olsun." | Cari görüntüleme hakkı var + `gor.cari` yok → hareket listesi tutarsız (tutar "—"); bakiye, toplam (liste / kart / ekstre altı), mali dışa aktarım (Excel / yazdırma / ekstre çıktısı) KAPALI. Cari görüntüleme hakkı yoksa bugünkü gibi ekran kapalı. |
| **S-3** | "Önceki birleşik izin kararını koruyalım. Fiş kaynaklı toplam/KDV/kur/cari etkisi için gor.cari ve ilgili alış/satış fiyat izni birlikte gereksin. Eksik izinle açılmasın; uygulaması sonraya kalıyorsa satırın mali alanları kapalı kalsın." | K-6/7-5 aynen: fiş kaynaklı cari satırının toplam / KDV / kur / cari etkisi `gor.cari` **VE** fişin türüne göre `gor.alis` / `gor.satis` ister. 7b-1 bu birleşik koşulu uygulayamıyorsa (fiş türü sunucuda ayırt edilemiyorsa) o satırların mali alanları HERKESE kapalı kalır (yetkili için de açılmaz) — kısmi izinle açılma YOK. |

**Öncelik (kullanıcı):** "önce açılış ve yazma kapısı, ardından mali gizlilik." Açılış ve yazma kapısı düzeltmesi §20 (1.744.930).


## 20. Açılış ve yazma kapısı düzeltmesi — istemci 1.744.930 ADAYI (16 Aralık; YALNIZ YEREL)
Kullanıcı önceliği: "önce açılış ve yazma kapısı, ardından mali gizlilik." §19.2 dar düzeltme önerisi uygulandı. Canlı / main / yayın /
`surum.json` / sürüm kapısı YOK; 7b koduna başlanmadı. Tüm cihaz verileri için genel güvenlik kabulü VERİLMEDİ.

### 20.1 Değişiklik (wm2 `src/`)
| Dosya | Değişiklik |
|---|---|
| `090-yukleme.jsx` | Bulut `tanimlar` okuması BAŞARILI ama BOŞ dönünce `bosBulutTanimKarari()`: cihazdaki bu firmanın yerel tanımları `girisAktifMi===true` → **"yerel"**: yükleme hata yoluna atılır (ileti 401 kalıbına uymaz) → yerel kopya yolu, giriş kararı yerel tanımlardan (giriş ekranı). Yerel tanım okunamıyor / bozuk ya da yerel tanım yok ama bekleyen defterin sahibi bu firmanın gerçek bir kullanıcısı → **"belirsiz"**: yazma kapısı kapalı (`yazmaGirisDurumuBildir(true)`), bulut giriş ekranı ("Giriş kararı doğrulanamadı"). Yerel tanım yok ve sahipli bekleyen yok → **"yeni"**: bugünkü yeni firma kurulumu davranışı DEĞİŞMEDİ. Seçim: yerel tanımı girişsiz (`girisAktifMi=false`) olan firma da değişmedi. |
| `030-supabase.jsx` | `yazmaOturumuAcikMi`: "bilinmiyor" durumunda yazmaya yalnız giriş ipucu AÇIKÇA `false` iken izin (önceden ipucu yokken jeton varsa da açıktı) — "giriş kararı belirsizse yazma kapalı". |
| `100-app.jsx` | Açılış onarım / peşin bağ efekti `yazmaOturumu !== "acik"` iken çalışmaz (bağımlılıklara eklendi): "Fiş defterinden eksik alan onarımı" günlüğü giriş kararını ve oturumu bekler. |
| `015-sabitler.jsx` | `SURUM` 1.744.930, `SURUM_NOTU` "YALNIZ YEREL (açılış ve yazma kapısı)", `SURUM_GECMISI` kaydı. |

`./yap.sh` rc 0, tüm denetimler temiz → `atolye-erp-v1.744.930.html` (yerel aday; commit'lenmedi, yayınlanmadı).

### 20.2 k8 — beş çeşit önce (929) / sonra (930) (bulut REST taklidi; tek koşu her biri)
Önce: `test/inceleme/k8-bos-bulut-acilis-sonuc.txt` (önceki tur) — bu turda 929'da yeniden koşuldu, aynı **18 geçti / 6 kaldı** (aynı 6 ölçüt).
Sonra: `test/inceleme/k8-bos-bulut-acilis-sonuc-930.txt` — **24 geçti / 0 kaldı**.

| Çeşit | 929 (önce) | 930 (sonra) |
|---|---|---|
| M-BOS (oturum yok, okuma `[]`) | GİRİŞSİZ açıldı ("TK"); jetonsuz `korumali_yaz urunler` bekleyeni taşıdı; jetonsuz onarım günlüğü — 4 ölçüt kaldı | giriş ekranı; GET dışı istek YOK; defter `stok:items` + `tanimlar:data` (cihazda) |
| M-BOS-T (tanım bekleyeni de var) | giriş ekranı; jetonsuz onarım günlüğü — 1 ölçüt kaldı | giriş ekranı; GET dışı istek YOK; defter değişmedi |
| M-HATA (okuma 500) | giriş ekranı; jetonsuz onarım günlüğü — 1 ölçüt kaldı | giriş ekranı; GET dışı istek YOK |
| M-BOS-O (kayıtlı oturum, okuma `[]`) | oturumla açıldı; jetonlu gönderim | oturumla açıldı ("KY"); hepsi JETONLU: `site_kayit_listesi` ×2, `korumali_yaz urunler` (bekleyen), **`POST tanimlar` `girisAktifMi=true`** (929'da yoktu — §20.4), `gunluk` |
| YENİ (boş cihaz + boş bulut) | girişsiz açıldı (kurulum); yalnız okuma RPC'si | DEĞİŞMEDİ |

### 20.3 k9 — gerçek yerel PG köprüsü (`test/inceleme/k9-pg-oturumsuz-yazma.js`)
Her çeşit kendi veritabanında (`den210_m70a` şablonundan; eski tablolar yalnız `authenticated`, anon'a tablo hakkı ve `korumali_yaz` yok);
YAZMALAR gerçek PG'ye gider, yalnız OKUMALAR taklitle boşaltılır (seçim, betikte açık). Tek koşu her sürümde.
Sonuç: 930 **41 geçti / 0 kaldı (rc 0)** — `k9-pg-oturumsuz-yazma-sonuc-930.txt`; 929 **35 geçti / 6 kaldı** — `…-sonuc-929.txt`.

| Çeşit | Koşul | 929 | 930 |
|---|---|---|---|
| P-ANON | sayfadan doğrudan anon istek (uygulama kapısı devre dışı): `korumali_yaz`, POST / PATCH `urunler`, POST `tanimlar` (`girisAktifMi=false`), POST `cariler`, POST `gunluk` | altısı da **403 42501**; veritabanı değişmedi | aynı (sunucu davranışı; istemciden bağımsız) |
| P-BOS | g7yon girer, ürün adı bekleyen deftere düşer, çıkış; anon okumalar `[]` | **girişsiz açıldı** (1 ölçüt kaldı); jetonsuz `site_kayit_listesi` 403; veri yazması denemesi yok; ad değişmedi | giriş ekranı; GET dışı istek yok; ad değişmedi; bekleyen cihazda |
| P-BOS-O | kayıtlı oturum (yerel giriş ekranından, `oturum:aktif` g7yon); TÜM okumalar `[]` | bekleyen g7yon jetonuyla gitti, ad yazıldı | aynı: bekleyen YALNIZ g7yon jetonuyla (`korumali_yaz` 200), veritabanında ad = bekleyen değişiklik; jetonsuz istek yok; tanımlar `girisAktifMi=true` kaldı |
| **P-BOS-J** | bulut jetonu var, `oturum:aktif` YOK; TÜM okumalar `[]` | **girişsiz "TK" açıldı ve bekleyen g7yon jetonuyla GERÇEK PG'ye yazıldı** (ekrandaki kullanıcı ≠ isteğin kimliği; 5 ölçüt kaldı) | giriş ekranı; GET dışı istek YOK; ad değişmedi; bekleyen cihazda |
| P-BASKA | g7yon'un bekleyeni varken g7hic girer (gerçek okumalar) | gönderilmedi, g7yon adına park | aynı |
| P-YENI | boş cihaz, gerçek okumalar | anon okuma reddi → bulut giriş ekranı → g7yon girdi, açıldı; jetonsuz kabul edilen yazma yok | aynı |

Ölçüm düzeneği notu: ilk koşuda P-BOS-O'nun ön koşulu oluşmamıştı — hazırlık girişi BULUT ÖN GİRİŞ yolundan geçer ve bu yol
`oturum:aktif` kaydı bırakmaz (100 `setBulutOnGiris` efekti `oturumSakla` çağırmıyor). Kayıtlı oturum artık gerçek akışla kurulur
(jetonla yenileme → yerel giriş ekranı → giriş); eski koşul P-BOS-J olarak ayrı çeşit oldu. `K9_TANI=1` oturum kaydı ile yerel tanım
kimliklerini basar.

### 20.4 Gözlemler / sınırlar (açık)
- **M-BOS-O / P-BOS-O'da jetonlu `POST tanimlar`** (929'da yoktu): boş yanıt artık yerel kopya yoluna düşüyor; bu yolun açılış göçleri
  (090 `ozelKodGoc` / `cariKodlariAta`) tanım yazması üretebiliyor — aynı yol okuma 500'de zaten vardı (k8 M-HATA'da defterde
  `tanimlar:data` görülmesi). Gönderim yalnız açık oturumla oldu; PG'de `girisAktifMi=true` kaldı. Tanım İÇERİĞİNİN değişip değişmediği
  ÖLÇÜLMEDİ. Gerçek sunucuda boş yanıt RLS gizlemesinden gelirse bu yazmanın ne yapacağı ÖLÇÜLMEDİ (7-0a T0 kuralı tabansız tanım
  yazmasını çakışma sayar; bu yolda tetiklenip tetiklenmediği izlenmedi).
- **"belirsiz" yolu** (yerel tanım okunamıyor / bozuk ya da yerel tanım yok + sahipli bekleyen): giriş sonrası bulut yine boş dönerse
  giriş ekranı tekrarlanabilir (döngü) — anormal durum, ölçülmedi; veri yazılmaz.
- **Bulut ön girişten sonra yenilemede kayıtlı oturum yok** (giriş ekranı yeniden gelir) — ÖNCEDEN VAR OLAN davranış: k9 P-BOS-O
  hazırlığında 929'da da 930'da da ölçüldü (`hazırlık sonrası yenileme … giris:true`). Bu turda değiştirilmedi; ayrı karar konusu.
- "Açılış göçü … açılış fişine bağlandı" günlüğü değiştirilmedi.
- Ölçülmedi: gerçek Supabase, gerçek ağ gecikmesi, çok sekme, firma değişimi + boş yanıt birlikte.

### 20.5 Yerel kabul kaydı — 930 giriş / yazma kapısı (kullanıcı, 16 Aralık)
Kullanıcı: "Giriş ve bekleyen yazma açığının ölçülen kapsamı yerel kabul için uygun. Önceki sürümde başka kullanıcının jetonuyla gerçek
PG'ye yazılması yeniden üretilmiş; 930'da engellendiği ve tam regresyonun geçtiği gösterilmiş." — "930'un giriş/yazma kapısı düzeltmesini
ölçülen kapsamıyla kabul kaydına al."
Kabul KAPSAMI (yalnız ölçülen): §20.2 k8 beş çeşit (bulut taklidi) 930'da 24/0; §20.3 k9 altı çeşit (gerçek yerel PG) 930'da 41/0 —
P-BOS-J'de 929'un başka kullanıcının jetonuyla gerçek PG'ye yazması 930'da yok; tam regresyon 930 (`KOSU_IS=4`) rc 0, 285 AYNI. YALNIZ YEREL;
canlı / main / yayın / sürüm kapısı yok. Gerçek Supabase, gerçek ağ, çok sekme, firma değişimi + boş yanıt ÖLÇÜLMEDİ. Bulut ön giriş
sonrası yenilemede giriş ekranının yeniden gelmesi AYRI kullanım sorunu olarak açık (bu turda genişletilmedi).

## 21. Boş / hatalı okumadan sonra otomatik Tanımlar yazması — istemci 1.744.931 ADAYI (16 Aralık; YALNIZ YEREL)
Kullanıcı: "Yalnız açık Tanımlar yazmasını hedefli incele: boş/hatalı okuma sonrasında otomatik gönderilen yükü ve sunucudaki önce/sonra
içeriği karşılaştır. Kullanıcılar, yetkiler, fiyat/ücretler ve yeni tanımlar korunmalı; eski yerel kopya güncel sunucuyu ezmemeli. Güncel
sunucu tabanı doğrulanamıyorsa otomatik Tanımlar yazması beklesin. Kullanıcının bekleyen değişikliği korunup incelemeye alınsın; başarı
gösterilmesin. Bu korumayı ilgili ölçümle doğrula."

### 21.1 Ölçüm düzeneği — `test/inceleme/k10-tanim-otomatik-yazma.js` (gerçek yerel PG, k9 altyapısı)
Her çeşit kendi veritabanında (`den210_m70a` şablonundan). S0: iki kullanıcı (Yönetici + dar yetkili), `girisAktifMi=true`, ara proses ücreti
12, fiyat grubu marjı 10. Hazırlık: Yönetici girer (bulut ön giriş) → yenileme → yerel giriş (kayıtlı oturum); cihazın yerel kopyası = S0.
Sonra "başka cihaz" (SQL) S1'i yazar: yeni kullanıcı, dar kullanıcıya `cari.kaydetme`, ücret 15, marj 20, yeni renk. Ardından:
(A) yenileme + okumalar bozuk (YAZMALAR gerçek PG'ye gider), çevrimiçi olayı, 8 sn; (B) okumalar normale döner, 10 sn; (C, yalnız 931)
şeritte "Sunucuyla yeniden karşılaştır". Her adımda: Tanımlar'a giden her GET dışı isteğin yöntemi / sürüm koşulu / durumu / jetonu /
yük özeti, sunucu özeti + md5, bekleyen defter, inceleme kaydı, başarı iletisi, şerit.
Çeşitler: **T-BOS** okumalar `200 []`; **T-HATA** okumalar 500; **T-BEK** önce kullanıcının gerçek değişikliği (yeni renk `r-kul`) yazma
düşürülerek bekleyen deftere alınır, sonra `200 []`.

### 21.2 Önce (930) — risk YENİDEN ÜRETİLDİ: 15 geçti / 9 kaldı (`k10-tanim-otomatik-yazma-sonuc-930.txt`)
| Çeşit | (A) Tanımlar'a giden | Sunucu (A) sonrası | Sonuç |
|---|---|---|---|
| T-BOS | 2 × `POST` koşulsuz (`merge-duplicates`), jetonlu, **201**; yük = eski yerel kopya (S0) | S0'a döndü: yeni kullanıcı SİLİNDİ, dar kullanıcının yetkisi geri alındı, ücret 15→12, marj 20→10, yeni renk KAYBOLDU; yazma 201 döndüğü için defter boşaldı (cihaz için "gönderildi"); ekranda başarı iletisi ölçütü eşleşmedi | **ezdi** |
| T-HATA | yok | S1 aynen (md5 eşit); bekleyen defterde; (B)'de taban kaybı kuralıyla ÇAKIŞMA → inceleme | korundu |
| T-BEK | 2 × `POST` koşulsuz, jetonlu, **201**; yük = S0 + `r-kul` | S0 + `r-kul`: S1'in tamamı ezildi | **ezdi** |
Kök neden (030 `tanimSurumlu`): okuma başarılı ama satırsız dönünce satır yok = "ilk kurulum" sayılıyor, bütün yerel kopya koşulsuz upsert
ediliyordu. Sunucu tetikleyicisi `a0_tanim_gizli_anahtar_koru` yalnız EKSİK anahtarı geri koyar; değişmiş değeri korumaz; kullanıcı koruma
tetikleyicisi Yönetici jetonunu (doğru biçimde) geçirir. Kaynak yazmalar: açılış göçleri (090 yerel kopya yolu) ve bekleyen yeniden gönderim.

### 21.3 Düzeltme (wm2 `src/`, 1.744.931)
| Dosya | Değişiklik |
|---|---|
| `030-supabase.jsx` | `tanimIlkYazmaSerbestMi`: satırsız yanıtla yazma YALNIZ (1) bu açılışta bulut boş döndü ve 090 kararı "yeni", (2) bilinen taban yok, (3) bu cihaz bu firmada satırı hiç görmemiş (`tanimlar:sunucuda-goruldu@<firma>`) ise. Aksi hâlde kalıcı ret `TABAN_DOGRULANAMADI` → bekleyen defterde "inceleme" (kendiliğinden yeniden gönderilmez) + inceleme kaydı; başarı bildirilmez, yerel kopya değişmez. Satır okunduğunda işaret kurulur. |
| `045-oku.jsx`, `090-yukleme.jsx` | Satır okununca işaret; 090 boş bulut kararı "yeni" ise `tanimSunucuBosOnayla(true)`. |
| `100-app.jsx` | İnceleme şeridinde `TABAN_DOGRULANAMADI` satırı: "Sunucuyla yeniden karşılaştır" (yazmayı bir kez dener — sürüm koşullu üç yönlü yol; ortak öğedeki fark ÇAKIŞMA olarak sorulur) / "Sunucudakini al" (çakışma şeridiyle aynı; yerel kopya günlüğe yedeklenir). |
| `015-sabitler.jsx` | `SURUM` 1.744.931, not, geçmiş kaydı. |
`./yap.sh` rc 0 → `atolye-erp-v1.744.931.html` (yerel aday; commit'lenmedi, yayınlanmadı).

### 21.4 Sonra (931): 29 geçti / 0 kaldı (`k10-tanim-otomatik-yazma-sonuc-931.txt`)
| Çeşit | (A) | (B) | (C) "Sunucuyla yeniden karşılaştır" |
|---|---|---|---|
| T-BOS | Tanımlar'a İSTEK YOK; S1 md5 aynı; defter `tanimlar:data` (inceleme `TABAN_DOGRULANAMADI`); başarı iletisi yok; şerit "değişiklik GÖNDERİLMEDİ, incelemede bekliyor" | istek yok; S1 korundu | istek yok; ÇAKIŞMA incelemesi (taban yok → ortak öğe farkları sorulur); S1 korundu |
| T-HATA | 930 ile aynı (istek yok, S1) | ÇAKIŞMA incelemesi; S1 korundu | düğme yok (inceleme türü ÇAKIŞMA) — bu adım ölçülmedi |
| T-BEK | İSTEK YOK; S1 md5 aynı; `r-kul` sunucuda değil, defterde (inceleme) + yerel kopyada | istek yok; S1 korundu | 1 × `PATCH surum=eq.N` 200: sunucu = S1 + `r-kul` (bekleyen taban S0 ile üç yönlü birleşim: kullanıcının eklediği renk gitti, başka cihazın S1 değişiklikleri korundu); defter ve inceleme boşaldı |
Korunan alanlar her adımda ölçüldü: kullanıcı listesi (yeni kullanıcı dahil), dar kullanıcının `cari.kaydetme` yetkisi, ara proses ücreti,
fiyat grubu marjı, yeni renk, `girisAktifMi`.

**Regresyon (931):** `./yap.sh` rc 0; tam `kosu.sh` (KOSU_IS=4) **rc 0 — birim testleri geçti, 285 senaryo AYNI, FARKLI 0**; k8 (boş bulut
açılışı, beş çeşit) **24/0** (`k8-bos-bulut-acilis-sonuc-931.txt`; ÖZET 930 ile aynı); k9 (gerçek yerel PG, oturumsuz yazma) **41/0**
(`k9-pg-oturumsuz-yazma-sonuc-931.txt`). Yeni firma kurulumu ve kayıtlı oturum akışları bu takımlarda bozulmadı.

### 21.5 Sınırlar (açık)
- Bu firmayı hiç açmamış YENİ cihazda (yerel tanım yok, işaret yok) boş yanıt yine "yeni firma" sayılır (930 kararıyla aynı; ayırt edecek
  yerel iz yok) — ölçülmedi.
- 931'e geçen ESKİ cihazda işaret ilk başarılı okumaya kadar yoktur; o arada koruma (1) ve (2) koşullarına dayanır (k10 çeşitleri işaretli
  durumu ölçtü; işaretsiz yükseltme ayrıca ölçülmedi).
- Girişsiz firmada (yerel `girisAktifMi=false`) boş yanıt + açılış göçü ölçülmedi.
- Gerçek Supabase / RLS'nin gerçekte boş yanıt verip vermediği ölçülmedi; çok sekme ölçülmedi.

## 22. 7b-1 adım 1 — `car_hareket` tutar / `ek` ilk yazma ölçümü (16 Aralık; YALNIZ YEREL PG, ürün kodu DEĞİŞMEDİ)
Kullanıcı: "cari hareketindeki eksik/null tutar ve ek alanların eski fiş, bekleyen tekrar, hakediş ve düzeltme yollarındaki etkisini
ölç. Henüz mali okumayı kapatma." Bu bölüm yalnız §19.3 madde 1'in (önce ölçüm) sonucudur; okuma kapanışı (madde 3) YAPILMADI.

### 22.1 Düzenek — `test/model2/m7b1-car-yazma-olcum.js` (çıktı `test/model2/cikti/m7b1-car-yazma-olcum-sonuc.txt`)
- Şablon `den210_m70a` kopyası; A3 `hazirla({m7Ertele:true})` + M4-2/3/4 + M4-5 + M4-5b + `m7Kur` (`M7_EK=1`, M7 bayrağı KAPALI).
  Kurulumda: `fis_aktif` false, `min_istemci_surum` 1.744.485 → `fis_kural_aktif()` true; `authenticated` rolünün `car_hareket`
  üzerinde yalnız SELECT hakkı var.
- Kaynak satırlar: **R0** fişsiz eski satır (`fis_id` boş, `ek` resmiTutar/birimFiyat/miktar; tetikleyiciler kapalıyken eklendi —
  uydurma kurulum, seçim); **R1** eski fiş (gerçek istemci `fis_kes` para yükü, `ek` resmiTutar/matrah/kdvTutari — mal anahtarı
  koyunca D1 M2080 ile reddediliyordu, seçim); **R2** onaylanmış hakediş satırı; **R3** düzeltme (miktar eksi) kesinleştirme satırı.
- Denemeler (her biri Yönetici ve yalnız `cari` görüntüleme+kaydetme hakkı olan kullanıcı): W1 `car_yaz` tutar anahtarı yok; W2 tutar
  null; W3 `ek {}` (tutar aynı); W4 farklı tutar; W5 aynı satır (bekleyen tekrar); W6a/b doğrudan UPDATE (tutar null / ek {}).
  Yol tekrarları: R1 `fis_kes` AYNI istek (tutar silinmiş / null), YENİ istek AYNI satır kimliği (tutar yok + `ek {}`; tutar 0);
  R2 `stk2_hakedis_onayla` yeniden (yükte tutar 0); R3 `stk2_hakedis_duzeltme_kesinlestir` aynı istek (yükte tutar 0).
- KURAL KAPALI evresi: kopyada `min_istemci_surum` boşaltıldı (`fis_kural_aktif` false), R0–R3 için W serisi Yönetici ile yeniden,
  sonra geri yüklendi.
- Her denemede ölçülen: satırın tutar, `ek`, açıklama, iptal, defter, yön, `fis_id`'si ve `car_hareket` + `stk_fis` + `kas_hareket`
  md5'i. Ölçüt Ö-K1: hiçbir denemede tutar / `ek` tutar anahtarı / iptal değişmez. Ö-K2: her retten sonra üç tablo aynı.

### 22.2 Sonuç: rc 0 · Ö-K1 ✓ · Ö-K2 ✓ — kabul edilip satırı DEĞİŞTİREN deneme: YOK
| Yol | Kural açık (iki kullanıcı) | Kural kapalı (Yönetici) |
|---|---|---|
| W1 / W2 eksik / null tutar | hepsi KR010 "tutar sonlu sayı olmalı" | KR010 |
| W3 `ek {}` | KR009 "yalnız fiş kesilerek yazılır — eski yol kapalı" | R0 M2080, R1 42501 "eski yazma yolu kapalı", R2 M2447, R3 M2457 |
| W4 / W5 farklı tutar / aynı satır | R0 M2080 (mal taşıyan cari satırı), R1 KR009, R2 M2447, R3 M2457 | R0 M2080, R1 W4 42501, **R1 W5 kabul (değişiklik yok)**, R2 M2447, R3 M2457 |
| W6a/b doğrudan UPDATE | 42501 (yetki yok) | 42501 |
| R1 `fis_kes` AYNI istek, tutar silinmiş / null | kabul — eşgüçlü: saklı sonuç döner, satır AYNI | — |
| R1 `fis_kes` YENİ istek, aynı satır kimliği | tutar yok + `ek {}` → KR010; tutar 0 → **42703** (aşağıda) | — |
| R2 / R3 yolda tutar 0 | M2420 "Tanınmayan alan: tutar" | — |

Kural kapalı evre: 28 deneme, satırı değiştiren yok. Her retten sonra üç tablo md5'i aynı (yarım kayıt yok).

### 22.3 Bulgu — 42703 adsız iç hata (ZARARSIZ ama anlamsız ileti)
R1 için YENİ istekle aynı satır kimliğine tutar 0 gönderildiğinde ret `record "new" has no field "gecmis_siparis_id"`: `fis_satir_koru`
tetikleyicisinin bağ silme dalı `stk_hareket`'e özgü bir alanı `car_hareket` üzerinde de okuyor. Veri değişmedi (Ö-K1/Ö-K2 ✓); fakat
kullanıcı/istemci anlamlı bir ret kodu görmez. Önceden var olan durum; canlıda aynısı olup olmadığı ÖLÇÜLMEDİ. Düzeltme bu turda
YAPILMADI (yazma kapısı/okuma kapsamı dışında; ayrı karar).

### 22.4 Ölçülmeyenler
- İstemci üzerinden (tarayıcı, Jut bekleyen defter yeniden gönderimi, `078-fisyaz` eski yol) uçtan uca tekrar — yalnız RPC düzeyi ölçüldü.
- Eski 1.744.x istemci yüklerinin `eski-yol-yuk.json` dışındaki çeşitleri; M7 bayrağı AÇIK; canlı Supabase.
- Kural kapalı VE kapı dışındaki `car_yaz` upsert'inde `ek = excluded.ek` tam değiştirmesinin kendisi: ölçülen her durumda önce başka
  bir bekçi (M2080 / 42501 / M2447 / M2457) devreye girdi; bekçisiz bir satır türünde `ek` anahtar kaybı ÖLÇÜLMEDİ.

### 22.5 Durum
Yazma tarafında ölçülen yollarda eksik/null tutar veya boş `ek` mevcut satırı değiştirmedi. Bu, 7b-1'in yalnız ön ölçümüdür: yazma
bekçisi (madde 2) ve mali okuma kapanışı (madde 3–6) yapılmadı; cari/fiş mali gizliliği AÇIK iş olarak duruyor.

## 23. Geri kazanım (16 Aralık) — 932 Tanımlar koşullu ilk oluşturma, M7b1 tablo ayrımı, K11 tutar yeniden gönderimi (istemci 1.744.932–934 ADAYLARI; YALNIZ YEREL)
Çalışma ortamı yenilendi; işlenmemiş işler ve yerel PostgreSQL tabanları kayboldu. Kullanıcı: "yalnız yerel ortamı yeniden kurup
zaten yetkilendirilmiş çalışmayı tamamlasın… Kaybolan sonuçlar tarihsel gözlem olarak kalsın; yeni kabul kanıtı yalnız yeniden
üretilip kaydedilen çıktılar olsun." Bu bölümdeki her sayı yeniden üretilmiş ve depoya kaydedilmiş çıktıdandır (dal
`claude/model2-yerel`, uygulama deposu). Kaybolan koşuların sayıları yalnız tarihsel gözlemdir; kabul kanıtı sayılmaz.

### 23.1 Taban — depodan yeniden üretilmiş, farkları belgeli YEREL taban (canlıya bütünüyle hizalı SAYILMAZ)
- `den210y` / `den210y_m70a`: `test/model2/den210y-kur.sh` depodaki SQL paketlerinden (paket başına kendi koruması, ilk hatada durur)
  kurar; `den210y_m70a` = den210y + M7-0a. PostgreSQL erişimi yalnız bu geçici ortamın yerel bağlantısına açık (loopback), ağdan
  parolasız erişim yok.
- Parmak izi (`test/model2/cikti/den210y-parmak-izi.txt`): 209'un 20 işlevinin 19'u canlı envanterle aynı; `fis_satir_koru` eski
  den210 tanımının birebiri (md5 `4cf33854…`); `surum_arttir` canlı envanterle aynı.
- **Bilinen farklar (kullanıcı kuralı: sonuçlar bu farklarla okunur):** `uretim_sil` gövdesi canlıdan farklı (kaynağı depoda
  bulunamadı, uydurulmadı); B3a tetikleyicisi 15 tablonun 12'sinde (eski / site tabloları yok); 207 yerelde çalışmadı (`gunluk.zaman`
  metin); altı hizalama — `surum_arttir` + `*_surum` tetikleyicileri (gövde md5 doğrulandı), `tanimlar.surum` (seçim),
  `uretim_atamalari.sonuc` jsonb (seçim), `uretim.ambalaj` jsonb (seçim), `uretim.olusturma` + `asama` varsayılanı (seçim; kanıt:
  M3/A3 eski den210'da bu hâlle geçmişti), 197 kapı adımı `surum` tablosuz (seçim).

### 23.2 932 — yeni cihazdan ilk Tanımlar oluşturma koşullu (uygulama commit `31e7d31d`)
- Sorun: okuma satırsız dönünce ilk oluşturma `resolution=merge-duplicates` (upsert) ile gidiyor, sunucuda kayıt varsa onu bu cihazın
  kopyasıyla değiştiriyordu. Düzeltme: ilk oluşturma `resolution=ignore-duplicates,return=representation`; boş dönüş = kayıt var →
  `tanimSunucudaGoruldu`, uyarı, yazma durur (defterde kalır, başarı gösterilmez). Eski şema dalı değişmedi.
- k10 (`test/inceleme/k10-tanim-otomatik-yazma-sonuc-931b-yeni.txt` / `-932.txt`): 931b 36/7 (yedisi de risk: merge-duplicates S1'i
  değiştirdi, kullanıcı listesi boşaldı, T-YENI-BOS POST koşulsuz) → 932 43/0. 932 T-YENI: POST ignore-duplicates 201, sunucu md5 = S1,
  değişiklik defterde, başarı iletisi yok. T-YENI-BOS: iki sürümde de 403 (b3a INSERT reddi), satır "0 yok".

### 23.3 M7b1 — `fis_satir_koru` tablo ayrımı (commit `4ef9d30d`; §22.3'ün düzeltmesi)
- `stok-v2/model2/M7b1-fis-satir-koru.sql`: varyant ve `bag_sil` istisnaları yalnız `tg_table_name = 'stk_hareket'` dalında, alanlar
  `yeni_j ->>`'den; car / kas'a yeni istisna açılmadı; ortak `bag` istisnası, DELETE reddi, fiş kapısı, fişsiz INSERT, iptalin geri
  açılmaması ve KR009 / 42501 aynen. Cari hareketlerin değişmezliği korunur; genel tutar düzenleme yolu açılmadı (düzeltme bağlı mali
  belge yolundan, M4-4).
- **Kurulum önkoşulu YALNIZ doğrulanmış eski gövdeyi kabul eder:** tam tanım md5 `4cf33854…` (eski den210) ya da M7b1 işareti; başka
  hâlde hiçbir şey değiştirmez. **Geri alma** (`M7b1-fis-satir-koru-geri-al.sql`) eski gövdeyi md5 birebir `4cf33854…` olarak getirir;
  M7b1 yokken durur (`test/model2/cikti/m7b1-fis-satir-koru-kurulum.txt`).
- 27 dal (`test/model2/m7b1-satir-koru-sinama.sql`; `-once` / `-sonra-M7b1` / `-karsilastirma`): 12 car/kas denemesi 42703 → KR009
  «Hareket değiştirilemez»; öbür 15 (11 stk dahil) önce = sonra; hiçbir satır değişmedi, üç tablonun md5'i önce = sonra. S8 / S9
  `fis_bag_iz_koru` KR001 ile kapanır (fis_satir_koru'ya ulaşmadan); GEÇTİ satırları (car C8 ortak bag; stk varyant, bag, bag_sil)
  korumanın izin verdiği istisnalar, deneme geri alındı.
- Gerçek yol (`test/model2/m7b1-car-yazma-olcum.js`, `M7B1_SATIR=1`): önce / sonra tek fark "R1 fis_kes YENİ istek, AYNI satır kimliği,
  tutar 0" 42703 → KR009; car_yaz yolları (KR010 / KR009 / M2080) ve doğrudan UPDATE (42501) değişmedi.

### 23.4 K11 — eksik / gizli / boş tutarla yeniden gönderim (commit `d899d685` → 933, `02f9be8d` → 934)
Düzenek `test/inceleme/k11-cari-eksik-alan-yeniden-gonderim.js`: gerçek istemci, gerçek PG köprüsü + IndexedDB köprüsü; değişiklik
uygulamanın yazma yolundan; -Y fiş defteri kurulu (bugünkü ayar), -E eski yol, -K eski yol + ağ kesintisi → bekleyen defter → sayfa
yenileme → şeritteki "Yeniden dene". SUNUCU-FIS: yeni mali kayıt, yük istemcinin `paraFisiYuku` işleviyle, `fis_kes` g7yon oturumu.

| Sürüm | Sonuç | Ne gidiyordu |
|---|---|---|
| 932 (`-sonuc-932.txt`) | 119/10 | eksik ve gizli tutar şemada, ilk gönderimde ve bekleyen yeniden gönderimde **0** |
| 933 (`-sonuc-933.txt`) | 129/0 (o turun çeşitleri) | eksik / gizli → yükte yok; ama **gizli olmayan boş tutar hâlâ 0** (seçimdi; kullanıcı reddetti) |
| 933 yeni çeşitler (`-sonuc-933b.txt`) | E 49/11, K 52/11, SUNUCU-FIS 12/1 | boş (null / "") tutar 0; `kdvTutari` yokken null |
| 934 (`-sonuc-934.txt`) | **328/0** | yok / gizli → yükte yok; null / "" → null; sayı (0 dahil) aynen; mali ek alanlarda aynı kural |

- 934 kuralı (035 `cari_hareketleri.cikar`, `CARI_HAREKET_MALI_EK`, `cariHareketSemaDisi`; 036 `cariler::cari_hareketleri`): tutar ve
  birimFiyat, hamBirimFiyat, matrah, kdvOrani, kdvTutari, hesapTutar için yok / gizli → gönderilmez, boş → null, sayı → aynen;
  sunucunun gizli dediği şema dışı anahtar (resmiTutar) yazmaya girmez; REST toplu yazımı tutarı null'la tamamlamaz. SEÇİM (dar):
  kur / kurHedef / miktar / beden / para birimi değişmedi. Birim `test/birim-cari-hareket-tutar.js` 9/9; bütün birim 149/149.
- SUNUCU-FIS 934: eksik / null / "" tutar → KR010 «Cari hareket tutarı sonlu bir sayı olmalı», satır yok; açık 0 → kabul, tutar 0;
  sayı → kabul; `ek.kdvTutari` yok / null / 0 sunucuda da ayrı saklanıyor. 933'te boş tutar bu yolda da yazılmadı, ama ret KR150
  «satır 0 ≠ başlık boş» ile geldi (anlamlı tutar reddi değil).
- **Hangi yol hangi korumayla kapandı:**

| Yol | Koruma |
|---|---|
| Fiş defteri kurulu (bugünkü ayar), değişen / yeni hareket | istemci 038 yerel KR009, istek gitmez, kayıt incelemede |
| Eski yol `car_yaz`, boş / eksik / gizli tutar | sunucu KR010 |
| Eski yol `car_yaz`, açık 0 | sunucu KR009 «yalnız fiş kesilerek» |
| `fis_kes` yeni kayıt, boş / eksik tutar | `fis_kes` → `car_yaz` KR010 |
| Doğrudan UPDATE | 42501 tablo hakkı (§22) |
| Mevcut kesin hareketin satır düzeyi değişikliği | `fis_satir_koru` KR009 (M7b1), geçmiş bağ `fis_bag_iz_koru` KR001 |

  Bu tablo ölçülen yolları gösterir; bütün yazma yollarının güvenli olduğunu tek başına kanıtlamaz. Sunucunun KR010'u olmasaydı
  `car_yaz` eksik tutara `coalesce(…, 0)` uygular — istemci düzeltmesi bu yüzden kaynakta.

### 23.5 933 açılış sınamaları ve tam regresyon (commit `2a1d7817`)
k8 24/0, k9 41/0, k10 43/0 (k9 / k10 şablon den210y_m70a); `KOSU_IS=3 ./test/kosu.sh` 285 senaryo AYNI, FARKLI 0, ✗ satırı 0, rc=0
(`test/inceleme/kosu-sonuc-933.txt`). 934 için tam regresyon koşulmadı (kullanıcı: yalnız ilgili K11 ve birim sınamaları).

### 23.6 Durum
Açılış konusu bu ölçülen kapsamla kapandı; yeni açılış turu açılmadı. Cari / fiş mali okuması AÇIK: §19.3 madde 3–6 (maskeli okuma,
açıklama, bakiye, yan kanallar) yapılmadı. Sıradaki: 7b-1 cari tutar maskeli okuması, yalnız yerel sınama kopyalarında bayrakla
(§24). Canlı, main, yayın ve sürüm kapısı kapsam dışı.

## 24. 7b-1 — cari hareketi tutar gizliliği, okuma tarafı (16 Aralık; sunucu M7b1-cari + istemci 1.744.935 ADAYI; YALNIZ YEREL) — ARA AŞAMA, KABUL DEĞİL
Uygulama dalı `claude/model2-yerel`: sunucu commit `a0c22687`, istemci commit `7eb1d868`. Bayrak yalnız sınama kopyalarında açıldı. Bütün
sonuçlar **depodan yeniden üretilmiş, farkları belgeli yerel tabanda**; canlıya hizalı SAYILMAZ. Canlı / main / yayın / sürüm kapısı yok.

### 24.1 Taban — iki yeni belgeli fark
`test/model2/taban-cop-olusturma.sql` (yalnız yerel şablon; şablon `den210y_m7c` = `den210y_m7b` + bu dosya + M7b1-cari):
- `cop.olusturma` yok → M7-0b1 `mg__haklari_uygula(true)` bu tabanda 42703 ile düşüyordu (bayrak hiç açılamıyordu). Depodaki döküm
  (`test/sb/tohum-veri.sql` COPY cop) sütunu taşıyor; tür seçimi timestamptz.
- `cop` tablosunda `arsiv_silinen` tetikleyicisi yok (silinen-arsiv.sql §5 listesinde var; cop sonradan sema-tamamla.sql ile kurulduğu için
  bağlanmamış).

### 24.2 Sunucu paketi — `stok-v2/model2/M7b1-cari-tutar-gizliligi.sql` (+ `-geri-al.sql`)
| Parça | Ne yapar | Karar / seçim |
|---|---|---|
| `mali_gizlilik` 'cari' satırı | ayrı bayrak (urunler'den bağımsız) | seçim |
| `gorebilir('cari')` | `yetkiler.fiyat.cariGor`; varsayılan ret; Yönetici görür | izin anahtarı seçim; varsayılan ret K-6 |
| `mg_cari_satir_gorur` | fişsiz → cari; stok AF → +alış, SF → +satış, başka önek → ikisi; para 'Alış' → +alış, 'Satış' → +satış, öteki para fişi → yalnız cari; fiş yok → ikisi | S-3; tür eşlemesi seçim |
| satır maskesi | tutar + açıklama kalkar (S-1), `ek` güvenli listeye iner (listede olmayan her anahtar gizli), `gizli_alanlar` | S-1; güvenli liste seçim |
| `cari_hareketleri_oku` / `cari_bakiye_oku` | maskeli okuma; bakiye yalnız bütün satırlar görünürse | S-2 |
| taban hakları (bayrak açık) | car_hareket / eski_cari_hareketleri tutar-aciklama-ek SELECT kalkar; görünümler security_invoker → Yönetici dahil 42501 | — |
| cop_oku / arsiv_oku / gunluk_oku | cari kopyası (`cari`, `cariHareketi` + özeti), arşivdeki car_hareket / eski / cop / cariler, günlükte cari / muhasebe kapsamı | günlük metni ilk ':' sonrası kesilir (seçim) |
| `fis_gece_denetimi` sarmalayıcısı | üç izin yoksa mali anahtarlar kalkar | seçim (fazla gizleme) |
| `car_yaz` sarmalayıcısı KR168 | bayrak açıkken görünmeyen MEVCUT kimliğe yazma değerden bağımsız ret; yeni satır / iptal dokunulmaz | yeni ret; düzenleme yolu açmaz |

Önkoşul: altı M7-0b1 işlevinin doğrulanmış gövdesi (`gorebilir`, `mali_gizlilik_ayarla`, `mg__haklari_uygula`, `cop_oku`, `arsiv_oku`,
`gunluk_oku` md5) + M7b1 işareti; bayrak açıkken kurulmaz. Ölçüldü (`k12-…-sonuc-kurulum.txt`): iki kez kurulum = aynı; geri alma (iki kez)
işlev gövdesi / ACL / sütun hakları / kısıt / bayrak anlık görüntüsünü BİREBİR getirir; bayrak açıkken geri alma reddedilir; aç → kapa →
geri al birebir; bozuk `gunluk_oku` gövdesinde önkoşul reddi, hiçbir işlev eklenmedi. İki bayrak: biri açıkken ortak cop / arşiv / günlük
içeriği kapalı kalır.

### 24.3 K12 sunucu ölçümü — 333 satır, sızıntı 0, sorun 0 (`test/inceleme/k12-cari-tutar-gizliligi-sonuc-sunucu.txt`)
Roller: Yönetici, yalnız görüntüleme (S-2), +cariGor, +cariGor+alış, +cariGor+satış, üçü, alış+satış (cariGor YOK — birleşik yetkinin cari
ayağı), anon (gorebilir SQL'de role=anon iddiasıyla; köprü girişsiz istekte iddia koymuyor — köprüyle ölçüm yanıltıcı, not edildi).
Önce bulgusu (`-sonuc-ONCE-gece-suzgeci.txt`): ilk `fis_gece_denetimi` süzgeci yalnız gor.cari'ye bakıyordu → +cariGor ve +cariGor+satış
alış fişi satır tutarını tutarFarki dalından görüyordu (sızıntı 2); düzeltildi (24.2).

### 24.4 Yol → koruma tablosu
| Yol | Sonuç (bayrak açık) | Koruma |
|---|---|---|
| `car_hareket` / `cari_hareketleri` / `car_eski_hareketler_g` / `eski_cari_hareketleri` `select=*`, tutar / aciklama / ek sütunu, süzgeç (eq / gt / like / ek->>), sıralama | 42501 (her rol) | sütun hakkı |
| güvenli sütunlar (id, cari_id, yon, fis_id, para_birimi) | 200 | — (tutarsız) |
| `cari_hareketleri_oku` / `cari_bakiye_oku` | rol × satır beklentisi tutuyor | S-3 maske, S-2 |
| `cop` / `silinen_arsiv` / `gunluk` doğrudan | 42501 | ortak sütun hakkı |
| `cop_oku` / `arsiv_oku` / `gunluk_oku` | sızıntı yok | cari maskesi |
| `fis_gece_denetimi` | sızıntı yok | sarmalayıcı |
| sürüm başlığı yok / eski / uydurma | aynı çıktı | sunucu karar verir |
| maskeli satırı geri yazma (`car_yaz`) | KR168 (görünmeyen) · KR009 (görünen; fiş kuralı) | KR168 / fiş kuralı |
| tahmin kâhini (doğru / yanlış tutar) | aynı KR168 | KR168 |
| toplu: yeni + görünmeyen | tamamı ret, yeni satır yok | KR168 |
| yeni fişsiz satır | KR009 | fiş kuralı (KR168 değil) |
| eksik tutarlı yeni satır | KR010 | 934 kuralı |
| Yönetici fişli satır tutarı | KR009 | fiş kuralı |
| bayrağı Yönetici olmayan kapatır | 42501 | `mali_gizlilik_ayarla` |
| mevcut hareketler (tutar / açıklama / ek / iptal) | değişmedi | — |
Bu tablo bütün yazma yollarının güvenli olduğunu tek başına kanıtlamaz.

**AÇIK (kapsam dışı; geçti sayılmaz — 32 sızıntı ayrı sayıldı):** `stk_fis` tutar / kdv / kur / kalemler (aynı tutar fiş başlığından —
fiş bağlantısı, sonraki dilim); `kas_hareket.veri` (kasa aynası); `fis_listesi` bayrak açıkken Yönetici dahil 42501 (işlev kaybı — fiş
defteri ekranı sunucu fişlerini okuyamaz; istemci yakalar); `eski_cari_hareketleri` kör PATCH yazma hakkı (bugünkü hâl; süzgeçli kâhin
42501). **Ölçülmedi:** `fis_defteri` tekil belgesi ve `muhasebe` görünümü (fikstürde tohumsuz), gün sonu sunucu işlevi (SERVICE_ROLE —
bayrak service_role hakkına dokunmaz), site portalı, stk2 hakediş RPC'leri, Realtime, `uretimAdimiSunucudaGecerliMi`'nin car_hareket ek
okuması (bayrak açıkken 42501 → "bilinmiyor").

### 24.5 İstemci 1.744.935 ve gerçek istemci ölçümü
045 ret görülünce `cari_hareketleri_oku` (urunler / cop deseni); 030 muafiyet; 200 gizli bakiye işareti (gizli tutar hiçbir yardımcıda 0
sayılmaz; tek gizli satır → bakiye "gizli"); bağlanan gösterimler 260, 110, 262, 265, 275, 093 (Excel Cariler sayfası); 035 gizli açıklamayı
yüke koymaz. Birim `birim-cari-bakiye-gizli` 9/9, birim dosyaları 150/150, `yap.sh` temiz. **K12E** (`k12e-cari-gizli-ekran-sonuc-935.txt`)
56/0: Yönetici / yalnız görüntüleme / +cariGor / +cariGor+satış; ana sayfa, cari listesi, cari kartı Hareketler, yerel `cari:data` — gizli
tohum yok, NaN / undefined yok, gizli satırda "gizli", görünmesi gereken tutarlar görünür, sayfa hatası yok, ölçümde yazma yok.
**Kontrol — 934 istemcisi + maskeli sunucu** (`-sonuc-ONCE-934.txt`): sızıntı yok, ama 934 maskeli yolu bilmediğinden cari hareketleri hiç
okunamıyor (Yönetici dahil tutar yok) → bayrak, eski istemciler kalkmadan açılırsa işlev kaybı (sürüm kapısı konusu; kapsam dışı).
**Bu turda bağlanmayan istemci yerleri (gizli tutar orada 0 ya da boş sayılabilir — sızıntı değil, yanlış toplam riski):** 248 finans /
yaşlandırma, 247 kâr-zarar, 264 gün sonu, 205 muhasebe, 211 kasa, 340 / 320 / 338 sipariş ödeme, 250 fişler, 239 sevkiyat, 077 alış
ortalaması ve ürün kartı son alış fiyatı, 080 e-fatura taslağı, 125 veri denetimi, 263 mutabakat, 077-fisdefter onarımı, 049 yerel mali
sahiplik (`cari:data` kapsamda değil; bayraktan önce yazılmış yerel kopya — ölçülmedi), Tanımlar'da `cariGor` düzenleyicisi yok. Tam
regresyon (`kosu.sh` senaryoları) bu turda koşulmadı.

### 24.6 Durum
Cari hareketi okuma yolu, bakiye ve ana gösterimler yerelde maskeli; sunucu yan kanallarından çöp / arşiv / günlük / gece denetimi kapandı.
Fiş bağlantısı (stk_fis, fis_listesi), kasa aynası ve 24.5'teki istemci yerleri AÇIK — mali gizlilik tamamlanmadı, mali okuma kapatılmadı.
Sıradaki önerilen dilim: fiş başlığı ve fiş defteri maskeli okuması (`fis_listesi_oku`), ardından açık istemci yerleri; sonra tam regresyon.

### 24.7 Kullanıcı değerlendirmesi (16 Aralık) — ARA AŞAMA
Kullanıcı: "Mevcut sonuçları ara aşama kanıtı olarak kaydet; 7b-1 kabulü verme." Gerekçe: aynı tutar fiş başlığından (`stk_fis`) ve kasadan
alınabiliyor → 7b-1 kabul edilecek bütünlükte değil. Olumlu bulunan: boş tutar–sıfır ayrımı (934), cari hareketlerin maskeli okunması,
gizli satırı sıfır saymak yerine bakiyeyi "gizli" göstermek. 935 ara aşama olarak tutulur. Sonraki tur (§25): `stk_fis`, kasa, fiş defteri
ve tekil belge yollarının kapatılması (yetkili kullanıcının fiş defteri çalışmaya devam eder; cari ∧ alış/satış birlikte aranır), bağlanmamış
ekranlarda hesaplanamayan toplamın "gizli" gösterilmesi, `cariGor` düzenleyicisi, günlükte sınıflandırılamayan mali metnin tümden gizlenmesi
(ilk ':' kesmesi güvenlik garantisi SAYILMAZ), açık ek alanların türetilmiş tutar bakımından denetimi, `eski_cari_hareketleri` kör yazmasının
hedefli ölçümü; ardından sunucu + gerçek ekran ölçümleri ve son kodla tam regresyon.

## 25. 7b-1 devamı (17 Aralık): aynı tutarın fiş / kasa / fiş defteri / tekil belge yolları + yanlış toplam — ARA AŞAMA

**Durum: ARA AŞAMA. 7b-1 kabulü VERİLMEDİ.** 935 ara aşama kanıtı olarak tutulur (§24.7). Bütün sonuçlar **depodan yeniden üretilmiş,
farkları belgeli yerel tabanda** (den210y_m7c / den210y_m7d); canlıya hizalı SAYILMAZ. Canlı SQL, main, yayın, `surum.json`, sürüm kapısı YOK;
bayrak yalnız sınama kopyalarında açıldı. Yeni kapsam açılmadı.

Şablon zinciri: `den210y_m7c` = m7b + `test/model2/taban-cop-olusturma.sql` + `M7b1-cari-tutar-gizliligi.sql`;
`den210y_m7d` = m7c + `M7b1-cari-fis-kasa-gizliligi.sql`.

### 25.1 Sunucu paketi — `stok-v2/model2/M7b1-cari-fis-kasa-gizliligi.sql` (+ `-geri-al.sql`)
- **Önkoşul:** M7b1-cari kurulu (gorebilir işaretli, `car_yaz__m7b1c`, `mg_cari_satir_gorur`); `mg__cari_haklari_uygula`, `gunluk_oku`,
  `lst_belge` gövdeleri M7b1-cari hâlinde (md5) ya da M7b1-fk işareti; hiçbir mali bayrak açık değil. Aksi hâlde hiçbir şey değişmez.
- **Sütun hakları** (cari bayrağı açıkken authenticated / anon): `stk_fis` tutar, kdv, kur, kalemler, aciklama, ek, iptal_sebebi;
  `kas_hareket.veri`; `kas_cek.veri` (önceki car_hareket / eski_cari_hareketleri aynen). Görünümler `security_invoker` → doğrudan
  `fis_listesi` / `muhasebe` okuması 42501 (Yönetici dahil); okuma maskeli işlevlerle.
- **Maskeli okuma işlevleri:** `fis_listesi_oku(p_sinir, p_atla)`, `muhasebe_oku()`, `fis_defteri_oku()`. Güvenli anahtar listeleri
  (fiş başlığı, kalem, stok hareketi, kasa hareketi, çek, cari kopyası); listede olmayan her anahtar gizli → `gizliAlanlar` (ek içi `ek.<ad>`).
- **Satır kuralı (S-3, korunur):** kasa hareketi `mg_cari_satir_gorur(fis_id | fisNo)` — cari ∧ ilgili alış / satış birlikte aranır;
  fiş defteri kaydı: cari ∧ (Alış → alış, Satış → satış, diğer → ikisi); çek: cari.
- **Fiş defteri:** `lst_kayit` RLS `lst_okuma` = `tablo <> 'fis_defteri' or mg_fis_defteri_tam()` (bayrak kapalı / JWT yok / service_role /
  c∧a∧s → tam). Tam görmeyen REST'ten boş liste alır, `fis_defteri_oku` ile maskeli okur. **Yetkili (c∧a∧s) kullanıcının fiş defteri
  doğrudan çalışmaya devam eder** (K12E: yon doğrudan 200).
- **Tekil belge:** `lst_belge('fis_defteri')` tam görmeyen için 42501 (görünümler OID ile bağlı olduğundan yerinde değiştirildi).
- **Yazma kapıları (KR168, değerden bağımsız — tahmin kâhini kapalı):** `kas_yaz` (gizli hareket, cari yetkisizken çek / çek iptali),
  `lst_yaz` (gizli defter kaydı), `fis_bilgi` (gizli fişte açıklama / güvenli olmayan ek), `eski_cari_hareketleri` BEFORE UPDATE OR DELETE
  tetikleyicisi. Asıllar `__m7b1fk` adıyla saklanır (çalışma anında adla çağrıldıkları için sarıcı).
- **Günlük (madde 4):** "ilk iki noktadan kesme" güvenlik garantisi SAYILMAZ. Cari görmeyen kullanıcıda kapsamı izin listesinde
  OLMAYAN (`oturum`, `tanimlar`, `modelhane`, `koli` dışındaki) her kayıtta eylem `(ayrıntı gizli)`, ayrıntı null — sınıflandırılamayan
  mali metin tümden gizli. İzin listesi bugünkü kod envanterinden (SEÇİM); eski istemci sürümlerinin kapsamları envanterlenmedi.

### 25.2 `cariGor` = `gor.cari` (madde 3)
Tek izin: `yetkiler.fiyat.cariGor`. Planlarda geçen `gor.cari` bu iznin **adıdır, ayrı bir izin değildir**; sunucu `gorebilir('cari')`
yalnız `fiyat.cariGor`'u okur (K12F F7: `yetkiler.gor.cari=true` etkisiz, `fiyat.cariGor=true` etkili). Düzenleyici: Tanımlar ›
Kullanıcılar › Yetkiler, Yönetici olmayan kullanıcıda "Cari tutarlarını görebilir" kutusu; varsayılan KAPALI (K-6), Yönetici satırında kutu
yok, rol şablonu uygulanınca kalkar. Kullanıcı kendine veremez (tanımlar koruması 42501). K12E: kutu var / kapalı / işaretle → sunucuda true /
kaldır → false.

### 25.3 Ölçümler (son kod)
| Ölçüm | Sonuç | Dosya |
|---|---|---|
| Kurulum / geri alma (tekrar kurulum aynı iz; geri alma m7c ile birebir; bayrak açıkken kurulum ve geri alma reddi; değiştirilmiş `lst_belge` ve M7b1-cari'siz taban reddi, hiçbir şey değişmedi) | 8/8 | `test/inceleme/k12f-fis-kasa-gizliligi-sonuc-kurulum.txt` (`test/model2/m7b1fk-kurulum-sina.sh`) |
| K12F sunucu (9 rol; F1 doğrudan okuma, F2 maskeli işlev = yetkiliye maskesiz tabanla aynı, F3 yazma kapıları ve kâhin, F4 günlük, F5 eski kör yazma, F6 diğer listeler, F7 izin) | 447 satır · sızıntı 0 · sorun 0 · rc 0 | `test/inceleme/k12f-fis-kasa-gizliligi-sonuc-sunucu.txt` |
| K12 (cari, m7d tabanında) | 333 · sızıntı 0 · sorun 0 · kapsam dışı açık 0 (m7c'de 32) | `test/inceleme/k12-cari-tutar-gizliligi-sonuc-sunucu-m7d.txt` |
| K12E gerçek istemci 936 (yon / cg / c / cs; Cari, Kasa & Banka hesap ayrıntısı, Çek & Senet, Fişler, Finans Raporu; kısmi toplam yasağı; yerel kopya; KR168 / bekleyen yazma yok; cariGor kutusu) | 118/0 | `test/inceleme/k12e-cari-gizli-ekran-sonuc-936.txt` |
| Birim (tümü) | hepsi geçti | — |
| Tam regresyon `./test/kosu.sh` (KOSU_IS=3, 936) | birim temiz · 285 senaryo AYNI · 0 FARKLI · altın dosyası değişmedi | `test/inceleme/kosu-sonuc-936.txt` |

**Madde 5 (`eski_cari_hareketleri` kör yazma), hedefli:** ÖNCE (m7c, paket yok): maskeli okuma altında cg'nin kör `PATCH tutar=null`
isteği **başarılı (204) ve tutarı sildi**, `DELETE` başarılı → değer kaybı KANITLANDI. SONRA: KR168, değer değişmedi. Okuma kapatılmadı.

### 25.4 İstemci 1.744.936 (ADAY, yalnız yerel)
045 maskeli okuma üç işleve; 030 yazma kapısı muafiyeti (salt okuma işlevleri); 200 `alanGizliMi` / `cariMaliAlanGizliMi` (036
`maliAlanGizliMi` ile ad çakışması önlendi — tek kapsam); 130 cariGor kutusu; 077 defter onarımı maskeli kopyadan tamamlamaz (KR168 ile takılı
bekleyen önlenir). Madde 2: 077-alis-ortalama, 080, 093, 125, 160, 205, 210, 211, 239, 247, 248, 250, 263, 264, 320, 340 — gizli kayıt
girdiği toplam / bakiye NaN taşınır, ekranda "gizli"; gizli kayıtta düzenle / sil / çek işlemi / mutabakat gönderimi / fatura kesimi
yerine neden. Gizli yokken hesap aynen.

### 25.5 Kalan açıklıklar — TEK LİSTE (kabul engeli sayılır; hiçbiri "tamamlandı" değildir)
Sunucu / veri yolu:
1. Türetilmiş tutar — `faturalar` / `teklifler` listeleri açık; güvenli ek'teki `faturaId` / `faturaNo` oraya bağlar. Ölçülmedi.
2. Türetilmiş tutar — sipariş kalem birim fiyatı (`siparisler`) × miktar → satış fişi tutarı; satış yetkili, cari yetkisiz kullanıcıda
   `miktar` × liste fiyatı. `miktar` açık bırakıldı (SEÇİM: stok buna dayanır).
3. Serbest metin: irsaliye adresi, hesap / kart adları gibi kullanıcı yazısı tutar içerebilir; sınıflandırılmıyor.
4. `stk_hareket.ek` / `aciklama`: bugünkü yazıcılar tutar taşımıyor; eski satırlar ölçülmedi.
5. Gün sonu sunucu işlevi (service_role) maskesiz — kapsam dışı. Realtime ölçülmedi.
6. `kas_hesap.veri` / `kas_ayar` açık (SEÇİM; tutar alanı görülmedi).
7. Günlük izin listesi bugünkü koddan; eski istemcilerin kapsamları envanterlenmedi.
8. Aşırı maskeleme: carisiz stok fişi c∧a∧s ister; fiş bulunamadı → a∧s.
9. Gizli fişte `fis_bilgi` irsaliye değişikliğine, gizli defter kaydında `lst_yaz` iptaline izin var (değer taşımaz; SEÇİM).
10. 078:723 `car_hareket?select=ek,iptal` bayrak açıkken `ek` alamaz — ekran etkisi ölçülmedi.
İstemci:
11. 049 yerel kopya: `cari:data` / `muhasebe:data` / `fisdefter:data` `MALI_YEREL_ANAHTARLAR`'da yok; `maliGormeOzeti` C'yi bilmiyor; 090
    tetikleyicisi yalnız urunler. Yetkisi DARALAN cihazdaki eski tam kopya temizlenmez (yeni okuma maskeli, eski kopya ölçülmedi).
12. Yetki daralınca bekleyen yazma ölçülmedi.
13. `alisGor` / `satisGor` düzenleyicisi yok (yalnız cariGor eklendi); rol şablonu fiyat izinlerini kaldırır.
14. Bağlanmamış yerler (ajan raporu, ölçülmedi): 075 sipariş çıktısı ve 262 cari raporu `siparisOdemeOzeti` NaN'ını gösterebilir;
    277 fatura taslağı "NaN" (fatura kesilemez); 275:661 / 390:515 `hammaddeBirimFiyati` gizlide NaN; 156 bunu "fiyatı yok" sayar;
    200 `tumFisleriTopla` `f.toplam` 0 sayar (yalnız 250 ekranı düzeltildi); 075 `FisKalemMatrisi` "—"; 246 `stokManuelToplamlari`,
    `donemAmortismani`, `bolumKarZarar`; 250 / 239 tutar sütun süzgeci gizliyi 0 gibi değerlendirir; 247 gider kartı kümesi belirsiz;
    210 / 211 gizli olmayan bozuk NaN da "gizli" yazar.
15. Gerçek ekranda ölçülmeyenler: kâr-zarar, gün sonu, mutabakat, e-fatura, ürün kartı, Excel / PDF içerikleri, sipariş kartı ödemeleri.
16. 049 / 090 / Realtime / gün sonu dışında, ölçülmeyen her yol "ölçülmedi"dir.

## 26. 7b-1 tamamlama turu (17 Aralık; istemci 1.744.937 ADAYI + M7b1-fk iptal yanıtı maskesi; YALNIZ YEREL) — ARA AŞAMA, KABUL DEĞİL

**Durum: ARA AŞAMA. 7b-1 kabulü VERİLMEDİ; 935 ve 936 ara aşama kanıtıdır, 937 de öyle sunulur.** Kullanıcı (17 Aralık): "936'yı henüz
kabul etmeyelim … eski cihaz kopyalarının yetki kaldırıldıktan sonra kalması, gizli toplamın bazı yerlerde sıfır sayılması ve maskesiz gün
sonu çıktısı kapanışa engel … Yeni kapsam açmadan mevcut 7b-1'i tamamla." Bütün sonuçlar **depodan yeniden üretilmiş, farkları belgeli yerel
tabanda**; canlıya hizalı SAYILMAZ. Canlı SQL, main, yayın, `surum.json`, sürüm kapısı YOK; bayrak yalnız sınama kopyalarında açıldı.
Şablon zinciri: `den210y_m7e` = `den210y_m7d` + güncel `M7b1-cari-fis-kasa-gizliligi.sql` (yalnız `fis_iptal` sarmalayıcısı eklendi).

### 26.1 Madde 1 — cihazdaki eski mali kopyalar (049 / 090)
- `cari:data`, `muhasebe:data`, `fisdefter:data` mevcut sahiplik mekanizmasına bağlandı (`CARI_MALI_YEREL`, `MALI_YEREL_ANAHTARLAR`).
  Sahip etiketi `{firma, kullanici, gor, maskeli, cari:1}`; `maliGormeOzeti` artık C / A / S. Kullanıcı, firma ya da görme yetkisi
  değişince yeniden okunabilir kopya silinir; 090 tetikleyicisi cari_hareketleri / fis_listesi / muhasebe / fis_defteri'ne de bakar.
- Bekleyen yazma ya da belirsiz işlem varsa cari ailesi (üç anahtar) TEK birim olarak "mali park"a alınır (sahip `<kullanici>~<gor>`);
  SEÇİM: aile bölünmez (cari, kasa ve defter kopyaları aynı fişlerin parçaları). Park içeriği ekranda gösterilmez, yetkisiz oturumdan
  gönderilmez. Aynı sahip aynı görmeyle dönünce park geri konur; canlı demet doluysa `maliParkBirlestir` ile birleşir (tek tarafta olan
  alınır, eşit olan korunur; `tanimlar:data` ve bekleyen-taban kayıtlarında canlı kazanır); başka her fark ÇAKIŞMA → hiçbir şey yazılmaz,
  park silinmez, kullanıcıya "Yönetici ile ele alınmalıdır" bildirimi.
- **K13 (`test/inceleme/k13-cari-yerel-kopya-sonuc-937.txt`) 27/0**; ÖNCE 936 aynı senaryo 21/4 (`-sonuc-ONCE-936.txt`). B: yetki
  daralınca cihazda, localStorage'da ve ekranda tohum yok; bekleyen mali park'ta; daralmış oturum göndermedi. C: başka kullanıcı (hic)
  tam'ın hiçbir şeyini göndermedi. D: tam geri gelince park geri kondu ve bekleyen kayıt tam'ın oturumunda işlendi (istemci kuralı
  "Fiş defterinde hareketler bu yoldan değiştirilemez" onu incelemeye aldı — yetkisiz oturuma gitmedi).

### 26.2 Madde 2 — gizli değer sıfır sayılmaz; bozuk ≠ gizli
- 200: `BOZUK_HUCRE = "hatalı veri"`, `tutarDurumu`, `durumBirlestir`, `gizliToplamEkle` / `gizliToplamMetni`, `hesaplanamazMetni`,
  `kapsamTutarDurumu`, `tumFisleriTopla.toplamDurumu`. Bağlanan dosyalar: 075, 156, 160, 210, 211, 239, 245 (SEÇİM: `RAPOR_GIZLI_SAYI`
  süzgeci gizliyi süzgeçten geçirmez, sayısı söylenir), 246, 247, 248, 250, 260 `FisKalemMatrisi`, 262, 264, 265, 273, 275, 277, 320, 390,
  396, 397. Yetki nedeniyle gizli → "gizli"; gerçek bozuk değer → "hatalı veri"; ikisi birlikte → ikisi de söylenir.
- Sınırlar (AÇIK, §26.7): 247 / 248 / 264'te neden hücre başına değil rapor başına izlenir.

### 26.3 Madde 3 — yetki düzenleyici
- Tanımlar › Kullanıcılar: cari kutusunun içinde "Alış fiyatlarını görebilir" / "Satış fiyatlarını görebilir" (`yetkiler.fiyat.alisGor /
  satisGor`), Yönetici satırında yok.
- Rol şablonu: `rolSablonuIzinBirlestir` — modül dışı anahtarlar (fiyat, ücret, hakediş…) ve dört standart kutu dışındaki modül alt
  anahtarları (Stk2 ekleri) korunur; korunan açık izinler bildirimde sayılır ("açıkça atanmış N izin korundu (cari tutarı görme, …);
  gerekmiyorsa ayrıca kaldırın"). SEÇİM: koru + bildir (sessiz silme de sessiz koruma da yok).
- **K12E (`test/inceleme/k12e-cari-gizli-ekran-sonuc-937.txt`) 130/0** — Tanımlar bölümü: kutular sunucuyla aynı, işaretleyince sunucuda
  true, Muhasebe şablonu sonrası cariGor / alisGor / satisGor korundu, bildirim "3 izin korundu … cari tutarı görme", şablonun modül
  kutuları uygulandı, ölçüm sonrası kayıt eski hâline döndü. (İlk koşuda tek hata test kalıbındandı: psql JSON'u `"muhasebe": {` boşluklu
  yazıyor.)

### 26.4 Madde 4 — kalan okuma yolu ve çıktılar
- 078 `uretimAdimiSunucudaGecerliMi`: `car_hareket?select=ek,iptal` 42501 / permission denied alınca `maskeliTumSatirlar("cari_hareketleri")`
  ile `fis_no ∈ fiş kimlikleri ∧ ek.uretimFisAdi ∈ küme` (`fis_no = fiş kimliği`, fis-defteri.sql 532 / 557). SEÇİM: tam sayfalı okuma,
  yalnız bu yolda. `uretimFisAdi` güvenli ek listesinde → maskeli satırda da var.
- **Gün sonu alıcının yetkisiyle süzülür** (264 + `gun-sonu-sablon.ts`): sunucu işlevi `mali_gizlilik` bayrağını ve fiş türlerini okur;
  alıcılar `gunSonuAliciGormesi` (gorebilir'in aynası; kullanıcı listesinde olmayan adres mali görmez — SEÇİM) ile yetki gruplarına ayrılır;
  her gruba ayrı e-posta, görmeyen gruba tutar gitmez. service_role yalnız okuma aracıdır, maskesiz çıktı gerekçesi değildir. Fişli satır
  e-postada a∧s ister (SEÇİM; sunucu işlevinde fiş türü haritası var, istemci ekranında `fisTur` yok). Bayrak tablosu yoksa tek grup,
  bugünkü davranış. Birim `birim-gun-sonu-sunucu`: 3 grup, görmeyen grupta içerik / html'de tutar yok, özet "Satış: gizli", NaN yok.
  **Kullanıcı eylemi: `supabase-gun-sonu-fonksiyonu.ts` yeniden üretildi (70 tanım); Supabase'e yeniden yapıştırılması gerekir** (canlıya
  dokunmak kapsam dışı — yapıştırma kullanıcı kararı).
- **K14 (`test/inceleme/k14-cikti-yoklama-sonuc-937.txt`) 51/0**, gerçek istemci, roller yon / cg / c: gün sonu ekranı ve Excel'i (yon;
  cg ve c rollerinde "Finans Raporu" menüsü yok), Excel özeti (üç rol), Cari Mutabakat WhatsApp paylaşımı (üç rol; gizli bakiye
  paylaşılmadı), "anında görme" yoklaması (üç rol; yeni satır cg ekranında ve yerel kopyasında tutar / açıklama taşımıyor).
- **Realtime:** uygulama Supabase Realtime KULLANMAZ; başka cihazın değişikliği 047 değişiklik sayacı yoklamasıyla (8 sn) ve aynı maskeli
  okuma yoluyla gelir (K14'te ölçüldü). Depodaki SQL'de `supabase_realtime` yayını yok; canlıda bir Realtime yayını olup olmadığı
  **ölçülmedi**. Yoklama yerel kopyayı yazmaz (yalnız ekran hâli).
- **PDF içeriği ölçülmedi:** PDF kütüphanesi bu ortamda yüklenemiyor (CDN kapalı); PDF ekrandaki aynı HTML / veriden üretilir — bu bir
  çıkarım, ölçüm değil.

### 26.5 Madde 5 — gizli fişin iptali
- ÖLÇÜM (K12F F8, ÖNCE): silme yetkisi olmayan cg gizli fişi iptal edemez (403 / 42501; görünen fişte de aynı kod — kâhin yok). Silme
  yetkisi olan, cari görmeyen cg gizli fişi iptal EDER: fiş, cari ve kasa satırları iptal, `iptal_eden` yazılır. **Sızıntı:** `fis_iptal`
  yanıtının `cekler` alanı çekin önceki `veri`'sini (tutar, not) döndürüyordu — 4 sızıntı; `fis_iptal_toplu` / `fis_iptal_rez` aynı yoldan.
- KARAR (kullanıcı): "Önceden kararlaştırılmış işlem yetkileri korunmalı." → iptal kapısı DEĞİŞMEDİ (yalnız `stk_yetki(…, 'silme')`).
- YAPILAN: M7b1-fk'ya `fis_iptal` sarmalayıcısı (özgün gövde `fis_iptal__m7b1fk`, authenticated hakkı kaldırıldı); bayrak açık + kimlikli
  oturum + service_role değil + cari görmüyor → yanıttaki çek `veri`'si `mg__nesne_suz(…, mg__cek_guvenli())`. toplu / rez `public.fis_iptal`
  çağırdığı için aynı maske. İstemci (100-app:4533) maskeli çek veri'sini yerel kopyaya koyar — muhasebe_oku'nun verdiğiyle aynı biçim.
  Geri alma birebir (md5 aynı, hak aynı — kopyada ölçüldü).
- **SONRA K12F (`test/inceleme/k12f-fis-kasa-gizliligi-sonuc-937.txt`): 453 satır · sızıntı 0 · sorun 0.** K12 m7e 333 · 0 · 0 · açık 0.
- **AÇIK KARAR (kullanıcıya):** iptal tutar taşımasa da mali sonucu değiştirir (bakiye, kasa). Bugünkü kural: silme yetkisi olan, tutarı
  göremediği fişi iptal edebilir. Seçenekler: (a) böyle kalsın (önceden kararlaştırılmış yetki); (b) gizli fişin iptali ek olarak cari
  görme ister; (c) istemcide iptalden önce "bu fişin tutarını göremiyorsunuz; iptal bakiyeyi değiştirir" uyarısı. Bu turda (a) uygulandı;
  (b) / (c) yeni davranış olduğu için açılmadı.

### 26.6 Ölçümler (son kod; şablon den210y_m7e)
Birim tümü geçti; `./yap.sh` tüm denetimler TEMİZ; K12 333 · 0 · 0 · 0; K12F 453 · 0 · 0; K12E 130/0; K13 27/0; K14 51/0; o4 açık 24/0
(`test/inceleme/o4-yerel-kopya-sonuc-937-acik.txt`; etiket beklentisi AS → CAS, 937 değişikliği); k1 34/0 (m7d); tek tam regresyon: §26.8.

### 26.7 Kalan açıklıklar — TEK LİSTE (kabul engeli; hiçbiri "tamamlandı" değildir)
1. Fatura / teklif bağlantısı (§25.5-1) — 7b / 7c açık maddesi. Kapanmadan genel mali gizlilik iddiası YOK.
2. Sipariş kalem fiyatı × miktar (§25.5-2) — 7b / 7c açık maddesi.
3. Serbest metin (§25.5-3) — her serbest metni tarayan özellik AÇILMADI (kullanıcı kararı).
4. `stk_hareket.ek` / `aciklama` eski satırlar (§25.5-4) — ölçülmedi.
5. Gün sonu: mali olmayan içerik süzülmez (yalnız cari / kasa / fiyat); sunucu işlevi kullanıcı yapıştırana kadar eski (maskesiz) hâlde.
6. Realtime yayını canlıda ölçülmedi; PDF içeriği ölçülmedi.
7. o4 kapalı kip D adımı "Yönetici kopyası üstüne yazılmadı" — 936 HTML ile aynı şablonda aynı sonuç (14/1;
   `o4-yerel-kopya-sonuc-936-kapali.txt` / `-937-kapali.txt`); 937'den kaynaklanmıyor; şablon özgün `den210_m70a`'dan farklı, kök neden
   ARAŞTIRILMADI.
8. Yönetici olmayan oturumun Tanımlar yazması KR040 ile reddedilip `tanimlar:data` bekler kalıyor (önceden var; 936'da da aynı).
9. Dokunulmayan hesap yerleri: 015 `bolumAylikDokum` / `bolumSezonDokumu` gizli maaşı 0 sayar (yalnız 247 ekranında maskeli); 273
   `urunDemirbasPayi`; 340 `oz.kalan` NaN önerisi; `fiyatKurallari` gizliliği; 080 `kurus`.
10. 247 / 248 / 264'te gizli / bozuk nedeni rapor başına (hücre başına değil).
11. Gizli fiş iptali kuralı — §26.5 açık karar.
12. §25.5'in 6–9 maddeleri (kas_hesap / kas_ayar açık, günlük izin listesi, aşırı maskeleme, fis_bilgi irsaliye / lst_yaz iptali) değişmedi.
13. Ölçülmeyen her yol "ölçülmedi"dir. Genel mali gizlilik iddiası verilmez.

### 26.8 Tek tam regresyon (son kodla, bir kez)
`KOSU_IS=3 ./test/kosu.sh` — birim dosyaları tümü geçti; tarayıcı senaryoları **285 AYNI, 0 FARKLI**, rc=0
(uygulama dalı `test/inceleme/kosu-sonuc-937.txt`). Regresyonun temiz olması 7b-1 kabulü DEĞİLDİR; §26.7 açık listesi duruyor.

## 27. 7b-1 iptal kuralı (b) + çıktı kanıtları (17 Aralık; istemci 1.744.938 ADAYI + M7b1-fk `fis_iptal` görme kapısı; YALNIZ YEREL) — DAR YEREL KABUL KAPSAMI ÖNERİSİ, GENEL KABUL DEĞİL
Kullanıcı kararı (b): "tutarını göremeyen kullanıcı mali fişi iptal edemesin." 937'nin ölçülen sonuçları (§26.6, §26.8) korunur; bu tur
dar değişiklik olduğu için tam regresyon YENİDEN KOŞULMADI (kullanıcı). Sonuçlar depodan yeniden üretilmiş, farkları belgeli yerel tabanda
(`den210y_m7f` = m7e + bu turun M7b1-fk'sı); canlıya hizalı SAYILMAZ. Canlı, main, yayın, sürüm kapısı kapsam dışı.

### 27.1 İptal kuralı (sunucu, M7b1-fk `fis_iptal` sarmalayıcısı)
- Sıra: önce bugünkü işlem yetkisi (`stk_yetki(…, 'silme')`, DEĞİŞMEDİ) → bayrak açık + kimlikli oturum + service_role değil + c ∧ a ∧ s yok
  ise: fişin kendisi ve bağlı fişi (`bagli_fis`) için, MALİ ETKİLİ olup oturumun satır kuralına (`mg_cari_satir_gorur`, S-3: satış fişi s,
  alış fişi a, para fişi c ister) göre görünmeyen ilk fiş → KR168 "Bu fişin tutarını görme yetkiniz yok; mali etkili fiş iptal edilemez".
  Ret özgün gövdeden ÖNCE: hiçbir tablo değişmez.
- MALİ ETKİLİ tanımı (SEÇİM): fişe bağlı `car_hareket`, `kas_hareket` ya da `fis_cek_iz` satırı var (`mg_fis_mali_etkili`; security definer,
  herkesten geri alınmış). Yalnız stok hareketi olan fiş mali etkisiz → işlem yetkisi DEĞİŞMEDİ (kullanıcı).
- Tekil, toplu (`fis_iptal_toplu`), rezervasyonlu (`fis_iptal_rez` → toplu) aynı `public.fis_iptal` yolundan; toplu işlemde bir ret tüm
  işlemi geri alır. `uretim_sil` da toplu üzerinden geçer — AYRICA ÖLÇÜLMEDİ.
- 937'nin yanıt maskesi (çek `veri`'si) aynen duruyor. Geri alma: `mg_fis_mali_etkili` düşer, sarmalayıcı kalkar, özgün gövde geri gelir.
- DÜZELTME (937 kaydı): 937'de commit'lenen geri alma dosyası satır sonlarını (CRLF) kaybetmişti (Python metin kipi) — geri alındıktan sonra
  `lst_belge` gövdesi m7c'den farklı dönüyordu. İkili kipte yeniden üretildi; şimdi geri alma = m7c (işlev md5, politika, hak, tetikleyici
  aynı; iki kez çalıştırılabilir). m7f kurulumu iki kez → aynı karma.

### 27.2 Ölçüm — K12F (`test/inceleme/k12f-fis-kasa-gizliligi-sonuc-938.txt`): 488 satır · sızıntı 0 · sorun 0, rc=0
- Yetkisiz (silme var, görme yok) — hepsi KR168 ve `degisenTablolar: []` (public şemasındaki TÜM tabloların içerik md5'i önce/sonra):
  cg tekil TH1; cg SY2 (stok fişi, bağlı para fişi TH2); cg toplu [SY3, TH1] (mali etkisiz SY3 de iptal EDİLMEDİ — tek işlem); cg rez [TH1];
  as (alış + satış, cari yok) TH2; c (yalnız cari) AF1 ve SF1; ca toplu SF1; cs rez AF1. F8 (937'de "iptal eder") → KR168, satır değişmez.
- Başka yollar (`stk_fis_iptal`, `car_yaz` iptal, `kas_yaz` hareketIptal fişli / fişsiz) → KR009 (937'den beri kapalı), tablo değişmez.
- Silmesiz cg: TH1 / SY3 / SY2 → 403 / 42501, değişiklik yok (işlem yetkisi önce).
- Mali etkisiz: cg SY3'ü iptal eder (yetki değişmedi).
- Yetkili: ca AF1 tekil; cs SF1 toplu; c TH1 (çek "Önceki" konuma döndü); c rez SY2 + TH2 — çalışır, yanıtta gizli tutar yok.
- Sınıflandırma: SF1 / AF1 / TH1 / TH2 mali etkili; SY1 / SY2 / SY3 değil. K12 (m7f) 333 · 0 · 0 · 0 (`k12-cari-tutar-gizliligi-sonuc-sunucu-m7f.txt`).

### 27.3 Gün sonu — alıcıya göre süzme (gerçek PostgreSQL; K15 YENİ)
`test/inceleme/k15-gun-sonu-alici.js`: üretilen `supabase-gun-sonu-fonksiyonu.ts` çalıştırılır; okumaları service_role ile gerçek
PostgreSQL'e gider (bayrak açık kopya); SMTP taklit; her e-postanın konu / metin / HTML / eki (base64 çözülerek) grubun görmesine göre
tohum için taranır, görmesi gereken tutarların görünmesi de ölçülür.
- **ÖNCE (937 sunucu dosyası, `k15-gun-sonu-alici-sonuc-ONCE-937.txt`): 20 geçen · 9 kalan.** Üç 937 açığı:
  1. **Satır kuralı gün sonunda hiç uygulanmıyordu.** İşlev cari satırlarını eski uyumluluk görünümü `cari_hareketleri`'nden okur; bu
     görünümde `fis_id` YOK → her satır "fişsiz" sayıldı, yalnız cari izni olan grup satış / alış fişi satırlarını ve bakiyeyi gördü.
     937 birim testi sahte görünüme `fis_id` koyduğu için yakalamadı. **937'deki "gün sonu alıcının yetkisiyle süzülür" iddiası bu
     yönüyle YANLIŞTI.**
  2. **Gece denetimi bölümü süzülmüyordu.** 937 notu "tutar taşımaz" diyordu — YANLIŞ: `tutarFarki` başlık / satır tutarı ve iptal
     `sebep`i (serbest metin) her gruba gitti.
  3. **Bayrak okunamazsa maskesiz** (fail-open): `mali_gizlilik` okuma hatası yutulup bayrak kapalı sayılıyordu (yerel tabanda service_role
     hakkı eksikken görüldü).
- DÜZELTME (938): (1) bayrak açıkken `car_hareket`'ten `id → fis_id` bağı okunur, okunamazsa rapor durur; (2) 264 `gunSonuDenetimSuz`:
  c ∧ a ∧ s olmayan gruba tutar farkı tutarları, fişsiz örnek tutarları (bugün HTML'e basılmıyor; savunma derinliği) ve iptal sebebi
  çıkarılır, sorun SAYISI kalır ("tutar gizli" yazar; SEÇİM: sunucu sarmalayıcısıyla aynı eşik — sunucudaki anahtar süzgeci kullanılmadı,
  `kuralAcik` / `iptalTutarsiz` sayısını silerdi); (3) yalnız "tablo yok" (42P01 / PGRST205) maskesiz sayılır, başka hata raporu durdurur
  (kayıt HATA, kimseye gitmez).
- **SONRA (`k15-gun-sonu-alici-sonuc-938.txt`): 29 geçen · 0 kalan, rc=0** — 6 alıcı (Yönetici, cas, c, ca, cg, kullanıcı olmayan dış
  adres) → 4 grup, her alıcı tek e-postada; her grupta gizli tohum yok, NaN yok, görmesi gerekenler görünür, denetimde sorun sayısı düşmedi;
  bayrak okunamayınca 0 e-posta + HATA kaydı. Birim (`test/birim-gun-sonu-sunucu.js`) 938 eklemeleri; 937 birim fikstürü gerçekteki gibi
  bağı `car_hareket`'e taşıdı.
- YEREL TABAN FARKI (K15): şablonda service_role'ün bazı eski tablolarda (tanimlar, cariler, urunler, uretim, uretim_atamalari,
  mali_gizlilik) SELECT hakkı yok; Supabase canlıda varsayılan olarak verir — yalnız K15 kopyasında verildi. `gun_sonu_gonderim` tablosu
  şablonda yok; K15 kopyasında yalnız tablo kısmı kuruldu (pg_cron kurulmadı).
- ÖLÇÜLMEDİ: özet "Satış / Alış" satırı bu fikstürde tohumlanmadı (birim testinde ölçülü); ürün fiyatı bayrağı (urunler) bu şablonda yok.
- **Sunucu işlevi Supabase'e YAPIŞTIRILMADI** (kullanıcı kararı): yerel hazırlık; ayrı canlı kurulum onayı ister. Canlıdaki işlevin
  hâli ÖLÇÜLMEDİ; bu dosya kurulmadıkça 937 / 938 süzmesi canlıda yoktur.

### 27.4 PDF içeriği (K14, `test/inceleme/k14-cikti-yoklama-sonuc-938.txt`: 98 geçen · 0 kalan, rc=0 (son 938 koduyla; 937 K14 51/0 korunur))
Menü görünmemesi kanıt SAYILMADI: cg ve c'ye Finans raporları görünürlüğü verildi (menü açık), içerik tarandı. jsPDF / html2canvas
(esm.sh) sınama sayfasında taklit edilir; `html2canvas`'a verilen gövdenin metni + HTML'i yakalanıp tohum için taranır.
Gün sonu PDF'i ve cari ekstre PDF'i (sağ tık › Ekstre › Paylaş şeridi › PDF) üç rolde (yon, cg, c): içerik yakalandı, gizli tohum yok,
NaN / undefined yok, görmesi gereken tutarlar var. Gerçek PDF ikili dosyası (jsPDF çıktısı) açılıp okunmadı — ölçülen, PDF'e GİREN içerik.

### 27.5 7b-1 DAR YEREL KABUL KAPSAMI (öneri — kullanıcı kararı; genel mali gizlilik kabulü DEĞİL)
Kapsam: bayrak açık yerel tabanda (`den210y_m7f`) cari / kasa / fiş defteri tutarlarının satır kuralıyla (S-3) maskelenmesi —
okuma yolları (M7b1-cari, M7b1-fk RPC'leri; doğrudan okuma 42501), yazma kapısı (KR009 yolları), mali fiş iptali (KR168, §27.1), yanıt
maskeleri, istemcide gizli ≠ 0 ≠ bozuk, cihaz kopyası sahipliği, yetki düzenleyici, gün sonu e-postası (alıcı grubu, gece denetimi dahil,
yerel işlev), Excel / PDF / WhatsApp çıktıları (ölçülen ekranlar). Kanıt: K12, K12F, K12E, K13, K14, K15, birim, 937 tam regresyonu.

### 27.6 Kalan önkoşullar ve açıklıklar — TEK LİSTE (§26.7'nin yerine; hiçbiri "tamamlandı" değildir)
1. Fatura / teklif bağlantısı — 7b / 7c açık maddesi. Kapanmadan genel mali gizlilik iddiası YOK.
2. Sipariş kalem fiyatı × miktar — 7b / 7c açık maddesi.
3. Serbest metin — her serbest metni tarayan özellik AÇILMADI (kullanıcı kararı); iptal sebebi yalnız gün sonu denetiminde süzülür.
4. `stk_hareket.ek` / `aciklama` eski satırlar — ölçülmedi.
5. Gün sonu sunucu işlevinin canlı kurulumu — ayrı canlı onayı; kurulana kadar süzme canlıda yok (canlı hâli ölçülmedi). Mali olmayan
   içerik süzülmez.
6. Canlı Realtime yayını ölçülmedi (uygulama Realtime kullanmıyor; 047 yoklaması ölçülü). Gerçek PDF ikili dosyası açılmadı (§27.4).
7. o4 kapalı kip 14/1 — AÇIK (936 / 937 ile aynı; kök neden araştırılmadı).
8. KR040: Yönetici olmayanın Tanımlar yazması bekler kalıyor (önceden var).
9. **7a KABUL ENGELİ:** 015 `bolumAylikDokum` / `bolumSezonDokumu` gizli maaşı 0 sayar (yalnız 247 ekranında maskeli). 7a kabulünden
   önce düzeltilmeli. Diğer dokunulmayan hesap yerleri: 273 `urunDemirbasPayi`; 340 `oz.kalan` NaN önerisi; `fiyatKurallari`; 080 `kurus`.
10. 247 / 248 / 264'te gizli / bozuk nedeni rapor başına (hücre başına değil).
11. `uretim_sil` mali etkili fiş iptali ayrıca ölçülmedi (aynı `fis_iptal` yolundan geçer).
12. §25.5'in 6–9 maddeleri değişmedi.
13. Sürüm kapısı / eski istemciler: bayrak açıkken 1.744.938 öncesi istemcilerin davranışı bu turda ÖLÇÜLMEDİ — kapı ve yayın ayrı onay.
14. Ölçülmeyen her yol "ölçülmedi"dir. Genel mali gizlilik kabulü ve canlı hazırlık iddiası YOK.

### 27.7 KABUL KAYDI (kullanıcı, 17 Aralık)
Kullanıcı: "7b-1'i §27'de tarif edilen ölçülmüş kapsamıyla yerelde kabul edildi olarak kaydet."
- **7b-1, §27.5'te tarif edilen ölçülmüş kapsamıyla YERELDE KABUL EDİLDİ** (taban `den210y_m7f`; istemci 1.744.938 adayı; M7b1-cari +
  M7b1-fk). Bu kabul canlıya hazırlık DEĞİLDİR; genel mali gizlilik kabulü DEĞİLDİR.
- **Kabul sınırları (aynen korunur):**
  - PDF için kabul kanıtı "PDF'e verilen içerik"tir (html2canvas'a verilen gövde); oluşmuş PDF dosyasının doğrulanması DEĞİLDİR.
  - Gün sonu kabulü yalnız yerelde ölçülen işleve (`supabase-gun-sonu-fonksiyonu.ts`, 938) aittir; canlıdaki işleve DEĞİL (kurulmadı).
- **Kapatılmış SAYILMAYAN açıklar** (§27.6 listesi aynen sürer): fatura / teklif ve sipariş fiyatı bağlantıları; gizli maaşın sıfır
  sayılması (7a kabul engeli); o4 kapalı kipteki 14/1; eski istemci uyumu; gerçek Supabase / Realtime önkoşulları (gün sonu canlı
  kurulumu dahil).
- Yeni tekrar koşusu açılmadı; K14 bekleme bildirimi yeni iş gerektirmedi.


## 28. Sıradaki: sipariş fiyatı ve teklif / fatura bağlantılarının KALAN KAPANIŞ KAPSAMI (17 Aralık; yalnız kapsam — KOD YOK)
Kullanıcı: "mevcut plandaki sıraya göre fatura/teklif ve sipariş fiyatı bağlantılarının kalan kapanış kapsamını çıkar. Önceki envanteri
kullan; yeni özellik ekleme, karara bağlanmış konuları yeniden sorma." Kaynak: §8 Y7, §9.4, §17.6 satır 3–4, §19.3–19.4 (S-1/S-2/S-3),
§25.5-1/-2, 238 §3 (satır 69, 141), 229 §9. Ek bilgi yalnız salt okur: yerel şablon `den210y_m7f` şeması + `src/` (canlıya bakılmadı).
Canlı, main, yayın, sürüm kapısı kapsam dışı.

### 28.1 Sıra (§17.6'dan; değiştirilmedi)
- **Satır 3 (7c + 7b) — işlem belgelerindeki fiyat.** 7b-1'de kapanan kısmı: `stk_fis` tutar / KDV / kur / kalem fiyatı (fiş listesi,
  fiş bilgisi, fiş defteri maskeli okuma), `car_hareket.ek.birimFiyat` (M7b1-cari `ek` süzgeci, S-3 satır kuralı). Bundan türeyen
  `sonAlisFiyatlari` (075:1043, cari satırı `birimFiyat`'ından) kaynağı maskeli; ayrı ekran ölçümü YOK → ölçülmedi.
  **Kalan:** `siparis_kalemleri.fiyat` ve ondan türeyenler (28.2).
- **Satır 4 (7c / 7b) — `teklifler` / `faturalar`.** 238 §3 satır 141: "içerik yapısı incelenmedi — dilimin ilk işi" (28.3).
- Satır 5 (`tanimlar` ayrıştırması: fiyat grupları vb.) bu kapsamın DIŞINDA ve sonra; fakat teklif / sipariş fiyat ÖNERİSİ
  (`fiyatBul`: cariye özel → grup → genel) Tanımlar'daki fiyat gruplarından da okunabildiği için 28.2 / 28.3 kapanınca bile "satış fiyatı
  gizli" denemez — satır 5 kapanana kadar (bu bir bağımlılık, yeni kapsam değil).

### 28.2 Satır 3 kalanı — sipariş kalem fiyatı
Bugün (yerel şablon): `siparis_kalemleri` tablo, ilke `giris_yapmis_hersey using(true)`, authenticated SELECT var (UPDATE yok; yazma
`alt_yaz` / `fis_kes` yolları); istemci 045:667 `select=*` ile okur; yazma koruması 7-0a'da var (036 `siparisler::siparis_kalemleri`
`fiyat ↔ birimFiyat`, `korunanAltSutun` — fiyatı okumayan oturum sütunu göndermez). Okuma KAPALI DEĞİL.
**Uygulanacak karar (yeniden sorulmaz):** 238 satır 69 — satış fiyatı `gor.satis`; alış fiyatı `gor.alis`. Siparişin türüne göre:
Satış → s, Alış → a; Üretim / Her İkisi / bilinmeyen → a ∧ s (SEÇİM: 7b-1'deki "tür bulunamadı → a ∧ s" ile aynı ilke, fazla gizleme
yönünde). Sipariş cari hareketi değildir; cari izni yalnız ödemeler (cari satırları, zaten 7b-1'de maskeli) için gerekir.
Kapanış kalemleri (7-0b-1 / 7b-1 desenleriyle):
1. Sunucu okuma: bayrakla taban `siparis_kalemleri` SELECT'i kapanır; maskeli okuma işlevi (fiyat yerine `gizli_alanlar`); `miktar`,
   `karsilanan`, rezervasyon açık kalır (SEÇİM 25.5-2 aynen: stok buna dayanır).
2. Sunucu yazma: görünmeyen fiyatlı mevcut kaleme fiyat yazma reddi (KR168 deseni); 7-0a istemci koruması zaten var — sunucu tarafı ölçülür.
3. Türetilmiş tutar (25.5-2): fiyat × miktar → sipariş toplamı, ödeme özeti "kalan" (320 `siparisOdemeOzeti`), sipariş çıktısı
   (075:427-454), 262 cari raporu, satış fişine aktarılan kalem fiyatı. Gizli → "gizli", 0 sayılmaz (937 deseni).
4. Kopyalar / yan kanallar: `siparis:data` yerel kopyası (049 sahiplik + mali park), `cop` (sipariş / sipariş kalemi), `silinen_arsiv`
   (`to_jsonb(OLD)`), `gunluk` değişim özeti, yedek (093), 047 yoklaması, Excel / PDF / WhatsApp sipariş çıktıları, `stk2_ihtiyac`
   (159:85, okunan sütunlar ölçülür), teklif → sipariş dönüşümü (fiyat kopyalanır).
5. Portal (Y5 / S-7, karara bağlı): müşteri kendi fiyat grubunun satış fiyatını görür — bilinçli istisna aynen; portal yolunun sipariş
   kalem fiyatını anon'a döndürmediği ölçülür.
6. `siparisler_okuma.ek` içeriği (Y11) — ölçülmedi; fiyat çıkarsa aynı maskeye girer.

### 28.3 Satır 4 — teklifler / faturalar
Bugün (yerel şablon): ikisi de görünüm — `select 'tekil' id, lst_belge('teklifler' | 'faturalar') veri`; satırlar `lst_kayit`
(tablo='teklifler' / 'faturalar'); `lst_okuma` kuralı yalnız 'fis_defteri'yi kısar (M7b1-fk), bu iki liste her authenticated'a AÇIK;
yazma `lst_yaz` (M7b1-fk sarmalayıcısı yalnız fiş defteri kayıtlarını denetler). İstemci: `tekilOku/tekilYaz` (`teklif:data` /
`fatura:data`), 326 teklif ekranı (kalem `birimFiyat`, `kdvOrani`, matrah / KDV / toplam, PDF / WhatsApp çıktısı, siparişe dönüştürme,
çöp), 277 fatura taslağı + 080 e-fatura (UBL XML), 250 / 079 fiş ↔ fatura kilidi (`faturaNo`, yalnız numara), 397 genel gider.
**Uygulanacak karar (yeniden sorulmaz):** 238 satır 141 — "belge açılır, tutar alanları gizli". Teklif: satış fiyatı → `gor.satis`
(238 satır 69). Fatura: satış fişinden türer → S-3 birleşik koşul (`gor.cari` ∧ türüne göre `gor.satis` / `gor.alis`); fiş türü
ayırt edilemiyorsa mali alanlar herkese kapalı (S-3 "eksik izinle açılmasın"). Serbest metin (not, açıklama) S-1 gereği yetkisize
tümden gizli; tür / numara / tarih güvenli alan (S-1 seçimi aynen).
Kapanış kalemleri:
1. **İlk iş ölçüm** (229 §9, 238 satır 141): yerel kopyada `teklifler.veri` / `faturalar.veri` alan envanteri — hangi anahtarlar tutar,
   hangileri güvenli (no, tarih, cari, durum, fiş bağı); eski kayıt biçimleri. Bu ölçüm olmadan maske yazılmaz.
2. Sunucu okuma: `lst_okuma` / `lst_belge` bu iki tablo için kayıt başına maskeli okuma (fiş defterindeki `fis_defteri_oku` deseni);
   taban görünüm tam görmeyene 42501 (sessiz boş liste değil — 7b-1 kararı deseni).
3. Sunucu yazma: `lst_yaz` görünmeyen mevcut teklif / fatura kaydını yazamaz (veri bütünüyle değiştiği için maskeli kopya değer
   kaybettirirdi — fiş defterindeki gerekçe aynen); numaralı faturanın silinmezliği değişmez.
4. Bağ: 25.5-1 — cari satırı güvenli `ek`'teki `faturaId` / `faturaNo` fatura tutarına bağlar; fatura okuması kapanınca bu bağ değer
   taşımaz (yalnız numara). Ölçülür.
5. Türetilmiş / kopyalar: teklif toplamı (326 `teklifToplami`), teklif PDF / WhatsApp, teklif → sipariş (28.2-4), fatura taslağı
   ekranı, e-fatura XML (dış gönderim Aşama 3, ayrı onay — yalnız içerik maskesi ölçülür), `teklif:data` / `fatura:data` yerel kopyası
   (049'a eklenir), `cop` (teklif), `silinen_arsiv` (faturalar günlük görüntüsü, silinen-arsiv.sql), yedek (093), 047 yoklaması,
   gün sonu (fatura içeriği kullanıyorsa — ölçülür).

### 28.4 Kabul ölçütleri (7b-1 desenleri; rol rol, yerel)
Roller: Yönetici, cg (yetkisiz), c, a, s, ca, cs, as, cas. Her yol için yetkisizde gizli değer görünmez ve 0 sayılmaz; yetkilide değer
aynı; yetkisiz okuyup geri yazınca değer değişmez, farklı değer → açık ret, bekleyen defter tekrarında ezilmez; yan kanallar (28.2-4,
28.3-5) tek tek — biri ölçülmezse "ölçülmedi"; geri alma birebir; portal istisnası sınanır.

### 28.5 Bu kapsamın sonunda bile söylenemeyecekler
"Ürün / satış fiyatı gizli" ve genel mali gizlilik iddiası — satır 5 (`tanimlar` fiyat grupları), satır 6 (`cariler.fiyat_grubu`),
satır 10 (indirim / maliyet / kâr), serbest metin, 7a açıkları (gizli maaşın 0 sayılması) ve canlı önkoşulları (gün sonu kurulumu,
Realtime, eski istemci / sürüm kapısı) açıkken verilmez.

### 28.6 Önerilen dilim sınırı (SEÇİM; kullanıcı onayı ile başlar)
7b-2 = 28.3-1 ölçümü + 28.2 (sipariş kalem fiyatı); 7b-3 = 28.3-2…5 (teklif / fatura). Gerekçe: sipariş kalemi ayrı tablo ve 7-0a yazma
koruması hazır; teklif / fatura maskesi içerik ölçümü olmadan yazılamaz — ölçüm 7b-2'nin başında yapılır, sonucu 7b-3'ü belirler.

## 29. 7b-2 — teklif / fatura içerik ölçümü + sipariş kalem fiyatının yazma ve okuma koruması (17 Aralık; istemci 1.744.939 ADAYI + sunucu M7b2; YALNIZ YEREL)
Kullanıcı: "7b-2'yi uygula: önce teklif/fatura içerik ölçümü, ardından sipariş kalem fiyatının yazma ve okuma koruması. 'Sipariş yazma
koruması hazır' ifadesini yalnız istemci korumasına dayandırma … okumayı kapatmadan veri kaybı olmadığını doğrula." + "Fiziksel
sipariş/üretim işlemleri gizli fiyat yüzünden durmasın. Mali işlem için gereken yetki ve fiyat denetimleri korunsun." + "önce veriyi
koruyup sonra görünürlüğü kapatma". Taban: depodan yeniden üretilmiş, farkları belgeli yerel taban — ÖNCE `den210y_m7f`, SONRA
`den210y_m7g` (= m7f + M7b2); canlıya hizalı SAYILMAZ. Bayrak yalnız ölçüm kopyalarında açıldı. Canlı, main, yayın, sürüm kapısı YOK;
gün sonu dosyası Supabase'e yapıştırılmadı (bu tur gün sonu kodu değişmedi).

### 29.1 Teklif / fatura içerik envanteri (28.3-1; ölçüm — 7b-3'ün girdisi, bu turda maskelenmedi)
Kaynak: `src/326-teklif.jsx`, `277-fatura.jsx`, `080-efatura.jsx` + K16 TF grubu (her iki kip; değerli tohumlar yanıt gövdesinde arandı).
- **Teklif kaydı** (`lst_kayit` tablo='teklifler', istemci `teklif:data`): `teklifNo`, `cariId`, `tarih`, `gecerlilikTarihi`,
  `teslimTarihi`, `durum`, `belgeNo`, `sezon`, `defterTercihi`, `musteriKodu` (güvenli alan adayları); **mali:** `kalemler[].birimFiyat`,
  `kalemler[].kdvOrani`, `kalemler[].paraBirimi` (birim), `kayitParaBirimi` + `kayitKurlari` (kur); **serbest metin:** `not`,
  `redSebebi`. Toplam SAKLANMAZ (326 `teklifToplami` ekranda hesaplar). İndirim AYRI ALAN DEĞİL: web siparişinde indirim birim fiyata
  gömülür + `not`'a "İndirim %N" yazılır (325:1007 deseni) — indirim bilgisi serbest metinde ve fiyatta.
- **Fatura kaydı** (`lst_kayit` tablo='faturalar', `fatura:data`): `fisNo`, `cariId`, `durum`, `ettn`, `senaryo`, `tarih`, `istisnaKodu`,
  `faturaNo`; **mali:** `kur` (yabancı para fişinde); **serbest metin:** `not`. Tutar / kalem / KDV fatura kaydında YOK — satış
  fişinden (`stk_fis`, 7b-1'de maskeli) okunur; e-fatura XML'i (080) fişten kurulur. Fatura yalnız satış fişinden kesilir (080
  `faturaKesilebilirFisMi`: `fis.tip === "Satış"`).
- **Gömülü kopyalar:** teklif PDF / WhatsApp / e-posta (`siparisCiktisiHTML(teklifSiparisGorunumu)` — 075, sipariş çıktısıyla aynı
  şablon), teklif → sipariş dönüşümü (326:70 `birimFiyat: Number(k.birimFiyat) || 0` — gizli fiyat sıfıra dönüşür: 7b-3'te ele alınır),
  `silinen_arsiv` (`arsiv_oku`), `cop` (tur 'teklif'; `cop_oku`), yedek (093 `tekilYaz`), 047 yoklaması.
- **Ölçülen sızıntılar (K16 TF; tüm roller, Yönetici dahil aynı — bayrak bu iki listeyi hiç etkilemiyor):** `lst_belge('teklifler')` →
  kalem fiyatı, `kdvOrani`, kur, `not`, `redSebebi`; `lst_belge('faturalar')` → `kur`, `not`; doğrudan `lst_kayit select=*`, `arsiv_oku`,
  `cop_oku` aynı alanları döndürür. cg (fiyat izni yok) dahil her role açık. Hükümsüz gözlem (TF satırları `tamam: true` = ölçüm
  yapıldı, gizlilik iddiası değil).
- **Fatura izni (kullanıcı kuralı):** satış faturası `gor.cari ∧ gor.satis`, alış faturası `gor.cari ∧ gor.alis`, tür belirsiz → en sıkı
  (`cari ∧ alis ∧ satis`). Tür, fatura kaydının `fisNo`'su ile `stk_fis.tur`'dan okunur; fiş bulunamazsa belirsiz.

### 29.2 7b-3 somutlaştırma (mevcut kararlarla; KOD YOK — ayrı tur)
1. Teklif: mali alanlar (`kalemler[].birimFiyat`, `kdvOrani`, `kayitKurlari`) → `gor.satis` (teklif satış belgesidir, 238 satır 69);
   serbest metin (`not`, `redSebebi`) S-1 gereği yetkisize tümden gizli; tür / no / tarih / cari / durum güvenli.
2. Fatura: `kur`, `not` → 29.1 tür kuralı. Tutar fişten geldiği için fatura ekranı fiş maskesine (7b-1) bağlı kalır — ölçülür.
3. Sunucu okuma: `lst_belge` / `lst_okuma` teklifler + faturalar için kayıt başına maskeli okuma (fiş defteri `fis_defteri_oku`
   deseni); taban görünüm tam görmeyene 42501; `arsiv_oku` / `cop_oku` aynı maskeyle (M7b2 sarmalayıcı deseni).
4. Sunucu yazma: `lst_yaz` görmeyen kullanıcının mevcut teklif / fatura kaydını yazamaz (belge bütün yazıldığı için maskeli kopya değer
   kaybettirirdi — fiş defteri gerekçesi aynen).
5. Teklif → sipariş: gizli fiyatlı teklif dönüştürülürken fiyat 0 YAZILMAZ — 325 `fiyatAlani` deseni (fiyat görmeyen kullanıcıda kalem
   fiyatsız; M7b2 yeni fiyatsız kalemi kabul eder). Bugün (7b-2 sonrası, 7b-3 öncesi): teklif fiyatı açık olduğundan satış izni olmayan
   kullanıcının dönüşümü sıfırdan farklı fiyat yazar → M7b2 KR168 ile reddeder (sipariş kaydedilmez, veri kaybı yok) — ölçülmedi, 7b-3'te ölçülür.
6. Kopyalar: `teklif:data` / `fatura:data` yerel kopyası 049 ailesine, PDF / WhatsApp çıktısı (075 `g.fiyatGizli` deseni 7b-2'de hazır).

### 29.3 Sipariş türü → izin (uygulanan kural)
Satış → `gor.satis`; Alış → `gor.alis`; başka / boş ("Her İkisi" dahil) → `alis ∧ satis` (kullanıcı: "Türü belirsiz veya 'Her İkisi'
kayıtlarda iki izni istemek uygun"). **Üretim siparişi bir sipariş TÜRÜ değildir** (mevcut iş kuralı): `siparisler.tip` yalnız
"Satış" / "Alış" taşır; üretim emirleri ayrı `uretim` tablosundadır ve kalem fiyatı taşımaz — tahminle satış/alış sayılmadı. (§28.2'deki
"Üretim → a ∧ s" SEÇİMİ bu yüzden boşa düşer; kural yine de türü tanınmayan her kayıtta iki izni ister.) Kalemin siparişi silinmişse tür
`silinen_arsiv`'deki son sipariş satırından okunur (`mg__siparis_tipi`).

### 29.4 Sunucu paketi M7b2 (`stok-v2/model2/M7b2-siparis-fiyat-gizliligi.sql` / `-geri-al.sql`; ön koşul M7b1-fk + md5'ler, hiçbir bayrak açık değil)
- Bayrak: `mg_ayar` CHECK'e 'siparis'; `mali_gizlilik_ayarla('siparis', …)` → `mg__siparis_haklari_uygula` (açıkken `siparis_kalemleri`
  tablo SELECT'i kalkar, `fiyat` HARİÇ sütun hakları verilir; `select=*` Yönetici dahil 42501) + ortak haklar.
- **Yazma (bayrak açık + JWT'li oturum):** `alt_yaz` sarmalayıcısı (özgün `alt_yaz__m7b2`, herkese kapalı): yükte `fiyat` ANAHTARI
  varsa (değeri ne olursa olsun: null, 0, aynı değer, farklı değer) ve oturum eski / yeni siparişin türünü göremiyorsa KR168, hiçbir
  şey yazılmaz; anahtar yoksa fiyat aynen korunur (upsert yalnız gönderilen anahtarları yazar). Yeni kalemde sıfırdan farklı fiyat → KR168;
  fiyatsız / 0 yeni kalem kabul (SEÇİM: fiziksel iş durmasın). Tetikleyici `mg_siparis_kalem_fiyat_koru` (tablo yedeği): fiyat
  değişimi ya da fiyatlı kalemin başka siparişe taşınması iki türün iznini ister; izinsiz INSERT'te fiyat null/0 ise kalem çöpten geri
  alınıyorsa fiyat `silinen_arsiv`'den doldurulur (veri kaybı yok). `mg_siparis_tip_koru`: fiyatlı siparişin türünü değiştirmek eski VE
  yeni türün iznini ister. `mg_siparis_mali_koru`: `car_hareket` INSERT'inde `ek.kalemId` / `ek.siparisId` varsa o siparişin fiyat
  izni (teslim = cariye tutar yazan mali işlem). `uretim_planla` muaf (`PG_CONTEXT`; sunucu kopyası fiyatı kaynaktan taşır — fiziksel
  planlama durmaz).
- **Okuma:** `siparis_kalemleri_oku(p_sinir, p_atla, p_siparis_idler)` satır başına maske (fiyat yerine `gizli_alanlar ["fiyat"]`);
  `arsiv_oku` / `cop_oku` sarmalayıcıları sipariş kalemi / sipariş kopyalarını aynı kuralla maskeler.
- Kurulum, yeniden kurulum (idempotent) ve geri alma boş kopyada sınandı: geri almadan sonra 4 işlevin md5'i, CHECK, `proacl` ve tablo
  hakları özgün; M7b2 işlevi kalmaz.

### 29.5 İstemci (1.744.939 ADAYI)
045 maskeli okuma (`siparis_kalemleri` → `rpc/siparis_kalemleri_oku`; 030 yazma kapısı muaf listesine eklendi), 090 yerel kopya kararı,
049 `siparis:data` cari ailesinde (bekleyen varsa park — SEÇİM; görme daralınca fiziksel bekleyen yazmalar da görme dönene kadar
bekler), 320 yardımcılar (`siparisFiyatGizliMi`, `siparisTipFiyatGorur`, `siparisKalemToplami`), 325 form (fiyat görmeyen kullanıcıda
kutu yerine "gizli"; yeni / birleşen kalemde fiyat yazılmaz; liste / grup / form toplamı "gizli"), 330 özet, 340 kart (başlık, satır,
genel toplam, ödeme özeti, teslim fiyat kutusu ipucu, "Fiş P.Birimi" paneli gizli fiyatta gösterilmez), 245 rapor, 075 PDF / WhatsApp /
e-posta HTML'i (`g.fiyatGizli`; kısmi toplam basılmaz), 081 teslim ön denetimi (gizli fiyatlı kalemde istek gönderilmeden açık ileti,
hiçbir değişiklik yok), 078 satın alma planlaması (alış izni olmayan kullanıcının Alış kalemi fiyatsız).

### 29.6 Ölçümler
- **K16 sunucu** (`test/inceleme/k16-siparis-fiyat-sunucu.js`; 7 rol): ÖNCE m7f **162 geçen / 44 bulgu, rc=2** (fiyat görmeyen rol
  `alt_yaz`'a açık null / 0 / yanlış tahminle fiyatı değiştirdi — 42 durum; `arsiv_oku` / `cop_oku` cg'ye fiyat verdi; teslim herkese
  açık); SONRA m7g **234 / 0, rc=0, kayıp 0**. Bozma koşuları (kopya `den210y_m7g_boz`, sonra silindi): planlama muafiyeti kaldırılınca
  233/1 (P1 cg), `alt_yaz` sarmalayıcısı kaldırılınca 232/2 (A11 — tetikleyici tek başına aynı değerli 0 / null'ı yakalamaz),
  tablo yedeği kaldırılınca 232/2 (G1 cg, Y2 a), teslim kapısı kaldırılınca 227/7 (T1), arşiv / çöp sarmalayıcısı kaldırılınca 232/2
  (S1 / S2 cg) — her katman ölçülen bir yolu tek başına tutuyor.
- **Önce veri, sonra görünürlük:** K16 1. evresi yazma yollarını okuma AÇIKKEN (SONRA kopyasında bayrak açıldıktan sonra tablo SELECT'i
  geri verilerek) ölçtü — eksik anahtar, istemci satırı, aynı yükün yeniden gönderimi, çöpten geri alma, planlama: kayıp 0. Okuma ikinci
  evrede kapatıldı.
- **K17 istemci, gerçek PG köprüsü** (`test/inceleme/k17-siparis-fiyat-istemci.js`; cg / s / yon): SONRA m7g + 'siparis' bayrağı
  **84 geçen · 0 kalan, rc=0**; ÖNCE m7f **69 / 0** (gözlem kipi: paket yokken cg sipariş fiyatını ve toplamını listede, kartta, PDF'te
  ve yerel kopyada görüyor; s yerel kopyada Alış kalem fiyatını görüyor). Aranan biçimler: iki ondalık, en çok iki ondalık, ham sayı;
  birim fiyat, satır tutarı ve sipariş toplamı. Ölçülenler: açılışta maskeli okuma; yerel kopyada gizli tohum yok / görmesi gerekende var; sipariş listesi ve tam ekran
  kart "gizli", NaN / undefined yok; PDF'e verilen içerik (html2canvas gövdesi) gizli tohumsuz; formdan miktar değişikliği → sunucuda
  miktar değişir, fiyat aynen; yazma ağda kesilip "online" ile yeniden gönderilince miktar yazılır, fiyat aynen; formdan aynı model /
  renk / beden eklenince var olan kaleme katılır, gizli fiyat ezilmez; KR168 reddi yok (fiziksel işlem durmadı). ÖNCE m7f kipinde aynı
  akış gözlem olarak koşar (paket yokken cg fiyatı görür).
- **K17'nin bulduğu iki istemci hatası (düzeltildi, yeniden ölçüldü):** (1) `rpc/siparis_kalemleri_oku` 030 yazma kapısı muaf listesinde
  değildi → giriş sonrası yükleme maskeli okumayı "Oturum kapalı" diye reddediyor, uygulama yerel kopyaya düşüyordu; (2) kart başlığındaki
  "Fiş P.Birimi" paneli gizli fiyatta "Toplam: NaN ₺" yazıyordu; ilk düzeltme denemesi sağ tık menüsünü çökertti (`oz` null) — geri alındı,
  `siparisOdemeOzeti` NaN toplamla zaten "gizli" döndürüyor, ödeme formu tutarı boş geliyor (338 / 265 `tutar > 0`).
- Birim: `test/birim-siparis-fiyat.js` (YENİ, 20 ✓), `birim-mali-gizlilik.js` (`siparis:data` cari ailesine katıldı — beklenti bilerek
  güncellendi); bütün birim testleri temiz; `./yap.sh` rc=0 (18. denetim `alisFiyatAlani` bağımlılığını yakaladı → `useCallback`).
- Bayrak KAPALI (bugünkü davranış): sipariş / teklif / planlama / alış adlı 43 tarayıcı senaryosu altınla AYNI. Tam regresyon koşulmadı;
  öteki senaryolar ölçülmedi.

### 29.7 Kalan açıklıklar ve seçimler (hiçbiri "tamamlandı" değildir)
- **Teslim çatışması — karar gerekir:** fiyatı görmeyen kullanıcı teslim yapamaz (sunucu KR168 + istemci ön denetimi). (a) reddet —
  UYGULANAN, güvenli varsayılan; (b) teslimi sunucunun kalem fiyatıyla kesmek (kullanıcı fiyatı görmeden cari tutarı oluşur) — yeni
  davranış, ayrı onay ister. Teslim ekran akışı K17'de ölçülmedi (sunucu kapısı K16 T1).
- Formdan YENİ kalem (fiyatsız) tarayıcıda ölçülmedi (tabanda modelin üçüncü bedeni yok); sunucu K16 A9; istemcideki `fiyatAlani` için tarayıcı ölçümü
  yok (kod incelemesi). Satın alma planlaması ekranı ölçülmedi (sunucu K16 P1; istemci `alisFiyatAlani` derleme denetimiyle).
- Fiyatı GÖREN kullanıcıda formdan birleştirme formdaki birim fiyatı kaleme yazar — BUGÜNKÜ davranış, değiştirilmedi (K17 G gözlemi).
- Kalem `ek` anahtarları maskelenmedi (`kdvOrani` görünür — SEÇİM: oran tutar değil; 7b-3'te teklifle birlikte yeniden bakılır).
- 255 stok fişi, 239 sevkiyat, 089 cari fişi siparişe bağlı kalemde sunucu KR168'ine dayanır; istemci ön denetimi yalnız 081 teslimde.
- `siparis:data` parkı: görme daraldığında bekleyen FİZİKSEL yazmalar da görme dönene kadar bekler (SEÇİM — veri korunur, gönderim gecikir).
- Realtime ölçülmedi (uygulama kullanmıyor; değişiklik sayacı yoklaması). Eski istemci uyumu (bayrak açıkken 938 ve öncesi istemci
  `select=*` 42501 alır → yükleme hatası) — sürüm kapısı konusu, AÇIK. Gerçek Supabase / Realtime önkoşulları AÇIK.
- Taban farkı: den210y soyunda `pln_bag_koru` B1 defterine (`tanim_ad_gecmisi`) başvuruyor, tablo kurulu değil → her kalem
  güncellemesi 42P01; K16 / K17 yalnız kendi kopyasında tabloyu 26-b1-uygula tanımıyla kurar.
- Önceki açıklar aynen: teklif / fatura (7b-3), gizli maaşın 0 sayılması (7a kabul engeli), o4 kapalı 14/1, satır 5 (`tanimlar` fiyat
  grupları — "satış fiyatı gizli" denemez).

### 29.8 Sonuç dosyaları
`test/inceleme/k16-siparis-fiyat-sunucu-sonuc-ONCE.txt`, `-SONRA.txt`, `-SONRA-BOZMA-*.txt`; `test/inceleme/k17-siparis-fiyat-istemci-sonuc-ONCE.txt`,
`-SONRA.txt` (yollar maskeli).
