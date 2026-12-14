# A4 dilim 4 — hakediş düzeltmesi, teslim geri alma grubu, iptal talebi (M4-4): yerel sunucu uygulaması ve sınamaları — 14 Aralık 2026, YALNIZ YEREL

Kapsam belgesi: 235 (3. sürüm, §10; dal `claude/485-gecis-plani`). Ekran, ücret taşıma, canlı, main, yayın **YOK**. Bu belge
"hakediş tamamlandı" demez; yalnız 4. dilimin yerel sunucu katmanını ve ölçümlerini kaydeder.

## 0. Kullanıcı kararları (13. tur, özet)

- **S-1:** ayrı `hakedis.duzelt` hazırlama yetkisi; kesinleştirme mevcut onay + görüntüleme yetkileri (`stk2_a4o_yetki`); yetkili kişi
  kendi hazırladığını onaylayabilir.
- **S-2:** eksik iş miktarı / pay → yeni hakediş yolu. Kesinleşmiş payın yanlış birim ücretle eksik hesaplanması → kaynak satıra bağlı,
  gerekçeli **artı fiyat farkı** düzeltmesi; yeni iş miktarı veya hakediş hakkı yaratmaz.
- **S-3:** düzeltme kaynak hakedişin defterine yazılır; kaynak belge değişmez; yeni belge kendi onay tarihiyle kaydedilir.
- **S-4:** ödeme–hakediş eşleştirmesi yok; "ödendi" yok; ters bakiye → "Cari bakiyeye göre çalışandan alacak"; kesin "fazla ödeme" yok.
- **S-5:** yalnız mali eksi düzeltme iş miktarını yeniden hakedişe açmaz; miktar ve fiyat düzeltmeleri ayrı türler.
- **S-6:** teslimin içinden kısmi geri alma yok; birden çok kesin hakedişe bölünmüş teslim tek işlem grubunda; biri düşerse hiçbir şey
  kalmaz; önceki düzeltmeler sayılır, aynı bedel iki kez ters yazılmaz.
- **S-7:** talep kaydı; açılması stok / üretim / mali kayıt değiştirmez; "karşılandı" yalnız bağlı düzeltme başarıyla kesinleşince.

## 1. Dosyalar

| Dosya | Satır | md5 |
|---|---|---|
| `stok-v2/model2/M4-4-hakedis-duzeltme.sql` | 1078 | `bdb94bb7d187cdbe4cc054c810102ee0` |
| `stok-v2/model2/M4-4-hakedis-duzeltme-geri-al.sql` | 68 | `f3b0f37b17007cbd02e4d3df1ed89197` |
| `test/model2/a4d-sinama.js` | 794 | — |
| `test/model2/a4o-sinama.js`, `a4h-sinama.js`, `a4-sinama.js` | — | `A4_M44=1` kancası (M4-4 kuruluyken önceki dilimler); a4h'de H-K6 / H-P16 ad listelerine M4-3 + M4-4 uçları |

Önkoşul: A1–A4 + M4-2 + M4-3 kurulu ve değişmemiş (stk2 işlev parmak izi M4-3 hâli `a6861695fd71a99651b25a8479cda3b9`). M4-4 kurulu
hâlin izi: `11b5c44765ab28a51f004e8b6047d3b4` (son hâl; kur → geri al → yeniden kur: şema aynı, denetim görünümleri 0 / 0). Hata kodları M2450–M2459 (235 §10.7).

## 2. Ne yapıldı (sunucu)

Ayrıntı 235 §10'da; özet:

- **Veri:** `stk2_hakedis_duzeltme` (tek tür, tek çalışan; `teslim_geri_alma` / `miktar_eksi` / `fiyat_eksi` / `fiyat_arti`),
  `stk2_hakedis_duzeltme_kalem` (kesin kaynak satırına bağlı; hazırlama anındaki net), `stk2_mali_duzeltme_fis` (kaynak hakediş başına
  İŞ fişi + tek cari satırı, kaynak defteri, kendi tarihi, bakiye önce / sonra), `stk2_hakedis_duzeltme_talep`. Hepsi silinmez; yalnız tek
  durum geçişi; kesin kayıtlar hiç değişmez (M2455 / M2457).
- **Hesap sunucuda:** net = satır − Σ kesin düzeltme kalemi; geçerli birim ücret = son kesin fiyat kalemi. Yükte tutar alanı M2420.
  Kaynak sınırı (net aşımı, net 0, toplam 0) M2452; tür / yön / adım M2453.
