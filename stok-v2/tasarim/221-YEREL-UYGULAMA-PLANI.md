# 221 — Yeni stok modelinin YEREL aşamalı uygulama planı (3. sürüm, 12 Aralık 2026)

3. sürüm (kullanıcı, 12 Aralık): "A1 temelini, rapordaki sınırlarla kabul ediyoruz." A1-E başlar — önce ekran kapsamı ve kullanıcı akışı
(`222-A1E-EKRAN-KAPSAMI.md`). Kayda geçen dört karar: (1) S-3'ün tam mali bütünlüğü **A4'ün zorunlu kabul ölçütü** (A4-S3); A1'de
"tamamlandı" gösterilmez. (2) Eski rezervasyonlu alış siparişinin D1'deki iptal engeli **geçiş önkoşulu** (§6, G-1). (3) Üretimdeki
rezervasyon bağının (`uretim.rezervasyon_siparis_id`) korunması **A2 / A3'ün açık kabul ölçütü** (A2-R, A3-R). (4) A1'deki "yeni tablolar
oturumlu kullanıcıya okunur" erişim kalıbı ücret ve maliyet tablolarına KENDİLİĞİNDEN uygulanmaz; onların okuma yetkisi A4'te ayrıca
sınırlandırılır (A4-O). Yerel dönem açma işlevi hiçbir kullanıcı ekranına konmaz.


2. sürüm (kullanıcı, A0 + A1 başlamadan dört netlik): istek kimliği aynı içerik → önceki sonuç / farklı içerik → ret (F-2); anahtar
kapalıyken yeni yol, açıkken eski yol yazamaz, ikisinin birlikte yazdığı ara durum yok (Ö-1, Ö-2, Ö-2a); değişmezlik denetimi yalnız
dokunulmaması gereken tablolarda, yeni fişlerin beklenen kayıtları ayrıca (V-1); geri alma örnek hareketli kopyada da, veri
kaybettirecekse onaysız çalışmaz (Y2). Teknik karar (aşağıda): yeni fiş ve satırlar ayrı tablolarda, mevcut tablolara sütun eklenmez.

Dayanak: `220-STOK-URETIM-FIS-MODELI.md` (21. sürüm). Bu belge YALNIZ PLANDIR; kod yazma onayı değildir, her aşama ayrıca başlatılır.

Kullanıcı (11 Aralık): "Yeni modeli önce yalnız yerelde hazırlamak için aşamalı uygulama planını çıkar. İlk aşama depo, birim dönüşümü,
dönem ayrımı, stok fişi ve bakiye kuralları olsun. Her aşamanın kapsamını ve kabul ölçütlerini belirt. Beş siparişe ve mevcut kayıtlara
dokunma. Deneme projesine kurulum, canlı geçiş, arşivleme ve sayım açılışı bu aşamanın dışında kalsın." — Amaç: bütün tasarımı tek
seferde değiştirmek yerine, önce diğer akışların dayanacağı stok temelini kurmak.

## 0. Sınırlar (bütün aşamalar için)

| Yapılır | Yapılmaz |
|---|---|
| Yerel PostgreSQL kopyasında (canlıya hizalı `den210` şablonundan türetilen ayrı veritabanları) yeni tablo / işlev / görünüm | Canlı veritabanında herhangi bir sorgu, kurulum ya da yazma |
| Ayrı dalda SQL dosyaları (uygula + geri al çifti), sınama betikleri, belge | Deneme projesine kurulum |
| Yerel sınama verisi (sınama içinde üretilir, sınama sonunda veritabanıyla birlikte silinir) | Beş açık sipariş (SAT-1005 / 1006 / 1007 / 1018 / 1021) ve canlıdaki hiçbir kayıt — okunmaz da, değiştirilmez de |
| Mevcut istemciyle (485) yan yana çalışabilirliğin yerelde ölçülmesi | Canlı geçiş (kesim), D0 arşivleme, sayım açılışı, `main`'e birleştirme, `surum.json`, yayın |
| | Mevcut tabloların mevcut satırlarının içeriğini değiştirmek (yerel kopyada bile — eklenen sütunlar hariç, bkz. A1.3) |

Teknik kararlar (gerekçeli, kullanıcıya sorulmadı — işi değiştirmez):

