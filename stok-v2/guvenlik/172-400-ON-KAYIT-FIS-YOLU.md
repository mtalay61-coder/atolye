# 172 · #400 1.744.172 — ÖN KAYIT (D1), İÇERİK ÖZÜ (D2), TESLİM YALNIZ FİŞ DEFTERİNDEN (D3a), ÜRETİM DURUMU (M) — 5 Aralık 2026

**Durum: yerelde uygulandı ve sınandı. #400 ve #401 TASLAK.** main, `surum.json`, yayın, canlı kurulum (163 dahil) YOK. Geçmiş kayıtlar
otomatik düzeltilmedi.

Kullanıcı onayı (kelimesi kelimesine): "D1, D2 ve D3a'nın yerelde uygulanmasını onaylıyorum. İşlem, ilk ağ isteğinden önce kalıcı bekleyen
deftere yazılsın. Tarayıcı kapanıp açılınca eksik parçalar aynı işlem kimliğiyle tamamlansın. Aynı kayda yeni değişiklik eklenmesi, önceki
yazmanın kimliğiyle "zaten gönderildi" sayılmasın. Gönderilen içerik ile yeni değişiklik ayrı izlensin. Teslim yalnız güvenli fiş defteri
yolundan yapılsın. Bu yol kullanılamıyorsa hiçbir yerel veya sunucu değişikliği uygulanmadan açık iletiyle dursun. Yalnız fis_aktif
sütununun bulunmasını yeterli kabul etme; gerekli sunucu işlevlerini de doğrula. M bulgusunu da kapat: hareketler, atama ve işçilik
yazılmışken üretim durumunun geride kalması tamamlanmış işlem sayılmasın. K, M, J, L ve iki yeni kod bulgusunu önce/sonra sına. …
Önce 171 salt okur taramasının canlı sonucuyla kullanılan yolu ve geçmiş etkiyi belirleyelim. Geçmiş kayıtları otomatik düzeltme. Son kod
incelemesi ve testler tamamlanana kadar iki PR taslak kalsın; yayın ve canlı kurulum yapma."

| Dosya | Rol | SHA-256 |
|---|---|---|
| `atolye-erp-v1.744.172.html` | **aday** | `7298d9dcb577805528b7e251dd1f06da3d5eb63c65b2afc384ba99b488a47437` |
| `atolye-erp-v1.744.173.html` | **geri dönüş** (124 kodu: `dcd23b7` + yalnız `src/015` sürüm satırları) | `d57736fe7be2d983217b56fe659c1a543976920da886c2fb30ee5c66e5e28080` |
| 163 / 164 SQL | değişmedi; bu tur sunucu değişikliği YOK (D3a kapısı teslimin çağırdığı tek işlevi, `fis_kes`, kimliksiz yazmasız istekle yoklar; iç adımları aynı işlemde, eksikse `fis_kes` bütünüyle geri alınır) | — |

## 1 · Canlı 171 sonucu (kullanıcı çalıştırdı, salt okur)

| Satır | Sonuç |
|---|---|
| 0 YOL | KURULU (`fis_aktif = false`) — istemci (045) sütun varken değerine bakmadan fiş defteri yolunu kullanır |
| 0 İŞLEV | `fis_kes`, `fis_iptal`, `fis_bilgi`, `alt_yaz` var; authenticated çalıştırabilir: evet (beklenen evet). İç `fis_tek_kes`: hayır (beklenen hayır) |
| 0 GEÇİŞ | fiş defteri yolu; üretim fişi 3; ilk 2026-12-04 18:09, son 18:12 |
| 0 ÖZET | bütün sınıflar "kesin 0, karar 0" (taranan üretim 1, atama 3, fiş defteri kaydı 0) |

