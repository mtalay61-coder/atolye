# 233 — A4 dilim 3: hakediş onayı → mali fiş → cari kayıt — kapsam ve kabul ölçütleri (3. sürüm, 14 Aralık 2026 — K3 ve KD-1–KD-4 kararları işlendi)

**Belge; kod yok.** Bu turda 3. dilimin kodu, ücret taşıma, canlı SQL, `main`, `surum.json` ve yayın YOK.

Kullanıcı (14 Aralık, aynen): "Ardından yalnız 3. dilim hakediş onayı → mali fiş → cari kayıt kapsamını ve kabul ölçütlerini belge olarak
hazırla. Tek işlem, olay başına tek cari kayıt, güncel muhasebe onayı yetkisi, bayat taslak kontrolü ve kesinleşmiş hakedişe bağlı teslimin
geri alınma kuralı açık olsun. 3. dilimin koduna, ücret taşımaya, canlıya, main'e ve yayına geçme."

Dayanaklar: 229 (A4 genel kapsamı: A4-1 mali fiş ailesi, A4-1a `fis_kes` bağlantısı, A4-2 muhasebe onayı, A4-4 hakediş çekirdeği, A4-5 geri
alma, §4 MB denklikleri, §5 A4-H ölçütleri, §8 dilim 3 satırı), 231 (dilim 2 taslağı), 232 (dilim 2 ekranları).
Dilim 2 durumu: **yerelde kabul edildi** (14 Aralık), yalnız hakediş taslağı ve ücretlendirme sınıfları (231 §16, A4-2-RAPOR §0000). Bu kabul
kesin borç, ödeme ya da canlı kullanım onayı DEĞİLDİR. Aday listesinde sayfalama / canlı hacim, doğrulanmış kaydı düzeltme yolu ve diğer
ekranların belirsiz işlem yolları açık listede.

---

## 1. Devralınan durum (koddan okundu; yerel `claude/model2-yerel`)

| Konu | Bugünkü durum | Kaynak |
|---|---|---|
| Hakediş başlığı | `stk2_hakedis`: `durum` yalnız `taslak` / `iptal`; `surum` her değişiklikte +1 (bayat ekran M2434); `degisti` + `degisti_neden` (taslaktaki teslim geri alınınca); `olusturan` | `M4-2-hakedis-taslak.sql` §1 |
| Hakediş satırı | `stk2_hakedis_satir`: `gecerli` / `cikarildi` / `dustu` / `taslak_iptal`; miktar, dondurulmuş `birim_ucret`, sunucunun hesapladığı `tutar` | aynı |
| Gözden geçirme | `stk2_hakedis_gozden_gecir` (`degisti` işaretini kapatır, sürümü artırır, iz yazar) | aynı |
| Pay denetimi | Kayıt başına Σ etkin pay ≤ `adet` (sağlam; hurda hariç); formül kesin payı şimdiden içerir (231 §3.3) | aynı |
| Uygunluk | `stk2_a4_hakedise_uygun(kayit)` = `not iptal and durum = 'sabit'` (tek kaynak) | `M4-mali.sql` |
| Teslim geri alma → kayıt | Teslim işlemi iptal edilince tetik (`stk2_a4_teslim_iptal`) işçilik kaydını aynı işlemde iptal eder; önce kaydı kilitler | `M4-mali.sql` |
| Kayıt iptali → hakediş | Tetik (`stk2_a4h_kayit_iptal`) taslaktaki payı `dustu` yapar, başlığa `degisti` koyar; **taslak dışındaki bir hakedişte etkin pay varsa M2437 ile DURDURUR** (kesin hakediş için hazır duran kural). Kilit sırası: kayıt → başlık | `M4-2-hakedis-taslak.sql` |
| Taslak yazmaları kilit sırası | başlık → işçilik kayıtları (kimlik sırasıyla) | 231 §3.7 |
| Yetkiler | `hakedis.{hazirla, sinif_yonet}`, `ucret.{gor, tanimla, ucretsiz_dogrula, tamamla}`; her çağrıda Tanımlar'dan güncel okunur; yetki ve sahiplik istek defterinden ÖNCE denetlenir (5. tur) | `M4-mali.sql`, `M4-2` |
| **Muhasebe onayı yetkisi** | **YOK.** Uygulamadaki `muhasebe` modülü "Kasa & Banka"dır (görüntüleme / düzenleme / kaydetme / silme); bir onay yetkisi değildir | `src/015-sabitler.jsx` |
| Fiş yazıcısı | `fis_kes(p)`: istek kimliği zorunlu, `fis_kes:<istek>` danışma kilidi, aynı istekli fiş varsa önceki sonuç; asıl yazma iç işlev `fis_tek_kes(f, stok, cari, kasa, istek, ana)`; numara `fis_no_al(onek)`; defter boşsa `Genel`; `stk_fis.istek` üzerinde **tekil dizin** (`stk_fis_istek`) | `stok-v2/fis-defteri.sql`, `guvenlik/27-b4-kaynak/canli-fis_kes.sql` |
| İşçilik para fişi öneki | `İŞ` (`PARA_FIS_ONEKLERI`) | `src/078-fis-kes.jsx:1033` |
| Eski yoldan model 2 işçiliği | Dilim 1'de kapatıldı (M2401 / M2402 / M2403); A4-0'da açık olan yollar Y2b / Y3 / Y6 | 229 §8 dilim 1, A4-0-RAPOR §2 |
| Canlıda işçilik cari satırı | 0 (A4-0 S1–S5) | 229 §7 |
| Para birimi | Ücret tanımı yalnız TRY | `M4-mali.sql` |

### 1a. Ö-3a ölçümü (14 Aralık; ayrıntı `claude/model2-yerel` → `stok-v2/model2/A4-3-ON-RAPOR.md`, `test/model2/cikti/a4d3-o3a.txt`)
- Bugün personel işçiliği cariye ayrı "İŞ" fişiyle DEĞİL, teslimin `ÜRT` fişinin cari ayağı olarak yazılır: başlık defteri koda gömülü
  `Genel` (079:55), satır defteri Tanımlar `iscilikDefteri`; KDV yok; sunucu yolunda ödeme şekli boş, eski yolda `Nakit`.
