# 170 — #400 bağımsız inceleme (6 Aralık): yanıt kaybı, yenileme, sonuç bağlama

**Durum: AÇIK — düzeltme yerelde sürüyor.** #400 ve #401 TASLAK. main'e birleştirme, `surum.json`, 163 kurulumu, canlı yazma ve yayın
YAPILMADI; her biri ayrı onay ister. Canlı veriye dokunulmadı; geçmiş hareketler düzeltilmez, otomatik onarım yok.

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

F senaryosunun F2–F4 adımları düzeneğin yan etkisiyle (yerel depo yedeği yoktu) bozuldu, kanıt sayılmaz; yalnız F1 geçerli.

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

Gevşetilmeyen korumalar: çevrimdışı kilit (v1.557), Jut (düşen yazma fark belleğini geri alır, deftere yazar), bekleyen kayıt defteri,
inceleme ayıklaması, reçete kapısı, eksi stok kırpılmaz, fişsiz hareket yok.

## 4. Sınama ve sonuç

Sonuçlar düzeltme commit'iyle bu bölüme yazılacak (önce = 1.744.155 ölçümleri yukarıda; sonra = yeni sürüm).
