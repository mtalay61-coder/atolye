# H1 + H2 + H3 düzeltmesi — aday 1.744.485 / geri dönüş 1.744.486 (10 Aralık)

Kaynak: stok–üretim zinciri denetimi (dal `claude/denetim-467-stok-zinciri`, `test/inceleme/denetim-467-zincir/OKU.md`).
Bu dal (`claude/h1-h2-stok-duzeltme`) main `2a2661c`'ten (467 yayında). **YEREL**: canlı veri düzeltilmedi, SQL kurulmadı, main'e
birleştirilmedi, `surum.json` değişmedi, sürüm kapısı değişmedi.

Commit'ler: (1) H1 · (2) H2 (istemci + sunucu paketi 204) · (3) sürüm 483 / geri dönüş 484, sınama çıktıları, belgeler ·
(4) H3: artan yalnız öneri + önceki teslimlerin rezervasyonsuzuna mahsup (istemci + sunucu paketi **205**) · (5) sürüm **485** /
geri dönüş **486**, sınama çıktıları, belgeler.

**483 / 484 BIRAKILDI.** Commit'li HTML'leri (`atolye-erp-v1.744.483.html`, `…484.html`) üzerine yazılmadı, olduğu gibi duruyor;
yayınlanmadılar ve yayınlanmayacaklar (483'te artan kutusu hâlâ öneriyle dolu gelir — H3). Aday artık **1.744.485**, geri dönüşü
**1.744.486** (= 467 kodu, yalnız sürüm metinleri farklı; HTML farkı 3 satır: başlık, `SURUM`/not/geçmiş kaydı, hata ekranı sürümü).
**204 tek başına KURULMAZ**: 205 onun yerini alır (205 = 204 + önceki teslim mahsubu; 205 kurulum dosyası 204'ün üzerine de kurulur).

## Ortam

- Yerel PostgreSQL 16; şablon `den467` = canlıya hizalı kopya (467 + renk + 196 + 199 + 186 B2 + zincir fikstürü; denetim raporundaki ortam).
- `den483` = `den467` + **204** kurulu + `min_istemci_surum = 1.744.483`.
- `den483e` = `den483` ama `min_istemci_surum` bilerek 1.744.293'e indirilmiş (hata enjeksiyonu: eski istemcinin 204'e çarpması).
- `den485` = `den467` + **205** kurulu + `min_istemci_surum = 1.744.485` (gövde md5 `8f98a96f…`).
- `den485e` = `den485` ama `min_istemci_surum` 1.744.483'e indirilmiş (hata enjeksiyonu: 483 istemcisinin 205'e çarpması).
- "Önce" = yayındaki 1.744.467 istemcisi (`den467`) ve bırakılan 1.744.483 (`den483`). "Sonra" = bu dalın 1.744.485 istemcisi (`den485`).
- Senaryo betiği `zincir-ek.js` + `ek-senaryolar.js` (denetim dalındakinin kopyası + H1/H2 senaryoları). Ham çıktılar `ham/` altında,
  `maskele.js` ile maskelendi.

## H1 — İşi Ver beden adedi metin olarak toplanıyordu (DÜZELDİ)

**Hata:** İşi Ver ekranında beden kutusu elle değiştirilince değer metin ("4"), dokunulmayan kutu sayı. 310 `atamaHammaddeleri`
toplamı `t + (x || 0)` ile alıyordu: `0 + "4" + "2" = "042"` → reçete 0,5 m × 42 = **21 m** "beklenen" ve (elle verilen boşsa)
**21 m verilen** işe yazılıyordu; ilk teslimde 21 m düşüp deri eksiye iniyordu (denetimde V2/V3).

**Düzeltme (commit 1):** 050'de `bedenMiktariSayi` / `bedenMiktarlariSayi` / `bedenMiktarlariToplami` — değerler hesaba GİRMEDEN
sayıya çevrilir. Kural, işin kaydını yazan 080 `uretimProsesVer` ile aynı: `parseFloat`; boş / sıfır / eksi / NaN → 0 ve o beden
verilmez; ondalık kabul. 310 (beklenen, verilen, dağıtım, etiket adedi) ve 080 bu yardımcıları kullanır. **Elle verilen kutusu
DOKUNULMADI**: reçeteden fazla malzeme vermek (meşru fazla verme) açık kalır (V4/V7).