- "İŞ" önekli para fişini kuran ekran YOK; elle kurulan yük sunucuda kabul edilir (önek İŞ, aile para, başlık = satır defteri, `kdv` boş).
  Satıra `kdvOrani` konursa aynen saklanır ama sunucu KDV hesaplamaz (oran var, KDV tutarı / matrah yok).
- Eski davranışta doğru sayılamayacak üç nokta: başlık / satır defter ayrışması, tahakkukta `Nakit`, oran-var-tutar-yok KDV. Bu yüzden §3.2
  adım 6'nın önek / defter / KDV / ödeme şekli kısmı K3-6 kararına bırakıldı (önerim: KDV'siz tahakkuk, tek defter = onay anında sunucunun
  okuduğu `iscilikDefteri`, ödeme şekli boş; fasoncu KDV'li faturası A4-7 / A6).

**Ölçülmemiş (kod turundan ÖNCE ölçülecek; tahmin edilmez):**
- **Ö-3a** (§1a'da ölçüldü — 14 Aralık) `fis_tek_kes`'in cari satırı biçimi (alacak yönünün işareti, `tur`, `tutar`, `ek` alanları) ve bugünkü İşçilik satırının (`İŞ` fişi)
  `car_hareket`'te tam olarak nasıl durduğu — `den210_208` tabanında, A4-0 Y3 yüküyle yazılıp okunarak.
- **Ö-3b** `stk_fis_istek` tekil dizininin ve `fis_tek_kes` gövdesinin `den210_208`'de canlıyla aynı olduğu (A4-0 md5 ölçümü `fis_tek_kes` için
  "aynı" dedi; dizin ayrıca ölçülür).
- **Ö-3c** İşçilik kaydını iptal eden ya da değiştiren BÜTÜN yolların statik listesi (bugün bildiğim: Teslim Al işleminin iptali → tetik).
  Telafi / akıbet / eksikle kapat / iş verme iptali yollarının kaydı etkileyip etkilemediği kodda taranır; her biri kesin hakedişe karşı sınanır.
- **Ö-3d** Dilim 2'de taslak yazması (başlık → kayıt) ile teslim geri alma (kayıt → başlık) ters sırayla kilitliyor. Bu ikisinin eşzamanlı
  kilitlenmesi (40P01) bu belgede doğrulanmadı; kod turunda iki oturumla ölçülür ve onay yolu için sıra buna göre seçilir (§3.6).

---

## 2. Dilim 3'ün kapsamı

| # | Madde | Dayanak |
|---|---|---|
| D3-1 | **Muhasebe onayı yetkisi** (yeni, sunucuda; §3.1) | 229 A4-2 |
| D3-2 | **Onay:** tek veritabanı işleminde hakediş `kesin` + mali fiş (kesin) + `fis_tek_kes` ile `İŞ` fişi + **tek** `car_hareket` alacak satırı (net tutar) | 229 A4-4, A4-1a, A4-H2 |
| D3-3 | **Olay başına tek cari kayıt** (olay anahtarı; §3.3) | 229 A4-1a (3), A4-H5, MB-1, MB-4 |
| D3-4 | **Bayat taslak kontrolü** (§3.4) | 231 §3.7, 232 |
| D3-5 | **Red:** muhasebe onaylayıcısı gerekçeyle reddeder; pay dilim 2'nin serbest bırakma yoluyla serbest kalır; cari / mali yok | 231 §3.5, A4-H4 |
| D3-6 | **Kesinleşmiş hakedişe bağlı teslimin geri alınması bu dilimde REDDEDİLİR** (§3.5); düzeltme belgesi dilim 4 | 229 A4-5, A4-G3a; M2437 |
| D3-7 | Kesin hakediş değişmez: satır ekle / çıkar / iptal / gözden geçir / ikinci onay / red → açık ret | 229 A4-5 |
| D3-8 | İstek defteri, yanıt kaybı, "Sonucu doğrula" (güncel yetki + işlem türü + sahiplik; 5. tur kalıbı) | A4-H5 |
| D3-9 | Gizlilik: yeni tablolar gizli doğar; dönüşler görme yetkisini aşmaz | A4-O1–O3, O6 |
| D3-10 | Mali denetim görünümü `stk2_mali_denetim_v` (MB-1, MB-3, MB-4, MB-6 bu dilimin kapsadığı kadarıyla) | 229 §4 |
| D3-11 | Ekran (A4-3E): "Hakediş onayı" sekmesi + A3 Geri al ekranında engel iletisi (§5) | 229 §8 |

**Kapsam DIŞI (bu dilimde yapılmaz):** düzeltme belgesi ve iptal talebi (dilim 4); kesinti / ek bedel / avans / ödeme mahsubu (A6);
ödeme belgesi (hakediş ≠ ödeme; ödeme bugünkü kasa / banka yoluyla); S-3 tam bütünlüğü (dilim 5); iz sütunlarının kişi adına çevrilmesi
(dilim 6); eski ücret / cari tutar kanallarının okuma ayrımı (7a–7c); fatura eşleştirme (8); maliyet (9); 51 ücret adayının taşınması;
sayfalama / canlı hacim sınırı; çoklu para birimi (yalnız TRY); dönem kilidi.

---

## 3. Kurallar

### 3.1 Güncel muhasebe onayı yetkisi
- **Karar K3-1:** ayrı anahtar `hakedis.onayla` — ekranda "Hakediş onayı (muhasebe)". Yetki düzenleyicisinde ayrı kutu; **hiçbir başka
  yetkiyi vermez, başka yetki de bunu vermez** (hazırla ≠ sınıf yönetimi ≠ ücret görme ≠ onay; dilim 2 kalıbı). **Alış faturası onayını
  (A4-7) VERMEZ**; o belge türü geldiğinde kendi anahtarını alır.
- Onaylamak / reddetmek için gereken: `hakedis.onayla` + `ucret.gor` (onaylayan tutarı görmeden onaylamaz) + Üretim ve Cari görüntüleme
  (işçilik belge kuralı). Eksikse 42501, hiçbir şey yazılmaz.
