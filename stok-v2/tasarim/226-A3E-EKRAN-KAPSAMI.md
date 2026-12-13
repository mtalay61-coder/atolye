# 226 — A3-E: ekran kapsamı ve kabul ölçütleri (üretim malzemesi zinciri; yalnız yerel)

7. sürüm, 12 Aralık (1. sürüm aynı gün; 2. sürüm: Q-E1..3 kararları, S-A3-1..5 sunucuda kapandı, A3-E4 iade düzeltmesi; 3. sürüm: A3-E'den
önce netleştirilen dört nokta S-A3-6..9 — yetki ayrımı, tamir ↔ stoktaki mamul, sağlam / eksik ayrımı, kaynak bağı — sunucuda; 4. sürüm:
**Q-E4 / Q-E5 kararları** — hurda kaydı ve eksikle kapatma sunucuda uygulandı (§10.1–10.2, 5. sunucu turu); stoktaki mamulün tamir yolu
hâlâ ÖNERİ (§10.3, M2221 reddi sürüyor); **A3-E'ye geçiş için kalan ölçütler tek listede §11**; 5. sürüm: **§10.4 kullanıcının
netleştirdiği hurda / kapanış kuralları** — ikisi yeni sunucu işi ister (hurda telafi işlemi, Tanımlar'dan akıbet durumu + konum / hareket);
usta görünürlüğü ifadesi düzeltildi, §1.5 / §5.16; 6. sürüm: REZ SINIR koşuldu (§11 madde 9), **yalnız A3-E1 ekranları** yerelde yazılıp sınandı — §12; 7. sürüm: §12 madde 4'teki bayat kalem çıkmazı ayrı sunucu işlemiyle (YCZ) kapandı ve **yalnız A3-E2 "Üretime
başlat"** yerelde yazılıp sınandı — §13). **A3-E3..E5 ekran kodu yazılmadı. A3 TAMAMLANMADI.** Canlı, deneme projesi, `main`, `surum.json` ve yayın kapsam dışı.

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
  gerçek iadenin depoya döndüğü ölçülür. (Durum: kısmi teslim **sunucu düzeyinde ölçüldü** — a3-sinama A3-T1..T6; açık kalan yalnız
  **ekran ve uçtan uca** ölçümü, §5 madde 2–3. REZ SINIR eski istemci önce / sonra sınaması hiç koşulmadı; son kabulde ZORUNLU, §5 madde 12.)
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
| **S-A3-5** | **Bağlı fişler ve geri alma engelleri salt okur görünümde yok.** Engel bugün yalnız geri alma denendiğinde ret iletisinde görülüyor. | `stk2_uretim_islem_v` yalnız tek fiş + iptal | İki salt okur görünüm: (a) ihtiyaç → bağlı fişler (AYR / ÇÖZ / DEV / TRF-ayrılmış / YOL / ALG / UST / TÜK / İAD / AKT / KAP; fiş no, tür, miktar, iptal); (b) işlem → fişleri + "geri alınabilir mi" + engelleyen işlem / fiş listesi. Engel hesabı geri alma işleviyle **aynı iç işlevden** gelir (ikisi ayrışamaz; sınamada eşitlik ölçülür). Mali alan ve işlemi yapanın oturum e-postası yok. |

S-A3-1..5 sunucu işi, ekran turundan önce ayrı turda yapılır ve A3 sınamasına eklenir. Bu belge yalnız gereği yazar.

**Durum (12 Aralık, 3. sunucu turu): S-A3-1..5 SUNUCUDA KAPANDI — yalnız yerel** (dal `claude/model2-yerel`, A3-RAPOR §8; a3-sinama
137 ✓ / 0 ✗ / 0 ⚠, regresyonlar temiz). Ekran tarafı hâlâ yapılmadı. Uygulamada tablodaki öneriden ayrılan iki nokta:
- S-A3-2 mamul varyantı: sunucu varyantı üretimin renk / beden bilgisinden kendisi çıkarmaz; kullanıcı mamul varyantını ve deposunu
  **kimlikle seçer**, sunucu varyantın bu üretimin ürününe ait olduğunu ve Σ = kabul edilen adet olduğunu doğrular (M2216). Adla eşleme yok.
- S-A3-4: aşağıdaki Q-E3 kararıyla "Teslim Al iade almaz" okuması düzeltildi — iade Teslim Al içinde de yapılır, ama yalnız açık
  "Malzeme fiziksel olarak geri geldi" seçimi + açık miktarla ve AYRI İAD fişiyle.

### 0.1 A3-E'den önce netleştirilen dört nokta (12 Aralık, kullanıcı yönergesi; 4. sunucu turu — yalnız yerel)

Yönerge: yeni ekranlara başlamadan önce yetki yolu ve tamirin ikinci mamul girişi yaratmaması güvenceye alınsın; tamir ve hurda açıkları
varken A3 tamamlandı sayılmaz. Sonuçlar (A3-RAPOR §9; a3-sinama **159 ✓ / 0 ✗ / 0 ⚠**, regresyonlar temiz):

| # | Nokta | Sunucuda yapılan | Kanıt |
|---|---|---|---|
| **S-A3-6** | **Yetki:** "Ustaya malzeme ver" ile "Üretim teslim al" ayrı; teslim yetkisi durumu aynı sunucu işleminde yazabilsin, genel düzenleme yetkisi vermesin; korumalar topluca gevşetilmesin. | Yeni anahtar `uretim.teslim_al`: Teslim Al ve geri alınması bunu ister, `malzeme_ver` yetmez (ve tersi). Eski alanların (aşama / ilerleme / stoğa eklendi) yazımı **dar izinle**: canlı `b3a_yazma_koru`'ya TEK istisna — yalnız `uretim` + UPDATE + bu işlemin izin satırı (yalnız durum yazıcısı, tek deyim süresince açar; uygulama rolleri izin tablosunu okuyamaz / yazamaz). İzin varken satır koruması daha dar: yalnız izindeki üretimin üç durum alanı. Öteki 14 tablo, INSERT / DELETE ve izin dışı her UPDATE eskisi gibi; sürüm kapısı (AT001) değişmedi. Önceki turun M2260 ön reddi kaldırıldı. Özgün b3a gövdesi yedeklenir; geri al aynen geri yazar (parmak izi `e415abc3…`, önkoşul olarak da ölçülür). | U22 (yalnız `teslim_al` olan hesap teslim alır, durum yazılır; yalnız `malzeme_ver` 42501; başlıksız AT001), U22b (aynı hesap üretimi doğrudan değiştiremez — aşama / not, başka üretim, aynı işlemde teslimden sonra da 42501; İşi Ver 42501; izin tablosu kapalı), U22c (izinle başka alan / üretim / silme M2201 ya da 42501), U22d, Ş2a (geri alma sonrası şema dökümü birebir) |
| **S-A3-7** | **Tamir:** stoktan çıkan mamul tamire veriliyorsa bağlı çıkış / aktarım belgesi; dönüş ikinci üretim girişi sayılmasın; o yol tamamlanana kadar stoktaki mamulü tamire verme açıkça reddedilsin. | Bağlı çıkış / dönüş belgesi **yok** (öneri §10.3). Bu yüzden tamir yalnız STOĞA GİRMEMİŞ adetle: kaynak iş son adımdaysa (teslimi MAM ile stokta) tamir **M2221**; ara adım k'da açık tamir ≤ T(k) − T(son). Kural her yönden korunur: yeni tamir (İşi Ver), son adım teslimi (tamirdeki adet stoğa giremez, M2221), geri alma (tamiri yeniden açan ya da T(k)'yı düşüren geri alma **M2257**, engel görünümünde aynı). Tamir dönüşü MAM yazmaz (M2216), normal teslim sayısına girmez: Σ MAM ≤ üretim adedi. | R1–R9 (son adım tamiri ret; stokta olan adet tamire verilemez; sınırda kabul; dönüş MAM / Σ MAM değiştirmez; M2257 + belge; Σ MAM = 20 tavan; engel = sonuç), U15b, K15 (tamir ↔ son adım teslimi yarışı, iki sırada) |
| **S-A3-8** | **Hurda / eksik:** sağlam, hurda ve açık kalan ayrı; eksik sessizce tamamlanmış sayılmasın; kapatma kuralından önce öneri. | Görünümlerde ayrı sayılar: adım — `teslim_alinan` (sağlam), `iptal_edilen`, `acik_kalan`, `eksik`; üretim — `saglam` (= MAM), `son_adim_acik`, `eksik`. İş verme iptali eksiği kapatmaz; tamamlanma yalnız sağlam ≥ üretim adedi. **Hurda kaydı yok** (bugün hurda ancak iptal + fire olarak görünür — ayrı sayı değil): kayıt ve kapatma kuralı **öneri** §10.1–10.2, uygulanmadı. | H1–H5 (iptal sonrası eksik 8 kalır, adım / üretim tamamlanmaz, eski aşama "Tamamlandı" değil; eksik yeni işle üretilince tamamlanır, iptal ayrı sayı kalır) |
| **S-A3-9** | **Kaynak bağı:** mamul girişini kullanan sonraki fiş, depoya sonradan yeni mal gelse de girişin geri alınmasını engellesin; yalnız toplam bakiyeyle karar verilmediği gösterilsin. | Kod değişikliği gerekmedi: A1 kaynak bağı (en eski açık giriş önce) ÇIK'ı MAM girişine bağlar; geri alma engeli (M2250) bağdan okunur. Toplam bakiye yeterliliği ayrı, ikinci bir denetimdir. | Z1 (MAM 5 → ÇIK 5 → GİR 5: depoda 5 / serbest 5 yeterli, yine M2250, belge ÇIK fişi, GİR engel değil), Z2 (kısmi: eski 3 + MAM 5, ÇIK 5 MAM'dan 2 bağlar, GİR 10 sonrası yine M2250), Z3 (ÇIK geri alınınca bağ çözülür, geri alma kabul) |

