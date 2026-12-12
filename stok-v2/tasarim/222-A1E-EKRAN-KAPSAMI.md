# 222 — A1-E: ekran kapsamı ve kullanıcı akışı (yeni stok modeli, yalnız yerel)

1. sürüm, 12 Aralık. Dayanak: 220 (model), 221 3. sürüm (A1 kabulü, A1-E satırı), A1-RAPOR (sunucu davranışı, `M1-temel.sql`
md5 6333bc2d…). Kullanıcının A1-E isteği: "önce ekran kapsamını ve kullanıcı akışını hazırla: depo yönetimi, ürün
birimleri/dönüşümleri, stok giriş–çıkış–transfer ve fiş ayrıntısı/geri alma. Miktar, birim, kaynak/hedef depo ve ret nedenleri
açık görünsün. Yerel dönem açma işlevini kullanıcı ekranına koyma."

**2. sürüm (12 Aralık, kullanıcı kararları sonrası — uygulandı, yalnız yerel):**
- **SAY sonraya kaldı:** §10 karar (a). Sayım ekranı açılışla birlikte ayrı akış olarak hazırlanacak. A1-E = giriş, çıkış, transfer ve fiş takibi.
- **Kimlik kuralları (kullanıcı):**
  - Ürün, renk ve ölçü seçimleri kimlik taşır; kesin `varyant_id` sunucudan (`stk2_varyant_v`) alınır. Ad yalnız gösterim içindir.
  - Eşleşme yoksa ya da belirsizse kayıt durur: aynı ad + kod "ayırt edilemiyor", kayıt öncesinde yeniden okunur, sunucu M2040 verir.
  - Görünümler yazılamaz; okuma hakkı açıkça verilmiştir; mali alan yoktur.
  - Ret iletisinde ad + hata kodu birlikte gösterilir.
  - Belirsiz fişte form ve istek kimliği korunur; yenilemede doğrulanır; yeni kimlikle tekrar yoktur.
  - "Şimdi → sonra" yalnız önizlemedir.
- **Yerleşim sapması (gerekçeli):** §2'deki yerler yerine tek modül, Depo › "Stok (yeni model)", dört sekme: Yeni fiş / Fişler / Depo bakiyesi / Tanımlar.
  - Tanımlar ekranına (130) ve ürün kartına (160) dokunulmadı; menü altınları değişmedi.
  - Menü öğesi yalnız model kurulu veritabanında görünür.
- **Uygulama ve sınama sonucu:** `claude/model2-yerel` dalında, ayrıntısı `stok-v2/model2/A1E-RAPOR.md`.
  - `a1e-ekran.js`: 37 ✓ / 0 ✗.
  - Kapsanan durumlar: ad değişikliği, yetkisiz erişim, kesinti / yenileme, iki cihaz.

Bu belge YALNIZ kapsam ve akıştır; istemci kodu bu belge incelendikten sonra yazılır. Çalışma yerelde kalır (`claude/model2-yerel`
dalı, yerel PG kopyaları); canlı, deneme projesi, main, `surum.json` ve yayın kapsam dışı.

---

## 0. Sınırlar ve ilkeler

| İlke | Uygulama |
|---|---|
| Kural tek yerde: sunucu | Ekran bakiye, katsayı, hassasiyet, yetki, depo / birim kullanım kurallarını kendisi KARAR olarak uygulamaz. Bilgi amaçlı gösterir (ör. "bu depoda 12 çift var"), kararı `stk2_fis_yaz` / `stk2_geri_al` / tanım işlevleri verir. Ekranın tek ön denetimi: boş alan, sıfır / eksi miktar, seçilmemiş depo (gönderimi anlamsız kılanlar). |
| Ret iletisi aynen | Sunucunun `M20xx` iletisi kullanıcıya kesilmeden, kodu ile gösterilir ("… [M2060]"). Ekran iletiyi yeniden yazmaz, yorumlamaz. Kimlik gösteren iletiler sunucu ekinde (§6) ad gösterecek biçimde düzeltilir — ekranda kimlik→ad çevirisi yapılmaz. |
| Dönem açma hiçbir ekranda yok | `stk2_donem_ac` uygulama rollerine zaten kapalı (A1 erişim düzeltmesi). Hiçbir ekran, düğme, menü, gizli kısayol, geliştirici paneli onu çağırmaz; istemci kodunda bu ad geçmez (§8 statik denetim). Ekran açık dönemi yalnız OKUR (`stk2_acik_donem_v`). |
| Eski yol değişmez | Mevcut Stok, Stok Girişi (`BagimsizStokGirisiFormu`), Fişler, Depo (rezervasyon) ekranları ve `fis_kes` yolu bu dilimde değişmez. Yeni ekranlar ayrı bileşen ve ayrı RPC'lerdir. Mevcut senaryoların hepsi AYNI kalmalı. |
| Çevrimdışı kilit ve yazma koruması | Gevşetilmez. Yeni ekranlar mevcut `CevrimdisiKilit` altında çalışır; her yazma `supabaseIstek` üzerinden gider (`bulutYazmaEngeli`). Ayrı yazma yolu açılmaz. |
| Gizlilik | Yeni ekranlar oluşturan / geri alan kişiyi göstermez (A1 görünümleri ad taşımaz; ad çözümü bu dilimin işi değil). |

