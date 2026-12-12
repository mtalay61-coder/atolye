# 224 — A2-E: ekran kapsamı ve kullanıcı akışı (ayırma, yolda bağı, mal kabulü, tartım; yalnız yerel)

1. sürüm, 12 Aralık. YALNIZ BELGE: ekran kodu yazılmadı, A3'e başlanmadı.

**Kapanış (12 Aralık, 6. tur):** `stok-v2/model2/A2E-KAPANIS.md` (dal `claude/model2-yerel`) — §7 ölçüt eşleştirmesi. §3.A1
Alış Siparişi formunda kimlikli kalem YAPILDI. Eşlemeler listesi, fazla için siparişsiz kabul bağlantısı ve kabulde yolda dağılım
önizlemesi yapılmadı, tamamlandı sayılmadı → A3-E (`225-A3-KAPSAM.md` §2.3).

**Durum (12 Aralık, sonraki tur):** E1–E4, E6–E8 yerel dalda UYGULANDI (`claude/model2-yerel`, A2-RAPOR §6; sınama 33 ✓ / 0 ✗).
E5 (ihtiyaç / ayırma) ve ayrılmış transfer kullanıcı kararıyla **A3-E**'ye kaldı. §3'teki Alış Siparişi formunda kimlikli kalem,
eşlemeler listesi ve "fazlası için siparişsiz kabul" bağı yapılmadı. E8 artık Yönetici olmayan kullanıcıya da verilebiliyor (Y2–Y5). Canlı, deneme projesi, `main`, `surum.json` ve yayın
kapsam dışı.

Dayanaklar:
- 223 2. sürüm (A2 sunucu kapsamı, S-A2-1 / S-A2-2 / transfer kararları);
- `stok-v2/model2/A2-RAPOR.md` (sunucu davranışı, dal `claude/model2-yerel`; ek tur 59247ff: tartım tanımı yetkisi, A1 regresyonu);
- 222 (A1-E ekran kalıbı ve kimlik kuralları — burada TEKRAR edilmez, aynen geçerli).

Kullanıcı isteği (12 Aralık): "A2 ekran kapsamını ve kullanıcı akışını belge olarak hazırla, ekran koduna veya A3'e başlama."

---

## 0. İlkeler (222 §0 aynen; A2'ye özgü eklemeler)

| İlke | A2'de uygulaması |
|---|---|
| Kural tek yerde: sunucu | Serbest, ayrılmış, yolda, kabul edilmemiş, beklenen ağırlık ve tahmini miktar ekranda yalnız BİLGİ olarak gösterilir (görünümlerden). Kararı `stk2_` işlevleri verir. Ekranın kendi ön denetimi yalnız boş alan, sıfır / eksi miktar ve seçilmemiş depo / kalem / ihtiyaçtır. |
| Kimlik | Kalem, ihtiyaç, varyant, birim, depo, cari seçimleri kimlik taşır; ad yalnız gösterimdir. Eski alış kaleminde ad (renk / beden / birim metni) ile ÖNERİ dahi yapılmaz (S-A2-1: "ad üzerinden sessiz eşleme yapılmasın"). |
| Ret iletisi aynen | `M21xx` iletisi kodu ile kesilmeden gösterilir. İletiler sunucuda ad + kod taşır (A2-İ1: kalem «sipariş no / ürün» (kalem kodu)). |
| Kişi adı yok | Sayan, onaylayan, tartan, eşleyen sunucuda yalnız kimlik (`auth.uid`) olarak saklanır; ekranlar kişi göstermez (görünümler de taşımaz). |
| Mali alan yok | Kabul ekranında fiyat / tutar alanı yok (S3; mali yarı A4). Siparişsiz kabul cari yazmaz. |
| Eski yol | Mevcut Alış Siparişi, Stok, Depo (rezervasyon) ekranları DEĞİŞMEZ — tek istisna §3.A1 (yeni kalemde kimlik seçimi; yalnız model kurulu veritabanında). |
| Çevrimdışı kilit, yazma katmanı | Gevşetilmez; 222 §4.2–4.3 aynen. Her A2 yazması tek RPC ve istek kimlikli; belirsiz sonuçta aynı istekle yeniden gönderim, doğrulama salt okur. |
| Yerleşim | A1-E'deki tek modül (Depo › "Stok (yeni model)") genişler; nihai yerleşim kesinleşmiş sayılmaz (kullanıcı). |

---

## 1. Model durumu

222 §1 aynen. Tüm A2 yazmaları `stk2_kapi` kullanır: D0'da M2001, durdurmada M2002. Ekranlar şeritle bildirir, kaydet düğmeleri
pasif olur; sunucu reddi yine aynen gösterilir.

Tartım tanım yazmaları (`stk2_tartim_ayar_yaz`, `stk2_ambalaj_dara_yaz`) dönem kapısına bağlı değildir; D0'da da çalışır, A1
tanımları gibi kesimden önce hazırlanabilir.

---

## 2. Ekran listesi

