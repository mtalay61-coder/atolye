# A2-E — kapanış raporu (12 Aralık, yalnız yerel dal `claude/model2-yerel`)

**Kapsam:** A2-E ekranlarının 224 §7 kabul ölçütleriyle eşleştirilmesi, bu turda tamamlanan iki iş (Alış Siparişi formunda kimlikli
yeni kalem; `stk2_istek_sonuc` okuma sınırı) ve yapılmayan akışların kullanıcı akışını nerede durdurduğu. Canlı, deneme projesi,
`main`, `surum.json` ve yayın kapsam dışında; hiçbirine dokunulmadı. **A3 koduna başlanmadı.** Ayırma ekranları (AYR / ÇÖZ / DEV /
YOL / ayrılmış TRF) önceki kararla A3-E'de; yeniden açılmadı.

Özet hüküm: **A2-E kısmen tamamlandı.** Yapılan akışlar ölçütleri karşılıyor; üç akış (eşlemeler listesi, fazla için siparişsiz
kabul bağlantısı, yolda dağılım önizlemesi) yapılmadı. Bu üçü aşağıda "tamamlandı" sayılmadı ve A3-E kapsam belgesine taşındı
(`stok-v2/tasarim/225-A3-KAPSAM.md`, dal `claude/485-gecis-plani`).

---

## 1. Bu turda yapılanlar

### 1.1 Alış Siparişi formunda yeni kalem kimlikle yazılır (224 §3.A1, S-A2-1)
`src/159-stk2-kabul.jsx` (yeni bölüm "A2-E1/A1") + `src/325-siparis.jsx`.

- **Ne zaman devreye girer:** form her açılışta model durumunu yeniden okur (`stk2AlisKalemKipiOku`): bulut kipi, açık dönem
  (`stk2_acik_donem_v`, D0 dışı) ve A2 kurulumu (`stk2_kabul_v`). Üçü de varsa kip **açık**; model kurulu değilse **kapalı** (form
  eskisi gibi, değişiklik yok — ölçüt 11); okuma başka bir nedenle düşerse **hata**.
- **Açık kipte:** renk + ölçü seçiminden sonra her beden için varyant kimliği çözülür. Alış birimi (ürünün `stk2_birim` kayıtları,
  ad + katsayı) zorunlu seçilir; ön seçim yok. Kalem `ek.stk2 = {varyant_id, birim_id}` ile yazılır; görünen birim adı seçilen
  birimin adıdır. Varyant bulunamazsa ya da birden çok eşleşirse kalem eklenmez, ileti ad + kodla verilir.
- **Kapı:** kip okunurken "Ekle" ve barkod okutma beklemeye alınır ("durumu okunuyor — bir an sonra yeniden basın"). Hata kipinde
  kalem eklenmez ("durumu okunamadı — alış kalemi eklenmedi"); eski kimliksiz yola sessizce DÜŞMEZ. Açık kipte barkodla alış kalemi
  eklenmez (barkod birim taşımaz): "ürün, renk, ölçü ve alış birimini formdan seçin".
- **Düzenleme:** kalemin ürün / renk / ölçüsü değişirse `ek.stk2` düşer (eski kimlik yeni ürüne taşınmaz); geri eklenen beden yeniden
  çözülür.
- **Eski kalem:** `ek.stk2` taşımayan kalemler değişmedi; mal kabulde "eşlenmemiş" görünür ve yalnız açık doğrulamayla eşlenir
  (ad eşleme yok, ön seçim yok — ölçüt 2).
- **Sınamada bulunan gerçek hata (düzeltildi):** kip yalnız sipariş türü değişince okunuyordu; form kapatılıp açılınca (ör. model o
  arada kurulduğunda ya da okuma düştüğünde) eski kip kalıyordu. Artık her form açılışında yeniden okunur; okunana kadar ekleme kapalı.

### 1.2 `stk2_istek_sonuc` — başka kullanıcıya belge / mali bilgi döndürmez
`stok-v2/model2/M2-ayirma.sql` (+ geri alma).

