# 245 — Onay gerektiren adımların uygulama planı: gerçek Supabase, yeni proje, silme, yayın (17 Aralık 2026)

Kullanıcı (17 Aralık): "Yerel işler için tekrar onay bekleme; gerçek Supabase, yeni proje, silme ve yayın adımlarını somut uygulama planıyla
ayrıca sun." Bu belge YALNIZ PLANDIR: hiçbir adım uygulanmadı. Claude canlıya / Supabase'e bağlanmaz, SQL çalıştırmaz, parola / gizli anahtar
görmez; her adımı kullanıcı çalıştırır ya da açıkça onaylar. Sıfırlama ilkeleri ve tablo listesi 241 §8'de (burada tekrarlanmaz). K-T kararları
(K-T2 (a) yeni proje önerisi dahil) yeniden onaya açılmaz; aşağıdaki "onay" her adımın kendisini yürütme iznidir.

## 0. Önkoşullar (yerelde; bu belgenin adımlarından ÖNCE)

| No | Önkoşul | Durum (17 Aralık) |
|---|---|---|
| Ö-1 | Bitiş planı (241 §10.7) yerel maddeleri bitmiş; son tek temiz kurulum + kabul koşuları temiz | **yürütüldü, bitmedi** (241 §10.8, 17 Aralık 8. tur): ölçümler yapıldı; açık kalanlar (7b-3, dilim 6 iz, fiyatsız yeni kalem / planlama ekranı, a4de S düzeneği, A/B/C/D ataması) ve karar listesi §10.8.10. Tam istemci senaryo koşusu (`kosu.sh`) bu dalda yeniden koşulmadı (kullanıcı: tam regresyon açılmasın) — yayın (D1) öncesi zorunlu |
| Ö-2 | Kullanıcı kabulleri: A5 dar kapsam (verildi), dilim 8 (kullanıcının), E-1 satış düzeltmesi (verildi, 17 Aralık) ve kapanış ölçümleri | E-1 kapanış ölçümleri yerelde temiz |
| Ö-3 | `kur.sh`'ın gerçek Supabase kipi: §0 "Supabase taklidi" gerçek projede ÇALIŞTIRILMAZ (taklidin `auth.jwt()` tanımı gerçek işlevi ezerdi) | **yerelde YAPILDI (17 Aralık, 8. tur):** `KUR_KIP=supabase` — veritabanı oluşturulmaz, eski canlı kimliği adlarda → bağlanmadan DUR, hedef public'te tablo / görünüm varsa DUR, `KUR` onayı (stdin), §0 yerine yalnız okuyan rol / auth denetimi. `test/temiz-kurulum/e3-kur-kip.sh` 16/0 (altı ret + taklitli boş hedefe tam kurulum; auth işlevleri değişmedi; özet ve parmak izi yerel kiple birebir). Gerçek Supabase'de **ölçülmedi** (A2) |
| Ö-4 | Edge Function'lar ve `pg_cron` işlerinin yeni projeye kurulum listesi (gün sonu, e-posta, kullanıcı, kur, site bildirimi) | listesi 241 §8.5'te; kurulum betiği yok |
| Ö-5 | O-4 için eski projeyi yazmaya kapatma betiği | **yerelde YAPILDI (17 Aralık, 8. tur):** `stok-v2/temiz-kurulum/eski-proje-yazma-kapat.sql` (+ `-geri-al.sql`): tek işlem; kapı `99999.0.0`, önceki değer tek satırlık `eski_proje_kapi_yedek`'e; ikinci çalıştırma DURUR; kapının kapsamadığı yazılabilir tablolar raporlanır (kapatılmaz). `test/temiz-kurulum/o4-eski-kapat.sh` **11/0** (canlı yapısındaki `den210y_m7g` kopyası): önce eski istemci yazar → sonra eski ve yeni sürüm başlığı AT001, satır yok; okuma açık; SQL Editor yazması geçer (bilerek); geri al sonrası yeniden yazar. **Sınır:** yerelde `urun_renk_gorselleri` kapı dışında (oturumlu rol yazabiliyor) — canlıdaki liste O-4 raporundan okunur, karar o adımda; service_role (Edge Function / cron) kapıdan geçer, gün sonu vb. ayrıca durdurulur |
| Ö-6 | Yedek → geri yükleme provası (241 §8.2-3) | **yerelde yapıldı (17 Aralık):** `dokum-al.sh` → `prova-geri-yukle.sh` taklitli boş hedefe, envanter AYNI 64/64; `25-canli-tam-yapi` yerelde koşulamaz (storage şeması yok) |

