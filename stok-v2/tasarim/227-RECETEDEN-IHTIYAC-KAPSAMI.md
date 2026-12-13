# 227 — Reçeteden üretim ihtiyacı (A3-R) — 2. SÜRÜM

Durum: **yalnız yerelde uygulandı ve sınandı** (`claude/model2-yerel`, istemci 1.744.903). Canlı, main ve yayın kapsam dışında.
A3-E3'e geçilmedi. **A3 tamamlanmadı**; A3-E1/A3-E2 kabul edilmedi (K-A3-4). Tam regresyon son akış kabulünde.
1. sürüm (plan) aşağıda büyük ölçüde korunur. Kullanıcı kararlarıyla değişenler §5'te, uygulama sapmaları ve sınama sonuçları §7'de.
Alış kalanı önerisi (eski §6) bu belgeden ÇIKARILDI: ayrı iş, `228-ALIS-KALAN-DEVRI-ONERISI.md`.

Bu plan A3-E2'deki kararımı (reçete yalnız referans, ihtiyaç elle) değiştirir. Kullanıcı kararı:
her üretimde varyant ve miktarı elle girmek hedeflenen akış değil.

## 1. Bugünkü durum (incelenen kod ve den210)

Reçete satırında (`urunler.recete`) **kimlik zaten var**:
- `hammaddeUrunId`
- `renkId` (hammadde rengi), `olcuId` (hammadde ölçüsü)
- `mamulRenkId`, `mamulOlcuId` ("Tüm Bedenler" bir kapsam)
- `kullanilmaz`, ambalaj değişken satırı

**Kimlik eksik** olanlar:
- `proses` yalnız ad. Tanımlar'da proses kimliği var (`uid("proses")`), reçete bunu yazmıyor.
- `birim` yalnız ad. Model 2'de `birim` tablosu kimlikli.
- Eski satırların bir kısmında renk/ölçü/mamul kimliği olmayabilir.

Sunucuda Paket R (R18) şunları yapıyor:
- `rct_recete_koru`: değişen satırların kimliğini denetler.
- `rct_varyant_coz`: reçete satırı + emirden varyantı çözer (ambalaj rengi dahil).
- `rct_teslim_bedeni`, R18 6 hane kuralı.

Diğer mevcut temeller:
- Emirde `ek.renkId` ve `ek.olcuIdleri` sunucu yazımı.
- 174 `pln_recete_onay_damga`: onayda reçete özetini damgalar.

Ölçüm: `227-recete-kimlik-sayim-salt-okur.sql` canlıda yalnız sayı döker (ad seçmez). den210'da denendi
(1 satır: proses ve birim yalnız ad, mamul renk kimliksiz). Çalıştırmak isteğe bağlı; kararı canlı sayılar belirler.

## 2. Hedef akış

1. Reçete **doğrulanır** (bir defalık, eksik bağlar için).
2. Üretime başlatırken sunucu, doğrulanmış reçete × üretim miktarı/beden dağılımı ile **bütün proses ihtiyaçlarını** hesaplar.
3. Ekran yalnız sonucu gösterir; kullanıcı **ayırmayı** girer, varyant ve miktar girmez.
4. Eşleme eksikse başlatma durur. Stok eksikliği ayrı gösterilir ve başlatmayı durdurmaz.
5. Başlatılan üretimde reçete sürümü ve katsayılar donar.

## 3. Adımlar

### R1 — Bir defalık doğrulama (eski bağlar)
- Yeni salt okur görünüm `stk2_recete_dogrulama_v` (ürün × satır). Gösterdikleri:
  - eksik kimlik sınıfı (proses / birim / hammadde renk / ölçü / mamul renk / ölçü / varyant yok);
  - **öneri**: yalnız tek aday varsa ve yalnız öneri olarak.
    - Proses: Tanımlar'da aynı ad.
    - Birim: B-8 `stk2_birim_eslesme_onerisi` mantığı.
    - Renk/ölçü: `rct_mamul_kimligi` ile aynı kural.
