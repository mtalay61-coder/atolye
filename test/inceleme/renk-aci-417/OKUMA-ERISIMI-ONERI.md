# Açı fotoğrafları — OKUMA erişimi (KARAR VERİLDİ 9 Aralık: ana fotoğrafla aynı)

**KARAR (9 Aralık, kullanıcı, aynen):** "Açı fotoğrafları: Normal ana fotoğrafla aynı okuma/görünürlük kuralını kullansın; bu karar
yazma ve silme yetkilerini genişletmesin." Öneri B (yalnız listede ve pasif olmayan hesap) bu kararla UYGULANMAYACAK;
`okuma-oneri-taslak.sql` yalnız kayıt olarak kalır.

Bugünkü kodla karşılaştırma (baş `1054b0d`; kod DEĞİŞTİRİLMEDİ):

| Konu | Ana fotoğraf (`urunler.renk_resimleri`) | Açı fotoğrafı (`urun_renk_gorselleri`) | Karara göre |
|---|---|---|---|
| Okuma (giriş yapmış hesap) | `rls-kimlik.sql` politikası `giris_yapmis_hersey` — `authenticated`, `using (true)` | `urun-renk-gorselleri.sql`: aynı politika, aynı rol, `using (true)` | **uyumlu** (yerel şema / dosya okuması; canlı politika ayrıca doğrulanmadı) |
| Listede olmayan / pasif hesap | okur | okur (ölçüldü, seçenek A) | uyumlu (ikisi aynı) |
| `anon` | tablo izni yok | tablo izni yok | uyumlu |
| Herkese açık vitrin (`herkese_acik_vitrin`, anon işlevi) | "Sitede / Herkese açık" ürünün ana fotoğrafını verir | vermez | **FARK** — açı fotoğrafları vitrinde yok. Kod değiştirilmedi: vitrine eklemek yeni özellik + anon okuma genişlemesi olur; ayrı karar |
| Ekranda görünen yer | Stok, Depo, Paketleme, Sipariş, fiş, ürün seçici… | yalnız ürün kartı + katalog (StokModule) | erişim kuralı değil, gösterim yeri; değiştirilmedi |
| Yazma / silme | `urunler` yazması (herhangi modülde yazma yetkisi — `b3a_yazma_koru`) | `urg_satir_koru`: ekleme stok kaydetme/düzenleme, silme stok silme/düzenleme; renk başına 5 | karar gereği GENİŞLETİLMEDİ (açı tablosu daha dar kalır) |

---

Aşağısı kararın ÖNCESİNDE yazılan öneri metnidir (kayıt için, değiştirilmedi).

Bu belge bir **öneri** sunar; bir şey uygulamaz. `urun-renk-gorselleri.sql` bugünkü hâliyle kalıyor: okuma, giriş yapmış **bütün**
hesaplara açık. Bu durum kabul edilmiş sayılmaz. Aşağıdaki taslak (`okuma-oneri-taslak.sql`) yalnız yerel kopyada sınandı; canlıda
çalıştırılmadı ve çalıştırılmayacak.

## 1. Bugün kim görüyor, kim görmeli?

Koddan (satır numaraları bu daldaki kaynak):

- **Açı fotoğraflarının gösterildiği yerler:** yalnız iki yer var, ikisi de `StokModule` (152) içinde.
  - ürün kartındaki kamera düğmesi ve pencere (`RenkAciDugmesi`, 160)
  - katalog detayındaki açı şeridi (`KatalogAciGorseli`, 152)
- **Bu ekranlar istemcide modül yetkisi istemez.**
  - "Stok" ve "Ürün Stok" sekmeleri menüde yetkiye bağlı değil.
  - Sekme yetki tablosunda (`SEKME_MODULU`, 100-app.jsx:1445) da yoklar. Bu tabloda stok görüntüleme yalnız Modelhane ve Fiyat
    Listesi için aranıyor.
  - Sonuç: kullanıcı listesindeki herkes katalogu ve ürün kartını açabiliyor; satış / sipariş personeli, üretimci, depocu dahil.
