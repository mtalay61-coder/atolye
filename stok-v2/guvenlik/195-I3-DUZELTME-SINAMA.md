# 195 — I3 atama kaybı: dar düzeltme (aday 1.744.292) ve sınaması

**Durum:** YEREL aday. Canlıya, `main`'e, yayına ve `surum.json`'a dokunulmadı. Canlı SQL yok. K3'te işe dönüş onayı bu belgeyle VERİLMİŞ SAYILMAZ;
I3 FARK'ı açık (193), B2 ve öteki açık sınırlar kapanmadı.
**Dal:** `claude/i3-is-verme-iptal` (kanıt dalı `claude/f-canli-i3-kanit` üzerine). Önceki belgeler: 193 (canlı kanıt), 194 (yerel yeniden üretim).
**Ölçüm ortamı:** yerel PostgreSQL + R18 + pk247c180 şablonu, zincir S4 anlık görüntüsü (iki atama: 4 adet teslimli, 2 adet kısmi kalan teslimli),
Chromium (Playwright). "Önce" = 1.744.283 kodu (yayındaki), "sonra" = 1.744.292 adayı. Çıktılar maskeli: `test/inceleme/I3-sonuc-195-*.txt`.

## 1. Değişiklik (dar kapsam)

| İstek | Yapılan | Yer |
|---|---|---|
| Düğmeleri ayır | Teslim geri alma: **"Teslimi geri al"**; iş verme geri alma: **"İş vermeyi iptal et"** (ikisi de eskiden "Geri Al") | 310 |
| İşlem sürerken tekrar basma | Emir başına ortak kilit (`geriAlIslemdeRef`, teslim geri alma + iş verme iptali) — ikinci çağrı "işlem sürüyor" der, istek GÖNDERMEZ. Kartta geri alma düğmeleri işlem boyunca + bitişten sonra 1,2 sn kapalı | 100, 310 |
| Ekran değişince ikinci dokunuş başka işlemi çalıştırmasın | "İş vermeyi iptal et" artık yalnız onay panelini açar; panelin "Evet"i açılıştan sonra 700 ms kapalı; panel açıkken diğer iptal düğmeleri kapalı | 310 |
| Açık onay | Panel: personel, proses, miktar (beden dağılımı), kaldırılacak malzeme kaydı (yoksa "kayıtlı malzeme yok"), önceki kısmi teslimde düşülmüş malzemenin geri DÖNMEYECEĞİ, stok/cari değişmediği | 310, 081 `isVermeIptalOzeti` |
| Günlük | `uretim` kapsamında, ayrıntıda `uretimId`, `atamaId`, `siparisNo`, `proses`, `personelId`, `miktar`, `sonuc` (`tamam` / `yazilamadi` / `yarim` / `dogrulanamadi` / `tamam-sonradan` / `yarim-sure-doldu` / `tamamlanmadi-sure-doldu`) | 100, 081 |
| Başarı sunucu doğrulamasından sonra | Yazma BEKLENİR, ardından sunucudan okunur (atama satırı yok + adım "verilmedi"); ileti ancak o zaman "iptal edildi — sunucuda doğrulandı" | 081 `isVermeSunucuDurumu` |
| Sonradan tamamlanan iptal | Yazılamayan / yarım kalan iptalde sunucu 15 sn arayla 15 dk okunur; bekleyen kayıt gidip iptal tamamlanınca günlüğe "sonradan tamamlandı" (ilk sonuç + hata) ve ekrana bildirim | 081 `isVermeSonradanIzle` |

Korumalar GEVŞETİLMEDİ: yazma yine `tabloYaz` → fark belleği + bekleyen kayıt defteri; kalıcı ret yine "inceleme"ye düşer ve kendiliğinden
gönderilmez. Veri düzeltmesi, otomatik onarım, sunucu değişikliği YOK.

## 2. Önce / sonra — yanlışlıkla silinme (çift dokunuş, cihaz)

Senaryo: S4'ten kısmi atamanın teslimi geri alınır (tur 1), sonra ilk atamanın (tur 2); her turda AYNI noktaya iki dokunuş. "Yanlışlıkla
silinmezse" sonuç: **atama 2 · ustada 6**.

