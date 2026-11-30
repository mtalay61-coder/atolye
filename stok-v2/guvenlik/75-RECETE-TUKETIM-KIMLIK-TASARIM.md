# Reçete + tüketim: kimliğe geçiş tasarımı (29 Kasım — TASARIM, uygulanmadı · REVİZYON 3: canlı envanter sonucuyla)

Kullanıcı: "Pasif renge tüketim reddi korunsun. Reçete ve tüketim geçişini birlikte tasarla."

Bu belge yalnız tasarımdır. Canlıya, main'e, yayına dokunmaz; veri düzeltmez, doldurmaz.

**Revizyon 2'de değişenler** (kullanıcı: "Reçete için önce salt okunur envanter ve yukarıdaki kurallara göre tasarım revizyonu hazırla"):
- Envanter sorgusu hazır ve yerelde sınandı: `76-canli-recete-envanter-salt-okur.sql` (bölüm 0). Sayılar gelmeden paket yazılmaz.
- Tüketim kararları, bu çalışmada yerleşen kurallara bağlandı (bölüm 3a): yeni varyant yalnız belirsiz / okunamayan / pasif kayıtta
  açılmaz; kimliği tek anlamlı ve etkin kayıtta bugünkü davranış sürer. Revizyon 1'deki "varyant yoksa tüketim reddedilsin" varsayımı
  KALDIRILDI — bu, kuralların ötesinde yeni bir kısıttı; ayrı karar olarak 9-A'da duruyor.
- Reddedilen reçete satırı için ürün kartındaki mekanizma (satırda "Sunucuya kaydedilmedi", kalıcı inceleme kaydı, yeniden gönderilmeme)
  aynen kullanılır (bölüm 6).
- Envanter sınıfı → kural eşlemesi eklendi (bölüm 7).

## 0. Envanter (salt okur) — `76-canli-recete-envanter-salt-okur.sql`

Tek SELECT; hiçbir şey yazmaz. Yerelde on sınıfı içeren örnekle, LF ve CRLF yapıştırmayla, salt okur işlem içinde koşuldu; veri parmak izi
değişmedi. Sürüm 2 SHA-256: `42f6507ebe1c8f6f4d01cd6736452522b9c41ca1758a2b624a577e566fd1cde6` (sürüm 1: `44b10cff…02bb`).

| Bölüm | İçerik |
|---|---|
| 1 | özet: reçetesi olan ürün, satır sayısı, renk kimliği dolu satır, sorunlu satır / etkilenen ürün |
| 2 | hammadde RENGİ: R0 renksiz · R1 kesin eşleşen · R2 doldurulabilir · R3 eşleşmeyen · R4 pasif kayda bağlı · R5 ID–ad çelişkili · R6 kimlik dolu, kayıt yok · R7 kimlik tamam, hammaddede o renkle varyant yok · R8 çoklu eşleşen · A0 hammadde ürünü yok |
| 3 | hammadde ÖLÇÜSÜ (satırda kimlik alanı yok): O0 ölçüsüz · O2 doldurulabilir · O3 eşleşmeyen · O4 pasif · O5 grup çelişkili (Beden ↔ Boyut) · O8 çoklu |
| 4 | mamul tarafı (rengi / bedeni): M0 tümü · M2 doldurulabilir · M3 eşleşmeyen · M8 çoklu |
| 5 | BUGÜN adla tüketim: T1 tek etkin varyant · T3 varyant yok · T4 tek varyant ama pasif (bugün reddediliyor) · T8 aynı adlarla birden çok varyant |
| 9 | sorunlu satırların listesi (en çok 300): ürün · satır · hammadde · renk [kimliğin adı] · ölçü · sınıflar |

## 0a. Canlı sonuç (29 Kasım, sorgunun 1. sürümü) ve okunması

Reçetesi olan 3 ürün (27001, 27181, DENEME ÜRÜN), 221 satır.

| Ölçülen | Sonuç | Anlamı |
|---|---|---|
| Bugün adla tüketim | **221 / 221 "tek ETKİN varyant"** | hiçbir satır pasif, çoklu ya da varyantsız değil — tüketim bugün her satırda tek varyanta düşüyor |
| Hammadde rengi | 131 kesin eşleşen · 90 "R7" | çelişkili (R5), pasif (R4), çoklu (R8), kaydı olmayan (R6), eşleşmeyen (R3) satır **YOK** |
| Hammadde ölçüsü | 175 doldurulabilir (tek aday) · 46 ölçüsüz | çoklu / grup çelişkili / pasif **YOK** |
| Mamul rengi | 221 doldurulabilir (tek aday) | — |
| Mamul bedeni | 175 doldurulabilir · 46 "M3" | — |

