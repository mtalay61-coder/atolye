# 142 — Siparişte değişen hammadde: tasarım, 4. sürüm (TASLAK, kesinleşmedi)

> **Yön değişti (3 Aralık, kullanıcı):** AP1 yalnız ambalaj çözümü olarak **uygulanmayacak.** Yeni yön: standart reçete + siparişe özel değişiklik + sabit üretim reçetesi — `145-SIPARIS-RECETESI-TASARIM.md`. Bu belgedeki kurallar (kart işaretleri, izinli renkler, çelişkide mevcut davranış, yazma koruması, kilit) orada genelleşmiş hâliyle korunur; ambalaj, 145 §4.4 örneğidir.

Tarih: 3 Aralık 2026.

**Durum: taslak.** Kesinleşmiş sayılmaz; aşağıdaki seçenekler kullanıcı onayı bekliyor. Kod, SQL paketi, reçete, canlı veri, mevcut kısıt ve tercihler, `main` ve yayın değişmedi.

Kaynak: 141 (10001 / 26160 D, KR083 (4)). Önceki sürümler: `4423521` (1.), `28ebcd7` (2.), `e49c4be` (3.).

**İlk uygulama paketi (AP1) daraltıldı — kapsam ve test planı: `144-AMBALAJ-ILK-PAKET-KAPSAM.md`** (kullanıcı, 3 Aralık).
- A5: kilitli atama + kalan işler kilitli; L2 ve tüketim sonrası renk değişikliği AP1 dışında; iş geri alma otomatik çözüm değil.
- A8: yazma koruması kapsamda; ürün / renk / beden / reçete / sipariş bağı değişince yeniden doğrulama; tercihle ilgisiz düzenleme geçer.
- D8: çelişkide mevcut tüketim korunur, otomatik dönüşüm yok.
- "Siparişin kendi reçetesi" tartışması 144 §6.
Bu belgedeki L2 (§6.2–6.3) ileride değerlendirilmek üzere durur.

4. sürümdeki değişiklikler (kullanıcı, 3 Aralık):

1. **Çelişki kuralı (§2):** kart "değişken", reçete satırı açıkça "sabit" ise mevcut davranış kendiliğinden değişmez. Çelişkili kayıtlar taramada listelenir (143 sürüm 2, "Ç" bölümü); geçiş kararı sonuçlara göre verilir.
2. **Sunucuda yazma koruması (§9.1):** yeni tercihi okuyamayan istemci, sipariş / emir düzenleyerek ya da başka bir yazma yoluyla yeni tercihle çelişen kayıt oluşturamaz. Alanın taşınması yeterli sayılmaz; koruma sunucuda, sınamaları §12'de.
3. **L2 sürdürüldü (§6.2):** kilit birimi, kalan miktarın tanımı ve R18 ile somut çakışma noktaları (alan, fonksiyon, kural).
4. **Canlı tarama sonucu (§11.1).**
5. Bu turda işi geri alma yapılmadı; L1 yalnız tasarımda bir seçenek.

3. sürümdeki değişiklikler (kullanıcı, 3 Aralık):

1. Karttaki değişkenlik, reçetenin izinli renkleri ve siparişteki tercih **üç ayrı kural**dır. 2. sürümdeki "kart tek kaynak, satır kısıtı kalkar" kesin karar değil.
2. Ortak seçici yalnız **toplu seçim kolaylığı**dır; her malzemenin kendi seçimi korunur.
3. Sipariş başlığındaki tercih **varsayılan**dır. Kalemde farklılaştırılabilir; her kalem kendi reçetesine göre doğrulanır.
4. Verilmiş / tüketilmiş işin tercihi kilitlenir. "Tek yol işi geri almak" kesinleşmez: tamamlanan işi koruyup kalan miktarı ayrı atamayla yürütme seçeneği değerlendirilir (§6).
5. Aç/kapa anahtarı güvenli dönüş garantisi değildir. Yeni kayıtların geri dönüşte nasıl korunacağı açıklanır (§10).
6. Salt okur etki taraması hazır: `143-sipariste-degisen-etki-salt-okur.sql` (§11).

## 0. Kararların durumu

| # | Konu | Durum |
|---|---|---|
| D1 | Kartta "Siparişte Değişen Hammadde" işareti; rengi siparişte seçilecek hammaddeyi belirler. Kutu, Pelur, Koli işaretlenir. | Kullanıcı kararı |
| D2 | Kartta ikinci işaret "Siparişte Çıkarılabilir". Çıkarma sipariş girişinde, tüm sipariş için. | Kullanıcı kararı |
| D3 | Açık eski sipariş / emirlerde tek renk kaydı geçersiz; renkler malzeme bazında yeniden girilir. Kendiliğinden atama yok. | Kullanıcı kararı |
| D4 | Etki taramayla sayılır. | Kullanıcı kararı; tarama hazır |
| D5 | Kararlar siparişte verilir. Verilmiş / tüketilmiş işin tercihi kilitli. | Kullanıcı kararı; kilitten sonraki yol açık (§6) |
| D6 | Ortak renkli malzemeler için toplu seçici; malzeme bazında ayrı seçim korunur. | Kullanıcı kararı (bu sürümde netleşti) |
| D7 | Sipariş başlığı varsayılan, kalemde farklılaştırma, kalem bazında doğrulama. | Kullanıcı kararı (bu sürümde netleşti) |
| D8 | Kart değişken + satır açıkça sabit → mevcut davranış (reçete rengi) kendiliğinden değişmez; tarama listeler, geçiş ayrı karar. | Kullanıcı kararı (4. sürüm) |
| D9 | Yeni tercihi okuyamayan istemci çelişen kayıt oluşturamaz; koruma sunucuda ve sınanır. | Kullanıcı kararı (4. sürüm) |
| A* | §13'teki açık sorular | Onay bekliyor |

## 1. Bugünkü durum (kısa)

**Tercih:** tek bir değer (`{renk}`, `{kutusuz}`, eski `{renk, urunId}`), üç yerde:

- `siparisler.ambalaj`
- `siparis_kalemleri.ambalaj`
- `uretim.ambalaj`

**Değişkenlik:** reçete satırındaki `ambalajDegisken` alanından gelir. Alan yoksa malzeme tipi "Ambalaj" olan satır değişken sayılır.

**İzinli renkler:** satırdaki `ambalajSecenekleri`. Liste boşsa hammaddenin bütün etkin renkleri izinlidir.

**İstemci:**

