# A4 dilim 4 — hakediş düzeltmesi, teslim geri alma grubu, iptal talebi (M4-4): yerel sunucu uygulaması ve sınamaları — 14 Aralık 2026, YALNIZ YEREL

> **YEREL KABUL (14 Aralık, kullanıcı):** 4. dilimin SUNUCU kapsamı yerelde kabul edildi — koşulu (bakiye yönü + defter / para birimi
> düzeltmeleri yapılmış ve ilgili sınamalar geçmiş) §2a / §3 ölçümleriyle sağlandı. Aynı turda kesin hakediş liste ucu eklendi ve sınandı (§8).
> Kabul YALNIZ yerel sunucu katmanıdır: canlı, `main`, yayın, ücret taşıma YOK; "mali düzeltme tamamlandı" / "hakediş tamamlandı"
> anlamına GELMEZ (ekranlar ayrı tur, 236).

Kapsam belgesi: 235 (3. sürüm, §10; dal `claude/485-gecis-plani`). Ekran, ücret taşıma, canlı, main, yayın **YOK**. Bu belge
"hakediş tamamlandı" demez; yalnız 4. dilimin yerel sunucu katmanını ve ölçümlerini kaydeder.

## 0. Kullanıcı kararları (13. tur, özet)

- **S-1:** ayrı `hakedis.duzelt` hazırlama yetkisi; kesinleştirme mevcut onay + görüntüleme yetkileri (`stk2_a4o_yetki`); yetkili kişi
  kendi hazırladığını onaylayabilir.
- **S-2:** eksik iş miktarı / pay → yeni hakediş yolu. Kesinleşmiş payın yanlış birim ücretle eksik hesaplanması → kaynak satıra bağlı,
  gerekçeli **artı fiyat farkı** düzeltmesi; yeni iş miktarı veya hakediş hakkı yaratmaz.
- **S-3:** düzeltme kaynak hakedişin defterine yazılır; kaynak belge değişmez; yeni belge kendi onay tarihiyle kaydedilir.
- **S-4:** ödeme–hakediş eşleştirmesi yok; "ödendi" yok; ters bakiye → "Cari bakiyeye göre çalışandan alacak"; kesin "fazla ödeme" yok.
  Yön ve kapsam 14 Aralık'ta netleştirildi (§2a): bakiye kaynak defterin bakışında ve para biriminde hesaplanır; hesaplanamıyorsa sayı
  üretilmez.
- **S-5:** yalnız mali eksi düzeltme iş miktarını yeniden hakedişe açmaz; miktar ve fiyat düzeltmeleri ayrı türler.
- **S-6:** teslimin içinden kısmi geri alma yok; birden çok kesin hakedişe bölünmüş teslim tek işlem grubunda; biri düşerse hiçbir şey
  kalmaz; önceki düzeltmeler sayılır, aynı bedel iki kez ters yazılmaz.
- **S-7:** talep kaydı; açılması stok / üretim / mali kayıt değiştirmez; "karşılandı" yalnız bağlı düzeltme başarıyla kesinleşince.

## 1. Dosyalar

| Dosya | Satır | md5 |
|---|---|---|
| `stok-v2/model2/M4-4-hakedis-duzeltme.sql` | 1156 | `dccc56db98fa449d1fb9fdb6f35fb1b1` (14 Aralık kesin hakediş liste ucu, §8; önceki `01986e74…` 1129 satır — bakiye netleştirmesi; daha önceki `bdb94bb7…`, 1078) |
| `stok-v2/model2/M4-4-hakedis-duzeltme-geri-al.sql` | 68 | `f3b0f37b17007cbd02e4d3df1ed89197` |
| `test/model2/a4d-sinama.js` | 946 | — (B grubu; §8 liste ucu D-Y13…Y16, D-K6 12 uç) |
| `test/model2/a4o-sinama.js`, `a4h-sinama.js`, `a4-sinama.js` | — | `A4_M44=1` kancası (M4-4 kuruluyken önceki dilimler); a4h'de H-K6 / H-P16 ad listelerine M4-3 + M4-4 uçları |