## A. Deneme Supabase projesi (E-2 / B-13) — onay A1…A4

> **18 Aralık:** Bu bölüm 1.744.959 paketi (`42d8725b`) için `248-PILOT-SUPABASE-KURULUM-PLANI.md` ile somutlaştırıldı; pilot adımları ve doğrulamaları orada.

Amaç: yerelde taklitle ölçülen Realtime, eski istemci dışlama (sürüm kapısı, Z-2 / Z-4) ve kurulum sırasının GERÇEK Supabase'de ölçümü.
Gerçek firma verisi girmez.

| Adım | Kim / ne | Doğrulama | Geri dönüş |
|---|---|---|---|
| A1 yeni deneme projesi | Kullanıcı Supabase panelinde açar (ad örn. `atolye-deneme`; bölge mevcut projeyle aynı). Publishable anahtar ve proje adresi Claude'a verilebilir; **secret anahtar ve DB parolası verilmez** | proje boş (salt okur envanter `25-canli-tam-yapi-salt-okur.sql` → yalnız Supabase nesneleri) | proje silinir (kullanıcı) — veri yok |
| A2 kurulum zinciri | Kullanıcı kendi makinesinde: `YONETICI_EPOSTA=<deneme yöneticisi> KUR_KIP=supabase PGHOST=<proje> PGUSER=<proje kullanıcısı> stok-v2/temiz-kurulum/kur.sh postgres` — betik hedefin boş olduğunu doğrular ve `KUR` yazılmasını ister; parola psql'e (betiğe değil) girilir. Sıra kur.sh §1 → §5 (temel taban, canlı paketleri, M7-0a, M1–M4-5b, gizlilik, M5, M8, D-7, 208 eşdeğeri, M9, sıkılaştırma, temel şema, ilk Yönetici / D1 / sürüm kapısı / gizlilik bayrakları) | kur.sh'ın kendi her-adım denetimi + §6 özeti; ardından `sema-kaynak.py` eşdeğeri salt okur karşılaştırma (yerel `tk_son` ile sütun / kısıt farkı 0) | A1 projesi silinir ve yeniden açılır (geri al betikleri yerine) |
| A3 Edge Function + gizli değerler | Kullanıcı paneldan: gün sonu (`supabase-gun-sonu-fonksiyonu.ts`, yap.sh üretir), e-posta, kullanıcı, kur. Gizli değerler panelde girilir | işlev çağrısı panel günlüğünde 200; gün sonu çıktısı deneme verisiyle | işlev silinir |
| A4 ölçüm | Deneme istemcisi (`firmalar.json`'a geçici deneme firma kodu — `firma-ekle.js`; YALNIZ ayrı dal / önizleme, main'e değil) ile: oturum, Realtime aboneliği (iki cihaz), eski sürüm istemcinin yazmasının kapıdan dönmesi (AT001), dar yetki örnekleri, e1-ekran zincirinin elle tekrarı | ölçüm tutanağı (241 §10.6 E-2 satırına) | deneme firma kodu çıkarılır |

## B. Canlı geçiş — yeni proje (K-T2 (a)) — onay O-1…O-6 (241 §8.8 sırası)

