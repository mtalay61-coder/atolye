# Canlı sonuç — 100 ve 102 (1 Aralık 2026, kullanıcının SQL Editor çıktısı; hiçbir veri değiştirilmedi)

## 100 · yalnız mamul yazan teslim adayları

`geçerli aday 0 · iptal aday 6 · taranan ÜRT üretim fişi 10`

- **Geçerli aday yok.** Canlıda stoğu etkileyen (iptal edilmemiş) hiçbir ÜRT teslimi hammaddesiz yalnız mamul yazmamış. (Bu, reçetelerin
  eksiksiz olduğunu göstermez; yalnız bugüne kadarki geçerli teslimlerde bu durum yok.)
- 6 iptal adayın hepsi silinen üretim `uretim-mx382nnn-5khi` (Deneme Ürün): ÜRT-261130001 / 002 (30 Kasım, işaretsiz = 1.744.48) ve
  ÜRT-261201001…004 (1 Aralık 12:30–12:41, işaretli = 1.744.90). Her biri mamul +2, iptal — stokta etkisi yok.
- **Proses sütunu "Üretim"** (fişin `ek.proses`'i). Reçete satırları "Kesim" adımında → "0 proses satırı".

## Kök neden (koddan, yeni) — varsayılan "Üretim" adımı

`src/080-proses-ver.jsx` `uretimProsesAdimlari` (55–67): üretimin adımları reçeteden, **mamul rengi ADI üretimin rengine birebir eşit**
(`r.mamulRenk === renk`) satırların proseslerinden kurulur (+ `receteEkProsesler`). Hiç yoksa üretime tek adım verilir: **"Üretim"**.
Silinen üretim 30 Kasım 12:06'da açıldığında reçetede Bordo Süet'e (adla) uyan satır yoktu → tek adım "Üretim" → teslimde reçete
"Üretim" adımı için satır aramaz (satırlar "Kesim"de) → yalnız mamul. Reçete satırları 1 Aralık 12:41'de yeniden oluşturuldu; 12:42'de
yeniden açılan 10001 "Kesim" adımını aldı ve tüketim doğru düştü.
(Kanıt: fişlerin `ek.proses` = "Üretim" — veri; "açılışta Bordo Süet satırı yoktu" — adım kuralından çıkarım, eski reçete saklı değil.)

**Sonuç: Paket R sürüm 12 bu olayı DURDURMAZDI.** "Üretim" adımının reçete satırı yoktur → R12 için "reçetesiz adım", meşru yol.
R12 yalnız adımın satırı var ama renk uymuyor durumunu yakalar (ör. üretim açıldıktan SONRA reçete satırının mamul rengi değişirse).
Ayrıca adım kuralı ADLA eşleştiriyor; tüketim kuralı (055 / R11) kimlikle — renk adı değişen satırda ikisi ayrışabilir. → `105` AÇIK-4.

## 102 · R12 etkisi

`açık adım 0 · DURUR 0 (üretim 0, ürün 0) · reçetesiz adım 0 · … · reçete açığı 0`

- Canlıda tamamlanmamış adımı olan **hiç üretim yok**; R12 bugün kurulsa **hiçbir üretimi durdurmaz**. Reçete açığı listesi BOŞ.
- 0 sonucu "reçeteler tamam" demek DEĞİLDİR: yalnız şu an açık üretim olmadığı için ölçülecek adım yok. Yeni açılacak üretimlerde
  açık çıkabilir; R12 kurulursa ilk teslimde KR094 ile görünür.

## 107 · güncel etki (canlı, 1 Aralık)

`açık üretim 0 · KR095 0 · KR094 0 · açılış engeli (ürün–renk) 0 · mamul rengi boş 0 · "Üretim" adımlı açık üretim 0`

- Bugün R13 kurulsa hiçbir açık üretim durmaz (açık üretim yok). 1.744.94 bugün yayınlansa ölçülen hiçbir ürün–renk için açılış engellenmez.
- **Payda bilinmiyor:** 107 kaç reçeteli ürünü / ürün–renk çiftini değerlendirdiğini yazmaz; bölüm 3 renkli varyantı olmayan reçeteli
  ürünlere bakamaz. "0" bu yüzden henüz "reçeteler tamam" sayılmaz → **109** (payda, salt okur).

## 109 · 107'nin paydası (canlı, 1 Aralık)

`reçeteli ürün 3 · reçete satırı (sayılan) 222 · değerlendirilen ürün–renk çifti 8 (uyan 8, açılış engeli 0) · renkli varyantı OLMAYAN reçeteli ürün 0 · üretim kaydı 1`

| Ürün | Renk | Uyan satır |
|---|---|---|
| 27001 | 1022 - Kahve Süet/Kahve Napa | 24 |
| 27001 | 1027 - Siyah Süet/Siyah Napa | 35 |
| 27001 | 1032 - Haki Süet/Haki Napa | 24 |
| 27001 | 1053 - Bej Süet/BEJ NAPA | 23 |
| 27181 | 1001 - Siyah Süet/Siyah Flother/Vizon Yılan | 57 |
| 27181 | 1052 - Kahve Süet/Kahve Flother/Vizon Yılan | 57 |
| Deneme Ürün | 1009 - Bordo Süet | 1 |
| Deneme Ürün | 1068 - Siyah | 1 |

- 107'nin sıfırları **"bakıldı, sorun yok"**: üç reçeteli ürünün etkin varyant renklerinin sekizinin de reçetede kimlikle uyan satırı var;
  bakılamayan reçeteli ürün yok. Tek üretim kaydı (10001) tamamlanmış.
- Sınır: yalnız BUGÜN etkin varyantı olan renkler ölçüldü. Sonradan eklenen renk ya da değişen reçete yeni açık yaratabilir — 1.744.94'ün
  açılış kapısı ve R13 bunu o anda yakalar (amaç bu); taramalar o anın fotoğrafı.