A3-E yazmaları (S-A3-6 kararının ekran tarafı): her A3-E düğmesi uygulamanın **mevcut sürüm başlığını** (`x-atolye-surum`) gönderen ve
**güvenli yazma katmanını** (çevrimdışı kilit, düşen yazmada geri alma + bekleyen kayıt defteri, belirsiz sonuçta aynı istekle doğrulama)
kullanan yoldan çağrılır; ayrı / doğrudan istemci yazıcısı yazılmaz. Başlıksız çağrı sunucuda AT001 (U22).

---

## 1. İlkeler (222 / 224 aynen; A3'e özgü)

1. Seçimler kimlikle (ürün, varyant, depo, ihtiyaç, usta = cari kimliği, proses = Tanımlar kimliği); ad yalnız gösterim. Belirsizlikte
   kayıt durur.
2. Ekran hesaplamaz: bütün sayılar sunucu görünümlerinden (ihtiyaç, ayrılan, yolda, ustada, tüketilen, fire, iade, eksik, depo serbesti).
3. Bir düğme = bir sunucu işlemi = bir istek kimliği. Belirsiz sonuçta aynı istekle yeniden gönderim; doğrulama `stk2_istek_sonuc`.
4. Ret iletisi ad + kodla aynen gösterilir; form ve girdi kaybolmaz; bayatlık reddi yeniden okumaya yönlendirir, kendiliğinden yeniden
   göndermez.
5. **Usta görünür** (12 Aralık düzeltmesi): iş verilen ve teslim alınan usta operasyon için adıyla gösterilir (seçim cari kimliğiyle, ad cari
   kartından gösterim). Gizli olan: ücret, tutar, maliyet, cari bakiye ve diğer mali bilgi; işlemi yapan kullanıcının oturum e-postası
   (gereksiz). Ustanın adı gizlenmez — "ekranda kişi adı yok" ifadesi yanlıştı.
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
- **Üretim durumu**: adım adım teslim alınan / verilen / üretim adedi; "Tamamlandı" (tanımı Q-E1) ya da **"Eksikle kapandı"** (Q-E4;
  "Tamamlandı" DEĞİL). Planlanan · sağlam teslim · hurda · üretilmeyen eksik dört ayrı sayı (`stk2_uretim_v`).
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
- Adım ve usta (cari kimliği; **etkin Personel ya da Fason** — A3 11. tur kullanıcı kuralı, müşteri / tedarikçi / Her İkisi tek başına
  yetmez; liste `stk2_usta_aday_v`, fason etiketli) seçilir, iş adedi girilir.
- İhtiyaç başına tablo, **ayrı sütunlar**: reçete ihtiyacı · bu işe ayrılmış (seçilen depoda) · verilecek · **ayrılmıştan verilen** ·
  **serbestten fazla verilen** · deponun serbesti · **ustada kalan (işlemden sonra)**.
- Fazla > 0 ise gerekçe alanı zorunlu ve görünür; fazla 0 iken gerekçe alanı yok (sunucu M2012). Fazla yalnız seçilen deponun serbestinden;
  serbest yetmezse ileti DEV'e yönlendirir (A3-E1 devir ekranı bağlantısı).
- Depo: varsayılan önerilir; başka depo açık seçimle.
- **Tamir (S-A3-7):** kaynak iş seçimi yalnız ara adımların işleri; son adımın işi (teslimi stokta) seçilemez ve sunucu M2221 verir.
  Adım başına "tamire verilebilir = stoğa girmemiş − açık tamir" görünümden gösterilir; aşan adet M2221 iletisiyle reddedilir.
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
- **Ayrı sayılar (S-A3-8):** adımda sağlam (teslim alınan) · iptal edilen · ustada açık · eksik; üretimde sağlam (stokta) · eksik.
  Eksik > 0 iken "Tamamlandı" gösterilmez; iptal eksiği kapatmaz.
- **Son adım + açık tamir (S-A3-7):** tamirdeki adet stoğa giremez — sunucu M2221 iletisi (stoğa girmemiş / açık tamir sayılarıyla) aynen
  gösterilir.
- Yetki `uretim.teslim_al` (S-A3-6); yalnız `malzeme_ver` taşıyan kullanıcıda Teslim Al düğmesi yok.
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
| İşi Ver / İade al / Aktar / Kapat / iş verme iptali | `uretim.malzeme_ver` (+ kapanışta ÇÖZ varsa `stok.ayirma`) |
| Teslim Al (TÜK + İAD + MAM ve durum yazımı; hurda dahil) | `uretim.teslim_al` (S-A3-6; `malzeme_ver` yetmez; genel düzenleme yetkisi gerekmez ve vermez) |
| Üretimi eksikle kapat | `uretim.eksikle_kapat` (Q-E5; ayrı anahtar — `teslim_al`, `malzeme_ver`, `uretim_baslat` bunu SAĞLAMAZ) |
| AYR / ÇÖZ / ayrılmış transfer | `stok.ayirma` |
| DEV | `stok.devir` |
| Alışa bağla / yolda bağını çöz | `stok.mal_kabul` |
| Geri al | `stok.silme` + işlemin kendi yetkisi (Teslim Al için `uretim.teslim_al`; eksikle kapanış için `uretim.eksikle_kapat`; + ayırma etkisi varsa `stok.ayirma`) |

Yetkisi olmayan kullanıcıda düğme gizli; sunucu yine 42501 verir. Yetki düzenleyicisinde dört yeni üretim anahtarı (`uretim_baslat`,
`malzeme_ver`, `teslim_al`, `eksikle_kapat` — "Üretimi eksikle kapat") verilebilir olmalı.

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
15b. **Yetki ayrımı (S-A3-6):** yalnız `uretim.teslim_al` taşıyan (başka hiçbir modülde kaydetme / düzenleme / silme yok) kullanıcı
   ekrandan teslim alır ve eski listelerde aşama değişir; aynı kullanıcı eski üretim ekranında üretimi düzenleyemez; yalnız `malzeme_ver`
   taşıyan kullanıcı teslim alamaz. Bütün A3-E yazmaları sürüm başlığıyla ve güvenli yazma katmanından (başlıksız istek sınamada AT001).
15c. **Tamir ↔ stok (S-A3-7):** son adım işi tamir kaynağı olarak seçilemez; stoğa girmemiş adedi aşan tamir ve tamirdeki adedi stoğa
   sokacak son adım teslimi ekranda M2221 iletisiyle reddedilir; M2257 engeli geri alma panelinde görünür.
