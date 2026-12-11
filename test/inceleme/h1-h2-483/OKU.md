# H1 + H2 + H3 düzeltmesi — aday 1.744.485 / geri dönüş 1.744.486 (10 Aralık)

Kaynak: stok–üretim zinciri denetimi (dal `claude/denetim-467-stok-zinciri`, `test/inceleme/denetim-467-zincir/OKU.md`).
Bu dal (`claude/h1-h2-stok-duzeltme`) main `2a2661c`'ten (467 yayında). **YEREL**: canlı veri düzeltilmedi, SQL kurulmadı, main'e
birleştirilmedi, `surum.json` değişmedi, sürüm kapısı değişmedi.

Commit'ler: (1) H1 · (2) H2 (istemci + sunucu paketi 204) · (3) sürüm 483 / geri dönüş 484, sınama çıktıları, belgeler ·
(4) H3: artan yalnız öneri + önceki teslimlerin rezervasyonsuzuna mahsup (istemci + sunucu paketi **205**) · (5) sürüm **485** /
geri dönüş **486**, sınama çıktıları, belgeler.

**483 / 484 BIRAKILDI ve DAĞITIMDAN ÇIKARILDI** (kullanıcı, 10 Aralık: "Terk edilen 483/484 HTML'lerini dağıtımdan çıkar").
`atolye-erp-v1.744.483.html` ve `…484.html` bu dalda `git rm` ile silindi (geçmişte, e4b145b'de duruyorlar); `surum.json`, başlatıcı ve
betikler bunlara bağlı değildi (arandı). Yayınlanmadılar ve yayınlanmayacaklar (483'te artan kutusu hâlâ öneriyle dolu gelir — H3). Aday artık **1.744.485**, geri dönüşü
**1.744.486** (= 467 kodu, yalnız sürüm metinleri farklı; HTML farkı 3 satır: başlık, `SURUM`/not/geçmiş kaydı, hata ekranı sürümü).
**204 KURULMAYACAK** (açıkça işaretlendi): `204-rez-iade-mahsup-uygula.sql` başında çerçeveli "KURULMAYACAK" başlığı ve ilk bloğunda
koşulsuz `raise` var — yanlışlıkla çalıştırılırsa hiçbir şey değiştirmeden durur (yerel den467 kopyasında denendi: hata iletisi
"204 KURULMAYACAK …", `rez_tuketim_uygula` md5 önce/sonra `4b1d8062…`, `ham/k204.txt`). Geri alma dosyasına da not eklendi.
205 onun yerini alır (205 = 204 + önceki teslim mahsubu).

**206 (10 Aralık, İC1 / İC2 / İCİ'nin sunucu çözümü):** her üretim fişinin (iadeli ve iadesiz teslim, iş vermenin ara proses fişi)
stok rezervasyonu etkisini SUNUCU güncel kayıtlardan, fişle aynı işlemde hesaplar — yük eksik ya da bayat olsa da. İptal yolu teslimle
aynı kilit sırasına geçirildi (eşzamanlı teslim ↔ iptal kilitlenmesi 205'te 20/20, 206'da 0/20). KR161 / KR162 **geçici güvenli
duruş** (kabul edilmiş kalıcı iş kuralı değil): işlem atomik olarak reddedilir, bu akış henüz desteklenmiyor. 205'in yerine önerilir.
Ayrıntı ve kanıt: aşağıda "206". Denetimin durumu orada, "Denetim durumu" başlığında.

## Ortam

- Yerel PostgreSQL 16; şablon `den467` = canlıya hizalı kopya (467 + renk + 196 + 199 + 186 B2 + zincir fikstürü; denetim raporundaki ortam).
- `den483` = `den467` + **204** kurulu + `min_istemci_surum = 1.744.483`.
- `den483e` = `den483` ama `min_istemci_surum` bilerek 1.744.293'e indirilmiş (hata enjeksiyonu: eski istemcinin 204'e çarpması).
- `den485` = `den467` + **205** kurulu + `min_istemci_surum = 1.744.485` (gövde md5 `8f98a96f…`).
- `den485e` = `den485` ama `min_istemci_surum` 1.744.483'e indirilmiş (hata enjeksiyonu: 483 istemcisinin 205'e çarpması).
- **11 Aralık — canlıya hizalı 178 tabanı (210 turu).** Canlı 207 çıktısı: `rez_tuketim_uygula` / `rez_tuketim_tamamla` canlıda
  178 dosyasının **348a156** sürümü (DOLU KAPASİTE + satır başına geç tamamlama), kurulum damgası DOLU; `den467`'deki 178 ise eski
  af5bfc1 gövdesiydi (4b1d8062 / ad15d599) ve damgası boştu. Yeni tabanlar:
  `den_canli` = `den467` + 348a156 uygula / tamamla + damga `2026-12-07 18:43:28.583063+00` (CR'siz abd4ff15 / b8dd4c4d);
  `den_canli485` = aynısı, `min_istemci_surum = 1.744.485`; `den_canli485_cr` = beş 178 gövdesi CRLF (canlının ham md5'leri
  d99c4996 / d08cb5aa / 0c7ea82e / b67faeae / 8dfa9fef birebir üretildi → canlı farkı YALNIZ satır sonu); `den210` = `den_canli485`
  + 210. Rezervasyon fikstürü (S2): `rzc_178` (rz256_s2, canlı gövdeler, min 485), `rzc_210` (+ 210), `rzc_geri` (+ 210 geri al),
  `rzc_210ilk` (düzeltme öncesi 210 taslağı — karşı olgu).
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
| **Rezervasyon yükü hiç yok** (istemci farkı 0 hesapladı → fiş `fis_kes` ile, `rez` olmadan) | Sunucu yalnız gönderilen farkı denetler; gönderilmeyen fark için 205 de 178 de çalışmaz | **Yok** — iki cihaz İC2'de ölçüldü (açık bulgu, aşağıda) |

**206 ile (aşağıda):** tablonun dört satırı da kapandı — sunucu iadeli VE iadesiz teslimin etkisini kendisi hesaplar, istemci farkını
yok sayar (İC1, İC2, İC2Y, İCİ ekranda ✓). Alışlı siparişte iadeli teslim ve belirsiz renk / ölçü eşleşmesi: KR161 / KR162 ile atomik ret
(geçici güvenli duruş; bu akış henüz desteklenmiyor).

Atlanan durumlarda **yanlış mahsup geçer** (E3: 1,5; E5: 2 — doğrusu 3). 178 sınırı yalnız farkın BÜYÜKLÜĞÜNÜ bu fişin satırlarıyla
sınırlar, yönünü/doğruluğunu değil; hayalet ayrılmış bu yoldan yeniden oluşabilir. Yani 205 **bütün teslimleri korumaz**: yalnız
güncel, alışsız, iadeli teslimde istemci hatasını reddeder. Bayat ve alışlı durumlarda doğru sonucu 485 istemcisi üretir (birim
testi: alış tüketileni T0'a girer). **Düzeltme (10 Aralık, iki cihaz ölçümü):** bayat durumda istemci hesabı kendi gördüğü ESKİ
duruma göredir ve GÜNCEL durumda yanlış olabilir. 178 bunu güncele taşır, ama yalnız sınırlar içinde. İC1'de sonuç kırpma sayesinde
doğru kaldı (bayat `0 → 1` kabul edildi, kırpıldı). İC2'de başka cihaz teslimi geri almıştı; eski istemci farkı 0 hesapladı, yük
göndermedi, sunucu kabul etti ve tüketilen 1 m eksik kaldı. Yani bayat cihaz durumunda **485 de doğru sonucu GARANTİ ETMEZ**. Bu açık
bulgu bu PR'da düzeltilmedi (kapsam: yeni özellik başlatılmadı), yalnız ölçüldü ve kaydedildi.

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

**11 Aralık — DOĞRULANDI (canlı 207):** canlı = 348a156 hâli (`rez_tuketim_uygula` CR'siz `abd4ff15…`, `rez_tuketim_tamamla` `b8dd4c4d…`); `den467` canlıyı bu iki işlevde TEMSİL ETMİYOR. `INCELEME-PAKETI.md` §3b.

`den467`'deki `rez_tuketim_uygula` gövdesi (md5 `4b1d8062…`) depodaki 178 dosyasının 4cfacd0 / af5bfc1 hâline eşit; depodaki son hâl
(348a156, "DOLU KAPASİTE" bloğu) DEĞİL. Canlının hangisi olduğu doğrulanmadı — **203 salt okur sorgusu** (denetim dalında) bunu söyler.
205'in (ve 204'ün) parmak izi koruması canlı gövde farklıysa kurulumu durdurur; o durumda 205 canlı gövdenin üzerine yeniden yazılmalı.

## İki cihaz + karışık rezervasyon — 485 ekran doğrulaması (10 Aralık)

Kullanıcı: "Son 485 istemcisiyle şu iki gerçek ekran akışını ayrıca doğrula: İki cihazdan biri rezervasyonu değiştirsin; eski
ekranlı diğeri teslim/iade yapsın. Aynı ihtiyacın alış ve stok rezervasyonlarıyla karşılandığı siparişte kısmi teslim, sonraki iade ve
geri alma yapılsın. Her aşamada stok, tüketilen, ayrılmış ve serbest miktarı bağımsız beklentiyle karşılaştır. Sunucunun yanlış yükü
kabul ettiği ölçümleri ayrı açık bulgu olarak koru."

**Ortam:** 485 istemcisi, `den485` (205 kurulu, min 1.744.485). Gerçek Chromium ekranı, iki ayrı tarayıcı (A, B) aynı veritabanında.
**Eski ekran nasıl kuruldu:** B açılır, ilk değişiklik yoklaması görülür, sonra B'nin yoklaması (`degisiklik`, 8 sn) dondurulur:
istek kesilmez (hata çevrimdışı kilidi tetikleyebilir), son yanıt aynen yinelenir; B sayfa yenilemeden modül değiştirip karta döner.
Bu, yoklaması geciken / sekmesi uyuyan gerçek cihazın hâlidir. B'nin gönderdiği `fis_kes(_rez)` yükü ağda kaydedildi.
**Ölçüm:** her adımda sunucudan stok (fiziksel), tüketilen, ayrılmış, serbest (= fiziksel − ayrılmış); ek olarak alış rezervasyonunun
miktar / tüketileni (`siparis_kalemleri.rezervasyonlar`) ve her ekranın React durumundaki stok + rezervasyon (eski ekran B, dondurulmuşken
sunucuyla karşılaştırılmaz — eskiliği senaryonun kendisidir; yoklama açılınca karşılaştırılır). Beklentiler elle (H3 kuralı), ekrandan
kopyalanmadı. Başlangıç: deri 20 m, plan 40:6 → rezervasyon 3 m; iki atama 40:3 (elle 4 m ve 2 m).

**İC1 — A rezervasyonu TÜKETİR, eski B teslim + iade 1** — 80/80 ✓ (iki koşu, ikisi de aynı):

| Adım | Beklenen (stok / tük / ayr / serbest) | Görülen | Not |
|---|---|---|---|
| 1. A atama-1 teslim, artan "" (çıkış 4: 3 rez + 1 rezsiz) | 16 / 3 / 0 / 16 | aynı ✓ | B ekranı: tük 0, deri 20 (eski) |
| 2. Eski B atama-2 teslim, iade 1 (çıkış 2 rezsiz, iade rezsize) | 15 / 3 / 0 / 15 | aynı ✓ | B yükü `önce 0 → sonra 1` (bayat) |
| 3. B yoklaması açıldı | 15 / 3 / 0 / 15, iki ekran = sunucu | ✓ | |

**AÇIK BULGU İC1:** Sunucu, B'nin BAYAT rezervasyon yükünü (`önce 0 → sonra 1`; sunucudaki gerçek `önce` 3) hatasız KABUL etti. 205
"once" güncel olmadığı için denetimi atladı; 178 yalnız 0..miktar sınırıyla +1'i kırptı (iz satırı yok, tük 3 kaldı). Sonuç bu durumda
doğru, ama yalnız tüketilen zaten miktara eşit olduğu için.

**İC2 — A teslimi GERİ ALIR (rezervasyon serbest kalır), eski B teslim + iade 1** — 95 ✓ / 7 ✗, 7 ✗ hepsi açık bulgu:

| Adım | Beklenen (stok / tük / ayr / serbest) | Görülen |
|---|---|---|
| 0. A atama-1 teslim, artan "" | 16 / 3 / 0 / 16 | ✓ |
| 1. A atama-1 teslimini geri aldı (B hâlâ "tük 3" görüyor) | 20 / 0 / 3 / 17 | ✓ |
| 2. Eski B atama-2 teslim, iade 1 | **19 / 1 / 2 / 17** | **19 / 0 / 3 / 16** ✗ |
| 3. B yoklaması açıldı (iki ekran = sunucu) | 19 / 1 / 2 | **19 / 0 / 3** ✗ (iki ekran sunucuyla aynı: yanlış hâl kalıcı) |

Doğru hesap (taze): önceki net 0, tüketim 0 → düş = min(2, 3) = 2, iade 1 bu teslimin rezervasyonlu çıkışına → tüketilen +1.
**AÇIK BULGU İC2:** Eski B, rezervasyonu hâlâ tükenmiş (tük 3, önceki net 4 → önceki rezsiz 1) sandı; rezervasyon farkını 0 hesapladı ve
fişi **rezervasyon yükü OLMADAN** (`rpc/fis_kes`, `rez` yok) gönderdi. Sunucu kabul etti: denetlenecek rezervasyon yükü olmadığından
ne 205 ne 178 devreye girer. Fiziksel stok (−2 +1 = 19) doğru; **rezervasyon tüketimi 1 m eksik** → 1 m hayalet ayrılmış, serbest
stok 1 m eksik. Eşitleme düzeltmez. (İki koşuda aynı; `ham/iki-cihaz-485.txt`, ilk koşu `ham/iki-cihaz-karisik-485-ilk.txt`.)
Not: geri alınan atama-1 ustada 3 çift + elinde 4 m ile durur; o teslim yeniden alındığında tüketimin 3'e çıkması beklenir, ama
"ayrılmış"taki 1 m fazlalık o ana kadar başka siparişe serbest görünmez. Bu ölçümde düzeltilmedi, yalnız kaydedildi.

**K — aynı ihtiyaç: stok rezervasyonu 2 m + alış rezervasyonu 1 m** — 143/143 ✓.
FİKSTÜR (SQL, planlamadan sonra; ekranla kurulmadı): stok rezervasyonu 3 → 2 (`rez.kapi`), teslim alınmamış alış siparişi AL-K1,
kalemi ZC Deri 1 m (renk Siyah, beden Standart), `rezervasyonlar = [{siparisId: sp-inc-1, miktar 1, tuketilen 0}]`. Ekran açılışta
bunu okudu (stok 2/0, alış 1/0). Tek cihaz; İşi Ver 6, elle 4 m.

| Adım | Beklenen stok / stok-rez tük / alış-rez tük / ayr / serbest | Görülen |
|---|---|---|
| 0. İşi Ver | 20 / 0 / 0 / 2 / 18 | ✓ |
| 1. Kısmi 2, artan "" (çıkış 4: FIFO önce stok 2, sonra alış 1, rezsiz 1) | 16 / 2 / 1 / 0 / 16 | ✓ (iz +2) |
| 2. Kalan 4, iade 1 (önceki rezsiz 1'e mahsup, rezervasyon değişmez) | 17 / 2 / 1 / 0 / 17 | ✓ |
| 3. İkinci teslim geri alındı (yalnız iade geri döner) | 16 / 2 / 1 / 0 / 16 | ✓ |
| 4. Yeniden kalan 4, iade 1 | 17 / 2 / 1 / 0 / 17 | ✓ |
| 5. Sayfa yenilendi: ekran rezervasyonu = sunucu | stok 2, alış 1 | ✓ |

Burada sunucu 205'i atlar (alış rezervasyonu var); 178 sınırı geçerli. İstemci doğru farkı gönderdi; sunucunun yanlış bir yükü
kabul ettiği ölçüm bu senaryoda OLMADI. Alış rezervasyonunun tüketileni istemcinin REST yazmasıyla sunucuya indi (sunucu ölçtü).
Kapsam dışı: alış siparişinin teslim alınması, alış rezervasyonunun ekranda planlamayla kurulması (fikstürle kuruldu).

## 206 — üretim fişinin rezervasyon etkisini SUNUCU hesaplar (10 Aralık; İC2, ardından İCİ ve yarışlar)

Kullanıcı (1): "İC2 için sunucu çözümünü esas al. İadeli teslimde rezervasyon yükü eksik diye denetim atlanmasın. Güncel kayıtları aynı
işlem içinde okuyup gerekli kilitlerle doğru etkiyi hesapla; güvenle hesaplanamıyorsa hiçbir şey yazmadan açıkça reddet."
Kullanıcı (2): "İCİ'yi de düzelt: iadeli ve iadesiz teslimin rezervasyon etkisini sunucu güncel kayıtlardan, fişle aynı işlemde
hesaplasın. İş verme yolunun etkilenip etkilenmediğini sınayarak göster. Teslim ile önceki teslimi geri alma yarışını iki sırayla dene.
İptal yolu da aynı kilit düzenine uysun; kilitlenme veya kayıp güncelleme olmasın. Fişten sonra ayrıca rezervasyon yazan yolun çift
etki üretmediğini de doğrula. KR161 geçici güvenli duruş olarak kalsın, kabul edilmiş kalıcı iş kuralı sayılmasın."

Paket: `stok-v2/guvenlik/206-rez-sunucu-hesap-uygula.sql` / `206-rez-sunucu-hesap-geri-al.sql` (ilk taslağın adı
`206-rez-iade-sunucu-hesap-*` idi; yalnız iadeli teslimi kapsıyordu — yerine geçti). 205'in yerine; geri alma 205 gövdesine döner.
İstemci DEĞİŞMEDİ (485 ile çalışır). Parmak izleri (md5(prosrc)): `rez_tuketim_uygula` 071ddb55…, `fis_kes_rez` 9d71a7a9…,
`rez_fis_iptal_tetik` fb39c643…, `fis_iptal_rez` 5decbaba… (koruma bloğu 178 / 205 gövdelerini ve bu dosyanınkileri kabul eder).

- **Ne yapar:** her üretim fişi (teslim, iş vermenin ara proses fişi) BİR KEZ, kendi işleminde hesaplanır (`rez_sunucu_fis` işareti).
  Fişte geçen ürünlerin siparişteki BÜTÜN stok rezervasyonları kimlik sırasıyla tek deyimde kilitlenir; değerler kilitten sonra okunur.
  Anahtar (ürün, renk kimliği, ölçü kimliği) başına: düş = min(K, çıkış) — iadesiz teslim ve iş vermede etki budur; iade varsa H3
  formülü (net, önceki, rezsiz, iadeRez). Dağılım istemci `teslimRezervasyonHesapla` ile aynı (FIFO). İstemcinin farkı o satırlarda
  **yok sayılır**. Fişin çıkışı ya da iadesi olan her anahtarın satırlarına iz yazılır (fark 0 da), iz o fişin kimliğiyle (11 Aralık G1 düzeltmesi — `INCELEME-PAKETI.md` §4).
- **Giriş yolları:** `fis_kes_rez` → `rez_tuketim_uygula` içinde; sade `fis_kes` (yük yok — İC2, İCİ; iş vermenin önceki ara proses
  fişleri) → stk_fis üstünde ERTELENMİŞ kısıt tetikleyicisi `rez_sunucu_hesap` işlem sonunda. `fis_kes_rez` önceki fişi (`rezFisler`)
  sunucunun işlediği fişse kabul eder (178'de izi olan önceki fiş KR147 idi).
- **İptal — tek kilit sırası:** kalem → **üretim** → (kasa) → fiş → rezervasyon. Teslim ve iş verme üretimi `b4_teslim_denetle`'de
  yazmadan önce kilitler; `fis_iptal_rez` artık aynı sırayla yazmadan önce kilitler, iptal tetikleyicisi de üretimi rezervasyondan önce
  ister. `fis_iptal_toplu`'ya dokunulmadı (yerel gövde canlınınkiyle yalnız satır sonu karakterlerinde farklı — `replace(prosrc, chr(13),
  '')` ile `926db5f0…` = 41'deki B4 beklenen değeri; canlıda ölçülmedi — o işlevi yeniden yazmak gerekmedi). `uretim_sil` ve `is_verme_iptal` üretimi zaten ilk iş
  kilitliyor.
- **Geçici güvenli duruş (kabul edilmiş kalıcı iş kuralı DEĞİL):** işlem atomik olarak reddedilir, hiçbir kayıt değişmez; bu akış henüz
  desteklenmiyor. **KR161** — siparişte aynı ürün için stok VE alış rezervasyonu varken iadeli teslim (alış payları JSON'da, istemci
  fişten sonra ayrı yazıyor; iadenin havuz → stok → alış dağılımı ona bağlı — yanlış hesapla kabul edilmez). **KR162** — iadeli
  teslimde bir üretim satırı (renk / ölçü kimliği boş) birden çok rezervasyon anahtarına uyuyorsa. İadesiz teslim ve iş verme sürer.
  Kalıcı çözüm (alış paylarını sunucu tablosuna taşımak) ayrı iş — BAŞLATILMADI.

### Şablon kurulum damgası (bulgu — önceki 205 / 206 ölçümlerinin geçerliliği)

Önceki koşuların şablonu `den485`'te `stk_ayar.rez_tuketim_kurulum` BOŞTU (şablon yapımının yan ürünü; canlıda 178 kurulumu bu damgayı
yazar: 178 dosyası `coalesce(rez_tuketim_kurulum, now())`). Damga boşken iki şey farklı davranır: `rez_tuketilen_koru` REST tüketilen
yazmasını durdurmaz; `fis_kes_rez` her `rezFisler`'i KR147 ile reddeder. Etkisi ölçüldü:
- İC1 / İC2 / İC2Y / İCİ / K6: damgalı 205 şablonunda (`den485k`) sonuç önceki koşuyla AYNI — 355 ✓ / 15 ✗
  (`ham/iki-cihaz-206b-once-205-damgali.txt`; damgasız eski koşu `ham/iki-cihaz-206-once-205.txt`).
- İş verme (iki ara proses, IV): damgasız 205'te **41 ✓ / 6 ✗** — KR147, iş verilemedi (`ham/iv-205-damgasiz.txt`); damgalı 205'te
  **47 ✓ / 0 ✗** (`ham/iv-205-damgali.txt`). Yani damgasız şablon iş vermeyi yanlış biçimde kırıyordu; artık bütün koşular damgalı.
- Canlıda damganın dolu olduğunu doğrulamak için salt okur: `select rez_tuketim_kurulum from stk_ayar where id = 'tekil';` (yapılmadı;
  canlı SQL kullanıcıda).

### Ekran — önce (205, damgalı) / sonra (206 son paket); aynı senaryo dosyası, aynı beklentiler

| Senaryo | 205 | 206 |
|---|---|---|
| İC1 bayat yükle iadeli teslim | ✓ (bayat yük kabul edildi, kırpmayla doğru) | ✓ bayat yük yok sayıldı, sunucu hesapladı |
| İC2 yük YOK, iadeli teslim (+ 4. adım geri alma) | ✗ tük 0 / ayr 3 (doğrusu 1 / 2) | ✓ ertelenmiş tetikleyici yazdı; geri alma iz kadar geri aldı |
| İC2Y aynı + fiş yanıtı kayıp | ✗ | ✓ tek fiş, tek iz |
| **İCİ yük yok, İADESİZ teslim** | ✗ tük 0 / ayr 3 / serbest 15 (doğrusu 2 / 1 / 17) | **✓ 24/24 + rez 3/3** |
| K6 stok 2 + alış 1, kalan 4 + iade 1 | ✓ kaydedilir (istemci hesabı) | ⊘ **işlem atomik olarak reddedildi; bu akış henüz desteklenmiyor (KR161)** — ileti ekranda; fiş / stok / atama / rezervasyon değişmedi (23/23 + 5/5); ardından iadesiz teslim ✓ |
| IV iş verme: Kesim teslimi + iki ara proses (Boya, Temizleme) deri tüketir | ✓ 47/47 (damgalı) | ✓ aynı son durum (deri 17, rez 3 / tük 3, ayrılmış 0, serbest 17) |

206 toplamı: **445 ✓ / 0 ✗ / 0 ölçülemedi** (`ham/iki-cihaz-206b-sonra.txt`). K6'nın ⊘ satırı GEÇTİ SAYILMADI — "hiçbir kayıt değişmedi"
denetimleri (✓) ayrı satırda. İş vermede fiş başına iz farkı: 205'te istemci ikisini de son fişe yazar (iz 0 → 3), 206'da ilk ara fiş
kendi işleminde 0 → 1,5, son fiş 1,5 → 3 — rezervasyonun son değeri aynı. İlk 206 taslağının koşusu (yalnız iadeli; İCİ ✗):
`ham/iki-cihaz-206-sonra.txt`, `ham/iki-cihaz-206-ilk-ic1-ic2-k.txt` — kayıt için.

### Sunucu sınaması (`sql/sunucu-206-sinama.sql` → `ham/sunucu-206.txt`; tutulan İC1 veritabanı, her durum ROLLBACK)

S0 işlenmiş fişe bayat / yanlış istemci farkıyla yeniden `rez_tuketim_uygula`: hiçbir şey yazılmadı (tük 1 kaldı, iz farkı 0) ·
S1 (T 3) → 3 · S2 başka cihaz arada tük 1 → 3 · S3 alış var + iadeli → KR161 (atomik ret) · S4 önceki teslim iptal (T 0) → 1 ·
S5 aynı fişe aynı işlemde ikinci çağrı → 3, iz tek · son durum değişmedi. Her beklenti başlıkta bağımsız formülle yazılı.

### Yarış ve çift etki — gerçek RPC (`sql/sunucu-206-yaris-rpc.js` → `ham/yaris-206-rpc.txt`)

Ortam `rez-tuketim-sina.js` ile aynı: LOGIN `inc_istemci` → `set local role authenticated` + JWT + `x-atolye-surum 1.744.485`. Taban:
zincir S2 anlık görüntüsü (iş verildi, rezervasyon 3 m, tüketilen 0), kapı 485, damga dolu. Teslim1 = kaydedilmiş gerçek yük (kısmi
teslim 4 çift, deri −3). **A** = aynı işin kalan 2 çiftinin ikinci kısmi teslimi, usta artan 0,5 m'yi İADE ediyor (P0'dan TÜRETİLDİ;
kalan teslimde tüketim satırı sunucuda KR093 ile reddedilir — denendi — iade satırı ise aynı rezervasyona dokunur). **B** = teslim1'in
iptali (`fis_iptal_rez`). Dört şablon: `r205_s2` (205), `r206_s2` (206), `r206_nolock` (206, `rez_sunucu_hesap`'ta FOR UPDATE yok),
`r206_kilitsiz` (iki kilit de yok: o + `fis_iptal_rez` 178 gövdesi + tetikleyicide üretim kilidi yok).

| | 205 | 206 | 206 rez kilidi yok | 206 iki kilit yok |
|---|---|---|---|---|
| A önce açık, B bekler (kilitte beklediği pg_stat_activity'den) | — (A, KR160)¹ | ✓ bekledi, iki commit, = sıralı | ✓ | ✓ |
| B önce açık, A bekler | ✓ | ✓ bekledi, iki commit, = sıralı | ✓ | ✓ |
| 20 deneme aynı anda (gönderim sırası dönüşümlü): kilitlenme (40P01) | **20** | **0** | 0 | **20** |
| sıralı başvuru dışı son durum | 16² | 0 | 0 | 20² |
| tüketilen ≠ iz toplamı | 0 | 0 | 0 | 0 |

¹ A'nın yükündeki rezervasyon farkı 206'ya göre yazıldı; 205 istemci farkını doğruladığı için KR160 ile reddeder (atomik ret). 205
sütunu yalnız KİLİTLENME karşılaştırması içindir. ² Kilitlenmede PostgreSQL işlemlerden birini geri alır: son durum yalnız ötekinin
sonucudur (yarım kayıt yok), ama kullanıcının işlemi hata alır.

- **Kilitlenmenin nedeni** (205'te ölçüldü, `pg_locks` ile görüldü): teslim üretimi + ortak `degisiklik` sayacını tutup rezervasyonu
  bekliyor; iptal fişi güncellemiş, tetikleyicisi rezervasyonu tutmuş, sayacı bekliyor. Çözüm üretim kilidinin sırası — iki kilit
  birden sökülünce 20/20 geri geliyor, yalnız rezervasyon kilidi sökülünce gelmiyor.
- **Kayıp güncelleme:** bu iki akışta kilitsiz sürümde de OLUŞMADI — ortak `degisiklik` satırı her yazan işlemi sıraya sokuyor, ikinci
  işlem birincinin commit'inden sonra okuyor. Rezervasyon satır kilidi bu yan etkiye dayanmayan ayrı güvencedir; ilk taslağın sınamasında
  (iki ayrı iadeli fiş, `ham/yaris-206.txt`, taslak betik kaldırıldı) kilitsiz karşı-olgu 0,5 / doğrusu 3 kayıp güncelleme göstermişti.
- **Fişten sonra ayrıca rezervasyon yazan yollar (çift etki yok):** Ç1 `fis_kes_rez` sonrası aynı isteğin geç `rez_tuketim_tamamla`'sı →
  `zatenUygulandi`, tük 3 · Ç2 aynı fişe farklı istemci farkı (3 → 6) → 3 · Ç3 REST `tuketilen = 6` → etkisiz (178 `rez_tuketilen_koru`),
  3 · Ç4 düz `fis_kes` (sunucu tetikleyicisi 3 yazdı) → `tamamla` → 3 (6 değil), yeniden → 3 · Ç5 iş vermenin iki fişi (ilk fiş düz, son
  fiş `rezFisler`) → 3. 205'te de 3 (istemci yolu); 206'da hesap sunucuda, istemci farkı yok sayılıyor.

### Denetim durumu

Kapanan: İC1, İC2, İC2Y, İCİ (ekran ✓); iş verme etkilenmedi (✓, aynı son durum); teslim ↔ önceki teslimin iptali iki sırada ve aynı
anda (kilitlenme 0, sıralı sonuçtan sapma 0); fişten sonra rezervasyon yazan yollarda çift etki yok.
Açık kalan / sınır (bu iş kapsamında DEĞİL, kayıt):
- KR161 / KR162 geçici güvenli duruş — alışlı siparişte iadeli teslim ve belirsiz eşleşmede iadeli teslim kaydedilemiyor; kalıcı çözüm
  (alış paylarının sunucu tablosu) başlatılmadı. Alış tüketileni sunucu hesabında değil (istemci yazar).
- Yarış ölçümü tek bir fikstürde (tek rezervasyon satırı, tek sipariş); çok satırlı / çok siparişli eşzamanlılık ölçülmedi.
- Üretimsiz yollar (satış / alış fişi, plan kaydı, rezervasyon düzenleme) bu kilit sırasına bakılarak gözden geçirilmedi.
- Geri alma (206 → 205) İC1 / İC2 / İCİ'yi ve eşzamanlı kilitlenmeyi geri getirir; sunucunun işlediği önceki ara fiş sonraki iş vermede
  `rezFisler` olursa 178'in KR147'si döner.
- Canlıda damga ve gövde parmak izleri salt okur doğrulanmadı.

### 11 Aralık — son inceleme turu (`INCELEME-PAKETI.md`)

Sabit baş, hash'ler, değişen işlevler, kurulum sırası ve canlı salt okur ön kontrol (`207-427-canli-on-kontrol-salt-okur.sql`) o
belgede. Bu turun bulguları: **G1** (geçişteki çok fişli çağrıda iz son fişe yazılıyordu — DÜZELDİ, `rez_sunucu_hesap` `e26fc28d…`);
**K1** (açık sade `fis_kes` teslimi ↔ `uretim_plan_geri_al`: 206'da belirlenimci kilitlenme, 205'te temiz KR010) — kullanıcı kararıyla
seçenek (a) uygulandı: `rez_sunucu_kilit` (ertelenmemiş tetikleyici) rezervasyonu fiş satırında kilitler; belirlenimci kilitlenme
kapandı (P11 KR158), teslim / iptal ↔ silme yarışları iki sırada temiz (`sql/sunucu-206-teslim-silme-yaris.js`). KALAN: teslimin üretim
kilidi ile fiş satırı arasındaki dar pencere (plan geri alma o arada başlarsa 40P01; 205'te `fis_kes_rez` için de var) — 206 içinde
kapatılamaz, kökten çözüm `uretim_plan_geri_al` sırası (174, ayrı onay; INCELEME-PAKETI §4b). 199 takımında 205'te de kalan ✗ ayrı
(şablonda 199 kurulu, ön koşul tutmuyor — §4c); KR162 ilk kez gerçek ret yolunda ölçüldü; 207'nin KR162 aday sorgusu 206 koşuluna eşitlendi. İki kayıp güncelleme sonucunun
farkı ve hangisinin gerçek yolu temsil ettiği §5'te.

**208 (11 Aralık, ayrı paket, kullanıcı isteği):** aynı üretime dokunan yolların kilit sırası ortak düzene alındı — kalem → ÜRETİM →
fiş / kasa → rezervasyon. Beş işlev: `uretim_plan_geri_al`, `uretim_sil`, `fis_iptal`, `fis_iptal_toplu`, `fis_bag_coz` (yalnız kilit
sırası; denetim, ret, yazma aynı). Tek işlev yetmedi: `uretim_sil` düzelince `fis_iptal` / `fis_iptal_toplu` ile yeni ters çift doğdu
(ölçüldü); `fis_iptal_rez` × `fis_bag_coz` kilitlenmesi 206'dan beri vardı (ölçüldü). Genişletilmiş pencereyle, iki sırada, tek
gönderim: 208 öncesi 14 / 14 (14 × 40P01), 208 **28 / 0** — kilitlenme, yarım kayıt, çift etki yok. 174 dosyası değiştirilmedi.
Önceki §4b tablosunun "aynı yönde" yargısı yanlıştı (fiş ↔ üretim sırası atlanmıştı). Test önkoşulları düzeldi: 199 ÖNCE gerçekten
199'suz kopyada (49 / 0), zincir A2 onaylı silme kuralını bekliyor (zincir 750 / 0, önce 737 / 11); eski başarısız çıktılar kayıtta. INCELEME-PAKETI §4d.

## 210 — sunucu hesabı CANLI 178 gövdesinin üstüne (11 Aralık; 206'nın yerine)

Kullanıcı: "Önce yerel test tabanını canlıdan doğrulanan 178 gövdeleri ve dolu kurulum damgasıyla hizala. Ardından yeni rezervasyon
hesabını bu tabana uyarla. 'DOLU KAPASİTE' ve satır başına geç tamamlama korumalarını kaybetmediğini özellikle sına … Kurulum kadar geri
alma dosyası da canlıdaki bu korumaları korusun. … CR farkını normalleştir; başka kod farklarını kabul etme. Eski 205/206 dosyalarını
kurulabilir seçenek olarak sunma."

Paket `stok-v2/guvenlik/210-rez-sunucu-hesap-uygula.sql` / `210-rez-sunucu-hesap-geri-al.sql`; 205 / 206 KURULMAYACAK. Taban, tasarım,
iki tabanın ayrı sonuç tablosu, sonuç SAYILMAYAN çıktılar (eski betikle 737 / 11 dahil), 29 / 30'daki tek ✗'in nedeni, KR163 örneği ve
kurulum / geri almanın canlı korumaları koruduğunun kanıtı: **`INCELEME-PAKETI.md` §0a** (tek yerde tutuluyor, burada tekrar edilmedi).

Özet: canlıyla eşleşen 178 tabanında zincir 750 / 0, ekran İC 402 / 15 (15'i canlı 178'in İC2 bayat ekran boşluğu), yarış RPC 29 / 1
(stres kilitlenmesi), rts 56 / 0, üç madde 12 / 0. 210 tabanında zincir 750 / 0, ekran İC 445 / 0, H1 339 / 0, H2 678 / 0, H3 357 / 0,
yarış RPC 15 / 0, koruma 47 / 0, 210 × 178 takımı 36 / 0, 199 49 / 0 ×2, 196 40 / 0, sunucu sınaması 206 ile aynı; 208 eklenince yarış 208
28 / 0 ve teslim-silme 20 / 0.

## Kurulum sırası (ONAY GEREKİR — hiçbiri yapılmadı)

(1–4 tarihçe: 205 adımları. 11 Aralık'tan beri 205 / 206 KURULMAYACAK; güncel sıra 6. madde ve `INCELEME-PAKETI.md` §3.)

1. 203 salt okur: canlı `rez_tuketim_uygula` md5 = `4b1d8062…` mi?
2. **485** yayın (`surum.json`) → bütün cihazlar 485+ (179 cihaz izi) → `min_istemci_surum = '1.744.485'` → **205 uygula**
   (`205-rez-iade-mahsup-uygula.sql`). **204 kurulmaz.**
3. Geri dönüş: **205 geri al** (`205-rez-iade-mahsup-geri-al.sql`, 178 gövdesine döner) → `surum.json` **486**.
   205 kuruluyken 486/467/483 kodu artan iadeli, rezervasyonu aşan teslimde KR160 alır. `min_istemci_surum` değişmez (486 ≥ 485).
   **486'ya dönüş H1, H2 ve H3 hatalarını GERİ GETİRİR** (486 = 467 kodu): **H1** — İşi Ver beden adedi metin olarak birleşir
   (beden miktarları yanlış toplanır); **H2** — iade, rezervasyonu aşan (rezervasyonsuz) çıkışa değil rezervasyona yazılır → emir
   bitince hayalet "ayrılmış", serbest stok eksik; **H3** — artan kutusu öneriyle dolu gelir, dokunulmadan teslim edilirse ustada
   kalan malzeme iade sayılır (stok artar). Geri dönüş süresince bu üç hata yeniden oluşur; o sırada girilen teslimler 205 olmadan
   yalnız 178 sınırıyla korunur. Geri dönüşten sonra oluşan kayıtlar kendiliğinden düzelmez (otomatik veri düzeltmesi yok).
4. 205 kurulmadan 485 yayında kalabilir: istemci doğru farkı gönderir, 178 sınırı kabul eder (`ham/sonra-h3-205suz.txt` 75/75).
   Bu durumda sunucu yanlış farkı reddetmez; doğruluk yalnız istemcidedir.
5. 483 / 484 yayınlanmaz (bırakıldı; HTML'leri dağıtımdan çıkarıldı). 204 kurulmaz (KURULMAYACAK işaretli).
6. **210 (11 Aralık; 205 / 206 KURULMAYACAK — dosyaları ilk deyimde durur):** 485 yayında, `min_istemci_surum` ≥ 1.744.485 → önce
   salt okur `207-427-canli-on-kontrol-salt-okur.sql` (DUR / KARAR satırı kalmamalı; "1 GÖVDE" satırları CR'siz canlı 178 değerinde —
   "TAMAM (yalnız CR farkı)" kabul, başka her fark DUR; damga dolu) → `210-rez-sunucu-hesap-uygula.sql` (YALNIZ canlı 178 gövdelerinin
   üstüne: CR'siz abd4ff15 / b8dd4c4d / ef764b01 / f7e2edd5 / a35d2794; 205 / 206 gövdesi görürse durur). KR161 / KR162 / KR163 geçici
   güvenli duruş (akış henüz desteklenmiyor, işlem atomik reddedilir). Geri alma: `210-rez-sunucu-hesap-geri-al.sql` → canlı 178
   gövdeleri birebir (DOLU KAPASİTE + satır başına korunur; tamamla hiç değişmez); İC1 / İC2 / İCİ ve eşzamanlı kilitlenme yeniden
   AÇILIR. Ayrıntı "210" bölümü.
7. **208 (GEREKLİ adım — 11 Aralık kullanıcı kararı: "210 + 208 birlikte sınanan yarış çözümüdür. 208 kurulmazsa kalan teslim–silme
   kilitlenme riski kapanmış sayılmamalı"; ayrı onay):** 210 ile aynı geçişin parçası, isteğe bağlı DEĞİL. 210 tek başına teslim–silme
   yarışında 18 / 2 (`uretim_plan_geri_al` dar pencere 40P01) ve 208 yarışında 14 / 14 verir; 210 + 208 birlikte 20 / 0 ve 28 / 0
   (`ham/teslim-silme-yaris-210.txt`, `ham/teslim-silme-yaris-210-208.txt`, `ham/yaris-208-210.txt`). Önerilen sıra (210'dan önce de kurulabilir; sıra kullanıcı kararı): 210 → 207 → 207 satır
   5 / 12 / 13 / 15 / 16 "önce" → `208-uretim-silme-kilit-sirasi-uygula.sql` → 207 "sonra" + 209. Geçiş ancak 210 VE 208 kurulu, 207
   temiz olunca tamam sayılır; 208 kurulmadıkça teslim–silme kilitlenme riski AÇIK kaydedilir (veri güvenli, kullanıcı hata görür).
   Geri alma `208-uretim-silme-kilit-sirasi-geri-al.sql` (210'dan bağımsız). Ayrıntı `INCELEME-PAKETI.md` §3 adım 8. B4 / paket
   durumu için 38 / 41 değil 209 koşulur (§4f).
8. **485 cihaz geçişi (11 Aralık kullanıcı isteği):** `surum.json` 485'e alınmadan önce ve sonra salt okur
   `stok-v2/guvenlik/211-485-gecis-cihaz-salt-okur.sql` — son 30 günde yazan her cihazın son sürümü ve günlüğe düşen bekleyen /
   inceleme izleri. Bekleyen defter ve inceleme listesi cihazın kendi tarayıcısındadır: her cihazın **Kayıt Durumu** ekranı (üstteki
   turuncu şerit: tablo çipi, "inceleme gerekiyor") AYRICA kontrol edilir. Tarayıcı verileri TEMİZLENMEZ (kullanıcı kararı 11 Aralık):
   kapıya takılan kayıt silinmez, cihazda bekler ve cihaz 485'e güncellenince kendiliğinden gönderilir (212). Kullanılmayan cihaz için açık "devre dışı" kararı
   `stok-v2/guvenlik/212-485-CIHAZ-KARARLARI.md`'ye yazılır (kararı kullanıcı verir; sorgu vermez). Kapı (`min_istemci_surum` 485)
   ancak her cihaz ya 485'te ya da kayıtlı devre dışı kararıyla yükseltilir.

## Dosyalar

- `ek-senaryolar.js`, `zincir-ek.js`, `maskele.js` — betikler.
- `sql/sunucu-kr160-sinama.sql` — sunucu sınaması.
- `ham/once-h1-467.txt`, `ham/sonra-h1.txt` — H1 (commit 1).
- `ham/once-h2-467.txt`, `ham/sonra-h2.txt`, `ham/sonra-h2-ilk-beklenti-hatali.txt` (ilk koşu: `tuketim` beklentim brüttü, ölçüm
  nettir; yalnız o alan ✗ — beklenti düzeltildi, koşu tekrarlandı), `ham/eski-istemci-204.txt`, `ham/sunucu-kr160.txt`,
  `ham/yap-483.txt`, `ham/yap-484.txt`, `ham/kosu-483.txt` (tam `kosu.sh`, KOSU_IS=4: birim testleri temiz, bütün senaryolar
  AYNI, 0 ✗), `ham/sonra-h2-204suz.txt`. Hepsi `maskele.js`'ten geçti (yalnız yerel yollar gizlendi).
- `sql/sunucu-205-sinama.sql` — 205 sunucu sınaması (E1–E7).
- 206: `sql/sunucu-206-sinama.sql` → `ham/sunucu-206.txt`; `sql/sunucu-206-yaris-rpc.js` → `ham/yaris-206-rpc.txt`; ekran
  `ham/iki-cihaz-206b-once-205-damgali.txt`, `ham/iki-cihaz-206b-sonra.txt` (son paket, IV dahil), `ham/iv-205-damgali.txt`,
  `ham/iv-205-damgasiz.txt`; ilk taslak (kayıt): `ham/iki-cihaz-206-once-205.txt`, `ham/iki-cihaz-206-sonra.txt`,
  `ham/iki-cihaz-206-ilk-ic1-ic2-k.txt`, `ham/yaris-206.txt` (taslak betiği `sunucu-206-yaris.sh` kaldırıldı).
- H3 / 485 (hepsi `maskele.js`'ten geçti): `ham/once-h3-467.txt`, `ham/once-h3-483.txt`, `ham/sonra-h3.txt` (H3A–F),
  `ham/once-h3g-467.txt`, `ham/once-h3g-483.txt`, `ham/sonra-h3g.txt` (H3G), `ham/eski-istemci-205.txt`,
  `ham/eski-istemci-205-h3g.txt`, `ham/sonra-h3-205suz.txt`, `ham/sonra-h2-485.txt` (H2 regresyonu 485 + 205),
  `ham/sunucu-205-kaynak.txt` (sınama veritabanını üreten H3D koşusu), `ham/sunucu-205.txt`, `ham/sql-koruma.txt` (205 kurulum
  koruması), `ham/yap-485.txt`, `ham/yap-486.txt`, `ham/kosu-485.txt` (tam `kosu.sh`, KOSU_IS=4: birim testleri temiz, 284
  AYNI, **1 FARKLI**: `verilen-hammadde` — bilerek değişen davranış, aşağıda), `ham/kosu-485-verilen-hammadde-tek.txt`.
- **Altın değişikliği `test/altin-verilen-hammadde.txt`:** teslim ekranındaki artan kutusunun ilk değeri `"2"` → `""`. Neden: H3
  kararı (artan yalnız öneri, kutu boş gelir). Kutunun başlığı ("Verilen 8 metre · reçete 6 metre → artan 2"), çıkış hareketleri ve
  öteki alanlar değişmedi. Tek başına iki kez koşuldu: eski altınla yalnız bu satır farklı, yeni altınla AYNI.
- İki cihaz + karışık (10 Aralık, maskeli): `ham/iki-cihaz-485.txt` (İC1 + İC2, ikinci koşu, bulgu metni ağ yüküne göre), `ham/iki-cihaz-karisik-485-ilk.txt` (İC1 + İC2 + K, ilk koşu; İC2 bulgu satırının açıklaması o koşuda yükü görmeden yazılmıştı — yanlıştı, ikinci koşuda düzeltildi; ölçümler aynı), `ham/k204.txt` (204 KURULMAYACAK koruması).
- 208 (11 Aralık, maskeli): `sql/sunucu-208-kilit-sirasi-yaris.js` → `ham/yaris-208.txt` (son), `ham/yaris-208-ilk.txt` (ilk B beklentisi
  yanlıştı — KR147 sıralı eşdeğer), `ham/yaris-208-iki-islev.txt` (yalnız iki işlev değişmiş taslak: yeni ters çift); 208 tabanında
  `ham/teslim-silme-yaris-208.txt`, `ham/yaris-208-rpc.txt`, `ham/t178-208.txt`, `ham/s196-208.txt`, `ham/s199-208.txt`,
  `ham/s199-rez-208.txt`; düzeltilmiş 199 önkoşuluyla 206a tabanında `ham/s199-206a-onkosul.txt`, `ham/s199-rez-206a-onkosul.txt`;
  zincir `ham/zincir-208.txt`.
- 209 (11 Aralık, maskeli; kod değişmedi, yalnız sınama ve salt okur sorgu): `sql/sunucu-209-stk-kilit-yaris.js` — `stk_yaz` /
  `stk_renk_tasi` / `stk_fis_iptal` × ortak kilitler → `ham/stk-kilit-209-ilk.txt` (R1K kurulumunda durdu), `ham/stk-kilit-209.txt`
  (tam koşu; R2a yükü KR076 ile kilide varmadı, R3 plan uyku noktası yanlış yerdeydi), `ham/stk-kilit-209-duzeltme.txt` (R2a + R3 plan),
  `ham/stk-kilit-209-r2a.txt` (R2a tam yük). Sonuç: R2a ve R2b'de 40P01 (iki sıra, iki taban), R1 / R3 temiz, R1K karşı-olguda 40P01 —
  `INCELEME-PAKETI.md` §4e; R2b ayrı açık iş `ACIK-R2B.md`. 38 / 41 yerine `stok-v2/guvenlik/209-canli-b4-paket-durum-salt-okur.sql` → `ham/sorgu-209.txt` (§4f). Canlı karşılaştırma için yerel beklenen 207: `ham/on-kontrol-207-den467.txt` (§3a).
- 210 (11 Aralık, maskeli): betikler `sql/sunucu-210-koruma.js` (K1–K5b, 178 karşılaştırmalı), `sql/kurulum-210-gidis-donus.sh` (+
  `sql/cr-boz-tetik.sql`, durma durumu M); `sql/sunucu-206-178-takimi.js` öntanımlı 210 dosyası. Ham: `ham/zincir-210.txt`,
  `ham/zincir-178-canli.txt`, `ham/zincir-210-ekbetik-eski-a2.txt` (SAYILMADI — eski A2 beklentisi), `ham/iki-cihaz-210.txt`,
  `ham/iki-cihaz-178-canli.txt`, `ham/iki-cihaz-210-ic1-tut.txt`, `ham/h1-210.txt`, `ham/h2-210.txt`, `ham/h3-210.txt`,
  `ham/yaris-210-rpc.txt`, `ham/rts-210tur-*.txt` (`-surum-256` SAYILMADI), `ham/t178-210.txt` (`-ilk-md5-beklentisi` SAYILMADI),
  `ham/koruma-210.txt`, `ham/koruma-210-ilk-taslak.txt`, `ham/gidis-donus-210.txt`, `ham/uc-madde-210tur-*.txt`,
  `ham/yaris-208-210.txt`, `ham/teslim-silme-yaris-210.txt`, `ham/teslim-silme-yaris-210-208.txt`, `ham/stk-kilit-209-210.txt`
  (`*-kimlik-hatasi.txt` SAYILMADI — sabit fikstür kimliği), `ham/s199-210-*.txt`, `ham/s199-rez-210-*.txt`, `ham/s196-210-*.txt`,
  `ham/sunucu-210.txt`, `ham/sunucu-210-gecis-178-ic1.txt` + `ham/sunucu-210-gecis-kurulum.txt` (geçiş durumu, karşılaştırılmaz),
  `ham/on-kontrol-207-210tur-*.txt`.
- `stok-v2/guvenlik/205-rez-iade-mahsup-uygula.sql`, `205-rez-iade-mahsup-geri-al.sql` (11 Aralık: KURULMAYACAK, ilk deyimde durur). 204 dosyaları yalnız kayıt için duruyor: **KURULMAYACAK** işaretli, uygula dosyası ilk bloğunda durur.
