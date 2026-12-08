# 186 (B2-a fiş türü yetkisi) — CANLI KURULUM PAKETİ

8 Aralık 2026. Dal `claude/186-kurulum-dogrulama` (main `6567457` = #406 birleştirmesi üstünde). **main'e dokunulmadı.**
Bu paket yalnız **186** kurulumu içindir; canlıda henüz HİÇBİR ŞEY çalıştırılmadı. Kurulum ayrı, açık onayla yapılır.

## 1. Sabit dosyalar (sha256)

| Dosya | Görev | sha256 |
|---|---|---|
| `186-b2-fis-tur-yetkisi-uygula.sql` | kurulum (main 6567457) | `006bc36fdef6170bdbe0749aba433cea4737360fd88bcfd5cc4b1c7f09fe0cb5` |
| `186-b2-fis-tur-yetkisi-geri-al.sql` | geri dönüş (main 6567457) | `e712f49860fd036a6653bcebcb64a41338295d80d439f7f6bff397dacb8050c6` |
| `186-b2-fis-tur-yetkisi-salt-okur.sql` | etki sorgusu (main 6567457; canlıda çalıştırıldı) | `51ff2bb3b1bef4b93cc2bac46fb6de56b3b7f01c662fecef7a4fb6f2cd0c9f37` |
| `186-b2-dogrula-kurulum-salt-okur.sql` | kurulum doğrulaması (YENİ, bu dal) | `9c84f231247b21e32e4eacbe4a5b8811ac24c4d166e2851411b17c290ba850d0` |
| `186-b2-dogrula-yonetici-salt-okur.sql` | Yönetici yetki kararı (YENİ, bu dal) | `8ecf129d1b064c4760ffaff0b993e5bbcac9b9ec3eeb587bccba376eec34df7e` |
| `190-bakim-penceresi-yazma-denetimi-salt-okur.sql` | pencere yazma denetimi (main) | `a36e743b7d31d9a81764362700a8290b30c45bb8bd62018505a0d3cbecc82ed2` |

Kurulan işlevin gövde parmak izi: md5 `45338431c58e5a5ee1a74daec66f0212`, uzunluk 4042 (CRLF ile yapıştırılırsa
`c5db3b7d6f177f0138b7d0fa3a5ac463` — mantık aynı ama doğrulamadan geçmiş SAYILMAZ, birlikte bakılır).

## 2. 186 ne yapar / ne yapmaz

- **Geçmiş iş kayıtlarına dokunmaz** (UPDATE/DELETE yok). Ama veritabanına **işlev (`public.b2_fis_tur_yetki`) ve tetikleyici
  (`car_hareket` BEFORE INSERT ROW) kurar**; kurulumdan sonraki her yeni cari hareketi bu kuraldan geçer. "Hiçbir şey yazmaz" denmez.
- Yetki kararı `public.yetki_var_mi` işlevine devredilir; işlev gövdesinde "Yönetici" kelimesi aranmaz (doğrulama bunu yapmaz).
- Yerel 190 sınamasında kurulumun kendisi hiçbir public tabloda FARK üretmedi (51 TAMAM / 0 FARK).

## 3. Etki değerlendirmesi (canlı sonuçlar, kullanıcıdan)

- Hesaplar: 3, üçü de **Yönetici**. Ön denetim: `tetik 0 | islev 0` (kurulu değil).
- Etki Q1: satır yok. Etki Q2: Alış bağsız 1 (07.12) → "Yönetici — etkilenmez"; Satış geçerli bağlı 1 (03.12) → "muaf — etkilenmez".
- Sonuç: bugünkü kullanıcılar için işlem kaybı beklenmiyor. Bu, beklenen etkiyi azaltır; **kurulum doğrulamasının gereğini
  kaldırmaz.**

## 4. Doğrulama sorgularının yerel sınaması

`test/inceleme/claude-186-dogrula-sinama.sh` (şablon `b2c_sablon`, canlıya hizalı; 196 ile gelen `uis_istek` dahil) →
`claude-186-dogrula-sinama-sonuc.txt`: **17 PASS / 0 FAIL**.

- Kurulum sorgusu: doğru kurulumda beklenen satır; ikinci kez uygulamada aynı; tetik kapalı / gövde değişmiş / tetik başka işleve
  bağlı / AFTER INSERT / istemciye açık işlev — beşi de yakalandı; geri al sonrası ve hiç kurulmamışta `0 | 0`.
- Yönetici sorgusu: e-postalı ve e-postasız Yönetici `t | t`; yalnız stok `f | f`; fişler yetkili `t | t`; kayıtsız kimlik `f | f`;
  sorgudan sonra oturumda kimlik izi kalmıyor.
- 190: başlangıç → 186 kurulumu → bitiş: FARK 0; `uis_istek` TAMAM; ÖLÇÜLEMEDİ yalnız satır 53 (yerelde storage yok) ve 61 (test
  siparişi); pozitif denetim: araya tek cari düzenlemesi girince `cariler` FARK.
- Geçersiz koşular ayrı tutuldu: `GECERSIZ-…-1-pg-kapali.txt` (yerel PostgreSQL kapalı; ön denetim eklendi),
  `GECERSIZ-…-2-olcum-hatasi.txt` (psql -f/-c son satır ölçüm hatası; sorguda hata yok).

**İki ayrım (raporda korunur):**
1. **Yönetici sorgusu veritabanındaki yetki KARARINI (`yetki_var_mi`) sınar. Gerçek uygulama oturumu ve uçtan uca fiş işlemi testi
   DEĞİLDİR.** Uygulamadaki ilk gerçek Alış/Satış kaydı (adım 9) ayrı bir gözlemdir; test kaydı açılmaz.
2. **190'da satır 61 "test siparişi bulunamadı" (ÖLÇÜLEMEDİ) bu kurulum penceresinde beklenen istisnadır. Canlıdaki Storage
   kontrolü (satır 53) ise SONUÇ VERMELİDİR; açıklanmayan herhangi bir FARK veya ÖLÇÜLEMEDİ geçilmiş sayılmaz.**

## 5. Kurulum sırası (hepsi Supabase SQL Editor'da, kullanıcı çalıştırır)

Gün sonu gönderim saatine denk getirilmez (zamanlanmış iş 190'da FARK olarak görünür).

1. **İş durur:** bütün cihazlarda uygulama kapatılır (arka plan sekmeleri dahil); Türkiye saatiyle saat yazılır. Portal ve
   zamanlanmış işler de hesaba katılır — aynı SQL Editor oturumunda olmak arada yazma olmadığını kanıtlamaz; kanıt 190'dır.
2. **190 BAŞLANGIÇ** (`baslangic` null): sıra 0 "ANLIK GÖRÜNTÜ" satırının `simdi` hücresi olduğu gibi saklanır.
3. **Yeni döküm** — aynı yöntem: `pg_dump` (Session pooler), `-n public -n auth -n storage -Fc`, dosya
   `atolye-2026-12-08-186-oncesi.dump`; uyarı akışı ayrı dosyaya (`2>`), çıkış kodu hemen ardından okunur; `pg_restore -l` ile liste.
   TABLE DATA sayıları **güncel** `pg_tables` ile karşılaştırılır (eski 47/27/10'a zorlanmaz; 196 `uis_istek`'i ekledi):
   `select schemaname, count(*) as tablo from pg_tables where schemaname in ('public','auth','storage') group by 1 order by 1;`
   İkinci kopya OneDrive'a. Kayıt tablosu (§6) doldurulmadan devam edilmez.
4. **Ön denetim** (tekrar): `tetik 0 | islev 0`.
5. **`186-b2-fis-tur-yetkisi-uygula.sql`** — son satır `b2_fis_tur_yetki | O`.
6. **`186-b2-dogrula-kurulum-salt-okur.sql`** — beklenen tek satır:
   `1 | 45338431c58e5a5ee1a74daec66f0212 | true | 4042 | false | true | true | 1 | true | true | true | 1 | true`.
7. **`186-b2-dogrula-yonetici-salt-okur.sql`** — her Yönetici satırı `true | true`; son satır (kayıtsız deneme kimliği) `false | false`.
8. **190 BİTİŞ** (cihazlar açılmadan; `baslangic` = 2. adımdaki metin). Geçme koşulu: FARK yok; ÖLÇÜLEMEDİ yalnız satır 61;
   satır 53 (Storage) sonuç vermiş. Başka her FARK/ÖLÇÜLEMEDİ açıklanana kadar "geçmedi" sayılır.
9. Cihazlar açılır; Yönetici'nin ilk gerçek Alış/Satış kaydı hatasız kaydedilir (test kaydı açılmaz; bu bir gözlemdir, adım 7'nin
   yerine geçmez).

**Geri dönüş:** sorun olursa `186-b2-fis-tur-yetkisi-geri-al.sql` → `kalan_tetik = 0`. Geri alma betiği **tam yedeğin yerine
geçmez**; son çare 3. adımdaki döküm (dönüş, dökümden sonraki her yazmayı kaybettirir).

## 6. Yedek kaydı (kullanıcıdan gelecek değerlerle doldurulur)

| Alan | Değer |
|---|---|
| Uygulamaların kapatıldığı saat (Türkiye) | |
| 190 başlangıç `simdi` | |
| Dökümün bittiği saat (Türkiye; `tzutil /g`) | |
| Dosya boyutu (bayt) + ikinci kopya | |
| `pg_dump` çıkış kodu (0 olmalı) | |
| Uyarı / hata dosyası (boş olmalı) | |
| `pg_restore -l` çıkış kodu (0 olmalı) | |
| TABLE DATA `public` / `auth` / `storage` | |
| Güncel `pg_tables` `public` / `auth` / `storage` (eşit olmalı) | |
| `stk_fis`, `cariler`, `auth users` TABLE DATA satırları | |
| Geri yükleme provası | YAPILMADI (yapılmadıysa böyle yazılır) |

## 6a. Canlı kurulum kaydı (8 Aralık)

- 18:30 uygulamalar kapatıldı; 190 başlangıç `zaman` 15:35:18 UTC (18:35:18 TR).
- Döküm `atolye-2026-12-08-186-oncesi.dump`: bitiş 19:07 (`time /t` 19:08, Turkey Standard Time), 3.393.859 bayt, pg_dump 17.12
  Session pooler, çıkış 0, uyarı dosyası 0 bayt, `pg_restore -l` 0; TABLE DATA 48 / 27 / 10 = canlı `pg_tables` 48 / 27 / 10;
  `stk_fis`, `cariler`, `auth users` var; ikinci kopya OneDrive (üç dosya, eşitlendi); geri yükleme provası YAPILMADI.
  Önce 4 başarısız deneme (biri örnek adresle, üçü parola reddi; hiçbiri bağlantı kurmadı); veritabanı parolası 19:02'de sıfırlandı.
- Storage ölçülebilir: `true | true | 2`. Ön denetim `0 | 0`. Uygula: `b2_fis_tur_yetki | O`.
- Kurulum doğrulaması: 10 sütun beklenen; **gövde CRLF ile yapıştırılmış** (`c5db3b7d…`, 4102, `govdede_cr` true) — §1'deki kural
  gereği kendiliğinden geçmiş SAYILMADI. Yerel eşdeğerlik: aynı CRLF kurulum yerelde birebir aynı satırı verdi, CR çıkarılınca gövde
  `45338431…`; değiştirilmemiş sunucu sınaması CRLF kurulumda 201 / 0, LF sonucuyla (rastgele kimlikler dışında) aynı —
  `test/inceleme/claude-186-crlf-esdegerlik-sonuc.txt`. Canlıda `md5(replace(prosrc, chr(13), ''))` = `45338431…` → **true**;
  kullanıcı kararı **A**: kurulum "kod aynı, yalnız satır sonu CRLF" notuyla doğrulandı.
- Yönetici sorgusu: 3 Yönetici satırı `true | true`, kayıtsız deneme kimliği `false | false`; canlı `yetki_var_mi` md5 `2fe30ec8…`
  (yereldekiyle aynı). KAPSAM: veritabanı yetki kararı; uygulama oturumu / uçtan uca fiş testi DEĞİL.
- 190 bitiş (16:21:05 UTC; pencere 45 dk 47 sn): 41 tablo + günlük / sayaç / fiş / kapsam TAMAM; pencerede oluşturulan / iptal edilen
  fiş 0; **satır 53 Storage TAMAM** (yeni 0 · güncellenen 0); ÖLÇÜLEMEDİ yalnız **satır 61** (beklenen istisna); **tek FARK
  `gun_sonu_gonderim`** 34 → 35 satır, 2 yazma. Açıklama salt okur sorguyla doğrulandı: pencereden önceki 34 satırın özeti başlangıçtakiyle
  aynı (`e561356a…`), pencerede yazılan tek satır `gun` 2026-12-08, durum "gönderildi (…", zaman 16:15:05 UTC (19:15 TR) — zamanlanmış gün
  sonu gönderimi (insert + update = 2 yazma); kullanıcı raporun geldiğini teyit etti. Personel yazması değil → FARK açıklandı.
- **Sonuç: 186 canlı kurulumu doğrulandı** (8 Aralık 2026). Kalan gözlem: cihazlar açıldıktan sonra Yönetici'nin ilk gerçek Alış / Satış
  kaydı (test kaydı açılmaz; adım 7'nin yerine geçmez).

## 7. Açık kalanlar (186 kurulumu bunları kapatmaz)

- **B2-b** ve denenmemiş **bağımsız koli sevkiyatı** açık; B2'nin tümü kapanmış yazılmaz.
- Canlı kurulum doğrulanana kadar **dar yetkili yeni kullanıcı açılmaz**. Mevcut sınırlı kullanım sürebilir.
