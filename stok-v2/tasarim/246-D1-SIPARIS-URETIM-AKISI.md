# 246 — D1'de satış siparişinden üretim: M2130'un yerine geçen akış (TASARIM, 1. sürüm, 17 Aralık 2026)

Durum: **1. sürüm TASARIM (17 Aralık); kararlar sonrası YEREL UYGULAMA §11'de** (M10 sunucu paketi + istemci 1.744.952 adayı,
model2 dalı). Yalnız yerel. Canlı, main, yayın ve silme kapsam dışında. Hiçbir canlıya hazırlık iddiası yoktur.
Kullanıcı (17 Aralık): "M2130 akışını tasarla." Önceki tur (B-1c, U `e9873766`): "D1'de siparişten üretimi başlatan desteklenen yol
hangisi? Eski yolun kapanması doğru olabilir; ancak yerine çalışan yol yoksa bunu kullanım engeli olarak bildir. Taklit üretim
yanıtını uçtan uca kanıt sayma." Sonuç **kullanım engeli** olarak kaydedildi (241 §10.9 E-4).

Bu belge mevcut kararları **yeniden onaya açmaz**. Kullanıcıdan istenen yalnız §9'daki dört karardır. Önerilerim "öneri", kendi
teknik seçimlerim "seçim" diye işaretli.

---

## 1. Bugünkü durum (kaynaktan; satır numaraları U `e9873766`)

| # | Bulgu | Kanıt |
|---|---|---|
| 1 | Satış siparişinden emir açan tek yol 174 `uretim_planla`. Her üretim satırında `rezervasyon_siparis_id = siparişId` ister; boşsa ya da farklıysa reddeder. | `stok-v2/guvenlik/174-plan-kaydi-uygula.sql` ~383-392 (22023, KR132) |
| 2 | D1'de `stk2_a2_uretim_rez_koru` bu bağın eklenmesini, değiştirilmesini ve kaldırılmasını M2130 ile reddeder (A2-R, 223 §2.8). Sonuç: D1'de `uretim_planla` HER ZAMAN reddedilir. | `stok-v2/model2/M2-ayirma.sql` ~545-565 |
| 3 | 174 emirle birlikte eski hammadde rezervasyonu da yazar (`stok_rezervasyonlari`). Bu tabloya D1'de her yazma `aa_stk2_eski_yol_koru` ile kapalı. Yani bağ sorunu çözülse bile 174 D1'de çalışamaz. | `M1-temel.sql` 33, 336; 174 ~139 |
| 4 | `stk2_uretim_baslat` emir AÇMAZ. Yalnız var olan, işlem görmemiş ve rezervasyon bağı boş emri yeni modele alır; bağı olanı M2204 ile reddeder (K-A3-3). | `M3-uretim.sql` ~2625-2684 |
| 5 | Yeni modelde üretim ihtiyacının sahibi yalnız üretimdir (`stk2_ihtiyac.sahip_tur` = `uretim` \| `satis_kalem`). Üretim ile satış kalemi arasında model 2'de HİÇBİR bağ yok. 220 §3.2'deki taslak `uretim_ihtiyac.kalem_id` uygulanmadı. | `M2-ayirma.sql` 67-81 |
| 6 | **Korumalar eski bağa bağlı.** 174'ün kalem korumaları emri yalnız `u.rezervasyon_siparis_id = kalemin siparişi` ile tanır: KR137 (planlı kalem silinemez), KR144 (planlı kalemin miktarı / ürünü / rengi / bedeni değişmez), KR145 (bağ çözülemez). D1'de bağsız açılan bir emirde bu üçü **hiç devreye girmez**: planlı kalem silinebilir ya da büyütülebilir, emir siparişsiz kalır, fazla üretim mümkün olur. | 174 ~846-957 |
| 7 | Kapanış gerekçesi doğru: "Yeni modelde aynı bilgi tahsis kaydından gelir" (223 §2.8). A3-R ise "model sürümü 2 üretimde bağ yalnız tahsis fişleriyle kurulur" der (225 §1.1). Ama siparişten emir açan, kalemi emre bağlayan ve mamulü siparişe yönlendiren akış **hiç tasarlanmadı**. | wplan 223, 225 |
| 8 | Uygulama içinde D1'de üretim emri açmanın yolu yok. E-8 sınaması emri doğrudan SQL ile açtı (fikstür; uygulamada yok). K21 D-b taklit yanıtla ölçüldü. İkisi de uçtan uca kanıt değil. | `test/temiz-kurulum/e8-birlesik.js` 128; K21 D-a / D-b |

**Kullanım etkisi.** D1'de sipariş kalemi "Üretim" ile planlanamaz (M2130). Mamul siparişi yalnız stoktan (A5 ayırma ve sevk) ya da
satın almayla karşılanabilir.

---

## 2. Korunan kararlar (değişmez)

