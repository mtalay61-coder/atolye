# A4 dilim 3 — hakediş onayı (M4-3): yerel sunucu uygulaması ve sınamaları — 14 Aralık 2026, YALNIZ YEREL (9. tur güncellemesi)

Kapsam belgesi: 233 (3. sürüm, dal `claude/485-gecis-plani`). Ön rapor: `A4-3-ON-RAPOR.md` (karar: **B**).
Ekran, ücret taşıma, canlı, main, yayın **YOK**. Bu belge "hakediş tamamlandı" demez; yalnız 3. dilimin yerel sunucu katmanını kaydeder.

## 0. Kullanıcı kararları (bu turun girdisi, aynen özet)

- **B:** Hakediş onayı hakediş, ödeme veya fatura yerine geçen bir belge değil, **ayrı bir işçilik tahakkuku**dur.
- **KD-1:** Defter sunucuda Tanımlar'dan (`firmaBilgileri.iscilikDefteri`) okunur; onay önizlemesinde gösterilir; önizlemeden sonra ayar
  değişirse onay "bayat" diye reddedilir. Başlık ve cari satırı aynı defteri kullanır; kesinleşince değişmez.
- **KD-2:** Fason faturası ayrı dilimde. Bu dilimde KDV hesaplanmaz; "KDV hesaplanmıyor" ≠ "KDV oranı sıfır". Sonradan fatura bağlandığında
  aynı işçilik bedeli ikinci kez borç yazılmamalı (fatura dilimi ayrı; bu dilimde ikinci cari satırı sunucuda engellenir).
- **KD-3:** Ödeme şekli boş; onay kasa / banka hareketi veya ödeme oluşturmaz.
- **KD-4:** Eski teslim fişindeki defter ayrışması açık bulgu olarak kalır (genişletilmedi); yeni hakediş yolunda ayrışma sunucuda engellenir.
- Önceki kararlar (233): K3-1 ayrı yetki `hakedis.onayla`; K3-2 onay yetkisi olan hazırlayan kendi taslağını onaylayabilir (izde görünür);
  K3-3 taslak değişirse yeniden gözden geçirme; K3-4 gerekçeli red, paylar serbest; K3-5 cari tarihi onay günü, dönem ayrıca saklı;
  K3-7 süzgeçli onay listesi; 3.5 kesin hakedişe bağlı teslim geri alınamaz.

## 1. Dosyalar

| Dosya | Satır | md5 |
|---|---|---|
| `stok-v2/model2/M4-3-hakedis-onay.sql` | 888 | `674ff33c4ee4c18783432b6492c3854d` (9. tur; 8. tur hâli `85fae451…`) |
| `stok-v2/model2/M4-3-hakedis-onay-geri-al.sql` | 87 | `fdd9e065c6bff870a0249058dcf9d7eb` |
| `test/model2/a4o-sinama.js` | 915 | — |
| `test/model2/a4h-sinama.js` (H-O5 / H-P16 ad listesi, 9. tur) | 1115 | — |
| `test/birim-stk2-sahip.js` (istemci sahiplik, §6) | 34 | — |

Önkoşul: M1–M4 + M4-2 kurulu ve değişmemiş (stk2 işlev parmak izi `d79af3fb0829ff5f2d0bcd8f53c28c3c`). Hata kodları M2440–M2448.

## 2. Ne yapıldı (sunucu)

- **Onay tek işlemde:** `stk2_hakedis_onayla` — yetki → istek defteri → başlık kilidi → sürüm / gözden geçirme / görülen içerik / engeller →
  defter (Tanımlar) → dar iç yazıcı `stk2_a4o_fis_yaz` ile **İŞ fişi + tek cari satırı (Alacak, çalışan carisi)** → iç denetim (M2446: defter ayrışması, KDV
  oranı, ödeme şekli, tutar eşitliği) → `stk2_mali_fis` + satırları (`kdv_durumu = 'hesaplanmadi'`, `olay_anahtari = 'hakedis-onay:<id>'`)
  → başlık `kesin` (+ onaylayan, onay zamanı, mali fiş bağı) → iz `onay` → **son yetki denetimi** → istek kapatma. Herhangi bir adım düşerse
  bütün işlem geri sarılır.
