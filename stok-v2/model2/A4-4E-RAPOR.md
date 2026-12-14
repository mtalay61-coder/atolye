# A4-4E — Hakediş düzeltme / iptal talebi ekranları (YEREL) — rapor

Tarih: 14 Aralık 2026 · Dal: `claude/model2-yerel` · İstemci **1.744.921** (yalnız yerel test paketi; main / yayın / surum.json YOK; HTML commit'lenmez).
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
| `src/015-sabitler.jsx` | 1.744.921 |
| `test/model2/a4d-sinama.js` | yalnız dışa aktarım (`kopyaH` vb.; ana blok `require.main` korumasına alındı) — sunucu sınamasının davranışı değişmedi |
| `test/model2/a4d-ekran.js` (YENİ) | gerçek PG + Chromium ekran sınaması (aşağıda) |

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
| `KOSU_IS=4 ./test/kosu.sh` (1.744.921) | **rc=0** — birim testleri temiz; senaryolar **285 AYNI / 0 FARKLI** («tarayıcı testleri temiz») |

Gerileme koşuları H4E-1g eklenmeden önceki sınama dosyasıyla, ama SON uygulama koduyla koşuldu (sonradan yalnız sınama dosyası değişti).

## 3. 236 §9 kabul ölçütleriyle karşılaştırma

| Ölçüt | Sonuç | Kanıt (a4d-ekran.txt) |
|---|---|---|
| H4E-1 yetki | **Karşılandı**: yalnız düzelt → sekme + «Yeni düzeltme…» + İptal, Kesinleştir / Reddet yok, doğrudan kesinleştir / red 42501; yalnız onay → Kesinleştir + Reddet, hazırla yok, doğrudan hazırla 42501; ikisi birden → KENDİ hazırladığını ekrandan kesinleştirir («siz hazırladınız» + «Kendi hazırladığınız…»); ücret görmeyen, Üretim görmeyen, yalnız talep yetkilisi, hakediş hazırlayıcı → sekme yok, liste / hazırla / kesinleştir / red 42501; doğrudan çağrılar hiçbir şey yazmadı | H4E-1a–g |
| H4E-2 hazırla | **Karşılandı**, bir alt madde **ölçülmedi**: net 0 satır seçilemez; yük `{istek, tur, gerekce, kalemler[{kaynak_satir_id, miktar}]}` — tutar yok (ağ kaydı); yanlış yönlü fiyat → sunucu M2453 metni ekranda; gerekçesiz gönderilemez. **Adım dışı miktar** (M2453'ün miktar kolu) ekranda ölçülmedi | H4E-2a–c |
| H4E-3 önizleme | **Karşılandı**, bir alt madde **ölçülmedi**: kaynak kutusu «Kesin hakediş (değişmez)»; kalem farkları sunucuyla birebir; «KDV hesaplanmıyor»; önizlemede seçici yok; «ödendi» / «fazla ödeme» yok. **Farklı birimlerin birleşmemesi** ekranda ölçülmedi (fikstürde tek birim) | H4E-3a |
| H4E-4 bakiye yönü | **Sınırlı karşılandı**: ekran metni sunucunun `bakiye_metni`'yle aynı; eksi düzeltme Borç → bakiye 12,5 artar (−287,5 → −275 «çalışana borç: 275 TRY»); istemcinin `cariBakiyeleri` kuralı (kaynak koddan aynen) kesinleşme öncesi ve sonrası sunucuyla eşit. 236'daki **D-B1 / D-M1 veri kurulumları ayrıca kurulmadı** (sunucu sınamasında ölçülmüştü); **cari kartı EKRANI açılmadı** — eşitlik istemci kuralının işleviyle ölçüldü | H4E-4a–c |
| H4E-5 kapsam | **Karşılandı**: Muhasebe kaynaklı → Genel + Resmi iki ayrı bakış; Resmi kaynaklı → yalnız Resmi; metinler sunucuyla aynı | H4E-5a/b |
| H4E-6 hesaplanamıyor | **Karşılandı**: USD satırlı carinin Genel bakışı «Bu kapsamda bakiye hesaplanamıyor: …», rakam yok; Kesinleştir düğmesi var; kesinleşti → tek fiş Borç 12,50 TRY Genel; kayıtlı bakış da hesaplanamıyor | H4E-6a/b |
| H4E-7 bayat | **Karşılandı**: araya ödeme → M2451, pencere kapandı, önizleme yeniden okundu, düzeltme / fiş / cari / talep sayıları aynı, kendiliğinden gönderim yok; yeniden onay → tek fiş | H4E-7a/b |
| H4E-8 aynı satıra iki taslak | **Karşılandı**: engel M2451, Kesinleştir çizilmedi, «iptal edip yeniden hazırlayın», Reddet var | H4E-8 |
| H4E-9 teslim türü | **Karşılandı**: iki kesin hakedişe bölünmüş teslim → talep satırından teslim türü taslak, yük `{istek, tur, islem_id, gerekce}`, iki kalem; A3 yetkisiz onaylayıcı → bilgi + 42501, hiçbir şey yazılmadı; A3 yetkili onaylayıcı → iki fiş, teslim geri alındı, talep karşılandı (karşılayan bu belge) | H4E-9a–f |
| H4E-10 talep | **Karşılandı**: A3 Teslim geri al → M2437 → bağlantı kutusu (tutar yok) → İptal talebi aç → tek açık talep; stok / fiş / cari / üretim / düzeltme sayıları aynı; ikinci talep M2458 «zaten açık»; red gerekçeli (gerekçesiz düğme kapalı) | H4E-10a–f |
| H4E-11 yanıt kaybı | **Karşılandı**, bir alt madde **ölçülmedi**: hazırla (yanıt kaybı + sayfa yenileme + doğrula), kesinleştir (ulaşmadı → doğrula aynı istek + gövde bir kez), red ve iptal (yanıt kaybı → doğrula, yeniden gönderim yok), talep aç (yanıt kaybı → aynı istek + gövde yeniden; sonuç ucu çağrılmadı) — her birinde tek belge / tek fiş / tek istek kaydı. **Sekme kapatıp yeniden açma ölçülmedi** (yalnız sayfa yenileme; kalıp 1.744.920'de onay ekranında ölçülmüştü) | H4E-11a–k |
| H4E-12 iki cihaz | **Karşılandı**: iki ayrı tarayıcı aynı anda; biri ok, öteki M2450 metni; tek fiş; kaybeden önizlemeyi yeniden okudu | H4E-12a/b |
| H4E-13 çevrimdışı | **Karşılandı**: kilit indi; Kesinleştir ve Sonucu doğrula tetiklense de istek gitmedi; bağlantı dönünce doğrula aynı kimlikle bir kez yazdı | H4E-13a–c |
| H4E-14 firma / kullanıcı değişimi | **Kullanıcı değişimi karşılandı** (öteki kullanıcının kaydı gösterilmedi / gönderilmedi; sahibine dönüşte aynı istek + gövde bir kez). **Firma değişimi bu ekranda ölçülmedi** (aynı sahiplik deposu `158-stk2-sahip`; firma değişimi a4e1 K ve a4o H3E-17'de ölçülmüştü) | H4E-14a–c |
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

## 5. Kabul durumu

Bu tur yerel uygulama + yerel ölçümdür. Ekranların yerelde kabulü kullanıcının kararıdır; bu raporda **kabul kaydı YOK**.
