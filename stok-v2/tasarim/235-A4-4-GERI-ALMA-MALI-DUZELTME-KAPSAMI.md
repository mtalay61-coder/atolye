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

**Salt okur inceleme (12. tur; sunucu + istemci).** Kaynak: yerel, canlıya hizalı şablon veritabanı (`den210_208`; katalog: tablo
sütunları ve bütün işlev gövdeleri) + depodaki bütün `*.sql` dosyaları + istemci kodu. **Canlı katalog incelenmedi** (Claude canlıya
bağlanmaz); canlıda ayrıca bir yapı olup olmadığı yalnız kullanıcının çalıştıracağı salt okur katalog sorgusuyla doğrulanabilir.
- `car_hareket` sütunları: id, cari_id, tarih, zaman, yon, tutar, para_birimi, odeme_sekli, vade, defter, fis_no, siparis_no, uretim_id,
  urun_ad, renk, aciklama, ek, olusturan, olusturma, guncelleme, goc, iptal(+zaman/eden), fis_id. **Bir ödemeyi bir borca / hakedişe
  bağlayan sütun yok**; `vade` yalnız vade tarihidir.
- `stk_fis.bagli_fis`: yalnız `fis_kes` içinde AYNI işlemde kesilen satış/alış fişi ↔ peşin para fişi çifti (karşılıklı kimlik). Okuyan /
  yazan işlevler: fis_kes, fis_baslik_koru, fis_iptal, fis_iptal_rez, fis_iptal_toplu, uretim_sil. Sonradan yapılan bir ödemeyi eski bir
  borca bağlamaz.
- `hesap_hareketleri.muhasebe_bag_id`: aynı işlemin kasa/banka ayağı ile cari ayağını eşler (istemci `muhasebeBagId`). Hiçbir sunucu
  işlevi bu alana dokunmuyor.
- `cekler`, `fis_cek_iz`: çek izi (vade / durum); borç kapama değil.
- İşlev adı + gövde desen taraması (`mahsup|kapama|kapatma|eşleştir|bagli_fis|muhasebe_bag_id|virman`): bulunanlar yukarıdaki
  `bagli_fis` işlevleri ve reçete bağlamındaki üç "eşleştir" (hy_kart_kullanim_nedeni, rct_teslim_fis_denetle, rct_varyant_coz).
  Depodaki 204/205/210 "mahsup" dosyaları **stok rezervasyonu** mahsubudur, cari değil. Model 2 SQL'lerinde ödeme/kapama/mahsup tablosu yok.
- İstemci: ödeme fişi `ek: {odemeSekli, vade, belgeNo, resmi}` taşır; borç / hakediş kimliği yok.
- **Sonuç:** cari **bakiye esaslı**; ödeme ile hakediş arasında kimlikli bağ ne sunucuda ne istemcide var. Hakediş ≠ ödeme (A4-H6).

**4. dilimde:**
- **Düzeltme ödemeye dokunmaz.** Eksi düzeltme yalnız kendi cari ters satırını yazar. Ödeme fişi kendiliğinden **silinmez, iptal
  edilmez, kırpılmaz, başka hakedişe yeniden dağıtılmaz**.
- **Fazla ödeme / çalışandan alacak açık gösterilir.** Önizleme ve onay penceresi sunucudan şunu okur: düzeltme öncesi çalışan cari
  bakiyesi (aynı defter), düzeltme tutarı, düzeltme sonrası bakiye. Sonrası çalışan aleyhine dönüyorsa (çalışan borçlu) pencere bunu
  ayrı satırda yazar: **"Fazla ödeme — çalışandan alacak: <tutar>"** ve "ödeme / geri tahsil ayrıca yapılır". Bu bir ret nedeni değildir;
  onaylayıcı görerek onaylar (görülen içerikte bu satır da bulunur; sunucu tarafı değişirse dilim 3 kalıbıyla yeniden önizleme istenir).
  Kayıtlı düzeltme başlığına o anki bakiye anlık görüntüsü yazılır (sonradan ne gösterildiği kanıtlanabilsin). Bakiye kimliksiz
  olduğundan "bu hakediş ödenmişti" denmez; "cari bakiye" denir.
- **Mahsup ayrı işlemdir:** alacağın sonraki hakedişten düşülmesi ya da geri tahsili mevcut cari yollarıyla (ödeme / tahsilat / virman)
  ayrı yapılır. 4. dilim otomatik mahsup YAPMAZ (sonraki hakedişten kendiliğinden kesinti yok).
- **Kimlikli kapama** (ödeme ↔ hakediş eşleştirmesi) 4. dilimde yok (S-4).
- Eski ödeme fişleri, kasa / banka hareketleri **hiçbir düzeltmede** değişmez (önce / sonra içerik özeti aynı — a4o-ekran H3E-UC3 kalıbı).

### 3C. Teslim geri alma ≠ fiziksel malzeme iadesi ≠ mali düzeltme (üç ayrı belge)

**A3 sunucu davranışı (salt okur, `M3-uretim.sql`):**
- `stk2_uretim_geri_al` (satır 4730) bir **kullanıcı işlemini** bütün bağlı fişleriyle birlikte tersine çevirir: `stk2_hareket`
  (depo), `stk2_usta_hareket` (usta), `stk_tahsis` satırları iptal işaretlenir, bakiyeler ters yönde güncellenir, fiş dışı durum
  (adet, kapanış, hurda kaydı) geri gelir. Engel varsa (`stk2_uretim_geri_engel`, 4443) hiçbir şey yazılmaz.
