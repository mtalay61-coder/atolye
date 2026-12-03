# 145 — Standart reçete + siparişe özel değişiklik + sabit üretim reçetesi: tasarım, 3. sürüm (1. aşama, analiz)

Tarih: 3 Aralık 2026. 3. sürüm: sipariş ekranı düzeni onaylandı (Y10, ikonlar); tek sonuç reçetesi (Y11); mevcut kayıtlara dokunulmaz, silme yok (Y9). Önceki sürümler `ab83132` (1.), `aa2b17e` (2.).

**Onayın kapsamı:** kullanıcı onayı **ekran düzeni** içindir. Canlı kurulum, `main`'e birleştirme, `surum.json` ve yayın onayı değildir.

**Ekran taslağı (onaylı düzen):** `145-ekran-taslak.html` →

- `145-ekran-1.png`: başlangıç, alanlar kapalı, ikon açıklamaları;
- `145-ekran-2.png`: ambalaj, sipariş geneli + kalemde farklılaştırma;
- `145-ekran-3.png`: kalemde malzeme değişikliği;
- `145-ekran-4.png`: planlamada sabitleme.

Yalnız görsel taslak; uygulama kodu değil.

**Durum:** analiz ve tasarım. Kod, SQL paketi, kurulum, reçete, canlı veri, `main`, `surum.json` ve yayın **değişmedi.** Bu aşamada bunların hiçbiri için onay yok.

**Yerine geçtiği belgeler:**

- 142 (ambalaj tercihi): içeriği bu tasarımın "ambalaj değiştirme" örneğine dönüşür (§4.4).
- 144 (AP1): yalnız ambalaj çözümü olarak **uygulanmayacak** (kullanıcı, 3 Aralık).

Bu iki belgedeki kurallar burada genelleşmiş hâliyle korunur:

- kart işaretleri;
- izinli renkler;
- yazma koruması;
- çelişkide mevcut davranışın korunması;
- kilit.

## 0. Kullanıcının belirlediği yön (3 Aralık)

| # | Kural |
|---|---|
| Y1 | Üç katman: **standart reçete** (ürün kartı) + **siparişe özel değişiklikler** + üretime bağlanınca **sabitlenen üretim reçetesi**. |
| Y2 | Siparişte malzeme **ekleme, kaldırma, değiştirme**. Değişiklik ilgili sipariş / model kalemlerine aittir. Standart reçeteyi ve başka siparişleri değiştirmez. |
| Y3 | Hammadde, varyant, renk, ölçü ve birim **kimlikle** bağlanır. Miktar ve proses açıkça tanımlanır. |
| Y4 | **MRP ve rezervasyon** siparişin uyarlanmış reçetesini kullanır. |
| Y5 | Üretime bağlanırken uyarlanmış reçetenin **onaylı sürümü sabitlenir.** İş verme, tüketim, maliyet ve geri alma bu sürüme bağlı çalışır. Başlamış üretim sonraki değişikliklerden etkilenmez. |
| Y6 | Önce dört örnek uçtan uca: aksesuar kaldırma, bağcık değiştirme, etiket ekleme, ambalaj değiştirme. Kısmi üretim, farklı reçeteli işleri birleştirme, eski kayıtlar ve eski istemci koruması da kapsanır. |
| Y7 | **Ambalaj ayrı ve her siparişte:** siparişin **tamamı** için geçerli ambalaj seçimi (sipariş geneli) + kalemde farklılaştırma. Diğer malzeme değişiklikleri isteğe bağlıdır ve kalemna aittir. |
| Y8 | **Başlamış üretime müdahale yok.** Şu an başlamış üretim yok (kullanıcı). Başlamış emir hiçbir değişiklikten etkilenmez. |
| Y9 | **Mevcut üretim / reçete / ambalaj kayıtlarına dokunulmaz:** onarılmaz, dönüştürülmez, **silinmez.** Geçiş sabitlemesi, eski emri yeni düzene taşıma aracı yapılmaz. |
| Y10 | **Ekran (onaylı):** sipariş üstünde ambalaj ikonu (Kutu, Pelur, Koli sipariş geneli); her kalemde ambalaj ikonu (yalnız o kalem; "Sipariş genelini kullan" ile dönüş); her kalemde malzeme değişikliği ikonu (ekle / kaldır / değiştir; sayı ikon üzerinde). Alanlar başlangıçta kapalı; ikonların açıklaması var. |
| Y11 | **Tek sonuç reçetesi:** MRP, rezervasyon ve tüketim aynı sonuç reçetesini kullanır (§3.8). |
| Y12 | **MRP beklemez (3 Aralık):** sipariş değişince MRP hemen güncel sonuç reçetesini kullanır; üretim emrini ya da yeniden sabitlemeyi beklemez. Yalnız **başlamış** emir kendi sabit reçetesiyle sayılır. |
| Y13 | **O12 kesin:** ambalaj değiştirilmezse standart reçetedeki renkler kullanılır ve kısa özette gösterilir; eksik veya geçersiz durumda sipariş onayı durur; panel başlangıçta kapalı, ikonla açılır. |
| Y14 | **O14 kesin (3 Aralık):** otomatik yeniden sabitleme yok. Başlamamış emirde fark gösterilir; kullanıcı onayıyla reçete ve rezervasyon tek işlemde güncellenir; güncellenene kadar o emirde iş verme durur. Başlamış emir değişmez (149 §2). |
| Y15 | **Açık bağ (3 Aralık):** üretim–sipariş kalemi bağı kimlik + beden + miktarla açık kayıt; sırayla dağıtım (K-9) yok. Değişikliğin sahibi kalem kimliği (O1 güncellendi). Aynı bedende farklı reçeteli kalemler aynı emre bağlanamaz (149 §3). |

## 1. Bugünkü durum (kod incelemesi)

### 1.1 Reçete nereden okunuyor

**İstemci:** emre bağlı okumaların neredeyse tamamı tek bir yardımcıdan geçiyor: `uretimUrunu(siparis, stok)` (`015-sabitler.jsx:2093`). Bu yardımcı:

- olağan emirde ürün kartını (ve güncel `recete`'yi) döndürür;
- **numune emrinde** emre kopyalanmış reçeteyle (`siparis.recete`) **sanal ürün** döndürür (`100-app.jsx:2299`, `numuneUretimiAc`).

Yani "emrin kendi reçetesi" deseni istemcide **zaten var ve çalışıyor.** Sabit üretim reçetesi bu deseni genelleştirir: `uretimUrunu` sabit reçeteli emirde o reçeteyi döndürür; emre bağlı okuyucuların çoğu değişmeden yeni kaynağa geçer.

**`uretimUrunu`'dan geçmeyen emre bağlı okuyucular** (ayrıca düzeltilmesi gerekenler):

| Yer | Ne | Not |
|---|---|---|
| `310-uretimkarti.jsx:1288` | Üretim kartı "hammadde" sekmesi | `stok.find` ile ürün kartı |
| `145-recete-grupla.jsx:118` | `hammaddeRezerveHesapla` (ürün kartında açık emirlerin rezerve gösterimi) | `stok.find` + ad eşleşmesi |
| `248-finans-rapor.jsx:631` | `finansMaliyetFarki` (emir başına planlanan ↔ gerçekleşen) | `stok.find`, ad eşleşmesi |

**Sunucu (Paket R 17):** reçeteye bağlı tüketim satırı `receteUrunId + receteSatirId` taşır. Sunucu satırı **ürün kartının güncel reçetesinde** arar:

- `rct_varyant_coz`: KR084 / KR085 bağ, KR083 renk, KR080–082 ölçü;
- `rct_teslim_fis_denetle`: beklenen tüketim, KR093 / 094 / 096 / 098 / 099 kapsam.

`055:329`'daki not açık: "Açık üretim emri reçeteyi dondurmaz." Sunucu da istemciyle **birlikte** değişmek zorunda.

### 1.2 Emre bağlı akışlar ve bugünkü kaynakları

| Akış | Yer | Bugünkü kaynak |
|---|---|---|
| MRP / ihtiyaç | `230:3` `mrpHesapla`; `055:22` `siparisHammaddeIhtiyaci` (`340:1114`) | Açık satış siparişi kalemleri × **ürünün güncel reçetesi** (kalem rengi / bedeni); emrin tamamlanmış adımları düşülür |
| Rezervasyon defteri | `078:148–200` (planlamada bir kez), tüketimde `079:750–790`, `080:422` | Planlamada `uretimUrunu(u).recete` × beden miktarları; anahtar `üretimNo + hammadde\|renk\|beden` |
| Emir açma kapıları / adımlar | `078:36`, `300:37`, `084:26`; `080:59` `uretimProsesAdimlari` | Ürün reçetesi (renk eksiği, adım listesi) |
| İş verme / verilen | `310:268` `atamaHammaddeleri` → `310:1108` → `080:292` | `uretimUrunu(o).recete`; anahtar `hammadde\|etkinRenk\|beden` |
| Ara proses tüketimi | `080:328–360` | `uretimUrunu` |
| Teslim / tüketim | `079:220, 261–420` | `uretimUrunu`; `receteTuketimBagi` damgası (`055:329`) |
| Teslim geri alma | `100-app:1863` → `079-fisgerial:112` | **Fişten** (reçete okunmaz) |
| İş verme geri alma | `100-app:1801` | Atamayı siler; reçete okunmaz. **Not:** iş vermede yazılan ara proses tüketimi burada geri alınmıyor (bugünkü açık, ayrı) |
| Hurda / telafi | `084`, `310:251` | `uretimUrunu` |
| Maliyet | `156:23` (ürün), `248:141` / `216` / `452`, `247:107` (birim değer, yarı mamul), `248:631` (emir farkı) | Ürün reçetesi (ad eşleşmeli yerler var) |
| Kart kutu seçimi, ambalaj | `055:241–282`, `310:869–888`, `325:266` | Emir / sipariş tek renk tercihi (142) |

## 2. Kavramlar

| Kavram | Tanım |
|---|---|
| **Standart reçete** | `urunler.recete` (bugünkü). Değişmez kalır; sipariş değişiklikleri buraya yazılmaz. |
| **Kalem** | Sipariş ekranındaki satır: aynı ürün + aynı mamul rengi (bedenler sütunda; veritabanında beden başına bir `siparis_kalemleri` satırı). Değişikliğin sahibi. Metinde "model kalemi" aynı anlamda. |
| **Değişiklik** | Model kalemine ait tek işlem: `kaldir` / `degistir` / `ekle`. Kapsamı tüm bedenler ya da kimliğiyle seçilmiş bedenler. |
| **Değişiklik seti sürümü** | Siparişin onaylı değişikliklerinin sürüm numarası. Her onay +1. |
| **Uyarlanmış reçete** | Standart reçete + onaylı değişiklikler, model kalemi ve beden için hesaplanır. Saklanmaz; aynı saf işlevle istemcide ve sunucuda hesaplanır. |
| **Üretim reçetesi (sabit)** | Emir açılırken o emrin kapsamı için uyarlanmış reçetenin **kopyası**. Emre yazılır; başladıktan sonra değişmez. |
| **Başlamış emir** | Emirde herhangi bir verilen kaydı, geçerli tüketim fişi ya da tamamlanmış adım var. |

## 3. Veri modeli (öneri; DDL değil)

### 3.1 `siparis_recete_degisiklik` (yeni tablo)

Ayrı tablo, çünkü:

- değişiklik sipariş kalemlerinden bağımsız bir kapsamı (model + bedenler) taşır;
- yalnız sunucu işlevleriyle yazılır;
- eski istemci tabloyu bilmez, yazamaz;
- satır satır denetlenir ve izlenir.

| Alan | Tip | Anlam |
|---|---|---|
| `id` | text | Değişiklik kimliği (üretim reçetesindeki eklenen satırın kimliğine kaynak) |
| `siparis_id` | text | Sahip sipariş |
| `kapsam` | text | `siparis` (sipariş geneli; yalnız ambalaj, §3.6) / `kalem` (ekrandaki kalem: ürün + renk grubu) |
| `urun_id` | text / null | Model (mamul ürün). `kapsam = siparis` iken boş. |
| `mamul_renk_id` | text / null | Model kaleminin rengi (kimlik). Bugünkü `rct_mamul_renk_uygun` ile aynı eşleşme. `kapsam = siparis` iken boş. |
| `hedef_hammadde_id` | text / null | Yalnız `kapsam = siparis`: hedef **hammadde kartı** (Kutu, Pelur, Koli). Modellerin reçeteleri farklı olduğu için satır kimliği değil kart kimliği hedeflenir. |
| `beden_olcu_idleri` | jsonb (dizi) / null | null = modelin bu siparişteki **tüm** bedenleri; dizi = yalnız bu bedenler (ölçü kimlikleri) |
| `islem` | text | `kaldir` / `degistir` / `ekle` |
| `hedef_satir_id` | text / null | Standart reçete satırı (`kaldir` / `degistir` için zorunlu; `ekle` için boş) |
| `hammadde_id` | text / null | `degistir` (gerekirse) ve `ekle` için |
| `varyant_id` | text / null | Etkin `stk_varyant` (hammadde + renk + ölçü); renk ve ölçü ondan doğrulanır |
| `renk_id`, `olcu_id` | text / null | Varyantla tutarlı olmalı (sunucu denetler) |
| `miktar` | numeric | Mamul birimi başına (bugünkü `r.miktar` anlamı); `degistir`de verilmezse standart satırınki |
| `birim_id` | text | `tanimlar.birimler` kimliği; hammadde kartının birimiyle aynı olmalı (çevrim yok, O7) |
| `proses` | text | Adım adı (bugünkü reçete gibi), emrin adım listesinde olmalı (O4) |
| `aciklama`, `ekleme_id` | text | Kart / grup (bugünkü KR096 / KR098 gruplaması `hammadde\|aciklama\|eklemeId`) |
| `durum` | text | `taslak` / `onayli` / `iptal` |
| `set_surumu` | int | Onaylandığı sürüm |
| `olusturan`, `onaylayan`, zamanlar | | İz |
| `gerekce` | text | Kullanıcı notu (müşteri isteği vb.) |

**Dizin:** `(siparis_id)`, `(urun_id, mamul_renk_id)`. Tekillik: `(siparis_id, hedef_hammadde_id)` sipariş geneli için; `(siparis_id, urun_id, mamul_renk_id, hedef_satir_id)` kalem için (aynı hedefe iki etkin değişiklik olamaz).

**Satır düzeyi güvenlik:** doğrudan ekleme / güncelleme / silme yok; yalnız `rct_siparis_degisiklik_yaz` ve `rct_siparis_degisiklik_onayla` işlevleri.

### 3.2 Uyarlanmış reçete hesabı (saf işlev, istemci + sunucu)

Girdi: standart reçete, model kalemi (ürün, renk kimliği), beden ölçü kimliği, onaylı değişiklikler.

1. **Standart satır seçimi:** standart satırlardan kalemin rengine ve bedenine uyanlar. Bugünkü `receteSatiriMamulRenginde` + `receteSatiriBedenAdi` (kimlikle), `kullanilmaz` hariç.
2. **Sıra:** önce sipariş geneli ambalaj kayıtları (§3.6), sonra kalem kayıtları uygulanır; aynı satırda kalem kaydı sipariş genelinin yerine geçer.
3. **`kaldir`:** hedef satır "kaldırıldı" olarak işaretlenir. Satır **silinmez**; kapsam denetimi (KR096 / KR098) için "bilinçli yok" kaydıdır.
4. **`degistir`:** hedef satırın yerine yeni satır.
   - Kimlik `std:<hedef>~d:<değişiklik>`.
   - Hammadde / varyant / renk / ölçü / miktar / birim / proses değişiklikten; verilmeyen alan standarttan.
   - Eski satır "değiştirildi" izi olarak kalır.
5. **`ekle`:** yeni satır, kimlik `d:<değişiklik>`.
   - **Kapsamı dışında kalan bedenler** için aynı grupta açık "bu bedende yok" satırı üretilir. Kapsam denetimi tahmin etmez; her (grup, beden) ya etkin satır ya açık "yok" taşır.
6. **Çakışma:** aynı hedef satıra iki onaylı değişiklik → onay reddedilir (sıra belirsiz olmasın).
7. **Çıktı:** bugünkü reçete satırıyla **aynı şekilde** satırlar (aynı alan adları + `kaynak`, `degisiklikId`, `durum: etkin | kaldirildi | yok`). Böylece `055` seçicileri ve sunucunun reçete gezintisi aynı kalıpla çalışır.

**Doğrulama** (kayıt ve onayda, sunucuda, satır başına ayrı ileti):

- hammadde kartı var, mamul değil, pasif değil;
- varyant etkin, renk / ölçü kimlikleri varyantla aynı;
- birim kart birimi;
- miktar > 0;
- proses tanımlı;
- hedef satır standart reçetede ve model kaleminin renginde var;
- renk değişikliği izinli renk listesi olan satırdaysa listede (142 kuralı R);
- kart "değişken" + satır açıkça "sabit" çelişkisinde satırın davranışı kendiliğinden değişmez (142 D8): değişiklik ancak açık işlemle yapılır.

### 3.3 Sabit üretim reçetesi: `uretim` tablosunda iki yeni sütun

| Sütun | İçerik |
|---|---|
| `recete_sabit` | jsonb dizi: emrin kapsamındaki (ürün, renk, **emrin bütün bedenleri**) uyarlanmış satırlar, §3.2 biçiminde, kaldırılan / "yok" satırlar dahil |
| `recete_sabit_bilgi` | jsonb: `{ surum, siparisId, setSurumu, standartOzet (standart reçete özeti), receteOzet (bu kopyanın özeti), sabitlenme, sabitleyen, gecisMi }` |

**Neden sütun:**

- Sunucu bugün reçeteyi jsonb dizi olarak geziyor (`jsonb_array_elements(urunler.recete)`); kaynak `uretim.recete_sabit` olunca denetim işlevlerinin yapısı aynı kalır.
- İstemci emri okurken reçetesi de gelir; numune deseniyle aynı.
- Eski istemci bu sütunu bilmez. Kısmi kayıtta göndermez, dolayısıyla silemez (bkz. §7).

**Yazma:**

- Yalnız `rct_uretim_recete_sabitle(uretim_id, beklenen_set_surumu)`. Sunucu uyarlanmış reçeteyi **kendisi hesaplar**; istemcinin gönderdiği reçeteye güvenilmez.
- Tetikleyici:
  - başlamış emirde sütun değişemez;
  - başlamamış emirde yalnız aynı işlevle yeniden sabitlenir (§5.2).

**Boyut:** emir başına (bir renk, emrin bedenleri) satır sayısı. Ölçek için 145 boyut sorgusu (§8).

### 3.4 Diğer kayıtlarda bağ

| Kayıt | Yeni / değişen |
|---|---|
| Tüketim satırı (`stk_hareket.ek`) | Sabit emirde `receteKaynak: "uretim"`, `receteSatirId` = sabit satır kimliği, `uretimId`. `receteUrunId` bilgi için kalır. Eski emirde bugünkü bağ. |
| Atama `verilenHammaddeler` | Anahtar biçimi aynı (`hammadde\|renk\|boy`); sabit reçeteden kurulur. Sunucu anahtarı sabit satırlarla doğrular. |
| Rezervasyon defteri | Planlamada sabit reçeteden. Biçim aynı. |
| Sipariş kalemi | Değişiklik `siparis_kalemleri` satırında **tutulmaz** (kalem = ürün + renk grubu, beden kapsamı değişiklikte). Satır yalnız kendi miktarı / bağı. Bugünkü kalem `ambalaj` alanı (`325:903` `grupDegistir`) yeni siparişte yazılmaz. |
| Eski ambalaj alanları (`siparisler.ambalaj`, `siparis_kalemleri.ambalaj`, `uretim.ambalaj`) | Yeni siparişte yazılmaz. Eski kayıtta salt okunur bilgi (§6). |

### 3.5 Kart işaretleri ve izinli renkler

Genel değişiklik yeteneği gelince kart işaretlerinin anlamı **ekrana kolaylık** olur; değişikliğin sınırı değildir:

- `siparisteDegisen` → kart sipariş ambalaj panelinde satır olarak çıkar (§3.6).
- `sipariseCikarilabilir` → panelde "kullanılmaz" kutusu (Kutusuz) → `kaldir`.
- Reçete satırının izinli renk listesi (R) renk değişikliğinin **sınırı** olarak korunur.

### 3.6 Ambalaj: sipariş geneli + kalem (Y7)

Ambalaj her siparişte seçilir; diğer değişiklikler nadirdir. Bu yüzden ambalajın kendi ekranı ve kendi önceliği var (ekran 1).

**Panel satırları:** siparişteki modellerin reçetelerinde geçen ve kartı `siparisteDegisen` olan hammaddeler (bugün Kutu, Pelur, Koli). Kart işareti panelde görünmeyi belirler; sınırı değil.

**Sipariş geneli seçim** (`kapsam = siparis`, `hedef_hammadde_id` = kart):

| Seçim | Anlamı |
|---|---|
| Renk | O kartı kullanan **her model, her beden** satırında varyant = (kart, seçilen renk, **satırın kendi ölçüsü**). Ölçü korunur (kutu bedene göre değişir); varyant kimlikle aranır, adla değil. |
| Kullanılmaz | Yalnız kart `sipariseCikarilabilir` ise: o kartın satırları `kaldir` |
| Boş | Standart reçetenin rengi geçerli |

**Ortak seçici:** birden çok karta (Kutu + Pelur) aynı rengi tek tıkla yazan **kısayol.** Sonuçta her kart ayrı kayıttır; sonradan tek tek değişir.

**Kalemde farklılaştırma** (`kapsam = kalem`, aynı kartın o modeldeki satırları hedef): satırdaki seçim, sipariş genelinin önüne geçer. "Sipariş genelini kullan" kalem kaydını iptal eder.

**Öncelik:** kalem > sipariş geneli > standart reçete. Ambalaj dışı değişiklikler (§4.1–4.3) yalnız model kapsamlıdır.

**Doğrulama (her model ayrı, kendi reçetesine göre):**

- Sipariş geneli renk, bir modelin izinli listesinde yoksa ya da (kart, renk, satırın ölçüsü) varyantı yoksa **o modele uygulanmaz**: panelde "1 model: renk izinli değil → satırda seç", kalemde "Kutu: seçim gerekli". O model satırda geçerli bir seçim yapılmadan sipariş onaylanmaz. Kendiliğinden başka renk seçilmez.
- Kart "değişken", satır açıkça "sabit" (142 D8): sipariş geneli seçim o satıra **uygulanmaz**, satır standart davranışını korur; panelde "1 model: sabit satır, değişmez" bilgisi.
- Kalem seçimi aynı kurallarla (izinli liste + varyant) doğrulanır.

**Her siparişte zorunlu mu (O12):** öneri: panel her siparişte açık gelir, varsayılan standart renktir; kullanıcı dokunmazsa standart geçerli. Onay yalnız geçersiz durum varsa durur.

**Sonradan değişen sipariş:** yeni kalem / model eklenince sipariş geneli seçim ona da uygulanır ve aynı doğrulamadan geçer. Sipariş geneli seçim değişince yeni set sürümü oluşur; açılmış emirler sabit kalır (§5).

### 3.7 Sipariş ekranı (Y10, onaylı düzen)

| Öğe | Yer | Davranış |
|---|---|---|
| Ambalaj ikonu (sipariş) | Sipariş başlığı, sağda; yanında kısa özet ("Kutu New Dıamond · Pelur … · Koli …") | Açınca sipariş geneli panel (§3.6): kart başına renk, Kutusuz, kalemlere göre durum, ortak seçici. Açıklama: "Sipariş geneli ambalaj (Kutu, Pelur, Koli)". |
| Ambalaj ikonu (kalem) | Kalem satırının sonunda | Açınca yalnız o kalemin ambalajı: kart başına "Sipariş genelini kullan" ya da kaleme özel seçim; "Tümünde sipariş genelini kullan". Durum: düz = sipariş geneli; mavi + sayı = kaç kartta farklı; kırmızı + ! = seçim gerekli (sipariş geneli bu kalemde izinli değil). |
| Malzeme değişikliği ikonu (kalem) | Ambalaj ikonunun yanında | Açınca ekle / kaldır / değiştir alanları (§3.1–3.2): proses, malzeme, varyant, miktar, birim (kart birimi, salt okunur), bedenler, durum, etki özeti, "Taslağı at", "Onayla → sürüm n". İkon üzerindeki sayı = kalemin etkin (onaylı + taslak) değişiklik sayısı; taslak varsa rozet turuncu. |
| Başlangıç | — | Bütün alanlar kapalı. Yalnız ikon, rozet ve özet. İkonların `title` / erişilebilir adı var. Bir alan açıkken diğer kalemler kapalı kalır. |
| Onay | Sipariş alt çubuğu | Kırmızı ikonlu kalem ya da taslak değişiklik varken sipariş onayı / planlama durur; ileti kalem ve kart adıyla. |

**Kodda yeri:** `325-siparis.jsx` kalem grupları (`1967–2006`, ürün + renk grubu) ve `grupDegistir` (`853`); sipariş kartı `340`; özet `330`; teklif `326` (teklif → sipariş dönüşümünde ambalaj bilgisi taşınmaz, siparişte seçilir; öneri). İkonlar uygulamada zaten kullanılan lucide kümesinden (`Package`, `ListPlus`).

### 3.8 Tek sonuç reçetesi (Y11)

Tek saf işlev: `sonucRecete(standart, siparisGeneli, kalemDegisiklikleri, kalem, beden)` → reçete satırları (§3.2 biçimi). İstemcide JS, sunucuda SQL; ikisi aynı girdide aynı çıktıyı verir (P7).

| Tüketici | Hangi sonuç reçetesi |
|---|---|
| MRP, **planlanmamış** miktar | Kalemin güncel **onaylı** sonuç reçetesi |
| MRP, **başlamamış** emre bağlı miktar | Kalemin güncel **onaylı** sonuç reçetesi (Y12). Emrin sabit reçetesi farklıysa emir "yeniden sabitleme bekliyor" listesine girer; sabit reçete kendiliğinden değişmez. |
| MRP, **başlamış** emre bağlı miktar | Emrin sabit reçetesi (`recete_sabit`) |
| Rezervasyon | Emrin sabit reçetesi (planlamada sabitleme ile aynı anda yazılır) |
| İş verme, ara proses tüketimi, teslim tüketimi | Emrin sabit reçetesi |
| Maliyet (emir) | Emrin sabit reçetesi; (sipariş önizleme) güncel onaylı sonuç |
| Geri alma | Fişten (reçete okunmaz); fiş satırı sabit satır kimliğini taşır |

Sabitleme anında sabit reçete = o anki onaylı sonuç reçetesi (aynı işlevin çıktısı). Böylece MRP'nin gördüğü, rezerve edilen ve tüketilen **aynı satırlar** olur. Sonradan yeni sürüm onaylanırsa MRP hemen yeni sonucu kullanır (planlanmamış miktar + başlamamış emirler); başlamış emrin MRP'si, rezervasyonu ve tüketimi değişmez. Başlamamış emrin rezervasyon / tüketimi, açık "yeniden sabitle" işlemine kadar sabit reçetede kalır; bu ara durum ekranda "yeniden sabitleme bekliyor" olarak görünür (Aşama 5). Uygulama: `srecSiparisIhtiyaci` (147).

## 4. Dört örnek, uçtan uca

**Ortak kurgu:**

- Model 26160 D, renk "1053 Bej" (kimlik `r-bej`), bedenler 36–40.
- SAT-X'te 5 kalem, toplam 100 çift (36:10, 37:20, 38:30, 39:25, 40:15).
- Adımlar: Kesim → Saya → Montaj → Temizleme.

### 4.1 Aksesuar kaldırma ("Toka")

| Aşama | Ne olur |
|---|---|
| Standart | `toka` satırı: Montaj, Toka / Altın / Standart, 2 adet, Tüm Bedenler |
| Sipariş | `kaldir`, hedef `toka`, kapsam tüm bedenler, gerekçe "müşteri tokasız istedi". Taslak → onay (set sürümü 1). |
| Uyarlanmış | `toka` → `durum: kaldirildi` |
| MRP | SAT-X için Toka ihtiyacı 0 (başka siparişler değişmez) |
| Rezervasyon | Planlamada Toka rezerve edilmez |
| Sabitleme | Emir `recete_sabit`: toka satırı `kaldirildi` |
| İş verme | Montaj işinde Toka satırı listelenmez, verilen yazılmaz |
| Teslim | Toka tüketimi beklenmez. Gelirse ret (KR093 kalıbı: "bu emirde kaldırılmış satır"). Kapsam denetimi (KR096 / KR098) Toka grubunu "bilinçli yok" görür, durmaz. |
| Maliyet | Emrin planlanan maliyeti Toka'sız. `finansMaliyetFarki` sabit reçeteyle karşılaştırır. |
| Geri alma | Fişten; reçete okunmaz. Değişmez. |

### 4.2 Bağcık değiştirme (Siyah → Kahve; ya da başka bağcık kartı)

| Aşama | Ne olur |
|---|---|
| Standart | Saya adımında Bağcık / Siyah. Ölçü bedene göre: 36–37 → 100 cm, 38–40 → 120 cm (iki satır, ölçü kimlikli). |
| Sipariş (a) aynı kart, renk | Her hedef satır için `degistir`: varyant (Bağcık, Kahve, satırın kendi ölçüsü). Ölçü değişmediği için ekranda "iki satıra uygula" kısayolu. Kahve 100 / 120 varyantı yoksa → satır adıyla ret. |
| Sipariş (b) başka kart (Yassı Bağcık) | Her satır için `degistir`: yeni hammadde + varyant + ölçü **açıkça seçilir**. 100 / 120 ölçüsü yoksa kullanıcı her satırın ölçüsünü seçer; ad benzerliğiyle eşleme yok. Birim yeni kartın birimi; miktar standarttan, istenirse değiştirilir. |
| MRP / rezervasyon | Siyah değil Kahve (ya da Yassı) bağcık, beden bazında doğru ölçüyle |
| Sabitleme | `std:bagcik36~d:…` satırları; eski satırlar iz olarak `degistirildi` |
| İş verme / teslim | Verilen anahtarı `Yassı\|Kahve\|120cm`. Sunucu sabit satırla doğrular: hammadde, varyant, miktar × adet. |
| Maliyet | Yeni bağcığın birim fiyatıyla |

### 4.3 Etiket ekleme ("Müşteri etiketi", yalnız 38–40)

| Aşama | Ne olur |
|---|---|
| Sipariş | `ekle`: hammadde "Müşteri Etiketi X", varyant Renksiz / Standart, 1 adet, birim adet, proses Montaj, kapsam bedenler {38, 39, 40} (ölçü kimlikleri) |
| Uyarlanmış | 38–40 için etkin satır; 36–37 için aynı grupta açık "yok" satırı (§3.2.4) |
| MRP | 30 + 25 + 15 = 70 etiket |
| Sabitleme / teslim | 36 teslimi etiket beklemez, kapsam denetimi "yok" satırını görür. 39 teslimi 1 × adet tüketir. |
| Yeni adım gerekirse | Proses "Etiketleme" ürünün adımlarında yoksa: ya mevcut adım seçilir (öneri), ya da tanımlı bir proses eklenir. O zaman emrin adım listesi sabit reçeteden türer (`uretimProsesAdimlari`) ve işçilik ücreti tanımı gerekir (O4). |

### 4.4 Ambalaj değiştirme (sipariş geneli + kalem)

| Aşama | Ne olur |
|---|---|
| Sipariş geneli | Ambalaj paneli (§3.6, ekran 1): ortak seçici Kutu + Pelur [New Dıamond], Koli [Tanca]. Her kart ayrı sipariş geneli kayıt. Kutu / Pelur izinli listesi [New Dıamond] → Tanca seçilemez (bugünkü KR083 (4)'ün kayıtta erken karşılığı). |
| Kalem | 26160 D Siyah'ın Kutu izinli listesi [Siyah Kutu] → sipariş geneli uygulanamaz; satırda "Siyah Kutu" seçilir. 25140 Kahve'de Koli "Kraft" satırda farklılaştırılır. |
| Kutusuz | Kutu kartı `sipariseCikarilabilir` → `kaldir` (yalnız Kutu satırları; Pelur / Koli kalır) |
| Sabitleme / teslim | Her ambalaj satırı kendi rengiyle; tek renk tercihi ve `ambalajRengiUygula` sabit reçeteli emirde kullanılmaz |
| 142 / 144 | Kart işaretleri, izinli renkler, çelişki kuralı, yazma koruması buraya taşındı; ayrı ambalaj veri modeli (`ek.ambalajSecim`) **gerekmez** |

## 5. Kısmi üretim, sürümler, birleştirme

### 5.1 Kısmi üretim

| Durum | Davranış |
|---|---|
| Sipariş 100; emir A 60 çift, set sürümü 1 ile sabit | A, sürüm 1 reçetesiyle çalışır |
| Sonra sürüm 2 onaylandı (etiket eklendi), A **başlamış** | A etkilenmez. Kalan 40 çift planlanınca emir B sürüm 2 ile sabitlenir. Sipariş ekranı: "60 çift sürüm 1 ile üretimde · 40 çift sürüm 2". |
| A **başlamamış** | Sipariş ve emirde "yeni sürüm var" uyarısı. Kullanıcı isterse açıkça "yeniden sabitle" (fark gösterilir, onay). **Kendiliğinden değişmez.** |
| Emir içinde kısmi teslim / kalan iş | Aynı sabit reçete. Kalan iş bugünkü kurallarla (`dusulenHammaddeler`). |
| Kalem miktarı artarsa | Ek miktar yeni emirde güncel sürümle |
| Hurda / telafi emri | Kaynak emrin sabit reçetesi kopyalanır (aynı ürün aynı malzemeyle yeniden üretilir). Güncel sürüm istenirse açık seçim (O8). |

### 5.2 Başlama ve yeniden sabitleme

- **Başlamış:** emirde verilen kaydı, geçerli tüketim fişi ya da tamamlanmış adım var.
- **Yeniden sabitleme** yalnız başlamamış emirde, açık işlemle.
- Başlamış emirde reçete değişikliği yok, uyarı dışında hiçbir müdahale yok (Y8). Sistem geri alma ya da silme önermez, kendiliğinden yapmaz. Ne yapılacağı kullanıcının kararıdır.

### 5.3 Farklı reçeteli işleri birleştirme

| Yer | Bugün | Yeni kural |
|---|---|---|
| Planlama gruplaması (`078:63`) | `ürün\|renk\|kutu rengi` ile tek emir | `ürün\|renk\|reçete imzası`. İmza: emre girecek her beden için uyarlanmış satırların özeti. Bedene özel değişiklikler (etiket 38–40) **aynı emirde** kalır, çünkü satırlar beden kapsamlı. Aynı bedende farklı reçete ancak farklı sürüm / farklı kalem kapsamından doğabilir; o durumda **ayrı emir**, ileti malzeme adıyla. |
| Siparişler arası emir | Yok (planlama tek siparişten) | Yok. Bir emir tek sipariş + tek set sürümü. |
| Kalem "Tekrarları Birleştir" (`325:979`) | Aynı ürün / renk / beden kalemleri birleşir | Değişiklik kalemde değil model + beden kapsamında olduğu için tekrarlar aynı reçeteyi paylaşır; birleştirme serbest |
| İş verme / atama | Tek emir içinde | Tek sabit reçete; farklı emirler bir atamada birleşmez (bugün de) |
| Toplu planlama | Her grup bir emir | Aynı kural (imza anahtarda) |

## 6. Mevcut kayıtlar (Y9: dokunulmaz)

Bu iş hiçbir mevcut kaydı değiştirmez, dönüştürmez, onarmaz ya da silmez. Kurulum da veri dönüşümü içermez (yalnız yeni tablo ve iki boş sütun).

| Kayıt | Davranış |
|---|---|
| Değişikliksiz yeni sipariş | Sonuç reçetesi = standart; sabitleme yine yapılır (emir standart reçetenin o anki kopyasıyla çalışır) |
| Yeni düzenden önce açılmış emir (sabit reçetesiz) | Olduğu gibi kalır; bugünkü yolda (güncel ürün reçetesi + R17) çalışır. |
| Mevcut ambalaj tercihleri (10001 + SAT-1010 "Tanca" dahil) | Olduğu gibi kalır; yeni kod sabit reçetesiz emirde bugünkü davranışı değiştirmez. |
| Mevcut tüketim fişleri / geri alma | Bağları (`receteUrunId + receteSatirId`) geçerli; geri alma fişten, etkilenmez |
| Mevcut ambalaj alanları (`ambalaj`, kutusuz) | Yeni siparişte yazılmaz; mevcutlarda salt okunur. Sabit reçeteli emir bu alanları okumaz. |
| Standart reçeteler | Değişmez; sipariş değişiklikleri buraya yazılmaz |

**Sonuç:** sunucu iki yol taşır: sabit reçeteli emir (yeni) ve sabitsiz emir (R17, bugünkü). İkinci yol yeni emir için kapanır (§7, emir ekleme tetikleyicisi); mevcut emirler için değişmeden çalışır.

## 7. Eski istemci koruması (sunucuda)

Kural her yazana aynıdır; istemci sürümüne güvenilmez.

| Risk | Koruma |
|---|---|
| Eski istemci değişiklik tablosuna yazar | Tabloyu bilmez. Satır düzeyi güvenlik doğrudan yazmayı reddeder. |
| Eski istemci `recete_sabit`'i siler / değiştirir | Sütunu göndermez. Gönderirse tetikleyici reddeder (yalnız sabitleme işlevi). |
| Eski istemci sabit reçeteli emirde **ürün reçetesine bağlı tüketim** gönderir | Sunucu: emirde `recete_sabit` varsa ürün bağlı satır **reddedilir** ("bu emir sabit reçeteyle çalışır — uygulamayı güncelleyin"). Tahminle eşleme yok. |
| Eski "İşi Ver" ürün reçetesinden verilen yazar | Atama tetikleyicisi: anahtarın hammadde / renk / boyu sabit reçetede etkin satırla eşleşmeli; kaldırılmış satır anahtarı ret |
| Eski planlama, değişiklikli siparişten sabitsiz emir açar | `uretim` ekleme tetikleyicisi: bağlı siparişte onaylı değişiklik varsa (ya da yeni düzen açıksa her yeni emirde) `recete_sabit` zorunlu → ret |
| Eski istemci kalemin ürün / renk / bedenini ya da sipariş bağını değiştirir | Kalem tetikleyicisi: o model + bedene ait değişiklik varsa ya da kalemden emir açılmışsa değişikliğin kapsamı yeniden doğrulanır; bozuluyorsa ret. Tercihle ilgisiz alanlar geçer (144 P3). |
| Eski istemci rezervasyon defterini ürün reçetesiyle yazar | **Açık nokta.** Defter "bütün liste" yazılan bir kayıt (`020`, v1.713 notu). Sabit emirli satırların hammadde anahtarı sabit reçeteyle doğrulanmalı. Tasarımda zorunlu sınama (T-YK-R); çözüm Aşama 2'de kesinleşir. |
| Eski istemcinin MRP / maliyet ekranları | Yazma değil, gösterim: standart reçeteyle yanlış (eksik değişiklikli) gösterir. Geçiş penceresi kısa tutulur; geri dönüş istemcisi okuyucu içerir (§9). |
| Bekleyen kayıt defterinden geç gelen yazma (v1.556) | Aynı tetikleyiciler; ret defterde açık iletiyle kalır, fark belleği geri alınır. Koruma gevşetilmez. |

## 8. Yerel performans ölçüm planı

**Ölçek:** önce canlı boyutlar. `145-recete-boyut-salt-okur.sql` salt okur; yalnız sayı döner, ad dönmez:

- ürün başına reçete satırı (en çok / ortalama / p95);
- açık sipariş ve kalem sayıları;
- kalem başına uygulanan satır;
- açık emir;
- fiş satırı.

Yerelde sınandı (b12 kopyası); veri önce / sonra aynı, LF = CRLF.

**Sentetik veri:** canlı ölçeklerin 1×, 5× ve 20× katı.

- Reçete 50 / 200 / 600 satır.
- Değişiklik 0 / 10 / 50.
- Açık sipariş 50 × 30 kalem.
- 5 bedenli emirler.

| # | Ölçüm | Yöntem | Kabul (öneri) |
|---|---|---|---|
| P1 | Sabitleme işlevi (sunucu hesabı + yazma) | `EXPLAIN ANALYZE`, 5 koşu medyanı | 200 satır / 10 değişiklikte < 150 ms; 600 / 50'de < 500 ms |
| P2 | Teslim denetimi (`rct_teslim_fis_denetle` + `rct_varyant_coz`): ürün reçetesi ↔ sabit reçete | Aynı teslim kurgusu önce / sonra | Fark ≤ %20 |
| P3 | Tetikleyiciler | 155 kalemli sipariş toplu kaydı; atama yazımı; emir güncellemesi | Kalem kaydı < 300 ms; atama < 50 ms |
| P4 | Uyarlanmış reçete hesabı (JS) | MRP tüm açık siparişler; Chromium `performance.now` | 50 × 30 × 200'de < 300 ms |
| P5 | İlk yükleme | `uretim` satırı büyüdü (`recete_sabit`); 045 okuma süresi ve aktarılan bayt | Artış ≤ %15; gerekirse sabit reçete ayrı istekle |
| P6 | Depolama | Emir başına `recete_sabit` bayt × yıllık emir | Rapor; sınır yok |
| P7 | Sunucu–istemci hesap eşliği | Aynı girdilerle JS ve SQL uyarlanmış reçete çıktısı birebir aynı | 1000 rastgele kurguda %100 eşit |

**Sonuçlar:** `test/inceleme/sonuc-perf-*`. Kabul sınırını aşan her ölçüm aşamayı durdurur.

> **Aşama 2 ölçümü (3 Aralık, 151 §7):** P2 ve P3 iş verme sınır içinde. P1 200/10 (171–186 ms > 150) ve 155 satırlık sipariş güncellemesi (358 ms > 300; 150'siz de 365 ms) sınırı aşıyor. Karar kullanıcıda (151 §8).

## 9. Aşamalı uygulama planı (her aşama ayrı onay)

| Aşama | İçerik | Çıktı | Canlıya etkisi |
|---|---|---|---|
| **0** | Analiz + tasarım (bu belge), boyut sorgusu, etki haritası | 145 belgesi, 145 SQL | Yok |
| 1 | Saf çekirdek: uyarlanmış reçete hesabı JS + SQL, doğrulama kuralları, eşlik sınaması (P7) | Birim testleri, SQL işlev taslağı (kurulmaz) | Yok |
| 2 | **Yapıldı, yalnız yerel (151).** Sunucu taslağı (yerel): değişiklik tablosu, sabitleme işlevi, sabit reçeteden teslim denetimi, tetikleyiciler (§7), yeni KR kodları; geçiş anahtarı kapalıyken R17 sonuçları aynı | Yerel paket + takım; P1–P3 | Yok (kurulum ayrı onay) |
| 3 | İstemci okuma yolu: `uretimUrunu` → sabit reçete; `310:1288`, `145:118`, `248:631`; ambalaj tek renk yolu sabit emirde devre dışı | Ekran senaryoları (fikstürle kurulmuş değişikliklerle) | Yok |
| 4 | Sipariş ekranı (§3.7, ekran 1–3): sipariş ambalaj ikonu + panel, kalem ambalaj ikonu, kalem malzeme değişikliği ikonu (sayılı), onay kapısı; MRP'nin tek sonuç reçetesine geçmesi (§3.8) | Ekran senaryoları (§4 örnekleri) | Yok |
| 5 | Planlamada sabitleme (ekran 4) + rezervasyonun sabit reçeteden yazılması, yeniden sabitleme, imza ile gruplama, kısmi üretim, hurda / telafi | Senaryolar (§5) | Yok |
| 6 | Eski istemci koruması sınamaları (1.744.114 + REST + defter), geri dönüş istemcisi, P4–P6; eski emrin R17 yolunda değişmeden çalıştığının sınaması | Takım + rapor | Yok |
| 7 | Yayın paketi: sunucu kurulumu, istemci, `surum.json`; her biri ayrı onay | Paket belgesi | Onayla |

**R18 ile ilişki:** iki iş aynı teslim denetim işlevini değiştirir (R18 verilen dağıtımı, bu iş reçete kaynağı). Bu iş büyük ve uzun; R18 küçük ve bekliyor. **Öneri:** R18 önce (ayrı paket), bu iş Aşama 2'de onun üzerine. Ya da R18 açıkça bu işin Aşama 2'sine katılır. Karar O9.

**AÇIK-9 (numune) yan kazanç:** numune emri modelin reçetesiyle sabitlenirse sunucu bağı (KR084) çözülür. Kapsam dışı; Aşama 5 sonrası değerlendirilir.

## 10. Testler (özet; aşama belgelerinde ayrıntılanır)

| Grup | Örnek |
|---|---|
| Hesap | Dört örnek × (tek / çok beden); çakışan değişiklik; geçersiz varyant / birim / proses; izinli renk; çelişki satırı (D8) |
| Akış | Her örnek için sipariş → onay → MRP → planlama → sabitleme → iş verme → kısmi teslim → kalan iş → geri alma (fişten) → yeniden teslim. Fiş, stok, rezervasyon, cari, tahakkuk önce / sonra. |
| Değişmezlik | Standart reçete değişince sabit emir aynı tüketir; başka sipariş etkilenmez |
| Sürüm | Başlamış emir sürüm 2'den etkilenmez; başlamamışta açık yeniden sabitleme |
| Birleştirme | Bedene özel değişiklik tek emirde; aynı bedende farklı imza → ayrı emir |
| Eski | Eski emir R17 yolunda aynı sonuç (141 / 137 / 135 takımları); eski kayıt hiçbir adımda değişmez |
| Ambalaj | Sipariş geneli tüm modellere; kalem önce gelir; izinli olmayan model onayı durdurur; sabit satır (D8) değişmez; ölçü bedene göre korunur; yeni kalem sipariş genelini alır |
| Eski istemci | §7'nin her satırı: 1.744.114, doğrudan REST, geç gelen defter yazması; anahtar kapalı / açık |
| Performans | §8 P1–P7 |
| Regresyon | `yap.sh`, `kosu.sh` (altınlar AYNI ya da gerekçeli), Paket R güvenlik takımları |

## 11. Açık kararlar

| # | Soru | Öneri |
|---|---|---|
| O1 | Değişikliğin kapsamı | **Güncellendi (Y15):** değişikliğin sahibi KALEM kimliği + isteğe bağlı beden listesi. Kalem yeni yapıda bölünmez (kısmi planlama bağ kaydıdır); farklı değişiklikli kalemler birleşmez (149 O19). |
| O2 | Sabitleme anı | Planlamada (emir açılışı). Başlama ilk verilen / tüketim / tamamlanan adım. |
| O3 | Taslak değişiklikler MRP'de | Yalnız onaylılar; taslak "onay bekleyen değişiklik" olarak uyarılır. Planlama taslak varken o modeli açmaz. |
| O4 | Eklenen malzeme yeni bir proses isterse | İlk sürümde yalnız ürünün mevcut adımları; yeni adım ayrı karar (işçilik ücreti, adım sırası). |
| O5 | Değişiklik ve onay yetkisi | Yeni yetki: "siparişte reçete değişikliği" + "onay". Hangi rollerde, kullanıcı kararı. |
| O6 | Eski açık emirler | **Karar (Y9):** dokunulmaz, eski yolda kalır; onarılmaz, dönüştürülmez, silinmez. Geçiş sabitlemesi yok. |
| O7 | Birim | Kart birimi zorunlu, çevrim yok (ilk sürüm). |
| O8 | Hurda / telafi | Kaynak emrin sabit reçetesi. |
| O9 | R18 sırası | R18 önce, ayrı paket. |
| O10 | Fiyat / teklif | Değişikliğin satış fiyatına etkisi kapsam dışı. Maliyet farkı sipariş ekranında bilgi olarak gösterilir (öneri). |
| O11 | Rezervasyon defterinin eski istemciye karşı korunması | Aşama 2'de çözüm seçilecek (satır doğrulaması ya da sabit emirli satırların ayrı yazım yolu). |
| O12 | Ambalaj seçimi her siparişte zorunlu mu | **Karar (Y13):** hayır; dokunulmazsa standart renk, kısa özette görünür. Eksik / geçersiz durumda onay durur. |
| O13 | Sipariş geneli kapsam yalnız ambalaj mı | **Ekranla onaylandı:** evet. Diğer malzemeler kalemde; ileride "tüm modellere uygula" kısayolu kalem kayıtları üretir. |
| O14–O20 | Aşama 1 eki | 149 §7. |
