# 192 — 283 kontrollü geçiş: son kontrol, kullanıcıdan istenenler, tek kontrol listesi (7 Aralık 2026)

Kullanıcı: "Yeni geliştirme açma. 283'ün kontrollü geçiş hazırlığını tamamla. … Bakım başlangıcından işe dönüşe kadar tek kontrol
listesi hazırla … Hazır olduğunda sabit commit ve kapsamla yalnız ilk adımın onayını iste. Onay gelmeden birleştirme, etkinleştirme
veya canlı SQL çalıştırma. B2 ve diğer açık sınırları kapanmış sayma."

> **ONAY DURUMU: HİÇBİR ADIM ONAYLI DEĞİL.** Bu belge yalnız sıra ve denetim listesidir; kod, SQL ya da HTML değiştirmez (bu turda
> test yeniden koşulmadı — kod değişmedi). Canlı SQL'i kullanıcı SQL Editor'de çalıştırır; Claude canlıda hiçbir şey çalıştırmaz.
> Süreler ve gerekçeler `191`'de, sha ve geri dönüş dosyaları `188` §3 / §5'te, sıra gerekçesi `185`'te.
> **Açık kalanlar kapanmış sayılmaz:** B2 (Tanımlar sürüm koşullu yazma, `188` §7), gerçek GoTrue / PostgREST davranışı (yerel
> sınamalar köprüyle), 189 kullanıcı tarafından bağımsız incelenmedi, 190 yalnız kod olarak okundu, canlıda hiçbiri çalıştırılmadı,
> yedekten geri yükleme provası YAPILMADI.

## 1. Son kontrol (7 Aralık, depodan yeniden hesaplandı)

