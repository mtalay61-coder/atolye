# Ürün (stok kartı) adı değişince eski adın kaldığı yerler — tanı ve düzeltme tasarımı (30 Kasım 2026)

Kullanıcı (ekran görüntüleriyle): "Stok kartının adını değiştirdim, bazı yerlerde eski adı kaldı. Kart ID'si üzerinden bu alanları izle.
Güncel kart adı gösterilmesi gereken ekranlarda yeni ad görünmeli; eski ad yüzünden reçete veya tüketim bağı kopmamalı. Geçmiş fişlerde
işlem anındaki adın korunması gerekiyorsa bunu ayrı belirt. Yenileme ve başka cihazda görüntüleme durumlarını da sına. Canlı veriye toplu
düzeltme yapma." Canlıdaki durum: "DENEME ÜRÜN" → "Deneme Ürün"; satış fişi SF-261130001.

## Görülen (canlı, 1.744.48)
- Gün sonu raporu fiş satırı: "DENEME ÜRÜN" (eski) — satır CARİ HAREKETİNDEN çiziliyor, cari hareketinde ad işlem anında metin olarak yazılı.
- Fişler ekranı aynı fiş: "Deneme Ürün" (yeni) — satır STOK HAREKETİNDEN, ürün kartının güncel adıyla. Ama BR. FİYAT ve TUTAR "—":
  fiyat cari hareketinden `urunAd|renk|beden` anahtarıyla taşınıyor (`250-fisler.jsx:353-364`); anahtarın adı eski, stok satırınınki yeni
  → eşleşmiyor. Ad değişikliğinin SESSİZ bir sonucu.

## Kök neden (koddan doğrulandı)
1. Kart adı değişikliği (`160 editKaydet` → `152 urunGuncelle`) yalnız kartı günceller; adı kopyalamış kayıtlara bir şey yapılmaz. Renk / ölçü
   adları için böyle bir hizalama var (`082-ad-degistir.jsx`), ürün adı için yok.
2. Cari hareketi (fiş kalemi) ürün KİMLİĞİ taşımaz, yalnız `urunAd` (`078-fisyaz.jsx:220`; `075-fis-ortak.jsx:1035` yorumu da bunu söyler).
   Bu yüzden cari hareketiyle ürün arasındaki her bağ ADLA kurulur ve ad değişince kopar.

## Ad değişince KOPAN bağlar (en önemliden) — doğrulandı ya da raporlandı
| Yer | Ne kopar | Kimlik var mı |
|---|---|---|
| `250-fisler.jsx:353-364` fiş detayı fiyat indeksi | eski fişlerde birim fiyat, birim, kur sütunları boş (canlıda görüldü) | cari tarafında YOK |
| `264-gun-sonu.jsx:40-51` son alış fiyatı | gün sonu stok tutarı alış kart fiyatına düşer | YOK |
| `077-alis-ortalama.jsx:35,82` alış dizini | hammadde maliyeti (son 3 ay ort.) — maliyet ekranı, ürün kartı, kâr-zarar | YOK |
| `075-fis-ortak.jsx:1038-1045` son alış fiyatları | ürün kartı alış geçmişi, fişteki son alış ipucu | YOK |
| `335-planlama-bolum.jsx:291,414` | planlamada alış fişi bağlantısı | kalemde VAR, adla bakıyor |
| `340-sipariskarti.jsx:14` | sipariş kartı karşılama / giriş listesi | VAR, adla bakıyor |
| `070-ihtiyacmatrisi.jsx:124,185`, `310-uretimkarti.jsx:81-82` | renk başlığı (Kalınlık / Baskı) | VAR, adla bakıyor |
| `275-yazdir.jsx:186,189`, `075-fis-ortak.jsx:350-465`, `260-cari.jsx:1167…`, `265-carikart.jsx:2013` | yazdırma / cari ekranında görsel, renk başlığı; eski + yeni ad iki ayrı grup | cari tarafında YOK |
**Reçete ve tüketim bağı KOPMAZ**: reçete satırı `hammaddeUrunId`, tüketim stoktan kimlikle düşer (`079:262`), reçete grupları kimlikle (`145`, `055`).
Reçete satırındaki `hammaddeAd` yalnız gösterim kopyasıdır (eski ad görünür, bağ sağlam). Paket R sunucu denetimi de kimlikle.

## Önerilen düzeltme (UYGULANMADI — onay ve sınama bekler)
1. **Kimlik yaz (bundan sonra):** yeni cari hareketine / fiş kalemine `urunId` yazılır (yanında `urunAd` kopyası kalır). Mevcut kayıtlara
   dokunulmaz (toplu düzeltme yok).
2. **Ad geçmişi (eski kayıtlar için, veri dönüştürmeden):** kart adı değişince eski ad kartın `adGecmisi` listesine eklenir. Adla bakan her yer
   tek yardımcıdan geçer: önce `urunId`, yoksa güncel ad VEYA ad geçmişi. Böylece SF-261130001 gibi eski kayıtlar da doğru karta ve fiyata
   bağlanır. Aynı ad iki kartın geçmişinde varsa eşleşme belirsizdir → bağ kurulmaz (tahmin yok), gösterim kopyayla kalır.
3. **Kimliği olan yerlerde adla bakmayı bırak** (`335`, `340`, `070`, `310`, `275`): kimlik varsa kimlik.
4. **Gösterim:** güncel ad gösterilmesi gereken ekranlar (fiş detayı, gün sonu fiş satırları, sipariş / üretim listeleri, reçete satırı, cari
   hareket grupları) kimlikten (ya da ad geçmişinden bulunan karttan) GÜNCEL adı gösterir.
5. **Geçmiş belgelerde işlem anındaki ad — AYRI KARAR:** dışarı çıkmış ya da yasal belgeler (e-fatura / fatura satırı `080`, e-posta ile
   gönderilmiş gün sonu raporu, basılı irsaliye / fiş çıktısı arşivi) işlem anındaki adı KORUMALI; uygulama içi listeler güncel adı göstermeli.
   Öneri: belge (fatura, gönderilmiş rapor) = işlem anındaki ad; ekran = güncel ad, gerekirse yanında "(eski ad: …)". Karar kullanıcının.
6. **Sınama:** gerçek ekranda ad değiştir → fiş detayı fiyat sütunları dolu, gün sonu fiş satırı yeni ad, maliyet / son alış eşleşmesi sürüyor,
   reçete ve tüketim bağı sağlam; sayfa yenileme sonrası aynı; İKİNCİ tarayıcıda (aynı veritabanı, PostgreSQL kipi) aynı.
