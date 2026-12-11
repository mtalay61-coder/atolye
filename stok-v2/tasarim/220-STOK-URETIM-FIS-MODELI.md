# 220 — Fiş esaslı stok–üretim malzeme modeli (TASARIM TASLAĞI, 11 Aralık 2026)

Durum: **yalnız inceleme ve tasarım.** Kod, SQL kurulumu, veri silme, main'e birleştirme ve yayın YOK. Kararlar bölüm 7'de; kullanıcıyla
kesinleşmeden uygulamaya başlanmaz. Kullanıcı ilkesi: "Önceliğimiz eski davranışı korumak değil, doğru ve anlaşılır bir yapı kurmak."
Henüz reel üretim yok; mevcut kayıtlar deneme kaydı.

Ek: `217-mevcut-stok-siniflama-salt-okur.sql` — bugünkü yanlış stokları KAYIT / HESAP / EKRAN olarak sınıflar (salt okur, `$` yok;
yerel boş kopyada ve her sınıfı tetikleyen örnek veride sınandı).

---

## 1. Bugünkü yapı (koddan, 485 / canlı paketler)

| Konu | Bugün nasıl | Kaynak |
|---|---|---|
| Fiziksel stok | Tek depo. `stk_stok` = varyant başına Σ `stk_hareket.miktar` (fiş ve satır iptal değil). Konum yok: depodaki ile ustadaki ayrılmıyor. | `stk_stok` görünümü |
| Rezervasyon | `stok_rezervasyonlari`: üretim kararında **tam ihtiyaç** yazılır (stokla sınırlanmaz), `tuketilen` sayacı teslimde artar. Fiziksel karşılığı yok; "rezerve" ekranda FIFO ile **hesaplanır** (`rezervasyonKarsilama`). | 078, 020, 210 |
| Alış rezervasyonu | Alış kaleminde `rezervasyonlar` jsonb; yoldaki miktar FIFO ile talebe dağıtılır (hesap). | 020 |
| İş verme | Stok hareketi YOK (ara proses istisnası: önceki ara prosesin fişi kesilir). Elle verilen miktar yalnız atamada (`ek.verilenHammaddeler`). | 080 |
| Tüketim | Proses **tesliminde** tek fiş (ÜRT): çıkış = elle verilen varsa o, yoksa reçete × adet; `-EkMalzeme` ek çıkış; `-İade` artan girişi; son proseste `-Giriş` mamul; işçilik ayrı cari fişi. | 079 |
| Rezervasyon düşümü | Teslim fişiyle aynı işlemde sunucu hesaplar (210: renk/ölçü anahtarı, iade düşümü, miktar üst sınırı, satır başı iz). | 210 |
| Artan | Öneri; sonraki teslimde mahsup (H3). Ustada kalan malzeme izlenmiyor. | 079, 205 |
| Eksi stok | Sunucuda engel yok; ekranda `serbest` eksi stokta 0'a kırpılır. | 020 |
| Geri alma | Fiş iptal işareti (fiş + satırlar), 210 iz tersine çevirir — ilk işlemin gerçek etkisi (canlıda doğrulandı, 216 / A). | 079, 210 |

Temel sorunlar (kullanıcının 1. bölümüyle eşleşmesi):
1. **Ustadaki malzeme depoda sayılıyor** — iş verildi ama teslim edilmediyse malzeme stokta duruyor; teslimde bir anda düşüyor.
2. **"Rezerve" fiziksel değil** — tam ihtiyaç yazılıyor; stok yoksa bile "ayrılmış" okunabiliyor. Aynı stok iki siparişe hesapta
   FIFO ile paylaştırılıyor, kayıtta ayrılmıyor.
3. **Tüketim = teslim edilen** — verilen malın tamamı teslimde tüketilmiş sayılıyor (artan girilmezse). Fire ayrı değil.
4. **Eksi stok mümkün** — malzeme girişi yazılmadan tüketim yazılabiliyor.

---

## 2. Korunacak / değişecek / kaldırılacak