- Yeni işlem `stk2_recete_dogrula(p)` `{istek, urun_id, satirlar:[{satir_id, proses_id, birim_id, renk_id?, olcu_id?, mamul_renk_id?, mamul_olcu_id?}]}`.
  - Kullanıcının seçtiği kimliği satıra yazar.
  - Mevcut kimliğin üstüne yazmaz; çakışma varsa ret.
  - Ad yalnız görüntü olarak kalır.
  - İşlem belgesi tutar (kim/ne zaman; ad seçilmez).
- Belirsizlikte (birden çok aday, aday yok) kayıt durur. Otomatik eşleme yok.
- Ekran: "Reçete doğrulama" sekmesi. Liste ürün bazında. Öneri seçili gelmez; kullanıcı onaylar.

### R2 — Yeni reçeteler kimlikle kaydedilir
- 055 reçete editörü:
  - proses seçimi Tanımlar kimliğiyle (`prosesId`);
  - birim seçimi `birim` kimliğiyle (`birimId`);
  - renk/ölçü kimlikleri bugünkü gibi.
- Sunucu koruması: `rct_recete_koru` model-2 açıkken genişler. Yeni/değişen satırda
  - `prosesId` Tanımlar'da var olmalı;
  - `birimId` aktif olmalı ve hammaddenin birim tablosunda (`urun_birim`/ana birim) çevrilebilmeli.
  - Yoksa ret; mesaj ad + kod taşır.
- Değişmeyen eski satırlara dokunulmaz (R1 ile doğrulanır).
- Eski istemci etkisi:
  - Eski istemci `prosesId` yazmaz. Model 2 açık ürünlerde değişen satırı reddedilir.
  - Açılmamış ürünlerde bugünkü davranış sürer. Bu, A3 geçiş planında "reçete düzenleme yeni sürüm gerektirir" maddesi olur.
  - **Karar gerekir.**

### R3 — Sunucu hesabı
Yeni salt okur fonksiyon `stk2_recete_ihtiyac(uretim_id)`. Hem önizleme hem başlatma bunu kullanır.

**Girdi:**
- Doğrulanmış reçete;
- emir `adet` / `beden_miktarlari`;
- `ek.renkId` / `ek.olcuIdleri`;
- ambalaj.

**Satır başına hesap:**
- Mamul kapsamı:
  - mamul renk eşleşmesi kimlikle (`rct_mamul_renk_uygun`);
  - `kullanilmaz` satırlar düşer.
- Beden:
  - "Tüm Bedenler" satırı → toplam adet;
  - beden satırı → yalnız o bedenin adedi (`rct_teslim_bedeni` ile aynı kural).
- Varyant: `rct_varyant_coz` (ambalaj rengi dahil). Çözülemezse eksik eşleme.
- Miktar: R18 kuralı `round(round(katsayı,6) × round(adet,6), 6)`. Sonra `stk2_cevir` ile ana birime.

**Gruplama:**
- `(proses_id, varyant_id)` başına toplanır;
- adım sırası Tanımlar `sira`;
- ara prosesler ve `receteEkProsesler` (hammaddesiz) adım olarak gelir, ihtiyaçsız.