- `stk2_istek`'e `kullanici uuid default auth.uid()` eklendi: isteği yazan oturum.
- `stk2_istek_sonuc(istek)`: önceki yetki kontrolü korunur; ek olarak oturumlu çağıran yalnız **kendi** isteğinin sonucunu alır
  (başkasınınki için `null`, "yok" ile aynı — varlık sızmaz). Dönüş **beyaz listeyle** süzülür: `kabul_id, no, tur, fis_id,
  alg_fis_id, alg_no, satir_id, durum, esleme_id, kalem_id, istek`. Ham sonuçtaki satır dökümü (`satirlar`), `donem_id` ve olası
  başka alanlar dönmez.
- **Bulgu (düzeltildi):** `stk2_istek` tablosu A1'den beri `m1_okuma using(true)` ilkesiyle her oturumlu kullanıcıya doğrudan
  okunabiliyordu (yetkisiz kullanıcı başkasının kabul sonucunu tablodan okuyabiliyordu). A2 bu ilkeyi kaldırır ve uygulama
  rollerinden okuma hakkını geri alır. İstemci tabloyu hiçbir yerde doğrudan okumuyor (tarandı). Geri alma betiği hakkı ve ilkeyi
  eski hâline getirir.
- **Güvence sınırı:** uygulama rolleri engelleniyor; yönetici erişimi bu korumanın dışında.

### 1.3 Tartım geçmişi yetkisi — netleştirilmiş ifade
**Tabloya doğrudan erişim kapalı, yetkili okuma işlevi üzerinden erişim açık.**
- `stk2_tartim_gecmis` tablosu: uygulama rolleri için SELECT / INSERT / UPDATE / DELETE yok (T11e: 15 deneme × 42501).
- Okuma yalnız `stk2_tartim_gecmis_oku` ile ve yalnız tartım sapması onayı yetkisiyle (T11g, ekran Y4/Y5).
- **E-posta yalnız bu geçmişte:** `degistiren_eposta` SQL'de 4 yerde geçer (tablo tanımı, tek yazma yeri, okuma işlevinin dönüş
  tanımı ve sorgusu); hiçbir görünümde yok. İstemcide tek yer `Stk2TartimKarti` geçmiş tablosu, yalnız `gecmisYetkili` iken
  çizilir. Üretim, sipariş, fiş, depo durumu, mal kabul ve A1 ekranlarında e-posta YOK (statik tarama: `src/` içinde
  `degistiren_eposta` tek dosyada, tek satırda). Ortak üretim ekranlarına taşınmadı.

---

## 2. Yeniden koşulan sınamalar (yalnız ilgili olanlar)

| Sınama | Sonuç | Not |
|---|---|---|
| `test/model2/a2-sinama.js` (A2 sunucu, tamamı) | **106 ✓ / 0 ✗ / 1 ⚠** | yeni T12b, T12c; ⚠ = A2-R5 güvence sınırı (yönetici erişimi) |
| `test/model2/a1-sinama.js` + `M2_EK=M2-ayirma.sql` | **183 ✓ / 0 ✗ / 2 ⚠** | A2 kuruluyken A1; ⚠ = S-3 SINIR (A4 ölçütü), REZ SINIR — A2-RAPOR §5 |
| `test/model2/a2e-ekran.js` (gerçek PG + Chromium, tamamı) | **41 ✓ / 0 ✗** | 33 önceki + 8 yeni (K1–K8) |
| `./yap.sh` | temiz | "bayat okuma" denetimi ilk koşuda kalemEkle'yi yakaladı; değerler await'ten önce alındı |
| Eski sipariş / alış / fiş senaryoları (54, sıralı) | **54 AYNI / 0 FARKLI** | ölçüt 11; §2.2 |
| `a1e-ekran.js` + `M2_EK=M2-ayirma.sql` (A2 kurulu) | **53 ✓ / 0 ✗** | ölçüt 12; çıktı `cikti/a2-reg-a1e.txt` |

### 2.1 Yeni hedefli sınamalar
- **T12b (istek_sonuc sınırı):** istek kimliğini bilen BAŞKA kullanıcılar (Yönetici, onaycı, tartımcı) `null` alır; sahibi yalnız beyaz
  listedeki alanları alır (satır dökümü dönmez); dönüşte fiyat / cari / e-posta / kişi izi yok; tablo Yönetici rolünde bile doğrudan
  okunamaz (42501); istek satırı yazan oturumun kimliğini taşır.