| Konu | Karar | Gerekçe |
|---|---|---|
| Dal | `main`'den ayrı uygulama dalı (`claude/model2-yerel`); tasarım dalı `claude/485-gecis-plani` değişmez | Tasarım ile uygulama karışmasın; her aşama ayrı commit dizisi |
| Dosya yeri / numara | `stok-v2/model2/` altında `M1-...sql` (uygula) + `M1-...-geri-al.sql`; sınamalar `test/model2/` | Mevcut 2xx güvenlik dizisiyle karışmasın |
| Ad öneki | Yeni işlevler `stk2_` (ör. `stk2_fis_yaz`); tablolar 220 §3.2'deki adlar | Eski `stk_yaz` / `fis_kes` ile çakışma ve yanlış çağrı olmasın |
| Eklemeli kurulum — yeni defter ayrı | A1 mevcut tablolara sütun EKLEMEZ, var olan işlev / görünüm gövdelerini değiştirmez. D1 stok fişleri ve satırları yeni tablolarda (`stk2_fis`, `stk2_hareket`, `donem_id` NOT NULL); D0 = mevcut stok tabloları BÜTÜNÜYLE. Mevcut tablolara eklenen tek şey yol koruma tetikleyicisi (Ö-2) | 220 §3.2 / §9.3 taslağı yeni satırları `stk_hareket`'e koyuyordu; yerel kopyada şu üç sorun görüldü: (1) eski `stk_stok` / `stok_hareketleri` / `varyantlar` görünümleri D1 satırlarını da toplardı — "iki dönemi toplayan bakiye yok" kuralı için bu görünümleri değiştirmek gerekirdi; (2) `stk_fis`'e her yazmada eski tetikleyiciler (rezervasyon, cari tutar, fiş kapısı) çalışırdı; (3) `stk_fis` para fişleri (bağımsız mali, §9.7) dönemsiz sürmeli. Ayrı defterle üçü de yapıdan gelir; Fişler ekranı iki kaynağı A1-E'de ortak görünümle okur |
| Model anahtarı = açık dönem | Tek satırlık `stk2_ayar.acik_donem` (kurulumda D0). D0 açıkken eski yol yazar, YENİ YOL YAZAMAZ; D1 açılınca eski yol YAZAMAZ. İki yolun yazma kapısı aynı satırın kilidinden okunur (eski yol paylaşımlı, açma işlemi özel kilit) → birlikte yazabildikleri ara durum yok. Açma yalnız Yönetici, yalnız yerel sınamada çağrılır; gerçek açma kesim işidir (kapsam dışı) | Kullanıcı netliği 2; tek kilit noktası yarışı yapıdan kapatır |
| Sunucu önce, ekran sonra | A1 sunucu + SQL sınamaları; ekranlar A1-E (ayrı alt aşama) | Kurallar sunucuda; ekran ancak sunucu kabul edildikten sonra ona bağlanır |
| Sınama aracı | Node + `pg` (205–210 turundaki yerel sınamalarla aynı yöntem); her sınama kendi veritabanını şablondan açar, sonunda siler | Önceki tur (205–210) altyapısı; sınamalar birbirini kirletmez |

## 1. Aşamalar — genel görünüm

