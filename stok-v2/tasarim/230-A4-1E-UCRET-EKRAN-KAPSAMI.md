# 230 — A4-1E: güvenli ücret önerisi doğrulama ve ücret yönetimi — ekran kapsamı ve kabul ölçütleri

5. sürüm, 14 Aralık 2026 — **E2–E4 YEREL KABUL KAYDI (ölçülen kapsam) + son sınırlı tamamlama** (§6b işaretleri, §6c kabul kaydı;
istemci 1.744.914 YEREL). Kullanıcı (14 Aralık): "Rapora göre E2–E4'ün temel işlevleri ve güvenlik ölçütleri yerel kabul için uygun. Ancak
230'daki eksikler kapanmış gösterilmemeli. E2–E4'ün ölçülen kapsamını yerelde kabul kaydına al. Son bir sınırlı tamamlama yap: E2'ye ürün,
proses, kişi ve geçerlilik süzgeçlerini ekle. Çakışma panelinde teslim anındaki değer ile adayın bugünkü durumunu açıkça ayır. E3/E4'te tamir ve
telafi işaretlerini göster; E4 üretim/iptal süzgeçlerini ve yetkisiz adayın seçilememesini hedefli sına. Yetki düzenleyicisinde Üretim ve Cari
görüntüleme gerekliliğini açıkla. Ortak belirsiz işlem kaydı kullanılabilir; çözülmeden başka yazma bu kaydı ezemesin. […] Geçmişte eşit
zamanlı olayların sırası da yalnız gösterim kuralı olarak belgelenmeli; gerçek işlem sırasını değiştirdiği izlenimi verilmemeli." — 51 aday
TAŞINMADI; dilim 2 yalnız kapsam belgesi (231, kod yok); canlı SQL, `main`, `surum.json`, yayın YOK.

4. sürüm, 14 Aralık 2026 — **E2–E4 YEREL UYGULAMASI** (§2 "E2–E4 uygulama notu", §3 / §3a güncellendi, §6 "E2–E4 ölçümü" ve §6b
karşılaştırma tablosu). Kullanıcı (14 Aralık): "İşçilik listesinde ücret görme + Üretim ve Cari görüntüleme yetkilerini sunucuda birlikte
denetle. Yetkisiz belge ve kişi bilgilerini de döndürme; yalnız tutarı gizlemekle yetinme. Ücretli tanımı kaldırmak için tanımlama, ücretsiz
tanımı kaldırmak için ücretsiz doğrulama yetkisi iste; ikisinde de ücret görme şart olsun. Kaldırma gerekçeli pasifleştirme olsun, geçmiş
teslim ücretlerini değiştirmesin. Sınırlı ad okuma yollarıyla E2–E4'ü uygula." — istemci 1.744.913 YEREL; 51 aday TAŞINMADI; dilim 2, canlı
SQL, `main`, `surum.json`, yayın YOK. E2–E4 **kabul edilmedi** (kabul kullanıcının kararı).

3. sürüm, 14 Aralık 2026 — **E1 kapanışı** (§3, §3a, §6 "E1 kapanış ölçümü", §6a kabul kaydı): ücret anahtarları yetki düzenleyicisinde;
geçmiş okuma belge türü bazında; E1 çevrimdışı davranışı ölçüldü. Kullanıcı (14 Aralık): "Yetki düzenleyicisini ayrıca karara bırakmaya gerek
yok; Yönetici dışındaki kullanıcıların bu izinleri yönetebilmesi kapsamın parçası."

2. sürüm, 13 Aralık 2026 (1. sürüm aynı gün: yalnız belge). **2. sürümde:** Q1–Q4 kullanıcı kararları işlendi (§7); sunucu açıkları
S-1E-1..4 YERELDE kapatıldı (§4); **yalnız E1** yerelde uygulandı ve sınandı (§2 E1 "Uygulama notu", §6). E2–E4 YAZILMADI; ücret taşıma
yapılmadı (51 aday onaylanmadı); dilim 2'ye başlanmadı. Canlı, `main`, `surum.json`, yayın kapsam dışı.

> **Temel ilke (kullanıcı, 2. sürüm):** "Üç doğrulama kutusu tek başına güvence değil; esas güvence görülen kaydın sunucuda aynı içerikle
> doğrulanması olsun." Kutular ekran düzeyi dikkat aracıdır; asıl güvence, ekranın kullanıcıya gösterdiği öneri İÇERİĞİNİN onayda aynen
> sunucuya dönmesi ve sunucunun öneriyi kilit altında yeniden hesaplayıp bire bir karşılaştırmasıdır (tek alan farkı → M2422, yazma yok).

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
Sunucu: `stk2_ucret_tasima_onerileri()` (okuma, `ucret.gor`; her satır sunucunun hazırladığı `icerik` nesnesini taşır: kaynak, ürün kimliği +
adı + birimi, kaynak anahtarı, eski değer, hedef adım türü + proses kimliği + adı, eşleşme, birim ücret, para birimi, kapsam, kişiden
bağımsızlık, sınıf, mevcut tanım), `stk2_ucret_oneri_onayla({istek, oneri_anahtari, gorulen, bicim_farki_onay?, gerekce})` (yazma,
`ucret.tanimla` **+ `ucret.gor`**, Q1). 1. sürümdeki alan alan yankı (`kapsam, urun_id, adim_turu, proses_id, birim_ucret`) yerine
`gorulen` = listeden alınan `icerik`, DEĞİŞTİRİLMEDEN. Sunucu öneriyi danışma kilidi altında yeniden hesaplar; `gorulen` güncel içerikten
tek alanda bile farklıysa (ad, birim, ücret, kapsam, hedef, sınıf, mevcut tanım) M2422 — onay anında bayatlık yeniden denetlenir.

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
- Yazma: ekranın gördüğü `icerik` aynen `gorulen` olarak gider (yukarı bkz.). Başarı → liste SUNUCUDAN yeniden okunur (yerel
  değişiklik yok); kullanıcı başka satırı kendisi seçer.
