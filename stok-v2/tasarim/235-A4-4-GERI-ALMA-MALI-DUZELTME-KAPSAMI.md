# 235 — A4 dilim 4: geri alma ve mali düzeltme — kapsam (1. sürüm, 14 Aralık 2026)

**Belge; kod yok.** Bu turda 4. dilimin kodu, ücret taşıma, canlı SQL, `main`, `surum.json` ve yayın YOK. Kabul ölçütleri bu belgede
öneri olarak yazılıdır; kod turundan önce kullanıcı kararlarıyla (§8) kesinleşir.

Kullanıcı (14 Aralık, aynen): "Ardından yalnız 4. dilim geri alma ve mali düzeltme kapsamını belge olarak hazırla. Kesin hakediş, ödeme/mahsup
bağı ve fiziksel stok iadesini ayrı ele al; eski kesin kayıtları sessizce değiştirme. 4. dilim koduna, ücret taşımaya, canlıya, main'e ve
yayına geçme."

Dayanaklar: 229 (A4-5 geri alma ↔ hakediş bütünlüğü, A4-G1…G4, K-A4-7 "kesinleşmiş hakediş sessizce değişmez"), 231 (dilim 2 taslağı),
233 §3.5 (kesin hakedişe bağlı teslim geri alınamaz; düzeltme belgesi dilim 4), 234 (onay / red ekranları).
Dilim 3 durumu: sunucu (M4-3) ve onay / red ekranları **yerelde kabul edildi** (A4-3-RAPOR, A4-3E-RAPOR). Bu kabul canlı kullanım, ödeme ya
da hakedişin bütünüyle bittiği anlamına GELMEZ.

---

## 1. Bugünkü durum (yerel `claude/model2-yerel`, koddan okundu)

| Konu | Bugün | Kaynak |
|---|---|---|
| Kesin hakediş | `stk2_hakedis.durum = 'kesin'`; `onaylayan`, `onay_zamani`, `mali_fis_id` dolu (denetim kısıtı). Başlık, satırları ve mali fiş tetikleyicilerle **dondurulmuş** | `M4-3-hakedis-onay.sql` §1–2 |
| Mali fiş | `stk2_mali_fis`: kaynak = hakediş, tek İŞ fişi (`stk_fis`, istek `hakedis-onay:<id>`), tek `car_hareket` (Alacak, çalışanın carisi, defter, KDV hesaplanmadı, ödeme şekli yok) | aynı §4 |
| Fiş / cari koruması | `stk2_a4o_fis_koru`: hakediş fişi ve cari satırı hiçbir yolla (fiş iptali dahil) değiştirilemez / iptal edilemez — M2447 "düzeltme belgesi dilim 4" | aynı §2 |
| Kesin hakedişe bağlı teslim | Teslim geri alma, ücret tamamlama / çözme ve kaydı değiştiren her yol **M2437 ile reddedilir**; ret aynı işlemi bütünüyle geri çevirir (stok, işçilik kaydı, hakediş, mali fiş, cari değişmez) | aynı §3.5 tetiği; a4o-sinama O-G1, O-G2 (kısmi ve taslak + kesin pay), O-E4/E5 (yarış) |
| Taslaktaki teslim | Geri alma taslak payını düşürür, taslak "değişti" (dilim 2 kuralı) | `M4-2` |
| Ödeme bağı | Ödeme / tahsilat fişleri cariyi **bakiye üzerinden** etkiler; bir ödemeyi belirli bir hakedişe ya da cari satırına bağlayan kimlikli eşleştirme (kapama / mahsup) tablosu **yok**. `bagliFis` yalnız aynı işlemde kesilen peşin para fişini bağlar | `src/089-carifisi.jsx` (okundu); sunucu tarafında ayrıca aranmalı (§8 S-4) |
| Fiziksel stok | Teslim → mamul / ara ürün girişi stok fişiyle; geri alma fişi ters hareketle (A3). Hakediş stok yazmaz (onayda stok / kasa / banka tablolarının içeriği değişmedi — a4o-ekran H3E-UC3) | A3-RAPOR, M4-3 |

