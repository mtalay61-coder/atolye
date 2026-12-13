# A3 — üretim malzemesi sunucu katmanı (yalnız yerel)

12 Aralık. Dal `claude/model2-yerel`. Kapsam belgesi: `claude/485-gecis-plani` → `stok-v2/tasarim/225-A3-KAPSAM.md` (2. sürüm, K-A3-1..5).

**İlk turlarda yapılmayanlar:** A3-E (ekran) kodu yazılmadı. **6. turda (§11) yalnız A3-E1 ekranları** yazıldı (ayırma altyapısı; A3 üretim işlevlerini çağırmaz — A3-Ş4 hâlâ geçer); A3-E2..E5 yazılmadı.
Canlıya, deneme projesine, `main`'e, `surum.json`'a ve yayına dokunulmadı. Canlıda SQL çalıştırılmadı.

**A3 son kabulü bu raporla verilmez.** K-A3-4 gereği son kabul, A3-E ile "Üretime başlat → İşi Ver → Teslim Al" akışı ayırma ve
bağ çözme altyapısıyla birlikte çalışınca yapılır. Bu rapor yalnız sunucu katmanının yerel sınama sonucudur.

---

## 1. Dosyalar

| Dosya | Ne |
|---|---|
| `stok-v2/model2/M3-uretim.sql` | A3 kurulumu. Önkoşul: A2 kurulu ve A1 + A2 işlev parmak izi `45454d8e00c4ac6aaea1ad75eb87d886`; değilse hiçbir şey yazmadan durur. İkinci kurulum reddedilir. |
| `stok-v2/model2/M3-uretim-geri-al.sql` | A3'ü kaldırır. A3 kaydı (8 A3 tablosu, UST / TUK / IAD / AKT / KAP / MAM fişi, A3 istek kaydı) varsa **hiçbir şey yapmadan durur; onay yolu yok.** Sonunda A2 parmak izini denetler. |
| `test/model2/a3-sinama.js` | A3 sunucu sınaması (gerçek PostgreSQL 16; gruplar Ş, A, B, F, E, G, T, U, İ, Y, K). |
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
| A3 sunucu (tümü) | A1 + A2 + A3 | **137 ✓ / 0 ✗ / 0 ⚠** (3. tur: U grubu + K12–K14; §8) | `cikti/a3-sinama.txt` |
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
- **Y** yetki: yeni anahtarlar, ek yetkiler, tablolar salt okur, iç işlevler kapalı, görünümlerde mali alan / kişi adı yok (görünüm düzeyi; ekranda usta kimlikten çözülüp adıyla gösterilir — §11.4).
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

## 7. Sonradan bulunan sapma (12 Aralık, A3-E kapsamı yazılırken) — 3. turda KAPATILDI (§8)

A3-E kapsamı (226, dal `claude/485-gecis-plani`) yazılırken 220 §8 ile karşılaştırınca §3'teki iki teknik tercihin tasarıma aykırı
olduğu görüldü:
- **"Bir istek = bir işlem = en çok bir fiş"** (§3 madde 3): 220 §8 bir işlemin birden çok bağlı fişi atomik yazmasını ve geri almanın
  grubu birlikte almasını öngörür. Kullanıcı da bu sınırın hareketlerin belgelenmesini engellememesini istedi → 226 S-A3-1.
- **"Mamul girişi A3'te yok"** (§3 madde 6): 220 §8'de son adımın Teslim Al'ı mamul girişini içerir; üstelik A3 tetikleyicisi eski yolun
  sürüm 2 üretimde stoğa ekleme / aşama alanlarını değiştirmesini engellediği için sürüm 2 üretimin mamulü üretim teslimiyle stoğa
  giremiyor → 226 S-A3-2, S-A3-3.
Ayrıca Teslim Al'ın iade satırı kabul etmesi kullanıcının "fiziksel iade ayrı ve açık işlem" yönergesiyle çelişiyor → 226 S-A3-4.
Bu maddeler A3-E ekran kodundan önce ayrı sunucu turunda kapatıldı (§8). §3 madde 3 ("en çok bir fiş") ve madde 6 ("mamul girişi yok")
artık geçerli değil; Teslim Al'ın iade satırı §8'deki açık seçimle değişti.

## 8. 3. tur — onaylanan üretim akışının beş eksik parçası (12 Aralık, yalnız yerel)

Bunlar yeni kapsam değil; onaylı akışın eksik sunucu parçaları. A3-E koduna, canlıya, `main`'e, `surum.json`'a ve yayına geçilmedi.
`src/` değişmedi. Dosya izleri: `M3-uretim.sql` md5 `6b53ab323cc45c0b6b54324aee90c9ac`, `M3-uretim-geri-al.sql` md5 `a6704765a736eb3e58daa94d7c365023`.

### 8.1 Kullanıcı kararları (bu turda verilen) → uygulama

| Karar | Uygulama | Sınama |
|---|---|---|
| **Durum:** asıl durum yeni modelde; eski listelerin aşama / ilerleme alanlarını sunucu AYNI işlemde uyumlu yazar; iki ayrı hesap olmaz; geri almada durum da geri döner | Tek hesap `stk2_a3_durum_hesap(uretim)`: adım tamam = normal iptal edilmemiş işlerin teslimi ≥ üretim adedi ve açık tamir yok; üretim tamam = bütün adımlar tamam. Buradan hem `stk2_uretim(_adim).tamamlanma` hem eski `uretim.asama` ("Planlandı" / son teslimin proses adı / "Tamamlandı"), `proses_ilerleme` (eski biçim: proses adı, sıra, tamamlandiMi, tamamlanmaTarihi + `stk2AdimId`) ve `stoga_eklendi_mi` (= tamam) yazılır (`stk2_a3_durum_yaz`). Başlat, İşi Ver, Teslim Al, iş verme iptali ve geri alma sonunda çağrılır. Eski yol bu alanları yine yazamaz (A3 tetikleyicisi yalnız bu sunucu yazımına izin verir). | U1, U11, U13, U15, U16, U17, U23 (denetim U12 = kayıtlı alanlar tek hesapla aynı) |
| **İş adedi:** aynı adımda iptal edilmemiş normal işlerin toplamı üretim adedini aşmaz; kısmi teslim kalanı serbest bırakmaz; yalnız iş verme iptali bırakır; tamir normal sayıya gizlice eklenmez, ayrı ve bağlı işlem | `stk2_is_ver`: Σ(adet − iptal_adet) + yeni ≤ `uretim.adet`, değilse **M2217** (ileti kalan adedi, iptal ve tamir yolunu söyler). Yeni `stk2_is_iptal`: yalnız açık kalan (adet − teslim − iptal) iptal edilir, iş "kapandı" olur; kalan yoksa **M2219**. Tamir: `tamir_kaynak_atama_id` ile ayrı iş (`tur = 'tamir'`, kaynağa bağlı); kaynak bu üretimin geçerli normal işi, tamir adımı kaynak adımı ya da öncesi, toplam tamir ≤ kaynağın teslim alınanı (**M2218**); normal sayıma girmez; açık tamir adımın tamamlanmasını engeller. | U2–U5, U12–U15b, K12, K14 (denetim U11) |
| **İade:** Teslim Al içinde de yapılabilir ama ayrı "Malzeme fiziksel olarak geri geldi" seçimi + açık miktar gerekir; varsayılan boş; seçilirse ayrı İAD fişi; seçilmezse malzeme ustada kalır; bağımsız "İade al" korunur | Teslim Al yükü: `iade_geldi` (true / false / yok; başka değer M2012) + `iade_satirlar` (her satırda `girilen_miktar` zorunlu). `satirlar` içinde iade **M2212**; seçim yokken / hayırken iade satırı **M2212**; seçili ama satır yok **M2015**. Seçilirse aynı işlemde AYRI İAD fişi. `stk2_iade_al` aynen duruyor ("geldi" işaretsiz M2212). | A3 (A3 grubu), U6–U8, T3–T4 |
| **Tek işlem, bağlı belgeler:** teslim (TUK), varsa iade (İAD) ve son adımda mamul girişi (MAM) tek sunucu işleminde; biri başarısızsa hiçbiri kalmaz | `stk2_fis` tekillik kuralı `(istek, tur)` oldu; yeni `stk2_uretim_islem_fis` (işlem → fişler, sıralı); `stk2_uretim_islem.fis_id` = ilk fiş. Yeni fiş türü **MAM** (mamul girişi). Sonuç `fisler: [{fis_id, no, tur}]` döner (`stk2_istek_sonuc` beyaz listesine eklendi). | A3, U8–U10 (ret sonrası fiş / işlem / iş / bakiye / eski alan anlık görüntüsü birebir aynı) |
| **Son adım mamul:** her kısmi teslimde yalnız kabul edilen mamul stoğa girer; tamamlanma gerekli toplam karşılanınca | Son adımın (en büyük sıra) normal işinde adet > 0 ise `mamul` zorunlu, varyant bu üretimin ürünü, depo açık seçilir, aynı varyant + depo iki satır olmaz, Σ ana miktar = kabul edilen adet; değilse **M2216** (depo yok M2036, çift satır M2012). Başka adımda / tamir işinde mamul M2216. Renk / beden adla eşlenmez (varyant kimlikle seçilir; sunucu ürün + toplamı doğrular). | U9, U10, U15b, U16 (Σ MAM = 20 = üretim adedi) |
| **Geri alma bütün bağlı belgeleri kapsar; sonraki kullanım varsa hiçbirini değiştirmeden engelleyen belgeleri gösterir** | `stk2_uretim_geri_al` işlemin bütün geçerli fişlerini birlikte geri alır, fiş dışı durumu (iş, teslim / iptal adedi) ve üretim durumunu geri yazar. Engeller önce, kilit altında ve yazmadan hesaplanır (`stk2_uretim_geri_engel`); varsa ilk engelin koduyla durur, ileti işlemi, fişlerini ve her engelleyen belgeyi (fiş no / işlem kimliği) sayar. Yeni engeller: **M2255** (iş verme iptalinin geri alınması kapasiteyi aşar), **M2256** (teslim geri alınırsa bağlı tamir teslim alınanı aşar), bakiye yeterliliği (§8.3). | U14, U17–U20, K13, G grubu |
| **Bağlı fiş ve engel sorguları okuma yetkisine uyar** | `stk2_uretim_geri_engel` STABLE + SECURITY INVOKER (okuyanın haklarıyla); `stk2_uretim_islem_fis_v`, `stk2_uretim_geri_v` (geri_alinabilir + engeller), `stk2_ihtiyac_fis_v` `security_invoker = true`. İstek defterine ve iç yazma / adlandırma yardımcılarına dokunmaz. | U21 (stok görüntüleyen aynı engelleri okur; anon 42501) |

### 8.2 Yeni / değişen hata kodları
| Kod | Anlam |
|---|---|
| M2212 | İade yalnız açık "fiziksel geri geldi" seçimiyle ve ayrı satırla (Teslim Al içinde ya da İade al'da "geldi") |
| M2216 | Mamul girişi kuralı (son adımda zorunlu / başka yerde yasak / ürün / Σ = kabul adedi) |
| M2217 | Adımdaki normal iş toplamı üretim adedini aşar |
| M2218 | Tamir kaynağı / adımı / adedi geçersiz |
| M2219 | İş verme iptali: açık kalan yok |
| M2255 | İş verme iptalinin geri alınması iş adedi sınırını aşar |
| M2256 | Teslimin geri alınması bağlı tamirin altına düşer |
| M2260 | ~~Eski alanları değiştiren işlem, hiçbir modülde kaydetme / düzenleme / silme yetkisi olmayan hesapla (§8.4)~~ — 4. turda KALDIRILDI (§9.1: dar izin) |

### 8.3 Sınamada bulunan ve düzeltilen iki açık
1. **Bakiye yeterliliği engeli (U18 / U20):** mamul girişinden sonra aynı depodan genel bir ÇIK yapılınca, kaynak bağı kurulmamış
   tüketim engel görünümünde görünmüyordu; geri alma genel bakiye hatasıyla (M2101) duruyordu (veri bozulmuyordu ama engelleyen belge
   gösterilmiyordu). Engel hesabına bakiye yeterliliği eklendi: bütün bağlı fişler birlikte geri alınınca (varyant, depo) serbesti,
   (ihtiyaç, depo) tahsisi ya da (iş, ihtiyaç) usta bakiyesi eksiye düşecekse **M2250** ve belge = işlemden sonra o bakiyeyi azaltan fiş
   numaraları. U20 her açık işlem için görünümü gerçek geri alma sonucuyla (işlem içinde deneyip geri sararak) karşılaştırır: 18 / 18 aynı.
2. **Kilit sırası (K13):** geri alma engelleri bakiye satırlarını kilitlemeden önce hesaplıyordu; araya giren ÇIK kesinleşince geri alma
   açık engel yerine kısıt hatası (23514) alıyordu (yine hiçbir şey yazılmıyordu). Bakiye kilitleri engel denetiminden önceye alındı;
   iki sırada da sonuç: biri kabul, diğeri M2250 / M2060.

### 8.4 Canlı korumalarla etkileşim (bulgu — gevşetilmedi) — 4. turda çözüldü, bkz. §9.1
Eski alanları sunucu yazınca canlıdaki iki `uretim` tetikleyicisi de devreye girer; **ikisi de atlanmadı**:
- `stk_istemci_koru`: uygulama rolünden gelen yazımda `x-atolye-surum` başlığı ≥ `stk_ayar.min_istemci_surum` ister, yoksa **AT001**.
  A3-E istemcisi bu başlığı zaten gönderen yazma katmanını kullanmalı (U22: başlıksız AT001, başlıklı kabul).
- `b3a_yazma_koru`: hesabın herhangi bir modülde kaydetme / düzenleme / silme yetkisi olmalı. Yalnız `uretim.malzeme_ver` taşıyan bir
  hesap Teslim Al ile aşamayı değiştiremez; sunucu bunu önceden denetleyip **M2260** ile açık ret verir (tetikleyicinin genel iletisine
  düşmeden). Bu, yalnız "ustaya teslim" yetkisi olan kullanıcıların Teslim Al yapamaması demek — **kullanıcı kararı gerektirebilir**
  (yetki tanımı ya da b3a kuralı; ikisi de bu turda değiştirilmedi).

### 8.5 Açık noktalar (karar değil, kayıt) — hurda / tamir / kaynak bağı 4. turda ele alındı, bkz. §9
- **Hurda / eksik adet:** model birim kaybını bilmiyor; tamamlanma tam `uretim.adet` ister. Eksik çıkan adet için kalan iş verme
  iptaliyle kapatılsa da adım "tamam" olmaz (iptal tamamlanmaya sayılmaz). Hurda kuralı ayrıca kararlaştırılmalı.
- **Tamirde fiziksel mamul çıkışı:** son adımda tamire giden mamulün stoktan çıkışı / dönüşü A3'te yazılmaz (tamir teslimi MAM yazmaz,
  U15b). Gerekirse ayrı karar.
- Renk / beden bölüşümü: sunucu mamulün ürününü ve toplamını doğrular; hangi varyanta kaç adet girdiğini kullanıcı kimlikle seçer.
- **REZ SINIR ⚠** (A1) açık: eski istemci önce / sonra sınaması son akış kabulünde zorunlu (226).
- `fis_satir_koru` (Y-1) ayrı bulgu olarak duruyor.

### 8.6 Sınama sonuçları (3. tur)
| Sınama | Kurulum | Sonuç | Çıktı |
|---|---|---|---|
| A3 sunucu (Ş, A, B, F, E, G, T, U, İ, Y, K) | A1 + A2 + A3 | **137 ✓ / 0 ✗ / 0 ⚠** | `cikti/a3-sinama.txt` |
| A1 sunucu | A1 + A2 + A3 | 184 ✓ / 0 ✗ / 2 ⚠ (S-3, REZ SINIR) | `cikti/a1-sinama-a3kurulu.txt` |
| A2 sunucu (Ş hariç) | A1 + A2 + A3 | 88 ✓ / 0 ✗ / 1 ⚠ (A2-R5 güvence sınırı) | `cikti/a2-sinama-a3kurulu.txt` |
| A1-E ekran (Chromium) | A1 + A2 + A3 | 53 ✓ / 0 ✗ | `cikti/a1e-a3kurulu.txt` |
| A2-E ekran (Chromium) | A1 + A2 + A3 | 41 ✓ / 0 ✗ | `cikti/a2e-a3kurulu.txt` |

Ş grubu: geri alma sonrası şema dökümü A2-yalnız kopyayla birebir, A1 + A2 parmak izi `45454d8e…` (yeni tablo, fiş türü ve tekillik
kuralları geri alınır). A1 sınamasındaki açık işlev listesi 7 → 9 (`stk2_is_iptal`, salt okur `stk2_uretim_geri_engel`); iç işlevlerin
hepsi kapalı. Sınamalar sırayla koşuldu; ekran sınamaları tek tarayıcıyla. Mevcut sınamalarda yapılan uyarlamalar: fikstür üretim adedi
(20), oturumlu çağrılarda istemci sürüm başlığı, A3-A3'te iade yeni biçimde (TUK + ayrı İAD).

**Bu turla A3 son kabulü verilmez**; son kabul A3-E ile bütün akış (REZ SINIR eski istemci önce / sonra ölçümü ve kısmi teslimin
**ekran / uçtan uca** ölçümü dahil) çalışınca. (Düzeltme, 5. tur: kısmi teslim sunucu düzeyinde bu turda ölçüldü — T grubu, A3-T1..T6;
açık kalan yalnız ekran / uçtan uca ölçümdür. REZ SINIR eski istemci önce / sonra sınaması hiç koşulmadı ve son kabulde zorunlu.)

---

## 9. 4. tur — A3-E'den önce dört nokta (12 Aralık; kullanıcı yönergesi)

Yönerge özeti: tamir ve hurda açıkları varken A3 tamamlandı sayılmaz; stoktaki mamul tamire veriliyorsa fiziksel hareketi izlenmeli.
Öncelik: yeni ekranlardan önce yetki yolu ve tamirin ikinci mamul girişi yaratmaması. Sonuçlar 226 §0.1'e işlendi (öneriler 226 §10).
**A3 TAMAMLANMADI**: hurda kaydı, eksikle kapatma ve stoktaki mamulün tamir yolu öneri hâlinde; A3-E yazılmadı; REZ SINIR açık.

### 9.1 Yetki ayrımı + dar durum izni (S-A3-6)
- Yeni anahtar **`uretim.teslim_al`**: `stk2_teslim_al` ve teslim işleminin geri alınması bunu ister; `uretim.malzeme_ver` yetmez.
  `stk2_istek_sonuc` yetki listesine eklendi (kullanıcı işlevi sayısı değişmedi: 9).
- **Dar izin:** canlı `b3a_yazma_koru`'ya (deyim düzeyi, 15 tablo) TEK istisna: `tg_table_name = 'uretim' and tg_op = 'UPDATE'` ve bu
  sunucu sürecinin + işlemin `stk2_a3_durum_izin` satırı. Satırı yalnız `stk2_a3_durum_yaz` tek UPDATE deyiminin önünde açar, hemen
  sonra siler; tabloya hiçbir uygulama rolünün hakkı yok (okuma dahil). İzin varken `stk2_a3_eski_uretim_koru` daha dar: yalnız izindeki
  üretim satırı, yalnız UPDATE, yalnız `asama` / `proses_ilerleme` / `stoga_eklendi_mi` (başka alan ya da satır M2201). b3a'nın öteki
  bütün yolları (14 tablo, INSERT / DELETE, izinsiz UPDATE) ve 42501 iletisi aynen; `stk_istemci_koru` (AT001) dokunulmadı.
- Önkoşul: b3a gövdesinin parmak izi `e415abc32780664b561bfd48a14d7f6c` (den210 = canlıya hizalı taban); değilse kurulum yapılmaz.
  Özgün gövde (CRLF satır sonlarıyla) `stk2_a3_b3a_yedek`'e alınır; geri al dosyası onu aynen geri yazar, parmak izini ölçer ve iki özel
  tabloyu kaldırır. Ş2a: geri alma sonrası şema dökümü (b3a gövdesi dahil) A3 öncesiyle birebir.
- **Bu, canlıdaki bir işlevin değişmesidir** (dar da olsa): A3 canlıya taşınacaksa ayrıca onay ister; bu turda yalnız yerel.
- Sınama: U22, U22b, U22c, U22d (hepsi ✓; ayrıntı 226 §0.1).

### 9.2 Tamir ↔ stoktaki mamul (S-A3-7)
- `stk2_a3_tamir_denetle(uretim)`: kaynağı son adımda olan açık tamir **M2221**; ara adım k için AÇIK(k) ≤ T(k) − T(son)
  (T = normal işlerin teslim alınan toplamı; T(son) = MAM ile stoğa giren). İşi Ver (tamir), Teslim Al (her teslimde) ve geri alma (son
  güvence) sonunda çağrılır; İşi Ver ayrıca son adım kaynağını baştan açık iletiyle reddeder.
