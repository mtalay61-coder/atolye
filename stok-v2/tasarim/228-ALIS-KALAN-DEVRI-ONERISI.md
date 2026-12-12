# 228 — Kısmen kabul edilmiş alış kaleminin kalanı: tek sayımlı devir — ÖNERİ

Durum: **yalnız öneri**. Kod yok, SQL yok, sınama yok. Reçete çalışmasından (227 / A3-R) AYRI tutulur.
Canlı, main ve yayın kapsam dışında. A3 tamamlanmadı.

Kullanıcı kararı (12 Aralık): 227 §6'daki **B seçeneği mevcut hâliyle kabul edilmedi**. B'de eski kalem açık kalır, yeni kalem de açılır. Bu
durumda aynı kalan iki kalemde görünür. Sonuç: çift sipariş ve yanlış toplam riski. İstenen: **kabul edilmiş geçmiş değişmeden, devredilen
kalan bütün ilgili ekran ve hesaplarda yalnız bir kez sayılsın.**

## 1. Sorun (K5)

- Model 2'de alış kalemi (`siparis_kalemleri` satırı) bir varyanta `stk2_kalem_esleme` ile bağlanır.
- İlk kesin kabulden sonra eşleme sabittir. Eşlemeyi değiştirme denemesi `stk2_kalem_esle` içinde M2113 ile reddedilir.
- Kalem kimliksiz ya da yanlış kimlikle eşlenmiş ve kısmen kabul görmüşse, kalan miktar doğru varyanta bağlanamaz. YCZ ile yolda bağları
  çözülse de durum aynıdır.
- Kabul edilen kısım (ALG fişleri, `karsilanan`, mali kayıtlar) doğrudur ve değişmemelidir.

## 2. "Bir kez sayılır" ölçütü — nerede ölçülür

Kalan bugün şu yerlerde, `miktar − karsilanan` ya da eşlemenin `ana_miktar − d0_karsilanan_ana − kabul` hesabıyla okunur:

| Yer | Okuduğu | Devirde ne görmeli |
|---|---|---|
| Eski istemci: sipariş kartı / sipariş özeti / alış listesi (`340`, `330`, `325`, `220`) | kalemin `miktar`, `karsilanan` | kalan **bir** satırda |
| Eski istemci: planlama, MRP, beklenen alış (`078-planlama`, `230-mrp`, `240`, `335`, `056`) | ürün başına açık alış | kalan **bir** kez, doğru üründe |
| Eski istemci: rezervasyon (`020`) | alış kalemi kalanı | kalan bir kez |
| Eski istemci: stok fişi alış kalemi seçimi (`255` `kalemKalani`) | `miktar − karsilanan` | kalan bir satırda |
| Sipariş toplamı / cari / gün sonu / rapor (`245`, `262`, `264`, `265`, `089`) | kalem `miktar × fiyat`, faturalar | **değişmez** (mali kayıt korunur) |
| Model 2: bekleyen alış, mal kabul (`159-stk2-kabul`) | eşleme + kabul satırları | kalan bir kez, doğru varyantta |
| Model 2: yolda, ihtiyaç eksik sütunu (`stk2_yolda_bakiye`, `stk2_ihtiyac_v`) | yolda bağları | yolda yalnız bir bağ zincirinde |
| A2 denetimi (U-satırları: kalan ≥ yolda) | eşleme kalanı | bozulmaz |

## 3. Neden yeni kalem açmak (A ve B) bir kez sayımı bozar

- **B** (eski kalem aynen, yeni kalem ayrıca): eski istemcinin bütün ekranları `siparis_kalemleri`'nden okur. İki kalemin kalanı toplanır.
  Model 2'de işaret koymak bu ekranları düzeltmez. → **Reddedildi.**
- **A** (eski kalemin `miktar`ı kabul edilen kadara iner, yeni kalem kalanla açılır): kalan bir kez sayılır. Ama kalemin `miktar`ı değişir.
  Sipariş toplamı, KDV ve cari etkisi bölünmelidir; bu da mali kayda dokunur. Ayrıca kalem izi değişir ve eşleme bayatlar.
  → Ancak tutar bölme kuralı kullanıcıca belirlenirse.

## 4. Önerilen yol — C: kalemi tek tutup kalanını ikinci eşleme dilimine devretmek

**Ana fikir:** yeni sipariş kalemi AÇILMAZ. Kalem tek kalır, kalan tek yerde durur. Yalnız model 2'deki eşleme **dilimlere** ayrılır:

- **dilim 1** = kabul edilmiş kısım. Eski (sabit) eşleme, eski varyant. Değişmez.
- **dilim 2** = devredilen kalan. Kullanıcının seçtiği doğru varyant ve birim.