- **A2-R / A3-R:** D1'de `uretim.rezervasyon_siparis_id` eski yoldan yazılmaz. Yeni emirde bu alan **BOŞ** kalır. Rezervasyon anlamı
  model 2'de yalnız tahsisten gelir.
- **`uretim` tablosuna sütun eklenmez** (M3 başlığı, A1 / A2 ilkesi). Yeni bilgi ayrı tabloda tutulur.
- **K-A3-1:** ayırma (AYR) yalnız açıkça seçilen depo ve miktarla yazılır; sunucu kendiliğinden ayırmaz.
- **K-A3-3:** yeni model yalnız yeni açılmış, işlem görmemiş ve bağı boş emri başlatır. Yeni akış bu koşulu sağlayan emir üretir.
- **A5 kural 7:** satış ihtiyacında karşılanan = ayrılan + sevk edilen. D1'de eski `karsilanan` sütunu güncellenmez (242).
- **6 Aralık:** gerekli sunucu paketi yoksa işlem açık nedenle durur; sessizce eski parçalı yola dönülmez.
- **B-1 deseni** (`satinalma_planla`): istemciden yalnız NİYET gelir; kalem içeriği sunucudaki satırdan okunur; kısmi bölme, bağ ve
  belge tek işlemde yazılır; `pln_istek` + istek sahibi (M2426); belirsiz sonuç 158 sahipli kalıcı kayıtta tutulur.
- **b3a:** yeni b3a istisnası açılmaz. Yeni işlev, 174 gibi çağıranın kendi `uretim` + `siparis` kaydetme yetkisiyle çalışır.
- **Offline kilit (v1.557), Jut (v1.556), S-3** gevşetilmez.

---

## 3. Önerilen akış — beş adım, yalnız ilki yeni

| Adım | Kullanıcı ne yapar | Sunucu işlemi | Durum |
|---|---|---|---|
| **P1 Planla** | Sipariş / Planlama'da kalem(ler) → "Üretim" → Onayla | **YENİ** `stk2_uretim_planla` (§4) | yazılacak |
| P2 Üretime başlat | Stok (yeni model) › Üretim: reçeteden ihtiyaç ve isteğe bağlı ayırma | `stk2_uretim_baslat` | VAR, değişmez |
| P3 İşi ver / Teslim al | Üretim ekranı; son adımda mamul girişi (MAM) | `stk2_is_ver`, `stk2_teslim_al` | VAR, değişmez |
| P4 Mamulü siparişe ayır | Sipariş detayı / sevk paneli: kalemin satış ihtiyacına AYR | `stk2_satis_ihtiyac_ac` + `stk2_tahsis_yaz` (A5) | VAR; ekranda köken önerisi eklenir (§7) |
| P5 Sevk | Sevk paneli | `stk2_sevk_yaz` (A5) | VAR |
| Geri alma | Üretim › "Planı geri al" | **YENİ** `stk2_uretim_plan_geri_al` (§4.3) | yazılacak |

Bu düzenle "aynı bilgi tahsis kaydından gelir" (223) gerçekleşir. **Rezervasyon** (malın siparişe ayrılması) P4'teki tahsistir.
P1'in yazdığı bağ rezervasyon değil, **köken** bağıdır: "bu emir şu kalemi karşılamak için açıldı". Stok, tahsis, eksik ve kural 7
hesaplarına girmez.

---

## 4. Sunucu tasarımı (yeni paket; ad seçimi: `M10-siparis-uretim.sql` + `-geri-al.sql`)

### 4.1 Köken bağı tablosu `stk2_uretim_koken` (öneri — karar K-1)

`uretim_id` (pk parçası) · `kalem_id` (pk parçası) · `siparis_id` · `miktar` (kalemden emre giden; > 0, en çok 6 ondalık) ·
`istek` · `kullanici` · `olusturma` · `iptal` / `iptal_zamani`.

- Yalnız `stk2_uretim_planla` ve `stk2_uretim_plan_geri_al` yazar. İstemciye `insert` / `update` / `delete` kapalı (42501).
- Okuma bir görünümden (`stk2_uretim_koken_v`): `uretim` görüntüleme yetkisi ister. Fiyat ya da mali alan taşımaz.
- Emir başına tek sipariş (seçim; 174'te de emir tek siparişe bağlıydı). Bir emirde birden çok kalem olabilir: aynı model ve renk,
  farklı bedenler. Bu, 174'ün beden dağılımıyla aynıdır.
- **Neden kalem bağı (`planlama.referansNo`) tek başına yetmez:** bağ numara metnidir, kimlik değildir. Emir tarafından siparişe
  dönüş yoktur. Bulgu 6'daki korumalar emri tanıyamaz.

### 4.2 `stk2_uretim_planla(p jsonb)` — niyet yükü

```
{ istek, siparisId, noTaban,
  kalemler: [{ id, miktar, once: { miktar, karsilanan, referansNo:null }, kalanKalemId?, kalanSira? }],
  emirler:  [{ yer: '«URT1»', id, kalemIdler: [...], renk, bedenMiktarlari: {...}, ambalaj?, termin?, not? }] }
```

Sunucu, B-1 / 174 sırasıyla şunları yapar:

1. **İstek ve sahiplik.** Danışma kilidi; `pln_istek` + `kullanici` alanı. Başka `auth.uid()` M2426 alır (sonuç dönmez). Aynı kullanıcı
   aynı istekle tekrar gönderirse ilk sonuç (`zatenVar`) döner. Yetki: `uretim` ve `siparis` kaydetme. Dönem kapısı: `stk2_kapi()`.
   D0'da ise ret (D0'da 174 çalışır).
