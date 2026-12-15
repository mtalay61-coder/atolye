# A4 dilim 5 — S-3 tam bütünlüğü: ortak sunucu altyapısı (YALNIZ YEREL) — ALTYAPI SINAMASI raporu

Tarih: 15 Aralık 2026. Dal: `claude/model2-yerel`. Kapsam belgesi: wplan `stok-v2/tasarim/237-A4-5-S3-BUTUNLUK-KAPSAMI.md` (2. sürüm, 3321663e).

**Bu bir ALTYAPI SINAMASIDIR.** Gerçek satış sevkiyatı (A5) ve gerçek satış / alış faturası yazıcısı (dilim 8) yoktur; onların
yerine sınama dosyasının kendi kurduğu sınama yazıcıları kullanıldı. Gerçek satış / fatura bütünlüğü A5 ve 8. dilimde ayrıca
ölçülecek. Canlıya, main'e, yayına, ücret taşımaya geçilmedi. 6–8. dilimlere ve A5'e başlanmadı. Hiçbir ekran yazılmadı.

## 1. Teslim edilenler

| Dosya | md5 | Ne |
|---|---|---|
| `stok-v2/model2/M4-5-s3-butunluk.sql` (504 satır) | `663d0220…` | Kurulum paketi (tek işlem). Önkoşul: M4-4 kurulu ve stk2 işlev parmak izi `0804273908275a4a110e88861a2697e9` |
| `stok-v2/model2/M4-5-s3-butunluk-geri-al.sql` (45 satır) | `654ffbbc…` | Geri alma: kayıt varsa yapılmaz; sonra parmak izi M4-4'e döndüğünü doğrular |
| `test/model2/a4s3-sinama.js` (736 satır) | `8e79e6a4…` | Altyapı sınaması (11 grup) + sınama yazıcıları (yalnız bu dosyada) |
| `test/model2/a4s3-sinama.js` — 4. tur (872 satır) | `f7a56354…` | + C (eşzamanlı iki geri alma) ve R (ret + grup değişmezliği) grupları, ⚠ bulgu satırı (§9) |
| `test/model2/a1-sinama.js` / `a4o-sinama.js` — 4. tur | `4de589cb…` / `c103d43b…` | M4-5 tanıma / `A4_M45` anahtarı; a4o O-B8 fark ayrıntısı (§9.3) |
| `test/model2/cikti/a4s3-sinama.txt`, `a4s3-sinama-den210.txt` | — | İki şablonda tam çıktı |
| `test/model2/cikti/a3-sinama-m45.txt`, `a4d-sinama-m45.txt` | — | M4-5 kuruluyken regresyon çıktıları |
| `test/model2/a3-sinama.js`, `a4d-sinama.js` | — | Yalnız regresyon anahtarı eklendi (`A3_M45=1`, `A4_M45=1`); öntanımlı davranış aynı |

**Paketin içeriği** (hiçbir mevcut yazıcının gövdesi değişmedi — 5-K-1d parmak izi ölçümü):

1. `stk2_s3_bag` — mali satır ↔ stok satırı bağı. Yalnız `satis_faturasi` / `alis_faturasi` (öteki her tür M2504). `birlikte`
   (aynı işlem, aynı grup, aynı kullanıcı; `stk2_mali_grup_kapi` burada çağrılır) / `sonradan` (önceki işlemde kesinleşmiş satır;
   kapı yok; aynı işlemdeki satıra M2508). Durum `bekleyen` → `kesin` / `cozuldu`; kesin bağ çözülmez (M2509). Miktar tekilliği:
   Σ etkin bağ + Σ etkin iade ≤ |satır| (M2505), satır kilidiyle.
2. `stk2_s3_iade_bag` — kaynağa bağlı iade: aynı işlemde yazılan GİR satırı → önceki ÇIK satırı, aynı varyant, iade ≤ faturalanmamış
   kalan (M2511).
3. `stk2_s3_grup_istek` — birlikte yazan yazıcının BÜTÜN işlemi için tekrar gönderim anahtarı (aynı istek + içerik + kullanıcı →
   kayıtlı sonuç; aksi M2513).
4. `stk2_s3_hareket_koru` — `stk2_hareket` iptal tetikleyicisi: kesin bağ M2501, bekleyen bağ M2502, etkin iade M2503; iade satırı geri
   alınınca iade bağı çözülür. Bütün geri alma yolları satırı iptal ettiği için koruma yoldan bağımsızdır (5-G-2).
5. `stk2_s3_bekleyen_coz_fis` — fişin bekleyen bağlarını aynı işlemde çözer, etkilenen mali belgeleri döndürür (yeniden inceleme).
6. `stk2_s3_denetim_v` — MB-7: dokuz bozulma türü adıyla.
7. Erişim: RLS açık, ilke yok; tablolar / görünüm / bütün `stk2_s3_` işlevleri anon / authenticated / service_role'e kapalı; pakette
   `grant` yok.

Hata kodu aralığı M2500–M2513 (önceden M25xx yoktu).

