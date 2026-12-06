# 170 — #400 bağımsız inceleme (5 Aralık): yanıt kaybı, yenileme, sonuç bağlama

**Durum: B1–B9 yerelde düzeltildi ve sınandı (aday 1.744.165, §4).** #400 ve #401 TASLAK. main'e birleştirme, `surum.json`, 163 kurulumu,
canlı yazma ve yayın YAPILMADI; her biri ayrı onay ister. Canlı veriye dokunulmadı; geçmiş hareketler düzeltilmez, otomatik onarım yok.

İnceleyiciye yalnız kod verildi (1.744.155, dal başı `10a6ddd`); belgelerdeki iddialar kanıt sayılmadı. Ölçümler gerçek PostgreSQL
(R17 şablonu `b17_156`) ve Chromium ile yapıldı. Betik: `test/inceleme/ekran-yanit-kaybi.js` (senaryolar D–H; `IZ=1` kimlik izi).

## 1. Bulgular

| | Bulgu | Önem | 155 öncesi (1.744.148 / 124) | Kanıt |
|---|---|---|---|---|
| B1 | Ana satır yazmasının **yanıtı kaybolunca** yeniden deneme sahte "çakışma" alıyor; zarf duruyor, **stok hareketi sunucuya hiç yazılmıyor**; atama + işçilik + "Tamamlandı" sonradan başka bir yazmayla gidiyor. Ekran yanlış: "başka cihazda değişti … iş elinizde açık". | KAYIT KAYBI | Kayıp aynı (148'de ölçüldü); yanlış ileti 155 ile geldi | `sonuc-inceleme-yanit-kaybi-D-1.744.155.txt`, `…-D-iz-1.744.155.txt`, `…-D-1.744.148.txt` |
| B2 | Gerçek sürüm çakışmasından sonra `surumMap` sunucu sürümüne tazeleniyor; cihazın bayat hâli bir sonraki yazmada koşulu geçip başka cihazın değişikliğini ezebilir. | KAYIT EZME | Vardı | Kod (040 `_anaKayitlariYaz` çakışma dalı); sonra sınaması §4 |
| B3 | "Yeniden okutmayın" koruması sayfa yenilenince kayboluyor; aynı kod yeniden okutulunca istenmeyen ikinci işlem (iş alındıktan sonra **teslim**) başlıyor. | İSTENMEYEN İŞLEM | 155 ile geldi (koruma 155'te eklendi, bellekte) | `…-H-1.744.155.txt` (H4) |
| B4 | Bekleyen defterde **ilgisiz** tablonun eski inceleme kaydı varken başarılı teslim "KAYDEDİLMEDİ" görünüyor (sonuç bütün deftere bakıyor). | YANLIŞ SONUÇ | 155 ile geldi | `…-G-1.744.155.txt` |
| B5 | Alt kayıt yanıtları kaybolunca bir süre "Cihazda bekliyor" deniyor; yeniden gönderimde çift kayıt YOK (upsert). | düşük | — | `…-E-1.744.155.txt` |
| B6 | Ters yön: satır kimlikli kalıcı retten sonra (040 `tabloYaz` satırı incelemeye alıp `{ok:true}` döner) ekran "teslim edildi / buluta gönderildi" diyebilir, oysa bir satır sunucuya gitmedi. | YANLIŞ BAŞARI | Vardı (ileti yolu 155'te genişledi) | Kod |
| B7 | Bağlantı yavaşken araya başka kod okutulursa bekleyen sonuç `okutmaKoduRef`'teki (son) koda bağlanabilir. | YANLIŞ SONUÇ | 155 ile geldi | Kod (285) |
| B8 | (Düzeltme tasarımında bulundu) 045 `supabasedenOku` okuma ANINDA `surumleriYukle` çağırıyor; 155'in eşitleme ertelemesi alanı ekrana işlemese de sürüm tazeleniyor → bayat yerel hâl + taze sürüm = B2'nin ikinci kapısı. | KAYIT EZME | Erteleme 155 ile geldi | Kod (045 satır 574–583, 100 `bulutDegisikligiUygula`) |

| B9 | (Düzeltme sınamasında, iki cihaz senaryosu I ile bulundu) Fiş defteri sunucuda kurulu değilken (eski yol) teslimin fiş defteri girdisi `setStok`'un topladığı hareketlerden kendiliğinden kurulup `lst_yaz` ile ana satır yazmasının sonucunu BEKLEMEDEN gidiyor. Bayat A cihazı, B'nin az önce teslim ettiği K1'i okutunca ana satır çakışmayla durdu, ama `K1-Kesim-Giriş` girdisi (B'ninkiyle aynı kimlik) A'nın hiç yazılmamış 5 hareket kimliğiyle B'ninkinin üstüne yazıldı: sunucudaki fiş, gerçek hareketleri değil var olmayanları gösteriyor. | KAYIT EZME (fiş belgesi) | Vardı (124'ten beri aynı yol) | `…-I-1.744.155.txt` (I2 "FİŞ DEFTERİ K1") |

F senaryosunun ilk koşusunda F2–F4 düzeneğin yan etkisiyle (yerel depo yedeği yoktu) bozulmuştu; düzenek düzeltildi (yerel depo yenilemede
korunur, ağ yenilemeyle birlikte düzelir, F4 80 sn) ve hem 155 hem 165 yeniden koşuldu (§4).

## 2. B1 kimlikli zincir — ilk stok yazması işlenmişken sonunda hareket neden 0

Kaynak: `test/inceleme/sonuc-inceleme-yanit-kaybi-D-iz-1.744.155.txt` (`IZ=1`). Kimlikler sınama fikstürüdür.
Başlangıç: K1 (`th-k1`) Kesim'de, atama `th-k1-a` açık; mamul ürün satırı `urunler.ekr-bot` sürüm 2.

| Adım | İstek (hedef · koşul · gövdedeki kimlikler) | Sunucuda | İstemcide |
|---|---|---|---|
| 1 | `PATCH urunler` hedef `ekr-bot`, koşul `surum=eq.2`, yeni `surum=3` (mamul stok satırı: K1'in 5 bedenine +) | **İŞLENDİ**: `ekr-bot` sürüm 3 | Yanıt bağlantı sıfırlamasıyla kayboldu ("DÜŞTÜ") |
| 2 | `POST rpc/lst_yaz` (fiş defteri listesi) kayıtlar `[K1-Kesim-Giriş, hrk-mxacahoi-zswx, -n2cs, -729z, -4k9y, -3vwp]` | 200: fiş defteri girdisi yazıldı (tek parça liste; stok hareketi DEĞİL) | — |
| 3 | 030 `supabaseIstek` aynı PATCH'i yeniden dener: `ekr-bot`, koşul `surum=eq.2` | 200, **0 satır** (sürüm artık 3) | 040 `_anaKayitlariYaz` 0 satırı "çakışma" sayar: `bellegiGeriAl`, teşhis okuması sürümü 3 görür, **`surumMap.ekr-bot = 3`** (B2), `__cakisma` döner, zarf durur. **`rpc/fis_yaz` (stk_hareket `hrk-mxacahoi-*`, car_hareket, atama) HİÇ GÖNDERİLMEDİ.** Ekran: "TESLİM KAYDEDİLMEDİ — başka cihazda değişti … iş elinizde açık" |
| 4 | (D2, 30 sn) yoklama `urunler` sayacının değiştiğini görür, okur | — | Bulut hâli uygulanır: yerel 5 mamul hareketi (`hrk-mxacahoi-zswx/n2cs/729z/4k9y/3vwp`) **silinir**. Üretim/cari tarafındaki yerel değişiklik (atama teslim ✓, işçilik `hrk-mxacahoi-kng9`) bellekte GİZLİ FARK olarak kalır |
| 5 | (D3) kullanıcı K1'i yeniden okutur | — | "bütün prosesler bitmiş" (yerel atama teslim ✓) — iş açık değil |
| 6 | (D4) K3 normal teslim: `PATCH uretim th-k1` koşul `surum=eq.1` → 2, `PATCH uretim th-k3`; `POST rpc/fis_yaz` kayıtlar `[hrk-mxacbexm-* (K3), hrk-mxacbexm-3oer, hrk-mxacahoi-kng9, th-k1-a, th-k3-a]` | 200: K1 "Tamamlandı", atama `th-k1-a` ✓, işçilik `hrk-mxacahoi-kng9` yazıldı | Gizli fark K3'ün yazmasına binip gitti |
| Son | — | K1: atama ✓ · işçilik 1 · **stk_hareket []** · `ekr-bot` stok satırı adım 1'deki hâlde | Yerel mamul hareketi 0 |

**Neden 0:** stok hareketleri (`stk_hareket`) yalnız `fis_yaz` ile gider; `fis_yaz` zarfın sonundadır ve adım 3'teki sahte çakışma zarfı
durdurdu. Adım 1'de işlenen yazma `urunler` ana satırıdır (sürüm + liste alanları), hareket kaydı değildir. Sonra yoklama yerel
hareketleri sildi; geri kalan gizli fark (atama + işçilik) başka işin yazmasıyla gitti. Sonuç: hareketsiz tamamlanmış teslim.

### Yanıt kaybı ile işlemin hiç gerçekleşmemesi nasıl ayrılır

| | Yanıt kaybı (istek işlendi) | Hiç gerçekleşmedi (istek sunucuya varmadı / reddedildi) | Gerçek çakışma (başka cihaz) |
|---|---|---|---|
| Sunucu sürümü | beklenen + 1 | beklenen (değişmedi) | beklenen + k (başkası yazdı) |
| Sunucu satırının içeriği | gönderdiğimizle AYNI | eski | gönderdiğimizden FARKLI |
| Yeniden deneme (`surum=eq.beklenen`) | 0 satır | normal başarır (1 satır) | 0 satır |
| Doğru davranış | kendi yazmamız: sürümü benimse, zarfa devam et | yeniden dene / defterde beklet | dur, sürümü TAZELEME, yerel değişikliği geri al, açıkça bildir |

155'te ilk ve üçüncü sütun aynı muamele görüyordu (ikisi de 0 satır). Ayrım ancak 0 satırdan sonra sunucu satırını okuyup İÇERİĞİ
karşılaştırarak yapılabilir (sürüm tek başına yetmez: başkası da tek yazma yapmış olabilir).

## 3. Düzeltme tasarımı (istemci; sunucu değişikliği gerekmiyor)

Sunucuda tek işlem gerekmiyor: alt kayıt RPC'leri (`stk_yaz`, `car_yaz`, `alt_yaz`, `fis_yaz`) kimliğe göre upsert eder, `lst_yaz` kimlikli,
`supabasePostParcali` `merge-duplicates` kullanır — tekrar güvenli. Tek kör nokta ana satır PATCH'inin 0 satır yanıtıydı. Etkilenen yollar:
040 `_anaKayitlariYaz` (bütün ana tablo yazmaları), 045 `supabasedenOku` + 100 `bulutDegisikligiUygula` (sürüm yükleme), 079 / 080 (barkod
ve atölye teslim / iş verme), 285 (barkod sonucu), 030 bekleyen defter / inceleme okuyucuları (değişmeden kullanılır).

- **F1 (B8):** sürüm haritası yalnız alan ekrana UYGULANDIĞINDA yüklenir; ertelenen alanın sürümü eski kalır (bir sonraki yazma çakışır,
  ezmez).
- **F2 (B1):** PATCH 0 satır dönünce satır okunur, şemadaki alanlar normalize edilerek karşılaştırılır. Aynıysa kendi yazmamızdır →
  `surumMap = sunucu.surum`, çakışma yok, zarf devam eder (alt kayıtlar upsert, çift kayıt yok).
- **F3a (B2):** içerik farklıysa (gerçek çakışma) `surumMap` TAZELENMEZ; bayat yazma yoklama ekranı tazeleyene kadar çakışmaya devam eder.
- **F3b (B1/B2):** 079 teslim / 080 iş verme kesin çakışmada bu işlemin yerel değişikliklerini kimlik bazında geri alır (güncel nesne hâlâ
  bizimkiyse) → gizli fark başka işin yazmasına binmez.
- **F4 (B3/B7):** üretim başına son işlem kaydı (`kod, uretimId, tur, kimlikler, zaman`) yerel depoda kalıcı; aynı koddan bekleyen işlem
  varken yeniden okutma (yenilemeden sonra da) engellenir, kendiliğinden teslim başlamaz. Sonuç okutma anında yakalanan koda bağlanır.
- **F5 (B4/B6):** sonuç işlemin KAYIT KİMLİKLERİNE bağlanır: kimlikler bekleyen kayıt defterindeyse "bekliyor"; incelemedeyse
  "KAYDEDİLMEDİ" (anlık sonuç `true` olsa bile); hiçbiri değilse "gönderildi". İlgisiz inceleme kaydı sonucu değiştirmez.

- **F6 (B9):** teslim (079) ve iş vermenin (080) yeni stok hareketleri, eski yolda fiş defteri toplamasında yazma sonucu gelene kadar
  BEKLETİLİR (079 `defterBekletmeBaslat` / `defterBekletmeBitir`, 100 toplama effect'i). Kesin çakışmada atılır (işlem yerelden de geri
  alınır); öteki her sonuçta (yazıldı, cihazda bekliyor, kısmi, kalıcı ret) deftere eskisi gibi yazılır. Sunucu fiş defteri yolunda
  (`fis_kes`) değişiklik yok — orada fiş zaten tek sunucu işleminde kesilir.

**Uygulanan ana kural (F2 ayrıntısı):** içerik karşılaştırması tek başına yetmedi (ana satır aynı kalıp yalnız varyant / alt satır değişmiş
olabilir). Ana satır PATCH'i, gövdesindeki `ek.__yz` alanında işleme özgü bir YAZIM KİMLİĞİ taşır (urunler / cariler / siparisler / uretim);
kimlik PATCH'ten ÖNCE yerel depoya yazılır (`bekleyen:yazim` — yenilemede korunur, aynı beklenen sürümle yeniden gönderimde AYNI kimlik).
0 satırda satır okunur: sürüm tam beklenen + 1 VE kimlik aynıysa kendi yazmamızdır (sürüm benimsenir, zarf devam eder); alt kaydı olmayan
küçük tablolarda içerik eşitliği de kabul edilir; bunun dışındaki her durum gerçek çakışmadır. Bekleyen (defterdeki) kaydın gerçek çakışması
kalıcı ret biçiminde (kod SURUM, satır kimlikli) incelemeye alınır; tablo kilitlenmez, öteki satırlar gider.

Gevşetilmeyen korumalar: çevrimdışı kilit (v1.557), Jut (düşen yazma fark belleğini geri alır, deftere yazar), bekleyen kayıt defteri,
inceleme ayıklaması, reçete kapısı, eksi stok kırpılmaz, fişsiz hareket yok.

## 4. Sınama ve sonuç

Aday **1.744.165** (`claude/tuketim-hassasiyet`), geri dönüş **1.744.166** (124 kodu). ÖNCE = 1.744.155 (dal başı `10a6ddd`), SONRA = 1.744.165;
ikisi de aynı betikle, aynı PostgreSQL şablonuyla (R17, `b17_156`), aynı Chromium ile. Kanıt dosyaları `test/inceleme/sonuc-inceleme-yanit-kaybi-*`.

### 4.1 Yanıt kaybı, iki cihaz, yenileme — önce / sonra

| Senaryo | 1.744.155 (önce) | 1.744.165 (sonra) |
|---|---|---|
| **D** yanıt kaybı (ilk `PATCH urunler` işlendi, yanıt koptu) | sahte çakışma; sunucuda **stk_hareket 0**, atama + işçilik sonra başka işle gitti; ekran "KAYDEDİLMEDİ … iş elinizde açık" | yeniden deneme 0 satır → satır okundu, sürüm 3 + aynı yazım kimliği → **kendi yazmamız**; zarf devam etti: stk_hareket **5** (yereldeki 5 kimlikle aynı), atama ✓, işçilik 1, fiş defteri girdisi aynı 5 hareketi gösteriyor; ekran "8 çift teslim edildi"; yeniden okutma "bütün prosesler bitmiş"; K3 sonradan normal (K1 değişmedi) |
| **E** alt kayıt RPC yanıtlarının hepsi kayboldu | "Cihazda bekliyor"; ağ gelince bir kez; çift kayıt yok | aynı (değişmedi): stk_hareket 5, yeniden gönderim upsert, çift yok |
| **F** alt kayıt düşerken sayfa yenilendi (düzeltilmiş düzenek) | yenilemede bekleyen gönderildi: stk 5, atama ✓, işçilik 1, çift yok | aynı: stk 5, "Bekleyen kayıtların hepsi buluta gönderildi", yeniden okutma "bütün prosesler bitmiş" |
| **G** ağ yokken teslim, defterde İLGİSİZ eski inceleme kaydı (koli) | ağ gelince teslim sunucuya eksiksiz gitti, ama ekran **"KAYDEDİLMEDİ — … reddedildi"** (B4) | aynı sunucu sonucu; ekran "cihazda bekleyen kayıt buluta gönderildi"; ilgisiz koli kaydı incelemede kaldı, sonuca karışmadı |
| **H** iş alma bekliyorken yenileme + aynı kod | yenilemeden sonra yeniden okutma **TESLİM başlattı**; ağ gelince sunucuda teslim 1 + stok 5 (istenmeyen teslim, B3) | yenilemeden sonra "Cihazda bekliyor — yeniden okutmayın — önceki okutma bu cihazda kayıtlı"; hiçbir şey başlamadı; ağ gelince yalnız iş alma (atama 1, teslim 0) |
| **I** iki cihaz: B teslim etti, bayat A (yoklama dondurulmuş) K1'i okuttu + 3 kez yeniden + başka iş | stok / atama / işçilik çift YAZILMADI (A'nın yereli "teslim edilmiş" görünüyordu, yeniden okutma "bütün prosesler bitmiş"); ama **fiş defteri `K1-Kesim-Giriş` A'nın var olmayan 5 hareketiyle ezildi** (B9) ve öyle kaldı | çakışma → A'da teslim geri alındı (yerel hareket 0), her yeniden okutma yine çakışma (bayat yazma geçmedi, sürüm tazelenmedi); fiş defteri girdisi B'nin 5 gerçek hareketinde kaldı; yoklama açılınca A ekranı B'nin hâline geldi; A'nın K3 teslimi K1'e hiçbir şey eklemedi |

165'in ilk derlemesinde (F6 öncesi) I'da fiş defteri ezmesi sürüyordu (`…-I-1.744.165-ilk-derleme-B9-oncesi.txt`): F6 bunun için eklendi.
D–I son derlemeyle (`399e2d03…2452`, `IZ=1`) yeniden koşuldu; sonuçlar yukarıdaki gibi. Önceki koşulardan tek fark beklenen yerde: E / F / G'de
fiş defteri girdisi (`lst_yaz`) artık ana satır yazmasının sonucundan SONRA gidiyor ve her adımda "FİŞ DEFTERİ" satırı sunucudaki gerçek 5
hareket kimliğini gösteriyor.

**Yanıt kaybı ile hiç gerçekleşmeme ayrımı ölçüldü:** D'de (istek işlendi, yanıt yok) yeniden deneme 0 satır + sunucu sürüm 3 + kimlik aynı →
kendi yazma; F'de (istek sunucuya varmadı: alt kayıt düştü) ana satırlar yazılmış, alt kayıtlar bekleyen defterden aynı kimliklerle bir kez
gitti; I'da (başka cihaz yazdı) sürüm aynı +1 olsa da kimlik farklı → gerçek çakışma.

### 4.2 Birim testi

`test/birim-yazim-kimligi.js` (kosu.sh'ta, 29 denetim): yanıt kaybı → kendi yazma tanınır, alt kayıt gider, sürüm benimsenir, yazım kaydı
silinir; gerçek çakışma (+1 başka kimlik) → sürüm TAZELENMEZ, ikinci bayat yazma da çakışır, sunucu satırı ezilmez; kimliğimiz ama +2 →
çakışma; bekleyen kaydın çakışması → kalıcı ret (SURUM, satır kimlikli); yenileme → bekleyen kaydın sürümü geri konur; düşen istek → aynı
kimlikle yeniden gönderim, kendi yazma tanınır; `satirIcerikAyni`, `ekiKokeAc` (`__yz` köke açılmaz), `islemKimlikleri` / `islemDurumu`
(ilgisiz inceleme sonucu değiştirmez; işlemin satırı incelemedeyse "red"); fiş defteri bekletmesi (çakışmada atılır, başarıda bırakılır).

### 4.3 Regresyon (PostgreSQL, son derleme)

155 ile aynı takım, aynı şablonlar; istemci 1.744.165 (F1–F6 dahil). Kanıtlar `test/inceleme/sonuc-*-1.744.165*.txt`, `sonuc-geri-donus-sirasi-165-166.txt`,
`sonuc-tuketim-birlesim-165.txt`, `sonuc-tuketim-js-pg-esitlik-165.txt`.

| Sınama | 1.744.155 | 1.744.165 |
|---|---|---|
| Eski yol + bekleyen kayıt (`ekran-eski-yol-bekleyen`) | 13/13 | 13/13 |
| Çift okutma (`ekran-cift-okutma`, R18) | 16/16 | 16/16 |
| Tüketim hassasiyeti R17 / R18 | 9/9 · 14/14 | 9/9 · 14/14 |
| Kural tazeleme R17 / R18 (`EKRAN_ASAMA=kural`) | 8/8 · 8/8 | 8/8 · 8/8 |
| Birleşim (yeni ↔ 124 istemcisi, R17 / R18) | 12/12 | 12/12 |
| JS ↔ PG eşitliği (20 009 çift) | 0 fark | 0 fark |
| Üslü katsayı R18 / R17 | 7/7 · 6/6 | 7/7 · 6/6 |
| Geri dönüş sırası (aday → 163 geri al → geri dönüş; geçmiş satır parmak izi) | 155→156 14/14 | 165→166 14/14 |
| Eski yol ret gözlemi (`ekran-eski-yol-ret`, sonuçsuz döküm) | — | 155 dökümüyle birebir (sürüm ve rastgele hareket kimlikleri dışında) |

Regresyon takımı 165'in sürüm notu düzeltmesinden ÖNCEKİ derlemesiyle koşuldu (SHA-256 `19f93d83…d1f6`); son derleme (`399e2d03…2452`) ondan
yalnız iki satırla ayrılır (`SURUM_NOTU` ve `SURUM_GECMISI` 165 metni; kod aynı). Yanıt kaybı senaryoları D–I son derlemeyle yeniden koşuldu (§4.1).

### 4.4 Açık kalanlar / sınırlar

- Yalnız eski yolda (fiş defteri sunucuda kurulu değil) geçerli olan B9 düzeltmesi, sunucu fiş defteri yolunu değiştirmez.
- Gerçek çakışmadan sonra A cihazı yoklama ekranı tazeleyene kadar aynı kodu her okutuşunda "kaydedilmedi" görür (bayat yazma geçmez); bu
  bilinçli: ezmektense beklemek. İleti bunu söylüyor ("güncel durum birkaç saniye içinde ekrana gelir").
- 155'te I senaryosunda çift stok / çift teslim ÖLÇÜLMEDİ (B2 kod incelemesi bulgusuydu; bu düzende 155'in yeniden okutması "bütün prosesler
  bitmiş" diyerek duruyordu). B2'nin düzeltmesi birim testinde (sürüm tazelenmez, bayat yazma ezmez) ve I'da (165: her deneme çakışır) sınandı.
- Geçmiş hareketler ve canlıdaki olası ezilmiş fiş defteri girdileri düzeltilmez (otomatik onarım yok); gerekirse ayrı salt okur tarama sorgusu
  hazırlanır.
