# 138 — AÇIK-9: modelhane numunesinde reçete tüketimi — inceleme raporu (3 Aralık)

**Yalnız inceleme.** Uygulama kodu, SQL paketleri, canlı veri, `main`, `surum.json` ve yayın değişmedi. Bu dalda yalnız şunlar var:
- bu rapor,
- yerel ölçüm betiği `test/inceleme/ekran-numune-emri.js` ve çıktısı,
- canlı için salt okur sorgu `138-numune-emri-etki-salt-okur.sql`.

Ölçüm canlıdaki birleşimle yapıldı: istemci **1.744.112**, **Paket R 17** (şablon `b12_vosyr17`), yerel PostgreSQL.

## 1. Özet
- **Önceki not eksik ve yanıltıcıydı.** DEVAM-NOTU (R16 bölümü, satır 552) ve 130 / 137 AÇIK-9'u "numune emrinde reçeteye bağlı tüketim KR084 ile duruyor" diye anlatıyor. O ölçüm sunucuya **elle kurulmuş** bir istekle yapılmıştı.
- **Ekrandan gerçek akış:** "Atölyede numune emri aç" → İşi Ver → Teslim Al. İstek sunucuya **hiç tüketim satırı taşımıyor**. Sonuç:
  - Teslim **başarılı** görünüyor ve iş tamamlanıyor.
  - **Hammadde düşmüyor**, fiş yazılmıyor.
  - Ekranda yanlış ileti çıkıyor: "tüm prosesler tamamlandı — **mamul stoğa eklendi**". Numunenin mamul kartı yok, stoğa bir şey girmiyor.
  - Sessiz eksik tüketim: hata da uyarı da yok.
- **Hızlı yol doğru çalışıyor.** Numune turundaki "Numune üret — hammadde düş" (NUM fişi) hammaddeyi düşüyor.
- **Satır tüketime girse bile kayıt olmuyor.** Kurgu M-903'te satıra mamul bedeni elle eklendi. İstemci tüketimi göndermeden durduruyor: emirde renk / beden kimliği yok. Bu engel aşılsa bile sunucu KR084 ve KR083 ile reddeder (§4).

## 2. İki numune yolu
| Yol | Nerede | Ne yapar | Sunucu kaydı |
|---|---|---|---|
| **H — hızlı üret** | Model kartı › Numune › tur › "Numune üret — hammadde düş" (100-app `numuneUret`) | Reçete × miktar kadar düşer, mamule girmez | `Numune` türü fiş (NUM-…). Satırlar **reçete bağı taşımaz**; Paket R'ye girmez, adla çözülür |
| **A — atölye emri** | Model kartı › Numune › "Atölyede numune emri aç" (100-app `numuneUretimiAc`) | Üretim modülünde emir açar: adım takibi, iş verme, teslim | `uretim`: `urun_id` **boş**, `renk` "Numune", `ek.numuneMi`, `ek.modelId`, `ek.recete` (modelin reçetesi kopya). Renk / beden kimliği (`ek.renkId`, `ek.olcuIdleri`) **yok** |

Üretim modülü A yolunda **sanal ürün** görür (`015 uretimUrunu`): `id` = model kimliği, `recete` = emirdeki kopya.

## 3. Ölçüm (`test/inceleme/ekran-numune-emri.js`, istemci 1.744.112 + R17)
**Kurgu:**
- Hammadde: NUMUNE DERİ (Siyah), stok 100.
- Model reçete satırı, modelhane ekranının yazdığı biçimde: kimlik `mr-…`, renk "Siyah", boy boş, çift başına 2, **mamul bedeni yok**.
- Beden serisi 40.

