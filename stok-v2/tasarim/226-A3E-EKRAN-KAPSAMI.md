# 226 — A3-E: ekran kapsamı ve kabul ölçütleri (üretim malzemesi zinciri; yalnız yerel)

2. sürüm, 12 Aralık (1. sürüm aynı gün; 2. sürüm: Q-E1..3 kararları, S-A3-1..5 sunucuda kapandı, A3-E4 iade düzeltmesi). **Belge; ekran kodu yazılmadı.** Canlı, deneme projesi, `main`, `surum.json` ve yayın kapsam dışı.

Dayanaklar: 220 §8 (tek ekran işlemi, arkada bağlı fişler), 225 (A3 kapsamı, K-A3-1..5), 224 (A2-E ilkeleri ve ayırma bileşeni),
`stok-v2/model2/A3-RAPOR.md` (A3 sunucu durumu, dal `claude/model2-yerel`).

Kullanıcı yönergesi (12 Aralık; bu belgenin çerçevesi):
- Ekran sırası: (1) ayırma, çözme, devir, ayrılmış transfer, yolda bağını çözme → (2) üretime başlatma → (3) İşi Ver → (4) Teslim Al →
  (5) ustadan iade, usta / iş arası aktarım, malzeme hesabını kapatma.
- Her ekranda bağlı fişler ve geri alma engelleri görülür. Üretimin tamamlanması ile malzeme hesabının kapanması ayrı gösterilir.
- Teslim Al: üretilen miktar, tüketim ve fire; **fiziksel iade ayrı ve açık işlem**.
- "Her işlem en çok bir fiş" teknik sınırı tasarımdaki bütün hareketlerin belgelenmesini engellememeli; bir işlem gerektiğinde
  birbirine bağlı birden fazla belgeyi atomik yazabilmeli.
- REZ SINIR için eksik eski istemci önce / sonra sınaması son akış kabulüne zorunlu. Kısmi teslimde ustada kalanın korunduğu ve yalnız
  gerçek iadenin depoya döndüğü ölçülür.
- Yeni kapsam açılmaz; amaç tasarlanmış malzeme zincirinin anlaşılır ve uçtan uca kullanılabilir olması.

---

## 0. Kapsamı yazarken bulunan A3 sunucu açıkları (ekran kodundan ÖNCE kapanmalı)

Bunlar yeni kapsam değil: 220 §8'de tasarlanmış, A3 sunucusunda benim teknik tercihlerimle eksik kalmış ya da kullanıcının bugünkü
yönergesiyle çelişen noktalar. Ekran bunlar kapanmadan uçtan uca çalışamaz.