15d. **Sağlam / eksik (S-A3-8):** iş verme iptalinden sonra ekran eksik adedi gösterir ve "Tamamlandı" göstermez.
15e. **Hurda (§10.1):** Teslim Al'da hurda adedi sağlamdan ayrı alan; hurda > 0 iken gerekçe ve akıbet zorunlu (sunucu M2223; akıbet §10.4-c'ye göre Tanımlar durumu + açıklama olacak — sunucu işi bekliyor);
   hurda için stok / usta satırı ve mamul girişi yazılmaz (istek gövdesi + fiş listesi sınamada okunur); son adımda mamul girişi alanı
   toplamı yalnız sağlam adet; tamir işinde hurda alanı yok (M2222); hurda kapasite açmaz — İşi Ver kalanı hurdadan sonra değişmez.
15f. **Eksikle kapat (§10.2):** ayrı düğme, yalnız `uretim.eksikle_kapat` taşıyan kullanıcıda; onay ekranında planlanan · sağlam ·
   hurda · üretilmeyen sunucu görünümünden; gerekçe zorunlu; açık iş varken düğme pasif + açık iş listesi (sunucu M2261); bayat ekran
   M2263 iletisiyle yeniden okur, kendiliğinden yeniden göndermez; kapandıktan sonra İşi Ver / Teslim Al / tamir düğmeleri yok (M2262),
   malzeme rozeti "Açık" kalır ve ustadaki malzeme için İade al / Aktar / Kapat (fire açıklamalı, M2264) görünür; sipariş kalemi
   değişmez (karşılanmayan miktar açık).
15g. **Eski listeler (§10.2 uyumluluk):** eksikle kapanan sürüm 2 üretim eski üretim listesi, aktif üretim sayacı, Proses Planlama,
   Atölye, Barkod atölye, üretim raporu ve finans raporunda **aktif / devam ediyor görünmez ve "Tamamlandı" da görünmez** — bu yerler
   durumu `stk2_uretim_liste_v`'den okur (§10.2 etki listesi); sürüm 1 üretimde hiçbir sonuç değişmez (önce / sonra çıktı eşitliği).
16. **Usta görünür, mali alan ve gereksiz e-posta yok:** iş verilen / teslim alınan usta İşi Ver, Teslim Al, ustada kalan, iade ve bağlı fişler
   panelinde adıyla görünür (kimlikle seçilir). A3 ekranlarının DOM'unda ücret, tutar, maliyet, cari bakiye ve oturum e-postası yok.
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

## 10. Hurda, eksikle kapatma (KARARLAŞTI — sunucuda uygulandı, yalnız yerel) ve stoktaki mamulün tamir yolu (öneri)

**Kullanıcı kararları (12 Aralık):**
- **Q-E4:** "Tamamlandı" yerine **"Eksikle kapandı"** görünsün. Planlanan, sağlam teslim, hurda ve üretilmeyen eksik ayrı gösterilsin.
  Siparişin karşılanmayan miktarı açık kalsın. Eski listeye "Eksikle kapandı" yansıtılması mevcut durum filtrelerini bozacaksa
  **uyumluluk görünümüyle** çözülsün; sessizce "Tamamlandı"ya dönüştürülmesin.
- **Q-E5:** ayrı **"Üretimi eksikle kapat"** yetkisi; gerekçe zorunlu; kullanıcı, sunucu zamanı ve miktarlar kaydedilsin; genel teslim
  alma yetkisi bunu sağlamasın.
- Hurda ile üretilmeyen eksik ayrı: hurda mamulün fiziksel akıbetini belgelesin, tüketilmiş hammaddeyi ikinci kez stoktan düşmesin.
  Eksikle kapatma malzeme hesabını kendiliğinden kapatmasın; ustadaki malzeme ayrıca iade, aktarım ya da gerekçeli tüketimle sonuçlansın.
- Stoktaki mamulün tamir yolu şimdilik açıkça reddedilmeye devam etsin (§10.3).

Uygulama: `stok-v2/model2/M3-uretim.sql` (dal `claude/model2-yerel`), A3-RAPOR §10; a3-sinama D (hurda, 8) ve C (eksikle kapat, 13)
grupları — **180 ✓ / 0 ✗ / 0 ⚠**.

### 10.1 Hurda kaydı (uygulandı)
- **Nerede:** Teslim Al içinde, sağlamdan AYRI `hurda_adet` + `hurda_gerekce` + `hurda_akibet` (fiziksel akıbet; ikisi de zorunlu,
  M2223). Kayıt `stk2_uretim_hurda` (işlem, iş, adım, adet, gerekçe, akıbet); iş sayacı `stk2_atama.hurda_adet`. Sağlam + hurda ≤ işin
  açık kalanı (M2213). Yalnız hurda (sağlam 0, satırsız) da geçerli Teslim Al'dır.
- **Stok:** hurda için **hiçbir stok / usta / tahsis satırı ve mamul girişi yazılmaz.** Hurdaya giden ürünün hammaddesi zaten tüketilmiştir
  ya da aynı Teslim Al'ın TÜK fişinde tüketim / fire olarak bir kez girilir (adetten miktar türetilmez). Ölçüldü: D1 (fiziksel toplam
  yalnız TÜK kadar azalır), D2 (yalnız hurda: fiş yok, hiçbir defter satırı yok), D6 (son adımda MAM = yalnız sağlam).
- **Sayım:** açık kalan = iş − sağlam − iptal − hurda (her görünümde). Üretimde `planlanan` · `saglam` (= MAM) · `hurda` · `eksik`
  (= planlanan − sağlam) · `uretilmeyen` (= eksik − hurda, en az 0) ayrı sütun. Hurda eksiği kapatmaz, üretimi tamamlamaz.
- **Geri alma:** Teslim Al geri alınınca sağlam ve hurda birlikte geri döner; hurda satırı silinmez, işlemin iptaliyle geçersizleşir (D7).
- **Benim tercihlerim (5. tur; 12 Aralık'ta kullanıcı netleştirdi → §10.4):** (a) hurda iş adedi **kapasitesini açmaz** — adımda verilmiş adet aynı kalır,
  yerine yeni iş için önce kalan iptal edilmeli ya da eksikle kapatılmalı (Q-E2'deki "yalnız iş verme iptali kalanı serbest bırakır"
  kuralına sadık kalmak için; D4). Bu yüzden 1. sürüm önerisindeki "M2255 benzeri engel" gerekmedi. (b) **Tamir işinde hurda reddedilir**
  (M2222): tamir adedi kaynak adımın sağlam sayısının içinde; tamirde hurda kaynak sağlamı düşürmeyi gerektirir, o yol tasarlanmadı (D5).
  (c) Akıbet serbest metin (tanım listesi yok). (d) Son adımdan sonra, stoktaki mamulün bozulması üretim hurdası değildir — stoktan
  ÇIK (fire nedeni) ile; değişmedi.

### 10.2 Eksikle kapatma (uygulandı)
- **İşlev:** `stk2_uretim_eksikle_kapat` — yetki **`uretim.eksikle_kapat`** (ayrı; `teslim_al` / `malzeme_ver` / `uretim_baslat` taşıyan
  42501, C3); sürüm başlığı (AT001); gerekçe zorunlu (M2015).
- **Koşullar:** hiçbir adımda açık iş yok — normal ya da tamir (M2261, açık işler adım + iş kimliğiyle sayılır); üretim tamamlanmamış,
  daha önce kapanmamış ve eksik > 0 (M2262). Ekran sağlam / hurda / üretilmeyen sayılarını gönderir; sunucu kendi hesabıyla karşılaştırır,
  farkta **M2263** (ileti ekran ve sunucu sayılarını birlikte verir — bayat ekran / arada teslim). Kilit: üretim → adımlar → işler;
  eşzamanlı Teslim Al bekletilir, sonra eski sayılarla gelen kapanış M2263 (C12).
- **Kayıt:** `stk2_uretim_kapanis` — planlanan, sağlam, hurda, üretilmeyen, gerekçe, **`olusturan` = oturumdaki kullanıcı kimliği
  (auth.uid)**, **`olusturma` = sunucu zamanı (now())**; oturum e-postası satıra kopyalanmaz. İşlem defterinde tür `eksikle_kapat` (adet = üretilmeyen).
- **Durum:** `stk2_uretim_v.uretim_durumu = 'eksikle_kapandi'` (tamamlanma BOŞ kalır; ayrı sütun `eksikle_kapanma`). Eski alanlar:
  `asama = 'Eksikle kapandı'`, `stoga_eklendi_mi = false` (true yazılsaydı eski sipariş özeti / planlama üretimi "Üretildi" sayardı),
  `proses_ilerleme` tamamlanmamış adımlarda `tamamlandiMi = false` (sessizce tamamlandı yapılmaz) — C5.
- **Sipariş ve stok:** kapanış hiçbir fiş, stok / usta / tahsis satırı yazmaz; `siparisler` tablosu değişmez — karşılanmayan miktar açık
  kalır (C7). **Malzeme hesabı açık kalır**; kapanıştan sonra İade al, Aktar ve Kapat çalışır, Kapat'taki **fire satırı (gerekçeli
  tüketim) açıklama ister** (M2264, yalnız eksikle kapanmış üretimde) — C9.