- **Uçlar (11, `authenticated`):** hazırla, kesinleştir, reddet, iptal, talep aç, talep reddet, kaynak, önizle, liste, talepler, sonuç.
  `stk2_a4d_*` iç işlevleri (`stk2_a4d_kapat`, `stk2_a4d_fis_yaz` dahil) kapalı.
- **Kesinleştirme tek işlem:** yetki → Tanımlar FOR SHARE → istek defteri → belge kilidi → durum / sürüm → kilit sırası teslim işlemi →
  işçilik kayıtları → kaynak hakedişler → engeller kilit altında → görülen içerik → fiş + cari satırı + mali düzeltme fişi (iç denetim
  M2456) → (teslim türünde) A3 geri alma + talep karşılandı → son yetki → istek kapanır.
- **Dilim 2 / 3 değişiklikleri:** kayıt koruması ve taslak pay düşürme ölçütü **net kesin pay**; dilim 2 denetim görünümünün iki kuralı
  net payı 0 olan kesin satırı saymaz. Kesin paylı teslimin düz A3 geri alması yine M2437 (ileti düzeltme yolunu adlandırır).
- **Geri al:** veri varsa sayar ve durur; boşsa yedekten dilim 2 / 3 gövdelerini yazar; parmak izi M4-3 hâline dönmezse hepsini geri çevirir.

## 3. Sınama sonuçları (ölçülen)

`a4d-sinama.js` — gerçek yerel PostgreSQL 16, fikstür A3 kopyası + M4 + M4-2 + M4-3 + M4-4. Her yazma denemesinde `yarimsiz()` bütün
public tabloları (satır sayısı + md5) çağrı öncesi / sonrası karşılaştırır.

| Şablon | Sonuç | Çıktı |
|---|---|---|
| `den210_208` | **81 ✓ / 0 ✗, rc=0** | `test/model2/cikti/a4d-sinama-den210_208.txt` |
| `den210` | **81 ✓ / 0 ✗, rc=0** (ilk koşu 80 / 1 ✗, §4) | `test/model2/cikti/a4d-sinama-den210.txt` |

Gruplar: K (önkoşul, gidiş-dönüş, parmak izi, veri varken geri al, erişim — 8), Y (S-1 yetki — 12), S (kaynak sınırı — 7), D (çift
düzeltme / net hesap — 8), M (S-3 / S-4 / S-5 + hata enjeksiyonu — 11), G (S-6 grup — 8), T (S-7 talep — 7), I (istek / yanıt kaybı — 7),
E (iki oturum — 13).

Kullanıcının istediği ölçümler:

| İstek | Sınama | Sonuç |
|---|---|---|
| Yetki | D-Y1…Y12 | Hazırlama yalnız `hakedis.duzelt` + ücret + belge (hazırlayıcı, onaylayıcı, ücret görmeyen, belge görmeyen 42501); kesinleştirme / red onay yetkisiyle, `duzelt` tek başına 42501; kendi hazırladığını onaylama geçer, `olusturan` / `onaylayan` ayrı; teslim türünde A3 yetkisi ayrıca; yetki sonradan kaldırılınca yeniden gönderim ve sonuç ucu 42501. |
| Çift düzeltme | D-D1…D8, D-E1, D-E2, D-E10 | Aynı satıra iki taslak: ilki kesinleşince ikincisi bayat (M2451); net hesap önceki kesin düzeltmeleri sayar; teslim geri alması önceki eksi düzeltmeden kalan neti ters yazar, aynı bedel iki kez ters yazılmaz; eşzamanlı iki kesinleştirmede tek mali düzeltme fişi. |
| Kaynak sınırı | D-S1…S7 | Net aşımı / net 0 / toplam 0 M2452; adım dışı / fiyat yönü yanlış M2453; taslak (kesin olmayan) kaynak M2450; başka çalışanın satırı reddedilir; tam düşüşte yuvarlama artığı kalmaz. |
| Eşzamanlılık | D-E1…E13 | Aynı belge iki onaylayıcı: B bekler, M2450. Teslim düzeltmesi ↔ yeni kesin pay onayı (iki sıra), ↔ düz A3 geri alma, ↔ talep: kilit sırası bekletir, bayat olan M2451 / M2454, hiçbir şey yarım kalmaz. İlgisiz eşzamanlı onay (aynı çalışan) düzeltmeyi düşürmez (D-E6b). Kilitlenme (40P01) sayısı 0. |
| Yanıt kaybı | D-I1…I7 | Aynı istek yeniden → ilk sonuç (tek belge / tek fiş / A3 bir kez); farklı içerik M2426; başkasının isteği M2426; sonuç ucu sahibine ilk sonucu verir; ulaşmamış istek aynı kimlikle yeniden gönderilince tek kayıt. |
| Yarım kayıt yok | bütün ✗ dalları, D-M (enjeksiyon), D-G3 | Fiş, cari satırı, mali düzeltme fişi, belge durumu, istek kapatma, A3 geri alma, talep karşılama adımlarında enjekte hata (M2999): bütün tablolar birebir aynı. Grup içinde A3 geri alma düşerse iki kaynak hakedişin fişi de yazılmaz, talep açık kalır. |
| S-3 | D-M1…M3 | Düzeltme fişinin defteri kaynak mali fişin defteri (Tanımlar ayarı sonradan değişse de); cari tarihi kesinleştirme günü; kaynak hakediş başlığı / satırları / mali fiş / İŞ fişi / cari satırı bayt bayt aynı. |
| S-4 | D-M4 | Önizleme ve sonuç: "Cari bakiyeye göre çalışandan alacak" / "çalışana borç" / "sıfır"; "ödendi" ve "fazla ödeme" metni yok; ödeme / kasa tablosu değişmez. |
| S-5 | D-M5 | Mali miktar eksi düzeltmesi kaydı yeniden hakedişe açmaz: yeni taslağa ekleme M2432, aday listesinde bekleyen 0. |
| S-7 | D-T1…T7 | Talep açılması yalnız talep + istek tablosunu yazar; ikinci açık talep M2458; red; karşılandı yalnız başarılı kesinleştirmede, başarısız / reddedilen düzeltmeden sonra talep açık. |