- **Red:** `stk2_hakedis_reddet` — zorunlu gerekçe; başlık ve satırlar `reddedildi` (silinmez); paylar serbest kalır; cari / mali / fiş yazılmaz.
- **Okuma:** `stk2_hakedis_onay_onizle` (defter, KDV durumu, ödeme şekli boş, cari tarihi, engeller), `stk2_hakedis_onay_listesi`
  (süzgeçli gruplar), `stk2_hakedis_onay_sonuc` (yanıt kaybında istek kimliğiyle sonuç).
- **Korumalar:** kesin başlık / satır / mali fiş değişmez (M2445, dilim 2 koruması M2425 önce yakalar); kesin paylı işçilik kaydı
  güncellenemez / silinemez (M2437); hakediş fişi ve cari satırı genel yoldan iptal / güncelleme / silme yapılamaz, onay dışında
  `hakedis-onay:` istekli fiş ya da `hakedisId` ekli cari satırı yazılamaz (M2447); kesin hakedişe bağlı teslim geri alınamaz (M2437).
- **Erişim:** `authenticated`'a yalnız 5 uç açık (onayla, reddet, önizle, liste, sonuç); `anon`'a hiçbiri; mali tablolar / yedek / iç işlevler
  / `fis_tek_kes` / `stk2_a4o_fis_yaz` doğrudan çağrılamaz (42501).

### 2a. 9. tur düzeltmeleri (kullanıcı: "yeni kapsam açmadan üç noktayı kapatalım")

1. **Tanınmayan defter Genel sayılmaz (M2448).** `stk2_a4o_defter()` yalnız JSON dizesi olarak tam `Genel` / `Resmi` / `Muhasebe` kabul eder;
   eksik anahtar, null, boş, sayı, `genel` (küçük harf), `Kara` → null. Önizleme `defter = null` ve engel M2448 «İşçilik defteri ayarı eksik ya
   da geçersiz (…): Tanımlar › Firma'da Genel / Resmi / Muhasebe seçilmeli» gösterir, `onaylanabilir = false`. Onay da (önizlemede Genel görmüş
   eski ekranın isteği dahil) M2448 ile durur; hiçbir tablo değişmez (O-B8). İletide ayarın ham değeri ilk 40 karakterle (`stk2_a4o_defter_ham`) yer alır.
2. **Yetki açık tanım.** `stk2_a4o_yaz_yetki` ("en az bir modülde kaydetme") **silindi**. Onay ve red: `stk2_a4o_yetki()` = `hakedis.onayla` +
   `ucret.gor` + işçilik belgesi görüntüleme (`stk2_a4_iscilik_belge`: Üretim + Cari görüntüleme). Ortak yazıcı `car_yaz` 7 modülde kaydetme
   istediği için onay artık onu ÇAĞIRMAZ; yerine **dar iç yazıcı `stk2_a4o_fis_yaz`** (security definer, uygulama rollerine kapalı) yalnız
   `stk2.a4o = '1'` bayrağı ve `hakedis-onay:` istek kimliği altında çalışır (yoksa M2447), `v2_yazma_acik('cari')`'yi ve defter tutarlılığını
   (başlık = cari satırı, geçerli defter; yoksa M2448) kendisi denetler, fiş numarasını `fis_no_al('İŞ')` ile alır, fiş kapısını açıp kapatır.
   Genel yetki gevşemedi: kaydetmesiz onaylayıcının `car_yaz` / `fis_tek_kes` çağrısı yine 42501 (O-Y1c).
3. **Defter yarışı kilitle.** Onay, istek defterinden önce `tanimlar` tekil satırını **FOR SHARE** kilitler ve kilit altında yetkiyi yeniden
   denetler. Böylece önizlemede görülen defter, onayın işlemi boyunca değişemez: ayar değişikliği (FOR UPDATE / UPDATE) onayın bitmesini
   bekler; ayar değişikliği önce başlamışsa onay bekler ve sonra M2441 «bayat» ile durur. İki onay aynı paylaşımlı kilidi birlikte tutar
   (birbirini beklemez). Red kilit almaz (yazdığı mali kayıt yok). Kilit sırası: Tanımlar (paylaşımlı) → istek defteri → hakediş başlığı →
   satırlar / paylar.