| # | Ekran | Yer (öneri) | Sunucu | Not |
|---|---|---|---|---|
| A2-E1 | **Mal kabul** (siparişli / siparişsiz) | Stok (yeni model) › yeni sekme "Mal kabul" | `stk2_kabul_yaz` | Bir araçtan gelen malın belgesi; satır satır sayım / ambalaj / tartım |
| A2-E2 | **Bekleyen kabul satırları** (tartım sapması) | "Mal kabul" sekmesinde ikinci görünüm "Bekleyenler" (sayaç rozetli) | `stk2_kabul_tartim`, `stk2_kabul_sayim`, `stk2_kabul_onay` | Yeniden tartım, sayımla doğrulama, sapma onayı / reddi |
| A2-E3 | **Alış kalemi eşlemesi** | "Mal kabul" içinde, eşlemesiz ya da bayat kalem seçilince açılan adım; ayrıca "Eşlemeler" listesi | `stk2_kalem_esle`, `stk2_kalem_esleme_v` | Eski kalemde kullanıcı doğrulaması (S-A2-1) |
| A2-E4 | **Depo durumu**: depoda / ayrılmış / serbest | Mevcut "Depo bakiyesi" sekmesi genişler (iki yeni sütun) | `stk2_depo_durum_v` | A1-E7'nin yerine geçer; ayrılmış satıra tıklayınca hangi ihtiyaca ayrıldığı (`stk2_tahsis_v`) |
| A2-E5 | **İhtiyaçlar ve ayırma**: ihtiyaç listesi + AYR / ÇÖZ / DEV / YOL / ayrılmış TRF | Stok (yeni model) › "Ayırmalar" sekmesi (§9 karar K-1) | `stk2_tahsis_yaz`, `stk2_yolda_yaz`, `stk2_tahsis_transfer`; `stk2_ihtiyac_v`, `stk2_yolda_v` | Sahip türünden bağımsız genel bileşen (S-A2-2); A3 üretim, A5 satış ekranı aynı bileşeni çağırır |
| A2-E6 | **Fişler** listesi / ayrıntı / geri alma — yeni türler | Mevcut "Fişler" sekmesi | `stk2_geri_al` | AYR / ÇÖZ / DEV / YOL / ALG ve ayrılmış TRF ayrıntısı; M2140 |
| A2-E7 | **Tartım kart değerleri**: net ağırlık, sapma sınırı, ambalaj darası | Stok (yeni model) › Tanımlar › ürün seçimi › "Tartım" bölümü | `stk2_tartim_ayar_yaz`, `stk2_ambalaj_dara_yaz` | Düzenleme + sapma onayı yetkisi (ek tur) |
| A2-E8 | **Yetki düzenleyicisinde dört yeni işlem** | Tanımlar › Kullanıcılar (mevcut ekran) | — | Bugün yalnız Yönetici bu yetkilere sahip olabiliyor (§4.1) |

---

## 3. Akışlar

### A2-E1 — Mal kabul

**Başlık:**
1. **Tür**: Siparişli / Siparişsiz (iki düğme).
2. **Tedarikçi** (cari, zorunlu; kimlikle seçilir). Siparişlide siparişin carisi önerilir, değiştirilebilir; sunucu kayıtlı cariyi
   denetler (M2120).
3. **Sipariş** (yalnız siparişli): yalnız `tip = Alış` siparişler. Sipariş seçilince kalemleri listelenir (§ kalem tablosu).
4. **Hedef depo** (zorunlu, aktif depolar; varsayılan: ilk kalemin ürününün varsayılan deposu).
5. Açıklama (isteğe bağlı).

**Kalem tablosu (siparişli):** her kalem için
- ürün / renk / beden;
- sipariş miktarı + birim (kalemdeki metin, yalnız gösterim);
- **eşleme durumu**: *eşlenmiş* (varyant + birim + katsayı), *kimlikli — ilk kabulde kendiliğinden eşlenir* (`ek.stk2` var),
  *eşlenmemiş — doğrulama gerekli*, *bayat — yeniden doğrulama gerekli*;
- **kabul edilmemiş** (ana birimle, `stk2_kalem_esleme_v.kabul_edilmemis`);
- **yolda bağları**: hangi ihtiyaçlara bağlı, bağ sırasıyla (`stk2_yolda_v.sira`).

Eşlenmemiş ya da bayat kalemde "Kabul et" yerine "Doğrula ve eşle" düğmesi çıkar (A2-E3). Ekran kalemi kendiliğinden eşlemez.

**Satır ekleme** — her satır bir kaleme (siparişli) ya da serbest varyant seçimine (siparişsiz) bağlıdır. Miktar kaynağı üç düğme:

| Kaynak | Alanlar | Ekranda bilgi | Sunucuya giden |
|---|---|---|---|
| **Sayım** | kabul miktarı + birim (ürünün `alis` izinli birimleri) | ana miktar = girilen × katsayı | `kaynak: sayim`, `kabul{girilen_miktar, birim_id}` |
| **Ambalaj** | ambalaj birimi (ürüne özgü birim, ör. koli = 25 çift) + adet | beklenen = adet × ambalaj katsayısı; kabul = beklenen (değiştirilemez; farklıysa sayım ya da tartım kullanılır, M2123) | `kaynak: ambalaj`, `ambalaj{birim_id, adet}` |
| **Tartım** | ambalaj birimi + adet, **brüt (g)**, kabul miktarı | kart değerleri (net ağırlık, dara, sınır — kaynağı: varyant / ürün), beklenen, **tahmini (yuvarlanmamış)**, sapma %, sınır içinde mi | `kaynak: tartim`, `ambalaj`, `tartim{brut_g, beklenen, tahmini}`, `kabul` |

