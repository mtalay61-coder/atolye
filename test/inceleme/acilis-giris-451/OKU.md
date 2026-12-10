# Açılış giriş kapısı — 1.744.451 (aday) / 1.744.452 (geri dönüş = 370 kodu)

Dal `claude/acilis-giris-kapisi`, main `3d63b45` (370) üstüne. YEREL: main'e birleştirme, yayın (`surum.json`), canlı SQL ve
sürüm kapısı değişikliği YOK. Sunucu paketi gerekmez.

## İstek

Kullanıcı (10 Aralık): "uygulama ilk açılışta menüler gözüküyor sonra giriş ekranı çıkıyor … ilk giriş ekranı olsun, şifre istemeyecekse
direk açılsın yoksa şifre ekranı gelsin". Ardından: "Giriş gerekliliği ve oturum doğrulanana kadar yalnız Yükleniyor göster. Bu sırada
menüler, korumalı veriler ve otomatik yazmalar başlamasın. Giriş gerekmeyen ve demo firma davranışı korunsun. Yavaş bağlantı, bağlantı
hatası ve kayıtlı oturum durumlarını önce/sonra ölç."

## Neden oluyordu (koddan)

- Yükleme sürerken (`loading`) ana düzen çiziliyordu: üst menü + içerikte "Yükleniyor…". Giriş ekranı yalnız `!loading` iken geliyordu.
- Giriş gerekip gerekmediği tanımlarda (`girisAktifMi`); ilk çizimde varsayılan tanımlar (false) ve girişsiz çalışmanın sahte
  "Test Kullanıcısı" (`test-modu`) vardı.
- Kayıtlı oturum efektte, bir çizim SONRA geri yükleniyordu → giriş ekranı bir an görünüp kayboluyordu.
- Site talebi yoklaması (`useSiteBildirimleri`: `site_talepleri` + `rpc/site_kayit_listesi`) App açılır açılmaz başlıyordu.
- 030 yazma kapısı yükleme sürerken ("bilinmiyor") kayıtlı bulut jetonu varsa yazmayı açıyordu — uygulama birazdan şifre soracak olsa da.

## Değişiklik (src)

- `100-app.jsx` **giriş kapısı** `girisKarariBekliyor` → yalnız `[data-acilis-kapisi]` "Yükleniyor…" (menü, modül, demo şeridi yok):
  yükleme sürüyor; giriş açık firmada kullanıcı listesi var ve (a) `test-modu` henüz kalkmadı, (b) kayıtlı oturum henüz denetlenmedi
  (`oturumDenetlendi` — yeni state; geçerli kayıtta kullanıcıyla aynı çizimde true), (c) bulut ön girişi eşleşme bekliyor; girişsiz
  firmada sahte oturum henüz kurulmadı. Bulut giriş ekranı, ilk kurulum (liste boş), depolama hatası dokunulmadı. Çevrimdışı kilit kapı
  ekranında da çizilir.
- `266-site-erisim.jsx` `useSiteBildirimleri(…, etkin)`; App `etkin = !loading && !bulutGirisGerekli && (!girisAktifMi || girisYapildi)`.
- `030-supabase.jsx` `yazmaOturumuAcikMi`: açılış giriş gerektiğini bildirdiyse (`_girisAktifIpucu === true`) "bilinmiyor"da jeton
  yazmayı AÇMAZ. Engellenen yazma her zamanki gibi bekleyen kayıt defterine düşer, oturum doğrulanınca gönderilir. Girişsiz firma (ipucu
  false) ve tanımlar okunmadan önceki yazma (ipucu null) değişmedi. Bu bir SIKILAŞTIRMA; çevrimdışı kilit ve yazma katmanı korumaları
  gevşetilmedi.

## Ölçüm (`olcum-acilis.js`, sahte sunucu; `ozet-370/451/452.txt`, ham `olcum-*.json`)