- **Güncel:** yetki her çağrıda Tanımlar'dan okunur; istemcinin oturum açılışındaki yetkisine güvenilmez. Denetim **istek defterinden ÖNCE**
  yapılır: yetkisi kaldırılmış kişi aynı istek kimliğiyle tekrar gönderse de ilk sonucu alamaz (42501), "Sonucu doğrula"da istemci kaydı
  korur ("Doğrulanamadı", 1.744.916 kalıbı). Sahiplik: onay isteği başka kullanıcıya aitse M2426, sonuç döndürülmez.
- **Karar K3-2:** hazırlayan, onay yetkisi varsa kendi taslağını onaylayabilir. İki işlem de izde ayrı görünür: hazırlama / satır /
  gözden geçirme olayları hazırlayanla, `onay` olayı onaylayanla (aynı kişi olabilir; iz bunu saklamaz, ekran "kendi taslağını onayladı" diye
  gösterir). Onay yetkisi olmayan hazırlayıcı onaylayamaz (42501).

### 3.2 Onay — tek işlem
Tek veritabanı işleminde, sırayla (biri düşerse HİÇBİRİ yazılmaz — A4-G4):
1. Yetki (§3.1) → istek defteri (aynı istek + aynı içerik → önceki sonuç; farklı içerik → M2420; başka kullanıcı → M2426).
2. Kilitler (§3.6) ve bayat taslak kontrolü (§3.4).
3. Tutar sunucuda yeniden hesaplanır: her etkin satır için round(miktar × dondurulmuş birim ücret, 2) (dilim 2'nin kuruş / son parça kuralı
   aynen); net tutar = Σ satır tutarı. **İstemci tutar, cari, birim ücret göndermez** (gönderirse tanınmayan alan reddi).
4. Hakediş `taslak` → `kesin`; `onaylayan`, `onay_zamani` yazılır; satırlar kesin paya döner (Σ pay denetimi kesini de sayar — MB-3).
5. Mali fiş (kesin) yazılır: tür `iscilik_hakedis`, kaynak = hakediş kimliği, cari = çalışanın cari kimliği, para birimi TRY, net tutar;
   mali fiş satırları hakediş satırlarına (ve işçilik kayıtlarına) kimlikle bağlı. 229 A4-1'deki `bekliyor` / `reddedildi` durumları bu
   dilimde YAZILMAZ (onay aynı işlemde olduğu için mali fiş yalnız `kesin` doğar).
6. `fis_tek_kes` (iç işlev; public `fis_kes` RPC'si istemci gibi çağrılmaz) sunucunun kurduğu yükle: tür `İşçilik`, cari satırı **bir tane**
   (net tutar, `Alacak`), istek = olay anahtarı (§3.3). Numara / yuvarlama tek yerde kalır. **Karar B (KD-1–KD-4, §7):** önek `İŞ`, tür
   İşçilik; başlık = satır defteri = onay anında sunucunun Tanımlar'dan okuduğu `iscilikDefteri` (önizlemede gösterilir, sonra değişirse onay
   «bayat»); KDV HESAPLANMAZ (`kdv_durumu = 'hesaplanmadi'`, oran yok — oran 0 ile aynı sayılmaz); ödeme şekli boş, kasa / banka / ödeme yok.
7. Hakediş ↔ mali fiş ↔ `stk_fis` bağları yazılır; iz (`onay`) yazılır; istek defteri kapatılır.
8. İşlem sonunda `stk2_mali_denetim_v` bu hakediş için 0 satır (sınamada ölçülür).

Sıfır tutar: net tutar 0 ya da etkin satır yoksa onay REDDEDİLİR (açık ileti + kod); sıfır tutarlı cari satırı yazılmaz (K-A4-8).

### 3.3 Olay başına tek cari kayıt
- **Olay = bir hakedişin onayı.** Olay anahtarı istemciden bağımsızdır: `hakedis-onay:<hakediş kimliği>`. `stk_fis.istek` = bu anahtar;
  `stk_fis_istek` tekil dizini aynı olayın ikinci fişini veritabanı düzeyinde engeller.
- Ek olarak mali fiş tablosunda `(kaynak_tur, kaynak_id)` için `kesin` durumda tekil kısıt.
- Sonuç: (a) aynı istek kimliğiyle tekrar → önceki sonuç, yeni satır yok; (b) **farklı istek kimliğiyle ikinci onay** (iki oturum, iki
  cihaz, yanıt kaybından sonra yeni kimlik) → açık ret "zaten onaylandı" (kod), ikinci `stk_fis` / `car_hareket` YOK; (c) eşzamanlı iki
  onay → biri yazar, öteki açık ret; (d) hakediş başına `car_hareket` sayısı her zaman 0 (taslak / red / iptal) ya da 1 (kesin).
- Cari satırı hakediş satırı başına DEĞİL, hakediş başına tektir (net tutar). Satır kırılımı mali fiş satırlarında ve hakediş satırlarında durur.

### 3.4 Bayat taslak kontrolü
Onay ve red yükü: `{istek, hakedis_id, surum, gorulen: {satirlar: [[satir_id, kayit_id, miktar, tutar], …], toplam}}`. Sunucu, kilitler
alındıktan sonra:
- `surum` güncel sürüme eşit değilse **M2434** "siz bakarken değişti", hiçbir şey yazılmaz.
- `degisti = true` ise (taslaktaki bir teslim geri alınmış) ret: önce "Gözden geçirdim" gerekir.
- **Karar K3-3:** son gözden geçirme taslağın güncel sürümünden önceyse (gözden geçirmeden sonra satır eklenmiş / çıkarılmış / iptal
  edilmiş, ya da bir teslim geri alınmışsa) ret: yeniden gözden geçirme zorunludur.
- `gorulen` satır kümesi ve tutarları sunucunun güncel hesabıyla birebir değilse ret (ekran eski içerikle onaylamaz).
- Her etkin satırın kaydı kilit altında yeniden okunur: iptal edilmiş, `stk2_a4_hakedise_uygun` false, birim ücreti satırdakinden farklı ya da
  Σ pay > adet ise ret (ad + kod; tutar iletide yok).
- Çalışanın cari kaydı yoksa ret (cari silinmiş).
Hepsinde hiçbir şey yazılmaz; ekran taslağı sunucudan yeniden okur, kendiliğinden yeniden göndermez.