**KORUNACAK**
- Fiş esası: her stok hareketi bir fişin satırı; `stk_fis` + `stk_hareket` + fiş defteri; istek kimliğiyle tekrar güvenliği (`uis_istek`
  kalıbı); fiş iptali tek sunucu işlemi.
- Geri almanın biçimi: **iptal işareti** (satırlar silinmez, ters yazılmaz; görünüm iptalleri saymaz). Bu, ilk işlemin kayıtlı satırlarını
  tam olarak geri alır — bugünkü reçeteden yeniden hesaplamaz (karar 7/K8).
- Reçete çekirdeği: renk / ölçü KİMLİĞİYLE eşleşme, "bu renkte kullanılmaz", grup kapsamı, `uretimProsesAdimlari` (ara prosesler dahil).
- İşçilik fişleri, mamul girişi, alış siparişi kalemi, sipariş–üretim bağı, çevrimdışı kilit ve yazma katmanı korumaları.

**DEĞİŞECEK**
| Bugün | Yeni |
|---|---|
| Hammadde çıkışı teslimde reçeteyle | İş vermede **UST** (depo → usta), teslimde **TÜK** (usta → tüketim) |
| `verilenHammaddeler` (atama jsonb) | UST fiş satırları |
| `-EkMalzeme` | ek UST fişi (aynı işe) |
| `-İade` (artan) | **İAD** fişi (usta → depo; hedef: aynı işin ayrılmışı ya da serbest) |
| `stok_rezervasyonlari` (tam ihtiyaç + `tuketilen`) | `uretim_ihtiyac` (talep, sabit görüntü) + `stk_tahsis` (fiziksel karşılığı olan ayırma) |
| Alış kalemi `rezervasyonlar` jsonb | `stk_tahsis` kaynak = alış kalemi ("yolda — bu işe bağlı") |
| 020 FIFO "rezerve" hesabı | kayıtlı ayırma bakiyesi |
| Ara proses: sonraki ana prosesin ilk atamasında bütün reçete | her ara proses kendi UST / TÜK fişi |
| Planlama ekranı "Rezerve / Serbest / Beklenen serbest" | bölüm 6'daki açık durum adları |

**KALDIRILACAK**
- 210 `rez_sunucu_hesap`, `rez_tuketim_iz`, `rez_sunucu_fis`, `rez_fis_iptal_tetik` (tüketim artık rezervasyondan değil usta hesabından düşer).
- 020 `teslimRezervasyonHesapla`, `oncekiRezervasyonsuzHesapla`, `geriAlRezervasyonHesapla`, `rezervasyonFarkiniUygula`; KR160–KR163
  bağlamı (KR161 / KR162 / KR163 zaten geçici güvenli duruştu).
- H3 artan mahsubu (ustada kalan malzeme kendi hesabında görünür; mahsuba gerek kalmaz).
- Eksi stok olasılığı ve ekrandaki 0'a kırpma (eksi stok sunucuda engellenir, kırpılacak değer kalmaz).

---

## 3. Model

### 3.1 Miktar türleri (her ürün–renk–ölçü varyantı, ürünün stok birimiyle)

| Ad (ekranda) | Ne | Defter | Fiziksel mi |
|---|---|---|---|
| **Depoda** | depodaki fiziksel mal | hareket, konum = depo | evet |
| ↳ **Bu işe ayrıldı** | depodaki malın bir siparişe / üretime / prosese ayrılmış kısmı | tahsis | hayır (sanal etiket) |
| ↳ **Depoda serbest** | Depoda − ayrılmış (her zaman ≥ 0) | hesap | — |
| **Ustada** | ustanın elindeki, belli bir işe ait mal | hareket, konum = usta + iş | evet |
| **Tüketildi** / **Fire** | üretimde kullanılan / kaybolan | hareket, tüketim satırı | çıkmış |
| **Yolda — bu işe bağlı** | alış siparişinde, bir işe bağlanmış, gelmemiş | alış kalemi + tahsis (kaynak alış) | hayır |
| **Yolda — serbest** | alış siparişinde bağsız, gelmemiş | alış kalemi | hayır |
| **İhtiyaç** | üretim başlatılırken reçeteden alınan sabit görüntü | `uretim_ihtiyac` | hayır |
| **Eksik — satın alınmalı** | ihtiyacın hiçbir şeyle karşılanmamış kısmı | hesap | hayır |

