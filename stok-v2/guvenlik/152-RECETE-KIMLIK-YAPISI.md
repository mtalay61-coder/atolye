# 152 — Reçete satırının kimlik yapısı: yayındaki biçim, ad değişikliği (4 Aralık)

Kapsam değişikliği (kullanıcı, 4 Aralık): siparişte ambalaj dışındaki reçete değişikliği İPTAL. Siparişe özel reçete / sabitleme
(145–151, dal `claude/siparis-recetesi-asama1`) ilerletilmez; dallar silinmez, birleştirilmez. Ambalaj seçimi (Kutu, Pelur, Koli
sipariş genelinde, kalemde farklılaştırılabilir) sürer; öteki hammaddeler standart reçeteden.

Bu belge yalnız İNCELEMEDİR. İncelenen kod: `main` = yayındaki istemci 1.744.114 + sunucu Paket R 17 (yerel şablon `b12_vosyr17`).
Reçete silme, yeniden girdirme ya da otomatik kimlik doldurma YOK. Canlı veri, `main`, `surum.json`, yayın değişmedi.

## 1. Canlı salt okur bulgusu (kullanıcı, 4 Aralık)

Reçetesi dolu etkin ürün: 26160 D, 147 satır. Mamul tarafında (satır kimliği, mamul rengi, bedene özel mamul beden kimliği) eksik
yok. Hammadde tarafında 60 satırda renk kimliği, 27 satırda ölçü kimliği boş. Bu 87 satırın HEPSİ hammadde kimliği + mevcut
renk / ölçü kimlikleriyle tek etkin stok varyantına çıkıyor; eşleşmeyen ya da belirsiz yok. → Bunlar bozuk değil, gerçek renksiz /
ölçüsüz varyantı gösteren satırlar.

**148 düzeltmesi:** 148 v2 bu satırları `SATIR_RENK_KIMLIKSIZ` / `SATIR_OLCU_KIMLIKSIZ` (engelleyici) saydı. Bu, yeni çekirdeğin
(146, O18) "açık işaret yoksa kimliksiz" kuralına göreydi; yayındaki biçimde aynı satırlar GEÇERLİDİR (§2, A sınıfı). 148'in o iki
sayısı "bozuk reçete" diye okunmamalı.

## 2. Yayındaki biçim: renksiz / ölçüsüz satır nasıl temsil ediliyor

Hammadde alanı (renk ↔ `renkId`, beden ↔ `olcuId`) için yayındaki kural (istemci `stokV2YerTutucuMu`, sunucu `stk_yer_tutucu_mu`
— ikisi aynı: ad boş ya da büyük/küçük harf ve boşluk farkı gözetmeden "standart"):

| Sınıf | Ad | Kimlik | Yayındaki anlamı | Tüketim nereye düşer |
|---|---|---|---|---|
| **A** | yer tutucu ("Standart" / boş) | yok | **renksiz / ölçüsüz** — geçerli, bugünkü biçim | `renk_id` / `olcu_id` NULL varyant |
| **B** | yer tutucu | dolu (adı "Standart" olan gerçek kaydın kimliği) | eski bağ; sunucu kimliği YOK SAYAR | yine NULL varyant (kayda bağlı varyanta DEĞİL) |
| **C** | gerçek ad | dolu | kimlikli satır; ad–kimlik uyumu denetlenir | o kayda bağlı varyant |
| **D** | gerçek ad | yok | eski satır; sunucu adı hammaddenin varyantlarında tek kayda çözer | adla bulunan varyant |
| **E** | — | `renkYok` / `olcuYok` true | YALNIZ 146 çekirdeğinde (dal); yayındaki istemci yazmaz, sunucu tanımaz | — |

26160 D'nin 87 satırının A sınıfı olması beklenir (kullanıcının "NULL renk / ölçü ile tek etkin varyant" eşleşmesi A ile birebir uyumlu); adlarının yer tutucu olduğu 153 satır 1–2 ile doğrulanır.

**Yeni çekirdeğin şartı ile mevcut biçim AYRIDIR:** 146'nın "ad hiçbir şey ifade etmez, renksiz yalnız `renkYok: true`" kuralı
yayındaki veri modelinin kuralı DEĞİLDİR; yalnız dalda, siparişe özel reçete için kurulmuştu (artık ilerletilmiyor). Yayındaki
istemci ve sunucuda A sınıfı tam ve tutarlı bir temsil: kayıtta, onayda, teslimde ve tüketimde aynı sonuca çıkıyor (§3–4). O18'in
korktuğu ayrım (gerçek renksiz ↔ kimliği unutulmuş renk) yayındaki biçimde AD ile yapılır: A (yer tutucu ad) = renksiz;
D (gerçek ad, kimlik yok) = kimliği eksik. Bu ayrımı bozan tek durum §5'teki "adı Standart olan gerçek kayıt"tır.
İleride açık işaret istenirse mevcut A satırları ona ÇEVRİLMEZ (otomatik kimlik/işaret yazma yok); iki biçim yan yana okunur:
`renkYok: true` ya da (yer tutucu ad + kimlik yok) = renksiz.

