# 191 — Tek bakım penceresi: 283 + 174 + kapı + 178 + 180 + canlı test (F), süre planı ve yazma denetimi (7 Aralık 2026)

Kullanıcı (7 Aralık): "Claude, 174 + 178 + 180'i ve canlı testini aynı bakım penceresinde tamamlayacak süreyi hazırlasın. Gerçek işler
test bitene kadar durmalı. … bakım penceresi sonunda test fişleri hariç gerçek iş fişi sayısı sıfır olmalı. Ayrıca yalnız fiş sayımı,
fiş oluşturmayan bütün yazmaların durduğunu kanıtlamaz. 189 sorgusunu bu turda ben bağımsız incelemedim; sonuçlar Claude'un raporudur.
B2 ve diğer açık sınırlar da kapanmış sayılmıyor. Henüz birleştirme, etkinleştirme veya canlı SQL kurulumu onayı verilmiş değil."

> **ONAY DURUMU: HİÇBİR ADIM ONAYLI DEĞİL.** `188`'deki ONAY-1 … ONAY-6 aynen geçerli; bu belge onları birleştirmez, yalnız aynı
> pencereye sıralar. Canlı SQL'i kullanıcı SQL Editor'de çalıştırır; Claude canlıda hiçbir şey çalıştırmaz.
> **189 ve 190 Claude'un yazıp yerelde sınadığı sorgulardır; kullanıcı bağımsız incelemedi.** Yerel sınama canlı veriyi temsil etmez
> (gerçek GoTrue / PostgREST değil köprü; canlı tablo boyutları bilinmiyor). B2 (Tanımlar sürüm koşullu yazma, `188` §7) ve diğer
> açık sınırlar AÇIK; pencere temiz biterse bile "tam güvenli kullanım" denemez.

Kullanıcının kendi işleri (bu belge yalnız sırasını gösterir): Tanımlar / personel çakışması (Ö1; üç kişi ve maaşları doğruysa o liste
korunur, karar kesinleşmeden maaş tahakkuku onaylanmaz — Ö2), cihazlarda bekleyen ve inceleme isteyen kayıt 0 (Ö3), güncel yedek ve
kaydı (Ö4, `188` §4.1).

## 1. Özet

| | |
|---|---|
| Pencere | **İş durduğu an** başlar, **190 BİTİŞ temiz + son salt okurlar temiz** olunca biter. Arada gerçek iş SIFIR: fişli de fişsiz de (sipariş / kart / Tanımlar / üretim ataması / rezervasyon / çöp / kasa ayarı / görsel …) |
| Tahmini süre | **2 sa 37 dk – 3 sa 50 dk + yedek süresi** (§3; adım adım tahmin — canlıda ölçülmedi) |
| Ayrılması önerilen | **5 saat + yedek süresi**, mesai dışı, gün sonu rapor saatine denk gelmeyen bir aralık (§5) |
| Test bitmeden işe dönülmez | Pencere ancak §4'teki bitiş ölçütlerinin HEPSİ sağlanınca kapanır; bir adım bozuk çıkarsa geri dönüş yapılır ve iş yine durur (§6) |
| Pencere sonu fiş ölçütü | **Pencerede oluşturulan test DIŞI fiş = 0 ve pencerede iptal edilen test DIŞI fiş = 0** (190 satır 50 / 51) |
| Fiş dışı yazma ölçütü | **190 BİTİŞ'te FARK satırı yok**: `public`'in her tablosu test kapsamı dışında başlangıçtaki içeriğiyle birebir aynı (satır 10), günlüklerin eski satırları aynı (20), pencere günlüğü yalnız test cihazından (21), test dışı silme arşivi 0 (22), eski fiş sayacı aynı (30), `stk_ayar`'da yalnız kapı + kurulum damgaları (40), dokunulan kart listesi tam ve değişmemiş (60, 62) |

## 2. Fiş sayımı neden yetmez — yerelde ölçülen fiş DIŞI yazmalar

Yerelde (283 istemci + 174 + 178 + 180 kurulu PostgreSQL, ekran Chromium) ölçüldü:

- **Uygulamayı açmak yazar:** cari kartlarına kod göçü (`cariler` PATCH, her cari), `tanimlar` iki kez (açılış göçü + işçilik gider kartı
  tamamlama: gider kartları, kod sayaçları), `gunluk` "Giriş yaptı", `silinen_arsiv` "tanimlar GORUNTU". Canlıda 186 haftalardır
  açıldığı için bu göçlerin çoğu yapılmış olmalı; 283'ün YENİ bir göç getirip getirmediği canlıda ölçülmedi → §3 A1b ARA görüntüsü.
- **Test zinciri test DIŞI satırlara da yazar** (pencereden önce var olan kartlar): hammadde ürün kartı (`ek` yazma izi, `surum`),
  test mamulü (`recete_gerceklesme`, `ek`, `surum`), işi alan personel (`ek`, `surum`), test müşterisi, `degisiklik` sayaçları,
  `fis_sayac`, `gunluk` (~40 satır), `silinen_arsiv` (üretim, atama, kalem, rezervasyon, sipariş silmeleri), `cop`, `pln_istek` (174),
  `rez_tuketim_iz` (178).
- Fiş açmayan gerçek işler: sipariş açma / düzenleme, cari / ürün kartı, fiyat, Tanımlar, personel ve maaş ayarı, üretim emri ve
  ataması, rezervasyon, çöpe atma, kasa hesabı ayarı, görsel yükleme. Hiçbiri `stk_fis`'e satır yazmaz.

Bu yüzden `190` fiş saymakla kalmaz: başlangıçta **her tablonun** satır sayısı + bütün satırların içeriğinden tek bir md5 özeti alır,
bitişte aynısını alıp karşılaştırır. Test siparişine bağlı satırlar (`189` ile aynı bağlar) dışarıda tutulur; testin değiştirdiği,
önceden var olan kartlar (`dokunulan`) yalnız yazma izi alanları (`ek`, `surum`, `recete_gerceklesme`, `guncelleme`) dışında
karşılaştırılır — adı, fiyatı, reçetesi, vergi no'su … değişirse FARK.

## 3. Sıra ve süre

Süreler TAHMİNDİR: yerelde kurulum SQL'leri 0,03–0,05 sn sürdü (174 / 178 / 180 / 189 / 175 / 180-sınıflama); canlıda belirleyici
olan SQL'in kendisi değil, dosyayı açıp yapıştırma, çalıştırma, sonucu okuyup kayda geçirme ve uygulamada elle yapılan test
adımlarıdır. Otomatik yerel zincir 11 aşamayı ~4,5 dakikada bitirdi; elle yapılan canlı test bunun çok üstündedir.

### 3.0 Pencereden ÖNCE (pencere süresine girmez)

| # | Ne | Kim | Not |
|---|---|---|---|
| Ö1, Ö2 | Tanımlar / personel çakışması; maaş tahakkuku Ö1'den önce onaylanmaz | kullanıcı | `188` §4 |
| Ö5, Ö6 | Geri dönüş dosyaları sha; adım A salt okurları | kullanıcı / Claude | `188` §4 |
| ONAY-1'in ilk yarısı | PR yığını main'e + Pages'te 283 / 284 / 290 sha kontrolü. `surum.json` DEĞİŞMEDİĞİ için cihazlar 186'da kalır; pencereden önceki gün yapılabilir | kullanıcı onayıyla | `188` §5 adım 1 |
| T0 | **Test kartları pencereden ÖNCE açılır:** TEST müşterisi, TEST ürünü (açılış stoğu 0, reçetede tek hammadde), TEST hammaddesi ve açılış stoğu (sayım / alış fişi), işi alacak TEST personeli. Ham sayılar yazılır (sipariş adedi, fiyat, reçete m/çift, işçilik/çift; KDV 0). Kartların kimlikleri not edilir → 190 `dokunulan` | kullanıcı | **Neden önce:** pencerede açılan yeni kart test siparişine bağlı değildir → 190 onu test dışı yazma sayar (FARK); ayrıca cari / ürün açmak `tanimlar.kodSayaclari`'nı ilerletir (Tanımlar FARK). Test personeli: gerçek bir personelin carisine test işçiliği yazılmasın |
| Ö3 | Kullanılan her cihazda bekleyen ve inceleme isteyen kayıt 0 | kullanıcı | T0'dan SONRA da bakılır (test kartları gönderilmiş olmalı) |

### 3.1 Pencere