Toplam fiziksel mal = Depoda + Σ Ustada. Ayırma ve aktarım bunu değiştirmez; tüketim / fire / satış azaltır; alış / mamul girişi / sayım
fazlası artırır. **Aynı mal iki yerde sayılmaz:** usta konumu depodan çıkmış maldır; ayrılmış, depodakinin etiketidir (ayrı miktar değil).

### 3.2 Tablolar (öneri; adlar taslak)

- `stk_fis` (var) — yeni tür kodları (3.3); ek alanlar: `kaynak_fis` (bağlı olduğu önceki fiş), `uretim_id`, `proses`, `atama_id`,
  `personel_id`. `istek` tekil (tekrar güvenliği).
- `stk_hareket` (var, FİZİKSEL defter) — ek alanlar: `konum` (`depo` | `usta`), `personel_id`, `atama_id` (iş), `proses`, `satir_turu`
  (`tuketim` | `fire` | boş). Depo bakiyesi = Σ konum = depo; usta bakiyesi = Σ konum = usta, (personel, iş) başına.
- `stk_tahsis` (YENİ, SANAL defter) — `fis_id`, `varyant_id`, `siparis_id`, `kalem_id`, `uretim_id`, `proses`, `miktar` (±), `kaynak`
  (`depo` | `alis`), `alis_kalem_id`, `iptal`. Ayrılmış bakiyesi = Σ geçerli satır, anahtar (varyant, sipariş, üretim, proses).
- `uretim_ihtiyac` (YENİ) — üretim başlatılırken reçeteden yazılan sabit satırlar: `uretim_id`, `proses`, `varyant_id`, `birim`, `miktar`,
  `recete_satir_id`. Reçete sonradan değişirse ihtiyaç kendiliğinden değişmez; "ihtiyacı yenile" ayrı, görünür işlem.
- `stk_bakiye` (YENİ, türetilmiş + kilit noktası) — (varyant, konum, personel, iş) ve tahsis anahtarı başına anlık bakiye; aynı işlemde
  tetikleyiciyle güncellenir, eksiye düşerse işlem geri alınır. Doğruluğu defterden denetlenir (Σ hareket = bakiye). Karar 7/K9.

### 3.3 Fiş türleri ve etkileri