| # | Açık | Kanıt | Gereken |
|---|---|---|---|
| **S-A3-1** | **Bir işlem = en çok bir fiş.** `stk2_uretim_islem.fis_id` tek sütun. 220 §8 "aynı işlem grubunda yazılanlar" çoğul, "geri al: işlem grubunun stok fişleri birlikte". | M3-uretim.sql `stk2_uretim_islem` | İşlem ↔ fiş bağı 1..n (ayrı bağ tablosu, sıra numarasıyla). Bir işlemin bütün fişleri aynı sunucu işleminde yazılır; biri yazılamazsa hiçbiri yazılmaz. Geri alma işlemin bütün fişlerini birlikte alır; tek fiş A1 / A2 geri almasıyla alınamaz (M2230 korunur). İstek kimliği işlem başına tek kalır. |
| **S-A3-2** | **Teslim Al'da üretim teslimi eksik.** 220 §8: "üretim teslimi (proses ilerlemesi, son adımda mamul girişi)". A3'te mamul girişi yok (A3-RAPOR §3 madde 6 — teknik tercihimdi, 220'ye aykırı). Üstelik A3 tetikleyicisi eski yolun sürüm 2 üretimde `asama`, `proses_ilerleme`, `stoga_eklendi_mi` değiştirmesini engelliyor (M2201). Sonuç: **sürüm 2 üretimin mamulü bugün üretim teslimiyle stoğa giremez** (yalnız üretime bağsız elle GİR fişiyle — üretimle izi kopuk). | M3-uretim.sql eski yol tetikleyicisi; A3-E9 sınaması | Son adımın Teslim Al'ı, teslim alınan adet kadar mamul girişini aynı işlemde AYRI bir fişle yazar (S-A3-1). Mamul varyantı üretimin ürün / renk / beden kimliğinden; kimlik çözülemezse kayıt durur (adla eşleme yok). Depo: mamul kartının varsayılanı öneri, kullanıcı seçer (220 §3 varsayılan depo kuralı). Mamul girişinin geri alınması Teslim Al geri alınmasıyla birlikte; mamul sonra satıldıysa / kullanıldıysa M2250 deseniyle engellenir. |
| **S-A3-3** | **Üretimin tamamlanma durumu tanımsız.** Sürüm 2'de eski alanlar (aşama, proses ilerlemesi) kilitli, A3 de yazmıyor; eski listeler sürüm 2 üretimi hep "Planlandı" gösterir. | Aynı | Karar gerekiyor → Q-E1 (§7). |
| **S-A3-4** | **Teslim Al içinde iade satırı.** Sunucu bugün Teslim Al'ın TÜK fişine "geldi" işaretli iade satırı kabul ediyor (A3-A3 sınaması bunu kullanıyor). Kullanıcı yönergesi: fiziksel iade ayrı ve açık işlem. | `stk2_teslim_al` | Benim okumam: Teslim Al iade satırı almaz; iade yalnız "İade al" işlemiyle (IAD fişi). Ekran tek başına güvence değil, sunucu da daraltılır. Okumam yanlışsa → Q-E3. **→ Okuma yanlıştı; Q-E3 kararıyla düzeltildi (aşağıdaki Durum).** |
| **S-A3-5** | **Bağlı fişler ve geri alma engelleri salt okur görünümde yok.** Engel bugün yalnız geri alma denendiğinde ret iletisinde görülüyor. | `stk2_uretim_islem_v` yalnız tek fiş + iptal | İki salt okur görünüm: (a) ihtiyaç → bağlı fişler (AYR / ÇÖZ / DEV / TRF-ayrılmış / YOL / ALG / UST / TÜK / İAD / AKT / KAP; fiş no, tür, miktar, iptal); (b) işlem → fişleri + "geri alınabilir mi" + engelleyen işlem / fiş listesi. Engel hesabı geri alma işleviyle **aynı iç işlevden** gelir (ikisi ayrışamaz; sınamada eşitlik ölçülür). Kişi adı, mali alan yok. |

S-A3-1..5 sunucu işi, ekran turundan önce ayrı turda yapılır ve A3 sınamasına eklenir. Bu belge yalnız gereği yazar.

**Durum (12 Aralık, 3. sunucu turu): S-A3-1..5 SUNUCUDA KAPANDI — yalnız yerel** (dal `claude/model2-yerel`, A3-RAPOR §8; a3-sinama
137 ✓ / 0 ✗ / 0 ⚠, regresyonlar temiz). Ekran tarafı hâlâ yapılmadı. Uygulamada tablodaki öneriden ayrılan iki nokta:
- S-A3-2 mamul varyantı: sunucu varyantı üretimin renk / beden bilgisinden kendisi çıkarmaz; kullanıcı mamul varyantını ve deposunu
  **kimlikle seçer**, sunucu varyantın bu üretimin ürününe ait olduğunu ve Σ = kabul edilen adet olduğunu doğrular (M2216). Adla eşleme yok.
- S-A3-4: aşağıdaki Q-E3 kararıyla "Teslim Al iade almaz" okuması düzeltildi — iade Teslim Al içinde de yapılır, ama yalnız açık
  "Malzeme fiziksel olarak geri geldi" seçimi + açık miktarla ve AYRI İAD fişiyle.

---

## 1. İlkeler (222 / 224 aynen; A3'e özgü)

1. Seçimler kimlikle (ürün, varyant, depo, ihtiyaç, usta = cari kimliği, proses = Tanımlar kimliği); ad yalnız gösterim. Belirsizlikte
   kayıt durur.
2. Ekran hesaplamaz: bütün sayılar sunucu görünümlerinden (ihtiyaç, ayrılan, yolda, ustada, tüketilen, fire, iade, eksik, depo serbesti).
3. Bir düğme = bir sunucu işlemi = bir istek kimliği. Belirsiz sonuçta aynı istekle yeniden gönderim; doğrulama `stk2_istek_sonuc`.
4. Ret iletisi ad + kodla aynen gösterilir; form ve girdi kaybolmaz; bayatlık reddi yeniden okumaya yönlendirir, kendiliğinden yeniden
   göndermez.
5. Personel ekranında tutar, ücret, maliyet, cari bakiye, e-posta, kişi adı yazan kullanıcı YOK (usta adı cari kartından yalnız gösterim).
6. Sunucu varsayılanı kendisi seçmez; ekran önerir, kullanıcı açıkça seçer (K-A3-1).
7. Eski üretim (sürüm 1) eski ekranlarda aynen; yeni ekranlar yalnız sürüm 2 üretimi açar. İkisi aynı ekranda karışmaz.
8. Çevrimdışı kilit ve yazma katmanı korumaları gevşetilmez.

## 2. Ortak bileşenler (her ekranda)

### 2.1 Bağlı fişler paneli
İhtiyaç satırı ya da işlem seçilince açılır: fiş no, tür (adıyla: "Ayırma", "Ayırma çözme", "Devir", "Ayrılmış transfer", "Alışa bağ",
"Mal kabul", "Ustaya teslim", "Tüketim", "İade", "Aktarım", "Kapanış", "Mamul girişi"), miktar (ana birim + girilen birim), durum
(geçerli / geri alınmış). Fiş no'dan A1-E fiş ayrıntısına geçiş. Kaynak: S-A3-5 (a).

### 2.2 Geri alma engeli
Her işlem satırında "Geri al" düğmesi yalnız yetkili kullanıcıda görünür. Geri alınamıyorsa düğme pasif ve yanında engel listesi
(engelleyen işlem türü + fiş no + "önce bunu geri alın"). Kaynak: S-A3-5 (b). Düğmeye basıldığında sunucu yine denetler (görünüm bayat
olabilir); ret iletisi görünümle aynı engeli adlandırır.

### 2.3 İki ayrı durum
Üretim başlığında yan yana, ayrı rozetlerle:
- **Üretim durumu**: adım adım teslim alınan / verilen / üretim adedi; "Tamamlandı" (tanımı Q-E1).
- **Malzeme hesabı**: üretim / adım / iş düzeyinde "Açık" / "Kapalı".
Biri ötekini kendiliğinden değiştirmez (A3-T5 sunucu ölçümü: iş teslim alındı, malzeme hesabı açık kaldı).

### 2.4 Eski / yeni üretim ayrımı
Üretim listesi, İşi Ver (080), Teslim (079), Atölye (280), Barkod atölye (285), Proses Planlama (274) sürüm 2 üretimde eski düğmeleri
göstermez; yerine "Yeni malzeme modeli — <ekran>" bağlantısı. Sürüm 1'de hiçbir şey değişmez. (Sunucu zaten M2201 ile reddeder; ekran
kullanıcıyı rete düşürmez.)