Önkoşul: A1–A4 + M4-2 + M4-3 kurulu ve değişmemiş (stk2 işlev parmak izi M4-3 hâli `a6861695fd71a99651b25a8479cda3b9`). M4-4 kurulu
hâlin izi: `0804273908275a4a110e88861a2697e9` (14 Aralık liste ucundan sonra; iki ayrı kurulumda aynı; geri al → `a6861695…`'ya
döner; D-K3 kur → geri al → şema karşılaştırması geçer). Önceki izler `695d6f77…` (bakiye netleştirmesi) ve `11b5c447…` artık GEÇERSİZ. Hata kodları M2450–M2459 (235 §10.7).

## 2. Ne yapıldı (sunucu)

Ayrıntı 235 §10'da; özet:

- **Veri:** `stk2_hakedis_duzeltme` (tek tür, tek çalışan; `teslim_geri_alma` / `miktar_eksi` / `fiyat_eksi` / `fiyat_arti`),
  `stk2_hakedis_duzeltme_kalem` (kesin kaynak satırına bağlı; hazırlama anındaki net), `stk2_mali_duzeltme_fis` (kaynak hakediş başına
  İŞ fişi + tek cari satırı, kaynak defteri, kendi tarihi, bakış başına bakiye `bakiye` jsonb — §2a), `stk2_hakedis_duzeltme_talep`. Hepsi silinmez; yalnız tek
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

## 2a. Cari bakiyesinin yönü ve kapsamı (14 Aralık netleştirmesi)

**Neden:** raporun S-4 satırı "ters bakiye → çalışandan alacak", D-M1 ise "çalışandan alacak: 25" yazıyordu; sohbette verdiğim özette de
"bakiye ters dönerse 'çalışana borç' yazılır" demiştim. Bu son ifade YANLIŞ YÖNLÜ / belirsizdi. Doğrusu aşağıdadır ve sayısal örneklerle
sınandı (D-B1, D-B2; istemcinin kendi işleviyle karşılaştırılarak).

**Kural (istemcinin `cariBakiyeleri` kuralı, `src/200-cari-sabit.jsx`):** bakiye = Σ Borç − Σ Alacak, para birimi başına.

| İşaret | Anlamı | Ekran metni (sunucu üretir) |
|---|---|---|
| > 0 | cari (çalışan) BİZE borçlu | "Cari bakiyeye göre **çalışandan alacak**: X TRY" |
| < 0 | biz çalışana borçluyuz | "Cari bakiyeye göre **çalışana borç**: X TRY" |
| 0 | — | "Cari bakiye sıfır" |

Hareketlerin yönü: hakediş onayı **Alacak** (bakiye azalır — çalışana borçlanırız); çalışana ödeme **Borç** (artar); **eksi düzeltme
Borç** (artar); **artı fiyat farkı Alacak** (azalır).

**Sayısal örnekler (ölçülen):**

| Sınama | Hareketler | Bakiye | Metin |
|---|---|---|---|
| D-B1 | açılış: çalışana borç 100 (Alacak) → hakediş 50 (Alacak) → ödeme 120 (Borç) → eksi düzeltme 25 (Borç) | 0 → −100 → −150 → −30 → **−5** | "çalışana borç: 5 TRY"; kesinleşince sunucu −5 = istemci −5 |
| D-B2 | avans 40 (Borç) üstüne → eksi düzeltme 12,5 (Borç) | 35 → **47,5** | "çalışandan alacak: 47.5 TRY"; sunucu = istemci |
| D-M1 | ödeme hakedişi kapatmış (bakiye 0) → eksi 25 (Borç) | 0 → **25** | "çalışandan alacak: 25 TRY" |
| D-M7 | bakiye 10 → artı fiyat farkı 20 (Alacak) | 10 → **−10** | "çalışana borç: 10 TRY" |

