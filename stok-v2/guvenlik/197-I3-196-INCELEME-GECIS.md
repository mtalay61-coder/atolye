# 197 — I3 / 196 inceleme paketi: aday, geri dönüş, kurulum sırası, yetki etkisi, canlı kabul testi (8 Aralık)

Kullanıcı (8 Aralık): "9561fbb için kod, 196 kurulum/geri alma dosyaları ve kanıtları incelemeye sun. Aday HTML'in tam hash'ini, mevcut
canlı 283 kodundan üretilmiş ve 293'ten yüksek numaralı geri dönüşü, kurulum sırasını ve yetki etkisini tek raporda topla. 293, 196
olmadan iptali durduruyor; bu davranışı geçiş planında belirt. Olağan geri dönüşte KR156 ve sunucu defteri korunsun. Canlı kabul testi
hazırla … Önceki test kayıtlarını geri yazma. Onay gelmeden birleştirme, yayın veya SQL kurulumu yapma."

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
| `atolye-erp-v1.744.292.html` | derlendi, hiç yayınlanmadı → **terk** (dalda kalır) | `880a9fc1cf1db6ed42fd8c9f9a28ee457b775f8d52218a3af168c7778451a05c` |
| `196-is-verme-iptal-uygula.sql` | kurulum | `6d6223d89c2900338852eed7ea0be057226150d1f450075b47fe74bc85b8f40c` |
| `196-is-verme-iptal-geri-al.sql` | olağan geri alma (yalnız işlev) | `c8d74d014be75d7d590b20690d5bcec9f73c81688a64de706bdaab16574f4ccb` |
| `196-is-verme-iptal-koruma-kaldir.sql` | AYRI KARAR, olağan geri dönüş adımı DEĞİL | `8b4d904b1bdc131ea12f682ddaced3800768e02223e6ec7663215dfd1cfb154d` |
| `196-yetki-etkisi-salt-okur.sql` | salt okur (kim etkilenir) | `7ff9ad49c0fbd071d15b6ea16c6ed6d766a1f5ccdfae24704e80acda6891d231` |
| `197-kabul-testi-salt-okur.sql` | salt okur (kabul testi anlık görüntüsü) | `8fe8cfd0275be9d7eb2cefcf22a6a17fa295b385813a7fe70eabdc06dccb4e62` |

(Geri al ve koruma kaldır dosyalarında bu turda YALNIZ yorum satırları değişti: geri dönüş istemcisi 292 yerine 294 = 283 kodu. Kod satırı
aynı.) Bütün SQL dosyaları SQL Editor kuralına uyar: düz çift-dolar gövde, iç içe yok; geri al / koruma kaldır / iki salt okur dosyada dolar
işareti hiç yok.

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
- Eşik 0a 186 / 4a 283 yerinde. **5a = 293 isteğe bağlı** (§2 adım 4). 294 > 293 → kapı 293'te olsa da geri dönüş AT001'e takılmaz;
  kapı geri dönüşte İNDİRİLMEZ.

## 2. Kurulum sırası (her adım ayrı onay)

| Adım | Ne | Önkoşul / ölçüt | Bu adımda geri dönüş |
|---|---|---|---|
| **0** | Salt okur ön tarama: `196-yetki-etkisi-salt-okur.sql` (kim yetki kaybeder), `181-yayin-oncesi-cihaz-kapi-salt-okur.sql` (cihaz sürümleri), `select veri from public.surum;` (bulut sürüm kaydı geri dönüşten yüksek olmamalı) | doğru proje; yetki kaybedenler kullanıcıya bildirildi / yetki kararı verildi | — |
| **1** | **196 kurulumu** `196-is-verme-iptal-uygula.sql` (SQL Editor, tek işlem) | 283 cihazlar etkilenmez: işlevi çağırmaz, eski iki istekli yolu kullanır; KR156 yalnız `uis_istek`'teki (boş) kimlikleri korur. **Ölçüldü:** 283 kodu + 196 kurulu → I3K atama 2 · ustada 6, I3C150 atama 1 · ustada 2 (eski yol çalışır, I3 kusuru da aynen sürer) | `196-is-verme-iptal-geri-al.sql` (istemci zaten 283) |
| **2** | `surum.json` → **1.744.293** | 196 kurulu (adım 1). **293, 196 OLMADAN iş verme iptalini DURDURUR** (§3) — sıra tersine çevrilmez | `surum.json` → 294 |
| **3** | Cihazların 293'e geçmesi | `181` ile cihaz sürümleri ölçülür; geçmemiş cihaz eski iki istekli yolu kullanmaya devam eder (YARIM riski ve 196 korumasının dışında) | `surum.json` → 294 |
| **4** | (İsteğe bağlı, ayrı karar) kapı `min_istemci_surum = '1.744.293'` | 181'de 293 altı yazan cihaz yok. Kazancı: 283 cihazlarının iki istekli iptal yolu kapanır. Bedeli: 293 altı her cihaz HER yazmada AT001 alır | kapı indirilmez; `surum.json` → 294 (294 > 293) |
| **5** | Canlı kabul testi (§6) | YENİ test emri (önceki test kayıtları kullanılmaz, geri yazılmaz); test kaydı açmak ayrı onay | — |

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
- **Yürürlük cihaz başınadır:** değişiklik kullanıcının cihazı 293'e geçince başlar. Kapı 283'te kaldıkça 283'teki cihaz eski kuralla
  (ve eski YARIM riskiyle) iptal edebilir; kapı 293'e çekilince bu kapanır.
