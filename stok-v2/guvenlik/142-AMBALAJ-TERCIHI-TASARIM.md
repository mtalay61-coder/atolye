# 142 — Siparişte değişen hammadde: tasarım, 2. sürüm (uygulanmadı)

Tarih: 3 Aralık 2026. Durum: **TASARIM, kullanıcı kararlarıyla güncellendi.** Kod, SQL paketi, reçete, canlı veri, `main` ve yayın değişmedi.

Kaynak: 141 (10001 / 26160 D, KR083 (4)). Bu sürüm 1. sürümün (commit `4423521`) yerine geçer.

## 0. Kullanıcı kararları (3 Aralık)

| # | Karar |
|---|---|
| D1 | **Kural stok kartında.** Hammadde kartında "Siparişte Değişen Hammadde" onay kutusu. İşaretli hammaddenin rengi siparişte seçilir. **Kart tek kaynaktır:** reçete satırındaki "Ambalaj rengi: değişken / sabit" seçimi kalkar. Malzeme tipinin "Ambalaj" olması artık değişkenliği belirlemez. Kutu yine "Ambalaj" tipinde kalır; değişkenliği yalnız işaretten gelir. |
| D2 | **Pelur ve Koli'nin rengi de siparişte seçilir** (kartları işaretlenir). |
| D3 | **Çıkarılabilirlik kartta ikinci işaretle belirlenir:** "Siparişte Çıkarılabilir". Çıkarma kararı sipariş girişinde, **tüm siparişi kapsayacak** biçimde verilir; satır satır verilmez. |
| D4 | **Reçetede değişken satırların rengi kullanılmaz** ("renksiz" sayılır; renk siparişten gelir). **Açık eski sipariş / emirlerdeki tek renk kaydı geçersiz sayılır.** Bunlarda Kutu, Pelur ve Koli için renk yeniden girilir. Hiçbir renk kendiliğinden atanmaz. |
| D5 | Etkilenen kayıtlar salt okur taramayla sayılır. |
| D6 | **Tüketim başladıktan sonra değişiklik olmaz; bütün kararlar siparişte verilir.** |
| D7 | **Ortak renk seçicisi.** Ortak rengi olan değişken malzemeler TEK seçicide birleşir ve listede yalnız ORTAK renkler çıkar. Seçilen renk her malzemeye ayrı kaydedilir. Ayırma seçeneği yok. |
| D8 | **Renk sipariş genelinde seçilir; istenirse tek bir satırda değiştirilir.** |

## 1. Bugünkü durum (kısa)

Bugün tek bir tercih (`{renk}`, `{kutusuz}`, eski `{renk, urunId}`) şu üç yerde tutuluyor:

- `siparisler.ambalaj`
- `siparis_kalemleri.ambalaj`
- `uretim.ambalaj`

Değişkenlik bugün reçete satırındaki `ambalajDegisken` alanından geliyor; alan yoksa malzeme tipi "Ambalaj" olan satır değişken sayılıyor.

**İstemcideki dokunma noktaları:**

| Kod | Ne |
|---|---|
| `055` | `ambalajRengiUygula`, `ambalajRenkSecenekleri` (birleşim listesi), `uretimKutuSecimiGerekli`, `ambalajKutusuzSatirMi`, `isVermedeKutuAtlanirMi` |
| `325` | sipariş |
| `078` | planlama |
| `080` | iş verme |
| `079`, `280`, `285` | teslim, atölye, barkod |
| `310` | kartın kutu seçicisi |
| `230` | MRP |
| `145` | reçete gruplama |
| `084` | hurda / telafi |
| `160` | reçete editörü (değişken / sabit, izinli renkler) |
| `330`, `340` | sipariş rozetleri |

**Sunucu (R17, `78-r-uygula.sql`)** tercihi üç yerde okuyor:

- (a) KR083 ambalaj dalı (1)–(4);
- (b) beklenen hesabı, KR099 ve `etkin` anahtarı;
- (c) KR098 kart kapsamında "kutusuz" muafiyeti.