Yani S-4'ün "ters bakiye → çalışandan alacak" ifadesi, eksi düzeltmenin bakiyeyi sıfırın ÜSTÜNE taşıdığı (çalışana fazla ödenmiş görünen)
durumdur; "çalışana borç" ise bakiyenin eksi kaldığı / eksiye geçtiği durumdur. İkisi çelişmez; benim özetimdeki cümle hatalıydı.

**Kapsam:** bakiye kaynak defterin **bakışında** hesaplanır (istemcinin `defterKapsar` + `hareketDefterde` kuralı); iptal satırları
girmez.

| Kaynak defter (düzeltme fişinin defteri) | Gösterilen bakış(lar) | Bakışa giren satırlar |
|---|---|---|
| Genel | Genel | defteri Genel / boş + Muhasebe (asıl tutar) |
| Resmi | Resmi | Resmi + Muhasebe (`resmiTutar` / `resmiPB` varsa onlar, yoksa asıl tutar) |
| Muhasebe | Genel **ve** Resmi (ikisi ayrı) | yukarıdaki gibi, her bakış kendi kuralıyla |

Ölçüm: D-B3 (Genel 37,5 — Resmi satırı ve iptal satırı girmedi; Resmi 993 = 1000 − Muhasebe `resmiTutar` 7), D-B4 (Resmi kaynak, tek
bakış 968 → 973), D-B8 (Muhasebe kaynak, iki bakış: Genel 25 → 37,5; Resmi 948 → 960,5) — hepsi istemci işleviyle aynı.

**Desteklenmeyen durum — "Bu kapsamda bakiye hesaplanamıyor":** sunucu sayı ÜRETMEZ, başka tutarları toplamaz:

- bakışta TRY dışı sıfır olmayan bakiye var (kur çevrimi yapılmaz, TRY ile toplanmaz; istemci de para birimlerini ayrı gösterir) — D-B5;
- Resmi bakışında `resmiPB` dolu ama `resmiTutar` sayı olarak okunamıyor — D-B9.

