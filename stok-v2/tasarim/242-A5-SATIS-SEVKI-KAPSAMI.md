# 242 — A5 satış sevki: kararların uygulamaya bağlanması (1. sürüm, 17 Aralık 2026)

Bu belge yeni karar ÖNERMEZ. Var olan kararları A5 kodunun kurallarına bağlar. Kararı olmayan iki konu var; onlar **seçim** diye
işaretli (§4) ve kullanıcı değiştirebilir.

Kullanıcı (17 Aralık): "Satış kalemine ayırma, kısmi sevk, şube teslimi ve irsaliye satır bağı birlikte çalışsın. Faturasız sevk
yapılabilsin; fiyat görme izni fiziksel sevki engellemesin. Faturalanabilir miktar yeni modelin kayıtlarından hesaplansın, eski
'karşılanan' sütununa dayanmasın."

## 1. Kararlar → kurallar

| Karar (kaynak) | A5'teki kural |
|---|---|
| K-T1, K-T3 (241) | Yalnız D1. Eski teslim yolu (081) geliştirilmez; o yol D1'de zaten M2003 ile kapalı. |
| S-A2-2 (223) | Satış kalemine ayırma, A2'nin genel altyapısıyla yapılır. İhtiyaç `stk2_ihtiyac` (`sahip_tur = satis_kalem`), ayırma / çözme / devir / ayrılmış transfer mevcut `stk2_tahsis_yaz` / `stk2_tahsis_transfer`. A5'in eklediği kullanıcı işlevi yalnız ihtiyacı açar (`stk2_satis_ihtiyac_ac`). |
| S-A2-1 (223), genişletme | Satış kalemi de varyant + birim KİMLİĞİYLE eşlenir. Adla eşleme yok. Kimliksiz kalem kullanıcı doğrulamasıyla eşlenir (`stk2_satis_kalem_esle`). Birim, ürünün `satis` kullanımlı birimi ya da ana birim. |
| S2, 3.7 (220) | Sevk (irsaliye) mali fiş olmadan kesinleşir: stok hemen düşer, satır "faturalanmayı bekliyor" görünür. Sevk cari yazmaz, tutar taşımaz. Birden çok irsaliye satırı ileride tek faturaya bağlanabilir (dilim 8). |
| 3.7 (220) "irsaliye" | İrsaliye bilgisi (teslim yeri, adres, plaka, şoför, koli sayısı) sevk fişinin başlığındadır. Satırlar sonradan değişmez. Bilgi alanları sonradan düzeltilebilir (bugünkü `fis_bilgi` kuralı). |
| 3.7 bağ kuralı + MB-8 (220, 237) | Her irsaliye satırı kimlikli bir kayıttır (`stk2_sevk_satir`). Fatura satırı ileride bu kimliğe bağlanır. Σ faturalanan ≤ satır miktarı (dilim 8). |
| Kullanıcı (17 Aralık) — faturalanabilir | Faturalanabilir = irsaliye satırı miktarı − o satıra bağlı fatura miktarı. Kaynak yalnız yeni model kayıtlarıdır (`stk2_sevk_satir` + geçerli SEV hareketi). `siparis_kalemleri.karsilanan` OKUNMAZ, YAZILMAZ. Dilim 8 öncesinde faturalanan 0'dır. |
| Kullanıcı (7b-2 düzeltmesi) — fiyat izni | Sevk yükünde fiyat YOK. Sunucu fiyat okumaz, yanıtta fiyat yok. Gereken izin yalnız `stok.sevk`. Fiyat görme izni sevki ne engeller ne gerektirir. |
| K-1 (220) eksi stok | Sevk seçilen depodan yapılır. Depoda yetmezse ret (M2060 / M2502). Başka depodan düşülmez, kırpılmaz. |
| Ayırma kuralı 2 (223) | Sevk önce bu kalemin o depodaki ayrılmış miktarından düşer; kalanı depodaki serbestten. Başka işe ayrılmış mal sevk edilemez. |
| Kural 7 (220 §4, A3 genişlemesi) | Satış ihtiyacında karşılanan = ayrılan + sevk edilen (geçerli). Bu toplam ihtiyacı (kalem miktarını) aşamaz. |
| Kısmi teslim (220 §3.10 kalıbı) | Her sevk ayrı irsaliyedir. Kalem kalan = kalem ana miktarı − Σ geçerli sevk. Kalan bitene kadar yeni sevk açılabilir. |
| Geri alma (220 §5, A1/A2) | Sevk olağan `stk2_geri_al` ile geri alınır (`stok.silme` + `stok.sevk`). Stok ve ayırma eski hâline döner. Faturaya bağlı satırı olan sevk geri alınamaz (kural dilim 8'de bağla birlikte gelir). |
| K-T4 (241) | Yetki adları açık: `stok.sevk` (sevk + irsaliye bilgisi), `stok.ayirma` (ihtiyaç açma + ayırma), `stok.silme` (geri al). |

## 2. Veri

- `stk2_fis.tur` + **SEV** (satış sevki; kullanıcıya belge adı "irsaliye"). Numara sunucudan.
- `stk2_sevk` (başlık, fiş başına 1):
  - sipariş, cari (siparişten; istemci göndermez);
  - teslim şubesi kimliği + o anki adı / adresi (kopya; şube kaydı sonradan değişse de irsaliye değişmez);
  - plaka, şoför, koli sayısı, açıklama.
- `stk2_sevk_satir`: fiş + satır no, satış kalemi, sipariş, varyant, ürün, depo, girilen miktar + birim + katsayı, ana miktar,
  ayrılmış kısımdan düşen miktar, fiziksel hareket kimliği.
- Görünümler (fiyat alanı yok):
  - `stk2_satis_kalem_v`: kalem başına sipariş, ana, ayrılan, sevk edilen, kalan, faturalanan, faturalanabilir, eşleme durumu;
  - `stk2_sevk_v`: irsaliye başlığı;
  - `stk2_sevk_satir_v`: satır, faturalanan, faturalanabilir.
- `stk2_ihtiyac_v.eksik` ve `stk2_a3_ih_toplam`, satış ihtiyacında sevk edilen miktarı da sayar.

## 3. İşlevler

| İşlev | Yetki | Yaptığı |
|---|---|---|
| `stk2_satis_kalem_esle(p)` | stok.sevk ya da stok.ayirma | Satış kalemini varyant + birime eşler (kimlikli kalem kendiliğinden). Kalem değişmişse (bayat) yeniden eşler; açık ihtiyacın miktarı yeni ana miktara çekilir. Yeni miktar ayrılan + sevk edilenden azsa ret. |
| `stk2_satis_ihtiyac_ac(p)` | stok.ayirma | Kalemin açık ihtiyacını verir; yoksa açar. Miktar = eşlemenin ana miktarı. Kalem başına tek açık ihtiyaç. |
| `stk2_sevk_yaz(p)` | stok.sevk | Siparişin bir ya da çok kalemi, kalem başına depo, kısmi miktar, teslim şubesi ve irsaliye bilgisi. Tek işlem: SEV fişi + tahsis düşümü + fiziksel çıkış + irsaliye satırları. |
| `stk2_sevk_bilgi(p)` | stok.sevk | İrsaliye bilgi alanlarını düzeltir. Satırlara, depoya, miktara, siparişe, şubeye dokunmaz. |
| `stk2_geri_al` (mevcut) | stok.silme + stok.sevk | SEV'i geri alır. |

Koruma tetikleyicileri:
- Sevki ya da ayrılmış miktarı olan satış kalemi silinemez; ürünü değiştirilemez.
- Sevk edilen + ayrılan miktarın altına inen kalem miktarı, yeniden eşlemede reddedilir.
- `stk2_sevk` / `stk2_sevk_satir` tablolarına yalnız işlevler yazar.

## 4. Seçimler (kararı yok; kullanıcı değiştirebilir)

1. **Şube teslimi:** "şube" depoda ve belgelerde tanımlı değil. Yorum: malın, müşterinin tanımlı bir şubesine (teslim yerine)
   gönderilmesi. Cari ve ileride fatura müşteride kalır. Şubeler cari kartında tanımlanır (`cariler.ek.subeler`:
   `[{id, ad, adres}]`). Sevkte şube seçmek isteğe bağlıdır; seçilirse sunucu şubenin o müşteriye ait olduğunu denetler.
   Seçilmezse irsaliye adresi elle ya da cari adresinden gelir.
2. **Fazla sevk reddedilir:** kalem kalanı aşılamaz. Eski modelde "fazla gönderim" vardı; yeni modelde kararı yok. Fazlası için
   kalem miktarı artırılır.

## 5. Kapsam dışı (A5'in geri kalanı; 241 Z-7)

- Satış birimi / koli dağılımı.
- Çeki listesi, ambalaj tüketimi (AMB).
- Sevk tartımı, müşteri iadesi.
- Sipariş iptalinde ayırmanın kendiliğinden çözülmesi (kullanıcı ÇÖZ ile çözer).
- Eski sipariş listesinin "karşılanan" göstergesi. D1'de eski sütun güncellenmez; yeni durum sipariş detayındaki sevk panelinden
  okunur. Liste göstergesi ölçülüp ayrıca ele alınır.

## 6. Sınama ölçütleri (yerel)

| No | Ölçüt |
|---|---|
| S5-1 | Kimlikli satış kalemi kendiliğinden eşlenir. Kimliksiz kalem doğrulama ister. Alış kalemi bu yoldan reddedilir. |
| S5-2 | İhtiyaç açma tekildir (ikinci çağrı aynı kimlik). AYR, ÇÖZ, ayrılmış transfer satış ihtiyacında çalışır. |
| S5-3 | Kısmi sevk: önce kalemin o depodaki ayrılmışından, sonra serbestten düşer. Bir siparişin birden çok kalemi tek irsaliye. Kalan doğru. Fazla sevk reddedilir. |
| S5-4 | Başka işe ayrılmış mal sevk edilemez. Depoda yetmeyen miktar reddedilir (kırpma yok). Başka depodan düşülmez. |
| S5-5 | Şube: müşterinin şubesi kabul, başka carinin şubesi reddedilir. Şube adı / adresi irsaliyeye kopyalanır. Bilgi düzeltme satırı değiştirmez. |
| S5-6 | İrsaliye satırı kimlikli. Faturalanabilir = sevk edilen. `karsilanan` sütunu değişmez. |
| S5-7 | Fiyat görme izni olmayan kullanıcı sevk eder. Yükte fiyat alanı reddedilir. Yanıtta ve görünümlerde fiyat yok. |
| S5-8 | Geri al: stok ve ayırma eski hâline döner, kalem kalanı geri açılır. İzinsiz geri alma reddedilir. |
| S5-9 | Kalem koruması: sevkli kalem silinemez. Miktarı sevk edilenin altına inmiş kalem yeniden eşlenemez. |
| S5-10 | Yarışma: aynı kaleme iki eşzamanlı sevk kalanı aşmaz. Aynı istek kimliği tekrarında tek kayıt. |
| S5-11 | Yetki: `stok.sevk` olmayan reddedilir. D0'da ret. |
| S5-12 | Denetim görünümleri temiz (`stk2_denetim_v`, `stk2_a2_denetim_v`). |

## 7. Uygulama sonucu (17 Aralık; YALNIZ YEREL — app dalı `claude/model2-yerel`)

Durum: **A5 YERELDE KABUL EDİLDİ — ölçülmüş dar kapsamıyla (§7.4, kullanıcı 17 Aralık). Temiz kurulumun bütünü için kabul DEĞİLDİR.**
Canlı, main ve yayın yok.

### 7.1 Sunucu (ara kabul kanıtı)

- Paket: `stok-v2/model2/M5-satis-sevki.sql` (geri alma `M5-satis-sevki-geri-al.sql`; A5 kaydı varsa geri alma HİÇBİR ŞEY yapmadan
  durur — veri silinmez). Zincire `kur.sh` §4b olarak, gizlilik paketlerinden sonra girdi.
- Kullanıcı işlevleri: `stk2_satis_kalem_esle` (sevk ya da ayirma), `stk2_satis_ihtiyac_ac` (ayirma), `stk2_sevk_yaz` (sevk),
  `stk2_sevk_bilgi` (sevk). Geri alma olağan `stk2_geri_al` (silme + sevk). Görünümler: `stk2_satis_kalem_v`, `stk2_sevk_v`,
  `stk2_sevk_satir_v`, `stk2_a5_denetim_v`; hiçbirinde fiyat / tutar sütunu yok.
- Değiştirilen önceki nesneler (fark ölçüldü, yalnız amaçlanan satırlar): `stk2_a3_ih_toplam` (+ geçerli sevk), `stk2_ihtiyac_v`
  (eksik − sevk, sona `sevk_edilen`), `stk2_s3_bagla` (satış faturası CIK ya da SEV), `stk2_ihtiyac` defter koruması (miktar yalnız satış
  kaleminin yeniden eşlenmesinde, işlem içi işaretle).
- **Okuma kuralı (düzeltildi):** sevk görünümleri ve tabloları artık yalnız oturumla değil, `stk2_a5_okur()` ile okunur: stok
  görüntüleme, sipariş görüntüleme ya da `stok.sevk` (sevk eden, sevk ettiğini görebilmeli). `stok.sevk` işlem yetkisi olarak kaldı.
  Fiyatın olmaması tek başına okuma gerekçesi sayılmadı (müşteri, adres, miktar iş verisi).
- **Görünüm düzeltmesi (ekran turunda bulundu):** `stk2_satis_kalem_v.esleme_guncel` ve `stk2_sevk_satir_v.faturalanabilir` iç
  yardımcıları (`stk2_a2_kalem_iz`, `stk2_s3_kalan`) çağırıyordu; Postgres görünüm içindeki işlev hakkını ÇAĞIRANA soruyor, iç
  yardımcılar oturumlu kullanıcıdan alındığı için oturumlu her okuma 42501 veriyordu. `count(*)` sütunları hesaplamadığı için sunucu
  sınaması bunu görmemişti. İfadeler görünüme açıldı (yorumda yazılı); S5-13 artık her görünümü `to_jsonb(v)` ile bütün sütunlarıyla
  okur. `stk2_a5_denetim_v` hâlâ iç yardımcı çağırır: yönetim / SQL Editor görünümü, oturumlu kullanıcı için açılmadı (bulgu).
- **D1 sipariş iptali (yeni sunucu kuralı):** `stk2_a5_siparis_iptal_koru` (siparisler durum → İptal):
  ayrılmış malı olan açık satış ihtiyacı varsa **M2528** ("önce ayırmayı ÇÖZ ile bırakın"); yoksa açık satış ihtiyaçları kapatılır.
  İptal siparişe eşleme / ihtiyaç açma **M2520**. İptal ihtiyaçlı sevkte ayırmadan düşen satır varsa SEV geri alma **M2529**.
  Sevk satırları ve irsaliye iptalden sonra durur (faturalanabilir değişmez); sevkli sipariş silinmez (M2119 / M2528).
- Sınamalar (taze zincir, oturumlu): `a5.js` **73 / 0** (S5-1…S5-14); `a5-geri-al.sh` **3 / 0**; `dar-yetki.js` **7 / 0**
  (oturumlu kullanıcı hakkı olmayan 281 iç işlevin hepsi dar kullanıcıya 42501; açık kalan 3 yardımcı yazmaz; yazan 86 açık uçtan
  dar kullanıcıyla kabul 0; tablo satırları değişmedi); `sina.js` **44 / 0**. Görünüm düzeltmesinden SONRA hepsi yeniden koşuldu.
- Açık: **D-7** (yalnız cari yazma yetkili kullanıcı ürün kartının fiyat dışı alanlarını değiştirebiliyor — B3a / B3a-2 tasarımı;
  karar gerekli, bu işte değiştirilmedi).

### 7.2 İstemci ekranı (sürüm 1.744.940, yerel)

- Yer: **Stok (yeni model) › Satış sevki** sekmesi (`src/159-stk2-sevk.jsx`). §5'teki "sipariş detayındaki sevk paneli" yerine
  sekme — **seçim** (Model 2 ekranlarının hepsi orada; sipariş kartı eski modelle iç içe). Sekme yalnız A5 kuruluysa ve kullanıcı
  stok / sipariş görüntüleme ya da `stok.sevk` yetkiliyse görünür.
- Akış: sipariş seç → kalem durumları (eşleme, ayrılan, sevk edilen, kalan, faturalanabilir) → doğrulamalı eşleme → Ayır (ihtiyacı
  açar, ihtiyaç ekranını o kaleme süzülmüş gömer) → depo / miktar → şube / adres / plaka / şoför / koli → irsaliye. İrsaliye listesi:
  fiyatsız yazdırma, bilgi düzeltme, geri al (onaylı). Yazmaların hepsi Stk2 `gonder` yolundan (belirsiz sonuç önce kaydedilir).
- Cari kartında şube düzenleyici (`ek.subeler`), yalnız müşteri / her ikisi.
- Sipariş formunda satış kalemlerine de kimlik (varyant / birim) yazılır; barkod bloğu yalnız alışta kalır — barkodla eklenen satış
  kalemi kimliksiz kalır ve doğrulamayla eşlenir (**seçim**).
- Sipariş kapatma: yeni modelde geçerli eşlemesi olan sipariş SİLİNMEZ, iptal edilir; bu bilgi okunamazsa kapatma hiçbir şey
  yapmadan durur (tahmin yok). Onay penceresi de aynı bilgiye göre "iptal" der.
- Ekran sınaması `test/temiz-kurulum/a5-ekran.js` (taze zincir + gerçek PG köprüsü, fiyat görmeyen `Sevkci` kullanıcısı):
  **17 / 0** — ayırma 8 → kısmi sevk 5 (3'ü ayrılmıştan) → ekran sayıları → doğrulamalı eşleme → iki kalemli ikinci irsaliye →
  yazdırma çerçevesinde fiyat yok → bilgi düzeltme → geri al → ekranda ve isteklerde fiyat yok → Yönetici sipariş kapatma: onay
  "iptal", M2528, hiçbir şey değişmez → ÇÖZ sonrası iptal: sipariş İptal, kalemler ve irsaliye durur, ihtiyaç kapanır → denetim temiz.
- Sahte sunuculu senaryolar: `test/ortak.js` artık `stk2_*` okumalarına "kurulu değil" (404) verir (gerçek sunucuda kurulmamış model
  böyle yanıtlar). Önce istek düşüyordu; istemcinin "okunamadı → dur" kuralı sipariş-iptal ve sipariş-düzenle senaryolarını
  değiştiriyordu. İstemci kuralı gevşetilmedi.
- Bulgular (düzeltilmedi): (1) silme yolunda çöp kopyası `fis_bag_coz`'dan önce alınıyor — sunucu reddetse de çöpte kopya kalır (eski
  davranış); (2) M2119 iletisi satış kalemine de "alış kalemi" diyor (A2 metni); (3) sevk geri almada neden seçimi yok (isteğe bağlı alan).

### 7.3 Yerel kabul sunumu (17 Aralık)

Önkoşul olarak istenen dört madde (kanıt dosyaları app dalında, `test/temiz-kurulum/cikti/`):

| Madde | Sonuç | Kanıt |
|---|---|---|
| Şema türleri (A-1) | 1289 sütunun 1105'i kaynakla aynı; 3 tür + 10 kısıt farkı kaynağa çekildi (`sema-kaynak-hizala.sql`), 2 tekil indeks kuruldu; **184 sütun kaynaksız — tahmin olarak kalır**, canlı salt okur sorgusu hazır | `sema-kaynak.txt` |
| 208 sınıflaması (A-2) | rezervasyon / stok fişi adımları D1'de boş; **para fişi ↔ üretim kilit sırası D1'de GEREKLİ** (üretime bağlı para fişi kesilebiliyor, ters çift zincirde) — eşdeğer paket **yapılmadı, açık** | `k208.txt` |
| A1–A4 birleşik kurulumda | a3 260/0, a4 119/0 (K hariç); a1 178/6, a2 59/1 — dört takımda kalanlar den210y şablonuyla **birebir aynı** (birleşik taban sonucu değiştirmiyor; kalanlar fikstür uyumsuzluğu, düzeltilmedi) | `a1-a4-birlesik.txt` |
| A6 iddiası | zincirde birebir karşılanıyor (gövde md5, haklar, tetikleyiciler) | `a6-karsilastir.txt` 5/0 |

A5'in kendi ölçümleri: `a5.js` 73/0 · `a5-ekran.js` 17/0 (fiyat görmeyen kullanıcı, ayırma → kısmi sevk → irsaliye → geri al; D1
sipariş iptali) · `a5-geri-al.sh` 3/0 · `dar-yetki.js` 7/0 · `sina.js` 44/0 · tarayıcı senaryoları 285 AYNI (+ `yedek-fis-kilidi`
kendi denetimiyle geçti; `recete-kopya-sira-cari` kosu.sh dışında, altını yok).

