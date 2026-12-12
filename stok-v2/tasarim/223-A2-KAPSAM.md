# 223 — A2: Ayırma, yolda bağı ve mal kabulü — ayrıntılı kapsam ve kabul ölçütleri (2. sürüm, 12 Aralık 2026)

Kullanıcı (12 Aralık): "Sonrasında A1-E raporunu kapatıp A2'nin ayrıntılı kapsam ve kabul ölçütlerini hazırla; A2 koduna başlama.
Canlı, main ve yayın kapsam dışında."

**2. sürüm (12 Aralık, kullanıcı):** "A2 için önerilen iki yön de uygun; birkaç sınırı netleştirerek ilerleyelim. … Bu netlikleri 223'e
işleyip A2 sunucu uygulamasını ve sınamalarını yalnız yerel dalda yap. A2 ekranlarına ve A3'e geçme. Canlı, main ve yayın kapsam
dışında." Kararların tam metni ve bu belgeye etkisi **§7** ve **§2.0**'da. Bu sürümle A2 SUNUCU kodu yerel dalda başlatılabilir;
ekranlar (A2-E) ve A3 başlatılmaz.

1. sürümdeki not (kapsam belgesi kod onayı değildi) 2. sürümle aşıldı. A1-E kapanışı:
`stok-v2/model2/A1E-RAPOR.md` §7 (uygulama dalı `claude/model2-yerel`).

Dayanak: `220-STOK-URETIM-FIS-MODELI.md` (21. sürüm) §3.1–3.3, §3.5b, §3.7 (S3), §4 kural 1–2 ve 4–9, §5, §6, §10.1 (S3, S9, T),
§10.2; `221-YEREL-UYGULAMA-PLANI.md` §0, §1 (A2 satırı), §4 (A2 + **A2-R**), §6 (G-1); `A1-RAPOR.md` §0.2 (REZ sınırı).

---

## 0. Sınırlar

221 §0 aynen geçerli. Yapılır: yerel PostgreSQL kopyalarında (`den210` şablonundan türetilen, sınama sonunda silinen veritabanları)
yeni tablo / işlev / görünüm. Ayrı dalda uygula + geri al SQL çifti, sınama betikleri, rapor.

Yapılmaz:
- canlı veritabanında sorgu / kurulum / yazma;
- deneme projesine kurulum;
- beş açık sipariş (SAT-1005 / 1006 / 1007 / 1018 / 1021) ve canlıdaki herhangi bir kayıt;
- `main`, `surum.json`, yayın;
- canlı geçiş, D0 arşivi, sayım açılışı;
- mevcut tabloların mevcut satırlarını değiştirmek.

### 0.1 A2'nin DIŞINDA kalanlar (hangi aşamaya ait)

| Konu | Aşama | Neden A2'de değil |
|---|---|---|
| İhtiyaç satırını yazan kullanıcı işlemi ("Üretime başlat" + başlatmada otomatik AYR) | A3 | İhtiyaç, üretim adımından (`uretim_adim`) doğar; adım yapısı A3'te. A2 ihtiyaç TABLOSUNU kurar ama doldurmaz (bkz. §2.1). |
| UST / TÜK / İAD / AKT, usta bakiyesi, model sürümü | A3 | 221 §1. |
| Alış faturası, faturayla eşleştirme, fiyat durumu / fatura durumu, kabul fiyatı, cari borç | A4 | Mali taraf (S1, M3). A2'de ALG cari yazmaz, fiyat taşımaz. |
| Karışık bedenli koli (`urun_koli` karışık dağılım), satış birimi, koli tartımı | A5 | 221 §1 (S5, 3.5a). A2 tartımı yalnız `urun_birim` ambalajlarıyla ve ana birimle (bkz. §2.5). |
| Satış siparişi kalemine (mamul) stok ayırma — KULLANICI İŞLEMİ | A5 (karar S-A2-2) | Satış birimi / koli kurallarına bağlı. **Altyapı A2'de ortak kurulur** (§2.0): ihtiyaç sahibi türü `satis_kalem` A2 tablosunda vardır, A5 aynı tabloları ve işlevleri kullanır. |
| Alış siparişi ekranında kalem girerken varyant / birim kimliğini seçtirme | A2-E (ekran) | Sunucu sözleşmesi A2'de (§2.4: `ek.stk2`). |
| SAY (sayım), açılış | ayrı akış | Kullanıcı kararı: açılışla birlikte. |
| Fiş numarası boşlukları | — | Kullanıcı: "tek başına stok doğruluğu hatası değil; bu aşamayı onun için genişletmeyelim." |
| Yerel dönem açma ekranı | hiçbir aşama | Kullanıcı kararı: hiçbir ekranda yok. |

---

## 1. Amaç

A1 fiziksel stoğu depo depo kurdu. A2 bunun üstüne iki **sanal** defter ekler ve mal kabulünü yeni modele bağlar:
- **Tahsis:** bir deponun içindeki malın bir üretim ihtiyacına ayrılmış kısmı. Fiziksel değil, depodakinin etiketi (220 §3.1).
- **Yolda bağı:** alış siparişi kalemindeki henüz gelmemiş miktarın bir ihtiyaca bağlanması. Stok değil.
- **Mal kabulü (ALG):** siparişli (yolda bağıyla) ve siparişsiz (S3). Kabul anında bağlı pay aynı fişte yolda → tahsis dönüşür.
- **Tartım (T, S9):** kabul miktarının doğrulanması; sapma sınırı aşılınca onaysız stok hareketi yok.

Sonuç: "aynı stok iki işe ayrılamaz", "ayrılmış mal başka deponun malıyla karşılanmış sayılmaz", "yolda ile ayrılmış ayrı" kuralları
sunucuda, her işlemde, aynı işlem içinde denetlenir.

---

## 2. Kapsam — sunucu (A2)

### 2.0 Kullanıcı kararları (2. sürüm) ve bu belgeye etkisi