- **Ana renk fotoğrafı (`urunler.renk_resimleri`) çok daha geniş yerde görünür:**
  - Stok, Depo, Paketleme, Sipariş, fiş ve ürün seçici. Bunların çoğu kapısız.
  - Cari ve Üretim ekranları kendi modül yetkisini ister.
  - Herkese açık vitrin (`herkese_acik_vitrin`, anon) yalnız "Sitede / Herkese açık" işaretli ürünlerin ana fotoğrafını verir. Açı
    tablosuna değmez.

**"Katalogda görmesi gereken kullanıcı"** bugünkü ekran tasarımına göre listedeki her etkin kullanıcıdır. Okumayı
`yetki_var_mi(['stok'], 'goruntuleme')` gibi bir modül yetkisine bağlamak bu yüzden önerilmez. Stok görüntüleme yetkisi olmayan bir
satış personeli katalogu açar ama açı karelerini "yüklenemedi" olarak görür. Ekran açık kalırken veri kapalı olur; bu da tutarsız bir
deneyim.

## 2. Listede olmayan hesap ayrıca değerlendirildi

**Ölçüm:** `okuma-oneri-cikti.txt` ve 401'in `yetki-sinama` Y6 / `yanit-kaybi` Y4 ölçümleri. Supabase Auth'ta hesabı olup ERP
kullanıcı listesinde olmayan bir hesap, bugün açı fotoğraflarının hepsini okuyabiliyor.

**Uygulama bu hesabı içeri almaz, ama veri yine iner:**
- Uygulama eşleşme yapamayınca "Bulut hesabı var ama Tanımlar'da bu kullanıcı yok" der ve giriş ekranına döner (100-app.jsx:997-1006).
- Ancak bu denetim, veri yüklemesi bittikten sonra istemcide çalışıyor.
- Ayrıca REST'e doğrudan istek atan biri hiçbir istemci denetimine takılmaz.

**Böyle bir hesap nasıl oluşabilir?** Depodan çıkan bilgiye göre:
- Kayıt (sign-up) kapalı olmalı: `yeni-firma-kurulum.md:18` ("Allow new users to sign up KAPALI").
- Hesapları Yönetici, `kullanici` Edge Function ile açar ve siler.

Bu durumda listede olmayan hesap şu yollarla ortaya çıkabilir:
- (a) Listeden çıkarılmış ama Auth hesabı silinmemiş eski kullanıcı.
- (b) Pasif yapılmış kullanıcı. `yetki_var_mi` pasif alanına bakmıyor, okuma politikası da bakmıyor.
- (c) Canlıda kayıt açıksa, gömülü publishable anahtarla kendine hesap açan herhangi biri.

**Doğrulanmadı:** canlı projede kaydın gerçekten kapalı olduğu depodan görülemiyor.
- Bu salt okur bir kontrol: Supabase › Authentication › Sign In / Providers › Email › "Allow new users to sign up".
- **Kayıt açıksa sorun bu tabloyla sınırlı değildir.** `rls-kimlik.sql` bütün tablolara "giriş yapmış herkes" erişimi verir; böyle bir
  hesap ERP'nin bütün verisini okuyabilir.

