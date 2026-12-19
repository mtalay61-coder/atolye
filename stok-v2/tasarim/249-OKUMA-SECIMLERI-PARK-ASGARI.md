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
| K-249-5 | Park küçültme (seçenek B) uygulansın mı | uygula (yerel, ölçümlü) / bekle |
| — | S-1 … S-8 | onay / değişiklik |