Sonuç: bugün kesin hakedişin **hiçbir** düzeltme yolu yok; bilinçli olarak her şey reddediliyor. 4. dilim bu reddi, izinli kişi için
**açık, izli ve ayrı bir düzeltme belgesine** dönüştürür. Eski kesin kayıt yerinde kalır.

## 2. Ana ilke — eski kesin kayıt sessizce değişmez

1. Kesin hakediş başlığı, satırları, İŞ fişi ve cari satırı **hiç güncellenmez, silinmez, iptal işaretlenmez**. Düzeltme her zaman **yeni**
   belgedir; eskiye yalnız ondan geriye bağ (kimlik) kurulur.
2. Bakiye etkisi her zaman yeni belgenin kendi cari satırıyla doğar (ters yönlü, aynı çalışan carisi, aynı defter). Eski satırın tutarı,
   tarihi, defteri, açıklaması değişmez.
3. Bir düzeltme yalnız **tek işlemde** yazılır: düzeltme belgesi + satırları + (varsa) bağlı teslim geri alma + cari ters satırı birlikte
   ya da hiç (A4-G4).
4. Raporlar / ekranlar kesin hakedişi "düzeltildi" diye **işaretleyebilir** (bağdan türetilerek), ama işaret eski kaydın bir alanına yazılmaz.
5. Düzeltme belgesinin kendisi de kesindir; onu geri almak yine yeni bir (karşı) belgedir. "Düzeltmeyi sil" yolu yok.

## 3. Üç konu AYRI ele alınır

Bu üç konu birbirine bağlanabilir ama **birinin yapılması ötekini kendiliğinden yapmaz**. Her biri kendi yetkisi, kendi belgesi ve kendi
ölçütleriyle ilerler.

### 3A. Kesin hakediş düzeltmesi (mali; işçilik tahakkukunun azaltılması / artırılması)

**Ne:** Kesin bir hakedişin tutarının bir kısmını ya da tamamını geri almak (eksi) veya eksik kalan payı eklemek (artı).

**Belge önerisi:** `stk2_hakedis_duzeltme` (başlık) + `stk2_hakedis_duzeltme_satir`.
- Başlık: kaynak kesin hakediş kimliği (zorunlu), çalışan (kaynaktan; değiştirilemez), tür (`eksi` / `arti`), gerekçe (zorunlu, boşluk
  değil), durum (`taslak` / `kesin` / `reddedildi` — onay akışı dilim 3 ile aynı kalıp: hazırlayan + ayrı onaylayıcı, önizleme, görülen
  içerik, sürüm), mali fiş bağı.
- Satır: kaynak hakediş satırı kimliği (eksi için zorunlu), işçilik kaydı kimliği, miktar, birim (kaynak satırın **teslimde sabitlenen**
  birimi — değiştirilemez), birim ücret (kaynak satırın dondurulmuş ücreti — eksi düzeltmede yeniden hesaplanmaz), tutar (sunucu hesaplar).
- **Eksi sınır:** satır başına Σ eksi düzeltme ≤ kaynak satır miktarı; hakediş başına Σ eksi ≤ kaynak toplam. Kilit: kaynak hakediş →
  kaynak satırlar → işçilik kayıtları (dilim 3 kilit sırasıyla aynı yön).
- **Artı düzeltme:** yalnız kayıt başına Σ pay (taslak + kesin + artı düzeltme − eksi düzeltme) ≤ `adet` (sağlam) iken; birim ücret
  güncel geçerli ücret mi, kaynak ücret mi — **karar S-2** (§8). Artı düzeltme yerine yeni bir hakediş açmak da mümkündür; ikisinden biri
  seçilir, ikisi birden değil (çift sayım riski).
- **Mali yazım (onayda, tek işlem):** yeni İŞ-düzeltme fişi (`stk_fis`, istek `hakedis-duzeltme:<id>`, ayrılmış anahtar — fiş korumasıyla
  aynı kalıp) + **tek** `car_hareket`: eksi düzeltmede **Borç** (çalışan carisinin alacağını azaltır), artıda Alacak; defter = **kaynak
  hakedişin defteri** (karar S-3); KDV hesaplanmadı; ödeme şekli yok; ek'te `hakedisId` (kaynak), `duzeltmeId`, dönem.
