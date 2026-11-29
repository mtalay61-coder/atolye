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

## Düzeltme (dal `claude/tanim-taban-duzeltme`, v1.744.67; 1.744.66 ilk derlemesiydi — yayın adayına dahil edilmek üzere; YAYINLANMADI)

İnceleme sırasında İKİNCİ bir delik de görüldü: otomatik iş (İ) önce çalışınca tazeleme çakışma denetimi yapmadan uzlaştırıp tabanı
sunucuya çekiyor, bekleyen GERÇEK çakışma "bu cihazın temiz değişikliği" sayılıp sessizce yazılıyordu (K2, düzeltmesiz kodda ölçüldü).

| Dosya | Değişiklik |
|---|---|
| `091 tanimlariSunucudanTazele` | Kurulan (tabansız) taban belleğe de yazılır — çakışma dalından dönünce yazma aynı tabanı görür. Çakışma denetimi HER tazelemede (yalnız bekleyen işte değil) |
| `091 tabansizTaban` | Sunucuda hiç olmayan liste tabana konmaz (boş liste yanlış çakışma üretiyordu). Sunucunun silinenler defterindeki (`__silinenler`) öğe tabanda TUTULUR: "tabanda var, sunucuda yok, bu cihazda değişmemiş" = silme uygulanır, kayıt yeniden oluşmaz. Defterde olmayan, yalnız bu cihazda bulunan öğe bu cihazın yenisidir ve kalır |
| `089 tanimCakismalari` | Bir tarafta hiç olmayan kimlikli liste boş liste sayılır; öğe öğe bakılır |
| `030 tanimSurumlu` | Tabansız yazma yok: taban bilinmiyorsa aynı kuralla kurulur ("iki yönlü, aynı kimlikte bu cihaz kazanır" yolu kapandı). Sunucu okunamıyorsa yazma zaten yapılmıyordu — korunuyor |
| `090` açılış | Bekleyen tanım kaydı var, saklı taban yok → tabansız tabanla birleştirir (eskiden iki yönlü) |
| `100` | Çakışma varken otomatik tanım işi yazmaz (`sebep: "cakisma"`, günlüğe yazılır). Sınama anahtarı `window.__tanimIsBeklet` (etiketli iş sıraya söz çözülünce girer; uygulamada yok) |

**Sınama — `senaryo-tanim-is-sirasi`** (her durum İKİ SIRAYLA, sıra zamanlamaya bırakılmadan zorlanır):

| Durum | Düzeltmesiz kod | Düzeltmeli kod (iki sırada da) |
|---|---|---|
| K1 tabansız: ad + kod değişikliği, silme (defterli), yerel yeni öğe | B önce: sunucuya "Siyah", kod 777 SİLİNDİ. İ önce: doğru | Siyah Süet, kod 777, Lacivert, Yerel Mor; Eski Gri yeniden oluşmadı; defter boş |
| K2 gerçek çakışma (saklı taban) | B önce: durur. İ önce: "Siyah Mat" SESSİZCE yazıldı, başka cihazın değişikliği ezildi | Yazma yok; sunucu "Siyah Süet"; yerelde "Siyah Mat" duruyor; inceleme CAKISMA (`renkler › Siyah Mat › ad`); kayıt defterde |
| K3 gerçek tabanla silme + yerel yeni öğe | doğru | Eski Gri yeniden oluşmadı; Yerel Mor ve Siyah Süet gitti |
| K4 sunucu okunamıyor | yazma yok | Yazma yok; kayıt defterde |

Düzeltmesiz kodun çıktısı: `test/inceleme/sonuc-tanim-is-sirasi-ONCE-duzeltmesiz.txt`. Birim: `birim-tanim-cakisma` 12–18.
`yazma-kapisi` altını DEĞİŞMEDİ; düzeltmeli kodda yapay yük altında 12 koşuda 12 AYNI (düzeltmesiz 1.744.48: 6 koşuda 2 FARKLI).

## Taban KAYBOLMUŞSA: sessiz "sunucu esas" yok (kullanıcı isteği, 29 Kasım)

İki durum ayrıldı:

| Durum | Nasıl anlaşılır | Kural |
|---|---|---|
| Taban HİÇ YOKTU (cihaz Tanımlar'ı sunucudan hiç okumadı; bekleyen kayıt açılıştaki otomatik yazmadan) | işaret yok | `tabansizTaban`: sunucu esas — eski kopya başka cihazın değişikliğini geri almaz |
| Taban VARDI, bekleyen kayıtla saklanamadı (1,5 MB'ı aştı / depolama hatası) | `tanimlar:bekleyen-taban-kayip` işareti (+ bellek) | `tanimKayipTaban`: taban = iki tarafın AYNI olduğu alanlar. Ortak kayıttaki HER fark çakışmadır → yazma durur, kayıt defterde kalır, İnceleme şeridi iki değeri gösterir, karar istenir |

Bedeli: taban kayıpken kullanıcının dokunmadığı ama başka cihazın değiştirdiği kayıt da sorulur (hangisinin değiştirdiği bilinemez — K8).
Açılış (`090`): bekleyen tanım kaydı varken çakışma varsa uzlaştırılmaz; bellekteki taban sunucuya değil o tabana çekilir.

**Zincir sınaması (K5–K9; HTTPS kökeni; iki sırayla):** taban vardı → yazma düştü → taban saklanamadı → sayfa yenilendi → yeniden gönderim.

| Durum | Kuralsız (önceki commit `a2c5640`) | Kuralla |
|---|---|---|
| K5 büyük taban (1,6 MB) · bu cihaz "Siyah Mat", başka cihaz "Siyah Süet" | Yazma GİTTİ, yerel "Siyah Mat" sessizce "Siyah Süet" oldu, bekleyen kayıt SİLİNDİ | Yazma yok; sunucu "Siyah Süet"; yerelde "Siyah Mat"; kayıt defterde; şerit `renkler › Siyah Mat › ad`. "Benimkini uygula" → sunucu "Siyah Mat" + başka cihazın eklediği "Lacivert"; defter ve işaret temiz |
| K6 depolama (kota) hatası · aynı değişiklikler | K5 ile aynı sessiz kayıp | Yazma yok; kayıt defterde; şerit sorar |
| K7 taban saklandı (karşılaştırma) | doğru (çakışma) | doğru (çakışma) |
| K8 taban kayıp · bu cihaz yalnız "Yerel Mor" ekledi, başka cihaz r1'in adını değiştirdi | Sunucudaki ad sessizce alındı, yazma gitti | Yazma yok; şerit `renkler › Siyah › ad` sorar |
| K9 taban kayıp · ortak kayıtlarda fark yok | gider | çakışmasız gider; defter ve işaret temiz |

Kuralsız çıktı: `test/inceleme/sonuc-tanim-zincir-ONCE-taban-kayip-kuralsiz.txt`. Birim: `birim-tanim-cakisma` 19–23.
Dosya adresli sayfada bu zincir kendiliğinden bozuluyordu (yenilemede yerel depo — bekleyen defter ve işaret dahil — boş gelebiliyor;
`test/ortak.js` TEST_KOK notu: file:// 55 koşuda 9 kayıp, https 110'da 0). Zincir HTTPS kökeninde koşar; üç koşu bayt bayt aynı.
Yerel depo sınama tarafından geri konmaz.

**Bilinen sınırlar.** (1) Taban hiç yoktuysa ortak kimlikteki fark için kural "sunucu esas" kalır (yukarıdaki ilk satır). İşaret de
yazılamazsa (yerel depo tümüyle erişilmez) kayıp bilgisi yalnız o oturumda bellekte durur; yenilemeden sonra "hiç yoktu" gibi davranır.
(2) Silinenler defteri 120 gün tutulur; daha eski bir silme ve o süre
boyunca hiç açılmamış bir cihaz birlikte olursa silinen kayıt "bu cihazın yenisi" sayılır. (3) Açılış normalleştirmesinin öğeye eklediği
alanlar "bu cihazda değişti" sayılır; gerçek veride kayıtlar zaten o biçimdedir.

## `recete-genis` senaryosu (aynı koşuda FARKLI) — ayrı neden, uygulama dışı

Fark tek satır: `"zoom": "1.1"` yerine `"1"` (Boyut ayarı "Büyük" uygulanmamış). Senaryo ayarı `localStorage.setItem` ile yazıp hemen
`reload` ediyordu. İzle ölçüldü (`test/inceleme/sonuc-recete-genis-yerel-depo-izi.txt`): yenilemeden önce yerel depoda beş anahtar var;
yeniden yüklenen belgenin EN BAŞINDA (uygulama kodu çalışmadan önce) yalnız düzeneğin o an yazdığı `firma:secim` var — öteki dört
anahtar yok, uygulamadan `removeItem` / `clear` çağrısı yok. Yani yerel depoyu boş veren tarayıcıdır (dosya adresli sayfa + anında
yenileme; yük altında 22 koşuda 1; izleme eklenince daha seyrek). Uygulama `gorunum:boyut`'u hiçbir yerde silmiyor.
Tanım düzeltmesiyle ilgisi yok (senaryo ve `386` `main` ile aynı). Senaryonun KURULUMU düzeltildi: ayar belge başında yazılıyor
(beklenen çıktı aynı); yük altında 24 koşuda 24 AYNI. Aynı kayıp https kökeninde görülmüyor: projenin 17 Kasım ölçümü (`test/ortak.js`, TEST_KOK notu) file:// 55 koşuda 9 kayıp, https 110 koşuda 0;
bu turda HTTPS kökenli zincir senaryosu üç koşuda bayt bayt aynı çıktı. Gerçek uygulama https adresinden açılır.
