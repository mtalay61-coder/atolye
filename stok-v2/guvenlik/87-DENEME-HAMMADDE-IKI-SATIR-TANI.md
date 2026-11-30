# DENEME HAMMADDE · iki satır tanısı (86'nın canlı sonucu, 30 Kasım) — SALT OKUR, veri değişmedi

Sorgu: `86-canli-kart-varyant-gecmis-salt-okur.sql` (SHA-256 e324ae3c7b3c70ff22a1f0e71e76f4e9c396dbfd33b7209543e60799f4be00ed).

## Bulgular
- Kart 27 Kasım 13:25'te 1.744.37 ile "1 renk: Standart · 1 beden: Standart" olarak açıldı → renksiz varyant `vry-0462…` (renk_id BOŞ).
- Bu varyantın 4 stok hareketi var, 4'ü de İPTAL (ilk 27 Kasım 13:27, son 30 Kasım 11:50). Net 0, stok 0. İşlem görmüş varyant.
- 30 Kasım 12:02'de 1.744.48 ile "1 renk eklendi: Bej" → YENİ varyant `vry-cc03…` (Bej kaydı, 12:01:59). Renksiz varyant silinmedi;
  günlükte "silindi" yok. İkisi birden duruyor.
- Silinen varyant arşivi boş; eski varyant tabloları yalnız bugünkü iki varyantın görünümü.
- Tanımlar'da GERÇEK bir renk kaydı "Standart" var (`renk-mwbwi57k-hftl`, barkod 21, ton 109). Bu karta bağlı değil.
- DENEME ÜRÜN reçetesinde bu hammaddenin iki satırı: `…19dt` Bej (model 1009 - Bordo Süet) ve `…l9bs` Standart (model 1068 - Siyah),
  ikisi de renkId'siz.
- 12:05 KR081 ("Bej" ile kimliğin adı "Standart"), 1.744.48, bekleyen yazma bırakıldı → reçete değişikliği yazılmadı.

## Neden iki satır
1.744.48 renk eklerken renksiz varyantı yalnız stoksuz VE hareketsizse yerine koyar (`urunRenkEkleHali`), değilse yeni varyant ekler ve
renksizi ancak hiçbir engel yoksa (hareket, stok, sipariş, üretim, reçete bağı — `standartYerTutucuyuKaldir`) kaldırır. Burada
renksiz varyantın reçete bağı var (`…l9bs`). İstemcinin hareket listesi iptalleri SAYMAZ (`stok_hareketleri` görünümü `not iptal`);
12:01'de 11:50 hareketi henüz iptal edilmemişse o da engeldi. Sonuç: koruma doğru çalıştı, işlem görmüş varyant sessizce silinmedi.

## Ekranın yanılttığı yer
- Renksiz varyantın adı boş yazılıyor (`olcuGoster`), ama satırın kodları (0021 · 109) Tanımlar'daki "Standart" kaydından AD ile
  bulunuyor (`renkTanimiBul`: kimlik yoksa ad). Renksiz satır gerçek bir rengin kodlarını taşıyor gibi görünüyor.
- Aynı ad eşlemesi reçetede de çalıştı: 1.744.48, "Standart" satırına Tanımlar'daki "Standart" kaydının kimliğini verip adı Bej yaptı → KR081.
- Başlık "1 renk" diyor (yer tutucu sayılmıyor), tabloda iki satır var.
