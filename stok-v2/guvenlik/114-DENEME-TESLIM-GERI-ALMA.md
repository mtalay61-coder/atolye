# 114 · R15 sonrası kontrollü deneme teslimi ve geri alma (1 Aralık) — TAMAMLANDI

**Onay (kullanıcı):** R15 doğrulandı (112 beklenen değerler). Yayındaki **1.744.90** ile kontrollü deneme teslimi ve geri alma. Gerçek
sipariş kullanılmaz; ayrı bir deneme üretimi. Önce mamul / hammadde / üretim miktarları kaydedilir; teslimde mamul girişi ve reçete
tüketimi, geri almada başlangıca dönüş ve fiş izinin korunması, işçilik varsa cari etkisi doğrulanır.
Kapsam dışı: main, `surum.json`, yayın, paket geri alma (R11'e iniş), deneme üretiminin silinmesi.

**Kim yapar:** uygulama adımlarını kullanıcı 1.744.90'da yapar (asistanın canlı oturumu / veritabanı erişimi yok, istenmez). Asistan
ölçüm sorgusunu verir, üç çıktıyı karşılaştırır.

## Koddan kesinleşen kurallar (yayındaki 1.744.90 — kod tabanı `40001ef`; 1.744.93 dalında src farkı yalnız sürüm sabitleri)

Teslim (`079-uretim-teslim.jsx` `uretimProsesAtamaTeslimAl`), iş verme (`310-uretimkarti.jsx` `atamaHammaddeleri` + "Ver" düğmesi),
işçilik bölümü (`015-sabitler.jsx` `iscilikBolumu`), geri alma (`100-app.jsx` `uretimProsesAtamaTeslimGeriAl` → `079-fisgerial.jsx`).

1. **Hammadde** — yalnız `proses` alanı TESLİM EDİLEN ADIMIN adı olan ve mamul rengi üretimin rengine uyan (kimlikle; kimlik yoksa adla)
   reçete satırları. Adet: `Tüm Bedenler` satırında teslim toplamı, bedenli satırda o bedenin teslim adedi; tüketim = satır miktarı × adet.
   Üretim kartından iş verilirken her anahtar (hammadde | renk | ölçü) için **verilen** miktar atamaya yazılır (dokunulmazsa reçete
   beklentisi); **tam teslimde düşülen bu verilen miktardır**. Başka adımın reçete satırı bu teslimde düşülmez.
2. **Mamul girişi** — **yalnız teslim edilen adım üretimin SON adımıysa** (proses listesinde son sıra, ara proses dahil sayılır): sağlam
   adet, üretimin rengi / her beden. Son adım değilse mamul girişi **yoktur**; ilk adım için "+N" kendiliğinden beklenmez.
3. **İşçilik** — ücret = ürünün o proses ücreti (tamir değil). Ücret 0 / tanımsız → işçilik yok. Ücret > 0 ise:
   personel **fasoncu** → cari ALACAK; fasoncu değil ve bir **bölümün personeli** ya da proses bir **bölüme bağlı** → cariye yazılmaz,
   üretim kaydına bölüm tahakkuku (fiş satırı değil); ikisi de değilse → cari **ALACAK** = ücret × (teslim − hurda), para birimi TRY,
   açıklama "<proses> işçilik ücreti — <model> · N adet × ücret ₺".
4. **Fiş** — hammadde ya da mamul satırı varsa tek ÜRT **stok** fişi (işçilik varsa aynı fişte); yalnız cari işçilik varsa ÜRT **para**
   fişi; hiçbiri yoksa **fiş kesilmez** (sunucu teslim denetimi çalışmaz → o adım deneme için uygun değil).
5. **Geri alma** — `fis_iptal_toplu`: fiş ve bütün stok / cari satırları **silinmez, iptal işaretlenir** (stok ve bakiye iptali saymaz).
   Atama: `tamamlandı = false`, `teslim zamanı = null`; personel / miktar / bedenler / verildi / verilen hammadde aynı kalır (iş personelde).
   Bölüm tahakkuku (varsa) üretim kaydından düşer; son adımsa `stoğa eklendi = false`.
   **Kalıntı (kod gereği, Ö0'a dönmez):** atamanın teslimde yazılan `sonuc` (sağlam / tamir / hurda) ve `fisNo` alanları **kalır**;
   üretimin saklı `aşama` alanı adımın adı olur. Stok / cari / fiş etkisi yok; `sonuc` yalnız hurda / tamir girilmişse Fire sekmesinde
   görünür (bu denemede girilmez), yeniden teslimde iki alan da üzerine yazılır. Ayrı bulgu olarak kaydedilir; düzeltmesi istemci
   değişikliği ister (ayrı onay).

Yerel sınama (Paket R 15 şablonundan `b12_dn114`): ilk adım Kesim (2 adımlı, reçete yalnız Dikim'de) — bölümsüz personel + proses
bölümü → "tahakkuk, fiş kesilmez"; fasoncu → "cari ALACAK 30 TRY, para fişi"; bölüm üyesi → tahakkuk. Son adım Dikim → reçete
hesabı (2×2, 3×1, 1×3), verilen hammadde, mamul +2 / +1, cari ALACAK 22,5 TRY, tek stok fişi. Geri alınmış teslim (`b12_tkismi`
M2K): fiş + 6 satır İPTAL olarak duruyor, stok başlangıçta, atamada `sonuc` ve `fisNo` kalıntısı — kural 5 ile aynı.

## Ölçüm sorgusu

`114-deneme-teslim-olcum-salt-okur.sql` (SHA-256 `ee69a11c757dff9d0891617286e66bfbf245897939c45fa5c43eee0fd767ba29`) — salt okur, tek değiştirilecek yer `'BURAYA-TAKIP-KODU'`. Takip kodu 0 ya da >1 üretime uyarsa
yalnız UYARI satırı döner. Bölümler: **P BEKLENEN (koddan)** — her adım için açık atama (yoksa iş verilmemiş adımın planı) üzerinden hammadde (verilen + reçete hesabı), mamul, işçilik ve fiş beklentisi; A üretim + adımlar · B atamalar (teslim zamanı, sonuc, fisNo, verilen anahtar sayısı dahil) · C bu üretimin fişleri (iptaller dahil) · D fiş satırları ·
E reçete satırları · S mamul ve reçete hammaddelerinin bütün varyant stokları (`stk_stok`, iptal sayılmaz) · K atamadaki personel
carilerinin bakiyesi + bu üretimin cari satırları · X aynı ürünlere son 1 günde bu üretim dışından yazılan hareket · Z özet.

Yerel sınama (Paket R 15 şablonu): geri alınmış + yeniden teslimli üretim (`b12_t100` UK: 3 fiş, 1 iptal, D satırları İPTAL), işçilikli
teslim (`b12_fteslim` FT1: Alacak 350 TRY, bakiye satırı), bulunamayan kod (UYARI), LF ve CRLF çıktısı bayt bayt aynı; dosyada `$` yok.

## Adımlar (her adım kullanıcıda; bir adım beklenmedik sonuç verirse DUR)

1. **Deneme üretimi aç** — DENEME ÜRÜN, sipariş bağı yok, ambalaj yok, küçük miktar (1–2 adet, tek beden), rengi reçetede karşılığı olan
   renk (10001: 1009 - Bordo Süet). Üretim açmak fiş kesmez. Takip kodunu not edin.
2. **Ö-plan** — sorguyu çalıştırıp gönderin. P bölümü her adımın plan beklentisini, C boş olmalı. **Asistan buradan seçilecek adımı ve
   o adımın kesin beklenen hareketlerini (hangi hammadde ne kadar, mamul girişi var / yok, hangi cari tutar) yazılı verir; o yazılmadan
   iş verilmez.** Seçim ölçütü: iş verilebilen adım (çok adımlıda yalnız ilk adım), fiş kesilen (kural 4), tercihen hammadde + son adım
   (mamul de ölçülür), ücretli ise işçilik görülecek personel türü (kural 3).
3. **İşi ver** — üretim kartından seçilen adımı, belirlenen personele; verilen hammadde kutularına **dokunmayın** (reçete beklentisi gider).
4. **Ö0** — sorgu. P bölümü bu kez atamanın gerçek personeli ve verilen hammaddesiyle; asistanın yazılı beklentisiyle aynı olmalı.
5. **Teslim al** — tamamı sağlam; hurda / tamir / iade / ek malzeme girmeyin.
6. **Ö1** — sorgu.
7. **Geri al** — üretim kartında o atamanın "Teslim Alındı · Geri Al" düğmesi.
8. **Ö2** — sorgu. Ö0 / Ö1 / Ö2 çıktılarını gönderin.

## Kabul ölçütleri (Ö0'daki P beklentisine göre)

| | Ö1 (teslim sonrası) | Ö2 (geri alma sonrası) |
|---|---|---|
| C fiş | P'deki fiş türüyle 1 yeni ÜRT fişi · geçerli · `receteTuketimi true` | aynı fiş **duruyor** · İPTAL · sebep "Üretim teslimi geri alındı (<takip> · <proses>)" |
| D satır | P'deki her hammadde çıkışı (miktar, renk / ölçü, reçete satırı kimliği dolu) · mamul satırı **yalnız P "GİRİŞ VAR" ise** | aynı satırlar duruyor · hepsi İPTAL |
| S stok | hammadde varyantı P'deki çıkış kadar azalmış · mamul yalnız "GİRİŞ VAR" ise artmış · başka varyant değişmemiş | **her satır Ö0 ile aynı** |
| K cari | P "cari ALACAK X TRY" ise o personelin Alacak'ı +X ve bu üretimin cari satırı geçerli; P "YOK" / "tahakkuk" ise cari değişmemiş | bakiye **Ö0 ile aynı** · cari satırı İPTAL olarak duruyor |
| A | "GİRİŞ VAR" ise stoğa eklendi true; tahakkuk ise bölüm tahakkuku +1 | stoğa eklendi / bölüm tahakkuku Ö0 ile aynı · aşama adımın adı (kalıntı, kural 5) |
| B atama | teslim true · teslim zamanı dolu · sonuc / fisNo dolu | teslim **false** · teslim zamanı **yok** · personel, miktar, bedenler, verildi, verilen anahtar sayısı **Ö0 ile aynı** · sonuc / fisNo kalıntı (kural 5) |
| X | yeni satır yok (varsa karşılaştırma o satırla düzeltilir) | aynı |
| Z | geçerli 1 · toplamlar P ile aynı | geçerli 0 · iptal 1 · toplamlar 0 · cari geçerli tutar 0 |

**Durma koşulları:** teslim KR09x / başka bir iletiyle reddedilirse Ö1 alınır (Ö0 ile birebir aynı olmalı) ve durulur. Geri alma hata
verirse yeniden denenmez; Ö2 alınıp durulur. Ö2'de stok ya da bakiye Ö0'a dönmezse ayrı konuşulur.

**Sonrası:** deneme üretimi açık kalır (iş personelde, fişi iptal). Silmek ya da bırakmak ayrı karar.

## Günlük

- (bekleniyor) Ö0 / Ö1 / Ö2 çıktıları.
- **Ö-plan (10002, kullanıcının çıktısı):** üretim `uretim-mx54tpda-jzxz` · Deneme Ürün · 1009 - Bordo Süet · 40:2 · tek adım Kesim (1/1 → son
  proses) · aşama Planlandı · sipariş bağı / ambalaj yok · C boş (fiş 0). Reçete: Bej satırı (`recete-mx4or9gt-be1k`, mamul Bordo Süet,
  Tüm Bedenler, 1/adet) uyar; Standart satırı (mamul 1068 - Siyah) uymaz. Ürün Kesim ücreti 10; Kesim prosesi KESİMHANE bölümüne bağlı.
  Başlangıç stokları: DENEME HAMMADDE Bej / ölçüsüz −2 · Deneme Ürün Bordo Süet / 40 −2 (önceki denemelerden; X: son geçerli
  ÜRT-261201007, SF-261201001).
  **Yazılı beklenti (Kesim, 40:2 tam teslim):** DENEME HAMMADDE Bej / ölçüsüz **−2** (reçete satırı `…be1k`, "Standart" ölçü yer tutucu →
  ölçüsüz varyant) · Deneme Ürün Bordo Süet / 40 **+2** (son adım) · tek ÜRT stok fişi. İşçilik 10 × 2 = **20**: personel **Fasoncu** ise
  aynı fişte cari **ALACAK 20 TRY** o personele; fasoncu değilse (KESİMHANE proses bölümü) **cari satırı yok**, üretim kaydına KESİMHANE
  tahakkuku 20. Ö1 stok: Bej −4, Bordo Süet / 40 0. Ö2: Bej −2, Bordo Süet / 40 −2, cari bakiye / tahakkuk Ö0 ile aynı.
- **Ö0 (10002, kullanıcının çıktısı):** atama `atama-mx550086-2hkp` · Kesim · DENEME USTA (fasoncu değil) · 40:2 · verildi true · teslim false ·
  sonuc / fisNo yok · verilen anahtar 1 (DENEME HAMMADDE Bej / Standart verilen 2 = reçete 2, elle değişiklik yok). P: Bej −2, mamul
  Bordo Süet / 40 +2, işçilik **cari satırı yok — KESİMHANE tahakkuku 20**, 1 ÜRT stok fişi → Ö-plan'daki yazılı beklentinin "fasoncu
  değil" kolu, birebir. Stok: Bej / ölçüsüz −2 · Bordo Süet / 40 −2 · Siyah / 40 −4 · renksiz 0. Cari DENEME USTA: Borç 0 · Alacak 0 · 0
  satır. Aşama Planlandı · tahakkuk 0 · fiş 0. X Ö-plan ile aynı (yeni dış hareket yok). Bu denemede cari etkisi oluşmaz; işçilik
  tahakkuk olarak ölçülür (A: bölüm tahakkuku 0 → 1 → 0), cari bakiyenin üç ölçümde de 0 kalması beklenir.
- **Ö1 (teslim sonrası, kullanıcının çıktısı) — beklentiyle birebir:** fiş **ÜRT-261201008** geçerli · tür / kaynak Üretim ·
  `receteTuketimi true` · eski ad 10002-Kesim · 2 satır: DENEME HAMMADDE Bej / ölçüsüz **−2** (reçete satırı `recete-mx4or9gt-be1k`) +
  Deneme Ürün Bordo Süet / 40 **+2**. Stok: Bej −2 → **−4**, Bordo Süet / 40 −2 → **0**; Siyah / 40 −4 ve renksiz 0 değişmedi. Cari
  DENEME USTA 0 / 0 satır, bu üretimin cari satırı yok (KESİMHANE). A: aşama Tamamlandı · stoğa eklendi true · bölüm tahakkuku **1**.
  B: teslim true · teslim zamanı 2026-12-01 20:17:09 UTC · sonuc {saglam 40:2} · fisNo 10002-Kesim. X değişmedi. Z: geçerli 1 · mamul +2
  · hammadde −2. Paket R 15 teslimi kabul etti (işaretli, üretim bağlı, reçete uyumlu).
- **Ö2 ilk deneme — YANLIŞ ÜRETİM (kullanıcı: "yanlış üretimi geri aldım"):** geri alma 10002 yerine önceki deneme üretimi **10001**'in
  kartında yapıldı. Sonuç: ÜRT-261201007 (10001'in geçerli teslimi; Bej −2, Bordo Süet +2) **İPTAL**, iki satırı da İPTAL olarak duruyor
  (fiş izi korunmuş); 10002'nin ÜRT-261201008'i **geçerli**, ataması teslimli, tahakkuk 1 — değişmedi. Stok Bej −2 / Bordo Süet −2
  sayıca Ö0'a eşit ama 007'nin iptalinden (10002'nin geri alması değil) → ölçüt SAĞLANMADI sayılmaz, geçersiz ölçüm. Cari 0, değişmedi.
  Durduruldu. **Yeni hedef (10002 doğru geri alındıktan sonra):** 007 de iptal kaldığı için Ö0 değil, Ö0 − 007'nin etkisi: Bej / ölçüsüz
  **0**, Bordo Süet / 40 **−4**, Siyah / 40 −4, renksiz 0; 008 İPTAL; tahakkuk 0; cari 0. 10001'in geri alması ayrıca 114 ile (10001)
  doğrulanır. `115-deneme-geri-alma-tani-salt-okur.sql` (fiş iptal sebebi / eden, atamalar, günlük) hazırlandı; kullanıcı açıklaması
  sonrası gerekmedi, yalnız gerekirse kullanılır.
- **Ö2 (10002 doğru geri alındıktan sonra, kullanıcının çıktısı) — düzeltilmiş hedefle birebir:** ÜRT-261201008 **duruyor, İPTAL**
  2026-12-01 20:19 UTC · sebep "Üretim teslimi geri alındı (10002 · Kesim)" · 2 satır, ikisi de iptal işaretli (Bej −2 reçete bağı korunmuş,
  Bordo Süet / 40 +2). Stok: Bej / ölçüsüz **0**, Bordo Süet / 40 **−4**, Siyah / 40 −4, renksiz 0 (= Ö0 − ÜRT-261201007'nin etkisi; 008'in
  net etkisi 0). Cari DENEME USTA 0 / 0 satır (üç ölçümde de 0). A: stoğa eklendi **false**, bölüm tahakkuku **0** (Ö0 ile aynı), aşama
  "Kesim" (Ö0 "Planlandı" — kural 5 kalıntısı). B: teslim **false**, teslim zamanı **yok**; personel DENEME USTA, miktar 2, bedenler 40:2,
  verildi true, verilen anahtar 1 → Ö0 ile aynı; `sonuc` {saglam 40:2} ve `fisNo` 10002-Kesim **kalıntı** (kural 5, canlıda doğrulandı).
  Z: geçerli 0 · iptal 1 · toplamlar 0. X: yeni dış hareket yok (yalnız 007'nin İPTAL'i, 10001'in geri alması).
  **Sonuç:** R15 + 1.744.90 ile teslim (reçete tüketimi + mamul girişi + KESİMHANE tahakkuku) ve geri alma (fiş / satır iptal izi, stok,
  tahakkuk, atama teslim durumu) koddan yazılan beklentiyle uyumlu. Açık: (1) kalıntı alanlar (`sonuc`, `fisNo`, aşama) — istemci
  düzeltmesi ayrı onay; (2) cari yolu (fasoncu) bu denemede ölçülmedi; (3) 10001'in geri alması `6-DENEME-10001` ile doğrulanabilir;
  (4) 10001 ve 10002 açık deneme üretimi olarak kaldı (iş personelde) — silme / bırakma ayrı karar.

## Ek A · 10001 doğrulaması ve Bordo Süet / 40 = −4 (1 Aralık, salt okur; düzeltme kaydı yok)

- `6-DENEME-10001` = 114 (takip '10001'). Beklenen (kural 5): ÜRT-261201007 İPTAL · sebep "Üretim teslimi geri alındı (10001 · Kesim)" · 2 satır
  iptal işaretli; 10001 ataması teslim false, teslim zamanı yok, `sonuc` / `fisNo` kalıntı; stoğa eklendi false; bölüm tahakkuku 0; aşama Kesim.
- `116-deneme-mamul-stok-hareket-salt-okur.sql`: Bordo Süet / 40 (vry-d173…) ve Siyah / 40 (vry-9bd0…) varyantlarının bütün hareketleri
  KİMLİKLE, geçerli birikimli toplam + stk_stok ile özet. Ön okuma (114 X bölümü, yalnız son 1 gün): ÜRT-261201001…008'in hepsi şimdi İPTAL;
  geçerli kalan tek Deneme Ürün hareketi SF-261201001 −4 (12:33 UTC) — hangi varyanta düştüğü 116 ile kesinleşir.

## Ek B · Fasoncu işçiliği: cariye yazılma ve geri alma (plan; canlı denemeyi kullanıcı yapar)

Kural 3 (015 `iscilikBolumu`): personelin alt tipi **Fasoncu** ise bölüm araması yapılmaz → KESİMHANE'ye bağlı Kesim'de bile işçilik
cariye **ALACAK** yazılır (ücret × sağlam adet, para birimi her zaman TRY — carinin para birimi değil), teslim fişinin (ÜRT) içinde.

1. **Fasoncu cari** — tip Personel, alt tip **Fasoncu**; Kesim'e bağlı personel varsa iş verme listesi YALNIZ bağlıları gösterir →
   carinin "Bağlı Prosesler"inde **Kesim** olmalı. Gerçek bir fasoncu yerine deneme carisi (ör. "DENEME FASON") önerilir: iptal edilen
   satırlar ekstrede görünmez ama tabloda iz olarak kalır.
2. **Yeni deneme üretimi** — Deneme Ürün · 1009 - Bordo Süet · 40:2, sipariş bağı / ambalaj yok. Takip kodu 10003 değilse bildirin
   (hazır dosya `8-FASON-10003` '10003' ile).
3. **Ö-plan** → **iş ver** (Kesim → fasoncu, verilen kutusuna dokunmadan) → **Ö0**: P "4 İŞÇİLİK · cari ALACAK 20 TRY → <fasoncu> (10 × 2)",
   "5 FİŞ · 1 ÜRT stok fişi (hammadde / mamul + işçilik …)"; K: fasoncunun Ö0 bakiyesi.
4. **Teslim al** (tamamı sağlam) → **Ö1**: 1 ÜRT fişi; D: Bej −2, Bordo Süet / 40 +2; **K: bu üretimin cari satırı — fiş = aynı ÜRT, yön
   Alacak, tutar 20 TRY, "Kesim işçilik ücreti — … · 2 adet × 10 ₺", geçerli; fasoncu Alacak +20**; A: bölüm tahakkuku **0** (fasoncu).
   Stok: Bej 0 → −2, Bordo Süet / 40 −4 → −2 (10002 Ö2 sonrası değerlerden; araya başka hareket girmezse).
5. **Geri al** — kartta takip kodunun **10003** olduğunu doğrulayarak → **Ö2**: ÜRT fişi İPTAL, 2 stok satırı + **cari satırı İPTAL olarak
   duruyor**; fasoncu bakiyesi Ö0 ile aynı; stok Bej 0, Bordo Süet / 40 −4; tahakkuk 0; atama teslim false (+ kural 5 kalıntıları).
   Teslim reddedilirse ya da geri alma hata verirse dur (Ö1 = Ö0 olmalı / yeniden deneme yok).

Kalıntı alan (`sonuc`, `fisNo`, aşama) düzeltmesi bu plandan ayrı.
- **Bordo Süet / 40 = −4 açıklaması (kullanıcının ekran görüntüsü, ürün kartı · Stok Hareketleri, 1 Aralık 23:23):** geçerli yalnız 2 fiş,
  Giriş +0 · Çıkış −8 · Net −8: **SF-261201001** (01.12 15:33 yerel = 12:33 UTC, Satış Fişi, Deneme Cari) **1009 - Bordo Süet / 40 −4**
  (br. 123 ₺, 492 ₺) ve **SF-261130001** (30.11 22:36, Satış Fişi, Deneme Cari) **1068 - Siyah / 40 −4**. Bordo Süet / 40'ın bütün üretim
  girişleri (ÜRT-261201001…008, 114 X) İPTAL → geçerli toplam = satış −4 → stk_stok −4; Siyah / 40 −4 = SF-261130001. Eksi stok bilinçli
  deneme satışından; kırpılmaz, düzeltme kaydı yok. (Ekran iptal satırları göstermez; iptal izi dahil tam liste 116 ile.)
- **10001 doğrulaması (`6-DENEME-10001`, kullanıcının çıktısı) — temiz:** üretim `uretim-mx4osjna-us86` · atama `atama-mx4uque2-1jhf` (DENEME
  USTA, 40:2) teslim **false**, teslim zamanı **yok**, verildi true, verilen anahtar 1; `sonuc` {saglam 40:2} + `fisNo` 10001-Kesim kalıntı
  (kural 5). Üç ÜRT fişinin hepsi **İPTAL olarak duruyor**, sebep hepsinde "Üretim teslimi geri alındı (10001 · Kesim)", her birinin 2 satırı
  iptal işaretli: 005 (oluşturma 12:42 → iptal 15:28), 006 (15:28 → 15:29), **007 (15:29 → 20:18 — yanlışlıkla yapılan geri alma)**.
  Stoğa eklendi false · bölüm tahakkuku 0 · aşama Kesim · cari 0. Z: fiş 3 (geçerli 0) · toplamlar 0. Sonuç: 10001'in geri alması da
  kurala uygun; yanlış kartta yapılmış olması dışında veri tutarlı (yalnız deneme ürününe etki, iz korunmuş).
- **Ek B · Ö0 (10003, kullanıcının çıktısı):** planla iki fark — üretim önceden açılmış, **1068 - Siyah · 40:5** (Bordo Süet 40:2 değil) ve iş
  Ö-plan alınmadan "Deneme Fason"a verilmiş (atama-mx55rdqs-zk4f, verilen DENEME HAMMADDE Standart / Standart 5). Fiş 0, eski iz yok. P:
  hammadde Standart / Standart −5 (satır `…6f5i`), Siyah / 40 +5, **işçilik "bölüm KESİMHANE tahakkuku 50" — fasoncu SAYILMIYOR** →
  teslim ALINMADI. Neden: canlıda Tanımlar'daki Fasoncu tipi "Tedarikçi gibi"; cari kaydının alt tipi kontrol ediliyor (117, salt okur).
- **117 sonucu:** Deneme Fason (`cari-mx55q862-abop`) tip Personel · alt tip **"Fasoncu1"** (≠ "Fasoncu" → kod fasoncu saymaz) · bağlı Kesim.
  Gerçek fasoncular ŞİTROBEL HAKAN ve MEKVAL SİNAN: alt tip Fasoncu, **tip Tedarikçi**, bağlı proses yok. Tanımlar cari tipleri: Diğer
  (Tedarikçi gibi), **Fasoncu (Tedarikçi gibi)**, Fasoncu1 (Personel gibi). **Bulgu:** üretim kartının iş verme listesi yalnız tip Personel /
  Her İkisi carileri gösterir (300 `personelListesi`) → bugünkü gerçek fasoncular normal prosese iş alamaz; fasoncu → cari işçilik yolunu
  canlıda kullanan cari yok. Düzeltme (kullanıcı): Deneme Fason alt tipini tam "Fasoncu" yap (tip Personel kalsın), 117 + Ö0 yeniden.
- **Ek B · Ö0 yenilendi (Deneme Fason: tip Tedarikçi, alt tip "Fasoncu" — 117):** P işçilik **"cari ALACAK 50 TRY → Deneme Fason (10 × 5)"**,
  fiş "1 ÜRT stok fişi (hammadde / mamul + işçilik)"; hammadde Standart / Standart −5 (satır `…6f5i`), Siyah / 40 +5. Başlangıç: renksiz 0,
  Bej 0, Bordo Süet / 40 −4, Siyah / 40 −4; Deneme Fason 0 / 0 satır; tahakkuk 0; fiş 0. Teslime onay verildi. **Yazılı Ö1 beklentisi:**
  1 ÜRT fişi; DENEME HAMMADDE renksiz / ölçüsüz −5 ("Standart" yer tutucu; aksi varyant çıkarsa ayrıca incelenir), Siyah / 40 −4 → +1;
  cari satırı aynı fiş, Alacak 50 TRY, geçerli; Deneme Fason Alacak 50; tahakkuk 0. Ö2: hepsi İPTAL izli, renksiz 0, Siyah / 40 −4, cari 0.
- **Ek B · Ö1 (teslim sonrası, kullanıcının çıktısı) — yazılı beklentiyle birebir:** fiş **ÜRT-261201009** geçerli · işaretli · eski ad 10003-Kesim ·
  2 stok satırı: DENEME HAMMADDE **renksiz / ölçüsüz −5** (reçete satırı `recete-mx4or9gt-6f5i`; "Standart" yer tutucu → renksiz varyant,
  beklendiği gibi) + Deneme Ürün **Siyah / 40 +5**; **cari satırı aynı fiş ÜRT-261201009 · Deneme Fason · Alacak 50 TRY · geçerli ·
  "Kesim işçilik ücreti — Deneme Ürün · 5 adet × 10 ₺"**. Stok: renksiz 0 → −5, Siyah / 40 −4 → +1; Bej 0, Bordo Süet −4 değişmedi.
  Deneme Fason: Alacak 0 → 50 (1 satır). Bölüm tahakkuku **0** (fasoncu). Atama teslim true 20:45:32 UTC, sonuc 40:5, fisNo 10003-Kesim.
  Aşama Tamamlandı, stoğa eklendi true. X değişmedi. R15 kabul etti.
- **Ek B · Ö2 (geri alma sonrası, kullanıcının çıktısı) — Ö0 ile birebir:** ÜRT-261201009 **duruyor, İPTAL** 2026-12-01 20:47 UTC · sebep "Üretim
  teslimi geri alındı (10003 · Kesim)" · 2 stok satırı iptal işaretli; **cari satırı (Deneme Fason, Alacak 50 TRY) İPTAL olarak duruyor**.
  Stok: renksiz / ölçüsüz **0**, Siyah / 40 **−4**, Bej 0, Bordo Süet / 40 −4 (= Ö0). Deneme Fason **Borç 0 · Alacak 0 · geçerli satır 0**
  (= Ö0). Tahakkuk 0 · stoğa eklendi false. Atama teslim false · teslim zamanı yok · personel / miktar / bedenler / verilen = Ö0; `sonuc` /
  `fisNo` / aşama "Kesim" kalıntısı (kural 5). Z: geçerli 0 · iptal 1 · cari satır 1 (geçerli 0). P yeniden Ö0'daki beklentiyi veriyor.
  **Ek B sonucu:** fasoncu işçiliği teslimde aynı ÜRT fişiyle cariye ALACAK yazılıyor, geri almada iptal izli olarak kalkıyor; bakiye
  Ö0'a dönüyor. Üç yol (stok, bölüm tahakkuku, cari) canlıda R15 + 1.744.90 ile doğrulandı.
  Açık kalanlar: kalıntı alan düzeltmesi (ayrı onay); gerçek fasoncuların Tedarikçi tipinde olup iş verme listesinde çıkmaması (bulgu);
  Tanımlar'daki kullanılmayan "Fasoncu1" tipi; açık deneme üretimleri 10001 / 10002 / 10003 ve Deneme Fason carisi (silme / bırakma kararı).

## Kapanış (1 Aralık) — canlı denemeler TAMAMLANDI

Kullanıcı kararı: canlı denemeler tamamlandı; deneme kayıtları (10001 / 10002 / 10003 üretimleri, Deneme Fason carisi, Tanımlar'daki
"Fasoncu1" tipi) şimdilik SİLİNMEZ. Sonuç: R15 + 1.744.90 ile teslim ve geri alma stok, bölüm tahakkuku ve fasoncu cari yollarında
koddan yazılan beklentiyle birebir; geri almada fiş / stok satırı / cari satırı iptal izli kalıyor.

Ayrı açık işler (bu belgenin kapsamı dışında, ayrı onayla):
- **AÇIK-5 · geri alma kalıntı alanları:** atamanın `sonuc`, `fisNo` alanları ve üretimin saklı `aşama`sı teslim öncesine dönmüyor
  (079-fisgerial yalnız `tamamlandiMi` / `tamamlanmaTarihi`). Stok / cari / fiş etkisi yok; hurdalı / tamirli teslim geri alınırsa Fire
  sekmesi geri alınmış hurdayı göstermeye devam edebilir. İstemci düzeltmesi.
- **AÇIK-6 · fasoncular iş verme listesinde yok:** gerçek fasoncular tip Tedarikçi (Tanımlar: Fasoncu = Tedarikçi gibi); üretim kartı yalnız
  Personel / Her İkisi listeliyor. Mevcut carilerin tipi DEĞİŞTİRİLMEZ (kullanıcı kararı); çözüm seçenekleri ayrı.
