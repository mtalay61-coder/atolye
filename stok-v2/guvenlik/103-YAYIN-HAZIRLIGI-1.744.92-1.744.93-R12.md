# Yayın hazırlığı — aday 1.744.92 · geri dönüş 1.744.93 · Paket R sürüm 12 (1 Aralık 2026)

**Hiçbiri yapılmadı; her biri ayrı açık onay ister:** canlıda salt okur sorgular (100, 102) dışında hiçbir şey çalıştırılmayacak;
Paket R sürüm 12 kurulumu, istemci yayını (`surum.json`, main birleştirmesi), gün sonu fonksiyonu yapıştırma ve cihazda deneme ayrı adımlar.
**Gün sonu değişikliği bu yayına bağlı değildir** (kullanıcı kararı): 1.744.92 ve 1.744.93 gün sonu fonksiyonunu değiştirmedi; Supabase'deki
gün sonu fonksiyonu olduğu gibi kalır.

## 1. Dosyalar

| Bileşen | Dal | Commit | Dosya · SHA-256 |
|---|---|---|---|
| İstemci **1.744.92** (aday) | `claude/uretim-cikan` | kod `a876ca8`, derleme `8ee6710` | `atolye-erp-v1.744.92.html` · `2d55114e115c548f6b435b547018d9ebff20c2305c2b13a2b69aaee25cf7ed52` |
| Geri dönüş **1.744.93** (= 1.744.90 kodu, yayındaki) | `claude/geri-donus-1744-93` | `45a485e`, sınama `5170d6e` | `atolye-erp-v1.744.93.html` · `4228806137b22026504a329d6542760184dd773d47a34631b862b5c885b7ad2b` |
| **Paket R sürüm 12** | `claude/paket-r-s12` | `5fda803` | `78-r-uygula.sql` · `70194b1dd22cfb3402cfcf2dc80ef4f817082ded75c8af7a9ff9a42d1343eb72` |
| | | | `78-r-durdur.sql` · `7e7c9fb355c07bb7ceb89cf4c1a81a86c5e27308664308f7719ce37607938d54` |
| | | | `78-r-surdur.sql` · `15e214502082cedba32fe73e6d27350134c9f33eb10d213bcd46f698d3ce7714` |
| | | | `78-r-geri-al.sql` · `a9f067c1ebeb1de5604af848d3b38929402cf9efeefed5fb3b50d03df7c724cf` (R11 ile AYNI) |
| | | | `78-r-durum-salt-okur.sql` · `de311258d2440c87f327a717bdbe0b80bdfa19da7bd24d0d33b8c1213925365d` (R11 ile AYNI) |
| R12'den geri iniş (= R11 kurulumu) | `claude/paket-r-s11-kopya-dar` | `5de7526` | `78-r-uygula.sql` · `92857e1a62b947630c1356a3b388e7f3b7b3701a3a4712856f21b7eb6f061f9d` |
| Salt okur tarama 100 | `claude/paket-r-recete` | `c9fa0db` | `c977f4a25220edd3be3a3976a57bf6d8ecce6cc54941b8c2a94e2c58ce4af505` |
| Salt okur etki 102 | `claude/paket-r-recete` | `f4cf525` | `d888af62c533c8842bd4bbb1c3c1ac8cb9dfa1bb97e80471d20e5ed299b6ecd2` (reçete açığı grubu eklendi) |
| Yayındaki | `main` | `40001ef` | `atolye-erp-v1.744.90.html` · `315e340f04fcac27bd0428c1e9f31c2d770342ab8aa55bd06f843761249cd6a9` |

## 2. Ne değişiyor

- **1.744.92 (istemci, yalnız gösterim):** üretim kartında proses detayının hammadde tablosu ÜRT fişli teslimlerde Çıkan'ı doğru gösterir;
  iptal sayılmaz, iade net, mamul girişi tabloda yok; tablo boşsa "satır var ama uymuyor" ↔ "tanımlı değil" ayrı ileti (101 §2).
  Veri yazımı, fiş yükü, sunucu çağrısı DEĞİŞMEDİ.