**Sorgunun iki yanlış sınıflaması (sürüm 2'de düzeltildi; veri sorunu DEĞİL):**
- **90 satır "R7"**: rengi "Standart" (yer tutucu — renksiz hammadde) ama satırın kimlik alanı DOLU ve "Standart" adlı bir renk KAYDINI
  gösteriyor. Hammaddenin varyantı renksiz olduğu için sorgu "o renkle varyant yok" dedi. Tüketim etkilenmiyor (T1). Doğru sınıf:
  "R0b yer tutucu ama kimlik dolu — kimlik yok sayılmalı".
- **46 satır "M3"**: mamul bedeni "Tüm Bedenler" — bu bir beden adı değil, "bütün bedenler" işareti. Doğru sınıf M0.

**Asıl bulgu — "Standart" adlı renk kaydı:** canlıda adı yer tutucu olan etkin bir renk kaydı var ve 90 reçete satırı onun kimliğini
taşıyor. Bugün zararsız (tüketim reçetedeki renk kimliğini kullanmıyor; istemci yer tutucuda kimlik göndermiyor). Kimliğe geçişte KURAL:
adı yer tutucu olan satırda renk kimliği YOK SAYILIR (sunucu ve istemci); yoksa renksiz varyantın yanında "Standart" renk kaydına bağlı
ikinci bir varyant açılabilirdi (Paket V bunu yakalamaz: biri adsız, öbürü "standart" adlı). Sürüm 2'nin 6. bölümü bu kayda bağlı varyant
olup olmadığını sayar.

**Kararlara etkisi:** 9-B (çelişkili eski satırlar) — konu yok, 0 satır. 9-A (varyantı olmayan hammadde) — bugün 0 satır; kural ileriye
dönük. 9-C (pasif) — bugün 0 satır. Doldurma adımının kapsamı: 175 satıra ölçü kimliği, 221 satıra mamul renk kimliği, 175 satıra mamul
beden kimliği; 90 satırdaki yer tutucu renk kimliğinin temizlenmesi ayrı karar (bkz. 9-E).

## 0b. Düzeltilmiş envanter (sürüm 2, canlı) ve yer tutucu doğrulaması

Canlı sonuç (sürüm 2): sorunlu satır **0**. Renk: 131 kesin eşleşen + 90 "yer tutucu, kimlik alanı dolu". Ölçü: 175 tek aday + 46
ölçüsüz. Mamul bedeni: 175 tek aday + 46 "bütün bedenler". Tüketim: 221 / 221 tek etkin varyant. "Standart" renk kaydına bağlı varyant: **0**.

**Kod üzerinden doğrulama:**
- "Standart" yer tutucudur — istemci `stokV2YerTutucuMu` (038: boş ya da "standart"), sunucu `stk_yer_tutucu_mu` (aynı kural); renksiz /
  ölçüsüz varyant ekrana `COALESCE(renk_ad, 'Standart')` / `COALESCE(olcu_ad, 'Standart')` ile gelir (`stk_eski_varyantlar_g`). Yani
  "Standart" bir renk ya da ölçü ADI değil, "bağ yok" demektir — hammadde rengi için de, hammadde ölçüsü için de.
- "Tüm Bedenler" kapsam seçeneğidir — `055-recete`: `r.mamulBeden === "Tüm Bedenler" || r.mamulBeden === k.beden`; şablon uygulama ve
  bedensiz hammadde satırları bu değeri yazar. Eksik beden DEĞİLDİR.

**Yerel karşılaştırma** (`test/inceleme/recete-tuketim-karsilastir.sh`; canlıdaki biçimlerin yerel kopyası; sunucunun GERÇEK çözücüsü,
geri alınan işlemde): bugünkü yol (yalnız ad) ile kimlikli yol 8 / 8 satırda AYNI varyanta ulaşıyor. Yer tutucu satırdaki renk kimliği
olduğu gibi gönderilseydi 5 / 5 satırda sunucu "Standart" renk kaydına bağlı YENİ bir varyant açıyor — bu yüzden "yer tutucu adda kimlik
yok sayılır" kuralı zorunlu. PAKET Y BOŞLUĞU: Paket Y bu durumu reddetmiyor (ad yer tutucu olduğu için ad–kimlik denetimi atlanıyor);
reçete paketinden önce Y'ye "adı yer tutucu olan renk / ölçü kaydı kimlik olarak kabul edilmez" kuralı eklenmeli (öneri; uygulanmadı).

**Canlıda satır satır karşılaştırma:** `77-canli-recete-tuketim-karsilastirma-salt-okur.sql` (salt okur) — her satır için bugünkü varyant
ile kimlikli kuralın bulduğu varyant; yer tutucu satırlarda reçetedeki kimlik ↔ bulunan varyantın renk / ölçü bağı ve etkinliği.

## 0c. Canlıda satır satır karşılaştırma (sorgu 77, 29 Kasım) — SONUÇ

221 / 221 satırda bugünkü yol (ad) ile kimlikli kural AYNI varyanta ulaşıyor; farklı / çözülemeyen **0**.
- 131 satır: renk kimliği zaten doğru (A1).
- 90 satır: rengi yer tutucu; satırdaki kimlik ("Standart" renk kaydı, kimlik sonu …hftl) yok sayılınca bugünkü RENKSİZ varyant (A2).
  23 hammadde + ölçü grubunun hepsinde bulunan varyant etkin, renk bağı boş, ölçü bağı tek kayıtta (SÜNGER / TABAN ASTARI Boyut,
  FUSPET Beden — ürünlerin kendi gruplarıyla tutarlı; envanterde grup çelişkisi 0).
- "Standart" renk kaydına bağlı varyant 0; Tanımlar'ın renk listesinde adı yer tutucu olan 1 kayıt var (kimliğin kaynağı).
- Kapsam: 46 satır ölçüsüz hammadde, 46 satır "bütün bedenler"; 175 satırda ölçü ve mamul bedeni tek kayıtta.
Sonuç: düzeltilecek veri yok. Kimliğe geçiş bu veride tüketimin sonucunu DEĞİŞTİRMEZ; tek koşul "yer tutucu adda kimlik yok sayılır".

## 1. Bugün ne var

**Reçete satırı** (`urunler.recete`, jsonb dizi; mamul ürünün içinde):

| Alan | Anlamı | Kimlik |
|---|---|---|
| `hammaddeUrunId` | tüketilecek ürün | kimlik (var) |
| `renk` | hammaddenin rengi | AD |
| `renkId` | aynı rengin kimliği | var ama doğrulanmıyor; adla çelişebiliyor (canlıdaki 27181: ad "Kahve", kimlik Siyah) |
| `beden` | hammaddenin ölçüsü | AD — kimlik yok |
| `mamulRenk`, `mamulBeden` | satırın geçerli olduğu mamul rengi / bedeni | AD — kimlik yok |

**Tüketim** (`079-uretim-teslim`, `080-proses-ver`, ihtiyaç hesabı `055`, `235`):
1. Satırın rengi `ambalajRengiUygula(satır, sipariş, stok)` ile belirlenir (ambalaj satırında sipariş kalemindeki seçim satırın rengini EZER).
2. Hammaddenin varyantı `v.renk === etkinRenk && v.beden === r.beden` ile, yani ADLA bulunur.
3. Fiş satırı `fisKesStokSatiri` ile gider. 1.744.55'ten beri: ad ürünün ETKİN tek varyantına denk geliyorsa varyant kimliği taşınır; pasif varyant / pasif renk kaydında kimlik taşınmaz, satır adla gider ve sunucu bugünkü kararını verir (27181 örneğinde KR060 — ret).

**Sunucu:** reçete hiçbir pakette doğrulanmıyor (`urunler` satırının jsonb alanı). Tüketim satırını Paket Y doğruluyor (kimlik varsa).

## 2. Sorunlar

- **S1 · Satırdaki `renkId` güvenilmez.** Adla çelişen satırlar var; istemci tüketimde `renkId`'yi hiç kullanmıyor (ada bakıyor).
- **S2 · Ölçünün kimliği yok.** "40" hem Beden hem Boyut grubunda; hammadde Boyut ölçülüyken satır yalnız "40" diyor.
- **S3 · Mamul tarafı adla.** Mamul rengi yeniden adlandırılınca satırın `mamulRenk` adı ayrıca güncelleniyor (B1 bunu yapıyor); kimlik olsaydı gerek kalmazdı.
- **S4 · Tüketim hangi varyanttan düşeceğini ekranda adla seçiyor.** Aynı adlı iki varyant ya da adı tutmayan satırda sonuç sunucunun ad çözümüne kalıyor.
- **S5 · Pasif kayıt.** Hammaddenin varyantı pasif renk kaydındaysa bugün tüketim reddediliyor. Bu KORUNACAK.

## 3a. Bu çalışmada yerleşen kurallar (tasarım bunlara uyar)

1. Mevcut varyant seçildiyse **varyant kimliği** esastır; ürün, renk, ölçü ve etkinlik bağı sunucuda doğrulanır; çelişen yük reddedilir.
2. Yeni varyantta **seçilmiş renk ve ölçü kimliği** taşınır. **Belirsiz, okunamayan ya da pasif** kayıtta yeni varyant açılmaz.
3. **Dolu kimlik adla çelişiyorsa** üründe tek eşleşme bulunsa bile ad sessizce üstün tutulmaz.
4. **Pasif renge tüketim reddi korunur.** Pasif kayıtta kimlik kendiliğinden taşınmaz.
5. **İstemci sürümü güvenlik ölçütü değildir;** kural yükün içeriğine bakar. Eski istemci, kimlik taşımayan yüküyle bugünkü gibi çalışır.
6. Sunucunun reddettiği satır **kaydedilmiş gibi görünmez**; kalıcı inceleme kaydı olur, kendiliğinden yeniden gönderilmez, bekleyen yazma
   koruması gevşetilmez.
7. **Mevcut veri otomatik değişmez.** Doldurma ayrı adım ve ayrı onay; belirsiz kayıt tahminle düzeltilmez.

## 3. Hedef kural (tek cümle)

> Reçete satırı hammaddenin **varyantını kimlikle** gösterir; tüketim o varyanttan düşer; ad yalnız gösterimdir. Kimliği çözülemeyen, adıyla çelişen ya da pasif kayda işaret eden satır **tüketilmez** — sebebi söylenir.

## 4. Veri modeli

Satıra dört alan eklenir; mevcut ad alanları geçiş ve gösterim için KALIR:

| Yeni alan | İçerik |
|---|---|
| `olcuId` | hammadde ölçü kaydının kimliği (yer tutucuda yok) |
| `mamulRenkId` | mamul renk / model rengi kaydının kimliği |
| `mamulOlcuId` | mamul beden kaydının kimliği |
| `kimlikDurumu` | sunucunun yazdığı: `tamam` · `belirsiz` · `celiski` · `pasif` · `yok` (+ kısa sebep) |

Neden varyant kimliği değil de renk + ölçü kimliği: reçete satırı çoğu zaman hammaddenin o rengi henüz stokta yokken yazılır (varyant sonradan, ilk alışta açılır). Varyant, tüketim anında `ürün + renk kimliği + ölçü kimliği` ile bulunur — bu üçlü sunucuda tekildir (`stk_varyant_tekil`).

`renkId` alanı aynen kalır ama artık **doğrulanır** (bkz. 5).

## 5. Sunucu — Paket R (yeni, ayrı paket, ayrı onay)

`urunler` satırına `before insert or update of recete` tetikleyicisi. Her satır için:

1. `hammaddeUrunId` var mı (yoksa KR080).
2. Renk: `renkId` verilmişse kayıt var mı, adla uyuşuyor mu (uyuşmuyorsa **ada dönülmez** — KR081; kullanıcı kuralı: "dolu ID ile ad çelişiyorsa sessizce adı üstün tutma").
3. Ölçü: `olcuId` verilmişse kayıt var mı, adla uyuşuyor mu, hammaddenin Beden / Boyut grubunda mı (KR082).
4. Kimlik verilmemişse: hammaddenin KENDİ varyantlarında o adla tek aday varsa doldurulur; yoksa boş kalır (tahmin yok) ve `kimlikDurumu = belirsiz`.
5. Mamul tarafı (`mamulRenkId`, `mamulOlcuId`): aynı kurallar, ürünün kendisi üzerinde.
0. Renk ya da ölçü ADI yer tutucuysa ("Standart" / boş) o alanın kimliği YOK SAYILIR ve doğrulanmaz (canlıda 90 satır böyle).
6. Pasif renk / ölçü kaydı: satır yazılır ama `kimlikDurumu = pasif` (reçeteyi yazmayı engellemek eski reçetelerin düzenlenmesini kilitlerdi; engel tüketimde).

**Mevcut satırlara dokunmaz:** Paket S'deki "kimlik izi" yaklaşımı — yalnız DEĞİŞEN satır doğrulanır; değişmeyen eski satır (çelişkili olsa da) kaydı engellemez. Sürüm başlığı ölçüt değildir.

**Tüketim tarafı (Paket Y'ye ek, aynı pakette):** fiş satırı `receteSatirId` taşırsa sunucu satırın kimliklerini reçeteden okur ve gelen yükle karşılaştırır; uyuşmuyorsa KR083. Böylece "ekran başka varyant gönderdi" durumu da kapanır.

Geri alma: tetikleyici ve fonksiyonlar kalkar; satırlara yazılmış kimlik alanları YERİNDE kalır.

## 5a. Paket R — YAZILAN HÂLİ (29 Kasım, `78-r-*`, dal `claude/paket-r-recete`) — 5. bölümdeki tasarımdan farkları

Kullanıcının üç kararı: (1) yer tutucu renk / ölçü kaydı kimlik olarak kullanılamaz — Paket Y'ye KR077; geçerli kimlik + boş ad bu durumla karıştırılmaz. (2) Canlıdaki 90 satırın kimliği DEĞİŞTİRİLMEZ; yer tutucu satırda tüketim sırasında yok sayılır, sunucu denetimi de aynı davranır. (3) Mamul renk / beden kimlikleri SONRAKİ adım.

- **Paket Y (73-y) değişti:** `stk_varyant_coz_k` başında, ad yer tutucuysa VE kimliğin gösterdiği kayıt da yer tutucu adlıysa kimlik boşaltılır (renksiz / ölçüsüz varyant aranır); sonda, yeni açılan varyant yer tutucu adlı kayda bağlanacaksa KR077. Geçerli kimlik + boş ad aynen kullanılır.
- **Reçete kaydı** — `rct_recete_koru` (urunler, `before insert or update of recete`) → `rct_satir_denetle(yeni, eski)`: yalnız DEĞİŞEN satır denetlenir. KR080 hammadde yok · KR081 ad–kimlik çelişkisi (yeni satırda) · KR084 kimliğin kaydı yok · KR062 ölçü grubu. ESKİ istemci adı değiştirip kimliği olduğu gibi taşırsa (bayat kimlik) reddedilmez: kimlik hammaddenin kendi varyantlarından yeniden bulunur, bulunamazsa boşaltılır. Jetonsuz (yönetim) bağlantıda doğrulama yok.
- **`kimlikDurumu` alanı YAZILMIYOR** (5. bölümün 4. ve 6. maddeleri): satıra yeni alan eklemek veri doldurma sayılırdı; pasif kayıt reçeteye yazılabilir, engel tüketimde (KR082).
- **Mamul tarafı (5. madde) YOK** — karar 3.
- **Tüketim** — `rct_varyant_coz(s)`: fiş satırı `receteSatirId` + `receteUrunId` taşıyorsa satır reçeteden okunur: satır yok KR084 · başka hammadde KR083 · reçetedeki ad–kimlik çelişkisi KR081 · pasif renk / ölçü kaydı ya da pasif varyant KR082; sonra `stk_varyant_coz_k`. Bağ taşımayan satır (ESKİ istemci) doğrudan Paket Y yoluna gider — bugünkü davranış aynen. `stk_yaz` (2 yer) ve `stk_fis_kaydet` (1 yer) bu fonksiyonu çağırır.
- **Doldurma yok, mevcut satıra dokunma yok.** Önkoşul: Paket Y (KR077'li). Geri alma sırası: R → Y (Y geri-al, R kuruluyken durur).
- **Sınama:** `test/inceleme/y-sunucu-sina.sh` 38 · `r-sunucu-sina.sh` 39 · `r-api-sina.sh` (gerçek giriş, REST PATCH + `fis_kes`) 13.
- (İlk sürümde istemci bağ göndermiyordu; 1.744.57 ile gönderiyor — bkz. 5b.)

## 5b. Paket R — ikinci sürüm (29 Kasım): hedef varyant REÇETEDEN çözülür · istemci 1.744.57

**Tüketim (`rct_varyant_coz`).** İstemci (1.744.57) reçeteden düşen her hareketle üç alan gönderir: `receteUrunId` (reçetenin ürünü), `receteSatirId` (satır), `uretimId` (üretim emri). Sunucu:

| Durum | Sonuç |
|---|---|
| İki bağ alanı da yok (eski istemci, reçetesiz hareket) | Paket Y yolu — bugünkü davranış |
| İki bağ alanından yalnız biri, ya da bağ var üretim emri yok | **KR085** (yarım bağ adla geçirilmez) |
| Satır o ürünün reçetesinde yok (silinmiş / başka reçetenin satır kimliği) | **KR084** |
| Bağ kendi içinde tutarlı ama üretim emri başka ürünün | **KR083** |
| Satır başka hammaddenin | **KR083** |
| Satırın kimliği kayıtsız / adıyla çelişkili / pasif kayıt | **KR084 / KR081 / KR082** |
| Yükteki renk ya da ölçü (ad ya da kimlik) reçetedekinden farklı — değiştirilmiş yük ya da BAYAT reçete | **KR083** |
| Yükteki varyant kimliği reçetenin çıktığı varyant değil | **KR083** |
| Düşülecek varyant ya da renk / ölçü kaydı pasif | **KR082** |

Hedef varyant yükten değil **reçete satırından** kurulur (`urunId` + satırın `renkId` / `renk` + `olcuId` / `beden`) ve Paket Y çözücüsüne verilir; yük yalnız karşılaştırılır. Yük kimliksiz (yalnız ad) gelse de hedef reçetedeki kimlikten çıkar. Reçete satırı henüz yalnız adlıysa (kimlik yazılmamış eski satır) adı uyuşan gönderilen kimlik kullanılır. Yer tutucu alan: kimlik yok sayılır, renksiz / ölçüsüz varyant. `ambalajRengi: true` (renk siparişteki kutu tercihinden): renk yükten alınır; satır `ambalajDegisken: false` ise KR083. Emir satırı sunucuda henüz yoksa ürün karşılaştırması yapılamaz (öteki denetimler çalışır). Her ret fişi bütünüyle geri alır: fiş, hareket, varyant, miktar değişmez. İstemci bağı `ek` alanında da bıraktığı için hareket hangi reçete satırından düştüğünü saklar.

**"Yalnız değişen reçete satırı denetlenir" — kesin tanım (sunucu `rct_satir_denetle`, istemci `receteKimlikleriniYaz` aynı kural).** Satırlar **satır kimliğiyle (`id`)** eşlenir. Bir satır, eski reçetede aynı kimlikli satır varsa VE şu beş alan aynıysa *değişmemiştir*: `hammaddeUrunId`, `renk`, `renkId`, `beden`, `olcuId`.

| İşlem | Nasıl ele alınır |
|---|---|
| **Miktar** (ve birim, proses, açıklama, mamul rengi / bedeni) değişikliği, satır kimliği aynı | Değişmemiş sayılır: doğrulanmaz, kimliğe dokunulmaz — çelişkili eski satırda bile kabul. |
| **Satır kopyalama** (yeni satır kimliği) | YENİ satırdır, tam doğrulanır. Sağlıklı satırın kopyası kabul; çelişkili satırın kopyası KR081; yer tutucu satırın kopyası kabul (kimlik alanı değiştirilmez, doğrulanmaz). |
| Satırın **silinip yeni kimlikle yeniden yazılması** (ekranın düzenleme biçimi; yalnız miktar farklı olsa da) | Kopyayla aynı: yeni satır. Çelişkili satır böyle yeniden yazılamaz (KR081) — önce rengi düzeltilir. Canlıda çelişkili satır yok (envanter: 0). |
| **Kimlik değiştirme**, ad aynı, kimlik aynı adlı başka kayda | Doğrulanır; ad uyuştuğu için kabul. |
| Kimlik değiştirme, yeni kimlik başka adlı ya da kayıtsız | KR081 / KR084; satır değişmez. |
| **Kimlik kaldırma** (ad duruyor) | Kabul: satır adlı satıra döner, çelişki yok; sunucu kimlik uydurmaz. |
| Ad değişti, kimlik eski kaldı (kimliği güncellemeyen eski istemci — bayat kimlik) | Reddedilmez: kimlik hammaddenin o adla tek varyantından yeniden bulunur, yoksa boşaltılır. |
| Ad ve kimlik birlikte değişti, tutarlı ama pasif kayıt | Reçete kaydı kabul; engel tüketimde (KR082). |
| Hammadde değişti | Doğrulanır (renk / ölçü kimliği adıyla, ölçü grubu hammaddeyle uyuşmalı). |

**İstemci (1.744.57).** Reçete renk seçicisinde aynı adlı kayıtlar ayrı seçenektir (değer kayıt kimliği, etiket tür · kod); seçilen kimlik satıra yazılır. Seçicisiz yollarda (şablon, kopya, ölçü) yeni / değişen satıra kimlik kayıtta yazılır: hammaddenin o adla tek varyant kaydı → yoksa Tanımlar'da tek etkin kayıt; birden çok aday varsa kayıt sorulur, seçilmezse reçete kaydedilmez. Değişmeyen satır doldurulmaz. Tüketimde düşülecek varyantı istemci aynı adlı iki kayıt arasında seçmez (yük adla gider); kararı sunucu reçeteden verir.

**Sınama.** `r-sunucu-sina.sh` 68 · `r-api-sina.sh` 28 (gerçek giriş, REST + `fis_kes`) · `ekran-recete-zincir.js` 6 (seçici → reçete satırı → K2 varyantı → geri alma → bayat reçetede ret) · `birim-recete-kimlik.js` 20 · kalıcılık: `EKRAN_HTTP=1 ekran-kimlik-yollar.js` (HTTPS kökeni, yerel depo geri konmadan) 13.

**Kapsam dışı (sonraki adımlar):** mamul renk / beden kimlikleri (`mamulRenk` üretim emrinin rengiyle sunucuda karşılaştırılmıyor); mevcut satırların doldurulması; reçetedeki ölçü seçicisinin kayıt bazlı seçeneği (bugün belirsizlikte kayıtta sorulur).

## 5c. Paket R — üçüncü sürüm (29 Kasım) · istemci 1.744.58

**Üretim emri sunucuda kayıtlı olmalı.** Reçeteye bağlı tüketimde emir kimliği sunucuda yoksa **KR086** (sürüm 2'de bu durumda ürün karşılaştırması atlanıyordu — kaldırıldı). Kapsadığı durumlar: emir henüz kaydedilmemiş, emir silinmiş, kimlik başka bir firmaya ait. Firmalar AYRI veritabanıdır (tablolarda firma sütunu yok; firma kodu → ayrı Supabase projesi): bu veritabanında olmayan emir bu firmanın emri değildir. Emir var ama başka ürünün → KR083 (değişmedi). İstemci: yoldaki `uretim` yazması beklenir (`uretimYazimiBekle`), emir sunucudan sorulur (üç deneme); yoksa istek HİÇ gönderilmez ve açıklama gösterilir (`receteBagiEmriBekle` — `fis_kes` ve köprü `stk_yaz` / `fis_yaz` öncesi).

**Reçete değişikliği MEVCUT (açık) üretime hangi kuralla uygulanır.** *Açık üretim emri reçeteyi dondurmaz: tüketim, teslimin yapıldığı andaki GÜNCEL reçeteyle hesaplanır.* (Uygulamanın bugünkü davranışı da budur — reçete teslim anında okunur; emirde reçete kopyası tutulmaz.) Buna göre:

| Değişiklik | Açık üretime etkisi |
|---|---|
| Birim **miktar** değişti | Bundan SONRAKİ teslimler yeni miktarla düşer. Daha önce alınmış (kısmi) teslimlerin hareketleri değişmez. Ekranı eski reçeteyle açık duran kullanıcı eski miktarla teslim alamaz: **KR087**, yenileyip güncel miktarla alır. |
| **Proses** değişti | Satır artık yeni prosesin teslimiyle düşer. Eski prosesin teslimi o satırı düşmeye çalışırsa **KR087**. |
| **Renk / ölçü** değişti | Sonraki teslimler yeni varyanttan. Eski hâliyle gönderilen yük **KR083**. |
| Satır **silindi** | Sonraki teslimler o hammaddeyi düşmez. Eski hâliyle gönderilen yük **KR084**. |
| "Elle verilen" miktar (iş verirken girilen toplam) | Düşülen TOPLAM kullanıcının girdiği miktardır (reçete × adet değil) — bu bilinçli bir üzerine yazmadır ve korunur; yine de istemci güncel reçeteyi görmüş olmalı (aynı denetim). |

Denetimin yolu: istemci her tüketim satırıyla hesabında kullandığı `receteMiktar` (birim miktar) ve `receteProses` değerlerini gönderir; sunucu güncel satırla karşılaştırır. Biri gönderilmemişse KR085 (denetimsiz geçirilmez). Sayı biçimi (3 / 3.0) ve baştaki-sondaki boşluk fark sayılmaz. Bağ taşımayan eski istemci bu denetimden geçmez (bugünkü davranış).

**Reçete düzenlemesinde satır kimliği korunur (istemci, `055 receteSatirKimlikleriniKoru`).** Ekran satırı silip kimliksiz yeniden ekliyordu → her düzenleme yeni kimlik. Artık kimliksiz yeni satır aynı çağrıda silinen satırın YERİNE geçiyorsa onun kimliğini alır (eşleme: mamul rengi + mamul bedeni + hammadde + ölçü → … + hammadde → mamul rengi + bedeni → silinen = eklenen sayısıysa sırayla). Karşılığı olmayan satır (gerçek kopya, yeni ekleme, bölmede ikinci satır) yeni kimlik alır. Sonuç: miktar değişikliği sunucuda "değişmemiş satır"dır (çelişkili eski satırda da kabul); renk değişikliği "değişen satır"dır (doğrulanır) ama yeni satır değildir; açık teslim formunun bağı kimlik yüzünden kopmaz — bayatlık artık içerikle (renk / ölçü / miktar / proses) yakalanır. 5b tablosundaki "silinip yeni kimlikle yeniden yazım" satırı yalnız ESKİ istemciler (≤ 1.744.57) için geçerlidir.

**Sınama.** `r-sunucu-sina.sh` 81 (E1–E4 emir, M1–M7 miktar / proses) · `r-api-sina.sh` 38 (A27–A35) · `ekran-recete-zincir.js` 12 (kimlik korunması, miktar düzenleme, bayat miktar / renk / proses, emir yok, güncel reçeteyle teslim) · `birim-recete-kimlik.js` 29.

## 5d. Paket R — dördüncü sürüm (29 Kasım) · istemci 1.744.59: kimliksiz üretim emri

**Kullanıcı kararı:** "Eski üretim emri uyumluluğu için ekstra çalışma yapma. Kimliksiz emirle karşılaşılırsa açıklayıcı mesajla işlemi durdur; adla eşleştirme yolu ekleme. … Mevcut üretimleri silme."

- **Kural:** reçeteye bağlı (kimlikli) tüketimde üretim emrinin rengi ve HER bedeni kimliğiyle kayıtlı olmalı: yer tutucu olmayan renk için `ek.renkId`, yer tutucu olmayan her beden için `ek.olcuIdleri[beden]`. Değilse **KR088** — teslim bütünüyle reddedilir, hiçbir şey yazılmaz; emir silinmez, değiştirilmez. Adla eşleştirme yolu YOK.
- **Kimliği kim yazar:** Paket S (`tanim_kimlik_koru`, `uretim` tablosu) yeni / değişen emre sunucuda yazar; istemci göndermez. Bu yüzden **Paket R'nin önkoşulu artık Paket S** (kurulumda denetlenir; durum sorgusu 9. satır). Rengi / bedeni tek bir kayda bağlanamayan emirde S kimlik yazamaz → o emir de KR088'e düşer (tahmin yok).
- **İstemci:** `030 uretimEmriKimliksizMi` + `receteBagiEmriBekle` — emir sunucudan sorulurken kimlikleri de okunur; kimliksizse istek gönderilmez, mesaj: "… üretim emri renk / beden kimliği taşımıyor … Emir silinmedi, değiştirilmedi; durumu yöneticinize bildirin."
- **Eski istemci** (bağ göndermeyen) kimliksiz emirle bugünkü gibi çalışır (N4).
- **Mevcut emirler:** paket hiçbir emri değiştirmez. Canlıdaki açık emirlerin kaçının kimliksiz olduğu durum sorgusunun 10. satırında görünür (salt okur). Bunların ne yapılacağı (S'nin doldurma dosyası, kapatma, bekletme) ayrı karar.
- **Sınama:** `r-sunucu-sina.sh` 89 (N1–N7) · `r-api-sina.sh` 42 (A36–A39) · `ekran-emir-kimlik-zincir.js` 5 (ekrandan yeni emir → kimlikli oluştu → iş verme → teslim → tüketim + mamul girişi → geri alma → kimliksiz emirde durma) · birim 34.
- **Hâlâ yapılmayan (mamul bağının kalanı, 79 A bölümü):** reçete satırının `mamulRenk` / `mamulBeden`'i emrin kimliğiyle sunucuda karşılaştırılmıyor; satır seçimi istemcide adla.

## 5e. Paket R — sürüm 5 ve 6 (29 Kasım) · istemci 1.744.60–1.744.62: mamul bağı + inceleme bulguları

**Mamul bağı (sürüm 5).** Reçete satırı artık `mamulRenkId` / `mamulOlcuId` taşıyabilir.
- *Tüketim (`rct_varyant_coz`):* satırın mamul rengi kimliği emrin `ek.renkId`'siyle AYNI olmalı; beden satırıysa kimliği emrin `ek.olcuIdleri` değerlerinden biri olmalı. Değilse **KR089** (yanlış mamul satırı), hiçbir şey yazılmaz. Satırda kimlik yazılı değilse (mevcut satırlar — doldurma yapılmadı) adı MAMULÜN KENDİ varyantlarında tek kayda çıkmalı; çıkmıyorsa (0 ya da 2+) KR089 — tahmin yok. **"Tüm Bedenler" kapsamdır:** beden karşılaştırması yapılmaz, her bedende geçerli. Yer tutucu mamul rengi ↔ renksiz emir.
- *Reçete kaydı (`rct_satir_denetle(yeni, eski, mamul)`):* satırın İKİ TARAFI ayrı izlenir — hammadde tarafı (hammadde, renk, ölçü) ve mamul tarafı (mamul rengi, mamul bedeni). Yalnız değişen taraf doğrulanır: mamul rengi yeniden adlandırılınca hammadde tarafı (çelişkili olsa da) doğrulanmaz. Mamul tarafı kuralları hammadde tarafıyla aynı (KR081 / KR084 / KR062, bayat kimlik mamulün varyantından yeniden bulunur). "Tüm Bedenler" satırında beden kimliği alanı doğrulanmaz, değiştirilmez.
- *İstemci (1.744.60):* `055 receteSatiriMamulRenginde` / `receteSatiriBedenAdi` — üretim teslimi, ara proses, üretim kartı hesapları, planlama, hammadde ihtiyacı ve MRP'de satır seçimi kimlikle (satırın yazılı kimliği → yoksa adının mamulün varyantındaki tek kaydı; emrin / kalemin sunucunun yazdığı kimliği). İki kimlikten biri bilinmiyorsa ada göre; kararı sunucu verir. Reçete düzenleyicisinin KENDİ içindeki gruplama (aynı reçetenin satırlarını mamul rengine göre toplama, maliyet, yazdırma) ada göre kaldı — kayıtlar arası bağ değil, tek reçetenin kendi etiketleri. `045 receteKimlikleriniYaz` yeni / mamul tarafı değişen satıra mamul kimliğini yazar.

**İnceleme bulguları (sürüm 6, istemci 1.744.61–62).**
1. *Sipariş kaleminde seçilmiş kimlik yanlış kayda dönüşüyordu* (`fisKesVaryantKimligi` `.find()` ile ilk kaydı alıyor, `kalemKimligiYenile` seçimi silip onu yazıyordu). Düzeltme: kalemdeki kimlik, kalemin ürününde o renk + ölçü adıyla bir varyanta aitse AYNEN korunur; ait değilse (ürün / renk değişmiş) taşınmaz ve tek aday varsa o yazılır; aynı adlı birden çok varyantta seçim yoksa hiçbiri yazılmaz. `fisKesVaryantKimligi` de belirsizlikte ilk kaydı seçmez.
2. *`ambalajRengi` işaretiyle renk denetimi aşılabiliyordu.* Sunucu artık işarete güvenmez, kendi verisinden doğrular: satır değişken ambalaj mı (`ambalajDegisken` true, ya da alan yoksa hammadde "Ambalaj" tipli ve mamul değil); emrin `ambalaj.renk` tercihi var mı ve gönderilen renk o mu (tercih belirli ürüne bağlıysa hammadde o mu); o renk hammaddenin etkin bir varyantı mı. Biri tutmazsa KR083.
3. *Yeni pasif bağlantı kaydedilebiliyordu.* Yeni satırda ya da bağlantısı (ad ya da kimlik) değişen alanda kimlik pasif kayda çıkıyorsa **KR082**, reçete kaydedilmez — hammadde ve mamul tarafında. Eski satırın değişmeyen pasif bağlantısı kaydı engellemez (yalnız miktar, ya da öteki alan değişmişse). İstemci aynı durumu kayıttan önce yakalar. **5a / 5b'deki "pasif kayıt reçeteye yazılabilir" maddeleri geçersizdir.**
4. *Paket R eksikken yeni istemci tüketimi durdurmuyordu.* Paket `rct_surum()` ile sürümünü bildirir (oturum açmış kullanıcı çağırabilir; yalnız bir sayı). İstemci reçeteye bağlı tüketimden önce GET ile sorar: fonksiyon yoksa (404 / PGRST202, ya da kaldırıldıktan sonraki bayat önbellek hatası 42883), sürüm < 6 ise ya da yanıt alınamazsa tüketim GÖNDERİLMEZ, açıklayıcı mesaj. **Sonuç: istemci 1.744.62, Paket R (sürüm 6) kurulmadan yayınlanamaz** — yayınlanırsa bütün üretim teslimleri durur (bilerek).

**Kod tablosu (Paket R):** KR080 hammadde yok · KR081 ad–kimlik çelişkisi · KR082 pasif kayıt (tüketimde; reçetede yeni bağlantıda) · KR083 uyuşmazlık (hammadde / renk / ölçü / varyant / emrin ürünü / ambalaj) · KR084 kayıt ya da satır yok · KR085 yarım bağ · KR086 emir sunucuda yok · KR087 bayat miktar / proses · KR088 kimliksiz emir · KR089 yanlış mamul satırı.

**Sınama.** `r-sunucu-sina.sh` 129 · `r-api-sina.sh` 51 · ekran: `ekran-recete-zincir.js` 12, `ekran-emir-kimlik-zincir.js` 6 (paket yokken durma dahil), `ekran-siparis-ikiz-kimlik.js` 3 · birim: `birim-recete-kimlik.js` 50, `birim-kimlik-tasima.js` 48.

## 5f. Paket R — sürüm 7 (29 Kasım) · istemci 1.744.64: ikinci inceleme

İncelenen uçlar: istemci `061c5b5`, sunucu `81b33af`. Üç bulgu:

1. *Paket kaldırılınca açık istemci denetimsiz devam edebiliyordu.* Olumlu `rct_surum` yanıtı oturum boyunca saklanıyordu. Artık **saklanmaz**: reçete bağı taşıyan her gönderimden hemen önce yeniden sorulur (salt okur küçük bir GET; teslim başına bir kez). Gereken en düşük sürüm 7. Sınama: birim (dört gönderim → dört soru; paket kalkınca durur, yeniden kurulunca yenilemeden çalışır) ve ekran (`ekran-emir-kimlik-zincir` 5. adım: sayfa paketi daha önce olumlu sormuşken paket geri alınır, sayfa YENİLENMEZ, teslim gönderilmez, kayıt ve miktarlar aynı). Kalan sınır: soru ile gönderim arasındaki aralık; yayın planındaki sıra (önce geri dönüş istemcisi, sonra paket geri alma) bunu kapatır.
2. *Ambalajın izin listesi sunucuda denetlenmiyordu.* Değişken ambalaj satırında DOLU `ambalajSecenekleri` varsa gönderilen renk o listede olmalı; değilse KR083 (emrin tercihinde yazılı ve stokta etkin olsa da). Liste yok / boş / dizi değil = hammaddenin güncel tüm renkleri (istemcideki `ambalajRenkSecenekleri` ile aynı anlam). İşaretsiz satır (tercih yok) listeden etkilenmez: reçetedeki renkten düşer. Sınama: R11k–R11o, C1–C3.
3. *Hammadde değişince pasif bağlantı denetimi atlanıyordu.* "Yeni bağlantı" koşuluna hammadde kimliğinin değişmesi eklendi (renk ve ölçü için): renk / ölçü adı ve kimliği aynı kalsa da bağ başka hammaddeye kurulduğundan pasif kayıt KR082 ile reddedilir. Aynı hammaddede yalnız miktar (ve bağlantıya dokunmayan alan) düzenlemesi serbest kalır. Sınama: K7e–K7h, C4–C5.

**Durdurma kipi (geri alma hazırlığı; sürüm 7).** İstek: "Paket R kaldırılmadan önce bu cihazların geri dönüş sürümüne geçtiği doğrulansın; geçmeyen cihazlarda üretim işlemleri durdurulsun." `78-r-durdur.sql` yalnız `rct_surum()`'u 0 döndürecek biçimde değiştirir (veriye dokunmaz, paket kurulu kalır). `rct_varyant_coz`, reçete bağı taşıyan satırda `rct_surum() < 7` ise **KR090** ile reddeder; bağ taşımayan satır (geri dönüş / eski istemci) Paket Y yoluna önceden ayrıldığı için etkilenmez. Böylece "soru ile gönderim arası" aralık kapanır: paket kaldırılmadan önce, kuruluyken reddetmeye başlar. `78-r-surdur.sql` kipi kapatır. `78-r-gecis-salt-okur.sql` (salt okur, paket gerektirmez) son reçete bağlı / bağsız üretim tüketimlerini kullanıcı kullanıcı gösterir. Yalnız yardımcı gözlemdir: bağsız tüketim "cihaz geri dönüş sürümüne geçti" kanıtı SAYILMAZ; kanıt cihaz ekranındaki sürümdür. Ölçüt istemci sürümü değil, isteğin içeriğidir (reçete bağı). Sınama: S1–S11 (sunucu), D1–D4 (API), ekran 4a (yarış: soru olumlu → durdurma → bekleyen fiş isteği KR090) ve 4b.

## 5g. Paket R — sürüm 8 (29 Kasım) · istemci 1.744.69: tüketim × bu teslimin beden dağılımı

**Bulgu (son inceleme).** Sunucu reçete satırının mamul bedeninin EMİRDE bulunmasına bakıyordu (KR089), teslimde bulunmasına bakmıyordu. 40 + 41'li emirde yalnız 41 teslim edilirken 40'ın reçete satırıyla tüketim geçiyordu; açık teslim formu sırasında reçetenin mamul bedeni / "Tüm Bedenler" kapsamı başka cihazda değişirse istemcinin eski hesabı da geçiyordu (ölçüldü: sürüm 7 + 1.744.67, ekran sınaması 2. adım kabul edildi, miktarlar değişti).

**Kural.** Reçeteye bağlı tüketim, BU TESLİMİN beden dağılımına birebir uymalı (`rct_teslim_denetle`, `fis_kes` içinde, satır doğrulamalarından sonra, atama yazmasından önce; tek işlem — retten sonra hiçbir kayıt ve miktar değişmez):

| Konu | Kural |
|---|---|
| Dağılım | Aynı istekte teslim alınan iş (atama): teslim sonucu (sağlam + tamir + hurda, beden beden); her beden sunucudaki verilen işi aşamaz. Teslim alınan iş yoksa adım emrin ARA PROSESİ olmalı → dağılım = emrin beden dağılımı; ikisi de değilse KR092 |
| Beklenen satırlar | Güncel reçetenin o prosese ait, emrin mamul rengine uyan satırları (istemci 079 / 080 ile aynı seçim). "Tüm Bedenler" → toplam adet; beden satırı → dağılımdaki o bedenin adedi (kimlikle; kimlik yoksa adla, mamulün kendi varyantlarından) |
| Tutar | birim × adet (2 basamak). İş verilirken hammadde elle verildiyse (`ek.verilenHammaddeler`, anahtar hammadde\|renk\|boy) o anahtarın satırlarından TEK satır, tutar = elle verilen |
| İstisnalar | Kalan (kısmi) iş (`ek.hammaddeDusuldu`): tüketim yok. Tamir işi: yalnız seçilen hammaddeler |
| Ret (KR093) | Bu teslimde olmayan bedenin satırı · yanlış tutar · aynı satır iki kez · EKSİK satır · verilen işi aşan teslim · kalan / tamir kuralı dışı tüketim |
| KR091 | Reçeteye bağlı tüketim yalnız `fis_kes` yolundan (doğrudan `stk_yaz` / eski `stk_fis_kaydet` reddedilir) |
| Eski istemci | Reçete bağı ve işaret (`fis.ek.receteTuketimi`) yoksa denetim yapılmaz — bugünkü yol |

**Neden işaret.** Eksik satır ancak işaretle anlaşılır: form açıkken bedeni değişen satır için istemci hiç tüketim satırı göndermemiş olabilir (ekran sınaması 2. adım). İstemci 1.744.69 üretim fişine `receteTuketimi: true` koyar ve en az sürüm 8 ister.

**Kurulum.** `fis_kes` iki tek satırlık noktadan yamanır (satırlardan önce `rct.fis_kes` işareti, atamalardan önce denetim); kalıplar tek satır ve `chr(10)` ile — canlıdaki gövde CRLF ile yapıştırılmış olabilir. Geri alma yamayı kaldırır, `fis_kes` birebir eski hâline döner (yerelde CRLF / LF karışık iki sırayla sınandı). Önkoşul: `fis_kes` ve B4 (`b4_teslim_denetle`).

**Sınama.** `r-teslim-beden-sina.sh` 36/36 (önce, sürüm 7: 6/33); `ekran-teslim-beden.js` 5/5 (önce, sürüm 7 + 1.744.67: 2. adımda bayat hesap kabul edildi); gerçek istemci zincirleri (reçete zinciri 12, emir zinciri 8, teslim ölçümü 3) sürüm 8 ile temiz. `r-sunucu-sina.sh` satır kurallarını serbest miktarla sınar: bu betikte teslim denetimi yalnız sınama veritabanında etkisiz kılınır (149/149).

**Sınırlar.** Sunucu, istemcinin teslim sonucu kaydını (sağlam / tamir / hurda) ölçüt alır ve bunu verilen işle sınırlar; ustanın gerçekte kaç çift getirdiğini bilemez. Ara proseste tüketim emrin tamamıyla yapılır (istemci kuralı); ara proses için teslim kaydı yoktur.

## 6. İstemci

| Yer | Değişiklik |
|---|---|
| Reçete sekmesi — hammadde rengi seçici (`160`, `data-recete-renk-*`) | seçenek hammaddenin varyantı / renk kaydı; değeri kimlik; aynı adlılar tür + kodla; "kayıt seçme penceresi" (1.744.55) kullanılır |
| Reçete sekmesi — ölçü | seçenek değeri ölçü kimliği; grup (Beden / Boyut) hammaddeden |
| Satır durumu | `kimlikDurumu ≠ tamam` satır kırmızı işaretli: "kimlik belirsiz / adla çelişiyor / pasif kayıt — düzeltin" |
| Şablon uygulama, renk kopyalama (`055` `yeniRenkReceteSatirlari`, `sablonuUruneUygula`) | ad eşleştirmesi kimliğe çevrilir; tek aday yoksa satır boş bırakılır (bugünkü "turuncu eşleştir…" durumu) |
| Tüketim (`079`, `080`) | varyant satırın **kimliğiyle** bulunur: `ürün + renkId + olcuId` → kimlik deposundaki varyant → fiş satırı `varyantId` + `receteSatirId` ile gider |
| İhtiyaç / rezervasyon (`055`, `235`) | aynı çözüm; ekrandaki ihtiyaç ile tüketimin aynı varyanta bakması garanti olur |
| Reddedilen satır | ürün kartındaki mekanizma aynen: sunucunun (Paket R) reddettiği reçete satırı "Sunucuya kaydedilmedi" işaretli, kalıcı inceleme kaydı (`kimlik_reddi` benzeri, satır kimliğiyle), kendiliğinden yeniden gönderilmez; bekleyen yazma koruması gevşetilmez |
| Üretim reçete kapısı (`uretimReceteKapisi`) | `kimlikDurumu ≠ tamam` satırı olan üründe üretim planlanırken UYARI (engel değil; engel tüketimde) |

**Ambalaj rengi** (`ambalajRengiUygula`): sipariş kalemindeki ambalaj seçimi de kimlikle tutulur (kalem `ek.ambalajRenkId`); etkin renk kimliği oradan gelir.

## 7. Envanter sınıfı → kural (tüketim ve reçete ekranı)

| Envanter sınıfı | Reçete ekranında | Tüketimde | Doldurma adımında |
|---|---|---|---|
| R1 kesin eşleşen + O2 + T1 | normal | varyant kimliğiyle düşer | ölçü kimliği yazılır |
| R2 / O2 doldurulabilir, T1 | "kimlik eksik" bilgi işareti | geçiş süresince bugünkü gibi (ad → tek etkin varyant → varyant kimliği) | renk ve ölçü kimliği yazılır |
| R4 / O4 / T4 **pasif** | uyarı: "pasif kayıt" | **reddedilir** (kural 4 — bugünkü davranış) | DOKUNULMAZ; kullanıcı kararı |
| R5 **ID–ad çelişkili** | kırmızı: "ad ile kimlik çelişiyor — hangisi doğru?" | **reddedilir**; hiçbiri seçilmez (kural 3) | DOKUNULMAZ; tek tek karar |
| R6 kimlik dolu, kayıt yok | kırmızı: "renk kaydı silinmiş" | **reddedilir** (okunamayan kimlik — kural 2) | DOKUNULMAZ |
| R8 / O8 / T8 **çoklu** | "kayıt seçin" (kayıt seçme penceresi) | **reddedilir** (belirsiz — kural 2) | DOKUNULMAZ |
| O5 grup çelişkili (Beden ↔ Boyut) | kırmızı | **reddedilir** (Paket Ö, KR062 — bugün de) | DOKUNULMAZ |
| R3 / O3 eşleşmeyen, R7, T3 (hammaddede o varyant yok) | uyarı: "hammaddenin bu rengi / ölçüsü stok kartında yok" | kimlik tek anlamlı ve etkinse bugünkü davranış: varyant açılır, stok eksiye düşer (eksi stok kırpılmaz). Kimlik yoksa ve ad tek etkin kayda çıkmıyorsa reddedilir. *(9-A: bunu da reddetmek ayrı karar)* | kimlik yazılabiliyorsa yazılır; varyant AÇILMAZ |
| A0 hammadde ürünü yok | kırmızı: "hammadde silinmiş" | reddedilir (bugün de ürün bulunamaz) | DOKUNULMAZ |
| M3 / M8 mamul tarafı | uyarı | etkilemez (satır o mamul rengine uygulanmaz / uygulanır — bugünkü ad eşleşmesi) | 9-D kararına bağlı |

Teslim tek işlemdir: bir satır reddedilirse fiş, stok, cari, atama — hiçbiri yazılmaz (bugünkü `fis_kes` davranışı). İstemci reddi
satır adıyla gösterir; reçetede o satır "Sunucuya kaydedilmedi" mantığıyla işaretlenir ve inceleme kaydı açılır (kural 6).

## 8. Geçiş sırası (her adım ayrı paket / ayrı onay)

1. **Envanter (salt okur) — HAZIR:** `76-canli-recete-envanter-salt-okur.sql` canlıda çalıştırılır, sonuç tablosu gönderilir. Sayılar gelmeden sonraki adımlar kesinleşmez (özellikle R5 / R8 / T3 / T4 kaç satır).
2. **Paket R** (sunucu doğrulaması; mevcut satırlara dokunmaz) + yerel sınama.
3. **İstemci — reçete seçicileri** (yeni / değişen satır kimlikle yazılır).
4. **İstemci — tüketim** kimlikle (7. tablodaki kararlarla).
5. **Mevcut reçete satırlarını doldurma** (ayrı dosya, ayrı onay; yalnız kimlik alanları; belirsiz ve çelişkili satırlara DOKUNMAZ — onlar kullanıcı kararıyla tek tek).
6. Envanter yeniden: "kimliği olmayan eski satır" sıfırlandığında 7. tablonun son satırı (ad geçişi) kapatılır.

Bağımlılıklar: Paket Ö, V kurulu (canlıda var); Paket S ve Y kurulu olmalı (yerelde hazır, canlıda YOK); istemci 1.744.55+ (kimlik deposu, kayıt seçme penceresi, fiş kapısı).

## 9. Sizden gereken kararlar

- **A · Hammaddenin o rengi / ölçüsü stok kartında hiç yoksa** (envanterde T3 / R7): tasarım bugünkü davranışı koruyor — kimlik tek
  anlamlı ve etkinse varyant açılır, stok eksiye düşer. İsterseniz bu da reddedilebilir ("tüketim yeni varyant açmasın"); o zaman T3
  sayısı kadar satırın hammaddesi önce stok kartına eklenmelidir. Envanterdeki T3 sayısını görmeden karar vermenizi önermem.
- **B · Çelişkili eski satırlar** (27181 türü): Paket R kurulunca kaç ürün etkilenir? Envanter sonucuna göre tek tek mi, toplu karar listesiyle mi düzeltilecek?
- **C · Pasif kayıt:** ret korunuyor. Reçete EKRANINDA pasif kayda bağlı satır yalnız uyarı mı alsın, kaydetme de mi engellensin? Tasarım: uyarı (kaydı engellemez), tüketimde ret.
- **D · Mamul tarafı kimlikleri** (`mamulRenkId`, `mamulOlcuId`) aynı pakette mi, sonraki adımda mı? Hammadde tarafı tüketimi doğrudan etkiliyor; mamul tarafı "hangi satır hangi mamul rengine uygulanır" eşleşmesi. Öneri: aynı veri modeli, ama istemci tarafı ikinci adımda.

- **E · Yer tutucu satırlardaki renk kimliği** (90 satır, "Standart" kaydı): doldurma adımında bu alan (a) boşaltılsın mı, (b) olduğu gibi
  bırakılıp yalnız yok mu sayılsın? Öneri (b): veriye dokunmadan kural koymak; boşaltma, "Standart" kaydına bağlı varyant olmadığı
  görüldükten sonra ayrı adım. "Standart" renk kaydının kendisine dokunulmaz (kullanılmayan renkleri silme / birleştirme yasağı).

## 10. Sınama planı (yerel; canlıya benzeyen kopya)

- Sunucu: her KR08x için olumlu / olumsuz çift; değişmeyen çelişkili satırın kaydı engellemediği; CRLF ve LF yapıştırma; geri alma sonrası fonksiyon gövdeleri ve satır içerikleri birebir.
- Ekran: 27181'in yerel kopyası (`ekran-recete-renk-tuketim`) — "KAHVE" / "Kahve" / "Siyah" üç durum; iki aynı adlı renk; Beden / Boyut "40"; pasif renk kaydı; varyantı olmayan hammadde.
- Zincir: reçetede seçilen kayıt → satırdaki kimlik → teslimde giden `varyantId` → düşen varyant → iptal sonrası miktar.
- Eski istemci (1.744.48) + Paket R: reçete kaydı ve teslim bugünkü gibi çalışmalı.
- Regresyon: 274 senaryo, yetki matrisi, personel akışı, stok / kasa / virman.

## 5h. Paket R — sürüm 9 (30 Kasım) · istemci 1.744.71: kısmi teslimin kalanı hammadde başına

**Bulgu.** Kısmi teslimde kalan iş tek genel bayrakla (`ek.hammaddeDusuldu`) açılıyordu; istemci de sunucu (sürüm 8) da kalan teslimde
hiç tüketim beklemiyordu. Elle verilen toplam için doğru, reçeteden hesaplanan hammadde için yanlış: iki kısmi teslimin toplamı tam
teslimden az (yerel: tam 25 / 10, kısmi toplam 15 / 5). Aynı işte bazı hammaddeler elle, bazıları reçeteden olabilir; tek bayrak ayıramaz.

**Kural.**
- Elle verilen anahtar (`ek.verilenHammaddeler`, hammadde|renk|boy): toplamın tamamı işin İLK tesliminde, tek satırda, adetten bağımsız.
- Kısmi teslimde aynı istekte açılan kalan iş (`ek.kismiKalanKaynak`) `ek.dusulenHammaddeler` taşır: bu teslimde düşülen elle verilen
  anahtarlar ∪ işin önceki listesi. Sunucu kümeyi birebir karşılaştırır; eksik (elle verilen ikinci kez düşerdi), fazla (reçeteden düşülmesi
  gereken atlanırdı), listesiz kalan iş ya da verilen taşıyan kalan iş → KR093.
- Kalan teslimde listedeki anahtar beklenmez (gelirse KR093); öteki hammadde reçeteden kalan teslimin adedi kadar beklenir (eksikse KR093).
- Listesiz eski kalan iş (genel bayrak, sürüm 8 öncesi kayıt) eski kuralla sürer: tüketim yok, kalanının kalanı da listesiz.
- Genel bayrak yeni kalan işte de yazılır (geri dönüş istemcisi listeyi bilmez → kalan teslimde hiç düşmez; iki kez düşmekten güvenli).

**Sınama.** `test/inceleme/r-teslim-beden-sina.sh` bölüm 2 (B6–K2 düzeltildi) ve 7 (M0 / M1 / M2 kısmi = tam, R1–R9, L1, iptaller) —
sürüm 8'de 46/64 (önce: `sonuc-r-teslim-beden-ONCE-surum8.txt`), sürüm 9'da 64/64. `test/inceleme/ekran-kismi-teslim.js` gerçek istemciyle.