### 4.1 Veri (yalnız model 2 tabloları; mevcut tabloların satırı ve sütunu değişmez)
- Yeni tablo `stk2_kalem_kalan_devri`. Alanlar:
  - kalem_id, eski_esleme_id, yeni_esleme_id;
  - devir_ana_miktar: eski eşlemenin sunucuda hesaplanan kalanı, devir anında;
  - gerekçe (zorunlu), istek, devreden (auth.uid), zaman;
  - durum: `gecerli` / `geri_alindi`. Silinmez.
- `stk2_kalem_esleme`'ye satır eklenir (yeni eşleme, `kaynak = 'devir'`). Sütun eklenmez. Bugünkü kural "kalem başına tek geçerli eşleme"dir.
  Bu kural devirli kalem için "dilim başına tek" olur. Bu, M2'de **kısıt değişikliğidir**.
  - Ayrıntı: benzersiz indeks `(kalem_id) where gecerli` → `(kalem_id, dilim)`.
  - Ya da eski eşleme `gecerli` kalır ve devir tablosu onu "kalanı kapalı" sayar.
  - Hangisi olacağı uygulama ayrıntısıdır. İkinci yol mevcut indekse dokunmaz; önerim odur.

### 4.2 Kalan hesabı (tek çekirdek)
- **Eski eşlemenin kalanı = devir anına dek kabul edilen**. Yani devirden sonra eski eşlemeye kabul yapılamaz, yolda bağı kurulamaz (ret kodu).
- **Yeni eşlemenin kalanı = devir_ana_miktar − devirden sonraki kabuller.**
- Kalemin toplam kalanı (eski istemcinin gördüğü `miktar − karsilanan`) **değişmez**. Model 2'de iki eşlemenin kalanlarının toplamı da
  bununla aynıdır. Kalan tek sayılır.
- Bu eşitlik için A2 denetimine yeni bir satır eklenir: Σ dilim kalanı = kalem kalanı (ana birimde).