O bakışın kaydında `durum: hesaplanamiyor` ve `neden` bulunur; `once` / `sonra` alanı YOKTUR; metinde rakam yoktur. Öteki bakış (ör. Resmi)
etkilenmez (D-B5'te Resmi 973 hesaplandı). TRY dışı bakiye sıfıra dönünce bakış yeniden hesaplanır (D-B7: 50 = istemci).

**Bu sınır mali düzeltmenin kendisi değildir:** bakiye yalnız bilgi içindir. Düzeltmenin tutarı, yönü, defteri ve kesinleşmesi
bakiyeden bağımsızdır; bakiye hesaplanamasa da düzeltme kesinleşir (D-B6: Borç 12,5 Genel yazıldı, kaynak satır net 1 → 0 adet /
12,5 → 0; kayıtlı bakış "hesaplanamiyor"). Önizleme bunu `bakiye_notu` ile açıkça yazar: "Cari bakiyesi yalnız bilgi içindir: düzeltmenin
tutarı, yönü ve defteri bakiyeden bağımsızdır. Bakiye hesaplanamasa da düzeltme kesinleştirilebilir."

**Yapı değişikliği:** `stk2_mali_duzeltme_fis.bakiye_once` / `bakiye_sonra` (sayı) yerine `bakiye` jsonb (1–2 bakış; her biri `bakis`,
`durum`, hesaplandıysa `para_birimi` TRY / `once` / `sonra`, değilse `neden`). Görülen içerik bakışları da taşır: önizlemeden sonra
bakiye değişirse kesinleştirme M2451 (bayat) döner (D-M10; değişmeden kalan davranış).

## 3. Sınama sonuçları (ölçülen)

`a4d-sinama.js` — gerçek yerel PostgreSQL 16, fikstür A3 kopyası + M4 + M4-2 + M4-3 + M4-4. Her yazma denemesinde `yarimsiz()` bütün
public tabloları (satır sayısı + md5) çağrı öncesi / sonrası karşılaştırır.

| Şablon | Sonuç | Çıktı |
|---|---|---|
| `den210_208` | **95 ✓ / 0 ✗, rc=0** (14 Aralık liste ucundan sonra; bakiye netleştirmesinde 91 / 0; önceki 81 / 0) | `test/model2/cikti/a4d-sinama-den210_208.txt` |
| `den210` | **95 ✓ / 0 ✗, rc=0** (bakiye netleştirmesinde 91 / 0; önceki 81 / 0; daha önceki ilk koşu 80 / 1 ✗, §4) | `test/model2/cikti/a4d-sinama-den210.txt` |

Gruplar: K (önkoşul, gidiş-dönüş, parmak izi, veri varken geri al, erişim — 8), Y (S-1 yetki — 12 + liste ucu 4, §8), S (kaynak sınırı — 7), D (çift
düzeltme / net hesap — 8), M (S-3 / S-4 / S-5 + hata enjeksiyonu — 11), G (S-6 grup — 8), T (S-7 talep — 7), I (istek / yanıt kaybı — 7),
E (iki oturum — 13), B (cari bakiyesi yönü / kapsamı / hesaplanamıyor — 10; §2a).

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
| S-4 | D-M1, D-M4, D-M6, D-M7, D-B1…B10 | Önizleme ve sonuç: "Cari bakiyeye göre çalışandan alacak" / "çalışana borç" / "sıfır" / "bu kapsamda bakiye hesaplanamıyor"; yön ve kapsam istemci kuralıyla birebir (§2a); "ödendi" ve "fazla ödeme" metni yok; ödeme / kasa tablosu değişmez. |
| S-5 | D-M5 | Mali miktar eksi düzeltmesi kaydı yeniden hakedişe açmaz: yeni taslağa ekleme M2432, aday listesinde bekleyen 0. |
| S-7 | D-T1…T7 | Talep açılması yalnız talep + istek tablosunu yazar; ikinci açık talep M2458; red; karşılandı yalnız başarılı kesinleştirmede, başarısız / reddedilen düzeltmeden sonra talep açık. |

Regresyon (M4-4 kuruluyken ve kurulu değilken, `den210_208`; çıktılar `test/model2/cikti/a4*-m44-*.txt`). **14 Aralık bakiye
netleştirmesinden sonra yalnız ilgili olanlar yeniden koşuldu** (kullanıcı: "Yalnız ilgili sınamaları yap"): a4h M4-4 kurulu **95 ✓ / 0 ✗,
rc=0**; a1 A2 + A3 + M4 … M4-4 **184 ✓ / 0 ✗ / 2 ⚠, rc=0**. a4o, a4 ve M4-4 kurulu değilken olan sütun bir önceki M4-4 hâliyle
(`bdb94bb7…`) ölçülmüştür; bakiye değişikliği yalnız M4-4'ün kendi işlevlerine dokunduğu için bu turda yeniden koşulmadı — yeni hâlle
**ölçülmedi**.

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
4. Bakiye kapsamı (14 Aralık netleştirmesi; artık seçim değil, istemcinin `cariBakiyeleri` + `defterKapsar` + `hareketDefterde`
   kuralının aynısı — §2a). Seçim olarak kalan: Muhasebe kaynaklı düzeltmede Genel ve Resmi bakışlarının İKİSİNİN de gösterilmesi.
7. "Hesaplanamıyor" ölçütleri: bakışta TRY dışı sıfır olmayan bakiye; okunamayan `resmiTutar`. Bakiye önizlemesi yalnız TRY bakiyeyi sayıyla
   gösterir (düzeltme fişi hep TRY).
5. Talep yalnız teslim türü için (miktar / fiyat düzeltmesinin talebi yok).
6. Düzeltme başına kaynak hakediş sayısı kadar mali düzeltme fişi (kaynak defter farklı olabileceği için tek fiş değil).

## 6. Ölçülmeyenler

Ekran (yok), ücret taşıma, canlı veri ve canlı şema (bakiye kuralı istemci koduyla ve yerel yapay satırlarla karşılaştırıldı; canlıdaki
gerçek `resmiTutar` / çok para birimli cari dağılımı **ölçülmedi**), kur çevrimiyle bakiye (yapılmaz), uzun süreli yük ve performans, ödeme–hakediş eşleştirmesi (bu dilimde yapılmadı), fason fatura dilimiyle etkileşim (dilim yok), a2 R grubu M4 kuruluyken
(D1 önkoşulu fikstürü durduruyor), a1'in M4 + M4-2 + M4-3 (M4-4'süz) ara durumu, a4o / a4 / a3 / a2'nin yeni M4-4 hâliyle koşusu.