## 3. İstemci (1.744.114) nasıl yazıyor / okuyor

- **Seçici** (`160 ReceteRenkArama`): seçenekler hammadde kartının varyant adlarından; renksiz varyant "Standart" adıyla gelir (aramada
  "renksiz" yazınca da çıkar). Aynı adda birden çok ETKİN kayıt varsa kayıt ayrı seçenek olur ve kimliği satıra yazılır.
- **Kayıt** (`045 receteKimlikleriniYaz`, `100 saveStok`): yalnız YENİ / DEĞİŞEN satırın değişen tarafına kimlik yazılır; değişmeyen satıra
  dokunulmaz (mevcut veri doldurulmaz). **Yer tutucu adlı alana kimlik yazılmaz** (ad aramasıyla Tanımlar'daki "Standart" kaydına
  BAĞLANMAZ); yalnız adı başka kayda çıkan çelişkili kimlik silinir (1.744.98). Gerçek adda kimlik: kullanıcı seçimi → satırdaki uyumlu
  kimlik → hammaddenin o adla tek varyant kaydı → Tanımlar'da tek etkin kayıt; birden çoksa kullanıcıya sorulur; bulunamazsa boş (D).
- **Onay** (`055 receteEksikleri`): kimlik istemez; A satırı onayı engellemez.
- **Teslim / ara proses tüketimi** (`079`, `080`): satırın adlarını (`renk`, `beden`) ve reçete bağını (`receteSatirId`, `receteUrunId`,
  `receteMiktar`, `receteProses`) gönderir; renk / ölçü kimliğini köprü (`038 stokV2SatirKimligi`) çözer — yer tutucu ad → kimlik NULL.
- **Kart görünümü**: renksiz satır "Renksiz" etiketiyle; gerçek "Standart" kaydına bağlı varyant ayrı gösterilir (1.744.76).

## 4. Sunucu (Paket R 17) nasıl kaydediyor / tüketiyor — yerel sınama

`test/inceleme/recete-kimlik-yapisi-sina.sh` → `test/inceleme/sonuc-recete-kimlik/sunucu.txt` (şablon `b12_vosyr17`, oturum açmış
kullanıcı, `rct_recete_koru` + `fis_kes` gerçek yolları):

| # | Durum | Sonuç |
|---|---|---|
| A1–A2 | "Standart" ve boş adlı, kimliksiz satırlar kaydedilir | KABUL; sunucu kimlik YAZMAZ, satır aynen kalır |
| B1 | Bu satırlarla teslim | KABUL; tüketim renksiz/ölçüsüz varyanta (`v-sun-0`) |
| B2 | Yük gerçek "Standart" kaydının kimliğini taşısa da | KABUL; yine renksiz varyant (kimlik yok sayılır) |
| B3 | B sınıfı satır, hammaddenin stoğu "Standart" KAYDINA bağlı varyantta | KABUL ama tüketim **yeni açılan** renksiz varyanta (−2); kayda bağlı varyant dokunulmaz → stok iki varyanta bölünür |

Kayıtta (`rct_satir_denetle`): yer tutucu adlı alan "renksizdir, kimlik ne taşırsa taşısın doğrulanmaz, değiştirilmez". Gerçek adda
verilen kimlik ad–kimlik uyumuyla denetlenir (KR081 / KR084 / KR082); kimliği boş gerçek ad (D) reddedilmez.
Tüketimde (`rct_varyant_coz`): hedef varyant REÇETEDEN çözülür; yer tutucu alanın kimliği yok sayılır → `stk_varyant_coz_k`.

## 5. Ad değişikliğinde bağ korunuyor mu

| Değişen | Yol | Kimlikli satır (C) | Renksiz satır (A) |
|---|---|---|---|
| Hammadde rengi kaydının adı | sunucu `tanim_renk_ad_degistir` (istemci yalnız bunu kullanır; işlev yoksa ad değiştirmeyi durdurur) | korunur: ad yeni ada çevrilir, kimlik aynı; damgası başka renk olan satıra dokunulmaz | etkilenmez — **adı "Standart" olan gerçek bir renk kaydı yoksa** |
| Mamul rengi kaydının adı | aynı işlev (`mamulRenk` / `mamulRenkId`) | korunur | — |
| Ölçü kaydının adı | yalnız istemci (`082 olcuAdDegistir`), sunucu işlevi YOK | `olcuId` korunur, ad tüm kayıtlarda çevrilir | etkilenmez — adı "Standart" olan ölçü kaydı yoksa |
| Hammadde ürününün adı | ürün kartı | bağ `hammaddeUrunId` ile; etkilenmez | etkilenmez |

