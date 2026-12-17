# 238 — A4 dilim 6 + 7a–7c: birleşik mali gizlilik uygulama PLANI (3. sürüm, 15 Aralık 2026)

**Belge — kod yok.** Kullanıcı (15 Aralık): "Ardından yalnız 6 ve 7a–7c için birleşik mali gizlilik uygulama planını hazırla: hangi alan
nereden okunuyor, hangi yetkiyle açılacak, eski ekranlar ve yerel yedek nasıl etkilenecek. Henüz bu dilimlerin koduna başlama. Canlı,
main, yayın ve ücret taşıma kapsam dışında. … şu an en önemli kalan işe — mali bilgilerin eski okuma yollarından açığa çıkmasını önlemeye — geçeriz."

Dayanak: 229 §3 A4-8 ve §8–9 (dilim tanımları, kapı U), 237 §6 (7b okuma yolları), A4-0-RAPOR §4 (kopya envanteri). Bu belgedeki
okuma yolları `claude/model2-yerel` `64bf4379` kaynaklarından **okunarak** çıkarıldı (dosya:satır verildi); hiçbiri canlıda ölçülmedi,
canlıya bağlanılmadı. "Seçim" diye işaretlenenler Claude'un önerisidir, karar kullanıcınındır.

**2. sürüm (15 Aralık, kullanıcı yönü):** "Mali gizlilikte doğru öncelik veri kaybını önlemek. Eksik alanla gelen tam satır yazımı
gerçek fiyatı silebiliyorsa, okumayı kapatmadan önce yazma yolu güvenceye alınmalı. … Arşiv, yerel kopya, Excel ve gün sonu yolları da
aynı gizlilik kapsamına dahil kalmalı; yalnız ana tabloları kapatmak yeterli olmayacak." K-6/7-1 ve K-6/7-2 için yön verildi (§9).
Bu sürümde değişenler: §0 madde 4–5, §1 K-6/7-1, §2.2, §5 başlığı, §7, §8 (7-0 ikiye bölündü: **7-0a yazma koruması önce**, 7-0b okuma
çerçevesi sonra), §9 (sekiz sorunun tamamı öneriyle). **Gizlilik koduna başlanmadı.**

**3. sürüm (15 Aralık, kullanıcı kararları):** sekiz konunun sekizine yön verildi (§9). "Önce veriyi koruyacağız, sonra görünürlüğü
daraltacağız." Bu sürümde değişenler: §0 madde 4 (ölçüm sonucu), §2.2 (null ≠ gizli; açık işaret), §8 satır 1a, §9 (kararlar), §10.
7-0a'nın ilk adımı olan **veri kaybı ölçümü yapıldı** (yerel, `den210`, gerçek istemci kodu; 54 senaryo, 7'sinde mali değer kaybı) ve
ortak yazma koruması + kabul ölçütleri **ayrı belgede önerildi: 239**. Okuma hakları kapatılmadı, gizlilik kodu uygulanmadı.

---

## 0. Kısa sonuç

1. **Bugün sunucuda okuma gizliliği yok denecek kadar az.** Eski (model 1) tabloların hepsi tek ilkeyle açık:
   `giris_yapmis_hersey … for all to authenticated using (true) with check (true)` (`rls-kimlik.sql:66-70`). Cari / kasa / stok v2
   tabloları da okumada `using (true)` (`stok-v2/cari-v2.sql:145-147`, `stok-v2/kasa-v2.sql:316-320`, `stok-v2.sql:775`). İstemcideki
   yetkiler yalnız ekranı / düzenlemeyi kapatır; aynı oturum REST ile her şeyi okuyabilir. Tek istisna model 2'nin yeni mali
   tabloları (ücret tanımı, işçilik kaydı, hakediş, mali fiş, S-3 bağları): RLS açık, ilke yok, yalnız yetkili uç işlevler okur.
2. **İstemci her şeyi açılışta toplu okur ve yerelde saklar.** `supabaseTumSatirlar(tablo, "select=*")` (`src/045-oku.jsx:15`,
   kullanımları `:557-572`); IndexedDB adı **firmaya** bağlı, kullanıcıya değil (`depo-koprusu.js:41-42`: `atolye-depo@<firma>`);
   çıkışta oturum silinir, yerel veri silinmez (`src/100-app.jsx:4857-4869`). Günlük yedek `yedek:<gün>` mali alanları da içerir
   (`src/093-yedekleme.jsx:54,86-107`).
3. **Model 1 istemcisi bazı mali değerleri kendisi HESAPLAYIP yazar.** Teslimde işçilik tutarı `urun.prosesUcretleri[proses]` ya da
   `tamirUcret`'ten istemcide hesaplanır ve cariye / bölüm tahakkukuna yazılır (`src/079-uretim-teslim.jsx:906-926`); ara proses
   (`src/080-proses-ver.jsx:41-45,439-442`); aylık maaş tahakkuku istemcide, herhangi bir oturumda (`src/100-app.jsx:3579-3612`);
   fiş / sipariş fiyat önerisi `fiyatBul` (`src/075-fis-ortak.jsx:1083-1090`). **Bir alanı okuyamayan kullanıcı, o alana dayanan
   yazmayı da doğru yapamaz** — gizlilik, bu hesaplar sunucuya taşınmadan (ya da model 2 yoluna geçilmeden) o kullanıcılar için açılamaz.
4. **En büyük teknik tehlike gizlilik değil, VERİ KAYBI.** İstemci tabloları tam satır olarak geri yazar (`src/040-esitle.jsx:924`,
   `src/030-supabase.jsx:923`); `tanimlar` tek satırlık jsonb'dir (kullanıcılar + yetkiler + maaş + fiyat grupları + ara proses ücreti
   birlikte). Okumada maskelenen bir alan, yazmada boş / eski değerle geri gönderilirse gerçek değer silinir. **Her maskelemeden ÖNCE
   o alanın yazma koruması** (yetkisiz yazar maskeli alanı değiştiremez, boşla ezemez; sunucu eski değeri korur) kurulmalı ve sınanmalı.
   **Kullanıcı kararı (2. sürüm): öncelik veri kaybını önlemek.** Okuma hiçbir tabloda, yazma yolu (§2.2) o tablo için kurulup
   "okuyup aynen / eksik alanla geri yazınca gizli değer değişmez" ölçüsüyle sınanmadan kapatılmaz. **Ölçüldü (3. sürüm, 239 §1):** eksik / null
   alanla gelen tam satır yazımı `urunler` (alış, satış, `proses_ucretleri`, `ek.araProsesUcretleri`) ve `cariler` (`fiyat_grubu`,
   `ek.fiyatGrubuId`) değerlerini normal kayıtta, sürümsüz POST'ta ve bekleyen yazmanın tekrarında **sıfırlıyor / siliyor** — düzenleme
   yetkili kullanıcıda (b3a2 null ≡ 0 sayıp geçiriyor); yetkisizde b3a2 KR040 ile reddediyor (kayıp yok ama meşru ad değişikliği de
   yazılamıyor). Tanımlar üç yönlü birleştirmesi ölçülen biçimlerde maaş / ücreti korudu.
