# 230 — A4-1E: güvenli ücret önerisi doğrulama ve ücret yönetimi — ekran kapsamı ve kabul ölçütleri

1. sürüm, 13 Aralık 2026. **YALNIZ BELGE.** Ekran kodu yazılmadı; ücret taşıma yapılmadı; dilim 2'ye başlanmadı. Canlı, `main`,
`surum.json`, yayın kapsam dışı.

Dayanaklar: 229 (A4 kapsamı; 6. sürüm), `stok-v2/model2/A4-1-RAPOR.md` (dilim 1 sunucusu — **yerelde kabul edildi**, kullanıcı kararı
13 Aralık; kabul yalnız 1. dilimin sunucu işini kapsar, A4'ün tamamını değil), `M4-mali.sql` (işlev adları ve yükler buradan okundu),
224 / 226 (A2-E / A3-E ekran ilkeleri).

Kullanıcı yönergesi (13 Aralık; bu belgenin çerçevesi):
- "51 ücret adayını henüz onaylamak gerekmiyor. Önce güvenli doğrulama ekranı hazırlanmalı; toplu ve sessiz taşıma yapılmamalı."
- "'51 tek aday' eşlemeyi kolaylaştırır; ücret tutarlarının ve geçerlilik kapsamının doğru olduğunu tek başına kanıtlamaz." (2. tur)
- Çakışma çözüm kuralları (kabul turu): ücretli aday → tamamlama, ücretsiz aday → ücretsiz doğrulama yetkisi; **bu ekranda ayrıca ücret görme
  yetkisi**, "kullanıcı görmediği adayı onaylamasın"; yalnız teslim anındaki adaylardan seçim; sonradan pasife alınmış aday teslim anındaki
  sabitlenmiş değerleriyle; güncel tanım değişiklikleri eski tutarı değiştirmez; yeni ücret gerekiyorsa aday sessizce değiştirilmez, ayrı
  yetkili düzeltme yolu.
- "Yalnız güvenli ücret önerisi doğrulama ve ücret yönetimi ekran kapsamını belge olarak hazırla; ekran koduna, ücret taşımaya veya sonraki
  dilime başlama."

---

## 1. İlkeler

1. **Tek tek, görerek, gerekçeyle.** Her ücret kararı (öneri onayı, tanım, tamamlama, ücretsiz doğrulama, çakışma çözümü) TEK kayıt için,
   ayrı bir istekle, kullanıcının ekranda gördüğü değerler sunucuya aynen geri gönderilerek (yankı) ve gerekçeyle yazılır. Sunucu yankıyı
   yeniden hesaplanmış değerle karşılaştırır; tutmazsa M2422 (bayat ekran) — ekran yeniler, hiçbir şey yazılmaz.
2. **Toplu ya da sessiz yol yok.** "Tümünü seç", "hepsini onayla", "eşleşenleri uygula", arka planda kendiliğinden onay, sayfa açılınca
   yazma, onaydan sonra sıradakini otomatik onaylama YOK. Sunucuda da toplu yol yok (dilim 1). Ekran bunu taklit eden döngü kurmaz.
3. **Görmediğini onaylamaz.** Ücret değeri içeren her onay / seçim ekranı `ucret.gor` ister (kullanıcı kuralı çakışma için; bu belge aynı
   ilkeyi öneri onayı ve tanım değişikliğine de ÖNERİR — §7 Q1, Q2).
4. **Tutar sunucuda.** İstemci tutar göndermez (sunucu tanınmayan alanı M2420 ile reddeder); ekrandaki "adet × ücret" yalnız önizlemedir,
   görme yetkisi yoksa hiç gösterilmez.
5. **Geçmiş değişmez.** Hiçbir ekran işlemi teslimde sabitlenmiş kaydın tutarını değiştirmez; tanım değişikliği yalnız SONRAKİ teslimlere
   uygulanır — ekran bunu her yazma onayında açık metinle söyler.
6. **Kimlikle seçim, adla gösterim.** Ürün, proses / ara proses, kişi kimlikle seçilir; ekranda ad + kısa kimlik birlikte görünür (aynı adlı
   iki kayıt ayırt edilsin). Serbest metinle eşleme yok.
7. **Belirsiz sonuç.** Yanıt gelmezse ekran isteği ve yükü saklar, "Sonucu doğrula" ile AYNI istek kimliği ve AYNI yükü yeniden gönderir:
   sunucu ya ilk sonucu döndürür ya da bir kez yazar (istek defteri + danışma kilidi; A4-S4, S12, R5 ile ölçüldü). Yeni istek kimliğiyle
   yeniden deneme YOK. Çevrimdışı kilit (v1.557) ve yazma katmanı korumaları aynen geçerli; ücret yazmaları çevrimdışı kuyruğa alınmaz.
8. **Açık ret.** Her ret kodu ayrı, anlaşılır iletiye çevrilir (§5); ileti tutar taşımaz (sunucu da taşımaz — A4-D1).
9. **Eski kaynak alanlar.** Öneri onayı eski alanı (ürün kartı `prosesUcretleri`, `araProsesUcretleri`, `tanimlar.araProsesler[].ucret`)
   DEĞİŞTİRMEZ; eski alanların gizlenmesi / kapatılması dilim 7a'nın işi. Ekran, onaylanmış önerinin eski kaynağının hâlâ durduğunu gösterir.

## 2. Ekranlar (sıra: önce E1)

### E1 — Ücret önerisi doğrulama (güvenli; ÖNCE bu)
Sunucu: `stk2_ucret_tasima_onerileri()` (okuma, `ucret.gor`), `stk2_ucret_oneri_onayla({istek, oneri_anahtari, kapsam, urun_id?, adim_turu,
proses_id, birim_ucret, gerekce})` (yazma, `ucret.tanimla`).

**Liste**
- Satırlar sınıfa göre gruplu ve sayılı: `tek_aday` (onaylanabilir), `tek_aday_bicim`, `belirsiz`, `adaysiz`, `gecersiz_deger`,
  `tanim_var_ayni`, `tanim_var_farkli`. Varsayılan görünüm onaylanabilirleri gösterir; diğer gruplar açılabilir, gizlenmez.
- Her satırda: eski kaynak (hangi eski alan: ürün proses ücreti / ürüne özel ara ücret / ara proses tanım ücreti), ürün adı + kimlik,
  eski anahtar (ham ad ya da kimlik, olduğu gibi), eski değer (ham), önerilen hedef (kapsam, adım türü, proses / ara proses adı + kimlik),
  önerilen birim ücret, mevcut geçerli tanım (varsa, değeriyle).
- Sayfa başında kalıcı uyarı: "Tek aday eşlemeyi kolaylaştırır; ücretin tutarını ve hangi ürün / proses / kişi için geçerli olduğunu
  KANITLAMAZ. Her satırı ayrı ayrı doğrulayın." Kaç öneri olduğu sayı olarak gösterilir; ilerleme çubuğu / "kalan N" baskısı YOK.

**Tek satır doğrulama (yan panel / ayrı adım)**
- Gösterilen: yukarıdaki alanlar + eşlemenin nedeni (ör. "proses adı tam eşit, aynı adda ara proses yok"), aynı ürünün diğer önerileri,
  aynı proses kimliğinin başka ürünlerdeki tanımları (bağlam), öncelik açıklaması ("ürüne özel + kişisiz → 2. basamak; bu ürün ve proses
  için kişiye özel tanım varsa o önce gelir").
- Kullanıcının açıkça doğrulayacağı üç soru (her biri ayrı işaret; işaretlenmeden onay düğmesi kapalı): (1) tutar doğru mu, (2) bu ürün ve
  bu proses / ara proses için mi, (3) kişiden bağımsız mı (kişiye özelse öneri onaylanmaz; elle E2'de kişiye özel tanım). İşaretler sunucuya
  gitmez; ekran düzeyi güvencedir.
- Gerekçe zorunlu (boş / yalnız boşluk → düğme kapalı; sunucu da M2424).
- Onay metni: "Bu ücret, bu ürün için bu prosese, kişiden bağımsız, bundan SONRAKİ teslimlerde geçerli tanım olarak kaydedilecek. Geçmiş
  teslimler değişmez. Eski kaynak alan yerinde kalır."
- Yazma: ekranın gördüğü kapsam / ürün / adım türü / proses / birim ücret aynen yankı. Başarı → liste SUNUCUDAN yeniden okunur (yerel
  değişiklik yok); kullanıcı başka satırı kendisi seçer.
- Onaylanamaz sınıflar: düğme yok, neden ve yol gösterilir — `tek_aday_bicim` (biçim farkı; bu dilimde onaylanamaz, karar ayrı),
  `belirsiz` / `adaysiz` / `gecersiz_deger` (E2'de elle kimlikli tanım), `tanim_var_ayni` (bilgi: zaten aynı), `tanim_var_farkli` (fark
  gösterilir; değişiklik yalnız E2'de, gerekçeyle).

### E2 — Ücret tanımları
Sunucu: `stk2_ucret_tanimlari(p_gecmis)` (okuma, `ucret.gor`), `stk2_ucret_tanimla(...)` (ücretli → `tanimla`, ücretsiz → `ucretsiz_dogrula`),
`stk2_ucret_tanim_kaldir({istek, tanim_id, gerekce})`.
- Liste: geçerli tanımlar; "geçmişi göster" ile geçersiz kılınanlar, `onceki_id` zinciri (eski → yeni), gerekçe, tarih. Süzgeç: adım türü,
  proses, ürün, kişi, durum, öneriden doğan (kaynak işaretli).
- Yeni tanım: kimlikli seçiciler (kapsam genel / ürün; ürün; adım türü proses / ara proses; proses; kişi isteğe bağlı), durum ücretli
  (birim ücret) / ücretsiz (gerekçe zorunlu, ayrı yetki). Aynı anahtarda geçerli tanım varsa ekran "Değiştir" yoluna yönlendirir.
- Değiştir: ekranın gördüğü geçerli tanım `onceki_id` olarak gider, gerekçe zorunlu; bayatsa M2422 → yenile. Onay metni: "Yeni ücret yalnız
  SONRAKİ teslimlere uygulanır; teslim edilmiş ve çakışmalı kayıtların adayları değişmez."
- Kaldır: gerekçe zorunlu; aynı metin.
- Öncelik önizlemesi: seçilen ürün + proses + kişi için hangi basamağın karar vereceği (ürün + kişi → ürün → genel + kişi → genel).

### E3 — Ücreti açık teslimler (tanımsız ve çakışmalı)
Sunucu: `stk2_iscilik_kayitlari(p_durum, p_uretim, p_iptal)`, `stk2_iscilik_tamamla({istek, kayit_id, birim_ucret, gerekce})`,
`stk2_iscilik_ucretsiz_dogrula({istek, kayit_id, gerekce})`, `stk2_iscilik_cakisma_coz({istek, kayit_id, tanim_id, birim_ucret?, gerekce})`.

**Tanımsız sekmesi** — tamir ve tanımsız proses teslimleri.
- Satır: üretim, adım (proses adı), usta, adet, teslim zamanı, tamir / telafi işareti. Ücret sütunları yalnız `gor` ile.
- "Ücret yaz" (`tamamla`): birim ücret girişi + gerekçe; önizleme tutarı yalnız `gor` varsa. "Ücretsiz doğrula" (`ucretsiz_dogrula`):
  gerekçe. Her ikisi tek kayıt; çoklu seçim YOK.

**Çakışmalı sekmesi** — yalnız `ucret.gor` VE (`tamamla` ya da `ucretsiz_dogrula`) olan kullanıcıya açılır (kullanıcı kuralı).
- Satır: teslim bilgisi + basamak + "hakedişe giremez" işareti.
- Çözüm paneli: adaylar TESLİM ANINDAKİ değerleriyle (`cakisma_adaylar`: tanım kimliği, durum, birim ücret) — her adayın yanında
  "şu an geçerli / sonradan kaldırıldı / sonradan değişti (yeni değer: …)" bilgisi (E2 geçmişinden), ama seçim teslim anındaki değerle.
- Tek seçim (radyo). Ücretli aday: birim ücret yankısı ekranın GÖSTERDİĞİ teslim anı değeridir, kullanıcı yazmaz; ücretsiz aday: ücret
  alanı gönderilmez. Kullanıcının yetkisi seçilen aday türüne uymuyorsa o aday seçilemez (gerekçesiyle gri).
- "Adaylardan hiçbiri doğru değil" düğmesi YOK yazma yapan; yerine bilgi: "Yeni ücret gerekiyorsa aday değiştirilmez; ayrı, yetkili düzeltme
  yolu kullanılır (henüz yok — dilim 4). Kayıt çakışmalı kalır ve hakedişe giremez."
- Eşzamanlılık: başka biri önce çözdüyse sunucu M2423 "zaten çözülmüş … ekranı yenileyin" döner (A4-R1–R3) → ekran kaydı yeniden okur ve
  sonucu gösterir; kullanıcının seçimi sessizce yeniden gönderilmez.

### E4 — İşçilik kayıtları (salt okur)
- Süzgeç: durum (sabit / ücretsiz / tanımsız / çakışmalı), üretim, iptal dahil.
- Sütunlar yetkiye göre (`kayitlari` sunucuda zaten süzer): `gor` yoksa tanım / basamak / ücret / tutar / adaylar boş gelir; ekran bu
  sütunları hiç çizmez (boş sütun "veri yok" sanılmasın).
- Her satırda "hakedişe uygun" göstergesi (`hakedise_uygun`): yalnız iptalsiz `sabit` evet. Dilim 2'nin hakediş taslağı aynı kuralı
  kullanacak (zorunlu ölçüt) — ekran bunu kural olarak açıklar.
- Kayıt ayrıntısı: kaynak (tanım / tamamlama / ücretsiz tanım / ücretsiz doğrulama / çakışma çözümü), değişiklik geçmişi (eski → yeni,
  gerekçe, zaman). **Geçmişi okuyan sunucu işlevi yok** (§4 S-1E-1).

## 3. Yetki özeti (sunucudan okundu)

| İşlem | Sunucu yetkisi | Ekranın ek şartı |
|---|---|---|
| Öneri listesi | `ucret.gor` | — |
| Öneri onayı | `ucret.tanimla` | `gor` (listeyi görmeden onay olmaz) — sunucuda da şart olsun mu: Q1 |
| Tanım listesi / geçmiş | `ucret.gor` | — |
| Ücretli tanım yaz / değiştir / kaldır | `ucret.tanimla` | `gor` (değiştirmek için mevcut tanımı görmek gerekir) — sunucuda: Q2 |
| Ücretsiz tanım yaz / kaldır | `ucret.ucretsiz_dogrula` | `gor` (aynı) — Q2 |
| Tanımsız teslime ücret yaz | `ucret.tamamla` | — (ücreti kendisi girer) |
| Tanımsız teslimi ücretsiz doğrula | `ucret.ucretsiz_dogrula` | — |
| Çakışma çözümü | `gor` + (ücretli aday `tamamla` / ücretsiz aday `ucretsiz_dogrula`) | — (sunucuda uygulandı, A4-S8) |
| İşçilik kayıtları | `gor` / `tamamla` / `ucretsiz_dogrula` | ücret sütunları yalnız `gor` |

Teslim alan (`uretim.teslim_al`) ve üretim yetkilisi bu ekranların hiçbirini açamaz (A4-Y5, S8).

## 4. Ekrandan ÖNCE kapanması gereken sunucu açıkları (kod yok; karar / onay sonrası)

| # | Açık | Neden | Öneri |
|---|---|---|---|
| S-1E-1 | İşçilik izi (`stk2_iscilik_iz`: eski / yeni değer, gerekçe, zaman) okunamıyor — tablo uygulama rollerine kapalı, okuyan işlev yok. | "Eski/yeni değer geçmişi" yazılıyor ama ekranda gösterilemiyor. | `stk2_iscilik_gecmisi(kayit_id)` — `gor` ile; `yapan` kimliği K-A4-5 / dilim 6 kuralıyla (ad yok, yetkiye göre). |
| S-1E-2 | Öneri onayı `gor` istemiyor (§3, Q1). | "Görmediğini onaylamasın" ilkesi; bugün `tanimla`-yalnız kullanıcı yankı değerlerini bilirse onaylayabilir. | Onaya `gor` şartı (tek satır). |
| S-1E-3 | Tanım yazma / kaldırma `gor` istemiyor (§3, Q2). | Değiştirme `onceki_id` ister; `gor`'suz kullanıcı mevcut tanımı göremez. | Yazma işlevlerine `gor` şartı ya da yalnız ekran şartı (karar). |
| S-1E-4 | Ekran adları: kayıtta ürün / proses / personel kimliği var, ad yok. | Ad, mevcut istemci verisinden (ürünler, Tanımlar, cariler) çözülür; sunucuya ad için yeni okuma gerekmez. | Ekran düzeyi; kimlik çözülemezse "bilinmeyen kimlik" + kimlik gösterilir, gizlenmez. |

## 5. İleti eşlemesi (sunucu kodları; ileti tutar içermez)

| Kod | Ekran iletisi (öz) | Ekran davranışı |
|---|---|---|
| 42501 | Bu işlem için yetkiniz yok (gereken yetki adıyla) | Düğme baştan gizli / gri olmalı; gelirse ileti |
| M2420 | Geçersiz alan / değer; aday dışı tanım; onaylanamaz öneri sınıfı | Alanı işaretle; yazma yok |
| M2421 | Tanım yok / geçersiz | Listeyi yenile |
| M2422 | Ekran bayat (değer / tanım / öneri değişmiş) | Satırı sunucudan yeniden oku, kullanıcı yeniden görsün; otomatik yeniden gönderim YOK |
| M2423 | Kayıt durumu uygun değil (zaten çözüldü / tamamlandı / iptal) | Kaydı yeniden oku, güncel durumu göster |
| M2424 | Gerekçe zorunlu | Gerekçe alanı |
| M2425 | Doğrudan yazma / değişmezlik | Teknik hata olarak bildir (ekran yolunda beklenmez) |
| M2426 | Aynı istek farklı içerikle | Ekran hatası: istek kimliği yeniden kullanılmış — yeni istek yalnız kullanıcı yeni işlem başlatınca |

## 6. Kabul ölçütleri (A4-1E)

1. E1'de toplu onay, çoklu seçim, otomatik sıradaki, açılışta yazma YOK — DOM ve ağ izinde ölçülür (tek onay = tek RPC).
2. E1'de onay düğmesi: üç doğrulama işareti + gerekçe olmadan kapalı; yalnız `tek_aday` satırında var.
3. E1 yankısı: sunucu tarafında değer değiştirilince (ör. eski ürün ücreti başka cihazdan değişti) onay M2422 alır, ekran yeniler, hiçbir şey
   yazılmaz; kullanıcı yeni değeri görmeden yeniden gönderemez.
4. Yanıt kaybı: her yazma ekranında bağlantı kesilip "Sonucu doğrula" ile AYNI istek gönderilir — tek tanım / tek çözüm / tek iz.
5. İki cihaz: aynı öneriyi iki cihaz onaylar → biri tanım yazar, diğeri açık ret (M2422) ve güncel durumu görür; aynı çakışmayı iki cihaz
   çözer → biri yazar, diğeri M2423 ve güncel sonuç (sunucuda A4-R1–R3 ölçüldü; ekranda tekrar ölçülür).
6. Yetki: dar yetkili gerçek oturumlarla (teslim, üretim, tanımlayıcı, ücretsiz doğrulayıcı, tamamlayıcı, görücü ve görme + tamamla /
   ücretsiz doğrula birleşimleri) her ekranın açılıp açılmadığı ve hangi sütunları çizdiği; `gor`'suz kullanıcıda ağ yanıtında da ücret yok.
7. Çakışma ekranı: adaylar teslim anındaki değerle; aday sonradan değişmişse yeni değer yalnız bilgi olarak, seçim eski değerle; yeni ücret
   giriş alanı YOK.
8. Geçmiş: her yazma sonrası E4 ayrıntısında eski / yeni değer, gerekçe, zaman görünür (S-1E-1'e bağlı).
9. Tanım değişikliği / kaldırma sonrası teslim edilmiş kayıtların tutarı ve çakışmalı kayıtların aday değerleri değişmez — ekranda ve
   sunucuda ölçülür.
10. Hiçbir ekran eski kaynak alanı (ürün kartı / Tanımlar ücretleri) değiştirmez; 485 istemcisinin bu alanları yazan ekranları bu işin
    kapsamında değildir (dilim 7a).
11. Çevrimdışı: ekranlar yazma düğmelerini kilitler (v1.557); bekleyen yazma defterine ücret yazması düşmez.
12. A1–A4 sunucu takımları ve mevcut tarayıcı senaryoları AYNI.

## 7. Karar gereken sorular

- **Q1** Öneri onayı sunucuda da `ucret.gor` istesin mi (S-1E-2)? Önerim: evet — "görmediğini onaylamasın" ilkesiyle aynı; tek satır.
- **Q2** Tanım yazma / değiştirme / kaldırma sunucuda `gor` istesin mi, yoksa yalnız ekran şartı mı (S-1E-3)? Önerim: sunucuda da.
- **Q3** `tek_aday_bicim` (yalnız boşluk / büyük-küçük harf farkı) E1'de onaylanabilir mi? Bugün onaylanamaz (benim seçimim, A4-1-RAPOR
  seçim 8). Karar verilene kadar E1 bunları "elle E2'de tanımla" yoluna gösterir.
- **Q4** E1'deki üç doğrulama işareti yeterli mi, yoksa ikinci kişi onayı (dört göz) istensin mi? Önerim: bu dilimde tek kişi + gerekçe;
  tanım yalnız sonraki teslimleri etkiler ve hakediş taslağı → onay dilim 2'de ayrı adımdır (229 A4-4).

## 8. Kapsam dışı

- Ekran kodu, istemci sürümü, ücret taşıma / öneri onaylarının fiilen yapılması (51 aday — kullanıcı onaylayacak, ekran hazır olduktan sonra).
- Hakediş, cari, mali fiş (dilim 2–3); yeni ücret gerektiren çakışmalı / sabit kaydın düzeltme yolu (dilim 4); `olusturan` / iz adlarının
  gösterimi kuralı (dilim 6); eski ücret alanlarının gizlenmesi ve 485 ekranlarının ücret alanları (dilim 7a–7c); G2 açık eski üretim listesi
  ekranı.
- Canlı kurulum, `main`, `surum.json`, yayın.