---

## 1. Model durumu — ekranlar neye göre davranır

Ekranlar açılışta ve her yazmadan sonra `stk2_acik_donem_v`'yi okur (`acik_donem`, `stok_yazma_durduruldu`, `durdurma_nedeni`).

| Durum | Tanım ekranları (depo, birim, dönüşüm, ürün stok ayarı, nedenler) | Fiş ekranları (GİR/ÇIK/TRF, geri alma) |
|---|---|---|
| D0 (eski model açık) | Çalışır (tanım işlevleri `stk2_kapi` çağırmaz; kesimden önce tanımlar hazırlanabilir) | Görünür, ama üstte sabit şerit: "Yeni stok yolu kapalı (D0). Stok işlemleri bugünkü Stok ekranından yapılır." Kaydet düğmesi pasif. Sunucu yine de M2001 ile reddeder (ekran pasifliği güvenlik değil, kolaylık). |
| D1 (yeni model açık) | Çalışır | Çalışır |
| Durdurma açık | Çalışır (durdurma yalnız stok yazmalarını keser) | Turuncu şerit: "Stok yazmaları durduruldu: «neden»". Kaydet / Geri al pasif; sunucu M2002 verir. Anahtarı açıp kapatma bu dilimde YOK (§9). |
| Okunamadı (ağ) | Çevrimdışı kilit devrede; ayrıca ekran "model durumu okunamadı" der, yazma düğmeleri pasif | Aynı |

Görünüm okunamazsa ekran D0 / D1 TAHMİN ETMEZ.

---

## 2. Ekran listesi ve yerleri