Üçü de değişkenliği satırdan ya da malzeme tipinden, tercihi yalnız eski tek renk biçiminden okuyor. **Bu yüzden sunucu eki şart** (§9).

## 2. Hammadde kartı — iki işaret

`urunler.ek` içinde (yeni sütun yok):

| İşaret | Anlamı | Ekranda |
|---|---|---|
| `siparisteDegisen: true` | Bu hammaddenin rengi her siparişte seçilir. Reçetedeki rengi kullanılmaz. | Ürün kartı › hammadde: "Siparişte Değişen Hammadde" |
| `sipariseCikarilabilir: true` | Siparişte "bu siparişte kullanılmayacak" denebilir. | "Siparişte Çıkarılabilir" |

- İkisi birbirinden bağımsız. Örneğin Koli değişken ve çıkarılabilir olabilir; Kutu yalnız değişken olabilir.
- **"Kutusuz"** artık Kutu kartının "Siparişte Çıkarılabilir" işareti üzerinden çalışır: siparişte "Kutu: kullanılmayacak". Her çıkarma yalnız kendi malzemesini kaldırır; Pelur ve Koli'yi etkilemez.
- **İşaretleri kullanıcı koyar.** Ada ya da tipe bakılarak işaret konmaz. Kurulumdan önce tarama (§10) aday kartları listeler.

**Reçete editörü (`160`):**

