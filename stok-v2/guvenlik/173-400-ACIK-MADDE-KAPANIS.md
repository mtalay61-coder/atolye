# 173 · #400 1.744.179 — AÇIK MADDELERİN KAPANIŞI: TEK SEKME, KART ONARIM LİSTESİ, 2D — 5 Aralık 2026

**Durum: yerelde uygulandı ve sınandı. #400 ve #401 TASLAK.** main, `surum.json`, yayın ve canlı kurulum (163 dahil) yapılmadı.
Geçmiş kayıtlar otomatik düzeltilmedi.

Kullanıcı (kelimesi kelimesine): "Yeni kapsam ekleme ve geçen testleri gereksiz tekrarlama. Yayın kararını verebilmemiz için: Açık kalan
her maddeyi somutlaştır: tetikleyen adım, ekranda görülen sonuç, sunucuda kalan kayıtlar ve toparlanma yolu. Veri kaybı, çift kayıt veya
başka cihazın değişikliğini ezme ihtimali varsa kapat; yalnız gecikme/uyarı sorunuysa açıkça ayır. Çok sekmede aynı bekleyen işlemin iki
kez gönderilmesini ve aynı üretime iki sekmeden işlem yapılmasını hedefli testle doğrula. "Üretim durumunu açılışta düzeltme" işleminin
başka cihazın daha yeni değişikliğini ezmediğinin mevcut kanıtını göster. 171 sonucunun proje doğrulamasında proje kimliğiyle birlikte
SAT-1013 ve bağlı üretim kimliğini kontrol et. Yalnız 1 üretim çıkması tek başına yanlış proje kanıtı değildir; teyit edilene kadar
"geçmişte etki yok" deme. … #401'e taşımadan ve yayınlamadan önce #400'ün güvenlik açıklarını kesinleştirelim. Main, surum.json ve canlı
kuruluma dokunma."

## 0 · Sürüm numarası

| Numara | Ne | Not |
|---|---|---|
| 1.744.172 | önceki #400 adayı (commit'li) | yerini 179 aldı; `yap.sh` aynı numarayla üzerine yazmayı engelliyor |
| 1.744.173 | önceki geri dönüş (124 kodu) | **GEÇERSİZ**: 179'dan küçük, uygulama düşük numaraya kendiliğinden dönmez |
| **1.744.180** | **yeni geri dönüş (124 kodu)** | 2. tur (aşağıda §8): derlendi, sha256 `53624c32…9cab`; 179 → 163 geri al → 180 sırası 14/14 (`test/inceleme/sonuc-geri-donus-sirasi-179-180.txt`) |
| 1.744.176 | bu turun ara numarası | ölçümler bu numarayla koşuldu; 176/177 ambalaja ayrıldığı için 179'a taşındı (yalnız `src/015` sürüm satırları değişti) |
| **1.744.179** | **yeni #400 adayı** | 172 + bu turdaki değişiklikler |
| 1.744.181 / 182 | #401 aday / geri dönüş | eski 174 / 175; DERLENMEDİ (#401 179'un kodunu alınca) |
| 1.744.183 / 184, 185 | ambalaj aday / geri dönüş; G2 | 185: 181 yayınlandıktan sonra #400'ün tam geri dönüşü gerekirse (124 kodu). Tablo: `167-YAYIN-SIRASI.md` yedinci düzen, `test/birim-surum-sirasi.js` |

## 1 · Yapılan değişiklik (src/)