**Çıktı:**
- adımlar, ihtiyaçlar (kaynak satır id'leriyle);
- **eşleme hataları listesi**: satır, sınıf, ad + kod.

Teslim tüketim denetimi (`rct_teslim_fis_denetle`) ile **aynı çekirdek** kullanılmalı. İki ayrı hesap ayrışmasın.

### R4 — Başlatma kapısı
- `stk2_uretim_baslat` yeni biçim `{istek, uretim_id, recete_ozet, ayirma?}`.
  - `adimlar`/`ihtiyaclar` istemciden **alınmaz**; R3'ten üretilir.
  - `recete_ozet` istemcinin gördüğü özettir. Değiştiyse ret ("reçete değişti, yeniden bakın").
- Eşleme hatası ≥ 1 → **M2275** ret, satırlar listelenir. Kısmi başlatma yok.
- Reçete onaylı değilse (`receteOnay` imzası güncel değil) → **M2276** ret. **Karar gerekir:** onay zorunlu mu?
- Stok eksikliği ret değildir. Ayırma kadar ayrılır; kalan eksik ve ihtiyaç listesinde görünür (bugünkü K-A3 davranışı).
- Eski elle girişli biçim kaldırılır. Geçişte yalnız sunucu hesabı kalır.

### R5 — Sabitleme
- Yeni tablo `stk2_uretim_recete`. Başlatılan üretim başına
  - reçete özeti/imzası, onay damgası (174), `rct_surum`;
  - satır başına kaynak satır id, proses_id, varyant_id, birim_id, katsayı, kapsam (Tüm/beden), hesaplanan ana miktar.
- Koruma: değiştirilemez (A3 fiş koruması gibi tetik). Yalnız `stk2_uretim_geri_al` ile birlikte silinir.
- Sonraki reçete değişikliği başlamış üretimi etkilemez. İhtiyaç, teslim ve tüketim bu kayıttan okunur.
- Açık konu: teslim denetimi (R18) başlamış üretimde canlı reçete yerine bu kaydı mı okumalı?
  - Önerim evet.
  - Model 1 teslim yolunu değiştirdiği için **ayrı onay** gerekir.

### R6 — A3-E2 ekran değişikliği
- Elle adım/varyant/miktar girişi kaldırılır.
- Ekran gösterir:
  - sunucu önizlemesi (adımlar, ihtiyaçlar, kaynak reçete satırı);
  - eşleme hataları: başlat düğmesi kapalı, "Reçete doğrulama"ya bağlantı;
  - stok durumu: ayrılacak / yolda / **eksik** ayrı sütun.
- Kullanıcı yalnız depo bazlı ayırmayı girer. Onay özeti ve tek `gonder` bugünkü gibi.

## 4. Testler (yerel)
- Sunucu sınaması `recete-ihtiyac-sinama.js`:
  - Tüm Bedenler / beden satırı;
  - kullanilmaz, mamul renk kapsamı, ambalaj rengi;
  - birim çevirme, R18 yuvarlama;
  - M2275/M2276, özet değişti reddi;
  - sabitleme koruması, geri alma;
  - teslim çekirdeğiyle aynı sonuç (karşılaştırma).
- Doğrulama sınaması: tek aday öneri, çok aday dur, mevcut kimliği ezme reddi.
- Ekran `a3e2-ekran.js` yeniden yazılır (elle giriş yok).
- Tam regresyon yalnız son akış kabulünde.

## 5. Kullanıcı kararları (12 Aralık) ve uygulamaya yansıması

1. **Reçete doğrulaması zorunlu.** Model 2'de kullanılan reçete sürümünün kimlikleri, birimleri ve katsayıları doğrulanmış olmalı.
   - Her üretimde yeniden onay istenmez; aynı doğrulanmış sürüm kullanılır.
   - İlgili alan değişirse yeni sürüm yeniden doğrulanır.
   - Uygulama:
     - Sürüm = `stk2_recete_dogrulama` (ürün × özet). Özet şunları içerir: kimlikler, kapsam, birim + dönüşüm katsayısı, katsayı,
       "kullanılmaz", ambalaj, hammaddesiz prosesler.
     - Ad alanları özete girmez; ad değişikliği doğrulamayı bozmaz.
     - Başlatmada güncel özetin doğrulaması yoksa **M2276**.
     - Model 1'in `receteOnay` (174) damgası bu kapı için KULLANILMAZ. Plandaki 1. soru bu kararla kapandı.
2. **Eski istemcide düzenleme sunucuda reddedilir.**
   - Kapsam: yeni dönem açıkken `urunler.recete` ya da ek proses değişikliği.
   - İstemci sürümü `x-atolye-surum` başlığından okunur. Sürüm `stk2_a3r_istemci_surumu()`'nden eskiyse **M2283** ile ret.
   - İleti ürün adını ve gereken sürümü verir, güncel reçete ekranına yönlendirir.
   - D0'da hiçbir şey yapmaz.
   - Ekran gizleme ek bir koruma değildir, yalnız görünümdür.
3. **Model 2 teslimi sabit üretim reçetesini okur.**
   - Başlatmada `stk2_uretim_recete` ve `_satir` yazılır.
   - Model 2 Teslim Al tüketim denetimi (M2278 / M2279) yalnız bunu okur. Sonradan değişen canlı reçete başlamış üretimi etkilemez.
   - Model 1 (Paket R, `rct_*`) işlev ve tetikleyicileri DEĞİŞMEDİ. İki yol üretimin model sürümüne göre ayrı çalışır.
4. **Alış kalanı (B) mevcut hâliyle kabul edilmedi.** Öneri ayrı belgede (228), reçete işinden ayrı.
5. **Yuvarlama.** Altı basamak kuralı ana birim hassasiyetine aykırı miktarı sessizce yuvarlamaz. Dönüşüm sırası (M3 A3-R başlığı):
   1. katsayı: reçete birimiyle, 1 mamul için, en çok 6 ondalık; fazlası RET;
   2. adet: Tüm Bedenler → toplam; beden satırı → o beden; teslimde işlenen (sağlam + hurda);
   3. katsayı × adet: tam çarpım;
   4. × birim katsayısı (urun_birim): tam çarpım;
   5. (adım, varyant) toplamı;
   6. toplam ana birim hassasiyetine oturmalı. Oturmazsa HATA; en yakın iki geçerli değer gösterilir, yuvarlanmaz.
   - R18'in 6 hane kuralı yalnız model 1 tüketimine aittir.
6. **Geçmiş.** Başlatma geri alınınca reçete kopyası silinmez.
   - `stk2_uretim_recete.durum = 'geri_alindi'` olur; zaman ve geri alma isteği yazılır.
   - Satırlar durur.
   - Koruma tetiği yalnız bu üç alanın bir kez değişmesine izin verir.
7. Canlı sayım SQL'i (`227-recete-kimlik-sayim-salt-okur.sql`) çalıştırılmadı; isteğe bağlı kalır.

## 6. (Eski alış kalanı önerisi → 228'e taşındı)

## 7. Yerel uygulama (12 Aralık, `claude/model2-yerel`, istemci 1.744.903)

### 7.1 Ne yapıldı
- **R1 doğrulama.**
  - `stk2_recete_durum(urun)` (salt okur): satırlar, ek prosesler, hatalar (sınıf, ad + kod, tek aday yalnız `oneri_id`, adaylar).
  - `stk2_recete_dogrula`: yalnız BOŞ kimlik alanına yazar (M2281). Atamalardan sonra hata kalırsa hiçbir şey yazmaz (M2280). Ekran açıldıktan
    sonra reçete değiştiyse M2282.
  - Yetki `uretim.recete_dogrula`.
  - Ekran "Reçete doğrulama" sekmesi: öneri seçili gelmez; düzeltilmesi gerekenler ayrı listelenir.
- **R2 kimlikle kayıt.**
  - Tetik `stk2_a3r_recete_koru`; eski istemci M2283.
  - Yeni istemcide değişen / yeni satırın `prosesId`'si eksik ya da adla çelişkiliyse M2284.
  - Yazılmış `birimId` adıyla çelişirse ya da etkin değilse M2284.
  - Hammaddesiz prosesin kimliği yoksa M2284.
  - İstemci kayıt sınırında `receteKimlikDamgasi`: Tanımlar'da tek eşleşen proses adının kimliği yazılır. Belirsiz ya da hiç olmayan ad →
    kimlik yazılmaz, kayıt sunucuda durur.
- **R3 hesap.** `stk2_recete_ihtiyac(uretim)` §5.5 sırasıyla hesaplar. Aynı çekirdek sabit kopyayı ve model 2 teslim denetimini besler.
- **R4 kapı.**
  - Başlatma yükü `{istek, uretim_id, hesap_iz, ayirma?}`. Adım ve ihtiyaç istemciden alınmaz.
  - Hata kodları: M2275 hesap hatası, M2276 doğrulanmamış, M2277 ekranın gördüğü hesap değişti.
  - Plandaki `recete_ozet` yerine `hesap_iz` kullanıldı. Bu iz, reçeteyle birlikte emir adedi / bedenleri / birim dönüşümü değişince de
    bayatlar.
- **R5 sabitleme.**
  - `stk2_uretim_recete` + `_satir` değiştirilemez; geri almada `geri_alindi` (§5.6).
  - Model 2 teslimi bunu okur. Beden dağılımı `stk2_uretim_teslim_beden`'e yazılır (M2279).
- **R6 ekran.**
  - "Üretime başlat" yalnız sunucu önizlemesini gösterir: sürüm, adımlar, ihtiyaçlar, "3 Çift / adet × 10 adet = 30 Çift" kırılımı.
  - Kullanıcı yalnız depo ayırmasını girer.
  - Hata varsa başlat kapalıdır ve "Reçete doğrulamaya git" görünür.
  - M2277'de girilen ayırma sıfırlanır.
- Yetki ekranına "Üretim (yeni model) işlemleri › Reçete doğrulama" eklendi.

### 7.2 Plandan sapmalar ve açık noktalar (kullanıcı kararı DEĞİL; itiraz edilebilir)
- **Birim kimliği eksikse ret yok** (plan R2 "yoksa ret" diyordu).
  - Neden: reçete editöründe birim seçici yok.
  - Satır doğrulanmamış kalır. Birim Reçete doğrulama ekranında seçilir; o zamana dek başlatma M2276 ile durur.
  - Yazılmış ama çelişen birim kimliği reddedilir.
- **Proses kimliği, editörde seçiciyle değil, kayıt sınırında tek eşleşen adla damgalanır** (benim teknik tercihim).
  - Tanımlar'da aynı adlı iki proses varsa ve satırda kimlik yoksa kayıt M2284 ile durur.
  - Çıkış yolu: Tanımlar'da adları ayırmak.
- Model 1'in plan onayı (174 `pln_recete_ozet`) reçeteye `prosesId` / `birimId` eklenince bayatlayabilir. Düzeltilmedi; açık.
- Tüketimsiz teslime izin var (adımda reçete satırı yoksa); açık karar. Tamir teslimi tüketim denetiminden muaf.
- Ara proses (`araProsesEklentileri` ya da ara prosese bağlı satır) doğrulamayı ve başlatmayı DURDURUR; sessizce atlanmaz.
- Ambalaj satırının renk kimliği bugünkü Paket R kuralıyla (`rct_varyant_coz`) çözülür; ayrıca sınanmadı.
- Modelhane (390) reçete yolu damgalanmıyor.
- `uretim.*` anahtarlarından yalnız `recete_dogrula` yetki ekranında; diğerlerinin arayüzü yok.
- Ürün kartı uçtan uca sınaması yalnız mevcut satırda proses değişikliğini kapsar (K1). Editörden yeni satır ekleme yalnız birim sınamasında.
- M2284'ün kesin anlamı (M3 başlığında da düzeltildi): proses için eksik ya da çelişkili; birim için yalnız çelişkili ya da etkin değil.

### 7.3 Sınamalar (gerçek PostgreSQL 16, yerel)
| Sınama | Sonuç |
|---|---|
| `recete-sinama` (yeni: doğrulama, hesap, M2275–M2284, sabit kopya, teslim, geri alma `geri_alindi`, D0 eşitliği, denetim, yetki) | 73 ✓ / 0 ✗ |
| `a3-sinama` (A3-R'ye uyarlandı) | 180 ✓ / 0 ✗ / 0 ⚠ |
| `ycz-sinama` | 45 ✓ / 0 ✗ |
| `a3e2-ekran` (yeniden yazıldı: doğrulama akışı, önizleme, tek RPC, sabit kopya, M2204 / M2277 / M2101, ürün kartı K1, eski istemci K2 M2283, yanıt kaybı, yetki) | 35 ✓ / 0 ✗ |
| `a3e-ekran` | 33 ✓ / 0 ✗ |
| `birim-recete-damga` (yeni) | 15 ✓ |
| Kurulum provası (den210 kopyası: kur → geri al → yeniden kur; Paket R tetikleri yerinde) | aynı |
| `yap.sh` | bütün denetimler TEMİZ |

Koşulmayan (bilerek; son akış kabulünde): `test/kosu.sh`, A1-E / A2-E ekran, A1 / A2 sunucu sınamaları.

## 8. A3-R2 (12 Aralık, 3. tur; istemci 1.744.904) — §7.2 sapmalarının kapanışı
Kullanıcı: "R1–R6'yı tamamen kapanmış saymayalım. Yeni reçetelerde kimlikli kayıt hâlâ bütün giriş yollarında tamamlanmamış."
§7.2'deki iki teknik tercih değişti:
- "Proses kimliği kayıt sınırında tek eşleşen adla damgalanır" → KALDIRILDI. Kimlik yalnız seçiciden (Tanımlar kaydı) gelir; kayıt
  sınırı yalnız bayat kimliği siler. Kimliksiz satır taslaktır.
- "Eksik birim kimliği ret değil, satır doğrulanmamış kalır" → netleşti: eksik kimlikli reçete `taslak` durumundadır (kaydedilir,
  doğrulanmış görünmez, başlatma kapısı reddeder).
Diğer §7.2 maddeleri: 174 bayatlaması (çözüldü: yalnız kimlik eki onayı bayatlatmaz), tüketimsiz teslim (malzemesiz adım açık
tanımı), ara proses (artık engellenmez, kimlikle bağlanır), ambalaj renk kimliği (sınandı), Modelhane yolu (kimlikli, aynı ön
denetim). Uygulama ayrıntısı ve sınama sonuçları: `stok-v2/model2/A3-RAPOR.md` §14 (model 2 dalı). Bu bölüm R1–R6'yı KAPATMAZ.

## 9. R1–R6 madde madde (13 Aralık; A3-E1–E5 yerel kabulüyle birlikte)
Kullanıcı: "R1–R6'yı artık topluca açık bırakma: her maddeyi kanıtıyla kapat veya kalan somut eksiğini yaz." Kanıt tablosu
`stok-v2/model2/A3-RAPOR.md` §21.1'de (model 2 dalı). Özet:
- **R1 kapandı (yerel).** Kalan yalnız geçiş kalemi: canlı kimlik sayımı (`227-recete-kimlik-sayim-salt-okur.sql`) çalıştırılmadı.
- **R2 AÇIK.** Ürün kartı / Modelhane elle girişi ve hammaddesiz proses ekleme kimlikle kaydediyor; ama (a) reçete şablonları proses /
  birim kimliği tutmuyor ve şablondan açılan satırlar (ürün kartı «Şablondan reçete», Modelhane şablon seçimi → koleksiyona alma,
  şablondan gelen bekleyen kartlar) kimliksiz; (b) şablon uygulamada ve stoktan kopyada hammaddesiz proses kimliği
  (`receteEkProsesKimlik`) taşınmıyor; (c) hammadde değişiminde eski birim kimliği kalabilir (sunucu çelişkide M2284 ile reddeder,
  ekranla sınanmadı). Bu satırlar `taslak` sayılır, başlatma durur — veri bozulmaz ama "yeni reçeteler kimlikle" tamamlanmadı.
- **R3, R4, R6 kapandı (yerel).**
- **R5 kapandı (model 2, yerel).** Model 1 teslimi sabit kopyayı okumaz — §5 karar 3 ile bilinçli.

- **R2 kalanı ayrı, sınırlı iş: R2-K** (kullanıcı, 13 Aralık: "A4 içine gizlice katma"). Kapsamı yukarıdaki (a)–(c); A4 dilimlerine
  girmez, A4 kabulü R2 için bir şey iddia etmez; ayrı onayla yapılır (229 §6a).