### 3.5 Kesinleşmiş hakedişe bağlı teslimin geri alınma kuralı (bu dilimde)
- **Kural:** bir işçilik kaydının **kesin** hakedişte etkin payı varsa, o teslimin geri alınması (ve Ö-3c listesindeki, kaydı iptal eden ya
  da değiştiren her yol) **reddedilir**. Ret aynı işlemi bütünüyle geri çevirir: stok, işlem, işçilik kaydı, hakediş, mali fiş, cari — hiçbiri
  değişmez. Bugünkü M2437 tetiği bu kuralı uygular; dilim 3 bunu kesin hakedişle **sınar** ve iletiyi netleştirir:
  "Bu teslim kesinleşmiş hakedişe (hakediş <kimlik>) bağlı — geri alınamaz. Düzeltme belgesi gerekir (henüz yok; dilim 4)."
- Kısmi pay da yeter: kaydın bir kısmı kesin hakedişte, kalanı serbest ise de geri alma reddedilir (teslim bölünmez).
- Kayıt aynı anda bir taslakta ve bir kesin hakedişte payı varsa: ret (kesin kural önce gelir; taslak payı düşmez).
- Taslaktaki pay (kesinsiz): dilim 2 kuralı aynen — pay düşer, taslak `degisti`.
- A3 "Geri al" ekranı engeli adıyla ve bağlı hakediş kimliğiyle gösterir; tutar yalnız ücret görme yetkisine. Ekran geri almayı göndermeden
  önce bilgi olarak gösterebilir; asıl kural sunucudadır.
- Dilim 4 düzeltme belgesini (eksi satır, cariyi aynı tutarda geri alan tek işlem) ve izinsiz kişinin iptal talebini açtığında bu ret, izinli
  kişi için düzeltme yoluna dönüşür. Dilim 3 o yolu peşinen açmaz.

### 3.6 Eşzamanlılık ve kilit sırası
- Onay ↔ teslim geri alma: geri alma yolu kayıt → başlık kilitliyor (§1). Onay aynı sırayı izler: önce etkin satırların kayıtları kimlik
  sırasıyla, sonra başlık; sonra `surum` doğrulanır (arada değişen her şey bayat kontrolüne takılır). Ö-3d ölçümüne göre kesinleşir.
- Onay ↔ satır ekle / çıkar / iptal / gözden geçir (aynı başlık): biri yazar; öteki M2434 ya da "zaten onaylandı".
- Onay ↔ onay, onay ↔ red: biri yazar, öteki açık ret.
- `fis_kes:<istek>` danışma kilidi ve `stk_fis_istek` dizini son savunmadır; birincil kural başlık durumu + mali fiş tekil kısıtıdır.
- Kilitlenme (40P01) olursa: hiçbir şey yazılmamış olmalı ve aynı istek kimliğiyle "Sonucu doğrula" tek sonuç vermeli (ölçüt H3-E4).