| Denetim | Sonuç |
|---|---|
| Dal başı | `claude/dort-bolum-kapanis` = PR #405 başı; yerel = uzak (bu belgenin commit'i dalın son commit'i olur, §4) |
| `main` | `6b59fc4` (6 Aralık, #402 — 1.744.186). Dalın atası; main o günden beri ilerlemedi → birleştirmede çakışma beklenmez |
| Kod sabit mi | `92c4ad6`'dan beri `src/`, `paketle.js`, `birlestir.js` ve bütün `atolye-erp-v*.html` dosyalarında DEĞİŞİKLİK YOK (sonraki commit'ler yalnız salt okur sorgu, test ve belge) |
| `atolye-erp-v1.744.283.html` (aday) | `2f6017e59af6b2b277d38c9de67c84bd3ce462be105fba62d61413de536f95f3` = `188` §3 · içindeki `SURUM = "1.744.283"` |
| `atolye-erp-v1.744.284.html` (geri dönüş, 221 kodu, 174 ister) | `a8c3baa7426cb465d484a073c7d91fb041c19943f4dd0dadeee61a051c2496e5` = `188` §3 · `SURUM = "1.744.284"` |
| `atolye-erp-v1.744.290.html` (derin geri dönüş, 186 kodu, 174'süz) | `fef6add2238d61c946e8837a960359471d8d484b5f1d95d4511d618611e6ff05` = `188` §3 · `SURUM = "1.744.290"` |
| Kurulum / geri al SQL'leri (174, 178, 180 uygula + geri al) ve 186 HTML | hepsi `188` §3 ile EŞİT |
| Salt okurlar | 175 `96772e22…`, 181 `a749e8a7…`, 183 `0862166b…`, 184 `8b362cfc…`, 180-sınıflama `baf11263…`, **189 `71bdf85c…`**, **190 `a36e743b…`** (190'ın önceki `4c301088…` sha'sı GEÇERSİZ) |
| Main'e göre kapsam | 179 eklenen + 49 değişen dosya, **0 silinen**. Kök: `CLAUDE.md` (bir dosya adı satırı), `DEVAM-NOTU.md` ve **yalnız üç yeni HTML** (283 / 284 / 290). `src/` 31, `stok-v2/` 27, `test/` 165 dosya |
| Yayınlanmış dosya silinmiyor | main'deki 28 HTML'in (1.744.48 … 1.744.187, yayındaki 186 dahil) hepsi dalda duruyor; `index.html`, `sw.js`, `manifest.json` değişmiyor |
| `surum.json` | dalda main'le AYNI: `1.744.186` / `atolye-erp-v1.744.186.html` — birleştirme cihazları 283'e GEÇİRMEZ |
| PR yığını | #401 → #403 → #404 → #405 (hepsi taslak). #401 / #403 / #404'ün bütün commit'leri #405'in içinde. **#406 (B2) #405'te DEĞİL** — birleştirmeye girmez, taslak kalır |

## 2. Kullanıcıdan istenenler — bunlar bildirilmeden ilerlenmez

**Ö1 — Tanımlar / personel çakışması** (çakışmayı gösteren cihazda):
1. Uygulamayı aç; kırmızı "İnceleme gerekiyor" şeridindeki Tanımlar kaydını aç.
2. "Genel yönetim" personel listesini karşılaştır: bu cihazda 3 kişi (toplam 145.000 ₺), sunucuda 1 kişi maaş 0.
3. Üç kişi ve maaşları doğruysa **"Benimkini uygula"**; sunucudaki doğruysa "Sunucudakini al". Karar sizin.
4. Başka bir cihazda Tanımlar › personel listesini aç: aynı görünmeli.
5. **Maaş tahakkuku (Aralık 2026) bu adım bitip liste doğrulanmadan onaylanmaz** (Ö2).
→ Bana bildirin: hangisini seçtiniz, ikinci cihazda liste aynı mı, şeritler kalktı mı.

**Ö3 — Bekleyen ve inceleme isteyen kayıt 0** (181 "1 CİHAZ" listesindeki her cihaz için):
1. Cihazda uygulamayı aç, internet bağlı olsun, bir dakika bekle.
2. Turuncu "Buluta gönderilemeyen kayıt" ve kırmızı "İnceleme gerekiyor" şeridi YOK olmalı; çevrimdışı kilitte bekleyen sayısı görünmemeli.
3. Varsa: önce gönderilmesini bekle / incelemeyi sonuçlandır; bitmiyorsa durun, bana yazın.
4. Ulaşılamayan cihaz için yazılı "devre dışı" kararı.
5. Test kartları (`191` §3.0 T0: TEST müşterisi, TEST ürünü, TEST hammaddesi + açılış stoğu, TEST personeli) açıldıktan sonra bu
   denetim test cihazında bir kez daha yapılır.
→ Bana bildirin: cihaz listesi ve her biri için "bekleyen 0 / inceleme 0" ya da "devre dışı".

**Ö4 — Güncel yedek** — iş durduktan SONRA alınır (pencerenin P1 adımı; §3), çünkü daha önce alınan yedek pencere başını temsil etmez:
1. Yedeğin türü ve yeri (Supabase panel yedeği / zamana dönüş / `pg_dump` dosyası).
2. **Bittiği** saat (başladığı değil) ve "tamamlandı" durumu; dosyaysa boyutu ve son satırı ("PostgreSQL database dump complete").
3. Kapsam: `public`, `auth`, işlevler / tetikleyiciler / politikalar; görseller (Storage) dahil mi değil mi.
4. Geri yükleme yolu: hangi ekrandan / komutla; tam geri yüklemenin sonraki bütün yazmaları sileceği.
5. Geri yükleme provası: yapıldıysa tarih ve sonuç; yapılmadıysa açıkça "YAPILMADI".
→ `188` §4.1 tablosuna yazılır; pencere bu kayıt olmadan A1'e geçmez.

## 3. Tek kontrol listesi — bakım başlangıcından işe dönüşe

Her satırda: **DUR** koşulu gerçekleşirse sonraki satıra geçilmez, gerçek iş başlamaz, karar kullanıcının (veri onarımı yok).
"Geri dönüş" sütunu o adımın kendisini geri alır; birden çok adım geri alınacaksa SONDAN BAŞA. Her geri dönüşten sonra 175 ve 190
(aynı BAŞLANGIÇ metniyle) yeniden çalıştırılır: test dışı FARK yine 0 olmalı. Pencere süresi tahmini 2 sa 37 dk – 3 sa 50 dk + yedek;
5 sa + yedek ayrılması önerilir (`191` §3).

### Pencereden önce

- [ ] **Ö1, Ö2, Ö3** bildirildi (§2). — DUR: biri eksik.
- [ ] **ONAY-1a** (§4): #405 main'e, Pages'te sha kontrolü. `surum.json` DEĞİŞMEZ; cihazlar 186'da kalır.
  - Doğrulama: `https://erp.newdiamond.com.tr/atolye-erp-v1.744.283.html` (ve 284 / 290) indirilip sha = §1; site açılışı hâlâ 186.
  - DUR: sha farklı; site 186 dışında bir sürüm açıyor.
  - Geri dönüş: main'de birleştirmenin geri alınması (ayrı onay). Canlı veriye etkisi yok.
- [ ] **T0** test kartları açıldı, kimlikleri ve ham sayılar (sipariş adedi, fiyat, reçete m/çift, işçilik/çift, KDV 0) yazıldı.
- [ ] Ö6: adım A salt okurları (184, 175, 164, 171, 180-sınıflama, 181 eşik `'1.744.186'`) — `185` §4 A'daki beklenenler. — DUR: beklenmeyen satır.
- [ ] Pencere saati gün sonu rapor saatine denk gelmiyor.

### Pencere

- [ ] **P0 — iş durur.** Bütün cihazlarda uygulama kapatılır (arka plan sekmesi dahil). Başlangıç saati yazılır.
  - DUR: kapatılamayan / ulaşılamayan açık cihaz.
- [ ] **P1 — Ö4 yedek** (§2), bitiş saati P0'dan sonra. — DUR: yedek tamamlanmadı ya da kayıt eksik.
- [ ] **P2 — 190 BAŞLANGIÇ** (`dokunulan` = T0 kimlikleri, `baslangic` boş). Tek satır; metin saklandı.
  - DUR: sorgu hata verdi; birden çok satır döndü.
- [ ] **A1 — 283 (ONAY-1b):** ayrı commit'le `surum.json` = `{"surum": "1.744.283", "url": "atolye-erp-v1.744.283.html", "not": …}`; Pages 1–2 dk;
  **yalnız test cihazı** açılır.
  - Doğrulama: test cihazı 283; 181 eşik `'1.744.283'` → EŞİK ALTI 0; Tedarik Planlama "174 kurulu değil … hiçbir şey yazılmadı".
  - DUR: cihaz 283'e geçmedi; açılışta hata; 181 beklenmeyen.
  - Geri dönüş: `surum.json` → **290** (186 kodu). Kapı 186'da kalır.
- [ ] **A1b — 190 ARA** (`baslangic` = P2 metni). FARK'lar yalnız test cihazının açılışından (satır 21 tek cihaz). ARA metni de saklanır.
  - DUR: test cihazıyla açıklanamayan yazma.
- [ ] **A2 — 174 (ONAY-2):** `174-plan-kaydi-uygula.sql` (sha `de1c95c2…`).
  - Doğrulama: 184 satır 6–7 değişir; 175 "1 PAKET"te 174 işlevleri; 184 satır 11 bağsız emir 0.
  - DUR: SQL hatası; doğrulamalardan biri tutmuyor.
  - Geri dönüş: `surum.json` → 290, test cihazı 290'da → SONRA `174-plan-kaydi-geri-al.sql` (`183b1827…`). Yalnız istemci sorunuysa `surum.json` → 284.
- [ ] **A3 — sürüm kapısı (ONAY-3):** `update public.stk_ayar set min_istemci_surum = '1.744.283' where id = 'tekil';`
  - Doğrulama: 184 satır 4 = 1.744.283; 181'de eşik altı / başlıksız yeni kayıt yok.
  - DUR: değer farklı; eşik altından yeni kayıt.
  - Geri dönüş: `'1.744.186'` — **yalnız 178 kurulmadıysa**. 284 / 290 kapıdan büyük; istemci geri dönüşü kapıyı indirmeyi gerektirmez.
- [ ] **A4 — 178 (ONAY-4):** `178-rezervasyon-tuketim-uygula.sql` (`ff7f7c32…`).
  - Doğrulama: 184 satır 8 damga; 183 İZSİZ TESLİM 0.
  - DUR: damga yok; İZSİZ TESLİM > 0; SQL hatası.
  - Geri dönüş: `178-rezervasyon-tuketim-geri-al.sql` (`76e20c03…`); gerekirse sonra `surum.json` → 284. Kapı 283'te kalır.
- [ ] **A5 — 180 (ONAY-5):** `180-cari-tutar-denetimi-uygula.sql` (`230765f9…`), aynı pencerede.
  - Doğrulama: 180-sınıflama yeniden, kullanıcı gördü; 184 satır 9 damga.
  - DUR: damga yok; sınıflamada açıklanamayan satır.
  - Geri dönüş: `180-cari-tutar-denetimi-geri-al.sql` (`59e9421d…`), her an; istemci etkisi yok.
- [ ] **F0 — 189 taban (ONAY-6):** test öncesi bir kez. — DUR: FARK / ÖLÇÜLEMEDİ.
- [ ] **F1–F11 — test siparişi** (`188` §6), her aşamadan sonra 189 (`girdi` o ana kadar yapılanlarla; ekrandaki sayı girdiye yazılmaz):
  - [ ] S1 planlama
  - [ ] S2 İşi Ver
  - [ ] S3 teslim
  - [ ] S4 kalan teslim
  - [ ] S5 sevk
  - [ ] S6 tahsilat
  - [ ] I1 tahsilat iptal
  - [ ] I2 sevk iptal
  - [ ] I3 teslim geri al
  - [ ] I4 plan geri al / emir sil
  - [ ] I5 sipariş iptal ya da Sil (Çöp)
  - DUR: herhangi bir 189 koşusunda FARK ya da ÖLÇÜLEMEDİ.
  - Geri dönüş: bulguya göre ilgili adımın satırı (A5 → A2 sırasıyla geriye). Test fişleri iptal işaretli kalır; sipariş çöpte kalır.
- [ ] **K1 — son salt okurlar:** 175, 171, 183, 180-sınıflama, 181 temiz. — DUR: beklenmeyen satır.
- [ ] **K2 — 190 BİTİŞ** (`siparis` = test siparişi no, `dokunulan` P2 ile AYNI, `test_cihazlar` dolu, `baslangic` = P2 metni; A1b
  yapıldıysa bir kez de ARA metniyle):
  - satır 50 = 0 ve satır 51 = 0 (test dışı fiş oluşturma / iptal);
  - satır 10, 20, 21, 22, 30, 40, 60, 61, 62'de FARK yok (fiş açmayan yazmalar dahil; `stk_ayar`'da yalnız kapı + iki kurulum damgası);
  - satır 53 (görseller) TAMAM. ÖLÇÜLEMEDİ ise görseller panelden ayrıca doğrulanır ya da kullanıcı bunu bilerek karara bağlar;
  - "DIŞ KAYNAK" FARK'ı (site / gün sonu) kaynağı açıklanmadan TAMAM sayılmaz.
  - DUR: herhangi bir FARK.
