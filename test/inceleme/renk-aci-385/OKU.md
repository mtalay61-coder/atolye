# Renk açı fotoğrafları — aday 1.744.385 / geri dönüş 1.744.386 (9 Aralık)

> **GEÇERSİZ — yerini 1.744.401 / 1.744.402 aldı** (`test/inceleme/renk-aci-401/OKU.md`). 385 / 386 derlendi ama yayınlanmadı; inceleme
> (PR #421) üzerine istemci (yanıt kaybı doğrulaması) ve SQL (tablo yetkileri) değişti. Bu dosya kayıt içindir.

Kullanıcı: "Stok kartında renklere 1'er tane foto ekleyebiliyor, bunu artıralım; örnek olarak 1 rengin 5 açısını yandan, üstten,
önden v.s. şekilde fotolarını ekleyebilelim."

Kullanıcı kararları (soru–cevap):
- **Depolama: AYRI TABLO** (`urun_renk_gorselleri`). İlk seçim "yeni sütun"du; açılışın `urunler?select=*` okuduğu, sütunun her
  açılışta bütün fotoğrafları indireceği anlatılınca ayrı tablo seçildi.
- **Açı adı: sabit + serbest** — Önden, Yandan, Arkadan, Üstten, Alttan; listede yoksa ad yazılır. Renk başına **en fazla 5** açı.
- **Görünüm: kart + katalog.**

## 1. Ne yapıldı

| Parça | Dosya | Ne |
|---|---|---|
| Sunucu (ayrı, isteğe bağlı) | `urun-renk-gorselleri.sql` | Yeni tablo + satır kuralı + RLS / yetki. Kullanıcı Supabase SQL Editor'da çalıştırır. |
| Geri alma | `urun-renk-gorselleri-geri-al.sql` | Tabloyu SİLMEZ: adını `urun_renk_gorselleri_kapali` yapar, yetkiyi kaldırır → istemcide özellik kapanır, fotoğraflar durur. |
| İstemci | `src/116-renk-aci-gorsel.jsx` (yeni) | Okuma / ekleme / silme, kart düğmesi + pencere, katalog şeridi. |
| Kart | `src/160-urunkarti.jsx` | Renk satırında ana foto kutusunun yanında kamera düğmesi `n/5`; liste yalnız kart AÇIKKEN okunur. |
| Katalog | `src/152-stok.jsx` | Detaydaki 280'lik büyük kutu `KatalogAciGorseli` oldu: açı varsa altında şerit, dokunulan açı büyük kutuda. |
| Arşiv adı | `src/077-cop.jsx` | Sunucu arşivinde "Renk açı fotoğrafı". |
| Sürüm | `src/015-sabitler.jsx` | 1.744.385, not + geçmiş. |
| Test köprüsü | `test/gercek-pg-kopru.js` | Jetondaki `sub` artık e-postadan türetilen sabit UUID (gerçek Supabase gibi). Eskiden e-posta konuyordu; arşiv tetikleyicili tablolarda köprüden SİLME "invalid input syntax for type uuid" ile düşüyordu (bu sınamada ortaya çıktı). Uygulama kodu değil. |

Ana renk fotoğrafı (`urunler.renk_resimleri`) **olduğu gibi** kaldı: ekleme / değiştirme / silme yolu aynı, bütün öteki ekranlar (fiş,
sipariş, üretim, rapor, fiyat listesi…) yalnız onu kullanır.

### Davranış
- Kart açılınca ürünün açı LİSTESİ (görselsiz: id, renk, açı, sıra) bir istekle okunur. Görseller yalnız açılan rengin / katalogda
  seçili rengin açıları için `id=in.(…)` ile çekilir. Yerel depoya (IndexedDB) yazılmaz.
- Ekleme: açı seçilir (ilk boş sabit açı önerilir; "Diğer" ile ad yazılır) → Galeriden / Fotoğraf Çek → fotoğraf ana fotoğrafla aynı
  yolla küçültülür (+ firma damgası) → sunucuya gönderilir → **sunucu satırı geri döndürünce** ekranda görünür.
- Silme: iki dokunuş (ilki sorar). Sunucu silinen satırı döndürmezse (başka cihaz silmiş) liste yeniden okunur, açık ileti.
- Hata: ileti pencerede; ekranda hiçbir şey değişmez. Sunucu reddinde (5 dolu, aynı ad, yetki) liste yeniden okunur. Bekleyen yazma
  defterine DÜŞMEZ (kullanıcı kararı: onay gelmeden gösterilmez; "sonra gönderilir" yok). Çevrimdışı kilit ve yazma kapısı aynen geçerli.
- Tablo yoksa: kart düğmesi "—" (üstünde sebep), pencerede "Açı fotoğrafları kapalı: sunucuda `urun_renk_gorselleri` tablosu yok
  (urun-renk-gorselleri.sql çalıştırılmamış ya da geri alınmış)…", katalogda küçük "Açı fotoğrafları kapalı" notu. Bulut bağlı değilse
  (yerel / tanıtım kurulumu) düğme hiç çizilmez.
- Renk bağı: varyantın renk kimliği (`renk_id`; stok v2'de 045 kimlik deposundan). Renk adı Tanımlar'da değişirse açılar kaybolmaz.
  Ürünün aynı adlı iki farklı renk kimliği varsa tahmin edilmez, ad anahtarına düşülür.

## 2. Sunucu kuralları (`urun-renk-gorselleri.sql`)
- Tek seferlik: tablo varsa durur ("ikinci kez çalıştırılmaz"); önkoşul `yetki_var_mi` (rls-yazma.sql); postgres rolü.
- `giris_yapmis_hersey` (yalnız authenticated), anon'a yetki YOK — ERP'nin bugünkü modeliyle aynı.
- Satır tetikleyicisi `urg_satir_koru`: ekleme / değiştirme → stok **kaydetme** ya da **düzenleme**; silme → stok **silme** ya da
  **düzenleme** (Yönetici her zaman; giriş kapalıysa herkes). Renk anahtarına işlem kilidi + en fazla 5. Açı adı kırpılır, 1–40 karakter.
  `ekleyen` jetondaki e-posta.
- Benzersiz: (ürün, renk anahtarı, küçük harf açı adı). Görsel `data:image/…`, en çok 2 000 000 karakter.
- `b3a_yazma_koru` kuruluysa bu tabloya da takılır; `arsive_kopyala_silinen` kuruluysa silinen açı sunucu arşivine düşer.
- Yabancı anahtar YOK (ürün çöpten geri gelebiliyor): ürün / renk kaldırılınca açı satırları kalır, ürünsüz okunmaz.

## 3. Sınamalar
- **Sunucu (yerel PG, `sunucu-sinama.sql` → `sunucu-sinama-cikti.txt`):** 5 açı eklenir, 6. ret (23514); başka renk aynı ad olur;
  aynı renk " önden " ret (benzersiz); geçersiz görsel / boş açı ret; kimliksiz renk `ad:Bej` anahtarı; stok-kaydetme yetkili personel
  ekler ama silemez (42501); yalnız üretim yetkili ve listede olmayan hesap ekleyemez (42501); anon okuyamaz; silme arşive düşer;
  dolu renge update ile taşıma ret; **eşzamanlı iki ekleme** (4 dolu renk, ilki 2 sn açık işlemde): biri girer, öteki bekler ve
  "en fazla 5" ile düşer (son sayı 5); geri alma: tablo kapanır, 13 satır kapalı tabloda durur, authenticated okuma 42P01; yeniden
  açma iki satırla, satırlar geri.
- **Ekran (gerçek PG köprüsü, `test/ekran/ekran-renk-aci.js` → `ekran-renk-aci.txt`): 24 geçti, 0 kaldı.**
  A (tablo yok): düğme "—" + sebep; pencerede kapalı kutusu, yalnız ana kare, ekleme yok; katalogda büyük kutu + "kapalı" notu, şerit
  yok; tabloya hiç yazma isteği yok. B (tablo var): sabit 5 + Diğer, ilk boş öneri; Önden sunucuya `renk_id` ile; "ÖNDEN" istemcide
  durur (POST yok); 5 açı → ekleme kapanır, düğme 5/5; onaylı silme (ilk dokunuş silmez) + arşiv; başka cihaz 5'i doldurmuşken ekleme
  → sunucu reddi, liste yenilenir; ağ hatası → "Sunucuya ulaşılamadı — kaydedilmedi", ekranda ve sunucuda yok, bekleyen defterde yok;
  katalog şeridi Ana + 4 açı, seçilen açı büyük kutuda (görsel sunucudakiyle aynı); liste isteği görselsiz, görsel istekleri yalnız id ile.
- **Tam koşu** (`kosu-385.txt`, KOSU_IS=6): birim testleri temiz, senaryolarda yalnız `standart-form` FARKLI; tek başına yeniden
  koşuldu, aynı fark: kart matrisi metni `"MİKTAR Renksiz 0 min: 0"` → `"MİKTAR —Renksiz 0 min: 0"`. Sebep bilinçli: renk hücresine
  eklenen açı düğmesi, senaryonun sahte bulutunda tablo olmadığından "—" (kapalı) yazar. `altin-standart-form.txt` bu satırla
  güncellendi; başka davranış değişmedi.
- Yetki reddinin ekrandaki metni ekranda ayrıca sınanmadı (sunucu sınamasında ölçüldü; istemci sunucunun Türkçe metnini gösterir).

## 4. Geri dönüş
- **1.744.386 = 1.744.370 kodu** (main `3d63b45` kaynağı + yalnız sürüm alanları). 370 HTML'inden farkı 9 satır: `<title>`, `SURUM`,
  `SURUM_NOTU`, hata ekranındaki sürüm, yeni `SURUM_GECMISI` kaydı (`fark-370-386.diff`).
- 386'ya dönülünce açı fotoğrafları görünmez ama **sunucuda silinmez**; tabloya dokunmaya gerek yok (386 tabloyu bilmez). Ana
  fotoğraflar etkilenmez. Tabloyu kapatmak ayrı ve isteğe bağlı karar (`urun-renk-gorselleri-geri-al.sql`).
- 385 yayına alındıktan sonra **371 kullanılamaz** (371 < 385): 356 koduna derin **390** (derlenmedi, sınanmadı — hazır değil).
- Cihazlar küçük numaraya kendiliğinden dönmez: 386'dan sonra özellik ancak 386'dan büyük yeni bir sürümle döner.
- Yayın sırası yirmi sekizinci düzen (167): aday 385 / geri dönüş 386; ambalaj 387 / 388; derin 389–400; 372–384 terk.

## 5. Sınırlar (bu kapsamda YOK)
- Ürün kopyalanınca (kopya / şablon / stoktan kopya) açılar kopyalanmaz.
- Yedekleme / geri yükleme (093) açıları içermez.
- Renk üründen kaldırılınca açıları sunucuda kalır (renk geri eklenirse yine görünür); ürün kalıcı silinse de satırlar kalır.
- Açı sırasını değiştirme ve açı adını sonradan düzenleme yok (sil + yeniden ekle).
- Fiyat listesi, fiş, sipariş, üretim ekranları ve site yalnız ana fotoğrafı kullanır.
- Kimliksiz (eski, `renk_id`'siz) renkte açılar ada bağlıdır; böyle bir rengin adı değişirse açıları görünmez olur.

## 6. Hash'ler (`hash.txt`)
- 385 HTML `90ffe24c635b151d61a7296139cc9ce94c954518f9ca4eb03a7cb031a96367cc`
- 386 HTML `06b9533d21520aac32a3d317f2d627080e0805e64eaeef0fc943a2cb8e7b2e6f`
- 370 HTML (değişmedi) `cdfcf06244a90e6f494b8abbbb3390771075a9a4f872dd55ab50dfc2a78f7f37`
- `urun-renk-gorselleri.sql` `48566c1c8777cfd0ce74aa310f26d5219d5c34dc5fed9944e48b86bfdde12d0c`
- `urun-renk-gorselleri-geri-al.sql` `d19eca5d0f206779ed4e9210970015858f57eb65b12f85612ea0e02899b9adbd`

Yapılmayanlar: main'e birleştirme, `surum.json`, canlı SQL, sürüm kapısı — her biri ayrı onay ister.