- Düğme yetkiye göre gizlenmez; yetkisiz basış "yapılmadı — hiçbir kayıt değişmedi" der (N9 ekran, T4 sunucu: önce / sonra AYNI).
- Canlıda kimin hangi sınıfta olduğu `196-yetki-etkisi-salt-okur.sql` ile ölçülür (çalıştırılmadı; sonuç kullanıcı adı içerir, depoya
  konmaz). Yetki kaybedenler için ya üretim kaydetme yetkisi verilir ya da kayıp kabul edilir — karar kullanıcınındır; burada
  varsayılmadı.

## 6. Canlı kabul testi (hazır; ÇALIŞTIRILMADI — her adım ayrı onay)

**Önkoşul:** §2 adım 1–2 (196 kurulu, test cihazı 293'te; sürüm menüde / hata ekranında görülür). Test, Yönetici ya da üretim kaydetmesi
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

### Yerel kabul provası (8 Aralık; `I3-sonuc-197-kabul-provasi-293.txt`)

Yerel PG + Chromium, istemci 1.744.293 + 196, aynı adımlar (senaryo `KP`, `test/inceleme/claude-i3-atama-kaybi.js`). Bu senaryoda otomatik
denetim sayacı yok — gözlem kaydıdır, "geçti" sayılmaz:

| Adım | Sunucu | Proses Planlama (Üretim) |
|---|---|---|
| A0 | atamalar 4 + 2 teslimli · kalan 0 · ustada 0 · stok Σ 23 · işçilik Σ 30 · ÜRT 2 / 0 | listede YOK |
| A1 | kısmi atama (2) KORUNDU: verildi, teslimsiz · kalan 0 · ustada 2 · stok Σ 21 · işçilik Σ 20 · ÜRT 1 geçerli / 1 iptal | listede YOK |
| A2 | onay paneli: personel, proses, "2 adet (40: 2)", "bu işe kayıtlı malzeme yok", "önceki kısmi teslimde stoktan düşülmüş malzeme … geri DÖNMEZ", "Atama silinir; 2 adet yeniden dağıtılabilir" → Evet · tek istek `POST rpc/is_verme_iptal` | — |
| A3 | atama 4 kaldı · adım verildiMi false · kalan **2** · ustada 0 · stok / işçilik / ÜRT A1 ile aynı · istek defterinde 1 iptal · arşivde 1 atama silmesi · günlük "İş verme iptal edildi … · sonuç tamam" | kalan **2** · açık iş 0 |

Sunucu kalanı (2) ile Planlama kalanı (2) yerelde eşleşti. `197-kabul-testi-salt-okur.sql` yerel kopyada sınandı: 196 kurulu A0 durumunda
beklenen satırları verdi (emir 1, işlev ve KR156 var, iki atama, basit kalan 0, iki ÜRT fişi, rezervasyon, günlük); 196'sız veritabanında
beklenen hatayla durdu. Sorgu A3 (iptal sonrası) durumunda ayrıca çalıştırılmadı; A3 sunucu değerleri KP'nin ölçüm sorgusundan
(aynı kalan formülü) alınmıştır.

## 7. Kanıtlar ve regresyon

- 9561fbb (önceki tur): sunucu takımı 35 / 0 · ekran 292 ↔ 293 N1–N9 · yap temiz · kosu 280 AYNI · birim temiz
  (`I3-sonuc-196-{once-292,sonra-293,sunucu}.txt`, 196 §3–5).
- Bu tur: kabul provası KP (293 + 196); geri dönüş 283 kodu + 196 ve + olağan geri alma (I3K, I3C150) — üç yeni maskeli çıktı
  `test/inceleme/I3-sonuc-197-*.txt`; `birim-surum-sirasi` 0 kaldı. Uygulama kodu (`src/`) bu turda DEĞİŞMEDİ → tam koşu yeniden
  yapılmadı (değişmeyen kod yeniden sınanmaz); değişenler: sürüm tablosu testi, inceleme betiği (GERIAL196 + KP), belgeler, 294 HTML,
  197 salt okur SQL, 196 geri al / koruma kaldır yorumları.

## 8. Sınırlar (açık)

- Canlıda hiçbir şey kurulmadı / ölçülmedi; kabul testi canlıda yapılmadı.
- 283 cihazları kapı 293'e çekilene dek iki istekli yolu kullanır: YARIM riski ve I3 kusuru o cihazlarda sürer; onların iptalleri KR156
  korumasının dışında.
- B4 (KR030) bayat teslimi canlıda reddediyor varsayımı bu iş için yeniden doğrulanmadı; B4'süz + 196 bileşimi ölçülmedi.
- 196 §6'daki açık maddeler (N4, N8B, çevrimdışı kilit tam HTML'de, yetkisiz ret iletisi / günlük `kod`) geçerli.
- B2 açık; K3 işe dönüş onaylı değil ve önerilmez; ambalaj (#93) bekliyor.
