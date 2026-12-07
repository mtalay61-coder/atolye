# 177 — Dört bölüm kapanışı: zincirin 44 kalanı, cari tutar / kur, emir bağı (6 Aralık)

> **GÜNCELLEME (6 Aralık, Z3 sunucuda — §8–§12):** aday **1.744.238** (229 / 230 terk), geri dönüşü **1.744.239** (221 kodu). Sunucu
> paketleri (YEREL, KURULMADI): **178** rezervasyon tüketimi fişle aynı işlemde, **179** cihaz sürüm izi (163 / 178 öncesi doğrulama),
> **180** cari başlık ↔ hareket / kasa tutarı. Son kodla zincir **737 / 0**, cari 211 / 0, tam koşu 280 AYNI. Numaralar 167 **on beşinci
> düzen**. §3'teki "tarayıcı kapalı an AÇIK" ve §4'teki "R5 sunucu denetimi AÇIK" bu sürümde kapandı (178 / 180 kurulursa).

> **GÜNCELLEME 2 (6 Aralık, on altıncı düzen — §13):** 238 / 239 TERK — 178 uygulama açıkken kurulunca / geri alınınca tüketim
> kayboluyordu (B-178) ve sürüm kapısına takılan bekleyen kayıt güncellemeden sonra kendiliğinden gönderilmiyordu. Aday **1.744.247**,
> geri dönüş **1.744.248** (221 kodu); ambalaj 249 / 250, derin 251–255. 178 yeniden yazıldı (kapı 247, `rez_tuketim_tamamla`). 180'in
> adı düzeltildi: KISMİ cari tutar denetimi — bütün tutar / kur hatalarını engellemez (§13.4). Karar raporu `182`.

Kullanıcı: "Planlama paketlerini sabitle; yeni özellik ekleme. Öncelik dört bölümün uçtan uca kapanışı … 607 geçti / 44 kaldı sonucunu
'tamamlandı' sayma." Dal `claude/dort-bolum-kapanis` (#404 başı `7187f26` üstüne), aday **1.744.229**, geri dönüşü **1.744.230** (221 kodu).
YAPILMADI: main'e birleştirme, `surum.json`, 163 / 174 kurulumu, canlı veri ya da geçmiş veri düzeltmesi, PR açma (PR'lar taslak kaldı).

## 1. Zincirin 44 kalanı — beş bulgu altında

