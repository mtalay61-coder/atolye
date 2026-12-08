# 198 — 196 kurulumu: kurulum öncesi canlı durum, yedek ve kurulum sonrası doğrulama (8 Aralık 2026)

> **GÜNCEL DURUM (8 Aralık 2026, kabul testinden sonra):** her adım kullanıcının ayrı onayıyla yapıldı; Claude canlıda hiçbir sorgu
> çalıştırmadı, sorguları kullanıcı Supabase SQL Editor'de çalıştırdı.
> - **196 KURULU** (güncel hâl, sha256 `dcd62b44…31cf8`; §7). **`surum.json` 1.744.293** (PR #409, `main` 2d9db9f; §8). **Kapı 1.744.293** (§9).
> - **I3 düzeltmesinin canlı kabulü TAMAMLANDI:** kabul ölçütü tuttu (A1 = A2 = A3; §11.1), K2 kapanışı başlangıç stoklarına döndü.
> - **I3'ün kapanması öteki eksiklerin kabulü DEĞİLDİR.** **Sınırlı kullanıma dönüş ONAYLANDI** (8 Aralık; yalnız kontrol edilmiş 293
>   cihazları, §12 kullanım sınırları altında; §12.1).
> - **ONAYLI DEĞİL / bekleyen:** sınırsız kullanım (dar yetkili kullanıcılar, C3 / C5 kontrolsüz); AÇIK-İ1 kabul kararı; kalan test kayıtlarının temizliği; AÇIK-M1, D-İ1, D-N3, G3.
>   B2 açık. "Canlı tamamlandı / tam güvenli" denmez.
> - Aşağıdaki bölümler yazıldıkları andaki durumu anlatır (ör. §7 "surum.json … ONAYLI DEĞİL"); güncel durum bu kutudur.
>
> İlk hâl (kayıt için): "bu belge ve iki salt okur sorgu yalnız kayıttır. 196 kurulumu ONAYLI DEĞİL (ayrı onay). `surum.json` 293,
> kapı 293, canlı kabul testi ve üretime dönüş de onaylı değil. AÇIK-İ1'in kabul kararı bekliyor."

## 1. Dosyalar

