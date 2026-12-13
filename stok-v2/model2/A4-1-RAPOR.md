# A4 dilim 1 — yerel uygulama raporu (2. tur)

13 Aralık 2026. Kapsam: `stok-v2/tasarim/229-A4-MALI-AYRIM-KAPSAMI.md` §8 dilim 1, kullanıcının 1. tur talimatı ve 2. tur koşulları.

**Kabul durumu.** Kullanıcı (2. tur): "A4/1'in ölçülen kısmı olumlu; iki konu kapanmadan tam kabul vermeyelim: ara prosesin gerçek
teslim akışı ve canlıdaki iki farklı işlev gövdesi." Bu turda:
- ara proses teslim akışı yerelde uçtan uca sınandı (§2.7);
- canlı gövde konusu: kullanıcı salt okur sorguyu çalıştırdı; sonuç karşılaştırıldı — **kod farkı 0** (§5.1). Aday taban `den210_208`
  sorgunun kapsadığı 18 öğede canlıyla birebir; A1–A4 bu tabanda yeniden koşuldu (§3).
Tam kabul kararı kullanıcınındır; bu rapor tam kabul iddia etmez.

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
| `stok-v2/model2/M4-mali.sql` | Tek işlem. Önkoşul: M1–M3 kurulu ve değişmemiş (stk2 işlev parmak izi `0e67d43b…`), A4 nesnesi yok. 2. turda değişti (§2.6–2.9). | `ed68aa88966ba00f7aea98e943ea0de04830814a4ec48d01fde212efb964a50a` |
| `stok-v2/model2/M4-mali-geri-al.sql` | A4 tablolarında satır varsa reddeder; yoksa her şeyi kaldırır, parmak izinin M3 hâline döndüğünü denetler. 2. turda yeni işlevler eklendi. | `f7b8e14268f7619948c6ea17f7cb11110680b28dcaff615af0294f2eb07515d6` |
| `stok-v2/model2/G2-eski-uretim-onkosul.sql` | Canlı için **salt okur**: açık eski üretim listesi (değişmedi). | `5dd6ef4bfa7d1ba1c4cba1c00b762aad0780387f165e1077ed68a49ae77f40d8` |
| `stok-v2/model2/A4-1-canli-govde-salt-okur.sql` | **YENİ — canlı için salt okur** (yalnız `pg_catalog`): 15 işlevin satır sonu / kod özeti, `rez%` tetikleyicileri, iki işlevin satır özetleri (§5). | `5614eb50c8e396764516bff3b1a6d92488d5d87feefdf0d4b0a8b246c8b55fc9` |
| `stok-v2/model2/A4-1-canli-govde-metin-salt-okur.sql` | **YENİ — canlı için salt okur, YALNIZ GEREKİRSE** (kod farkı çıkarsa): `fis_iptal` ve `fis_kes_rez`'in CR'siz tam metni. | `79210e044d725ee77142c3f1c88138f0ecb87c8614a7b862f00c3fa6437f2373` |
| `test/model2/govde-karsilastir.js` | **YENİ**: canlı çıktısını (Supabase CSV ya da psql) yerel tabanla sınıflar: AYNI / YALNIZ_SATIR_SONU / KOD_FARKI (+ satır numaraları) / CANLIDA_YOK / YERELDE_YOK. | — |
| `test/model2/a4-sinama.js` | Gruplar K, G, E, **B**, T, **A**, **S**, Y, O, **N**, D (kalın = 2. tur). | — |
| `test/model2/cikti/` | `a4-sinama.txt`, `a3-sinama-m4kurulu.txt` (den210); `a{1,2,3,4}-sinama-hiza208.txt`, `a3-sinama-m4-hiza208.txt` (den210_208). | — |

Hata kodları M24xx: M2401 sürüm 2 üretime eski yoldan mali satır · M2402 D1'de eski üretime yeni işçilik ya da işçilik satırında iptal
dışı değişiklik · M2403 üretim kaydına mali alan ekleme / değiştirme · M2410 D1 geçiş önkoşulu · M2420 geçersiz alan / değer /
onaylanamaz öneri sınıfı · M2421 tanım yok / geçersiz · M2422 bayat / çakışan tanım ya da öneri · M2423 kayıt durumu uygun değil ·
M2424 gerekçe zorunlu · M2425 doğrudan yazma / değişmezlik · M2426 aynı istek farklı içerik · **M2427 (yeni) aynı öncelik basamağında
birden fazla geçerli tanım.**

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