- Engel **M2257** (`stk2_uretim_geri_engel`, sıra 7): normal teslimin geri alınması T(k)'yı düşürür; tamir teslimi / tamir iş iptalinin
  geri alınması tamiri yeniden açar — sonuç AÇIK(k) > T(k) − T(son) olacaksa engel; belge = stoğa sokan son adım teslimleri (MAM fiş no),
  yoksa açık tamir işleri. Görünüm ile gerçek sonuç aynı (R9, U20).
- Tamir dönüşü MAM yazmaz (M2216), normal teslime girmez: Σ MAM ≤ son adımın normal iş toplamı ≤ üretim adedi (R8: Σ MAM = 20 tavan).
- Stoktaki mamulün tamir yolu (bağlı çıkış / dönüş belgesi) **yok** — öneri 226 §10.3; o zamana kadar M2221.
- Sınama: R1–R9, U15b, K15 (tamir ↔ son adım teslimi, iki sırada biri kabul, diğeri M2221; tamirdeki ≤ stoğa girmemiş).

### 9.3 Sağlam / iptal / açık / eksik ayrı (S-A3-8)
- `stk2_uretim_adim_v` + `iptal_edilen`, `acik_kalan`, `eksik` (`teslim_alinan` = sağlam); `stk2_uretim_v` + `saglam`, `son_adim_acik`,
  `eksik`. Mali alan / kişi adı yok (Y7; görünüm düzeyi — ekranda usta adıyla görünür, §11.4).
- Davranış değişmedi, ölçüldü: iş verme iptali eksiği kapatmaz; tamamlanma yalnız sağlam ≥ üretim adedi; eski aşama "Tamamlandı" olmaz.
- **Hurda kaydı yok**; kayıt ve eksikle kapatma kuralı öneri (226 §10.1–10.2), uygulanmadı; iki karar sorusu (Q-E4 eski listede görünüş,
  Q-E5 yetki).
- Sınama: H1–H5.

### 9.4 Kaynak bağı (S-A3-9)
- Kod değişmedi. A1'in kaynak bağı (ÇIK / TRF / UST… azaltan satır en eski açık girişe bağlanır) MAM girişini tüketen fişi kaydeder;
  geri alma engeli (M2250, sıra 8) bağdan okunur. §8.3'teki bakiye yeterliliği bunun YERİNE değil, ek denetimdir.
- Sınama Z1–Z4: depoda sonradan gelen GİR ile toplam bakiye yeterli olsa da MAM geri alınamaz (belge = ÇIK, GİR engel değil); kısmi
  FIFO'da da; ÇIK geri alınınca bağ çözülür ve MAM geri alınır.

### 9.5 Yeni / değişen kodlar
| Kod | Anlam |
|---|---|
| M2221 | Stoğa girmiş mamul tamire verilemez / tamirdeki adet stoğa giremez (bağlı çıkış / dönüş yolu yok) |
| M2257 | Geri alınırsa tamirdeki adet stoğa girmemiş adedi aşar |
| M2201 | (genişledi) dar durum izniyle başka alan / satır değiştirilemez |
| M2260 | kaldırıldı |

### 9.6 Sınama sonuçları (4. tur)
| Sınama | Kurulum | Sonuç | Çıktı |
|---|---|---|---|
| A3 sunucu (Ş, A, B, F, E, G, T, U, R, Z, H, İ, Y, K) | A1 + A2 + A3 | **159 ✓ / 0 ✗ / 0 ⚠** | `cikti/a3-sinama.txt` |
| A1 sunucu | A1 + A2 + A3 | 184 ✓ / 0 ✗ / 2 ⚠ (S-3, REZ SINIR) | `cikti/a1-sinama-a3kurulu.txt` |
| A2 sunucu (Ş hariç) | A1 + A2 + A3 | 88 ✓ / 0 ✗ / 1 ⚠ (A2-R5 güvence sınırı) | `cikti/a2-sinama-a3kurulu.txt` |
| A1-E ekran (Chromium) | A1 + A2 + A3 | 53 ✓ / 0 ✗ | `cikti/a1e-a3kurulu.txt` |
| A2-E ekran (Chromium) | A1 + A2 + A3 | 41 ✓ / 0 ✗ | `cikti/a2e-a3kurulu.txt` |

Mevcut sınamalarda yapılan uyarlamalar: KUL.urt'e `teslim_al` eklendi; yeni KUL.tes (yalnız `teslim_al`); U22 M2260 yerine yetki ayrımı;
U15b son adım tamiri artık M2221 (önceki tur: kabul, mamulsüz).

---

## 10. 5. tur — hurda ve eksikle kapatma (12 Aralık; Q-E4 / Q-E5 kullanıcı kararı)

Kararlar ve uygulamanın tamamı 226 §10'da (karar metni, kurallar, eski filtre etki tablosu, uyumluluk görünümü); kalan ölçütler 226 §11.
**A3 TAMAMLANMADI**: A3-E yazılmadı; REZ SINIR açık; stoktaki mamulün tamir yolu öneri (M2221 reddi değişmedi).

### 10.1 Sunucu değişiklikleri (`M3-uretim.sql`; geri alma dosyası da güncellendi)
- **Hurda (Teslim Al içinde):** `hurda_adet` + `hurda_gerekce` + `hurda_akibet`; yeni tablo `stk2_uretim_hurda`, iş sayacı
  `stk2_atama.hurda_adet` (denetim kısıtı: sağlam + iptal + hurda ≤ iş; tamirde hurda 0). Hurda için stok / usta / tahsis satırı ve MAM
  yazılmaz; açık kalan = iş − sağlam − iptal − hurda bütün görünüm ve denetimlerde.
- **Eksikle kapatma:** yeni kullanıcı işlevi `stk2_uretim_eksikle_kapat` (yetki `uretim.eksikle_kapat`, kullanıcı işlevi sayısı 9 → 10);
  yeni tablo `stk2_uretim_kapanis` (planlanan, sağlam, hurda, üretilmeyen, gerekçe, `olusturan` = auth.uid, `olusturma` = now());
  `stk2_uretim.eksikle_kapanma`; işlem türü `eksikle_kapat`; iç işlev `stk2_a3_uretim_acik_mi` (İşi Ver / Teslim Al kapanmış üretimde M2262).
  Durum hesabı `kapanis` = tamamlandi | eksikle; eski alanlar: aşama "Eksikle kapandı", `stoga_eklendi_mi` false, ilerleme değişmez.
- **Malzeme kapanışı:** eksikle kapanmış üretimde Kapat'ın fire satırı açıklama ister (M2264). İade al / Aktar değişmedi.
- **Geri alma:** Teslim Al geri alması hurdayı da geri alır; kapanışın geri alınması `stok.silme` + `uretim.eksikle_kapat`; kapanış
  dururken sayı değiştiren geri alma M2258 (engel sırası 7; engel görünümü ile aynı iç işlev).
- **Görünümler:** `stk2_atama_v`, `stk2_uretim_adim_v`, `stk2_uretim_islem_v` hurda sütunu; `stk2_uretim_v` planlanan / sağlam / hurda /
  eksik / üretilmeyen / `eksikle_kapanma`, durum `eksikle_kapandi`; yeni uyumluluk görünümü **`stk2_uretim_liste_v`** (eski liste
  süzgeçleri için `liste_asama`, `kapali`, `aktif`, `tamamlandi`).
- **Denetim:** U9 hurda dahil; U12 eksikle kapanma ↔ eski aşama; yeni U14 (hurda kaydı = iş sayacı), U15 (kapanış sayıları = görünüm).

### 10.2 Yeni hata kodları
| Kod | Anlam |
|---|---|
| M2222 | Tamir işinde hurda kaydedilemez |
| M2223 | Hurda gerekçesi ve fiziksel akıbeti zorunlu (hurda 0 iken gerekçe / akıbet gönderilemez) |
| M2258 | Üretim eksikle kapandı — sayı değiştiren geri alma için önce kapanış geri alınır |
| M2261 | Eksikle kapatılamaz: ustada açık iş var (adım + iş kimliği listesi) |
| M2262 | Üretim eksikle kapanmış / tamamlanmış / eksiği yok — üretim işlemi yapılamaz |
| M2263 | Ekrandaki sayılar sunucununkiyle uyuşmuyor (bayat ekran) — ileti iki tarafın sayılarını verir |
| M2264 | Eksikle kapanmış üretimde fire satırı açıklama ister |

### 10.3 Benim tercihlerim (kullanıcı belirtmedi — onay bekler; 226 §11 madde 1)
Hurda kapasite açmaz (Q-E2'deki "yalnız iş verme iptali serbest bırakır" kuralına sadık); tamirde hurda reddi; akıbet serbest metin;
`uretilmeyen` = eksik − hurda (en az 0); kapanıştan sonra malzeme işlemleri açık, üretim işlemleri kapalı; M2258 engeli;
`stoga_eklendi_mi` false bırakıldı (true eski sipariş özetinde "Üretildi" sayardı).

### 10.4 Eski istemci etkisi (kod okundu)
"Eksikle kapandı" eski süzgeçlerde tanınmaz: üretim listesi, aktif üretim sayacı, Proses Planlama, Atölye, Barkod atölye bu üretimi açık
sayar (yanlışlıkla "Tamamlandı" saymaz; sipariş özeti "Üretildi" saymaz — karşılanmayan miktar açık). Eski alan "Tamamlandı"ya
çevrilmedi; çözüm uyumluluk görünümü — A3-E'de süzgeç yerleri sürüm 2 için bu görünümden okur (dosya:satır listesi 226 §10.2).
Sınama C6 bu durumu ölçer: eski mantık aşama "Sınama kesim", aktif true; görünüm "Eksikle kapandı", aktif false.

### 10.5 Sınama sonuçları (5. tur)
| Sınama | Kurulum | Sonuç | Çıktı |
|---|---|---|---|
| A3 sunucu (Ş, A, B, F, E, G, T, U, R, Z, H, **D**, **C**, İ, Y, K) | A1 + A2 + A3 | **180 ✓ / 0 ✗ / 0 ⚠** | `cikti/a3-sinama.txt` |
| A1 sunucu | A1 + A2 + A3 | 184 ✓ / 0 ✗ / 2 ⚠ (S-3, REZ SINIR) | `cikti/a1-sinama-a3kurulu.txt` |
| A2 sunucu (Ş hariç) | A1 + A2 + A3 | 88 ✓ / 0 ✗ / 1 ⚠ (A2-R5 güvence sınırı) | `cikti/a2-sinama-a3kurulu.txt` |
| A1-E ekran (Chromium) | A1 + A2 + A3 | 53 ✓ / 0 ✗ | `cikti/a1e-a3kurulu.txt` |
| A2-E ekran (Chromium) | A1 + A2 + A3 | 41 ✓ / 0 ✗ | `cikti/a2e-a3kurulu.txt` |

Yeni gruplar: **D** hurda (D1–D8: yalnız TÜK, fiziksel toplam bir kez düşer; yalnız hurda satırsız; M2223 / M2213; kapasite açmaz M2217;
tamirde M2222; son adım MAM = sağlam; geri alma birlikte; engel = sonuç, denetim temiz) ve **C** eksikle kapat (C1–C13: açık iş M2261;
sayılar; yetki 42501 ×2 + AT001; gerekçe / bayat ekran; kapanış kaydı kullanıcı kimliği + sunucu zamanı; uyumluluk; stok / sipariş
dokunulmaz, malzeme hesabı açık; kapandıktan sonra M2262 ×5; iade / fire M2264; M2258; kapanış geri alma yetkisi; Teslim Al yarışı
M2263; engel = sonuç, U12 / U14 / U15 temiz). Yeni sınama kullanıcıları: yalnız `eksikle_kapat`; `eksikle_kapat` + `stok.silme`.
A1 sınamasında beklenen kullanıcı işlevi listesine `stk2_uretim_eksikle_kapat` eklendi (ilk koşuda E-2 / E-2b bu yüzden ✗ verdi; işlev
doğru açılmıştı, beklenen liste eskiydi). Yerel PostgreSQL'de koşuldu; canlıda hiçbir şey çalıştırılmadı.

## 11. 6. tur — kuralların netleşmesi, REZ SINIR, A3-E1 ekranları (12 Aralık; yalnız yerel)

Kapsam (kullanıcı yönergesi): önce hiç koşulmamış REZ SINIR eski istemci önce / sonra sınaması, ardından **yalnız A3-E1** ekranları.
Diğer üretim ekranlarına (A3-E2..E5) geçilmedi. Canlı, `main`, `surum.json` ve yayın kapsam dışı. **A3 TAMAMLANMADI.**

### 11.1 Netleşen kurallar (kullanıcı kararı; ayrıntı 226 §10.4)
- Hurda normal iş kapasitesini kendiliğinden açmaz; yerine yeniden üretim, kaynak hurda kaydına bağlı **açık telafi işlemi** ister —
  sunucuda **yok** (yeni iş, A3-E4 hurda ekranından önce).
- Tamirde hurda: sunucu desteklemiyor → M2222 ile açık ret sürer; normal teslim sayılmaz.
- Hurda akıbeti serbest metin olamaz: Tanımlar'dan durum + açıklama + fiziksel konum / hareket izi — sunucuda **yok** (yeni iş).
- Eksikle kapanıştan sonra üretim işlemleri kapalı (M2258 / M2262), malzemeyi sonuçlandıran iade / aktarım / tüketim açık; malzeme hesabı
  ayrıca kapatılır (bugünkü sunucu böyle; C7–C9).
- Kapanış miktarını değiştiren geri alma kapanış kaldırılmadan yapılamaz (M2258); kapanış geri alma yolu `stk2_uretim_geri_al`, yetki
  `stok.silme` + `uretim.eksikle_kapat`, engeller M2071 / M2251 (C10, C11, C13). Ekranı A3-E5'te.
- Stoktaki mamulün tamiri M2221 ile reddedilmeye devam (genişletilmedi).
- Usta görünürlüğü düzeltmesi: iş verilen / teslim alınan **usta operasyon için adıyla görünür**; ücret, mali bilgi ve işlemi yapanın
  oturum e-postası görünmez. Önceki "ekranda kişi adı yok" ifadesi yanlıştı; görünümlerde ad yoktur, ekran kimlikten çözer (§11.4).

### 11.2 REZ SINIR — eski istemci (485) önce / sonra
Aynı 485 istemcisi, aynı zincir düzeneği (`w485 test/inceleme/h1-h2-483/zincir-ek.js` + `ek-senaryolar.js`), yalnız şablon farklı:
**önce** = `den210` + zincir fikstürü (model 2 yok); **sonra** = aynı + M1 + M2 + M3 (104 stk2 işlevi; dönem açılmadı = D0, eski yol
çalışır durumda). Ölçüt: iki koşunun ekran denetimleri ve veritabanı özeti **birebir aynı** (düzeneğin kendi beklentileri değil).

| Tur | Senaryolar | Önce | Sonra | Veritabanı karşılaştırması | Denetim görünümleri (sonra) |
|---|---|---|---|---|---|
| 1 | ANA (planlama + rezervasyon → İşi Ver → kısmi teslim → mamul → sevk → tahsilat), A1 (planlama geri al + yeniden), A2 (kısmi teslimden sonra emir silme), B2 (sevkten sonra sipariş iptali), IPT (tahsilat / sevk fişi iptali), GA1 / GA2 (eski tam geri alma) | 618 ✓ / 76 ✗ | 618 ✓ / 76 ✗ | **14 veritabanı · 0 fark** | 14 / 14 temiz |
| 2 | GB1 / GB2 (onaylı tam geri alma, iki sıra: teslim geri al → iş iptal → plan geri al, üretim kaydı silinir), H2D / H3E (teslim geri al → yeniden teslim, artan iadesi), K (stok + alış karışık rezervasyon), İC2 / İCİ (iki cihaz, eski ekranlı ikinci cihaz), IV (iki ara proses, `rezFisler` yolu) | 931 ✓ / 25 ✗ | 931 ✓ / 25 ✗ | **8 veritabanı · 0 fark** | 8 / 8 temiz |

Karşılaştırılan (kimlik / zaman dışında): üretim (aşama, adet, rezervasyon, stoğa eklendi, beden md5), atamalar, `stok_rezervasyonlari`,
sıfırdan farklı stok, fiş türü × kaynak × varyant × rezervasyon × iptal gruplarının toplam / adet, sipariş kalemleri (miktar, karşılanan,
planlama, rezervasyon sayısı), siparişler, silinen üretim, cari / kasa satır sayısı ve tutar toplamı. Kişi / cari adı seçilmedi.
`stk2_uretim` her "sonra" veritabanında 0 (eski istemci model 2'ye yazmadı).

**Dürüst sınırlar:**
- ✗ sayıları düzeneğin **483 dönemi beklentileri**; iki koşuda aynı satırlarda, aynı nedenle: A2'de 199 kuralı kısmi teslimden sonra
  emir silmeyi durdurur; K'de stok + alış karışık rezervasyonda iadeli teslim KR161 ile reddedilir (geçici güvenli duruş, 210). Bunlar
  model 2'den kaynaklanmıyor ve bu turda incelenmedi.
- **1. turda teslim geri alma hiç yapılmadı** (iki koşuda da): 485'te "Teslimi geri al" onay penceresi açıyor, eski GA1 / GA2 / IPT-I3
  adımı onayı vermiyor; IPT'nin son adımı aynı nedenle zaman aşımına düştü. Bu yüzden 2. tur, onayı veren senaryolarla (GB1 / GB2 /
  H2D / H3E / K / İC2 / İCİ / IV) ayrıca koşuldu; teslim geri alma ve üretim silme 2. turda ölçüldü.
- Yalnız D0 (dönem açılmadan) ölçüldü; D1'de (yeni model devredeyken) eski istemcinin yolları kapı ile kapanır — o ayrı sınama
  (A1 E-grupları), bu turda tekrarlanmadı.
- Çıktılar: `test/model2/cikti/rez-sinir-{once,sonra,karsilastirma}.txt` (1. tur), `…-2.txt` (2. tur); betikler
  `test/model2/rez-sinir-kos.sh`, `test/model2/rez-sinir-karsilastir.js`.

Sonuç: 226 §5.12'nin ölçütü (**D0'da** model kurulu / değil iki koşuda eski istemci sonuçları aynı, fark 0) **sağlandı**. A1 / A2
raporlarındaki REZ SINIR ⚠'nin **tamamı kapanmadı**: (a) A1 koruması `uretim.rezervasyon_siparis_id`'yi kapsamaz — A2 tetikleyicisi
(M2130, A2-R1) kapatır; A1 sınaması bunu ölçmediği için ⚠ basmaya devam eder; (b) D1'de eski sipariş iptali (`fis_bag_coz`)
rezervasyonlu alış kalemine dokunduğu için reddedilir — kullanım sınırı olarak durur, bu ölçüm onu değiştirmez (D1 ölçülmedi).

### 11.3 A3-E1 ekranları (istemci 1.744.901, yalnız yerel)
- Yeni `src/159-stk2-ihtiyac.jsx` (`Stk2Ihtiyaclar`): Stok (yeni model) › **İhtiyaçlar (ayırma)** sekmesi. İhtiyaç kimliğiyle açılan panel:
  sayılar (ihtiyaç / ayrılan / yolda / ustada / tüketilen / fire / eksik, görünümden); depo depo ayır / çöz (varsayılan depo işaretli,
  hiçbir kutu kendiliğinden dolmaz — K-A3-1); devir (hedef ihtiyaç kimlikle, neden tanım listesinden, DEV); **ayrılmış mal transferi**
  ayrı başlıkla ("depo değiştirir, ayırma korunur"); yolda bağları tablosu + çöz; alışa bağla; bağlı fişler + yetkiliye geri al.
- Tek yazma yolu `Stk2Modulu.gonder` (belirsiz kaydı önce yazılır, aynı istek kimliğiyle doğrulama); `STK2_A2_ISLEM`'e `tahsis`,
  `tahsis_transfer`, `yolda` eklendi. Kesin retten sonra girdiler korunur, satırlar yeniden okunur.
- **K-A3-5:** eşleme ekranında M2113 ("açık yolda bağı var") gelince aynı formun altında yalnız o kaleme bağlı ihtiyaçlar açılır;
  bağ çözülür ya da YOL fişi geri alınır, form seçimleri korunur, kullanıcı aynı düğmeyle eşlemeye döner.
