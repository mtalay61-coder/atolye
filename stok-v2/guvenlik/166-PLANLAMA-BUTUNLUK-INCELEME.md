# 166 — Planlama bütünlüğü incelemesi (4 Aralık, dal `claude/planlama-butunluk`)

Durum: **İNCELEME — düzeltme henüz yok.** Canlıda yalnız okuma (165). Geçmiş hareketler değişmez. main / surum.json / yayın bekler.
Dal `claude/tuketim-hassasiyet` (PR #400) ÜSTÜNE kurulu: ortak yuvarlama kuralı (`receteTuketimi`, `stokOndalik`, 6 hane) oradan gelir,
burada yeniden yazılmaz. İptal edilen siparişe özel reçete projesi GERİ GETİRİLMEZ.

## Kapsam ayrımı

Tüketim dalı YALNIZ teslim / İşi Ver satır yuvarlamasını ortak kurala çekti (230:40/53, 055:62, 078 iş verme, 020). **Planlama düzelmedi.**
Aşağıdaki hesaplar hâlâ kendi yuvarlamalarını ve kendi kaynak seçimlerini kullanıyor.

## Veri yolu (SAT-1013 mutabakatı bu zinciri izler — 165)

sipariş kalemi → `kalem.planlama {tip:'Üretim', referansNo}` = `uretim.siparis_no` (ya da `uretim.rezervasyon_siparis_id`)
→ emir beden adetleri × reçete satırı (rengine uyan: `rct_mamul_renk_uygun`) = **planlanan**
→ prosesteki teslim (sağlam + tamir + hurda) × reçete = **tamamlanan kadar**; fişlerde reçeteye bağlı çıkış = **tüketilen**; elle verilen ve
iade / ek ayrı → **kalan ihtiyaç** = planlanan − tamamlanan kadar
→ `stok_rezervasyonlari` (miktar − tüketilen) = **rezerve kalan**
→ alış kalemi `rezervasyonlar [{siparisId, miktar, tuketilen}]`: gelmemiş kısım (miktar − karşılanan) sırayla dağıtılır = **yoldaki**
→ `stk_stok` = **stok** (eksi olabilir, sıfıra çekilmeden gösterilir)
→ **net eksik (kayıt)** = en fazla(0, kalan ihtiyaç − rezerve kalan − yoldaki).

165 yerelde SAT-1013 benzeri kurguyla elle hesapla karşılaştırıldı (BANT yoldaki 0,3; KOLI rezerve kalan 0,6 — doğru).
Canlıda SAT-1013 için çalıştırılınca ekranların (sipariş kartı, dört Planlama sekmesi, Depo) gösterdiği sayılar bu tabloyla karşılaştırılacak.

## Canlı SAT-1013 — 165 1. sürüm sonucu (4 Aralık) ve 2. sürüm düzeltmesi

- Emir 10001: tamamlandı, 8 çift; Kesim / Saya / Temizleme her biri 8 teslim. Sipariş kalemleri 36:1, 37:2, 38:2, 39:2, 40:1 (= 8),
  karşılanan 0, sipariş durumu "Bekliyor". Bu siparişe bağlı stok rezervasyonu ve yoldaki alış YOK (tabloda hiç rezervasyon satırı çıkmadı).
- Aksesuar / Astar / Deri (iki renk): planlanan = tamamlanan kadar = tüketilen (8 / 176 / 40 / 120), kalan ihtiyaç 0. Stokları tam olarak
  bu tüketimin eksisi (−8 / −176 / −40 / −120): o varyantlarda başka hareket görünmüyor. Yuvarlama değil; stok girişi ya bu varyantlara
  yapılmamış ya da başka bir renk / adla yapılmış — sorgu bunu ayıramaz.
- Kutu / Koli 1. sürümde ikiye bölündü (plan "New Dıamond", tüketim "Tanca"). NEDEN SORGUNUN EKSİĞİ: 1. sürüm planın rengini reçetedeki
  varsayılandan aldı; sunucu (Paket R) ise değişken ambalaj satırını EMİRDEKİ ambalaj tercihine göre bekler. 2. sürüm sunucunun kuralını
  birebir uygular (değişken bayrağı, tercih rengi / eski urunId, kutusuz → plana girmez, tercih yok → işaret). Yerelde üç durumla sınandı.
  Tüketim Tanca olarak KABUL EDİLDİYSE sunucu o rengi bekliyordu; 2. sürümün canlı sonucu bunu gösterecek.
- Koli 1,01 / ortak kural 1,00: 36 ve 40 bedeninde birer çift (0,125 → 0,13) — 164'teki 0,01 yuvarlama farkının aynısı.

## Canlı SAT-1013 — 165 2. sürüm: KAYITLAR MUTABIK

Emirdeki ambalaj tercihi Tanca; Kutu / Koli planı ve tüketimi aynı renkte birleşti. Her hammaddede planlanan = tamamlanan kadar =
tüketilen (Koli hariç: 1,00 yerine 1,01 — 164'teki yuvarlama farkı), elle verilen / iade yok, kalan ihtiyaç 0, rezerve kalan 0,
yoldaki 0, **net eksik 0**. Yani kayıtlara göre bu siparişin artık hiçbir hammaddeye ihtiyacı yok. Tek açık: her varyantın stoğu tam
olarak bu tüketimin eksisi (giriş görünmüyor) — bu planlama değil stok girişi konusu.

## Aynı sipariş ekranlarda (gerçek kodla: `test/inceleme/planlama-sat1013-ekran.js`)

SAT-1013 biçimli veri (adlar genelleştirildi) 055 `siparisHammaddeIhtiyaci` (sipariş kartı) ve 230 `mrpHesapla` (Planlama / MRP) ile:

| Hammadde | Kayıt (165) net eksik | Sipariş kartı gereken / stok / EKSİK | MRP eksik |
|---|---|---|---|
| Deri Süet | 0 | 120 / −120 / **240** | 0 (stok bilinmiyor) |
| Deri Napa | 0 | 40 / −40 / **80** | 0 |
| Astar | 0 | 176 / −176 / **352** | 0 |
| Aksesuar | 0 | 8 / −8 / **16** | 0 |
| Kutu | 0 | 8 / −8 / **16** | 0 |
| Koli | 0 | 1 / −1,01 / **2,01** | 0 |

Sipariş kartı, üretimi bitmiş ve hammaddesi tüketilmiş siparişte tüketimi İKİ KEZ eksik gösteriyor: bulgu 1 (tamamlanan üretim
düşülmüyor → gereken tam sipariş) + bulgu 2 (eksi stok çıkarılınca eksik büyüyor: 120 − (−120) = 240). MRP doğru sonuca (0) ulaşıyor ama
yalnız bütün prosesler "tamamlandı" işaretli olduğu için (bulgu 3: kısmi teslimde aynı ihtiyacı tam sayar). Kullanıcı ekranda doğrulayabilir:
SAT-1013 kartının hammadde bölümü bu eksikleri göstermeli.

## Koddan doğrulanan bulgular

| # | Bulgu | Durum | Yer |
|---|---|---|---|
| 1 | Sipariş kartı (reçete ihtiyacı) tamamlanmış üretimi düşmüyor — teslim alınmış işin ihtiyacı yeniden "gereken" sayılıyor | DOĞRULANDI | 055 `g.gereken` |
| 2 | Eksi stok kartta eksiği BÜYÜTÜYOR (gereken − (−x)); MRP aynı stoğu 0 sayıyor → iki ekran farklı eksik | DOĞRULANDI | 055:74, 235 |
| 3 | Planlama yalnız prosesin "tamamlandı" bayrağına bakıyor; kısmi teslim ilerleme sayılmıyor | DOĞRULANDI | 274:18-19 |
| 4 | MRP depo rezervasyon paylaşımını (başka siparişe ayrılmış stok) kullanmıyor — serbest stok iki kez sayılabilir | DOĞRULANDI | 235 `mrpHesapla` ↔ 020 |
| 5 | `rezervasyonKarsilama` eksi stokta: `Math.max(0, …)` kırpmaları ekranlar arasında farklı yerlerde | DOĞRULANDI | 020:27, 94, 327, 362 |
| 6 | MRP 2 hane, kart 3 hane yuvarlıyor | KISMEN — satır tüketimi tüketim dalında düzeldi; ara toplamlar aşağıda | 055 / 230 / 235 |
| 7 | Proses Planlama kısmi işleri düşürüyor (`atamalar` varsa adım hiç planlanmıyor); plan kaydı tek işlem değil | DOĞRULANDI | 274:18; 078 `planlaUretim` (uretim → stok rezervasyonu → sipariş, üç ayrı yazma) |

İstemcide üretim başına GERÇEK tüketimi toplayan bir işlev yok — 1 ve 7'nin düzeltmesi bunu gerektirir (165'in `har` / `plan` bölümleri sunucu
tarafındaki karşılığıdır).

## Miktar yuvarlamaları — 1.744.132'de ortak kurala çekildi (`stokYuvarla`, 6 hane)

| Yer | Ne | Durum |
|---|---|---|
| 055 (kart) | rezerve / eksik / netEksik ×1000 | çekirdekten geliyor (6 hane) |
| 230 (MRP) fark, 235 netEksik | ×100 | çekirdekten geliyor (6 hane) |
| 235 satın alma miktarı (KAYDEDİLİR), toplamlar, rezervasyon özeti, matris toplamları | ×100 | `stokYuvarla` |
| 220 `hammaddeSatinAlmaDurumu`, `hammaddeRezervasyonDagit`, dağıtım ara toplamları | ×100 | `stokYuvarla` |

Para satırları (maliyet / tutar, 2 hane) bilerek DOKUNULMADI. 340:1928/1939 (hazır çift toplamı) başka modül, kapsam dışı. 235 `fmt`
yalnız gösterim (2 hane): 1,01 Koli 1,01 olarak görünür, 0,01 fark gizlenmez.

## Düzeltme — 1.744.132 (yerel, yayınlanmadı)

**Tek çekirdek: `src/056-ihtiyac-cekirdek.jsx`.** Kart (055 `siparisHammaddeIhtiyaci` → 340), MRP (230 `mrpHesapla` → 235) ve
Rezervasyon deposu (230 `RezervasyonDeposu` → 020 `stokDurumu`) aynı `ortakIhtiyacHesapla` sonucunu okur. Kapsam her ekranda yazılı
(`IHTIYAC_KAPSAM`):

| Ekran | Kapsam |
|---|---|
| Sipariş kartı | bu siparişin kalan üretim ihtiyacı; önce siparişe ayrılan stok ve yoldaki alış, sonra tarih sırasıyla serbest stok |
| MRP (Planlama) | bütün açık satış siparişleri + siparişsiz açık emirler; süzgeçle yalnız üretime planlı kısım |
| Rezervasyon deposu | defterdeki ayrılan miktar, sahibinin kalan ihtiyacıyla sınırlı; fazlası "ihtiyaçtan fazla ayrılmış" |

**Hesap "tüketileni toplamdan çıkar" DEĞİL; kalan iş üzerinden:**
- `yeniIs` — henüz verilmemiş iş (hedef = beden adedi − önceki proseslerin hurdası) × reçete;
- `acikIs` — verilmiş, teslimi beklenen iş × reçete; `elleAcik` — açık işte elle verilen miktar (iş başına, anahtar başına bir kez);
- `tamirAcik` — yalnız tamirin hammaddeleri; `tamirBekleyenAdet` — tamire dönen ama işi verilmemiş adet (kesin değil);
- tamamlanan beden / proses ihtiyaç doğurmaz; fire (hurda) bir sonraki prosesin hedefinden düşer.
- Gerçekleşen tüketim ve iade / ek hareketlerden (uretimId) ayrıca gösterilir, ihtiyaçtan ÇIKARILMAZ: fazla tüketim kalan üretimin
  ihtiyacını kapatmaz.
- Eksi stok kullanılabilir 0 sayılır, ayrıca "stok EKSİ" uyarısı; rezervasyonda dağıtılmaz.
- Bağ / kaynak eksikse (emir, beden dağılımı, hammadde kartı, reçete, kutu seçimi, akışta olmayan proses, teslim kaydı olmadan
  tamamlanan adım, sonuç / fiş no'suz tamamlanan iş, Satınalma planının alış siparişi) "Hesap kesin değil" + neden; sayı gösterilir,
  sessizce 0 verilmez.
- İptal edilen siparişin / siparişsiz açık emri MRP'de ayrı satır (nedeniyle); alış rezervasyonu bunlara yazılmaz.
- MRP kaynak listesi kalem payıyla: yalnız hammaddeyi gerçekten doğuran kalemler (satın alınan ürün, ürün stoğundan karşılanan,
  sevk edilmiş kalem girmez).

**Kabul (birim testi `test/birim-ortak-ihtiyac.js`, kosu.sh'ye eklendi):** SAT-1013 biçimli kurguda kalan ihtiyaç 0, net tedarik 0,
Koli gerçekleşen 1,01 (planlanan 1,0; fark görünür), eksi stok ayrı; kısmi teslim; hurda / tamir; iki siparişin aynı stoğu paylaşması;
ürün stoğundan karşılama; kısmi alış; iptal; geri alma; eksik bağlar; siparişsiz emre rezervasyon yazılmaması; 0,125 payın korunması.

**Bilinçli davranış değişiklikleri ve altın / senaryo notları (1.744.132):**
- Planlanmamış kalem serbest ÜRÜN stoğundan karşılanır (233 Mamul Deposu ile aynı kural; hazır kolideki mal serbest sayılmaz —
  koliler kart / MRP / depoya geçirildi). Kart "Ürün stoğundan karşılanan" satırında adedi yazar; ihtiyaç sessizce kaybolmaz.
  `senaryo-renk-basligi-uretim` ve `senaryo-hammadde-durum-renk` başlık / renk ölçüyor, bu kuralı değil: fikstürde Bot ürün stoğu
  (ve stoğu türeten hareketleri) sıfırlandı — altınlar DEĞİŞMEDİ.
- Kalemde plan yazılmamış ama emir siparişe `rezervasyonSiparisId` ile bağlıysa kalem o emirle üretiliyor sayılır (ikinci kez sayılmaz).
- Akışı henüz kurulmamış emir ("Planlandı", hiç adım yok): reçetenin tamamı yapılacak iş, KESİN (bağ eksikliği değil).
- Siparişsiz / iptal siparişin açık emri MRP'de görünür; bu bir KAPSAM notudur ("Siparişe bağlı olmayan açık üretim emirleri de
  sayıldı"), tek başına "kesin değil" yapmaz. Satır kesinliği satırda kalır (bir hammaddenin kartı yok diye ötekiler kesin değil olmaz).
- `altin-satin-al-dugmesi.txt` GÜNCELLENDİ: siparişsiz açık emir 10007 artık Planlama talebi → panel MRP satırından açılır (Siyah
  gereken 20, önerilen 13). Taba satırı yok: emir yalnız 41 beden, Taba reçetede yalnız 42 — defterdeki Taba 7 "ihtiyaçtan fazla
  ayrılmış". "bulunamadı" denetimi asıl hatanın metnine ("Deri bulunamadı") daraltıldı: Planlama artık kartı olmayan Taban için
  "hammadde kartı bulunamadı (Taban)" uyarısını doğru olarak yazıyor.
- Önce / sonra: `test/inceleme/sonuc-planlama-sat1013-ekran.txt` (önce) ve `sonuc-planlama-sat1013-sonra.txt` (sonra: kart = MRP =
  depo = 0; eksi stok ve gerçekleşen tüketim ayrı; Koli 1,01).

## Kurulum sırası (iki iş birbirini ezmesin)

1. **Tüketim** (PR #400): istemci 1.744.130 → canlıya 163 (Paket R 18). Geri dönüş: önce 163 geri al, sonra 1.744.131 (sıra sınandı, 169 §5).
2. **Planlama** (bu dal): #400 main'e girdikten SONRA güncel main üzerine yeniden kurulur; sürüm numarası o anki en yüksekten artırılır.
   Ortak kural fonksiyonları (`receteTuketimi`, `stokOndalik`) burada değiştirilmez, yalnız kullanılır. Sunucu değişikliği gerekirse
   Paket R 18'in parmak iziyle korunan ayrı paket olur.
3. **Ambalaj** (ayrı yerel dal): seçimler Planlama'nın kullandığı aynı kimliklerle (kalem / emir / reçete satırı) akar; ayrı hesap üretmez.

## Sıradaki adımlar

- (YAPILDI 1.744.132) Kart / MRP / rezervasyon tek çekirdek; yuvarlamalar ortak kurala.
- Açık: Proses Planlama'da kısmi işlerin gösterimi, plan kaydının tek işlem olması (bu dalda yapılmadı).
- Ambalaj ayrı dalda; Planlama çekirdeğine (056 `ambalajRengiUygula` / `ambalajKutusuzSatirMi` + kalem / emir kimlikleri) bağlanmadan
  tamamlandı sayılmaz.

## İkinci tur — 1.744.132 (kullanıcı geri bildirimi, 4 Aralık)

| İstek | Yapılan | Test |
|---|---|---|
| "stoktan karşılandı" değil "serbest stoktan karşılanabilir"; hesap, ayırma değil | Kart: "Serbest stoktan karşılanabilir (hesaplanan, ayrılmadı — ayırma koli işlemiyle yapılır)"; kalem durumu `serbesttenKarsilanabilir` | birim §12a, senaryo `serbest-stok-karsilama` |
| Aynı stok siparişler arasında bir kez | 056 `mamulSerbest` tarih sırasıyla azalır (değişmedi); toplam pay = stok | birim §12a / 12a' / 12f / 12g |
| Gerçek ayırma mevcut işlemle | Siparişin kendi HAZIR kolisi = "koliye ayrıldı" (237 `koliSiparisiniCoz`, 233 ile aynı); başka siparişin kolisi serbest değil; iptal siparişin kolisi yalnız bütün denetimler geçerse serbest (üçüncü tur) | birim §12c / 12d / 12e |
| Kesin olmayan satırdan otomatik satın alma / rezervasyon yok | 235 toplu seçim, satır kutusu, ön doldurma, rezervasyon dağıtımı atlar; elle miktar rezervasyonsuz. 010 / 230 Depo düğmeleri o satırın açığını yazmaz | senaryo (seçim kutusu 0, pencere girdisi boş, rezervasyon notu) |
| Eksik bağ ve varsayım görünsün | Her neden "<eksik bağ> — <varsayım>"; ekranda "eksik bağ: … · varsayım: …" (kart, Planlama, panel, Depo rozeti) | birim §13 (çekirdeğin her nedeninde varsayım var), senaryo |
| Pozitif stok testleri; sıfırlanan iki gösterim testi kalabilir | Pozitif stoklu birim §12 + yeni senaryo; renk-basligi-uretim ve hammadde-durum-renk değişmedi | kosu |

Proses Planlama ve tek işlem plan kaydı: AÇIK — `168-PROSES-PLANLAMA-KALAN-KAPSAM.md`.

## Üçüncü tur — 1.744.134 (kullanıcı geri bildirimi, 4 Aralık)

Numara: 1.744.132 derlenmiş ve commit'lenmişti, ama yayınlanmamıştı. Yeni kodu aynı numarayla derlemeyi `yap.sh` engeller. Bu yüzden
#401 artık **1.744.134**, geri dönüşü **1.744.135** (130 kodu). 132 ve 133 boş kalır (167).

| İstek | Yapılan | Test |
|---|---|---|
| "hesap kesin değil" satırında elle rezervasyonsuz alımın sipariş ihtiyacını KAPATMADIĞI açıkça gösterilsin | Elle miktar yazılınca 235 panelinde `data-satinalma-rezervasyonsuz` kutusu çıkar: "Rezervasyonsuz alım — siparişin ihtiyacını KAPATMAZ (Taba: 4 metre)". Kutu şunu yazar: alış hiçbir siparişe ayrılmaz, ihtiyaç sipariş ekranında ve Planlama'da açık kalır, mal gelince yalnız serbest stoğa girer, önce eksik bağ tamamlanmalı. **"Alış Siparişi Oluştur" onay kutusu işaretlenmeden kapalıdır** (düğme başlığında neden yazılı). Onay her açılış ve kapanışta sıfırlanır. Satır hücresinde "Elle N yazıldı → rezervasyonsuz alım" yazar. Alış sonrası bildirimde "N kalem rezervasyonsuz: hiçbir siparişin ihtiyacını kapatmaz" yazar (078). | senaryo `serbest-stok-karsilama`: onaysız düğme kapalı, onaylı açık, bildirim metni; alıştan sonra SAT-P2 kartı ve Planlama'da "Varsayımsal eksik ~2" AYNEN |
| Varsayımsal miktar kesin satın alma önerisi gibi sunulmasın | Panelde Net Eksik "~N varsayım" olarak soluk ve italik görünür. Başlığı: "satın alma önerisi DEĞİLDİR". Turuncu kalın sayı gösterilmez. Matris hücresi başlığında "Hâlâ sipariş edilmemiş eksik" yerine "Varsayımsal eksik ~N — hesap kesin değil, satın alma önerisi DEĞİLDİR" yazar. Ön doldurma ve rezervasyon dağıtımı ikinci turdaki gibi yok. | senaryo (`varsayimHucresi`, `planlamaSonra`) |
| İptal siparişin kolisi yalnız sipariş iptaline bakılarak serbest sayılmasın; sevk, koli durumu ve başka sipariş bağı korunacak | Yeni ortak `koliStokDurumu` (056). 233 Mamul Deposu ile Planlama AYNI kuralı okur. Sonuçlar: **sevk** (Hazır değil), **siparisin** (237 doğrudan / üretim / cari + içerik ya da üretim emrinin rezervasyonu aktif satışa bağlıysa), **serbest** (YALNIZ hepsi doğruysa: Hazır, sevk izi yok, aktif bağ yok, kolide sipariş kimliği yok, iptal işareti var, işaretli sipariş gerçekten İptal ya da silinmiş), **belirsiz** (ötekiler: stoktan düşülür, kimseye ayrılmaz, nedeni yazılır). 088'in iptal akışı `siparisId: null` yazdığı için gerçek iptal kolisi bugünkü gibi serbest kalır. | birim §14a–14o (15 durum), §12e fikstürü 088'e hizalandı; kosu |

Davranış farkları (bilinçli):
- Önceden "iptal işareti var, aktif siparişe çözülmüyor" koşulu tek başına serbest sayılıyordu. Şimdi sevk izi, kolide kalan sipariş
  kimliği ya da iptal edilmemiş işaretli sipariş varsa koli **belirsiz** sayılır: serbestten düşülür, kimseye ayrılmaz.
- Kolinin üretim emri aktif bir satışa rezervasyonla bağlıysa koli o siparişe ayrılmış sayılır. Önceden 233 bunu "kolide, siparişsiz"
  sayıyordu. Serbest stok iki durumda da azalır.

## Dördüncü tur — 1.744.136 (kullanıcı geri bildirimi, 5 Aralık)

Numara: 1.744.134 dalda derlenmiş ve commit'lenmişti (yayınlanmadı) → **1.744.136**, geri dönüşü **1.744.137** (130 kodu). 134 ve 135 boş kalır.

| İstek | Yapılan | Test |
|---|---|---|
| "Belirsiz koli stoktan düşülüyor" netleşsin: yalnız kullanılabilir stoktan dışlansın; fiziksel stok ve hareketler değişmesin | `koliStokDurumu` yorumu ve sürüm metinleri: belirsiz koli kimseye ayrılmaz, YALNIZ kullanılabilir (serbest) stok hesabından dışlanır; stok kartı, varyant miktarı, hareketler ve koli kaydı değişmez. Hesaplar salt okurdur. | birim 15c (hesaplardan sonra JSON birebir), senaryo `belirsiz-koli` (`fizikselAyni: true`, varyant miktarı 5) |
| Toplam, ayrılmış, serbest ve belirsiz ayrı gösterilsin | 056 `mamulStokDokumu(urunId, renk, beden)` ve planlanmamış kalemde `stokDokumu`. Sipariş kartı: "Mamul stok dökümü (hesap — fiziksel stok ve hareketler değişmez)" + her varyant "toplam 5 · siparişe ayrılmış 2 · belirsiz koli 1 · serbest (kullanılabilir) 2"; belirsiz > 0 iken not. Mamul Deposu (233): ayrı "Belirsiz koli" satırı ve başlık toplamı; serbest = stok − kolide − belirsiz. | birim 14o, 15a/b/d; senaryo `belirsiz-koli` (kart + depo tablosu) |
| Rezervasyonsuz alım tahsis oluşturmaz, ama teslimden sonra serbest stok olarak ihtiyacı karşılayabilir; "ihtiyacı kapatmaz" bu ayrımı anlatsın | 235 uyarısı: başlık "Rezervasyonsuz alım — siparişe TAHSİS OLUŞTURMAZ"; "Sipariş verilince: … hiçbir siparişe ayrılmaz ve siparişin "yolda"sına sayılmaz — ihtiyaç AÇIK kalır." / "Teslim alınınca: mal serbest stoğa girer ve ihtiyacı serbest stoktan KARŞILAYABİLİR (… ayırma değildir, stok başka siparişe de gidebilir)." Onay: "tahsissiz alınsın; mal teslim alınana dek sipariş ihtiyacı açık kalsın". Hücre ve bildirim (078) aynı ayrımı yazar. | senaryo `serbest-stok-karsilama` altını bilinçli güncellendi (yalnız 3 metin satırı; sayılar aynı) |
| Oluşturma, teslim alma ve sonraki paylaşım ayrı test edilsin | Yeni senaryo `rezervasyonsuz-alim` (Bot 42 stoğu 0, Deri Taba 0; SAT-R1 2 çift kesin değil, SAT-R2 3 çift): **1) oluşturma** Planlama renk satırı düğmesinden, elle 4 m, onaysız düğme kapalı → ALS-1001 "Bekliyor", Taba stoğu 0, rezervasyon 0, R1/R2 kartları ve Planlama ÖNCE ile aynı (eksik 2 / 3, "~5 varsayım"); **2) teslim** Alış Siparişi kartı → Fiş → siparişten seç → kaydet: Taba 0 → 4, kalem karşılanan 4, rezervasyon 0, defter boş; **3) paylaşım** R1 "serbest stoktan pay 2" yeterli, R2 pay 2, eksik 1, Planlama "~1". Birim §16 aynı üç aşamayı çekirdekte ölçer, R1 iptalinde payın R2'ye geçtiğini ve rezervasyonlu alışın "yolda" sayıldığını karşılaştırır. | senaryo `rezervasyonsuz-alim`, birim 16a–16d |
| (bulgu) Varsayımlı renk satırı düğmesi kesin öneri gibi | Planlama Hammadde İhtiyaç renk satırı: eksiğin bir kısmı kesin değilse "Satın Al (elle) · ~N varsayım", başlık "satın alma önerisi DEĞİLDİR" (`data-satinal-satir="varsayim"`). Kesin satırlar değişmedi. | senaryo `rezervasyonsuz-alim` `satirDugmesi` |

Tam koşuda yakalanan: `test/birim-mamul-depo.js` "hiç çözülemeyen koli açığı kapatmaz" eski beklentiyle (kolide 16) kaldı — 233 artık bu
koliyi "belirsiz" satırına yazıyor. Koruma aynı (serbest 0, açık 16); beklenti `kolide 0 · belirsiz 16` olarak güncellendi, alan karşılaştırmaya
eklendi. Yalnız test değişti; kod ve HTML aynı, yeniden derleme yok.

Açık kalan (168): `src/236-depo-okut.jsx` (derlenmiş) Mamul Deposu tablosunu okuyor ama belirsiz koliyi ayrı satırda göstermiyor.
Proses Planlama ve tek işlem plan kaydı AÇIK (168).