- `tek_aday_bicim` (Q3, kontrollü): onaylanabilir, ama panelde biçim farkı açıkça gösterilir (eski ad ↔ hedef proses adı) ve dördüncü
  ayrı işaret ("eski ad ile hedef proses yalnız boşluk / harf büyüklüğü farkıyla eşleşti; aynı proses olduğunu doğruluyorum") istenir; yükte
  `bicim_farki_onay: true` zorunlu (yoksa sunucu reddeder; tam eşlemede bu alan gönderilirse M2420). Birden çok aday varsa sınıf `belirsiz`
  — DURUR. Sessiz eşleme yok.
- Onaylanamaz sınıflar: düğme yok, neden ve yol gösterilir — `belirsiz` / `adaysiz` / `gecersiz_deger` (E2'de elle kimlikli tanım), `tanim_var_ayni` (bilgi: zaten aynı), `tanim_var_farkli` (fark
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
  gerekçe, zaman) — `stk2_ucret_gecmisi('iscilik', kayit_id)` ile (S-1E-1, 2. sürümde yerelde eklendi).

### E1 — Uygulama notu (2. sürüm, YEREL; `claude/model2-yerel`, istemci 1.744.911 — yerel, yayın DEĞİL)
- Kod: `src/159-stk2-ucret.jsx` (`Stk2UcretOnerileri`, `Stk2UcretPanel`); sekme `src/158-stk2-ekran.jsx`'te "Ücret önerileri" — yalnız A3
  kurulu, M4 kurulu (algılama: `stk2_ucret_gecmisi` geçersiz türle çağrılır, kodlu ret = kurulu, veri dönmez) ve `ucret.gor` varsa görünür.
  "Doğrula" düğmesi yalnız onaylanabilir satırda ve `tanimla` + `gor` olan kullanıcıda.
- Panel alanları: kaynak, kaynak anahtarı, eski değer, ürün (ad · kimlik · birim), hedef (adım türü, proses adı · kimlik), eşleşme, birim
  ücret, para birimi, kapsam, geçerlilik ("sonraki teslimler"), öncelik; aynı ürünün diğer önerileri. Adlar YALNIZ öneri listesinden gelir;
  ekran ad için ürün / Tanımlar / cari tablolarını indirmez (S-1E-4).
- İşaretler (tutar / hedef / kişi; biçim eşlemesinde + biçim) ve gerekçe tamam olmadan düğme kapalı. İşaretler sunucuya gitmez.
- Belirsiz sonuç: istek kimliği (`uid("stk2u")`) ve gövde gönderimden ÖNCE yerel kayda yazılır; yanıt gelmezse şerit "Sonucu doğrula" ile
  AYNI gövdeyi yeniden gönderir; belirsiz kayıt dururken yeni onay düğmesi kapalı. Kodlu ret ya da başarı kaydı temizler. Yeni istek
  kimliği yalnız kullanıcı yeni onay başlatınca üretilir — sonuç kesinleşmeden yeniden onay çift tanım oluşturamaz.
- M2422 / M2421: panel kapanır, ret iletisi gösterilir, liste sunucudan yeniden okunur; otomatik yeniden gönderim yok.
- Sınama `test/model2/a4e1-ekran.js` (yerel PG + Chromium, dar yetkili gerçek oturumlar): **30 ✓ / 0 ✗** — §6'daki E1 ölçütleri.
- **3. sürüm (istemci 1.744.912, yerel):** çevrimdışı kapısı — tarayıcı çevrimdışı derken onay ve "Sonucu doğrula" istek göndermez, yeni işlem
  kimliği üretmez, belirsiz kaydı silmez / değiştirmez; düğmeler kapalı, şerit `data-stk2-ucret-cevrimdisi` saklı kimliği söyler. Bağlantı
  dönünce kendiliğinden gönderim YOK. Uygulamanın çevrimdışı kilidi (v1.557) değiştirilmedi; bu kapı onun üstüne ek (kilit yoklamayla birkaç
  saniye geç inebilir). Yetki düzenleyicisi: `src/159-stk2-kabul.jsx` `Stk2YetkiEki`, "Ücret (yeni model)" bölümü (§3).

### E2–E4 — Uygulama notu (4. sürüm, YEREL; istemci 1.744.913 — yerel, yayın DEĞİL)
- Kod: `src/159-stk2-ucret-yonetim.jsx` — `Stk2UcretTanimlari` (E2), `Stk2UcretAcikTeslimler` (E3), `Stk2IscilikKayitlari` (E4),
  `Stk2UcretGecmis` (geçmiş paneli, `stk2_ucret_gecmisi`). Sekmeler `src/158-stk2-ekran.jsx`: "Ücret tanımları" (`gor`); "Ücreti açık
  teslimler" (`uretim` + `cari` görüntüleme VE (`tamamla` | `ucretsiz_dogrula`)); "İşçilik kayıtları" (`uretim` + `cari` görüntüleme VE
  (`gor` | `tamamla` | `ucretsiz_dogrula`)). Sekme ekran kolaylığıdır; karar sunucudadır (doğrudan çağrılar a4e2 Y'de 42501 ölçüldü).
- **E2:** liste + "geçersiz kılınmışları göster" (§3a kuralı); satır başına geçmiş; Değiştir / Kaldır yalnız türe uyan yetkide; yeni tanım
  formu kimlikle seçici (kapsam, ürün, adım türü, proses, kişi, durum, birim ücret, gerekçe), öncelik önizlemesi ve "aynı anahtarda geçerli
  tanım" uyarısı; değiştirmede `onceki_id` = ekranın GÖRDÜĞÜ tanım. Kaldır = gerekçeli pasifleştirme (`gecersiz_zamani` + gerekçe; satır
  silinmez); onay metni "yalnız SONRAKİ teslimlere uygulanır".
- **E3:** "Ücreti tanımsız" ve "Çakışmalı" bölümleri; çakışmalı bölüm yalnız `gor` + (`tamamla` | `ucretsiz_dogrula`). Tek kayıt paneli; çakışma
  çözümünde adaylar teslim anındaki değerleriyle, ücretli adayda birim ücret yankısı ekranın gösterdiği değer; yeni ücret alanı YOK; yetkiye
  uymayan aday seçilemez.