## 7. Yerel kabul kaydına SUNUŞ (14 Aralık) — KABUL EDİLDİ (yerel, 14 Aralık, kullanıcı)

Kullanıcı (aynen): "4. dilimin sunucu kapsamını, önceki mesajdaki bakiye yönü ve defter/para birimi düzeltmeleri yapılıp ilgili sınamalar
geçtiyse yerelde kabul ediyorum. Yapılmadıysa önce onları tamamla; kabul edilmiş kaydetme." Koşul: düzeltmeler §2a'da; ilgili sınamalar a4d
91 / 0 (iki şablon, B grubu), a4h 95 / 0, a1 184 / 0 / 2⚠ — kabul mesajından ÖNCE ölçülmüştü. Liste ucundan sonra yeniden: a4d 95 / 0 (iki
şablon), a4h 95 / 0, a1 184 / 0 / 2⚠ (§8). Aşağıdaki tablo sunuş anındaki metindir (tarih kaydı için korunur).

Sunuş metni: Bu bölüm kabul DEĞİLDİR; 4. dilimin ölçülen sunucu kapsamını kullanıcının yerel kabul kararına sunar. Canlı / main / yayın / ekran /
ücret taşıma bu kapsamın dışındadır. "Mali düzeltme tamamlandı" anlamına gelmez: kullanıcı ekranı yoktur (kapsam belgesi 236, kod yok).

| Sunulan | Dayanak (ölçüm) | Sınır |
|---|---|---|
| S-1 yetki ayrımı | D-Y1…Y12 | — |
| S-2 artı fiyat farkı (miktar / hak yaratmaz) | D-S, D-M7, D-D | — |
| S-3 kaynak defter, kendi tarihi, kaynak değişmez | D-M1…M4 | — |
| S-4 bakiye esaslı gösterim; yön + kapsam istemci kuralıyla; hesaplanamıyor | D-M1, M6, M7, D-B1…B10 | canlı dağılım ölçülmedi; kur çevrimi yok |
| S-5 miktar / fiyat ayrı tür; eksi düzeltme hak açmaz | D-M5 | — |
| S-6 bölünmüş teslim tek işlem; önceki düzeltmeler sayılır | D-G1…G8, D-D | — |
| S-7 talep | D-T1…T7 | — |
| Eşzamanlılık / yanıt kaybı / yarım kayıt yok | D-E1…E13, D-I1…I7, enjeksiyon | uzun süreli yük ölçülmedi |
| Kur / geri al gidiş-dönüş, parmak izi | D-K1…K8; iz `695d6f77…` / geri al `a6861695…` | — |
| Önceki dilimlerle uyum | a4h 95 / 0, a1 184 / 0 / 2⚠ (yeni hâl); a4o 85 / 0, a4 124 / 0, a3 260 / 0 (önceki M4-4 hâli) | a4o / a4 / a3 / a2 yeni hâlle ölçülmedi; a2 R grubu M4 ile ölçülmedi |

**Ekran açısından bilinen sunucu eksiği (kabul kararına girdi olarak):** S-1'e göre yalnız `hakedis.duzelt` yetkilisi düzeltme
hazırlayabilir, ama kesin hakedişleri listeleyen iki uç onay ya da hazırlama yetkisi istiyor; bu kullanıcı kaynak hakedişin kimliğini
ekrandan bulamaz. Sunucu kuralları doğru çalışıyor (ölçüldü); eksik olan salt okur bir liste ucudur. Öneri ve ayrıntı 236 §8.1 —
yapılmadı, kullanıcı onayı bekliyor. → **Kullanıcı onayladı ve uygulandı (14 Aralık): §8.**

