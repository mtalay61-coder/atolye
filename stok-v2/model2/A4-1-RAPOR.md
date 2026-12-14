# A4 dilim 1 — yerel uygulama raporu (kabul turu: SUNUCU KAPSAMI YERELDE KABUL EDİLDİ)

> **KABUL KAYDI (kullanıcı kararı, 13 Aralık 2026).** Kullanıcı: "A4/1 sunucu kapsamı kabul edilebilir noktada. Çakışmalı ücretin fiziksel
> teslimi durdurmaması ve hakedişi engellemesi doğru." Koşul: "Son kabul öncesi yalnız iki kişinin aynı çakışmayı eşzamanlı çözmesini sına" —
> ölçüldü, GEÇTİ (§2.6a, grup R 6/6). Talimat: "Ölçüm geçerse A4/1'in sunucu kapsamını yerelde kabul edilmiş olarak kaydet." Bu kayıt
> **yalnız 1. dilimin SUNUCU işini** kapsar (M4-mali.sql + geri al, yerel, den210_208); **A4'ün tamamını DEĞİL** (kullanıcı: "bu kabul yalnız
> 1. dilimin sunucu işini kapsar, A4'ün tamamını değil"). Kapsam dışı ve AÇIK: 1-E ekranları (kapsam belgesi 230, `claude/485-gecis-plani` dalında), ücret taşıma (51 aday
> onaylanmadı), canlı kurulum / main / yayın (kapı U / C), dilim 2–7. **Dilim 2 zorunlu ölçütü:** hakediş taslağı yalnız
> `stk2_a4_hakedise_uygun` (iptalsiz + `sabit`) kayıtları alır; çakışmalı / tanımsız / ücretsiz / iptal kayıt hakedişe giremez — dilim 2'de
> sınanmadan dilim 2 kabul edilmez.

13 Aralık 2026. Kapsam: `stok-v2/tasarim/229-A4-MALI-AYRIM-KAPSAMI.md` §8 dilim 1, kullanıcının 1. tur talimatı ve 2. tur koşulları.

**Kabul durumu.** Kullanıcı (2. tur): "A4/1'in ölçülen kısmı olumlu; iki konu kapanmadan tam kabul vermeyelim: ara prosesin gerçek
teslim akışı ve canlıdaki iki farklı işlev gövdesi." Bu turda:
- ara proses teslim akışı yerelde uçtan uca sınandı (§2.7);
- canlı gövde konusu: kullanıcı salt okur sorguyu çalıştırdı; sonuç karşılaştırıldı — **kod farkı 0** (§5.1). Aday taban `den210_208`
  sorgunun kapsadığı 18 öğede canlıyla birebir; A1–A4 bu tabanda yeniden koşuldu (§3).
Tam kabul kararı kullanıcınındır; bu rapor tam kabul iddia etmez.

**3. tur (13 Aralık).** Kullanıcı: "Taban hizalaması artık kanıtlı: ölçülen 15 işlev ve 3 tetikleyici canlıyla aynı. Bu, bütün veritabanının
doğrulandığı anlamına gelmiyor" ve "A4/1'i kapatmadan önce önceki talimattaki ücret çakışması davranışı tamamlanmalı": "Aynı öncelikte iki
ücret tanımı varsa fiziksel teslimi durdurma. Teslim ve stok işlemleri kaydedilsin; ücret 'çakışmalı' olarak işaretlensin, tutar seçilmesin
ve hakedişe alınamasın. Yetkili çözüm, gerekçe ve eski/yeni değer geçmişiyle yapılsın." 2. turdaki M2427 (teslimi durduran) seçimim bu
talimata AYKIRIYDI; kaldırıldı, yerine §2.6 geldi. Sınama: dar yetkili teslim kullanıcısı, yanıt kaybı ve yeniden deneme (grup S, 17 madde).
Sunucu kapsamı **kabul kaydına sunuluyor (§8)**; ekranlar ve ücret taşıma ayrı ve AÇIK.

**Sınırlar.**
- Yalnız yerel: `claude/model2-yerel`, yerel PostgreSQL 16 kopyaları. **Canlıya bağlanılmadı, canlı SQL çalıştırılmadı.**
- main, `surum.json`, yayın, deneme projesi kapsam dışı. `src/` (istemci) değişmedi; ekran yok.
- **Cari ya da hakediş fişi yazılmadı** (dilim 2–3).
- **51 eşleme adayı TAŞINMADI.** Yalnız salt okur öneri listesi ve tek tek kullanıcı doğrulaması yazıldı (§2.9); canlıda hiçbir öneri
  onaylanmadı. "51 tek aday" eşlemeyi kolaylaştırır; ücret tutarlarının ve geçerlilik kapsamının doğru olduğunu tek başına KANITLAMAZ
  (kullanıcı, 2. tur). Tutarı ve kapsamı doğrulayan, her öneriyi ayrı onaylayan kullanıcıdır.
- Bu dilim A4'ün kullanılabilir olduğu anlamına gelmez (229 kapı U); canlı hazırlığı iddia edilmez (kapı C).

## 1. Dosyalar

| Dosya | Ne | SHA-256 |
|---|---|---|
| `stok-v2/model2/M4-mali.sql` | Tek işlem. Önkoşul: M1–M3 kurulu ve değişmemiş (stk2 işlev parmak izi `0e67d43b…`), A4 nesnesi yok. 2. turda (§2.7–2.9), 3. turda ve kabul turunda (§2.6 çakışma, §2.6a) ve 1-E turunda (§9) değişti. | `a87abb9a52d290d9989a019e1580cb9d1e9f1227270f49571f3845d69d922538` |
| `stok-v2/model2/M4-mali-geri-al.sql` | A4 tablolarında satır varsa reddeder; yoksa her şeyi kaldırır, parmak izinin M3 hâline döndüğünü denetler. 3. turda iki işlev, 1-E turunda `stk2_ucret_gecmisi` eklendi. | `52e3fa8b84d83f6681926a974ace902a0c797f0cd61d5681d2b33ccea9c96c89` |
| `stok-v2/model2/G2-eski-uretim-onkosul.sql` | Canlı için **salt okur**: açık eski üretim listesi (değişmedi). | `5dd6ef4bfa7d1ba1c4cba1c00b762aad0780387f165e1077ed68a49ae77f40d8` |
| `stok-v2/model2/A4-1-canli-govde-salt-okur.sql` | **YENİ — canlı için salt okur** (yalnız `pg_catalog`): 15 işlevin satır sonu / kod özeti, `rez%` tetikleyicileri, iki işlevin satır özetleri (§5). | `5614eb50c8e396764516bff3b1a6d92488d5d87feefdf0d4b0a8b246c8b55fc9` |
| `stok-v2/model2/A4-1-canli-govde-metin-salt-okur.sql` | **YENİ — canlı için salt okur, YALNIZ GEREKİRSE** (kod farkı çıkarsa): `fis_iptal` ve `fis_kes_rez`'in CR'siz tam metni. | `79210e044d725ee77142c3f1c88138f0ecb87c8614a7b862f00c3fa6437f2373` |
| `test/model2/govde-karsilastir.js` | **YENİ**: canlı çıktısını (Supabase CSV ya da psql) yerel tabanla sınıflar: AYNI / YALNIZ_SATIR_SONU / KOD_FARKI (+ satır numaraları) / CANLIDA_YOK / YERELDE_YOK. | — |
| `test/model2/a4-sinama.js` | Gruplar K, G, E, **B**, T, **A**, **S**, Y, O, **N**, D (kalın = 2. tur). | — |
| `test/model2/cikti/` | `a4-sinama.txt`, `a3-sinama-m4kurulu.txt` (den210); `a{1,2,3,4}-sinama-hiza208.txt`, `a3-sinama-m4-hiza208.txt` (den210_208). | — |

Hata kodları M24xx: M2401 sürüm 2 üretime eski yoldan mali satır · M2402 D1'de eski üretime yeni işçilik ya da işçilik satırında iptal
dışı değişiklik · M2403 üretim kaydına mali alan ekleme / değiştirme · M2410 D1 geçiş önkoşulu · M2420 geçersiz alan / değer /
onaylanamaz öneri sınıfı · M2421 tanım yok / geçersiz · M2422 bayat / çakışan tanım ya da öneri · M2423 kayıt durumu uygun değil ·
M2424 gerekçe zorunlu · M2425 doğrudan yazma / değişmezlik · M2426 aynı istek farklı içerik. (2. turdaki M2427 — "aynı basamakta iki
tanım, teslim durur" — 3. turda KALDIRILDI; çakışma artık teslimi durdurmaz, §2.6.)

## 2. Ne yapıldı

### 2.1 Eski yoldan model 2'ye işçilik — sunucuda kapalı (1. tur, değişmedi)
- `a0_stk2_a4_iscilik_koru` (`car_hareket`, `stk_fis`): `uretim_id` sürüm 2 üretimse her rol için M2401; bağı düşürülmüş işçilik
  (üretim boş, sipariş no sürüm 2 üretimin) M2401.
- `a0_stk2_a4_uretim_mali_koru`: sürüm 2 üretimin `ek` mali anahtarları (`bolumTahakkuklari`, `prosesUcretleri`, `araProsesUcretleri`,
  `tamirUcret`, `iscilik`) her dönemde M2403.
- Bağımsız mali işlemler açık (A4-E5); S-3 (M2080) aynen (A4-E6).

### 2.2 G-A4-2 önkoşulu (1. tur, değişmedi)
`stk2_a4_acik_eski_uretim_v` + `stk2_a4_gecis_onkosul`: açık eski üretim varsa D0 → D1 geçişi **M2410** (liste iletide; `Planlandı`
de açık sayılır). Canlıda aynı liste `G2-eski-uretim-onkosul.sql` ile (A4-G1–G6).

### 2.3–2.5 Ücret tanımları, teslimde sabitleme, yetkiler (1. tur, değişmedi)
- Kimlikli + geçmişli tanım (`stk2_ucret_tanim`; değişiklik = yeni satır + `onceki_id`, gerekçeli; silme yok).
- Öncelik **1) ürün + adım + kişi · 2) ürün + adım · 3) genel + adım + kişi · 4) genel + adım** — kullanıcı (2. tur): **kalsın.**
- Teslim Al aynı işlemde `sabit` / `ucretsiz` / `tanimsiz` kayıt; hurdaya ücret yok; telafi normal ücret; geri almada iptal + iz.
- Tamir tanımsız başlar, yetkili tamamlama (`stk2_iscilik_tamamla`) ya da ücretsiz doğrulama (`stk2_iscilik_ucretsiz_dogrula`) ile
  sonuçlanır — kullanıcı (2. tur): **uygun.**
