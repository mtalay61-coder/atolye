# A3 — üretim malzemesi sunucu katmanı (yalnız yerel)

12 Aralık. Dal `claude/model2-yerel`. Kapsam belgesi: `claude/485-gecis-plani` → `stok-v2/tasarim/225-A3-KAPSAM.md` (2. sürüm, K-A3-1..5).

**Bu turda yapılmayanlar:** A3-E (ekran) kodu yazılmadı (`src/` değişmedi; A3-Ş4 sınaması istemcinin A3 işlevlerini çağırmadığını doğrular).
Canlıya, deneme projesine, `main`'e, `surum.json`'a ve yayına dokunulmadı. Canlıda SQL çalıştırılmadı.

**A3 son kabulü bu raporla verilmez.** K-A3-4 gereği son kabul, A3-E ile "Üretime başlat → İşi Ver → Teslim Al" akışı ayırma ve
bağ çözme altyapısıyla birlikte çalışınca yapılır. Bu rapor yalnız sunucu katmanının yerel sınama sonucudur.

---

## 1. Dosyalar

| Dosya | Ne |
|---|---|
| `stok-v2/model2/M3-uretim.sql` | A3 kurulumu. Önkoşul: A2 kurulu ve A1 + A2 işlev parmak izi `45454d8e00c4ac6aaea1ad75eb87d886`; değilse hiçbir şey yazmadan durur. İkinci kurulum reddedilir. |
| `stok-v2/model2/M3-uretim-geri-al.sql` | A3'ü kaldırır. A3 kaydı (7 A3 tablosu, UST / TUK / IAD / AKT / KAP fişi, A3 istek kaydı) varsa **hiçbir şey yapmadan durur; onay yolu yok.** Sonunda A2 parmak izini denetler. |
| `test/model2/a3-sinama.js` | A3 sunucu sınaması (gerçek PostgreSQL 16; gruplar Ş, A, B, F, E, G, İ, Y, K). |
| `test/model2/ortak.js` | `semaOzet` çıktı arabelleği büyütüldü (A3 kuruluyken şema dökümü varsayılan sınırı aşıyordu, ENOBUFS). |
| `test/model2/a1-sinama.js`, `a2-sinama.js`, `a1e-ekran.js`, `a2e-ekran.js` | `M3_EK` ortam değişkeniyle A3 kurulu kopyada koşar (regresyon). |

## 2. Kullanıcı kararları → uygulama