| Karar | Metin (kullanıcı) | Sunucuda karşılığı |
|---|---|---|
| S-A2-1 | "Ayrı bir alış siparişi defteri açma. Mevcut kaleme kimlikli bir eşleme bağla." | Yeni sipariş tablosu YOK. `stk2_kalem_esleme`: mevcut `siparis_kalemleri.id` → varyant + birim kimliği + katsayı + dondurulmuş miktarlar (§2.4). |
| | "Yeni kalemlerde varyant ve birim baştan kimlikle seçilsin." | Kalemin `ek.stk2 = {varyant_id, birim_id}` alanı varsa eşleme bu kimliklerden kurulur (kullanıcıya ikinci kez sordurulmaz); istek başka kimlik getirirse ret. Kalem girişinde bu alanı yazan ekran A2-E işi. |
| | "Eski kalemlerde ilk bağlama sırasında kullanıcı doğrulasın; ad üzerinden sessiz eşleme yapılmasın." | `ek.stk2` yoksa YOL / ALG "eşleme yok" diye durur; eşleme yalnız `stk2_kalem_esle` ile, isteğin `dogrulama: true` işareti ve kullanıcının seçtiği kimliklerle yazılır. Sunucu hiçbir adla arama / öneri yapmaz; kalemdeki `renkId` / `olcuId` yalnız ÇELİŞKİ denetimi için okunur. |
| | "İlk kabulden sonra eşleme değiştirilemesin; düzeltme gerekiyorsa bağlı işlemler kontrollü olarak geri alınsın." | Geçerli ALG'si olan kalemin eşlemesi değişmez (ret, ALG fiş numaraları listelenir). Ek teknik karar: açık yolda bağı olan kalemde de değişmez (bağ eşlemenin varyantına dayanır; YOL fişleri listelenir). Düzeltme: o fişler sondan başa `stk2_geri_al` ile geri alınır (sunucu zincirleme geri almaz), sonra yeni eşleme. Eski eşleme silinmez, geçersiz işaretlenir. |
| | "Sipariş miktarı, birim katsayısı ve kabul edilen miktar birlikte denetlensin." | Eşlemede kalem miktarı × ürüne özgü katsayı (alan `alis`) = ana miktar, ana birim hassasiyetine oturmalı (sessiz yuvarlama yok). Kabul edilmemiş = eşleme ana − D0'da karşılanan × katsayı − Σ geçerli ALG. YOL ve ALG bu sınırı aşamaz (fazlası siparişsiz kabul olarak AYRI yazılır). Kalemin miktarı / birimi / ürünü / kimliği eşlemeden sonra değişirse eşleme bayat → YOL / ALG durur. |
| S-A2-2 | "Mamulün satış siparişine ayrılması A5'te kalsın. Ancak A2'deki ayırma altyapısı hammaddeye özel kurulmasın; A5 aynı altyapıyı kullansın." | İhtiyaç tablosu genel: `stk2_ihtiyac` (`sahip_tur` = `uretim` \| `satis_kalem`). Tahsis / yolda / kural 2 / geri alma hiçbir yerde sahip türüne bakmaz. A2'de satış ihtiyacını açan kullanıcı işlevi yok (A5); sınama, iç işlevle açılan `satis_kalem` ihtiyacına AYR / ÇÖZ / TRF'nin aynı kurallarla çalıştığını gösterir (A2-A8). |
| Transfer | "Normal çıkış ve transfer yalnız serbest stoktan yapılsın. Bir işe ayrılmış malın depolar arası transferi ise ayrı, açık bir işlem olsun; hedef depoda aynı işe ayrılmış olarak kalsın. Bu, 220'deki kararla uyumlu tutulmalı." | A1'in `stk2_fis_yaz` ÇIK / TRF'si serbestle sınırlı (kural 2, depo bakiyesi tetikleyicisi). Ayrılmış mal yalnız `stk2_tahsis_transfer` ile taşınır: fiş türü yine **TRF** (220 §3.3: satır kaynağı "ihtiyaç X'in ayrılmışı"), ama fişin bütün satırları ihtiyaç kaynaklıdır; serbest ve ayrılmış aynı fişte karışmaz. 220'den tek daralma budur (220 karışık fişe izin veriyordu). Hedefte tahsis aynı ihtiyaçla açılır; serbeste dönmesi ancak ayrı ÇÖZ fişiyle. |

### 2.1 Tablolar (hepsi YENİ; mevcut tablolara sütun eklenmez — 221 §0 teknik kararı)

