# 176 — Yayın karar raporu: #401, #403, #404 (6 Aralık)

Hedef (kullanıcı): stok, üretim, sipariş ve carinin aynı işlemde birbirini tuttuğunu kanıtlamak; yeni özellik yok. Bu rapor yalnız
KARAR içindir: main'e birleştirme, `surum.json` değişikliği, 163 / 174 kurulumu ve canlı veri düzeltmesi YAPILMADI. Ambalaj bu kapanışa
karıştırılmadı (223 / 224 ayrılmış, başlamadı).

> **GÜNCELLEME 3 (6 Aralık, on altıncı düzen — `177` §13, `182`):** 238 / 239 TERK (B-178: 178 oturum açıkken kurulunca / geri
> alınınca tüketim kaybı; kapıya takılan bekleyen kayıt güncellemeden sonra gönderilmiyordu). Dört bölüm adayı **1.744.247** / geri dönüş
> **1.744.248** (221 kodu); ambalaj 249 / 250, derin 251–255; 4a kapısı 1.744.247. 163 (0a, kapı 186) ve 174 (adım 3) önkoşulları aynen.
> 180 = KISMİ cari tutar denetimi (bütün tutar / kur hatalarını engellemez). Aşağıdaki 238 / 239 / 240–246 numaraları GEÇERSİZ.
>
> **GÜNCELLEME 2 (6 Aralık, on beşinci düzen — `177` §8–§12):** dört bölüm kapanışı adayı **1.744.238** / geri dönüş 239; sunucu 178
> (rezervasyon tüketimi fişle tek işlem), 179 (cihaz sürüm izi), 180 (cari tutar denetimi) — yerel, KURULMADI. Zincir 737 / 0 (238 +
> 174 + 178 + 180). 163 öncesine **0a** (179 izi ≥ 7 gün, eşik 1.744.186'da eşik altı yok → `min_istemci_surum`), 178 öncesine **4a** (eşik
> 1.744.238). Ambalaj 240 / 241, derin 242–246 (aşağıdaki 225–228 ve 233–237 GEÇERSİZ).

