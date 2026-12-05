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

## Tablo (yayın sırasıyla)

| Sıra | İş | Dal / PR | Aday | Geri dönüş | Geri dönüşün kodu | Sunucu | Geri dönüş sırası |
|---|---|---|---|---|---|---|---|
| 0 | (yayında) | main `dcd23b7` | 1.744.124 | — | — | Paket R 17 | — |
| 1 | Tüketim hassasiyeti | `claude/tuketim-hassasiyet`, #400 | **1.744.130** | **1.744.131** | 1.744.124 (fark yalnız sürüm satırları) | 163 → Paket R 18 (istemciden SONRA) | önce 163 geri al, sonra `surum.json` → 131 |
| 2 | Planlama bütünlüğü | `claude/planlama-butunluk`, #401 (taslak) | **1.744.136** (derlendi, `fd1e46c8…eb7`) | **1.744.137** (derlenmedi: #400 main'e girince 130 kodundan) | 1.744.130 (#400 hâli) | yok | `surum.json` → 137 |
| 3 | Ambalaj | ayrı yerel dal (başlamadı) | 1.744.138 | 1.744.139 | 1.744.136 | belirlenecek | belirlenecek |

Boş bırakılan numaralar: **1.744.129** (eski geri dönüş, adaydan düşüktü), **1.744.132 / 1.744.133** ve **1.744.134 / 1.744.135** (#401'in ilk iki derlemesi 132 ve 134'tü; yayınlanmadı, yeni kodla aynı numarayı yeniden derlemeyi `yap.sh` engeller → 136, 5 Aralık). 132 ve 134 HTML'leri #401 dalında durur, hiçbir yere yönlendirilmez. Hiçbiri `surum.json`'a yazılmaz.
Ayrılan hazırlık numarası: **1.744.140** — yalnız 136 yayınlandıktan sonra #400'ün tam geri dönüşü gerekirse (124 kodu, derlenmedi; tablo G2).

Kurallar:
- #401, #400 main'e girdikten sonra güncel main üzerine yeniden kurulur; numarası değişmez (136), çünkü 131 #400'ün geri dönüşüne ayrıldı.
  #401 dalı #400 dalını birleştirdi (bu belge, `birim-surum-sirasi.js` ve 130 / 131 HTML'leri #401'de de aynı parmak iziyle durur).
- **#400 geri alındıktan sonra** #401 yayınlanmaz: #401 #400'ün kodunu içerir. Önce #400'ün sorunu çözülür, numaralar o anki en yüksekten
  yeniden verilir (bu tablo güncellenir).
- `surum.json` bir kez 136'ya çevrildiyse #400'ün geri dönüşü artık 131 OLAMAZ: 136'yı açmış cihazlar yalnız kendilerinden yeni sürüme
  geçer (`surumDahaYeniMi`), 131'e geçmez; yalnız yeni açılışlar başlatıcıdan 131'i alırdı ve cihazlar karışık kalırdı. 137 de olmaz
  (137 = 130 kodu, #400 içinde). Bu durum için hazırlık numarası **1.744.140** (124 kodu, derlenmedi); önce 163 geri alınır. Ambalaj (138 / 139)
  yayınlanmışsa numara o anki en yüksek yayın numarasının ve buluttaki `surum` kaydının üstünden verilir. (Tablo G1 / G2 / G3.)
- Geri dönüş dosyası `yap.sh` ile, geri aldığı kodun commit'inden derlenir; yayındaki dosyayla farkı yalnız sürüm satırları olmalı (`diff`).

## #400 — inceleme özeti (birleştirme / kurulum / yayın onayı YOK)

**Kapsam:** üretim teslim ve İşi Ver'de reçete tüketimi kayıt hassasiyetinde (6 hane, satır başına 2 hane yuvarlama kaldırıldı);
istemci kuralı sunucudan okur (`rct_surum() >= 18` → ortak kural, değilse eski 2 hane), okunamazsa ya da hesaptan sonra değişirse
hiçbir şey yazmadan durur. Sunucu 163 (Paket R 18): yalnız `rct_teslim_fis_denetle` ve `rct_surum` değişir, parmak izi korkuluğu var.
Salt okur 164: geçmiş farkların dökümü (geçmiş hareket DÜZELTİLMEZ).

**Testler (yerel; sonuç dosyaları `test/inceleme/`):**
| Sınama | Sonuç |
|---|---|
| Önce: 1.744.124 + R17 | 9/9 (yuvarlama farkları ölçüldü) |
| Aday 1.744.130 + R17 | 9/9, değerler ÖNCE ile birebir |
| Aday 1.744.130 + R18 | 14/14, her senaryo doğru değerde |
| Kural değişimi / okunamama (K1–K4) | 8/8 + 8/8 |
| Yeni / eski istemci birleşimleri | 8/8 (0 aşama kaldı) |
| 163 + 162 birlikte, geri alma birebir | 14/14 |
| JS ↔ PG eşitliği | 20 009 çift, 0 fark |
| **Geri dönüş 1.744.131 + R17** | **9/9, ÖNCE ile aynı** (`sonuc-ekran-tuketim-hassasiyet-1.744.131-r17.txt`) |
| **Geri dönüş 1.744.131 + R18** | **2/2: reçeteli teslim KR093, hiçbir şey yazılmadı** → önce 163 geri alınır |
| **Geri dönüş SIRASI: 130+R18 → 163 geri al (R17) → 130+R17 → 131+R17**, geçmiş satır parmak izi | **14/14** (`sonuc-geri-donus-sirasi.txt`, `geri-donus-sirasi-sina.sh`) |
| Sürüm sırası (`birim-surum-sirasi.js`) | 13/13 |
| `kosu.sh` | birim + tarayıcı senaryoları temiz (aday 130 ile) |

**Dosyalar ve parmak izleri:**
| Dosya | SHA-256 |
|---|---|
| `atolye-erp-v1.744.130.html` (aday) | `35db73e97b10ef8ad3b351ce979e9e2fd6c629130c3d83111dcb301884eb8a75` |
| `atolye-erp-v1.744.131.html` (geri dönüş, 124 kodu) | `534c421f6eb0b21d29f5c097bb2beaff681c8df1d8075fc4b6f2f77416d9f2f4` |

1.744.131 ile yayındaki 1.744.124 dosyası arasındaki fark (9 satır): başlık, `SURUM`, `SURUM_NOTU`, sürüm geçmişine bir kayıt, hata
ekranındaki sürüm metni. 1.744.129 daldan kaldırıldı (numarası adaydan düşüktü).

**Kurulum sırası (onay sonrası):** 1) #400 main'e (HTML'ler; `surum.json` DEĞİŞMEZ) → 2) `surum.json` → 1.744.130, cihazların geçtiği
görülür (istemci R17'de eskisiyle birebir) → 3) 164'ün "0 PARMAK İZİ" satırı R17 gövdesini gösteriyor mu bakılır → 4) 163 kurulur.
**Geri dönüş:** 163 kuruluysa önce `163-tuketim-hassasiyet-r18-geri-al.sql`, sonra buluttaki `surum` kaydı kontrol, sonra `surum.json` → 1.744.131.

## #400 ve #401: bağımlılık ve yayın sırası (tek tablo, 5 Aralık)

Hiçbir adımın onayı yok. Her satır ayrı onay ister; geri dönüş satırları da ayrı onay ister.

| Adım | Ne | Önkoşul (bağımlılık) | Numara / dosya | Geri dönüş (her biri ayrı onay) | Durum |
|---|---|---|---|---|---|
| 1 | #400 main'e birleştirme (HTML 130 + 131, `surum.json` DEĞİŞMEZ) | — (main `dcd23b7` tabanlı) | 130 `35db73e9…8a75`, 131 `534c421f…f2f4` | birleştirme geri alınır | TASLAK, incelemede; onay yok |
| 2 | `surum.json` → 1.744.130 | 1 | 1.744.130 (R17 ile eskisi gibi çalışır) | yalnız adım 5'ten ÖNCE: (163 kuruluysa önce 163 geri al) `surum.json` → 131 | onay yok |
| 3 | 164 "0 PARMAK İZİ" ile R17 gövdesi doğrulanır, 163 kurulur (Paket R 18) | 2 (istemci sunucudan ÖNCE) | 163 uygula `7d91b41a…3841` | 163 geri al `a86f55c4…510d` → R17; 130 bu durumda da çalışır (169 §5, 14/14) | onay yok |
| 4 | #401, güncel main (#400 dahil) üzerine yeniden kurulur; main'e birleştirme | 1 (#401 #400'ü İÇERİR, birleştirdi) — 3 gerekli değil (#401 sunucu istemez), ama sıra 3'ten sonra | 136 `fd1e46c8…eb7`; 137 bu adımda 130 kodundan derlenir | birleştirme geri alınır | TASLAK; onay yok |
| 5 | `surum.json` → 1.744.136 | 4, ve #400 geri alınmamış olmalı | 1.744.136 | `surum.json` → 137 (= 130 kodu; 163 dokunulmaz) | onay yok |
| G1 | #400 geri alınır — `surum.json` **136'ya hiç çevrilmemişken** (adım 2–4 arası) | cihazlar en çok 130'da | 131 (124 kodu, derlendi) | 163 kuruluysa önce 163 geri al → `surum.json` → 131. #401 YAYINLANMAZ | — |
| G2 | #400 geri alınır — `surum.json` **136'ya çevrildikten sonra** (adım 5 ve sonrası; #401 de geri alınıp 137'ye dönülmüş olsa bile) | cihazlar 136'ya (ya da 137'ye) geçmiş olabilir: 131 < 136 → **131'e kendiliğinden GEÇMEZLER** | **1.744.140** (hazırlık numarası, derlenmedi): 124 kodu (`dcd23b7`), farkı yalnız sürüm satırları | önce 163 geri al → buluttaki `surum` kaydı salt okur kontrol (140'tan yüksekse etkisiz) → `surum.json` → 140. 131 ve 137 KULLANILMAZ (137 = 130 kodu, #400 içinde) | — |
| G3 | Yalnız 163 geri alınır, istemci 136'da kalır | adım 5 | — | 163 geri al. 130 + R17 sınandı (169 §5); **136 + R17 ayrıca sınanmadı** (#401 `055-recete.jsx`'i de değiştiriyor) — adım 5'ten önce yapılacak açık kontrol | — |
| 6 | Ambalaj (ayrı dal, başlamadı) | 5 + Planlama çekirdeği 056 | 138 / 139 | 139 = 136 kodu. Ambalaj yayınlandıktan sonra G2 gerekirse 140 de yetmeyebilir → o anki en yüksek numaranın üstü | başlamadı |
| AÇIK | Proses Planlama kısmi iş düşürme; tek işlemde plan kaydı (sunucu) | 4'ten sonra ayrı dallar | 168 | 168 | açık iş, bu PR'larda YOK |
