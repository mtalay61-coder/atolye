# 225 — A3: kapsam belgesi (üretim malzemesi; yalnız yerel)

1. sürüm, 12 Aralık. **YALNIZ BELGE: A3 kodu yazılmadı.** Canlı, deneme projesi, `main`, `surum.json` ve yayın kapsam dışı.

Dayanaklar (hepsi bu dalda ya da `claude/model2-yerel`'de):
- 220 (model): §3.3 fiş türleri (UST / TÜK / İAD / AKT satırları), §4 kural 3 ve 7, §6 kilit sırası + model sürümü, §8 kullanıcı işlemleri;
- 221 (plan): §1 A3 satırı ("Üretim malzemesi: `uretim_adim`, `uretim_ihtiyac`, UST / TÜK / İAD / AKT, usta bakiyesi, model sürümü"),
  A3 kabul ölçütleri ve **A3-R** (zorunlu);
- 223 (A2 sunucu kapsamı): ihtiyaç A3'te doğar; kural 4'e UST, kural 7'ye usta terimi A3'te eklenir; ihtiyaç tablosu sözleşmesi;
- 224 (A2-E): E5 ihtiyaç / ayırma bileşeni ve transfer ayrımı;
- `stok-v2/model2/A2E-KAPANIS.md`: A2-E'de yapılmayıp A3-E'ye taşınan akışlar.

Bu belge kararları KAYDETMEZ, yalnız kapsamı ve açık soruları listeler. Kullanıcının vermediği bir karar burada karar diye yazılmadı.

---

## 1. A3 sunucu kapsamı (A3)

| # | Konu | Ne | Dayanak |
|---|---|---|---|
| A3-1 | **Model sürümü (üretim başına)** | `uretim.malzeme_modeli` 1 = eski, 2 = yeni. Eski üretim işlevleri sürüm 2'yi, yeni işlevler sürüm 1'i açık iletiyle (ad + kod) reddeder. Bir işlem iki modelin üretim tablolarına birlikte dokunmaz. | 220 §6 öneri 1; 221 A3 |
| A3-2 | **Üretim adımları** (`uretim_adim`) | Üretimin adımları kimlikle; ihtiyaç adım düzeyinde. | 220 §3.2, §8; 223 `stk2_ihtiyac.adim_id` |
| A3-3 | **İhtiyaç açma — "Üretime başlat"** | Tek sunucu işleminde adımlar + ihtiyaç satırları (`stk2_ihtiyac`, `sahip_tur = uretim`) + onay ekranında önerilen miktarlarla AYR. A2'nin ihtiyaç tablosu sözleşmesi korunur; değişirse A2 sınamaları yeniden koşulur (223 §6). | 220 §8; 223 satır 36 |
| A3-4 | **UST — ustaya teslim ("İşi Ver")** | Seçilen depodan; önce o depodaki bu işin tahsisinden, fazla kısım ayrı satırda kaynağıyla (o deponun serbesti ya da onaylı DEV). Başka depodan kendiliğinden düşülmez. | 220 §3.3, §8 |
| A3-5 | **TÜK — tüketim (+ fire satırları)** | "Teslim Al" içinde; usta(atama) bakiyesinden. | 220 §3.3, §8 |
| A3-6 | **İAD — ustadan iade** | Yalnız fiilen gelen (kullanıcının "geldi" dediği); hedef aynı ihtiyaç ya da serbest; hedef depo aktif. | 220 §3.3, §8 |
| A3-7 | **AKT — usta / iş arası aktarım** | usta(A) → usta(B), fiziksel toplam değişmez. | 220 §3.3 |
| A3-8 | **Usta bakiyesi ve denklik** | Kural 3: başlangıç + UST + AKT giriş = TÜK + fire + İAD + AKT çıkış + kalan. Kural 4'e UST eklenir; kural 7 (eksik) usta terimini (bu adımın işlerinde tüketim + fire + ustada kalan) içerir. Denetim görünümleri defterden yeniden ölçer. | 220 §4; 223 §2 |
| A3-9 | **Malzeme hesabını kapat** | Kalan için İAD / AKT / fire (kullanıcı seçer) + kalan tahsis için ÇÖZ; atama / adım / üretim düzeyinde. | 220 §8 |
| A3-10 | **Kilit sırası** | 220 §6 yeni sıra (üretim → adım / atama → fiş → tanım → depo → usta → tahsis → yolda → [eski] rezervasyon). 220 §6 öneri 4'teki A3 çiftleri iki sırayla ölçülür (UST ↔ AYR, UST ↔ satış çıkışı, TÜK ↔ AKT, ALG ↔ UST, TRF ↔ UST, İAD ↔ geri alma, ÇÖZ ↔ UST, üretim iptali ↔ Teslim Al …). Ölçülmeden "kilitlenme yok" denmez. | 220 §6 |
| A3-11 | **Geri alma** | Kaynak bağıyla, sondan başa; bağlı fişler sayılır, zincirleme kendiliğinden geri alınmaz (A1/A2 deseni). | 220 §5 |
| A3-12 | **Belirsiz sonuç / istek kimliği** | Her kullanıcı işlemi tek sunucu işlemi; aynı istek kimliğiyle ikinci fiş yazılmaz. Doğrulama `stk2_istek_sonuc` üzerinden — A2'deki **sahip + beyaz liste** sınırı A3 istek türlerine de uygulanır; yeni türlerin dönüş alanları beyaz listeye açıkça eklenir (usta / personel kimliği eklenmez). | A2E-KAPANIS §1.2 |

### 1.1 A3-R — üretim rezervasyon bağı (zorunlu kabul ölçütü, 221)
Üretimin rezervasyon bağı (`uretim.rezervasyon_siparis_id`) üretim işlemlerinde (İşi Ver, Teslim Al, iptal, silme) korunur:
- model sürümü 1 üretimde eski bağ değişmeden kalır ya da yalnız eski yolun kendi kuralıyla değişir;
- model sürümü 2 üretimde bağ yalnız tahsis fişleriyle kurulur / çözülür;
- iki sürümde de bağı sessizce düşüren yol yoktur (önce / sonra sınaması).
A1 ve A2 sınamalarındaki "REZ SINIR" ⚠ işareti bu ölçüt ölçülene kadar kalır; A3'te ölçülmeden kapatılmaz.

### 1.2 221'deki diğer A3 ölçütleri
- Kural 3 (usta denkliği) ve kural 7 (eksik) denetimde sıfır fark.
- UST yalnız seçilen depodan; İAD yalnız fiilen gelen.
- Model sürümü 1 / 2 karışmaz.
- 220 §6'daki eski ↔ yeni ters kilit çiftleri ölçülür.

---

## 2. A3-E ekran kapsamı

### 2.1 Üretim ekranları (A3'ün kendi ekranları)
- **Üretime başlat** onay ekranı: adımlar, ihtiyaçlar, önerilen AYR miktarları (depo depo serbest bilgisiyle); kullanıcı onaylamadan
  AYR yazılmaz.
- **İşi Ver / Teslim Al / İade al / Aktar**: tek düğme, arkada bağlı fişler (220 §8 M5). Personel ekranında tutar, ücret, cari YOK;
  sonuç tek satır (220 §8).
- **Planlama ekranı üç görünüm** (üretim / sipariş, malzeme, usta) — aynı sayılar görünümden; ekran hesaplamaz.
- **Malzeme hesabını kapat** ekranı.

### 2.2 A2-E'den A3-E'ye bırakılan ekranlar (kullanıcı kararı; yeniden açılmadı)
- İhtiyaç / ayırma bileşeni (224 §A2-E5): **AYR, ÇÖZ, DEV, YOL (alışa bağla / bağı çöz), Ayrılmış malı taşı (ayrılmış TRF)**.
  Normal TRF yalnız serbest (A1-E, sunucu zorlar); ayrılmış TRF ayrı düğme, ayrı başlık.
- Bileşen `sahip_tur`'a bakmaz; A3'te üretim ekranı, A5'te satış ekranı aynı bileşeni ihtiyaç kimliğiyle açar.

### 2.3 A2-E kapanışında açık kalan, A3-E'ye taşınan akışlar (A2E-KAPANIS §4)
| Akış | Bugün nerede duruyor | A3-E'de ölçüt |
|---|---|---|
| **Kabulde yolda dağılım önizlemesi** | Kaydetmeden önce yalnız "Yolda (ana)" toplamı; dağılım kayıttan sonra. Yolda bağlı kalemin eşlemesi düzeltilecekse M2113 "önce bağları çözün" — bağ çözme ekranı yok, ekranda devam yolu yok. | YOL ekranıyla birlikte: kabulden önce ihtiyaç başına dağılım (bağ sırası) sunucunun dağıtacağıyla aynı; M2113 iletisinden bağ çözme ekranına geçiş. |
| **Eşlemeler listesi** (siparişler arası) | Tek sipariş içinde var; toplu görünüm yok. Güvenli alternatif: siparişleri tek tek açmak. | Bütün alış siparişlerinde eşleme durumu (eşlenmiş / bayat / kimlikli / eşlenmemiş) tek listede; mali alan yok. |
| **Fazla için siparişsiz kabul bağlantısı** | M2115 kaydı durdurur; güvenli alternatif: miktarı düşürüp kaydet, sonra Siparişsiz'i elle aç. | M2115 yanında bağlantı; aynı tedarikçi / depo / ürünle siparişsiz kabul formu; fazla kendiliğinden bölünmez, iki kayıt ayrı. |

### 2.4 224 §6 sunucu ekleri — durum
- S-E1 (belirsiz sonuç doğrulaması): A2-E'de `stk2_istek_sonuc` ile karşılandı (sahip + beyaz liste). A3'te yeni istek türleri için
  genişletilir (§1 A3-12).
- S-E2 (bekleyen kabul satırı sayısı görünümü): A2-E'de yapılmadı; A3-E'de rozet gerekirse ayrı onayla.
- S-E3 (`M21\d\d` ayrıştırıcı): yapıldı (`M2\d\d\d`).

---

## 3. Kapsam dışı
- **A4** (mali ayrım, S1 muhasebe onayı, M3, fiyat / fatura, maliyet; S-3 tam mali bütünlük — A4 ölçütü, "tamamlandı" denmez).
- **A5** (satış ayırma, satış ihtiyacı açma).
- **A6** (fason, dönem hakedişi). A3'teki usta / atama yapısı fason için de temel olur ama fason belgeleri A6.
- SAY / açılış, geçiş, eski üretimlerin kapanışı (220 §6 öneri 2 — geçiş planı konusu).
- Canlı SQL, deneme projesi, `main`, `surum.json`, yayın.

## 4. Açık sorular (A3 koduna başlamadan kullanıcı kararı gerekenler)
Yalnız işi değiştirenler; cevap yoksa varsayım yazılmaz.

| # | Soru | Neden önemli |
|---|---|---|
| Q-1 | "Üretime başlat"ta önerilen AYR miktarı hangi depolardan önerilsin (tek seçilen depo mu, depo depo serbest listesi mi)? | 220 kural 2: bir deponun ayrılmışı başka deponun malıyla karşılanmaz; öneri depo bazlı olmalı. |
| Q-2 | Fazla UST'nin (tahsisi aşan) kaynağı "o deponun serbesti" iken ek onay gerekir mi, yoksa yalnız ayrı satır yeterli mi? | 220 §3.3 UST ön koşulu; yetki tasarımı. |
| Q-3 | Model sürümü 2 üretimler A3 yerel sınamasında yalnız yeni üretimlerle mi açılır (eski sürüm 1 üretimlere dokunulmaz)? | A3-R önce / sonra sınamasının kurgusu. |
| Q-4 | A3-E sırası: önce üretim akışı (Üretime başlat → İşi Ver → Teslim Al) mı, önce ayırma bileşeni (AYR / ÇÖZ / DEV / YOL / ayrılmış TRF) mı? | İkisi birbirine bağlı; sınama sırası ve parça büyüklüğü. |

## 5. Sınama planı (özet; ayrıntı uygulama turunda)
- Sunucu: kural 3 / 4 / 7 denklikleri her işlemden sonra denetim görünümünde sıfır; model sürümü ret iletileri; A3-R önce / sonra;
  220 §6 öneri 4'teki A3 çiftleri iki sırayla; belirsiz sonuçta tek fiş; `stk2_istek_sonuc` sahip + beyaz liste A3 türlerinde.
- Regresyon: A1 ve A2 sunucu sınamaları, A1-E ve A2-E ekran sınamaları, eski üretim senaryoları (model kurulu değilken değişmemiş).
- Ekran (A3-E): personel ekranında tutar / ücret / cari / e-posta yok; yetkisiz ret; bağlantı kaybında çift fiş yok.
