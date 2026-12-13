# A4 dilim 1 — yerel uygulama raporu (eski yol işçilik engeli, G-A4-2 önkoşulu, kimlikli ücret, teslimde sabitleme)

13 Aralık 2026. Kapsam: `stok-v2/tasarim/229-A4-MALI-AYRIM-KAPSAMI.md` §8 dilim 1 ve kullanıcının bu turdaki talimatı.

**Sınırlar.**
- Yalnız yerel: `claude/model2-yerel`, yerel PostgreSQL 16 kopyaları. **Canlıya bağlanılmadı, canlı SQL çalıştırılmadı.**
- main, `surum.json`, yayın, deneme projesi kapsam dışı. `src/` (istemci) değişmedi; ekran yok.
- **Cari ya da hakediş fişi yazılmadı** (dilim 2–3).
- **Ücret eşlemeleri / taşıma kesinleştirilmedi.** Eski ad anahtarlı ücretler (`urunler.proses_ucretleri`, `ek.araProsesUcretleri`,
  `tanimlar.araProsesler[].ucret`) kimlikli tanıma taşınmadı; öneri işlevi de yazılmadı. Canlı salt okur sonucu (§5) bu karara girdi
  olarak raporlanır.
- Bu dilim A4'ün kullanılabilir olduğu anlamına gelmez (229 kapı U); canlı hazırlığı iddia edilmez (kapı C).

## 1. Dosyalar

| Dosya | Ne | SHA-256 |
|---|---|---|
| `stok-v2/model2/M4-mali.sql` (755 satır) | Tek işlem. Önkoşul: M1–M3 kurulu ve değişmemiş (stk2 işlev parmak izi `0e67d43b…`), A4 nesnesi yok. | `bd4902e7addc83eb505e629076a2ea35ea55d72419a9958730c9a36fcbee72e9` |
| `stok-v2/model2/M4-mali-geri-al.sql` | A4 tablolarında satır varsa reddeder (sayıları listeler); yoksa tetikleyicileri, işlevleri, 4 tabloyu, görünümü kaldırır; parmak izinin M3 hâline döndüğünü denetler. | `2c417f35d5851e031fe7b438a5ab5d950d7ea6a8f4d05ac4d3b7d12096e1517c` |
| `stok-v2/model2/G2-eski-uretim-onkosul.sql` | Canlı için **salt okur** tek SELECT (stk2 tabloları gerekmez): ÖZET (GEÇER / GEÇMEZ + sayı) + açık eski üretim satırları. Bu turda gönderilmedi; kesim öncesi kullanılır. | `5dd6ef4bfa7d1ba1c4cba1c00b762aad0780387f165e1077ed68a49ae77f40d8` |
| `test/model2/a4-sinama.js` | A4 dilim 1 sınaması (K, G, E, T, Y, O, D grupları). | — |
| `test/model2/a3-sinama.js` | Modül olarak da yüklenebilir (dışa aktarım); `A3_M4=1` ile fikstürde M4 kurulur. Doğrudan koşu davranışı aynı (260/0/0). | — |
| `test/model2/cikti/a4-sinama.txt`, `a3-sinama-m4kurulu.txt`, `a{1,2,3}-sinama-a4tur.txt` | Koşu çıktıları. | — |

Hata kodları M24xx: M2401 sürüm 2 üretime eski yoldan mali satır · M2402 D1'de eski üretime ürünsüz işçilik · M2403 üretim kaydına mali
alan · M2410 D1 geçiş önkoşulu · M2420 geçersiz alan / değer · M2421 tanım yok / geçersiz · M2422 bayat / çakışan tanım · M2423 kayıt
durumu uygun değil · M2424 gerekçe zorunlu · M2425 doğrudan yazma / değişmezlik · M2426 aynı istek farklı içerik.

## 2. Ne yapıldı