| Tablo | İçerik | Not |
|---|---|---|
| `stk2_ihtiyac` (2. sürüm: genel) | `id`, `donem_id`, `sahip_tur` (`uretim` \| `satis_kalem`), `sahip_id` (üretim ya da satış kalemi kimliği), `adim_id` (A3), `varyant_id`, `urun_id`, `miktar` (ana birim), `iptal` | 220 §3.2. **A2'de bu tabloya yazan KULLANICI işlevi YOK**: iç işlev `stk2_ihtiyac_ac` hiçbir uygulama rolüne açılmaz; A3 ("Üretime başlat") ve A5 (satış ayırma) kendi kullanıcı işlevlerinden bunu çağırır. Sınama verisi bu iç işlevle açılır. |
| `stk_tahsis` | `id`, `donem_id`, `fis_id` (`stk2_fis`), `ihtiyac_id`, `varyant_id`, `depo_id` (ZORUNLU), `miktar` (±, ana birim), `iptal` | Sanal defter. Depo alanı boş satır olmaz. |
| `stk_yolda_bag` | `id`, `donem_id`, `fis_id`, `alis_kalem_id`, `ihtiyac_id`, `varyant_id`, `miktar` (±), `iptal` | Sanal defter; stok değil. |
| `stk2_tahsis_bakiye` | (`donem_id`, `ihtiyac_id`, `varyant_id`, `depo_id`) → `miktar ≥ 0` | Kilit noktası; aynı işlemde güncellenir (A1'deki `stk_bakiye` kalıbı). |
| `stk2_yolda_bakiye` | (`donem_id`, `ihtiyac_id`, `alis_kalem_id`) → `miktar ≥ 0`, `varyant_id` | Kilit noktası. |
| `stk2_tahsis_kaynak_bag`, `stk2_yolda_kaynak_bag` | azaltan sanal satır → beslendiği artıran sanal satır, `miktar`, `cozuldu` | Geri alma dayanağı (220 §5). A1'in fiziksel `stk_kaynak_bag`'i değişmez; yabancı anahtar doğru tabloya gitsin diye defter başına ayrı tablo. |
| `stk2_kalem_esleme` | mevcut alış kalemi kimliği (`siparis_kalemleri.id`) → `varyant_id`, `birim_id`, `katsayi`, kalem miktarı ve D0'da karşılanan (dondurulmuş), ana miktar, kaynak (`kimlik` \| `dogrulama`), kalemin eşleme anındaki izi (bayatlık için), eşleyen kullanıcı kimliği, zaman, `gecerli` | **Kalem eşleme kaydı** (S-A2-1, §2.4). Kalem başına tek geçerli satır; değişince eskisi geçersiz işaretlenir, silinmez. Ad sütunu YOK. |
| `stk2_kabul` | Kabul belgesi: `id`, `donem_id`, tür (siparişli / siparişsiz), tedarikçi cari kimliği, hedef depo, `istek` | Bir araçtan gelen malın belgesi; satırları ayrı. |
| `stk2_kabul_satir` | kabul belgesi, `alis_kalem_id` (siparişsizde boş), varyant, girilen miktar / birim / katsayı / ana miktar, miktar kaynağı (sayım / ambalaj / tartım), beklenen, önerilen, **kesin kabul**, durum (*kesin* / *bekliyor · tartım sapması* / *reddedildi*), kalıcı işaret, sayılan miktar + sayan + zaman, onaylayan + zaman + gerekçe, ALG fiş bağı | 220 §3.5b "Belgede saklananlar". Fiyat ve tutar alanı YOK (A4). |
| `stk_tartim` | kabul satırı, brüt, toplam dara, tahmini miktar (yuvarlanmamış), fark, sınır aşıldı mı, tartan + zaman, kabulde kullanıldı mı, kullanılan katsayıların KOPYASI | Her tartım ayrı satır, silinmez. |
| Tartım kart değerleri | `stk2_tartim_ayar` (`urun_id`, isteğe bağlı `varyant_id`, `net_agirlik_g`, `sapma_yuzde`); `stk2_ambalaj_dara` (`urun_id`, `birim_id` → `dara_g`) | 2. sürüm teknik kararı: A1 tablolarına sütun EKLENMEZ, ayrı tablo (A1 nesneleri ve tetikleyicileri değişmeden kalır; geri alma yalnız A2 tablolarını kaldırır). Ağırlık mali değildir (220 §3.5b). |

Ortak görünümler (salt okur, mali alansız, kişi adı yok — A1-E §1 kalıbı): `stk2_tahsis_v` (ihtiyaç, depo, varyant, ayrılmış),
`stk2_yolda_v`, `stk2_depo_durum_v` (depoda / ayrılmış / serbest, depo depo), `stk2_kabul_v` (bekleyen sapmalı satırlar dahil).
Ekran kendi bakiye hesabını yapmaz; bu görünümleri okur.

### 2.2 Fiş türleri ve işlevler

Hepsi tek kapıdan (`stk2_fis_yaz` genişletilir ya da `stk2_` önekli yeni işlevler), istek kimliğiyle (F-2: aynı içerik → önceki sonuç,
farklı içerik → ret), bir kullanıcı işlemi = tek sunucu işlemi.

| Kod | İşlev | Ön koşul (sunucuda, aynı işlemde) | Etki |
|---|---|---|---|
| **AYR** | ayırma | O DEPONUN serbesti (depoda − Σ tahsis) ≥ miktar; ihtiyaç iptal değil; ihtiyacın açık kalanı ≥ miktar (aşırı ayırma yok) | tahsis(ihtiyaç, depo) + |
| **ÇÖZ** | serbest bırakma | tahsis(ihtiyaç, depo) ≥ miktar | tahsis − |
| **DEV** | ayırma devri | A tahsisi ≥ miktar; ayrı izin "ayrılmış malı başka işe devret"; neden ZORUNLU (Tanımlar neden listesi, kimlikle) | tahsis(A, depo) −, tahsis(B, AYNI depo) + |
| **YOL** | alışa bağlama / bağ çözme | kalem eşlemesi var (§2.4); Σ bağ ≤ kalemin kabul edilmemiş miktarı; varyant kalemle aynı | yolda(ihtiyaç, kalem) ± |
| **ALG** | mal kabulü | kabul satırı *kesin*; hedef depo aktif; siparişlide kalem eşlemesi var | depo +; bağlı pay = min(kabul, kalemin açık bağı) aynı fişte yolda − ve tahsis(ihtiyaç, kabul deposu) + |
| **TRF (serbest)** | normal transfer — A1 `stk2_fis_yaz` | A serbesti (depoda − Σ tahsis) ≥ miktar | depo A −, B +; tahsise dokunmaz |
| **TRF (ayrılmış mal)** | `stk2_tahsis_transfer` — AYRI işlem (§2.0) | her satırda (ihtiyaç X, A) tahsisi ≥ miktar; A ≠ B, ikisi de aktif; serbest satır kabul edilmez | depo A −, B +; tahsis(X, A) −, (X, B) + — aynı fişte |

Bağlı payın birden çok ihtiyaca dağılması: kalemin açık bağları **bağ sırasıyla** (en eski bağ önce) karşılanır; sıra sunucuda
belirlenir, ekranda kabulden önce gösterilir. (Teknik karar: ilk bağlanan ilk karşılanır — 10.2 "Siparişler arası: ilk ayıran alır" ile
aynı ilke.)

### 2.3 Değişmezler (220 §4) — her işlemden sonra, aynı işlem içinde denetlenir

- Kural 1: depoda, tahsis, yolda bakiyeleri ≥ 0.
- Kural 2: her depo için Σ tahsis(·, depo) ≤ depoda(depo). Fiziksel çıkış (A1'in ÇIK / TRF-serbest / satış) bu kural yüzünden ancak
  serbestten yapılabilir: **A1'in ÇIK ve serbest TRF ön koşulu "depoda ≥" yerine "serbest ≥" olur.** Bu, A1 davranışını değiştiren tek
  noktadır; A1 sınamaları tahsissiz veride aynı sonucu vermeli (tahsis yokken serbest = depoda). Uygulama (teknik karar): A1 işlev
  gövdesi değişmez; A2, A1'in depo bakiyesi satırına bir denetim tetikleyicisi ekler (bakiye azalınca "depoda ≥ Σ tahsis") ve tahsis
  bakiyesine aynısını (tahsis artınca). Her yazıcı depo bakiyesi satırını tahsisten ÖNCE kilitlediği için denetim sıraya girer.
  A1 fiş geri alması (`stk2_geri_al`) tahsis ve yolda satırlarını da işleyecek biçimde genişletilir (A2 fişleri için zorunlu); geri al
  dosyası A1 gövdesini aynen geri yazar (Ş2 şema dökümüyle ölçülür).
- Kural 4: tahsis denkliği (AYR + ALG + DEV giriş + TRF giriş = ÇÖZ + DEV çıkış + TRF çıkış + kalan; UST A3'te eklenir).
- Kural 5: yolda denkliği (YOL + = ALG dönüşümü + YOL − + kalan).
- Kural 6: kalem başına Σ yolda kalanı ≤ kabul edilmemiş miktar; ALG'de bağlı pay ayrı yazılamaz.
- Kural 7 (eksik): `eksik(ihtiyaç) = max(0, ihtiyaç − tahsis kalan − yolda kalan)` A2'de; A3 usta terimini ekler. Görünümde hesaplanır.
- Kural 8: AYR / ÇÖZ / DEV / YOL toplam fiziksel stoğu değiştirmez; ALG artırır; ihtiyaç kaynaklı TRF A çıkışı = B girişi.
- Kural 9: ana miktar = girilen × kayıtlı katsayı.
- Kural 10: pasif depoya tahsis / kabul yazılmaz. **D-3 genişler:** depo pasife alma, o depoda tahsis kalanı ya da o depoyu hedefleyen
  bekleyen kabul satırı varsa ret (hepsi listelenir).
- Kural 11: AYR / ÇÖZ / DEV / YOL / TRF fişine mali fiş bağlanamaz; ALG cari yazmaz (S3).
- Denetim sorgusu: her bakiye tablosu defterden yeniden ölçülür (Σ satır = bakiye); fark 0 değilse sınama başarısız.

### 2.4 Eski alış siparişi kalemi ile bağ (kimlik kuralı)

Bugün alış kalemi (`siparis_kalemleri`) ürün kimliği taşır; renk / beden **ad** olarak (`renk`, `beden`), renk / ölçü kimliği yalnız
`ek` içinde (yeni kayıtlarda); birim de ad olarak (`birim`). Kullanıcı kuralı: seçim kimlik taşır, ad yalnız gösterimdir, belirsizlik ya da
eşleşmeme kaydı durdurur.

Karar S-A2-1 (§2.0): **mevcut kaleme kimlikli eşleme** (`stk2_kalem_esleme`); ayrı alış siparişi defteri yok.
- **Alış kalemi mi:** kalemin siparişi `tip = 'Alış'` olmalı; değilse ret.
- **Yeni kalem (kimlikli):** `ek.stk2 = {varyant_id, birim_id}` varsa ilk YOL / ALG eşlemeyi bu kimliklerden kendisi kurar (kaynak
  `kimlik`); `stk2_kalem_esle` çağrısı da başka kimlik getirirse ret. Varyant kalemin ürününe ait olmalı.
- **Eski kalem:** `ek.stk2` yoksa YOL / ALG ret ("eşleme yok — kullanıcı doğrulaması gerekli"). `stk2_kalem_esle` isteği kullanıcının
  seçtiği varyant + birim kimliğini, ekranda gösterilen kalem miktarını ve `dogrulama: true` işaretini taşır; işaretsiz istek ret.
  Kalemde `renkId` / `olcuId` varsa seçilen varyantınkiyle çelişmemeli (çelişki ret). Ad (renk / beden / birim metni) hiçbir kararda
  okunmaz.
- **Miktar, katsayı, kabul birlikte:** eşleme anında kalem miktarı (kalemin biriminde = seçilen birim) × ürüne özgü katsayı (A1
  `urun_birim`, alan `alis`; ana birimde 1) = ana miktar; hassasiyete oturmayan ana miktar ret (A1 B-3). D0'da karşılanan da aynı
  katsayıyla çevrilip dondurulur. İstemcinin gösterdiği kalem miktarı sunucudakinden farklıysa ret (bayat ekran).
  `kabul edilmemiş = ana − D0 karşılanan − Σ geçerli ALG(kalem)`; Σ açık yolda(kalem) ve her yeni kabul bu sınırın içinde kalmalı.
- **Değişmezlik:** eşleme değişikliği (farklı varyant / birim) geçerli ALG ya da açık yolda bağı varken ret; ileti bağlı fiş
  numaralarını sayar. Düzeltme yolu: o fişleri geri al (sondan başa) → yeni eşleme. Aynı içerikle yeniden eşleme işlem yapmadan
  mevcut eşlemeyi döndürür.
- **Bayatlık:** kalemin ürünü, miktarı, karşılananı, birim metni ya da kimlik alanları eşlemeden sonra değişirse YOL / ALG ret ("eşleme
  bayat"). Kabul yoksa yeni eşleme açık işlemle yapılır; kabul varsa önce geri alma (yukarıdaki yol).
- **Silme koruması (2. sürüm teknik kararı):** D1'de geçerli eşlemesi olan alış kalemi eski yoldan SİLİNEMEZ (mevcut tabloya ikinci A2
  tetikleyicisi). Neden: silinirse açık yolda bağı sahipsiz kalır ve eksik hesabı yanlışlanır. Diğer alan değişiklikleri engellenmez,
  bayatlıkla yakalanır (eski alış sipariş ekranı değişmez).
- Eski kalemin `rezervasyonlar` alanı (eski jsonb ayırma) D1'de zaten donuk (A1 REZ, M2003). Yeni modelde bu alan **okunmaz ve tahsise
  çevrilmez**: çift sayılmaz. Bu kalemlerin yolu G-1'dir (221 §6): kesimden önce listelenir ve her birinin yolu kayda geçer.

### 2.5 Tartım (T, S9) — A2 kapsamı

220 §3.5b'nin akışı aynen, şu sınırla: ambalaj = `urun_birim` satırı (top = 50 m; "koli = 25 çift" tek beden koli dahil, beden
varyantın parçası olduğu için) ya da ana birim (dara 0). Karışık koli A5.
- Sunucu beklenen ve tahmini değerleri belgedeki KOPYALARDAN kendisi hesaplar; istemcinin gönderdiğiyle uyuşmazsa ret (bayat kart).
- Tahmini miktar yuvarlanmaz, kabul miktarına kendiliğinden yazılmaz; kabul miktarı ana birimin hassasiyetine oturmalı (A1 B kuralları).
- Sapma sınırı aşıldıysa normal kullanıcı kesinleştiremez. Üç yol: yeniden tartım (son tartım esas; öncekiler kalır), sayımla doğrulama
  (sayılan miktar ayrı alan, zorunlu, kabul = sayılan), sapma onayı (ayrı izin "tartım sapmasını onaylama", gerekçe zorunlu, önerilen
  ve kesin ayrı saklanır; red → satır *reddedildi*, stok hareketi yok).
- Bekleyen satır için ALG yazılmaz: stok görünmez, ayrılamaz, yolda bağı açık kalır. Aynı kabul belgesinin diğer satırları hemen kesinleşir.
- Sınır tanımsızsa kapı çalışmaz, "sapma sınırı tanımsız" bilgisi döner.

### 2.6 Geri alma (220 §5)

- AYR / ÇÖZ / DEV / YOL / ALG / ihtiyaç kaynaklı TRF fişleri iptal işaretiyle geri alınır; ters satır yok.
- Bir fişin artıran satırı (fiziksel ya da sanal) sonraki geçerli bir fişi beslemişse ret; ileti engelleyen fişleri adla ve numarayla sayar.
  Örnek: ALG'nin tahsise dönen payı sonra ÇÖZ / DEV / TRF ile kullanıldıysa ALG geri alınamaz.
- ALG geri alınınca: depo girişi, tahsis girişi ve yolda düşüşü **birlikte** geri döner (yolda bağı yeniden açılır); kabul satırı
  "geri alındı" olur, tartım kayıtları kalır.
- Sunucu zincirleme geri almaz; sıra sondan başa.

### 2.7 Kilit sırası (220 §6, yeni sıra)

`[istek] → kalem (alış; kimlik sırası) → [A3: üretim → adım] → fiş → TANIM (ürün, depo; hareket yazan paylaşımlı, düzenleyen özel) →
bakiye: depo (depo, varyant) → tahsis (ihtiyaç, depo, varyant) → yolda (ihtiyaç, alış kalemi) → [eski] rezervasyon → değişiklik sayacı`.
Birden çok bakiye satırı kimlik sırasıyla kilitlenir; TRF ve DEV yönü sırayı değiştirmez.

### 2.8 A2-R — üretim rezervasyon bağının korunması (ZORUNLU)

- D1 açıkken (yeni model açık) eski yolun `uretim.rezervasyon_siparis_id` alanını **eklemesi / değiştirmesi / kaldırması** reddedilir
  (yeni kod, adlı ileti; üretim satırı ve diğer alanları serbest). D0'da hiçbir şey yapmaz (bugünkü davranış). Uygulama A1'deki
  `aa_stk2_eski_yol_koru` kalıbıyla: `uretim` tablosuna yalnız bu alanı izleyen koruma tetikleyicisi (mevcut tabloya eklenen tek şey
  tetikleyicidir — 221 §0).
- Yeni modelde aynı bilgi tahsis kaydından gelir. Eski bağ yeni hesaba **girmez**: `stk2_tahsis_v` ve `eksik` hesabı yalnız
  `stk_tahsis`'i okur; eski `rezervasyon_siparis_id` ve eski `rezervasyonlar` jsonb'si sayılmaz. Çift sayılmama sınamayla gösterilir.
- A2-R A1'deki REZ sınırını (A1-RAPOR §0.2, ⚠ REZ SINIR) kapatır.

### 2.9 Yetkiler ve iletiler

- Yeni izinler (mevcut yetki tablosunda `stok` modülünün yeni işlem anahtarları; tanımsız anahtar = izin yok, Yönetici her zaman
  izinli): `stok.ayirma` (AYR / ÇÖZ / ayrılmış mal transferi), `stok.devir` (DEV; başlangıçta yalnız Yönetici şablonunda),
  `stok.mal_kabul` (YOL / ALG / tartım), `stok.tartim_sapma_onay` (yalnız Yönetici şablonunda). Mevcut yetki tablosu okunur, eski yetki
  işlevleri değişmez (A1 kalıbı).
- Ret iletileri kod + ad taşır (A1-E kuralı): depo, varyant, ihtiyacın üretimi / kalemi, alış kalemi adıyla ve kodla. Kişi adı yok.
- Hiçbir A2 görünümü fiyat, tutar, maliyet taşımaz. Kabul satırı fiyat sütunu taşımaz.

### 2.10 Ekranlar (A2-E) — bu belgenin kapsamı DEĞİL

A1'deki sırayla: önce A2 sunucusu ve SQL sınamaları kabul edilir, sonra A2-E kapsamı ayrı belgede (222 gibi) hazırlanır. Ön not:
ihtiyaç satırları A3'te doğduğu için AYR / ÇÖZ / DEV / YOL ekranlarının doğal yeri A3-E'deki üretim akışıdır; A2-E'nin ilk adayı
mal kabul + tartım + sapma onayı + depo durumu (ayrılmış / serbest) görünümüdür. Nihai ekran yerleşimi kesinleşmiş sayılmaz.

→ Yazıldı: `224-A2E-EKRAN-KAPSAMI.md` (12 Aralık).

---

## 3. Kabul ölçütleri

Her ölçüt: sınama kimliği, beklenen, geçti / kaldı, ham çıktı dosyası. İlk başarısız koşular silinmez, rapora geçer. Sınamalar gerçek
PostgreSQL'de, `den210`'dan türetilen ayrı veritabanlarında, A1 kurulu ve D1 açık (yerel `stk2_donem_ac` yalnız sınama içinde).

### 3.1 Şema ve kurulum

| # | Ölçüt |
|---|---|
| A2-Ş1 | `M2-ayirma.sql` A1 kurulu kopyaya hatasız kurulur; A1 yoksa ya da A1 md5'i beklenen değilse kurulmadan durur (önkoşul md5). |
| A2-Ş2 | Geri al (`M2-ayirma-geri-al.sql`): boş kopyada şema dökümü A2 öncesiyle (A1 kurulu hâl) aynı; hareketli kopyada onaysız geri alma reddedilir ve kaybolacak satırları sayar; onayla çalışır, eski tabloların içerik md5'i aynı (A1 Y2 kalıbı). |
| A2-Ş3 | SQL dosyaları canlı tablolarına veri yazan deyim içermez; mevcut tablolara yalnız iki tetikleyici eklenir (`uretim`: A2-R; `siparis_kalemleri`: eşlemeli kalem silme koruması) (statik tarama + tetikleyici listesi, A1 Y3 / Ö-7 kalıbı). SQL Editor dosyası yalnız düz `$$` kullanır. |
| A2-Ş4 | Yeni tablolar oturumlu kullanıcıya yalnız görünüm üzerinden okunur; doğrudan yazma hakkı yok; `anon` erişemez. Mali alan yok (statik tarama + rol rol sınama). |

### 3.2 Ayırma (AYR / ÇÖZ / DEV)

| # | Ölçüt |
|---|---|
| A2-A1 | AYR yalnız seçilen deponun serbestinden: depo A'da 10 serbest, B'de 5 → A'dan 12 ayırma ret (B'ye bakılmaz, ileti iki deponun durumunu adla söyler). |
| A2-A2 | **Aynı stok iki işe ayrılamaz:** A'da 10, ihtiyaç X'e 8 ayrıldı → ihtiyaç Y'ye 3 ret, 2 kabul. |
| A2-A3 | Aşırı ayırma yok: ihtiyacın açık kalanından fazla AYR ret. |
| A2-A4 | ÇÖZ tahsisten fazla ret; ÇÖZ sonrası serbest geri artar; toplam fiziksel değişmez (kural 8). |
| A2-A5 | DEV: izinsiz kullanıcı ret (42501, gereken izin adıyla); nedensiz ret; başarılıda A −, B + aynı depoda, toplam tahsis ve fiziksel değişmez. Başka depodan devir yok. |
| A2-A6 | Serbestten çıkış: A1'in ÇIK / serbest TRF'si tahsisli malı çıkaramaz (depoda 10, ayrılmış 8 → 3 ÇIK ret, 2 kabul). Tahsissiz veride A1 sınamaları değişmeden geçer (`a1-sinama.js` 180 ✓ aynen). |
| A2-A7 | Ayrılmış mal transferi (`stk2_tahsis_transfer`): (X, A) tahsisi taşınır, (X, B)'ye geçer; X'in depolar toplamı değişmez; fiş türü TRF, bütün satırları ihtiyaç kaynaklı. |
| A2-A8 | (S-A2-2) `satis_kalem` sahipli ihtiyaç (iç işlevle açılmış) için AYR / ÇÖZ / ayrılmış transfer ve kural 2 üretim ihtiyacıyla AYNI sonucu verir; iki sahip türü aynı depodaki serbesti paylaşır (biri ayırdıysa öteki ayıramaz). |
| A2-A9 | (Transfer ayrımı) normal `stk2_fis_yaz` TRF'si ayrılmış malı taşıyamaz (depoda 10, ayrılmış 8 → 3 TRF ret, ileti ayrı işlemi adlandırır); `stk2_tahsis_transfer` serbest malı taşıyamaz (tahsis yoksa ret); bir ayrılmış transfer fişinde serbest satır kabul edilmez. |

### 3.3 Yolda bağı ve mal kabulü (YOL / ALG)

| # | Ölçüt |
|---|---|
| A2-Y1 | YOL: Σ bağ ≤ kalemin kabul edilmemiş miktarı; aşan ret. Kalem eşlemesi yoksa ret. |
| A2-Y2 | Kimlik: kalemin `ek`'indeki renk / ölçü kimliği seçilen varyantla çelişirse ret; kalemde kimlik yoksa seçimsiz işlem ret; **aynı adlı iki varyant** varken sunucu seçilen kimliği kullanır, adla aramaz (A1-E E1 kalıbı). |
| A2-Y3 | **ALG bağlı payı aynı fişte yolda → tahsis:** kalem 100, X'e 60 bağlı, 70 kabul → depo +70, tahsis(X, kabul deposu) +60, yolda(X) −60; serbest +10. Ayrı ayrı yazılamaz (doğrudan tahsis / yolda tablosu yazma hakkı yok). |
| A2-Y4 | Çok ihtiyaçlı kalem: bağlar X 40 (önce), Y 40; 50 kabul → X 40, Y 10 tahsis; Y'nin 30 yolda bağı açık kalır. Sıra sunucuda, kabul öncesi görünümde aynı. |
| A2-Y5 | **Siparişsiz kabul (S3):** tedarikçi / depo / varyant / miktar / birim zorunlu, fiyat yok; stok aynı işlemde artar; yolda bağı yok; `car_hareket` ve mali fiş tablolarında satır sayısı DEĞİŞMEZ; belge "siparişsiz" süzgecinde. |
| A2-Y6 | Siparişli kabul de cari yazmaz (mali yarı A4). |
| A2-Y7 | Kalem eşlemesi bayat: eski kalemin miktarı eşlemeden sonra değişti → YOL / ALG ret ("eşleme bayat"), yeni eşleme açık işlemle. |
| A2-Y8 | Eski kalemin `rezervasyonlar` jsonb'si tahsise çevrilmez ve hiçbir A2 hesabına girmez (dolu jsonb'li kopyada tahsis / eksik sayıları jsonb'siz kopyadakiyle aynı). |
| A2-Y9 | Eksik (kural 7): ihtiyaç 100, tahsis 30, yolda 50 → eksik 20; kabul sonrası tahsis 80, yolda 0 (kalem 50 tam geldi) → eksik 20 (aynı mal iki terimde sayılmaz). |
| A2-Y10 | (S-A2-1) Kimlikli kalem (`ek.stk2`): ilk YOL eşlemeyi kendisi kurar (kaynak `kimlik`); başka kimlikle `stk2_kalem_esle` ret. Satış siparişi kalemi alış kalemi gibi eşlenemez. |
| A2-Y11 | (S-A2-1) Eski kalem: eşlemesiz YOL / ALG ret; `dogrulama` işaretsiz eşleme ret; kalem miktarı ekrandakinden farklı (bayat) ret; aynı adlı iki renk kimliği varken kalemdeki ADA hiç bakılmaz (ad değiştirilse de sonuç aynı). |
| A2-Y12 | (S-A2-1) Değişmezlik: ALG sonrası farklı eşleme ret (ALG no listelenir); ALG geri alınınca ve açık YOL bağı yokken değişir; eski eşleme geçersiz olarak durur. |
| A2-Y13 | (S-A2-1) Miktar · katsayı · kabul: kalem 10 koli × 25 = 250 ana; D0'da 2 koli karşılanmış → kabul edilmemiş 200; 201 kabul ret (fazlası siparişsiz kabulle ayrı), 200 kabul; hassasiyete oturmayan katsayı / miktar eşlemede ret. |
| A2-Y14 | Silme koruması: D1'de eşlemesi olan alış kalemi eski yoldan silinemez; eşlemesiz kalem silinir; D0'da tetikleyici hiçbir şey yapmaz. |

### 3.4 Tartım (S9)

| # | Ölçüt |
|---|---|
| A2-T1 | 220 §3.5b Örnek 1 sayıları sunucuda birebir: beklenen 250, net 50 kg, dara 5 kg, brüt 55 kg; 54,3 kg → tahmini **246,5** (yuvarlanmamış), −%1,4, sınır aşıldı. |
| A2-T2 | Sınır aşılınca normal kullanıcı kesinleştiremez; ALG yazılmaz; stok, tahsis, yolda değişmez; satır "bekliyor · tartım sapması". |
| A2-T3 | Kaynağı "sayım" yapmak tek başına engeli kaldırmaz; sayılan miktar alanı girilince (247) kesinleşir, kabul = sayılan, işaret "sayımla doğrulandı". |
| A2-T4 | Yeniden tartım 54,6 kg → 248, −%0,8 → kesinleşir; ilk tartım belgede kalır. |
| A2-T5 | Sapma onayı: izinsiz ret; gerekçesiz ret; izinli + gerekçe → kesin (önerilen ve kesin ayrı saklı), işaret onaydan sonra da "sapmalı · onaylı"; red → *reddedildi*, stok hareketi yok. |
| A2-T6 | Örnek 2 (top astar, dara 0,6 kg): brüt 10 kg → tahmini 47 m. |
| A2-T7 | Bayat kart: istemcinin gönderdiği beklenen / tahmini değer sunucununkiyle uyuşmazsa ret; karttaki ağırlık sonradan değişince eski belgenin değerleri aynı kalır. |
| A2-T8 | Aynı kabul belgesinde sapmalı satır beklerken diğer satırlar hemen kesin; bekleyen sonradan ayrı ALG fişiyle aynı belgeye bağlanır. |
| A2-T9 | Hassasiyete oturmayan kabul miktarı ret (ör. çiftte 246,5). |

### 3.5 Geri alma

| # | Ölçüt |
|---|---|
| A2-G1 | ALG geri alma: depo, tahsis ve yolda birlikte geri döner; yolda bağı yeniden açık; kabul satırı "geri alındı"; tartımlar kalır. |
| A2-G2 | ALG'nin tahsise dönen payı ÇÖZ / DEV / TRF ile kullanıldıysa ALG geri alınamaz; ileti engelleyen fişleri numarayla sayar. Toplam bakiye yetse bile (220 §5 örneği). |
| A2-G3 | AYR geri alma, tahsis sonradan ÇÖZ / DEV ile kullanıldıysa ret; kullanılmadıysa serbest geri artar. |
| A2-G4 | Geri alma istek kimliğiyle tekrar güvenli (aynı istek → önceki sonuç, ikinci iptal yok). |

### 3.6 A2-R ve eski yolla birlikte (ZORUNLU)

| # | Ölçüt |
|---|---|
| A2-R1 | D1'de eski yol `uretim.rezervasyon_siparis_id`'yi ekleyemez / değiştiremez / kaldıramaz (üç ret, adlı ileti); üretimin diğer alanları ve rezervasyon bağına dokunmayan güncelleme serbest; D0'da bugünkü davranış (ret yok). |
| A2-R2 | Retlerden sonra eski tabloların içerik md5'i aynı (A1 REZ-2 kalıbı). |
| A2-R3 | Çift sayılmama: eski bağı dolu üretim + aynı ihtiyaç için yeni tahsis olan kopyada ayrılmış / eksik sayıları, eski bağı boş kopyadakiyle aynı. |
| A2-R4 | Eski alış rezervasyonu (jsonb) A1 REZ koruması altında kalır (REZ-1 retleri A2 kurulu kopyada da aynı). G-1 önkoşul denetimi rezervasyonlu alış kalemli kopyada "geçmez" der. |
| A2-R5 | Eski yollar D1'de A2 tablolarına yazamaz (yan yana: A1 Ö-2 kalıbı A2 tablolarına da uygulanır); D0'da yeni yol A2 işlevleriyle yazamaz. |

### 3.7 Eşzamanlılık (iki bağlantı, iki sırayla; ölçülmeden "kilitlenme yok" denmez)

| # | Çift |
|---|---|
| A2-K1 | AYR ↔ AYR (aynı depo + varyant, iki ihtiyaç; toplam serbestten fazla) → biri kabul, biri ret; serbest ≥ 0. |
| A2-K2 | AYR ↔ ÇIK (aynı depo serbesti). |
| A2-K3 | ALG ↔ YOL − (aynı kalem: kabul ile bağ çözme). |
| A2-K4 | ALG ↔ ALG (aynı kalem, kabul edilmemiş miktarı aşan iki kabul). |
| A2-K5 | TRF (ihtiyaç kaynaklı) A → B ↔ B → A ters yön. |
| A2-K6 | DEV ↔ ÇÖZ (aynı tahsis). |
| A2-K7 | Depo pasife alma ↔ o depoya AYR / ALG. |
| A2-K8 | Geri alma ↔ sonraki fiş (ALG geri alma ↔ aynı tahsisten ÇÖZ). |
| A2-K9 | Sapma onayı ↔ aynı satırın yeniden tartımı / ikinci onay (tek ALG). |
| A2-K10 | Eski yol ↔ yeni yol: D1'de eski `uretim` güncellemesi ↔ AYR (A2-R tetikleyicisi kilit sırasına uyuyor mu). |

Her çiftte: kilitlenme yok (ya da PostgreSQL ölü kilit sezip birini düşürürse istemci kodlu ret alır, veri tutarlı), değişmez denetimi
(Σ satır = bakiye) 0 fark, istek kimliğiyle tekrar güvenli.

### 3.8 Kimlik, iletiler, beklenen kayıtlar

| # | Ölçüt |
|---|---|
| A2-İ1 | Her ret kodlu ve adlı (depo, varyant, ihtiyaç, kalem adı + kod); kişi adı yok. |
| A2-İ2 | Ad değişikliği: depo / ürün / renk adı değişince tahsis, yolda, kabul kayıtları aynı kimliklerle kalır; görünümler yeni adı gösterir (A1-E E1 kalıbı). |
| A2-V1 | Her işlemin yazdığı satırlar elle yazılmış beklenen değerlerle tek tek doğrulanır (fiş başlığı, fiziksel / tahsis / yolda satırları, üç bakiye, kaynak bağları, kabul satırı alanları, tartım); beklenmeyen fazla satır hata (A1 V-1 kalıbı). |
| A2-V2 | Dokunulmazlar: A2 sınamalarının hiçbiri eski tabloların (bekleyen alış rezervasyonu, üretim, sipariş, cari, kasa) içeriğini değiştirmez — önce / sonra md5 (A0 aracı). |

### 3.9 Regresyon

| # | Ölçüt |
|---|---|
| A2-Reg1 | `a1-sinama.js` A2 kurulu kopyada 180 ✓ / 0 ✗ (⚠ sayısı aynı). |
| A2-Reg2 | `a1e-ekran.js` E1–E5 A2 kurulu kopyada aynı sonuç (ekran A2 nesnelerini kullanmasa da ÇIK ön koşulu serbest oldu). |
| A2-Reg3 | `./yap.sh` temiz; `./test/kosu.sh` 285 senaryo AYNI (sayım: `^  senaryo .* AYNI$` satırı; A1E-RAPOR §7.3). |

**A2 bitti sayılır:** 3.1–3.9'daki bütün ölçütler geçti; A2-R1…R5 ayrıca işaretli; başarısız ilk koşular ve düzeltmeleri kayıtta;
rapor `stok-v2/model2/A2-RAPOR.md`.

---

## 4. Sınama düzeni

- `test/model2/a2-sinama.js`: A1 sınamalarının aracı (`ortak.js`, şablondan ayrı veritabanı, sonunda silinir). Gruplar: Ş, A, Y, T, G,
  R, K, İ, V, Reg — tek tek seçilebilir (`node a2-sinama.js A,Y`).
- Örnek veri sınama içinde üretilir: 2 depo (A, B), 2 varyant (aynı ürün, AYNI ADLI iki renk kimliği dahil), 2 ihtiyaç (X, Y; ayrı
  sınama üretimleri), 1 alış siparişi (2 kalem: biri `ek`'te kimlikli, biri kimliksiz), 1 tedarikçi cari kimliği. Gerçek kişi ya da
  canlı kayıt adı kullanılmaz.
- Ham çıktılar `test/model2/cikti/a2-*.txt`.

## 5. İş sırası (başlatılınca)

1. Şema + görünümler (Ş) → 2. AYR / ÇÖZ / DEV + kural 2 + A1 ÇIK ön koşulunun serbeste çevrilmesi (A, Reg1) → 3. kalem eşleme + YOL (Y1–Y2,
Y7) → 4. ALG siparişli + siparişsiz (Y3–Y6, Y8–Y9) → 5. tartım (T) → 6. ihtiyaç kaynaklı TRF → 7. geri alma (G) → 8. A2-R (R) →
9. eşzamanlılık (K) → 10. regresyon + rapor.

## 6. Riskler ve dikkat noktaları

- **A1 davranış değişikliği (kural 2):** ÇIK / serbest TRF ön koşulu "serbest ≥" olur. Tahsissiz veride fark yok; Reg1 / Reg2 bunu ölçer.
- **İhtiyaç A3'te doğuyor:** A2'de ihtiyaç satırları yalnız sınama verisiyle var. A3 "Üretime başlat"ı bağlarken A2'nin ihtiyaç tablosu
  sözleşmesi (alanlar, iptal kuralı) değişirse A2 sınamaları yeniden koşulur.
- **Eski kalem miktarı D1'de değişebilir:** eşleme dondurulur, bayatlık sunucuda yakalanır (Y7). Eski yolun alış siparişi düzenlemesini
  D1'de tümden kapatmak A2'nin kapsamı değil (geçiş planı konusu).
- **Fiş numarası boşlukları:** bilinçli olarak kapsam dışı.

## 7. Kararlar

1. sürümdeki iki soru 12 Aralık'ta kullanıcı tarafından karara bağlandı; metinler ve sunucu karşılıkları §2.0'da.

| # | Soru | Karar |
|---|---|---|
| S-A2-1 | Alış siparişi kalemi yeni modele nasıl bağlansın? | (a) mevcut kaleme kimlikli eşleme; yeni kalemde kimlik baştan, eski kalemde ilk bağlamada kullanıcı doğrulaması, adla sessiz eşleme yok; ilk kabulden sonra eşleme değişmez, düzeltme kontrollü geri almayla; sipariş miktarı, katsayı ve kabul birlikte denetlenir. |
| S-A2-2 | Satış siparişi kalemine (mamul) ayırma A2'de mi? | (a) kullanıcı işlemi A5'te; altyapı hammaddeye özel değil, A5 aynı altyapıyı kullanır. |
| Transfer | (kullanıcının eklediği netlik) | Normal çıkış / transfer yalnız serbestten; ayrılmış malın transferi ayrı, açık işlem; hedefte aynı işe ayrılmış kalır; 220 ile uyumlu (fiş türü TRF, satır kaynağı ihtiyaç; tek daralma: serbest ve ayrılmış aynı fişte karışmaz). |

Bu kararlar dışında kalan teknik kararlar (tablo ayrımı, bağ sırası, kaynak bağı tabloları, ihtiyaç tablosunun A2'de kurulması, tartımın
A2'deki sınırı, tartım değerlerinin ayrı tabloda tutulması, kural 2'nin tetikleyiciyle uygulanması, açık yolda bağında da eşlemenin
değişmemesi, eşlemeli kalemin silinememesi, A2-E'nin ayrı belge olması) gerekçeleriyle yukarıda; işi değiştirmedikleri için sorulmadı.