### 2.6 Aynı öncelikte birden fazla geçerli tanım — sessiz seçim YOK (2. tur, yeni; grup S)
Kullanıcı: "kullanılan tanım teslim kaydında izlensin. Aynı öncelikte birden fazla geçerli tanım varsa sessiz seçim yapılmasın."
- **İz:** teslim kaydında `tanim_id` ve `oncelik` (1..4) var; 2. turda kişi + ara proses yolunda da sınandı (A4-A2 / A3).
- **Birinci savunma:** tekil dizin `stk2_ucret_tanim_tek` (kapsam, `coalesce(urun_id,'')`, adım türü, proses, `coalesce(cari_id,'')`;
  yalnız geçerli tanımlar). NULL ürün / kişi aynı anahtar sayılır; ikinci geçerli genel kişisiz tanım sahibi tarafından bayrakla bile
  yazılamaz (A4-S1: 23505).
- **İkinci savunma:** `stk2_a4_ucret_bul` artık her basamakta SAYAR. İlk dolu basamakta 1'den fazla geçerli tanım varsa **M2427** ile
  durur (iletide tanım kimlikleri, ücret yok). Teslim Al da aynı kodla durur, işlem yazılmaz (A4-S2; dizin kaldırılıp çift tanım konan bozuk
  kopyada). Üst basamakta tek tanım varsa karar odur; alttaki çift kullanılmaz (A4-S3).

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
| `a4-sinama` (11 grup) | den210 (model 2 şablonu) | **77 ✓ / 0 ✗** | `cikti/a4-sinama.txt` |
| `a4-sinama` | **den210_208** (canlıya hizalı aday, §5) | **77 ✓ / 0 ✗** | `cikti/a4-sinama-hiza208.txt` |
| `A3_M4=1 a3-sinama` | den210 | 260 ✓ / 0 ✗ / 0 ⚠ | `cikti/a3-sinama-m4kurulu.txt` |
| `A3_M4=1 a3-sinama` | den210_208 | 260 ✓ / 0 ✗ / 0 ⚠ | `cikti/a3-sinama-m4-hiza208.txt` |
| `a3-sinama` (M4'süz) | den210_208 | 260 ✓ / 0 ✗ / 0 ⚠ | `cikti/a3-sinama-hiza208.txt` |
| `a2-sinama` | den210_208 | 108 ✓ / 0 ✗ / 1 ⚠ (önceki ⚠ ile aynı: A2-R5 güvence sınırı) | `cikti/a2-sinama-hiza208.txt` |
| `a1-sinama` | den210_208 | 182 ✓ / 0 ✗ / 2 ⚠ (önceki ⚠ ile aynı: S-3 SINIR, REZ SINIR) | `cikti/a1-sinama-hiza208.txt` |
| `govde-karsilastir` | canlı sonucu ↔ den210 / den210_208 | §5.1 | `cikti/govde-karsilastir-canli.txt` |

den210_208 satırları, `rez_tuketim_tamamla` CRLF'ye çevrildikten sonra (son hâl) yeniden koşuldu; sayılar aynı (a4 77/0, a1 182/0/2⚠, a2 108/0/1⚠, a3 260/0/0, a3+M4 260/0/0).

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
9. **(yeni)** M2427 bozulmuş veri için ikinci savunma; düzeltme yolu tanımlardan birinin `stk2_ucret_tanim_kaldir` ile kaldırılması (ileti
   bunu söyler). Teslim durur — ücreti sessizce `tanimsiz` saymak yerine (seçim).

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

- Canlı gövde: sorgu kapsamında kapandı (§5.1); kapsam dışı nesneler ölçülmedi.
- Ücret taşıma — yapılmadı; öneri + doğrulama var, canlıda hiçbir öneri onaylanmadı. Biçim eşlemesi (seçim 8) için karar gerekirse ayrıca.
- Geçmiş mali kayıtların düzeltme yolu ve mal taşıyan geçmiş satırın iptali — dilim 4 (kullanıcı kararı); S-3 gevşetilmedi.
- 1-E ekranları (ücret tanımı, öneri doğrulama, ücretsiz doğrulama, "ücreti tamamlanacak teslimler", G2 listesi); 485 istemcisinin D1
  iletilerini nasıl gösterdiği (ekran sınaması yok).
- Cari, hakediş, mali fiş (dilim 2–3); `olusturan` kuralı (dilim 6); ücret kopyalarının gizlenmesi (A4-8 / 7a–7c).
- Sınama düzeni notu: A3 fikstüründe M4, D1 açıldıktan SONRA kurulur; canlı sırası tersi (önce M4, sonra D1) G ve B gruplarında sınandı.