- **Sahiplik (sunucu):** hazırlayan / onaylayan / reddeden / istek sahibi `auth.uid()` — hesabın değişmez kimliği; ad ya da e-posta saklanmaz,
  dönüşlerde kimlik yerine yalnız `_ben` bayrakları gider (O-P1).
- **Geri al:** veri (kesin / reddedilmiş hakediş, mali fiş) varsa durur; yoksa işlevleri ve görünümü yedekten geri koyar, parmak izi M4-2 hâline
  döner (O-K3: şema dökümü birebir).

## 3. Sınama sonuçları (ölçülen)

`a4o-sinama.js` — gerçek yerel PostgreSQL 16, fikstür A3 kopyası + M4-2 + M4-3.

| Şablon | Sonuç | Çıktı |
|---|---|---|
| `den210_208` | **85 ✓ / 0 ✗, rc=0** (9. tur) | `test/model2/cikti/a4o.txt` |
| `den210` | **85 ✓ / 0 ✗, rc=0** (9. tur) | `test/model2/cikti/a4o-den210.txt` |

(8. turda 74 / 74 idi; 9. turda Y'ye 2, D grubu 9 sınama eklendi.)

Gruplar: K (kurulum / geri al / erişim, 6), O (başarılı onay + hata enjeksiyonu, 14), T (aynı / farklı istek, yanıt kaybı, ulaşmadı, tekil
kısıtlar, 7), Y (yetki matrisi, sonradan kaldırma, yetki kaldırma yarışı, K3-2, kaydetmesiz onaylayıcı, genel yetki gevşemedi, gövde sırası, 9),
B (bayat, gözden geçirme, görülen içerik, bozuk veri, KD-1, geçersiz defter ayarı, 9), G (teslim geri alma engeli, korumalar, 7), R (red, 8),
E (iki oturum yarışları, 12), D (defter ayarı yarışı + karşı deney, 9), P (gizlilik, ikinci cari satırı, bozuk veri görünümleri, 4).
Onaylayıcı sınama kullanıcısının 7 modülün HİÇBİRİNDE kaydetme yetkisi yok (8. turdaki `KAY` eki kaldırıldı). Her yazma denemesinde `yarimsiz()` çağrıdan önce ve sonra **bütün public tabloları** karşılaştırır.

Kullanıcının istediği ölçümler:

| İstek | Sınama | Sonuç |
|---|---|---|
| Onay, fiş, cari kayıt, taslak durumu tek işlemde | O-O2, O-O8 | Değişen tablolar yalnız: `car_hareket, degisiklik, fis_sayac, stk2_hakedis, stk2_hakedis_istek, stk2_hakedis_iz, stk2_mali_fis, stk2_mali_fis_satir, stk_fis`. 8 adımda hata enjeksiyonu (fiş, cari, mali fiş, mali satır, başlık, iz, istek kapatma, fiş sayacı): her birinde bütün tablolar birebir aynı. |
| Aynı istek kimliğiyle eşzamanlı onay | O-E2, O-T1 | İkinci bekler, ilk sonucu alır; tek mali fiş. |
| Farklı istek kimlikleriyle eşzamanlı onay | O-E1, O-T3 | İkinci bekler, M2440 «zaten onaylandı (fiş …)»; tek fiş / tek cari satırı. İlki düşerse bekleyen geçer (O-E3). |
| Yanıt kaybı | O-T4, O-T5 | Sonuç ucu ilk sonucu verir; ulaşmamış istek aynı kimlikle yeniden gönderilince tek onay yazılır. |
| Yetki kaldırılması | O-Y2, O-Y4, O-Y5 | Sonradan kaldırılınca yeniden gönderim 42501. Yarış: kaldırma önce → onay bekler, **son yetki denetiminde** 42501, hiçbir şey yazılmaz; onay önce → kaldırma bekler, onay kesinleşir. |
| Bayat taslak | O-B1–B4, O-B6, O-E5, O-E7 | M2434 / M2441, yarım kayıt yok. KD-1 ayar değişikliği önizlemeden sonra → M2441 «bayat». |
| Teslim geri alma yarışları | O-E4, O-E5, O-G1, O-G2 | Onay önce → geri alma M2437; geri alma önce → onay M2434 / M2441. Kısmi kesin payda da engel. |
| Başarısız işlem yarım kayıt bırakmaz | bütün ✗ dalları | Her ret dalında bütün tablolar aynı. Kilitlenme (40P01) sayısı 0 (O-E11). |
| **9-1** Tanınmayan defter Genel sayılmaz | O-B8 | `Kara` / `genel` / boş / sayı / null / anahtar yok: önizleme defter null + M2448 engeli; iki onay yolu M2448; bütün tablolar aynı; ayar `Genel` yapılınca onay geçer. |
| **9-2** Yetki açık tanım | O-Y1, O-Y1b, O-Y1c, O-Y2, O-Y6, O-K6 | Kaydetmesiz onaylayıcı onaylar; `hakedis.onayla` / `ucret.gor` / Üretim / Cari görüntüleme kaldırılınca 42501 (6 durum); `car_yaz` / `fis_tek_kes` / `stk2_a4o_fis_yaz` / `stk2_a4o_defter_ham` doğrudan çağrı 42501; gövdede eski kaydetme denetimi / `fis_tek_kes` / `car_yaz` yok. |
| **9-3** Defter ayarı yarışı | O-D1–D9 | Ayar değişikliği açıkken onay bekler → M2441; onay açıkken ayar değişikliği bekler (fiş Genel, ayar Resmi, onay ÖNCE kesinleşir); `Kara` ayarı açıkken onay → M2448; iki onay paylaşımlı kilidi birlikte tutar; kilitlenme 0. **Karşı deney (D6):** FOR SHARE satırı çıkarılıp değişiklik sayacı işlevi geçici olarak etkisizleştirilince ayar beklemeden kesinleşir ve onay eski defterle yazılır (anomali ölçüldü); asıl gövdede (D7) ayar bekler (`transactionid satır:tanimlar`). Gövde ve sayaç işlevi sınama sonunda geri gelir (D7 / D9 denetler). |
| KD-2/3/4 sunucuda engelli | O-O4, O-O9, O-O10, O-P2, O-P3 | Defter ayrışması / KDV oranı (0 dahil) / ödeme şekli oluşursa M2446; istemci bu alanları gönderirse M2420; ikinci cari satırı M2447. |

Regresyon (9. tur, M4-3 kaynağıyla, `den210_208`; çıktılar `cikti/*-9tur.txt`): a4h 95 ✓ / 0 ✗; a4 124 ✓ / 0 ✗; a3 260 ✓ / 0 ✗ / 0 ⚠;
a2 108 ✓ / 0 ✗ / 1 ⚠; a1 182 ✓ / 0 ✗ / 2 ⚠ — hepsi rc=0; sayılar 8. turla aynı; ⚠'lar önceden kayıtlı sınır notları (S-3, REZ SINIR, A2-R5).

**a4h M4-3 kurulu iken** (`M42_YOL` = M4-2 + M4-3 birleşik dosya, `cikti/a4h-m43-kurulu.txt`): **88 ✓ / 0 ✗, rc=0** (8. turda 86 / 2 ✗ idi).
H-O5 ve H-P16 artık SAYI değil **işlev adı listesi** karşılaştırıyor (kullanıcı: "yalnız sayıyı artırıp geçirme"):
- H-O5: yazma uçlarının dönüşleri işlem adıyla beklenen listeye birebir eşit — dilim 2'nin 10 ucu; M4-3 dosyada ise ek olarak M4-3'ün
  yeniden tanımladığı gözden geçirme gövdesi (`hakedis_gozden_gecir`), `onay_hakedis`, `red_hakedis`. Hiçbir dönüşte tutar / ücret anahtarı yok;
  139 hata iletisinde ücret / tutar argümanı yok.
- H-P16: istek defterini okuyan uçlar adıyla beklenen listeye eşit — 10 dilim 2 ucu + `stk2_hakedis_onayla` + `stk2_hakedis_reddet` (M4-3
  kuruluysa; `to_regprocedure` ile anlaşılır). Yetki çağrıları arasına `stk2_a4o_yetki()` eklendi; her uçta yetki çağrısı defter okumasından
  önce (sırası bozuk []). Fazla / eksik uç olursa adıyla yazılır.
M4-3 kurulu değilken (`cikti/a4h-9tur.txt`) aynı iki sınama 10 uçla ✓ (95 ✓ / 0 ✗).

## 4. İlk koşular (dürüst kayıt)

- **1. koşu 36 ✓ / 3 ✗** — üçü de sınamanın kendi hatası: O-O8 istek defteri kapatmada INSERT yapıyor, tetik UPDATE'e bağlıydı (düzeltildi);
  O-T6 ikinci `stk_fis` önce S-3'e (M2003) takıldı (replica kopya ile 23505 ölçüldü); B'de bozma kaydı check kısıtına takıldı.
- **2. koşu:** G'de SQL sözdizimi hatası (sınamada).
- **3. koşu:** E'de fikstür adedi tükendi; G3 / G5 beklentileri ölçüme göre düzeltildi (dilim 1 / 2 korumaları M2425 ile **önce** yakalıyor —
  koruma var, yalnız kod farklı).