| Karar | Uygulama | Sınama |
|---|---|---|
| **K-A3-1** Ayırma depo depo; varsayılan depo önerilir; diğer depodan alınacak miktar açıkça seçilir; sessiz ayırma yok | `stk2_ayirma_oneri_v` depo depo serbest miktarı ve varsayılan depo işaretini verir (öneri yalnız görünüm). `stk2_uretim_baslat` yalnız kullanıcının gönderdiği satırlarla AYR yazar: depo boşsa M2036, seçilen depoda serbest yetmezse M2101 (ileti diğer depoları gösterir, oradan almaz). Ayırma satırı yoksa fiş yok. | A3-B1..B8 |
| **K-A3-2** Fazla verme için ayrı onay yok; teslim yetkisi olan aynı deponun serbestinden fazla verir; reçete / ayrılan / fazla ayrı; fazla için gerekçe; başka işin ayrılmışı yalnız yetkili devirle | `stk2_is_ver`: önce o depodaki bu işin tahsisinden, kalanı `ust_fazla` türünde ayrı usta satırı (gerekçe + kaynak depo kayıtlı). Gerekçesiz fazla M2210; serbest yetmezse M2211 (başka işin ayrılmışına dokunmaz, ileti DEV'i gösterir). Fazla yokken gerekçe M2012. Devir yalnız `stok.devir` ile (DEV). | A3-F1..F11, K1, K2, K4, K6, K10 |
| **K-A3-3** Yalnız yeni modelde açılan yeni üretimler; eskiler değişmez; karışmama ayrıca sınanır | Başlatma koşulu: oluşturma açık dönemin başlangıcından sonra, aşama "Planlandı", proses ilerlemesi boş, stoğa eklenmemiş, rezervasyon bağı yok, eski ataması yok; değilse M2204. Sürüm 2 üretimde eski yol malzeme alanlarını / atamaları değiştiremez (M2201); yeni işlevler sürüm 1 kayıtlarını kabul etmez (M2202 / M2205 / M2207). Başlatılmamış her üretim sürüm 1 kalır. | A3-E1..E17, A17, K8 |
| **K-A3-4** Önce ayırma + bağ çözme altyapısı, sonra akış; son kabul bütün akışla | Sunucu tarafı: ayırma (başlatmada ve A2 `stk2_tahsis_yaz` ile), ÇÖZ, kapanışta ÇÖZ ve İşi Ver / Teslim Al / İade / Aktar hazır. Yolda bağ çözme A2'nin `stk2_yolda_yaz` (yön `coz`) işlevidir; A3'te değişmedi. **Ekran bağlantısı A3-E'de.** | Son kabul A3-E'de |
| **K-A3-5** Yolda bağını çözme ekranı A3-E'nin zorunlu kapsamı | Sunucu işlevi A2'den hazır (yukarıda). Kapanışta kalan yolda bağı varsa M2243 iletisi "yolda bağı alış ekranından (YOL) çözülür" der. **Ekran A3-E'de yapılacak; A3-E kabul ölçütü.** | A3-E'de |

## 3. Teknik kararlar (kullanıcı kararı DEĞİL; uygulama tercihi — itiraz edilebilir)

1. **Model sürümü ayrı tabloda (`stk2_uretim`)**, `uretim` tablosuna sütun eklenmedi. 225 A3-1 satırı `uretim.malzeme_modeli` sütunundan
   söz ediyordu; bu bir **sapmadır**. Gerekçe: eski tabloya sütun eklemek eski istemcinin tam satır yazmalarıyla ve A1/A2'nin "eski
   tablolara yalnız tetikleyici eklenir" sınırıyla çatışırdı; geri alma da yalnız yeni tabloyu siler. Anlam aynı: `stk2_uretim` satırı
   olan üretim sürüm 2, olmayan sürüm 1. 225'e not düşüldü.
2. **Ayrı usta defteri**: `stk2_usta_hareket` / `stk2_usta_bakiye` / `stk2_usta_kaynak_bag`. Usta (atama) bakiyesi depo bakiyesinden ayrı;
   kural 8 (toplam fiziksel = Σ depo + Σ usta) denetlenir.
3. **Bir istek = bir işlem = en çok bir fiş.** Fiş türleri UST / TUK / IAD / AKT / KAP; başlatma AYR yazar. Geri alma birimi işlemdir
   (`stk2_uretim_islem`).
4. **Kural 7 geçiş koruması**: karşılanan toplam (ayrılan + yolda + ustada + tüketilen + fire) ihtiyacı aşamaz (M2203); kapalı hesaplı
   ihtiyaçta artış yok (M2241). A2'nin `stk2_a2_ihtiyac_kilitle` / `_denetle` gövdeleri A3'te usta terimiyle genişletildi; geri alma
   A2 gövdelerini birebir geri yazar.
5. **Yeni yetki anahtarları**: `uretim.uretim_baslat` (Üretime başlat) ve `uretim.malzeme_ver` (İşi Ver / Teslim Al / İade / Aktar /
   kapanış). Ek olarak: ayırma satırı ve ÇÖZ'lü kapanış `stok.ayirma`, geri alma `stok.silme`, devir `stok.devir` ister.
6. **Mamul girişi A3'te yok** (üretim çıktısının stoğa girişi ayrı aşama).
7. **Kapanış aktarım yapmaz**: kalan için fire / iade / ÇÖZ; aktarım ayrı "Aktar" işlemiyle.
8. **İptal üretim yeniden başlatılamaz** (başlatma geri = üretim iptali; M2204 / M2202).
9. Eski yol koruması tetikleyicilerle: `a1_stk2_a3_eski_uretim_koru` (`uretim`, `uretim_atamalari`; M2201 / M2202),
   `stk2_a3_fis_koru` (`stk2_fis`; A3 fişi A1/A2 geri almasıyla alınamaz, M2230).

## 4. Hata kodları (A3)

| Kod | Anlam |
|---|---|
| M2201 | Sürüm 2 üretimde eski yoldan atama / malzeme alanı değişikliği |
| M2202 | Sürüm 1 (ya da iptal) üretim yeni işlemle değiştirilemez |
| M2203 | Karşılanan toplam ihtiyacı aşar (aşırı ayırma / bağ) |
| M2204 | Üretim yeni modelde başlatılamaz (zaten başlatılmış / eski / koşul dışı) |
| M2205 | Adım geçersiz (sıra, Tanımlar'da olmayan proses kimliği) |
| M2206 | Usta kaydı yok ya da pasif (kimlikle seçilir) |
| M2207 | İş (atama) bulunamadı / geri alınmış |
| M2208 | İhtiyaç bu işin adımına ait değil |
| M2210 | Fazla verme için gerekçe zorunlu |
| M2211 | Fazla, deponun serbestini aşar (başka işin ayrılmışı kullanılmaz) |
| M2212 | İade yalnız "geldi" işaretli satır için |
| M2213 | İş adedi sıfırdan büyük olmalı |
| M2214 | Aktarımda kaynak ve hedef iş aynı |
| M2220 | Ustada yeterli malzeme yok |
| M2230 | A3 fişi yalnız "üretim işlemini geri al" ile geri alınır |
| M2240 | Malzeme hesabı kapalı — işlem yapılamaz |
| M2241 | Kapalı hesap / iptal üretim — ayırma / bağ artırılamaz |
| M2242 | Kapanış: ustada kalan var |
| M2243 | Kapanış: kalan tahsis ya da yolda bağı var |
| M2244 | Hesap zaten kapalı |
| M2245 | Geri alınamaz: hesap kapalı |
| M2250 | Fiş geri alınamaz: malzemesi sonraki fişlerde kullanıldı |
| M2251 | Üretim işlemi bulunamadı / zaten geri alınmış |
| M2252 | İşi Ver geri alınamaz: sonraki işlemler var |
| M2253 | Başlatma geri alınamaz: verilmiş iş var |
| M2254 | Başlatma geri alınamaz: sonradan yapılmış ayırma / bağ var |

Önceki katmanlardan A3 yollarında görülenler: M2030 (pasif depo), M2036 (depo zorunlu), M2060 (A1 serbest / eksi stok koruması),
M2101 (serbest yetmez), M2130 (A2 üretim rezervasyon koruması), M2012 / M2013 / M2015 (yük biçimi, aynı istek farklı içerik, boş işlem),
42501 (yetki). Tüm ret iletileri ad + kod taşır.

## 5. Sınama sonuçları (gerçek PostgreSQL 16, yerel)

| Sınama | Kurulum | Sonuç | Çıktı |
|---|---|---|---|
| A3 sunucu (tümü) | A1 + A2 + A3 | **110 ✓ / 0 ✗ / 0 ⚠** (T grubu eklendi) | `cikti/a3-sinama.txt` |
| A2 sunucu | A1 + A2 (yalın) | 108 ✓ / 0 ✗ / 1 ⚠ | `cikti/a2-sinama.txt` |
| A2 sunucu (Ş hariç, A3 kuruluyken anlamsız kurulum grubu) | A1 + A2 + A3 | 88 ✓ / 0 ✗ / 1 ⚠ | `cikti/a2-sinama-a3kurulu.txt` |
| A1 sunucu | A1 (yalın) | 182 ✓ / 0 ✗ / 2 ⚠ | `cikti/a1-sinama.txt` |
| A1 sunucu | A1 + A2 | 184 ✓ / 0 ✗ / 2 ⚠ | `cikti/a1-sinama-a2kurulu.txt` |
| A1 sunucu | A1 + A2 + A3 | 184 ✓ / 0 ✗ / 2 ⚠ | `cikti/a1-sinama-a3kurulu.txt` |
| A1-E ekran (Chromium) | A1 + A2 + A3 | 53 ✓ / 0 ✗ (yalın ile aynı sayı) | `cikti/a1e-a3kurulu.txt` |
| A2-E ekran (Chromium) | A1 + A2 + A3 | 41 ✓ / 0 ✗ (yalın ile aynı sayı) | `cikti/a2e-a3kurulu.txt` |

Ekran sınamaları sırayla, tek tarayıcıyla koşuldu. Eski senaryo takımı (`test/kosu.sh`) bu turda yeniden koşulmadı; `src/` bu turda
değişmedi (`git diff -- src` boş).

### 5.1 A3 sınama grupları
- **Ş** kurulum / geri alma: önkoşullar, ikinci kurulum ret, parmak izi ret; geri alma sonrası şema dökümü A2-yalnız kopyayla birebir
  (sahiplik / yetki dahil), parmak izi `45454d8e…`; istek defteri her durumda uygulama rollerine kapalı; yeniden kurulum; kayıt varken
  geri alma ret.
- **A** tam akış: başlat → İşi Ver (tahsis + gerekçeli fazla) → Teslim Al (tüketim + fire + iade) → İade → ikinci iş → Aktar → kapanış
  (iş / adım / üretim) ; her adımda denetim (kural 3, 4, 7, 8) temiz; eski satırlar md5 ile aynı.
- **T** kısmi teslim (12 Aralık ek): iki kısmi teslimde ustada kalan korunur, depo bakiyesi ve depo hareket sayısı değişmez, fire depoya
  dönmez; "geldi"siz iade M2212; gerçek iade depoyu tam miktar kadar artırır (tek hareket); iş teslim alınınca malzeme hesabı açık kalır.
- **B** K-A3-1. **F** K-A3-2. **E** K-A3-3 ve A3-R. **G** geri alma zinciri (G12b: pasif depoya iade M2030, "geldi"siz iade M2212).
- **İ** aynı istek kimliği: tek fiş / tek işlem; farklı içerik M2013; `stk2_istek_sonuc` yalnız isteği yazan kullanıcıya, yalnız beyaz
  liste alanları.
- **Y** yetki: yeni anahtarlar, ek yetkiler, tablolar salt okur, iç işlevler kapalı, görünümlerde mali alan / kişi adı yok.
- **K** eşzamanlılık, her çift iki sırada taze kopyada; hiçbirinde kilitlenme (40P01) yok, denetim temiz: K1 UST fazla↔AYR, K2 UST↔ÇIK,
  K3 Teslim↔Aktar, K4 TRF↔UST, K5 İade↔İşi Ver geri, K6 ÇÖZ↔UST, K7 başlatma geri↔İşi Ver, K8 eski yol↔başlat, K9 Teslim↔Teslim,
  K10 alış kabulü (yolda → tahsis)↔UST, K11 İşi Ver geri↔Teslim Al.

### 5.2 ⚠ işaretlerinin anlamı (hata değil, bilinçli sınır)
- **S-3 SINIR** (A1): ürünsüz para satırı eski yolda ayırt edilemez. Tam mali bütünlük A4 ölçütü; **S-3 tamamlanmadı.**
- **REZ SINIR** (A1): `uretim.rezervasyon_siparis_id` A1 koruması altında değil. A3 sunucu tarafında ölçülen: sürüm 2 üretimde eski
  rezervasyon bağı kurulamaz (E11, M2130), yeni dönemde bağlı üretim açılamaz (E3), sürüm 1'de eski yol aynen çalışır (E13), sürüm 2'de
  eski yol izi yok (E15). **Ölçülmeyen:** sürüm 1 üretimde eski istemci yollarının (İşi Ver, Teslim Al, iptal, silme) bağı sessizce
  düşürmediğinin önce / sonra sınaması — bu eski istemci akışı ister. Bu yüzden ⚠ **kapatılmadı**; A3-R'nin son ölçümü A3-E / akış
  kabulünde.
- **A2-R5 SINIR — güvence sınırı**: uygulama rolleri engelleniyor; yönetici erişimi bu korumanın dışında.

### 5.3 Güvence sınırı (A3 için de geçerli)
Uygulama rolleri (anon / authenticated / service_role) A3 tablolarına yazamaz, iç işlevleri çalıştıramaz, istek defterini okuyamaz
(A3-Y6). Veritabanı yönetici erişimi (tablo sahibi, SQL düzenleyicisi) bu korumanın dışındadır.

## 6. A3-E'de yapılacaklar (sırası K-A3-4)
1. Ayırma ekranı: depo depo serbest + varsayılan depo önerisi, diğer depodan miktar açık seçim (K-A3-1).
2. **Yolda bağını çözme ekranı — zorunlu (K-A3-5)**: M2113 / M2243 iletisinden kullanıcı bağ çözme ekranına ulaşabilmeli.
3. Bunlardan sonra "Üretime başlat → İşi Ver → Teslim Al" akışı; İşi Ver'de reçete ihtiyacı / ayrılan / fazla ayrı sütun, fazla için
   gerekçe (K-A3-2).
4. Ekran sınamaları: personel ekranında tutar / ücret / cari / e-posta yok; yetkisiz ret; bağlantı kaybında çift fiş yok; eski / yeni
   üretim ayrımı ekranda.
5. Son kabul: bütün akış birlikte çalışınca (K-A3-4).

## 7. Sonradan bulunan sapma (12 Aralık, A3-E kapsamı yazılırken)

A3-E kapsamı (226, dal `claude/485-gecis-plani`) yazılırken 220 §8 ile karşılaştırınca §3'teki iki teknik tercihin tasarıma aykırı
olduğu görüldü:
- **"Bir istek = bir işlem = en çok bir fiş"** (§3 madde 3): 220 §8 bir işlemin birden çok bağlı fişi atomik yazmasını ve geri almanın
  grubu birlikte almasını öngörür. Kullanıcı da bu sınırın hareketlerin belgelenmesini engellememesini istedi → 226 S-A3-1.
- **"Mamul girişi A3'te yok"** (§3 madde 6): 220 §8'de son adımın Teslim Al'ı mamul girişini içerir; üstelik A3 tetikleyicisi eski yolun
  sürüm 2 üretimde stoğa ekleme / aşama alanlarını değiştirmesini engellediği için sürüm 2 üretimin mamulü üretim teslimiyle stoğa
  giremiyor → 226 S-A3-2, S-A3-3.
Ayrıca Teslim Al'ın iade satırı kabul etmesi kullanıcının "fiziksel iade ayrı ve açık işlem" yönergesiyle çelişiyor → 226 S-A3-4.
Bu maddeler A3-E ekran kodundan önce ayrı sunucu turunda kapatılacak; o zamana kadar §2–§3 bu sınırlarla okunmalı.