2. **Kilit sırası** (223 §2.7): sipariş → kalemler (kimlik sırası) → yeni emirler.
3. **Kalem denetimi:** kalemler bu siparişte mi; önceki hâl kilit altında aynı mı (değilse KR131, bayat ekran); kalem açık mı ve
   kalanı yetiyor mu; kalemde başka planlama bağı var mı. İçerik (ürün, renk, beden, birim) **sunucudaki satırdan** okunur.
   Kalemin satış ihtiyacında A5 ayırması ya da sevki varsa, planlanabilir miktar = kalem − (ayrılan + sevk edilen). Kural 7 ile
   çift karşılama olmaz.
4. **Reçete ön denetimi** (seçim): mevcut `stk2_recete_on_denetim` / `stk2_recete_durum` kullanılır. Doğrulanmış reçete yoksa ret.
   Bu, 174'ün planlamada reçete onayı istemesiyle (KR142) aynı davranıştır; yeni kural değildir. Asıl ihtiyaç hesabı ve sabitleme
   P2'de kalır.
5. **Yazma** (tek işlem):
   - `uretim` satırı: `rezervasyon_siparis_id` **NULL**, aşama "Planlandı", ilerleme boş. Numara sunucudan gelir (174 ile aynı: en
     büyük kullanılmış + 1, çöp ve silinen arşivi dahil). Adım alanları 174 kurallarıyla denetlenir.
   - Kalemde `planlama = {tip:'Üretim', referansNo:<URT no>}`; kısmide kalan parça sunucudaki satırın kopyası (B-1 gibi).
   - `stk2_uretim_koken` satırları.
   - Eski hammadde rezervasyonu **YAZILMAZ**. Hammadde ihtiyacı ve ayırması P2'de, yeni modelde yazılır.
   - `islem_izi` (M7b4): işlem başına tek satır.
6. **Dönüş:** `{ zatenVar, numaralar, uretimIdler, kalemler:[{id, miktar}] }`. Fiyat ve tutar dönmez.

### 4.3 `stk2_uretim_plan_geri_al(p jsonb)`

Yalnız **başlatılmamış** emirde çalışır: `stk2_uretim` satırı yok, aşama Planlandı, ataması yok. Başlatılmışsa ret ve yol gösterilir:
önce `stk2_uretim_geri_al` (A3). Bu işlemde emir silinir (174 `uretim_plan_geri_al` ile aynı silme ve iz kuralı), kalem bağı temizlenir, bölünmüş kalem
birleşir ve köken satırları iptal edilir. Tek işlem, istek kimliği ve sahiplik.

### 4.4 Koruma eşdeğerleri (bulgu 6'yı kapatır)

| Koruma | Bugün (174) | D1 eşdeğeri |
|---|---|---|
| Planlı kalem silinemez (KR137) | `rezervasyon_siparis_id` ile | `pln_bag_koru` köken tablosunu da tanır: kalemin geçerli köken satırı varsa ret |
| Planlı kalemin miktarı / ürünü / rengi / bedeni değişmez (KR144) | aynı | aynı genişleme |
| Bağ yalnız planlama / iptal yolundan çözülür (KR145) | emir satırında | köken tablosu istemciye kapalı; çözme yalnız §4.3 ya da sipariş iptali |
| Siparişe bağlı emir yalnız planlama işlemiyle açılır (KR138) | bağlı INSERT'te | köken satırı yalnız `stk2_uretim_planla` içinde; bağsız `uretim` INSERT'inin D1'deki durumu **ölçülmedi** (§8) |
| Sipariş iptali (D1) | — | köken bağlı, başlatılmamış emir: iptal işlemi §4.3'ü aynı işlemde uygular; başlatılmış emir varsa iptal açık nedenle durur (seçim — iptal akışında ölçülecek) |

`pln_bag_koru` 174'ün işlevidir. Genişleme yeni pakette `create or replace` ile yapılır. Eski koşul aynen kalır (D0 ve eski
emirler); geri al paketi 174 gövdesini geri yükler. Bu, M-paketlerinin bugünkü desenidir; yeni b3a istisnası değildir.

