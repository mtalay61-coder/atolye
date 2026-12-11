# 220 — Fiş esaslı stok–üretim malzeme modeli (TASARIM TASLAĞI, 2. sürüm, 11 Aralık 2026)

Durum: **yalnız inceleme ve tasarım.** Kod, SQL kurulumu, veri silme, main'e birleştirme, yayın ve canlı işlem YOK. Kararlar bölüm 10'da;
kullanıcıyla kesinleşmeden uygulamaya başlanmaz. Kullanıcı ilkesi: "Önceliğimiz eski davranışı korumak değil, doğru ve anlaşılır bir yapı
kurmak." Henüz reel üretim yok; mevcut kayıtlar deneme kaydı.

Ek: `217-mevcut-stok-siniflama-salt-okur.sql` (2. sürüm) — mevcut durumu İHLAL / ADAY / NORMAL olarak ayırır (salt okur, `$` yok).

### 2. sürümde işlenen kullanıcı düzeltmeleri (11 Aralık)

| # | Kullanıcı | Nerede |
|---|---|---|
| 1 | Depo ve proses de kimlikle; gerçek depo, üretim adımı, personel ve iş kimliği | 3.1, 3.2 |
| 2 | "Yolda" ile "depoda ayrılmış" kesin ayrı; kabulde yoldaki pay kapanıp aynı işlemde tahsise dönüşür | 3.1, 3.3 (ALG), 4 (kural 6), 7 (adım 3, 11) |
| 3 | Aktarım denklikleri: başlangıç + alınan + aktarım girişi = tüketim + fire + iade + aktarım çıkışı + kalan | 4 |
| 4 | Geri alma toplam bakiyeyle değil; hangi fişin hangi sonraki fişi beslediği izlenir | 5 |
| 5 | Kilit sırası 208'i yanlış aktarıyordu; yeni sıra eski işlemlerle birlikte tasarlanmalı | 6 |
| 6 | 217'de bazı sınıflar kesin hata değil, inceleme adayı | 217 2. sürüm, 9 |
| + | Ekranda tek işlem, arka planda bağlı fişler; proses tamamlanması ≠ malzeme hesabının kapanması | 8 |

---

## 1. Bugünkü yapı (koddan, 485 / canlı paketler)

| Konu | Bugün nasıl | Kaynak |
|---|---|---|
| Fiziksel stok | Tek depo. `stk_stok` = varyant başına Σ `stk_hareket.miktar` (fiş ve satır iptal değil). Konum yok. | `stk_stok` görünümü |
| Proses | Üretim adımları ADLA (`proses_ilerleme`, atama `proses` metni). Kimlik yok. | 080, `uretim_atamalari` |
| Rezervasyon | `stok_rezervasyonlari`: üretim kararında **tam ihtiyaç** (stokla sınırlanmaz), `tuketilen` sayacı teslimde artar. "Rezerve" ekranda FIFO ile hesaplanır. | 078, 020, 210 |
| Alış rezervasyonu | Alış kaleminde `rezervasyonlar` jsonb; yoldaki miktar talebe FIFO ile dağıtılır (hesap). Kabulden sonra da açık kalabilir — tüketim üretimde düşer. | 020 |
| İş verme | Stok hareketi YOK (ara proses istisnası). Elle verilen miktar yalnız atamada (`ek.verilenHammaddeler`). | 080 |
| Tüketim | Proses tesliminde tek ÜRT fişi: çıkış = elle verilen ya da reçete × adet; `-EkMalzeme`; `-İade` (artan); son proseste `-Giriş`; işçilik ayrı. | 079 |
| Ustada kalan | İzlenmiyor; artan önerisi + sonraki teslimde mahsup (H3). | 079, 205 |
| Eksi stok | Sunucuda engel yok; ekranda serbest eksi stokta 0'a kırpılır. | 020 |
| Geri alma | Fiş iptal işareti; 210 izi tersine çevirir (canlıda doğrulandı, 216 / A). | 079, 210 |

---

## 2. Korunacak / değişecek / kaldırılacak