- Yetkiler `ucret.tanimla` / `ucretsiz_dogrula` / `tamamla` / `gor` ayrı; RLS açık, politika / hak yok; dönüşler ve ret iletileri tutar
  taşımaz.

### 2.6 Aynı öncelikte birden fazla geçerli tanım — teslim DURMAZ, ücret 'çakışmalı' (3. tur, yeniden yazıldı; grup S)
Kullanıcı (2. tur): "Aynı öncelikte birden fazla geçerli tanım varsa sessiz seçim yapılmasın." Kullanıcı (3. tur): "fiziksel teslimi durdurma.
Teslim ve stok işlemleri kaydedilsin; ücret 'çakışmalı' olarak işaretlensin, tutar seçilmesin ve hakedişe alınamasın. Yetkili çözüm, gerekçe
ve eski/yeni değer geçmişiyle yapılsın."
Kullanıcı (kabul turu) — çözüm kuralları: "Ücretli aday için tamamlama, ücretsiz aday için ücretsiz doğrulama yetkisi gerekir. Bu ekranda ayrıca
ücret görme yetkisi gerekir; kullanıcı görmediği adayı onaylamasın. Yalnız teslim anındaki adaylardan seçim yapılır. Sonradan pasife alınmış
aday, teslim anındaki sabitlenmiş değerleriyle değerlendirilebilir; güncel tanım değişiklikleri eski tutarı değiştirmesin. Yeni ücret
gerekiyorsa mevcut aday sessizce değiştirilmesin; ayrı, yetkili düzeltme yolu kullanılsın." Uygulama: çözüm `ucret.gor` da ister (A4-S8);
aday değerleri teslimde kayda sabitlenir (`cakisma_degerler`, değişmez; A4-S5) ve çözüm ücreti buradan okur — sonradan geçersiz kılınmış aday
teslim anındaki 10 ile seçilir, güncel 12 yankısı M2422, yeni tanım aday değil M2420 (A4-S9b, S10); çözülmüş kaydın tutarı sonraki tanım
değişikliğinden etkilenmez (A4-S16b). Elle / yeni ücret yolu YOK; yeni ücret gerekiyorsa ayrı yetkili düzeltme yolu — bu dilimde yok, dilim 4.
- **Birinci savunma (değişmedi):** tekil dizin `stk2_ucret_tanim_tek` — NULL ürün / kişi aynı anahtar; ikinci geçerli genel kişisiz tanım
  sahibi tarafından bayrakla bile yazılamaz (A4-S1: 23505). Çakışma bu yüzden yalnız bozulmuş veride (dizin kaldırılmış / atlanmış) doğar.
- **Arama:** `stk2_a4_ucret_bul` her basamakta sayar; ilk dolu basamakta 1'den fazla geçerli tanım varsa hata VERMEZ, `durum = 'cakisma'`,
  basamak ve aday kimlikleri (`adaylar`, sıralı) döner; tanım / ücret boş (A4-S2). Üst basamakta tek tanım varsa karar odur; alttaki çift
  kullanılmaz (A4-S16).
- **Teslim:** `stk2_a4_teslim_sabitle` kaydı `durum = 'cakismali'` yazar: kaynak, tanım, birim ücret, tutar BOŞ; basamak (`oncelik`) ve
  `cakisma_tanimlar` (≥ 2 aday) dolu. Teslim işlemi, tüketim fişi, ustadaki malzeme ve teslim adedi normal yazılır (A4-S3, dar yetkili
  «teslim al» oturumu). Tablo kısıtları: `cakismali` ⇔ aday listesi; `cakismali`'da tutar alanları boş.
- **Hakediş:** `stk2_a4_hakedise_uygun(kayıt)` (iç işlev, açılmaz) yalnız iptal olmamış `sabit` kayda true döner; `cakismali`, `tanimsiz`,
  `ucretsiz` ve iptal kayıt hakedişe giremez. `stk2_iscilik_kayitlari` her satırda `hakedise_uygun` ve (yalnız ücret görme yetkisine)
  `cakisma_tanimlar` döner (A4-S5, S6). Dilim 2'nin hakediş taslağı bu işlevi kullanacak (bu dilimde hakediş yazılmaz).
- **Elle yollar kapalı:** çakışmalı kayıt `stk2_iscilik_tamamla` (elle ücret) ve `stk2_iscilik_ucretsiz_dogrula` ile kapanmaz — M2423,
  ileti çözüm yolunu söyler (A4-S7).
- **Çözüm — `stk2_iscilik_cakisma_coz({istek, kayit_id, tanim_id, birim_ucret, gerekce})`:** yalnız adaylardan biri seçilir (aday dışı
  M2420); ücretli aday için ekranda görülen birim ücret aynen geri gönderilir (farklıysa M2422 — bayat ekran), ücretsiz aday için ücret
  gönderilmez (gönderilirse M2422). Tutar sunucuda hesaplanır (adet × tanım ücreti); istemci tutarı tanınmayan alan (M2420). Gerekçe zorunlu
  (M2424). Ücretli adayı yalnız `ucret.tamamla`, ücretsiz adayı yalnız `ucret.ucretsiz_dogrula` seçer; tanımlayıcı, görücü, teslim ve üretim
  yetkilisi 42501 (A4-S8, S9). Sonuç: `sabit` / `ucretsiz`, kaynak `cakisma_cozum`, seçilen tanım; basamak ve aday listesi korunur (A4-S10,
  S13). Dönüş tutar taşımaz.
- **Geçmiş:** her çözüm `stk2_iscilik_iz`'e bir satır: olay `cakisma_coz`, gerekçe, yapan, zaman ve **eski / yeni** değerler (durum, kaynak,
  tanım, basamak, birim ücret, tutar, adaylar) — kısıt: çözüm izinde ikisi de zorunlu. İz silinmez, değişmez (A4-S11).
- **Yanıt kaybı / yeniden deneme:** teslimde (a) kesinleşmeden düşen deneme hiçbir şey bırakmaz, aynı yük yeniden gönderilince bir kez yazılır;
  (b) kesinleşmiş isteğin tekrarı aynı sonucu döndürür, ikinci işlem / fiş / kayıt yok; aynı istek farklı içerikle A3 kodu M2013 (A4-S4).
  Çözümde aynı istek aynı içerikle ilk sonucu döndürür (ikinci iz yok), farklı içerikle M2426; çözülmüş kayda yeni çözüm M2423 (A4-S12).
- **Geri alma:** çakışmalıyken geri alınan teslimin kaydı aynı işlemde iptal olur (durum `cakismali` kalır, silinmez, iptal izi); iptal kayıt
  çözülemez, hakedişe uygun değildir (A4-S14).
