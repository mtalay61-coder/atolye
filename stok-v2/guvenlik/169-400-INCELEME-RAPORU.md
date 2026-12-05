# 169 — #400 Tüketim hassasiyeti: tek inceleme raporu (4 Aralık; 5 Aralık ikinci inceleme turu §8)

**PR durumu: TASLAK.** İncelemeye sunuldu, "hazır" işaretlenmedi. Bu raporun hiçbir yeri PR'ı hazır saymaz.
**Onay yok:** main'e birleştirme, 163 sunucu kurulumu, `surum.json` değişikliği ve yayın yapılmadı. Her biri ayrı onay ister;
her geri dönüş adımı da ayrı onay ister. Canlı veriye dokunulmadı. Geçmiş hareketler düzeltilmez.

## 1. Dal ve kod başı

| | |
|---|---|
| Dal | `claude/tuketim-hassasiyet` (PR #400, taslak) |
| İncelenen kod başı | ilk tur `392f583` (1.744.130); **ikinci tur `22b6b13` (1.744.148, §8)** |
| Taban (main) | `dcd23b75c83ac745ef4f0594adb49e8e0b25c1bc` (yayında 1.744.124, Paket R 17) |
| Bu raporun commit'leri | ilk tur yalnız belge/test ekledi. İkinci tur kodu değiştirdi (`9067e46`: 050, 079, 080, 285, 015) — ayrıntı §8. Dalın son başı PR'da yazılıdır. |

## 2. Aday ve geri dönüş dosyaları (tam SHA-256)

| Dosya | Rol | SHA-256 |
|---|---|---|
| `atolye-erp-v1.744.148.html` | **aday** (ikinci tur, son) | `13d2aac3d1934b5bef829092d143985a8cd00861bf04e27d00853d2fd456db40` |
| `atolye-erp-v1.744.149.html` | **geri dönüş** (1.744.124 kodu) | `88cad77fb649e3cecea5103a62f6e79a1c735f7d383c2042eb2253a96df895bc` |
| `atolye-erp-v1.744.141.html` / `-142.html` | TERK (ikinci turun ilk derlemesi; tam koşuda yan etki, §8.7) | `43d792bd…a711` / `3de57654…f145` |
| `atolye-erp-v1.744.130.html` | TERK (ilk tur adayı; yalnız "önce" ölçümünde kullanıldı, yayınlanmaz) | `35db73e97b10ef8ad3b351ce979e9e2fd6c629130c3d83111dcb301884eb8a75` |
| `atolye-erp-v1.744.131.html` | TERK (ilk tur geri dönüşü) | `534c421f6eb0b21d29f5c097bb2beaff681c8df1d8075fc4b6f2f77416d9f2f4` |

129–147 TERK numaralarıdır: hiçbiri yayınlanmadı, ama derlenip dallarda durdukları için bir cihaz birine geçmiş olabilir
varsayımıyla yeniden kullanılmaz, yeniden derlenmez (167). 1.744.149 ile yayındaki 1.744.124 arasındaki fark 9 satırdır (ilk turdaki 131 ile aynı biçim): başlık, `SURUM`, `SURUM_NOTU`, sürüm geçmişindeki bir kayıt ve hata
ekranındaki sürüm metni. Geri dönüş numarası adaydan yüksektir, çünkü açık uygulama yalnız yukarı geçer (167). Geri dönüş sırası
sınamasında kullanılan 131 ağacından derlenen dosyanın hash'i dalda duran dosyayla aynıdır.

## 3. Sunucu paketi 163 (Paket R 18) ve salt okur 164

| Dosya | SHA-256 |
|---|---|
| `stok-v2/guvenlik/163-tuketim-hassasiyet-r18-uygula.sql` (kurulum) | `7d91b41aece1880b78818b03ff353647be1263bc583786e48213d573ed0b3841` |
| `stok-v2/guvenlik/163-tuketim-hassasiyet-r18-geri-al.sql` (geri alma) | `a86f55c415931bbf13bf5950bcd5e2434f235c5cf69f0ada4ae629bee0ee510d` |
| `stok-v2/guvenlik/164-tuketim-hassasiyet-salt-okur.sql` (salt okur döküm) | `67f0273ab69cbce52484832cf200919b98cd7c93187bb0abe9b272a05a5d0116` |

163 yalnız `rct_teslim_fis_denetle` ile `rct_surum` işlevlerini değiştirir. Kurulumdan önce parmak izi korkuluğu R17 gövdesini doğrular.
Geri alma R17 gövdesini birebir geri yükler. Tablo yapısı ve veri değişmez.

## 4. main'e göre dosya listesi (`git diff --name-status dcd23b7...392f583`)

İstemci kaynağı (M):
- `src/015-sabitler.jsx`
- `src/020-rezervasyon.jsx`
- `src/030-supabase.jsx`
- `src/050-tarih-proses.jsx`
- `src/055-recete.jsx`
- `src/078-planlama.jsx`
- `src/079-uretim-teslim.jsx`
- `src/080-proses-ver.jsx`
- `src/230-mrp.jsx`
- `src/305-teslimalma.jsx`
- `src/310-uretimkarti.jsx`
- `src/.satir-haritasi.json`

Derlenmiş (A):
- `atolye-erp-v1.744.130.html`
- `atolye-erp-v1.744.131.html`

Sunucu (A):
- `stok-v2/guvenlik/163-tuketim-hassasiyet-r18-uygula.sql`
- `stok-v2/guvenlik/163-tuketim-hassasiyet-r18-geri-al.sql`
- `stok-v2/guvenlik/164-tuketim-hassasiyet-salt-okur.sql`

Belge:
- `DEVAM-NOTU.md` (M)
- `stok-v2/guvenlik/167-YAYIN-SIRASI.md` (A)

Test (A/M):
- `test/birim-tuketim-hassasiyet.js`
- `test/birim-surum-sirasi.js`
- `test/derle.js`
- `test/kosu.sh`
- `test/inceleme/ekran-tuketim-hassasiyet.js`
- `test/inceleme/r18-162-birlikte-sina.sh`
- `test/inceleme/tuketim-birlesim-kos.sh`
- `test/inceleme/tuketim-js-pg-esitlik.js`
- `test/inceleme/sonuc-*.txt` (9 dosya)

Bu raporla gelenler:
- `stok-v2/guvenlik/169-400-INCELEME-RAPORU.md`
- `test/inceleme/geri-donus-sirasi-sina.sh`
- `test/inceleme/sonuc-geri-donus-sirasi.txt`

İkinci tur (`9067e46` ve sonrası) ekledi / değiştirdi: `src/285-barkod-atolye.jsx` (M), `atolye-erp-v1.744.141.html` ve
`-142.html` (A), `test/inceleme/ekran-cift-okutma.js`, `ekran-ussu-katsayi.js`, `ekran-eski-yol-ret.js` (A), 14 yeni `sonuc-*.txt` (§8.4),
`geri-donus-sirasi-sina.sh` (ağaç parametreli), 050 / 079 / 080 / 015 (M). 130 / 131 HTML'leri dalda kalır (terk; §2).

`surum.json` listede yok: değişmedi. Silinen yayın HTML'i yok.

## 5. Geri dönüş sırası (kullanıcı: "130 istemcisi, 163 geri alınıp R17'ye dönüldüğünde de çalışmalı; ardından 131'e geçilebilmeli. Geçmiş hareketler değişmemeli.")

İlk tur 130→131 ile, ikinci tur **141→142 ile yeniden koşuldu: 14/14** (`sonuc-geri-donus-sirasi-141-142.txt`). Aşağıdaki tablo ilk turdur; adımlar aynı, numaralar 130→141, 131→142.

Sınama yerel PostgreSQL ve Chromium üzerinde, tek veritabanında baştan sona yürür. Şablon R17 + 156 + 163'tür (`b17_156_r18`).
Kullanılan betik `test/inceleme/geri-donus-sirasi-sina.sh`; sonuç `test/inceleme/sonuc-geri-donus-sirasi.txt` dosyasında.

| Adım | Ne yapıldı | Sonuç |
|---|---|---|
| 0 | Başlangıç `rct_surum()` | 18 ✓ |
| 1 | 1.744.130 + R18: C1 işi verildi, teslim alındı | ortak kural (6 hane) ✓. Parmak izi alındı: 28 satır |
| 2 | **163 geri alındı** | hatasız ✓, `rct_surum()` 17 ✓, adım 1 satırları değişmedi ✓ |
| 3 | **1.744.130 + R17** (aynı veritabanı): C2 işi verildi, teslim alındı | kuralı sunucudan R17 olarak okudu, eski kural (2 hane) uygulandı ✓; adım 1 satırları değişmedi ✓ |
| 4 | `surum.json` → **1.744.131**: 131, 130'dan yeni (açık cihaz kendiliğinden geçer) ✓. 131 + R17: K4 işi verildi, teslim alındı | eski kural ✓; adım 1 ve 3 satırları değişmedi ✓; C1'in R18'de yazılmış tüketimi (KOLI 1) aynen duruyor ✓ |
| Bozma | Bir hareketin miktarı işlem içinde 0,000001 değiştirildi, sonra ROLLBACK | iz FARKLI çıktı ✓; ROLLBACK sonrası iz yine aynı ✓ (denetim gerçekten çalışıyor) |

**Sonuç: 14/14 geçti.**

Parmak izi o ana dek yazılmış bütün `stk_hareket`, `stk_fis` ve `uretim_atamalari` satırlarını kapsar. Hareketlerde miktar, ürün,
varyant, fiş ve iptal bilgisi; fişlerde tür, iptal ve üretim bağı; atamalarda `ek` (verilen) ve tamamlandı bilgisi izlenir.

Ne demek:
- Geri alma geçmiş hareketlere dokunmaz. R18 döneminde 6 haneyle yazılmış tüketim olduğu gibi kalır; hiçbir şey düzeltilmez.
- Geri alındıktan sonra yeni teslimler eski kuralla yazılır.

Not: ilk koşuda parmak izi sorgusu `psql -c` ile verildiği için değişken yerleşmedi. İki taraf da boş döndü ve denetim yanlışlıkla geçti.
Düzeltildi: sorgu artık stdin'den veriliyor, boş ya da hatalı iz KALDI sayılıyor ve bozma denetimi eklendi. Yukarıdaki sonuç düzeltilmiş
koşudan alındı.

## 6. Diğer sınamalar — İLK TUR (130/131). İkinci tur sonuçları §8.4

| Sınama | Sonuç |
|---|---|
| Önce: 1.744.124 + R17 | 9/9 (yuvarlama farkları ölçüldü) |
| Aday 1.744.130 + R17 | 9/9, değerler ÖNCE ile birebir |
| Aday 1.744.130 + R18 | 14/14 |
| Kural değişimi ve okunamama (K1–K4) | 8/8 + 8/8 |
| Yeni ve eski istemci birleşimleri | 8/8 |
| 163 + 162 birlikte, geri alma birebir | 14/14 |
| JS ↔ PG eşitliği | 20 009 çift, 0 fark |
| Geri dönüş 1.744.131 + R17 | 9/9, ÖNCE ile aynı |
| Geri dönüş 1.744.131 + R18 | 2/2: reçeteli teslim KR093 ile duruyor, hiçbir şey yazılmıyor. Bu yüzden önce 163 geri alınır. |
| **Geri dönüş sırası (§5)** | **14/14** |
| Sürüm sırası (`birim-surum-sirasi.js`) | 13/13 |
| `./yap.sh` ve `./test/kosu.sh` (aday 130) | denetimler temiz; birim testleri ve tarayıcı senaryoları AYNI |

## 7. Kurulum ve geri dönüş sırası (yalnız onaydan sonra; hiçbiri yapılmadı)

**Numaralar üçüncü düzende (§8.6, 167):** aday **1.744.148**, geri dönüş **1.744.149**; #401 150 / 151; ambalaj 152 / 153; G2 154.
Aşağıdaki ilk tur metni bu numaralarla okunur: 130 → 148, 131 → 149, 136 → 150, 140 → 154.

**Kurulum:**
1. #400 main'e birleştirilir (HTML'ler; `surum.json` DEĞİŞMEZ).
2. `surum.json` → 1.744.148 (148 + R17 sınandı, §8.4). İstemci R17'de eskisiyle birebir çalışır.
3. 164'ün "0 PARMAK İZİ" satırında R17 gövdesi doğrulanır.
4. 163 kurulur.

**Geri dönüş (her adım ayrı onay)** — `surum.json` henüz 1.744.136'ya (#401) ÇEVRİLMEMİŞKEN:
1. 163 kuruluysa `163-tuketim-hassasiyet-r18-geri-al.sql` çalıştırılır. 130 bu durumda da çalışır (§5 adım 3).
2. Buluttaki `surum` kaydı salt okur kontrol edilir. 131'den yüksekse geri dönüş etkisiz kalır.
3. `surum.json` → 1.744.131.

`surum.json` 136'ya çevrildikten SONRA 131 geri dönüş değildir: 136'daki cihazlar 131'e kendiliğinden geçmez. O durumda 124 kodu
**1.744.140** hazırlık numarasıyla derlenir (henüz derlenmedi), önce 163 geri alınır, bulut kaydı kontrol edilir, `surum.json` → 140
(167 tablo G2). 137 de kullanılmaz (130 kodu, #400 içinde).

**Numaralar (5 Aralık, 167 ile aynı):** #400 1.744.130 / 1.744.131, #401 1.744.136 / 1.744.137, ambalaj 1.744.138 / 1.744.139.
Bunlar hazırlık numaralarıdır; hiçbiri `surum.json`'a yazılmadı. 1.744.129 ve 1.744.132–135 boş kalır. #400 geri alınırsa #401 yayınlanmaz.
Bağımlılık ve yayın sırası tek tablosu: 167'nin son bölümü.

**Belge güncellemesi (5 Aralık):** yalnız 169 §7 numaraları, 167 ve `test/birim-surum-sirasi.js` tablosu #401 dalıyla eşitlendi.
`src/` ve HTML'ler `392f583` ile birebir aynı; 130 / 131 hash'leri değişmedi.

## 8. İkinci inceleme turu (5 Aralık) — bulgular, ölçümler, düzeltme, 1.744.148

Bağımsız incelemenin istekleri: bulgu 1'i gerçek PostgreSQL'de yeniden üretmek; İşi Ver ve barkod yollarında ikinci çağrıyı engellemek;
barkodun yalnız doğrulanmış başarıda "alındı" yazması; yanlış açıklamanın düzeltilmesi; eski yazma yolunda ret sonrası ekranın ve bekleyen
kayıtların ölçülmesi; dört yardımcı sunucu işlevinin gerçek şablondan okunması; üslü küçük katsayıların gerçek teslimle sınanması; 136 + R17
kontrolünün yayın önkoşulu olarak korunması (yeni numarayla **150 + R17**, §8.6).

### 8.1 Bulgu 1–2: çift okutma — ÖNCE (1.744.130) ve SONRA (1.744.148)

Sınama `test/inceleme/ekran-cift-okutma.js`. Gerçek PostgreSQL (`b17_156_r18`) + Chromium. Kural sorgusu (`rct_surum`) 2,5 sn geciktirilir,
aynı iş 120 ms arayla iki kez okutulur ya da düğmeye iki kez basılır. Her aşamada sunucudaki atama, tamamlanan, fiş ve hareket sayıları
önce/sonra ölçülür; yazma istekleri durum koduyla, bildirimler ve barkod günlüğü satır satır kaydedilir.
Sonuçlar: `sonuc-ekran-cift-okutma-1.744.130.txt` (11 ✓ / 5 ✗) ve `sonuc-ekran-cift-okutma-1.744.148.txt` (**16 ✓ / 0 ✗**).

| Aşama | 1.744.130 (önce) | 1.744.148 (sonra) |
|---|---|---|
| 1 Barkod iş alma, çift okutma | PATCH uretim ×2, alt_yaz ×2, rct 2 istek. Sunucuda 1 atama kaldı ama **ikinci yazmanın kimliğiyle** (ilk atama üzerine yazıldı — son yazan kazanır). Günlük iki kez "8 çift alındı" | PATCH ×1, alt_yaz ×1, rct 1. Tek atama. Günlük: "alındı" + "zaten alınıyor — ilk okutmanın sonucu bekleniyor" |
| 2 Barkod teslim, çift okutma | tek teslim (1 fiş, 27 hareket) ama ikinci satır yanıltıcı: "TESLİM KAYDEDİLMEDİ — zaten gönderiliyor" | tek teslim; ikinci satır "zaten teslim ediliyor — ilk okutmanın sonucu bekleniyor" |
| 3 Kart İşi Ver, çift basış | tek atama, rct 2 istek | tek atama; "Bu iş zaten veriliyor — yanıt bekleniyor" |
| 4 Kart Teslim Al, çift basış | tek teslim | tek teslim |
| 5 Kural sorgusu düşer | atama 0 ama günlük **"8 çift alındı"** | atama 0, günlük "İŞ KAYDEDİLMEDİ — … kuralı okunamadı … hiçbir şey yazılmadı"; yeniden okutma → tek atama |
| 6 fis_kes bağlantı hatası (istemci denemeleri dahil) | "KAYDEDİLMEDİ", teslim yok; yeniden okutma geçer | aynı (değişmedi) |
| 7 Sunucu reddi (fis_kes 400 KR093) | "KAYDEDİLMEDİ", teslim yok; ret kalkınca geçer | aynı |
| 8 Üretim yazması reddi (500) | sunucuda atama yok ama günlük **"8 çift alındı"**; bekleyen defter 56 sn sonra gönderdi | günlük "İŞ KAYDEDİLMEDİ — buluta yazılamadı … yeniden denenecek; ekrandaki hâl henüz kaydedilmiş değil"; defter 56 sn sonra gönderdi → tek atama, defter boş |

Aşama 1–4'te çift atamanın sunucuda **iki satır** olarak kalmadığı ölçüldü (üretim kaydı tek alan olarak yazılıyor); hata, ilk yazmanın
ikinciyle sessizce değiştirilmesi, rct isteğinin ikilenmesi ve yanlış ekran iletileriydi. Fiş ve hareket her durumda tekti.

Aşama 8 notu: barkod "KAYDEDİLMEDİ" yazar, ama yazma bekleyen defterde durur ve bağlantı düzelince kendiliğinden gönderilir (ölçüldü). İleti
bunu söyler ("yeniden denenecek; henüz kaydedilmiş değil"). Defter gönderilmeden ÖNCE ustanın aynı işi yeniden okutması bu turda
ÖLÇÜLMEDİ (kilit o anda bırakılmıştır).

### 8.2 Düzeltme (`9067e46` + `22b6b13`)

- `080-proses-ver.jsx`: İşi Ver sarmalayıcısı, kural sorgusunu beklemeden ÖNCE `uretimId|proses` kilidi kurar; ikinci çağrı `ISLEM_SURUYOR`
  döner, hiçbir şey hesaplamaz ve yazmaz; kilit `finally` ile bırakılır (ret, hata ve başarıda). Son bildirim metni `sonVerIletisi`'ne yazılır.
- `079-uretim-teslim.jsx`: teslim sarmalayıcısı aynı biçimde `atamaId` kilidi kurar.
- `285-barkod-atolye.jsx`: iş alma sonucu beklenir; yalnız `true`da "… çift alındı"; `ISLEM_SURUYOR`'da "zaten alınıyor / teslim ediliyor —
  ilk okutmanın sonucu bekleniyor"; başka her sonuçta "İŞ KAYDEDİLMEDİ — <neden>". Miktar kutusu yalnız başarıda temizlenir.
- `050-tarih-proses.jsx:116-117`: yanlış açıklama düzeltildi — kural okunamazsa işlev HATA fırlatır, çağıran (079 / 080) işlemi başlatmaz,
  eski değerle devam edilmez.
- Kapsam dışı bırakılan öneri: kural okumasını yalnız reçete tüketimi doğacaksa yapmak (uygulanmadı; davranışı genişletir).

### 8.3 Eski yazma yolu (fiş defteri kapalı) — ret sonrası ekran ve bekleyen kayıtlar

Sınama `test/inceleme/ekran-eski-yol-ret.js` (fiş defteri kapalı kip, R17 başlar; yazmalar ağda düşer → 163 kurulur → ağ düzelir, 70 sn →
"Yeniden dene"). Sonuçlar: `sonuc-ekran-eski-yol-ret-1.744.124.txt`, `-1.744.141.txt`, `-1.744.141-163siz.txt` (141 ile),
`-1.744.148.txt` (148, 141 ile aynı) ve `-1.744.148-yuk-altinda.txt` (aşağıda, AÇIK BULGU).

| Adım | Ölçülen (124 ve 148 aynı sonuca varır) |
|---|---|
| A ağ düşer | Ekran "8 çift teslim edildi" yazar (eski yol önce yerelde uygular). Sunucuda hiçbir şey yok. Stok, cari ve üretim yazmaları bekleyen defterde. |
| C ağ düzelir | Üretim / atama (teslim = 1, adım tamam) ve cari yazılır. **Stok yazılmaz** (fiş 0, hareket 0). 148'de önce "kural hesaptan sonra değişti" koruması tetiklenir (deneme 2). |
| D Yeniden dene | `stk_yaz` **KR091** ile reddedilir ("reçeteye bağlı tüketim yalnız fiş defteri yolunda") → kayıt "İNCELEME KR091" işaretlenir, kendiliğinden yeniden denenmez. 124'te doğrudan KR091. |
| 163'süz (R17) | Aynı KR091 → ret 163'ten bağımsız; #400'den önce de vardı. |

Sonuç: incelemenin öngördüğü KR093 değil, KR091 çıkıyor. Yarım kayıt (atama + işçilik var, reçete tüketimi yok) önceden var olan bir sınıf;
ekran inceleme şeridiyle bildiriyor. Erişilebilirlik: Paket R kurulu sunucuda fiş defteri de kurulu; ayar okunamazsa v2 yazmaları bekletiliyor
— eski yol pratikte yalnız ayar `fis_aktif`'siz okunursa çalışır. **Düzeltilmedi** (kapsam dışı; geçmiş kayıtlar onarılmaz), yalnız raporlandı.


**AÇIK BULGU (eski yol, yük altında, bir kez görüldü — §8.7 b).** 148'in ilk eski yol koşusu, aynı anda tam koşu da çalışırken, farklı
bitti: A adımında ekranda "Başka cihazdan güncellendi: Stok" bildirimi çıktı. C adımında stok kaydı bekleyen defterden `stk_yaz` hiç
gönderilmeden düştü ("Bekleyen kayıtların hepsi buluta gönderildi", defter boş). Sunucuda teslim = 1 ama fiş 0, hareket 0, inceleme şeridi
de yok. Yani reçete tüketimi **sessizce** yazılmadı. Aynı betiğin yüksüz tekrarı 141 ile aynı sonucu verdi (defterde kalır → KR091
inceleme). Olası açıklama (kodla doğrulanmadı): yazma beklerken gelen sunucu tazelemesi yerel stok belleğini sunucu hâline çekti, yeniden
gönderimde fark kalmadı. Bu turda değiştirilen kod (079 / 080 / 285 İşi Ver ve barkod) bu yolda değil. 124'te yük altında denenmedi; önceden var
olup olmadığı KANITLANMADI. Düzeltilmedi.

### 8.4 Son kodla (1.744.148) yeniden koşulan PostgreSQL sınamaları

| Sınama | Sonuç | Dosya |
|---|---|---|
| Çift okutma (8 aşama) | 16 / 16 | `sonuc-ekran-cift-okutma-1.744.148.txt` |
| 148 + R17 (G3 tabanı) | 9 / 9, değerler 124 ile birebir | `sonuc-ekran-tuketim-hassasiyet-1.744.148-r17.txt` |
| 148 + R18 | 14 / 14 | `sonuc-ekran-tuketim-hassasiyet-1.744.148-r18.txt` |
| Kural değişimi / okunamama (R17, R18) | 8 / 8 + 8 / 8 | `sonuc-ekran-tuketim-kural-1.744.148-r17/r18.txt` |
| Yeni / eski istemci birleşimleri (148 ↔ 124, R17 / R18) | 12 / 12 | `sonuc-tuketim-birlesim-148.txt` |
| JS ↔ PG eşitliği | 20 009 çift, 0 fark | `sonuc-tuketim-js-pg-esitlik-148.txt` |
| Geri dönüş sırası 148 → 163 geri al → 148 + R17 → 149 + R17 | 14 / 14 | `sonuc-geri-donus-sirasi-148-149.txt` |
| Üslü katsayı R18 / R17 | 7 / 7 + 6 / 6 | `sonuc-ekran-ussu-katsayi-1.744.148-r18/r17.txt` |
| Eski yol (ölçüm, beklenti yazmaz) | §8.3 | `sonuc-ekran-eski-yol-ret-*.txt` |
| Sürüm sırası | 16 / 16 | `test/birim-surum-sirasi.js` |

### 8.5 Dört yardımcı sunucu işlevi (yerel `b17_156_r18` şablonundan `pg_get_functiondef` ile okundu) ve üslü küçük sayılar

- `rct_sayi(jsonb)`: jsonb SAYI → numeric (5e-7 → 0.0000005, doğru). METİN yalnız `^-?[0-9]+([.][0-9]+)?$` desenini kabul eder (boşluk
  kırpılır); üs ("5e-7"), virgül, ".5", "+5" → null.
- `rct_js(jsonb)`: SQL null → 'undefined'; jsonb null → 'null'; metin → kendisi; diğerleri `::text` (5e-7 → "0.0000005"; JS "5e-7" yazar,
  ama bu işlev yalnız renk / beden anahtarı üretiminde kullanılıyor, katsayıda değil).
- `rct_teslim_bedeni`: önce ölçü kimliği (`rct_mamul_kimligi`), yoksa ad eşleşmesi.
- `rct_mamul_renk_uygun`: kimlik varsa kimlik, yoksa ad eşitliği.

Gerçek teslim (`ekran-ussu-katsayi.js`, barkodla, gerçek istemci):
- R18, sayı olarak BANT 5e-7 / IP 1,5e-7 / ETİKET 4,5e-7: BANT beden satırları −0.000001 / −0.000002 (ondalık, üs değil), toplam
  −0.000008; IP ve ETİKET satırı yok (6 haneye yuvarlanınca 0); KOLİ −1. 7 / 7.
- R18, METİN "5e-7": sunucu satırı beklemiyor, istemci yazıyor → KR093 ret, teslim yok, hareket yok, barkod "KAYDEDİLMEDİ" (güvenli yön).
- R17: hepsi 0 (2 hane), KOLİ −1,01; metin durumunda teslim geçer. 6 / 6.

### 8.6 Numaralar ve yayın önkoşulu

Kod değiştiği için 130 yeniden derlenmedi. İkinci düzende numaralar 140'ın üstünden verildi (141 / 142 …). 141'in tam koşusundaki yan etki
(§8.7 a) kodu yine değiştirdi; üçüncü düzende numaralar 147'nin üstünden (167):
#400 aday **1.744.148**, geri dönüş **1.744.149** (124 kodu); #401 **1.744.150** / 151; ambalaj 152 / 153; G2 hazırlık **1.744.154**.
129–147 terk. **G3 korunur:** `surum.json` → 150'den önce **150 + Paket R 17** sınanır (kullanıcının "136 + R17" dediği kontrol; 136 terk
edildiği için 150). 148 + R17 sınandı (§8.4); 150 + R17 yerelde 9/9 (#401 dalı `8a83d70`, değerler 148 + R17 ile birebir) — önkoşul kalkmaz, yayın adımından
önce son derlemeyle yeniden koşulur.

Bu turda da main'e birleştirme, 163 kurulumu, `surum.json` ve yayın YAPILMADI. Canlıya dokunulmadı.

### 8.7 Temiz tam koşu ve iki ek bulgu

**a) Tam koşuda yakalanan yan etki (düzeltildi, 1.744.148).** 141'in temiz worktree tam koşusu (`a17345a`): 276 senaryodan 275 AYNI,
`barkod-atolye` FARKLI. Bu senaryo çevrimdışı koşar (bulut yazması düşer). İlk kısmi okutma (12 çift) yerelde verildi ama buluta yazılamadı.
141 "alındı" yazmıyordu (doğru), ama miktar kutusunu da temizlemiyordu. Sonraki okutma kalanın tamamı (20) yerine yine 12 aldı.
Düzeltme (`22b6b13`): 080 çakışma dışı yazma reddinde `YAZMA_BEKLIYOR` döner. Çakışmada bellek geri alındığı için orada `false` kalır.
285 bu durumda "İŞ KAYDEDİLMEDİ — … yeniden denenecek" yazmayı sürdürür, ama miktar kutusunu temizler. Hiçbir şey değişmediyse (kural
okunamadı, ret, sürüyor) kutu kalır. `altin-barkod-atolye.txt` bilinçli güncellendi: çevrimdışı ortamda `kismiAlma.mesaj` / `kalanUyarisi`
ve `kalaniAlma` artık false, yeni alan `kaydedilmedi` true; parça miktarları 12 / 20 aynı. 141'e kadar kaydedilen true değerler hatanın
kendisiydi (yazma sonucuna bakmadan "alındı").

**b) Eski yolda yük altında sessiz tüketim kaybı (açık, düzeltilmedi).** Ayrıntısı §8.3 sonunda.

**Tam koşu 1.744.148** (`22b6b13`, temiz worktree, `KOSU_IS=4`): 276 / 276 senaryo AYNI; birim testlerinde 2318 ✓, 0 ✗; çıkış 0; izlenen 1870
dosyanın içerik özeti koşudan önce ve sonra aynı. Ayrıntı: `test/inceleme/sonuc-tam-kosu-1.744.148.txt`.