- **Karşı deney:** son yetki denetimi kaldırılınca O-Y4 ✗ — yetkisi kaldırılmış kullanıcının onayı yazıldı. Denetim geri konunca ✓.
  (Yedek: `cikti/a4o-karsi-deney.txt`.)

- **9. tur ilk koşu 83 ✓ / 2 ✗** (`cikti/a4o-9tur-ilk.txt`) — ikisi de sınama tasarımı hatası: O-D5 iki onayı sırayla bekletti (ikincisi
  birincinin satır kilidinde (transactionid) beklerken sınama ilkinin bitmesini beklemedi → 55P03); O-D6 karşı deneyde yalnız Tanımlar
  değişiklik tetiği kapatılmıştı, ayar yazması `stk_tanim_aynasi` üzerinden yine değişiklik sayacına ulaşıp serileşti. D5 yeniden kuruldu;
  karşı deney sayaç işlevini geçici olarak etkisizleştirecek biçimde değiştirildi. D grubu tek başına 9 ✓ (`cikti/a4o-9tur-D-ikinci.txt`), sonra tam koşu 85 / 85.
- **9. tur a4h ilk koşusu** sınama dosyasındaki sözdizimi hatası (dize sonu) yüzünden hiç çalışmadı (rc=1, davranış sonucu değil); düzeltildi, iki biçimde yeniden koşuldu.

