# Yayın planı — aday 1.744.78 · geri dönüş 1.744.79 · Paket R sürüm 11 (30 Kasım 2026, KOD SABİT)

Bu belge `91-YAYIN-PLANI-EK-1.744.75-RENKSIZ-0000.md`'nin yerini alır (91 tarihçe olarak kalır); `82-YAYIN-ONAY-PAKETI-1.744.71.md`'deki onay
adımlarını ve geri dönüş koşullarını değiştirmez, yalnız sürümleri ve kanıtları günceller. Kod bu commit'lerde SABİTTİR; yeni kapsam eklenmedi.
**Hiçbiri yapılmadı ve her biri ayrı açık onay ister:** canlıya paket kurulumu, canlı veri / barkod değişikliği, main birleştirmesi,
`surum.json`, yayın. **Bağımsız kod incelemesinin sonucu beklenir.**

## 1. Kesin commit'ler ve özetler

| Bileşen | Dal | Kod commit | Sınama sonucu commit | Dosya · SHA-256 |
|---|---|---|---|---|
| İstemci adayı **1.744.78** | `claude/renksiz-varyant` | `0708c1a` | `3ef49fa` | `atolye-erp-v1.744.78.html` · `13bed1ff8a0d475a8b8f2c994fa71e35bc614cddb5dc1b3d235abc8ee8f1c315` |
| Geri dönüş **1.744.79** (1.744.48 kodu) | `claude/geri-donus-1744-79` | `88a84a7` | `8e7807b` | `atolye-erp-v1.744.79.html` · `2b2e3149fd1cf1675b2a01ca6b25477b8ba555b3f8f24d4a5ef3e23c685a5721` |
| **Paket R sürüm 11** | `claude/paket-r-s11-kopya-dar` | `5de7526` | `2e5f222`, `f879c95` | aşağıda |
| Yayındaki sürüm | `main` | `5937c33` | — | `atolye-erp-v1.744.48.html` · `9a3d8786e4e659e884bd2f5f6417fa1f791cbc2f2475de54ff741a314276723d` |

Paket R sürüm 11 dosyaları (`5de7526`):

| Dosya | SHA-256 |
|---|---|
| `78-r-uygula.sql` | `92857e1a62b947630c1356a3b388e7f3b7b3701a3a4712856f21b7eb6f061f9d` |
| `78-r-geri-al.sql` | `a9f067c1ebeb1de5604af848d3b38929402cf9efeefed5fb3b50d03df7c724cf` |
| `78-r-durum-salt-okur.sql` | `de311258d2440c87f327a717bdbe0b80bdfa19da7bd24d0d33b8c1213925365d` |
| `78-r-durdur.sql` | `9b3ce03983a8f7b394febf58232d509600e20100063c59418a897b1406ee091c` |
| `78-r-surdur.sql` | `959ee6f19f21e5acd234e9fe8282d52407858945cc9de1997f62f4ad818a06b1` |
| `78-r-gecis-salt-okur.sql` | `c972227ac4880eafc15bc6fd9c7ccdb5ba1715328e873d66e6c732f30caec658` |

Canlıda kurulu (değişmedi): Paket S `71-s-uygula.sql` `000ab0303ba6864cd06bb5f45d86fda5cc0cceb7442e5fb3f76544e0faecf5d7`, Paket Y `73-y-uygula.sql`
`0018bca831358d80903814c36a13ba3428728677ce7c5678524272c59b480820`. Paket R canlıda KURULU DEĞİL (sürüm 9 kuruldu, gözlemde KR081, sürüm 9
geri alma dosyası `d2af0f9836cb4707ffaa4155983ee8d6741daafab7434c60c50b0f4345d67328` ile geri alındı).

## 2. Önerilen sıra (82 ile aynı; her adım ayrı onay)