- Tartımda tahmini miktar kabul alanına **kendiliğinden yazılmaz**. Kullanıcı kabul miktarını kendisi girer; ekran yalnız "tahmini
  246,5 — kabul ana birimin hassasiyetine oturmalı (246 ya da 247)" bilgisini verir. Sunucu M2054 ile en yakın iki değeri söyler.
- Ekranın gönderdiği beklenen / tahmini değer, sunucunun kopyalardan hesapladığıyla uyuşmazsa M2121 döner ("kart değişmiş olabilir").
  Ekran kart değerlerini yeniden okur, satırı yeniden gösterir, kullanıcı yeniden onaylar. Kendiliğinden yeniden göndermez.
- Sınır aşılmışsa satır sarı işaretlenir: "Sınır aşıldı (−%1,4 / sınır %1) — kaydedilirse satır BEKLER, stok girmez". Gönderim
  engellenmez; satır sunucuda *bekliyor* olur (A2-E2).
- Kart değeri tanımsızsa (net ağırlık ya da dara yok) tartım düğmesi seçilebilir. Gönderimde sunucu M2121 verir; ekran "Tanımlar ›
  Tartım" bağlantısını gösterir (A2-E7).

**Siparişli kabulde kalem sınırı:** satır miktarı kalemin kabul edilmemiş miktarını aşarsa sunucu M2115 verir ("fazlası siparişsiz
kabul olarak ayrı yazılır"). Ekran fazlayı kendiliğinden bölmez. İletinin yanında "Fazlası için siparişsiz kabul aç" bağlantısı
olur: aynı tedarikçi ve depoyla yeni bir siparişsiz kabul formu açılır, miktar kullanıcıya bırakılır.

**Kaydetmeden önce özet:**
- "Ana depo · 3 satır · 2 kesin (+80 çift) · 1 bekleyecek (tartım sapması)".
- Kalemin yolda bağları varsa: "Bu kabulle 'Üretim SNM-12 (kalem …)' ihtiyacına 60 çift ayrılmış olarak girer (bağ sırası: en eski
  bağ önce)". Dağılımı ekran yalnız GÖSTERİR; sunucu aynı sırayla uygular.

**Sonuç:**
- "Kabul «no» yazıldı; ALG fişi «no»"; bekleyen satır varsa "1 satır bekliyor".
- Bağlantılar: kabul ayrıntısı, ALG fişi (A2-E6).
- Form temizlenir, yeni istek kimliği üretilir.

**Ret:** kalıcı kutuda, satır numarası iletideyse satır işaretli. Form ve istek kimliği 222 §4.3'teki gibi korunur.

#### A2-E1 / A1 — Yeni alış kaleminde kimlik seçimi (S-A2-1, mevcut ekrana tek ek)

S-A2-1: "Yeni kalemlerde varyant ve birim baştan kimlikle seçilsin."
- Mevcut Alış Siparişi kalem formunda, YALNIZ model kurulu ve D1 açık veritabanında, ürün + renk + beden seçimi varyantı
  `stk2_varyant_v`'den KİMLİKLE çözer. Birim, ürünün `alis` izinli aktif stok birimlerinden seçilir.
- Kayıtta kaleme `ek.stk2 = {varyant_id, birim_id}` yazılır. İlk YOL / kabul eşlemeyi buradan kendisi kurar (kaynak `kimlik`);
  kullanıcıya ikinci kez sorulmaz.