## 2. Sınama yazıcıları neden kurulum paketinde değil (kullanıcı şartı)

`sinama5` şeması, `sinama5.mali_belge` tablosu ve beş yazıcı (`sevk_fatura_yaz`, `mali_yari_yaz`, `sonradan_fatura`, `iade_yaz`,
`bekleyen_coz_geri_al`) + yarış yardımcısı `olarak` YALNIZ `a4s3-sinama.js` içinde, her kopyada sınama başında kurulur. Çağırabilen tek
rol sınamanın NOLOGIN rolü `sinama5_rol`. Ölçüldü: 5-K-3a (anon / authenticated / service_role'ün şemaya ve işlevlere hakkı yok),
5-K-3b (authenticated ile çağrı 42501), 5-K-3c (kurulum ve geri alma dosyalarında `sinama5` geçmiyor, `grant` yok).
`sinama5.mali_belge` bir mali belge tablosunun YERİNE GEÇER; `car_hareket` yazılmadı (gerçek cari yazımı dilim 8).

## 3. Sonuçlar

| Koşu | Şablon | Sonuç |
|---|---|---|
| `a4s3-sinama.js` (K,A,S,Y,T,E,B,D,G,M,H) | den210_208 | **99 ✓ / 0 ✗** (37 sn) — altyapı sınaması |
| `a4s3-sinama.js` aynı | den210 | **99 ✓ / 0 ✗** (40 sn) — altyapı sınaması |
| `a3-sinama.js` tam, `A3_M4=1 A3_M44=1 A3_M45=1` | den210_208 | **260 ✓ / 0 ✗ / 0 ⚠** |
| `a4d-sinama.js` tam, `A4_M45=1` | den210_208 | **95 ✓ / 0 ✗** |

Grup başına (den210_208): K 13, A 10, S 10, Y 8, T 6, E 9, B 4, D 9, G 13, M 11, H 6.

## 4. Kapsamla karşılaştırma (237 §4)

| Ölçüt | Durum | Ölçen satırlar / açık kalan |
|---|---|---|
| 5-K1 yollar A/B/C/D, B'de bağ = 0 | **Kısmen** | B türlerinin bağı 5-B-1 (8 tür, birlikte + sonradan → M2504). Statik yazıcı taraması bu turda **yeniden koşulmadı** (237 §1 envanteri geçerli); A türü gerçek yazıcı henüz yok → "kapıyı atlayan A yazıcısı = 0" A5 / dilim 8'de ölçülecek |
| 5-K2 stok tarafı reddi → hiçbir parça | **Kısmen** | Neden yok (5-A-4), varyant yok (5-A-5), stok yetkisi yok (5-Y-2), hata enjeksiyonu (5-A-9); bütün public tablolar + sınama mali tablosu önce/sonra aynı. Yetersiz stok, kapalı dönem, pasif varyant **ölçülmedi** |
| 5-K3 mali taraf reddi → stok yok, tahsilat yok | **Kısmen** | Cari yok (5-A-6), mali yetki yok (5-Y-1), fazla fatura miktarı (5-A-7), tahsilat reddi (5-A-8). Pasif cari, defter ayarı, kur **ölçülmedi** (gerçek fatura yazıcısı dilim 8) |
| 5-K4 ayrı mali yarı kapıyı aşamaz (i–vii) | **Ölçüldü** (firma hariç) | (i) 5-S-1, (ii) 5-S-2, (iii) 5-S-1/3/4, (iv) 5-S-8, (v) başka kullanıcı 5-Y-5 — başka **firma ölçülmedi** (tek firmalı fikstür), (vi) 5-K-4 / 5-K-3b, (vii) 5-S-9. Ek: stok reddinden sonra mali yarı 5-S-7, `sonradan` ile atlatma 5-S-6b |
| 5-K5 tekrar gönderim | **Ölçüldü (sınama yazıcısıyla)** | 5-T-1 (yanıt kaybı → tek fiş / fatura / tahsilat / bağ, bütün tablolar aynı), 5-T-2/3 farklı içerik, 5-Y-6 başka kullanıcı, 5-E-1 eşzamanlı. **Fark (seçim):** 237'deki "aynı istek + başka grup → M2013" yerine grup düzeyinde ayrı kod **M2513** kullanıldı; stok isteği tek başına tekrarlanırsa kapının AÇILMADIĞI 5-T-4'te ölçüldü (grup isteğinin gerekçesi) |
| 5-K6 bağ A ya da D şartını sağlar | **Kısmen** | B'ye bağ 5-B-1, iptal / olmayan satır 5-D-6, başka grup 5-S-4, yön 5-D-5. "Mal taşıyan bağsız fatura satırı ret" fatura yazıcısının kuralıdır → dilim 8 |
| 5-K7 B kapısız, tahsilat isteğe bağlı | **Ölçüldü** | Tahsilatsız sevk + fatura 5-A-3, tahsilat bağsız 5-A-2, eski yol para / Ödeme D1'de 5-B-2, M4-3 onay (5-H) ve M4-4 regresyonu (a4d 95/0) |
| 5-K8 sonradan fatura | **Ölçüldü (sınama yazıcısıyla)** | 5-D-1 (değişen yalnız bağ + mali belge; stok fişi / satır / bakiye yok), çok irsaliye 5-D-2, çift fatura 5-D-3, A + D toplamı 5-D-4, aynı çağrıda toplam 5-D-7, 5-D-8. "İkinci cari kaydı yok" gerçek cari yazımıyla dilim 8'de |
| 5-K9 kesin faturalı sevk geri alınmaz | **Ölçüldü** (bir eksik) | 5-G-1/2, eşzamanlı 5-E-3/4, faturasız sevk 5-G-8, iade 5-G-3…7. **Eşzamanlı iki geri alma bu turda ölçülmedi** (stk2_geri_al'ın kendi davranışı değişmedi) |
| 5-K10 MB-7 | **Ölçüldü** | 5-M-0 (9 tür 0), dokuz bozma türünün her biri adıyla, 5-M-10 |
| 5-K11 eşzamanlılık | **Ölçüldü** | 5-E-1…7; 14 sonuçta 40P01 = 0 (5-E-8). Kilit sırasının 208'e uyduğu kanıtlanmadı, yalnız bu yarışlarda kilitlenme görülmedi |
| 5-K12 yeni mali kayıt cari / ekstre / bakiyede bir kez | **Hakediş için ölçüldü; fatura / makbuz için ölçülmedi** | §5. Yeni fatura / makbuz cari kaydı gerçek yazıcı olmadan ölçülemez; dilim 8 kabul şartı olarak kalır |
| 5-K13 regresyon | **Kısmen** | A3 260/0 ve a4d 95/0 M4-5 kuruluyken. A1 / A2 / a4o M4-5 ile **ölçülmedi**: M4-5 M4-4 ister, bu takımların fikstürü onu kurmuyor; A1'in S-3 kuralı yerine 5-B-3 (eski grup M2003, ayrı mali yarı M2080) M4-5 kuruluyken ölçüldü |

## 5. Hakediş cari kaydı tek kez (hedefli; 5-H)

Fikstürde `cari_hareketleri` bir görünüm (`car_eski_hareketler_g` üstünde, 5-H-1). Bir hakediş onayından sonra:
`car_hareket` kimlikle 1, fişle 1; `car_eski_hareketler_g` 1; `cari_hareketleri` 1 (5-H-2). İstemcinin kendi kaynak işlevleri
(`src/200-cari-sabit.jsx` `cariDefterHareketleri` / `cariBakiyeleri`, görünüm satırları üstünde): ekstrede 1 satır, görünüm satır sayısı
0 → 1 (5-H-3); bakiye farkı −25 = −tutar, yön Alacak (5-H-4); sunucunun `stk2_a4d_bakiye` sonucu aynı (5-H-5); yeniden onay M2440,
satır sayısı değişmedi (5-H-6). Cari kartı ekranı bu turda **ölçülmedi** (istemcinin hesap işlevleri doğrudan koşuldu).

## 6. Dilim 8'e bırakılan iki konu (15 Aralık kararları) — altyapıda ne var, ne yok

1. **Kısmen faturalanmış sevk.** Altyapı: tamamı sıradan geri alınamaz (M2501, 5-G-1, yoldan bağımsız 5-G-2); faturalanmamış kısmın
   fiziksel dönüşü kaynağa bağlı iade belgesiyle (5-G-3), iade ≤ faturalanmamış kalan (M2511, 5-G-4); faturalanmış miktar ve mali kayıt
   iadede aynen (5-G-3, bağ ve belge satırı birebir). Dilim 8'de tasarlanacak: iade belgesinin ekranı, faturalanmış kısım için iade
   faturası / mali düzeltme belgesi.
2. **Onay bekleyen fatura.** Altyapı: bekleyen bağ kesin değildir — kendi kodu M2502 (M2501 değil, 5-G-9); `stk2_s3_bekleyen_coz_fis`
   aynı işlemde çözer ve belge listesini döndürür; sınama yazıcısında fatura "yeniden_incele"ye düşer, bağ silinmez (`cozuldu`, 5-G-10);
   kesin bağı da olan fişte hiçbir şey çözülmez (5-G-11); bekleyen reddedilince bağ çözülür, kesin çözülemez (5-G-12); kesinleştirme ↔
   çözme yarışı 5-E-7. Kesin faturaya ait kurallar bekleyene otomatik uygulanmadı. Dilim 8'de tasarlanacak: bekleyen faturanın durum
   modeli, "yeniden incele" akışı ve ekranı, kabulün geri alınmasının kullanıcıya gösterimi.

## 7. Seçimler (Claude'un) — 15 Aralık 4. turda kullanıcı ONAYLADI (bkz. §9.1; alış iadesi sonraki kapsam)

- Geri alma koruması tek yerde, `stk2_hareket` tetikleyicisinde (yazıcı gövdelerine dokunmamak ve her yolu kapsamak için).
- Birlikte bağda sahiplik: fişi yazan = bağı kuran (`olusturan = auth.uid()`), M2507.
- Grup isteği ayrı tablo ve ayrı kod (M2513); stok isteği (`stk2_istek`) ile karışmasın.
- Mali belge kimliği metin; dilim 8 tablosu gelince yabancı anahtar eklenecek.
- İade yalnız ÇIK → GİR (satış iadesi). Alış iadesi (kabul → çıkış) bu turda yok; gerekirse dilim 8 / A5'te.

## 8. Bu raporun söylemedikleri

Gerçek satış / fatura bütünlüğü, A5 sevk belgesi, dilim 8 fatura yazıcısı, cari kartı ekranı, canlı uygunluğu ölçülmedi. Bu sonuçlar
"genel stok denetimi", "A3" ya da "mali düzeltme" tamamlandı anlamına gelmez.

## 9. Kabul öncesi hedefli tamamlama (15 Aralık, 4. tur) ve YEREL KABUL KAYDI

Kullanıcı (15 Aralık): "Dilim 5'in altyapısı doğru yönde. Ancak gerçek satış/fatura yazıcıları henüz yokken kabulü yalnız ortak
altyapıyla sınırlayalım. … Kabul öncesi yalnız şu hedefli eksikleri tamamla: 1. Aynı kaynağa eşzamanlı iki geri alma. 2. Yetersiz stok,
kapalı dönem, pasif varyant ve pasif cari reddinde bütün grubun değişmeden kalması. 3. M4-5'in etkilediği A1/A2 ve hakediş onayı
regresyonları için kurulum zincirini uyarlayıp ilgili takımları koş. Geçerse 5. dilimin ortak sunucu altyapısını yerelde kabul edilmiş kaydet."

M4-5 paketi bu turda DEĞİŞMEDİ (md5 `663d0220…`). Değişen yalnız sınama dosyaları.

### 9.1 Kullanıcının onayladığı teknik seçimler (§7 artık seçim değil, karar)

| Karar | Uygulamadaki karşılığı | Ölçen |
|---|---|---|
| Geri alma koruması stok satırında merkezi | `stk2_s3_hareket_koru` (`stk2_hareket` BEFORE UPDATE) | 5-G-2 (yoldan bağımsız), 5-C-2 |
| Birlikte bağ işlemi yürüten yetkili kullanıcıya ait; başka yetkilinin mevcut irsaliyeyi sonradan faturalamasını engellemez | `birlikte`: fiş `olusturan = auth.uid()` değilse M2507; `sonradan`: sahiplik denetimi YOK, yalnız cari yetkisi + kapı | 5-Y-5 (birlikte, başka kullanıcının fişi → M2507); **5-D-1**: irsaliyeyi stok kullanıcısı yazdı, sonradan faturayı ayrı bir cari yetkilisi kesti → geçti |
| M2513 kodu | grup isteği uyuşmazlığı | 5-T-2/3, 5-Y-6 |
| Satış iadesi yönü bu dilimde yeterli | `stk2_s3_iade_bag` yalnız önceki ÇIK → aynı işlemde GİR | 5-G-3…7, 5-C-3 |
| **Alış iadesi (kabul → çıkış) SONRAKİ KAPSAM** | bu dilimde yok; dilim 8 (alış faturası) / A5 kapsamında ayrıca tasarlanacak | — |

### 9.2 Yeni sınamalar (`a4s3-sinama.js`, gruplar C ve R)

**C — aynı kaynağa eşzamanlı iki geri alma** (iki bağlantı, iki AYRI istek kimliği; ikinci bağlantının kilitte beklediği ölçülür):

| Kod | Durum | Sonuç |
|---|---|---|
| 5-C-1 | faturasız irsaliye | ikinci bekler → M2072 «zaten geri alınmış»; fiş bir kez iptal, stok bir kez döner (+5) |
| 5-C-2 | kesin faturalı sevk | ikisi de M2501; bütün public tablolar + mali belge aynı |
| 5-C-3 / 3b | kaynağa bağlı iade fişi | biri geçer, öteki M2072; iade bağı tek satır, bir kez çözüldü; kaynak kalanı 4 → 6; stok bir kez (−2); sonra sevk sıradan geri alınır |
| 5-C-4 | bekleyen faturalı kabul, iki «bekleyen çöz + geri al» | biri geçer (1 bağ çözülür, fatura yeniden_incele), öteki bekler ve M2072 ile bütünüyle geri alınır; bağ tek satır, bir kez çözüldü |
| 5-C-5 | geri alma açıkken aynı sevke kaynağa bağlı iade | bekler → M2510 «geri alınmamış sevk satırı olmalı»; iade fişi de yazılmaz (iade bağı yolunun bütün doğrulamaları M2510 — fatura bağındaki karşılığı M2506) |
| 5-C-6 | ters sıra: iade açıkken sevk geri alma | bekler → M2503; sevk yerinde |
| 5-C-7 / 8 | — | 12 yarış sonucunda 40P01 = 0; MB-7 temiz |

**R — ret nedenlerinde bütün grubun değişmezliği** (her denemeden önce / sonra bütün public tablolar + `sinama5.mali_belge`, satır sayısı + içerik md5):

| Kod | Ret | Sonuç |
|---|---|---|
| 5-R-1 | yetersiz stok (sevk + fatura + tahsilat grubu) | M2060; hiçbir tablo değişmedi |
| 5-R-2 | pasif cari — mali yarı stok fişi işlem içinde YAZILDIKTAN SONRA reddedilir | S5001 (sınama yazıcısının cari denetimi); stok fişi de geri alındı, hiçbir tablo değişmedi |
| 5-R-3 / 3b | stok yazmaları durdurulmuş (`stk2_durdurma`) — birlikte yazım, sonradan fatura, kaynağa bağlı iade | üçü de M2002, hiçbir tablo değişmedi; durdurma kalkınca aynı sonradan fatura yazıldı |
| 5-R-6 | kapalı dönem (D1 kapandı, D2 açık; ayrı kopya) — D1 irsaliyesinin geri alınması ve bekleyen faturalı D1 kabulünde «bekleyen çöz + geri al» | ikisi de M2071; bekleyen bağ ÇÖZÜLMEDİ, fatura durumu aynı, hiçbir tablo değişmedi |
| 5-R-7 | kapalı dönemden sonra yeni birlikte yazım | açık döneme (D2) yazıldı |
| 5-R-5 | — | MB-7 temiz |
| **5-R-4 ⚠ BULGU** | **pasif varyant** (`stk_varyant.aktif = false`) | **Sunucu REDDETMİYOR**: model 2 stok fişi (`stk2_fis_yaz`, A1 / M1) ÇIK'ı (sevk + fatura grubu) ve GİR'i yazdı. Model 1 kuralı (DEVAM-NOTU, KR074): "pasif varyanta giriş yok; çıkış serbest". Model 2'de bu kural yalnız istemcide (A1-E ekranı kaydetmeden önce bakar) ve M3'ün bazı yollarında var; M1 kaynağında `stk2_fis_yaz` varyant için yalnız varlığı denetler (M2040). Ret olmadığı için «pasif varyant reddinde grubun değişmezliği» **ölçülemedi**. Bu dilim 5'in değil, A1 fiş kuralının açığıdır; **düzeltilmedi** (karar gerekiyor: GİR reddi KR074 gibi mi, ÇIK serbest mi, sevk de reddedilsin mi). Kural sunucuya eklenirse aynı R grubu ret + değişmezliği ölçecek biçimde hazır |

Sınama çıktısı "⚠" satırını geçti / kaldı saymaz; SONUÇ satırında ayrıca sayar.

### 9.3 Regresyon zinciri (M4-5 kurulu)

`a1-sinama.js` M4-5'i tanıyacak biçimde uyarlandı: `M4_EK` listesinde `M4-5-s3-butunluk.sql` → beklenen A1 tetikleyici listesine
`stk2_hareket.stk2_s3_hareket_koru` eklenir (Ö-7d), kullanıcı işlevi listesi değişmez (E-2: M4-5 hiçbir işlevi açmaz), E-2b bütün
`stk2_s3_*` işlevlerinin kapalı olduğunu ölçer, Y2d' geri alma M4-5 → M4-4 → … sırasıyla. `a4o-sinama.js`'e `A4_M45=1` anahtarı (A4_M44 ile).

| Takım | Kurulum | Şablon | Sonuç | Çıktı |
|---|---|---|---|---|
| a1 | A2 + A3 + M4 … **M4-5** | den210_208 | **184 ✓ / 0 ✗ / 2 ⚠** (M4-4 hâliyle aynı; 2 ⚠ önceden kayıtlı S-3 SINIR / REZ SINIR) | `a1-a4l-m45-kurulu.txt` |
| a2 (A,Y,T,G,K,I,V) | A3 + M4 … **M4-5** | den210_208 | **79 ✓ / 0 ✗ / 0 ⚠** (M4-4 hâliyle aynı) | `a2-rsiz-m45-kurulu.txt` |
| a2 R grubu | aynı | den210_208 | **ölçülmedi** — fikstür D0'da eski açık üretim yaratıp D1'e geçmeye çalışıyor, M4 önkoşulu (G2) bunu reddediyor; M4-4 hâlinde de aynı (A4-4-RAPOR §3). Kanıt: `a2-m45-kurulu-R-dahil.txt` (59 / 1, tek ✗ bu önkoşul) | — |
| a4o (hakediş onayı) | M4 … M4-4 + **M4-5** (`A4_M44=1 A4_M45=1`) | den210_208 | **85 ✓ / 0 ✗** | `a4o-m45-kurulu.txt` |
| a4o — İLK koşu | aynı | den210_208 | 84 ✓ / 1 ✗: **O-B8** «boş» defter ayarı durumunda önce / sonra ayna farkı (≠). Hangi tablonun değiştiği o koşuda yazdırılmıyordu; sınamaya fark ayrıntısı eklendi. Sonra üç kez yeniden üretilemedi (B grubu tek başına ×2 M4-5 ile, ×1 M4-4 ile; tam koşu ×1 — hepsi geçti). **Nedeni belirlenmedi**; oynak sınama adayı olarak açık | `a4o-m45-kurulu-ilk.txt` |
| a3 (önceki tur) | M4 … M4-5 | den210_208 | 260 / 0 / 0⚠ | `a3-sinama-m45.txt` |
| a4d (önceki tur) | M4 … M4-5 | den210_208 | 95 / 0 | `a4d-sinama-m45.txt` |
| **a4s3 (altyapı sınaması, C + R dahil)** | M4 … M4-5 | den210_208 | **115 ✓ / 0 ✗ / 1 ⚠** (⚠ = 5-R-4) | `a4s3-sinama.txt` |
| a4s3 aynı | | den210 | **115 ✓ / 0 ✗ / 1 ⚠** | `a4s3-sinama-den210.txt` |

### 9.4 §4 tablosundaki satırların yeni hâli

- 5-K2 (stok tarafı reddi): yetersiz stok (5-R-1), durdurulmuş yazma (5-R-3), kapalı dönem (5-R-6) **ölçüldü**; pasif varyant **ret yok — bulgu** (5-R-4).
- 5-K3 (mali taraf reddi): pasif cari (5-R-2) **ölçüldü** (stok fişi işlem içinde yazıldıktan sonra bile geri alındı). Defter ayarı ve kur gerçek fatura yazıcısının kuralı — **dilim 8**.
- 5-K9: eşzamanlı iki geri alma **ölçüldü** (5-C-1…6).
- 5-K13: A1 / A2 / a4o M4-5 ile **ölçüldü** (a2 R grubu hariç, nedeni yukarıda).

### 9.5 YEREL KABUL KAYDI

**Dilim 5'in ORTAK SUNUCU ALTYAPISI (M4-5, md5 `663d0220…`) yerelde KABUL EDİLDİ** — kullanıcının 15 Aralık koşullu kararıyla
("Geçerse … yerelde kabul edilmiş kaydet"). Kabulün sınırı:

- Kabul edilen yalnız ORTAK ALTYAPIDIR: bağ defteri, iade bağı, grup isteği, merkezi geri alma koruması, bekleyen bağ çözümü, MB-7
  denetimi ve bunların erişim kapalılığı. Ölçüm sınama yazıcılarıyla yapıldı; bu yazıcılar kurulum paketinde ve uygulama rollerinde yok.
- **Kabul EDİLMEYEN, dilim 8 / A5'in ZORUNLU kabul şartı olarak kalan:** gerçek satış / alış faturası yazıcısı ve A5 sevk belgesi
  bu altyapıyı kapıdan geçerek kullanıyor mu (5-K1: "kapıyı atlayan A yazıcısı = 0"); fatura **kur / defter** kuralları; yeni fatura /
  makbuzun **cari kartı, ekstre ve bakiyeye bir kez yansıması** (5-K12; bu turda yalnız hakediş için ölçüldü); mal taşıyan bağsız fatura
  satırının reddi (5-K6).
- **Pasif varyant ölçütü bu kabulde GEÇMEDİ** (15 Aralık 5. tur kullanıcı kararı: "bu ret ölçütünü geçti göstermeyelim"). 5-R-4
  ölçümünde model 2 sunucusu pasif varyantı reddetmiyordu; dilim 5 kabul ölçütlerinden "pasif varyant reddinde bütün grubun
  değişmezliği" bu kabulün içinde KARŞILANMAMIŞ olarak kalır. Açık, **ayrı ve ZORUNLU düzeltme** olarak kaydedildi; düzeltme §10'da
  (M4-5b) ayrı paket olarak yerelde uygulandı ve ölçüldü — bu, dilim 5 kabulünü geriye dönük "geçti"ye çevirmez; M4-5b'nin kabulü
  kullanıcının ayrı kararıdır.
- **Açık sınama notu:** a4o O-B8 ilk koşudaki tek seferlik ayna farkı — nedeni BELİRLENMEDİ ve AÇIK. Sonraki temiz geçişler (B-yalnız
  ×2 M4-5, B-yalnız ×1 M4-4, tam ×1 M4-5; §10'daki M4-5b'li tam koşu da dahil) kök neden çözümü SAYILMAZ.
- Başka firma (5-K4 v) tek firmalı fikstürde ölçülmedi. Alış iadesi sonraki kapsam.

Bu kayıt "genel stok denetimi tamamlandı", "A3 tamamlandı", "hakediş tamamlandı" ya da "mali düzeltme tamamlandı" anlamına gelmez;
canlı uygunluğu iddia etmez. Canlı / main / yayın / ücret taşıma yok.

## 10. Pasif varyant kuralı — ayrı ve zorunlu düzeltme (M4-5b, 15 Aralık 5. tur; YALNIZ YEREL)

**Karar (kullanıcı, 15 Aralık):** yeni modelde pasif varyantla yeni normal işlem başlatılmaz — giriş, çıkış / sevk, transfer, ayırma ve
ustaya verme sunucuda reddedilir. Geçmişi sonuçlandıran geri alma, ayırmayı çözme ve gerçek malzeme iadesi yalnız pasiflik nedeniyle
engellenmez; bunlar kaynak belgeye bağlı ve miktarla sınırlıdır. Eski bir işi pasif varyantla sürdürmek gerekiyorsa yetkili kişi açıkça
yeniden etkinleştirir. Kontrol ortak sunucu katmanında; model 1'in davranışı bu turda değişmez.

### 10.1 Teslim edilenler

| Dosya | md5 (ilk 8) | Ne |
|---|---|---|
| `stok-v2/model2/M4-5b-pasif-varyant.sql` | `b3f816f3` | Önkoşul M4-5; dört satır defterine BEFORE INSERT `stk2_pv_koru` + `stk2_hareket`'e ertelenmiş `stk2_pv_iade_denetle`; hata M2043 |
| `stok-v2/model2/M4-5b-pasif-varyant-geri-al.sql` | `bf9b69a3` | Tetikleyici + iki iç işlevi kaldırır (veri tablosu yok) |
| `test/model2/a4s3-sinama.js` | `7f06f6ce` | Yeni P ve U grupları; R-4 artık bulgu değil, M4-5b kurulu kopyada ret + ayna sınaması |
| `test/model2/ortak.js` | `7e77854c` | `ikili`: COMMIT anındaki hata (ertelenmiş kısıt) o tarafın sonucu olarak döner (önceden fırlatırdı); geriye uyumlu |
| `a1` / `a3` / `a4d` / `a4o` sınamaları | — | M4-5b regresyon kancası (`M4_EK` listesi, `A3_M45B`, `A4_M45B`); a1 beklenen tetikleyici listesine iki satır |

**Neden ortak katman = satır defterleri:** model 2'nin bütün yazıcıları (stk2_fis_yaz, tahsis_yaz / transfer, yolda_yaz, kabul_onay → ALG,
uretim_baslat, is_ver, teslim_al, iade_al, aktar, malzeme_kapat, yolda_bayat_coz; ileride dilim 8 / A5 yazıcıları) varyant taşıyan dört
defterden birine (stk2_hareket, stk_tahsis, stk_yolda_bag, stk2_usta_hareket) satır ekleyerek yazar. Geri alma yolları satır EKLEMEZ,
var olanı iptal eder (UPDATE) → tetikleyiciye hiç uğramaz. Hiçbir yazıcı gövdesi değişmedi; yeni yazıcı eklendiğinde kural kendiliğinden
uygulanır. Model 1 tablolarına tetikleyici eklenmedi, model 1 işlevi değişmedi.

### 10.2 Sınıflama (yalnız varyant PASİFSE)

| Yol | Sonuç | Sınır |
|---|---|---|
| Fiziksel defterde GİR (bağsız), ÇIK / sevk, TRF, SAY, ACL, ACD, ALG (mal kabul), UST, TUK, MAM, AKT | **M2043** | — |
| Ayırma defterlerinde ARTIRAN satır: AYR, DEV hedefi, TRF hedefi, YOL «bağla», ALG | **M2043** | — |
| Usta defterinde ust, ust_fazla, akt_giris / akt_cikis, tuketim, fire | **M2043** | — |
| Ayırma defterlerinde AZALTAN satır (ÇÖZ, YOL «çöz», YCZ, KAP içi çözme) | serbest | bakiye ≥ 0 + kaynak bağı |
| IAD (İade al / Teslim Al içindeki iade) ve KAP'ın depo girişi / yeniden ayırması; usta defterinde `iade` | serbest | usta bakiyesi ≥ 0 + usta kaynak bağı |
| GİR **yalnız** satırın TAMAMI aynı işlemde M4-5 iade bağıyla geri alınmamış, aynı varyantlı sevk satırına bağlıysa (satış iadesi) | serbest | iade ≤ faturalanmamış kalan (M2511) |
| Geri alma (stk2_geri_al, stk2_uretim_geri_al, bekleyen çöz + geri al) | serbest | mevcut kurallar (M2071–M2074, M2501–M2503 …) |

Bir fişte hem serbest hem reddedilen satır varsa (ör. DEV: kaynaktan çözme + hedefe ayırma) BÜTÜN fiş düşer.

**Seçimler (Claude'un; onayınıza sunulur):** (a) SAY / ACL / ACD (sayım, açılış) da "yeni hareket" sayıldı; (b) DEV yeni ayırma sayıldı;
(c) AKT (ustadan ustaya) transfer sayıldı; (d) Teslim Al tüketimi (TUK) ve mamul girişi (MAM) "işi sürdürmek" sayıldı; (e) malzeme
kapatmadaki **fire** iade sayılmadı (reddedilir). Hepsinde yol: yetkili kişi varyantı yeniden etkinleştirir. (f) Yeni bir etkinleştirme
işlevi açılmadı — mevcut model 1 yolu ve yetkisi geçerli; sınamada etkinleştirme doğrudan tablo güncellemesiyle yapıldı.

**Eşzamanlılık tasarımı:** tetikleyici varyant satırını FOR SHARE kilitler (etkin varyantta da). Pasifleştirme yazma kesinleşene kadar bekler;
pasifleştirme önce kilitlediyse yazma bekler ve kesinleşmiş pasif değeri görür. **Model 1'e yan etkisi:** model 1'in aynı varyant satırını
güncellemesi, o varyantı yazan bir model 2 işlemi bitene kadar (milisaniyeler) bekler; ret ya da davranış değişikliği yoktur.

### 10.3 Sonuçlar (`a4s3-sinama.js`, den210_208 ve den210: ikisi de **141 ✓ / 0 ✗ / 0 ⚠**, önceki 115/0/1⚠)

| Kod | Ölçüm | Sonuç |
|---|---|---|
| 5b-P-0 | kurulum / ikinci kurulum durur / M4-5 geri alması M4-5b kuruluyken durur / 5 tetikleyici / iç işlevler 3 role kapalı / geri al temiz / yeniden kur | ✓ |
| 5b-P-1, P-2 | GİR, ÇIK, TRF, sevk + fatura + tahsilat grubu → M2043; **bütün public tablolar + mali belge aynı** | ✓ |
| 5b-P-3 | eksik bağlı iade (giriş 2, bağ 1) → işlem sonunda M2043; iade fişi ve bağ geri döner, bütün tablolar aynı | ✓ |
| 5b-P-4, P-5 | kaynak sevke bağlı satış iadesi (3) yazılır, kalan 10→7; kalanı aşan iade (8) M2511, tablolar aynı | ✓ |
| 5b-P-6 | pasifken önceki sevkin geri alınması ve iade fişinin geri alınması (bağ çözülür, kalan 7→10) | ✓ |
| 5b-P-7 | yeniden etkinleştirince GİR ve ÇIK yazılır | ✓ |
| 5b-P-8…P-12 | **eşzamanlılık:** yazma önce → pasifleştirme bekler, ikisi geçer; pasifleştirme önce → ÇIK bekler + M2043, bağsız GİR bekler + işlem sonunda M2043 (hareket eklenmez); pasifleştirme önce → kaynağa bağlı iade bekler ve YAZILIR; yazma geri dönerse bekleyen pasifleştirme geçer, yarım hareket yok | ✓ |
| 5b-P-13 / U-7 | 40P01 = 0 | ✓ |
| 5b-U-1, U-1b | AYR, yeni iş + ek malzeme (UST), AKT, Teslim Al tüketimi, mal kabul (ALG), nedenli DEV → M2043; bütün tablolar aynı | ✓ |
| 5b-U-2, U-3 | ustadan iade (serbest + aynı ihtiyaca) serbest; ustadakini aşan iade mevcut sınırla (M2220) reddedilir | ✓ |
| 5b-U-4, U-5 | ayırma çözme (ÇÖZ 4→0), alıştan yolda çözme (5→0), üretim geri alma (ek malzeme) serbest | ✓ |
| 5b-U-6, U-7 | yeniden etkinleştirince ayırma + ustaya verme; ustaya verme ↔ pasifleştirme iki sıra | ✓ |
| 5-R-4 | (eskiden ⚠ BULGU) sevk + fatura + tahsilat grubu ve bağsız GİR → M2043, bütün tablolar aynı | ✓ |

**Regresyon (M4…M4-5 + M4-5b kurulu):** a1 184 ✓ / 0 ✗ / 2 ⚠ (⚠'ler önceki koşuyla aynı), a2 (R hariç, önceki düzen) 79 / 0, a3 260 / 0,
a4d 95 / 0, a4o 85 / 0 — çıktılar `cikti/*-m45b*.txt`. a4o'nun bu temiz geçişi O-B8'in ilk başarısızlığını AÇIKLAMAZ (§9.5).

### 10.4 Ölçülmeyenler

- Yazıcı yoluyla ölçülmedi (sınıflama tetikleyicide var, yazıcı sınaması yok): SAY / ACL / ACD, MAM (mamul girişi), KAP içindeki fire,
  YCZ (bayat kalem çözme).
- Model 1 ile birlikte çalışırken varyant satırı kilidinin model 1 ekranlarına süre etkisi (yük altında) ölçülmedi.
- Başka firma (5-K4 v) ve canlıya hizalı taban ölçülmedi.

Bu bölüm M4-5b'nin yerel ölçümüdür; kabul kararı kullanıcınındır. Canlı / main / yayın / ücret taşıma yok.