- Teslimdeki malzeme tüketimi `stk2_usta_hareket` `tuketim`/`fire` satırlarıdır (usta bakiyesini azaltır). Geri alma bunları iptal
  edince malzeme **ustanın hesabına** (usta bakiyesi) geri yazılır — **depoya değil**. Yani teslim geri alma malzemenin depoya fiilen
  döndüğünü göstermez; yalnız "tüketilmiş sayılan malzeme yeniden ustada görünür" sonucunu doğurur.
- Gerçek depoya dönüş A3'te **ayrı belgedir**: usta satırı `iade` (`stk2_a3_usta_satirlari`, satır 3161): `geldi = true` işareti
  zorunlu ("iade yalnız fiilen gelen malzeme için yazılır", M2212), iade deposu zorunlu (M2036), hedef `ihtiyac` / `serbest`. Ayrıca
  Aktar ve Malzeme hesabını kapat (`stk2_malzeme_kapat`) yolları var.
- Geri alma **işlem bazındadır**: bir teslim işleminin bir kısmını geri alan yol yok (adet bölünmez). Kısmi teslim ayrı işlemlerle
  yapıldıysa yalnız ilgili işlem geri alınır.

**4. dilimde üç belge, açık kimlik bağlarıyla:**

| Belge | Ne yapar | Ne yapmaz | Mevcut mu |
|---|---|---|---|
| T — teslim geri alma (A3 işlem geri alma) | Üretim işlemini tersine çevirir: mamul stoktan çıkar, tüketim ustanın hesabına döner, adet geri gelir | Malzemeyi depoya almaz; mali kayda dokunmaz | Var (A3) |
| İ — malzeme iade belgesi (A3 usta `iade`) | Fiilen gelen malzemeyi depoya alır (`geldi` zorunlu) | Teslimi / hakedişi değiştirmez | Var (A3) |
| D — mali düzeltme belgesi (3A) | Kesin hakedişe karşı yeni ters İŞ-düzeltme fişi + cari satırı | Eski hakedişi, fişi, ödemeyi değiştirmez | **4. dilimde yeni** |

- **Bağlar:** D başlığı `kaynak_hakedis_id` (zorunlu) + teslim geri alınarak yapıldıysa `geri_alinan_islem_id` (T). D ile İ arasında
  **zorunlu bağ yok**: malzemenin dönüp dönmediği mali düzeltmenin koşulu değildir; dönüş ayrı izlenir. D ekranı yalnız bilgi olarak
  "bu işlemden ustada kalan malzeme: …; iade belgesi: yok / <no>" gösterir (salt okur; İ'yi kendiliğinden yazmaz).
- **T + D birlikte:** kesin hakedişe bağlı teslimin geri alınması D'siz olmaz (M2437 kuralı sürer). İkisi istenirse **tek işlemde**
  yazılır; biri başarısız olursa hiçbiri yazılmaz. İ bu işleme katılmaz (fiziksel dönüş ayrı anda, ayrı kişiyle olabilir).
- **Yalnız D:** fiyat / miktar hatası (teslim doğruydu) — stok değişmez.
- **İzinsiz kişi** (geri alma yetkisi var, düzeltme yetkisi yok): geri alma reddedilir; yerine **iptal talebi** kaydı açılabilir (S-7) —
  talep hiçbir şeyi değiştirmez; kaynak işlem, kaynak hakediş, gerekçe, talep eden; durum açık / karşılandı / reddedildi.
- **Kısmi:** A3 işlem bazında geri aldığı için D'nin miktarı geri alınan işlemin hakedişteki payına eşit olmalı (sunucu denetimi). İşlem
  içi kısmi geri alma 4. dilimde yok (S-6).
- Hurda / telafi / akıbet sonradan değişirse kesin hakediş yine aynı kalır (K-A4-7); fark gerekiyorsa D ile.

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
| S-4 | Ödeme–hakediş kimlikli eşleştirmesi (kapama) istenecek mi? | 4. dilimde yok. Sunucu + istemci tarandı (§3B): kimlikli bağ yok, bakiye esaslı. Ekran "ödendi" değil "cari bakiye" ve gerekirse "fazla ödeme — çalışandan alacak" yazar. Canlı katalog ayrıca salt okur sorguyla doğrulanabilir. |
| S-5 | Yalnız mali eksi düzeltmede (teslim geri alınmadan) serbest kalan pay yeniden hakedişe girebilsin mi? | Hayır, kendiliğinden değil; düzeltme gerekçesi "fiyat / miktar hatası" ise pay kapalı kalır, yeniden hakediş için ayrı karar. |
| S-6 | Kısmi teslim geri alma: A3'te kısmi geri alma yolu var mı; yoksa 4. dilim yalnız tam teslimi mi düzeltsin? | A3 geri alma işlem bazında (§3C); işlem içi kısmi yok. Öneri: D yalnız bütün işlem geri alınırken ya da yalnız-mali olarak; işlem içi kısmi yok. |
| S-7 | İptal talebi kaydı 4. dilimde mi, sonraki dilimde mi? | 4. dilimde, salt kayıt (değişiklik yapmaz). |

## 9. Bu belgenin durumu

Kapsam önerisidir; kod yok, kabul ölçütleri öneri. 2. sürüm (12. tur): §3B sunucu + istemci salt okur ödeme–mahsup incelemesi ve "fazla ödeme — çalışandan alacak" gösterimi; §3C üç ayrı belge (teslim geri alma / malzeme iadesi / mali düzeltme) ve A3 geri alma davranışı; §8 S-4, S-6 güncellendi. Canlı katalog doğrulaması için `235a-odeme-bag-katalog-salt-okur.sql` (kullanıcı çalıştırır). S-1…S-7 kullanıcı kararı bekliyor. Dilim 4'ün koduna, ücret taşımaya, canlıya, `main`'e ve yayına geçilmedi.