- `055`: `ambalajRengiUygula` tek rengi her değişken satıra uygular.
- `ambalajRenkSecenekleri`: sipariş seçicisine birleşim listesini verir. 10001'de "Tanca" seçeneği yalnız Koli'den geldi.
- Dokunma noktaları:
  - `325` sipariş
  - `078` planlama
  - `080` iş verme
  - `079` / `280` / `285` teslim, atölye, barkod
  - `310` kart kutu seçicisi
  - `230` MRP
  - `145` reçete gruplama
  - `084` hurda / telafi
  - `160` reçete editörü
  - `330` / `340` sipariş rozetleri

**Sunucu (R17, `78-r-uygula.sql`)** tercihi üç yerde okur:

- (a) KR083 ambalaj dalı (1)–(4);
- (b) beklenen hesabı, KR099;
- (c) KR098 "kutusuz" muafiyeti.

Yeni biçim için **sunucu eki şart** (§9).

## 2. Üç ayrı kural

Her kural ayrı bir soruyu yanıtlar, ayrı yerde durur, ayrı denetlenir ve kendi iletisiyle reddeder. Hiçbiri ötekinin yerine geçmez.

| Kural | Soru | Yeri | Kim değiştirir |
|---|---|---|---|
| **K — Kart** | Bu hammaddenin rengi siparişte mi seçilir? Siparişte çıkarılabilir mi? | `urunler.ek.siparisteDegisen`, `urunler.ek.sipariseCikarilabilir` (yeni sütun yok) | Stok kartı |
| **R — Reçete** | Bu üründe, bu satırda hangi renklere izin var? | Satırın `ambalajSecenekleri` listesi (bugünkü alan, korunur). Boş liste = kartın bütün etkin renkleri. | Ürün kartı › reçete |
| **S — Sipariş tercihi** | Bu sipariş / kalem için hangi renk seçildi, ya da hangi malzeme çıkarıldı? | §3 | Sipariş |

**Geçerlilik:** hammadde H, kalem k (ürün P) için seçilen renk c geçerlidir ancak ve ancak:

- **K:** H'nin kartı `siparisteDegisen`, ve c H'nin etkin bir renk + etkin varyantı;
- **R:** P'nin reçetesinde H'yi taşıyan ve k'nin rengine uyan **her** satırın izinli listesi c'yi içeriyor (liste boşsa geçer);
- **Ölçü (öneri, A3):** o satırların ölçüsünde c'nin etkin varyantı var.

**Değişkenlik K'den gelir; satırın açık "sabit" işareti korunur (D8).**

- Kart `siparisteDegisen` ve satırda `ambalajDegisken` **yok ya da true** → satır değişken (rengi siparişten).
- Kart `siparisteDegisen` ama satırda `ambalajDegisken: false` **açıkça yazılı** → **çelişki.** Satırın bugünkü davranışı (reçete rengi düşülür) **kendiliğinden değiştirilmez**:
  - istemci ve sunucu bu satırı sabit sayar;
  - siparişte bu satır için seçim sorulmaz;
  - sipariş ve reçete ekranında "çelişki: kart değişken, bu satır sabit" uyarısı görünür.
- Çelişkiyi yalnız kullanıcı çözer: satırın işaretini kaldırır (değişken olur) ya da kartın işaretini kaldırır. Toplu çözüm gerekirse ayrı, onaylı, satır kimlikli SQL; kararı 143 "Ç" listesine göre.
- Kart işaretsizken bugünkü kural (satır alanı / "Ambalaj" tipi) sürer. Yeni kural ancak kart işaretlenince devreye girer.
- **Canlı durum (§11.1):** 3 aday kartta açık sabit satır **0** (Kutu 75, Koli 25, Pelur 5 satırın hepsi `ambalajDegisken: true`). Kartlar işaretlendiği anda çelişki çıkmaz. Sürüm 2 tarama bunu ayrıca "Ç" satırlarıyla listeler.

Malzeme tipi "Ambalaj" değişkenliği artık belirlemez.

**Çıkarılabilirlik** yalnız K'nin ikinci işaretinden gelir. "Kutusuz", Kutu kartı çıkarılabilirse "Kutu çıkarıldı" demektir. Her çıkarma yalnız kendi malzemesini kaldırır; Pelur ve Koli'yi etkilemez.

**İşaretleri kullanıcı koyar.** Ada ya da tipe bakılarak işaret konmaz. Tarama aday kartları listeler.

## 3. Veri modeli (öneri)

Yeni seçim **ayrı alanda** tutulur. Bugünkü `ambalaj` sütunu yeni biçime çevrilmez (geri dönüş için, §10):

```json
ek.ambalajSecim = {
  "surum": 2,
  "secimler":     { "<hammaddeId>": { "renk": "New Dıamond", "renkId": "renk-…" } },
  "cikarilanlar": [ "<hammaddeId>" ],
  "eski":         { "ambalaj": <yazıldığı andaki eski değer> },
  "yazildi":      "<zaman>"
}
```

| Kayıt | İçerik |
|---|---|
| `siparisler.ek.ambalajSecim` | Sipariş **varsayılanları** (D7) + `cikarilanlar` (D2: yalnız burada). |
| `siparis_kalemleri.ek.ambalajSecim` | Yalnız **kalem farkları:** o kalemde varsayılandan farklı seçilen H'ler. |
| `uretim.ek.ambalajSecim` | Planlamanın hesapladığı **etkin** sonuç: emrin ürünündeki her değişken H, seçimli ya da çıkarılmış. Sunucu yalnız bunu okur. |
| `uretim_atamalari.ek.ambalajSecim` | Yalnız §6 seçenek L2 seçilirse: atamanın verildiği andaki etkin seçimin kopyası. |

**Etkin seçim** (kalem k, hammadde H):

- H sipariş `cikarilanlar`ındaysa → çıkarılmış;
- yoksa kalem farkı varsa o renk;
- yoksa sipariş varsayılanı;
- hiçbiri yoksa → **seçilmemiş**.

Sonra §2 geçerlilik denetimi yapılır. Anahtarlar hammadde ve renk kimliğidir; ad ile eşleştirme yok.

**Neden `ek` içinde:**

- Eski istemci okurken `ek` alanlarını kayda açıyor (`045-oku.jsx:101`) ve kaydederken bilinmeyen alanları geri `ek`'e yazıyor (`035-sema.jsx:27`, `semaDisiAlanlar`). Yani eski istemci bu alanı **silmeden taşır**. Uygulama aşamasında ayrıca sınanır (T-GD2).
- Yeni sütun gerekmez.
- **Taşınması yeterli değil (D9):** eski istemci alanı taşısa da `ambalaj` sütununa tek renk yazabilir, yeni kalem / emir açabilir, iş verirken başka renkle "verilen" yazabilir. Bunları sunucu reddeder (§9.1).

