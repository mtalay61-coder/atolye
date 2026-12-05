# 167 — Yayın sırası, aday ve geri dönüş numaraları (4 Aralık)

Durum: **hiçbiri yayınlanmadı / kurulmadı.** Yayında: istemci **1.744.124** (`surum.json`, main `dcd23b7`), sunucu Paket R **17**.
Bu belge yalnız numaraları ve sırayı sabitler; main'e birleştirme, sunucu kurulumu, `surum.json` ve yayın her biri ayrı onay ister.

## Neden geri dönüş numarası adaydan YÜKSEK

Açık uygulama yalnız yayındaki sürüm **kendisinden yeniyse** kendiliğinden geçer:
`src/030-supabase.jsx` `surumeOtomatikGec(v, mevcut)` → `surumDahaYeniMi(v.surum, mevcut)`; değilse hiçbir şey yapmaz.
Eski hazırlıkta #400'ün geri dönüşü **1.744.129** idi (aday 1.744.130'dan DÜŞÜK): `surum.json` 129'a çevrilse, 130'u açmış cihazlar
129'a **hiç geçmezdi** (yalnız yeni açılışlar başlatıcıdan 129'u alırdı). Bu yüzden her geri dönüş, geri aldığı adaydan yüksek numara
taşır ve tablo yayın sırasıyla artar. `test/birim-surum-sirasi.js` (kosu.sh'ta) bu tabloyu ve kuralı denetler.

Ek iki koşul (koddan):
- `guncelSurumuOku` dosya (`surum.json`) ile buluttaki `surum` kaydından **yüksek olanı** alır. Geri dönüşten önce buluttaki kayıt
  okunur (salt okur: `select veri from public.surum;`, alan `veri.surum`); kayıt geri dönüş numarasından yüksekse geri dönüş etkisiz kalır.
- Döngü koruması: aynı sürüme bir sekmede bir kez geçilir (`sessionStorage`). Geri dönüş yeni numara olduğu için bu korumaya takılmaz.

## Tablo (yayın sırasıyla) — 5 Aralık, üçüncü düzen

#400'e bağımsız incelemenin bulgu 1–2 düzeltmesi girdi (barkod çift okutma kilidi, "alındı" yalnız başarıda; 169 §8). Kod değiştiği için
130 YENİDEN DERLENMEZ (aynı numaraya yeni kod — `yap.sh` koruması); ikinci düzende numaralar 140'ın üstünden verildi (141 / 142 …).
Üçüncü düzen: 141'in temiz tam koşusunda senaryo `barkod-atolye` bir yan etki gösterdi (iş yerelde verilip buluta yazılamayınca barkod
miktar kutusu temizlenmiyordu; 169 §8.7) → kod yine değişti, 141 de yeniden derlenmez; numaralar 147'nin üstünden. #401 #400'ün kodunu
içerdiği için o da yeniden derlendi ve kaydı.

| Sıra | İş | Dal / PR | Aday | Geri dönüş | Geri dönüşün kodu | Sunucu | Geri dönüş sırası |
|---|---|---|---|---|---|---|---|
| 0 | (yayında) | main `dcd23b7` | 1.744.124 | — | — | Paket R 17 | — |
| 1 | Tüketim hassasiyeti | `claude/tuketim-hassasiyet`, #400 (taslak) | **1.744.148** (`13d2aac3…db40`) | **1.744.149** (`88cad77f…95bc`) | 1.744.124 (fark yalnız sürüm satırları) | 163 → Paket R 18 (istemciden SONRA) | önce 163 geri al, sonra `surum.json` → 149 |
| 2 | Planlama bütünlüğü | `claude/planlama-butunluk`, #401 (taslak) | **1.744.150** | **1.744.151** (derlenmedi: #400 main'e girince 148 kodundan) | 1.744.148 (#400 hâli) | yok | `surum.json` → 151 |
| 3 | Ambalaj | ayrı yerel dal (başlamadı) | 1.744.152 | 1.744.153 | 1.744.150 | belirlenecek | belirlenecek |