- **Paket R sürüm 12 (sunucu):** işaretli teslimde, adımın reçete satırı (kimlikli, prosesi bu adım, hammaddesi kayıtlı; tamirde seçilen)
  varsa ve hiçbiri emrin mamul rengine uymuyorsa **KR094** — teslim bütünüyle reddedilir, hiçbir şey yazılmaz. Satır hiç yoksa bugünkü
  meşru yol (durmaz). İleti: `KR094: Reçetede "<adım>" adımının "<renk>" rengine uyan satırı yok — teslim kaydedilmedi. Reçeteye bu rengin
  satırını ekleyin (ürün: …, adımın satırı: N).` (istemciler ilk 160 karakteri gösterir; önemli kısım başta).
  **Kapsam dışı (durdurmaz):** renk uyuyor ama bu teslimin bedeni yok; eski (işaretsiz) istemci — 1.744.69 öncesi açık kalmış bir sekme;
  ilk kısmi teslimde elle verilenin tamamı düşülmüş eski kalan iş.
- **İstemci ile paket bağımsız:** 1.744.92 R11 ile de R12 ile de çalışır; 1.744.90 / 1.744.93 R12 ile çalışır (R12 retti ekranda gösterir).

## 3. Önerilen sıra (her adım ayrı onay)

1. **100** (yalnız mamul teslim adayları) ve **102** (R12 kurulunca duracak açık adımlar) canlıda salt okur çalıştırılır, sonuç gönderilir.
   102'de DURUR satırı varsa ilgili reçeteler R12'den ÖNCE tamamlanır (ya da durma bilerek kabul edilir) — aksi hâlde o üretimlerin
   teslimi R12 kurulur kurulmaz durur. Özellikle "mamul rengi boş" satırlı reçeteler.
2. Gece yedeği iş akışı → doğrulanmış taze yedek.
3. Paket R sürüm 12: `78-r-uygula.sql` (12) → durum `99|GENEL|KURULU`, `rct_surum()` = 12.
4. İstemci 1.744.92 yayını (`surum.json` → `atolye-erp-v1.744.92.html`).
5. Gözlem; sorun çıkarsa geri dönüş yolları (§5).

3 ve 4 bağımsızdır; sırası değişebilir ya da yalnız biri yapılabilir.

## 4. Doğrulamalar

| | Sonuç |
|---|---|
| 1.744.92 `kosu.sh` | 275 senaryo · 275 AYNI · 0 FARKLI · 0 HATALI · 0 diğer; birim ✗ yok |
| 1.744.93 `kosu.sh` | 275 senaryo · 275 AYNI · 0 FARKLI · 0 HATALI · 0 diğer; birim ✗ yok |
| 1.744.93 0000 okutma (R12 şablonu) | ilk koşu 3/4: madde 3 eski geri dönüşün (1.744.48 kodu) 0021 basmasını bekliyordu; 1.744.93 = 1.744.90 kodu 0000 basar (yayındakiyle aynı). Beklenti kod tabanına bağlandı → 4/4 |
| 1.744.92 ekran-uretim-cikan | R11: 13/13 (UE kabul edilir) · R12: 13/13 (UE KR094 ile durur, fiş / stok / atama değişmez, ekranda neden ve yapılacak iş görünür; UD reçetesiz adım durmaz; UB renk uyan beden uymayan durmaz) |
| R12 sunucu `r-recete-acik-sina.sh` | R12: 12/12 · R11 (önce): 9/9 — R11'de A (renk uymuyor) ve H (ara proses) kabul ediliyor |
| R12 zinciri (`sonuc-s12/OZET.txt`) | §4a |

### 4a. Paket R sürüm 12 zinciri

`claude/paket-r-s12` `4a4f445`, `test/inceleme/sonuc-s12/OZET.txt` (canlıdaki yol: R11 kurulu şablona R12).