- **Cari tarihi:** düzeltme onay günü (Europe/Istanbul) — kaynak hakedişin tarihi DEĞİL (geçmiş tarihe yazma yok; dönem kapanışı ayrıca).
- **Pay etkisi:** eksi düzeltme kesinleşince ilgili kayıt payı serbest kalır mı? Öneri: **serbest kalmaz** kendiliğinden; teslim de geri
  alınıyorsa (3C) kayıt iptal olur, alınmıyorsa (yalnız fiyat / miktar hatası) serbest kalan pay yeni bir hakedişe girebilir — **karar S-5**.
- **Yetki:** ayrı anahtar önerisi `hakedis.duzelt` (hazırlama) ve onay için mevcut `hakedis.onayla` + ücret görme (dilim 3 ile aynı, Tanımlar'dan
  her çağrıda güncel). Dar yetki: hiçbir modülde kaydetme gerekmez (dilim 3 kalıbı).
- **Ne değişmez:** kaynak hakediş, satırları, İŞ fişi, cari satırı; işçilik kaydının teslimde sabitlenen birimi / ücret sınıfı.

### 3B. Ödeme / mahsup bağı

**Bugün:** ödeme (ÖD) fişi çalışanın carisine Borç yazar; hakediş ile ödeme arasında kimlikli bağ yok (bakiye esaslı). Hakediş ≠ ödeme
(A4-H6): onay ödeme oluşturmaz; ödeme hakedişi değiştirmez.

**4. dilimde:**
- **Düzeltme ödemeye dokunmaz.** Kesin hakediş ödenmiş olsa da (bakiye kapanmış olsa da) eksi düzeltme yalnız kendi cari ters satırını
  yazar; çalışanın carisi **eksi bakiyeye (çalışan borçlu)** düşebilir. Bu bir hata değildir; ekranda açıkça gösterilir: "Bu düzeltme
  sonrası çalışan <tutar> borçlu görünecek — ödeme / geri tahsil ayrıca yapılır." Ödeme fişi kendiliğinden iptal edilmez, yeniden
  yazılmaz, kırpılmaz.
- **Mahsup ayrı işlemdir:** çalışanın borcunu sonraki hakedişten düşmek ya da geri tahsil etmek mevcut cari yollarıyla (ödeme / tahsilat /
  virman) **ayrı** yapılır. 4. dilim otomatik mahsup YAPMAZ (sonraki hakedişten kendiliğinden kesinti yok).
- **Ödeme–hakediş eşleştirmesi (kimlikli kapama):** 4. dilimin kapsamında DEĞİL. İstenirse ayrı bir dilim/karar konusudur (S-4); yokken
  "bu hakediş ödendi mi?" sorusu bakiye üzerinden cevaplanır ve ekran bunu "ödendi" diye değil "cari bakiye" diye yazar.
- Eski ödeme fişleri, kasa / banka hareketleri **hiçbir düzeltmede** değişmez (stok / kasa / banka içerik özeti önce / sonra aynı — a4o-ekran H3E-UC3 kalıbı).

### 3C. Fiziksel stok iadesi (teslimin geri alınması)

**Bugün:** kesin hakedişe bağlı teslimin geri alınması reddedilir (M2437); stok değişmez.

**4. dilimde:**
- **Teslim geri alma (A3 yolu) ve mali düzeltme (3A) ayrı belgelerdir.** Fiziksel iade (mamul / ara ürün stoktan çıkar, malzeme ustaya geri
  döner vb.) A3'ün geri alma fişiyle yazılır; işçilik tutarı 3A'nın düzeltme belgesiyle. İkisi **birlikte istenirse tek işlemde**
  çalışır (A4-G3: "teslim geri alma + düzeltme belgesi tek işlemde"); ikisinden biri başarısız olursa hiçbiri yazılmaz.
- **İzinsiz kişi** (teslim geri alma yetkisi var, mali düzeltme yetkisi yok): geri alma bugünkü gibi reddedilir; ret yerine bir **iptal
  talebi** kaydı açılabilir (A4-5) — talep hiçbir şeyi değiştirmez, muhasebe onaylayıcısının listesine düşer. Talep kaydı: kaynak teslim,
  kaynak hakediş, gerekçe, talep eden; durum açık / karşılandı / reddedildi.