| Aşama | Kapsam | Bağımlı olduğu | 220 dayanağı |
|---|---|---|---|
| **A0** | Yerel taban, sınama iskeleti, "eski satırlar değişmedi" kanıt aracı | — | §9.2 anlık görüntü fikri |
| **A1** | **Stok temeli:** depo · birim dönüşümü · dönem ayrımı · stok fişi (depo konumlu fiziksel fişler) · bakiye kuralları · kaynak bağı ve geri alma · durdurma anahtarı | A0 | §3.1–3.5, §3.3 (fiziksel depo fişleri), §4 kural 1, 8–10, §5, §9.3, §9.7 |
| A1-E | A1'in ekranları: Tanımlar > Depolar / Birimler, ürün kartında ana birim + varsayılan depo + izinli birimler, depo depo stok görünümü, GİR / ÇIK / TRF fiş ekranı, fiş ayrıntısı + geri alma (SAY: 222 §10 açık karar) | A1 kabul | §3.4 Görünüm, §8 |
| A2 | Ayırma ve yolda: `stk_tahsis`, `stk_yolda_bag`, AYR / ÇÖZ / DEV / YOL, mal kabul ALG (siparişli + siparişsiz S3), tartım (T, S9) | A1 | §3.3, §3.5b, §4 kural 2, 4–7 |
| A3 | Üretim malzemesi: `uretim_adim`, `uretim_ihtiyac`, UST / TÜK / İAD / AKT, usta bakiyesi, model sürümü (üretim başına) | A2 | §3.3, §4 kural 3, §6 |
| A4 | Mali ayrım: mali fiş ↔ stok fişi bağı, S1 muhasebe onayı, M3 sunucu koruması, fiyat / fatura durumu, maliyet (3.8), M4 belgeleri | A1 (A2–A3 ile paralel başlayabilir) | §3.6–3.9 |
| A5 | Satış birimi ve koli (S5), mamul ambalajı + çeki (3.11), AMB / AMİ (S10) | A1, A4 | §3.5a, §3.11 |
| A6 | Fason ve dönem hakedişi (F, S7, S8) | A3, A4 | §3.10, §3.10a |
| A7 | Yerel bütünleşik doğrulama: bölüm 7 sayısal örneği uçtan uca, bölüm 6 madde 4 yarış çiftleri, performans, eski / yeni yan yana; **yerel** kesim provası (yalnız yerel kopyada) | A1–A6 | §6, §7, §9.6 |
| *(kapsam dışı)* | Deneme projesine kurulum, canlı kesim, D0 arşivi, sayım açılışı | ayrı onay | §9.8 adım 5–6 |

Her aşama bitince: kabul ölçütleri tablosu doldurulur (geçti / kaldı + çıktı dosyası), ilk başarısız koşular silinmeden kayda geçer,
DEVAM-NOTU güncellenir, kullanıcıya sonuç ve bir sonraki aşama sorulur. Bir aşamanın kabulü bir sonraki aşamayı kendiliğinden başlatmaz.

## 2. A0 — Yerel taban ve sınama iskeleti

**Kapsam**
- `m2_taban`: `den210`'dan (485 + 210, canlıya hizalı şema) kopya. Canlı veri YOK; yalnız şema + yerel sınama satırları.
- `test/model2/ortak.js`: şablondan veritabanı aç / kapat, SQL dosyası uygula, sonuç karşılaştır.
- **Değişmezlik aracı:** mevcut her tablo için satır sayısı + içerik md5'i (eklenecek yeni sütunlar hariç). Her aşamanın önce / sonra
  karşılaştırmasında kullanılır.
- Uygula / geri al gidiş-dönüş aracı: geri al sonrası şema dökümü (`pg_dump --schema-only`) kurulum öncesiyle aynı mı.

**Kabul ölçütleri**

| # | Ölçüt |
|---|---|
| A0-1 | `m2_taban` şema md5'i kayıtlı; `den210` ile aynı. |
| A0-2 | Değişmezlik aracı DOKUNULMAMASI GEREKEN tablolara uygulanır (kurulumdan önce var olan bütün `public` tabloları); bilerek bozulan bir satırı yakalar (negatif sınama), bozulmamışta "aynı" der. Yeni defterler bu araçla değil V-1 ile denetlenir. |
| A0-3 | Boş bir uygula / geri al çiftiyle gidiş-dönüş şema dökümü aynı. |

## 3. A1 — Stok temeli (ilk aşama)

### A1.1 Depo (220 §3.4, karar D)

**Kapsam:** `stk_depo` (kimlik, ad, açıklama, aktif, sıra); işlevler: ekle, ad değiştir, pasife al, aktif et, sil. Dört başlangıç deposu
YEREL sınama verisi olarak (Kesimhane, Taban, Mamul, Ortak). Ürün kartına `varsayilan_depo_id` (A1.2 ile birlikte).

**Kabul ölçütleri**