**Bugünkü `ambalaj` sütunu:** yeni seçim yazıldığında `ambalaj` **boşaltılır**, eski değer `ek.ambalajSecim.eski` içine kopyalanır (silinmez, panelde bilgi). Böylece eski istemci ya da R17 geçersiz sayılan eski rengi uygulayamaz: değişken adımda KR099 ile durur (§10).

## 4. Seçiciler (D6, D7)

### Sipariş başlığı (varsayılanlar)

- Her değişken H için **kendi seçicisi** vardır.
- Seçenekler: siparişteki, H'yi taşıyan kalemlerin herhangi birinde geçerli renkler. Her rengin yanında, geçerli olmadığı kalem sayısı yazar ("Tanca — 2 kalemde geçersiz").
- **Toplu seçim:** ortak rengi olan malzemeler için başlıkta bir kısayol çıkar: "Kutu + Pelur Kağıdı'na birlikte uygula: [New Dıamond ▾]". Listede yalnız bu malzemelerin ortak renkleri vardır.
  - Kısayol yalnız her malzemenin kendi seçicisini doldurur. Ayrı bir kayıt değildir.
  - Sonradan her malzeme kendi seçicisinden ayrı değiştirilebilir.
  - Gruplama yalnız öneridir: ortak renk kümesi boş olmayan malzemeler. Örneğin Kutu [ND, Tanca] + Pelur [ND, Tanca, Valmenti] → kısayol [ND, Tanca]; Koli [Kahve] kısayolsuz.
- "Siparişte çıkarılabilir" kartlı her H için "bu siparişte kullanılmayacak" onay kutusu. Yalnız başlıkta (D2).

### Kalem

- Kalemin "Ambalaj" hücresi o kalemin **etkin** seçimini gösterir: her H için renk ve kaynağı (varsayılan / kalemde değiştirildi / çıkarıldı).
- Kalemde değiştirmek: aynı H seçicisi, **yalnız o kalemin reçetesine göre geçerli** renklerle. Değiştirilen değer kalem farkı olarak yazılır. "Varsayılana dön" farkı siler.

### Doğrulama

Her kalem için etkin seçim, kendi reçetesine göre §2 kurallarıyla denetlenir. Geçersiz ya da seçilmemiş her H için kalemde **malzeme adıyla** ileti çıkar:

> "26160 D Siyah: Pelur Kağıdı — varsayılan Tanca bu üründe izinli değil (izinli: New Dıamond). Kalemde seçin ya da varsayılanı değiştirin."

Varsayılanın bir kalemde geçersiz olması o kalemi **durdurur**; başka renge kendiliğinden geçilmez.

## 5. Kararlar siparişte (D5)

- **Kayıt:** sipariş eksik ya da geçersiz seçimle kaydedilebilir (taslak, A2). Listede ve kartta "Ambalaj seçimi eksik / geçersiz: …" rozeti görünür.
- **Planlama / üretime açma (`078`):** etkin seçimde seçilmemiş ya da geçersiz H varsa emir açılmaz. İleti malzeme ve kalem adıyla verilir. Sunucu eşi: S9.
- **Siparişsiz emir** (stok üretimi, hurda / telafi): emir açılırken aynı panel ve aynı zorunluluk.
- **Kartın adım seçicisi (`310`)** ve adım bazlı kutu kapısı yeni kayıtlarda gerekmez. Yalnız eski kayıtların düzeltme paneli kalır (§7).
- **Kilitlenmemiş değişiklik:** sipariş varsayılanı ya da kalem farkı değişirse, kilitlenmemiş H'ler planlamanın aynı kuralıyla açık emre yansır.

## 6. Kilit ve kilitten sonra değişiklik (değerlendirme)

### Kilit (kullanıcı kararı)

Emirde H için:

- bir atamada **verilen** kaydı varsa, ya da
- H için **geçerli tüketim fişi satırı** varsa,

o miktarın H seçimi değişmez. Sipariş ve emir ekranında "kilitli: 120 çift Tanca ile verildi / tüketildi" görünür. Sunucu eşi: S8.

### Kilitten sonra seçimi değiştirmek isteyince

Üç seçenek. Hiçbiri kesin değil.

| | Seçenek | Nasıl | Artı | Eksi / risk |
|---|---|---|---|---|
| L1 | İşi geri almak (bugünkü yol) | Atamanın teslimi / verilmesi geri alınır, fişler iptal olur, kilit kalkar, yeni seçimle yeniden verilir. | Model değişmez; bugün sınanmış yol. | Tamamlanmış iş bozulur; işçilik / tahakkuk geri alınıp yeniden yazılır; fiziksel olarak kullanılmış ambalaj geri gelmez. |
| **L2** | **Kalan miktar ayrı atamayla** | Seçim **atama düzeyinde** de tutulur (`uretim_atamalari.ek.ambalajSecim`, verildiği andaki kopya). Verilmiş / teslim edilmiş atamalar eski seçimle kalır. Emrin etkin seçimi değişince yalnız **henüz verilmemiş** miktar yeni seçimle verilir. Sunucu teslimde emrin değil **atamanın** seçimini okur. | Tamamlanan iş korunur; fiş, işçilik, tahakkuk dokunulmaz; geçmiş renk kayıtta açık. | Bir emirde iki renk olur: MRP, rozet, gün sonu "emir rengi" yerine "miktar × renk" göstermeli. Atama beden dağılımıyla iç içe: **R18 (bedenlere dağıtım) aynı veriye dokunur**, sıra ve ortak sınama gerekir. Verilmiş ama teslim edilmemiş açık atama için ayrıca karar gerekir: L1 ya da olduğu gibi bırakmak. |
| L3 | Emri bölmek | Kalan miktar yeni bir emre (yeni takip kodu) yeni seçimle taşınır; eski emir tamamlanan miktarla kapanır. | Emir başına tek seçim kalır; sunucu modeli basit. | Ara adımlardaki ilerleme durumunun kopyalanması, takip kodu, sipariş bağı ve rezervasyon bölünmesi karmaşık. Bugün böyle bir işlem yok; hurda / telafi tek örnek ve farklı amaçlı. |

### 6.2 L2 ayrıntısı (sürdürülen tasarım)

**Kilit birimi atamadır, miktar değil.** Bugünkü teslim akışı bunu belirliyor:

- İş verilirken elle verilen hammadde **atamanın tamamı** için verilir (`uretim_atamalari.ek.verilenHammaddeler`, anahtar `hammadde|renk|boy`).
- İlk (kısmi) teslimde elle verilen toplamın **tamamı** düşülür (`78-r-uret.py` 708–713: "toplamın tamamı işin ilk tesliminde, tek satırda").
- Kalan bedenler için açılan **kalan iş** (`079` 493–518, `ek.kismiKalanKaynak` = kaynak atama) `verilenHammaddeler: null` ve düşülen anahtarları `dusulenHammaddeler` listesiyle taşır. Kalan teslimde o anahtar yeniden düşülmez.

**Sonuç:** malzeme fiziksel olarak ustaya verildiyse, o atamanın ve ondan doğan kalan işlerin zinciri için H seçimi kilitlidir. Kalan işte rengi değiştirmek:

- eski renk anahtarı `dusulen`de olduğu için yeni renk anahtarını "düşülmemiş" gösterir;
- reçeteden **ikinci kez** tüketim bekler;
- yani aynı işi iki kez ambalajlamış gibi stok düşer.

Bu yüzden L2 kalan işi değil, **hiç atanmamış miktarı** hedefler.

**Kurallar:**

| | Kural |
|---|---|
| L2-1 | Kilit: H için verilen kaydı ya da geçerli tüketim fişi olan atama + o atamanın `kismiKalanKaynak` zinciri. Kilitli atamaların seçimi `uretim_atamalari.ek.ambalajSecim`'de (verildiği andaki kopya) sabit kalır. |
| L2-2 | Kalan miktar: adımın emir miktarı − bu adımda **verilmiş** (teslim edilmiş ya da açık) atamaların beden miktarları; beden bazında. Bugünkü "kalan atanmamış" hesabı (`adimBedenDurumu`) ile aynı. |
| L2-3 | Emrin etkin seçimi değişince **yalnız kalan miktar** yeni seçimle verilir. İş verme yeni atamaya seçimin kopyasını yazar. |
| L2-4 | Teslimde sunucu `etkin` rengi atamanın kopyasından okur; kopya yoksa (eski atama) emirden. |
| L2-5 | Aynı adımda farklı seçimli atamalar birlikte olabilir. Fiş tek atamanın teslimidir (bugün de "aynı istekte birden çok iş" KR093), karışma yok. |
| L2-6 | Verilmiş ama teslim edilmemiş açık atama: seçimi kilitli. Değiştirmek için ya o atama teslim edilir, ya da (ayrı, açık işlemle) iş verme geri alınır. Kendiliğinden geri alma yok (A5). |
| L2-7 | Ekranlar (MRP, rozet, gün sonu, sipariş özeti) emir başına tek renk yerine "miktar × renk" gösterir; kaynak atama kopyaları + kalan miktar için emir seçimi. |

### 6.3 R18 ile somut çakışma

R18'in kapsamı (137 §9): elle verilen toplamın tek satıra değil **bedenlere dağıtılması**; sunucuda KR093 "tek satır" kuralının değişmesi; elle verilen fazlalık tahminle bölünmez.

| Alan / kural | Yer | L2 ne yapar | R18 ne yapar | Çakışma |
|---|---|---|---|---|
| `etkin` renk hesabı | `rct_teslim_fis_denetle`, `78-r-uret.py` 702–706 (`etkin := … tercih …`) | Kaynağı emirden atamaya taşır (L2-4); S2 okuyucusu | Dokunmaz | **Kod yeri ortak** (aynı döngü), kural ortak değil |
| Verilen anahtarı `hammadde\|renk\|boy` | `verilenHammaddeler` (istemci 080 / 079; sunucu 706, `gruplar`) | Anahtarın rengi atamanın seçimine eşit olmalı (KR102) | Değeri bedenlere dağıtır; anahtar ya da değer biçimi değişebilir | **Veri biçimi ortak.** R18 biçimi değiştirirse KR102 karşılaştırması onu izlemeli |
| "Toplam ilk teslimde, tek satırda" | sunucu 708–713, 826–830 (KR093) | Kilidin dayanağı (6.2): malzeme verildiyse zincir kilitli | Kuralı değiştirir: toplam bedenlere dağıtılır | **Kural ortak.** L2-1 bu kurala değil atama zincirine bağlanırsa R18 bunu değiştirse de kilit aynı kalır |
| `dusulenHammaddeler` / `hammaddeDusuldu` | `079` 503–506, sunucu 645–646, 806 | Kalan işte renk değişmez (L2-1); yeni renk anahtarı yalnız yeni atamada | Beden bazında "düşülen" tutabilir | **Veri ortak.** Biçim değişirse kalan iş denetimi ortak sınanır |
| Atama beden miktarları | `uretim_atamalari.beden_miktarlari`, sunucu 630–638 | Kalan miktar hesabında **okur** (L2-2) | Dağıtımda okur | Yalnız okuma; çakışma yok |
| KR093 ileti dalı | sunucu 806: `dusulen ? (hid\|x.renk\|boy)` | — | — | Bugünkü bulgu: anahtar reçete rengiyle kuruluyor, beklenen `etkin` ile. Değişken satırda yalnız **ileti seçimi** yanlış dala düşer; ret yine olur. İkisinden önce kurulan düzeltir |
| Sipariş / kalem tercihi, kart işaretleri, KR100 / 101 / 103, seçiciler | 142 §2–§5, §9 | L2 dışı | Dokunmaz | Yok |

**Sonuç:** gerçek çakışma iki şeyde. (1) Verilen anahtarının veri biçimi ve "tek satır" kuralı: R18 değiştirir, L2 kilidi buna dayanabilirdi. (2) Aynı sunucu fonksiyonunun aynı döngüsü.

**Öneri:**

- L2-1'i atama zincirine bağlamak (kural çakışmasını kaldırır).
- KR102'yi verilen anahtarının **yalnız renk** bölümüyle karşılaştırmak; değer biçimine bakmamak.
- Kalan çakışma kod yeridir: paketler sırayla kurulur, ikincisi birincinin üzerine, sınamalar birlikte (T-R18).
- **Sıra önerisi:** önce R18 (daha dar, beden dağıtımı; verilen biçimi netleşir), sonra L2. Paket A'nın L2'siz kısmı (S1–S10) R18'den bağımsız kurulabilir; yalnız aynı fonksiyon sırayla güncellenir.

**Öneri: L2'yi değerlendirmeye almak; uygulamadan önce:**

- (i) R18 ile hangisinin önce kurulacağı;
- (ii) açık (verilmiş, teslim edilmemiş) atamanın davranışı (A5);
- (iii) emir bazlı raporların çoklu renge göre listesi.