### 2.1 Eski yoldan model 2'ye işçilik — sunucuda kapalı (dilim 0 açıkları Y2b, Y3, Y6)
- Tetikleyici `a0_stk2_a4_iscilik_koru` (`car_hareket`, `stk_fis`; ekleme / güncelleme / silme, eski ve yeni satır birlikte):
  - `uretim_id` sürüm 2 üretimse **her rol için** M2401 (Yönetici, dar yetkili oturum, sahibi — hepsi sınandı).
  - `uretim_id` boş ama işçilik satırı ve sipariş no bir sürüm 2 üretimin ise M2401 (bağı düşürülmüş işçilik).
- Tetikleyici `a0_stk2_a4_uretim_mali_koru` (`uretim`): `ek` içindeki `bolumTahakkuklari`, `prosesUcretleri`, `araProsesUcretleri`,
  `tamirUcret`, `iscilik` değişirse sürüm 2 üretimde her dönemde, D1'de her üretimde M2403. Diğer `ek` alanları ve not serbest.
- **Bağımsız mali işlemler kapatılmadı:** üretimsiz ödeme, üretimsiz işçilik, sürüm 2 siparişin numarasını taşıyan ama işçilik olmayan
  ödeme kabul (A4-E5). S-3 (M2080) aynen çalışıyor (A4-E6).

### 2.2 G-A4-2 — eski üretimler D0'da kapatılır, D1'de yeni geçiş yolu yok
- Görünüm `stk2_a4_acik_eski_uretim_v`: sürüm 1 (stk2_uretim satırı yok) ve aşaması `Tamamlandı` değil **ya da** tamamlanmamış eski işi
  olan üretimler; nedenleriyle. `Planlandı` da açık sayılır (D1'de model 2'de başlatılamaz, M2204).
- Tetikleyici `stk2_a4_gecis_onkosul` (`stk2_ayar.acik_donem` D0 → başka): açık eski üretim varsa **M2410**, iletide sayı, ilk 10
  sipariş no + neden ve tam liste yolu; dönem değişmez. Ortak satıra bağlı: `stk2_donem_ac` de elle güncelleme de durur.
- Kullanıcıya hangi üretimleri kapatacağı: canlıda `G2-eski-uretim-onkosul.sql` (salt okur), yerelde görünüm. İkisi aynı listeyi verir (A4-G2).
- D1'de eski üretimin teslimi: mal taşıyan satır **M2080** (S-3 ile aynı kod, S-3 gevşemedi) ama açık iletiyle — "Eski üretim SNM-… (sürüm 1)
  … eski üretimler D0'da kapatılmalıdır (D1'e geçiş önkoşulu)". Ürünsüz işçilik **M2402** (dilim 0'da Y4b KABUL'dü).

### 2.3 Ücret tanımları — kimlikle ve geçmişiyle (`stk2_ucret_tanim`)
- Anahtar: kapsam (`genel` / `urun` + ürün kimliği), adım türü (`proses` / `ara_proses` — mevcut ana / ara ayrımı korunur), proses
  kimliği (Tanımlar `prosesler[].id` ya da `araProsesler[].id`; ad ya da yanlış listedeki kimlik M2420), isteğe bağlı kişi (cari kimliği).
- Durum `ucretli` (birim > 0, en çok 4 ondalık) ya da `ucretsiz` (birim boş, gerekçe zorunlu). 0 ya da boş ücretli tanım doğamaz.
- Satır değişmez: değişiklik = yeni satır (`onceki_id` ile) + eskinin geçersiz kılınması (gerekçeli), aynı işlemde. Bayat `onceki_id`
  M2422; geçerli tanım varken `onceki_id`'siz M2422; gerekçesiz M2424. Kaldırma da gerekçeli geçersiz kılmadır; silme yok.
- **Öncelik (açık tanım; ilk bulunan karar verir, "ücretsiz" de karardır):** 1) ürün + adım + kişi · 2) ürün + adım · 3) genel + adım + kişi ·
  4) genel + adım · hiçbiri → `tanimsiz`. Ürüne özel tanım genelden, aynı kapsamda kişiye özel kişisizden önce gelir.