| Adım | Ne | Süre (tahmin) | Geçme ölçütü — tutmazsa DUR (§6) |
|---|---|---|---|
| **P0** | İş durur. Bütün cihazlarda uygulama KAPATILIR (arka planda açık sekme de; açık sekme yeni sürüme kendiliğinden geçer ve açılışta yazar). Pencere başlangıç saati yazılır | 10 dk | her cihaz için "kapalı" notu; turuncu / kırmızı şerit yok (son kez) |
| **P1** | **Ö4 yedek** — iş durduktan SONRA alınır; bittiği saat, kapsam, geri yükleme yolu, prova durumu `188` §4.1'e yazılır | **Y** (veri boyutuna bağlı, canlıda ölçülmedi) | §4.1 dolu; bitiş saati P0'dan sonra |
| **P2** | **190 BAŞLANGIÇ:** `girdi`de `dokunulan` = T0 kimlikleri, `test_cihazlar` = test cihazının kimliği (bilinmiyorsa boş), `baslangic` null; çalıştır; satır 0'daki metni OLDUĞU GİBİ kaydet | 3–5 dk | tek satır döner; metin kaydedildi |
| **A1** | ONAY-1'in ikinci yarısı: AYRI commit'le `surum.json` = 283 → Pages 1–2 dk → **yalnız test cihazı** açılır, 283'e geçer. 181 (eşik `'1.744.283'`) | 10–15 dk | test cihazı 283; 181 EŞİK ALTI 0; Tedarik Planlama "174 kurulu değil … hiçbir şey yazılmadı" (beklenen) |
| A1b | **190 ARA** (önerilir): aynı dosya, `baslangic` = P2 metni. Burada görülen FARK yalnız test cihazının açılışından gelmiş olmalı (satır 21: tek cihaz, "Giriş yaptı" / "Tanımlar bulutla birleştirildi"). ARA'nın kendi satır 0 metni de saklanır | 3–5 dk | FARK varsa her biri satır 21'deki test cihazı kaydıyla açıklanır; açıklanamayan yazma → DUR |
| **A2** | ONAY-2: `174-plan-kaydi-uygula.sql` + 184 satır 6–7, 175 "1 PAKET", 184 satır 11 | 10–15 dk | `188` §5 adım 2 |
| **A3** | ONAY-3: kapı `min_istemci_surum = '1.744.283'` + 184 satır 4, 181 | 5 dk | `188` §5 adım 3 |
| **A4** | ONAY-4: `178-rezervasyon-tuketim-uygula.sql` + 184 satır 8, 183 İZSİZ TESLİM 0 | 10 dk | `188` §5 adım 4 |
| **A5** | ONAY-5: `180-cari-tutar-denetimi-uygula.sql` + 180 sınıflama (kullanıcı görür) + 184 satır 9. **Aynı pencerede** (kullanıcı kararı) — `188`'deki "ayrı gün olabilir" seçeneği bu planda kullanılmaz | 10–15 dk | `188` §5 adım 5 |
| **F0** | ONAY-6: 189 bir kez test öncesi (taban satırları `girdi`ye) | 5 dk | 189 temiz |
| **F1–F11** | Test siparişi zinciri (`188` §6): S1 planlama · S2 İşi Ver · S3 teslim · S4 kalan teslim · S5 sevk · S6 tahsilat · I1 tahsilat iptal · I2 sevk iptal · I3 teslim geri al · I4 plan geri al / emir sil · I5 sipariş iptal / Sil (Çöp). **Her aşamadan sonra 189** (`girdi` o ana kadar yapılanlarla) | 11 × (işlem 3–5 dk + 189 girdi / koşu / okuma 3–5 dk) = **66–110 dk** | her 189 koşusunda FARK 0, ÖLÇÜLEMEDİ 0 |
| **K1** | Son salt okurlar: 175, 171, 183, 180 sınıflama, 181 | 15 dk | temiz |
| **K2** | **190 BİTİŞ:** `siparis` = test siparişinin no'su, `dokunulan` P2'dekiyle AYNI, `test_cihazlar` dolu, `baslangic` = P2 metni. A1b yapıldıysa ikinci kez `baslangic` = ARA metniyle | 5–10 dk | §4 |
| **K3** | Karar ve kayıt: pencere bitiş saati; 190 / 189 sonuçları kayda; işe dönüş | 5–10 dk | §4'ün hepsi |