### 3.7 Red
- Yalnız onay yetkilisi; zorunlu gerekçe; bayat kontrolü (§3.4'ün `surum` ve `degisti` kısmı).
- **Karar K3-4:** red gerekçelidir (gerekçesiz ret). Hakediş `reddedildi` (yeni durum); etkin paylar dilim 2'nin serbest bırakma yoluyla
  serbest (bekleyen miktara geri döner); geçmiş korunur: satırlar, paylar ve iz (`red`, kim, ne zaman, gerekçe) silinmez, değişmez.
- Reddedilen hakediş yeniden açılmaz / onaylanmaz; aynı kayıtlar için **yeni taslak açılabilir**. Cari / mali yazma yok.

### 3.8 İstek defteri, belirsiz sonuç
- Yeni işlemler: `hakedis_onayla`, `hakedis_reddet` (dilim 2 defteri; işlem türü denetimi: aynı istek başka işleme gelirse M2426 "farklı içerik").
- Yanıt kaybında ekran "Sonucu doğrula" ile önce sonuç ucunu okur, işlenmemişse AYNI istek + AYNI gövdeyi gönderir; yeni kimlikle yeniden
  deneme yok. 42501 / sahiplik reddi doğrulamada kayıt silmez (1.744.916 kalıbı).
- Belirsiz kayıt **firma + kullanıcı** kimliğine bağlıdır (1.744.917, yerel; `src/158-stk2-sahip.jsx`): başkasının kaydı gösterilmez ve
  onun oturumuyla gönderilmez; sahibine dönülünce aynen durur; sahipsiz eski kayıt otomatik sahiplenilmez / silinmez. Onay ekranının yeni
  anahtarı (`hakedis-onay`) aynı `stk2SahipliAnahtar` üzerinden kurulur (yeni anahtar, `STK2_BELIRSIZ_TABANLAR`'a eklenir).

### 3.10 Cari kayıt tarihi ve çalışma dönemi (Karar K3-5)
- Cari satırının `tarih` alanı **onay günü** (İstanbul saatine göre gün; `zaman` onay anı). Geçmiş tarihli cari satırı doğmaz.
- Hakedişin kapsadığı çalışma dönemi (dilim 2 başlığındaki dönem başı / sonu) **ayrıca korunur**: kesin hakediş başlığında değişmez,
  mali fişte (`donem_bas`, `donem_son`) ve cari satırının `ek`inde (`donemBas`, `donemSon`) yazılır; açıklamada da görünür. Dönem, tarih
  alanının yerine geçmez.

### 3.9 Gizlilik
- Yeni tablolar (mali fiş, mali fiş satırı, onay izi) `authenticated`'a toptan okunmaz, doğrudan yazma 42501, `using (true)` politikası yok.
- Okuma: kesin hakediş ve mali fiş, ücret görme + (hazırla ya da onayla) + Üretim / Cari görüntüleme. Ücret görmeyen rol satır da sayı da alamaz.
- Dönüşler: tutar yalnız ücret görme yetkisine; ret iletileri tutar içermez.
- `car_hareket` / `stk_fis`'e yazılan satır bugünkü okuma kurallarına tabidir (bugün `using (true)` — 229 dilim 7b). Bu dilim o okumayı
  DEĞİŞTİRMEZ; kesin hakedişin cari satırı bugünkü cari ekranlarında herkesin cari okumasıyla görünür. Bu bir sınır olarak yazılır, dilim 7b'de kapanır.

---

## 4. Veri modeli önerisi (KOD DEĞİL; ad ve alanlar kod turunda kesinleşir)

- `stk2_hakedis.durum`: `taslak` / `iptal` / **`kesin`** / **`reddedildi`**; yeni alanlar `onaylayan`, `onay_zamani`, `red_eden`,
  `red_zamani`, `red_gerekce`, `son_gozden_gecirme_surum`, `mali_fis_id`. Kesin ve reddedilmiş başlık değişmez (tetik).
- `stk2_hakedis_satir`: kesin başlıkta satır değişmez (tetik).
- `stk2_mali_fis` (229 A4-1 adıyla `mal_fis`'in model 2 karşılığı): `id`, `tur` (`iscilik_hakedis`), `kaynak_tur`, `kaynak_id`, `cari_id`,
  `para_birimi`, `tutar`, `durum` (`kesin`), `stk_fis_id`, `olay_anahtari` (tekil), `olusturan`, `olusturma`. Tekil: `(kaynak_tur, kaynak_id)
  where durum = 'kesin'`.
- `stk2_mali_fis_satir`: `mali_fis_id`, `hakedis_satir_id`, `kayit_id`, `miktar`, `birim_ucret`, `tutar`.
- `stk2_hakedis_iz.olay`: + `onay`, `red`.
- `stk2_mali_denetim_v`: MB-1 (yeni yoldan yazılan her `car_hareket` tam bir kesin mali fişe bağlı), MB-3 (Σ taslak + kesin pay ≤ adet),
  MB-4 (kesin hakediş net tutarı = mali fiş tutarı = `stk_fis` tutarı = `car_hareket` tutarı; hakediş başına tek cari satırı), MB-6.
- Geri alma betiği (`M4-3-…-geri-al.sql`): kesin hakediş ya da mali fiş varken DURUR (cari satırlarını yetim bırakmamak için); yoksa şemayı
  M4-2 hâline aynen döndürür (parmak izi).

---

## 5. Ekran kapsamı (A4-3E; ayrıntısı kod turundan önce 232 kalıbında kısa ek)

> **9. tur (14 Aralık):** ayrıntılı ekran kapsamı ve kabul ölçütleri ayrı belgede: **234-A4-3E-HAKEDIS-ONAY-EKRAN-KAPSAMI.md** (yalnız belge).
> Aşağıdaki özet onun girdisidir; çelişirse 234 geçerlidir.

- "Hakediş onayı" sekmesi: yalnız `hakedis.onayla` + `ucret.gor` + Üretim / Cari görüntüleme. **Karar K3-7:** ayrı "onaya sunuldu"
  durumu YOK; onaylayanın listesi gözden geçirilmiş ve güncel sürümü gözden geçirilmiş sürüme eşit taslakları "onay bekleyen" olarak
  bulur (süzgeç; gözden geçirilmemiş / sonradan değişmiş taslaklar ayrı grupta, onay düğmesiz);
  ayrıntı (satırlar, kayıt bağı, birim ücret, tutar, toplam); "değişti" şeridi; "Onayla" (son bir onay penceresi: çalışan, dönem, net tutar,
  "carisine tek alacak satırı yazılacak"); "Reddet" (zorunlu gerekçe). Kesin hakediş: salt okur ayrıntı + bağlı fiş numarası.
- Belirsiz işlem: ayrı anahtar (`hakedis-onay`), Web Locks + IndexedDB kalıbı; "Sonucu doğrula" önce sonuç ucu.
- Hazırlama ekranında kesin / reddedilmiş hakediş salt okur; kesin paylar "hesaba alındı" olarak görünür.
- A3 "Geri al" ekranı: kesin hakedişe bağlı teslimde engel iletisi (§3.5) — gönderilse de sunucu reddeder.
- Çevrimdışı: onay / red gönderilmez (v1.557 kilidi).

---

## 6. Kabul ölçütleri (dilim 3)

Ölçüm biçimi: sunucu sınaması gerçek PostgreSQL'de `den210_208` tabanında (A3 / A4 kalıbı), rol sınamaları `authenticated` + JWT iddialarıyla;
ekran sınaması Chromium ile, Yönetici olmayan kullanıcılarla. Her ret iletisi ad + kod taşır, tutar taşımaz. **Cari / mali ölçümü:** her
sınamada `maliOzet()` (dilim 2'deki; `car_`, `kas_`, `fis_`, `cek`, `muhasebe`, `odeme`, `tahsilat` önekli tablolar + `stk_fis`, `stk_hareket`)
önce / sonra; beklenen fark yalnız aşağıda adı geçen satırlardır.

**Onay ve tek işlem**
| # | Ölçüt |
|---|---|
| H3-O1 | Yetkili onay: hakediş `kesin`; tam olarak 1 mali fiş (kesin), 1 `stk_fis` (önek / defter / KDV K3-6 kararına göre; istek = olay anahtarı), 1 `car_hareket` (net tutar, çalışanın carisi, tarih = onay günü, dönem `ek`te — K3-5). `maliOzet` farkı yalnız bu satırlar; başka hiçbir tablo değişmedi. |
| H3-O2 | Net tutar = Σ satır tutarı = mali fiş tutarı = `stk_fis` tutarı = `car_hareket` tutarı (MB-4); kuruş / son parça örnekleri (dilim 2 fikstürü) dahil. |
| H3-O3 | Onay işleminin her adımı ayrı ayrı bozulur (mali fiş yazımı, `fis_tek_kes`, cari satırı, bağ, iz — sınamada geçici hata enjeksiyonuyla): her durumda hakediş `taslak` kalır, mali fiş / `stk_fis` / `car_hareket` 0, paylar aynı (A4-G4). |
| H3-O4 | İstemci yükünde tutar / cari / birim ücret alanı → tanınmayan alan reddi; hiçbir şey yazılmaz. |
| H3-O5 | Sıfır tutar ya da etkin satırı olmayan taslak → ret; sıfır tutarlı cari satırı YOK. |
| H3-O6 | Taslak, red ve iptal cariye yazmaz (önce / sonra `car_hareket` aynı); "onay bekleyen" toplam kesin bakiyeye girmez (A4-H1). |

**Olay başına tek cari kayıt**
| # | Ölçüt |
|---|---|
| H3-T1 | Aynı istek kimliğiyle tekrar → önceki sonuç; satır sayıları aynı. |
| H3-T2 | Farklı istek kimliğiyle ikinci onay (aynı kullanıcı / başka yetkili) → açık ret; ikinci mali fiş / `stk_fis` / `car_hareket` YOK. |
| H3-T3 | İki bağlantıdan eşzamanlı iki onay (aynı / farklı istek, iki sıra) → biri yazar, öteki açık ret; toplam 1 / 1 / 1. |
| H3-T4 | Yanıt kaybı (sunucu işledi) → ekran belirsiz; "Sonucu doğrula" sonuç ucundan önceki sonucu okur, yeniden göndermez; toplam 1 / 1 / 1. Ulaşmadı → aynı istek + gövdeyle bir kez yazar. |
| H3-T5 | Veritabanı düzeyi: mali fiş tablosuna aynı kaynak için ikinci kesin satır ve `stk_fis`'e aynı olay anahtarıyla ikinci fiş doğrudan (yönetim bağlantısıyla) eklenemez — kısıt ihlali. |
| H3-T6 | Bütün sınamaların sonunda: her hakediş için `car_hareket` sayısı ∈ {0, 1}; kesinler için 1 (denetim görünümü). |

**Güncel muhasebe onayı yetkisi**
| # | Ölçüt |
|---|---|
| H3-Y1 | Yalnız hazırla / yalnız sınıf yönetimi / yalnız ücret görme / bütün ücret yetkileri (onay yok) → onay ve red 42501; hiçbir şey yazılmaz. |
| H3-Y2 | Onay var, ücret görme yok → 42501 (tutar görmeden onay yok). |
| H3-Y3 | Onay yetkisi istek sırasında geçerli, sonra kaldırıldı: aynı istek kimliğiyle tekrar / sonuç ucu → 42501 (sonuç dönmez); ekran "Doğrulanamadı", kayıt korunur, yeni kimlikle gönderilmez; yetki geri → aynı kimlikle ilk sonuç, toplam 1 / 1 / 1. |
| H3-Y4 | Başkasının onay istek kimliğini bilen yetkili kullanıcı → M2426, sonuç dönmez, yeni kayıt yok. |
| H3-Y5 | pg_proc taraması: onay / red işlevlerinde yetki denetimi istek defteri okumasından önce. |
| H3-Y6 | K3-2: onay yetkili hazırlayıcı kendi taslağını onaylar; izde hazırlama olayları ve `onay` olayı ayrı satırlarda, ikisi de aynı kişiyle. Onay yetkisiz hazırlayıcı → 42501. |
| H3-Y7 | Yetki düzenleyicisinde `hakedis.onayla` ayrı kutu; Yönetici olmayan kullanıcıya verilip alınabilir; başka yetki vermez. |

**Bayat taslak**
| # | Ölçüt |
|---|---|
| H3-B1 | Onay ekranı açıkken başka oturum satır ekledi / çıkardı → ekranın tek onay isteği M2434; hiçbir şey yazılmadı; ekran yeniden okudu, kendiliğinden göndermedi. |
| H3-B2 | Taslaktaki teslim geri alındı (`degisti`) → onay ret; "Gözden geçirdim" sonrası onay ok. |
| H3-B3 | K3-3: gözden geçirmeden sonra satır ekle / çıkar / iptal ya da teslim geri alma → onay ret; yeniden gözden geçirince ok. |
| H3-B4 | `gorulen` satır / tutar uyuşmazlığı (ekranın eski içeriği) → ret. |
| H3-B5 | Onaydan önce kayıt doğrudan bozulursa (sınamada yönetim bağlantısıyla: iptal, birim ücret farkı, Σ pay > adet) → ret, hiçbir şey yazılmaz. |

**Kesin hakedişin değişmezliği ve bağlı teslimin geri alınması**
| # | Ölçüt |
|---|---|
| H3-G1 | Kesin hakedişteki teslimin geri alınması (A3 sunucu yolu ve ekran) → ret (M2437, ileti hakediş kimliğini söyler); stok, işlem, işçilik kaydı, hakediş, mali fiş, cari önce / sonra birebir aynı. |
| H3-G2 | Kısmi pay kesinde, kalanı serbest → geri alma yine ret. Bir kayıt hem taslakta hem kesinde → ret, taslak payı düşmez. |
| H3-G3 | Ö-3c listesindeki her yol (iş verme iptali, telafi, akıbet, eksikle kapat … kayıtta etkisi olanlar) kesin hakedişe karşı tek tek sınanır; listede olmayan yol kalmadığı statik taramayla gösterilir. |
| H3-G4 | Kesin hakedişte satır ekle / çıkar / iptal / gözden geçir / red / ikinci onay → açık ret; satırlar ve başlık birebir aynı (A4-G3a). |
| H3-G5 | Kesin hakedişe bağlı olmayan (taslakta ya da serbest) teslim geri alma dilim 2 / dilim 1 davranışıyla aynı (regresyon). |
| H3-G6 | Geri al ekranı engeli adıyla gösterir; ücret görmeyen kullanıcı tutarı görmez. |

**Red**
| # | Ölçüt |
|---|---|
| H3-R1 | Yetkili red, gerekçeli → `reddedildi`, paylar serbest (bekleyen geri geldi), cari / mali 0; gerekçesiz → ret. |
| H3-R2 | K3-4: reddedilen hakediş yeniden açılamaz / onaylanamaz; satırları, payları ve izi önce / sonra aynı (geçmiş korunur); yeni taslak aynı kayıtları alabilir. |
| H3-R3 | K3-7: onaylayan listesinde gözden geçirilmiş + güncel taslak "onay bekleyen"de; gözden geçirilmemiş / sonradan değişmiş taslak orada onay düğmesiz. |
| H3-D1 | K3-5: cari satırı tarihi onay günü (dönem sonu değil); dönem başı / sonu mali fişte ve cari satırının `ek`inde birebir. |

**Eşzamanlılık**
| # | Ölçüt |
|---|---|
| H3-E1 | Onay ↔ teslim geri alma, iki sıra: onay önce → geri alma M2437; geri alma önce → onay bayat / uygunluk reddi; iki durumda da yarım yazma yok. |
| H3-E2 | Onay ↔ satır ekle / çıkar / iptal (aynı başlık), iki sıra. |
| H3-E3 | Onay ↔ red; onay ↔ onay (H3-T3). |
| H3-E4 | Kilitlenme olursa (40P01): yarım yazma yok; aynı istek kimliğiyle doğrulama tek sonuç. Ö-3d ölçümü raporda. |

**Gizlilik, eski yol, regresyon**
| # | Ölçüt |
|---|---|
| H3-P1 | Yeni tablolar: doğrudan `select` / `count` / yazma 42501 (rol rol); `using (true)` sıfır; dönüşlerde tutar yalnız ücret görme yetkisine (anahtar + değer taraması). |
| H3-P2 | Public `fis_kes` ile model 2 üretime bağlı İşçilik satırı → dilim 1 reddi aynen (M2401–M2403); hakediş olay anahtarıyla (`hakedis-onay:…`) public `fis_kes` çağrısı → ret (anahtar ön eki ayrılmış). |
| H3-P3 | Hakediş ≠ ödeme: kesin hakediş carisine ödeme fişi kesmek hakedişi değiştirmez (A4-H6). |
| H3-P4 | `stk2_mali_denetim_v`, hakediş denetim görünümü, A1–A3 denetimleri her sınamadan sonra 0 satır. |
| H3-P5 | Dilim 1 (a4), dilim 2 (a4h sunucu + ekran), a4e1 / a4e2, A1–A3 sunucu sınamaları AYNI; M4-3 kur / geri al döngüsü şemayı aynen geri getirir (parmak izi); kesin hakediş varken geri al DURUR. |
| H3-P6 | Ekran: onay / red / belirsiz / çevrimdışı / iki sekme (dilim 2 ekran kalıbı); Yönetici olmayan kullanıcılarla. |
| H3-P7 | Tam regresyon (`./yap.sh`, `./test/kosu.sh`) kabul sunumundan önce bir kez. |

---

## 7. Verilen kararlar (kullanıcı, 14 Aralık — aynen)

| # | Karar | Yeri |
|---|---|---|
| K3-1 | "hakedis.onayla ayrı yetki olsun; alış faturası onayını vermesin." | §3.1, H3-Y1, Y7 |
| K3-2 | "Hazırlayan, onay yetkisi varsa kendi taslağını onaylayabilsin; iki işlem de izde görünsün." | §3.1, H3-Y6 |
| K3-3 | "Taslak değişirse yeniden gözden geçirme zorunlu olsun." | §3.4, H3-B3 |
| K3-4 | "Red gerekçeli olsun; ayrılan miktarlar serbest bırakılsın, geçmiş korunsun. Yeni taslak açılabilsin." | §3.7, H3-R1, R2 |
| K3-5 | "Cari kayıt tarihi onay günü olsun. Hakedişin kapsadığı çalışma dönemi ayrıca korunsun." | §3.10, H3-D1 |
| K3-6 | "Mevcut İŞ fişinin defter/KDV davranışı önce ölçülsün; eski davranış otomatik olarak doğru kabul edilmesin." | §1a (ölçüm), §3.2 adım 6 — karar B (aşağıda) |
| B | "B yönü uygun: hakediş, ödeme veya fatura yerine geçen bir belge değil, ayrı bir işçilik tahakkuku olsun." | §3.2 adım 6 |
| KD-1 | "Defteri sunucu Tanımlar'dan okusun. Onay önizlemesinde gösterilsin; onaya kadar ayar değişirse işlem "bayat" diye reddedilsin. Başlık ve cari satırı aynı defteri kullansın, kesinleşince değişmesin." | A4-3-RAPOR O-O4, O-B6–B8 |
| KD-2 | "Fason faturası ayrı dilimde kalsın. Bu dilimde hakediş KDV hesaplamasın; sonradan fatura bağlandığında aynı işçilik bedeli ikinci kez borç yazılmasın. Fatura farkları ve vergiler ayrı ele alınsın. "KDV hesaplanmıyor" ile "KDV oranı sıfır" aynı sayılmasın." | O-O4, O-O9, O-O10, O-P2 (fatura bağlama ayrı dilim, ölçülmedi) |
| KD-3 | "Ödeme şekli boş kalsın. Hakediş onayı kasa/banka hareketi veya ödeme oluşturmasın." | O-O2, O-O4, O-O9 |
| KD-4 | "Eski teslim fişindeki defter ayrışması açık bulgu olarak kalsın; bu çalışmayı genişletme. Yeni hakediş yolunda ayrışma sunucuda engellensin." | O-O9, O-P3 (eski yol açık bulgu) |
| K3-7 | "Ayrı "onaya sunuldu" durumu şart değil; gözden geçirilmiş ve onay bekleyen taslaklar onaylayanın listesinde bulunabilsin." | §5, H3-R3 |
| 3.5 | "Kesin hakedişe bağlı teslimin geri alınmasını engelleme kuralı uygun: fiziksel/mali düzeltme yolu 4. dilimde ayrıca tamamlanmalı." | §3.5 |
| 9-1 | "Tanınmayan defteri "Genel" sayma. Eksik/geçersiz ayarda onay açık hata ile dursun; hiçbir kayıt yazılmasın." | M2448; A4-3-RAPOR O-B8, O-D4; ekran 234 §4 |
| 9-2 | "Yetkiyi açık tanımla: hakediş onayı için hakedis.onayla ve gereken görüntüleme hakları esas olsun. "Herhangi bir modülde kaydetme" gibi ilgisiz bir ek koşul kullanma. Ortak yazıcı bunu gerektiriyorsa genel yetkiyi gevşetmeden dar bir iç yol kur." | `stk2_a4o_fis_yaz`; O-Y1, O-Y1b, O-Y1c, O-K6 |
| 9-3 | "Defter ayarı değişikliği yarışını ayrıca doğrula. Son yetki kontrolü, defterin değişmediğini kanıtlamaz. Önizlemede görülen defterin onay boyunca geçerliliğini kilit veya sürüm denetimiyle güvenceye al." | Tanımlar FOR SHARE; O-D1–O-D8 (karşı deney O-D6) |
| 9-4 | ""Değişti" taslağın gerekçeyle reddedilebilmesi uygun; onaylanması için yeniden gözden geçirme zorunlu kalmalı." | O-R5, O-B2, O-B4; ekran 234 O6 |

---|---|---|
| K3-1 | Yetki anahtarının adı ve yeri | `hakedis.onayla` ("Hakediş onayı (muhasebe)"). Alış faturası onayı (A4-7) gelince ayrı anahtar; tek "muhasebe onayı" anahtarı belge türlerini birbirine bağlar. |
| K3-2 | Hazırlayan kendi taslağını onaylayabilir mi? | 229 A4-2 kararı gibi: evet, iz bunu gösterir. Görev ayrılığı isterseniz tek kural eklenir. |
| K3-3 | Gözden geçirmeden sonra taslak değiştiyse onay için yeniden gözden geçirme şartı | Evet (onaylayan ile hazırlayan arasındaki "son hâl budur" sinyali). |
| K3-4 | Red sonrası | Reddedilen hakediş kapanır (iz kalır); hazırlayıcı yeni taslak açar. Alternatif: taslağa geri dönüş (iz karmaşıklaşır). |
| K3-5 | Cari satırının tarihi | Onay anı (İstanbul saati); hakediş dönemi açıklamada. Dönem bitişi tarihi seçilirse geçmiş tarihli cari satırı doğar (bakiye raporlarını geriye doğru değiştirir). |
| K3-6 | Defter ve KDV | Tahmin etmiyorum: bugünkü `İŞ` fişinin defter / KDV kullanımı Ö-3a'da ölçülür, aynısı önerilir. Fasoncu faturası / KDV gerekiyorsa A4-7 / A6 kapsamıdır. |
| K3-7 | "Onaya sunuldu" ara durumu (hazırlayıcı kilitler, onaylayıcı bekleyenleri görür) | Bu dilimde yok; "gözden geçirilmiş + sürüm eşit" şartı yeterli. Gerekirse ekran süzgeciyle ("gözden geçirilmiş taslaklar") karşılanır. |

---

## 8. Sınama planı (kod turunda)

1. Ö-3a–Ö-3d ölçümleri (salt okur / yerel), rapora.
2. `M4-3-hakedis-onay.sql` + geri al; `test/model2/a4o-sinama.js` (H3-O, T, Y, B, G, R, E, P) `den210_208` ve `den210`'da.
3. Önce kanıtı: kesin hakediş tetiğinin (M2437) bugün hiç tetiklenemediği (kesin durum yok) ve geri alma ile onay arasındaki kilit sırası
   ölçümü (Ö-3d) kod değişmeden önce kaydedilir.
4. Ekran (A4-3E) ayrı adım: onay sekmesi + Geri al engeli; `a4o-ekran.js`.
5. Regresyon (H3-P5, P7) ve rapor; kabul kararı kullanıcıda.

## 9. Bu belgenin durumu

11. tur, 14 Aralık 2026: onay / red ekranları YEREL KABUL (1.744.920; önizlemeye birim alanları, M4-3 md5 `ef53cf86…`). 4. dilim (geri alma / mali düzeltme) kapsamı: `235-A4-4-GERI-ALMA-MALI-DUZELTME-KAPSAMI.md` (yalnız belge).
10. tur, 14 Aralık 2026: M4-3 sunucu kapsamı YEREL KABUL edildi (kullanıcı: "Bu, hakedişin tamamının veya canlıya geçişin kabulü değil."); ekranlar 234'e göre.
10. tur sonu: onay / red ekranları YEREL uygulandı (1.744.919); a4o-ekran 61 ✓ / 0 ✗; ölçüt karşılaştırması A4-3E-RAPOR §3 (model2 dalı). Kullanıcı kabulü bekleniyor.
9. tur, 14 Aralık 2026 (kullanıcı: üç nokta): (1) eksik / tanınmayan işçilik defteri ayarı artık "Genel" SAYILMAZ — önizleme engeli ve onay
M2448, hiçbir kayıt yazılmaz; (2) onay yetkisi = `hakedis.onayla` + ücret görme + Üretim / Cari görüntüleme; "7 modülden birinde kaydetme"
şartı kaldırıldı, cari satırı genel `car_yaz` / `fis_tek_kes` yerine uygulama rollerine kapalı dar iç yazıcıyla (`stk2_a4o_fis_yaz`) yazılır,
genel yetki gevşetilmedi; (3) onay Tanımlar satırını işlem boyunca FOR SHARE kilitler — önizlenen defter onay kesinleşene dek değişemez
(karşı deneyle ölçüldü). `a4o-sinama.js` 85 ✓ / 0 ✗ (iki şablon); a4h H-O5 / H-P16 işlev adı listesiyle (M4-3 kurulu 88 ✓ / 0 ✗). Kabul sunumu: A4-3-RAPOR §8 (wm2 `167bcd95`). Ekran kapsamı: 234. Yerel kabul kararı kullanıcıda.
3. sürüm, 14 Aralık 2026: K3-6 için karar B ve KD-1–KD-4 işlendi. Ardından YALNIZ YEREL sunucu uygulaması yazıldı ve sınandı:
`M4-3-hakedis-onay.sql` + geri al, `a4o-sinama.js` 74 ✓ / 0 ✗ (iki şablon) — ayrıntı ve ölçülmeyenler `stok-v2/model2/A4-3-RAPOR.md`
(dal `claude/model2-yerel`). Ekran (A4-3E), ücret taşıma, canlı, main, yayın YOK.
2. sürüm, 14 Aralık 2026: K3-1–K3-5 ve K3-7 kararları işlendi; K3-6 için ölçüm yapıldı (§1a).
Kullanıcı: "Defter/KDV önerisi netleşince 3. dilimin yalnız yerel sunucu uygulamasına geçişi değerlendirelim." K3-6 kararı olmadan kod
turuna geçilmez. Bu belge hakedişin onaylanıp borca dönüşmesinin
**kapsamıdır**; kabul edilmiş ya da uygulanmış bir şey anlatmaz. "Hakediş tamamlandı" denmez: A6'daki kesinti / mahsup ve dilim 4–7c
tamamlanmadan hakediş çekirdeği bile kapı U'yu geçmiş sayılmaz (229 §8).