---

## 3. Ekranlar (kullanıcının sırası)

### A3-E1 — Ayırma, çözme, devir, ayrılmış transfer, yolda bağını çözme (önce bu)
224 §A2-E5'teki genel ihtiyaç bileşeni; sahip türüne bakmaz, ihtiyaç kimliğiyle açılır.

| İşlem | Ekran | Sunucu | Yetki |
|---|---|---|---|
| Ayır (AYR) | İhtiyaç satırında depo depo tablo: depoda / ayrılmış / serbest, varsayılan depo işaretli. Miktar her depo için ayrı girilir; varsayılan dışındaki depoya kendiliğinden miktar yazılmaz. | `stk2_tahsis_yaz` tür AYR | `stok.ayirma` |
| Çöz (ÇÖZ) | Depo başına ayrılmış miktar; çözülecek miktar girilir. | `stk2_tahsis_yaz` tür COZ | `stok.ayirma` |
| Devir (DEV) | Kaynak ihtiyaç → hedef ihtiyaç (kimlikle seçilir), depo, miktar, neden (tanım listesinden). Başka işin ayrılmış malı yalnız buradan. | `stk2_tahsis_yaz` tür DEV | `stok.devir` |
| Ayrılmış malı taşı | Ayrı düğme, ayrı başlık ("Ayrılmış mal — depo değiştirir, ayırma korunur"). Normal TRF ekranı ayrılmış malı taşımaz. | `stk2_tahsis_transfer` | `stok.ayirma` |
| Yolda bağını çöz (**ZORUNLU, K-A3-5**) | İhtiyacın yolda bağları: alış siparişi no, kalem, bağlı miktar, sıra. Çözülecek miktar. M2113 ("önce bağları çözün") ve M2243 (kapanışta yolda bağı) iletilerinde doğrudan bu ekrana bağlantı; çözümden sonra kullanıcı kaldığı işe (eşleme düzeltme / kapanış) döner. | `stk2_yolda_yaz` yön `coz` | `stok.mal_kabul` |
| Alışa bağla | Aynı tabloda; alış kalemi kimlikle seçilir. | `stk2_yolda_yaz` yön `bagla` | `stok.mal_kabul` |

