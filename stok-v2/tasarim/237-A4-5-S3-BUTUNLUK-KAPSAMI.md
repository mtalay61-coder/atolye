# 237 — A4 dilim 5: S-3 tam bütünlüğü — kapsam ve kabul ölçütleri (KOD YOK) — 2. sürüm

- **1. sürüm:** 15 Aralık 2026.
- **2. sürüm:** aynı gün, kullanıcının K-5-1…K-5-5 kararlarıyla düzeltildi.
- **Dayanaklar:**
  - 229 §A4-6 (a)–(d) ve §9 satır 5;
  - 220 §3.7 (irsaliye, fatura, tahakkuk);
  - 220 S2: "irsaliyeli sevk yapılabilir, fatura sonra düzenlenebilir; birden fazla irsaliye tek faturada birleştirilebilir";
  - 220 S3, 220 F1;
  - A1-RAPOR §0.1, A4-0-RAPOR §4–5;
  - 221 A5.
- **Ne olduğu:** yalnız kapsam, envanter ve ölçüm planı. Kod, SQL ve sınama yazılmadı. Yeni özellik yok; önceki irsaliye–fatura ayrımı korunuyor.
- **Kapsam dışı:** canlı, main, yayın, ücret taşıma.
- 7b (eski okuma yollarının kapanması) için yalnız envanter var (§6); 7b koduna bu dilimle birlikte başlanmaz.

## 2. sürümde ne düzeltildi

1. sürümün §2 sınıflaması yanlıştı ve 220 S2 kararıyla çelişiyordu:
- "Satış sevkiyatı + satış faturası" her zaman birlikte yazılacak bir tür (A1) olarak konmuştu.
- Bağımsız mali belgeye "grup verilirse ret" denmişti.

Bu sürümde:
- **Birlikte yazım bir tür özelliği değil, kullanıcının seçimidir.** Sevkiyat tek başına kesinleşebilir. Fatura sevkle aynı işlemde ya da sonradan kesilebilir.
- **S-3 her mali belgeye "aynı işlemde stok fişi" zorunluluğu getirmez.** Kural iki ayrı biçimde uygulanır:
  - **Birlikte yazılan işlem:** atomiklik + grup kapısı (`stk2_mali_grup_kapi`). Kapı yalnız aynı işlemde yazılan stok satırına bağlanan mali satır için aranır.
  - **Sonradan fatura:** kaynak stok satırı bağı + miktar tekilliği (Σ faturalanan ≤ satır miktarı). Kapı aranmaz; stok ve cari ikinci kez yazılmaz.
- Peşin tahsilat ayrı belgedir. Kullanıcı aynı işlemde seçerse atomik yazılabilir, ama sevkiyatın zorunlu parçası değildir.
- 5., 8. dilim ve A5 arasındaki görev sınırı §2a'da yazıldı.

## 0. Kısa sonuç

- **Model 2'de bugün stok ve mali tarafı birlikte yazan hiçbir yol yok.**
  - Stok yazıcıları mali yazmaz: `stk2_fis_yaz` GİR/ÇIK/TRF, A2 ALG, A3 UST/TÜK/İAD/AKT/teslim.
  - Mali yazıcılar (M4-3 hakediş onayı, M4-4 düzeltme) stoksuzdur.
  - `stk2_mali_grup_kapi` var ve sınandı (S-3/0…14), ama onu çağıran **mali yazıcı yok**.
  - `stk2_mali_fis` yalnız `iscilik_hakedis` türünü kabul eder (M4-3 `check`). Fişte `islem_grubu` ya da satır düzeyinde stok satırı bağı da yok.
- Birlikte yazan yollar bugün yalnız **model 1**'de (`fis_kes`, §1). D1'de bunlar M2003 / M2080 / M2402 ile kapalıdır.
- **Dilim 5 yeni bir sevkiyat ya da fatura yazıcısı yazmaz.** Şunları yapar:
  1. birlikte yazımın **sözleşmesini** tanımlar: tek işlem, grup, kapı, istek anahtarı;
  2. kapıyı yalnız gereken yerde zorunlu kılar;
  3. sonradan bağlanan faturanın kapıya **takılmamasını**, bağımsız mali belgelerin stoğa **bağlanamamasını** ölçülebilir kılar;
  4. mevcut yazıcıların tam listesini çıkarır (A4-S3a).