- **E4:** süzgeçler (durum / üretim / iptal dahil); ücret / tutar sütunları ve kayıt geçmişi düğmesi yalnız `gor` ile ÇİZİLİR (sunucu da
  boş döndürür); "hakedişe uygun" sütunu.
- **Belirsiz sonuç (E2 + E3 ortak):** istek kimliği + gövde gönderimden ÖNCE `stk2:ucret-yonetim-belirsiz` anahtarına yazılır; belirsizken iki
  ekranın da BÜTÜN yazma düğmeleri kapalı; "Sonucu doğrula" aynı gövdeyi gönderir; kodlu ret ya da başarı temizler. **Tek ortak anahtar
  BENİM SEÇİMİM** (gerekçe: belirsiz bir tanım değişikliği varken o tanıma bağlı teslim tamamlanmasın; E1'in anahtarı ayrı kaldı).
- **Çevrimdışı:** tarayıcı çevrimdışıyken yazma ve "Sonucu doğrula" istek göndermez, yeni kimlik üretmez, belirsiz kaydı değiştirmez; şerit
  saklı kimliği söyler; bağlantı dönünce kendiliğinden gönderim YOK (E1 ile aynı kapı, v1.557 kilidinin üstüne ek).
- **Geçmiş sırası (sunucu, 4. sürüm):** `stk2_ucret_gecmisi('tanim')` aynı zamanlı olaylarda "geçersiz kılındı"yı "tanımlandı"dan ÖNCE verir
  (değiştirmede eskinin kapanışı ve yenisi aynı işlemde, aynı `now()`); önceki sıra yenisini eskinin kapanışından önce gösteriyordu.
- Sınama `test/model2/a4e2-ekran.js` (yerel PG + Chromium, dar yetkili gerçek oturumlar): **36 ✓ / 0 ✗** (den210_208).

## 3. Yetki özeti (sunucudan okundu)

| İşlem | Sunucu yetkisi | Ekranın ek şartı |
|---|---|---|
| Öneri listesi | `ucret.gor` | — |
| Öneri onayı | `ucret.tanimla` **+ `ucret.gor`** (Q1, 2. sürümde sunucuda) | — |
| Tanım listesi | `ucret.gor` | — |
| Geçmiş (`stk2_ucret_gecmisi`) | `ucret.gor` + İLGİLİ BELGEYİ görme (§3a, 3. sürüm) | — |
| Geçmiş satırlı tanım listesi (`stk2_ucret_tanimlari(true)`) | geçersiz satırlar yalnız §3a'daki tanım kuralını geçenlere | — |
| Ücretli tanım yaz | `ucret.tanimla` **+ `ucret.gor`** (Q2, sunucuda) | — |
| Ücretsiz tanım yaz | `ucret.ucretsiz_dogrula` **+ `ucret.gor`** (Q2, sunucuda) | — |
| Tanım KALDIR (4. sürüm) | **kaldırılan tanımın türüne göre:** ücretli → `tanimla` + `gor`; ücretsiz → `ucretsiz_dogrula` + `gor` (kullanıcı, 14 Aralık) | Kaldır düğmesi yalnız türe uyan yetkide |
| Tanım DEĞİŞTİR (4. sürüm) | yeni tanımın türünün yetkisi **VE** eski (kaldırılan) tanımın türünün yetkisi, + `gor` — değiştirmek eskisini kaldırmaktır (aşağıdaki bulgu) | Değiştir düğmesi yalnız eski türe uyan yetkide |
| Tanımsız teslime ücret yaz | `ucret.tamamla` + **`uretim` ve `cari` görüntüleme** (4. sürüm) | — (ücreti kendisi girer) |
| Tanımsız teslimi ücretsiz doğrula | `ucret.ucretsiz_dogrula` + **`uretim` ve `cari` görüntüleme** | — |
| Çakışma çözümü | `gor` + (ücretli aday `tamamla` / ücretsiz aday `ucretsiz_dogrula`) + **`uretim` ve `cari` görüntüleme** | — (sunucuda uygulandı, A4-S8) |
| İşçilik kayıtları | (`gor` / `tamamla` / `ucretsiz_dogrula`) **+ `uretim` ve `cari` görüntüleme** (4. sürüm; yoksa 42501, satır dönmez) | ücret sütunları yalnız `gor` |

**Değiştirme açığı (4. sürümde bulundu ve YERELDE kapatıldı):** kaldırma türe göre yetkiye bağlanınca `stk2_ucret_tanimla`'nın değiştirme yolu
(`onceki_id` + gerekçe) yeni tanımın türüne bakıyordu; yalnız `tanimla` + `gor` olan biri ücretsiz tanımı ücretliyle DEĞİŞTİREREK fiilen
kaldırabilirdi (tersi de). Düzeltme: değiştirmede eski tanımın türünün yetkisi de aranır (`M4-mali.sql`, `stk2_ucret_tanimla` `if found`
bloğu). Sınama a4 Y16 (iki yönde 42501, tanımlar geçerli kaldı; doğru yetkiyle değiştirme geçer) ve a4e2 Y6 (ekran + doğrudan çağrı).

Teslim alan (`uretim.teslim_al`) ve üretim yetkilisi bu ekranların hiçbirini açamaz (A4-Y5, S8).

**Yetki düzenleyicisi (3. sürüm, kapsama alındı):** Tanımlar → Kullanıcılar → Yetkiler'de "Ücret (yeni model)" bölümü, dört AYRI kutu:
`ucret.gor` (ücret görme), `ucret.tanimla` (ücret tanımlama), `ucret.ucretsiz_dogrula` (ücretsiz doğrulama), `ucret.tamamla` (ücret
tamamlama). Kutu yalnız `tanimlar.kullanicilar[].yetkiler.ucret.<anahtar>` yazar (mevcut genel yetki yazımı); hiçbir kutu diğerini
kendiliğinden işaretlemez. Karar sunucudadır: kutu açıklamaları yukarıdaki tabloyu söyler (ör. "tanımlama ücret görmeyi de ister").
Bölüm yalnız M4 kurulu veritabanında görünür (stok modülündeki aynı yoklama). Sınama a4e1 P1–P4.

### 3a. Geçmiş okuma — belge türü bazında (3. sürüm)

Kullanıcı (14 Aralık): "Ücret görme tek başına bütün belgelerin geçmişini açmasın; ilgili belgeyi görme hakkı da aransın." Hangi modülün
"ilgili belge" sayıldığı **BENİM SEÇİMİM** (değişebilir); sunucu `stk2_a4_tanim_belge_gor` / `stk2_a4_modul_gor` ile uygular.

| Belge türü (`p_tur`) | Ücret yetkisi | İlgili belgeyi görme (hepsi `goruntuleme`) | Ret |
|---|---|---|---|
| Ücret tanımı, genel kapsam (`tanim`) | `ucret.gor` | `tanimlar` (proses / ara proses tanımı) | 42501, gereken yetki adıyla |
| Ücret tanımı, ürüne özel | `ucret.gor` | `tanimlar` + `stok` (ürün kartı) | 42501 |
| Ücret tanımı, kişiye özel (cari_id dolu) | `ucret.gor` | `tanimlar` + `cari` (+ ürüne özelse `stok`) | 42501 |
| İşçilik kaydı (`iscilik`) | `ucret.gor` + (`gor` / `tamamla` / `ucretsiz_dogrula`) | `uretim` (üretim) + `cari` (işi yapan kişi) | 42501 |

- Sıra: tür (M2420) → ücret yetkileri (42501) → varlık (M2421) → ilgili belge (42501). Ücret yetkisi olmayan kimliğin varlığını öğrenmez;
  ilgili belge ancak kayıt bulunduktan sonra bilinebildiği için onun reddi varlıktan sonra gelir (ret iletisi tutar taşımaz).
- Yönetici hepsini görür (`yetki_var_mi`). Belge yetkisi tek başına (ücret yetkisi olmadan) geçmişi AÇMAZ.
- Geçmiş satırlı tanım listesi (`stk2_ucret_tanimlari(true)`) geçersiz kılınmış satırları yalnız bu tablonun tanım kuralını geçenlere verir;
  geçerli tanımlar `ucret.gor` ile eskisi gibi listelenir (bugünkü ücret, geçmiş değil).
- Sınama: a4 Y10 (yeni kullanıcılarla), Y11 (15 hücrelik matris: genel / ürüne özel / kişiye özel tanım ve işçilik; her hücrede eksik tek
  modül → 42501, tamamı → okunur; yalnız belge yetkisi → 42501), Y12 (geçmiş satırlı liste süzgeci).
- ~~Açık bulgu: `stk2_iscilik_kayitlari` ilgili belgeyi aramıyor~~ → **4. sürümde kapatıldı (kullanıcı kararı):** `stk2_a4_iscilik_belge()`
  `uretim` VE `cari` görüntülemesi ister; yoksa 42501 ve HİÇBİR satır dönmez (yalnız tutarı gizlemek yetmez). Aynı denetim `tamamla`,
  `ucretsiz_dogrula`, `cakisma_coz` yazmalarında da var — **yazmalara uygulanması BENİM SEÇİMİM** (gerekçe: yazma ekranı satırı listeden
  okur; listeyi okuyamayan kişinin kimlikle yazması "görmediğini onaylamasın" ilkesine ters). Sınama a4 Y15 (matris), a4e2 Y1.
- ~~Açık bulgu 2: ücretsiz tanımı kaldırmak `tanimla` istiyor~~ → **4. sürümde kapatıldı:** kaldırma türe göre (§3 tablosu). Sıra: `tanimla`
  ya da `ucretsiz_dogrula`'dan biri yoksa 42501 → `gor` yoksa 42501 → varlık (M2421) → türün yetkisi (42501). Sınama a4 Y14 (k1–k5).

**Ad okuma yolları (4. sürüm, "sınırlı ad okuma"):** ekran ad için ürün / Tanımlar / cari tablolarını indirmez; adlar ilgili sunucu işlevinin
dönüşünde, ilgili modülün görüntüleme yetkisine bağlı gelir — yetki yoksa ad `null`, ekran kimliği gösterir:

| İşlev | Ad sütunu | Dolu olması için |
|---|---|---|
| `stk2_ucret_tanimlari` | `urun_ad` | `stok` görüntüleme |
| | `proses_ad` (proses / ara proses, `stk2_a4_proses_ad`) | `tanimlar` görüntüleme |
| | `cari_ad` (kişiye özel tanım) | `cari` görüntüleme |
| `stk2_iscilik_kayitlari` | `siparis_no`, `urun_ad`, `proses_ad`, `personel_ad` | işlevin kendisi `uretim` + `cari` ister (belge kuralı) |
| Kişi seçici (E2) | `stk2_usta_aday_v` (id, unvan, rol — A3'ün dar usta görünümü) | ekran seçiciyi yalnız `cari` görüntülemesiyle açar |

Ad sütunlarının tanım listesinde ayrı ayrı modüle bağlanması **BENİM SEÇİMİM** (§3a tablosunun modül eşlemesiyle aynı). Sınama a4 Y13, a4e2 Y2 /
Y3 / Y6.

## 4. Ekrandan ÖNCE kapanması gereken sunucu açıkları — 2. sürümde YERELDE KAPATILDI (`M4-mali.sql`, canlıya kurulmadı)

| # | 2. sürümde ne yapıldı |
|---|---|
| S-1E-1 | `stk2_ucret_gecmisi(p_tur, p_kimlik)` eklendi (tanım zinciri olayları ya da işçilik izi; eski / yeni değer, gerekçe, zaman; yapan kişi kimliği DÖNMEZ, yalnız `yapan_ben`). Tablolar uygulama rollerine KAPALI kalır (doğrudan okuma açılmadı). Yetki: tür denetimi (M2420), sonra belge yetkisi, sonra `ucret.gor`, sonra varlık (yetkisiz kişi kimliğin varlığını öğrenmez). **"Belge yetkisi" yorumu BENİM SEÇİMİM:** tanım belgesi = `gor`; işçilik kaydı = `stk2_iscilik_kayitlari` ile aynı kural (`gor` / `tamamla` / `ucretsiz_dogrula`); geçmiş ücret taşıdığı için her iki türde `gor` ayrıca şart. Sınama: a4 Y10, N grubu. |
| S-1E-2 | Öneri onayı `tanimla` + `gor` (Q1). Sınama: a4 Y, a4e1 Y (Tanımcı: sekme yok, onay 42501). |
| S-1E-3 | `stk2_ucret_tanimla` ve `stk2_ucret_tanim_kaldir` ilgili yazma yetkisine EK olarak `gor` ister (Q2). Sınama: a4 Y1 / Y3 / Y4. |
| S-1E-4 | Adlar sunucunun öneri listesinden: `urun_ad`, `urun_birim`, `proses_ad` yalnız öneride geçen kimlikler için, `ucret.gor` ile. İstemciye geniş mali tablo indirilmez (kullanıcı). 1. sürümdeki "ad istemci verisinden çözülür" önerisi bu yüzden BIRAKILDI. |

1. sürümdeki tablo (kayıt için):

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

**E1 durumu (2. sürüm, yerel, `test/model2/a4e1-ekran.js` 30 ✓ / 0 ✗; den210_208 tabanı):**
- Ölçüt 1 — G1 (açılışta onay çağrısı yok, toplu / çoklu öğe yok), G4 (tek tıklama = tek çağrı), G5 (sıradaki kendiliğinden açılmaz).
- Ölçüt 2 — G3 (üç işaret + gerekçe; yalnız boşluk gerekçe sayılmaz), G6 (biçim eşlemesinde dördüncü işaret + `bicim_farki_onay`).
  2. sürümde değişti: düğme `tek_aday` VE `tek_aday_bicim` satırında (Q3).
- Ölçüt 3 (değişmiş öneri) — D1 eski değer, D2 hedef adı, D3 ürün birimi değişti → her biri M2422, yazma yok, liste yenilendi, otomatik
  yeniden gönderim yok; D4 güncel içerik görülüp onaylandı.
- Ölçüt 4 (yanıt kaybı) — B1–B3 sunucu işledi / yanıt kayboldu → sayfa yenilense de belirsiz kayıt durur, onaylar kilitli, "Sonucu doğrula"
  aynı gövdeyle tek tanım; B4–B5 istek ulaşmadı → doğrulama bir kez yazar; B6 belirsizken başka kullanıcı onayladı → doğrulama M2422, tek
  tanım; B7 aynı gövde saklı sonucu döndürür. Not: istemcinin yazma katmanı ağ hatasında aynı gövdeyi birkaç kez yeniden gönderir (ölçümde
  4 gönderim); hepsi aynı istek kimliğiyle olduğu için tek tanım (sınama "her gönderim aynı gövde" ve "tek tanım" ölçer).
- Ölçüt 5 (iki kullanıcı) — İ1 sırayla, İ2 aynı anda: biri yazar, diğeri M2422 açık ret, tek tanım, iki ekran da yenilenir.
- Ölçüt 6 (yetki, yalnız E1) — Y: `ucret` yetkisi olmayan ve yalnız `tanimla` olan kullanıcı sekmeyi görmez, liste ve onay 42501; yalnız
  `gor` olan liste görür, "Doğrula" yok, onay 42501.
- Ölçüt 10 — SON: eski kaynak alanlar yerinde, işçilik kaydı yazılmadı.
- Ölçüt 12 — regresyon sonucu A4-1-RAPOR §3'te. Ölçüt 7–9, 11'in E2–E4 kısmı AÇIK (ekranlar yok). Ölçüt 11 (çevrimdışı) E1 için
  2. sürümde ölçülmedi — 3. sürümde ölçüldü (aşağıda).

**E1 kapanış ölçümü (3. sürüm, istemci 1.744.912, yerel; `a4e1-ekran.js` 40 ✓ / 0 ✗ (den210_208) ve 40 ✓ / 0 ✗ (den210)):**
- **Çevrimdışı (C1–C6, uygulamanın çevrimdışı kilidi AÇIK — `ekranAc(..., {kilit: true})`):** C1 belirsiz kayıt yokken çevrimdışı → kilit
  iner, E1 şeridi görünür, onay düğmesi kapalı, düğme tetiklense de ağ isteği 0, belirsiz kayıt / yeni kimlik yok. C2 bağlantı döner, istek
  ulaşmaz → belirsiz kayıt (istek + gövde) saklı, sunucuda kayıt yok. C3 belirsiz varken çevrimdışı → "Sonucu doğrula" ve bütün "Doğrula"
  kapalı, istek 0, kayıt AYNI (istek + gövde). C4 bağlantı döner + sayfa yenilenir → kayıt aynen, kendiliğinden gönderim yok. C5 "Sonucu
  doğrula" aynı istek + aynı gövde → tek tanım, istek kimliği saklı kimlik; başka kimlikle tanım / istek yok. C6 sayfa hatası yok.
  Sınır: Playwright `setOffline` tarayıcının çevrimdışı durumunu taklit eder (gerçek cihaz ağı değil). Yazma katmanının ağ hatasında aynı
  gövdeyi birkaç kez yeniden göndermesi (B notu) çevrimdışıyken olmaz: `supabaseIstek` `navigator.onLine === false` iken yeniden denemez.
- **Yetki düzenleyicisi (P1–P4):** Yönetici, Yönetici olmayan kullanıcıya kutuları tek tek verir / alır; her adımda sunucu kararı ölçülür —
  yalnız görme → liste var, onay 42501; görme + tanımlama → ekrandan onay yazar; görme alınıp tamamlama verilince → sekme yok, liste ve onay 42501.
- **Geçmiş:** §3a (a4 Y10–Y12; a4 108 ✓ / 0 ✗).


- **Regresyon:** a4 108/0; A3 ekranları hepsi 0 ✗ (a3e6 28, a3e5 38, a3e4 34, a3e3 43, a3e2 37, a3e 33, a3r2 23, a3r2-kutu 4, a3-kabul 13),
  a3 260/0/0⚠, a1e 53/0, a2e 41/0 (A3 kurulu). `kosu.sh`: **çıkış kodu 0**, 285/285 AYNI, ATLANDI yok (`birim-a3r2`, `birim-recete-damga`
  listeye alındı; denetim susturulmadı).

## 6a. E1 — YEREL KABUL KAYDI (14 Aralık 2026)

Kullanıcı: "Bunlar geçerse E1'i yerelde kabul kaydına al." Üç kapanış maddesi (yetki düzenleyicisi, geçmiş belge kuralı, çevrimdışı) ve koşu
listesi geçti; tam koşu çıkış kodu 0. **E1 güvenli öneri doğrulama ekranı yerelde KABUL EDİLDİ** (istemci 1.744.912 yerel, `claude/model2-yerel`).
Kabulün sınırı: yalnız E1 ve onun sunucu ekleri. E2–E4, ücret taşıma (51 aday onaylanmadı / taşınmadı), dilim 2, canlı kurulum, `main`,
`surum.json`, yayın bu kabulün DIŞINDA. E2'den önce §3a'daki iki açık bulgu için karar gerekir.

## 6b. E2–E4 — 230 kapsamıyla karşılaştırma (4. sürüm ölçümü; 5. sürümde işaretlendi — kabul kaydı §6c)

> 5. sürüm notu: tablo 4. sürümün ölçümüdür. 5. sürümde (1.744.914) yapılıp ÖLÇÜLEN maddelerin Durum hücresine **"5. sürümde yapıldı + ölçüm"**
> eklendi; eski ifade silinmedi. İşaretsiz "kısmen / eksik" kalan yok sayılmaz — §6c "açık kalanlar".

Sınama: `a4e2-ekran.js` **36 ✓ / 0 ✗** (den210_208; Y1–Y6, E1–E7, T1–T6, B1–B6, İ1–İ3, C1–C6, SON), sunucu `a4-sinama.js` **113 ✓ / 0 ✗**
(Y13 adlar, Y14 / Y14b kaldırma, Y15 işçilik belge matrisi, Y16 değiştirme açığı). Regresyon: §6b sonu.

| 230'daki ölçüt / kapsam maddesi | E2–E4'te ne yapıldı | Ölçüm | Durum |
|---|---|---|---|
| §6-1 toplu / çoklu yazma yok, açılışta yazma yok | Her yazma tek kayıt paneli; çoklu seçim yok | B1 (tek tıklama → sunucuda tek iz), T1 / T3 (tek iz) | ölçüldü |
| §6-3 / M2422 bayat ekran | Değiştirmede ekranın gördüğü `onceki_id`; bayatsa M2422 → liste yenilenir, otomatik yeniden gönderim yok | İ2 (ikinci ekran M2422, liste yenilendi) | ölçüldü |
| §6-4 yanıt kaybı → aynı istek | Ortak belirsiz anahtarı; "Sonucu doğrula" aynı gövde | B1–B3 (tamamlama: tek iz), B4 (ulaşmadı + başka cihaz çözdü → M2423, yazma yok), B6 (tanım değişikliği: tek geçerli tanım, saklı kimlik) | ölçüldü |
| §6-5 iki cihaz | Çakışma: biri yazar, diğeri M2423; tanım: biri yazar, diğeri M2422 | İ1 (aynı anda çözüm), İ2 (aynı anda değiştirme) | ölçüldü |
| §6-6 dar yetkili oturumlar, ağ yanıtında da ücret yok | Sekme ve sütun yetkiye göre; sunucu `gor`'suzda ücret alanlarını boş verir; belgesiz kullanıcıya satır HİÇ dönmez | Y1 (tamamla + Üretim, Cari yok → 42501, satır / ad / tutar yok), Y2 (yalnız gor), Y3 / Y4 (tamamlayıcı: ad var, ücret yok — yanıtta da), Y5 (ücretsiz doğrulayıcı), Y6 (ücretli tanımlayıcı) | ölçüldü |
| §6-7 çakışma: teslim anı değeri, yeni ücret alanı yok | Adaylar `cakisma_adaylar`'dan; ücretli adayda yankı ekranın gösterdiği değer | T4 (geçersiz kılınmış ücretli 10 ile çözüldü → sabit 10, güncel 12 DEĞİL; yeni ücret alanı yok) | ölçüldü. Sınır: adayın "şu an geçerli / sonradan değişti" bilgisi panelde ayrıca yazılmıyor (yalnız teslim anı değeri) — **eksik**, aşağıda. **5. sürümde yapıldı + ölçüm:** iki ayrı sütun "Teslim anındaki değer (çözümde kullanılır)" / "Bugünkü durum (yalnız bilgi)" — a4 S9c / S16c, a4e2 S2 / S3 |
| §6-8 geçmiş: eski / yeni değer, gerekçe, zaman | Tanım ve işçilik geçmiş paneli (`stk2_ucret_gecmisi`) | E5 (tanım zinciri sırayla), T5 (işçilik "tamamla" olayı) | ölçüldü |
| §6-9 tanım değişikliği / kaldırma geçmiş teslimleri değiştirmez | Kaldır = gerekçeli pasifleştirme; değiştir = eskiyi geçersiz kıl + yeni satır | E3 (bütün işçilik kayıtları ve aday değerleri aynı), E4 (yalnız SONRAKİ teslim yeni ücretle), E6 (satır silinmedi, geçersiz + gerekçe, işçilik değişmedi) | ölçüldü |
| §6-10 eski kaynak alanlara yazma yok | Ekranlar yalnız M4 işlevlerini çağırır | SON (A1–A3 denetimleri temiz, cari hareketi yok) | ölçüldü |
| §6-11 çevrimdışı | E1 kapısı E2 / E3'e uygulandı | C1–C5 (istek yok, kimlik / gövde korunur, dönünce kendiliğinden gönderim yok, doğrulama tek iz) | ölçüldü (Playwright `setOffline` sınırı E1'deki gibi) |
| §6-12 regresyon AYNI | — | §6b sonu | ölçüldü (aşağıda) |
| E2 "aynı anahtarda geçerli tanım varsa Değiştir yoluna yönlendir" | Form uyarı verir, `onceki_id` gönderir | E1 / E2 | ölçüldü |
| E2 öncelik önizlemesi | Basamak + "geçerli tanım yok / var" | E1 (basamak 2) | ölçüldü |
| E2 liste süzgeçleri (adım türü, proses, ürün, kişi, durum, kaynak) | **YAPILMADI** — yalnız "geçersiz kılınmışları göster" | — | **eksik** (aşağıda). **5. sürümde yapıldı + ölçüm:** ürün, proses, kişi, geçerlilik — a4e2 S1. Adım türü ve kaynak süzgeçleri YAPILMADI (açık) |
| E3 satır: üretim, adım, usta, adet, teslim zamanı, tamir / telafi işareti | Sipariş no, ürün, proses (+ "(telafi)" işareti), usta adı (yetkiyle), adet, zaman, durum | Y3 (adlar görünür) | kısmen: tamir işareti YOK, telafi işareti ölçülmedi. **5. sürümde yapıldı + ölçüm:** tamir işareti E3'te (a4e2 S4). E3'te telafi işareti ekranda ÖLÇÜLMEDİ (açık; telafi E4'te ölçüldü) |
| E3 yetkiye uymayan aday seçilemez | Aday radyosu yetkiye göre kapalı | sunucu A4-S8 + Y5 (doğrudan çağrı 42501); ekranda gri aday ayrıca ölçülmedi | kısmen. **5. sürümde yapıldı + ölçüm:** radyo kapalı + "seçilemez" notu, zorla tıklamada seçilmedi, istek gitmedi — a4e2 S3 |
| E4 süzgeç + "hakedişe uygun" | Durum / üretim / iptal süzgeci; sütun | T2 (sabit → evet), T5 (durum süzgeci) | ölçüldü (üretim ve iptal süzgeci ayrıca ölçülmedi). **5. sürümde ölçüm:** üretim ve iptal süzgeçleri (a4e2 S5); E4 tamir / telafi işareti (S4) |
| Kullanıcı 14 Aralık: işçilik listesi = ücret yetkisi + Üretim + Cari, yetkisiz belge / kişi bilgisi dönmesin | `stk2_a4_iscilik_belge()` | a4 Y15, a4e2 Y1 / Y2 | ölçüldü |
| Kullanıcı 14 Aralık: kaldırma türe göre + gor; gerekçeli pasifleştirme | `stk2_ucret_tanim_kaldir` | a4 Y14 / Y14b, a4e2 Y6 / E6 | ölçüldü; değiştirme açığı da kapatıldı (a4 Y16) |
| Kullanıcı 14 Aralık: sınırlı ad okuma | Adlar işlev dönüşünde, modül yetkisine bağlı | a4 Y13, a4e2 Y2 / Y3 / Y6 | ölçüldü |

**Eksikler (yapılmadı; kapsam genişletilmedi, karar / sonraki tur):**
1. E2 liste süzgeçleri (230 §2 E2) yok. → **5. sürümde yapıldı + ölçüm** (ürün, proses, kişi, geçerlilik; S1). Adım türü ve kaynak süzgeçleri açık.
2. E3 çakışma panelinde adayın BUGÜNKÜ durumu ("şu an geçerli / sonradan kaldırıldı / sonradan değişti") gösterilmiyor; seçim doğru (teslim
   anı değeri), yalnız bilgi satırı eksik. → **5. sürümde yapıldı + ölçüm** (S9c, S16c, S2, S3).
3. E3 / E4 satırında tamir işareti yok. Ekranda yetkiye uymayan adayın gri görünmesi, telafi işareti, E4 üretim / iptal süzgeçleri ayrı sınamayla ölçülmedi.
   → **5. sürümde yapıldı + ölçüm:** tamir işareti E3 / E4 (S4), telafi işareti E4 (S4), yetkisiz aday (S3), E4 süzgeçleri (S5). **Açık:** E3'te telafi
   işareti tanımsız bir telafi kaydıyla ekranda ölçülmedi.
4. Yetki düzenleyicisinde (a4e1 P1–P4) Üretim / Cari görüntülemesinin işçilik ekranları için gerekli olduğu kutu açıklamasında yazmıyor.
   → **5. sürümde yapıldı + ölçüm** (kutu açıklamaları + not + eksik uyarısı; a4e1 P5).

**Benim seçimlerim (kullanıcı kararı DEĞİL; değişebilir):** belge kuralının yazmalara da uygulanması; tanım listesinde adların ayrı modüllere
bağlanması (stok / tanimlar / cari); kişi seçicinin yalnız Cari görüntülemesiyle ve `stk2_usta_aday_v` ile açılması; E2 ve E3'ün tek ortak
belirsiz anahtarı (5. sürümde kullanıcı onayladı: "Ortak belirsiz işlem kaydı kullanılabilir"); geçmişte eşit zamanlı olayların LİSTELENME
sırası — bu YALNIZ GÖSTERİM KURALIDIR (5. sürüm netleştirmesi): değiştirmede eski tanımın "geçersiz kılındı" ve yeni tanımın "tanımlandı"
olayı aynı işlemde, aynı zaman damgasıyla yazılır; veritabanında aralarında önce / sonra yoktur. Liste eşit zamanda "geçersiz kılındı"yı önce
gösterir; bu gerçek işlem sırasını değiştirmez, bir sıra iddiası değildir, hiçbir şey yazmaz.

**Regresyon (§6b sonu; 14 Aralık, sırayla, den210_208):** yap.sh rc=0 (1.744.913); a4 113/0; a4e1 40/0 (den210_208 ve den210); a4e2 36/0;
A3 ekranları hepsi 0 ✗ (a3e6 28, a3e5 38, a3e4 34, a3e3 43, a3e2 37, a3e 33, a3r2 23, a3r2-kutu 4, a3-kabul 13); a3-sinama 260/0/0;
recete 111/0; ycz 45/0; a1e (A3 kurulu) 53/0; a2e (A3 kurulu) 41/0; `./test/kosu.sh` **rc=0**, 285/285 AYNI, ATLANDI yok.
Bu bir ÖLÇÜMDÜR, kabul değildir: E2–E4'ün kabulü kullanıcının kararı; 51 aday taşınmadı; dilim 2 / canlı SQL / main / yayın YOK.

## 6c. E2–E4 — YEREL KABUL KAYDI (ölçülen kapsam; 5. sürüm, 14 Aralık 2026)

Kullanıcı: "E2–E4'ün ölçülen kapsamını yerelde kabul kaydına al." → **E2–E4, §6b'de "ölçüldü" ve "5. sürümde yapıldı + ölçüm" diye
işaretlenen kapsamıyla yerelde KABUL EDİLDİ** (`claude/model2-yerel`, istemci 1.744.914 yerel). Ayrıntı ve sınama çıktıları:
`stok-v2/model2/A4-1-RAPOR.md` §12.

**Ortak belirsiz kayıt ezilmez — ÖLÇÜLDÜ.** Kullanıcı: "çözülmeden başka yazma bu kaydı ezemesin." Gönderimden hemen önce tarayıcıdaki kayıt
yeniden okunur; başka işlem kimliğine ait kayıt varsa yeni gövde yazılmaz, istek gönderilmez, ekran bekleyen işlemin kimliğini söyler. Kayıt
yalnız aynı işlem kimliğiyle silinir. a4e2 S6 (bayat ekran durumu taklidi: istek gitmedi, kayıt aynen kaldı), S6b ("Sonucu doğrula" saklı
gövdeyi gönderdi, tek iz, kayıt temizlendi), S6c (ancak sonra öteki yazma: tek iz), S6d (sayfa hatası yok). Sınır: iki GERÇEK sekmeyle ayrıca
sınanmadı (koruma aynı; uygulamanın tek sekme kilidi ayrıca var).

**Eşit zamanlı geçmiş sırası:** yalnız gösterim kuralı (§6b "Benim seçimlerim").

**Sınamalar (yalnız ilgili; 1.744.914, sırayla):** yap.sh rc=0; a4 115/0 (den210_208; S9c, S16c yeni); a4e2 47/0 (grup S yeni); a4e1 41/0
(den210_208 ve den210; P5 yeni). **Tam regresyon tekrarlanmadı:** değişiklikler yalnız M4'e bağlı dallarda (M4 sekmeleri; yetki
düzenleyicisinin `m4` dalı; `stk2_iscilik_kayitlari`'na yalnız okunan yeni son sütun). Son tam regresyon 1.744.913'tür (§6b sonu) — 1.744.914
için tam regresyon ölçülmüş SAYILMAZ.

**Açık kalanlar (kabul edilmiş SAYILMAZ):**
1. E2 "adım türü" ve "kaynak" süzgeçleri (§2 E2) yapılmadı.
2. E3'te telafi işareti ekranda ölçülmedi (E4'te ölçüldü; E3 aynı bileşeni kullanır — çıkarım, ölçüm değil).
3. Ortak belirsiz kaydın iki gerçek sekmede korunması sınanmadı.
4. Yeni ücret gerektiren çakışmanın düzeltme yolu (dilim 4); "bugünkü durum" sütunu yalnız bilgidir.

Kabulün DIŞINDA: 51 ücret adayı (taşınmadı / onaylanmadı), dilim 2 (yalnız 231 kapsam belgesi; kod yok), canlı SQL, `main`, `surum.json`, yayın.

## 7. Kararlar (kullanıcı, 13 Aralık 2026 — 2. sürüm; 1. sürümde soruydu)

- **Q1 — EVET.** "Öneri onayı ve ücret tanımlama, kendi yazma yetkilerine ek olarak sunucuda ücret görme yetkisi istesin." → S-1E-2 uygulandı.
- **Q2 — EVET.** (aynı karar) → S-1E-3 uygulandı (ücretli ve ücretsiz tanım yazma / kaldırma).
- **Q3 — EVET, kontrollü.** "Yalnız boşluk/büyük-küçük harf farkıyla tek aday çıkan kayıt, açık kullanıcı doğrulamasıyla onaylanabilsin.
  Sessiz eşleme yapılmasın; birden çok aday varsa dursun." → `bicim_farki_onay: true` zorunlu + ekranda ayrı işaret; çok aday `belirsiz`.
  Not: `lower()` Türkçe I / ı ayrımını bilmez; yalnız I↔ı farkı olan ad eşleşmez (adaysız kalır — güvenli yön).
- **Q4 — Tek yetkili kişi yeterli.** "Gerekçe ve işlem geçmişi zorunlu; ikinci kişi şart değil." → gerekçe zorunlu (M2424), geçmiş
  `stk2_ucret_gecmisi('tanim', …)` ile okunur.

## 8. Kapsam dışı

- ~~E2–E4 ekran kodu~~ (4. sürümde yerelde yazıldı, §6b; 5. sürümde ölçülen kapsamıyla yerel kabul, §6c); ücret taşıma / öneri onaylarının fiilen yapılması (51 aday — kullanıcı onaylayacak, ekran hazır olduktan sonra).
- Hakediş, cari, mali fiş (dilim 2–3; dilim 2 kapsamı: 231, kod yok); yeni ücret gerektiren çakışmalı / sabit kaydın düzeltme yolu (dilim 4); `olusturan` / iz adlarının
  gösterimi kuralı (dilim 6); eski ücret alanlarının gizlenmesi ve 485 ekranlarının ücret alanları (dilim 7a–7c); G2 açık eski üretim listesi
  ekranı.
- Canlı kurulum, `main`, `surum.json`, yayın.

## 6d. "Doğrulanamadı" yolu — ekran ölçümü (6. tur, 14 Aralık 2026)

Kullanıcı: "ilk işlem yazılmışken yetki kaldırıldığında saklı kayıt korunsun, 'kaydedilmedi' denmesin ve yeni kimlikle tekrar
oluşturulmasın." → a4e1 grup Z (ücret tanımı, 7 ✓ / 0 ✗) ve a4e2 grup Z (tanım değiştir + tamamla, 9 ✓ / 0 ✗): yanıt kaybı (sunucu yazdı)
→ yetki kaldırılınca "Sonucu doğrula" 42501 → ileti "Doğrulanamadı … KORUNUYOR", "kaydedilmedi" YOK; saklı kayıt aynen; yenilemede
kendiliğinden gönderim yok; yetki geri gelince aynı istekle sonuç, tek tanım / tek iz, yeni istek yok. Ayrıntı: A4-2-RAPOR §0000.2.
Açık: ortak cihazda kullanıcı değişimi (A4-2-RAPOR §0000.3) — ölçülmedi.
