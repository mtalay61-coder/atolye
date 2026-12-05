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

## Tablo (yayın sırasıyla) — 5 Aralık, ikinci düzen

#400'e bağımsız incelemenin bulgu 1–2 düzeltmesi girdi (barkod çift okutma kilidi, "alındı" yalnız başarıda; 169 §8). Kod değiştiği için
130 YENİDEN DERLENMEZ (aynı numaraya yeni kod — `yap.sh` koruması); numaralar o anki en yüksek numaranın (140) üstünden verildi.
#401 #400'ün kodunu içerdiği için o da yeniden derlendi ve kaydı.

| Sıra | İş | Dal / PR | Aday | Geri dönüş | Geri dönüşün kodu | Sunucu | Geri dönüş sırası |
|---|---|---|---|---|---|---|---|
| 0 | (yayında) | main `dcd23b7` | 1.744.124 | — | — | Paket R 17 | — |
| 1 | Tüketim hassasiyeti | `claude/tuketim-hassasiyet`, #400 (taslak) | **1.744.141** (`43d792bd…a711`) | **1.744.142** (`3de57654…f145`) | 1.744.124 (fark yalnız sürüm satırları) | 163 → Paket R 18 (istemciden SONRA) | önce 163 geri al, sonra `surum.json` → 142 |
| 2 | Planlama bütünlüğü | `claude/planlama-butunluk`, #401 (taslak) | **1.744.143** | **1.744.144** (derlenmedi: #400 main'e girince 141 kodundan) | 1.744.141 (#400 hâli) | yok | `surum.json` → 144 |
| 3 | Ambalaj | ayrı yerel dal (başlamadı) | 1.744.145 | 1.744.146 | 1.744.143 | belirlenecek | belirlenecek |