- **Kapandıktan sonra:** yeni iş, Teslim Al, tamir, var olan işe ek malzeme ve ikinci kapanış **M2262** (C8). Sayıyı değiştirecek geri alma
  (adet ya da hurda taşıyan Teslim Al, iş verme iptali, yeni iş açan İşi Ver, başlatma) kapanış dururken **M2258** — belge kapanış işlemi; engel görünümü aynı (C10, C13).
- **Kapanışın geri alınması:** `stok.silme` + `uretim.eksikle_kapat` (C11: yalnız teslim al ya da stok.silme + üretim yetkileri 42501);
  durum yeniden hesaplanır ("suruyor"), üretime devam edilebilir, yeniden kapatılabilir (C12).
- **Denetim:** U12 (durum ↔ eski aşama, `eksikle_kapanma`), U14 (hurda kaydı = iş sayacı), U15 (kapanış sayıları = görünüm) temiz.
- **Benim tercihlerim (5. tur; ilk ikisi 12 Aralık'ta kullanıcı kararıyla doğrulandı → §10.4; `uretilmeyen` formülü hâlâ onay bekler):** M2258 engeli (kapanış dururken sayı değiştiren geri alma önce kapanışın geri
  alınmasını ister); kapanıştan sonra malzeme işlemleri açık, üretim işlemleri kapalı; `uretilmeyen` = eksik − hurda (en az 0).

**Eski istemci filtreleri — etki (kod okundu, `src/`):** eski liste "Eksikle kapandı"yı TANIMAZ; bu yerler sürüm 2 eksikle kapanmış
üretimi **açık / devam ediyor** sayar (yanlışlıkla "Tamamlandı" saymaz — sessiz dönüşüm yok, ama filtre bozulur):

| Yer | Okuduğu | Eksikle kapanmışta sonuç |
|---|---|---|
| `src/300-uretim.jsx:347-352` `mevcutAsama` (sekme / sayaç / tamamlanan adedi :358, :398, :441-442) | `proses_ilerleme` ilk tamamlanmamış adım | sekmesi o prosesin adı, "devam eden" sayılır (C6: "Sınama kesim") |
| `src/110-navigasyon.jsx:833` aktif üretimler | `asama !== "Tamamlandı" && !stogaEklendiMi` | aktif |
| `src/274-proses-planlama.jsx:103` | `asama !== "Tamamlandı"` | planlamada görünür |
| `src/280-atolye.jsx:92`, `src/285-barkod-atolye.jsx:221` | `asama === "Tamamlandı"` | atölye / barkod listesinde görünür |
| `src/276-uretim-raporu.jsx:65`, `src/248-finans-rapor.jsx:206, 645` | `asama === "Tamamlandı"` | tamamlanan raporuna girmez (doğru), açık sayılır |
| `src/330-siparis-ozet.jsx:31, 67`, `src/240-planlama-sekme.jsx:34`, `src/335-planlama-bolum.jsx:285`, `315-paketleme`, `233-mamul-depo:96` | `stogaEklendiMi` | "Üretildi" sayılmaz (doğru: karşılanmayan miktar açık) |

