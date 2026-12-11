# 220 — Fiş esaslı stok–üretim malzeme modeli (TASARIM TASLAĞI, 21. sürüm, 11 Aralık 2026)

Durum: **yalnız inceleme ve tasarım.** Kod, SQL kurulumu, veri silme, main'e birleştirme, yayın ve canlı işlem YOK. Kararlar bölüm 10'da;
kullanıcıyla kesinleşmeden uygulamaya başlanmaz. Kullanıcı ilkesi: "Önceliğimiz eski davranışı korumak değil, doğru ve anlaşılır bir yapı
kurmak." Henüz reel üretim yok; mevcut kayıtlar deneme kaydı.

Ek: `217-mevcut-stok-siniflama-salt-okur.sql` (2. sürüm) — mevcut durumu İHLAL / ADAY / NORMAL olarak ayırır (salt okur, `$` yok).
Ek: `219-sifir-disi-bakiye-v1-katkisi-salt-okur.sql` (1. sürüm) — sıfır dışı bakiyeli varyantlar ve eski v1 kayıtlarının bugünkü stoğa katkısı (§9.4).
Uygulama planı: `221-YEREL-UYGULAMA-PLANI.md` (1. sürüm) — yalnız yerel, aşamalı; ilk aşama depo · birim · dönem · stok fişi · bakiye.
Ek: `218-gecis-akibet-hacim-salt-okur.sql` (2. sürüm) — kesim öncesi akıbet listesi ve arşiv hacmi; açık kayıtları DOĞRUDAN sayar (§9.4).

### 2. sürümde işlenen kullanıcı düzeltmeleri (11 Aralık)

| # | Kullanıcı | Nerede |
|---|---|---|
| 1 | Depo ve proses de kimlikle; gerçek depo, üretim adımı, personel ve iş kimliği | 3.1, 3.2 |
| 2 | "Yolda" ile "depoda ayrılmış" kesin ayrı; kabulde yoldaki pay kapanıp aynı işlemde tahsise dönüşür | 3.1, 3.3 (ALG), 4 (kural 6), 7 (adım 3, 11) |
| 3 | Aktarım denklikleri: başlangıç + alınan + aktarım girişi = tüketim + fire + iade + aktarım çıkışı + kalan | 4 |
| 4 | Geri alma toplam bakiyeyle değil; hangi fişin hangi sonraki fişi beslediği izlenir | 5 |
| 5 | Kilit sırası 208'i yanlış aktarıyordu; yeni sıra eski işlemlerle birlikte tasarlanmalı | 6 |
| 6 | 217'de bazı sınıflar kesin hata değil, inceleme adayı | 217 2. sürüm, 9 |
| + | Ekranda tek işlem, arka planda bağlı fişler; proses tamamlanması ≠ malzeme hesabının kapanması | 8 |

### 3. sürümde işlenen kullanıcı KARARLARI (11 Aralık) — öneri değil, kesin

**D — Çoklu depo ilk sürümün kapsamında.** Depolar Tanımlar'dan yönetilen, kimlik esaslı dinamik liste. Başlangıç depoları: Kesimhane
Deposu · Taban Deposu · Mamul Deposu · Ortak Depo (genel malzemeler). Eklenebilir, adı değiştirilebilir, pasife alınabilir; ad değişince
geçmiş ve bakiyeler bozulmaz (bütün bağlar depo kimliğiyle). Hareketi olan depo silinmez; stoku, ayrılmış malzemesi ya da açık işlemi olan
depo, bunlar çözülmeden pasife alınmaz. Her stok, ayırma ve malzeme hareketinde depo belli. Aynı malzeme birden çok depoda olabilir;
toplam, depo bazında ve serbest ayrı gösterilir. Depolar arası transfer ilk sürümde: tek fişte kaynak çıkışı + hedef girişi, tek sunucu
işlemi, toplam değişmez. Rezervasyon gerçek bir deponun içindeki sanal ayırmadır; ayrılmış mal başka depoya taşınırken sipariş / üretim
bağı korunur, kendiliğinden serbest olmaz. Ürün kartında varsayılan depo; işlemde değiştirilebilir. Stok yetmeyince başka depodan
sessizce düşülmez. Ustadaki malzeme depolardan ayrı, personel + iş bazında izlenmeye devam eder. → 3.4, 3.3 (TRF), 4, 6, 7, 8.

**B — Birim dönüşümü ilk sürümün kapsamında.** Birimler ve dönüşümleri Tanımlar'dan, kimlikle; ad değişikliği yeni birim ya da yeni bakiye
oluşturmaz. Her ürünün bir ana stok birimi var; alış, reçete, ustaya verme, tüketim ve iadede izin verilen başka birimler kullanılabilir,
sunucu ana birime çevirir. Fişte girilen miktar / birim, kullanılan katsayı ve ana birim karşılığı birlikte saklanır; katsayı sonra değişse
de geçmiş fiş yeniden hesaplanmaz. Birim fiyat ve tutar işlem birimiyle tutarlı. Genel dönüşümler (1 m = 100 cm, 1 kg = 1.000 g,
1 çift = 2 adet) Tanımlar'da; ürüne özgü olanlar (1 top = 50 m) ürün kartında. İlişkisiz birimler arasında (m–kg) yalnız ürüne özgü,
açıkça tanımlı ilişki varsa dönüşüm. Yuvarlama ve bölünebilirlik ürün bazında; dönüşüm küçük tüketimleri sıfırlamaz; iade ve geri alma
ilk fişin kayıtlı katsayısını kullanır. Üründe hareket başladıktan sonra ana stok birimi sıradan düzenlemeyle değiştirilemez. → 3.5, 4, 7.

**M — Stok / malzeme fişleri ile cari / muhasebe fişleri ayrı.** Ayrı listeler, ayrı kayıtlar, ayrı sunucu yetkileri. Rezervasyon, ustaya
verme, transfer, tüketim ve malzeme iadesi cariye para yazmaz. Üretim tesliminde mamul ve malzeme hareketleri stok tarafında; işçilik bedeli
doğuyorsa ayrı ve bağlı işçilik tahakkuk fişi (F1 ile netleşti: tahakkuk teslimde değil, dönem hakedişi onayında). Alış / satış gibi iki tarafı etkileyen işlemde stok fişi ve mali fiş birbirine bağlı, aynı
kayıt gibi gösterilmez; irsaliye, fatura ve tahakkuk kuralları ayrıca korunur. Üretim personeli yalnız yetkili olduğu stok / üretim
işlemlerini yapar; cari borç / alacak, ücret değiştirme, tahsilat, ödeme yetkisi kendiliğinden verilmez. Mali tutarlar ayrıca
yetkilendirilir; üretim ekranında gerekmeyen alış fiyatı, maliyet, personel ücreti görünmez. Birlikte kesinleşmesi gereken iki fiş sunucuda
tek işlem; muhasebe onayı gerekiyorsa stok işlemiyle birlikte muhasebeye bekleyen talep, onaysız cariye kesin kayıt yok. Geri almada bağlı
fişler denetlenir; stok fişi iptali kesinleşmiş mali fişi yetkisiz ve sessizce iptal etmez, gereken onay ya da engel açıkça gösterilir.
Ayrı stok ve muhasebe ekranları yanında yetkili kişi için iki tarafı birlikte gösteren işlem ayrıntısı. → 3.6, 5, 6, 8.

### 4. sürümde işlenen kullanıcı düzeltmeleri ve kapsam kararı (11 Aralık)

| # | Kullanıcı | Nerede |
|---|---|---|
| M1 | "Stok tarafında para hiç yok" yanlış: stok hareketi tek başına cariye borç / alacak yazmaz; fakat alış bedeli, tüketim maliyeti ve değerleme bağlantıları korunur. Üretim personeli görmeyebilir, muhasebe yetkiyle görür. Fiş ayrımı maliyet izini koparmaz. | 3.6, 3.8 |
| M2 | Muhasebe onayı beklenirken fiziksel stok yanlış gösterilmez. Fiziksel iade / transfer ile geçmiş işlemin iptali ayrı yollar; mali düzeltme bekliyorsa açıkça görünür; bağlı mali kayıt sessizce değişmez. | 3.6 (geri alma), 5 |
| M3 | **Kapsam:** mali bilgiler sunucuda korunur; açılışta yetkisiz tutarları indirmemek **ilk kullanılabilir sürümün** kapsamında. | 3.9 |
| M4 | İrsaliye, fatura ve tahakkukun mevcut kuralları kodlamadan önce çıkarılır; mali fiş bağları bunlarla tamamlanır. | 3.7 |
| F | **Fason belgeleri ve dönem hakedişi:** kullanıcıya belge adı olarak sevk, iade ve iş teslim irsaliyesi; arkada mevcut fiş esası. Fasoncu bazında haftalık / aylık hakediş: yetkili teslim irsaliyelerini seçer, proses ve ücrete göre işçilik hesaplanır, onayla bağlı mali tahakkuk. Kısmi teslim ayrı irsaliye; malzeme verme hakediş sayılmaz; aynı miktar iki kez hakedişe alınamaz (alınan / bekleyen görünür); ücret, para birimi, kesinti / ek bedel yetkiliye görünür; sonraki fiyat değişikliği geçmişi değiştirmez; hakedişli teslimin geri alınması mali düzeltmeyle; hakediş ≠ ödeme, ödeme ayrı kasa / banka belgesiyle. | 3.10 |
| F1 | **Teslim anında cari tahakkuk YOK.** İş teslim irsaliyesi hakediş bekler; cari borç yalnız dönem hakedişi onaylanınca yazılır. | 3.6, 3.10, 8 |
| C | **Kaynak izi ≠ maliyet yöntemi.** Malın hangi alıştan geldiği (kaynak bağı) korunur; maliyet hesabında kullanılan yöntem açık yazılır. | 3.8 |
| S2 | **Önceki karar:** irsaliyeli sevk yapılabilir, fatura sonra düzenlenebilir; birden fazla irsaliye tek faturada birleştirilebilir. | 3.7 |
| M5 | Hedef: üretim personeli TEK işlem yapar; sistem gerekli stok fişlerini ve gerekiyorsa muhasebeye bağlı talebi doğru yetkiyle oluşturur. Teknik kararları Claude gerekçelendirir; kullanıcıya yalnız işi değiştiren açık sorular. | 8, 10 |

---

## 1. Bugünkü yapı (koddan, 485 / canlı paketler)

| Konu | Bugün nasıl | Kaynak |
|---|---|---|
| Fiziksel stok | Tek depo. `stk_stok` = varyant başına Σ `stk_hareket.miktar` (fiş ve satır iptal değil). Konum yok. | `stk_stok` görünümü |
| Birim | Ürün kartında birim bir AD (metin); Tanımlar'daki birim listesi yalnız ad seçeneği (`birimSecenekleri`). Dönüşüm yok; her hareket ürünün tek biriminde. | 015, 090 |
| Proses | Üretim adımları ADLA (`proses_ilerleme`, atama `proses` metni). Kimlik yok. | 080, `uretim_atamalari` |
| Rezervasyon | `stok_rezervasyonlari`: üretim kararında **tam ihtiyaç** (stokla sınırlanmaz), `tuketilen` sayacı teslimde artar. "Rezerve" ekranda FIFO ile hesaplanır. | 078, 020, 210 |
| Alış rezervasyonu | Alış kaleminde `rezervasyonlar` jsonb; yoldaki miktar talebe FIFO ile dağıtılır (hesap). Kabulden sonra da açık kalabilir — tüketim üretimde düşer. | 020 |
| İş verme | Stok hareketi YOK (ara proses istisnası). Elle verilen miktar yalnız atamada (`ek.verilenHammaddeler`). | 080 |
| Tüketim | Proses tesliminde tek ÜRT fişi: çıkış = elle verilen ya da reçete × adet; `-EkMalzeme`; `-İade` (artan); son proseste `-Giriş`; işçilik ayrı. | 079 |
| Ustada kalan | İzlenmiyor; artan önerisi + sonraki teslimde mahsup (H3). | 079, 205 |
| Eksi stok | Sunucuda engel yok; ekranda serbest eksi stokta 0'a kırpılır. | 020 |
| Geri alma | Fiş iptal işareti; 210 izi tersine çevirir (canlıda doğrulandı, 216 / A). | 079, 210 |
| Stok ↔ cari | Cari hareket (`car_hareket`) fişe METİN fiş numarasıyla (`fis_no`) bağlı; teslimde ÜRT stok fişi ile `-İşçilik` cari fişi aynı istemci yazmasından çıkar. Fişler ekranı ikisini aynı listede gösterir. | 079, `car_hareket` |
| Sunucu yetkisi | Giriş yapmış herkes her tabloyu OKUR (açılışta bütün tablolar yüklenir; fiyat, maliyet, ücret dahil). Yazmada sunucu yalnız kasa / banka / çek ve fatura yazmasını ve ana kayıt silmeyi modül yetkisine bağlar (`rls-yazma.sql`, `yetki_var_mi`); stok / cari / üretim tablolarına yazma bilerek kısıtlanmamış ("üretim teslimi cariye işçilik yazar"). Rol şablonları (Üretim, Muhasebe, Üretim + Muhasebe, Panel) ekranda. | rls-kimlik, rls-yazma, 015 |

---

## 2. Korunacak / değişecek / kaldırılacak