Kabulün DIŞINDA kalan / açık: 208 eşdeğeri (zincire girmeden canlıya eşdeğer bir kurulum yapılamaz); D-7 (ürün kartı fiyat dışı alanlar,
karar gerekli); 184 kaynaksız sütun (canlı salt okur çıktısı); `stk2_a5_denetim_v` oturumlu okunamaz; §7.2 bulguları (çöp kopyası
sırası, M2119 metni, geri almada neden yok); a4 K grubu ve ekran takımları ölçülmedi.

### 7.4 Kabul kaydı (kullanıcı, 17 Aralık)

Kullanıcı: "A5'in ölçülen sevk akışını dar kapsamıyla kabul edebiliriz; 208 ve başarısız regresyonlar genel kurulum kabulünün dışında
açık kalsın." · "A5'i sunulan ölçülmüş kapsamıyla yerelde kabul edildi olarak kaydet. Bu, temiz kurulumun bütünü için kabul değildir."

- **Kabul edilen:** yalnız §7.1–§7.3'te ölçülen satış sevki akışı (ayırma → kısmi sevk → şube teslimi → fiyatsız irsaliye → geri alma;
  D1 sipariş iptali; sevk görüntüleme / işlem yetkisi ayrımı), yerel zincir ve yerel tarayıcı turu üstünde. Canlıda ölçülmedi.
- **Kabul edilmeyen, açık kalan:** 208 eşdeğer koruması; a1 (178/6) ve a2 (59/1) başarısız regresyonları; 184 kaynaksız sütun; D-7;
  §7.2 bulguları; a4 K grubu ve ekran takımları. Bunlar genel kurulum kabulünün dışında açık iş olarak 241 §10.5'te tutulur.
- Temiz kurulum, yayın ve canlı hazırlık için hiçbir iddia doğurmaz.