- İşaretli hammadde satırında renk seçicisi yerine "renk siparişten" yazar. Satırın eski rengi kayıtta kalabilir; okunmaz.
- "Değişken / sabit" ve "izinli renkler" seçimleri kalkar.
- **Sonuç (D1'den çıkan):** reçete satırı bazında renk kısıtı yok. Seçenekler kartın etkin renklerinden gelir (§4). Belirli bir modelde belirli renklere izin vermek bundan sonra mümkün olmaz. Gerekirse ayrı karar.

## 3. Veri modeli

Her kayıtta aynı biçim (jsonb), `surum: 2`:

```json
{ "surum": 2,
  "secimler":      { "<hammaddeId>": { "renk": "New Dıamond", "renkId": "renk-…" } },
  "cikarilanlar":  [ "<hammaddeId>" ] }
```

| Kayıt | Taşıdığı |
|---|---|
| `siparisler.ambalaj` | Sipariş geneli seçimler (D8) + çıkarılanlar (D3: yalnız burada). |
| `siparis_kalemleri.ambalaj` | Yalnız **satır istisnası:** o satırda farklı olan seçimler. `cikarilanlar` yok. |
| `uretim.ambalaj` | Planlamada hesaplanan **etkin** sonuç: o emrin ürünündeki değişken hammaddelerin hepsi, ya seçimli ya çıkarılmış. Sunucu yalnız bunu okur. |

**Etkin seçim (kalem için):** her değişken hammadde H için:

- H sipariş `cikarilanlar`ındaysa → çıkarılmış;
- yoksa kalem istisnası varsa o renk;
- yoksa sipariş geneli rengi;
- hiçbiri yoksa → **seçilmemiş**.

**Anahtarlar:** hammadde kimliği ve renk kimliği. Ad ile eşleştirme yok; ad yalnız gösterim içindir.

## 4. Seçenekler ve ortak renk seçicisi (D7)

**Bir hammaddenin seçenekleri (H, bir ürün / kalem için):**

- H'nin etkin `stk_renk` kayıtlı ve etkin `stk_varyant`'ı olan renkleri;
- **ve** H'nin o üründeki her reçete satırının ölçüsünde varyantı olanlar. Örneğin Kutu satırının ölçüsü AYAKKABI ise AYAKKABI ölçüsünde varyantı olmayan renk çıkmaz.

**Sipariş geneli seçici:** siparişteki, H'yi reçetesinde taşıyan bütün kalemlerin H seçeneklerinin kesişimi.

**Ortak renk gruplaması (D7):**

- Siparişteki değişken hammaddeler ada göre sıralanır.
- Her hammadde, seçenek kesişimi boş kalmayan ilk gruba girer; giremezse yeni grup açar.
- Her grup **bir** seçicidir. Listede grubun ortak renkleri çıkar.
- Seçilen renk gruptaki her hammaddeye ayrı yazılır.

Kullanıcı örneği: Kutu [New Dıamond, Tanca], Pelur [New Dıamond, Tanca, Valmenti], Koli [Kahve]. Sonuç iki seçici:

- "Kutu + Pelur Kağıdı: New Dıamond / Tanca"
- "Koli: Kahve"

**Sonuç (D7'den çıkan):** aynı gruptaki malzemeler hep aynı renkte olur. Örneğin "Kutu Tanca, Pelur New Dıamond" bu ekranda seçilemez. Gerekirse ayrı karar.

**Kesişim boşsa** (H için hiçbir kalemde ortak renk yok) seçim yapılamaz. Malzeme adıyla veri uyarısı çıkar: "Koli: 26160 D'de [Kahve], 30120'de [Tanca] — ortak renk yok". Kullanıcı ya kart / reçeteyi düzeltir ya da satır istisnasıyla (D8) iki satıra ayrı renk verir.

**Satır istisnası (D8):** satırın "Ambalaj" hücresinde aynı grup seçicisi, yalnız o satırın seçenekleriyle. Değiştirilen değer kalem istisnası olarak yazılır.

**Çıkarma (D3):** sipariş başlığında, `sipariseCikarilabilir` işaretli ve siparişte geçen her hammadde için "kullanılmayacak" onay kutusu. Yalnız sipariş geneli.

## 5. Bütün kararlar siparişte (D6)

- **Sipariş kaydı:** eksik seçim olsa da kaydedilir (taslak). Sipariş kartında ve listede "Ambalaj seçimi eksik: Pelur Kağıdı, Koli" rozeti görünür.
- **Planlama / üretime açma (`078`):** etkin seçimde **seçilmemiş** değişken hammadde varsa emir açılmaz. Malzeme ve satır adıyla iletilir. Sunucu da aynı kuralla reddeder (§9).
- **Siparişsiz emir** (stok üretimi, hurda / telafi): emir açılırken aynı panel ve aynı zorunluluk geçerli.
- **Kartın adım seçicisi (`310`)** ve adım bazlı "kutu seçilmedi" kapısı (`uretimKutuSecimiGerekli`, 1.744.104 / 1.744.108) **kalkar**. Seçim artık emir açılmadan tamamlanmış olur. Yalnız eski kayıtlar için düzeltme paneli kalır (§7).
- **Kilit:** emrin herhangi bir atamasında H için "verilen" kaydı ya da geçerli bir tüketim fişi oluştuğu anda, o emirde H'nin seçimi değişmez. Sipariş ekranında da "kilitli (üretimde kullanıldı)" görünür. Kilitlenmemiş seçimler siparişte değişirse, açık emre de planlamanın aynı kuralıyla yansır.
  - **Kilitten önce** değişiklik serbest.
  - **Kilitten sonra** tek yol işi geri almaktır. Geri alma fişleri iptal eder; verilen ve tüketim kalmayınca kilit kalkar.

## 6. Verilmiş işlerle tutarlılık

D6 kilidiyle yeni kayıtlarda tutarsızlık doğmaz:

- iş verme, emrin etkin seçimiyle "verilen" yazar;
- seçim ondan sonra değişemez;
- çıkarılmış hammadde hiç yazılmaz.

**Eski kayıtlar ve elle oluşmuş uyuşmazlıklar için:**

- **Teslimde:** verilen anahtarının (`hammadde|renk|boy`) rengi H'nin etkin seçimiyle uyuşmuyorsa, ya da H çıkarılmışken H verilmişse, istemci malzeme adıyla durur: "10001-3: Kutu Tanca verilmiş, emrin Kutu seçimi New Dıamond — işi geri alıp yeniden verin". Sunucu KR102 ile reddeder. Anahtar yok sayılmaz, başka satıra da bağlanmaz.
- **Tarama (§10)** açık atamalardaki bu uyuşmazlıkları kurulumdan önce listeler.

## 7. Eski kayıtlar (D4)

**Eski biçim:** `{renk}`, `{renk, urunId}`, `{kutusuz}`, ya da sipariş düzeyi tek renk. Her kayıtta **hiçbir hammadde için seçim sayılmaz.** Açık her eski sipariş / emirde değişken hammaddelerin rengi yeniden girilir.

- **Otomatik atama ve dönüşüm yok.** Eski değer silinmez; kayıtta "eski tercih" olarak kalır ve panelde bilgi diye gösterilir: "eski kayıt: Tanca (tek renk) — Kutu, Pelur, Koli için yeniden seçin". Yeni biçim yalnız kullanıcı panelde "Kaydet" dediğinde yazılır.
- **`{kutusuz}` eski kaydı da yeniden girilir.** Bu, D4'ün tek renk dışındaki eski biçimlere uygulanmasıdır; onay bekler (§12 A1).
- **Kilitlenmiş hammadde:** eski emirde H zaten verilmiş ya da tüketilmişse, seçim panelde fiş / verilen kaydındaki gerçek renkle gösterilir ve kilitli olur (D6). Bu tahmin değil; kayıttaki olgu.
  - Aynı emirde H iki farklı renkten tüketilmişse panel "karışık tüketim — inceleme gerekli" der; değer yazılmaz.
- **Panelin yeri:** sipariş kartı; siparişsiz emirde üretim kartı.
  - Panel tamamlanana kadar o emrin ilgili adımında iş verme ve teslim durur. İleti malzeme adıyla verilir; sunucu KR099 (genişlemiş ileti).
  - Tamamlanmış adımlar etkilenmez.
- **10001'de beklenen:** sipariş SAT-1010'da "Ambalaj seçimi eksik — eski kayıt: Tanca (tek renk)". Kullanıcı Kutu + Pelur ve Koli için seçer; planlama emre yazar. Temizleme yeniden verildiğinde verilen bu renklerle yazılır.

## 8. Diğer akışlar

| Yer | Yeni davranış |
|---|---|
| MRP / ihtiyaç (`230`) | Etkin seçimle. Seçilmemiş → "renk belirsiz" (ayrı satır). Çıkarılmış → ihtiyaç yok. Tahminle renk yok. |
| Reçete gruplama (`145`) | Etkin seçim rengiyle. |
| Hurda / telafi (`084`) | Kaynak emrin `uretim.ambalaj`ı kopyalanır (aynı seçim, yeni emirde kilitsiz). |
| Teklif (`326`) | Siparişe dönüşürken sipariş geneli seçimler taşınır; geçerlilik siparişte yeniden denetlenir. |
| Rozetler (`330`, `340`) | "Kutu + Pelur: New Dıamond · Koli: Tanca · çıkarılan: —" ya da "Ambalaj seçimi eksik". |
| Atölye / barkod (`280`, `285`) | Teslim öncesi aynı denetim ve iletiler (`079` merkezi kapı). |

## 9. Sunucu eki — "Paket A (siparişte değişen hammadde)", R18'den ayrı

**Kapsam:** yalnız değişkenlik kuralı ve ambalaj seçimi. Bedenlere dağıtım (R18) girmez.

- **Sürüm:** `rct_surum` tek sayı; hangisi önce kurulursa sıradaki numarayı alır.
- **İkisi aynı fonksiyonu düzenler** (`78-r-uygula.sql` teslim hesabı): paralel kurulmaz, ikincisi birincinin üzerine kurulur, sınamaları birlikte koşulur.

| # | Değişiklik | Kod |
|---|---|---|
| S1 | **Değişkenlik kuralı:** satır değişken ⇔ hammadde kartında `ek ->> 'siparisteDegisen' = 'true'`. Satırdaki `ambalajDegisken` ve malzeme tipi okunmaz. (a), (b) ve (c)'nin üçünde. | — |
| S2 | **Tek okuyucu** `rct_ambalaj_secim(u_amb, hammadde)`: durum `renk` / `cikarildi` / `secilmemis`, renk adı ve kimliği. Yalnız `surum = 2` okunur. Eski biçim → `secilmemis` (D4). | — |
| S3 | KR083 ambalaj dalı: (1) S1 kuralı; (2) gönderilen renk S2'nin rengi; (3) etkin kart rengi (değişmedi) + **satırın ölçüsünde etkin varyant**. Eski (4) satır izin listesi kalkar (D1). İleti malzeme adıyla. | KR083 |
| S4 | Beklenen hesabı: değişken H bu adımda adetliyse ve `secilmemis` ise ret ("kutu seçilmemiş" değil: malzeme ve neden). `cikarildi` → tüketim beklenmez; gelirse KR093. `etkin` renk S2'den. | KR099 (ileti genişler) |
| S5 | `cikarildi` yalnız kartında `sipariseCikarilabilir` olan H için kabul edilir. Değilse ret. | KR100 (yeni) |
| S6 | KR098 kapsamındaki emir düzeyi "kutusuz" muafiyeti, yerini hammadde başına `cikarildi` muafiyetine bırakır. | KR098 (davranış değişir) |
| S7 | Verilen anahtarı ile H'nin etkin seçimi uyuşmuyorsa (renk farklı ya da H çıkarılmış) ret. | KR102 (yeni) |
| S8 | **Kilit (D6):** `uretim.ambalaj`ın bir H'si değiştirilirken, emirde H için verilen ya da geçerli tüketim varsa yazım reddedilir. Yazım yolu tetikleyici ya da fonksiyonla. Biçim denetimi de burada: `surum` 2, alanlar doğru tipte. | KR101 (yeni) |
| S9 | (İsteğe bağlı) Emir açılırken (`uretim` ekleme) seçilmemiş değişken H varsa ret. İstemci kapısının sunucu eşi (§5). | KR103 (yeni) |

KR100–KR103 depoda kullanılmıyor; son kullanılan KR099.

**Eski davranıştan farklar:**

- Eski biçimle bekleyen her açık emir, değişken malzemenin adımında **durur** (D4).
- Satır bazlı "sabit" ambalajlar, kartı işaretliyse artık değişkendir.
- İşaretsiz "Ambalaj" tipli kartlar artık reçete renginden düşer.

Bunlar kurulumdan önce taramayla sayılır (§10).

## 10. Kurulum sırası ve geri dönüş

**0. Salt okur etki taraması (D5).** Ayrı SQL. Sayar ve listeler:

- değişken sayılan ambalaj kartları (bugünkü kural) ve işaret adayları;
- açık sipariş / emirlerin eski tercih biçimleri;
- yeni kurala göre duracak açık emirler ve adımları;
- açık atamalarda verilen ↔ tercih uyuşmazlıkları;
- eski emirlerde H'nin kilitlenecek (zaten tüketilmiş) olanları;
- reçetelerde satır bazlı "sabit" ya da "izinli renkler" kullanımı (D1 ile kaybolacaklar).

**1. Kullanıcı kartları işaretler** ("Siparişte Değişen", "Siparişte Çıkarılabilir"). İstemci yeni sürüm gelmeden bu alanları okumaz; işaret zararsızdır. İşaret, ürün kartı ekranı gelene kadar ayrı küçük bir onaylı SQL ile ya da yeni istemciyle konur; karar §12 A3.

**2. Sunucu Paket A + istemci (1.744.116+) BİRLİKTE.** Paket A eski biçimi "seçilmemiş" sayar. Bu yüzden eski istemciyle tek başına kurulursa bütün açık emirlerin değişken adımları durur. İki yol:

- (i) Paket A ve istemci aynı bakım penceresinde;
- (ii) Paket A'ya bir geçiş anahtarı: `rct_ayar('ambalaj_v2') = false` iken R17 davranışı sürer; istemci yayına çıkınca anahtar açılır.

**Öneri (ii).** Geri dönüşü de basitleştirir.

**3.** Kullanıcı eski açık siparişlerde panelden seçimleri girer.

**Geri dönüş:**

- **Anahtar kapatılırsa** sunucu R17 davranışına döner. v2 kayıtlar R17'de `renk` bulamaz; değişken adımda KR099 ile güvenli durur, yanlış tüketim yazmaz.
- **İstemci geri dönüşü** v2'yi okuyamaz; değişken adımlarda durur. Geri dönüş istemcisinin v2 okuyucuyu içermesi önerilir. Pakette sınanır.

## 11. Sınamalar (uygulama aşamasında, önce / sonra)

| Kod | Senaryo | Beklenen (sonra) |
|---|---|---|
| T-C1 | 10001 kurgusu (141 CANLI), eski `{renk: Tanca}` | Emir değişken adımda durur, ileti malzeme adıyla. Siparişte seçim (Kutu + Pelur ND, Koli Tanca) → planlama → teslim tek fiş, doğru renkler. |
| T-K1 | Kart işaretleri | İşaretsiz "Ambalaj" kartı reçete renginden düşer. İşaretli kartın satır rengi okunmaz. |
| T-G1 | Ortak renk gruplaması | Kullanıcı örneği → 2 seçici. Zincirleme kesişim örneği (A∩B, B∩C dolu, A∩C boş) → deterministik gruplar. |
| T-G2 | Ölçü süzgeci | Ölçüsünde varyantı olmayan renk listede yok. |
| T-S1 | Sipariş geneli + satır istisnası | Etkin seçim doğru. İstisna yalnız o satırın emrine. |
| T-X1 | Çıkarma | Yalnız işaretli kartta. Kutu çıkarılınca Pelur / Koli tüketilir. İşaretsiz kart için elle yük → KR100. |
| T-L1 | Kilit | Verilen ya da tüketimden sonra seçim değişmez (istemci + KR101). Geri almadan sonra açılır. |
| T-E1…E4 | Eski biçimler | Hepsi "seçilmemiş". Eski değer korunur, panelde görünür. Kilitlenmiş H fişten gösterilir. Karışık tüketim → inceleme. Hiçbir kayıt kendiliğinden değişmez (önce / sonra döküm). |
| T-V1 | Verilen ↔ seçim uyuşmazlığı | Teslimde açık ret, KR102. Önce: bugünkü davranış ölçülür. |
| T-P1 | Planlama | Seçilmemişle emir açılmaz (istemci + KR103). Aynı ürün / renk, farklı etkin seçim → ayrı emir. |
| T-M1 | MRP | Seçilen renkler. Seçilmemiş "renk belirsiz". Çıkarılan ihtiyaçsız. |
| T-B1 | Atölye / barkod | `079` ile aynı. |
| T-R1 | Her ret | Önce / sonra: fiş, `stk_hareket` özeti, atama, `car_hareket`, `bolumTahakkuklari` aynı. |
| T-A1 | Geçiş anahtarı | Kapalı → R17 sonuçları aynen (141 testleri). Açık → yeni kurallar. |
| T-R18 | R18 ile birlikte | İkinci kurulan paket birincinin üzerine; iki takım birlikte. |

## 12. Açık kalan küçük kararlar

| # | Konu | Öneri |
|---|---|---|
| A1 | Eski `{kutusuz}` kaydı da yeniden girilsin mi (D4'ün genişletilmesi)? | Evet: yeni kuralda "kutusuz" Kutu kartının çıkarılabilir işaretine bağlı, eski kayıt bunu bilmiyor. |
| A2 | Taslak sipariş eksik seçimle kaydedilsin mi? | Evet; emir açılmaz (§5). |
| A3 | Kart işaretleri nasıl konacak? | Yeni ürün kartı ekranıyla; canlıda önceden toplu işaret gerekirse ayrı onaylı SQL. |
| A4 | Satır bazlı renk kısıtı tamamen kalksın mı (D1 sonucu)? | Evet, kart tek kaynak. İhtiyaç doğarsa ayrı iş. |
| A5 | Aynı gruptaki malzemelere farklı renk verilemez (D7 sonucu). | Kabul; satır istisnası ayrı renk vermeye yeter mi, kullanımda görülür. |

## 13. Kapsam dışı

- R18 (bedenlere dağıtım).
- Numune (AÇIK-9).
- 10001'in açılması: yeni sistem kurulunca §7'ye göre; kurulmadan önce 141 §5 A1 / A2, kullanıcı kararı.