| Senaryo | 283 (önce) | 292 (sonra) | 292'de 2. dokunuşun düştüğü yer |
|---|---|---|---|
| I3K yalnız teslim geri al ×2 | atama 2 · ustada 6 | atama 2 · ustada 6 | — |
| I3R canlı sıranın tekrarı (teslim geri al + aynı satırda ikinci dokunuş) | **atama 0 · ustada 0** (canlıdaki gibi) | ikinci dokunuş yalnız onay panelini açtı, atama silinmedi; betik sonraki adımda kapalı düğmeyi beklerken zaman aşımına düştü (beklenen: panel açıkken iptal düğmeleri kapalı) — sunucuda **2 atama duruyor** | panel |
| I3C150 masaüstü, 150 ms | **atama 1 · ustada 2** | atama 2 · ustada 6 | tur 2: "İş vermeyi iptal et" (KAPALI, sakin süre) |
| I3C900 masaüstü, 900 ms | **atama 1 · ustada 2** | atama 2 · ustada 6 | tur 2: "İş vermeyi iptal et" (KAPALI) |
| I3C3000 masaüstü, 3 sn | **atama 1 · ustada 2** | atama 2 · ustada 6 | tur 2: düğme açık → **yalnız onay paneli açıldı**, "Evet" kapalı başladı |
| I3MT tablet 800×1280 dokunmatik, 150 ms | **atama 1 · ustada 2** | atama 2 · ustada 6 | tur 2: "İş vermeyi iptal et" (KAPALI) |
| I3MT900 tablet, 900 ms | — (ölçülmedi) | atama 2 · ustada 6 | tur 2: "İş vermeyi iptal et" (KAPALI) |
| I3MP telefon 390×844 dokunmatik, 150 ms | **atama 1 · ustada 2** | atama 2 · ustada 6 | tur 2: "İş vermeyi iptal et" (KAPALI) |

283'te her durumda ikinci tur ilk atamayı (4 adet) onaysız, günlüksüz sildi; ileti "4 adetlik atama geri alındı" idi.
292'de hiçbir çift dokunuş atama silmedi.

## 3. Bilinçli iptal

| Senaryo | 292 sonucu |
|---|---|
| I3B onay → (açılır açılmaz "Evet" denemesi) → bekleyip "Evet" | Açılışta "Evet" KAPALI, hemen basış panel kapatmadı; bekleyip basınca atama sunucudan silindi, adım "verilmedi"; ileti "… iş verme iptal edildi (ZC Usta) — sunucuda doğrulandı"; günlük `İş verme iptal edildi: 10001 · Üretim · 2 adet · ZC Usta`, `atamaId`, `uretimId`, `sonuc: tamam` |
| I3V onay → "Vazgeç" | Hiçbir istek gitmedi; atama duruyor, adım "verildi"; günlük boş |

Onay paneli metni (I3B): "İş vermeyi iptal etmek istediğinize emin misiniz? Personel: ZC Usta · Proses: Üretim · Miktar: 2 adet (40: 2) ·
Kaldırılacak malzeme kaydı: bu işe kayıtlı malzeme yok · Önceki kısmi teslimde stoktan düşülmüş malzeme (ZC Deri · Siyah) bu iptalle stoğa geri
DÖNMEZ. · Stok ve cari değişmez. Atama silinir; 2 adet yeniden dağıtılabilir."

## 4. Ret ve bağlantı kesintisi — iki aşamalı yazmanın ölçümü

İş verme iptali sunucuya **iki ayrı istekle** gider: (1) `PATCH uretim` (adım `verildiMi:false`, sürüm koşullu), (2) `POST rpc/alt_yaz`
(`uretim_atamalari` satırını siler). Aralarında ortak işlem (transaction) YOK. Müdahale bir kez, ilgili isteğe uygulandı; 75 sn sonra yeniden ölçüldü.

| # | Müdahale | 283: hemen | 283: 75 sn sonra | 283 ileti / günlük | 292: hemen | 292: 75 sn sonra | 292 ileti / günlük |
|---|---|---|---|---|---|---|---|
| I3Y1 | alt_yaz ulaşmadı (bir kez) | tamam (yazma katmanı hemen yeniden denedi) | tamam | "atama geri alındı" / iz yok | tamam | tamam | "sunucuda doğrulandı" / `tamam` |
| I3Y2 | alt_yaz **kalıcı ret** (KR999, sentetik) | **YARIM**: adım "verilmedi", atama DURUYOR | **YARIM** (değişmedi; defterde "inceleme KR999") | **"atama geri alındı"** (yanlış başarı) / **iz yok** | **YARIM** | **YARIM** (değişmedi) | "İş verme iptali YARIM kaldı … Sunucu reddetti — kayıt incelemede, kendiliğinden yeniden GÖNDERİLMEZ. İşin durumunu kontrol edin." / `yarim` (kodda 15 dk sonunda ek `yarim-sure-doldu` satırı — bu süre ölçülmedi) |
| I3Y3 | emir PATCH ulaşmadı (bir kez) | tamam (yeniden denendi) | tamam | "atama geri alındı" / iz yok | tamam | tamam | "sunucuda doğrulandı" / `tamam` |
| I3Y4 | alt_yaz yanıt kaybı (sunucu işledi) | tamam | tamam | "atama geri alındı" / iz yok | tamam | tamam | "sunucuda doğrulandı" / `tamam` |
| I3Y5 | PATCH gitti, alt_yaz anında **bağlantı koptu** | **YARIM** (geçici) | tamam (bağlantı gelince defter gönderdi) | "atama geri alındı" / iz yok | **YARIM** (geçici) | tamam | hemen: "sunucuya yazılamadı … bekleyen kayıtlarda … İş henüz iptal edilmiş sayılmaz"; sonra: "İş verme iptali sonradan tamamlandı … — sunucuda doğrulandı" / `tamam-sonradan` |
| I3Y6 | iptalden önce bağlantı yok | değişiklik yok (geçici) | tamam | "atama geri alındı" / iz yok | değişiklik yok | tamam | hemen: "sunucuya yazılamadı …"; sonra: "sonradan tamamlandı" / `tamam-sonradan` |

