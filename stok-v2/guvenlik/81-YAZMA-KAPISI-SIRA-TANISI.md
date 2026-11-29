# `yazma-kapisi` senaryosu: yük altındaki fark — tanı (29 Kasım)

**Sonuç.** Fark bir ölçüm / zamanlama oynaklığı DEĞİL; uygulamadaki gerçek bir sıra bağımlılığıdır ve **kaydı etkiler**: belirli bir
sırada başka cihazın yaptığı tanım AD DEĞİŞİKLİĞİ, bu cihazın eski kopyasıyla sessizce geri alınır. Yayın adayının getirdiği bir şey
değildir: ilgili kod (`089`, `091`, `030 tanimSurumlu`, `100` tanım işleri) `main` ile aynıdır ve fark yayındaki **1.744.48** kodunda da
yük altında yeniden üretildi (6 koşuda 2). Beklenen çıktı (`altin-yazma-kapisi.txt`) DOĞRU davranışı tarif ediyor; değiştirilmedi.

## Beklenen ve gerçekleşen (satır satır)

| Satır | Beklenen (altın) | Gerçekleşen (yük altında) | Anlamı |
|---|---|---|---|
| 22 | `"Siyah Süet"` | `"Siyah"` | Sunucuya giden son tanım kaydında r1 renginin adı. Başka cihaz adı "Siyah Süet" yapmıştı; bu cihaz eski adı ("Siyah") geri yazdı |
| 26–32 | `"gunluk": { okunurOzet, adGecmiyor, cihazVar, surumVar, tetikleyenVar: true }` | `"gunluk": null` | "Tanımlar sunucudan tazelendi / sunucuyla uzlaştırıldı" günlük kaydı hiç oluşmadı: tazeleme ekrana uygulanmadı |