### 2.4 Teslimde sabitleme (`stk2_iscilik_kayit`, `stk2_iscilik_iz`)
- `stk2_uretim_islem`'e eklenen her `teslim_al` (sağlam adet > 0) **aynı işlemde** bir kayıt doğurur:
  - `sabit` (kaynak `tanim`, tanım kimliği, öncelik basamağı, birim ücret, tutar = round(adet × birim, 2) sunucuda),
  - `ucretsiz` (kaynak `ucretsiz_tanim`; birim / tutar BOŞ, 0 tutarlı satır değil),
  - `tanimsiz` (birim / tutar BOŞ — 0 sayılmaz; teslim durmaz).
- Hurda adede ücret yok (kayıt adedi = sağlam); yalnız hurda teslimde kayıt yok. Telafi işi normal proses ücretini alır (kayıtta `telafi`).
  Tamir işi tanımdan ücret almaz → `tanimsiz` (sonradan tamamlanır ya da ücretsiz doğrulanır).
- Teslim geri alınınca kayıt aynı işlemde `iptal` (silinmez, ücret alanları değişmez) + iz satırı.
- Sonradan: `stk2_iscilik_tamamla` (`tanimsiz` → `sabit`, kaynak `tamamlama`) ve `stk2_iscilik_ucretsiz_dogrula` (`tanimsiz` → `ucretsiz`,
  kaynak `ucretsiz_dogrulama`); ikisi de gerekçeli, istek kimlikli, iz yazar. Tanım sonradan eklenince eski `tanimsiz` kayıt kendiliğinden
  değişmez.
- Teslim / geri alma dönüşleri DEĞİŞMEDİ (tutar anahtarı yok).

### 2.5 Yetkiler ve gizlilik (K-A4-10)
- `ucret.tanimla`, `ucret.ucretsiz_dogrula`, `ucret.tamamla`, `ucret.gor` ayrı (Yönetici rolü `yetki_var_mi` kuralıyla hepsine sahip).
- 4 tabloda RLS açık, politika 0, `authenticated`'a tablo / görünüm / dizi hakkı 0; iç işlevler kapalı, yalnız 6 uç işlev açık.
  Yönetici oturumu bile tabloları ve görünümü doğrudan okuyamaz (42501).
- Yazma dönüşleri yalnız kimlik + istek; ret iletileri ücret / tutar taşımaz (49 iletinin argüman taraması + çalışma anı sınaması).
- `stk2_iscilik_kayitlari`: `gor` değilse (tamamlayıcı / doğrulayıcı) birim ücret, tutar, tanım, öncelik BOŞ döner.
- Doğrudan yazma (sahibi dahil) M2425; bayrakla bile sabit kaydın ya da tanımın ücreti değişmez, iz silinmez.

## 3. Sınama sonuçları (sırayla koşuldu)