1. Gece yedeği iş akışını el ile başlat, tamamlandığını doğrula.
2. Paket R sürüm 11 `78-r-uygula.sql` (yukarıdaki özetle eşleştir) → `78-r-durum-salt-okur.sql`: `99 | GENEL | KURULU`, sürüm 11.
3. Gözlem (1.744.48 açıkken reçete rengi değişikliği; 1.744.48 bu paketle yol 1–3'te kabul — canlıya denk kip 3/3).
4. İstemci 1.744.78 yayını (`surum.json`).
5. Sorunda: istemci → **1.744.79** (aday 1.744.78'in üstünde; uygulama düşük numaraya dönmez). Paket R gerekirse `78-r-durdur.sql`
   (tüketim denetimi durur) ya da `78-r-geri-al.sql`.

## 3. Yayının değiştirdikleri (veritabanına yazmayanlar dahil)

- **Renksiz barkodu 0000 — veritabanına YAZMAZ, yeni basılan barkodları DEĞİŞTİRİR.** Canlıda 26 renksiz varyant (88): DENEME HAMMADDE,
  FUSPET (7 ölçü), MONTA ÇİVİSİ, SÜNGER (9 ölçü), TABAN ASTARI (8 ölçü); `90·stok·0021·ölçü` → `90·stok·0000·ölçü`; hiçbirinde stok ya da
  iptal edilmemiş hareket yok. Eski 0021 etiketi aynı renksiz varyanta okunur (gerçek okutma ekranı). 0000 başka varyanta çıkmaz (89, 90:
  948 varyant, etkin + pasif, tam barkod tekrarı 0, ölçü kodu kimlik / ad farkı 0).
- **Geri dönüşte (1.744.79):** renksiz için yine 0021 basılır; adayın bastığı 0000'lı etiketleri okur — **gerçek okutma ekranında
  doğrulandı** (`ekran-geri-donus-0000-okut` 4/4; 91'de bu satır yalnız koddan okunmuştu).
- Kartta renksiz satır "Renksiz"; "Renk Ekle" renksizi ne yerine koyar ne sessizce kaldırır; ayrı "Renksiz varyanta renk ata" (çakışma,
  stok, hareket, reçete / sipariş / üretim bağı, tedarikçi barkodu → engel). Renksiz ayrımı KİMLİKLE: gerçek "Standart" kaydına bağlı
  varyant renksiz değildir; kimliği dolu ama Tanımlar'da bulunamayan varyant da renksiz değildir ("Renk kaydı bulunamadı", barkod yok).
- Yer tutucu ad ("Standart") açılışta, yeni varyantta ve reçete satırında Tanımlar'daki "Standart" kaydına damgalanmaz (12:05 KR081'in kaynağı).

## 4. Doğrulamalar (ayrıntı: son rapor)

| | Aday 1.744.78 | Geri dönüş 1.744.79 |
|---|---|---|
| `kosu.sh` | 275 senaryo · 275 AYNI · birim hatasız | 274 senaryo · 273 AYNI + `recete-genis` FARKLI · birim hatasız |
| Paket R 11 ile ekran (b12_vosyr11) | renk atama 9/9, okutma 9/9, depo okunamaz 5/5, reçete zinciri 12/12, emir 8/8, teslim×beden 5/5, kısmi teslim 8/8, ürün kartı 11/11, teslim ölçümü (ölçüm) | 0000 okutma 4/4 (eski istemci reçete yolları 1.744.48 / 1.744.72 ile 3/3 — aynı kod) |

Paket R 11 sunucu regresyonu (`5de7526`): r-yerine 28/28, r-sunucu 149/149, r-teslim-beden 64/64, y 38/38, s 30/30, r-api 29/29 + 67/67,
LF/CRLF 4 sıra kurulum / geri alma temiz, 9 → 11 ve 10 → 11 yükseltme temiz.

## 5. Açık bulgular (yayın kararından önce bilinmeli)

1. **K1 — Tanımlar yazmasının başlamaması: AÇIK, kapanmadı.** 1.744.71 takım koşusunda (`tanim-is-sirasi`, `otomatik-once` adımı) iki iş
   bırakıldığı hâlde hiçbir Tanımlar yazması gitmedi; bekleyen kayıt defterde kaldı, sunucu değişmedi. O koşunun istek günlüğü ve depo dökümü
   yok; yazmanın neden başlamadığını gösteren kanıt yok (81). Sonraki koşular — tek başına 3, yük altında 8, HTTPS 11, kayıt kipinde 24 ve
   1.744.73 / 1.744.75 / 1.744.78 tam takımlarında birer — AYNI; bunlar kök neden kanıtı DEĞİLDİR. Geri dönüş (1.744.48 kodu) bu senaryoyu
   içermez. Yeniden görülürse `k1-yakala.sh` ilk farklı çıktıyı, istek günlüğünü ve depoyu korur.
2. **`recete-genis` (yalnız geri dönüş 1.744.79 takımı) — ayrı bulgu, AÇIK.** Paralel koşuda kökün zoom'u `1` (altın `1.1`); tek başına
   3/3 AYNI; ilk çıktı korundu (`test/inceleme/sonuc-recete-genis-1.744.79/`). Nedeni belirlenmedi; olası açıklama (kanıtlanmamış): sabit
   beklemelerle yük altında boyut ayarı uygulanmadan ölçülüyor. Altın değişmedi. Aday takımında aynı senaryo AYNI.
3. Belirsiz birleşik varyant (aynı ürün + ölçüde renksiz ve "Standart" kaydına bağlı) ayrı satır olarak seçilemez; barkod basılmaz, okutma
   çözülmez. Canlıda yok (89 D, 90 D = 0).
4. Okut ekranı (236) renksiz satırın renk başlığını "Standart" yazar.
5. Kimlik deposu okunamazken gerçek "Standart" kaydına bağlı varyantların barkodu da geçici olarak basılmaz / okunmaz (doğrulanamaz).
6. Karışık satırda (renksiz ve "Standart" farklı ölçülerde) satır "Standart" görünür; kimliği bulunamayan satır başlıkta "1 renk" sayılır.
7. Paket R 11 duran yol (K4 / ekran yol 3): 1.744.71+'nın mamul rengi kimlikli yazdığı satırı geri dönüş istemcisi eksik model rengine
   kopyalayamaz (KR081). Canlıda mamul rengi kimlikli satır 0. İstisna kullanıcı kararıyla genişletilmedi.
8. Geri dönüş 1.744.79 bu sürümdeki korumaların hiçbirini taşımaz (1.744.48 kodu; 1.744.72 kaydındaki KISMİ TESLİM ve BİLİNEN AÇIK geçerli).

## 6. Kod değişirse yenilenecek doğrulamalar

- Aday `src`: SURUM artar → geri dönüş daha yüksek numarayla yeniden hazırlanır; `yap.sh`, `kosu.sh`, barkod / renksiz birim testleri, dört
  renksiz ekran testi, Paket R 11 ile ekran zincirleri, geri dönüşle 0000 okutma testi.
- Barkod kodu (077): ayrıca 88 / 89 / 90 canlıda yeniden.
- Paket R kodu: tam sunucu regresyonu, LF/CRLF kurulum / geri alma, yükseltmeler, eski istemci ekranları (canlıya denk kip dahil), aday ekran
  zincirleri; yeni özetler bu belgeye.
- Geri dönüşte yalnız numara: `yap.sh`, `kosu.sh`, 0000 okutma testi.
