# AÇIK-1 (beden kapsamı, Paket R sürüm 14) ve AÇIK-2 (istemci sürüm kapısı) — 1 Aralık 2026

**Hiçbiri canlıya uygulanmadı.** Paket R kurulumu, `min_istemci_surum` değişikliği, main, `surum.json` ve yayın ayrı onay ister.

## 1. Canlı salt okur: 110 (sonucu bekleniyor)

`110-canli-istemci-surum-salt-okur.sql` (SHA-256 `d934ae6ec65de035b079882de6d2f5df3997c619dfde03df43b7d479a83fdfcb`, `197b93d`):
kapının mevcut değeri ve tetikleyicili tablolar, başlıksız yazma izi (≤1.743), ÜRT fişlerinde istemci kuşağı (işaretli = 1.744.69+,
işaretsiz = öncesi) ve 1.744.90 yayınından sonra işaretsiz ÜRT fişi.
**Sınır:** istemcinin TAM sürümü sunucuda saklanmaz — başlık (`x-atolye-surum`) ve `fis_kes` yükündeki `istemci.surum` yalnız kapıyla
karşılaştırılır, kaydedilmez. "Son yazan sürüm" bu yüzden ancak kuşak olarak (işaret var / yok, başlık var / yok) ölçülebilir.

## 2. AÇIK-1 — Paket R sürüm 14 (KR096)

**Kural:** işaretli teslimde, bu teslimde adedi olan HER beden için, adımın emrin rengine uyan her hammadde grubunda (hammadde + açıklama —
istemcinin onay kapısı `receteKapsamEksikleri` ile aynı gruplama) o bedene düşen satır (`rct_teslim_bedeni`, ölçü KİMLİĞİYLE; kimlik yoksa
ad) ya da "Tüm Bedenler" satırı olmalı. Yoksa **KR096** — mamul girişi ve tüketim birlikte reddedilir (tek işlem; hiçbir şey yazılmaz).
Yalnız BU teslimin bedenlerine bakılır (kısmi teslim meşru). Kapsam dışı: elle verilen / önceki kısmi teslimde düşülen anahtar
(adetten bağımsız), tamirde seçilmeyen hammadde, eski kalan iş (`hammaddeDusuldu`), işaretsiz fiş (→ AÇIK-2).
İleti: `KR096: Reçetede "Dikim" adımında "ASTAR" için "41" bedeninin satırı yok — teslim kaydedilmedi. Reçeteye bu bedenin satırını ekleyin (ürün: …).`

| Senaryo (`r-beden-kapsam-sina.sh`) | R14 | R13 (önce) |
|---|---|---|
| B1 40 + 41 emrinde YALNIZ 41 teslimi (reçete 40 + 41) | kabul ✓ | kabul |
| B2 41 kapsamsız (reçete yalnız 40), 41 teslimi | **KR096**; fiş / hareket / varyant / atama / miktar AYNI ✓; ileti ilk 160 karakterde ✓ | kabul (ASTAR düşmez) |
| B3 aynı reçete, tam teslim 40 + 41 | KR096 ✓ | kabul |
| B4 AÇIK ÜRETİMDE REÇETE DEĞİŞİKLİĞİ (iş verildikten sonra 41 satırı silindi) | 41 teslimi KR096 ✓ · 40 teslimi kabul ✓ | kabul |
| B5 HURDA TELAFİSİ emri (istemcide onay kapısı yok) | KR096 ✓ | kabul |
| B6a ÖLÇÜ ADI DEĞİŞİKLİĞİ (kayıt + satır "41 Geniş" / b-41, emir eski adla "41") | kimlikle kapsanır, kabul ✓ | kabul |
| B6b satır eski adla, kimliği yeniden adlandırılmış kayıtta | mevcut satır kuralı KR081 (R14'ten bağımsız) ✓ | KR081 |
| B7 aynı ad farklı kimlik (satır "41" / b-41x) | KR096 ✓ | kabul |
| B8 yalnız "Tüm Bedenler" · B9 tamir, seçili hammadde yok | kabul ✓ | kabul |
| B10 eski istemci (işaretsiz) | kabul — AÇIK-2 sürüm kapısıyla kapanır ✓ | kabul |
| **Toplam** | **14 / 14** | 12 / 12 (B2–B5, B7 kabul = açık) |

Ekran: `ekran-uretim-cikan` 1.744.94 × R14 14/14 — UB (Ütü satırı yalnız 41, teslim 40) KR096 ile durur, ekranda neden ve yapılacak iş.

**Var olan sınamada beklenti değişikliği (gerekçeli):** `r-teslim-beden` F2 / F3 — form açıkken reçete değişikliği teslim edilen bir bedeni
kapsamsız bırakıyor; R14'te kapsam denetimi miktar karşılaştırmasından önce çalıştığı için ret kodu KR093 → KR096 (teslim yine
reddedilir). Beklenti sürüme bağlandı; ilk koşu (62 / 2) `sonuc-s14/r-teslim-beden-ILK-…` dosyasında.