Not: I3Y5/I3Y6'nın ilk 283 koşusu geçersizdi (`setOffline` yönlendirilen istekleri kesmiyordu); betiğe gerçek bağlantı kesme eklenip 283'te
yeniden koşuldu (`I3-sonuc-195-once-283-kopus.txt`).

## 5. YARIM KAYIT RİSKİ (ayrı rapor)

**Var — ölçüldü.** İş verme iptalinde emir güncellenip atama silinemediğinde sunucuda şu durum kalır: adımda `verildiMi = false`, ama
`uretim_atamalari` satırı (verildi, teslim alınmamış) DURUR.

- **Geçici yarım** (I3Y5): bağlantı iki istek arasında koparsa. Bağlantı gelene kadar sürer; bekleyen kayıt defteri tamamlar (ölçümde ~8 sn).
  Tarayıcı bu arada kapanırsa defter yerel depoda kalır, sonraki açılışta gider — **tarayıcı kapatma bu turda ÖLÇÜLMEDİ**.
- **Kalıcı yarım** (I3Y2): `alt_yaz` KALICI retle dönerse (KRnnn / AT001 türü kural reddi). Örnek gerçek tetikleyici: iki istek arasında
  `stk_ayar.min_istemci_surum` yükseltilirse (AT001) ya da `uretim_atamalari` üzerinde bir sunucu kuralı silmeyi reddederse. Kayıt "inceleme"ye
  düşer, **kendiliğinden düzelmez**.
- **283'te (yayındaki)** her iki yarım durum da kullanıcıya "atama geri alındı" diye BAŞARI olarak görünür, günlükte iz kalmaz.
- **292'de** yarım durum açıkça söylenir ve günlüğe emir / atama kimliğiyle yazılır; geçici olan tamamlanınca "sonradan tamamlandı" yazılır.
  Yarım kaydı DÜZELTMEZ (kural: otomatik veri düzeltmesi yok).
- Yarım durumun alt etkileri (kalan miktar hesabı, ustadaki iş sayımı, atamanın sonradan teslim alınıp alınamayacağı) bu turda ÖLÇÜLMEDİ.
- Kökten çözüm iki yazmayı tek sunucu işlevinde (tek transaction) birleştirmek olur — sunucu değişikliğidir, bu dar kapsamın DIŞINDA;
  ayrı öneri olarak bırakılıyor.
- Teslim geri alma (`fis_iptal_rez` + `birlikteYaz`) bu turda ayrıca bozulmaya sokulmadı; 147/148'deki ölçümleri geçerli.

## 6. Sınırlar

- Dokunmatik ve cihaz boyutu **öykünmedir** (CDP `setDeviceMetricsOverride` + `touchStart/touchEnd`); gerçek tablet / telefonda ölçülmedi.
- Test sayfasında çevrimdışı kilit ekranı 4 sn içinde görünmedi (`ekranda kilit: false`), bu yüzden I3Y6'da onay bağlantısızken açılabildi.
  Gerçek uygulamada kilidin iptal düğmesini örtüp örtmediği bu turda doğrulanmadı.
- KR999 sentetik bir rettir (yerel yönlendirmeyle); canlıdaki gerçek kural reddi üretilmedi.
- Tamir işi iptali (tamirMi) ekranda ayrı sınanmadı; birim test (`birim-is-verme-iptal.js`) özet işaretini doğrular.
- Bu ölçüm canlı veriyi kanıtlamaz; I3'te canlıda silinen iki atama yeniden yazılmadı ve yazılmayacak (kullanıcı kararı olmadan).

## 7. Testler

- `test/birim-is-verme-iptal.js` (yeni; `kosu.sh`'a eklendi) — onay özeti: miktar / beden, verilen ve düşülmüş malzeme, tamir işareti.
- `./yap.sh` → tüm denetimler temiz, derleme OK (yap.sh'ın sildiği eski sürüm HTML'leri dal dar kalsın diye geri konuldu).
- `./test/kosu.sh` (KOSU_IS=6) → birim testleri temiz (yeni test dahil), tarayıcı senaryoları **280 / 280 AYNI**, altın dosyası değişmedi.
- Ekran senaryoları: `test/inceleme/claude-i3-atama-kaybi.js` — I3K, I3R, I3C150/900/3000, I3MT, I3MT900, I3MP, I3B, I3V, I3Y1–I3Y6.