**Çözüm — uyumluluk görünümü `stk2_uretim_liste_v`** (salt okur, mali alan ve oturum e-postası yok): `liste_asama` ("Tamamlandı" / "Eksikle
kapandı" / iptalde "Planlandı" / ilk tamamlanmamış adımın proses adı — Tanımlar kimliğinden), `kapali`, `aktif`, `tamamlandi`,
planlanan / sağlam / hurda / eksik / üretilmeyen, `malzeme_hesabi`. A3-E'de yukarıdaki süzgeç yerleri sürüm 2 üretim için durumu bu
görünümden okur (§5 madde 15g); sürüm 1 üretimde eski hesap aynen. Bu yapılmadan eksikle kapatma düğmesi ekrana konmaz.

### 10.3 Stoktaki mamulün tamir yolu (öneri; bu yol yokken M2221 ile reddediliyor)
- **Çıkış:** "Stoktaki mamulü tamire ver" — depodan mamul varyantının çıkışı (ayrı fiş türü, ör. TÇK) + aynı işlemde tamir işi; işin
  kaynağı MAM teslim işlemidir (kimlikle). Çıkış satırı A1 kaynak bağıyla depodaki girişe bağlanır.
- **Usta defteri:** mamul ustada izlenir (usta defterinde mamul satırı; malzeme satırlarından ayrı).
- **Dönüş:** tamirin teslim alınması aynı varyantı seçilen depoya giriş fişiyle (ayrı tür, ör. TGR — MAM değil) geri koyar; dönüş ≤ çıkış;
  üretimin sağlam / MAM sayısı DEĞİŞMEZ (ikinci üretim girişi yok). Tamirde hurda olursa §10.1 hurdası değil, tamir işinin hurdası:
  dönüş eksik kalır, fark ayrı çıkış (fire) olarak kapanır.
- **Geri alma / engel:** çıkış ↔ dönüş zinciri işlem birimiyle; dönüşü sonra kullanılmışsa M2250; açık tamir varken MAM teslimi geri
  alınamaz (bugünkü M2257 mantığı stoktaki mamule genişler).
- Bu yol uygulanana kadar M2221 reddi kalır. **Durum (5. tur): değişmedi — M2221 reddi sürüyor** (a3-sinama R1–R9 aynı sonuç).

### 10.4 Netleştirilen kurallar (12 Aralık, kullanıcı kararı)

Kullanıcının yazdığı kural → bugünkü sunucu → yapılacak. "Uyar" = sunucu bugün böyle, ölçüldü; "Yeni iş" = sunucu değişikliği gerekiyor,
**bu turda yapılmadı** (kullanıcı bu turda yalnız REZ SINIR + A3-E1'i istedi).

**(a) Hurda telafisi.** *Kural:* hurda normal iş kapasitesini kendiliğinden açmaz; hurdanın yerine yeniden üretilecek miktar, kaynak
hurda kaydına bağlı **açık bir telafi işlemi** gerektirir.
- **11. turda sunucuda uygulandı (yalnız yerel; A3-RAPOR §16.2)** — aşağıdaki öneriden farklar: hurda kimliği = hurdayı yazan Teslim Al
  işlemi; yetki ayrı `uretim.hurda_telafi`; telafi hurda adımı ve önceki adımlarda kapasite açar (iki kova); beden tavanı telafi kadar
  genişler (telafi bedensiz — sınır); `uretilmeyen = greatest(eksik − (hurda − telafi), 0)`. Seçimler onay bekler.
- **12. turda değişti (kullanıcı netliği, 13 Aralık; A3-RAPOR §17.1–17.2):** telafi kaynak hurdaya + mamul VARYANTINA + BEDENİNE bağlı
  (hurdanın beden / varyant dağılımı Teslim Al'da kaydedilir; çok bedenlide açıkça girilir); bir bedendeki hurda başka bedenin tavanını
  ARTIRMAZ (beden tavanı genişletmesi kaldırıldı); telafi seçilen başlangıç adımından (hurda adımı ya da öncesi) TEK AKIŞ olarak ilerler —
  sonraki adımın telafi kapasitesi önceki adımın bu telafiyle sağlam teslimidir, her adımda ayrı hak doğmaz; hurda adımından sonrası normal
  sıra. Sayım: açılan / tamamlanan / bekleyen telafi ayrı; `eksik = (plan hurdası − tamamlanan telafi) + üretilmeyen` (örnekler §17.2).
- Bugün: hurda kapasite açmaz (D4) — **uyar**. Telafi işlemi **yok**: bugün hurdanın yerini doldurmanın tek yolu yok (iş adedi = planlanan).
- **Yeni iş (öneri; ayrıntı onay bekler):** `stk2_uretim_telafi` — girdi: hurda kaydı kimliği (`stk2_uretim_hurda.id`), adet, gerekçe; yetki
  ayrı ya da `uretim.malzeme_ver` (karar). Sınır: Σ geçerli telafi ≤ o hurda kaydının adedi; adımın iş sınırı = planlanan + geçerli
  telafiler; telafiyle açılan iş kaynağında telafi kimliğini taşır. Engeller: telafiyle iş verilmişse telafi geri alınamaz (önce iş);
  geçerli telafisi olan hurdayı taşıyan Teslim Al geri alınamaz (önce telafi); eksikle kapanmış üretimde telafi M2262. Görünümde
  hurda başına telafi edilen / kalan. Eski modeldeki ayrı "hurda telafisi" üretimi (`uretim.hurda_telafisi_mi`) bu yol değildir.

**(b) Tamirde hurda.** *Kural:* oluşabilir; sunucu desteklemiyorsa şimdilik açıkça reddedilsin, desteklenmiş sayılmasın, normal teslim
olarak kaydedilmesin.
- Bugün: tamir işinde hurda **M2222** ile reddedilir, işlem hiç yazılmaz (D5: istek, fiş, hurda satırı, iş sayacı yok) — **uyar**. Ekran:
  tamir işinde hurda alanı yok; adet girilmeye çalışılırsa M2222 iletisi aynen. Tamirde hurdanın desteklenmesi ayrı iş (kaynak sağlamı
  düşürme kuralı tasarlanmadı).

**(c) Hurda akıbeti.** *Kural:* yalnız serbest metin olmasın; Tanımlar'dan yönetilen durum ("hurda alanında tutuluyor / geri dönüşüme
verildi / imha edildi" gibi) + ek açıklama; fiziksel konumu ve hareketi izlenebilsin.
- ~~Bugün: `hurda_akibet` serbest metin — uymuyor.~~ **11. turda sunucuda uygulandı (yalnız yerel; A3-RAPOR §16.3):** serbest metin
  kaldırıldı; durum tanımı (geçmişli, öntanımlı durum yok), konum = depo kimliği (durum gerektiriyorsa zorunlu, değilse yasak), eklenen
  hareket zinciri (bayat ekran M2229), yalnız son hareket geri alınır. Durum Tanımlar EKRANI yazılmadı (A3-E4 ile).
- **12. tur (A3-RAPOR §17.3, §17.6):** akıbet `uretim.teslim_al` yetkisinde kaldı (kullanıcı); konum depo kimliği yalnız yer bilgisi —
  hurda satılabilir / serbest stoğa karışmaz (stok hareketi / bakiye yazılmaz); durum tanımlama ekranı yazıldı ("Stok (yeni model) ›
  Üretim tanımları"), etkin durum yokken ret iletisi yolu ve yetkiyi söyler.
- **Yeni iş (öneri; ayrıntı onay bekler):** Tanımlar'da hurda durumları (kimlik, ad, aktif, sıra; ad değişikliği geçmişli, kayıt kimlikle);
  hurda kaydında `durum_id` + açıklama; konum Tanımlar'dan (hurda alanı / depo kimliği); her durum / konum değişikliği **eklenen**
  bir hurda hareket satırı (önceki → yeni durum ve konum, açıklama, oturum kimliği, sunucu zamanı; eski satır değişmez). Hurda stok
  değildir: hareket stok / usta / tahsis defterine yazmaz. Pasif durum yeni kayıtta seçilemez, eski kayıtta adıyla görünür. Bugünkü
  serbest metin kayıtlar (yalnız yerel sınama verisi) açıklama alanına taşınır.

**(d) Eksikle kapanış sonrası.** *Kural:* üretim işlemleri kapalı; kalan malzemeyi sonuçlandıran iade / aktarım / tüketim açık; malzeme
hesabı ayrıca kapatılır.
- Bugün: yeni iş, Teslim Al, tamir, ikinci kapanış M2262 (C8); İade al, Aktar, Kapat (fire satırı açıklamalı, M2264) çalışır (C9);
  kapanış malzeme hesabını kapatmaz (C7) — **uyar**. *Not:* "var olan işe ek malzeme" de M2262 ile kapalı (üretim işlemi sayıldı).

**(e) Kapanışı geri alma.** *Kural:* kapanış miktarını değiştirecek geri alma kapanış kaldırılmadan yapılamaz; yetkili kapanış geri alma
yolu ve engelleri açık tanımlı.
- Bugün — **uyar**:
  - Kapanış dururken **M2258** ile duran geri almalar (belge = kapanış işlemi): üretime başlatma; yeni iş açan İşi Ver; iş verme iptali;
    adet ya da hurda taşıyan Teslim Al. Duran**mayan**lar: İade al, Aktar, Kapat, var olan işe ek malzeme, yalnız malzeme satırlı (adetsiz,
    hurdasız) Teslim Al — kapanış sayısını değiştirmezler (C10).
  - Kapanış geri alma yolu: aynı "işlemi geri al" (`stk2_uretim_geri_al`, işlem = kapanış). Yetki **`stok.silme` + `uretim.eksikle_kapat`**
    birlikte; yalnız biri ya da `teslim_al` 42501 (C11). Sonuç: kapanış satırı geçersiz, durum yeniden hesaplanır ("suruyor"), üretime
    devam edilir, yeniden kapatılabilir (C12).
  - Kapanış geri almanın engelleri (`stk2_uretim_geri_engel`, görünüm = gerçek sonuç, C13): **M2071** kapalı dönemin işlemi; **M2251**
    zaten geri alınmış. Kapanış fiş yazmadığı için kaynak bağı (M2250) ve kapalı malzeme hesabı (M2245) engeli doğmaz; kapanıştan sonra
    yapılan iade / aktarım / malzeme kapatma kapanış geri alınınca geçerli kalır.

**(f) Stoktaki mamulün tamiri.** *Kural:* şimdilik **M2221** reddi sürer; bu aşama genişletilmez. Bugün: aynı (R1–R9) — **uyar**; §10.3
öneri olarak kalır.

## 11. A3-E ekranlarına geçiş için kalan ölçütler (tek liste)

"Sunucu" = yerelde ölçüldü, ekranda tekrar ölçülecek. "Ekran" = yalnız A3-E ile ölçülebilir. "Karar" = kullanıcı onayı.
**A3 TAMAMLANMADI**; bu listenin tamamı kapanmadan A3 son kabulü (K-A3-4) verilmez.

| # | Ölçüt | Tür | Durum |
|---|---|---|---|
| 1 | 5. turdaki tercihler (§10.1–10.2) | Karar | **Verildi (12 Aralık, §10.4)** — hurda kapasite açmaz ✓, tamirde hurda reddi ✓, kapanış sonrası malzeme açık / üretim kapalı ✓, M2258 ✓; akıbet serbest metin **reddedildi** (madde 18); `uretilmeyen` = eksik − hurda onay bekler |
| 2 | A3-E1 (ayırma, çözme, devir, ayrılmış transfer, yolda bağ çözme) önce; E2..E5 ondan sonra kabul edilir | Ekran | **A3-E1 yerelde uygulandı ve sınandı** (12 Aralık, 1.744.901, `a3e-ekran` 32 ✓ / 0 ✗; §12). **Kabul edilmedi** — son kabul K-A3-4 ile bütün akışta; M2243 → bu ekran bağlantısı A3-E5 ile |
| 3 | Uçtan uca akış: başlat → İşi Ver → kısmi Teslim Al ×2 → iade → aktar → son adım Teslim Al (MAM) → kapanış; her adımdan sonra denetim temiz, ekran = görünüm (§5.2) | Ekran | **15. tur: tek üretimde uçtan uca koşuldu** (`a3-kabul-ekran` 13 ✓ / 0 ✗: reçete doğrulama → başlat / ayır → 3 İşi Ver → kısmi teslim → iade + aktar → son teslim + MAM → üretim düzeyi malzeme kapanışı → 10 işlemin bağımlılık sırasıyla geri alınması; her ara adımda sunucu ölçümü, kapanışta ve sonda denetim temiz; A3-RAPOR §20.3). **Kabul edilmedi** — kabul kullanıcının |
| 4 | **Kısmi teslim:** ustada kalan korunur, depo yalnız "geldi" işaretli iadeyle artar (§5.3) | Sunucu ✓ (A3-T1..T6) · Ekran ✓ (A3-E4) · uçtan uca açık | **Ekranda ölçüldü** (13. tur, `a3e4-ekran` E1–E2: usta 30 → 18, depo / ayrılan aynı); uçtan uca akış (madde 3) yapılmadı |
| 5 | Teslim Al içinde fiziksel iade açık seçim, varsayılan boş; istek gövdesi okunur (§5.4) | Sunucu ✓ (U6..U8) · Ekran ✓ | **Ekranda ölçüldü** (13. tur, `a3e4-ekran` E1 / E3–E5: işaretsiz iade alanı yok, gövdede iade yok; onaysız doğrudan çağrı M2212) |
| 6 | Çok fişli işlem, iş adedi / tamir, üretim durumu, bağlı fişler + engel paneli, iki ayrı durum (§5.5–5.7) | Sunucu ✓ · Ekran | **Kısmen ekranda** (14. tur): bağlı fişler + engel paneli A3-E5 «Geri al» bölümünde (`a3e5-ekran` G1–G3), üretim durumu ile malzeme hesabı AYRI satırlar (E0, E5, K4, K7); iş adedi / tamir ekranı açık (A3-RAPOR §19.6). **15. tur:** tamir işi (ara proses) ve tamir teslimi ekranda (a3e6 V, R); bağlı fişler bütün geri alınabilir türlerde |
| 7 | K-A3-1 / K-A3-2 / K-A3-5 ekran kuralları (§5.8–5.10) | Ekran | A3-E1 kısmı ölçüldü (K-A3-1 boş girdi, K-A3-5 M2113 → bağ çözme aynı formda; bayat eşlemede tek çıkış YOL fişini geri almak, §12.3); K-A3-2 (İşi Ver) A3-E3 ile |
| 8 | Sürüm 1 / sürüm 2 ayrımı: sürüm 2'de eski düğmeler yok, sürüm 1 satırları md5 aynı (§5.11) | Ekran | Yapılmadı |
| 9 | **REZ SINIR — eski istemci önce / sonra** (model kurulu değil ↔ A1 + A2 + A3 kurulu, rezervasyonlu sürüm 1 üretim; İşi Ver, Teslim Al, iptal, silme; fark 0) (§5.12) | Uçtan uca | **Koşuldu, D0'da fark 0** (12 Aralık; 1. tur 14 veritabanı, 2. tur 8 veritabanı; A3-RAPOR §11.2). 1. turda teslim geri alma onay penceresi yüzünden hiç yapılmamıştı — 2. tur onaylı senaryolarla ölçtü. D1 ölçülmedi; A1 REZ SINIR ⚠'nin D1 kullanım sınırı (eski sipariş iptali reddi) durur |
| 10 | Belirsiz sonuç (aynı istekle doğrulama) ve iki cihaz her A3 düğmesinde (§5.13–5.14) | Sunucu ✓ (istek tekrarı, yarışlar K1..K15, C12) · Ekran | **Ekranda ölçüldü:** A3-E3 İşi Ver, A3-E4 Teslim Al, A3-E5 İade al (yanıt kaybı B1–B5; iki cihaz: aktarım ve kapanış yarışı İ1–İ3). Aktar / Kapat / Eksikle kapat için yanıt kaybı ekranda ayrıca koşulmadı (ortak yol; sunucu istek tekrarı ✓) |
| 11 | Yetki: Yönetici olmayan, yalnız gereken anahtarlı kullanıcılar; `teslim_al` ayrımı; **`eksikle_kapat` ayrımı** (§5.15–15b) | Sunucu ✓ (U22.., C3, C11) · Ekran | **Ekranda ölçüldü** (dar yetkili kullanıcılar; `teslim_al` 13. tur, **`eksikle_kapat` anahtarı yetki düzenleyicisine eklendi ve ekrandan verildi** — 14. tur a3e5 Y1–Y5, G4); **15. tur: `uretim_baslat` düzenleyiciye eklendi ve ekrandan verildi** (a3e6 T2, D3) |
| 12 | Tamir ↔ stok: M2221 / M2257 ekranda aynen (§5.15c) | Sunucu ✓ · Ekran ✓ (yerel) | **15. tur:** stoktaki mamul tamiri (kaynak son adım) ekranda M2221 açık ret, düğme kapalı, tamamlandı sayılmaz; ara proses tamirinde stoğa girmiş payı aşan istek sunucuda M2221 (a3e6 V2–V3). M2257 ekranda ayrıca koşulmadı |
| 13 | **Hurda ekranı** (§5.15e) | Sunucu ✓ (D1..D8) · Ekran ✓ (yerel) | Teslim Al'da hurda (13. tur) + **15. tur:** Malzeme hesabı › Hurda / telafi (hurda listesi, akıbet hareketi, telafi aç; a3e6 F, H) |
| 14 | **Eksikle kapat ekranı** (§5.15f) | Sunucu ✓ (C1..C13) · Ekran | **Yerelde yapıldı ve sınandı** (14. tur, A3-E5 «Eksikle kapat» bölümü; `a3e5-ekran` K1–K8: açık iş varken kapalı, bayat sayı M2263, kapanış malzeme hesabını kapatmaz). **Kabul edilmedi** |
| 15 | **Eski liste uyumluluğu:** §10.2 tablosundaki süzgeç yerleri sürüm 2 için `stk2_uretim_liste_v`'den okur; sürüm 1 önce / sonra aynı (§5.15g) | Sunucu ✓ (görünüm, C6) · Ekran ✓ (yerel) | **15. tur — 226'dan SAPARAK yapıldı:** eski ekranlar görünümü değil, sunucunun eski satıra yazdığı `asama`'yı ortak yardımcıyla (`uretimKapaliMi`) tanır; 10 yer + birim sınaması `birim-eksikle-kapandi` (A3-RAPOR §20.2). **Kural ihlali kaydı:** 14. turda eksikle kapat düğmesi bu maddeden ÖNCE kondu (yalnız yerel). Sürüm 2'nin planlanan / hurda / üretilmeyen sayıları eski listelerde gösterilmiyor |
| 16 | Usta adı görünür; ücret / mali alan / oturum e-postası DOM'da yok (§1.5, §5.16) | Ekran | **Ekranda ölçüldü** A3-E3 / E4 / E5 (a3e5 Y3: usta adıyla, mali alan ve oturum e-postası yok); bütün akışta son kabulde yeniden |
| 18 | **Hurda telafi işlemi** — hurda kaydı kimliğine bağlı, açık işlem; kapasiteyi yalnız o açar (§10.4-a) | Sunucu ✓ · Ekran | **Sunucu yerelde yapıldı ve sınandı**; 12. turda beden / varyant bağı + tek akış + sayım ayrımı (a3-sinama L, W1–W9; A3-RAPOR §17.1–17.2). **15. tur: telafi aç + telafi işi ekranda** (a3e6 H3, V1); geri alması «Geri al»da (G2) |
| 19 | **Hurda akıbeti** — Tanımlar'dan durum + açıklama, fiziksel konum ve hareket izi (§10.4-c) | Sunucu ✓ · Tanımlar ekranı ✓ | **Sunucu + durum tanımlama ekranı yerelde yapıldı ve sınandı** (a3-sinama N, W2; a3e3-ekran U1–U3; A3-RAPOR §17.3, §17.6). **15. tur: akıbet hareketi ekranda** (a3e6 H1–H2, bayat M2229); geri alması «Geri al»da (G2) |
| 20 | Kapanış geri alma yolu ve engelleri ekranda (§10.4-e) | Sunucu ✓ (C10, C11, C13) · Ekran | Kapanış (eksikle kapat) geri alma satırı A3-E5 «Geri al» bölümünde, ayrı anahtar (`stok.silme` + `eksikle_kapat`) ister (a3e5 G4: yetkisiz kullanıcıda kapalı). Kapanışın ekrandan gerçekten geri alınması ve M2258 engellerinin ekranda gösterimi koşulmadı |
| 17 | Regresyon: A1 / A2 / A3 sunucu, A1-E / A2-E ekran, `test/kosu.sh` (§5.17) | Sunucu + ekran | **15. tur tam regresyon** — sonuçlar A3-RAPOR §20.5 |
| 21 | **İş verme iptali ekranı** (kullanıcı, 13 Aralık: son akış kabulünden ÖNCE zorunlu; unutulmuş kapsam olarak kalmasın) — ölçütler aşağıda | Sunucu ✓ · Ekran (kısmen) | **21-a «İşi Ver'i geri al» yerelde yapıldı ve sınandı** (14. tur, A3-E5 «Geri al»: engeller önceden kod + belgeyle, `stok.silme` + işlem anahtarı, sırayla iade → İşi Ver; a3e5 G1–G5). 21-b «Kalanı iptal et» 12. turda. **15. tur: iptal işleminin geri alınması ekranda** (a3e6 G3). **Kabul edilmedi** |
| 22 | **Usta uygunluğu** — etkin Personel + Fason iş alır; müşteri / tedarikçi / Her İkisi tek başına almaz; rol kimlikle, işe yazılır | Sunucu ✓ · Ekran ✓ | **Yerelde yapıldı ve sınandı** (a3-sinama P, Q; a3e3-ekran E1 / B5b / U4–U6; A3-RAPOR §16.1, §17.4). 12. tur: fason rolü cari KİMLİĞİNE bağlı kayıt (`stk2_usta_fason`); etiket adı karar vermez, yalnız kontrollü ilk eşlemede kullanılır; eşlenmemiş etiketli cari iş almaz |

**Madde 21 — iş verme iptali ekranı kabul ölçütleri (öneri; ayrıntı onay bekler).** Kullanıcı yanlış verdiği ya da kalanını iptal etmek
istediği işi güvenli biçimde sonuçlandırabilmeli:
1. İki ayrı yol, ekranda ayrı düğme ve açıklamayla: **(a) "İşi Ver'i geri al"** — iş hiç teslim alınmamışsa İşi Ver işlemini (UST fişiyle
   birlikte) geri alır, malzeme depoya / ayrılmışa döner (`stk2_uretim_geri_al`); engeller görünümden (`stk2_uretim_geri_v`) önceden ve
   gerekçesiyle gösterilir (sonraki işlem, kapanış, telafi bağı…); **(b) "Kalanı iptal et"** — kısmen teslim alınmış işin açık kalanı
   (`stk2_is_iptal`); teslim alınan ve hurda değişmez, kapasite plan / telafi kovasına döner.
2. Onay penceresi işin kimliği, ustası (ad), adımı ve sayıları (iş / teslim / hurda / iptal edilecek kalan) ile; ustadaki malzeme
   iptalle DÖNMEZ — ayrı listelenir ve İade al / Aktar / Kapat'a (A3-E5) yönlendirilir (sessizce ustada kalmasın).
3. ~~**Sunucu eksiği 1 — bayat ekran:**~~ (12. turda kapandı: yük `kalan_adet` taşır, farklıysa M2266.) `stk2_is_iptal` bugün sunucudaki o anki kalanı iptal eder; ekranın gördüğü kalanı almaz. Arada
   teslim olduysa daha az iptal edilir ve kullanıcıya söylenmez. Ekrandan önce: yük ekranın gördüğü kalanı taşısın, farklıysa ret.
4. ~~**Sunucu eksiği 2 — gerekçe:**~~ (12. turda kapandı — kullanıcı: gerekçe zorunlu; `gerekce`, işlem satırında saklanır.)
5. Yetki: bugün `uretim.malzeme_ver` (İşi Ver ile aynı); geri alma yolu ayrıca `stok.silme` ister — ekranda yetkisiz kullanıcıya düğme
   yok, sunucu 42501 aynen.
6. Belirsiz sonuç (aynı istekle doğrulama), iki cihaz (ikisi aynı işi iptal / biri teslim biri iptal), yenileme sonrası ekran = görünüm;
   iptal edilen işin geri alınması (iptal işleminin geri alınması) ve kapanış dururken M2258 ekranda aynen.

| 23 | **A3-E4 Teslim Al ekranı** (13. tur): sağlam / hurda beden beden, tüketim sunucu önizlemesinden, fire, açık onaylı fiziksel iade, son adımda mamul (varyant kimlikli tek adaydan, depo açıkça) — TEK işlem, bağlı TÜK / İAD / MAM | Sunucu ✓ · Ekran ✓ (yerel) | **Yerelde yapıldı ve sınandı** (13. tur `a3e4-ekran`). 14. tur: tüketim öneri / fiilî / fire ayrı, fark gerekçeyle (220 §1588; eski «TAM eşit» uygulamanın yorumuydu — A3-RAPOR §19.1); **ayrı bulgu kapandı:** telafi / hurda beden / reçete görünümleri `stk2_ad`'sız, uygulama rolüyle okunur (V16, a3e5 Y2), iç işleve hak verilmedi |
| 24 | **A3-E5 Malzeme hesabı ekranı** (14. tur): bağımsız iade (fiziksel geldi onayı), aktarım (hedef ihtiyaç kimlikle), malzeme hesabını kapat (iş / adım / üretim; fire + iade = kalan; çöz `stok.ayirma`), yetkili eksikle kapat; üretim kapanışı ile malzeme hesabı ayrı görünür | Sunucu ✓ · Ekran ✓ (yerel) | **Yerelde yapıldı ve sınandı** (`a3e5-ekran`; A3-RAPOR §19.3–19.5). **Kabul edilmedi.** **15. tur:** M2243 → İhtiyaçlar (o üretimin ihtiyaçları, ilgili ihtiyaç kimlikle seçili; a3e6 M1); fire nedeni Tanımlar'dan kimlikle |

**Zorunlu liste notu (kullanıcı, 13. tur):** madde 21-a **"İşi Ver'i geri al" ekranı** son akış kabulünden ÖNCE zorunlu olarak listede
kalır (A3-E4 ile yapılmadı).
**14. tur:** 21-a yerelde yapıldı (A3-E5 «Geri al» bölümü); kabul son akış kabulünde.

**Tamir, telafi ve hurda akıbeti — kalan ekran kapsamı (14. tur, açık liste; ayrıntı A3-RAPOR §19.6):**
1. İşi Ver tamir işi açmıyor (`tamir_kaynak_atama_id`); 2. Teslim Al tamir teslimini kabul etmiyor; 3. telafi açma ekranı yok
(`stk2_uretim_telafi`) ve telafi işi İşi Ver'den verilmiyor (`telafi_islem_id`); 4. hurda akıbet hareketi ekranı yok (`stk2_hurda_akibet`;
yalnız Teslim Al'daki ilk akıbet); 5. üretime başlat / Teslim Al / iş verme iptali / telafi / hurda akıbeti işlemlerinin geri alınması
ekranda yok; 6. fire neden listesi (Tanımlar, 220 §1588) uygulanmadı; 7. `uretim_baslat` yetki düzenleyicisinde yok; 8. M2243 → İhtiyaçlar
ekranı bağlantısı yok; 9. `stk2_uretim_kapanis.olusturan` uygulama rolünce okunabilir (ekranda gösterilmiyor); 10. stoktaki mamulün tamiri
(§10.3) karar bekliyor.

**15. tur durumu (A3-RAPOR §20.1):** 1–8 yerelde yapıldı ve ekranda sınandı (`a3e6-ekran`); 9 değerlendirildi, kol açılmadı
(UUID; `silinen_arsiv` üzerinden e-postaya eşlenebilir — ekranda gösterilmez; daraltma kararı kullanıcının, A3-RAPOR §20.4); 10 bu turda
genişletilmedi — **açık ret** (M2221), tamamlandı sayılmaz. Hiçbiri «kabul edildi» değildir.

**YEREL KABUL (13 Aralık, kullanıcı):** "A3-E1–E5'i raporlanan kapsam ve sınırlarla yerelde kabul ediyoruz." Bu kabul canlıya geçiş
onayı DEĞİLDİR. Kayıt: A3-RAPOR §21 — R1–R6 madde madde (R1, R3–R6 kapandı; R2 açık, kalan eksikler adıyla); «Eksikle kapandı» §10.2'nin
yerine gerekçeli tasarım değişikliği TD-A3-1 (sunucunun yazdığı durum alanı; uyumluluk görünümü yapılmaz; ayrıntılı adetlerin eski
listelerde görünmemesi açık arayüz sınırı); regresyon «ilk tam koşu + düzeltilen sınamaların tekil tekrarları». Açık kalan: stoktaki
mamul tamiri (desteklenmiyor), REZ SINIR D1, 228, A4-S3, geçiş önkoşulları. Sonraki: A4 kapsamı `229-A4-MALI-AYRIM-KAPSAMI.md`.

A3-E dışında kalan, geçiş için ayrı önkoşullar (bu listeye girmez, unutulmasın): b3a dar istisnası canlı işlevi değiştirir — **ayrı onay**;
G-1 geçiş önkoşulu; A3-R zorunlu; S-3 A4 ölçütü (tamamlanmadı); stoktaki mamulün tamir yolu (§10.3) karar bekliyor.

## 12. A3-E1 uygulaması (12 Aralık, istemci 1.744.901; yalnız yerel, dal `claude/model2-yerel`)

Kullanıcı yönergesi: REZ SINIR'dan sonra **yalnız A3-E1**; diğer üretim ekranlarına geçilmez. Canlı, `main`, yayın kapsam dışı.

**Yapılan (§3 A3-E1 tablosuna göre):** Stok (yeni model) › "İhtiyaçlar (ayırma)" sekmesi (`src/159-stk2-ihtiyac.jsx`). İhtiyaç kimliğiyle
açılan panel; Ayır / Çöz (depo depo, varsayılan işaretli, kutular boş — K-A3-1), Devir (hedef ihtiyaç kimlikle, neden tanım listesinden),
Ayrılmış malı taşı (ayrı başlık), yolda bağları + Çöz, Alışa bağla, bağlı fişler + geri al. Eşleme ekranında M2113 → aynı formun altında o
kaleme bağlı ihtiyaçlar (K-A3-5), kullanıcı aynı forma döner. Sayılar görünümden; tek yazma yolu, belirsiz sonuç doğrulaması.

**Tablodan farklı / eksik kalan:**
1. M2243 (kapanışta yolda bağı) → bu ekrana bağlantı **yazılmadı**: kapanış ekranı A3-E5'te. Bileşen üretim kimliğiyle açılabilecek
   biçimde yazıldı, bağlanmadı, sınanmadı.
2. A2 fişleri (AYR / COZ / DEV / TRF / YOL) için önceden hesaplanmış geri alma engeli görünümü yok (§2.2 A3 fişleri içindi); geri alma
   reddi kodlu iletiyle aynen gösterilir.
3. Alışa bağla listesine kendi kimliğini taşıyan, henüz eşlenmemiş alış kalemleri de girer (sunucu ilk bağlamada kimlikten eşler).
4. **Bulgu (sunucu, düzeltilmedi):** bayat eşlemede açık yolda bağı ne çözülebiliyor (M2114) ne yeniden eşlenebiliyor (M2113); tek çıkış
   YOL fişini bütünüyle geri almak. K-A3-5 yolu bu yüzden "bağ çöz" değil "fişi geri al" ile kapanıyor (A3-RAPOR §11.6). Karar gerekirse
   ayrı sunucu işi.

**Sınama:** `test/model2/a3e-ekran.js` 32 ✓ / 0 ✗ (akış, bayat eşleme, yetki, yanıt kaybı / kesinti, iki cihaz); A1-E 53 / 0, A2-E 41 / 0,
A3 sunucu 180 / 0. Ayrıntı A3-RAPOR §11.3–11.6. **A3-E1 kabul edilmedi**: K-A3-4 son kabulü bütün akışla; A3-E2..E5 yazılmadı.

## 13. YCZ ve A3-E2 uygulaması (12 Aralık, istemci 1.744.902; yalnız yerel, dal `claude/model2-yerel`)

Kullanıcı yönergesi: §12 madde 4'teki çıkmaz sonraki ekranlardan önce kapansın; ardından **yalnız A3-E2**. A3-E3 ve sonrası yok.
Canlı, `main`, yayın kapsam dışı. Kullanıcının A3-E1 değerlendirmesinden: REZ SINIR'da yalnız **D0'da** eski istemciyle davranış eşitliği
doğrulandı, **D1 kullanım kısıtı açık**; iki koşuda aynı çıkan ✗ satırları başarılı akış **sayılmaz**. Hurda telafisi ve akıbet takibi
**A3-E4 öncesi zorunlu açık**.

**§12 madde 4 kapandı — `stk2_yolda_bayat_coz` (fiş türü YCZ):** bayat kalemde yalnız **seçilen** (kalem, ihtiyaç) bağının kalanının
**tamamını** çözer; gerekçe zorunlu; ekranda görülen kalan sunucudakinden farklıysa M2273. Kabul, ayırma, stok hareketi yazmaz; diğer
ihtiyaçların bağlarına dokunmaz; ayrı belge (`stk2_yolda_coz_belge`) ile izlenir; denetim U16. Kodlar M2270–M2274. Geri alma genel yoldan;
kalem arada yeniden eşlendiyse M2274. Ekranda bayat satırın olağan kutusu kapalı, yerine gerekçe + "Bu bağın tamamını çöz". Sınama: kısmi
kabul, çok ihtiyaçlı YOL fişi, yanıt kaybı, eşzamanlı kabul / ikinci çözme / geri alma — 45 ✓ / 0 ✗ (A3-RAPOR §12.1–12.2).
Açık bulgu K5: kısmen kabul görmüş bayat kalem bağları çözülse de yeniden eşlenemez (M2113, eşleme ilk kabulden sonra sabit) — karar gerekir.

**A3-E2 yapılan (§3 A3-E2'ye göre):** Stok (yeni model) › "Üretime başlat" sekmesi (`src/159-stk2-uretim.jsx`). Ön bilgi (nedenler yazılı,
karar sunucuda — M2204); adımlar Tanımlar proses kimliğiyle; ihtiyaçlar ürün + varyant kimliğiyle; her ihtiyaçta depo depo serbest +
varsayılan ★ + boş ayrılacak kutusu; ayrılacak / yolda / eksik satırı (eksik kırmızı, engellemez); onay özeti (N adım, M ihtiyaç, K
ayırma satırı — depo depo, ihtiyaç ihtiyaç eksik; ayırma yoksa "AYR fişi yazılmaz"); tek `stk2_uretim_baslat` çağrısı, belirsiz sonuç
doğrulaması; sonuçta işlem + AYR no, sunucu sayıları, bağlı fişler.

**Tablodan farklı / dikkat:**
1. "Eksik toplam" farklı birimleri toplamaz; ihtiyaç ihtiyaç listelenir.
2. Yolda yeni ihtiyaçta her zaman 0 (bağ başlatmadan sonra kurulur); sütun bilgi notuyla görünür.
3. Reçete (ad tabanlı) yalnız başvuru: adımın altında aynı adlı ve üretim rengine uyan satırlar, eşleşmeyenler ayrı liste, başka renk
   sayısı. Reçeteden adım / varyant kendiliğinden kurulmaz; "İhtiyaç olarak ekle" yalnız hammadde ürün kimliğini doldurur. Bu **benim
   teknik kararım** (kimlik kuralından); adla otomatik öneri istenirse kullanıcı kararı (açık nokta).
4. Başlatmanın geri alınması ekranı yok (A3-E5).

**Sınama:** `test/model2/a3e2-ekran.js` 25 ✓ / 0 ✗ (akış, ayırmasız, M2204, M2101, ön denetim, yanıt kaybı / ulaşmayan istek / aynı gövde /
yeni istek, yetki); A3-E1 ekran 33 / 0 (M grubu YCZ'ye göre), A3 sunucu 180 / 0. Tam regresyon (`kosu.sh`, A1-E / A2-E, A1 / A2 sunucu)
son akış kabulüne bırakıldı. **A3-E1 / A3-E2 kabul edilmedi**; A3-E3..E5 yazılmadı.