- **T12c:** defterdeki her A2 istek türünde dönüş yalnız beyaz liste. **Sınır:** örneklenen türler kabul (8), kabul_sayım (1),
  kabul_tartım (1), kabul_onay (3). Eşleme ve tahsis istekleri bu sınama veritabanında defterde yoktu; onlar için kanıt beyaz listenin
  türden bağımsız olması (kod), ayrı satır sınaması yok.
- **K1–K8 (ekran, Alış Siparişi):** K1 birim seçimi görünür (Adet + Koli), birimsiz Ekle durur · K2 kaydedilen kalemlerde
  `ek.stk2` = {S40/S41 varyantı, Koli} ve birim 'Koli' · K3 barkodla ekleme durur · K4 yeni kalemler mal kabulde "kimlikli", önceden
  var olan kimliksiz kalem "eşlenmemiş" + doğrulama düğmesi · K5 kimlikli kalemle Mağaza'ya 36 kabul → eşleme kaynağı 'kimlik', satır
  kesin, ALG +1 · K6 model kapalıyken alan yok ve kalem eski yolla eklenir; okuma hatasında "okunamadı" ve ekleme yok · K7 denetim
  görünümleri temiz · K8 sayfa hatası yok.

### 2.2 Eski senaryolar (ölçüt 11)
Son derlemeyle, sıralı (tek tarayıcı), Alış Siparişi / sipariş / fiş / barkod / stok ile ilgili **54 senaryo: 54 AYNI, 0 FARKLI,
0 HATALI.** Bu senaryolar model kurulu olmayan (bulutsuz) uygulamada koşar: kip "kapalı", form eskisi gibi. Liste: `alis-tek-ekran`, `barkod-otomatik`, `barkod-siparis`, `bayat-efekt`, `cari-secici`, `cikis-fisi`, `cok-modelli-fis`, `ekran-duzeni`, `fis-defteri`, `fis-kes`, `fis-ozet`, `fis`, `foto-ile-urun`, `harici-barkod`, `katalog`, `kayit-seridi`, `kdv-fis`, `olcu-fiyat`, `olcu-secimi`, `onay-duzenleme`, `pencere-sekmeleri`, `renk-basligi`, `renksiz-alis`, `renksiz-malzeme`, `rezervasyonsuz-alim`, `satin-alinan-urun`, `serbest-stok-karsilama`, `silme`, `siparis-beden-geri`, `siparis-cari-para`, `siparis-duzenle`, `siparis-form-duzen`, `siparis-git`, `siparis-iptal`, `siparis-islemler`, `siparis-kalem-duzen`, `siparis-kamera`, `siparis-karti-duzeni`, `siparis-kdv`, `siparis-koli-sevk`, `siparis-satir-ekle`, `siparis-satir-fiyat`, `siparis-telefon-baslik`, `siparis`, `siparise-urun-ekle`, `siparisten-sec`, `son-islemler`, `standart-gizli`, `tedarikci-kodu`, `teklif`, `satin-al-dugmesi`, `satin-alma-sutunu`, `karsilanan-fis-yolu`, `stok-siparis-sekme`.
Tam `kosu.sh` (bütün senaryolar) bu turda koşulmadı; yalnız değişikliğin dokunduğu alanlar seçildi.

---

## 3. 224 §7 kabul ölçütleri — eşleştirme