---

## 5. Belirsiz sonuç (yeni kuyruk yok)

B-1c ile aynı mekanizma kullanılır:
- İstemci kaydı 158 `stk2SahipliAnahtar("stk2:uretim-plan-belirsiz")`'de tutulur ve `STK2_BELIRSIZ_TABANLAR`'a eklenir.
- Kayıt gönderimden önce yazılır; başarıda ya da kesin yanıtta silinir.
- Yenilemede kendiliğinden gönderilmez; "Aynı isteği gönder" düğmesi aynı kimlik ve gövdeyle gönderir.
- Başka kullanıcı yalnız kaydın sayısını görür; sunucu M2426 verir.
- Satın alma kaydıyla aynı şerit bileşeni kullanılır (iki taban, tek görünüm; seçim).

---

## 6. Karışık onay (üretim + satın alma aynı formda)

Bugün tek "Onayla" iki ayrı sunucu işlemi gönderir (önce üretim, sonra satın alma). D1'de "üretim yazıldı + satın alma reddedildi"
yalnız taklitle ölçüldü. İki yol var (karar K-4):
- **(a) İki ayrı işlem (öneri, ilk dilim).** Her biri kendi isteği ve belirsiz kaydıyla. Kısmi sonuç iletisi bugünkü gibidir; artık
  gerçek sunucuyla ölçülür.
- (b) Tek birleşik işlem: ya ikisi ya hiçbiri. Daha güçlü bir güvencedir, ama iki paketi birleştirir ve sınama yüzeyini büyütür.

---

## 7. İstemci (ayrıntısı uygulama diliminde)

- **078 `uretimPlaniKur` → D1 dalı.** Yük §4.2'deki niyet yüküdür. `rezervasyon_siparis_id` ve `rezervasyonlar` gönderilmez.
  Paket yoksa açık iletiyle durulur (6 Aralık); 174'e dönülmez.
- **Sipariş kartı / planlama:** planlanan kalem "Üretim URT-n" gösterir (bugünkü `planlama` alanı).
- **159 Üretim (yeni model):** köken bağlı emir "başlatılabilir" listesinde, sipariş numarasıyla görünür (köken görünümünden).
- **Teslim Al (P3):** son adım mamul girişinden sonra, emrin kökeni varsa "SS-x kalemine ayır" önerisi görünür. Öneri ayırmayı
  KENDİLİĞİNDEN yapmaz; kullanıcı onaylarsa A5 ayırma işlemi açılır (karar K-3).
- **Görmeyen kullanıcı:** köken bağı fiyat taşımaz; 7b-2 kuralları değişmez.

---

## 8. Kabul ölçütleri (uygulamada ölçülecek; hiçbiri şimdi iddia edilmez)

**Sunucu (temiz kurulum, oturumlu SQL):**
1. D1'de planla → emir `rezervasyon_siparis_id` NULL, kalem bağlı, köken satırı var, `stok_rezervasyonlari` değişmedi; M2130 / M2204 yok.
2. Aynı istek iki kez → tek emir (`zatenVar`). Başka kullanıcı aynı istekle → M2426, değişiklik yok.
3. Kısmi planlama → kalan parça sunucudaki satırın kopyası; fiyat ve mali alan korunur.
4. Bayat ekran (KR131), aşan miktar, başka siparişin kalemi, reçetesiz ürün, yetkisiz kullanıcı → ret, hiçbir kayıt değişmez.
5. KR137 / KR144 eşdeğeri: köken bağlı kalem REST ile silinemez, büyütülemez.
6. P2 `stk2_uretim_baslat` köken bağlı emri kabul eder (K-A3-3 sağlanır).
7. Geri alma: başlatılmamış emirde tam geri dönüş; başlatılmışta açık ret.
8. Sipariş iptali: köken bağlı başlatılmamış emirle birlikte temiz; başlatılmış emirde açık duruş.
9. Kural 7: A5 ile ayrılmış ya da sevk edilmiş kısım yeniden planlanamaz.
10. **Ölçülmemiş risk:** D1'de istemcinin bağsız bir `uretim` satırını REST / `alt_yaz` ile ekleyip ekleyemediği. Bugün `pln_emir_koru`
    bağsız INSERT'te hemen döner. Önce ölçülür; açıksa paket kapatır (köken bağı olmayan yeni emir yalnız izinli yoldan).

**Ekran — uçtan uca, gerçek sunucu, TAKLİT YOK:**
siparişten planla → yenilemeden sonra kart → Üretime başlat → İşi ver → Teslim al (MAM) → siparişe ayır → sevk.
Ayrıca istek ve yanıt kaybı, ikinci kullanıcı, paket yokken durma, karışık onayda kısmi sonuç (K-4 a).

---

## 9. Senden beklenen kararlar