- Fatura yazıcısının kendisi (alış ve satış; sonradan ya da birlikte) **dilim 8**'dedir. Sevkiyat stok belgesi (irsaliye, koli, satış birimi, çeki) **A5**'tedir (§2a).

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

## 2. Sınıflandırma (2. sürüm)

İki kavram ayrı tutulur:
- **İşlem grubu** (`islem_grubu`): kullanıcının tek seferde onayladığı ve tek sunucu işleminde yazılan belgeler. Gruptaki belgeler birlikte yazılır ya da hiçbiri yazılmaz.
- **Belge bağı** (satır kimliği): bir mali satırın hangi stok satırını faturaladığı. Aynı grupta da, sonraki bir işlemde de kurulabilir.

**A — Birlikte yazılan işlem (kullanıcı seçerse; zorunlu değil)**
- **A1: Sevk + fatura birlikte seçildi.**
  - Satış çıkışı (irsaliye), satış faturası ve cari borç aynı işlemde, tek `islem_grubu` ile yazılır.
  - Fatura satırı aynı grubun sevk satırına kimlikle bağlanır. Bu bağ için mali yazıcı aynı işlemde `stk2_mali_grup_kapi(grup)` çağırır.
  - Biri yazılamazsa hiçbiri yazılmaz.
  - Fatura satırı sevk satırının miktarını tüketir (Σ faturalanan ≤ sevk). Sonra aynı miktar başka faturaya bağlanamaz.
- **A2: A1'e ek olarak peşin tahsilat seçildi (K-5-1).**
  - Tahsilat **ayrı belgedir** (makbuz: kasa + cari). Kullanıcı aynı işlemde seçtiyse aynı gruba girer ve atomik yazılır.
  - **Stok satırına bağlanmaz.** Bağı en çok faturaya (mali belgeye) olur. Bu yüzden kapı tahsilat için aranmaz.
  - Seçilmediyse sevk ya da fatura tahsilatsız kesinleşir.
- Satış faturası S1'e göre onay gerektirmez. Bu yüzden A1'de "bekleyen fatura" aşaması yoktur; grup tek seferde kesinleşir.

**B — Bağımsız mali belge (stok satırına bağlanamaz; aynı işlemde stok fişi aranmaz)**
- Tahsilat TH, Ödeme ÖD — sipariş ödemesi dahil (338 → 100:4790; sipariş bağı stok bağı değildir).
- Virman VRM, cari virmanı CVR (337), kasa–cari (207).
- Mesai MS, Maaş MAŞ, İşçilik İŞ.
- **Hakediş tahakkuku** (model 1 Y3/Y4 işçilik satırı, bölüm tahakkuku, tamir ücreti). Model 2 karşılığı A4 hakediş (M4-3/M4-4, stoksuz). Teslim fişine bağlanmaz (220 F1).
- Gider GD, Gelir GL, çek ÇC/Çİ/ÇT (088), banka Excel (339), muhasebe virmanı (205).
- **Ürünsüz alış / satış.**

B için kurallar:
- B belgesindeki bir satır **stok satırı bağı taşıyamaz**; taşırsa ret.
- B belgesi bir gruba yalnız A2 gibi kullanıcının seçtiği birleşik işlemde girebilir. Gruba girmesi onu stoğa bağlamaz.
- Gruba girmesi kapı şartı da doğurmaz: kapı yalnız stok satırına bağlanan mali satırda aranır.