| # | Ölçüt |
|---|---|
| D-1 | Aktif depolar arasında ad tekil (büyük / küçük harf, baş / son boşluk duyarsız); ikinci "kesimhane " reddedilir. |
| D-2 | Ad değişikliği hiçbir fiş, satır, bakiye ya da ürün kartında satır değiştirmez (değişmezlik aracı + sayım). |
| D-3 | Pasife alma şunlardan biri varsa reddedilir ve hepsini listeler: fiziksel bakiye ≠ 0, varsayılanı bu depo olan ürün kartı (A2'den sonra: tahsis, açık alış hedefi). |
| D-4 | Pasif depoya yeni fiş satırı yazılamaz (her fiş türü); geçmiş satırlar okunur; yeniden aktif edilebilir. |
| D-5 | Hareketi ya da varsayılanı olan depo silinemez; hareketsiz depo silinir (çöp kalıbı). |
| D-6 | Fiziksel satırda depo boş olamaz (sunucu reddi, istemci atlansa da). |

### A1.2 Birim ve dönüşüm (220 §3.5, karar B)

**Kapsam:** `birim` (kimlik, ad, kısa ad, aktif), `birim_donusum` (genel: 1 m = 100 cm …), `urun_birim` (ürün başına doğrudan katsayı,
kaynak genel / ürüne özgü, kullanım alanları, aktif); ürüne `ana_birim_id`, `ondalik`, `adim`. Bugünkü birim ad listesinden kimlikli
birime eşleme önerisi YEREL kopyada üretilir (eşleşmeyen listelenir, tahminle bağlanmaz) — canlıdaki ürünlere yazılmaz.
Çevirme işlevi: girilen miktar + birim → ana miktar (sunucuda), hassasiyet denetimi.

**Kabul ölçütleri**

| # | Ölçüt |
|---|---|
| B-1 | Ana miktar = girilen × `urun_birim` katsayısı; zincir çıkarımı yok (m→cm tanımlı, cm→mm tanımlı, ürüne m→mm yoksa ret). |
| B-2 | İstemcinin gönderdiği ana miktar farklıysa ret ("bayat katsayı"); aynıysa kabul. |
| B-3 | `ondalik` / `adim`a oturmayan ana miktar reddedilir; ileti en yakın iki geçerli değeri verir; sessiz yuvarlama yok. Girilen > 0 iken ana miktar 0 olamaz. |
| B-4 | Satır girilen miktar + girilen birim + kullanılan katsayı + ana miktarı birlikte saklar; katsayı sonra değişince eski satırların hiçbiri değişmez (md5). |
| B-5 | Ürünün ilk hareketinden sonra `ana_birim_id` sıradan güncellemeyle değiştirilemez (sunucu reddi); hareketsiz üründe değişir. |
| B-6 | Ürüne izinli olmayan ya da o kullanım alanında izinli olmayan birimle satır reddedilir. |
| B-7 | Birim adı değişikliği yeni birim / yeni bakiye açmaz; bakiye anahtarında birim yok. |
| B-8 | Eşleme önerisi raporu: bugünkü her ürün birim adı → birim kimliği ya da "eşleşmedi" (yerel sınama verisinde). |

### A1.3 Dönem ayrımı (220 §9.3)

**Kapsam:** `stk2_donem` (kimlik D0 / D1…, sıra, başlangıç, durum açık / kapalı); tek açık dönem kısıtı; `donem_id` NOT NULL yeni
defterlerde (`stk2_fis`, `stk2_hareket`, `stk_bakiye`, `stk_kaynak_bag`). D0 = mevcut stok tabloları bütünüyle (sütun eklenmez, teknik
karar yukarıda). `stk2_ayar.acik_donem` (kurulumda D0) ve iki yolun yazma kapısı.
Ortak okuma görünümleri: `stk2_bakiye_v` (açık dönem), `stk2_eski_bakiye_v` ("eski bakiye (arşiv)", yalnız D0).

**Kabul ölçütleri**

| # | Ölçüt |
|---|---|
| Ö-1 | D0 açıkken (anahtar kapalı): eski yol bugünkü gibi yazar (Y1); YENİ YOL YAZAMAZ — her `stk2_` stok yazma işlevi ve yeni defterlere doğrudan INSERT / UPDATE / DELETE reddedilir. |
| Ö-2 | D1 açıkken: eski yolun stok yazması — stok ailesi `stk_fis` ekleme / güncelleme / iptal, `stk_hareket`, `stok_rezervasyonlari`; eski işlevle ya da doğrudan — veritabanı kuralıyla reddedilir. Bağımsız mali fiş (`stk_fis` para ailesi) sürer (§9.7). |
| Ö-2a | Ara durum yok: açma işlemi ile eşzamanlı eski yazma ve eşzamanlı yeni yazma (iki sıra, yapay genişletilmiş pencere) sınamasında her yazma ya açmadan önce eski yolla ya sonra yeni yolla kesinleşir; aynı anda ikisinin de kabul edildiği bir an yok. |
| Ö-3 | Aynı anda iki açık dönem oluşturulamaz (tekil kısıt; iki eşzamanlı açma denemesinden biri reddedilir). |
| Ö-4 | Yeni işlevler dönemi kilit altında kendisi okur; istemci `donem_id` gönderirse ret. |
| Ö-5 | `stk2_bakiye_v` yalnız açık dönem satırlarını toplar; D0 + D1 karışık veride D0 miktarı D1 bakiyesine girmez (iki dönemde aynı varyant). |
| Ö-6 | `konum` / `depo_id` boş D1 satırı reddedilir (ikinci denetim); dönem ayrımı bu sütunlara dayanmaz (ayrı defter + `donem_id`). |
| Ö-7 | Kurulum öncesi / sonrası mevcut tabloların sütunları aynı (yalnız yol koruma tetikleyicisi eklendi), içerik md5'i aynı. |

### A1.4 Stok fişi — depo konumlu fiziksel fişler (220 §3.3, §8)

**Kapsam:** tek yazma işlevi `stk2_fis_yaz(istek)` — bir kullanıcı işlemi = bir `islem_grubu` = tek sunucu işlemi; aynı istek kimliğiyle
tekrar gönderim ilk sonucu döner. A1'deki fiş türleri (yalnız depo konumu; tahsis / usta / mali yok):

| Kod | Fiş | Etki |
|---|---|---|
| GİR | Elle giriş (bugünkü "Giriş · Manuel" karşılığı) | depo + |
| ÇIK | Elle çıkış (neden zorunlu) | depo − |
| TRF | Depolar arası transfer (A1'de yalnız "serbest" kaynaklı; ihtiyaç kaynaklı TRF A2'de) | A −, B + aynı fişte |
| SAY | Sayım farkı (ileri düzeltme; gerekçe) | depo ± |
| AÇL / AÇD | Açılış ve açılış düzeltmesi — **yalnız mekanizma**, yerel sınama verisiyle; gerçek sayım açılışı kapsam dışı | depo + / ± |

Stok satırında tutar yok (220 §4 kural 11); değerli giriş maliyet bağı A4'te — A1'de GİR / AÇL "maliyet belirlenmedi" işaretiyle yazılır.

**Kabul ölçütleri**

| # | Ölçüt |
|---|---|
| F-1 | Grup ya bütünüyle yazılır ya hiç: grubun herhangi bir satırı reddedilirse (eksi, pasif depo, birim) hiçbir fiş / satır / bakiye kalmaz. |
| F-2 | Aynı istek kimliği + AYNI içerik → yeni fiş yazılmaz, ilk sonuç aynen döner (eşzamanlı iki gönderimde de yalnız biri yazar). Aynı istek kimliği + FARKLI içerik → ret, hiçbir şey yazılmaz. Başarısız (geri alınmış) istek aynı kimlikle yeniden denenebilir. Geri alma isteği için de aynı kural. |
| F-3 | TRF: A çıkışı = B girişi (aynı varyant, aynı ana miktar, aynı fiş); A = B ya da pasif depo reddedilir; toplam fiziksel değişmez. |
| F-4 | ÇIK / SAY − / TRF: seçilen deponun bakiyesi yetmezse ret; ileti diğer depolardaki miktarı GÖSTERİR, başka depodan düşmez, bölmez. |
| F-5 | Her satır `donem_id` (açık), `depo_id`, `konum = depo`, birim dörtlüsü (A1.2) ile yazılır; biri eksikse ret. |
| F-6 | ÇIK / SAY − nedensiz reddedilir; neden kimlikli listeden. |

### A1.5 Bakiye kuralları ve kaynak bağı (220 §3.2 `stk_bakiye`, `stk_kaynak_bag`, §4, §5)

**Kapsam:** `stk_bakiye` (varyant, depo) — aynı işlemde güncellenir, satır kilidi kilit noktası; `stk_kaynak_bag` — her azaltan satır
beslendiği artıran satırlara (aynı depo; en eski açık giriş önce). Geri alma (`stk2_geri_al`) = iptal işareti + kaynak bağı denetimi.
Denetim sorgusu (salt okur): Σ satır = bakiye, Σ kaynak bağı = azaltan satır, D0'a yazma 0.

**Kabul ölçütleri**

| # | Ölçüt |
|---|---|
| K-1 | Hiçbir işlem sonunda (varyant, depo) bakiyesi < 0 olamaz; eksiye düşüren grup bütünüyle geri alınır. Kırpma yok. |
| K-2 | Her işlemden sonra denetim: Σ geçerli satır (açık dönem) = `stk_bakiye` — rastgele 1.000 işlemlik dizide her adımda. |
| K-3 | Her azaltan satırın Σ kaynak bağı = kendi miktarı; bağlar aynı varyant + aynı depoyu gösterir. |
| K-4 | Tüketilmiş (kaynak bağı olan) bir girişin geri alınması reddedilir ve bağlı çıkışları listeler; bağsız giriş geri alınır. |
| K-5 | Çıkışın geri alınması bağlarını çözer, bakiye geri gelir; aynı fişin ikinci kez geri alınması ikinci etki yaratmaz. |
| K-6 | Eşzamanlılık (iki bağlantı, iki sıra, yapay genişletilmiş pencere — 208 yöntemi): aynı depo-varyantta çift ÇIK, ÇIK ↔ TRF, TRF A→B ↔ TRF B→A, giriş geri alma ↔ o girişten çıkış, depo pasife alma ↔ o depoya fiş, ana birim değişikliği ↔ ilk fiş. Her çiftte: eksi yok, yarım kayıt yok, kilitlenme ölçülür ve raporlanır ("kilitlenme yok" ölçülmeden denmez). |
| K-7 | Denetim sorgusu bilerek bozulmuş bakiyeyi yakalar (negatif sınama). |

### A1.6 Durdurma anahtarı (220 §9.7)

**Kapsam:** `stk2_ayar.stok_yazma_durduruldu` (+ neden, zaman); yalnız Yönetici rolü değiştirir. Açıkken her `stk2_` stok yazma işlevi
grubun başında açık iletiyle reddeder.

**Kabul ölçütleri**

| # | Ölçüt |
|---|---|
| S-1 | Anahtar açıkken her A1 fiş türü reddedilir; ileti nedeni içerir; hiçbir satır yazılmaz. |
| S-2 | Yetkisiz rol anahtarı değiştiremez (RLS / işlev denetimi). |
| S-3 | Stok satırı içeren grup bölünemez: anahtar açıkken grubun mali yarısı ayrıca yazılamaz (A1'de mali fiş yok — ölçüt A4'te tamamlanır; A1'de kural yeri ve sınaması hazırlanır). |

### A1 — Yan yana çalışma (eski yol bozulmadı)

| # | Ölçüt |
|---|---|
| Y1 | A1 kurulu, model kapalı yerel kopyada mevcut sınamalar AYNI: `./yap.sh` temiz, `./test/kosu.sh` senaryoları AYNI (oynak olanlar tek başına yeniden), 205–210 turundaki yerel zincir sınamaları 210 tabanındaki sonuçla aynı. |
| Y2 | Geri alma iki kopyada: (a) boş kurulum → şema dökümü A1 öncesiyle aynı; (b) örnek hareketler yazılmış kopya → onaysız geri alma REDDEDİLİR, kaybolacak kayıtların sayısını söyler, hiçbir nesne / satır değişmez; açık onay ayarıyla çalışır, şema A1 öncesiyle aynı, eski tabloların içerik md5'i aynı. Veri kaybettiren geri alma sessizce çalışmaz. |
| V-1 | Yeni fişlerin oluşturduğu kayıtlar ayrıca, sınamanın elle yazılmış beklenen değerleriyle doğrulanır: fiş başlığı (tür, dönem, istek), her satır (varyant, depo, konum, girilen miktar / birim / katsayı / ana miktar, işaret), `stk_bakiye`, `stk_kaynak_bag`; beklenmeyen fazla satır da hata. |
| Y3 | A1 SQL dosyaları: canlı tablolarına veri yazan deyim yok (yalnız CREATE / ALTER ADD COLUMN + yeni tablolara sınama verisi sınama betiğinde); denetleyici betik bunu tarar. |

**A1 durumu (12 Aralık):** temel KABUL EDİLDİ (kullanıcı, rapordaki sınırlarla — `stok-v2/model2/A1-RAPOR.md`, dal `claude/model2-yerel`). S-3 açık: A4-S3'e taşındı, tamamlandı gösterilmez.

**A1 bitti sayılır:** A0-1…3, D-1…6, B-1…8, Ö-1…7 + Ö-2a, F-1…6, K-1…7, S-1…2, Y1…3, V-1 geçti; S-3'ün A4'e kalan kısmı açıkça yazılı;
başarısız ilk koşular ve düzeltmeleri kayıtta.

## 4. Sonraki aşamaların kabul ölçütleri (özet; her aşama başlarken ayrıntılandırılır)

| Aşama | Ana kabul ölçütleri |
|---|---|
| A1-E | Ekranlar yalnız `stk2_` işlevleri ve ortak görünümleri kullanır (kendi bakiye hesabı yok); depo depo görünüm sunucu görünümüyle aynı sayıyı verir; fiş ekranında birim seçimi yalnız izinli birimler; ret iletileri sunucudan aynen; yerel dönem açma işlevi hiçbir ekranda yok; yeni senaryolar `altin-*` ile; mevcut senaryolar AYNI. Ayrıntılı kapsam ve ölçütler: `222-A1E-EKRAN-KAPSAMI.md`. |
| A2 | §4 kural 2, 4–7 her işlemden sonra denetimle; aynı stok iki işe ayrılamaz; ALG bağlı payı aynı fişte yolda → tahsis; siparişsiz kabul cari yazmaz; sapmalı tartım onaysız stok yazmaz (S9); ayrılmış malın başka depodan karşılanmaması. **A2-R (zorunlu):** yeni model açıkken eski yolun üretim rezervasyon bağını (`uretim.rezervasyon_siparis_id`) eklemesi / değiştirmesi / kaldırması reddedilir (A1'de bu bağ korumada DEĞİL — A1-RAPOR §0.2); yeni modelde aynı bilgi tahsis kaydından gelir ve eski bağ ile çift sayılmaz. Ayrıntılı kapsam ve ölçütler: `223-A2-KAPSAM.md` (12 Aralık; iki açık karar S-A2-1 / S-A2-2). |
| A3 | §4 kural 3 (usta denkliği) ve kural 7 (eksik); UST yalnız seçilen depodan; İAD yalnız fiilen gelen; model sürümü 1 / 2 karışmaz; bölüm 6'daki eski ↔ yeni ters kilit çiftleri ölçülür. **A3-R (zorunlu):** üretimin rezervasyon bağı üretim işlemlerinde (İşi Ver, Teslim Al, iptal, silme) korunur: model sürümü 1 üretimde eski bağ değişmeden kalır ya da yalnız eski yolun kendi kuralıyla değişir; model sürümü 2 üretimde bağ yalnız tahsis fişleriyle kurulur / çözülür; iki sürümde de bağı sessizce düşüren yol yok (önce / sonra sınaması). |
| A4 | Stok satırı cariye yazmaz; kesin cari yalnız kesin mali fişten; bekleyen talep bakiyeye girmez; yetkisiz okuma tutar indirmez (M3, RLS sınaması); maliyet hesap anında son 3 ay ortalaması. **A4-S3 (zorunlu; tamamlanmadan A4 bitti sayılmaz):** stok satırı içeren grubun mali yarısı ayrıca yazılamaz — (a) her mali yazıcı (cari / kasa / banka) stoklu grupta `stk2_mali_grup_kapi`'yı aynı işlemde çağırır, çağırmayan yazma yolu kalmaz (statik tarama + sınama); (b) "bağlı stok satırı zorunlu": mal / ürün taşıyan mali satır, aynı grubun geçerli stok satırına bağlı değilse reddedilir; (c) stok fişi reddedilince ya da geri alınınca grubun mali yarısı yazılmamış / birlikte geri alınmış olur; (d) bağımsız mali işlemler (tahsilat, ödeme, virman, ürünsüz alış / satış) sürer ve eski yoldaki ürünsüz satır belirsizliği (A1-RAPOR §0.1) yeni modelde kapanır. **A4-O (zorunlu):** ücret, maliyet ve tutar taşıyan yeni tablo / görünümlerde okuma `authenticated`'a toptan VERİLMEZ; A1'in okuma kalıbı bunlara uygulanmaz — okuma mali yetkiye göre RLS ya da yetkili işlevle; yetkisiz rol satır da sayı da alamaz (rol rol sınama). Ayrıntılı kapsam ve ölçütler: `229-A4-MALI-AYRIM-KAPSAMI.md` (13 Aralık, 3. sürüm: K-A4-1…10 kararları, uygulama dilimleri §8, kapı U / kapı C; ilk dilim ücret kimlikleri + yetkiler + teslimde ücret sabitleme; dilim 0 yerel ölçümü yapıldı — wm2 `stok-v2/model2/A4-0-RAPOR.md`). |
| A5 | Koli dağılımı sunucuda yeniden hesaplanıp uyuşmazsa ret; çeki stok yazmaz; koli başına tek ilk AMB; söküm iadesi ≤ tüketilen. |
| A6 | Teslimde cari yok; hakediş S1 onayıyla cariye; aynı iş miktarı iki hakedişe girmez; mahsup toplamı ≤ ödeme. |
| A7 | Bölüm 7 örneğinin bütün ara ve son sayıları; bölüm 6 madde 4'teki bütün çiftler iki sırayla; yerel kesim provası (9.4 kapısı, 9.6 adımları) yalnız yerel kopyada; performans ölçümü raporlanır. |

## 5. A1 iş sırası ve tahmini çıktı

1. A0 (taban, araçlar) → 2. A1.2 birim (bağımsız, saf hesap önce) → 3. A1.1 depo → 4. A1.3 dönem + model anahtarı →
5. A1.5 bakiye + kaynak bağı şeması → 6. A1.4 `stk2_fis_yaz` + geri alma → 7. A1.6 durdurma → 8. eşzamanlılık (K-6) →
9. yan yana (Y1–Y3) → 10. A1 raporu: `stok-v2/model2/A1-RAPOR.md` (her ölçüt: geçti / kaldı, çıktı dosyası, ilk başarısız koşular).

Çıktılar: `stok-v2/model2/M1-temel.sql`, `M1-temel-geri-al.sql`, `test/model2/*.js`, ham çıktılar `test/model2/cikti/`, rapor.
Hiçbiri canlıya, deneme projesine, `main`'e gitmez.

## 6. Geçiş önkoşulları (kesimden ÖNCE sağlanmalı; kesim kapsam dışı, A7 yerel provada ölçülür)

| # | Önkoşul | Dayanak |
|---|---|---|
| G-1 | **Eski rezervasyonlu alış siparişleri:** D1 açıkken eski yolun sipariş iptali / silmesi, rezervasyonu dolu alış kalemine dokunduğu için bütünüyle reddedilir (M2003). Kesimden önce rezervasyonu dolu açık alış siparişleri salt okur sorguyla listelenir ve her biri için yol belirlenir (D0'da kapatma ya da yeni modelde karşılığının açılışı); liste boşalmadan / her satırın yolu kayda geçmeden kesim yapılmaz. Yerel provada: rezervasyonlu alış siparişi olan kopyada D1 açılınca iptal reddi ölçülür, önkoşul denetimi bu kopyada "geçmez" der. | A1-RAPOR §0.2, REZ-1 |
| G-2 | **Açık eski (sürüm 1) üretimler (G-A4-2, kullanıcı kararı 13 Aralık):** eski üretimler D1'de bitirilmez, yeni geçiş yolu açılmaz. Kesimden önce aşaması `Tamamlandı` olmayan (Planlandı dahil) ya da tamamlanmamış eski işi kalan her üretim D0'da kapatılır (ya da kaldırılır). Liste: canlıda salt okur `stok-v2/model2/G2-eski-uretim-onkosul.sql` (ÖZET GEÇER / GEÇMEZ + üretim satırları, nedenleriyle); M4 kuruluysa `stk2_a4_acik_eski_uretim_v`. M4 kuruluyken D0 → D1 dönem değişimi açık eski üretim varken M2410 ile durur. D1'de eski üretimin eski yoldan teslimi açık iletiyle reddedilir (mal satırı M2080 — S-3 gevşemedi; ürünsüz işçilik M2402). | 229 §7 G-A4-2, A4-1-RAPOR §2.2 |
