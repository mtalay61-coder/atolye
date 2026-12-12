# 225 — A3: kapsam belgesi (üretim malzemesi; yalnız yerel)

2. sürüm, 12 Aralık (1. sürüm + kullanıcı kararları K-A3-1..K-A3-5, §4). **Belge; A3 SUNUCU uygulaması yerel dalda bu kararlarla yapılır, A3-E kodu yazılmaz.** Canlı, deneme projesi, `main`, `surum.json` ve yayın kapsam dışı.

**Durum (12 Aralık, 8. tur):** 6. A3 turunda REZ SINIR eski istemci önce / sonra D0'da fark 0 ve yalnız A3-E1 ekranları yerelde yazılıp sınandı (226 §12, A3-RAPOR §11); A3-E2..E5 yazılmadı. Önceki (7. tur): A3 SUNUCU katmanı yerel dalda yazıldı ve sınandı (`claude/model2-yerel`: `stok-v2/model2/M3-uretim.sql`, geri al, `A3-RAPOR.md`; a3-sinama 104 ✓ / 0 ✗ / 0 ⚠, A1 / A2 / A1-E / A2-E regresyonları temiz). A3-E yazılmadı. **A3 son kabulü verilmedi** — K-A3-4 gereği bütün akış A3-E ile birlikte çalışınca. A3-E kapsamı ve kabul ölçütleri: **226** (ekran kodundan önce kapanacak sunucu açıkları S-A3-1..5 orada). **9. tur (12 Aralık): S-A3-1..5 sunucuda kapandı** (Q-E1..3 kararlarıyla; çok fişli işlem, son adım mamul girişi, durum tek hesap + eski alanlar, iş adedi / iş verme iptali / tamir, Teslim Al içinde açık seçimli İAD, invoker engel görünümleri) — a3-sinama 137 ✓ / 0 ✗ / 0 ⚠, regresyonlar temiz; A3-RAPOR §8. A3-E hâlâ yazılmadı; son kabul verilmedi. **10. tur (12 Aralık): A3-E'den önce dört nokta** (yetki ayrımı `uretim.teslim_al` + dar durum izni; tamir yalnız stoğa girmemiş adetle, M2221 / M2257; sağlam / iptal / açık / eksik ayrı; kaynak bağı sınaması) — a3-sinama 159 ✓ / 0 ✗ / 0 ⚠; A3-RAPOR §9, 226 3. sürüm. Hurda kaydı, eksikle kapatma ve stoktaki mamulün tamir yolu ÖNERİ (226 §10). **11. tur (12 Aralık): Q-E4 / Q-E5 kararlarıyla hurda kaydı ve eksikle kapatma sunucuda** (ayrı yetki `uretim.eksikle_kapat`, "Eksikle kapandı" ≠ Tamamlandı, malzeme hesabı ayrı, uyumluluk görünümü `stk2_uretim_liste_v`) — a3-sinama 180 ✓ / 0 ✗ / 0 ⚠; A3-RAPOR §10, 226 4. sürüm (§10, kalan ölçütler §11). Stoktaki mamulün tamir yolu hâlâ öneri (M2221 reddi sürüyor). **12. tur (12 Aralık): bayat kalemde yalnız seçilen bağı çözen ayrı
işlem (YCZ, M2270–M2274, denetim U16; ycz-sinama 45 ✓ / 0 ✗) ve yalnız A3-E2 "Üretime başlat" ekranı** (a3e2-ekran 25 ✓ / 0 ✗; A3-E1
ekran 33 / 0; a3-sinama 180 / 0) — A3-RAPOR §12, 226 §13. A3-E3..E5 yazılmadı; hurda telafisi ve akıbet A3-E4 öncesi zorunlu açık;
REZ SINIR D1 kısıtı açık. **A3 tamamlanmadı.**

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
| A3-1 | **Model sürümü (üretim başına)** | `uretim.malzeme_modeli` 1 = eski, 2 = yeni. Eski üretim işlevleri sürüm 2'yi, yeni işlevler sürüm 1'i açık iletiyle (ad + kod) reddeder. Bir işlem iki modelin üretim tablolarına birlikte dokunmaz. **Uygulama notu (A3 sunucu, teknik tercih): sürüm ayrı `stk2_uretim` tablosunda tutuldu (satırı olan üretim sürüm 2, olmayan sürüm 1); `uretim`'e sütun eklenmedi — eski tabloya yalnız tetikleyici eklenir sınırı ve eski istemcinin tam satır yazmaları nedeniyle. Bkz. `A3-RAPOR.md` §3.** | 220 §6 öneri 1; 221 A3 |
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
| **Kabulde yolda dağılım önizlemesi + bağ çözme (ZORUNLU, K-A3-5)** | Kaydetmeden önce yalnız "Yolda (ana)" toplamı; dağılım kayıttan sonra. Yolda bağlı kalemin eşlemesi düzeltilecekse M2113 "önce bağları çözün" — bağ çözme ekranı yok, ekranda devam yolu yok. | YOL ekranıyla birlikte: kabulden önce ihtiyaç başına dağılım (bağ sırası) sunucunun dağıtacağıyla aynı; M2113 iletisinden bağ çözme ekranına geçiş. |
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