Sayfa içinde her DOM değişiminde ekran imzası ve her REST / Auth isteği (yöntem, tablo, o anki ekran) kaydedilir. Test paketleriyle
koşuldu (`test.html` — yayın HTML'i kütüphaneleri esm.sh'tan yüklediği için bu ortamda açılmaz): 370 = main, 451 = bu dal, 452 = g452
çalışma ağacı (main + yalnız sürüm alanları). "Karar" = giriş / bulut giriş / kilit ya da uygulama (menü, Yükleniyor'suz) ilk çizildiği an.

| Durum | 370 (önce) | 451 (sonra) |
|---|---|---|
| A giriş gerekli, oturum yok | menü+Yükleniyor 3,3 sn → giriş; `site_kayit_listesi` girişten ÖNCE | Yükleniyor → giriş; girişten önce yazma/yoklama YOK; giriş sonrası tanım göçü + yoklama gider |
| B1 kayıtlı oturum (geçerli) | menü → **giriş ekranı ~0,11 sn** → uygulama; `tanimlar` POST karardan önce | Yükleniyor → doğrudan uygulama; `tanimlar` POST uygulama açıldıktan SONRA |
| B2 oturum süresi dolmuş (13 sa, jeton var) | menü → giriş; **`tanimlar` POST girişten ÖNCE** | Yükleniyor → giriş; yazma 0 |
| C giriş gerekmez | menü+Yükleniyor → uygulama | Yükleniyor → uygulama (açılış göçü yükleme sırasında gider — DEĞİŞMEDİ) |
| D demo firma | menü+Yükleniyor+demo ~0,17 sn → uygulama | Yükleniyor ~0,19 sn → uygulama + demo şeridi; ağ 0 |
| E1 yavaş (her GET +1,5 sn), oturum yok | menü ~18 sn → giriş | Yükleniyor ~18 sn → giriş; yazma 0 |
| E2 yavaş, kayıtlı oturum | menü ~18 sn → giriş an → uygulama; `tanimlar` POST karardan önce | Yükleniyor → uygulama; yazmalar sonra |
| E3 yavaş, giriş gerekmez | menü ~18 sn → uygulama | Yükleniyor ~18 sn → uygulama |
| F1 bağlantı hatası, oturum yok | menü → kilit+menü → giriş | Yükleniyor → kilit (kapı ekranında) → giriş; yazma 0 |
| F2 bağlantı hatası, kayıtlı oturum | menü → kilit+menü → **giriş an** → kilit+menü; `urunler`/`cariler` POST karardan önce | Yükleniyor → kilit → kilit+uygulama; yazmalar oturum geri yüklendikten SONRA |
| F3 bağlantı hatası, giriş gerekmez | menü → kilit+menü | Yükleniyor → kilit+menü (açılış yazma denemeleri yükleme sırasında — DEĞİŞMEDİ) |
| G yetki reddi (401) → bulut giriş | menü → bulut giriş; yoklama önce | Yükleniyor → bulut giriş; yoklama YOK |

Her 451 durumunda: karardan önce menü 0, giriş ekranından önce uygulama 0, sayfa hatası 0. 452 = 370 (zamanlar hariç; F1'de ikinci site
isteğinin kilit ile giriş ekranı arasındaki birkaç ms'ye düşmesi yarış farkı, davranış aynı).

## Değişmeyenler ve sınırlar (açıkça)

- **Açılış okuması**: 090 yükleme bütün tabloları (≈30 GET) giriş kararından ÖNCE okumaya devam ediyor — giriş gerektiği ve kullanıcı
  listesi aynı okumayla (tanımlar) öğreniliyor. Veriler ekrana çizilmiyor (kapı), ama bellekte. Sunucuda gerçek koruma RLS 2. aşamadır
  (anon okuma reddedilir → G: bulut giriş ekranı, veri gelmez). Okumayı ikiye bölmek (önce yalnız tanımlar, girişten sonra geri kalanı)
  ayrı ve daha büyük bir değişiklik; bu sürümde YAPILMADI — istenirse ayrıca planlanır.
- Giriş gerekmeyen firmada açılış göçü yazmaları yükleme sırasında gider (önceki gibi; kapı yalnız giriş gereken firmada sıkılaştı).
- Bağlantı hatası + giriş gerekli + oturum yok (F1): giriş ekranı çevrimdışı kilidin yerini alıyor (370'te de böyle). Giriş bulut
  kimliği gerektirdiği için çevrimdışı girilemez; kayıt girişi zaten yok. Bu sürümde değiştirilmedi.
- "Yükleniyor" simgesi dönmüyor (projede `spin` animasyonu tanımlı değil; eski yükleme ekranıyla aynı).

## Sürüm / geri dönüş (167 otuz ikinci düzen)

- 451 aday, 452 geri dönüş (370 kodu). `atolye-erp-v1.744.451.html` sha256 `1cd40679…aec`, `atolye-erp-v1.744.452.html` sha256
  `e759b743…afe`; 452'nin 370'ten farkı yalnız `<title>`, `SURUM`, `SURUM_TARIHI`, `SURUM_NOTU`, hata ekranı sürümü ve yeni
  `SURUM_GECMISI` kaydı (`fark-370-452.diff`). Ambalaj 453 / 454, derin 455–466 (derlenmedi).
- **BİRLEŞİK 435 (PR #423) ÖNCE YAYINLANIRSA:** bu iş 435'in kaynağı üstüne alınır ve o gün görülen en yüksek numaradan büyük YENİ
  numarayla yeniden derlenir; 451 / 452 HTML'leri kullanılamaz (451 435'i içermez, 452 = 370 kodu). Tersine bu iş önce yayınlanırsa
  birleşik aday 451'in üstüne alınıp yeniden numaralanır.

## Denetimler ve tam koşu

- `./yap.sh` 451 ve 452 (g452) temiz (`yap-451.txt`, `yap-452.txt`); yap.sh'ın sildiği commit'li HTML'ler geri alındı.
- `test/birim-surum-sirasi.js`: 0 kaldı (otuz ikinci düzen: 451 / 452, ambalaj 453 / 454, derin 455–466, terk 372–450).
- Tam koşu (`KOSU_IS=6 ./test/kosu.sh`, 451 kaynağı): **ilk koşuda temiz** — 285 senaryo AYNI, birim testlerinde ✗ yok; tekil tekrar
  gerekmedi (`kosu-451.txt`). Hiçbir `altin-*.txt` değiştirilmedi.