| Koşu | Taban | Sonuç | Çıktı |
|---|---|---|---|
| `a4-sinama` | A3 fikstürü + M4 (D1) ve ayrı D0 kopyaları | **53 ✓ / 0 ✗** | `cikti/a4-sinama.txt` |
| `a3-sinama` (M4'süz) | A1 + A2 + A3 | 260 ✓ / 0 ✗ / 0 ⚠ (önceki turla aynı) | `cikti/a3-sinama-a4tur.txt` |
| `A3_M4=1 a3-sinama` | A3 fikstürü + M4 | 260 ✓ / 0 ✗ / 0 ⚠ | `cikti/a3-sinama-m4kurulu.txt` |
| `a2-sinama` | A1 + A2 | 108 ✓ / 0 ✗ / 1 ⚠ (önceki turla aynı ⚠: A2-R5 güvence sınırı) | `cikti/a2-sinama-a4tur.txt` |
| `a1-sinama` | A1 | 182 ✓ / 0 ✗ / 2 ⚠ (önceki turla aynı ⚠: S-3 SINIR, REZ SINIR) | `cikti/a1-sinama-a4tur.txt` |

`a4-sinama` grupları (dar yetkili **gerçek oturumlar**: `authenticated` rolü + jwt + sürüm başlığı):
- **K** kurulum / geri alma: A3'süz tabanda kurulmaz; ikinci kurulum reddi; boş geri almada şema dökümü birebir ve parmak izi M3; veri
  varken geri alma reddi; Yönetici oturumu tablo / görünüm / iç işlev 42501.
- **G** önkoşul: liste doğru (Kesimde, Planlandı, Tamamlandı ama açık işli); G2 sorgusu aynı listeyi verir; M2410 (sahibi; Yönetici
  oturumu `stk2_donem_ac`'a zaten 42501 — dönem açma uygulamaya kapalı); elle güncelleme de M2410; tek açık kalan da durdurur; kapatılınca geçer.
- **E** eski yol: dilim 0 Y2b / Y2 / Y3 / Y6 artık ret (Yönetici + dar cari yetkili + dar üretim yetkilisi); bağı düşürülmüş işçilik ret;
  bağımsız mali işlemler kabul; S-3 aynen; D1'de eski üretim M2080 / M2402 açık iletiyle; yeni üretim satırına mali alan ret; sahibi
  doğrudan bağlama da ret.
- **T** sabitleme: tanımsız, dört basamak öncelik, kaldırma sonrası düşüş (eski sabit kayıt değişmez), değişiklik geçmişi, ücretsiz,
  hurda, telafi, tamir, geri alma → iptal + iz, ara proses kimlik doğrulaması, değişmezlik, A1–A3 denetimleri temiz, **grup boyunca
  car_hareket ve cariler değişmedi**.
- **Y** yetki / dönüş: üç yazma yetkisi + görme ayrı; çapraz yetkiler 42501; dönüşlerde tutar yok; yanıt kaybı (aynı istek → ilk sonuç,
  farklı içerik → M2426, iletide ücret yok); yalnız teslim yetkili oturum teslim alır ve ücret sabitlenir ama kayıtları okuyamaz.
- **O** 229 §5 kalanları: A4-T6 (D0'da 485 ÜRT yükü M4 öncesi / sonrası aynı), A4-O3 (politika / hak taraması), A4-T4b (0 / boş / ücretsizde
  ücret reddi, kaldırılmış tanımda `tanimsiz`), A4-T1 (fason ücretli teslim cariye yazmaz), A4-T5 (teslim yükünde ücret alanı M2012 —
  A3'ün tanınmayan alan reddi), A4-T3 (proses adı değişince aynı tanım), A4-T4c, MB-2, MB-9.
- **D** M4'teki hata iletilerinin argümanlarında ücret / tutar yok.

## 4. Tasarım seçimleri (kullanıcı kararı DEĞİL — benim seçimim; değişebilir)

1. Öncelik sırası "ürün, kişiden önce" (ürüne özel genel tanım, genel kişiye özel tanımı yener). Canlıda kişiye göre ücret farkının izi
   yok (§5 S5), kişiye özel tanım yeni bir olanak; sıra tersine çevrilebilir.
2. Tamir işi tanımdan ücret almaz → `tanimsiz` (485'te tamir ücreti atama başına elle giriliyordu; tanım kapsamı ayrıca kararlaştırılır).
3. D1'de eski (sürüm 1) üretime bağlı ürünsüz işçilik satırı M2402 — ekleme **ve** değiştirme / silme. S-3 mal taşıyan satırlarda bunu
   zaten yapıyor; 485'in işçilik satırları `urun_ad` taşıdığı için çoğu zaten S-3'e takılır. Etkisi: kapanmış eski üretimin ürünsüz işçilik
   satırı D1'de eski yoldan iptal edilemez. Canlıda bugün işçilik satırı 0 (§5 S6) — bugünkü etkisi yok. Yalnız eklemeye daraltılabilir.
4. D1'de **her** üretim kaydının mali `ek` anahtarları kilitli (sürüm 1 dahil). Canlıda `uretim.ek.bolumTahakkuklari` 0 satır (S6).
5. Önkoşul `stk2_donem_ac` yerine `stk2_ayar` satırındaki tetikleyicide (dönemi değiştiren her yol takılsın).
6. Kendi istek tablosu (`stk2_ucret_istek`); `stk2_istek`'e dokunulmadı.
7. `Planlandı` eski üretim açık sayılır (D1'de başlatılamaz, eski yolda bitirilemez → D0'da tamamlanmalı ya da kaldırılmalı).

## 5. Canlı salt okur sorgusunun (A4-0-salt-okur.sql) yorumu — ücret taşıma kararına girdi

Kullanıcı çalıştırdı; sonuç bu turda geldi. Kişi / cari adı seçilmedi.
- **S0 / S1:** 81 ürün, 6 proses tanımı, 2 ara proses tanımı. `proses_ucretleri`'ndeki **51 ad anahtarının 51'i tek adaylı tam eşleşme**
  (12 ürün, değerler pozitif). Belirsiz ya da adaysız anahtar yok → taşıma önerisi kullanıcı doğrulamasıyla yapılabilir durumda.
- **S4a / S4c:** iki ara proses tanımının ikisi de carili ve ücretli; `araProsesUcretleri` 4 anahtar, yetim 0, hepsinin tanımı var.
- **S5:** canlıda işçilik satırı 0; ücretin cariye göre ayrıştığı satır 0 → **kişiye göre ücretin kanıtı yok** (K-A4-9: yeni varsayım
  konmadı; kişiye özel tanım yalnız olanak).
- **S6 kopya envanteri** (dilim 7'nin tabanı): teklifler 1, `siparis_kalemleri.fiyat` 168, `urunler.fiyat_kurallari` 27,
  `urunler.proses_ucretleri` 12, `urunler.alis_satis_fiyati` 6, `urunler.ek.araProsesUcretleri` 3, `tanimlar.bolumler.personel.maas` 5;
  diğerleri 0 (`car_hareket` işçilik, `uretim.ek.bolumTahakkuklari`, `uretim.ek.prosesUcretleri`, `tamir_ucret`, `cariler.ek.maas`,
  `fiyatGruplari`, reçete şablonu işçiliği, açıklamada tutar).
- **S7 — AYRI BULGU (sapma):** `fis_kes(jsonb)` ve `fis_tek_kes` canlı md5'i yerelle aynı. **`fis_iptal` (`c203cec5…`) ve `fis_kes_rez`
  (`f8f1a94b…`) canlıda yereldeki tabandan (`27ec239d…`; `79a3eafe…` / model 2 `0368d46f…`) farklı.** Depodaki bütün SQL sürümleri ayrı bir
  yerel veritabanında tek tek kurulup ölçüldü (fis_iptal 5 aday, fis_kes_rez 2 aday): **hiçbiri canlı md5'iyle eşleşmiyor.** Canlıdaki bu iki
  gövdenin kaynağı depoda yok. Bu dilim bu iki işleve dokunmuyor; ama `den_canli485` "canlıya hizalı" sayılamaz bu iki işlevde. Öneri:
  canlıdaki iki gövdenin salt okur dökümü (yalnız `pg_get_functiondef`) alınıp depoya konmadan iptal / rezervasyon yoluna bağlı A4 dilimi
  (3, 4) canlıya hizalı sayılmasın. Karar kullanıcının.

## 6. Yapılmayanlar / sınananlar dışı

- Ücret taşıma (ad anahtarlı → kimlikli tanım) ve öneri işlevi — kullanıcı kararı bekliyor (§5 S1).
- 1-E ekranları (ücret tanımı, ücretsiz doğrulama, "ücreti tamamlanacak teslimler", G2 listesi ekranı).
- Ara proses **teslim akışı**: fikstür reçetesinde ara adım yok; yalnız tanım doğrulaması ve arama sınandı (A4-T10).
- Mevcut ücret kopyalarının gizlenmesi (A4-8 / dilim 7a–7c); 485 istemcisinin D1'de eski üretim / mali alan iletilerini nasıl gösterdiği
  (ekran sınaması yok).
- Cari, hakediş, mali fiş (dilim 2–3); `olusturan` kuralı (dilim 6).
- Sınama düzeni notu: A3 fikstüründe M4, D1 açıldıktan **sonra** kurulur (G grubu D0'dan başlayan ayrı tabanda). Canlı sırası tersi olur
  (önce M4, sonra D1 — önkoşul o anda çalışır); bu sıra G grubunda sınandı.