| No | Soru | Öneri |
|---|---|---|
| **K-1** | Emir ↔ kalem köken bağı ayrı sunucu tablosunda (`stk2_uretim_koken`) mı tutulsun, yoksa yalnız kalemin `planlama` bağı mı yetsin? | **Ayrı tablo** — korumalar (KR137 / KR144 / KR145 eşdeğeri) ve emirden siparişe dönüş için gerekli; rezervasyon anlamı taşımaz |
| **K-2** | Köken bağı ile A3-R ifadesi: "model 2'de bağ yalnız tahsisle kurulur" — rezervasyon bağı için mi okunacak (köken bağı ayrı bilgi, stok hesabına girmez)? | **Evet, rezervasyon için** — köken bağı stok / tahsis / eksik hesabına hiç girmez; çift sayım sınaması zorunlu |
| **K-3** | Teslim Al'da mamul girişi: siparişe ayırma aynı işlemde isteğe bağlı mı olsun, ayrı adım (A5 ekranı) mı? | **Ayrı adım + öneri** — K-A3-1 ile uyumlu, `stk2_teslim_al` değişmez |
| **K-4** | Karışık onay (üretim + satın alma) iki ayrı işlem mi, tek birleşik işlem mi? | **İki ayrı işlem** (ilk dilim); birleşik işlem sonra ayrı karar |

Kendi seçimlerim (karar istemez; itiraz edilirse değişir): paket adı M10; emir başına tek sipariş; reçete ön denetimi planlamada
ret (174 KR142 davranışıyla aynı); geri almada yalnız başlatılmamış emir; aynı belirsiz şerit bileşeni; D0'da yeni işlev reddeder.

---

## 10. Uygulama dilimleri (kararlardan sonra)

1. **D-a sunucu:** M10 + geri al. `stk2_uretim_koken`, `stk2_uretim_planla`, `stk2_uretim_plan_geri_al`, `pln_bag_koru`
   genişlemesi, sipariş iptali bağı. Önce bulgu 10 ölçülür. Temiz kurulum sınaması `test/temiz-kurulum/siparis-uretim.js`
   (§8 sunucu 1-10) ve geri al / yeniden kur.
2. **D-b istemci:** 078 D1 dalı, belirsiz kaydı (§5), 159 köken gösterimi, Teslim Al önerisi. Ekran sınaması K25 uçtan uca
   (§8 ekran). K21 D-a / D-b gerçek yolla yeniden yazılır; taklit dal kaldırılır.
3. **D-c:** etkilenen K16 / K17 / K20 / K21 / K24 ve tam regresyon sona. Belgeler (DEVAM-NOTU, 241 E-4 satırı).

Kapsam dışında: canlı kurulum, main, yayın, silme ve D0 davranışı (174 aynen kalır).

---

## 11. Kararlar ve yerel uygulama (17 Aralık, 2. sürüm)

### 11.1 Kullanıcı kararları (§9'a yanıt; yeniden onaya açılmaz)

- **K-1:** ayrı köken tablosu — uygulandı (`stk2_uretim_koken`).
- **K-2 / K-4:** mevcut kurallar. Köken bağı tahsis sayılmaz; **karışık üretim + satın alma onayı ATOMİK** (§6'daki (a) önerim
  geçersiz; (b) uygulandı).