- Alışa bağla listesi: geçerli eşlemesi olan kalemler + **kendi kimliğini (ek.stk2) taşıyan, henüz eşlenmemiş alış kalemleri** (sunucu
  ilk bağlamada kimlikten eşler). İlk koşuda yalnız eşleme görünümü okunduğu için bu kalemler listede yoktu — düzeltildi. Test köprüsü
  (`test/gercek-pg-kopru.js`) PostgREST'in JSON yolu süzgecini (`ek->stk2->>varyant_id`) desteklemiyordu; eklendi.
- Yetki notları ekranda: ayırma / devir / mal kabul yoksa düğme yerine açıklama; geri al yalnız fiş türünün yetkisiyle.
- Yazılmayan: M2243 (kapanışta yolda bağı) iletisinden bu ekrana bağlantı — A3-E5 ile; A2 fişleri için önceden hesaplanmış engel
  görünümü yok, ret iletisi aynen gösterilir.

### 11.4 Usta görünürlüğü
A3-E1 ekranlarında usta alanı yok (ayırma işinde usta seçilmez). Kural A3-E3 / A3-E4 / A3-E5 için kayıtlı: usta kimlikle seçilir, adıyla
görünür; ücret / mali alan / işlemi yapanın oturum e-postası DOM'da olmaz (226 §1.5, §5.16). A3-E1 sınaması E11 yalnız mali alan ve
e-posta yokluğunu ölçer.

### 11.5 Sınama sonuçları (6. tur)
| Sınama | Kurulum | Sonuç | Çıktı |
|---|---|---|---|
| **A3-E1 ekran** (yeni; E akış 13, M bayat eşleme 5, Y yetki, B yanıt kaybı / kesinti, K iki cihaz) | A1 + A2 + A3, D1 | **32 ✓ / 0 ✗** | `cikti/a3e-ekran.txt` |
| A1-E ekran | A1 + A2 + A3 | 53 ✓ / 0 ✗ | `cikti/a1e-a3e1.txt` |
| A2-E ekran | A1 + A2 + A3 | 41 ✓ / 0 ✗ | `cikti/a2e-a3e1.txt` |
| A3 sunucu (A3-Ş4 dahil: istemci A3 üretim işlevlerini çağırmıyor) | A1 + A2 + A3 | 180 ✓ / 0 ✗ / 0 ⚠ | `cikti/a3-sinama-a3e1.txt` |
| REZ SINIR 1. / 2. tur | önce / sonra | 0 fark / 0 fark | §11.2 |
| `yap.sh` | — | bütün denetimler TEMİZ, derleme OK | — |

İlk koşu hataları (kayıtta): (1) E6 alışa bağla — kimlikli eşlenmemiş kalem listede yoktu (ekran düzeltildi); (2) K1 — sınama verisi
yanlıştı: B'deki serbest iki ihtiyacın kalan eksiğinden büyüktü, ret yanlış nedenle (M2102) geldi; sınama önce B'nin serbestini normal
TRF ile kalan eksiğe indirir, yarış artık serbest stokta ölçülür (ikinci ekran M2101). A1 / A2 sunucu sınamaları sunucu değişmediği için
bu turda koşulmadı; `test/kosu.sh` A3-E1 istemcisiyle koşulmadı.

### 11.6 Bulgu: bayat eşleme + açık yolda bağı (K-A3-5 yolu)
Kalem eşlemeden sonra değişirse (bayat) ve kalemde açık yolda bağı varsa: yeniden eşleme M2113 ile, bağ **çözme** M2114 ile reddedilir
(`stk2_yolda_yaz` eşlemeyi `stk2_a2_esleme_al` ile alır, bayatsa durur). **Tek çıkış YOL fişini geri almak** (sınama M1–M4: geri alma
başarılı, ardından eşleme yenilendi, ana 12). Sınır: geri alma bütün fişi geri alır — aynı YOL fişinde başka ihtiyaçlara bağlar varsa
onlar da çözülür; kısmi çözüm yolu yok. Sunucu değiştirilmedi; karar gerekirse (bayat eşlemede yalnız `coz` yönüne izin) ayrı iş.

## 12. 7. tur — bayat kalemde bağ çözme (YCZ) ve A3-E2 "Üretime başlat" (12 Aralık; yalnız yerel)

Kullanıcı yönergesi (12 Aralık): önce §11.6'daki M2114 ↔ M2113 çıkmazı kapansın ("bütün YOL fişini geri almak ilgisiz ihtiyaçların
bağlarını da çözebiliyor"); ardından **yalnız A3-E2**. A3-E3 ve sonrasına geçilmedi. Canlı, `main`, `surum.json` ve yayın kapsam dışı.
**A3 TAMAMLANMADI.**