| Dosya | SHA-256 | Ne |
|---|---|---|
| `196-is-verme-iptal-uygula.sql` (main `91bb6a1`) | `dcd62b441919098236161d2217567d60ea3760a9a74e25e3c5eb9d7905d31cf8` | kurulacak dosya (güncel, KR157'li). **Eski 196 `6d6223d8…` KULLANILMAZ** |
| `198a-196-oncesi-canli-durum-salt-okur.sql` | `89fc827f8a48d1b2a03e4fe02f6b3d2bf2f6560a41a91729609179fae554175d` | kurulum öncesi: kapı, 174/178/180, 196'nın yokluğu, önkoşullar, cihazlar, veri özeti |
| `198b-196-sonrasi-dogrulama-salt-okur.sql` | `3caca324e14b849e2b1ad6c16ed9b938dde206dcdb7c07627820258a8cab8aed` | kurulumdan hemen sonra: işlev gövde md5'leri, yetkiler, defter, tetikleyici, değişmeyenler |
| `196-is-verme-iptal-geri-al.sql` | `c8d74d01…cb4f4ccb` | geri dönüş (ayrı onay): yalnız işlevi kaldırır, KR156 + defter kalır |

İki sorgu da tek SELECT; dolar işareti yok (SQL Editor kuralı).

## 2. Yerel sınama (gerçek şema kopyası `<db>`, PostgreSQL 16)

| Kopya | 198a | 198b |
|---|---|---|
| 196 kurulmamış | satır 9–12 TAMAM (YOK) | satır 2–12 FARKLI (kurulmamış — beklenen) |
| güncel 196 kurulu | satır 9–12 FARKLI (kurulu) | satır 1–12, 14 **TAMAM** |
| ESKİ 196 (`6d6223d8…`) kurulu | — | satır 3 (KR157) ve 4 (gövde md5 `c44190c3…`) **FARKLI** |

Kopyanın kapısı 1.744.247 olduğu için 198b sınamasında 283'e çekildi. Parmak izleri güncel 196'nın yerel kurulumundan:
`is_verme_iptal` `ccb09ce32380f54cc6c5b6bfea9c058b`, `uis_adim_atamalari` `95b55a8ad000f17b2d5d7319928bf31b`,
`uis_iptal_atama_koru` `08bd095856403bf272d619af2d19a32a`, `uis_istek` sütun yapısı `fe27cd36aca9f27444acf37ac335a4fc`.
Gövde md5'i (`prosrc`) kurulduğu ortamdan bağımsızdır; CR'li yapıştırmaya karşı CR'siz md5 de kabul edilir.

## 3. 198a canlı sonucu (kullanıcı çalıştırdı, 2026-12-08 06:46:08 UTC)

| sıra | kontrol | bulunan | sonuç |
|---|---|---|---|
| 1 | kapı | 1.744.283 | TAMAM |
| 2 | bulut sürüm kaydı (`public.surum`) | 1.443.0 | bilgi |
| 3 | Paket R | 18 | bilgi |
| 4–7 | 174 (iki işlev), 178 damgası, 180 damgası | var | TAMAM |
| 8 | 196 önkoşulları | hepsi var | TAMAM |
| 9–12 | 196 nesneleri | YOK | TAMAM |
| 13 | `uretim_atamalari` tetikleyicileri | arsiv_silinen, b3a_yazma_koru, degisiklik_izle, stk_istemci_koru (hepsi O) | bilgi — yerel kopyayla aynı |
| 14 | kapılı tablo | 38 | bilgi |
| 15 | cihazlar (7 gün) | 1.744.110: 1 · 1.744.118: 1 · 1.744.186: 2 · 1.744.283: 1 | bilgi |
| 16 | 283 altı cihaz | 4 | bilgi — bkz. §5 |
| 17 | son günlük kaydı | 2026-12-07 19:37:29 UTC | bilgi — o andan beri GÜNLÜK kaydı yok. Günlük her veritabanı yazmasını kanıtlamaz; "yazma yok" denemez |
| 20 | `uretim` özeti | 1 · `d725f006183f2f25350b13d975ce1ca3` | 198b satır 20 ile AYNI olmalı |
| 21 | `uretim_atamalari` özeti | 3 · `56e86b58469e07b36d116682cda540e3` | 198b satır 21 ile AYNI olmalı |
| 22 | açık iş | 0 · 0 | bilgi |

Sonuç: 198a'da FARKLI yok. 196'nın kurulum önkoşulları sağlanmış.

## 4. Yedek

**Mevcut döküm (7 Aralık, pencere P1):** `pg_dump` (Session pooler), `-n public -n auth -n storage -Fc`; dosya
`atolye-2026-12-07-pencere.dump`, kullanıcının bilgisayarında (Masaüstü), 3,08 MB; bitiş **21:16**, hata yok. Kapsam `public` +
`auth` + `storage` kayıtları; görsel dosyaları DAHİL DEĞİL. Geri yükleme `pg_restore` ile; **geri yükleme provası YAPILMADI**.

**Bu döküme dönüş neyi kaybettirir.** Pencere sırasına göre döküm P1'de, 174 / 178 / 180 kurulumlarından ve test siparişinden
ÖNCE alındı; bu kurulumları İÇERMEZ (kullanıcı da teyit etti). 21:16'nın saat dilimi **teyit edilemedi**; bu yüzden dökümle
günlükteki UTC saatleri arasında kesin bir sınır çizilmez. Döküme tam dönüş en az şunları siler:
- **174** (`uretim_planla`, `uretim_plan_geri_al`, plan bağı koruması), **kapı 1.744.283** (186'ya döner), **178** ve **180**
  kurulumları ve damgaları;
- pencere içindeki bütün test kayıtları: test siparişi, üretim emri, atamalar, fişler, rezervasyonlar, tahsilat / sevk ve iptalleri,
  günlük ve silinen arşivi satırları (F0–F11, I1–I5 — I3 kanıtının canlıdaki satırları dahil; kanıt depoda `193`'te kalır);
- dökümün bittiği andan geri yüklemeye kadar yapılan, günlüğe düşsün düşmesin, her yazma.

Ayrıca: `surum.json` veritabanında değildir — döküme dönülürse yayındaki 283 istemcisi 174'süz veritabanıyla kalır (planlama "174
kurulu değil" der). Tam dönüşte istemcinin de `290`'a (186 kodu) alınması gerekir; bu ayrı karar.

### 4.1 196 öncesi yeni döküm (8 Aralık) — 196'dan ÖNCE zorunlu

- **Önce iş durur:** bütün cihazlarda uygulama kapatılır (arka plan sekmesi dahil); saat yazılır. Devre dışı sayılan cihazların
  yazması kapı 283'te reddedilir.
- Aynı yöntem (`pg_dump`, Session pooler, `-n public -n auth -n storage -Fc`), yeni dosya `atolye-2026-12-08-196-oncesi.dump`;
  uyarı / hata akışı ayrı dosyaya (`2>`), komutun çıkış kodu hemen ardından okunur.
- Kayıt (aşağıdaki tablo kullanıcıdan gelen değerlerle doldurulur):

| Alan | Değer |
|---|---|
| Uygulamaların kapatıldığı saat (Türkiye) | kesin saat YOK — kullanıcı beyanı (Türkiye saatiyle yaklaşık 11:11'te): "ortalama 20 dk'dır kapalı". Kesin kapanış saati kayıtlı olmadığından dökümün kapalılık içinde alındığı yalnız 198a'nın yeniden çalıştırılmasıyla (satır 17 / 20 / 21 değişmedi) desteklenir |
| Dökümün bittiği saat (Türkiye; bilgisayarın saat dilimi `tzutil /g` ile) | 08.12.2026 11:04:28 — `Turkey Standard Time` (= 08:04:28 UTC). `pg_dump` 17.12, Session pooler; bilgisayar 7 Aralık dökümünü alan bilgisayar değil |
| Dosya boyutu (bayt) | 3.353.801 (`atolye-2026-12-08-196-oncesi.dump`, Masaüstü; ikinci kopya: kullanıcının OneDrive'ındaki yedek klasörü — `.dump`, `dump-liste-2026-12-08`, `dump-uyari-2026-12-08` üçü birlikte) |
| `pg_dump` çıkış kodu (0 olmalı) | **0** (aynı satırda, dökümün hemen ardından okundu) |
| Uyarı / hata dosyasının içeriği (boş olmalı) | **boş** (`type` hiçbir şey yazmadı) |
| `pg_restore -l` çıkış kodu (0 olmalı) | **0** |
| TABLE DATA sayısı: `public` / `auth` / `storage` | **47 / 27 / 10** |
| Canlı tablo sayısı `pg_tables`: `public` / `auth` / `storage` | **47 / 27 / 10** — TABLE DATA ile EŞİT |
| `TABLE DATA public stk_fis`, `public cariler`, `auth users` satırları | üçü de VAR (`auth users` sahibi `supabase_auth_admin`, ötekiler `postgres`) |
| Geri yükleme provası | YAPILMADI (`pg_restore -l` liste açar; prova değildir) |

**Bu döküme dönüş** 196'yı ve ondan sonraki her şeyi kaybettirir; dökümle 196 arasında başka yazma olduysa (günlüğe düşmeyenler
dahil) o yazmalar da kaybolur. Bu yüzden döküm uygulamalar KAPALIYKEN alınır ve 196 aynı kapalılık süresinde kurulur.
Dökümden sonra, 196'dan önce 198a yeniden çalıştırılır: satır 17, 20, 21 aynı kalmalı.

**198a yeniden (2026-12-08 08:12:25 UTC = 11:12:25 Türkiye, dökümden 8 dk sonra):** satır 1–12 TAMAM; satır 17
`2026-12-07 19:37:29`, satır 20 `1 · d725f006…`, satır 21 `3 · 56e86b58…` — sabahki (06:46 UTC) değerlerle AYNI; satır 13–16, 22 de
aynı. SINIR: 17 / 20 / 21 yalnız günlük ve üretim tablolarını özetler; dökümle 196 arasında başka bir tabloya yazma olmadığını
kanıtlamaz — güvence uygulamaların kapalı tutulmasıdır.

## 5. Açık notlar (196'yı durdurmaz)

- **Satır 16 — 283 altı 4 cihaz.** 7 Aralık kararında üç cihaz "devre dışı" sayıldı (kimlikleri depoya yazılmaz); dördüncüsü bu sayıdan
  belirlenemez. Kapı 283 bu cihazların yazmasını reddeder; 196 onların yolunu değiştirmez. Kapı 293'ten (197 §2 adım 4) ÖNCE
  `181-yayin-oncesi-cihaz-kapi-salt-okur.sql` eşik `'1.744.293'` ile cihaz cihaz (son saat dahil) ölçülmesi zorunlu.
- **Satır 2 — bulut sürüm kaydı 1.443.0.** `public.surum` uygulamanın kendi kaydı; kapı ve `surum.json` ile karşılaştırılmaz, yalnız kayıt.
- Cihazlardaki bekleyen / inceleme kayıtları sunucudan görünmez; "Kayıt Durumu" her cihazda ayrıca kontrol edilir (kapı 293 için zorunlu).

## 6. Kurulum adımı (onay gelince — yalnız bu adım)

1. Uygulamalar kapalı; yeni döküm (§4.1) ve kaydı; 198a yeniden (satır 17 / 20 / 21 değişmedi). Uygulamalar 198b'ye kadar kapalı kalır.
2. `196-is-verme-iptal-uygula.sql` (`dcd62b44…`) SQL Editor'de tek seferde. Tek `begin … commit`: hata olursa hiçbir şey kurulmaz.
3. Hemen `198b`: satır 1–12 ve 14 TAMAM; satır 20 / 21 = 198a.
4. **DUR:** SQL hatası ya da 198b'de herhangi bir FARKLI → bildirilir. Geri dönüş `196-is-verme-iptal-geri-al.sql` (ayrı onay).

## 7. Kurulum sonucu (8 Aralık 2026)

- **Onay:** kullanıcı, "Güncel 196'yı, SHA-256 dcd62b441919098236161d2217567d60ea3760a9a74e25e3c5eb9d7905d31cf8, yalnız bu adım
  için onaylıyorum" (surum.json, kapı, canlı test, üretime dönüş HARİÇ). SQL'i kullanıcı SQL Editor'de çalıştırdı; Claude canlıda
  hiçbir şey çalıştırmadı. Dosya `main`'den birebir verildi (hash yeniden hesaplandı).
- **198b (2026-12-08 08:22:01 UTC = 11:22:01 Türkiye):** satır 1–12 ve 14 **TAMAM** — kapı 1.744.283 değişmedi; `is_verme_iptal`
  güncel hâl (KR157), üç işlev gövde md5'i yerel kurulumla aynı (`ccb09ce3…`, `95b55a8a…`, `08bd0958…`), security definer +
  search_path 3/3, yetkiler f/t · f/f · f/f, `uis_istek` RLS açık / istemciye kapalı / 0 satır, sütun yapısı ve dizinler aynı, KR156
  tetikleyicisi etkin; 174 / 178 / 180 değişmedi. Satır 13: önceki dört tetikleyici + `uis_iptal_atama_koru:O`. Satır 20 / 21
  (`1 · d725f006…`, `3 · 56e86b58…`) 198a ile AYNI — üretim verisi değişmedi.
- **Durum:** 196 canlıda KURULU (güncel hâl). Yayındaki istemci hâlâ 1.744.283 (bu işlevi çağırmaz); `surum.json`, kapı 293, canlı
  kabul testi, uygulamaların yeniden açılması ve üretime dönüş ONAYLI DEĞİL. AÇIK-İ1 kabul kararı bekliyor.
- **Bu noktadan geri dönüş:** `196-is-verme-iptal-geri-al.sql` (ayrı onay; yalnız işlevi kaldırır, KR156 + defter kalır). Tam dönüş
  gerekirse 8 Aralık 11:04:28 dökümü (196'yı ve sonraki her yazmayı siler).

## 8. surum.json 1.744.293 ve kontrol açılışları (8 Aralık 2026)

- **surum.json:** kullanıcı onayı "30471f7 commit'iyle ve yalnız bu dosya değişikliği kapsamında". PR #409 → `main` 2d9db9f (değişen
  tek dosya `surum.json`). Pages `build` / `deploy` başarılı. Sitede (önbelleksiz okuma) `surum.json` = 1.744.293,
  `atolye-erp-v1.744.293.html`, sha256 `295a5164…1cd331` (`main` ile aynı); 293 HTML 200, sha256 `0b4f4f3f…a091e`. Kapı değişmedi
  (SQL çalıştırılmadı). Geri dönüş: `surum.json` → 1.744.294 (283 kodu; ayrı onay).
- **Kullanıcı düzeltmesi:** uygulamayı kontrol için açmak üretime dönüş DEĞİLDİR; cihaz açılmadan sürüm ve Kayıt Durumu görülemez.
  Sıra: (1) kullanılacak cihazlar birer birer, yalnız kontrol için açılır; (2) Profil'de 1.744.293, Kayıt Durumu'nda bekleyen 0 /
  inceleme 0 doğrulanır, gerçek işlem yapılmaz; (3) `198c` (181, eşik 1.744.293) değerlendirilir, ekran teyidi aşağıya yazılır;
  (4) ayrı onayla kapı 293 (197), ardından canlı kabul testi. Üretime dönüş kararı kabul testinden SONRA. AÇIK-İ1 kabulü verilmedi.
- **198c'nin sınırı:** "son sürüm" cihazın günlüğe yazdığı son kaydın sürümüdür. Kayıtlı oturumla açılan uygulama günlüğe yazmaz
  (elle giriş "Giriş yaptı" kaydı yazar, sürümüyle). Kontrol için açılıp 293'e geçen cihaz sorguda hâlâ EŞİK ALTI görünebilir; o
  cihaz için karar ekran teyidiyle verilir. Sorguda görünmeyen cihazın güvencesi kapıdır (293'e çıkınca eski istemci yazamaz).

### 8.1 Ekran teyidi (cihaz başına; kimlikler maskeli)

| Cihaz (198c kimliği / tarif, maskeli) | Kullanıcı | 198c son sürüm | Ekran: Profil sürümü | Kayıt Durumu bekleyen / inceleme | Gerçek işlem yapılmadı | Karar |
|---|---|---|---|---|---|---|
| C1 · Chrome · tablet | K-A | 1.744.283 (son 2026-12-07 19:37) | 1.744.293 · 2026-12-07 | 0 / 0 (kullanıcı) | evet (kullanıcı) | kullanılacak (kullanıcı) |
| C2 · Chrome · bilgisayar | K-A | 1.744.186 (son 2026-12-07 15:18) | 1.744.293 · 2026-12-07 | 0 / 0 (kullanıcı) | evet (kullanıcı) | kullanılacak (kullanıcı) |
| C3 · Chrome · bilgisayar | K-B | 1.744.186 (son 2026-12-07 15:21) | açılmadı | ekrandan görülmedi | — | şimdilik kullanılmayacak (kullanıcı) |
| C4 · Edge · bilgisayar | K-A | 1.744.110 (son 2026-12-02 22:22) | 1.744.293 · 2026-12-07 | 0 / 0 (kullanıcı) | evet (kullanıcı) | kullanılacak (kullanıcı) |
| C5 · Safari · telefon | K-B | 1.744.118 (son 2026-12-04 09:43) | açılmadı | ekrandan görülmedi | — | şimdilik kullanılmayacak (kullanıcı) |

**198c canlı sonucu (8 Aralık; kullanıcı çalıştırdı; cihaz kimlikleri C1–C5, kullanıcılar K-A / K-B diye maskelendi):** pencere 30 gün,
5 cihaz, 5'i EŞİK ALTI, uygun 0. Beklenen: 293'ü çalıştıran hiçbir cihaz henüz günlüğe yazmadı (en son kayıt C1'in 2026-12-07 19:37'si =
198a satır 17; kontrol açılışlarının günlük izi YOK — ya henüz açılmadı ya kayıtlı oturumla açıldı). Kimliksiz 415 kayıt (son 2026-11-11,
cihaz kimliği öncesi; sürüm yok) — 30 günlük pencerede, eski. Kapı 1.744.283; 38 tablo kapılı; `site_talepleri` kapısız (insert /
update / delete) — kapı 293 bu tabloyu KAPSAMAZ. Başlıksız yazma 0. SAT-1013 bu projede yok (önceki sonuçlarla aynı).

**Ekran teyidi 1 (8 Aralık, kullanıcı):** K-A'nın üç cihazı (C1, C2, C4) açıldı; Profil "v1.744.293 · 2026-12-07" — yayındaki 293
dosyasının `SURUM` / `SURUM_TARIHI` değeriyle aynı. Aynı bilgisayarda ikinci uygulama penceresi açılmadı (tek sekme kilidi çalıştı).
Kayıt Durumu (bekleyen / inceleme) ve "gerçek işlem yapılmadı" teyidi henüz yazılmadı. C3 ve C5 (K-B) için karar bekleniyor.

**Ekran teyidi 2 (8 Aralık, kullanıcı):** K-A'nın üç cihazı: bekleyen 0, gerçek işlem yok, üçü de kullanılacak. K-B'nin iki cihazı
(C3, C5) için kullanıcı beyanı: "kaydında sorun yok, kullanmadı zaten" — cihazlar açılmadı, Kayıt Durumu ekrandan görülmedi.
C3'ün günlükteki son yazması 2026-12-07 15:21 (1.744.186).

**Ekran teyidi 3 ve kapı onayı (8 Aralık, kullanıcı):** "Üç cihazım 293'te; bekleyen ve inceleme sayıları 0. Muharrem'in iki cihazı
şimdilik kullanılmayacak. 197-kapi-293-uygula.sql dosyasını, belirtilen 49a97c94…97ab hash'iyle yalnız kapıyı 293'e yükseltmek için
onaylıyorum. Canlı test ve üretime dönüş dahil değil." Dosya `main`'den birebir verildi (sha256 yeniden hesaplandı). SQL'i kullanıcı
çalıştırır; sonuç §9'a yazılır. C3 / C5 kapıdan sonra eski sürümle yazamaz; açılınca 293'e geçer (cihazda kalan kayıt o zaman yeniden
denenir — tarayıcı verisi silinmedikçe).

**Kapı 293 önkoşulu:** kullanılacak her cihaz satırında ekran sürümü 1.744.293 ve 0 / 0; kullanılmayacak her EŞİK ALTI cihaz için
kullanıcının "devre dışı" kararı. Kimliksiz satırlar ayrıca konuşulur.

## 9. Kapı 293 sonucu (8 Aralık 2026)

- **Onay:** §8.1 "Ekran teyidi 3 ve kapı onayı". Dosya `197-kapi-293-uygula.sql` (sha256 `49a97c94…97ab`, `main`'den birebir); kullanıcı
  SQL Editor'de çalıştırdı; Claude canlıda hiçbir şey çalıştırmadı.
- **Sonuç:** dosyanın son satırı `tekil | 1.744.293` — kapı 1.744.283 → **1.744.293**. Dosyanın kendi denetimleri (196 güncel, kapı
  283) geçti; geçmeseydi istisna verip hiçbir şey değiştirmezdi. Bildirim satırı (bulut sürüm kaydı) kullanıcıdan alınmadı.
- **Etki:** 1.744.293 altı her istemci yazamaz (AT001). C3 / C5 (şimdilik kullanılmayacak) dahil. `site_talepleri` kapı dışında.
  198b artık satır 1'de FARKLI verir (283 bekler) — beklenen.
- **Geri dönüş:** kapı İNDİRİLMEZ; istemci geri dönüşü `surum.json` → 1.744.294 (294 > 293). İndirmek ayrı karar.
- **Durum:** canlı kabul testi (197 §6, YENİ test emri; test kaydı ayrı onay), üretime dönüş ve AÇIK-İ1 kabulü ONAYLI DEĞİL.

## 10. Canlı kabul testi — hazırlık (8 Aralık 2026)

- **Onay (kullanıcı):** "Yalnız TEST kartlarıyla canlı kabul testini onaylıyorum … Ürün, beden, miktar ve proses bilgilerini önce
  kesinleştirelim. Her aşamanın sonucunu görmeden sonrakine geçmeyelim. Gerçek üretime dönüş ve test kayıtlarının temizliği bu onaya
  dahil değil." Cihaz adı mesajda boş kaldı (sorulacak).
- **Kesinleştirme sorgusu:** `198d-test-kartlari-salt-okur.sql` (sha256 `9833a8a3cced4eaf9c2bf570ca5ae78caa870b74b386797276579d566439dea8`). Yalnız SELECT; adında "test" geçen kartları,
  reçetelerini, aktif varyantlarını ve mevcut emirlerini listeler; eski test hammaddesini (md5 ile, ham kimlik depoda yok) kendisi ya da
  reçetede geçerse işaretler. Yerelde geri alınan sahte kartlarla sınandı: eski hammadde ve onu reçetesinde taşıyan kart işaretlendi,
  ötekisi temiz geldi; işlem geri alındı (kart sayısı 0).
- **Aşama kuralı:** A0 → A1 → A2/A3 → (tur 2) her aşamada 197 sorgusu önce / sonra; sonuç görülmeden sonraki aşamaya geçilmez.
- **198d canlı sonucu (2026-12-08 08:52 UTC; kart kimlikleri maskeli):** adında "test" geçen 2 kart. (1) "Test Ürünü" (mamul) — proses
  ücreti anahtarları Kesim, Test; reçete 1 satır, hammaddesi "Test Hammaddesi" = **eski test hammaddesi → bu kartla test YAPILMAZ**
  (197 §6); tek aktif varyant "1010 - Beyaz · ölçüsüz". (2) "Test Hammaddesi" — eski test hammaddesinin kendisi, KULLANILMAZ. Bu
  kartlardan açılmış emir 0. Not: reçete satırında `hammaddeId` anahtarı yok (198d hammadde adını "kart bulunamadı" gösterdi; eşleşme
  md5 ile başka bir alandan geldi) — sonucu değiştirmez.
- **Sonuç:** canlıda koşulları sağlayan TEST kartı YOK. Seçenekler kullanıcıya soruldu (yeni TEST kartı açmak da canlı yazmadır).
- **Yerel doğrulama ve kararlar:** `198e-KABUL-TASLAK-YEREL.md` §a–g (ilk koşu 362 / 44; netleştirme 89 / 0) ve §h (kullanıcı kararları:
  44'ün daraltılmış sınıflaması; AÇIK-M1 personeldeki malzeme takibi ayrı açık iş; D-İ1 teslim geri alma iletisi ayrı düzeltme; canlı
  test taslağının son hâli — ücretsiz işçilik, K2 kapanış). Kart bazlı bakiye sorgusu `198f`. Canlıya yazma onayı YOK.
- **Günlük teyidi (kullanıcının yapıştırdığı satır, 08/12 14:18):** K-A, "Giriş yaptı", rol Yönetici, C2 (Chrome · bilgisayar), sürüm
  **1.744.293**, kimlik bulut. Ekran teyidine ek olarak C2'nin 293'ü günlükte de görüldü (198c yeniden çalıştırılırsa C2 "uygun" çıkmalı).

## 11. Canlı kabul testi — onay ve yürütme (8 Aralık 2026)

- **Onay (kullanıcı):** "198e §h'deki canlı kabul testini onaylıyorum: cihaz Chrome bilgisayar, renk …, proses …, personel …. Yeni TEST
  kartları, 10 m açılış stoğu, TEST müşteri carisi, sıfır fiyatlı TEST siparişi, test işlemleri ve K2 kapanışı dahil. Üretime dönüş ve
  kalan test kayıtlarının temizliği dahil değil." Tanımlar ayrı mesajla tamamlandı: renk **1010 - Beyaz**, proses **Kesim**, personel
  `<PERSONEL>` (Kesim prosesinde; ad maskeli). Cihaz C2 (Chrome · bilgisayar, K-A, 1.744.293).
- **Yürütme kuralı:** adım adım; her adımın sonucu (ekran iletisi + 197 / 198f) görülmeden sonrakine geçilmez. Fark olduğu gibi yazılır.

### 11.1 Canlı sonuçlar (8 Aralık 2026, UTC; cihaz C2, K-A)

Maskeler: emir `<TEST-EMİR-2>`, sipariş `<TEST-SİPARİŞ-2>`, 4 çiftlik atama ATAMA-4, 2 çiftlik atama ATAMA-2, personel `<PERSONEL>`,
kullanıcı K-A. Ham kimlikler depoda yok. Sorgular: 197 (`197-kabul-testi-salt-okur.sql`, emir no + `Kesim` konarak; yerel kopya
sha256 `5b627eca3d0f7690eb5593845c54eebc541fea822962e3a886ce7c0bf17f6cc1`, depoya konmadı çünkü emir no içerir) ve `198f`.

| Adım | Ekran / ileti | 197 | 198f | Planlama › Kesim |
|---|---|---|---|---|
| Ö | — | — | kart 0 | — |
| 1–4 | kartlar, MNL-261208001 +10, reçete Kesim 1 m (onaylı, ücret yok) | — | hammadde 10, mamul 40: 0 / 41: 0 | — |
| 5–7 | sipariş 3 / 3, emir 6, rezervasyon | aşama Planlandı | rez 6 / 0 | — |
| 8 İşi Ver 6 | — | ATAMA 6 verildi | — | — |
| 9 teslim 4 (T2) | — | aşama Kesim; ATAMA-4 teslimli + ATAMA-2 (2, ustada); ÜRT-261208001; rez 6 / 6 | hammadde 4; mamul 2 / 2; ÜRT-…001 hammadde −6 | Bekleyen 0 |
| 10 teslim 2 (A0) | — | Tamamlandı, stoğa true, sürüm 4; açık iş 0, teslim 6; ÜRT-…002 | hammadde **4**; mamul 3 / 3; ÜRT-…002 yalnız mamul (hammadde satırı yok) | Bekleyen 0 |
| 11 A1 ATAMA-2 teslimi geri al | ileti **görülmedi** | aşama Kesim, stoğa false, sürüm 5; adım verildi true / tamamlandı false; ATAMA-2 verildi true, teslim false; kalan 0, açık iş 2, teslim 4; ÜRT-…002 iptal; rez 6 / 6; günlükte geri alma satırı **yok** (sorgu emir no geçen satırları süzüyor; yazılmadı mı, metinde no mu yok — ayırt edilmedi) | hammadde 4; mamul 2 / 2; fiş 3 (iptal 1); hareket 6 (iptal 2) | Bekleyen 0; ayrıca açık iş satırı görünmedi |
| 12 A2 İş vermeyi iptal et › Vazgeç | onay penceresi (aşağıda); iş kartta duruyor | A1 ile **birebir aynı** (sürüm 5; defter / arşiv satırı yok) | (Vazgeç stoğa dokunmaz; alınmadı) | — |
| 13 A3 aynı › Evet | ileti görüntüsü alınamadı | adım verildi **false**; yalnız ATAMA-4; basit kalan **2**, açık iş 0, teslim 4; istek defteri 1 (`is_verme_iptal`, ATAMA-2, 2, K-A) ve silinen arşivi 1 (ATAMA-2, 2, verildi true, teslim false) **aynı saniye** 11:46:57; günlük 11:46:56 "İş verme iptal edildi: … Kesim · 2 adet · `<PERSONEL>` · sonuç tamam"; fiş ve rez A1 ile aynı; sürüm 6 | A1 ile **birebir aynı** (hammadde 4, mamul 2 / 2, fiş 3 / iptal 1, hareket 6 / iptal 2, rez 6 / 6) | Bekleyen **1 iş**: emir, 40: 1 · 41: 1, **2 çift**, "/ 6 · kısmi" (sunucu 2 = ekran 2) |
| K2-1 ATAMA-4 teslimi geri al | "\"Kesim\" için 4 adetlik teslim alma işlemi geri alındı — hammadde ve işçilik geri alındı · rezervasyon payları serbest bırakıldı" | ÜRT-…001 iptal; ATAMA-4 verildi true, teslim false; kalan 2, açık iş 4, teslim 0; rez tüketilen 0, açık 6; defter / arşiv yeni satır yok; sürüm 7 | hammadde **10**; mamul 0 / 0; ÜRT-…001 tüm satırları iptal (hammadde −6 dahil); fiş 3 (iptal 2); hareket 6 (iptal 5); rez 6 / 0 | — |
| K2-2 Üretimi sil › Evet, Sil | "Üretim siparişi silindi — bağlı satış kalemi yeniden planlanabilir" | (emir yok) | emir 0, rezervasyon 0; hammadde 10, mamul 0 / 0; sipariş kalemi 2 | — |
| K2-3 sipariş › Sil › Evet, Sil | onay: "Bu siparişin fiş girişi yok. Silmek istediğinize emin misiniz? (Çöp Kutusu'ndan geri alınabilir)" | — | sipariş kalemi 0; ÇÖP 1 (siparis · Satış `<TEST-SİPARİŞ-2>`); hammadde 10, mamul 0 / 0; fiş 3 (MNL geçerli, 2 ÜRT iptal) | — |

**A2 / A3 onay penceresi (metin; personel maskeli):** "İş vermeyi iptal etmek istediğinize emin misiniz? Personel: `<PERSONEL>` ·
Proses: Kesim · Miktar: 2 adet (40: 1, 41: 1) · Kaldırılacak malzeme kaydı: bu işe kayıtlı malzeme yok · Önceki kısmi teslimde stoktan
düşülmüş malzeme (Test Kabul 293 Hammadde · Standart) bu iptalle stoğa geri DÖNMEZ. · Stok ve cari değişmez. Atama silinir; 2 adet
yeniden dağıtılabilir."

**Kabul ölçütü (197 §6): A1 = A2 = A3 — TUTTU.** Hammadde 4, rezervasyon 6 / 6, mamul 2 / 2, ÜRT fişleri (001 geçerli, 002 iptal) üç
aşamada aynı. A3'te değişen yalnız atama (silindi, arşivde), adım bayrağı, kalan (2; Planlama ekranı da 2), istek defteri, arşiv ve
günlük. İstek defteri ile arşiv satırı aynı saniyede (tek işlemle uyumlu).

**K2 kapanış son bakiyesi (beklenenle aynı):** hammadde 10, mamul 0 / 0, rezervasyon 0, emir 0, sipariş kalemi 0, sipariş çöpte.

**Kalan test kayıtları (temizlik bu onaya dahil değil; ayrı karar):** "Test Kabul 293" ve "Test Kabul 293 Hammadde" kartları,
MNL-261208001 açılış fişi (geçerli, +10), iki iptal ÜRT fişi, TEST müşteri carisi, çöpteki sipariş, ATAMA-2 arşiv satırı, istek defteri
satırı, günlük satırları.

**Olduğu gibi kaydedilen notlar (kabul ölçütünü etkilemez):**
- **N1 (D-İ1 kanıtı):** K2-1 iletisi "hammadde ve işçilik geri alındı" dedi; hammadde gerçekten döndü (6 m) ama ücretsiz işçilikte geri
  alınacak işçilik yoktu. İleti, neyin geri alındığına bakmadan aynı metni gösteriyor. A1 iletisi görülmedi (yerel provada aynı metin).
- **N2:** A1'de (teslim geri alma) günlükte emir numaralı satır çıkmadı.
- **N3:** A3'ten sonra adım bayrağı verildiMi false oldu; K2-1'de ATAMA-4 teslimsiz açık iş (4) olarak döndüğü hâlde bayrak false kaldı.
  Yerel taslakta K2-1 için bu alanın beklentisi yazılmamıştı; kusur diye sınıflanmadı, açık not. Emir K2-2'de silindi. → yerel inceleme §11.2: işaret tanımlı davranış (tüm adet dağıtıldı); Proses özetindeki "Henüz verilmedi" gösterim eksikliği D-N3.
- **N4:** günlük satırı 11:46:56, sunucu satırları 11:46:57 (saniyeye yuvarlı gösterim; sıra çıkarılmadı).
- **N5 (AÇIK-M1 ile ilgili):** onay penceresi personeldeki 2 m'yi miktarıyla göstermiyor; ayrı açık iş olarak duruyor.

**Bu sonuç ne değildir:** üretime dönüş kararı değil; "canlı tamamlandı / tam güvenli" değil (B2 açık). Ayrı onay/karar bekleyenler:
üretime dönüş, AÇIK-İ1 kabulü, AÇIK-M1, D-İ1, G3, kalan test kayıtlarının temizliği. Ambalaj (#93) bekliyor.

### 11.2 N3 yerel incelemesi (8 Aralık 2026; canlıya dokunulmadı)

Kullanıcı: "N3'ün etkisini yalnız yerelde, açık atama varken yeniden iş verme ve Proses Planlama üzerinden incele; yeni tam test
kampanyası açma." Betik `test/inceleme/claude-198g-n3.js`, sonuç `test/inceleme/I3-sonuc-198g-n3.txt` (198e provasının A3 anlık
görüntüsünden; 293 + 196, ücretsiz; yerelde proses adı "Üretim"). Beklentiler koşudan önce yazıldı.

**Koddaki anlam:** adımın `verildiMi` işareti "bu adımın TÜM adedi dağıtıldı" demektir, "ustada açık iş var" değil. 080 İşi Ver
`verildiMi: hepsiDagitildi`; 100 açıklaması "Adımın kendisi, TÜM adet dağıtılana kadar `verildiMi:false` kalır". Canlıda K2-1'de 6'nın
4'ü dağıtılmış, 2'si kalan → false, tanıma uygun. Açık iş atama satırında (`verildi_mi` true, teslimsiz) ayrıca durur.

| Durum | adım verildiMi | kalan / açık iş | Proses Planlama | İşi Ver formu | Üretim › Proses özeti |
|---|---|---|---|---|---|
| S0 A3 hâli | false | 2 / 0 | kalan 2 · açık iş 0 | var, 40 kalan 1 · 41 kalan 1 | Verildi 0 · Henüz verilmedi 1 |
| S1 canlı K2-1 hâli (4 teslim geri alındı) | false | 2 / **4** | kalan 2 · açık iş **4** | var, 40 kalan 1 · 41 kalan 1 | Verildi 0 · Henüz verilmedi 1 |
| S2 kalan 2 yeniden verildi | **true** | 0 / 6 | listede yok (kalan 0) | **yok** | Verildi **1** · Henüz verilmedi 0 |

Sonuç: 22 geçti · 2 kaldı. Kalan ikisi `form` alanında biçim farkı (beklenti metni "40 (kalan 1)" diye parantezli yazılmıştı, ekran
"40 kalan 1"; değer aynı). Beklenti değiştirilmedi. İlk koşuda Proses özeti okuyucusu kartı bulamadı (ölçüm aracı); düzeltilip yeniden
koşuldu, ikisi de dosyada.

**Etki değerlendirmesi:**
- **Yeniden iş verme etkilenmiyor.** İşi Ver formu kalanı atamalardan hesaplar (075 `adimBedenDurumu`), işarete bakmaz. Açık 4 çift
  varken yalnız kalan 2'yi (1 / 1) sundu. Verilince işaret true oldu, form kapandı. Fazla dağıtım yolu görülmedi.
- **Proses Planlama etkilenmiyor.** Kalanı ve açık işi atamalardan hesaplar (274 `prosesAdimKalani`). S1'de "kalan 2 · açık iş 4"
  doğru. Canlı A3 ekranı da (Bekleyen 1 iş, 2 çift) bununla aynı.
- **Tek görünür etki:** Üretim › Proses özeti (300) işarete bakar. Kısmen dağıtılmış emri "Henüz verilmedi" sayar, ustada 4 çift olsa
  bile. Bu, iptale özgü değil; her kısmi dağıtımda aynı (tanım gereği). Sayım sipariş adedi düzeyinde, adet doğru. Önem: düşük
  (gösterim). Değişiklik önerilmedi.
- **Öteki okuyucular:** 100 / 310 "sonraki adımlar başlamamış" denetimi işaretle birlikte atamaları da sayar (açık atama varken geri
  almayı yine engeller). 080 ara proses onarımı işareti yalnız tüm adet dağıtılmışsa kurar. İkisi de tanımla tutarlı.
- **Sonuç:** işaretin false olması tanımlı davranış. 196'nın iptali işareti doğru düşürüyor: 2 çift kalana dönüyor, fazla iş dağıtımı
  görülmedi.
- **Kullanıcı sınıflaması (8 Aralık):** "Henüz verilmedi" özeti kısmen dağıtılmış işi yanlış anlatıyor. Bu **D-N3**: düşük önemde gösterim
  eksikliği, açık madde. Düzeltilmedi; yeni geliştirme başlatılmadı.

## 12. Kapanış raporu ve kullanım sınırları (8 Aralık 2026)

**Kapanan:** I3 düzeltmesinin (293 + 196) canlı kabulü. İş verme iptali tek işlemde yapılıyor; hammaddeye, rezervasyona, mamule ve fişlere
dokunmuyor; kalan ekranda doğru görünüyor (§11.1). N3'te fazla iş dağıtımı görülmedi (§11.2).

**Kapanmayan (I3'ün kapanması bunları kabul etmek anlamına gelmez):**
- **AÇIK-M1:** personeldeki malzeme miktarı, iadesi ve yeniden işe verilmesi uygulamada izlenemiyor.
- **B2:** fiş türüne göre sunucu yetkisi açık. Güvenilir kullanıcılar olması yetki açığını ortadan kaldırmaz.
- **D-İ1:** teslim geri alma iletisi, neyin geri alındığına bakmadan "hammadde ve işçilik geri alındı" diyor.
- **D-N3:** Üretim › Proses özetinde kısmen dağıtılmış iş "Henüz verilmedi" sayılıyor (düşük, gösterim).
- **AÇIK-İ1** (kabul kararı bekliyor), **G3**, **N2**, test kayıtlarının temizliği, §8 / 197 §8 sınırları, ambalaj (#93).

**Kullanım sınırları (kullanıcı önerisi, 8 Aralık; üretime dönüş kararı DEĞİL):**
1. **Cihazlar:** sınırlı kullanıma dönüş değerlendirilebilir, yalnız kontrol edilmiş 293 cihazlarıyla (§8.1: C1, C2, C4). C3 / C5
   kullanılmadan önce sürüm ve Kayıt Durumu ayrıca bakılır.
2. **Personeldeki malzeme:** AÇIK-M1 tamamlanana kadar ayrı bir miktar / iade defteri tutulur. Uygulama bu konuda tek kayıt kaynağı
   sayılmaz.
3. **Yetki:** dar yetkili kullanıcılar, B2 tamamlanmadan açılmaz.
4. **İlk gerçek işlemler:** stok ve cari sonuçları kontrol edilir. Yanıltıcı iletilere (D-İ1) dayanarak kayıt yeniden girilmez; önce
   stok / fiş / cari ekranından ne olduğu doğrulanır.

**Karar:** üretime dönüş kullanıcının açık kararıdır; bu rapor onu vermez. Yeni geliştirme başlatılmadı (AÇIK-M1, B2, D-İ1, D-N3 ayrı iş).

### 12.1 Sınırlı kullanıma dönüş onayı (8 Aralık 2026)

- **Onay (kullanıcı, aynen):** "Rapordaki koşulları uygulayarak, kontrol edilmiş 293 cihazlarıyla sınırlı kullanıma dönüşü onaylıyorum.
  Diğer açık eksikler kabul edilmiş sayılmasın."
- **Kapsam:** kontrol edilmiş 293 cihazları (§8.1: C1, C2, C4), §12'deki dört koşul altında: personeldeki malzeme için ayrı miktar / iade
  defteri, B2 bitmeden dar yetkili kullanıcı yok, ilk gerçek işlemlerde stok / cari kontrolü, yanıltıcı iletiye dayanıp yeniden kayıt yok.
- **Kapsam dışı (ayrı onay):** C3 / C5'in kullanımı (önce sürüm + Kayıt Durumu kontrolü), dar yetkili kullanıcı açmak, yeni geliştirme
  (AÇIK-M1, B2, D-İ1, D-N3), canlı SQL, test kayıtlarının temizliği.
- **Kabul edilmeyenler:** AÇIK-M1, B2, D-İ1, D-N3, AÇIK-İ1, G3, N2 açık kalıyor. Bu onay onları kabul etmek değildir.
- Claude canlıda hiçbir işlem yapmadı; bu onay yalnız kayda geçirildi.

