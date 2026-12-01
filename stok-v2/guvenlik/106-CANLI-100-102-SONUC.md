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
  ürünlere bakamaz. "0" bu yüzden henüz "reçeteler tamam" sayılmaz → **109** (payda, salt okur) sonucu bekleniyor.