| # | Ekran | Yer (mevcut düzende) | Gerekçe |
|---|---|---|---|
| E1 | Depolar | Tanımlar › Ürün › yeni alt sekme "Depolar" (`URUN_ALT_SEKMELERI`'ne `{key:"depo"}`) | Depo bir ürün/stok tanımı; Birimler'in yanında. Menüdeki "Depo" sekmesi bugün rezervasyon ekranı (`RezervasyonDeposu`) — adı karışmasın diye oraya konmaz. |
| E2 | Stok birimleri ve genel dönüşümler | Tanımlar › Ürün › Birimler alt sekmesinde, mevcut listenin ALTINDA ayrı bölüm "Stok birimleri (yeni model)" | Mevcut `tanimlar.birimler` listesi bugünkü ürün kartının ad tabanlı birimini besliyor; ona dokunmak eski yolu değiştirir. İki liste geçişe kadar yan yana; bağı eşleme önerisi (E2c) gösterir. Birleştirme geçiş işidir (A7). |
| E3 | Stok nedenleri | Tanımlar › Ürün › Birimler'in altında küçük bölüm "Stok fişi nedenleri" | ÇIK zorunlu neden ister; neden yoksa ÇIK yazılamaz. Ayrı sekme açacak kadar büyük değil. |
| E4 | Ürün kartı › Stok ayarı | Ürün kartında (`160-urunkarti`) yeni kart bölümü "Stok (yeni model)" | Ana birim, varsayılan depo, hassasiyet, izinli birimler ürüne aittir. Bugünkü `birim` seçimine dokunulmaz. |
| E5 | Stok fişi (GİR / ÇIK / TRF) | Menü › Depo grubu › yeni öğe "Stok fişi (yeni)" (`SEKME_MODULU` → `stok`) | Bugünkü "Stok Girişi" eski yolu yazar; karışmaması için ayrı ekran. |
| E6 | Yeni stok fişleri: liste, ayrıntı, geri alma | Aynı ekranın ikinci sekmesi "Fişler" (E5 ile tek sekme: "Yeni fiş" / "Fişler" / "Depo bakiyesi") | Mevcut Fişler ekranı para fişlerini de taşıyor; iki defteri ortak listede göstermek A4 ile gelir (221 §1). |
| E7 | Depo bakiyesi | E5'in üçüncü sekmesi | Kullanıcının "kaynak/hedef depo açık görünsün" isteği: depo depo miktar, fiş yazmadan önce ve sonra bakılabilir. Yalnız `stk2_bakiye_v` okunur; ekran toplama yapmaz (ürün toplamı da görünümden). |

---

## 3. Akışlar

### E1 — Depolar

Liste sütunları: sıra, ad, açıklama, durum (aktif / pasif), açık dönem bakiyesi var mı (`stk2_bakiye_v`'de sıfırdan farklı satır sayısı; bilgi).

| Eylem | Akış | Sunucu | Ret (aynen gösterilir) |
|---|---|---|---|
| Ekle | Ad (zorunlu), açıklama, sıra → Kaydet | `stk2_depo_ekle` | M2035 aynı adla aktif depo |
| Düzenle | Satırda kalem → aynı alanlar | `stk2_depo_guncelle` | M2031 yok, M2035 |
| Pasife al | Satır menüsü → onay kutusu: "«ad» pasife alınsın mı? Pasif depoya fiş yazılamaz; geçmiş fişler değişmez." | `stk2_depo_aktif(false)` | **M2033** nedenleriyle: "fiziksel bakiyesi olan N varyant; varsayılan deposu bu depo olan N ürün" — ekran bu iletiyi liste olarak gösterir, ne yapılacağını (önce transfer / varsayılanı değiştir) önerebilir ama kendisi YAPMAZ |
| Aktif et | Pasif satırda | `stk2_depo_aktif(true)` | M2035 aynı adla aktif depo var |
| Sil | Yalnız `silme` yetkisinde görünür; onay: "Silme geri alınamaz. Hareket görmüş depo silinemez, pasife alın." | `stk2_depo_sil` | **M2034**: "N stok satırı; N transfer fişi; varsayılan deposu bu depo olan N ürün". Çöp Kutusu bağı yok (kullanıcı: bekleyebilir) — silme kalıcıdır ve yalnız hiç kullanılmamış depoda geçer |

### E2 — Stok birimleri, genel dönüşümler, eşleme önerisi

E2a Birimler: ad, kısa ad, durum. Ekle (`stk2_birim_ekle`), düzenle (`stk2_birim_guncelle`), pasif / aktif (`stk2_birim_aktif`).
Pasife alma onayı: "Geçmiş fişlerdeki birim adı değişmez; pasif birim yeni fişte ve yeni tanımda seçilemez." Ret: **M2056**
"ana birimi bu birim olan N ürün; bu birimi aktif kullanan N ürün birimi", M2048 aynı adla aktif birim.

E2b Genel dönüşümler: tablo "1 «kaynak» = «katsayı» «hedef»" (ör. 1 düzine = 12 adet). Tanımla / değiştir: `stk2_birim_donusum_tanimla`
(upsert). Ekranda açıkça yazılır: "Zincirleme hesaplanmaz: düzine→adet ve adet→çift varsa düzine→çift kendiliğinden oluşmaz."
Ret: M2049 (birimlerden biri pasif / yok). Silme düğmesi YOK (sunucuda silme işlevi yok; §9).

E2c Eşleme önerisi (salt okur, `stk2_birim_eslesme_onerisi`): ürün, bugünkü birim adı, önerilen stok birimi, durum (eşleşti /
eşleşmedi / birden çok aday / birim adı boş). Toplu "uygula" düğmesi YOK — her ürün E4'ten tek tek ayarlanır (tahminle bağlama yok, B-8).

### E3 — Stok fişi nedenleri

Liste: ad, geçerli türler (ÇIK / SAY / AÇD / GERİ). Ekle: ad + türler (`stk2_neden_ekle`). Pasifleştirme işlevi sunucuda yok; ekranda
da yok (§9). A1-E'de kullanılan türler ÇIK ve GERİ; SAY / AÇD seçilebilir ama bu dilimde onları kullanan ekran yok.

### E4 — Ürün kartı › Stok (yeni model)

Alanlar ve akış:

1. **Ana birim** (aktif stok birimlerinden seçim), **varsayılan depo** (aktif depolardan, boş bırakılabilir), **ondalık** (0–6),
   **adım** (boş = ondalığa göre en küçük birim). Kaydet → `stk2_urun_stok_ayar`.
   Ret: M2049 ana birim pasif, M2030 varsayılan depo pasif, **M2044** "ürünün stok hareketi var: ana birim değiştirilemez",
   M2045 ürüne özgü dönüşümler eski ana birime göre.
   Ana birim alanının yanında: "Hareket gördükten sonra değiştirilemez."
2. **İzinli birimler** tablosu (ana birim satırı en üstte, katsayı 1, düzenlenemez): birim, "1 «birim» = «katsayı» «ana birim»",
   kaynak (genel dönüşümden / ürüne özgü), kullanım alanları (giriş, çıkış, transfer, sayım, açılış, satış, alış, üretim — onay
   kutuları), aktif. Ekle / değiştir → `stk2_urun_birim_tanimla`. Katsayı boş bırakılırsa sunucu doğrudan genel dönüşümden alır;
   yoksa **M2046** "doğrudan genel dönüşüm yok — katsayıyı ürüne özgü girin". Ret: M2047 ana birime ayrı dönüşüm, M2049 birim pasif,
   M2041 ana birim tanımsız (önce 1. adım).
3. Ürünün stok ayarı yoksa kart bölümü yalnız "Stok ayarı yok — ana birim seçin" gösterir; fiş ekranı bu ürünü seçtirmez değil,
   seçer ve sunucunun M2041 iletisini gösterir (ekran kural uydurmaz). Seçim listesinde ürünün yanında "stok ayarı yok" etiketi bilgi olarak çıkar.

### E5 — Stok fişi: GİR / ÇIK / TRF

Adımlar:

1. **Tür**: Giriş / Çıkış / Transfer (üç düğme). SAY / AÇL / AÇD burada yok (§9).
2. **Depo**: GİR / ÇIK için tek depo (varsayılan: ilk seçilen ürünün varsayılan deposu, yoksa boş — kullanıcı seçer); TRF için
   **kaynak depo** ve **hedef depo** ayrı, ikisi de zorunlu, ok işaretiyle "Kaynak → Hedef" biçiminde başlıkta sabit durur.
   Pasif depolar listede görünmez.
3. **Neden**: ÇIK'ta zorunlu (yalnız ÇIK türüne geçerli aktif nedenler); GİR / TRF'de alan yok. **Açıklama** serbest, isteğe bağlı.
4. **Satır ekleme** (bugünkü `BagimsizStokGirisiFormu` deseni): ürün → renk → beden başına miktar (matris) → **birim** seçimi →
   "Satırlara ekle". Birim listesi = ürünün o işlem için İZİNLİ aktif birimleri (GİR→giriş, ÇIK→çıkış, TRF→transfer); ilk seçili ana birim.
   Renk / beden → varyant kimliği sunucu eki görünümünden okunur (§6 V-1); varyant yoksa satır eklenmez ve "Bu renk/beden için
   varyant tanımlı değil" yazılır (ekran varyant YARATMAZ).
5. **Satır tablosu** — her satırda açıkça:

   | Ürün / renk / beden | Depo | Girilen | Birim | Katsayı | Ana miktar | Depo bakiyesi (şimdi → sonra) |
   |---|---|---|---|---|---|---|
   | Ekr-bot / siyah / 40 | Ana depo | 2 | düzine | 12 | 24 çift | 30 → 6 |

   - TRF'de depo sütunu yerine "Kaynak → Hedef" ve iki bakiye: "kaynak 30 → 6, hedef 0 → 24".
   - Ana miktar = girilen × katsayı, ekranda ürünün ondalığıyla gösterilir; sunucuya `ana_miktar` ve `katsayi` olarak da gider
     (bayat katsayı koruması M2055).
   - Bakiye `stk2_bakiye_v`'den okunur, "sonra" yalnız bilgidir. Çıkışta "sonra" eksiye düşüyorsa satır kırmızı ve "bu depoda
     yeterli stok görünmüyor" yazar, ama gönderim ENGELLENMEZ — kararı sunucu verir (M2060 iletisi diğer depolardaki miktarı da söyler;
     başka depodan düşülmez).
   - Hassasiyet (ondalık / adım) ekranda denetlenmez; uymazsa sunucu M2054 ile en yakın geçerli iki değeri söyler, ekran onu gösterir.
6. **Özet ve Kaydet**: "Giriş · Ana depo · 3 satır · toplam 36 çift" (ana birim başına toplam; farklı ana birimler ayrı yazılır).
   Kaydet → `stk2_fis_yaz` (yük §4). Başarı: "Fiş «no» yazıldı" + "Fişi aç" bağlantısı (E6). Form temizlenir, yeni istek kimliği üretilir.
7. **Ret**: ileti formun üstünde kalıcı kutuda (toast değil — uzun iletiler, ör. M2060 / M2074, okunabilmeli), satır numarası
   iletideyse ilgili satır işaretlenir. Form ve istek kimliği korunur; kullanıcı düzeltince içerik değiştiği için YENİ istek kimliği
   üretilir (aynı kimlikle farklı içerik = M2013).

### E6 — Fişler, ayrıntı, geri alma

**Liste** (yeni defter, açık dönem; süzgeç: tür, depo, tarih, durum): no, tarih-saat, tür, depo(lar) ("Kaynak → Hedef" TRF'de),
neden, satır sayısı, durum (geçerli / geri alındı).

**Ayrıntı**:
- Başlık: no, tür, tarih, dönem, depo / kaynak → hedef, neden, açıklama, işlem grubu (varsa; A4 bağı için bilgi).
- Satırlar: satır no, ürün / renk / beden, depo, yön (+ / −), girilen miktar + birim, katsayı, ana miktar + ana birim. TRF iki satır
  çiftini "kaynak −24 / hedef +24" olarak yan yana gösterir.
- Geri alınmışsa: geri alma zamanı, nedeni, açıklaması; satırlar soluk; "Geri al" yok.
- **Kullanım bilgisi** (§6 V-3): bu fişin girişlerinden çıkış yapmış geçerli fişler ("Bu fişin girişi şu fişlerde kullanıldı: …").
  Varsa "Geri al" düğmesi görünür ama yanında "önce bu fişler geri alınmalı" yazar — sunucunun M2074 iletisiyle aynı bilgi, önceden.

**Geri alma akışı**: "Geri al" → onay kutusu: fiş özeti (ne geri dönecek: "Ana depo −24 çift" gibi, satırlardan), neden (GERİ türü,
isteğe bağlı), açıklama → "Evet, geri al" / "Vazgeç". → `stk2_geri_al`. Başarı: fiş "geri alındı" olur, bakiye yenilenir.
Ret aynen: M2071 kapalı dönem ("ileri düzeltme fişi kesin"), M2072 zaten geri alınmış, M2073 pasif depo ("önce depoyu aktif edin"),
**M2074** kullanıldı (fiş no'larıyla), M2016 neden geçersiz, M2002 durdurma.
Geri alma kısmi değildir (fişin tamamı); satır düzeltme yok (M2010) — yanlış fiş geri alınır, doğrusu yeniden yazılır. Ekranda bu
tek cümleyle açıklanır.

### E7 — Depo bakiyesi

Süzgeç: depo / ürün. Tablo: ürün, renk, beden, depo, miktar (ana birimle). Ürün seçilince depo depo dağılım + toplam (görünümden).
Eski model bakiyesiyle karşılaştırma sütunu YOK (o geçiş provası işi; `stk2_eski_bakiye_v` yalnız orada).

---

## 4. Ortak davranışlar

### 4.1 Yetki (mevcut `kullaniciYetkisiVar(modul, islem)`; sunucu aynı modülleri `stk2_yetki` ile ayrıca denetler)

| Eylem | Gereken | Ekranda | Sunucu reddi |
|---|---|---|---|
| E1–E3 görüntüleme | tanimlar / stok görüntüleme | sekme görünür | — |
| Depo / birim / dönüşüm / neden ekle-düzenle-pasif | tanimlar **veya** stok · duzenleme | düğmeler gizli | "Bu işlem için yetkiniz yok (gereken: …)" |
| Depo sil | silme | düğme gizli | aynı |
| E4 stok ayarı / izinli birim | stok · duzenleme (yalnız stok; tanımlar yetkisi yetmez) | bölüm salt okur | aynı |
| E5 fiş yaz | stok · kaydetme | menü öğesi görünür, Kaydet gizli | aynı |
| E6 geri al | stok · silme | düğme gizli | aynı |
| AÇL / AÇD / durdurma | Yönetici | bu dilimde ekran yok | — |

Tablo `M1-temel.sql`'deki `stk2_yetki` / `stk2_yonetici` çağrılarından okundu (12 Aralık). Gizlemek güvenlik değildir; sunucu
reddi her durumda aynen gösterilir.

### 4.2 Çevrimdışı

Mevcut kilit yeterli: bağlantı yokken tam ekran `CevrimdisiKilit`; yazma `bulutYazmaEngeli`'nden geçer. Yeni ekran bekleyen yazma
defterine kayıt BIRAKMAZ (fiş yazımı tek RPC; düşerse §4.3). Yerel yedekten bakiye gösterilmez.

### 4.3 Belirsiz sonuç (yanıt gelmedi)

- İstek kimliği form açıldığında üretilir, içerik değişince yenilenir, gönderimde SABİTTİR.
- Ağ hatası / zaman aşımı → ekran "Sonuç belirsiz: kaydedilmiş olabilir" der; iki seçenek:
  "Durumu doğrula" (salt okur: `stk2_fis` içinde bu `istek` var mı — varsa "Fiş «no» yazılmış", yoksa "Kayıt bulunamadı";
  bulunamadı ≠ ulaşmadı, işlem sürüyor olabilir — B1-2 dersi: kullanıcıya "bir süre sonra yeniden doğrulayın" denir) ve
  "Aynı içerikle yeniden gönder" (aynı istek kimliği; sunucu yazılmışsa saklı sonucu döndürür, çift fiş olmaz).
- Belirsiz durumdayken form içeriği değiştirilemez (değiştirmek yeni istek = olası çift fiş). "Vazgeç ve formu temizle" ayrı, onaylı.
- `supabaseIstek`'in kilitlenme (40P01 / 40001) yeniden denemesine `stk2_fis_yaz` ve `stk2_geri_al` eklenir: ikisi istek
  kimliğiyle idempotent (A1 sınaması).
- Geri almada aynı kurallar (`iptal_istek`).

### 4.4 İleti okuma (istemci değişikliği)

Bugün `supabaseIstek` KR / AT001 kodlarını ayrıştırıyor; diğer sunucu hataları "Supabase 400: «ham gövde»" olarak çıkıyor. Yeni
modelin kodları (`M20\d\d`) aynı yoldan ayrıştırılacak: `Error("«ileti» [M20xx]")`, `kaliciRet: true`, `kod`. KR davranışı aynen
kalır (birim testi + mevcut senaryolar AYNI). Bu yeni bir kural değil, mevcut ayrıştırıcının kod kümesini genişletmektir.

---

## 5. Ret nedenleri — ekranda ne görünür

Hepsi sunucu iletisi AYNEN + kod. "Ek" sütunu ekranın iletiye ek olarak yaptığı tek şeyi söyler.

| Kod | Ne zaman | Ekran | Ek |
|---|---|---|---|
| M2001 | D0'da yeni fiş / geri alma | ileti | Kaydet zaten pasif; şerit |
| M2002 | Durdurma açık | ileti (neden dahil) | şerit |
| M2004 | Kapalı dönem | ileti | model durumunu yeniden okur |
| M2010 | Satır / fiş değiştirme girişimi (ekran yapmaz) | ileti | — |
| M2011 / M2012 | Yük biçim hatası (ekran hatası demek) | ileti | "Uygulama hatası — bildirin" notu |
| M2013 | Aynı istek farklı içerik | ileti | §4.3; formu kilitler |
| M2014 / M2015 | Tür geçersiz / satır yok / 500'den çok | ileti | — |
| M2016 | Neden zorunlu / bu tür için geçersiz | ileti | neden alanını işaretler |
| M2017 | Yön hatası (ekran göndermez) | ileti | — |
| M2030 / M2031 | Pasif / olmayan depo | ileti | depo listesini yeniler |
| M2032 | Transferde kaynak/hedef eksik veya aynı | ileti | — |
| M2033 / M2034 | Depo pasif / sil engeli (nedenleri sayılı) | ileti, nedenler alt alta | — |
| M2035 | Aynı adla aktif depo | ileti | ad alanını işaretler |
| M2036 | Satırda depo yok | ileti | — |
| M2040 | Varyant yok | ileti | satırı işaretler |
| M2041 / M2042 | Ürünün ana birimi yok / ürün yok | ileti | "Ürün kartı › Stok" bağlantısı |
| M2044 / M2045 | Ana birim değiştirilemez | ileti | — |
| M2046 | Doğrudan genel dönüşüm yok | ileti | katsayı alanını açar |
| M2047 | Ana birime ayrı dönüşüm | ileti | — |
| M2048 | Aynı adla aktif birim | ileti | — |
| M2049 / M2053 | Birim pasif / yok | ileti | birim listesini yeniler |
| M2050 | Miktar sıfır / sayı değil | ileti | — |
| M2051 | Bu ürün için birim dönüşümü yok | ileti | "Ürün kartı › Stok" bağlantısı |
| M2052 | Birim bu işlemde izinli değil | ileti | (ekran zaten izinlileri listeler; bayat liste demek) listeyi yeniler |
| M2054 | Hassasiyete oturmuyor (en yakın iki değer) | ileti | satırı işaretler |
| M2055 | Katsayı / ana miktar değişmiş | ileti | ürün birimlerini yeniden okur, satırları yeni katsayıyla yeniden gösterir, kullanıcı yeniden onaylar (kendiliğinden yeniden göndermez) |
| M2056 | Birim pasife alınamaz | ileti, nedenler | — |
| M2060 | Depoda yeterli stok yok (diğer depolardaki miktar dahil) | ileti | satırı işaretler; başka depodan düşmeyi ÖNERMEZ, transfer önerebilir |
| M2061 | İç tutarsızlık | ileti | "Yöneticiye bildirin" |
| M2070–M2074 | Geri alma engelleri | ileti | M2074'te fiş no'ları tıklanabilir |
| M2080 | Mali yarı (A4) — A1-E ekranlarında oluşmaz | — | — |
| 42501 / yetki | Yetki yok | mevcut açıklama | — |

---

## 6. A1-E sunucu eki (M1'e küçük ek, aynı dalda; ayrı sınama)

Ekranların ad göstermesi ve kimlik→ad çevirisini istemciye yüklememek için. Yalnız okuma görünümleri ve ileti metinleri; yazma
kuralı DEĞİŞMEZ.

| # | Ek | İçerik |
|---|---|---|
| V-1 | `stk2_varyant_v` | varyant_id, urun_id, renk adı, ölçü adı, aktif (`stk_varyant` + renk / ölçü tabloları). Fiş ekranının renk/beden → varyant çözümü. Varyant yaratmaz. |
| V-2 | `stk2_fis_v`, `stk2_hareket_v` | fiş: kaynak / hedef depo adı, neden adı, geri alma neden adı, satır sayısı; satır: depo adı, girilen birim adı, ana birim adı. Oluşturan / geri alan kişi sütunu YOK. |
| V-3 | `stk2_fis_kullanim_v` | giriş fişi → onun girişlerinden açık bağla çıkış yapmış geçerli fiş no'ları (E6 "kullanım bilgisi"; M2074'ün önceden görünmesi). |
| İ-1 | İletilerde ad | Kimlik gösteren iletiler adla: M2053 / M2049 (birim), M2040 (varyant → ürün / renk / ölçü), M2041 / M2042 / M2044 / M2045 (ürün adı), M2030 / M2031 (depo adı; yoksa kimlik), M2016 (neden adı), M2070 (fiş no ya da kimlik). Kod ve anlam aynı kalır. |

Erişim: görünümler `authenticated` SELECT. Bunlar stok tanım / hareket görünümleridir; **ücret, maliyet, tutar tabloları bu
toptan okuma iznini almaz** — onların okuma yetkisi A4'te ayrıca sınırlanır (221 A4-O). V-2 hiçbir tutar sütunu taşımaz.

Sınama: A1 takımı (`a1-sinama.js`) yeniden; ileti metinleri değiştiği için yalnız metin karşılaştıran adımlar güncellenir, kodlar
aynı kalmalı. Görünüm sayıları ham tablolarla aynı (fark 0). Geri al dosyası görünümleri de kaldırır.

---

## 7. Kabul ölçütleri

1. E1–E7 yalnız `stk2_` işlevlerini ve §6 görünümlerini kullanır; ekranda bakiye / katsayı / hassasiyet hesabı KARAR olarak yok
   (statik tarama: yeni bileşenlerde `stk_stok`, `stk_hareket`, `fis_kes`, `stk_yaz` çağrısı yok).
2. `stk2_donem_ac` adı istemci kaynağında hiç geçmez (denetleyiciye eklenir) ve hiçbir ekran onu çağıramaz.
3. Fiş satırında girilen miktar, birim, katsayı, ana miktar, depo (TRF'de kaynak → hedef) ve depo bakiyesi görünür; ayrıntıda aynıları.
4. Birim seçimi yalnız ürünün o işlem için izinli aktif birimleri.
5. Her `M20xx` reddi ekranda iletisi ve koduyla aynen görünür; form ve kullanıcı girdisi kaybolmaz.
6. Belirsiz sonuçta aynı istekle yeniden gönderim çift fiş üretmez; doğrulama salt okurdur.
7. D0'da tanımlar çalışır, fiş yazma pasif; D1'de hepsi çalışır; durdurmada yazma pasif ve şerit görünür.
8. Çevrimdışı kilit ve yazma katmanı değişmez; mevcut senaryoların hepsi AYNI.
9. Depo bakiyesi ekranındaki sayı `stk2_bakiye_v` ile aynı (ekran ayrıca toplamaz).
10. Kişi adı gösterilmez.

---

## 8. Sınama planı

| Katman | İçerik |
|---|---|
| Birim | `M20xx` ayrıştırma (KR ayrıştırması aynı kalır); ana miktar gösterimi; istek kimliği yaşam döngüsü (içerik değişince yeni, belirsizde sabit). |
| Ekran senaryoları (sahte RPC, `altin-*`) | `senaryo-stk2-tanim` (E1–E4: ekle, pasif reddi M2033 / M2056 nedenleri, sil reddi M2034, M2046), `senaryo-stk2-fis` (GİR / ÇIK / TRF satır tablosu, izinli birim listesi, M2060, M2054, M2055 yeniden onay), `senaryo-stk2-geri-al` (ayrıntı, M2074 kullanım bilgisi, geri alındı görünümü), `senaryo-stk2-durum` (D0 şeridi, durdurma şeridi, çevrimdışı kilit, belirsiz sonuç → doğrula / aynı istekle yeniden gönder). `kosu.sh` listesine eklenir. |
| Gerçek PG uçtan uca (yerel, `m2y_*` kopya + M1 + §6 eki) | Aynı dört akış gerçek sunucuyla: GİR → bakiye, ÇIK yetersiz → M2060 aynen, TRF iki depo bakiyesi, geri al → bakiye eski hâli, M2074 sırası, bayat katsayı (ekran açıkken katsayıyı SQL'le değiştir → M2055), yanıt kaybı (istek işlendi, yanıt düşürüldü → doğrula "yazılmış", yeniden gönder → tek fiş). |
| Statik | `stk2_donem_ac` istemcide yok; yeni bileşenler eski yazma yollarını çağırmıyor. |
| Regresyon | `./yap.sh` temiz, `./test/kosu.sh` mevcut senaryolar AYNI. |

Sürüm numarası, `SURUM_NOTU` ve HTML derlemesi yalnız yerel daldadır; yayın yok.

---

## 9. Kapsam dışı (bu dilimde yok)

- SAY (sayım), AÇL / AÇD (açılış) ekranları — karar tablosu §10.
- Durdurma anahtarını açıp kapatma ekranı (yalnız şerit).
- Dönem açma (hiçbir zaman ekranda yok).
- Depo silmenin Çöp Kutusu'na bağlanması (kullanıcı: bekleyebilir).
- Genel dönüşüm silme, neden pasifleştirme (sunucuda işlevi yok; gerekirse ayrı küçük ek).
- Eski Fişler ekranıyla ortak liste (A4), satış / alış / üretim fişlerinin yeni modele bağlanması (A2–A4).
- Eski stok ekranlarının yeni modeli okuması, iki bakiyenin karşılaştırılması (geçiş provası, A7).
- `fis_satir_koru` ileti hatası (Y-1) — ayrı bulgu.

---

## 10. Açık karar (yalnız iş değiştiren)

| Soru | Seçenekler | Öneri ve gerekçe |
|---|---|---|
| SAY (sayım fişi) A1-E'ye girsin mi? 221'in eski A1-E satırında vardı; sizin A1-E listenizde yok. | (a) Sonraya: açılış / sayım işiyle birlikte. (b) Şimdi: E5'e dördüncü tür. | **(a)**. Sayım, sayılan miktarla bakiye farkından giriş/çıkış üretir; ekranı bir depo-ürün listesi, sayım anı ve fark onayı ister — E5'in satır akışından farklı bir akış. Açılış (AÇL / AÇD) da aynı "sayılan miktar" ekranını kullanacak; ikisini birlikte tasarlamak tek ekran verir. Sunucu SAY'ı zaten destekliyor ve sınanmış; bekletmek bir şeyi bozmaz. |