**KORUNACAK:** fiş esası (`stk_fis` + `stk_hareket` + fiş defteri); istek kimliğiyle tekrar güvenliği (`uis_istek` kalıbı); fiş iptalinin
tek sunucu işlemi oluşu ve iptal işareti biçimi (satır silinmez, ters yazılmaz); reçete çekirdeği (renk / ölçü kimlikle, "bu renkte
kullanılmaz", grup kapsamı, ara prosesler); işçilik fişleri; mamul girişi; çevrimdışı kilit ve yazma katmanı korumaları.

**DEĞİŞECEK**

| Bugün | Yeni |
|---|---|
| Proses ADI (`proses_ilerleme`, atama `proses`) | `uretim_adim` kimliği; atama adıma kimlikle bağlı |
| Tek depo, konumsuz hareket | `stk_depo` kimliği; hareketin konumu depo (depo kimliği) ya da usta (personel + atama kimliği) |
| Teslimde reçeteyle çıkış | İş vermede **UST** (depo → usta), teslimde **TÜK** (usta → tüketim, fire ayrı satır) |
| `verilenHammaddeler` / `-EkMalzeme` / `-İade` | UST satırları / ek UST / **İAD** (yalnız fiilen gelen, açık onayla) |
| `stok_rezervasyonlari` (tam ihtiyaç + sayaç) | `uretim_ihtiyac` (sabit talep satırı) + **tahsis** (depodaki, fiziksel karşılığı olan ayırma) |
| Alış kalemi `rezervasyonlar` jsonb | **yolda bağı** (ayrı defter; stok değil) — kabulde aynı işlemde tahsise döner |
| 020 FIFO "rezerve" hesabı, "beklenen serbest" | kayıtlı bakiyeler ve bölüm 8'deki açık durum adları |

**KALDIRILACAK:** 210 (`rez_sunucu_hesap`, `rez_tuketim_iz`, `rez_sunucu_fis`, `rez_fis_iptal_tetik`); 020 teslim / geri alma rezervasyon
hesapları; KR160–KR163 bağlamı; H3 artan mahsubu; eksi stok olasılığı ve ekrandaki kırpma.

---

## 3. Model

### 3.1 Kimlikler ve miktar türleri

Her miktar bir **varyant** (ürün + renk kimliği + ölçü kimliği; ürünün stok birimi) ve aşağıdaki kimliklerle tutulur. Ad hiçbir eşleşmede
kullanılmaz; iki aynı adlı depo / proses karışmaz.

| Kimlik | Nedir |
|---|---|
| `depo_id` | gerçek depo (`stk_depo`) |
| `uretim_id`, `adim_id` | üretim ve onun proses adımı (`uretim_adim`: sıra, proses tanım kimliği, ara proses tanım kimliği) |
| `atama_id`, `personel_id` | iş (adımın bir ustaya verilen parçası) ve usta |
| `siparis_id`, `kalem_id` | satış siparişi ve kalemi |
| `ihtiyac_id` | `uretim_ihtiyac` satırı = (üretim, adım, sipariş kalemi, varyant); tahsis ve yolda bağı bunun üzerinden kurulur |
| `alis_kalem_id` | alış siparişi kalemi |

| Ad (ekranda) | Ne | Defter | Fiziksel |
|---|---|---|---|
| **Depoda** | depo_id'deki mal | fiziksel hareket, konum = depo | evet |
| ↳ **Bu işe ayrıldı** | depodaki malın bir ihtiyaç satırına ayrılmış kısmı | tahsis | hayır (depodakinin etiketi) |
| ↳ **Depoda serbest** | Depoda − ayrılmış (≥ 0) | hesap | — |
| **Ustada** | (personel, atama) elindeki mal | fiziksel hareket, konum = usta | evet |
| **Tüketildi / Fire** | üretimde kullanılan / kaybolan | TÜK satırı | çıkmış |
| **Yolda — bu işe bağlı** | alış kaleminde, bir ihtiyaç satırına bağlı, henüz kabul edilmemiş | yolda bağı | **hayır — stok değil** |
| **Yolda — serbest** | alış kaleminde bağsız, kabul edilmemiş | alış kalemi | hayır |
| **İhtiyaç** | başlatmada reçeteden yazılan sabit satır | `uretim_ihtiyac` | hayır |
| **Eksik — satın alınmalı** | ihtiyacın karşılanmamış kısmı (4, kural 7) | hesap | hayır |

Aynı mal iki yerde sayılmaz: Ustada olan depodan çıkmıştır; ayrılmış, depodakinin etiketidir; yolda bağı stok değildir ve kabul anında
tahsise **dönüşür** (ikisi birlikte açık kalmaz).

### 3.2 Tablolar (öneri; adlar taslak)

- `stk_depo` (YENİ) — depo kimliği, ad, aktif. Bugünkü tek depo bir kayıt olur.
- `uretim_adim` (YENİ) — üretimin proses adımları kimlikle (sıra, proses tanım kimliği, ara proses tanım kimliği). `uretim_atamalari.adim_id`.
- `uretim_ihtiyac` (YENİ) — sabit ihtiyaç satırı: `uretim_id`, `adim_id`, `kalem_id`, `varyant_id`, `birim`, `miktar`, `recete_satir_id`.
- `stk_fis` (var) — yeni tür kodları (3.3); `islem_grubu` (bir kullanıcı işleminin bütün fişleri, = istek kimliği), `uretim_id`, `adim_id`,
  `atama_id`, `personel_id`, `depo_id`.
- `stk_hareket` (var, FİZİKSEL defter) — `konum` (`depo` | `usta`), `depo_id`, `personel_id`, `atama_id`, `satir_turu` (`tuketim` | `fire`).
- `stk_tahsis` (YENİ, SANAL defter) — `fis_id`, `ihtiyac_id`, `varyant_id`, `depo_id`, `miktar` (±), `iptal`.
- `stk_yolda_bag` (YENİ, SANAL defter) — `fis_id`, `alis_kalem_id`, `ihtiyac_id`, `varyant_id`, `miktar` (±), `iptal`.
- `stk_kaynak_bag` (YENİ) — her **azaltan** satırın hangi **artıran** satırdan beslendiği: `cikis_satir`, `giris_satir`, `defter`
  (fiziksel / tahsis / yolda), `miktar`. Geri almanın dayanağı (bölüm 5).
- `stk_bakiye` (YENİ, türetilmiş + kilit noktası) — (varyant, depo) · (varyant, personel, atama) · (varyant, ihtiyaç: tahsis) ·
  (varyant, ihtiyaç, alış kalemi: yolda) başına anlık bakiye; aynı işlemde güncellenir, eksiye düşerse işlem geri alınır; doğruluğu
  defterden denetlenir (Σ satır = bakiye).

### 3.3 Fiş türleri ve etkileri

| Kod | Fiş | Fiziksel | Tahsis | Yolda bağı | Ön koşul (sunucuda, aynı işlemde) |
|---|---|---|---|---|---|
| **AYR** | Rezervasyona aktarım | — | + (ihtiyaç) | — | depo serbest ≥ miktar |
| **ÇÖZ** | Serbest bırakma | — | − (ihtiyaç) | — | ihtiyaç tahsisi ≥ miktar |
| **DEV** | Ayırma devri (yalnız onaylı) | — | − A, + B | — | A tahsisi ≥ miktar; yetki + neden |
| **YOL** | Alışa bağlama / bağ çözme | — | — | ± (ihtiyaç, alış kalemi) | Σ bağ ≤ kalemin kabul edilmemiş miktarı |
| **ALG** | Mal kabul | depo + | + (bağlı pay) | − (aynı pay) | bağlı pay = min(kabul, kalemin açık bağı) — dönüşüm aynı fişte |
| **UST** | Ustaya teslim | depo −, usta(atama) + | − (en çok ihtiyaç tahsisi kadar) | — | depo ≥ miktar; fazla kısım ayrı satır, kaynak: serbest (serbest ≥ fazla) ya da onaylı DEV |
| **TÜK** | Tüketim (+ fire satırları) | usta(atama) − | — | — | ustada(atama) ≥ miktar |
| **İAD** | Ustadan iade | usta − , depo + | + yalnız hedef = aynı ihtiyaçsa | — | ustada ≥ miktar; yalnız fiilen gelen |
| **AKT** | Usta / iş arası aktarım | usta(A) −, usta(B) + | — | — | ustada(A) ≥ miktar |
| (var) | Satış çıkışı, mamul girişi, açılış, sayım | depo ± | — | — | çıkışta depo serbest ≥ miktar |

Her azaltan satır `stk_kaynak_bag` ile beslendiği artıran satırlara bağlanır (aynı defter + aynı konum / anahtar; sıra: en eski açık giriş).
Her kullanıcı işlemi (bölüm 8) tek sunucu işlemi: grubun bütün fişleri birlikte yazılır ya da hiçbiri yazılmaz; aynı istek kimliğiyle tekrar
gönderim ilk sonucu döner, ikinci fiş yazılmaz.

---

## 4. Değişmez kurallar ve denklikler

Her varyant için (sunucu her işlemde denetler; denetim sorgusu defterden yeniden ölçer):

1. Depoda(depo) ≥ 0 · Ustada(personel, atama) ≥ 0 · tahsis(ihtiyaç) ≥ 0 · yolda bağı(ihtiyaç, alış kalemi) ≥ 0.
2. Σ tahsis(depo) ≤ Depoda(depo) → Depoda serbest ≥ 0. **Aynı stok iki işe ayrılamaz.**
3. **Usta (personel, atama):** başlangıç + alınan (UST) + aktarım girişi (AKT) = tüketim + fire + iade (İAD) + aktarım çıkışı (AKT) + kalan.
   "Başlangıç" yalnız geçişteki açılış içindir; olağan işte 0.
4. **Tahsis (ihtiyaç):** ayrılan (AYR) + kabulden dönen (ALG) + iadeden dönen (İAD, hedef bu ihtiyaç) + devir girişi (DEV)
   = ustaya aktarılan (UST) + serbest bırakılan (ÇÖZ) + devir çıkışı (DEV) + kalan.
5. **Yolda bağı (ihtiyaç, alış kalemi):** bağlanan (YOL +) = kabulde tahsise dönen (ALG) + bağ çözülen (YOL −; alış iptali / azaltma) + kalan.
6. **Yolda ↔ depo:** her alış kalemi için Σ yolda bağı kalanı ≤ kalemin kabul edilmemiş miktarı. ALG'de bağlı pay aynı fişte yolda bağından
   düşer ve tahsise girer; ayrı ayrı yazılamaz.
7. **Eksik(ihtiyaç)** = max(0, ihtiyaç − [tahsis kalan + yolda bağı kalan + bu adımın işlerinde (tüketim + fire + ustada kalan)]).
   Bir mal köşeli parantezdeki terimlerden yalnız birindedir (kural 1–6), bu yüzden aynı ihtiyacı iki kez karşılayamaz.
8. Toplam fiziksel = Σ Depoda + Σ Ustada. AYR / ÇÖZ / DEV / YOL / UST / İAD / AKT bunu değiştirmez; TÜK ve satış azaltır; ALG, mamul girişi
   ve sayım fazlası artırır.

---

## 5. Geri alma — kaynak bağıyla

Geri alma = işlem grubunun fişlerinin iptali (satırlar iptal işaretli; ters satır yok). Toplam bakiye yeterli olsa bile **bir fişin artıran
satırı sonraki geçerli bir fişi beslemişse** o fiş geri alınamaz:

- Fiş X'in her artıran satırı için: `stk_kaynak_bag`'de bu satırdan beslenen **geçerli** azaltan satır varsa → ret. İleti o satırların
  fişlerini ve işlem gruplarını sayar ("UST-1 geri alınamaz: TÜK-1, AKT-1, İAD-1 bu malı kullandı").
- Fiş X'in azaltan satırlarının bağları iptalle serbest kalır (beslediği giriş yeniden açılır).
- Sıra her zaman sondan başa; sunucu yalnız engelleyenleri listeler, kendiliğinden zincirleme geri almaz.
- Geri alınan değerler fişin KAYITLI satırlarıdır; bugünkü reçeteden yeniden hesaplanmaz.

Neden toplam yetmez: U1'in aynı işine sonradan ek UST-7 ile 12 desi Deri verildiyse U1·İ1 bakiyesi 12'dir; toplam kontrolü UST-1'in (12)
iptaline izin verirdi, oysa UST-1'in malı TÜK-1 ile tüketilmişti. Kaynak bağı UST-1'in girişini TÜK-1'e bağladığı için ret doğru verilir.

Depo düzeyinde de bağ tutulur (karar K17): ALG'nin girdiği mal sonra ustaya verildiyse ALG iptali UST'yi listeler.

---

## 6. Kilit sırası ve eski işlemlerle birlikte çalışma

**Bugünkü ortak sıra (208 dosyasının başlığından, doğru aktarım):**
`[istek danışma kilidi] → sipariş (danışma + satır) → kalem (kimlik sırası) → ÜRETİM satırı → atama / kasa / fiş → rezervasyon (kimlik
sırası) → değişiklik sayacı`. Üretim satırı kapıdır; aynı üretime dokunan iki işlem orada sıraya girer. (1. sürümdeki "208'in devamı:
istek → üretim → atama → bakiye" yazımı sipariş ve kalemi atlıyordu — yanlıştı.)

**Yeni sıra (öneri):**
`[istek danışma] → sipariş → kalem (satış ve alış; kimlik sırası) → üretim → adım / atama (kimlik sırası) → kasa / fiş → bakiye satırları:
depo (depo, varyant sırası) → usta (personel, atama, varyant) → tahsis (ihtiyaç, varyant) → yolda (ihtiyaç, alış kalemi) → [eski]
rezervasyon → değişiklik sayacı`.
Yolda bağının sahibi alış kalemi zaten "kalem" aşamasında kilitlenir; bakiye satırı ayrıca kilitlenir ama sıra hep sonda.

**Eski işlemlerle birlikte — sorun:** bakiye tetikleyicisi eski yollara yeni bir kilit ekler. 206'daki `fis_iptal_rez` rezervasyonu
`fis_iptal_toplu`'dan (hareket iptali → bakiye) ÖNCE kilitler; 210 teslim yolu (`fis_kes_rez`) ise hareketi (bakiye) yazıp rezervasyonu
SONRA kilitler. Aynı siparişin iki ayrı üretiminde biri teslim, öbürü teslim iptali yaparsa bu iki eski yol arasında **yeni** bir ters çift
doğar (üretim kapısı ayrı olduğu için korumaz). Yalnız tabloya sıra yazmak bunu çözmez.

**Öneri (karar K18):**
1. **Model sürümü üretim başına** (`uretim.malzeme_modeli` 1 = eski, 2 = yeni). Eski üretim işlevleri sürüm 2'yi, yeni işlevler sürüm 1'i
   açık iletiyle reddeder. Bir işlem iki modelin üretim tablolarına birlikte dokunmaz.
2. **Eski üretim yolları kesim günü kapanır** (bütün sürüm 1 üretimler o gün kapalı — hepsi deneme; bölüm 9). Böylece rezervasyon ↔ bakiye
   ters çifti canlıda hiç oluşmaz. Gölge dönemde (deneme projesi) bakiye tetikleyicisi yalnız sürüm 2 fişlerine uygulanır.
3. **Kalan eski yollar** (satış / alış / açılış `fis_kes`, onların `fis_iptal` / `fis_iptal_toplu`'su, sipariş iptali `fis_bag_coz`):
   - hareket yazarken fiş kilidinden sonra bakiyeye girerler → yeni sırayla uyumlu;
   - `fis_bag_coz` yalnız bağ alanlarını değiştirir; bakiye tetikleyicisi yalnız miktar / iptal / konum değişince çalışır → bakiye kilidi almaz;
   - eski alış rezervasyonu (jsonb) kesimde salt okur olur.
4. **Ölçüm (uygulama aşamasında, 208 gibi pencere genişletilerek):** UST ↔ AYR (aynı varyant serbesti) · UST ↔ satış çıkışı · TÜK ↔ AKT
   (aynı usta-iş) · ALG ↔ UST (aynı tahsis) · geri alma ↔ sonraki fiş (kaynak bağı) · İAD ↔ geri alma · sipariş iptali (ÇÖZ) ↔ UST ·
   üretim iptali ↔ Teslim Al · kalan eski yollar ↔ yeni yollar. Her çift iki sırayla; ölçülmeden "kilitlenme yok" denmez.

---

## 7. Tek örnek: kısmi mal kabulü, iki ustaya bölünmüş iş, sonradan iade ve aktarım

Depo **D1**. Sipariş SAT-A kalemi K1: "Bot" 10 çift. Üretim **Ü1**, adımlar **A1 Kesim · A2 Saya · A3 Kalfa · A4 Montaj · A5 Ambalaj**.

| İhtiyaç | Adım | Malzeme | Reçete / çift | İhtiyaç |
|---|---|---|---|---|
| İH1 | A1 | Deri Kahve (desi) | 2 | 20 |
| İH2 | A1 | Astar (desi) | 1.5 | 15 |
| İH3 | A2 | İplik (bobin) | 0.1 | 1 |
| İH4 | A3 | Sünger 4 mm (m) | 0.05 | 0.5 |
| İH5 | A4 | Taban (çift) | 1 | 10 |
| İH6 | A4 | Yapıştırıcı (kg) | 0.02 | 0.2 |
| İH7 | A5 | Kutu (adet) | 1 | 10 |

Başlangıç D1: Deri 50 (25'i SAT-B'ye ayrılmış), Astar 10, İplik 3, Sünger 0.5, Taban 0, Yapıştırıcı 1, Kutu 20.

**1 — Üretime başlat** (grup G1): 7 ihtiyaç satırı + AYR-1: İH1 20 · İH2 10 · İH3 1 · İH4 0.5 · İH6 0.2 · İH7 10.
Eksik: İH2 5, İH5 10 (depoda olmayan ayrılmış gösterilmez).

**2 — Satın alma** (G2): ALS-1 kalem AK1 Astar 5, AK2 Taban 12. YOL-1: AK1 → İH2 5; AK2 → İH5 10 (2 bağsız).

| | Depoda | Ayrıldı (Ü1) | Yolda bağlı | Yolda serbest | Eksik |
|---|---|---|---|---|---|
| Astar | 10 | 10 | 5 | 0 | 0 |
| Taban | 0 | 0 | 10 | 2 | 0 |

**3 — Mal kabul, KISMİ** (G3): Astar 5 tam; Taban 12'nin 6'sı.
- ALG-1: D1 Astar +5; aynı fişte yolda bağı İH2 −5, tahsis İH2 +5.
- ALG-2: D1 Taban +6; yolda bağı İH5 −6 (bağlı pay önce — K16), tahsis İH5 +6.

| | Depoda | Ayrıldı | Yolda bağlı | Yolda serbest | Eksik | Kontrol |
|---|---|---|---|---|---|---|
| Astar | 15 | 15 | 0 | 0 | 0 | 15 = 15 + 0 |
| Taban | 6 | 6 | 4 | 2 | 0 | 10 = 6 + 4 |

Yasak olan: kabul depoyu artırıp yolda bağını açık bıraksaydı Taban 6 + 10 = 16 "karşılanmış" görünürdü; ileride gerçek eksik gizlenirdi.

**4 — Kesim iki ustaya bölündü.** Atamalar: **İ1** = (U1, A1, 6 çift), **İ2** = (U2, A1, 4 çift).
- İşi Ver İ1 (G4) → UST-1: Deri 12 (İH1), Astar 9 (İH2).
- İşi Ver İ2 (G5) → UST-2: Deri 8 (İH1) **+ 1 fazla, kaynak: serbest**; Astar 6 (İH2).
- Sonuç: İH1 ve İH2 tahsisi 0. D1 Deri 50 → 29 (SAT-B 25, serbest 5 → 4). D1 Astar 0. U1·İ1: Deri 12, Astar 9. U2·İ2: Deri 9, Astar 6.

**5 — Teslim Al İ1, 6 çift** (G6): TÜK-1 Deri 11.5 + fire 0.3; Astar 8.7. İade onaylanmadı.
U1·İ1 kalan: Deri 0.2, Astar 0.3 → İ1 "teslim alındı · malzeme hesabı açık".

**6 — Aktarım** (G7): U2'nin astarı yetmiyor. AKT-1: U1·İ1 Astar 0.3 → U2·İ2. (Kaynak bağı: AKT-1 çıkışı ← UST-1 Astar girişi.)

**7 — Teslim Al İ2, 4 çift** (G8): TÜK-2 Deri 8.2 + fire 0.4; Astar 6.1.
U2·İ2 kalan: Deri 0.4, Astar 0.2. Kesim adımı: **"Üretim tamamlandı (10 / 10) · malzeme hesabı açık"** — U1: Deri 0.2; U2: Deri 0.4,
Astar 0.2.

**8 — Sonradan iade** (iki gün sonra; G9): İAD-1 U1·İ1 Deri 0.2 → D1; İAD-2 U2·İ2 Deri 0.4, Astar 0.2 → D1. Hedef **serbest** (İH1 / İH2'nin
karşılanmamış ihtiyacı yok). Kesim malzeme hesabı kapanır.

Denklikler (kural 3 ve 4):

| Hesap | Başl. + alınan + akt. giriş | = tüketim + fire + iade + akt. çıkış + kalan |
|---|---|---|
| U1·İ1 Deri | 0 + 12 + 0 = 12 | 11.5 + 0.3 + 0.2 + 0 + 0 = 12 ✓ |
| U1·İ1 Astar | 0 + 9 + 0 = 9 | 8.7 + 0 + 0 + 0.3 + 0 = 9 ✓ |
| U2·İ2 Deri | 0 + 9 + 0 = 9 | 8.2 + 0.4 + 0.4 + 0 + 0 = 9 ✓ |
| U2·İ2 Astar | 0 + 6 + 0.3 = 6.3 | 6.1 + 0 + 0.2 + 0 + 0 = 6.3 ✓ |
| Tahsis İH1 Deri | AYR 20 + ALG 0 + İAD 0 + DEV 0 = 20 | UST 20 + ÇÖZ 0 + DEV 0 + kalan 0 = 20 ✓ |
| Tahsis İH2 Astar | AYR 10 + ALG 5 = 15 | UST 15 + 0 + 0 + 0 = 15 ✓ |

(UST-2'nin 1 desi fazlası serbestten geldiği için İH1 tahsis denkliğine girmez; usta denkliğinde "alınan" içindedir.)

**9 — Saya** (U3, İ3): UST İplik 1 → TÜK 1. **10 — Kalfa** (U3, İ4): UST Sünger 0.5 → TÜK 0.45 + fire 0.05.

**11 — Montaj, malzemenin yarısı gelmişken** (U4, İ5):
- İşi Ver (G12) → UST-5: Taban 6 (İH5 tahsisi 6 → 0), Yapıştırıcı 0.2 (İH6). İH5: tahsis 0, yolda bağlı 4, ustada 6 → eksik 0.
- Teslim Al 6 çift → TÜK Taban 6, Yapıştırıcı 0.12. Ustada: Yapıştırıcı 0.08.
- Mal kabul, 2. parti (G14) → ALG-3: D1 Taban +6; yolda bağı İH5 −4, tahsis İH5 +4; kalan 2 bağsız → serbest. Yolda: 0.
- Ek İşi Ver (G15) → UST-6: Taban 4 (İH5). Teslim Al 4 çift → TÜK Taban 4, Yapıştırıcı 0.08. Montaj hesabı kapanır.

**12 — Ambalaj** (U5, İ6): UST Kutu 10 → TÜK 10; mamul girişi Bot 10 çift.

**13 — Kapanış:** bütün ihtiyaç satırlarında tahsis 0, yolda 0, usta 0 → "Üretim tamamlandı · malzeme hesabı kapalı".

| Malzeme | Başl. | Kabul | Tüketim | Fire | Son D1 | Ayrılmış | Serbest | İz |
|---|---|---|---|---|---|---|---|---|
| Deri | 50 | 0 | 19.7 | 0.7 | 29.6 | 25 (SAT-B) | 4.6 | 50 − 12 − 9 + 0.2 + 0.4 |
| Astar | 10 | 5 | 14.8 | 0 | 0.2 | 0 | 0.2 | 10 + 5 − 9 − 6 + 0.2 |
| İplik | 3 | 0 | 1 | 0 | 2 | 0 | 2 | |
| Sünger | 0.5 | 0 | 0.45 | 0.05 | 0 | 0 | 0 | |
| Taban | 0 | 12 | 10 | 0 | 2 | 0 | 2 | 6 − 6 + 6 − 4 |
| Yapıştırıcı | 1 | 0 | 0.2 | 0 | 0.8 | 0 | 0.8 | |
| Kutu | 20 | 0 | 10 | 0 | 10 | 0 | 10 | |

**Geri alma örnekleri (adım 8'den sonra):**
- UST-1 → ret: girişleri TÜK-1 (11.5 + 0.3 + 8.7), AKT-1 (0.3), İAD-1 (0.2) tarafından kullanıldı. AKT-1 de ancak TÜK-2 ve İAD-2
  geri alınınca geri alınabilir (U2·İ2 astarında sıra: önce UST-2'nin 6'sı, sonra AKT-1'in 0.3'ü → TÜK-2 6.1 = UST-2 6 + AKT-1 0.1;
  İAD-2 0.2 = AKT-1 0.2).
- İAD-2 → izin: D1'e giren 0.4 Deri / 0.2 Astar henüz hiçbir çıkışı beslemedi; mal U2·İ2'ye döner, hesap yeniden açılır.
- ALG-2 (Taban 6) → ret: tahsis girişi UST-5'i besledi; UST-5 de TÜK'ü.

---

## 8. Kullanım: tek ekran işlemi, arkada bağlı fişler

| Kullanıcı işlemi | Aynı işlem grubunda yazılanlar |
|---|---|
| Üretime başlat | adımlar (`uretim_adim`), ihtiyaç satırları, AYR (onay ekranında önerilen miktarlar) |
| Alışa bağla | YOL (+); alış iptali / azaltma YOL (−) |
| Mal kabul | ALG (bağlı payın yolda → tahsis dönüşümü aynı fişte) |
| İşi Ver | atama + UST (fazla satırı kaynağıyla) |
| Teslim Al | üretim teslimi (proses ilerlemesi, işçilik fişi, son adımda mamul girişi) + TÜK (fire satırları) + yalnız kullanıcının "geldi" dediği İAD |
| İade al (sonradan) | İAD (hedef: aynı ihtiyaç ya da serbest) |
| Aktar | AKT |
| Malzeme hesabını kapat | kalan için İAD / AKT / fire (kullanıcı seçer) + kalan tahsis için ÇÖZ |
| Sipariş iptali | bütün ÇÖZ + YOL (−) + ustadaki malın listesi (kendiliğinden kapanmaz) |
| Geri al | işlem grubunun fişleri birlikte; bölüm 5 denetimi |

Biri yazılamazsa grubun hiçbir fişi yazılmaz (tek sunucu işlemi). "Artan" yalnız önerilir.

**İki ayrı durum:** üretim durumu (adet: verildi / kısmi / teslim alındı / tamamlandı) ve **malzeme hesabı** (açık / kapalı) atama, adım ve
üretim düzeyinde ayrı tutulur. Malzeme hesabı ancak o düzeydeki bütün usta bakiyeleri 0 ve (üretim düzeyinde) tahsis / yolda bağları 0 iken
kapanır. Ekran: "Üretim tamamlandı · malzeme hesabı açık — U1: Deri 0.2 desi (İ1, Kesim)".

**Planlama ekranı** — üç görünüm (üretim / sipariş, malzeme, usta), aynı sayılar:

| Soru | Sütun | Açılınca |
|---|---|---|
| Ne gerekiyor? | İhtiyaç | reçete satırı, ihtiyacın tarihi |
| Ne var? | Depoda (depo bazında: serbest + bu işe ayrıldı), Ustada | fiziksel fişler |
| Hangi işe ayrıldı? | Bu işe ayrıldı | AYR / ÇÖZ / DEV / ALG; sipariş · üretim · adım |
| Ne eksik? | Eksik — satın alınmalı | kural 7'nin terimleri |
| Ne yolda? | Yolda — bu işe bağlı / Yolda — serbest | alış siparişi, kalem, YOL fişleri |
| Kimde ne kadar? | Ustada (usta · iş · adım) | UST / TÜK / İAD / AKT |
| Ne tüketildi? | Tüketildi · Fire | TÜK; reçeteye göre fark |

"Rezerve", "beklenen serbest", "kullanılabilir" etiketleri kalkar.

---

## 9. Deneme verileri, 217 sınıflaması ve geçiş (onaysız sıfırlama YOK)

**217 (2. sürüm) üç grup** — sorgu karar vermez; ADAY satırları tek tek incelenir:

| Grup | Kod | Ne | Neden bu grupta |
|---|---|---|---|
| İHLAL | İ1 | fişi olmayan hareket | mevcut kurala göre de olamaz |
| İHLAL | İ2 | varyantı olmayan hareket | stoğa hiç yansımaz |
| İHLAL | İ3 | rezervasyon tüketileni > miktar ya da eksi | 210 üst / alt sınırının dışında |
| İHLAL | İ4 | siparişi hiç olmayan rezervasyon | sahibi yok |
| ADAY | A1 / A2 | eksi stok (hiç giriş yok / girişten fazla çıkış) | mevcut model eksiyi engellemiyor; giriş yazılmamış olabilir — sayım söyler |
| ADAY | A3 | geçerli fişte iptal satır | kısmi iptalin yolu incelenir |
| ADAY | A4 | rezervasyonun siparişi İptal / üretim no yok | eski sürümlerden kalmış olabilir |
| ADAY | A5 | silinmiş üretime bağlı geçerli hareket | yolu incelenir |
| ADAY | A6a | iade > aynı fişin çıkışı, ≤ üretimin bütün çıkışı | önceki teslimden kalanı getirmiş olabilir (muhtemelen normal) |
| ADAY | A6b | üretimin bütün iadesi bütün çıkışını aşıyor | güçlü aday |
| NORMAL | N1 | teslim alınmış alışta açık rezervasyon | malzeme hâlâ o siparişe ayrılmış olabilir |
| NORMAL | N2 | "rezerve" > fiziksel stok | defter tam ihtiyacı tutar |
| NORMAL | N3 | eksi stokta serbest 0 | ekran kırpması |
| NORMAL | N4 | açık işin malzemesi depoda | çıkış teslimde yazılır |
| NORMAL | N5 | elle verilen yalnız atamada | aynı |

217 yerel sınaması: boş kopyada 16 sınıfın hepsi 0; her sınıfı tetikleyen örnek veride her biri yalnız beklenen satırı buldu (A6a ile
A6b ayrıldı). Canlı sonuç bilinmiyor.

**Geçiş adımları:**
0. 217'yi canlıda salt okur çalıştırın; İHLAL ve ADAY satırlarını birlikte okuyalım. Hiçbir şey değişmez.
1. Her satır için karar (kullanıcı).
2. Yeni tablolar / işlevler önce yerelde, sonra deneme projesinde; bölüm 7 ve bölüm 6 / madde 4'teki yarış çiftleri sınanır.
3. Kesim günü (her adım ayrı onay): sürüm kapısıyla eski istemci yazmaları kapanır; açık sürüm 1 üretimler olağan yolla kapatılır (SAT-1020 /
   10009 gibi, önce / sonra ölçümlü); eski deneme kayıtları **silinmez, arşive** alınır; fiziksel sayım → depo ve varyant başına AÇILIŞ fişi
   (onayla); ustada malzeme varsa usta başına açılış (denklikteki "başlangıç"); yeni yol açılır.
4. Eski tablolar (`stok_rezervasyonlari`, alış kalemi `rezervasyonlar`, 210 izleri) salt okur arşivde kalır.

---

## 10. Kararlar (öneriyle)

| # | Karar | Öneri |
|---|---|---|
| K1 | Başlatmada ayırma | Önerilen AYR gösterilir, tek onayla tek fiş. Sessiz otomatik ayırma yok. |
| K2 | Stok yetmezse adımlar arası öncelik | Adım sırası (Kesim önce). |
| K3 | Siparişler arası öncelik | İlk ayıran alır; başka işin ayrılmışı yalnız onaylı DEV. |
| K4 | Usta hesabının anahtarı | Personel + atama (iş). |
| K5 | Fazla vermenin kaynağı | Serbest; yetmezse ret; başka iş yalnız DEV. |
| K6 | Tüketim kaydı | Öneri = reçete × teslim adedi; kullanıcı düzeltir; fire ayrı satır + neden; ustadakini aşamaz. |
| K7 | Proses tamamlanması ↔ malzeme hesabı | Ayrı durumlar (bölüm 8). Üretimin malzeme hesabı kapanmadan "kapalı" sayılmaz. |
| K8 | Geri alma biçimi | İptal işareti + kaynak bağı denetimi (bölüm 5). |
| K9 | Bakiye ve kilit | `stk_bakiye` + satır kilidi + defterden denetim. |
| K10 | Birim | Ürün başına tek stok birimi; dönüşüm ilk aşamada yok. |
| K11 | Yarı mamul stokta | İlk aşamada hayır. |
| K12 | Kabulde bağlı ayırma | Evet, aynı fişte. |
| K13 | Ayrılmış malın yeri | Sanal (aynı depo içinde). |
| K14 | Geçiş | Temiz başlangıç + sayımla açılış. |
| K15 | İhtiyaç yenileme | Yalnız açık işte, fark gösterilerek, onayla. |
| K16 | Kısmi kabulde önce hangi pay | Bağlı pay önce (alış kalemindeki bağ sırasıyla), sonra bağsız. |
| K17 | Kaynak bağı depo düzeyinde de | Evet (alış / iade iptalinin güvenliği için). Bedeli: her azaltan satır için bağ satırları. |
| K18 | Eski / yeni birlikte | Üretim başına model sürümü; eski üretim yolları kesim günü kapanır; kalan eski yollar bölüm 6 / madde 3. |
| K19 | Depo sayısı | Model çok depolu; ilk kurulumda tek depo kaydı. Depolar arası aktarım fişi ilk aşamada yok. |

## 11. Açık sorular (kullanıcıya)

1. Bölüm 10'daki kararlar (özellikle K1, K3, K4, K7, K14, K16, K17, K18).
2. Ustalar arası aktarım (AKT) için onay gerekir mi, yoksa iki ustanın da görmesi yeterli mi?
3. Fire nedenleri sabit liste mi, serbest metin mi?
4. DEV (ayırma devri) yetkisi kimde olsun?
5. Ambalaj malzemeleri (kutu, koli) bu modelle mi izlensin?
6. Birden fazla gerçek depo bugün var mı (atölye, ana depo, fason)? K19 buna göre.