**Birim testi** `test/birim-beden-miktari-sayi.js` (27 kontrol): eski formülün yeniden üretimi ("042" → 21), boş, null, sıfır, eksi,
ondalık, NaN, boşluk, karışık metin/sayı nesnesi, toplamlar (V2 6 çift → 3 m, V3 8 çift → 4 m), dağıtım kuralı
(dokunulmayan kutu = kalan; boşaltılan kutu = 0).

**Ekran (önce 467 → sonra 483):**

| Senaryo | Önce (467) | Sonra (483) |
|---|---|---|
| V2 40:4 41:2, elle boş | işe 21 m yazıldı, ilk teslimde deri −1 ✗ | 3 m, deri 17 ✓ |
| V3 40:4 (41 dokunulmadı), elle boş | 22 m, deri −2 ✗ | 4 m, deri 16 ✓ |
| V4 40:4 41:2, **elle 5 m** (meşru fazla) | beklenen 21 ✗, verilen 5 ✓ | beklenen 3, verilen 5 ✓ (teslimde H3 → aşağıda) |
| V5 40:4, 41 boşaltıldı | ✓ (şans: "04") | ✓ beklenen 2, atama {40:4} |
| V6 hiçbir kutuya dokunulmadı | ✓ | ✓ 5 m |
| V7 = V4, artan kutusu boşaltıldı | beklenen 21 ✗ | ✓ beklenen 3, verilen 5, deri 15, rezervasyon 5/5 |

### Fazla tüketim sunucudan neden geçti — ve eksi stok kuralının kapsamı

- **Sunucu atamanın içeriğini denetlemez.** `uretim_atamalari` tetikleyicileri (`arsiv_silinen`, `b3a_yazma_koru`, `degisiklik_izle`,
  `stk_istemci_koru`, `uis_iptal_atama_koru`) satırın kimin yazdığını, silinmesini ve iptalini korur; `ek.verilenHammaddeler`'deki
  miktarı reçeteyle karşılaştıran hiçbir denetim yok.
- **Teslimde elle verilen esas alınır.** Paket R18 `rct_teslim_fis_denetle` (163) atamadaki elle verilen miktarı doğru kabul eder ve
  tamamının tek satırda, eşitlikle tüketilmesini ister (KR093). 21 m atamaya yazıldıysa 21 m'lik tüketim satırı tam da "doğru" satırdır.
  Bu bilinçli: elle verilen, reçeteden farklı olabilsin diye var (fire, büyük deri, ustanın aldığı fazla).
- **Rezervasyon sınırı (178)** yalnız rezervasyonun tüketilenini sınırlar; aşan kısım rezervasyonsuz sayılır, engellenmez.
- **Eksi stok sunucuda engellenmiyor.** Sunucu işlevlerinin kaynağında "yetersiz" yalnız `v_ikiz_varyant_koru`'da geçiyor (başka konu).
  "OLMAYAN ÜRÜN SATILAMAZ" yalnız istemcide ve yalnız **sevk** için (`src/081-siparis-teslim.jsx:233`).
- **Proje kuralı (DEVAM-NOTU "EKSİ STOK KIRPILMAZ"):** eksi stok, girişlerin eksik bilgisidir; kırpılmaz, gizlenmez. Üretim
  tüketimi eksiye düşebilir; bu kural **kaydın doğruluğunu** varsayar. H1'de kayıt yanlıştı (21 m), kural onu düzeltmez —
  bu yüzden düzeltme kaydın kaynağında (istemci hesabı) yapıldı, sunucuya miktar sınırı EKLENMEDİ: sınır meşru fazla vermeyi
  kapatırdı (kullanıcı: "Meşru fazla malzeme verme yolunu kapatma").

## H2 — Artan iadesi rezervasyona yazılıyordu (DÜZELDİ)

**Hata (EV1/EV2):** 6 çift, stok rezervasyonu 3 m, ustaya elle 4 m. Teslimde 4 m düşer: 3 m rezervasyondan, 1 m rezervasyonsuz.
Artan 1 m fiziksel olarak geri gelince 079 bu iadeyi doğrudan rezervasyona yazıyordu (`tuketilen` 3 → 2). Gerçekte geri gelen metre
rezervasyonu AŞAN metredir; emir bitince rezervasyonda 1 m hayalet "ayrılmış" kalıyor, serbest stok 1 m eksik görünüyordu.