**Sonuç:** canlıda fiş defteri yolu kullanılıyor; eski yolun geçmiş etkisi görünmüyor (önceki sürümdeki yanlış pozitif kayboldu).
**Teyit gerekiyor:** "taranan üretim 1 / atama 3" sayıları küçük; sorgunun canlı projede (deneme projesinde değil) çalıştırıldığı
kullanıcı tarafından doğrulanmalı. Boş sınıf tek başına "kayıt yok" kanıtı sayılmaz; özet satırları saklanmalı.

## 2 · Yapılan değişiklik (src/)

**D1 — ön kayıt (025, 040, 090).** `_yazmaOnKaydi` (040) tablo yazması ve zarfta, ilk ağ isteğinden ÖNCE: kayıt ve alt kayıt kimliklerini
kalıcı bekleyen kayıt defterine (`bekleyen:kayitlar`), sürümü bilinen her ana kaydın beklenen sürümünü + yazım kimliğini + gönderilecek
içeriğin özünü `bekleyen:yazim`'e yazar (yeni kayıt: `beklenen 0, yeni`; POST da kimliği taşır), tabloyu "uçuşta" işaretler
(`bekleyen:ucusta`, 025). Başarıda (`_yazmaBitti`) defter, yazım kayıtları ve işaret tablo bazında silinir (tablo kuyruğu sıralı). Düşen yazmada
işaret kalkar (karar 040 `tabloYaz`ın). Gerçek çakışmada defter zarftan önceki hâline döner, yalnız çakışmayan kayıtlar yeniden eklenir; kalan
yoksa girdi ve işaret kalmaz. Zarfta bir tablo çakışınca öteki tabloların ön kaydı da geri alınır (işlem bütün kalsın). Açılış (090):
işaretli ve kayıt defterinde girdisi olan tablo tablo düzeyindeki bekleyen yazma defterine alınır → "yerel kazanır" + dakikalık gönderim; 025
`bekleyenSurumleriUygula` beklenen sürümü geri koyar → yeniden gönderimde kendi yazmamız kimlikten tanınır, alt kayıtlar kimliğe göre bir kez
gider; başkası yazdıysa gerçek çakışma (ezme yok).