5. Önerilen sıra (seçim; 2. sürümde 7-0 ikiye bölündü): **7-0a yazma koruması** (eksik / boş alanla gelen tam satır yazımında gizli
   değerin korunması + gizli alanı değiştirme girişiminde açık ret; okuma DEĞİŞMEZ) → **7-0b ortak okuma çerçevesi** (görme yetkileri +
   sunucu "görebilir mi" işlevi + maskeli okuma deseni + yan kanallar: arşiv, yerel kopya, Excel, gün sonu) → **7c** (fiyatlar; hesap bağımlılığı en az) → **6** (iz) → **7a** (ücret / maaş; teslim ve maaş
   hesabı sunucuya bağlı) → **7b** (cari / fiş tutarı; en geniş etki, bakiye bir kez kuralı). Her biri ayrı yerel kabul.

---

## 1. Görme yetkileri (hangi yetkiyle açılacak)

Bugün istemcide tek görünürlük anahtarı var: `gorunurluk.finansRaporlari` (`src/094-yetki.jsx:30-44`, `gorebilirMi`); sunucuda
karşılığı yok. Fiyat yetkisi (`fiyatAlanYetkileri`, `094-yetki.jsx:91-95`) yalnız **düzenlemeyi** kapatır. Model 2'de sunucuda gerçek
görme denetimi yalnız `stk2_yetki(array['ucret'],'gor')` (`stok-v2/model2/M4-mali.sql:693,1075,1097` vb.).

229 A4-8 dört görme izni ister: alış fiyatı / maliyet · satış fiyatı · personel ücreti / işçilik tutarı · cari / kasa. Öneri (seçim —
anahtar adları kullanıcı onayına açık):

| Görme izni | Yetki anahtarı (öneri) | Açtığı alanlar (bu belgede) | Not |
|---|---|---|---|
| Alış fiyatı / maliyet | `gor.alis` | `urunler.alis_fiyati`, maliyet hesapları, alış fişi kalem fiyatı | |
| Satış fiyatı | `gor.satis` | `urunler.satis_fiyati`, `fiyat_kurallari`, `tanimlar.fiyatGruplari`, `cariler.fiyat_grubu`, sipariş / teklif kalem fiyatı, satış fişi kalem fiyatı | |
| Personel ücreti / işçilik | `ucret.gor` (VAR, dilim 1) | 7a alanlarının hepsi, maaş | Yeni anahtar açılmaz; eski alanlar mevcut izne bağlanır |
| Cari / kasa tutarı | `gor.cari` | `car_hareket` tutar / `ek` tutar alanları / `aciklama`, `stk_fis` tutar / kdv / kur, kasa | Cari modülünü "görüntüleme" yetkisinden AYRI (ad / iletişim görmek tutar görmek değildir) |
| İşlem geçmişi (iz) | `gecmis.gor` | dilim 6: hazırlayan / onaylayan / iptal eden kişi | 229 A4-8 K-A4-5: belgeyi görmeyen izi de göremez |

- Yönetici hepsini görür (bugünkü `yonetici_mi` / `stk2_yonetici` kuralı).
- Sunucuda tek doğruluk kaynağı: `tanimlar.kullanicilar[].yetkiler` (bugünkü `yetki_var_mi`, `rls-yazma.sql:24-60`). Yeni bir
  `gorebilir(alan)` yardımcısı bunu okur (seçim: `stk2_yetki` deseniyle aynı; `security definer`, `stable`).
- **K-6/7-1 — kullanıcı yönü (15 Aralık):** yeni mali görme izinleri Yönetici olmayan kullanıcılara **kendiliğinden verilmez**;
  Yönetici açıkça atar (094'ün kendi ilkesiyle aynı, `094-yetki.jsx:30`). Sonuç: kapalı doğduğu için bugün fiyat / tutar gören
  Yönetici olmayan kullanıcıların ekranı geçiş anında boşalır — bu yüzden geçişte Yönetici'ye kullanıcı × izin tablosu gösterilir ve
  geçiş günü açıkça planlanır (bu bir **yayın / canlı kararıdır**, bu plan uygulamaz). Sunucu tarafı: izin yokluğu = görmez (varsayılan
  ret); eski `finansRaporlari` gibi mevcut anahtarlardan yeni izinlere **otomatik türetme yapılmaz** (seçim — açık atama ilkesinin
  sonucu).

## 2. Sunucu yöntemi (desen; dilimler bunu uygular)

**2.1 Maskeli okuma.** Taban tablolarda `authenticated` için `select` kaldırılır; istemci aynı adlı (ya da bugün zaten kullandığı)
`security_invoker = false` + sahip haklı **maskeli görünümü** okur: gizli sütun `case when gorebilir('…') then sütun end`. Örnek ve
emsal: istemci bugün cariyi tablodan değil `cari_hareketleri` → `car_eski_hareketler_g` görünümünden okuyor (`stok-v2/cari-v2.sql:57`),
fişleri `fis_listesi`'nden (`fis-defteri.sql:1580`). Sütun hakkı (`grant select(col…)`) kullanılmaz: toplu okuma `select=*` yaptığı
için sütun reddi bütün okumayı 42501 ile düşürür (`045-oku.jsx:15`) — seçim, ölçülecek.

**2.2 Yazma koruması (okumayı kapatmadan ÖNCE, zorunlu — dilim 7-0a; ayrıntılı öneri 239 §2).** Kullanıcı kararı (K-6/7-2, 3. sürüm):
**gönderilmeyen veya açıkça "gizli" işaretli alan korunur. Boş / null değer otomatik gizli SAYILMAZ: yetkili kullanıcı alanı gerçekten
temizleyebilir; bu ayrım açık olmalı.** Kullanıcı gizli alanı değiştirmeye çalışırsa açık yetki reddi; meşru, mali olmayan düzenleme
alanı silemez. (2. sürümdeki "null / boş = korunur" satırı bu kararla kaldırıldı.) Her gizli alan için BEFORE UPDATE / INSERT
tetikleyicisi:

| Gelen değer | Yazan alanı görmüyor / düzenleyemiyor | Yazan görüyor ve düzenleme yetkili |
|---|---|---|
| Alan gönderilmemiş (anahtar yok) ya da **açık gizli işareti** | **Eski değer korunur**; diğer alanlar yazılır | Eski değer korunur |
| Eski değere eşit | Değişiklik yok | Değişiklik yok |
| `null` / 0 / boş, eskisi dolu | **Açık ret** (temizleme yetkisi yok) | **Yazılır** (gerçek temizleme) |
| Farklı gerçek değer | **Açık ret** (yeni hata kodu, seçim: "Yetki yok: <alan> değiştirilemez — kayıt yapılmadı"); satır yazılmaz | Yazılır |

Sonuç: "korunma" yalnız **anahtar yokluğu** ya da **açık işaret**le olur; istemci maskeli alanı göndermemeli (239 §2.1a — bugün `|| 0`
ile dolduruyor, ölçülen kaybın kökü). Eski istemci (1.744.x) eksik alanı 0 olarak gönderdiği için sunucu temizlemeyle ayıramaz → okuma
kapatma eski istemci yayından çekilmeden yapılamaz (239 §2.1b, K-12 — yayın / sürüm kapısı kararı, bu plan uygulamaz).

- INSERT'te (yeni satır) yetkisiz yazar gizli alana değer veremez → alan `null` / varsayılan doğar; değer verirse açık ret (seçim —
  ör. yetkisiz kullanıcı yeni ürünü fiyatsız açar, fiyatı yetkili girer).
