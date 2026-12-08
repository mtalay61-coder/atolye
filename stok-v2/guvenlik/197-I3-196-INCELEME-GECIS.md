# 197 — I3 / 196 inceleme paketi: aday, geri dönüş, kurulum sırası, yetki etkisi, canlı kabul testi (8 Aralık; inceleme turu 2)

> **KAPANIŞ DURUMU (8 Aralık 2026, sonradan eklendi):** bu paket canlıya her adım ayrı onayla geçti — 196 kuruldu (güncel hâl
> `dcd62b44…`), `surum.json` 1.744.293 (#409), kapı 1.744.293 — ve **§6 canlı kabul testi yapıldı: kabul ölçütü A1 = A2 = A3 TUTTU**
> (cihaz C2, yeni TEST kartları, proses Kesim; K2 kapanışı başlangıç stoklarına döndü). Ayrıntı: `198-196-KURULUM-DOGRULAMA.md` §11.1,
> N3 yerel incelemesi §11.2, aşağıda §9. Bu bir üretime dönüş kararı DEĞİL. Açık kalanlar: üretime dönüş, AÇIK-İ1 kabul kararı, test
> kayıtlarının temizliği, AÇIK-M1, D-İ1, G3; B2 açık; I3 FARK (193, geçmiş canlı atama kaybı) beklenti değiştirilerek kapatılmadı, silinen
> atamalar geri yazılmadı. Aşağıdaki metin yazıldığı andaki durumu anlatır.

Kullanıcı (8 Aralık): "9561fbb için kod, 196 kurulum/geri alma dosyaları ve kanıtları incelemeye sun. Aday HTML'in tam hash'ini, mevcut
canlı 283 kodundan üretilmiş ve 293'ten yüksek numaralı geri dönüşü, kurulum sırasını ve yetki etkisini tek raporda topla. 293, 196
olmadan iptali durduruyor; bu davranışı geçiş planında belirt. Olağan geri dönüşte KR156 ve sunucu defteri korunsun. Canlı kabul testi
hazırla … Önceki test kayıtlarını geri yazma. Onay gelmeden birleştirme, yayın veya SQL kurulumu yapma."

**İnceleme turu 2 (8 Aralık, #408 incelemesi) — değişenler:** (1) 197 kabul sorgusu teslim geri alma, bilinçli iptal ve tamir iptali
SONRASINDA da çalıştırılıp bağımsız beklentilerle karşılaştırıldı (§6); (2) kapı 1.744.293 artık ZORUNLU adım (§2 adım 4,
`197-kapi-293-uygula.sql`); (3) terk edilen 292 HTML'i dağıtımdan çıkarıldı (git geçmişinde `c5cb8c1`); (4) `is_verme_iptal` yeniden
gönderimde de yetkiyi denetliyor, önceki sonuç yalnız isteği gönderen kullanıcıya dönüyor (KR157) — §5. İstemci (`src/`, 293 ve 294
HTML'leri) DEĞİŞMEDİ; değişen yalnız `196-is-verme-iptal-uygula.sql`, yeni `197-kapi-293-uygula.sql`, testler ve belgeler.

**Bu belge yalnız inceleme içindir.** Birleştirme, `surum.json`, SQL kurulumu, kapı (`min_istemci_surum`) değişikliği, canlı test kaydı —
her biri AYRI açık onay ister; hiçbiri yapılmadı. Canlıda hiçbir şey ölçülmedi. B2 açık; K3 işe dönüş onaylı değil (önerilmez); I3 FARK
açık (beklenti değiştirilerek kapatılmadı). "Canlıda tamamlandı" ya da "tam güvenli" denmez.

Ayrıntılı tasarım ve ölçümler: `196-IS-VERME-IPTAL-TEK-ISLEM.md` (§1–6). Önceki sınama: `195-I3-DUZELTME-SINAMA.md`. Sürüm tablosu:
`167-YAYIN-SIRASI.md` yirmi birinci düzen.

## 1. Dosyalar ve tam özetler (sha256)

| Dosya | Sürüm / rol | sha256 |
|---|---|---|
| `atolye-erp-v1.744.283.html` | **canlı** (main `b7a992a`, `surum.json` PR #407) | `2f6017e59af6b2b277d38c9de67c84bd3ce462be105fba62d61413de536f95f3` |
| `atolye-erp-v1.744.293.html` | **aday** (commit `9561fbb`) | `0b4f4f3f68808c498acebda0ba7b7fa1efe43ae3961f2f8ca13044aba38a091e` |
| `atolye-erp-v1.744.294.html` | **geri dönüş** = 283 kodu | `5895c658623a32c1910acca989707570b12dcadd1bfa22082a6696e12341e631` |
| ~~`atolye-erp-v1.744.292.html`~~ | derlendi, hiç yayınlanmadı → **terk; dağıtımdan ÇIKARILDI** (git geçmişinde `c5cb8c1`) | `880a9fc1cf1db6ed42fd8c9f9a28ee457b775f8d52218a3af168c7778451a05c` |
| `196-is-verme-iptal-uygula.sql` | kurulum (tur 2: yeniden gönderimde yetki + KR157) | `dcd62b441919098236161d2217567d60ea3760a9a74e25e3c5eb9d7905d31cf8` (9561fbb hâli `6d6223d8…c6ed`, KURULMAMALI) |
| `196-is-verme-iptal-geri-al.sql` | olağan geri alma (yalnız işlev) | `c8d74d014be75d7d590b20690d5bcec9f73c81688a64de706bdaab16574f4ccb` |
| `196-is-verme-iptal-koruma-kaldir.sql` | AYRI KARAR, olağan geri dönüş adımı DEĞİL | `8b4d904b1bdc131ea12f682ddaced3800768e02223e6ec7663215dfd1cfb154d` |
| `196-yetki-etkisi-salt-okur.sql` | salt okur (kim etkilenir) | `7ff9ad49c0fbd071d15b6ea16c6ed6d766a1f5ccdfae24704e80acda6891d231` |
| `197-kabul-testi-salt-okur.sql` | salt okur (kabul testi anlık görüntüsü; tur 2'de değişmedi) | `8fe8cfd0275be9d7eb2cefcf22a6a17fa295b385813a7fe70eabdc06dccb4e62` |
| `197-kapi-293-uygula.sql` | kapı 283 → 293 (ZORUNLU, ayrı onay; 196'nın güncel hâlini ve mevcut kapının 283 olduğunu denetler) | `49a97c94fcb0a599a0108d7398abf9cd3de5482fe731ca328679d1f2a02e97ab` |

(Geri al ve koruma kaldır dosyalarında bu turda YALNIZ yorum satırları değişti: geri dönüş istemcisi 292 yerine 294 = 283 kodu. Kod satırı
aynı.) Bütün SQL dosyaları SQL Editor kuralına uyar: düz çift-dolar gövde, iç içe yok; geri al / koruma kaldır / iki salt okur dosyada dolar
işareti hiç yok; `197-kapi-293-uygula.sql` tek düz `do` gövdesi.

### 294 nasıl üretildi, 283'ten farkı

Yayındaki `atolye-erp-v1.744.283.html` kopyalandı; yalnız sürüm satırları değişti (emsal: 284 ← 275). `diff 283 294` = **11 satır, 4 yer**:
`<title>`; `SURUM` / `SURUM_TARIHI` / `SURUM_NOTU`; `SURUM_GECMISI` başına bir kayıt ("Geri dönüş sürümü: 1.744.283 kodu (1.744.292 ve
1.744.293 değişiklikleri geri alındı)"); hata ekranındaki sürüm metni. Uygulama kodunda tek bayt fark yok. `SURUM_NOTU` kullanıcıya
kaybedilen davranışı söyler (iptal yeniden iki ayrı yazma; düğme ayrımı, açık onay, tekrar basma kilidi yok).

### Numara düzeni (yirmi birinci düzen, `test/birim-surum-sirasi.js` 0 kaldı, 769 zincir adımı)

- Aday **293** > canlı 283; geri dönüş **294** > 293 → 293'ü açmış cihaz `surum.json` 294 olunca kendiliğinden geçer.
- 292 (derlendi) ve 290 (186 kodu, derlendi) hiç yayınlanmadı; ikisi de 293'ten küçük → açmış sınama cihazı 293'e geçer.
- 293, eski ambalaj (285/286) ve derin (287–291) numaralarından büyük → **ambalaj 295/296, derin 297–302** (297 = 283 kodu, 298 = 221,
  299 = 219, 300 = 217, 301 = 186, 302 = 124). **285–292 terk.** 293 yayınlandıktan sonra eski derin numaralar (287–291) KULLANILAMAZ.
- Eşik 0a 186 / 4a 283 yerinde. **5a = 293 ZORUNLU** (§2 adım 4). 294 > 293 → kapı 293'te iken geri dönüş AT001'e takılmaz;
  kapı geri dönüşte İNDİRİLMEZ.

## 2. Kurulum sırası (her adım ayrı onay)

| Adım | Ne | Önkoşul / ölçüt | Bu adımda geri dönüş |
|---|---|---|---|
| **0** | Salt okur ön tarama: `196-yetki-etkisi-salt-okur.sql` (kim yetki kaybeder), `181-yayin-oncesi-cihaz-kapi-salt-okur.sql` (cihaz sürümleri), `select veri from public.surum;` (bulut sürüm kaydı geri dönüşten yüksek olmamalı) | doğru proje; yetki kaybedenler kullanıcıya bildirildi / yetki kararı verildi | — |
| **1** | **196 kurulumu** `196-is-verme-iptal-uygula.sql` (SQL Editor, tek işlem) | 283 cihazlar etkilenmez: işlevi çağırmaz, eski iki istekli yolu kullanır; KR156 yalnız `uis_istek`'teki (boş) kimlikleri korur. **Ölçüldü:** 283 kodu + 196 kurulu → I3K atama 2 · ustada 6, I3C150 atama 1 · ustada 2 (eski yol çalışır, I3 kusuru da aynen sürer) | `196-is-verme-iptal-geri-al.sql` (istemci zaten 283) |
| **2** | `surum.json` → **1.744.293** | 196 kurulu (adım 1). **293, 196 OLMADAN iş verme iptalini DURDURUR** (§3) — sıra tersine çevrilmez | `surum.json` → 294 |
| **3** | Cihazların 293'e geçmesi | `181` ile cihaz sürümleri ölçülür; geçmemiş cihaz eski iki istekli yolu kullanmaya devam eder (YARIM riski ve 196 korumasının dışında) | `surum.json` → 294 |
| **4** | **ZORUNLU — normal kullanıma dönmeden ÖNCE:** kapı `197-kapi-293-uygula.sql` (283 → 293) | (a) `181` eşik 1.744.293: yazan hiçbir cihaz EŞİK ALTI değil; (b) kullanılacak HER cihazda uygulama 293'te açıldı ve "Kayıt Durumu"nda bekleyen / incelemede kayıt YOK (283'te bekleyen kayıt kapıdan sonra AT001 alır); (c) dosya 196'nın güncel (KR157'li) hâlini ve kapının 283 olduğunu kendisi denetler, değilse hiçbir şey yapmaz (yerelde 4 durum sınandı). Ölçüldü: kapı 293'te 283 istemcisi teslim geri almada AT001 "Uygulama eski … en az 1.744.293", sunucuda değişiklik yok; 293 istemcisi KP / KPT / N3 / N9'u olağan tamamladı | kapı indirilmez; `surum.json` → 294 (294 > 293) |
| **5** | Canlı kabul testi (§6) — kapı 293'ten SONRA | YENİ test emri (önceki test kayıtları kullanılmaz, geri yazılmaz); test kaydı açmak ayrı onay | — |

**Adım 4 tamamlanmadan üretim normal kullanıma açılmaz.** Kapı 283'te kaldıkça 283'teki bir cihaz iptali eski iki istekli yolla yapar: I3
kusuru, yarım kayıt riski ve 196 korumasının dışında kalma o cihazda sürer.

**Bakım penceresi gerekmez:** 196 kurulumu 283 cihazların yazmasını durdurmaz (adım 1 ölçümü). Kurulum tek `begin … commit`; yarıda
kalırsa hiçbir şey kurulmaz.

## 3. 293'ün 196 olmadan davranışı (geçiş planında AÇIKÇA)

293 iş verme iptalini YALNIZ `rpc/is_verme_iptal` ile yapar. İşlev yoksa (196 kurulmamış ya da geri alınmış) **iptali yapmaz, eski iki
istekli yola DÖNMEZ**, açık ileti verir: "paket kurulu değil … hiçbir şey yazılmadı" (ölçüm: 196 §2.5 "N1, 196 YOK" — kalan 0 → 0, ustada
2 → 2, stok / işçilik / fiş aynı). Bu bilinçli bir seçimdir: eski yola dönüş YARIM kayıt riskini geri getirirdi.

Sonuçları:
- 196 kurulmadan `surum.json` 293'e çevrilirse 293'teki hiçbir kullanıcı iş verme iptali YAPAMAZ (veri bozulmaz). Bu yüzden adım 1 adım
  2'den ÖNCE.
- Geri dönüşte sıra: önce `surum.json` → 294 ve cihazlar 294'te, SONRA `196-geri-al`. Ters sırada, 293'te kalan cihazlarda iptal arada durur
  (veri bozulmaz).
- Teslim alma, teslimi geri alma ve iş verme 196'dan bağımsızdır; yalnız "İş vermeyi iptal et" durur.
- Kapı 293'e çekildikten sonra 196 geri alınırsa (olağan geri dönüş §4) iptal yine ancak `surum.json` 294 ve cihazlar 294'teyken
  yapılabilir — sıra §4'teki gibi.

## 4. Geri dönüş (olağan) — KR156 ve sunucu defteri KORUNUR

1. `surum.json` → **1.744.294** (`{"surum": "1.744.294", "url": "atolye-erp-v1.744.294.html", "not": "<294 SURUM_NOTU>"}`); 294 HTML'i
   main'de olmalı (bu dalda commit'li).
2. Cihazlar 294'e geçer (181 ile ölçülür; açık uygulama `surumeOtomatikGec` ile kendiliğinden geçer, 294 > 293).
3. SONRA `196-is-verme-iptal-geri-al.sql`: yalnız `is_verme_iptal` ve `uis_adim_atamalari` işlevlerini kaldırır. **`uis_iptal_atama_koru`
   tetikleyicisi (KR156) ve `uis_istek` defteri KALIR** — 196 ile iptal edilmiş atamaların bayat cihazla geri dirilmesi yine reddedilir
   (196 T9) ve iptallerin sunucu izi (kullanıcı, zaman, atama) kaybolmaz.
4. Kapı 293'e çekildiyse İNDİRİLMEZ (294 > 293).
5. `196-is-verme-iptal-koruma-kaldir.sql` olağan geri dönüşün ADIMI DEĞİLDİR (ayrı karar; riski dosyada ve 196 §2.4).

**Ölçüldü (8 Aralık):** 283 kodu (= 294 içeriği) + 196 kurulu + olağan geri alma → I3K atama 2 · ustada 6, I3C150 atama 1 · ustada 2:
eski yol KR156'ya takılmadan çalışır (`I3-sonuc-197-geri-donus-294-196-geri-al.txt`).

**Geri dönüşün bedeli (açık):** 294 = 283 kodu olduğu için **I3 kusuru GERİ GELİR** — çift dokunuşta (I3C150) kısmi atama kaybı yeniden
ölçüldü (atama 1 · ustada 2; doğru değer 2 · 6). Düğme ayrımı, açık onay ve tekrar basma kilidi de gider. 294'ün kendi iptalleri `uis_istek`'e
yazılmaz → onlar için KR156 koruması yoktur.

## 5. Yetki etkisi

- 293 + 196 ile iş verme iptali YALNIZ **Yönetici** ya da **Üretim modülünde "kaydetme"** yetkisi olanlarca yapılır (`stk_yetki(array['uretim'], 'kaydetme')`).
- **YETKİ KAYBEDENLER:** Üretim kaydetmesi olmayıp fişler / stok / cari modüllerinden birinde kaydetme yetkisi olanlar. Eski yolda (283)
  iptali tam yapabiliyorlardı (`b3a_yazma_koru` + `alt_yaz` → `stk_yetki` fişler/stok/cari kabul eder).
- **YARIM YERİNE TEMİZ RET:** yalnız başka bir modülde yazma yetkisi olanlar — 283'te emir yazılıp atama silmesi reddediliyordu (YARIM),
  293'te hiçbir şey yazılmaz.
- Etkilenmeyen: Yönetici / üretim kaydetmesi olanlar; hiçbir yazma yetkisi olmayanlar; giriş kapalıysa herkes.
- **Yürürlük:** değişiklik kullanıcının cihazı 293'e geçince başlar; kapı 293 (§2 adım 4, zorunlu) eski kuralı tamamen kapatır.

**Yeniden gönderimde yetki (tur 2).** 9561fbb'deki işlev aynı istek kimliği ikinci kez gelince önceki sonucu yetki denetiminden ÖNCE
döndürüyordu (yeni yazma yok, ama okuma vardı). Ölçüm T11 önce (`I3-sonuc-197-t11-once.txt`): Ayşe'ye üretim kaydetme verildi → iptal
(istek X) → yetkisi kaldırıldı → X ile (c) Ayşe, (d) Ali (Yönetici, başka kullanıcı), (e) tanımsız hesap — üçü de önceki sonucu ALDI
(`tekrar: true`, emir / atama / miktar / personel). Yeni hâl (`196-is-verme-iptal-uygula.sql` tur 2):
- yetki HER çağrıda, önceki sonuca bakmadan önce;
- yetkisi kaldırılan AYNI kullanıcı → 42501 "bu yeniden gönderim reddedildi. İLK gönderim iptali YAPMIŞTI; bu yeniden gönderimde hiçbir
  kayıt değişmedi — listeyi yenileyin" (sonuç verisi yok);
- başka kullanıcı (yetkili olsa da) → **KR157** "istek kimliği başka bir kullanıcıya ait";
- başka yetkisiz hesap → olağan 42501 (önceki gönderimden söz etmez);
- yetkili aynı kullanıcı → ilk sonuç (`tekrar: true`) — yanıt kaybındaki yeniden gönderim AYNEN çalışır (T11 (b), ekran N3).
T11 sonra 5 / 5; sunucu takımı **40 / 0** (`I3-sonuc-196-sunucu.txt`). Hiçbir durumda kayıt değişmedi, defterde tek satır.

**Bilinen sınır (istemci değiştirilmedi):** yalnız şu dar pencerede 293'ün iletisi yanıltıcı olabilir — ilk gönderim sunucuda işlendi, yanıtı
kayboldu, istemci hemen (milisaniyeler içinde) AYNI istekle yeniden gönderdi ve TAM o arada kullanıcının üretim yetkisi kaldırıldı. 293
bunu "kesin ret" sayar; ileti başında "İş verme iptali yapılmadı —" der, ardından sunucunun "İLK gönderim iptali YAPMIŞTI … listeyi
yenileyin" metni gelir; günlüğe "reddedildi" yazılır, ekran yenilenene dek iş görünür. Veri doğrudur (iptal tek kez yapılmış). Bunu
istemcide düzeltmek (kesin retten sonra sunucuyu okumak) yeni aday numarası ister (293 / 294 terk, yeni düzen) — yapılmadı; karar sizin.
- Düğme yetkiye göre gizlenmez; yetkisiz basış "yapılmadı — hiçbir kayıt değişmedi" der (N9 ekran, T4 sunucu: önce / sonra AYNI).
- Canlıda kimin hangi sınıfta olduğu `196-yetki-etkisi-salt-okur.sql` ile ölçülür (çalıştırılmadı; sonuç kullanıcı adı içerir, depoya
  konmaz). Yetki kaybedenler için ya üretim kaydetme yetkisi verilir ya da kayıp kabul edilir — karar kullanıcınındır; burada
  varsayılmadı.

## 6. Canlı kabul testi (yazıldığında: hazır, ÇALIŞTIRILMADI — 8 Aralık'ta canlıda YAPILDI, sonuç §9)

**Önkoşul:** §2 adım 1–4 (güncel 196 kurulu, cihazlar 293'te, kapı 293; sürüm menüde / hata ekranında görülür). Test, Yönetici ya da üretim kaydetmesi
olan bir kullanıcıyla yapılır.

**Test kaydı (ayrı onay):** yalnız bu test için YENİ bir emir açılır — tek proses, beden dağılımlı, tamirsiz; bir personele iki kısmi
iş verilir (ör. 4 + 2), ikisi de teslim alınır. Önceki test emri (`<TEST-EMİR>`), siparişi (`<TEST-SİPARİŞ>`), atamaları (ATAMA-A, ATAMA-B)
ve hammadde varyantı (`<test-hammadde-varyantı>`) KULLANILMAZ, DÜZELTİLMEZ, GERİ YAZILMAZ. Silinmiş canlı atamalar yeniden yazılmaz.

**Ölçüm aracı:** `197-kabul-testi-salt-okur.sql` (yalnız SELECT; tek sonuç tablosu). Başındaki `emir_no` ve `proses` değiştirilir. 196
kurulu değilse "relation public.uis_istek does not exist" ile durur (bu da ölçüm: test başlamaz). Her adımın önce / sonra çıktısı saklanır
(kullanıcı / personel adı içerir; depoya konmaz).

| Adım | Ekranda | Sunucuda beklenen (197 sorgusu) | Planlama (Planlama → Proses → ilgili proses sekmesi) |
|---|---|---|---|
| **A0 başlangıç** | iki atama teslimli | `kontrol`: emir 1, işlev var, KR156 var · iki atama verildi + teslim · `kalan (sunucu)` basit kalan 0, açık iş 0 · `istek defteri` boş | emir listede YOK (kalan 0) |
| **A1 teslimi geri al** (küçük kısmi atamanın satırındaki "Teslimi geri al") | ileti "… teslim alma işlemi geri alındı" | **atama KORUNUR:** aynı kimlik sunucuda, verildi true, teslim false · basit kalan 0 · açık iş = o atamanın miktarı · ÜRT fişi iptal (1 iptal) · `silinen arşivi`nde bu atama YOK | emir listede YOK (kalan 0; iş ustada) |
| **A2 iş vermeyi iptal et** ("İş vermeyi iptal et" → onay paneli) | panel personel, proses, miktar (beden), malzeme notunu ve "Atama silinir; N adet yeniden dağıtılabilir" yazar; "Vazgeç" de denenebilir (hiçbir şey değişmemeli); sonra "Evet, iş vermeyi iptal et" → ileti "… iş verme iptal edildi (…) — sunucuda tek işlemde yapıldı" | — | — |
| **A3 sonra** | iş satırı kalkar, iptal / teslim düğmesi yok | atama yok, `silinen arşivi`nde 1 DELETE (verildi true, teslim false) · `istek defteri`nde 1 iptal (kullanıcı, zaman, atama, miktar) · adım verildiMi false · **basit kalan = iptal edilen miktar**, açık iş 0 · fiş, stok, rezervasyon A1'e göre DEĞİŞMEZ | **emir listede, kalan = iptal edilen miktar, açık iş 0** — sunucudaki basit kalanla AYNI olmalı |

**Kabul ölçütü:** A1'de atama korunur; A3'te sunucu tek iptal izi + tek arşiv satırı, kalan = iptal edilen miktar, Planlama kalanı
sunucuyla aynı, açık iş 0; stok / fiş / rezervasyon A1'e göre aynı. Herhangi biri farklıysa test "geçmedi" yazılır, fark olduğu gibi
kaydedilir; beklenti değiştirilmez, veri düzeltilmez.

**Bilinen sınır:** sorgudaki "basit kalan" = emir adedi − o prosesteki tamirsiz atamalar; Planlama (274 `prosesAdimKalani`) beden beden
ve tamir payıyla hesaplar. Beden dağılımlı, tamirsiz test emrinde ikisi aynı olmalı; çok prosesli / tamirli emirde farklı olabilir — o yüzden
test emri basit tutulur.

**Tamir işi iptali (canlıda da yapılacak; tur 2):** test emrinde (ya da ayrı bir YENİ test emrinde) bütün olağan işler teslim alınmışken
1 adetlik bir tamir işi verilir; "İş vermeyi iptal et" → onay → Evet. Beklenen (197 sorgusu): tamir ataması yok, `silinen arşivi`nde ve
`istek defteri`nde 1'er satır (tamir ataması); emir aşaması **Tamamlandı**, stoğa true, adım tamamlandiMi true; basit kalan **değişmez**
(tamir kalanı saymaz), açık iş 1 → 0; olağan atamalar ve fişler aynı; Planlama kalanı = sorgunun basit kalanı. Adım `verildiMi` **false**
olur — 283 istemcisinin yerel kuralıyla aynı (aşağıda); bu bir sapma sayılmaz.

### Yerel kabul provası (8 Aralık; son hâl `I3-sonuc-197-kabul-provasi-293.txt`)

Yerel PG + Chromium, istemci 1.744.293 + **güncel 196** + **kapı 1.744.293**. Her adımda canlıda çalıştırılacak
`197-kabul-testi-salt-okur.sql` BİREBİR (yalnız emir no / proses yerine konarak) çalıştırıldı; çıktısı ayrıştırılıp senaryonun
TANIMINDAN yazılmış beklentilerle alan alan karşılaştırıldı (emir sayısı, işlev, KR156, aşama, stoğa, adım verildi / tamamlandı, atama
listesi — miktar / verildi / teslim / tamir —, basit kalan, açık iş, teslim alınan, istek defteri, arşiv, fiş geçerli / iptal, açık
rezervasyon) + Proses Planlama ekranındaki kalan = sorgunun basit kalanı.

| Adım | 197 sorgusu | Sunucu / ekran özeti | Proses Planlama (Üretim) |
|---|---|---|---|
| A0 başlangıç | **15 / 15** | atamalar 4 + 2 teslimli · kalan 0 · açık iş 0 · ÜRT 2 / 0 | listede YOK (= 0) |
| A1 teslim geri alındı | **15 / 15** | kısmi atama (2) KORUNDU: verildi, teslimsiz · açık iş 2 · ÜRT 1 geçerli / 1 iptal · arşivde yok | listede YOK (= 0) |
| A2 iptal onayı | — | panel: personel, proses, "2 adet (40: 2)", malzeme notu, "Atama silinir; 2 adet yeniden dağıtılabilir" → Evet · tek `POST rpc/is_verme_iptal` | — |
| A3 iptal sonrası | **15 / 15** | atama 4 kaldı · adım verildiMi false · basit kalan **2** · açık iş 0 · defterde 1 · arşivde 1 · fiş / stok / rezervasyon A1 ile aynı | kalan **2** · açık iş 0 |
| T0 açık tamir işi | **16 / 16** | 4 + 2 teslimli + tamir 1 verilmiş · aşama Üretim · açık iş 1 | listede YOK (= 0) |
| T1 tamir iptali sonrası | **16 / 16** | tamir ataması yok · Tamamlandı · stoğa true · adım tamamlandı, verildiMi false · açık iş 0 · defterde 1 · arşivde 1 · ÜRT 2 / 0 | listede YOK (= 0) |

Aynı koşuda: **N3** (yanıt kaybı → aynı istekle yeniden gönderim, güncel 196'da da ilk sonuç döndü; iptal tek kez) tutarlı; **N9**
(yetkisiz) sunucuda hiçbir şey değişmedi. Toplam **77 denetim geçti · 0 kaldı**. Kapı 293'te 283 istemcisi: teslim geri alma AT001,
sunucuda değişiklik yok (`I3-sonuc-197-kapi-293-istemci-283.txt`).

**İlk koşu (şeffaflık; `I3-sonuc-197-kabul-ilk-kosu.txt`, 9561fbb'deki 196, kapı yok):** KP 45 / 45; KPT'de 2 KALDI:
1. T0 "atamalar": beklenen nesnenin yazılış sırası farklıydı (değerler aynı) — karşılaştırma kimliğe göre sıralı yapıldı.
2. T1 "adimVerildi": beklenti "true" yazılmıştı, ölçülen **false**. Kaynak: tamir iptali adımın `verildiMi`'sini false yazar — 283'ün
   yerel iptal yolu da aynı (`{ ...p, atamalar, verildiMi: false }`, ardından 079 `tamirGeriAlinincaDurum` yalnız tamamlandı işaretler);
   196 aynı kuralı sunucuda uygular. Adım düzeyinde `verildiMi` okuyan her yer (080, 090, 100, 300, 310) önce `tamamlandiMi`'ye bakıyor →
   tamamlanmış adımda etkisiz; Planlama kalanı 0. Beklenti bu kurala göre düzeltildi; davranış değiştirilmedi. Bu, I3 FARK değildir
   (I3 FARK'ın beklentisine dokunulmadı).

## 7. Kanıtlar ve regresyon

- 9561fbb (önceki tur): ekran 292 ↔ 293 N1–N9 · yap temiz · kosu 280 AYNI · birim temiz (`I3-sonuc-196-{once-292,sonra-293}.txt`).
- Tur 1 (30445bc): 294 geri dönüşü — 283 kodu + 196 ve + olağan geri alma (I3K, I3C150; `I3-sonuc-197-geri-donus-294-*.txt`).
- Tur 2 (bu commit):
  - sunucu takımı güncel 196 ile **40 / 0** (35 eski + T11 5) — `I3-sonuc-196-sunucu.txt`; T11 eski 196 ile 2 / 5 (açığın kanıtı) —
    `I3-sonuc-197-t11-once.txt`;
  - ekran KP / KPT / N3 / N9 güncel 196 + kapı 293 ile **77 / 0** — `I3-sonuc-197-kabul-provasi-293.txt`; ilk koşu
    `I3-sonuc-197-kabul-ilk-kosu.txt`;
  - kapı 293'te 283 istemcisi — `I3-sonuc-197-kapi-293-istemci-283.txt`;
  - `197-kapi-293-uygula.sql` dört durumda (196 yok / eski 196 / güncel 196 + kapı 283 / kapı zaten 293) yerel kopyada sınandı: yalnız
    üçüncüde kapıyı değiştirdi;
  - `birim-surum-sirasi` 0 kaldı; birim testleri temiz.
- `src/` DEĞİŞMEDİ → tam koşu (kosu.sh) ve yap.sh yeniden yapılmadı (değişmeyen kod yeniden sınanmaz; 293 / 294 HTML'leri aynı bayt).
- 294 geri dönüş ölçümü (283 kodu + 196) tur 2'de yeniden koşulmadı: 283 kodu `is_verme_iptal`'i çağırmaz; değişen yalnız o işlev, KR156
  tetikleyicisi ve defter aynı.

## 8. Sınırlar (açık)

- ~~Canlıda hiçbir şey kurulmadı / ölçülmedi; kabul testi canlıda yapılmadı.~~ 8 Aralık: kuruldu ve kabul testi yapıldı (§9). Aşağıdaki
  sınırlar o testle kapanmadı (test onları sınamadı).
- Kapı 293 (zorunlu adım 4) uygulanana dek 283 cihazları iki istekli yolu kullanır: YARIM riski ve I3 kusuru o cihazlarda sürer; onların
  iptalleri KR156 korumasının dışında. Kapı 293'ten önce cihazdaki bekleyen kayıtların boşaltıldığı yalnız cihaz ekranından (Kayıt
  Durumu) görülür; sunucudan ölçülemez.
- Yeniden gönderim + o anda yetki kaldırma dar penceresinde 293'ün iletisi yanıltıcı (§5 bilinen sınır); istemci değiştirilmedi.
- B4 (KR030) bayat teslimi canlıda reddediyor varsayımı bu iş için yeniden doğrulanmadı; B4'süz + 196 bileşimi ölçülmedi.
- 196 §6'daki açık maddeler (N4, N8B, çevrimdışı kilit tam HTML'de, yetkisiz ret iletisi / günlük `kod`) geçerli.
- B2 açık; K3 işe dönüş onaylı değil ve önerilmez; ambalaj (#93) bekliyor.

## 9. Canlı kabul testi — kapanış kaydı (8 Aralık 2026)

- **Önkoşullar canlıda:** 196 güncel hâl kurulu (198 §7), `surum.json` 1.744.293 (198 §8), kullanılacak üç cihaz 293'te ve bekleyen /
  inceleme 0 (198 §8.1), kapı 1.744.293 (198 §9).
- **Test:** §6'daki gibi, ama 198e §h'deki son taslakla. Yeni TEST kartları ("Test Kabul 293" mamul + hammadde), 10 m açılış, sıfır fiyatlı
  TEST siparişi, yeni emir, tek proses (Kesim), ücretsiz işçilik, 4 + 2 iş. Eski test kayıtları kullanılmadı, değiştirilmedi.
- **Sonuç (§6 ölçütü):** A1 teslim geri alma, A2 Vazgeç, A3 "İş vermeyi iptal et › Evet" arasında hammadde (4), rezervasyon (6 / 6),
  mamul (2 / 2) ve ÜRT fişleri (001 geçerli, 002 iptal) AYNI. A2 sunucuya hiçbir şey yazmadı. A3'te yalnız atama (arşive alındı), adım
  işareti, kalan (2; Proses Planlama ekranı da 2), istek defteri (1), arşiv (1) ve günlük ("sonuç tamam") değişti. Defter ve arşiv satırı
  aynı saniyede yazıldı, tek işlemle uyumlu.
- **Kapanış (K2):** 4 çiftin teslimi geri alındı → üretim silindi → sipariş çöpe. Son: hammadde 10, mamul 0 / 0, rezervasyon / emir /
  sipariş kalemi 0.
- **Notlar (ölçütü etkilemez):** N1 teslim geri alma iletisi "işçilik geri alındı" diyor, ücretsizde de (D-İ1 kanıtı). N2 A1'de günlükte
  emir numaralı geri alma satırı çıkmadı. N3 iptal sonrası adım işareti false: tanımlı davranış, fazla dağıtım yok; Proses özeti "Henüz verilmedi" = D-N3 düşük gösterim eksikliği (198 §11.2). N4 günlük / sunucu saniye
  farkı. N5 personeldeki malzeme miktarı gösterilmiyor (AÇIK-M1).
- **Kalan test kayıtları:** iki kart, MNL açılış fişi, iki iptal ÜRT fişi, TEST müşteri carisi, çöpteki sipariş. Temizlik ayrı onay.
- **Bu kayıt ne değildir:** üretime dönüş kararı değil; "canlı tamamlandı / tam güvenli" değil. §8'deki sınırlar (yeniden gönderim + yetki
  kaldırma penceresi = AÇIK-İ1, B4'süz bileşim, 196 §6 açık maddeleri) bu testle sınanmadı.
- **Kapanış (kullanıcı, 8 Aralık):** I3 düzeltmesinin canlı kabulü TAMAMLANDI. Bu, öteki eksiklerin kabulü değildir. Kullanım sınırları
  (yalnız kontrol edilmiş 293 cihazları; AÇIK-M1 bitene dek personeldeki malzeme için ayrı miktar / iade defteri; B2 bitmeden dar yetkili
  kullanıcı yok; ilk gerçek işlemlerde stok / cari kontrolü, yanıltıcı iletiye dayanıp yeniden kayıt yok): `198-196-KURULUM-DOGRULAMA.md` §12.
  Üretime dönüş ayrı açık karar.