| # | Ölçüt (kısa) | Durum | Kanıt / not |
|---|---|---|---|
| 1 | A2 ekranları yalnız `stk2_` işlev / görünüm; eski yazma yolu yok | **Tamam** | statik tarama; tek istisna §3.A1 (kalem `ek.stk2`, mevcut kalem kaydıyla) — bu turda yapılan |
| 2 | Eski kalemde ad önerisi / ön seçim yok; yalnız açık doğrulama | **Tamam** | a2e A2, K4; sunucu M2117 |
| 3 | Tahmini miktar kendiliğinden yazılmaz; sınır aşan *bekliyor*, stok değişmez | **Tamam** | a2e A3–A4 |
| 4 | Sapma onayı / reddi yetkili, gerekçe zorunlu, önerilen ↔ kesin ayrı | **Tamam** | a2e A6, Y4/Y5 |
| 5 | Normal TRF ayrılmışı taşımaz; "Ayrılmış malı taşı" ayrı | **Kısmi — A3-E** | sunucu tarafı tamam (normal TRF yalnız serbest, M2101; A2 sınaması). Ayrılmış malı taşı EKRANI yok (karar: A3-E) |
| 6 | Depo durumunda depoda / ayrılmış / serbest ayrı | **Tamam** | a2e A7 (24 / 5 / 19) |
| 7 | `M21xx` iletisi + kod aynen; form kaybolmaz; bayatlıkta kendiliğinden yeniden gönderim yok | **Tamam** | a2e A/B bölümleri; ayrıştırıcı `M2\d\d\d` |
| 8 | Belirsiz sonuçta çift kabul / fiş yok; doğrulama salt okur | **Tamam** | a2e B1–B9; T12 / T12b (doğrulama artık yalnız sahibine) |
| 9 | Kişi adı ve mali alan hiçbir A2 ekranında yok | **Tamam, nitelikli** | mali alan yok; kişi adı yok. Tek kişi izi: tartım geçmişinde değiştiren oturum e-postası, yalnız sapma onayı yetkilisine (§1.3; A9 kararı) |
| 10 | Dört yeni yetki verilebilir; verilmeyende düğme gizli, sunucu 42501 | **Tamam** | a2e Y1–Y5, R1–R2. Ayırma / Devir anahtarlarının ekranı A3-E'de |
| 11 | Mevcut senaryolar AYNI; model kurulu değilken Alış Siparişi değişmemiş | **Tamam (ilgili alt küme)** | §2.2: 54 / 54 AYNI; K6 (kapalı kipte eski yol). Tam `kosu.sh` bu tur koşulmadı |
| 12 | A1-E sınaması A2 kuruluyken yeşil | **Tamam** | 53 ✓ / 0 ✗ (bu tur, son kodla) |

### 3.1 224 §2–§3'teki akışlar
| Akış | Durum |
|---|---|
| E1 mal kabul (siparişli / siparişsiz, sayım / ambalaj / tartım) | Tamam |
| E1 Alış Siparişi formunda kimlikli yeni kalem (§3.A1) | **Tamam (bu tur)** |
| E1 "Fazlası için siparişsiz kabul aç" bağlantısı | **Yapılmadı** (§4.2) |
| E1 kabulde yolda dağılım önizlemesi | **Yapılmadı** (§4.3) |
| E2 bekleyen satırlar | Tamam |
| E3 eski kalem eşlemesi (tek sipariş içinde) | Tamam |
| E3 eşlemeler listesi (siparişler arası) | **Yapılmadı** (§4.1) |
| E4 depo durumu | Tamam |
| E5 ihtiyaç / ayırma / ayrılmış TRF | A3-E (karar) |
| E6 fişler | Tamam |
| E7 tartım kartı + geçmiş | Tamam |
| E8 yetki anahtarları | Tamam |

---

## 4. Yapılmayan akışlar — kullanıcı akışını nerede durduruyor

### 4.1 Eşlemeler listesi (siparişler arası)
- **Ne eksik:** bütün alış siparişlerinin eşleme durumunu (eşlenmiş / bayat / kimlikli / eşlenmemiş) tek listede gösteren görünüm.
- **Akış durur mu:** Hayır, kabul akışı durmaz. Eşleme tek tek sipariş için yapılabiliyor: Mal kabul → sipariş seçilir → kalem
  tablosunda her kalemin eşleme durumu, kabul edilmemiş ve yolda (ana birim) sütunları ve eski kalem için "Doğrula ve eşle" düğmesi.
- **Durduğu yer:** "Hangi siparişlerde eşlenmemiş kalem kaldı?" sorusunun ekranda cevabı yok; geçiş öncesi toplu gözden geçirme
  sipariş sipariş açarak yapılmak zorunda.