Gösterilen: ihtiyaç / ayrılan / yolda / ustada / tüketilen / fire / eksik (görünümden). Bağlı fişler paneli + geri alma engeli.

### A3-E2 — Üretime başlat
- Yalnız başlatılabilir üretimde düğme var (sürüm 1 ya da koşul dışı üretimde düğme yok; neden yazılır: aşama, eski atama, rezervasyon,
  dönem). Koşul sunucuda (M2204); ekran yalnız ön bilgi verir.
- Adımlar: **bütün prosesler** sırayla (Tanımlar kimliği). Her adımın ihtiyaçları: malzeme (varyant), ihtiyaç miktarı.
- Her ihtiyaç satırında: depo depo serbest + varsayılan işaret, kullanıcının girdiği ayrılacak miktar (depo başına), ayrıca **yolda**
  (mevcut bağlar) ve **eksik** (ihtiyaç − ayrılacak − yolda). Eksik kırmızı ama başlatmayı engellemez (ayırma zorunlu değil).
- Onay özeti: "N adım, M ihtiyaç, K ayırma satırı (depo depo), eksik toplam". Ayırma satırı yoksa fiş yazılmayacağı açıkça yazılır.
- Sonuç: işlem no + AYR fiş no; bağlı fişler paneli.

### A3-E3 — İşi Ver
- Adım ve usta (cari kimliği, yalnız aktif personel) seçilir, iş adedi girilir.
- İhtiyaç başına tablo, **ayrı sütunlar**: reçete ihtiyacı · bu işe ayrılmış (seçilen depoda) · verilecek · **ayrılmıştan verilen** ·
  **serbestten fazla verilen** · deponun serbesti · **ustada kalan (işlemden sonra)**.
- Fazla > 0 ise gerekçe alanı zorunlu ve görünür; fazla 0 iken gerekçe alanı yok (sunucu M2012). Fazla yalnız seçilen deponun serbestinden;
  serbest yetmezse ileti DEV'e yönlendirir (A3-E1 devir ekranı bağlantısı).
- Depo: varsayılan önerilir; başka depo açık seçimle.
- Sonuç: işlem no + UST fiş no; ustada kalan tablo.

### A3-E4 — Teslim Al
- İş seçilir; gösterilen: iş adedi, önceki teslimler, kalan adet; ihtiyaç başına **ustada** miktar.
- Girilen: **üretilen (teslim alınan) adet**, ihtiyaç başına **tüketim** ve **fire**. Tüketim + fire ≤ ustada (sunucu M2220).
- **İade (Q-E3 kararı, 2. sürüm düzeltmesi):** ayrı bir **"Malzeme fiziksel olarak geri geldi"** seçimi; **varsayılan boş**. Seçilmezse
  iade alanı yoktur, malzeme ustada kalır ve Teslim Al sonrası ustada kalan açıkça listelenir ("ustada kalıyor — iade edilmedi").
  Seçilirse ihtiyaç başına **açık miktar** ve depo / hedef (serbest ya da aynı ihtiyaca yeniden ayrılır) girilir; aynı işlemde **ayrı İAD
  fişi** yazılır. Otomatik doldurma yok (artan yalnız öneri metni). Bağımsız "İade al" (A3-E5) de durur. Sunucu: `iade_geldi` +
  `iade_satirlar`; seçimsiz iade satırı M2212, seçili ama satırsız M2015.
- Son adımda: teslim alınan (kabul edilen) adet kadar **mamul girişi** aynı işlemde ayrı MAM fişiyle (S-A3-2); mamul varyantı ve deposu
  kimlikle seçilir (varsayılan depo öneri); birden çok varyant / depoya bölünebilir, toplam = kabul adedi (M2216).