Kaynak: `zincir-dort-bolum.js`, 1.744.221 istemcisi + `pk174` (önceki koşu, 607 / 44). Her ✗ denetim aşağıdaki beşten birine düşer
(Z4 ve Z5'in denetimi yok — zincirde ölçülemeyen iki gözlem). Sayım: 5 + 24 + 15 + 0 + 0 = **44**.

| # | Denetim (adet · nerede) | Beklenen | Gerçekleşen (221) | Kayıt etkisi | Önem | Durum (229) |
|---|---|---|---|---|---|---|
| **Z1** | 5 · S5 kısmi sevk | karşılanan 4, sevk −4, mamul 2, müşteri 400 ₺, borç 400 ₺ | karşılanan 8, sevk −8, mamul **−2**, müşteri **800 ₺**, borç 800 ₺ | **VERİ + TUTAR**: `stk_hareket` 4 çift fazla çıkış (mamul eksiye), `car_hareket` 400 ₺ fazla borç, sipariş kaleminin karşılananı 4 fazla. Neden: fiş matrisi (255) aynı ürün + renk + bedende yalnız ilk kalemi gösteriyor, bölünmüş sipariş kaleminin ikinci parçası görünmeden kaydediliyordu | **KRİTİK** | **KAPANDI** — bkz. §2 |
| **Z2** | 24 · S3 (5), D (5), E2 yeniden teslim (5), F (5), E1 ilk iki adımın "deri" + "tüketim"i (2 + 2) | rez. tüketilen 2, kalan ihtiyaç 1, deri 18, ayrılmış 1, tüketim −2 (eski test beklentisi: elle verilen hammaddenin 4/6'sı) | rez. tüketilen 3, kalan ihtiyaç 0, deri 17, ayrılmış 0, tüketim −3 | **YOK — beklenti hatası.** DEVAM-NOTU "Elle verilen anahtar" kuralı: İşi Ver'de elle verilen hammadde ilk teslimde tamamen tüketilir; emir bitince toplam aynı. Kayıtlar kurala uygun, test beklentisi yanlıştı | yok (veri / tutar hatası değil) | **BEKLENTİ DÜZELTİLDİ** (`BEK.S3`, gerekçesiyle) — aynı 24 denetim 229'da ✓ |
| **Z3** | 15 · E1 tarayıcı kapandı (5), E1 yeniden açılış (5), E1 kalan 2 teslim (5) | rez. tüketilen 3, kalan ihtiyaç 0, ayrılmış 0, serbest 17, "rezervasyonun tüketileni = emrin hammadde tüketimi" | rez. tüketilen **0**, kalan ihtiyaç **3**, ayrılmış **3**, serbest **14**, iç eşitlik 0 ≠ 3 | **VERİ (rezervasyon satırı)**: `stok_rezervasyonlari.tuketilen` yazılmadı; stok hareketleri ve fiziksel stok DOĞRU, tutar yok. Etkisi: hayalet ayrılmış 3 → serbest stok eksik, kalan ihtiyaç fazla (gereksiz alım / planlama kararı). Neden: teslim yanıtı kaybolup tarayıcı kapanınca rezervasyon yazması hiç gönderilmiyordu | **ORTA** | **KISMEN KAPANDI** — aynı cihaz açılınca onarılıyor (E1 yeniden açılış + kalan teslim ✓, 10 denetim); kapalı olduğu an (5 denetim) AÇIK — bkz. §3 |
| **Z4** | 0 (zincirde gözlem) | "Fişe koy" fişe kalem koyar | bir şey yapmıyor | yok — kullanıcı işi tekrar eder | düşük | **GÖSTERİM / AKIŞ** — düzeltilmedi (yeni özellik sayılmadı) |
| **Z5** | 0 (zincirde gözlem) | siparişe bağlı iade zincir adımı | zincirde yol yok; iade yalnız cari fişiyle | yok — cari kapanışında A12 / A13 iade doğru | düşük | **ÖLÇÜM BOŞLUĞU** — düzeltilmedi |

**Yalnız gösterim / ölçüm farkları (veri ya da tutar etkisi YOK):** Z4 ("Fişe koy"), Z5 (zincirde siparişe bağlı iade yolu yok).
Z2 de veri hatası değil, test beklentisi hatası. **Veri / tutar hataları:** Z1 (kapandı), Z3 (kısmen kapandı, açık kalan an §3).

## 2. Z1 — satış fişinin gizli ikinci satırı (önce / sonra)

Düzeltme `src/255-stokfisi.jsx`: düz hücre aynı ürün + renk + bedendeki BÜTÜN kalemlerin toplamını gösterir (`data-fis-hucre-kalem`),
girilen miktar `hucreMiktarDagit` ile kalemlere sırayla dağıtılır (son kalem hariç her biri en çok kendi sipariş kalanı), 0'a düşen kalem
çıkar, × o bedenin bütün kalemlerini siler. Her parçanın sipariş bağı korunur; `siparisKalan` yalnız ekranda, kayda girmez.

| Senaryo | Önce (221, `sonuc-z1-once-221.txt`, 58 / 28) | Sonra (229, `sonuc-z1-sonra-229.txt`, 87 / 0) |
|---|---|---|
| Z1A — 40'tan 8 (6 + 2) tek fiş | ekranda 40=4 görünürken 4 + 4 kayıtlı; 8 girilince "Fazla teslim yapılmadı", HİÇBİR ŞEY kaydedilmedi | tek fiş, 2 satır, 8 çift: ilk kalem 6 / 6, bölünen 2 / 4 |
| Z1B — iki kısmi sevk 4 + 3 | 1. sevk 8 çıkardı (4 görünür + 4 gizli), 2. sevk açılamadı | 4 + 3; ilk kalem 6 / 6, bölünen 1 / 4; iki fiş |
| Z1C — yanıt kaybı + yeniden deneme | tek fiş ama 8 çift, 800 ₺ | tek fiş, 4 çift, 400 ₺; yenilemeden sonra aynı |
| ANA S5 kısmi sevk (zincir) | 5 ✗ (yukarıdaki Z1 satırı) | 26 / 26 |

Aynı ürün iki kez düşmüyor: Z1A–Z1C'de her fişin satır sayısı, adet toplamı ve kalem başına karşılanan ayrı denetleniyor (6 / 6 ✓);
mamul hiçbir adımda eksiye düşmüyor.

## 3. Z3 — teslim yanıtı kaybında rezervasyon tüketimi

Düzeltme (istemci, `025` / `079` / `080`): teslimden ÖNCE rezervasyon farkı (`rezTuketimFarki`) cihazdaki bekleyen kayda
(`bekleyen:rezTuketim`, istek kimliğiyle) yazılır; başarıda silinir. Açılışta (9 sn) ve dakikada bir, bekleyen kayıt için sunucuda o
isteğin fişi aranır: fiş varsa fark uygulanır (`rezTuketimFarkiniUygula`: değer zaten "sonra"ysa dokunmaz, "önce"yse "sonra" yapar,
başka bir değerse yalnız farkı ekler, [0, miktar] aralığında) ve kayıt silinir; fiş yoksa ya da iptalse kayıt atılır (5 dk sonra),
rezervasyon artık yoksa atılır. Otomatik geçmiş düzeltme DEĞİL: yalnız bu cihazın gönderemediği kendi yazmasını tamamlar.

Sınır (AÇIK, 5 denetim): cihaz kapalıyken sunucudaki rezervasyon tüketilmemiş görünür; **başka cihaz onaramaz** (bekleyen kayıt o
cihazda). Bu anı kapatmanın tek yolu tüketimi fişle AYNI sunucu işleminde yazmaktır; fiş defterinin `alt_yaz`'ı yalnız
`siparis_kalemleri` / `uretim_atamalari` kabul ediyor (`stok-v2/alt-v2.sql:48`) → canlıdaki fiş defteri sunucu paketinin değişmesi
gerekir (kalem karşılananındaki gibi artış: `fis_kalem_artis` benzeri `rezervasyon tüketim artışı`). Bu tur kapsam dışı bırakıldı (yeni
sunucu paketi); karar kullanıcıda. 080 (ara proses) çok fişli kısmi durumda bekleyen kayıt yalnız son hazırlığın isteğine bağlanır
(uç durum).

## 4. Cari: başlık ↔ hareket tutarı, farklı birimde peşin kur

`cari-kapanis.js` (önce 221 istemcisi `sonuc-cari-kapanis-once-221.txt` 207 / 5 → sonra 229 `sonuc-cari-kapanis.txt` **212 / 0**).

**R5 — gerçek fiş yolunda tutarsız kayıt var mı?** K bloğuna eklenen denetim: ekrandan kesilen bütün geçerli fişlerde her yönün cari
satır toplamı = `stk_fis.tutar` (virmanda iki ayak da başlık tutarında). **24 fişte 0 uyumsuzluk — önce de sonra da.** Yani meşru istemci
tutarsız kayıt üretmiyor. Sunucu ise karşılaştırmıyor: R5 gözleminde değiştirilmiş yük (cari satırı 999 EUR, başlık 70 TRY) 200 ile
kabul edildi (gözlem fişi iptal edildi, bakiyeler eski hâlde ✓). Bu açık yalnız değiştirilmiş / bozuk istemciyle tetiklenir; kapatmak
fiş defterinde sunucu denetimi ister → AÇIK, kayıtlı (sunucu paketi kapsam dışı).

**A6 — farklı birimde peşin tahsilatın kuru kayıttan yeniden hesaplanabiliyor mu?** HAYIR idi: kur hiçbir yere yazılmıyordu
(`stk_fis.kur`, `car.ek.kur`, `kas.veri.kur` boş). Tam sayı kurda (40) iki tutarın bölümü kuru veriyordu ama kesirli kurda vermiyor —
kasa tutarı 2 haneye yuvarlanıyor: A6K (yeni senaryo) sistem kuru 41,3721, 33,33 $ → 1.378,93 ₺; 1.378,93 / 33,33 = **41,372037**. Sistem
kuru sonradan değişince kur kayıttan kaybolur. Düzeltme (`078-fisyaz.jsx`): peşin kasa satırına cari kartı tahsilatıyla AYNI biçimde
`kur` (1 cari birimi kaç kasa birimi) + `cariPB` + `cariTutar`; cari satırına kalem çevrimiyle aynı sözleşmede `kur` / `kurHedef`. Aynı
birimde hiçbiri yazılmaz (eski kayıtla aynı). Sonra: A6K kur 41,3721 kayıtta, `cariTutar × kur` 2 haneye yuvarlanınca kasa tutarı ✓;
K kur denetimi: farklı birimli 4 cari ↔ kasa satırının hepsinde kur kayıtta ✓ (önce 2'sinde yok: A6, A6K). Birim testi
`birim-fisyaz-gerial.js` 2k: USD → TL, EUR → USD çapraz, aynı birim. Geçmiş kayıtlar düzeltilmedi (eski peşin satırlarında kur yok).

## 5. Emir bağının boşaltılması (KR145)

Önce (174 eski, `pk174`): eski cihaz REST ile siparişe bağlı emrin `rezervasyon_siparis_id`'sini boşaltınca KR137 / KR144 düşüyor →
planlanmış kalem bağsız sayılıyor (bağsız miktar 2 → 5), aynı kalem yeniden planlanabiliyor (ikinci emir = fazla planlama), planlı kalem
silinebiliyordu (`sonuc-emir-bag-sina.txt` önce bölümü 16 / 8).

Düzeltme (`174-plan-kaydi-uygula.sql` — sha256 önce `a8973f8efbf7369d1c5de8f1cb57962dff8a0fb7d6e7285722bd0e1aadd01492`, şimdi `de1c95c26ded759403702c91df3715bce58f782c4fe539694c9e98155f30d9d8`; geri al değişmedi `183b1827…b317`; `pln_emir_koru`): bağ boşaltma şu üçü birlikteyse reddedilir (**KR145**): sipariş var ve İptal
değil · o siparişin bir kalemi bu emre planlı (`pln_uretim_ref = siparis_no`) · bu oturum o siparişin iptal danışma kilidini
(`fis_siparis_iptal:<id>`) tutmuyor. Meşru yollar kilidi tutar ya da plan işlemidir: `fis_bag_coz` (sipariş iptali / fiş silme),
`uretim_plan_geri_al`, JWT'siz yönetici, zaten İptal sipariş, planlı kalemi olmayan emir, bağsız emir yazması.

Sonra (`pk174k`): **23 / 23** — EB1 tekil / upsert / toplu güncelleme → KR145; bağsız miktar 2'de kalır; yeniden planlama KR131,
planlı kalemi silme KR137; ikinci emir yok; emir siparişe bağlı kalır. EB3 meşru yolların hepsi çalışır. EB4: meşru `fis_bag_coz`
iptali sürerken eski cihazın bağ boşaltması kilitte bekler; iptal commit olunca bağ zaten boş olduğundan yazması etkisiz kalır, hata
yok; son hâl: sipariş İptal, emir bağsız (veri tutarlı, meşru iptal bozulmadı). Plan kaydı
sınaması 240 / 240 ("M eski sıra" artık KR145 — bu sıra yalnız fiş defteri OLMAYAN sunucuda oluşur). Kapsam dışı: bağlı emrin
`siparis_no`'sunu değiştirmek ve emri silmek (ayrı tetikleyiciler; bu turda dokunulmadı).

## 6. Aynı zincir yeniden (düzeltmelerden sonra)

| Koşu | Sonuç |
|---|---|
| Zincir, 229 + `pk174k` (174 KR145'li, R18) — `sonuc-zincir-dort-bolum.txt` | **732 geçti · 5 kaldı** (önce 607 / 44; Z1A–Z1C eklendi). Kalan 5 = E1 "tarayıcı kapandı" anı (Z3, §3). **TAMAMLANDI SAYILMAZ.** |
| Cari kapanışı, 229 | 212 / 0 (önce 207 / 5) |
| Plan kaydı sunucu sınaması, `pk174k` / `r17_174k` | 240 / 240 · 240 / 240 |
| Emir bağı sınaması, `pk174k` / `r17_174k` | 23 / 23 · 23 / 23 |
| `./yap.sh` 229 | bütün denetimler temiz, derleme OK |
| `./test/kosu.sh` 229 (KOSU_IS=4) | birim testleri 0 ✗ (2602 ✓), **280 senaryonun hepsi AYNI**, FARKLI yok — `test/inceleme/sonuc-tam-kosu-1.744.229.txt` |
| Sürüm sırası birimi (on dördüncü düzen) | 0 kaldı, 321 geriye dönüş adımı |

R17 notu: zincir ve cari R18 şablonunda koştu (canlı R17). 174 R17'de sunucu düzeyinde sınandı (yukarıda); ekran zinciri R17'de
koşulmadı → 163 yayın sırasında 174'ten ÖNCE (167 sıra 0b), böylece kurulan = sınanan.

## 7. Yayın planında 163 ve açık kalanlar

- **163 (Paket R 18)**: 167 on dördüncü düzende **sıra 0b** — #401'den önce, tek başına (istemci önkoşulu 186 zaten yayında; 164
  "0 PARMAK İZİ" ile R17 gövdesi doğrulanır → 163). Önceki düzenler 163'ü "ayrı karar" diye atlıyordu; bu, R18'de toplanan kanıtla R17
  canlısı arasında sınanmamış bir birleşim bırakıyordu.
- **171** (canlıdaki hareketsiz teslim / geçmiş tutarsızlık taraması) doğru projeyle ilişkilendirilmedi — **AÇIK, ayrı iş**: 175 ile aynı
  SQL Editor oturumunda çalıştırılmalı; sonuç gelmeden geçmiş veri hakkında hüküm yok, otomatik düzeltme yok.
- Açık: Z3 kapalı cihaz anı (sunucu paketi gerekir), R5 sunucu denetimi (sunucu paketi gerekir), Z4, Z5, #401 / #403 / #404 dallarındaki
  167 kopyası on üçüncü düzende (GEÇERSİZ).

## 8. Z3 sunucuda — rezervasyon tüketimi fişle aynı işlemde (178, istemci 1.744.238)

Kullanıcı (Z3 onayı, canlı kurulum onayı DEĞİL): "Rezervasyon tüketimi, teslim fişi ve stok hareketleriyle aynı veritabanı işleminde
yazılsın … Tarayıcı kapanıp bir daha açılmasa bile başka cihaz doğru rezervasyon ve ihtiyacı görsün."

- **Sunucu** `178-rezervasyon-tuketim-uygula.sql` (sha256 `d6bf3408…3e8b`; geri al `2341c79a…139d`): `fis_kes_rez` = `fis_kes` +
  rezervasyon farkı TEK işlemde; `fis_iptal_rez` = toplu iptal + izi olmayan (178 öncesi) fişlerin geri alma farkı; `rez_tuketim_tamamla`
  = 1.744.229 açılış defterinin geç tamamlaması. Kural istemcide kalır (FIFO, elle verilen toplam ilk teslimde, kısmi teslimde o teslimin
  adedi, rezervasyonu aşan kısım rezervasyonsuz); sunucu BAĞI (fiş üretim fişi, emir sunucuda ve siparişe bağlı, rezervasyon o
  siparişin, ürün / renk / ölçü fişte), MİKTARI (artış ≤ fişin çıkış satırları; "-EkMalzeme" düşmez) ve DEĞERİ (satır kilidi altında
  önce = güncelse sonra, değilse fark; 0 ≤ tüketilen ≤ miktar) doğrular. Uygulanan fark `rez_tuketim_iz`e yazılır; fiş hangi yoldan
  iptal edilirse edilsin tetikleyici izi AYNI işlemde tersine çevirir (geri alma = uygulanan kadar). Aynı istek ikinci kez → `zatenVar`,
  fark uygulanmaz. REST'ten gelen `tuketilen` değişikliği yok sayılır (eski istemcinin sonradan gelen yazması ikinci kez uygulanamaz).
  Ret kodları KR146 (yük) / KR147 (bağ) / KR148 (miktar) / KR149 (rezervasyon yok); hepsinde fiş dahil hiçbir şey yazılmaz.
- **Kurulum önkoşulu:** `min_istemci_surum` ≥ 1.744.238 değilse dosya HİÇBİR ŞEY yapmadan durur (eski istemcinin REST tüketimi yok
  sayılacağı için tüketim kaybolurdu). Sıra 167 sıra 4a: 238 yayında → 179 izi eşik 238'de temiz → `min_istemci_surum = '1.744.238'` → 178.
- **İstemci 1.744.238** (`078` / `079` / `080` / `100`): teslim ve geri alma önce `fis_kes_rez` / `fis_iptal_rez`'i dener; işlev yoksa
  (PGRST202) 229 yoluna (fiş + ayrı yazma + açılış defteri) döner. Birim `birim-rez-sunucu.js` 11 / 11.
- **Sunucu sınaması** `rez-tuketim-sina.js` (gerçek 1.744.238 yükü, zincir ANA S2 anlık görüntüsü): **47 / 0** (`sonuc-rez-tuketim-sina.txt`);
  180 de kuruluyken **47 / 0** (`…-180.txt`); 178 geri alınınca **8 / 39** (`…-GERIAL.txt` — korumaların kalktığının önce kanıtı).
  Kapsam: normal, aynı istek, geç tamamlama, iptal, çift iptal, iptal + tamamla, kısmi, aşan, kırpma, başka cihazın payı, 11 ret (bağ /
  miktar / biçim — hiçbiri yazmaz), eski istemci AT001, başlıksız AT001, REST tüketimi yok sayılır, eski yol + tamamla, eşzamanlılık
  (REST fiş işlemini bekler, aynı istek eşzamanlı → zatenVar, iptal sürerken tamamla).

## 9. Cari başlık ↔ hareket tutarı sunucuda (180)

Kullanıcı: "Para birimi, defter, KDV ve bağlı peşin makbuz ayrımlarını dikkate al; farklı toplamları körlemesine eşitleme."

`180-cari-tutar-denetimi-uygula.sql` (sha256 `230765f9…4cad`; geri al `59e9421d…2a2a`; salt okur sınıflama `baf11263…95`): `stk_fis`'e
ERTELENMİŞ kısıt tetikleyicisi (işlem sonunda; `fis_kes`'e dokunulmaz). Sınıf fişin aile / önekinden; her sınıfın KENDİ eşitliği:

| Sınıf | Eşitlik | Bilerek denetlenmeyen |
|---|---|---|
| S ürünlü alış / satış, sipariş teslimi (stok AF / SF) | başlık = Resmi OLMAYAN satırların toplamı **ya da** bütün satırların toplamı (B-R: Resmi defterli fişte istemci 0 yazar); satır birimi ve defteri = başlığınki | başlıkta birim yok + satırlar karışık birimde → toplam (farklı birimler toplanmaz) |
| P para fişi (TH / ÖD / açılış / virman / bağlı makbuz) | her YÖNÜN satır toplamı = başlık (virmanda iki ayak); birim, defter = başlık | Muhasebe `ek.resmiTutar` (başka birim) |
| U üretim (ÜRT) | başlık = işçilik satırları toplamı | defter (işçilik firma ayarındaki defterde) |
| KDV (her sınıf) | `kdvOrani` SAYI olan satırda tutar = matrah + KDV, KDV = matrah × oran (0,01) | oran null (işçilik) |
| KUR (kasa ayağı) | `cariTutar × kur` = kasa tutarı (0,011), `cariPB` fişin cari birimi | kur yazılmamış eski kayıt |
| KASA (TH / ÖD makbuzu) | kasa `cariTutar` toplamı = başlık; `cariTutar` yoksa ve satır aynı birimli hesap bildiriyorsa kasa tutarı = başlık | farklı birim + `cariTutar` yok (238 öncesi peşin) |

Bağlı peşin makbuz AYRI fiştir: ana satış fişinin toplamına katılmaz / ondan düşülmez; makbuz kendi başlığıyla denetlenir; makbuz reddi
ana fişi de yazdırmaz (tek işlem). Ret KR150 — hiçbir şey yazılmaz. Yalnız kurulumdan SONRA, kullanıcı oturumunda (JWT) kesilen fişler;
geçmiş fişler düzeltilmez (salt okur sınıflama yalnız gösterir). İstemci önkoşulu yok.

- **Sınama** `cari-tutar-sina.js` — gerçek 15 yük (238 istemcisinin cari kapanışında gönderdiği): **48 / 0** (`sonuc-cari-tutar-sina.txt`).
  A meşru 15 yük + 4 bağlı makbuz kabul, bulgu yok (S 9, P 10); aynı istek → zatenVar. B ürünlü satış: başlık / birim / defter / matrah /
  KDV / R5 (999 EUR) → KR150, hiçbir şey yazılmaz; KDV oranı null kabul; Resmi defter başlık 0 ve 240 kabul, 100 ret; karışık birim
  kabul. C para: kur, cariPB, kasa ↔ cari, aynı birim kasa, eski biçim (kabul), virman ayakları, açılış defter / tutar. D bağlı makbuz:
  makbuz tutarı / kasa / defter, ana başlığa peşini ekleme / çıkarma → KR150; meşru S 150 + P 100. U üretim: başlık / işçilik → KR150,
  işçilik Resmi defter kabul, gerçek teslim yükü kabul. K kapsam: JWT'siz yazılır (bulgu sonradan okunur); **180 geri alınınca 7
  değiştirilmiş yük KABUL** (önce kanıtı); L salt okur sınıflama = `car_tutar_bulgu` (8 bulgulu fiş, fiş başına aynı kurallar).
- **Ekran** `cari-kapanis.js`, 238 + 180: **211 / 0** (`sonuc-cari-kapanis.txt`; R5 değiştirilmiş yükü artık KR150, meşru fişlerin hiçbiri reddedilmedi). Eski istemci
  221 + 180: **208 / 3** (`sonuc-cari-kapanis-221-180.txt`) — 3 kalan yalnız 229 / 238 ile gelen peşin kur kaydını ölçen denetimler (221
  kur yazmaz: beklenen); KR150 yine yalnız R5'te → 180 eski istemcinin meşru fişlerini durdurmuyor.
- **KASA kuralı bu turda eklendi** (ilk tasarımda peşin makbuzun kasa ayağı başlıkla karşılaştırılmıyordu — cari 11 / kasa 10 USD
  karşılığı kabul edilirdi; C3 / C4 / C6 / D2 / D3).

## 10. 163 öncesi cihaz sürüm doğrulaması (179)

Kullanıcı: "163 öncesinde cihazların uygun sürümde olduğunu doğrulama adımı bulunsun."

`179-cihaz-surum-izi-uygula.sql` (sha256 `363a8e96…186f`; geri al `96174fee…dd73`; salt okur `4dfe31f1…c4a5`): sürüm kapısı olan her
tabloya (`stk_istemci_koru`, 38 tablo) iz tetikleyicisi; kullanıcı oturumundaki her yazma işlemi [e-posta, `x-atolye-surum`] çiftini
`stk_cihaz_surum`a işler (işlem başına bir; başlıksız / geçersiz ayrı). Hiçbir yazmayı durdurmaz. Salt okur karar: eşik altı satır yok
(özet "eşik altı 0") → `min_istemci_surum` eşiğe → sunucu paketi. Sınama `cihaz-surum-sina.js` **12 / 0** (`sonuc-cihaz-surum-sina.txt`):
kurulum her korumalı tabloda, iki kez kurulum, authenticated iz tablosunu okuyamaz; 180 / başlıksız / geçersiz EŞİK ALTI → yeniledikten
sonra "sonra yeniledi", eşik altı 0; aynı iz eşik 238'de 4 eşik altı (178 kapısı kapatılmaz); kapı 186'da 180 ve başlıksız AT001,
reddedilen yazma izi büyütmez; geri al: tetikleyici yok, tablo kalır, yazma sürer. Sınır: cihaz değil oturum (e-posta) izlenir; yalnız
okuyan cihaz izde görünmez (ilk yazmasında kapı onu durdurur — veri kaybı yok, yeniden dener).

## 11. Eski / yeni istemci × sunucu matrisi

| İstemci | Sunucu | Sonuç | Kanıt |
|---|---|---|---|
| 1.744.238 | 174 + 178 + 180 (`pk178c180`) | **737 / 0** — 13 senaryo, E1 "tarayıcı kapandı" dahil | `sonuc-zincir-dort-bolum.txt` |
| 1.744.238 | 174, 178 YOK (`pk174k`) | 467 / 5 — ANA, E1 (yeniden açılış + kalan teslim), E2, D, F geçer; 5 ✗ yalnız E1 "tarayıcı kapandı" anı (başka cihaz tüketimi görmez — 229 ile aynı sınır). Fiş yolu düşmez (PGRST202 → 229 yolu) | `sonuc-zincir-238-178siz.txt` |
| 1.744.229 / başlıksız | kapı 238 + 178 | AT001 "uygulamayı yenileyin" — hiçbir şey yazılmaz | `rez-tuketim-sina` T6 |
| 1.744.238 | 178 geri alındı | istemci 229 yoluna döner; sunucu korumaları yok (8 / 39) | `…-GERIAL.txt` |
| 1.744.238 / 1.744.221 | 180 | meşru fişlerde KR150 yok (211 / 0; 208 / 3 — 3 kalan 221'de kur yazılmaması) | `sonuc-cari-kapanis*.txt` |
| 1.744.221 kodu (239) | 178 kurulu | KULLANILMAZ: 221 rezervasyonu REST ile yazar, 178 yok sayar → önce 178 geri al (167 sıra 4) | tasarım (178 koruması) |

## 12. Son kodla koşular (6 Aralık, on beşinci düzen)

| Koşu | Sonuç |
|---|---|
| Zincir, 238 + `pk178c180` (174 KR145 + 178 + 180, kapı 1.744.238, R18) — `sonuc-zincir-dort-bolum.txt` | **737 geçti · 0 kaldı** (13 senaryo; önceki 229 koşusunun 5 kalanı — E1 tarayıcı kapalı anı — kapandı) |
| Zincir, 238 + `pk174k` (178 YOK) — `sonuc-zincir-238-178siz.txt` | 467 / 5 (ANA, E1, E2, D, F; 5 = E1 kapalı an — 178'siz beklenen) |
| Cari kapanışı, 238 + 180 / 221 + 180 | 211 / 0 · 208 / 3 (3 = 221'de kur kaydı yok, beklenen) |
| 178 sunucu sınaması (rz178_s2 / + 180 / geri alındı) | 47 / 0 · 47 / 0 · 8 / 39 |
| 180 cari tutar sınaması | 48 / 0 |
| 179 cihaz sürüm izi sınaması | 12 / 0 |
| `./yap.sh` 238 | bütün denetimler temiz, derleme OK; 238 sha256 `b922f9d1b66e2b12ccf40187ff8df40db9380bc5ce749013a929d4f01ea63ba7` |
| `./test/kosu.sh` 238 (KOSU_IS=4) | birim 0 ✗ (2620 ✓; `birim-rez-sunucu` dahil), **280 senaryonun hepsi AYNI** — `sonuc-tam-kosu-1.744.238.txt` |
| Sürüm sırası birimi (on beşinci düzen) | 0 kaldı, 321 geriye dönüş adımı, eşik denetimleri; #401 / #403 / #404 dallarında da 0 kaldı |
| Geri dönüş 1.744.239 | 221 HTML'inden, fark yalnız 5 sürüm satırı; sha256 `db99da7d921b7417d475343c9b2d5c0a9242f299953d14914f2c4f5ebc27f2bb` |

Açık kalanlar: **171** (doğru projede geçmiş tarama, AYRI AÇIK); Z4, Z5 (zincirde ölçülemeyen iki gözlem); B-R (Resmi defterli ürünlü
fişte başlık 0 — istemci gösterimi; sunucu iki toplamı da kabul eder, düzeltme kararı kullanıcıda); 178 / 179 / 180 / 163 / 174 canlı
kurulumu ayrı onay; geçmiş veri düzeltmesi yok.

## 13. On altıncı düzen — 178 geçişi, kapıya takılan kayıt, 180'in kapsamı (6 Aralık, istemci 1.744.247)

Kullanıcı: "Yeni özellik ekleme; kurulumda oluşan kayıt kaybını kapat. 178 geçişi: oturumdaki eski paket bilgisiyle teslim yapılınca
tüketim kaybolmasın … Sürüm kapısına takılmış bekleyen kayıtların, uygulama güncellenince kaybolmadan veya çift yazılmadan nasıl
sonuçlandığını ölç. Cari için kapsamı doğru adlandır: 180, bütün tutar/kur hatalarını engellemiyor."

### 13.1 B-178 — kök neden ve düzeltme
238 sunucu işlevinin yokluğunu oturum boyunca hatırlıyordu; 178 kurulunca da `fis_kes` + REST rezervasyon yazması gönderiyordu, 178'in
koruması (`rez_tuketilen_koru`) REST `tuketilen`ini SESSİZCE yok sayıyordu ve onarım kaydı yazma kuyruğa girer girmez siliniyordu →
tüketim kaybı. Geri alma penceresinde de düşürülmüş işlev 42883 veriyor, teslim "kaydedilemedi" diyordu. 1.744.247: her fiş
`fis_kes_rez` / `fis_iptal_rez`i yeniden dener; düz `fis_kes`ten sonra tüketim `rez_tuketim_tamamla` (yoksa REST) ile yazılır; onarım kaydı
teslimden önce yazılır ve yalnız sunucu onayında ya da sunucudaki `tuketilen` gerçekten değiştiyse (`rezYazmasiEtkiliMi`) silinir; 42883
"işlev yok" sayılır. Sunucu `rez_tuketim_tamamla` hedefe zaten eşit satırı atlar (çift yok), iş vermenin ara fişlerini `rezFisler` ile
kabul eder (değilse KR147). Sunucu sınaması `rez-tuketim-sina.js`: **56 / 0** (178 + 180 şablonunda da 56 / 0; geri alınmış 9 / 47 beklenen). Tam koşuda bulunan (`ara-proses` 3/3 → 0/3) ve düzeltilen: `rez_tuketim_tamamla` ağ hatası aldığında ya da `rez` satırı taşımayan
yanıt verdiğinde ({ fisYok }, boş gövde) yerel rezervasyon güncellenmiyor, 178 yokken sonraki tur da REST yazmıyordu. Artık yalnız `rez`
satırlı yanıt (ya da { iptal }) onaydır; öteki her durumda yerel liste güncellenir ve REST yazması gider, onarım kaydı yazma etkili olana dek kalır.

### 13.2 Gerçek PostgreSQL + ekran: aç → teslim → oturum kapanmadan 178 kur → teslim (G1–G4)
`zincir-dort-bolum.js G1,G2,G3,G4`, şablon `pk174k`, başka cihaz = ayrı tarayıcı. Önce (238): G1 / G2 ikinci teslimin tüketimi kayıp
(sunucu 1, doğrusu 2), G3 geri alma sonrası teslim kaydedilemedi — `sonuc-178-gecis-once-238.txt` (266 / 64). Sonra (247): G1 tüketilen 2,
başka cihaz rezervasyon 3 / 2, ihtiyaç 1; G2 yanıt kaybında çift yok; G3 oturum açıkken geri al → REST yolu doğru, yeniden kur → 3; G4 API
şeması bayatken onarım kaydı kalır, yeniden açılışta tamamlanır — `sonuc-178-gecis-247.txt` (**441 / 0**).

### 13.3 Kapıya takılan bekleyen kayıt (K1–K4)
Eski cihaz (1.744.221) teslim ederken kapı 1.744.247'ye çekilir; aynı cihaz 247 olarak açılır. Düzeltmeden önceki 247 derlemesi: AT001
"inceleme" işaretli kayıt dakikalık denemede ATLANIYORDU, 75 sn'de hiç gönderilmedi (kayıp değil, ama elle "Yeniden dene" basılırsa 178
kuruluyken sessiz kayıp) — `sonuc-kapi-bekleyen-once.txt` (176 / 20). Düzeltme: eski sürümün AT001'i güncellemeden sonra kendiliğinden
denenir (`030` `eskiSurumKapisiReddiMi`, `100` `bekleyenleriYenidenGonder`); bekleyen rezervasyon yazması indikten sonra sunucu okunur,
koruma yok saydıysa satır inceleme şeridine REZ178 olarak alınır (`078` `bekleyenRezYazVeDogrula`, yerel hâl saklı, günlükte güvenlik
kaydı). Sonuç `sonuc-kapi-bekleyen-247.txt` **186 / 0**: K1 / K3 (178 yok) tüketim 1, tek kez yazıldı; K2 / K4 (178 önce kurulmuş) sunucu 0,
şeritte REZ178, çift yok. AÇIK SINIR: 178'den önce kesilmiş fişin tüketimi fişsiz bağlanamaz → insan kararı; önlem kurulum sırası (kapı →
eski cihazlar güncellenir → ancak sonra 178).

### 13.4 180 — KISMİ denetim
180 başlık tutarını hareketlerle ve (kur + karşı tutar varsa) kasa ayağıyla karşılaştırır. Eksik kuru, kurun doğruluğunu, karışık birimli
toplamları, sınıf dışı ve JWT'siz yazmaları denetlemez. Güncel istemcinin kasa yazan bütün yolları (078 peşin, 265 cari kartı, 338
Ödeme & Tahsilat, 339 banka Excel) farklı birimde kuru yazıyor ve hesap tutarı girilmeden kaydetmiyor; 210 Kasa & Banka formu
erişilemez (`{false && …}`), çek kasa satırı yazmaz. Ekran: cari-kapanis 180'li **211 / 0**, 180'siz **212 / 0**. Uygulanmayan denetimlerin tablosu
`182` §4.

### 13.5 Son kodla koşular (1.744.247)
| Koşu | Sonuç |
|---|---|
| Zincir, 247 + `pk247c180` (174 + 178 + 180, kapı 247) — `sonuc-zincir-dort-bolum.txt` | **738 geçti · 0 kaldı** (G1–G4 ve K1–K4 dahil) |
| Zincir, 247 + `pk174k` (178 YOK) — `sonuc-zincir-247-178siz.txt` | 733 / 5 — 5 ✗ yalnız E1 "tarayıcı kapandı" anı (178'siz beklenen sınır, 238'de de aynı 5) |
| `./yap.sh` 247 | bütün denetimler temiz; sha256 `5e7351803c0a2d251170abd9edb1b27a9ac61446d67446e5916dab8ed56b4852` |
| `./test/kosu.sh` 247 | birim temiz, **280 / 280 AYNI** (önceki derlemede `ara-proses` FARKLI → düzeltildi, §13.1) — `sonuc-tam-kosu-1.744.247.txt` |
| Geri dönüş 1.744.248 | 221 HTML'inden, fark yalnız sürüm satırları; sha256 `05e5426169f9fa678a97f30490cd87b97d57a9ef667eae015121b7f2c819d75b` |