Öteki bütün satırlar aynı (istek sırası `GET, GET`; ilk POST'tan önce GET var; "Lacivert" korunuyor; işçilik kartı gidiyor).

## Neden: iki sıralı işin sırası

Senaryonun A bölümü: sunucu okunamazken açılış → bağlantı gelir (`online`). O anda iki tanım işi aynı sıraya (`tanimIsiSirala`) girer:
**(İ)** "işçilik gider kartı tamamlama" (otomatik tanım yazması) ve **(B)** "bekleyen kayıt yeniden gönderme" (açılışta düşen tanım
yazması defterde bekliyor). Hangisinin önce sıraya girdiği bir React etkisi ile `online` olay işleyicisinin yarışına bağlıdır; makine
yüklüyken sıra değişir. İz: `test/inceleme/sonuc-yazma-kapisi-sira-izi.txt`.

**İ önce (beklenen):** `tanimlariSunucudanTazele` (çakışma denetimi yok) tabansız tabanı kurar, uzlaştırır → ekran "Lacivert, Siyah Süet,
Taba", taban = sunucu hâli; yazma doğru hâli gönderir. B sonra gelir: fark yok.

**B önce (yük altında):**
1. `tanimlariSunucudanTazele(…, { cakismaKontrol: true })`. Bellekte taban yok, saklı bekleyen taban yok → `tabansizTaban` kurulur.
2. `tanimCakismalari` YANLIŞ bir çakışma bildirir: `özel kod alanları — yerel [Özel Kod 1], sunucu "(başka cihazda silindi)"`. Bu öğe
   bu cihazın açılışta ürettiği varsayılan kayıttır (sunucuda yok). `tabansizTaban` yalnız bu cihazda olan öğeyi tabandan çıkarınca liste
   BOŞ kalır; boş liste "kimlikli liste" sayılmaz ve düz değer gibi karşılaştırılır → "bir taraf sildi, öbürü değiştirdi" çakışması.
3. Çakışma dalı (1.744.48) ekranı ve tabanı OLDUĞU GİBİ bırakıp döner ("yazma çakışmayı kendi bulur"). Ama bellekteki taban hiç
   kurulmamıştı — kurulan tabansız taban yalnız yerel değişkendeydi.
4. `tekilYaz → tanimSurumlu`: taban YOK → `tanimCakismalari` tabansız boş liste döner (çakışma bilinemez), `tanimlarUzlastir` iki yönlü
   birleştirir: aynı kimlikte BU CİHAZ kazanır → "Lacivert, **Siyah**, Taba" gönderilir. Çakışma şeridi çıkmaz, günlükte yalnız
   "başka cihazdan 1 öğe korundu" yazar.
5. İ sonra gelir: tanımlar artık "taze" sayıldığı için sunucuyu yeniden okumaz; aynı (eski adlı) hâli bir kez daha yazar.

## Etki

| Soru | Yanıt |
|---|---|
| Kayıt etkileniyor mu? | **Evet.** Başka cihazın aynı öğede yaptığı değişiklik (ad / kod) bu cihazın eski kopyasıyla sessizce geri alınır. Başka cihazın EKLEDİĞİ öğe korunur; stok, fiş, hareket, cari kayıtlarına dokunulmaz (yalnız Tanımlar tek satırı) |
| Gönderim sırası etkileniyor mu? | Fark tam olarak sıradır: iki tanım işinin sıraya giriş sırası belirlenimsiz. Öteki tabloların gönderim sırası etkilenmez |
| Bekleyen yazma koruması? | Defter mekanik olarak doğru çalışır (kayıt başarılı yazmadan sonra silinir, kaybolan yazma yok). Ama B2 koruması ("çakışma sessizce ezilmesin") bu yolda DEVRE DIŞI kalır: taban olmadığı için çakışma görülmez. Çevrimdışı kilit etkilenmez |
| Hangi koşulda? | Cihaz açılırken Tanımlar sunucudan hiç okunamamış (taban yok) + defterde bekleyen tanım kaydı var + bağlantı gelince B işi İ'den önce sıraya girmiş + bu arada başka cihaz aynı öğeyi değiştirmiş. İnternetsiz kilit (v1.557) pencereyi daraltır ama açılıştaki kısa kesintide oluşabilir |
| Yük altında neden? | İki işin sıraya girişi zamanlamaya bağlı; yüksüzken İ hep önce giriyor, işlemci meşgulken B öne geçebiliyor. Senaryonun 2,5 sn beklemesi yeterli (iki sırada da işler 0,4 sn içinde bitiyor) — fark bekleme süresinden değil |

## Yayın adayıyla ilişkisi

- Aday 1.744.64 bu kodu DEĞİŞTİRMEDİ (`git diff origin/main` ilgili dosyalarda boş); 1.744.48 ve geri dönüş 1.744.65 aynı davranışı taşır.
- Senaryo adayda 274 koşunun 273'ünde AYNI; FARKLI çıkan tek koşu bu sıradır. Yüksüz tek koşuda AYNI çıkması sorunu kapatmaz.

## Önerilen düzeltme (UYGULANMADI — ayrı karar)

1. `091 tanimlariSunucudanTazele`: çakışma dalında, taban tabansız kurulduysa bellekteki tabanı da o tabana ayarla — yazma aynı tabanı
   görür: gerçek çakışmada durur (inceleme şeridi), çakışma yoksa üç yönlü doğru birleşir. "Taban yokken iki yönlü, yerel kazanır" yolu
   bekleyen tanım kaydında kapanır.
2. `089 tanimCakismalari` / `tabansizTaban`: tabanda BOŞ kalan kimlikli liste "kimlikli" sayılsın — yalnız bu cihazda olan öğe "bu cihazın
   eklediği"dir, çakışma değil.
3. Senaryoya iki sıranın da açıkça zorlandığı (B önce / İ önce) birer adım: ikisinde de sunucuya "Siyah Süet" gitmeli.

Bu, bekleyen yazma korumasını gevşetmez (sıkılaştırır) ama Tanımlar eşitlemesine dokunur; yayın adayının kapsamı dışında, ayrı sürüm ve
ayrı onay konusu.