- **Yazma koruması:** bayraksız doğrudan çözüm M2425; bayrakla bile çözülmüş kaydın tanımı / durumu değiştirilemez (geçiş yalnız
  `tanimsiz` / `cakismali` → `sabit` / `ucretsiz` ya da iptal; tanım yalnız `cakismali`'dan değişir) (A4-S15).

### 2.6a Aynı çakışmanın eşzamanlı çözümü (kabul turu; grup R, iki oturum)
Yöntem: oturum A çözer ve işlemini açık tutar; oturum B (başka kişi) aynı kayda çözüm gönderir; B'nin `pg_stat_activity`'de kilit beklediği
her senaryoda DOĞRULANDI (gerçekten eşzamanlı); A kesinleşir ya da geri sarılır; B'nin sonucu ve kalıcı durum ölçülür.

| # | Senaryo | Sonuç |
|---|---|---|
| R1 | İki tamamlayıcı (ikisi de görme yetkili), AYNI ücretli aday | A sabit (20); B **M2423 "zaten çözülmüş … ekranı yenileyin"**, ücret yok; tek iz, tek istek kaydı ✓ |
| R2 | FARKLI aday: A ücretli, B ücretsiz | A'nın seçimi kalır; B M2423; tek iz ✓ |
| R3 | Ters sıra: önce ücretsiz, sonra ücretli | İlk gelenin seçimi (ucretsiz) kalır; ikinci M2423; tek iz ✓ |
| R4 | İlk işlem kesinleşmeden düşer (geri sarılır) | Bekleyen ikinci geçer; A'dan iz / istek kalmaz; tek iz ✓ |
| R5 | Aynı istek (yanıt kaybında yeniden gönderim) ilki sürerken | İkinci, istek danışma kilidini bekler ve İLK SONUCU alır (hata değil); tek iz ✓ |
| R6 | Sonrasında A1–A3 denetimi, kalan çakışmalı kayıt | temiz, 0 ✓ |

Mekanizma (değişmedi, ölçüldü): kayıt satırı `for update`; bekleyen işlem kilidi aldığında kaydı güncel hâliyle okur → artık `cakismali`
değilse M2423. Aynı istek kimliği `pg_advisory_xact_lock` ile sıralanır.

### 2.7 Ara proses — uçtan uca sunucu sınaması (2. tur, yeni; grup A)
Kullanıcı: "kişiye bağlı ücret seçimi, teslimde sabitleme, tanım sonradan değişince eski teslimin korunması ve teslim geri alma."

Fikstür: A3 fikstür reçetesine kesime kimlikle bağlı ara proses eklendi (`ek.araProsesEklentileri` + `araProsesAsilKimlik`, açık "malzeme
gerektirmez" `araProsesMalzemesiz`); reçete doğrulandı, üretim başlatıldı; adımlar kesim → ara (`ara_proses_id` dolu) → dikim (A4-A0).
Tanımlar: genel ara 3; genel ara + usta 2 → 5.

| Ölçüt | Sonuç |
|---|---|
| A4-A1 ana / ara ayrımı | Kesim (ana) teslimi `proses` türünde; ara tanımı ana adıma sızmaz (tanımsız). |
| A4-A2 kişiye bağlı seçim + sabitleme | Yalnız teslim yetkili gerçek oturum: usta 1 → genel ara 3 (basamak 4), usta 2 → kişiye özel 5 (basamak 3). Tür `ara_proses`, kişi ve tanım kimliği kayıtta; tutar sunucuda; dönüş tutarsız. |
| A4-A3 tanım sonradan değişir | Usta 2: 5 → 7. **Önceki teslim 5 / 10, aynı tanım kimliği — değişmedi.** Sonraki teslim 7. Usta 1 etkilenmedi (3). |
| A4-A4 kişiye özel tanım kaldırılır | Usta 2'nin sonraki teslimi genel 3'e düşer (basamak 4); önceki iki kayıt (5 ve 7) değişmez. |
| A4-A5 teslim geri alma | Usta 2'nin 5 / 10'luk teslimi geri alındı: kayıt aynı işlemde iptal, ücret alanları korunur, silinmez, iz 1. Aynı işin yeniden teslimi güncel tanımla (3) YENİ kayıt; eski iptal kaydı dirilmez. |
| A4-A6 bütünlük | Her geçerli teslimin bir kaydı var (eksik 0), iptal durumu teslimle aynı (uyumsuz 0); ara kayıt 6; A1–A3 denetimleri temiz. |

### 2.8 D1'de eski mali kayıtların iptali — topluca kilitli DEĞİL (2. tur, daraltma; grup B)
Kullanıcı: "Eski mali kayıtların D1'de iptalini topluca kilitleme. Yeni kayıt ve tutar değiştirme engelini koru; geçmiş kayıtların
iptal/düzeltme yolunu 4. dilimde açıkça çöz."

`car_hareket`, yalnız D1, yalnız eski (sürüm 1) üretime bağlı (yeni ya da eski hâli) mal / işçilik satırı:

| İşlem | 1. tur | 2. tur |
|---|---|---|
| INSERT (yeni satır) | M2080 (mal) / M2402 (işçilik) | **aynı** |
| UPDATE yalnız iptal işareti (`iptal` false → true, `iptal_zamani`, `iptal_eden`, `guncelleme` — `fis_iptal`'in yazdığı dört sütun) | M2402 | **serbest** (A4 engellemez) |
| UPDATE başka herhangi bir sütun (tutar, cari, ek / birim fiyat, üretim / sipariş bağı…) | M2402 | **M2402** (mal satırında M2080); ileti: "yalnız iptal edilebilir; tutar / cari / bağ düzeltmesi 4. dilimin açık yolunda" |
| UPDATE iptali geri çevirme (true → false = yeni kayıt) | M2402 | **M2402** |
| DELETE | M2402 | A4 engellemez; mevcut `fis_satir_koru` **KR009** ("Hareket silinmez — fişi iptal edin") zaten kapatır (kural aynen) |

Fikstür gerçek yoldan: D0'da 485 ürünsüz ÜRT yükü + mal taşıyan İşçilik fişi `fis_kes` ile, tahakkuk `uretim.ek`'e; üretim D0'da kapatıldı
(G-A4-2), D1 açıldı (A4-B0).
- **A4-B1:** Yönetici oturumu `fis_iptal` ile geçmiş işçilik fişini **iptal edebildi**; satır silinmedi, tutar aynı, iptal işaretli.
- **A4-B2:** tutar, ek, bağ düşürme, iptali geri çevirme → M2402. **A4-B3:** yeni işçilik (elle İşçilik fişi ve ürünsüz ÜRT yükü) → M2402.
- **A4-B4 — S-3 GEVŞEMEDİ:** mal taşıyan geçmiş satırın `fis_iptal`'i D1'de S-3'ün kendi iletisiyle M2080. A4 istisna eklemedi.
  **Mal taşıyan geçmiş kaydın iptal / düzeltme yolu dilim 4'ün açık işidir.** (Canlıda bugün `car_hareket` işçilik satırı 0, A4-0 S6.)
- **A4-B5:** silme KR009 (önceden var olan kural).
- **A4-B6 — `uretim.ek` mali anahtarları (D1, sürüm 1):** yalnız ÇIKARMA serbest (`stk2_a4_yalniz_cikarma`: dizide her öğe eski dizide
  birebir — çokluk dahil — bulunmalı; nesnede her anahtar eski değerle aynı olmalı; anahtarın tamamen kalkması serbest). Ekleme, değer
  değişikliği, öğe içinden alan düşürme ve çoğaltma M2403. Sürüm 2 üretim ve D1'de açılan yeni üretim satırı değişmedi (her türlü yazma M2403).

### 2.9 Eski ücretler: kimlikli öneri + kullanıcı doğrulaması — TAŞIMA YOK (2. tur, yeni; grup N)
Kullanıcı: "51 eşleme adayını henüz taşıma; kimlikli öneri ve kullanıcı doğrulaması yoluyla ele al."

- **`stk2_ucret_tasima_onerileri()`** — yalnız `ucret.gor` (liste ücret taşır), salt okur, hiçbir şey yazmaz (A4-N2). Kaynaklar:
  `urunler.proses_ucretleri` (ad → ürüne özel ana proses), `urunler.ek.araProsesUcretleri` (kimlik → ürüne özel ara proses),
  `tanimlar.araProsesler[].ucret` (→ genel ara proses). Hiçbiri kişi taşımaz (ara tanımın `cariId`'si işi yapanı belirler, K-A4-9);
  kişiye özel öneri yok.
- Sınıflar (A4-N1): `tek_aday` (birebir tek kayıt — **yalnız bu onaylanabilir**), `tek_aday_bicim` (yalnız boşluk / büyük-küçük harf farkı;
  onaylanamaz), `belirsiz` (aynı adda proses + ara proses, aynı kimlikte iki ara kaydı ya da aynı hedefe iki öneri), `adaysiz`,
  `gecersiz_deger` (0, negatif, sayı değil — 485'te 0 = tanımsız; "ücretsiz" sayılmaz), `tanim_var_ayni` / `tanim_var_farkli`.
- Öneri anahtarı = `md5(kaynak | ürün | kaynak anahtarı | ham değer | aday)`; eski ücret ya da aday değişince bayatlar.
- **`stk2_ucret_oneri_onayla`** — yalnız `ucret.tanimla`, TEK öneri; ekranda görülen kapsam / ürün / adım türü / proses kimliği / birim
  ücret aynen geri gönderilir, gerekçe zorunlu; sunucu kilit altında öneriyi yeniden hesaplar.

| Ölçüt | Sonuç |
|---|---|
| A4-N3 yetki ve yük | görücü / tamamlayıcı / üretim yetkilisi 42501; ekrandan farklı ücret ya da kapsam M2422; gerekçesiz M2424; toplu alan M2420 — hiçbiri yazmaz |
| A4-N4 onay | ürüne özel, kişisiz ara tanım 2,5; kaynağı `oneri_anahtari` / `oneri_kaynak` ile izli; dönüş tutarsız; liste artık `tanim_var_ayni`, ikinci onay M2422 |
| A4-N5 bayat ve yasak sınıflar | kaynak değer listeden sonra değişince eski anahtar M2422; belirsiz / adaysız / geçersiz / biçim M2420 (sınıf iletide) |
| A4-N6 yenilenen liste | güncel değerle (3,5) aynı kaynak yeniden önerilir ve onaylanır (genel ara tanımı) |
| A4-N7 ileti | ret iletilerinde ücret yok |

**Canlı için anlamı:** S1'in 51 tek adayı bu listede `tek_aday` görünür; her biri ancak kullanıcı ücreti ve kapsamı (ürüne özel mi genel
mi, kişiye bağlı mı) gördükten sonra tek tek onaylanır. "Tek aday" ne tutarı ne kapsamı kanıtlar.

## 3. Sınama sonuçları (hepsi sırayla koşuldu)

| Koşu | Taban | Sonuç | Çıktı |
|---|---|---|---|
| `a4-sinama` (13 grup; 1-E turunda yeniden) | **den210_208** (doğrulanmış taban, §5.1) | **106 ✓ / 0 ✗** | `cikti/a4-sinama-hiza208.txt` |
| `A3_M4=1 a3-sinama` | den210_208 | 260 ✓ / 0 ✗ / 0 ⚠ | `cikti/a3-sinama-m4-hiza208.txt` |
| `a3-sinama` (M4'süz) | den210_208 | 260 ✓ / 0 ✗ / 0 ⚠ | `cikti/a3-sinama-hiza208.txt` |
| `a2-sinama` | den210_208 | 108 ✓ / 0 ✗ / 1 ⚠ (önceki ⚠ ile aynı: A2-R5 güvence sınırı) | `cikti/a2-sinama-hiza208.txt` |
| `a1-sinama` | den210_208 | 182 ✓ / 0 ✗ / 2 ⚠ (önceki ⚠ ile aynı: S-3 SINIR, REZ SINIR) | `cikti/a1-sinama-hiza208.txt` |
| `govde-karsilastir` | canlı sonucu ↔ den210 / den210_208 | §5.1 | `cikti/govde-karsilastir-canli.txt` |

3. tur: tüm satırlar çakışma değişikliğinden SONRA, doğrulanmış den210_208 tabanında (rez_tuketim_tamamla CRLF düzeltmesiyle 18/18 canlıyla aynı)
sırayla yeniden koşuldu. a4: 2. turun 77 maddesinden S grubunun 3'ü kaldırıldı, 17 eklendi. den210 (eski şablon) satırları artık
tutulmuyor; önceki çıktılar (`cikti/a4-sinama.txt`, `a3-sinama-m4kurulu.txt`) 2. tur SQL'ine aittir.

`a4-sinama` grupları dar yetkili **gerçek oturumlarla** (`authenticated` rolü + jwt + sürüm başlığı) koşuldu; 1. tur grupları (K, G, E, T,
Y, O, D) önceki raporla aynı kapsamda, B / A / S / N yeni (§2.6–2.9). D grubu M4'teki 57 ileti argümanını tarar: ücret / tutar sızan yok.

**Önemli sınır:** den210_208'de A1–A4 sınamalarının geçmesi, bu tabanın canlıyı temsil ettiğini göstermez; yalnız 208'in A1–A4'ü bozmadığını
gösterir. Temsil iddiası §5'teki canlı sorgu sonucuna bağlı.

## 4. Tasarım seçimleri (kullanıcı kararı DEĞİL — benim seçimim; değişebilir)

1. ~~Öncelik sırası~~ → **kullanıcı onayladı (2. tur): kalsın.**
2. ~~Tamir tanımsız başlar~~ → **kullanıcı onayladı (2. tur): uygun.**
3. **(2. turda değişti)** D1'de eski üretime bağlı işçilik satırında yalnız `fis_iptal`'in yazdığı dört sütun serbest; açıklama dahil başka
   her sütun kilitli. Kullanıcının "tutar değiştirme engeli"ni geniş okudum; düzeltme yolu dilim 4'te açıkça çözülecek.
4. **(2. turda değişti)** `uretim.ek` mali anahtarlarında "çıkarma" katı tanımlı: öğe içinden alan düşürmek de değişiklik sayılır.
5. Önkoşul `stk2_ayar` satırındaki tetikleyicide (değişmedi). 6. Kendi istek tablosu `stk2_ucret_istek` (işlem türlerine
   `ucret_oneri_onay` eklendi). 7. `Planlandı` eski üretim açık sayılır (değişmedi).
8. **(yeni)** Öneri: `tek_aday_bicim` bu dilimde onaylanamaz; 0 değer önerilmez ("ücretsiz" kararı ayrı yetkiyle `stk2_ucret_tanimla`
   üzerinden); onay yalnız ücretli + kişisiz tanım yazar — kişiye özel ya da ücretsiz tanım öneriden doğmaz.
9. ~~M2427 teslimi durdurur~~ → **kullanıcı talimatına aykırıydı (3. tur); kaldırıldı.** Çakışma davranışı kullanıcı kararı (§2.6). Bu
   davranışın içindeki seçimler (kabul turunda kullanıcı kuralıyla değiştirildi / doğrulandı):
   a. ~~Seçimim~~ → **kullanıcı kuralı:** ücretli aday `ucret.tamamla`, ücretsiz aday `ucret.ucretsiz_dogrula`.
   b. ~~"önce tanım düzeltilir, sonra seçilir"~~ — YANLIŞTI (yeni tanım teslim anındaki aday değildir). **Kullanıcı kuralı:** yeni ücret
      gerekiyorsa mevcut aday sessizce değiştirilmez; ayrı, yetkili düzeltme yolu (bu dilimde yok).
   c. ~~Seçimim~~ → **kullanıcı kuralı:** sonradan pasife alınmış aday teslim anındaki SABİTLENMİŞ değerleriyle seçilebilir; değerler artık
      kayıtta (`cakisma_degerler`), tanım tablosundan okunmaz.
   d. Hakedişe uygunluk yalnız iptal olmamış `sabit` — kullanıcı "hakedişi engellemesi doğru" dedi; `ucretsiz` kaydın da hakediş satırı
      üretmemesi K-A4-8 ile aynı (benim okumam; dilim 2'de ölçülür).
   e. ~~Görme yetkisiz çözücü~~ → **kullanıcı kuralı:** çözüm ayrıca `ucret.gor` ister; görme yetkisiz kullanıcı çözemez (A4-S8).

## 5. Canlıdaki iki işlev gövdesi (`fis_iptal`, `fis_kes_rez`) — 1. tur bulgusu DÜZELTİLDİ

**1. turda yanlış olan.** "Canlıdaki bu iki gövdenin kaynağı depoda yok" demiştim. Bu YANLIŞTI: ölçüm 208 dosyasını kapsamıyordu ve
yalnız LF satır sonlarıyla yapılmıştı.

**2. turda yapılan (yalnız yerel).** Depo dosyaları LF ve CRLF hâliyle ayrı yerel kopyalarda kurulup A4-0 S7'nin ölçüsüyle
(`md5(pg_get_functiondef)`) karşılaştırıldı:
- canlı `fis_iptal` `c203cec5…` = `stok-v2/guvenlik/208-uretim-silme-kilit-sirasi-uygula.sql` (commit `e095afa4`) gövdesinin **CRLF** hâli;
- canlı `fis_kes_rez` `f8f1a94b…` = `stok-v2/guvenlik/210-rez-sunucu-hesap-uygula.sql` (commit `d5835784`) gövdesinin **CRLF** hâli.
- Depodaki iki dosya LF (CR 0). **Yerel çıkarım (sonradan canlıda doğrulandı, §5.1):** canlıda 208 ve 210 kurulu ve SQL Editor'den CRLF satır
  sonlarıyla yapıştırılmış.
- Yerel tabanlar: `den_canli485` — 208 ve 210 yok; `den210` (model 2 sınamalarının şablonu) — 210 var ama LF, 208 yok. (a1-sinama'daki
  "den210 canlıya hizalı" açıklaması bu bakımdan eksik.)

**Satır sonu ve kod farkı ayrı.** `A4-1-canli-govde-salt-okur.sql` her işlev için `md5_ham` (S7 ile aynı) ve `md5_crsiz` (CR'ler atılmış)
ayrı, CR sayısı, satır sayısı, `security definer`, `config` verir. Kapsam: 208 ve 210'un dokunduğu bütün işlevler (`fis_bag_coz`,
`fis_iptal`, `fis_iptal_toplu`, `uretim_plan_geri_al`, `uretim_sil`, `fis_iptal_rez`, `fis_kes_rez`, `rez_*`) + başvuru (`fis_kes`,
`fis_tek_kes`, `rez_tuketim_tamamla`), `rez%` tetikleyicileri ve iki işlevin satır satır md5'i. Karşılaştırıcı: `md5_ham` eşit → AYNI; yalnız
`md5_crsiz` eşit → YALNIZ_SATIR_SONU; ikisi de farklı → KOD_FARKI (farklı satır numaralarıyla). Kod farkı çıkarsa tam metin ayrı sorguyla
(`…-metin-salt-okur.sql`).

**Sorgu ve karşılaştırıcı yerelde sınandı** ("canlı" yerine canlıya hizalı adayın çıktısı, `canli-sim.csv`, CSV biçiminde):

| Karşılaştırma | Sonuç (18 öğe) |
|---|---|
| aday ↔ `den210_208` | 18 AYNI |
| aday ↔ `den_hiza_a4` (= den_canli485 + 210 + 208, CRLF) | 18 AYNI |
| aday ↔ `den210` (**model 2 şablonu**) | 6 AYNI · 7 YALNIZ_SATIR_SONU (210 işlevleri: kod aynı, LF) · **5 KOD_FARKI: 208'in beş işlevi** (`fis_bag_coz`, `fis_iptal` — yalnız canlıda satır 30–35, `fis_iptal_toplu`, `uretim_plan_geri_al`, `uretim_sil`) |
| aday ↔ `den_canli485` | 4 AYNI · 10 KOD_FARKI · 4 YERELDE_YOK (`rez_sunucu_*` işlevleri ve tetikleyicileri) |
| aday ↔ geçici bozuk kopya (den210_208'de `fis_iptal` CR'leri atıldı, `fis_kes_rez`'e bir yorum satırı eklendi; sonra silindi) | 16 AYNI · `fis_iptal` YALNIZ_SATIR_SONU (CR 78↔0) · `fis_kes_rez` KOD_FARKI (yalnız yerelde satır 14) |

`den210_208` = `den210` + 210 + 208 (ikisi CRLF'ye çevrilmiş). `fis_iptal` `c203cec5`, `fis_kes_rez` `f8f1a94b`, `fis_kes` `724c535c`,
`fis_tek_kes` `a8c26de6` — S7'nin canlıda ölçtüğü dört md5 ile birebir. Bu yalnız S7'nin ölçtüğü dört işlev için kanıttır; geri kalan 14 öğe
canlı sorgu sonucuyla doğrulanacak.

**Sonuç ve sınır.**
- `den210` / `den_canli485`, 208 (ve den_canli485 210) bakımından canlıyı temsil ETMİYOR. Fark kilit sırasında ve üretim silme / plan geri
  alma / fiş iptali yollarında — A4 dilim 3–4'ün (iptal, geri alma ↔ hakediş) dokunacağı yollar.
- Kullanıcı kuralı (2. tur): **canlıya hizalı tabanda ilgili sınamalar yapılmadan 3–4. dilim sonuçları canlıyı temsil ediyor sayılmaz.**
  `den210_208` ancak canlı sorgu sonucu karşılaştırıcıda 18 / 18 AYNI (ya da yalnız açıklanmış fark) çıkarsa hizalı taban sayılır.

**Kullanıcının yapacağı (isteğe bağlı, salt okur):** `A4-1-canli-govde-salt-okur.sql`'in tamamını SQL Editor'de bir kez çalıştırıp sonucu
CSV olarak indirmek. Yerelde: `node test/model2/govde-karsilastir.js <csv> den210_208`.

### 5.1 Canlı sonuç (kullanıcı çalıştırdı, 13 Aralık) — `test/model2/cikti/canli-govde-A4-1.txt`, karşılaştırma `cikti/govde-karsilastir-canli.txt`

| Karşılaştırma | Sonuç (18 öğe) |
|---|---|
| canlı ↔ `den210` (model 2 şablonu) | 5 AYNI · 8 YALNIZ_SATIR_SONU · **5 KOD_FARKI** (208'in beş işlevi; `fis_iptal` yalnız canlıda satır 30–35) |
| canlı ↔ `den210_208` (ilk hâli) | 17 AYNI · 1 YALNIZ_SATIR_SONU (`rez_tuketim_tamamla`: canlıda CR 50, yerelde 0) · **kod farkı 0** |
| canlı ↔ `den210_208` (son hâli) | **18 AYNI** |

- Yerel çıkarım canlıda doğrulandı: `fis_iptal` = 208, `fis_kes_rez` = 210, ikisi CRLF. Canlıda depoda olmayan kod yok (sorgunun kapsadığı
  18 öğede).
- Simüle edilen çıktıdan tek sapma `rez_tuketim_tamamla`'nın satır sonuydu (kod aynı). Yerel `den210_208`'de bu işlevin gövdesi CRLF'ye
  çevrildi (yalnız satır sonu; benim seçimim — dize sabitleri dahil gövde canlıyla birebir olsun diye); md5 `14537861…` canlıyla aynı.
- `den210_208` tarifi: `den210` + `210-rez-sunucu-hesap-uygula.sql` (CRLF) + `208-uretim-silme-kilit-sirasi-uygula.sql` (CRLF) +
  `rez_tuketim_tamamla` gövdesi CRLF.
- **Sınır:** hizalama yalnız sorgunun kapsadığı 15 işlev + 3 tetikleyici için kanıtlıdır; 3–4. dilimin dokunacağı başka canlı nesneler
  çıkarsa aynı yöntemle ayrıca ölçülmelidir. Bundan sonra 3–4. dilim sınamaları `den210_208` (ya da onun üstüne kurulan) tabanda koşulacak.

## 6. Canlı salt okur sorgusunun (A4-0-salt-okur.sql) yorumu — 1. turdan, S1 ve S7 düzeltildi

- **S0 / S1:** 81 ürün, 6 proses tanımı, 2 ara proses tanımı. `proses_ucretleri`'ndeki 51 ad anahtarının 51'i tek adaylı tam eşleşme (12
  ürün, değerler pozitif). **Bu yalnız ad eşlemesinin tek anlamlı olduğunu gösterir; tutarın ve kapsamın (ürüne özel / genel, kişi) doğru
  olduğunu göstermez** → §2.9 öneri + tek tek doğrulama.
- **S4a / S4c:** iki ara proses tanımının ikisi de carili ve ücretli; `araProsesUcretleri` 4 anahtar, yetim 0.
- **S5:** işçilik satırı 0; cariye göre ayrışan ücret 0 → kişiye göre ücretin kanıtı yok (kişiye özel tanım yalnız olanak).
- **S6 kopya envanteri:** 1. turdaki gibi (dilim 7'nin tabanı).
- **S7:** §5.

## 7. Yapılmayanlar / sınananlar dışı

- **Ücret çakışması:** eşzamanlı çözüm ölçüldü (§2.6a). Çakışmalı kaydın hakediş dışında kalması bu dilimde yalnız `stk2_a4_hakedise_uygun`
  düzeyinde; hakediş taslağında uygulanması **dilim 2'nin zorunlu ölçütü** (kullanıcı kararı).
- Yeni ücret gerektiren çakışmalı kayıt için ayrı yetkili düzeltme yolu — bu dilimde YOK (kullanıcı: aday sessizce değiştirilmez); dilim 4.
- Fikstür notu: dizini bilerek bozulmuş kopyada aynı anahtarda iki geçerli tanım varken `stk2_ucret_tanimla` ile ikinci bir değişiklik bayat
  sayılıp reddedildi (M2422, yazma yok — güvenli yön). Normal veride tekil dizin bu durumu oluşturmaz; ölçüm amacıyla kaydedildi.

- Canlı gövde: sorgu kapsamında kapandı (§5.1); kapsam dışı nesneler ölçülmedi.
- Ücret taşıma — yapılmadı; öneri + doğrulama var, canlıda hiçbir öneri onaylanmadı. Biçim eşlemesi (seçim 8) için karar gerekirse ayrıca.
- Geçmiş mali kayıtların düzeltme yolu ve mal taşıyan geçmiş satırın iptali — dilim 4 (kullanıcı kararı); S-3 gevşetilmedi.
- 1-E ekranları (ücret tanımı, öneri doğrulama, ücretsiz doğrulama, "ücreti tamamlanacak teslimler", G2 listesi); 485 istemcisinin D1
  iletilerini nasıl gösterdiği (ekran sınaması yok).
- Cari, hakediş, mali fiş (dilim 2–3); `olusturan` kuralı (dilim 6); ücret kopyalarının gizlenmesi (A4-8 / 7a–7c).
- Sınama düzeni notu: A3 fikstüründe M4, D1 açıldıktan SONRA kurulur; canlı sırası tersi (önce M4, sonra D1) G ve B gruplarında sınandı.

## 8. A4/1 sunucu kapsamı — KABUL KAYDI (yerel; kullanıcı kararı, 13 Aralık 2026)

Kullanıcı kararıyla yerelde kabul edildi (başlıktaki kayıt). Kapsam yalnız 1. dilimin SUNUCU işi (M4-mali.sql + geri al); yerel, den210_208.
A4'ün tamamı, ekranlar, ücret taşıma, canlı / main / yayın bu kabulün DIŞINDA.

| # | Ölçüt (229 dilim 1 + kullanıcı turları) | Kanıt | Sonuç |
|---|---|---|---|
| 1 | Eski yoldan model 2'ye işçilik sunucuda kapalı | a4 E | 10 ✓ / 0 ✗ |
| 2 | G-A4-2 önkoşulu (açık eski üretim varken D1 yok) | a4 G | 6 ✓ / 0 ✗ |
| 3 | Ücret tanımı: kimlikli, öncelik sırası, geçmiş, kaldırma, ara proses | a4 T, A | 26 ✓ / 0 ✗ |
| 4 | Teslimde aynı işlemde sabitleme; kaydedilen tanım + basamak izlenir; önceki kayıt tanım değişince değişmez | a4 T, A | (3 ile) |
| 5 | Üç ayrı yazma yetkisi + görme yetkisi; dönüş ve iletiler tutar taşımaz; yanıt kaybı | a4 Y, D | 10 ✓ / 0 ✗ |
| 6 | Aynı basamakta iki tanım: teslim durmaz, `cakismali`, tutar yok, hakedişe giremez, yetkili gerekçeli çözüm (+ görme yetkisi, teslim anı değerleri) + eski/yeni iz; dar yetkili teslim, yanıt kaybı, yeniden deneme | a4 S | 19 ✓ / 0 ✗ |
| 6a | Aynı çakışmanın eşzamanlı çözümü: aynı / farklı aday, ters sıra, ilk düşer, aynı istek | a4 R | 6 ✓ / 0 ✗ |
| 7 | D1'de eski mali kayıt iptali topluca kilitli değil, dar | a4 B | 7 ✓ / 0 ✗ |
| 8 | Eski ücretlerden öneri salt okur, tek tek onay; toplu / sessiz taşıma yok | a4 N | 7 ✓ / 0 ✗ |
| 9 | Kurulum önkoşulu, geri alma gidiş-dönüşü (parmak izi M3'e döner), veri varken geri alma yok, iç işlevler kapalı | a4 K | 5 ✓ / 0 ✗ |
| 10 | Okuma yolları | a4 O | 1 ✓ + MB 2 ✓ / 0 ✗ |
| 11 | A1–A3 bozulmadı (M4 kurulu ve kurulu değil) | a1, a2, a3, a3+M4 | A1 182/0/2⚠, A2 108/0/1⚠, A3 260/0/0, A3+M4 260/0/0 (⚠'ler önceki turlarla aynı sınır kayıtları) |
| 12 | Taban canlıyla hizalı (ölçülen 15 işlev + 3 tetikleyici) | §5.1 | 18/18 AYNI — bütün veritabanı DEĞİL |

**Ayrı ve AÇIK kalanlar (bu kayda dahil değil):**
- Ekranlar (1-E): ücret tanımı, **güvenli öneri doğrulama ekranı** (51 aday onaylanmadan önce hazırlanmalı — kullanıcı, 3. tur), ücretsiz
  doğrulama, "ücreti tamamlanacak / çakışmalı teslimler" ve çözüm ekranı, G2 listesi; 485 istemcisinin D1 iletileri.
- Ücret taşıma: 51 aday ONAYLANMADI, taşınmadı; toplu / sessiz taşıma yolu yok.
- Canlı kurulum, main, yayın, D1 geçişi: kapsam dışı (kapı U / C).

## 9. 1-E turu — sunucu ekleri ve E1 ekranı (13 Aralık 2026; YEREL)

Kullanıcı kararları Q1–Q4 230'a (2. sürüm) işlendi. Bu tur sunucuya şunları ekledi (yalnız `M4-mali.sql` + geri al; canlıya kurulmadı):
- **Q1 / Q2:** `stk2_ucret_oneri_onayla` `tanimla` + `gor`; `stk2_ucret_tanimla` ve `stk2_ucret_tanim_kaldir` kendi yazma yetkisine ek
  olarak `gor` ister (a4 Y1 / Y3 / Y4).
- **Görülen içerik:** her öneri `icerik` jsonb'si taşır (kaynak, ürün kimliği + adı + birimi, kaynak anahtarı, eski değer, hedef adım türü +
  proses kimliği + adı, eşleşme, birim ücret, para birimi TRY, kapsam, kişiden bağımsız, sınıf, mevcut tanım). Onay yükü
  `{istek, oneri_anahtari, gorulen, bicim_farki_onay?, gerekce}`; sunucu öneriyi danışma kilidi altında yeniden hesaplar, `gorulen` tek
  alanda bile farklıysa M2422. 2. turun alan alan yankısı bunun yerine geçti. Kullanıcı: "esas güvence görülen kaydın sunucuda aynı içerikle
  doğrulanması" — ekrandaki işaretler sunucuya gitmez, güvence değildir.
- **Q3:** `tek_aday_bicim` onaylanabilir, yalnız `bicim_farki_onay: true` ile (tam eşlemede bu alan → M2420). Çok aday → `belirsiz`, durur.
- **Adlar:** ürün adı / birimi ve proses adı öneri listesinden, yalnız öneride geçen kimlikler için, `gor` ile. İstemci geniş mali tablo
  indirmez.
- **Geçmiş:** `stk2_ucret_gecmisi(p_tur, p_kimlik)` (tanım zinciri / işçilik izi). Tablolar uygulama rollerine kapalı kalır. Sıra: tür
  denetimi → belge yetkisi → `gor` → varlık. **"Belge yetkisi" yorumu benim seçimim** (tanım = `gor`; işçilik = `gor` / `tamamla` /
  `ucretsiz_dogrula`; geçmiş ücret taşıdığı için her iki türde `gor` ayrıca). Yapan kişi kimliği dönmez (`yapan_ben`). a4 Y10, N12.
- İç işlevler (`stk2_a4_*`) authenticated'a açılmadı; authenticated'a açık uç işlev sayısı 9 → 10.

Sınama (den210_208): **a4 106 ✓ / 0 ✗** (N 13/13: N10 iki tanımlayıcı aynı anda → biri yazar, diğeri M2422; N11 ilk onay geri sarılırsa
bekleyen yazar, tek tanım; N13 iletiler ücret taşımaz). Regresyon: A1 182/0/2⚠, A2 108/0/1⚠, A3 260/0/0, A3+M4 260/0/0 (⚠'ler önceki
turlarla aynı).

**E1 ekranı (yalnız E1; istemci 1.744.911 yerel, yayın değil):** `src/159-stk2-ucret.jsx` + sekme `src/158`. Sınama
`test/model2/a4e1-ekran.js` gerçek PG + Chromium, dar yetkili oturumlar: **30 ✓ / 0 ✗** — yetkisiz erişim (Y), görünüm / tek çağrı / Q3
(G1–G7), değişmiş öneri (D1–D5: eski değer, hedef adı, ürün birimi → M2422, yazma yok), yanıt kaybı (B1–B8: sayfa yenilense de belirsiz kayıt
durur, onaylar kilitli, "Sonucu doğrula" aynı gövde, tek tanım; belirsizken başkası onaylarsa doğrulama M2422 ile kesinleşir), iki kullanıcı
(İ1 sırayla, İ2 aynı anda → tek tanım). Ayrıntı 230 §6 "E1 durumu".

**Ekran regresyonu ve bir düzeltme.** İlk regresyonda a3e2-ekran E8 düştü (36/1): stok modülünün M4'ü algılamak için yaptığı
`stk2_ucret_gecmisi` yoklaması her sekme değişiminde ve kesin işlemden sonra yineleniyordu. M4'süz veritabanında "kurulu değil" yanıtı da
yeniden soruluyordu. Bu, "Üretime başlat = tek stk2 çağrısı" ölçümünü bozuyordu. Düzeltme (`src/158`): yoklama oturumda bir kez yapılır; kesin
yanıt (kurulu / kurulu değil) alınınca bir daha sorulmaz. Yalnız kodsuz (ağ vb.) hata yoklamayı açık bırakır. Oturum içinde M4 kurulursa sekme
sayfa yenilenince görünür. Düzeltmeden sonraki koşu (1.744.911): a3e6 28/0, a3e5 38/0, a3e4 34/0, a3 260/0/0⚠, reçete 111/0, ycz 45/0,
a3e3 43/0, **a3e2 37/0**, a3e 33/0, a3r2 23/0, a3r2-kutu 4/0, a3-kabul 13/0, a1e (A3 kurulu) 53/0, a2e (A3 kurulu) 41/0, a4e1 30/0 (den210_208)
ve 30/0 (den210). `kosu.sh`: senaryo 285 / AYNI 285. Çıkış kodu 1, tek nedeni `birim-a3r2.js` ve `birim-recete-damga.js` için "ATLANDI
(kosu.sh listesinde yok)". Bu durum bu turdan önce de vardı (`kosu15.log`); bu turda düzeltilmedi, kapsam dışı.

**Hâlâ AÇIK:** E2–E4; E1 çevrimdışı ölçümü; yetki düzenleyicisine `ucret` anahtarları (ayrı karar); 51 aday ONAYLANMADI / taşınmadı;
dilim 2; canlı / main / yayın.

## 10. 1-E kapanış turu — yetki düzenleyicisi, geçmiş belge kuralı, E1 çevrimdışı, koşu listesi (14 Aralık 2026; YEREL)

Kullanıcı (14 Aralık): "E1'in ölçülen akışları uygun; kapanış için üç küçük eksik var." Bu turun değişiklikleri (istemci 1.744.912 yerel,
yayın değil; `M4-mali.sql` canlıya kurulmadı):

- **Yetki düzenleyicisi** (`src/159-stk2-kabul.jsx` `Stk2YetkiEki`): "Ücret (yeni model)" bölümü, dört ayrı kutu — `gor`, `tanimla`,
  `ucretsiz_dogrula`, `tamamla`. Kutular yalnız `kullanicilar[].yetkiler.ucret.<anahtar>` yazar; birbirini kendiliğinden işaretlemez.
  Sunucu kuralları değişmedi ve esas: tanımlama / öneri onayı / çakışma çözümü ücret görmeyi de ister. Bölüm yalnız M4 kurulu veritabanında
  görünür. Sınama a4e1 P1–P4 (Yönetici, Yönetici olmayan kullanıcıya kutuları verir / alır; her adımda sunucu kararı ölçülür).
- **Geçmiş belge kuralı** (`M4-mali.sql`): yeni iç yardımcılar `stk2_a4_modul_gor`, `stk2_a4_tanim_belge_gor` (geri al dosyasına eklendi).
  `stk2_ucret_gecmisi`: tanım geçmişi `tanimlar` görüntüleme (+ ürüne özelse `stok`, kişiye özelse `cari`), işçilik geçmişi `uretim` + `cari`
  görüntüleme ister; ücret görme tek başına yetmez, belge yetkisi de tek başına yetmez. `stk2_ucret_tanimlari(true)` geçersiz satırları aynı
  kuralla süzer. **Hangi modülün "ilgili belge" sayıldığı benim seçimim** (230 §3a tablosu). authenticated'a açık uç işlev sayısı değişmedi (10).
  Sınama a4 Y10 (güncellendi), Y11 (15 hücre), Y12.
- **E1 çevrimdışı** (`src/159-stk2-ucret.jsx`): tarayıcı çevrimdışıyken onay ve "Sonucu doğrula" istek göndermez, yeni kimlik üretmez,
  belirsiz kaydı silmez; bağlantı dönünce kendiliğinden gönderim yok. Uygulamanın çevrimdışı kilidi ve yazma katmanı DEĞİŞMEDİ. Sınama a4e1
  C1–C6, uygulama kilidi AÇIK (`test/ekran/ortak-ekran.js` `ekranAc` yeni `kilit` seçeneği; varsayılan değişmedi). Sınır: Playwright
  `setOffline` (tarayıcı düzeyi taklit).
- **Koşu listesi** (`test/kosu.sh`): `birim-a3r2.js` ve `birim-recete-damga.js` listeye eklendi. "ATLANDI" denetimi susturulmadı.

**Sonuçlar (hepsi sırayla; `$S/kos-e1d.txt`):** a4 (den210_208) **108 ✓ / 0 ✗**; a4e1-ekran **40 ✓ / 0 ✗** (den210_208) ve **40 ✓ / 0 ✗**
(den210). A3 ekran regresyonu: a3e6 28/0, a3e5 38/0, a3e4 34/0, a3 260/0/0⚠, a3e3 43/0, a3e2 37/0, a3e 33/0, a3r2 23/0, a3r2-kutu 4/0,
a3-kabul 13/0; a1e (A3 kurulu) 53/0; a2e (A3 kurulu) 41/0. Birim: birim-a3r2 34 ✓, birim-recete-damga 20 ✓ (tek başına).
`kosu.sh` (KOSU_IS=4): **çıkış kodu 0**, senaryo 285 / AYNI 285, ATLANDI satırı yok; `birim-a3r2` ve `birim-recete-damga` koşunun içinde geçti (günlükte O / A bölümleri). Önceki turun rc=1 nedeni (iki ATLANDI) giderildi; bu koşu tam temizdir.

**E1 YEREL KABUL KAYDI** (kullanıcı: "Bunlar geçerse E1'i yerelde kabul kaydına al"): üç kapanış maddesi ve koşu listesi geçti → E1 güvenli öneri doğrulama ekranı yerelde kabul edildi (230 §6a). Kabul yalnız E1'i kapsar: E2–E4, ücret taşıma (51 aday onaylanmadı), dilim 2, canlı / main / yayın DEĞİL. sha256 (ilk 16): M4-mali.sql 03a74dfcc60a1054, geri al 8d8fe8c18c0792a0, src/159-stk2-ucret.jsx a14da542a0f368af, src/159-stk2-kabul.jsx b4a87bfc48e94115, a4e1-ekran.js 167b6e4689837ead, a4-sinama.js b04c4d2b20ba1c77, atolye-erp-v1.744.912.html ff78d2c3c7cc7dda (izlenmez).

**Açık bulgular (değiştirilmedi; E2–E4'ten önce karar gerekir):**
1. `stk2_iscilik_kayitlari` (geçmiş değil, güncel liste) `ucret.gor` ile BÜTÜN üretimlerin birim ücret / tutarını verir; ilgili belge
   (üretim / cari görüntüleme) aranmaz. E3 / E4 bu işlevi okur.
2. `stk2_ucret_tanim_kaldir` ücretsiz tanımda da `ucret.tanimla` ister (ayrıca `ucretsiz_dogrula` + `gor`). 230 §3 "ücretsiz tanım kaldır =
   `ucretsiz_dogrula` + `gor`" der; sunucu daha dar. E2 bu işlevi kullanır.

## 11. E2–E4 turu — ücret tanımları, ücreti açık teslimler, işçilik kayıtları (14 Aralık 2026; YEREL, istemci 1.744.913)

Kullanıcı (14 Aralık): işçilik listesinde ücret yetkisi + Üretim ve Cari görüntüleme sunucuda birlikte; yetkisiz belge / kişi bilgisi de
dönmesin; ücretli tanımı kaldırmak `tanimla`, ücretsizi `ucretsiz_dogrula`, ikisinde `gor`; kaldırma gerekçeli pasifleştirme; sınırlı ad
okuma yollarıyla E2–E4. 51 aday TAŞINMADI; dilim 2, canlı SQL, `main`, `surum.json`, yayın YOK. Bu tur **kabul kaydı değildir**.

**Sunucu (`M4-mali.sql`, yalnız yerel PG):**
- `stk2_a4_iscilik_belge()` (yeni): `uretim` + `cari` görüntüleme yoksa 42501. Çağıranlar: `stk2_iscilik_kayitlari` (satır HİÇ dönmez),
  `stk2_iscilik_tamamla`, `stk2_iscilik_ucretsiz_dogrula`, `stk2_iscilik_cakisma_coz` (yazmalara uygulanması BENİM SEÇİMİM).
- `stk2_ucret_tanim_kaldir`: yetki kaldırılan tanımın türüne göre (ücretli → `tanimla`, ücretsiz → `ucretsiz_dogrula`) + `gor`; satır
  silinmez (`gecersiz_zamani`, `gecersiz_gerekce`, `gecersiz_eden`).
- **Bulgu ve düzeltme:** `stk2_ucret_tanimla` değiştirme yolu yalnız YENİ tanımın türüne bakıyordu → kaldırma kuralı değiştirerek
  dolanılabiliyordu. Artık eski tanımın türünün yetkisi de aranır (a4 Y16).
- Adlar: `stk2_ucret_tanimlari` → `urun_ad` (stok), `proses_ad` (tanimlar; yeni `stk2_a4_proses_ad`), `cari_ad` (cari);
  `stk2_iscilik_kayitlari` → `siparis_no`, `urun_ad`, `proses_ad`, `personel_ad` (işlev belge kuralıyla korunuyor). Yetki yoksa `null`.
- `stk2_ucret_gecmisi('tanim')`: eşit zamanlı olaylarda "geçersiz kılındı" "tanımlandı"dan önce LİSTELENİR. Bu yalnız bir GÖSTERİM
  kuralıdır (§12'de netleştirildi): değiştirmede eski ve yeni satır aynı işlemde aynı `now()` ile yazılır, veritabanında aralarında önce /
  sonra yoktur; kural gerçek işlem sırasını değiştirmez, hiçbir şey yazmaz.
- Geri al: `M4-mali-geri-al.sql` iki yeni işlevi düşürür.

**İstemci:** `src/159-stk2-ucret-yonetim.jsx` (E2 / E3 / E4 + geçmiş paneli + ortak belirsiz / çevrimdışı şeridi), `src/158-stk2-ekran.jsx`
üç sekme. Ayrıntı ve 230 ile karşılaştırma: 230 §2 "E2–E4 uygulama notu", §6b.

**Sınama sonuçları (sırayla):**
- `a4-sinama.js` **113 ✓ / 0 ✗** (Y13 ad süzgeci, Y14 kaldırma yetkisi k1–k5, Y14b pasifleştirme, Y15 işçilik belge matrisi, Y16 değiştirme
  açığı; S6 görücüsü belge yetkili kullanıcıya çevrildi — yeni kural yüzünden, beklenti gevşetilmedi).
- `a4e2-ekran.js` (yeni) **36 ✓ / 0 ✗**: yetki Y1–Y6, tanım E1–E7 (geçmiş korunması E3 / E4 / E6), açık teslim T1–T6, yanıt kaybı B1–B6,
  eşzamanlılık İ1–İ3, çevrimdışı C1–C6, SON. İlk koşu 31 / 5'ti: E5 beklentisi fikstürdeki ikinci tanımı (aynı anahtar) saymıyordu ve eşit
  zamanlı iki olayın LİSTELENME sırası belirsizdi (sunucudaki gösterim sıralaması sabitlendi — yalnız gösterim, §12); B1 / B2 / B3 / B6 gönderim SAYISINI kesin bekliyordu — yazma katmanı ağ hatasında aynı gövdeyi
  yeniden dener (E1'de de ölçülmüştü); beklenti "her gönderim aynı gövde + yenilemeden sonra artmadı + doğrulamadan sonra arttı" oldu.
- Regresyon (14 Aralık, sırayla, den210_208; çıktılar `test/model2/cikti/`): `yap.sh` rc=0 (derleme OK, 1.744.913); a4 113/0; a3e2 37/0;
  a4e1 40/0; a4e2 36/0; a3e6 28/0, a3e5 38/0, a3e4 34/0, a3-sinama 260/0/0⚠, recete 111/0, ycz 45/0, a3e3 43/0, a3e 33/0, a3r2 23/0,
  a3r2-kutu 4/0, a3-kabul 13/0; a1e (A3 kurulu) 53/0, a2e (A3 kurulu) 41/0, a4e1 (den210) 40/0; `KOSU_IS=4 ./test/kosu.sh` **rc=0**,
  285 senaryo / 285 AYNI, ATLANDI yok. (Koşu kaydındaki "hazır: …912" satırı betiğin eski kayıt dosyasını okumasından; gerçek yap.sh çıktısı
  "hazır: atolye-erp-v1.744.913.html".)
- sha256: `M4-mali.sql` 3575f3c72d23f2f4…, `M4-mali-geri-al.sql` 69d6edf7546a6d17…, `src/159-stk2-ucret-yonetim.jsx` e7f8ba138fec8c52…,
  `atolye-erp-v1.744.913.html` (yerel, commit'lenmedi) 54eafc1f2259b858….
- Durum: E2–E4 yerelde uygulandı ve ölçüldü; **kabul EDİLMEDİ** (karar kullanıcıda). 51 aday taşınmadı; dilim 2, canlı SQL, main, yayın YOK.

## 12. E2–E4 — YEREL KABUL KAYDI (ölçülen kapsam) + son sınırlı tamamlama (14 Aralık 2026; YEREL, istemci 1.744.914)

Kullanıcı (14 Aralık): "Rapora göre E2–E4'ün temel işlevleri ve güvenlik ölçütleri yerel kabul için uygun. Ancak 230'daki eksikler kapanmış
gösterilmemeli. E2–E4'ün ölçülen kapsamını yerelde kabul kaydına al. Son bir sınırlı tamamlama yap […] Ortak belirsiz işlem kaydı
kullanılabilir; çözülmeden başka yazma bu kaydı ezemesin. Bunun ölçüldüğünü raporda belirt. […] Geçmişte eşit zamanlı olayların sırası da
yalnız gösterim kuralı olarak belgelenmeli; gerçek işlem sırasını değiştirdiği izlenimi verilmemeli."

### 12.1 Kabul kaydı — sınırı

- **E2–E4, §11 ve bu bölümde ÖLÇÜLEN kapsamıyla yerelde KABUL EDİLDİ** (kullanıcı kararı; `claude/model2-yerel`, istemci 1.744.914 yerel).
- Kabul yalnız ölçülen maddeleri kapsar. 230 §6b / §6c'de "kısmen" ya da "ölçülmedi" olarak kalanlar kabul edilmiş SAYILMAZ (aşağıda 12.5).
- Kabulün DIŞINDA: 51 ücret adayının taşınması / onaylanması (yapılmadı), dilim 2 (yalnız kapsam belgesi yazıldı: 231; kod YOK), canlı SQL,
  `main`, `surum.json`, yayın.

### 12.2 Bu turda yapılan ve ölçülenler

| Madde | Ne yapıldı | Ölçüm |
|---|---|---|
| E2 süzgeçleri | Geçerlilik (geçerli / hepsi / geçersiz), ürün, proses, kişi süzgeçleri (`data-stk2-uy-suz`); seçenekler dönen satırlardan; "genel / kişisiz" ayrı seçenek; "x / y tanım (süzgeçli)" sayacı; sonuç yoksa ayrı ileti; temizle düğmesi. Eski "geçersiz kılınmışları göster" kutusunun yerine geçerlilik süzgeci | a4e2 **S1** (her süzgeç tek tek ve birlikte, veritabanındaki satırlarla karşılaştırıldı), E5 (geçerlilik "hepsi") |
| Çakışma paneli: teslim anı ↔ bugün | Aday tablosunda iki ayrı sütun: "Teslim anındaki değer (çözümde kullanılır)" ve "Bugünkü durum (yalnız bilgi)". Bugünkü durum sunucudan: `stk2_iscilik_kayitlari.cakisma_bugun` (yeni sütun; yalnız ücret görme + çakışmalı kayıtta dolu): `gecerli` / `degistirildi` (+ yerine geçen tanım, ücreti, geçerli mi) / `kaldirildi` (+ zaman, gerekçe) / `yok`. Çözüm hâlâ YALNIZ `cakisma_degerler`'i (teslim anı) okur | sunucu a4 **S9c** (zamlanan aday "değiştirildi → yerine 12", öteki "geçerli", `cakisma_adaylar` aynen, tamamlayıcıya `cakisma_bugun` null), **S16c** (kaldırılan aday "kaldırıldı + gerekçe", tutar 10/20 aynı); ekran a4e2 **S2** (iki sütun başlığı; cZ "sonradan kaldırıldı", cU "sonradan değiştirildi → yerine 25 — bu teslime UYGULANMAZ"), **S3** (çözüm sabit 20, 25 DEĞİL) |
| E3 / E4 tamir ve telafi işaretleri | `Stk2UyIsaret`: `atama_tur='tamir'` → "tamir", telafi → "telafi" rozeti; E3 satırı, E4 satırı, çakışma paneli başlığı | a4e2 **S4** (E3'te kTmr / kTmr2 "tamir", normal kayıt işaretsiz; E4'te tamir ve telafi kayıtları — veritabanındaki `atama_tur` / telafi bağıyla bire bir) |
| E4 üretim / iptal süzgeçleri | (§11'de vardı; ölçülmemişti) | a4e2 **S5** (üretim "ur-2" süzgeci yalnız o üretimin satırları; iptal süzgeci geri alınan kI teslimi — veritabanıyla karşılaştırıldı) |
| Yetkisiz aday seçilemez (ekranda) | Radyo kapalı + "seçilemez — bu aday için … yetkisi gerekir" notu; `onChange` ayrıca yetki korumasından geçer | a4e2 **S3** (Tamgor = gor + tamamla, ücretsiz doğrulama YOK: ücretsiz aday radyosu kapalı ve notlu; zorla tıklamada seçilmedi, Kaydet kapalı kaldı, İSTEK GİTMEDİ; ücretli adayla çözüm → sabit 20) |
| Yetki düzenleyicisi açıklaması | `ucretsiz_dogrula` / `tamamla` açıklamalarına "ayrıca Üretim ve Cari görüntüleme"; düzenleyicide not (`data-stk2-yetki-ucret-not`): işçilik ekranları ücret kutularına EK olarak Üretim · Görüntüleme ve Cari · Görüntüleme ister, biri yoksa sunucu satır / ad / tutar döndürmez; uyarı (`data-stk2-yetki-ucret-eksik`) eksik olanı adıyla sayar | a4e1 **P5** (not metni; Yeniucret'te yalnız «Cari · Görüntüleme» eksik uyarısı; kayıt değişmedi) |
| **Ortak belirsiz kayıt ezilmez** | Bkz. 12.3 | a4e2 **S6, S6b, S6c, S6d** |

### 12.3 Ortak belirsiz işlem kaydı — "çözülmeden başka yazma bu kaydı ezemesin" (ÖLÇÜLDÜ)

E2 ve E3 tek ortak belirsiz kaydı kullanır (`localStorage` `stk2:ucret-yonetim-belirsiz`; kullanıcı izni). Önceki turda koruma ekranın
React durumuna dayanıyordu: düğmeler belirsiz kayıt varken kapanıyordu, ama ekranın durumu bayatsa (kayıt başka sekmede ya da sayfa
yüklendikten sonra yazılmışsa) yeni bir gönderim kaydın ÜSTÜNE yazabilirdi. Şimdi:
- `stk2UcretYonBelirsizAl(kayit)`: gönderimden HEMEN önce tarayıcıdaki kaydı yeniden okur. Başka istek kimliğine ait kayıt varsa yeni gövde
  YAZILMAZ ve GÖNDERİLMEZ; ekran açık ret iletisiyle (bekleyen işlemin türü ve işlem kimliği; "Önce «Sonucu doğrula»") durur, bekleyen kayıt
  ekranlara yeniden duyurulur.
- `stk2UcretYonBelirsizBirak(istek)`: kayıt yalnız AYNI istek kimliğiyle silinir; başka bir yanıt başkasının kaydını silemez.

Ölçüm (a4e2 grup S, den210_208):
- **S6**: ekran açıkken tarayıcı deposuna (ekranın haberi olmadan — bayat durum taklidi) başka bir işlemin kaydı yazıldı (`ucretsiz_dogrula`,
  kTmr2, işlem kimliği `e2s-bekleyen-pid`); ardından kTmr için tamamlama gönderildi → **istek gitmedi**, kayıt bayt bayt AYNEN kaldı, ileti
  bekleyen işlem kimliğini söyledi, belirsiz şeridi çıktı.
- **S6b**: E2'de "Yeni tanım" kapalı, şerit var; "Sonucu doğrula" SAKLI gövdeyi gönderdi → kTmr2 ücretsiz, tek iz, iz saklı işlem kimliğiyle;
  kayıt temizlendi.
- **S6c**: ancak ondan sonra kTmr tamamlaması gönderildi → sabit 7, tek iz. **S6d**: sayfa hatası yok.
- Sınır: bayat durum aynı sayfada depoya doğrudan yazılarak taklit edildi. Sekmeler arası durum `storage` olayı + aynı gönderim öncesi
  yeniden okuma ile korunur; uygulamanın tek sekme kilidi (yazan tek sekme) ayrıca vardır. İki gerçek sekmeyle ayrıca SINANMADI.

### 12.4 Eşit zamanlı geçmiş olayları — YALNIZ GÖSTERİM KURALI

`stk2_ucret_gecmisi('tanim')` değiştirmede eski tanımın "geçersiz kılındı" olayını ve yeni tanımın "tanımlandı" olayını gösterir. İkisi AYNI
işlemde, aynı `now()` ile yazılır; veritabanında aralarında önce / sonra YOKTUR. Liste eşit zamanda "geçersiz kılındı"yı önce gösterir (`ek`
0 / 1). Bu yalnız okunurluk için bir sıralama kuralıdır: gerçek işlem sırasını değiştirmez, bir sıra iddiası değildir, hiçbir şey yazmaz.
§11'deki ve SQL yorumundaki ifadeler buna göre düzeltildi; a4e2 E5 beklentisi de "listeleme sırası" olarak açıklandı.

### 12.5 Kabul edilmiş SAYILMAYANLAR (açık; 230 §6c)

- E3'te telafi işareti tanımsız bir TELAFİ kaydıyla ekranda ölçülmedi; telafi işareti E4'te ölçüldü (E3 aynı `Stk2UyIsaret` bileşenini kullanır
  — bu bir çıkarım, ölçüm değil).
- Ortak belirsiz kaydın iki GERÇEK sekmede korunması ayrıca sınanmadı (12.3 sınırı).
- E2 süzgeçlerinden 230 §2'de adı geçen "adım türü" ve "kaynak" süzgeçleri yapılmadı (kullanıcı bu turda ürün, proses, kişi, geçerlilik
  istedi; kapsam genişletilmedi). Proses süzgeci tür + kimlik (`tur:id`) ile çalışır.
- Çakışma panelinin "bugünkü durum" sütunu bilgi amaçlıdır; yeni ücret gereken çakışmanın düzeltme yolu dilim 4'tür (değişmedi).

### 12.6 Sınamalar (yalnız ilgili; sırayla)

| Sınama | Sonuç |
|---|---|
| `yap.sh` (1.744.914) | rc=0, derleme OK (ilk koşu rc=1: SURUM_GECMISI kaydında `degisen` / `duzeltilen` yoktu → eklendi) |
| `a4-sinama.js` S grubu (den210_208) | 21 ✓ / 0 ✗ (S9c, S16c yeni) |
| `a4-sinama.js` tam (den210_208) | **115 ✓ / 0 ✗**, rc=0 → `cikti/a4-sinama.txt` |
| `a4e2-ekran.js` tam (den210_208) | **47 ✓ / 0 ✗**, rc=0 → `cikti/a4e2-ekran.txt`. Önceki iki koşu: 11/1 (S2: başlık CSS ile büyük harf, `innerText` → `textContent`; beklenti aynı), 46/1 (T4: panel açıklaması uzadı, 400 karakterlik kesme aday değerini dışarıda bıraktı → değer `[data-stk2-uy-aday-teslim]` hücresinden okunuyor; beklenti `ücretli 10` aynı) |
| `a4e1-ekran.js` (den210_208) | **41 ✓ / 0 ✗**, rc=0 (P5 yeni) → `cikti/a4e1-ekran.txt` |
| `a4e1-ekran.js` (den210, A4 şablonsuz) | **41 ✓ / 0 ✗**, rc=0 → `cikti/a4e1-den210.txt` |

**Tam regresyon tekrarlanmadı — gerekçe.** Değişiklikler yalnız M4'e bağlı dallarda: `159-stk2-ucret-yonetim.jsx` yalnız M4 sekmelerinde
çizilir; yetki düzenleyicisinin notu / uyarısı yalnız `m4` doğruyken çizilir; `M4-mali.sql` değişikliği `stk2_iscilik_kayitlari`'na yeni bir
SON sütun (yalnız okuma) ve bir yorumdur; `015-sabitler.jsx` yalnız sürüm kaydı. A1–A3 ve eski uygulama yolları bu dosyaları kullanmaz. Son
tam regresyon §11'dekidir (1.744.913; kosu.sh rc=0, 285/285 AYNI). Bu, 1.744.914 için tam regresyonun ÖLÇÜLDÜĞÜ anlamına gelmez.

sha256 (ilk 16): `M4-mali.sql` a963aca690fe419b…, `M4-mali-geri-al.sql` 69d6edf7546a6d17… (değişmedi; imza aynı),
`src/159-stk2-ucret-yonetim.jsx` 9d952d734591617d…, `src/159-stk2-kabul.jsx` 77479e8fbd8cf937…, `atolye-erp-v1.744.914.html` (yerel,
commit'lenmedi) 98de158761b82015….

Durum: E2–E4 ölçülen kapsamıyla YEREL KABUL; 12.5'tekiler açık. 51 aday taşınmadı; dilim 2 yalnız belge (231); canlı SQL, `main`,
`surum.json`, yayın YOK.

## 13. Dilim 2 kabul öncesi turda dilim 1 değişikliği — yetki sırası + sahiplik (14 Aralık 2026; YEREL, istemci 1.744.916)

Kullanıcı (aynen): "1. dilimin yazma ve sonuç okuma uçlarını da incele. Kayıtlı istek sonucu döndürülmeden önce güncel yetki, işlem türü
ve gerekiyorsa sahiplik denetlensin. Başkasının istek kimliğini bilen ve yetkisi sonradan kaldırılmış kullanıcılarla sına."

- **Bulgu:** altı yazma ucu (`stk2_ucret_tanimla`, `stk2_ucret_tanim_kaldir`, `stk2_iscilik_tamamla`, `stk2_iscilik_ucretsiz_dogrula`,
  `stk2_iscilik_cakisma_coz`, `stk2_ucret_oneri_onayla`) istek defterini (`stk2_a4_istek`) yetkiden ÖNCE okuyordu; kayıtlı istekte ilk sonuç
  yetki ve sahiplik denetlenmeden 200 dönüyordu. Eski paketle P grubu **2 ✓ / 7 ✗** (BEKLENEN önce kanıtı, `test/model2/cikti/a4-p-once.txt`).
  Tablolar iki pakette de değişmedi (P8): bilgi sızıntısı + yanıltıcı başarı; çift kayıt değil.
- **Düzeltme (`M4-mali.sql`, sha256 ilk 16 `e271ce4b6216cbe2`):** yetki (işlem türüne göre; tekrar yolunda eski tanımın / kaydın türüne
  göre) ve işçilik belge kuralı defterden önce; `stk2_a4_istek` başka kullanıcının isteğinde **M2426**. İşlem türü / özet denetimi (aynı istek
  başka içerikle M2426) değişmedi. Dilim 1'in ayrı sonuç okuma ucu yok; "Sonucu doğrula" yazma ucuna aynı gövdeyi gönderir.
- **Sonra:** P grubu **9 ✓ / 0 ✗**; tam a4 **124 ✓ / 0 ✗** (M4-2 kurulu ve kurulu değil). M4 işlev parmak izi `8ecb384d…` → **`b47eb0e74834f78293c1cc3339f23236`**.
- **İstemci (1.744.916):** "Sonucu doğrula"da 42501 / sahiplik M2426 artık saklı kaydı silmez ("Doğrulanamadı — işlem yapılmış olabilir,
  kayıt korunuyor"); ücret önerileri ve ücret yönetimi ekranları ortak `stk2DogrulamaKesinDegilMi` kullanır. Bu yol yalnız hakediş ekranında
  ekrandan ölçüldü (A4-2-RAPOR §000.3 H2E-E7 / E11); dilim 1 ekranlarında EKRANDAN ölçülmedi — a4e1 / a4e2 regresyon olarak koşuldu.
- Ayrıntı ve açık iş listesi (belirsiz kayıt deposu, kullanıcıya göre anahtar): A4-2-RAPOR §000.