- **Güvenli alternatif:** her alış siparişini Mal kabul'de açmak (yazma yok, salt okuma). Yavaş ama yanlış sonuç üretmez.
- **Hüküm:** eşleme akışı tamam, eşlemeler listesi **tamamlanmadı** → A3-E.

### 4.2 Fazla miktar için siparişsiz kabul bağlantısı
- **Ne eksik:** M2115 ("kabul edilen toplam siparişi aşıyor — fazlası siparişsiz kabul olarak ayrı yazılır") iletisinin yanında,
  aynı tedarikçi / depo / ürünle önceden doldurulmuş siparişsiz kabul formu açan bağlantı.
- **Akış nerede durur:** siparişli kabulde satır miktarı kalemin kalanını aşınca sunucu kaydı TÜMÜYLE reddeder (kısmi yazma yok); ekran
  iletiyi ve kodu gösterir, girdi kaybolmaz. Ekran fazlayı kendiliğinden bölmez (tasarım gereği).
- **Güvenli alternatif:** var ve iki adımlı: (1) siparişli kabulde miktarı kalan kadar düşürüp kaydet; (2) Mal kabul'de
  "Siparişsiz"i elle seç, aynı tedarikçi ve depoyla fazlayı ayrı kabul olarak gir. Her iki kayıt da kimlikli ve denetimli; yalnız
  kolaylık eksik.
- **Hüküm:** iş yapılabiliyor, bağlantı **tamamlanmadı** → A3-E.

### 4.3 Kabulde yolda dağılım önizlemesi
- **Ne eksik:** yolda bağı olan kalemin kabulünde, kaydetmeden önce "bu kabulle hangi ihtiyaca ne kadar ayrılmış girer (bağ sırası)"
  önizlemesi.
- **Bugünkü durum:** yolda bağı ekrandan KURULAMIYOR (YOL ekranı A3-E'de); bağ yalnız sunucu işleviyle (sınamada) kurulur. Bağ varsa
  kabul ekranı kaydetmeden önce yalnız kalemin "Yolda (ana)" toplamını gösterir; dağılım kayıttan sonra ALG fiş ayrıntısında ve depo
  durumunun ayrılmış ayrıntısında görünür. Sunucu dağıtımı doğru yapar (A2 sınaması).
- **Akış nerede durur:** (a) Kullanıcı kaydetmeden önce malın hangi işe ayrılacağını göremez. (b) Yolda bağlı kalemin eşlemesi
  düzeltilmek istenirse sunucu M2113 "önce bağları çözün" der; bağ çözme ekranı A3-E'de olduğu için **bu yolun ekranda devamı yok.**
- **Güvenli alternatif:** yok. Bağ ekrandan kurulamadığı için bugün olağan kullanımda bu duruma girilmez; ama girilirse (sunucudan
  kurulmuş bağ) ekran yolu yok.
- **Hüküm:** yolda bağlı kalemin önizlemeli kabulü ve bağ çözme akışı **tamamlanmış sayılmaz** → A3-E (YOL ekranıyla birlikte).

---

## 5. Sınırlar
- ⚠ işaretleri geçilmiş ölçüt değildir: A2-R5 (yönetici erişimi koruma dışında), S-3 (tam mali bütünlük A4 ölçütü), REZ (A2-RAPOR §5).
- T12c eşleme / tahsis isteklerini satır olarak örneklemedi (§2.1).
- Tam `kosu.sh` bu turda koşulmadı (ölçüt 11 ilgili 54 senaryoyla ölçüldü).
- Sınama sırasında disk doldu (PG durdu): oturumun eski karalama çalışma ağaçlarındaki izlenen `atolye-erp-v*.html` dosyaları silinerek
  yer açıldı (yalnız karalama alanı; liste `html-bosaltilan.txt`, `git checkout` ile geri gelir). Depo, dal ve sınama verisi etkilenmedi.
- Sürüm numarası artırılmadı, yayın yok (`SURUM` 1.744.900 yerel ayırıcı).

## 6. Kapsam dışı (dokunulmadı)
Canlı SQL, deneme projesi, `main`, `surum.json`, yayın, A3 kodu, A3-E ekranları, SAY / açılış, geçiş.