## 5. Seçimler (benim seçimim, kararla değiştirilebilir)

1. İşlem adları `onay_hakedis` / `red_hakedis`.
2. ~~Onay için en az bir modülde kaydetme şart~~ — 9. turda kullanıcı kararıyla KALDIRILDI (9-2).
3. ~~Tanımlar satırı onayda kilitlenmez~~ — 9. turda kullanıcı kararıyla DEĞİŞTİ: onay Tanımlar satırını FOR SHARE kilitler (9-3); son yetki
   denetimi de yerinde kalır.
4. «Değişti» işaretli taslak reddedilebilir (O-R5); bayat sürümle red M2434. — 9. turda kullanıcı onayladı: "gerekçeyle reddedilebilmesi uygun; onaylanması için yeniden gözden geçirme zorunlu kalmalı" (O-B2).
5. Kesin paylı işçilik kaydında hiçbir alanı değiştirmeyen güncelleme geçer (no-op).
6. ~~Tanınmayan defter ayarı Genel sayılır~~ — 9. turda kullanıcı kararıyla TERS DÖNDÜ: eksik / geçersiz ayar M2448 ile durur (9-1).
7. (9. tur) Defter ayarında büyük-küçük harf ve boşluk düzeltmesi yapılmaz: yalnız tam `Genel` / `Resmi` / `Muhasebe` geçerli.
8. (9. tur) Red Tanımlar kilidi almaz (mali kayıt yazmadığı için defterle ilgisi yok).

## 6. Sahiplik: ad değil sabit kimlik (istemci, 1.744.918)

Kullanıcı: "Sahiplik kaydında da 'firma ve kullanıcı adına' yerine sabit kimliklerin kullanıldığını netleştirsin; ad değişikliği kayıt sahibini
değiştirmemeli."