| Adım | İş | Doğrulama | Geri dönüş |
|---|---|---|---|
| O-1 yedek | Gece yedeği son koşusu + elle koşu; klasör `AtolyeYedek` DIŞINA kopya (saklama kuralı); storage dosyaları ayrıca indirilir; `stok-v2/yedek/prova-geri-yukle.sh` ile geri yükleme provası | prova envanter eşitliği | — (yazma yok) |
| O-2 salt okur envanter | `25-canli-tam-yapi-salt-okur.sql`, `8-yedek-envanter-salt-okur.sql` canlıda (kullanıcı) | §8.4 listesiyle karşılaştırma; listede olmayan veri taşıyan tablo → karar | — |
| O-3 yeni üretim projesi + kurulum | A1–A3'ün aynısı (deneme yerine üretim projesi); ilk Yönetici; Tanımlar girişi (Z-6; açılış stoğu kararı E-8) | A2 doğrulaması + ilk giriş | proje kullanılmadan silinebilir |
| O-4 eski projeyi yazmaya kapatma | Kullanıcı eski projenin SQL Editor'ünde `eski-proje-yazma-kapat.sql` (Ö-5) — kapı `99999.0.0`, okuma açık; rapordaki kapsanmayan tablolar için karar (hak kapatma ya da kabul); eski projedeki `pg_cron` / Edge Function işleri ayrıca durdurulur | eski istemciyle deneme yazması AT001; rapor çıktısı tutanağa | `eski-proje-yazma-kapat-geri-al.sql` (önceki kapı değeri geri) |
| O-5 istemci yayını | §D | §D | §D |
| O-6 eski projenin silinmesi | EN SON, ayrı onay; en az bir doğrulanmış yedek klasör dışında; geçişten sonra kararlaştırılan bekleme süresi | — | **geri dönüş yok** (yalnız yedekten yeni projeye yükleme) |

K-T2 (b) (mevcut projede sıfırlama) yedek yoldur: 241 §8.4 tablosuyla yeni sıfırlama işlevi yazılır, önce yerel provada sınanır; seçilirse
O-3 yerine gelir ve silme içerir (ayrı onay).

## C. Silme adımları (hepsi ayrı onay; hiçbiri şimdi yapılmaz)

| Silme | Nerede | Önkoşul |
|---|---|---|
| Eski Supabase projesi | B O-6 | doğrulanmış yedek (O-1), bekleme süresi |
| Deneme projesi | A sonrası | ölçüm tutanağı yazıldı |
| (yalnız K-T2 (b)) canlı tablo boşaltma | sıfırlama işlevi, SQL Editor, `'SIFIRLA'` onayı | O-1, O-2, yerel prova |
| Yerel sınama tabanları (`tk_*`) | bu makine | kullanıcı isteği (yalnız Claude'un kurduğu tabanlar; şablonlar `den*`, `codex_*` dokunulmaz) |

## D. Yayın (O-5) — onay D1…D3

| Adım | İş | Doğrulama | Geri dönüş |
|---|---|---|---|
| D1 birleştirme | `claude/model2-yerel` → ayrı yayın dalı → PR → `main` (kullanıcı birleştirir). Yayın HTML'i (`atolye-erp-vX.Y.Z.html`) commit'lenir; `yap.sh` eski HTML silmeleri gözden geçirilir | PR farkı; `./yap.sh` + `./test/kosu.sh` (istemci senaryoları — bu dalda en son ne zaman koşulduğu PR'da yazılır) | PR geri alınır |
| D2 `surum.json` | `{"surum":"X.Y.Z","url":"atolye-erp-vX.Y.Z.html","not":"<SURUM_NOTU>"}` | GitHub Pages 1–2 dk; başlatıcı yeni sürüme gider | önceki `surum.json` geri yazılır (önceki HTML depoda son 3 arasında) |
| D3 sürüm kapısı | Yeni projede kur.sh zaten `min_istemci_surum = SURUM` yazar; eski projede O-4 | eski istemci yazamaz (AT001) | kapı eski değere |

## E. Bu planın bilerek dışında bıraktıkları

- Resmî e-fatura / e-arşiv entegrasyonu (kapsam dışı; dış servise veri gitmez — 7a).
- Canlı veriden yeni projeye veri TAŞIMA: K-T kararları temiz başlangıç; açılış stoğu / cari açılış bakiyesi kararı E-8'de.
- Ölçülmeyenler: gerçek Supabase'de rol / RLS / Realtime davranışı (A4'e kadar), Edge Function çalışma süreleri, storage politikası.
