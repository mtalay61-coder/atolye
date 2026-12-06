# 177 — Dört bölüm kapanışı: zincirin 44 kalanı, cari tutar / kur, emir bağı (6 Aralık)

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
