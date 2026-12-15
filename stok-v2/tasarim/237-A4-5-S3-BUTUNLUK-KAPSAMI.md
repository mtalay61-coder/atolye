# 237 — A4 dilim 5: S-3 tam bütünlüğü — kapsam ve kabul ölçütleri (KOD YOK)

15 Aralık 2026. Dayanak: 229 §A4-6 (a)–(d), §9 satır 5; 220 "Hangi işlem neyi yazar"; A1-RAPOR §0.1; A4-0-RAPOR §4–5.
Bu belge yalnız kapsam, envanter ve ölçüm planıdır. Kod, SQL ve sınama yazılmadı. Canlı, main, yayın ve ücret taşıma kapsam dışı.
7b (eski okuma yollarının kapanması) için yalnız envanter var (§6); 7b koduna bu dilimle birlikte başlanmaz.
Belge numarası 237 bir seçimdir.

## 0. Kısa sonuç

- **Bugün model 2'de stok ve mali tarafı birlikte yazan hiçbir yol yok.** Model 2 stok yazıcıları mali yazmaz:
  - `stk2_fis_yaz` GİR / ÇIK / TRF;
  - A2 mal kabul ALG;
  - A3 UST / TÜK / İAD / AKT / teslim.
- Model 2 mali yazıcıları (M4-3 hakediş onayı, M4-4 düzeltme) stoksuzdur.
- `stk2_mali_grup_kapi` var ve A1'de sınandı (S-3/0…14), ama onu çağıran **mali yazıcı yok**.
- Birlikte yazması gereken yollar bugün yalnız **model 1**'de (`fis_kes`). D1'de bunlar M2003 / M2080 / M2402 ile kapalıdır.
- 220'ye göre model 2'de birlikte yazması gereken tek tür: **satış sevkiyatı + satış faturası** ("bağlı, ayrı", aynı sunucu işlemi). Stoklu peşin makbuz için §2'deki K-5-1 kararı gerekir.
- Bu türün model 2 yazıcısı yok. `stk2_mali_fis` yalnız `iscilik_hakedis` türünü kabul eder (M4-3 `check (tur = 'iscilik_hakedis')`). Fişte `islem_grubu` ya da `stok_fis_id` sütunu da yok.
- Dilim 5'in işi bu yüzden iki parçadır:
  1. birlikte yazılması gerekeni tek işlemde ve kapıdan geçirerek yazmak;
  2. birlikte yazılmaması gerekenin stok belgesine bağlanamamasını kanıtlamak.

## 1. Birlikte yazan mevcut yollar (model 1, tek tek)

Ortak model 1 düzeni (`stok-v2/fis-defteri.sql`):
- `fis_kes(p)` tek işlemdir: `stk_fis` başlığı + `stk_yaz` + `car_yaz` + `kas_yaz` (+ `bagli` fiş).
- **İşlem grubu:** açık bir grup kimliği yoktur. Grup = o `fis_kes` RPC işlemi + `stk_fis.bagli_fis` iki yönlü bağı. Stok satırı `fisId`, cari satırı `fis_no` ile fişe bağlanır.
- **Tekrar gönderim anahtarı:** `stk_fis.istek` (tekil). Bağlı fiş için `istek || ':bagli'` kullanılır.
  - `pg_advisory_xact_lock(hashtext('fis_kes:'||istek))` alınır.
  - Aynı istekle ikinci gönderim yeni satır yazmaz; `{fisNo, bagliFisNo, zatenVar:true}` döner.
  - İstemci `fisKesGonder` (078:532) belirsiz sonuçta aynı istekle doğrular (`fisSonucunuDogrula`).

