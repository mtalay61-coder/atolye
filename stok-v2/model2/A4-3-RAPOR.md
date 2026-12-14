# A4 dilim 3 — hakediş onayı (M4-3): yerel sunucu uygulaması ve sınamaları — 14 Aralık 2026, YALNIZ YEREL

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
| `stok-v2/model2/M4-3-hakedis-onay.sql` | 830 | `85fae451d46b5aa5e49af02df9a7ae11` |
| `stok-v2/model2/M4-3-hakedis-onay-geri-al.sql` | 87 | `fdd9e065c6bff870a0249058dcf9d7eb` |
| `test/model2/a4o-sinama.js` | 742 | — |
| `test/birim-stk2-sahip.js` (istemci sahiplik, §6) | 34 | — |

Önkoşul: M1–M4 + M4-2 kurulu ve değişmemiş (stk2 işlev parmak izi `d79af3fb0829ff5f2d0bcd8f53c28c3c`). Hata kodları M2440–M2447.

## 2. Ne yapıldı (sunucu)

- **Onay tek işlemde:** `stk2_hakedis_onayla` — yetki → istek defteri → başlık kilidi → sürüm / gözden geçirme / görülen içerik / engeller →
  defter (Tanımlar) → `fis_tek_kes` ile **İŞ fişi + tek cari satırı (Alacak, çalışan carisi)** → iç denetim (M2446: defter ayrışması, KDV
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
  / `fis_tek_kes` doğrudan çağrılamaz (42501).
- **Sahiplik (sunucu):** hazırlayan / onaylayan / reddeden / istek sahibi `auth.uid()` — hesabın değişmez kimliği; ad ya da e-posta saklanmaz,
  dönüşlerde kimlik yerine yalnız `_ben` bayrakları gider (O-P1).
- **Geri al:** veri (kesin / reddedilmiş hakediş, mali fiş) varsa durur; yoksa işlevleri ve görünümü yedekten geri koyar, parmak izi M4-2 hâline
  döner (O-K3: şema dökümü birebir).

## 3. Sınama sonuçları (ölçülen)

`a4o-sinama.js` — gerçek yerel PostgreSQL 16, fikstür A3 kopyası + M4-2 + M4-3.

| Şablon | Sonuç | Çıktı |
|---|---|---|
| `den210_208` | **74 ✓ / 0 ✗, rc=0** | `test/model2/cikti/a4o.txt` |
| `den210` | **74 ✓ / 0 ✗, rc=0** | `test/model2/cikti/a4o-den210.txt` |

Gruplar: K (kurulum / geri al / erişim, 6), O (başarılı onay + hata enjeksiyonu, 14), T (aynı / farklı istek, yanıt kaybı, ulaşmadı, tekil
kısıtlar, 7), Y (yetki matrisi, sonradan kaldırma, yetki kaldırma yarışı, K3-2, 7), B (bayat, gözden geçirme, görülen içerik, bozuk veri,
KD-1, 9), G (teslim geri alma engeli, korumalar, 7), R (red, 8), E (iki oturum yarışları, 12), P (gizlilik, ikinci cari satırı, bozuk veri
görünümleri, 4). Her yazma denemesinde `yarimsiz()` çağrıdan önce ve sonra **bütün public tabloları** karşılaştırır.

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
| KD-2/3/4 sunucuda engelli | O-O4, O-O9, O-O10, O-P2, O-P3 | Defter ayrışması / KDV oranı (0 dahil) / ödeme şekli oluşursa M2446; istemci bu alanları gönderirse M2420; ikinci cari satırı M2447. |

Regresyon (M4-3 kaynağıyla, `den210_208`): a4h 95 ✓ / 0 ✗; a4 124 ✓ / 0 ✗; a3 260 ✓ / 0 ✗; a2 108 ✓ / 0 ✗ / 1 ⚠; a1 182 ✓ / 0 ✗ / 2 ⚠
(hepsi rc=0; ⚠'lar önceden kayıtlı sınır notları: S-3, REZ SINIR, A2-R5 — bu turda değişmedi).
a4h **M4-3 kurulu iken** 86 ✓ / 2 ✗ (`cikti/a4h-m43-kurulu.txt`): H-O5 ve H-P16 kurulu SQL metnindeki dönüş / uç SAYISINI sayıyor
(13 dönüş, 12 uç; 10 bekleniyor) — M4-3'ün yeni işlevleri sayıya giriyor; davranış farkı değil. Aynı metin denetimi M4-3 dosyasına
ayrıca uygulandı: 35 ileti, tutar sızan yok; 3 dönüşte tutar anahtarı yok; yetki-önce kuralı O-Y6 ile kapsanıyor. Bu iki sınama M4-3 kuruluyken
✗ verir; "temiz" sayılmaz, nedeni burada.

## 4. İlk koşular (dürüst kayıt)

- **1. koşu 36 ✓ / 3 ✗** — üçü de sınamanın kendi hatası: O-O8 istek defteri kapatmada INSERT yapıyor, tetik UPDATE'e bağlıydı (düzeltildi);
  O-T6 ikinci `stk_fis` önce S-3'e (M2003) takıldı (replica kopya ile 23505 ölçüldü); B'de bozma kaydı check kısıtına takıldı.
- **2. koşu:** G'de SQL sözdizimi hatası (sınamada).
- **3. koşu:** E'de fikstür adedi tükendi; G3 / G5 beklentileri ölçüme göre düzeltildi (dilim 1 / 2 korumaları M2425 ile **önce** yakalıyor —
  koruma var, yalnız kod farklı).
- **Karşı deney:** son yetki denetimi kaldırılınca O-Y4 ✗ — yetkisi kaldırılmış kullanıcının onayı yazıldı. Denetim geri konunca ✓.
  (Yedek: `cikti/a4o-karsi-deney.txt`.)

## 5. Seçimler (benim seçimim, kararla değiştirilebilir)

1. İşlem adları `onay_hakedis` / `red_hakedis`.
2. Onay için ücret görme + belge + **en az bir modülde kaydetme** de şart (`stk2_a4o_yaz_yetki`).
3. Tanımlar satırı onayda kilitlenmez; bunun yerine işlemin sonunda **son yetki denetimi** (değişiklik sayacında serileşme ölçüldü, O-Y4/Y5).
4. «Değişti» işaretli taslak reddedilebilir (O-R5); bayat sürümle red M2434.
5. Kesin paylı işçilik kaydında hiçbir alanı değiştirmeyen güncelleme geçer (no-op).
6. Tanınmayan defter ayarı Genel sayılır (istemci 077 kuralı gibi, O-B8).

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
