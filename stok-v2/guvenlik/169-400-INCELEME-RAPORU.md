# 169 — #400 Tüketim hassasiyeti: tek inceleme raporu (4 Aralık)

**PR durumu: TASLAK.** İncelemeye sunuldu, "hazır" işaretlenmedi. Bu raporun hiçbir yeri PR'ı hazır saymaz.
**Onay yok:** main'e birleştirme, 163 sunucu kurulumu, `surum.json` değişikliği ve yayın yapılmadı. Her biri ayrı onay ister;
her geri dönüş adımı da ayrı onay ister. Canlı veriye dokunulmadı. Geçmiş hareketler düzeltilmez.

## 1. Dal ve kod başı

| | |
|---|---|
| Dal | `claude/tuketim-hassasiyet` (PR #400, taslak) |
| İncelenen kod başı | `392f583d639559c1ae172baccd85179e3ffe345b` |
| Taban (main) | `dcd23b75c83ac745ef4f0594adb49e8e0b25c1bc` (yayında 1.744.124, Paket R 17) |
| Bu raporun commit'i | yalnız belge ve test dosyası ekler (169, 167, `birim-surum-sirasi.js`, `geri-donus-sirasi-sina.sh`, `sonuc-geri-donus-sirasi.txt`, DEVAM-NOTU). `src/` ve HTML'ler `392f583` ile birebir aynı. Dalın son başı PR'da ve sohbetteki raporda yazılıdır. |

## 2. Aday ve geri dönüş dosyaları (tam SHA-256)

| Dosya | Rol | SHA-256 |
|---|---|---|
| `atolye-erp-v1.744.130.html` | **aday** | `35db73e97b10ef8ad3b351ce979e9e2fd6c629130c3d83111dcb301884eb8a75` |
| `atolye-erp-v1.744.131.html` | **geri dönüş** (1.744.124 kodu) | `534c421f6eb0b21d29f5c097bb2beaff681c8df1d8075fc4b6f2f77416d9f2f4` |

1.744.131 ile yayındaki 1.744.124 arasındaki fark 9 satırdır: başlık, `SURUM`, `SURUM_NOTU`, sürüm geçmişindeki bir kayıt ve hata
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

`surum.json` listede yok: değişmedi. Silinen yayın HTML'i yok.

## 5. Geri dönüş sırası (kullanıcı: "130 istemcisi, 163 geri alınıp R17'ye dönüldüğünde de çalışmalı; ardından 131'e geçilebilmeli. Geçmiş hareketler değişmemeli.")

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

## 6. Diğer sınamalar (167 §#400 ile aynı; sonuç dosyaları `test/inceleme/`)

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

**Kurulum:**
1. #400 main'e birleştirilir (HTML'ler; `surum.json` DEĞİŞMEZ).
2. `surum.json` → 1.744.130. İstemci R17'de eskisiyle birebir çalışır.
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