### 4.3 Ön koşullar (devir işlemi reddeder)
- Kalemin açık yolda bağı yok. Varsa önce YCZ ile çözülür ya da bağ fişi geri alınır (M2113'teki engelle aynı ölçüt).
- Bekleyen (tartım sapmalı) kabul satırı yok.
- Ekranın gördüğü kalan, sunucu kalanına eşit (bayat ekran reddi).
- Yeni varyant aynı ürünün etkin varyantı. Birim o ürünün birim tablosunda çevrilebilir.
- Hassasiyet: kalan yeni birimde ana birim hassasiyetine oturmalı. Oturmazsa ret; yuvarlanmaz (227'deki kural).

### 4.4 Devrin etkisi
- Kabul satırlarına, ALG fişlerine, `karsilanan`'a, `stk2_kalem_esleme`'nin eski satırına, sipariş ve cari kayıtlarına **dokunmaz**.
- Stok hareketi yazmaz. Yolda bağı yazmaz: kullanıcı sonra yeni varyantla ayrıca bağlar.
- Eski istemci hiçbir fark görmez. Kalem tek, kalan tek; planlama, MRP ve sipariş toplamı aynıdır.
- Model 2 ekranları kalanı yalnız yeni varyantta gösterir. Eski varyantta kalan 0 görünür (devredildi notuyla).

### 4.5 Ürün de yanlışsa (sınır)
- C yalnız **aynı ürün** içinde varyant ya da birim düzeltmesi içindir.
- Kalemin `urun_id`'si yanlışsa, eski istemcinin planlama ve MRP ekranları kalanı yanlış üründe sayar. Model 2'de dilim açmak bunu
  düzeltmez.
- Bu durumda devir **reddedilir**. Düzeltme, sipariş tarafında (model 1) kullanıcı kararıyla yapılır: A seçeneği ya da sipariş düzeltmesi.
- Önerim: bu durum, geçiş öncesi sayım sorgusuyla ayrı listelensin (salt okur, yalnız sayı).

### 4.6 Geri alma
- Devir yalnız yeni eşlemede kabul ve yolda bağı yokken geri alınır. Devir kaydı `geri_alindi` olur, silinmez.
- Yeni eşleme geçersiz işaretlenir. Eski eşleme yeniden "kalanı açık" sayılır.
- Kabul varsa: önce o kabuller sondan başa geri alınır (A2 kuralı).

### 4.7 Eski istemci
- Devir işlemi yalnız yeni istemcide vardır. Sunucu işlevi, yetki ve tek RPC A2 düzenindedir.
- Eski istemcinin alış kabulü (model 1 yolu) `karsilanan`'ı artırır. Bu, iki eşlemenin toplam kalanını zaten azaltır.
  - Sorun: hangi dilimden düşeceği belirsizdir.
  - Öneri: devirli kalemde düşüş önce yeni dilimden yapılsın.
  - Bu, eşleme izinin (`kalem_iz`) bayatlamasını tetikler. Bugün izin bayatlaması YOL / ALG'yi durdurur; dilim kuralı buna göre ayrıca
    tanımlanmalı.
  - **Karar gerekir** (aşağıda soru 3).

## 5. Sınama planı (uygulanırsa)
- Her ölçüm yerinde (§2 tablosu) devirden önce ve sonra kalan toplamı aynı; kalan tek satırda.
  - Eski istemcinin planlama / MRP / sipariş kartı: ekran sınaması.
  - Model 2 bekleyen / yolda / ihtiyaç: sunucu ve ekran.
- Mali: sipariş toplamı, cari bakiye, gün sonu değişmez (önce / sonra döküm eşit).
- Kabul geçmişi: ALG fişleri, kabul satırları, eski eşleme satırı bayt bayt aynı.
- Ret yolları: yolda bağı var, bekleyen kabul var, bayat ekran, farklı ürün, hassasiyet.
- Geri alma: yeni dilimde kabul yokken tam dönüş; kabul varken ret.
- Yanıt kaybı ve aynı istek; iki cihaz yarışı (devir ↔ kabul).
- A2 denetimi: yeni Σ dilim = kalem kalanı satırı, bozuk veride yakalar.

## 6. Kullanıcı kararı gereken noktalar
1. Yön olarak C (tek kalem, kalan dilimi) uygun mu? A yalnız "ürün de yanlış" durumu için mi düşünülsün?
2. Ürün yanlışsa devir reddedilsin ve sipariş tarafında düzeltilsin mi?
3. Devirli kalemde eski istemcinin alış kabulü: model 2 açıkken o kalemde eski yoldan kabul reddedilsin mi (önerim; M2283 benzeri), yoksa
   yeni dilimden düşsün mü?
4. Devir gerekçesi zorunlu mu (önerim evet), yetki ayrı anahtar mı (önerim `stok.alis_devri` ya da A2'nin eşleme yetkisi)?

Onay olmadan kod yazılmaz. Bu iş A3-R'nin kabulüne bağlanmaz.

## 7. Kullanıcı yanıtı (12 Aralık 2026) — belge olarak kalır, kod YOK
Kullanıcı: "228 şimdilik belge olarak kalsın; önce reçete eksikleri kapansın." Kullanıcının önerdiği yön (kesin uygulama kararı değil; 228 açılınca yeniden onaylanır):
1. **Yön C:** tek sipariş kalemi içinde, KABUL EDİLMİŞ kısım değiştirilmeden, kalan için **sürümlü eşleme**
   (ikinci eşleme dilimi, sürüm numaralı) uygun.
2. **Ürün yanlışsa devir REDDEDİLİR;** ayrı bir düzeltme yolu gerekir (bu belge o yolu tasarlamaz).
3. **Devredilen kısmın eski istemciden kabulü sunucuda reddedilir** (§4.7'deki "yeni dilimden düşsün" seçeneği düştü; M2283 benzeri ret).
4. **Gerekçe zorunlu**, yetki AYRI anahtar: "Alış kalanı eşlemesini düzelt" (anahtar adı uygulamada kesinleşir; mevcut eşleme yetkisine
   bağlanmaz).

**Ek koşul (kullanıcı):** "eski MRP ve rezervasyon değişmez" tek başına yeterli değil. Kalanı okuyan HER yer — eski istemcinin
planlama / MRP / sipariş kartı / rezervasyonu ve model 2'nin bekleyen / yolda / ihtiyaç hesapları — kalan miktarı **doğru varyantta ve
yalnız bir kez** görmelidir. §2 tablosundaki her ölçüm yeri için bu ayrı ayrı kanıtlanmadan devir açılmaz. Bir okuyucu bunu
sağlayamıyorsa, o okuyucunun beslendiği **ilgili eski yazma yolu açık bırakılmaz** (devirli kalemde kapatılır / sunucuda reddedilir).
§5 sınama planına bu ölçüt eklenir: her ölçüm yerinde devirden sonra kalan = önceki kalan, TEK satırda ve YENİ varyantta; eski varyantta
sıfır.

Durum: belge. Kod, SQL, sınama yazılmadı. Sıra: önce A3-R2 reçete eksikleri; 228 ayrıca açılır.