**Kural (commit 2 — istemci ve sunucu AYNI formül):**
1. Tüketim: önce stok rezervasyonu (FIFO), sonra alış rezervasyonu; aşan kısım anahtar (ürün + renk + beden) başına rezervasyonsuz havuza.
2. İade: önce AYNI teslimin o anahtardaki rezervasyonsuz kısmından mahsup (rezervasyona dokunmaz); kalanı stok rezervasyonuna, o da
   yetmezse alış rezervasyonuna döner (eski sıra).
3. "Rezervasyon dışı tüketim" uyarısı mahsuptan sonraki miktarla.

- İstemci: 020 `teslimRezervasyonHesapla` (079 kullanır). Geri alma: 020 `geriAlRezervasyonHesapla` (100-app) — anahtar başına NET
  (Σ çıkış − Σ "-İade"; "-EkMalzeme" hariç). Eski satır satır yol sıraya bağlıydı (çıkış önce gelirse iade, serbest bırakılan
  rezervasyonu yeniden tutuyordu).
- Sunucu: `stok-v2/guvenlik/204-rez-iade-mahsup-uygula.sql` — yalnız `rez_tuketim_uygula` gövdesi. `'kes'` yönünde, çağrının
  fişlerinde o anahtar için "-İade" varsa beklenen net hesaplanır:
  `K = Σ max(0, miktar − tüketilen)`, `T0 = Σ tüketilen`, `düş = min(K, çıkış)`, `rezsiz = çıkış − düş`,
  `iadeRez = min(T0 + düş, max(0, iade − rezsiz))`, `beklenen = düş − iadeRez`; istemcinin farkı bundan farklıysa **KR160**,
  fiş dahil hiçbir şey yazılmaz. Birim testi aynı formülün JS kopyasını 2000 rastgele durumda istemciyle karşılaştırır (0 fark).