> **GÜNCELLEME (6 Aralık, dört bölüm kapanışı — `177-DORT-BOLUM-KAPANIS.md`):** §3'ün Z1 / Z3'ü ve §4'ün A6'sı dal
> `claude/dort-bolum-kapanis`'ta 1.744.229 ile düzeltildi; 174'e KR145 eklendi (emrin sipariş bağı eski cihazdan boşaltılamaz). Zincir
> yeniden: 732 geçti · 5 kaldı (kalan 5 = Z3'ün tarayıcı kapalı anı; TAMAMLANDI SAYILMAZ). Cari 212 / 0. Numaralar 167 **on dördüncü
> düzende**: 229 / 230 eklendi, ambalaj 231 / 232, derin geri dönüş 233–237 (aşağıdaki §6'daki 225–228 GEÇERSİZ). **163 artık sırada
> açık: sıra 0b, #401'den önce** (bu rapordaki bütün ekran kanıtı R18'de toplandı, canlı R17).

## 1. Güncel durum (salt okur doğrulandı, 6 Aralık)

| | |
|---|---|
| Yayındaki istemci | `surum.json` → **1.744.186**; `atolye-erp-v1.744.186.html` sha256 `1f16c7da3e36383733669c241f642f85dd8755a916bc79d59401e5866370dfca` (alan adından indirilip hesaplandı) |
| Cihazların görebileceği en yüksek numara | 1.744.186 yayında; dallarda derlenmiş en yüksek **1.744.222** (yalnız dalda, yönlendirilmedi) — her geri dönüş numarası bundan büyük olmalı kuralı 167 on üçüncü düzende sağlanıyor |
| Sunucu | Paket R 17; **163 ve 174 KURULU DEĞİL** |
| Proje kimliği | `mqdgucoomgqcvhvgixbl` (erp.newdiamond.com.tr'nin bağlandığı proje) |
| 171 taraması | `171-hareketsiz-teslim-salt-okur.sql` hazır; **projeyle ilişkilendirme BEKLİYOR**: 175 (`175-canli-durum-butunluk-salt-okur.sql`, proje kimliğini ve paket durumunu basar) ile 171 aynı SQL Editor oturumunda çalıştırılmalı. Sonuç gelmeden geçmiş tutarsızlık listesi verilemez; otomatik düzeltme yok. |
| PR'lar | #401 / #403 / #404 taslak; başlık, açıklama, dal başı bu rapordaki commit'lerle eşitlendi; eski açıklamalar kaldırıldı |

## 2. Paketler

### #401 — Planlama bütünlüğü (kart, MRP, depo ortak kalan ihtiyaç)

| | |
|---|---|
| Test edilen commit | `ab8f1749f40fb9b314a1296b27784009cfc4418a` (dal başı `8f8fdcc6016e6900015feb0e11e8d7f8002f38fb`: yalnız tam koşu kaydı) |
| Aday / geri dönüş | **1.744.217** `0eb2475c3c3c39ab5fa4f05f9bc710e230b07d5d5bc3c0722ec71e539b564133` / **1.744.218** (186 kodu) `071166e19f37fecee64e6fe9387c2a347191f2887a4c5bd7569214a2fcde221d` |
| Kanıt | tam koşu 279/279 AYNI; birim İ4–İ7 (önce kırmızı, sonra yeşil); üçüncü bağımsız inceleme (kod okunarak): bulgu yok — koli payı tek düşüm (döküm toplamı korunur), giriş sayacı emir + beden başına, tam kapsamda kart ile MRP payı aynı, kalem netleri toplamı = toplam net |
| Açık risk | 401-D siparişsiz emir / rezervasyonsuz alış neti düşürmez (görünümde varsayım olarak yazılır); kısmi kapsamda arz önce planlı paya |
| Sunucu | yok |

### #403 — Proses Planlama (kalan iş kuyruğu)

| | |
|---|---|
| Test edilen commit | `cbaa2a951154e569dc7fe092e2cd999efa58a3b2` (dal başı `29c6564aadd11aa513208669b9799cff11ab571a`: yalnız tam koşu kayıtları + #401 başının birleştirmesi; src aynı) |
| Aday / geri dönüş | **1.744.219** `569ef0ece8468c3c1b05e18a265196c596219df7549da4f995c3746bab5d6006` / **1.744.220** (217 kodu) `147761db7018d908564a351b4344e01c71fc613942414038ae5634916496bf14` |
| Kanıt | **kendi son derlemesiyle ayrı temiz tam koşu: 280/280 AYNI**; birim İ4–İ6 (önce kırmızı); fiziksel benzetim 3000 emir × 2 tohum, tek adım geri tamir: kalan / hazır / tamir bekleyen farkı 0 (eski 18 / 207 / 100) |
| Açık risk | 403-A kalıntısı (079 tamire ayrılanı teslim sayıp adımı kapatabilir; adım yeniden açılmalı), 403-D çok adım geri tamir, 403-E İşi Ver'de aynı beden iki satır (önceden var), 403-F kaydı eksik "tamamlandı" adımdan sonra hazır adet eksik görünür, 403-G iki adım geri tamirde İşi Ver ile Planlama farklı sayı (fiziksel olarak Planlama doğru). Hepsi eksik / farklı GÖSTERİM; fazla üretim ya da stok etkisi yok. |
| Sunucu | yok |

### #404 — Plan kaydı tek sunucu işlemi + plan bağı koruması + sunucu doğrulamaları

| | |
|---|---|
| Test edilen commit | `0e1d2f490320022f07cde05c144bd55ebbfd8762` (kod `d238417`; sonrası yalnız sonuç dosyaları ve taban dalların birleştirmesi, src aynı) |
| Aday / geri dönüş | **1.744.221** `e910cb4ac3cbc67a25aa2d478b5e107f2b31da05477f722c4e992532d16017bd` / **1.744.222** (219 kodu) `82fcccfbbb47401d3fc847d329a27cc0fba3916381f739bef5f087cc34e414ee` |
| Sunucu | `174-plan-kaydi-uygula.sql` `a8973f8efbf7369d1c5de8f1cb57962dff8a0fb7d6e7285722bd0e1aadd01492`; geri al `174-plan-kaydi-geri-al.sql` `183b1827208e00fecc4b390601fbfdb1c867dc8ca4483b5b8a926d41e012b317` |
| Tek işlem | emir + kalem bağı + rezervasyon tek `uretim_planla` / `uretim_plan_geri_al` çağrısında; yanıt kaybında aynı istek kimliği tekrar yazmaz (P1–P3), iki cihaz yarışında tek emir (E5) |
| Eski istemci koruması | KR135 eski yoldan planlama, KR136 bağı başka plana çevirme, KR137 planlı kalemi silme, KR138 siparişe bağlı ayrı emir, KR139 emir rezervasyonu, **KR144** bağ aynı kalırken planlı kalemin miktar / ürün / renk / beden / siparişini değiştirme. Eski istemci (1.744.219 ağacı = geri dönüş 222 kodu) O1–O7: hepsi "fazla/çift üretim yok". Meşru: eski istemcinin plan geri alması (uretim_sil sonrası), fiyat, bağsız kalem, renk adı değişikliği, teslim / proses upsert'leri, sipariş iptali |
| Sunucu doğrulamaları | ürün mamul / aktif / satın alınan değil (KR140), beden dağılımı sunucudaki kalemden (KR141), reçete onayı sunucu damgasıyla (KR142), rezervasyon miktarı sunucu aynasıyla (KR143), yük türleri JSON sayısı / boolean, en çok 6 ondalık, korunum [sipariş, ürün, renk, beden] (KR132) — istemci hesabı doğru kabul edilmez |
| Kanıt | sunucu sınaması **240/240** (önce: kapanış 5 174'ünde 219/237 — tam kapatılan bulgular); bozma 40 / 35 / 3 / 9 kırmızı (sınama korumaları gerçekten yakalıyor); ekran E1–E9 ✗ yok; rezervasyon JS↔PG 3000 reçete FARK 0; tam koşu 280/280 AYNI (`test/inceleme/sonuc-tam-kosu-1.744.221.txt`) |
| Açık risk | (1) Satınalma bağı tablo düzeyinde korunmuyor (fazla üretim açmaz). (2) Emrin sipariş bağı REST'le boşaltılabilir, ardından KR137 / KR144 düşer — eski istemcinin meşru iptal sırasıyla aynı yazma, ayırt edilemiyor; bilinçli iki adım gerekir. (3) `pln_recete_ozet` varyant kümesini kapsamıyor (istemci yeniden onay ister, sunucu engellemez). (4) KR144 renk dalı yalnız alt_yaz upsert yolunda doğru; oturumlu istemciye düz UPDATE yetkisi verilirse yeniden ele alınmalı (G4j kayda geçirir). (5) Eski cihaz başarı iletisini sunucu reddinden önce gösterir (193 davranışı; sunucu doğru kalır) → bakım penceresi. |

## 3. Dört bölüm tek zincirde (gerçek PG + ekran, son ağaç 1.744.221)

`test/inceleme/zincir-dort-bolum.js`: sipariş → kısmi planlama → rezervasyon → iş verme → kısmi teslim → üretim tamamlama → sevk →
tahsilat; her adımda sipariş / planlanan / karşılanan, kalan üretim ve hammadde ihtiyacı, fiziksel / ayrılmış / serbest stok, tüketim /
mamul girişi / sevk, işçilik, cari, kasa birlikte. Ayrıca iptal, geri alma, kesinti (yanıt kaybı + tarayıcı kapanması), iki cihaz.
Sonuç: **607 denetim geçti, 44 kaldı** (önceki 1.744.197 koşusuyla aynı bulgular). Kalanlar beş bulguya iner — hiçbiri bu üç paketin
değiştirdiği koddan değil, düzeltme yapılmadı (yeni özellik / kapsam dışı):

| # | Bulgu | Etki |
|---|---|---|
| Z1 | **Satış fişi matrisi (255) bölünmüş kalemi gizli ikinci satır olarak tutar**: ekranda 40=4, kaydedilen 4+4 → mamul stoğu eksiye düşer | CİDDİ — stok + cari fazla; ayrı paket gerekir |
| Z2 | İşi Ver'de elle verilen hammaddenin tamamı ilk kısmi teslimde tüketilir | ara adımda hammadde / ayrılmış stok farklı; emir bitince toplam doğru |
| Z3 | Teslim yanıtı kaybolup tarayıcı kapanırsa rezervasyon kapanmaz (hayalet ayrılmış stok) | serbest stok eksik görünür |
| Z4 | "Fişe koy" işlemi bir şey yapmıyor | kullanıcı işi tekrar etmeli |
| Z5 | Zincirde siparişe bağlı iade yolu yok (iade yalnız cari fişiyle: cari kapanışında A12 / A13 doğru) | zincir adımı olarak ölçülemedi |

## 4. Cari kapanışı (gerçek PG + ekran, son ağaç)

`test/inceleme/cari-kapanis.js` **199/199**: alış / satış, peşin / vadeli, kısmi tahsilat / ödeme, açılış, satış ve alış iadesi, iptal
(Geri al), cari virmanı (aynı birim; farklı birimde ekran reddi), TRY / USD / EUR, işlem kuru, KDV, Genel / Resmi / Muhasebe. Her adımda
kayıt = ekran liste = kart şeridi = ekstre toplamı (defter başına), kasa / banka ve stok. Ret senaryoları (yolda NaN KR010, yetkisiz,
eksik alan, olmayan / yetkisiz iptal) hiçbir parasal ya da stok izi bırakmadı; aynı istek iki kez ve yanıt kaybında tek kayıt. Para
birimleri karışmadı (K: her geçerli fişte cari satırı birimi ve defteri = fiş başlığı).

Açık gözlemler (düzeltilmedi): **R5** sunucu cari satırının tutar / birimini fiş başlığıyla karşılaştırmıyor (tutarsız yük 200 ile kabul
edildi; meşru istemci üretmiyor) · **A6** farklı birimle peşin tahsilatta işlem kuru açıkça yazılmıyor (iki tutardan izlenebilir) ·
`stk_fis.kdv` / `kur` alanları boş.

## 5. Kurulum sırası (karar verilirse)

1. #401: `surum.json` → 217. Bekle, cihazların 217'ye geçtiğini doğrula.
2. #403: `surum.json` → 219.
3. #404: **planlama durdurulur** → bakım penceresinde 174 (`174-plan-kaydi-uygula.sql`) → hemen `surum.json` → 221 → bütün cihazların 221'e
   geçtiği `gunluk`'tan doğrulanır (168 §6.5) → planlama açılır. 174 tek başına kurulursa 219 / 186 cihazlarda planlama açık iletiyle durur
   (veri bozulmaz).
4. ~~163 ayrı karar~~ → **163 sıra 0b: #401'den ÖNCE** (167 on dördüncü düzen; gerekçe 177 §7). #404'ten sonra: 229 (`surum.json` → 229, sunucu yok).

## 6. Geri dönüş (her numara cihazların gördüğü en yüksek sürümden BÜYÜK)

| Yayındaki en yüksek | Geri dönülecek kod | Numara | Sunucu |
|---|---|---|---|
| 217 | 186 | **218** | — |
| 219 | 217 | **220** | — |
| 219 | 186 | **227** | — |
| 221 | 219 | **222** | planlama durdurulur → `surum.json` 222 → cihazlar doğrulanır → SONRA `174-plan-kaydi-geri-al.sql` |
| 221 | 217 | **226** | aynı sıra, 174 geri alma en sonda |
| 221 | 186 | **227** | aynı sıra |
| herhangi | 124 (#400 yok) | **228** | 163 kuruluysa önce 163 geri al |
| 223 (ambalaj) yayınlandıktan sonra | 219 | **225** | 174 geri alma en sonda |

Derin numaralar (225–228) ayrılmış, derlenmedi; gerektiğinde o kodla derlenir (`geri2.py`, 9 satır fark).

## 7. Karar için özet

- #401 ve #403: kod ve tam koşu temiz, açık riskleri yalnız gösterim. Sunucu gerektirmez.
- #404: sunucu ve istemci birlikte, bakım penceresi şart. Eski istemci koruması ve sunucu doğrulamaları ölçüldü; iki tablo düzeyi açık
  risk kayıtlı.
- Zincirin Z1'i (satış fişinde gizli ikinci satır → eksi mamul) bu paketlerden bağımsız ve CİDDİ: ayrı iş olarak ele alınmalı.
- 171 sonucu gelmeden canlıdaki geçmiş tutarsızlık hakkında hüküm yok.