**D2 — içerik özü (025 `yazimOzu`, 040 `_anaKayitlariYaz`).** Kimlikle birlikte o kimlikle sunucuya giden satırın özü tutulur (`surum` ve
`ek.__yz` hariç, anahtar sırasından bağımsız, iki 32 bit karma). Karar "kendi yazmamız" ama güncel öz farklıysa ana satır sunucu sürümü
koşuluyla YENİ kimlikle bir kez daha yazılır (0 satır → yeniden sorulur: kendi / çakışma). Özü olmayan (1.744.165'ten kalan) kayıt aynı
deneme sayılmaz → yeni kimlik; eski yazma işlendiyse sonuç görünür çakışmadır.

**D3a — teslim yalnız fiş defterinden (078 `fisDefteriTeslimEngeli`, 079 sarmalayıcı).** Bulut açıkken: fiş defteri kurulu değilse ya da
`rpc/fis_kes` kimliksiz yoklaması 22023 dışında dönerse (404/PGRST202 işlev yok, 42501 yetki yok, ağ yok, başka hata) teslim HİÇBİR yerel ya da
sunucu değişikliği yapmadan, nedenini söyleyen iletiyle durur. Yoklama yazmasız: `fis_kes` (18-fis-defteri.sql ve canlı tanım) kimliksiz
istekte ilk satırda, kilit ve okumadan önce 22023 atar. Başarılı yoklama oturumda önbelleklenir. `fis_iptal` / `fis_bilgi` yoklanmaz (yetki
denetimiyle başlıyorlar; teslim yalnız `fis_kes` çağırır; canlı varlıkları 171 "0 İŞLEV" ile doğrulandı).

**M — üretim durumu (079, 080).** Fiş kesildikten sonra üretim ana satırı yazması en çok 20 sn beklenir: başarı → "teslim edildi"; bekleyen
defterde → "cihazda bekliyor, kendiliğinden gönderilecek"; süre doldu → "gönderiliyor, sonuç gelince bildirilecek" (sonuç sonradan
başarısızsa onarım denenir, olmazsa "teslim eksik" bildirilir); gerçek çakışma → sunucu kaydı doğrudan okunur, teslimin etkisi
(`teslimAnaSatiriniUygula`, saf) sunucu kaydında zaten varsa başarı, değilse sunucu hâli + etki sürüm koşuluyla yazılır; olmazsa
"teslim EKSİK — yeniden okutmayın". 080 ara proses iş vermesi aynı kuralla. Barkod iletisinde çift nokta düzeltildi (285).

## 3 · Önce / sonra

Önce: 1.744.165 (`4ec6c99`). Sonra: 1.744.172 (bu derleme). PG senaryoları: `test/inceleme/ekran-yanit-kaybi.js`, gerçek ekran + yerel
PostgreSQL, IZ=1; tarayıcı kapanması gerçek; `TESLIM_KAPISI=1` (D3a kapısı açık, canlıdaki gibi).

| Senaryo | Yol | Önce (165) | Sonra (172) | Kanıt (`test/inceleme/`) |
|---|---|---|---|---|
| K · ana satır yazıldı, alt kayıt asılı, kapandı | eski | AÇIK: hareketsiz "Tamamlandı" | **Kapıda durur**: hiçbir şey yazılmaz, "bu cihaz fiş defterini kullanamıyor … hiçbir şey yazılmadı"; açılışta ve 80 sn sonra sunucu değişmez | `sonuc-inceleme-kesinti-K-eski-yol-1.744.{165,172}.txt` |
| M · `fis_kes` işlendi, ana satır asılı, kapandı | fiş | AÇIK: ana satır "Kesim" kaldı | **TAMAM**: açılışta ana satır "Tamamlandı / stoğa eklendi"; hareket 5, işçilik 1, çift yok; yeniden okutma "bütün prosesler bitmiş" | `sonuc-inceleme-kesinti-M-fis-yolu-1.744.{165,172}.txt` |
| J · PATCH işlendi, yanıt kayboldu, B cihazı yazdı | fiş | TAMAM | **TAMAM**: "8 çift teslim edildi"; B'nin notu korundu; çift yok | `sonuc-inceleme-kesinti-J-fis-yolu-1.744.{165,172}.txt` |
| J | eski | AÇIK | **Kapıda durur** (hiçbir şey yazılmaz) | `sonuc-inceleme-kesinti-J-eski-yol-1.744.{165,172}.txt` |
| L · stok hareketi kalıcı reddedildi | fiş | TAMAM | **TAMAM**: atomik ret, hiçbir şey yazılmadı, "İş elinizde açık" | `sonuc-inceleme-kesinti-L-fis-yolu-1.744.{165,172}.txt` |
| L | eski | KISMEN | **Kapıda durur** | `sonuc-inceleme-kesinti-L-eski-yol-1.744.{165,172}.txt` |
| Q · ana satır yazıldı, alt kayıt RPC'leri asılı (ilki işlendi), kapandı | fiş | TAMAM | **TAMAM**: tek `fis_kes` işlemi; kapanıştan önce sunucu "Tamamlandı", hareket 5, işçilik 1; açılışta ve 80 sn sonra aynı, çift yok | `sonuc-inceleme-kesinti-Q-fis-yolu-1.744.{165,172}.txt` |
| Q | eski | TAMAM (bu kesinti deseninde eski yol tamamlıyordu) | **Kapıda durur**: hiçbir şey yazılmaz; açılışta ve 80 sn sonra sunucu değişmez — D3a gereği bilinçli kısıtlama: eski yolda doğru biten teslim de artık yapılmaz, iş elde açık kalır | `sonuc-inceleme-kesinti-Q-eski-yol-1.744.{165,172}.txt` |
| Yanıt kaybı D–I (çevrimdışı bekleyen, yenileme, başka cihaz) | — | TAMAM | **TAMAM**, sonuçlar 165 ile aynı (F'de teslimden önce bir yazma daha az gittiği için `surum` sayacı 4 yerine 3; içerik aynı) | `sonuc-inceleme-yanit-kaybi-{D..I}-1.744.{165,172}.txt` |
| Regresyon (155 takımı: eyb, çift okutma, R17/R18 tüketim + kural, ussu, eski yol ret, JS↔PG eşitliği, birleşim 172↔124, geri dönüş sırası 172→163 geri al→173) | — | — | hepsi geçti; geri dönüş sırası 14/14 (ilk koşuda 173 ağacında test sayfası üretilmediği için düzenek hatası verdi; sayfa üretilip yeniden koşuldu). Tam koşu 284 senaryo AYNI, birim ✗ 0 (`sonuc-tam-kosu-1.744.172.txt`) | `regresyon-1.744.172/` |
| İnceleme #1 · aynı kimlik + yeni değişiklik (birim C) | — | T2 kayboldu | T2 sunucuda | `sonuc-birim-on-kayit-{once-1.744.165,1.744.172}.txt` |
| İnceleme #2 · PATCH başarılı, alt düştü, başka cihaz, yenileme (birim B) | — | başka cihazın adı ezildi | korunur, sonuç görünür (inceleme) | aynı |
| Birim A / D / E (kapanış, yeni kayıt, iki kayıttan biri çakışma) | — | hareket kayboldu | bir kez tamamlanır | aynı |

Ara derlemenin (bağımsız inceleme öncesi 172) kusuru da ölçüldü — birim G: tek kayıt çakışmasında defterde boş girdi kalıyordu
(`{"ana":{},"cocuk":{"varyantlar":{},"stok_hareketleri":{}}}`); son derlemede kalmıyor (`sonuc-birim-on-kayit-172-ara-inceleme-oncesi.txt`).

## 4 · Bağımsız inceleme (son kod) ve ele alınışı

| # | Bulgu | Ele alınış |
|---|---|---|
| 1 kritik | Çakışmadan sonra defterde boş tablo girdisi: tablo kilitlenir, yenilemede yerel tablo kazanır → başka cihaz ezilir | Düzeltildi (025 boş girdi yok, uçuş işareti). Birim G önce ✗ / sonra ✓ |
| 2 yüksek | Zarfta bir tablo çakışınca ötekilerin ön kaydı kalır → yenilemede yarım işlem (cari var, stok yok) | Düzeltildi (öteki tabloların defteri geri). Kodla; birim düzeneği tek tablo |
| 3 orta | 090 kayıt defterindeki her girdiyi "yarım kalan" sayar (eksik yükleme kilidi dahil) | Düzeltildi: yalnız uçuş işaretli tablolar. Birim H |
| 4 orta | M onarımı başka kaydın çakışmasında yanlış "eksik"; süre dolunca "kendiliğinden gönderilecek" yanlış | Düzeltildi (sunucu zaten doğruysa başarı; gecikmiş sonuç bildirimi; ileti) |
| 5 düşük-orta | Onarım aşama/tamir hesabı asıl teslimden ayrılıyor | Bilerek: onarım değişmeyen adımda sunucudaki aşamaya dokunmaz (başka cihazı geri almaz); asıl hesabın tamirden önce "Tamamlandı" demesi ÖNCEDEN VAR, ayrı not (§5) |
| 6 düşük | Özsüz eski yazım kaydında D2 işlemez | Düzeltildi. Birim I önce ✗ / sonra ✓ |
| 7 düşük | Satırsız teslim (reçetesiz / ücretsiz) eski yoldan gider | Bilerek: stok / cari satırı yok, fişsiz hareket doğmaz; ana satır + atamalar D1 ile korunur (§5) |

**İkinci ve üçüncü tur** (aynı ajan, düzeltmeleri yalnız kodu okuyarak yeniden inceledi):

| # | Bulgu | Ele alınış |
|---|---|---|
| 2A kesin | Çok kayıtlı yazmada bir kayıt çakışınca çakışmayanın ön kaydı kalır → 100 yoklaması alanı erteler, bayat kayıt her yazmada yeniden çakışır: tablo yenilemeye kadar kilitli | Düzeltildi: 100 `yalnizKayitDefteri` — alanın tek erteleme nedeni kayıt defteriyse 090 birleştirmesi oturum içinde uygulanır (defterdekiler yerelden, gerisi buluttan; taban buluttan; beklenen sürüm geri). Birim E2 |
| 2B kesin | Zarfta çakışan tablonun kendi kalanı defterde kalır → yenilemede yarım işlem | Düzeltildi: zarfta (kasa köprüsü dahil) kalan eklenmez |
| 3-1 kesin | 2A düzeltmesi uçuş işaretine bakıyordu; çakışmadan sonra işaret bilerek durduğu için hiç devreye girmezdi | Düzeltildi: ölçüt gerçek yoldaki yazma (030 `bulutSonYazma`) |
| 3-2 olası | Kasa + cari zarfında `hazir` tek tablo → zarf sayılmıyordu | Düzeltildi (`hazir.length + ozelKopruler.length > 1`) |
| 2C olası | Çok sekme: işaret / defter ortak, kuyruk sekme başına | Açık (§5) |
| 2D olası, dar | Kalıcı retten sonra yeniden gönderim turu başlayana dek ne işaret ne 030 kaydı var; o anda kapanırsa | Açık (§5) |

## 5 · Açık kalanlar / bilinen sınırlar

- **Çakışmadan sonra kalan kayıtlar** (ana satırı yazıldı, alt kayıtları gitmedi) için 030 kaydı açılmaz: dakikalık gönderim onları
  denemez; aynı tabloya sonraki yazmada ya da sayfa yenilenince / yeniden açılınca gider (bir kez). 030 kaydı açılsaydı yoklama alanı
  yeniden ertelerdi (2A kilidi).
- **Kalıcı retten sonra yeniden gönderim turu başlamadan** (çok dar aralık) sayfa kapanırsa o tablo açılışta "yerel kazanır"a alınmaz (2D).
- **Zarf:** çakışan tablodan ÖNCE ana satırı yazılmış tablo sunucuda yazılı kalır (171 §3 #3, önceden var); ön kaydı geri alındığı için
  yarım işlem kendiliğinden gönderilmez.
- **Zarf tamamen yazılıp yanıt gelmeden kapanır ve arada başka cihaz yazarsa** açılışta yanlış "inceleme" çıkabilir (görünür, kayıp değil).
- **Çok sekme:** defter / yazım kaydı / işaret `localStorage`'da ortak, kuyruk sekme başına; aynı tabloya iki sekmeden eşzamanlı yazmada
  bir sekmenin temizliği (ya da açılışı) ötekinin ön kaydını / işaretini silebilir; o sekme yazma yoldayken kapanırsa yerel değişiklik
  açılışta kazanmaz (tablo bazında temizlik önceden de böyleydi).
- **Zarfta çakışma:** zarfın gönderilmemiş değişiklikleri (öteki tablolar ve çakışan tablonun kalanı) kendiliğinden gönderilmez; ekran
  yoklamayla bulut hâline döner — işlem çakışma şeridinden sonra yeniden yapılır (önceden de böyleydi; yarım işlem doğmasın diye bilerek).
- **Satırsız teslim** (reçetesiz ara adım, ücretsiz iş) kapıyı geçse de eski yoldan gider (§4 #7).
- **081 satış teslimi ve 080 iş verme eski yolu** kapıya alınmadı (D1 ile korunuyor; kullanıcı isteği üretim teslimiydi).
- **Asıl teslim hesabı (079):** son adımda tamir açılırken `tumuTamam` tamir atamasından önce hesaplanıyor → "Tamamlandı" + stoğa eklendi
  denebilir. Önceden var, bu işte değiştirilmedi; ayrı karar.
- Geçmiş kayıtlar düzeltilmedi; 171 canlı sonucu etkilenen kayıt göstermedi (teyit: §1).