| # | Yol (kaynak) | Stok belgesi | Mali belge | İşlem grubu | Tekrar gönderim anahtarı | D1'de durum |
|---|---|---|---|---|---|---|
| Y1 | Cari fişi alış / satış, ürünlü (089 `stokFisiSunucuYuku` :27, çağrı :125) | `stk_fis` aile stok, tür Alış/Satış, önek AF/SF + `stk_hareket` satırları | Aynı fişte `car_hareket` (ana cari, mal satırları, `urun_ad`/`ek.urunId`/`ek.miktar`) | `fis_kes` işlemi; sipariş bağı `alt.siparis_kalemleri` + artış | `uid("fis")` → `stk_fis.istek` | `stk_fis` stok → **M2003**; mal taşıyan cari satırı → **M2080** |
| Y1b | Y1'in peşin kısmı (089, `bagli`) | — | **Bağlı para fişi** Tahsilat/Ödeme (TH/ÖD): makbuz `car_hareket` + `kas_hareket` | `stk_fis.bagli_fis` (iki yönlü) | `istek:bagli` | Ana fiş M2003 ile durduğu için yazılamaz (işlem bütün). Bağlı fiş tek başına para fişidir |
| Y2 | Sipariş teslimi alış / satış (081 `siparisTeslimSunucuYuku` :14, çağrı :65) | `stk_fis` stok, tür sipariş tipi, AF/SF, `siparis_id` + `stk_hareket` | `car_hareket` (sipariş carisi) | `fis_kes` işlemi + `alt` kalemler/artış; `fazlaTeslimOnayi` | `stk_fis.istek` | **M2003** / **M2080** |
| Y3 | Üretim teslimi (079 `uretimTeslimSunucuYuku`, çağrı :541 `fisKesGonder(yuk,{rez})`) | `stk_fis` tür Üretim, önek ÜRT. Stok satırı varsa aile stok (tüketim + mamul) | Aynı fişte **işçilik tahakkuku** `car_hareket` (fason/personel cari); `fis.tutar` = işçilik. `alt.uretim_atamalari` içinde bölüm tahakkuku ve tamir ücreti | `fis_kes` / `fis_kes_rez` işlemi | `stk_fis.istek` | Stoklu: **M2003**. Eski işçilik satırı: **M2402** (M4-mali). Mal taşıyan satır: **M2080** |
| Y3b | Y3'ün stoksuz hâli (yalnız işçilik) | — (aile para, ÜRT) | işçilik `car_hareket` | `fis_kes` işlemi | `stk_fis.istek` | **M2402** |
| Y4 | Ara proses teslimi (080; fiş başına aynı 079 yükü, :587; çok fişte `alt`/`rez` yalnız sonuncuda, :173) | Y3 gibi | Y3 gibi | Her fiş ayrı `fis_kes` işlemi; fişler arasında grup yok | Fiş başına `stk_fis.istek` | Y3 gibi |

Karşılaştırma için birlikte YAZMAYAN model 1 yolları (S-3'e konu değil):

| Yol | Yazdığı | Not |
|---|---|---|
| `stokFisiKes` (100:1850, yük 078:1006): Açılış ACL (100:1882, 076), Numune NUM (100:2557), stok kartı giriş/çıkış | Yalnız stok | Mali yok. D1'de M2003 |
| `paraFisiKes` (100:4147, yük 078:1044; `PARA_FIS_ONEKLERI` 078:1033) | Yalnız para / cari / kasa | Ayrıntısı §2'de. D1'de ürünsüz satır geçer (⚠ A1-RAPOR §0.1 sınırı) |

Model 2'de bugünkü yazıcılar ve anahtarları (stoklu grup oluşturan ama mali yazmayan):

| Yazıcı | Belge | Grup | Tekrar anahtarı |
|---|---|---|---|
| `stk2_fis_yaz` GİR / ÇIK / TRF | `stk2_fis` + satırlar | `stk2_fis.islem_grubu` (isteğe bağlı; boş olmayan, ≤120, `|` yok); yazınca işlem yerel bayrağı `stk2.grup_yazildi` | `stk2_istek` (md5 özetine `islem_grubu` dahil: aynı istek + başka grup → **M2013**) |
| A2 mal kabul ALG | `stk2_fis` ALG | — | `stk2_istek` |
| A3 UST / TÜK / İAD / AKT / teslim | `stk2_fis` | — | `stk2_istek` |
| A4 M4-3 hakediş onayı, M4-4 düzeltme (stoksuz mali) | `stk2_mali_fis` + `car_hareket` + `stk_fis` para | yok (stoksuz) | `stk2_istek`; `olay_anahtari` `hakedis-onay:<id>` / `hakedis-duzeltme:<id>:<kaynak>` |

## 2. Sınıflandırma

**A — Birlikte yazılmalı (aynı sunucu işlemi; biri yazılamazsa ikisi de yazılmaz)**
- **A1: Satış sevkiyatı + satış faturası** (220; model 1 karşılığı Y1-satış ve Y2-satış).
  - Stok: `stk2_fis` satış çıkışı.
  - Mali: satış faturası + cari borç.
  - İkisi aynı `islem_grubu`'nda. Mali yazıcı aynı işlemde `stk2_mali_grup_kapi(grup)` çağırır.
  - Satış faturası onay gerektirmez (220 S1). Bu yüzden ayrı "bekleyen" aşaması yoktur.
- **A2 (karar gerekir, K-5-1): stoklu satışta peşin tahsilat.** Model 1'de bu bağlı para fişidir (Y1b).
  - Önerilen seçim: tahsilat grubun parçası **değildir**, bağımsız mali işlemdir ve sevkiyattan sonra ayrı yazılır. Ayrıca faturaya (stoğa değil) bağlanabilir.
  - Gerekçe: 220 tahsilatı "yalnız mali" sayar. Grup içine alınırsa iki sorun çıkar: stok iptalinde tahsilat da düşer; kasa hareketi stoğa bağlanmış olur.
  - Kullanıcı aksini derse A grubuna girer ve kapıdan geçer.
- **A3 (karar gerekir, K-5-2): model 2'de stoklu alış "tek fiş"** (Y1-alış ve Y2-alış'ın karşılığı).
  - 220 / 229 A4-7'ye göre alış iki adımdır: önce mal kabul ALG (mali yok), sonra fatura kabule sonradan bağlanır (D grubu).
  - Önerilen seçim: model 2'de "stok + alış cari aynı işlemde" yolu **açılmaz**.