| | Durum | İş verme | Teslim iletisi | Sunucu |
|---|---|---|---|---|
| **H** | M-901, hızlı üret 1 çift | — | "Numune üretildi — NUM-261203001 · hammadde 20 ₺" | NUM fişi, DERİ **−2** (bağsız), 100 → 98 ✔ |
| **A1** | M-901, reçete adımı "Kesim" | verilen hammadde `{}` (ihtiyaç hesaplanmadı) | "10001 tüm prosesler tamamlandı — mamul stoğa eklendi" | fiş **0**, hareket yok, iş 1/1 tamam, DERİ 98 → 98 ✘ |
| **A2** | M-902, reçete adımı **seçilmemiş** (ekranın varsayılanı) → emir tek adım "Üretim" | `{}` | aynı ileti | fiş **0**, hareket yok, iş tamam, DERİ değişmedi ✘ |
| **A3 (kurgu)** | M-903, satıra elle `mamulBeden: "Tüm Bedenler"` (ekran bunu yazamaz) | DERİ 2 yazıldı | "Teslim kaydedilemedi — … üretim emri renk / beden kimliği taşımıyor … tüketim gönderilmedi" | fiş 0, iş **açık** kaldı |

Çıktı: `test/inceleme/sonuc-ekran-numune-emri-1.744.112-r17.txt`. Sayfa hatası yok.

## 4. Nedenler (kod)
**A1 — mamul bedeni yok.** Teslim tüketimi (`079 tuketimSatiriMi` / `satirTeslimAdedi`) bir satırın adedini iki yoldan bulur:
- `mamulBeden` "Tüm Bedenler" ise teslimin toplamı,
- değilse mamul bedeni eşleşen bedenin adedi (`055 receteSatiriBedenAdi`).

Modelhane reçete ekranı (390, satır 526 ve 543) satıra `mamulBeden` **hiç yazmaz**. Bu yüzden adet **0** çıkar ve satır düşmez. İş Ver ekranı aynı hesapla ihtiyacı 0 bulur ve `verilenHammaddeler` boş kalır. Ekranda "reçetede bu bedenler tanımlı değil" uyarısı da çıkmadı. Ölçüm budur; uyarının neden çıkmadığını ayrıca incelemedim.

**A2 — adım eşleşmiyor.** Satırın `proses`'i boş. Emir reçetede adım olmadığı için tek "Üretim" adımıyla açılır (`numuneUretimiAc`). `r.proses !== prosesAdi` koşulu yüzünden satır hiçbir adımda tüketilmez.

**A3 — satır tüketime girse.** Tüketim satırı reçete bağı taşır: `receteUrunId` = **model kimliği** (`055 receteTuketimBagi`), `receteSatirId` = `mr-…`. Sırayla şu engellere takılır:
1. **İstemci** (`030 receteBagiEmriBekle` → `uretimEmriKimliksizMi`, 1.744.59): emrin rengi "Numune" kimliksiz, bedenin ölçü kimliği yok → "renk / beden kimliği taşımıyor", gönderilmez. Sunucudaki karşılığı **KR088**.
2. **Sunucu** (R17 `rct_varyant_coz`): reçeteyi `urunler` tablosunda `receteUrunId` ile arar. Model ürün değil → **KR084** "reçete satırı … bulunamadı". Eski ölçümün gördüğü hata budur.
3. **Sunucu:** reçete emrin ürününün reçetesi olmalı, ama emrin `urun_id`'si boş → **KR083**.

Paket R'nin ürün düzeyi denetimleri (KR095 / KR098 kapsamı) `urun_id` boş emri bilerek atlıyor: 78-r-uret.py satır 583, "ürün kartı olmayan üretim (numune) bugünkü yoldan geçer". Yani sunucu bu sessiz eksikliği yakalamıyor.

**Ara proses (080 `proses-ver`)** aynı `uretimUrunu` + `receteTuketimBagi` yolunu kullanıyor. Kodda aynı durumda olduğu görülüyor ama **ölçülmedi**.

**Ne zamandan beri?** Depo geçmişi 16 Kasım'da (#359) toplu birleşmeyle başlıyor. Teslimdeki mamul bedeni süzgeci o tarihte vardı. Daha önceki sürümlerde numune emrinin tüketip tüketmediğini depodan gösteremiyorum; canlı veride 138 gösterecek.

