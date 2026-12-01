# AÇIK-4 yerelde tamamlandı — istemci 1.744.94 · Paket R sürüm 13 · geri dönüş 1.744.95 (1 Aralık 2026)

**Hiçbiri canlıya uygulanmadı, yayın yok.** Her canlı adım ayrı onay ister (yedek, R13 kurulumu, istemci yayını). Gün sonu fonksiyonu
bu işe dahil değil ve değişmedi.

## 1. Ne değişti

| | Değişiklik | Dosya |
|---|---|---|
| (c) | Üretim adımları reçeteden **kimlikle** kurulur: `uretimProsesAdimlari` artık `r.mamulRenk === renk` (ad) yerine tüketimle aynı `receteSatiriMamulRenginde` işlevini kullanır (emrin renk kimliği biliniyorsa onunla, yoksa adı ürünün kendi varyantlarından çözülür). | `src/080-proses-ver.jsx` |
| (a) | **Üretim açılış kapısı** `uretimReceteRenkEksigi`: ürünün reçetesinde hammaddeli (kayıtlı) satır varken seçilen renge bağlı hiçbir satır yoksa üretim **açılmaz**. İleti seçilen rengi, reçetedeki mamul renklerini (boşsa "(mamul rengi boş)") ve aynı adlı BAŞKA renk kaydına bağlı satırları gösterir. Reçetesiz ürün (sayılacak satır yok) → kapı yok, bugünkü akış. Üç açılış yolu: elle (uyarı + "Oluştur" pasif), sipariş planlaması (ürün–renk grubu başına; biri engelliyse hiçbiri açılmaz), hurda telafisi (önceden kapısı yoktu). | `src/055-recete.jsx`, `300-uretim.jsx`, `078-planlama.jsx`, `084-hurda-telafi.jsx` |
| (b) | **Paket R sürüm 13 — KR095**: Üretim türü fişte, üretimin ürününün reçetesinde kimlikli, hammaddesi kayıtlı satır VAR ve hiçbiri emrin mamul rengine (`rct_mamul_renk_uygun`) uymuyorsa teslim reddedilir. İşaret ve reçete bağı denetiminden ÖNCE çalışır → **eski istemci (işaretsiz) ve bağsız teslim dahil**; adım adına bakılmaz. Reçetesiz ürün ve ürün kartı olmayan (numune) üretim bugünkü yoldan geçer. R12'nin adım düzeyi kuralı (KR094) aynen durur. | `stok-v2/guvenlik/78-r-uret.py` → `78-r-uygula.sql` |

İleti örnekleri (istemciler ret iletisinin ilk 160 karakterini gösterir; önemli kısım başta):
- Açılış: `Ekran Bot: reçetede "Taba" rengine bağlı satır yok — üretim açılamaz. Reçetedeki mamul renkleri: Siyah. Ürün kartı › Reçete'de bu rengin satırlarını ekleyin.`
- Teslim: `KR095: Reçetede bu üretimin "Taba" rengine bağlı hiçbir satır yok — teslim kaydedilmedi. Reçeteye bu rengin satırlarını ekleyin (ürün: …, reçete satırı: N).`

## 2. Senaryolar ve sonuçlar