**Toplam:** P0 10 + P2 3–5 + A1 10–15 + A1b 3–5 + A2 10–15 + A3 5 + A4 10 + A5 10–15 + F0 5 + F 66–110 + K1 15 + K2 5–10 + K3 5–10
= **157–230 dk ≈ 2 sa 37 dk – 3 sa 50 dk, + Y (yedek)**. Önerilen ayrılan süre 5 saat + Y: aradaki 70 dk – 2 sa 20 dk payı, bir adımda geri dönüş
gerekirse (`surum.json` → 290 / 284 ve ilgili `…-geri-al.sql`, her biri 5–15 dk; §6) ve beklenmeyen bir FARK'ı okumak için.
Yedekten tam geri yükleme bu süreye SIĞDIRILMADI: süresi bilinmiyor ve **geri yükleme provası yapılmadı** (`188` §4.1).

## 4. Pencere bitiş ölçütleri (hepsi; biri eksikse pencere kapanmaz, iş başlamaz)

1. **Fiş:** 190 satır 50 (pencerede oluşturulan test dışı fiş) = **0**, satır 51 (pencerede iptal edilen test dışı fiş) = **0**; satır
   52'deki test fişleri yalnız test siparişinin fişleri.
2. **Fiş dışı yazma:** 190 BİTİŞ'te **hiç FARK yok** (satır 10, 20, 21, 22, 30, 40, 53, 60, 61, 62). `stk_ayar`'da (satır 40) yalnız
   kapı ve iki kurulum damgası değişebilir; izin listesinde olmayan yeni ya da kaldırılan alan FARK'tır.
3. **Görseller:** satır 53 (`storage.objects`, pencerede yeni + güncellenen dosya) **TAMAM (0)** olmalı. Pozitif sayı FARK. Tablo yok,
   okuma yetkisi yok ya da zaman sütunları yoksa ÖLÇÜLEMEDİ: o zaman görsel yüklemenin durduğu bu sorguyla kanıtlanmamıştır; pencere
   bu ölçütle kapanmaz — görseller panelden ayrıca doğrulanır ya da kullanıcı bunu bilerek karara bağlar.
4. **Test zinciri:** son 189 koşusu (I5) FARK 0, ÖLÇÜLEMEDİ 0.
5. **Son salt okurlar** (K1) temiz.
6. A1b yapıldıysa: BAŞLANGIÇ→ARA farkları test cihazının açılışıyla açıklandı; ARA→BİTİŞ'te FARK yok.

BİLGİ satırları (21 günlük kırılımı, 23 Tanımlar açılış görüntüsü, 31 sayaç artışları, pg_stat ipuçları) okunur ve kayda geçer;
yazmanın NEREYE yapıldığını gösterirler ama TAMAM / FARK kararı vermezler.

## 5. 190'ın sınırları ve pencereye etkisi

- **Personel dışı yazanlar da FARK verir** (bilerek susturulmadı): müşteri sitesi / portal (`site_*`: talep, kayıt, giriş, oturum),
  zamanlanmış gün sonu raporu (`gun_sonu_gonderim`, cron her 15 dk bakar, günde bir satır yazar) ve site bildirimi kaydı. 190 bunları
  "DIŞ KAYNAK" diye işaretler. Pencere gün sonu rapor saatine denk getirilmez (ya da o günün raporu gönderildikten sonraya konur);
  pencerede site talebi gelirse satır görülüp açıklanır — açıklanmadan TAMAM sayılmaz.
- `auth` (girişler, oturumlar) ve `public` dışındaki şemalar karşılaştırılmaz; girişler `gunluk`'te görünür.
- Pencerede yazılıp AYNI değere geri döndürülen satır içerik olarak görünmez — yalnız pg_stat ipucu (yerel sınama §5'te gösterildi:
  tetikleyiciler kapalıyken TAMAM; normal uygulama yazmasında `surum` tetikleyicisi alanı artırdığı için FARK). pg_stat sayıları sunucu
  yeniden başlarsa sıfırlanır; kanıt değil ipucudur.
- md5 her tablonun bütün satırlarını okur; canlı tablo boyutları bilinmediği için koşu süresi canlıda ölçülmedi (yerelde < 1 sn).
- Başlangıç koşusu sırasında bir cihaz yazarsa o satır iki tarafa da girmeyebilir — bu yüzden P2, P0 (bütün cihazlar kapalı) ve P1'den
  SONRA yapılır.