- **K-3:** Teslim Al ekranında kaynak sipariş ve kalem gösterilir. Kullanıcı "bu miktarı kaynak siparişe ayır" seçimini AÇIKÇA
  yapar; seçilirse mamul girişi ve tahsis AYNI sunucu işleminde yazılır, tahsis başarısızsa teslim de yazılmaz. Kısmi teslimde yalnız
  teslim alınan ve açık ihtiyacı aşmayan miktar ayrılır; fazla üretim serbest stokta kalır, başka kaleme aktarılmaz. Seçim yoksa
  malın serbest stoğa gireceği açıkça yazılır. Ayırma yetkisi sunucuda denetlenir; teslim yetkisi tek başına ayırma yetkisi vermez
  (§7'deki "ayrı adım + öneri" önerim geçersiz).
- KR137 / KR144 / KR145 korumaları köken bağına genişletilir; dört değişiklik/silme örneği ve teslim–tahsis geri alma zinciri
  hedefli ölçülür.

### 11.2 Sunucu — `stok-v2/model2/M10-siparis-uretim.sql` (+ `-geri-al.sql`), kur.sh adım 4b-6

| Parça | Ne yapar |
|---|---|
| `stk2_uretim_koken` | emir ↔ satış kalemi köken bağı. FK yok, RLS açık, istemciye hak yok; okuma yalnız `stk2_uretim_koken_v` (görme yetkisi süzgeciyle). Stok, tahsis, eksik hesabına GİRMEZ |
| `siparis_uretim_planla(p)` | D1 niyet yükü (§4.2; ad seçimi: 174 `uretim_planla` ile aynı aile). Emir `rezervasyon_siparis_id` BOŞ (dolu → KR132); `rezervasyonlar` anahtarı → KR132; D0'da M2600. `satinalma` alt yükü aynı işlemde M7b2b `satinalma_planla`'yı çağırır — biri reddedilirse ikisi de yazılmaz |
| `siparis_uretim_plan_geri_al(p)` | başlatılmamış emirde köken iptal + emir silinir + kalem bağı temizlenir; köken yok → M2604, başlatılmış → M2605 |
| `pln_koken_kalem_koru` | köken bağlı kalem: silme KR137, bağ değişimi KR145, miktar/ürün/renk/beden KR144 |
| `pln_koken_uretim_koru` | köken bağlı emir: silme M2607, ürün/renk/adet KR144 |
| `pln_koken_siparis_koru` | aktif kökeni olan sipariş iptal/silme → M2608 |
| `stk2_teslim_al_ayir(p)` | `{istek, teslim, ayir?}` — teslim (`istek/teslim`) + A5 ayırma (`istek/ayir`) tek işlemde. Ayırma: kalem emrin kökeni olmalı (M2611), bu teslimde seçilen depoya giren mamulü (M2612) ve açık ihtiyacı (M2613) aşamaz, `stok.ayirma` yetkisi yoksa 42501. Aynı istek farklı gövde M2013, başka kullanıcı M2426 |

**Sapmalar / seçimler (tasarıma göre):**
- Sipariş iptali aktif kökende planı kendiliğinden geri almaz, M2608 ile durur (§8.8 "temiz iptal" yerine; seçim — açık duruş, kullanıcı önce planı geri alır).
- Plan geri almada kalan parçayla birleştirme yapılmaz; kalem yalnız serbest kalır (seçim).
- Satış ihtiyacı eşlenmiş kalem bölünerek planlanamaz → M2603 (eşleme bayatlardı; seçim).
- D1 üretim planı için ayrı belirsiz kaydı (§5) YAPILMADI (seçim). Yanıt kaybında aynı seçimin yeni istekle yeniden onayı KR131
  ile reddedilir (P-13 ölçüldü), ikinci emir oluşmaz. Satın alma belirsiz kaydı (B-1c) değişmedi.
- **GÖZLEM (§8.10, G-10, ölçüldü):** D1'de bağsız `uretim` satırı REST ile eklenebiliyor (kabul). Bağsız emir sipariş talebine
  bağlanmaz, köken korumalarına girmez ve plan yolunu atlayamaz (köken yalnız sunucu işleviyle yazılır). Bu dilimde kapatılmadı;
  kapatılması ayrı karar.

### 11.3 İstemci — 1.744.952 adayı (yayınlanmadı)

- 078 `uretimPlaniSunucuyaKaydet` D1 dalı: rezervasyon yazmaz; karışık onayda satın alma alt yükünü aynı çağrıya koyar
  (`siparis_uretim_planla`). Paket yoksa açık iletiyle durur ("Aynı onaydaki satın alma da yazılmadı."), 174'e dönmez.
- 335 karışık Onayla: D1'de tek çağrı; ret → form korunur.
- 076 D1 plan geri al: `siparis_uretim_plan_geri_al`.
- 159 Teslim Al: köken (sipariş · kalem · planlanan) ve "bu bağ ayırma değildir" notu; "kaynak siparişe ayır" kutusu varsayılan
  İŞARETSİZ, yetkisizde kapalı + not; seçilmezse "N sağlam mamul SERBEST stoğa girer"; miktar sınırı min(depoya giren, açık
  ihtiyaç) ekranda, son söz sunucuda. 158 `teslim_al_ayir` işlemi (belirsiz doğrulama `istek/teslim` ile).

### 11.4 Ölçümler (yerel; taze kur.sh + şablon)

- `test/temiz-kurulum/siparis-uretim.js` **50/0**: P-1…P-13 (planlama, istek kimliği, yetki, kısmi, kural 7, atomik karışık
  onay ret/kabul/yeniden deneme, KR131), G-1…G-11 (dört örnek: 100→60, 40→41 beden, silme, 100→150 + KR145 / M2607 / KR144 /
  M2608 / köken tablosu hakları), B-0…B-14 (başlatma, teslim+ayır sınırları M2611/M2612/M2613, yetki 42501, seçimsiz serbest
  giriş, fazla üretim serbest, çift sayım yok), Z-1…Z-3 (ayırma dururken teslim geri alınamaz → önce AYR, sonra teslim),
  R-1…R-5 (plan geri al).
- `test/temiz-kurulum/su-ekran.js` **10/0** (gerçek PG köprüsü + Chromium): köken gösterimi, yetkisiz kapalı kutu + serbest
  metni, seçimsiz teslim, fazla ayırmada ekran sorunu, teslim 4 + ayır 4 tek işlem, bayat ekranda sunucu M2613 ve teslim
  yazılmadı.
- `test/inceleme/k21-satinalma-coklu-ekran.js` **40/0**: D-a/D-b taklitsiz yeniden yazıldı (paket yokken karışık onay tamamen
  reddedilir, hiçbir şey yazılmaz; paketle tek işlemde üretim + köken + alış).
- e8-birlesik 23/0, dar-yetki 18/0, k208 7/0 (taze kurulum).
- K17 84/0, K20 fiyatsız 55/0, K20 teklif-fatura 89/0, K24 46/0. Tam regresyonda 949'dan kalma test düzeneği açığı bulundu
  (`test/ortak.js` `satinalma_planla` taklidi yoktu → `toplu-planlama` FARKLI; ürün kodu değil) ve düzeltildi; sonuç DEVAM-NOTU devamı 56.
- **A3 teslim takımı (`a3-sinama`) M10'u kurmaz** (yalnız M1–M4); M10 kapsamındaki teslim etkisi siparis-uretim B/Z ve su-ekran ile
  ölçüldü — a3 takımının kendisi M10'la ölçülmedi.

**Ölçülmedi:** D1 plan geri al EKRAN yolu (yalnız sunucu R-*); K16 M10'la (tabanı M10 içermiyor); §8 ekran uçtan uca zincirin
sevk adımı bu dilimde ayrıca koşulmadı.

### 11.5 Ekran yollarının hedefli doğrulaması — istemci 1.744.953 adayı (17 Aralık, yalnız yerel)

Kullanıcı kararları (yeniden onaya açılmaz): aktif plan varken sipariş iptalinin reddi (M2608) ve geri alınan parçaların otomatik
birleşmemesi uygun; siparişe bağsız üretim emri sırf bağsız diye kapatılmaz (stok için bağımsız üretim meşru; mevcut üretim yetkileri
geçerli); yanıt kaybında çift emrin reddi tek başına sonuç doğrulama değildir → mevcut kalıcı, sahipli istek mekanizmasıyla sonuç
bulunur, yeni kuyruk kurulmaz. Tam regresyon bilerek koşulmadı (kullanıcı). Sunucu M10 değişmedi.

- **Belirsiz planlama sonucu (§5'in uygulaması):** D1 planlama isteği gönderilmeden sahipli kalıcı kayda yazılır
  (`stk2:uretim-plan-belirsiz@<firma>/<kullanıcı>`, B-1c ile aynı düzen); yanıt gelince silinir; sonuç bilinmiyorsa kalır. Sipariş
  listesi ve planlama bölümünde şerit; «Sonucu sunucudan öğren» AYNI istek kimliği + AYNI gövdeyi gönderir; M10 aynı istekte kayıtlı
  sonucu `zatenVar` ile döndürür ya da ilk istek ulaşmadıysa şimdi yazar. Yenilemede kayıt korunur, kendiliğinden gönderilmez;
  çözülmeden yeni üretim planlaması yapılmaz. **Seçim:** salt okur "sonuç sorgula" işlevi yazılmadı — mevcut idempotent yeniden
  gönderim sonucu buluyor; kritik sunucu değişikliği gerekmedi. İsteğe bağlı iyileştirme olarak kalır (göndermeden bakma).
- **Plan geri al ekranı:** D1'de siparişe bağlı emrin menüsü "Planı geri al (emri sil)", onay sorusu sonucu anlatır; ret iletileri
  M2605 (başlatılmış: önce teslim / iş / üretim geri alınır), M2604 (zaten geri alınmış: yenile), M2606 (tutarsız: yönetici), 42501
  (eksik yetki sunucu metninden).
- **Bulunan ürün hatası (952'de de vardı) ve düzeltme:** D1'de planlamadan ve elle açılan yeni emre eski adım şablonu yazılıyordu
  (`proses_ilerleme` dolu); sunucu başlatma kuralı K-A3-3 ("proses ilerlemesi boş") ve Stok (yeni model) › Üretim listesi emri
  başlatılamaz sayıyordu. İstemci (080 `uretimIlkIlerleme`) D1 + bulutta `[]` yazar — yeni modelin kendi başlangıç değeri; kural
  değişmedi; eski kip aynen. Hurda telafi (084, eski model yolu) dokunulmadı.

Ölçüm — `test/temiz-kurulum/su-uctan-uca.js` taze kur.sh **20 / 0** (`cikti/su-uctan-uca.txt`): Z-1…Z-6 (planlama → yenileme →
başlatma → İşi Ver → teslim 6 + kaynak siparişe ayır 6 tek işlem → sevk 6), G-1…G-5 (M2605, ekrandan geri alma, bayat ekran M2604,
yetkisiz 42501, sayfa hatası yok), Y-1…Y-5 (yanıt kaybı, yenileme, yeni planlama engeli, sonucu öğren: "YAZILMIŞTI"; istek kaybı:
"ulaşmamıştı; onay şimdi yazıldı"; her durumda tek emir), H-2. Hedefli koşular: yap.sh temiz; ilgili 8 birim temiz; 7 senaryo AYNI
(toplu-planlama, siparis-planlama-toplu, proses-planlama, uretim, sapma-silinen-uretim, siparis-iptal, kismi-teslim); K21 40 / 0, K24 46 / 0, su-ekran taze kur.sh 10 / 0.

Gözlem: Teslim Al'da satış ihtiyacı henüz açık değilse ayırma miktarı önerisi boş gelir ("ihtiyaç ilk ayırmada açılır" yazılı);
kullanıcı yazar. Mevcut davranış, değiştirilmedi.

**Ölçülmedi:** tam kosu.sh; K16 / K17 / K20 / e8 / dar-yetki 953 ile; elle açılan bağsız emrin D1'de ekrandan başlatılması;
hurda telafi; çok cihazda eşzamanlı belirsiz kayıt; canlı.

### 11.6 YEREL KABUL KAYDI (kullanıcı, 17 Aralık) + 954

**Kullanıcı: "Sipariş → üretim akışını 953'te sunulan ölçülmüş kapsamıyla yerelde kabul edildi olarak kaydet."** → D1 sipariş → üretim
akışı (M10 sunucu + istemci 953 / 954) **YERELDE KABUL EDİLDİ**, §11.4 + §11.5'teki ölçülmüş kapsamla: planlama (köken bağı, ayırma
sayılmaz, atomik karışık onay), yeni modelde başlatma, İşi Ver, kısmi teslim + kaynak siparişe ayırma (tek işlem), sevk, plan geri
alma (ekran + sunucu retleri), sonucu belirsiz planlama isteği (sahipli kalıcı kayıt, aynı istekle sonuç / tamamlama). Kabul canlı,
yayın, genel kullanım ya da genel stok denetimi kabulü DEĞİLDİR; M10 canlıya kurulu değildir.

**954 (istemci, yalnız metin):** şerit düğmesi "Sonucu sunucudan öğren" → **"Aynı isteği gönder (sonucu getir ya da tamamla)"**; şerit
açıklaması ve iletiler: düğme sorgu değil, AYNI isteğin yeniden gönderimidir — ilk istek yazıldıysa sonucu gelir (ikinci emir yok), hiç
ulaşmadıysa işlem şimdi tamamlanır. İdempotent mekanizma değişmedi.

**Ölçüm (954):** `su-uctan-uca.js` taze kur.sh **22 / 0** (953 kapsamı 20 + B-1 / B-2; Y-1 düğme adını ve "şimdi tamamlanır" iletisini denetler). Eklenen B grubu (953 düzeltmesinin
ikinci yolu): Üretim › Yeni Üretim Siparişi ile siparişe bağsız emir (köken yok, ilerleme boş) Stok (yeni model) › Üretim'de başlatıldı.

**§11.5 "Ölçülmedi" listesinin sınıflaması (954):**

| Madde | Güncel değişiklikten etkilenir mi | Sınıf |
|---|---|---|
| Elle açılan bağsız emrin D1'de başlatılması | EVET (080 / 300) | **ölçüldü** (B-1 / B-2) — kapandı |
| K16 (sipariş fiyatı sunucu koruması) M10'lu tabanda | M10 (952) sunucuya sipariş kalemi yazan yeni işlev ekledi; K16 son kez 951'de, M10'suz tabanda | **gerçek eksik** — son adayın kabul koşularına girer (7b-2 kapanışının koşulu) |
| K17 / K20 / K21 / K24 / su-ekran | 953-954 istemci değişikliği planlama ekranına dokundu | K21 40/0, K24 46/0, su-ekran 10/0 953'te yeniden ölçüldü; K17 / K20 952 kanıtı geçerli, son tam koşuda tekrar |
| e8-birlesik / dar-yetki | Hayır (sunucu fikstürü / sunucu yetki yolları; 953-954 yalnız istemci) | önceki kanıt geçerli |
| Hurda telafisi (084) | Dolaylı (uretimIlkIlerleme'yi KULLANMIYOR; eski adım şablonu yazar) | Düğme eski modelin atama kayıtlarındaki hurdadan çıkar; D1'de yeni modelde bu kayıtlar oluşmaz → D1'de erişilemez (**kod okuması, ölçülmedi**). Pilot engeli değil |
| Çok cihazda aynı kullanıcıyla eşzamanlı belirsiz kayıt | Hayır | Sınır: kayıt cihaza özgü; sunucu aynı kalemi ikinci kez planlamaz. Pilot engeli değil |
| a3 takımı M10'u kurmuyor | Hayır | M10'un teslim etkisi siparis-uretim B / Z + su-ekran + su-uctan-uca ile ölçülü; tam takım son koşuda |
| Tam regresyon | — | son adayda (planlı) |
| Canlı | — | kapsam dışı |
