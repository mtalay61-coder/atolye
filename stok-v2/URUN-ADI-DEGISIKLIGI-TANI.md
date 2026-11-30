### SF-261130001 "—" — HÜKÜM YOK (canlı sorgu sonucu bekleniyor)
`stok-v2/guvenlik/93-canli-sf-261130001-salt-okur.sql` (salt okur) dört durumu ayırır: GÖSTERİM SORUNU (veri tam, ad farklı) · fiyatsız cari
satırı · ortak kimliksiz stok satırı · ad aynı. Canlı sonucu gelmeden "gösterim sorunu" ya da "veri eksik değil" sonucuna VARILMAZ. Yerel
sınamada görülen iki ayrı mekanizma yalnız OLASI açıklamadır: BR. FİYAT "—" ad değişikliğinden (fiyat adla aranıyordu), TUTAR "—" satış
satırının eksi işaretinden. Canlı kayıtta cari satırının fiyatı ya da ortak kimliği eksikse bunlar geçerli olmaz.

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

## Önerilen düzeltme (ilk tasarım — UYGULANAN hâli aşağıda, 1.744.83)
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

## UYGULANAN DÜZELTME — 1.744.83 (dal `claude/urun-adi-kimlik`, canlıya / main'e / yayına GİTMEDİ)
Kullanıcı kararı (30 Kasım): fiş + gün sonu güncel adı kimlikten göstersin, işlem anındaki ad ayrıca korunsun, önceki belgeler ve canlı
geçmiş topluca değiştirilmesin; fiyat stok–cari satırını ortak kimlikle eşlesin; son alış / maliyet kimlikle, kimliksiz eski kayıtta tahmin
yok, belirsizlik görünsün. İlk tasarımdaki "ad geçmişi" (eski adla eşleştirme) UYGULANMADI — adla tahmin yasağına aykırı.

Ayrı commit'ler: `fe80847` (93 salt okur SQL) · `85760fe` (önce sınaması) · `98b7a58` (a) · `2f0f8a7` (b) · `3bbebd2` (c) · `bbc62c4` (b eki) ·
`4522b7a` (ekran sonuçları).

### Kimlik nasıl çözülür (074-urun-kimlik)
1. Cari satırındaki `urunId` — 1.744.83'ten sonra `fisYaz` yazar (bulutta `ek` içinde; şema göçü yok).
2. Yoksa ORTAK HAREKET KİMLİĞİ: fişin stok satırı ile cari satırı v1.41'den beri aynı kimliği taşır (sunucuda `stk_hareket.id = car_hareket.id`,
   fiş kesme yolu da aynı kimliği yazar — `fisKesCariSatiri`). Stok satırı kartın içinde olduğu için ürün kesin bilinir.
3. İkisi de yoksa kimlik BİLİNMEZ (null). Adla eşleştirme yok.

### Ne değişti
- Fişler / cari kartı / sipariş kartı: satırlar kimlikle gruplanır (aynı adlı iki kart birleşmez); ad = güncel kart adı, işlem anındaki ad
  parantezde (`data-fis-islem-adi`). Fiyat / kur / tutar / KDV aynı kimlikli cari satırından (`fisDetaySatirlari`); farklı fiyatlı satırlar ayrı
  satırda; eşleşmeyen satır fiyat uydurmaz (turuncu "—" + açıklama).
- Gün sonu (ekran + e-posta raporu): fiş kalemi güncel adla (`islemAdi`, `urunId` ayrıca); stok tutarındaki son alış fiyatı kimlikle.
  `supabase-gun-sonu-fonksiyonu.ts` yeniden üretildi — e-posta raporu için kullanıcı Supabase'e yeniden yapıştırmalı (yayın adımı).
- Son alış (ürün kartı, alış fişi notu), maliyet (son 3 ay ortalaması — maliyet sekmesi, kâr / zarar, finans raporu, modelhane) kimlikle.
- Ürün kartı: adı kartla aynı ama kimliği çözülemeyen eski alışlar "bağlanmadı" uyarısıyla listelenir (`data-kimliksiz-alis`).

### Sınamada çıkan ek bulgular (ad değişikliğinden bağımsız, eski kodda vardı)
- Aynı fişte aynı ürün + renk + ölçüden farklı fiyatlı iki satır tek satırda son fiyatla gösteriliyordu: 10 × 5 + 4 × 7 → "7 ₺ / 98 ₺" (doğrusu 78).
- Aynı adlı iki ayrı kart fiş detayında tek satırdı: "200 ₺ / 400 ₺" (doğrusu 300); maliyette ikisinin ortalaması (150).
- Satış fişinin detayında TUTAR hep "—" (stok miktarı eksi işaretli; miktar × fiyat eksi çıkıyordu).
- Sayfa yenilenince Fişler ESKİ adı gösteriyordu: açılışta `defterdenEksikAlanlariTamamla` (077) stok hareketinin `urunAd`ını fiş defterinin
  kopyasından o günkü adla dolduruyor; eski kod `h.urunAd || p.ad` okuyordu. Kullanıcının "Fişler'de yansımış / gün sonunda yansımamış"
  gözlemi oturuma (yenilenmiş mi) bağlıydı.

### SF-261130001 "—"
`stok-v2/guvenlik/93-canli-sf-261130001-salt-okur.sql` (salt okur) dört durumu ayırır: GÖSTERİM SORUNU (veri tam, ad farklı) · fiyatsız cari satırı ·
ortak kimliksiz stok satırı · ad aynı. Canlı sonucu kullanıcıdan bekleniyor; koddan beklenen: BR. FİYAT "—" ad değişikliğinden (gösterim),
TUTAR "—" ad değişikliğinden bağımsız (satış işareti) — ikisi de veri eksikliği değil. Sorgu sonucu gelene dek bu bir beklentidir, doğrulama değil.

### Sınama
- `test/birim-urun-adi-kimlik.js`: önce (1.744.81) 16 adım KALDI → sonra 33/33 (eski kayıt yolu, kimliksiz kayıt, aynı adlı iki kart dahil).
- `test/inceleme/ekran-urun-adi-kimlik.js` (gerçek ekran, yerel kip, eski kayıt biçimi): önce 6/16 → sonra 16/16. Kimlikler, stok, cari
  bakiye, reçete bağı, cari satırı adları değişmedi; yeni sayfa aynı.
- Eski birim testleri `birim-son-alis`, `birim-alis-ortalama`, `birim-gun-sonu-sunucu` adla eşleşmeyi bekliyordu; veri gerçek kayıt biçimine
  uyarlandı (urunId / ortak kimlik) ve kimliksiz satırın bağlanmadığı ayrıca sınanıyor.

### Açık sınırlar (tamamlanmış sayılmaz)
- "Başka cihaz" yerel kipte aynı depoyla açılan ikinci tarayıcıdır; sunucu (PG) kipinde iki cihazla sınanmadı.
- Stok satırı yerelde geçmiş sınırından (`HAREKET_GECMIS_SINIRI`) düşmüş VE kart adı değişmişse kimliksiz uyarısı çıkmaz (bağ da kurulmaz).
- Tanıdaki öteki adla bakan yerler (`335` planlama, `340` sipariş kartı karşılama listesi, `070` / `310` renk başlığı, `275` yazdırma
  görseli) bu turda DEĞİŞMEDİ (340 yalnız görsel / gruplama). Ayrı iş.
- Gün sonu e-posta raporu: kullanıcı yeni `supabase-gun-sonu-fonksiyonu.ts`'i yapıştırana dek sunucu eski davranışta.