- Kapsam `189`'un bağlarıyla bulunur; test siparişi bulunamazsa (satır 61 ÖLÇÜLEMEDİ) test satırları ayrılamaz ve tablo FARK'ları
  anlamsızdır.

## 6. Bir adım tutmazsa

- **Sonraki adıma geçilmez, gerçek iş yine başlamaz.** FARK / ÖLÇÜLEMEDİ satırı kayda geçer; karar kullanıcının. Veri onarımı YOK.
- Geri dönüş sırası ve dosyaları `185` §4 / `188` §5'teki gibidir (ör. 180 → `180-…-geri-al.sql`; 178 → `178-…-geri-al.sql`, kapı 283'te
  kalır; 174 → önce `surum.json` → 290 ve test cihazı 290'da, sonra `174-…-geri-al.sql`). Her geri dönüşten sonra 175 ve 190 (aynı
  BAŞLANGIÇ metniyle) yeniden çalıştırılır: test dışı FARK yine 0 olmalı.
- Pencerede gerçek iş yapılmadığı için (§4 ölçüt 1–2 bunu ölçer) Ö4 yedeğine dönüş — gerekirse — yalnız kurulumu ve test kaydını geri
  alır. Ancak geri yükleme provası yapılmadığından bu yol **kanıtlanmış değildir**; süresi de bilinmiyor.

## 7. Yerel prova (7 Aralık) — `test/inceleme/claude-pencere-190.js`

Kurulum canlıdaki sıraya göre yerelde yeniden kuruldu: R18 şablonu (canlı eşdeğeri) → test kartları (fikstür) → kapı 186 → 174 →
kapı 283 → 178 → 180 → uygulama bir kez açıldı (taban) → ekranla 11 aşamalı zincir (`ZINCIR_FIKSTUR_HAZIR=1 ZINCIR_SABLON=<taban>`):
**383 denetim geçti · 0 kaldı · 0 ölçülemedi** (`…-190-zincir.txt`). Sonra 190 (`…-190-sonuc.txt`, **53 geçti · 0 kaldı**; ilk sürüm 40 / 0 idi, bağımsız inceleme sonrası §7.1):

- Depodaki hâli (girdi boş) = başlangıç koşusu: yalnız görüntü satırı. Dosyada `$` yok, tek deyim, yazma sözcüğü yok; koşu
  `begin transaction read only` içinde ve pg_stat yazma sayılarını değiştirmiyor.
- Taban görüntüsü → 11 aşamanın HER BİRİNDE FARK 0 (S1 … I5). I5'te: test dışı fiş oluşturulan 0, iptal edilen 0; test fişleri 4;
  13 cihaz grubu (her ekran adımı ayrı oturum); test cihazları girilince 13/13 TAMAM.
- Kurulum öncesi görüntü → kurulum sonrası: yalnız kapı, iki kurulum damgası ve iki yeni boş tablo; FARK 0.
- 21 bozulma, her biri ayrı kopyada — **hepsi beklenen satırda FARK:** test dışı yeni fiş, eski fişin iptali, **fişsiz** yeni sipariş,
  **fişsiz** cari kartı (telefon), **fişsiz** ürün fiyatı, Tanımlar, test ürününün adı (dokunulan kartın iş alanı), test personelinin
  vergi no'su, varyant ekleme, varyant silme, kasa hesabı ayarı, başka cihazdan günlük, eski tarihli geç günlük, test dışı silme arşivi,
  `stk_ayar` başka alan, yanlış kapı sürümü, 174 / 178 tablolarında test dışı satır, eski günün fiş sayacı, eksik `dokunulan` listesi,
  aynı değere yazma (tetikleyici açık → `surum` artar).
- Sınamanın bulduğu iki sorgu hatası düzeltildi: (1) silme arşivinde `veri` alanında sipariş / üretim kimliği olmayan satır, NULL
  karşılaştırması yüzünden sessizce eleniyordu (`coalesce`); (2) aynı tuzak kimliği boş satır için tablo özetinde (`coalesce`).
  Ayrıca `dokunulan` listesi artık görüntüye yazılıyor ve bitişte aynı olması isteniyor (ilk denemede başlangıç listesiz alınınca
  dokunulan kartlar FARK veriyordu).
- **Sınır olarak gösterildi:** tetikleyiciler kapalıyken aynı değere yazma → TAMAM, yalnız pg_stat ipucu.