**B — Stok belgesine BAĞLANMAMALI (bağımsız mali; kapı istenmez, grup verilirse ret)**
- Tahsilat TH, Ödeme ÖD — sipariş ödemesi dahil (338 → 100:4790; sipariş bağı stok bağı değildir).
- Virman VRM, cari virmanı CVR (337, `ekCariler`), kasa–cari (207 ortak kurucu).
- Mesai MS, Maaş MAŞ, İşçilik İŞ (272 vb.).
- **Hakediş tahakkuku** — model 1'deki Y3/Y4 işçilik satırı, bölüm tahakkuku ve tamir ücreti. Model 2 karşılığı A4 hakediş (stoksuz, M4-3/M4-4). Teslim fişine bağlanmaz (220: teslimde cari yok).
- Gider GD, Gelir GL, çek ÇC/Çİ/ÇT (088), banka Excel (339), muhasebe virmanı (205).
- **Ürünsüz alış / satış** (AF/SF para fişi). Mal satırı taşıyamaz. Taşırsa (b) gereği ret.

**C — Yalnız stok (mali yok)**
- Açılış ACL, Numune NUM, sayım farkı (gerekirse ayrı gelir/gider B'dir), AYR/ÇÖZ/DEV/YOL/UST/AKT/TRF/TÜK/İAD, mal kabul ALG, Teslim Al.

**D — Sonradan bağlanan belge (aynı işlem DEĞİL)**
- Alış faturası → kabul satırları (dilim 8, 229 A4-7).
  - Fatura sonradan, kendi işleminde yazılır. Kabul satırlarına kimlikle bağlanır.
  - **İkinci stok satırı yazmaz.** Kabulde cari yazılmadığı için **tek cari kaydı** faturadadır.
  - Grubun "mali yarısı" sayılmaz. Bu yüzden `stk2_mali_grup_kapi`'dan geçmez; geçseydi kabulün işlemi çoktan bittiği için M2080 alırdı.
  - Bağın geçerliliği kendi kuralıyla denetlenir: Σ faturalanan ≤ kabul, satır kilidi.
- Ayrım kuralı (bu dilimde yazılı): "aynı işlemde stokla yazılan mali" = A grubu, `islem_grubu` + kapı. "Önceki belgeye sonradan bağlanan fatura" = D grubu, `kaynak satır kimliği` bağı, kapı yok, stok/cari ikinci kez yazılmaz.
  - Satış tarafında da sevk sonrası ayrı fatura istenirse (K-5-3) aynı D kuralı uygulanır.

## 3. Kapsam (dilim 5'in yapacakları — kod sonraki adımda, onayla)

1. **Statik tam liste (A4-S3a).**
   - Mali yazan her sunucu işlevi ve istemci yolu listelenir: model 1 (yukarıdaki tablolar) + model 2.
   - Her biri A/B/C/D'den birine konur.
   - A'daki her yazıcı `stk2_mali_grup_kapi`'yı aynı işlemde çağırır. Kapıyı atlayan yol = 0.
   - Tarama bir denetleyiciyle (`*denetim.js` gibi) tekrarlanabilir olur — seçim.
2. **A1 yazıcısı.**
   - Sevkiyat çıkışı ve satış faturası/cari borç tek sunucu işlevinde yazılır.
   - Stok `stk2_fis_yaz` ile (grup verilerek) yazılır, mali kapıdan geçer.
   - Faturanın gruba bağı mali fişte tutulur (220: `islem_grubu` + `mal_fis.stok_fis_id`; `stk2_mali_fis` buna göre genişler ya da ayrı tablo açılır — seçim, tasarımda kesinleşir).
3. **(b) bağ kuralı.**
   - Mal/ürün taşıyan mali satır, aynı grubun geçerli (iptal değil) stok satırına kimlikle bağlı olmalı; değilse ret.
   - Ürünsüz mali satır stok bağı taşıyamaz.
4. **(c) geri alma.**
   - Grubun stok fişi geri alınırsa mali yarı aynı işlemde iptal edilir ya da geri alma reddedilir. Hangisi olacağı K-5-4 kararıdır; öneri: satış faturası kesinse **ret + ayrı düzeltme belgesi** (235 kalıbı, kesin mali belge sessizce değişmez).
5. **(d) ürünsüz belirsizliğinin kapanması.**
   - Bağımsız mali işlemler kapısız sürer.
   - Model 2 mali yazıcılarında "ürünsüz satır" ile "grubun mali yarısı" türle ayrılır: grup alanı yalnız A türünde kabul edilir, B türünde grup verilirse ret.
   - Eski yoldaki ürünsüz `car_hareket` sınırı (A1-RAPOR §0.1) için seçim: model 2 açıkken eski yoldan ürünsüz AF/SF yazımının devam edip etmeyeceği 7b/geçiş kararıdır. Bu dilimde yalnız ölçülür, değiştirilmez.
6. **MB-7 denetimi** (salt okur sorgu):
   - stoklu grupta mali fiş varsa geçerli stok fişi var;
   - mal satırının bağlı stok satırı aynı grupta;
   - iptal stok fişinin mali yarısı iptal.

Kapsam dışı: istemci ekranı (ayrı E adımı), alış faturası eşleme (dilim 8), 7b kodu, canlı, main, yayın, ücret taşıma.

## 4. Kabul ölçütleri

| Kod | Ölçüt | Nasıl ölçülür |
|---|---|---|
| 5-K1 (S3a) | Mali yazan tüm yollar listede ve A/B/C/D'ye ayrılmış; A'da kapıyı çağırmayan yol = 0 | Statik tarama çıktısı + her A yazıcısı için sınama |
| 5-K2 (S3c) | Stok tarafı reddedilirse (yetersiz stok, yetki, dönem kapalı, pasif varyant) mali yazılmaz | Satır sayısı önce/sonra: `stk2_fis`, mali fiş, `car_hareket`, `kas_hareket` değişmez; hata kodu adıyla |
| 5-K3 (S3c) | Mali tarafı reddedilirse (cari yok/pasif, defter ayarı yok, para birimi/kur eksik, mali yetki yok) stok yazılmaz | Aynı sayım; stok bakiyesi değişmez |
| 5-K4 (S-3) | Mali yarı ayrıca gönderilerek koruma aşılamaz | Ret **M2080**, hiçbir satır yazılmaz. Durumlar: (i) ayrı işlemde, aynı grup adıyla; (ii) aynı işlemde ama stok yazılmadan, bayrak elle `set_config('stk2.grup_yazildi',…)` ile sahte; (iii) eski (önceki işlemde yazılmış) stok fişinin grubuyla; (iv) iptal edilmiş stok fişinin grubuyla; (v) başka kullanıcının/firmanın grubuyla; (vi) doğrudan tablo yazması (RLS/yetki reddi); (vii) kapı işlevini `authenticated` ile doğrudan çağırma (yetki yok) |
| 5-K5 | Aynı istekle yeniden gönderim: tek stok fişi, tek mali fiş, tek cari satırı; ikinci yanıt "zaten var" | Yanıt kaybı benzetimi + tekrar; satır sayıları. Aynı istek + başka grup → **M2013** |
| 5-K6 (S3b) | Mal taşıyan mali satır grubun geçerli stok satırına bağlı değilse ret; ürünsüz satır stok bağı taşıyamaz | Bağsız, başka grup, iptal satır, olmayan satır ile ret sınamaları |
| 5-K7 (S3d) | B türleri (tahsilat, ödeme, virman, ürünsüz alış/satış, mesai, maaş, gider/gelir, çek) eskisi gibi yazılır; grup alanı verilirse ret; hakediş tahakkuku stok fişine bağlanamaz | B listesindeki her tür için bir olumlu + bir "grup verildi → ret" sınaması; M4-3/M4-4 regresyonu |
| 5-K8 (D) | Sonradan bağlanan fatura ikinci stok satırı ya da ikinci cari kaydı üretmez; kapı ve grup istemez | Bu dilimde yalnız kural yazılır ve olumsuz sınama planlanır; tam ölçüm dilim 8 |
| 5-K9 (S3c) | Grubun stok fişi geri alındığında mali yarı K-5-4 kararına göre ya birlikte iptal ya da adıyla ret; yarım durum oluşmaz | Geri alma + eşzamanlı ikinci geri alma + yanıt kaybı |
| 5-K10 (MB-7) | MB-7 denetim sorgusu temiz veride 0, bozulmuş yerel veride her bozma türünü adıyla bulur | Yerel PG'de bozma sınaması |
| 5-K11 | Eşzamanlılık: aynı grup/istekle iki paralel gönderim tek sonuç verir; kilit sırası 208 düzenine uyar | İki bağlantılı sınama |
| 5-K12 | Regresyon: A1 (S-3/0…14), A2, A3, a4o, a4d sınamaları değişmeden geçer | İlgili sınama takımları; ölçülmeyen "ölçülmedi" yazılır |

## 5. Ölçüm planı (5-K2…5-K4 ayrıntısı)

- **Ortam.** Yerel PG 16, şablon `den210_208` (D1 kurulu, canlıya hizalı) ve `den210`.
  - Sayım tabloları: `stk2_fis`, `stk2_fis_satir`, mali fiş/satır, `car_hareket`, `kas_hareket`, `stk_fis`, `stk2_istek`.
  - Her sınama önce/sonra sayar. Fark 0 değilse ✗.
- **Stok reddi → mali yok.** Çıkış miktarı > bakiye ile M20xx alınır. Aynı işlevin mali yarısı hiç çalışmamış olmalı (sayım + `stk2_istek` sonucu ret).
- **Mali reddi → stok yok.** Pasif cari ya da eksik kur ile ret. `stk2_fis` sayısı ve bakiye değişmez. Bu, kapının değil işlemin bütünlüğünün ölçümüdür.
- **Mali yarıyı ayrı gönderme.** 5-K4 (i)–(vii). Her biri ayrı bağlantıda. (ii) için bayrağın işlem yerel olduğu ve `stk2_fis` satırı + `olusturma = now()` şartı ayrıca doğrulanır.
- **Yanıt kaybı.** İşlem tamamlanır, yanıt atılır, aynı istekle tekrar gönderilir. Tek satır + "zaten var".
- **Bağımsız ödemeler.** B listesindeki her tür önce eski yolla (model 1 `fis_kes` para) sonra model 2 yazıcısıyla (varsa) yazılır. Hiçbirinin `islem_grubu` taşımadığı ve kapıyı çağırmadığı ölçülür.
- **Eski yol.** D1'de Y1–Y4 yüklerinin M2003/M2080/M2402 ile durduğu yeniden ölçülür (A1 ve dilim 1 sınamalarının ilgili alt kümesi). Ürünsüz AF/SF'nin geçtiği "⚠ sınır" olarak kaydedilir; temiz sayılmaz.

## 6. 7b — eski okuma yollarına etkisi (YALNIZ ENVANTER; kod yok)

Dilim 5 yeni mali satırlar ekleyecek. Eski istemcinin bunları nereden okuyacağı ve tutarları nerede gördüğü:

| Okuma yolu | Kaynak | Ne okur | Not |
|---|---|---|---|
| Toplu açılış okuması | 045 `supabaseTumSatirlar` (tüm tablolar, 1000'lik parçalar) | Eski adlar. Geçişte görünüme bağlananlar: `cari_hareketleri` → `car_eski_hareketler_g` (cari-v2.sql:57), `stok_hareketleri`/`varyantlar` → `stk_eski_*_g` (stok-v2.sql:207–223), `muhasebe` → `kas_muhasebe_g` (kasa-v2.sql:73), `siparisler` → `siparisler_okuma` | Hepsi `security_invoker`. Altta `car_hareket` için `car_okuma … using (true)` (cari-v2.sql:145) → tutar, `aciklama` ("N adet × U ₺"), `ek` herkese açık |
| Fiş defteri | 078 → `fis_listesi` görünümü (fis-defteri.sql:1580) | `stk_fis` tutar/kdv/kur/kalemler + stok hareketleri (jsonb) | Kalemlerde fiyat var |
| Değişiklik dinleme | 047 tablo→durum eşlemesi (`stk_fis`, `stk_hareket`, `car_hareket`, `kas_hareket`, …) | Satır değişimleri | Yeni mali satırlar da yayılır |
| Çöp / arşiv | 077 (tablo adları :277–282), `silinen_arsiv`, `cop`, `lst_kayit` | Silinen satırın tam gövdesi | Tutar arşivde kalır |
| Üretim silme | 076-uretim-sil `car_eski_hareketler_g`, `stk_eski_hareketler_g` | Bağlı hareketler | — |
| Cari kartı / kasa / raporlar | 265, 205, 207, 260, raporlar (istemci içi hesap) | Toplu okunan dizilerden | Bakiye istemcide hesaplanır; `resmiTutar` metin bulgusu (229 §9 7b) |
| Gün sonu | `supabase-gun-sonu-fonksiyonu.ts` (`gun-sonu-sablon.ts`: `muhasebe`, `tanimlar`, `gun_sonu_gonderim`) + 264 rapor çekirdeği | Hizmet anahtarıyla okur | RLS'den etkilenmez; 7b'de ayrıca ele alınmalı |
| Yerel yedek | IndexedDB kopyası | Okunan her şey | Cihazda kalır |
| Gece denetimi / salt okur kontrol | `fis-gece-denetimi.sql`, `canli-salt-okur-kontrol.sql` | `car_hareket`, `stk_hareket` | Sunucu tarafı |

7b için dilim 5'ten çıkan iki not:
- (1) Yeni satış faturası satırlarının eski görünümlerde **görünüp görünmeyeceği** bir karardır (K-5-5). Görünürse `using (true)` ile tutar açılır. Görünmezse eski cari kartı bakiyesi eksik çıkar.
- (2) Bu, 7b'nin tasarımında çözülür; dilim 5 kodunda görünüm ya da RLS değişmez.

## 7. Açık kararlar (kullanıcıya)

| Kod | Soru | Öneri (seçim) |
|---|---|---|
| K-5-1 | Stoklu satışta peşin tahsilat grubun parçası mı? | Hayır: bağımsız tahsilat, faturaya bağlanabilir |
| K-5-2 | Model 2'de "stok + alış cari aynı işlemde" yolu açılsın mı? | Hayır: kabul + sonradan fatura (dilim 8) |
| K-5-3 | Satış faturası sevkten sonra ayrı da kesilebilsin mi? | Önce yalnız aynı işlem; ayrı fatura istenirse D kuralıyla |
| K-5-4 | Kesin satış faturalı sevkiyatın geri alınması | Ret + ayrı düzeltme belgesi (235 kalıbı) |
| K-5-5 | Model 2 satış faturası satırları eski cari görünümünde görünsün mü? | 7b tasarımına bırak; dilim 5'te değişiklik yok |

## 8. Bu belgenin durumu

- Kod yok. Sınama yok. Ölçülen yeni bir şey yok.
- Envanter `claude/model2-yerel` 17451329 kaynaklarından okundu.
- §1'deki D1 durumları önceki A1 / dilim 1 sınamalarına dayanır; bu turda yeniden koşulmadı.