- Kalan adet gösterimi: iş adedi − teslim − iptal; kısmi teslim kalanı başka işe verilebilir yapmaz (Q-E2).
- Sonuç: işlem no + bağlı fişler (TÜK, varsa İAD, son adımda MAM — `fisler` listesi); üretim durumu ve malzeme hesabı ayrı rozetlerle.

### A3-E5 — Ustadan iade, aktarım, malzeme hesabını kapat
- **İade al**: iş, ihtiyaç, miktar (≤ ustada), hedef: "aynı ihtiyaca (ayrılmış olarak)" ya da "serbest", hedef depo (aktif depolar;
  varsayılan öneri), **"Malzeme fiziksel olarak geldi" onay kutusu** — işaretlenmeden düğme pasif (sunucu M2212).
- **Aktar**: kaynak iş → hedef iş (farklı, kimlikle), ihtiyaç ve miktar; fiziksel toplamın değişmediği yazılır.
- **Malzeme hesabını kapat**: düzey (iş / adım / üretim). Kapanmadan önce kalanlar listesi: ustada kalan (iş başına), ayrılmış (depo
  başına), yolda bağı. Ustada kalan için kullanıcı satır satır **fire** ya da **iade (geldi + depo + hedef)** seçer; ayrılmış için
  "ayırmayı çöz" (stok.ayirma); yolda bağı varsa kapanış durur ve A3-E1 bağ çözme ekranına bağlantı. Aktarım kapanış içinde yapılmaz
  (ayrı "Aktar").
- Kapanış üretimin tamamlanmasını değiştirmez; rozetler ayrı (§2.3).

---

## 4. Yetki özeti (sunucudaki çağrılardan okundu)

| Ekran işlemi | Gereken |
|---|---|
| Üretime başlat | `uretim.uretim_baslat` (+ ayırma satırı varsa `stok.ayirma`) |
| İşi Ver / Teslim Al / İade al / Aktar / Kapat | `uretim.malzeme_ver` (+ kapanışta ÇÖZ varsa `stok.ayirma`) |
| AYR / ÇÖZ / ayrılmış transfer | `stok.ayirma` |
| DEV | `stok.devir` |
| Alışa bağla / yolda bağını çöz | `stok.mal_kabul` |
| Geri al | `stok.silme` + işlemin kendi yetkisi (+ ayırma etkisi varsa `stok.ayirma`) |

Yetkisi olmayan kullanıcıda düğme gizli; sunucu yine 42501 verir. Yetki düzenleyicisinde iki yeni üretim anahtarı verilebilir olmalı.

## 5. Kabul ölçütleri (A3-E)

**Son kabul (K-A3-4): bütün akış birlikte çalışınca.** Aşağıdakilerin hepsi gerçek PostgreSQL + Chromium ile, A1 + A2 + A3 kurulu kopyada.

1. **Sıra:** A3-E1 (ayırma altyapısı + yolda bağ çözme) tamamlanmadan A3-E2..E5 kabul edilmez.
2. **Uçtan uca akış:** başlat (iki proses, iki depodan açık ayırma, yolda + eksik görünür) → İşi Ver (ayrılmıştan + gerekçeli fazla) →
   kısmi Teslim Al ×2 → İade al (geldi) → Aktar → son adım Teslim Al (mamul girişi) → kapanış (fire + iade + ÇÖZ). Her adımdan sonra
   denetim (kural 3, 4, 7, 8) temiz; ekrandaki sayılar görünümle birebir.
3. **Kısmi teslim:** her kısmi teslimden sonra ustada kalan = verilen + aktarım girişi − tüketim − fire − iade − aktarım çıkışı; depo
   bakiyesi ve depo hareket sayısı teslimle değişmez; depo yalnız "geldi" işaretli iadeyle ve tam iade miktarı kadar artar; fire depoya
   dönmez. (Sunucu düzeyi ölçüldü: a3-sinama A3-T1..T6; ekran düzeyinde aynı ölçüm zorunlu.)
4. **Fiziksel iade açık ve ayrı (Q-E3):** Teslim Al'da "Malzeme fiziksel olarak geri geldi" seçimi varsayılan boş; seçilmeden iade
   alanı gönderilmez (istek gövdesi sınamada okunur) ve malzeme ustada kalır; seçilince açık miktarla ayrı İAD fişi. Sunucu seçimsiz iadeyi
   reddeder (M2212; sunucu düzeyi ölçüldü: a3-sinama A3-U6..U8).
