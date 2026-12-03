# 142 — Siparişte değişen hammadde: tasarım, 3. sürüm (TASLAK, kesinleşmedi)

Tarih: 3 Aralık 2026.

**Durum: taslak.** Kesinleşmiş sayılmaz; aşağıdaki seçenekler kullanıcı onayı bekliyor. Kod, SQL paketi, reçete, canlı veri, mevcut kısıt ve tercihler, `main` ve yayın değişmedi.

Kaynak: 141 (10001 / 26160 D, KR083 (4)). Önceki sürümler: `4423521` (1.), `28ebcd7` (2.).

Bu sürümdeki değişiklikler (kullanıcı, 3 Aralık):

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

**Değişkenlik yalnız K'den gelir.** Satırdaki `ambalajDegisken` (değişken / sabit) alanının ne olacağı açık soru (A1). Tarama bugünkü karışık kullanımı sayar (`K · kart adayı … KARIŞIK`).

- **Seçenek 1:** satır alanı okunmaz, yalnız kart.
- **Seçenek 2:** kart değişken ama satır açıkça "sabit" ise o satır bu üründe sabit kalır (reçete rengi). Bu, R'nin bir parçası olur.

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

KR100–KR103 depoda kullanılmıyor; son kullanılan KR099.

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

**Canlı sonuç henüz yok;** sayılar canlıda koşulunca bu bölüme işlenir.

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
| T-R | Her ret | Önce / sonra: fiş, `stk_hareket`, atama, `car_hareket`, `bolumTahakkuklari` aynı. |
| T-R18 | R18 ile birlikte | İkinci paket birincinin üzerine; iki takım birlikte. |

## 13. Açık sorular (onay bekliyor)

| # | Soru | Öneri |
|---|---|---|
| A1 | Kart "değişken" ama satır açıkça "sabit" ise? | Taramadaki KARIŞIK sayısına göre. Sıfırsa satır alanı okunmaz. Değilse seçenek 2 (satır sabiti R kuralının parçası). |
| A2 | Eksik / geçersiz seçimle sipariş kaydı | Evet (taslak); emir açılmaz. |
| A3 | Ölçü süzgeci (satır ölçüsünde varyant yoksa renk seçilemesin) | Evet; tarama 6. bölüm etkisini gösterir. |
| A4 | Kart işaretleri nasıl konacak? | Yeni ürün kartı ekranıyla. Canlıda önceden toplu işaret gerekirse ayrı onaylı, satır kimlikli SQL. |
| A5 | Kilitten sonra değişiklik: L1 / L2 / L3 | L2'yi R18 ile sıra kararından sonra değerlendirmek; o zamana kadar L1. |
| A6 | Eski `{kutusuz}` de yeniden girilsin mi? | Evet. |
| A7 | Toplu seçicinin gruplaması | Öneri olarak gösterilir. Kullanıcı istediği malzemeleri toplu seçimden çıkarabilir. |

## 14. Kapsam dışı

- R18 (bedenlere dağıtım). L2 seçilirse sıra kararı gerekir.
- Numune (AÇIK-9).
- 10001'in açılması: yeni sistemle §7; öncesinde 141 §5 A1 / A2, kullanıcı kararı.
