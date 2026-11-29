# Reçete + tüketim: kimliğe geçiş tasarımı (29 Kasım — TASARIM, uygulanmadı)

Kullanıcı: "Pasif renge tüketim reddi korunsun. Reçete ve tüketim geçişini birlikte tasarla."

Bu belge yalnız tasarımdır. Canlıya, main'e, yayına dokunmaz; veri doldurmaz.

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
6. Pasif renk / ölçü kaydı: satır yazılır ama `kimlikDurumu = pasif` (reçeteyi yazmayı engellemek eski reçetelerin düzenlenmesini kilitlerdi; engel tüketimde).

**Mevcut satırlara dokunmaz:** Paket S'deki "kimlik izi" yaklaşımı — yalnız DEĞİŞEN satır doğrulanır; değişmeyen eski satır (çelişkili olsa da) kaydı engellemez. Sürüm başlığı ölçüt değildir.

**Tüketim tarafı (Paket Y'ye ek, aynı pakette):** fiş satırı `receteSatirId` taşırsa sunucu satırın kimliklerini reçeteden okur ve gelen yükle karşılaştırır; uyuşmuyorsa KR083. Böylece "ekran başka varyant gönderdi" durumu da kapanır.

Geri alma: tetikleyici ve fonksiyonlar kalkar; satırlara yazılmış kimlik alanları YERİNDE kalır.

## 6. İstemci

| Yer | Değişiklik |
|---|---|
| Reçete sekmesi — hammadde rengi seçici (`160`, `data-recete-renk-*`) | seçenek hammaddenin varyantı / renk kaydı; değeri kimlik; aynı adlılar tür + kodla; "kayıt seçme penceresi" (1.744.55) kullanılır |
| Reçete sekmesi — ölçü | seçenek değeri ölçü kimliği; grup (Beden / Boyut) hammaddeden |
| Satır durumu | `kimlikDurumu ≠ tamam` satır kırmızı işaretli: "kimlik belirsiz / adla çelişiyor / pasif kayıt — düzeltin" |
| Şablon uygulama, renk kopyalama (`055` `yeniRenkReceteSatirlari`, `sablonuUruneUygula`) | ad eşleştirmesi kimliğe çevrilir; tek aday yoksa satır boş bırakılır (bugünkü "turuncu eşleştir…" durumu) |
| Tüketim (`079`, `080`) | varyant satırın **kimliğiyle** bulunur: `ürün + renkId + olcuId` → kimlik deposundaki varyant → fiş satırı `varyantId` + `receteSatirId` ile gider |
| İhtiyaç / rezervasyon (`055`, `235`) | aynı çözüm; ekrandaki ihtiyaç ile tüketimin aynı varyanta bakması garanti olur |
| Üretim reçete kapısı (`uretimReceteKapisi`) | `kimlikDurumu ≠ tamam` satırı olan üründe üretim planlanırken UYARI (engel değil; engel tüketimde) |

**Ambalaj rengi** (`ambalajRengiUygula`): sipariş kalemindeki ambalaj seçimi de kimlikle tutulur (kalem `ek.ambalajRenkId`); etkin renk kimliği oradan gelir.

## 7. Tüketimde karar tablosu (pasif reddi dahil)

| Satırın durumu | Tüketim |
|---|---|
| kimlik tamam, varyant var ve etkin | o varyanttan düşer (`varyantId`) |
| kimlik tamam, varyant henüz yok | **düşmez**: "hammaddenin bu rengi / ölçüsü stok kartında yok" (bugün sessizce yeni varyant açılıp eksiye düşebiliyor — Paket V yalnız ikizi engelliyor) — *karar gerekir, bkz. 9-A* |
| varyant ya da renk / ölçü kaydı **pasif** | **reddedilir** (bugünkü davranış korunur; ileti: "pasif kayıt — Tanımlar'da etkinleştirin ya da reçeteyi düzeltin") |
| `celiski` (ad ↔ kimlik) | **reddedilir**; hiçbiri sessizce seçilmez |
| `belirsiz` (aynı adda birden çok aday) | **reddedilir** |
| kimliği olmayan eski satır, ad tek etkin varyanta çıkıyor | geçiş süresince bugünkü gibi çalışır (adla → tek varyant → `varyantId`); satır "kimliği doldurulabilir" sayılır |

Teslim bütünüyle tek işlemdir: bir satır reddedilirse fiş, stok, cari, atama — hiçbiri yazılmaz (bugünkü `fis_kes` davranışı).

## 8. Geçiş sırası (her adım ayrı paket / ayrı onay)

1. **Envanter (salt okur):** canlıdaki reçete satırlarını sınıflandır — kimliği tam · doldurulabilir · belirsiz · çelişkili · pasife bağlı · hammaddede varyantı yok. Sayılar gelmeden sonraki adımlar kesinleşmez.
2. **Paket R** (sunucu doğrulaması; mevcut satırlara dokunmaz) + yerel sınama.
3. **İstemci — reçete seçicileri** (yeni / değişen satır kimlikle yazılır).
4. **İstemci — tüketim** kimlikle (7. tablodaki kararlarla).
5. **Mevcut reçete satırlarını doldurma** (ayrı dosya, ayrı onay; yalnız kimlik alanları; belirsiz ve çelişkili satırlara DOKUNMAZ — onlar kullanıcı kararıyla tek tek).
6. Envanter yeniden: "kimliği olmayan eski satır" sıfırlandığında 7. tablonun son satırı (ad geçişi) kapatılır.

Bağımlılıklar: Paket Ö, V kurulu (canlıda var); Paket S ve Y kurulu olmalı (yerelde hazır, canlıda YOK); istemci 1.744.55+ (kimlik deposu, kayıt seçme penceresi, fiş kapısı).

## 9. Sizden gereken kararlar

- **A · Hammaddenin o rengi / ölçüsü stok kartında hiç yoksa** tüketim (a) reddedilsin mi, (b) bugünkü gibi varyant açılıp eksiye mi düşsün? Tasarım (a) varsayıyor: yeni varyant açmayan tüketim. "Eksi stok kırpılmaz" kuralı etkilenmez — eksiye düşmek değil, YENİ varyant açmak engellenir.
- **B · Çelişkili eski satırlar** (27181 türü): Paket R kurulunca kaç ürün etkilenir? Envanter sonucuna göre tek tek mi, toplu karar listesiyle mi düzeltilecek?
- **C · Pasif kayıt:** ret korunuyor. Reçete EKRANINDA pasif kayda bağlı satır yalnız uyarı mı alsın, kaydetme de mi engellensin? Tasarım: uyarı (kaydı engellemez), tüketimde ret.
- **D · Mamul tarafı kimlikleri** (`mamulRenkId`, `mamulOlcuId`) aynı pakette mi, sonraki adımda mı? Hammadde tarafı tüketimi doğrudan etkiliyor; mamul tarafı "hangi satır hangi mamul rengine uygulanır" eşleşmesi. Öneri: aynı veri modeli, ama istemci tarafı ikinci adımda.

## 10. Sınama planı (yerel; canlıya benzeyen kopya)

- Sunucu: her KR08x için olumlu / olumsuz çift; değişmeyen çelişkili satırın kaydı engellemediği; CRLF ve LF yapıştırma; geri alma sonrası fonksiyon gövdeleri ve satır içerikleri birebir.
- Ekran: 27181'in yerel kopyası (`ekran-recete-renk-tuketim`) — "KAHVE" / "Kahve" / "Siyah" üç durum; iki aynı adlı renk; Beden / Boyut "40"; pasif renk kaydı; varyantı olmayan hammadde.
- Zincir: reçetede seçilen kayıt → satırdaki kimlik → teslimde giden `varyantId` → düşen varyant → iptal sonrası miktar.
- Eski istemci (1.744.48) + Paket R: reçete kaydı ve teslim bugünkü gibi çalışmalı.
- Regresyon: 274 senaryo, yetki matrisi, personel akışı, stok / kasa / virman.
