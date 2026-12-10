# 199 — Üretim silme koruması (9 Aralık; aday 1.744.433, geri dönüş 1.744.434)

Durum: **taslak, uygulanmadı.** Canlı SQL çalıştırılmadı, `surum.json` değişmedi, main'e birleştirilmedi. Dal:
`claude/uretim-silme-koruma` (main `3d63b45` üzerinden; renk açı dalından BAĞIMSIZ). Taslak PR:
https://github.com/mtalay61-coder/atolye/pull/422 (kullanıcı isteğiyle açıldı; kurulum / yayın YOK).

"Tamamlandı" bu belgede yalnız **uygulama ve yerel sınama turunun** bittiği anlamına gelir. İptal fiş kuralı 9 Aralık'ta karara
bağlandı ve sunucu 199 aynı gün kullanıcı isteğiyle ("199'u onayladığım kurala göre düzelt") karara uyduruldu (aşağıda: işaretli
ayrım, zaman damgası YOK). Açık: istemcideki iki ekran metni kararla çelişiyor (aşağıda, değiştirilmedi), birleşme sırası ve birleşik
aday (en altta), kurulum ve etkinleştirme — her biri ayrı kullanıcı onayı bekler.

## İstek ve kararlar

Kullanıcı (9 Aralık): "Hareketi olan üretimin kolay silinmemesi lazım. Mantık olarak yapılan üretim geri alınamaz, sadece deneme
verisinde silmek doğru. Yanlışlıkla tıklama ile veya yanlış personele verme durumunda başlamamış üretim adımı geri alınabilir. Buna
mantık geliştirelim, bu kadar basit silinememesi lazım."

Kullanıcının seçtiği dört karar (DEVAM-NOTU "ÜRETİM SİLME KORUMASI — KARARLAR"):

| Konu | Karar |
|---|---|
| Silme kuralı | **Hiç iş verilmemişse** silinir. Verilmiş ama teslim alınmamış iş önce "İş vermeyi iptal et" ile geri alınır. Teslimi olan üretim hiç silinmez. |
| Deneme verisi | **Yalnız demo firma** serbest. Gerçek firmada Yönetici dahil kimse hareketli üretimi silemez. |
| Teslimi geri al | **Kalsın, onaylı olsun** — onay paneli + yetki. |
| Uygulama | **Ekran + sunucu** — istemci kuralı + kullanıcının çalıştıracağı ayrı SQL. |

## Bugünkü durum (ÖNCE, ölçüldü)

`uretim_sil` (12) yetkisi olana — Yönetici her zaman — tamamlanmış üretimi tek onayla sildiriyor: fişleri `fis_iptal_toplu` ile
iptal ediyor, sonra üretimi siliyor. Ölçüm (`claude-199-sunucu.js` ONCE, s4 = tamamlanmış + stoğa eklenmiş üretim, 199 YOK): üretim
silindi, 2 fiş iptal edildi, 3 stok + 2 cari hareketi iptal. Mevcut `uretim_silme_koru` (KR010) bu yolu durdurmuyor, çünkü
`uretim_sil` fişleri aynı işlemde ÖNCE iptal ediyor (o koruma "yarım silme" için yazılmıştı, "silinmesin" için değil).
Ekranda: "Üretimi sil" yetki denetimsiz çiziliyordu; ilerlemiş üretimde panel "Evet, Sil (cari/stok kayıtları dahil)" sunuyordu.

## Kural