- jsonb içindeki gizli anahtarlar (`tanimlar.veri`, `urunler.ek`, `uretim.ek`, `car_hareket.ek`) aynı kurala **anahtar düzeyinde**
  bağlanır: eksik anahtar eski satırdan kopyalanır, farklı değer reddedilir.
- Silme (DELETE) mali alan değiştirmek sayılır mı: satırı silmek gizli değeri de yok eder → yetkisiz silmede satır çöp / arşive
  gider (bugünkü yol) ve geri yüklemede gizli değer sunucudan gelir (§5). Silmenin kendisi bugünkü modül yetkisine bağlı kalır (seçim).
- **Okuma kapanmadan önce ölçülür** (A4-O5'e ek, zorunlu): (i) yetkisiz kullanıcı tam satırı gizli alan EKSİK / boş olarak geri yazar
  → gizli değer değişmez, mali olmayan değişiklik yazılır; (ii) gizli alanı farklı değerle yazar → açık ret, satır değişmez;
  (iii) eski istemci (1.744.x) tam satır yazımı aynı sonuçları verir; (iv) bekleyen yazma defterinden (Jut) gelen eski kayıt yeniden
  gönderildiğinde gizli değer ezilmez; (v) yetkili kullanıcı değiştirebilir. Veri kaybı = 0.

**2.3 Hesabın sunucuya taşınması.** Gizli alana dayanan istemci hesabı (§0 madde 3) için iki yol: (a) model 2 yoluna geçiş (D1'de teslim
ücreti zaten sunucuda sabitleniyor — dilim 1; eski yolun model 2 üretime `İşçilik` yazması M2401–M2403 ile kapalı), (b) dar sunucu
işlevi (ör. "bu ürünün fiyat önerisi", "bu ayın maaş tahakkuku") — çağıran değeri görmeden işlem yapılır, yanıtta tutar yetkiye göre
döner (229 A4-O6). Hangi alan hangi yolla: §3 tablolarında.

**2.4 Yan kanallar** aynı dilimde kapanır (aksi hâlde gizlilik delinir): arşiv kopyaları, değişiklik dinleme, gün sonu, dışa aktarma (§5).

## 3. Alan alan plan

Sütunlar: **Bugün okunduğu yer** (sunucu ilkesi / istemci okuma) · **Yetki** · **Hesap / yazma bağımlılığı** · **Eski ekran etkisi** ·
**Yerel yedek** · **Dilim**. "Eski ekran" = model 1 istemcisinin bugünkü ekranı.

### 3.1 Dilim 7c — fiyatlar

| Alan | Bugün okunduğu yer | Yetki | Hesap / yazma bağımlılığı | Eski ekran etkisi | Dilim notu |
|---|---|---|---|---|---|
| `urunler.alis_fiyati` | v1 ilkesi `using(true)`; toplu okuma `045:565`; ürün kartı, fiyat listesi (`157`), yazdır (`275-yazdir.jsx:20-24`), gün sonu (`264`), hammadde maliyeti (`015-sabitler.jsx:2467-2472`) | `gor.alis` | Alış fişi fiyat önerisi `fiyatBul` (`075:1083-1090`, çağıran `255-stokfisi.jsx:254,261`) | Yetkisizde alan "—"; öneri gelmez → fişte fiyat elle girilir ya da dar sunucu işleviyle önerilir (K-6/7-3) | Yazma koruması `urunler` UPDATE'te |
| `urunler.satis_fiyati`, `fiyat_kurallari` | aynı | `gor.satis` | Satış fişi / sipariş fiyat önerisi (`325-siparis.jsx:230,338,489`) | aynı | |
| `tanimlar.veri.fiyatGruplari` | `tanimlar` tek satır, `using(true)`; `157`, `130-tanimlar.jsx:438-468` | `gor.satis` | fiyat listesi kaynağı | Tanımlar'da bölüm gizli | **`tanimlar` ayrıştırması** (§4) |
| `cariler.fiyat_grubu` | `035-sema.jsx:159`; `260-cari.jsx:882`, `265-carikart.jsx:996` | `gor.satis` | Yetkisiz değişiklik bugün istemcide geri alınıyor (`094:127-140`) — sunucuya taşınır | Cari kartında alan gizli | |
| `siparis_kalemleri.fiyat` (+ `siparisler_okuma`) | görünüm security_invoker (`fis-defteri.sql:425-430`); `045:569` | `gor.satis` (alış siparişinde `gor.alis`) | Sipariş tutarı, teslimde fiyat | Sipariş listesinde tutar sütunu "—" | Siparişin alış / satış yönü sütundan |
| `teklifler.veri`, `faturalar.veri` | önce v1 ilkesi, geçişten sonra `lst_belge` görünümü (`liste-v2.sql:46-50`) | `gor.satis` / `gor.cari` | — | Belge açılır, tutar alanları gizli | **İçerik yapısı incelenmedi** (229 §9) — dilimin ilk işi |

### 3.2 Dilim 7a — ücret / maaş (izin: `ucret.gor`)

| Alan | Bugün okunduğu yer | Hesap / yazma bağımlılığı | Eski ekran etkisi | Dilim notu |
|---|---|---|---|---|
| `urunler.proses_ucretleri` | `using(true)`; `045:565`; maliyet `156:53`, ürün kartı `160:4096,5565`, atölye `280:64,439`, üretim kartı `310:1357`, finans raporu `248:130`; M4 taşıma önerisi `159-stk2-ucret.jsx:52` | **Teslim tahakkuku** `079:906-926` → `fis_kes` yükü | Teslim yapan ama ücret görmeyen kullanıcı model 1'de teslimi DOĞRU YAZAMAZ | **Önkoşul: o kullanıcıların teslimi model 2'ye (D1) geçmiş olmalı** ya da teslim ücreti sunucuda hesaplanmalı. Ücret taşıma (51 aday) bu alana bağlı — **kapsam dışı** |
| `urunler.ek.araProsesUcretleri`, `araProsesCariOverride` | `ek` jsonb; `080:44,439-442`, `156:56`, `160:4148-4184,5571`, `248:134` | Ara proses tahakkuku `080:439-442` | aynı | jsonb anahtar düzeyinde yazma koruması |
| `tanimlar.veri.araProsesler[].ucret` | `tanimlar`; `080:45`, `156:59`, `130:418,424` | ücretin geri düşüş değeri `080:45` | Tanımlar'da ücret sütunu gizli | `tanimlar` ayrıştırması |
| `tanimlar.veri.receteSablonlari[].iscilik` | `055-recete.jsx:756-767` | Şablon uygulanınca ürüne kopyalanır | Şablonda ücret gizli; yetkisiz uygulama ücret kopyalamaz | |
| `tanimlar.veri.bolumler[].personel[].maas` | `130:2168`, `272-personel.jsx:38,59`, `247-karzarar.jsx:421-456`, `015:2337-2386` | **Aylık maaş tahakkuku istemcide, herhangi bir oturumda** (`100-app.jsx:3579-3612`) | Maaşı görmeyen oturum tahakkuku hesaplayamaz | **Önkoşul: maaş tahakkuku sunucu işlevine** (yalnız `ucret.gor` ya da zamanlayıcı) |
| `uretim.ek.bolumTahakkuklari` | `015:2261,2328-2373` (kâr-zarar, bölüm verimi) | Yazılır `079:142-145,1106`, `080:130-133,554`; geri alma `079-fisgerial.jsx:378-381` | Kâr-zarar / verim ekranında tutar gizli | jsonb anahtar koruması |
| `uretim.ek.prosesUcretleri` | yalnız numune kaydında boş `{}` (`100-app.jsx:2599`); okuyan bulunamadı | — | — | Canlıda dolu kayıt var mı **ölçülmedi** |
| `uretim_atamalari.tamir_ucret` | `using(true)`; `280:63,438`, `310:862` | Teslim `079:907` | Atölye / üretim kartında gizli | alt-v2 yalnız yazmayı kapatıyor (`stok-v2/alt-v2.sql:122`) |
| Model 2 ücret / hakediş tabloları | kapalı (RLS + ilke yok) | — | — | **Değişmez** (zaten gizli doğdu) |

### 3.3 Dilim 7b — cari / fiş / kasa tutarı (izin: `gor.cari`)

| Alan | Bugün okunduğu yer | Hesap / yazma bağımlılığı | Eski ekran etkisi | Dilim notu |
|---|---|---|---|---|
| `car_hareket.tutar`, `ek` (tutar alanları, `resmiTutar`, `birimFiyat`, `miktar`) | `car_okuma using(true)` + `grant select` (`cari-v2.sql:145-147`); istemci `cari_hareketleri` görünümü (`045:563`, `ek` köke açılıyor `:617-623`) | **Bakiye istemcide** `200-cari-sabit.jsx:251`, resmi tutar `:964-971`; fiş yazma `078-fisyaz.jsx:243-251` | Yetkisiz kullanıcıda cari ekstre / bakiye hesaplanamaz → **bakiye sunucu işlevinden** (dilim 4'te `stk2_a4d_bakiye` emsali) | **237 K-5-5 / 5-K12:** yetkili kullanıcıda kayıt bir kez görünür, yetkisizde tutar görünmez, bakiye eksik / çift olmaz |
| `car_hareket.aciklama` | aynı | — | — | **Metinde tutar** ("N adet × U ₺", 079). Sütun gizlense de metinden okunur → maskeli görünümde yetkisize açıklama ya tutarsız biçimde üretilir ya da gizlenir (K-6/7-4) |
| `stk_fis.tutar / kdv / kur`, kalemlerdeki fiyat | `stk_okuma using(true)` (`stok-v2.sql:775`); `fis_listesi` (`fis-defteri.sql:1580-1606`) → `078-fis-kes.jsx:1105-1107` | Fiş defteri, geri alma, denetim | Fiş defterinde tutar / fiyat "—" (alış fişinde `gor.alis`, satışta `gor.satis`, cari tutarı `gor.cari` — K-6/7-5: hangisi esas) | `fis_listesi` cari satırına `iptalEden` (e-posta) koyuyor → dilim 6 |
| `stk_hareket` fiyat | Ayrı sütun bulunamadı (`stok-v2.sql:156-180`); `ek` içinde fiyat olduğuna kesin kanıt yok | — | — | İlk iş: `ek` içeriğini yerel kopyada ölç |
| Kasa (`kas_*`, `kas_muhasebe_g`, `muhasebe`) | `kas_okuma using(true)` (`kasa-v2.sql:316-320`); tek satır `muhasebe` (`100-app.jsx:1259`) | Kasa bakiyesi `200-cari-sabit.jsx:1049` | Muhasebe modülü + `finansRaporlari` | Sunucu karşılığı `gor.cari` ile birleştirilir (seçim) |
| Hakediş / düzeltme cari satırı (model 2) | `car_hareket`'e yalnız sunucu işleviyle yazılıyor; okuma yine `using(true)` | — | 5-H: eski görünüm / ekstre / bakiyede bir kez (ölçüldü) | **Bugün tutarı yetkisize açık** (229 §9 7b) — 7b'nin kapattığı ana delik |

### 3.4 Dilim 6 — iz sütunları (izin: belgeyi görme + `gecmis.gor`)

| Alan | Bugün | Plan |
|---|---|---|
| Model 2 `olusturan` / `iptal_eden` / `onaylayan` (uuid) — M1 `:154,164`, M2 `:314`, M3 `:280…531`, M4-2/4 | M1–M3 tabloları `using(true)` (`M1-temel.sql:1277`, `M2:2404`, `M3:5615`) → ham uuid REST'le okunur; görünümler göstermiyor | Taban tabloda `select` kaldırılır (model 2 ekranları zaten görünüm / işlevden okuyor — her ekran için **ölçülecek**); iz yalnız tek yetkili işlevden: `stk2_iz(belge_tur, belge_id)` → belgeyi görme yetkisi + `gecmis.gor` varsa kişi ADI, yoksa yalnız "siz" bayrağı (bugünkü `hazirlayan_ben` / `olusturan_ben` deseni, `M4-2:853,880`) |
| Kimlik → ad çevirisi | Sunucuda yok (`stk2_ad` kişi çözmüyor, `M1:248-260`) | `tanimlar.kullanicilar` üzerinden yalnız bu işlev çevirir; e-posta hiç dönmez (229 A4-8) |
| `fis_listesi` `iptalEden` (e-posta) | `fis-defteri.sql:1580-1606` | Ad + yetki kuralı; e-posta kaldırılır |
| Model 1 kullanıcı damgası (`048-kullanici-damga.jsx:17-56`) | Kayıtta ad metni | Kapsam: K-6/7-6 (model 1 damgaları geçmiş kayıtlarda kalır; yalnız yeni okuma yolu kurala bağlanır — seçim) |
| `silinen_arsiv.silen_eposta` | `130-tanimlar.jsx:2827` (Yönetici ekranı), REST'le herkes | Arşiv okuması Yönetici'ye (§5) |

## 4. `tanimlar` tek satırı — ayrı ele alınmalı

`tanimlar.veri` aynı jsonb'de kullanıcılar + **yetkiler**, maaşlar, fiyat grupları, ara proses ücretleri, şablon ücretleri, firma
bilgileri taşıyor; satır herkese açık. Üç yol (karar K-6/7-7):

1. **Maskeli görünüm + anahtar düzeyinde yazma koruması** (§2.1–2.2): en az istemci değişikliği; ama B2 "sürüm koşullu yazma"nın (Tanımlar
   çakışmada güvenli birleştirme) maskeli veriyle birlikte yeniden sınanması gerekir.
2. **Gizli bölümleri ayrı tablolara taşıma** (`tanim_ucret`, `tanim_fiyat_grubu`, `tanim_personel_maas`): temiz ama model 1 istemcisinin
   okuma / yazma yollarını değiştirir — eski sürüm cihazlar için sürüm kapısı ister (yayın kararı).
3. Karma: yetkiler ve maaş ayrı tabloya (en hassas), fiyat / ücret maskeli görünümde.

**Kullanıcı kararı (K-6/7-7, 3. sürüm):** yetki ve maaş verileri ayrılır; **gizli görünüm yeterli değil — temel tablo ve alternatif
okuma yolları da kapatılır.** Yani yol 3, ama fiyat / ücret için de yalnız maskeli görünüm yetmez: `tanimlar` taban tablosunun
`authenticated` okuması kapatılır, değişiklik dinleme / çöp / yedek / Excel / gün sonu yolları aynı dilimde. Bu, model 1 istemcisinin
Tanımlar okuma / yazma yolunu değiştirir → sürüm kapısı gerekir (yayın kararı, bu plan uygulamaz). 2. sürümdeki "1 ile başla" önerisi
bu kararla kaldırıldı. Ayrıca bulgu: eski düz metin SMTP şifresi `tanimlar`'da kalmış olabilir — ekran
v1.641.0'dan beri sunucu sırrına yönlendiriyor ve "eski şifreyi sil" düğmesi sunuyor (`130-tanimlar.jsx:995-1003`); canlıda dolu mu
**ölçülmedi** (salt okur sorgu 7-0'a eklenir).

## 5. Yan kanallar (aynı dilimde kapanmazsa gizlilik delinir)

**Kullanıcı yönü (2. sürüm):** arşiv (`cop`, `silinen_arsiv`, `lst_kayit`), yerel kopya (IndexedDB okuma önbelleği, günlük yedek,
bekleyen yazma defteri görünümü — §7), Excel (özet ve rapor / fiyat listesi dışa aktarımı) ve gün sonu **aynı gizlilik kapsamındadır**.
Bir dilim yalnız ana tabloyu kapatıp bu yolları açık bırakırsa **kabul edilmez**; her dilimin kabul ölçütüne bu yolların her biri için
"yetkisiz kullanıcıda gizli değer = 0" ölçümü girer (§8).

| Kanal | Bugün | Plan |
|---|---|---|
| `cop` | Satırın TAM kopyası (`077-cop.jsx:123`), `using(true)`, toplu okunuyor (`045:572`) | Çöp kaydı kaynak alanın maskesini taşır: maskeli görünüm `veri` içindeki gizli anahtarları yetkiye göre çıkarır; geri yükleme sunucu işleviyle (gizli değer sunucudan) |
| `silinen_arsiv` | `to_jsonb(OLD)` (`silinen-arsiv.sql:73`); `tanimlar` / `muhasebe` / `faturalar` günlük görüntüsü (`:84-90,116-121`); herkes okur (`:59-61`) | Okuma yalnız Yönetici (ekran zaten Yönetici'de, `130:2802`) |
| `lst_kayit` | `using(true)`, iptal satırları da (`liste-v2.sql:122`) | Taban okuma kapanır, yalnız görünüm |
| Değişiklik dinleme | aynı tabloları yeniden çeker (`047-degisiklik.jsx:13-25`) | Maskeli görünümlere yönlenir — ayrı iş değil, aynı okuma yolu |
| Gün sonu | Edge işlevi hizmet anahtarıyla okur (`supabase-gun-sonu-fonksiyonu.ts:537-546,638`), RLS'den etkilenmez; alıcı `tanimlar…gunSonu.alicilar`; **"deneme" çağrısını herhangi bir oturumlu kullanıcı tetikleyebilir** (`:641-655`, yalnız `getUser`) | **K-6/7-8 kararı:** deneme yalnız Yönetici; ilk aşamada alıcı yalnız kimlikli kullanıcı, içerik o kullanıcının kendi izinleriyle; kullanıcıya bağlı olmayan adrese mali içerik gönderilmez. Not: bu dosya ÜRETİLİR (`gun-sonu-sunucu.js`), değişiklik çekirdekte |
| Excel özeti | Alış / satış fiyatı, sipariş fiyatı, cari bakiye (`093-yedekleme.jsx:331-377`); "Yedek & Bulut" sekmesi, Yönetici sınırı yok (`130:769-771,2590`) | Yalnız Yönetici (JSON tam yedek zaten tam veri `:2577`) |
| Fiyat listesi / rapor Excel'i, yazdırma | `157:291-298` (stok modülü), `245-rapor.jsx:352-373`, `275-yazdir.jsx:20-24,204-221` | Maskeli veriden üretildiği için gizli değer içeremez — **sınanır** (yetkisiz kullanıcıyla dışa aktarım içinde gizli değer = 0) |

## 6. Eski ekranlar — etki ve yaklaşım

- **Model 1 istemcisi maskeli değeri bilmez.** `null` gelen fiyatı 0 sanıp hesaplayabilir ya da kaydı "eksik" görüp yeniden yazmaya
  kalkabilir. Bu yüzden: (a) §2.2 yazma koruması sunucuda, istemci ne yaparsa yapsın veri kaybını önler; (b) istemciye "gizli" ile
  "boş"u ayıran tek bir belirteç (seçim: maskeli görünümde `gizli_alanlar text[]` sütunu) ve ortak gösterim ("—, yetkiniz yok").
- **Eski sürüm cihazlar** (maskeyi bilmeyen 1.744.x): maskelemeyi açmak bir **sürüm kapısı** kararıdır (CLAUDE.md "Yayın"; 229 kapı
  C). Bu plan kapıyı değiştirmez; her dilimin kabulünde "eski istemci + maskeli sunucu" yerelde ayrıca ölçülür (hangi ekran ne gösterir,
  hangi yazma reddedilir / korunur).
- **Etkilenen ekran aileleri** (dilim başına ekran sınamasıyla ölçülecek): ürün kartı ve fiyat listesi (7c), sipariş / teklif (7c),
  fiş kesme ve fiş defteri (7b/7c), cari kartı / ekstre / bakiye (7b), kasa / muhasebe (7b), atölye / üretim kartı / teslim (7a),
  Tanımlar (7a/7c, `tanimlar`), personel / maaş / kâr-zarar (7a), finans raporları (zaten `finansRaporlari`), çöp / arşiv (5).
- Model 2 ekranları (A1-E…A4-E) okumalarını zaten yetkili uç işlevlerden yapıyor — etkisi iz (dilim 6) ve cari bakiye (7b) ile sınırlı.

## 7. Yerel yedek (IndexedDB) — etki ve plan

Bugün: depo adı firmaya bağlı (`depo-koprusu.js:41-42`); çıkışta / kullanıcı değişiminde / yetki değişiminde okunan veri silinmiyor;
günlük `yedek:<gün>` 3 gün mali alanlarla duruyor (`093:54,86-107`); bekleyen yazması olan tabloda **YEREL KAZANIR** (`090-yukleme.jsx:46-48,77-96,109-112`),
bulut okunamazsa yerel kopyayla açılış yolu var (`090:703-711`); değişiklik dinleme bekleyeni olan alanı tazelemiyor (`047:26`).
Sonuç: **sunucu bir alanı vermeyi kesse bile eski kopya diskte ve ekranda kalabilir.** Sunucu gizliliği okunmayanı korur, okunmuşu silmez.

Plan (seçim; çevrimdışı kilit v1.557 ve "Jut" bekleyen yazma defteri v1.556 **gevşetilmez**):

1. **Okuma önbelleği kullanıcıya bağlanır:** önbellek anahtarı firma + kullanıcı (`sub`) — emsal: model 2 belirsiz kayıt deposu zaten
   böyle (`158-stk2-sahip.jsx:1-25`). Kullanıcı değişince öncekinin okuma önbelleği açılmaz / silinir.
2. **Bekleyen yazma defteri silinmez**, kullanıcıya bağlanır: başka kullanıcının bekleyen yazması görünür ama içeriği (tutar) maskeli
   gösterilir; gönderimi yalnız sahibinin oturumunda (seçim — Jut korumasının kendisi değişmez, yalnız görünümü).
3. **Maskeleme ilk açıldığında tek seferlik temizlik:** maskesiz dönemden kalan okuma önbelleği ve günlük yedeklerdeki gizli alanlar
   silinir; bekleyen yazmalar korunur.
4. **YEREL KAZANIR** yalnız o kullanıcının kendi bekleyen yazmasına uygulanır; yerel kopyadaki gizli alan, sunucunun maskesi gelince
   maskeyle değiştirilir (yerel değer sunucu yetkisini aşamaz).
5. **Günlük yedek** (`yedek:<gün>`) maskeli veriden alınır; tam yedek yalnız Yönetici.
6. Ölçüt: yetkisiz kullanıcı oturumunda IndexedDB'de gizli değer = 0 (tarayıcı sınamasında depo dökümüyle).

## 8. Dilim sırası, bağımlılık ve kabul ölçütleri

| Sıra | Dilim | Önkoşul | Kabul ölçütleri (yerel; rol rol) |
|---|---|---|---|
| 1a | **7-0a yazma koruması** (okuma DEĞİŞMEZ) | — | **Önce ölçüm — YAPILDI (239 §1; 54 senaryo, 7 kayıp; kalan yollar "ölçülmedi"):** bugünkü istemci yazma yollarında (`040-esitle:924`, `030-supabase:923`, Jut yeniden gönderimi, Tanımlar B2 birleştirmesi) eksik / boş alanla gelen tam satırın gerçek fiyatı / ücreti / tutarı silip silemediği yerel PG'de satır satır. Sonra §2.2 tetikleyicileri 7a–7c'nin TÜM gizli alanlarına + istemci "yalnız elindekini gönder" (239 §2.1a); 239 §3 kabul ölçütleri (1–12); `gorebilir` işlevi ve görme anahtarları (Yönetici açıkça atar, K-6/7-1) bu dilimde doğar çünkü koruma ona dayanır; mevcut ekranlarda görünen hiçbir şey değişmez |
| 1b | **7-0b okuma çerçevesi** | 7-0a kabulü | Yönetici yetki ekranı (kullanıcı × izin); maskeli görünüm deseni tek tabloda kanıt (ör. `urunler.alis_fiyati`); yan kanal deseni (arşiv, yerel kopya, Excel, gün sonu — §5, §7) aynı tabloda kanıt; yerel önbellek kullanıcıya bağlı; **ölçüm**: yerel kopyada `teklifler` / `faturalar` / `stk_hareket.ek` / `uretim.ek.prosesUcretleri` içerikleri; canlı için salt okur sayım sorgusu (yazılır, çalıştırılmaz) |
| 2 | **7c** fiyatlar | 7-0a + 7-0b | A4-O5 (bu alanlar): yetkisiz rol REST ile değer alamaz; yetkili alır; yetkisiz okuyup geri yazınca değer değişmez; fiyat önerisi yetkisizde gizli değer sızdırmaz; dışa aktarma / yazdırma / çöp / arşivde gizli değer 0; eski istemci ölçümü |
| 3 | **6** iz | 7-0b (+ 3 mali tablolar için) | A4-O4: belgeyi görmeyen izi alamaz; görüp `gecmis.gor`'u olmayan alamaz; ikisi olan ADI alır; e-posta hiçbir yanıtta yok; ham uuid REST'le okunamaz |
| 4 | **7a** ücret / maaş | 7-0a + 7-0b; teslim ve maaş hesabının sunucuya geçmesi (§3.2) | A4-O5: yetkisiz rol ücret / maaş göremez; teslim ve maaş tahakkuku yetkisiz oturumda da doğru tutarı yazar (sunucu hesabı); yazma koruması; ücret taşıma YOK |
| 5 | **7b** cari / fiş / kasa | 7-0a + 7-0b; bakiyenin sunucu işlevinden okunması | A4-O5 + 237 K-5-5: yetkili kullanıcıda her mali kayıt (hakediş, düzeltme, ileride fatura) ekstre ve bakiyede **bir kez**; yetkisizde tutar ve açıklamadaki tutar görünmez; bakiye eksik / çift değil; `resmiTutar` metin kuralı kararı (229 §9) uygulanmış; gün sonu denemesi yetkiye bağlı |

Her dilimde (2. sürüm, zorunlu): okuma kapanmadan önce o dilimin alanları için §2.2 (i)–(v) yeniden ölçülür; yan kanalların
**her biri** (çöp, silinen arşiv, `lst_kayit`, IndexedDB okuma önbelleği, günlük yedek, Excel özeti, rapor / fiyat listesi Excel'i,
yazdırma, gün sonu e-postası ve denemesi) için yetkisiz oturumda gizli değer = 0; biri ölçülmediyse dilim "ölçülmedi" maddesiyle
kabule sunulur, "geçti" sayılmaz. Ayrıca: A1–A4 sunucu takımları + ilgili ekran sınamaları + `kosu.sh` AYNI (bilerek değişen altın açıklamasıyla); yerel önbellek
ölçümü; "eski istemci + yeni sunucu" ölçümü. Kapı U = 1–7c yerel kabul (229 §8); bu plan kapıyı değiştirmez.

## 9. Sekiz konu — kullanıcı kararları (3. sürüm, 15 Aralık)

Kullanıcının kararları aşağıda **kendi sözleriyle**; "Uygulamaya etkisi" sütunu Claude'un bu kararları plana çevirişidir (seçim
olan yerler işaretli). 2. sürümdeki öneriler karara göre düzeltildi; karardan ayrılan öneri kaldırıldı.

| # | Konu | Kullanıcı kararı | Uygulamaya etkisi (plan) |
|---|---|---|---|
| **K-6/7-1** | Yeni görme izinleri | "Yönetici olmayanlara otomatik verilmesin." | §1 aynen: izin kapalı doğar, Yönetici açıkça atar, eski anahtarlardan türetme yok; geçişte kullanıcı × izin tablosu (yayın kararı ayrı) |
| **K-6/7-2** | Gizli alan yazımı | "Gönderilmeyen veya açıkça 'gizli' işaretli alan korunsun. Boş/null değer otomatik gizli sayılmasın: yetkili kullanıcı gerçekten alanı temizleyebilir; bu ayrım açık olmalı." | §2.2 tablosu düzeltildi (null ≠ gizli); istemci gizli alanı hiç göndermez (239 §2.1a); sunucu bekçisi (239 §2.1b); işaret biçimi K-10 (239 §4) |
| **K-6/7-3** | Fiyat önerisi | "Yetkisiz kullanıcı fiyatı görmeden işlem yapabilsin; fiyatı sunucu belirlesin. Fiyat bulunamazsa sessizce sıfır yazılmasın." | Fiyat sunucu işlevi / tetikleyiciyle (fiyatBul karşılığı) doldurulur; bulunamazsa açık ileti (durdur ya da "fiyatsız" açık durum — K-11, öneri: durdur); site talebindeki "fiyatsız satır 0 gelir" yolu da bu kurala bağlanır (239 §2.3). Yetkisizin elle fiyatı: açık ret |
| **K-6/7-4** | Açıklamalar | "Mali tutar sızdıran eski açıklamalar yetkisiz okumada gizlensin; geçmiş metinler değiştirilmesin." | Maskeli okumada tutar içeren eski açıklama yetkisize gizlenir (metin veritabanında aynen kalır); yeni kayıtlarda tutar açıklamaya yazılmaz (seçim, 2. sürüm önerisi). Kapsama sipariş notundaki "İndirim %N" (`325:1004`) de girer — envanter 7-0b |
| **K-6/7-5** | Fiş tutarları | "Önerilen birleşik izin kuralı uygun. İndirim, maliyet ve kâr alanları da aynı incelemeye dahil olsun." | Kalem fiyatı türüne göre (`gor.alis` / `gor.satis`); toplam / KDV / kur / cari etkisi `gor.cari` **ve** ilgili fiyat izni. İndirim, maliyet, kâr alanları envantere girer (239 §2.2 ilk liste; çoğu türetilmiş → okuma maskesi; yazılanlar bekçiye) |
| **K-6/7-6** | Geçmiş kimlikleri | "Eski kayıtlar korunmalı. E-posta yalnız gerekli ve açıkça yetkili yönetim yollarında okunabilsin; genel yanıtlara taşınmasın." | Geçmiş ad damgaları değiştirilmez. E-posta hiçbir genel yanıtta (liste, görünüm, iz, `fis_listesi` `iptalEden`) dönmez; yalnız açıkça yetkili yönetim uçları (kullanıcı yönetimi gibi — hangi uçlar: dilim 6 envanteri) okur |
| **K-6/7-7** | Tanımlar | "Yetki ve maaş verilerinin ayrılması uygun. Gizli görünüm yeterli değil; temel tablo ve alternatif okuma yolları da kapatılmalı." | Yetkiler ve maaş ayrı tablolara; **`tanimlar` taban tablosu da** (yalnız görünüm değil) ve alternatif yollar kapatılır: değişiklik dinleme (realtime), çöp / arşiv kopyaları, yerel kopya / yedek, Excel, gün sonu, iç işlevlerin yanıtları. Taşınana kadar maaş sunucuda **korunmuyor** (b3a2 `bolumler` atlıyor, B6) — 7-0a bekçisi öğe kimliğiyle anahtar düzeyinde (239 §2.1b) |
| **K-6/7-8** | Gün sonu | "İlk aşamada yalnız kimlikli kullanıcı alıcıları ve kendi izinleri kullanılsın. Kullanıcıya bağlı olmayan adreslere mali içerik gönderilmesin. Deneme gönderimi Yönetici'de kalsın." | Alıcı = kimlikli kullanıcı; içerik o kullanıcının kendi izinleriyle maskeli. Kullanıcıya bağlı olmayan adrese mali içerik **gitmez** (2. sürümdeki "Yönetici işaretlerse gider" istisnası kaldırıldı). Deneme yalnız Yönetici |

Ayrıca karar bekleyen: anahtar adları (§1), dilim sırası (§0 madde 5 — 7-0a önce; kullanıcı: "önce veriyi koruyacağız"), 239 §4'teki
K-9…K-14 (7-0a uygulamasından önce).

## 10. Bu plan ne söylemez / ne ölçülmedi

- Hiçbir kod yazılmadı, hiçbir sınama koşulmadı (2. sürümde de); okuma yolları kaynaktan okundu, **ölçülmedi**. Canlıdaki veri dağılımı (ör. dolu
  `uretim.ek.prosesUcretleri`, eski SMTP şifresi, `resmiTutar` metin kayıtları) **ölçülmedi**.
- `teklifler` / `faturalar` içerik yapısı ve `stk_hareket.ek`'te fiyat olup olmadığı **incelenmedi**.
- Eksik / null alanla tam satır yazımı 3. sürümde **ölçüldü** (239 §1: `urunler`, `cariler`, Tanımlar; N / P / B / B' / T / T0 / TB).
  **Ölçülmedi:** `uretim.ek.bolumTahakkuklari`, `uretim_atamalari.tamir_ucret`, `siparis_kalemleri.fiyat`, `birlestirme:false` yolları,
  eski istemci + maskeleyen sunucu, taban maskesiz + yerel maskeli Tanımlar (K-9), fiş indirim / maliyet / kâr alanları.
- Sütun hakkı yerine görünüm seçiminin toplu okuma, değişiklik dinleme ve yazma yollarıyla uyumu **ölçülmedi** (7-0'ın ilk işi).
- Gizlilik açılışının canlı / yayın / sürüm kapısı planı bu belgenin kapsamı dışında. Ücret taşıma kapsam dışında.

## 11. 7-0a uygulama notu (15 Aralık, ikinci tur — K-9…K-14)

- 7-0a yazma koruması **yerelde uygulandı ve sınandı** (239 §6; `claude/model2-yerel`, istemci 1.744.923 adayı, SQL `M7-0a-yazma-korumasi`).
  Okuma hakları DEĞİŞMEDİ; canlı / main / yayın / ücret taşıma yok.
- §8 satır 1a'daki "`gorebilir` işlevi ve görme anahtarları bu dilimde doğar" **uygulanmadı**: K-14 kararıyla yeni mali görme şartı okuma
  geçişiyle (7-0b, tablo tablo) etkinleşecek. 7-0a yalnız veri kaybını önler; mevcut b3a / b3a2 düzenleme reddi değişmeden çalışır.
- §10'da "ölçülmedi" denen yollardan **ölçülenler**: `uretim.ek.bolumTahakkuklari` / `prosesUcretleri`, `uretim_atamalari.tamir_ucret`,
  `siparis_kalemleri.fiyat` (alt_yaz ve REST), eski istemci + maskeli okuma (K-12: kayıp çıkar → 7-0b ön koşulu), karışık Tanımlar
  tabanı (K-9: kayıp 0), yanıt kaybı. **Hâlâ ölçülmedi:** `birlestirme:false` yolları, fiş indirim / maliyet / kâr alanları, gerçek
  eşzamanlı iki istemci.
- B6 (maaş sunucuda yetkiyle korunmuyor; b3a2 `bolumler`i atlar) **AÇIK** kalır: M7-0a tetikleyicisi yalnız anahtarı gönderilmeyen maaşı
  geri koyar; yetkisiz kullanıcının açıkça yazdığı maaşı reddetmez (yeni yetki kuralı K-14 gereği eklenmedi).
- T0 (Tanımlar tabansız yazmada "yazıldı" ama uygulanmadı) ayrı açık hata (239 §6.6) — 1.744.924'te istemcide düzeltildi (§11.1).
- 7-0b kuralı (seçim): maskeleme çıplak null vermez — Tanımlar'da anahtar silinir, öteki tablolarda anahtar silinir ya da `gizliAlanlar`
  listesi eklenir (listesiz null istemcide açık temizleme sayılır ve yazılır).

### 11.1 7-0a tamamlama (15 Aralık, 1.744.924 — 239 §6.9)

- **Durum: 7-0a ölçülen kısmi yazma yolları için başarılı; 7-0b'ye geçiş için henüz eksik.** "Mali gizlilik tamamlandı" ya da
  "7-0b açılabilir" DENMEZ. Okuma hakları hâlâ değişmedi.
- "Gerçek eşzamanlı iki istemci" artık `urunler` için **ölçüldü** (g70c Y): yeni istemci + yeni SQL'de kayıp / sessiz ezme 0, gizli alanlar
  korundu, bayat mali yazma güncel fiyatı ezmedi. cariler / uretim için yarış **ölçülmedi**.
- `birlestirme:false` ve öteki tam tablo yolları (yedek geri yükleme, sıfırlama, arşiv dönüşü, toplu silme izni) istemcide KR165 kapısına
  bağlandı: gizlilik etkinken / veri gizli işaretliyken kapalı. Sunucu tarafı kapanış yok → 7-0b ön koşulu.
- T0 istemcide düzeltildi (tabansız ortak kimlik farkı → inceleme); bedeli 239 §6.9.3.
- Sürümsüz yanıtta ikinci yazma: değer kadar sayaç / sürüm / gunluk / tetikleyici etkisi de ölçüldü; 923'teki çift artış yeni paketle tek.
- §11 son maddedeki kural **kesinleşti** (seçim değil, sözleşme): gizli değer çıplak `null` dönmez; alan kaldırılır + `gizli_alanlar` /
  `__gizliAlanlar`. Gerçek `null` yalnız açık temizleme. g70a'daki üç satır "korundu" değil, bu sözleşmeye bağlı istisna.
- Hâlâ açık: B6 maaş yetkisi, indirim / maliyet / kâr alanları (7c), gerçek sunucu maskelemesi, sunucu tarafı tam tablo kapanışı,
  eski istemci yazmasının engellenmesi (sürüm kapısı).

### 11.2 7-0a yerel kabul kaydına sunuş (15 Aralık — 239 §6.10)

- Cariler (YC) ve üretim (YU) iki istemci yarışı ölçüldü: 924 + güncel M7-0a'da kayıp / sessiz ezme 0; eski karışımlarda 6–7 (sürümsüz).
- a2 / a3 / a4h yazma korumalı şablonda: 0 ✗ (a2 R ayrı, M4'süz — bilinen G2 sınırı). Tam `kosu.sh` rc=0, 285 AYNI; altın güncellenmedi.
- T0'da otomatik işçilik kartının oluşmaması **açık işlevsel kısıt** (çözülmüş sayılmaz).
- KR165 kapsam düzeltmesi: maske altında çöp boşaltma ve ad değiştirme de durur (yalnız renk kodlaması değil).
- 7-0a yerelde kabul kaydına **sunuldu**; 7-0b'nin yalnız ilk dilimi planlandı (240). Okuma hakları değişmedi.

### 11.3 7-0a yerel kabulü ve 7-0b-1 netleştirmeleri (15 Aralık — 239 §6.11, 240 §8–§12)

- 7-0a ölçülen yazma koruması kapsamıyla **yerelde kabul edildi** (kullanıcı). T0 işçilik kartı kısıtı ve KR165 toplu işlem kısıtları
  AÇIK kalır.
- Kullanıcı: 7-0b-1 ürün alış/satış fiyatıyla sınırlı. Maskeli okuma işlevi kabul. **Taban tablo, eski görünüm ya da başka bir uçtan aynı
  fiyat okunabiliyorsa gizlilik sağlanmış sayılmaz.**
- §2.1'deki "maskeli görünüm" yerine **işlev** (S-1, kabul).
- Kaynak taraması (240 §8) şunları buldu:
  - `silinen_arsiv` (tam satır kopyası), `cop`, `gunluk` (fiyatın eski → yeni değeri metin olarak), portal satış fiyatı, firma başına
    (kullanıcı başına olmayan) yerel kopya ve çıkışta silinmeyen bellek;
  - ayrıca işlem belgelerinde aynı fiyat (cari hareket kalemleri, son alış listesi, sipariş kalemi). Bunlar 7b / 7c'de kapanır.
  - Bu yüzden 7-0b-1 sonunda **"ürün fiyatı gizli" denmez**. Öneri: bayrak canlıda 7b ve 7c kapanmadan açılmaz.
- Eski istemci: gizlilik yetkiye bağlı, sürüm beyanına değil. Bayrak etkinken `urunler` taban hakları kaldırılır; erişim yalnız
  `security definer` işlevlerden. Yetki kaydının (Tanımlar `kullanicilar[].yetkiler`) yetkisiz yazmaya karşı korunup korunmadığı
  **ölçülmedi**; ilk ölçüm.

### 11.4 7-0b-1 ilk yerel uygulama (15 Aralık — 240 §13)
Yetki kaydı ölçüldü (açık yok, yeni koruma gerekmedi). Ürün alış/satış kart fiyatı için M7-0b1 + istemci 1.744.925 yerelde kuruldu ve
bayrak yalnız sınama kopyasında açıldı: ölçülen yollarda sızıntı 0, Y7 işlem belgeleri AÇIK. "Fiyat gizli" denmez; canlı bayrak ayrı
onay; B6 7a'ya kadar açık.

### 11.5 7a yerel uygulama (17 Aralık — 247 §5)
Kullanıcı: pilot yalnız Yönetici ile sınırlı değil → 7a pilot öncesi. M11 (ayrı kapalı tablo, maskeli okuma, sunucuda maaş tahakkuku) +
istemci 1.744.955 yerelde kuruldu ve ölçüldü. **B6 yerelde kapandı**: maaş / ücret / işçilik değiştirme doğrudan sunucu yollarıyla (REST PATCH,
korumali_yaz, RPC) ücret · tanımlama + görme olmadan 42501, satır aynı (7a.js). "7a tamamlandı" denmez: yerel kabul kararı, son aday koşusu ve
247 §5.4'teki ölçülmeyenler kalır. Canlıya kurulum ayrı onay.