**Bulgu 1 — adı "Standart" olan gerçek renk kaydı yeniden adlandırılırsa renksiz satırlar ona bağlanır** (sınama C, D):
- C1–C2: kayıt "Standart" → "Naturel" yapılınca kimliksiz "Standart" satırı (A) "Naturel" olur ve o kaydın kimliği YAZILIR. Boş adlı
  satır (`stk_nrm('')` NULL) etkilenmez. Aynı eşleşme sipariş kalemi, üretim, stok rezervasyonu ve koli için de çalışır (ad eşleşmesi,
  kimlik şartı yok).
- C3: istemci yeni reçeteyle teslim edince tüketim hammaddede **yeni "Naturel" varyantı** açar (−2); renksiz varyantın stoğu orada kalır.
- C4: açık kalmış eski ekran KR083 ile reddedilir.
- D1: ad değişikliğinden SONRA "Standart" adıyla yazılan renksiz hammadde rezervasyonu tetikleyici (`tanim_ad_guncel`) tarafından
  **"Naturel"e çevrilir** — eski ad kalıcı olarak o kayda yönlendirilir (sipariş kalemi, üretim, rezervasyon, koli tabloları). Reçete
  tablosunda bu tetikleyici yok (D2: yeni satır "Standart" kalır).
- D3: sonra başka bir renge "Standart" adı verilmek istenirse KR026.
Canlıda adı "Standart" olan bir renk kaydı VAR (148: eski ürünlerin reçetesi `renk-mwbwi57k-hftl` kimliğini taşıyor). Bugün hiçbir şey
olmadı; risk, bu kaydın adı değiştirildiği anda doğar. Önlem önerisi (uygulanmadı, ayrı onay): `tanim_renk_ad_degistir` yer tutucu
ADLI bir kaydın adının değiştirilmesini reddetsin ya da yer tutucu adla eşleştirme yapmasın; istemci Tanımlar'da bu kaydın adını
düzenlemeye kapatsın.

**Bulgu 2 — B sınıfı ve "Standart" kaydına bağlı varyant** (sınama B3): stoğu gerçek "Standart" kaydına bağlı varyantta duran bir
hammaddede reçete tüketimi o varyanttan değil yeni açılan renksiz varyanttan düşer. 26160 D'yi etkilemez (A sınıfı, varyant NULL);
canlıda böyle varyant olup olmadığını 153 satır 5 gösterir.

**Bulgu 3 — ölçü adı değişikliği sunucuda tek işlem değil** (kod okuması, sınanmadı): `082 olcuAdDegistir` bu cihazın belleğinden 5–6
ayrı yazma yapar (renk için B1'de giderilen sorunun ölçüdeki eşi) ve adı tür ayırmadan eşleştirir: aynı adda Beden ve Boyut kaydı varsa
ikisinin satırları birlikte çevrilir, öbür kaydın `olcuId`'si eski adla çelişkiye düşer (tüketimde KR081). 153 satır 4 ve 11 canlıda
böyle kayıt olup olmadığını sayar.

**Bulgu 4 — ürün adı** (kod okuması): reçetedeki `hammaddeAd` ürün adıyla güncellenmez; yalnız görünen ad / ileti metni eskir, bağ ve
tüketim etkilenmez.

## 6. Salt okur sorgu 153

`stok-v2/guvenlik/153-recete-kimlik-yapisi-salt-okur.sql` — yalnız SELECT; LF ve CRLF ile yerelde sınandı
(`test/inceleme/sonuc-recete-kimlik/153-yerel.txt`; kurulan 5 satır A2 B1 C1 D1 / ölçü A3 C1 D1 doğru sayıldı). Döndürdüğü:
1–2 etkin ürünlerde renk / ölçü sınıfları (A–E) · 3–4 yer tutucu ADLI renk / ölçü kayıtları · 5 bunlara bağlı varyant ve bakiye ·
6–10 o renk kaydının adı değişirse sürüklenecek reçete (hammadde / mamul), sipariş kalemi, üretim, rezervasyon sayısı · 11 aynı adlı
birden çok ölçü kaydı. Çıktıda ürün / kayıt adları olabilir; depoya konmaz.

## 7. Açık kararlar (kullanıcının)

1. Bulgu 1 önlemi (sunucu + Tanımlar ekranı) yapılsın mı? Yapılana kadar Tanımlar'daki "Standart" renk kaydının adı değiştirilmemeli.
2. B sınıfı / "Standart" kaydına bağlı varyant (153 satır 5 doluysa) nasıl ele alınsın — ayrı inceleme.
3. Ölçü adı değişikliğinin sunucuya taşınması (B1'in ölçü eşi) — ayrı iş.
4. Ambalaj seçimi işi bu yapı üzerine kurulacak: Kutu / Pelur / Koli satırları da A–D sınıflarıyla okunur; açık işaret (E) şartı yok.