Regresyon (M4-4 kuruluyken ve kurulu değilken, `den210_208`; çıktılar `test/model2/cikti/a4*-m44-*.txt`):

| Sınama | M4-4 kurulu | M4-4 kurulu değil |
|---|---|---|
| a4o (dilim 3) | 85 ✓ / 0 ✗, rc=0 | 85 ✓ / 0 ✗, rc=0 |
| a4h (dilim 2) | 95 ✓ / 0 ✗, rc=0 (ilk koşu 93 / 2 ✗, §4) | 95 ✓ / 0 ✗, rc=0 |
| a4 (dilim 1) | 124 ✓ / 0 ✗, rc=0 | 124 ✓ / 0 ✗, rc=0 |

Hepsi önceki turlardaki sayılarla aynı.

**a3 / a2 / a1 (14. tur ek koşusu, `den210_208`).** Bu sınamalarda M4 kancası yoktu (a3'te yalnız `A3_M4`); eklendi: a3 `A3_M44=1`
(A3_M4 ile birlikte M4-2 + M4-3 + M4-4), a1 / a2 `M4_EK` (boşlukla ayrılmış dosya listesi, A3'ün üstüne sırayla). M4-4'ün kendi katkısını
ayırmak için her biri üç durumda koşuldu: A4 paketi yok / yalnız M4 (dilim 1) / M4 + M4-2 + M4-3 + M4-4. Çıktılar `cikti/a{1,2,3}-*.txt`.

| Sınama | A4 yok | yalnız M4 | M4 … M4-4 |
|---|---|---|---|
| a3 (bütün gruplar) | 260 / 0 / 0⚠ | 260 / 0 / 0⚠ | **260 / 0 / 0⚠** |
| a2 (A3 kurulu; Ş hariç, R dahil) | 88 / 0 / 1⚠ | 59 / 1 ✗ (çöküş) | 59 / 1 ✗ (çöküş) |
| a2 (A3 kurulu; Ş ve R hariç) | 79 / 0 / 0⚠ | 79 / 0 / 0⚠ | **79 / 0 / 0⚠** |
| a1 (A2 + A3 kurulu) | 184 / 0 / 2⚠ | 179 / 5 ✗ / 2⚠ | 179 / 5 ✗ / 2⚠ |
| a1 (yalnız A1) | 182 / 0 / 2⚠ | — | — |

- **a2 R grubu:** fikstür D0'da eski modelde iki açık üretim (SNM-R0 / R1) yaratıp D1'e geçmeye çalışıyor; M4 (dilim 1) kuruluyken D1 geçiş
  önkoşulu bunu tasarım gereği durduruyor («D1'e geçilemez: 2 açık eski üretim var»). Aynı çöküş yalnız M4 ile de var — M4-4 kaynaklı
  değil. a3 bu yüzden M4'ü D1 açıldıktan SONRA kurar; a2'nin R fikstüründe böyle bir düzen yok. R grubu M4 kuruluyken **ölçülmedi**.
- **a1'in 5 ✗'i yapısal ve yalnız M4 ile de birebir aynı** (kontrol adları ve sonuçları `diff` ile aynı): Ö-7b / Ö-7d tetikleyici listeleri ve
  E-2 / E-2b açık işlev listesi yalnız A1–A3'ü tanıyor; Y2d' A3 → A2 → A1 geri alma sırası, A4 paketleri önce geri alınmadığı için A3 geri
  alında duruyor. M4 … M4-4 kuruluyken açık fazladan 45 işlevin hepsi bilinen A4 uçları (dilim 1: 10, M4-2: 19, M4-3: 5, M4-4: 11);
  `stk2_a4*` önekli iç işlevlerden hiçbiri açık değil. A1'in davranış kontrolleri değişmedi; ⚠'lar önceden kayıtlı S-3 / REZ SINIR notları.
- Sonuç: M4-4 a1 / a2 / a3'te **yeni bir fark yaratmıyor**; görülen farklar M4 dilim 1'in kurulu olmasından.

**a1 beklenen listeleri A4 kurulu hâl için (14. tur devamı).** Yukarıdaki 5 yapısal ✗ gevşetilmeden, ADLA genişletildi
(`test/model2/a1-sinama.js`). Hangi A4 paketinin kurulu olduğu `M4_EK`'teki DOSYA ADLARINDAN okunur (veritabanından çıkarılmaz; tanınmayan
dosya adı sınamayı durdurur). Paket paket açık listeler:

| Kontrol | M4 (dilim 1) | M4-2 | M4-3 | M4-4 |
|---|---|---|---|---|
| Ö-7b mevcut tablo tetikleyicisi | car_hareket / stk_fis `a0_stk2_a4_iscilik_koru`, uretim `a0_stk2_a4_uretim_mali_koru` | — | car_hareket / stk_fis `a1_stk2_a4o_fis_koru` | car_hareket / stk_fis `a2_stk2_a4d_fis_koru` |
| Ö-7d A1 tablo tetikleyicisi | stk2_ayar `stk2_a4_gecis_onkosul` | — | — | — |
| E-2 kullanıcı işlevi | 10 | 19 | 5 | 11 |

E-2b aynı genişletilmiş kullanıcı listesinin dışındaki her stk2 işlevini kapalı ölçer (M4…M4-4: iç işlev 157, açık 0, varsayılan haklı 0).
Y2d' A4 kuruluyken önce A4 paketlerini KURULUŞUN TERS sırasıyla geri alır (M4-4 → M4-3 → M4-2 → M4), sonra A3 → A2 → A1; şema A1 öncesiyle
ve dokunulmaz tabloların içeriği aynı. Koşular (`den210_208`, tek tek, rc=0):

| Durum | Sonuç | Çıktı |
|---|---|---|
| yalnız A1 | 182 / 0 / 2⚠ | `a1-a4l-yalniz-a1.txt` |
| A2 + A3 (A4 yok) | 184 / 0 / 2⚠ | `a1-a4l-m44-yok.txt` |
| A2 + A3 + M4 | 184 / 0 / 2⚠ | `a1-a4l-m4-yalniz.txt` |
| A2 + A3 + M4 + M4-2 | 184 / 0 / 2⚠ | `a1-a4l-m4-2.txt` |
| A2 + A3 + M4 … M4-4 | **184 / 0 / 2⚠** | `a1-a4l-m44-kurulu.txt` |

2 ⚠ önceden kayıtlı S-3 SINIR / REZ SINIR notlarıdır (A4 ile değişmedi). M4 + M4-2 + M4-3 (M4-4'süz) ara durumu koşulmadı ve
kullanıcı kararıyla (14 Aralık) yalnız tabloyu doldurmak için koşulmayacak; sınır açık kalır.

**Kabul kanıtındaki yeri (kullanıcı değerlendirmesi, 14 Aralık):** bu tablo A4 kuruluyken A1'in **yapısal uyumunu** (tetikleyici, açık /
kapalı işlev, geri alma sırası) ve A1 davranış sınamalarının değişmediğini gösterir. 4. dilimin **mali düzeltme davranışını göstermez**;
onun kanıtı yukarıdaki a4d tablosudur. 184 / 0 tek başına "mali düzeltme tamamlandı" anlamına gelmez.

## 4. İlk koşular (dürüst kayıt)

- **İlk kurulum** düştü: dilim 2 denetim görünümünün metin değiştirmesi "tam birer kez bulunamadı" — `pg_get_viewdef` parantezli biçim
  üretiyor. Desen düzeltildi; sonra kur → geri al → şema karşılaştırması → yeniden kur geçti (şema aynı, denetimler 0 / 0).
- **Sınama dosyası hataları** (davranış değil): tanımsız yardımcı adı, işlem bloğu dışında işlem içi yardımcı, sayaç tablosu adı
  (`fis_sayac`), A3 istek tablosu adı (`stk2_istek`), D-K7'nin 5. adımında beklenen kod (M4-3 koruması M2447 önce yakalıyor; yalnız ret beklenir).
- **Gerçek bulgu (D-E6):** yeni pay onayı açıkken teslim düzeltmesi kesinleştirilince sonuç M2456 (iç denetim) idi — hiçbir şey yazılmadı,
  güvenli ama yanlış nedenle: kesinleştirme işçilik kaydını kilitlemiyor, bayatlığı kilitsiz okuyordu; ayrıca bakiye sonrası yeniden
  okunduğu için ilgisiz eşzamanlı cari hareketi işlemi düşürebiliyordu. Düzeltme: kayıt kilidi (teslim işlemi → kayıtlar → kaynak
  hakedişler) ve `bakiye_sonra = bakiye_once − fark` + yazılan satırın alan alan denetimi. Sonra D-E6 M2451 («kalem kümesi değişti»),
  yeni D-E6b (ilgisiz onay altında geçer) ✓.
- **D-E10:** hazırlama kilit istemiyor sanılmıştı; ölçümde kalem yazarken kaynak hakediş yabancı anahtar kilidinde bekliyor. Taslak bayat
  doğuyor ve kesinleştirilemiyor (çift düzeltme yok); kontrol metni ölçüme göre düzeltildi.
- **`_sonuc` ucu** ilk hâlde kayıt yoksa yetki denetlemeden null dönüyordu; yetki her durumda denetlenir oldu.
- **a4h M4-4 kurulu ilk koşu 93 ✓ / 2 ✗** (`cikti/a4h-m44-kurulu-ilk.txt`): H-K6 ve H-P16 sabit ad listeleri M4-3 / M4-4 uçlarını
  tanımıyordu. Sıra gerçekten doğru (her uçta yetki defter okumasından önce; `stk2_a4d_kapat` yetkiyi çağıran red / iptal uçlarında
  denetlenen, authenticated'a kapalı iç gövde). Listeler ADIYLA genişletildi (sayı artırılmadı); H-K6 ayrıca `stk2_a4d_*` iç işlevlerinin
  kapalı olduğunu denetler.
- **a4d `den210` ilk koşu 80 ✓ / 1 ✗** (`cikti/a4d-sinama-den210-ilk.txt`): D-M10'da üç ret de doğru kodla (M2451) döndü ama yarım kayıt
  karşılaştırması "farklı" dedi, fark listesi BOŞTU. Neden sınama aracı: `degismezlik` sorgusu `union all` ile sırasız döner, `esit`
  JSON karşılaştırması anahtar sırasına duyarlı. Bu yalnız yanlış ✗ üretebilir, yanlış ✓ değil. a4d'deki dört anlık görüntü karşılaştırması
  tablo tablo karşılaştırmaya (`ozEsit`) çevrildi; iki şablonda da 81 / 0. a4o / a4h'deki aynı kalıp değiştirilmedi (geçiyorlar; yalnız
  yanlış ✗ riski taşır).

## 5. Seçimler (benim seçimim, kararla değiştirilebilir)

1. Taslak içeriği değişmez; değişiklik = iptal + yeni taslak.
2. Teslim türünün kesinleştirilmesinde yetki aktarımı yok: A3 geri alma kesinleştirenin oturumuyla, kendi yetkisiyle (`stok.silme` +
   `uretim.teslim_al`) çalışır.
3. İptal: herhangi bir `hakedis.duzelt` yetkilisi (yalnız hazırlayan değil).
4. Bakiye kapsamı istemcinin `cariBakiyeleri` + `defterKapsar` kuralıyla: TRY, iptal olmayan satırlar, Σ Borç − Σ Alacak; `resmiTutar` ayrımı yok.
5. Talep yalnız teslim türü için (miktar / fiyat düzeltmesinin talebi yok).
6. Düzeltme başına kaynak hakediş sayısı kadar mali düzeltme fişi (kaynak defter farklı olabileceği için tek fiş değil).

## 6. Ölçülmeyenler

Ekran (yok), ücret taşıma, canlı veri ve canlı şema, `resmiTutar` taşıyan cari satırlarıyla bakiye, çok para birimli cari, uzun süreli
yük ve performans, ödeme–hakediş eşleştirmesi (bu dilimde yapılmadı), fason fatura dilimiyle etkileşim (dilim yok), a2 R grubu M4 kuruluyken
(D1 önkoşulu fikstürü durduruyor), a1'in M4 + M4-2 + M4-3 (M4-4'süz) ara durumu.
