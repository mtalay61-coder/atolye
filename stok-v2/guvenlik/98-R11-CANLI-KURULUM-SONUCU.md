# Paket R sürüm 11 — canlı kurulum sonucu (1 Aralık 2026)

Kullanıcı SQL Editor'da çalıştırdı; sonuçlar kullanıcının gönderdiği tablolardan (yalnız sayılar).

**Ön koşul:** doğrulanmış taze yedek — gece yedeği elle, çalışma `46616356138` (`main`): döküm 45 tablo, boş PostgreSQL 17'ye geri yükleme
sınaması envanter canlıyla AYNI, OneDrive `AtolyeYedek/2026-12-01-1226` 12 dosya bayt bayt doğrulandı.

**Dosya:** `78-r-uygula.sql` (commit `5de7526`) · SHA-256 `92857e1a62b947630c1356a3b388e7f3b7b3701a3a4712856f21b7eb6f061f9d`.

| no | kontrol | ÖNCE | SONRA |
|---|---|---|---|
| 1 | reçete tetikleyicisi | 0 | 1 |
| 2 | fonksiyonlar | 0 / 4 | 4 / 4 |
| 3 | fiş yolu reçete denetimi | stk_yaz HAYIR · stk_fis_kaydet HAYIR | stk_yaz evet · stk_fis_kaydet evet |
| 4 | yalnız sunucu içinden | - | evet |
| 5 | Paket Y önkoşulu | evet | evet |
| 6 | reçete satırı (bilgi) | 222 · renk kimliği 220 · yer tutucu + kimlik 89 · "Tüm Bedenler" 47 | aynı |
| 7 | bugün reddedilecek (bilgi) | 0 / 0 / 0 | 0 / 0 / 0 |
| 8 | paket sürümü | ESKİ (rct_surum yok) | sürüm 11 · oturum açmış kullanıcı sorabilir: evet |
| 9 | Paket S önkoşulu | evet | evet |
| 10 | kimlik taşımayan üretim emri (bilgi) | 0 / 1 | 0 / 1 |
| 99 | GENEL | KURULU DEĞİL | **KURULU** |

7. satırın 0 / 0 / 0'ı yalnız o üç denetimin sonucudur; verinin tamamının doğruluğu değildir. Sorunda: `78-r-durdur.sql`
(`9b3ce039…1c`) ya da `78-r-geri-al.sql` (`a9f067c1…cf`) — tam özetler 97 §1 / 92 §1.
Sıradaki adımlar (her biri ayrı onay): gözlem → 1.744.90 yayını → gün sonu fonksiyonu → cihazda deneme.