Kullanıcının A3-E1 değerlendirmesinden kayda geçen sınırlar:
- REZ SINIR'da yalnız **D0'da eski istemciyle davranış eşitliği** doğrulandı; **D1 kullanım kısıtı açık** kalıyor.
- İki koşuda aynı çıkan ✗ satırları (618/**76**, 931/**25**) başarılı akış **sayılmaz**; yalnız "iki koşuda aynı" olduğu ölçüldü.
- Hurda telafisi (§11.1) ve hurda akıbet takibi sunucuda yok; **A3-E4 öncesi zorunlu açık** olarak kalıyor.

### 12.1 Bayat alış kaleminde yolda bağını çöz — `stk2_yolda_bayat_coz` (YCZ)
Sorun (§11.6): eşlemeden sonra kalem değişince (bayat) açık yolda bağı ne olağan yolla çözülebiliyordu (M2114) ne kalem yeniden
eşlenebiliyordu (M2113); tek çıkış bütün YOL fişini geri almaktı — aynı fişteki başka ihtiyaçların bağları da çözülürdü.

Yeni dar işlem (`M3-uretim.sql` §8; geri alma dosyası da güncellendi):
- Yük: `{istek, alis_kalem_id, ihtiyac_id, beklenen_miktar, gerekce}`. Yetki `stok.mal_kabul` (olağan bağ çözmeyle aynı).
- Yalnız **seçilen (kalem, ihtiyaç)** bağının **kalanının tamamını** çözer: kısmi çözme yok; beklenen miktar ekranda görülen kalan,
  sunucudaki kalandan farklıysa **M2273** ile durur (arada kabul düşmüş olabilir). Yalnız eşlemesi gerçekten bayat kalemde (geçerli eşleme
  var ve `kalem_iz` değişmiş); değilse **M2271** (olağan yol kullanılır). Kalan 0 ise **M2272**. Gerekçe / alanlar eksikse **M2270**.
- Yazdığı: ayrı fiş türü **YCZ** + tek eksi yolda satırı (o bağ için) + ayrı belge tablosu `stk2_yolda_coz_belge` (fiş, kalem, ihtiyaç,
  eşleme kimliği, eşleme izi, kalemin o anki izi, miktar, gerekçe, kullanıcı kimliği, zaman). **Kabul (ALG) yazmaz, ayırma (tahsis)
  yazmaz, stok hareketi yazmaz, başka ihtiyacın bağına dokunmaz;** kabul edilmiş miktar ve fiziksel stok değişmez.
- Kilitler: kalem → ihtiyaç → (ürün, yol) anahtarları; olağan kabul / YOL ile aynı sıra. İstek kimliğiyle tekil (yanıt kaybında aynı
  istek saklı sonucu döner; farklı içerikle M2013).
- Geri alma: genel `stk2_geri_al` (stok.silme + mal_kabul). Kalem çözmeden sonra yeniden eşlendiyse bağ eski eşlemeye geri açılmaz:
  **M2274**. Belge ve fiş silinmez, iptal işaretlenir.
- Denetim **U16** (`stk2_a3_denetim_v`): YCZ fişinde belge yok / belge YCZ dışı fişte / YCZ fişinde hareket, tahsis ya da usta satırı /
  belge ile tam bir yolda satırı (aynı kalem, ihtiyaç, eşleme, miktar = −belge) eşleşmiyor.
- Ekran (A3-E1 bileşeni, `src/159-stk2-ihtiyac.jsx`): bayat satırda olağan "Çözülecek" kutusu kapalı, yerine "Kalem eşlemeden sonra
  değişti (bayat)" notu + gerekçe kutusu + "Bu bağın tamamını çöz (N)" düğmesi (gerekçesiz kapalı). Bağlı fişlerde "Bayat kalem bağ
  çözme" olarak görünür ve geri alınabilir.

Yeni kodlar: M2270 (eksik alan / gerekçe / miktar biçimi), M2271 (geçerli eşleme yok ya da eşleme bayat değil), M2272 (bağın kalanı 0),
M2273 (beklenen ≠ sunucudaki kalan), M2274 (YCZ geri alınamaz: kalem sonradan yeniden eşlendi).

**Açık bulgu (K5, düzeltilmedi):** kısmen kabul görmüş bayat kalem, bütün bağları YCZ ile çözülse de **yeniden eşlenemez** (M2113:
eşleme ilk kesin kabulden sonra sabit). Kalan miktar için o kalem artık yeni yolda bağı alamaz; kabul edilmiş kısım doğru kalır. Çözüm
(ör. kabul sonrası yalnız kalan için yeni kalem) kullanıcı kararı gerektirir.

### 12.2 YCZ sınaması — `test/model2/ycz-sinama.js` (yeni, gerçek PG)
| Grup | Ölçülen | Sonuç |
|---|---|---|
| C | çıkmazın önce hâli (M2114 / M2113) + retler (M2270 / M2271); retlerde hiçbir şey yazılmaz | ✓ |
| Ç | çok ihtiyaçlı tek YOL fişi: yalnız seçilen bağ değişir; diğer bağ, ALG, tahsis, stok, kabul defterleri birebir aynı; belge + kaynak bağ | ✓ |
| T | yanıt kaybı: aynı istek → aynı sonuç; farklı içerik → M2013; yeni istek → M2272; işlem sonlanmadan bağlantı düşerse geri alınır, aynı istek sonra başarılı | ✓ |
| G | bütün YOL geri al → M2140 (YCZ'ye dayanıyor); yalnız silme yetkisi → 42501; mal_kabul + silme → geri alındı, bağ yeniden çözülebilir; bütün bağlar çözülünce yeniden eşleme başarılı, eski YCZ geri al → M2274, yeni YOL bağı çalışır | ✓ |
| K | kısmi kabul: kabul sırası (yolda sırası) dinamik okunur; bayat kalemde kabul M2114; eski beklenen M2273; doğru kalan başarılı, kesin kabul / ALG tahsisi / stok değişmez; tamamı kabul edilmiş bağ M2272; K5 açık bulgu kaydı | ✓ |
| E | eşzamanlılık (iki bağlantı): kabul ↔ YCZ (ikincisi bekler, M2271), YCZ ↔ kabul (bekler, M2114), çift YCZ (bekler, M2272), YCZ geri al ↔ YOL geri al (bekler, M2140); kilitlenme (40P01) yok | ✓ |
| Y | görüntüleme / yalnız silme kullanıcısı 42501; mal_kabul kullanıcısı başarılı, `stk2_istek_sonuc` dar alanlar (miktar yok); belge tablosu authenticated insert ret, select açık; anon çalıştıramaz | ✓ |

Toplam **45 ✓ / 0 ✗** (`cikti/ycz-sinama.txt`). A3 sunucu sınaması YCZ SQL'i ile: **180 ✓ / 0 ✗ / 0 ⚠** (kurulum / geri al gidiş-dönüş dahil).
Sınamada düzeltilen: (1) kalemi `karsilanan` ile bayatlatmak canlı tetikleyici `fis_kalem_karsilanan_koru` yüzünden sessizce etkisizdi —
`miktar` ile bayatlatıldı; (2) K0 kabul dağıtım sırasını varsayıyordu — `stk2_yolda_bakiye.sira`'dan okunuyor; (3) E grubunda bağlar ayrı
YOL fişlerinde açıldı ki beklenen ihtiyaç önce sırada olsun.

### 12.3 A3-E2 "Üretime başlat" (istemci 1.744.902, yalnız yerel)
Yeni `src/159-stk2-uretim.jsx` (`Stk2UretimBaslat`): Stok (yeni model) › **Üretime başlat** sekmesi (yalnız A3 kuruluysa görünür).
- **Üretim listesi + ön bilgi:** son 100 üretim; "Başlatılabilir" / "Başlatılamaz: <nedenler>" (açık dönemden önce açılmış, aşama,
  proses ilerlemesi, stoğa eklenmiş, eski rezervasyon bağı, eski atama) / "Yeni modelde başlatıldı". Başlatılamaz üretimde form yok, neden
  yazılı. Son kararı sunucu verir (M2204); ekran bayatsa ret aynen gösterilir ve liste yeniden okunur.
- **Adımlar:** her adımın prosesi Tanımlar'daki proses **kimliğiyle** seçilir; sıra = listedeki yer.
- **İhtiyaçlar (her adımın altında):** malzeme ürün kimliği + `stk2_varyant_v`'den varyant kimliği + miktar (ana birim). Aynı adımda aynı
  varyant iki kez olursa düğme kapalı (sunucu da M2205).
- **Depo bazında ayırma:** seçilen varyant için `stk2_ayirma_oneri_v` — depo, depoda, ayrılmış, serbest, varsayılan ★; her depo için ayrı
  boş kutu (K-A3-1; hiçbir kutu kendiliğinden dolmaz). Ayırma yetkisi (`stok.ayirma`) yoksa kutular kapalı + not; ayırmasız başlatılabilir.
- **Yolda ve eksik:** her ihtiyaçta "Ayrılacak / Yolda / Eksik" satırı. Yolda yeni ihtiyaçta 0 (bağ yok; alışa bağlama başlatmadan sonra
  İhtiyaçlar sekmesinde) — sütun yine görünür. Eksik = ihtiyaç − ayrılacak − yolda, kırmızı, başlatmayı **engellemez**. Ayrılacak > ihtiyaç
  ise düğme kapalı.
- **Onay özeti:** "N adım, M ihtiyaç, K ayırma satırı (depo: satır sayısı)" + ihtiyaç ihtiyaç eksikler (farklı birimler toplanmaz); ayırma
  yoksa "AYR fişi yazılmaz". İki adımlı onay ("Üretime başlat…" → "Onayla ve başlat").
- **Tek işlem:** adımlar + ihtiyaçlar + ayırma tek `stk2_uretim_baslat` çağrısı (`STK2_A2_ISLEM.uretim_baslat`); belirsiz sonuç kaydı
  gönderimden önce yazılır; doğrulama `stk2_istek_sonuc`, yeniden gönderim aynı kimlik + gövde.
- **Sonuç:** başlatılmış üretim panelinde sayılar sunucu görünümünden (`stk2_uretim_ihtiyac_v`: ihtiyaç / ayrılan / yolda / eksik;
  `stk2_tahsis_v`: depo depo ayrılan), başlatma işlemi + AYR fişi no (ya da "fiş yazılmadı"), bağlı fişler (`stk2_uretim_islem_fis_v`).
- Mali alan (fiyat, tutar, maliyet, ücret) okunmaz; Tanımlar prosesinden yalnız kimlik / ad / sıra kullanılır (Tanımlar `Stk2Modulu`'ne
  uygulamanın bellekteki kopyasından prop olarak gelir; ayrıca okunmaz).

**Reçete ve kimlik — benim teknik kararım (kullanıcı belirtmedi; onaya açık):** bugünkü reçete prosesi ve rengi **ad** olarak tutar.
Kimlik kuralı gereği reçeteden adım ya da varyant **kendiliğinden kurulmaz**. Reçete yalnız başvuru olarak görünür: proses adları sırası,
her adımın altında Tanımlar proses adıyla aynı adlı ve üretim rengine uyan satırlar, hiçbir seçilen adıma düşmeyen satırlar ayrı listede,
başka renge ait satır sayısı. Satırdaki `hammaddeUrunId` kimlik olduğu için "İhtiyaç olarak ekle" yalnız ürünü doldurur; varyant ve miktar
kullanıcıdan. Miktar önerisi (reçete miktarı × üretim adedi; beden satırında yok) yalnız yazı olarak görünür. **Açık nokta:** reçeteden
adla otomatik adım / varyant önerisi (ve beden satırlarının miktar önerisi) istenirse kullanıcı kararı.

### 12.4 Sınama sonuçları (7. tur)
| Sınama | Kurulum | Sonuç | Çıktı |
|---|---|---|---|
| **A3-E2 ekran** (yeni; E akış 13, B yanıt kaybı 8, Y yetki 4) | A1 + A2 + A3, D1 | **25 ✓ / 0 ✗** | `cikti/a3e2-ekran.txt` |
| A3-E1 ekran (M grubu YCZ'ye göre yeniden yazıldı: bayat satırda olağan kutu yok, YCZ tek RPC, aynı formda yeniden eşleme, bağlı fişte YCZ + M2274) | A1 + A2 + A3, D1 | **33 ✓ / 0 ✗** | `cikti/a3e-ekran.txt` |
| YCZ sunucu | A1 + A2 + A3, D1 | 45 ✓ / 0 ✗ | `cikti/ycz-sinama.txt` |
| A3 sunucu | A1 + A2 + A3 | 180 ✓ / 0 ✗ / 0 ⚠ | — |
| `yap.sh` | — | bütün denetimler TEMİZ, derleme OK | — |

A3-E2 ölçülenler: iki proses (kimlikle), iki depodan açık ayırma (A 10 / B 5), eksik görünür (15 ve 4), yük tam olarak girilen satırlar,
sunucu artışı 1 üretim / 2 adım / 2 ihtiyaç / 1 AYR / 1 işlem / 1 istek; ayırmasız başlatmada fiş yok; bayat ön bilgide M2204 ve hiçbir
şey yazılmaz; seçilen depoda serbest yetmezse M2101 (başka depodan kendiliğinden ayrılmaz), girilen korunur; ön denetim (aşım, aynı varyant
iki kez); yanıt kaybında tek başlatma + tek AYR, yenilemede kendiliğinden doğrulama, ulaşmayan istekte "Durumu doğrula" → "Aynı işlemi
yeniden gönder" tek başlatma, aynı gövde saklı sonucu döner, aynı üretim yeni istekle M2204; Okur 42501, yalnız `uretim_baslat` yetkili
kullanıcı ayırmasız başlatır, ayırmalı çağrısı 42501; mali alan / e-posta yok; denetimler temiz.
İlk koşu: E9 — bayat ön bilgide ret sonrası liste yeniden okununca üretim "başlatılamaz" göründüğü için form yerine neden kutusu çıkıyor;
bu doğru davranış, sınamanın beklentisi düzeltildi (ekran değişmedi).

Koşulmayan (bilerek; kullanıcı: tam regresyon son akış kabulünde): `test/kosu.sh`, A1-E / A2-E ekran, A1 / A2 sunucu sınamaları.

**Açık kalanlar (A3-E2 sonrası):** A3-E3..E5 yazılmadı; başlatmanın geri alınması ekranı (A3-E5 kapsamında `stk2_uretim_geri_al`) yok;
hurda telafisi ve akıbet takibi (A3-E4 öncesi zorunlu); K5 (kısmen kabul görmüş bayat kalem yeniden eşlenemez); REZ SINIR D1 kullanım
kısıtı; reçeteden otomatik öneri kararı. **A3-E1 ve A3-E2 kabul edilmedi** (K-A3-4: son kabul bütün akışla).

## 13. 8. tur — reçeteden üretim ihtiyacı (A3-R, R1–R6) (12 Aralık; yalnız yerel, istemci 1.744.903)

Dayanak: `claude/485-gecis-plani` → `stok-v2/tasarim/227-RECETEDEN-IHTIYAC-KAPSAMI.md` (2. sürüm). Ayrıntı, sapmalar ve açık noktalar
227 §5 ve §7'de. Kullanıcı kararları (12 Aralık):
1. Reçete doğrulaması zorunlu. Doğrulanmış sürüm yeniden kullanılır; ilgili alan değişince yeniden doğrulanır.
2. Eski istemcide reçete düzenlemesi sunucuda reddedilir (M2283).
3. Model 2 teslimi sabit üretim reçetesini okur; model 1 (Paket R) davranışı değişmez.
4. Alış kalanı ayrı iş (228, yalnız öneri).
5. Sessiz yuvarlama yok; dönüşüm sırası tanımlı.
6. Geri almada reçete kopyası silinmez, `geri_alindi` işaretlenir.

**Sunucu (M3 "A3-R" bölümü).**
- Tablolar: `stk2_recete_dogrulama`, `stk2_uretim_recete`, `stk2_uretim_recete_satir`, `stk2_uretim_teslim_beden`.
- İşlevler: `stk2_recete_durum`, `stk2_recete_dogrula`, `stk2_recete_ihtiyac`.
- `stk2_uretim_baslat` yeni yük: `hesap_iz`. Adım ve ihtiyaç istemciden alınmaz.
- Model 2 Teslim Al tüketim denetimi sabit kopyadan çalışır.
- Tetik `stk2_a3r_recete_koru` (M2283 / M2284).
- Kodlar M2275–M2284.
- Geri al dosyası bunların hepsini kaldırır. Paket R tetikleri yerinde kalır (kurulum provasıyla ölçüldü).

**İstemci.**
- Yeni sekme Stok (yeni model) › Reçete doğrulama (`src/159-stk2-recete.jsx`).
- "Üretime başlat" yalnız sunucu önizlemesi + depo ayırması (`src/159-stk2-uretim.jsx` yeniden yazıldı).
- Ürün kartı kaydında proses kimliği damgası (`receteKimlikDamgasi`, `src/055`, `src/152`).
- Yetki ekranında `uretim.recete_dogrula`.

**Sınamalar (gerçek PostgreSQL 16, yerel).**

| Sınama | Sonuç | Çıktı |
|---|---|---|
| `recete-sinama` (yeni) | 73 ✓ / 0 ✗ | `cikti/recete-sinama.txt` |
| `a3-sinama` (A3-R'ye uyarlandı) | 180 ✓ / 0 ✗ / 0 ⚠ | `cikti/a3-sinama.txt` |
| `ycz-sinama` | 45 ✓ / 0 ✗ | `cikti/ycz-sinama.txt` |
| `a3e2-ekran` (yeniden yazıldı; E akış, K ürün kartı / eski istemci, B yanıt kaybı, Y yetki) | 35 ✓ / 0 ✗ | `cikti/a3e2-ekran.txt` |
| `a3e-ekran` | 33 ✓ / 0 ✗ | `cikti/a3e-ekran.txt` |
| `test/birim-recete-damga.js` (yeni) | 15 ✓ | — |
| Kurulum provası (den210 kopyası: kur → geri al → yeniden kur) | aynı | — |
| `yap.sh` | bütün denetimler TEMİZ | — |

İlk koşu a3e2-ekran'da iki ✗ çıktı (E3, E6):
- E3: içerik hatalıyken özet olmadığı için ayrı "doğrulanmamış" hatası çıkmaz. Sınama sürüm göstergesini ölçecek biçimde düzeltildi.
- E6: birim kısa adla ("cf") görünüyordu. Ekran birimin adını gösterecek biçimde düzeltildi.

**Koşulmayan (bilerek; son akış kabulünde):** `test/kosu.sh`, A1-E / A2-E ekran, A1 / A2 sunucu sınamaları.

**Plandan sapmalar ve açık noktalar** (227 §7.2):
- Eksik birim kimliği ret değil; satır doğrulanmamış kalır.
- Proses kimliği kayıt sınırında tek eşleşen adla damgalanır. Belirsizlikte kayıt durur.
- 174 plan onayının bayatlaması.
- Tüketimsiz teslim.
- Ara proses başlatmayı durdurur.
- Ambalaj renk kimliği ayrıca sınanmadı.
- Modelhane yolu damgalanmıyor.
- Diğer `uretim.*` yetkilerinin arayüzü yok.

**A3 TAMAMLANMADI.**
- A3-E1 / A3-E2 kabul edilmedi.
- A3-E3..E5 yazılmadı.
- Hurda telafisi ve akıbeti A3-E4 öncesi zorunlu.
- REZ SINIR D1 kullanım kısıtı açık.
- K5 → 228 öneri.
- Canlı, main, `surum.json` ve yayına dokunulmadı.

## 14. 9. tur — reçete girişini kimlikle tamamlama (A3-R2) (12 Aralık; yalnız yerel, istemci 1.744.904)

Kullanıcı (12 Aralık, 3. tur): "Reçeteden ihtiyaç hesabı doğru yönde; ancak R1–R6'yı tamamen kapanmış saymayalım. Yeni reçetelerde
kimlikli kayıt hâlâ bütün giriş yollarında tamamlanmamış." İstenenler ve karşılıkları:

| İstek | Yapılan | Kanıt |
|---|---|---|
| Yeni satırda proses ve birim kimlikle seçilsin; addan proses kimliği bulma kalıcı yöntem olmasın | Ürün kartı yeni satır: proses seçici değeri Tanımlar kaydının kimliği; birim seçici stok modelinin birim tablosundan (`public.birim`, sunucunun denetlediği kimlik alanı — Tanımlar birimleri ayrı kimlik alanı olduğu için seçici oraya taşındı), tek aday ön seçili, değiştirilebilir. Kart grubunun proses seçicisi kimlikle yazar. 1.744.903'teki kayıt sınırında ad → kimlik damgası KALDIRILDI; yalnız bayat kimlik silinir. 1.744.903 artık "eski istemci" (M2283). | a3r2-ekran U1–U3; a3e2-ekran K1–K4; birim-recete-damga 21 |
| Ürün kartı ve Modelhane aynı doğrulamayı kullansın | Modelhane satırı: proses + birim + (yeni) hammadde rengi kimlikle seçilir; "Reçete kimliklerini sunucuda denetle" ürün kartıyla aynı sunucu işlevini (`stk2_recete_on_denetim`) çağırır; koleksiyona alınca kimlikler ürün reçetesine aynen taşınır. | a3r2-ekran M1–M5 |
| Eksik kimlikli kayıt taslak; doğrulanmış gibi gösterilmesin, üretimde kullanılamasın | Sunucu eksik kimliği kabul eder, durum `taslak` (eksik sayısı); başlatma kapısı reddeder. Doğrulama ekranı `taslak` + `dogrulanmadi` gösterir; ürün kartında stok modeli açıkken "Stok modeli: reçete TASLAK — N kimlik eksik" kutusu (model 1 onayı "onaylı" olsa da). | recete-sinama; a3r2-ekran U4, U5, D1 |
| Malzemesiz proses tüketimsiz teslim edilsin; açıkça tanımlansın, unutulmuş satırla aynı sayılmasın | Malzemesiz adım iki açık tanımla: `hammaddesiz` (reçetede "hammaddesiz proses" olarak kimlikle eklenmiş) ve `ara_proses` (satırı olmayan ara proses). Tüketimsiz teslim YALNIZ bu adımlarda; malzemeli adımda tüketim satırı yoksa M2278. Hammaddesiz proses seçicisi kimlik değerli; adımlarda "[malzemesiz: …]" nedeniyle görünür. | recete-sinama M1–M6, A6; a3r2-ekran U7–U9, S1 |
| Ara prosesler modelin proses sırasına kimlikle bağlansın | Ara bağ asıl prosesin kimliğiyle (`ek.araProsesAsilKimlik`); asıl kimliksiz eski bağ doğrulama ekranında adaylardan seçilir; ara adım asılın hemen ardından. Belirsiz / çelişkili bağ durur (M2284 / M2281). Ara prosesler artık engellenmez. | recete-sinama A1–A10; a3r2-ekran U6, S1 |
| Ambalaj renk kimliği | Kutu seçicisi (sipariş kalemi + üretim kartı) değeri renk kaydının kimliği; emre `{renk, renkId}` yazılır; aynı adlı iki kayıt ayrı seçenek; kimliksiz varyant "(kimliksiz)". Sunucu adla iki kayda çıkan seçimde durur. Üretim kartı seçicisi artık satırın kutu seçenek kısıtına (`ambalajSecenekleri`) da uyar (daralma). | recete-sinama K1–K4; a3r2-kutu-ekran K1–K4; birim-a3r2 A |
| Yalnız kimlik eklenmesi model 1 planlama onayını neden bayatlatıyordu | Neden: model 1 onay imzası (174 damgası = reçete özeti) satırın bütün alanlarını içeriyordu; doğrulama prosesId / birimId / renkId ekleyince özet değişti, onay "değişti"ye düştü. Çözüm: sunucu YALNIZ kimlik eki yaptığında eklenenleri `receteOnay.kimlikEkleri`ne yazar; onay taze kalır. Onay zaten bayatsa ya da içerik değiştiyse (katsayı, kapsam, aynı adlı iki kayıttan seçim) hiçbir ek taşınmaz, onay yine istenir. | recete-sinama O1–O4; birim-a3r2 O |

**Sınamalar (gerçek PostgreSQL 16 + Chromium, sırayla).** Sonuçlar §14.1'de.

**Sınırlar / açık noktalar.**
- Modelhane reçetesi mamul renk / beden kapsamı taşımaz; koleksiyona alınan ürün varyantları ve kapsamı ürün kartında tamamlanana dek
  TASLAK kalır (M5: `mamulBeden` eksik). Bu bilinçli: ürün kartı tek tamamlama yeri.
- Hammaddenin varsayılan prosesi / tek birim adayı ekranda ÖNERİ olarak ön seçilir; kayıt anında addan türetme yoktur.
- Malzemesiz verilen iş, malzemeli adımda malzeme verilene kadar teslim edilemez (M2278).
- Eski kimliksiz ara bağ / hammaddesiz proses doğrulama ekranında kimlikle tamamlanır.
- Ürün kartının "ürünün kendi birimi" seçimi Tanımlar birimlerinde kaldı (model 1 alanı; bu turda dokunulmadı).

**A3 TAMAMLANMADI; R1–R6 kapanmış sayılmaz.** A3-E1/E2 kabul edilmedi; A3-E3..E5 yazılmadı; hurda telafisi ve akıbeti A3-E4 öncesi
zorunlu; REZ SINIR D1 kullanım kısıtı açık; 228 yalnız belge. Canlı, main, `surum.json`, yayın: dokunulmadı.

### 14.1 Sınama sonuçları (12 Aralık, son kodla, sırayla)

| Sınama | Sonuç | Çıktı |
|---|---|---|
| `recete-sinama` (A3-R2 grupları A / M / K / O / N dahil) | 102 ✓ / 0 ✗ | `cikti/recete-sinama.txt` |
| `a3-sinama` | 180 ✓ / 0 ✗ / 0 ⚠ | `cikti/a3-sinama.txt` |
| `ycz-sinama` | 45 ✓ / 0 ✗ | `cikti/ycz-sinama.txt` |
| `a3r2-ekran` (YENİ: ürün kartı yeni satır, taslak, ara bağ, malzemesiz, doğrulama ekranı, adımlar, Modelhane) | 22 ✓ / 0 ✗ | `cikti/a3r2-ekran.txt` |
| `a3r2-kutu-ekran` (YENİ: üretim kartı kutu rengi kimliği; yerel depolu) | 4 ✓ / 0 ✗ | `cikti/a3r2-kutu-ekran.txt` |
| `a3e2-ekran` (K grubu yeni kurala uyarlandı: damga yok → taslak; grup seçicisi kimlik verir; 1.744.903 eski) | 37 ✓ / 0 ✗ | `cikti/a3e2-ekran.txt` |
| `a3e-ekran` | 33 ✓ / 0 ✗ | `cikti/a3e-ekran.txt` |
| Birim: `birim-a3r2` (yeni), `birim-recete-damga` (yeniden yazıldı), `birim-ambalaj`, `birim-recete-onay`, `birim-recete-kimlik`, `birim-recete-renk-kimlik`, `birim-recete-kullanilmaz` | hepsi 0 ✗ | — |
| `yap.sh` | bütün denetimler TEMİZ | — |

İlk koşularda çıkan ve düzeltilen: a3r2-ekran U5 (ürün kartında taslak kimlik uyarısı yoktu → kutu eklendi), M3 (Modelhane hammadde
rengi serbest metindi, sunucu "renk kimliksiz" diyordu → kimlikli renk seçici eklendi), S1 (sınamanın beklediği metin; ara adımın
"[malzemesiz: ara proses]" nedeni doğru).

**Koşulmayan (bilerek; son akış kabulünde):** `test/kosu.sh`, A1-E / A2-E ekran, A1 / A2 sunucu sınamaları.

## 15. 10. tur — A3-E3 "İşi Ver" ekranı + iki netleştirme (13 Aralık; yalnız yerel, istemci 1.744.905)

Kullanıcı: "Yalnız A3-E3'ü yerelde uygula … A3-E4'e, canlıya, main'e ve yayına geçme." + iki netleştirme (aşağıda) + "228 alış kalanı işi
belge olarak beklemeye devam edebilir." A3'ün son kabulü uçtan uca akıştan sonra verilecek.

### 15.1 Netleştirme (a): satırsız ara proses kendiliğinden malzemesiz değil

- Ürün kartında bağlı her ara proses için açık **«malzeme gerektirmez»** kutusu; kimlik `ek.araProsesMalzemesiz` dizisine yazılır
  (Tanımlar ara proses kimliği; bağ kalkınca kayıtta temizlenir).
- Sunucu (`stk2_a3r_icerik_cekirdek`): işaretli ama reçete satırı olan ara proses → çelişki hatası; satırı da işareti de olmayan ara proses →
  "malzeme tanımı yok — satır ekleyin ya da «malzeme gerektirmez» işaretleyin". İkisi de reçeteyi TASLAK yapar (üretimde ret).
- İhtiyaç hesabı (`stk2_recete_ihtiyac`): bu emrin renginde satırı olmayan ara adım yalnız işaretliyse `malzemesiz_neden = ara_proses`;
  değilse `tanimsiz` + hata (başlatma durur). `stk2_uretim_adim_v.malzemesiz` artık sabitlenmiş reçete hesabından okunur; yeni sütun
  `malzemesiz_neden`.
- Tetik (`stk2_a3r_recete_koru`): işaret listesindeki kimlik Tanımlar ara prosesi değilse M2284; işaret değişikliği reçete değişikliği sayılır.

### 15.2 Netleştirme (b): kimlik eki istisnası yalnız anlamı değiştirmeyen eşlemede

- İstemci (`receteKimlikEkiAnlamKorur`): `renkId` / `olcuId` eki ancak satırın adıyla bulunan hammadde varyantları TEK bir (renk, ölçü)
  çiftine iniyorsa ve ek o çiftin içindeyse onayı korur; `mamulRenkId` / `mamulOlcuId` ancak ad mamul varyantlarında tek kimliğe iniyorsa
  ve ek o kimlikse. Aksi hâlde (farklı varyanta yönlendirme ya da adın belirsiz olması) model 1 onayı "değişti"ye düşer.
- Sunucu: `stk2_a3r_varyant_esdeger` — ad çözümü ve kimlik çözümü ikisi de tam 1 ve aynı varyant olmalı. `stk2_recete_dogrula` kimlik
  ekini (`receteOnay.kimlikEkleri`) yalnız bu eşdeğerlikte, proses adı prosesler ∪ ara prosesler içinde tek kayda iniyorsa ve birim adı tek
  etkin birime iniyorsa taşır. Uygulama `kimlikEkleri`'ne YENİ giriş yazamaz (tetik M2284; yalnız doğrulama işlemi yazar; silmek serbest).

### 15.3 A3-E3 "İşi Ver" ekranı (`src/159-stk2-isver.jsx`, sekme `isver`)

- Tek yazma yolu `stk2_is_ver(p)`; ortak `gonder` (istek kimliği + gövde önce tarayıcıya; yanıt kaybında doğrula / aynı kimlikle yeniden gönder).
- Seçimler KİMLİKLE: adım (`adim_id`, proses adı gösterim), usta (`personel_id`; yalnız etkin Personel / Her İkisi carisi; aynı adlı iki
  kayıt "(kayıt …)" ile ayrılır), iş adedi. Dağıtılabilir adet hem adım tablosunda hem formda açık (üretim adedi − verilen).
- Malzeme tablosu ayrı sütunlar: reçete ihtiyacı · işe ayrılan (depo depo) · ustaya verilen (ayrılandan / fazla ayrı) · ustada kalan ·
  tüketilen / fire / iade. Depo başına: bu işe ayrılan / depoda / başka işlere ayrılmış / serbest + verilecek.
- Fazla: ekran girileni "ayrılandan + FAZLA (serbestten)" diye böler; fazla aynı deponun serbestini aşarsa gönderim kapalı ("başka işin
  ayrılmışı kullanılmaz — yetkili devir gerekir"); fazla varsa gerekçe zorunlu, fazla yoksa gerekçe yazılamaz. Son karar sunucuda
  (M2210 / M2211 / M2012); başka depodan kendiliğinden düşülmez.
- Verilen işler tablosu: usta adı, adet / teslim / hurda / iptal / açık, ustada kalan malzeme, UST belge düğmeleri → depodan çıkış
  satırları (`stk2_hareket_v`) + usta defteri (`stk2_usta_hareket`: ayrılandan / FAZLA, kaynak depo, fazla gerekçesi). Açık işe "Ek malzeme"
  (`atama_id` kipi: usta / adet sorulmaz, ikinci iş açılmaz).
- Kesin rette girilenler korunur, sayılar yenilenir (başka cihazın değiştirdiği kapasite / serbest görünür).
- Ücret, tutar, maliyet okunmaz ve gösterilmez; usta yalnız adıyla (cari unvanı).
- Yetki: `uretim.malzeme_ver`; yetki düzenleyicisine "İşi Ver (yeni model)" anahtarı eklendi. Sunucuya ek kural: usta Personel / Her İkisi
  carisi olmalı (M2206, ad + kimlik).

### 15.4 Sınama sonuçları (13 Aralık, son kodla, sırayla)

| Sınama | Sonuç | Çıktı |
|---|---|---|
| `a3e3-ekran` (YENİ: Y yetki — Okur / anahtarsız Verici 42501, anahtar ekrandan verilir; E akış YALNIZ `malzeme_ver` + görüntüleme taşıyan kullanıcıyla; B yanıt kaybı + yenileme + ulaşmayan istek; İ iki cihaz — kapasite M2217 ve serbest yarışı M2211) | 29 ✓ / 0 ✗ | `test/model2/cikti/a3e3-ekran.txt` |
| `a3-sinama` (Y8b: Personel olmayan usta ret; Ş4 kapsam denetimi A3-E3'ü kapsayacak biçimde) | 181 ✓ / 0 ✗ / 0 ⚠ | `cikti/a3-sinama.txt` |
| `recete-sinama` (A11–A15 işaret, O5–O8 kimlik eki anlam denetimi) | 111 ✓ / 0 ✗ | `cikti/recete-sinama.txt` |
| `ycz-sinama` | 45 ✓ / 0 ✗ | `cikti/ycz-sinama.txt` |
| `a3r2-ekran` (U8b: kartta işaretsiz satırsız ara proses "malzeme tanımı yok", kutu işaretlenince kimlik yazılır; S1 yeni neden metni) | 23 ✓ / 0 ✗ | `cikti/a3r2-ekran.txt` |
| `a3r2-kutu-ekran` | 4 ✓ / 0 ✗ | `cikti/a3r2-kutu-ekran.txt` |
| `a3e2-ekran` (istemci sürümü 1.744.905) | 37 ✓ / 0 ✗ | `cikti/a3e2-ekran.txt` |
| `a3e-ekran` | 33 ✓ / 0 ✗ | `cikti/a3e-ekran.txt` |
| Birim: `birim-a3r2` (K1–K4 anlam, M1–M4 işaret), `birim-recete-damga`, `-onay`, `-kimlik`, `birim-ambalaj`, `-renk-kimlik`, `-kullanilmaz` | hepsi 0 ✗ | — |
| `yap.sh` | bütün denetimler TEMİZ (ilk koşuda 18 bayat okuma: `gonderIs` await sonrası durum okuyordu → gönderim öncesi değerler) | — |

İlk koşularda çıkan ve düzeltilen: sınama verisi ur-2'ye ihtiyacından fazla ayırıyordu (sunucu doğru reddetti → 30); birim kısa adı yerine
adı (öbür ekranlarla aynı); UST fişi depo çıkışını ayrılan / fazla diye iki satır yazar (sınama beklentisi düzeltildi); Okur'da A2/A3
algılaması gecikiyordu (sınama sekmeyi bekler).

**Sınırlar / açık noktalar.**
- Ekranda tamir işi (`tamir_kaynak_atama_id`) ve iş verme iptali YOK (iptal / geri alma A3-E5 kapsamında; tamir A3-E4 sonrası).
- Ekran depo satırlarını ihtiyacın tahsisi + o varyantın stoklu depolarından kurar; stoksuz depo satırı görünmez (zaten verilemez).
- Serbest / dağıtılabilir sayılar ön bilgi; yarış sunucuda reddedilir, ekran yenilenir — bayat ekranda kullanıcı bir kez ret görür.

**A3 TAMAMLANMADI.** A3-E1/E2/E3 kabul edilmedi; A3-E4 (Teslim Al) ve A3-E5 yazılmadı; hurda telafisi ve akıbeti A3-E4 öncesi zorunlu;
REZ SINIR D1 açık; R1–R6 kapanmış sayılmaz; 228 yalnız belge (bekliyor). Son kabul uçtan uca akıştan sonra. Canlı, main, `surum.json`,
yayın: dokunulmadı. **Koşulmayan (bilerek; son akış kabulünde):** `test/kosu.sh`, A1-E / A2-E ekran, A1 / A2 sunucu sınamaları.

## 16. 11. tur — usta uygunluğu (Personel + Fason), hurda telafisi, hurda akıbeti (13 Aralık; yalnız yerel, istemci 1.744.906)

Kullanıcı: "usta seçimine eklenen «yalnız Personel» kuralı fason kullanımını dışarıda bırakmamalı … etkin Personel ve Fason Personel iş
alabilsin; müşteri/tedarikçi olması tek başına yeterli olmasın … Her iki türü de dar yetkili kullanıcıyla sına. Ardından A3-E4 öncesindeki
zorunlu hurda telafisi ve hurda akıbeti sunucu eksiklerini tamamla … henüz A3-E4 ekranına geçme." + iş verme iptali ekranı son akış
kabulünden önce gerekli (kapsam kaydı: 226 §11 madde 21). A3-E3'ün normal iş verme akışı korunmuştur (a3e3-ekran E1–E14 aynen geçer).

### 16.1 Usta rolü (sunucu + İşi Ver ekranı)

- **Kural tek yerde:** `stk2_usta_rol(tip, ek)` (saf işlev). Model 1 cari yapısı: `cariler.tip` temel rol (Müşteri / Tedarikçi / Personel /
  Her İkisi = müşteri + tedarikçi), özel etiket `ek.altTip`. **fason** = `altTip = 'Fasoncu'` (temel tip Personel ya da Tedarikçi olabilir);
  **personel** = `tip = 'Personel'`; öbürleri (Müşteri, fason etiketsiz Tedarikçi, Her İkisi) → rol yok → M2206 (ileti: ünvan + kimlik +
  cari tipi). Pasif / olmayan cari M2206.
- `stk2_is_ver` cari satırını PAYLAŞIMLI kilitler (rol denetimi ile işin yazılması arasında tip / pasiflik değişemez) ve rolü işe yazar
  (`stk2_atama.usta_rol`, görünümde de). Normal iş, tamir ve telafi işi aynı kuraldan geçer.
- Ekran listesi `stk2_usta_aday_v` (kimlik, ünvan, rol) — sunucu kuralının AYNISI; istemcide ayrı tip süzgeci yok. Fason seçenek ve işler
  tablosunda "fason" etiketiyle görünür. Ustanın adı yalnız gösterim (`cariler?select=id,unvan`), seçim kimlikle.
- **Değişiklik (1.744.905'e göre):** "Her İkisi" artık tek başına iş almaz (kullanıcı kuralı: müşteri / tedarikçi rolü yetmez).
- **SINIR (model 1 ile aynı):** fason rolünün kayıt kimliği yok; etiket ADIYLA tanınır (model 1 işçilik yolu da `altTip === "Fasoncu"`).
  Etiket Tanımlar'da yeniden adlandırılırsa fason tanınmaz. Cari sonradan rolünü kaybederse verilmiş iş rolünü korur, yeni iş verilmez (P5).

### 16.2 Hurda telafisi (226 §10.4-a)

- `stk2_uretim_telafi(p)` — yük `{istek, hurda_islem_id, adet, gerekce, aciklama?}`; yetki **yeni anahtar `uretim.hurda_telafi`** (Teslim
  Al / İşi Ver / eksikle kapat bunu sağlamaz). Telafinin kimliği kendi işlem kimliği; kaynak hurda = hurdayı yazan Teslim Al işlemi.
- **Bağ ve tek kez kapasite:** Σ geçerli telafi (o hurda) ≤ hurda adedi (M2225); hurda işlemi paylaşımlı + üretim kilidi altında —
  eşzamanlı iki telafiden ikincisi bekler ve reddedilir (L4). Geri alınan telafi kapasiteyi bırakır; aynı hurdaya yeniden açılabilir,
  iki kez sayılmaz (L10). Geçersiz / olmayan hurda M2226; gerekçesiz M2015; tamamlanmış ya da eksikle kapanmış üretimde M2262.
- **Kova:** adımın iş sınırı iki ayrı kova — plan kovası (telafisiz işler) ≤ planlanan; telafi kovası (işte `telafi_islem_id`) ≤ telafi
  adedi, adım adım. Telafi yalnız hurdanın adımı ve ÖNCEKİ adımlarda kapasite açar (sonraki adım plan kovasıyla akar; sonraki adıma telafi
  M2224). Tamir + telafi ve var olan işe telafi bağı M2012. `stk2_uretim_adim_v`: `verilebilir` (plan kovası), `telafi_kapasite`,
  `telafi_verilebilir`.
- **Beden tavanı:** Teslim Al'ın beden başına sınırı (emir bedeni) telafi kapasitesi kadar genişler. SINIR: telafi bedensizdir (hurdalı
  teslimin beden dağılımı sağlam + hurda toplamını verir, hangi birimin hurda olduğunu ayırmaz) — beden bazında daha gevşek; toplam yine
  iş kapasitesiyle sınırlı. (İlk sınamada bulundu: telafi işinin teslimi M2279 ile duruyordu.)
- Stok satırı YOK (fiş, stok, usta, tahsis değişmez — L4).
- **Üretilmeyen:** `greatest(eksik − (hurda − geçerli telafi), 0)` — telafisi açılmış ama yapılmamış birim eksiği açıklamaz (L9: eski
  tanım 0 derdi, yeni 1; eski sayıyla kapanış M2263). Kapanış kaydı `telafi` sütununu taşır.
- **Geri alma engelleri:** telafiyle verilmiş geçerli iş varken telafi M2259; geçerli telafisi olan hurdayı taşıyan Teslim Al M2259;
  kapanış dururken telafi M2258. Engel görünümü gerçek sonuçla birebir (L7, L9).
- Görünümler: `stk2_hurda_v` (telafi edilen / kalan), `stk2_uretim_telafi_v` (kaynak hurda, adım, adet, verilen, geçerlilik); kişi kimliği yok.
- Denetim U11 (iki kova), U15 (kapanış telafi dahil), yeni U19 (telafi ≤ hurda, telafi işi ≤ telafi).

### 16.3 Hurda akıbeti (226 §10.4-c)

- **Tanım:** `stk2_hurda_durum` (kimlik, ad, konum_gerekli, aktif, sıra) — yalnız `stk2_hurda_durum_kaydet` yazar (yetki tanımlar / stok
  düzenleme); etkin durumlar arasında ad tekil (büyük-küçük / boşluk farkı dahil); silinmez (pasif); her alan değişikliği
  `stk2_hurda_durum_gecmis`'e eski / yeni + oturum kimliği + sunucu zamanıyla eklenir; doğrudan yazma / silme / geçmiş değiştirme ret (N1).
  **Öntanımlı durum kurulmadı** — durumları kullanıcı Tanımlar'dan açar (Tanımlar ekranı yazılmadı; A3-E4 ile).
- **Konum** = depo kimliği (`stk_depo`): durum "konum gerekir" ise zorunlu, değilse yasak (M2228); pasif / olmayan durum M2227.
- **Teslim Al:** serbest metin `hurda_akibet` KALDIRILDI; yerine `hurda_durum_id` + `hurda_konum_depo_id` + `hurda_aciklama`; hurda > 0 iken
  gerekçe ve durum zorunlu, hurda 0 iken hurda alanı M2223. İlk hareket aynı işlemde yazılır (yazan işlem = hurda işlemi).
- **Hareketler:** `stk2_hurda_akibet(p)` — `{istek, hurda_islem_id, onceki_hareket_id (ekranın gördüğü son hareket), durum_id,
  konum_depo_id?, aciklama?}`; yetki `uretim.teslim_al`. `stk2_hurda_hareket` satırları EKLENİR (önceki → yeni bağ, oturum kimliği,
  sunucu zamanı; önceki satır değişmez). Bayat ekran / eşzamanlı ikinci hareket M2229 (N5, N6); değişiklik yoksa M2229. Eksikle kapanmış
  üretimde de çalışır (N9).
- **Tüketilmiş malzeme ikinci kez düşmez:** akıbet hareketi fiş, stok, usta, tahsis, iş satırı yazmaz; ihtiyacın tüketimi aynı (N4).
- **Geri alma:** yalnız SON geçerli hareket; aradaki hareket ve hurdalı Teslim Al (sonraki hareket dururken) M2252 (N8).
- Görünümler: `stk2_hurda_v` (güncel durum / konum / hareket sayısı), `stk2_hurda_hareket_v` (zincir; oturum kimliği yok). Denetim U20.
- **Tamirde hurda:** değişmedi — M2222 açık ret (D5).

### 16.4 Sınama sonuçları (13 Aralık, son kodla, sırayla)

| Sınama | Sonuç | Çıktı |
|---|---|---|
| `a3-sinama` (YENİ P usta rolü 7, L telafi 11, N akıbet 10; D hurda yeni yükle; ilk koşuda bulunan iki sunucu hatası düzeltildi — aşağıda) | 209 ✓ / 0 ✗ / 0 ⚠ | `test/model2/cikti/a3-sinama.txt` |
| `a3e3-ekran` (fason usta listede "fason" etiketiyle; Her İkisi / Müşteri / etiketsiz Tedarikçi yok; B5b dar yetkili Verici personel + fason) | 30 ✓ / 0 ✗ | `cikti/a3e3-ekran.txt` |
| `a3e2-ekran` / `a3e-ekran` / `a3r2-ekran` / `a3r2-kutu-ekran` | 37 / 33 / 23 / 4 ✓, 0 ✗ | `cikti/` |
| `recete-sinama` / `ycz-sinama` | 111 / 45 ✓, 0 ✗ | `cikti/` |
| Birim (`test/birim-*.js`, 141 dosya) | 140 geçti; `birim-kart-kutu` B2 ✗ — **bu turdan önce de** (önceki commit c6d8029 koduyla da çıkış 1); A3 dışı, dokunulmadı | — |
| `yap.sh` | bütün denetimler TEMİZ (ilk koşuda sürüm geçmişi kaydında `degisen` / `duzeltilen` eksikti) | — |

Dar yetkili kullanıcılarla: yalnız `malzeme_ver` (personel + iki tür fason iş verir, P1; ekranda B5b), yalnız `teslim_al` (personel +
fason işini teslim alır P4; akıbet yazar N4; tanım yazamaz N1), yalnız `hurda_telafi` (telafi açar, İşi Ver çalıştıramaz L3).

İlk koşuda bulunan ve düzeltilen: (1) `stk2_uretim_geri_al` / `_engel` içindeki hurda hareket sorgusunda tablo takma adı `x` döngü
değişkeniyle çakışıyordu (42703 — her geri alma düşüyordu); takma adlar değiştirildi. (2) Telafi işinin teslimi beden tavanında (M2279)
duruyordu; tavana telafi kapasitesi eklendi (§16.2).

**Onay bekleyen seçimlerim (kullanıcı kararı değil):** ayrı `uretim.hurda_telafi` anahtarı; akıbet hareketinin `teslim_al` yetkisiyle
yazılması; telafinin hurda adımı ve önceki adımlarda kapasite açması; konum = depo kimliği (konum gerekmeyen durumda yasak); öntanımlı
durum kurulmaması; üretilmeyen formülü; hurdalı Teslim Al'ın sonraki akıbet hareketi dururken geri alınamaması; telafinin bedensiz olması.

**A3 TAMAMLANMADI.** A3-E1/E2/E3 kabul edilmedi; A3-E4 (Teslim Al, hurda ekranı, durum Tanımlar ekranı) ve A3-E5 yazılmadı; iş verme
iptali ekranı son akış kabulünden önce zorunlu (226 §11 madde 21); REZ SINIR D1 açık; R1–R6 kapanmış sayılmaz; 228 yalnız belge.
Canlı, main, `surum.json`, yayın: dokunulmadı. **Koşulmayan (bilerek; son akış kabulünde):** `test/kosu.sh`, A1-E / A2-E ekran, A1 / A2
sunucu sınamaları (A1 beklenen işlev listesine dört yeni işlev eklendi — koşulmadı).

## 17. 12. tur — telafi beden / varyant bağı, fason kimlikle, iş verme iptali ve üretim tanımları ekranları (13 Aralık; yalnız yerel, istemci 1.744.907)

Kullanıcı (11. turun "onay bekleyen seçimler"ine yanıt, dokuz seçimi yeniden sormadan): telafi ayrı yetkide; kaynak hurdaya, mamul
varyantına ve bedenine bağlı; bir bedendeki hurda başka bedenin tavanını artırmaz; telafi önceki adımlardan başlayabilir, aynı hurda için
her adımda ayrı hak doğmaz, sonraki proseslere geçiş normal sırayla; "üretilmeyen"de açılmış ile tamamlanmış telafi karışmaz (örnekle
doğrula); akıbet Teslim Al yetkisinde kalabilir, sonraki akıbet hareketi olan teslim bağımlılıklar geri alınmadan iptal edilemez; depo
kimliği konum olabilir ama hurda satılabilir / serbest stoka karışmaz; durum tanımlama ekranı ve yetkisi olmadan kullanıcı çıkmazda
kalmaz; fason rolü kimlikle, etiket yalnız kontrollü ilk eşleme; iptalde kalan sunucuda kilit altında doğrulanır (bayatsa ret), gerekçe
zorunlu, malzeme kendiliğinden depoya dönmez. "A3-E4'e henüz geçme; canlı, main ve yayın kapsam dışında."

### 17.1 Telafi: beden + varyant bağı, tek akış

- **Hurdanın beden / varyant dağılımı** (`stk2_uretim_hurda_beden`): Teslim Al'da hurda hangi bedendense o beden. Çok bedenli emirde
  `hurda_bedenler:[{olcu_id, varyant_id?, adet}]` AÇIKÇA girilir (tahmin yok, M2279); tek bedenli emirde o beden. Varyant = mamul ürünün
  o bedendeki (ve emrin rengi yazılıysa o renkteki) varyant kaydı; tek aday varsa o, birden çoksa kimlikle seçilir. Hurda anında
  SABİTLENİR.
- **Telafi** yükü `{istek, hurda_islem_id, baslangic_adim_id, olcu_id?, adet, gerekce}`; yetki ayrı `uretim.hurda_telafi` (değişmedi).
  Σ (bu hurdanın O BEDENDEKİ geçerli telafileri) ≤ hurdanın o bedendeki adedi (M2225); başka bedenin hurdasıyla telafi M2224 ("«41»
  bedeninde değil"); başlangıç adımı aynı üretimin, hurda adımından sonra olmayan bir adımı (M2224).
- **Tek akış** (`stk2_a3_telafi_kapasite`): başlangıç adımında telafi adedi kadar iş; sonraki her adımda (hurda adımına kadar) yalnız
  önceki adımda BU telafiyle SAĞLAM teslim alınan kadar. Aynı hurda için her adımda bağımsız hak doğmaz (W4: ikinci telafi her adımdan
  M2225; W5: kesim teslimi olmadan dikim telafi işi M2217). Hurda adımından sonrası normal plan kovası.
- **Beden tavanı:** normal işlerin beden sınırı emrin bedenidir — telafi EKLENMEZ (11. turdaki genişletme kaldırıldı; W3: 40 bedeni emir
  tavanını aşınca M2279). Telafi işi yalnız telafinin bedeninde, telafi kapasitesi kadar teslim alınır.
- Telafinin sonraki adıma kapasite vermiş teslimi, o kapasiteyi kullanan iş dururken geri alınamaz (M2259, W5).

### 17.2 Sayım — açılan / tamamlanan / bekleyen telafi ve üretilmeyen (tek tanım: `stk2_a3_uretim_sayim`)

`stk2_uretim_v` ve eksikle kapatma aynı işlevi okur. telafi = açılan; telafi_tamamlanan = telafi işleriyle HURDA ADIMINDA sağlam teslim;
telafi_bekleyen = açılan − tamamlanan − telafi işinde çıkan hurda; eksik = planlanan − sağlam;
**eksik = (plan hurdası − tamamlanan telafi) + üretilmeyen** — üretilmeyen yalnız hiç işlenmemiş planlanan birimdir; açılmış ama
tamamlanmamış telafi üretilmeyene ikinci kez yazılmaz, bekleyende ayrı görünür. Örnekler (gerçek PG, `a3-sinama` W6 / W8):

| Örnek | Planlanan | Sağlam | Hurda | Telafi açılan / tamamlanan / bekleyen | Eksik | Üretilmeyen |
|---|---|---|---|---|---|---|
| W6: 40×12 + 41×8; dikimde 3 hurda (40); telafi 3 kesimden, 2'si dikimde sağlam | 20 | 19 | 3 | 3 / 2 / 1 | 1 | 0 |
| W7: aynı, son telafi birimi de tamamlanınca | 20 | 20 | 3 | 3 / 3 / 0 | 0 | 0 → Tamamlandı |
| W8: dikimde 5 hurda (40:3, 41:2); telafi 40 için 2 (kesimden) + 41 için 1 (dikimden); 1 tamamlandı | 20 | 16 | 5 | 3 / 1 / 2 | 4 | 0 |

W8'de eksik 4 = (hurda 5 − tamamlanan 1); bunun 2'si telafi bekliyor, 2'sinin (40'ta 1, 41'de 1) telafisi açılmadı. Açık telafi işinin
kalanı iptal edilince sayılar aynı kalır; eksikle kapanışta üretilmeyen 1 gönderen M2263, 0 kabul; kapanış kaydı 3 / 1 / 2 / 0 tutar.

### 17.3 Akıbet ve hurda konumu

- Akıbet hareketi `uretim.teslim_al` yetkisinde kaldı (kullanıcı onayı). Sonraki akıbet hareketi dururken hurdalı Teslim Al geri alınamaz
  (M2252, 11. turdan; N8 geçiyor).
- Konum = depo kimliği yalnız YER bilgisidir: `stk2_hareket` / `stk_bakiye` yazılmaz; hurda o deponun satılabilir ya da serbest mamul
  stoğuna karışmaz (W2: konum Depo C'nin bakiyesi değişmez; mamul stoğuna yalnız sağlam girer).
- **Çıkmaz yok:** etkin durum yokken Teslim Al hurdası M2227 artık nereden ve hangi yetkiyle tanımlanacağını söyler ("Stok (yeni model) ›
  Üretim tanımları › Hurda durumları", tanımlar ya da stok düzenleme yetkisi). Ekran §17.6.

### 17.4 Fason rolü kimlikle

- `stk2_usta_fason` (cari kimliğine bağlı; aktif = fason, aktif false = "fason değil" kararı; satır yok = karar yok) + `stk2_usta_fason_gecmis`
  (yalnız ekleme). Silinmez; doğrudan yazma 42501 / M2010.
- `stk2_usta_rol` artık etiketten OKUMAZ: fason = aktif kayıt; personel = temel tip Personel ve aktif fason kaydı yok. Etiket «Dış atölye»
  olarak yeniden adlandırılınca kayıtlı fason yine iş alır (Q1; ekranda U6).
- **Kontrollü ilk eşleme** `stk2_usta_fason_ilk_esleme {istek, cari_ids}`: kullanıcı tek tek seçer; her biri BUGÜN etiketi taşımalı ve kararı
  olmamalı, biri uymazsa hiçbiri yazılmaz (M2268); etiketin o anki değeri geçmişe kanıt olarak yazılır. Etiketli ama eşlenmemiş cari iş
  ALAMAZ (M2206, ileti eşleme yolunu söyler) — belirsizlikte kayıt durur, personel sayılmaz.
- `stk2_usta_fason_kaydet {istek, cari_id, fason, onceki}`: `onceki` ekranın gördüğü durumdur, kilit altındakiyle farklıysa M2267 (bayat);
  eşzamanlı ikinci kayıt bekler ve M2267 alır. Pasif / Müşteri temel tipli cari fason yapılamaz (M2268). Yetki: cari düzenleme.
- Görünümler `stk2_usta_fason_v` (+ `esleme_bekliyor`), `stk2_usta_fason_gecmis_v` — mali alan / oluşturan yok.

### 17.5 İş verme iptali (sunucu + ekran)

- `stk2_is_iptal {istek, atama_id, kalan_adet, gerekce}`: `kalan_adet` ekranın gördüğü kalandır (zorunlu, sayı); üretim + adım + iş satırı
  kilitliyken yeniden hesaplanır, farklıysa M2266 (bayat), hiçbir şey yazılmaz. Gerekçe zorunlu (boş / boşluk M2266), işlem satırında
  saklanır. Kısmi iptal yok (kalanın tamamı).
- İptal ustadaki malzemeye DOKUNMAZ (usta bakiyesi, usta defteri, stok hareketi, depo bakiyesi, tahsis aynı — X2); dönüş ayrı İade ile.
- Eşzamanlılık (X4): teslim ↔ iptal iki sırada da ikincisi bekler; iptal bayat kalanla reddedilir, teslim iptal edilmiş kalanı aşamaz.
- **Ekran** (İşi Ver › işler tablosu, `Kalanı iptal et`): yalnız verilmiş, kalanı olan işte ve yetkiliye görünür; form gördüğü kalanı ve
  "Ustadaki malzeme ustada KALIR" notunu gösterir; gerekçe yazılmadan gönder kapalı; bayat ret formu kapatır ve listeyi yeniler.

### 17.6 Üretim tanımları ekranı (yeni sekme, `src/159-stk2-utanim.jsx`)

- **Hurda durumları:** liste, ekle (ad, "konum gerekir mi" seçimi ZORUNLU, sıra), düzenle, pasif yap / etkinleştir (silme yok), geçmiş
  (kişi / oturum kimliği gösterilmez). Etkin durum yoksa uyarı. Yetki: tanımlar ya da stok düzenleme; yetkisiz kullanıcı salt okur + not.
- **Fason ustalar:** eşleme bekleyen etiketli cariler (seçerek eşle), kayıtlı fasonlar (kaldır — ekranın gördüğü durumla), kaldırılmışlar,
  elle ekle (etkin, Müşteri olmayan cariler), geçmiş. Yetki: cari düzenleme; yetkisiz salt okur + not.

### 17.7 Sınama sonuçları (13 Aralık, son kodla, sırayla)

| Sınama | Sonuç | Çıktı |
|---|---|---|
| `a3-sinama` (YENİ Q fason, W bedenli telafi + iki örnek, X iptal; U21 telafi kapasite okuma yardımcısına izin; Ş4 iptal + tanım işlevleri) | 232 ✓ / 0 ✗ / 0 ⚠ | `test/model2/cikti/a3-sinama.txt` |
| `a3e3-ekran` (YENİ P iptal ekranı 4, U üretim tanımları 7) | 41 ✓ / 0 ✗ | `cikti/a3e3-ekran.txt` |
| `a3e2-ekran` / `a3e-ekran` / `a3r2-ekran` / `a3r2-kutu-ekran` | 37 / 33 / 23 / 4 ✓, 0 ✗ | `cikti/` |
| `recete-sinama` / `ycz-sinama` | 111 / 45 ✓, 0 ✗ | `cikti/` |
| M3 geri al → yeniden kur → geri al (boş kopya) | temiz, A3 nesnesi kalmadı | — |
| `yap.sh` | bütün denetimler TEMİZ | — |

İlk koşularda bulunan ve düzeltilen: `cariler.kod` tamsayı — coalesce metinle 42804 (`::text`); A1'in `stk2_ad`'ı 'olcu' türünü bilmiyor,
iletiler "kayıt yok (b-41)" diyordu → A3'e özel `stk2_a3_olcu_ad` (A1 parmak izi değişmesin diye A1'e dokunulmadı); ileti eki "emriı"
(recete T10); sürüm geçmişi kaydında boş `degisen` / `duzeltilen` dizileri; a3e3 sınamasında tanımsız yardımcı.

### 17.8 Açık kayıtlar

- **`birim-kart-kutu` B2 — ÖNCEDEN DE BOZUK, AÇIK.** Neden: `fdb59ac` (A3-R2 istemci, 12 Aralık, yalnız `claude/model2-yerel`)
  `uretimKutuSecimiGerekli`'nin dönüşüne kimlikli kutu rengi seçeneklerini (`secenekler`) ekledi; sınamanın beklenen değeri
  güncellenmedi (çıkan fazladan `secenekler` taşıyor; sınama verisinde renk kimliği olmadığından "(kimliksiz)" etiketli). Etki: "seçim
  gerekir mi" kararı değişmedi (B1, B3–B11 geçiyor; Kesim'de null, Paket'te gerekli); fark yalnız dönüşteki ek alan. main / canlı bu
  commit'i taşımıyor. Düzeltilmedi; son akış kabulünden önce kullanıcıya açıklanıp karar alınacak. "Tüm birim testleri temiz" DENMEZ.
- `stk2_a3_denetim_v` uygulama rolüyle okununca `stk2_a3_durum_hesap` için yetki hatası veriyor (önceden var; denetim yönetici
  bağlantısıyla koşuyor). Düzeltilmedi, ayrı bulgu.
- **Onay bekleyen seçimlerim (kullanıcı kararı değil):** fason kaydı yetkisi = cari düzenleme; Müşteri temel tipli cari fason yapılamaz;
  "fason değil" kararının da kayıtla tutulması; iptalde kısmi iptal yok; çok bedenli hurdada varyantın tek adaydan kendiliğinden seçilmesi;
  telafi kapasitesinin "önceki adımın sağlam teslimi" olarak akması; Üretim tanımları sekmesinin yeri ve durum yetkisinin (tanımlar ya da
  stok düzenleme) oluşu.

**A3 TAMAMLANMADI.** A3-E1/E2/E3 kabul edilmedi; A3-E4 (Teslim Al, hurda / telafi / akıbet ekranları) ve A3-E5 yazılmadı; REZ SINIR D1
açık; R1–R6 kapanmış sayılmaz; 228 yalnız belge. Canlı, main, `surum.json`, yayın: dokunulmadı. **Koşulmayan (bilerek; son akış
kabulünde):** `test/kosu.sh`, A1-E / A2-E ekran, A1 / A2 sunucu sınamaları (`a1-sinama`'nın A3 işlev listesi 19'a çıktı — koşulmadı;
m3dene'de uygulama rolünün çalıştırabildiği A3 işlevlerinin bu listeyle birebir aynı olduğu doğrudan sorguyla görüldü).

## 18. 13. tur — netlikler ve A3-E4 "Teslim Al" ekranı (13 Aralık; yalnız yerel, istemci 1.744.908)

Kullanıcı (12. turun onay bekleyen seçimlerine yanıt, yeni karar döngüsü açmadan): fason rolünü değiştirmek cari düzenleme yetkisiyle;
"Müşteri" ana tipi tek başına engel olmasın, açıkça verilmiş fason rolü esas, mevcut müşteri rolü korunur; "fason değil" kararı geçmişiyle
tutulabilir; "Kalanı iptal et" açık kalanın TAMAMINI iptal eder, düğme ve onay metni bunu açık söylesin; tek varyant ancak KİMLİKLİ kapsamdan
kesin tek aday çıkıyorsa seçilebilir, ad eşleşmesine dayanmasın; hurda durumlarını yönetmek Tanımlar düzenleme yetkisi ister, stok
düzenleme tek başına yetmez, sekmenin yeri yerelde kalabilir; `birim-kart-kutu` B2 beklentisi yeni kimlik alanlarını doğrulayacak
şekilde güncellensin, eski kutu kararı denetimleri korunsun; `stk2_a3_denetim_v`'nin amacı netleşsin. Ardından YALNIZ A3-E4 Teslim Al
ekranı; İşi Ver'i geri alma ekranı son kabul öncesi zorunlu listede kalır; A3-E5, canlı, main, yayın yok. "232/0 sunucu sonucu A3'ün
tamamlandığı anlamına gelmiyor."

### 18.1 Netlikler (uygulandı)

- **Fason / Müşteri:** `stk2_usta_fason_kaydet` Müşteri temel tipli cariyi artık reddetmiyor (yalnız pasif cari M2268); carinin kendi
  tipi / alt tipi DEĞİŞMEZ (müşteri rolü korunur; Q6 sunucu, a3e3 U8 ekran — cari kartı önce / sonra aynı). "Fason değil" kararı kayıt +
  geçmişle tutuluyor (değişmedi). Üretim tanımları › Fason ustalar elle eklemede Müşteri carileri de listelenir. Yetki cari düzenleme.
- **Kalanı iptal et:** düğme «Kalanın tamamını iptal et», form başlığı ve onay metni "açık kalanın TAMAMI … kısmi iptal yok" der (P1).
- **Kimlikli tek varyant:** `stk2_a3_hurda_bedenleri` emrin rengi yalnız ADLA yazılıysa (renk kimliği yok) tek aday görünse de seçmez —
  M2279 "varyant kimlikle seçilmeli" (N1 d2s). Teslim Al ekranı aynı kuralı izler (§18.2).
- **Hurda durumu yetkisi:** `stk2_hurda_durum_kaydet` yalnız `tanimlar.duzenleme`; stok düzenleme tek başına 42501 (W1 h0e; a3e3 U9
  ekranda salt okur + not). M2227 iletisi "yetki: Tanımlar düzenleme" der. Sekme yeri değişmedi.
- **`birim-kart-kutu` B2:** beklenen değer `secenekler` (kimlikli kutu rengi seçenekleri: renk kimliği / ad / kaynak) alanını da
  doğrular; B2b yeni alanın kimlik içeriğini ayrıca denetler; B1, B3–B11 (eski kutu seçimi kararları) aynen korunur. Sınama geçiyor.
- **`stk2_a3_denetim_v` = İÇ DENETİM:** hiçbir ekran okumuyor; uygulama rollerine (anon, authenticated) HİÇBİR hak yok — yönetici
  (veritabanı) bağlantısı ve sınamalar okur (U25). Kullanıcı ekranı gerekirse mali alansız, kendi yetkisiyle çalışan ayrı okuma yolu açılır;
  bu turda açılmadı.

### 18.2 A3-E4 Teslim Al ekranı (`src/159-stk2-teslim.jsx`, sekme «Teslim Al»)

- Üretim seç → işler tablosu (verilen / teslim / hurda / iptal / açık kalan, ustası adıyla; ücret / mali alan / e-posta yok) → iş seç.
- **Beden beden sağlam / hurda** tam sayı; Σ işlenen ≤ açık kalan (ekranda da sunucuda da, M2213).
- **Tüketim elle girilmez:** sunucu önizlemesi `stk2_teslim_tuketim(atama, işlenen, bedenler)` sabit reçeteden beklenen tüketimi verir;
  satırda ustada / tüketim / fire / iade / kalacak ayrı görünür. Fazlası **fire** satırıyla.
- **Fiziksel iade AÇIK onayla:** «Malzeme fiziksel olarak geri geldi» işaretlenmeden iade alanı yok; işaretlenince miktar + depo + hedef
  (aynı işe yeniden ayrılır / serbest stok) zorunlu. Onaysız iade satırı sunucuda M2212.
- **Hurda:** gerekçe + Tanımlar'daki etkin durum zorunlu; durum konum istiyorsa konum deposu. Varyant: kimlikli kapsamdan TEK aday varsa
  kendiliğinden, değilse kimlikle seçilir (emrin rengi kimliksizse "emrin rengi kimliksiz — kimlikle seçin").
- **Son adım mamul girişi:** beden başına mamul varyantı (aynı kimlik kuralı; telafi işinde telafinin varyantına kilitli) ve mamul deposu —
  depo ÖNERİLMEZ, açıkça seçilir (ürünün varsayılan deposu yalnız etikette).
- **Tek işlem:** her şey TEK `stk2_teslim_al` çağrısı; sunucuda TÜK + (İAD) + (MAM) fişleri aynı üretim işlemine bağlı; ileti bütün
  belge numaralarını listeler; işler tablosunda her teslim işleminin belgeleri, tıklanınca depo hareketleri.
- **Kısmi teslim:** iade işaretlenmezse kalan malzeme USTADA KALIR ("Kalan malzeme ustada kaldı").
- Belirsiz sonuç / doğrula / aynı işlemi yeniden gönder ortak yoldan (`STK2_A2_ISLEM.teslim_al`); doğrulama iletisi bağlı fişleri de yazar.
- Yetki `uretim.teslim_al` (yetki düzenleyicisinde «Teslim Al (yeni model)»); yetkisiz kullanıcı ekranı salt okur görür + not.
- **Kapsam dışı (açık):** tamir işinin teslimi bu ekranda yok (not gösterir); telafi açma, hurda akıbet hareketi ekranı, İşi Ver'i geri al
  ekranı (zorunlu liste madde 21) yapılmadı.
- **Yeni sunucu görünümü** `stk2_uretim_mamul_aday_v` (salt okur, mali alan / emrin ek alanı yok): üretimin sabit kopyasındaki her beden
  için aday mamul varyantları + `kimlikli` — kural `stk2_a3_hurda_bedenleri` ile aynı (U24 doğrudan kural sorgusuyla eşitliği ölçer).
  Geri al betiğine eklendi.

### 18.3 Ekran sınaması `a3e4-ekran` (gerçek PG + Chromium; yalnız gerekli anahtarlı "Teslimci")

| Bölüm | Ölçülen |
|---|---|
| Y dar yetki | Okur ve yalnız İşi Ver (malzeme_ver) yetkili kullanıcı: yetki notu, gönder kapalı, doğrudan çağrı 42501, yazma yok; Teslimci anahtarsız 42501; Yönetici anahtarı ekrandaki düzenleyiciden verir (yalnız teslim_al + görüntüleme) |
| E akış | E1–E2 kısmi teslim (4 sağlam): tüketim önizlemeden 12, iade yok → usta 30 → 18, depo / ayrılan aynı, TEK işlem + TEK TÜK. E3–E4 hurda + fire + onaylı iade TEK işlemde TÜK + İAD bağlı; kimlikli varyant kendiliğinden; hurda durumu / konumu kimlikle; usta 3; Depo A +5 ve aynı işe yeniden ayrıldı. E5 onaysız iade M2212. E6–E7 son adım: varyant kendiliğinden, depo boş başlar, TÜK + MAM bağlı, mamul stoğa girdi. E8 yenileme sonrası beş belge + MAM hareketleri, mali alan yok. E9 emrin rengi kimliksiz → kendiliğinden seçilmez, gönder kapalı |
| B yanıt kaybı | sunucu işledi / yanıt kayboldu → belirsiz, yenilemede kendiliğinden doğrulandı, teslim bir kez; istek ulaşmadı → doğrula "görünmüyor", aynı gövdeyle yeniden gönder TEK teslim; aynı gövde tekrarında saklı sonuç |
| İ iki cihaz | iki cihaz açık kalanı 10 gördü; biri 8 teslim aldı, diğerinin bayat 4'ü M2213 — hiçbir şey yazılmadı, ekran yenilendi. Malzeme yarışı: son adım formu (mamul + tüketim + iade) hazırken başka cihaz iade aldı → bayat gönderim M2220, TÜK / İAD / MAM hiçbiri yazılmadı (tek işlem bütünlüğü); ekran yenilendi ve "ustada 1 var" der |

Her bölüm sonunda A1 / A2 / A3 denetim görünümleri temiz, sayfa hatası yok.

**Sınamada yakalanan ve düzeltilen:** yeni aday görünümü adı `stk2_ad('varyant')` ile kuruyordu; görünümdeki işlev çağrısının EXECUTE
hakkı ÇAĞIRANA bakılır ve uygulama rollerinin `stk2_ad`'a hakkı yok → ekran okuması 42501 ("Üretim okunamadı"). Görünüm adı aynı
biçimde birleştirmeyle kuruyor; U24 okur rolüyle ad sütununu okuyup `stk2_ad` biçimiyle eşitliğini ölçüyor.
**Ayrı bulgu (düzeltilmedi, kapsam dışı):** `stk2_uretim_telafi_v`, `stk2_hurda_beden_v`, `stk2_uretim_recete_v` da `varyant_ad`'ı
`stk2_ad` ile veriyor — uygulama rolü o sütunu SEÇERSE aynı 42501. Bugün hiçbir ekran bu sütunu seçmiyor (Teslim Al ekranı yalnız kimlik
sütunlarını okuyor); telafi / hurda ekranı yazılmadan önce düzeltilmeli.

**İki cihaz gözlemi:** açık kalan içinde kalan ikinci teslim (ör. 10'dan önce 4 sonra 3) iki ayrı meşru teslim olarak kabul edilir —
sunucu kalan ve ustadaki malzemeyi kilit altında yeniden doğrular; yalnız aşan / yetmeyen gönderim reddedilir.

### 18.4 Sınama sonuçları (13 Aralık, son kodla, sırayla)

| Sınama | Sonuç | Çıktı |
|---|---|---|
| `a3e4-ekran` (YENİ: Y dar yetki, E akış, B yanıt kaybı, İ iki cihaz) | 27 ✓ / 0 ✗ | `test/model2/cikti/a3e4-ekran.txt` |
| `a3-sinama` (N1 d2s, Q6, W1 h0e, YENİ U24 aday görünümü, U25 denetim görünümü iç; Ş4 teslim_al ekrana açık) | 234 ✓ / 0 ✗ / 0 ⚠ | `cikti/a3-sinama.txt` |
| `a3e3-ekran` (P1 iptal metni, U8 Müşteri + fason, U9 durum yetkisi) | 43 ✓ / 0 ✗ | `cikti/a3e3-ekran.txt` |
| `a3e2-ekran` / `a3e-ekran` / `a3r2-ekran` / `a3r2-kutu-ekran` | 37 / 33 / 23 / 4 ✓, 0 ✗ | `cikti/` |
| `recete-sinama` / `ycz-sinama` | 111 / 45 ✓, 0 ✗ | `cikti/` |
| `birim-kart-kutu` (B2 güncellendi, B2b yeni; B1, B3–B11 korunur) | 0 ✗ | — |
| M3 kur → geri al → kur → geri al (boş kopya) | temiz, A3 nesnesi kalmadı | — |
| `yap.sh` | bütün denetimler TEMİZ, 1.744.908 | — |

**A3 TAMAMLANMADI.** A3-E1 / E2 / E3 / E4 kabul edilmedi; A3-E5 yazılmadı; İşi Ver'i geri al ekranı (madde 21-a) son kabulden önce
ZORUNLU; telafi / hurda akıbet ekranları ve tamir teslimi açık; REZ SINIR D1 açık; R1–R6 kapanmış sayılmaz; 228 yalnız belge. Canlı,
main, `surum.json`, yayın: dokunulmadı. **Koşulmayan (bilerek; son akış kabulünde):** `test/kosu.sh`, A1-E / A2-E ekran, A1 / A2
sunucu sınamaları (`a1-sinama` dahil).

## 19. 14. tur — fiilî tüketim (220 ile karşılaştırma), A3-E5 malzeme hesabı ekranı, İşi Ver'i geri al ekranı (13 Aralık, istemci 1.744.909; YALNIZ YEREL)

Kullanıcı yönergesi: önce tüketim davranışını 220'deki fiilî tüketim kuralıyla karşılaştır; reçete önerisi, gerçek tüketim ve fire ayrı;
düşük tüketim gerekçeyle kaydedilebilsin; sunucu tüketim + fire + iadenin ustadakini aşmasını engellesin. Ardından yalnız A3-E5 (bağımsız
iade, aktarım, malzeme hesabını kapatma, yetkili eksikle kapatma) + İşi Ver'i geri alma ekranı; üretim kapanışı ile malzeme hesabı kapanışı
ayrı görünsün; ekranların okuduğu görünümler gerçek uygulama rolüyle sınansın, `stk2_ad` kaynaklı okuma hataları görünümlerde düzeltilsin
(iç işleve topluca yetki YOK). Canlı, main, yayın kapsam dışı. **A3 TAMAMLANMADI.**

### 19.1 Tüketim: 220 ile karşılaştırma (dürüst sapma kaydı) ve düzeltme

- **220 kuralı (§1588):** öneri = reçete × adet; kullanıcı düzeltir; fire ayrı satır; toplam ustadakini aşamaz.
- **13. tura kadar uygulama:** `stk2_teslim_al` tüketimi sabit reçeteden TAM EŞİT istiyordu; fazlası yalnız fire olabiliyor, eksiği hiç
  yazılamıyordu. Bu 220'de yazan bir kural DEĞİLDİ — uygulamanın kendi yorumuydu. Sonuç: daha az malzeme kullanan usta için kullanıcı ya
  yanlış (fazla) tüketim yazmak ya da teslimi yapamamak zorundaydı; fazla kullanım da tamamen fire sayılıyordu. 220'den sapma olarak kayda
  geçer ve bu turda düzeltildi.
- **Yeni kural (sunucu, M3 §teslim):**
  - Öneri ile fiilî tüketim ayrı tutulur: yeni tablo `stk2_uretim_tuketim` (işlem, ihtiyaç, `oneri`, `tuketim`, `fire`, `gerekce`).
    Yalnız `stk2_teslim_al` yazar (uygulama rolüne yazma yok, V13); salt okur görünüm `stk2_uretim_tuketim_v` (mali / kişi alanı yok, V12).
  - Fiilî ≠ öneri ise **gerekçe zorunlu** (`p_farklar` / yük `tuketim_farklari`), yoksa **M2278** "sabit reçeteye göre X, girilen Y
    (gerekçe yok)" (V1, V6). Fark yokken gerekçe de reddedilir (eski önizlemede kalmış gerekçe sessiz kaydedilmesin, V4); malzemeli adımda
    tüketim satırı hiç yoksa ret (unutulmuş satır, V5); gerekçe başka adımın ihtiyacına yazılamaz (V7); aynı ihtiyaca iki gerekçe M2012 (V8).
  - **Az tüketim:** gerekçeyle kabul, fark USTADA kalır (öneri 12, fiilî 10 → usta 35 − 10 = 25, fire yok — V2). Tüketimsiz teslim de
    yalnız açık gerekçeyle (V11).
  - **Fazla tüketim:** gerekçeyle kabul; fazlası otomatik fire SAYILMAZ (V3). Fire kullanıcı isterse ayrı satır (gerekçesiz, V10).
  - **Üst sınır:** tüketim + fire + iade ≤ ustadaki, aynı işlemdeki bütün satırlar TOPLANARAK kilit altında (`stk2_a3_usta`, **M2220**;
    her satır tek başına sığsa da toplam aşarsa TÜK / İAD hiçbiri yazılmaz — V9).
  - Teslim geri alınınca kayıt silinmez, `gecerli = false` (V15); denetim **U21** kaydın fişle tutarlılığını izler (V14).
- **Ekran (`src/159-stk2-teslim.jsx`):** satırda öneri (salt okur, sunucu önizlemesinden), fiilî tüketim (düzeltilebilir), fark ve fark
  varsa zorunlu gerekçe; fire ayrı kutu. `a3e4-ekran` T grubu (az / fazla tüketim, gerekçesiz ret, fire ayrı).

### 19.2 `stk2_ad` okuma hataları — görünümlerde düzeltildi (toplu hak YOK)

§18.3'teki ayrı bulgu kapandı: `stk2_uretim_telafi_v`, `stk2_hurda_beden_v`, `stk2_uretim_recete_v` `varyant_ad`'ı artık birleştirmeyle
kuruyor (stk2_ad çağrısı yok). İç ad işlevlerine uygulama rolü hakkı VERİLMEDİ. Ölçüm iki katmanlı:
- **V16 (sunucu):** uygulama rolüne açık BÜTÜN stk2 görünümleri uygulama rolüyle tam satır (`md5(z::text)` — `count(*)` sütun budayıp
  hatayı gizlediği için kullanılmadı) okunur; ad sütunları `stk2_ad` çıktısıyla birebir; iç ad işlevlerinde uygulama rolü hakkı yok.
- **a3e5 Y2 (ekran, REST):** yeni ekranların okuduğu 11 görünüm / tablo Okur ile `select=*` 200 ve dolu.
- `stk2_uretim_kapanis` tablosu uygulama rolüne açık (önceden verilmiş hak) ve `olusturan` (kullanıcı kimliği) sütunu var; ekran bu
  sütunu SEÇMİYOR. Hak daraltma / görünüme taşıma bu turda yapılmadı — açık madde.

### 19.3 A3-E5 «Malzeme hesabı» ekranı (`src/159-stk2-malzeme.jsx`, Stok (yeni model) › Malzeme hesabı)

- **Üst:** üretim seçimi (kimlikle), Yenile; özet iki AYRI satır: «Üretim durumu» (Sürüyor / Tamamlandı / Eksikle kapandı) ve «Malzeme
  hesabı» (Açık / Kapalı). Üretim eksikle kapandı ya da tamamlandı ama malzeme hesabı açıksa ekran bunu açıkça yazar.
- **Durum:** adımlar ve işler (usta adıyla; ücret / mali / e-posta yok), işin ve ihtiyacın ustadaki kalanı, hesap durumu; kapanış kaydı
  (planlanan / sağlam / hurda / telafi bekleyen / üretilmeyen / gerekçe); tüketim geçmişi (öneri / fiilî / fark / gerekçe).
- **İade al (`stk2_iade_al`):** iş + ihtiyaç kimlikle; «fiziksel olarak geri geldi» işaretlenmeden gönder kapalı (sunucu M2212); depo ve
  hedef (serbest stok / aynı ihtiyaca yeniden ayrılır) açıkça; kapalı hesaba M2240.
- **Aktar (`stk2_aktar`):** kaynak iş → hedef üretim → hedef iş; hedef ihtiyaç aynı varyantta TEK aday varsa kimlikle kendiliğinden, çok
  adayda kullanıcı seçer, hiç yoksa satır engellenir (sunucu M2214).
- **Malzeme hesabını kapat (`stk2_malzeme_kapat`):** düzey iş / adım / üretim; her ustadaki kalan için fire + iade = kalan (ekran ve sunucu
  M2242); iade «geldi» ister; ayrılmış miktar varsa «ayırmayı çöz» (`stok.ayirma` gerekir); yolda bağı varsa kapanış durur (M2243 —
  İhtiyaçlar ekranına bağlantı YAZILMADI); eksikle kapanmış üretimde fire açıklama ister (M2264); zaten kapalıya M2244.
- **Eksikle kapat (`stk2_uretim_eksikle_kapat`, yetki `uretim.eksikle_kapat`):** sağlam / hurda / üretilmeyen sunucunun sayısı (ekran
  aynısını gönderir; bayatsa M2263), gerekçe zorunlu; açık iş varsa işler adlarıyla listelenir ve düğme kapalı (M2261); eksik yoksa M2262.
  Başarı iletisi: «Malzeme hesabı AÇIK kalır» — üretim kapanışı malzeme hesabını KAPATMAZ (K3–K7: önce eksikle kapandı + hesap açık,
  sonra ayrı KAP ile hesap kapalı, durum yine «Eksikle kapandı»).
- **Yetki düzenleyicisi:** «Eksikle kapat (yeni model)» anahtarı eklendi (`uretim.eksikle_kapat`). `uretim_baslat` hâlâ düzenleyicide yok.
- Gönderim ortak yoldan (`STK2_A2_ISLEM`: iade_al / aktar / malzeme_kapat / eksikle_kapat / uretim_geri_al) — belirsiz sonuç, doğrula,
  aynı istekle yeniden gönder; form yalnız başarıda sıfırlanır; başarı ya da kesin retten sonra ekran yenilenir.

### 19.4 İşi Ver'i geri al (madde 21-a) — aynı ekranın «Geri al» bölümü

- Üretimin işlemleri (İşi Ver, İade al, Aktar, Kapat, Eksikle kapat) satır satır; engeller `stk2_uretim_geri_v`'den ÖNCEDEN, önem
  sırasıyla «kod · belge: açıklama» (ör. M2252 sonraki işlem, M2250 kaynak bağı); engel varsa düğme kapalı.
- Yetki: `stok.silme` + işlemin kendi anahtarı (İşi Ver / iade / aktar / kapat → `malzeme_ver`; eksikle kapat → `eksikle_kapat`); eksikse
  «yetki yok: …» yazar, düğme kapalı; sunucu 42501 aynen. Neden Tanımlar'daki geri alma nedenlerinden.
- Sırayla geri alma: önce iade geri alınır, ardından İşi Ver engelsiz kalır ve geri alınınca UST iptal, iş iptal, malzeme ayrılmışa döner
  (G1–G3).
- **Bu ekranda OLMAYAN geri almalar:** üretime başlat, Teslim Al, iş verme iptali, telafi, hurda akıbeti (satırlar listelenmez).

### 19.5 Ekran sınaması `a3e5-ekran` (gerçek PG + Chromium; Okur, Malzemeci, Kapatici, Gerici — Yönetici değil)

| Bölüm | Ölçülen |
|---|---|
| Y dar yetki + okuma | Okur: sekme görünür, düğmeler kapalı + neden, beş işlevin doğrudan çağrısı 42501; 11 görünüm / tablo `select=*` ile okunur (stk2_ad hatası yok, mali / kişi sütunu seçilmez); mali alan / e-posta yok, usta adıyla; Malzemeci eksikle kapatamaz (42501), geri alma «yetki yok: stok · silme»; Yönetici «Eksikle kapat (yeni model)» anahtarını düzenleyiciden verir |
| E iade / aktar / iş kapat | durum ve hesap ayrı satır, tüketim geçmişi öneri 3 / fiilî 2 / fark −1; «geldi»siz iade kapalı, TEK İAD; aynı ihtiyaca yeniden ayırma; aktarımda aynı varyant ihtiyacı olmayan hedef engelli, tek aday kimlikle kendiliğinden, TEK AKT; iş düzeyinde fire + iade = kalan → TEK KAP, iş hesabı kapalı, üretim ve üretim hesabı açık; kapalı hesaba iade M2240 |
| K eksikle kapat + üretim düzeyi | açık iş varken kapalı (işler adlarıyla); bayat sayı M2263; eksikle kapat → «Eksikle kapandı» + «Malzeme hesabı: Açık»; ayrılmış için çöz `stok.ayirma` ister, fire açıklama ister; Yönetici fire + çöz + açıklama ile TEK KAP → hesap kapalı, durum yine «Eksikle kapandı» |
| G geri al | İşi Ver satırında engeller önceden kod + belgeyle, düğme kapalı; iade geri alındı → İşi Ver engelsiz → geri alındı (UST iptal, malzeme ayrılmışa); eksikle kapatmanın geri alınması ayrı anahtar ister |
| B yanıt kaybı | iade: sunucu işledi / yanıt kayboldu → belirsiz, yenilemede kendiliğinden doğrulandı, TEK İAD; istek ulaşmadı → doğrula göremez, aynı kimlik + gövdeyle yeniden gönder TEK İAD; aynı gövde tekrarında saklı sonuç |
| İ iki cihaz | ikisi ustada 30 gördü; biri 20 iade etti → diğerinin bayat 15'lik aktarımı ret (ad + kod), hiçbir şey yazılmadı, yenilemede «ustada 10 var» ve düğme kapalı; kapanış yarışı: iadeden sonra bayat kapanış (fire 10 > ustada 6) ret, iş hesabı açık |

Her bölüm sonunda A1 / A2 / A3 denetimleri temiz, sayfa hatası yok.

**Sınamada yakalanan:** (1) dış bir iptalden sonra ekran yeniden okumuyordu → «Yenile» düğmesi eklendi. (2) G1 beklentisi yalnız M2252
sanıyordu; sunucu doğru olarak M2250 kaynak bağlarını da listeliyor — beklenti düzeltildi (ürün değişmedi).

### 19.6 Tamir, telafi ve hurda akıbeti — KALAN ekran kapsamı (açık liste)

1. **Tamir işi verme:** İşi Ver ekranı tamir işi açmıyor (`tamir_kaynak_atama_id`). Sunucu yolu var.
2. **Tamir teslimi:** Teslim Al ekranı tamir işinin teslimini kabul etmiyor (not gösteriyor).
3. **Telafi açma ekranı yok** (`stk2_uretim_telafi`; hurda kaydı + beden + varyant bağı, tavan). Telafi işini İşi Ver'den verme
   (`telafi_islem_id`) de ekranda yok.
4. **Hurda akıbet hareketi ekranı yok** (`stk2_hurda_akibet`): yalnız Teslim Al içindeki ilk akıbet (durum + konum) var.
5. **Bu ekranlarda geri alma yok:** üretime başlat, Teslim Al, iş verme iptali, telafi, hurda akıbeti işlemlerinin geri alınması.
6. **Fire neden listesi** Tanımlar'dan (220 §1588) uygulanmadı — fire bugün serbest gerekçe / açıklama ile.
7. `uretim_baslat` yetki düzenleyicisinde yok.
8. M2243 (yolda bağı) → İhtiyaçlar ekranına bağlantı yazılmadı.
9. `stk2_uretim_kapanis.olusturan` uygulama rolünce okunabilir (önceden verilmiş hak; ekranda gösterilmiyor).
10. Stoktaki mamulün tamiri (§10.3) — karar bekliyor, M2221 sürer.

### 19.7 Sınama sonuçları (13 Aralık, son kodla, sırayla)

| Sınama | Sonuç | Çıktı |
|---|---|---|
| `a3e5-ekran` (YENİ: Y dar yetki + 11 görünüm okuma, E iade / aktar / iş kapat, K eksikle kapat + üretim düzeyi, G geri al, B yanıt kaybı, İ iki cihaz) | 38 ✓ / 0 ✗ | `test/model2/cikti/a3e5-ekran.txt` |
| `a3e4-ekran` (T grubu: öneri / fiilî / fire / gerekçe) | 34 ✓ / 0 ✗ | `cikti/a3e4-ekran.txt` |
| `a3-sinama` (YENİ V1–V16; Ş4 beklentisi A3-E5 işlevlerine göre güncellendi — ilk koşuda tek ✗ buydu: eski durağan beklenti "istemci İade / Aktar / Kapat / geri alma çağırmaz" diyordu; ürün hatası değil) | 250 ✓ / 0 ✗ / 0 ⚠ | `cikti/a3-sinama.txt` |
| `a3e3-ekran` / `a3e2-ekran` / `a3e-ekran` / `a3r2-ekran` / `a3r2-kutu-ekran` | 43 / 37 / 33 / 23 / 4 ✓, 0 ✗ | `cikti/` |
| `recete-sinama` / `ycz-sinama` | 111 / 45 ✓, 0 ✗ | `cikti/` |
| `birim-kart-kutu` | 0 ✗ | — |
| M3 kur → geri al → kur → geri al (A2 kurulu kopya) | her geri almada stk2 nesneleri kurulum öncesiyle aynı (87 ilişki / 74 işlev); tüketim tablosu ve görünümü kalmadı | — |
| `yap.sh` | bütün denetimler TEMİZ, 1.744.909 (ilk koşuda «sürüm koşulu»: yeni kayıtta boş `degisen` / `duzeltilen` eksikti — eklendi) | — |

**A3 TAMAMLANMADI.** A3-E1..E5 kabul edilmedi; R1–R6 kapanmış sayılmaz; REZ SINIR D1 açık; 228 yalnız belge; S-3 A4 ölçütü; G-1 geçiş
önkoşulu. Sırada: uçtan uca akış kabulü ve tam regresyon. **Koşulmayan (bilerek; son akış kabulünde):** `test/kosu.sh`, A1-E / A2-E
ekran, A1 / A2 sunucu sınamaları (`a1-sinama` dahil). Canlı, main, `surum.json`, yayın: dokunulmadı.


## 20. 15. tur — açık listedeki zorunlu kullanıcı yolları, «Eksikle kapandı» uyumu ve UÇTAN UCA KABUL KOŞUSU (13 Aralık, istemci 1.744.910; YALNIZ YEREL)

Kullanıcı (15. tur): "Önce mevcut kapsamın kalanlarını tamamla … Ara proses tamiri ile stoktaki mamul tamirini ayrı tut. Desteklenmeyen
yollar açıkça reddedilsin; tamamlandı sayılmasın. Stoktaki mamul tamirini bu turda genişletme. Sonra tek bir uçtan uca kabul koşusu yap …
Ardından tam regresyonu çalıştır. Yalnız yerelde çalış; canlı, main ve yayın kapsam dışında. Kapanıştaki kullanıcı kimliği tek başına
güvenlik açığı değildir. Okuma yetkisi ve gerekliliği değerlendirilsin; bunun için gereksiz yeni bir geliştirme kolu açılmasın."

### 20.1 §19.6 açık listesinin durumu (madde madde)

| # | Madde | Bu turda | Nerede ölçüldü |
|---|---|---|---|
| 1 | İşi Ver tamir işi | **Yapıldı** — iş türü seçimi normal / telafi / **ara proses tamiri**; kaynak iş seçenekleri «son adım» işaretli. Kaynak SON adımsa (teslim stoğa girdi = stoktaki mamul) ekran M2221 satırını gösterir, sorun «DESTEKLENMİYOR … stoktaki mamul tamiri», düğme kapalı. Ara proses kaynağında üst sınır «teslim alınan − verilmiş tamir»; sonraki adımlardan geçip stoğa girmiş adedi sunucu ayrıca düşer, aşan istek M2221 ile reddedilir (ekran bu payı önceden hesaplamaz — bilerek: tek hesap sunucuda) | `a3e6` V2–V4 |
| 2 | Tamir teslimi | **Yapıldı** — tamir işinde yalnız sağlam adet; beden / hurda / mamul yok; MAM yazılmaz; tamir işi üretim adedine sayılmaz | `a3e6` R1 |
| 3 | Telafi açma + telafi işi | **Yapıldı** — Malzeme hesabı › Hurda / telafi: hurda kaydı seçilir, beden + başlangıç adımı + adet (≤ hurda) + gerekçe; İşi Ver «telafi» türünde telafi kaydı kimlikle, kapasite telafi aralığında (aralık dışı adım «yok») | `a3e6` H3, V1 |
| 4 | Hurda akıbet hareketi | **Yapıldı** — güncel akıbet + hareket geçmişi; yeni durum (Tanımlar) + gerekirse konum + açıklama; yük önceki hareket kimliğini taşır (bayat cihaz M2229) | `a3e6` H1–H2 |
| 5 | Geri alma: başlat / Teslim Al / iş verme iptali / telafi / akıbet | **Yapıldı** — «Geri al» bölümü bu türleri de listeler; her satır bağlı belgeleri (AYR, TUK, MAM, UST, …), engeli ve EKSİK YETKİYİ adıyla gösterir (ör. «yetki yok: üretim · uretim_baslat, stok · ayirma»); geri alma bütün bağlı fişleri birlikte iptal eder; sıra bağımlılıktan (en yeni üstte, sonraki işlem duruyorsa engel) | `a3e6` D1/D3, G1–G3; kabul K8 |
| 6 | Fire nedeni Tanımlar'dan | **Yapıldı** — sunucu: neden türlerine FIRE, `stk2_uretim_fire` (neden kimliği + serbest açıklama), M2285, denetim U22; ekran: Tanımlar'da «Üretim firesi» kutusu; Teslim Al ve malzeme kapat'ta fire > 0 iken neden seçilmeden gönderilmez; açıklama serbest | `a3-sinama` J; `a3e6` T1, F1–F3; `a3e4` E3/T4; `a3e5` E4/K5/K6/İ3 |
| 7 | `uretim_baslat` yetki düzenleyicisinde | **Yapıldı** — «Üretime başlat (yeni model)» kutusu; Yönetici ekrandan verdi, dar kullanıcıda başlatma geri alma satırının eksik yetkisi buna göre değişti | `a3e6` T2, D3 |
| 8 | M2243 → İhtiyaçlar | **Yapıldı** — üretim düzeyinde kapanışı durduran yolda bağı kutusu (M2243) her ihtiyaç için «İhtiyaçlar'da aç»; İhtiyaçlar sekmesi yalnız o üretimin ihtiyaçlarıyla, ilgili ihtiyaç kimlikle seçili açılır | `a3e6` M1 |
| 9 | `stk2_uretim_kapanis.olusturan` okunabilirliği | **Değerlendirildi, geliştirme kolu açılmadı** (§20.4) | — |
| 10 | Stoktaki mamulün tamiri | **Genişletilmedi** (kullanıcı) — ekranda ve sunucuda M2221 ile AÇIK RET; tamamlandı sayılmaz | `a3e6` V2; `a3-sinama` |

### 20.2 «Eksikle kapandı» — eski ekranlar (226 §10.2 / §11 madde 15)

Sunucu sürüm 2 eksikle kapatmada eski satıra `uretim.asama = 'Eksikle kapandı'`, `stoga_eklendi_mi = false` yazar. Eski ekranlar bu değeri
tanımıyordu (226 §10.2 tablosu: açık / devam ediyor sayılıyordu). Ortak yardımcılar (`src/050`): `URETIM_EKSIKLE_KAPANDI`,
`uretimEksikleKapandiMi`, `uretimKapaliMi` (Tamamlandı ya da Eksikle kapandı). Değişen yerler: üretim listesi (`300`: kendi sekmesi
Tamamlandı'dan önce, devam eden sayaç / sipariş sayısı dışı, devam eden toplam 0), aktif üretimler (`110`), Proses Planlama kuyruğu (`274`),
Atölye (`280`), Barkod atölye (`285`), üretim raporu açık / bitti (`276`), finans WIP (`248:206`), üretim kartı etiketi (`310`), dışa aktarım
aşaması (`093`). **Bilerek değişmeyen:** finans maliyet «yalnız tamamlanan» (`248` ~646 — eksikle kapanan maliyete tamamlanmış gibi
girmez); sipariş özeti / planlama / paketleme / mamul depo `stogaEklendiMi` okur ve doğru (karşılanmayan miktar açık kalır); `079`
(sürüm 1 teslim aşamayı yeniden hesaplar — sürüm 2 üretim eski teslim yolunda zaten durdurulur). Birim sınaması `birim-eksikle-kapandi`
(E1 yardımcılar, E2 kuyruk + sürüm 1 aynı, E3 rapor, E4 10 yerin durağan denetimi + maliyet denetimi değişmedi) `kosu.sh`'a eklendi.

**Dürüst sapma kaydı (226 §10.2):** 226 «uyumluluk görünümü `stk2_uretim_liste_v` … Bu yapılmadan eksikle kapatma düğmesi ekrana konmaz»
diyordu. 14. turda «Eksikle kapat» düğmesi (A3-E5) bu uyumdan ÖNCE kondu — kural çiğnendi; yalnız yerel olduğundan kullanıcıya ulaşmadı.
Bu turda uyum yapıldı, ancak 226'nın öngördüğü yolla DEĞİL: eski ekranlar `stk2_uretim_liste_v`'yi okumuyor; sunucunun eski satıra
yazdığı `asama` değerini ortak yardımcıyla tanıyor. Gerekçe: sunucu sürüm 2 için eski satırın aşamasını (proses adı / Tamamlandı /
Eksikle kapandı) zaten yazıyor (kabul koşusunda K4 «KB kesim», K6 «Tamamlandı» ölçüldü); ek görünüm okuması her eski ekrana yeni ağ
okuması ve sürüm 1 / 2 dalı getirirdi. Sonuç: madde 15 «eksikle kapandı» için karşılandı; **sürüm 2'nin öteki alanlarının (planlanan /
hurda / üretilmeyen) eski listelerde gösterimi yapılmadı** — eski listeler yalnız durumu doğru sınıflar.

### 20.3 UÇTAN UCA KABUL KOŞUSU `a3-kabul-ekran` (gerçek PG + Chromium; tek üretim, tek tarayıcı oturumu, her adım ekrandan, Yönetici)

Fikstür yalnız ana veriyi kurar; reçetenin 2. satırının proses kimliği bilerek boş. Emir 10 adet (beden 40): kesim Siyah-40 3/adet = 30,
saya Taba-41 0,4/adet = 4.

| Adım | Ekrandan | Ölçülen |
|---|---|---|
| K1 reçete doğrulama | emir önizlemesi «sorunlu» → doğrulama ekranı, boş proses kimliği seçilir → doğrula | tek RPC; durum «dogrulandi», 1 kayıt |
| K2 başlat / ayır | önizleme «hazir»; A'dan 30 / 4 ayır → başlat | AYR; ayrılan 30 / 4; stok değişmez |
| K3 ustaya ver | kesim Bir 6 adet / 20, kesim İki 4 adet / 10, saya Bir 10 adet / 4 | 3 UST; ayrılan 0; ustalarda 20 / 10 / 4 |
| K4 kısmi teslim | kesim Bir 6 sağlam (öneri 18) | TÜK; Bir'de 2 kalır; üretim açık |
| K5 iade / aktarım | Bir 1 iade (serbest, «geldi»); Bir 1 → İki aktar | İAD (Depo A +1), AKT; Bir 0, İki 11 |
| K6 son teslim + mamul | kesim İki 4 (öneri 12, fiilî 11 gerekçeli); saya 10 + mamul Siyah-40 → Depo A | öneri / fiilî / gerekçe ayrı; TÜK + MAM tek işlem; A +10; üretim «Tamamlandı» |
| K7 malzeme hesabını kapat | üretim düzeyi (kalan 0, ayrılan 0) | kapanış işlemi (fişsiz); durum «tamamlandı» / malzeme hesabı «kapali» ayrı; denetim temiz |
| K8 bağımlılık sırasıyla geri alma | «Geri al» listesinde hep en üstteki satır | sıra kapat → saya teslim → kesim İki teslim → aktar → iade → kesim Bir teslim → 3 İşi Ver → başlatma (başlatma önce ENGELLİ); 10'u da ok, bütün bağlı fişleri iptal; stok / ayrılan / usta başlangıca döndü, üretim «Planlandı», stoğa eklenmedi; denetim temiz |

Sonuç: **13 ✓ / 0 ✗** (ilk koşuda; `test/model2/cikti/a3-kabul-ekran.txt`). Bu koşu ekranlarda tek akışın çalıştığını gösterir; A3-E1..E5
KABULÜ kullanıcınındır — bu rapor kabul VERMEZ.

### 20.4 Kapanıştaki kullanıcı kimliği (`olusturan`) — okuma değerlendirmesi

- Ne: `stk2_uretim_kapanis.olusturan uuid default auth.uid()` (aynı desen `stk2_uretim_islem`, hurda hareketi, telafi, fason geçmişi ve
  A1 `stk2_fis.olusturan`'da). Oturum kimliğinin UUID'si; e-posta ya da ad DEĞİL.
- Kim okur: M3 hak bloğu tabloyu `authenticated` rolüne `select` + `using (true)` ilkesiyle açar → uygulama rolü sütunu okuyabilir.
  Ekran okumaz (`159-stk2-malzeme.jsx` kapanış okuması sütunları tek tek seçer; `olusturan` yok; görünümlerde kişi sütunu yok).
- UUID'den kişiye ulaşılabilir mi: yeni modelde (stk2) UUID ↔ kişi eşleyen tablo yok ve uygulama rolünün `auth.users`'a hakkı yok.
  **Ancak** depodaki `silinen_arsiv.sql` (eski şema; canlıda kurulu olup olmadığı bu turda salt okur doğrulanmadı) `silinen_arsiv`'i
  `authenticated`'a okumaya açıyor ve satırda hem `silen uuid default auth.uid()` hem `silen_eposta` var. Bu tablo kuruluysa ve kişi
  daha önce silme yapmışsa, kapanıştaki UUID o yoldan e-postaya eşlenebilir. Yani kapanışın «kim» bilgisi uygulama rolüne fiilen
  kapalı DEĞİL; ekranda gösterilmiyor. (İlk taslağımda «kim olduğu öğrenilemez» yazmıştım — yanlıştı, kodu okuyunca düzelttim.)
- Gereklilik: denetim izi için sunucuda kalmalı (Q-E5: «kullanıcı, sunucu zamanı ve miktarlar kaydedilsin»). Ekranın okuması GEREKMİYOR
  (karar: oturum e-postası gösterilmez).
- Sonuç: kullanıcının değerlendirmesiyle uyumlu — **tek başına güvenlik açığı değil** (aynı uygulama zaten silme arşivinde silen
  kullanıcıyı gösteriyor; kapanış kaydı yalnız yazma işleviyle yazılır, değiştirilemez). Ekranların okuması gerekmiyor. Yeni geliştirme
  kolu açılmadı. Daraltma istenirse en dar yol M3 hak bloğunda sütun düzeyi hak (`olusturan` hariç `select`; aynı desen öteki A3
  tablolarında da) — bu turda YAPILMADI, karar kullanıcının.

### 20.5 Sınama sonuçları (13 Aralık) — İLK TAM KOŞU + DÜZELTİLEN SINAMALARIN TEKİL TEKRARLARI

Bu tablo son baştan alınmış temiz bir tam koşu DEĞİLDİR: ilk tam koşunun sonuçları ve ilk koşuda kırmızı çıkan sınamaların, sınama
düzeltmesinden sonraki tek tek tekrarlarıdır. Ürün kodu ilk tam koşudan sonra değişmedi; yalnız sınama dosyaları değişti.

| Sınama | Kurulum | Sonuç | Not |
|---|---|---|---|
| `yap.sh` | — | bütün denetimler TEMİZ, 1.744.910 | — |
| `a3-kabul-ekran` (uçtan uca kabul) | A1 + A2 + A3 | 13 ✓ / 0 ✗ | §20.3 |
| `a3e6-ekran` (15. tur ekranları) | A1 + A2 + A3 | 28 ✓ / 0 ✗ | yeni |
| `a3e5-ekran` | A1 + A2 + A3 | 38 ✓ / 0 ✗ | fire nedeni seçimi eklendi |
| `a3e4-ekran` | A1 + A2 + A3 | 34 ✓ / 0 ✗ | fire nedeni seçimi eklendi |
| `a3e3`, `a3e2`, `a3e`, `a3r2`, `a3r2-kutu` ekran | A1 + A2 + A3 | 43 / 37 / 33 / 23 / 4 ✓, 0 ✗ | — |
| `a3-sinama` (sunucu) | A1 + A2 + A3 | 260 ✓ / 0 ✗ / 0 ⚠ | J grubu (fire nedeni) |
| `recete-sinama`, `ycz-sinama` | A1 + A2 + A3 | 111 ✓ / 0 ✗; 45 ✓ / 0 ✗ | — |
| `a1-sinama` | yalnız A1 | 182 ✓ / 0 ✗ / 2 ⚠ | ⚠: S-3, REZ SINIR (önceki turlarla aynı) |
| `a1-sinama` | A1 + A2 + A3 | ilk koşu 181 ✓ / **3 ✗**; düzeltmeden sonra **184 ✓ / 0 ✗ / 2 ⚠** | bayat beklenti, aşağıda |
| `a2-sinama` | A1 + A2 | 108 ✓ / 0 ✗ / 1 ⚠ | — |
| `a2-sinama` (A,Y,T,G,R,K,I,V; Ş grubu A3 kuruluyken seçilmez) | A1 + A2 + A3 | 88 ✓ / 0 ✗ / 1 ⚠ | ilk koşuda grup seçimi yanlış verildi (benim hatam), yeniden koşuldu |
| `a1e-ekran` | A1 + A2 + A3 | 53 ✓ / 0 ✗ | — |
| `a2e-ekran` | A1 + A2 + A3 | ilk koşu 40 ✓ / **1 ✗**; düzeltmeden sonra **41 ✓ / 0 ✗** | bayat beklenti, aşağıda |
| M3 kur / geri al döngüsü ×2 (A2 kurulu den210 kopyası) | — | her kurulumda 205 ilişki / 137 işlev; her geri almada 87 / 74 ve şema özeti (md5) önceyle AYNI; kalan A3 nesnesi yok | `dongu15` |
| `test/kosu.sh` (birim + 285 senaryo, KOSU_IS=4) | — | birim testleri geçti (`birim-eksikle-kapandi` dahil); 284 AYNI / **1 FARKLI** (`bos-recete-proses`); senaryo düzeltildikten sonra tek başına **AYNI** | bayat beklenti, aşağıda |

**Kırmızıların nedeni — üçü de ürün hatası değil, güncellenmemiş sınama beklentisi** (A3 kurulu regresyon 12.–14. turlarda koşulmamıştı;
bu, §19'da «koşulmayan» diye yazılıydı). Her biri düzeltilmeden önce kaynağıyla doğrulandı:

- `a1-sinama` Ö-7b: A3-R'nin `urunler.a1_stk2_a3r_recete_koru` tetikleyicisi (M3-uretim.sql, geri al dosyası siler) beklenen listede yoktu → `A3_MEVCUT_TET`'e eklendi.
- `a1-sinama` E-2 / E-2b: `stk2_recete_dogrula`, `stk2_recete_durum`, `stk2_recete_ihtiyac`, `stk2_recete_on_denetim`, `stk2_teslim_tuketim`,
  `stk2_yolda_bayat_coz` — altısı da `src/` ekranlarından çağrılıyor ve M3 bunları `authenticated`'a bilerek açıyor → `A3_KULLANICI`'ya eklendi
  (A3 kullanıcı işlevi 19 → 25). Başka açık iç işlev yok (E-2b: açık 0).
- `a2e-ekran` Y2: yetki düzenleyicisindeki kutular sayılırken A3 kuruluyken çıkan 6 «Üretim (yeni model)» kutusu da sayılıyordu (4 + 6 = 10);
  sınama artık yalnız dört STOK anahtarını sayıyor (`uretim.*` hariç). Üretim kutuları `a3e6` T2'de ayrıca sınanıyor.
- `senaryo-bos-recete-proses`: A3-R2'de (12. tur) «Hammaddesiz proses ekle» seçicisinin değeri ad yerine proses KİMLİĞİ oldu; senaryo
  seçilen değeri adla karşılaştırıyordu. 14. tur commit'inde (1a3d12c) de aynı FARKLI ölçüldü → bu turun değişikliği değil. Senaryo artık
  seçeneğin kimliğiyle seçiyor, kayıtta adı VE `receteEkProsesKimlik[ad] === kimlik`'i doğruluyor; altın dosyası değişmedi.

Tam `kosu.sh` bu dört sınama düzeltmesinden sonra baştan yeniden koşulmadı; düzeltilen sınamalar tek tek yeniden koşuldu (değişiklikler
yalnız sınama dosyalarında, ürün kodunda değil).

**A3 TAMAMLANMADI.** A3-E1..E5 kabul edilmedi; R1–R6 kapanmış sayılmaz; REZ SINIR D1 açık; 228 yalnız belge; S-3 A4 ölçütü; G-1 geçiş
önkoşulu; stoktaki mamulün tamiri desteklenmiyor (açık ret); 226 §10.2'nin öngördüğü uyumluluk görünümü yolu izlenmedi (§20.2).
Canlı, main, `surum.json`, yayın: dokunulmadı.

## 21. A3-E1–E5 YEREL KABULÜ ve kabul kaydı (13 Aralık; belge, kod yok)

Kullanıcı (13 Aralık): "A3-E1–E5'i raporlanan kapsam ve sınırlarla yerelde kabul ediyoruz." Gerekçesi: ana malzeme zinciri ekrandan
çalıştı, bağlı işlemler geri alındı, stok başlangıca döndü (§20.3). **Bu kabul canlıya geçiş onayı DEĞİLDİR.** Canlı SQL, main, sürüm
kapısı, `surum.json` ve yayın için onay yok.

Kabulle birlikte kayda geçen dört nokta (kullanıcı):

### 21.1 R1–R6 — madde madde (227 §3; "topluca açık" bırakılmaz)

| Madde | Durum | Kanıt | Kalan somut eksik |
|---|---|---|---|
| R1 bir defalık doğrulama | **KAPANDI (yerel)** | `stk2_recete_durum` / `stk2_recete_dogrula`, M2280–M2282; tek aday yalnız öneri, çok aday durur, mevcut kimlik ezilmez, aynı sürüm yeniden kayıt açmaz, birim katsayısı değişince sürüm bayatlar (`recete-sinama` D1–D13, 111 ✓ / 0 ✗); ekrandan doğrulama (`a3-kabul-ekran` K1; `a3e2-ekran`) | Yok (R1 için). Canlıdaki eski reçetelerden kaçının doğrulama bekleyeceği bilinmiyor: `227-recete-kimlik-sayim-salt-okur.sql` çalıştırılmadı — bu bir **geçiş** kalemidir, R1 eksiği değil. |
| R2 yeni reçeteler kimlikle | **AÇIK — kalan eksikler sağda** | Kimlikle kaydedenler: ürün kartı yeni satır ve proses grubu seçicisi, Modelhane elle satır, «Hammaddesiz proses ekle»; kayıt sınırında addan kimlik türetme yok (`a3r2-ekran` U1–U9 / M1–M5, `birim-recete-damga`, `a3e2-ekran` K1–K4). Kimliksiz satır `taslak` sayılır ve başlatma M2275 / M2276 ile durur (`recete-sinama` E5c, N1) — eksik yol veriyi bozmaz, üretimi durdurur. | Kod taraması (15. tur sonrası, `src/`): (a) **şablon yolları kimliksiz satır üretir** — reçete şablonları (`receteSablonlari`) proses / birim kimliği hiç tutmaz (`055` `recetedenSablonSatirlari`, `130` şablon düzenleyici); ürün kartı «Şablondan reçete» (`055` `sablonuUruneUygula`), Modelhane şablon seçimi (`390` ~546–552; koleksiyona alınca `100` ~2652 ile ürüne aynen geçer) ve şablondan gelen bekleyen eşleştirme kartları (`055` `receteOrnekSatirlari` / `receteBekleyenRenkSatirlari`) satırı yalnız adla açar. (b) **Hammaddesiz proses kimliği iki yolda düşer:** şablon uygulamada ve «Başka stoktan reçete çek»te `receteEkProsesler` adla eklenir, `receteEkProsesKimlik` taşınmaz (`055` ~756 / ~1117 / ~1466). (c) **Hammadde değişimi** (`055` `stokDegisimSatirlari`) satırın birim adını yeni hammaddeninkiyle değiştirir, eski `birimId` kalabilir; sunucu çelişen birimi M2284 ile reddeder (sessiz bozulma yok), ancak bu yol ekranla sınanmadı. Kopya yolları (renk ekleme, stoktan kopya, çöpten / yedekten geri yükleme) kaynakta ne varsa onu taşır. |
| R3 sunucu hesabı | **KAPANDI (yerel)** | `stk2_recete_ihtiyac` tek çekirdek; Tüm Bedenler / beden, kullanılmaz, ambalaj, birim çevirme, sessiz yuvarlama yok (`recete-sinama` H0–H8); teslim denetimi aynı sabit hesaptan (T2, T9); ekranda 3 × 10 = 30 / 0,4 × 10 = 4 (`a3-kabul-ekran` K2) | Yok |
| R4 başlatma kapısı | **KAPANDI (yerel)** | M2275 hesap hatası, M2276 doğrulanmamış, M2277 hesap değişti; elle adım / ihtiyaç yükü reddi (`recete-sinama` B3); doğrulama öncesi «sorunlu» ve başlat kapalı, sonra «hazir» (`a3-kabul-ekran` K1–K2) | Yok |
| R5 sabitleme | **KAPANDI (model 2, yerel)** | `stk2_uretim_recete` + `_satir` değiştirilemez (G4 M2010); geri almada silinmez, `geri_alindi` + zaman + istek (G1–G5); Teslim Al sabit kopyadan okur, canlı reçete değişse de (T2); U17 / U18 denetimleri; başlatmanın ekrandan geri alınması (`a3-kabul-ekran` K8) | Model 1 teslimi sabit kopyayı OKUMAZ — 227 §5 karar 3 ile bilinçli (iki yol ayrı); R5 eksiği değil. |
| R6 A3-E2 ekranı | **KAPANDI (yerel)** | Elle adım / varyant / miktar yok; yalnız sunucu önizlemesi + depo ayırması; hata varsa başlat kapalı ve «Reçete doğrulamaya git» (`a3e2-ekran` 37 ✓; `a3-kabul-ekran` K1–K2) | Yok |

Sonuç: R1, R3, R4, R5, R6 yerelde kapandı. **R2 açık** — kalan iş: şablonların proses / birim (ve hammaddesiz proses) kimliğini
taşıması ya da şablon / kopya ile açılan satırın kayıttan önce seçiciyle kimliğe bağlanması; stoktan kopyada `receteEkProsesKimlik`'in
taşınması; hammadde değişiminde birim kimliğinin yeni hammaddeye göre seçilmesi + ekran sınaması. Bu iş yapılmadı (bu tur yalnız belge).

### 21.2 «Eksikle kapandı» — GEREKÇELİ TASARIM DEĞİŞİKLİĞİ (TD-A3-1; 226 §10.2'nin yerine)

- **Eski tasarım (226 §10.2):** eski ekranlar uyumluluk görünümü `stk2_uretim_liste_v`'yi okuyacak; o yapılmadan «Eksikle kapat» düğmesi
  konmayacaktı.
- **Yeni tasarım (kullanıcı kabulüyle kayda geçti):** sunucunun sürüm 2 üretimde eski satıra zaten yazdığı durum alanı
  (`uretim.asama` = proses adı / «Tamamlandı» / «Eksikle kapandı»; `stoga_eklendi_mi`) eski ekranların tek kaynağıdır; ortak yardımcı
  `uretimKapaliMi` / `uretimEksikleKapandiMi` (`src/050`). Uyumluluk görünümü yapılmaz.
- **Gerekçe:** durum zaten sunucuda tek yerde yazılıyor (ölçüldü: K4 «KB kesim», K6 «Tamamlandı»); görünüm okuması her eski ekrana ek
  ağ okuması ve sürüm 1 / 2 dalı getirirdi; aynı bilgi iki kaynaktan okunmamış olur.
- **Açık arayüz sınırı (kalır):** sürüm 2'nin ayrıntılı adetleri (planlanan / sağlam / hurda / üretilmeyen) eski listelerde
  GÖSTERİLMEZ; eski listeler yalnız durumu doğru sınıflar. Ayrıntı yeni model ekranlarındadır.
- Tarihçe olarak §20.2'deki kayıt durur: 14. turda düğme uyumdan önce konmuştu (yalnız yerel).

### 21.3 Regresyon kaydının ifadesi

15. tur regresyonu **«ilk tam koşu + düzeltilen sınamaların tekil tekrarları»**dır (§20.5); son baştan alınmış temiz tam koşu olarak
sunulmaz. Kullanıcı: yalnız sınama değişiklikleri için yeniden tam koşu gerekmiyor.

### 21.4 Açık kalanlar (kabulden sonra da)

- Stoktaki mamul tamiri desteklenmiyor (M2221 açık ret).
- REZ SINIR D1 kullanım kısıtı.
- 228 (alış kalanı devri) yalnız belge.
- A4-S3 (S-3'ün tam mali bütünlüğü) — A4 ölçütü.
- Geçiş önkoşulları (G-1 ve 184 / 254 planı); canlı reçete kimlik sayımı.
- R2 (§21.1).
- `olusturan` okuma daraltması — ayrı iş açılmadı; A4'te mali okuma yetkileriyle birlikte değerlendirilecek (kullanıcı).