## 3. AÇIK-2 — minimum istemci sürümü (kesin öneri)

**Kapının kodu** (`stok-v2/fis-defteri.sql`, `stk_istemci_koru`, 38 ERP tablosunda tetikleyici — `fis_kes`'in yazdığı tablolar dahil):
başlık `x-atolye-surum` X.Y.Z değilse ya da `string_to_array(surum,'.')::int[] < string_to_array(alt,'.')::int[]` ise **AT001** ("Uygulama
eski … uygulamayı yenileyin"), hiçbir yazma yapılmaz. **Yalnız numaraya bakar; kod tabanını bilmez.** Her istemci başlığa kendi `SURUM`
sabitini koyar (`src/030-supabase.jsx:518`; 1.744.21 / 1.744.48 / 1.744.91 / 1.744.95 / 1.744.94 kaynaklarında doğrulandı).

**Önceki ifademdeki çelişki:** "alt sınır 1.744.90" ile "1.744.91 ve öncesi durur" birlikte doğru değildi. Alt 1.744.90'da 1.744.91
**geçer** (91 > 90), oysa kodu 1.744.48'dir ve tüketim işareti yoktur. Sınama (`surum-kapisi-sina.sh`, gerçek tetikleyici, 10 / 10):

| Sürüm | Yayımlandı (surum.json geçmişi) | Kod tabanı | İşaret | alt 1.744.90 | alt 1.744.93 |
|---|---|---|---|---|---|
| başlıksız | — | 1.743 öncesi | yok | AT001 | AT001 |
| 1.744.21 … 1.744.48 | evet (1.744.21, 22, 32, 33, 34, 36, 37, 44, 46, 48) | kendisi | yok | AT001 | AT001 |
| 1.744.84 / 1.744.88 | hayır (geri dönüş dalı) | 1.744.48 | yok | AT001 | AT001 |
| 1.744.85 / 1.744.87 / 1.744.89 | hayır — ama dosyası main'de, adresle açılabilir | aday | var | AT001 | AT001 |
| **1.744.90** | **evet — YAYINDA** | kendisi | var | **geçer** | AT001 |
| **1.744.91** | hayır; dosyası main'de YOK (sitede 404) | **1.744.48** | **yok** | **geçer** | AT001 |
| 1.744.92 | hayır (seçenek) | 1.744.90 + gösterim | var | geçer | AT001 |
| 1.744.93 / 1.744.95 | hayır (geri dönüş) | 1.744.90 | var | geçer | geçer |
| 1.744.94 | hayır (aday) | 1.744.90 + AÇIK-4 | var | geçer | geçer |

Teslim yolu da aynı: alt 1.744.90 iken işaretsiz ÜRT teslimi başlık 1.744.48 ile AT001 (fiş yazılmadı), başlık 1.744.91 ile **yazıldı**.

**Öneri (iki aşama; her biri ayrı onaylı canlı yazma):**
1. **Şimdi — alt sınır `1.744.90`.** Yayımlanmış her işaretsiz sürümü (≤1.744.48) ve başlıksız istemciyi durdurur; yayındaki 1.744.90 ve
   geri dönüş 1.744.93 / 1.744.95 geçer. Geçen tek işaretsiz numara 1.744.91'dir: hiç yayımlanmadı, dosyası BUGÜN main'de yok (sitede 404).
   **Düzeltme (§6):** 404 yalnız bugünkü yayın durumudur; "hiçbir cihaz yükleyemez" bir güvence DEĞİLDİR.
2. **1.744.94 yayınından ve gözlemden sonra — alt sınır `1.744.93`.** 1.744.91'i numarayla da kapatır; geri dönüş 1.744.93 / 1.744.95 geçer;
   1.744.90'da kalmış açık sekmeler yenileyene kadar yazamaz (AT001 "uygulamayı yenileyin"). 1.744.94 yayınından ÖNCE uygulanamaz
   (yayındaki 1.744.90'ı durdurur).
Önkoşul: 110'da kapı tetikleyicisinin canlıda 38 tabloda kurulu olduğu ve mevcut değer görülür; uygulama dosyası (mevcut değer → yeni
değer, koşullu, geri alma ile) 110 sonucu gelince hazırlanır.

## 4. Dosyalar

| Bileşen | Dal · commit | SHA-256 |
|---|---|---|
| Paket R sürüm 14 `78-r-uygula.sql` | `claude/paket-r-s14` · `bdb67f5` | `98b782d92ee21702d6d03ca8570ac4bb293d3d8a9241132c9cdf1ed80480bd21` |
| `78-r-durdur.sql` / `78-r-surdur.sql` | aynı | `7d7eed9d3aacab5c031663cae67f856bee53198064f579e7f98ffb8c1f152282` / `45c69f67d8336ec32ce300d12dde2098c85fb2919f34fbd179a608793924d74b` |
| `78-r-geri-al.sql` / `78-r-durum-salt-okur.sql` | aynı (R11 ile aynı) | `a9f067c1…f724cf` / `de311258…25365d` |
| R14 → R11 geri iniş | `5de7526` | `92857e1a62b947630c1356a3b388e7f3b7b3701a3a4712856f21b7eb6f061f9d` |

R14, R13'ü (KR095) ve R12'yi (KR094) içerir. İstemci tarafı değişmedi (1.744.94 / 1.744.95 aynı).

## 5. Paket R sürüm 14 zinciri (`claude/paket-r-s14` `fd157fb`, `test/inceleme/sonuc-s14/OZET.txt`)

| Sınama | Sonuç |
|---|---|
| şablon 11 → 14 (canlı yol) | sürüm 14 · `99|GENEL|KURULU` |
| r-beden-kapsam (yeni) | R14 14/14 · R13 12/12 (önce: B2–B5, B7 kabul) |
| r-recete-acik · r-yerine · y · s · r-sunucu | 24/24 · 28/28 · 38/38 · 30/30 · 149/149 |
| r-teslim-beden | 64/64 — ilk koşu 62/2: F2 / F3 ret kodu KR093 → KR096 (teslim yine reddedilir; kapsam denetimi miktar karşılaştırmasından önce). Beklenti sürüme bağlandı; R13'te de 64/64 |
| kurulum / geri alma LF·CRLF dört sıra · yükseltme 9 → 14, 13 → 14 · geri iniş 14 → 11 | hepsi özgün / birebir R11 |
| surum-kapisi (AÇIK-2) | 10/10 |
| 1.744.94 ekran | çıkan 14/14 (UB KR096) · açılış 4/4 · reçete 12/12 · emir 8/8 · kısmi 8/8 · teslim × beden 4/5 → madde 3 aynı gerekçeyle (KR093 → KR096) sürüme bağlandı, tek başına 5/5 · ürün kartı 10/11 → madde 5a: zincirde istemci pasif rengi tıklamadan önce tazeledi ve isteği hiç göndermedi (ön koşul sağlanmadı; varyant açılmadı, R14 ile ilgisiz), tek başına 11/11 — ön koşul zamanlamaya bağlı, sınamanın bunu ayrıca bildirmesi önerilir (yapılmadı) |
| 1.744.95 ekran | çıkan 9/14 (UB artık sunucuda duruyor; 5 beklenen eski gösterim) · açılış 1/4 (beklenen) · öteki zincirler 1.744.94 ile aynı (teslim × beden 5/5, ürün kartı 11/11) · durdurma 2/3 (R'den bağımsız) |
| 1.744.91 | reçete rengi 2/3 (bilinen yol 3) · kimliksiz 3/3 · durdurma 3/3 |
| r-api (yerel Supabase) | 29/29 + 67/67 |

## 6. Düzeltmeler ve yeni bulgular (1 Aralık, 110 canlı sonucundan sonra)

### 6.1 "1.744.91'i hiçbir cihaz yükleyemez" — yanlış güvence
404 yalnız bugünkü yayının (main → Pages) durumunu gösterir. 1.744.91 HTML'i `claude/geri-donus-1744-91` dalında durur; dal main'e
birleşirse ya da dosya indirilip başka yerden (yerel dosya, başka bir sunucu) açılırsa çalışır: içinde yayın anahtarı (publishable) ve
sunucu adresi gömülüdür, başlığa "1.744.91" yazar. Alt sınır 1.744.90 bu istemciyi GEÇİRİR. Güvence ancak (a) alt sınırın 1.744.91'in
üstünde olması ya da (b) sunucunun işaretsiz üretim teslimini sürümden bağımsız reddetmesiyle sağlanır (§6.3).

### 6.2 110 canlı sonucu — kapı ve fiş kuralları KAPALI
`min_istemci_surum = BOŞ · fiş kuralları açık = false` · tetikleyici 38 tabloda kurulu · başlıksız yazma: hiç yok · ÜRT fişleri:
27 Kasım işaretsiz 3 (3 iptal), 30 Kasım işaretsiz 2 (2 iptal), 1 Aralık işaretli 7 (6 iptal) · yayından sonra işaretsiz ÜRT: 0.
**Sonuç:** kapı hiç açılmamış; fiş kuralları (9) da açılmamış. `fis_kural_aktif()` = `fis_aktif OR min_istemci_surum dolu` → alt sınırı
doldurmak fiş kurallarını da AÇAR (hareket yalnız fis_kes ile, silinmez, kesilmiş fiş değişmez). `10-surum-kapisi-ac.sql` bu yüzden
9'un uygulanmış olmasını şart koşar. "Alt sınır 1.744.90" önerisi = iki ayrı canlı değişiklik (9 + 10); yayındaki 1.744.90 ile fiş
kuralları açıkken tam sınama yapılmadı (yerel şablonlar da `fis_aktif = false`).

### 6.3 AÇIK-2 için iki yol (karar bekliyor; hiçbiri uygulanmadı)
- **A · 9 + 10:** fiş kuralları + sürüm kapısı. Geniş etki; önce 1.744.90 / 1.744.94 tam takımı ve ekran zincirleri fiş kuralları AÇIK
  şablonla koşulmalı; kapı yalnız numaraya bakar (1.744.91 boşluğu sürer, §3).
- **B · dar sunucu kuralı (önerilen):** Paket R'de `Üretim` türü, üretim kimlikli fiş işaretsizse (`fis.ek.receteTuketimi` yok) teslim
  reddedilir. Üretim fişini yalnız `uretimTeslimSunucuYuku` (079 teslim, 080 ara proses) kurar ve 1.744.69'dan beri HER zaman işaretler
  (kaynak doğrulandı; `110-navigasyon`'daki `tur: "Üretim"` fiş değil, bildirim öğesi). Sürüm başlığına bakmaz → 1.744.91 dahil her
  işaretsiz istemciyi durdurur; fiş kurallarını açmaz; öteki yazmalara dokunmaz. Yazılması + sınanması gerekir (R15).

### 6.4 1.744.95 durdurma kipi sınamasındaki kalan madde
`ekran-recete-renk-tuketim` (PAKET_V, `b12_vosyr14d` durduruldu) madde 3 "uyumlu satırla meşru teslim geçti" beklentisi ESKİ istemci
içindir. 1.744.95 (1.744.90 kodu) durdurmada `rct_surum()` = 0 görür ve reçeteli tüketimi HİÇ göndermez: "Sunucudaki reçete tüketim
denetimi eski (sürüm ?, gereken 9) — … hiçbir şey yazılmadı". **Durması gereken bir yazma GEÇMİYOR; tersine meşru teslim de duruyor.**
Kayıt sayıları önce = sonra (fiş 1→1, stok hareketi 4→4, varyant 10→10, atama teslim false→false), stok miktarları aynı → **stok etkisi
yok.** R11 durdurmada da aynı (103 §4b) — Paket R sürümünden bağımsız, paketin tasarımı ("istemci de göndermez").

### 6.5 "Önceki kısmi teslimde düşülmüş hammadde" — 20 + 12 = 32 çift (`r-kismi-32-sina.sh`, R14 24/24, R13 23/23)
Emir 40 × 20 + 41 × 12; reçete ASTAR 40: 2/çift, 41: 3/çift, DİĞER Tüm Bedenler 1/çift.

| Durum | 1. kısmi (40 × 20) | 2. kısmi (41 × 12) | Toplam (ASTAR / DİĞER / mamul) = tam teslim |
|---|---|---|---|
| M0 elle yok | −40 / −20 / +20 | −36 / −12 / +12 | −76 / −32 / +32 ✓ |
| M1 tamamı elle (ASTAR 80, DİĞER 34) | −80 / −34 / +20 | 0 / 0 / +12 | −80 / −34 / +32 ✓ |
| M2 karma (ASTAR elle 80) | −80 / −20 / +20 | 0 / −12 / +12 | −80 / −32 / +32 ✓ |
| M3 reçetede ASTAR 41 YOK, ASTAR elle 80 | −80 / −20 / +20 | 0 / −12 / +12 — R14 muafiyeti, kabul | −80 / −32 / +32 ✓ |
| M4 aynı reçete, ASTAR elle VERİLMEDİ | −40 / −20 / +20 | **R14 KR096** (R13'te kabul) | 12 çift ASTARSIZ giriş yok ✓ |

Çift tüketim (kalan teslimde elle ASTAR ikinci kez; düşülmüş ASTAR reçeteden yeniden) ve eksik / fazla (DİĞER yok; DİĞER 32) denemeleri
KR093 ile reddedildi, hiçbir şey değişmedi. Muafiyet yalnız düşülen / elle verilen anahtara uygulanır (M3 ↔ M4).