- **Firma kısmı:** `firmaDepoKimligi` = bağlı Supabase projesinin kimliği (adresin alt alan adı); demo ise `demo`. Firma adı / kodu KULLANILMAZ.
- **Kullanıcı kısmı:** oturum jetonundaki `sub` (hesabın değişmez kimliği) → `sub:<kimlik>`. E-posta yalnız `sub` okunamazsa (yerel sınama köprüsü)
  kullanılır. Önceki sürüm e-postayı önce kullanıyordu; e-posta değişince belirsiz kayıt sahipsiz kalıyordu.
- **Sunucu:** hazırlayan / onaylayan / istek sahibi `auth.uid()`; ad, e-posta saklanmaz.
- **Ölçüm:** `test/birim-stk2-sahip.js` 8 ✓ (e-posta değişince aynı anahtar; başka hesap farklı; firma adı / kodu değişince aynı; başka proje
  ya da demo farklı; bozuk `sub` reddi; oturumsuz boş). **Karşı deney:** aynı sınama 1.744.917 kaynağına karşı: ilk 3 denetim ✗ (anahtar
  e-postayla değişiyordu), köprü denetimi ✓, sonra `stk2JetonSub` olmadığı için durdu — beklenen fark.
- Ekran (1.744.918, gerçek PG + Chromium, `den210_208`; çıktılar `cikti/*-ekran-918.txt`): a4e1 (firma / kullanıcı değişimi K grubu
  dahil) 55 ✓ / 0 ✗; a1e 53 ✓ / 0 ✗; a4e2 55 ✓ / 0 ✗; a4h 57 ✓ / 0 ✗ — hepsi rc=0. `./yap.sh` temiz (bütün denetimler).
  `./test/kosu.sh` bütünü bu turda KOŞULMADI; `birim-stk2-sahip.js` listeye eklendi.
- Ortam notu: kapsayıcı yeniden başladıktan sonra hazır Chromium sürümü değişti; ilk iki ekran koşusu tarayıcı açılamadan düştü (sınama
  sonucu değil). `PW_CHROMIUM=/opt/pw-browsers/chromium` ile yeniden koşuldu.
- Gerçek Supabase jetonuyla (canlı / deneme projesi) **ölçülmedi**; yerel köprü e-posta yoluna düşer, `sub` yolu birim sınamasında ölçüldü.

## 7. Ölçülmeyenler