5. **Çok fişli işlem (S-A3-1):** Teslim Al tek işlemde TÜK + varsa İAD + son adımda MAM fişlerini yazar; biri reddedilince hiçbiri
   yazılmaz; geri alma hepsini birlikte alır; aynı istekle tekrarda ikinci fiş yok. (Sunucu düzeyi: A3-U9, U10, U17.)
5b. **İş adedi ve tamir (Q-E2):** İşi Ver'de adımın verilebilir kalanı görünür; aşınca M2217 iletisi kalanı ve "iş verme iptali" /
   "tamir" yolunu gösterir; tamir ayrı iş olarak kaynak iş seçilerek verilir, normal sayıya girmez; açık tamir varken adım tamamlanmaz.
5c. **Üretim durumu (Q-E1):** eski listeler sürüm 2 üretimde aşama / ilerlemeyi sunucunun yazdığı hâliyle gösterir; yeni ekranla aynı
   (iki ayrı hesap yok); geri almada ikisi birlikte döner.
6. **Bağlı fişler ve engeller:** her ekranda bağlı fişler paneli doğru (fiş türü + no + miktar); geri alınamayan işlemde engel listesi
   görünür ve sunucunun ret iletisindeki engelle aynı.
7. **İki ayrı durum:** iş teslim alındığında malzeme hesabı açık kalır; kapanış üretim durumunu değiştirmez; ikisi ayrı rozet.
8. **K-A3-1:** başlatma ve ayırmada sunucuya yalnız kullanıcının girdiği (depo, miktar) satırları gider; varsayılan dışı depoya
   kendiliğinden miktar yazılmaz (istek gövdesi sınamada okunur).
9. **K-A3-2:** reçete / ayrılan / fazla ayrı sütun; fazla için gerekçe zorunlu; başka işin ayrılmışı yalnız DEV ekranından.
10. **K-A3-5:** M2113 ve M2243 iletisinden bağ çözme ekranına geçiş; çözümden sonra eşleme düzeltme / kapanış ekrandan tamamlanır.
11. **K-A3-3 / eski-yeni ayrımı:** sürüm 1 üretimde eski ekranlar aynen; sürüm 2 üretimde eski düğmeler görünmez; eski üretim satırları
    akış boyunca md5 ile aynı.
12. **REZ SINIR — eski istemci önce / sonra (ZORUNLU):** rezervasyon bağlı sürüm 1 üretimde eski istemci yolları (İşi Ver, Teslim Al,
    üretim iptali, üretim silme) model KURULU DEĞİLKEN ve A1 + A2 + A3 KURULUYKEN aynı veriyle koşulur; `uretim.rezervasyon_siparis_id`,
    rezervasyon tüketimi ve stok sonuçları iki koşuda birebir aynı. Bu ölçülmeden A1 / A2'deki REZ SINIR ⚠ kapanmaz ve A3 son kabulü
    verilmez.
13. **Belirsiz sonuç:** her A3 düğmesinde yanıt kaybı → aynı istekle doğrulama → çift fiş / çift iş yok.
14. **İki cihaz:** aynı ihtiyaç / iş üzerinde iki cihazdan eşzamanlı işlem → biri kabul, öteki adlı ret; bayat ekran yeniden okur.
15. **Yetki:** Yönetici olmayan, yalnız gereken anahtarları taşıyan kullanıcılarla her ekran; yetkisizde düğme yok, sunucu 42501.
16. **Mali alan / kişi adı yok:** A3 ekranlarının DOM'unda tutar, ücret, maliyet, cari bakiye, e-posta, işlemi yapan kişi adı yok.
17. **Regresyon:** A1 / A2 / A3 sunucu sınamaları, A1-E / A2-E ekran sınamaları ve `test/kosu.sh` eski senaryoları temiz.

## 6. Sınama planı (özet)
- Sunucu turu (S-A3-1..5) — **yapıldı** (A3-RAPOR §8; U grubu + K12–K14): a3-sinama'ya çok fişli işlem, mamul girişi + geri alması, Teslim Al iade reddi, görünüm–geri alma engel eşitliği,
  yeni yarış çiftleri (son adım Teslim Al ↔ mamul çıkışı / satış; Teslim Al ↔ geri al).