Yerel provanın canlıyı temsil etmeyen yanları: veri köprüyle yazıldı (gerçek GoTrue / PostgREST değil); yerelde site / portal trafiği,
gün sonu cron'u ve `storage` şeması yok (satır 53 ölçülemedi); canlı tablo boyutları ve 283'ün canlıda ilk açılışta yazıp yazmadığı
bilinmiyor (A1b bunun için).

### 7.1 Bağımsız inceleme düzeltmesi (7 Aralık, kullanıcının GitHub'da kod okuması; kullanıcı sorguyu PostgreSQL'de çalıştırmadı)

İki eksik bildirildi; ikisi de eski sürümde (`4c301088…`) yerelde yeniden üretildi, sonra düzeltildi:

| Bulgu | Eski sürüm (aynı kopyada: pencerede 1 yeni dosya + `stk_ayar`'a yeni alan) | Yeni sürüm |
|---|---|---|
| Satır 53 görseller: `storage.objects` varsa durum BOŞ kalıyordu (0 da, pozitif de) | `53 … 1 | (boş)` | `53 … 1 | FARK · yeni 1 · güncellenen 0` |
| Satır 40: izin listesi dışındaki YENİ ayar alanı BİLGİ'ydi (geçişi durdurmazdı) | `40 stk_ayar.deneme_alan | BİLGİ | kurulumun eklediği alan` | `40 … | FARK | beklenmeyen YENİ ayar alanı — izin listesinde yok` |

Düzeltme: satır 53 önce tablonun varlığını, okuma yetkisini ve `created_at` / `updated_at` sütunlarını denetler (yoksa ÖLÇÜLEMEDİ ve
nedeni — sorgu hata verip bütün sonucu düşürmez), sonra pencerede yeni ve güncellenen dosyayı ayrı sayar: 0 TAMAM, pozitif FARK.
Satır 40'ta izin listesi (kapı = 1.744.283; `rez_tuketim_kurulum`, `car_tutar_kurulum` dolu) dışındaki her değişiklik FARK — yeni alan
(dolu ya da boş) ve kaldırılan alan dahil. Son seçimdeki güvenlik ağı artık boş durumu her zaman ÖLÇÜLEMEDİ yapar (TAMAM'a asla).

Eklenen sınamalar (hepsi geçti):
- Görseller: pencerede dosya yok (önceden 1 dosya var) → 0 TAMAM; yeni dosya → 1 FARK; önceden var olan dosya güncellendi → 1 FARK;
  ikisi birlikte → 2 FARK; tablo yok → ÖLÇÜLEMEDİ; tablo var ama sorguyu çalıştıran rolün okuma yetkisi yok (pencerede yeni dosya
  olduğu hâlde) → ÖLÇÜLEMEDİ, hata yok; zaman sütunu yok → ÖLÇÜLEMEDİ. Yerel şablonda Supabase'in `storage.objects`'i olmadığı için
  kopyada aynı adlı ve aynı zaman sütunlu tablo kuruldu — gerçek Supabase tablosunun bütün sütunları değil.
- Ayar (kurulum öncesi görüntü → kurulum sonrası): izinli kurulum alanı dolu → TAMAM; izinli alan boş → FARK (öbürleri TAMAM);
  beklenmeyen yeni alan dolu → FARK, boş → FARK (izinli alanlar TAMAM); var olan alan kaldırıldı → FARK.
- Boş durum: bütün koşular (51) güvenlik ağı KALDIRILMIŞ sorgu kopyasıyla yapıldı; durum sütununda boş ya da dört değer dışında satır
  **0**. Depodaki dosya (ağ ile) ve ağsız kopya I5'te aynı sonucu verdi.

## 8. Dosyalar

| Dosya | sha256 |
|---|---|
| `stok-v2/guvenlik/190-bakim-penceresi-yazma-denetimi-salt-okur.sql` | `a36e743b7d31d9a81764362700a8290b30c45bb8bd62018505a0d3cbecc82ed2` (önceki `4c301088…5e29` GEÇERSİZ, §7.1) |
| `stok-v2/guvenlik/189-canli-mutabakat-salt-okur.sql` | `71bdf85c6c8a69d6e6b4f8b9bd55b9c4a4eb909aa35d1802cdef3b28c39d0001` (bu turda değişmedi) |