| Sınama | Sonuç |
|---|---|
| şablon 11 → 12 | sürüm 12 · `99|GENEL|KURULU` |
| r-recete-acik (yeni) | R12 12/12 · R11 (önce) 9/9 — R11'de renk uymayan ve ara proses teslimi KABUL |
| r-yerine · r-teslim-beden · y · s | 28/28 · 64/64 · 38/38 · 30/30 |
| r-sunucu | 149/149 (ilk koşu 147/2: sınamada sabit "11" sürüm beklentisi — üretici sabitine bağlandı) |
| kurulum / geri alma LF·CRLF dört sıra | hepsi KURULU sürüm 12 → KURULU DEĞİL, bütün public işlevler özgün |
| yükseltme 9 → 12, 11 → 12 | teslim denetimi çağrısı 1 kez; geri alınca özgün |
| geri iniş 12 → 11 | `rct_surum()` 11, KR094 gövdede yok, işlevler R11 kurulumuyla birebir; ardından geri alma özgün |
| 1.744.92 ekran (R12) | üretim kartı 13/13 · reçete zinciri 12/12 · emir kimlik 8/8 · teslim×beden 5/5 · kısmi 8/8 · ürün kartı 11/11 |
| 1.744.93 ekran (R12) | üretim kartı 7/13 — kalan 6 geri dönüşte BEKLENEN eski gösterim; R12 reddi (UE) ve veri tarafı geçti · öteki zincirler 1.744.92 ile aynı |
| 1.744.91 (1.744.48 kodu, eski istemci) | reçete rengi 2/3 (sürüm 11'deki bilinen yol 3, değişmedi) · kimliksiz 3/3 · durdurma 3/3 |
| durdurma kipinde 1.744.93 | 2/3 — **R12'den bağımsız**: R11 durdurmada 1.744.93 ve 1.744.92 de 2/3 (`ek-R11-durdurma-*`). Bkz. §4b |
| r-api (yerel Supabase) | teslim denetimi açık 29/29 · kapalı 67/67 (ilk koşu 66/1: aynı sabit "11") |

### 4b. Bulgu (yeni değil): durdurma kipi 1.744.69+ istemcide reçeteli teslimi tümden durdurur

`78-r-durdur.sql` çalıştırılınca `rct_surum()` 0 döner; 1.744.69+ istemci (yayındaki 1.744.90, aday 1.744.92, geri dönüş 1.744.93) reçeteye
bağlı tüketim içeren HER teslimi göndermeden durdurur ("Sunucudaki reçete tüketim denetimi eski (sürüm ?, gereken 9)"). Paket metni de
bunu söyler ("istemci de göndermez"). Yani durdurma, yayındaki istemciyle "denetimsiz devam" değil, **reçeteli teslimin tümden durması**
demektir; yalnız reçetesi olmayan adımlar sürer. Paketi kaldırmak gerekirse sıra: durdur → geri al; arada reçeteli teslim yapılamaz.
Bu R12 ile değişmedi; ayrı karar konusu.

## 5. Geri dönüş yolları

- **İstemci:** 1.744.93 (`surum.json` → `atolye-erp-v1.744.93.html`). Kod = 1.744.90; Çıkan gösterimi eski hâline döner (yalnız gösterim;
  veri doğru). 1.744.92 veri biçimi değiştirmediği için 1.744.93 1.744.92'nin yazdığı her kaydı okur. 1.744.91 (1.744.48 kodu) artık
  KULLANILMAZ (1.744.92'nin altında).
- **Paket R 12 → 11:** R11'in `78-r-uygula.sql`'i (`5de7526`, SHA yukarıda) yeniden çalıştırılır → `rct_surum()` 11, KR094 kalkar; işlevler
  R11 kurulumuyla birebir (zincirde sınandı). Paketi tümden kaldırma: `78-r-durdur.sql` → `78-r-geri-al.sql` (R11 ile aynı dosya).
- **Veri:** R12 hiçbir mevcut kaydı değiştirmez; yalnız yeni teslimi reddeder.

## 6. Açık kalanlar

- 1.744.92'nin R12'siz tek başına yayın seçeneği: `104-YAYIN-SECENEGI-1.744.92-TEK-BASINA.md`.
- R12 kapsam dışı yollar (beden, eski istemci): `105-ACIK-IS-R12-KAPSAM-DISI.md`.

- 100 ve 102'nin canlı sonuçları bekleniyor (aday listesi hatalı teslim sayılmaz).
- K1, `recete-genis`, SF-261130001 — açık.
- Gün sonu fonksiyonu (1.744.90 dalındaki `e989099505e2aeda9b8d6905ed13a9baa961dcbe1c48d134b2a8f840e8bd6ccd`) yapıştırma — ayrı, bu yayından bağımsız.
- Cihazda deneme — ayrı onay.