Terk edilen numaralar (yayınlanmadı, hiçbiri `surum.json`'a yazılmaz, hiçbir yere yönlendirilmez):
- **1.744.129** (eski geri dönüş, adaydan düşüktü), **1.744.132–135** (#401'in ilk derlemeleri).
- **1.744.130 / 1.744.131** (#400'ün önceki adayı ve geri dönüşü — bulgu 1–2 öncesi kod) ve **1.744.136 / 1.744.137** (#401'in önceki adayı ve
  ayrılmış geri dönüşü), **1.744.138 / 1.744.139** (ambalajın eski ayrımı), **1.744.140** (eski G2 hazırlık numarası).
- İkinci düzen, bulgu 1–2 düzeltmesinin ilk derlemesi: **1.744.141 / 1.744.142** (#400), **1.744.143 / 1.744.144** (#401), **1.744.145 / 1.744.146**
  (ambalaj), **1.744.147** (G2). 130 / 131 / 136 / 141 / 142 / 143 HTML'leri dallarda durur (yayın HTML'i silinmez), kullanılmaz.
Ayrılan hazırlık numarası: **1.744.154** — yalnız 150 yayınlandıktan sonra #400'ün tam geri dönüşü gerekirse (124 kodu, derlenmedi; tablo G2).

Kurallar:
- #401, #400 main'e girdikten sonra güncel main üzerine yeniden kurulur; numarası değişmez (150), çünkü 149 #400'ün geri dönüşüne ayrıldı.
  #401 dalı #400 dalını birleştirdi (bu belge, `birim-surum-sirasi.js` ve 148 / 149 HTML'leri #401'de de aynı parmak iziyle durur).
- **#400 geri alındıktan sonra** #401 yayınlanmaz: #401 #400'ün kodunu içerir. Önce #400'ün sorunu çözülür, numaralar o anki en yüksekten
  yeniden verilir (bu tablo güncellenir).
- `surum.json` bir kez 150'ye çevrildiyse #400'ün geri dönüşü artık 149 OLAMAZ: 150'yi açmış cihazlar yalnız kendilerinden yeni sürüme
  geçer (`surumDahaYeniMi`), 149'a geçmez; yalnız yeni açılışlar başlatıcıdan 149'u alırdı ve cihazlar karışık kalırdı. 151 de olmaz
  (151 = 148 kodu, #400 içinde). Bu durum için hazırlık numarası **1.744.154** (124 kodu, derlenmedi); önce 163 geri alınır. Ambalaj (152 / 153)
  yayınlanmışsa numara o anki en yüksek yayın numarasının ve buluttaki `surum` kaydının üstünden verilir. (Tablo G1 / G2 / G3.)
- Geri dönüş dosyası `yap.sh` ile, geri aldığı kodun commit'inden derlenir; yayındaki dosyayla farkı yalnız sürüm satırları olmalı (`diff`).
  149: `dcd23b7` + yalnız `015-sabitler.jsx` sürüm satırları; 131 ile farkı 5 satır (başlık, `SURUM`, `SURUM_TARIHI`, `SURUM_NOTU`, geçmiş
  kaydı, hata ekranındaki sürüm metni — hepsi sürüm metni).
- **Yayın önkoşulu (G3, korunur):** #401'in adayı (150) + Paket R 17 (163 geri alınmış sunucu) adım 5'ten ÖNCE sınanır. #401
  `055-recete.jsx`'i de değiştiriyor; 148 + R17 sınandı (169 §8.4). 150 + R17 yerelde #401 dalının `8a83d70` derlemesiyle 9/9 geçti,
  değerler 148 + R17 ile birebir (`sonuc-ekran-tuketim-hassasiyet-1.744.150-r17.txt`, #401 dalında). Önkoşul KALKMAZ: #401 güncel main üzerine yeniden
  kurulunca, yayın adımından önce aynı sınama o derlemeyle yeniden koşulur. Bu kontrol yapılmadan `surum.json` → 150 yapılmaz.

## #400 — inceleme özeti (birleştirme / kurulum / yayın onayı YOK)

**Kapsam:** üretim teslim ve İşi Ver'de reçete tüketimi kayıt hassasiyetinde (6 hane, satır başına 2 hane yuvarlama kaldırıldı);
istemci kuralı sunucudan okur (`rct_surum() >= 18` → ortak kural, değilse eski 2 hane), okunamazsa ya da hesaptan sonra değişirse
hiçbir şey yazmadan durur. Sunucu 163 (Paket R 18): yalnız `rct_teslim_fis_denetle` ve `rct_surum` değişir, parmak izi korkuluğu var.
Salt okur 164: geçmiş farkların dökümü (geçmiş hareket DÜZELTİLMEZ).

**İkinci inceleme turu (5 Aralık, 169 §8):** barkod / İşi Ver / Teslim çift okutma kilidi; barkod "alındı" yalnız doğrulanmış başarıda;
050 açıklaması. Kod değişti → aday **1.744.148**, geri dönüş **1.744.149** (130 / 131 ve ilk derleme 141 / 142 terk; 169 §8.7).

**Testler (yerel; son kod 1.744.148; sonuç dosyaları `test/inceleme/`):**
| Sınama | Sonuç |
|---|---|
| Önce: 1.744.124 + R17 | 9/9 (yuvarlama farkları ölçüldü) |
| Aday 1.744.148 + R17 | 9/9, değerler ÖNCE ile birebir |
| Aday 1.744.148 + R18 | 14/14 |
| Kural değişimi / okunamama (K1–K4), R17 / R18 | 8/8 + 8/8 |
| Yeni / eski istemci birleşimleri (148 ↔ 124) | 12/12 |
| 163 + 162 birlikte, geri alma birebir (ilk tur; istemci yok) | 14/14 |
| JS ↔ PG eşitliği | 20 009 çift, 0 fark |
| Çift okutma / çift basış, kural düşmesi, fis_kes düşmesi, sunucu reddi, yazma reddi + bekleyen defter | 1.744.130: 11/16 · **1.744.148: 16/16** |
| Üslü küçük katsayı (5e-7 sayı / "5e-7" metin), R18 / R17 | 7/7 + 6/6 |
| Eski yol (fiş defteri kapalı) ret sonrası | ölçüm: stok yazılmaz, KR091 "inceleme"; 124'te de aynı (önceden var, düzeltilmedi). Yük altında bir kez: tüketim sessizce düştü (169 §8.3 AÇIK BULGU) |
| **Geri dönüş SIRASI: 148+R18 → 163 geri al (R17) → 148+R17 → 149+R17**, geçmiş satır parmak izi | **14/14** (`sonuc-geri-donus-sirasi-148-149.txt`) |
| İlk tur geri dönüş 131 + R17 / R18 (149 ile aynı kod) | 9/9 · 2/2 (R18'de KR093 → önce 163 geri alınır) |
| Sürüm sırası (`birim-surum-sirasi.js`) | 16/16 |
| `kosu.sh` (temiz worktree, `22b6b13`) | 276/276 AYNI, birim ✗ 0 (`sonuc-tam-kosu-1.744.148.txt`); 141'in koşusunda `barkod-atolye` FARKLI → 148 (169 §8.7 a) |

**Dosyalar ve parmak izleri:**
| Dosya | SHA-256 |
|---|---|
| `atolye-erp-v1.744.148.html` (aday) | `13d2aac3d1934b5bef829092d143985a8cd00861bf04e27d00853d2fd456db40` |
| `atolye-erp-v1.744.149.html` (geri dönüş, 124 kodu) | `88cad77fb649e3cecea5103a62f6e79a1c735f7d383c2042eb2253a96df895bc` |
| `atolye-erp-v1.744.130.html` / `-131.html` | TERK (dalda kalır, kullanılmaz) |

1.744.149 ile yayındaki 1.744.124 dosyası arasındaki fark (9 satır): başlık, `SURUM`, `SURUM_NOTU`, sürüm geçmişine bir kayıt, hata
ekranındaki sürüm metni.

**Kurulum sırası (onay sonrası):** 1) #400 main'e (HTML'ler; `surum.json` DEĞİŞMEZ) → 2) `surum.json` → 1.744.148, cihazların geçtiği
görülür (istemci R17'de eskisiyle birebir) → 3) 164'ün "0 PARMAK İZİ" satırı R17 gövdesini gösteriyor mu bakılır → 4) 163 kurulur.
**Geri dönüş:** 163 kuruluysa önce `163-tuketim-hassasiyet-r18-geri-al.sql`, sonra buluttaki `surum` kaydı kontrol, sonra `surum.json` → 1.744.149
(yalnız 150'ye çevrilmeden önce; sonrası G2 → 1.744.154).

## #400 ve #401: bağımlılık ve yayın sırası (tek tablo, 5 Aralık — ikinci düzen)

Hiçbir adımın onayı yok. Her satır ayrı onay ister; geri dönüş satırları da ayrı onay ister.

| Adım | Ne | Önkoşul (bağımlılık) | Numara / dosya | Geri dönüş (her biri ayrı onay) | Durum |
|---|---|---|---|---|---|
| 1 | #400 main'e birleştirme (HTML 148 + 149, `surum.json` DEĞİŞMEZ) | — (main `dcd23b7` tabanlı) | 148 `13d2aac3…db40`, 149 `88cad77f…95bc` | birleştirme geri alınır | TASLAK, incelemede; onay yok |
| 2 | `surum.json` → 1.744.148 | 1 | 1.744.148 (R17 ile eskisi gibi çalışır) | yalnız adım 5'ten ÖNCE: (163 kuruluysa önce 163 geri al) `surum.json` → 149 | onay yok |
| 3 | 164 "0 PARMAK İZİ" ile R17 gövdesi doğrulanır, 163 kurulur (Paket R 18) | 2 (istemci sunucudan ÖNCE) | 163 uygula `7d91b41a…3841` | 163 geri al `a86f55c4…510d` → R17; 148 bu durumda da çalışır (geri dönüş sırası sınaması, 169 §8) | onay yok |
| 4 | #401, güncel main (#400 dahil) üzerine yeniden kurulur; main'e birleştirme | 1 (#401 #400'ü İÇERİR, birleştirdi) — 3 gerekli değil (#401 sunucu istemez), ama sıra 3'ten sonra | 150 (#401 dalında); 151 bu adımda 148 kodundan derlenir | birleştirme geri alınır | TASLAK; onay yok |
| 5 | `surum.json` → 1.744.150 | 4, #400 geri alınmamış olmalı, **ve G3 kontrolü (150 + R17) yapılmış olmalı** | 1.744.150 | `surum.json` → 151 (= 148 kodu; 163 dokunulmaz) | onay yok |
| G1 | #400 geri alınır — `surum.json` **150'ye hiç çevrilmemişken** (adım 2–4 arası) | cihazlar en çok 148'de | 149 (124 kodu, derlendi) | 163 kuruluysa önce 163 geri al → buluttaki `surum` kaydı kontrol → `surum.json` → 149. #401 YAYINLANMAZ | — |
| G2 | #400 geri alınır — `surum.json` **150'ye çevrildikten sonra** (adım 5 ve sonrası; #401 de geri alınıp 151'e dönülmüş olsa bile) | cihazlar 150'ye (ya da 151'e) geçmiş olabilir: 149 < 150 → **149'a kendiliğinden GEÇMEZLER** | **1.744.154** (hazırlık numarası, derlenmedi): 124 kodu (`dcd23b7`), farkı yalnız sürüm satırları | önce 163 geri al → buluttaki `surum` kaydı salt okur kontrol (154'den yüksekse etkisiz) → `surum.json` → 154. 149 ve 151 KULLANILMAZ (151 = 148 kodu, #400 içinde) | — |
| G3 | Yalnız 163 geri alınır, istemci 150'de kalır | adım 5 | — | 163 geri al. 148 + R17 sınandı; 150 + R17 yerelde 9/9 (`8a83d70`) — **yayın önkoşulu korunur**: adım 5'ten önce son derlemeyle yeniden yapılır | — |
| 6 | Ambalaj (ayrı dal, başlamadı) | 5 + Planlama çekirdeği 056 | 152 / 153 | 153 = 150 kodu. Ambalaj yayınlandıktan sonra G2 gerekirse 154 de yetmeyebilir → o anki en yüksek numaranın üstü | başlamadı |
| AÇIK | Proses Planlama kısmi iş düşürme; tek işlemde plan kaydı (sunucu) | 4'ten sonra ayrı dallar | 168 | 168 | açık iş, bu PR'larda YOK |