- Ekran turu: `test/model2/a3e-ekran.js` (yeni; a2e-ekran deseni): §5'in 2–16. maddeleri.
- REZ SINIR: mevcut eski istemci senaryolarından rezervasyonlu üretim yolları seçilir, model kurulu / kurulu değil iki koşu, çıktı farkı 0.

## 7. Karar gereken sorular (yalnız işi değiştirenler)

**Kararlar (12 Aralık, kullanıcı) — üçü de sunucuda uygulandı (A3-RAPOR §8):**
- **Q-E1 → (a):** asıl durum yeni modelde; sunucu eski aşama / ilerleme alanlarını aynı işlemde uyumlu günceller, iki ayrı hesap yok,
  geri almada durum da geri döner.
- **Q-E2 → sınır var:** aynı adımda iptal edilmemiş normal işlerin toplamı üretim adedini aşmaz; kısmi teslim kalanı yeniden
  dağıtılabilir yapmaz; yalnız iş verme iptali kalanı serbest bırakır; tamir / yeniden işleme normal miktara gizlice eklenmez, ayrı ve
  bağlı işlem.
- **Q-E3 → Teslim Al içinde de olur, açık doğrulamayla:** ayrı "Malzeme fiziksel olarak geri geldi" seçimi + açık miktar, varsayılan boş;
  seçilirse ayrı İAD fişi, seçilmezse malzeme ustada kalır; bağımsız "İade al" korunur. Kullanıcının düzeltmesi: esas olan ayrı ekran
  zorunluluğu değil, fiziksel dönüşün açıkça doğrulanması ve ayrı fişle izlenmesi. (1. sürümdeki "Teslim Al iade almaz" okumam yanlıştı.)

Soruların ilk hâli (kayıt için):

- **Q-E1 — Üretimin tamamlanması (S-A3-3).** Sürüm 2 üretimde "Tamamlandı" nereden okunur?
  (a) Son adımın Teslim Al'ı tamamlanınca sunucu eski `uretim.asama` / ilerleme alanlarını da yazar (eski listeler ve raporlar doğru görür);
  (b) yalnız yeni görünümde türetilir, eski alanlar dokunulmaz kalır (eski listelerde sürüm 2 üretim "Planlandı" görünür).
  Önerim (a): 220 §8 "proses ilerlemesi" Teslim Al'ın parçası ve eski ekranlarda yanlış durum kullanıcıyı yanıltır.
- **Q-E2 — Adım başına iş adedi sınırı.** Bir adımda ustalara verilen iş adedi toplamı üretim adedini aşabilir mi? A3 sunucusu bugün
  sınırlamıyor. Eski yoldaki kuralı kodlamadan önce okuyup bu soruyu ona göre netleştireceğim; kural yoksa karar sizin.
- **Q-E3 — Teslim Al içindeki iade (S-A3-4).** "Fiziksel iade ayrı ve açık işlem" ifadesini "Teslim Al iade almaz, iade yalnız İade al
  işlemiyle" diye okudum (220 §8'deki Teslim Al satırından sapma). Kastınız "Teslim Al içinde ama ayrı, açıkça işaretli bir İAD fişi"
  ise S-A3-4 sunucu daraltması yerine çok fişli Teslim Al (S-A3-1) ile yapılır.

## 8. Sıra dışı bırakılanlar (225'te duruyor; bu ekran sırasında değil)
Kullanıcının beş adımlık sırasında yer almadıkları için bu A3-E kabulüne girmez; 225'ten silinmedi, ayrı onayla sonra:
- Planlama ekranı üç görünüm (225 §2.1).
- Eşlemeler listesi ve fazla için siparişsiz kabul bağlantısı (225 §2.3; ikisinin güvenli elle yolu var).
- Kabulde yolda dağılım önizlemesi (225 §2.3) — bağ çözme kısmı A3-E1'de ZORUNLU, önizleme kısmı sıra dışı.

## 9. Kapsam dışı
A4 (ücret, hakediş bekliyor satırı, maliyet, mali fiş), A5 (satış), A6 (fason belgeleri), SAY / açılış, geçiş, eski üretimlerin kapanışı;
canlı SQL, deneme projesi, `main`, `surum.json`, yayın.