L2 gelene kadar geçerli yol L1'dir. L1 kalıcı kural olarak yazılmaz.

**L2'de değişmez kurallar:**

- verilen / tüketilen miktarın seçimi değişmez;
- yeni seçim yalnız verilmemiş miktara uygulanır;
- miktarlar adet ve beden bazında denetlenir: verilmiş + kalan = adım miktarı;
- verilen ↔ seçim uyuşmazlığı teslimde açık ret (KR102).

## 7. Eski kayıtlar (D3)

**Eski biçim:** `ambalaj` sütununda `{renk}`, `{renk, urunId}` ya da `{kutusuz}`, ve `ek.ambalajSecim` yok. Böyle bir kayıtta **hiçbir H için seçim sayılmaz.** Açık her eski sipariş / emirde değişken H'lerin rengi yeniden girilir.

- Otomatik atama, dönüşüm ve silme yok. Panelde "eski kayıt: Tanca (tek renk) — Kutu, Pelur, Koli için yeniden seçin" yazar.
- `{kutusuz}` eski kaydı da yeniden girilir (A6).
- **Kilitli H** (eski emirde zaten verilmiş / tüketilmiş): panelde verilen kaydındaki ya da fişteki **gerçek** renk kilitli olarak gösterilir. Bu tahmin değil, kayıttaki olgu. Aynı emirde iki renk tüketilmişse "karışık tüketim — inceleme gerekli" yazar ve değer yazılmaz.
- Panel tamamlanana kadar o emrin ilgili adımında iş verme ve teslim durur. İleti malzeme adıyla; sunucuda KR099 (genişlemiş ileti). Tamamlanmış adımlar etkilenmez.
- **10001'de beklenen:** SAT-1010'da "Ambalaj seçimi eksik — eski kayıt: Tanca (tek renk)". Kullanıcı Kutu, Pelur ve Koli için seçer; planlama emre yazar; Temizleme yeniden verildiğinde verilen bu renklerle yazılır.

## 8. Diğer akışlar

| Yer | Yeni davranış |
|---|---|
| MRP (`230`) | Etkin seçimle. Seçilmemiş → "renk belirsiz". Çıkarılmış → ihtiyaç yok. L2'de miktar × renk. |
| Reçete gruplama (`145`) | Etkin seçim rengiyle. |
| Hurda / telafi (`084`) | Kaynak emrin `ek.ambalajSecim`'i kopyalanır; yeni emirde kilitsiz. |
| Teklif (`326`) | Siparişe dönüşürken varsayılanlar taşınır; doğrulama siparişte yeniden. |
| Rozet (`330` / `340`) | "Kutu ND · Pelur ND · Koli Tanca · çıkarılan: —", ya da "eksik / geçersiz". |
| Atölye / barkod (`280` / `285`) | `079` merkezi kapı ile aynı denetim. |

## 9. Sunucu eki — "Paket A", R18'den ayrı kapsam

**Kapsam:** yalnız K / R / S kuralları ve kilit. Bedenlere dağıtım (R18) girmez.

- Sürüm numarası (`rct_surum`) hangisi önce kurulursa sıradakini alır.
- İkisi aynı teslim fonksiyonunu düzenler: paralel kurulmaz, ikincisi birincinin üzerine kurulur, sınamaları birlikte koşulur.
- L2 seçilirse ikisi atama verisinde de buluşur; sıra kararı ondan önce verilir.

