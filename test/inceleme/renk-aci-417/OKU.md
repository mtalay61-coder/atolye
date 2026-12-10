# Renk açı fotoğrafları — bekleyen yazma düzeltmesi: aday 1.744.417 / geri dönüş 1.744.418 (9 Aralık)

Önceki hâl: `test/inceleme/renk-aci-401/OKU.md` (aday 401 / geri dönüş 402, commit `e5d794d`, PR #421 taslak). Bu klasör, PR #421
incelemesinde istenen şu üç işi ve kanıtlarını tutar:

1. **İlk yazma isteği sunucuda beklerken doğrulama okumasının önce döndüğü durum** hem ekleme hem silme için gerçek PostgreSQL
   kilidiyle sınandı. 401 bu durumda yanlış olarak kesin sonuç bildiriyordu ("ulaşmadı / kaydedilmedi", silmede "fotoğraf duruyor").
   417'de kesin ret kanıtı yoksa ekran "**şu an görünmüyor / görünüyor — sonuç belirsiz**" der. Geciken işlem bitince ekran
   kendiliğinden doğru sonuca geçer. **İkinci kayıt oluşmaz.**
2. **Okuma erişimi (9 Aralık KARAR: ana fotoğrafla aynı kural; yazma / silme genişlemez; bugünkü SQL okumada uyumlu, vitrinde fark var — `OKUMA-ERISIMI-ONERI.md`).** Önceki not: Katalogda açı fotoğrafı görmesi gereken kullanıcıları hesaba katan öneri ve listede
   olmayan hesabın ayrı değerlendirmesi `OKUMA-ERISIMI-ONERI.md`'de.
3. Yeni ölçümler bu klasöre kaydedildi (§5).

Canlı SQL çalıştırılmadı. Birleştirme, `surum.json` ve etkinleştirme yapılmadı. Commit'li 401 / 402 HTML'leri değiştirilmedi.

## 1. Sorun: doğrulama okuması neden karar veremez

401, yazmanın yanıtı kaybolunca satırı kimliğiyle okuyordu. Satır yoksa "ulaşmadı (doğrulandı), kaydedilmedi" diyordu. Bu yanlış,
çünkü yazma ve okuma sunucuda farklı kilitlerde bekler:

- **Ekleme:** satır kuralı tetikleyicisi (`urg_satir_koru`) her eklemede `pg_advisory_xact_lock(hashtext('urg|' || urun_id || '|' ||
  renk_anahtar))` alır. Aynı renge eşzamanlı bir yazma varsa yeni POST bu kilitte bekler. SELECT bu kilidi istemez, beklemez.
- **Silme:** DELETE satır kilidinde (başka bir işlem satırı `FOR UPDATE` tutuyorsa) bekler. SELECT beklemez, satırı hâlâ görür.

Yani okuma, bekleyen yazmadan **önce** dönebilir. "Satır yok" ya da "satır var" o anın görüntüsüdür; yazmanın başarısız olduğunu
kanıtlamaz. Ekran sınamasının D aşaması bunu gerçek kilitle yeniden üretir (§3).

## 2. Ne değişti (`src/116-renk-aci-gorsel.jsx`)

**Kural:** doğrulama okuması YALNIZ olumlu sonucu kanıtlar.
- Ekleme: satır göründü → kaydedildi (doğrulandı).
- Silme: satır yok → silindi (doğrulandı).

**Kesin ret** yalnız sunucunun kodlu yanıtıdır (yetki `42501`, 5 sınırı `23514` gibi; `agHatasi` / `agGecidi` dışındaki her şey).
`23505` ancak çakışan satır bizim kimliğimiz değilse kesin rettir (aynı adı başka bir satır tutuyor). Kalan her durum "sonuç
belirsiz"dir.

| Durum | 401 ekranı | 417 ekranı |
|---|---|---|
| Ekleme, okuma satırı GÖRMEDİ | "ulaşmadı — sunucuda bu kayıt yok (doğrulandı), kaydedilmedi" | `Sonuç belirsiz: "X" şu an sunucuda görünmüyor, ama kesin bir ret yanıtı da gelmedi — istek sunucuya ulaşmamış olabilir ya da hâlâ işleniyor olabilir. Sunucu arka planda yeniden denetleniyor; kayıt belirirse burada kendiliğinden görünür. "Yeniden gönder" aynı kaydı gönderir, çift kayıt oluşmaz.` + bekleyen kart |
| Ekleme, okuma satırı GÖRDÜ | kaydedildi (doğrulandı) | aynı |
| Ekleme, okuma da düştü | sonuç belirsiz | sonuç belirsiz + bekleyen kart |
| Silme, okuma satırı GÖRDÜ | "silme ulaşmadı — fotoğraf sunucuda duruyor (doğrulandı)" | `Sonuç belirsiz: "X" şu an sunucuda görünüyor, ama kesin bir ret yanıtı da gelmedi — silme sunucuya ulaşmamış olabilir ya da hâlâ işleniyor olabilir. Sunucu arka planda yeniden denetleniyor; silme gerçekleşirse fotoğraf buradan kendiliğinden kalkar.` + karede "silme sonucu belirsiz" işareti |
| Silme, okuma satırı GÖRMEDİ | silindi (doğrulandı) | aynı |
| Ağ tamamen yok | "Sunucuya ulaşılamadı" | `Sunucuya ulaşılamadı — sonuç belirsiz. Bağlantıyı kontrol edin; liste yenilenince gerçek durum görünür.` |

**Bekleyen işlem ve arka plan denetimi:**
- Sonucu belirsiz kalan yazma bellekte bir **bekleyen kayıt** olur (`_renkAci.belirsiz`, satır kimliğiyle). Bekleyen yazma defterine
  (yerel depo) YAZILMAZ; önceki kullanıcı kararı aynen.
- Arka planda satır kimliğiyle yeniden okunur: 2 / 5 / 15 / 30 / 60 sn sonra. Olumlu kanıt gelince çözülür ve duyurulur:
  - ekleme: `"X" sunucuda göründü — geciken gönderim kaydedilmiş (sunucudan doğrulandı; tek kayıt).`
  - silme: `"X" sunucudan silinmiş — geciken silme gerçekleşti (sunucudan doğrulandı).`
- Aralıklar bitince kart "**hâlâ görünmüyor — sonuç belirsiz**" (silmede "hâlâ görünüyor") olur. Ret varsayılmaz.
- Liste her yüklenişinde (pencere açılışı dahil) bekleyenler sunucuyla uzlaştırılır (`renkAciBelirsizUzlastir`).
- Bekleyen kartta iki düğme:
  - **Yeniden gönder:** AYNI kimlik ve AYNI gövdeyle gönderir.
  - **Vazgeç:** yalnız takibi bırakır, sunucuya bir şey göndermez. Metin: `"X" takibi bırakıldı. Gönderim sunucuya ulaştıysa kayıt
    liste yenilenince görünür.`
- Bekleyen eklemeler 5 sınırında sayılır ve sabit açı listesinden düşer; böylece aynı açıya ikinci bir kimlikle ekleme önerilmez.
- Aynı adla elle yeni ekleme istemcide durdurulur: `"X" için önceki gönderimin sonucu henüz belli değil — kartındaki "Yeniden
  gönder" düğmesini kullanın …`.

Korunanlar: çevrimdışı kilit, yazma kapısı, bekleyen yazma defteri — değişmedi.

### Neden ikinci kayıt oluşmaz

1. **Aynı kimlik:** satır kimliği (`urg-…`) istemcide bir kez üretilir. Otomatik yeniden denemeler ve "Yeniden gönder" aynı kimliği
   gönderir. İlk istek işlendiyse sonraki birincil anahtardan `23505` alır; istemci kimliği okur, satırı bulur, "kaydedildi" der.
2. **Aynı ad, yeni kimlik:** istemci, bekleyen bir eklemenin adıyla yeni ekleme açmaz (D4). İstemci atlatılsa (başka cihaz, eski
   istemci) sunucudaki tekil indeks `urg_tek_aci (urun_id, renk_anahtar, lower(btrim(aci)))` ikinci satırı reddeder (D4: `409
   23505 urg_tek_aci`, atlatma satırı 0).
3. **Silme iki kez:** ikinci DELETE 0 satır döndürür; hata sayılmaz, "sunucuda artık yok" denir. Arşivde (`silinen_arsiv`) tek kayıt
   (D5).

## 3. Sınama: ilk yazma sunucuda bekler (`test/ekran/ekran-renk-aci.js`, D aşaması)

Gerçek PostgreSQL + gerçek tetikleyiciler + gerçek uygulama paketi (Chromium). Sunucu **gerçekten bekletilir**: ayrı bir veritabanı
oturumu kilidi tutar.
- eklemede: aynı `renk_anahtar` için danışma kilidi
- silmede: satırda `FOR UPDATE`

İlk yazma köprüde sunucuya verilir ve orada kilitte bekler; cihaza yanıtı "bağlantı koptu" olarak düşer. Otomatik yeniden denemeler de
düşer. Doğrulama okuması (GET) geçer ve önce döner. `pg_locks` ile bekleyen istek sayısı ölçülür.

| | Ne yapıldı | Ölçülen |
|---|---|---|
| D1 | "Arkadan" eklenir; ilk POST danışma kilidinde | sunucuda bekleyen 1; ekran `Sonuç belirsiz: … şu an sunucuda görünmüyor`; "kaydedilmedi / ulaşmadı" YOK; kart `denetleniyor`; sunucu 0 satır |
| D1 | kilit bırakılır | geciken POST **201**; arka plan denetimi satırı bulur, kare kendiliğinden görünür, bilgi `geciken gönderim kaydedilmiş`; sunucu **1** satır |
| D2 | "Üstten": denetim aralıkları biter | kart `hâlâ görünmüyor — sonuç belirsiz`; sunucu 0 |
| D2 | ilk POST hâlâ bekliyorken "Yeniden gönder" | sunucuda bekleyen **2** istek (aynı kilit), 0 satır |
| D2 | kilit bırakılır | sunucuda biten POST'lar sırayla `201`, `409 23505` (aynı kimlik); ekran `kaydedildi (doğrulandı; tek kayıt)`; sunucu **1** satır |
| D3 | "Yandan" silinir; ilk DELETE satır kilidinde | sunucuda bekleyen 1; ekran `Sonuç belirsiz: … şu an sunucuda görünüyor`; "duruyor / silinmedi" YOK; karede işaret |
| D3 | kilit bırakılır (commit) | geciken DELETE **200**; kare kendiliğinden kalkar; bilgi `geciken silme gerçekleşti`; arşivde **1** |
| D4 | "Alttan" bekliyorken aynı adla yeni ekleme | istemci durdurur (`önceki gönderimin sonucu henüz belli değil`) |
| D4 | istemci atlatılır: aynı oturum başlıkları, YENİ kimlik, doğrudan sunucuya | sunucuda bekleyen 2; kilit bırakılınca ilk istek **201**, atlatma **409 23505 urg_tek_aci**; atlatma satırı 0; sunucu **1** satır |
| D5 | "Arkadan" silinir, denetim biter | kart `hâlâ görünüyor`; sunucuda duruyor |
| D5 | ilk DELETE hâlâ bekliyorken yeniden silinir | sunucuda bekleyen **2** (ilki `transactionid`, ikincisi `tuple` kilidinde); commit → ilk **200**, ikincisi 0 satır → `sunucuda artık yok`; arşivde **1** |
| D6 | son durum | her açıdan en fazla 1 satır (`cift: 0`); sunucuda `Önden, Üstten, Alttan`; bekleyen yazma defterinde bu tablo yok |

Ekran görüntüleri (`olcum/goruntu/`):
- `ekran-D1-ekleme-bekliyor.png`
- `ekran-D1-ekleme-tamamlandi.png`
- `ekran-D2-yeniden-gonder-bekliyor.png`
- `ekran-D3-silme-bekliyor.png`
- `ekran-D3-silme-tamamlandi.png`
- `ekran-C2-sonuc-belirsiz.png`

C aşaması (yanıt kaybı) 417 iletileriyle güncellendi:
- C4: ekleme sunucuya hiç ulaşmadığında da artık "kaydedilmedi" denmez. Okuma bunu ulaşmamış yazmadan ayıramaz; ekran "şu an
  görünmüyor — sonuç belirsiz" der ve kart bekler.
- C7: aynı mantık silme için.

**Sınama düzeltmesi (ürün kodu değil):** ilk koşuda D3 (o zamanki numarasıyla) sonsuza kadar bekledi. O anda 4 açı + 1 bekleyen = 5
olduğundan ekleme düğmesi doğru biçimde kapalıydı. Sınama ise olmayan dosya girişini bekliyordu. Silme adımı öne alındı (şimdiki D3).
Dosya girişine 10 sn zaman aşımı kondu ki bir daha sessizce asılmasın. İkinci düzeltme: aynı satıra ikinci DELETE `tuple` kilidinde
bekler, `transactionid`'de değil; sayaç ikisini de sayar.

## 4. Okuma erişimi (KARAR 9 Aralık: ana fotoğrafla aynı — öneri B uygulanmayacak; karşılaştırma `OKUMA-ERISIMI-ONERI.md` başında)

`OKUMA-ERISIMI-ONERI.md`, taslak `okuma-oneri-taslak.sql` (UYGULANMADI), betik `okuma-oneri-sinama.sh`, çıktı
`okuma-oneri-cikti.txt`.

Önerilen seçenek **B**: okuma, kullanıcı listesinde olan ve pasif olmayan hesaba açık. Giriş sistemi bilerek kapalıysa herkese açık.
- Katalogu açabilen her etkin kullanıcı (satış, üretim dahil; rol aranmaz) görmeye devam eder.
- Pasif ve listede olmayan hesap bu tablodan okuyamaz (ölçüldü: A'da 1 satır, B'de 0).
- Sınır: listede olmayan hesap `urunler`'i (ana renk fotoğrafı dahil) yine okur. Bu `rls-kimlik.sql` düzeyinde ayrı bir karar.
- Seçenekten bağımsız salt okur bir kontrol önerilir: canlıda Auth kaydının (sign-up) kapalı olduğunun doğrulanması.

## 5. Ölçümler ve dosyalar

| Dosya | İçerik |
|---|---|
| `ekran-renk-aci.txt` | ekran sınaması A–D, maskeli: **46 geçti, 0 kaldı** |
| `okuma-oneri-cikti.txt` | okuma erişimi A / B ölçümü, maskeli |
| `yap-417.txt`, `yap-418.txt` | derleme çıktıları, maskeli (bütün denetimler temiz) |
| `fark-370-418.diff` | 370 ↔ 418 HTML farkı: 9 değişen satır (yalnız sürüm alanları) |
| `kosu-417.txt` | tam koşu, maskeli (§7) |
| `olcum/goruntu/*.png` | ekran görüntüleri |

Maskeleme: `test/inceleme/renk-aci-401/olcum/maskele.sh` (geçici yollar, ev dizini, sınama e-postaları).

## 6. Sürümler — otuzuncu düzen

Kod değiştiği için 401 / 402 aynı numarayla kullanılmaz. İkisi `e5d794d`'de derlendi, hiç yayınlanmadı. 417, 401–416'dan sonraki ilk
boş numara.

| | Sürüm | sha256 |
|---|---|---|
| Aday | **1.744.417** | `ec98d09cc261cf4ae2d5e9e6c41753253b6494d77303a77249f9d801c399a04e` |
| Geri dönüş (370 kodu) | **1.744.418** | `52e02b55a62a4af2e75bc75f3c86db582b92e9651ee1f12368d0fd1e8051bd10` |
| Sunucu dosyası (401 turundakiyle aynı) | `urun-renk-gorselleri.sql` | `b320cce2c322a4ce58ca34914a07edc845d5ca627b7e7deca516dd75d137097b` |

- 418 main `3d63b45` kaynağından yalnız `015-sabitler.jsx` sürüm alanları değiştirilerek derlendi.
- Ambalaj 419 / 420 (geri dönüş kodu 417). Derin 421–432; hiçbiri derlenmedi.
- 401–416 terk. Eşikler değişmedi (5a 293). Sürüm kapısı değişmedi.
- Tam tablo: `stok-v2/guvenlik/167-YAYIN-SIRASI.md` "otuzuncu düzen". `test/birim-surum-sirasi.js` denetler (0 kaldı).

## 7. Testler

- `./yap.sh` (417 ve 418): rc 0, bütün denetimler temiz.
- `test/ekran/ekran-renk-aci.js`: 46 / 0 (A tablo yok, B tablo var, C yanıt kaybı, D ilk yazma sunucuda bekler).
- `test/birim-surum-sirasi.js`: 0 kaldı (otuzuncu düzen).
- Tam koşu `kosu-417.txt` (`test/kosu.sh`, KOSU_IS=6, 417 kodu): **285 senaryonun 285'i AYNI** (`standart-form` dahil); birim testlerinde `✗` yok; `surum-sirasi 0 kaldı`; "tarayıcı testleri temiz"; rc 0.