| Kod | Fiş | Fiziksel etki | Tahsis etkisi | Bağ | Ön koşul (sunucuda, aynı işlemde) |
|---|---|---|---|---|---|
| **AYR** | Rezervasyona aktarım | yok | + (iş) | sipariş, üretim, proses | Depoda serbest ≥ miktar |
| **ÇÖZ** | Rezervasyondan serbest bırakma | yok | − (iş) | aynı | iş ayrılmışı ≥ miktar |
| **DEV** | Ayırma devri (A işinden B'ye) — yalnız onaylı | yok | − A, + B | iki iş + onay + neden | A ayrılmışı ≥ miktar; yetki |
| **UST** | Ustaya malzeme teslim | depo −, usta(iş) + | − iş ayrılmışından (en çok onun kadar) | atama, personel | Depoda ≥ miktar; fazla kısım için kaynak açık: `serbest` (serbest ≥ fazla) ya da onaylı DEV |
| **TÜK** | Malzeme tüketimi (fire ayrı satır) | usta(iş) − | yok | atama, teslim | Ustada(iş) ≥ miktar |
| **İAD** | Ustadan iade | usta(iş) −, depo + | hedef = iş ise + (iş); serbestse yok | atama | Ustada(iş) ≥ miktar; yalnız fiilen gelen mal |
| **AKT** | Usta / iş arası aktarım | usta(A) −, usta(B) + | yok | iki atama | Ustada(A) ≥ miktar |
| **ALG** | Alış girişi (mal kabul) | depo + | bağlı alış kalemiyse aynı fişte + (iş) | alış kalemi | — |
| (var) | Satış çıkışı, mamul girişi, açılış, sayım | depo ± | satışta mamul tahsisi bugünkü koli yolu | — | çıkışta Depoda serbest ≥ miktar |

Her fiş tek sunucu işlemi: çıkış ve giriş tarafı (ör. UST'te depo − / usta +) aynı fişin satırlarıdır; biri yazılamazsa hiçbiri yazılmaz.
Aynı `istek` ile yeniden gönderim yeni fiş üretmez, ilk sonucu döner (bağlantı kopması güvenli).

**Geri alma** = fişin iptali (satırlar iptal işaretli; defter toplamından düşer). Sunucu, iptalden sonra hiçbir bakiyenin eksiye
düşmeyeceğini aynı işlemde denetler. Düşecekse ret ve **engelleyen sonraki fişler listelenir** (ör. "UST-1 geri alınamaz: TÜK-1 ve
İAD-1 bu malı kullanmış; önce onları geri alın"). Sıra her zaman sondan başa.

### 3.4 Değişmez kurallar (sunucu denetler, denetim sorgusu ölçer)

Her varyant için:
1. Depoda ≥ 0; her (usta, iş) Ustada ≥ 0; her iş ayrılmışı ≥ 0.
2. Σ ayrılmış (kaynak depo) ≤ Depoda → Depoda serbest ≥ 0. **Aynı stok iki işe ayrılamaz.**
3. Ustaya verilen = tüketilen + fire + iade edilen + başka işe aktarılan + ustada kalan (usta, iş başına).
4. Ayrılan = ustaya aktarılan + serbest bırakılan + devredilen + ayrılmış kalan (iş başına).
5. Toplam fiziksel = Depoda + Σ Ustada; AYR / ÇÖZ / DEV / UST / İAD / AKT bunu değiştirmez.

**Eşzamanlılık:** kilit sırası istek → üretim → atama → `stk_bakiye` satırları (varyant kimliği, sonra konum sırasıyla) → tahsis satırları
(anahtar sırasıyla). 208'deki "üretim → kalem → fiş → rezervasyon" sırasının devamı. Denetim kilit alındıktan sonra yapılır; iki cihaz
aynı serbest malı isterse ikincisi güncel bakiyeyi görür ve açık iletiyle reddedilir (kısmi yazma yok).

---

## 4. Beş prosesli örnek — planlamadan kapanışa

Sipariş SAT-A, mamul "Bot" 10 çift, üretim Ü1. Prosesler: Kesim → Saya → Kalfa → Montaj → Ambalaj.

| Proses | Malzeme | Reçete / çift | İhtiyaç |
|---|---|---|---|
| Kesim | Deri Kahve (desi) | 2 | 20 |
| Kesim | Astar (desi) | 1.5 | 15 |
| Saya | İplik (bobin) | 0.1 | 1 |
| Kalfa | Sünger 4 mm (m) | 0.05 | 0.5 |
| Montaj | Taban (çift) | 1 | 10 |
| Montaj | Yapıştırıcı (kg) | 0.02 | 0.2 |
| Ambalaj | Kutu (adet) | 1 | 10 |

Başlangıç: Deri depoda 50 (25'i başka sipariş SAT-B'ye ayrılmış → serbest 25); Astar 10; İplik 3; Sünger 0.5; Taban 0; Yapıştırıcı 1;
Kutu 20 (hepsi serbest).

**1 — Üretim başlatma:** `uretim_ihtiyac` 7 satır (yukarıdaki tablo). AYR-1 (tek fiş, proses başına satır): Deri 20 · Astar 10 · İplik 1 ·
Sünger 0.5 · Yapıştırıcı 0.2 · Kutu 10. Astar 5 ve Taban 10 **eksik** kalır (depoda yok — ayrılmış gibi gösterilmez).

| Malzeme | Depoda | Ayrılmış (Ü1) | Ayrılmış (başka) | Serbest | Eksik (Ü1) |
|---|---|---|---|---|---|
| Deri | 50 | 20 | 25 | 5 | 0 |
| Astar | 10 | 10 | 0 | 0 | 5 |
| Taban | 0 | 0 | 0 | 0 | 10 |
| İplik / Sünger / Yapıştırıcı / Kutu | 3 / 0.5 / 1 / 20 | 1 / 0.5 / 0.2 / 10 | 0 | 2 / 0 / 0.8 / 10 | 0 |

Fiziksel toplam değişmedi (AYR stok hareketi değil).

**2 — Satın alma:** ALS-1: Astar 5 (Ü1-Kesim'e bağlı), Taban 12 (10'u Ü1-Montaj'a bağlı, 2 bağsız). Stok ve ayırma değişmez. Ekranda:
Astar "Yolda — bu işe bağlı 5, eksik 0"; Taban "Yolda — bu işe bağlı 10, eksik 0; yolda serbest 2".

**3 — Mal kabul:** ALG-1: Astar depo +5 → aynı fişte tahsis Ü1-Kesim +5. ALG-2: Taban depo +12 → tahsis Ü1-Montaj +10; 2 serbest.
Astar: depoda 15, ayrılmış 15. Taban: depoda 12, ayrılmış 10, serbest 2.

**4 — Kesim, iş verme (usta U1):** UST-1: Deri 22 (20 Ü1-Kesim ayrılmışından + **2 fazla, kaynak: serbest stok** — fişte ayrı satır),
Astar 15 (ayrılmıştan). Deri: depoda 50 → 28 (ayrılmış SAT-B 25 + serbest 3); U1·Ü1-Kesim 22. Toplam fiziksel Deri 50 (değişmedi).

**5 — Kesim, teslim (10 çift):** U1 bildiriyor: Deri 19 kullanıldı, 1.5 fire, 1.5 artan geri getirildi; Astar 14 kullanıldı, 1 desi
ustada kaldı (getirmedi).
- TÜK-1: Deri −19 (tüketim) −1.5 (fire); Astar −14. Öneri reçeteden geldi (20 / 15); gerçek değerleri kullanıcı yazdı.
- İAD-1: Deri 1.5, U1 → depo; Kesim'in Deri ihtiyacı kalmadı → hedef **serbest**.
- Ustada kalan: **U1 · Ü1-Kesim · Astar 1** — ekranda görünür, sessizce sıfırlanmaz.
- Kesim kapanışı: Ü1-Kesim ayrılmışı Deri 0, Astar 0 → ÇÖZ gerekmiyor. Ustadaki 1 Astar için kullanıcı seçer: iade / başka işe aktar /
  fire. Örnekte sonra İAD-2: Astar 1 → serbest.

Denetim (U1, Ü1-Kesim): Deri 22 = 19 + 1.5 + 1.5 + 0 + 0 ✓; Astar 15 = 14 + 0 + 1 + 0 + 0 ✓. Tahsis Ü1-Kesim: Deri 20 = 20 + 0 + 0 ✓;
Astar 15 = 15 + 0 + 0 ✓.

**6 — Saya (U2):** UST İplik 1 → TÜK 1. **7 — Kalfa (U3):** UST Sünger 0.5 → TÜK 0.45 + fire 0.05.

**8 — Montaj (U4), kısmi teslim:** UST Taban 10, Yapıştırıcı 0.2.
- 1. teslim 6 çift: TÜK Taban 6, Yapıştırıcı 0.12 → **ustada kalan: Taban 4, Yapıştırıcı 0.08** (görünür).
- 2. teslim 4 çift: Taban 4; Yapıştırıcı 0.10 gerekti, ustada 0.08 var → TÜK ustadakini aşamaz: önce **ek UST 0.02** (kaynak serbest,
  0.8 vardı), sonra TÜK 0.10. Montaj bakiyeleri 0.

**9 — Ambalaj (U5):** UST Kutu 10 → TÜK 10. Mamul girişi: Bot 10 çift depoya (bugünkü `-Giriş` / koli yolu).

**10 — Kapanış:** Ü1'in bütün ayrılmışları 0, bütün usta bakiyeleri 0 → üretim kapanabilir (ikisinden biri sıfır değilse kapanış listeler,
kullanıcı ÇÖZ / İAD / AKT ile kapatır).

| Malzeme | Başlangıç | Alış | Tüketim | Fire | Son depoda | Ayrılmış | Serbest |
|---|---|---|---|---|---|---|---|
| Deri | 50 | 0 | 19 | 1.5 | 29.5 | 25 (SAT-B) | 4.5 |
| Astar | 10 | 5 | 14 | 0 | 1 | 0 | 1 |
| İplik | 3 | 0 | 1 | 0 | 2 | 0 | 2 |
| Sünger | 0.5 | 0 | 0.45 | 0.05 | 0 | 0 | 0 |
| Taban | 0 | 12 | 10 | 0 | 2 | 0 | 2 |
| Yapıştırıcı | 1 | 0 | 0.22 | 0 | 0.78 | 0 | 0.78 |
| Kutu | 20 | 0 | 10 | 0 | 10 | 0 | 10 |

Her satırda: başlangıç + alış − tüketim − fire = son depoda (ustada 0).

---

## 5. Özel durumlar

| Durum | Ne olur |
|---|---|
| **Fazla verme, serbest yeterli** | UST'te fazla kısım ayrı satır, kaynak "serbest stok". Serbest azalır; başka işin ayrılmışı değişmez. |
| **Fazla verme, serbest yetmiyor** | Kendiliğinden başka işten alınmaz → ret ("Deri serbest 3, istenen fazla 6"). Kullanıcı isterse önce onaylı **DEV** (SAT-B'den 3, neden + yetki); SAT-B'nin eksiği 3 artar ve görünür. |
| **Kısmi teslim** | TÜK teslim edilen adet kadar; kalan ustada görünür (örnek adım 8). |
| **Fire** | TÜK'te ayrı satır türü + neden; reçete / gerçek / fire raporlarda ayrı. |
| **İade, iş hâlâ istiyor** | İAD hedef = aynı iş → depo + ve iş ayrılmışı +. Ör. Montaj'ı bırakan usta 4 taban getirir; işi başka usta alacak. |
| **İade, iş istemiyor** | İAD hedef = serbest. "Artan" hesabı yalnız öneri; fiş ancak kullanıcı "geldi" deyince. |
| **Eksik stok** | UST / AYR / satış: depoda ya da serbestte yoksa ret; eksi stok oluşmaz. Kısmi miktarla verme açıkça seçilir. |
| **Sipariş iptali** | Bütün ayrılmışlar ÇÖZ fişiyle serbest. Ustadaki mal kendiliğinden kaybolmaz: iptal ekranı (usta, iş, miktar) listeler; İAD / AKT / fire seçilmeden üretim kapanmaz. Tüketilmiş mal tüketilmiş kalır. |
| **Üretim silme** | Geçerli UST / TÜK / İAD fişi ya da usta bakiyesi varken silinmez (bugünkü 076 / 199 kuralının genişlemesi); sırayla geri alınır ya da üretim "iptal"le kapatılır. |
| **Geri alma, sonraki hareket var** | UST-1 iptali, TÜK-1 bu malı kullandıysa reddedilir; ileti engelleyen fişleri sayar. Sıra: TÜK → İAD → UST → AYR. |
| **İki cihaz yarışı** | Deri serbest 3. Cihaz A: UST fazla 3 (Ü1). Cihaz B: AYR 3 (SAT-C). İkisi aynı `stk_bakiye` satırını kilitler; önce gelen yazar, ikinci güncel bakiyeyi (0) görüp reddedilir: "Deri serbest yetersiz: şimdi 0, istenen 3". Kısmi yazma ve eksi yok. |
| **Bağlantı kopması** | Aynı istek kimliğiyle tekrar → aynı fiş no; ikinci fiş yazılmaz (bugünkü `uis_istek` kalıbı). |
| **Reçete sonradan değişti** | İhtiyaç sabit görüntü; değişmez. "İhtiyacı yenile" farkı gösterir, kullanıcı onaylarsa ek AYR / ÇÖZ fişi. Geri alma eski fiş satırlarından. |

---

## 6. Planlama ekranı (öneri)

Üç görünüm, aynı sayılar:
1. **Üretim / sipariş görünümü** — proses × malzeme satırları.
2. **Malzeme görünümü** — bir varyantın bütün işlere dağılımı.
3. **Usta görünümü** — "kimde ne kadar, hangi işe ait".

Sütunlar ve sorular:

| Soru | Sütun | Açılınca |
|---|---|---|
| Ne gerekiyor? | İhtiyaç | reçete satırı, ihtiyaç görüntüsünün tarihi |
| Ne var? | Depoda (serbest + bu işe ayrıldı), Ustada | stok fişleri |
| Hangi işe ayrıldı? | Bu işe ayrıldı | AYR / ÇÖZ / DEV fişleri, sipariş · üretim · proses |
| Ne eksik? | Eksik — satın alınmalı | hesap: İhtiyaç − (ayrılmış + net ustaya verilen + yolda bağlı) |
| Ne yolda? | Yolda — bu işe bağlı / Yolda — serbest | alış siparişi ve kalemi |
| Kimde ne kadar? | Ustada (usta · iş) | UST / TÜK / İAD / AKT fişleri |
| Ne tüketildi? | Tüketildi · Fire | TÜK fişleri, reçeteye göre fark |

"Rezerve", "beklenen serbest", "kullanılabilir" gibi belirsiz etiketler kalkar; yalnız 3.1'deki durum adları kullanılır.

---

## 7. Kararlar (öneriyle)

| # | Karar | Öneri |
|---|---|---|
| K1 | Üretim başlatılınca ayırma otomatik mi? | Başlatma ekranı AYR önerisini gösterir, tek onayla tek fiş. Sessiz otomatik ayırma yok. |
| K2 | Stok yetmezse prosesler arası öncelik | Proses sırası (Kesim önce). |
| K3 | Siparişler arası öncelik | İlk ayıran alır. Başka işin ayrılmışı yalnız onaylı DEV ile (neden + yetkili). |
| K4 | Usta hesabının anahtarı | Personel + iş (atama). Aynı ustada iki işin malı karışmaz. |
| K5 | Fazla vermenin varsayılan kaynağı | Serbest stok; yetmezse ret; başka iş yalnız DEV ile. |
| K6 | Tüketim kaydı | Teslimde öneri = reçete × teslim adedi; kullanıcı düzeltir. Fire ayrı satır + neden. Tüketim ustadakini aşamaz (önce ek UST). |
| K7 | Proses kapanışında ustada kalan | Proses "tamamlandı" olabilir, ama "malzeme hesabı açık" işareti kalır. Üretim kapanışı tüm usta bakiyeleri 0 ister. |
| K8 | Geri alma biçimi | İptal işareti + sunucuda bağımlılık / bakiye denetimi (bugünkü, canlıda doğrulanmış yol). Ters fiş yazılmaz. |
| K9 | Bakiye ve kilit | `stk_bakiye` (aynı işlemde güncellenen, satır kilitli) + defterden denetim. Alternatif: her işlemde toplam + danışma kilidi — daha az tablo, daha yavaş. |
| K10 | Birim | Ürün başına tek stok birimi; dönüşüm (top → metre) ilk aşamada yok. |
| K11 | Yarı mamul (proses çıktısı) stokta izlensin mi? | İlk aşamada hayır; proses ilerlemesi bugünkü gibi. Mamul girişi son proseste. |
| K12 | Alış kabulünde bağlı ayırma | Evet, aynı fişte (alış kalemi bir işe bağlıysa). Bağsız kısım serbest. |
| K13 | Ayrılmış malın fiziksel yeri | Sanal (aynı depo, raf ayrımı yok). |
| K14 | Geçiş | Temiz başlangıç + sayımla açılış (bölüm 8). Dönüştürme önerilmez. |
| K15 | İhtiyaç yenileme | Yalnız açık işte, fark gösterilerek, onayla. |

---

## 8. Deneme verileri ve geçiş (onaysız sıfırlama YOK)

0. **Sınıflama (salt okur):** 217'yi canlıda çalıştırın; sonucu birlikte okuyalım. Hiçbir şey değişmez.
1. **Karar:** her sınıf için (aşağıdaki tablo) ne yapılacağı kullanıcıyla.
2. **Yan yana kurulum:** yeni tablolar / işlevler önce yerelde, sonra deneme projesinde; eski yol açık, yeni yol kapalı. Uçtan uca bölüm 4
   + bölüm 5'in her satırı sınanır.
3. **Kesim günü (ayrı onaylar):**
   - sürüm kapısıyla eski istemci yazmaları kapanır;
   - açık deneme işleri olağan geri alma yoluyla kapatılır (SAT-1020 / 10009'daki gibi, adım adım, 216 tarzı önce / sonra ile);
   - eski deneme kayıtları **silinmez, arşive alınır** (salt okur);
   - fiziksel sayım → her varyant için AÇILIŞ fişi (kullanıcının saydığı miktar, onayla);
   - yeni yol açılır.
4. Eski tablolar (`stok_rezervasyonlari`, alış kalemi `rezervasyonlar`, 210 izleri) salt okur arşivde kalır; ekranlar yeni defterden okur.

**Mevcut yanlış stokların sınıfları (217) ve yeni modeldeki karşılığı:**

| Sınıf | Ne | Tür | Yeni modelde |
|---|---|---|---|
| K1 | eksi stok, hiç giriş yok | KAYIT | Mal girişi yazılmamış. Sayımla açılış düzeltir; yeni modelde oluşamaz (ret). |
| K2 | eksi stok, girişten fazla çıkış | KAYIT | Eksik alış / açılış ya da fazla çıkış. Sayım karar verir; oluşamaz. |
| K3 | fişi olmayan hareket | KAYIT | Fişsiz hareket kuralına aykırı; arşiv + sayım. |
| K4 | varyantı olmayan hareket | KAYIT | Stoğa yansımıyor; incelenir. |
| K5 | geçerli fişte iptal satır | KAYIT | Kısmi iptal; yeni modelde fiş bütün olarak iptal edilir. |
| H1 | rezervasyon tüketileni > miktar ya da eksi | HESAP | Sayaç modeli kalkar (tahsis Σ, ≥ 0 denetimli). |
| H2 | sahipsiz rezervasyon | HESAP | Hayalet talep; arşiv. Yeni modelde ayırma iş kapanınca / iptalde ÇÖZ ile kapanır. |
| H3 | teslim alınmış alış kaleminde açık rezervasyon | HESAP | Kabulde aynı fişte ayırmaya dönüşür; açık kalamaz. |
| H4 | silinmiş üretime bağlı geçerli hareket | HESAP | Silme bakiyesi / fişi varken engellenir. |
| H5 | iadesi çıkışı aşan üretim fişi | HESAP | İAD ustadakini aşamaz. |
| E1 | "rezerve" > fiziksel stok | EKRAN | "Rezerve" tam talepti; yeni ekranda "Bu işe ayrıldı" (≤ depoda) ve "Eksik" ayrı. |
| E2 | eksi stokta serbest 0 | EKRAN | Kırpma açığı gizliyordu; eksi oluşamaz. |
| E3 | açık işin malzemesi depoda sayılıyor | EKRAN | Ustadaki mal depo stoğunda görünüyordu; "Ustada" ayrı. |
| E4 | elle verilen yalnız atamada | EKRAN | UST fiş satırı. |

217 yerel sınaması: boş kopyada 14 sınıfın hepsi 0. Her sınıfı tetikleyen örnek veride hepsi beklenen satırı buldu (K1–K5, H1–H5, E1–E4).
Canlı sonuç bilinmiyor; deneme kapanışından sonra SAT-1020 / 10009 malzemeleri K1'den çıktı (216: sekiz malzeme 0, Deri KS 131).

---

## 9. Açık sorular (kullanıcıya)

1. Bölüm 7'deki kararlar (özellikle K1, K3, K4, K7, K9, K14).
2. Ustalar arası aktarım (AKT) gerekli mi, yoksa iade + yeniden verme yeterli mi?
3. Fire nedenleri sabit liste mi, serbest metin mi?
4. DEV (ayırma devri) yetkisi kimde olsun (yönetici / her kullanıcı)?
5. Ambalaj malzemeleri (kutu, koli) aynı modelle mi izlensin, yoksa bugünkü koli yolu mu kalsın?