**C — Yalnız stok (mali yok)**
- Mal kabul ALG (**K-5-2:** mal kabulü tek başına stok yazar; kabulde cari / mali yok).
- **Faturasız irsaliyeli sevk** (220 S2; satırlar "faturalanmayı bekliyor").
- Açılış ACL, Numune NUM, sayım (gerekirse ayrı gelir / gider B'dir).
- AYR/ÇÖZ/DEV/YOL/UST/AKT/TRF/TÜK/İAD, Teslim Al.

**D — Sonradan bağlanan fatura (aynı işlem değil)**
- **D1: Satış faturası → önceden kesinleşmiş irsaliye satırları (K-5-3, 220 S2).**
  - Kısmi faturalama desteklenir: bir irsaliye satırı birden çok fatura satırına bölünebilir.
  - Birden çok irsaliye tek faturada birleşebilir.
  - Σ faturalanan ≤ irsaliye satırı miktarı; satır kilitlenir.
  - **Yeniden stok çıkışı yok.** Cari borç faturada tek kez yazılır.
- **D2: Alış faturası → mal kabul satırları (K-5-2, 229 A4-7).**
  - Fatura ayrı mali belgedir; kabul satırlarına kimlikle bağlanır.
  - İkinci stok girişi yok. Σ faturalanan (kesin + bekleyen) ≤ kabul miktarı.
  - Kabulde cari olmadığından tek cari kaydı faturadadır.
- D için kurallar:
  - Kapı (`stk2_mali_grup_kapi`) **aranmaz**. Kaynak stok fişi önceki bir işlemde yazıldığı için kapı M2080 verirdi; bu durum D'yi engellememelidir.
  - Bağın geçerliliğini D'nin kendi denetimi sağlar: kaynak satır var, iptal değil, aynı cari / yön, miktar tekilliği.

**Ayrım kuralı (bu dilimin sabitlediği):**

| | A (birlikte) | D (sonradan) | B (bağımsız) |
|---|---|---|---|
| Stok satırı bağı | Aynı gruptaki satıra | Önceki işlemdeki satıra | YOK (verilirse ret) |
| Grup kapısı | Zorunlu (bağlı satır için) | Aranmaz | Aranmaz |
| Atomiklik | Grubun tamamı | Faturanın kendi işlemi | Belgenin kendi işlemi |
| Miktar tekilliği | Σ faturalanan ≤ satır | Σ faturalanan ≤ satır | — |
| Yeni stok hareketi | Sevk çıkışı (bir kez) | **Yok** | Yok |
| Cari kaydı | Faturada bir kez (+ seçildiyse makbuz) | Faturada bir kez | Belgede bir kez |

Miktar tekilliği A ve D için aynı kuraldır. Sevkle birlikte faturalanan miktar, sonra D ile ikinci kez faturalanamaz.

## 2a. Görev sınırı: dilim 5 · dilim 8 · A5

| Konu | Dilim 5 (S-3 bütünlüğü) | Dilim 8 (fatura eşleştirme) | A5 (satış birimi, koli, ambalaj, çeki) |
|---|---|---|---|
| Sevkiyat stok belgesi (irsaliye: satış çıkışı, irsaliye başlık bilgisi, koli dağılımı, satış birimi, çeki, AMB/AMİ) | — | — | **Sahibi** |
| Satış / alış faturası yazıcısı (mali fiş + satırlar + cari; KDV, kur, defter) | — | **Sahibi** (birlikte ve sonradan iki giriş) | — |
| Fatura satırı ↔ stok satırı bağı, Σ faturalanan ≤ satır, satır kilidi, "faturalanmayı bekliyor / kısmi / tamamlandı" | Kuralı tanımlar (§2), ölçütü yazar | **Uygular** (MB-8 satışa da genişler) | Okur (sevk ekranında durum) |
| Birlikte yazım sözleşmesi: tek işlem, `islem_grubu`, kapının nerede zorunlu olduğu, istek anahtarı, yarım yazım yok | **Sahibi** (tanım + ölçüt + kapı davranışı) | Kullanır (fatura yazıcısı A1'de kapıyı çağırır) | Kullanır (sevk yazıcısı grup alır) |
| Bağımsız mali belgenin stoğa bağlanamaması, ürünsüz satır ayrımı | **Sahibi** | — | — |
| Mevcut mali yazıcıların tam listesi ve sınıfı (A4-S3a) | **Sahibi** | Listeye girer | Listeye girer (mali yazmıyorsa C) |
| Kesin faturalı sevkiyatın geri alınmaması, iade / düzeltme bağlı belgeleri (K-5-4) | Kuralı ve ölçütü yazar | Mali düzeltme / iade faturası | Fiziksel iade stok belgesi (satış iadesi girişi) |
| Peşin tahsilat (K-5-1) | Gruba isteğe bağlı girişi ve stoğa bağlanmamayı ölçer | Faturaya bağını kurar | — |

Sıra ve bağımlılık (seçim):
- Dilim 5 yalnız sözleşmeyi ve olumsuz durumları ölçer. Bunu bugünkü yazıcılarla ve **sınama koşumu** ile yapar: `stk2_fis_yaz` ÇIK + grup, yanında yalnız sınama için yazılmış en küçük bir mali satır yazıcısı. Bu koşum ürüne girmez.
- A1'in gerçek uçtan uca ölçümü dilim 8 (fatura yazıcısı) ile A5 (sevk belgesi) gelince tekrarlanır.
- Böylece dilim 5 ne sevkiyat ne fatura ekranı/yazıcısı üretir. A5 ile görev çakışması oluşmaz.

## 3. Kapsam (dilim 5'in yapacakları — kod sonraki adımda, onayla)

1. **Statik tam liste (A4-S3a).**
   - Mali yazan her sunucu işlevi ve istemci yolu (model 1 §1 + model 2) A/B/C/D'den birine konur.
   - A'da stok satırına bağlanan mali satırı yazıp kapıyı aynı işlemde çağırmayan yol = 0.
   - B'de stok satırı bağı kabul eden yol = 0.
   - Tarama bir denetleyiciyle tekrarlanabilir olur (seçim).
2. **Kapının kapsamı (2. sürüm).**
   - Kapı yalnız "aynı işlemde yazılan stok satırına bağlanan mali satır" için zorunludur.
   - Kapı yazıcının içinde koşula bağlanır: bağlı satır varsa çağrılır.
   - Bağsız mali belge ve D türü fatura kapıya gitmez.
   - Mevcut `stk2_mali_grup_kapi` tanımı değişmez (A1'de sınandı). Değişen, onu kimin ne zaman çağırdığıdır.
3. **(b) bağ kuralı.**
   - Stok satırı bağı taşıyan mali satır için ya A (aynı grupta geçerli satır + kapı) ya da D (önceki işlemde geçerli satır + miktar tekilliği) şartı aranır.
   - B türü satır bağ taşıyamaz.
   - Mal taşıyan (ürün / miktar) mali satır bağsızsa ret.
4. **(c) atomiklik ve geri alma.**
   - A grubunda bir parça reddedilirse grubun hiçbir parçası yazılmaz.
   - **K-5-4:** kesin faturaya bağlı sevk satırı **sıradan geri almayla iptal edilmez** (adıyla ret). Fiziksel iade ayrı bir stok belgesi (iade girişi, kaynak sevk satırına bağlı); mali düzeltme ayrı bir mali belge (iade faturası / düzeltme, kaynak faturaya bağlı).
   - Faturalanmamış sevk satırı sıradan geri alınabilir.
   - Kısmen faturalanmışsa faturalanmamış kısım için ne olacağı dilim 8 tasarımında kesinleşir. Öneri (seçim): satır tek parça olduğundan geri alma reddedilir, iade yolu kullanılır.
5. **(d) ürünsüz belirsizliğinin kapanması.**
   - Model 2'de "bağsız ürünsüz mali satır" (B) ile "stok satırına bağlı mali satır" (A/D) bağ alanıyla ayrılır.
   - Eski yoldaki ürünsüz `car_hareket` sınırı (A1-RAPOR §0.1) bu dilimde yalnız ölçülür; eski yol değiştirilmez.
6. **MB-7 denetimi** (salt okur sorgu; dilim 8'in MB-8'iyle birlikte koşar):
   - A grubunda bağlı mali satır varsa aynı grupta geçerli stok satırı var;
   - D bağında kaynak satır var ve iptal değil;
   - B satırında bağ yok;
   - iptal stok satırına bağlı kesin fatura yok.

Kapsam dışı:
- sevkiyat belgesi (A5);
- fatura yazıcısı ve eşleştirme ekranı (dilim 8);
- istemci ekranları;
- 7b kodu;
- canlı, main, yayın, ücret taşıma.

## 4. Kabul ölçütleri

| Kod | Ölçüt | Nasıl ölçülür |
|---|---|---|
| 5-K1 (S3a) | Mali yazan tüm yollar listede ve A/B/C/D'ye ayrılmış. A'da kapıyı atlayan bağlı satır yazıcısı = 0; B'de bağ kabul eden yazıcı = 0 | Statik tarama çıktısı + her yazıcı için sınama |
| 5-K2 (S3c) | A grubunda stok tarafı reddedilirse (yetersiz stok, yetki, dönem kapalı, pasif varyant) grubun hiçbir parçası yazılmaz | Satır sayısı önce/sonra (`stk2_fis`, mali fiş, `car_hareket`, `kas_hareket`, `stk_fis`); hata kodu adıyla |
| 5-K3 (S3c) | A grubunda mali taraf reddedilirse (cari yok/pasif, defter ayarı yok, kur eksik, mali yetki yok) stok yazılmaz; seçilmiş tahsilat da yazılmaz | Aynı sayım; bakiye değişmez |
| 5-K4 (S-3) | A biçimindeki bağlı mali satır ayrıca gönderilerek kapı aşılamaz | M2080 / yetki reddi; hiçbir satır yazılmaz. Durumlar: (i) ayrı işlemde aynı grup adı; (ii) sahte `stk2.grup_yazildi` bayrağı; (iii) eski fişin grubu; (iv) iptal fişin grubu; (v) başka kullanıcının / firmanın grubu; (vi) doğrudan tablo yazması; (vii) kapıyı `authenticated` ile çağırma |
| 5-K5 | Aynı istekle yeniden gönderim: tek stok fişi, tek mali fiş, tek cari satırı (+ seçildiyse tek makbuz) | Yanıt kaybı + tekrar; sayımlar. Aynı istek + başka grup → **M2013** |
| 5-K6 (S3b) | Bağ taşıyan mali satır ya A ya D şartını sağlar; mal taşıyan bağsız satır ret; B türü satır bağ taşıyamaz | Bağsız, başka grup, iptal satır, olmayan satır, B'ye bağ ekleme |
| 5-K7 (S3d) | B türleri kapısız, stok fişi aranmadan yazılır; peşin tahsilat seçilmezse sevk / fatura tahsilatsız kesinleşir, seçilirse aynı grupta atomik yazılır ama stok bağı taşımaz | B listesindeki her tür için olumlu + "stok bağı eklendi → ret"; M4-3 / M4-4 regresyonu |
| 5-K8 (D, sınır) | Sonradan bağlanan fatura kapıya takılmaz; yeni stok hareketi ve ikinci cari kaydı üretmez; Σ faturalanan ≤ satır (A ile D toplamı dahil) | Sınama koşumuyla: sevk (A'sız) → sonraki işlemde bağ → kapı çağrılmadı, `stk2_fis` sayısı değişmedi. Aynı miktara ikinci bağ → ret. A'da faturalanan miktara D ile ikinci bağ → ret. Kısmi + çok irsaliyeli bağ → kabul. Tam ölçüm dilim 8'de gerçek yazıcıyla |
| 5-K9 (K-5-4) | Kesin faturaya bağlı sevk satırı sıradan geri almayla iptal edilmez (adıyla ret, yarım durum yok); faturalanmamış sevk geri alınabilir; iade ve mali düzeltme ayrı bağlı belgelerle | Geri alma + eşzamanlı ikinci geri alma + yanıt kaybı |
| 5-K10 (MB-7) | MB-7 sorgusu temiz veride 0; bozulmuş yerel veride her bozma türünü adıyla bulur | Yerel PG bozma sınaması |
| 5-K11 | Eşzamanlılık: aynı grup / istekle iki paralel gönderim tek sonuç; aynı satıra iki paralel fatura bağı tek kabul; kilit sırası 208'e uyar | İki bağlantılı sınama |
| 5-K12 (K-5-5) | Yeni mali kayıtlar (A ve D faturası, makbuz) yetkili kullanıcının cari kartında, ekstresinde ve bakiyesinde **bir kez** görünür. Cari hesabın dışında kalan yeni borç kabul edilmez | Sınama koşumunda ve dilim 8 yazıcısında cari kartı / ekstre / bakiye sayımı (bugün ölçülmedi). Teknik okuma yolu 7b'de değişirse yeniden ölçülür; bu tamamlanmadan dilim 8 yerel kabule sunulmaz |
| 5-K13 | Regresyon: A1 (S-3/0…14), A2, A3, a4o, a4d değişmeden geçer | İlgili takımlar; ölçülmeyen "ölçülmedi" |

## 5. Ölçüm planı (ayrıntı)

- **Ortam.** Yerel PG 16, şablon `den210_208` (D1 kurulu, canlıya hizalı) ve `den210`.
  - Her sınama önce/sonra sayar: `stk2_fis`, `stk2_fis_satir`, mali fiş/satır, `car_hareket`, `kas_hareket`, `stk_fis`, `stk2_istek`. Fark 0 değilse ✗.
  - A ve D için gerçek yazıcı dilim 8 / A5'te gelir. Bu dilimdeki ölçüm §2a'daki **sınama koşumuyla** yapılır ve böyle etiketlenir. Koşum sonucu "dilim 8 yazıcısıyla ölçüldü" diye yazılmaz.
- **Stok reddi → hiçbir parça yok.** Çıkış miktarı > bakiye ile M20xx alınır. Mali satır ve seçili makbuz yazılmamış olmalı.
- **Mali reddi → stok yok.** Pasif cari ya da eksik kur ile ret. `stk2_fis` sayısı ve bakiye değişmez.
- **Mali yarıyı ayrı gönderme.** 5-K4 (i)–(vii), her biri ayrı bağlantıda.
- **Sonradan fatura kapıya takılmaz.** Sevk işlemi biter. Sonraki işlemde bağ kurulur: kapı çağrılmaz, M2080 alınmaz, yeni stok satırı yok. Ardından aynı miktara ikinci bağ denenir: ret.
- **Yanıt kaybı.** İşlem tamamlanır, yanıt atılır, aynı istekle tekrar gönderilir: tek satır + "zaten var".
- **Bağımsız ödemeler.** B listesindeki her tür önce model 1 `fis_kes` para yoluyla, sonra (varsa) model 2 yazıcısıyla yazılır. Stok bağı eklenmiş biçimi reddedilir.
- **Eski yol.** D1'de Y1–Y4 yüklerinin M2003/M2080/M2402 ile durduğu yeniden ölçülür. Ürünsüz AF/SF'nin geçmesi "⚠ sınır" olarak kaydedilir; temiz sayılmaz.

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
7b için dilim 5'ten çıkan not (K-5-5 kararıyla):
- Yeni mali kayıtlar (A/D faturası, makbuz) yetkili kullanıcının cari kartı, ekstresi ve bakiyesine **bir kez** yansımalıdır. Yeni borcun cari hesabın dışında kalması kabul edilmez.
- Bugünkü durum: M4-3 hakediş onayı `car_hareket` yazıyor. Bu satırın eski cari görünümünde (`car_eski_hareketler_g`) tek kez görünmesi görünüm tanımından çıkarımdır; **ölçülmedi**. `using (true)` nedeniyle tutar herkese açık.
- Bu çelişkinin çözümü 7b'dedir: yetkiye göre okuma, ama bakiyeden düşmeden. 7b tasarımının ölçütü şudur: yetkili kullanıcıda bir kez görünür, yetkisiz kullanıcıda tutar görünmez, bakiye eksik ya da çift olmaz.
- Dilim 5 kodunda görünüm ya da RLS değişmez.

## 7. Kullanıcı kararları (15 Aralık, 2. sürüm) ve kalan açıklar

| Kod | Karar | Belgedeki karşılığı |
|---|---|---|
| K-5-1 | Peşin tahsilat ayrı belge. Aynı işlemde seçilirse bağlı belgeler atomik yazılabilir; sevkiyatın zorunlu parçası değil | §2 A2, B; 5-K3, 5-K7 |
| K-5-2 | Mal kabulü tek başına stok yazar; alış faturası ayrı mali belge olarak kabul satırlarına bağlanır | §2 C, D2; dilim 8 |
| K-5-3 | İrsaliyeli sevk → sonradan fatura desteklenir. Kısmi faturalama ve çok irsaliyenin tek faturaya bağlanması korunur. Aynı miktar iki kez faturalanamaz. Birlikte seçilirse tek işlem grubu; sonradan faturada yeniden stok çıkışı yok | §2 A1, C, D1, ayrım tablosu; 5-K8 |
| K-5-4 | Kesin faturaya bağlı sevkiyat sıradan geri almayla iptal edilmez; fiziksel iade ve mali düzeltme ayrı, bağlı belgelerle | §3.4; 5-K9 |
| K-5-5 | Yeni mali kayıtlar yetkili kullanıcının cari kartı, ekstre ve bakiyesine bir kez yansır; teknik okuma yolu 7b'de; cari dışı borç kabul edilmez | §6 notu; 5-K12 |

Kalan açıklar (yeni kapsam değil; ilgili dilimin tasarımında kesinleşir):
- Kısmen faturalanmış sevk satırının faturalanmamış kısmının geri alınması: öneri ret + iade yolu (seçim; dilim 8).
- Alış tarafında onay bekleyen (S1) faturaya bağlı kabul satırının geri alınması: öneri, Σ faturalanan kesin + bekleyen sayıldığı için sıradan geri alma ret (seçim; dilim 8).

## 8. Bu belgenin durumu

- Kod yok. Sınama yok. Ölçülen yeni bir şey yok.
- Envanter `claude/model2-yerel` 17451329 kaynaklarından okundu.
- §1'deki D1 durumları önceki A1 / dilim 1 sınamalarına dayanır; bu turda yeniden koşulmadı.
- 2. sürüm 220 S2 / §3.7 ve 221 A5 satırıyla karşılaştırılarak yazıldı.

### 8a. Uygulama (15 Aralık, 3. tur) — yalnız yerel sunucu altyapısı

- Dal `claude/model2-yerel`: `stok-v2/model2/M4-5-s3-butunluk.sql` (+ geri al), `test/model2/a4s3-sinama.js`, rapor `stok-v2/model2/A4-5-RAPOR.md`.
- **Altyapı sınaması**: den210_208 ve den210'da 99 ✓ / 0 ✗; M4-5 kuruluyken A3 260/0, a4d 95/0. Sınama yazıcıları yalnız test dosyasında,
  uygulama rollerine kapalı. Gerçek satış / fatura bütünlüğü A5 ve dilim 8'de ayrıca ölçülecek.
- §4 karşılaştırması raporun §4'ünde: 5-K4, 5-K7, 5-K10, 5-K11 ölçüldü; 5-K1/K2/K3/K6/K13 kısmen; 5-K5/K8 sınama yazıcısıyla; 5-K9 eşzamanlı iki geri
  alma hariç; 5-K12 yalnız hakediş için (fatura / makbuz ölçülmedi, dilim 8 şartı).
- 15 Aralık kararları (kısmen faturalanmış sevk; onay bekleyen fatura) için altyapı var, akış ve ekran dilim 8'de tasarlanacak (rapor §6).

### 8b. Kabul öncesi hedefli tamamlama ve YEREL KABUL (15 Aralık, 4. tur)

- Kullanıcı teknik seçimleri onayladı: geri alma koruması stok satırında merkezi; birlikte bağ işlemi yürüten yetkili kullanıcıya ait
  (başka yetkilinin mevcut irsaliyeyi sonradan faturalaması serbest — 5-D-1'de ölçülü); M2513; satış iadesi bu dilimde yeterli,
  **alış iadesi sonraki kapsam** (dilim 8 / A5).
- Hedefli eksikler (rapor §9): eşzamanlı iki geri alma (5-C-1…6, 40P01 = 0 / 12); yetersiz stok (M2060), durdurulmuş yazma (M2002),
  kapalı dönem (M2071, bekleyen bağ çözülmeden), pasif cari (stok fişi işlem içinde yazıldıktan sonra mali ret) — hepsinde bütün tablolar
  aynı. **Pasif varyant: sunucu reddetmiyor (bulgu 5-R-4; A1 `stk2_fis_yaz` kuralı yok, model 1 KR074 "girişe kapalı"); ölçülemedi,
  düzeltilmedi, karar bekliyor.**
- Regresyon M4-5 kuruluyken: a1 184/0/2⚠, a2 (R hariç) 79/0, a4o 85/0 (ilk koşuda O-B8 bir kez düştü, yeniden üretilemedi, neden
  belirlenmedi), a3 260/0, a4d 95/0; altyapı sınaması iki şablonda 115 ✓ / 0 ✗ / 1 ⚠.
- **Dilim 5'in ortak sunucu altyapısı YEREL KABUL** (kullanıcının koşullu kararı). Gerçek fatura yazıcısının kapıyı kullanması (5-K1),
  kur / defter ve yeni fatura / makbuzun cari kartı-ekstre-bakiyeye bir kez yansıması (5-K12) **dilim 8 / A5'in zorunlu kabul şartları**
  olarak kalır. Canlı / main / yayın / ücret taşıma yok.

### 8c. Pasif varyant — ayrı ve ZORUNLU düzeltme (15 Aralık, 5. tur; YALNIZ YEREL)

- Kullanıcı kararı: "5. dilimin ortak bütünlük altyapısı kabul edilmiş kalsın; pasif varyant açığı ayrı ve zorunlu düzeltme olarak
  kaydedilsin. Ancak bu ret ölçütünü geçti göstermeyelim." → **5-K2'nin pasif varyant maddesi dilim 5 kabulünde GEÇMEDİ**; altyapı
  kabulü geriye dönük "tam geçti"ye çevrilmez.
- Düzeltme `M4-5b-pasif-varyant.sql` (+ geri al) ortak sunucu katmanında (`stk2_hareket`, `stk_tahsis`, `stk_yolda_bag`,
  `stk2_usta_hareket` BEFORE INSERT + `stk2_hareket` ertelenmiş iade denetimi), hata M2043. Pasif varyantla yeni giriş / çıkış-sevk /
  transfer / ayırma / ustaya verme reddedilir; geri alma, ayırma çözme, ustadan iade ve kaynak sevke bağlı (M4-5 iade bağı, miktarla
  sınırlı) satış iadesi serbest; sürdürmek için yetkili yeniden etkinleştirir. Model 1 davranışı değişmedi.
- Hedefli sınama (a4s3 P / U / R-4): iki şablonda 141 ✓ / 0 ✗ / 0 ⚠; retlerde ayna değişmez, eşzamanlılık iki sırada, 40P01 = 0;
  regresyon M4-5b kuruluyken a1 184/0/2⚠, a2 79/0, a3 260/0, a4d 95/0, a4o 85/0. Rapor A4-5-RAPOR §10.
- **Durum: YERELDE KABUL EDİLDİ (kullanıcı, 17 Aralık) — yukarıdaki ölçülmüş kapsamıyla; yeni test turu açılmadı. Bu 5-K2 pasif varyant maddesinin kabulüdür, S-3'ün bütün olarak kabulü DEĞİL (kalanlar 241 §10.9 E-7). Canlıya kurulum ayrı onay.** Ölçülmeyenler A4-5-RAPOR §10.4 (SAY/ACL/ACD, MAM, KAP fire, YCZ yazıcı
  yoluyla; model 1 kilit zamanlaması yük altında; canlıya hizalı taban).
- **O-B8:** ilk koşudaki nedeni bilinmeyen başarısızlık AÇIK; sonraki temiz geçişler kök neden çözümü SAYILMAZ.