- **Yalnız stok, mali yok:** kesin hakedişe bağlı teslimi mali düzeltmesiz geri almak **olmaz** (kesin hakedişin sessizce boşa düşmesi
  demektir). Bu kural değişmez.
- **Yalnız mali, stok yok:** fiyat / miktar hatası düzeltmesi (teslim doğruydu, ücret yanlıştı) — stok değişmez, yalnız 3A.
- **Kısmi:** teslimin bir kısmı geri alınıyorsa eksi düzeltme miktarı geri alınan miktara eşit olmalı (sunucu denetimi); teslim bölünmez
  kuralı (233 §3.5) bu yolda "kayıt kısmen geri alınır, kesin pay aynı miktarda eksi düzeltilir" olarak açılır — **karar S-6** (kısmi
  teslim geri alma A3'te var mı / nasıl, kod turunda ölçülecek).
- Hurda / telafi / akıbet sonradan değişirse kesin hakediş yine aynı kalır (K-A4-7); fark gerekiyorsa 3A belgesiyle.

## 4. Kapsam dışı (4. dilimde YOK)

- Ödeme–hakediş kimlikli eşleştirmesi, otomatik mahsup, sonraki hakedişten otomatik kesinti.
- Kesin hakedişi "iptal" durumuna almak, İŞ fişini ya da cari satırını iptal işaretlemek.
- Geçmiş tarihli düzeltme, dönem kapanışını aşan düzeltme (dönem kapanışı ayrı konu).
- KDV / stopaj / bordro hesapları (dilim 3 kararı: KDV hesaplanmadı).
- Eski (canlı) İşçilik satırlarının taşınması, 51 ücret adayının taşınması / onaylanması.
- Canlı veri üzerinde herhangi bir düzeltme.

## 5. Ekran kapsamı (öneri; ayrıntı kod turundan önce 234 kalıbında kısa ek)

- Kesin hakediş önizlemesinde "Düzeltme belgesi hazırla" (yalnız `hakedis.duzelt`); kaynak satırlar miktar + **birim** + dondurulmuş ücretle;
  geri alınabilir kalan miktar satır başına.
- Düzeltme önizlemesi: kaynak (değişmeyecek) ve yeni belge yan yana; cari etkisi ("çalışan carisine <tutar> Borç yazılacak"), sonrası bakiye
  ve eksi bakiye uyarısı; "ödeme / kasa değişmez" metni; teslim geri alma birlikteyse stok etkisi ayrı kutuda.
- Onay: dilim 3 ile aynı (görülen içerik, sürüm, belirsiz sonuç, firma + kullanıcı sahipli kayıt, çevrimdışı kilit).
- A3 "Geri al" ekranı: kesin hakedişe bağlı teslimde engeli adıyla + bağlı hakediş kimliğiyle; izinli kişiye "düzeltmeyle birlikte geri al",
  izinsize "iptal talebi aç".

## 6. Kabul ölçütleri (öneri)

| # | Ölçüt |
|---|---|
| H4-1 | Eksi düzeltme onayı: kaynak hakediş, satırları, İŞ fişi, cari satırı **bayt bayt aynı** (önce / sonra içerik özeti); yeni tek fiş + tek ters cari satırı. |
| H4-2 | Σ eksi ≤ kaynak (satır ve başlık); aşan istek ret, hiçbir şey yazılmaz; iki oturumdan eşzamanlı iki düzeltme aynı satırı aşamaz (kilit). |
| H4-3 | Düzeltme cari satırının defteri kaynak hakedişinkiyle aynı; tarihi düzeltme onay günü; KDV hesaplanmadı; ödeme şekli / kasa hareketi yok. |
| H4-4 | Ödenmiş hakedişte eksi düzeltme: ödeme fişi ve kasa / banka özeti önce / sonra aynı; cari bakiye eksiye düşebilir ve ekran bunu açıkça yazar. |
| H4-5 | Kesin hakedişe bağlı teslim: izinli kişide teslim geri alma + düzeltme tek işlemde (stok, işçilik kaydı, düzeltme, cari birlikte); herhangi bir adım başarısızsa hiçbiri yazılmaz. |
| H4-6 | İzinsiz kişide geri alma yine ret; iptal talebi açılırsa hiçbir stok / mali kayıt değişmez. |
| H4-7 | Mali düzeltmesiz "yalnız stok" geri alma kesin hakedişte yine ret (M2437 korunur). |
| H4-8 | Düzeltme belgesi de kesinleşince değişmez; karşı düzeltme yeni belge. |
| H4-9 | Birim: düzeltme satırı kaynak satırın teslimde sabitlenen birimiyle; farklı birimler tek miktarda toplanmaz (dilim 3 ekran kuralı). |
| H4-10 | Yanıt kaybı, yenileme, sekme kapat / aç, firma / kullanıcı değişimi, çevrimdışı: dilim 3'teki ölçümlerin aynısı düzeltme onayında (tek fiş, tek cari satırı, içerik sızmaz). |
| H4-11 | Hakediş ve mali denetim görünümleri düzeltmeli durumda da 0 satır; yeni denetim: Σ(kaynak + düzeltmeler) = çalışan carisindeki hakediş kaynaklı satırların toplamı. |
| H4-12 | Geri al dosyası: 4. dilimi kaldırınca dilim 3 durumu birebir döner (düzeltme yokken). |

## 7. Sınama planı (kod turunda)

Sunucu: `a4d4-sinama` (yerel PG; den210_208 + M4-2 + M4-3 + M4-4): H4-1…H4-9, H4-11, H4-12; bozma sınamaları (tetikleyiciler atlanarak
denetim görünümü kuralı bulur). Ekran: `a4d4-ekran` (gerçek tarayıcı): H4-10 + önizleme metinleri + iptal talebi. Regresyon: a4o-sinama,
a4o-ekran, a4h-ekran, a4e1/a4e2, A3 geri alma sınamaları.

## 8. Kod turundan önce kullanıcı kararı gereken sorular

| # | Soru | Öneri |
|---|---|---|
| S-1 | Düzeltme hazırlama ayrı yetki (`hakedis.duzelt`) mi, yoksa `hakedis.hazirla` mı? | Ayrı yetki (kesin mali kayda dokunuyor). |
| S-2 | Artı düzeltmede birim ücret: kaynak hakedişin dondurulmuş ücreti mi, teslimde sabitlenen ücret mi? Yoksa artı düzeltme hiç olmasın, eksik pay yeni hakedişle mi girsin? | Artı düzeltme olmasın; eksik pay yeni hakedişle (tek yol, çift sayım yok). |
| S-3 | Düzeltmenin defteri: kaynak hakedişin defteri mi, düzeltme günündeki işçilik defteri ayarı mı? | Kaynak hakedişin defteri (aynı defterde ters kayıt). |
| S-4 | Ödeme–hakediş kimlikli eşleştirmesi (kapama) istenecek mi? | 4. dilimde yok; ayrı konu. Sunucu tarafında mevcut bir eşleştirme alanı olup olmadığı kod turunda ayrıca taranacak. |
| S-5 | Yalnız mali eksi düzeltmede (teslim geri alınmadan) serbest kalan pay yeniden hakedişe girebilsin mi? | Hayır, kendiliğinden değil; düzeltme gerekçesi "fiyat / miktar hatası" ise pay kapalı kalır, yeniden hakediş için ayrı karar. |
| S-6 | Kısmi teslim geri alma: A3'te kısmi geri alma yolu var mı; yoksa 4. dilim yalnız tam teslimi mi düzeltsin? | Kod turunda ölçülür; yoksa yalnız tam teslim. |
| S-7 | İptal talebi kaydı 4. dilimde mi, sonraki dilimde mi? | 4. dilimde, salt kayıt (değişiklik yapmaz). |

## 9. Bu belgenin durumu

Kapsam önerisidir; kod yok, kabul ölçütleri öneri. Dilim 4'ün koduna, ücret taşımaya, canlıya, `main`'e ve yayına geçilmedi.