## 5. Canlı etki — `138-numune-emri-etki-salt-okur.sql` (salt okur, SHA-256 `059a86c0254b70dd7d1d27d39ab25728beeeef617c5e8083009795edf17545a7`)
Çıktısı:
- **ÖZET:** numune emri sayısı, tamamlanan iş sayısı, hammadde çıkışı olan emir sayısı, **RİSK** (iş tamamlanmış, reçete var, hiç çıkış yok) sayısı, hızlı numune fişi (NUM) sayısı.
- **EMİR:** her numune emri için:
  - model, aşama, adımlar,
  - reçete satırı (mamul bedenli / adımı emirde olmayan),
  - iş (tamam / toplam),
  - geçerli hammadde çıkışı (reçeteye bağlı olanlar ayrıca).
- **RİSK:** iş tamamlanmış ama hammadde çıkışı olmayan emirler. Bunlar stokta düşülmemiş numune tüketimi adaylarıdır; tutar sorguda görünür.

Yerel sınama: `$` yok, LF = CRLF aynı sonuç. Ölçüm veritabanında: numune emri 3, tamamlanan iş 2, çıkışlı emir 0, RİSK 2, NUM fişi 1.

Sorgu bir şey yazmaz. Canlıda çalıştırılması kullanıcının kararı; sonuç gelmeden etki hakkında tahmin yürütmüyorum.

## 6. Karar seçenekleri (uygulanmadı; seçim kullanıcının)
| | Seçenek | Ne değişir | Risk / not |
|---|---|---|---|
| **K1** | Atölye numune emrinde reçeteli teslimi **açıklayıcı iletiyle durdur** (ya da reçeteli modelde emir açmayı durdur); numune hammaddesi yalnız hızlı yoldan (NUM) düşer | Sessiz eksik tüketim biter, yanlış "mamul stoğa eklendi" iletisi kalkar | En dar istemci değişikliği; sunucu değişmez. Atölye emri işçilik / adım takibi için kalır |
| **K2** | İstemci model satırlarını numune emrinde "Tüm Bedenler" + tek adım sayar ve **bağsız (adla)** gönderir | Tüketim oluşur, sunucuda Paket Y'nin ad yolundan geçer | Kimlik esaslı denetimin (Paket R) dışında kalır. Proje kimliğe geçti; adla yol geri adım |
| **K3** | Sunucuda numune desteği: `urun_id` boş + `ek.numuneMi` emirde reçeteyi `uretim.ek.recete`'den oku. Emre renk / ölçü kimliği yaz. İstemci bağı buna göre gönderir | Tam denetimli tüketim | Paket R'de yeni dal (yeni sürüm, geri dönüş, sınama). "Numune" renginin kimliği için ayrı karar gerekir |

Her seçenekte "mamul stoğa eklendi" iletisi numune emrinde düzeltilmeli. Yanlış ileti, R17 + 1.744.112'de de ölçüldü.

Benim önerim: önce **K1** (dar, sessiz kaybı hemen durdurur). K3, numune emrinin tüketim takibi isteniyorsa ayrı iş olarak açılabilir. RİSK listesindeki geçmiş emirler için canlı düzeltme (eksik tüketimi sonradan düşmek) ayrı karar; tahminle yapılmamalı.

## 7. Belge düzeltmesi önerisi
DEVAM-NOTU satır 552 ve 130 / 137'deki "AÇIK-9 (numune KR084)" ifadesi şöyle düzeltilmeli: "ekrandan numune emri teslimi tüketim göndermiyor (sessiz eksik tüketim); KR084 yalnız elle kurulmuş bağlı istekte". Bu rapor onayla birleşince DEVAM-NOTU'ya işlenebilir; bu dalda DEVAM-NOTU'ya dokunulmadı.

## 8. Kapsam dışı
- R18 (bedenlere dağıtım): başlamadı.
- Canlı veri, `main`, `surum.json`, yayın, sunucu kurulumu: dokunulmadı.