| # | Değişiklik | Kod |
|---|---|---|
| S1 | **K:** satır değişken ⇔ hammadde kartı `siparisteDegisen` (+ A1 sonucu). (a), (b) ve (c)'nin üçünde. | — |
| S2 | Tek okuyucu `rct_ambalaj_secim(kayıt, hammadde)` → `renk` / `cikarildi` / `secilmemis`. Yalnız `ek.ambalajSecim.surum = 2` okunur; eski `ambalaj` sütunu → `secilmemis`. L2'de önce atama, yoksa emir. | — |
| S3 | KR083 ambalaj dalı, **üç ayrı denetim ve üç ayrı ileti:** (K) kart değişken mi + renk etkin mi; (R) satır izinli listesi; (S) gönderilen renk etkin seçim mi. (Ölçü, A3.) | KR083 (iletiler ayrışır) |
| S4 | Beklenen: değişken H bu adımda adetli ve `secilmemis` → ret, malzeme adıyla. `cikarildi` → beklenmez; gelirse KR093. | KR099 (ileti genişler) |
| S5 | `cikarildi` yalnız kartı `sipariseCikarilabilir` olan H için. | KR100 (yeni) |
| S6 | KR098 emir düzeyi "kutusuz" muafiyeti → hammadde başına `cikarildi` muafiyeti. | KR098 (davranış) |
| S7 | Verilen anahtarı ↔ etkin seçim uyuşmazlığı (renk farklı ya da H çıkarılmış) → ret. | KR102 (yeni) |
| S8 | **Kilit:** emrin (L2'de atamanın) H seçimi, H için verilen ya da geçerli tüketim varken değiştirilemez (tetikleyici). Biçim denetimi de burada. | KR101 (yeni) |
| S9 | (İsteğe bağlı) Emir açılırken seçilmemiş ya da geçersiz H → ret. | KR103 (yeni) |

| S10 | **Yazma koruması (D9, §9.1):** yeni tercihli kayıtlarda tercihle çelişen her yazma reddedilir; seçim yalnız seçim işleviyle değişir. | KR104 (yeni) |
| S11 | **Çelişki satırı (D8):** kart değişken + satır açık sabit → S1 / S3 / S4'te satır sabit sayılır (bugünkü davranış). | — |

KR100–KR104 depoda kullanılmıyor; son kullanılan KR099.

### 9.1 Yazma koruması (S10) — eski istemciye karşı sunucu kuralı

**Amaç:** yeni tercihi okuyamayan istemci (geri dönüş istemcisi, güncellenmemiş açık sekme, bekleyen kayıt defterinden geç gelen yazma, doğrudan REST çağrısı) yeni tercihle **çelişen** kayıt oluşturamaz. İstemci sürümüne güvenilmez; kural her yazana aynı uygulanır.

**Yeni tercihli kayıt:** sipariş, kalem ya da emirde `ek.ambalajSecim.surum = 2` var, ya da bağlı siparişinde var.

**Tek yazma yolu:** seçim yalnız `rct_ambalaj_secim_yaz(tür, kimlik, yeni değer, beklenen sürüm)` işleviyle değişir (security definer). İşlev:

- geçerliliği (§2) kalem bazında denetler;
- kilidi (S8) denetler;
- `ambalaj` sütununu boşaltıp eskisini `eski`'ye kopyalar;
- işlem içinde `rct.ambalaj_yaz` bayrağını açar.

Tetikleyiciler (BEFORE INSERT / UPDATE) aşağıdakileri **reddeder** (KR104, ileti malzeme ve kayıt adıyla). "Bayraksız" = seçim işlevi dışından gelen yazma.

| Tablo | Reddedilen yazma | Neden |
|---|---|---|
| `siparisler`, `siparis_kalemleri`, `uretim` | `ek.ambalajSecim` bayraksız değişiyor ya da siliniyor | Eski istemci alanı düşürürse ya da bayat kopyayı geri yazarsa yeni seçim kaybolmasın. Alan aynı değerle geri yazılırsa (bugünkü taşıma) **geçer**. |
| aynı | Yeni tercihli kayıtta `ambalaj` sütunu boş değil | Eski seçicinin tek renk yazması (10001 kalıbı) yeni seçimle çelişir. |
| `siparis_kalemleri` | Yeni tercihli siparişe kalem ekleme ya da kalemin ürününü / rengini değiştirme; etkin seçim o kalemin reçetesinde geçersiz ya da seçilmemiş | Eski istemci reçeteye uymayan kalem açamaz. Geçerliyse (varsayılan uyuyorsa) **geçer**: çelişki yok. |
| `uretim` | Yeni tercihli siparişe bağlı emir ekleme, `ek.ambalajSecim` yok ya da sipariş etkin seçimiyle aynı değil | Eski istemcinin planlaması seçimi bilmeden emir açamaz. |
| `uretim` | Emrin ürünü / rengi değişiyor, seçim yeni üründe geçersiz | Seçim kendiliğinden başka anlama kaymaz. |
| `uretim_atamalari` | `ek.verilenHammaddeler`'de değişken H anahtarının rengi atamanın / emrin etkin seçiminden farklı, ya da H çıkarılmış | Eski istemci H'yi reçete rengiyle ya da eski tek renkle "verilen" yazamaz. Teslimdeki KR102'nin yazma anındaki eşi. |
| `uretim_atamalari` | Kilitli atamanın `ek.ambalajSecim`'i değişiyor | Kilit (S8). |

**Kapsam dışı:**

- Yalnız tercihle **ilgisiz** alanları değiştiren yazmalar (not, termin, miktar, durum) etkilenmez.
- Eski biçimli kayıtlar (yeni tercihi olmayan) bugünkü gibi yazılır; koruma yalnız yeni tercihli kayıtlarda devrededir. Eski kayıt yeni tercihe ancak seçim işleviyle geçer.

**Bekleyen kayıt defteri (Jut, v1.556):** reddedilen yazma defterde açık iletiyle kalır, fark belleği geri alınır (bugünkü davranış). Koruma gevşetilmez.

**Geri dönüşte:** tetikleyiciler **kurulu kalır** (geçiş anahtarından bağımsız; §10). Böylece geri dönüş döneminde de çelişen kayıt oluşmaz. Geri dönüşte yeni tercihli bir kaydı eski biçime döndürmek gerekirse bu, ayrı, onaylı bir işlevle (`rct_ambalaj_secim_birak`) kayıt kayıt yapılır: yeni seçim `eski` kopyasıyla birlikte saklanır, sonra kaldırılır.

## 10. Kurulum, geçiş anahtarı ve geri dönüş

**Kurulum sırası:**

1. Salt okur tarama (§11). Sonucu kullanıcı değerlendirir.
2. Kullanıcı kartları işaretler. Eski istemci ve R17 bu alanları okumaz; zararsız. Yöntem A4.
3. Sunucu Paket A + istemci 1.744.116+.
4. Eski açık siparişlerde seçimler panelden girilir.

### Geçiş anahtarı neyi yapar, neyi yapmaz

`rct_ayar('ambalaj_v2')`:

- **kapalı:** R17 davranışı;
- **açık:** yeni kurallar.

Bu yalnız **sunucunun hangi kuralı uygulayacağını** seçer. Veriyi korumaz, yeni kayıtları eski biçime çevirmez, eski istemcinin ne yazacağını belirlemez. **Tek başına güvenli dönüş garantisi değildir.**

### Geri dönüşte yeni kayıtlar nasıl korunur

| Risk | Önlem |
|---|---|
| Yeni seçimin silinmesi ya da üzerine yazılması | Yeni seçim `ek.ambalajSecim`'de; `ambalaj` sütunu yeni biçime çevrilmez. Eski istemci bilinmeyen `ek` alanını geri yazarak taşır (§3). **Sınanacak (T-GD2):** sipariş, kalem ve emir kaydı, planlama, iş verme, teslim, geri alma — eski istemcide her kayıttan sonra alan aynı mı. Bir yol alanı düşürüyorsa o yol düzeltilmeden kurulum yok. |
| Geçersiz eski rengin geri dönüşte uygulanması | Yeni seçim yazılırken `ambalaj` sütunu boşaltılır, eski değer `ek.ambalajSecim.eski`'ye kopyalanır. Geri dönüşte R17 ve eski istemci o kayıtta tercih görmez: değişken adımda **KR099 ile durur**, yanlış renkle tüketim yazmaz. Kullanıcı eski istemcide yeniden tek renk seçerse bugünkü davranış ve bugünkü denetimler geçerli olur. |
| Paket A geri alınırken veri kaybı | Geri dönüş SQL'i yalnız fonksiyonları R17'ye döndürür. Hiçbir sütunu, `ek` alanını ya da kaydı silmez. Önce bir **salt okur döküm sorgusu** (paket içinde) bütün `ek.ambalajSecim` kayıtlarını listeler; kullanıcı sonucu saklar. |
| Geri dönüş sırasında eski istemcinin yaptığı değişiklik | Eski istemci `ambalaj` sütununa tek renk yazarsa, yeniden ileri geçişte yeni istemci bu kayıtta `ambalaj` dolu **ve** `ek.ambalajSecim` var görür. Hangisinin geçerli olduğuna **kendisi karar vermez**: "geri dönüş döneminde değişmiş — yeniden onaylayın" der. Hiçbir değer kendiliğinden birleştirilmez. |
| Geri dönüş döneminde yapılan tüketim | Fişler ve verilen kayıtları gerçek rengi taşır. İleri geçişte kilit bunlardan hesaplanır (§6); seçimle uyuşmazsa panel ve KR102 açıkça gösterir. |
| Eski istemcinin çelişen yazması | Yazma koruması (S10, §9.1) geri dönüşte de kurulu kalır; geçiş anahtarı onu kapatmaz. Eski istemci yeni tercihli kayıtta `ambalaj` yazamaz, çelişen kalem / emir / verilen oluşturamaz. |
| Geri dönüş istemcisi | Sürüm numarası adaydan büyük olur (kural). `ek.ambalajSecim`'i **salt okur** gösteren küçük bir okuyucu içermesi önerilir: kullanıcı yeni seçimleri görür ama eski istemci onlara göre tüketim yapmaz. Sınamalar T-GD1…GD4. |

## 11. Salt okur etki taraması (hazır)

**Dosya:** `stok-v2/guvenlik/143-sipariste-degisen-etki-salt-okur.sql`

- Hiçbir şey yazmaz; `$` yok.
- Tek tablo: `sira | bolum | anahtar | ayrinti`.
- Bugünkü kurallarla (R17 + 1.744.114) ölçer.

| Bölüm | Ne sayar |
|---|---|
| 0 Ö | Özet sayılar |
| 1 K | Kart adayları: bugün değişken sayılan ya da "Ambalaj" tipli hammaddeler. Değişken / açık sabit / işaretsiz satır sayıları, KARIŞIK kullanım, etkin renkler, kartta yeni işaretlerin şimdiden olup olmadığı. |
| 2 R | İzinli listeli satırlar; "Ambalaj" tipli açık sabit satırlar; değişken satırda yazılı reçete rengi (bugün tercih yoksa düşülen). |
| 3 P | Açık sipariş, kalem ve emirlerde tercih biçimi: yok / tek renk / renk + urunId / kutusuz / yeni biçim / başka. |
| 4 E | Açık emir × değişken satır: bugünkü tercihle R17'de sonuç (geçer / KR083 (3) / KR083 (4) / KR099); verilmiş / tüketilmiş (kilit adayı) ve renkleri; karışık tüketim. |
| 5 V | Açık atamada verilen ↔ tercih uyuşmazlığı. |
| 6 G | Açık siparişte her değişken hammadde için kalemlerin ortak renkleri; boş olanlar; ölçü süzgeciyle boşalanlar (A3 için bilgi). |

**Yerel sınama:** b12_kr083 + `test/inceleme/143-fikstur.sql`, sonuç `test/inceleme/sonuc-143-etki-taramasi-yerel.txt`.

- **Beklenenler tuttu:**
  - KOLİ [Kahve] ∩ [Tanca] → "ortak YOK";
  - KUTU → New Diamond;
  - 141'deki CN / P1 / P2 emirleri KR083 (4) olarak listelendi;
  - Koli için "tercih Tanca ≠ verilen Kahve" uyuşmazlığı listelendi.
- **Salt okur:** salt okur bayrağı olmadan koşulduğunda da veri önce / sonra aynı (`pg_dump` özeti, rastgele `\restrict` satırı hariç).
- **LF = CRLF.**

**Sürüm 2 (bu tur):**

- "Ç" çelişki listesi eklendi: kart işaretliyse ÇELİŞKİ, değilse ADAY.
- 4. bölüme satır kimliği ve mamul bedeni eklendi.
- Aynı veride sürüm 1 bölümleri değişmedi.
- Yerelde ÇELİŞKİ 1, ADAY 1 beklendi ve çıktı.
- Veri önce / sonra aynı; LF = CRLF.

### 11.1 Canlı sonuç (sürüm 1, kullanıcı 3 Aralık 13:49 UTC'de koştu — tek ölçüm, o anın durumu)

| Bölüm | Canlıda |
|---|---|
| Kart adayları | 3: Kutu (4 ürün, 75 değişken satır, 15'i izinli listeli), Koli (2 ürün, 25 satır, listesiz), Pelur Kağıdı (2 ürün, 5 satır, 3'ü listeli). Hepsi "Ambalaj" tipli. **Açık sabit satır 0, işaretsiz satır 0.** Kartlarda yeni işaret yok. |
| Etkin renkler | Kutu ve Koli [New Dıamond, Tanca]; Pelur [New Dıamond, Tanca, Valmenti] |
| İzinli listeler | 18 satır, hepsi 26160 D'de ve hepsi ["New Dıamond"]: Kutu 15, Pelur 3. Koli'de liste yok. |
| Değişken satırda reçete rengi | 80 satır, hepsi New Dıamond (tercih yoksa bugün düşülen renk) |
| Tercih biçimleri | Emir: 10001 tek renk "Tanca", 1 emir tercihsiz. Kalem: SAT-1010'un 5 kalemi tek renk "Tanca", 155 kalem tercihsiz. Sipariş düzeyi: 5 açık siparişin hiçbirinde tercih yok. renk + urunId, kutusuz ve yeni biçim yok. |
| Açık emirler | 2 emirde değişken adım bitmemiş. **10001:** Koli geçer (Tanca), Kutu ve Pelur KR083 (4). **10002:** tercih yok, değişken satırların hepsi KR099 (istemcide kutu kapısı). |
| Kilit adayı | 0: verilmiş ya da tüketilmiş değişken hammadde yok (10001'in atamasını geri aldığınızla uyumlu). Karışık tüketim 0. |
| Verilen ↔ tercih | 0 |
| Ortak renk | 10 sipariş × hammadde, **boş kesişim 0**. SAT-1006 / 1010 / 1011: Kutu ve Pelur yalnız New Dıamond, Koli New Dıamond + Tanca. SAT-1005: Kutu New Dıamond + Tanca. Ölçü süzgeci hiçbir listeyi daraltmadı. |

**Okuma:**

- Satır tekrarları gerçek tekrar değil: aynı emir × hammadde, birden çok reçete satırıyla geçiyor (örneğin 10001'de Kutu 5 satır). Sürüm 2 satır kimliğini ve bedeni gösterir.
- **D8 (çelişki):** şu an çelişki yok. Kartlar işaretlenince davranış değişikliği yalnız işaretsiz "Ambalaj" kartlarda olur; canlıda üç kartın üçü de işaretlenecek.
- **Yeni sisteme geçişte yeniden girilecek eski kayıt:** yalnız 10001 + SAT-1010 (D3).
- **10002** zaten seçim bekliyor; yeni sistemde de seçim gerekecek, ek bir kırılma yok.
- **İzinli listeler (R):** 26160 D'de Kutu ve Pelur için Tanca'yı dışlıyor. Bu yüzden 26160 D siparişlerinde (SAT-1006 / 1010 / 1011) Kutu + Pelur toplu seçicisi yalnız New Dıamond önerecek; Koli ayrı seçilecek.
- **Kanıt düzeyi:** bu bir ölçüm; kurulumdan hemen önce tarama yeniden koşulur.

## 12. Sınamalar (uygulama aşamasında, önce / sonra)

| Kod | Senaryo | Beklenen |
|---|---|---|
| T-C1 | 10001 kurgusu, eski `{renk: Tanca}` | Değişken adımda durur, malzeme adıyla. Seçim (Kutu ND, Pelur ND, Koli Tanca) → tek fiş, doğru renkler. |
| T-K1 / R1 / S1 | Üç kural ayrı | Her ihlal kendi iletisiyle: kart değişken değil / renk etkin değil; izinli listede değil; seçilen renk değil. |
| T-D1 | Varsayılan + kalem farkı | Varsayılan bir kalemde geçersiz → yalnız o kalem durur, ileti malzeme ve kalem adıyla. Kalem farkı yalnız o kalemin emrine. "Varsayılana dön". |
| T-T1 | Toplu seçici | Yalnız ortak renkler. Uygulama sonrası her malzeme ayrı değiştirilebilir; kayıtta malzeme başına seçim. |
| T-X1 | Çıkarma | Yalnız işaretli kartta. Kutu çıkarılınca Pelur / Koli tüketilir. Elle yükle işaretsiz kart çıkarma → KR100. |
| T-L1 | Kilit | Verilen / tüketim sonrası değişmez (istemci + KR101). L1 geri almadan sonra açılır. |
| T-L2 | (L2 seçilirse) Kalan miktar | Teslim edilmiş atama eski renkte kalır (fiş, işçilik, tahakkuk aynı). Kalan miktar yeni renkle; adet / beden toplamı tutar. R18 ile birlikte. |
| T-E1…E4 | Eski biçimler | Hepsi seçilmemiş; eski değer korunur ve görünür; kilitli H fişten; karışık → inceleme; hiçbir kayıt kendiliğinden değişmez. |
| T-V1 | Verilen ↔ seçim | KR102, açık ileti. |
| T-GD1 | Geri dönüş: anahtar kapalı | R17 sonuçları aynen (141 testleri). |
| T-GD2 | Geri dönüş: eski istemci | Her kayıt yolunda `ek.ambalajSecim` korunur. |
| T-GD3 | Geri dönüş: boşaltılmış `ambalaj` | Eski istemci + R17 değişken adımda durur, tüketim yazmaz. |
| T-GD4 | Yeniden ileri geçiş | Dönemde değişen kayıt "yeniden onaylayın" der, birleştirmez. |
| T-Ç1 | Çelişki (D8) | Kart işaretli + satır açık sabit → istemci ve sunucu satırı sabit sayar (reçete rengi), seçim sorulmaz, uyarı görünür. Önce / sonra aynı tüketim. |
| T-YK1 | Yazma koruması, eski istemci 1.744.114 | Sipariş ve emir düzenleme: tercihle ilgisiz alan **geçer**, `ek.ambalajSecim` aynı kalır. |
| T-YK2 | aynı | Eski seçiciyle `ambalaj` = Tanca → KR104, kayıt aynı. |
| T-YK3 | aynı | Yeni tercihli siparişe geçersiz kalem / ürün / renk değişikliği → KR104; geçerli kalem → geçer. |
| T-YK4 | aynı | Eski planlamayla emir açma → KR104 (emir yok). |
| T-YK5 | aynı | Eski "İşi Ver" ile değişken H'yi farklı renkle verilen yazma → KR104 (atama yazılmadı). |
| T-YK6 | Geç gelen yazma | Bekleyen kayıt defterinden geç gelen eski yazma ve bayat `ek.ambalajSecim` → KR104; defterde açık ileti, fark belleği geri alınır. |
| T-YK7 | Doğrudan REST (yayımlanabilir anahtar + oturum) | T-YK2…5'in aynısı, istemcisiz. |
| T-YK8 | Geçiş anahtarı kapalı (geri dönüş) | T-YK2…5 yine reddedilir. |
| T-L2a | L2 kilit zinciri | Kısmi teslimden doğan kalan işte renk değiştirilemez; çift tüketim yok. |
| T-L2b | L2 kalan miktar | Yalnız atanmamış miktar yeni renkle verilir; teslim edilmiş atamanın fişi, işçiliği, tahakkuku aynı. |
| T-R | Her ret | Önce / sonra: fiş, `stk_hareket`, atama, `car_hareket`, `bolumTahakkuklari` aynı. |
| T-R18 | R18 ile birlikte | İkinci paket birincinin üzerine; iki takım birlikte. |

## 13. Açık sorular (onay bekliyor)

| # | Soru | Öneri |
|---|---|---|
| A1 | Kart "değişken" ama satır açıkça "sabit" ise? | **Karara bağlandı (D8):** kendiliğinden değişmez, satır sabit sayılır, tarama listeler. Canlıda bugün 0. |
| A2 | Eksik / geçersiz seçimle sipariş kaydı | Evet (taslak); emir açılmaz. |
| A3 | Ölçü süzgeci (satır ölçüsünde varyant yoksa renk seçilemesin) | Evet; tarama 6. bölüm etkisini gösterir. |
| A4 | Kart işaretleri nasıl konacak? | Yeni ürün kartı ekranıyla. Canlıda önceden toplu işaret gerekirse ayrı onaylı, satır kimlikli SQL. |
| A5 | Kilitten sonra değişiklik: L1 / L2 / L3 | **Karara bağlandı (144 P2):** AP1'de kilitli kalır; L2 ve tüketim sonrası değişiklik AP1 dışı; iş geri alma otomatik çözüm değil. |
| A8 | Yazma korumasının kapsamı | **Karara bağlandı (144 P3, §2):** kapsamda; ürün / renk / beden / reçete / sipariş bağı değişince yeniden doğrulama; ilgisiz düzenleme geçer. Reçete / kart değişikliğinde davranış 144 R1. |
| A6 | Eski `{kutusuz}` de yeniden girilsin mi? | Evet. |
| A7 | Toplu seçicinin gruplaması | Öneri olarak gösterilir. Kullanıcı istediği malzemeleri toplu seçimden çıkarabilir. |

## 14. Kapsam dışı

- R18 (bedenlere dağıtım). L2 seçilirse sıra kararı gerekir.
- Numune (AÇIK-9).
- 10001'in açılması: yeni sistemle §7; öncesinde 141 §5 A1 / A2, kullanıcı kararı.