## 8. Kesin hakediş liste ucu (14 Aralık; 236 §8.1, kullanıcı onayıyla)

Kullanıcı (aynen): "Salt okur liste ucunu ekleyip sına. Düzeltme yetkisi tek başına mali belge görme hakkı vermesin: hakedis.duzelt yanında
ücret görme ve ilgili Üretim/Cari görüntüleme yetkileri aransın. Onay yetkisi zorunlu olmasın. Yalnız gerekli kesin hakediş alanları dönsün;
yetkisiz doğrudan çağrılar reddedilsin."

- Uç: `stk2_hakedis_duzeltme_kaynaklari(p_personel text default null)`, `stable security definer`, yazma YOK. Yetki `stk2_a4d_yetki()` =
  `hakedis.duzelt` + `ucret.gor` + Üretim ve Cari görüntüleme (`stk2_a4_iscilik_belge`); `hakedis.onayla` ARANMAZ. Erişim: `authenticated`
  (öteki uçlarla aynı ERİŞİM dizisi); geri al `stk2_hakedis_duzeltme_%` kalıbıyla düşürür (geri al dosyası değişmedi).
- Dönen alanlar (yalnız 13): `hakedis_id, personel_id, personel_ad, donem_bas, donem_bit, defter, cari_tarih, fis_no, satir_sayisi,
  net_satir_sayisi, kesin_tutar, net_tutar, taslak_duzeltme_sayisi`. Yalnız `durum = 'kesin'` hakedişler. Kişi kimliği (hazırlayan /
  onaylayan), iç mali fiş ya da cari satırı kimliği DÖNMEZ (fiş no görünen belge numarasıdır). Net değerler `stk2_a4d_net` ile (önceki kesin
  düzeltmeler sayılır).
- Seçim: onaylayıcı bu ucu çağıramaz (kendi listesi `stk2_hakedis_onay_listesi`); okur yetkisi (`duzelt` YA DA `onayla`) yerine hazırlama
  yetkisi kullanıldı, çünkü uç yalnız hazırlama ekranının kaynak seçimi içindir.

| Kod | Ölçülen (den210_208 ve den210) |
|---|---|
| D-Y13 | Yalnız kesin hakedişler (3 / 3; onaysız taslak listede yok); alan kümesi tam 13 alan; çağrı öncesi / sonrası bütün tablolar aynı |
| D-Y14 | Değerler SQL net hesabıyla aynı: kesin 50 → net 25 (önceki kesin düzeltme sayıldı), açık taslak düzeltme 1; teslimi geri alınan hakedişte net 0 / net satır 0 |
| D-Y15 | `p_personel` süzgeci: yalnız o çalışanın kesin hakedişleri; olmayan çalışanda boş |
| D-Y16 | 42501 + satır yok + yazma yok: hazırlayıcı (hakedis.hazirla), onaylayıcı (onay + ücret + belge, duzelt yok), A3 yetkili onaylayıcı, duzelt ücretsiz, duzelt belgesiz, talep yetkilisi, duzelt'i sonradan kaldırılan |
| D-K6 | Erişim listesi 12 uç (önceki 11 + bu uç) |

Regresyon (liste ucundan sonra, aynı kurulum): a4d **95 ✓ / 0 ✗** (`den210_208`, `den210`), a4h M4-4 kurulu **95 ✓ / 0 ✗**, a1 A2 + A3 + M4
… M4-4 **184 ✓ / 0 ✗ / 2 ⚠** (⚠: S-3 SINIR ve REZ SINIR, önceki koşularla aynı); hepsi rc=0. a1 ve a4h'nin ad listelerine uç eklendi.
Ölçülmedi: a4o / a4 / a3 / a2 bu hâlle (bu uç onları değiştirmez; koşulmadı).