| Senaryo | İstemci (birim / ekran) | Sunucu (r-recete-acik) |
|---|---|---|
| Renk adı değişikliği (satır "Siyah"/r-siyah, kayıt adı "Kömür") | birim 1a–1c ✓ · ekran S1: 1.744.94 adımlar **Kesim, Dikim**; yayındaki kod **"Üretim"** (✗ önce) | K6: kimlikle uyar, KR095 yok, meşru tüketimsiz adım kabul ✓ |
| Aynı adlı farklı kimlik (satır "Siyah"/r-sb, emir "Siyah"/r-kom) | birim 2a–2c ✓: açılış engelli, ileti "aynı adlı BAŞKA bir renk kaydına bağlı (kimlik farklı)" | K7: R13 KR095 ✓ · R12 / R11 kabul (önce) |
| Eşleşmeyen renk (reçete yalnız Siyah, emir Taba) | birim 3a–3c ✓ · ekran S2: 1.744.94 engelli, "Oluştur" pasif, kayıt yok; yayındaki kod uyarısız açtı, tek "Üretim" adımı (✗ önce — canlı olayın kopyası) | K1: R13 KR095, hiçbir şey yazılmadı ✓ · R12 KR094 · R11 kabul |
| Canlı olay: mevcut "Üretim" adımlı üretim | — | K2 (işaretli) / K3 (eski istemci) / K4 (eski istemci, adım Dikim): R13 KR095 ✓ · R12 / R11 kabul (önce) · ekran UV: 1.744.94 × R13 durdu ✓, × R12 kabul (yalnız mamul) |
| Gerçekten reçetesiz ürün | birim 4a–4b ✓ · ekran S3: bugünkü gibi açılır, tek "Üretim" adımı (yayındaki kodla aynı) | K8 / K9 (eski istemci) / K11 (yalnız silinmiş hammaddeli satır): kabul ✓ |
| Meşru tüketimsiz proses | birim 5a–5b ✓ (hammaddesiz ek proses adım olur, kapı geçer) | K10 (reçete Siyah'a uyar, teslim Dikim): kabul ✓ · B1 |

Toplam: `birim-uretim-adim-kimlik` 21/21 (stok v2 açık + kapalı) · `ekran-uretim-acilis-kapisi` 1.744.94 4/4, yayındaki kod 1 geçti · 3 kaldı
· `ekran-uretim-cikan` 1.744.94 × R13 14/14, × R12 14/14 · `r-recete-acik-sina.sh` R13 24/24, R12 22/22, R11 19/19.

## 3. Dosyalar ve özetler

| Bileşen | Dal · commit | Dosya · SHA-256 |
|---|---|---|
| Aday istemci **1.744.94** (1.744.92'yi içerir) | `claude/uretim-cikan` · kod `78f672c`, senaryo uyarlaması `5e9e970`, derleme `5def9d0` | `atolye-erp-v1.744.94.html` · `5a2e3f74f9c52fc78be6e8748f3f78e0dd2d9d55779fdb7c7c353fe8b8021751` |
| Geri dönüş **1.744.95** (= 1.744.90 kodu, yayındaki) | `claude/geri-donus-1744-95` · `f1f0909`, sınama `3e9d629` | `atolye-erp-v1.744.95.html` · `9ff654673856131925c88d666fb89c58fbf0e8f1b2ce110a13b6b9417040be40` |
| **Paket R sürüm 13** | `claude/paket-r-s13` · `49f0183` (sınama `4703556`) | `78-r-uygula.sql` · `5efd2e61c73ba7c07ba540c8146d12526f316697a8b849a18dcb1cbaeffdcfae` |
| | | `78-r-durdur.sql` · `2869a73c6fb7451d0e2dde5bab926846e2e8fb1eba377f094a8b0fe7abbceadc` |
| | | `78-r-surdur.sql` · `356423310c6dd5c9d5fd27af56ec32d3d19cba957431d4a2ca370c25aa5d8b01` |
| | | `78-r-geri-al.sql` · `a9f067c1ebeb1de5604af848d3b38929402cf9efeefed5fb3b50d03df7c724cf` (R11 ile AYNI) |
| | | `78-r-durum-salt-okur.sql` · `de311258d2440c87f327a717bdbe0b80bdfa19da7bd24d0d33b8c1213925365d` (R11 ile AYNI) |
| R13 → R11 geri iniş | `claude/paket-r-s11-kopya-dar` · `5de7526` | `78-r-uygula.sql` · `92857e1a62b947630c1356a3b388e7f3b7b3701a3a4712856f21b7eb6f061f9d` |
| Güncel etki taraması **107** | `claude/paket-r-recete` · `92826f4` | `107-canli-r13-etki-salt-okur.sql` · `c9144da084cd599381e0147ac6e1801bc501e6ccafac42662f1bf066b8185ad4` |
| Yayındaki | `main` `40001ef` | `atolye-erp-v1.744.90.html` · `315e340f04fcac27bd0428c1e9f31c2d770342ab8aa55bd06f843761249cd6a9` |

## 4. Doğrulamalar

| | Sonuç |
|---|---|
| 1.744.94 `yap.sh` | temiz; gün sonu fonksiyonu değişmedi |
| 1.744.94 `kosu.sh` | **275 senaryo · 275 AYNI · 0 FARKLI · 0 HATALI · 0 diğer**; birim ✗ yok. İlk koşu 274 AYNI + `toplu-planlama` FARKLI: ortak tohumda Bot reçetesi yalnız Siyah'ı kapsıyor, senaryo Kahve'yi de üretime planlıyor → yeni kapı toplu planlamayı durdurdu (beklenen davranış; çıktı `ARA-toplu-planlama-1.744.94-kapi.txt`). Senaryo planlama akışını ölçtüğü için YALNIZ onun tohumuna Kahve satırı eklendi; ortak tohum ve altın değişmedi (`5e9e970`) → tek başına AYNI, tam takım yeniden: 275/275 |
| Takım listesinde olmayan birimler | `birim-gun-sonu-kimlik` 16/16 · `birim-urun-adi-kimlik` 31/31 · `birim-transaction-tekrar` 1/1 (elle; önceden de listede değillerdi) · yeni `birim-uretim-adim-kimlik` listeye eklendi |
| 1.744.95 `kosu.sh` | 275 senaryo · 275 AYNI · 0 FARKLI · 0 HATALI · 0 diğer; birim ✗ yok · 0000 okutma (R13) 4/4 |
| R13 zinciri — sunucu (`claude/paket-r-s13` `4703556`) | şablon 11 → 13 KURULU · r-recete-acik 24/24 (R12 22/22, R11 19/19) · r-yerine 28/28 · r-teslim-beden 64/64 · r-sunucu 149/149 · y 38/38 · s 30/30 · kurulum / geri alma LF·CRLF dört sıra özgün · yükseltme 9 → 13, 12 → 13 · geri iniş 13 → 11 birebir R11, ardından geri alma özgün |
| R13 zinciri — ekran (`d06acfb`) | 1.744.94: çıkan 14/14 · açılış 4/4 · reçete 12/12 · emir 8/8 · teslim×beden 5/5 · kısmi 8/8 · ürün kartı 11/11. 1.744.95: çıkan 8/14 ve açılış 1/4 — kalanlar geri dönüşte BEKLENEN (eski gösterim; kapı ve kimlikli adım yok), KR095 reddi (UE, UV) geçti; öteki zincirler 1.744.94 ile aynı. 1.744.91 (1.744.48 kodu): reçete rengi 2/3 (sürüm 11'deki bilinen yol 3), kimliksiz 3/3, durdurma 3/3. Durdurma 1.744.95 2/3 (R'den bağımsız, 103 §4b). r-api 29/29 + 67/67 |

## 5. Güncel etki taraması — 107 (102'nin yerini alır)

Salt okur; `public.rct_mamul_renk_uygun` (R11 kurulu) ile istemci ve R12 / R13 ile aynı sayım. Bölümler: **1 KR095** (açık üretimin her
teslimi durur — "Üretim" adımlılar dahil), **2 KR094** (açık adım durur), **3 AÇILIŞ ENGELİ** (ürün – renk: 1.744.94'te bu renkte yeni
üretim açılamaz; açık üretimi olmasa da), **4 BİLGİ** (varsayılan "Üretim" adımlı açık üretimler). Kurguyla sınandı: beklenen dört bölüm,
LF = CRLF, salt okur oturumda hatasız (`107-sinama-sonucu-yerel.txt`). Çalıştırma: SQL Editor → dosyanın tamamı → bir kez Run.
Bölüm 3 için ürünün renkleri `stk_varyant` (etkin) + `stk_renk` (etkin) kayıtlarından okunur; varyantı olmayan renk listelenmez.

## 6. Uygulanabilir paket ve geri dönüş (önerilen sıra; her adım ayrı onay)

1. **107** canlıda salt okur → sonuç. Bölüm 1 / 2 / 3'te satır varsa reçeteler (sizin kararınızla, elle) tamamlanır ya da durma kabul edilir.
2. Gece yedeği iş akışı → taze, doğrulanmış yedek (son başarılı: 46616356138, 09:25 UTC — 1.744.90 yayınından önce).
3. **Paket R sürüm 13** (`78-r-uygula.sql`, 5efd2e61…) → durum `99|GENEL|KURULU`, `rct_surum()` 13. Canlıda R11 kurulu: 11 → 13 tek adım
   (zincirde şablon 11 → 13 sınandı). R12 ayrıca kurulmaz (R13 onu içerir).
4. **İstemci 1.744.94** yayını: `claude/uretim-cikan` → main, `surum.json` =
   `{"surum": "1.744.94", "url": "atolye-erp-v1.744.94.html", "not": "Reçetesi olan üründe seçilen renge bağlı reçete satırı yoksa üretim açılmıyor, eksik bağlantı gösteriliyor; üretim adımları tüketimle aynı kimlik esaslı renk eşleşmesiyle kuruluyor; üretim kartında Çıkan sütunu sunucu fişli teslimlerde doğru"}`.
   3 ve 4 bağımsız; sıra değişebilir. Yalnız 4 yapılırsa açılış kapısı çalışır ama eski istemci / mevcut üretim yolu (KR095) açık kalır.
   Yalnız 3 yapılırsa yayındaki 1.744.90 yeni "Üretim" adımlı üretim açabilir ama teslimi KR095 ile durur (ekranda neden görünür).
- **Geri dönüş — istemci:** `surum.json` → `{"surum": "1.744.95", "url": "atolye-erp-v1.744.95.html", "not": "Önceki sağlam sürüme (1.744.90) dönüş — işlev aynı, yalnız sürüm numarası yüksek"}`.
  Kod = 1.744.90; açılış kapısı ve kimlikli adım kalkar, Çıkan gösterimi eski hâline döner. 1.744.94 veri biçimi değiştirmedi.
- **Geri dönüş — sunucu:** R11'in `78-r-uygula.sql`'i (`5de7526`) yeniden çalıştırılır → `rct_surum()` 11, KR094 ve KR095 kalkar, işlevler
  R11 kurulumuyla birebir (zincirde sınandı). Tümden kaldırma: `78-r-durdur.sql` → `78-r-geri-al.sql`.
- Önceki seçenekler: 1.744.92 tek başına (104; geri dönüşü 1.744.93) hâlâ geçerli; 1.744.94 onu içerir. 1.744.93 ve 1.744.91 1.744.94'ün altında kalır.

## 7. Açık kalanlar

AÇIK-1 (beden eşleşmesi), AÇIK-3 (tamir seçimi, eski kalan iş, durdurma kipi) — 105. AÇIK-2 (eski istemci) kısmen kapandı: ürün düzeyi renk
açığında eski istemci de reddedilir (KR095); işaretsiz fişte öteki teslim denetimleri (R8–R12) hâlâ yapılmaz. K1, `recete-genis`, SF-261130001.

## 8. Taze yedek (1 Aralık 17:23 UTC, kullanıcı onayıyla — yalnız yedek)

GitHub Actions koşusu `46702583583` (Gece yedeği, workflow_dispatch, main) — **success**:
`döküm 75 sn · public.dump 2652 KB · 45 tablo` → `SINAMA TAMAM: 45 tablonun satır sayıları, fonksiyon / tetikleyici özetleri, kullanıcı ve dosya
kayıtları canlıyla AYNI` → `OneDrive 2026-12-01-2026: 12 dosya, OneDrive'daki kopyalar yereldekiyle bayt bayt aynı (boyut + özet)` → saklama:
19 klasör, 0 silindi → OneDrive erişimi yenilendi ve saklandı. (Ondan önce: zamanlanmış koşu `46687474009`, 16:08 UTC, success.)
Geri yükleme kabındaki pg_cron / pg_net / supabase_vault "yok" hataları Supabase'e özgü eklentilerdir; sınama `public` envanterini karşılaştırır.