- Geri al: `204-rez-iade-mahsup-geri-al.sql` (gövde 204'ünkiyse eski gövdeye döner).
- Koruma: değiştirilecek gövdenin parmak izi `md5(prosrc)` = `4b1d8062…` (den467'deki 178) ya da 204'ünki (`4bd842f2…`) değilse
  dosya hiçbir şey yapmadan durur. `min_istemci_surum` < 1.744.483 ise durur (eski istemci aşağıdaki gibi KR160 alır).

**Birim testi** `test/birim-teslim-rezervasyon.js` (23 kontrol): EV1 eski/yeni, iadesiz aşım, aşımsız iade, kısmi, ayrı teslimde iade,
FIFO çok satır, alış rezervasyonu, varyant eşleşmesi ('' = 'Standart', başka renk mahsup etmez), sunucu formülü = istemci (2000
rastgele), geri alma (iki sıra, EkMalzeme, yalnız iade, mamul girişi), teslim → geri alma gidiş-dönüş (500 rastgele).

**Sunucu sınaması** (`sql/sunucu-kr160-sinama.sql`, H2A teslim fişi üzerinde, her durum ROLLBACK; çıktı `ham/sunucu-kr160.txt`):

| Durum | Sonuç |
|---|---|
| D1 eski hesap (+2) | **KR160** "beklenen net 3, gönderilen 2" — hiçbir şey yazılmadı |
| D2 yeni hesap (+3) | kabul, tüketilen 3 |
| D3 +4 (rezervasyonu aşan) | **KR160** |
| D4 bayat istemci (sunucu bu arada değişmiş) | KR160 denetimi atlanır; bugünkü sınır kuralı (178) uygulanır |
| D5 siparişin bu ürün için alış rezervasyonu var | KR160 denetimi atlanır; sınır kuralı |
| D6 sonrası | veri değişmedi |
| Kurulum | `min_istemci_surum` 1.744.293 iken durdu; 483'te kuruldu; tekrar kurulum aynı; geri al eski gövdeye döndü; ikinci geri al durdu |

**Ekran (önce 467 / den467 → sonra 483 / den483).** Başlangıç: deri 20 m, rezervasyon 3 m, ustaya elle 4 m. Artan kutusu
AÇIKÇA yazıldı ("1" = 1 m fiziksel geri geldi, "" = gelmedi).

| Senaryo | Önce: rez tük / ayrılmış / serbest | Sonra | Elle beklenen |
|---|---|---|---|
| H2A tam teslim 6, artan 1 | 2 / **1** / 16 ✗ | 3 / 0 / 17 ✓ | 3 / 0 / 17 |
| H2B kısmi 2 (artan 1) → kalan 4 | 2 / 1 / 16 ✗ (iki adımda) | 3 / 0 / 17 ✓ | 3 / 0 / 17 |
| H2C kısmi 2, artan boşaltıldı | 3 / 0 / 16 ✓ | 3 / 0 / 16 ✓ | (rezervasyonsuz 1 m gerçekten tüketildi) |
| H2D teslim → geri al → yeniden teslim | 2/1/16 → 0/3/17 → 2/1/16 ✗ | 3/0/17 → 0/3/17 → 3/0/17 ✓ | aynı |
| H2E fiş yanıtı kayboldu → yeniden deneme | 2 / 1 / 16 ✗, çift yok | 3 / 0 / 17 ✓, çift yok, iz +3 | aynı |
| EV2 öneri değiştirilmeden (artan 1 uygulanır) | 2 / 1 / 16 ✗ | 3 / 0 / 17 ✓ | (H3'e bakın) |
| GB1 / GB2 tam geri alma (aşımsız) | ✓ | ✓ | regresyon |
| Eski istemci 467 + 204 (`den483e`) | — | **KR160**, teslim kaydedilmedi | `ham/eski-istemci-204.txt` |

Stok (fiziksel deri) her iki istemcide aynı: çıkış 4 + iade 1 → 17. Değişen yalnız rezervasyonun tüketileni / ayrılmış / serbest.

## H3 — "Artan" kendiliğinden iade sayılıyordu (DÜZELDİ, 485 + 205)

**Hata:** teslim formu atamada `verilen > beklenen` ise artan kutusunu **önceden dolduruyordu** (verilen − beklenen). Kullanıcı kutuya
dokunmadan "Teslim Al" derse bu miktar "-İade" girişi olarak **stoğa ekleniyordu** — fiziksel bir iade olmadan. İlk kısmi teslimde
de (usta işin kalanı için malzemeyi elinde tutarken) aynı şey oluyordu.

**Kullanıcı kararı (10 Aralık):** "Artan miktar yalnız öneri olarak gösterilsin. Gerçekten iade alınan miktar kullanıcı tarafından
açıkça girilmeden veya onaylanmadan stok artışı oluşmasın. İlk kısmi teslimde ustada kalan malzeme kendiliğinden iade sayılmasın."
Kutu boş bırakılırsa ne ustada kalan ne iade sayılır; tüketim/fire olarak kalır.

**Düzeltme (commit 4):**
1. **Form (305):** artan kutusu her zaman **boş** gelir. Öneri kutunun yanında düğme olarak görünür: `öneri 1 · uygula`
   (kısmi teslimde `öneri 1 (kısmi) · uygula`); düğmeye basılırsa öneri kutuya yazılır, yine "Teslim Al" ile girer. Kutuya elle
   yazmak da açık onaydır. Gösterge metni: "boş = gelmedi; öneri yalnız gösterilir, "uygula" ile girer".
2. **Sonraki teslim mahsubu (020 / 079 + sunucu 205):** ilk kısmi teslimde iade girilmezse fazla metre (rezervasyonu aşan tüketim)
   O teslimde rezervasyonsuz kalır. İade sonraki bir teslimde girildiğinde 483'ün H2 kuralı yalnız AYNI teslimin rezervasyonsuzuna
   bakıyordu → iade rezervasyona dönüyor, hayalet "ayrılmış" yeniden doğuyordu (483'te H3D: tük 2 / ayr 1). Kural genişletildi:
   - `net` = siparişin (aynı `rezervasyonSiparisId`) bütün emirlerinin, iptal edilmemiş üretim hareketlerinde o anahtar için
     Σ çıkış ("-EkMalzeme" hariç) − Σ "-İade" (bu teslimden ÖNCEKİ durum);
   - `T0` = o anahtarın rezervasyon tüketilenleri toplamı (istemci alış rezervasyonu tüketilenini de katar);
   - `önceki = max(0, net − T0)` = önceki teslimlerin rezervasyonsuz kalan kısmı;
   - iade önce `rezsiz = (bu teslimin rezsizi) + önceki`'ye mahsup edilir, kalanı rezervasyona döner:
     `iadeR = min(T0 + düş, max(0, iade − rezsiz))`, `beklenen = düş − iadeR`.
   - İstemci: 020 `oncekiRezervasyonsuzHesapla` (yeni) → `teslimRezervasyonHesapla(…, oncekiRezsiz)`; önceki girdiler havuza
     `onceki: true` ile girer, "rezervasyon dışı tüketim" uyarısına katılmaz (o tüketim önceki teslimde zaten uyarıldı).
   - Sunucu: `stok-v2/guvenlik/205-rez-iade-mahsup-uygula.sql` — 204 gövdesi + `v_net` sorgusu (`stk_hareket` ⋈ `stk_fis` ⋈
     `uretim`, `u.rezervasyon_siparis_id = sipariş`, iptal fiş/hareket hariç, çağrının kendi fişleri hariç) ve
     `v_onc = greatest(v_net − v_rtuk, 0)`. KR160 iletisinde "önceki teslimlerin rezervasyonsuzu" ve "(1.744.485+)".

**Birim testi** `test/birim-teslim-rezervasyon.js` yeni bölüm "önceki teslimler (H3)" (12 kontrol, H2'nin 23 kontrolüne ek): H3B
önceki = 1; sonraki teslimde iade tük 3'ü korur (483 hesabı 2); iade 2 → 2; önceki iade neti düşürür; teslim 3 iade 0,5 → 2,5;
EkMalzeme ve başka sipariş hariç; aynı siparişin başka emri sayılır; başka renk hariç; alış tüketileni T0'a girer; iadesiz → `[]`;
uyarı önceki'yi saymaz; **2000 rastgele durumda istemci = sunucu 205 formülü**; 483 istemcisinin gönderdiği −1, beklenen 0.

**Ekran (gerçek PG + Chromium).** Başlangıç: deri 20 m, stok rezervasyonu 3 m, 6 çift, ustaya elle 4 m (beklenen 3 m, öneri 1 m).
Değerler: rez tüketilen / ayrılmış / deri fiziksel / serbest. Elle beklenen = fiziksel iade ne girildiyse o kadar stoğa döner,
rezervasyon 3/0 kalır.

| Senaryo | Önce 467 (`den467`) | Önce 483 (`den483`) | **Sonra 485 (`den485`)** |
|---|---|---|---|
| H3A tam teslim, kutuya dokunulmadı (iade yok) | 2 / 1 / 17 / 16 ✗ (öneri uygulandı) | 3 / 0 / 17 / 17 ✗ (öneri uygulandı) | **3 / 0 / 16 / 16 ✓** |
| H3B kısmi iade 0,5 yazıldı | 2,5 / 0,5 / 16,5 / 16 ✗ | 3 / 0 / 16,5 / 16,5 ✓ | **3 / 0 / 16,5 / 16,5 ✓** |
| H3C tam iade: öneri "uygula" | 2 / 1 / 17 / 16 ✗ | 3 / 0 / 17 / 17 ✓ | **3 / 0 / 17 / 17 ✓** |
| H3D 1) kısmi 2, dokunulmadı | 2 / 1 / 17 / 16 ✗ (iade sayıldı) | 3 / 0 / 17 / 17 ✗ (iade sayıldı) | **3 / 0 / 16 / 16 ✓** (usta 1 m'yi tutuyor) |
| H3D 2) kalan 4 + iade 1 | 1 / 2 / 18 / 16 ✗ | 2 / 1 / 18 / 17 ✗ | **3 / 0 / 17 / 17 ✓** |
| H3E = H3D → 2. teslim geri al | 2 / 1 / 17 / 16 ✗ | 3 / 0 / 17 / 17 ✗ | **3 / 0 / 16 / 16 ✓** |
| H3E → yeniden teslim + iade 1 | 1 / 2 / 18 / 16 ✗ | 2 / 1 / 18 / 17 ✗ | **3 / 0 / 17 / 17 ✓** |
| H3F = H3D, 2. teslimin yanıtı kayboldu → yenileme | 1 / 2 / 18 / 16 ✗, çift yok | 2 / 1 / 18 / 17 ✗, çift yok | **3 / 0 / 17 / 17 ✓, çift yok** |
| H3G 1) kısmi 2, kutu AÇIKÇA boşaltıldı | 3 / 0 / 16 / 16 ✓ | 3 / 0 / 16 / 16 ✓ | **3 / 0 / 16 / 16 ✓** |
| H3G 2) kalan 4 + iade 1 (önceki teslim mahsubu) | 2 / 1 / 17 / 16 ✗ | 2 / 1 / 17 / 16 ✗ | **3 / 0 / 17 / 17 ✓** |

Adım kontrolleri: 467 H3A–F 237/300, 483 260/300, **485 300/300**; H3G 467 46/50, 483 46/50, **485 50/50**. 485 formunda kutu
ilk açılışta "" ve düğme "öneri 1 · uygula" (kısmide "(kısmi)"). 485 istemcisi 205'siz `den467`'de (H3A, H3D) **75/75** — sunucu
kurulmadan da istemci doğru farkı gönderir, 178 sınırı kabul eder. 485 + `den485` H2 regresyonu (H2A–E, V2–V7, EV2, GB1, GB2)
**760/760**; V4 (öneri uygulanınca deri 17) artık ✓ çünkü öneri kendiliğinden uygulanmıyor.

**Eski istemci + 205 (`den485e`, 483 istemcisi):**
- H3D: 483 kutuyu doldurduğu için iade 1. teslimde girilir (net 3 = T0, önceki 0); 2. teslimdeki iade gerçekten rezervasyondan
  döner, 483'ün farkı (−1) beklenenle aynı → kabul (tük 2 / ayr 1 — H3'ün ilk teslimdeki stok artışı 483'te sürer; 205 bunu
  engelleyemez, kutuyu dolduran istemcidir). `ham/eski-istemci-205.txt`.
- **H3G** (kutu 1. teslimde boşaltıldı, iade 2. teslimde): **KR160** "önceki teslimlerin rezervasyonsuzu 1 → beklenen net 0,
  gönderilen −1"; ikinci teslim **hiç yazılmadı** (tamam 2, ustada 4, deri 16). `ham/eski-istemci-205-h3g.txt`. Bu yüzden 205,
  bütün cihazlar 485+ olup `min_istemci_surum = 1.744.485` yapılmadan kurulmaz.

**Sunucu sınaması 205** (`sql/sunucu-205-sinama.sql`, H3D son durumu `den485` üzerinde, her durum ROLLBACK; `ham/sunucu-205.txt`):

| Durum | Sonuç |
|---|---|
| E1 483 hesabı: once 3 → 2 | **KR160** "önceki teslimlerin rezervasyonsuzu 1 → beklenen net 0, gönderilen −1" |
| E2 485 hesabı: once 3 → 3 | kabul, tüketilen 3 |
| E3 **bayat** istemci (sunucuda tük 2,5), once 3 → 2 | denetim **ATLANDI**, kabul → tüketilen **1,5** (yanlış mahsup GEÇTİ) |
| E4 bayat, once 3 → 1 (düşüş 2 > fişin iadesi 1) | **KR148** (178 sınırı) |
| E5 siparişin bu ürün için **alış** rezervasyonu var, once 3 → 2 | denetim **ATLANDI**, kabul → tüketilen 2 (yanlış mahsup GEÇTİ) |
| E6 alış var, once 3 → 1 | **KR148** (178 sınırı) |
| E7 önceki teslim fişi iptal (yerelde tetik atlanarak), once 3 → 3 | **KR160** "önceki 0 → beklenen −1": iptal fiş net'e girmiyor |
| Son | tüketilen 3, iz değişmedi |

**205 kurulum koruması** (`ham/sql-koruma.txt`): min 1.744.483 iken durdu; 485'te kuruldu (md5 `8f98a96f…`); tekrar kurulum aynı;
geri al 178 gövdesine döndü (`4b1d8062…`); ikinci geri al durdu; 204 kuruluyken 205 üzerine kuruldu; 205 kuruluyken 204'ün geri
alma dosyası durdu; 205 geri al → 178.

## 204 / 205 denetim kapsamı — hangi teslimler KORUNMUYOR

KR160 denetimi yalnız şu üç koşul birlikte varsa çalışır: çağrının fişlerinde o anahtar için "-İade" var, istemcinin `once` değeri
sunucudaki güncel tüketilene eşit, siparişin o ürün için alış rezervasyonu yok. Aşağıdaki durumlarda **denetim atlanır**; sunucu
istemcinin farkını doğrulamaz, **doğruluk istemciye bağlıdır**:

| Durum | Neden atlanıyor | Kalan koruma |
|---|---|---|
| İadesiz teslim | Kural yalnız iade mahsubunu değiştirdi; iadesiz teslimin farkı 178'den beri aynı | 178 sınırı |
| **Bayat istemci** (`once` ≠ sunucudaki güncel tüketilen) | Beklenen net GÜNCEL durumdan hesaplanır, istemcinin farkı ESKİ durumdan. Eşitlik denetimi, başka cihaz arada yazdığında doğru teslimleri de reddederdi (178 bayat farkı bilerek güncele ekler) | 178: fark güncele eklenir; artış ≤ bu çağrının çıkış kapasitesi, azalış ≤ bu çağrının iade kapasitesi (**KR148**); tüketilen 0..miktar arasına kırpılır |
| **Alış rezervasyonu** var | Alış rezervasyonu `siparis_kalemleri.rezervasyonlar` JSON'unda, ada göre eşleşiyor; sunucu alış FIFO'sunu ve tüketilenini güvenle hesaplayamaz | Aynı 178 sınırı + KR148 |

Atlanan durumlarda **yanlış mahsup geçer** (E3: 1,5; E5: 2 — doğrusu 3). 178 sınırı yalnız farkın BÜYÜKLÜĞÜNÜ bu fişin satırlarıyla
sınırlar, yönünü/doğruluğunu değil; hayalet ayrılmış bu yoldan yeniden oluşabilir. Yani 205 **bütün teslimleri korumaz**: yalnız
güncel, alışsız, iadeli teslimde istemci hatasını reddeder. Bayat ve alışlı durumlarda doğru sonucu 485 istemcisi üretir (birim
testi: alış tüketileni T0'a girer; bayat durumda istemci hesabı kendi gördüğü duruma göre doğrudur, 178 bunu güncele taşır).

## Sınırlar (iki tarafta aynı, belgelendi)

- Mahsup **sipariş düzeyinde**: aynı `rezervasyonSiparisId`'ye bağlı bütün emirlerin hareketleri tek havuz. Aynı siparişin iki emri
  aynı hammaddeyi kullanıyorsa birinin rezervasyonsuz fazlası öbürünün iadesine mahsup edilir (rezervasyon da sipariş düzeyinde
  tutulduğu için tutarlı; emir başına ayrım yok).
- Önceki teslimlerin rezervasyonsuzu `net − T0` ile bulunur: rezervasyonun tüketileni ELLE ya da eski bir hatayla (H2 kalıntısı)
  bozulmuşsa önceki de o kadar yanlış olur. Geçmiş rezervasyonlar DÜZELTİLMEZ (otomatik düzeltme yok); kalıntılar 202 salt okur
  taramasıyla bulunur.
- Hareket emre kendi üretim kimliğiyle bağlanır (istemci `h.uretimId`, sunucu `h.uretim_id`); üretim kimliği olmayan hareket net'e
  girmez. `uretimFisAdi` etiketi olmayan eski yol hareketinde iade TANINMAZ (çıkış ise sayılır) — iki tarafta aynı; böyle bir geçmişte
  önceki rezervasyonsuz fazla görünebilir.
- İade aynı teslimin çıkışından büyükse (form uyarıyla izin verir) teslimde iade tüketilenle sınırlanır. İstemcinin geri alma hesabı
  (`geriAlRezervasyonHesapla`) yalnız-iade teslimde rezervasyonu yeniden tutar; 178 kuruluyken stok rezervasyonunu sunucu izden TAM
  tersine çevirir ve istemci hesabı yazılmaz (H3E geri alma ✓). İstemci hesabı yalnız eski fiş yolunda ve alış rezervasyonunda yazılır.
- 204/205 KR160 denetiminin atlandığı durumlar yukarıdaki tabloda.
- **Ustada kalan malzeme izlenmiyor.** Kutu boş bırakılınca fazla metre tüketim/fire sayılır; ustanın elindeki malzeme listesi ve
  sonraki işte "elindeki X m'den düşülsün mü" önerisi bu dalda YOK — kullanıcı kararıyla AYRI dal/PR (H1/H2/H3 üzerine, sunucu
  değişikliği olmadan: verilen depodan çıkmış sayılır, usta elindekiler ayrı listede).

## Gözlem — canlıya hizalı kopyadaki 178 sürümü

`den467`'deki `rez_tuketim_uygula` gövdesi (md5 `4b1d8062…`) depodaki 178 dosyasının 4cfacd0 / af5bfc1 hâline eşit; depodaki son hâl
(348a156, "DOLU KAPASİTE" bloğu) DEĞİL. Canlının hangisi olduğu doğrulanmadı — **203 salt okur sorgusu** (denetim dalında) bunu söyler.
205'in (ve 204'ün) parmak izi koruması canlı gövde farklıysa kurulumu durdurur; o durumda 205 canlı gövdenin üzerine yeniden yazılmalı.

## Kurulum sırası (ONAY GEREKİR — hiçbiri yapılmadı)

1. 203 salt okur: canlı `rez_tuketim_uygula` md5 = `4b1d8062…` mi?
2. **485** yayın (`surum.json`) → bütün cihazlar 485+ (179 cihaz izi) → `min_istemci_surum = '1.744.485'` → **205 uygula**
   (`205-rez-iade-mahsup-uygula.sql`). **204 kurulmaz.**
3. Geri dönüş: **205 geri al** (`205-rez-iade-mahsup-geri-al.sql`, 178 gövdesine döner) → `surum.json` **486**.
   205 kuruluyken 486/467/483 kodu artan iadeli, rezervasyonu aşan teslimde KR160 alır. `min_istemci_surum` değişmez (486 ≥ 485).
4. 205 kurulmadan 485 yayında kalabilir: istemci doğru farkı gönderir, 178 sınırı kabul eder (`ham/sonra-h3-205suz.txt` 75/75).
   Bu durumda sunucu yanlış farkı reddetmez; doğruluk yalnız istemcidedir.
5. 483 / 484 yayınlanmaz (bırakıldı).

## Dosyalar

- `ek-senaryolar.js`, `zincir-ek.js`, `maskele.js` — betikler.
- `sql/sunucu-kr160-sinama.sql` — sunucu sınaması.
- `ham/once-h1-467.txt`, `ham/sonra-h1.txt` — H1 (commit 1).
- `ham/once-h2-467.txt`, `ham/sonra-h2.txt`, `ham/sonra-h2-ilk-beklenti-hatali.txt` (ilk koşu: `tuketim` beklentim brüttü, ölçüm
  nettir; yalnız o alan ✗ — beklenti düzeltildi, koşu tekrarlandı), `ham/eski-istemci-204.txt`, `ham/sunucu-kr160.txt`,
  `ham/yap-483.txt`, `ham/yap-484.txt`, `ham/kosu-483.txt` (tam `kosu.sh`, KOSU_IS=4: birim testleri temiz, bütün senaryolar
  AYNI, 0 ✗), `ham/sonra-h2-204suz.txt`. Hepsi `maskele.js`'ten geçti (yalnız yerel yollar gizlendi).
- `sql/sunucu-205-sinama.sql` — 205 sunucu sınaması (E1–E7).
- H3 / 485 (hepsi `maskele.js`'ten geçti): `ham/once-h3-467.txt`, `ham/once-h3-483.txt`, `ham/sonra-h3.txt` (H3A–F),
  `ham/once-h3g-467.txt`, `ham/once-h3g-483.txt`, `ham/sonra-h3g.txt` (H3G), `ham/eski-istemci-205.txt`,
  `ham/eski-istemci-205-h3g.txt`, `ham/sonra-h3-205suz.txt`, `ham/sonra-h2-485.txt` (H2 regresyonu 485 + 205),
  `ham/sunucu-205-kaynak.txt` (sınama veritabanını üreten H3D koşusu), `ham/sunucu-205.txt`, `ham/sql-koruma.txt` (205 kurulum
  koruması), `ham/yap-485.txt`, `ham/yap-486.txt`, `ham/kosu-485.txt` (tam `kosu.sh`, KOSU_IS=4: birim testleri temiz, 284
  AYNI, **1 FARKLI**: `verilen-hammadde` — bilerek değişen davranış, aşağıda), `ham/kosu-485-verilen-hammadde-tek.txt`.
- **Altın değişikliği `test/altin-verilen-hammadde.txt`:** teslim ekranındaki artan kutusunun ilk değeri `"2"` → `""`. Neden: H3
  kararı (artan yalnız öneri, kutu boş gelir). Kutunun başlığı ("Verilen 8 metre · reçete 6 metre → artan 2"), çıkış hareketleri ve
  öteki alanlar değişmedi. Tek başına iki kez koşuldu: eski altınla yalnız bu satır farklı, yeni altınla AYNI.
- `stok-v2/guvenlik/205-rez-iade-mahsup-uygula.sql`, `205-rez-iade-mahsup-geri-al.sql`. 204 dosyaları geçmiş için duruyor (kurulmaz).