- Varyant yoksa ya da birim izinli değilse kalem kaydı DURUR ("Bu renk/beden için varyant tanımlı değil", "Bu birim alışta izinli
  değil — Ürün kartı › Stok"). Ekran varyant ya da birim yaratmaz.
- Kalem sonradan değiştirilirse (miktar / birim / ürün / kimlik) eşleme bayat olur. Kabul ekranı bunu gösterir (§ kalem tablosu).
  Eşlenmiş kalemin SİLİNMESİ D1'de sunucuda engellidir (M2119); Alış Siparişi ekranı bu reddi aynen gösterir.
- D0'da ya da model kurulu değilken form bugünkü gibidir (eski yol değişmez).
- Bu, A2-E'de mevcut bir ekrana dokunan TEK değişikliktir. Mevcut senaryolar (Alış Siparişi) AYNI kalmalı. Yeni alanlar yalnız
  model kurulu sahte RPC'li senaryoda görünür.

### A2-E2 — Bekleyen kabul satırları (tartım sapması)

Liste (`stk2_kabul_v`, `durum = bekliyor`):
- kabul no, tarih, depo, ürün / renk / beden;
- beklenen, son tartımın tahmini ve sapması, sınır;
- tartım sayısı, isaret (ör. "sınır aşıldı").

Satır ayrıntısında tüm tartımlar (`stk2_tartim_v`) sırayla, her birinin KOPYA kart değerleriyle gösterilir. Eski tartımlar silinmez.

| Eylem | Kim | Akış | Sunucu | Ret |
|---|---|---|---|---|
| **Yeniden tart** | mal kabul | yeni brüt (g) → ekran yeni tahmini + sapmayı gösterir → gönder. Son tartım esas. Sınır içindeyse kullanıcı kabul miktarını girer, satır kesinleşir (ALG) | `stk2_kabul_tartim` | M2121, M2122 (satır bekleyen değil / tartımlı değil), M2123 |
| **Sayımla doğrula** | mal kabul | sayılan miktar (zorunlu) → kabul = sayılan → kesin | `stk2_kabul_sayim` | M2123 (sayılan = kabul olmalı) |
| **Sapmayı onayla** | **sapma onayı yetkisi** | kabul miktarı + **gerekçe (zorunlu)**; ekranda önerilen (tahmini) ve kesin yan yana, "ayrı saklanır" notuyla | `stk2_kabul_onay{karar: onay}` | M2124 (gerekçe), 42501 |
| **Reddet** | sapma onayı yetkisi | gerekçe zorunlu; "stok hareketi olmaz, satır *reddedildi*" | `stk2_kabul_onay{karar: red}` | M2124 |

Normal kullanıcıya onay / red düğmeleri görünmez. Görünse bile sunucu 42501 verir; gizlemek güvenlik değildir. Bekleyen satırın
deposu pasife alınamaz (M2141); A1-E depo ekranı bu iletiyi aynen gösterir.

### A2-E3 — Alış kalemi eşlemesi (eski kalem doğrulaması)

**Açılış:** kabulde ya da "Eşlemeler" listesinde, eşlenmemiş / bayat kalem.

**Ekranda yan yana iki bölüm.**
- **Kalemde yazan** (yalnız okunur):
  - sipariş no, ürün (kimlikle);
  - renk metni, beden metni, birim metni;
  - kalem miktarı, karşılanan (D0).
- **Seçim** (kimlikle):
  - varyant, kalemin ürününün varyantlarından;
  - birim, ürünün `alis` izinli aktif birimlerinden;
  - seçimin katsayısı;
  - **ana miktar = kalem miktarı × katsayı**;
  - D0'da karşılananın ana karşılığı.

**Kurallar:**
- Varyant ya da birim için ÖNERİ, ön seçim veya addan otomatik seçim YOK. Liste boş başlar, kullanıcı seçer (S-A2-1).
- Kalemde `renkId` / `olcuId` kimliği varsa ekran bunu "kalemin renk kimliği: «ad»" olarak gösterir. Çelişen seçimi sunucu reddeder
  (M2112). Ekran ön seçim yapmaz; yalnız çelişkiyi önceden kırmızıyla bilgi olarak gösterebilir.
- Onay kutusu: "Kalemdeki «Siyah / 40 / koli» bilgisinin bu varyant ve birime karşılık geldiğini doğruluyorum."
  - Gönderim: `{kalem_id, varyant_id, birim_id, kalem_miktar: <ekranda gösterilen>, dogrulama: true}`.
  - Kalem başka cihazda değiştiyse sunucu M2118 verir ("ekranı yenileyip yeniden doğrulayın").
- Ana miktar hassasiyete oturmuyorsa sunucu reddeder (M2054). Ekran sessiz yuvarlamaz.

**Eşleme değişikliği:**
- Geçerli ALG, bekleyen kabul satırı ya da açık yolda bağı varsa değiştirilemez (M2113). İleti bağlı fiş / satır numaralarını sayar.
- Ekran bu numaraları tıklanabilir gösterir ve düzeltme yolunu yazar: "Önce bu fişleri sondan başa geri alın (Fişler), bağları
  çözün; sonra yeniden eşleyin."
- Zincirleme geri alma düğmesi YOK. Her geri alma ayrı onaylı işlemdir (A2-RAPOR §4.3).

**Eşlemeler listesi** (`stk2_kalem_esleme_v`): kalem, sipariş, varyant, birim, katsayı, ana miktar, kabul edilen, kabul edilmemiş,
yolda, kaynak (kimlik / doğrulama), durum (geçerli / bayat). Kişi sütunu yok.

### A2-E4 — Depo durumu

A1-E7 tablosuna iki sütun eklenir: **depoda / ayrılmış / serbest** (`stk2_depo_durum_v`, açık dönem). Ayrılmış hücresi tıklanınca
hangi ihtiyaca ayrıldığı görünür (`stk2_tahsis_v`): ihtiyaç sahibi (üretim / satış kalemi, ad + kod) ve miktar.

A1-E fiş ekranında (ÇIK / TRF) "depo bakiyesi (şimdi → sonra)" sütunu **serbest** üzerinden gösterilir: "serbest 30 → 6
(depoda 50, ayrılmış 20)". Kural 2'nin ekrandaki karşılığı budur. Karar yine sunucudadır; ileti M2101 ayrılmışı ve diğer depoları sayar.

### A2-E5 — İhtiyaçlar ve ayırma (genel bileşen; giriş noktası K-1)

**İhtiyaç listesi** (`stk2_ihtiyac_v`):
- sahip (üretim no / satış kalemi, ad + kod), ürün / renk / beden;
- ihtiyaç, ayrılan, yolda, **eksik**;
- üç terim ayrı sütun (kural 7); ekran toplamaz, görünümü gösterir.

**İhtiyaç ayrıntısı:**
- depo depo ayrılan (`stk2_tahsis_v`);
- kalem kalem yolda (`stk2_yolda_v`, bağ sırası).
- Eylemler aşağıdadır. Her eylem tek satırlı ya da çok satırlı fiş olarak yazılır.

| Eylem | Yetki | Alanlar | Ekranda bilgi | Sunucu | Başlıca ret |
|---|---|---|---|---|---|
| **Ayır (AYR)** | stok · ayirma | depo (yalnız seçilen depo), miktar + birim | o deponun serbesti; ihtiyacın açık kalanı (ihtiyaç − ayrılan − yolda) | `stk2_tahsis_yaz{tur: AYR}` | M2101 (serbest yetmiyor; diğer depolar ileti içinde — başka depodan düşülmez), M2102 (aşırı ayırma) |
| **Serbest bırak (ÇÖZ)** | stok · ayirma | depo, miktar | o depodaki ayrılmış | `{tur: COZ}` | M2103 |
| **Başka işe devret (DEV)** | stok · devir (başlangıçta yalnız Yönetici) | hedef ihtiyaç (aynı varyant; kimlikle), depo, miktar, **neden (zorunlu)** | iki ihtiyacın açık kalanı | `{tur: DEV}` | M2104, M2105, M2102 |
| **Ayrılmış malı taşı (TRF)** | stok · ayirma | kaynak depo → hedef depo, miktar | kaynaktaki ayrılmış; "hedefte aynı işe ayrılmış kalır" | `stk2_tahsis_transfer` | M2103, M2106 (serbest satır yok), M2030 / M2032 |
| **Alışa bağla / bağı çöz (YOL)** | stok · mal_kabul | alış kalemi (eşlenmiş, aynı varyant), miktar, yön | kalemin kabul edilmemiş ve bağlanmamış kısmı | `stk2_yolda_yaz` | M2111 / M2114 (eşleme yok / bayat → A2-E3), M2115, M2116, M2105 |

**Transfer ayrımı (kullanıcı kararı):**
- A1-E fiş ekranındaki normal TRF yalnız serbest stoğu taşır. Ayrılmış mal o ekrandan taşınamaz; sunucu M2101 verir ve ileti
  ayrılmışı söyler.
- Ayrılmış malın taşınması yalnız buradaki ayrı "Ayrılmış malı taşı" eylemidir. Fişte bütün satırlar ihtiyaç kaynaklıdır; serbest ve
  ayrılmış aynı fişte karışmaz.
- Ekranda iki ayrı düğme, iki ayrı başlık kullanılır: "Serbest stok transferi" (A1-E) ve "Ayrılmış malı taşı (aynı işe ayrılmış kalır)".

S-A2-2: bileşen `sahip_tur`'a bakmaz. A3'te üretim ekranı, A5'te satış siparişi ekranı aynı bileşeni ihtiyaç kimliğiyle açar.
Satış ihtiyacını AÇAN eylem A5'tedir; A2-E'de ihtiyaç açma düğmesi YOK.

### A2-E6 — Fişler: yeni türler, ayrıntı, geri alma

**Liste:** A1-E6'ya AYR / ÇÖZ / DEV / YOL / ALG türleri ve "ayrılmış TRF" etiketi eklenir. Süzgeçte tür seçimi.

**Ayrıntı:**

| Fiş | Gösterilen |
|---|---|
| AYR / ÇÖZ / DEV | ihtiyaç (sahip ad + kod), depo, miktar; DEV'de kaynak → hedef ihtiyaç ve neden |
| YOL | alış kalemi (sipariş no / ürün), ihtiyaç, bağ / çözme, miktar |
| ALG | Kabul no ve tedarikçi gösterilir (ad, cari kartından; görünüm yalnız kimlik verir). Fiziksel satırlar: depo +. Sanal satırlar: yolda −, tahsis + ("şu ihtiyaca ayrılmış olarak girdi"). Kabul satırları kaynak (sayım / ambalaj / tartım) ve tartım özetiyle gösterilir. |
| Ayrılmış TRF | kaynak → hedef depo; satır başına ihtiyaç; "fiziksel −/+ ve ayrılmış −/+" çiftleri |

**Geri alma** (A1-E6 akışı, onay kutusunda ne döneceği yazar):
- **ALG:** depo girişi, ihtiyaca ayrılan pay ve yolda düşüşü BİRLİKTE geri döner. Yolda bağı yeniden açılır, kabul satırları "geri
  alındı" olur, tartımlar kalır.
- **M2140:** ayrılan / yolda payı sonraki fişlerde kullanılmışsa ret. İleti engelleyen fişleri numarayla sayar (toplam yetse bile).
  Ekran numaraları tıklanabilir yapar ve "önce bunları geri alın (sondan başa)" yazar. Zincirleme geri alma YOK.
- M2072 zaten geri alınmış; M2073 pasif depo; M2002 durdurma — A1-E ile aynı.

### A2-E7 — Tartım kart değerleri

Ürün seçilince:
1. **Net ağırlık** (g / ana birim; ürün düzeyi ve isteğe bağlı varyant düzeyi — varyant değeri ürününkini ezer, ekranda "kaynak:
   varyant / ürün" yazar).
2. **Sapma sınırı (%)**: boş = "sınır tanımsız — tartım kapısı çalışmaz" uyarısı.
3. **Ambalaj darası**: ürünün izinli ambalaj birimleri (ürüne özgü birimler) satır satır, dara (g). Ana birim için dara 0, düzenlenmez.
   İzinsiz birime dara yazılamaz (M2142).

**Yetki** (ek tur düzeltmesi): yazma **stok · düzenleme VE stok · tartim_sapma_onay** ister. Sapma sınırını genişletmek, onaysız
kesinleştirmekle aynı sonucu verir. İkisinden biri yoksa bölüm salt okurdur; sunucu 42501 verir.

**Geçmiş kabul:** ekranda sabit not — "Değişiklik yalnız yeni kabulleri etkiler; geçmiş kabul ve tartımlar kart değerlerinin
kopyasını taşır" (T7).

**Değişiklik izi:** satırda yalnız son değişiklik zamanı var; değiştiren kişi ve önceki değer saklanmıyor (A2-RAPOR §4.5, T10d).
Ekran "son değişiklik: «zaman»" gösterir, kişi göstermez. Geçmiş tablosu kararı §9 K-3.

### A2-E8 — Yetki düzenleyicisinde yeni işlemler

**Bugünkü durum:**
- Tanımlar › Kullanıcılar ekranı (`130-tanimlar`) her modül için yalnız dört işlem gösteriyor: görüntüleme / düzenleme / kaydetme /
  silme.
- A2'nin işlem anahtarları (`stok.ayirma`, `stok.devir`, `stok.mal_kabul`, `stok.tartim_sapma_onay`) bu ekrandan verilemiyor; bugün
  yalnız Yönetici (tüm yetki) bunlara sahip.
- Etkisi: Yönetici dışındaki kimse kabul yapamaz, ayıramaz.

**Kapsam:**
- `stok` modülü satırında dört ek onay kutusu ("Ayırma", "Ayrılmış malı devretme", "Mal kabul", "Tartım sapmasını onaylama"),
  açıklamalarıyla.
- Rol şablonları (`ROL_SABLONLARI`) değişmez: devir ve sapma onayı başlangıçta yalnız Yönetici'de (223 §2.9).
- Bunlar kullanıcı kayıt verisinde (`tanimlar.veri.kullanicilar[].yetkiler.stok`) yeni anahtarlardır. Mevcut anahtarlar değişmez.
  Sunucu tarafı zaten bu anahtarları okuyor (`yetki_var_mi`).

**Not (ek tur etkisi):** "Üretim" ve "Üretim + Muhasebe" şablonları `stok.duzenleme` içeriyor. Düzeltmeden önce bu kullanıcılar
tartım kartını değiştirebilirdi; şimdi sapma onayı da gerektiği için değiştiremez. Bu bilinçli daralmadır.

---

## 4. Ortak davranışlar

### 4.1 Yetki özeti (sunucudaki `stk2_yetki` çağrılarından okundu)

| Eylem | Gereken | Ekranda (gizleme kolaylıktır, güvenlik değil) |
|---|---|---|
| A2-E1 kabul yaz, A2-E2 yeniden tartım / sayım, YOL | stok · mal_kabul | düğmeler gizli |
| A2-E2 sapma onayı / reddi | stok · tartim_sapma_onay | düğmeler gizli |
| A2-E3 kalem eşleme | stok · mal_kabul | düğme gizli |
| AYR / ÇÖZ / ayrılmış TRF | stok · ayirma | düğmeler gizli |
| DEV | stok · devir | düğme gizli |
| A2-E6 geri alma | her zaman stok · silme, ÜSTÜNE türüne göre: AYR / ÇÖZ / ayrılmış TRF → ayirma; DEV → devir; YOL / ALG → mal_kabul | düğme gizli |
| A2-E7 tartım kartı | stok · duzenleme **ve** stok · tartim_sapma_onay | bölüm salt okur |
| Görüntüleme (görünümler) | stok · görüntüleme (ekran); görünümler `authenticated` SELECT | sekme görünür |

Tablo `M2-ayirma.sql` içindeki `stk2_yetki` çağrılarından okundu (geri alma: `stk2_geri_al` önce `silme`, sonra türe göre ikinci anahtar).

### 4.2 Belirsiz sonuç

222 §4.3 aynen; her A2 yazma işlevi istek kimliğiyle idempotent (A2-K "istek tekrarı" ölçüldü). Doğrulama salt okurdur:
- kabul: `stk2_kabul_v` içinde istek;
- fiş türleri: `stk2_fis` istek alanı;
- eşleme: `stk2_kalem_esleme_v`'de geçerli eşleme aynı içerikle var mı.

Kalıcı belirsiz kayıt (A1-E'deki `stk2:tanim-belirsiz` kalıbı) A2 yazmaları için de tutulur. Belirsizken form kilitli kalır.

### 4.3 İki cihaz / bayat ekran

Sunucunun bayatlık retleri ekranda ayrı ele alınır; hiçbiri kendiliğinden yeniden göndermez:

| Kod | Durum | Ekranın yaptığı |
|---|---|---|
| M2118 | kalem miktarı değişti | eşleme adımını yeniden okur |
| M2114 | eşleme bayat | A2-E3'e yönlendirir |
| M2121 | kart değişti | kart değerlerini yeniden okur, satırı yeniden gösterir |
| M2055 | katsayı değişti | A1-E'deki gibi |
| M2101 / M2103 | başka cihaz serbesti ya da ayrılmışı kullandı | durum görünümlerini yeniler |

A1-E kapanışındaki sınır burada da geçerlidir: aynı ad ya da aynı miktar, işlemin bu cihazdan yapıldığını kanıtlamaz. Sonuç ancak
istek kimliğiyle doğrulanır.

---

## 5. Ret nedenleri — ekranda ne görünür (A2 kodları; A1 kodları 222 §5)

Hepsi iletisi ve kodu ile AYNEN. "Ek" ekranın tek ek davranışı.

| Kod | Ne zaman | Ek |
|---|---|---|
| M2100 | İhtiyaç yok / iptal / açık dönemde değil | ihtiyaç listesini yeniler |
| M2101 | Serbest yetmiyor (diğer depolar dahil) / ayrılmış > depoda | durum görünümünü yeniler; başka depodan düşmeyi önermez, transfer önerebilir |
| M2102 | Aşırı ayırma / bağ (ayrılan + yolda > ihtiyaç) | — |
| M2103 | Ayrılmış yetmiyor | — |
| M2104 | DEV: neden / hedef eksik, aynı ihtiyaç, farklı varyant | ilgili alanı işaretler |
| M2105 | Varyant ihtiyaçla / kalemle uyuşmuyor | — |
| M2106 | Ayrılmış transferde serbest satır | "serbest mal normal transferle" bağlantısı |
| M2110 | Kalem alış kalemi değil / yok / sıfır / başka siparişin | — |
| M2111 / M2117 | Eşleme yok / doğrulama işareti yok | A2-E3'ü açar |
| M2112 | Ürün / varyant / birim / renk / ölçü kimliği çelişkisi | seçimi işaretler |
| M2113 | Eşleme değiştirilemez (ALG / bekleyen / yolda) | fiş numaraları tıklanabilir, düzeltme yolu metni |
| M2114 | Eşleme bayat | A2-E3 |
| M2115 | Kalem sınırı aşıldı (kabul / yolda) | "Fazlası için siparişsiz kabul aç" |
| M2116 | Yolda bağı yetmiyor | — |
| M2118 | Kalem miktarı ekrandakinden farklı | eşlemeyi yeniden okur |
| M2119 | Eşlenmiş kalem silinemez (eski Alış Siparişi ekranında) | — |
| M2120 | Kabul başlığı / satır biçimi | alanı işaretler |
| M2121 | Tartım: brüt / kart değeri / bayat beklenen-tahmini | kart değerlerini yeniden okur; "Tanımlar › Tartım" bağlantısı |
| M2122 | Kabul satırı yok / bekleyen değil / tartımlı değil | bekleyen listesini yeniler |
| M2123 | Kabul miktarı / sayılan / ambalaj eşitliği / sınır içinde kesinleştirme | satırı işaretler |
| M2124 | Onay kararı / gerekçe eksik | gerekçe alanını işaretler |
| M2130 | Eski yoldan üretim rezervasyon bağı (eski Üretim ekranında, D1) | — (eski ekran iletiyi aynen gösterir) |
| M2140 | Geri alma: pay sonraki fişlerde kullanılmış | fiş numaraları tıklanabilir |
| M2141 | Depo pasife alınamaz: bekleyen kabul satırı | — |
| M2142 | Dara: ambalaj bu ürün için tanımlı değil | — |
| 42501 | Yetki | mevcut açıklama |

**Uygulama öncesi denetim:** M2130 ve M2119 eski ekranlarda (Üretim, Alış Siparişi) bugün nasıl görünüyor — ham "Supabase 400"
olarak mı? Ekran kodundan önce ölçülür. Gerekirse yalnız ileti ayrıştırıcısına `M21\d\d` eklenir (222 §4.4 kalıbı).

---

## 6. Sunucu ekleri (ekranın gerektirdiği; ekran kodundan önce ayrı onay)

Bu belgede yalnız ihtiyaç olarak listelenir; hiçbiri yapılmadı.

| # | Ek | Neden |
|---|---|---|
| S-E1 | `stk2_kabul_v`'ye kabul `istek` alanı (ya da salt okur "istek var mı" işlevi) | belirsiz sonuç doğrulaması (§4.2) |
| S-E2 | Bekleyen kabul satırı sayısı görünümü (depo / genel) | A2-E2 rozeti; ekran saymasın |
| S-E3 | İleti ayrıştırıcısı `M21\d\d` (istemci, A1-E §4.4 kalıbı) | ret iletisi aynen |

**Gerekmediği doğrulanan:** tartım kart değerleri için ayrı görünüm. `stk2_tartim_ayar` / `stk2_ambalaj_dara` `authenticated`
SELECT'e açık (mali alan yok).

---

## 7. Kabul ölçütleri (A2-E)

1. A2 ekranları yalnız `stk2_` işlevlerini ve A2 / A1-E görünümlerini kullanır. Statik tarama: eski `stk_stok`, `fis_kes`,
   `rezervasyon` yazma yolu çağrılmaz. Tek istisna §3.A1 (kalem `ek.stk2` alanı, mevcut kalem kaydıyla birlikte).
2. Eski alış kaleminde varyant / birim için ad tabanlı öneri ya da ön seçim YOK; eşleme yalnız açık doğrulamayla. Sınamada kalem
   metniyle birebir aynı adlı varyant varken bile seçim boş başlar.
3. Tartımda tahmini miktar kabul alanına kendiliğinden yazılmaz; sınır aşan satır kaydedilince *bekliyor* görünür, stok değişmez.
4. Sapma onayı / reddi yalnız sapma onayı yetkisiyle; gerekçe zorunlu; önerilen ve kesin ayrı görünür.
5. Normal TRF ekranı ayrılmış malı taşımaz; ayrılmış mal yalnız "Ayrılmış malı taşı" ile ve hedefte aynı ihtiyaca ayrılmış görünür.
6. Depo durumunda depoda / ayrılmış / serbest ayrı; fiş ekranındaki bakiye bilgisi serbest üzerinden.
7. Her `M21xx` reddi iletisi ve koduyla aynen; form ve girdi kaybolmaz; bayatlık retleri yeniden okumaya yönlendirir, kendiliğinden
   yeniden göndermez.
8. Belirsiz sonuçta aynı istekle yeniden gönderim çift kabul / çift fiş üretmez; doğrulama salt okur.
9. Kişi adı ve mali alan hiçbir A2 ekranında yok.
10. Yetki düzenleyicisinde dört yeni işlem verilebilir. Verilmeyen kullanıcıda düğmeler gizli, sunucu 42501.
11. Mevcut senaryoların hepsi AYNI; Alış Siparişi ekranı model kurulu değilken değişmemiş.
12. A1-E sınaması (`a1e-ekran.js`) A2 kuruluyken yeşil kalır.

---

## 8. Sınama planı

| Katman | İçerik |
|---|---|
| Birim | `M21xx` ayrıştırma; tartım bilgi hesabı (beklenen / tahmini / sapma) sunucu sonucu ile aynı örneklerde (T1–T6 değerleri); istek kimliği yaşam döngüsü |
| Ekran senaryoları (sahte RPC, `altin-*`) | `senaryo-stk2-kabul` (sayım / ambalaj / tartım, sınır aşımı → bekliyor, M2115 fazlası, M2121 bayat kart), `senaryo-stk2-bekleyen` (yeniden tartım, sayım, onay, red, yetkisiz düğme yok), `senaryo-stk2-esleme` (eski kalem: boş başlayan seçim, çelişki M2112, M2118, M2113 numaraları), `senaryo-stk2-ayirma` (AYR / ÇÖZ / DEV / ayrılmış TRF / YOL, normal TRF'nin ayrılmışı taşımaması), `senaryo-alis-kalem-kimlik` (model kurulu / kurulu değil) |
| Gerçek PG uçtan uca (yerel `m2e_*` kopya + M1 + M2) | A1-E sınaması kalıbı: tam akış (eşle → bağla → kabul → bekleyen → onay → ALG ayrıntısı → geri al), ad değişikliği (ürün / depo adı değişince iletiler yeni adla), iki cihaz (aynı kalemi iki cihaz eşler / kabul eder; biri M2113 / M2115), yanıt kaybı (kabul işlendi, yanıt düştü → doğrula → tek kabul), yetkisiz kullanıcı |
| Regresyon | `./yap.sh` temiz; `./test/kosu.sh` AYNI; `a1e-ekran.js` A2 kuruluyken yeşil; `a2-sinama.js` değişmeden yeşil |

---

## 9. Açık kararlar (yalnız iş değiştiren)

| # | Soru | Seçenekler | Öneri ve gerekçe |
|---|---|---|---|
| K-1 | İhtiyaç / ayırma ekranı (A2-E5) A2-E'de mi kurulsun, A3-E'de mi? Bugün ihtiyaç AÇAN kullanıcı işlevi yok (A3: "Üretime başlat", A5: satış) — A2-E5 canlıda boş liste gösterir. | (a) A2-E'de genel bileşen olarak kur, yerel sınamada iç işlevle açılan ihtiyaçla sına; menüde yalnız ihtiyaç varsa görünsün. (b) A3-E'ye bırak; A2-E = kabul + bekleyen + eşleme + depo durumu + tartım kartı + yetki. | **(b)**. Ekranın gerçek giriş noktası üretim akışı (223 §2.10). Boş bir listeyi şimdi kurmak, A3-E'de yerleşim değişince yeniden yazılır. S-A2-2'nin şartı (altyapı hammaddeye özel olmasın) sunucuda zaten sağlandı; A3-E ve A5-E aynı bileşeni yazar. YOL (alışa bağla) da ihtiyaç gerektirdiği için (b)'de A3-E'ye gider. A2-E'de kabulün yolda dağılımı yine görünür (salt okur). |
| K-2 | Tartım kartı değişiklik geçmişi (kim / ne zaman / eski-yeni değer) eklensin mi? (A2-RAPOR §4.5, T10d) | (a) Ekle: defter korumalı geçmiş tablosu, kimlik (`auth.uid`) + zaman + eski / yeni; ekranda kişi gösterilmez, yalnız "son N değişiklik: zaman, eski → yeni". (b) Ekleme; yalnız son zaman. | **(a)**, küçük sunucu eki olarak A2-E ile birlikte. Sapma sınırı onay kapısının girdisi; sınırın ne zaman gevşetildiği sonradan izlenebilmeli. Kabul satırları kopya taşıdığı için geçmiş kabul zaten korunuyor — eksik olan yalnız tanım değişikliğinin izi. Kişi kimliği saklanır, ekranda ad gösterilmez (A2 kişi kuralı). |
| K-3 | §3.A1 — mevcut Alış Siparişi kalem formuna kimlik seçimi | — | Karar gerektirmez (S-A2-1 metni). Yalnız A2-E'de mevcut bir ekrana dokunan tek değişiklik olduğu için ayrıca belirtildi. |

---

## 10. Kapsam dışı

- A3 (üretim akışı, ihtiyaç açma, UST), A5 (satış ayırma ekranı, satış ihtiyacı açma), A4 (fiyat, tutar, cari, mali yarı).
- K-1 (b) seçilirse AYR / ÇÖZ / DEV / ayrılmış TRF / YOL ekranları A3-E'de.
- Karışık koli (A5), SAY / açılış, geçiş (G-1 canlı sorgusu dahil).
- Zincirleme geri alma (bilerek yok).
- Eski Depo (rezervasyon) ekranının yeni modeli okuması.
- Canlı, deneme projesi, `main`, `surum.json`, yayın.