| Dosya | Değişiklik | Kapattığı madde |
|---|---|---|
| `099-sekme-kapisi.jsx` (yeni), `100-app.jsx` | **Tek sekme kapısı.** Uygulama aynı tarayıcıda aynı anda tek sekmede çalışır (`navigator.locks`; sekme kapanınca ya da çökünce tarayıcı kilidi bırakır). İkinci sekme uygulamayı hiç başlatmaz (yükleme, yoklama, gönderim yok); "Uygulama başka bir sekmede açık" ekranı; öteki kapanınca kendiliğinden açılır. "Burada devam et" düğmesi bilerek yok | Ç3 (kayıp), Ç1 |
| `025-veri-fark.jsx`, `079-uretim-teslim.jsx` | **Ana satır onarım listesi** (`bekleyen:anaSatirOnarim`). Fiş kesilir kesilmez teslimin kart etkisi kalıcı yazılır; ana satır yazılınca ya da sunucuda etki görülünce silinir. Açılışta (8 sn) ve dakikada bir, üretimin bekleyen yazması kalmamışsa sunucu kaydı okunur, etki yoksa **sunucunun güncel kaydına** uygulanıp sürüm koşuluyla yazılır. Başarı sunucudan yeniden okunarak doğrulanır. Kayıt incelemedeyse bekler. 10 başarısız turdan sonra "Teslim eksik" iletisiyle bırakılır | Ç4 / M (kalıcı yanlış durum) |
| `080-proses-ver.jsx` | Ara proses kart etkisi (ara adım "tamamlandı", bölüm tahakkuku) aynı listeye (`araProsesAnaSatiriniUygula`, saf) | 080 eşi |
| `040-esitle.jsx` | Kalıcı retle düşen yazmada uçuş işareti kalır | 2D |
| `032-firma.jsx`, `060-depo.jsx` | `bekleyen:ucusta`, `bekleyen:yazim`, `bekleyen:anaSatirOnarim` firmaya özel anahtarlar listesinde (172'den kalan eksik) | firma değişiminde karışma |

## 2 · Hedefli sınamalar (gerçek ekran + PG, fiş defteri yolu)

Önce = 1.744.172 kodu, sonra = 179 kodu (176 numarasıyla koşuldu). Kanıtlar: `test/inceleme/ONCE-sonuc-ekran-cok-sekme-C{1..4}-1.744.172.txt`,
`test/inceleme/SONRA-sonuc-ekran-cok-sekme-C{1,3,4}-1.744.176-numarasiyla.txt`. Betik: `test/inceleme/ekran-yanit-kaybi.js Ç1|Ç2|Ç3|Ç4`.

| Senaryo | Önce (172) | Sonra (179) |
|---|---|---|
| **Ç1** · A teslim eder, ana satır ağsızken düşer; aynı tarayıcıda B açılır; ağ gelir | Ana satır **bir kez** işlendi, B açılışta aynı bekleyeni idempotent yeniden gönderdi; çift hareket yok | B **kilit ekranında**, hiç istek atmadı. A ağ gelince gönderdi (Tamamlandı, sürüm 2, 5 hareket). A kapanınca B açıldı, gönderecek bir şey yoktu |
| **Ç2** · A ve B aynı işi aynı anda okutur; ardından bayat ekranla ikinci iş | Sunucu KR030: ikinci teslim reddedildi, "TESLİM KAYDEDİLMEDİ … İş elinizde açık"; her iş tek fiş, 5 hareket | **Tekrar koşulmadı** (yeni kapsam değil): aynı tarayıcıda artık mümkün değil. İki cihaz arasında sunucu kuralı aynen geçerli |
| **Ç3** · A'nın ana satırı yoldayken B başka işi teslim eder; A kapanır | **VERİ KAYBI:** B'nin başarılı yazması A'nın ön kaydını sildi; K1 sunucuda kalıcı "Kesim / adım açık" (fiş, 5 hareket, işçilik, atama var) | B'de barkod kutusu yok, istek yok. A kapanınca B kilidi aldı: ana satır (sürüm 1→2) + `alt_yaz` gitti → K1 Tamamlandı, 5 hareket, onarım listesi ve defter boş |
| **Ç4** · M kesintisi + kapalıyken başka cihaz aynı kartı değiştirir (not, sürüm +1) | **Ezme yok** (ama kart kalıcı yanlış): açılışta `PATCH … surum=eq.1` sunucuda sürüm 2 → 0 satır; kayıt incelemeye; "B cihazı notu" korundu. Kart kalıcı "Kesim / adım açık"; yeniden okutma "dağıtılacak iş kalmamış" | Aynı ezmeme. Onarım kayıt incelemedeyken **yazmadı** (ilk ölçümde inceleme yüzünden sahte "tamamlandı" yazıyordu; düzeltildi). Kullanıcı şeritte "Yerel hâli bırak, sunucudakini al" dedi → `PATCH … surum=eq.2` → sürüm 3, **not korundu**, K1 Tamamlandı, liste boş |

Birim: `test/birim-onarim-listesi.js` 14/14 (liste, ara proses etkisi + not korunumu + çift tahakkuk yok, teslim etkisi, 2D);
`birim-on-kayit` tamam. Tam koşu: §5.

## 3 · "Açılışta düzeltme" başka cihazın yeni değişikliğini ezmiyor — kanıt

1. **Önce (172) Ç4:** yeniden açılıştaki tek yazma `PATCH uretim hedef=th-k1 koşul surum=1` idi. Sunucu sürüm 2'deydi (B yazmıştı):
   koşul tutmadı, 0 satır; sunucu satırı `{"surum":2,"not_metni":"B cihazı notu (kapalıyken)","yz":"yz-cihazB"}` olarak kaldı (Ç42, Ç43, Ç44).
2. **Sonra (179) Ç4:** onarım sunucunun güncel kaydını (sürüm 2, B'nin notu) okudu ve teslim etkisini onun üzerine uyguladı. Yazma
   `koşul surum=2`. Sonuç `{"surum":3,"not_metni":"B cihazı notu (kapalıyken)"}`. Arada üçüncü bir yazan olsaydı koşul tutmazdı: yine
   çakışır, sonraki turda yeniden okunur.
3. **Kod:** 079 `uretimAnaSatiriniYenidenUygula`, sunucudan okuyup hedefi `teslimAnaSatiriniUygula(sunucuKaydi)` ile kurar. Taban ve
   sürüm aynı sunucu okumasından gelir (`fisKesTabaniKur`, `kayitSurumunuYukle`). Yalnız ana satır farkı gider; incelemedeki kayıt
   yazılmaz. Birim C, B'nin alanının korunduğunu ve ikinci uygulamanın yazma üretmediğini sınıyor.

## 4 · Açık maddeler: kesin sınıflama

**Sınıf:** KAYIP / ÇİFT / EZME → kapatıldı. GECİKME / UYARI → ayrıca listelendi. ULAŞILAMAZ → canlıdaki fiş defteri yolunda
çalışmayan kod (171 canlı: `fis_kes` var ve çalıştırılabilir; 078 `fisDefteriTeslimEngeli` doğruluyor).

| # | Madde | Tetikleyen adım | Ekranda | Sunucuda kalan | Toparlanma | Sınıf / durum |
|---|---|---|---|---|---|---|
| 1 | Ç3 · çok sekme | İki sekme; A'nın yazması yoldayken B aynı tabloya yazar; A kapanır | (172) hiçbir uyarı yok | Fiş, hareket, atama, işçilik var; kart "Kesim / adım açık" | (172) yok | **KAYIP → KAPANDI** (tek sekme kapısı; Ç3 sonra) |
| 2 | Ç1 · aynı bekleyen iki sekmeden | A'nın bekleyeni varken B açılır | (172) A'da eski "Cihazda bekliyor" günlüğü | Ana satır bir kez | — | Çift yoktu (idempotent). 179'da B hiç göndermiyor |
| 3 | Ç2 · aynı üretime iki yerden | İki cihaz (ya da 172'de iki sekme) aynı işi okutur | İkincisi "TESLİM KAYDEDİLMEDİ … İş elinizde açık" | Tek fiş, tek hareket takımı | Gerek yok | **Çift yok** (sunucu KR030) |
| 4 | Ç4 / M · ana satır yoldayken kapanış + arada başka cihaz | Teslim → sayfa kapanır → B kartı değiştirir → açılış | Şerit "İnceleme gerekiyor … Üretim"; kart açık görünür | Fiş, hareket, atama, işçilik; kart "Kesim", B'nin notu | Şeritte "Yerel hâli bırak, sunucudakini al" → bir dakika içinde kart tamamlanır, not korunur | Ezme yoktu. **Kalıcı yanlış durum → KAPANDI**, ama kullanıcının incelemede seçim yapması gerekir: **UYARI** |
| 5 | 080 ara proses · aynı kesinti / canlı çakışma | İş verirken ana satır yazılamaz | "İş eksik kaydedildi … bir dakika içinde yeniden denenecek" | Fişler ve yeni atama; ara adım açık, bölüm tahakkuku eksik | Onarım listesi (madde 4 ile aynı yol) | **Tahakkuk kaybı → KAPANDI** (kod + birim B + 2. turda gerçek PG + ekran, §8.1: Ç5–Ç7). Kalan iki madde: 14 ve 15 |
| 6 | 2D · kalıcı ret penceresi | Kalıcı ret ile yeniden gönderim turu arasında sekme kapanır | — | Reddedilmeyen değişiklikler gitmemiş olabilir | Açılış 090 tabloyu yazma defterine alır | **Kayıp ihtimali (ms) → KAPANDI** (birim D) |
| 7 | Çakışmadan sonra kalan kayıtlar (A) | Tablo yazmasında bir kayıt çakışır, öteki kayıtların alt kayıtları gitmez | Çakışma bildirimi | Kalanların alt kayıtları gecikir | Aynı tabloya sonraki yazmada ya da açılışta bir kez gider (ön kayıt + uçuş işareti) | **GECİKME** |
| 8 | Satırsız teslim (reçetesiz ara adım, ücretsiz iş) | Satırı olmayan teslim | Olağan | Ana satır (D1 ön kaydıyla korunur) | Kendiliğinden | **GECİKME** (eski yol + D1) |
| 9 | D · yanıt kaybı + kapanış + başka cihaz | Yazma sunucuda işlenir, yanıt kaybolur, kapanır, B yazar | Yanlış "inceleme" | Bizim yazmamız işlenmiş | Şeritte seçim | **UYARI** (yanlış inceleme; kayıp yok) |
| 10 | Zarf maddeleri (zarf çakışması, yarım zarf) ve 081 / 089 eski yolu | Fiş defteri kurulu olmayan sunucu | — | — | — | **ULAŞILAMAZ** canlıda |
| 11 | H · son adımda tamirle `tumuTamam` | Son adım teslimi + tamir açılır | Kart "Tamamlandı", stoğa eklendi görünür | Atamalar, tamir ataması, fişler doğru | Elle (kart) | **YANLIŞ DURUM, ÖNCEDEN VAR**; kayıp / çift / ezme yok. Açık, ayrı karar |
| 12 | Tek sekme kapısının yan etkisi | Uygulama iki sekmede ya da kurulu uygulama + tarayıcıda açılır | İkinci yerde kilit ekranı | — | Ötekini kapatmak | **Davranış değişikliği** (kullanıcının bilmesi gerekir) |
| 14 | Ç7 · fişli ara proses + kapalıyken başka cihaz + "Yerel hâli bırak" | §8.1 Ç7 | Kart doğru: "Saya 8 / 8 adet dağıtıldı", Yıkama Tamamlandı | Saya adımının ana satırdaki `verildiMi` işareti `false` kalır (atama sunucuda var) | — (öneri hazır, uygulanmadı: §8.1) | **GÖRÜNÜM**: yalnız Üretim › proses özetindeki "verilmemiş" sayısı 1 fazla. Kayıp / çift / ezme yok; dağıtılacak adet atamalardan hesaplandığı için yeniden verilemez |
| 15 | Ç8 · satırsız ara proses (eski yol) + kapalıyken başka cihaz | §8.1 Ç8 | Şerit "İnceleme gerekiyor … başkasının değişikliğinin üzerine yazılmadı" | Hiçbir şey: atama, tahakkuk, ara adım işareti gitmedi; başka cihazın notu duruyor | "Yeniden dene" yine çakışır. "Yerel hâli bırak" → yerel hâl `inceleme-yedek:…` kopyasına yazılır, kart sunucudaki hâle döner ("Saya verilmedi"); iş yeniden verilir | **UYARI** (yarım kayıt yok; kullanıcının işi yeniden vermesi gerekir). 172 / 124'te de aynı (satırsız yol bu turda değişmedi) |
| 13 | Onarım 10 denemede yazamaz (ör. kayıt sürekli çakışıyor) | — | "Teslim eksik … kartı kontrol edin — yeniden okutmayın" | Fiş, hareket, atama | Elle kart | **UYARI** (sessiz değil) |

## 5 · Tam koşu (179 kodu)

`./test/kosu.sh` (KOSU_IS=6, 176 numarasıyla, kod 179 ile aynı): birimler tamam (`birim-onarim-listesi` 14/14 ayrıca koşuldu ve
listeye eklendi). Paralelde iki senaryo HATALI çıktı: `cari-ozel-tip` (form açılmadan seçici okundu) ve `barkod-otomatik`
(`[data-barkod-tamamla]` 30 sn'de çıkmadı). İkisi de tek başına koşuldu → **AYNI** (çıkış 0). Bilinen paralel oynaklık sınıfı (CLAUDE.md);
ikinci sekme açmıyorlar, tek sekme kapısıyla ilgisi yok. Diğer bütün senaryolar AYNI. Günlük: oturum çalışma alanı `kosu176.log`.

179 derlemesi: `./yap.sh` → tüm denetimler temiz; `atolye-erp-v1.744.179.html`
sha256 `6b0d67ff8933a2c02e78248e0b7c7e355276c85d501e6d8803433589bccb5738` (yalnız bu dalda; `surum.json` ona yönlenmiyor).

**Yayın sırası notu (açık, karar gerekiyor):** `test/birim-surum-sirasi.js` / `167-YAYIN-SIRASI.md` hâlâ 172 düzenini gösteriyor
(#400 172/173, #401 174/175, ambalaj 176/177). #400 179 ile yayınlanırsa ambalajın 176/177'si ondan DÜŞÜK kalır → ambalaj yayınında
cihazlar kendiliğinden geçmez. → **2. turda güncellendi** (§8.3).

## 6 · Geçmiş etki (171): teyit bekliyor

171 sorgusuna `0 PROJE` bölümü eklendi (dördüncü sürüm; `$$` dışında `$` yok; yerel PG'de iki durumda sınandı). Kullanıcının
çalıştırıp karşılaştıracağı:
- **Proje kimliği SQL'den okunamaz.** SQL Editor adresindeki `/project/<ref>` ile uygulamanın bağlandığı adres karşılaştırılır
  (varsayılan `src/030-supabase.jsx:27`, firma kodu kullanılıyorsa uygulamanın Ayarlar › Firma ekranındaki adres).
- `0 PROJE` satırları: SAT-1013 siparişinin kimliği, SAT-1013'e bağlı üretim(ler)in kimliği (`rezervasyon_siparis_id`), üretim 10033,
  taranan üretimlerin listesi (en çok 5 ise) ve sipariş / üretim / `uretim_id`'li fiş sayıları.
- Teyit olmadan **"geçmişte etki yok" denmez**. Tek üretim çıkması tek başına yanlış projeyi kanıtlamaz; kimlikler eşleşirse sonuç
  canlı için geçerli sayılır.

## 7 · Yapılmayanlar

main, `surum.json`, yayın, canlı yazma, 163 kurulumu, geçmiş kayıt düzeltmesi yapılmadı; #401'e taşınmadı. (2. turda 180 hazırlandı ve
madde 5 uçtan uca sınandı: §8.)

## 8 · 2. tur (5 Aralık akşam): ara proses uçtan uca, tek sekme kilidi, yayın tablosu, tam koşu

Kullanıcı (kelimesi kelimesine): "Yeni kapsam ekleme. Mevcut düzeltmeyi tamamla: Ara proses kesintisi ve toparlanmasını gerçek PostgreSQL +
ekranla uçtan uca sına; atama, üretim durumu ve işçilik tahakkukunu birlikte doğrula. Tek sekme kilidini hedefli sına: eşzamanlı açılış,
sekmenin çökmesi, normal kapanış ve kilidin diğer sekmeye geçmesi. Kilidin aynı tarayıcı profiliyle sınırlı olup olmadığını açıkça yaz;
farklı cihazların çalışması korunmalı. Son kodla tam koşuyu tamamla. Paralel zamanlama hataları varsa nedenini kanıtla; genel sonucu ve
ayrı tekrarları birbirinden ayır. Yayın tablosunu şimdi güncelle ve 180 geri dönüşünü hazırla. … 171 proje teyidi gelene kadar geçmiş etki
hakkında kesin sonuç yazma. Main, surum.json, canlı kurulum ve yayın yapılmasın."

**src/ değişmedi** (179'un kodu ve sha256'sı aynı). Değişen yalnız testler, test yardımcısı (`test/ekran/ortak-ekran.js`: isteğe bağlı
`adres`), sürüm tablosu ve belgeler.

### 8.1 Ara proses kesintisi — gerçek PG + ekran (Ç5–Ç8)

Betik: `test/inceleme/ekran-yanit-kaybi.js Ç5|Ç6|Ç7|Ç8` (yerel PG, R18 + 179 istemci, fiş defteri yolu). Kurulum: üretim AP1 (8 çift),
Kesim teslim edilmiş, sırada **Yıkama** (ara proses, bölüm "Yıkamahane", 4 ₺/çift → bölüm tahakkuku 32 ₺) ve Saya. Kullanıcı Saya'yı ustaya
**İşi Ver** ile verir; Yıkama kendiliğinden tamamlanır. Üretimin ana satırı (`PATCH uretim`) ağda asılı kalırken tarayıcı kapatılır,
(Ç7/Ç8'de) kapalıyken başka cihaz aynı üretim satırına not yazar (sürüm 1 → 2), sonra aynı cihaz yeniden açılır. Her adımda sunucudan
birlikte okunan: adımların tamamlandı / verildi işaretleri, bölüm tahakkuku (adet, tutar, fiş), atamalar, fiş, cari ve stok hareketleri.

| Senaryo | Kapanışta sunucu | Açılış + 85 sn | Sonuç | Kanıt |
|---|---|---|---|---|
| **Ç5** satırsız (reçetesiz → eski yol: ana satır, ardından `alt_yaz` atama) · başka cihaz yok | Hiçbir şey yazılmamış (D1 ön kaydı yerelde) | `PATCH uretim` 200 + `alt_yaz` atama. Yıkama tamam/verildi, Saya verildi, tahakkuk **1 × 32 ₺**, tek Saya ataması, fiş / cari / stok 0 | **5/5** | `sonuc-ara-proses-C5-satirsiz-1.744.179.txt` |
| **Ç6** fişli (KOLI reçetede Yıkama'da düşer → `fis_kes`) · başka cihaz yok | ÜRT fişi 1, Saya ataması, 4 stok hareketi; Yıkama açık, tahakkuk 0 | `PATCH uretim` 200 (onarım listesi silindi). Yıkama tamam/verildi, Saya verildi, tahakkuk **1 × 32 ₺** fişe bağlı, atama tek, fiş tek, stok hareketi **4 (kapanıştakiyle aynı, çift yok)** | **5/5** (ilk koşudaki tek ✗ testin eski beklentisiydi: "stok hareketi 1"; KOLI dört bedende 4 hareket → beklenti "kapanıştakiyle aynı") | `sonuc-ara-proses-C6-fisli-1.744.179.txt` |
| **Ç7** fişli + kapalıyken başka cihaz | Ç6 ile aynı | Açılış yazması `koşul surum=1` → sunucu 2: **ezilmedi**, kayıt incelemede, onarım bekledi (yazmadı). "Yerel hâli bırak" → onarım sunucunun güncel kaydına uyguladı: sürüm 3, Yıkama tamam/verildi, tahakkuk **1 × 32 ₺** fişe bağlı, **başka cihazın notu korundu**, atama / fiş / stok (4) kapanıştakiyle aynı, listeler boş | **6/6** — bilinen hâl olarak denetlenir: madde 14, Saya'nın ana satırdaki `verildiMi` işareti `false` | `sonuc-ara-proses-C7-fisli-baska-cihaz-https-1.744.179.txt` |
| **Ç8** satırsız + kapalıyken başka cihaz | Hiçbir şey yazılmamış | Açılış yazması çakıştı (ezme yok). "Yerel hâli bırak" → hiçbir şey gönderilmedi: atama yok, tahakkuk yok, Yıkama açık; not korundu; yerel hâl `inceleme-yedek:uretim:th-ap1:…` anahtarında | **6/6** — ölçülen davranış denetlenir (madde 15, UYARI): ara adım açık, tahakkuk / atama / fiş / stok 0, not korundu, yerel hâl inceleme yedeğinde, listeler boş | `sonuc-ara-proses-C8-satirsiz-baska-cihaz-https-1.744.179.txt` |

**Test ortamı bulgusu (uygulama hatası değil):** Ç7'nin ilk koşusu tahakkuk kaybı gösterdi. İz
(`sonuc-ara-proses-C7-file-kok-izi-1.744.179.txt`): "bırak + 0,4 sn: onarım VAR" → yeniden yüklemeden sonra yerel depoda yalnız
`atolye:oturum, firma:secim` kalmış. Test sayfası `file://` kökenindeydi; Chromium bu kökende yeniden yüklemede yerel depo yazmalarını
düşürebiliyor (`test/ortak.js` 17 Kasım notu: 55 koşuda 9 kayıp, https'te 110'da 0). Gerçek uygulama https'ten açılıyor. Ç5–Ç8'in "sade"
oturumları artık https test kökeninden açılır; Ç7 https'te yeniden koşuldu: yeniden yüklemeden sonra `bekleyen:anaSatirOnarim` duruyor ve
tahakkuk geldi. Son koşu: Ç6 / Ç7 / Ç8 https kökeninde, son test koduyla; Ç5 file:// kökeninde (yeniden yükleme yok, sonuç etkilenmez).

**Madde 14 için hazır öneri (uygulanmadı):** onarım girdisine iş verilen adımın adı (`verilenler`) eklenir; `araProsesAnaSatiriniUygula`
o adımın `verildiMi` işaretini de kurar. Yaklaşık 6 satır, 080. Uygulanırsa src değişir → 179'un sha256'sı değişir, aday numarası
yeniden düşünülmeli. Etkisi yalnız proses özetinde sayım olduğu için bu turda 179'a girmedi; karar kullanıcının.

### 8.2 Tek sekme kilidi — hedefli ekran sınaması (17/17)

Betik: `test/inceleme/ekran-sekme-kilidi.js`, https test kökeni (gerçek uygulama gibi), Chromium. Kanıt: `sonuc-ekran-sekme-kilidi-1.744.179.txt`.

| # | Durum | Ölçülen |
|---|---|---|
| 1 | Tek sekme | Açılır; kilit `atolye-erp-tek-sekme` tutuluyor |
| 2 | **Eşzamanlı açılış**: aynı profilde iki sekme aynı anda, 10 tekrar | Her tekrarda tam olarak biri açık, öteki kilit ekranında (ikisi birden açık: 0) |
| 3 | **Normal kapanış** | Kilitli B'de uygulama hiç başlamadı (giriş / menü yok, yerel depo okunmadı). A kapanınca B **126 ms** sonra kendiliğinden açıldı |
| 4 | **Sekmenin çökmesi** (oluşturucu süreci çöker, `Page.crash`) | Tarayıcı kilidi kendisi bıraktı, B **176 ms** sonra açıldı; bayat kilit kalmadı |
| 5 | **Kilidin devri**, üç sekme | A kapanınca bekleyenlerden yalnız biri (önce bekleyen B) açıldı; o da kapanınca sonuncusu |
| 6 | Tutan sekme yenilenirken (F5) başka sekme bekliyor | Kilit bekleyen B'ye geçti, yenilenen A kilit ekranında; iki sekme birden açık olmadı; B kapanınca A açıldı |
| 7 | Tek sekmede 3 yenileme | Açık (kendi eski kilidine takılmadı) |
| 8 | **Profil kapsamı** | Aynı tarayıcıda iki ayrı profil: ikisi de açık. Profil 1'de ikinci sekme kilitli, profil 2 etkilenmedi. Ayrı tarayıcı süreci (başka cihaz yerine): açık |
| 9 | Kilit servisi olmayan tarayıcı | Kapı açık (eski davranış; uygulama durmaz) |

**Kilidin kapsamı (açıkça):** `navigator.locks` kilidi **adres kökeni + tarayıcı profili** başınadır.
- **Paylaşanlar** (aynı anda yalnız biri çalışır): aynı tarayıcı profilindeki sekmeler ve pencereler, o profilden kurulmuş uygulama (PWA).
- **Paylaşmayanlar** (birbirini kilitlemez): başka tarayıcı profili, gizli pencere, başka tarayıcı (Chrome ↔ Edge ↔ Safari), **başka
  cihaz**. Farklı cihazların aynı anda çalışması korunur. Aralarındaki güvenlik sunucudadır (sürüm koşullu yazma, KR030 çift teslim
  reddi, `fis_kes` tek işlem) ve kilitten bağımsızdır.
- Yan etki: aynı profilde ikinci sekme açan kullanıcı "Uygulama başka bir sekmede açık" ekranını görür (madde 12).

### 8.3 Yayın tablosu ve 180 geri dönüşü

`167-YAYIN-SIRASI.md` **yedinci düzen** (geçerli) ve `test/birim-surum-sirasi.js` güncellendi (denetim sonucu 0):

| Sıra | İş | Aday | Geri dönüş (kodu) |
|---|---|---|---|
| 1 | #400 | **1.744.179** `6b0d67ff…5738` | **1.744.180** `53624c32…9cab` (124 kodu; yerelde derlendi, 124'ten farkı yalnız sürüm satırları). Sıra: 179 → 163 geri al → `surum.json` → 180; sınama 14/14 |
| 2 | #401 | 1.744.181 (derlenmedi) | 1.744.182 (179 kodu; #400 main'e girince) |
| 3 | Ambalaj | 1.744.183 | 1.744.184 (181 kodu) |
| — | G2 | 1.744.185: 181 yayınlandıktan sonra #400'ün tam geri dönüşü (124 kodu). 181 / 182'yi açmış cihaz 180'e geçmez | |

Terk edilen (yayınlanmaz): 129–178; bu düzende 172–178. 180 HTML'i bu dalda; `surum.json` ona yönlenmiyor.

### 8.4 Tam koşu (179 kodu) — genel sonuç ve ayrı tekrarlar

**Genel sonuç (son test koduyla, 2. tam koşu):** `KOSU_IS=6 ./test/kosu.sh` → **276 / 276 senaryo AYNI**, birimler temiz
(`birim-surum-sirasi` 0 kaldı, `birim-onarim-listesi` 14/14), çıkış 0. Makine 4 çekirdek; 6 paralel iş.

**1. tam koşu (aynı src, test yardımcısı düzeltilmeden önce):** 271 AYNI, 3 FARKLI (`tanim-is-sirasi`, `cevrimdisi-kilit`,
`site-yonetim-yetki`), 2 HATALI (`cari-ozel-tip`, `odeme-tahsilat`). Ayrı tekrarlar ve neden:

| Senaryo | 1. koşu (paralel) | Tek başına, düzeltmeden önce | Neden | Düzeltmeden sonra tek başına |
|---|---|---|---|---|
| `cari-ozel-tip` | HATALI (`l.querySelector` tanımsız: form açılmadı) | 179: önce **1/4**, ardından 179 ile 124 sırayla: **6/8** · 124 kodu (180 HTML'inin kodu): **10/10** | **Kanıtlandı, test yarışı:** tek sekme kapısı (`099` satır 64) kilidi sorarken birkaç ms `null` çizer. `test/ortak.js` `uygulamaAc` yalnız "gövdede 'Yükleniyor' yok" diye bekliyordu; boş gövde bu koşulu hemen sağladı. Düşen koşuların izinde tıklama anında "Cari Ekle" düğmesi **yoktu** (`tık: false`), geçenlerde vardı. 124'te kapı yok → yarış yok | **10/10** |
| `odeme-tahsilat` | HATALI ("Menüde 'Ödeme & Tahsilat' yok") | 2/2 | Hata metni aynı yarışı gösteriyor (menü daha çizilmemiş) | 5/5 |
| `cevrimdisi-kilit` | FARKLI (`offlineSonra` false) | 1/2 | Aynı yarış olası (açılışa göre zamanlanan ölçüm); tek tek kanıtlanmadı | 5/5 |
| `site-yonetim-yetki` | FARKLI (`tazelemeIstendi` false) | 1/2 | Aynı yarış olası; tek tek kanıtlanmadı | 5/5 |
| `tanim-is-sirasi` | FARKLI (günlükte "tanımlar sunucudan okunamadı" satırı yok) | 2/2 | Paralel yükte zamanlama; tek başına hiç düşmedi | 5/5 |

**Düzeltme (yalnız test):** `test/ortak.js` `uygulamaAc` artık gövdede metin de bekler (boş sayfa "yüklendi" sayılmaz). Kullanıcı
etkisi yok: gerçek uygulamada kilit yanıtı ms düzeyinde; ilk çizim birkaç ms boş kalır. Ham çıktılar oturum çalışma alanında
(`kosu179.log`, `kosu179b.log`, `kosu179-ham/`).

## 9 · 3. tur (6 Aralık): madde 14 düzeltildi, madde 15 metni ve "Yeniden dene", numaralar 186 / 187

Kullanıcı (kelimesi kelimesine): "Madde 14’ü düzelt; aynı kesinti ve başka cihaz senaryosunda proses özeti, atama ve tahakkukun birlikte
doğru olduğunu doğrula. Madde 15’te gerçek çakışmanın durması kabul edilebilir; kullanıcıya aynı denemenin neden geçmeyeceği ve “Yerel hâli
bırak” işleminin sonucu açık yazsın. Sonra aday ve geri dönüş numaralarını birlikte güncelle. 181/182 ve diğer hazırlık numaralarıyla
çakışma bırakma. Son kodla temiz tam koşuyu tamamla; yalnız değişen alanı yeniden incelet. … 171’in proje teyidi beklediğini koru. Yeni
özellik ekleme; main, surum.json, canlı kurulum ve yayın yapma."

### 9.1 Değişiklik (src/)

- **Madde 14 — `src/080-proses-ver.jsx` `araProsesAnaSatiriniUygula`:** onarım girdisi artık `verilenler` taşır (bu iş vermede
  `verildiMi` false → true olan asıl adımlar, `araProsesSunucuyaKes`). Onarım bu adıma "verildi"yi **körü körüne yazmaz**: sunucunun
  güncel kaydındaki atamalarla, iş vermenin kendi hesabıyla aynı biçimde (`adimBedenDurumu` + `oncekiAdimdanMevcutBedenler`, 080
  `hepsiDagitildi`) bütün bedenlerde kalan 0 ise kurar. Atama sunucuda yoksa (iş geri alınmış) ya da eksikse işarete dokunulmaz; zaten
  verilmiş / tamamlanmış adım ve ara adım dışarıda; değişiklik yoksa kaydın kendisi döner (yazma yok). İlk sürüm (yalnız `verilenler`
  listesine bakan) bağımsız incelemede "atama başka cihazda geri alınmışsa verildi ezilir" bulgusuyla düzeltildi.
- **Madde 15 — `src/100-app.jsx` inceleme şeridi, yalnız `kod === "SURUM"`:**
  - **"Yeniden dene" bu satırda yok.** Ölçüldü (186'nın ilk derlemesi, Ç7 / Ç8): basılınca hiçbir istek gitmedi, şerit kalktı ve yerel
    değişiklik **yedeksiz düştü** (çakışan kayıt bekleyen defterde değil; yeniden gönderimde gidecek fark yok). Aynı deneme, kaydın eski
    sürümüyle gittiği ve sürüm bilerek tazelenmediği (ezmeme kuralı) için hiçbir zaman geçemez.
  - Açıklama: neden geçmez (başkasının değişikliğinin üzerine yazılmaz), "Yerel hâli bırak"ın sonucu (bu cihazdaki değişiklik uygulanmaz;
    yerel kopya varsa günlüğe saklanır, yoksa "bulunamadı" yazar; kayıt sunucudaki hâliyle açılır), "Bıraktıktan sonra": üretimde fişi
    kesilmiş teslim / iş vermenin kart etkisi kendiliğinden işlenir, sunucuya hiç ulaşmamış iş verme yeniden verilir; öteki tablolarda
    "sunucudaki hâli kontrol edin, yoksa yeniden girin". Yönetici olmayan kullanıcıya: "bu kayıt yalnız bu cihazda bekliyor, bırakmak için
    bu cihazda Yönetici olarak giriş yapılmalı".
  - Onay penceresi ek olarak: "bu tabloda bu cihazda gönderilmeyi bekleyen başka değişiklik kaldıysa o da bırakılır"
    (`bekleyenKayitTemizle(tablo)` tablonun bütün defterini siler — kapsam açık yazıldı, davranış değiştirilmedi).
  - SURUM dışı kodlarda (kural reddi, kimlik reddi) düğmeler ve metin aynı; yalnız onaydaki kopya cümlesi `v.kayit` boşsa "bulunamadı" der.

### 9.2 Sınamalar (son kod, 186 sha256 `1f16c7da…dfca`)

| Sınama | Sonuç |
|---|---|
| `test/birim-onarim-listesi.js` | **20 / 20** (yeni: verilenler ile Saya verildi, tekrar = aynı kayıt, eski girdi dokunmaz, tamamlanmış adım, atama yok → kurulmaz, atama eksik 3/5 → kurulmaz) |
| Ç5 satırsız (PG + ekran) | **6 / 6** |
| Ç6 fişli | **6 / 6** |
| Ç7 fişli + başka cihaz | **10 / 10** — şerit metni, "Yeniden dene" yok, onay metni (tablo geneli dahil); bırak + 80 sn: Yıkama tamam, **Saya verildi**, tahakkuk **1 × 32 ₺** fişe bağlı, **tek** Saya ataması, fiş 1, cari 0, stok hareketi 4 (çift yok), başka cihazın notu korundu, defterler boş, **ekran proses özeti Saya "Verildi" = 1 = sunucudaki atamalı üretim sayısı** |
| Ç8 satırsız + başka cihaz | **10 / 10** — iş tümüyle bırakıldı (yarım kayıt yok), tahakkuk / atama / fiş / cari / stok 0, not korundu, yerel hâl inceleme yedeğinde, özet 0 = 0 |
| Geri dönüş sırası 186 → 163 geri al → 187 | **14 / 14** (`test/inceleme/sonuc-geri-donus-sirasi-186-187.txt`) |
| `birim-surum-sirasi` | **0 kaldı** (sekizinci düzen) |
| `./yap.sh` | tüm denetimler temiz, derleme OK |
| Tam koşu `KOSU_IS=6 ./test/kosu.sh` | **276 / 276 AYNI**, 0 FARKLI, 0 HATALI, birimlerde ✗ yok, ayrı tekrar gerekmedi |

Ham çıktılar `test/inceleme/sonuc-ara-proses-C{5..8}-*-1.744.186.txt` (yollar `<agac>` / `<calisma>` ile temizlendi).

### 9.3 Bağımsız inceleme (yalnız değişen alan)

İki tur. 1. tur (ilk 080 sürümü + metin): atama geri alınmışsa verildi ezilmesi (yüksek → 080 atamaya dayalı yapıldı), metin bulguları
(“Bıraktıktan sonra”, “kapalıyken” yumuşatma, tablo geneli bırakma, üretim dışı yönlendirme, Yönetici olmayan kullanıcı) → uygulandı;
yeniden okuma yarışı (en çok 10 tur) → önceden var olan sınıf, sınırlama olarak yazıldı. 2. tur (son fark): **yüksek / orta bulgu yok**;
hesap iş vermeyle tutarlı, JSX dengeli, SURUM dışı davranış aynı, tablo geneli metni gerçek kapsamla uyumlu. İki düşük metin bulgusu
(Yönetici kararının başka cihazdan verilemeyeceği; kopyanın her durumda saklanmadığı) uygulandı, ardından yeniden derlenip Ç5–Ç8 ve tam
koşu bu son kodla koşuldu.

### 9.4 Numaralar (sekizinci düzen — 167)

| İş | Aday | Geri dönüş |
|---|---|---|
| #400 | **1.744.186** | **1.744.187** (124 kodu) |
| #401 | 1.744.188 | 1.744.189 (186 kodu) |
| Ambalaj | 1.744.190 | 1.744.191 (188 kodu) |
| G2 | 1.744.192 | — |

129–185 terk (179 / 180 / 181 / 182 dahil; 179 / 180 ve öteki ara HTML'ler birleşmeden önce daldan çıkarıldı, yalnız git geçmişinde durur). Çakışma yok
(`birim-surum-sirasi`: 179–185 → 186 geçişi dahil).

### 9.5 Bilinen sınırlamalar

1. Onarımda sunucudan yeniden okuma ile yazma arasında başka cihaz yazarsa tur boşa gider; en çok 10 tur, sonra "Teslim eksik" (önceden var).
2. "Yerel hâli bırak" tablonun bütün bekleyen defterini temizler (metinde yazıyor; davranış değişmedi).
3. "Kısa süre içinde": onarım ilk turu 8 sn, sonra 60 sn'de bir — süre yaklaşık.
4. Satırsız yolda (sunucuya hiç ulaşmamış iş verme) iş kartta görünmez, yeniden verilmesi gerekir (Ç8; kayıp değil, hiç yazılmamış).
5. Sürüm çakışmasında yerel kopya yalnız `v.kayit` doluysa saklanır; değilse metin bunu söyler.
6. Madde 11 (H) önceden var, değişmedi. Tek sekme kilidi davranış değişikliği (179'dan beri) sürüyor.
7. **171 proje teyidi hâlâ bekliyor**: teyit gelene dek geçmiş etki hakkında kesin sonuç yazılmaz.

main, `surum.json`, canlı kurulum, 163 ve yayın YOK; PR taslak.
