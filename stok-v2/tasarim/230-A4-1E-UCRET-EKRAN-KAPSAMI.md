# 230 — A4-1E: güvenli ücret önerisi doğrulama ve ücret yönetimi — ekran kapsamı ve kabul ölçütleri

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

## 3. Yetki özeti (sunucudan okundu)

| İşlem | Sunucu yetkisi | Ekranın ek şartı |
|---|---|---|
| Öneri listesi | `ucret.gor` | — |
| Öneri onayı | `ucret.tanimla` **+ `ucret.gor`** (Q1, 2. sürümde sunucuda) | — |
| Tanım listesi | `ucret.gor` | — |
| Geçmiş (`stk2_ucret_gecmisi`) | `ucret.gor` + İLGİLİ BELGEYİ görme (§3a, 3. sürüm) | — |
| Geçmiş satırlı tanım listesi (`stk2_ucret_tanimlari(true)`) | geçersiz satırlar yalnız §3a'daki tanım kuralını geçenlere | — |
| Ücretli tanım yaz / değiştir / kaldır | `ucret.tanimla` **+ `ucret.gor`** (Q2, sunucuda) | — |
| Ücretsiz tanım yaz / kaldır | `ucret.ucretsiz_dogrula` **+ `ucret.gor`** (Q2, sunucuda) | — |
| Tanımsız teslime ücret yaz | `ucret.tamamla` | — (ücreti kendisi girer) |
| Tanımsız teslimi ücretsiz doğrula | `ucret.ucretsiz_dogrula` | — |
| Çakışma çözümü | `gor` + (ücretli aday `tamamla` / ücretsiz aday `ucretsiz_dogrula`) | — (sunucuda uygulandı, A4-S8) |
| İşçilik kayıtları | `gor` / `tamamla` / `ucretsiz_dogrula` | ücret sütunları yalnız `gor` |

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
- **Açık bulgu (değiştirilmedi, karar gerekir):** `stk2_iscilik_kayitlari` geçmiş değildir ama `ucret.gor` ile BÜTÜN üretimlerin birim
  ücret / tutarını döndürür; ilgili belge (üretim / cari görüntüleme) aranmaz. E4 bu işlevi okuyacağı için E4'ten önce karar gerekir.
- **Açık bulgu 2 (değiştirilmedi):** `stk2_ucret_tanim_kaldir` ücretsiz tanımı kaldırırken de `ucret.tanimla` ister (ayrıca
  `ucretsiz_dogrula` + `gor`). §3 tablosu "ücretsiz tanım kaldır = `ucretsiz_dogrula` + `gor`" diyor; sunucu daha dar. E2'den önce karar gerekir.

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

## 7. Kararlar (kullanıcı, 13 Aralık 2026 — 2. sürüm; 1. sürümde soruydu)

- **Q1 — EVET.** "Öneri onayı ve ücret tanımlama, kendi yazma yetkilerine ek olarak sunucuda ücret görme yetkisi istesin." → S-1E-2 uygulandı.
- **Q2 — EVET.** (aynı karar) → S-1E-3 uygulandı (ücretli ve ücretsiz tanım yazma / kaldırma).
- **Q3 — EVET, kontrollü.** "Yalnız boşluk/büyük-küçük harf farkıyla tek aday çıkan kayıt, açık kullanıcı doğrulamasıyla onaylanabilsin.
  Sessiz eşleme yapılmasın; birden çok aday varsa dursun." → `bicim_farki_onay: true` zorunlu + ekranda ayrı işaret; çok aday `belirsiz`.
  Not: `lower()` Türkçe I / ı ayrımını bilmez; yalnız I↔ı farkı olan ad eşleşmez (adaysız kalır — güvenli yön).
- **Q4 — Tek yetkili kişi yeterli.** "Gerekçe ve işlem geçmişi zorunlu; ikinci kişi şart değil." → gerekçe zorunlu (M2424), geçmiş
  `stk2_ucret_gecmisi('tanim', …)` ile okunur.

## 8. Kapsam dışı

- E2–E4 ekran kodu (2. sürümde yalnız E1 yazıldı; yetki düzenleyicisi 3. sürümde kapsama alındı); ücret taşıma / öneri onaylarının fiilen yapılması (51 aday — kullanıcı onaylayacak, ekran hazır olduktan sonra).
- Hakediş, cari, mali fiş (dilim 2–3); yeni ücret gerektiren çakışmalı / sabit kaydın düzeltme yolu (dilim 4); `olusturan` / iz adlarının
  gösterimi kuralı (dilim 6); eski ücret alanlarının gizlenmesi ve 485 ekranlarının ücret alanları (dilim 7a–7c); G2 açık eski üretim listesi
  ekranı.
- Canlı kurulum, `main`, `surum.json`, yayın.