- Canlı, deneme projesi, gerçek Supabase oturumu / PostgREST üzerinden ağ düzeyi yanıt kaybı (yanıt kaybı veritabanı düzeyinde ölçüldü).
- Ekranlar (bu dilimde yok), ücret taşıma (51 aday dokunulmadı).
- Fason faturası bağlama (KD-2'nin "sonradan fatura bağlandığında" kısmı) — ayrı dilim; bu dilimde yalnız ikinci cari satırının engeli ölçüldü.
- Eski teslim fişindeki defter ayrışması (KD-4) — açık bulgu, genişletilmedi.
- Onay günü sınırı (İstanbul gece yarısı civarında onay) ayrıca ölçülmedi; O-O5 / O-O13 gündüz onayıyla ölçüldü.
- Gerçek eşzamanlı çok sayıda (2'den fazla) onaylayıcı ölçülmedi; yarışlar iki oturumla.
- (9. tur) Önizlemede defter `null` görmüş (ayar geçersizken açılmış) bir ekranın, ayar düzeltildikten sonra yeniden önizleme yapmadan
  gönderdiği onay ayrıca ölçülmedi; O-B8'in son adımı ayar düzeldikten sonra YENİ önizlemeyle onaylar.
- (9. tur) Canlıdaki `firmaBilgileri.iscilikDefteri` değeri ölçülmedi (canlıya bağlanılmadı). Değer yoksa ya da geçersizse M4-3 kurulduğunda
  onaylar M2448 ile durur; ayarın Tanımlar'da açıkça seçilmesi gerekir. İstemci seçicisindeki açık nokta için bkz. 234 §4.
- (9. tur) FOR SHARE kilidinin Tanımlar'a yazan diğer yollar (ör. eşzamanlı başka Tanımlar kaydı) üzerindeki bekleme süresi gerçek yükte
  ölçülmedi; onay işlemi kısa olduğundan bekleme onay süresiyle sınırlı (yerelde iki oturumla ölçüldü).

## 8a. YEREL KABUL KAYDI (10. tur, 14 Aralık 2026)

Kullanıcı (aynen): "Evet, raporlanan ölçümlerle 3. dilimin sunucu kapsamının yerel kabulü uygun. Bu, hakedişin tamamının veya canlıya geçişin
kabulü değil. M4-3 sunucu kapsamını yerelde kabul edilmiş olarak kaydet."

- Kabul edilen: `M4-3-hakedis-onay.sql` md5 `674ff33c4ee4c18783432b6492c3854d` + geri al md5 `fdd9e065c6bff870a0249058dcf9d7eb`, §8'deki
  ölçümlerle (wm2 `167bcd95`). YALNIZ YEREL.
- Kabul EDİLMEYEN / kapsam dışı: hakedişin tamamı, ekranlar (234 — ayrı ölçülecek), fason faturası, 4. dilim, ücret taşıma, canlı kurulum,
  main, yayın.

## 8. 3. dilim sunucu kapsamı — yerel kabul sunumu (9. tur)

**Karar kullanıcıda.** Bu bölüm kabul İSTEĞİDİR; kabul kaydı değildir. "Hakediş tamamlandı" denmez: ekranlar (234), fason faturası,
ücret taşıma, canlı kurulum ayrı.

Sunulan kapsam: `M4-3-hakedis-onay.sql` (md5 `674ff33c…`) + geri al (md5 `fdd9e065…`), yalnız yerel PostgreSQL 16.

| Ölçüt (233 / kullanıcı turları) | Kanıt | Durum |
|---|---|---|
| Onay → İŞ fişi + tek cari satırı + mali fiş + kesin başlık tek işlemde | O-O1–O14 (8 adımda hata enjeksiyonu) | ölçüldü ✓ |
| Çift kayıt yok (aynı / farklı istek, yanıt kaybı, eşzamanlı) | O-T1–T7, O-E1–E3 | ölçüldü ✓ |
| Hata durumunda hiçbir şey kalmaz | bütün ret dalları `yarimsiz()` | ölçüldü ✓ |
| Yetki açık: `hakedis.onayla` + ücret görme + belge görüntüleme; kaydetme şart değil; genel yetki gevşemedi | O-Y1–Y6, O-Y1b, O-Y1c, O-K6 | ölçüldü ✓ (9-2) |
| Geçersiz / eksik defter ayarında onay durur (M2448) | O-B8, O-D4 | ölçüldü ✓ (9-1) |
| Önizlenen defter onay boyunca geçerli (kilit) + karşı deney | O-D1–D9 | ölçüldü ✓ (9-3) |
| Bayat taslak / gözden geçirme / görülen içerik | O-B1–B7, O-E5, O-E7 | ölçüldü ✓ |
| "Değişti" taslak gerekçeyle reddedilebilir; onay için yeniden gözden geçirme zorunlu | O-R5, O-B2 | ölçüldü ✓ |
| KD-2/3/4 (KDV hesaplanmadı, ödeme şekli boş, defter ayrışması yok, ikinci cari satırı yok) | O-O4, O-O9, O-O10, O-P2, O-P3 | ölçüldü ✓ |
| Kesin hakedişe bağlı teslim geri alınamaz, kesin kayıtlar değişmez | O-G1–G7 | ölçüldü ✓ |
| Geri al: veri varken durur, yokken M4-2 hâline döner | O-K3, O-K5 | ölçüldü ✓ |
| a4h yapısal sınamaları M4-3 kuruluyken işlev ADI listesiyle | H-O5, H-P16 (88 / 88) | ölçüldü ✓ |
| Regresyon a1 / a2 / a3 / a4 / a4h | yukarıda | ölçüldü ✓ (⚠'lar önceden kayıtlı) |
| Canlı / deneme projesi / PostgREST ağ düzeyi | — | **ölçülmedi** |
| Ekranlar | 234 (yalnız belge) | **yok** |

Kabul edilirse sonraki adım (kullanıcı onayıyla): 234'e göre onay / red ekranları (yerel). 4. dilim, ücret taşıma, canlı, main ve yayın bu
kabulün parçası değildir.