**Önemli sınır:** okumayı yalnız bu tabloda daraltmak, listede olmayan hesabın **ana** renk fotoğraflarını ve öteki bütün tabloları
okumasını değiştirmez (ölçüldü: aynı hesap `urunler`'i okuyor). Bu tabloda yalnız ek açı fotoğrafları korunur. Listede olmayan hesabın
genel olarak engellenmesi `rls-kimlik.sql` düzeyinde ayrı ve daha geniş bir karardır; burada önerilmiyor, yalnız not ediliyor.

## 3. Seçenekler

| | Okuma kuralı | Katalog kullanıcıları | Listede olmayan / pasif hesap | Bedeli |
|---|---|---|---|---|
| **A** (bugün) | giriş yapmış her hesap | görür | **okur** | yok; öteki tablolarla aynı model |
| **B** (önerilen) | listede olan ve pasif olmayan hesap; giriş sistemi bilerek kapalıysa herkes | görür (rol / modül aranmaz) | **okuyamaz** | yeni bir yardımcı işlev + politika (`okuma-oneri-taslak.sql`); istemci değişmez |
| C | modül yetkisi (ör. stok görüntüleme) | stok yetkisi olmayan görmez ("yüklenemedi") | okuyamaz | ekranla tutarsız; tutarlı olması için katalog / kartın da aynı yetkiye bağlanması gerekir (ayrı ekran kararı) |

**Öneri B'nin gerekçesi:**
- Ekranın bugün kime açık olduğuyla birebir örtüşür: listedeki etkin kullanıcı.
- Açı fotoğrafları için listede olmayan ve pasif hesap açığını kapatır.
- Yazma kuralına dokunmaz: yazma yine satır kuralında, stok modülünde kaydetme / düzenleme / silme yetkisine bağlı.
- `yetki_var_mi` ile aynı e-posta eşleştirmesini kullanır.

**B'nin bilinen sınırları:**
- Ana fotoğraf ve öteki tablolar açık kalır (yukarıda).
- Pasif denetimi yalnız bu tabloya gelir; `yetki_var_mi` yine pasife bakmaz. Bu ayrı bir bulgu olarak not edildi.

## 4. Taslağın yerel sınaması

Betik `okuma-oneri-sinama.sh`, çıktı `okuma-oneri-cikti.txt`. Gerçek `authenticated` / `anon` rolleriyle iki kopyada koşuldu:
- **A:** bugünkü kurulum
- **B:** A + taslak

Hesaplar:
- Yönetici
- stok yetkili
- yalnız sipariş yetkili
- yalnız üretim yetkili
- listede ama pasif
- Auth'ta var ama listede yok
- jetonsuz istek
- giriş sistemi kapalıyken listede olmayan hesap

Ek olarak B'de yazma kuralının değişmediği (üretimci ekleyemez, stokçu ekler) ve listede olmayan hesabın `urunler`'i hâlâ okuduğu
ölçüldü. Sonuçlar §5'te.

## 5. Ölçüm sonucu

(Aşağıdaki tablo `okuma-oneri-cikti.txt`'den.)

Her kopyada ürünün tek bir açı satırı var; "1 satır" = okuyabiliyor, "0 satır" = göremiyor.

| Hesap (gerçek `authenticated` rolü, jeton taklidiyle) | A — bugün | B — öneri |
|---|---|---|
| Yönetici | 1 satır | 1 satır |
| stok görüntüleme + kaydetme | 1 satır | 1 satır |
| yalnız sipariş yetkili (katalogu açabilen satış personeli) | 1 satır | 1 satır |
| yalnız üretim yetkili | 1 satır | 1 satır |
| listede ama **pasif** | 1 satır | **0 satır** |
| Auth'ta hesabı var, **listede yok** | 1 satır | **0 satır** |
| jetonsuz istek (`anon`) | ret (`permission denied`) | ret (`permission denied`) |
| giriş sistemi bilerek kapalı (`girisAktifMi=false`), listede olmayan hesap | 1 satır | 1 satır (bilinçli: giriş kapalıyken kullanıcı listesi kimlik süzgeci değil) |
| listede olmayan hesap, `urunler` (ana renk fotoğrafı dahil) | 6 ürün satırı | 6 ürün satırı — **B bunu değiştirmez** (§2 sınır) |
| yazma: yalnız üretim yetkili ekler | ret (satır kuralı, 42501) | ret (aynı) |
| yazma: stok yetkili ekler | eklendi | eklendi |

Sonuç: B, katalogu açabilen her etkin kullanıcının (rol aranmadan) açı fotoğraflarını görmesini korur; yalnız pasif ve listede
olmayan hesabın bu tablodan okumasını keser. Yazma davranışı iki kopyada aynı. Çıktı başındaki "GENEL | KURULU (7 rows)" satırı,
kurulum dosyasının son doğrulama sorgusunun kesilmiş kuyruğudur (`tail -3`); kurulumun hatasız bittiğini gösterir.

## 6. Karar

Bu belge kararı vermez. Seçenekler:
- **A:** bugünkü gibi kalsın.
- **B:** taslak, kurulum dosyasına ayrı bir değişiklik olarak girer. Yeniden sınanır, siz çalıştırırsınız.
- **C:** önce katalog / ürün kartı ekranının yetki kararı verilir.

Ayrıca, seçenekten bağımsız ve salt okur bir kontrol önerilir: canlı projede Auth kaydının (sign-up) kapalı olduğunun doğrulanması.
