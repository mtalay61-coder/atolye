# A4-4E — Hakediş düzeltme / iptal talebi ekranları (YEREL) — rapor

Tarih: 14 Aralık 2026 · Dal: `claude/model2-yerel` · İstemci **1.744.921**, 15. turda **1.744.922** (yalnız etiket; yalnız yerel test paketi; main / yayın / surum.json YOK; HTML commit'lenmez).
Kapsam belgesi: `stok-v2/tasarim/236-A4-4E-HAKEDIS-DUZELTME-EKRAN-KAPSAMI.md` (wplan dalı). Sunucu: M4-4 (md5 `dccc56db98fa449d1fb9fdb6f35fb1b1`,
14. turda yerelde kabul edildi; bu turda DEĞİŞTİRİLMEDİ).

Kullanıcı (14. tur): "Ardından 236 kapsamındaki düzeltme/talep ekranlarını yalnız yerelde uygula ve sına. Yeni kapsam açma. Canlı, main, yayın ve
ücret taşıma kapsam dışında."
Bu rapor **mali düzeltmenin, hakedişin ya da 4. dilimin tamamlandığını, canlıya hazır olduğunu söylemez**. Ücret taşıma, canlı, main ve yayın bu turun dışında.

## 1. Yapılanlar (dosyalar)

| Dosya | Değişiklik |
|---|---|
| `src/159-stk2-hakedis3-duzeltme.jsx` (YENİ, 517 satır) | «Hakediş düzeltme» sekmesi: D1 liste (açık / kapalıları da göster), T1 iptal talepleri (Düzeltme hazırla… / Reddet + gerekçe penceresi), D2 hazırla (tür; kesin hakediş seçimi `kaynaklari`; satır seçimi `kaynak`; net 0 satır seçilemez; yük TUTARSIZ), D3 önizleme (kaynak kutusu «değişmez», kalemler, defter başına yön satırı + bakış başına bakiye metni AYNEN sunucudan, KDV / ödeme notu, teslim notu, engeller, kesin belgede fişler + KAYITLI bakış), D4 son onay penceresi (`{istek, duzeltme_id, surum, gorulen}`), D5 red / iptal (gerekçe zorunlu), A3 «İşlem geri al» M2437 bağlantısı (`Stk2HkzGeriAlBaglanti`: İptal talebi aç / Düzeltme hazırla…), belirsiz sonuç deposu `stk2:hakedis-duzeltme-belirsiz` (firma + kullanıcı sahipli) |
| `src/158-stk2-ekran.jsx` | sekme `hduzelt` (A3 + M4 + işçilik belgesi + `ucret.gor` + (`hakedis.duzelt` ya da `hakedis.onayla`)); `gonder` kodlu başarısızlıkta `kod` döndürür (M2437 bağlantısı için) |
| `src/159-stk2-malzeme.jsx` | İşlem geri al: teslim_al M2437 ile reddedilirse bağlantı kutusu (talep yetkisi = stok silme + Teslim Al; düzeltme bağlantısı yalnız sekme + `duzelt` varsa) |
| `src/159-stk2-hakedis.jsx` | ortak ret metinleri: M2450–M2459 |
| `src/159-stk2-kabul.jsx` | yetki düzenleyicisine «Hakediş düzeltme hazırla» (`hakedis.duzelt`) anahtarı (ad seçim) |
| `src/158-stk2-sahip.jsx` | yeni belirsiz taban sahiplik listesinde |
| `src/015-sabitler.jsx` | 1.744.921; 15. tur 1.744.922 |
| `src/159-stk2-hakedis3-duzeltme.jsx` (15. tur) | kesin belgede bakış satırı «Kesinleştirme anındaki bakiye · <bakış> bakışı: …» (`data-stk2-hkz-bakis-an="kesinlestirme"`) + not «… kayıtlıdır ve sonradan değişmez; güncel bakiye değildir (güncel bakiye cari kartındadır)»; taslakta «Kesinleşince …». Yalnız gösterim |
| `test/model2/a4d-sinama.js` | yalnız dışa aktarım (`kopyaH` vb.; ana blok `require.main` korumasına alındı) — sunucu sınamasının davranışı değişmedi |
| `test/model2/a4d-ekran.js` (YENİ) | gerçek PG + Chromium ekran sınaması (aşağıda); 15. turda A, F, D, R grupları + fikstürler (§6) |

## 2. Sınama sonuçları

Bütün ekran koşuları: şablon `den210_208`, A3 fikstürü + M4-2 + M4-3 + M4-4 (sunucu dosyaları değişmedi), Chromium `PW_CHROMIUM=/opt/pw-browsers/chromium`
(depodaki Playwright 1.56 kendi tarayıcısını bulamıyor; ortamın tarayıcısı verildi — uygulama ile ilgisiz).

| Koşu | Sonuç |
|---|---|
| `./yap.sh` (1.744.921) | rc=0, bütün denetimler temiz, «derleme OK» |
| `a4d-ekran.js` grup grup (ilk yazım) | Y 16/0 · H,K,M,E 19/0 · T,B 24/0 · I,C,S,U 15/0 — hepsi rc=0; ilk koşuda uygulama hatası çıkmadı |
| `a4d-ekran.js` tam (H4E-1g eklenmeden) | 71 ✓ / 0 ✗, rc=0 |
| `a4d-ekran.js` tam (H4E-1g eklendi) | rc=1, 71 ✓ / 1 ✗: H4E-1g — fikstürün SQL oturumu (`subOf`) ile ekran köprüsü (`epostaUuid`) aynı e-postadan FARKLI `auth.uid` türetiyor; fikstürle açılan taslak ekran kullanıcısının «kendi» taslağı sayılmadı. SINAMA hatası; taslak ekrandan hazırlanacak biçimde düzeltildi. Uygulama kodu değişmedi |
| `a4d-ekran.js` Y yeniden | 17 ✓ / 0 ✗, rc=0 |
| **`a4d-ekran.js` tam (son)** | **72 ✓ / 0 ✗, rc=0** (`test/model2/cikti/a4d-ekran.txt`) |
| `a4o-ekran.js` (onay ekranı; 158 sekme değişti) | 80 ✓ / 0 ✗ rc=0 (öncekiyle aynı) |
| `a4h-ekran.js` (taslak ekranı; ortak ret metinleri) | 57 ✓ / 0 ✗ rc=0 (aynı) |
| `a4e1-ekran.js` / `a4e2-ekran.js` (158 sekmeler) | 55 / 0 ve 55 / 0, rc=0 (aynı) |
| `a3e6-ekran.js` / `a3e5-ekran.js` / `a3-kabul-ekran.js` (malzeme «İşlem geri al» değişti) | 28 / 0, 38 / 0, 13 / 0 — rc=0 |
| **15. tur** `./yap.sh` (1.744.922) | rc=0, denetimler temiz |
| 15. tur `a4d-ekran.js A,F,D,R` 1. koşu | rc=1, 10 ✓ / 1 ✗ ÇÖKME: H4E-F2b «Yeni düzeltme…» düğmesini bekledi; F grubunun kullanıcısında (yalnız onay) düzeltme yetkisi yok, düğme hiç çizilmez (H4E-1b). SINAMA hatası; koşul kaldırıldı, sayı ayrıntıya yazılıyor |
| 15. tur `A,F,D,R` 2. koşu | rc=1, 28 ✓ / 2 ✗: H4E-4-DB1b / DM1b — sınama kayıtlı bakış dizisinde `bakiye_metni` aradı; kayıtta metin yok, okuma ucu `stk2_a4d_bakiye_metinli` ile üretir (M4-4). SINAMA hatası; karşılaştırma aynı sunucu işlevinin metnine çevrildi. Değerler (ekran = sunucu = cari kartı) ilk koşuda da doğruydu |
| **15. tur `a4d-ekran.js` tam (fikstür değişti, eski gruplar dahil)** | **101 ✓ / 0 ✗, rc=0** (72 eski + 29 yeni; `test/model2/cikti/a4d-ekran.txt`) |
| `KOSU_IS=4 ./test/kosu.sh` (1.744.921) | **rc=0** — birim testleri temiz; senaryolar **285 AYNI / 0 FARKLI** («tarayıcı testleri temiz») |

15. turda tam regresyon (kosu.sh ve öteki ekran sınamaları) TEKRARLANMADI: değişiklik yalnız 159-stk2-hakedis3-duzeltme gösterimi (etiket) ve sınama dosyası; sunucu değişmedi. Bu yüzden 1.744.922 için kosu.sh **ölçülmedi**.

Gerileme koşuları H4E-1g eklenmeden önceki sınama dosyasıyla, ama SON uygulama koduyla koşuldu (sonradan yalnız sınama dosyası değişti).

## 3. 236 §9 kabul ölçütleriyle karşılaştırma

| Ölçüt | Sonuç | Kanıt (a4d-ekran.txt) |
|---|---|---|
| H4E-1 yetki | **Karşılandı**: yalnız düzelt → sekme + «Yeni düzeltme…» + İptal, Kesinleştir / Reddet yok, doğrudan kesinleştir / red 42501; yalnız onay → Kesinleştir + Reddet, hazırla yok, doğrudan hazırla 42501; ikisi birden → KENDİ hazırladığını ekrandan kesinleştirir («siz hazırladınız» + «Kendi hazırladığınız…»); ücret görmeyen, Üretim görmeyen, yalnız talep yetkilisi, hakediş hazırlayıcı → sekme yok, liste / hazırla / kesinleştir / red 42501; doğrudan çağrılar hiçbir şey yazmadı | H4E-1a–g |
| H4E-2 hazırla | **Karşılandı**, bir alt madde **ölçülmedi**: net 0 satır seçilemez; yük `{istek, tur, gerekce, kalemler[{kaynak_satir_id, miktar}]}` — tutar yok (ağ kaydı); yanlış yönlü fiyat → sunucu M2453 metni ekranda; gerekçesiz gönderilemez. adım dışı miktar 15. turda ölçüldü (H4E-A2) | H4E-2a–c, A2 |
| H4E-3 önizleme | **Karşılandı**, bir alt madde **ölçülmedi**: kaynak kutusu «Kesin hakediş (değişmez)»; kalem farkları sunucuyla birebir; «KDV hesaplanmıyor»; önizlemede seçici yok; «ödendi» / «fazla ödeme» yok. farklı birimler 15. turda ölçüldü (H4E-A1/A3/A4) | H4E-3a, A1–A4 |
| H4E-4 bakiye yönü | **Karşılandı (15. tur; ilk turda sınırlıydı)**: D-B1 / D-M1 / Muhasebe / Resmi / USD / metin Resmi tutarı vakaları ekranda kuruldu, cari kartı EKRANI açıldı (H4E-4-D*). İlk tur: ekran metni sunucunun `bakiye_metni`'yle aynı; eksi düzeltme Borç → bakiye 12,5 artar (−287,5 → −275 «çalışana borç: 275 TRY»); istemcinin `cariBakiyeleri` kuralı (kaynak koddan aynen) kesinleşme öncesi ve sonrası sunucuyla eşit. 236'daki **D-B1 / D-M1 veri kurulumları ayrıca kurulmadı** (sunucu sınamasında ölçülmüştü); **cari kartı EKRANI açılmadı** — eşitlik istemci kuralının işleviyle ölçüldü | H4E-4a–c |
| H4E-5 kapsam | **Karşılandı**: Muhasebe kaynaklı → Genel + Resmi iki ayrı bakış; Resmi kaynaklı → yalnız Resmi; metinler sunucuyla aynı | H4E-5a/b |
| H4E-6 hesaplanamıyor | **Karşılandı**: USD satırlı carinin Genel bakışı «Bu kapsamda bakiye hesaplanamıyor: …», rakam yok; Kesinleştir düğmesi var; kesinleşti → tek fiş Borç 12,50 TRY Genel; kayıtlı bakış da hesaplanamıyor | H4E-6a/b |
| H4E-7 bayat | **Karşılandı**: araya ödeme → M2451, pencere kapandı, önizleme yeniden okundu, düzeltme / fiş / cari / talep sayıları aynı, kendiliğinden gönderim yok; yeniden onay → tek fiş | H4E-7a/b |
| H4E-8 aynı satıra iki taslak | **Karşılandı**: engel M2451, Kesinleştir çizilmedi, «iptal edip yeniden hazırlayın», Reddet var | H4E-8 |
| H4E-9 teslim türü | **Karşılandı**: iki kesin hakedişe bölünmüş teslim → talep satırından teslim türü taslak, yük `{istek, tur, islem_id, gerekce}`, iki kalem; A3 yetkisiz onaylayıcı → bilgi + 42501, hiçbir şey yazılmadı; A3 yetkili onaylayıcı → iki fiş, teslim geri alındı, talep karşılandı (karşılayan bu belge) | H4E-9a–f |
| H4E-10 talep | **Karşılandı**: A3 Teslim geri al → M2437 → bağlantı kutusu (tutar yok) → İptal talebi aç → tek açık talep; stok / fiş / cari / üretim / düzeltme sayıları aynı; ikinci talep M2458 «zaten açık»; red gerekçeli (gerekçesiz düğme kapalı) | H4E-10a–f |
| H4E-11 yanıt kaybı | **Karşılandı**, bir alt madde **ölçülmedi**: hazırla (yanıt kaybı + sayfa yenileme + doğrula), kesinleştir (ulaşmadı → doğrula aynı istek + gövde bir kez), red ve iptal (yanıt kaybı → doğrula, yeniden gönderim yok), talep aç (yanıt kaybı → aynı istek + gövde yeniden; sonuç ucu çağrılmadı) — her birinde tek belge / tek fiş / tek istek kaydı. sekme kapatıp yeniden açma 15. turda ölçüldü (H4E-F1) | H4E-11a–k, F1 |
| H4E-12 iki cihaz | **Karşılandı**: iki ayrı tarayıcı aynı anda; biri ok, öteki M2450 metni; tek fiş; kaybeden önizlemeyi yeniden okudu | H4E-12a/b |
| H4E-13 çevrimdışı | **Karşılandı**: kilit indi; Kesinleştir ve Sonucu doğrula tetiklense de istek gitmedi; bağlantı dönünce doğrula aynı kimlikle bir kez yazdı | H4E-13a–c |
| H4E-14 firma / kullanıcı değişimi | **Kullanıcı değişimi karşılandı** (öteki kullanıcının kaydı gösterilmedi / gönderilmedi; sahibine dönüşte aynı istek + gövde bir kez). **Firma değişimi 15. turda bu ekranda ölçüldü** (H4E-F2) | H4E-14a–c, F2 |
| H4E-15 kesin belge | **Karşılandı**: fişler + kayıtlı bakış; sonradan 7 TRY ödeme girince yeniden okunan kesin belgede metin aynı | H4E-15, H4E-4c |
| Son denetim | — | düzeltme + mali + hakediş denetim görünümleri 0 satır; A1–A3 denetimleri temiz | H4E-SON |

## 4. Seçimler ve sınırlar

- **Talep açmada «Sonucu doğrula»** sonuç ucunu ÇAĞIRMAZ: `stk2_hakedis_duzeltme_sonuc` var olmayan kayıtta okur yetkisi ister, yalnız talep
  yetkilisi buna sahip değil. Ekran aynı istek kimliği + aynı gövdeyi yeniden gönderir; sunucunun istek defteri ilk sonucu döndürür (H4E-11j ile
  ölçüldü: tek talep, tek istek kaydı). Seçim.
- **Kesin belgede bakiye**: canlı bakiye değil, kesinleşme anında fişe yazılmış bakış metni gösterilir (236 H4E-15). Seçim (belgede önerilmişti).
- **Çalışan adları** `kaynaklari` (düzelt) ya da `onay_listesi(true)` (onay) uçlarından gelir; kimlik ad yerine geçmez. Seçim.
- **M2437 kutusu** yalnız `teslim_al` geri almasında çıkar (öteki geri alma türleri M2437 vermez). Seçim.
- **Yetki anahtarı adı** «Hakediş düzeltme hazırla». Seçim.
- A3 geri alma görünümü (`stk2_uretim_geri_engel`) hakedişi bilmez: düğme etkin görünür, sunucu M2437 ile reddeder, ekran bunu bağlantı
  kutusuna çevirir. Görünümü değiştirmek yeni sunucu kapsamı olurdu; yapılmadı.
- Bayat önizleme reddinde (M2450 / M2451 / M2452 / M2454 / M2456 / M2458) ekran önizlemeyi ve listeyi yeniden okur, pencereyi kapatır, hiçbir
  şeyi kendiliğinden göndermez.
- Canlı veriyle hiçbir şey ölçülmedi; canlıya bağlanılmadı.

## 5. YEREL KABUL KAYDI (14 Aralık 2026, 15. tur)

Kullanıcı: "4.dilim ekranlarının ölçülen kapsamını yerel kabul kaydına al. Şu hedefli kontrolleri tamamla: … Canlı, main, yayın ve ücret taşıma
kapsam dışında."

**Kabul edilen:** 236 kapsamındaki düzeltme / iptal talebi ekranlarının bu raporda ÖLÇÜLEN kapsamı, yalnız yerelde. İstemci 1.744.922
(`src/159-stk2-hakedis3-duzeltme.jsx` ve §1'deki dosyalar), sunucu M4-4 md5 `dccc56db98fa449d1fb9fdb6f35fb1b1` (değişmedi), kanıt
`test/model2/cikti/a4d-ekran.txt` (101 ✓ / 0 ✗, rc=0) + §2'deki gerileme koşuları (1.744.921 kodu; 922'de yalnız etiket değişti) + §6 hedefli kontroller.

**Bu kayıt şunlar DEĞİLDİR:** canlıya, main'e, yayına ya da `surum.json`'a geçiş; ücret taşıma (51 aday dahil); "mali düzeltme tamamlandı",
"hakediş tamamlandı", "A4 tamamlandı". Canlı veriyle hiçbir şey ölçülmedi. 1.744.922 için kosu.sh ölçülmedi (§2). Kalan dilimler 5–10 başlanmadı
(wplan 229 §9 durum tablosu).

## 6. Hedefli kontroller (15. tur; a4d-ekran A, F, D, R grupları)

Fikstür: `den210_208`, PER.fasonP (A, F) ve ayrı temiz cari PER.fasonT («Sınama fason T», uydurma; D) — canlı / gerçek kişi adı yok.

### 6.1 Miktar adımı ve farklı birimler (A; kullanıcı yalnız düzelt yetkili)
- **FİKSTÜR MANİPÜLASYONU (seçim):** tek kesin hakedişte iki birim olsun diye ürünün ana birimi teslimler arasında Çift → Koli çevrildi
  (`stk2_urun_ayar_koru` tetikleyicisi yalnız bu adımda kapatılıp açıldı). Uygulamanın olağan yolu bunu ÜRETMEZ; amaç birim ayrımını ekranda görmek.
- H4E-A1: kaynak tablosunda «2 Çift» ve «1 Koli» ayrı satır, toplam miktar yok.
- H4E-A2: Çift satırına 0,5 (teslimde sabitlenen adım 1) → istek gitti, **sunucu M2453** «miktar teslimde sabitlenen miktar adımının (1) katı olmalı»
  → ekranda «Kaydedilmedi — tür / miktar adımı / …» + sunucu nedeni; taslak YAZILMADI; belirsiz kayıt yok. Ret kararı sunucunundur; ekran
  adımı kendisi denetlemez (seçim: kural tek yerde).
- H4E-A3/A4: 1 Çift + 1 Koli taslağı; önizlemede kalemler birimleriyle ayrı, kalem birim kimlikleri = sunucu = teslimde sabitlenen; «2 Çift/Koli» ya da
  «3 …» gibi birleşik miktar yok, «Farklı birimlerin miktarları toplanmaz» notu var; toplam yalnız tutar (−25).

### 6.2 Belirsiz işlem: sekme kapatma ve firma değişimi (F; kullanıcı yalnız onay yetkili)
- H4E-F1: kesinleştirme yanıtı kayboldu (sunucu işledi) → belirsiz, kayıt saklı; **sekme kapatılıp yeni sekme açıldı** → kayıt aynen (aynı istek +
  gövde), şerit görünür, açılışta kendiliğinden yazma da sonuç okuması da yok; «Sonucu doğrula» sonuç ucundan işlenmişi okudu, yeniden göndermedi;
  tek fiş, tek istek kaydı.
- H4E-F2: kesinleştirme ulaşmadı → belirsiz; **firma değişti** (aynı kullanıcı, başka proje kimliği) → ilk firmanın istek / düzeltme kimliği ekranda yok,
  şerit yok, ikinci firmanın kovası boş; ikinci firmaya giden hiçbir istekte saklı kimlik yok; yazma ve sonuç okuması gitmedi; başka-firma bildirimi
  yalnız SAYI (`{"firma":1,"kul":0}`); ilk firmaya dönüşte kayıt aynen, doğrula aynı istek + gövdeyle bir kez yazdı → tek fiş.
- Sınama düzeltmesi: ilk koşuda F2b «Yeni düzeltme…» düğmesinin kilitsizliğini bekledi; bu kullanıcıda düzeltme yetkisi yok (düğme çizilmez,
  H4E-1b). Koşul kaldırıldı, düğme sayısı ayrıntıda.

### 6.3 H4E-4 sayısal bakiye: sunucu = düzeltme ekranı = cari kartı EKRANI (D; kullanıcı onay yetkili)
Her vaka: kesin hakediş 2 × 12,5 = 25 (Alacak) → «önce» bakiye cari satırıyla hedefe getirildi (FİKSTÜR) → 2 adet eksi düzeltme (Borç 25) →
ekrandan kesinleştir → sayfa yenilenip Cari modülünde kartın şeridi okundu (model 1 `cariBakiyeleri`, gerçek ekran).

| Vaka | Kaynak defter | Önce | Sunucu önizleme = düzeltme ekranı | Cari kartı önce → sonra | Kesin belge satırı |
|---|---|---|---|---|---|
| D-B1 | Genel | Genel −30 | «çalışana borç: 5 TRY» | −30 ₺ → −5 ₺ (Resmi değişmedi) | «Kesinleştirme anındaki bakiye · Genel bakışı: … borç: 5 TRY» |
| D-M1 | Genel | Genel 0 | «çalışandan alacak: 25 TRY» | 0 ₺ → +25 ₺ | «… Genel bakışı: … alacak: 25 TRY» |
| Muhasebe | Muhasebe | Genel −30, Resmi 0 | iki bakış: Genel «borç 5», Resmi «alacak 25» | Genel −5 ₺, Resmi +25 ₺ | iki satır |
| Resmi | Resmi | Resmi −30 | yalnız Resmi «borç 5» | Resmi −5 ₺; Genel değişmedi | «… Resmi bakışı: …» |
| USD (desteklenmeyen) | Genel | Genel −30 TRY + 40 USD | «hesaplanamiyor», metin rakamsız («TRY dışı bakiyesi var (USD); kur çevrimi yapılmaz») | kart Genel «-30 ₺ · +40 $» — para birimi başına ayrı, birleşik sayı yok | kesinleştirilmedi; taslak reddedildi |
| Metin Resmi tutarı (desteklenmeyen) | Resmi | Muhasebe Alacak 4, `resmiTutar` metin "3" | «hesaplanamiyor», rakamsız («Resmi tutarı sayı olarak okunamayan Muhasebe kaydı var») | **ölçüm:** kart Resmi «-3 ₺», Genel «-34 ₺» | kesinleştirilmedi |

- Kayıtlı metin = sunucunun okuma ucunun metni (`stk2_a4d_bakiye_metinli`, kayıtlı dizi metinsizdir). İlk koşuda sınama metni kayıtlı dizide aradı
  (H4E-4-DB1b / DM1b ✗) — sınama hatası, değerler o koşuda da eşitti; düzeltildi.
- **Bulgu (düzeltilmedi, kapsam dışı):** metin `resmiTutar` vakasında düzeltme ekranı ve sunucu rakam üretmez, ama model 1 cari kartı metni sayıya
  çevirip «-3 ₺» gösterir. Kaynakta görülen model 1 yazma yolları `resmiTutar`'ı sayı yazar (`stokYuvarla` / `kuruslaYuvarla`: 078, 207, 265, 338; tüm yollar tek tek denetlenmedi); bu biçimi
  fikstür üretti. Canlıda metin `resmiTutar` olup olmadığı **ölçülmedi** (canlıya bağlanılmadı). Cari kartı bu turun ekranı değil; değişiklik yapılmadı.

### 6.4 «Kesinleştirme anındaki bakiye» etiketi (1.744.922)
Kesin belgedeki her bakış satırı «Kesinleştirme anındaki bakiye · <bakış> bakışı: …» (`data-stk2-hkz-bakis-an="kesinlestirme"`); üstünde not
«Kesinleştirme anındaki bakiye kayıtlıdır ve sonradan değişmez; güncel bakiye değildir (güncel bakiye cari kartındadır).» Taslak önizlemesinde
«Kesinleşince …». D vakalarında her kesin belgede ölçüldü (H4E-4-D*b); eski H4E-15 (sonradan ödeme → kayıtlı metin aynı) geçti.

### 6.5 Talep: yalnız talep yetkilisi, aynı istekle yeniden gönderim, güncel yetki + sahiplik (R)
- H4E-R1: kullanıcı yalnız talep yetkili (Üretim görüntüle + Teslim Al + Stok silme; düzelt / onay / ücret YOK): **«Hakediş düzeltme» sekmesi YOK**;
  A3 «Geri al» → M2437 kutusu «İptal talebi aç» ile → talep açıldı (yanıt kaybı → belirsiz, kayıt saklı); sunucuda tek talep. Yani talep M2437
  üzerinden açılabiliyor; mali düzeltme sekmesini görmek gerekmiyor.
- H4E-R2: stok silme yetkisi geri alındı → «Sonucu doğrula» aynı istek + gövdeyi gönderdi, sunucu GÜNCEL yetkiyi denetledi → 42501; ekranda
  «Doğrulanamadı … KORUNUYOR»; kayıt aynen; sonuç ucu çağrılmadı; hâlâ tek talep.
- H4E-R3: başka kullanıcı (talep yetkili) aynı istek + gövdeyle gönderdi → M2426 «başka bir kullanıcıya ait»; yanıtta ilk kullanıcının talep kimliği yok;
  sonuç ucu da null döndü; yeni talep yazılmadı.
- H4E-R4: yetki geri verildi → doğrula aynı istek + gövde → sunucu ilk sonucu döndürdü → ok; tek açık talep, tek istek kaydı, kayıt temizlendi.

### 6.6 Hâlâ ölçülmeyenler
- 1.744.922 ile kosu.sh ve öteki ekran sınamaları (değişiklik yalnız gösterim; tekrar edilmedi).
- Canlı veri (metin `resmiTutar` var mı; gerçek cari kartları) — canlıya bağlanılmadı.
- EUR ya da başka para birimi vakası (yalnız USD kuruldu; kural para biriminden bağımsız «TRY dışı»).
- Telefon / tablet görünümü bu ekranda ölçülmedi.