Terk edilen numaralar (yayınlanmadı, hiçbiri `surum.json`'a yazılmaz, hiçbir yere yönlendirilmez):
- **1.744.129** (eski geri dönüş, adaydan düşüktü), **1.744.132–135** (#401'in ilk derlemeleri).
- **1.744.130 / 1.744.131** (#400'ün önceki adayı ve geri dönüşü — bulgu 1–2 öncesi kod) ve **1.744.136 / 1.744.137** (#401'in önceki adayı ve
  ayrılmış geri dönüşü), **1.744.138 / 1.744.139** (ambalajın eski ayrımı), **1.744.140** (eski G2 hazırlık numarası). 130 / 131 / 136 HTML'leri
  dallarda durur (yayın HTML'i silinmez), kullanılmaz.
Ayrılan hazırlık numarası: **1.744.147** — yalnız 143 yayınlandıktan sonra #400'ün tam geri dönüşü gerekirse (124 kodu, derlenmedi; tablo G2).

Kurallar:
- #401, #400 main'e girdikten sonra güncel main üzerine yeniden kurulur; numarası değişmez (143), çünkü 142 #400'ün geri dönüşüne ayrıldı.
  #401 dalı #400 dalını birleştirdi (bu belge, `birim-surum-sirasi.js` ve 141 / 142 HTML'leri #401'de de aynı parmak iziyle durur).
- **#400 geri alındıktan sonra** #401 yayınlanmaz: #401 #400'ün kodunu içerir. Önce #400'ün sorunu çözülür, numaralar o anki en yüksekten
  yeniden verilir (bu tablo güncellenir).
- `surum.json` bir kez 143'e çevrildiyse #400'ün geri dönüşü artık 142 OLAMAZ: 143'ü açmış cihazlar yalnız kendilerinden yeni sürüme
  geçer (`surumDahaYeniMi`), 142'ye geçmez; yalnız yeni açılışlar başlatıcıdan 142'yi alırdı ve cihazlar karışık kalırdı. 144 de olmaz
  (144 = 141 kodu, #400 içinde). Bu durum için hazırlık numarası **1.744.147** (124 kodu, derlenmedi); önce 163 geri alınır. Ambalaj (145 / 146)
  yayınlanmışsa numara o anki en yüksek yayın numarasının ve buluttaki `surum` kaydının üstünden verilir. (Tablo G1 / G2 / G3.)
- Geri dönüş dosyası `yap.sh` ile, geri aldığı kodun commit'inden derlenir; yayındaki dosyayla farkı yalnız sürüm satırları olmalı (`diff`).
  142: `dcd23b7` + yalnız `015-sabitler.jsx` sürüm satırları; 131 ile farkı 5 satır (başlık, `SURUM`, `SURUM_TARIHI`, `SURUM_NOTU`, geçmiş
  kaydı, hata ekranındaki sürüm metni — hepsi sürüm metni).
- **Yayın önkoşulu (G3, korunur):** #401'in adayı (143) + Paket R 17 (163 geri alınmış sunucu) adım 5'ten ÖNCE sınanır. #401
  `055-recete.jsx`'i de değiştiriyor; 141 + R17 sınandı (169 §8.4). 143 + R17 yerelde #401 dalının `179f038` derlemesiyle 9/9 geçti, değerler
  141 + R17 ile birebir (`sonuc-ekran-tuketim-hassasiyet-1.744.143-r17.txt`, #401 dalında). Önkoşul KALKMAZ: #401 güncel main üzerine yeniden
  kurulunca, yayın adımından önce aynı sınama o derlemeyle yeniden koşulur. Bu kontrol yapılmadan `surum.json` → 143 yapılmaz.

## #400 — inceleme özeti (birleştirme / kurulum / yayın onayı YOK)

**Kapsam:** üretim teslim ve İşi Ver'de reçete tüketimi kayıt hassasiyetinde (6 hane, satır başına 2 hane yuvarlama kaldırıldı);
istemci kuralı sunucudan okur (`rct_surum() >= 18` → ortak kural, değilse eski 2 hane), okunamazsa ya da hesaptan sonra değişirse
hiçbir şey yazmadan durur. Sunucu 163 (Paket R 18): yalnız `rct_teslim_fis_denetle` ve `rct_surum` değişir, parmak izi korkuluğu var.
Salt okur 164: geçmiş farkların dökümü (geçmiş hareket DÜZELTİLMEZ).

**İkinci inceleme turu (5 Aralık, 169 §8):** barkod / İşi Ver / Teslim çift okutma kilidi; barkod "alındı" yalnız doğrulanmış başarıda;
050 açıklaması. Kod değişti → aday **1.744.141**, geri dönüş **1.744.142** (130 / 131 terk).

**Testler (yerel; son kod 1.744.141; sonuç dosyaları `test/inceleme/`):**
| Sınama | Sonuç |
|---|---|
| Önce: 1.744.124 + R17 | 9/9 (yuvarlama farkları ölçüldü) |
| Aday 1.744.141 + R17 | 9/9, değerler ÖNCE ile birebir |
| Aday 1.744.141 + R18 | 14/14 |
| Kural değişimi / okunamama (K1–K4), R17 / R18 | 8/8 + 8/8 |
| Yeni / eski istemci birleşimleri (141 ↔ 124) | 12/12 |
| 163 + 162 birlikte, geri alma birebir (ilk tur; istemci yok) | 14/14 |
| JS ↔ PG eşitliği | 20 009 çift, 0 fark |
| Çift okutma / çift basış, kural düşmesi, fis_kes düşmesi, sunucu reddi, yazma reddi + bekleyen defter | 1.744.130: 11/16 · **1.744.141: 16/16** |
| Üslü küçük katsayı (5e-7 sayı / "5e-7" metin), R18 / R17 | 7/7 + 6/6 |
| Eski yol (fiş defteri kapalı) ret sonrası | ölçüm: stok yazılmaz, KR091 "inceleme"; 124'te de aynı (önceden var, düzeltilmedi) |
| **Geri dönüş SIRASI: 141+R18 → 163 geri al (R17) → 141+R17 → 142+R17**, geçmiş satır parmak izi | **14/14** (`sonuc-geri-donus-sirasi-141-142.txt`) |
| İlk tur geri dönüş 131 + R17 / R18 (142 ile aynı kod) | 9/9 · 2/2 (R18'de KR093 → önce 163 geri alınır) |
| Sürüm sırası (`birim-surum-sirasi.js`) | 16/16 |
| `kosu.sh` (temiz worktree) | PR gövdesinde |

**Dosyalar ve parmak izleri:**
| Dosya | SHA-256 |
|---|---|
| `atolye-erp-v1.744.141.html` (aday) | `43d792bdf493475fd4e31bb509de9a82b9a715ff9ab1da4082d187f95c3fa711` |
| `atolye-erp-v1.744.142.html` (geri dönüş, 124 kodu) | `3de5765418b0a7909f878147a5af0b371a9ddbeacb83bc07bba1dfc6887cf145` |
| `atolye-erp-v1.744.130.html` / `-131.html` | TERK (dalda kalır, kullanılmaz) |

1.744.142 ile yayındaki 1.744.124 dosyası arasındaki fark (9 satır): başlık, `SURUM`, `SURUM_NOTU`, sürüm geçmişine bir kayıt, hata
ekranındaki sürüm metni.

**Kurulum sırası (onay sonrası):** 1) #400 main'e (HTML'ler; `surum.json` DEĞİŞMEZ) → 2) `surum.json` → 1.744.141, cihazların geçtiği
görülür (istemci R17'de eskisiyle birebir) → 3) 164'ün "0 PARMAK İZİ" satırı R17 gövdesini gösteriyor mu bakılır → 4) 163 kurulur.
**Geri dönüş:** 163 kuruluysa önce `163-tuketim-hassasiyet-r18-geri-al.sql`, sonra buluttaki `surum` kaydı kontrol, sonra `surum.json` → 1.744.142
(yalnız 143'e çevrilmeden önce; sonrası G2 → 1.744.147).

## #400 ve #401: bağımlılık ve yayın sırası (tek tablo, 5 Aralık — ikinci düzen)

Hiçbir adımın onayı yok. Her satır ayrı onay ister; geri dönüş satırları da ayrı onay ister.

| Adım | Ne | Önkoşul (bağımlılık) | Numara / dosya | Geri dönüş (her biri ayrı onay) | Durum |
|---|---|---|---|---|---|
| 1 | #400 main'e birleştirme (HTML 141 + 142, `surum.json` DEĞİŞMEZ) | — (main `dcd23b7` tabanlı) | 141 `43d792bd…a711`, 142 `3de57654…f145` | birleştirme geri alınır | TASLAK, incelemede; onay yok |
| 2 | `surum.json` → 1.744.141 | 1 | 1.744.141 (R17 ile eskisi gibi çalışır) | yalnız adım 5'ten ÖNCE: (163 kuruluysa önce 163 geri al) `surum.json` → 142 | onay yok |
| 3 | 164 "0 PARMAK İZİ" ile R17 gövdesi doğrulanır, 163 kurulur (Paket R 18) | 2 (istemci sunucudan ÖNCE) | 163 uygula `7d91b41a…3841` | 163 geri al `a86f55c4…510d` → R17; 141 bu durumda da çalışır (geri dönüş sırası sınaması, 169 §8) | onay yok |
| 4 | #401, güncel main (#400 dahil) üzerine yeniden kurulur; main'e birleştirme | 1 (#401 #400'ü İÇERİR, birleştirdi) — 3 gerekli değil (#401 sunucu istemez), ama sıra 3'ten sonra | 143 (#401 dalında); 144 bu adımda 141 kodundan derlenir | birleştirme geri alınır | TASLAK; onay yok |
| 5 | `surum.json` → 1.744.143 | 4, #400 geri alınmamış olmalı, **ve G3 kontrolü (143 + R17) yapılmış olmalı** | 1.744.143 | `surum.json` → 144 (= 141 kodu; 163 dokunulmaz) | onay yok |
| G1 | #400 geri alınır — `surum.json` **143'e hiç çevrilmemişken** (adım 2–4 arası) | cihazlar en çok 141'de | 142 (124 kodu, derlendi) | 163 kuruluysa önce 163 geri al → buluttaki `surum` kaydı kontrol → `surum.json` → 142. #401 YAYINLANMAZ | — |
| G2 | #400 geri alınır — `surum.json` **143'e çevrildikten sonra** (adım 5 ve sonrası; #401 de geri alınıp 144'e dönülmüş olsa bile) | cihazlar 143'e (ya da 144'e) geçmiş olabilir: 142 < 143 → **142'ye kendiliğinden GEÇMEZLER** | **1.744.147** (hazırlık numarası, derlenmedi): 124 kodu (`dcd23b7`), farkı yalnız sürüm satırları | önce 163 geri al → buluttaki `surum` kaydı salt okur kontrol (147'den yüksekse etkisiz) → `surum.json` → 147. 142 ve 144 KULLANILMAZ (144 = 141 kodu, #400 içinde) | — |
| G3 | Yalnız 163 geri alınır, istemci 143'te kalır | adım 5 | — | 163 geri al. 141 + R17 sınandı; **143 + R17 sınanmadı** (#401 `055-recete.jsx`'i de değiştiriyor) — **yayın önkoşulu**: adım 5'ten önce yapılır | — |
| 6 | Ambalaj (ayrı dal, başlamadı) | 5 + Planlama çekirdeği 056 | 145 / 146 | 146 = 143 kodu. Ambalaj yayınlandıktan sonra G2 gerekirse 147 de yetmeyebilir → o anki en yüksek numaranın üstü | başlamadı |
| AÇIK | Proses Planlama kısmi iş düşürme; tek işlemde plan kaydı (sunucu) | 4'ten sonra ayrı dallar | 168 | 168 | açık iş, bu PR'larda YOK |