**KORUNACAK:** fiş esası (`stk_fis` + `stk_hareket` + fiş defteri); istek kimliğiyle tekrar güvenliği (`uis_istek` kalıbı); fiş iptalinin
tek sunucu işlemi oluşu ve iptal işareti biçimi (satır silinmez, ters yazılmaz); reçete çekirdeği (renk / ölçü kimlikle, "bu renkte
kullanılmaz", grup kapsamı, ara prosesler); işçilik fişleri; mamul girişi; çevrimdışı kilit ve yazma katmanı korumaları.

**DEĞİŞECEK**

| Bugün | Yeni |
|---|---|
| Proses ADI (`proses_ilerleme`, atama `proses`) | `uretim_adim` kimliği; atama adıma kimlikle bağlı |
| Tek depo, konumsuz hareket | Tanımlar'dan yönetilen depolar (`stk_depo` kimliği); hareketin konumu depo (depo kimliği) ya da usta (personel + atama kimliği); depolar arası transfer fişi |
| Stok ve cari aynı fiş listesinde, metin fiş no ile bağlı; okuma herkese açık | Stok fişi ile mali fiş ayrı kayıt, kimlikle bağlı, ayrı yetki; mali tutarlar okuma yetkisiyle (3.6) |
| Ürün birimi = metin ad, dönüşüm yok | `birim` kimliği; ürünün ana stok birimi kimlikle; genel + ürüne özgü dönüşümler; fiş satırında işlem birimi + katsayı + ana birim miktarı |
| Teslimde reçeteyle çıkış | İş vermede **UST** (depo → usta), teslimde **TÜK** (usta → tüketim, fire ayrı satır) |
| `verilenHammaddeler` / `-EkMalzeme` / `-İade` | UST satırları / ek UST / **İAD** (yalnız fiilen gelen, açık onayla) |
| `stok_rezervasyonlari` (tam ihtiyaç + sayaç) | `uretim_ihtiyac` (sabit talep satırı) + **tahsis** (depodaki, fiziksel karşılığı olan ayırma) |
| Alış kalemi `rezervasyonlar` jsonb | **yolda bağı** (ayrı defter; stok değil) — kabulde aynı işlemde tahsise döner |
| 020 FIFO "rezerve" hesabı, "beklenen serbest" | kayıtlı bakiyeler ve bölüm 8'deki açık durum adları |

**KALDIRILACAK:** 210 (`rez_sunucu_hesap`, `rez_tuketim_iz`, `rez_sunucu_fis`, `rez_fis_iptal_tetik`); 020 teslim / geri alma rezervasyon
hesapları; KR160–KR163 bağlamı; H3 artan mahsubu; eksi stok olasılığı ve ekrandaki kırpma.

---

## 3. Model

### 3.1 Kimlikler ve miktar türleri

Her miktar bir **varyant** (ürün + renk kimliği + ölçü kimliği; ürünün stok birimi) ve aşağıdaki kimliklerle tutulur. Ad hiçbir eşleşmede
kullanılmaz; iki aynı adlı depo / proses karışmaz.

| Kimlik | Nedir |
|---|---|
| `depo_id` | gerçek depo (`stk_depo`); Tanımlar'dan yönetilir, ad yalnız gösterim (3.4) |
| `birim_id` | birim (`birim`); ürünün ana stok birimi ve işlem birimleri kimlikle (3.5) |
| `uretim_id`, `adim_id` | üretim ve onun proses adımı (`uretim_adim`: sıra, proses tanım kimliği, ara proses tanım kimliği) |
| `atama_id`, `personel_id` | iş (adımın bir ustaya verilen parçası) ve usta |
| `siparis_id`, `kalem_id` | satış siparişi ve kalemi |
| `ihtiyac_id` | `uretim_ihtiyac` satırı = (üretim, adım, sipariş kalemi, varyant); tahsis ve yolda bağı bunun üzerinden kurulur |
| `alis_kalem_id` | alış siparişi kalemi |

| Ad (ekranda) | Ne | Defter | Fiziksel |
|---|---|---|---|
| **Depoda** | depo_id'deki mal (her depo ayrı; toplam = Σ depolar) | fiziksel hareket, konum = depo | evet |
| ↳ **Bu işe ayrıldı** | AYNI depodaki malın bir ihtiyaç satırına ayrılmış kısmı | tahsis (ihtiyaç, depo) | hayır (o depodakinin etiketi) |
| ↳ **Depoda serbest** | Depoda(depo) − ayrılmış(depo) (≥ 0); toplam serbest = Σ depolar | hesap | — |
| **Ustada** | (personel, atama) elindeki mal | fiziksel hareket, konum = usta | evet |
| **Tüketildi / Fire** | üretimde kullanılan / kaybolan | TÜK satırı | çıkmış |
| **Yolda — bu işe bağlı** | alış kaleminde, bir ihtiyaç satırına bağlı, henüz kabul edilmemiş | yolda bağı | **hayır — stok değil** |
| **Yolda — serbest** | alış kaleminde bağsız, kabul edilmemiş | alış kalemi | hayır |
| **İhtiyaç** | başlatmada reçeteden yazılan sabit satır | `uretim_ihtiyac` | hayır |
| **Eksik — satın alınmalı** | ihtiyacın karşılanmamış kısmı (4, kural 7) | hesap | hayır |

Bütün miktarlar ürünün **ana stok biriminde** tutulur (3.5). Aynı mal iki yerde sayılmaz: Ustada olan depodan çıkmıştır; ayrılmış, depodakinin etiketidir; yolda bağı stok değildir ve kabul anında
tahsise **dönüşür** (ikisi birlikte açık kalmaz).

### 3.2 Tablolar (öneri; adlar taslak)

- `stk_depo` (YENİ, Tanımlar) — kimlik, ad, açıklama, `aktif`, sıra. Ayrıntı 3.4.
- `birim` (Tanımlar; bugünkü ad listesi kimlikli tabloya) — kimlik, ad, kısa ad, aktif. `birim_donusum` (genel) — `birim_a`, `birim_b`,
  `katsayi` (1 a = katsayı × b). `urun_birim` (ürün kartı) — `urun_id`, `birim_id`, `ana_katsayi` (1 birim = katsayı × ana birim), `kaynak`
  (genel kuraldan / ürüne özgü), kullanım alanları (alış, reçete, UST, TÜK, İAD, satış), aktif. Ürüne: `ana_birim_id`, `varsayilan_depo_id`,
  `ondalik` (ana birimde izinli ondalık), `adim` (bölünebilirlik; ör. 0.5 çift). Ayrıntı 3.5.
- `urun_koli` (YENİ, ürün kartı; bedenli ürün için) — kimlik, `urun_id`, ad, aktif; `urun_koli_dagilim` — `koli_id`, `beden_id`, `adet`.
  Toplam dağılımdan türetilir. Belge satırı kullanılan `koli_id`'yi ve dağılımın KOPYASINI (alt satırlar) saklar. Ayrıntı 3.5a.
  `urun_koli.tur` = *tek beden* (iç miktar; beden satırda seçilir) ya da *karışık* (sabit dağılım) — 3.5b.
- Tartım bilgileri (YENİ, 3.5b): ürüne `net_agirlik_g` (ana birim başına, varsayılan) ve `tartim_sapma_yuzde`; varyant kimliğine bağlı aynı
  iki alanın varyanta özgü değeri (boşsa ürününki). `urun_birim` / `urun_koli` satırına `dara_g` (bir ambalajın boş ağırlığı: koli,
  göbek + ambalaj). `stk_tartim` — kabul satırının tartım kayıtları (her tartım ayrı satır; değerler ve kullanılan katsayıların kopyası).
- Mamul ambalajı ve çeki listesi (YENİ, 3.11): `mamul_kutu` (model kartı: ad, en / boy / yükseklik cm, boş kutu g, kutudaki çift,
  varsayılan, aktif); `urun_koli`'ye ölçüler, boş dış koli g, ek ambalaj g, iç kutu kimliği / kutu sayısı ve *serbest* türü eklenir;
  `ceki_liste` (sevk belgesine bağlı başlık, durum, sürüm), `ceki_koli` (fiziksel koli: numara, tanım kimliği + bütün ölçü / ağırlık
  değerlerinin KOPYASI, tahmini / ölçülen brüt), `ceki_koli_satir` (varyant, çift). Stok hareketi yazmazlar.
- `urun_koli_ambalaj` (YENİ, S10) — koli tanımına bağlı takip edilen ambalaj: `koli_id`, stok kartı (varyant) kimliği, koli başına miktar
  + birim (3.5), kaynak depo. Fiziksel koliye (`ceki_koli` / koli kaydı) `durum` (taslak / hazırlandı / sevk edildi / söküldü) ve
  ilk ambalaj tüketim fişi bağı (koli başına tek) eklenir; sonradan eklenen ilave ambalaj ayrı ek tüketim satırlarıyla koliye bağlanır.
- `uretim_adim` (YENİ) — üretimin proses adımları kimlikle (sıra, proses tanım kimliği, ara proses tanım kimliği). `uretim_atamalari.adim_id`.
- `uretim_ihtiyac` (YENİ) — sabit ihtiyaç satırı: `uretim_id`, `adim_id`, `kalem_id`, `varyant_id`, `birim`, `miktar`, `recete_satir_id`.
- `stk_fis` (var) — yeni tür kodları (3.3); `islem_grubu` (bir kullanıcı işleminin bütün fişleri, = istek kimliği), `uretim_id`, `adim_id`,
  `atama_id`, `personel_id`, `depo_id`.
- `stk_hareket` (var, FİZİKSEL defter) — `konum` (`depo` | `usta`), `depo_id`, `personel_id`, `atama_id`, `satir_turu` (`tuketim` | `fire`);
  birim: `girilen_miktar`, `girilen_birim_id`, `katsayi` (kullanılan), `miktar` (= ana birim, bakiyeyi yalnız bu değiştirir). Tutar
  sütunu stok satırında yok; değer, satır kimliğine bağlı maliyet kaydında (3.8) ve bağlı mali fiş satırında (3.6) — görme izniyle.
- `stk_tahsis` (YENİ, SANAL defter) — `fis_id`, `ihtiyac_id`, `varyant_id`, `depo_id` (ZORUNLU: ayırma hep bir deponun içinde), `miktar` (±), `iptal`.
- `stk_yolda_bag` (YENİ, SANAL defter) — `fis_id`, `alis_kalem_id`, `ihtiyac_id`, `varyant_id`, `miktar` (±), `iptal`.
- `stk_kaynak_bag` (YENİ) — her **azaltan** satırın hangi **artıran** satırdan beslendiği: `cikis_satir`, `giris_satir`, `defter`
  (fiziksel / tahsis / yolda), `miktar`. Geri almanın dayanağı (bölüm 5).
- `stk_bakiye` (YENİ, türetilmiş + kilit noktası) — (varyant, depo) · (varyant, personel, atama) · (varyant, ihtiyaç, depo: tahsis) ·
  (varyant, ihtiyaç, alış kalemi: yolda) başına anlık bakiye; aynı işlemde güncellenir, eksiye düşerse işlem geri alınır; doğruluğu
  defterden denetlenir (Σ satır = bakiye).

### 3.3 Fiş türleri ve etkileri

| Kod | Fiş | Fiziksel | Tahsis | Yolda bağı | Ön koşul (sunucuda, aynı işlemde) |
|---|---|---|---|---|---|
| **AYR** | Rezervasyona aktarım | — | + (ihtiyaç, depo) | — | O DEPONUN serbesti ≥ miktar |
| **ÇÖZ** | Serbest bırakma | — | − (ihtiyaç) | — | ihtiyaç tahsisi ≥ miktar |
| **DEV** | Ayırma devri (yalnız onaylı) | — | − A, + B | — | A tahsisi ≥ miktar; yetki + neden |
| **YOL** | Alışa bağlama / bağ çözme | — | — | ± (ihtiyaç, alış kalemi) | Σ bağ ≤ kalemin kabul edilmemiş miktarı |
| **ALG** | Mal kabul | kabul deposu + | + (bağlı pay, kabul deposunda) | − (aynı pay) | bağlı pay = min(kabul, kalemin açık bağı) — dönüşüm aynı fişte |
| **TRF** | Depolar arası transfer | depo A −, depo B + | satır kaynağı bir ihtiyaçsa: (ihtiyaç, A) −, (ihtiyaç, B) + | — | satır kaynağı "serbest" ise A serbesti ≥ miktar; "ihtiyaç X" ise (X, A) tahsisi ≥ miktar; A ≠ B, ikisi de aktif |
| **UST** | Ustaya teslim | seçilen depo −, usta(atama) + | − (ihtiyaç, AYNI depo; en çok o tahsis kadar) | — | seçilen depoda ≥ miktar; fazla kısım ayrı satır, kaynak: o deponun serbesti ya da onaylı DEV; başka depodan kendiliğinden düşülmez |
| **TÜK** | Tüketim (+ fire satırları) | usta(atama) − | — | — | ustada(atama) ≥ miktar |
| **İAD** | Ustadan iade | usta − , hedef depo + | + (ihtiyaç, hedef depo) yalnız hedef = aynı ihtiyaçsa | — | ustada ≥ miktar; yalnız fiilen gelen; hedef depo aktif |
| **AKT** | Usta / iş arası aktarım | usta(A) −, usta(B) + | — | — | ustada(A) ≥ miktar |
| **AMB** | Ambalaj tüketimi (koli hazırlama kesinleşince; S10) | kaynak depo − (karton, takip edilen ek ambalaj) | — | — | o deponun serbesti ≥ miktar; satır bir fiziksel koliye bağlı; tür *ilk* (hazırlama) ya da *ilave*; aynı koli için iptal edilmemiş ikinci *ilk* AMB yok (sunucu tekilliği); *ilave* AMB yalnız kullanıcının açık ilave işlemiyle, malzeme + miktar + neden |
| **AMİ** | Ambalaj iadesi (koli sökülünce, yalnız kullanılabilir olan) | seçilen depo + | — | — | kaynak bağı o kolinin AMB satırına; Σ iade ≤ tüketilen; depo aktif |
| (var) | Satış çıkışı, mamul girişi, açılış, sayım | seçilen depo ± | — | — | çıkışta o deponun serbesti ≥ miktar (siparişe ayrılmış satış ayrıca tahsisten) |

Her satır bir depoya (ya da usta + işe) yazılır; depo alanı boş fiziksel ya da tahsis satırı olmaz. Her azaltan satır `stk_kaynak_bag` ile beslendiği artıran satırlara bağlanır (aynı defter + aynı konum / anahtar; sıra: en eski açık giriş).
Her kullanıcı işlemi (bölüm 8) tek sunucu işlemi: grubun bütün fişleri birlikte yazılır ya da hiçbiri yazılmaz; aynı istek kimliğiyle tekrar
gönderim ilk sonucu döner, ikinci fiş yazılmaz.

### 3.4 Depolar (karar D)

| Konu | Kural |
|---|---|
| Kimlik | Bütün bağlar `depo_id`. Ad yalnız gösterim; ad değişince hiçbir satır, bakiye ya da fiş değişmez (fiş ekranı güncel adı gösterir). |
| Ad tekilliği | Aktif depolar arasında ad tekil (büyük / küçük harf ve baş / son boşluk duyarsız) — iki aynı adlı depo seçicide karışmasın. |
| Ekleme | Tanımlar > Depolar. Yeni depo aktif başlar, bakiyesi yok. |
| Silme | Depoya ait tek bir hareket, tahsis, yolda hedefi, ürün varsayılanı ya da fiş başlığı varsa sunucu reddeder. Hareketsiz depo silinebilir (Çöp Kutusu kalıbıyla). |
| Pasife alma | Sunucu aynı işlemde denetler; biri bile varsa ret ve liste: fiziksel bakiye ≠ 0 (her varyant), tahsis ≠ 0, bu depoya kabul edilecek açık alış kalemi, bu depoyu kullanan açık (yazılmamış) işlem / taslak, bu depoyu varsayılan gösteren ürün kartı (önce başka depoya alınır; 10.2). Çözüm kullanıcının: TRF, ÇÖZ, alış kaleminin hedef deposunu değiştirme, ürün kartı. Pasif depoya yeni satır yazılmaz; geçmiş görünür; yeniden aktif edilebilir. |
| Her harekette depo | Fiziksel depo satırı, tahsis ve kabul deposu ZORUNLU; sunucu boş ya da pasif depoyu reddeder. |
| Varsayılan | Ürün kartında `varsayilan_depo_id`; her işlemde öneri olarak gelir, satırda değiştirilebilir. Mamul girişi için mamul kartının varsayılanı (ör. Mamul Deposu). |
| Yetmezlik | Seçilen depoda yetmezse işlem reddedilir; ileti başka depolardaki serbest ve ayrılmış miktarları GÖSTERİR ("Ortak Depo'da 5 serbest — transfer edin ya da depoyu değiştirin"), kendiliğinden düşmez, bölmez. |
| Transfer | TRF fişi (3.3): tek fiş, tek sunucu işlemi; her satırın kaynağı açık: "serbest" ya da "ihtiyaç X'in ayrılmışı". Ayrılmış mal taşınınca tahsis aynı ihtiyaçla hedef depoya geçer; serbeste dönmesi ancak ayrı ÇÖZ fişiyle. Toplam fiziksel ve toplam tahsis değişmez. |
| Görünüm | Her varyant için: toplam · depo depo (fiziksel / ayrılmış / serbest) · ustada · yolda. |
| Ustadaki malzeme | Depo DEĞİL: (personel, atama) konumu. UST'nin kaynak deposu ve İAD'in hedef deposu satırda kayıtlı; İAD hedefinin varsayılanı UST'nin kaynak deposu. |
| Yolda | Alış kaleminde hedef depo (varsayılan ürün kartından); kabulde değiştirilebilir. Yolda bağı depoda sayılmaz; ALG'de kabul deposunda tahsise döner. |
| Sayım / açılış | Depo bazında. |

### 3.5 Birimler ve dönüşüm (karar B)

| Konu | Kural |
|---|---|
| Kimlik | `birim.id`; ürün, reçete satırı, alış kalemi, fiş satırı birime kimlikle bağlı. Ad değişikliği yeni birim ya da yeni bakiye açmaz. Bakiye yalnız (varyant) üzerinden — birim bakiyenin anahtarı DEĞİL; her bakiye ürünün ana biriminde. |
| Ana stok birimi | Her ürünün tek `ana_birim_id`'si. Ürünün ilk hareketinden (fiş satırı, tahsis, yolda bağı, ihtiyaç satırı) sonra sıradan kart düzenlemesi değiştiremez; sunucu reddeder. Değiştirme yolu ilk sürümde yok (açık soru 7). |
| İzinli birimler | `urun_birim` satırları: her biri ana birime DOĞRUDAN katsayı taşır. Kaynağı genel kural (Tanımlar: 1 m = 100 cm, 1 kg = 1.000 g, 1 çift = 2 adet) ya da ürüne özgü (kart: 1 top = 50 m, 1 koli = 6 çift). Ürüne özgü olan yalnız o üründe geçerli. |
| İlişkisiz birimler | Genel kural yalnız açıkça tanımlı çift için. m–kg gibi ilişki ancak ürün kartında açıkça tanımlıysa. Zincir çıkarımı yok: sunucu yalnız ürünün `urun_birim` satırındaki katsayıyı kullanır. |
| Çevirme | Sunucuda: ana miktar = girilen × katsayı. İstemcinin gönderdiği ana miktar kullanılmaz, yalnız karşılaştırılır (farklıysa ret, bayat katsayı). |
| Saklama | Fiş satırında girilen miktar + girilen birim + kullanılan katsayı + ana miktar birlikte. Katsayı sonra değişirse geçmiş satırlar yeniden hesaplanmaz. İhtiyaç satırı da reçetedeki birimi + katsayıyı saklar. |
| Fiyat | Mali fiş satırında (3.6), bağlı stok satırının işlem birimiyle: birim fiyat girilen birim başına; tutar = girilen miktar × birim fiyat. Maliyet için ana birim fiyatı = tutar / ana miktar (türetilir, mali tarafta saklanır; stok tarafı görmez). |
| Yuvarlama / bölünebilirlik | Ürün bazında: ana birimde `ondalik` ve `adim`. Ana miktar bunlara tam oturmuyorsa sunucu REDDEDER ve en yakın iki geçerli değeri gösterir; sessiz yuvarlama yok. Girilen > 0 iken ana miktar 0 olamaz. Ana birim küçük tüketimi taşıyacak incelikte seçilir (ör. yapıştırıcı kg + 3 ondalık = 1 g). |
| Kayıtlı katsayı ile iade / geri alma | Geri alma iptal işaretidir, yeniden hesap yok. Kaynağı belli bir girişe dönen iade (alıştan tedarikçiye iade, ustadan iade) o kaynak satırın birimiyle girilirse KAYITLI katsayıyı kullanır (kaynak bağıyla bulunur); mal kabulü de alış kaleminin kayıtlı katsayısıyla yolda bağını kapatır. |
| Fiş türlerine göre | Alış / ALG: alış kaleminin birimi. Reçete: reçete satırının birimi (ihtiyaç ana birime çevrilip saklanır). UST / TÜK / İAD / AKT / TRF / satış: ürünün izinli birimlerinden biri (kullanım alanı izinliyse). |

### 3.5a Satışta birim seçimi ve bedenli koli (kullanıcı kararı S5 = b)

**Kullanıcı kararı:**
- Satışta farklı birim seçilebilir. Ürünün ana stok birimi varsayılan gelir; yalnız o ürün için tanımlı dönüşümler seçilebilir.
- Satış miktarı ve birim fiyat seçilen birime göre girilir; stok ana birime çevrilerek düşer.
- Belgede girilen miktar, birim, dönüşüm katsayısı ve ana birim karşılığı saklanır.
- İade, ilk satışın kayıtlı katsayısını kullanır.
- Koli içindeki miktar ürüne göre tanımlanır. Bedenli üründe "1 koli = 12 çift" tek başına yetmez; hangi bedenden kaç çift olduğu da
  belirtilir. Koli adedi ile beden dağılımı uyuşmazsa işlem kaydedilmez.

**Bugün (koddan, karşılaştırma için).** Tanımlar'da genel `asortiler` listesi var: her asorti `oranlar` = [{beden, oran}] ve bir
barkod kodu taşır. Sipariş / fiş formunda asorti seçilince bedenlere dağılım doldurulur; asortide olup üründe olmayan beden sessizce
atlanmaz, "bu üründe yok" diye bildirilir (`077-barkod`, `325-siparis`). Asorti ürüne özgü değildir ve birim değildir; fişe yalnız
bedenlere dağılmış çift miktarları yazılır, "kaç koli" bilgisi satırda saklanmaz. Ayrıca `092-koliler` fiziksel paket kaydıdır
(K- kodlu, içindeki çiftlerle) — bu bir birim değildir, aşağıdaki koli biriminden ayrı kalır.

**Yeni model:**

| Konu | Kural |
|---|---|
| Ürünün satış birimleri | `urun_birim` satırları (3.5) "satış" kullanım alanıyla işaretlenir. Satış ekranının birim seçicisinde ana birim (varsayılan) + yalnız bu ürünün satışa izinli birimleri görünür. Tanımlı olmayan birim seçilemez; sunucu da reddeder. |
| Bedensiz ürün | Doğrudan katsayı yeter (ör. 1 düzine = 12 adet, 1 top = 50 m). |
| Bedenli ürün: koli tanımı | Ürüne özgü `urun_koli` kaydı: kimlik, ad (ör. "Koli A"), beden dağılımı [{beden kimliği, adet}], toplam (= katsayı, dağılımdan türetilir, elle girilmez). Dağılımdaki her beden o ürünün aktif bedeni olmalı; değilse kayıt reddedilir. Bir üründe birden çok koli tanımı olabilir (ör. "Koli A 36–41", "Koli B 39–44"). Renk koli tanımında değil satırda seçilir: aynı dağılım ürünün her rengine uygulanır. |
| Tanımlar asortisiyle ilişki | Tanımlar asortisi koli tanımını doldurmak için **şablon** olarak seçilebilir; kopyalanır, bağ tutulmaz. Sonradan asorti değişirse ürünün koli tanımı ve geçmiş belgeler değişmez. |
| Belge satırı | Girilen miktar (2), birim (koli · "Koli A"), katsayı (12), ana miktar (24) + **dağılım alt satırları**: her beden için varyant kimliği (ürün × renk × beden) ve ana birimde miktar (koli adedi × dağılımdaki adet). Stok bu alt satırlardan, varyant bazında düşer. |
| Uyuşma denetimi (sunucu) | Sunucu dağılımı satırın koli tanımından kendisi hesaplar ve istemcinin gönderdiği alt satırlarla karşılaştırır. (a) Alt satırların toplamı ≠ koli adedi × katsayı, (b) herhangi bir bedenin miktarı ≠ koli adedi × dağılım adedi, (c) dağılımda olmayan beden, (d) koli adedi tam sayı değil → **işlem kaydedilmez**, fark bedenle birlikte gösterilir. Sessiz düzeltme yok. |
| Stok yetmezliği | Her beden ayrı denetlenir (bugünkü eksi stok kuralı). Bir beden yetmezse bütün satır kaydedilmez; hangi bedenin kaç eksik olduğu gösterilir. Kısmi koli düşümü yok. |
| Fiyat | Birim fiyat seçilen birim başına (koli fiyatı); tutar = koli adedi × koli fiyatı. Mali tarafta ana birim fiyatı = tutar / ana miktar (3.5 "Fiyat"); bedenler arasında eşit dağılır (koli fiyatı beden ayırmaz). Ücret / fiyat görme izinleri 3.9'daki gibi. |
| Koli tanımı değişirse | Yalnız gelecekteki belgeleri etkiler. Belgede dağılım ve katsayı kopyalanmış olarak durur; geçmiş yeniden hesaplanmaz (karar B). Kullanılmış koli tanımı silinmez, pasif yapılır. |
| İade | İlk satış satırına kaynak bağıyla bağlanır; kayıtlı katsayı ve **kayıtlı dağılım** kullanılır, ürün kartının güncel tanımı değil. İade iki biçimde girilebilir: (1) koli olarak — tam koli, kayıtlı dağılımla; (2) ana birimde beden beden — her beden için iade ≤ o satırda o bedenden satılan − önceden iade edilen. İki biçim aynı sınırı paylaşır; fazla iade reddedilir. |
| Sipariş → sevk → fatura | Satış siparişi kalemi de aynı birim ve koli tanımıyla girilebilir. Sevk ve fatura, sipariş kaleminin kayıtlı katsayısını ve dağılımını taşır; aradaki belgeler yeniden hesaplamaz. Kısmi sevk koli olarak ya da beden beden yapılabilir; aynı miktar iki kez sevk / faturalanamaz (S2 kuralı). |
| Barkod | Bugünkü asorti barkodu okutulduğunda ürünün koli tanımı bu asortiden kopyalanmışsa o tanım önerilir; eşleşme yoksa okutma koli olarak değil, bugünkü gibi beden dağılımıyla satıra yüklenir ve kullanıcıya bildirilir. |

**Örnek.** Ürün Z, ana birim çift. "Koli A" dağılımı: 38 → 2, 39 → 3, 40 → 3, 41 → 2, 42 → 2 (toplam 12).
Satış: 2 koli "Koli A", renk Siyah, koli fiyatı 1.800.

| Alt satır (Z · Siyah) | Ana miktar |
|---|---|
| 38 | 4 |
| 39 | 6 |
| 40 | 6 |
| 41 | 4 |
| 42 | 4 |
| **Toplam** | **24 = 2 × 12** |

- Tutar 3.600; ana birim fiyatı 150 / çift (mali tarafta).
- 40 numarada stok 5 ise satır kaydedilmez: "40: gereken 6, eldeki 5".
- İstemci 40 için 5 gönderirse (toplam 23) sunucu reddeder: "dağılım uyuşmuyor, 40: beklenen 6, gelen 5".
- Sonra ürün kartında "Koli A"nın 40'ı 4 yapılırsa bu satış değişmez; iadede 1 koli girilirse kayıtlı dağılım kullanılır
  (38 → 2, 39 → 3, 40 → 3, 41 → 2, 42 → 2).
- Müşteri yalnız 2 çift 40 iade ederse: ana birimde, 40 için sınır 6 − 0 = 6; kabul.

### 3.5b Stok kartında ağırlık ve mal kabulünde tartım (kullanıcı talebi T)

**Kullanıcı talebi (özet):**
- Ürün / varyant kartında tanımlanabilsin: ana stok birimi; ambalaj türü ve iç miktarı (1 koli = 25 çift); birim net ağırlık
  (ND06 · Kırmızı · 37 → 1 çift = 200 g); boş ambalaj ağırlığı / dara (1 koli = 500 g); tartım için kabul edilen sapma sınırı.
- Mal kabulünde sistem beklenen miktarı, net ağırlığı, toplam darayı ve beklenen brüt ağırlığı hesaplasın. Gerçek tartım girilince
  tahmini miktar = (brüt − toplam dara) ÷ birim net ağırlık.
- Fark açıkça gösterilsin; sistem sessizce yuvarlamasın, stok miktarını kendiliğinden değiştirmesin. Stok, kullanıcının doğruladığı
  kabul miktarıyla yazılsın. Miktarın sayımla mı, ambalaj hesabıyla mı, tartımdan mı belirlendiği belgede saklansın.
- Top astar: ilişki ürüne özgü (50 m net 10 kg → 1 m = 200 g); brüt tartımdan önce göbek + ambalaj darası düşülür. Bütün astarlara
  uygulanmaz.
- Ağırlık değerleri değişince eski belgeler yeniden hesaplanmaz; kullanılan katsayı ve dara belgede saklanır.
- Karışık bedenli kolide tek ağırlıkla beden dağılımı bulunamaz; bedenler ayrıca belirtilir.
- Tartım güçlü bir kontroldür, kesin adet garantisi değildir. Tanımlı sapmayı aşan kabulde yeniden tartım ya da sayım için uyarı.

**Bugün (koddan).** Ürün ya da varyant kartında ağırlık, dara veya tartım alanı YOK; mal kabulünde de tartım yok. Ambalaj yalnız
birim adı olarak var, katsayısız (3.5 öncesi durum, bölüm 1). Bu bölüm tamamen yeni.

**Temel ayrım — ağırlık bir *özellik*, stok birimi değil.**
- Tartım bilgisi stok miktarını hiçbir zaman kendisi belirlemez; yalnız beklenen / tahmini miktarı hesaplar ve karşılaştırır.
- Ürün gerçekten kiloyla alınıp stokta kiloyla izleniyorsa bu bir birim dönüşümüdür (3.5, `urun_birim`: ör. 1 kg = 5 m) ve stoğu
  değiştirir. Tartım özelliği bundan ayrıdır; ikisi aynı üründe birlikte olabilir ve birbirini değiştirmez.
- Ağırlık bilgisi mali değildir; depo personeli görür (3.9 kapsamında değil).

**Kart alanları:**

| Alan | Nerede | Kural |
|---|---|---|
| Ana stok birimi | Ürün | 3.5 (çift, adet, metre …). |
| Ambalaj ve iç miktar | Bedensiz: `urun_birim` (1 top = 50 m). Bedenli: `urun_koli` (3.5a) | Bedenli üründe iki tür koli: **tek beden** (iç miktar 25; beden kabul / satış satırında seçilir — "10 koli · ND06 · Kırmızı · 37") ve **karışık** (sabit beden dağılımı, 3.5a). |
| Birim net ağırlık | Ürün (varsayılan) + varyant (varsa üstüne yazar) | Ana birim başına gram. Çözüm sırası: varyant → ürün → yok. Yoksa tartım hesabı yapılamaz; kabul sayım ya da ambalaj hesabıyla yapılır. Ürüne özgüdür: bir astarın 200 g/m'si başka astara uygulanmaz. |
| Dara | Ambalaj satırında (`urun_birim` / `urun_koli`) | Bir boş ambalajın ağırlığı: koli 500 g; top için göbek + ambalaj. Ana birimde tartılan (ambalajsız) mal için dara 0. |
| Sapma sınırı | Ürün (varsayılan) + varyant | Net ağırlığa göre yüzde (ör. %1). Tanımsızsa tartım yine yapılır, fark gösterilir, ama "sınır aşıldı" uyarısı üretilemez — bu durum ekranda ayrıca yazılır. |

**Mal kabulünde akış (siparişli ve siparişsiz kabulde aynı; 3.7):**
1. Kullanıcı ambalaj ve adet seçer: "10 koli · ND06 · Kırmızı · 37". Sistem ekranda ve sunucuda hesaplar: beklenen miktar, beklenen net
   ağırlık, toplam dara, beklenen brüt.
2. Kullanıcı gerçek brüt tartımı girer (kg). Sistem tahmini miktarı, farkı (miktar ve yüzde) ve sınır durumunu gösterir.
   **Tahmini miktar yuvarlanmaz** (ör. 246,5 çift olarak görünür).
3. Kullanıcı **kabul miktarını** doğrular ya da girer ve miktarın kaynağını seçer:
   - *Ambalaj hesabı* — kabul = beklenen (10 × 25 = 250);
   - *Tartım* — kabul miktarını tartım sonucuna göre kullanıcı girer (ör. 247). Sistem tahmini değeri kendiliğinden kabul miktarına
     yazmaz, ana birimin hassasiyetine (3.5) oturmayan değer kabul edilmez;
   - *Sayım* — tek tek sayılan miktar.
4. Sapma sınırı aşılırsa (kullanıcı kararı S9 = c) normal kullanıcı kabul satırını **kesinleştiremez**. Üç yol var:
   - **Yeniden tartım.** Yeni bir tartım satırı açılır, öncekiler silinmez. Son tartım sınır içindeyse normal kullanıcı kesinleştirir;
     belgede önceki aşan tartımlar görünür ("yeniden tartıldı").
   - **Sayımla doğrulama.** Kaynağı "sayım" yapmak tek başına engeli KALDIRMAZ: gerçekten sayılan miktar ayrı bir alana girilir
     (zorunlu, > 0, ana birimin hassasiyetine oturmalı), sayan kullanıcı ve zaman kaydedilir. Kabul miktarı = sayılan miktar; ikisi
     farklı olamaz. Bundan sonra normal kullanıcı kesinleştirir.
   - **Sapma onayı.** Sapma sürüyorsa "tartım sapmasını onaylama" izni olan kişi **gerekçe girerek** kesinleştirir; kendi hazırladığı
     kabulü de onaylayabilir. Onaylayan önerilen kabul miktarını aynen ya da düzelterek onaylar; ikisi de saklanır. Onaylayan reddederse
     satır "reddedildi" kalır, stok hareketi olmaz; yeniden tartım / sayım ya da yeni kabul satırı açılabilir.
5. **Kesinleşmeden stok hareketi yok.** Sapma onayı ya da sayım doğrulaması tamamlanmadan bekleyen satır için ALG fişi yazılmaz: mal
   depoda fiziksel olarak dursa da stokta görünmez, ayrılamaz, ustaya verilemez; alış siparişindeki yolda bağı açık kalır. Satır
   "Kabul bekliyor · tartım sapması" listesinde (izinli kişiye bildirimle) görünür.
6. Stok fişi (ALG) yalnız **kesin kabul miktarıyla** yazılır. Tartım, ambalaj ve fark bilgisi stok bakiyesine girmez.
7. **Sapmalı kabul işareti kalıcıdır.** Onayla kesinleşen satır onaydan sonra da "sapmalı · onaylı" işaretini taşır; kabul listesinde
   süzülebilir. Sayımla doğrulanan satır "tartım sapması · sayımla doğrulandı" olarak görünür.

Sapma sınırı tanımlı değilse "aşıldı" durumu oluşmaz, bu kapı da çalışmaz; ekranda "sapma sınırı tanımsız" yazar (kart alanları tablosu).

**Belgede saklananlar (kabul satırı + `stk_tartim`):**
- Miktar kaynağı: sayım / ambalaj hesabı / tartım.
- Beklenen miktar; önerilen kabul miktarı; **kesin kabul miktarı**; sapma (miktar ve yüzde) ve sınır aşıldı mı.
- Sayımla doğrulandıysa: sayılan miktar, sayan kullanıcı kimliği, zaman.
- Onayla kesinleştiyse: onaylayan kullanıcı kimliği, zaman, gerekçe; reddedildiyse reddeden, zaman, gerekçe.
- Kalıcı işaret: sapmalı · onaylı / sayımla doğrulandı / yeniden tartıldı.
- Ambalaj kimliği ve adedi, iç miktar (ya da dağılım kopyası), birim net ağırlık (hangi kaynaktan: varyant / ürün), dara, sapma sınırı
  — hepsi o anki değerlerin KOPYASI.
- Her tartım: brüt, toplam dara, tahmini miktar (yuvarlanmamış), fark, sınır aşıldı mı, tartan kullanıcı kimliği, zaman; hangi tartımın
  kabul kararında kullanıldığı.
- Sunucu beklenen ve tahmini değerleri belgedeki kopyalardan kendisi hesaplar, istemcinin gönderdiğiyle karşılaştırır (farklıysa ret:
  bayat kart). Karttaki değer sonradan değişirse eski belge yeniden hesaplanmaz.

**Örnek 1 — tek beden koli** (ND06 · Kırmızı · 37; 1 koli = 25 çift; 200 g / çift; koli darası 500 g; sapma sınırı %1):

| Hesap | Sonuç |
|---|---|
| Beklenen miktar | 10 × 25 = 250 çift |
| Malzemenin net ağırlığı | 250 × 0,200 = 50 kg |
| 10 kolinin toplam darası | 10 × 0,500 = 5 kg |
| Beklenen brüt | 55 kg |
| Tartım (brüt) | 54,3 kg |
| Tahmini miktar | (54,3 − 5) ÷ 0,200 = **246,5 çift** (yuvarlanmaz) |
| Fark | −3,5 çift · net ağırlıkta −0,7 kg = −%1,4 → **sınır aşıldı**, yeniden tartım / sayım uyarısı |

Sınır aşıldığı için normal kullanıcı bu haliyle kesinleştiremez. Üç olası sonuç:
- **Sayım:** kullanıcı sayar, "sayılan miktar" alanına 247 girer → kesin kabul 247, "tartım sapması · sayımla doğrulandı". Stok +247;
  alış siparişinde 3 çift açık kalır (3.7, yolda bağı bugünkü kurallarla).
- **Yeniden tartım:** 54,6 kg → (54,6 − 5) ÷ 0,2 = 248 çift, −%0,8 → sınır içinde; normal kullanıcı kesinleştirir. Kabul miktarını yine
  kullanıcı girer; 54,3'lük ilk tartım belgede görünür.
- **Sapma onayı:** yeniden tartım yine aşıyor; yetkili "bu partide malzeme daha hafif, iki koli açılıp tam sayıldı" gerekçesiyle 250'yi
  onaylar → stok +250, satır kalıcı olarak "sapmalı · onaylı". Ağırlık farkı her zaman eksik miktar demek değildir; gerekçe bunu kayda geçirir.
- Bu üç yoldan biri tamamlanana kadar satır için stok hareketi YOKTUR.

**Örnek 2 — top astar (ürüne özgü):** 1 top = 50 m; 1 m = 200 g (50 m net 10 kg); göbek + ambalaj darası örneğin 0,6 kg (varsayımsal
değer; gerçek değer ürün kartına girilir). Brüt 10 kg tartılırsa tahmini = (10 − 0,6) ÷ 0,200 = **47 m**, beklenen 50 m → −3 m (−%6).
Yani "brüt 10 kg = 50 m" denmez; dara düşülmeden hesap yapılmaz. Başka bir astarın 1 m'si farklı ağırlıktaysa o ürünün kendi değeri
kullanılır.

**Örnek 3 — karışık bedenli koli** ("Koli A", 3.5a; bedenlere göre net ağırlık 38: 190 g, 39: 195 g, 40: 200 g, 41: 205 g, 42: 210 g;
dara 500 g):
- Bir kolinin beklenen neti = 2×190 + 3×195 + 3×200 + 2×205 + 2×210 = 2.395 g; beklenen brüt 2,895 kg.
- Tartım yalnız **koli toplamını** denetler. Beden dağılımı tek ağırlıktan bulunamaz; dağılım koli tanımından gelir ya da kullanıcı
  beden beden girer (3.5a). Tahmini miktar ağırlıklı ortalamayla (2.395 / 12 ≈ 199,6 g) yalnız bilgi olarak gösterilir; bedene dağıtılmaz.

**Bilerek kapsam dışı (ilk sürüm):** terazi / kantar cihazından otomatik okuma (değer elle girilir; dışarıya veri gönderen entegrasyon
yok), satış / sevkte tartım, bir tartımda birden çok farklı ürün (karışık palet).

### 3.6 Stok fişi – mali fiş ayrımı (karar M)

**İki ayrı kayıt ailesi**

| | Stok / malzeme tarafı | Mali taraf (cari / muhasebe) |
|---|---|---|
| Kayıtlar | `stk_fis`, `stk_hareket`, `stk_tahsis`, `stk_yolda_bag`, `stk_kaynak_bag`, `stk_bakiye` | `mal_fis` (YENİ başlık: tür, cari, para birimi, kur, defter, durum), `mal_fis_satir` (tutar, birim fiyat, KDV, bağlı stok satırı kimliği), `car_hareket` (cari etkisi), kasa / banka / çek, fatura |
| Listeler | Stok fişleri ekranı | Muhasebe fişleri ekranı (bugünkü Fişler ekranı ikiye ayrılır) |
| Para | Stok satırı cariye borç / alacak YAZMAZ ve tutar sütunu taşımaz. Ama her değer taşıyan stok satırının **maliyet bağı** vardır (3.8): alış girişi → alış mali satırı; tüketim / transfer / UST → kaynak bağıyla beslendiği girişlerin maliyeti; mamul girişi → üretim maliyet kaydı. Bağ kimlikle stok tarafında, TUTAR mali tarafta. | Tutar, fiyat, maliyet, ücret; görme izniyle okunur |
| Yazan | Yalnız stok RPC'leri (fiş türü başına yetki) | Yalnız mali RPC'ler (mali yetki) |
| Bağ | `stk_fis.islem_grubu` + `mal_fis.stok_fis_id` (kimlik; metin fiş no ile değil). Bir stok fişine sıfır, bir ya da birkaç mali fiş bağlanabilir; mali fiş satırı bağlı stok satırını kimlikle gösterir. |

**Hangi işlem neyi yazar**

| İşlem | Stok fişi | Mali fiş |
|---|---|---|
| AYR / ÇÖZ / DEV / YOL / UST / AKT / TRF / TÜK / İAD | evet | **hayır** — cariye para yazmaz |
| Üretim teslimi (Teslim Al) | TÜK (+ fire) ve son adımda mamul girişi; fasoncuda "iş teslim irsaliyesi" adıyla (3.10) | **Teslimde cari kaydı YOK.** Fasoncu: teslim satırı "hakediş bekliyor"; cari borç yalnız dönem hakedişi onayında (3.10). Maaşlı bölüm: cari etkisiz bölüm tahakkuk kaydı (bugünkü kural). Bölüme bağlı olmayan parça başı personel: fasoncuyla aynı, teslim satırı "hakediş bekliyor", cari yalnız dönem hakedişi onayında (S7, 3.10a). |
| Mal kabul (irsaliye; siparişli ya da siparişsiz) | ALG | kabul anında **mali belge ve cari borç YOK**; fiyat biliniyorsa yalnız mali tarafta "kabul fiyatı"; fatura sonra eşleştirilir (3.7, S3) |
| Alış faturası | yok — eşleştirme ikinci stok girişi oluşturmaz; malı henüz gelmemiş fatura satırı alış kalemi gibi yolda bekler | alış mali fişi; satırları kabul satırlarına bağlanır (kısmi olabilir) |
| Satış sevkiyatı | satış çıkışı | satış faturası / cari borç — bağlı, ayrı |
| Sayım farkı | sayım fişi | yalnız muhasebe isterse ayrı gelir / gider fişi (bugünkü MNL kalıbı) |
| Tahsilat / ödeme / virman / ücret | yok | evet |

İrsaliye, fatura ve tahakkuk kuralları bugünkü haliyle korunur; bu tasarım onları değiştirmez. Uygulama aşamasında koddan tek tek çıkarılıp
listelenecekler, tahminle yazılmadı.

**Birlikte kesinleşme ve muhasebe onayı**
- **Kullanıcı kararı S1:** işçilik hakedişi ve alış faturası cariye **yalnız "muhasebe onayı" izniyle** kesin yazılır.
  - Bu izne sahip kişi kendi hazırladığı belgeyi tek adımda kesinleştirebilir.
  - İzni olmayanın hazırladığı belge (hakediş taslağı, mal kabulden doğan "fatura bekliyor" kaydı, izinsiz kişinin girdiği alış faturası)
    onaya düşer.
  - Diğer mali türlere (satış faturası, tahsilat / ödeme, virman) onay şartı eklenmedi; bugünkü yetki kurallarıyla çalışır.
- **İz:** her mali belgede hazırlayan kullanıcı kimliği ve zamanı; onaylayan (ya da reddeden) kullanıcı kimliği, zamanı ve red nedeni
  sunucuda yazılır. Tek adımda kesinleşmede ikisi aynı kişi ve aynı işlemdir; bu da kayıtta görünür.
- **Onay bekleyen belge kesin cari bakiyesine KATILMAZ.**
  - Cari kartında, cari listesinde ve raporlarda bakiye yalnız kesin kayıtlardandır.
  - Onay bekleyenler ayrı bir "Onay bekleyen" satırı ve toplamında, belge belge gösterilir (görme izniyle).
  - Yaşlandırma, nakit akışı ve ekstre kesin bakiyeyi kullanır.
- **Stok onayı beklemez.** Mal kabulü stok hareketini hemen ve kesin olarak oluşturur (depo +, yolda → tahsis dönüşümü). Mali onay yalnız
  cariyi bekletir. Hakediş taslağı da stokla ilgili değildir.
  - Tek istisna mali değil, fizikseldir: tartım sapma sınırını aşan kabul satırı, miktarı sayımla doğrulanana ya da sapma onaylanana
    kadar stoğa girmez (S9, 3.5b). Bu muhasebe onayı değildir; aynı belgenin sapmasız satırları beklemez.
- Onay gerekmeyen türde: stok fişi ve mali fiş aynı sunucu işleminde kesinleşir. Biri yazılamazsa ikisi de yazılmaz.
- Onay gereken türde: aynı sunucu işleminde stok fişi kesinleşir ve mali taraf **bekleyen talep** olarak yazılır (`mal_fis.durum = 'bekliyor'`;
  `car_hareket` YOK). Muhasebe onaylayınca talep kesin mali fişe döner ve cari satırları o işlemde yazılır. Reddedilirse talep "reddedildi"
  kalır, stok fişi geçerli kalır ve stok ekranında "mali kaydı reddedildi — muhasebe ile çözülmeli" görünür. Sessiz yeniden deneme yok.
- İşçilik: teslim cariye hiçbir şey yazmaz (F1). Teslim satırı ücreti sunucu kayıtlı ücretten dondurur (3.10). Teslim alan kişi ücreti
  ne görür ne değiştirir. Cari borç yalnız yetkili kişinin hakediş onayıyla doğar.

**Yetkiler (sunucuda; ekran yalnız yansıtır)**
- Stok tarafı, fiş türü başına: AYR / ÇÖZ, DEV, UST, TÜK, İAD, AKT, TRF, ALG, sayım; depo tanımı; birim tanımı.
- Mali taraf: cari borç / alacak yazma, tahsilat, ödeme, ücret tanımı değiştirme, muhasebe onayı, mali fiş iptali.
- **Görme izinleri ayrı:**
  - alış fiyatı / maliyet;
  - satış fiyatı;
  - personel ücreti / işçilik tutarı.
- Rol şablonları başlangıç değerleri verir:
  - Üretim ve Panel: yalnız stok / üretim işlemleri; hiçbir mali yazma ya da görme izni yok.
  - Muhasebe: mali taraf.
  - Üretim + Muhasebe: ikisi birden, kutu kutu.

  Hiçbir stok izni mali bir izni kendiliğinden getirmez.
- **Bugünden farkı (önemli):** bugün okuma her tabloda herkese açık. Mali tutarları yalnız ekranda gizlemek yetki SAYILMAZ, çünkü REST'ten
  okunabilir. Bu yüzden:
  - mali tutarlar ayrı tablolarda durur ve okuma kuralıyla (RLS) yalnız görme izni olana açılır;
  - stok tablolarında tutar sütunu bulunmaz;
  - yeni tablolara doğrudan yazma kapalıdır, yalnız yetkiyi denetleyen sunucu işlevleri yazar.

  Bedeli: açılışta "bütün tabloları oku" düzeni mali tablolarda kullanıcıya göre değişir. İstemcinin yükleme katmanı buna göre ayrılmalı.
  Uygulama aşamasının ayrı maddesi.

**Fiziksel düzeltme ile kayıt iptali AYRI yollar (M2)**

| | Fiziksel düzeltme (İLERİ fiş) | Kayıt iptali (GERİ alma) |
|---|---|---|
| Ne zaman | Mal gerçekten yer değiştirdi: ustadan geri geldi, yanlış depoya kondu, müşteriden iade geldi, tedarikçiye geri gönderildi, sayım farkı | Kayıt hiç olmamalıydı (yanlış ürün / miktar / kişi girildi) ve o mal hiç hareket etmedi |
| Fiş | İAD, TRF, satış iadesi girişi, alış iadesi çıkışı, sayım — YENİ fiş, ilk fişe kimlikle bağlı | İlk fişin iptal işareti (bölüm 5) |
| Stok etkisi | **Hemen** (stok yetkisiyle); muhasebe onayını BEKLEMEZ. Fiziksel stok her an doğru. | Yalnız iptal kesinleşince |
| Mali taraf | Bedeli değiştiren bir düzeltme gerekiyorsa (iade faturası, cari alacak / borç düzeltmesi) aynı işlemde **bekleyen mali düzeltme talebi**; kesin mali fiş DEĞİŞMEZ. | Aşağıdaki tablo |
| Ekranda | Stok fişinde ve işlem ayrıntısında "mali düzeltme bekliyor — muhasebe" rozeti; muhasebe listesinde talep | "İptal talebi bekliyor" rozeti |

Kural: fiziksel durum kayıttan farklıysa düzeltme HER ZAMAN ileri fiştir. Fiziksel stoğu düzeltmek için iptal beklenmez. İptal yalnız kayıt
hatası içindir; iptal talebi beklerken stok, kayıtlı haliyle gösterilir. Bu doğrudur, çünkü tanım gereği mal hareket etmemiştir. Ayrıca
fark varsa ileri fiş kullanılır. İleri fiş iptal edilmek istenen fişin malını kullanırsa kaynak bağı o iptali engeller (bölüm 5). İki yol
birbirine karışmaz.

Kayıt iptalinde bağlı mali fiş, AYNI işlemde denetlenir:

| Bağlı mali fişin durumu | Sonuç |
|---|---|
| Yok ya da bekleyen talep | İptal hemen; talep aynı işlemde "iptal" olur (cari etkisi zaten yoktu). Muhasebe listesinde görünür. |
| Kesin, kişinin mali iptal izni VAR | Ekran iki fişi birlikte gösterir; açık onayla ikisi tek işlemde iptal olur. |
| Kesin, izin YOK | Hiçbir şey değişmez; muhasebeye "iptal talebi" yazılır, ikisi de "iptal talebi bekliyor" gösterir. Muhasebe onaylarsa ikisi birlikte iptal olur, reddederse talep kapanır. Fiziksel fark varsa kullanıcı ileri fiş yazar; ileti bunu söyler. |
| Kesin ve sonraki mali işlemde kullanılmış (tahakkuk ödemeyle kapanmış, fatura tahsil edilmiş, e-fatura gönderilmiş) | Ret; kullanan mali kayıtlar listelenir. Yol: ileri fiziksel düzeltme + muhasebenin mali düzeltmesi. |

- Mali fiş tek başına iptal edilebilir: yalnız mali iptal izniyle (ör. fatura düzeltmesi). Stok fişi geçerli kalır ve stok ekranında
  "mali bağı iptal — yeniden düzenlenmeli" görünür. Mali iptal stok fişini hiçbir zaman iptal etmez.

**İşlem ayrıntısı.** İşlem grubu ekranı aynı gruptaki stok ve mali fişleri yan yana gösterir: kim, ne zaman, bağlar, onay durumu.
- Stok tarafını herkes kendi stok izniyle görür.
- Mali satırlar ve tutarlar yalnız görme izni olana gelir; sunucu göndermez, ekran gizlemez.
- İzni olmayan kişi "bağlı mali fiş var · durum: bekliyor / kesin" satırını görür, tutarı görmez.

### 3.7 İrsaliye, fatura ve tahakkuk — bugünkü kurallar (koddan) ve yeni bağlar (M4)

Bugünkü kurallar koddan okundu (dosya / sürüm parantez içinde). "Korunur" yazanlar yeni modelde aynen geçerli.

| Konu | Bugün | Yeni modelde |
|---|---|---|
| Tek fiş defteri | Kullanıcı kuralı: "Her işlem fiş defterinden geçer, para hareketi de fiş oluşturur." Tek kapı `fis_kes`: başlık + satırlar (+ bağlı makbuz, + sipariş / üretim güncellemesi) tek işlem. Numarayı sunucu verir; istek kimliğiyle ikinci yazma olmaz. Fiş silinmez; düzeltme = iptal + yeni fiş. Hareket tablolarına yalnız `fis_kes` / `fis_iptal` yazar. (`fis-defteri.sql`, 1.740) | **Korunur.** İki aile (stok fişi / mali fiş) aynı defterde, kimlikle bağlı, ayrı listelenir; tek kapı her işlem grubunu tek işlemde yazar. Bekleyen talep de deftere numarasız "talep" olarak girer; numara kesinleşince. |
| Defter | Genel / Resmi / Muhasebe fişin özelliği; Muhasebe defterinde çift para birimi + kur, cari hareketine Resmi tutar (1.685). | **Korunur**, yalnız mali fişte. Stok fişinin defteri yok (miktar deftere göre değişmez). |
| Alış / satış fişi | `AF` / `SF` tek fişte stok satırları + cari satırı (+ peşinse bağlı makbuz `bagli_fis`). `birimFiyat` ve matrah KDV hariç; cari `tutar` KDV dahil; KDV satır bazında, kuruşa yuvarlanır (1.496). | İki fiş, bir işlem: stok fişi (ALG / satış çıkışı) + mali fiş (AF / SF: satırlar, KDV, kur, defter) + varsa makbuz. KDV ve yuvarlama kuralları aynen mali fişte. Onay gerekmeyen türde üçü birlikte kesinleşir. |
| İrsaliye | Ayrı belge ve numara YOK. Satış fişinin başlığında bilgi bloğu (plaka, şoför, sevk adresi, koli sayısı); Sevkiyat Merkezi'nden `fis_bilgi` ile yazılır, satır değişmez; yazdırılabilir (1.667, 1.739). | İrsaliye bilgisi **stok fişinin** (satış çıkışı / sevkiyat) başlığına taşınır: malın çıkışını belgeler, tutar taşımaz. Bugünkü alanlar ve "satır değişmez" kuralı korunur. |
| Fatura | Yalnız taslak ve önizleme (e-fatura Aşama 2): satış fişine `fisNo` ile bağlı taslak; numara taslakta TÜKETİLMEZ (GİB boşluksuz sıra); ETTN ilk kayıtta üretilir, değişmez; bağlı fiş geri alınınca taslak "bağı yok" engeli alır; gönderim (Aşama 3) yapılmadı, dış servis için ayrı açık onay gerekiyor. (080, 277) | Taslak **mali fişe** kimlikle bağlanır (metin fiş no değil). Numara ve ETTN kuralları aynen. Gönderilmiş fatura (Aşama 3 gelince) "sonraki mali işlemde kullanılmış" sayılır: bağlı stok fişi iptal edilemez, yol ileri düzeltme + iade faturası. |
| Parça başı işçilik (fasoncu dahil) | Teslimde personel carisine **alacak** (`islemTipi: İşçilik`, yön tek kaynaktan); ayrı fiş `…-İşçilik`; ücret: ürünün proses ücreti, tamirde atamaya özel elle girilen tamir ücreti (0 olabilir); hurda adedine ücret ödenmez, tamir edilen ödenir; defter Tanımlar ayarından. (079) | Ücret kuralları aynen (proses ücreti, tamir ücreti, hurdaya ücret yok). Ücret teslim satırında sunucuca dondurulur; teslim alan kişi ücreti ne girer ne görür; tamir ücretini girme bir mali yetki. **Teslimde cari kaydı yok (F1):** fasoncuda ve fason dışı parça başı personelde cari kayıt yalnız dönem hakedişi onayında (3.10, 3.10a — S7). |
| Bölüm (maaşlı) tahakkuku | Proses bir atölye içi bölüme bağlıysa parça başı tutar **cariye YAZILMAZ**; üretim kaydına bölüm tahakkuku (atama kimliğiyle); ara proses için de; Kâr / Zarar'da verim = tahakkuk ÷ maaş. (079, 080, 247; 1.585) | **Korunur:** cari etkisi olmayan bağlı mali kayıt (maliyet / verim içindir); üretim kaydından ayrı mali tabloya, atama kimliğiyle. |
| Maaş tahakkuku | Ay başı kendiliğinden yazılmaz; "Maaş tahakkuku bekliyor" şeridi, Onayla → personel başına `MAŞ-` fişi. (1.740) | **Korunur** (yalnız mali taraf; stokla bağı yok). Aynı "bekleyen → onay" kalıbı muhasebe onayının örneği. |
| Sayım / elle stok fişi | `MNL-` giriş / çıkış gelir / gider kartlarına bağlanır (1.694). | Stok fişi (sayım) + ayrı bağlı gelir / gider mali fişi; değer kuralı 3.8. |

Yeni bağ kuralları:
- Bağ satır düzeyinde ve kimlikle: `mal_fis_satir.stok_satir_id`.
- **Aynı miktar iki kez faturalanamaz.** Bir stok satırı birden çok fatura satırına bölünebilir (100 çiftlik irsaliye satırının 60'ı bir
  faturaya, 40'ı başka bir faturaya). Σ faturalanan miktar (kesin + onay bekleyen) ≤ stok satırının miktarıdır. Sunucu, satırı
  kilitleyerek denetler.
- **İrsaliyeli sevk, sonra fatura (kullanıcı kararı S2).** Satış sevkiyatı (irsaliye) mali fiş olmadan kesinleşebilir: stok hemen düşer,
  satırlar "faturalanmayı bekliyor" olarak görünür. Fatura sonra düzenlenir. **Birden çok irsaliyenin satırları tek faturada
  birleşebilir**: fatura satırları farklı irsaliyelerin stok satırlarına bağlanır. Faturalanmış / bekleyen miktar irsaliye satırında
  görünür; aynı miktar iki kez faturalanamaz (hakedişteki kilit kuralının aynısı). Alışta da birden çok mal kabulünün tek alış
  faturasıyla eşleşmesi teknik olarak aynı yapıdır; alışta faturasız kabul S3 ile karara bağlanır.
- Faturası gelmemiş mal kabulü "fatura bekliyor" olarak görünür. Maliyet ortalamasına girmez (3.8).

**Mal kabulü: fiyat durumu ve fatura durumu ayrı (kullanıcı kararı S3)**

Her mal kabul satırının birbirinden bağımsız iki durumu var (8. sürümde düzeltildi: fiyat durumunda "faturalı" değeri YOK).
"Fiyatı bilinen ama faturası gelmemiş" kabul de olabilir, "faturası kısmen gelmiş, kalanın fiyatı bekleyen" kabul de.

| Durum ekseni | Değerler | Neye bakar | Kaynağı |
|---|---|---|---|
| **Fiyat** | *bekliyor* · *biliniyor* | Satırın **faturalanmamış** miktarı | Mali tarafta, satır kimliğine bağlı "kabul fiyatı" kaydı (alış siparişi kalemi fiyatı ya da mali yetkilinin sonradan girdiği); yalnız alış fiyatı görme izniyle okunur |
| **Fatura** | *bekliyor* · *kısmi* · *tamamlandı* | Satırın faturalanan / faturalanmamış miktarı | Fatura satırlarının bu kabul satırına bağlı miktarları |

Ayrım satırın miktarları üzerinden tutulur, tek bir durum alanıyla değil:
- Kabul miktarı = faturalanan miktar + faturalanmamış miktar. Faturalanan kısmın bedeli fatura satırından gelir; bu kısım için ayrıca
  fiyat durumu tutulmaz.
- Fiyat durumu yalnız faturalanmamış kısım için anlamlıdır. Fatura *tamamlandı* olunca faturalanmamış miktar 0'dır ve fiyat durumu
  gösterilmez (ekranda "—").
- Örnek: 100 m kabul, fiyatı yok. 60 m faturalandı → fatura *kısmi* (60 / 40); kalan 40 m için fiyat hâlâ *bekliyor*. Mali yetkili 40 m'ye
  fiyat girerse fiyat *biliniyor*, fatura yine *kısmi*. Kalan 40 m faturalanınca fatura *tamamlandı*.
- Fiyat ve fatura durumu stok miktarını değiştirmez; yalnız mali tarafın görünümüdür.

**Siparişsiz mal kabulü (S3):**
- Zorunlu alanlar: tedarikçi (cari kimliği), hedef depo, ürün / varyant, miktar ve birim. Fiyat zorunlu değil; depo personeli fiyat
  girmez ve görmez.
- Stok aynı işlemde hemen artar; yolda bağı yoktur. Cari borç ve mali belge oluşmaz.
- Belge "Siparişsiz · fatura bekliyor" (faturalanmamış kısmın fiyatı da yoksa ayrıca "fiyat bekliyor") olarak ayrı listede görünür; siparişli kabullerden
  süzülebilir.

**Faturayla eşleştirme (muhasebe; siparişli ve siparişsiz kabul için aynı):**
- Alış faturası girilirken fatura satırları bekleyen kabul satırlarına bağlanır: tedarikçi aynı olmalı, ürün / varyant aynı olmalı;
  birim farklı olabilir, ana birime çevrilir (3.5).
- **Eşleştirme ikinci stok girişi oluşturmaz.** Yalnız mali fiş satırı ile kabul satırı arasında bağ kurar; stok, bakiye ve kaynak bağı
  değişmez.
- **Kısmi eşleştirme olur, aynı kabul miktarı iki kez faturalanamaz:** Σ faturalanan (kesin + onay bekleyen) ≤ kabul miktarı. Sunucu
  satırı kilitleyerek denetler. 100 kabulün 60'ı A faturasına, 40'ı B faturasına bağlanabilir.
- Faturadaki fazla miktar (kabul edilenden çok) kabulle eşleşmez: "mal gelmedi" olarak ayrı kalır ve stoğa yazılmaz. Kabul fazlası
  "fatura bekliyor" kalır. Fark iki tarafta da görünür; sessizce düzeltilmez.
- Cari borç faturayla ve S1 kuralıyla doğar: yalnız muhasebe onayı izniyle kesin, onay bekleyen kesin bakiyeye katılmaz.
- Maliyet: kabulün fiyatı biliniyor olsa da ortalamaya yalnız kesin fatura satırları girer (bugünkü kural, alış faturası esas; 3.8).
  Bilinen fiyat yetkiliye bilgi olarak gösterilir.

### 3.8 Kaynak izi ve maliyet yöntemi — iki ayrı bilgi (M1, C)

**İki bilgi, iki ayrı soru:**

| | Kaynak izi | Maliyet değeri |
|---|---|---|
| Soru | Bu malzeme hangi alıştan / girişten geldi, kimden geçti, nerede tüketildi? | Bu tüketimin / stoğun parası ne kadar? |
| Kayıt | `stk_kaynak_bag` (stok tarafı, miktar) — bölüm 5 | Maliyet hesabı (mali taraf, tutar) |
| Kim görür | Stok izni olan herkes (miktar, belge, tarih; **tutar yok**) | Yalnız "maliyet görme" izni (3.9) |
| Ne için | Geri alma güvenliği, izlenebilirlik, "bu deri hangi partiden" | Ürün maliyeti, kâr / zarar, stok değeri |

Kaynak izi her koşulda korunur. Maliyet yöntemi değişse de iz değişmez; iz maliyet hesabı için kullanılmaz (aşağıda).

**Maliyet yöntemi (ilk sürüm): bugünkü kural, değiştirilmeden.** Kaynak: 077 `hammaddeBirimFiyati`, kullanıcı kararı 1.499.
1. Malzemenin (ürün kimliği + renk; boy verilmişse boy) **son 3 ayındaki alışlarının miktar ağırlıklı ortalama birim fiyatı**.
2. Son 3 ayda alış yoksa **en son alış**: TL ise o günün USD kuruyla dolara, bugünün kuruyla TL'ye çevrilir; dövizli alış kendi
   biriminde kalır.
3. Hiç alış yoksa fiyat kuralı (renk / boy), o da yoksa kart alış fiyatı.
4. Fiyatlar KDV hariç birim fiyattır. Yeni modelde ana stok birimine çevrilir (3.5).

**Hesaplanma anı: bugünkü gibi, hesap anında.** Rapor ya da ekran açıldığında o günkü 3 aylık pencereyle hesaplanır, kayda dondurulmaz.
Sonuç: geçmiş bir üretimin raporlanan malzeme maliyeti sonraki alışlarla değişebilir. Bugün de böyledir. Dondurma ayrı bir karardır;
istenmedikçe yapılmaz.

**Yeni modelde değişen tek şey okuma kaynağı.** Bugün alışlar cari hareketlerinden (`AF-` kalemleri) okunuyor. Yeni modelde kesin alış
mali fiş satırlarından okunur. Her satır kimlikle bir mal kabul satırına bağlıdır; ürün, renk ve boy stok satırından gelir, adla eşleşme
yoktur.

| Hesap | Yöntem |
|---|---|
| Malzeme birim maliyeti | Yukarıdaki kural (son 3 ay ortalaması) |
| Tüketim maliyeti (TÜK + fire) | Tüketilen miktar (ana birim) × o malzemenin yöntemle bulunan birim maliyeti. **Kaynak bağındaki alışın kendi fiyatı KULLANILMAZ.** |
| Stok değeri (depo bazında da) | Bakiye × aynı birim maliyet. Depoya göre değişmez; transfer değeri değiştirmez. |
| Mamul maliyeti | Tüketim maliyeti + işçilik: kesin hakediş tutarı; hakediş öncesi teslimde dondurulmuş ücret "tahmini" (3.10); bölüm tahakkuku |
| Faturası gelmemiş alış | Ortalamaya girmez (tutarı kesin değil); kabul edilen miktar stokta ve izde vardır. |
| Açılış / sayım fazlası | Ortalamaya girmez; o malzemenin yöntemle bulunan maliyetiyle değerlenir. Hiç alış yoksa "değer yok" olarak görünür. |

**Parti maliyeti mümkün ama seçilmedi.** Kaynak bağı, bir tüketimin hangi alışlardan beslendiğini bildiği için "bu tüketim = o
alışların fiyatı" (parti / FIFO maliyeti) de hesaplanabilir. İlk sürümde bu yalnız bilgi olarak, maliyet görme izni olana gösterilir
("bu tüketimin kaynağı ALG-x, o alışın fiyatı y"). Raporlarda kullanılan yöntem son 3 ay ortalamasıdır; her maliyet rakamının yanında
yöntem adı yazar. Yöntem değişikliği kullanıcı kararı gerektirir.

### 3.9 Mali bilgilerin sunucuda korunması — İLK KULLANILABİLİR SÜRÜM KAPSAMI (M3)

Bugün giriş yapmış her kullanıcı her tabloyu okuyor. Tutarlar birçok kaydın içine gömülü. Koddaki alanlar:

| Kayıt | Gömülü mali alanlar |
|---|---|
| `urunler` | `alisFiyati`, `satisFiyati`, `prosesUcretleri`, `fiyatKurallari` |
| `tanimlar` | `fiyatGruplari` |
| `cariler` | `maas` |
| `uretim` | atamada `tamirUcret`, `bolumTahakkuklari` |
| `siparisler`, `teklifler` | kalem `birimFiyat` |
| `stk_fis` | `tutar`, `kdv`, `kalemler` (fiyatlı) |
| Mali tablolar | `car_hareket`, kasa / banka / çek, `faturalar` |

Sunucuda kural:
1. **Ayırma.** Bu alanlar ana kayıttan çıkarılıp ayrı mali tablolara alınır (ürün fiyatları, proses ücretleri, personel ücretleri,
   sipariş kalem fiyatları, maliyet, fiş tutarları). Ana kayıtta tutar kalmaz.
2. **Okuma kuralı (RLS).** Mali tablolar yalnız ilgili görme izni olan kullanıcıya okunur. İzinler: alış fiyatı / maliyet · satış fiyatı ·
   personel ücreti · cari / kasa. Yetkisiz kullanıcının açılışı bu tabloları **hiç indirmez**: sunucu satır döndürmez, istemci istemez.
3. **Yazma.** Yalnız izni denetleyen sunucu işlevleri yazar; doğrudan tablo yazması kapalı.
4. **Karışık ekranlar.** Sunucu, izne göre süzülmüş görünüm ya da işlev döndürür (ör. sipariş kalemi fiyatsız). Ekran gizlemesi tek
   başına güvenlik sayılmaz. Üretim ve teslim ekranları ücret / tutar sütunu olmayan görünümleri okur (S4, 3.10).
5. **Sınama (uygulama aşamasında).** Her rol için gerçek jetonla REST'ten okuma denemesi: yetkisiz tutarın gelmediği ölçülür, varsayılmaz.

İstemci etkisi: açılıştaki "bütün tabloları oku" düzeni role göre ayrılır. Yerel kopya (IndexedDB) da yalnız indirilen veriyi tutar;
yetkisi kalkan kullanıcının yerel mali kopyası açılışta silinir. Bu bir yazma koruması değildir, çevrimdışı kilit ve yazma katmanı
korumalarına dokunulmaz.

### 3.10 Fason belgeleri ve dönem hakedişi (karar F)

**Belge adları ve arkadaki fişler.** Fasoncu bugünkü gibi `altTip = Fasoncu` olan cari / personel. Fason işi, usta konumu
(personel + atama) olarak izlenir; malzeme fasoncunun elindedir, depoda değildir. Belge adı kullanıcıya gösterilen addır; stok etkisini
her zaman arkadaki fiş yapar.

| Kullanıcının gördüğü belge | Arkadaki fiş(ler) | Hakedişe girer mi |
|---|---|---|
| **Fason sevk irsaliyesi** (malzeme / yarı iş gönderme) | İşi Ver: atama + UST (fasoncu · atama konumuna) | **Hayır** — malzeme verme hakediş değildir |
| **Fason iade irsaliyesi** (artan malzeme geri gelişi) | İAD | Hayır |
| **Fason iş teslim irsaliyesi** (biten işin teslimi) | Teslim Al: proses teslimi + TÜK / fire (+ son adımda mamul girişi) | **Evet**, teslim satırları |

- Her belge sunucunun verdiği belge numarasını ve bugünkü irsaliye bilgilerini (plaka, şoför, adres, koli) taşır.
- **Kısmi teslim:** her Teslim Al ayrı bir iş teslim irsaliyesidir. Aynı atamanın 600 + 400 çift teslimi iki ayrı belge, iki ayrı
  hakediş satırı kaynağıdır.
- Mali kayıt yazılmaz. Fasoncuya teslimde cariye alacak yazılmaz (bugünden farkı); teslim satırı "hakediş bekliyor" olur.

**Teslim satırı (hakediş kaynağı).** Her iş teslim irsaliyesi satırı şunları tutar:
- atama, adım / proses, ürün / varyant;
- teslim adedi ve hurda adedi;
- **hakedişe esas miktar** = sağlam adet. Bugünkü kural korunur: hurdaya ücret yok, tamir edilene ücret var; tamir atamasında atamaya
  özel tamir ücreti.
- Teslim anındaki ücret (birim ücret + para birimi; ürünün proses ücreti ya da tamir ücreti) **o anda dondurulur** ve mali tarafta, satır
  kimliğine bağlı saklanır. Bu bugünkü davranıştır: ücret teslim anında okunur. Sonradan ürün kartında ücret değişirse bu satır değişmez.
- Ücret tanımına para birimi eklenir (bugün yalnız TL). Görme izni olmayan bu bilgiyi hiç almaz (3.9).

**Dönem hakedişi (mali belge "Fason hakediş").**
1. Yetkili kişi fasoncuyu ve dönemi seçer (hafta / ay; yalnız süzgeç ve başlık bilgisi). Ekran o fasoncunun **bekleyen** teslim
   satırlarını belge belge listeler: teslim, hesaba alınan, bekleyen miktar. Varsayılan seçim dönemdeki bütün bekleyenler; yetkili satır
   ya da belge çıkarabilir, bir satırın bir kısmını alabilir.
2. Satır tutarı = alınan miktar × dondurulmuş birim ücret. Proses başına ara toplam.
3. Ek satırlar: **ek bedel** (+) ve **kesinti** (−). Her satırda **neden** (Tanımlar listesinden, kimlikle — S8), **açıklama** (serbest)
   ve **tutar** kaydedilir. Kendiliğinden kesinti yok. Avans / önceki ödeme kesinti DEĞİLDİR (aşağıda "Ödeme ve avans mahsubu"). Dondurulmuş ücret hakedişte değiştirilecekse eski değer, yeni değer ve neden satırda görünür; teslim satırındaki kayıt değişmez.
4. Para birimi: hakediş tek para biriminde (fasoncu carisinin). Ücret başka para birimindeyse kur satırda girilir, bugünkü cari kur
   kurallarıyla saklanır.
5. **Taslak → onay.** Taslak kaydedilince seçilen miktarlar teslim satırında "hakedişte (bekliyor)" olarak ayrılır. Onayla (muhasebe onay
   izni) bağlı **işçilik tahakkuk mali fişi** kesinleşir ve fasoncu carisine alacak yazılır; satırlar "hesaba alındı" olur. Red ya da
   taslak silme ayrılan miktarları serbest bırakır.

**Çift hakediş engeli (sunucuda).** `hakedis_satir (hakedis_id, teslim_satir_id, miktar)`. Her taslak / onay işlemi teslim satırlarını
kilitler. Σ(taslak + kesin hakediş miktarı) ≤ hakedişe esas miktar; aşan ret. Sıra:
stok fişi (teslim) → hakediş → mali fiş → cari (bölüm 6'daki mali sıra). Malzeme sevk / iade satırları hakedişe seçilemez; sunucu yalnız
teslim satırı kabul eder. Teslim irsaliyesinde ve hakediş ekranında her satır için **teslim / hesaba alınan / taslakta / bekleyen**
görünür.

**Geri alma.**
- **Hakedişe girmemiş teslim:** bölüm 5 ve 3.6 kuralları.
- **Taslak hakedişteki teslim:** teslim iptali aynı işlemde taslak satırını düşürür. Hakediş "değişti — yeniden gözden geçirin"
  işareti alır; onaylayan farkı görür.
- **Kesin hakedişteki teslim:** kesin hakediş değişmez. Teslim iptali bağlı **hakediş düzeltmesiyle** yönetilir. Düzeltme, aynı teslim
  satırına bağlı eksi satırlı bir düzeltme belgesidir ve cariyi aynı tutarda geri alır.
  - Mali izni olan kişi iki işi tek işlemde onaylar.
  - İzni olmayanın isteği muhasebeye iptal talebidir; o zamana kadar hiçbir şey değişmez (3.6).
  - Mal gerçekten geri geldiyse (hatalı iş iadesi) bu bir ileri fiştir, beklemez (M2). Hakediş düzeltmesi ayrıca talep olur.
- Fasoncuya ödeme yapılmış olması düzeltmeyi engellemez: ödeme cari düzeyindedir. Düzeltme fasoncunun bakiyesini azaltır, eksi bakiye
  görünür, sessizce mahsup edilmez.

**Hakediş ≠ ödeme.**
- Hakediş yalnız alacak (tahakkuk) doğurur. Ödeme ayrı bir kasa / banka belgesidir (bugünkü ödeme fişi, makbuz), ayrı izinle yapılır.
- Ödeme açıklamasında hakediş numarası anılabilir, ama hakedişi değiştirmez.

**Kesinti nedenleri (kullanıcı kararı S8 = a).**
- Neden listesi Tanımlar'dan yönetilir: kimlikle tutulur; eklenebilir, adı değiştirilebilir, pasife alınabilir. Kullanılmış neden
  silinmez (yalnız pasif). Pasif neden yeni hakedişte seçilemez, eski belgelerde görünür.
- Hakediş satırı neden kimliğini, kesinleşme anındaki adının kopyasını, açıklamayı ve tutarı saklar; sonradan ad değişikliği raporlarda
  kimlikle birleşir, belgede kesinleşme anındaki ad görünür.
- Kesinti / ek bedel içeren hakediş de S1'e bağlıdır: yalnız muhasebe onayı izniyle kesinleşir.

**Ödeme ve avans mahsubu (kullanıcı kararı S8 ekinde).** Avans kesintiyle karıştırılmaz:
- **Kesinti** kazanılan işçilik tutarını azaltır (hatalı iş, gecikme …): net hakedişe girer, cariye yazılan alacak azalır.
- **Avans / önceki ödeme mahsubu** kazanılan tutarı azaltmaz. Daha önce yapılmış bir ödemeyi (avans dahil; bugünkü ödeme fişi / makbuz)
  bu hakedişle **eşleştirir** ve yalnız "kalan ödenecek"i azaltır. Cariye yeni satır yazmaz: avans ödendiği gün cariye zaten borç
  olarak yazılmıştır; hakediş alacağı da net tutarla yazılır; bakiye ikisinin farkıdır.
- Mahsup satırı mevcut bir ödeme belgesine (fiş kimliği + o carinin ödeme satırı) bağlanır; aynı carinin, kesin, iptal edilmemiş ödemesi
  olmalıdır. Bir ödeme **birden çok hakedişe bölünerek** mahsup edilebilir
  (ör. 500 ₺ avansın 300'ü H-1'e, 200'ü H-2'ye); ama bir ödemenin bütün hakedişlerdeki **toplam mahsubu ödeme tutarını aşamaz** (sunucuda,
  ödeme satırı kilitlenerek; eşleşmemiş kalan tutar görünür). Para birimi farklıysa bugünkü kur kurallarıyla.
- Mahsup hakedişle birlikte S1 onayıyla kesinleşir. Kesin hakedişe sonradan yapılan ödemenin eşleştirilmesi ayrı bir mali işlemdir
  (aynı kurallar, muhasebe izni).
- Mahsubu olan ödeme belgesi, mahsup açıkça çözülmeden iptal edilemez (sunucu reddeder, bağlı hakedişleri gösterir) — kesin hakedişin
  "kalan ödenecek"i sessizce değişmesin (M2).

**Hakediş özeti (ekran ve belge):**

| Satır | Anlamı | Cariye etkisi |
|---|---|---|
| Brüt hakediş | Σ (alınan miktar × dondurulmuş ücret) | — |
| Ek bedeller | Σ ek bedel (neden + açıklama) | — |
| Kesintiler | Σ kesinti (neden + açıklama) | — |
| **Net hakediş** | brüt + ek bedel − kesinti | **Onayda cariye alacak** (tek satır) |
| Önceki ödeme / avans mahsubu | Σ eşleştirilen ödeme (belge numarasıyla) | Yok (ödeme zaten cari'de) |
| **Kalan ödenecek** | net hakediş − mahsup | Yok (ödeme yapılınca ayrı belge) |

Ayrıca carinin genel bakiyesi bilgi olarak gösterilir; "kalan ödenecek" bu hakedişe özgüdür, cari bakiyesinin yerine geçmez.

**Görünürlük (kullanıcı kararı S4 = a).**
- Üretim ve teslim ekranlarında (İşi Ver, Teslim Al, atölye, barkod, fason sevk / iade / iş teslim irsaliyesi, ortak cihazlar) birim
  ücret ve toplam tutar **gösterilmez**. Bu ekranlar yalnız iş, miktar ve malzeme bilgisini gösterir (teslim / hesaba alınan / bekleyen
  miktarlar dahil).
- Sunucu bu ekranlar için ücret alanı **göndermez**: bu ekranların okuduğu görünüm / işlevlerde ücret ve tutar sütunu yoktur. Teslim
  satırının dondurulmuş ücreti mali tarafta (hakediş tablosunda) durur, okuma kuralı 3.9'daki "personel ücreti" iznidir. Ekran gizlemesi
  tek başına güvenlik sayılmaz.
- Ücretler yalnız hakediş / muhasebe ekranlarında, ilgili görme izni olan kullanıcıya açılır.
- Üretim yetkisi (İşi Ver, Teslim Al, aktarım) tek başına ücret görme yetkisi vermez. Hakediş hazırlama, ücret görme ve onay ayrı
  izinlerdir (3.9).
- Fasoncu kendi birim ücretini de bu ekranlarda görmez.
- Sınama (uygulama aşamasında): yalnız üretim yetkili gerçek jetonla bu ekranların görünüm / işlevlerinden okuma yapılır; yanıtta ücret
  alanı olmadığı ölçülür.

**Sayısal örnek.** Fasoncu F1, Saya prosesi, ücret 12 ₺ / çift.

| Olay | Belge | Teslim / esas | Hesaba alınan | Bekleyen | Cari (F1 alacak) |
|---|---|---|---|---|---|
| 1.000 çift işin malzemesi gönderildi | Sevk irs. S-1 (UST) | — | — | — | 0 (hakediş değil) |
| İlk kısmi teslim: 600, 5 hurda | Teslim irs. T-1 | 600 / 595, ücret 12 donduruldu | 0 | 595 | 0 |
| Ürün kartında Saya ücreti 13 yapıldı | — | T-1 değişmez (12) | | | |
| İkinci teslim: 400 | Teslim irs. T-2 | 400 / 400, ücret 13 | 0 | 400 | 0 |
| Haftalık hakediş H-1: T-1'in 595'i + T-2'nin 200'ü, kesinti −150 (hatalı iş) | taslak → onay | | 795 | T-2: 200 | 595×12 + 200×13 − 150 = 7.140 + 2.600 − 150 = 9.590 |
| Aynı satırları ikinci kez hakedişe alma denemesi | — | | | | **ret** (T-1 bekleyen 0) |
| Ödeme 8.000 ₺ | Ödeme makbuzu (kasa) | | | | 1.590; H-1 değişmez |
| T-2 yanlış girilmişti, geri alınmak isteniyor (200'ü H-1'de kesin) | iptal + hakediş düzeltmesi D-1: −200×13 = −2.600 (mali izinle tek işlemde; yoksa iptal talebi) | | 595 | 0 | −1.010 (fasoncu fazla ödenmiş; eksi bakiye görünür, mahsup yok) |
| Artan malzeme geldi | İade irs. İ-1 (İAD) | — | — | — | değişmez |

**Maliyet (3.8).** Teslim satırının dondurulmuş ücreti, hakediş kesinleşene kadar "tahmini işçilik" olarak üretim maliyetine girer. Kesin
hakediş tutarı (ek bedel ve kesinti dağıtılmış olarak) onu kesinleştirir.

---

### 3.10a Parça başı personelin dönem hakedişi (kullanıcı kararı S7 = b)

**Kullanıcı kararı:**
- Parça başı personelin kabul edilen işleri teslimde "hakediş bekliyor" olarak birikir; cari kayıt oluşmaz.
- Birim ücret teslim anında mali tarafta sabitlenir.
- Haftalık ya da aylık hakediş, muhasebe onayı yetkisiyle kesinleşince cariye yazılır.
- Ödeme ayrıca kaydedilir.
- Aynı iş miktarı iki kez hakedişe alınamaz.
- Maaşlı personelin maaş düzeni bu kararla değişmez.

**Bugünden farkı (079).** Bugün bölüme bağlı olmayan parça başı personele teslim anında `…-İşçilik` fişiyle cari alacak yazılıyor. Yeni
düzende teslim yalnız stok ve üretimi ilerletir (TÜK / fire / mamul girişi, proses teslimi); işçilik alacağı dönem hakedişine kadar
"hakediş bekliyor" satırı olarak durur.

**Kural — fasonla aynı hesap düzeni (3.10'daki bütün hakediş kuralları geçerli):**

| Konu | Kural |
|---|---|
| Kimler | Proses bir maaşlı bölüme bağlı OLMAYAN her parça başı çalışan (bugünkü 079 ayrımı). Fasoncu (`altTip = Fasoncu`) 3.10 ile zaten aynı. |
| Teslim satırı | Kabul edilen (teslim alınan) iş miktarı; proses, atama, adım kimliğiyle. Ücret kuralları bugünkü gibi: ürünün proses ücreti; tamirde atamaya özel tamir ücreti (0 olabilir, girmek mali yetki); hurdaya ücret yok, tamir edilen ödenir. |
| Ücretin sabitlenmesi | Teslim anında sunucu birim ücreti ve para birimini mali tarafta, teslim satırına bağlı dondurur. Sonraki ürün / proses ücreti değişikliği bekleyen ve geçmiş satırları değiştirmez (3.10). |
| Görünürlük | Üretim / teslim ekranlarında ücret yok, sunucu göndermez (S4). |
| Dönem hakedişi | Personel bazında haftalık ya da aylık: taslak → (S1) muhasebe onayı izniyle kesin → bağlı tahakkuk + cari alacak. İzinli kişi kendi hazırladığını tek adımda kesinleştirir; onay bekleyen kesin bakiyeye katılmaz. |
| Çift hakediş engeli | `hakedis_satir` ile; bir teslim miktarı en çok bir kesin (ya da bekleyen) hakedişte; kısmi alınabilir, kalan görünür; hakedişe alınan satır kilitli (3.10). |
| Ek bedel / kesinti | 3.10'daki gibi: Tanımlar neden listesinden (kimlikle), açıklama, tutar (S8). |
| Teslim geri alma | Hakedişe alınmamışsa teslim iptaliyle satır da iptal; hakedişe alınmışsa 3.10'daki düzeltme belgesiyle. |
| Ödeme / avans | Ayrı kasa / banka belgesi (bugünkü ödeme fişi); hakedişi değiştirmez. Önceden verilen avans hakedişte **mahsup** olarak eşleştirilir; kesinti değildir (3.10). |
| Maaşlı personel | Değişmez: bölüme bağlı proseste parça başı tutar cariye yazılmaz, bölüm tahakkuku (cari etkisiz) sürer; maaş tahakkuku "bekliyor → Onayla → `MAŞ-`" düzeni sürer (1.585, 1.740). |
| Geçiş | Geçişten önce `…-İşçilik` fişiyle cariye yazılmış teslimler hakedişe ALINMAZ (zaten cari'de); geçiş sonrası teslimler yeni düzende. Geçiş günü personel başına "bekleyen işçilik" boş başlar; eski kayıtlar değiştirilmez. |

**Örnek.** Parça başı personel P (bölüme bağlı değil), Montaj, ücret 8 ₺ / çift.
- Pazartesi T-1: 120 çift teslim alındı → stok / üretim ilerler; "hakediş bekliyor" 120 × 8 = 960 (ücret sabit). Cari: 0.
- Çarşamba proses ücreti 9 ₺ yapıldı; perşembe T-2: 80 çift → 80 × 9 = 720. T-1 hâlâ 8 ₺.
- Salı P'ye 500 ₺ avans verildi (ödeme makbuzu M-1) → cari: borç 500.
- Cuma haftalık hakediş H-1 (T-1 + T-2):

| Satır | Tutar |
|---|---|
| Brüt hakediş | 960 + 720 = 1.680 |
| Kesinti — neden "Hatalı iş", açıklama "10 çift yeniden yapıldı" | −80 |
| **Net hakediş** (onayda cariye alacak) | **1.600** |
| Avans mahsubu — M-1 | −500 |
| **Kalan ödenecek** | **1.100** |

- Muhasebe onayıyla kesin → cari: alacak 1.600, önceki borç 500 → bakiye 1.100 (kalan ödenecekle aynı; mahsup cariye satır yazmadı).
- M-1'i ikinci bir hakedişte yeniden mahsup etme denemesi → ret ("M-1: 500 / 500 eşleştirilmiş"). Bölünmüş kullanım geçerlidir:
  H-1'de 300 mahsup edilseydi, kalan 200 sonraki H-2'ye bağlanabilirdi; 300 + 200 = 500'ü aşan her mahsup reddedilir.
- H-1 kesinken T-1 yeniden hakedişe eklenmek istenirse ret ("hakedişe alınmış: 120 / 120").
- Pazartesi 1.100 ödeme (M-2), H-1'e eşleştirilir → H-1 kalan ödenecek 0, cari bakiye 0.

### 3.11 Mamul ambalajı ve otomatik çeki listesi (kullanıcı talebi Ç)

**Kullanıcı talebi (özet):**
- Model kartında ambalaj tanımları: **ayakkabı kutusu** (en × boy × yükseklik cm, boş kutu ağırlığı, kutudaki çift); **asorti koli**
  (ölçüler, boş koli ağırlığı, içindeki kutu / çift sayısı, beden dağılımı); **mamul net ağırlığı** (model varsayılanı, renk / bedene göre
  farklıysa varyantta). Bir modelde birden çok kutu ve koli seçeneği; varsayılan seçilebilir.
- Sevkiyat hazırlanırken seçilen model, renk, beden ve miktardan koli dağılımı önerilir. Tam asortiye uymayan miktar için eksik koli ya
  da farklı paketleme açıkça gösterilir; sistem olmayan ürünü tamamlamaz.
- Çeki listesinde her fiziksel koli ayrı numarayla: içerik (model, renk, beden dağılımı, toplam çift), ölçüler, net ağırlık, brüt ağırlık
  (mamuller + iç kutular + dış koli + ek ambalaj), hacim (m³). Sonda toplam koli, çift, net / brüt ağırlık ve m³.
- Hesaplanan ağırlık "tahmini", tartılan "ölçülen" — ayrı.
- Kullanıcı koli içeriğini ve paketlemeyi doğrular; çeki listesi onaylanan dağılımdan oluşur. İkinci stok çıkışı yaratmaz, sevk belgesine
  bağlıdır. Ambalaj ölçüleri sonradan değişse de eski çeki listesi değişmez.
- Boş kutu ve boş koli ağırlıkları ayrı tutulur; iç kutuların ağırlığı brüte iki kez eklenmez.

**Bugün (koddan).**
- Fiziksel koli kaydı var (`092-koliler`): K- sıralı numara, içerik `kalemler` (ürün / renk / beden / adet), `siparisId`, durum
  "Hazır" / "Sevk edildi", sevkte `sevkFisNo`. Koli kurmak **stok hareketi yazmaz**; sevkte satış fişi stoğu düşürür, koli "Sevk
  edildi"ye geçer; fiş geri alınınca koli yeniden "Hazır" olur (`079-fisgerial`).
- Kolide ölçü, ağırlık, hacim YOK; çeki listesi YOK. İrsaliyedeki koli sayısı elle ya da okutulan koli sayısından (`239`).
- Ayakkabı kutusu bugün bir **ambalaj hammaddesi**: reçetede satır, siparişte kalem bazında seçilir, üretimde reçeteyle tüketilir
  (R16 / KR099). Boyut yalnız ad olarak ("Büyük Boy"), ölçü ve ağırlık yok.

**Model kartı — ambalaj tanımları** (3.5a / 3.5b ile tek yapı; ayrı ikinci "koli" kavramı açılmaz):

| Tanım | Alanlar | Kural |
|---|---|---|
| Ayakkabı kutusu (`mamul_kutu`) | ad, en × boy × yükseklik (cm), **boş kutu ağırlığı** (g), kutudaki çift (çoğu 1), varsayılan, aktif; isteğe bağlı: hangi kutu hammaddesine karşılık geldiği | Birden çok kutu tanımı; biri varsayılan. Hammadde bağı yalnız bilgi: kutu tüketimi bugünkü gibi üretimde reçeteyle olur, çeki listesi kutu tüketmez. |
| Koli (`urun_koli`, 3.5a'daki tanımın genişlemesi) | ad, tür (*asorti* sabit dağılım · *tek beden* iç miktar · *serbest* kapasite), en × boy × yükseklik, **boş dış koli ağırlığı** (yalnız karton), **ek ambalaj** (dolgu, poşet, bant; g, isteğe bağlı), iç kutu tanımı + kutu sayısı ya da kutusuz, beden dağılımı (asorti), varsayılan | Asorti: dağılım toplamı = koli çifti; kutulu ise koli çifti = kutu sayısı × kutudaki çift (tutmazsa kayıt reddedilir). Serbest: içerik sevkte elle, yalnız kapasite (kutu ya da çift) sınırı. Satış birimi kolisi (3.5a) ile aynı tanımdır. |
| Mamul net ağırlığı | Model varsayılanı + varyant (renk / beden) üstüne yazar | 3.5b'deki `net_agirlik_g` ile **aynı alan** (mamul için de geçerli). Varyant → model → yok; yoksa o koli için ağırlık "hesaplanamadı" görünür, uydurulmaz. |

**Ağırlık ve hacim — her bileşen bir kez:**

| Değer | Formül |
|---|---|
| Net | Σ (koli içindeki her varyantın çifti × o varyantın net ağırlığı) |
| İç kutular | kutu sayısı × boş kutu ağırlığı (kutusuz kolide 0) |
| Dış koli | boş dış koli ağırlığı (yalnız karton) |
| Ek ambalaj | koli tanımındaki ek ambalaj |
| **Tahmini brüt** | net + iç kutular + dış koli + ek ambalaj |
| Hacim | en × boy × yükseklik ÷ 1.000.000 (m³) — yalnız dış koli; iç kutu hacmi eklenmez |

- Çift sayımı önleme: kartta "boş koli ağırlığı" yalnız dış kartondur, iç kutular DAHİL DEĞİLDİR (alanın yanında yazar). "Toplam dara"
  diye tek bir alan girilmez; sunucu brütü yalnız bileşenlerden hesaplar.
- Mal kabulündeki dara (3.5b) aynı bileşenlerden türer: mamul kolisi kabulünde dara = iç kutular + dış koli + ek ambalaj.

**Sevkiyatta öneri:**
1. Girdi: sevk belgesinin (satış fişi / irsaliye taslağı) model × renk × beden miktarları. Siparişe bağlı **hazır koliler** (092) olduğu gibi
   öneriye girer; öneri yalnız kalan miktar için yapılır.
2. Her model × renk için varsayılan koli (ya da satış satırında seçilen koli birimi, 3.5a):
   - asorti: tam koli sayısı = en küçük ⌊bedendeki miktar ÷ dağılımdaki adet⌋;
   - tek beden: ⌊miktar ÷ iç miktar⌋.
3. Kalan (tam asortiye uymayan) miktar beden beden **açıkça** gösterilir ve kullanıcı seçer:
   - *eksik koli* — aynı koli tanımı, içinde yalnız gerçekten olan çiftler; eksik bedenler "eksik" olarak listelenir;
   - *farklı paketleme* — başka koli tanımı (tek beden, serbest);
   - *bu sevkte gönderme* — miktar sevk belgesinden çıkarılır (sevk belgesi değişir, çeki değil).
4. Sistem hiçbir koliyi olmayan ürünle tamamlamaz; stokta ya da sevk belgesinde olmayan çift koliye girmez.
5. Öneri basit ve öngörülebilirdir (varsayılan koli önce, sonra kalan); ilk sürümde "en az koli" eniyilemesi yok.

**Doğrulama ve onay:**
- Kullanıcı öneriyi düzenler (koli ekle / çıkar, içerik taşı, tanım değiştir) ve onaylar.
- **Denklik (sunucu):** çeki listesindeki bütün kolilerin varyant bazında toplamı = bağlı sevk belgesinin miktarı. Tutmazsa onay reddedilir,
  fark varyant bazında gösterilir. Kutulu kolide çift, kutu kapasitesine tam oturmalı.
- Onayla koli numaraları sunucuda verilir (bugünkü K- sırası); her koli fiziksel koli kaydıdır (092 kaydı bu yapıya geçer).
- Onaylanan çeki listesi: ölçüler, boş ağırlıklar, net ağırlıklar, dağılım ve tanım adları **kopya** olarak saklanır; kart sonradan
  değişse de eski liste değişmez.

**Tahmini ve ölçülen ağırlık:**
- Her kolide iki ayrı alan: *tahmini brüt* (hesaplanan) ve *ölçülen brüt* (tartılarak girilen; tartan kullanıcı, zaman). Biri ötekinin
  yerine yazılmaz.
- Ölçülen ağırlık onaydan sonra da girilebilir (içeriği değiştirmez; işlem ayrıntısında görünür).
- Toplamlar ayrı: tahmini toplam (bütün koliler); ölçülen toplam yalnız ölçülen kolilerden, "ölçülen: 7 / 10 koli" diye. İkisi
  karıştırılıp tek toplam yapılmaz.
- Tahmini ile ölçülen arasındaki fark koli bazında gösterilir; ilk sürümde kapı yok, yalnız uyarı (sınır olarak 3.5b'deki ürün sapma
  sınırı kullanılır).

**Ambalaj malzemesinin stok hareketi (kullanıcı kararı S10 = b).**

Kullanıcı kararı:
- Koli tanımına dış karton ve takip edilen ek ambalajların stok kartları, miktarları ve kaynak deposu bağlanır.
- Koli hazırlama kesinleşince ambalaj tüketim fişi oluşur.
- Çeki listesi onayı ve sevkiyat aynı ambalajı tekrar düşmez.
- Ayakkabı kutusu üretimde tüketilmişse paketlemede yeniden düşmez.
- Hazır koli başka sevke bağlanınca yeni ambalaj tüketimi oluşmaz.
- Sevk iptali kartonu kendiliğinden stoğa döndürmez: koli hâlâ paketliyse tüketim geçerlidir. Koli sökülürse kullanılabilir ambalaj iade
  fişiyle döner; kullanılamayan ambalaj tüketilmiş kalır.
- Sonuç: mamul, ayakkabı kutusu ve dış koli ayrı ayrı, yalnız bir kez stok hareketi görür.

| Malzeme | Nerede ve ne zaman düşer | Bir kez kuralı (sunucuda) |
|---|---|---|
| Mamul | Yalnız sevk belgesinin (satış fişi) stok satırlarıyla. Koli kurmak, çeki onayı mamul stoğunu değiştirmez (bugünkü gibi). | Satış fişi kuralları (3.3 "var"). |
| Ayakkabı kutusu | Üretimde, reçete satırıyla (bugünkü R16 / KR099 düzeni). | Koli tanımının ambalaj bağına, reçetesinde kutu satırı olan modelin kutu hammaddesi **eklenemez** (kayıtta ret). Reçetesinde kutu olmayan model için kutu paketleme bağına eklenebilir; ama aynı modelde kutu iki yerde birden tanımlanamaz. |
| Dış karton, takip edilen ek ambalaj (bant, poşet, dolgu …) | **Koli hazırlama kesinleşince** AMB fişiyle, kolinin tanımındaki ambalaj bağından: miktar × 1 koli, tanımdaki kaynak depodan. | AMB fiziksel koli kimliğine bağlıdır. Hazırlamadaki **ilk** tüketim koli başına bir kez yazılır, tekrar yazılamaz. Sonradan gerçekten eklenen ambalaj (ör. ek bant) **ilave** AMB olarak, koliye bağlı ayrı satırla kaydedilebilir. Çeki onayı, sevk, sevkin iptali ya da kolinin başka sevke bağlanması hiçbir AMB yazmaz. |
| Takip edilmeyen ek ambalaj | Hiç düşmez; yalnız ağırlığı brüte girer. | — |

**Koli yaşam döngüsü:**

| Durum | Nasıl girilir | Ambalaj etkisi |
|---|---|---|
| *Taslak* | Sevk önerisi ya da elle koli kurma; içerik düzenlenebilir | Yok |
| *Hazırlandı* | Kullanıcı koli hazırlamayı kesinleştirir (önceden kurulan hazır koli için de, sevk önerisiyle kurulan koli için de ayrı "Koliyi hazırla" işlemi). Çeki onayı bunu yapmaz; çeki ancak bütün kolileri *hazırlandı* olunca onaylanabilir. | **İlk AMB bir kez** |
| *(herhangi, sökülmemiş)* — ilave | Kullanıcı koliye sonradan gerçekten ambalaj ekler ("İlave ambalaj": malzeme, miktar, kaynak depo, neden) | **İlave AMB**, koliye bağlı ayrı satır; ilk AMB'yi değiştirmez |
| *Sevk edildi* | Koli bir sevk belgesine bağlanıp sevk kesinleşir | Yok |
| *Hazırlandı* (yeniden) | Sevk iptal edilir (M2) ya da koli sevkten çıkarılır; koli paketli durur | Yok; AMB geçerli kalır |
| *Başka sevke bağlı* | Hazır koli başka sevk belgesine bağlanır | Yok |
| *Söküldü* | Kullanıcı koliyi söker; her ambalaj satırı için "kullanılabilir miktar" girer | Kullanılabilir kısım **AMİ** ile döner (varsayılan depo: AMB'nin kaynak deposu); malzeme başına iade ≤ o koliye yazılan ilk + ilave tüketim; kalanı tüketilmiş kalır, ayrıca fiş yazılmaz. Mamul stoğu değişmez (koli zaten stok yazmamıştı). |

- Paketli koli içinde içerik düzeltmesi (aynı karton, sevk edilmeden) yeni tüketim yazmaz; içerik değişikliği koli kaydında izlenir.
  Karton değişiyorsa söküm + yeni koli yoluyla gider (eski karton AMİ ya da tüketilmiş, yeni karton yeni AMB).
- Kaynak depoda yeterli ambalaj yoksa koli hazırlama kesinleşmez ve eksik ambalaj depo bazında gösterilir (bütün tüketim fişleriyle aynı
  kural, 3.3). Başka depodan sessizce düşülmez (karar D); depo hazırlamada açıkça değiştirilebilir.
- Geçiş: yeni modelden önce kurulmuş hazır koliler için geriye dönük AMB yazılmaz; "ambalaj tüketimi geçiş öncesi" işaretiyle görünür.
- Ambalaj maliyeti: AMB tüketimi 3.8'deki yöntemle değerlenir; koli → sevk belgesi bağıyla sevkin ambalaj maliyeti raporlanabilir.

**Stok ve sevk belgesiyle bağ:**
- Çeki listesi **stok hareketi yazmaz**; mamul stoğu yalnız sevk belgesinin (satış fişi) kendi stok satırlarıyla düşer. Ambalaj tüketimi
  çekiye değil fiziksel koliye bağlıdır (yukarıda).
- Her çeki listesi tek bir sevk belgesine bağlıdır. Sevk belgesi kesinleşmeden önce liste serbestçe düzeltilebilir; sevk kesinleştikten
  sonra içerik değişikliği yalnız sevk düzeltmesiyle (iade / ek sevk) olur ve yeni çeki sürümü açılır. Eski sürüm silinmez.
- Sevk belgesi iptal edilirse (M2) çeki listesi "iptal" işaretlenir; koliler bugünkü gibi yeniden "Hazır" olur; ambalaj tüketimi geri
  alınmaz (koli paketli).
- İrsaliyedeki koli sayısı, onaylı çeki listesi varsa ondan gelir (elle değil).
- Çeki listesinde fiyat ve tutar yoktur (3.9); depo personeli görür ve yazdırır.

**Örnek.** Model ND06 · Kırmızı.
- Kutu "K1": 32 × 20 × 12 cm, boş 250 g, 1 çift.
- Koli "A" (asorti, 12 × K1): 60 × 40 × 36 cm, boş dış koli 900 g, ek ambalaj 100 g; dağılım 37: 2, 38: 2, 39: 3, 40: 3, 41: 2.
- Koli "S" (serbest, en çok 4 × K1): 40 × 30 × 14 cm, boş 400 g.
- Net ağırlık (varyant): 37: 190 g, 38: 195 g, 39: 200 g, 40: 205 g, 41: 210 g.

Sevk: 37: 5, 38: 4, 39: 7, 40: 6, 41: 4 = 26 çift. Tam koli = min(⌊5/2⌋, ⌊4/2⌋, ⌊7/3⌋, ⌊6/3⌋, ⌊4/2⌋) = 2 → 24 çift.
Kalan: 37: 1, 39: 1 (2 çift) — ekranda "tam asortiye uymayan 2 çift"; kullanıcı Koli S'yi seçer (eksik Koli A da seçilebilirdi:
"eksik 38: 2, 39: 2, 40: 3, 41: 2 — 10 çift", içi doldurulmaz).

| Koli | İçerik | Ölçü (cm) | Net | İç kutular | Dış koli + ek | Tahmini brüt | Hacim |
|---|---|---|---|---|---|---|---|
| K-1 | A: 37·2, 38·2, 39·3, 40·3, 41·2 = 12 | 60×40×36 | 2,405 kg | 12 × 0,250 = 3,000 | 0,900 + 0,100 | **6,405 kg** | 0,0864 m³ |
| K-2 | aynı = 12 | 60×40×36 | 2,405 kg | 3,000 | 1,000 | **6,405 kg** | 0,0864 m³ |
| K-3 | S: 37·1, 39·1 = 2 | 40×30×14 | 0,390 kg | 2 × 0,250 = 0,500 | 0,400 | **1,290 kg** | 0,0168 m³ |
| **Toplam** | **3 koli · 26 çift** | | **5,200 kg** | | | **14,100 kg** | **0,1896 m³** |

- Ölçülen: K-1 tartıldı 6,52 kg (tahmini 6,405, +%1,8 → uyarı); ölçülen toplam "6,52 kg · 1 / 3 koli".
- Hatalı tanım örneği: boş koli ağırlığı 3,9 kg girilseydi (kutular dahil sanılarak) her koliye 3 kg fazla eklenirdi; alan açıklaması
  ve "kutulu kolide boş koli ağırlığı kutu toplamından büyük" uyarısı bunu yakalamaya yöneliktir.
- Denklik: koliler 37: 5, 38: 4, 39: 7, 40: 6, 41: 4 = sevk belgesi → onay kabul; stok yalnız satış fişinden −26.
- Sonradan Koli A'nın ölçüsü 60 × 40 × 38 yapılırsa bu liste değişmez (kopya).

Ambalaj (S10): Koli A'ya "Karton 60×40×36" 1 adet + "Koli bandı" 2 m, Koli S'ye "Karton 40×30×14" 1 adet + bant 1 m bağlı; kaynak
Ortak Depo; dolgu kağıdı takip edilmiyor (yalnız 100 g ağırlık). Kutu K1 ND06'nın reçetesinde var → paketleme bağına eklenmedi.

| Olay | Ambalaj fişi | Ortak Depo etkisi |
|---|---|---|
| Koli hazırlama kesinleştirildiğinde (K-1, K-2, K-3 *hazırlandı*) | AMB-1 (K-1), AMB-2 (K-2), AMB-3 (K-3) — ilk | Karton A −2, Karton S −1, bant −5 m |
| Çeki onayı | yok | — |
| Sevk SF-… kesinleşir | yok | — |
| Sevk iptal edilir; koliler paketli | yok | — (AMB'ler geçerli) |
| K-1 ve K-2 başka müşterinin sevkine bağlanır | yok | — |
| K-1 yükleme öncesi yırtıldı, 1 m bant daha sarıldı ("İlave ambalaj") | AMB-4 (K-1) — ilave | bant −1 m |
| K-3 sökülür: karton sağlam, bant kullanılamaz | AMİ-1 (K-3'ün AMB-3'üne bağlı): Karton S +1 | Karton S +1; bant 1 m tüketilmiş kalır |
| K-1 hazırlama ikinci kez kesinleştirilmek istenir (ör. yanıt kaybıyla yeniden gönderim) | ilk AMB tekrar yazılmaz: aynı istek kimliği ilk sonucu döner, farklı istekte sunucu reddeder ("K-1 zaten hazırlandı") | — |

**Bilerek kapsam dışı (ilk sürüm):** palet / konteyner yerleşimi, "en az koli" eniyilemesi, taşıyıcı sistemlerine veri gönderme (dışarıya
veri gönderen entegrasyon yok), koli etiket tasarımının değişmesi (bugünkü etiket korunur).

## 4. Değişmez kurallar ve denklikler

Her varyant için (sunucu her işlemde denetler; denetim sorgusu defterden yeniden ölçer):

Bütün miktarlar ana stok biriminde (3.5).

1. Depoda(depo) ≥ 0 · Ustada(personel, atama) ≥ 0 · tahsis(ihtiyaç, depo) ≥ 0 · yolda bağı(ihtiyaç, alış kalemi) ≥ 0.
2. Her depo için Σ tahsis(·, depo) ≤ Depoda(depo) → o deponun serbesti ≥ 0. **Aynı stok iki işe ayrılamaz; bir deponun ayrılmışı başka
   deponun malıyla karşılanmış sayılmaz.**
3. **Usta (personel, atama):** başlangıç + alınan (UST) + aktarım girişi (AKT) = tüketim + fire + iade (İAD) + aktarım çıkışı (AKT) + kalan.
   "Başlangıç" yalnız geçişteki açılış içindir; olağan işte 0.
4. **Tahsis (ihtiyaç, depo):** ayrılan (AYR) + kabulden dönen (ALG) + iadeden dönen (İAD, hedef bu ihtiyaç) + devir girişi (DEV)
   + transfer girişi (TRF) = ustaya aktarılan (UST) + serbest bırakılan (ÇÖZ) + devir çıkışı (DEV) + transfer çıkışı (TRF) + kalan.
   Bir ihtiyacın depolar üzerinden toplamında TRF girişi = TRF çıkışı (taşıma bağı değiştirmez).
5. **Yolda bağı (ihtiyaç, alış kalemi):** bağlanan (YOL +) = kabulde tahsise dönen (ALG) + bağ çözülen (YOL −; alış iptali / azaltma) + kalan.
6. **Yolda ↔ depo:** her alış kalemi için Σ yolda bağı kalanı ≤ kalemin kabul edilmemiş miktarı. ALG'de bağlı pay aynı fişte yolda bağından
   düşer ve tahsise girer; ayrı ayrı yazılamaz.
7. **Eksik(ihtiyaç)** = max(0, ihtiyaç − [tahsis kalan + yolda bağı kalan + bu adımın işlerinde (tüketim + fire + ustada kalan)]).
   Bir mal köşeli parantezdeki terimlerden yalnız birindedir (kural 1–6), bu yüzden aynı ihtiyacı iki kez karşılayamaz.
8. Toplam fiziksel = Σ Depoda + Σ Ustada. AYR / ÇÖZ / DEV / YOL / TRF / UST / İAD / AKT bunu değiştirmez; TÜK ve satış azaltır; ALG,
   mamul girişi ve sayım fazlası artırır. TRF satırı için: A çıkışı = B girişi (aynı varyant, aynı ana miktar, aynı fiş).
9. **Birim:** her satırda ana miktar = girilen × kayıtlı katsayı; bakiye ve denklikler yalnız ana miktarla. Girilen > 0 ⇒ ana miktar > 0.
10. **Depo:** pasif depoya satır yazılmaz; hareketi olan depo silinmez.
11. **Stok ↔ mali:** AYR / ÇÖZ / DEV / YOL / UST / AKT / TRF / TÜK / İAD fişine mali fiş bağlanamaz. Kesin `car_hareket` yalnız kesin mali
    fişten doğar; bekleyen talep cariye satır yazmaz. Stok satırında tutar sütunu yok; değer taşıyan her stok satırının maliyet bağı
    vardır (3.8) — bağsız değerli giriş olmaz (açılış ve sayım fazlası dahil: maliyeti "açılış değeri" ya da "değersiz, muhasebe
    belirleyecek" olarak AÇIKÇA işaretlenir).

---

## 5. Geri alma — kaynak bağıyla

Geri alma = işlem grubunun fişlerinin iptali (satırlar iptal işaretli; ters satır yok). Toplam bakiye yeterli olsa bile **bir fişin artıran
satırı sonraki geçerli bir fişi beslemişse** o fiş geri alınamaz:

- Fiş X'in her artıran satırı için: `stk_kaynak_bag`'de bu satırdan beslenen **geçerli** azaltan satır varsa → ret. İleti o satırların
  fişlerini ve işlem gruplarını sayar ("UST-1 geri alınamaz: TÜK-1, AKT-1, İAD-1 bu malı kullandı").
- Fiş X'in azaltan satırlarının bağları iptalle serbest kalır (beslediği giriş yeniden açılır).
- Sıra her zaman sondan başa; sunucu yalnız engelleyenleri listeler, kendiliğinden zincirleme geri almaz.
- Geri alınan değerler fişin KAYITLI satırlarıdır; bugünkü reçeteden yeniden hesaplanmaz.

Neden toplam yetmez: U1'in aynı işine sonradan ek UST-7 ile 12 desi Deri verildiyse U1·İ1 bakiyesi 12'dir; toplam kontrolü UST-1'in (12)
iptaline izin verirdi, oysa UST-1'in malı TÜK-1 ile tüketilmişti. Kaynak bağı UST-1'in girişini TÜK-1'e bağladığı için ret doğru verilir.

Depo düzeyinde de bağ tutulur (10.2): ALG'nin girdiği mal sonra ustaya verildiyse ALG iptali UST'yi listeler.

---

## 6. Kilit sırası ve eski işlemlerle birlikte çalışma

**Bugünkü ortak sıra (208 dosyasının başlığından, doğru aktarım):**
`[istek danışma kilidi] → sipariş (danışma + satır) → kalem (kimlik sırası) → ÜRETİM satırı → atama / kasa / fiş → rezervasyon (kimlik
sırası) → değişiklik sayacı`. Üretim satırı kapıdır; aynı üretime dokunan iki işlem orada sıraya girer. (1. sürümdeki "208'in devamı:
istek → üretim → atama → bakiye" yazımı sipariş ve kalemi atlıyordu — yanlıştı.)

**Yeni sıra (öneri):**
`[istek danışma] → sipariş → kalem (satış ve alış; kimlik sırası) → üretim → adım / atama (kimlik sırası) → kasa / fiş → TANIM satırları
(ürün, depo; kimlik sırası; hareket yazanlar PAYLAŞIMLI, kart / depo düzenleyenler ÖZEL kilit) → bakiye satırları: depo (depo, varyant
sırası) → usta (personel, atama, varyant) → tahsis (ihtiyaç, depo, varyant) → yolda (ihtiyaç, alış kalemi) → [eski] rezervasyon →
değişiklik sayacı`.

Mali taraf: "kasa / fiş" aşamasında sıra hep **stok fişi → (fason) hakediş → bağlı mali fiş / talep → cari satırları → kasa**. Muhasebe onayı ve mali iptal
de bu sırayı izler: onay işlevi önce bağlı stok fişini (paylaşımlı), sonra talebi kilitler. Böylece "stok fişini iptal et" (stok fişi →
talep) ile "talebi onayla" aynı yönde sıraya girer; onay iptal edilmiş stok fişini görürse durur.

Tanım satırlarının yeri neden burada: ana birimi değiştirme (ürün satırı, özel) ile ilk hareket, ve depoyu pasife alma (depo satırı, özel) ile
o depoya hareket aynı anda gelirse biri ötekini bekler; pasife alma denetimi bakiye satırlarını tanım kilidinden SONRA okur, hareket
yazan da bakiyeye tanım kilidinden sonra girer → aynı yön. TRF iki depo bakiyesini (A, B) kimlik sırasıyla kilitler, yön (A → B ya da
B → A) sırayı değiştirmez. Dönüşüm katsayısı satırı kilitlenmez: fiş okuduğu katsayıyı saklar; istemcinin beklediği katsayıyla uyuşmazsa
ret (bayat katsayı) — sessiz yeni katsayı yok.
Yolda bağının sahibi alış kalemi zaten "kalem" aşamasında kilitlenir; bakiye satırı ayrıca kilitlenir ama sıra hep sonda.

**Eski işlemlerle birlikte — sorun:** bakiye tetikleyicisi eski yollara yeni bir kilit ekler. 206'daki `fis_iptal_rez` rezervasyonu
`fis_iptal_toplu`'dan (hareket iptali → bakiye) ÖNCE kilitler; 210 teslim yolu (`fis_kes_rez`) ise hareketi (bakiye) yazıp rezervasyonu
SONRA kilitler. Aynı siparişin iki ayrı üretiminde biri teslim, öbürü teslim iptali yaparsa bu iki eski yol arasında **yeni** bir ters çift
doğar (üretim kapısı ayrı olduğu için korumaz). Yalnız tabloya sıra yazmak bunu çözmez.

**Öneri (10.2):**
1. **Model sürümü üretim başına** (`uretim.malzeme_modeli` 1 = eski, 2 = yeni). Eski üretim işlevleri sürüm 2'yi, yeni işlevler sürüm 1'i
   açık iletiyle reddeder. Bir işlem iki modelin üretim tablolarına birlikte dokunmaz.
2. **Eski üretim yolları kesim günü kapanır** (bütün sürüm 1 üretimler o gün kapalı — hepsi deneme; bölüm 9). Böylece rezervasyon ↔ bakiye
   ters çifti canlıda hiç oluşmaz. Gölge dönemde (deneme projesi) bakiye tetikleyicisi yalnız sürüm 2 fişlerine uygulanır.
3. **Kalan eski yollar** (satış / alış / açılış `fis_kes`, onların `fis_iptal` / `fis_iptal_toplu`'su, sipariş iptali `fis_bag_coz`):
   - hareket yazarken fiş kilidinden sonra bakiyeye girerler → yeni sırayla uyumlu;
   - `fis_bag_coz` yalnız bağ alanlarını değiştirir; bakiye tetikleyicisi yalnız miktar / iptal / konum değişince çalışır → bakiye kilidi almaz;
   - eski alış rezervasyonu (jsonb) kesimde salt okur olur.
4. **Ölçüm (uygulama aşamasında, 208 gibi pencere genişletilerek):** UST ↔ AYR (aynı varyant serbesti) · UST ↔ satış çıkışı · TÜK ↔ AKT
   (aynı usta-iş) · ALG ↔ UST (aynı tahsis) · TRF ↔ TRF ters yön (A → B / B → A) · TRF ↔ UST ve TRF ↔ AYR (aynı depo) ·
depo pasife alma ↔ o depoya hareket · ana birim değişikliği ↔ ilk hareket · katsayı değişikliği ↔ fiş · stok fişi iptali ↔ muhasebe
onayı (aynı talep) · teslim geri alma ↔ tahakkuk ödemesi · geri alma ↔ sonraki fiş (kaynak bağı) · İAD ↔ geri alma · sipariş iptali (ÇÖZ) ↔ UST ·
   üretim iptali ↔ Teslim Al · kalan eski yollar ↔ yeni yollar. Her çift iki sırayla; ölçülmeden "kilitlenme yok" denmez.

---

## 7. Tek örnek: kısmi mal kabulü, iki ustaya bölünmüş iş, sonradan iade ve aktarım

Depolar ve birimler (karar D ve B; her malzeme varsayılan deposunda): **Kesimhane Deposu** — Deri (ana birim desi), Astar (desi).
**Taban Deposu** — Taban (ana birim çift; alış birimi koli, ürüne özgü 1 koli = 6 çift; genel 1 çift = 2 adet). **Ortak Depo** — İplik
(bobin), Sünger (m), Yapıştırıcı (ana birim kg, 3 ondalık; reçete ve tüketim gram, genel 1 kg = 1.000 g), Kutu (adet). **Mamul Deposu** —
Bot (çift). Aşağıda "D1" malzemenin kendi deposu demektir; her malzeme tek depoda durduğu için sayılar o deponun sayılarıdır. Depolar arası
transfer ve birim çevirimleri 7b'de, aynı örneğin üstünde.

Sipariş SAT-A kalemi K1: "Bot" 10 çift. Üretim **Ü1**, adımlar **A1 Kesim · A2 Saya · A3 Kalfa · A4 Montaj · A5 Ambalaj**.

| İhtiyaç | Adım | Malzeme | Reçete / çift | İhtiyaç |
|---|---|---|---|---|
| İH1 | A1 | Deri Kahve (desi) | 2 | 20 |
| İH2 | A1 | Astar (desi) | 1.5 | 15 |
| İH3 | A2 | İplik (bobin) | 0.1 | 1 |
| İH4 | A3 | Sünger 4 mm (m) | 0.05 | 0.5 |
| İH5 | A4 | Taban (çift) | 1 | 10 |
| İH6 | A4 | Yapıştırıcı (kg; reçetede 20 g) | 0.02 | 0.2 |
| İH7 | A5 | Kutu (adet) | 1 | 10 |

Başlangıç D1: Deri 50 (25'i SAT-B'ye ayrılmış), Astar 10, İplik 3, Sünger 0.5, Taban 0, Yapıştırıcı 1, Kutu 20.

**1 — Üretime başlat** (grup G1): 7 ihtiyaç satırı + AYR-1: İH1 20 · İH2 10 · İH3 1 · İH4 0.5 · İH6 0.2 · İH7 10.
Eksik: İH2 5, İH5 10 (depoda olmayan ayrılmış gösterilmez).

**2 — Satın alma** (G2): ALS-1 kalem AK1 Astar 5 desi (hedef Kesimhane), AK2 Taban **2 koli** (hedef Taban Deposu; kayıtlı katsayı 6 →
12 çift; koli fiyatı 600 → tutar 1.200, çift maliyeti 100). YOL-1: AK1 → İH2 5; AK2 → İH5 10 çift (2 bağsız).

| | Depoda | Ayrıldı (Ü1) | Yolda bağlı | Yolda serbest | Eksik |
|---|---|---|---|---|---|
| Astar | 10 | 10 | 5 | 0 | 0 |
| Taban | 0 | 0 | 10 | 2 | 0 |

**3 — Mal kabul, KISMİ** (G3): Astar 5 tam; Taban 12'nin 6'sı.
- ALG-1: D1 Astar +5; aynı fişte yolda bağı İH2 −5, tahsis İH2 +5.
- ALG-2: **1 koli** girildi → kayıtlı katsayı 6 → Taban Deposu +6 çift; yolda bağı İH5 −6 (bağlı pay önce — 10.2), tahsis (İH5, Taban
  Deposu) +6.

| | Depoda | Ayrıldı | Yolda bağlı | Yolda serbest | Eksik | Kontrol |
|---|---|---|---|---|---|---|
| Astar | 15 | 15 | 0 | 0 | 0 | 15 = 15 + 0 |
| Taban | 6 | 6 | 4 | 2 | 0 | 10 = 6 + 4 |

Yasak olan: kabul depoyu artırıp yolda bağını açık bıraksaydı Taban 6 + 10 = 16 "karşılanmış" görünürdü; ileride gerçek eksik gizlenirdi.

**4 — Kesim iki ustaya bölündü.** Atamalar: **İ1** = (U1, A1, 6 çift), **İ2** = (U2, A1, 4 çift).
- İşi Ver İ1 (G4) → UST-1: Deri 12 (İH1), Astar 9 (İH2).
- İşi Ver İ2 (G5) → UST-2: Deri 8 (İH1) **+ 1 fazla, kaynak: serbest**; Astar 6 (İH2).
- Sonuç: İH1 ve İH2 tahsisi 0. D1 Deri 50 → 29 (SAT-B 25, serbest 5 → 4). D1 Astar 0. U1·İ1: Deri 12, Astar 9. U2·İ2: Deri 9, Astar 6.

**5 — Teslim Al İ1, 6 çift** (G6): TÜK-1 Deri 11.5 + fire 0.3; Astar 8.7. İade onaylanmadı.
U1·İ1 kalan: Deri 0.2, Astar 0.3 → İ1 "teslim alındı · malzeme hesabı açık".

**6 — Aktarım** (G7): U2'nin astarı yetmiyor. AKT-1: U1·İ1 Astar 0.3 → U2·İ2. (Kaynak bağı: AKT-1 çıkışı ← UST-1 Astar girişi.)

**7 — Teslim Al İ2, 4 çift** (G8): TÜK-2 Deri 8.2 + fire 0.4; Astar 6.1.
U2·İ2 kalan: Deri 0.4, Astar 0.2. Kesim adımı: **"Üretim tamamlandı (10 / 10) · malzeme hesabı açık"** — U1: Deri 0.2; U2: Deri 0.4,
Astar 0.2.

**8 — Sonradan iade** (iki gün sonra; G9): İAD-1 U1·İ1 Deri 0.2 → D1; İAD-2 U2·İ2 Deri 0.4, Astar 0.2 → D1. Hedef **serbest** (İH1 / İH2'nin
karşılanmamış ihtiyacı yok). Kesim malzeme hesabı kapanır.

Denklikler (kural 3 ve 4):

| Hesap | Başl. + alınan + akt. giriş | = tüketim + fire + iade + akt. çıkış + kalan |
|---|---|---|
| U1·İ1 Deri | 0 + 12 + 0 = 12 | 11.5 + 0.3 + 0.2 + 0 + 0 = 12 ✓ |
| U1·İ1 Astar | 0 + 9 + 0 = 9 | 8.7 + 0 + 0 + 0.3 + 0 = 9 ✓ |
| U2·İ2 Deri | 0 + 9 + 0 = 9 | 8.2 + 0.4 + 0.4 + 0 + 0 = 9 ✓ |
| U2·İ2 Astar | 0 + 6 + 0.3 = 6.3 | 6.1 + 0 + 0.2 + 0 + 0 = 6.3 ✓ |
| Tahsis İH1 Deri | AYR 20 + ALG 0 + İAD 0 + DEV 0 = 20 | UST 20 + ÇÖZ 0 + DEV 0 + kalan 0 = 20 ✓ |
| Tahsis İH2 Astar | AYR 10 + ALG 5 = 15 | UST 15 + 0 + 0 + 0 = 15 ✓ |

(UST-2'nin 1 desi fazlası serbestten geldiği için İH1 tahsis denkliğine girmez; usta denkliğinde "alınan" içindedir.)

**9 — Saya** (U3, İ3): UST İplik 1 → TÜK 1. **10 — Kalfa** (U3, İ4): UST Sünger 0.5 → TÜK 0.45 + fire 0.05.

**11 — Montaj, malzemenin yarısı gelmişken** (U4, İ5):
- İşi Ver (G12) → UST-5: Taban 6 (İH5 tahsisi 6 → 0), Yapıştırıcı 0.2 (İH6). İH5: tahsis 0, yolda bağlı 4, ustada 6 → eksik 0.
- Teslim Al 6 çift → TÜK Taban 6, Yapıştırıcı **120 g** (× 0.001 → 0.12 kg). Ustada: Yapıştırıcı 0.08 kg.
- Bu arada ürün kartında koli katsayısı 6 → 8 yapıldı (yeni tedarikçi). Mal kabul, 2. parti (G14) → ALG-3: 1 koli, AK2'nin **kayıtlı**
  katsayısı 6 ile +6 çift (yeni katsayı yalnız yeni alış kalemlerine); yolda bağı İH5 −4, tahsis İH5 +4; kalan 2 bağsız → serbest. Yolda: 0.
  ALG-2'nin satırı (6 çift) değişmez.
- Ek İşi Ver (G15) → UST-6: Taban 4 (İH5). Teslim Al 4 çift → TÜK Taban 4, Yapıştırıcı 80 g (0.08 kg). Montaj hesabı kapanır.

**12 — Ambalaj** (U5, İ6): UST Kutu 10 → TÜK 10; mamul girişi Bot 10 çift → **Mamul Deposu** (mamul kartının varsayılanı).

**13 — Kapanış:** bütün ihtiyaç satırlarında tahsis 0, yolda 0, usta 0 → "Üretim tamamlandı · malzeme hesabı kapalı".

| Malzeme | Başl. | Kabul | Tüketim | Fire | Son (kendi deposu) | Ayrılmış | Serbest | İz |
|---|---|---|---|---|---|---|---|---|
| Deri | 50 | 0 | 19.7 | 0.7 | 29.6 | 25 (SAT-B) | 4.6 | 50 − 12 − 9 + 0.2 + 0.4 |
| Astar | 10 | 5 | 14.8 | 0 | 0.2 | 0 | 0.2 | 10 + 5 − 9 − 6 + 0.2 |
| İplik | 3 | 0 | 1 | 0 | 2 | 0 | 2 | |
| Sünger | 0.5 | 0 | 0.45 | 0.05 | 0 | 0 | 0 | |
| Taban | 0 | 12 | 10 | 0 | 2 | 0 | 2 | 6 − 6 + 6 − 4 |
| Yapıştırıcı | 1 | 0 | 0.2 | 0 | 0.8 | 0 | 0.8 | |
| Kutu | 20 | 0 | 10 | 0 | 10 | 0 | 10 | |

**Geri alma örnekleri (adım 8'den sonra):**
- UST-1 → ret: girişleri TÜK-1 (11.5 + 0.3 + 8.7), AKT-1 (0.3), İAD-1 (0.2) tarafından kullanıldı. AKT-1 de ancak TÜK-2 ve İAD-2
  geri alınınca geri alınabilir (U2·İ2 astarında sıra: önce UST-2'nin 6'sı, sonra AKT-1'in 0.3'ü → TÜK-2 6.1 = UST-2 6 + AKT-1 0.1;
  İAD-2 0.2 = AKT-1 0.2).
- İAD-2 → izin: D1'e giren 0.4 Deri / 0.2 Astar henüz hiçbir çıkışı beslemedi; mal U2·İ2'ye döner, hesap yeniden açılır.
- ALG-2 (Taban 6) → ret: tahsis girişi UST-5'i besledi; UST-5 de TÜK'ü.

### 7b — Aynı örnekte depolar arası transfer ve birim çevirimi

Ortak Depo'da Yapıştırıcı 1 kg; AYR-1 İH6'ya 0.2 kg'ı **Ortak Depo'da** ayırdı. Montaj ustası U4 Taban Deposu'nda çalışıyor; yapıştırıcının
oraya taşınması isteniyor (adım 11'den önce, G11).

**TRF-1** (tek fiş, tek sunucu işlemi), satır kaynağı "İH6'nın ayrılmışı", girilen **200 g** (× 0.001 → 0.2 kg):
fiziksel Ortak −0.2, Taban Deposu +0.2; tahsis (İH6, Ortak) −0.2, (İH6, Taban Deposu) +0.2.

| Yapıştırıcı (kg) | Fiziksel | Ayrılmış (İH6) | Serbest |
|---|---|---|---|
| Ortak Depo | 1 → 0.8 | 0.2 → 0 | 0.8 → 0.8 |
| Taban Deposu | 0 → 0.2 | 0 → 0.2 | 0 → 0 |
| **Toplam** | 1 → 1 | 0.2 → 0.2 | 0.8 → 0.8 |

Ayrılmış mal serbest olmadan taşındı; toplam stok, toplam ayrılmış ve İH6'nın karşılanan miktarı değişmedi. Adım 11'deki UST-5
yapıştırıcıyı **Taban Deposu**'ndan, (İH6, Taban Deposu) tahsisinden alır.

**Sunucunun davranışı (izin verilen ve reddedilen):**
- İZİN: aynı TRF satırında kaynak "serbest" seçilip 0.2 kg istenirse, Ortak serbesti 0.8 olduğu için geçer ama İH6'nın ayrılmışını taşımaz; Ortak'ta
  İH6 için 0.2 ayrılmış kalır, Taban Deposu'na gelen 0.2 serbesttir. Kullanıcı hangisini taşıdığını satırda seçer; sistem kendisi seçmez.
- RET: TRF-1'den ÖNCE UST-5'i Taban Deposu'ndan yazmak: Taban Deposu'nda yapıştırıcı 0 → ret; ileti "Ortak Depo'da İH6 için 0.2 kg ayrılmış —
  transfer edin ya da depoyu Ortak Depo seçin". Ortak'tan kendiliğinden düşülmez.
- RET: Ortak Depo'yu pasife almak: fiziksel 0.8 (ve TRF-1'den önce ayrılmış 0.2) → ret, liste.

**Birim çevirimleri (bu örnekte):**

| Satır | Girilen | Katsayı (kayıtlı) | Ana birim | Not |
|---|---|---|---|---|
| ALS-1 / AK2 | 2 koli × 600 = 1.200 | 6 (ürüne özgü) | 12 çift | çift maliyeti 1.200 / 12 = 100 |
| ALG-2 | 1 koli | 6 (AK2'den) | 6 çift | |
| ALG-3 | 1 koli | 6 (AK2'den; kart artık 8) | 6 çift | geçmiş yeniden hesaplanmaz |
| TRF-1 | 200 g | 0.001 (genel) | 0.2 kg | |
| TÜK (Montaj 1) | 120 g | 0.001 | 0.12 kg | |
| Kusurlu taban iadesi (varsayım) | 1 adet | 0.5 (genel: 1 çift = 2 adet) | 0.5 çift | Taban `adim` 0.5 → geçer; `adim` 1 olsaydı ret |
| Alış iadesi (varsayım) | 1 koli, kaynak ALG-2 | 6 (ALG-2'nin kayıtlı) | 6 çift | kartın güncel 8'i değil |
| Geçersiz | 1 kg Deri | — | — | Deri'de kg tanımlı değil (ilişkisiz) → ret |
| Geçersiz | 0.0004 kg yapıştırıcı | 1 | 0.0004 | `ondalik` 3 → ret; en yakın 0 (olmaz) / 0.001 gösterilir |

Son depo görünümü (örnek sonunda):

| Malzeme | Kesimhane | Taban D. | Ortak | Mamul | Toplam | Ayrılmış | Serbest |
|---|---|---|---|---|---|---|---|
| Deri (desi) | 29.6 | — | — | — | 29.6 | 25 (SAT-B, Kesimhane) | 4.6 |
| Taban (çift) | — | 2 | — | — | 2 | 0 | 2 |
| Yapıştırıcı (kg) | — | 0 | 0.8 | — | 0.8 | 0 | 0.8 |
| Bot (çift) | — | — | — | 10 | 10 | — | — |

(7b ile Yapıştırıcı'nın son yeri değişir: Ortak 0.8, Taban Deposu 0 — Taban Deposu'na gelen 0.2 Montaj'da tükendi. Toplam 0.8, bölüm 7 tablosuyla aynı.)

---

## 8. Kullanım: tek ekran işlemi, arkada bağlı fişler

| Kullanıcı işlemi | Aynı işlem grubunda yazılanlar |
|---|---|
| Üretime başlat | adımlar (`uretim_adim`), ihtiyaç satırları, AYR (onay ekranında önerilen miktarlar) |
| Alışa bağla | YOL (+); alış iptali / azaltma YOL (−) |
| Mal kabul | ALG (bağlı payın yolda → tahsis dönüşümü aynı fişte); fatura aynı anda girilirse bağlı alış mali fişi, girilmezse satırlar "fatura bekliyor" (3.7) |
| Satış sevkiyatı (irsaliye) | satış çıkışı; fatura aynı anda ya da sonra, birden çok irsaliye tek faturada (S2, 3.7) |
| Fatura düzenle (mali yetki) | seçilen irsaliye / mal kabul satırları → alış / satış mali fişi + cari (onay kuralı S1) |
| Fason teslim / sevk / iade (üretim personeli) | iş teslim irsaliyesi / sevk irsaliyesi / iade irsaliyesi — arkada Teslim Al / UST / İAD stok fişleri; mali kayıt yok |
| Fason hakedişi hazırla / onayla (mali yetki) | 3.10: seçilen teslim satırları → hakediş taslağı → onayda bağlı tahakkuk + cari alacak |
| Fasoncuya ödeme (mali yetki) | ödeme makbuzu (kasa / banka); hakedişi değiştirmez |
| Muhasebe onayı / reddi (mali yetki) | talep → kesin mali fiş + cari satırları; ya da "reddedildi" |
| İşi Ver | atama + UST (fazla satırı kaynağıyla) — mali kayıt yok |
| Teslim Al | STOK: üretim teslimi (proses ilerlemesi, son adımda mamul girişi) + TÜK (fire satırları) + yalnız kullanıcının "geldi" dediği İAD. Fasoncuda belge adı "iş teslim irsaliyesi"; teslim satırları "hakediş bekliyor". **Cari kaydı yok** (F1). |
| İade al (sonradan) | İAD (hedef: aynı ihtiyaç ya da serbest) |
| Aktar (usta / iş arası) | AKT |
| Depolar arası transfer | TRF (satır başına kaynak: serbest ya da ihtiyacın ayrılmışı) |
| Depo ekle / adını değiştir / pasife al | Tanım işlemi; pasife almada 3.4 denetimi aynı işlemde |
| Malzeme hesabını kapat | kalan için İAD / AKT / fire (kullanıcı seçer) + kalan tahsis için ÇÖZ |
| Sipariş iptali | bütün ÇÖZ + YOL (−) + ustadaki malın listesi (kendiliğinden kapanmaz) |
| Geri al | işlem grubunun stok fişleri birlikte; bölüm 5 denetimi + bağlı mali fişler için 3.6 tablosu |

Biri yazılamazsa grubun hiçbir fişi yazılmaz (tek sunucu işlemi). "Artan" yalnız önerilir.

**Tek işlem ilkesi (M5).** Üretim personeli tek ekranda tek düğmeye basar ("İşi Ver", "Teslim Al", "İade al"). Arka plandaki stok
fişlerini ve belgeyi (fasonda sevk / iade / iş teslim irsaliyesi) sistem yazar; personel bunları ayrı ayrı açmaz.
- **Bu düğmeler cariye hiçbir şey yazmaz** (F1). Teslim Al, işçilik için yalnız "hakediş bekliyor" teslim satırını oluşturur ve ücreti
  sunucuda dondurur.
- Cari borç ancak yetkili kişinin dönem hakedişini onaylamasıyla doğar (3.10). Maaşlı bölümün cari etkisiz bölüm tahakkuku bugünkü gibi.
- "Teslim Al" yetkisi personele cari yazma, ücret değiştirme, hakediş hazırlama ya da tutar görme yetkisi vermez. Bu ekranlara ücret
  sunucudan hiç gelmez (S4, 3.10).
- Personel ekranında sonuç tek satırdır: "Teslim alındı · İT-… · 2 malzeme fişi · 595 çift hakediş bekliyor". Tutar yoktur.

**İki ayrı durum:** üretim durumu (adet: verildi / kısmi / teslim alındı / tamamlandı) ve **malzeme hesabı** (açık / kapalı) atama, adım ve
üretim düzeyinde ayrı tutulur. Malzeme hesabı ancak o düzeydeki bütün usta bakiyeleri 0 ve (üretim düzeyinde) tahsis / yolda bağları 0 iken
kapanır. Ekran: "Üretim tamamlandı · malzeme hesabı açık — U1: Deri 0.2 desi (İ1, Kesim)".

**Planlama ekranı** — üç görünüm (üretim / sipariş, malzeme, usta), aynı sayılar:

| Soru | Sütun | Açılınca |
|---|---|---|
| Ne gerekiyor? | İhtiyaç | reçete satırı, ihtiyacın tarihi |
| Ne var? | Toplam · depo depo (fiziksel / bu işe ayrıldı / serbest) · Ustada | fiziksel fişler; depo seçicisi |
| Hangi işe ayrıldı? | Bu işe ayrıldı (hangi depoda) | AYR / ÇÖZ / DEV / ALG / TRF; sipariş · üretim · adım · depo |
| Ne eksik? | Eksik — satın alınmalı | kural 7'nin terimleri |
| Ne yolda? | Yolda — bu işe bağlı / Yolda — serbest | alış siparişi, kalem, YOL fişleri |
| Kimde ne kadar? | Ustada (usta · iş · adım) | UST / TÜK / İAD / AKT |
| Ne tüketildi? | Tüketildi · Fire | TÜK; reçeteye göre fark |

"Rezerve", "beklenen serbest", "kullanılabilir" etiketleri kalkar. Sayılar ana stok biriminde; satırda işlem birimi seçilebilir (gösterim çevirimi, kayıt değil).

---

## 9. Deneme verileri, 217 sınıflaması ve geçiş (onaysız sıfırlama YOK)

**217 (2. sürüm) üç grup** — sorgu karar vermez; ADAY satırları tek tek incelenir:

| Grup | Kod | Ne | Neden bu grupta |
|---|---|---|---|
| İHLAL | İ1 | fişi olmayan hareket | mevcut kurala göre de olamaz |
| İHLAL | İ2 | varyantı olmayan hareket | stoğa hiç yansımaz |
| İHLAL | İ3 | rezervasyon tüketileni > miktar ya da eksi | 210 üst / alt sınırının dışında |
| İHLAL | İ4 | siparişi hiç olmayan rezervasyon | sahibi yok |
| ADAY | A1 / A2 | eksi stok (hiç giriş yok / girişten fazla çıkış) | mevcut model eksiyi engellemiyor; giriş yazılmamış olabilir — sayım söyler |
| ADAY | A3 | geçerli fişte iptal satır | kısmi iptalin yolu incelenir |
| ADAY | A4 | rezervasyonun siparişi İptal / üretim no yok | eski sürümlerden kalmış olabilir |
| ADAY | A5 | silinmiş üretime bağlı geçerli hareket | yolu incelenir |
| ADAY | A6a | iade > aynı fişin çıkışı, ≤ üretimin bütün çıkışı | önceki teslimden kalanı getirmiş olabilir (muhtemelen normal) |
| ADAY | A6b | üretimin bütün iadesi bütün çıkışını aşıyor | güçlü aday |
| NORMAL | N1 | teslim alınmış alışta açık rezervasyon | malzeme hâlâ o siparişe ayrılmış olabilir |
| NORMAL | N2 | "rezerve" > fiziksel stok | defter tam ihtiyacı tutar |
| NORMAL | N3 | eksi stokta serbest 0 | ekran kırpması |
| NORMAL | N4 | açık işin malzemesi depoda | çıkış teslimde yazılır |
| NORMAL | N5 | elle verilen yalnız atamada | aynı |

217 yerel sınaması: boş kopyada 16 sınıfın hepsi 0; her sınıfı tetikleyen örnek veride her biri yalnız beklenen satırı buldu (A6a ile
A6b ayrıldı).

**217 canlı sonucu (11 Aralık, kullanıcı SQL Editor'da salt okur çalıştırdı): 16 sınıfın HEPSİ `sayi` 0, `ornek` boş** (İ1–İ4, A1–A5,
A6a, A6b, N1–N5). Okuma:
- İHLAL ve ADAY bulunmadı: satır satır karar gerektiren eski kayıt yok (9.8 adım 1 boş geçer).
- **217'nin bütün sonuçlarının 0 olması, tek başına açık iş bulunmadığını KANITLAMAZ.** 217 sınıflama sorgusudur: N4 / N5 yalnız
  verilmiş-tamamlanmamış atamaya bakar; atamasız açık üretimi, açık satış / alış siparişini, kabul bekleyen alış kalemini, hazır koliyi,
  açık rezervasyonu saymaz; ayrıca çalıştığı anın görüntüsüdür. Açık işlerin doğrudan sayısını ve kayıt kayıt listesini **218** gösterir
  (Ö01–Ö11); kesim günü 218 yeniden çalışır.
- Sınırı: 217 yalnız **sorunlu sınıfları** sayar; kaç fiş / hareket / rezervasyon / açık sipariş / hazır koli olduğunu göstermez. "0" veri
  olmadığını kanıtlamaz; arşiv hacmi ve akıbet listesi ayrı salt okur sorguyla görülür (9.4, öneri 218).
- Bu sonuç genel stok denetiminin tamamlandığı anlamına gelmez; yalnız 217'nin 16 sınıfı için geçerlidir.

**Geçiş planı (S6 — YALNIZ PLAN; uygulama onayı DEĞİLDİR).** 217'nin canlı salt okur sonucu görülüp değerlendirilmeden arşivleme,
sıfırlama, sayım açılışı ya da herhangi bir yazma yapılmaz. Aşağıdaki her adım ayrı onaya bağlıdır.

*9.1 Korunacak bilgiler (hiçbiri silinmez, sıfırlanmaz, yeniden numaralanmaz; kimlikleri aynen kalır):*

| Bilgi | Kapsam | Geçişte ne olur |
|---|---|---|
| **Ürünler** | `urunler` kartları: kimlik ve bütün kart alanları (birim adı, proses ücretleri ve fiyatlar dahil) | Kart ve kimlik aynen. Birim adı kimlikli birime eşlenir; ana birim kullanıcı onayıyla (eşleşmeyen ad tahminle bağlanmaz, listelenir). Fiyat / ücret alanları mali tablolara TAŞINIR (M3), değerleri değişmez. |
| **Varyantlar** | `stk_varyant`, `stk_renk`, `stk_olcu`: kimlikler, renk / ölçü kodları, pasif işaretleri | Aynen. Stok BAKİYESİ taşınmaz (9.3); varyant kaydı ve kodları (barkod bunlardan türer) korunur. |
| **Reçeteler** | Kimlikli reçete satırları, "bu renkte kullanılmaz", kutu kuralları (R16 / KR099), sipariş reçetesi | Aynen; satır birimi ürünün eşlenen birimine bağlanır. |
| **Cariler** | `cariler` kartları + **bütün mali geçmiş**: `car_hareket`, kasa / banka / çek, faturalar, para fişleri (`stk_fis.aile = 'para'`) | Aynen. Stok arşivi mali kayıtlara dokunmaz; cari bakiyeleri değişmez. |
| **Tanımlar** | Renkler, bedenler / ölçüler, asortiler, prosesler / ara prosesler, birim ad listesi, fiyat grupları, kullanıcılar ve roller, diğer listeler | Aynen; birim adları kimlikli `birim` kaydına dönüşür. Yeni listeler (depolar, kesinti nedenleri, fire nedenleri) eklenir, eskiler değişmez. |

Açık siparişler, açık üretimler ve hazır kolilerin akıbeti kesimden ÖNCE kayıt kayıt kararlaştırılır: 9.4.

*9.2 Deneme hareketlerinin arşivi — silmeden, taşımadan:*
- Eski stok hareketleri (`stk_hareket` bütün satırları), eski stok fişlerinin stok satırları, `stok_rezervasyonlari`, alış kalemi
  `rezervasyonlar`, 210 izleri **yerinde kalır, salt okur olur**. Hiçbir satır silinmez, güncellenmez, başka tabloya taşınmaz.
- Kesim anında **arşiv anlık görüntüsü**: her eski tablo için satır sayısı, miktar toplamları ve içerik özeti (md5) bir kesim kaydına
  (`stk_gecis`) yazılır; ayrıca Supabase yedeği alınır. Sonra aynı sorgu yeniden çalışıp eşitliği gösterir (arşiv değişmedi kanıtı).
- Eski fişler Fişler ekranında "D0 · eski model · arşiv" süzgeciyle görünür; açılır, yazdırılır. Stok tarafı **iptal edilemez,
  düzeltilemez**; kesimden sonra gelen fatura, ödeme, iade ve iptalin nereye işleyeceği 9.5'te tek tek yazılı (yalnız "iptal edilemez"
  denmez, her durumun yolu vardır).
- Karma fişler (satış / alış: stok satırları + cari satırı): stok satırları arşivde kalır; **cari satırı geçerli mali kayıt olarak
  sürer**. Arşiv yalnız stok tarafını dondurur.

*9.3 Eski / yeni ayrımı: açık dönem kimliği (boş sütuna dayanmaz):*
- **`stk_donem`** kaydı: kimlik, kod (D0 = eski model, D1 = yeni model, ileride D2…), başlangıç zamanı, kesim kaydı (`stk_gecis`) bağı,
  durum (`acik` / `kapali`). Aynı anda **yalnız bir dönem açıktır** (sunucuda tekil kısıt).
- **`donem_id` zorunlu sütun** (NOT NULL): `stk_fis`, `stk_hareket` ve yeni stok defterleri (bakiye, ayrılmış, yolda, usta, tahsis).
  Eski satırlar kesimde sütunun sabit varsayılanıyla **D0** olur — satır içeriği değişmez; arşiv anlık görüntüsünün md5'i bu sütunu
  dışarıda bırakır (9.2 kanıtı bozulmaz). Eski rezervasyon tabloları (`stok_rezervasyonlari`, alış kalemi `rezervasyonlar`) bütünüyle D0
  sayılır; D1'de yeni defter kullanılır, bu tablolara yazılmaz.
- **Yazma:** her stok yazan sunucu işlevi açık dönemi kilit altında kendisi okur ve satıra o kimliği yazar; istemci `donem_id`
  göndermez, gönderirse yok sayılmaz, **reddedilir**. Kapalı döneme (D0) yazma veritabanı kuralıyla reddedilir (eski işlev ya da eski
  istemci sürümü de olsa; sürüm kapısı ikinci kat).
- **Okuma — tek ortak tanım:** bakiye, serbest, ayrılmış, yolda, ustada her şey **sunucudaki ortak görünümlerden** okunur ve bu
  görünümler açık dönemle süzer. Ekranlar (stok listesi, varyant kartı, sipariş ihtiyacı, üretim malzemesi, depo transferi, sayım),
  raporlar (gün sonu raporu dahil) ve sunucu işlevleri (eksi stok engeli, ayırma, tüketim, denetimler) kendi süzgecini yazmaz, bu
  görünümleri kullanır. D0 yalnız adı "eski bakiye (arşiv)" olan ayrı görünümden ve yalnız karşılaştırma raporunda okunur. **İki
  dönemi toplayan bakiye yoktur.**
- Yeni ekran açılışta açık dönem kodunu sunucudan alır ve başlıkta gösterir ("Stok dönemi: D1"); dönem değişince (9.7 D2) önbellek
  temizlenip yeniden okunur.
- `konum` / `depo` sütunlarının dolu olması ayırıcı DEĞİLDİR; yalnız ikinci denetimdir: D1 satırında boşsa kayıt reddedilir, D0 satırında
  doluysa denetim raporu uyarır.
- Denetim (açılıştan sonra, sürekli): Σ D1 açılış + D1 hareketleri = D1 bakiyesi; kesimden sonra D0'a yazma sayısı = 0; D0 anlık görüntüsü
  değişmedi; D1 satırında boş konum / depo = 0.

*9.4 Kesim öncesi akıbet listesi (her kayıt kararlı olmadan kesim yapılmaz):*

Kesimden önce salt okur **akıbet listesi** çalışır: **`218-gecis-akibet-hacim-salt-okur.sql`** (hazır, yerelde boş ve örnek veriyle
doğrulandı; kişi adı / kimliği seçmez, `$` yok). Bölümleri: ÖZET (doğrudan sayılar) · açık satış siparişleri (ve tipi Satış / Alış
dışında kalan açık siparişler) · kabul bekleyen alışlar ve tutarı 0 alış fişleri · açık üretimler ve açık atamalar · hazır koliler ·
stok rezervasyonları ve alış kalemi rezervasyonları · arşiv hacmi. Her akıbet satırında kayıt kimliği, numarası, durumu ve bağlı kayıt
sayıları vardır. Her kayıt için akıbet kesimden önce seçilir; kesim adımı listede **kararsız kayıt
varsa reddedilir**. Akıbetler:

| Kayıt | Kesimden önce | D1'de | İkinci kez sayılmaması için |
|---|---|---|---|
| **Açık satış siparişi** | Korunur (ticari taahhüt) ya da kullanıcı iptal eder — kayıt kayıt seçim | Sevk kalanı = sipariş − bütün gerçek sevkler (D0 + D1; sevk fiziksel olaydır, dönemle silinmez). İhtiyaç ve ayırma (AYR) **D1 açılış stoğundan yeniden** kurulur. | D0 `stok_rezervasyonlari` D1 hesabında hiç okunmaz; D1 ayrılmış yalnız D1 AYR satırlarından. Açılışta otomatik ayırma yok: kullanıcı "ihtiyaçları yeniden kur" ile, serbest yettiği kadar. |
| **Açık alış siparişi / kalemi** | Korunur ya da iptal | Yolda bağı (YOL) D1'de yeniden: kalan = sipariş − bütün kabuller (D0 + D1). Kesimden sonra gelen mal normal D1 mal kabulü, kalemine bağlı. | D0 alış kalemi `rezervasyonlar` (jsonb) okunmaz; yolda yalnız D1 YOL'dan. |
| **Açık üretim** (verilmiş, tamamlanmamış atama dahil) | D0'da olağan yolla **tamamlanır ya da geri alınır / kısmen iptal edilir**; ustadaki malzeme depoya iade edilip orada sayılır | Gerekiyorsa üretim D1'de yeniden açılır (model sürümü 2, bölüm 6) | Kesim koşulu: açık D0 üretimi = 0, D0 ustada malzeme = 0. Açılışta usta konumu açılmaz. |
| **Hazır koli** (092, durum Hazır) | Korunur; içerik listesi kesim kaydına kopyalanır | İçindeki çiftler Mamul Deposu sayımında sayılır; koli siparişe bağlıysa D1'de o sipariş için AYR | "Ambalaj tüketimi geçiş öncesi" işaretli: geriye dönük AMB yazılmaz (S10). Sevk edilmiş koli zaten çıkmıştır, sayılmaz. |
| **Teslim edilmiş ama faturalanmamış / ödenmemiş D0 belge** | Dokunulmaz | 9.5 kuralları | Stok tarafı D0'da kapalı; yalnız mali yol açık. Bugünkü modelde **alış faturası kaydı yok** (alış fişi cariye fiş tutarıyla yazar; `faturalar` yalnız satış e-faturası): 218 "fatura bekleyen alış"ı okuyamaz, yerine tutarı 0 / boş alış fişlerini **aday** olarak listeler. |

**218 canlı sonucu (11 Aralık, kullanıcı SQL Editor'da salt okur çalıştırdı):**

| Kalem | Canlı | Akıbet kararı gerekir mi |
|---|---|---|
| Açık satış siparişi (Ö01) | **5**, hepsi "Bekliyor"; hiçbir kalemde karşılanan yok, açık üretim / açık rezervasyon / hazır koli / geçerli sevk fişi 0 | **EVET — kayıt kayıt (aşağıda)** |
| Açık alış, kabul bekleyen alış kalemi, tutarı 0 alış fişi (Ö02–Ö04) | 0 | hayır |
| Açık üretim, açık iş (Ö05, Ö06); `uretim` / `uretim_atamalari` bütün | 0 / 0; tablolarda hiç satır yok (H11, H12) | hayır |
| Hazır koli (Ö07); koli bütün durumlar (H14) | 0 / 0 | hayır |
| Açık stok rezervasyonu, rezervasyonu dolu alış kalemi (Ö08, Ö09) | 0 / 0; `stok_rezervasyonlari` bütün 0 | hayır |
| Faturasız satış fişi (Ö10), Satış / Alış dışı tipli açık sipariş (Ö11) | 0 / 0 | hayır |

| Açık satış siparişi | Kalem | Kalanı olan kalem | Kalan miktar |
|---|---|---|---|
| SAT-1005 | 20 | 20 | 760 |
| SAT-1006 | 70 | 70 | 224 |
| SAT-1007 | 60 | 60 | 2.736 |
| SAT-1018 | 13 | 13 | 13 |
| SAT-1021 | 5 | 5 | 8 |

Arşiv hacmi (D0 olacak): `stk_fis` 77 (geçerli 16; stok ailesi 56, para ailesi 21 — para fişleri mali kayıt olarak sürer) ·
`stk_hareket` 281 (277 iptal işaretli → **4 geçerli satır**) · `stk_stok` sıfır dışı 4 varyant, eksi 0 · `rez_tuketim_iz` 58 ·
`rez_sunucu_fis` 3 · `fis_karsilanan_iz` 0 · `stk_varyant` 1.120 (korunur). `stok_hareketleri` ve `stk_eski_hareketler_g` (4 / 4)
ayrı arşiv DEĞİL: ikisi de `stk_hareket`'in geçerli satırlarını gösteren görünüm (yerel canlıya hizalı kopyada görünüm tanımından
doğrulandı; 218 2. sürümde etiketleri düzeltildi, sayılar aynı). Okuma: eski stok verisi çok küçük; geçerli 4 hareket ve sıfır dışı
4 bakiye sayımla karşılaştırılır (9.6 adım 4), kendiliğinden devredilmez.

Sınır: 218 de bir anlık görüntüdür; kesim günü yeniden çalışır. Bu sonuç genel stok denetiminin tamamlandığı anlamına gelmez.

**Kullanıcı (11 Aralık):** "Beş açık siparişe dokunma." Beş satış siparişi (SAT-1005 / 1006 / 1007 / 1018 / 1021) değiştirilmez, iptal
edilmez; akıbet kararı (korunur / iptal) HENÜZ VERİLMEDİ — kesim kapısı bu karar olmadan açılmaz (9.4). Mali kayıtlar korunur (9.1, 9.5).

**Sıfır dışı bakiye ve eski v1 katkısı — 219 (salt okur; canlı sonucu aşağıda).** Bugünkü hesap koddan / görünüm tanımından:
`stk_stok.miktar` = Σ `stk_hareket.miktar` (fişi iptal değil ve satırı iptal değil). `varyantlar` / `stok_hareketleri` bu ikisinin
üzerinde görünümdür, ayrı veri tutmaz. v1 kayıtlar 28 Ekim geçişinde (`stk_gecis` → `stk_goc`, stok-v2/stok-v2-goc.sql) iki yoldan
girdi: (1) eski hareket satırları `stk_hareket`'e taşındı, fişleri `stk_fis.goc = true` ("ESKI-<hareket>" ya da eski fiş no);
(2) v1 ekranındaki kayıtlı miktar hareket toplamından farklıysa fark tek bir "GOC-ACILIS-<tarih>" Açılış fişiyle kapatıldı. v1
tabloları silinmedi, `eski_varyantlar` / `eski_stok_hareketleri` adını aldı. 219 bunları ayırır:
- BAĞLAM: geçiş zamanı, eski tablolar var mı (yoksa hata vermez, "YOK" yazar), göç fişi / göç farkı / v2 satır sayıları.
- VARYANT: sıfır dışı her varyantın bakiyesi = göç + göç farkı + v2 (yalnız sayılan satırlar).
- HAREKET: o varyantların bütün satırları ve sayılıp sayılmadığı (fiş iptal / satır iptal / fiş yok).
- ESKİ v1: aynı ürünlerin `eski_varyantlar` (miktarı 0 olmayan) ve `eski_stok_hareketleri` satırları.
- GÖÇ GENEL: göç satırı olup bugün bakiyesi 0 olan varyant sayısı; Σ göç + Σ v2 = Σ `stk_stok` denetimi.
Yerel doğrulama: canlıya hizalı boş kopyada (eski tablolar yok) hatasız, "YOK"; örnek veride (göç + göç farkı + v2 + iptal fiş +
iptal satır + fişsiz satır + eski tablolar) her varyant ve toplam elle hesapla aynı. 219'un sonucu açılışı DEĞİŞTİRMEZ: bu 4 bakiye
sayımla karşılaştırılır (9.6 adım 4), kendiliğinden devredilmez; göç kaynaklı satırlar da D0 arşivinde kalır.

**219 canlı sonucu (11 Aralık, kullanıcı SQL Editor'da salt okur çalıştırdı):**
- Stok v2 etkin, geçiş 28 Ekim 21:58; geri dönüş yok.
- **Eski v1 katkısı yok:** `eski_varyantlar` ve `eski_stok_hareketleri` canlıda YOK. Göç fişi (`goc`) 0, GOC-ACILIS fark fişi 0, göç
  satırı 0. Bugünkü stokta v1'den gelen hiçbir miktar yok. Eski tabloların ve göç fişlerinin neden bulunmadığını bu sorgu
  söylemez; bilinmiyor diye kaydedildi.
- `stk_hareket` 281 satırın hepsi v2 kaydı; 4'ü sayılıyor, fişi bulunmayan satır 0.
- Sıfır dışı 4 bakiyenin her biri TEK bir elle giriş fişinden (tür Giriş, kaynak Manuel, 9 Aralık 14:52–14:53):

| Varyant | Fiş | Miktar |
|---|---|---|
| ND-10 Termo Lıght Taban · Bej · 37 | MNL-261209001 | 8 |
| ND-10 Termo Lıght Taban · Bisküvi · 37 | MNL-261209002 | 7 |
| ND-10 Termo Lıght Taban · Kahve · 37 | MNL-261209003 | 6 |
| ND-10 Termo Lıght Taban · Siyah · 37 | MNL-261209004 | 6 |

- Denetim: Σ sayılan v2 = 27 = Σ `stk_stok` (göç 0). Toplam tutarlı.
- Plan etkisi: D0 arşivine yalnız v2 satırları girer; açılışta bu 27 adet kendiliğinden devredilmez, Taban deposunun sayımıyla
  karşılaştırılır (9.6 adım 4). Elle girişlerin gerçek mal mı deneme mi olduğu sayımda ortaya çıkar; sorgu bunu belirlemez.

*9.5 D0 belgelerinin kesimden sonraki yolu (fatura, ödeme, iade, iptal):*

İlke: **stok dönemlidir, mali defter dönemsizdir.** Cari, kasa / banka ve fatura kayıtları tek ve kesintisiz sürer; kesimden sonra
oluşan her mali belge kendi tarihiyle normal mali deftere yazılır. Stok etkisi varsa yalnız açık döneme (D1) yazılır. D0 belgesine bağ
yalnız **kaynak bilgisi ve çift işlem engeli** içindir; D0 satırı değişmez.

| Olay (kesimden sonra) | Nereye işler | Kurallar |
|---|---|---|
| **D0 alış kabulüne fatura** | Mali (alış faturası, S1 muhasebe onayıyla) | Stok yazmaz. D0 kabul satırıyla eşleşir: faturalanan ≤ kabul miktarı − önceki faturalar. D0 karma fişi cariye tutar yazmışsa fatura **ikinci tutar yazmaz** (yalnız belge no + eşleştirme); fiyat farkı varsa yalnız fark, gerekçeli mali düzeltme belgesiyle. Maliyet: fatura 3.8 ortalamasına kendi tarihiyle girer. |
| **D0 satış / sevke fatura** | Mali | Aynı ilke: sevk miktarını aşamaz; D0 karma fişi cariye yazdıysa ikinci tutar yok. |
| **Ödeme / tahsilat** | Cari düzeyi, normal | Dönem kavramı yok; D0 belgesine bağlanması gerekmez. Hakediş mahsubu kuralları (S8) aynı. |
| **Müşteriden iade (D0 satışı)** | D1: fiziksel iade giriş fişi (sayılan / kontrol edilen depoya) + mali iade, aynı işlem grubunda | Sınır: D0 satır miktarı − önceki bütün iadeler (D0 + D1). D0 satırında katsayı yok → ana birimle (katsayı 1). Ürün sayıma girmemişti (müşterideydi), çift sayım olmaz. |
| **Tedarikçiye iade (D0 alışı)** | D1: depodan çıkış fişi + mali iade | D1 serbest bakiyesi yetmezse reddedilir (eksi yok). Sınır: D0 kabul − önceki iadeler. |
| **D0 fişini iptal isteği** | `fis_iptal` D0 fişinde **reddedilir**, ekran yolu gösterir: | — |
| ↳ mali hata (yanlış fiyat / cari / tutar) | D1 tarihli **mali düzeltme belgesi** (ters kayıt + doğru kayıt), D0 fişine bağlı, gerekçeli, S1 onayıyla | Cari bakiyesi doğru sonuca gelir; D0 satırı değişmez. |
| ↳ fiziksel hata (yanlış miktar / varyant) | Sayım bunu zaten yakaladı; kesimden sonra fark çıkarsa D1 **sayım farkı fişi** (ileri düzeltme, gerekçeli) | D0 düzeltilmez; düzeltme yalnız D1 bakiyesine. |
| ↳ ticari iptal (satış tümden bozuldu) | Mal döndüyse iade satırı; dönmediyse yalnız mali ters kayıt | İkisi aynı işlem grubunda; stok yalnız fiziksel dönüşte. |

*9.6 Depo / varyant bazında sayım açılışı:*
1. Kesimden önce: dört başlangıç deposu Tanımlar'da açılır (Kesimhane, Taban, Mamul, Ortak); her ürünün ana birimi ve varsayılan deposu
   onaylanır; sayım listeleri (depo × varyant) hazırlanır; akıbet listesi (9.4) kararlı.
2. **Sayım penceresi**: stok yazmaları kapalıdır (satış / sevk / üretim / alış kabulü durur); süre planı ayrıca yapılır. D0 bu anda
   kapanır, D1 açılır ama içinde açılış fişinden başka yazma yoktur.
3. Sayım **depo × varyant** girilir: sayılan miktar, girilen birim (koli / top da olabilir; katsayıyla ana birime çevrilir, 3.5), sayan
   kullanıcı, zaman. Ustada kalan malzeme kesimden önce depoya iade edilip orada sayılır. Hazır kolilerdeki mamul Mamul Deposu'nda sayılır.
4. **Karşılaştırma raporu** (yalnız bilgi): sayım ↔ "eski bakiye (arşiv)", varyant bazında. Fark kendiliğinden düzeltilmez, D0'a yazılmaz.
5. **Açılış fişi** (AÇL, D1): depo başına bir fiş, varyant başına satır; yetkili onayıyla kesinleşir. Sayılmamış varyantlar ayrı listede
   gösterilir; kullanıcı "0 ile başla" ya da "sayımı tamamla" der.
6. Açılış değeri: 3.8 yöntemi (son 3 ay alış ortalaması; alış kayıtları mali geçmişte korunduğu için hesaplanabilir); mali açılış kaydı
   gerekiyorsa muhasebe ayrıca karar verir.
7. 9.4'te "korunur" denen siparişlerin ihtiyaç / ayırması ve alışların yolda bağı D1'de yeniden kurulur; sonra yeni yol açılır.

*9.7 Yeni hareket başladıktan sonra sorun çıkarsa — durdurma ve düzeltme yolu:*

**Geri dönüş noktası:** D1'de açılış fişlerinden başka hareket yokken kesim geri alınabilir: D1 kapatılır (açılış fişleri iptal), D0
yeniden açılır; sayım penceresinde D0'a yazma olmadığı için eski model eksiksizdir. İlk D1 hareketinden (satış, kabul, üretim) sonra
D0'ı yeniden açmak o hareketleri kaybettirir; bu yol kullanılmaz. Onun yerine aşağıdaki durdurma ve düzeltme yolu vardır.

1. **Tetikleyiciler** (her biri durdurmayı önerir, kendiliğinden durdurmaz — Yönetici karar verir): sürekli denetimde sapma (9.3 son
   madde), eksi stoğa düşme girişimlerinin beklenmedik artışı, D0'a yazma denemesi, açılış fişinde yanlış satır fark edilmesi, bir
   sunucu işlevinin yanlış satır yazdığının görülmesi.
2. **Durdurma anahtarı:** sunucuda "stok yazma durduruldu" bayrağı (yalnız Yönetici; neden ve zaman kaydedilir). Açıkken bütün stok
   yazan işlevler **açık iletiyle reddeder** ("Stok kayıtları geçici olarak durduruldu: <neden>"). Ret sessiz sıraya alınmaz; çevrimdışı kilit ve yazma katmanı korumaları (bekleyen kayıt defteri)
   değişmez — sunucu reddi ağ hatası gibi bekletilmez, kullanıcıya gösterilir. Fiziksel iş (sevk, kabul) kayıt açılana kadar bekletilir.
3. **Teşhis:** salt okur D1 denetim sorgusu (bakiye ↔ hareket, D0 değişmedi, boş konum) + etkilenen işlem gruplarının listesi
   (`islem_grubu` ile). Kapsam belli olmadan düzeltme yapılmaz.
4. **Düzeltme — türüne göre, her biri ayrı onayla:**
   - **Tek işlem hatası** (yanlış miktar / varyant / depo): o işlemin kaynak bağıyla geri alınması ya da ileri düzeltme fişi (M2).
   - **Açılış hatası** (yanlış sayım satırı): **açılış düzeltme fişi** (AÇD) — yalnız fark (delta), gerekçe, yeniden sayım kanıtı,
     yetkili onayı; açılış fişi değiştirilmez.
   - **Sunucu işlevi hatası:** önce işlev düzeltilir (yerelde önce / sonra, deneme projesi), sonra etkilenen işlemler listelenir ve **tek tek**
     onaylı ileri fişle düzeltilir. Toplu otomatik düzeltme yok.
   - **Kurtarılamaz bozulma** (kapsam güvenilir biçimde belirlenemiyor): D1 kapatılır ve salt okur kalır (D0 gibi), yeni sayımla **D2**
     açılır — 9.6 adımları yinelenir. D1'in mali kayıtları silinmez, 9.5 kuralları D1 belgeleri için de geçerli olur.
   **Durdurma sırasında hangi mali işlem sürer:** yalnız **bağımsız** mali işlemler — stok satırı yazmayan ve yarım kalmış bir stok
   satırını beklemeyen belgeler: tahsilat, ödeme, virman, kasa / banka / çek hareketi, avans ve mahsup, daha önce kesinleşmiş bir kabul ya
   da sevkle eşleşen fatura, daha önce kabul edilmiş teslimlerin hakedişi. **Stokla birlikte kesinleşmesi gereken işlemler bütünüyle
   reddedilir; yalnız mali yarısı kaydedilmez:** satış / sevk (çıkış + cari), karma alış (giriş + cari), müşteri ya da tedarikçi iadesi
   (fiziksel + mali iade), mal dönüşlü ticari iptal, siparişsiz kabul, koli hazırlama (AMB), üretim teslimi. Sunucu kuralı: işlem
   grubunda (`islem_grubu`) en az bir stok satırı varsa durdurma kontrolü grubun BAŞINDA yapılır ve grup tek işlemde ya bütünüyle yazılır
   ya hiç yazılmaz; ekran "yalnız mali kısmı kaydet" seçeneği sunmaz. Stok satırına bağlı olması gereken mali belge türleri (satış /
   alış fişinin cari tutarı, mali iade) bağlı stok satırı olmadan sunucuda hiç kabul edilmez; istemci grubu bölüp mali yarıyı ayrıca
   gönderse de reddedilir. Durdurma kalkınca bu işlemler baştan, bütün olarak girilir.
5. **Yeniden açma:** düzeltmeden sonra aynı denetim temiz çıkmadan durdurma anahtarı kapatılmaz.

*9.8 Sıra:* 0) 217 canlıda salt okur — YAPILDI, 16 sınıf 0 → 1) satır satır karar (217 boş; gerek kalmadı) → 2) salt okur akıbet /
hacim sorgusu 218 — HAZIRLANDI (yerelde doğrulandı), kullanıcı canlıda çalıştırır → 3) akıbet kararları (kullanıcı) → 4) yeni tablolar / işlevler
yerelde, sonra deneme projesinde (bölüm 7, 6 / madde 4'teki yarış çiftleri, 9.7 durdurma anahtarı ve D0 yazma reddi dahil) → 5) kesim
günü planı ve süre ölçümü → 6) her adım ayrı onayla: kesim, arşiv anlık görüntüsü, sayım, açılış, yeni yolun açılması.

---

## 10. Kararlar

### 10.1 Kesinleşmiş kullanıcı kararları (yeniden sorulmaz)

- **D:** çoklu depo + transfer ilk sürümde (3.4).
- **B:** birim dönüşümü ilk sürümde (3.5).
- **F, F1:** fason sevk / iade / iş teslim irsaliyesi + dönem hakedişi; teslimde cari tahakkuk yok (3.10).
- **S2:** irsaliyeli sevk, fatura sonra; birden çok irsaliye tek faturada; bir satır kısmi faturalanabilir, aynı miktar iki kez
  faturalanamaz (3.7).
- **S3:** siparişsiz mal kabulü: tedarikçi / depo / ürün-varyant / miktar / birim zorunlu, fiyat zorunlu değil, stok hemen, cari
  yok, "Siparişsiz · fatura bekliyor" ayrı liste; faturayla eşleştirme ikinci stok girişi oluşturmaz; kısmi eşleştirme, aynı miktar
  iki kez faturalanamaz; fiyat durumu ile fatura durumu ayrı (3.7).
- **S1:** işçilik hakedişi ve alış faturası yalnız muhasebe onayı izniyle kesin; izinli kişi kendi belgesini tek adımda kesinleştirir;
  hazırlayan / onaylayan / zamanlar kayıtlı; onay bekleyen kesin bakiyeye katılmaz, ayrı gösterilir; mal kabulü stoğu hemen yazar (3.6).
- **S4:** üretim ve teslim ekranlarında birim ücret ve toplam tutar yok, sunucu bu ekranlara göndermez; ücret yalnız hakediş /
  muhasebe ekranlarında görme izni olana; üretim yetkisi ücret görme vermez; ortak cihazda yalnız iş, miktar, malzeme (3.10, 3.9).
- **S5:** satışta farklı birim; ana birim varsayılan, yalnız ürüne tanımlı dönüşümler; miktar ve birim fiyat seçilen birimle, stok ana
  birimde düşer; belgede girilen miktar / birim / katsayı / ana miktar; iade ilk satışın kayıtlı katsayısıyla; bedenli üründe koli
  ürüne göre beden dağılımıyla tanımlı, koli adedi ile dağılım uyuşmazsa işlem kaydedilmez (3.5a).
- **T (tartım):** kartta ambalaj + iç miktar, birim net ağırlık, dara, sapma sınırı; mal kabulünde beklenen / tahmini miktar
  karşılaştırması; sessiz yuvarlama ve stok değişikliği yok, stok doğrulanan kabul miktarıyla; miktar kaynağı (sayım / ambalaj /
  tartım) belgede; ilişki ürüne özgü; değerler belgeye kopyalanır, geçmiş yeniden hesaplanmaz; karışık kolide bedenler ayrıca; tartım
  adet garantisi değil, sınır aşımında yeniden tartım / sayım uyarısı (3.5b).
- **S9:** tartım sapma sınırı aşılırsa normal kullanıcı kesinleştiremez; yeniden tartım ya da gerçekten sayılan miktarın ayrı
  girilmesi (kaynağı "sayım" yapmak yetmez); sapma sürerse "tartım sapmasını onaylama" izni olan kişi gerekçeyle kesinleştirir, kendi
  kabulünü de onaylayabilir; belgede beklenen, tartılan ağırlık, dara, tahmini, kesin kabul, sapma, onaylayan / zaman; işaret onaydan
  sonra da kalır; onay ya da sayım doğrulaması olmadan stok hareketi yok (3.5b).
- **Ç (mamul ambalajı ve çeki listesi):** model kartında kutu ve koli tanımları (ölçü, boş ağırlıklar, iç kutu / çift, dağılım; birden
  çok seçenek + varsayılan); mamul net ağırlığı model + varyant; sevkte koli önerisi, tam asortiye uymayan açıkça, olmayan ürün
  tamamlanmaz; her fiziksel koli ayrı numara + içerik, ölçü, net, brüt, m³; toplamlar; tahmini ≠ ölçülen; onaylı dağılımdan, sevk
  belgesine bağlı, ikinci stok çıkışı yok; değerler kopya; boş kutu / boş koli ayrı, iç kutular brüte bir kez (3.11).
- **S10:** koli tanımına karton ve takip edilen ek ambalajın stok kartı, miktarı, kaynak deposu bağlanır; koli hazırlama kesinleşince
  ambalaj tüketim fişi; çeki onayı / sevk / başka sevke bağlama yeniden düşmez; kutu üretimde düştüyse paketlemede düşmez; sevk iptali
  kartonu döndürmez, söküm yalnız kullanılabilir ambalajı iade fişiyle döndürür; mamul, kutu, dış koli birer kez (3.11, 3.3).
- **S7:** parça başı personel de dönem hakedişiyle: kabul edilen işler teslimde "hakediş bekliyor", cari yok; birim ücret teslimde mali
  tarafta sabit; haftalık / aylık hakediş muhasebe onayı izniyle kesinleşince cariye; ödeme ayrı; aynı miktar iki kez hakedişe
  alınamaz; maaşlı personelin maaş düzeni değişmez (3.10a).
- **S10 düzeltmesi (14. sürüm):** ambalaj tüketimi çeki onayında değil koli hazırlama kesinleşince; ilk tüketim koli başına bir kez,
  sonradan gerçekten eklenen ambalaj ayrı, koliye bağlı ilave tüketim fişiyle (3.11).
- **S8:** kesinti nedenleri Tanımlar'da kimlikli liste (ekle / ad değiştir / pasif; kullanılmış silinmez); hakedişte neden + açıklama +
  tutar; kesinleştirme S1 onayına bağlı. Avans mahsubu kesinti DEĞİL: kazanılanı azaltmaz, mevcut ödeme belgesine bağlanıp ödenecek
  bakiyeyi azaltır; bir ödeme birden çok hakedişe bölünebilir, toplam mahsup ödeme tutarını aşamaz. Ekranda brüt / ek bedel / kesinti / mahsup / kalan ödenecek ayrı (3.10).
- **Fiyat / fatura durumu (S3 düzeltmesi):** fiyat = bekliyor / biliniyor (faturalanmamış miktar için); fatura = bekliyor / kısmi /
  tamamlandı; ayrım satır miktarlarıyla (3.7).
- **C:** kaynak izi ile maliyet yöntemi ayrı; yöntem = son 3 ay ortalaması, hesap anında (3.8).
- **M, M1–M5:** stok / mali fiş ayrımı, maliyet izi, fiziksel düzeltme ≠ iptal, sunucuda mali koruma ilk sürümde, tek işlem (3.6–3.9, 8).
- **Kullanıcının daha önce koyduğu ilkeler:**
  - rezervasyon ve ustaya verme tüketim değildir;
  - "Üretime başlat" ihtiyaç ile ayırma fişini, "İşi Ver" ustaya teslim fişini, "Teslim Al" tüketim / fire / onaylı iadeyi tek işlemde yazar;
  - proses tamamlanması ile malzeme hesabının kapanması ayrı durumlardır;
  - artan yalnız önerilir;
  - kimlik esaslı bağ;
  - yolda ile ayrılmış ayrı;
  - aktarım denkliği;
  - geri alma kaynak bağıyla yapılır.

### 10.2 Teknik kararlar (gerekçeli; uygulama bu haliyle yapılır)

| Konu | Karar | Gerekçe |
|---|---|---|
| Başlatmada ayırma | "Üretime başlat" eldeki stoğu adım sırasıyla tek AYR fişinde otomatik ayırır; eksik kalan "eksik" olarak görünür. Ayrı onay ekranı yok, sonuç ekranında ayrılan / eksik listesi var. | Kullanıcının tek işlem ilkesi; ayırma tüketim değildir, geri alınabilir (ÇÖZ). |
| Adımlar arası öncelik | Reçete adım sırası (Kesim önce). | İlk ihtiyaç duyulan ilk karşılanır; sonraki adımların malı da zamanla gelir. |
| Siparişler arası | İlk ayıran alır. Başka işin ayrılmışı yalnız yetkili DEV fişiyle (neden zorunlu) alınır. | Sessizce başka siparişten mal almak kullanıcının açık yasağı. |
| Usta hesabı anahtarı | Personel + atama. | Kullanıcı: "kişi + iş bazında". |
| Fazla verme | Seçilen deponun serbestinden; yetmezse ret + başka depoların durumu. | Kullanıcının sessiz düşüm yasağı. |
| Tüketim | Öneri = reçete × teslim adedi; kullanıcı düzeltir; fire ayrı satır + Tanımlar'dan neden listesi (+ isteğe bağlı not); ustadakini aşamaz. | Kullanıcı: "reçete önerir, gerçek tüketim ve fire ayrı". Sabit liste raporlanabilir. |
| Geri alma | İptal işareti + kaynak bağı + bağlı mali fiş denetimi (5, 3.6). | Kullanıcı düzeltmeleri 4 ve M2. |
| Bakiye / kilit | `stk_bakiye` satır kilidi; sıra bölüm 6; yarış çiftleri ölçülmeden "güvenli" denmez. | 208 deneyimi. |
| Yarı mamul stoğu | İlk sürümde yok (adım arası ürün stok kalemi olmaz). | Kapsamı büyütür; kimse istemedi. |
| Kabulde dönüşüm | Bağlı pay önce, aynı fişte yolda → tahsis. | Kullanıcı düzeltmesi 2. |
| Ayrılmış malın yeri | Gerçek deponun içinde sanal. | Kullanıcı kararı D. |
| İhtiyaç yenileme | Reçete değişirse yalnız açık işte, farkı göstererek, yetkili onayıyla. | Geçmişi bugünkü reçeteyle yeniden yazmamak. |
| Kaynak bağı depo düzeyinde | Evet. | Alış / iade iptalinin güvenliği; bedeli yalnız satır sayısı. |
| Eski / yeni birlikte | Üretim başına model sürümü; eski üretim yolları kesim günü kapanır. | Bölüm 6'daki ters kilit çifti. |
| Depo adı | Aktif depolar arasında tekil. | Seçicide karışmasın. |
| Pasif depo / ürün varsayılanı | Varsayılanı o depo olan kart varken ret, kartlar listelenir. | Sessiz boşaltma bir sonraki işlemde yanlış depo önerirdi. |
| İade hedef deposu | Varsayılan UST'nin kaynak deposu; değiştirilebilir. | Mal çoğunlukla geldiği yere döner. |
| Dönüşüm | Zincir yok, ürün başına doğrudan katsayı; hassasiyete oturmayan miktar ret; kart katsayısı yalnız geleceği etkiler. | Kullanıcı kararı B'nin "sıfırlamasın / yeniden hesaplamasın" şartları. |
| Ana birim değiştirme | İlk sürümde yol yok. | Kullanıcı: "sıradan düzenlemeyle değişmesin". Gerekirse ileride ayrı tasarım. |
| Ustalar arası aktarım | AKT ek onay istemez; iki ustanın ekranında ve işlem ayrıntısında görünür. Yetki: stok yetkisi "aktarım". | Fiziksel gerçeği hemen yansıtmak (M2); kötüye kullanım iz ve yetkiyle sınırlı. |
| DEV yetkisi | Ayrı izin ("ayrılmış malı başka işe devret"); başlangıçta yalnız Yönetici şablonunda. | Başka siparişin malını almak. |
| Fişler ekranı | Stok fişleri / Muhasebe fişleri + işlem ayrıntısı. | Kararı M. |
| Mali tutar okuma | Ayrı tablolar + RLS; yetkisiz açılış indirmez. | M3. |
| Muhasebe reddi | Talep "reddedildi" kalır, stok fişi geçerli; stok ekranında "mali kaydı reddedildi". Fiziksel fark varsa ileri fiş. | M2: fiziksel stok onaya bağlı değil. |
| Ambalaj malzemesi | Ürün kartında "stok izlenir" işaretli her malzeme bu modelle izlenir; ayrı kural yok. | Örnekte kutu da öyle. |
| Koli dağılımının kaynağı | Satırdaki dağılım ürünün koli tanımından gelir; satış ekranında elle değiştirilemez. Farklı dağılım gerekiyorsa ürüne ikinci koli tanımı eklenir ya da satır beden beden (ana birimde) girilir. | Sunucu dağılımı tanımdan kendisi hesaplayıp karşılaştırabilsin; elle değişen "koli" hem uyuşma denetimini hem iade sınırını belirsizleştirirdi. |
| Net ağırlık düzeyi | Ürün varsayılan + varyant üstüne yazar. | Varyant sayısı yüzlerce; bedene göre fark olan üründe yalnız farklı varyantlar girilir. |
| Sapma sınırı birimi | Net ağırlığın yüzdesi. | Üretim kaynaklı ağırlık farkı miktarla orantılı; 10 koli ile 100 koliye aynı yüzde uygulanabilir. |
| Tahmini → kabul | Sistem tahmini değeri kabul miktarına yazmaz; kullanıcı girer, hassasiyet denetimi 3.5'teki gibi. | Kullanıcının "sessiz yuvarlama yok, doğrulanan miktar" şartı. |
| Yeniden tartım | Her tartım ayrı satır, silinmez; kabulde hangisinin kullanıldığı işaretlenir. | Uyarının neden verildiği ve nasıl kapandığı sonradan görülebilsin. |
| Tek beden koli | `urun_koli.tur = tek beden` (iç miktar, beden satırda). | Talepteki "10 koli · ND06 · Kırmızı · 37" örneği; her beden için ayrı koli tanımı açtırmamak. |
| Sapmalı satır ve belgenin geri kalanı | Bekleyen yalnız sapmalı satırdır; aynı kabul belgesinin diğer satırları hemen kesinleşir. Bekleyen satır kesinleşince ayrı bir ALG fişiyle aynı kabul belgesine bağlanır. | Bir kolinin sapması bütün aracı bekletmesin; stok satır bazında doğru kalır. |
| Sapma onayı izni | Ayrı izin "tartım sapmasını onaylama"; başlangıçta yalnız Yönetici şablonunda, sonra kullanıcıya tek tek verilir. Üretim / depo yetkisi tek başına vermez. | Kullanıcının "depo sorumlusu yetkisi" kararı; şablonlarda bugün depo sorumlusu rolü yok (015 `ROL_SABLONLARI`). |
| Hangi tartım geçerli | Kesinleştirmede son tartım esas; öncekiler silinmez, belgede görünür. Sunucu sapmayı belgedeki kopyalardan kendisi hesaplar; istemcinin "sınır içinde" bildirimine güvenmez. | Tekrar tekrar tartarak sınırı geçmek iz bırakır; kapı ekran gizlemesine dayanmaz. |
| Onayda miktar düzeltme | Onaylayan önerilen kabul miktarını düzeltebilir; önerilen ve kesin ayrı saklanır. | Yetkili sayıp doğru değeri biliyorsa ikinci bir tur gerekmez; iz kaybolmaz. |
| Koli birimi ↔ fiziksel koli kaydı (092) | *12. sürümde güncellendi:* koli **tanımı** tek (`urun_koli`: satış birimi, mal kabul darası, çeki listesi). Fiziksel koli (çeki kolisi) tanımın kimliğini ve değerlerinin kopyasını taşır; satış satırındaki koli birimi sevk önerisinde varsayılan olur. Stok yine yalnız fiş satırlarından. | Kullanıcının çeki listesi talebi fiziksel koliyi ölçü / ağırlıkla tanıma bağlamayı gerektirdi; tek tanım, aynı kolinin iki yerde farklı ağırlıkta görünmesini önler. |
| Çeki listesi ↔ stok | Çeki stok hareketi yazmaz; sevk belgesine bağlı; varyant bazında denklik sunucuda. Ambalaj tüketimi (AMB) çekiye değil fiziksel koliye bağlı. | Kullanıcı: "ikinci stok çıkışı yaratmasın"; S10: hazır koli başka sevke geçince yeniden tüketim olmasın. |
| AMB tekilliği | Fiziksel koli başına iptal edilmemiş tek *ilk* AMB (sunucuda tekillik + istek kimliği); *ilave* AMB serbest ama yalnız açık "İlave ambalaj" işlemiyle, neden zorunlu, her biri ayrı satır ve kendi istek kimliğiyle. | "Aynı ambalaj tekrar düşmesin" ekran denetimine bırakılmaz; gerçek ilaveler (ek bant) engellenmez ve ilk tüketimle karışmaz (kullanıcı düzeltmesi, 14. sürüm). |
| Kesinti / ek bedel nedeni | Tek tablo, `tur` (kesinti / ek bedel); kimlikli, pasif; belge adın kopyasını saklar. | Kullanıcı S8; ek bedel için de aynı raporlanabilirlik, ikinci bir yapı açmadan. |
| Mahsup ↔ cari | Mahsup cariye satır yazmaz; eşleştirme kaydıdır (`hakedis_mahsup`: hakediş, ödeme fişi + satırı, tutar). | Avans ödendiğinde cariye zaten yazıldı; yeniden yazmak bakiyeyi iki kez düşürürdü. |
| Ödeme iptali ↔ mahsup | Mahsubu olan ödeme, mahsup çözülmeden iptal edilemez. | Kesin hakedişin "kalan ödenecek"i sessizce değişmesin (M2). |
| Çeki onayı ↔ koli hazırlama | Ayrı işlemler; çeki onayı tüketim yazmaz; çeki ancak bütün kolileri *hazırlandı* iken onaylanır. | Kullanıcı düzeltmesi: "çeki onayı tüketim yaratmıyor"; çeki fiziksel olarak hazır kolileri listeler. |
| Kutu tek yerde | Reçetesinde kutu olan modelin koli ambalaj bağına kutu eklenemez (kart kaydında ret). | "Üretimde tüketilmişse paketlemede düşmesin" kuralını çift başına izlemeden, tanım düzeyinde garanti eder. |
| Ambalaj yetmezliği | Koli hazırlama kesinleşmez; eksik depo bazında; başka depodan sessiz düşüm yok. | 3.3'teki genel kural ve karar D; ambalaj için ayrı gevşeklik açmak eksi karton stoğunu gizlerdi. |
| Söküm | Satır başına kullanılabilir miktar; yalnız o kadar AMİ; kalanı tüketilmiş. | Kullanıcı kuralı; sökümde otomatik tam iade kullanılamaz ambalajı stokta gösterirdi. |
| Geçiş öncesi hazır koliler | Geriye dönük AMB yok; işaretli. | O kartonların gerçek tüketim zamanı bilinmiyor; geçmiş stok uydurulmaz. |
| Kalan miktar seçenekleri | Eksik koli / farklı paketleme / bu sevkte gönderme; varsayılan yok, kullanıcı seçer. | "Sistem olmayan ürünü tamamlamasın" ve "açıkça gösterilsin". |
| Ağırlık bileşenleri | Boş kutu, boş dış koli, ek ambalaj ayrı alan; toplam dara girilmez; brüt sunucuda bileşenlerden. | "İç kutular brüte iki kez eklenmesin". |
| Tahmini / ölçülen toplam | Ayrı toplamlar; ölçülen kısmi ise "n / N koli" yazılır, karma toplam yok. | Ölçülen ile tahmini karışınca hangisinin beyan edildiği belirsizleşir. |
| Ölçülen–tahmini farkı | Yalnız uyarı (ürün sapma sınırı); kapı yok. | Talep yalnız ayrı tutmayı istedi; sevki tıkamak istenmedi. |
| Depo bazında yetki | İlk sürümde yok (yetki fiş türü bazında). | İş değişmedikçe karmaşıklık. Gerekirse eklenebilir. |

### 10.3 Senden beklenen kararlar (işi değiştiren, henüz cevaplanmamış)

| # | Soru | Seçenekler | Önerim |
|---|---|---|---|
| S6 | Geçiş (plan bölüm 9.1–9.8): açık dönem kimliği (D0 / D1), kesim öncesi akıbet listesi, D0 belgelerinin kesim sonrası yolları, depo × varyant sayımıyla açılış, durdurma / düzeltme yolu. | 217: 16 sınıf 0. 218 canlı: açık satış 5 (hiç karşılanmamış; kullanıcı: dokunulmaz, akıbet kararı bekliyor), geri kalan açık kalemler 0; 4 geçerli stok hareketi. 219 canlı: v1 katkısı yok (eski tablo ve göç fişi yok), 4 bakiye = 4 elle giriş fişi (Σ 27). | Plan hazır; UYGULAMA ONAYI YOK. Arşiv, sayım açılışı, kesim yapılmadı. |