- [ ] **K3 — işe dönüş:** bitiş saati, 189 / 190 sonuçları kayda geçer; ancak bundan sonra diğer cihazlar açılır (283'e kendiliğinden geçerler).

## 4. İlk adımın onayı — ONAY-1a

| | |
|---|---|
| Ne | PR #405'in tabanı `main` yapılır, taslaktan çıkarılır ve **tek birleştirme** yapılır; #401 / #403 / #404 "#405 ile birleşti" notuyla kapatılır; #406 (B2) dokunulmadan taslak kalır |
| Sabit commit | `claude/dort-bolum-kapanis` başı — bu belgenin commit'i (yanıtta yazılan sha). Kod `92c4ad6` ile aynı |
| Main'e girenler | `src/` (283 kodu), `stok-v2/guvenlik/` paketleri ve salt okur sorgular (canlıda kendiliğinden çalışmaz), `test/`, belgeler, yalnız üç HTML (283 / 284 / 290, §1 sha) |
| Girmeyenler | `surum.json` değişikliği (ONAY-1b, pencerede A1), canlı SQL (ONAY-2 … 5), test kaydı (ONAY-6), #406 |
| Etkisi | Pages yeni HTML'leri 1–2 dk'da yayınlar; `surum.json` 186'yı gösterdiği için **hiçbir cihaz sürüm değiştirmez, canlı veri değişmez** |
| Birleştirmeden sonra | Sitedeki 283 / 284 / 290'ın sha'sı §1 ile karşılaştırılır |
| Ön koşul | Ö1 ve Ö3 bildirilmiş olmalı (§2). Onay daha önce gelirse birleştirme yine bunlar bildirilene kadar BEKLER |
| Geri dönüş | Birleştirmenin main'de geri alınması (ayrı onay); cihazlar ve veri etkilenmez |
| Sonrası | Pencere ve ONAY-1b … ONAY-6 her biri ayrı onay |

Not: geri dönüş numarası küçük olamaz (istemci yalnız daha YENİ sürüme geçer). 290'a ya da 284'e dönüldükten sonra 283'e tekrar
geçmek için yeni bir aday numarası derlemek gerekir; bu, bu planın dışında yeni bir iştir.
