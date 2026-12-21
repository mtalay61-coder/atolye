# 249 — M13 okuma seçimleri (S-1 … S-8), park kaydını küçültme tasarımı, stk_hareket, hızlı cari ekleme, M12 + M13 hak envanteri

19 Aralık 2026 (15. tur devamı 74). **YALNIZ YEREL — pilota hiçbir şey uygulanmadı.** Uygulama dalı `claude/model2-yerel`
(DEVAM-NOTU "devamı 74"), istemci aday **1.744.962**. Bu belgedeki S-1 … S-8 ve park seçenekleri **Claude seçimi / önerisi**dir; kullanıcı
kararı değildir, kurulumdan önce onaya sunulur. "Ölçüldü" yazan her şey yerel ölçümdür; GoTrue, pg_graphql, Realtime ölçülmedi.

Kullanıcı (19 Aralık): "Önce S-1…S-8'i tabloyla göster: hangi modül yetkisi, hangi alanları, hangi işlem için okuyabiliyor? Müşteri seçimi
için gereken asgari bilgiler korunurken kişisel alan erişimini gerekçelendir. Park tasarımında gönderilmemiş kullanıcı değişikliği, sahiplik
ve yeniden gönderme koruması korunsun. … Pilota henüz uygulama."

---

## 1. Herkese açık seçim asgarisi (M13 sütun hakkı) ve gerekçesi

Giriş yapmış her ERP kullanıcısı (modül yetkisinden bağımsız) yalnız şunları doğrudan okuyabilir:

| Tablo | Alan | Neden gerekli (istemci yolu — kod okuması) | Kişisel mi |
|---|---|---|---|
| cariler | id, unvan, kod, tip | Müşteri / tedarikçi / personel seçimi (005 cari seçici), sipariş / teklif / fiş başlığı | **unvan**: şahıs carisi ve personelde kişinin adıdır — seçim için kaçınılmaz (kullanıcı kararı "unvan okunabilsin") |
| cariler | pasif | Pasif cari seçimde gizlenir (958) | hayır |
| cariler | para_birimi, fiyat_grubu | Sipariş / teklif formunda fiyat önerisi ve para birimi | hayır |
| cariler | surum | Sürüm koşullu yazma (025 / 040) | hayır |
| cariler | barkod_kodu | Personel kartı okutma (280 / 285 atölye) | hayır (kart kodu) |
| cariler | bagli_prosesler | Personel → proses bağlama (280, 310 üretim kartında personel seçimi) | hayır |
| cariler.ek | fiyatGrubuId, altTip, resmiUnvan, ulke, __yz | 005 seçici unvanın yanında resmi unvanı ve ülkeyi gösterir; __yz yazım kimliği (040 yanıt kaybı) | **resmiUnvan** şahıs carisinde kişinin tam adı olabilir (çıkarım; ölçülmedi). Seçim asgarisinde bırakıldı çünkü 005 ve 239 arama bununla eşleşir. Daraltılması ayrı karar (K-249-1) |
| siparisler | id, siparis_no, tip, cari_id, durum, tarih, teslim_tarihi, ambalaj, olusturuldu, surum | Sipariş seçimi (üretim, sevk, koli, planlama) | hayır |
| siparisler | [S-4] defter_tercihi, kayit_para_birimi, kayit_kurlari | Teslim / sevk / fiş yükü bunları taşır | hayır |

**Gizli kalanlar (Cari görüntüleme ister):** telefon, vergi_no, adres, resim ve ek'teki whatsapp, iban, eposta, tckn, vergiDairesi, il, ilçe,
notlar, şubeler, e-fatura bilgisi, diğer bütün ek anahtarları. **Sipariş görüntüleme ister:** musteri_kodu, not_metni, ek (yazım kimliği hariç).
Görmeyen kullanıcı bu alanları değiştiremez: M1301 (cari), M1302 (sipariş), 42501.

Bilinen yan etki (kod okuması): 005 cari seçicide telefon / WhatsApp ile arama, Cari görüntülemesi olmayan kullanıcıda artık eşleşmez (alan gelmez).

## 2. S-1 … S-8 — modül, alan, işlem

Numaralar `stok-v2/model2/M13-okuma-yetkisi.sql` başlığındakiyle aynı. "Görüntüleme" = `tanimlar.kullanicilar[].yetkiler.<modül>.goruntuleme`.
Yönetici, JWT'siz bakım bağlantısı ve service_role süzülmez.

| No | Modül yetkisi (görüntüleme) | Okuyabildiği alanlar (asgariye EK) | Hangi işlem / ekran için | Gerekçe |
|---|---|---|---|---|
| S-1 | Fişler | cariler: telefon, vergi_no, adres; ek{vergiDairesi, tckn, il, ilce, eposta, efaturaMukellef, efaturaEtiket} | Fatura / irsaliye basımı ve e-fatura alıcı bilgisi (277, 080) | Fatura yasal olarak alıcının vergi kimliği ve adresini taşır; Fişler yetkilisi faturayı zaten görür. Whatsapp, iban, notlar, şubeler, resim YOK |
| S-2 | Stok | cariler: adres; ek{subeler} | Sevk / irsaliye teslim adresi (159 sevk, 239 sevkiyat merkezi) | Sevk eden teslim adresini bilmek zorunda; telefon, vergi no, kimlik YOK |
| S-3 | Üretim veya Sipariş | cariler: resim | Personel fotoğrafı (280 / 285 / 300 üretim paneli), firma logosu (330 sipariş) | Görsel tanıma; iletişim / kimlik bilgisi YOK |
| S-4 | (herkes) | siparisler: defter_tercihi, kayit_para_birimi, kayit_kurlari | Teslim / sevk / fiş yükü | Kişisel değil; yükten çıkarılırsa sevk / teslim yazması eksik kalır |
| S-5 | Sipariş, Üretim, Stok veya Fişler | siparis_kalemleri satırları (fiyat alanları M7b2 kuralıyla ayrıca gizli) | Üretim planlama, rezervasyon / sevk, fatura satırı | Bu dört modül sipariş kalemini işlemeden işini yapamaz; fiyat gizliliği değişmedi |
| S-6 | Cari, Muhasebe veya Fişler; üretime bağlı satırda + Üretim; siparişe bağlı satırda + Sipariş veya Stok | car_hareket satırları (tutar maskesi M7b1 aynen) | Fason / üretim hareketi (üretim kartı), sipariş avansı / sevk hareketi | Satırın konusu olan modülün sahibi kendi işinin hareketini görür; başka carilerin hareketleri görünmez |
| S-7 | stk_fis para ailesi: Cari, Muhasebe veya Fişler; Satış türü ya da siparişe bağlı → + Sipariş; üretime bağlı → + Üretim. Stok ailesi: herhangi bir modül görüntüleme | stk_fis başlık satırı (tutar maskesi aynen) | Fiş listesi, sipariş / üretim kartındaki fiş bağlantıları | Para fişinin varlığı (no, tarih, yön) mali bilgidir; yalnız ilgili modüle |
| S-8 | Cari / Muhasebe / Fişler görmeyen | fis_listesi_oku içinde cari hareketleri yalnız {id, cari_id, fis_id, iptal, siparis_no, uretim_id}; kasa hareketleri yalnız {id, iptal} | Stok / üretim kullanıcısının fiş listesi (iptal durumu, bağlantı) | Fişin bağlantısını kurmaya yeter; tutar, açıklama, kasa adı gelmez |

Ölçüm (19 Aralık, yerel): `k1-okuma-m13.js` gerçek PostgREST 195/195 (M13'süz ters kontrol 72/195); ekran `k1-ekran.js` 68 UYGUN / 1 BULGU
(BULGU = §3'teki park). Yeni izin anahtarı açılmadı.

## 3. Park kaydını küçültme — tasarım değerlendirmesi (KOD YOK)

### 3.1 Bugünkü durum (kod okuması 049:396-450, 025:243-270; ölçüm k1-ekran B4-park)

- Kullanıcı değişince önceki kullanıcının gönderilmemiş demeti park edilir: defter (`bekleyen:yazma`, `bekleyen:kayitlar`, `bekleyen:inceleme`,
  `bekleyen:ucusta`, `bekleyen:yazim` …) localStorage'da `bekleyen:park@<firma>/<sahip>#<damga>` kaydına, içerik ise IndexedDB'de
  `<anahtar>@park:<sahip>#<damga>` anahtarına kopyalanır.
- **İçerik kopyası TABLONUN TAMAMIDIR**: `cari:data` parkı, deftere düşen tek kaydın değil, o cihazdaki bütün cari listesinin kopyasıdır
  (kişisel alanlar dahil, sahibi Cari görüntüleme yetkiliyse). Defter yalnız "hangi kimlik yaz / sil" bilgisini tutar
  (`{tablo: {ana: {id: "yaz"|"sil"}, cocuk: …}}`), hangi ALANIN değiştiğini tutmaz.
- **Uygulama içinde başka oturum okumaz / göndermez (ölçüldü):** geri koyma yalnız `_demetParkOnEki(firma, şimdiki kullanıcı)` önekini arar;
  gönderim kapısı (`bekleyenGonderimKapaliMi`) sahiplik onaylanmadan defteri göndermez; B1-Y ölçümü: Yönetici girişinde başkasının reddedilmiş
  yazması gitmedi.
- **Cihaz deposunda okunabilir (ölçüldü, B4-park BULGU):** aynı tarayıcı profilinde geliştirici araçlarıyla başka kullanıcı park içeriğini
  okuyabilir. Tarayıcı deposu kullanıcılar arasında güvenlik sınırı değildir; istemci kodu tek başına bunu kapatamaz.

### 3.2 Korunacak üç şey (değişmez)

1. **Gönderilmemiş değişiklik**: hiçbir kayıt düşmez (Jut v1.556); park yarıda kalırsa kayıt iki yerde olur, hiç olmayan yerde olmaz.
2. **Sahiplik**: park yalnız sahibinin oturumunda geri konur ve gönderilir; "oturumsuz" ve "sahipsiz" kuralları (049 `bekleyenSahiplikKarari`) aynen.
3. **Yeniden gönderme koruması**: geri konan kayıt BEKLENEN SÜRÜMLE gider (944 `parkSurumleriniUygula`); sunucu arada değiştiyse yazma tutmaz,
   yazım kimliği (040) kendi kayıp yanıtını tanır, değilse "inceleme"; sunucu değeri ezilmez.

### 3.3 Seçenekler

| | Ne saklanır | Artı | Eksi / risk |
|---|---|---|---|
| A (bugün) | Bütün tablo kopyası | Basit, ölçülmüş | Bekleyen olmayan yüzlerce satır ve kişisel alanları cihazda kalır |
| **B (öneri — seçim)** | Yalnız defterdeki kimliklerin satırı: `{id, t: yaz|sil, beklenenSurum, yazimKimligi, alanlar: {değişen alan: yeni değer}, onceki: {aynı alanların sunucuda bilinen değeri}}`; yeni kayıt (`eklenen`) tam satır; silmede `{id, beklenenSurum, unvan / no}` | Kişisel veri yalnız sahibinin KENDİ değiştirdiği alanlar kadar kalır; başka satır yok. Çakışma bilgisi (önceki / yeni) inceleme ekranına yeter | Değişen alan, yazma düştüğü ANDA hesaplanmalı (025 `bekleyenKayitEkle` o anda `_sonHal` tabanını biliyor); park anında taban yok. Defter biçimi değişir (geri uyumlu olmalı) |
| C | B + parkı sahibinin açık anahtarıyla şifreleme (WebCrypto; gizli anahtar sunucuda, yalnız sahibine RPC ile) | Cihazdaki başka kullanıcı geliştirici araçlarıyla da okuyamaz | Yeni sunucu tablosu + RPC + anahtar yaşam döngüsü; ayrı paket ve ayrı karar. Sahip anahtarını kaybederse park açılamaz → Jut ile çelişebilir |
| D | Yalnız bekleyen kimliklerin TAM satırı | B'den basit, alan hesabı yok | Değiştirilmemiş kişisel alanlar yine kalır (bir satırla sınırlı) |

**Öneri (seçim): B**, C ayrı karar maddesi (K-249-3). B'nin gerekçesi: "tam cari satırı yerine yalnız değişen alan + çakışma bilgisi"
kullanıcı isteğiyle birebir; geri koymada eşdeğer sonuç verir — sunucu satırı `beklenenSurum`'daysa (aradan değişmemişse) sunucu satırı + değişen
alanlar = bugünkü tam yerel satır; değişmişse bugünkü gibi koşullu yazma tutmaz ve kayıt incelemeye düşer (yeni bir çakışma sistemi kurulmaz,
944 kuralı aynen).

### 3.4 B'nin akışı (tasarım)

1. **Yazma düştüğünde** (025 `bekleyenKayitEkle`): `guncellenen` satırı `_sonHal[tablo]`'daki taban JSON'uyla karşılaştırılır; değişen üst
   alan adları ve (ek için) değişen ek anahtarları deftere `{t: "yaz", alanlar: [...]}` olarak eklenir. Eski biçim (`"yaz"` dizgesi) "alan listesi
   bilinmiyor" sayılır → o kimlik için TAM satır saklanır (veri düşmez).
2. **Park anında** (049 `_demetiParkEt`): her içerik anahtarı için tablo kopyası yerine yalnız defterdeki kimlikler; alan listesi bilinenler
   için `{alanlar: yeni değerler, onceki: taban değerleri}`, bilinmeyenler için tam satır. Çocuk tablo (`cocuk`) aynı kural. Tanımlar (tanimlar:data)
   bugünkü gibi canlıda kalır (ayrı kural, değişmez).
3. **Geri koymada** (049 `_parkiGeriKoy`): canlı içerik sunucudan yeni okunmuş olur (090 açılışı); parktaki kimliklerin satırı sunucu satırı +
   değişen alanlar olarak kurulur, defter geri konur, `parkSurumleriniUygula` beklenen sürümü yerleştirir → olağan gönderim. Sunucuda satır yoksa
   (silinmiş) ya da alan listesi bilinmiyorsa kayıt doğrudan "inceleme"ye alınır, otomatik yazılmaz.
4. **Başka oturum**: önek kuralı ve gönderim kapısı aynen; park içeriği başka kullanıcının oturumunda açılmaz, birleştirilmez, gönderilmez.

Sınama planı (uygulanırsa): 944 K18 / K-E4-1 park dönüşü ölçümleri (12/14 önce-sonra, farklı alan, yetki kapalı, yanıt kaybı) B biçimiyle aynı
sonucu vermeli; B4-park ölçümü "başka kullanıcının park kaydında yalnız onun değiştirdiği alan var, başka satır yok" olmalı; eski biçim park geri
konunca kayıp yok.

### 3.5 Mevcut park kayıtları nasıl korunur (sessiz silme YOK)

- Eski biçim (`surum: 2`, tam tablo) kayıtlar **olduğu gibi kalır**. Başka kullanıcının oturumunda okunmaz, dönüştürülmez, küçültülmez,
  silinmez (dönüştürme sahibinin verisini sahibi yokken yeniden yazmak olur; hata riski Jut'a aykırı).
- Sahibi döndüğünde bugünkü `_parkiGeriKoy` aynen çalışır (tam kopya geri konur, ardından park içeriği silinir — bu bugünkü davranıştır, sahibinin
  oturumunda ve içerik canlıya taşındıktan SONRA). Yeni biçim yalnız bundan sonraki parklara uygulanır.
- Sahibi hiç dönmeyen eski parklar için yalnız GÖRÜNÜRLÜK önerilir (seçim): Yönetici ekranında "bu cihazda N eski biçim park kaydı — sahip,
  tarih, tablo adları" (içerik gösterilmez). Silme / dışa aktarma ancak açık kullanıcı onayıyla ve ayrı karar (K-249-2).

## 4. stk_hareket — kapsam dışı gerekçesi ve yetkisiz okunabilen alanlar

**Neden M13 dışında:** model 2'de eski stok tablosu; yazma `aa_stk2_eski_yol_koru` tetiğiyle kapalı (M2003 "Eski stok yolu kapalı: açık dönem
D1 …"); temiz kurulumda (k1s_son) ve pilot eşleniğinde (k26_k1) **0 satır** (ölçüldü). Yeni stok hareketleri `stk2_hareket`'e yazılır. Bu yüzden
M13 cari / sipariş / fiş / kasa ile sınırlandı (seçim).

**Yetkisiz okunabilen (ölçüldü, yerel rol taklidi — ERP kullanıcı listesinde olmayan authenticated, k1e_olcum kopyasına replica kipinde eklenmiş
sentetik satır):** politika `stk_okuma` (SELECT, permissive, `true`); sütun hakkı 22 sütunun 21'i:

- okunur (21): id, fis_id, varyant_id, urun_id, miktar, kaynak, tarih, **siparis_id**, **siparis_no**, kalem_id, **cari_id**, uretim_id,
  rezervasyon_siparis_id, fazla_gonderim, **aciklama**, **ek** (serbest jsonb — sentetik satırda `cariAd`, `birimFiyat` okundu), iptal,
  iptal_zamani, gecmis_siparis_id, gecmis_kalem_id, bag_cozum_zamani.
- kapalı: `iptal_eden` (42501).
- Görünümler: `stk_stok` 3 satır döndü; `stk_eski_hareketler_g` satır döndürmedi; `fis_listesi` 42501 (stk_fis kuralı); `yetki_var_mi`
  doğrudan çağrı izin yok.
- İstemci `ek`'e `semaDisiHam(h, STOK_HAREKET_SUTUNLARI)` ile şema dışı her alanı yazar (kod okuması); gerçek verideki içerik **ölçülmedi**.

**Risk:** tablo boş kaldıkça açık veri yok; eski canlıdan veri taşınırsa (ayrı karar) aciklama / cari / fiyat içerebilir. O durumda öneri (seçim):
taşıma öncesi aynı M13 kalıbıyla `stk_okuma`'yı Stok / Üretim / Sipariş görüntülemeye bağlamak, `ek`'i ayrıca süzmek. **stk2_hareket** (yeni model)
her girişli kullanıcıya açık (politika `m1_okuma true`); fiyat / cari sütunu yok — stok miktarı ve konum bilgisi herkese görünür (bilinen, seçim
olarak duruyor).

## 5. Hızlı cari ekleme — AYRI KARAR MADDESİ (K-249-4)

Bulgu (K-1 #28, pilotta gözlendi): cari yetkisi olmayan, stok kaydetme yetkili kullanıcı (depo) yalnız unvan + tip ile hızlı cari ekleyebildi
(b3a2 tasarımı, kısmi koruma). M12 / M13 bunu **değiştirmedi**; "geçti" sayılmaz, açık yetki bulgusu olarak durur. Seçenekler (karar kullanıcıda):
(a) hızlı cari ekleme Cari ekleme yetkisi istesin; (b) b3a2 gibi dar ekleme sürsün ama kayıt "onay bekliyor" işaretiyle açılsın; (c) bugünkü
hâl bilinçli kabul. Kod yazılmadı.

## 6. M12 + M13 sonrası beklenen hak envanteri

Dosyalar (uygulama dalı, P-2 biçimi, 1355 satır):

| Dosya | sha256 | Kullanım |
|---|---|---|
| `stok-v2/pilot/p2-hak-beklenen-1.744.961-m12-m13.txt` | `76f3bfaf…` | PG 16 / MAINTAIN'siz karşılaştırma |
| `stok-v2/pilot/p2-hak-beklenen-1.744.961-m12-m13-pg17.txt` | `3aad7f15…` | Pilot (PG 17, P-3a uygulanmış: `bakim … authenticated=0`) |

Doğrulama (ölçüldü): (1) taze kur.sh (k1s_son, M12 + M13 dahil) P-2 çıktısı = 959 eşleniği (k26_k1) + M12 + M13 uygulanmış kopyanın çıktısı —
**0 fark**; (2) k26_k1 = 959 beklenen — 0 fark. 959 beklenene göre fark **51 satır, yalnız amaçlananlar**: cariler / siparisler authenticated
tablo SELECT kalkar (`SIUD-RG` → `-IUD-RG`), cariler 10 / siparisler 13 sütun SELECT hakkı; `cariler_oku`, `siparisler_oku`, `m13__gorur`
authenticated çalıştırır, m12_* ve öteki m13_* işlevleri authenticated çalıştıramaz; 6 `m13_okuma` RESTRICTIVE politika; özet parmak izi
`7c26f4b1…` → `4c600255…`, işlev 649 → 663.

**P-3a sırası (bulgu):** P-3a pilotta 18 Aralık'ta uygulandı (§248 2.5). Betiğin K2 koruması public işlev izini `7c26f4b1…` / 649 işlev
bekler; M12 + M13'ten sonra yeniden çalıştırılırsa DUR der (hiçbir şey değişmez — güvenli). Yani P-3a M12 / M13'ten ÖNCE kalır, sonra yeniden
koşulmaz; M12 + M13 sonrası doğrulama P-3 (salt okuma) ile bu yeni pg17 beklenen dosyasına göre yapılır.

## 7. İstemci 1.744.962 — kalan üç erken başarı iletisi

092 `koliSil` ("Koli silindi"), 152 `updateKategori` ("Kategori güncellendi"), 326 `kopyala` ("… olarak kopyalandı") artık sunucu sonucunu
bekler (`yazimSonucIletisi`): ret → "SUNUCUYA KAYDEDİLMEDİ" + inceleme; gönderilemeyen → "kaydedilmiş SAYILMAZ"; değişiklik ekranda kalır (kopya
hemen açılır). Sınama: `test/birim-erken-basari.js` (gerçek işleyici kaynaktan kesilir; kabul / ret / bekliyor) tamam; ters denetim — eski kodla
9 ✗. Derleme (yap.sh) temiz; birim-m13-okuma, birim-yazim-kimligi, birim-yetki-reddi-kalici tamam; paket yükleme sınaması geçti. Bu üç yolu kapsayan
tarayıcı senaryosu yok (grep); tam regresyon kullanıcı isteğiyle TEKRARLANMADI. Pilot istemci kopyası
`stok-v2/pilot/istemci/atolye-erp-v1.744.962.html` (`cd5802e4…`; 961 yerine).

## 8. Açık karar maddeleri

| No | Konu | Seçenekler |
|---|---|---|
| K-249-1 | cariler.ek.resmiUnvan seçim asgarisinde kalsın mı | kalsın (bugün) / Cari görüntülemeye alınsın (005 / 239 aramada resmi unvan eşleşmez) |
| K-249-2 | Sahibi dönmeyen eski biçim park kayıtları | yalnız Yönetici görünürlüğü (öneri) / açık onaylı dışa aktar + sil / dokunma |
| K-249-3 | Park şifreleme (seçenek C) | şimdi değil (öneri) / ayrı paket |
| K-249-4 | Hızlı cari ekleme | (a) Cari ekleme yetkisi / (b) onay bekleyen kayıt / (c) bilinçli kabul |
| K-249-5 | Park küçültme (seçenek B) uygulansın mı | **yerelde uygulandı (1.744.963, §9)** — pilota geçiş ayrı onay |
| K-249-6 | Reddedilen liste değişikliği (koli / teklif) aynı listedeki sonraki kabul edilen yazmayla birlikte gidiyor (§9.5, ölçüldü) | **yerelde düzeltildi (1.744.964, §10)** — pilota geçiş ayrı onay |
| K-249-7 | Çöp kaydı yazması 403 (`cop` upsert, §10.4; nedeni ölçüldü) | **KARAR (kullanıcı, 19 Aralık): yalnız çöp için dar sunucu işlevi** → M14 + 1.744.965, §11 (yalnız yerel; pilota uygulanmadı) |
| — | S-1 … S-8 | onay / değişiklik |

## 9. Park B uygulaması — 1.744.963 (19 Aralık; YALNIZ YEREL, pilota UYGULANMADI)

Kullanıcı: "Park B'yi yalnız yerelde uygula ve hedefli testlerle ölç … Alan farkını, değiştirilmeden önceki güvenilir sunucu kopyasına göre hesapla.
Bu kopya yoksa tahminle alan çıkarma; kaydı koruyup incelemeye al … Eski park kayıtlarına dokunma. Yönetici ekranı ve şifreleme bu turun dışında
kalsın … Pilota hiçbir şey uygulama." Yönetici ekranı (K-249-2) ve şifreleme (K-249-3) YAPILMADI.

### 9.1 Güvenilir sunucu tabanı (025, 040, 032)
- Yazma düştüğü anda (040 `_yazmaOnKaydi`, `_yazmaDustu`) defterdeki her "yaz" kimliği için `bekleyen:taban[tablo][id]`:
  `{b, s}` = beklenen sürüm + değiştirilmeden önceki sunucu satırı (bellek yedeği `_sonHal`; sürüm `surumleriYukle`'nin sunucudan okuduğu).
  Satır tabanda yok ve sürüm haritasında yok → `{yeni:1}`; ikisinden biri eksik → `{bilinmiyor:1}`. **Tahmin yok.**
- Aynı kimlik sonraki düşen yazmalarda: aynı `b` ile var olan `{b,s}` korunur (ilk değişiklikten önceki taban kaybolmaz).
- Defterden düşen kimliğin tabanı budanır; anahtar firmaya özel (032).

### 9.2 Park biçimi (049)
- Defter ayrıntılıysa (090 `yereliBulutlaBirlestir` ile AYNI koşul) tablo içeriği yerine `{__parkFark:1, tablo, kayitlar}`; her kimlik:
  `sil` · `yok` (yerelde satır yok) · `yeni` (tam satır — sunucuda hiç yok) · `fark` (`b`, değişen alanlar, açıkça silinen alanlar, önceki değerler)
  · `tam` (taban bilinmiyor → satır korunur). Ayrıntısız defter / tanımlar → bugünkü tam kopya.
- Park kaydı `surum:3` + `fark: [anahtarlar]`; fark yoksa `surum:2` (bugünkü). Sunucu tabanı park EDİLMEZ, parkta silinir (önceki kullanıcının
  tam sunucu satırları cihazda başka oturuma kalmaz; farkın ihtiyacı olan önceki değerler parkta).
- Ürünler: görsel alanları farka hiç girmez (yerel kopya `gorselleriAyir` ile görselsiz; aksi hâlde geri koymada sunucu görseli "" olurdu).

### 9.3 Geri koyma (049, 090)
- Sahibin oturumunda: fark içeriği `bekleyen:parkFark`a birleşir (var olan girdi ezilmez; yalnız `yok` gerçek girdiyle değişir). Defter ve yazım
  kaydı bugünkü gibi geri konur (aynı yazım kimliği → yanıtı kaybolan istek kendi yazmamız olarak tanınır).
- Açılışta bulut okunduktan sonra (`yerelKazansin`) her girdi GÜNCEL sunucu satırına uygulanır:
  - `fark`: sunucu sürümü = `b` → taban güvenilir `{b, s: sunucu}`; farklı → `{bilinmiyor}` ve 040'ın olağan yolu (kendi yazma tanıma ya da gerçek
    çakışma → inceleme `SURUM`; ezme yok). Sunucuda satır yok → inceleme `PARK_SATIR_YOK` (fark korunur).
  - `tam` → satır korunur + inceleme `PARK_TABAN_YOK` (gönderilmez; kullanıcı karar verir). `yeni` → satır geri.
- Eski park kayıtları (`surum` 1 / 2) dokunulmadan bugünkü yoldan geri konur (birim testinde bit bit karşılaştırıldı).

### 9.4 Ölçüm (yerel)
- `test/birim-park-fark.js` — 33 ✓ / 0 ✗: birden fazla düzenleme (yanıt kaybı → adres → yenileme → ünvan), açıkça boşaltılan alan ve silinen alan,
  yeni kayıt, silme, tabanı olmayan eski kayıt (inceleme, istek yok), kullanıcı değişimi A → B → A (B A'nın kaydını okumaz / göndermez),
  başka cihazın değişikliği ezilmedi (inceleme), eski park bit bit aynı, ürün görseli korunur (düzeltmesiz kodda 2 ✗ — ters denetim).
- c1'e üçüncü koşullu PATCH: 040 `tabloYaz` kalıcı ret yolunun (v1.744.0 F2) aynı tabloyu yeniden göndermesi; içerik aynı — mevcut davranış.
- İlgili birimler (değişmedi, 0 ✗): bekleyen-sahip 55, bekleyen-kayit 17, yazim-kimligi 29, depo-sahiplik 3, stk2-sahip 8, erken-basari 69,
  m13-okuma 20, yetki-reddi-kalici 17. `./yap.sh` temiz. Tam regresyon koşulmadı (kullanıcı isteği). Park B ekran (B4-park) yeniden ölçülmedi.

### 9.5 Üç ileti — tarayıcı (gerçek-pg-köprü, k26_k1 + M12 + M13 kopyası, Yönetici)
`K1E_YALNIZ=ILETI node test/temiz-kurulum/k1-ekran.js` → `cikti/k1-ekran-ileti.txt`: **7 UYGUN · 0 BULGU**. Koli silme, kategori, teklif kopyalama:
kabul (yazma 1,5 sn geciktirildi → başarı iletisi yanıttan SONRA; DB değişti) ve ret (ölçüm kopyasına geçici KR990 tetikleyicisi — gerçek kural
değil, sonra kaldırıldı): "SUNUCUYA KAYDEDİLMEDİ — sunucu reddetti", başarı iletisi yok, DB aynı.
**Gözlem (K-249-6, düzeltilmedi):** ret önce koşulduğunda, reddedilen liste değişikliği (koli silme / teklif kopyası) aynı listedeki sonraki kabul
edilen yazmayla birlikte sunucuya gitti (DB: iki koli birden silindi; TKL-1001 ve TKL-1002 birlikte yazıldı) — liste farkının tabanı ret sonrası
ilerlemiyor. "Kendiliğinden yeniden gönderilmeyecek" iletisiyle çelişir. Ayrıca Yönetici'nin çöp kaydı yazması (`cop`) 403 aldı (ölçüldü, incelenmedi).

### 9.6 Pilot
Pilota hiçbir şey uygulanmadı. Kurulacak farkta istemci kopyası `stok-v2/pilot/istemci/atolye-erp-v1.744.963.html` (`90e4fbd0…`, uygulama dalı);
sunucu sırası aynı (M12 → M13; Park B sunucu değişikliği istemez).

## 10. K-249-6 düzeltmesi — 1.744.964 (19 Aralık; YALNIZ YEREL, pilota UYGULANMADI)

Kullanıcı: "K-249-6'yı yerelde düzelt. Kalıcı reddedilen değişiklik, aynı listedeki başka bir kayıt başarılı olduğunda gönderilmesin. Kullanıcının
değişikliği kaybolmadan incelemede kalsın; yeniden deneme açık kullanıcı işlemine bağlı olsun … Pilota uygulama; bu aşamada tam regresyonu tekrarlama."

### 10.1 Tasarım
- **Liste v2 (koliler, teklifler, faturalar, görevler, modeller, fiş defteri, mesajlar):** kalıcı ret (KR / 42501) gelince yükteki her kayıt
  `bekleyen:inceleme`ye alınır (`liste: {veri}` değişen / yeni, `{sil:true}` iptal). Sonraki yazmalarda incelemedeki kimlikler yükten çıkarılır;
  başarıda yeni taban bu kimliklerde ESKİ taban kaydını korur → fark yeniden doğmaz. Tablo düzeyinde bekleyen işaret konmaz (açılıştaki "yerel
  esas" birleşimi farkı yeniden kurdururdu). Kullanıcı ekranda kendi değişikliğini görür (açılış ve yoklama, bulut hâlinin üstüne incelemedeki
  hâl), şerit "inceleme" der.
- **Satır tabloları (ör. ürün kategorisi):** satır kimliği taşımayan kalıcı retlerde bu yazmanın ana kayıtları (ve çocukların ebeveyni)
  incelemeye alınır, kalanlar gönderilir. Kayıt defteri incelemedeki satırları korur → açılışta yerel kazanır, dakikalık deneme atlar.
- **Yeniden deneme:** yalnız şeritteki "Yeniden dene" (açık kullanıcı işlemi).
- **Belirsiz ağ hatası** değişmedi: inceleme DEĞİL, bekleyen; aynı yazım kimliği + beklenen sürüm (sunucu kendi yazmasını tanır).
- **Firma değişimi:** incelemedeki kayıt da engeller (liste reddi artık `bekleyen:yazma` bırakmadığı için engel gevşerdi).

### 10.2 Kanıt — eski kod (963) ✗, düzeltme (964) ✓ (ölçüldü)
| Ölçüm | 963 | 964 |
|---|---|---|
| `test/birim-ret-ayrimi.js` — A ret → B kabul (koli), teklif kopyası, yenileme, kullanıcı A→B→A, açık "Yeniden dene", liste ağ hatası, kategori satır yolu, satır ağ hatası (aynı yazım kimliği) | 16 ✗ / 9 ✓ | 25 ✓ / 0 ✗ |
| Tarayıcı `k1-ekran-ret-ayrimi.js` (gerçek-pg-köprü, k26_k1 + M12 + M13 kopyası; geçici KR990 tetikleyicisi ret adımından hemen sonra kaldırılır — yeniden gönderim olursa sunucu KABUL eder) | 6 UYGUN · 8 BULGU (DB: K-R-001 de iptal, TKL-1001 de yazıldı, u3 Yarı Mamul) | 13 UYGUN · 1 BULGU (gözlem, §10.3) |

Çıktılar uygulama dalında `test/temiz-kurulum/cikti/` (`birim-ret-ayrimi*.txt`, `k1-ekran-ret-ayrimi*.txt`).

### 10.3 Gözlem (K-249-6 dışı, düzeltilmedi)
Yönetici aynı sekmede başka kullanıcıdan geri dönünce mali sahiplik kararı görme özeti okunmadan verildiği için demet `<kullanıcı>~CASU` adıyla yeniden
parklanıyor (7b-1 / K22 temkinli yönü). Gönderim yok, DB aynı; sayfa yenilenince inceleme geri geliyor (ölçüldü).

### 10.4 Çöp kaydı 403 nedeni (ölçüldü; düzeltilmedi)
M7-0b1 ve M7b4 `cop.veri` / `cop.silen` doğrudan SELECT hakkını `authenticated`dan kaldırıyor. İstemci çöp kaydını `Prefer: resolution=merge-duplicates`
ile yazıyor → PostgREST `INSERT … ON CONFLICT DO UPDATE SET veri = EXCLUDED.veri, silen = …` üretir → bu sütunlarda SELECT ister → 42501.
`set role authenticated` ile: düz INSERT, `ON CONFLICT DO NOTHING`, `RETURNING id`, DELETE geçiyor; `DO UPDATE SET veri/silen` ve `RETURNING *`
reddediliyor. Rol bazlı → Yönetici'ye özgü değil (çıkarım; yalnız Yönetici ile ölçüldü). Geniş hak açılmadı; seçenekler K-249-7.

### 10.5 Park B yeniden ölçümü ve taban deposu
- Tam k1-ekran takımı (964 paketi): **69 UYGUN · 0 BULGU**; B4-park (961'de BULGU: başka kullanıcının park kaydında kişisel cari bilgisi) artık UYGUN.
- `test/birim-taban-sizinti.js` 10 ✓: kullanıcı değişiminde `bekleyen:taban` silinir, tüm yerel depoda değişmemiş kişisel alan yok, park farkı yalnız
  değişen alan; bekleyen / inceleme varken başka projeye geçiş engelli; gönderimden sonra taban boş. Gözlem: demo geçişi bekleyenle serbest → taban ana
  projenin saklama kutusunda kalır (aynı cihaz, aynı kullanıcı; dönüşte geri gelir).
- Tam regresyon koşulmadı (kullanıcı isteği). RETAYRIM son koşusu firma engeli eklenmeden önceki pakette.

### 10.6 Pilot
Pilota hiçbir şey uygulanmadı. Kurulacak farkta istemci kopyası `stok-v2/pilot/istemci/atolye-erp-v1.744.964.html` (`56f8ae8c…`, uygulama dalı);
sunucu sırası aynı (M12 → M13).

## 11. M14 çöp yazması sunucu işlevi + 1.744.965 (19 Aralık; YALNIZ YEREL, pilota UYGULANMADI) — K-249-7

Kullanıcı: "Yalnız çöp yazmasına özel dar bir sunucu işlevi hazırla. Genel tablo yazma yetkisi veya gizli sütunlara SELECT açma. Kullanıcı ve
silen bilgisi sunucudaki oturumdan alınsın. Kaynak kaydı silme yetkisi doğrulansın; başka kullanıcının çöp kaydı değiştirilemesin. Aynı isteğin
tekrarı ikinci çöp kaydı oluşturmasın. Asıl silme başarılı, çöp kaydı başarısız kalabiliyor mu incele …" Dosyalar uygulama dalında
(`claude/model2-yerel`): `stok-v2/model2/M14-cop-yazma.sql`, `M14-cop-yazma-geri-al.sql`. Ayrıntılı kayıt: DEVAM-NOTU devamı 77.

### 11.1 İnceleme: asıl silme başarılı, çöp kaydı başarısız kalabiliyor mu? — EVET (ölçüldü)
964'e kadar kaynak silmesi (satır DELETE / liste v2 iptali / `uretim_sil`) ve çöp yazması (`POST cop`, merge-duplicates) AYRI istemci istekleri.
Çöp yazması her kullanıcıda 42501 (§10.4) → silme başarılı, çöp kaydı hep kayıp (birim 964 ters: DELETE 204, POST cop 403, çöp 0). Ayrıca M14
öncesi her `authenticated` başkasının çöp satırını PATCH edebiliyordu (gerçek PostgREST ters koşusu E4: 204).

### 11.2 Tasarım
- `cop_niyet` (RLS açık, politika yok; public/anon/authenticated hakkı yok): sahip (auth.uid), kaynak (tablo, kimlik), içerik, md5, yayın, son hata.
- `cop_yaz(p)` SECURITY DEFINER. Oturum / ERP kullanıcısı yoksa 42501. Kayıt başına alt işlem: CP000 bozuk / 2 MB üstü · CP001 kaynak türünün
  modülünde `silme` yok (tür→modül eşlemesi SEÇİM) · CP002 başkasının niyeti ya da var olan çöp kimliği · CP004 aynı kimlik farklı içerik ·
  CP003 kaynağı bu oturumun sildiği kanıtlanamadı (satır tablosu: `silinen_arsiv.silen = auth.uid()`; liste: `iptal_eden` = oturum e-postası;
  tanım / hareket: yalnız yokluk — ZAYIF) · CP005 yayın hatası (başarı değil). Kaynak duruyorsa `bekliyor`.
- Tetik `m14_cop_yayinla`: AFTER DELETE (urunler, cariler, siparisler, uretim), AFTER UPDATE OF iptal (lst_kayit) — silen oturumun bekleyen niyeti
  silmeyle AYNI İŞLEMDE `cop`a yazılır; kullanıcı adı / kimliği `iz_kisi()`den, silinme zamanı sunucu saatinden (istemci değerleri ezilir); yayın
  hatası silmeyi durdurmaz, `son_hata` + sonraki çağrıda CP005 / onarım. Aynı kimlik + md5 tekrarı → `zaten` (ikinci satır yok).
- İstemci 965: yalnız yeni çöp kayıtları `rpc/cop_yaz`; kaynak silmesi niyetin ulaşmasını ≤5 sn bekler, sonra saklı içerikle yeniden sorar; işlev
  yoksa (PGRST202) eski yol.

### 11.3 Hak envanteri farkı (ölçüldü, k1 kopyası, `cikti/k1-cop-m14.txt`)
| nesne | M14 öncesi | M14 sonrası |
|---|---|---|
| `cop` (tablo) | authenticated `awdDxt` (+ anon öntanımlı) | authenticated `dDxt`; anon'dan INSERT/UPDATE alındı |
| `cop` sütun SELECT | id, tur, baslik, surum, olusturma | aynı (veri / silen kapalı kaldı) |
| `cop_niyet` | — | yalnız postgres |
| `cop_yaz` | — | EXECUTE authenticated (+ service_role öntanımlı) |
| `m14__tur/kaynak/kanit/yayinla`, `m14_cop_yayinla` | — | yalnız postgres + service_role |
| tetikler | — | `m14_cop_yayinla` × 5 tablo |
Geri alma: `awdDxt` geri, işlev / tetik / `cop_niyet` yok, yayınlanmış çöp satırları DURUR, bekleyen niyetler kaybolur (sayım sorgusu dosyada);
anon'a INSERT/UPDATE geri VERİLMEZ (bilerek). İki kez kurma aynı envanter.

### 11.4 Ölçüm (yerel)
- Gerçek PostgREST 12.2.3 + yerel HS256 JWT (GoTrue değil): **31 UYGUN · 0 FARKLI**; M14 öncesi ters **4 UYGUN** (E4 bulgu). Gerçek tarayıcı–Auth–JWT
  sınamasının yerine geçmez.
- Birim `test/birim-cop-niyet.js`: 965 **13 ✓**, 964 kodu **11 ✗ / 2 ✓**. İlgili 19 birim 0 ✗; `yap.sh` temiz.
- Park / firma tarayıcı kontrolü (`k1-ekran-park-firma.js`): **964 paketiyle 10 UYGUN · 0 BULGU** — inceleme tek dayanakken engel, öteki projeye
  geçiş reddi, park sonrası serbest geçişte gönderim yok, dönüşte inceleme geri; **965 + M14 aynı 10 UYGUN**. Gözlem: 964'te koli silmesinin
  çöp yazması 403 → `bekleyen:yazma` (firma engelini kendisi tetikler); 965 + M14'te çöp sunucuda, bekleyen 0.

### 11.5 Sınırlar
`cop` DELETE authenticated'a açık (önceden var) · tanım / hareket kanıtı zayıf · TRUNCATE / REFERENCES / TRIGGER öntanımlı ACL (dokunulmadı) ·
`bekliyor` kaydı kaynak silmesi reddedilirse yerel çöp ekranında görünür kalır · üretim silme tetik yolu ve zarf / hareket yolu ÖLÇÜLMEDİ.

### 11.6 Pilot
Pilota hiçbir şey uygulanmadı. Kurulacak farkta sunucu sırası M12 → M13 → M14; istemci `stok-v2/pilot/istemci/atolye-erp-v1.744.965.html`
(`550e16a1…`, uygulama dalı `40156521`). Pilot hak envanteri M14 öncesi ölçülmeli (anon hakları öntanımlıdan farklı olabilir — ölçülmedi).


## 12. M14 2. tur — çöp silme daraltma, kanıt, ölçüm, geri alma güvenliği (19 Aralık; YALNIZ YEREL — pilota UYGULANMADI)

Kullanıcı: "M14'ü pilota uygulamadan önce: 1. Çöp silme yetkisini daralt … 6. Geri alma güvenliğini tamamla … henüz kurulum yapma."
Dosyalar uygulama dalında: `stok-v2/model2/M14-cop-yazma.sql` (2. revizyon), `M14-cop-yazma-geri-al.sql`, istemci 1.744.966.

### 12.1 Çöp silme koşulları (`cop_sil`, seçim)

| Kim | Bekleyen niyet (çöp satırı yok) | Yayınlanmış çöp satırı |
|---|---|---|
| Kayıt sahibi | kendi niyetini iptal eder (`iptal`) | ek hak YOK — aşağıdaki genel koşullar |
| Başka ERP kullanıcısı | CS002 ret | kaynak yeniden duruyor + tür modüllerinde `kaydetme` → geri yükleme; `olusturma` > 90 gün → budama; aksi CS001 |
| Yönetici | (başkasınınki) CS002 | yukarıdakiler + `olusturma` > 30 gün → kalıcı silme; 30 günden yeni → CS001 |
| anon | 401 / hak yok | hak yok |

Doğrudan `DELETE`/`TRUNCATE`/`INSERT`/`UPDATE` cop: anon ve authenticated'dan alındı (REFERENCES, TRIGGER da). Önceden `cop` RLS'siz ve
authenticated `awdDxt` idi → her kullanıcı herkesin çöp satırını silebiliyor/temizleyebiliyordu (ölçüldü). Silinen çöp satırının niyeti
`icerik='{}'`, `cop_silindi` ile kalır; aynı `cop_yaz` tekrarı `zaten` + `copSilindi` döner, satırı geri açmaz.

### 12.2 Kanıt kuralı ("kayıt yok" kanıt değil)

| Kaynak | Kanıt |
|---|---|
| urunler, cariler, siparisler, uretim | satır yok VE son `silinen_arsiv` DELETE izinde silen = oturum uid VE ≤ 24 saat |
| lst_kayit (koli, teklif, model, gorev), stk_hareket, car_hareket, kas_cek | satır duruyor, `iptal`, `iptal_eden` ∈ {oturum e-postası, uid}, `iptal_zamani` ≤ 24 saat |
| tanimlar (tekil) | sonradan kanıt YOK → CP003; yalnız aynı işlemde `m14_cop_tanim_yayinla` tetiği yayınlar |
| stk2_hareket (D1 stok) | `iptal_eden` yok → CP003 |

Kaynak duruyorsa niyet `bekliyor`; kaynak silinince/iptal edilince tetik aynı işlemde yayınlar; yayın hatası CP005 → kaynak işlemi geri alınır.

### 12.3 Tür → modül (seçim)

| Tür | Modül (`silme`) | Kaynak |
|---|---|---|
| urun | stok | urunler |
| cari | cari | cariler |
| siparis | siparis | siparisler |
| uretim | uretim | uretim |
| koli | stok, siparis | lst koliler |
| teklif | siparis, cari | lst teklifler |
| model | uretim, stok | lst modeller |
| gorev | tanimlar, stok, uretim, siparis, cari, fisler, muhasebe | lst gorevler |
| tanim | tanimlar, stok | tanimlar |
| stokHareketi | stok | stk_hareket |
| cariHareketi | cari, muhasebe | car_hareket |
| cek | muhasebe, cari | kas_cek (1. turda eksikti — düzeltildi) |

### 12.4 Ölçüm

Gerçek PostgREST 12.2.3 + yerel HS256 JWT (GoTrue değil): **67 UYGUN · 0 FARKLI**; M14 öncesi ters 4 UYGUN. Üretim silme yetkili/yetkisiz/
tekrar/çöp hatasında geri alma; tanım; fiş iptali ve çek iptali aynı işlemde + geri alma; `cop_sil` koşulları; geri alma ve yeniden kurma.
Birim (istemci 966) 21 ✓ / 0 ✗. Bulgular: fiş defteri kurulu yolda hareket/çek silmesi tam fiş iptali → çöp kaydı üretilmez (çıkarım);
`stk_yaz`/`car_yaz` iptali `kaydetme`, `cop_yaz` `silme` ister (önceden var; düzeltilmedi).

### 12.5 Geri alma

Bekleyen niyet varsa 55000 ile durur, hiçbir şey değişmez. Açık koruma yolu: aynı oturumda
`select set_config('m14.bekleyen_niyet','arsivle',false);` → bekleyenler `m14_cop_niyet_arsiv`e (RLS açık, istemci hakkı yok, silinmez).
Sonra `cop` authenticated'a INSERT/UPDATE/DELETE geri; TRUNCATE/REFERENCES/TRIGGER geri verilmez (seçim). 965/966 M14'süz: işlev 404 →
eski yol; çöp yazması 42501 → kalıcı ret/inceleme (M14 öncesi davranış); çöpten silme eski DELETE ile çalışır.

### 12.6 Pilot (kurulum yok)

Salt okur `stok-v2/pilot/m14-hak-okuma-salt-okur.sql`; beklenen `m14-hak-beklenen-oncesi.txt` (şimdi), `-sonrasi.txt` (M14 sonrası),
`-geri-al.txt`. Kalan, M14 dışı: `cek_gorselleri`, `eski_gorevler`, `eski_modeller`, `onaylar` RLS'siz, authenticated'da DELETE + TRUNCATE
(ayrı karar). İstemci `stok-v2/pilot/istemci/atolye-erp-v1.744.966.html` (`cdffcbba…`).

## 13. M14 3. tur + istemci 1.744.967 (19 Aralık; YALNIZ YEREL — pilota UYGULANMADI, kurulum YAPILMADI)

Kullanıcı: "Önce kullanılan deponun adresini ve dosyaların sabit commit'ini doğrula. Pilot bağlantısını `pebqvacukggzgbdpnpab` olarak açıkça
belirterek salt okunur hak kontrolünü adım adım ver. … M14 kurulmadan önce şu noktaları tamamla: … Diğer dört tablodaki açık DELETE/TRUNCATE
haklarını ayrı kaydet. Kullanılan tablolar mı, eski ve boş tablolar mı belirle; kapsamlı yeni geliştirme başlatmadan kullanıma geçiş kararına sun."

### 13.1 Depo ve sabit commit

Uygulama deposu bu depo (GitHub `…/atolye`), dal `claude/model2-yerel`. 2. turun commit'i `37f845a9` GitHub'da var ve uzak dal
ucu yerelle aynıydı (ölçüldü, `gh api` REST). Oturum kapsamında adı geçen `…/newdiamond` BOŞ bir depo (409) — dosyalar orada
değil. 3. tur commit'i `ebca296556a190bd4d7bf62fe24bd4e6c2bbb562` (itildi; uzak dal ucu bununla aynı — ls-remote ile ölçüldü); pilot komutları (§13.6) dosyaları o commit'ten `git show` ile alır (çalışma ağacından değil).

### 13.2 Tür → modül tablosunda virgül = VEYA

`yetki_var_mi(moduller[], islem)` listedeki modüllerde döner, İLK eşleşmede `true`: kullanıcının listedeki modüllerden HERHANGİ BİRİNDE
istenen işlem yetkisi varsa geçer (VE değil). 3. tur tablosu (`m14__tur`; işlem `silme`):

| Tür | Modüller (VEYA) | Kaynak | Gerekçe |
|---|---|---|---|
| urun | stok | urunler | 2. tur (değişmedi) |
| cari | cari | cariler | 2. tur |
| siparis | siparis | siparisler | 2. tur |
| uretim | uretim | uretim | 2. tur |
| koli | stok, siparis | lst koliler | 2. tur |
| teklif | siparis, cari | lst teklifler | 2. tur |
| model | uretim, stok | lst modeller | 2. tur |
| gorev | tanimlar, stok, uretim, siparis, cari, fisler, muhasebe | lst gorevler | aşağıda |
| tanim | tanimlar, stok | tanimlar | aşağıda |
| stokHareketi, cariHareketi, cek, kasaHareketi, bankaHareketi | **stok, fisler, siparis, uretim, cari, muhasebe** (FIS-6) | stk_hareket / car_hareket / kas_cek / kas_hareket | fiş iptaliyle AYNI liste (kullanıcı kararı 27 Kasım) |
| kasa, banka (YENİ) | muhasebe | kas_hesap (pasif) | istemci 205 `hesapSil` |

**`gorev` geniş listesinin gerekçesi (zayıf — karar kullanıcıda):** istemci kuralı "yalnız görevi veren kişi ya da Yönetici"
(`src/370-gorevler.jsx:168–169`); bu kişiye bağlı bir kural, modül yetkisi değil. Sunucuda `lst_yaz` görev listesinde hiçbir modül denetimi
yapmıyor; çöp tarafında 7 modülün VEYA'sı "görevi silebilen herkes çöp kaydını da yazabilsin" eşdeğerini kurmak için seçildi (seçim). Güçlü bir
dayanağı yok: kişiye bağlı kural sunucuda yok. Seçenekler: (a) olduğu gibi bırak (açık bulgu olarak), (b) çöpte ve `lst_yaz`'da "veren = oturum
veya Yönetici" — yeni geliştirme, başlatılmadı.

**`tanim` listesinin gerekçesi:** istemci `src/158`:281 `tanimSilYetki = tanimlar silme || stok silme` — çöp eşlemesi bununla AYNI. Ancak
kaynak kuralı öğe bazında (renk vb. → stok kaydetme / tanimlar düzenleme; cari tipleri → cari kaydetme; gider kartı → muhasebe kaydetme) ve
çöp kaydını `src/100-app.jsx:1660–1672` `tanimSilinenleriCopeAt` HER tanım öğesi için üretir. Sonuç: yalnız muhasebe yetkili kullanıcı gider
kartını kaldırabilir ama çöp kaydı CP001 ile reddedilir (kayıt incelemede kalır). Sessizce genişletilmedi (§13.3).

### 13.3 İptal yetkisi ile çöp yetkisi tutarsızlığı — giderildi (daraltarak)

2. turda `stk_yaz` / `car_yaz` iptali 7 modülün birinde, `kas_yaz` iptali ve hesap pasifleştirme muhasebe/fisler/cari'nin birinde **kaydetme**
ile geçiyordu; çöp kaydı `silme` istiyordu. Çöp yetkisi GENİŞLETİLMEDİ; bunun yerine yeni `m14_silme_kapisi` (BEFORE UPDATE) kaynak tarafı
daraltıldı: stk_hareket / car_hareket / kas_hareket / kas_cek satırının iptale geçişi FIS-6'nın birinde **silme**, kas_hesap pasife geçişi
**muhasebe silme** ister. Kapı oturumsuz (bakım) çağrıya ve fişi ZATEN iptal edilmiş satıra karışmaz (fiş iptali kendi denetler). İstemci bu
yollara silme yetkisi olmayanı zaten göndermiyordu (152 / 205 / 094 onay sistemine düşürür) — yani normal kullanımda davranış değişmez (çıkarım,
ekran ölçümü yok). Ölçüm: car_yaz iptali kaydetmeli kullanıcıda ret, hareket iptal edilmez (G8). `stk_yaz` iptali: elde stok hareketi örneği
yok → **ölçülmedi**. Not: car_hareket / kas_hareket fiş dışı yazmada KR009 (`fis_satir_koru`) alfabetik sırada önce tetiklenir.

**Kalan tutarsızlıklar (düzeltilmedi; sessiz genişletme yok — kullanıcı kararı):**

| Alan | Kaynak tarafı (sunucu) | Çöp tarafı | Durum |
|---|---|---|---|
| Satır tabloları (urunler / cariler / siparisler / uretim) | b3a: 7 modülün birinde kaydetme / düzenleme / silme; RLS ALL true | ilgili modülde silme | sunucu çöpten GEVŞEK; silme yetkisi olmayan kaynağı silebilir, çöp kaydı CP001 → incelemede |
| Liste (`lst_yaz`: koli / teklif / model / gorev) | modül denetimi YOK | türe göre silme | aynı |
| tanim | öğe bazında kaydetme/düzenleme | tanimlar VEYA stok silme | muhasebe-only gider kaldırma geçer, çöp CP001 |
| gorev | kişi kuralı yalnız istemcide | 7 modül VEYA | zayıf eşleme (§13.2) |

### 13.4 Geri yükleme doğrulaması

Yeni `m14_cop_geri` (RLS açık, istemci hakkı yok) + `m14_cop_geri_izle` tetikleri: kaynak geri geldiğinde (satır INSERT; liste / hareket iptal
→ false; tanım öğesi yeniden belirdi) çöp kaydıyla kimlik + ayırt edici alanlar (`m14__eslesir`) eşleşiyorsa iz yazılır (eden = `auth.uid()`,
zaman). `cop_sil` geri_yukleme yolu ancak: tür geri yüklenebilir + iz çöp kaydından SONRA ve BU oturumca + kaynak şu an duruyor ve hâlâ
eşleşiyor + tür modüllerinde kaydetme. Kaynağın varlığı tek başına yetmez (CS003). Ölçüldü V1–V7 (`k1-cop-m14.js`).

**Önceden var olan bulgu (V5, M14 kaynaklı değil):** fiyat görme/düzenleme yetkisi olmayan kullanıcı (depo) FİYATLI ürünü geri yükleyemez:
`a0_urun_fiyat_gizlilik` gizli fiyatları arşivden (`mg__son_arsiv`) doldurur, ardından `b3a2_urunler` sipariş/muhasebe düzenleme ister →
KR040; çöp kaydı silinmez (CS003). Fiyatsız üründe geri yükleme çalışır.

### 13.5 Diğer dört tablo — DELETE/TRUNCATE (ayrı kayıt; geliştirme BAŞLATILMADI)

Yerel taban (`k26_k1` = pilot durumu, 959 + P-3a) ölçümü: dördünde RLS KAPALI, politika yok, `authenticated` SIUDT (SELECT/INSERT/UPDATE/
DELETE/TRUNCATE), anon yok, 0 satır. TRUNCATE tetiği yok (`b3a_yazma_koru` yalnız deyim düzeyinde I/U/D). PostgREST TRUNCATE gönderemez
(çıkarım) — TRUNCATE yalnız doğrudan SQL bağlantısıyla kullanılabilir.

| Tablo | Kullanım | İstemci yolu | Sunucu başvurusu | Tetikler | Açık |
|---|---|---|---|---|---|
| onaylar | KULLANILIYOR | 075 onay istekleri; tabloYaz tam liste farkı → DELETE satır | 17 SQL dosyası; `veri_sifirla__m11` | b3a_yazma_koru, iz_islem, stk_istemci_koru | herhangi bir modülde yazma yetkili kullanıcı tüm onay isteklerini silebilir |
| cek_gorselleri | KULLANILIYOR | 088 çek görselleri, 045 okuma, 093 yedek | `veri_sifirla__m11` | b3a_yazma_koru, stk_istemci_koru | çek görselleri her oturumlu kullanıcıya OKUNUR ve silinebilir (açık okuma bulgusu) |
| eski_gorevler | istemci ve işlevlerde başvuru YOK | yok | yalnız temel-sema.sql ve p3 geri-al | stk_istemci_koru | eski, boş (yerelde) |
| eski_modeller | istemci ve işlevlerde başvuru YOK | yok | yalnız temel-sema.sql ve p3 geri-al | stk_istemci_koru | eski, boş (yerelde) |

Pilottaki satır sayıları **ölçülmedi** — `stok-v2/pilot/dort-tablo-sayim-salt-okur.sql` ile okunur (§13.6).

**Kullanıma geçiş kararı için seçenekler (karar kullanıcıda; hiçbiri uygulanmadı):**
- eski_gorevler / eski_modeller: pilotta 0 satır çıkarsa authenticated haklarını kaldırma (REVOKE) veya tabloyu kaldırma adayı — küçük, geri
  alınabilir SQL; dolu çıkarsa önce içerik incelemesi.
- onaylar / cek_gorselleri: kullanılıyor; REVOKE istemciyi bozar. Gerekli: RLS + politika tasarımı (onay: sahibi + onaylayıcı; çek görseli:
  muhasebe/cari görme) — yeni geliştirme, BAŞLATILMADI. Ara seçenek: yalnız TRUNCATE'i kaldırmak (istemci kullanmıyor; çıkarım, ölçülmedi).
- Hiçbir şey yapmadan geçiş: dört tablo açık bulgu olarak kabul kaydına yazılır.

### 13.6 Pilot salt okunur hak kontrolü (adım adım; yazma YOK)

Sorgu dosyası bağlantı korumalı: `-v proje=pebqvacukggzgbdpnpab` verilmezse, kullanıcı/sunucu adında proje kimliği yoksa veya
`supabase_admin` rolü yoksa "DUR" yazar ve hata ile çıkar (`ON_ERROR_STOP=0` ile de rc=3 — ölçüldü). Parametresiz `psql` yerel tabana
bağlanırsa sorgu çalışmaz. Parola komuta / dosyaya yazılmaz; psql sorar. Komutlar 248 §2.14'te ve son raporda tek tek.

Beklenen: `m14-hak-beklenen-oncesi.txt` (69 satır) ile fark yalnız ilk satır (`on|surum=17`). Yerelde `service_role` satırları `-------`;
pilotta farklı olabilir (**ölçülmedi**) — her fark DUR'dur ve bildirilir, kendiliğinden kabul edilmez.

### 13.7 M14 kaldırılırsa istemci

Geri alma `cop`'a istemci hakkı GERİ VERMEZ. İstemci 1.744.967 `cop_yaz` / `cop_sil` yoksa (404 / PGRST202 / 42883) eski doğrudan POST/DELETE
yoluna HİÇ dönmez: yazma kalıcı ret (CP-YOK / CS-YOK) → inceleme, kart "reddedildi", ileti "M14 kurulu değil — yöneticiye bildirin". Eski
istemci (≤ 966) eski DELETE'i dener → 42501 ile durur (çıkarım: hak yok; ≤ 966 tarayıcıda ölçülmedi). Zorunlu sıra: M14 kaldırılacaksa istemci
967 veya sonrası; kurulumda M14 önce, istemci sonra. Bilinen, M14 dışı: M14'süz kaynak silmesi çöp kaydı olmadan gerçekleşir (CE6b; önceden var).

### 13.8 Tarayıcı testi (istemci 967 paketi, gerçek PostgREST)

`test/temiz-kurulum/k1-ekran-cop.js`: **7 UYGUN · 0 BULGU** — CE1 çöpten silme `rpc/cop_sil` (doğrudan cop isteği yok); CE2 sunucu ret
(CS001) → kayıt durur, ileti "SUNUCUDA SİLİNMEDİ", kart "reddedildi" hemen ve yeniden açılışta; CE3 gecikmiş kaynak → "bekliyor", sonra
yayın; CE4 KR990 → "silme-reddedildi"; CE5 bekleyen niyetle geri alma DURDU, temizleyince tamam, cop'ta istemci hakkı yok; CE6a/b M14'süz
404 → eski yol yok. **İlk koşuda bulunan hata (düzeltildi, 077):** reddedilen kalıcı silmede kart çöp listesinden kayboluyor, bekleyen kayıt
defterindeki "sil" yüzünden yeniden açılışta da gizleniyordu; şimdi kart geri konur, "sil" kaydı defterden kaldırılır.

### 13.9 Ölçüm özeti ve açık sınırlar

Sunucu (gerçek PostgREST 12.2.3 + yerel HS256 JWT; GoTrue değil) 81 UYGUN · 0 FARKLI; M14 öncesi ters 4 UYGUN. Birim `birim-cop-niyet`
24 ✓ / 0 ✗ (966 koduyla ters: U7 4/4 ✗); ilgili 17 birim takımı 0 ✗; `./yap.sh` temiz; senaryolar cop-guvenlik, arsiv-goruntu AYNI.
Tarayıcı 7 UYGUN. **Açık:** stk_yaz iptal kapısı ölçülmedi; pilotta service_role satırları ölçülmedi; tam regresyon koşulmadı; yönetim
bağlantısıyla JWT taklidi gerçek GoTrue sınamasının yerine geçmez; §13.3 tablosu ve §13.5 kararları açık.

## 14. M14 4. tur + istemci 1.744.968 (19 Aralık; YALNIZ YEREL — pilota UYGULANMADI, kurulum YAPILMADI)

Kullanıcı: "Pilotun yalnız salt okunur hak ve tablo sayımını alalım … SQL kurulumu çalıştırma. Ardından mevcut silme kapsamını tamamla: Ürün, cari,
sipariş, üretim ve liste kayıtlarında kaynağı silme yetkisi sunucuda doğrulansın. Çöp yazmasını reddetmekle yetinme. Görev silmede herhangi bir
modül yetkisi yerine görevi veren kişi veya Yönetici kuralını uygula. Tanımlarda tek geniş kural yerine, silinen tanım türünün mevcut yetki kuralını
kullan. Yeni daraltılan stok hareketi iptalini geçerli örnekle ölç; yetkili olumlu kontrolü de olsun. M14 kaldırıldığında çöp niyeti başarısızsa
istemci kaynak silmesini göndermesin. Sunucudaki geri almanın korumaları kaldırdığı durum için güvenli bakım/geri dönüş sırasını açıkça belirt.
`onaylar` ve `cek_gorselleri` için kısa erişim tasarımı sun … Eski iki tabloyu silme; bağımlılık kontrolünden sonra gereksiz istemci haklarını
kaldırmayı öner. Yalnız değişen yolları hedefli test et."

Uygulama dalı `claude/model2-yerel`, sabit commit **`5fcc50eb6dab0a41bfa8111314f6f26c45c5f53b`** (depo `…/atolye`).

### 14.1 Düzeltme: §13.3 tablosundaki iki iddia YANLIŞTI

- **Satır tabloları "sunucu çöpten gevşek" DEĞİLDİ.** `urunler`, `cariler`, `siparisler`, `uretim` üzerinde mevcut `silme_koruma` tetiği
  (BEFORE DELETE, `yazma_yetkisi_koruma('stok'|'cari'|'siparis'|'uretim', 'silme')`) kaynak silmesinde ilgili modülde SİLME ister; çöp
  eşlemesiyle aynı modül. Ölçüldü D1–D8 (kaydetmeli kullanıcı: çöp CP001 + DELETE 42501 "Bu işlem için yetkiniz yok (urunler: silme)", kayıt
  duruyor; silmeli kullanıcı: `bekliyor` → DELETE 204 → aynı işlemde çöp 1). 3. turda bu tetik gözden kaçmıştı (yalnız b3a'ya bakılmıştı).
- **"Muhasebe-only gider kaldırma geçer" yanlıştı.** `b3a2_tanimlar` liste öğesi ÇIKARMADA `tanimlar: silme` ister (giderKartlari dahil).
  Ölçüldü D21 (muhasebe silmeli, tanımlar silmesiz: çöp CP001 + PATCH 400 KR040, kart duruyor). 3. turdaki çöp kuralı `["tanimlar","stok"]`
  158:281'den (stk2 depo ekranı) alınmıştı, genel Tanımlar kuralı değildi.

M14 artık bu varsayımları ÖNKOŞUL yapar: dört `silme_koruma` tetiği birebir (`pg_get_triggerdef`) ve kopyalanan altı yetki işlevinin gövde
parmak izi (CR'siz md5: `b3a2_tanimlar`, `tanimlar_kullanici_koruma`, `yazma_yetkisi_koruma`, `b3a2_serbest`, `b3a2_y`, `b3a2_yazar`) tutmazsa
kurulum 55000 ile durur, hiçbir şey değişmez. Pilot salt okur okuması (§14.8) bunları önceden gösterir.

### 14.2 Kaynak silme kapsamı — yeni sunucu kuralları

| Kaynak | Kaynak silme yolu | Sunucu kuralı (4. tur) | Çöp kuralı | Ölçüm |
|---|---|---|---|---|
| urunler / cariler / siparisler / uretim | DELETE (REST), `uretim_sil` | mevcut `silme_koruma`: modülde silme (DEĞİŞMEDİ) | aynı modülde silme | D1–D8 |
| koliler / teklifler / modeller | `lst_yaz` iptal | YENİ: `m14_silme_kapisi` lst_kayit dalı — türün modüllerinde (VEYA) silme; ret 42501 "Koli/Teklif/Model silinemedi" | aynı | D9–D14 |
| gorevler | `lst_yaz` iptal | YENİ: sunucudaki satırın `veri.atayanId` = `iz_kisi().id` VEYA Yönetici (`m14__gorev_veren`); içerikte gönderilen değer kullanılmaz | aynı (`kural: veren`) | D15–D18 |
| tanim (öğe çıkarma) | `tanimlar` PATCH | mevcut b3a2 (DEĞİŞMEDİ) | YENİ: `m14__tanim_yetki` — b3a2 çıkarma dalının aynası (aşağıda) | D19–D22 |
| stok/cari/kasa hareketi, çek, kasa hesabı | fiş yolları / `*_yaz` iptal | 3. tur kapısı (FIS-6 silme; hesap: muhasebe silme) | aynı | §14.3 |

Görev kuralının gerekçesi: istemci (370:168) yalnız veren kişi ya da Yönetici'ye sil düğmesi gösteriyordu; 3. turun "7 modülden biri" eşlemesi
bunu sunucuda karşılamıyordu (D16: yedi modülde SİLME yetkili ama veren olmayan kullanıcı artık CP001 + 42501). Ölçülen olumsuzlar: atanan kişi
içerikte `atayanId`'yi kendisi yazsa da geçmez (D15).

Tanım kuralı (b3a2 çıkarma dalının aynası; `b3a2_serbest()` — JWT yok ya da Yönetici — serbest):

| Tanım alanı | Silme (çöp kaydı, kaynak çıkarma) için |
|---|---|
| renkler, renkKombinasyonlari, hammaddeTipleri, mamulTipleri, bedenler, asortiler, bedenGruplari, prosesler, araProsesler, birimler, fireSebepleri, siparisSezonlari, ozelKodAlanlari, cariTipleri, receteSablonlari, giderKartlari, giderGruplari, genelGiderler | tanimlar: silme |
| fiyatGruplari | tip kuralı (Satış → siparis düzenleme; Alış → muhasebe düzenleme) VE tanimlar: silme |
| raporlar | tanimlar düzenleme ya da kendi kişisel raporu |
| kullanicilar, girisAktifMi | yalnız Yönetici (D22: tanımlar silmeli ve yedi modülde silmeli kullanıcı CP001) |
| bolumler, mesaiAyar | b3a2'de kural yok (B6) — M14 de ek kural koymaz |
| öteki anahtarlar | tanimlar düzenleme |

Geri yükleme (`cop_sil` geri_yukleme yolu) aynı işlevi `ekleme` kipinde kullanır (b3a2 ekleme dalı).

### 14.3 Stok hareketi iptali — geçerli örnekle ölçüm (S1–S6)

Fikstür: üç fiş (`sf-c14-1..3`) ve bağlı hareketler bakım bağlantısıyla (replica) yazıldı; dönem / fiş ayarı ölçüm için tetiksiz değiştirildi
(geçiş önkoşulları ölçümün konusu değil), sonra geri alındı.

| # | Yapılandırma | Kullanıcı / yol | Sonuç | Yorum |
|---|---|---|---|---|
| S1 | **Pilot** (D1 + fiş defteri) | kaydetmeli `stk_yaz` iptal, silmeli `stk_yaz` iptal, fiş silmeli `fis_iptal` | üçü de M14 kapısından ÖNCE ret (M2003 eski stok yolu kapalı / KR009 fişsiz yazma); hareket iptal değil | pilotta kapıya istemci yolu ULAŞMAZ |
| S2 | D0 + fiş defteri | kaydetmeli: `stk_yaz` iptal / `fis_iptal` | KR009 / 42501 | — |
| S3 | D0 + fiş defteri | **stok silmeli** `fis_iptal` + çöp | `bekliyor` → 200, hareket iptal, aynı işlemde çöp 1 | olumlu; kapı fişi zaten iptal edilmiş satırı geçirir |
| S4 | D0 + fiş kuralı kapalı | kaydetmeli `stk_yaz` iptal + çöp | CP001 + 42501 "Stok hareketi silinemedi …" (M14 kapısı) | kapının kendisi |
| S5 | D0 + fiş kuralı kapalı | **stok silmeli** `stk_yaz` iptal + çöp | `bekliyor` → 200, iptal 1, çöp 1 (silen oturumdan) | olumlu |
| S6 | D0 + fiş kuralı kapalı | yalnız FİŞ modülünde silmeli `stk_yaz` iptal | 200, iptal | fiş iptaliyle aynı altı modül |

### 14.4 İstemci 1.744.968 — M14 yoksa kaynak silme gönderilmez

967 M14 yokken yalnız çöp yazmasını durduruyordu; kaynak silmesi gidiyordu (çöp kaydı reddedilmiş, kaynak silinmiş → geri yüklenecek kopya YOK).
968: 040 `copKaynakSilmeKapisi` — çöp kaydı tutulan dokuz kaynak tabloda (urunler, cariler, siparisler, uretim, koliler, teklifler, modeller,
gorevler, tanimlar) silme / iptal / tanım öğesi çıkarma ağa çıkmadan sunucuda `cop_yaz` varlığı bilinmeli:

- var → bugünkü yol (sunucu yetkiyi ayrıca doğrular);
- yok → kalıcı ret **CP-YOK-KAYNAK**: o satırlar incelemeye (K-249-6 yolu), fark belleği geri, kayıt yerinde, ileti "Silme gönderilmedi: sunucuda
  çöp işlevi yok (M14 kurulu değil) …";
- bilinmiyor → bir kez boş `cop_yaz` yoklaması (hiçbir şey yazmaz); ağ hatasında GEÇİCİ hata (bekleyen deftere, sonra yeniden) — bilinmiyor izin
  sayılmaz. 401 varlık kanıtı sayılmaz.

Bağlantı noktaları: 040 `_silinenAnaKayitlariYaz` (DELETE'ten hemen önce; zarf yolu da bundan geçer), 038 `listeV2Gonder` (iptal varsa), 078
`uretimSilGonder`, 030 tanım yazması (tabana göre çıkarılan öğe varsa). **Seçim:** M14 yokken bu tablolarda niyet sonucundan bağımsız TÜM kaynak
silmeleri durur (tek kural; M14'süz aralık bakım penceresidir). Fiş / hareket / çek iptalleri kapsam dışı (fiş yolları; pilot yapılandırmasında
`stk_hareket` istemci yolundan değişmez — S1). Bilinen sınır: tanım tabanı bilinmeyen (ilk yazma) tanım kaydında çıkarma tespit edilemez, kapı
devreye girmez (çıkarım; ölçülmedi).

### 14.5 Güvenli bakım / geri dönüş sırası (geri alma dosyası başlığında da)

> **DÜZELTİLDİ (§15.4):** bu sıra korumayı istemciye (968) bırakıyordu. 968 yalnız kendi silme isteklerini durdurur; M14'süz sunucudaki açığı kapatmaz (eski istemci, başka cihaz, doğrudan API). Geçerli sıra §15.4'tedir; aşağıdaki metin geçmiş kaydı olarak duruyor.

Geri alma 4. tur korumalarını da kaldırır: liste iptal kapısı, görev veren kuralı, tanım eşlemesi, hareket kapısı (R2b ölçüldü: geri almadan sonra
stok kaydetmeli kullanıcının koli iptali 200). `silme_koruma` tetikleri M14'ün değildir, kalır.

1. Bakım penceresi duyurulur; istemci **1.744.968 veya sonrası** yayında kalır (≤ 967'ye DÖNÜLMEZ — 967 M14'süz kaynak silmesini gönderir).
2. Bekleyen niyet sayısı okunur (`m14-hak-okuma` §9); > 0 ise geri alma zaten DURUR — kaynaklar silinene ya da niyetler arşivlenene kadar beklenir
   (arşiv kararı kullanıcıda).
3. Geri alma çalıştırılır, ardından salt okur hak okuması `m14-hak-beklenen-geri-al.txt` ile karşılaştırılır; her fark DUR.
4. M14'süz aralıkta 968 dokuz kaynak tabloda silmeyi DURDURUR (kalıcı ret, inceleme); çöp kaydı açma / çöpten silme de durur (967'den beri).
5. Geri dönüş: önce M14 yeniden kurulur (önkoşullar tutmalı), hak okuması `-sonrasi` ile karşılaştırılır, sonra silme kendiliğinden sürer (istemci
   yeni oturumda işlevi bulur). İncelemedeki satırlar yalnız kullanıcının açık "Yeniden dene"siyle gider.

### 14.6 `onaylar` ve `cek_gorselleri` — kısa erişim tasarımı (SEÇİM; uygulanmadı)

Bugün (yerel = pilot durumu, ölçüldü): ikisinde RLS kapalı, politika yok, `authenticated` SIUDT; yazmada yalnız `b3a_yazma_koru` (herhangi bir
modülde yazma yetkisi) ve sürüm kapısı. Yani her oturumlu ERP kullanıcısı tüm onay isteklerini ve çek görsellerini okuyabilir, değiştirebilir,
silebilir. **Bu açık haklar gözlem olarak kayıtlıdır; düzelmeden günlük kullanıma geçilmez.**

| İşlem | onaylar (istemci: yalnız Yönetici karar verir, 100:5849; sistem varsayılan kapalı, 094) | cek_gorselleri (istemci: 088 çek kartı, 093 yedek) |
|---|---|---|
| Okuma | Yönetici: tümü; diğerleri: yalnız kendi isteği (`veri.kullaniciId` = `iz_kisi().id`) | çeki görebilen: muhasebe görüntüleme VEYA cari görüntüleme (M13 çek okuma kuralıyla eşitlenir — çıkarım, eşitlik ölçülmedi) |
| Ekleme | oturumlu ERP kullanıcısı, onay sistemi açıkken; sunucu `kullaniciId/kullaniciAd/tarih`i oturumdan yazar, `durum` = Bekliyor zorunlu | muhasebe kaydetme; satır kimliği var olan bir çeke ait olmalı |
| Onaylama / reddetme | yalnız Yönetici; yalnız `durum` ve `kararTarihi` değişir, istek içeriği değişmez | (yok) |
| Değiştirme | istek içeriği değişmez (yok) | muhasebe düzenleme (ön/arka yüz yenileme) |
| Silme | Yönetici; isteyen kendi `Bekliyor` isteğini geri çekebilir (seçim — istemcide bugün düğme yok) | muhasebe silme (görsel kaldırma = satır silme) |

Uygulama biçimi (öneri): RLS + politika ya da dar SECURITY DEFINER işlevleri (M14 deseni) + istemcide tam liste farkı yerine kayıt bazlı yazma.
Kısıtlı okumayla tam liste farkı başkasının kaydını silme olarak yorumlamaz (taban da kısıtlı — çıkarım). TRUNCATE iki tabloda da istemciye
gerekmez (PostgREST gönderemez — çıkarım). Kapsamlı geliştirme BAŞLATILMADI.

### 14.7 `eski_gorevler` / `eski_modeller` — bağımlılık kontrolü ve öneri (uygulanmadı; tablo SİLİNMEZ)

Yerel (`k26_k1`, ölçüldü): 0 satır; görünüm/kural 0, dış anahtar 0, public işlev gövdesinde ad geçişi 0, yayın (Realtime) 0; istemci kaynağında
(src, test, betikler) başvuru yok — yalnız `temel-sema.sql`, p3 geri-al listesi ve pilot okuma dosyası. Pilot değerleri `dort-tablo-sayim`
okumasıyla gelir (**ölçülmedi**).

**Öneri (kullanıcı onayı ve pilotta 0 satır + 0 bağımlılık şartıyla):** `revoke all on public.eski_gorevler, public.eski_modeller from anon,
authenticated;` — geri dönüşü önceki ACL'nin aynen geri verilmesi (`grant select, insert, update, delete, truncate … to authenticated`; pilot ACL
okumasındaki değerlerle). Tablo, veri ve tetik kalır. Pilotta satır ya da bağımlılık çıkarsa önce içerik incelemesi; REVOKE önerilmez.

### 14.8 Pilot salt okunur okuma (kurulum YOK)

Okuma dosyalarına iki ek (salt okur): `m14-hak-okuma-salt-okur.sql` §10 önkoşul parmak izleri (dört `silme_koruma` tanımı + altı gövde md5);
`dort-tablo-sayim-salt-okur.sql` eski iki tablonun bağımlılık satırları. Beklenen dosyalar yerel temiz kurulumdan yeniden üretildi: öncesi 79,
sonrası 116, geri-al 78 satır (pilotta tek beklenen fark ilk satır `on|surum=17`). Komutlar 248 §2.15'te; bağlantı `aws-1-eu-west-1.pooler.supabase.com`
(session pooler 5432), parola `-W` ile psql sorar.

### 14.9 Ölçüm özeti ve açık sınırlar

Sunucu (gerçek PostgREST 12.2.3 + yerel HS256 JWT; GoTrue değil): **110 UYGUN · 0 FARKLI** (`cikti/k1-cop-m14.txt`; 3. tur 81 + D 22 + S 6 +
R2b); M14 öncesi ters 4 UYGUN. Birim `birim-cop-niyet` 29 ✓ / 0 ✗ (967 koduyla ters: U12/U13 5 ✗). İlgili 31 birim takımı 0 ✗; `./yap.sh` temiz.
Tarayıcı `k1-ekran-cop.js` 7 UYGUN · 0 BULGU (CE6b: M14 yokken `lst_yaz` 0, koli sunucuda). **Açık:** tam regresyon koşulmadı; pilot ölçülmedi;
yönetim bağlantısıyla JWT taklidi gerçek tarayıcı–GoTrue–PostgREST sınamasının yerine geçmez (ayrı gösterilir); tanım kapısı birimde ölçülmedi
(tarayıcıda da yok — sunucu tarafı D19–D22 ölçüldü); §14.6 tasarımı ve §14.7 önerisi karar bekler; "sipariş/cari okumasının modül izni olmadan açık
olması ve yetkisiz hızlı cari ekleme" önceki bulgular olarak açık kalır.

## 15. M15 onay / çek görseli erişimi + istemci 1.744.969 + bakım engeli (19 Aralık; YALNIZ YEREL — pilota UYGULANMADI, kurulum YAPILMADI)

Kullanıcı: "Pilot okumasını beklerken yalnız iki işi tamamla: 1. 968'in tanım silme kapısını kapat … 2. `onaylar` ve `cek_gorselleri` erişim
tasarımını yerelde uygula. Onaylarda başka kişinin isteğini değiştirme ve kendini Yönetici gibi gösterme reddedilsin. Çek görsellerinde yetki,
bağlı çek kaydı üzerinden doğrulansın; yalnız görsel kimliğini bilmek erişim sağlamasın. Geri dönüş belgesini de düzelt: 968 yalnız o istemcinin
silme isteklerini durdurur; M14 kaldırılmış sunucudaki açığı kapatmaz. Bakım sırasında diğer istemciler ve doğrudan API erişimi de engellenmeli
veya sunucu koruması yerinde kalmalı. Bekleyen silmeler yeniden kurulum sonrası kullanıcı onayı olmadan gönderilmesin. Tam regresyonu şimdilik
tekrarlama; pilota yazma yapma."

### 15.1 Pilot salt okunur okuma — kullanıcının çalıştırıp yapıştırdığı çıktı (kurulum YOK)

Kullanıcı MSYS2 UCRT64 (psql 19 istemci → sunucu PG 17), sabit commit `5fcc50eb…` sığ çekim; üç dosyanın md5'i beklenenle aynı.
- **Hak okuması:** satır sonları ayıklanınca (`diff --strip-trailing-cr`; Windows psql CRLF yazıyor) tek fark `on|surum=16` → `17` (bu satır
  sunucunun PostgreSQL ana sürümü — beklenen tek fark). `onk4` (6 gövde md5 + 4 `silme_koruma` tanımı), `onkosul`, `islev`, `kaynak`, `tablo`,
  `tetik`, `truncate` satırları yerel beklenenle aynı. M14 pilotta kurulu değil (`cop_yaz` / `cop_niyet` YOK).
- **Dört tablo:** `onaylar`, `cek_gorselleri`, `eski_gorevler`, `eski_modeller` — hepsi 0 satır, RLS kapalı, politika 0, authenticated SIUDT;
  eski iki tablonun bağımlılığı (görünüm / dış anahtar / işlev metni / yayın) 0.
- Benim doğrulamam DEĞİL: çıktıyı kullanıcı çalıştırdı ve yapıştırdı; ben yalnız karşılaştırdım. (Sohbette dört tablo komutunu bir kez
  `-v proje` olmadan verdim; dosyanın bağlantı koruması durdurdu, hiçbir şey okunmadı; düzeltilmiş komutla okundu.)

### 15.2 M15 — `onaylar` ve `cek_gorselleri` erişimi (`stok-v2/model2/M15-onay-cek-erisim.sql` + geri-al)

M13'e bağlı değil (pilotta M13 yok). Önkoşul: tablolar ve sütunları, `kas_cek.iptal`, `iz_kisi()`, `yonetici_mi()`, `yetki_var_mi(text[],text)`;
M15 dışı politika varsa DUR (izinli politikalar VEYA'lanır — eski geniş politika kuralı boşa çıkarırdı).

| Tablo | İşlem | Kural |
|---|---|---|
| onaylar | okuma | Yönetici hepsini; diğer kullanıcı yalnız `veri.kullaniciId` = `iz_kisi().id` olanı |
| onaylar | ekleme | `kullaniciId` oturumdaki kişi (M1503); durum sütunda ve veride "Bekliyor", `kararTarihi` yok (M1504); `kullaniciAd` sunucuda oturumdaki adla yazılır (SEÇİM: düzeltme, ret değil) |
| onaylar | güncelleme | yalnız Yönetici (M1505), yalnız "Bekliyor" istekte (M1507, SEÇİM), yalnız durum Onaylandı/Reddedildi + `kararTarihi` (M1508); id / tip / içerik değişmez (M1506); aynı içeriğin tekrarı geçer |
| onaylar | silme | yalnız Yönetici (SEÇİM — istemcide istek silme yolu yok); TRUNCATE kaldırıldı |
| cek_gorselleri | okuma | bağlı `kas_cek` var + iptal değil + Muhasebe / Fişler görüntüleme; Yönetici her satırı (iptal çekinki, yetim) |
| cek_gorselleri | ekleme | bağlı çek var, iptal değil + Muhasebe / Fişler kaydetme ya da düzenleme (SEÇİM) |
| cek_gorselleri | değiştirme | bağlı çek var, iptal değil + Muhasebe / Fişler düzenleme |
| cek_gorselleri | silme | bağlı çek var, iptal değil + düzenleme ya da silme; yetim ya da iptal çekinki yalnız Yönetici (SEÇİM); TRUNCATE kaldırıldı |

Yetki yardımcısı tanımlayıcı haklı ve yetkisiz kullanıcıda çekin varlığına bakmadan `false` döner — kimlik bilmek bilgi sızdırmaz. PostgreSQL
silmede okuma kuralını da uyguladığı için görünmeyen satır silinemez (ilk denemede Yönetici yetim görseli silemiyordu — ölçümde bulundu,
okuma kuralı Yönetici'ye açıldı).

**Ölçüm (`test/temiz-kurulum/k1-onay-cek-m15.js`, gerçek PostgREST 12.2.3, JWT yerel HS256 — GoTrue değil):** **40 UYGUN · 0 FARKLI.** Başkası
adına istek (O3), Yönetici adına istek (O4), kararı verilmiş istek ekleme (O5/O6), başkasının isteğini PATCH (O8: 0 satır) ve upsert (O9: RLS
42501), kendi isteğini onaylama (O10 M1505), içerik değiştirme (O11), Yönetici'nin sahibi değiştirmesi (O15 M1506), kararı sonradan değiştirme
(O17 M1507) reddedildi; olumlu: kendi isteği + tekrar (O1/O2), Yönetici onay / ret / silme (O16/O18/O20). Çek: kimliği bilen muhasebe görmeyen
okuyamaz / yazamaz / silemez (Ç1–Ç3), çeki olmayan kimliğe görsel (Ç4), iptal çekin görseli (Ç8/Ç9/Ç15), yetim görsel (Ç10/Ç11), kimliği çeksiz
kimliğe taşıma (Ç16) reddedildi; olumlu ekleme / değiştirme / silme (Ç6/Ç7/Ç14) ve Yönetici yetim / iptal silmesi (Ç12/Ç15b). Geri alma ve iki kez
yeniden kurma envanteri aynı (R1/R2). **Ters kontrol (M15 yok): 24 UYGUN** — açık bugün var: başkası adına istek, kendi isteğini onaylama,
başkasının isteğini değiştirme / silme, kimliği bilinen görseli okuma / ezme / silme, yetim görsel. (Yalnız görüntüleme yetkili kullanıcının
görsel eklemesi M15 öncesi de `b3a_yazma_koru` ile reddediliyor.)

İstemci değişmedi: Yönetici olmayan kullanıcı artık yalnız kendi isteklerini okur (panel zaten yalnız Yönetici'de); reddedilen yazma bugünkü
kalıcı ret yolundan incelemeye düşer. Ekran ölçümü YAPILMADI (ölçülmedi).

### 15.3 İstemci 1.744.969 — kaynak silme kapısı önbelleksiz, "bilinmiyor" incelemede, tanım çıkarma onaysız gitmez

1. **Önbellek yok:** kapı her kaynak silmesinde boş `cop_yaz` ile yeniden yoklar. 968 oturumun ilk "var" cevabını saklıyordu: M14 oturum
   ortasında geri alınırsa kaynak silmesi giderdi (U14 ölçüldü: 968'de DELETE gider, 969'da gitmez). Çöp yazmasında 404 önceki "var"ı düşürür.
2. **Bilinmiyor = inceleme:** yoklama ağda / sunucuda düşerse kalıcı ret `CP-BILINMIYOR-KAYNAK`; bekleyen deftere girmez, dakikalık deneme
   göndermez. Gönderim yalnız şeritteki "Yeniden dene" ile (kapı o anda yine yoklar).
3. **Tanım çıkarma onaysız gitmez:** tanımlar tek belge — incelemedeki çıkarma kullanıcının sonraki HERHANGİ bir tanım değişikliğiyle birlikte
   gidiyordu (T7 ölçüldü: 969 öncesi PATCH 1, çıkaran 1). Artık önceki yazma `CP-YOK-KAYNAK` / `CP-BILINMIYOR-KAYNAK` ile incelemedeyse ve yeni
   yazma hâlâ çıkarma içeriyorsa yalnız elle "Yeniden dene" (`secenek.elleYenidenDeneme`, 100) gönderir. SEÇİM: o aralıkta tanım değişiklikleri de
   bekler (tek belge — çıkarmayı ayırmak yerine).
4. Satır tablolarında incelemedeki silme sonraki yazmayla gitmez (U13b ölçüldü; K-249-6 ayıklaması).

### 15.4 Güvenli bakım / geri dönüş sırası (DÜZELTİLMİŞ — §14.5'in yerine; M14 geri-al başlığında da)

İstemci kapısı (968 / 969) **yalnız kendi isteğini** durdurur. M14'süz sunucuda eski istemci (≤ 967), başka sekme / cihazda açık kalan sürüm ve
doğrudan API (jetonla PostgREST'e elle istek) liste iptalini modül denetimsiz, hareket iptalini kaydetme yetkisiyle yapabilir. Sürüm kapısı
(`x-atolye-surum` başlığı) güvenlik sınırı değildir — başlık elle yazılır.

0. **Tercih: M14 geri alınmaz.** Sorun çıkarsa ileri düzeltme (yeni revizyon); sunucu koruması yerinde kalır.
1. Geri alma kaçınılmazsa ÖNCE **sunucu tarafı yazma engeli** — `stok-v2/model2/M14-bakim-yazma-engeli.sql` (kullanıcılar dışarıdayken):
   authenticated'dan `urunler / cariler / siparisler / uretim` DELETE, `tanimlar` UPDATE ve `lst_yaz / stk_yaz / car_yaz / kas_yaz / fis_iptal /
   uretim_sil` EXECUTE geçici olarak alınır; önceki haklar `m14_bakim_engeli` tablosuna kaydedilir (PUBLIC'ten hâlâ çağrılabiliyorsa DUR).
   Engel konmadan geri alma çalıştırılmaz.
2. Bekleyen niyet sayısı okunur; > 0 ise geri alma DURUR (arşiv kararı kullanıcıda).
3. M14 geri alma + salt okur hak okuması (`m14-hak-beklenen-geri-al.txt` ile diff; her fark DUR).
4. Yeniden kurulum: önce M14 (+ hak okuması `-sonrasi`), SONRA `M14-bakim-yazma-engeli-kaldir.sql` — yalnız engel öncesi VAR olan hakları geri
   verir; M14 kurulu değilse DURUR.
5. İstemci 969 (§15.3): M14'süz ya da durumu doğrulanamayan aralıkta denenen silmeler incelemede kalır; yeniden kurulumdan sonra kendiliğinden
   gitmez, yalnız kullanıcının "Yeniden dene"siyle. 969'dan eski istemci bakım öncesi kapatılmalı (1. adımdaki engel onları da durdurur).

**Ölçüm (`k1-cop-m14.js`, 113 UYGUN · 0 FARKLI):** R2c — M14 geri alınmış + engel (iki kez kuruldu): doğrudan API koli iptali, ürün DELETE, tanım
PATCH, `stk_yaz` hepsi 42501; koli iptal değil, ürün duruyor. R2d — M14 yokken engel kaldırma DURUR, haklar engel anındakiyle aynı. R5 — M14 yeniden
kurulduktan sonra kaldırma: haklar engel öncesiyle aynı, kayıt tablosu yok, yetkili koli iptali 200. Not (ölçülmedi): `tanimlar` DELETE hakkı
authenticated'da var (engel kapsamı dışında; satırı `tanimlar_kullanici_koruma` tetiği koruyor — kuralı bu turda ölçülmedi).

### 15.5 Ölçüm özeti ve açık sınırlar

| Ölçüm | Sonuç |
|---|---|
| `k1-onay-cek-m15.js` (M15) | 40 UYGUN · 0 FARKLI; ters (M15 yok) 24 UYGUN |
| `k1-cop-m14.js` (M14 + bakım engeli) | 113 UYGUN · 0 FARKLI |
| `birim-cop-niyet` | 31 ✓ (alt süreçlerle); 968 koduyla 9 ✗ (ters) |
| `birim-tanim-cop-kapi` | 8 ✓; 968 koduyla 5 ✗ (ters) |
| Bütün birim takımları (`test/birim-*.js`, 163) | 0 sorun |
| Tarayıcı `k1-ekran-cop` (969 paketi) | 7 UYGUN · 0 BULGU |
| `./yap.sh` | temiz (1.744.969) |
| Tam regresyon (`kosu.sh`) | KOŞULMADI (kullanıcı kararı) |

Pilot istemci kopyası: `stok-v2/pilot/istemci/atolye-erp-v1.744.969.html` (model2 dalı), sha256 `dc965b194848c347ac7e42b3fd1e82276a6f0a613f0f2d6fea91d6922fee2899`.

Açık: M15 ve bakım engeli pilota KURULMADI; M15 ekran ölçümü yok; onay sisteminin uçtan uca (istek → Yönetici kararı → uygulama) tarayıcı
ölçümü yok; `eski_gorevler` / `eski_modeller` hak kaldırma önerisi (§14.7) hâlâ uygulanmadı — pilot okuması 0 satır + 0 bağımlılık gösterdi,
karar kullanıcıda.

## 16. Son paket öncesi — tanım silme (M16), M15 tarayıcı ölçümü + istemci 1.744.971, eski tablo hakları (M17), bekleyen kararlar, son paket (19 Aralık; YALNIZ YEREL — pilota UYGULANMADI, kurulum YAPILMADI)

Kullanıcı (19 Aralık): "Son paketi hazırlamadan önce: 1. `tanimlar` için doğrudan DELETE, koşullu DELETE ve TRUNCATE yollarını ölç … 2. M15'i gerçek
tarayıcı yolunda hedefli sına … 3. … `eski_gorevler` ve `eski_modeller` için tablo silmeden, anon/authenticated haklarını kaldıran geri alınabilir fark
hazırla. 4. S-1…S-8, hızlı cari ekleme ve `stk_hareket` erişimi için bekleyen kararları tek tabloda topla; kapanan maddeleri yeniden açma. Bunlar
tamamlanınca son SQL sırasını, istemciyi, hak envanterini ve geri dönüş planını sabitle. Ardından son aday üzerinde bir kez tam regresyon çalıştır.
Pilota uygulama ayrı onayla yapılacak."

### 16.1 `tanimlar` silme yolları → M16 (`stok-v2/model2/M16-tanim-silme-hakki.sql` + geri-al)

Ölçüm (`test/temiz-kurulum/k1-tanim-silme.js`, gerçek PostgREST 12.2.3, k26_k1 + M12 + M13 + M14 kopyası; JWT yerel HS256 — GoTrue değil):
- **Bugünkü taban (M16 yok):** authenticated'ın tablo DELETE hakkı VAR; Yönetici olmayan, ERP listesi dışı ve anon DELETE (koşulsuz / `?id=eq.tekil`)
  → 42501; TRUNCATE → 42501 (yalnız sahipte). **BULGU:** Yönetici oturumu doğrudan API ile tek `tekil` satırını silebiliyor (204; kullanıcı
  listesi dahil bütün tanımlar gider — satır sınamada geri kondu). Tetik (`tanimlar_kullanici_koruma`) silmeyi yalnız Yönetici'ye bırakıyor, yani
  "mevcut tetik yeterli" DEĞİL. İstemcide tanım satırı silen yol yok (tanımlar TABLO_SEMA'da değil; değişiklik ve sıfırlama tek satır PATCH);
  silen sunucu işlevi yok (ölçüldü) → hak gereksiz.
- **M16:** anon + authenticated'dan tanimlar DELETE / TRUNCATE / REFERENCES / TRIGGER alınır (SEÇİM — istemcinin kullanmadığı tablo hakları;
  okuma / ekleme / güncelleme sütun hakları ve tetikler değişmez). Sonra Yönetici dahil bütün DELETE yolları 42501; Yönetici ve tanım yetkili
  PATCH 200 (olumlu).
- **Bakım engeli:** M14 engeli artık `tanimlar` DELETE'i de kayda alıp kapatıyor (kayıt anahtarı `(nesne, hak)`); M16 kuruluysa kayıtta yalnız
  UPDATE olur, engel kaldırılınca DELETE geri VERİLMEZ (D3).
- **Sabitleme turunda bulunan sıra hatası (düzeltildi):** engel açıkken `M16-geri-al` DELETE'i geri veriyordu (engelin kapattığı yol bakım
  sırasında açılıyordu); engel M16'sız kurulduysa sonradan kurulan M16, engel kaldırılınca bozuluyordu. İkisi de artık engel varken DURUR (55000,
  F1–F4). M16 M14'ten bağımsızdır; bakım sırasında kurulması / geri alınması gerekmez.
- **Sonuç:** 49 UYGUN · 0 FARKLI (`cikti/k1-tanim-silme.txt`).

### 16.2 M15 gerçek tarayıcı yolu (`test/temiz-kurulum/k1-ekran-onay.js`, `K1E_YALNIZ=ONAY`) + istemci 1.744.971

Düzenek: k1-ekran hazırlığı (k26_k1 + M12 + M13 + M14) + fazda M15; Chromium + gerçek-pg-köprü (istekler JWT iddialarıyla yerel veritabanına —
gerçek PostgREST / GoTrue DEĞİL; HTTP düzeyi M15 ölçümü ayrıca `k1-onay-cek-m15.js`, gerçek PostgREST: 40 UYGUN · 0 FARKLI, sütun eklemesinden
sonra da). Yönetim bağlantısıyla JWT iddiası / rol taklidi gerçek tarayıcı–GoTrue–PostgREST sınamasının yerine GEÇMEZ.

**İlk koşuda bulunan iki istemci / şema hatası (düzeltildi):**
1. **Reddedilen karar sonraki kararla gidiyordu (OE5 / OE6, 970'te ölçüldü):** iki Yönetici sekmesi; A isteği reddeder, B bayat ekranda aynı
   isteği onaylar → B'nin yazması sürüm koşuluna takılır (PATCH 0 satır = çakışma; sunucu M1507'ye gelmeden). Karar B'nin yerel listesinde
   kalıyordu; B başka bir isteği onaylayınca liste farkı iki isteği birden gönderdi (gövdede reddedilen istek VAR), yazma yine çakıştı → sunucuda
   yeni istek "Onaylandı" yazılmışken istemci "UYGULANMADI" dedi, ürün silinmedi, panelde düğme de kalmadı. **971 (075 `onayaKarar`):** yazma
   başarısızsa sunucu satırı tek okumayla sorulur; satır BU tıklamanın kararını (`kararTarihi`) taşıyorsa işlem uygulanır, taşımıyorsa karar
   BIRAKILIR — yerel liste karar öncesine döner, satırın inceleme ve bekleyen defter girdisi silinir (tablonun öteki bekleyenleri kalır), liste
   sunucudan tazelenir, ileti sunucudaki durumu söyler. SEÇİM: geçici hata (ağ / 5xx) da bırakılır — karar sonradan kendiliğinden gitseydi işlem
   yine uygulanmazdı; Yönetici kararı yeniden verir. Bırakılan kararın yerel kopyası günlüğe (güvenlik) yazılır.
2. **Çek görseli hiç buluta yazılamıyordu (ÇE1, M15'ten bağımsız, ÖNCEDEN VAR):** istemci yeni / değişen her satırı `surum: 1` ile yazar; temiz
   kurulumdaki `cek_gorselleri` (test/ekran/sema-tamamla.sql: id, on_yuz, arka_yuz) bu sütunu taşımıyor → 400 / 42703. Pilot aynı kurulum betiğiyle
   kuruldu; pilottaki sütunlar OKUNMADI (çıkarım: pilotta da aynı). **M15'e eklendi:** `alter table cek_gorselleri add column if not exists surum
   integer default 1` (SEÇİM; geri almada düşürülmez — hak / politika taşımaz, düşürmek yazmayı yeniden bozar).

Sınama dosyasındaki düzenek hataları da düzeltildi (ölçüm değil): "Ürün Stok" menüsü yalnız Mamul listeler (test ürünleri Mamul yapıldı; kart
şeridi ürün satırına tıklanınca açılır); sayfadaki ilk dosya girişi Tanımlar › Logo (çek satırına daraltıldı); M15 `kullaniciAd`'ı `iz_kisi()`
ile yazar — önce `kullaniciAdi` (beklenti "onayper").

**Ölçüm (son koşu; `test/temiz-kurulum/k1-ekran-onay.js`, çıktı `cikti/k1-ekran-onay.txt`; istemci 1.744.971; taban k26_k1 kopyası + M12 + M13
+ M14 + fazda M15; gerçek-pg-köprü + Chromium — gerçek PostgREST / GoTrue DEĞİL, HTTP düzeyi ayrı: `k1-onay-cek-m15.js` 40 UYGUN):
**12 UYGUN · 0 BULGU.**

| # | Yol | Beklenen | Görülen |
|---|---|---|---|
| OE1 | personel ürün silme → onay isteği | 2xx; sunucuda Bekliyor, kullaniciId u-onayper, ad oturumdan; ürün durur; ileti yanıttan sonra | onaylar 201 · Bekliyor · kad "onayper" · ürün durur · UYGUN |
| OE2 | personel yalnız kendi isteklerini okur | başkasının isteğinden önce / sonra 3 | 200 3 → 200 3 · UYGUN |
| OE3 | personel oturumundan doğrudan API: kendi isteğini onaylama / Yönetici adına istek | iki 4xx (M1505 / M1503); sunucu aynı | PATCH 403 M1505 · POST 403 M1503 · istek Bekliyor · sahte satır 0 · UYGUN |
| OE4 | Yönetici A reddeder | 2xx; Reddedildi; ürün durur | 200 · Reddedildi · ürün 1 · "İşlem reddedildi" · UYGUN |
| OE5 | Yönetici B (bayat ekran) aynı isteği ONAYLAR | ret; "KAYDEDİLMEDİ … UYGULANMADI"; başarı iletisi yok; ürün SİLİNMEZ; defter / inceleme boş | sürüm koşulu çakışması · Reddedildi kalır · ürün 1 · defter `{kayit:false, inceleme:false}` · UYGUN |
| OE6 | B başka isteği onaylar (reddedilen sonraki yazmayla gitmez) | gövdede istek 1 VAR, istek 2 YOK | gövde ist1 true / ist2 false · Onaylandı + ürün silindi · istek 2 Reddedildi · UYGUN |
| OE7 | A üçüncü isteği reddeder | Reddedildi; ürün durur | UYGUN |
| ÇE1 | muhasebe kaydetmeli personel ön yüz görseli ekler | 2xx; sunucuda ön yüz | 201 · UYGUN (M15 `surum` sütunuyla; sütunsuz koşuda 42703 BULGU idi) |
| ÇE2 | iptal edilmiş çeke (bayat ekran) görsel | 4xx; "KAYDEDİLMEDİ"; satır yok | 403 · ret iletisi · satır yok · UYGUN |
| ÇE3 | geçerli çeke arka yüz (reddedilen sonraki yazmayla gitmez) | gövdede cek-on-1 VAR, cek-on-2 YOK | 200 · gövde 1 true / 2 false · UYGUN |
| ÇE4 | muhasebe yalnız görüntüleme: okur, ekleyemez | okuma 1 satır; yazma gittiyse 4xx + ret iletisi; sunucu aynı | okuma 200 1 · düğme 0 · zorlanan yazma 403 + "KAYDEDİLMEDİ" · sunucu aynı · UYGUN |
| ÇE5 | muhasebe yetkisi olmayan oturum görsel kimliğiyle okur | 0 satır | 200 0 · UYGUN |

Önceki koşu (971, M15 `surum` sütunu yokken): OE1–OE7 UYGUN, ÇE1–ÇE3 BULGU (42703), ÇE4 BULGU (okunacak görsel yok), ÇE5 UYGUN — sütun eklenince
yukarıdaki son koşu. 970 istemcisiyle OE5 / OE6 BULGU idi (bayat ret yerelde kalıp sonraki kararla gönderiliyordu) → 971 düzeltmesi.

### 16.3 `eski_gorevler` / `eski_modeller` hakları → M17 (`stok-v2/model2/M17-eski-tablo-haklari.sql` + geri-al)

Tablo SİLİNMEZ. Önkoşullar (her biri DUR, 55000, hiçbir şey değişmez): iki tablo da 0 satır; görünüm / dış anahtar / işlev metni / yayın bağımlılığı
yok. Önceki anon / authenticated hakları `m17_eski_tablo_hak` kayıt tablosuna yazılır (RLS açık, herkesten alınmış), sonra `revoke all`. Geri alma
yalnız KAYDEDİLEN hakları verir ve kayıt tablosunu kaldırır (pilotta REFERENCES / TRIGGER okunmadı — ölçülmedi; sabit liste yerine kayıt bu yüzden).
Ölçüm (`k1-eski-tablo-m17.js`, gerçek PostgREST): dolu tablo ve bağımlı görünüm → DUR, değişiklik yok; kurulumdan sonra bütün haklar `-`, 14 kayıt
satırı, Yönetici GET / POST / DELETE 403, anon 401, tablolar duruyor; geri alma tabana döner, ikinci geri alma etkisiz, yeniden kurulum aynı —
**15 UYGUN · 0 FARKLI**. Pilot okuması (§15.1, kullanıcının çalıştırdığı): iki tablo 0 satır, bağımlılık 0, authenticated SIUDT.

### 16.4 Bekleyen kararlar — tek tablo (kapanan maddeler yeniden AÇILMADI)

"Bugün" = yerel son aday (M12–M17 + 971). Öneriler SEÇİM'dir; karar kullanıcının.

| No | Konu | Bugün (yerel) | Karar seçenekleri | Öneri (seçim) |
|---|---|---|---|---|
| S-1 | Fişler görüntüleme → cari telefon / vergi no / adres + ek{vergiDairesi, tckn, il, ilçe, eposta, e-fatura} (fatura / irsaliye basımı) | M13'te uygulandı (Claude seçimi); kullanıcı onayı yok | onay / alanları daralt / Cari görüntülemeye bağla | onay (yasal fatura alanları) |
| S-2 | Stok görüntüleme → cari adres + ek.subeler (sevk / irsaliye teslim adresi) | M13'te uygulandı (seçim) | onay / değişiklik | onay |
| S-3 | Üretim veya Sipariş görüntüleme → cari resim (personel fotoğrafı, firma logosu) | M13'te uygulandı (seçim) | onay / Cari görüntülemeye bağla | onay |
| S-4 | herkes → siparisler defter_tercihi, kayit_para_birimi, kayit_kurlari (teslim / sevk / fiş yükü) | M13 seçim asgarisinde | onay / ilgili modüle bağla | onay (kişisel değil) |
| S-5 | Sipariş, Üretim, Stok veya Fişler → siparis_kalemleri (fiyat M7b2 ile ayrıca gizli) | M13'te uygulandı (seçim) | onay / modül listesini daralt | onay |
| S-6 | Cari / Muhasebe / Fişler; üretim satırında + Üretim; sipariş satırında + Sipariş / Stok → car_hareket (tutar maskesi aynen) | M13'te uygulandı (seçim) | onay / değişiklik | onay |
| S-7 | stk_fis: para ailesi Cari / Muhasebe / Fişler (+ Sipariş / Üretim bağlılarda); stok ailesi herhangi bir modül görüntüleme | M13'te uygulandı (seçim) | onay / değişiklik | onay |
| S-8 | Cari / Muhasebe / Fişler görmeyen → fis_listesi_oku'da hareket yalnız {id, cari_id, fis_id, iptal, siparis_no, uretim_id}, kasa {id, iptal} | M13'te uygulandı (seçim) | onay / değişiklik | onay |
| K-249-1 | cariler.ek.resmiUnvan seçim asgarisinde (şahıs carisinde kişinin tam adı olabilir — çıkarım) | asgaride | kalsın / Cari görüntülemeye alınsın (seçicide resmi unvan araması eşleşmez) | kararı kullanıcıya bırakıyorum (öneri yok) |
| K-249-4 | Hızlı cari ekleme: cari yetkisi olmayan, stok kaydetme yetkili kullanıcı unvan + tip ile cari ekleyebiliyor (pilotta gözlendi) | DEĞİŞMEDİ — açık yetki bulgusu; "geçti" sayılmaz | (a) Cari ekleme yetkisi istesin / (b) dar ekleme sürsün, kayıt "onay bekliyor" açılsın / (c) bilinçli kabul | (a) — en dar; depo akışı Cari yetkili birine bağlanır (b'nin onay sistemi pilotta kapalı) |
| K-249-8 (yeni no) | stk_hareket okuma: politika `stk_okuma` = true, 22 sütunun 21'i (aciklama, cari_id, ek — sentetik satırda cariAd / birimFiyat okundu) herkese açık | tablo 0 satır (k26_k1; pilotta sayılmadı — ölçülmedi); yazma M2003 ile kapalı | (a) şimdi M13 kalıbıyla Stok / Üretim / Sipariş görüntülemeye bağla + `ek`'i süz / (b) eski veri TAŞINMADAN hemen önce (a) / (c) kabul | (b) — boş tabloda açık veri yok; taşıma kararıyla birlikte |
| K-249-9 (yeni no) | stk2_hareket (yeni model) okuma her girişli kullanıcıya açık (`m1_okuma true`); fiyat / cari sütunu yok, stok miktarı ve konum görünür | seçim olarak duruyor | kabul / Stok görüntülemeye bağla | kabul (fiyat / kişi bilgisi yok) |

Kapanan (yeniden AÇILMADI): K-249-5 park küçültme B (yerelde uygulandı, 963), K-249-6 reddedilen liste değişikliği (964), K-249-7 çöp için dar
sunucu işlevi (kullanıcı kararı → M14). Bu tablonun dışında kalan açık maddeler (bu turun konusu değil): K-249-2 sahipsiz eski park kayıtları,
K-249-3 park şifreleme, §13.5 diğer dört tablonun DELETE / TRUNCATE hakları.

### 16.5 Son paket — SQL sırası, istemci, hak envanteri, geri dönüş (SABİTLENDİ; pilota UYGULANMADI)

**Kurulum sırası** (pilotun bugünkü hâli = 959 + P-3a; P-3a M12'den ÖNCE kalır, sonra yeniden koşulmaz — §6): **M12 → M13 → M14 → M15 → M16 → M17**
(`stok-v2/model2/`). Her dosya önkoşulunu denetler, ilk hatada durur; ikinci kez koşmak aynı envanteri verir (ölçüldü). Bağımlılık: M14 bakım engeli
kaldırması M14 ister; M15 / M16 / M17 M14'ten bağımsız (bakım engeli açıkken M16 DURUR).

SQL dosyaları (sha256; model2 dalı commit `f4f51c897845feb8bdda3948e5a5875cfabc8bb8` — `git show f4f51c89:<dosya> | sha256sum` ile aynı; ölçüldü):

| Dosya | sha256 |
|---|---|
| `stok-v2/model2/M12-mali-fis-yetkisi-geri-al.sql` | `d1c8f2aca97a54f6fc85f8a5b0a0048842f091c59b6302bfef6bbab71c35887c` |
| `stok-v2/model2/M12-mali-fis-yetkisi.sql` | `416a3a5e3bbcf6c766e4731df7af8a7dba7abddd6bd275df6c55d9e55309eb6c` |
| `stok-v2/model2/M13-okuma-yetkisi-geri-al.sql` | `eaf9d621e6fabbc04aaa39e5073779b9b34bd6bfa9e56352460ab8d696825cef` |
| `stok-v2/model2/M13-okuma-yetkisi.sql` | `cff8522a00dd3c84e33b581f70f627aed2c2a718de2e76fbc2ecf577118390b6` |
| `stok-v2/model2/M14-bakim-yazma-engeli-kaldir.sql` | `0f0ef79812c6cf3b4448c1e9d05685dcd62f9802d152fe49dd37d26f01a78044` |
| `stok-v2/model2/M14-bakim-yazma-engeli.sql` | `0213d2ff450d452ebd220b0a53686459db23424fbb712e4c3a1b1c0ead54c114` |
| `stok-v2/model2/M14-cop-yazma-geri-al.sql` | `63f64a909e40833eabc983a74be4336620e746615f716773993493343c8baee0` |
| `stok-v2/model2/M14-cop-yazma.sql` | `1e3f5ced6f614296a1fbc90555bcf603f27e3a678ffd00b7360c705bd9b57f46` |
| `stok-v2/model2/M15-onay-cek-erisim-geri-al.sql` | `eb418db3d882f0b6d0afa8ffecbe892262ec363a905a94f084a92e1a094badda` |
| `stok-v2/model2/M15-onay-cek-erisim.sql` | `067551d3f854292c6e2db1baa89006dc5f4624a86dd6d5c5f7d52ca18425c2e1` |
| `stok-v2/model2/M16-tanim-silme-hakki-geri-al.sql` | `46d87207fa173b8b471da4846bad05dfeee80d4b5228606ed0951e9aa8257a2a` |
| `stok-v2/model2/M16-tanim-silme-hakki.sql` | `936b5255c833093c565ee7e7a35004bac1e9ef6062fcffc0aa145e8223f04621` |
| `stok-v2/model2/M17-eski-tablo-haklari-geri-al.sql` | `a53ae1ae7d6ffede68e79ad88d77d98ddc179b2ee289be99e38aa9646f5a3008` |
| `stok-v2/model2/M17-eski-tablo-haklari.sql` | `8bf82dc7ede40f5a1894808cbecaa31cefb2effbce6be7565058cefab23cb4d2` |

**İstemci:** `stok-v2/pilot/istemci/atolye-erp-v1.744.971.html`, sha256 `cd7d22bcd95d5a9f50c5c98d07305378801e7f326ffa0adf3b79e32de927aa1b`
(yayın ve `surum.json` DEĞİŞMEDİ; istemci yalnız pilota bağlanır). M14'süz sunucudaki istemci davranışı 969'da ölçüldü; 970 / 971 o yola
dokunmadı (kod okuması — 971 ile M14'süz ayrıca ölçülmedi).

**Hak envanteri** (P-2 dosyası `p2-hak-envanteri-salt-okur.sql`, k26_k1 kopyasında üretildi; pg17 dosyasında tek fark `bakim` satırı):

| Durum | Dosya | sha256 |
|---|---|---|
| Kurulum sonrası (M12–M17) | `stok-v2/pilot/p2-hak-beklenen-1.744.971-m12-m17-pg17.txt` (PG 16 eşi `…-m12-m17.txt`) | `d209d192…` (`f1551b2c…`) |
| M17 → M16 → M15 geri alındı | `…-geri-m15-m17-pg17.txt` | `ffc115ee…` |
| Tam geri alma (engel açık) | `…-geri-tam-engelli-pg17.txt` | `567c82ba…` |

Doğrulama (ölçüldü, PG 16): taban (k26_k1) = 959 beklenen, **0 fark**; M12–M17 iki kez = aynı; tam geri alma (engelsiz) tabana göre **tek fark**
`cop` authenticated `-IUDTRG` → `-------` (M14 geri alma eski güvensiz çöp haklarını bilerek vermez); geri alma + yeniden kurulum = ilk kurulum
(**0 fark**). 961 (M12 + M13) beklenenine göre 49 fark satırı (`diff` `<` / `>`): M14 (çöp işlevleri, kayıt tabloları, iptal kapıları), M15 (onay / çek politikaları,
TRUNCATE), M16 (tanimlar `-IU----`), M17 (eski iki tablo `-------`, kayıt tablosu). `cek_gorselleri.surum` sütunu bu envanterde görünmez
(sütun hakkı yok) — kurulum sonrası ayrıca okunur: `select column_name from information_schema.columns where table_schema = 'public' and
table_name = 'cek_gorselleri' order by 1;` → `arka_yuz, id, on_yuz, surum`.

**Geri dönüş planı:**
0. **Tercih: geri alma yok — ileri düzeltme** (yeni revizyon); sunucu korumaları yerinde kalır.
1. **Bağımsız paketler (engelsiz, tek tek):** `M17-…-geri-al` → `M16-…-geri-al` → `M15-…-geri-al` (yalnız gereken; ters sırayla). Her biri sonrası
   P-2 okuması. Not: M16 geri alması Yönetici'nin tanım satırını silebilmesini, M15 geri alması onay / çek açıklarını, M17 geri alması eski
   tabloların haklarını GERİ AÇAR (ölçülmüş taban hâli).
2. **M14 (ve onu gerektirenler M13 / M12):** §15.4 aynen — kullanıcılar dışarıdayken `M14-bakim-yazma-engeli.sql` → bekleyen niyet sayısı (0 değilse
   arşiv kararı) → `M14-cop-yazma-geri-al.sql` → gerekiyorsa `M13-…-geri-al` → `M12-…-geri-al` → P-2 okuması (`…-geri-tam-engelli-pg17.txt`).
   Engel bu durumda AÇIK kalır: M14'süz sunucuda yazma / iptal yolları kapalıdır. Engeli M14'süz kaldırmak (eski güvensiz hâle dönmek) AYRI
   karardır; dosyası yok (bilerek).
3. **Yeniden kurulum:** M12 → M13 → M14 → `M14-bakim-yazma-engeli-kaldir.sql` → M15 → M16 → M17 → P-2 okuması (`…-m12-m17-pg17.txt` ile 0 fark —
   yerelde ölçüldü).
4. **İstemci:** 971 açık kalır; M14'süz / doğrulanamayan aralıkta denenen silmeler incelemede kalır, yeniden kurulumdan sonra kendiliğinden gitmez
   (969); reddedilen onay kararı bırakılır, gönderilmez (971). 971'den eski istemciler bakım öncesi kapatılır (engel onları da durdurur).
5. Her adımda: sabit commit, ilk hatada dur, farkı kendiliğinden kabul etme; parola komuta / dosyaya yazılmaz.

### 16.6 Son aday tam regresyonu (`./test/kosu.sh`, KOSU_IS=6; istemci 1.744.971, kaynak = model2 commit `f4f51c89`)

| Koşu | Sonuç |
|---|---|
| 1. koşu | **rc=1** — 284 senaryo AYNI, 1 FARKLI (`tanim-birlestir`, tek başına da FARKLI); 5 birim dosyası ATLANDI (`kosu.sh` listesinde yok) |
| Neden 1 | `tanim-birlestir` farkı **1.744.968'den beri** (commit'lere tek tek bakıldı: 967 AYNI, 968 / 969 / 971 FARKLI). Bu cihazda silinen Gri tanım ÇIKARMA KAPISINA takılır: sahte sunucuda `cop_yaz` yok → kapı "bilinmiyor" → `CP-BILINMIYOR-KAYNAK`, tanımlar yazması incelemede ("Yeniden dene" şeridi; bekleyen defterde ölçüldü). Tanımlar tek belge olduğundan aynı belgedeki 1002 kombinasyonu da bekler; yerelde ikisi de duruyor. 968 / 969 KARARIDIR ("M14 yokken veya durumu belirsizken tanım çıkarma gönderilmesin") → altın güncellendi, senaryo başlığına neden yazıldı. 968 / 969 turlarında tam regresyon koşulmadığı için şimdi çıktı. |
| Neden 2 | 963–969 turlarında eklenen 5 birim dosyası (`birim-park-fark`, `birim-ret-ayrimi`, `birim-taban-sizinti`, `birim-cop-niyet`, `birim-tanim-cop-kapi`) listeye girmemişti; tek tek koşuldu, beşi de geçti; listeye eklendi (denetim susturulmadı). |
| 2. koşu (aynı istemci; yalnız altın + liste değişti) | **rc=0** — 285 senaryo AYNI, 0 FARKLI / HATALI / ATLANDI, "tarayıcı testleri temiz"; birim takımları (eklenen 5 dahil) geçti |

Hedefli takımlar (kosu dışında, bu turda son SQL dosyalarıyla): `k1-tanim-silme` 49 UYGUN, `k1-eski-tablo-m17` 15 UYGUN, `k1-onay-cek-m15` 40
UYGUN, `k1-cop-m14` 113 UYGUN, `k1-ekran-onay` 12 UYGUN (§16.2). `./yap.sh` temiz. Tümü YEREL; pilota hiçbir şey uygulanmadı. Bu sonuçlar
canlıya / pilota hazırlık iddiası değildir; pilot uygulaması ayrı onayla, DENE → UYGULA adımlarıyla yapılır.

### 16.7 Onay kararı yanıt kaybı (BULGU → istemci 1.744.972) + P-7 önkoşul / DENE (19 Aralık; YALNIZ YEREL — pilotta ÇALIŞTIRILMADI)

Kullanıcı: "… karar sunucuda kaydedilmiş ama işlem uygulanmamışsa bunun nasıl fark edilip güvenle tamamlandığını hedefli kanıtla. …
DENE'nin hangi dosyaları kapsadığını ve hepsinin sonunda geri alındığını açıkça göster. Herhangi bir farkta dur; UYGULA çalıştırma."
Uygulama dalı commit'i **`b640d191`** (`claude/model2-yerel`). SQL paketi (M12–M17 + geri alma + 186 + P-2 dosyası + beklenenler) `f4f51c89`
ile **bayt bayt aynı** (`git diff` boş; §16.5 sha256 tablosu geçerli).

**Yanıt kaybı — BULGU (971, ölçüldü):** PATCH sunucuya ulaşır, yanıt kaybolur VE hemen ardından gelen satır okuması da düşerse (çevrimdışı)
971 "Karar sunucuya KAYDEDİLMEDİ" der, kararı bırakır; sunucuda istek **Onaylandı**, işlem hiçbir zaman uygulanmaz (yeniden açılışta da).
**1.744.972** (`src/075-onay.jsx`): göndermeden önce sahipli kalıcı kayıt `onay:karar-belirsiz@<firma>/<kullanıcı>` (stk2 belirsiz deseni;
`STK2_BELIRSIZ_TABANLAR`'da). Kesin sonuçta silinir. Satır okunamazsa: kayıt kalır, "Karar sonucu BİLİNMİYOR", işlem UYGULANMAZ, istek
panelde kararlara kapanır ("Sunucuya sor"). Çözücü (açılış, çevrim içi olayı, sekme görünür olunca, kayıt varken 60 sn'de) satırı okur:
durum + karar tarihi BİZİM kararımızsa kaydı siler ve işlemi aynı eşzamanlı blokta **bir kez** uygular; değilse kaydı siler, işlemi
uygulamaz, istek yeniden karar verilebilir. Karar kendiliğinden yeniden GÖNDERİLMEZ (seçim).

| Ölçüm (`test/temiz-kurulum/k1-ekran-onay-yanit.js`, `K1E_YALNIZ=ONAYYK`, gerçek-pg-köprü) | 971 | 972 |
|---|---|---|
| YK1 yanıt kayıp, satır okunuyor | UYGUN | UYGUN (bir kez uygulandı) |
| YK2a yanıt kayıp + çevrimdışı | **BULGU** (KAYDEDİLMEDİ; sunucu Onaylandı; kayıt yok; düğmeler açık) | UYGUN (BİLİNMİYOR, ürün duruyor, kayıt var, düğmeler kapalı) |
| YK2b bağlantı + yeniden açılış | **BULGU** (hiç uygulanmadı) | UYGUN ("sunucuda bulundu — işlem şimdi uygulandı (bir kez)"; ürün 0, çöp 1, kayıt silindi) |
| YK2c ikinci açılış | UYGUN | UYGUN (yazma yok, çöp 1→1) |
| YK3 yazma sunucuya hiç ulaşmadı + çevrimdışı → bağlantı | **BULGU** | UYGUN (Bekliyor, uygulanmadı, kayıt silindi, yeniden karar verilebilir) |
| YK3b yeniden karar | UYGUN | UYGUN |
| Toplam | 3 UYGUN · 3 BULGU | **6 UYGUN · 0 BULGU** |

Ayrıca 972: ONAY 12 UYGUN; `fazla-onay`, `onay-duzenleme` AYNI; `./yap.sh` temiz. Yeni tam regresyon koşulmadı (kullanıcı). Sınır: gerçek
GoTrue / PostgREST değil (köprü); iki cihazın aynı anda karar verdiği durum ölçülmedi (sunucu tetiği ilk kararı korur — M15, ölçüldü 16.2).
Pilot istemcisi **`stok-v2/pilot/istemci/atolye-erp-v1.744.972.html`** sha256 `fc091c2bc8da6dfb8d38988d58c70263f9e179a9fe93173bdc60cbd96c76442d`
(971 kopyası depoda duruyor; pilotta 972 kullanılır).

**P-7 önkoşul** — `stok-v2/pilot/p7-onkosul-salt-okur.sql` (sha256 `b377cde5…`; salt okur işlem, `-v proje=pebqvacukggzgbdpnpab` koruması):

| # | Denetim | Beklenen (pilot bugün = 959 + P-3a) |
|---|---|---|
| 01 | rol | postgres |
| 02 | sunucu | PG 17 |
| 03 | public işlev sayısı + tanım izi | 649 \| `7c26f4b1f160d026a42181b4c8f5e391` (P-3a K2 ile aynı yöntem) |
| 04 | public tablo / görünüm | 140 / 78 |
| 05 | M12–M15 işlevleri (m12_mali_fis_karar, m13__gorur, cop_yaz, cop_sil, m15_onay_koru) | yok |
| 06 | m14_bakim_engeli, m17_eski_tablo_hak, cop_niyet | yok |
| 07–08 | onaylar / cek_gorselleri RLS + politika | rls kapalı, 0 politika |
| **09** | **cek_gorselleri sütunları (M15 `surum` ekler)** | **arka_yuz,id,on_yuz** — sütun zaten varsa FARK (tür / varsayılan incelenmeden DENE yok) |
| 10 | tanimlar authenticated DELETE / TRUNCATE | D=evet, T=hayir (959 envanteri `-IUD-RG`) |
| 11–12 | eski_gorevler / eski_modeller satır ve bağımlılık (M17 önkoşulu) | 0 / 0 |
| bilgi | onaylar / cek_gorselleri satır; başka istemci oturumu | karşılaştırılmaz |

**P-7 DENE** — `stok-v2/pilot/p7-son-paket-dene.sql` (sha256 `2651e7e4…`). Yalnız `-v onay=DENE`; dosyada **commit deyimi yok**, UYGULA yolu yok.

| Adım | Kapsanan dosya | İşlem | Çıktı → beklenen |
|---|---|---|---|
| 0 | p7-onkosul-salt-okur.sql | dışı (salt okur) | fark=0, değilse DUR |
| 1 | p2-hak-envanteri-salt-okur.sql | dışı | `p7-dene-1-oncesi.txt` → `p2-hak-beklenen-1.744.959-pg17.txt` |
| 2–3 | begin; M12-mali-fis-yetkisi, M13-okuma-yetkisi, M14-cop-yazma, M15-onay-cek-erisim, M16-tanim-silme-hakki, M17-eski-tablo-haklari | İÇİ | — |
| 4 | işlem içi denetim | İÇİ | cek_gorselleri = arka_yuz,id,on_yuz,surum; 5/5 işlev; 2/2 tablo — değilse DUR |
| 5 | P-2 | İÇİ | `p7-dene-2-kurulum-sonrasi.txt` → `…-971-m12-m17-pg17.txt` |
| 6 | M17-…-geri-al, M16-…-geri-al, M15-…-geri-al + P-2 | İÇİ | `p7-dene-3-geri-m15-m17.txt` → `…-971-geri-m15-m17-pg17.txt` |
| 7 | M14-bakim-yazma-engeli, bekleyen niyet (0 değilse DUR), M14-cop-yazma-geri-al, M13-…-geri-al, M12-…-geri-al (→ ../guvenlik/186-b2-fis-tur-yetkisi-uygula.sql) + P-2 | İÇİ | `p7-dene-4-geri-tam-engelli.txt` → `…-971-geri-tam-engelli-pg17.txt` |
| 8 | **rollback** | — | 2–7'nin TÜMÜ geri alınır |
| 9 | P-2 | dışı | `p7-dene-5-rollback-sonrasi.txt` → `p7-dene-1-oncesi.txt` ile birebir |
| 10 | p7-onkosul-salt-okur.sql yeniden | dışı | fark=0 (işlev izi, sayılar, M12–M17 nesneleri yok, surum yok — rollback kanıtı) |

İçeride `\ir` edilen dosyaların hiçbirinde begin / commit / psql meta komutu yok (denetlendi; yalnız plpgsql `end;`; M12-geri-al'ın tek
`\ir`'ı 186, o da işlem denetimi içermez) → dış işlemi bölemezler. Hata → ON_ERROR_STOP psql'i kapatır, açık işlem sunucuda geri alınır.
`lock_timeout` 5 sn (seçim). Kilit tutar: kullanıcılar dışarıdayken koşulur.

**Yerel sınama** (k26_k1 kopyası, PG 16; `test/temiz-kurulum/cikti/p7-dene-yerel.txt`): rc=0; 1–4 beklenenlerle 0 fark (`bakim` satırı
hariç — PG 16); 5 = 1 birebir; önkoşul yeniden fark=0. Durma yolları: onay yok → rc=3, dosya yazılmadı; `surum` önceden var → onk|09 FARK,
begin'e gelinmedi; başka oturum `cop`'u kilitliyken → M14'te lock timeout, rc=3, ardından önkoşul fark=0 (çalışmış M12 + M13 de geri alındı).
Pilotta ölçülmedi: Supabase `postgres` süper kullanıcı değil — DENE bunu da sınar (hata = DUR, değişiklik kalmaz).

**Sıra (adım adım, her biri ayrı):** (1) depo `b640d191` + `agac-dogrula.pl` → birebir; (2) önkoşul okuması → fark=0; (3) DENE (ayrı onay) →
beş diff boş; (4) UYGULA dosyası + ayrı onay (henüz YAZILMADI). Herhangi bir farkta DUR, fark kendiliğinden kabul edilmez.

**§16.4 açık kararları bu sabitlemeyle ONAYLANMIŞ SAYILMAZ:** S-1…S-8 (M13'te Claude seçimi olarak uygulandı, kullanıcı onayı yok),
K-249-1 (resmi unvan; öneri yok), K-249-4 hızlı cari ekleme (açık yetki bulgusu; öneri a), K-249-8 `stk_hareket` okuma (öneri b),
K-249-9 `stk2_hareket` okuma (öneri kabul). Tablo dışı açıklar: K-249-2, K-249-3, §13.5.

### 16.8 Onay çözümleyicisi iki kesinti noktası + DENE işlem bütünlüğü (19 Aralık; YALNIZ YEREL, yeni mekanizma YOK)

Commit `45bcd5b9` (yalnız test + çıktı + not; `stok-v2/` ve `src/` `b640d191` ile aynı — pilot dosyaları değişmedi). Pilot önkoşul çıktısı
bu turda GELMEDİ; karşılaştırılmadı.

**Kod sırası (075 `onayBelirsizCoz`):** sunucuda "bizim karar" bulununca belirsiz kayıt SİLİNİR, işlem AYNI eşzamanlı blokta BAŞLATILIR; asıl
işlemin sunucu yazmaları ondan sonra gider. "Sunucu tamam + kayıt duruyor" penceresi bu sırayla oluşmaz (yerel depo yazılamazsa kayıt yalnız
bellekte — sayfayla birlikte gider). Ölçüm `test/temiz-kurulum/k1-ekran-onay-kesinti.js` (`K1E_YALNIZ=ONAYKS K1E_M14=1`, gerçek-pg-köprü):

| No | Kesinti | Sonuç |
|---|---|---|
| KS1 | DELETE urunler sunucuda işlendi, yanıt gelmeden yeniden yükleme | **UYGUN** — kesinti anında kayıt yok; çözümleyici yeniden çalışmadı; bekleyen defter yarım yazmayı (cop_yaz + DELETE) bir kez yeniden gönderdi, sunucu değişmedi: ürün 0, çöp 1, niyet 1 (yayınlı) |
| KS1c | YAPAY: tamamlanmış kararın kaydı geri kondu → işlem ikinci kez başlatıldı | **UYGUN** — hiç yazma yok, sunucu aynı (yerelde ürün yok → işlem boş geçer). İleti yine "uygulandı (bir kez)" diyor (ifade kusuru) |
| KS2 | Aynı tarayıcıda iki sekme | **UYGUN** — ikinci sekme tek sekme kapısında (099, Web Locks): 0 REST isteği, çözümleyici çalışmaz; A kapanınca B açıldı, kayıt yok, yazma yok; DELETE toplam 1, çöp 1 |
| (iki cihaz) | ayrı yerel depo | kayıt cihaza özel; ikinci cihazın kararı sunucuda reddedilir (M15, OE5 ölçüldü) → eşleşen kayıt oluşamaz |
| **KS1b** | kayıt silindi, işlemin ilk yazması gitmeden yeniden yükleme | **BULGU** — çöp niyeti sonradan gitti, ürün silmesi gitmedi: istek Onaylandı, ürün duruyor, Çöp Kutusu "⏳ Silme bekliyor — kaynak kayıt henüz silinmedi"; kendiliğinden tamamlanmıyor |

Sınırlar: kilit servisi olmayan tarayıcıda (099 kapısı açık) iki sekmenin aynı anda çözmesi ölçülmedi — çıkarım: ikisi de ürünü yerelde
görüyorsa iki ayrı niyet kimliğiyle çift çöp kaydı olabilir. KS1b'nin penceresi onaysız silmede de vardır (çıkarım, bu turda ölçülmedi).
**KS1b kararı bekliyor (kod değiştirilmedi):** (a) kabul — görünür, Yönetici ürünü yeniden siler; (b) açılışta yayınsız niyeti tamamlama
(yeni mekanizma); (c) kaydı işlem bitince silmek (KS1c ürün silmede ikinci çalışmanın boş geçtiğini gösteriyor; cari / sipariş / üretim /
muhasebe türleri ölçülmedi). Öneri (seçim): (a), DENE'yi engellemez (istemci konusu; SQL değişmedi).

**DENE işlem bütünlüğü** (yerel PG 16; mekanik koşu Sonnet alt ajanı, değerlendirme Opus): statik tarama 17 dosya (özyinelemeli `\ir`):
üst düzey işlem denetimi yalnız DENE'nin `begin;` / `rollback;` çifti ve önkoşulun kendi salt okur işlemi (adım 0 ve 10, dış işlemin DIŞINDA);
işlem içinde çalışamayan komut (VACUUM, CONCURRENTLY, DATABASE / TABLESPACE, ALTER SYSTEM, ADD VALUE …) 0; `\c` / `\connect` / `\!` 0; dblink /
fdw 0; CALL / prosedür 0; tek `set` = `set local lock_timeout`. Dinamik `execute` metinleri elle okundu: select / insert / grant / drop-create
trigger — hepsi işlem içi. İzli koşu: tek backend pid; `begin` sonrasından `rollback` öncesine 25 iz satırında `xact_start` ve txid sabit;
rollback sonrası yeni `xact_start`. Kesinti: adım 6 başında psql SIGKILL → önkoşul fark=0, işlev 649, geride oturum yok (sunucu geri aldı);
önceki turda lock timeout (M14'te) → fark=0. Pilot notu: oturum havuzu **5432 (session)** kullanılır — bağlantı ve işlem baştan sona tek
backend'de kalır. Ham çıktılar alt ajanın geçici klasöründeydi, saklanmadı; tekrar: aynı komutlar.

**Bekleyen yetki kararları (§16.4) kurulum onayı sayılmaz.**

### 16.9 KS1b kalıcı düzeltme — onaylı işlem kaydı sunucu doğrulamasına kadar korunur (istemci 1.744.973; 19 Aralık; YALNIZ YEREL)

Kullanıcı (a) seçeneğini kalıcı çözüm olarak kabul etmedi: "Kalıcı işlem kaydı, asıl işlemin sunucuda tamamlandığı doğrulanmadan kaldırılmasın …
Yeni onay istemesin, mükerrer işlem üretmesin." Commit model2 `93312192` (istemci + test + çıktı; SQL dosyaları DEĞİŞMEDİ).

**Tasarım (seçim, en küçük değişiklik — mevcut kayıt + çöp kimliği):** onaylanan kararın kaydı (`onay:karar-belirsiz@…`, 972) silinmez,
`asama: "uygulama"`ya geçer (işlemden ÖNCE yazılır). Ürün/cari silmede zincirin ürettiği çöp kaydı (kimlik + içerik) aynı eşzamanlı blokta
kayda konur. Kayıt yalnız sunucu okuması kaynak satırın yokluğunu gösterince silinir (`urunler?id=eq.…&select=id`, `cariler?id=eq.…&select=id`);
"uygulandı (bir kez)" iletisi ancak o zaman. Satır duruyorsa onay panelinde "Tamamla / Yeniden dene": yeni onay istemez, AYNI çöp kaydını
yeniden kullanır (M14 `cop_yaz` aynı kimlik + içerikte eşgüçlü → tek niyet, tek çöp satırı). Yerelde kaynak zaten yoksa yeniden silmez
(silme bekleyen kayıtlardadır). Doğrulayıcısız türler yeniden ÇALIŞTIRILMAZ; kayıt kalır, "Kontrol ettim — kaydı kapat" (günlüğe).

**Aynı çözümleyiciyi kullanan türler (075 `onayUygula`):**

| Tür | Sunucu doğrulaması | Tamamla | Ölçüm |
|---|---|---|---|
| urunSil | var (`urunler` id) | var (aynı çöp kaydı) | KS1, KS1b, KS1b-T, KS1c, KS2 **UYGUN** |
| cariSil | var (`cariler` id) — ürünle aynı kod | var | **ölçülmedi** |
| siparisSil | yok (İptal siparişte `siparisKapat` SİLER — tekrar güvenli değil) | yok | ölçülmedi (KS3 ile aynı doğrulayıcısız kod yolu) |
| uretimSil | yok | yok | ölçülmedi |
| **muhasebeHareketSil / HesapSil / CekSil / HareketGuncelle (mali)** | yok | yok | KS3: **güvence YOK** (aşağıda) |

**Ölçüm** (`k1-ekran-onay-kesinti.js`, `K1E_YALNIZ=ONAYKS K1E_M14=1`, çıktı `cikti/k1-ekran-onay-kesinti.txt`; 972 çıktısı `-972.txt`):

| No | Sonuç |
|---|---|
| KS1 (DELETE işlendi, yanıt gelmeden yeniden yükleme) | **UYGUN** — kesinti anında kayıt VAR (uygulama + çöp kaydı); yeniden açılışta işlem yeniden BAŞLATILMADI, sunucu soruldu → kayıt silindi, tek "uygulandı (bir kez)"; ürün 0, çöp 1, niyet 1/0 |
| KS1c (yapay ikinci çalışma) | **UYGUN** — yazma yok, sunucu aynı |
| **KS1b** (ilk yazma gitmeden yeniden yükleme) | **UYGUN** — kayıt korundu; panel "eksik" + "Tamamla / Yeniden dene"; "uygulandı" YOK; ürün 1, niyet 1/1 |
| **KS1b-T** (Tamamla) | **UYGUN** — DELETE 204; ürün 0, çöp 1 (sunucudaki çöp kimliği kayıttakiyle aynı), niyet 1/0, onay satırı 1→1 (yeni istek yok), kayıt silindi, tek "uygulandı (bir kez)", yerel "silindi" iletisi yok |
| KS2 (aynı tarayıcı, iki sekme) | **UYGUN** — B kilit ekranında 0 istek; DELETE toplam 1, çöp 1 |
| KS3a (mali, Muhasebe ekranı kapalıyken onay) | **UYGUN** — kayıt kapanmadı, "uygulandı" denmedi, panel "doğrulanamıyor (bu cihazda çalıştığı görülmedi)" |
| **KS3a-İ** | **BULGU (açık)** — sayfa yenilenip Muhasebe açıldıktan sonra da işlem ÇALIŞMADI (kasa sunucuda 1 → 1). Görev App belleğinde; yalnız MuhasebeModule açıkken çalışır, yenilemede kaybolur. 973'te kayıt panelde görünür kalır; 972'de kayıt silinirdi (çıkarım, 972'de ölçülmedi) |
| KS3b (mali, onay + Muhasebe açılır) | **UYGUN** — işlem çalıştı (kasa 0); kayıt `maliYerelBitti` ile KALDI ("doğrulanamıyor"), "uygulandı (bir kez)" yok |

**İki ayrı cihaz: ÖLÇÜLMEDİ.** §16.8'deki "(iki cihaz) … OE5 ölçüldü" satırı yalnız ikinci KARARIN sunucuda reddini gösterir; aynı belirsiz
İŞLEMİN iki cihazda çözülmesini göstermez — ölçülmüş sayılmaz.

Diğer: ONAYYK 6/6, ONAY 12/12 (ileti beklentisi "onaylandı ve uygulandı" → "doğrulandı — uygulandı (bir kez)"); senaryolar fazla-onay,
onay-duzenleme, sil-onayi, recete-sil-onay AYNI; birim 163/163; tam regresyon koşulmadı. Pilot istemci `stok-v2/pilot/istemci/atolye-erp-v1.744.973.html`
(sha256 `7f0d000e6a67d0be093a6ef13b4727d12dc3ffaa3b29fb8d7be50d6162551561`). Açık: mali türlerin (KS3a-İ) kalıcı yolu, cari silmenin tarayıcı ölçümü,
sipariş/üretim doğrulayıcısı. Pilot önkoşul çıktısı bu turda da gelmedi; DENE ayrı onayla, UYGULA yok. Bekleyen yetki kararları (§16.4) kurulum onayı sayılmaz.

### 16.10 M18 — onaylı mali işlemler sunucuda (`onay_karar_uygula`) + istemci 1.744.974 + P-7 paketi M12–M18 (19 Aralık; YALNIZ YEREL — pilota UYGULANMADI)

Kullanıcı onayı (koşullarla): eski çek tahsiline bağlı hareketin onaylı silinmesi reddedilir (mevcut çek geri alma yolu kullanılır); değişmiş
hedefte eski onay uygulanmaz, ileti "istek açıldıktan sonra kayıt değişti", yeni istek gerekir; ürün/cari 973 yolunda kalır; M18 M12–M17 ile
aynı son pakete girer. Uygulama dalı commit'i **`c7b4e451`** (`claude/model2-yerel`).

**Güvenceler (istenen altı madde → uygulama):**

| # | İstenen | Uygulama | Kanıt |
|---|---|---|---|
| 1 | Yalnız saat değil, onaya bağlı kalıcı istek kimliği; karar zamanı ayrı | `istek_id = 'ou:' \|\| onay_id` (başka değer M1802); `karar_tarihi` ayrı sütun | Y1 (saat biçimli kimlik 400 M1802) |
| 2 | İstek + hedef + bağlı kayıtlar kilitli, sabit sıra | onay advisory → `onaylar` FOR UPDATE → `onay_uygulama` FOR UPDATE → `tanimlar` tekil FOR SHARE → çek advisory (sıralı) → kasa hesabı advisory (sıralı) → satırlar; ardından `fis_iptal`'in kendi sırası | K1 (kilit beklerken bağlantı kesildi → değişiklik yok), İ1, İ2 |
| 3 | Görüntü yalnız ana satır değil | hareket + hesap + fiş (kas / car satırları = cari karşılığı ve virman) + çek bağları + fiş kuralı + dönem; md5 karşılaştırması | T7, T8a, T13 (M1806) |
| 4 | Tutar / kur / cari karşılığı sunucudan; yeni kural yok | M18 hiçbir tutar HESAPLAMAZ; fişli silme mevcut `fis_iptal` ile kayıtlı satırları iptal eder | T2 (virman iki satır), T3 |
| 5 | `onay_uygulama` istemciden değiştirilemez; okuma yetkili oturuma | tablo hakkı yok (Yönetici dahil INSERT/UPDATE/DELETE 403); 7 sütun SELECT + RLS (isteyen + Yönetici); `hedef` sütunu kapalı | Y1, Y2 |
| 6 | Eski "Onaylandı fakat uygulanmadı" sessizce tamamlanmış sayılmaz | sunucu `inceleme / eski-onay`; istemci panelde "İNCELEME", kapatma "uygulanmış SAYILMADI" | E2, KS3e |

**Mevcut sunucu kuralıyla sınır (bulgu; kod değişmedi):** pilotta fiş kuralı açık (`fis_kural_aktif()`; `fis_satir_koru`) → hareket içeriği
değiştirilemez, fişsiz satır iptal edilemez. Sonuç: **onaylı hareket DÜZELTME hiç uygulanamaz (M1813)** — 973 yolu da sunucuda KR009 ile
düşüyordu; **fişsiz hareketin onaylı silinmesi M1820**. **Mevcut istemciden farklar (bilerek):** M1810 çek bağı fişin çek izinde değilse
ret (kullanıcı koşulu); M1808 yalnız saf mali fiş iptal edilir (istemci karışık fişi yerel alt yükle iptal edebiliyordu); M1819 fişsiz cari
harekete bağlı çek (istemci `fisGeriAl` ile siliyordu); çöp kaydı sunucuda kurulur (özette para sembolü yok). Sipariş/üretim silme onayı bugünkü
istemcide üretilmiyor; gelirse `inceleme / tur-desteklenmiyor`.

**Ölçüm:**

| Takım | Düzenek | Sonuç |
|---|---|---|
| `k1-onay-uygula-m18.js` | gerçek PostgREST 12.2.3, yerel JWT, `m18_taban` + M18 | **36 UYGUN · 0 BULGU** (altı tür olumlu / olumsuz; H1/H2 son adımda zorla hata → karar, mali hareket, çöp, niyet dahil hiçbir tablo değişmedi; K1 kilit beklerken bağlantı kesildi; YK1 istemci vazgeçti, sunucu tamamladı, ikinci çağrı `zaten`; İ1 iki bağlantı aynı onay → uygulandi + zaten; İ2 iki onay aynı hareket → biri M1806). M18 dosyalarından begin/commit kaldırıldıktan sonra yeniden koşuldu: aynı |
| `k1-ekran-onay-kesinti.js` (`K1E_YALNIZ=ONAYKS K1E_M12=0 K1E_M18=1 K1E_KAYNAK=m18_taban`) | Chromium + gerçek-pg-köprü | **12 UYGUN · 0 BULGU**: KS1/KS1b/KS2 (ürün, 973 yolu); KS3a Muhasebe ekranı açılmadan onay → sunucuda bir kez (973 KS3a-İ bulgusu kapandı); KS3f tek yanıt kaybı → istemcinin yeniden denemesi `zaten`; KS3b tüm yanıtlar kayıp → "BİLİNMİYOR", panel belirsiz → yenilemede `zaten`; KS3g istek hiç ulaşmadan yenileme → kayıt korundu, sonra bir kez; KS3d ret → ileti + istek Bekliyor + sunucu değişmedi; KS3e eski kayıt → inceleme; **KS4 iki ayrı tarayıcı bağlamı (ayrı yerel depo) aynı anda → biri uygulandı, öteki zaten, çöp 1** |
| ONAY / ONAYYK | aynı taban | 12/12, 6/6 |
| birim, senaryolar | — | 163/163; fazla-onay, onay-duzenleme, sil-onayi, recete-sil-onay AYNI |

Ölçülmeyenler: **KS3c "gönderilmedi" (yazma kapısı) tarayıcıda ölçülmedi** — bulut bağlıyken gerçek bir yoldan kurulamadı (dal kodda); iki
cihaz yalnız iki tarayıcı bağlamıyla ve köprü üstünden ölçüldü (gerçek GoTrue / PostgREST ile tarayıcıda değil; sunucu tarafı gerçek PostgREST
ile İ1/İ2). Tam regresyon koşulmadı (kullanıcı).

**P-7 paketi (M12–M18):** kurulum M12 → … → M17 → **M18**; geri alma provası 1 **M18** → M17 → M16 → M15 (M18 M15'e bağlı). M18 dosyalarındaki üst
düzey `begin;`/`commit;` kaldırıldı — DENE'nin tek işlemini bölüp commit edebilirdi (öteki paket dosyaları gibi; tek başına `psql -1`). Önkoşula
**satır 13** (M18 nesneleri yok: `onay_karar_uygula`, `onay_uygulama`, `m18_onay_uygulama_arsiv`); 01–12 aynı. Yeni beklenen
`p2-hak-beklenen-1.744.974-m12-m18(-pg17).txt`: 971'e göre `onay_uygulama` (rls açık, tablo hakkı yok) + 7 sütun SELECT (authenticated) + 1 politika
+ 12 işlev (authenticated'a yalnız `onay_karar_uygula` ve RLS'in kullandığı `m18__onay_gorur`; `service_role=x` satırları yerel Supabase varsayılan
hak taklidinden, M14 / M15 yardımcılarıyla aynı — M18 service_role'e hak VERMEZ). Geri alma beklenenleri 971 dosyalarıyla aynı kaldı.
Yerel DENE (k26_k1 kopyası, PG 16): rc=0; öncesi / kurulum / geri-1 / geri-tam **0 fark**, rollback sonrası **birebir**; onaysız → rc=3; arşiv
tablosu önceden varsa önkoşul satır 13 FARK → rc=3, begin'e gelinmedi. Manifest `stok-v2/pilot/p7-paket-manifest-1.744.974.txt` (sha256 `c82f9082…`; 26 dosya,
`sha256sum -c` OK; M12–M17 + 186 `f4f51c89` ile bayt bayt aynı). Yeni / değişen dosyalar:

| Dosya | sha256 |
|---|---|
| `stok-v2/model2/M18-onay-uygula.sql` | `597a5a6f8d4a0a79620578a1d5440c56cf284053f75f6c5549d4880c9c41dedf` |
| `stok-v2/model2/M18-onay-uygula-geri-al.sql` | `c782fb08208086ef7d25866a0b6ed67d3b8576807cc524bcc460f128398e49b4` |
| `stok-v2/pilot/p7-onkosul-salt-okur.sql` | `7992651a1c926714b468825a9b60d83ecd11d6bdadb9849561ef68ebb6e8d104` |
| `stok-v2/pilot/p7-son-paket-dene.sql` | `2c6fc42a9ec60408dd2b852a50f3c130213dca76d6947d76a176a8e5d27ed25d` |
| `stok-v2/pilot/p2-hak-beklenen-1.744.974-m12-m18-pg17.txt` | `63bfde72bf00dc9d93095441b3b917dc7cefc65fee44408bad34af88f239c418` |
| `stok-v2/pilot/p2-hak-beklenen-1.744.974-m12-m18.txt` | `18e1d49c7358b9dc2b60fd3ef8816d41d8b7732907dc1758be03d156374145a1` |
| `stok-v2/pilot/istemci/atolye-erp-v1.744.974.html` | `e67ae282d717ce945019be1b5d3fa43c3163a05aeb400ce2e869a20b0b600a1f` |

Pilot istemcisi `stok-v2/pilot/istemci/atolye-erp-v1.744.974.html` (yayın ve `surum.json` DEĞİŞMEDİ; istemci yalnız pilota bağlanır). M18'siz
sunucuda 974: yeni mali kararda `rpc/onay_karar_uygula` 404 → "M18 kurulmamış — işlem YAPILMADI, karar yazılmadı" (kod okuması; tarayıcıda
ölçülmedi). Pilot önkoşul çıktısı bu turda da gelmedi; DENE ayrı onayla, UYGULA yok. Bekleyen yetki kararları (§16.4) ve paket sabitlemesi
kurulum onayı sayılmaz.

### 16.11 Sabit aday `c7b4e451` — M12–M18 işlem denetimi, pilot önkoşulu, ret tablosu, son aday kapsamı (19 Aralık; YALNIZ YEREL)

Esas: uygulama dalı commit'i **`c7b4e451`** + `stok-v2/pilot/p7-paket-manifest-1.744.974.txt`. Manifestteki 26 dosya commit'ten (`git show
c7b4e451:<dosya>`) ayrı bir klasöre çıkarıldı; `sha256sum -c` **26/26 OK**. Denetim bu çıkarılmış kopyalarda yapıldı (çalışma ağacında değil).

**İşlem / bağlantı denetimi (M18 dahil, BAŞTAN; §16.8'deki M12–M17 denetimi kullanılmadı).** Yöntem: SQL ayrıştırıcı betik — yorumlar, dizeler ve
`$etiket$` gövdeleri ayrılır; üst düzey her deyimin başı `begin / commit / rollback / end / abort / savepoint / release / start transaction /
prepare transaction / set [session] transaction / set session authorization / set role / vacuum / create index concurrently / alter system /
create|drop database / discard / copy` için; gövde ve dizelerin içi (plpgsql, DO, `EXECUTE` metinleri) `commit / rollback / savepoint / dblink /
pg_terminate_backend / pg_cancel_backend / set role / session authorization / copy` için; satır başı `\` meta komutları ayrıca listelenir.
Betiğin yakaladığı yapay bir dosyayla sınandı (üst düzey begin/commit/savepoint, DO içinde commit, EXECUTE içinde dblink, `\c`, `\connect`,
`\!` — hepsi yakalandı). Düz metin çapraz taraması (`grep`) aynı sonucu verdi.

| Dosya grubu | Üst düzey işlem deyimi | Gövde / dinamik metin | psql meta | Bağlantı değiştirme |
|---|---|---|---|---|
| M12–M18 kurulum (7) + geri alma (7) + M14 bakım engeli / kaldır (2) | 0 | 0 | yalnız `M12-…-geri-al.sql`: `\ir ../guvenlik/186-…` | 0 |
| `186-b2-fis-tur-yetkisi-uygula.sql` | 0 | 0 | 0 | 0 |
| `p2-hak-envanteri-salt-okur.sql` | 0 | 0 | 0 | 0 |
| `p7-onkosul-salt-okur.sql` | `begin transaction read only` … `rollback` (kendi salt okur işlemi) | 0 | `\set \if \echo` | 0 |
| `p7-son-paket-dene.sql` | tek `begin` (satır 60) … tek `rollback` (satır 118) | 0 | `\ir \o \if \echo \set` | 0 |

Sonuç: DENE'nin tek işlemini bölen ya da commit eden deyim **yok**; hiçbir dosya bağlantı açmıyor / değiştirmiyor (`\c`, `\connect`, `dblink` 0).
Önkoşul DENE'de yalnız işlem DIŞINDA çağrılır (satır 52: `begin`'den önce; satır 126: `rollback`'ten sonra). M13 geri almasındaki `SET search_path`
satırları işlev tanımlarının özniteliğidir (oturum ayarı değil). Hata olursa `ON_ERROR_STOP` psql'i durdurur, açık işlem sunucuda geri alınır.
Not: M18 dosyalarında `c7b4e451` öncesi üst düzey `begin;`/`commit;` VARDI (§16.10'da kaldırıldı) — eski denetim M18'i kapsasaydı bunu kaçırırdı.

**Pilot önkoşulu (13 satır, salt okur).** Beklenen: satır 01–13 `UYGUN`, `onk|SONUC|fark=0`; satır 02 PG 17, 03 `649|7c26f4b1f160d026a42181b4c8f5e391`,
04 `140|78`, 13 `M18_nesneleri=yok`. Bilgi satırları (onaylar / cek_gorselleri sayısı, başka oturum) karşılaştırılmaz. Çıktı gelmeden DENE YOK.

**Onaylı mali işlemde M18'in reddettikleri — kullanıcı için:**

| Ne yapılamaz | Neden | Mevcut güvenli yol | Kanıt / durum |
|---|---|---|---|
| Kasa / banka / cari hareketini onayla **düzeltmek** (tutar, tarih, açıklama) — M1813 | Fiş kuralı hareketin içeriğini değiştirmeye izin vermez ("Hareket değiştirilemez — fişi iptal edip yeniden kesin") | Hareketi **sil** (saf mali fişse onaylı silme M18'de çalışır; fiş iptal edilir, iz kalır) ve **doğrusunu yeni kayıt olarak gir**. Muhasebe ekranı fişli harekette zaten bunu söylüyor (`205-muhasebe` "fişi düzenlenmez — silin … yeniden girin") | M1813 ölçüldü (T9/T10); silme yolu ölçüldü (T2/T3, KS3) |
| **Fişsiz** (eski yoldan yazılmış) hareketi onayla silmek — M1820 | Fiş kuralı fişsiz satırın iptaline izin vermez; onaysız doğrudan silme de sunucuda düşer (KR009) | Onaylı ya da doğrudan **yol yok**. Tek seçenek karşı kayıt: yeni, fişli ters hareket (normal giriş) — **çıkarım, ölçülmedi** | M1820 ölçüldü (T1). Pilotta fişsiz hareket olup olmadığı **ölçülmedi** |
| **Karışık fiş**in (stok / sipariş / üretim / fatura / hakediş / ayırma / maaş bağı olan) hareketini onayla silmek — M1808 | Onaylı silme yalnız saf mali fişi iptal eder; karışık fişin stok / rezerv yükünü sunucuda yeniden hesaplamak yeni kural olurdu (istenmedi) | İlgili modülün **kendi iptal / geri alma yolu** (fatura iptali, üretim fişi iptali, sevk geri alma …) ya da yetkili kullanıcının fiş iptali (`fis_iptal`, sunucu kurallarıyla) | M1808 ölçüldü (T4); modül yolları bu turda **ölçülmedi** |
| Fişin çek izinde **olmayan** çek bağı (eski tahsil / ciro) — M1810 | Kullanıcı koşulu: onaylı silme reddedilir | Çek kartında **"Son işlemi geri al"** (yetkili kullanıcı) | M1810 ölçüldü (T5); bu yolun pilot fiş kuralı altında çalışması **ölçülmedi** |
| Fişsiz cari harekete bağlı çeki onayla silmek — M1819 | Fişsiz satır iptal edilemez | Aynı çek geri alma yolu; fişsiz satırda sunucu kuralına takılabilir — **ölçülmedi** | M1819 ölçüldü (T17) |

**§16.4 bekleyen yetki seçimleri — DENE sonucundan AYRI.** S-1…S-8 (M13 okuma seçimleri), K-249-1 (resmiUnvan), K-249-4 (hızlı cari ekleme — açık
yetki bulgusu), K-249-8 (stk_hareket okuma), K-249-9 (stk2_hareket okuma) kullanıcı onayı ALMADI. DENE'nin 0 fark vermesi yalnız dosyaların beklenen
hakları kurup geri alındığını gösterir; bu seçimleri onaylamaz. **Dikkat:** S-1…S-8 M13'ün içinde; UYGULA M13'ü kurarsa bu seçimler pilota girer —
UYGULA onayından önce §16.4 kararı ayrıca verilmeli ya da "seçim olarak kalsın" diye açıkça kabul edilmeli. K-249-4 ve sipariş/cari okumasının
modül izni olmadan açık olması "geçti" sayılmaz.

**Pilota geçmeden son aday doğrulamasının kapsamı (mevcut kanıtlarla):**

| Alan | Kanıt | Durum |
|---|---|---|
| Sabit içerik | `c7b4e451`, manifest 26/26 | ölçüldü (bu bölüm) |
| İşlem / bağlantı güvenliği | denetim tablosu yukarıda | ölçüldü (bu bölüm) |
| Kurulum / geri alma (PG 16 yerel, pilot durumu kopyası) | yerel DENE rc=0; öncesi / kurulum / geri-1 / geri-tam 0 fark, rollback birebir; durma yolları rc=3 | ölçüldü (§16.10) — **PG 17 pilotta ölçülmedi** |
| İki kez kurulum, geri alma + yeniden kurulum | M12–M17 (§16.5), M18 (§16.10) | ölçüldü |
| Sunucu davranışı | M18 36/36 (gerçek PostgREST); M14 113, M15 40, M16 49, M17 15 (§16.6; dosyalar `f4f51c89` ile bayt aynı) | ölçüldü |
| İstemci 974 tarayıcı | ONAYKS 12/12 (iki ayrı bağlam dahil), ONAY 12/12, ONAYYK 6/6 — köprü üstünde | ölçüldü |
| İstemci birim / senaryo | birim 163/163; 4 onay senaryosu AYNI; `./yap.sh` temiz | ölçüldü |
| Tam regresyon | son: 971 (`f4f51c89`) 2. koşu rc=0. 972 / 973 / 974 istemci değişiklikleri tam regresyondan **geçmedi** | **açık** (kullanıcı bu turda istemedi) |
| Ölçülmeyenler | KS3c "gönderilmedi"; iki cihaz gerçek GoTrue + PostgREST + tarayıcı ile; 974'ün M18'siz sunucuda davranışı; cari silme tarayıcıda; ret tablosundaki modül / çek geri alma yolları; pilotta fişsiz hareket sayısı | ölçülmedi |
| Pilot kapıları | önkoşul çıktısı → karşılaştırma → DENE (ayrı onay; tek bağlantı / tek işlem / rollback) → beş diff → UYGULA (ayrı onay; dosyası yok) | önkoşul çıktısı **gelmedi** |

### 16.12 PİLOT P-7 — önkoşul (salt okur) 13/13 ve DENE (tek işlem, rollback) — 19 Aralık; yalnız kabul edilen üç satırlık fark (bu pilot); pilotta KALICI DEĞİŞİKLİK YOK

Kullanıcı (19 Aralık): "DENE'yi belirtilen kapsamla onaylıyorum. Komutları adım adım ver. İlk hata veya beklenmeyen farkta dur; hiçbir farkı
otomatik kabul etme. … Pilotta kalıcı kurulum yapma." UYGULA onayı YOK, UYGULA dosyası YOK.

**Çalıştırma ortamı (kullanıcının bilgisayarı).** Windows, MSYS2 UCRT64; git 2.56.1, sha256sum 9.0, psql 19.0 (istemci) → pilot PG 17.
Depo `claude/model2-yerel` dalından tek dal + `--depth 1` + `-c core.autocrlf=false` ile klonlandı (depoda `.gitattributes` yok; autocrlf açık
klon sha256'yı bozardı). `git ls-remote` ve `git rev-parse HEAD` → `c7b4e4514f22da301c7691de71cf8b5165b2cc7a`.
`sha256sum -c stok-v2/pilot/p7-paket-manifest-1.744.974.txt` → **26/26 OK**, FAILED 0. Komutları kullanıcı çalıştırdı; Claude pilota bağlanmadı,
parola görmedi; çıktılar kullanıcının yapıştırdığı metindir.

**Önkoşul (pilot, salt okur; `begin transaction read only` … `rollback`).** `rc=0`. Satır 01–13 hepsi `UYGUN`, `onk|SONUC|fark=0`:

| # | Madde | Pilotta okunan |
|---|---|---|
| 01 | rol | postgres |
| 02 | sunucu PG 17 | evet |
| 03 | public işlev sayısı / izi | `649|7c26f4b1f160d026a42181b4c8f5e391` |
| 04 | public tablo / görünüm | `140|78` |
| 05 | M12–M15 işlevleri | yok |
| 06 | M14–M17 kayıt tabloları + bakım engeli | yok |
| 07 | onaylar RLS / politika | `rls=-`, 0 |
| 08 | cek_gorselleri RLS / politika | `rls=-`, 0 |
| 09 | cek_gorselleri sütunları | `arka_yuz,id,on_yuz` |
| 10 | tanimlar authenticated DELETE / TRUNCATE | D=evet, T=hayır |
| 11 | eski tablolar satır | eski_gorevler=0, eski_modeller=0 |
| 12 | eski tablolar bağımlılık | 0 |
| 13 | M18 nesneleri | yok |

Bilgi (karşılaştırılmaz): `onaylar=0`, `cek_gorselleri=0`; başka oturum `active=0`, `idle_in_transaction=0`.
Sonuç: pilot, 974 paketinin beklediği başlangıç durumunda (yerel k26_k1 kopyası ile aynı iz).
**Çıkarım:** pilotta onay satırı yok → DENE M18'i yalnız YAPI olarak sınar (kurulur, haklar beklenen, geri alma iz bırakmaz); gerçek onay satırında
karar uygulama pilotta **ölçülmeyecek** (kanıtı yerel: M18 36/36, ONAYKS / ONAY / ONAYYK). Pilotta fişsiz hareket sayısı bu önkoşulda yok — **ölçülmedi**.
§16.4 seçimleri bu sonuçtan AYRI (bkz. §16.11).

**DENE (pilot).** Kullanıcı onayı: yukarıdaki alıntı. Kapsam: `p7-son-paket-dene.sql` (`-v onay=DENE`), tek bağlantı / tek işlem, sonunda `rollback`;
beş diff (`--strip-trailing-cr`) + rollback sonrası önkoşul `fark=0`.

İlk deneme klasör yanlış olduğu için (`~`) `psql: … p7-son-paket-dene.sql: No such file or directory`, rc=1 ile bitti: dosya açılamadı, hiçbir SQL
gitmedi (DENE sonucu değil). Boş günlük silindi, doğru klasörde (`stok-v2/pilot`, önceden kalmış `p7-dene-*` yok) yeniden çalıştırıldı.

**Günlük (`p7-dene-pilot-log.txt`, sha256 `2f2fbe63…`):** `0/10` … `10/10` ve `== P7 DENE BİTTİ` var; `ERROR` / `DUR` yok. Kurulum denetimi
`cek_gorselleri_sutunlari= arka_yuz,id,on_yuz,surum |M12_M18_islevleri= 6 /6|M14_M18_tablolari= 3 /3`; `bekleyen_niyet= 0`;
`M12 geri alındı: b2 md5=45338431c58e5a5ee1a74daec66f0212 (186 ile aynı)`. NOTICE 55 satır ("zaten yok / var, atlanıyor"); aynı commit'in yerel DENE'si
(k26_k1 kopyası, PG 16) ile dosya:satır dağılımı aynı (M12 1, M13 8, M14 25, M15 9, M18 3, M14-geri-al 9) — ölçüldü (yerel), pilot satırları elle sayıldı.
**rc:** `echo rc` satırı yapıştırılan metinde YOK — **ekranda görülmedi**. Günlüğün son komutu (önkoşul) fark varsa hata verip çıkar ve günlük BİTTİ'ye
kadar tam → rc=0 **çıkarım**, ölçülmedi.

**Rollback sonrası önkoşul (10/10):** 01–13 `UYGUN`, `onk|SONUC|fark=0` (649 / `7c26f4b1…`, 140 / 78, M12–M18 nesneleri yok, cek_gorselleri sütunları
`arka_yuz,id,on_yuz`). Bilgi: onaylar=0, cek_gorselleri=0, başka oturum 0.

**Beş karşılaştırma:**

| # | Pilot dosyası (sha256) | Beklenen | Sonuç |
|---|---|---|---|
| 1 | `p7-dene-1-oncesi.txt` (`4fc8a2d1…`) | `p2-hak-beklenen-1.744.959-pg17.txt` | **FARK** (diff rc=1) — aşağıdaki 3 satır |
| 2 | `p7-dene-2-kurulum-sonrasi.txt` (`465602e7…`) | `…974-m12-m18-pg17.txt` | **FARK** — aynı 3 satır |
| 3 | `p7-dene-3-geri-m15-m17.txt` (`36833c98…`) | `…971-geri-m15-m17-pg17.txt` | **FARK** — aynı 3 satır |
| 4 | `p7-dene-4-geri-tam-engelli.txt` (`b0e7815c…`) | `…971-geri-tam-engelli-pg17.txt` | **FARK** — aynı 3 satır |
| 5 | `p7-dene-5-rollback-sonrasi.txt` (`4fc8a2d1…`) | `p7-dene-1-oncesi.txt` | **BİREBİR** (`cmp` 0; sha256 aynı) |

Dört farkın her biri yalnız şu: beklenen `varsayilan|public|S` ve `varsayilan|public|r` satırlarında pilotta ek olarak postgres'in KENDİ kayıtları
(`postgres=SELECT,UPDATE,USAGE` / `postgres=DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE`) ve fazladan bir satır
`varsayilan|public|f|postgres=EXECUTE`. Bu, 248 §2.5'teki **AÇIKLANMIŞ FARK**ın aynısıdır (P-3a sonrası pilot P-3: "kalan fark YALNIZ açıklanmış fark …
1312 + 1 satır"; kullanıcı kararı: dokunulmaz; kabul / kaldırma kararı kullanıcıda).
Kanıt (ölçüldü, yerel): dört beklenen dosyaya yalnız bu 3 satırlık değişiklik uygulanıp CRLF'ye çevrilince sha256'ları pilot dosyalarıyla BİREBİR
(`4fc8a2d1`, `465602e7`, `36833c98`, `b0e7815c`) → pilotta başka hiçbir satır farkı yok. Ayrıca `p7-dene-1-oncesi` = P-3a sonrası pilot durumunun yerel
öykünmesi `cikti/p3-daralt-p2-sonra-pg17.txt` (CRLF) ile sha256 BİREBİR — pilotun hak durumu 18 Aralık P-3a'dan beri değişmemiş.
Fark M12–M18'den gelmiyor: 1. dosyada (işlem açılmadan önce) de var ve dört aşamada aynı.

**Hata (Claude'un):** §16.11 ve bu turun yönergesi "beş diff de boş olmalı" dedi; pilot-pg17 beklenen dosyaları yerel öykünmeden üretildiği için bilinen
açıklanmış farkı içermiyordu ve yönerge bunu önceden söylemedi. Kullanıcı farkı görünce diğer karşılaştırmaları da (salt okur, yerel dosyalar) çalıştırdı;
pilota ek bir şey gitmedi.

**Kullanıcı kararı (19 Aralık, sonra):** "Bu üç satırlık postgres varsayılan hak farkını yalnız pebqvacukggzgbdpnpab pilotu için kabul ediyorum.
Hakları değiştirme. Üç satırın tam içeriğini pilotun beklenen karşılaştırmasına açıkça dahil et; genel bir fark süzgeci kullanma. Mevcut dosyaları yeniden
karşılaştır, pilota bağlanıp DENE'yi tekrar çalıştırma. … Çıkış kodunu ölçülmedi bırak; sonraki echo $? eski komutun kodunu kanıtlamaz. Bu kabul, §16.4 yetki
seçimlerini veya UYGULA'yı kapsamaz."

**Pilota özel beklenen dosyalar** (bu dalda `stok-v2/pilot-pebqvacukggzgbdpnpab/`; uygulama dalı ve sabit paket `c7b4e451` / manifest 26 dosya DEĞİŞMEDİ):
`kabul-fark-postgres-varsayilan.txt` üç satırı ve yerine geçtikleri iki satırı AYNEN yazar. Dört dosya = genel pg17 beklenen + yalnız o değişiklik
(betik her iki eski satırın tam bir kez geçtiğini ve `public|f` satırının önceden olmadığını doğruladı); genel dosyayla diff her birinde tam 5 satır
(2 `<`, 3 `>`), başka satır yok. Süzgeç yok — pilot çıktısı bu dosyalarla doğrudan diff'lenir.

| Pilota özel beklenen (LF) | sha256 | Satır |
|---|---|---|
| `p2-hak-beklenen-1.744.959-pg17-pebqvacukggzgbdpnpab.txt` | `0bf9236a194a086eb75e57b79d13601006cd4d078a5bca681a8c3aa6380e94f3` | 1313 |
| `p2-hak-beklenen-1.744.974-m12-m18-pg17-pebqvacukggzgbdpnpab.txt` | `340b1f0f5320e2f6af6f244330a32706f32f5037d23866e39560e8e9ad0efe67` | 1410 |
| `p2-hak-beklenen-1.744.971-geri-m15-m17-pg17-pebqvacukggzgbdpnpab.txt` | `a813e625daed4ffe40330c15fb4b0da5fecdc1c14b646240976d716a6454b718` | 1375 |
| `p2-hak-beklenen-1.744.971-geri-tam-engelli-pg17-pebqvacukggzgbdpnpab.txt` | `502bf328097ef3ae1f109cedc576594614cfa3958f2b8d5078165412db1ce04e` | 1314 |
| `kabul-fark-postgres-varsayilan.txt` | `50d5e35616ba15406fc982b04a3572d4411e2969aab132d1e93326b4f4e9f255` | — |

(959 pilota özel dosyası, P-3a sonrası yerel öykünme `cikti/p3-daralt-p2-sonra-pg17.txt` ile bayt aynı — sha256 `0bf9236a…` ikisinde de.)

**Yeniden karşılaştırma (pilota bağlanılmadı, DENE tekrarlanmadı):** mevcut pilot dosyalarının kullanıcının bildirdiği sha256'ları (CRLF) ile pilota özel
beklenenlerin CRLF hâli karşılaştırıldı: 1 `4fc8a2d1` = `4fc8a2d1`, 2 `465602e7` = `465602e7`, 3 `36833c98` = `36833c98`, 4 `b0e7815c` = `b0e7815c` —
dördü BAYT AYNI (ölçüldü; satır sonu dışında fark yok). 5: `p7-dene-5` = `p7-dene-1` (`cmp` 0, sha256 aynı).

**SONUÇ (pilot P-7 DENE, `c7b4e451`):** yalnız kabul edilen üç satırlık fark var; diğer satırlar eşleşiyor, rollback öncesiyle birebir. Rollback sonrası
önkoşul 13/13 UYGUN, fark=0. **Çıkış kodu: ölçülmedi** (`echo rc` satırı görülmedi; sonraki bir `echo $?` eski komutun kodunu kanıtlamaz).
Haklar DEĞİŞTİRİLMEDİ; pilotta kalıcı değişiklik YOK. Kabul YALNIZ bu pilot (pebqvacukggzgbdpnpab) için; başka proje / yeniden kurulumda geçerli değil.
Bu kabul §16.4 yetki seçimlerini (S-1…S-8, K-249-1/4/8/9) ve UYGULA'yı KAPSAMAZ; UYGULA ayrı onay, UYGULA dosyası yok.

**DENE KAPANIŞI (kullanıcı, 19 Aralık):** "DENE karşılaştırmasını tamamlandı olarak kapat. İsteğe bağlı yerel `diff` komutunu zorunlu yeni adım yapma."
→ P-7 DENE (pilot, `c7b4e451`) TAMAMLANDI; sonuç yukarıdaki SONUÇ satırı. Çıkış kodu ölçülmedi olarak kalır.

### 16.13 Sabit 974 / `c7b4e451` tam regresyon, §16.4 kararları (anlaşılır tablo), P-7 UYGULA dosyası + yerel sınaması (19 Aralık; UYGULA ÇALIŞTIRILMADI)

Kullanıcı: "1. Sabit 974 / `c7b4e451` tam regresyonunun sonucunu sun; henüz koşmadıysa bir kez çalıştır. 2. §16.4'teki açık kararları teknik kodlar
yerine anlaşılır tabloyla sun … Bunlardan sonra aynı sabit paket için UYGULA dosyasını ve kontrollerini hazırla; çalıştırma. Paket değişikliği
gerekiyorsa önce nedenini bildir."

**1. Tam regresyon (bir kez koşuldu).** `./test/kosu.sh`, KOSU_IS=6, uygulama dalı HEAD `c7b4e4514f22da301c7691de71cf8b5165b2cc7a` (koşu öncesi
kaydedildi), istemci 1.744.974: **rc=0** — 285 senaryo AYNI, 0 FARKLI / HATALI / ATLANDI, "tarayıcı testleri temiz"; 163 birim dosyasının hepsi
`kosu.sh` listesinde (liste dışı 0) ve geçti (HATA=0). Hiçbir altın dosya değişmedi (`git status`: yalnız izlenmeyen derleme çıktıları). Bu,
972 / 973 / 974 istemci değişikliklerinin ilk tam regresyonudur (§16.11 tablosundaki "açık" satır kapandı). Yerel; pilotla ilgisi yok.

**2. §16.4 açık kararları — kim neyi görür / yapar.** ("Görüntüleme yetkisi" = kullanıcının o modül için ekrandaki görme izni.)

| Karar | Kim | Ne görür / ne yapabilir | Bugün (974 paketi) | Önerim (seçim) | Onaylanırsa etkisi | Reddedilirse etkisi | UYGULA'ya girer mi? |
|---|---|---|---|---|---|---|---|
| S-1 | Fişler görme yetkisi olan, Cari yetkisi OLMAYAN kişi | Carinin telefonu, vergi no / dairesi, TC kimlik no, adres, il / ilçe, e-posta, e-fatura bilgisi | Görür | Onay | Fatura / irsaliye basabilir; Cari modülü olmayan biri bu kişisel bilgileri görür | Basılı fatura / irsaliyede bu alanlar boş kalır | EVET (M13) |
| S-2 | Stok görme yetkisi olan, Cari yetkisi olmayan | Carinin adresi ve şube adresleri | Görür | Onay | Depo sevk / irsaliye teslim adresini yazabilir | Sevk belgesinde adres boş | EVET (M13) |
| S-3 | Üretim veya Sipariş görme yetkisi olan | Cari kartındaki resim (personel fotoğrafı, firma logosu) | Görür | Onay | Üretim / sipariş ekranında logo / foto görünür | Resim görünmez | EVET (M13) |
| S-4 | Giriş yapan herkes | Siparişin defter tercihi, para birimi ve kur bilgisi (kişisel değil) | Görür | Onay | Teslim / sevk / fiş hesapları her ekranda çalışır | İlgili modülü olmayanın ekranında bu hesaplar eksik | EVET (M13) |
| S-5 | Sipariş, Üretim, Stok veya Fişler görme yetkisi olan | Sipariş kalemleri (ürün, miktar); FİYAT ayrıca gizli kalır (7b-2) | Görür | Onay | Bu dört modül sipariş satırlarını görür | Liste daraltılır; dışarıda kalan modül sipariş satırı göremez | EVET (M13) |
| S-6 | Cari / Muhasebe / Fişler yetkilisi; üretime bağlı satırda Üretim; siparişe bağlı satırda Sipariş veya Stok yetkilisi | Cari hesap hareketleri (tutar maskesi aynen sürer) | Görür | Onay | Üretim / sipariş ekranları kendi hareketlerini görür | Bu ekranlarda bağlı cari hareket görünmez | EVET (M13) |
| S-7 | Para fişi: Cari / Muhasebe / Fişler (+ bağlıysa Sipariş / Üretim); stok fişi: herhangi bir modül görme yetkilisi | Fiş başlıkları | Görür | Onay | Stok fişleri geniş, para fişleri dar görünür | Daraltılan modül fiş listesini göremez | EVET (M13) |
| S-8 | Cari / Muhasebe / Fişler yetkisi OLMAYAN | Fiş listesinde hareketin yalnız kimlik bilgileri (hangi cari, hangi fiş, iptal mi, sipariş / üretim no); kasada yalnız iptal bilgisi; tutar / açıklama YOK | Böyle | Onay | Fiş listesi çalışır, para bilgisi gizli | Bu kişiler fiş listesini hiç göremez ya da daha fazlasını görür (seçime göre) | EVET (M13) |
| K-249-1 | Giriş yapan herkes | Carinin "resmi unvanı" — şahıs carisinde kişinin tam adı olabilir (çıkarım) | Görür | Öneri YOK (karar sizde) | Cari seçicide resmi unvanla arama çalışır | Yalnız Cari yetkilisi görür; seçicide resmi unvanla arama eşleşmez | EVET (M13) |
| K-249-4 | Stok kaydetme yetkili, Cari yetkisi OLMAYAN | Hızlı cari ekleme: unvan + tip ile YENİ cari açabiliyor | Açabiliyor — açık yetki bulgusu, "geçti" sayılmaz | Cari ekleme yetkisi istensin (en dar) | Depo yeni tedarikçi / müşteri açamaz; Cari yetkilisine başvurur | (b) dar ekleme + "onay bekliyor" (onay sistemi pilotta kapalı) ya da (c) bilinçli kabul | HAYIR — paket bunu değiştirmez; karar (a) / (b) ise yeni geliştirme + yeni DENE gerekir |
| K-249-8 | Giriş yapan herkes | ESKİ stok hareketleri: açıklama, cari, cari adı, birim fiyat | Görür (tablo yerelde boş; pilotta sayılmadı — ölçülmedi) | Eski veri taşınmadan hemen önce Stok / Üretim / Sipariş yetkisine bağlansın | Taşıma kararıyla birlikte kapanır | Şimdi bağlamak (paket değişir) ya da kabul | HAYIR (paket değiştirmez) |
| K-249-9 | Giriş yapan herkes | YENİ stok hareketleri: miktar, konum (fiyat / cari yok) | Görür | Kabul | Değişiklik yok | Stok yetkisine bağlanır (paket değişir) | HAYIR (paket değiştirmez) |

**Önemli:** UYGULA M13'ü kurar → S-1…S-8 ve K-249-1 pilota girer. Bu dokuz madde onaylanmadan (ya da "seçim olarak kalsın" diye açıkça kabul
edilmeden) UYGULA çalıştırılmaz. Herhangi biri DEĞİŞİRSE M13 değişir = **paket değişikliği** → yeni sabit commit, manifest, yerel sınama,
pilot DENE yeniden. K-249-4 / 8 / 9 bu paketle değişmez; pilottaki bugünkü durum UYGULA'dan sonra da aynen sürer.

**3. P-7 UYGULA dosyası — paket DEĞİŞMEDİ.** Yeni dosyalar plan dalında `stok-v2/pilot-pebqvacukggzgbdpnpab/` (uygulama dalı / `c7b4e451` /
manifest 26 dosya aynı). Kurulan SQL, `c7b4e451`'in M12…M18 dosyalarıdır (`\ir ../model2/…`, değiştirilmeden).

| Dosya (plan dalı) | sha256 |
|---|---|
| `p7-son-paket-uygula.sql` (158 satır) | `1dbbd8e695c94d93db21a4b88e77df71204a2a7bd15460b1255dbc5bd1b9d5f8` |
| `p2-hak-beklenen-1.744.959-pg17-pebqvacukggzgbdpnpab.txt` | `0bf9236a194a086eb75e57b79d13601006cd4d078a5bca681a8c3aa6380e94f3` |
| `p2-hak-beklenen-1.744.974-m12-m18-pg17-pebqvacukggzgbdpnpab.txt` | `340b1f0f5320e2f6af6f244330a32706f32f5037d23866e39560e8e9ad0efe67` |

Akış ve kontroller (dosya başlığında ayrıntı):
1. Korumalar: `-v onay=UYGULA` şart; `yerel_beklenen=evet` Supabase sunucusunda (supabase_admin rolü varsa) REDDEDİLİR; önkoşul (bağlantı pilot,
   PG 17, iz 649 / `7c26f4b1…`, M12–M18 nesneleri YOK) — fark varsa hiçbir şey açılmadan DUR. İkinci çalıştırma burada durur.
2. Kurulum öncesi P-2 → `p7-uygula-1-oncesi.txt`, pilota özel 959 beklenenle SATIR SATIR (kabul edilen üç satır dosyanın içinde; süzgeç yok);
   beklenen dosyalar 1313 / 1410 satır değilse ya da tek satır fark varsa DUR (işlem açılmadan).
3. `begin` + `lock_timeout 5 s` → M12 … M18 → nesne denetimi (6 / 6, 3 / 3, cek_gorselleri sütunları) → P-2 → `p7-uygula-2-kurulum-sonrasi.txt`,
   İŞLEM İÇİNDE pilota özel 974 beklenenle satır satır; tek satır fark → exception → işlem geri alınır, COMMIT YOK.
4. `commit` (tek kalıcı nokta; dosyada tek üst düzey `begin` ve tek `commit` — `islem-denetim` taraması).
5. Commit sonrası P-2 → `p7-uygula-3-commit-sonrasi.txt`, yeniden karşılaştırma; fark çıkarsa otomatik geri alma YOK (DUR + inceleme; geri dönüş
   M18 → … → M12 geri-al dosyaları ayrı karar). Temiz ise son satır `uygula|SONUC|kuruldu|commit_sonrasi_fark=0`.
Karşılaştırma: psql `\o` çıktısı `\copy` ile oturuma özel GEÇİCİ tabloya okunur (bağlantı kapanınca yok olur; yeni bağlantıda 0 geçici tablo
ölçüldü), satır numarasıyla birebir; yalnız satır sonu `\r` yok sayılır (Windows psql CRLF yazar). `\!`, `\c`, ters tırnak yok. `\copy` psql
değişkeni AÇMAZ (ölçüldü: `:'f'` → "No such file") → dosya adları sabit.

**Yerel sınama (k26_k1 kopyaları, PG 16; `c7b4e451` arşivinden açılan ağaç + bu dosya; yerel beklenen dosyalar aynı adla):**

| # | Durum | Sonuç |
|---|---|---|
| U1 | `onay` yok | rc=3, "hiçbir şey yapılmadı", dosya yazılmadı, önkoşul fark=0 |
| U2 | `onay=DENE` | rc=3, DUR |
| U3 | öncesi beklenende 1 satır farklı | rc=3, `once|fark_satir= 1` + farklı satır basıldı, begin'e gelinmedi, önkoşul fark=0 |
| U4 | kurulum sonrası beklenende 1 satır farklı | rc=3, kurulum + nesne denetimi geçti, `kurulum|fark_satir= 1`, COMMIT YOK; sonra envanter = öncesi (birebir), önkoşul fark=0 |
| U5 | kurulum sonrası beklenende son satır eksik | rc=3, `(yok)` satırı gösterildi, COMMIT YOK, önkoşul fark=0 |
| U6 | mutlu yol, beklenen dosyalar CRLF | rc=0; once 0 / kurulum 0 / commit_sonrasi 0 fark; `uygula|SONUC|kuruldu…`; işlem içi = commit sonrası (cmp); dışarıdan diff 0; kalan geçici tablo 0 |
| U7 | ikinci çalıştırma | rc=3, önkoşul 05 / 06 / 13 FARK (M12–M18 nesneleri var), envanter değişmedi |
| U8 | U6 sonrası geri dönüş (M18 → M15, sonra bakım engeli → M14 → M13 → M12 geri-al) | 971 geri-m15-m17 ve geri-tam-engelli beklenenleriyle 0 fark (PG 16 bakım satırı hariç) |
| U9 | `yerel_beklenen=evet` + supabase_admin rolü var (geçici, sonra silindi) | rc=3, "yerel kip Supabase sunucusunda — DUR", önkoşula gelinmedi |

Bilinen küçük kusur (paket dosyası, değiştirilmedi): ikinci çalıştırmada önkoşulun DUR iletisi "DENE çalıştırılmaz" der (önkoşul DENE için
yazıldı); UYGULA için de doğru yerde durur. **Ölçülmedi:** UYGULA'nın PG 17 / pilotta çalışması; commit sonrası fark dalı (yapay olarak
üretilemedi); Windows psql'de `\copy` + CRLF (yerelde CRLF beklenen dosyayla ölçüldü, Windows'ta değil).

**UYGULA'dan önce kalan kapılar:** (1) §16.4'te UYGULA'ya giren dokuz kararın (S-1…S-8, K-249-1) kullanıcı kararı; (2) ayrı UYGULA onayı;
(3) kullanıcıda: klonda manifest 26 / 26 OK + plan dalından üç dosyanın kopyalanıp sha256 doğrulanması; (4) pilotta başka bağlantı yok. Pilot
istemci 974'ün dağıtımı (HTML) bu dosyanın kapsamında değil — ayrı adım; mevcut yayın ve surum.json değişmez. Edge Function / gün sonu / site
bildirimi kapalı kalır.

### 16.14 M19 belge bağlı okuma + hızlı cari Cari kaydetme + istemci 1.744.975 + P-8 paketi M12–M19 (19 Aralık; YALNIZ YEREL — pilota bağlanılmadı, UYGULA YAPILMADI)

Kullanıcı: "Dokuz seçimi topluca onaylamıyorum. Yukarıdaki dar kapsamları mevcut M13 davranışıyla karşılaştır. Zaten bu şekilde sınırlı olanları
kanıtıyla kapat; yalnız gerçekten geniş kalan yerleri değiştir. S-7'nin kesin modül–fiş türü tablosunu göster. Ayrıca hızlı cari eklemede Cari
kaydetme yetkisi istensin. Eski stok tablosu için veri taşıma beklemeyelim; veri taşımayacağız. Kullanılmadığı doğrulanan yolun gereksiz okuma hakkını
kapat. Yeni stok hareketlerinin miktar ve konumu da ticari bilgidir; Stok veya ilgili Üretim/Sipariş görüntüleme gereksin. Değişen yolları hedefli sına,
yeni sabit paket ve envanteri hazırla. Önceki kanıtları koru. Paket değiştiği için gerekli pilot provasını planla; henüz UYGULA yapma."
Ara sorulara yanıtlar (kullanıcı): stk_hareket **satır kuralıyla kapat** (pilotta satır 0 önkoşul; değilse ayrı karar); **resmi unvan** Cari görüntüleme
yetkilisine; Fişler yetkilisine yalnız erişebildiği belgenin carisi için (fatura / irsaliye); genel erişim yok, diğerleri kısa unvan + kodla arar;
**S-1 ve S-2 daraltılsın** — ilişki kullanıcının sunucuda erişmeye yetkili olduğu fiş / fatura / irsaliye / sevk veya siparişe dayansın, siparişlerin
bugün herkese okunabilmesi adres yetkisi sayılmasın, ilgisiz cari kimliğiyle kişisel bilgi alınamadığı hedefli testle doğrulansın; **S-3** Üretim /
Sipariş görüntülemede kalsın.

**Sabit commit (uygulama dalı `claude/model2-yerel`): `cbec5bb344d23f0bdd0a9609b406f9a272b7e06d`** (önceki sabit `c7b4e451` ve P-7 dosyaları kanıt olarak
DEĞİŞMEDEN durur). Manifest `stok-v2/pilot/p8-paket-manifest-1.744.975.txt` — 29 dosya, `sha256sum -c` 29/29 OK; P-7 manifestiyle ortak dosyaların
özetleri aynı (M12–M18, 186, P-2 sorgusu, 959 / 974 / 971 beklenenleri).

**1. M13 ile karşılaştırma — dar kapsam zaten var mı?** (Kanıt: M13 `test/temiz-kurulum/cikti/k1-okuma-m13.txt` 195/195; M19
`k1-belge-bagli-m19.txt` 93/93; M19'suz ters koşu `k1-belge-bagli-m19-ters.txt` 37/92 — 55 FARKLI, yani sınama M13'teki genişliği yakalıyor.)

| Madde | M13 (974) davranışı | Dar kapsam karşılanıyor mu? | Bu turda |
|---|---|---|---|
| S-1 fatura alanları (telefon, vergi no / dairesi, TCKN, adres, il / ilçe, e-posta, e-fatura) | Fişler / fatura yetkilisi BÜTÜN carilerde görür | HAYIR — ilgisiz cari de açık (ters: fisgor c-ilgisiz FARKLI) | M19: yalnız okunabilen fiş / fatura / sevk / siparişin carisi |
| S-2 adres + şube adresleri | Stok / sevk yetkilisi bütün carilerde | HAYIR | M19: yalnız okunabilen sevk / siparişin carisi |
| S-3 resim | Üretim / Sipariş görüntüleme | EVET (kullanıcı: aynen) | değişmedi |
| S-4 sipariş defter / para birimi / kur sütunları | M13'te sütun kısıtı | EVET | değişmedi |
| S-5 sipariş kalemleri (fiyat ayrı gizli) | Sipariş / Üretim / Stok / Fişler | EVET | değişmedi |
| S-6 cari hareketleri | Cari / Muhasebe / Fişler; bağlı satırda Üretim / Sipariş / Stok | EVET | değişmedi |
| S-7 fiş başlıkları | para fişinde Sipariş: `tur='Satış'` VEYA siparişe bağlı | HAYIR — siparişe bağsız satış fişi açık (ters: sipgor F-S0 FARKLI) | M19: yalnız `siparis_id` dolu |
| S-8 fiş hareket kısaltması | kimlik alanları, tutar / açıklama yok | EVET | değişmedi |
| Resmi unvan (K-249-1) | giriş yapan herkes | HAYIR | M19: Cari görüntüleme; Fişler / fatura yalnız belge bağlı caride |
| Hızlı cari (K-249-4) | Stok / Sipariş kaydetme ile unvan + tip yeni kart (ters: HC1 201) | HAYIR | M19 tetiği (KR040 "cari: kaydetme") + istemci 975 |
| Eski stok hareketi `stk_hareket` (K-249-8) | herkes okur | HAYIR | M19: kısıtlayıcı okuma yok (satır 0 önkoşulu) |
| Yeni stok hareketi `stk2_hareket` (K-249-9) | herkes okur (tablo + 3 görünüm) | HAYIR | M19: Stok ya da ilgili Üretim / Sipariş |

**2. S-7 kesin modül–fiş türü tablosu (M19 sonrası).** Para fiş türleri: Tahsilat, Ödeme, Alış, Satış, Mesai, Maaş, İşçilik, Virman, Gider, Gelir,
Çek cirosu, Çek iadesi, Çek tahsili, Cari virmanı.

| Görüntüleme yetkisi | Para fişleri — M13 (974) | Para fişleri — M19 (975) | Stok ailesi fişleri |
|---|---|---|---|
| Cari / Muhasebe / Fişler | bütün türler | bütün türler | görür |
| Sipariş | `Satış` türü VEYA siparişe bağlı | yalnız siparişe bağlı (her tür) | görür |
| Üretim | yalnız üretime bağlı | yalnız üretime bağlı (değişmedi) | görür |
| Stok | yok | yok | görür |
| diğer (ör. Tanımlar) | yok | yok | yok |

Stok ailesi satırı değişmedi: o ailede yazma M2003 ile kapalı ve pilotta satır 0 (P-8 önkoşul satır 16) — erişilemeyen yol. Ölçüm: S7 sipgor
`["F-S1"]` (F-S0 bağsız satış görünmez), yon / carigor / fisgor üçü, depogor / uretgor / tanimci boş.

**3. Belge bağı (`m19__belge_carileri`).** Kullanıcının okuyabildiği: `stk_fis` (M13 fiş kuralıyla aynı ifade), `stk2_fatura` (`stk2_m8_okur(tur)`),
`stk2_sevk` (`stk2_a5_okur()`), `siparisler` (YALNIZ Sipariş görüntüleme — herkese açık okuma yetki kanıtı sayılmaz). Sayılmayan (seçim, daha dar):
eski `faturalar` json, `stk2_kabul` (görünümü herkese açık), `stk2_mali_fis`, `car_hareket`. Ölçüm: fisgor c-fis / c-sat0 / c-sip görür, c-sevk /
c-fat / c-ilgisiz boş; fisfat c-fat de görür; depogor yalnız c-sevk'in adresi; ilgisiz cari kimliği sevk ekranı sütunlarıyla (`id, unvan, adres, ek`)
istendiğinde boş; doğrudan `cariler?select=adres` 42501; yazma koruması da aynı bağa (W1 bağlı 200, W2 / W3 ilgisiz M1301).
Resmi unvan listesi: fisgor yalnız 3 bağlı caride, sipgor hiçbirinde (6 cari kısa unvan + kodla).

**4. Hızlı cari.** Sunucu: `m19_cari_ekleme_koru` (BEFORE INSERT, b3a2'den sonra): serbest yollar (`b3a2_serbest`), mevcut satıra upsert ve Cari kaydetme
dışında yeni kart KR040 ile reddedilir. Ölçüm HC1 stokkay KR040, HC2 sipkay KR040, HC3 carikay 201, HC4 mevcut satıra upsert reddedilmez.
İstemci 975 (`src/100-app.jsx`): seçenek ve işlev yalnız Cari kaydetme ile; senaryo `test/senaryo-hizli-cari-yetki.js` — yetkisiz kullanıcıda
"+ Yeni tedarikçi tanımla…" YOK; yetkilide var, unvan sorulur, yeni cari Tedarikçi tipiyle seçilir. Ters kontrol: 974'ün 100-app'i ile yetkisiz
kullanıcıda seçenek görünüyor (senaryo çıktısı farklı). İki koşu bayt aynı → altın dosya, `kosu.sh` listesine eklendi.
**Sınır:** site onayı (`22-site-onay-atomik.sql`, pilotta kurulu değil) cari eklerken de Cari kaydetme isteyecek — kurulursa ayrı inceleme.

**5. Stok hareketleri.** `stk_hareket`: kısıtlayıcı `using (false)` okuma politikası; istemci yolları (078, 045) hatasız boş liste (EH ölçümü).
M19 kurulumu satır varsa DURUR (G1; P-8 önkoşul satır 15). `stk2_eski_bakiye_v` (sahip-çalışır, eski tabloyu okur, istemcide kullanılmıyor) okuma hakkı
kaldırıldı (42501). `stk2_hareket`: kısıtlayıcı politika Stok görüntüleme VEYA `m19__stk2_fis_gorur(fis_id)` (üretim işlem fişi / usta hareketi →
Üretim; sevk / sevk satırı → Sipariş); sahip-çalışır üç görünüm (`stk2_hareket_v`, `stk2_fis_v` sayı / depo, `stk2_fis_kullanim_v`) aynı kuralla.
Ölçüm YH: depogor 3 fiş, uretgor yalnız F-UR, sipgor / fissip yalnız F-SV, fisgor / carigor / tanimci boş.

**6. Bilinen sınırlar — DEĞİŞTİRİLMEDİ, karar sizde:** stok bakiyeleri (`stk_bakiye`, `stk2_bakiye_v`), `stk2_usta_hareket` (159 iş ver / teslim miktarı),
`stk2_uretim_fire`, `stk_tahsis` ve yolda / tahsis tabloları, `stk2_fis` başlığının kaynak / hedef deposu (sütun hakkı), `stk2_ihtiyac_v`. Muhasebe
339 banka-excel cari eşlemesi resmi unvanla yapılıyor; yetkisiz kullanıcıda resmi unvan gelmediği için eşleşme zayıflar (çıkarım — ölçülmedi).
Denetim görünümleri (`stk2_denetim_v`, `stk2_a2_denetim_v`, `stk2_a5_denetim_v`) yalnız kod / açıklama / sayı taşır, değişmedi.

**7. Ölçümler (yerel).**

| Ölçüm | Sonuç |
|---|---|
| M19 PostgREST (gerçek PostgREST 12.2.3, yerel JWT; k26_k1 + M12…M19) | 93/93 UYGUN, rc=0 |
| Aynı sınama M19'suz (ters) | 37/92, 55 FARKLI, rc=1 (beklenen) |
| M19 iki kez kurulum / geri-al sonrası | rc=0 / envanter kurulum öncesiyle aynı, dört M13 işlevinin md5'i ve üç görünüm geri |
| Senaryo hizli-cari-yetki | iki koşu aynı; 974 ile ters kontrol farklı |
| Tam regresyon (`KOSU_IS=6 ./test/kosu.sh`, 975 kaynağı; yeni senaryo eklenmeden önce) | 285 senaryo AYNI, 0 FARKLI / HATALI / ATLANDI, "tarayıcı testleri temiz". Çıkış kodu dosyaya yazılmadı — "temiz" satırı `HATA=0` koşuluyla basılır (rc=0 çıkarım) |
| P-8 önkoşul yerel (k26_k1, `yerel_beklenen=evet`) | 16/16 UYGUN, fark=0, rc=0; stk_hareket'e 1 satır eklenmiş kopyada satır 15 FARK, rc≠0 |
| P-8 DENE yerel (k26_k1 kopyası) | rc=0; nesne denetimi 9/9, 3/3, tetik 1/1, politika 2/2, görünüm 3/3, eski bakiye görünümü okuma yok; d1 = 959, d2 = 975, d3 = 974, d4 = 971 geri-m15-m17, d5 = 971 tam-engelli (1. satır hariç), d6 = d1 bayt aynı |
| P-8 UYGULA yerel U1–U10 | aşağıda |

Ölçülmedi: gerçek GoTrue jetonu; gerçek iş akışıyla oluşmuş belge (fikstür en küçük satırlarla); Supabase pg_graphql; Realtime; PG 17 / pilot.

**8. P-8 UYGULA dosyası (plan dalı, pilota özel klasör) — ÇALIŞTIRILMADI.** `p7-son-paket-uygula.sql` ile aynı akış; farklar: önkoşul p8 (16 satır),
kurulum M12 → … → M18 → **M19**, nesne denetimi DENE'ninkiyle aynı, kurulum sonrası beklenen pilota özel 975 (1415 satır). P-7 UYGULA dosyası değişmedi
(kullanılmaz, kanıt). Yerel sınama (çalışma ağacı paketi + k26_k1 kopyaları, PG 16):

| # | Durum | Sonuç |
|---|---|---|
| U1 | `onay` yok | rc=3, hiçbir dosya yazılmadı, önkoşul fark=0 |
| U2 | `onay=DENE` | rc=3, DUR |
| U3 | öncesi beklenende 1 satır farklı | rc=3, `once|fark_satir= 1`, işlem açılmadı |
| U4 | kurulum sonrası beklenende 1 satır farklı | rc=3, nesne denetimi geçti, COMMIT YOK; sonra envanter = öncesi |
| U5 | kurulum sonrası beklenende son satır eksik | rc=3, `(yok)` satırı, COMMIT YOK |
| U6 | mutlu yol, CRLF beklenenler | rc=0; 0 / 0 / 0 fark; `uygula|SONUC|kuruldu|commit_sonrasi_fark=0`; işlem içi = commit sonrası; kalan geçici tablo 0 |
| U7 | ikinci çalıştırma | rc=3, önkoşul 05 / 06 / 13 / 14 FARK, envanter değişmedi |
| U8 | U6 sonrası M19 → M12 geri-al | envanter = 971 tam-engelli beklenen (1. satır hariç) |
| U9 | stk_hareket'te 1 satır | rc=3, önkoşul satır 15 FARK, M12 / M19 işlevi 0 |
| U10 | `yerel_beklenen=evet` + supabase_admin rolü (geçici) | rc=3, "yerel kip Supabase sunucusunda — DUR" |

| Dosya | sha256 |
|---|---|
| `stok-v2/model2/M19-belge-bagli-okuma.sql` | `e85b12b8bfa91561421eff231b1b47d176d85b05e53509c40de3c86e69fd6148` |
| `stok-v2/model2/M19-belge-bagli-okuma-geri-al.sql` | `d02066eb71dcf15ddf74b02d23e15942e421795096eb910a006426365a0514b9` |
| `stok-v2/pilot/p8-onkosul-salt-okur.sql` | `f10adb38fa9a1f5cd52c40d0b17358f365bf957b6a9633c7885e31434e284440` |
| `stok-v2/pilot/p8-son-paket-dene.sql` | `662ff99f788e476d9396e5af49c77d95e9b88121175f7c446d32454a74081a44` |
| `stok-v2/pilot/p8-paket-manifest-1.744.975.txt` | `09a1d64d376d3b3bf0e8db861c7962ede74955d55260896f0004cb5156c3a01a` |
| `stok-v2/pilot/istemci/atolye-erp-v1.744.975.html` | `209289a55b5f983ebdd6f5e80e098141864784b92cc2495c240c022c23854759` |
| plan: `pilot-pebqvacukggzgbdpnpab/p8-son-paket-uygula.sql` (166 satır) | `45681ceaba17f8ac06582f3cfa1a6bab161f5726baa613a9b6b093fa39e7d697` |
| plan: `…/p2-hak-beklenen-1.744.975-m12-m19-pg17-pebqvacukggzgbdpnpab.txt` (1415 satır) | `d9c59f93d362489b4401fddcba7d5ee2f6b36f10f39ea3b6accef29e4677e855` |

Pilota özel 975 beklenen = genel 975 pg17 + yalnız kabul edilen üç satırlık değişiklik (974 pilota özel dosyasıyla aynı dönüşüm); 974 pilota özel
dosyasıyla farkı yalnız M19 satırları: `stk2_eski_bakiye_v` authenticated `S` → `-`; üç m19 işlevi; işlev izi `a70ffaad…` ve sayı 700; iki `m19_okuma`
politikası; `stk_fis m13_okuma` md5'i değişti.

**9. Pilot provası planı (P-8) — her adım ayrı; ilk hata / beklenmeyen farkta DUR; hiçbir fark otomatik kabul edilmez.**
1. **Klon:** `claude/model2-yerel` tek dal, `--depth 1`, `-c core.autocrlf=false`; `git rev-parse HEAD` = `cbec5bb3…`;
   `sha256sum -c stok-v2/pilot/p8-paket-manifest-1.744.975.txt` → 29/29 OK. Plan dalından pilota özel beklenenler (959, 975, 974, 971 × 2) `stok-v2/pilot/`
   klasörüne; sha256'ları bu bölümdeki / §16.12'deki değerlerle doğrulanır.
2. **Önkoşul (salt okur):** `p8-onkosul-salt-okur.sql` → 16/16 UYGUN, `fark=0` beklenir (01–13 P-7 ile aynı; 14 M19 nesneleri yok; 15 `stk_hareket` satır 0;
   16 `stk_fis` stok ailesi satır 0). 15 / 16 FARK ise DUR → ayrı karar (M19 kurulamaz).
3. **DENE (ayrı onay):** `p8-son-paket-dene.sql -v onay=DENE` — tek işlem, sonunda rollback. Altı karşılaştırma (`diff --strip-trailing-cr`):
   d1 `p8-dene-1-oncesi` ↔ 959 pilota özel; d2 `p8-dene-2-kurulum-sonrasi` ↔ **975 pilota özel**; d3 `p8-dene-3-geri-m19` ↔ 974 pilota özel;
   d4 `p8-dene-4-geri-m15-m17` ↔ 971 geri-m15-m17 pilota özel; d5 `p8-dene-5-geri-tam-engelli` ↔ 971 geri-tam-engelli pilota özel;
   d6 `p8-dene-6-rollback-sonrasi` ↔ d1 (birebir). Rollback sonrası önkoşul yeniden `fark=0`.
4. **UYGULA (ayrı onay; bu turda YOK):** `p8-son-paket-uygula.sql -v onay=UYGULA` — §16.13'teki kapılar geçerli; ayrıca bu turda karara bağlanan maddeler
   dışındaki §16.4 seçimleri (S-3 / S-4 / S-5 / S-6 / S-8 — M13'te zaten dar, değişmedi) ve §6 sınırları için kullanıcı kararı.
Pilot istemci 975 dağıtımı (HTML) ayrı adım; mevcut yayın ve surum.json değişmez. Edge Function / gün sonu / site bildirimi kapalı kalır.
Bu bölüm genel stok denetiminin tamamlandığını, mali gizliliğin sağlandığını ya da canlıya hazırlığı İDDİA ETMEZ.

### 16.15 PİLOT P-8 — klon, paket doğrulaması, önkoşul 16/16 (20 Aralık; salt okur — pilotta değişiklik YOK, DENE / UYGULA YAPILMADI)

Komutları kullanıcı kendi bilgisayarında çalıştırdı (Windows, MSYS2 UCRT64). Claude pilota bağlanmadı, parola görmedi. Çıktılar kullanıcının yapıştırdığı metindir.

**1. Klon.** `git ls-remote` ile `claude/model2-yerel` = `cbec5bb344d23f0bdd0a9609b406f9a272b7e06d`. Klon `git clone -c core.autocrlf=false
--single-branch --depth 1` ile `~/atolye-cbec5bb3` klasörüne alındı; `git rev-parse HEAD` = `cbec5bb3…`.
`sha256sum --quiet -c stok-v2/pilot/p8-paket-manifest-1.744.975.txt; echo "rc=$?"` → `rc=0` (aynı komut satırında ölçüldü); OK sayısı 29.

**2. Pilota özel beklenenler.** Plan dalı `git fetch --depth 1 origin claude/485-gecis-plani` → `FETCH_HEAD` = `fac1081f7ed489c204c814493bd3f5b3fd46847d`.
Beş dosya `git show` ile `stok-v2/pilot/` klasörüne aynı adla yazıldı.
İlk doğrulama listesi yapıştırma sırasında bozuldu: heredoc iki kez girildi ve fazladan bir satır listeye geçti (`1 line is improperly formatted`). Bu sonuç kabul
edilmedi. Liste silindi; özetler doğrudan basılıp beklenenlerle karşılaştırıldı.

| Dosya | sha256 | Satır |
|---|---|---|
| 959 | `0bf9236a…` (birebir) | 1313 |
| 971 geri-m15-m17 | `a813e625…` (birebir) | 1375 |
| 971 geri-tam-engelli | `502bf328…` (birebir) | 1314 |
| 974 | `340b1f0f…` (birebir) | 1410 |
| 975 | `d9c59f93…` (birebir) | 1415 |

Beş özet de tam uzunlukta karşılaştırıldı. Ardından paket manifesti yeniden çalıştırıldı: `rc=0`.

**3. Önkoşul (pilot, salt okur).** `p8-onkosul-salt-okur.sql`, `-v proje=pebqvacukggzgbdpnpab`, çıktı `p8-onkosul-pilot-log.txt`
(sha256 `2bfaaea12d2408f821d7c791cfc5e7adc9ca065b07b9d6a5081c34ef581fbacc`). Önceden kalmış günlük yoktu. **rc=0**, aynı komut satırında
`echo "rc=$?"` ile ölçüldü.

| # | Madde | Pilotta okunan | Sonuç |
|---|---|---|---|
| 01 | rol | postgres | UYGUN |
| 02 | sunucu PG 17 | evet | UYGUN |
| 03 | public işlev sayısı / izi | `649|7c26f4b1f160d026a42181b4c8f5e391` | UYGUN |
| 04 | public tablo / görünüm | `140|78` | UYGUN |
| 05 | M12–M15 işlevleri | yok | UYGUN |
| 06 | M14–M17 kayıt tabloları + bakım engeli | yok | UYGUN |
| 07 | onaylar RLS / politika | `rls=-`, 0 | UYGUN |
| 08 | cek_gorselleri RLS / politika | `rls=-`, 0 | UYGUN |
| 09 | cek_gorselleri sütunları | `arka_yuz,id,on_yuz` | UYGUN |
| 10 | tanimlar authenticated DELETE / TRUNCATE | D=evet, T=hayır | UYGUN |
| 11 | eski tablolar satır | eski_gorevler=0, eski_modeller=0 | UYGUN |
| 12 | eski tablolar bağımlılık | 0 | UYGUN |
| 13 | M18 nesneleri | yok | UYGUN |
| 14 | M19 nesneleri | yok | UYGUN |
| 15 | `stk_hareket` satır | 0 | UYGUN |
| 16 | `stk_fis` stok ailesi satır | 0 | UYGUN |

Bilgi satırları (karşılaştırılmaz): onaylar=0, cek_gorselleri=0; başka oturum active=0, idle_in_transaction=0. `onk|SONUC|fark=0`.

**Sonuç.**
- Pilot, 975 paketinin beklediği başlangıç durumunda. 01–13, P-7 önkoşuluyla (§16.12) aynı; pilotun durumu 19 Aralık'tan beri değişmemiş.
- Satır 15 ve 16 0 olduğu için M19'un kurulum koruması (eski stok hareketi satırı varsa DUR) pilotta tetiklenmeyecek.
- Pilotta stok ailesi fiş satırı olmadığı için S-7'nin stok dalı fiilen boş.
- Pilotta kalıcı değişiklik yok. Sıradaki adım P-8 DENE; kullanıcının ayrı onayıyla yapılır.

### 16.16 PİLOT P-8 DENE — tek bağlantı, tek işlem, ROLLBACK; altı karşılaştırma 0 fark (20 Aralık; pilotta KALICI DEĞİŞİKLİK YOK, UYGULA YAPILMADI)

Kullanıcı (20 Aralık): "P-8 DENE'yi belirtilen kapsamla onaylıyorum. … Tek bağlantı ve tek işlem sonunda ROLLBACK olsun. İlk hata veya beklenmeyen
farkta dur. Altı karşılaştırmanın sonucunu, DENE çıkış kodunu ve rollback sonrası önkoşulun yeniden fark=0 olduğunu kaydet. Çıkış kodunu ilgili komutun
hemen ardından al. Kalıcı kurulum yapma."
Komutları kullanıcı kendi bilgisayarında çalıştırdı (Windows MSYS2 UCRT64, `~/atolye-cbec5bb3/stok-v2/pilot`, sabit commit `cbec5bb3`, §16.15). Claude
pilota bağlanmadı, parola görmedi. Çıktılar kullanıcının yapıştırdığı metindir.

**Tek işlem — ölçüm öncesi denetim (sabit paket).** `p8-son-paket-dene.sql` dosyasında tek `begin;` (satır 53) ve tek `rollback;` (satır 136) var;
`commit`, `\c` ve `\!` yok. Çağrılan M12–M19 ve geri alma dosyalarında işlem denetimi 0. Önkoşul (başta ve 11/11'de) kendi salt okur işlemiyle,
ana işlemin dışında çalışır. Önceden kalmış `p8-dene-*` dosyası 0.

**DENE çıkış kodu: `rc=0`.** `psql … -f p8-son-paket-dene.sql > p8-dene-pilot-log.txt 2>&1; echo "rc=$?"` — aynı komut satırında, psql'in hemen
ardından ölçüldü. Günlük (`p8-dene-pilot-log.txt`) sha256 `86f139a205aa578a1b8b6137849cd1242777f8f9a91d18fdac7a1470a4f1a271`.
Günlükte `1/11` … `11/11` ve `== P8 DENE BİTTİ` var; `ERROR` yok. `DUR` yalnız BİTTİ satırının metninde geçiyor.

Günlükte okunanlar:
- Başlangıç önkoşulu: 16/16 UYGUN, `fark=0`.
- Kurulum denetimi: `cek_gorselleri_sutunlari= arka_yuz,id,on_yuz,surum |islevler= 9 /9|tablolar= 3 /3|M19_tetik= 1 /1|M19_politika= 2 /2|M19_gorunum= 3 /3|stk2_eski_bakiye_v_okur= f`.
- `geri0|M19_tetik_politika_gorunum_izi= 0`.
- `geri|bekleyen_niyet= 0`.
- `M12 geri alındı: b2 md5=45338431c58e5a5ee1a74daec66f0212 (186 ile aynı)`.

**Rollback sonrası önkoşul (11/11): 01–16 UYGUN, `onk|SONUC|fark=0`.** İşlev 649 / `7c26f4b1…`, tablo 140, görünüm 78; M12–M19 nesneleri yok;
cek_gorselleri sütunları `arka_yuz,id,on_yuz`; stk_hareket 0, stok ailesi fişi 0.

**Altı karşılaştırma** (her birinin çıkış kodu aynı komut satırında alındı):

| # | Pilot dosyası (sha256, CRLF) | Beklenen | Komut | Sonuç |
|---|---|---|---|---|
| d1 | `p8-dene-1-oncesi.txt` (`4fc8a2d1…`) | `p2-hak-beklenen-1.744.959-pg17-pebqvacukggzgbdpnpab.txt` | `diff --strip-trailing-cr` | **rc=0, fark yok** |
| d2 | `p8-dene-2-kurulum-sonrasi.txt` (`5840c0ff…`) | `…975-m12-m19-pg17-pebqvacukggzgbdpnpab.txt` | `diff --strip-trailing-cr` | **rc=0, fark yok** |
| d3 | `p8-dene-3-geri-m19.txt` (`465602e7…`) | `…974-m12-m18-pg17-pebqvacukggzgbdpnpab.txt` | `diff --strip-trailing-cr` | **rc=0, fark yok** |
| d4 | `p8-dene-4-geri-m15-m17.txt` (`36833c98…`) | `…971-geri-m15-m17-pg17-pebqvacukggzgbdpnpab.txt` | `diff --strip-trailing-cr` | **rc=0, fark yok** |
| d5 | `p8-dene-5-geri-tam-engelli.txt` (`b0e7815c…`) | `…971-geri-tam-engelli-pg17-pebqvacukggzgbdpnpab.txt` | `diff --strip-trailing-cr` | **rc=0, fark yok** |
| d6 | `p8-dene-6-rollback-sonrasi.txt` (`4fc8a2d1…`) | `p8-dene-1-oncesi.txt` | `cmp` | **rc=0, bayt aynı** |

Ek tutarlılık (ölçüldü, yerel):
- Pilota özel beş beklenen dosyanın CRLF hâlinin sha256'sı pilot dosyalarıyla birebir aynı: d1 `4fc8a2d1`, d2 `5840c0ff`, d3 `465602e7`, d4 `36833c98`, d5 `b0e7815c`.
- d1 / d3 / d4 / d5 özetleri P-7 DENE'nin (§16.12) karşılık gelen dosyalarıyla aynı. Bu yüzden M19'un geri alınması pilotu 974 durumuna, ardından 971 durumlarına iz bırakmadan döndürüyor.
- Kabul edilen üç satırlık postgres varsayılan hak farkı, pilota özel beklenen dosyaların içinde olduğu için ayrıca görünmedi. Süzgeç kullanılmadı.

**SONUÇ (pilot P-8 DENE, `cbec5bb3`):**
- DENE `rc=0`.
- Altı karşılaştırmanın altısı da 0 fark; rollback sonrası durum kurulum öncesiyle bayt aynı.
- Rollback sonrası önkoşul 16/16, `fark=0`.
- Pilotta kalıcı kurulum YOK.

Bu sonuç UYGULA onayı değildir. §16.4 / §16.14'teki seçimleri ve bilinen sınırları (§16.14 madde 6) kapsamaz.
**Ölçülmedi:** pilotta gerçek kullanıcı jetonuyla okuma / yazma davranışı (DENE yalnız yapıyı ve hakları sınar; davranış kanıtı yerel PostgREST sınamasıdır,
§16.14); pilot istemci 975 dağıtımı.

### 16.17 M20 stok / sipariş defteri / cari hareket / fiş hareketi okuma daraltması + istemci 1.744.976 + P-9 paketi M12–M20 (20 Aralık; YALNIZ YEREL — pilota bağlanılmadı, UYGULA HAZIRLANMADI / ÇALIŞTIRILMADI)

Kullanıcı (20 Aralık): "Tablodaki dar seçenekleri tek pakette uygula. Önce G-5'in sütun haklarını ölç; açık olduğunu varsayma. … S-6'nın önceki
koşulu: Üretim/Sipariş/Stok yetkisi yalnız kendi modülündeki işe bağlı cari hareketlerini açar; genel cari hareket erişimi vermez. … S-3 ve S-5'i
yeniden açma. Eksik iki testi de bu son paket üzerinde çalıştır … Boş eski tablo yanıtı, geri alma denetimini gevşetmesin. Hedefli testlerden
sonra yeni manifest ve envanteri sabitle. Ardından son adayda bir kez tam regresyon; pilotta tek güncel DENE planla. Yeni özellik ekleme, UYGULA
çalıştırma." S-3 ve S-5 açılmadı; mevcut kararlar yeniden onaya sunulmadı.

**1. G-5 ölçümü (önce, varsayımsız).** Pilot durumu kopyası (k26_k1) ve tk_su: `stk2_fis` tablo düzeyi SELECT authenticated'da YOK; sütun SELECT 16 / 18
(`olusturan`, `iptal_eden` YOK — M7b4 kimlik sütunu daraltması); politika `m1_okuma` = true (her oturum açmış kullanıcı tüm başlıkları okuyordu).
Yani G-5 "açık" idi ama yalnız 16 sütunla. Pilotta aynı ölçüm P-9 önkoşulunun **18. satırı** (farklıysa DUR; ölçülmedi — pilotta henüz koşulmadı).

**Ölçümün yan bulgusu (M20 öncesinden kalan kusur, daha önce belgelenmemişti).** Aynı M7b4 daraltması `stk2_uretim_islem.olusturan`'ı da kapattığı
için çağıranın haklarıyla çalışan `stk2_uretim_geri_engel` → `stk2_uretim_geri_v` **herkes için** (Yönetici dahil) 42501 veriyordu (tk_su, m20_su,
k26_k1'de ölçüldü). Sonuç: 159 Malzeme ekranındaki `uretimOku` toplu okuması "Üretimin malzeme hesabı okunamadı" ile düşer. M20'nin tanımlayıcı engel
sarmalayıcısı bunu yan etki olarak giderir (P bölümü 20 ekran okuması 200; M20'siz ters koşuda FARKLI).

**2. M20 içeriği (`stok-v2/model2/M20-stok-okuma-daralt.sql`, 338 satır; geri alma `…-geri-al.sql`, 147 satır).**

| Kod | Ne yapıldı |
|---|---|
| S-4 | `siparisler` defter alanları (`defter_tercihi`, `kayit_para_birimi`, `kayit_kurlari`) doğrudan okumaya kapandı; `siparisler_oku` bunları S-5'in modül kümesiyle (`siparis`, `uretim`, `stok`, `fisler`) gösterir, dışında maskeler (`m20__siparis_defter_maskele`); yazma koruması bu üç alanı Üretim / Stok / Fişler görüntülemesi olmadan değiştirmeyi M1302 ile reddeder (Sipariş görüntüleme önceki gibi geçer) |
| S-6 | Önceki koşul uygulandı: `car_hareket` `m13_okuma` politikasının sipariş dalı yalnız Sipariş görüntülemesine bağlı; `cari_hareketleri_oku` `g_sp` yalnız `siparis`. Üretim / Stok yetkisi genel cari hareketi açmaz (mevcut kod Stok / Üretim'i de sayıyordu — aynı pakette düzeltildi) **— 746419b5'te değişti: sipariş dalı artık `siparis_no` doluluğuna değil `m20__car_siparis_bagli`'ye bağlı (§16.19).** |
| S-8 | `fis_listesi_oku` fiş hareketlerini `m20__fis_hareket_kis` ile süzer: Sipariş yalnız `siparis_no`'lu, Üretim yalnız `uretim_id`'li cari satırlarını görür, yalnız kimlik alanları; kasa satırı yalnız fiş kullanıcının modülüne bağlıysa ve yalnız `{id, iptal}`; ilgisiz satırlar kapalı, `gizliAlanlar` eklenir **— 746419b5'te değişti: sipariş dalı artık `siparis_no` doluluğuna değil `m20__car_siparis_bagli`'ye bağlı (§16.19).** |
| G-1 | İstemcinin kullanmadığı 14 tablo + 4 görünümde authenticated / anon SELECT kaldırıldı (istemci kaynak taraması + gerçek ekran okumaları) |
| G-2 | `stk2_bakiye_v`, `stk2_depo_durum_v`, `stk2_ayirma_oneri_v`, `stk2_kabul_v` → Stok görüntüleme |
| G-3 | `stk2_usta_v`, `stk2_uretim_ihtiyac_v`, `stk2_uretim_tuketim_v` + `stk2_usta_hareket` (kısıtlayıcı `m20_okuma`) → Stok ya da Üretim |
| G-4 | `stk2_ihtiyac_v`, `stk2_tahsis_v`, `stk2_yolda_v`, `stk2_ihtiyac_fis_v` → Stok tümü; Üretim yalnız `sahip_tur='uretim'`; Sipariş yalnız `satis_kalem`. `stk2_kalem_esleme_v` → Stok ya da Sipariş |
| G-5 | `stk2_fis` kısıtlayıcı `m20_okuma` + `stk2_fis_v` → `m19__stk2_fis_gorur` (Stok; üretime bağlı fiş Üretim; sevk fişi Sipariş) |
| GE | `stk2_uretim_geri_engel` tanımlayıcı sarmalayıcı: Stok / Üretim görüntüleme ya da Stok silme yoksa M2090 satırı; varsa iç işlevin satırları. `stk2_uretim_geri_v` M3 metniyle aynı |

Görünümler: 13 görünüm `m20__<ad>_ic` adına taşındı (hakları kaldırıldı), eski adla ince kural görünümü kuruldu. **Bu turda bulunan ve düzeltilen
hata (Claude'un):** ilk sürümde yeni ince görünümler şemanın varsayılan haklarını aldı (authenticated `SIUDTRG`; 975'te `S------`). Görünümler
kendiliğinden güncellenemediği için yazma reddediliyordu (ölçüldü: `cannot delete from view`, INSTEAD OF tetik 0), yine de hak şekli eski görünümlerle
aynı olsun diye M20 önce `revoke all … from public, anon, authenticated, service_role`, sonra yalnız `grant select … to authenticated` yapar. Envanter
farkı tam olarak bu 13 satırdı; düzeltmeden sonra iki hedefli test yeniden koşuldu.

**3. İstemci 1.744.976 (yalnız `src/078-fis-kes.jsx` `uretimAdimiSunucudaGecerliMi`).** Eski model üretim adımı geri alınırken (100 BAYAT yolu)
denetim `stk_hareket` boş döndüğünde "geçerli fiş yok" (false) diyordu; M19 bu tabloyu okumaya kapattığı için boş yanıt artık kanıt değil. Fiş
sorgusu `aile`'yi de okur; stok ailesinden fiş varsa ve hareket doğrulanamıyorsa `null` (doğrulanamadı → değişiklik yapılmaz), yalnız para / fişsiz
durumda önceki `false`. Gevşeme yok: 975 metniyle aynı sayfada karşılaştırıldı (U1 975=false → 976=null). Bilinen sınır (M13'ten beri, düzeltilmedi):
kullanıcı para fişi başlığını / cari satırlarını göremiyorsa sonuç false; üretim cari satırlarının `uretim_id` taşıyıp taşımadığı **ölçülmedi**.

**4. Hedefli sınamalar (gerçek PostgREST, gerçek Chromium; PG 16 yerel).**

| Test | Taban | Sonuç |
|---|---|---|
| `test/temiz-kurulum/k1-stok-okuma-m20.js` — A 16 yol × 8 kullanıcı; B kapalı yollar 42501; C yetkisiz kullanıcıda tablo / görünüm / RPC hepsi boş ya da 42501, `stk2_iz` `gorunur:false`; D S-4; E S-6; F S-8; G engel (M2090, Stok silme geri almayı yapamaz, yetkili geri alma 200); P 20 gerçek ekran okuması (159 malzeme / iş ver / teslim / kabul, 325) Stok / Üretim / geri alma / Yönetici için 200; I 088 sorgusu | tk_su + M12..M19 + fikstür + M20 | **195/195 UYGUN, rc=0** |
| aynı, M20'siz (ters) | tk_su + M12..M19 + fikstür | 78/195, rc=1 (beklenen: daraltma yokken FARKLI; P'de `stk2_uretim_geri_v` herkes için 42501 — yukarıdaki kusur) |
| `test/temiz-kurulum/k1-ekran-m20.js` — açılışta eski stok okuması (A1 `stok_hareketleri` 200 / 0 satır, A2–A4 yazma yok / hata yok, A5 veri parmak izi aynı) + üretim adımı geri alma denetimi U1–U4 (Yönetici ve planlama) | k26_k1 + M12..M20 + fikstür | **25/25 UYGUN, rc=0** |

Ölçülmedi: gerçek GoTrue jetonu (köprü yerel jeton); Supabase pg_graphql; Realtime; gerçek iş akışıyla oluşmuş eski model fişi; 100 BAYAT yolunun
düğmeden tetiklenmesi; PG 17 / pilot. Kapsam dışı (değişmedi): üretim kayıtları (`stk2_uretim_islem` / `_v` fis_no, `stk2_a3_uretim_sayim`), reçete
(`stk2_recete_ihtiyac`, `stk2_teslim_tuketim`), tartım, hurda, fatura / sevk görünümlerinin kendi kuralları. M19 testi `k1-belge-bagli-m19`
`stk2_fis_v`'nin her kullanıcıya 3 başlık döndürmesini bekler; M20 bunu bilerek değiştirir — o test M19 kanıtı olarak durur, M20 sonrası beklentisi
`k1-stok-okuma-m20` A bölümündedir.

**5. Envanter ve paket.** M20 + geri-al sonrası envanter M19 durumuyla birebir (1414 satır; görünüm / işlev / politika / hak eşit). 975 → 976 farkı:
13 `m20__*_ic` görünümü (hak yok), 18 G-1 nesnesinde authenticated `S` → `-`, 3 m20 işlevi, `stk2_uretim_geri_engel` yeni gövde, `car_hareket m13_okuma`
md5'i, iki `m20_okuma` politikası, `siparisler` üç sütun hakkı ve `stk2_yolda_coz_belge` 10 sütun hakkı kalktı, işlev sayısı 700 → 703, görünüm 78 → 91.
Pilota özel 976 beklenen = genel 976 pg17 + yalnız kabul edilen üç satırlık değişiklik (975 pilota özel dosyasıyla aynı dönüşüm; formül 975'e
uygulanınca 975 pilota özel dosyayı bayt bayt verir). Bu kabul §16.4 yetki seçimlerini ya da UYGULA'yı kapsamaz.

| Dosya | sha256 |
|---|---|
| `stok-v2/model2/M20-stok-okuma-daralt.sql` (338 satır) | `3e00afca981a4bedfd7cbbbe719b961bbee3c7f9f1bd67231d7cb87cf214657b` |
| `stok-v2/model2/M20-stok-okuma-daralt-geri-al.sql` (147 satır) | `8913c98fd3d79cc69dd133fba7d842c28c41c9c812efb8473db71f8c61f06f2e` |
| `stok-v2/pilot/p9-onkosul-salt-okur.sql` (110 satır) | `57b836c9fd674ed26056a21b7db1fb10a8794b6c0be87646fb6ad56878295440` |
| `stok-v2/pilot/p9-son-paket-dene.sql` (199 satır) | `17fd46d293ed0fbde6a8c12717633d7833577574799cf596987cb59242963940` |
| `stok-v2/pilot/p9-paket-manifest-1.744.976.txt` (34 kayıt) | `960bb834427c3ac96252e106e6ddafe594d700cbd41fb947f77f7f329727a870` |
| `stok-v2/pilot/p2-hak-beklenen-1.744.976-m12-m20.txt` (1419 satır, PG 16) | `957976b6c67dce7a425e2622033c823e09ed5f7057375872f42d99907709f965` |
| `stok-v2/pilot/p2-hak-beklenen-1.744.976-m12-m20-pg17.txt` (1419 satır) | `496ac71b7d69fba4385c0110520dde2e419c3e6cd5bb83e321f1850096014536` |
| plan: `pilot-pebqvacukggzgbdpnpab/p2-hak-beklenen-1.744.976-m12-m20-pg17-pebqvacukggzgbdpnpab.txt` (1420 satır) | `cfac4b397b6deeaf0cefc3ebea261676624a196a81733a9381abb7bb874402db` |
| `stok-v2/pilot/istemci/atolye-erp-v1.744.976.html` | `5cc9fe87a229332db5caa55572db43dda389258f15b460101c018791dd0f278b` |
| `test/temiz-kurulum/k1-stok-okuma-m20.js` | `d3e7b7fcab45ca81786cb3f5eb14038e13c65cc933dfa3205f70c2e5d5173374` |
| `test/temiz-kurulum/k1-ekran-m20.js` | `0f4335f9f5fa9e8252d8214325f79a9c872aca75a066b35d45cc03841a49cc95` |

M12–M19, 186 ve 959 / 971 / 974 / 975 beklenen dosyaları P-8 manifestiyle bayt bayt aynı (manifestler karşılaştırıldı). P-8 dosyaları kanıt olarak durur.

**6. Yerel P-9 provası (k26_k1 kopyası, PG 16, `yerel_beklenen=evet`).** Önkoşul 18/18 UYGUN, fark=0. DENE rc=0: P-8 kurulum denetimi geçti; M20 denetimi
`islev 3/3, ic_gorunum_kapali 13/13, ince_gorunum_yalniz_select 13/13, politika 2/2, engel_tanimlayici t, G1_kapali 18/18, S4_defter_sutun_kapali 3/3`;
M20 geri alma izi 0; M19 izi 0; bekleyen niyet 0. Yedi karşılaştırma (yerel PG 16 olduğundan 1. `bakim|surum` satırı hariç) d1 959, d2 976, d3 975, d4 974,
d5 971 geri-m15-m17, d6 971 tam-engelli: hepsi AYNI; d7 rollback sonrası = öncesi BİREBİR; kurulum sonrası envanter yerel 976 beklenenle BİREBİR.
Durma yolları: `onay` yok → rc=3; `proje` yok → rc=3; M20 kurulu tabanda önkoşul 11 FARK → rc=3; `stk2_fis.olusturan`'a geçici hak verilmiş kopyada
satır 18 FARK → rc=3.

**7. Tam regresyon (son aday, bir kez).** `KOSU_IS=6 ./test/kosu.sh`, 976 aday çalışma ağacı (M20 hak düzeltmesinden sonra): **rc=0** — 286 senaryo AYNI (975 turundaki 285 + M19 turunda eklenen `hizli-cari-yetki`), 0 FARKLI / HATALI / ATLANDI, "tarayıcı testleri temiz"; birim testlerinin hepsi geçti; `altin-*.txt` değişmedi. Bu regresyon istemci senaryolarını sınar; M20 sunucu davranışı §4'teki iki hedefli testle sınandı. **Hata (Claude'un):** belge yazılırken tırnaksız heredoc yüzünden `./test/kosu.sh` istemeden ikinci kez, tarayıcı yolu verilmeden koştu; izlenen dosya değişmedi, kalan süreç yok — geçerli sonuç yukarıdaki ilk koşudur (tek tam regresyon).

**8. Pilot P-9 DENE planı — TEK DENE; her adım ayrı; ilk hata / beklenmeyen farkta DUR; hiçbir fark otomatik kabul edilmez.** DENE ayrı onay ister;
UYGULA bu turda hazırlanmadı (seçim: istenen yalnız DENE planı) ve ayrıca DENE + ayrı UYGULA onayı gerekir. Kullanıcı bilgisayarı (Windows, MSYS2 UCRT64),
yönetim bağlantısı `aws-1-eu-west-1.pooler.supabase.com:5432`, kullanıcı `postgres.pebqvacukggzgbdpnpab`, `PGSSLMODE=require`, parola yalnız psql `-W`
sorusuyla (komuta / dosyaya yazılmaz). Edge Function yok; gün sonu ve site bildirimi kapalı; yayın ve `surum.json` değişmez.

1. **Klon + sabit commit:** yeni klasöre klonla, `claude/model2-yerel` dalının `3099aeb60081fab12d40048b46f17b017454a67a` commit'ini `git checkout --detach` ile sabitle; `git rev-parse HEAD` bununla aynı olmalı.
2. **Paket doğrulaması:** depo kökünden `sha256sum -c stok-v2/pilot/p9-paket-manifest-1.744.976.txt` → 34 / 34 OK; plan dalından pilota özel 976 dosyası
   `cfac4b39…` (1420 satır) ve 959 / 974 / 975 / 971 pilota özel dosyaları §16.12 / §16.14 tablolarındaki sha256 ile.
3. **Önkoşul (salt okur):** `cd stok-v2/pilot` → `psql -X -At -W -v ON_ERROR_STOP=1 -v proje=pebqvacukggzgbdpnpab -f p9-onkosul-salt-okur.sql` →
   18/18 UYGUN, `onk|SONUC|fark=0` (01–16 P-8 ile aynı; 17 M20 nesneleri yok; 18 G-5 hakları yerel ölçümle aynı). Satır 18 FARK ise DUR (G-5 yeniden ölçülür).
4. **DENE (ayrı onay):** aynı klasörde `psql -X -At -W -v ON_ERROR_STOP=1 -v proje=pebqvacukggzgbdpnpab -v onay=DENE -f p9-son-paket-dene.sql`; tek bağlantı,
   tek işlem, sonunda ROLLBACK; `kurulum` ve `kurulum_m20` satırları yukarıdaki değerlerle aynı olmalı; rc≠0 ise DUR.
5. **Yedi diff (`diff --strip-trailing-cr`, P = plan dalı `stok-v2/pilot-pebqvacukggzgbdpnpab/`):**
   d1 `p9-dene-1-oncesi.txt` ↔ P `…959-pg17-pebqvacukggzgbdpnpab.txt`; d2 `p9-dene-2-kurulum-sonrasi.txt` ↔ P `…976-m12-m20-pg17-pebqvacukggzgbdpnpab.txt`;
   d3 `p9-dene-3-geri-m20.txt` ↔ P `…975-m12-m19-pg17-pebqvacukggzgbdpnpab.txt`; d4 `p9-dene-4-geri-m19.txt` ↔ P `…974-m12-m18-pg17-pebqvacukggzgbdpnpab.txt`;
   d5 `p9-dene-5-geri-m15-m17.txt` ↔ P `…971-geri-m15-m17-pg17-pebqvacukggzgbdpnpab.txt`; d6 `p9-dene-6-geri-tam-engelli.txt` ↔ P `…971-geri-tam-engelli-pg17-pebqvacukggzgbdpnpab.txt`;
   d7 `p9-dene-7-rollback-sonrasi.txt` ↔ `p9-dene-1-oncesi.txt`. Hepsi rc=0 beklenir; ilk farkta DUR, fark satırları olduğu gibi raporlanır.
6. **Önkoşul yeniden** (DENE'nin 12. adımı zaten yapar): fark=0 — pilotta kalıcı değişiklik olmadığının kanıtı.

Kurallar: yönetim bağlantısıyla JWT iddiası / rol taklidi gerçek tarayıcı–JWT–PostgREST sınamasının yerine geçmez, raporda ayrı gösterilir. Eski gerçek
adresli auth hesabı ve bekleyen demeti gönderilmez, silinmez, değiştirilmez. Postgres varsayılan kayıtlarına dokunulmaz.

**Netleştirme (kullanıcı sorusu, 20 Aralık: "yeni somut açık mı var, yoksa kapsamın tamamına garanti verilmediğini mi söylüyorsun?").**
Bu turda **yeni somut gizlilik açığı bulunmadı.** Turda çıkan iki bulgu: (a) ince görünümlerin varsayılan yazma hakları — yazma görünüm
güncellenemediği için zaten reddediliyordu (ölçüldü), M20'de düzeltildi, kapandı; (b) `stk2_uretim_geri_v`'nin herkes için 42501 vermesi —
erişilebilirlik kusuru, gizlilik açığı değil, M20 ile giderildi. Kapanmış maddeler yeniden açılmaz. İfade yalnız şunu söyler: kullanıcının
kendi kayıtlı kabulleri bütün kapsamı içermiyor; Claude bu kapsamlara garanti vermez.
- "S-3" iki ayrı şeyin adı. **§16.4 tablosundaki S-3** (cari resmi, Üretim / Sipariş görüntüleme): kararla kapalı, M13'te uygulandı, bu turda
  değişmedi, açılmadı. **A4 dilim 5 "S-3 tam bütünlüğü"** (237): ortak altyapı YEREL KABUL (237 §8b), 5-K2 pasif varyant YEREL KABUL (237 §8c;
  kayıt: "S-3'ün bütün olarak kabulü DEĞİL"). Kayıtlı kalanlar yeni açık değil: O-B8 açık gözlem (241 §10, kök neden yok, sonraki koşular temiz),
  A4-5-RAPOR §10.4'ün ölçülmeyenleri, gerçek Supabase'de kurulum / doğrulama.
- **Mali gizlilik:** 959 kabul kaydı "genel mali gizlilik kabulü VERİLMEDİ" der; kayıtlı açık sınırlar (247 §8): gerçek Supabase doğrulaması,
  park verisinin cihazda ham saklanması (kayıtlı güvenlik sınırı), muhasebe iptalinin rol yetkisine bağlılığı. Bu tur bunlara bir şey eklemedi.
  Bu turun kayıtlı sınırları gizlilik açığı değildir: para fişi geri alma denetiminin kullanıcının görünürlüğüne bağlı olması (M13'ten beri;
  sonuç "geçersiz" olur, veri açılmaz) ve üretim cari satırlarının `uretim_id` taşıyıp taşımadığının ölçülmemesi.

**Bu turda söylenmeyenler.** Genel stok denetimi, A3 / hakediş / mali düzeltme, mali gizlilik, S-3, 7a tamamlanmış değildir; sipariş yazma koruması
hazır, ürün / sipariş / teklif / fatura fiyatı gizli denmez; 7-0b açılabilir denmez; canlıya hazırlık iddiası yoktur. B4 kimliği doğrulanamadı.

### 16.18 Bekleme sırasında ölçüm: üretim işçilik cari satırı Sipariş görüntülemesine açık (S-6 koşuluna aykırı) — 20 Aralık; YALNIZ YEREL, KOD DEĞİŞMEDİ

§16.17'de "ölçülmedi" denen madde (üretim cari satırları `uretim_id` taşıyor mu) ölçülürken bulundu. Sabit paket (`3099aeb6`, P-9 manifesti)
DEĞİŞMEDİ; düzeltme yapılmadı, kullanıcı kararı bekler.

**Zincir.** (1) İstemci üretim teslimindeki işçilik cari hareketini `uretimId: siparis.id` ve `siparisNo: siparis.siparisNo` ile kurar
(`src/079-uretim-teslim.jsx:946`; burada `siparis` değişkeni ÜRETİM kaydıdır, `siparisNo` üretim numarasıdır — yerel tabanda `uretim.siparis_no`
= "1", "3", "99001"). (2) Şema eşlemesi (`fisKesCariSatiri`, `test/erp.cjs` üzerinde çalıştırıldı — ölçüldü): çıktı `uretim_id: "ur-1"`,
`siparis_no: "10001"`. (3) Sunucu `fis_tek_kes` → `car_yaz` → `car_yaz__m7b1c` satırdaki `uretim_id` ve `siparis_no`'yu olduğu gibi yazar (işlev metni).
Yani §16.17'deki soru yanıtlandı: **evet, `uretim_id` taşır** (uçtan uca gerçek teslimle değil, üç adımın her biri ayrı ölçüldü / okundu).

**Bulgu.** Aynı satır `siparis_no`'yu da (üretim numarasıyla) taşıdığı için S-6'nın sipariş dalı (`siparis_no is not null` + Sipariş görüntüleme)
onu Sipariş yetkilisine açar. Ölçüm: `m20_su2` (tk_su + M12..M20) kopyası `olc_s6`; satır istemcinin biçiminde elle eklendi (`h-olc`: `uretim_id ur-1`,
`siparis_no '1'`, fiş `F-OLC` para / üretim); yalnız Sipariş görüntüleme olan kullanıcı:
- `cari_hareketleri_oku`: satır **görünür** — `id`, `cari_id` (usta), `urun_ad`, `yon`, `para_birimi`, `uretim_id`, `siparis_no`, `ek.uretimFisAdi`;
  `tutar` ve `aciklama` maskeli (`gizli_alanlar`).
- `car_hareket` tablosu (`select id`): satır görünür.
Yalnız Üretim görüntüleme olan kullanıcı da görür (beklenen).
Ölçüm yolu: yönetim bağlantısıyla JWT iddiası + `set role authenticated` (rol taklidi) — gerçek tarayıcı–JWT–PostgREST sınamasının yerine geçmez.

**Sınıflama.** Yeni değil: M13'ten beri var (o zaman sipariş dalı Stok / Üretim'e de açıktı); M20 dalı yalnız Sipariş'e daralttı ama dal koşulu
(`siparis_no is not null`) üretim satırını ayırt etmiyor. `k1-stok-okuma-m20` E bölümü bunu yakalamadı: fikstürdeki üretim satırında (`h20-ur`)
`siparis_no` boştu — gerçek istemci biçimiyle uyuşmayan fikstür (Claude'un eksiği). Tutar açılmıyor; açılan: hangi ustaya hangi üretimde işçilik
yazıldığı (cari kimliği, model adı, yön, para birimi, adım adı).

**Düzeltme seçenekleri (uygulanmadı, karar kullanıcıda).** (a) Sunucu: sipariş dalına `uretim_id is null` koşulu (car_hareket politikası,
`cari_hareketleri_oku`, `m20__fis_hareket_kis`) — eski / karışık satırlarda gerçek sipariş satırı `uretim_id` taşıyorsa onu da kapatır, ölçülmeli.
(b) Sunucu: sipariş dalı yalnız gerçek bir `siparisler.siparis_no` ile eşleşen satırlara — üretim no ile sipariş no çakışırsa yine açılır, ölçülmeli.
(c) İstemci: işçilik satırına `siparisNo` yazılmasın — yalnız yeni satırlar; mevcut satırlar için sunucu koşulu yine gerekir.
Hangisi seçilirse M20 değişir → yeni sabit commit, manifest, envanter ve P-9 DENE dosyaları yenilenir; pilot önkoşulu (salt okur) bundan etkilenmez.

### 16.19 S-6 sipariş bağı düzeltmesi (M20 içinde, sunucu) — 20 Aralık; YALNIZ YEREL, PİLOTA YAZMA YOK, DENE / UYGULA YOK

**Kullanıcı:** "Sunucu tarafında düzelt. siparis_no alanının dolu olması tek başına sipariş bağı sayılmasın. Üretime bağlı işçilik satırı yalnız
Sipariş görüntüleme yetkisiyle açılmasın. Önce gerçek yazma yollarını inceleyerek … sınıflandır. … Eski 3099aeb6 paketiyle DENE/UYGULA
yapılmasın. Pilota yazma yapma." §16.18'deki (a) ile (b) birlikte, ayrıca fiş bağı ve `ek.siparisId` kullanılarak uygulandı.

**1. Yazma yolları sınıflaması (ölçüm: kaynak + yerel şema).**

| Yazıcı | siparis_no | uretim_id | Not |
|---|---|---|---|
| `stk2_a4d_fis_yaz` / `stk2_a4o_fis_yaz` (işçilik düzeltme / işçilik) | boş | boş | sunucu |
| `stk2_m8_cari_yaz` / `stk2_m9_cari_yaz` (fatura, düzeltme / iade) | boş | boş | sunucu |
| `car_goc` | eski veri aynen | eski veri aynen | taşıma |
| İstemci üretim işçilik satırı 079:946 (teslim), 080:525 (ara proses) | ÜRETİM numarası (`uretim.siparis_no`: "1", "99001") | üretim kimliği | `ek.uretimFisAdi`; fiş başlığı 079:55 aile stok (hammadde varsa) ya da para, `uretimId` + aynı numara |
| İstemci gerçek sipariş satırı (078-fisyaz teslim / peşin, 100 sipariş ödemesi) | sipariş numarası ("SAT-…", "ALS-…") | boş | `ek.siparisId` (+ `kalemId`) |
| İstemci stok satırları 079:887/1050/1194/1218, 080:487, 100 Numune | — | — | `cariId: null`, cari hareketi doğmaz |

İki alanı birlikte dolduran tek gerçek yol işçilik satırı. Numaralar ayrı ad alanında üretiliyor (sipariş önekli, üretim sayı) ama çakışma
ENGELLENMİYOR (eski / taşınmış kayıt) — çıkarım; yerel tabanlarda gerçek `car_hareket` satırı yok (0), gerçek veride sıklığı ölçülmedi.

**2. Kural (seçim: Claude).** `m20__car_siparis_bagli(p_car_id)` (tanımlayıcı, `search_path = public`, satırı kimlikle okur): satır siparişe bağlı ⇔
`uretim_id` boş **ve** bağlı fişin `uretim_id`'si boş **ve** `siparisler.siparis_no` eşleşen bir sipariş var (`ek.siparisId` varsa o kimlikle)
**ve** (`ek.siparisId` var **ya da** numara hiçbir `uretim.siparis_no` değil). Belirsiz (numara hem üretimde hem siparişte, sipariş kimliği yok)
→ KAPALI. Kullanıldığı yerler: `car_hareket` m13_okuma (tablo yolu ve çağıran haklı görünümler), `cari_hareketleri_oku`, `m20__fis_hareket_kis`
(`fis_listesi_oku`). Tanımlayıcı olmasının nedeni: Sipariş görüntüleyen `uretim`'i göremezse "üretim numarası değil" yanlış doğru çıkardı.
`authenticated`'a çalıştırma hakkı var (tablo kuralı kullanıcı haklarıyla değerlenir); kimlik ister, keyfi numara sorgulanamaz. Alanlar istemci
yazımıdır: kural yazmayı değil okuma açılışını daraltır. Üretim dalı değişmedi (`uretim_id` dolu → Üretim görüntüleyen).

**3. Kanıt (hedefli, gerçek PostgREST, yerel HS256 JWT — gerçek GoTrue değil).** `k1-stok-okuma-m20.js` fikstürüne gerçek istemci biçiminde
satırlar eklendi: `h20-is` (işçilik, stok ailesi üretim fişi F20-IS, siparis_no '1', uretim_id ur-1, ek.uretimFisAdi), `h20-cak` / `h20-cak-sp` /
`h20-cak-x` (üretim ur-g'nin numarası '4' ile aynı numaralı sipariş ss-cak: işçilik / ek.siparisId'li gerçek sipariş / sipariş kimliksiz belirsiz),
`h20-ikisi` (gerçek sipariş no SS-1 + uretim_id), `h20-yok` (sipariş kaydı olmayan numara); E bölümüne tutar / açıklama maskesi denetimi.

| Koşu | Sonuç |
|---|---|
| DEĞİŞMEMİŞ M20 (kırmızı) | **195/197 FARK** — E sipgor: işlev ve tablo `h20-cak, h20-cak-x, h20-ikisi, h20-is, h20-yok`'u da görüyor; F sipgor: F20-IS'te `h20-is`, F20-SP'de `h20-ikisi` sızıyor (`cikti/k1-stok-okuma-m20-duzeltme-oncesi.txt`) |
| Düzeltilmiş M20 | **197/197 TEMİZ** — sipgor yalnız `h20-sp, h20-cak-sp`; uretgor `h20-ur, h20-is, h20-cak, h20-ikisi`; Stok / Tanımcı 0; Cari / Fişler / Yönetici hepsi; F20-IS başlığı Sipariş / Stok'a açık, satırı boş |
| Ters (M20'siz) | 77/197 FARK (beklenen) |
| Tutar gizliliği | E maske uretgor / sipgor: okuma işlevindeki her satırda tutar ve açıklama yok, `gizli_alanlar`'da tutar (2/2) |
| `k1-ekran-m20.js` | 25/25 |

İlk kırmızı koşuda testimde `stokgor` beklentisi iki kez yazılmıştı (benim hatam; JS'te ikincisi geçerli oldu) → bir satır ek FARK; düzeltip kırmızı
koşu yinelendi (yukarıdaki 195/197). `k1-ekran-m20` ilk koşuda 23/25: test "975 davranışını" `git HEAD`'den okuyordu, HEAD 3099aeb6 (976) olunca
ters karşılaştırma 976'yı 976 ile ölçtü (benim testimin kusuru, kuraldan bağımsız) → sabit `cbec5bb3`'e bağlandı, 25/25.
Tam regresyon BAŞLATILMADI (kullanıcı kararı); istemci 976 değişmediği için önceki 286 AYNI kanıtı (§16.17) korunur — sunucu tarafı yalnız iki
hedefli M20 testiyle ölçüldü (M20'yi kuran başka test yok; denetlendi).

**4. Süre (ölçüm, yerel PG16, kaba).** 20 000 cari hareketi / 3 000 sipariş / 3 000 üretim, Sipariş görüntüleyen: eski kural işlev 0,48 sn, tablo
0,003 sn; yeni kural dizinsiz ~5,1 / ~5,2 sn; iki dizinle (`m20__siparisler_siparis_no_ix`, `m20__uretim_siparis_no_ix`) 0,57 / 0,25 sn → dizinler
M20'ye eklendi (seçim). Pilot / Supabase'de süre ölçülmedi.

**5. Paket.** Envanter farkı (yerel, pg17, pilota özgü) tam 4 satır: yeni işlev satırı, işlev parmak izi, işlev sayısı 703→704, `car_hareket`
m13_okuma kural özeti (dizinler envantere girmiyor). M20 geri-al işlevi ve iki dizini siler; geri-al sonrası envanter = M19 envanteri (bayt aynı).
P-9 DENE M20 denetimi: işlev 4/4, sipariş bağı kuralı 1/1 (kural işlevi kullanır, `siparis_no IS NOT NULL` yok), dizin 2/2. P-9 önkoşulu
(salt okur) DEĞİŞMEDİ (sha aynı; 17. satır `m20__` önekiyle yeni nesneleri de yakalar — M20 kurulu tabanda rc=3, liste `m20__car_siparis_bagli` ile).
Yerel P-9 provası (k26_k1 kopyası, `yerel_beklenen=evet`): önkoşul 18/18 fark=0; DENE rc=0; d1–d4 fark 0; d5 / d6 yalnız 1. satır (PG16 ↔ pg17,
önceden bilinen); d7 = d1 bayt; DENE sonrası önkoşul fark=0.

**Yeni sabit commit:** `746419b55975d9d2bd239da13348926f79cfa163` (`claude/model2-yerel`). Taze klonda HEAD birebir, manifest 34/34 OK.
**3099aeb6 paketi (S-6 açığını taşır) DENE / UYGULA için KULLANILMAZ.** Kullanıcıya verilmiş P-9 önkoşul komutları commit'i 746419b5 olarak
değiştirerek aynen geçerli (önkoşul dosyası aynı).

| Dosya | sha256 (ilk 16) | satır |
|---|---|---|
| `stok-v2/model2/M20-stok-okuma-daralt.sql` | `6a5ddad18223fb7c` | 373 |
| `stok-v2/model2/M20-stok-okuma-daralt-geri-al.sql` | `dadf89bd5fae336f` | 151 |
| `stok-v2/pilot/p9-son-paket-dene.sql` | `15cb111f0c76d6b8` | 205 |
| `stok-v2/pilot/p2-hak-beklenen-1.744.976-m12-m20.txt` | `dd65da6f44801a17` | 1420 |
| `stok-v2/pilot/p2-hak-beklenen-1.744.976-m12-m20-pg17.txt` | `bee4182112eea9b4` | 1420 |
| `stok-v2/pilot/p9-paket-manifest-1.744.976.txt` | `3d07b13ca27b8896` | 44 |
| `test/temiz-kurulum/k1-stok-okuma-m20.js` | `b3e5075595deadd3` | 411 |
| `test/temiz-kurulum/k1-ekran-m20.js` | `df35815f317f3fbb` | 161 |
| `stok-v2/pilot-pebqvacukggzgbdpnpab/p2-hak-beklenen-1.744.976-m12-m20-pg17-pebqvacukggzgbdpnpab.txt` (bu ağaç) | `bb43e4f8309357c6` | 1421 |

**Açık / ölçülmedi:** gerçek veride numara çakışması ve `ek.siparisId`'siz eski sipariş satırlarının sayısı (belirsiz satırlar Sipariş
görüntüleyene kapanır — gerçek sipariş satırıysa Cari / Fişler yetkisiyle görülür); gerçek GoTrue jetonu; Supabase'de süre. Bu düzeltme S-3,
mali gizlilik ya da sipariş yazma koruması hakkında tamamlanma iddiası taşımaz.

### 16.20 Kanıt ayrımı ve pilot sırası (746419b5) — 20 Aralık

**Kullanıcı:** "Önceki 286 senaryolu regresyonu istemci 976'nın kanıtı olarak koru. Son SQL değişikliğinin kanıtını ise yeni 197/197, 25/25 ve
yerel DENE sonuçlarıyla ayrı kaydet; tüm son paketin yeniden tam regresyondan geçtiğini söyleme. Sırf sayıları öğrenmek için eski veri
araştırması başlatma. Pilot kullanımında belirsiz bağlantı nedeniyle kapanan gerçek bir kayıt çıkarsa o kayıt üzerinden inceleyelim."

| Kanıt | Neyi kanıtlar | Neyi KANITLAMAZ |
|---|---|---|
| `KOSU_IS=6 ./test/kosu.sh` → 286 senaryo AYNI, birim testleri geçti (§16.17; 3099aeb6 adayında) | istemci 1.744.976 (746419b5'te DEĞİŞMEDİ) | §16.19 SQL değişikliği; 746419b5 paketinin bütünü |
| `k1-stok-okuma-m20` 195/197 (düzeltme öncesi) → 197/197 (sonrası), ters 77/197 | §16.19 sipariş bağı kuralı: tablo / RPC / fiş listesi, çakışma, iki alan, tutar maskesi | gerçek GoTrue, gerçek veri |
| `k1-ekran-m20` 25/25 | M20 ile istemci açılışı + geri alma önizlemesi | — |
| Yerel P-9 provası (önkoşul 18/18 fark=0, DENE rc=0, d1–d4 fark 0, d5/d6 yalnız 1. satır, d7 = d1) | paket kurulum / geri alma zinciri ve beklenen envanter | pilot sonucu |

**746419b5 paketi tam regresyondan YENİDEN geçmedi** (kullanıcı kararı: değişen kurala ilişkin hedefli testler yeterli).
**Eski veri araştırması yapılmayacak** (kullanıcı kararı). Pilot kullanımında belirsiz bağlantı (numara hem üretimde hem siparişte, `ek.siparisId`
yok) yüzünden Sipariş görüntüleyene kapanan gerçek bir kayıt görülürse o kayıt üzerinden incelenecek.
**Pilot sırası:** temiz klon + commit doğrulaması → manifest 34/34 → P-9 önkoşulu (salt okur; 18/18 UYGUN, fark=0, rc=0 olmadan ilerleme yok)
→ güncel DENE için AYRI onay → UYGULA bu aşamada hazırlanmaz / çalıştırılmaz.

### 16.21 Pilot P-9 önkoşulu (salt okur) — 746419b5 — 20 Aralık; kullanıcı çalıştırdı

Kullanıcının bilgisayarında (MSYS2), kullanıcının kendi çalıştırmasıyla:
1. Temiz klon `claude/model2-yerel`, `--detach 746419b55975d9d2bd239da13348926f79cfa163` → HEAD birebir, `git status` 0 satır
   (`core.autocrlf` hiçbir yerde tanımlı değil → git varsayılanı; manifest bunu doğruladı).
2. `sha256sum -c stok-v2/pilot/p9-paket-manifest-1.744.976.txt` → **34 OK, rc=0**.
3. `p9-onkosul-salt-okur.sql` pilot `pebqvacukggzgbdpnpab`'a (PG17, pooler, `PGSSLMODE=require`, parola `-W` ile) → **18/18 UYGUN,
   `onk|SONUC|fark=0`, rc=0**; bilgi: onaylar=0, cek_gorselleri=0, başka oturum active=0 / idle_in_transaction=0. Pilota yazma yok.
P-9 önkoşul dosyası §16.17'den beri değişmedi (sha aynı); bu sonuç M20'deki olası sonraki düzeltmelerde de önkoşul kanıtı olarak geçerli
(DENE öncesi önkoşul DENE betiğinin içinde yeniden koşar).
DENE: ayrı onay bekliyor. Aynı tur bağımsız incelemesinin bulguları (yetkisiz `m20__car_siparis_bagli` sorgusu — yerelde ölçüldü; DENE
denetimi eksikleri; tablo sahipliği riski — çıkarım) için düzeltme kararı da kullanıcıda. UYGULA hazırlanmadı / çalıştırılmadı.

### 16.22 İnceleme düzeltmeleri — yeni sabit commit 68d3eb9d — 20 Aralık; YALNIZ YEREL

Kullanıcı kararı: bağımsız incelemenin yalnız üç bulgusu düzeltildi; genel inceleme / tam regresyon başlatılmadı; pilota yazma yok.
1. **Yetkisiz işlev sonucu (ölçüldü):** `m20__car_siparis_bagli` RPC ile Sipariş görüntüleme yetkisi olmayan kullanıcıya `true`
   veriyordu (satırı açmıyordu ama bağ bilgisini sızdırıyordu). Düzeltme: işlev gövdesi `m13__gorur(array['siparis']) and exists(...)`.
2. **DENE denetimleri (çıkarım → denetim):** `p9-son-paket-dene.sql` M20 için ayrıca ister: `islev_govdesi` 3/3 (md5 prosrc:
   `m20__car_siparis_bagli` `ccb6ddeadc50fd73dd78df9386aeb779`, `cari_hareketleri_oku` `53161b0c1d673775e382afa4b4f59806`,
   `m20__fis_hareket_kis` `bb8a8628cde7bb45b5bdfe8459520fba`); `islev_hak` 1/1 (security definer, `search_path=public`, authenticated
   execute var, anon ve PUBLIC yok); `tablo_sahibi_ve_force_kapali` 4/4 (car_hareket, siparisler, uretim, stk_fis sahibi = işlev sahibi,
   FORCE RLS kapalı — tanımlayıcı işlevin RLS'e takılıp sessizce yanlış sonuç vermemesi için).
3. **Boş `uretim_id` (ölçüldü):** `''` değeri politika, `cari_hareketleri_oku` ve `m20__fis_hareket_kis`'te aynı yorumlanır
   (`coalesce(uretim_id,'') <> ''`); `m20__fis_hareket_kis` `immutable` → `stable`.

Kanıt (yerel PG16 + gerçek PostgREST):
- Kırmızı: 746419b5 M20 ile yeni hedefli test **197/202** (uretgor h20-bos'u görüyor; stokgor/uretgor/carigor/tanimci işlevden `true`).
  Kayıt: `test/temiz-kurulum/cikti/k1-stok-okuma-m20-duzeltme-oncesi-2.txt`.
- Yeşil: `k1-stok-okuma-m20` **202/202**, ters (M20'siz) **76/202**, `k1-ekran-m20` **25/25**.
- Yerel P-9 DENE: önkoşul 18/18 fark=0 → DENE rc=0 (yeni üç denetim dahil), geri-al izi 0, d1–d4 fark 0, d5/d6 yalnız 1. satır
  (PG16/pg17), d7 = d1; DENE sonrası önkoşul fark=0.
- Olumsuz: car_hareket FORCE RLS açık → DENE rc=3 (sahip 3/4), tam geri alma; siparisler başka rolün → rc=3 (3/4), tam geri alma.
- Bu tur tam regresyon YOK; §16.20 ayrımı geçerli (286 = yalnız istemci 976 kanıtı).

Paket: `claude/model2-yerel` **`68d3eb9d6b794ac423e5c896f194448139bbabe9`**; temiz klonda HEAD birebir, manifest **34/34**.
**3099aeb6 ve 746419b5 paketleriyle DENE/UYGULA yapılmaz.**
Hak envanteri farkı 746419b5 → 68d3eb9d (2 satır; dizinler envanterde yok): `islev_parmak_izi` `afe21cfd6c0ed60f1eccdc91bbe1953c` →
`a10b1f666d619a7eb02b2d5622b8d58c`; `car_hareket m13_okuma` politika özeti `0b9e5a8958ba69c9482549837e8ee63f` →
`d101a2e32121401cde17d08f8199d366`. Pilot özel envanter dosyası (bu klasör) aynı yamayla güncellendi.

| dosya (68d3eb9d) | sha256 ilk 16 | satır |
|---|---|---|
| model2/M20-stok-okuma-daralt.sql | 4d17164f33d5711e | 376 |
| model2/M20-stok-okuma-daralt-geri-al.sql | dadf89bd5fae336f | 151 |
| pilot/p9-son-paket-dene.sql | 4efe74ccc31b99b1 | 223 |
| pilot/p9-onkosul-salt-okur.sql (değişmedi) | 57b836c9fd674ed2 | 110 |
| pilot/p2-hak-beklenen-1.744.976-m12-m20.txt | 8cedf4ceb6e2c9f8 | 1420 |
| pilot/p2-hak-beklenen-1.744.976-m12-m20-pg17.txt | 4d08aaaaa141a5d4 | 1420 |
| pilot/p9-paket-manifest-1.744.976.txt | aeaab0e4fbf6a2c1 | 46 |
| pilot-pebqvacukggzgbdpnpab/p2-hak-beklenen-…-pg17-pebqvacukggzgbdpnpab.txt | 68fc8610d43ae35e | — |

Önkoşul: `p9-onkosul-salt-okur.sql` 746419b5 ile birebir aynı → §16.21'deki 18/18 kanıtı geçerli; kullanıcıya yeniden çalıştırılmadı.
DENE betiği önkoşulu başında yeniden koşar (güncellik orada denetlenir).
Düzeltilmeyenler (kapsam dışı, kullanıcı kararı): #4 eski M20 üstünde geri-al açık iletiyle durmuyor; #7 sipariş iptali bağı çözdüğü için
iptal edilen siparişin cari satırları Sipariş kullanıcısına kapanır (bildirildi, değiştirilmedi); #5 maliyet notu.
DENE: 68d3eb9d için ayrı onay bekliyor. UYGULA hazırlanmadı / çalıştırılmadı.

### 16.23 Pilot P-9 DENE — 68d3eb9d — 20 Aralık; kullanıcı çalıştırdı (tek işlem, ROLLBACK)

Kullanıcı onayı (20 Aralık): "Bu sabit commit için pilot DENE'yi onaylıyorum … Tek bağlantı, tek işlem ve sonunda ROLLBACK olsun. İlk hata veya
beklenmeyen farkta dur … UYGULA hazırlama veya çalıştırma." Kullanıcının bilgisayarında (MSYS2), kullanıcının kendi çalıştırmasıyla:
1. Temiz klon `~/atolye-68d3eb9d`, `--detach 68d3eb9d6b794ac423e5c896f194448139bbabe9` → HEAD birebir, `git status` 0 satır.
2. Manifest `p9-paket-manifest-1.744.976.txt` → **34 OK, rc=0**. Plan dalı temiz klon `--detach 13c0496b…` → HEAD birebir; pilota özel
   altı beklenen dosya (959, 971 ×2, 974, 975, 976) sha256 → 6 OK, rc=0.
3. DENE: `psql -X -At -W -v ON_ERROR_STOP=1 -v proje=pebqvacukggzgbdpnpab -v onay=DENE -f p9-son-paket-dene.sql > p9-dene-pilot-log.txt 2>&1;
   echo "rc=$?"` → **rc=0** (aynı satırda). Başta önkoşul **18/18 UYGUN, fark=0** (güncellik denetimi; §16.21 kanıtı korunur).
   `kurulum|…islevler=9/9|tablolar=3/3|M19_tetik=1/1|M19_politika=2/2|M19_gorunum=3/3|stk2_eski_bakiye_v_okur=f`;
   `kurulum_m20|islev=4/4|S6_siparis_bagi_kurali=1/1|siparis_no_dizini=2/2|islev_govdesi=3/3|islev_hak=1/1|tablo_sahibi_ve_force_kapali=4/4|
   ic_gorunum_kapali=13/13|ince_gorunum_yalniz_select=13/13|politika=2/2|engel_tanimlayici=t|G1_kapali=18/18|S4_defter_sutun_kapali=3/3`;
   `geri0=0`, `geri1=0`, `bekleyen_niyet=0`; DUR / ERROR yok. 60 `NOTICE … does not exist / already exists, skipping` satırı yerel DENE
   günlüğündeki 60 satırla birebir aynı (karşılaştırıldı). ROLLBACK sonrası önkoşul yeniden **18/18, fark=0**.
4. Yedi karşılaştırma (`diff --strip-trailing-cr`, P = plan dalı pilota özel klasör): d1 öncesi ↔ 959, d2 kurulum sonrası ↔ 976-m12-m20,
   d3 ↔ 975-m12-m19, d4 ↔ 974-m12-m18, d5 ↔ 971-geri-m15-m17, d6 ↔ 971-geri-tam-engelli, d7 rollback sonrası ↔ öncesi → **7/7 AYNI, rc=0**.
Sonuç: pilotta kalıcı değişiklik yok (rollback; d7 ve ikinci önkoşul kanıtı). Bu bir DENE kaydıdır; canlıya / pilota hazırlık iddiası değildir.
Yönetim bağlantısıyla yapılan bu sınama gerçek tarayıcı–JWT–PostgREST sınamasının yerine geçmez. UYGULA hazırlanmadı / çalıştırılmadı;
ayrı onay ister. Genel inceleme ve tam regresyon başlatılmadı.

### 16.24 P-9 UYGULA dosyası (68d3eb9d) + yerel sınama + geri dönüş sırası + istemci 976 geçişi — 20 Aralık; UYGULA ÇALIŞTIRILMADI

Kullanıcı: "68d3eb9d sabit paketini kullanan UYGULA dosyasını hazırla, çalıştırma. Mevcut sınanmış kurulum kalıbını kullan … Sabit SQL dosyalarını
değiştirme. UYGULA dosyasını yerelde hedefli sına; manifestini, tam özetlerini, geri dönüş sırasını ve istemci 976'ya geçiş adımını sun. Önceki
DENE'yi veya tam regresyonu tekrarlama. Kalıcı kurulum için ayrı onay bekle."

**Dosya** (plan dalı, bu klasör): `p9-son-paket-uygula.sql` (325 satır). P-8 UYGULA kalıbı; farklar: (a) açık **hedef proje** satırı ve denetimi
(önkoşuldan önce; `-v proje`, kullanıcı / adreste proje kimliği, `supabase_admin` rolü); (b) önkoşul p9 (18 satır); (c) kurulum M12 → … → **M20**;
(d) işlem içi nesne denetimi DENE 4/12'nin METNİNDEN üretildi (P-8 nesneleri + M20: sipariş bağı kuralı, 2 dizin, 3 işlev gövdesi md5, işlev hakkı,
4 tablo sahibi / FORCE RLS kapalı, 13 iç + 13 ince görünüm, 2 politika, engel tanımlayıcı, G-1 18, S-4 3); (e) kurulum sonrası beklenen 976
pilota özel (1421 satır); (f) **commit sonrası salt okunur doğrulama**: `set session characteristics as transaction read only` → nesne denetimi
yeniden (aynı metin) + P-2 envanteri yeniden, aynı beklenenle. Dosyada tek üst düzey `begin` ve tek `commit` (islem-denetim taraması). Sabit
paket dosyalarının hiçbiri değişmedi (`\ir ../model2/…`, `\ir p9-onkosul-salt-okur.sql`, `\ir p2-hak-envanteri-salt-okur.sql`).

| Dosya | sha256 |
|---|---|
| plan: `p9-son-paket-uygula.sql` | `9af0ed6b2caaba0f0a1f3489ce439fa00a8cd59b374240c2ea3997fb202f888f` |
| plan: `p2-hak-beklenen-1.744.959-pg17-pebqvacukggzgbdpnpab.txt` (1313) | `0bf9236a194a086eb75e57b79d13601006cd4d078a5bca681a8c3aa6380e94f3` |
| plan: `p2-hak-beklenen-1.744.976-m12-m20-pg17-pebqvacukggzgbdpnpab.txt` (1421) | `68fc8610d43ae35e9632dc906bf949422b51397c692b2e9f8291d6c1c27c8895` |
| plan: `p9-uygula-manifest.txt` (yukarıdaki üçü) | `8971fe3256ec977cc68dfd0c4be984144198eb05285c7ae8c9c15b172c4aba53` |
| uygulama: `p9-paket-manifest-1.744.976.txt` (34 dosya, 68d3eb9d) | `aeaab0e4fbf6a2c1…` (§16.22) |
| uygulama: `stok-v2/pilot/istemci/atolye-erp-v1.744.976.html` (manifestte) | `5cc9fe87a229332db5caa55572db43dda389258f15b460101c018791dd0f278b` |
| uygulama: `stok-v2/pilot/p5-pilot-sunucu.pl` (c4a64fed'den beri değişmedi; manifest dışı) | `f337fd3f06d80a16a3b1db965823cc84a555d72ff04c29e196c1bf4b29c15093` |

**Yerel sınama** (68d3eb9d `git archive` ağacı + bu dosya; k26_k1 kopyaları, PG 16; `yerel_beklenen=evet`, beklenenler aynı adla yerel içerik):

| # | Durum | Sonuç |
|---|---|---|
| U1 | `onay` yok | rc=3, DUR, dosya yazılmadı |
| U2 | `onay=DENE` | rc=3, DUR |
| U3 | yerel kip yok, `-v proje` yok (hedef proje değil) | rc=3, `hedef|…|uygun= f`, DUR, önkoşula gelinmedi |
| U4 | öncesi beklenende 1 satır farklı | rc=3, `once|fark_satir= 1` + satır, işlem açılmadı, envanter değişmedi |
| U5 | kurulum sonrası beklenende 1 satır farklı | rc=3, nesne denetimi geçti, `kurulum|fark_satir= 1`, COMMIT YOK, envanter = öncesi |
| U6 | kurulum sonrası beklenende son satır eksik | rc=3, `(yok)` satırı, COMMIT YOK, envanter = öncesi |
| U7 | mutlu yol, CRLF beklenenler | **rc=0**; once 0 / kurulum 0 / commit_sonrasi 0 fark; `dogrulama|salt_okur= on`; commit sonrası nesne denetimi aynı değerler; `uygula|SONUC|kuruldu|commit_sonrasi_nesne=tamam|commit_sonrasi_fark=0`; işlem içi = commit sonrası (cmp); yeni bağlantıdan envanter = 976 yerel (diff 0); kalan geçici tablo 0 |
| U8 | ikinci çalıştırma | rc=3, önkoşul 11 FARK (M12–M20 nesneleri var), envanter değişmedi |
| U9 | U7 sonrası geri dönüş sırası (aşağıda) | her dosya rc=0; M20 geri-al → 975 yerel 0 fark; M19 → 974 yerel 0 fark; M18…M15 → 971 geri-m15-m17 yalnız 1. satır (PG16 / pg17); bakım engeli, bekleyen niyet 0, M14 → M13 → M12 → 971 tam-engelli yalnız 1. satır |
| U10 | `yerel_beklenen=evet` + `supabase_admin` rolü (geçici, sonra silindi) | rc=3, "yerel kip Supabase sunucusunda — DUR" |
| U11 | car_hareket FORCE RLS (bozuk pilot koşulu) | rc=3, öncesi envanter farkı yakaladı (işlem açılmadı), M12–M20 işlevi 0 |
| U11b | aynı, öncesi beklenen o tabana eşitlenmiş | rc=3, `tablo_sahibi_ve_force_kapali= 3 /4`, DUR, COMMIT YOK, envanter = öncesi |
| U12 | commit sonrası fark dalı (yalnız sınama kopyasında son karşılaştırma bilerek öncesi beklenenle) | rc=3, "COMMIT YAPILDI … otomatik geri alma YOK"; kurulum kalıcı (envanter = 976) |
| U13 | salt okur oturum kipi | geçici tabloya `\copy` çalışır; `create table` ve `update` "read-only transaction" hatasıyla reddedilir |
Sınama veritabanları silindi (`p9u_*` 0). **Ölçülmedi:** UYGULA'nın PG 17 / pilotta çalışması (DENE aynı kurulumu pilotta ölçtü: §16.23);
Windows psql'de `\copy` + CRLF (yerelde CRLF beklenenle ölçüldü). Bilinen küçük kusur (sabit önkoşul dosyası, değiştirilmedi): ikinci
çalıştırmada DUR iletisi "DENE çalıştırılmaz" der; UYGULA için de doğru yerde durur.

**Geri dönüş sırası** (ayrı karar ve ayrı onay; her adım sonrası P-2 envanteri beklenenle karşılaştırılır; ilk farkta DUR):
1. `M20-stok-okuma-daralt-geri-al.sql` → 975 pilota özel (M12–M19 durumu). İstemci 975'e döner (M20'siz sunucuda 976 sınanmadı — çıkarım: 976'yı M20'siz kullanma).
2. `M19-belge-bagli-okuma-geri-al.sql` → 974 pilota özel.
3. `M18-onay-uygula-geri-al.sql` → `M17-…-geri-al` → `M16-…-geri-al` → `M15-…-geri-al` → 971 geri-m15-m17 pilota özel.
4. `M14-bakim-yazma-engeli.sql` → bekleyen çöp niyeti 0 olmalı (değilse DUR, arşiv kararı §16.5) → `M14-cop-yazma-geri-al` → `M13-…-geri-al` → `M12-…-geri-al`
   → 971 geri-tam-engelli pilota özel. Bakım yazma engeli BU DURUMDA KALIR (M14'süz aralık); `M14-bakim-yazma-engeli-kaldir.sql` yalnız M14 yeniden
   kurulduktan sonra.
Pilotta DENE bu zinciri tek işlemde 20 Aralık'ta prova etti (d3–d6 AYNI). Bilinen sınır (#4, kapsam dışı): eski (3099aeb6 / 746419b5) M20 kurulu
bir tabanda geri-al açık iletiyle durmaz — pilotta eski M20 hiç kurulmadı (önkoşul 17 = yok).

**İstemci 976'ya geçiş** (UYGULA `uygula|SONUC|kuruldu…` ve rc=0 SONRA; ayrı adım; yayın ve `surum.json` değişmez; istemci yalnız pilota bağlanır):
1. UYGULA'dan ÖNCE açık pilot sunucusu (eski istemci) Ctrl+C ile durdurulur, pilot sekmeleri kapatılır (eski istemcinin M20 sunucusunda davranışı
   ölçülmedi; kilit / yarım yazma olmasın).
2. Klonda: `sha256sum -c stok-v2/pilot/p9-paket-manifest-1.744.976.txt` (976 HTML dahil 34 OK).
3. `PILOT_ANAHTAR=<sb_publishable_…, kullanıcı yazar> perl stok-v2/pilot/p5-pilot-sunucu.pl stok-v2/pilot/istemci/atolye-erp-v1.744.976.html
   5cc9fe87a229332db5caa55572db43dda389258f15b460101c018791dd0f278b <önceki port>` — sunucu sha'yı her istekte denetler.
4. Tarayıcıda önceki pilot adresi; sürüm 1.744.976 görünmeli; dar kullanıcılarla K-1 / ekran kontrolleri ayrı adım (gerçek tarayıcı–JWT–PostgREST).
   Eski gerçek adresli auth hesabıyla giriş YAPILMAZ; onun bekleyen demeti gönderilmez / silinmez / değiştirilmez (uygulama başka kullanıcının
   demetini göndermez — ölçüldü, §başı).

**UYGULA'dan önce kalan kapılar:** (1) kullanıcının ayrı UYGULA onayı; (2) klonda manifest 34/34 + plan dosyaları `p9-uygula-manifest.txt` 3/3
(klonun `stok-v2/pilot` klasörüne kopyalandıktan sonra); (3) pilotta kimse çalışmıyor, eski pilot sunucusu kapalı. §16.4 seçimleri bu turda yeniden
açılmadı. Bu bölüm canlıya / pilota hazırlık iddiası değildir.

### 16.25 PİLOT P-9 UYGULA — M12–M20 KALICI KURULDU (68d3eb9d) + istemci 976 — 20 Aralık; kullanıcı çalıştırdı

Kullanıcı onayı (20 Aralık): "pebqvacukggzgbdpnpab pilotunda, 68d3eb9d6b794ac423e5c896f194448139bbabe9 paketinin M12–M20 kalıcı kurulumunu
onaylıyorum … İlk hata veya beklenmeyen farkta dur. Commit sonrası hata olursa betiği yeniden çalıştırma, otomatik geri alma yapma … Eski canlı,
main, yayın ve surum.json kapsam dışında." Kullanıcının bilgisayarında (MSYS2), kullanıcının kendi çalıştırmasıyla; Claude pilota bağlanmadı.
1. Plan dalı temiz klon `--detach 377ee6c3…` → HEAD birebir; uygulama klonu HEAD `68d3eb9d…`; paket manifesti **34 OK**; plan dosyaları
   klonun `stok-v2/pilot` klasörüne kopyalandı, `p9-uygula-manifest.txt` → **3 OK**, rc=0. Pilot sunucusu durdurulup sekmeler kapatıldıktan sonra.
2. UYGULA: `psql -X -At -W -v ON_ERROR_STOP=1 -v proje=pebqvacukggzgbdpnpab -v onay=UYGULA -f p9-son-paket-uygula.sql > p9-uygula-pilot-log.txt 2>&1;
   echo "rc=$?"`. Günlük özeti (kullanıcının yapıştırdığı):
   `hedef|proje= pebqvacukggzgbdpnpab |kullanici= postgres.pebqvacukggzgbdpnpab |adres= aws-1-eu-west-1.pooler.supabase.com |veritabani= postgres |uygun= t`;
   `onk|SONUC|fark=0`; `beklenen|once_satir= 1313 |sonra_satir= 1421`; `once|fark_satir= 0`; `kurulum|…` ve `kurulum_m20|…` DENE (§16.23) ile
   aynı değerler; `kurulum|fark_satir= 0`; `== P9 UYGULA 7/8: commit (KALICI)`; `dogrulama|salt_okur= on`; `dogrulama|…` ve `dogrulama_m20|…`
   aynı değerler; **`commit_sonrasi|fark_satir= 0`**; son satır **`uygula|SONUC|kuruldu|commit_sonrasi_nesne=tamam|commit_sonrasi_fark=0`**;
   günlükte `ERROR` sayısı 0. **Çıkış kodu: ölçülmedi** — `rc=` satırı yapıştırılmadı; ON_ERROR_STOP + hatasız günlük + son satır → rc=0 (çıkarım).
   Komut yeniden çalıştırılmadı.
3. İstemci 976: `perl stok-v2/pilot/p5-pilot-sunucu.pl stok-v2/pilot/istemci/atolye-erp-v1.744.976.html
   5cc9fe87a229332db5caa55572db43dda389258f15b460101c018791dd0f278b` (anahtar `read -s` ile, ekrana / sohbete düşmedi) →
   `hazır: http://127.0.0.1:8735/ → /atolye-erp-v1.744.976.html (sha256 5cc9fe87a229…) · bağlantı izni: https://pebqvacukggzgbdpnpab.supabase.co, esm.sh`.
   Sunucu HTML özetini her istekte denetler → sunulan dosya 976'dır. Kullanıcı: "giriş yaptım"; kullanıcı menüsünün ekran görüntüsü:
   rol **Yönetici**, sürüm **`v1.744.976 · 2026-12-20`**. Giriş hesabının pilot yönetici hesabı olduğu ayrıca yazılı teyit edilmedi (görüntüde
   yalnız rol var).
Pilot artık M12–M20 + istemci 976 durumunda. Geri dönüş sırası §16.24 (ayrı karar / onay). Eski canlı, main, yayın ve surum.json DEĞİŞMEDİ.
Yönetim bağlantısıyla yapılan denetimler gerçek tarayıcı–JWT–PostgREST sınamasının yerine geçmez: dar kullanıcılarla ekran / yetki denetimleri
ayrı adım. Bu kayıt canlıya hazırlık, genel stok denetimi ya da mali gizlilik tamamlandı iddiası değildir. Genel inceleme / tam regresyon başlatılmadı.
**KAPANIŞ (kullanıcı, 20 Aralık):** "Kurulumu tamamlandı olarak kapat. Yeni kurulum veya tam regresyon başlatma." → P-9 kurulumu KAPANDI.
Sıradaki iş: gerçek pilotta M12–M20 davranış kabul kontrolleri (K-5; 248 §3 kabul listesine işlenir).

### 16.26 K-5 — pilot davranış kabul kontrolleri: plan, örnek kayıtlar, ölçüm araçları (20 Aralık 2026)

Kapsam (kullanıcı): M12–M20'nin değiştirdiği davranışlar; giriş/menü testleri bütünüyle tekrarlanmaz; yeni kurulum / tam regresyon yok.
Kullanıcı düzeltmeleri: pilot BOŞ DEĞİL — mevcut deneme kayıtları başlangıç envanterine dahil; F2 önce/sonra görüntüsü F1 BİTTİKTEN sonra;
reddedilen mali yazmanın İŞ tablolarını değiştirmediği iz / sayaç satırlarından AYRI gösterilir; onay ve çöp tekrarı yalnız ekran iletisiyle
değil sunucuda (tek uygulama, tek çöp kaydı) doğrulanır; geçici Muhasebe yetkisi ve onay sistemi ayarı test sonunda önceki değerine döner;
ölçüm araçları jeton / kişisel veri basmaz.

**Örnek kayıtlar (hepsi "K5 " önekli, uydurma değer; pilotta KALICI kalır — silme ayrı karar):**
H1 cari "K5 Kişi Cari" (tel 0000000000, adres "K5 Test Adresi", vergi no 1111111111) · H2 ürün "K5 Fiyatlı Ürün" (alış 11,11 / satış 22,22) ·
H3 ürün "K5 Silinecek Ürün" (Yönetici siler → çöpte 1 kayıt) · H4 kasa "K5 Kasa" (onayla silinir → pasif + çöpte 1 kayıt) ·
F1 fiyatsiz "K5 Fiyatsiz Cari 2" ekler · F2 fiyatsiz H1'de "Ürünsüz kayıt" ile 55,55 Alış fişi dener → beklenen 42501, yazma yok.
Geçici değişiklikler (sonunda geri): Y1 onay sistemi ayarı (önceki değer anlık görüntüden kaydedilir) · Y2 depo'ya geçici muhasebe.goruntuleme.
İz / sayaç etkisi: islem_izi, degisiklik vb. satırları ve sıra sayaçları ilerler (reddedilen yazma sayaç ilerletebilir — açıklanır, iş verisi değil).

**Ölçüm araçları (`stok-v2/pilot-pebqvacukggzgbdpnpab/`):**
- `k5-anlik-salt-okur.sql` — tek `read only` işlem + rollback; bağlantı koruması (`-v proje=…`, kullanıcı/adres proje kimliği, Supabase sunucusu;
  yerel sınama `-v yerel=evet`). Basar: `rol|` (satır kuralını aşma), `is|tablo|satır|md5` (iş tabloları), `iz|…` (islem_izi, degisiklik, gunluk,
  mali_gizlilik_gunluk, iz_hak_degisiklik, stk_istemci_iz), `dizi|ad|son|çağrıldı`, `ayar|onaySistemiAcik=`, `yetki|<kullanıcı adı>|<açık izinler>`
  (yalnız dört dar kullanıcı; ad / e-posta yok), `k5|…` (K5 kayıtlarının sayı / durumu: cari, ürün, kasa aktif, cari / stok fişi / kasa hareketi,
  onay durumu, onay_uygulama sayısı, çöp, `cop-onay-<id>` sayısı, cop_niyet). Değer basmaz; içerik yalnız md5 özeti.
- `k5-okuma-olcer.js` — tarayıcı konsolu; uygulamanın kendi oturumu (`atolye:oturum`) ve firma bağlantısıyla (`firma:secim`, yalnız
  `sb_publishable_`) yalnız OKUR. Hedef pilot değilse istek atmadan durur. Basar: kullanıcı (yalnız bilinen pilot adı), okuma işlevleri
  (cariler_oku / urunler_oku / siparisler_oku / fis_listesi_oku / muhasebe_oku / fis_defteri_oku / cop_oku) için HTTP durumu, satır sayısı,
  `gizli_alanlar` birleşimi, alan başına dolu / boş / gizli / yok SAYISI ve K5 kaydının alan durumu; tablo / görünüm için durum + toplam satır
  (Content-Range; gövde okunmaz), doğrudan sütun okuma denemeleri dahil.
- Yerel sınama (p9k5 kopyası + gerçek PostgREST + HS256 jeton, beş kullanıcı + pilot olmayan adres): rc=0; Yönetici K5 cari / ürün alanları
  dolu, ucretsiz / planlama / depo cari kişisel alanları gizli, fiyatsiz cari alanları dolu; dört dar kullanıcıda fiyat / ücret alanları gizli;
  doğrudan `cariler?select=telefon,…` ve `urunler?select=alis_fiyati,…` 403; dar kullanıcıda muhasebe kasalar=0; pilot olmayan adres → DUR;
  sızıntı taraması (değerler, `eyJ`, e-posta, anahtar) yok. SQL: p9k5 rc=0; K5 kayıtları eklenmiş kopyada yalnız ilgili is / k5 satırları değişti;
  korumasız çağrı → DUR, ERROR. (Yerel sınama; pilot sonucu değildir.)

**Sıra:** 0 oturum doğrulaması (Yönetici) → 1 başlangıç görüntüsü (Y1 önceki değeri buradan) → 2 Yönetici H1–H4 + okuma ölçümü → 3 fiyatsiz F1 →
görüntü → F2 → görüntü (is / iz ayrı karşılaştırma) → 4 dar kullanıcı okuma ölçümleri → 5 onay (depo H4 silme isteği; Yönetici Muhasebe ekranını
açmadan Onaylar panelinden onaylar; ikinci pencereden tekrar) + sunucu doğrulaması → 6 silme / çöp (Yönetici H3; dar kullanıcı reddi) + sunucu
doğrulaması → 7 Y1 / Y2 geri + son görüntü → 8 sonuçlar 248 §3'e.

### 16.27 Pilot olay incelemesi: iki kasa silmesi, kaybolan çöp kayıtları, giriş / bulut / oturum olayları (20 Aralık 2026)

Bildirim (kullanıcı): iki kasa oluşturulup silindi; ilkinde bulut hatası + oturumdan atılma, ikincisi hatasız göründü. Çöp kutusunda görünen
kayıtlar sonradan kayboldu. İlk girişte aynı bilgiler bazen "kullanıcı adı veya şifre hatalı" veriyor. İstek: önce salt okunur kanıt; çöp
gerçekten silindi mi / okuma-oturum yüzünden mi görünmüyor ayır; üç olayı nedeni bilinmeyen, ilişkili olabilecek olaylar olarak incele;
parola / jeton isteme; yeniden silme yaptırma; önce kanıtı koru, sonra yerelde yeniden üret. K-5 adımları bu inceleme bitene kadar bekler.

**Kod incelemesi (976 istemci + M14; ölçüm değil — çıkarım, pilotta doğrulanacak):**
- Kasa silme (205 `hesapSil`): önce `copaAt` (çöp niyeti → `rpc/cop_yaz`, "cop" kuyruğu), sonra `onSave(muhasebe)` → 030 `tekilYaz` →
  `kasaIsi` → `rpc/kas_yaz {hesapSil}` ("muhasebe" kuyruğu; sunucu `kas_hesap.aktif=false`). İki istek AYRI kuyruklarda.
- M14'te kasa çöp kaydı yalnız AYNI İŞLEMDE yayınlanabilir (`m14__kanit('kas_hesap')`: aktif → 'duruyor', pasif → 'kanitsiz'; pasife alma izi
  yok). Niyet ÖNCE varsa `kas_yaz`ın pasife alma tetiği (`m14_cop_yayinla`) aynı işlemde yayınlar; pasife alma ÖNCE giderse `cop_yaz` CP003
  döner ve niyet HİÇ yazılmaz (sunucuda iz kalmaz).
- Sıra koruması: kaynak silen yazmalar çöp niyetini bekler (`copNiyetleriBekle`): 040 `_tabloEsitleUygula` / `_zarfUygula`, 030 tanım yolu,
  038 `listeV2Gonder`, 078 fiş. **Kasa yolu (`kasaIsi` → `v2KopruGonder`) beklemiyor** — yarış açık (çıkarım; pilotta hangi sıranın
  gerçekleştiği ölçülmedi).
- CP003 istemcide: `_copNiyetleriYaz` fark belleğini geri alır, kalıcı ret → `bekleyen:inceleme` (cop / kimlik / kod). Çöp kutusu kartı
  "reddedildi" gösterir; sayfa yenilenince liste sunucudan (`cop_oku`) gelir → sunucuda olmayan kart görünmez. Bu iz yalnız o tarayıcının
  yerel deposunda; gizli pencere kapanınca / site verisi silinince kaybolur.
- `cop_sil` 30 günden yeni çöp kaydını Yönetici için de reddeder (CS001, yerelde ölçüldü) → aynı gün oluşan çöp kaydının istemci yoluyla
  "gerçekten silinmesi" beklenmez; gerçek silme olduysa `silinen_arsiv`'de `cop` DELETE izi kalır (tetik `arsiv_silinen`).
- Giriş ekranı (065 `GirisEkrani`): kullanıcı adı bu cihazın YEREL kullanıcı listesinde bulunamazsa sunucuya HİÇ sorulmadan
  "Kullanıcı adı veya şifre hatalı" basılır (e-posta öneki yok). Supabase reddi farklı metindir: "<eposta>: Kullanıcı adı ya da şifre
  hatalı (Supabase reddetti)…". Kullanıcının aktardığı metin ("veya") yerel iletiyle örtüşüyor — hangisinin çıktığı ekran metninden
  ayrılır (doğrulanmadı). Olası etken (çıkarım): yerel liste boş / eksik (gizli pencere, silinmiş site verisi, oturum düşüşü sonrası).
- Oturumdan atılma: nedeni ölçülmedi. Aday (çıkarım): aynı tarayıcıda iki sekme aynı yenileme jetonunu kullanırsa Supabase ikinciyi
  iptal edebilir (yenileme jetonu yeniden kullanımı). `auth.refresh_tokens` / `audit_log_entries` ile ayrılır.

**Araçlar (`stok-v2/pilot-pebqvacukggzgbdpnpab/`):**
- `k5-tarayici-kanit.js` — konsol, YALNIZ OKUR (yazma / ağ yok): oturum (var / yenileme var / bitiş / kullanıcı adı), `bekleyen:inceleme`
  (tablo / kimlik / kod / zaman), `bekleyen:kayitlar`, `bekleyen:yazma` anahtarları. Jeton, e-posta, ret metni, kayıt içeriği basılmaz.
- `k5-kasa-olay-salt-okur.sql` — read only + rollback, bağlantı koruması; pencere `-v baslangic`. Basar: `kasa|` (kimlikten oluşturma anı,
  aktif, güncelleme, hareket sayısı, oluşturan kullanıcı adı), `niyet|`, `cop|`, `arsiv|` (silinen_arsiv: cop / kas_hesap), `iz|` (islem_izi:
  kas_hesap kimlikleri, kim, zaman), `istemci_iz|`, `gunluk|`, `auth|` / `oturum|` / `yenileme|` (Supabase Auth; okunamazsa "olculemedi"),
  `karar|` (KASA_AKTIF / COP_SUNUCUDA_VAR / COP_SILINDI / COP_HIC_YAYINLANMADI / NIYET_VAR_COP_YOK). Kullanıcılar yalnız pilot adıyla.
- **Yerel yeniden üretim (sunucu tarafı, p9k5 kopyası + gerçek PostgREST + Yönetici jetonu):** A niyet önce → `bekliyor`, `kas_yaz` aynı
  işlemde yayınladı (çöp olusturma = iz zamanı); B pasife alma önce → `cop_yaz` CP003, niyet 0, çöp 0, kasa pasif, iz var →
  `COP_HIC_YAYINLANMADI`; C doğru sıra + `cop_sil` → CS001 (30 gün), çöp duruyor; A tekrar `cop_yaz` → `zaten`. Tarayıcıdaki yarışın
  kendisi (976 ekranından iki kuyruğun sırası) henüz yeniden üretilmedi — pilot kanıtından sonra.

**Pilot kanıtı (20/21 Aralık gecesi, İstanbul saati; kullanıcının çalıştırdığı salt okur araçlar, commit 60e2477d, özetler doğrulandı):**
- Tarayıcı (Yönetici sekmesi): `inceleme-yedek:cop:cop-mxwci7hf-6vmu` → kod **CP003**, ret 00:15:55.864; yedek 00:15:58.438 (bu anahtarı yalnız
  "Yerel hâli bırak, sunucudakini al" düğmesi yazar → inceleme silindi, sayfa yenilendi). Bekleyen kayıt defterinde `cop-mxwcjrbt-jrk0`
  (00:17:02.105) hâlâ duruyor. `bekleyen:inceleme` boş. Konsolda ayrıca CSP engeli ve `rest/v1/surum` 404 görüldü (ayrı konu; incelenmedi).
- Sunucu (`k5-kasa-olay-salt-okur.sql`, pencere 20.12 23:30'dan): rc ölçülmedi (çıktı dosyası tam geldi).
  · **KASA USD** `kasa-mxwchwbj-col9` (oluşturma 00:15:35.263): iz 3015 00:15:47.561 (kas_hesap güncellemesi — ne değiştiği ölçülmedi),
    iz 3016 00:15:50.146 pasife alma; niyet 0, çöp 0, silme arşivi 0 → `COP_HIC_YAYINLANMADI`. İstemci çöp kaydı 00:15:49.731'de açıldı,
    `cop_yaz` sunucuya pasife almadan SONRA ulaştı → CP003 (sıralı yarış; ~6 sn gecikmenin nedeni ölçülmedi).
  · **Kasa TL** `kasa-mxwchq1p-yfv4` (oluşturma 00:15:27.133): niyet `cop-mxwcjrbt-jrk0` olusturma **00:17:02.536 = pasife alma işlem izi
    3032 zamanı = kasa guncelleme** (ms düzeyinde aynı) ; yayin yok, çöp satırı yok, silme arşivi yok → `NIYET_VAR_COP_YOK`.
  · İki kasa için de `silinen_arsiv`'de çöp silme izi YOK → çöp kayıtları sunucuda silinmedi; hiç yayınlanmadılar.
  · Günlük (guvenlik): 21:15:49.888Z, 21:15:55.864Z, 21:15:58.438Z (son ikisi ret + bırakma ile aynı an; ilki ölçülmedi).
  · Auth: audit_log satırı yok (pencerede kayıt tutulmamış ya da yazılmıyor — ölçülmedi). Oturum açılışları: depo 00:06:33, yonetici
    00:07:58, depo 00:16:24, yonetici 00:16:43, yonetici 00:19:40. Yonetici yenileme jetonlarında iptal YOK (depo'nun 19 Aralık jetonu
    00:06:30'da olağan döndürmeyle iptal). → Oturumdan atılma sunucu tarafında jeton iptali olarak görünmüyor; her depo girişinden kısa süre
    sonra yeni Yönetici girişi var (çıkarım adayı: aynı tarayıcı profilinde `atolye:oturum` / `oturum:aktif` paylaşımı — doğrulanmadı).
- **Yerel yeniden üretim (eşzamanlı yarış, iki veritabanı bağlantısı):** T1 `cop_yaz` (işlem açık) → `bekliyor`; T2 `kas_yaz hesapSil` →
  pasife alır, tetik T1'in henüz görünmeyen niyetini bulamaz; ikisi commit → `aktif=false niyet=1 yayin yok cop=0` (Kasa TL ile birebir).
  İstemci aynı kaydı yeniden sorarsa → CP003 ve niyet SİLİNİR (sunucudaki tek iz gider). Kanıt dosyası (`~/k5-kasa-olay.txt`) alındı.
- **Sonuç (ölçümle):** çöp kayıtları silinmedi; ikisi de sunucuda hiç yayınlanmadı. KASA USD: sıralı yarış + CP003 + inceleme bırakma.
  Kasa TL: eşzamanlı yarış, sahipsiz niyet. Ortak kök (çıkarım, kodla ve iki yerel üretimle tutarlı): kasa pasife alma yolu çöp niyetini
  beklemiyor ve M14'te kasa yayını yalnız aynı işlemde. Düzeltme ayrı karar (bu kayıtta kod değişikliği yok).

### 16.28 K-6 — kasa silme tek işlem (M21), giriş / oturum düzeltmeleri, iki kasa onarım taslağı, pilot tarayıcı test planı (21 Aralık 2026)

Kullanıcı: "mevcut kasa, giriş ve oturum hatalarını düzelt. Ardından Sonnet ile gerçek tarayıcı kullanım testlerini yürüt. … Önce toplu test
planını ve kalıcı etkilerini sun … Eski canlıya, main'e ve yayına dokunma. Mevcut iki kasayı onarım onayı olmadan değiştirme."

**Yapılan (YALNIZ YEREL; uygulama dalı `claude/model2-yerel` 94dd5929, istemci 1.744.977; pilota hiçbir şey yazılmadı):**
- M21 `kasa_hesap_sil` — kilit + çöp niyeti + pasife alma + yayın doğrulaması TEK işlemde; tekrar / iki eşzamanlı çağrı tek çöp kaydı
  (`zaten`); hata → hesap aktif, niyet / çöp 0. Eski iki parçalı yol için kapı (KH010). Pasif + çöpsüz hesap (pilotun iki kasası) KH005 ile
  DOKUNULMADAN reddedilir. Sınama: gerçek PostgREST 21/0 (k6-kasa-sil-m21), M18 onay yolu + M21 36/0, ekran yolu (pg-köprü + Chromium) 4/0.
- İstemci 977: silme yalnız `rpc/kasa_hesap_sil` (M21 yoksa eski yola DÖNMEZ); başarıda Kasa & Banka tabanından da çıkar (ilk ekran
  koşusunda ikinci `kas_yaz {hesapSil}` gittiği ölçüldü, düzeltildi).
- Giriş / oturum: "yonetici" ↔ "Yönetici" eşleşmesi (976'da sunucuya hiç sorulmadan yerel "hatalı"); bulut yeniden giriş ekranı açık
  oturumun sahibinden başkasını kabul etmez; açılışta ve çalışırken jeton e-postası ↔ ekrandaki kullanıcı uyuşmazlığında oturum kapanır.
  976 ↔ 977 aynı betikle ölçüldü (senaryo-giris-oturum). Pilot olayının bu yoldan geldiği ÇIKARIM. Pilotta ölçülene kadar ÇÖZÜLMÜŞ SAYILMAZ.
- Girişe dokunan 11 senaryo + kasa / çöp 7 senaryo AYNI; `yap.sh` temiz. Tam regresyon bu turda KOŞULMADI.

**İki kasa onarım taslağı (K-6b) — ÇALIŞTIRILMADI, ayrı onay bekliyor:** `stok-v2/pilot-pebqvacukggzgbdpnpab/k6b-iki-kasa-onarim-DENE.sql`
(sonu ROLLBACK). Kasalara DOKUNMAZ (pasif kalır). Değişen: `cop` +2 satır (Kasa TL: yetim niyetin kendi içeriği; KASA USD: M21 biçiminde,
kas_hesap satırından), Kasa TL niyetinde `yayin` dolar, KASA USD için yayınlanmış niyet +1. Kullanıcı / zaman: pasife alma işlem izleri 3032 /
3016 (seçim: sunucu izi; çöp sayacı gerçek silme anından). Koşul tutmazsa DUR. Yerel sınama (`k6b-onarim-dene.js`, pilot durumu uygulamanın
kendi yollarıyla yeniden üretildi: USD CP003, TL eşzamanlı yarış) 6/0: DENE değişiklik bırakmaz; COMMIT sürümü iki çöp kaydı, kasalar aynı;
sonra tarayıcının bekleyen `cop_yaz`'ı `zaten`; M21 `zaten` (KH005 değil); ikinci çalıştırma DUR. **Önce gönderilirse:** Yönetici
tarayıcısındaki bekleyen `cop-mxwcjrbt-jrk0` onarımdan ÖNCE yeniden gönderilirse CP003 → niyet silinir → onarım DUR (yerelde ölçüldü).
Ölçülmedi: Supabase `postgres` rolüyle (yerelde süper kullanıcı) çalıştırma.

**Pilot tarayıcı test planı (ONAY BEKLİYOR; hiçbir adım başlamadı):**
- Önkoşullar: P0-1 M21 pilota (DENE → ayrı UYGULA onayı); P0-2 977 istemcisi kullanıcının yerel pilot sunucusunda (976 yerine; yayın /
  `surum.json` değişmez); P0-3 iki kasa için karar (onar / olduğu gibi bırak) — Yönetici tarayıcısı 977 ile açılmadan ÖNCE (yukarıdaki uyarı);
  P0-4 başlangıç envanteri (salt okur, K-5 araçları).
- Engeller: (1) Pilot Supabase adresi bu bulut ortamının ağ izin listesinde yok. (2) Giriş parolası istenmez → tarayıcı kullanıcının
  bilgisayarında, görünür pencerede açılmalı, parolayı kullanıcı yazmalı (Claude masaüstü uygulamasında Remote Control ile klasör paylaşımı;
  21 Aralık'ta paylaşılan klasör YOK). (3) Salt okur SQL doğrulamasını pilot veritabanına kullanıcı çalıştırır (psql -W). (4) Sonnet alt ajanının
  kullanıcının bilgisayarındaki tarayıcıyı sürebildiği ölçülmedi.
- Kayıtlar: `K5 Test …` adlı sahte cari / ürün / kasa / sipariş. SQL yalnız okur; ekran yolu atlanmaz.
- Kapsam: T1 giriş (ilk, çıkış–giriş, yenileme, kullanıcı değiştirme, normal / gizli pencere, ikinci tarayıcı profili); T2 cari / ürün / kasa
  oluştur → düzenle → yeniden aç → sil → yenile → çöp → geri yükle (kasa geri alınamaz tür: "desteklenmiyor"); T3 tahsilat / ödeme / gider —
  yetkili kabul, yetkisiz ret, onay isteyen işlem; T4 sipariş → üretim → iş verme → kısmi teslim → sevk → fatura / cari; T5 çift tıklama, hızlı
  ardışık işlem, kayıt sırasında yenileme, bağlantı kesilip gelmesi (tarayıcı çevrimdışı benzetimi), iki oturumdan aynı kayıt; T6 yeniden
  girişten sonra son kontrol + geçici yetki / ayarların geri alınması.
- Her adımda dört tanık: ekran, sunucu (salt okur), bekleyen kayıt (tarayıcı deposu, yalnız anahtar / kimlik), çöp / işlem izi. Başarı iletisi
  tek başına kanıt değildir. Bulguda senaryo durur, kanıt korunur; düzeltme yerelde, yeni istemci / SQL ayrı onayla, aynı senaryo yeniden.
- Kalıcı etkiler: M21 nesneleri; K5 Test kayıtları ve hareketleri (mali kayıtlar silinmez, iptal fişiyle kalır; çöp kayıtları 30 gün);
  stok / sevk / fatura / cari hareketleri; onay istekleri; işlem izi, günlük, Supabase oturum ve jeton kayıtları. Geçici yetki ve onay ayarı
  değişirse önceki değer kaydedilir ve sonunda geri alınır. Ölçülmeyecek: gerçek ikinci cihaz (yerine ikinci profil), gerçek ağ kesintisi.

### 16.29 K-6 / P-10 — onaylı sıra: kanıt, iki kasa DENE, M21 DENE, tarayıcı denetimi (21 Aralık 2026)

Kullanıcı onayı: "T1–T6 pilot test planını ve belirtilen K5 Test kayıtlarının kalıcı etkilerini onaylıyorum. … Bu onay M21'in kalıcı
kurulumu veya iki kasanın kalıcı onarımı değildir." Sıra: (1) iki kasa + bekleyen niyetlerin salt okur kanıtı; (2) iki kasa onarımının
yalnız DENE / ROLLBACK provası, kalıcı onarım sonucu görüldükten sonra ayrı onay; (3) M21 sabit commit / özet / hak envanteri / geri alma
doğrulaması + pilot kurulum provası, kalıcı kurulum ayrı onay; (4) iki kasa sonuçlanmadan 977 açılmaz, eski bekleyen kayıt yeniden
gönderilmez; (5) sonra T1–T6; tarayıcı denetimi önce GERÇEKTEN doğrulanır.
- (1) `k6-kasa-kanit-salt-okur.sql` — tek read only işlem; kasa, niyet (içerik md5; sahip yalnız "iz kullanıcısı mı"), çöp, işlem izi, silme
  arşivi sayısı, genel bekleyen niyet, K-6b koşullarının evet / hayır ön izlemesi, `kanit|OZET|…` md5. E-posta / uuid / jeton basmaz.
  Yerel: pilot durumu yeniden üretilmiş kopyada rc=0, koşulların hepsi t, DENE öncesi / sonrası özet aynı. İlk sürümde read only işlemde
  geçici tablo açma hatası (rc=3) — tablo işlemden önce açılacak biçimde düzeltildi.
- (2) `k6b-iki-kasa-onarim-DENE.sql` — bağlantı koruması eklendi (yalnız `-v proje=pebqvacukggzgbdpnpab` ile pilot projede; değilse DUR).
  Yerel sınama `k6b-onarim-dene.js` 7/0 (B0 kanıt + B1–B6). ÇALIŞTIRILMADI.
- (3) M21 dosyaları sabit commit `94dd5929` ile birebir (md5 `4ff1e5d1…` / `ccea082a…`, CR yok, üst düzey begin / commit / meta yok).
  P-10 paketi `ceeeb510` (`stok-v2/pilot/p10-paket-manifest-1.744.977.txt`): `p10-m21-dene.sql` (önkoşul → envanter → M21 → nesne / hak /
  veri değişmedi denetimi → envanter → geri-al → envanter → rollback → envanter; UYGULA yolu yok). Hak envanteri farkı yalnız 3 işlev satırı
  + işlev özeti / sayısı (704→707); `kasa_hesap_sil` authenticated EXECUTE, anon / PUBLIC yok; iki iç işlevde authenticated / anon yok;
  service_role=x Supabase varsayılanından (M14 iç işlevleriyle aynı kalıp, M21 ayrıca vermiyor). 977 pilota özel beklenen, 976 için birebir
  tutan türetme yöntemiyle üretildi. Yerel: rc=0, dört diff AYNI; durma yolları (M21 kurulu, M20 yok, proje yok, onay≠DENE) rc=3.
  Ölçülmedi: pilotta (PG 17, Supabase `postgres` rolü) çalıştırma.
- (5) Tarayıcı denetimi (21 Aralık, ölçüldü): bu oturumda kullanıcının bilgisayarına bağlantı YOK — paylaşılan klasör listesi boş,
  tarayıcı / ekran denetim aracı yok. Pilot adresi bu bulut ortamının ağ izninde yok. → T1–T6 başlatılamaz; bağlantı kurulana kadar
  "ölçülmedi". Kullanıcının elle yaptığı adımlar Claude'un yaptığı gibi raporlanmaz.

**16.29a — Kanıt-1 sonrası durma ve araç düzeltmesi (21 Aralık 2026).** Kullanıcı (kendi bilgisayarında) sabit commit'leri ayrı çalışma
klasörlerine çıkardı; MD5 (`md5sum -c`, 7 + 4 dosya) ve SHA256 (`sha256sum -c`, aynı 11 dosya) denetimleri `OK`, rc=0. Kanıt-1 rc=0 ama
**beklenmeyen**: `k6b_kosul` içinde `iz3016_usd=f`, `iz3032_tl=f`, `tl_niyet_iz3032_ayni_an=f`; niyet satırında `sahip_iz…=olculemedi`.
İlk beklenmeyen sonuçta durdu; DENE çalıştırılmadı. Neden (düzenek / araç hatası, uygulama hatası değil): 3016 / 3032 k5 aracının bastığı
`islem_izi.islem_no` (txid) değerleri; k6 kanıt ve k6b DENE dosyaları bunları `id` diye aradı. Pilotta aynı izlerin `id`'si 22 / 23 / 24
(zamanlar k5 kanıtıyla ms düzeyinde aynı: 21:15:47.561Z, 21:15:50.146Z, 21:17:02.536Z). Yerel sınama da iz kimliğini `max(id)` ile
yerleştirdiği için karışıklığı göremedi. Düzeltme: iki dosyada iz araması `islem_no = 3016 / 3032`, "sonrası" denetimi `id > (3016'nın id'si)`;
kanıt `iz|` satırı `islem_no`'yu da basar. Sınama yerleştirmesi artık `islem_no` (yerelde id'den farklı). Yerel: yeni dosyalar 7 UYGUN · 0 BULGU;
eski (1e2dac77) dosyalar aynı sınamada B0 BULGU (`iz3016_usd=f …`, pilotla aynı) — sınama hatayı artık yakalar. Kanıt-1 dosyası
(`kanit|OZET|satir=9|md5=dcaceb26…`) korunur; düzeltilmiş araçla yeni bir kanıt (kanıt-1b) alınır ve sonraki karşılaştırmalar ona göre yapılır.
Pilotta hiçbir şey değişmedi (kanıt salt okur, DENE çalıştırılmadı).

**16.29b — Pilot kanıt ve iki prova sonuçları (21 Aralık 2026; kullanıcının kendi bilgisayarında çalıştırdığı komutlar, çıktılar sohbette).**
Plan `231daad3`, uygulama `727d07d3` ayrı çalışma klasörlerinde; MD5 + SHA256 denetimleri 4 / 4 `OK`.
- Kanıt-1b (düzeltilmiş araç): rc=0; `k6b_kosul` 10 / 10 `t`; iz `id` 22 / 23 / 24 = `islem_no` 3015 / 3016 / 3032; niyet sahibi iz 3032 ve 3016
  kullanıcısı (`true`); kasa / niyet satırları kanıt-1 ile aynı. `kanit|OZET|satir=9|md5=bf4d4fa75abc9492a409d6504175361b`.
- K-6b DENE: rc=0; "koşullar tamam" → "onarım yazıldı" → sonraki durum: iki kasa aktif=f / guncelleme ve hareket (0) aynı, bekleyen niyet 0,
  yayınlanmış niyet 1 + çöp 1 (her kasa); çöp `cop-mxwcjrbt-jrk0` 21:17:02.536Z ve `cop-k6b-kasa-mxwchwbj-col9` 21:15:50.146Z, kullanıcı
  Yönetici → "sonraki durum doğrulandı" → ROLLBACK.
- Kanıt-2: kanıt-1b ile `diff` boş (rc=0) — DENE kalıcı değişiklik bırakmadı.
- P-10 M21 DENE: rc=0; önkoşul 5 / 5, işlem içi denetim 7 / 7 (veri_degismedi dahil), geri alma `M21_izi_yok` UYGUN, ROLLBACK; dört
  envanter diff'i boş (öncesi = 976 pilot beklenen; kurulum sonrası = 977 pilot beklenen; geri alma sonrası = 976; rollback sonrası = öncesi).
  Günlükteki "trigger … does not exist, skipping" kurulumun `drop trigger if exists` bildirimi.
Kalıcı onarım ve M21 kurulumu YAPILMADI; ikisi ayrı kapsam + ayrı onay (16.30).

### 16.30 A (iki kasa kalıcı onarımı) + B (M21 kalıcı kurulumu) — onaylı; UYGULA dosyaları ve yerel sınama (21 Aralık 2026)

Kullanıcı onayı (21 Aralık): "A'yı a–d seçimleriyle, B'yi de belirtilen kapsamla onaylıyorum. Onay yalnız pebqvacukggzgbdpnpab pilotu içindir.
… Aynı kapsam için yeniden onay isteme; kapsam veya beklenen durum değişirse dur. … işlem sırasında hiçbir bilgisayarda 976/977 pilotu açık
olmasın. Tarayıcı verilerini ve bekleyen kayıtları temizletme. 977'ye geçiş ve tarayıcı testleri sonraki adım; eski canlı, main ve yayın kapsam dışında."
Sıra (seçim; yerelde sınanan sıra): kanıt-3 = kanıt-1b → A UYGULA → kanıt-4 (beklenen satırlar aşağıda) → B UYGULA (kendi içinde önce / işlem içi /
commit sonrası envanter karşılaştırması) → kanıt-5 (yalnız `m21_kurulu=t` farkı).
- **A dosyaları (plan, `pilot-pebqvacukggzgbdpnpab/`):** `k6b-iki-kasa-onarim-UYGULA.sql` = DENE + `-v onay=UYGULA` koruması + son deyim `commit`
  (diff yalnız başlık / çalıştırma satırı / onay bloğu / son iki deyim). `k6b-iki-kasa-onarim-GERI-AL.sql` (ayrı karar; `-v onay=DENE` prova,
  `-v onay=GERIAL` kalıcı): iki çöp satırını + USD niyetini siler, TL niyetini yeniden "bekliyor" yapar; çöp satırı eksik / geri yüklenmiş /
  zamanı farklıysa DUR. Yan etki (ölçüldü, kasıtlı açık): `cop` silme tetiği `silinen_arsiv`'e 2 satır yazar → geri almadan sonra kanıt,
  kanıt-1b ile `arsiv|` satırları dışında aynı. Manifest `k6b-uygula-manifest.txt` (SHA256).
- **A yerel sınaması** (`test/temiz-kurulum/k6b-uygula-sina.js`, uygulama dalı): **14 UYGUN · 0 BULGU** — onaysız / yanlış onay DUR; UYGULA rc=0 +
  COMMIT, iki çöp + iki yayınlanmış niyet, bekleyen 0; kas_hesap satırları + hareket sayısı + kanıtın `kasa|` satırları aynı; P-2 envanteri aynı;
  ikinci UYGULA DUR; tarayıcının bekleyen `cop_yaz`'ı `zaten`; GERİ-AL onaysız DUR, DENE ROLLBACK, çöp satırı eksikken DUR, GERIAL → veritabanı
  özeti ve envanter UYGULA öncesiyle aynı (arsiv + 2); geri almadan sonra UYGULA yeniden rc=0; A sonra M21: `kasa_hesap_sil` iki kasada `zaten`.
- **B dosyası (uygulama dalı `stok-v2/pilot/`):** `p10-m21-uygula.sql` — P-9 UYGULA yöntemi (`\o` → `\copy` geçici tablo → satır satır; `\!` yok).
  0 korumalar (onay=UYGULA, proje, yerel kip Supabase'te ret) → 1 önkoşul (M21 YOK) → 2 öncesi envanter = 976 pilot beklenen (1421 satır; işlem
  dışı) → 3 begin → 4 M21 → 5 DENE'nin 7 denetimi → 6 işlem içi envanter = 977 pilot beklenen (1424) → 7 commit → 8 salt okur: 7 denetim +
  envanter = 977 → `uygula|SONUC|kuruldu|…`. İki pilota özel beklenen dosya bu klasöre kopyalandı (plan 231daad3 ile bayt bayt aynı).
  Manifest `p10-uygula-manifest-1.744.977.txt` (SHA256; M21 / geri-al / envanter SQL 727d07d3 ile aynı).
- **B yerel sınaması** (`test/temiz-kurulum/p10u-sina.sh`): **10 / 10** — onaysız / onay=DENE / proje yok DUR (M21 yok); öncesi envanter farkı →
  işlem açılmadan DUR; işlem içi envanter farkı ve beklenen eksik satır → DUR, commit yok (M21 yok); başarılı yol rc=0, commit sonrası
  fark 0; ikinci çalıştırma önkoşulda DUR; M21-geri-al sonrası envanter = 976. Sınamada bulunan iki hata düzeltildi: commit sonrası salt okur
  işlemde geçici tabloya `truncate` (reddedilir) kaldırıldı; sınamanın "eksik satır" senaryosu yanlış kurulmuştu (yerel dosya 1423 satır).
- **Manifest algoritması düzeltmesi:** önceki mesajda "mevcut manifestler MD5" dendi — YANLIŞ. P-7 / P-8 / P-9 paket manifestleri ve P-9 UYGULA
  manifesti SHA256; MD5 olanlar yalnız bu oturumda yazılan P-10 (`p10-paket-manifest-1.744.977.txt`) ve K-6 (`k6-p10-manifest.txt`).
  Dördü 21 Aralık'ta yeniden doğrulandı: 26/26, 29/29, 34/34, 3/3 OK. Yeni UYGULA manifestleri SHA256.
- **Kanıt-4 beklenen (A sonrası; pilot):** `kasa|` ve `iz|` satırları kanıt-1b ile aynı; `niyet|cop-k6b-kasa-mxwchwbj-col9|…|olusturma=2026-12-20T21:15:50.146Z|
  yayin=<A zamanı>|cop_silindi=-|ozet_tutarli=t|…|sahip_iz3032=true|sahip_iz3016=true`; `niyet|cop-mxwcjrbt-jrk0|…|olusturma=2026-12-20T21:17:02.536Z|
  yayin=<A zamanı>|…|icerik_md5=31def156d981d72351e105a6cb50bfb9|…`; `cop|cop-k6b-kasa-mxwchwbj-col9|tur=kasa|kaynak=kasa-mxwchwbj-col9|olusturma=2026-12-20T21:15:50.146Z`;
  `cop|cop-mxwcjrbt-jrk0|tur=kasa|kaynak=kasa-mxwchq1p-yfv4|olusturma=2026-12-20T21:17:02.536Z`; `arsiv|toplam=0`;
  `genel|kas_hesap_bekleyen_niyet=0|tum_bekleyen_niyet=0|m21_kurulu=f|pasif_cop_suz_kasa=0`; `k6b_kosul` yalnız `tl_niyet_1_bekliyor=f|usd_niyet_0=f|cop_0=f`
  (diğer yedisi t); `kanit|OZET|satir=11|…` — **YANLIŞ BEKLENTİ (16.31):** yerel sınamanın mutlak sayısı (8 → 11) pilota taşındı;
  pilotta kanıt-1b 9 satır, onarım +3 satır (USD niyeti + iki çöp) → doğru beklenti `satir=12`. Aynı bölümde "diff yalnız başlık / çalıştırma satırı /
  onay bloğu / son iki deyim" de EKSİK: bağlantı korumasının DUR iletisi de değişti (`k6b-dene:` → `k6b-uygula:`; yalnız ileti metni).
  UYGULA dosyasının başlığındaki aynı cümle düzeltilmedi (özeti değişmesin diye).

### 16.31 A + B pilotta uygulandı (21 Aralık 2026) — çalıştıran: kullanıcı (kendi bilgisayarı, psql `-W`)

Komutları kullanıcı çalıştırdı; burada yazılanlar onun yapıştırdığı çıktılardır (bu taraf yalnız dosya hazırlığı, yerel sınama ve karşılaştırma).
Sabit commit'ler: plan `e2be9af6`, uygulama `1d7f4c11` (yeni çalışma klasörleri; eskilerine dokunulmadı). İşlem boyunca 976/977 pilotu açık değildi
(kullanıcı koşulu; bu taraf doğrulayamaz).
- **Dosya doğrulama (SHA256):** plan 4 / 4 OK, uygulama 6 / 6 OK. DENE ↔ UYGULA diff'i incelendi (16.30 düzeltmesi: bağlantı DUR iletisi de farklı).
- **Kanıt-3:** rc=0; kanıt-1b ile diff boş → A'nın önkoşulu tuttu.
- **A UYGULA:** rc=0; once: TL 1/1 niyet, USD 0/0; iz 23 / 24 = islem_no 3016 / 3032; "koşullar tamam" → "onarım yazıldı" → sonra: iki kasa aktif=f,
  bekleyen 0, yayınlı 1, çöp 1 (her biri); çöp `cop-k6b-kasa-mxwchwbj-col9` (KASA USD, 21:15:50.146Z, "hareketsiz") ve `cop-mxwcjrbt-jrk0`
  (Kasa TL, 21:17:02.536Z, "hareketsiz · bakiye 0 ₺"), kullanıcı Yönetici → "sonraki durum doğrulandı" → `UYGULA SONU — kalıcı (commit)` / COMMIT.
- **Kanıt-4** (rc=0; 1b'ye göre diff rc=1, beklenen): iki niyet `yayin=2026-12-21T08:12:29.809Z` (aynı işlem), oluşturma zamanları ve TL `icerik_md5=31def156…`
  aynı, USD niyeti `icerik_md5=c347364cf8c89969022e3bcfee452e69`, ikisinde `ozet_tutarli=t`, sahip izleri true; iki `cop|` satırı beklenen kimlik / kaynak /
  zamanla; `genel|…=0|…=0|m21_kurulu=f|pasif_cop_suz_kasa=0`; `k6b_kosul` yalnız üç beklenen koşul f; `kasa|`, `iz|`, `arsiv|` satırlarında FARK YOK
  (kasalar pasif, bakiye / hareket aynı, arşiv 0). `kanit|OZET|satir=12|md5=ff2da4289530aae661fca84a8242d5eb` (16.30'daki 11 beklentisi yanlıştı).
- **B UYGULA** (`p10-m21-uygula.sql`): rc=0; hedef uygun; önkoşul 5 / 5 (M21_yok dahil); beklenen 1421 / 1424; öncesi envanter fark 0; M21 kuruldu
  (NOTICE "trigger … does not exist, skipping" = `drop trigger if exists`); işlem içi 7 / 7 (veri_degismedi dahil); işlem içi envanter = 977 fark 0;
  commit; salt okur oturumda 7 / 7 + envanter fark 0; `uygula|SONUC|kuruldu|commit_sonrasi_denetim=tamam|commit_sonrasi_fark=0`. Günlükte ayrı
  COMMIT etiketi yok (betik basmıyor) — kalıcılığın bağımsız kanıtı kanıt-5.
- **Kanıt-5** (yeni bağlantı, rc=0): kanıt-4'e göre yalnız `genel|…|m21_kurulu=t|…` ve `kanit|OZET|satir=12|md5=2fd115e41c9715a5226ebe2d957adcf1`.
Sonuç: pilotta iki kasa çöplü pasif, bekleyen niyet yok, M21 kurulu, nesne / hak envanteri 977 pilot beklenen ile aynı. Pilottaki
`kasa_hesap_sil` bu iki kasa için `zaten` döndürmeli — YEREL sınandı, pilotta ÖLÇÜLMEDİ. GERİ-AL çalıştırılmadı (ayrı karar).
DEĞİŞMEYEN / YAPILMAYAN: 977 istemcisine geçiş, tarayıcı verileri ve bekleyen kayıtlar (976'daki eski bekleyen kayıt yeniden gönderilmedi), tarayıcı
testleri (T1–T6), Edge Function, eski canlı, main, yayın, surum.json. Giriş / oturum sorunu pilotta ölçülmedi → çözülmüş SAYILMAZ.
Sıradaki (ayrı adım): 977'ye geçiş + tarayıcı bağlantısı + T1–T6.

### 16.32 K-7 — pilotta 977 istemcisi + "K5 Test Kasa 977" gerçek ekran zinciri (21 Aralık 2026)

Kullanıcı isteği: "977'ye geçiş komutlarını ver. Sabit istemci dosyasını ve tam SHA256'sını doğrula … 977 açılınca önce doğru kullanıcı–oturum
eşleşmesini ve bekleyen kayıtların durumunu kontrol et. Onarılmış iki kasada tekrar silme yapma. Sonra yeni bir "K5 Test Kasa 977" ile …
giriş → kasa aç → düzenle → sil → yenile → çıkış/giriş → çöp kontrolü. Her aşamada ekran ile sunucu sonucu eşleşsin; tek çöp kaydı oluşsun."
**Kim ne yaptı:** Bu (bulut) oturum pilota ve tarayıcıya BAĞLANMADI (klasör / tarayıcı bağlantısı yok). Tarayıcı adımlarını kullanıcının
bilgisayarında açtığı AYRI YEREL Claude oturumu (masaüstü uygulaması, yerleşik tarayıcı) yaptı; parola girişlerini, pilot sunucusunu
başlatmayı ve bütün psql sorgularını KULLANICI yaptı. Bu oturum: 977 paketini hazırladı, salt okur K-7 aracını yazıp yerelde sınadı,
adımları verdi, ekran ↔ sunucu karşılaştırmasını yaptı.
- **Paket (uygulama dalı `aaec1b5c`):** `stok-v2/pilot/istemci/atolye-erp-v1.744.977.html` — 1d7f4c11 kaynağından temiz klasörde `./yap.sh`
  ile yeniden derlendi, önceki yerel derlemeyle bayt bayt aynı; `p11-istemci-manifest-1.744.977.txt` (SHA256): HTML
  `96222e56985ce50149a62d98cf6953b9c43e2674c04645970b921a9e23a46363`, `p5-pilot-sunucu.pl` `f337fd3f…5093` (değişmedi),
  `k7-test-kasa-salt-okur.sql` `9d63867b…55a4`. Kullanıcı tarafında yerel oturum Get-FileHash ile 3 / 3 OK, HEAD aaec1b5c.
  Not: commit öncesi gizlilik taramasında 7 eşleşme çıktı (uygulamanın kendi metinleri: e-posta sunucusu örnekleri, firma listesi adresi; 976 HTML'inde
  de aynı 7) — zincirim durmadı, commit gönderildi; kişisel veri yok ama denetim yanlış kurulmuştu.
- **Pilot sunucusu:** aynı proje / adres / port (`127.0.0.1:8735`); `hazır: … /atolye-erp-v1.744.977.html (sha256 96222e56985c…)`.
  İlk denemede yanlış değer girildi ("yalnız AÇIK anahtar" reddi); benim tanı komutum girilen değerin ilk 15 karakterini bastı ve kullanıcı
  sohbete yapıştırdı — değerin ne olduğu bilinmiyor; parolaysa değiştirilmesi önerildi (kullanıcı kararı). Tanı komutu karakter basmayacak
  biçimde düzeltildi.
- **Ön durum:** `k7-0` (açılıştan önce) = `k7-1` (girişten sonra): test kasası yok, iki onarılmış kasa `aktif=f|niyet=1|yayinli=1|cop=1`,
  bekleyen niyet 0, `m21_kurulu=t`, onarım sonrası iz 0 (`md5=3201ac7b…`). Yerleşik tarayıcıda bekleyen kayıt 0; 976'nın eski bekleyen
  kayıtları kullanıcının olağan tarayıcısındadır (ayrı depo — çıkarım), dokunulmadı / gönderilmedi.
- **Kullanıcı–oturum:** ekranda ad "?" (kullanıcı kaydında `ad` alanı YOK, `kullaniciAdi` dolu — görüntü eksikliği); jeton e-postası =
  ERP kaydının e-postası (evet; tek eşleşme; değer basılmadı); sunucu: kasanın `olusturan`ı → `iz_ad` = Yönetici; düzenle / sil izleri
  `kullanici=Yönetici` = ekrandaki `kullaniciAdi`.
- **403 / 404 (beklenen):** 11 doğrudan GET (tanimlar, cariler, cari_hareketleri, urunler, siparisler, siparis_kalemleri, cop, muhasebe,
  faturalar, teklifler, fis_listesi) 403 → her biri `rpc/*_oku` ile 200. 404: `surum`, `site_talepleri`, `rpc/site_kayit_listesi` (pilotta
  kurulu değil; tekrar tekrar yoklanıyor).

| Aşama | Ekran / tarayıcı (yerel oturum) | Sunucu (kullanıcının k7 sorgusu) | Eşleşme |
|---|---|---|---|
| Kasa aç (Tahsilat / Ödeme gir › Nakit › "+" › Kasayı aç; ayrı "Yeni kasa" düğmesi YOK, v1.744.35'te kaldırılmış) | "eklendi"; tek `rpc/kas_yaz` 200; `kasa-mxx1iskd-zeih`, TRY, 0 ₺; bekleyen 0 | tek kasa, aynı kimlik, `aktif=t`, `para=TRY`, `hareket=0`; `olusturan` → Yönetici; ekleme iz'e düşmez (M7b4: kas_hesap yalnız güncelleme izli) | ✓ |
| Düzenle (kalem) | "güncellendi"; tek `kas_yaz` 200; ad "K5 Test Kasa 977 D", kimlik aynı | ad değişti; iz `islem_no=3127`, `kullanici=Yönetici`, `kas_hesap:guncelleme` | ✓ |
| Sil (çöp simgesi › "Sil") | "silindi — Çöp Kutusu'nda kaydı duruyor"; tek `rpc/kasa_hesap_sil` 200, `kas_yaz` 0, `cop_yaz` 0; liste boş | `aktif=f`; tek niyet `cop-mxx1pd8c-ksq3` yayınlı (aynı an 09:01:14.588Z), tek çöp; iz `islem_no=3132` Yönetici; `k7-4 md5=240f73b7…` | ✓ |
| Yenile | giriş ekranı geldi (B-1); giriş sonrası kasa yok, çöp 3, yazma yalnız `gunluk` 201, bekleyen 0 | `k7-5` = `k7-4` | ✓ |
| Çıkış / giriş | çıkış: oturum silindi, okumalar 401, bekleyen 0; çıkış anındaki yazma ÖLÇÜLMEDİ (sayfa kendini yeniledi); giriş: Yönetici, v1.744.977, yalnız `gunluk` 201 | `k7-6` = `k7-4` | ✓ (çıkış yazması ölçülmedi) |
| Çöp kontrolü | Çöp Kutusu 3: K5 Test Kasa 977 D **1** (Kasa, 21.12.2026 12:01:14, Yönetici, "hareketsiz", "geri yüklenemez"); KASA USD 1 (00:15:50); Kasa TL 1 (00:17:02) | tek `test_cop`; onarılan iki kasa `cop=1` değişmedi | ✓ |

Saatler ekranda yerel (UTC+3), sunucuda UTC — 12:01:14 = 09:01:14Z. Onarılmış iki kasaya hiçbir adımda yazma gitmedi (bütün k7'lerde aynı).
**Bulgular / açık:**
- **B-1 (giriş / oturum, AÇIK):** ilk açılıştaki bulut giriş ekranından girişte `oturum:aktif` yazılmıyor (yerel oturumun kaynak okuması:
  `src/100-app.jsx:1029`; ikinci giriş ekranı `:5327` yazıyor) → sayfa yenilenince yeniden giriş isteniyor. İki kez gözlendi (giriş →
  yenile; çıkış → giriş). Kaynak satırları bu oturumda doğrulanmadı. Düzeltilmedi (yeni geliştirme yok). Giriş / oturum sorunu ÇÖZÜLMÜŞ SAYILMAZ.
- Kullanıcı kaydında `ad` yok → menüde "?" (veri; düzeltilmedi).
- Gizli Tanımlar ekranının çöp sayacı ekran açılana kadar eski (2 → açılınca 3).
- Çıkıştaki "Çıkış yaptı" günlük yazması ölçülmedi. Çöp satırındaki "geri yüklenemez" ibaresinin nedeni incelenmedi.
- Yerleşik tarayıcıda F5 tuşu sayfayı yenilemedi; yenileme `location.reload()` ile (araç sınırı, uygulama değil — çıkarım).
Ölçülmedi: dar (Yönetici olmayan) kullanıcılar, ikinci cihaz, kullanıcının olağan tarayıcısındaki eski 976 bekleyen kaydının 977 ile davranışı.
Bu kayıt T1–T6'nın tamamlandığı, canlıya hazırlık ya da genel stok denetimi iddiası değildir. Eski canlı, main, yayın, surum.json değişmedi.


### 16.33 B-1 düzeltmesi + "?" adı + "geri yüklenemez" açıklaması — istemci 1.744.978 (21 Aralık 2026; YALNIZ YEREL + pilot paketi hazır, pilotta SINANMADI)

Kullanıcı: "B-1'i düzelt: ilk bulut girişinden sonra kullanıcı–oturum eşleşmesi doğru biçimde kurulsun; yenilemede gereksiz giriş
istenmesin. Süresi dolmuş veya farklı kullanıcıya ait oturumu kabul ederek çözme. Bekleyen kayıt sahipliği korunsun." / "'?' adını
güvenilir kullanıcı kaydından düzelt; yalnız görüntü için mevcut yönetici kaydını değiştirme. 'Geri yüklenemez' ibaresinin kasa için
tasarlanmış sınır mı, hata mı olduğunu açıkla."

**B-1 nedeni (kaynakla doğrulandı, `src/100-app.jsx`):** iki giriş yolu var. (1) Veri anahtarla okunamadığında açılan BULUT GİRİŞ
EKRANI (065 `BulutGirisEkrani`) → girişten sonra veri jetonla yeniden okunur → "ön giriş eşleşmesi" efekti kullanıcıyı Tanımlar kaydıyla
eşleyip içeri alır. Bu efekt `oturum:aktif`'i HİÇ yazmıyordu. (2) NORMAL GİRİŞ EKRANI (065 `GirisEkrani`, çıkıştan sonra / veri
okunabildiğinde) `oturumSakla` çağırıyordu. Yenilemede geri yükleme `oturum:aktif`'ten yapıldığından (1). yoldan girenden giriş yeniden
isteniyordu. Pilotta K-7'de iki kez gözlenen buydu.

**Düzeltme (seçim — en dar):** ön giriş eşleşmesi artık `oturumSakla(k, true)` çağırır; ÖNCE jetonun sahibi (`bulutOturumEpostasi`) ile
eşlenen kaydın aynı kişi olduğu `kimlikTutarliMi` ile denetlenir. Eşleşme e-postayla, yoksa kullanıcı adıyla yapılıyordu: ad eşleşmesi
e-postası farklı bir kayda düşebilir. Jeton yoksa ya da kişi farklıysa içeri ALINMAZ, jeton düşürülür (`supabaseCikis`), güvenlik günlüğü
yazılır, ileti gösterilir. DEĞİŞMEYENLER: 12 saatlik `oturum:aktif` süresi, açılıştaki geri yükleme kimlik denetimi (977), çalışırken
kimlik bekçisi (977), bekleyen kayıt defteri ve sahip etiketi (025/049 — bu değişiklik onlara dokunmaz; ölçüm: tam takım, aşağıda).

**"?" adı:** pilot yöneticisinin kaydında `ad` yok (`kullaniciAdi` + `eposta` var); menü `ad`'ın baş harfini alıyordu → "?". Yeni
`kullaniciGorunenAdi(k)` (030) = `ad`, yoksa `kullaniciAdi`; YALNIZ kullanıcı menüsünde (düğme harfleri, başlık, açılan paneldeki ad).
Kaynak: sunucudan okunan Tanımlar kaydı (`aktifKullanici` → `tanimlar_oku`), jeton ya da yazılan giriş metni değil. Kayda yazılmaz;
yönetici kaydı değiştirilmedi. Kayıt damgalarındaki `kullanici` alanları (fiş, iz vb. `aktifKullanici.ad`) DEĞİŞTİRİLMEDİ — `ad`'sız
kullanıcıda boş kalır (sunucu izi `iz_kisi` ile jetondan türetilir, etkilenmez). Bu ayrı bir konu; kapsam dışı (seçim).

**"Geri yüklenemez" — tasarlanmış sınır, hata DEĞİL (kaynakla):** kasa / banka hesabının çöp kaydı her iki yolda bilerek
`geriAlinabilirMi: false` yazılır — istemci eski yolu (`src/205-muhasebe.jsx`, M21 yokken) ve sunucu M21 `kasa_hesap_sil`
(`stok-v2/model2/M21-kasa-sil-tek-islem.sql`, `cop_yaz` çağrısı). Çöp ekranı (130 Tanımlar) bu bayrakta "Geri yükle" düğmesi yerine
"geri yüklenemez" yazar; araç ipucu: "Bu tür kayıtlar otomatik geri yüklenemez; içeriği görüp elle girebilirsiniz". Gerekçe: M14 tür
tablosu kasa / banka için `kas_hesap` "pasif" yolunu tanır (silme = `aktif=false`, satır silinmez), ama hesap için GERİ AÇMA (pasiften
aktife) yolu yazılmadı; hareketli hesap zaten silinemez (M21 KH006). K-7'deki "K5 Test Kasa 977" bu yüzden "geri yüklenemez" gösterdi —
beklenen davranış. Hareketsiz hesabın geri açılması ileride eklenebilecek bir özellik (öneri; yapılmadı, onay yok).

**Ölçüm — yerel, sahte Supabase (yeni `test/senaryo-bulut-on-giris-oturum.js`, altın 3 koşuda aynı):** her aşamada ekran kullanıcısı
(`data-aktif-kullanici`) = `oturum:aktif` = REST isteklerinin jeton sahibi = yazmaların jeton sahibi.

| aşama | yol | ekran | depo | jeton (istekler) | sonuç |
|---|---|---|---|---|---|
| A1 ilk giriş (Mahmut) | bulut giriş ekranı | k1 | k1 | mahmut | ✓ (977: depo BOŞ) |
| A2 yenile | — | k1 | k1 | mahmut | ✓ (977: giriş ekranı) |
| A3 sekme kapat / yeni sekme | — | k1 | k1 | mahmut | ✓ (977: giriş ekranı) |
| A4 çıkış | — | yok | yok | — | normal giriş ekranı |
| A5 başka kullanıcı (`ad`'sız) | normal giriş ekranı | k2, menü "A" | k2 | ayse | ✓ (977: menü "?") |
| A6 yenile / A7 sekme kapat-aç | — | k2 | k2 | ayse | ✓ |
| R3 depo kaydı başka kişinin (k1, jeton ayse) | — | yok | silindi | jeton düştü | reddedildi ✓ |
| R2 süresi dolmuş kayıt (13 sa) | — | yok | silindi | (giriş istendi) | reddedildi ✓ |
| R1 ad eşleşmesi e-postası farklı kayda | bulut giriş ekranı | yok | yok | jeton düştü | reddedildi ✓ (yalnız güvenlik günlüğü yazması, doğrulanmış jeton sahibi adına) |

Karşılaştırma: aynı senaryo düzeltmesiz `100-app.jsx` ile koşuldu → A1'de depo boş, A2/A3 giriş ekranı, A5/A6 menü "?" (B-1 ve "?"
yerelde yeniden üretildi). Yan bulgu (düzeltildi): `test/senaryo-oturum.js` yenilemeden sonra kökü bağlamadığı için "yenilemede giriş
istemiyor" ölçümünü BOŞ sayfada yapıyordu (sınama paketi kendini bağlamaz; `ortak.js` `goto`'dan sonra elle çizer). Artık bağlanıyor ve
içeride olunduğu (`ekrandakiKullanici: k1`) ölçülüyor; altın güncellendi. `senaryo-giris-oturum.js`'teki `ikinciSekme` aynı eksikliği
taşıyordu ve hiç çağrılmıyordu (ölü); file:// adresiyle `goto` içerdiği için `kok-denetim.js` 977'den (94dd5929) beri kırmızıydı —
ölü kod kaldırıldı, senaryo çıktısı önce / sonra aynı, kok-denetim temiz. R1'de ret iletisi (toast) senaryoda yakalanamadı; ret DURUMLA
kanıtlandı (kullanıcı yok, depo boş, jeton düştü).

Tam takım (978, `0b00ddba`): ilk koşu rc=1 — tek kırmızı `kok-denetim` (yukarıdaki ölü kod; 287 senaryo AYNI); düzeltmeden sonra ikinci koşu **rc=0, 287 senaryonun 287'si AYNI**, birim testleri temiz.

**Pilot paketi:** `stok-v2/pilot/istemci/atolye-erp-v1.744.978.html` + `stok-v2/pilot/p12-istemci-manifest-1.744.978.txt` (SHA256) +
salt okur kimlik ölçümü `stok-v2/pilot/k8-kimlik-olcum.js` (GET `/auth/v1/user` + `rpc/tanimlar_oku`; jeton / anahtar / e-posta / ad
basmaz; yalnız opak kayıt no'ları ve doğru / yanlış; `bekleyen:*` anahtarlarını `@firma` eki atılmış adla ve değer uzunluğuyla, sahip etiketini yalnız sınıfla — şimdiki-jeton / başka / oturumsuz / etiketsiz — gösterir, değeri basmaz). Kod `0b00ddba`, paket commit'i `b8f5075e`. Sahte sunucuda sınandı (A1: ekran = depo = sunucu = k1; A5: k2, sunucu kaydında ad
yok, menü "?" değil; bekleyen sahip = şimdiki-jeton). PİLOTTA SINANMADI. Kasa zinciri: değişiklik kasa / çöp yoluna dokunmuyor (100-app ön giriş efekti + 030 görünen ad
+ 100-app menü) → kasa zincirinin tekrarı gerekmiyor (çıkarım: değişen dosya / satırlar kasa yolunda değil).

Bu kayıt giriş / oturum sorununun pilotta çözüldüğü iddiası değildir; pilot ölçümü yapılana dek B-1 AÇIK sayılır.
