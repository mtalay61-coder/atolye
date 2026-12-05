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
| 1.744.173 | önceki geri dönüş (124 kodu) | **GEÇERSİZ**: 179'dan küçük, uygulama düşük numaraya kendiliğinden dönmez. Yeni geri dönüş **1.744.180** (124 kodu) HAZIRLANMADI |
| 1.744.176 | bu turun ara numarası | ölçümler bu numarayla koşuldu; 176/177 ambalaja ayrıldığı için 179'a taşındı (yalnız `src/015` sürüm satırları değişti) |
| **1.744.179** | **yeni #400 adayı** | 172 + bu turdaki değişiklikler |
| 1.744.181 / 182 | #401 aday / geri dönüş (öneri) | eski 174 / 175; #401 #400'den sonra yayınlanacaksa numarası büyük olmalı |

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
| 5 | 080 ara proses · aynı kesinti / canlı çakışma | İş verirken ana satır yazılamaz | "İş eksik kaydedildi … bir dakika içinde yeniden denenecek" | Fişler ve yeni atama; ara adım açık, bölüm tahakkuku eksik | Onarım listesi (madde 4 ile aynı yol) | **Tahakkuk kaybı → KAPANDI (kod + birim B)**. Uçtan uca ekran sınaması YOK |
| 6 | 2D · kalıcı ret penceresi | Kalıcı ret ile yeniden gönderim turu arasında sekme kapanır | — | Reddedilmeyen değişiklikler gitmemiş olabilir | Açılış 090 tabloyu yazma defterine alır | **Kayıp ihtimali (ms) → KAPANDI** (birim D) |
| 7 | Çakışmadan sonra kalan kayıtlar (A) | Tablo yazmasında bir kayıt çakışır, öteki kayıtların alt kayıtları gitmez | Çakışma bildirimi | Kalanların alt kayıtları gecikir | Aynı tabloya sonraki yazmada ya da açılışta bir kez gider (ön kayıt + uçuş işareti) | **GECİKME** |
| 8 | Satırsız teslim (reçetesiz ara adım, ücretsiz iş) | Satırı olmayan teslim | Olağan | Ana satır (D1 ön kaydıyla korunur) | Kendiliğinden | **GECİKME** (eski yol + D1) |
| 9 | D · yanıt kaybı + kapanış + başka cihaz | Yazma sunucuda işlenir, yanıt kaybolur, kapanır, B yazar | Yanlış "inceleme" | Bizim yazmamız işlenmiş | Şeritte seçim | **UYARI** (yanlış inceleme; kayıp yok) |
| 10 | Zarf maddeleri (zarf çakışması, yarım zarf) ve 081 / 089 eski yolu | Fiş defteri kurulu olmayan sunucu | — | — | — | **ULAŞILAMAZ** canlıda |
| 11 | H · son adımda tamirle `tumuTamam` | Son adım teslimi + tamir açılır | Kart "Tamamlandı", stoğa eklendi görünür | Atamalar, tamir ataması, fişler doğru | Elle (kart) | **YANLIŞ DURUM, ÖNCEDEN VAR**; kayıp / çift / ezme yok. Açık, ayrı karar |
| 12 | Tek sekme kapısının yan etkisi | Uygulama iki sekmede ya da kurulu uygulama + tarayıcıda açılır | İkinci yerde kilit ekranı | — | Ötekini kapatmak | **Davranış değişikliği** (kullanıcının bilmesi gerekir) |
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
cihazlar kendiliğinden geçmez. Tablo #400 179/180, #401 181/182 ve ambalaj için 183+ ile yayın kararıyla birlikte güncellenmeli;
bu turda dokunulmadı (kapsam).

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

main, `surum.json`, yayın, canlı yazma, 163 kurulumu, geçmiş kayıt düzeltmesi yapılmadı; #401'e taşınmadı. Yeni geri dönüş (180)
hazırlanmadı. Madde 5 (080) uçtan uca ekranda sınanmadı.