## 4. Kullanıcı kararları (12 Aralık; 1. sürümdeki Q-1..Q-4'ün cevabı — öneri değil, kesin)

| # | Karar | A3 sunucusuna etkisi |
|---|---|---|
| **K-A3-1** (Q-1) | Ayırma **depo depo** gösterilir. Malzemenin **varsayılan deposu** önerilir; diğer depolardan alınacak miktarı kullanıcı **açıkça seçer**. Başka depodan sessiz ayırma yok. | "Üretime başlat" öneri okuması depo depo serbesti ve varsayılan depoyu ayrı döndürür; AYR yalnız istekte adı geçen (depo, miktar) satırları yazar. Varsayılan depo yetmiyorsa sunucu başka depodan tamamlamaz; eksik kalır ya da kullanıcının seçtiği depo satırı gelir. |
| **K-A3-2** (Q-2) | Fazla malzeme verme için ayrı muhasebe / yönetici onayı **yok**. Ustaya teslim yetkisi olan kişi **aynı deponun serbest stoğundan** fazla verebilir. Reçete ihtiyacı, ayrılan ve fazla verilen **ayrı** gösterilir; fazla miktara **gerekçe** girilir. Başka işin ayrılmış malı yalnız **yetkili devir (DEV)** işlemiyle kullanılabilir. | UST: önce o depodaki bu işin tahsisi; aşan kısım ayrı satır, kaynak = aynı deponun serbesti, gerekçe zorunlu (yoksa ret). Başka depo, başka işin tahsisi UST içinde kendiliğinden kullanılmaz. İhtiyaç görünümünde ihtiyaç / ayrılan / fazla verilen ayrı sütun. |
| **K-A3-3** (Q-3) | Yerel A3 yalnız **yeni modelde açılan yeni üretimleri** kullanır. Eski üretimler değiştirilmez; eski / yeni yolların birbirine karışmadığı **ayrıca sınanır**. | `malzeme_modeli` yalnız yeni üretimde 2; eski satırlar için yazma yok. Sınama: eski işlevler sürüm 2'yi, yeni işlevler sürüm 1'i reddeder; eski üretimlerin satırları önce / sonra aynı. |
| **K-A3-4** (Q-4) | A3-E **önce ayırma ve bağ çözme altyapısını** tamamlar, ardından "Üretime başlat → İşi Ver → Teslim Al" akışını buna bağlar. **Son kabul bütün akış birlikte çalışınca** yapılır. | Sunucuda bu turda ikisi birlikte yazılır; A3-E kabulü tek parça. |
| **K-A3-5** | **Yolda bağını çözme ekranı A3-E'nin zorunlu kapsamıdır** (kullanıcı M2113 "önce bağları çözün" iletisinde çıkmazda kalmasın). | A3-E kabul ölçütü: M2113'ten bağ çözme ekranına geçiş ve çözüm sonrası eşleme düzeltmesi ekrandan uçtan uca. |

A2-E'nin kısmi tamamlanmış bırakılması kabul edildi (A2E-KAPANIS).

## 5. Sınama planı (özet; ayrıntı uygulama turunda)
- Sunucu: kural 3 / 4 / 7 denklikleri her işlemden sonra denetim görünümünde sıfır; model sürümü ret iletileri; A3-R önce / sonra;
  220 §6 öneri 4'teki A3 çiftleri iki sırayla; belirsiz sonuçta tek fiş; `stk2_istek_sonuc` sahip + beyaz liste A3 türlerinde.
- Regresyon: A1 ve A2 sunucu sınamaları, A1-E ve A2-E ekran sınamaları, eski üretim senaryoları (model kurulu değilken değişmemiş).
- Ekran (A3-E): personel ekranında tutar / ücret / cari / e-posta yok; yetkisiz ret; bağlantı kaybında çift fiş yok.