| Durum | Ekran (1.744.433) | Sunucu (199) |
|---|---|---|
| Hiç iş verilmemiş, fiş / hareket yok | silinir | geçer |
| Adım personele verilmiş (atama ya da eski JSON'da `verildiMi`), teslim yok | panel nedeni yazar: "önce İş vermeyi iptal et" | **KR159** |
| Geçerli teslim: tamamlanmış adım / atama, stoğa eklenmiş mamul, üretime bağlı GEÇERLİ stok fişi / stok hareketi / cari hareketi — "geçerli" = iptal edilmemiş ya da BU işlemde iptal edilmiş (silmenin kendi iptali korumayı aşamaz). Önceden iptal edilmiş fiş / hareket sayılmaz | panel nedeni yazar: "teslim yanlışsa Teslimi geri al" | **KR158** |
| Demo firma | serbest (eski davranış, ilerlemiş üretimde "deneme verisi" notu) — tarayıcıda doğrulandı (`ekran-demo.txt`) | — (demo sunucusuz) |
| Üretim silme yetkisi yok | "Üretimi sil" hiç çizilmez | `stk_yetki` 42501 (değişmedi) |
| SQL Editor / bakım (JWT yok) | — | muaf (12 korumalarıyla aynı; bilinçli elle temizlik). Uygulama isteğinden ulaşılamadığı ölçüldü (P12, aşağıda) |

Teslim izi verilmiş işten önce denetlenir (ikisi birlikteyse ileti "teslim"dir; iş iptal edilse de silinmeyeceği için).

### KARAR (9 Aralık): iptal edilmiş fiş geçmişi tek başına silmeyi engellemez

Kullanıcı (9 Aralık, aynen): "Üretim kuralı: Geçerli teslimi olan üretim silinmesin. Teslimler “Teslimi geri al” ile geri
alındıktan ve açık işler “İş vermeyi iptal et” ile kaldırıldıktan sonra üretim silinebilsin. İptal edilmiş fişin geçmişte bulunması
tek başına silmeyi engellemesin. Ancak silme işlemi teslim fişlerini kendiliğinden iptal ederek bu korumayı aşamasın."

Önceki öneri (iptal fiş de engellesin) bu kararla KAPANDI ve uygulanmayacak.

**UYGULAMA (9 Aralık, ikinci tur — kullanıcı: "199'u onayladığım kurala göre düzelt … Yalnız zaman damgası eşitliğine dayanan
kırılgan bir ayrım kullanma"):**

- "Bu işlemde iptal edildi" bilgisi bir **işarettir**, zaman değil: `stk_fis` / `stk_hareket` / `car_hareket` satırı üretime bağlıyken
  `iptal` false → true olduğunda AFTER UPDATE tetikleyicisi `uretim_iptal_isaret` (işlev `uretim_iptal_isaretle`, çağıranın yetkisiyle,
  `search_path = pg_catalog, pg_temp`) satırın kimliğini (`F` / `S` / `C` önekiyle) işleme yerel ayara (`uretim.bu_islemde_iptal`,
  `set_config(…, true)`) ekler. Silme denetimi `not iptal OR işarette` olanları sayar.
- Neden zaman damgası değil: `iptal_zamani = now()` eşitliği, aynı işlemde önceden yazılmış bir zamanla ya da saat / işlem başı
  farkıyla yanlış sınıflandırabilir. İşaret yalnız bu işlemde gerçekten olan geçişi kaydeder; işlem bitince boşalır; SAVEPOINT geri
  alınırsa o alt işlemde eklenen işaret de geri alınır (PostgreSQL ayar yığını; P13 d ölçüldü). İç içe güvenlik tanımlı işlevlerden
  (`uretim_sil` → `fis_iptal_toplu` → `fis_iptal`) çıkışta işaret korunur (P13 b/c/e ölçüldü).
- İşaret yalnız denetimi SIKILAŞTIRIR. Uygulama ayarı değiştiremez: PostgREST istemciye SET / `set_config` vermez; işareti yazan tek
  işlev tetikleyici işlevidir ve uygulama rollerine kapalıdır (P12 ölçüldü).
- Önceki xmin / işlem kimliği yaklaşımı denenmedi: plpgsql alt işlemlerinde (EXCEPTION blokları) satırın xmin'i üst işlem kimliğinden
  farklı olur.

| Katman | Karar | Kod (bu tur) | Ölçüm |
|---|---|---|---|
| Sunucu 199 | önceden iptal edilmiş fiş / hareket tek başına engellemez | yalnız geçerli + bu işlemde iptal edilen sayılır | P5 üç yolda siliyor; ekran adım 3 |
| Sunucu 199 | silme işlemi teslim fişini kendisi iptal edip korumayı aşamaz | işaret | P3 / P4 (`uretim_sil` KR158, fiş iptal edilmez), P13 a–e KR158; işaretsiz kontrol kopyasında `uretim_sil` SİLİYOR (işaret gerekli) |
| Sunucu 199 | açık iş varken silinmez | atama / JSON `verildiMi` → KR159 | P2, P5b, ekran adım 1b |
| İstemci `uretimSilmeEngeli` | aynı | yalnız iptal edilmemiş hareketleri bilir; "Teslimi geri al" (079) hareketleri yerelden siler, tamamlandı / stoğa eklendi işaretini sıfırlar | ekran akışı 11/0: geri al → "verilmiş iş" paneli → iş iptali → "Evet, Sil" → sunucu siler |

**İSTEMCİ METNİ KARARA UYDURULDU (10 Aralık, kullanıcı: "İki ekran metnini ve eski yorumu mevcut iş kapsamında düzelt … sırf metin
için ayrıca aday ve geri dönüş zinciri açma"):**
- `src/310-uretimkarti.jsx` "Teslimi geri al" onay paneli: eski "Teslim geçmişi olduğu için bu üretim bundan sonra da silinemez" →
  kullanıcının metni aynen: "Teslim geri alınır. Üretimi silmek için kalan tüm teslimlerin geri alınması ve açık işlerin iptal edilmesi gerekir."
- Teslim engeli paneli (076 `metin` + 310 alt satır): eski "Bu üretim yapılmış … teslim / fiş geçmişi olan üretim silinemez" ve "Yapılmış
  üretim kaydı geri alınamaz; yalnız hiç iş verilmemiş üretim silinir" → "Bu üretimin geçerli teslimi var (…) — geçerli teslimi olan üretim
  silinemez. Silmek için önce kalan tüm teslimleri "Teslimi geri al" ile geri alın, sonra açık işleri "İş vermeyi iptal et" ile kaldırın."
  + "Geri alınan teslimin iptal fişi kayıtta kalır; silmeyi engellemez." (Toast da aynı `metin`i kullanır.)
- `src/076-uretim-sil.jsx` başlık ve "teslim izi" yorumları karara göre yeniden yazıldı; birim testinin "sunucu iptal fişi sayar"
  etiketi düzeltildi (beklenti aynı: ekran durumundaki her hareket sayılır, ekran durumu yalnız geçerli hareketi tutar).
- Davranış değişmedi; yeni özellik yok.
- **SÜRÜM:** `SURUM` artırılmadı, 433 / 434 HTML'i YENİDEN DERLENMEDİ (kullanıcı: sırf metin için yeni aday zinciri açılmaz). Commit'li
  `atolye-erp-v1.744.433.html` bu metin düzeltmesini İÇERMEZ (eski metinler). Düzeltme `src/`'de; renk dalıyla birleşik aday derlendiğinde
  o derlemeye girer. `yap.sh` geçici kopyada koşuldu: bütün denetimler temiz, sonra kendi korumasıyla durdu ("433 commit'lenmiş, src/
  değişmiş — SURUM'u artır") — commit'li HTML'e yazılmadı.

## Dosyalar

- `199-uretim-silme-koruma-uygula.sql` — `public.uretim_hareketli_silme_koru()` + BEFORE DELETE tetikleyicisi
  `a_uretim_hareketli_silme_koru` (ad sırasıyla `uretim_silme_koru`'dan önce); `public.uretim_iptal_isaretle()` + üç AFTER UPDATE OF
  iptal tetikleyicisi `uretim_iptal_isaret` (`stk_fis`, `stk_hareket`, `car_hareket`). Önkoşul: 12 kurulu. Veriye dokunmaz; iki kez
  çalıştırılabilir (s1 / s3 / s4 kopyalarında denendi).
- `199-uretim-silme-koruma-geri-al.sql` — dört tetikleyici + iki işlev kaldırılır; 12 korumaları kalır. Veriye dokunmaz.
- İstemci: `src/076-uretim-sil.jsx` (`uretimSilmeEngeli`, `uretimSil` kapısı — 075 onay yolu da buradan geçer), `src/310-uretimkarti.jsx`
  (silme paneli, "Teslimi geri al" iki yerde + "Bu Ara Prosesi Geri Al" onay paneli), `src/100-app.jsx` (yetki: `uretim` › `silme`),
  `src/078-fis-kes.jsx` (`planKaydiHataMetni` KR158 / KR159'u kesmeden gösterir).

## Sınamalar

Sunucu (`test/inceleme/claude-199-sunucu.js`, yerel PostgreSQL, zincir 3369 kopyaları, Yönetici JWT'si): **49 geçti, 0 kaldı**
(`test/inceleme/uretim-silme-199/sunucu.txt`; işaretli 199 ile tam koşu. P5 beklentisi BİLİNÇLİ OLARAK TERSİNE ÇEVRİLDİ — eskiden
KR158'i ölçüyordu; P5b, P13 ve P12'deki işaret denetimi yeni).

| | Senaryo | Sonuç |
|---|---|---|
| ONCE | 199 yok, s4 tamamlanmış | silindi, 2 fiş iptal (korunacak durum) |
| P1 | s1 iş verilmemiş — `uretim_sil`, `uretim_plan_geri_al`, REST DELETE | üçü de siliyor |
| P2 | s2 verilmiş iş — üç yol | üçü de KR159, hiçbir kayıt değişmedi; 196 ile iş iptal → `uretim_plan_geri_al` siliyor |
| P3 | s3 kısmi teslim — üç yol | KR158, fiş iptal EDİLMEDİ, hiçbir kayıt değişmedi |
| P4 | s4 tamamlanmış — üç yol | KR158, hiçbir kayıt değişmedi |
| P5 | s3 + teslim ÖNCEDEN (ayrı işlemde `fis_iptal_toplu`) geri alınmış + atamalar / JSON temizlenmiş (sunucu düzeyi hazırlık) — üç yol | üçü de siliyor; iptal fiş iz olarak kalıyor (karar) |
| P5b | s3 + teslim önceden geri alınmış, atamalar AÇIK | üç yol KR159, hiçbir kayıt değişmedi (iptal fiş KR158 vermiyor) |
| P13 | korumayı aynı işlemde aşma: fiş geçerli, başka iz yok — a) iptalsiz REST DELETE, b) aynı işlemde `fis_iptal_toplu` → DELETE, c) SAVEPOINT içinde iptal + RELEASE → DELETE, d) SAVEPOINT içinde iptal + ROLLBACK TO → DELETE, e) iptal → `uretim_sil` | beşi de KR158, hiçbir kayıt değişmedi; işaret b/c'de 4 kimlik (1 fiş, 2 stok, 1 cari), d'de boş. Kontrol: işaret tetikleyicileri kaldırılmış kopyada `uretim_sil` geçerli teslimi SİLİYOR — ret işaretin eseri |
| P6 | JWT yok (SQL Editor) | muaf, siliniyor |
| P7 | uygula + geri al | tetikleyici yok, 199 öncesi davranış |
| P8 | eşzamanlı, **iş verme önce**: A atama ekliyor (açık işlem), B `uretim_sil` | B bekliyor; A commit → B KR159, iş ve üretim yerinde |
| P9 | eşzamanlı, **silme önce**: B `uretim_sil` / REST DELETE (açık işlem), A iş veriyor (`alt_yaz`, istemcinin yolu) | A bekliyor; B commit → A FK 23503 ile düşüyor; üretim 0, atama 0, **sahipsiz atama / fiş / stok / cari 0** (bütün veritabanında) |
| P10 | eşzamanlı, **silme önce**: B `uretim_sil` / REST DELETE (açık), A teslim fişi kesiyor (`fis_kes`, s3'teki gerçek teslim fişiyle aynı yük: tüketim + mamul girişi + işçilik) | A bekliyor; B commit → A KR010 ("Üretim silinmiş"); **sahipsiz fiş / stok / cari hareketi 0** |
| P11 | eşzamanlı, **teslim önce**: A `fis_kes` (açık), B `uretim_sil` / REST DELETE / `uretim_plan_geri_al` | B bekliyor; A commit → `uretim_sil` ve `uretim_plan_geri_al` KR010 ("Silme sırasında üretime yeni fiş yazıldı"), REST DELETE KR158; teslim fişi (1), 2 stok + 1 cari hareketi ve üretim yerinde |
| P12 | JWT muafiyeti uygulama isteğinden aşılabilir mi (s4, gerçek `authenticated` / `anon` rolleriyle, `SET LOCAL ROLE`) | aşağıda — 10 durumun hiçbirinde silinmedi; muafiyeti açabilen çağrılabilir işlev yok |

### Gerçek ekran akışı (`test/inceleme/claude-199-ekran.js` → `uretim-silme-199/ekran.txt`): **13 geçti, 0 kaldı**

Gerçek PostgreSQL (s3 kopyası + 196 + işaretli 199), test paketi güncel `src/`'den (10 Aralık metin düzeltmesiyle), Ali (Yönetici), kartın
gerçek düğmeleri. Ek denetim: onay panelinde kullanıcının metni AYNEN var; engel paneli silme yolunu yazıyor; eski çelişen metinlerin hiçbiri yok.

| Adım | Ekran | Sunucu (her adımdan sonra ölçüldü) |
|---|---|---|
| 0 Üretimi sil (geçerli teslim: 4 adet teslim, fiş ÜRT-261207001) | panel "teslim" nedeni, "Evet, Sil" yok | ekranı atlatan REST DELETE (Yönetici JWT) → **KR158**; hiçbir kayıt değişmedi |
| 1 Teslimi geri al (onay paneli → Evet) | `rpc/fis_iptal_rez` | fiş iptal, geçerli stok / cari hareketi 0; atama 4 → teslimsiz, üretim yerinde |
| 1b Üretimi sil | panel "verilmiş iş" nedeni | REST DELETE → **KR159** (önceden iptal edilmiş fiş KR158 VERMİYOR) |
| 2 İş vermeyi iptal et × 2 atama (onay → Evet) | `rpc/is_verme_iptal` × 2 | atama 0 |
| 3 Üretimi sil (sayfa yenilenmeden) | "Evet, Sil" → `rpc/uretim_plan_geri_al` | üretim silindi, `uretim_silinen` izi 1, iptal fiş ÜRT-261207001 kayıtta; yeniden yüklemede üretim geri gelmedi; sayfa hatası yok |

### JWT muafiyeti (P12) — neye dayanıyor, neye dayanmıyor

199'un muafiyeti (`auth.jwt() is null`) 12'deki `uretim_silme_koru`, `uretim_bag_koru` ve `stk_istemci_koru` ile aynı. Ölçülen:

| Oturum (rol · `request.jwt.claims`) | `uretim_sil` | REST DELETE |
|---|---|---|
| `authenticated` · Yönetici | KR158 | KR158 |
| `authenticated` · `{role}` (e-postasız) | 42501 (`stk_yetki`) | 42501 (`b3a_yazma_koru`) |
| `authenticated` · `{}` | 42501 (`stk_yetki`) | KR158 (b3a `role` iddiası olmayınca atlıyor; 199 durduruyor) |
| `anon` · `{role: anon}` | 42501 (işlev izni yok) | 42501 (tablo izni yok) |
| `anon` · claims HİÇ YOK | 42501 (işlev izni yok) | 42501 (tablo izni yok) |

Ayrıca: uygulamanın (`authenticated` / `anon`) çağırabildiği `public` işlevlerinin hiçbiri `set_config('request.…')` çağırmıyor
(0). Dinamik SQL kullanan çağrılabilir beş işlev (`alt_yaz`, `fis_bag_coz`, `site_kayit_onayla_yeni_cari`, `tanim_renk_ad_degistir`,
`uretim_planla`) tablo adını sabit listeden alıyor, değerleri `%I` / `%L` ile tırnaklıyor; `alt_yaz` yalnız `siparis_kalemleri` ve
`uretim_atamalari` yazar (`uretim` değil).

Bu yerel ölçümün DAYANMADIĞI, Supabase'in kendi davranışı olan varsayım (canlıda ayrıca doğrulanmadı): PostgREST
`request.jwt.claims`'i her istekte doğrulanmış belirteçten kurar (yayımlanabilir / anon anahtar da `role` taşıyan bir belirtece
çevrilir), istemci bu ayarı başlıkla değiştiremez ve `pg_catalog` (`set_config`) API'ye açık şemalarda değildir. Varsayım bozulsa
bile claims'siz istek `anon` rolüyle gelir; yukarıdaki son satır `anon`'un üretim silemediğini gösteriyor. `authenticated` rolüyle
claims'siz istek PostgREST'te oluşamaz (rol belirteçteki `role` iddiasından seçilir).

İstemci: `test/birim-uretim-silme.js` 18/18 (kosu.sh'a eklendi). Tam koşu (`test/inceleme/uretim-silme-199/kosu.txt`): tarayıcı
testleri temiz, FARK yok, surum-sirasi 0 kaldı, rc 0. Bilerek değişen: `altin-sapma-silinen-uretim.txt` — tohumdaki 1001 üretimi teslim
alınmış (Kesim tamamlandı, stoğa eklendi, 2 stok + 1 cari hareketi); artık silinmez, panel `data-uretim-sil-engel="teslim"` gösterir,
"Evet, Sil" yok; üretim ve 1001 ölçümü kalır (var olmayan 9999'un sapmadan dışlanması aynı senaryonun ilk ölçümünde sınanmaya devam ediyor).
`senaryo-uretim` / `senaryo-fis-defteri-bayat`: "Geri Al"dan sonra onay "Evet" adımı eklendi, altın değişmedi.
İlk koşuda bulunan hata düzeltildi: 433'ün sürüm geçmişi kaydında `degisen` alanı eksikti, sürüm geçmişi ekranı çöküyordu
(`senaryo-github-yayin` FARK) — eklendi, AYNI.

Derlemeler: `atolye-erp-v1.744.433.html` sha256 `e62d3b3619b8dc71a989c84e840e55b189fdec54a639b175577f19606c70289e`;
`atolye-erp-v1.744.434.html` (370 kodu) sha256 `3eb3a030957341623c4ca113002fdd7f305ab414b6f531ddc00eca2442c17146` — 370'ten farkı yalnız
sürüm metinleri (`fark-370-434.diff`, 18 satır). Demo firma yolu tarayıcıda bir kez doğrulandı (`test/inceleme/ekran-uretim-silme-demo.js` → `ekran-demo.txt`, 8/0): aynı tohum
(1001 teslimli) gerçek firma seçimiyle açılınca panel `teslim` engeli, "Evet, Sil" yok, 1001 kalıyor; `firma:secim = {demo:true}` ile
açılınca DEMO şeridi, engel yok, "Evet, Sil" + "Deneme verisi" notu, 1001 siliniyor, buluta hiç istek yok. Sınama paketi `src/`'den
derlenir (test/derle.js + paket-test.js), commit'li 433 HTML'inin kendisi açılmadı.

## Kurulum sırası (kullanıcı onayıyla; şimdi YAPILMADI)

1. 1.744.433 yayınlanır (`surum.json` → 433) ve açık cihazların 433'e geçtiği görülür. İstemci tek başına da çalışır (sunucu
   paketi gerekmez): ekran kuralı + yetki + onay panelleri.
2. Sonra `199-uretim-silme-koruma-uygula.sql` SQL Editor'de. Sırası önemli değil (199 önce kurulursa 370 cihazında silme denemesi
   KR158/KR159 ile durur, ileti "Üretim silme yapılmadı — …" olarak görünür; veri bozulmaz) ama ekranın aynı cevabı önceden vermesi
   için önce istemci önerilir.
3. Geri dönüş: `surum.json` → 1.744.434 (370 kodu). 199 ayrıca geri alınmak istenirse `199-...-geri-al.sql`. 434 açıkken 199
   kuruluysa teslimli üretim silme sunucuda durur (iletiyle) — veri bozulmaz.

## Renk açı dalıyla ilişki ve birleşik aday (BAĞLAYICI)

Renk açı fotoğrafları dalı `claude/renk-aci-foto`: güncel baş `46f8bd4` (kod `1054b0d`'dekiyle aynı; üstüne yalnız karar belgesi),
**aday 1.744.417 / geri dönüş 1.744.418**, taslak PR https://github.com/mtalay61-coder/atolye/pull/421. Okuma erişimi 9 Aralık'ta
karara bağlandı: "Normal ana fotoğrafla aynı okuma/görünürlük kuralını kullansın; bu karar yazma ve silme yetkilerini
genişletmesin." O dalın SQL'i okumada zaten ana fotoğrafla aynı (`giris_yapmis_hersey`); fark: ana fotoğraf herkese açık vitrinde
var, açı fotoğrafı yok (değiştirilmedi, ayrı karar). Karşılaştırma o dalda `test/inceleme/renk-aci-417/OKUMA-ERISIMI-ONERI.md`.
O dalda da kurulum / yayın yok.

İki dal da main `3d63b45`'ten (main'de `surum.json` → 1.744.370, #420 birleşmesi; sitedeki dosya bu turda ayrıca doğrulanmadı) ve
birbirinden BAĞIMSIZ: 433 renk kodunu, 417 silme korumasını içermez. Bu yüzden:

- İlk birleşen dal kendi aday / geri dönüş çiftiyle yayınlanabilir (ayrı onayla).
- **İkinci birleşen dal**, ilkinin main'deki hâlinin üzerine taşınır ve **iki özelliği birlikte içeren YENİ bir aday** ile **YENİ
  bir geri dönüş** (ilk dalın yayınlanmış kodu) olarak YENİDEN derlenir; bu çiftle tam koşu, iki dalın kendi sınamaları (renk:
  bekleyen yazma / açı fotoğrafı senaryoları; silme: birim + `claude-199-sunucu.js` + sapma senaryosu) ve aday → geri dönüş → aday
  ölçümü yeniden yapılır. 417 / 418 / 433 / 434 bu durumda YAYINLANMAZ (ör. 417'den sonra 433'ü yayınlamak açı fotoğraflarını,
  433'ten sonra 417'yi yayınlamak silme korumasını geri alır).
- Yeni numaralar o gün 167'de ayrılır (bugün ayrılmadı).

## Birleşik aday (10 Aralık)
İstemci tarafı birleşik aday **1.744.435** (renk açı ile birlikte; geri dönüş 436 = 370 kodu) içinde; 433 / 434 terk. SQL değişmedi
(`126cf530…ad07`). 436 kuruluyken 199 sunucu koruması sürüyor (KR158 / KR159, veri değişmez); geri gelen eski arayüz davranışları
`test/inceleme/birlesik-435/OKU.md`'de.

