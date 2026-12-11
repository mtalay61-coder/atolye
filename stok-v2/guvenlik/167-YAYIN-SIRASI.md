# 167 — Yayın sırası, aday ve geri dönüş numaraları (4 Aralık; otuzuncu düzen 9 Aralık; otuz birinci düzen 10 Aralık; otuz üçüncü düzen 10 Aralık; otuz dördüncü düzen 10 Aralık; otuz beşinci düzen 10 Aralık)

Durum (10 Aralık — OTUZ BEŞİNCİ DÜZEN, H1 + H2 + H3): **467 yayında**. 483 / 484 BIRAKILDI (derlendi, yayınlanmayacak; HTML'leri 10 Aralık'ta dağıtımdan çıkarıldı — `git rm`, geçmişte e4b145b'de; H3 — artan kutusu öneriyle dolu gelip fiziksel iade olmadan stoğa ekliyordu — 483'te sürüyor). Yeni aday **1.744.485** (H1 + H2 + H3: artan yalnız öneri, önceki teslimlerin rezervasyonsuzuna mahsup) / geri dönüş **1.744.486** (467 kodu), sunucu paketi **205** (204'ün yerini alır; **204 KURULMAYACAK** — dosyası işaretli, ilk bloğunda durur). Geri dönüş 486 = 467 kodu: **H1, H2 ve H3 hatalarını geri getirir**. Dal `claude/h1-h2-stok-duzeltme`. Ayrıntı aşağıda "otuz beşinci düzen". YEREL; main, `surum.json`, canlı SQL ve kapı DEĞİŞMEDİ.

Önceki durum — Durum (10 Aralık — OTUZ DÖRDÜNCÜ DÜZEN, H1 + H2): **467 yayında** (PR #426, main `2a2661c`; geri dönüşü 468 = 370 kodu). Denetim 467'nin H1 / H2 düzeltmesi: aday **1.744.483** / geri dönüş **1.744.484** (467 kodu), sunucu paketi **204** (`rez_tuketim_uygula` iade mahsubu, KR160). Dal `claude/h1-h2-stok-duzeltme`. Ayrıntı aşağıda "otuz dördüncü düzen". YEREL; main, `surum.json`, canlı SQL ve kapı DEĞİŞMEDİ.

Önceki durum — Durum (10 Aralık — OTUZ ÜÇÜNCÜ DÜZEN, birleşik son aday): birleşik 435 dalı (PR #423, baş `01ebd06`) ile açılış giriş kapısı dalı (PR #424, baş `2a533fb`) main `3d63b45` üzerinde birleşti → aday **1.744.467** / geri dönüş **1.744.468** (370 kodu); 435 / 436 ve 451 / 452 terk. Ayrıntı aşağıda "otuz üçüncü düzen". YEREL; main, `surum.json`, canlı SQL ve kapı DEĞİŞMEDİ.

Önceki durum — Durum (10 Aralık — OTUZ BİRİNCİ DÜZEN, birleşik aday): Renk açı dalı (`claude/renk-aci-foto`, baş `46f8bd4`, PR #421) ile üretim silme dalı (`claude/uretim-silme-koruma`, baş `13ab89f`, PR #422) main `3d63b45` üzerinde tek dalda birleşti: `claude/birlesik-renk-silme`. **1.744.435 = birleşik aday** (370 kodu + renk açı fotoğrafları + üretim silme koruması + 10 Aralık ekran metni düzeltmesi), **1.744.436 = geri dönüş** (main `3d63b45` kaynağı = 370 kodu; yalnız 015 sürüm alanları değişir). 417 / 418 / 433 / 434 derlendi, YAYINLANMADI, TERK: HTML'leri bu dalda dağıtımdan çıkarıldı (`git rm`; dosyalar git geçmişinde). Ayrılan ama DERLENMEYEN: ambalaj **1.744.437 / 438** (geri dönüş kodu 435), derin geri dönüş **1.744.439–450**. 435 yayına alınırsa 371 / 418 / 434 KULLANILAMAZ (hepsi < 435). Gerçek yayında 436'dan 435'e OTOMATİK DÖNÜLMEZ (cihaz yalnız daha büyük numaraya geçer): 436'dan sonra renk + silme yeniden istenirse 436'dan BÜYÜK yeni numarayla (derin aralık) yeniden derlenir. Sürüm kapısı değişmez (1.744.293); canlı SQL yok; etkinleştirme ayrı onay. Sınamalar `test/inceleme/birlesik-435/OKU.md`.

Durum (9 Aralık, son — 370 YAYINDA): Yayında istemci **1.744.370**. Etkinleştirme PR #420 (baş `8deaa0e`) kullanıcı onayıyla birleşti →
main `3d63b45`; sitedeki `surum.json` 370 (sha256 `84eb2ba18c50de8603c21835c63f6f3f135a84cb082408c4b18df37b5a7f8924`, commit'teki dosyayla
aynı), 370 / 371 HTML hash'leri beklenenle aynı (salt okur doğrulandı). Sürüm kapısı değişmedi (1.744.293); canlı SQL yok. Kendi geri
dönüşü 371 (356 kodu; tedarikçi koşuluyla — aşağıda). Sıradaki aday **1.744.417** (renk açı fotoğrafları; doğrulama okuması yalnız
olumlu sonucu kanıtlar, kesin ret yoksa "sonuç belirsiz" + arka planda yeniden denetim; dal `claude/renk-aci-foto`) / geri dönüş
**1.744.418** (370 kodu) — otuzuncu düzen. 385 / 386 ve 401 / 402 derlendi ama YAYINLANMADI, terk (aşağıda). 417 yayına alınırsa 371
artık KULLANILAMAZ (371 < 417).

Ek (9 Aralık, dal `claude/uretim-silme-koruma` — üretim silme koruması, 199): bu dal için **1.744.433 = aday** (370 kodu + silme
kuralı) ve **1.744.434 = geri dönüş** (370 kodu) AYRILDI; 432'ye kadar olan numaralar (bu dosyada ve renk açı dalının otuzuncu düzeninde)
değişmedi. Dal main `3d63b45`'ten, renk açı dalından (417/418, PR #421) BAĞIMSIZ: hangisi ikinci birleşecekse öbürünün üzerine taşınıp
yeni numarayla YENİDEN derlenmeli (433 renk kodunu içermez — 417'den sonra 433'ü yayınlamak açı fotoğraflarını geri alır). Sunucu
paketi 199 (KR158 / KR159) ayrı onayla; kurulum sırası ve geri dönüş `199-URETIM-SILME-KORUMA.md`. Hiçbiri etkinleştirilmedi.
BAĞLAYICI: iki daldan ikinci birleşen, ilkinin main'deki hâli üzerine taşınıp **iki özelliği içeren YENİ aday** ve **YENİ geri dönüş**
ile yeniden derlenir ve sınanır; 417 / 418 / 433 / 434 o durumda yayınlanmaz, yeni numaralar o gün burada ayrılır. Renk dalı (PR #421 taslak): okuma
erişimi 9 Aralık'ta karara bağlandı (ana fotoğrafla aynı). 199 sunucu kodu 9 Aralık üretim kararına aynı gün uyduruldu (işaretli ayrım). İstemci metin düzeltmesi (10 Aralık) yalnız `src/`'de: SURUM artırılmadı, 433 HTML'i yeniden derlenmedi (eski metni taşır); kullanıcı kararıyla sırf metin için ayrı aday / geri dönüş açılmaz, düzeltme renk dalıyla birleşik adayın derlemesine girer (bkz. 199 belgesi). Not: main `3d63b45` = #420 birleşmesi, main'de `surum.json` → 1.744.370
(aşağıdaki "370 etkinleştirme onayı bekliyor" satırı o birleşmeden önce yazılmıştı; sitedeki dosya bu turda ayrıca doğrulanmadı).

Durum (9 Aralık, kayıt için — #419 main'de, 370 etkinleştirme onayı bekliyordu): Yayında istemci **1.744.356** (`surum.json` 356). #419
(stok kartında tedarikçi kodu; aday 1.744.370 / geri dönüş 1.744.371 = 356 kodu) kullanıcı onayıyla YALNIZ baş `d25958c` ile birleşme
commit'iyle alındı → main `7b6cbc5`. Pages dağıtımı başarılı. Sitede SALT OKUR doğrulandı: 370 `cdfcf06244a90e6f494b8abbbb3390771075a9a4f872dd55ab50dfc2a78f7f37`, 371
`0bf17771c9b22a193c93ce89eea12fa46dc884115ecd93b4f32890772bea7988`, 356 `2d52d166…b390` beklenenle aynı; sitedeki `surum.json` hâlâ 356
(`e56bc708…774d`). 370 etkinleştirmesi: dal `claude/etkinlestir-370` (yalnız `surum.json` → 370, "not" = 370 HTML'indeki `SURUM_NOTU`
birebir + bu kayıtlar), kullanıcı onayı bekliyor. Sürüm kapısı değişmez (1.744.293); canlı SQL yok. Etkinleşince açık cihazlar 356'dan
370'e kendiliğinden geçer (370 > 356). Geri dönüş: `surum.json` → 371 (356 kodu) — KOŞUL: 371 kullanılırken ürünlerin tedarikçisi
değiştirilmemeli, değiştirildiyse kod doğrulanmadan kullanılmamalı; 371'den sonra özellik ancak 371'den büyük yeni sürümle döner.

Durum (9 Aralık, kayıt için — 356 yayında): Yayında istemci **1.744.356**. Etkinleştirme PR #418 (baş `2afa445`) kullanıcı onayıyla
birleşti → main `591a012`; sitedeki `surum.json` 356 (sha256 `e56bc708967ee47469f1b6c700636880e073f3429b4d96943b3014501d31774d`,
commit'teki dosyayla aynı), 356 / 357 HTML hash'leri beklenenle aynı (salt okur doğrulandı). Sürüm kapısı değişmedi (1.744.293).
Sıradaki aday 1.744.370 (tedarikçi kodu, dal `claude/tedarikci-kodu`) — yirmi yedinci düzen.
Durum (9 Aralık, kayıt için — #417 sonrası): Yayında istemci **1.744.317**. #416 (baş `140e197` → main `22253a2`) ve #417 (baş `788f584f` → main
`39bf294`) kullanıcı onayıyla birleşti; sitede 356 `2d52d166…b390` ve 357 `ce9c9406…4917` (tam değerler yirmi altıncı düzen tablosunda)
Pages dağıtımından sonra salt okur doğrulandı, `surum.json` 317. 329 ayrıca etkinleştirilmedi. 356 etkinleştirmesi (`surum.json` → 356)
dal `claude/etkinlestir-356`'da, onay bekliyor; sürüm kapısı değişmez (1.744.293).
Durum (9 Aralık, kayıt için): Yayında istemci **1.744.317** (#416 sonrası main `22253a2`, `surum.json` hâlâ 317, 329 etkinleştirilmedi; 317'nin yayını main `1562adc`, `surum.json` 317, PR #415; sitedeki `surum.json` 317 ve 317 HTML
sha256 `9a3e54d907ada613de3eb8bdbead1d57269f5686b39f061efd0ac71a74eebcbb` salt okur doğrulandı). Geri dönüşü 318 (306 kodu) main'de.
Durum (9 Aralık, kayıt için): Yayında istemci **1.744.293** (`surum.json` 293, main ve canlı adreste doğrulandı; HTML sha256 `0b4f4f3f68808c498acebda0ba7b7fa1efe43ae3961f2f8ca13044aba38a091e`). 1.744.306 main'de (PR #411), etkinleştirilmedi.
Durum (8 Aralık, kayıt için): Yayında istemci **1.744.283** (main `b7a992a`, `surum.json` PR #407; HTML sha256 `2f6017e59af6b2b277d38c9de67c84bd3ce462be105fba62d61413de536f95f3`). Aşağıdaki 6 Aralık satırı kayıt içindir.
Durum (6 Aralık): Yayında istemci **1.744.186** (#400; main `6b59fc4`, `surum.json` PR #402), sunucu Paket R **17** (163, 174, 178, 179, 180
KURULMADI; `min_istemci_surum` canlıda değiştirilmedi).
Tablodaki öteki numaralar yayınlanmadı / kurulmadı.
Bu belge yalnız numaraları ve sırayı sabitler; main'e birleştirme, sunucu kurulumu, `surum.json` ve yayın her biri ayrı onay ister.

## Neden geri dönüş numarası adaydan YÜKSEK

Açık uygulama yalnız yayındaki sürüm **kendisinden yeniyse** kendiliğinden geçer:
`src/030-supabase.jsx` `surumeOtomatikGec(v, mevcut)` → `surumDahaYeniMi(v.surum, mevcut)`; değilse hiçbir şey yapmaz.
Eski hazırlıkta #400'ün geri dönüşü **1.744.129** idi (aday 1.744.130'dan DÜŞÜK): `surum.json` 129'a çevrilse, 130'u açmış cihazlar
129'a **hiç geçmezdi** (yalnız yeni açılışlar başlatıcıdan 129'u alırdı). Bu yüzden her geri dönüş, geri aldığı adaydan yüksek numara
taşır ve tablo yayın sırasıyla artar. `test/birim-surum-sirasi.js` (kosu.sh'ta) bu tabloyu ve kuralı denetler.

Ek iki koşul (koddan):
- `guncelSurumuOku` dosya (`surum.json`) ile buluttaki `surum` kaydından **yüksek olanı** alır. Geri dönüşten önce buluttaki kayıt
  okunur (salt okur: `select veri from public.surum;`, alan `veri.surum`); kayıt geri dönüş numarasından yüksekse geri dönüş etkisiz kalır.
- Döngü koruması: aynı sürüme bir sekmede bir kez geçilir (`sessionStorage`). Geri dönüş yeni numara olduğu için bu korumaya takılmaz.

## Tablo — 10 Aralık, otuz üçüncü düzen (GEÇERLİ: birleşik son aday, `claude/birlesik-uc-ozellik`, main `3d63b45` üstüne)

Otuz beşinci düzen (10 Aralık, H1 + H2 + H3 — GEÇERLİ): **467 yayında**. 483 / 484 BIRAKILDI (commit'li HTML'leri üzerine
yazılmadı, yayınlanmaz). Aday **485** (ilk boş numara), kendi geri dönüşü **486** = **467 kodu** (main `2a2661c` + yalnız sürüm
alanları; 467 HTML'iyle farkı 3 satır çifti: başlık, sürüm/not/geçmiş kaydı, hata ekranı sürümü). 468 (370 kodu) derin geri dönüş kalır.
- **205 sırası:** 485 yayın → bütün cihazlar 485+ → `min_istemci_surum = '1.744.485'` → 205 uygula (`205-rez-iade-mahsup-uygula.sql`;
  178 gövdesinin ya da 204'ün üzerine kurulur). Geri dönüş: ÖNCE 205 geri al (178 gövdesine döner), sonra `surum.json` 486 (205
  kuruluyken 467 / 483 / 486 kodu artan iadeli, rezervasyonu aşan teslimde KR160 alır; 483 istemcisi ikinci teslimde iade girildiğinde
  de — sınandı). `min_istemci_surum` değişmez (486 ≥ 485). 205 kurulmadan 485 tek başına yayında kalabilir (178 sınırı kabul eder).
- **210 (11 Aralık — 206'nın YERİNE; 205 / 206 KURULMAYACAK, dosyaları ilk deyimde durur):** 206'nın sunucu hesabı CANLI 178 gövdesine
  (`348a156`, DOLU KAPASİTE bayt bayt aynı; `rez_tuketim_tamamla` satır başına, dokunulmaz) eklendi. Önkoşul CR'siz md5 (yalnız satır sonu
  farkı kabul), damga dolu, kapı ≥ 485. Sıra: 485 yayın → cihazlar 485+ → `min_istemci_surum` 485 → 207 (0 DUR) →
  `210-rez-sunucu-hesap-uygula.sql` (`15724866…`) → 207 (210 değerleri). Geri dönüş: `210-rez-sunucu-hesap-geri-al.sql` (`80d963f5…`) → canlı
  178 gövdeleri birebir (DOLU KAPASİTE + satır başına korunur) → gerekirse `surum.json` 486. KR161 / KR162 / KR163 geçici güvenli duruş
  (KR163 yalnız geçişte: kurulumdan önce kısmen tamamlanmış fiş + iade). **208 GEREKLİ (11 Aralık kullanıcı kararı):** 210 + 208 birlikte
  sınanan yarış çözümüdür; önerilen sıra 210'dan sonra 207 → 208 → 207 + 209 (sıra kullanıcı kararı). 208 kurulmazsa teslim–silme kilitlenme riski (210 tek başına 18 / 2,
  208 yarışı 14 / 14; birlikte 20 / 0 ve 28 / 0) KAPANMIŞ SAYILMAZ. 485 cihaz geçişi: salt okur `211-485-gecis-cihaz-salt-okur.sql` +
  kullanılmayan cihaz için açık devre dışı kararı `212-485-CIHAZ-KARARLARI.md`. 207 `261726c9…`. Kanıt:
  `test/inceleme/h1-h2-483/INCELEME-PAKETI.md` §0a. Kurulum, kapı, yayın ayrı onay; hiçbiri yapılmadı.
- **206 (TARİHÇE — 11 Aralık'tan beri KURULMAYACAK, yerine 210; önceki: önerilen, 205'in YERİNE — 10 Aralık, İC1 / İC2 / İCİ):** her üretim fişinin (iadeli ve iadesiz teslim, iş vermenin ara proses
  fişi) stok rezervasyonu etkisini sunucu, güncel kayıtlardan, fişle aynı işlemde hesaplar; istemcinin farkı o satırlarda yok sayılır
  (yük eksik / bayat olsa da — ertelenmiş tetikleyici `rez_sunucu_hesap` + `rez_sunucu_hesap()`). İptal yolu (`fis_iptal_rez`,
  tetikleyici) teslimle aynı kilit sırasına geçirildi (kalem → üretim → rezervasyon); 205'te ölçülen eşzamanlı teslim ↔ iptal
  kilitlenmesi (20/20) 206'da 0/20. **Geçici güvenli duruş (kabul edilmiş kalıcı iş kuralı DEĞİL):** stok + alış rezervasyonlu
  siparişte iadeli teslim **KR161**, belirsiz renk / ölçü eşleşmesinde iadeli teslim **KR162** — işlem atomik olarak reddedilir, bu
  akış henüz desteklenmiyor (iadesiz teslim ve iş verme sürer). Sıra 205 ile aynı (485 yayın → cihazlar 485+ → `min_istemci_surum` 485
  → `206-rez-sunucu-hesap-uygula.sql`, 178 ya da 205 gövdesinin üstüne). İstemci değişmez. Geri dönüş: ÖNCE
  `206-rez-sunucu-hesap-geri-al.sql` (→ 205 gövdesi; İC1 / İC2 / İCİ ve eşzamanlı kilitlenme yeniden açılır), 178'e inmek için ardından
  205 geri al, sonra `surum.json` 486. Kanıt: `test/inceleme/h1-h2-483/OKU.md` "206".
  **11 Aralık:** 206 uygula G1 düzeltmesi ve K1 erken kilidiyle yenilendi (sha256 `bfb1163f…`; `99cbae2` ve `725aa7b3…` hâlleri
  GEÇERSİZ; geri al `6ea94d16…` yeni tetikleyiciyi de kaldırır). Her adımdan önce ve sonra salt okur
  `207-427-canli-on-kontrol-salt-okur.sql` (`dbaa0619…`). **K1** (açık sade `fis_kes` teslimi ↔ `uretim_plan_geri_al`): belirlenimci
  kilitlenme KAPANDI (`rez_sunucu_kilit`); dar pencere KALDI — plan geri alma teslimin üretim kilidi ile fiş satırı arasında başlarsa
  40P01 (veri güvenli; 205'te `fis_kes_rez` için de aynı). Kökten çözüm `uretim_plan_geri_al` kilit sırası (174, ayrı onay). Ayrıntı
  `test/inceleme/h1-h2-483/INCELEME-PAKETI.md` §4b.
  **208 (11 Aralık, ayrı adım, ayrı onay; 206'dan önce ya da sonra):** `208-uretim-silme-kilit-sirasi-uygula.sql` (`23108159…`) — beş
  işlevde kilit sırası ortak düzene (kalem → üretim → fiş → rezervasyon); dar pencere yerelde kapandı (28 / 0). Önce ve sonra 207
  (`c5b090c2…`). Geri alma `208-uretim-silme-kilit-sirasi-geri-al.sql` (`56aeeace…`), 206 geri dönüşünden bağımsız. 174 dosyası
  değiştirilmedi. Ayrıntı INCELEME-PAKETI §3 adım 8, §4d.
  **B4 / paket durumu:** 38 / 41 eskidi (canlıya hizalı kopyada 208'den önce de DUR); yerine salt okur
  `209-canli-b4-paket-durum-salt-okur.sql` (`16592450…`) — 208 öncesi "tutarlı — 208 kurulu değil", sonrası "tutarlı — 208 kurulu",
  YARIM / FARKLI = DUR. Ayrıntı INCELEME-PAKETI §4f. `stk_yaz` × `stk_renk_tasi` kilitlenmesi (veri bozmaz, biri 40P01 ile düşer)
  kanıtlandı, düzeltilmedi — §4e; kurulum sırasını değiştirmez. **Ayrı açık iş** `test/inceleme/h1-h2-483/ACIK-R2B.md`; geçici koşul:
  renk değiştirme / taşıma sırasında aynı ürün başka cihazdan düzenlenmesin. **#427 kapsamı sabit** (INCELEME-PAKETI §0); her adımdan
  önce canlıda yalnız 207 + 209 okunur, fark varsa kurulum önerilmez (§3a). **11 Aralık canlı sonucu: FARK** — `rez_tuketim_uygula` /
  `rez_tuketim_tamamla` canlıda 178'in son hâli (348a156); 205 / 206 eski 178 üstüne kurulmuş, madde 3 "DOLU KAPASİTE" yok → 205 / 206 / 208
  kurulumu ÖNERİLMEZ (INCELEME-PAKETI §3b).
- **204 KURULMAYACAK.** 483 / 484 ile birlikte bırakıldı; `204-rez-iade-mahsup-uygula.sql` başında "KURULMAYACAK" çerçevesi ve ilk
  bloğunda koşulsuz `raise` (yanlışlıkla çalıştırılırsa hiçbir şey değiştirmeden durur; yerelde denendi). 483 / 484 HTML'leri
  dağıtımdan çıkarıldı (bu dalda `git rm`; `surum.json` / başlatıcı bunlara bağlı değildi).
- **486'ya dönüşün bedeli:** 486 = 467 kodu; dönüldüğünde **H1** (İşi Ver beden adedi metin birleşir), **H2** (iade rezervasyona
  yazılır → hayalet ayrılmış, serbest stok eksik) ve **H3** (artan kutusu öneriyle dolu gelir, ustada kalan malzeme iade sayılır → stok
  artar) yeniden oluşur. Dönüş süresince girilen kayıtlar kendiliğinden düzelmez (otomatik veri düzeltmesi yok).
- 485 yayınlanırsa 469 / 470 (ambalaj) ve 471–484 KULLANILAMAZ (hepsi 485'ten küçük); o gün yeni numaralar (487+) ayrılır. Bu düzende
  yeni derin numara AYRILMADI.
- Eşikler değişmez: 0a 186, 4a 283, 5a 293 (kapı değişikliği yok).

| Sıra | İş | Aday | Kendi geri dönüşü | Geri dönüşün kodu | Sunucu | Geri dönüş sırası |
|---|---|---|---|---|---|---|
| 11 | Birleşik son aday (yayında) | 1.744.467 | 1.744.468 | 1.744.370 | (otuz üçüncü düzen) | (otuz üçüncü düzen) |
| ~~12~~ | ~~H1 + H2~~ BIRAKILDI (HTML'ler dağıtımdan çıkarıldı) | ~~1.744.483~~ | ~~1.744.484~~ | — | ~~204~~ **KURULMAYACAK** | — |
| **12** | **H1 + H2 + H3 (artan yalnız öneri, önceki teslim mahsubu)** | **1.744.485** | **1.744.486** (467 kodu) | 1.744.467 | `210-rez-sunucu-hesap-uygula.sql` (11 Aralık; 205 / 206 KURULMAYACAK) — min_istemci_surum 485'ten SONRA, 207 temizken; KR161 / KR162 / KR163 geçici güvenli duruş (işlem atomik reddedilir, akış henüz desteklenmiyor) | 210 geri al (canlı 178 gövdeleri) → surum.json 486 (**H1 / H2 / H3 geri gelir**) |
| 13 | Ambalaj | 469 / 470 (485 yayınlanırsa kullanılamaz, yeni numara) | — | — | belirlenecek | belirlenecek |

Otuz dördüncü düzen (10 Aralık, H1 + H2 — GEÇERSİZ, otuz beşinci düzenle değişti; kayıt için): **467 yayında**. Aday **483** (ilk boş numara: 469 / 470 ambalaja, 471–482 derin geri
dönüşlere ayrılmıştı). **484**: kendi geri dönüşü = **467 kodu** (main `2a2661c` + yalnız sürüm alanları; 467 HTML'iyle farkı 9 satır,
hepsi sürüm metni). 468 (370 kodu) yayının derin geri dönüşü olarak kalır.
- **204 sırası:** 483 yayın → bütün cihazlar 483+ → `min_istemci_surum = '1.744.483'` → 204 uygula. Geri dönüş: ÖNCE 204 geri al,
  sonra `surum.json` 484 (204 kuruluyken 467 / 484 kodu artan iadeli, rezervasyonu aşan teslimde KR160 alır). `min_istemci_surum`
  değişmez (484 ≥ 483). 204 kurulmadan 483 tek başına yayında kalabilir (178 sınır kuralı yeni farkı kabul eder).
- **483 yayınlanırsa** ambalaj için ayrılan 469 / 470 ve derin 471–482 KULLANILAMAZ (hepsi 483'ten küçük); o gün yeni numaralar
  (485+) ayrılır. Bu düzende yeni derin numara AYRILMADI.
- Eşikler değişmez: 0a 186, 4a 283, 5a 293 (kapı değişikliği yok).

| Sıra | İş | Aday | Kendi geri dönüşü | Geri dönüşün kodu | Sunucu | Geri dönüş sırası |
|---|---|---|---|---|---|---|
| 11 | Birleşik son aday (yayında) | 1.744.467 | 1.744.468 | 1.744.370 | (otuz üçüncü düzen) | (otuz üçüncü düzen) |
| **12** | **H1 İşi Ver beden adedi + H2 artan iadesi rezervasyon mahsubu** | **1.744.483** | **1.744.484** (467 kodu) | 1.744.467 | `204-rez-iade-mahsup-uygula.sql` (isteğe bağlı; min_istemci_surum 483'ten SONRA) | 204 geri al → surum.json 484 |
| 13 | Ambalaj | 469 / 470 (483 yayınlanırsa kullanılamaz, yeni numara) | — | — | belirlenecek | belirlenecek |

Otuz üçüncü düzen (10 Aralık, birleşik son aday): **370 yayında** (PR #420, main `3d63b45`). Birleşik 435 dalı (`claude/birlesik-renk-silme`,
baş `01ebd06`, PR #423: renk açı fotoğrafları + üretim silme koruması) ile açılış giriş kapısı dalı (`claude/acilis-giris-kapisi`, baş
`2a533fb`, PR #424) tek dalda birleşti. İkisi de main `3d63b45`'ten bağımsızdı, hiçbiri yayınlanmadı. Kod dosyalarında çakışma çıkmadı;
çakışma yalnız kayıt dosyalarındaydı.
- **467**: birleşik son aday (ilk boş numara; 435–466 derlendi ya da ayrıldı). **468**: kendi geri dönüşü = **370 kodu** (main `3d63b45`
  kaynağı + yalnız sürüm alanları).
- Ambalaj **469 / 470** (geri dönüş kodu 467), derin **471–482** (32. düzenin her numarasının 16 fazlası: 370 kodu 471, 356 kodu 472 …
  124 kodu 482). **372–466 terk**: 435 / 436 ve 451 / 452 derlenmiş terk (HTML'leri değiştirilmez); 437–450 ve 453–466 hiç derlenmedi.
- 467 yayınlandıktan sonra 371 / 436 / 452 KULLANILAMAZ (hepsi 467'den küçük). 356 koduna derin **472**; 329 koduna derin **473**.
- **GERÇEK YAYINDA 468'den 467'ye OTOMATİK dönüş YOK** (467 < 468). Üç özellik yeniden istenirse 468'den büyük yeni numarayla derlenir.
- Yalnız TEK bir özelliği geri alan hazır aday YOK; gerekirse ayrıca derlenip sınanır (o günkü en yüksek numaradan büyük numarayla).
- Eşikler değişmez: 0a 186, 4a 283, **5a 293 ZORUNLU** (kapı değişikliği yok).
- Derin numaraların **hiçbiri derlenmedi**; derlenip SINANMADAN hazır sayılmaz.

| Sıra | İş | Aday | Kendi geri dönüşü | Geri dönüşün kodu | Sunucu | Geri dönüş sırası |
|---|---|---|---|---|---|---|
| 0–10 | (yirmi yedinci düzendeki gibi; 10 = 370 yayında) | 370 | 371 (356 kodu) | 356 | yok | yirmi yedinci düzen tablosu |
| **11** | **Birleşik son aday: açılış giriş kapısı + renk açı fotoğrafları + üretim silme koruması** | **1.744.467** | **1.744.468** (370 kodu) | 1.744.370 | `urun-renk-gorselleri.sql` (açı fotoğrafları; kurulmazsa özellik kapalı, sebebi yazılı) · `199-uretim-silme-koruma-uygula.sql` (silme koruması). İkisi ayrı onay; 196 zaten canlı (kapı 293). Geçiş koşulu: **199 kurulup doğrulanana kadar gerçek firmada üretim silinmez** (`test/inceleme/birlesik-467/OKU.md` "Geçiş planı") | `surum.json` → 468 (468 HTML'i önce main'de olmalı; bulut `public.surum` 468'den yüksek olmamalı). SQL geri almaları ayrı karar |
| 12 | Ambalaj | 1.744.469 | 1.744.470 | 1.744.467 | belirlenecek | belirlenecek |

| Derin numara | Kod | Ne zaman | Durum |
|---|---|---|---|
| 1.744.471 | 370 kodu | 469 (ambalaj) yayınlandıktan sonra 467'yi de geri almak (468 artık küçük) | derlenmedi |
| 1.744.472 | 356 kodu | 467 yayınlandıktan sonra 356 koduna (371 artık küçük) | derlenmedi |
| 1.744.473 | 329 kodu | 370 sonrası 329 koduna (357 küçük) | derlenmedi |
| 1.744.474 | 317 kodu | 317 koduna (330 küçük) | derlenmedi |
| 1.744.475 | 306 kodu | 306 koduna (318 küçük) | derlenmedi |
| 1.744.476 | 293 kodu | reçete kopyalama düzeltmelerini geri almak (307 küçük) | derlenmedi |
| 1.744.477 | 283 kodu | 196 istemcisini geri almak (294 küçük) | **AYRILMIŞ — henüz hazırlanmadığı için şu an KULLANILAMAZ** |
| 1.744.478 | 221 kodu | dört bölüm kapanışını geri almak (178 kuruluysa ÖNCE 178 geri al) | derlenmedi |
| 1.744.479 | 219 kodu | plan kaydını geri almak (174 geri al) | derlenmedi |
| 1.744.480 | 217 kodu | Proses Planlamayı geri almak | derlenmedi |
| 1.744.481 | 186 kodu | #401'i geri almak | derlenmedi |
| 1.744.482 | 124 kodu | #400'ün TAM geri dönüşü | derlenmedi |

`test/birim-surum-sirasi.js` bu düzeni denetler.

## Tablo — 9 Aralık, otuzuncu düzen (GEÇERSİZ, otuz birinci ve otuz üçüncü düzenle değişti; kayıt için)

Otuzuncu düzen (9 Aralık, renk açı fotoğrafları — bekleyen yazma düzeltmesi): **370 yayında** (PR #420, main `3d63b45`). İnceleme
(PR #421) üzerine istemci yine değişti: ilk yazma isteği sunucuda beklerken (ekleme: satır kuralının danışma kilidi; silme: satır
kilidi) doğrulama okuması önce dönebiliyor; 401 bu durumda "ulaşmadı / kaydedilmedi" diyordu. 417'de doğrulama okuması YALNIZ olumlu
sonucu kanıtlar (ekleme: satır göründü; silme: satır yok); kesin ret yalnız sunucunun kodlu yanıtıdır; kalan her durum "şu an
görünmüyor / görünüyor — sonuç belirsiz", bekleyen kart ve arka planda yeniden denetim. Kod değiştiği için **401 / 402 AYNI NUMARAYLA
kullanılmaz** (e5d794d'de derlenip commit'lendi, hiç yayınlanmadı; commit'li HTML'ler DEĞİŞTİRİLMEDİ). Ayrıntı
`test/inceleme/renk-aci-417/OKU.md`.
- **417**: aday (401–416 ayrılmış / derlenmiş olduğundan ilk boş numara), sha256
  `ec98d09cc261cf4ae2d5e9e6c41753253b6494d77303a77249f9d801c399a04e`. **418**: kendi geri dönüşü = **370 kodu** (main `3d63b45` kaynağı
  + yalnız sürüm alanları; **derlendi** 9 Aralık, sha256 `52e02b55a62a4af2e75bc75f3c86db582b92e9651ee1f12368d0fd1e8051bd10`; 370
  HTML'inden farkı yalnız `<title>`, `SURUM`, `SURUM_NOTU`, hata ekranındaki sürüm ve yeni `SURUM_GECMISI` kaydı —
  `test/inceleme/renk-aci-417/fark-370-418.diff`, 9 değişen satır).
- **401–416 terk**: 401 (`f08b2a84…2aad`) ve 402 (`d53c307b…0362`) derlendi, yayınlanmaz; 403–416 hiç derlenmedi. 385–400 terk
  (yirmi dokuzuncu düzendeki gibi).
- Sunucu dosyası `urun-renk-gorselleri.sql` 401 turundakiyle AYNI (sha256 `b320cce2…097b`); okuma erişimi 9 Aralık'ta karara bağlandı (ana fotoğrafla aynı; bugünkü SQL okumada uyumlu, vitrin farkı ayrı)
  (`test/inceleme/renk-aci-417/OKUMA-ERISIMI-ONERI.md`).
- Ambalaj **419 / 420** (geri dönüş kodu 417); derin **421–432** (aşağıda). 417 yayınlandıktan sonra 356 koduna derin **422**.
- 418'e dönülünce sunucudaki açı fotoğrafları SİLİNMEZ (görünmez). Cihazlar küçük numaraya kendiliğinden DÖNMEZ.
- Sürüm kapısı değişmez. Eşikler değişmez: 0a 186, 4a 283, **5a 293 ZORUNLU**. Yeni numaraların hepsi 293'ten büyük.
- Derin numaraların **hiçbiri derlenmedi**; derlenip SINANMADAN hazır sayılmaz.

| Sıra | İş | Aday | Kendi geri dönüşü | Geri dönüşün kodu | Sunucu | Geri dönüş sırası |
|---|---|---|---|---|---|---|
| 0–9 | (yirmi yedinci düzendeki gibi) | … | … | … | yok | yirmi yedinci düzen tablosu |
| 10 | Stok kartında tedarikçi kodu (**YAYINDA**, PR #420) | 1.744.370 | 1.744.371 (356 kodu; main'de) | 1.744.356 | yok | `surum.json` → 371 (tedarikçi koşuluyla) |
| **11** | **Stok kartında renk açı fotoğrafları** | **1.744.417** | **1.744.418** (370 kodu) | 1.744.370 | `urun-renk-gorselleri.sql` (ayrı, isteğe bağlı; geri alması tabloyu silmez) | `surum.json` → 418 (418 HTML'i önce main'de olmalı; bulut `public.surum` 418'den yüksek olmamalı); açılar sunucuda kalır |
| 12 | Ambalaj | 1.744.419 | 1.744.420 | 1.744.417 | belirlenecek | belirlenecek |

| Derin numara | Kod | Ne zaman | Durum |
|---|---|---|---|
| 1.744.421 | 370 kodu | 419 (ambalaj) yayınlandıktan sonra 417'yi de geri almak (418 artık küçük) | derlenmedi |
| 1.744.422 | 356 kodu | 417 yayınlandıktan sonra 356 koduna (371 artık küçük) | derlenmedi |
| 1.744.423 | 329 kodu | 329 koduna (357 küçük) | derlenmedi |
| 1.744.424 | 317 kodu | 317 koduna (330 küçük) | derlenmedi |
| 1.744.425 | 306 kodu | 306 koduna (318 küçük) | derlenmedi |
| 1.744.426 | 293 kodu | reçete kopyalama düzeltmelerini geri almak (307 küçük) | derlenmedi |
| 1.744.427 | 283 kodu | 196 istemcisini geri almak (294 küçük) | **AYRILMIŞ — henüz hazırlanmadığı için şu an KULLANILAMAZ** |
| 1.744.428 | 221 kodu | dört bölüm kapanışını geri almak (178 kuruluysa ÖNCE 178 geri al) | derlenmedi |
| 1.744.429 | 219 kodu | plan kaydını geri almak (174 geri al) | derlenmedi |
| 1.744.430 | 217 kodu | Proses Planlamayı geri almak | derlenmedi |
| 1.744.431 | 186 kodu | #401'i geri almak | derlenmedi |
| 1.744.432 | 124 kodu | #400'ün TAM geri dönüşü | derlenmedi |

`test/birim-surum-sirasi.js` bu düzeni denetler (0 kaldı; 401–416'nın 417'den küçük olduğu ve 401 / 402'nin yerini 417 / 418'in aldığı
ayrıca denetlenir). Aşağıdaki yirmi dokuzuncu düzen metninde geçen 401–416 numaraları artık KULLANILMAZ.

## Tablo — 9 Aralık, yirmi dokuzuncu düzen (GEÇERSİZ, otuzuncu düzenle değişti; kayıt için)

Yirmi dokuzuncu düzen (9 Aralık, renk açı fotoğrafları — inceleme düzeltmesi): **370 yayında** (PR #420, main `3d63b45`). İnceleme
(PR #421) üzerine istemci değişti: yanıt kaybında ekleme / silme sonucu sunucudan okunarak doğrulanır, doğrulanamazsa "sonuç belirsiz"
denir; `urun-renk-gorselleri.sql` tablo yetkilerini SELECT / INSERT / UPDATE / DELETE ile sınırlar (TRUNCATE, REFERENCES, TRIGGER açıkça
kaldırılır). Kod değiştiği için **385 / 386 AYNI NUMARAYLA kullanılmaz**: ikisi de 4a051f4'te derlenip commit'lendi (hiç yayınlanmadı,
`surum.json`'a girmedi) ama bir cihazın 385'i görmüş olma ihtimali sıfır kabul edilmez; yeni numara bütün eski numaralardan büyük
seçilir. Ayrıntı `test/inceleme/renk-aci-401/OKU.md`.
- **401**: aday (385–400 ayrılmış / derlenmiş olduğundan ilk boş numara). **402**: kendi geri dönüşü = **370 kodu** (main `3d63b45`
  kaynağı + yalnız sürüm alanları; **derlendi** 9 Aralık, sha256 `d53c307b1d0fad0096b3f44cc28b3f81cf210a4f26ae8bc45055aaaa3a240362`;
  370 HTML'inden farkı yalnız `<title>`, `SURUM`, `SURUM_NOTU`, hata ekranındaki sürüm ve yeni `SURUM_GECMISI` kaydı —
  `test/inceleme/renk-aci-401/fark-370-402.diff`). 401 sha256 `f08b2a84c50ace132014ceafebec9e07726a1ab945c71a259e63c43171582aad`.
- **385–400 terk**: 385 (`90ffe24c…67cc`) ve 386 (`06b9533d…2e6f`) derlendi, commit'li HTML'ler DEĞİŞTİRİLMEDİ, yayınlanmaz; 387–400 hiç
  derlenmedi.
- Ambalaj **403 / 404** (geri dönüş kodu 401); derin **405–416** (aşağıda). 401 yayınlandıktan sonra 356 koduna derin **406**.
- 402'ye dönülünce sunucudaki açı fotoğrafları SİLİNMEZ (görünmez); tabloyu kapatmak ayrı karar (`urun-renk-gorselleri-geri-al.sql`,
  tabloyu silmez). Cihazlar küçük numaraya kendiliğinden DÖNMEZ: 402'den sonra özellik ancak 402'den büyük yeni bir sürümle döner.
- Sunucu dosyası istemciden bağımsız (yirmi sekizinci düzendeki gibi). Sürüm kapısı değişmez.
- Eşikler değişmez: 0a 186, 4a 283, **5a 293 ZORUNLU**. Yeni numaraların hepsi 293'ten büyük.
- Derin numaraların **hiçbiri derlenmedi**; derlenip SINANMADAN hazır sayılmaz.

| Sıra | İş | Aday | Kendi geri dönüşü | Geri dönüşün kodu | Sunucu | Geri dönüş sırası |
|---|---|---|---|---|---|---|
| 0–9 | (yirmi yedinci düzendeki gibi) | … | … | … | yok | yirmi yedinci düzen tablosu |
| 10 | Stok kartında tedarikçi kodu (**YAYINDA**, PR #420) | 1.744.370 | 1.744.371 (356 kodu; main'de) | 1.744.356 | yok | `surum.json` → 371 (tedarikçi koşuluyla) |
| **11** | **Stok kartında renk açı fotoğrafları** | **1.744.401** | **1.744.402** (370 kodu) | 1.744.370 | `urun-renk-gorselleri.sql` (ayrı, isteğe bağlı; geri alması tabloyu silmez) | `surum.json` → 402 (402 HTML'i önce main'de olmalı; bulut `public.surum` 402'den yüksek olmamalı); açılar sunucuda kalır |
| 12 | Ambalaj | 1.744.403 | 1.744.404 | 1.744.401 | belirlenecek | belirlenecek |

| Derin numara | Kod | Ne zaman | Durum |
|---|---|---|---|
| 1.744.405 | 370 kodu | 403 (ambalaj) yayınlandıktan sonra 401'i de geri almak (402 artık küçük) | derlenmedi |
| 1.744.406 | 356 kodu | 401 yayınlandıktan sonra 356 koduna (371 artık küçük) | derlenmedi |
| 1.744.407 | 329 kodu | 329 koduna (357 küçük) | derlenmedi |
| 1.744.408 | 317 kodu | 317 koduna (330 küçük) | derlenmedi |
| 1.744.409 | 306 kodu | 306 koduna (318 küçük) | derlenmedi |
| 1.744.410 | 293 kodu | reçete kopyalama düzeltmelerini geri almak (307 küçük) | derlenmedi |
| 1.744.411 | 283 kodu | 196 istemcisini geri almak (294 küçük) | **AYRILMIŞ — henüz hazırlanmadığı için şu an KULLANILAMAZ** |
| 1.744.412 | 221 kodu | dört bölüm kapanışını geri almak (178 kuruluysa ÖNCE 178 geri al) | derlenmedi |
| 1.744.413 | 219 kodu | plan kaydını geri almak (174 geri al) | derlenmedi |
| 1.744.414 | 217 kodu | Proses Planlamayı geri almak | derlenmedi |
| 1.744.415 | 186 kodu | #401'i geri almak | derlenmedi |
| 1.744.416 | 124 kodu | #400'ün TAM geri dönüşü | derlenmedi |

`test/birim-surum-sirasi.js` bu düzeni denetler (0 kaldı; 385–400'ün 401'den küçük olduğu ve 385 / 386'nın yerini 401 / 402'nin aldığı
ayrıca denetlenir). Aşağıdaki yirmi sekizinci düzen metninde geçen 385–400 numaraları artık KULLANILMAZ.

## Tablo — 9 Aralık, yirmi sekizinci düzen (GEÇERSİZ, yirmi dokuzuncu düzenle değişti; kayıt için)

Yirmi sekizinci düzen (9 Aralık, renk açı fotoğrafları): **370 yayında** (PR #420, main `3d63b45`). Yeni iş: stok kartında renk başına en
fazla 5 açı fotoğrafı (kart + katalog). İstemci + **ayrı, isteğe bağlı sunucu dosyası** `urun-renk-gorselleri.sql` (yeni tablo; kurulmadan
özellik kapalı ve sebebi yazılı; 386 ve eski istemciler tabloyu bilmez, etkilenmez). Ayrıntı `test/inceleme/renk-aci-385/OKU.md`.
- **385**: aday (372–384 ayrılmış olduğundan ilk boş numara; 372–384 hiç derlenmedi). **386**: kendi geri dönüşü = **370 kodu** (main
  `3d63b45` kaynağı + yalnız sürüm alanları; **derlendi** 9 Aralık, sha256 `06b9533d21520aac32a3d317f2d627080e0805e64eaeef0fc943a2cb8e7b2e6f`;
  370 HTML'inden farkı yalnız `<title>`, `SURUM`, `SURUM_NOTU`, hata ekranındaki sürüm ve yeni `SURUM_GECMISI` kaydı).
- 385, eski ambalaj (372 / 373) ve derin (374–384) numaralarından büyük → ambalaj **387 / 388** (geri dönüş kodu 385), derin
  **389–400** (370 kodu için yeni 389: ambalaj yayınlandıktan sonra 386 küçük kalır; 356 kodu 390). **372–384 terk** (hiç derlenmedi).
- 385 yayınlandıktan sonra 356 koduna dönmek için 371 KULLANILAMAZ (371 < 385), derin **390**; 329 koduna derin **391**.
- 386'ya dönülünce sunucudaki açı fotoğrafları SİLİNMEZ (görünmez); tabloyu kapatmak ayrı karar (`urun-renk-gorselleri-geri-al.sql`,
  tabloyu silmez). Cihazlar küçük numaraya kendiliğinden DÖNMEZ: 386'dan sonra özellik ancak 386'dan büyük yeni bir sürümle döner.
- Sunucu dosyası istemciden bağımsız: önce istemci (385) yayınlanıp tablo sonra kurulabilir (o arada özellik "kapalı" yazar) ya da tersi
  (tablo kurulu, 370 / 386 onu okumaz). Sürüm kapısı değişmez.
- Eşikler değişmez: 0a 186, 4a 283, **5a 293 ZORUNLU**. Yeni numaraların hepsi 293'ten büyük.
- Derin numaraların **hiçbiri derlenmedi**; derlenip SINANMADAN hazır sayılmaz.
- 371'in tedarikçi koşulu (yirmi yedinci düzen) 370 en yüksekken geçerliydi; 385 yayınlanırsa 371 zaten seçilemez.

| Sıra | İş | Aday | Kendi geri dönüşü | Geri dönüşün kodu | Sunucu | Geri dönüş sırası |
|---|---|---|---|---|---|---|
| 0–9 | (yirmi yedinci düzendeki gibi) | … | … | … | yok | yirmi yedinci düzen tablosu |
| 10 | Stok kartında tedarikçi kodu (**YAYINDA**, PR #420) | 1.744.370 | 1.744.371 (356 kodu; main'de) | 1.744.356 | yok | `surum.json` → 371 (tedarikçi koşuluyla) |
| **11** | **Stok kartında renk açı fotoğrafları** | **1.744.385** | **1.744.386** (370 kodu) | 1.744.370 | `urun-renk-gorselleri.sql` (ayrı, isteğe bağlı; geri alması tabloyu silmez) | `surum.json` → 386 (386 HTML'i önce main'de olmalı; bulut `public.surum` 386'dan yüksek olmamalı); açılar sunucuda kalır |
| 12 | Ambalaj | 1.744.387 | 1.744.388 | 1.744.385 | belirlenecek | belirlenecek |

| Derin numara | Kod | Ne zaman | Durum |
|---|---|---|---|
| 1.744.389 | 370 kodu | 387 (ambalaj) yayınlandıktan sonra 385'i de geri almak (386 artık küçük) | derlenmedi |
| 1.744.390 | 356 kodu | 385 yayınlandıktan sonra 356 koduna (371 artık küçük) | derlenmedi |
| 1.744.391 | 329 kodu | 329 koduna (357 küçük) | derlenmedi |
| 1.744.392 | 317 kodu | 317 koduna (330 küçük) | derlenmedi |
| 1.744.393 | 306 kodu | 306 koduna (318 küçük) | derlenmedi |
| 1.744.394 | 293 kodu | reçete kopyalama düzeltmelerini geri almak (307 küçük) | derlenmedi |
| 1.744.395 | 283 kodu | 196 istemcisini geri almak (294 küçük) | **AYRILMIŞ — henüz hazırlanmadığı için şu an KULLANILAMAZ** |
| 1.744.396 | 221 kodu | dört bölüm kapanışını geri almak (178 kuruluysa ÖNCE 178 geri al) | derlenmedi |
| 1.744.397 | 219 kodu | plan kaydını geri almak (174 geri al) | derlenmedi |
| 1.744.398 | 217 kodu | Proses Planlamayı geri almak | derlenmedi |
| 1.744.399 | 186 kodu | #401'i geri almak | derlenmedi |
| 1.744.400 | 124 kodu | #400'ün TAM geri dönüşü | derlenmedi |

`test/birim-surum-sirasi.js` bu düzeni denetler (0 kaldı). Aşağıdaki yirmi yedinci düzen metninde geçen 372–384 numaraları artık KULLANILMAZ.

## Tablo — 10 Aralık, otuz ikinci düzen (GEÇERSİZ, otuz üçüncü düzenle değişti; açılış dalında geçerliydi; kayıt için)

Otuz ikinci düzen (10 Aralık, açılış giriş kapısı): **370 yayında** (main `3d63b45`). Yeni iş: açılışta giriş kararı verilene kadar yalnız
"Yükleniyor" (menü, site yoklaması, giriş gereken firmada açılış yazması yok). Yalnız istemci; sunucu paketi YOK.
- Öbür dallar (yayınlanmadı) 385–436'yı DERLEDİ (renk açı 385 / 386, 401 / 402, 417 / 418; üretim silme 433 / 434; birleşik aday 435 / 436 —
  PR #423) ve 437–450'yi AYIRDI (birleşik dalın ambalaj 437 / 438 ve derin 439–450 numaraları). Bu dalda hiçbiri yok.
- **451**: aday (ilk boş numara). **452**: kendi geri dönüşü = **370 kodu** (main `3d63b45` kaynağı + yalnız sürüm alanları).
- Ambalaj **453 / 454** (geri dönüş kodu 451), derin **455–466** (370 kodu için yeni 455: ambalaj yayınlandıktan sonra 452 küçük kalır;
  356 kodu 456 … 124 kodu 466). Bu dal açısından **372–450 terk** (372–384 hiç derlenmedi; 385–450 öbür dallarda).
- 451 yayınlandıktan sonra 356 koduna 371 KULLANILAMAZ (371 < 451), derin **456**; 329 koduna derin **457**.
- 452, 436'dan büyük: 436'ya dönülmüş (sınama) cihaz da 452'ye geçer — 452 435'i İÇERMEZ (370 kodu).
- Eşikler değişmez: 0a 186, 4a 283, **5a 293 ZORUNLU**.
- Derin numaraların **hiçbiri derlenmedi**; derlenip SINANMADAN hazır sayılmaz.
- **BİRLEŞİK 435 ÖNCE YAYINLANIRSA BU TABLO GEÇERSİZ:** giriş kapısı 435'in kaynağı (PR #423 dalı) üstüne alınır ve o gün görülen en yüksek
  numaradan büyük **yeni numarayla yeniden derlenir**; 451 / 452 HTML'leri kullanılamaz (451 435'i içermez — yayınlanırsa renk açı ve silme
  korumasının arayüzünü geri alır; 452 = 370 kodu, 435'i açmış cihazı 370'e döndürür). Geri dönüş kodu o zaman 435 olur, numaralar o dalın
  tablosunda yeniden düzenlenir. Tersine giriş kapısı önce yayınlanırsa birleşik aday 451'in üstüne alınıp yeniden numaralanır.

| Sıra | İş | Aday | Kendi geri dönüşü | Geri dönüşün kodu | Sunucu | Geri dönüş sırası |
|---|---|---|---|---|---|---|
| 0–10 | (yirmi yedinci düzendeki gibi; 10 = 370 yayında) | 370 | 371 (356 kodu) | 356 | yok | yirmi yedinci düzen tablosu |
| **11** | **Açılış giriş kapısı** | **1.744.451** | **1.744.452** (370 kodu) | 1.744.370 | yok | `surum.json` → 452 (452 HTML'i önce main'de olmalı; bulut `public.surum` 452'den yüksek olmamalı) |
| 12 | Ambalaj | 1.744.453 | 1.744.454 | 1.744.451 | belirlenecek | belirlenecek |

| Derin numara | Kod | Ne zaman | Durum |
|---|---|---|---|
| 1.744.455 | 370 kodu | 453 (ambalaj) yayınlandıktan sonra 451'i de geri almak (452 artık küçük) | derlenmedi |
| 1.744.456 | 356 kodu | 451 yayınlandıktan sonra 356 koduna (371 artık küçük) | derlenmedi |
| 1.744.457 | 329 kodu | 370 sonrası 329 koduna (357 küçük) | derlenmedi |
| 1.744.458 | 317 kodu | 317 koduna (330 küçük) | derlenmedi |
| 1.744.459 | 306 kodu | 306 koduna (318 küçük) | derlenmedi |
| 1.744.460 | 293 kodu | reçete kopyalama düzeltmelerini geri almak (307 küçük) | derlenmedi |
| 1.744.461 | 283 kodu | 196 istemcisini geri almak (294 küçük) | **AYRILMIŞ — henüz hazırlanmadığı için şu an KULLANILAMAZ** |
| 1.744.462 | 221 kodu | dört bölüm kapanışını geri almak (178 kuruluysa ÖNCE 178 geri al) | derlenmedi |
| 1.744.463 | 219 kodu | plan kaydını geri almak (174 geri al) | derlenmedi |
| 1.744.464 | 217 kodu | Proses Planlamayı geri almak | derlenmedi |
| 1.744.465 | 186 kodu | #401'i geri almak | derlenmedi |
| 1.744.466 | 124 kodu | #400'ün TAM geri dönüşü | derlenmedi |

## Tablo — 9 Aralık, yirmi yedinci düzen (GEÇERSİZ, yirmi sekizinci düzenle değişti; kayıt için)

Yirmi yedinci düzen (9 Aralık, tedarikçi kodu): **356 yayında** (PR #418, main `591a012`). Yeni iş: stok kartında tedarikçi kodu
(alışta görünür, aramada bulunur). Yalnız istemci; sunucu paketi YOK (kod ürünün `ek` alanında, SQL gerekmez).
- **370**: aday (358–369 ayrılmış olduğundan ilk boş numara; 358–369 hiç derlenmedi). **371**: kendi geri dönüşü = **356 kodu** (main
  `591a012` kaynağı + yalnız sürüm alanları; **derlendi** 9 Aralık, sha256 `0bf17771c9b22a193c93ce89eea12fa46dc884115ecd93b4f32890772bea7988`;
  356 HTML'inden farkı yalnız `<title>`, `SURUM`, `SURUM_NOTU`, hata ekranındaki sürüm ve yeni `SURUM_GECMISI` kaydı — `test/inceleme/tedarikci-kodu-370/`).
- 370, eski ambalaj (358 / 359) ve derin (360–369) numaralarından büyük → ambalaj **372 / 373** (geri dönüş kodu 370), derin
  **374–384** (356 kodu için yeni 374: ambalaj yayınlandıktan sonra 371 küçük kalır). **358–369 terk** (hiç derlenmedi).
- 370 yayınlandıktan sonra 329 koduna dönmek için 357 KULLANILAMAZ (357 < 370), derin **375**; 317 koduna derin **376**.
- Eşikler değişmez: 0a 186, 4a 283, **5a 293 ZORUNLU**. Yeni numaraların hepsi 293'ten büyük.
- Derin numaraların **hiçbiri derlenmedi**; derlenip SINANMADAN hazır sayılmaz.
- **371 geri dönüşünün KOŞULU — 371 kullanılırken ürünlerin tedarikçisi DEĞİŞTİRİLMEMELİ.** 371 kodu alanı tanımaz, göstermez ve
  temizlemez: 370'te girilen kod kayıtta KALIR (ölçüldü), 371'de tedarikçisi değiştirilen üründe de ESKİ tedarikçinin kodu kalır. Alanı
  yeniden gösteren bir sürüme geçildiğinde bu kod yeni tedarikçininmiş gibi görünür (kartta ve o tedarikçiden alışta). 371 sırasında
  tedarikçisi değiştirilen ürün olduysa, o ürünün tedarikçi kodu DOĞRULANMADAN kullanılmamalı (yeni tedarikçiye ait değilse kartta
  düzeltilmeli / silinmeli). Otomatik düzeltme yok (`test/inceleme/tedarikci-kodu-370/OKU.md` §5).
- Cihazlar küçük numaraya kendiliğinden DÖNMEZ: 371 yayına alındıktan sonra 370 yeniden etkinleştirilemez (370 < 371). Özellik geri
  getirilecekse 371'den BÜYÜK, uygun numaralı yeni bir sürüm derlenip sınanmalı (numara o gün 167'ye göre verilir). Ölçümdeki C aşaması
  370 HTML'ini sınamada doğrudan açar; yayın yolu değildir.
- Derin **374** (356 kodu) ve 375–384 **derlenmedi, sınanmadı — hazır geri dönüş DEĞİL**; gerekirse önce derlenip sınanır.

| Sıra | İş | Aday | Kendi geri dönüşü | Geri dönüşün kodu | Sunucu | Geri dönüş sırası |
|---|---|---|---|---|---|---|
| 0–8 | (yirmi altıncı düzendeki gibi) | … | … | … | yok | yirmi altıncı düzen tablosu |
| 9 | Birleşik aday: aramalı listeler + 329 (**YAYINDA**, PR #418) | 1.744.356 | 1.744.357 (329 kodu; main'de) | 1.744.329 | yok | `surum.json` → 357 |
| **10** | **Stok kartında tedarikçi kodu** | **1.744.370** | **1.744.371** (356 kodu) | 1.744.356 | yok | `surum.json` → 371 (371 HTML'i önce main'de olmalı; bulut `public.surum` 371'den yüksek olmamalı); **371 kullanılırken tedarikçi değiştirilmemeli, değiştirildiyse kod doğrulanmadan kullanılmamalı** |
| 11 | Ambalaj | 1.744.372 | 1.744.373 | 1.744.370 | belirlenecek | belirlenecek |

| Derin numara | Kod | Ne zaman | Durum |
|---|---|---|---|
| 1.744.374 | 356 kodu | 372 (ambalaj) yayınlandıktan sonra 370'i de geri almak (371 artık küçük) | derlenmedi |
| 1.744.375 | 329 kodu | 370 yayınlandıktan sonra 329 koduna (357 artık küçük) | derlenmedi |
| 1.744.376 | 317 kodu | 356 / 370 yayınlandıktan sonra 317 koduna (330 artık küçük) | derlenmedi |
| 1.744.377 | 306 kodu | 329 sonrası 306 koduna (318 küçük) | derlenmedi |
| 1.744.378 | 293 kodu | reçete kopyalama düzeltmelerini geri almak (307 küçük) | derlenmedi |
| 1.744.379 | 283 kodu | 196 istemcisini geri almak (294 küçük) | **AYRILMIŞ — henüz hazırlanmadığı için şu an KULLANILAMAZ** |
| 1.744.380 | 221 kodu | dört bölüm kapanışını geri almak (178 kuruluysa ÖNCE 178 geri al) | derlenmedi |
| 1.744.381 | 219 kodu | plan kaydını geri almak (174 geri al) | derlenmedi |
| 1.744.382 | 217 kodu | Proses Planlamayı geri almak | derlenmedi |
| 1.744.383 | 186 kodu | #401'i geri almak | derlenmedi |
| 1.744.384 | 124 kodu | #400'ün TAM geri dönüşü | derlenmedi |

`test/birim-surum-sirasi.js` bu düzeni denetler (90 denetim, 45057 zincir adımı, 0 kaldı). Aşağıdaki yirmi altıncı düzen metninde geçen
358–369 numaraları artık KULLANILMAZ.

## Tablo — 9 Aralık, yirmi altıncı düzen (GEÇERSİZ, yirmi yedinci düzenle değişti; kayıt için)

Yirmi altıncı düzen (9 Aralık, birleşik aday): kullanıcı onayıyla **#416 main'e birleşti** (baş `140e197`, birleştirme commit'i
`22253a2`). Sitede 329 ve 330 HTML'leri var (sha256 329 `48e65f45…ff3f75`, 330 `bafca283…883d`), `surum.json` **317**: 329
ETKİNLEŞTİRİLMEDİ. Bu dal (`claude/recete-arama-listeleri`, #417) main'le birleştirildi; birleşik kod = 329 kart birleştirme düzeltmesi +
aramalı listeler. Yalnız istemci; sunucu paketi YOK.
- **Birleşme kaydı (9 Aralık):** #417 kullanıcı onayıyla yalnız baş `788f584fd2a873d55936213777cfe61c664d1305` ile birleşti → main
  `39bf294`. 342 HTML'i birleşmeden önce dağıtımdan çıkarıldı (geçmişte `f31f5a7`). Sitede tam sha256: 356
  `2d52d166ed0c4a69df19a8d44c49ad99aec20c68dde2af6926ea463551e1b390`, 357 `ce9c9406570f448f2f21611e57defaf77dbaef46b5bf054051567e54e58d4917`;
  `surum.json` 317. Etkinleştirme (9. sıra: `surum.json` → 356) ayrı onayla; geri dönüşü 357.
- **Numara kuralı:** 342 bu dalda main'den (317) derlenip commit'lenmişti ve 329'u içermez. `yap.sh` commit'li bir HTML'in kaynağı
  değişmişse üstüne yazmayı reddeder; bu belgedeki yerleşik uygulama da "commit'li olduğundan üstüne yazılmaz, yeni numara alınır"
  (on ikinci, on beşinci… yirminci düzen). Bu yüzden 342 AYNI NUMARAYLA YENİDEN DERLENMEZ. 342'nin "yayınlanmadı, aynı numara kalır"
  diye yazılmış hâli (25. düzen metni, eski OKU.md ve PR #417 gövdesi) yanlıştı ve düzeltildi.
- **356**: birleşik aday (343–355 ayrılmış olduğundan ilk boş numara). **357**: kendi geri dönüşü = **329 kodu** (main `22253a2`
  kaynağı + yalnız sürüm alanları).
- **342 terk** (derlendi, commit'li, 329'suz; sitede yok, hiç yayınlanmadı). **343–355 terk** (hiç derlenmedi).
- Ambalaj **358 / 359**, derin **360–369** (329 kodu için yeni 360).
- **329'u ayrıca etkinleştirmek zorunlu değil.** 317 canlıyken doğrudan 356 yayınlanırsa: 357 (329 kodu) 356'dan yeni, geçerli geri
  dönüş — ama 329 kodu hiç canlı olmamış olur. 317 koduna dönmek gerekirse 330 KULLANILAMAZ (330 < 356), derin **361** (derlenmedi).
- Eşikler değişmez: 0a 186, 4a 283, **5a 293 ZORUNLU**. Yeni numaraların hepsi 293'ten büyük.
- Derin numaraların **hiçbiri derlenmedi**; derlenip SINANMADAN hazır sayılmaz.

| Sıra | İş | Aday | Kendi geri dönüşü | Geri dönüşün kodu | Sunucu | Geri dönüş sırası |
|---|---|---|---|---|---|---|
| 0–7 | (yirmi üçüncü düzendeki gibi; 7 = 317 yayında) | 317 | 318 (306 kodu) | 306 | yok | yirmi üçüncü düzen tablosu |
| 8 | Bekleyen kart bölünmesi (#416, main'de; isteğe bağlı ayrı etkinleştirme) | 1.744.329 | 1.744.330 (317 kodu; main'de) | 1.744.317 | yok | yirmi dördüncü düzen tablosu |
| **9** | **Birleşik aday: aramalı listeler + 329** | **1.744.356** | **1.744.357** (329 kodu) | 1.744.329 | yok | `surum.json` → 357 (357 HTML'i önce main'de olmalı; bulut `public.surum` 357'den yüksek olmamalı) |
| 10 | Ambalaj | 1.744.358 | 1.744.359 | 1.744.356 | belirlenecek | belirlenecek |

| Derin numara | Kod | Ne zaman | Durum |
|---|---|---|---|
| 1.744.360 | 329 kodu | 358 (ambalaj) yayınlandıktan sonra 356'yı geri almak (357 artık küçük) | derlenmedi |
| 1.744.361 | 317 kodu | 356 yayınlandıktan sonra 317 koduna dönmek (330 artık küçük) | derlenmedi |
| 1.744.362 | 306 kodu | 329 / 356 yayınlandıktan sonra 306 koduna (318 küçük) | derlenmedi |
| 1.744.363 | 293 kodu | reçete kopyalama düzeltmelerini geri almak (307 küçük) | derlenmedi |
| 1.744.364 | 283 kodu | 196 istemcisini geri almak (294 küçük) | **AYRILMIŞ — henüz hazırlanmadığı için şu an KULLANILAMAZ** |
| 1.744.365 | 221 kodu | dört bölüm kapanışını geri almak (178 kuruluysa ÖNCE 178 geri al) | derlenmedi |
| 1.744.366 | 219 kodu | plan kaydını geri almak (174 geri al) | derlenmedi |
| 1.744.367 | 217 kodu | Proses Planlamayı geri almak | derlenmedi |
| 1.744.368 | 186 kodu | #401'i geri almak | derlenmedi |
| 1.744.369 | 124 kodu | #400'ün TAM geri dönüşü | derlenmedi |

`test/birim-surum-sirasi.js` bu düzeni denetler (82 denetim, 20481 zincir adımı, 0 kaldı; 329 etkinleştirilmeden 356 yolu ayrıca
denetlenir). Aşağıdaki yirmi beşinci düzen metninde geçen 342–355 numaraları artık KULLANILMAZ.

## Tablo — 9 Aralık, yirmi beşinci düzen (GEÇERSİZ, yirmi altıncı düzenle değişti; kayıt için)

Yirmi beşinci düzen (9 Aralık, reçetede aramalı listeler): **317 canlıda** (main `1562adc`). 329 (bekleyen kart bölünmesi, PR #416) taslak,
yayınlanmadı. Yeni aday **1.744.342** — Yeni Reçete Satırı Ekle'deki renk eşleştirme ve "Hepsi →", Reçete şablonu ve Başka stoktan reçete
çek listeleri yazarak aranır (dal `claude/recete-arama-listeleri`). Yalnız istemci; sunucu paketi YOK.
- **342**: aday. 329–341 ayrılmış (329 / 330 #416'da derlendi; 331–341 hiç derlenmedi) → ilk boş numara 342.
- **Sıra 329'dan SONRA.** Bu dal main'den (317) açıldı ve 329'un kodunu İÇERMEZ. #416 önce birleşirse bu dal main'le güncellenir,
  342 yeniden derlenir ve kendi geri dönüşü **343, 329 kodundan** derlenir. 343 bu dalda DERLENMEDİ (kodu yayın sırasına bağlı).
  #416 hiç yayınlanmazsa sıranın yeniden düzenlenmesi gerekir (329 / 330 atlanır, 343 = 317 kodu); o karar ayrı.
- **342 HTML'i (bu dalın derlemesi) 329 düzeltmesini İÇERMEZ** (`receteBekleyenKartSatiriMi` 0). İkisi birlikte kullanılacaksa
  birleşik 342'de iki değişikliğin de bulunduğu, birim ve senaryolarla doğrulanmadan 342 YAYINA HAZIR SAYILMAZ. Birleşme sırası,
  çakışma çözümü ve kabul listesi: `test/inceleme/aramali-liste-342/OKU.md`.
- 342, eski ambalaj (331 / 332) ve derin (333–341) numaralarından büyük → **ambalaj 344 / 345, derin 346–355** (329 kodu için yeni 346).
  **331–341 terk**.
- 330 (317 kodu) yalnız 329 en yüksek görülen sürümken çalışır; 342 cihazlara ulaştıktan sonra 317 koduna dönüş derin **347** (derlenmedi).
- Eşikler değişmez: 0a 186, 4a 283, **5a 293 ZORUNLU**. Yeni numaraların hepsi 293'ten büyük.
- Derin numaraların **hiçbiri derlenmedi**; derlenip SINANMADAN hazır sayılmaz.

| Sıra | İş | Aday | Kendi geri dönüşü | Geri dönüşün kodu | Sunucu | Geri dönüş sırası |
|---|---|---|---|---|---|---|
| 0–7 | (yirmi üçüncü düzendeki gibi; 7 = 317 yayında) | 317 | 318 (306 kodu) | 306 | yok | yirmi üçüncü düzen tablosu |
| 8 | Bekleyen kart bölünmesi (#416) | 1.744.329 | 1.744.330 (317 kodu; #416'da hazır, sınandı) | 1.744.317 | yok | yirmi dördüncü düzen tablosu |
| **9** | **Reçetede aramalı listeler** | **1.744.342** | **1.744.343** (329 kodu; DERLENMEDİ — #416 birleşince) | 1.744.329 | yok | `surum.json` → 343 (343 HTML'i önce main'de olmalı; bulut `public.surum` 343'ten yüksek olmamalı) |
| 10 | Ambalaj | 1.744.344 | 1.744.345 | 1.744.342 | belirlenecek | belirlenecek |

| Derin numara | Kod | Ne zaman | Durum |
|---|---|---|---|
| 1.744.346 | 329 kodu | 344 (ambalaj) yayınlandıktan sonra 342'yi geri almak (343 artık küçük) | derlenmedi |
| 1.744.347 | 317 kodu | 342 yayınlandıktan sonra 329'u geri almak (330 artık küçük) | derlenmedi |
| 1.744.348 | 306 kodu | 329 yayınlandıktan sonra 317'yi geri almak (318 artık küçük) | derlenmedi |
| 1.744.349 | 293 kodu | reçete kopyalama düzeltmelerini geri almak (307 küçük) | derlenmedi |
| 1.744.350 | 283 kodu | 196 istemcisini geri almak (294 küçük) | **AYRILMIŞ — henüz hazırlanmadığı için şu an KULLANILAMAZ** |
| 1.744.351 | 221 kodu | dört bölüm kapanışını geri almak (178 kuruluysa ÖNCE 178 geri al) | derlenmedi |
| 1.744.352 | 219 kodu | plan kaydını geri almak (174 geri al) | derlenmedi |
| 1.744.353 | 217 kodu | Proses Planlamayı geri almak | derlenmedi |
| 1.744.354 | 186 kodu | #401'i geri almak | derlenmedi |
| 1.744.355 | 124 kodu | #400'ün TAM geri dönüşü | derlenmedi |

`test/birim-surum-sirasi.js` bu düzeni denetler (78 denetim, 20481 zincir adımı, 0 kaldı). Aşağıdaki yirmi dördüncü düzen metninde geçen
331–341 numaraları artık KULLANILMAZ.

## Tablo — 9 Aralık, yirmi dördüncü düzen (GEÇERSİZ, yirmi beşinci düzenle değişti; kayıt için)

Yirmi dördüncü düzen (9 Aralık, bekleyen kart bölünmesi): **317 canlıda** (main `1562adc`, `surum.json` 317, PR #415). 318 (= 306 kodu)
main'de. Yeni aday **1.744.329** — kopyada pozisyonu açılamayan kartın satırları renk seçilince kaynaktaki kartına yazılır, ayrı kart
oluşmaz (dal `claude/recete-kart-birlesme`). Yalnız istemci; sunucu paketi YOK.
- **329**: aday. 319–328 ayrılmıştı (ambalaj 319 / 320, derin 321–328); hiçbiri derlenmedi (depoda ve hiçbir dalda HTML yok, hiçbir dalın
  `SURUM`'u 317'den yüksek değil — 9 Aralık denetimi) → ilk boş numara 329.
- **330**: 329'un kendi geri dönüşü = **1.744.317 kodu** (317 kaynağı `1562adc` + yalnız sürüm alanlarından `yap.sh` ile; 317 HTML'ine fark
  9 satır / 5 yer, sürüm satırları çıkarılınca iki dosyanın özeti aynı; sha256 `bafca28392100ee19d7bfea20c7701f57e024cdae084b9eb98c6f64eaf41883d`;
  kanıt `test/inceleme/kart-birlesme-329/`).
- 329, eski ambalaj ve derin numaralarından büyük → **ambalaj 331 / 332, derin 333–341** (317 kodu için yeni 333). **319–328 terk**.
- 318 (306 kodu) yalnız 317 en yüksek görülen sürümken çalışır; 329 cihazlara ulaştıktan sonra 306 koduna dönüş derin **334** (derlenmedi).
- Eşikler değişmez: 0a 186, 4a 283, **5a 293 ZORUNLU**. Yeni numaraların hepsi 293'ten büyük.
- Derin numaraların **hiçbiri derlenmedi**; derlenip SINANMADAN hazır sayılmaz.

| Sıra | İş | Aday | Kendi geri dönüşü | Geri dönüşün kodu | Sunucu | Geri dönüş sırası |
|---|---|---|---|---|---|---|
| 0–7 | (yirmi üçüncü düzendeki gibi; 7 = 317 yayında) | 317 | 318 (306 kodu) | 306 | yok | aşağıdaki yirmi üçüncü düzen tablosu |
| **8** | **Bekleyen kart bölünmesi** | **1.744.329** | **1.744.330** (317 kodu; HAZIR, sınandı) | 1.744.317 | yok | `surum.json` → 330 (330 HTML'i önce main'de olmalı; bulut `public.surum` 330'dan yüksek olmamalı) |
| 9 | Ambalaj | 1.744.331 | 1.744.332 | 1.744.329 | belirlenecek | belirlenecek |

| Derin numara | Kod | Ne zaman | Durum |
|---|---|---|---|
| 1.744.333 | 317 kodu | 331 (ambalaj) yayınlandıktan sonra 329'u geri almak (330 artık küçük) | derlenmedi |
| 1.744.334 | 306 kodu | 329 yayınlandıktan sonra 317'yi geri almak (318 artık küçük) | derlenmedi |
| 1.744.335 | 293 kodu | reçete kopyalama düzeltmelerini geri almak (307 küçük) | derlenmedi |
| 1.744.336 | 283 kodu | 196 istemcisini geri almak (294 küçük) | **AYRILMIŞ — henüz hazırlanmadığı için şu an KULLANILAMAZ** |
| 1.744.337 | 221 kodu | dört bölüm kapanışını geri almak (178 kuruluysa ÖNCE 178 geri al) | derlenmedi |
| 1.744.338 | 219 kodu | plan kaydını geri almak (174 geri al) | derlenmedi |
| 1.744.339 | 217 kodu | Proses Planlamayı geri almak | derlenmedi |
| 1.744.340 | 186 kodu | #401'i geri almak | derlenmedi |
| 1.744.341 | 124 kodu | #400'ün TAM geri dönüşü | derlenmedi |

Bugün hazır olan geri dönüşler: **318** (306 kodu; yalnız 317 en yüksekken) ve — 329 etkinleşirse — **330** (317 kodu). 336 (283 kodu) ve
öteki derin numaralar yalnız ayrılmış. `test/birim-surum-sirasi.js` bu düzeni denetler (71 denetim, 9217 zincir adımı, 0 kaldı). Aşağıdaki
yirmi üçüncü düzen metninde geçen 319–328 numaraları artık KULLANILMAZ.

## Tablo — 9 Aralık, yirmi üçüncü düzen (GEÇERSİZ, yirmi dördüncü düzenle değişti; kayıt için)

Yirmi üçüncü düzen (9 Aralık, eşleşme bekleyen kartın yeri): **306 canlıda** (main `34aa383`, `surum.json` 306, PR #413). 307 (= 293 kodu)
main'de. Yeni aday **1.744.317** — kopya / şablondan gelip hiçbir renkte eşleşmeyen kart, proses grubunun sonuna değil kaynaktaki yerine
(dal `claude/recete-bekleyen-sira`; sha256 `9a3e54d907ada613de3eb8bdbead1d57269f5686b39f061efd0ac71a74eebcbb`). Yalnız istemci; sunucu paketi YOK.
- **317**: aday (308–316 ayrılmış olduğundan ilk boş numara). **318**: 317'nin kendi geri dönüşü = **1.744.306 kodu** (306 HTML'inden; fark
  yalnız sürüm satırları, 11 satır / 4 yer; 306 kaynağı (`34aa383`) + sürüm alanlarından `yap.sh` ile üretildi; sha256
  `8440ef27a89cd4684cfeda256d920a2612028fa14345a7ad9e86506942e61522`; yerel sınama `test/inceleme/geri-donus-318/`).
- 317, eski ambalaj (308 / 309) ve derin (310–316) numaralarından büyük → **ambalaj 319 / 320, derin 321–328** (306 kodu için yeni 321).
  **308–316 terk** (hiçbiri derlenmedi; depoda HTML yok).
- 307 (293 kodu) yalnız 306 en yüksek görülen sürümken çalışır; 317 cihazlara ulaştıktan sonra 293 koduna dönüş derin **322** (derlenmedi).
- Eşikler değişmez: 0a 186, 4a 283, **5a 293 ZORUNLU**. Yeni numaraların hepsi 293'ten büyük.
- Derin numaraların **hiçbiri derlenmedi**; derlenip SINANMADAN hazır sayılmaz.

| Sıra | İş | Aday | Kendi geri dönüşü | Geri dönüşün kodu | Sunucu | Geri dönüş sırası |
|---|---|---|---|---|---|---|
| 0–6 | (yirmi ikinci düzendeki gibi; 6 = 306 yayında) | 306 | 307 (293 kodu) | 293 | yok | aşağıdaki yirmi ikinci düzen tablosu |
| **7** | **Eşleşme bekleyen kartın yeri** | **1.744.317** | **1.744.318** (306 kodu; HAZIR, sınandı) | 1.744.306 | yok | `surum.json` → 318 (318 HTML'i önce main'de olmalı; bulut `public.surum` 318'den yüksek olmamalı) |
| 8 | Ambalaj | 1.744.319 | 1.744.320 | 1.744.317 | belirlenecek | belirlenecek |

| Derin numara | Kod | Ne zaman | Durum |
|---|---|---|---|
| 1.744.321 | 306 kodu | 319 (ambalaj) yayınlandıktan sonra 317'yi geri almak (318 artık küçük) | derlenmedi |
| 1.744.322 | 293 kodu | 317 yayınlandıktan sonra reçete kopyalama düzeltmelerini geri almak (307 artık küçük) | derlenmedi |
| 1.744.323 | 283 kodu | 196 istemcisini geri almak (294 küçük) | **AYRILMIŞ — henüz hazırlanmadığı için şu an KULLANILAMAZ** |
| 1.744.324 | 221 kodu | dört bölüm kapanışını geri almak (178 kuruluysa ÖNCE 178 geri al) | derlenmedi |
| 1.744.325 | 219 kodu | plan kaydını geri almak (174 geri al) | derlenmedi |
| 1.744.326 | 217 kodu | Proses Planlamayı geri almak | derlenmedi |
| 1.744.327 | 186 kodu | #401'i geri almak | derlenmedi |
| 1.744.328 | 124 kodu | #400'ün TAM geri dönüşü | derlenmedi |

Bugün hazır olan geri dönüşler: **307** (293 kodu; yalnız 306 en yüksekken) ve — 317 etkinleşirse — **318** (306 kodu). 323 (283 kodu) ve öteki derin
numaralar yalnız ayrılmış. `test/birim-surum-sirasi.js` bu düzeni denetler (63 denetim, 4097 zincir adımı, 0 kaldı). Aşağıdaki yirmi ikinci
düzen metninde geçen 308–316 numaraları artık KULLANILMAZ.

## Tablo — 9 Aralık, yirmi ikinci düzen (GEÇERSİZ, yirmi üçüncü düzenle değişti; kayıt için)

Yirmi ikinci düzen (9 Aralık, reçete kopyalama): 293 canlıda. Reçete kopyalama düzeltmeleri + proses numarası + kopyada proses sırası / ara
proses carisi **1.744.306** olarak main'de (PR #411, `9957deaa3286100f0df7963bf0c7082cac27258520392259217ed02a133fb3fd`; `surum.json`
değişmedi, etkinleştirilmedi). Yalnız istemci; sunucu paketi YOK.
- **303 / 304 / 305**: aynı işin ara adayları — derlendi, dallarda commit'li, hiç yayınlanmadı → **terk** (hepsi 306'dan ve sonraki her
  adaydan küçük; açmış sınama cihazı 306'ya / 307'ye kendiliğinden geçer).
- **306**: aday. **307**: 306'nın kendi geri dönüşü = **1.744.293 kodu** (293 HTML'inden; fark yalnız sürüm satırları, 11 satır / 4 yer;
  293 kaynağı + sürüm alanlarından `yap.sh` ile bayt bayt aynı yeniden üretiliyor; sha256
  `7af16a9c19942eec55ee6a9e6d06e0c435b5679af9031b42e218178c27bff239`; yerel sınama `test/inceleme/geri-donus-307/`).
- 306, eski ambalaj (295 / 296) ve derin (297–302) numaralarından büyük → **ambalaj 308 / 309, derin 310–316** (293 kodu için yeni 310).
  **295–302 terk** (hiçbiri derlenmedi; depoda HTML yok). 308–316 9 Aralık'ta hiçbir dalda / PR'da sürüm olarak kullanılmıyor
  (308 yalnız 307 sınamasında yerel kapı DEĞERİ olarak geçti; derlenmedi).
- Eşikler değişmez: 0a 186, 4a 283, **5a 293 ZORUNLU**. Yeni numaraların hepsi 293'ten büyük → kapı 293'te iken AT001 yok
  (307 için ölçüldü: kapı 293 geçti, kapı 308 AT001).
- Derin numaraların **hiçbiri derlenmedi**. Gerektiğinde o kodun HTML'inden yalnız sürüm satırları değiştirilerek derlenir ve
  SINANIR (eşdeğerlik + gerçek PG'de kapı ile çalışma); derlenip sınanmadan hazır sayılmaz.

| Sıra | İş | Aday | Kendi geri dönüşü | Geri dönüşün kodu | Sunucu | Geri dönüş sırası |
|---|---|---|---|---|---|---|
| 0–5 | (yirmi birinci düzendeki gibi; 5 = 293 yayında) | 293 | 294 | 283 | 196 | aşağıdaki yirmi birinci düzen tablosu |
| **6** | **Reçete kopyalama düzeltmeleri (303–306)** | **1.744.306** | **1.744.307** (293 kodu; HAZIR, sınandı) | 1.744.293 | yok | `surum.json` → 307 (307 HTML'i önce main'de olmalı; bulut `public.surum` 307'den yüksek olmamalı) |
| 7 | Ambalaj | 1.744.308 | 1.744.309 | 1.744.306 | belirlenecek | belirlenecek |

| Derin numara | Kod | Ne zaman | Durum |
|---|---|---|---|
| 1.744.310 | 293 kodu | 308 (ambalaj) yayınlandıktan sonra reçete düzeltmelerini geri almak (307 artık küçük) | derlenmedi |
| 1.744.311 | 283 kodu | 306 / 308 yayınlandıktan sonra 196 istemcisini geri almak için AYRILDI (294 o zaman küçük kalır) | **AYRILMIŞ — henüz hazırlanmadığı için şu an KULLANILAMAZ** (HTML yok, sınanmadı; hazır geri dönüş DEĞİL) |
| 1.744.312 | 221 kodu | dört bölüm kapanışını geri almak (284 artık küçük; 178 kuruluysa ÖNCE 178 geri al) | derlenmedi |
| 1.744.313 | 219 kodu | plan kaydını geri almak (174 geri al) | derlenmedi |
| 1.744.314 | 217 kodu | Proses Planlamayı geri almak | derlenmedi |
| 1.744.315 | 186 kodu | #401'i geri almak | derlenmedi |
| 1.744.316 | 124 kodu | #400'ün TAM geri dönüşü | derlenmedi |

**311 hazır geri dönüş DEĞİLDİR.** Numara yalnız ayrıldı; 283 HTML'inden derlenmedi, sınanmadı, depoda dosyası yok — şu an kullanılamaz.
Sonucu: 306 (ya da 307) cihazlara ulaştıktan sonra 283 koduna **HAZIR bir geri dönüş yok** (294 o anda 306'dan küçük, cihazlar geçmez).
Bu yol, 311 ayrı onayla derlenip (eşdeğerlik + gerçek PG'de kapı 293 ile çalışma + 196 geri alma sırası) sınanana kadar kapalıdır.
Bugün (306 / 307 etkin değilken, en yüksek görülen 293) 283 koduna olağan geri dönüş yine 294'tür. Öteki derin numaralar (310, 312–316) için de aynı:
hepsi yalnız ayrılmış, hiçbiri hazır değil.

Not (eşik): 311 hazırlandığında, 283 koduna (311) ya da daha eskiye dönmek kapı 293'te iken AT001'e takılmaz (311 > 293); ama 283 kodu 196'nın iptal yolunu
kullanmaz — 197'deki olağan geri dönüş sırası (önce istemci, sonra 196 geri al) aynen geçerli. Kapı geri dönüşte indirilmez.

`test/birim-surum-sirasi.js` bu düzeni denetler (55 denetim, 1793 zincir adımı, 0 kaldı). Aşağıdaki yirmi birinci düzen metninde geçen
295–302 numaraları artık KULLANILMAZ.

## Tablo — 8 Aralık, yirmi birinci düzen (GEÇERSİZ, yirmi ikinci düzenle değişti; kayıt için)

Yirmi birinci düzen (8 Aralık, I3 / 196 — `197-I3-196-INCELEME-GECIS.md`): 283 canlıda. İş verme iptali tek sunucu işlemine taşındı
(SQL 196 + istemci). **Yeni aday 1.744.293** (sha256 `0b4f4f3f68808c498acebda0ba7b7fa1efe43ae3961f2f8ca13044aba38a091e`), kendi geri
dönüşü **1.744.294** (283 HTML'inden; fark yalnız sürüm satırları, 11 satır; sha256
`5895c658623a32c1910acca989707570b12dcadd1bfa22082a6696e12341e631`). 292 derlendi, hiç yayınlanmadı → terk. 293 eski ambalaj (285 / 286)
ve derin (287–291) numaralarından büyük olduğu için: **ambalaj 295 / 296, derin 297–302** (283 kodu için yeni 297); **285–292 terk**
(290 derlenmişti, main'de duruyor; 292 derlenmişti, HTML'i 8 Aralık incelemesiyle dağıtımdan ÇIKARILDI — git geçmişinde `c5cb8c1`; ötekiler
hiç derlenmedi). Eşikler: 0a 186 ve 4a 283 KALIR; **5a = 1.744.293 ZORUNLU** (8 Aralık incelemesi: normal kullanıma dönmeden önce; cihazlar 293'te
ve bekleyen kayıt yok → ayrı onayla `197-kapi-293-uygula.sql`; 283 cihazlarının iki istekli iptal yolunu kapatır). 294 > 293 olduğundan kapı
293'te iken geri dönüş AT001'e takılmaz; kapı geri dönüşte indirilmez.

| Sıra | İş | Aday | Kendi geri dönüşü | Geri dönüşün kodu | Sunucu | Geri dönüş sırası |
|---|---|---|---|---|---|---|
| 0–4 | (yirminci düzendeki gibi; 4 = 283 yayında) | 283 | 284 | 221 | — | aşağıdaki yirminci düzen tablosu |
| **5** | **İş verme iptali tek sunucu işlemi (I3)** | **1.744.293** | **1.744.294** (283 kodu) | 1.744.283 | **196 ÖNCE** (`196-is-verme-iptal-uygula.sql`); 293 196 olmadan iş verme iptalini DURDURUR | `surum.json` → 294 → cihazlar 294'te (181) → SONRA `196-is-verme-iptal-geri-al.sql` (KR156 + `uis_istek` KALIR) |
| 6 | Ambalaj | 1.744.295 | 1.744.296 | 1.744.293 | belirlenecek | belirlenecek |

| Derin numara | Kod | Ne zaman |
|---|---|---|
| 1.744.297 | 283 kodu | 295 (ambalaj) yayınlandıktan sonra 196 istemcisini geri almak (294 artık küçük) |
| 1.744.298 | 221 kodu | 293 / 295 yayınlandıktan sonra dört bölüm kapanışını geri almak (284 artık küçük; 178 kuruluysa ÖNCE 178 geri al) |
| 1.744.299 | 219 kodu | plan kaydını geri almak (174 geri al) |
| 1.744.300 | 217 kodu | Proses Planlamayı geri almak |
| 1.744.301 | 186 kodu | #401'i geri almak (290'ın yerine; gerektiğinde 186 HTML'inden derlenir) |
| 1.744.302 | 124 kodu | #400'ün TAM geri dönüşü |

`test/birim-surum-sirasi.js` bu düzeni denetler (769 zincir adımı, 0 kaldı). Aşağıdaki yirminci düzen metninde geçen 285–291 numaraları
artık KULLANILMAZ.

## Tablo (yayın sırasıyla) — 7 Aralık, yirminci düzen (GEÇERSİZ, yirmi birinci düzenle değişti; kayıt için)

Yirminci düzen (7 Aralık, 274 incelemesi — `test/inceleme/CLAUDE-DORT-KULLANICI-DOGRULAMA.md` §10, `185` §12): işlem tanıma
(078 `fisParmakIzi`) kalıcı iş kimliklerini (cari, ürün, varyant, kasa / banka hesabı, sipariş, kalem, atama) `uid()` / UUID biçimi
yüzünden siliyordu; belirsiz A işlemi varken aynı tutarlı B işlemi (başka müşteri / hesap / ürün kimliği) A'nın kimliğini alıyor, sunucu
A'nın fişini döndürüyor, B yazılmıyordu (gerçek PG + ekran ölçümü: cari kartı Alış fişi). İz artık yalnız bu gönderimde üretilen
değerleri dışarıda bırakıyor. İstemci değişti → **yeni aday 1.744.283**, kendi geri dönüşü **1.744.284** (221 kodu, 275'in yerine);
**ambalaj 285 / 286, derin 287–291 (186 kodu 290 derlendi); 274–282 terk** (274 / 275 / 281 derlenmişti, dalda `git rm`; ötekiler hiç).
178'in istemci eşiği (4a kapısı) **1.744.283**; 178 dosyası DEĞİŞMEDİ (denetimi "en az 1.744.256" — 283 sağlar, sha aynı). 0a eşiği
(163 önkoşulu) **1.744.186 olarak KALIR**; 174 3. adımda KALIR. Sunucu paketi eklenmedi; B2 yetki önerisi (186-b2) ayrı incelemede.

Aşağıdaki metin on dokuzuncu düzenden taşındı; numaralar yirminci düzene çevrildi (önceki düzenlerin gerekçesi aşağıdaki kayıt bloklarında).


Bu belge ve `test/birim-surum-sirasi.js` #401 / #403 / #404 dallarında ve bu dalda BİREBİR aynıdır.

**Cihaz sürüm doğrulaması (yeni, 179):** sunucu önkoşulu bir istemci sürümüne bağlı olan her kurulumdan (163, 178) ÖNCE bütün yazan
cihazların o sürümde ya da üstünde olduğu ÖLÇÜLÜR, varsayılmaz. Araç `179-cihaz-surum-izi-uygula.sql` (yalnız iz: istemci koruması olan
38 tabloya yazan her oturumun `x-atolye-surum` başlığını kullanıcı + sürüm başına `stk_cihaz_surum`a yazar; hiçbir yazmayı durdurmaz;
geri alma `179-cihaz-surum-izi-geri-al.sql`) ve `179-cihaz-surum-izi-salt-okur.sql` (eşik ve gün penceresi dosyanın başında). Ölçüt:
iz **en az 7 gün** (haftalık çalışan cihazlar da görünsün) açıkken salt okur çıktısında **"EŞİK ALTI" satırı yok** ve ÖZET "eşik altı 0".
"eski (sonra yeniledi)" engel değildir (aynı kullanıcı sonra eşik üstüyle yazdı). Eşik altı kullanıcı varsa o cihaz yenilenir, ölçüm
tekrarlanır; sonra `stk_ayar.min_istemci_surum` eşiğe çekilir (eşik altı istemci yazamaz: AT001 "uygulamayı yenileyin") ve ANCAK O
ZAMAN sunucu paketi kurulur. Yazmayan (yalnız okuyan) cihaz izde görünmez — zararsız: eşik ilk yazmasında onu durdurur ve yenilettirir.

| Sıra | İş | Dal / PR | Aday | Kendi geri dönüşü | Geri dönüşün kodu | Sunucu | Geri dönüş sırası |
|---|---|---|---|---|---|---|---|
| 0 | (yayında) #400 | main `6b59fc4` | **1.744.186** (`1f16c7da3e36383733669c241f642f85dd8755a916bc79d59401e5866370dfca`) | **1.744.187** (`789093aa8d2e3e18052bfa0d3a5d205f3a62c9dbafe4d6d72302d141993d194c`) | 1.744.124 | Paket R 17 | 163 kuruluysa önce 163 geri al; `min_istemci_surum` 187'den yüksekse önce indir; sonra `surum.json` → 187 |
| **0a** | **Cihaz sürüm doğrulaması (163 önkoşulu)** | `claude/dort-bolum-kapanis` (179 dosyaları yalnız bu dalda) | — | — | — | `179-cihaz-surum-izi-uygula.sql` → ≥ 7 gün → `179-…-salt-okur.sql` **eşik 1.744.186**: EŞİK ALTI yok → `update stk_ayar set min_istemci_surum = '1.744.186' where id = 'tekil'` | `179-…-geri-al.sql` (iz tablosu kalır); `min_istemci_surum` eski değerine |
| **0b** | **163 — Paket R 18 (tüketim hassasiyeti)** | `claude/tuketim-hassasiyet` (#400 ile birleşti) | — (istemci değişmez; 186 R18 ile sınandı) | — | — | 0a tamam → 164 "0 PARMAK İZİ" ile R17 gövdesi doğrulanır → `163-tuketim-hassasiyet-r18-uygula.sql` | `163-tuketim-hassasiyet-r18-geri-al.sql` → R17 |
| 1 | Planlama bütünlüğü | `claude/planlama-butunluk`, #401 (taslak) | **1.744.217** | **1.744.218** (186 HTML'inden) | 1.744.186 | yok | `surum.json` → 218 |
| 2 | Proses Planlama (kalan iş kuyruğu) | `claude/proses-planlama`, #403 (taslak) | **1.744.219** | **1.744.220** (217 HTML'inden) | 1.744.217 | yok | `surum.json` → 220 |
| 3 | Plan kaydı tek sunucu işlemi + plan bağı koruması + sunucu doğrulamaları | `claude/plan-kaydi-tek-islem`, #404 (taslak) | **1.744.221** | **1.744.222** (219 HTML'inden) | 1.744.219 | **174 — `claude/dort-bolum-kapanis` dalındaki (KR145'li) hâli**, 221 ile aynı bakım penceresinde | planlama durdurulur → `surum.json` → 222 → cihazlar doğrulanır → SONRA `174-plan-kaydi-geri-al.sql` (168 §6–8) |
| 4 | Dört bölüm kapanışı (bölünmüş kalem, rezervasyon tüketimi fişle tek işlem, peşin kur) | `claude/dort-bolum-kapanis`, #405 (taslak) | **1.744.283** | **1.744.284** (`a8c3baa7426cb465d484a073c7d91fb041c19943f4dd0dadeee61a051c2496e5`; 275 HTML'inden (o da 266 → 257 → 221'den), fark yalnız sürüm satırları) | 1.744.221 | 283 178 OLMADAN da çalışır (işlev yoksa fiş + ayrı yazma + açılış defteri yoluna döner). **4a:** 283 yayında → 179 salt okur **eşik 1.744.283** ≥ 7 gün EŞİK ALTI yok → `min_istemci_surum = '1.744.283'` → `178-rezervasyon-tuketim-uygula.sql` (eşik 283 değilse dosya hiçbir şey yapmadan durur) | 178 kuruluysa ÖNCE `178-rezervasyon-tuketim-geri-al.sql` (221 kodu rezervasyonu REST ile yazar; 178'in koruması bunu yok sayardı) → `surum.json` → 284 (284 ≥ eşik 283, AT001'e takılmaz) |
| **4b** | **Cari başlık–hareket tutar denetimi (180)** | `claude/dort-bolum-kapanis` | — (istemci değişmez) | — | — | önce `180-cari-tutar-siniflama-salt-okur.sql` (geçmiş fişler: bilgi, düzeltme YOK) → `180-cari-tutar-denetimi-uygula.sql`. İstemci önkoşulu yok (186 / 217 / 219 / 221 / 283 meşru fişleri kabul edilir — cari kapanış zinciri) | `180-cari-tutar-denetimi-geri-al.sql` (istemciden bağımsız, her an) |
| 5 | Ambalaj | ayrı yerel dal (başlamadı) | 1.744.285 | 1.744.286 | 1.744.283 | belirlenecek | belirlenecek |

**4. adımın ayrı kurulum adımları (6 Aralık, yayın karar raporu `182` §3):** 4.1 salt okur ön tarama (`181`, `171`, `180` sınıflama,
`175`; doğru proje) → 4.2 **283 dosyasının yayımlanması** (kapı 1.744.186'da kalır, 178 / 180 YOK — 283 paketsiz çalışır: `182` §2) →
4.3 **cihazların 283'e geçmesi**, cihaz kimliğiyle ölçülür (`181` eşik 1.744.283: EŞİK ALTI cihaz yok; 179 yalnız kullanıcı başına iz
tutar, tek başına yetmez; 7 gün asgari pencere, kanıt değil) → 4.4 **sürüm kapısı** `min_istemci_surum = '1.744.283'` → 4.5 `181` ile
kapı sonrası doğrulama → 4.6 **178** (mesai dışı önerilir; 283 açık oturumda kurulumu kendisi anlar — yeniden açılış ZORUNLU DEĞİL, `182` §3 G1–G4) → 4.7 `183` ile izsiz teslim yok → 4.8 **180** (önce sınıflama salt okur; istemciden bağımsız). Geri dönüşte: 178 geri al →
`surum.json` 284; 180 ve kapı 1.744.283 yerinde kalır (kapı indirilmez); 284 Z1 / Z3 / A6 kusurlarını GERİ GETİRİR (`182` §5).

**Eşik ve geri dönüş:** `min_istemci_surum` bir kez yükseltildiyse bütün geri dönüş numaraları ondan BÜYÜK olmalı (yoksa geri dönen
cihaz AT001'le yazamaz). Tablodaki her geri dönüş ve derin numara 283'ten büyük ya da (187 / 218 / 220 / 222) yalnız eşik 186 iken
kullanılır; `test/birim-surum-sirasi.js` bunu da denetler. Eşik 283'e çekildikten sonra 187 / 218 / 220 / 222 KULLANILMAZ (zaten 283'ten
küçük oldukları için cihazlar da geçmez) — derin numaralar (287–291) kullanılır.

**Derin geri dönüş (ayrılmış; 7 Aralık **290 derlendi** (281 yerine; o da 272 → 263 → 254 yerine) (186 kodu, `fef6add2238d61c946e8837a960359471d8d484b5f1d95d4511d618611e6ff05`, canlı geçiş planı `185` adım 1–2 geri dönüşü), diğerleri gerektiğinde o kodla `geri2.py` ile derlenir):** tablodaki bütün numaralardan (≤ 286)
yüksek; daha eski koda daha yüksek numara.

| Numara | Kod | Ne zaman |
|---|---|---|
| **1.744.287** | 221 kodu (kapanış yok) | 285 (ambalaj) yayınlandıktan sonra dört bölüm kapanışını geri almak (284 artık küçük; 178 kuruluysa ÖNCE 178 geri al) |
| **1.744.288** | 219 kodu (plan kaydı yok) | 283 ya da üstü yayınlandıktan sonra plan kaydını geri almak (222 artık küçük) |
| **1.744.289** | 217 kodu (Proses yok) | 221 ya da üstü yayınlandıktan sonra Proses'i geri almak |
| **1.744.290** | 186 kodu (#401 yok) | 219 ya da üstü yayınlandıktan sonra #401'i geri almak |
| **1.744.291** | 124 kodu (#400 yok) — G2 | 217 ya da üstü yayınlandıktan sonra #400'ü TAM geri almak (163 kuruluysa ÖNCE 163 geri al; eşik 186 ise 124 kodu 291 numarasıyla geçer) |

Sunucu sırası derin geri dönüşte: hedef kod 221 ya da altıysa ve 178 kuruluysa ÖNCE 178 geri al; 174 kuruluysa ve hedef kod 219 ya da
altıysa 174 geri alma `surum.json` ve cihaz doğrulamasından SONRA; 163 geri alma 124 koduna (291) dönülecekse ÖNCE. 180 ve 179
istemciden bağımsızdır.

Terk edilen numaralar: **129–185**, **188–216**, **223–282** (229 / 230 / 238 / 239 / 247 / 248 / 254 / 256 / 257 / 263 / 265 / 266 / 272 / 274 / 275 / 281 derlenmişti — yalnız dal geçmişinde;
bu turda depodan `git rm` ile çıkarıldı, main'e girmez; öteki hiç derlenmedi). Derlenmiş en yüksek terk numarası 281 < 283: 229 / 238 / 247 /
254 / 256 / 257 / 263 / 265 / 266 / 272 / 274 / 275 / 281'i açmış sınama cihazı 283'e kendiliğinden geçer.

<details><summary>On dokuzuncu düzen (GEÇERSİZ, kayıt için — 274 / 275 / 281)</summary>

### On dokuzuncu düzen (GEÇERSİZ, yirminci düzenle değişti; kayıt için)

On dokuzuncu düzen (7 Aralık, dört kullanıcı doğrulamasının ikinci turu — `test/inceleme/CLAUDE-DORT-KULLANICI-DOGRULAMA.md` §6,
`185` §11): (B1-2) yanıt kaybında aynı işlem kimliğiyle okumanın boş dönmesi artık "ulaşmadı" sayılmıyor — ilk istek hâlâ işleniyor
olabilir; istemci aynı kimlikle yeniden gönderir (sunucu istek kilidinde bekler, kayıt varsa `zatenVar`), yanıt yine gelmezse
"Sonuç doğrulanamadı" der. Sınamada bulunan gerçek hata da kapandı: yeniden deneme, arada gelen başka cihaz güncellemesi sipariş kaleminin
karşılananını değiştirince yeni kimlikle gidiyor ve ikinci Satış fişini yazıyordu (parmak izi artık bağlı kayıtların son hâline
bakmıyor). (G1) açık tamir işi varken üretim emri "Tamamlandı" yazılmıyor. İstemci değişti → **yeni aday 1.744.274**, kendi geri
dönüşü **1.744.275** (221 kodu, 266'nın yerine); **ambalaj 276 / 277, derin 278–282 (186 kodu 281 derlendi); 265–273 terk** (265 / 266 /
272 derlenmişti, dalda `git rm`; ötekiler hiç). 178'in istemci eşiği (4a kapısı) **1.744.274**; 178 dosyası DEĞİŞMEDİ (denetimi "en az
1.744.256" — 274 sağlar, sha aynı). 0a eşiği (163 önkoşulu) **1.744.186 olarak KALIR**; 174 3. adımda KALIR. Sunucu paketi eklenmedi;
B2 yetki önerisi (186-b2) ayrı incelemede, bu tabloya girmez.

Aşağıdaki metin on sekizinci düzenden taşındı; numaralar on dokuzuncu düzene çevrildi (önceki düzenlerin gerekçesi aşağıdaki kayıt bloklarında).


Bu belge ve `test/birim-surum-sirasi.js` #401 / #403 / #404 dallarında ve bu dalda BİREBİR aynıdır.

**Cihaz sürüm doğrulaması (yeni, 179):** sunucu önkoşulu bir istemci sürümüne bağlı olan her kurulumdan (163, 178) ÖNCE bütün yazan
cihazların o sürümde ya da üstünde olduğu ÖLÇÜLÜR, varsayılmaz. Araç `179-cihaz-surum-izi-uygula.sql` (yalnız iz: istemci koruması olan
38 tabloya yazan her oturumun `x-atolye-surum` başlığını kullanıcı + sürüm başına `stk_cihaz_surum`a yazar; hiçbir yazmayı durdurmaz;
geri alma `179-cihaz-surum-izi-geri-al.sql`) ve `179-cihaz-surum-izi-salt-okur.sql` (eşik ve gün penceresi dosyanın başında). Ölçüt:
iz **en az 7 gün** (haftalık çalışan cihazlar da görünsün) açıkken salt okur çıktısında **"EŞİK ALTI" satırı yok** ve ÖZET "eşik altı 0".
"eski (sonra yeniledi)" engel değildir (aynı kullanıcı sonra eşik üstüyle yazdı). Eşik altı kullanıcı varsa o cihaz yenilenir, ölçüm
tekrarlanır; sonra `stk_ayar.min_istemci_surum` eşiğe çekilir (eşik altı istemci yazamaz: AT001 "uygulamayı yenileyin") ve ANCAK O
ZAMAN sunucu paketi kurulur. Yazmayan (yalnız okuyan) cihaz izde görünmez — zararsız: eşik ilk yazmasında onu durdurur ve yenilettirir.

| Sıra | İş | Dal / PR | Aday | Kendi geri dönüşü | Geri dönüşün kodu | Sunucu | Geri dönüş sırası |
|---|---|---|---|---|---|---|---|
| 0 | (yayında) #400 | main `6b59fc4` | **1.744.186** (`1f16c7da3e36383733669c241f642f85dd8755a916bc79d59401e5866370dfca`) | **1.744.187** (`789093aa8d2e3e18052bfa0d3a5d205f3a62c9dbafe4d6d72302d141993d194c`) | 1.744.124 | Paket R 17 | 163 kuruluysa önce 163 geri al; `min_istemci_surum` 187'den yüksekse önce indir; sonra `surum.json` → 187 |
| **0a** | **Cihaz sürüm doğrulaması (163 önkoşulu)** | `claude/dort-bolum-kapanis` (179 dosyaları yalnız bu dalda) | — | — | — | `179-cihaz-surum-izi-uygula.sql` → ≥ 7 gün → `179-…-salt-okur.sql` **eşik 1.744.186**: EŞİK ALTI yok → `update stk_ayar set min_istemci_surum = '1.744.186' where id = 'tekil'` | `179-…-geri-al.sql` (iz tablosu kalır); `min_istemci_surum` eski değerine |
| **0b** | **163 — Paket R 18 (tüketim hassasiyeti)** | `claude/tuketim-hassasiyet` (#400 ile birleşti) | — (istemci değişmez; 186 R18 ile sınandı) | — | — | 0a tamam → 164 "0 PARMAK İZİ" ile R17 gövdesi doğrulanır → `163-tuketim-hassasiyet-r18-uygula.sql` | `163-tuketim-hassasiyet-r18-geri-al.sql` → R17 |
| 1 | Planlama bütünlüğü | `claude/planlama-butunluk`, #401 (taslak) | **1.744.217** | **1.744.218** (186 HTML'inden) | 1.744.186 | yok | `surum.json` → 218 |
| 2 | Proses Planlama (kalan iş kuyruğu) | `claude/proses-planlama`, #403 (taslak) | **1.744.219** | **1.744.220** (217 HTML'inden) | 1.744.217 | yok | `surum.json` → 220 |
| 3 | Plan kaydı tek sunucu işlemi + plan bağı koruması + sunucu doğrulamaları | `claude/plan-kaydi-tek-islem`, #404 (taslak) | **1.744.221** | **1.744.222** (219 HTML'inden) | 1.744.219 | **174 — `claude/dort-bolum-kapanis` dalındaki (KR145'li) hâli**, 221 ile aynı bakım penceresinde | planlama durdurulur → `surum.json` → 222 → cihazlar doğrulanır → SONRA `174-plan-kaydi-geri-al.sql` (168 §6–8) |
| 4 | Dört bölüm kapanışı (bölünmüş kalem, rezervasyon tüketimi fişle tek işlem, peşin kur) | `claude/dort-bolum-kapanis`, #405 (taslak) | **1.744.274** | **1.744.275** (`1abf6b58088e0862d79bd741b38e6e7a2e23376373dc934385259567c6f153b4`; 266 HTML'inden (o da 257 → 221'den), fark yalnız sürüm satırları) | 1.744.221 | 274 178 OLMADAN da çalışır (işlev yoksa fiş + ayrı yazma + açılış defteri yoluna döner). **4a:** 274 yayında → 179 salt okur **eşik 1.744.274** ≥ 7 gün EŞİK ALTI yok → `min_istemci_surum = '1.744.274'` → `178-rezervasyon-tuketim-uygula.sql` (eşik 274 değilse dosya hiçbir şey yapmadan durur) | 178 kuruluysa ÖNCE `178-rezervasyon-tuketim-geri-al.sql` (221 kodu rezervasyonu REST ile yazar; 178'in koruması bunu yok sayardı) → `surum.json` → 275 (275 ≥ eşik 274, AT001'e takılmaz) |
| **4b** | **Cari başlık–hareket tutar denetimi (180)** | `claude/dort-bolum-kapanis` | — (istemci değişmez) | — | — | önce `180-cari-tutar-siniflama-salt-okur.sql` (geçmiş fişler: bilgi, düzeltme YOK) → `180-cari-tutar-denetimi-uygula.sql`. İstemci önkoşulu yok (186 / 217 / 219 / 221 / 274 meşru fişleri kabul edilir — cari kapanış zinciri) | `180-cari-tutar-denetimi-geri-al.sql` (istemciden bağımsız, her an) |
| 5 | Ambalaj | ayrı yerel dal (başlamadı) | 1.744.276 | 1.744.277 | 1.744.274 | belirlenecek | belirlenecek |

**4. adımın ayrı kurulum adımları (6 Aralık, yayın karar raporu `182` §3):** 4.1 salt okur ön tarama (`181`, `171`, `180` sınıflama,
`175`; doğru proje) → 4.2 **274 dosyasının yayımlanması** (kapı 1.744.186'da kalır, 178 / 180 YOK — 274 paketsiz çalışır: `182` §2) →
4.3 **cihazların 274'e geçmesi**, cihaz kimliğiyle ölçülür (`181` eşik 1.744.274: EŞİK ALTI cihaz yok; 179 yalnız kullanıcı başına iz
tutar, tek başına yetmez; 7 gün asgari pencere, kanıt değil) → 4.4 **sürüm kapısı** `min_istemci_surum = '1.744.274'` → 4.5 `181` ile
kapı sonrası doğrulama → 4.6 **178** (mesai dışı önerilir; 274 açık oturumda kurulumu kendisi anlar — yeniden açılış ZORUNLU DEĞİL, `182` §3 G1–G4) → 4.7 `183` ile izsiz teslim yok → 4.8 **180** (önce sınıflama salt okur; istemciden bağımsız). Geri dönüşte: 178 geri al →
`surum.json` 275; 180 ve kapı 1.744.274 yerinde kalır (kapı indirilmez); 275 Z1 / Z3 / A6 kusurlarını GERİ GETİRİR (`182` §5).

**Eşik ve geri dönüş:** `min_istemci_surum` bir kez yükseltildiyse bütün geri dönüş numaraları ondan BÜYÜK olmalı (yoksa geri dönen
cihaz AT001'le yazamaz). Tablodaki her geri dönüş ve derin numara 274'ten büyük ya da (187 / 218 / 220 / 222) yalnız eşik 186 iken
kullanılır; `test/birim-surum-sirasi.js` bunu da denetler. Eşik 274'e çekildikten sonra 187 / 218 / 220 / 222 KULLANILMAZ (zaten 274'ten
küçük oldukları için cihazlar da geçmez) — derin numaralar (278–282) kullanılır.

**Derin geri dönüş (ayrılmış; 7 Aralık **281 derlendi** (272 yerine; o da 263 → 254 yerine) (186 kodu, `4a5a353f26c779aedc37f59c0059142dead226a9e812732e03f7cb2d7cb638cc`, canlı geçiş planı `185` adım 1–2 geri dönüşü), diğerleri gerektiğinde o kodla `geri2.py` ile derlenir):** tablodaki bütün numaralardan (≤ 277)
yüksek; daha eski koda daha yüksek numara.

| Numara | Kod | Ne zaman |
|---|---|---|
| **1.744.278** | 221 kodu (kapanış yok) | 276 (ambalaj) yayınlandıktan sonra dört bölüm kapanışını geri almak (275 artık küçük; 178 kuruluysa ÖNCE 178 geri al) |
| **1.744.279** | 219 kodu (plan kaydı yok) | 274 ya da üstü yayınlandıktan sonra plan kaydını geri almak (222 artık küçük) |
| **1.744.280** | 217 kodu (Proses yok) | 221 ya da üstü yayınlandıktan sonra Proses'i geri almak |
| **1.744.281** | 186 kodu (#401 yok) | 219 ya da üstü yayınlandıktan sonra #401'i geri almak |
| **1.744.282** | 124 kodu (#400 yok) — G2 | 217 ya da üstü yayınlandıktan sonra #400'ü TAM geri almak (163 kuruluysa ÖNCE 163 geri al; eşik 186 ise 124 kodu 282 numarasıyla geçer) |

Sunucu sırası derin geri dönüşte: hedef kod 221 ya da altıysa ve 178 kuruluysa ÖNCE 178 geri al; 174 kuruluysa ve hedef kod 219 ya da
altıysa 174 geri alma `surum.json` ve cihaz doğrulamasından SONRA; 163 geri alma 124 koduna (282) dönülecekse ÖNCE. 180 ve 179
istemciden bağımsızdır.

Terk edilen numaralar: **129–185**, **188–216**, **223–273** (229 / 230 / 238 / 239 / 247 / 248 / 254 / 256 / 257 / 263 / 265 / 266 / 272 derlenmişti — yalnız dal geçmişinde;
bu turda depodan `git rm` ile çıkarıldı, main'e girmez; öteki hiç derlenmedi). Derlenmiş en yüksek terk numarası 272 < 274: 229 / 238 / 247 /
254 / 256 / 257 / 263 / 265 / 266 / 272'yi açmış sınama cihazı 274'e kendiliğinden geçer.


</details>

<details><summary>On sekizinci düzen (GEÇERSİZ, kayıt için — 265 / 266 / 272)</summary>

### Tablo (yayın sırasıyla) — 7 Aralık, on sekizinci düzen (GEÇERSİZ)

On sekizinci düzen (7 Aralık, dört kullanıcı doğrulamasının B1 bulgusu — `test/inceleme/CLAUDE-DORT-KULLANICI-DOGRULAMA.md` §4,
`185` §10): yanıtı kaybolan fişte ekran kesin "hiçbir değişiklik yapılmadı" diyordu, oysa işlem sunucuda yapılmış olabilirdi. Düzeltme
yalnız istemcide (078 `fisKesGonder` → aynı işlem kimliğiyle `stk_fis?istek=` okuması; doğrulanamazsa "Sonuç doğrulanamadı; yeniden kayıt
girmeyin" ve bağlantı gelince ertelenmiş doğrulama). İstemci değişti → **yeni aday 1.744.265**, kendi geri dönüşü **1.744.266** (221 kodu,
257'nin yerine); **ambalaj 267 / 268, derin 269–273; 256–264 terk** (256 / 257 / 263 derlenmişti, dalda `git rm`; ötekiler hiç). 178'in
istemci eşiği (4a kapısı) **1.744.265**; 178 dosyası DEĞİŞMEDİ (denetimi "en az 1.744.256" — 265 sağlar, sha aynı). 0a eşiği (163
önkoşulu) **1.744.186 olarak KALIR**; 174 3. adımda KALIR. Sunucu paketi eklenmedi; B2 yetki önerisi (186-b2) ayrı incelemede, bu tabloya
girmez.

Aşağıdaki metin on yedinci düzenden taşındı; numaralar on sekizinci düzene çevrildi (önceki düzenlerin gerekçesi aşağıdaki kayıt bloklarında).


Bu belge ve `test/birim-surum-sirasi.js` #401 / #403 / #404 dallarında ve bu dalda BİREBİR aynıdır.

**Cihaz sürüm doğrulaması (yeni, 179):** sunucu önkoşulu bir istemci sürümüne bağlı olan her kurulumdan (163, 178) ÖNCE bütün yazan
cihazların o sürümde ya da üstünde olduğu ÖLÇÜLÜR, varsayılmaz. Araç `179-cihaz-surum-izi-uygula.sql` (yalnız iz: istemci koruması olan
38 tabloya yazan her oturumun `x-atolye-surum` başlığını kullanıcı + sürüm başına `stk_cihaz_surum`a yazar; hiçbir yazmayı durdurmaz;
geri alma `179-cihaz-surum-izi-geri-al.sql`) ve `179-cihaz-surum-izi-salt-okur.sql` (eşik ve gün penceresi dosyanın başında). Ölçüt:
iz **en az 7 gün** (haftalık çalışan cihazlar da görünsün) açıkken salt okur çıktısında **"EŞİK ALTI" satırı yok** ve ÖZET "eşik altı 0".
"eski (sonra yeniledi)" engel değildir (aynı kullanıcı sonra eşik üstüyle yazdı). Eşik altı kullanıcı varsa o cihaz yenilenir, ölçüm
tekrarlanır; sonra `stk_ayar.min_istemci_surum` eşiğe çekilir (eşik altı istemci yazamaz: AT001 "uygulamayı yenileyin") ve ANCAK O
ZAMAN sunucu paketi kurulur. Yazmayan (yalnız okuyan) cihaz izde görünmez — zararsız: eşik ilk yazmasında onu durdurur ve yenilettirir.

| Sıra | İş | Dal / PR | Aday | Kendi geri dönüşü | Geri dönüşün kodu | Sunucu | Geri dönüş sırası |
|---|---|---|---|---|---|---|---|
| 0 | (yayında) #400 | main `6b59fc4` | **1.744.186** (`1f16c7da3e36383733669c241f642f85dd8755a916bc79d59401e5866370dfca`) | **1.744.187** (`789093aa8d2e3e18052bfa0d3a5d205f3a62c9dbafe4d6d72302d141993d194c`) | 1.744.124 | Paket R 17 | 163 kuruluysa önce 163 geri al; `min_istemci_surum` 187'den yüksekse önce indir; sonra `surum.json` → 187 |
| **0a** | **Cihaz sürüm doğrulaması (163 önkoşulu)** | `claude/dort-bolum-kapanis` (179 dosyaları yalnız bu dalda) | — | — | — | `179-cihaz-surum-izi-uygula.sql` → ≥ 7 gün → `179-…-salt-okur.sql` **eşik 1.744.186**: EŞİK ALTI yok → `update stk_ayar set min_istemci_surum = '1.744.186' where id = 'tekil'` | `179-…-geri-al.sql` (iz tablosu kalır); `min_istemci_surum` eski değerine |
| **0b** | **163 — Paket R 18 (tüketim hassasiyeti)** | `claude/tuketim-hassasiyet` (#400 ile birleşti) | — (istemci değişmez; 186 R18 ile sınandı) | — | — | 0a tamam → 164 "0 PARMAK İZİ" ile R17 gövdesi doğrulanır → `163-tuketim-hassasiyet-r18-uygula.sql` | `163-tuketim-hassasiyet-r18-geri-al.sql` → R17 |
| 1 | Planlama bütünlüğü | `claude/planlama-butunluk`, #401 (taslak) | **1.744.217** | **1.744.218** (186 HTML'inden) | 1.744.186 | yok | `surum.json` → 218 |
| 2 | Proses Planlama (kalan iş kuyruğu) | `claude/proses-planlama`, #403 (taslak) | **1.744.219** | **1.744.220** (217 HTML'inden) | 1.744.217 | yok | `surum.json` → 220 |
| 3 | Plan kaydı tek sunucu işlemi + plan bağı koruması + sunucu doğrulamaları | `claude/plan-kaydi-tek-islem`, #404 (taslak) | **1.744.221** | **1.744.222** (219 HTML'inden) | 1.744.219 | **174 — `claude/dort-bolum-kapanis` dalındaki (KR145'li) hâli**, 221 ile aynı bakım penceresinde | planlama durdurulur → `surum.json` → 222 → cihazlar doğrulanır → SONRA `174-plan-kaydi-geri-al.sql` (168 §6–8) |
| 4 | Dört bölüm kapanışı (bölünmüş kalem, rezervasyon tüketimi fişle tek işlem, peşin kur) | `claude/dort-bolum-kapanis`, #405 (taslak) | **1.744.265** | **1.744.266** (`ec665f4f529897f306aa30e6316cbdce79313ff8908ea59daa6886903a004114`; 257 HTML'inden (o da 221'den), fark yalnız sürüm satırları) | 1.744.221 | 265 178 OLMADAN da çalışır (işlev yoksa fiş + ayrı yazma + açılış defteri yoluna döner). **4a:** 265 yayında → 179 salt okur **eşik 1.744.265** ≥ 7 gün EŞİK ALTI yok → `min_istemci_surum = '1.744.265'` → `178-rezervasyon-tuketim-uygula.sql` (eşik 265 değilse dosya hiçbir şey yapmadan durur) | 178 kuruluysa ÖNCE `178-rezervasyon-tuketim-geri-al.sql` (221 kodu rezervasyonu REST ile yazar; 178'in koruması bunu yok sayardı) → `surum.json` → 266 (266 ≥ eşik 265, AT001'e takılmaz) |
| **4b** | **Cari başlık–hareket tutar denetimi (180)** | `claude/dort-bolum-kapanis` | — (istemci değişmez) | — | — | önce `180-cari-tutar-siniflama-salt-okur.sql` (geçmiş fişler: bilgi, düzeltme YOK) → `180-cari-tutar-denetimi-uygula.sql`. İstemci önkoşulu yok (186 / 217 / 219 / 221 / 265 meşru fişleri kabul edilir — cari kapanış zinciri) | `180-cari-tutar-denetimi-geri-al.sql` (istemciden bağımsız, her an) |
| 5 | Ambalaj | ayrı yerel dal (başlamadı) | 1.744.267 | 1.744.268 | 1.744.265 | belirlenecek | belirlenecek |

**4. adımın ayrı kurulum adımları (6 Aralık, yayın karar raporu `182` §3):** 4.1 salt okur ön tarama (`181`, `171`, `180` sınıflama,
`175`; doğru proje) → 4.2 **265 dosyasının yayımlanması** (kapı 1.744.186'da kalır, 178 / 180 YOK — 265 paketsiz çalışır: `182` §2) →
4.3 **cihazların 265'e geçmesi**, cihaz kimliğiyle ölçülür (`181` eşik 1.744.265: EŞİK ALTI cihaz yok; 179 yalnız kullanıcı başına iz
tutar, tek başına yetmez; 7 gün asgari pencere, kanıt değil) → 4.4 **sürüm kapısı** `min_istemci_surum = '1.744.265'` → 4.5 `181` ile
kapı sonrası doğrulama → 4.6 **178** (mesai dışı önerilir; 265 açık oturumda kurulumu kendisi anlar — yeniden açılış ZORUNLU DEĞİL, `182` §3 G1–G4) → 4.7 `183` ile izsiz teslim yok → 4.8 **180** (önce sınıflama salt okur; istemciden bağımsız). Geri dönüşte: 178 geri al →
`surum.json` 266; 180 ve kapı 1.744.265 yerinde kalır (kapı indirilmez); 266 Z1 / Z3 / A6 kusurlarını GERİ GETİRİR (`182` §5).

**Eşik ve geri dönüş:** `min_istemci_surum` bir kez yükseltildiyse bütün geri dönüş numaraları ondan BÜYÜK olmalı (yoksa geri dönen
cihaz AT001'le yazamaz). Tablodaki her geri dönüş ve derin numara 265'ten büyük ya da (187 / 218 / 220 / 222) yalnız eşik 186 iken
kullanılır; `test/birim-surum-sirasi.js` bunu da denetler. Eşik 265'e çekildikten sonra 187 / 218 / 220 / 222 KULLANILMAZ (zaten 265'ten
küçük oldukları için cihazlar da geçmez) — derin numaralar (269–273) kullanılır.

**Derin geri dönüş (ayrılmış; 7 Aralık **272 derlendi** (263 yerine; o da 254 yerine) (186 kodu, `c08c5e3ed002f7e46dcc435c451f7bd0d2e07a0b6d16b488c29be3ee3d073abc`, canlı geçiş planı `185` adım 1–2 geri dönüşü), diğerleri gerektiğinde o kodla `geri2.py` ile derlenir):** tablodaki bütün numaralardan (≤ 268)
yüksek; daha eski koda daha yüksek numara.

| Numara | Kod | Ne zaman |
|---|---|---|
| **1.744.269** | 221 kodu (kapanış yok) | 267 (ambalaj) yayınlandıktan sonra dört bölüm kapanışını geri almak (266 artık küçük; 178 kuruluysa ÖNCE 178 geri al) |
| **1.744.270** | 219 kodu (plan kaydı yok) | 265 ya da üstü yayınlandıktan sonra plan kaydını geri almak (222 artık küçük) |
| **1.744.271** | 217 kodu (Proses yok) | 221 ya da üstü yayınlandıktan sonra Proses'i geri almak |
| **1.744.272** | 186 kodu (#401 yok) | 219 ya da üstü yayınlandıktan sonra #401'i geri almak |
| **1.744.273** | 124 kodu (#400 yok) — G2 | 217 ya da üstü yayınlandıktan sonra #400'ü TAM geri almak (163 kuruluysa ÖNCE 163 geri al; eşik 186 ise 124 kodu 273 numarasıyla geçer) |

Sunucu sırası derin geri dönüşte: hedef kod 221 ya da altıysa ve 178 kuruluysa ÖNCE 178 geri al; 174 kuruluysa ve hedef kod 219 ya da
altıysa 174 geri alma `surum.json` ve cihaz doğrulamasından SONRA; 163 geri alma 124 koduna (273) dönülecekse ÖNCE. 180 ve 179
istemciden bağımsızdır.

Terk edilen numaralar: **129–185**, **188–216**, **223–264** (229 / 230 / 238 / 239 / 247 / 248 / 254 / 256 / 257 / 263 derlenmişti — yalnız dal geçmişinde;
bu turda depodan `git rm` ile çıkarıldı, main'e girmez; öteki hiç derlenmedi). Derlenmiş en yüksek terk numarası 263 < 265: 229 / 238 / 247 /
254 / 256 / 257 / 263'ü açmış sınama cihazı 265'e kendiliğinden geçer.

</details>

<details><summary>On yedinci düzen (GEÇERSİZ, kayıt için — 256 / 257 / 263)</summary>

### On yedinci düzen (GEÇERSİZ, on sekizinci düzenle değişti; kayıt için)

On yedinci düzen (6 Aralık, yayın öncesi üç madde — `185` §9): 247 derlendikten sonra üç hata doğrulandı ve kapatıldı: (1) geri alma
iptalinde 178 kurulum penceresi + yanıt kaybı (istemci eski yola düşmeden 178 kurulumunu okur; eski yoldan gittiyse iadenin işlendiğini
okur, işlenmediyse REZ178 inceleme kaydı), (2) iç yardımcı işlevden gelen 42883 artık "paket yok" sayılmaz (yalnız ÇAĞRILAN işlevin adı),
(3) 178 `rez_tuketim_tamamla` çok fişli geç tamamlamada satır başına iz denetler ve aynı fişin daha önce tüketilmiş kapasitesini düşer.
İstemci ve 178 değişti → **yeni aday 1.744.256**, kendi geri dönüşü **1.744.257** (221 kodu, 248'in yerine); **ambalaj 258 / 259, derin
260–264; 247–255 terk** (247 / 248 / 254 derlenmişti, ötekiler hiç). 178'in istemci eşiği (4a kapısı) **1.744.256**. 0a eşiği (163 önkoşulu)
**1.744.186 olarak KALIR**; 174 3. adımda KALIR.

Aşağıdaki metin on altıncı düzenden taşındı; numaralar on yedinci düzene çevrildi (on altıncı düzenin gerekçesi aşağıdaki kayıt bloğunda).


Bu belge ve `test/birim-surum-sirasi.js` #401 / #403 / #404 dallarında ve bu dalda BİREBİR aynıdır.

**Cihaz sürüm doğrulaması (yeni, 179):** sunucu önkoşulu bir istemci sürümüne bağlı olan her kurulumdan (163, 178) ÖNCE bütün yazan
cihazların o sürümde ya da üstünde olduğu ÖLÇÜLÜR, varsayılmaz. Araç `179-cihaz-surum-izi-uygula.sql` (yalnız iz: istemci koruması olan
38 tabloya yazan her oturumun `x-atolye-surum` başlığını kullanıcı + sürüm başına `stk_cihaz_surum`a yazar; hiçbir yazmayı durdurmaz;
geri alma `179-cihaz-surum-izi-geri-al.sql`) ve `179-cihaz-surum-izi-salt-okur.sql` (eşik ve gün penceresi dosyanın başında). Ölçüt:
iz **en az 7 gün** (haftalık çalışan cihazlar da görünsün) açıkken salt okur çıktısında **"EŞİK ALTI" satırı yok** ve ÖZET "eşik altı 0".
"eski (sonra yeniledi)" engel değildir (aynı kullanıcı sonra eşik üstüyle yazdı). Eşik altı kullanıcı varsa o cihaz yenilenir, ölçüm
tekrarlanır; sonra `stk_ayar.min_istemci_surum` eşiğe çekilir (eşik altı istemci yazamaz: AT001 "uygulamayı yenileyin") ve ANCAK O
ZAMAN sunucu paketi kurulur. Yazmayan (yalnız okuyan) cihaz izde görünmez — zararsız: eşik ilk yazmasında onu durdurur ve yenilettirir.

| Sıra | İş | Dal / PR | Aday | Kendi geri dönüşü | Geri dönüşün kodu | Sunucu | Geri dönüş sırası |
|---|---|---|---|---|---|---|---|
| 0 | (yayında) #400 | main `6b59fc4` | **1.744.186** (`1f16c7da3e36383733669c241f642f85dd8755a916bc79d59401e5866370dfca`) | **1.744.187** (`789093aa8d2e3e18052bfa0d3a5d205f3a62c9dbafe4d6d72302d141993d194c`) | 1.744.124 | Paket R 17 | 163 kuruluysa önce 163 geri al; `min_istemci_surum` 187'den yüksekse önce indir; sonra `surum.json` → 187 |
| **0a** | **Cihaz sürüm doğrulaması (163 önkoşulu)** | `claude/dort-bolum-kapanis` (179 dosyaları yalnız bu dalda) | — | — | — | `179-cihaz-surum-izi-uygula.sql` → ≥ 7 gün → `179-…-salt-okur.sql` **eşik 1.744.186**: EŞİK ALTI yok → `update stk_ayar set min_istemci_surum = '1.744.186' where id = 'tekil'` | `179-…-geri-al.sql` (iz tablosu kalır); `min_istemci_surum` eski değerine |
| **0b** | **163 — Paket R 18 (tüketim hassasiyeti)** | `claude/tuketim-hassasiyet` (#400 ile birleşti) | — (istemci değişmez; 186 R18 ile sınandı) | — | — | 0a tamam → 164 "0 PARMAK İZİ" ile R17 gövdesi doğrulanır → `163-tuketim-hassasiyet-r18-uygula.sql` | `163-tuketim-hassasiyet-r18-geri-al.sql` → R17 |
| 1 | Planlama bütünlüğü | `claude/planlama-butunluk`, #401 (taslak) | **1.744.217** | **1.744.218** (186 HTML'inden) | 1.744.186 | yok | `surum.json` → 218 |
| 2 | Proses Planlama (kalan iş kuyruğu) | `claude/proses-planlama`, #403 (taslak) | **1.744.219** | **1.744.220** (217 HTML'inden) | 1.744.217 | yok | `surum.json` → 220 |
| 3 | Plan kaydı tek sunucu işlemi + plan bağı koruması + sunucu doğrulamaları | `claude/plan-kaydi-tek-islem`, #404 (taslak) | **1.744.221** | **1.744.222** (219 HTML'inden) | 1.744.219 | **174 — `claude/dort-bolum-kapanis` dalındaki (KR145'li) hâli**, 221 ile aynı bakım penceresinde | planlama durdurulur → `surum.json` → 222 → cihazlar doğrulanır → SONRA `174-plan-kaydi-geri-al.sql` (168 §6–8) |
| 4 | Dört bölüm kapanışı (bölünmüş kalem, rezervasyon tüketimi fişle tek işlem, peşin kur) | `claude/dort-bolum-kapanis`, #405 (taslak) | **1.744.256** | **1.744.257** (`91f5a6071679402d543349774563a4154e34e5a4f177f7181c031604b216cc78`; 221 HTML'inden, fark yalnız sürüm satırları) | 1.744.221 | 256 178 OLMADAN da çalışır (işlev yoksa fiş + ayrı yazma + açılış defteri yoluna döner). **4a:** 256 yayında → 179 salt okur **eşik 1.744.256** ≥ 7 gün EŞİK ALTI yok → `min_istemci_surum = '1.744.256'` → `178-rezervasyon-tuketim-uygula.sql` (eşik 256 değilse dosya hiçbir şey yapmadan durur) | 178 kuruluysa ÖNCE `178-rezervasyon-tuketim-geri-al.sql` (221 kodu rezervasyonu REST ile yazar; 178'in koruması bunu yok sayardı) → `surum.json` → 257 (257 ≥ eşik 256, AT001'e takılmaz) |
| **4b** | **Cari başlık–hareket tutar denetimi (180)** | `claude/dort-bolum-kapanis` | — (istemci değişmez) | — | — | önce `180-cari-tutar-siniflama-salt-okur.sql` (geçmiş fişler: bilgi, düzeltme YOK) → `180-cari-tutar-denetimi-uygula.sql`. İstemci önkoşulu yok (186 / 217 / 219 / 221 / 256 meşru fişleri kabul edilir — cari kapanış zinciri) | `180-cari-tutar-denetimi-geri-al.sql` (istemciden bağımsız, her an) |
| 5 | Ambalaj | ayrı yerel dal (başlamadı) | 1.744.258 | 1.744.259 | 1.744.256 | belirlenecek | belirlenecek |

**4. adımın ayrı kurulum adımları (6 Aralık, yayın karar raporu `182` §3):** 4.1 salt okur ön tarama (`181`, `171`, `180` sınıflama,
`175`; doğru proje) → 4.2 **256 dosyasının yayımlanması** (kapı 1.744.186'da kalır, 178 / 180 YOK — 256 paketsiz çalışır: `182` §2) →
4.3 **cihazların 256'ya geçmesi**, cihaz kimliğiyle ölçülür (`181` eşik 1.744.256: EŞİK ALTI cihaz yok; 179 yalnız kullanıcı başına iz
tutar, tek başına yetmez; 7 gün asgari pencere, kanıt değil) → 4.4 **sürüm kapısı** `min_istemci_surum = '1.744.256'` → 4.5 `181` ile
kapı sonrası doğrulama → 4.6 **178** (mesai dışı önerilir; 256 açık oturumda kurulumu kendisi anlar — yeniden açılış ZORUNLU DEĞİL, `182` §3 G1–G4) → 4.7 `183` ile izsiz teslim yok → 4.8 **180** (önce sınıflama salt okur; istemciden bağımsız). Geri dönüşte: 178 geri al →
`surum.json` 257; 180 ve kapı 1.744.256 yerinde kalır (kapı indirilmez); 257 Z1 / Z3 / A6 kusurlarını GERİ GETİRİR (`182` §5).

**Eşik ve geri dönüş:** `min_istemci_surum` bir kez yükseltildiyse bütün geri dönüş numaraları ondan BÜYÜK olmalı (yoksa geri dönen
cihaz AT001'le yazamaz). Tablodaki her geri dönüş ve derin numara 256'dan büyük ya da (187 / 218 / 220 / 222) yalnız eşik 186 iken
kullanılır; `test/birim-surum-sirasi.js` bunu da denetler. Eşik 256'ya çekildikten sonra 187 / 218 / 220 / 222 KULLANILMAZ (zaten 256'dan
küçük oldukları için cihazlar da geçmez) — derin numaralar (260–264) kullanılır.

**Derin geri dönüş (ayrılmış; 6 Aralık gece **263 derlendi** (254 yerine) (186 kodu, `9b7f1457fdf1ec28c298e799b8338e2392393158f8e1a5e104eb17de8c371e2a`, canlı geçiş planı `185` adım 1–2 geri dönüşü), diğerleri gerektiğinde o kodla `geri2.py` ile derlenir):** tablodaki bütün numaralardan (≤ 259)
yüksek; daha eski koda daha yüksek numara.

| Numara | Kod | Ne zaman |
|---|---|---|
| **1.744.260** | 221 kodu (kapanış yok) | 258 (ambalaj) yayınlandıktan sonra dört bölüm kapanışını geri almak (257 artık küçük; 178 kuruluysa ÖNCE 178 geri al) |
| **1.744.261** | 219 kodu (plan kaydı yok) | 256 ya da üstü yayınlandıktan sonra plan kaydını geri almak (222 artık küçük) |
| **1.744.262** | 217 kodu (Proses yok) | 221 ya da üstü yayınlandıktan sonra Proses'i geri almak |
| **1.744.263** | 186 kodu (#401 yok) | 219 ya da üstü yayınlandıktan sonra #401'i geri almak |
| **1.744.264** | 124 kodu (#400 yok) — G2 | 217 ya da üstü yayınlandıktan sonra #400'ü TAM geri almak (163 kuruluysa ÖNCE 163 geri al; eşik 186 ise 124 kodu 264 numarasıyla geçer) |

Sunucu sırası derin geri dönüşte: hedef kod 221 ya da altıysa ve 178 kuruluysa ÖNCE 178 geri al; 174 kuruluysa ve hedef kod 219 ya da
altıysa 174 geri alma `surum.json` ve cihaz doğrulamasından SONRA; 163 geri alma 124 koduna (264) dönülecekse ÖNCE. 180 ve 179
istemciden bağımsızdır.

Terk edilen numaralar: **129–185**, **188–216**, **223–255** (229 / 230 / 238 / 239 / 247 / 248 / 254 derlenmişti — yalnız dal geçmişinde;
bu turda depodan `git rm` ile çıkarıldı, main'e girmez; öteki hiç derlenmedi). Derlenmiş en yüksek terk numarası 254 < 256: 229 / 238 / 247 /
254'ü açmış sınama cihazı 256'ya kendiliğinden geçer.


</details>

<details><summary>On altıncı düzen (GEÇERSİZ, kayıt için — 247 / 248 / 254)</summary>

### On altıncı düzen (GEÇERSİZ, on yedinci düzenle değişti; kayıt için)

On altıncı düzen (6 Aralık, B-178 kurulum kaybı kapatıldı, dal `claude/dort-bolum-kapanis`, taslak PR #405): 238 işlev yoklamasını
oturumda hatırlıyordu; 178 uygulama açıkken kurulunca o oturumun teslim tüketimi kaybolabiliyordu (`182` §3 B-178). İstemci düzeltildi
(her fişte `fis_kes_rez` / `fis_iptal_rez` yeniden denenir; düz `fis_kes`ten sonra tüketim önce sunucu işlevi `rez_tuketim_tamamla` ile,
o yoksa REST ile yazılır; onarım kaydı yazma sunucuya ETKİLİ ulaşana dek silinmez; geri alma penceresindeki 42883 "işlev yok" sayılır) ve
178'in `rez_tuketim_tamamla`sı çift tüketimi engelleyecek biçimde yeniden yazıldı. Derlenmiş 238 / 239 commit'li → **yeni aday 1.744.247**,
kendi geri dönüşü **1.744.248** (221 kodu); **ambalaj 249 / 250, derin 251–255; 238–246 terk** (238 / 239 derlenmişti, 240–246 hiç).
178'in istemci eşiği (4a kapısı) **1.744.247** (178 dosyası kapı 247 değilse hiçbir şey yapmadan durur). 0a eşiği (163 önkoşulu)
**1.744.186 olarak KALIR**; 174 3. adımda KALIR.

Aşağıdaki metin on beşinci düzenden taşındı; numaralar on altıncı düzene çevrildi.

Bu belge ve `test/birim-surum-sirasi.js` #401 / #403 / #404 dallarında ve bu dalda BİREBİR aynıdır.

**Cihaz sürüm doğrulaması (yeni, 179):** sunucu önkoşulu bir istemci sürümüne bağlı olan her kurulumdan (163, 178) ÖNCE bütün yazan
cihazların o sürümde ya da üstünde olduğu ÖLÇÜLÜR, varsayılmaz. Araç `179-cihaz-surum-izi-uygula.sql` (yalnız iz: istemci koruması olan
38 tabloya yazan her oturumun `x-atolye-surum` başlığını kullanıcı + sürüm başına `stk_cihaz_surum`a yazar; hiçbir yazmayı durdurmaz;
geri alma `179-cihaz-surum-izi-geri-al.sql`) ve `179-cihaz-surum-izi-salt-okur.sql` (eşik ve gün penceresi dosyanın başında). Ölçüt:
iz **en az 7 gün** (haftalık çalışan cihazlar da görünsün) açıkken salt okur çıktısında **"EŞİK ALTI" satırı yok** ve ÖZET "eşik altı 0".
"eski (sonra yeniledi)" engel değildir (aynı kullanıcı sonra eşik üstüyle yazdı). Eşik altı kullanıcı varsa o cihaz yenilenir, ölçüm
tekrarlanır; sonra `stk_ayar.min_istemci_surum` eşiğe çekilir (eşik altı istemci yazamaz: AT001 "uygulamayı yenileyin") ve ANCAK O
ZAMAN sunucu paketi kurulur. Yazmayan (yalnız okuyan) cihaz izde görünmez — zararsız: eşik ilk yazmasında onu durdurur ve yenilettirir.

| Sıra | İş | Dal / PR | Aday | Kendi geri dönüşü | Geri dönüşün kodu | Sunucu | Geri dönüş sırası |
|---|---|---|---|---|---|---|---|
| 0 | (yayında) #400 | main `6b59fc4` | **1.744.186** (`1f16c7da3e36383733669c241f642f85dd8755a916bc79d59401e5866370dfca`) | **1.744.187** (`789093aa8d2e3e18052bfa0d3a5d205f3a62c9dbafe4d6d72302d141993d194c`) | 1.744.124 | Paket R 17 | 163 kuruluysa önce 163 geri al; `min_istemci_surum` 187'den yüksekse önce indir; sonra `surum.json` → 187 |
| **0a** | **Cihaz sürüm doğrulaması (163 önkoşulu)** | `claude/dort-bolum-kapanis` (179 dosyaları yalnız bu dalda) | — | — | — | `179-cihaz-surum-izi-uygula.sql` → ≥ 7 gün → `179-…-salt-okur.sql` **eşik 1.744.186**: EŞİK ALTI yok → `update stk_ayar set min_istemci_surum = '1.744.186' where id = 'tekil'` | `179-…-geri-al.sql` (iz tablosu kalır); `min_istemci_surum` eski değerine |
| **0b** | **163 — Paket R 18 (tüketim hassasiyeti)** | `claude/tuketim-hassasiyet` (#400 ile birleşti) | — (istemci değişmez; 186 R18 ile sınandı) | — | — | 0a tamam → 164 "0 PARMAK İZİ" ile R17 gövdesi doğrulanır → `163-tuketim-hassasiyet-r18-uygula.sql` | `163-tuketim-hassasiyet-r18-geri-al.sql` → R17 |
| 1 | Planlama bütünlüğü | `claude/planlama-butunluk`, #401 (taslak) | **1.744.217** | **1.744.218** (186 HTML'inden) | 1.744.186 | yok | `surum.json` → 218 |
| 2 | Proses Planlama (kalan iş kuyruğu) | `claude/proses-planlama`, #403 (taslak) | **1.744.219** | **1.744.220** (217 HTML'inden) | 1.744.217 | yok | `surum.json` → 220 |
| 3 | Plan kaydı tek sunucu işlemi + plan bağı koruması + sunucu doğrulamaları | `claude/plan-kaydi-tek-islem`, #404 (taslak) | **1.744.221** | **1.744.222** (219 HTML'inden) | 1.744.219 | **174 — `claude/dort-bolum-kapanis` dalındaki (KR145'li) hâli**, 221 ile aynı bakım penceresinde | planlama durdurulur → `surum.json` → 222 → cihazlar doğrulanır → SONRA `174-plan-kaydi-geri-al.sql` (168 §6–8) |
| 4 | Dört bölüm kapanışı (bölünmüş kalem, rezervasyon tüketimi fişle tek işlem, peşin kur) | `claude/dort-bolum-kapanis`, #405 (taslak) | **1.744.247** | **1.744.248** (`05e5426169f9fa678a97f30490cd87b97d57a9ef667eae015121b7f2c819d75b`; 221 HTML'inden, fark yalnız sürüm satırları) | 1.744.221 | 247 178 OLMADAN da çalışır (işlev yoksa fiş + ayrı yazma + açılış defteri yoluna döner). **4a:** 247 yayında → 179 salt okur **eşik 1.744.247** ≥ 7 gün EŞİK ALTI yok → `min_istemci_surum = '1.744.247'` → `178-rezervasyon-tuketim-uygula.sql` (eşik 247 değilse dosya hiçbir şey yapmadan durur) | 178 kuruluysa ÖNCE `178-rezervasyon-tuketim-geri-al.sql` (221 kodu rezervasyonu REST ile yazar; 178'in koruması bunu yok sayardı) → `surum.json` → 248 (248 ≥ eşik 247, AT001'e takılmaz) |
| **4b** | **Cari başlık–hareket tutar denetimi (180)** | `claude/dort-bolum-kapanis` | — (istemci değişmez) | — | — | önce `180-cari-tutar-siniflama-salt-okur.sql` (geçmiş fişler: bilgi, düzeltme YOK) → `180-cari-tutar-denetimi-uygula.sql`. İstemci önkoşulu yok (186 / 217 / 219 / 221 / 247 meşru fişleri kabul edilir — cari kapanış zinciri) | `180-cari-tutar-denetimi-geri-al.sql` (istemciden bağımsız, her an) |
| 5 | Ambalaj | ayrı yerel dal (başlamadı) | 1.744.249 | 1.744.250 | 1.744.247 | belirlenecek | belirlenecek |

**4. adımın ayrı kurulum adımları (6 Aralık, yayın karar raporu `182` §3):** 4.1 salt okur ön tarama (`181`, `171`, `180` sınıflama,
`175`; doğru proje) → 4.2 **247 dosyasının yayımlanması** (kapı 1.744.186'da kalır, 178 / 180 YOK — 247 paketsiz çalışır: `182` §2) →
4.3 **cihazların 247'ye geçmesi**, cihaz kimliğiyle ölçülür (`181` eşik 1.744.247: EŞİK ALTI cihaz yok; 179 yalnız kullanıcı başına iz
tutar, tek başına yetmez; 7 gün asgari pencere, kanıt değil) → 4.4 **sürüm kapısı** `min_istemci_surum = '1.744.247'` → 4.5 `181` ile
kapı sonrası doğrulama → 4.6 **178** (mesai dışı önerilir; 247 açık oturumda kurulumu kendisi anlar — yeniden açılış ZORUNLU DEĞİL, `182` §3 G1–G4) → 4.7 `183` ile izsiz teslim yok → 4.8 **180** (önce sınıflama salt okur; istemciden bağımsız). Geri dönüşte: 178 geri al →
`surum.json` 248; 180 ve kapı 1.744.247 yerinde kalır (kapı indirilmez); 248 Z1 / Z3 / A6 kusurlarını GERİ GETİRİR (`182` §5).

**Eşik ve geri dönüş:** `min_istemci_surum` bir kez yükseltildiyse bütün geri dönüş numaraları ondan BÜYÜK olmalı (yoksa geri dönen
cihaz AT001'le yazamaz). Tablodaki her geri dönüş ve derin numara 247'den büyük ya da (187 / 218 / 220 / 222) yalnız eşik 186 iken
kullanılır; `test/birim-surum-sirasi.js` bunu da denetler. Eşik 247'ye çekildikten sonra 187 / 218 / 220 / 222 KULLANILMAZ (zaten 247'den
küçük oldukları için cihazlar da geçmez) — derin numaralar (251–255) kullanılır.

**Derin geri dönüş (ayrılmış; 6 Aralık gece **254 derlendi** (186 kodu, `5243d8d6fdc5b0f29b22957365cab1bffca2c8b015d212c25528abf536e966e4`, canlı geçiş planı `185` adım 1–2 geri dönüşü), diğerleri gerektiğinde o kodla `geri2.py` ile derlenir):** tablodaki bütün numaralardan (≤ 250)
yüksek; daha eski koda daha yüksek numara.

| Numara | Kod | Ne zaman |
|---|---|---|
| **1.744.251** | 221 kodu (kapanış yok) | 249 (ambalaj) yayınlandıktan sonra dört bölüm kapanışını geri almak (248 artık küçük; 178 kuruluysa ÖNCE 178 geri al) |
| **1.744.252** | 219 kodu (plan kaydı yok) | 247 ya da üstü yayınlandıktan sonra plan kaydını geri almak (222 artık küçük) |
| **1.744.253** | 217 kodu (Proses yok) | 221 ya da üstü yayınlandıktan sonra Proses'i geri almak |
| **1.744.254** | 186 kodu (#401 yok) | 219 ya da üstü yayınlandıktan sonra #401'i geri almak |
| **1.744.255** | 124 kodu (#400 yok) — G2 | 217 ya da üstü yayınlandıktan sonra #400'ü TAM geri almak (163 kuruluysa ÖNCE 163 geri al; eşik 186 ise 124 kodu 255 numarasıyla geçer) |

Sunucu sırası derin geri dönüşte: hedef kod 221 ya da altıysa ve 178 kuruluysa ÖNCE 178 geri al; 174 kuruluysa ve hedef kod 219 ya da
altıysa 174 geri alma `surum.json` ve cihaz doğrulamasından SONRA; 163 geri alma 124 koduna (255) dönülecekse ÖNCE. 180 ve 179
istemciden bağımsızdır.

Terk edilen numaralar: **129–185**, **188–216**, **223–246** (229 / 230 / 238 / 239 derlenmişti, yalnız bu dalda ve geçmişte; öteki hiç
derlenmedi). Derlenmiş en yüksek terk numarası 239 < 247: 229'u ya da 238'i açmış sınama cihazı 247'ye kendiliğinden geçer.

</details>

<details><summary>On beşinci düzen (GEÇERSİZ, kayıt için — 238 / 239)</summary>

### On beşinci düzen (GEÇERSİZ, on altıncı düzenle değişti; kayıt için)

On beşinci düzen (6 Aralık, dört bölüm kapanışı Z3, dal `claude/dort-bolum-kapanis`): dört bölüm kapanışının istemcisi yeniden değişti
(teslim / iptal rezervasyon farkını fişle aynı sunucu işleminde gönderiyor — `fis_kes_rez` / `fis_iptal_rez`, sunucu paketi **178**).
Derlenmiş 229 / 230 commit'li olduğundan üstlerine yazılmaz → **yeni aday 1.744.238**, kendi geri dönüşü **1.744.239** (221 kodu).
238, ambalaja ayrılmış 231 / 232'den ve derin geri dönüşlere ayrılmış 233–237'den BÜYÜK → **ambalaj 240 / 241'e, derin 242–246'ya
taşındı; 229–237 terk edildi** (229 / 230 derlenmişti, 231–237 hiç derlenmedi). Bu belge ve `test/birim-surum-sirasi.js` #401 / #403 /
#404 dallarında ve bu dalda BİREBİR aynıdır.

**Cihaz sürüm doğrulaması (yeni, 179):** sunucu önkoşulu bir istemci sürümüne bağlı olan her kurulumdan (163, 178) ÖNCE bütün yazan
cihazların o sürümde ya da üstünde olduğu ÖLÇÜLÜR, varsayılmaz. Araç `179-cihaz-surum-izi-uygula.sql` (yalnız iz: istemci koruması olan
38 tabloya yazan her oturumun `x-atolye-surum` başlığını kullanıcı + sürüm başına `stk_cihaz_surum`a yazar; hiçbir yazmayı durdurmaz;
geri alma `179-cihaz-surum-izi-geri-al.sql`) ve `179-cihaz-surum-izi-salt-okur.sql` (eşik ve gün penceresi dosyanın başında). Ölçüt:
iz **en az 7 gün** (haftalık çalışan cihazlar da görünsün) açıkken salt okur çıktısında **"EŞİK ALTI" satırı yok** ve ÖZET "eşik altı 0".
"eski (sonra yeniledi)" engel değildir (aynı kullanıcı sonra eşik üstüyle yazdı). Eşik altı kullanıcı varsa o cihaz yenilenir, ölçüm
tekrarlanır; sonra `stk_ayar.min_istemci_surum` eşiğe çekilir (eşik altı istemci yazamaz: AT001 "uygulamayı yenileyin") ve ANCAK O
ZAMAN sunucu paketi kurulur. Yazmayan (yalnız okuyan) cihaz izde görünmez — zararsız: eşik ilk yazmasında onu durdurur ve yenilettirir.

| Sıra | İş | Dal / PR | Aday | Kendi geri dönüşü | Geri dönüşün kodu | Sunucu | Geri dönüş sırası |
|---|---|---|---|---|---|---|---|
| 0 | (yayında) #400 | main `6b59fc4` | **1.744.186** (`1f16c7da3e36383733669c241f642f85dd8755a916bc79d59401e5866370dfca`) | **1.744.187** (`789093aa8d2e3e18052bfa0d3a5d205f3a62c9dbafe4d6d72302d141993d194c`) | 1.744.124 | Paket R 17 | 163 kuruluysa önce 163 geri al; `min_istemci_surum` 187'den yüksekse önce indir; sonra `surum.json` → 187 |
| **0a** | **Cihaz sürüm doğrulaması (163 önkoşulu)** | `claude/dort-bolum-kapanis` (179 dosyaları yalnız bu dalda) | — | — | — | `179-cihaz-surum-izi-uygula.sql` → ≥ 7 gün → `179-…-salt-okur.sql` **eşik 1.744.186**: EŞİK ALTI yok → `update stk_ayar set min_istemci_surum = '1.744.186' where id = 'tekil'` | `179-…-geri-al.sql` (iz tablosu kalır); `min_istemci_surum` eski değerine |
| **0b** | **163 — Paket R 18 (tüketim hassasiyeti)** | `claude/tuketim-hassasiyet` (#400 ile birleşti) | — (istemci değişmez; 186 R18 ile sınandı) | — | — | 0a tamam → 164 "0 PARMAK İZİ" ile R17 gövdesi doğrulanır → `163-tuketim-hassasiyet-r18-uygula.sql` | `163-tuketim-hassasiyet-r18-geri-al.sql` → R17 |
| 1 | Planlama bütünlüğü | `claude/planlama-butunluk`, #401 (taslak) | **1.744.217** | **1.744.218** (186 HTML'inden) | 1.744.186 | yok | `surum.json` → 218 |
| 2 | Proses Planlama (kalan iş kuyruğu) | `claude/proses-planlama`, #403 (taslak) | **1.744.219** | **1.744.220** (217 HTML'inden) | 1.744.217 | yok | `surum.json` → 220 |
| 3 | Plan kaydı tek sunucu işlemi + plan bağı koruması + sunucu doğrulamaları | `claude/plan-kaydi-tek-islem`, #404 (taslak) | **1.744.221** | **1.744.222** (219 HTML'inden) | 1.744.219 | **174 — `claude/dort-bolum-kapanis` dalındaki (KR145'li) hâli**, 221 ile aynı bakım penceresinde | planlama durdurulur → `surum.json` → 222 → cihazlar doğrulanır → SONRA `174-plan-kaydi-geri-al.sql` (168 §6–8) |
| 4 | Dört bölüm kapanışı (bölünmüş kalem, rezervasyon tüketimi fişle tek işlem, peşin kur) | `claude/dort-bolum-kapanis` (PR açılmadı) | **1.744.238** | **1.744.239** (`db99da7d921b7417d475343c9b2d5c0a9242f299953d14914f2c4f5ebc27f2bb`; 221 HTML'inden, fark yalnız 5 sürüm satırı) | 1.744.221 | 238 178 OLMADAN da çalışır (işlev yoksa fiş + ayrı yazma + açılış defteri yoluna döner). **4a:** 238 yayında → 179 salt okur **eşik 1.744.238** ≥ 7 gün EŞİK ALTI yok → `min_istemci_surum = '1.744.238'` → `178-rezervasyon-tuketim-uygula.sql` (eşik 238 değilse dosya hiçbir şey yapmadan durur) | 178 kuruluysa ÖNCE `178-rezervasyon-tuketim-geri-al.sql` (221 kodu rezervasyonu REST ile yazar; 178'in koruması bunu yok sayardı) → `surum.json` → 239 (239 ≥ eşik 238, AT001'e takılmaz) |
| **4b** | **Cari başlık–hareket tutar denetimi (180)** | `claude/dort-bolum-kapanis` | — (istemci değişmez) | — | — | önce `180-cari-tutar-siniflama-salt-okur.sql` (geçmiş fişler: bilgi, düzeltme YOK) → `180-cari-tutar-denetimi-uygula.sql`. İstemci önkoşulu yok (186 / 217 / 219 / 221 / 238 meşru fişleri kabul edilir — cari kapanış zinciri) | `180-cari-tutar-denetimi-geri-al.sql` (istemciden bağımsız, her an) |
| 5 | Ambalaj | ayrı yerel dal (başlamadı) | 1.744.240 | 1.744.241 | 1.744.238 | belirlenecek | belirlenecek |

**4. adımın ayrı kurulum adımları (6 Aralık, yayın karar raporu `182` §3):** 4.1 salt okur ön tarama (`181`, `171`, `180` sınıflama,
`175`; doğru proje) → 4.2 **238 dosyasının yayımlanması** (kapı 1.744.186'da kalır, 178 / 180 YOK — 238 paketsiz çalışır: `182` §2) →
4.3 **cihazların 238'e geçmesi**, cihaz kimliğiyle ölçülür (`181` eşik 1.744.238: EŞİK ALTI cihaz yok; 179 yalnız kullanıcı başına iz
tutar, tek başına yetmez; 7 gün asgari pencere, kanıt değil) → 4.4 **sürüm kapısı** `min_istemci_surum = '1.744.238'` → 4.5 `181` ile
kapı sonrası doğrulama → 4.6 **178** (mesai dışı; ardından HER cihazda uygulama kapatılıp açılır — 238 işlev yoklamasını oturumda
hatırlar) → 4.7 `183` ile izsiz teslim yok → 4.8 **180** (önce sınıflama salt okur; istemciden bağımsız). Geri dönüşte: 178 geri al →
`surum.json` 239; 180 ve kapı 1.744.238 yerinde kalır (kapı indirilmez); 239 Z1 / Z3 / A6 kusurlarını GERİ GETİRİR (`182` §5).

**Eşik ve geri dönüş:** `min_istemci_surum` bir kez yükseltildiyse bütün geri dönüş numaraları ondan BÜYÜK olmalı (yoksa geri dönen
cihaz AT001'le yazamaz). Tablodaki her geri dönüş ve derin numara 238'den büyük ya da (187 / 218 / 220 / 222) yalnız eşik 186 iken
kullanılır; `test/birim-surum-sirasi.js` bunu da denetler. Eşik 238'e çekildikten sonra 187 / 218 / 220 / 222 KULLANILMAZ (zaten 238'den
küçük oldukları için cihazlar da geçmez) — derin numaralar (242–246) kullanılır.

**Derin geri dönüş (ayrılmış, hiçbiri derlenmedi; gerektiğinde o kodla `geri2.py` ile derlenir):** tablodaki bütün numaralardan (≤ 241)
yüksek; daha eski koda daha yüksek numara.

| Numara | Kod | Ne zaman |
|---|---|---|
| **1.744.242** | 221 kodu (kapanış yok) | 240 (ambalaj) yayınlandıktan sonra dört bölüm kapanışını geri almak (239 artık küçük; 178 kuruluysa ÖNCE 178 geri al) |
| **1.744.243** | 219 kodu (plan kaydı yok) | 238 ya da üstü yayınlandıktan sonra plan kaydını geri almak (222 artık küçük) |
| **1.744.244** | 217 kodu (Proses yok) | 221 ya da üstü yayınlandıktan sonra Proses'i geri almak |
| **1.744.245** | 186 kodu (#401 yok) | 219 ya da üstü yayınlandıktan sonra #401'i geri almak |
| **1.744.246** | 124 kodu (#400 yok) — G2 | 217 ya da üstü yayınlandıktan sonra #400'ü TAM geri almak (163 kuruluysa ÖNCE 163 geri al; eşik 186 ise 124 kodu 246 numarasıyla geçer) |

Sunucu sırası derin geri dönüşte: hedef kod 221 ya da altıysa ve 178 kuruluysa ÖNCE 178 geri al; 174 kuruluysa ve hedef kod 219 ya da
altıysa 174 geri alma `surum.json` ve cihaz doğrulamasından SONRA; 163 geri alma 124 koduna (246) dönülecekse ÖNCE. 180 ve 179
istemciden bağımsızdır.

Terk edilen numaralar: **129–185**, **188–216**, **223–237** (229 / 230 derlenmişti, yalnız bu dalda ve geçmişte; öteki hiç derlenmedi).
Derlenmiş en yüksek terk numarası 230 < 238: 229'u açmış sınama cihazı 238'e kendiliğinden geçer.

</details>

## Tablo — on dördüncü düzen (GEÇERSİZ, on beşinci düzenle değişti; kayıt için)

On dördüncü düzen (6 Aralık, dört bölüm kapanışı, dal `claude/dort-bolum-kapanis`): #404'ün üstüne **1.744.229** eklendi (satış / alış
fişinde bölünmüş sipariş kalemi, teslim yanıtı kaybında rezervasyon tüketimi, farklı birimli peşin tahsilatta kur kaydı; sunucuda 174'ün
güncel hâli KR145). 229, ambalaja ayrılmış 223 / 224'ten ve derin geri dönüşlere ayrılmış 225–228'den BÜYÜK; yayın sırası artan kalsın ve
her derin numara tablodaki bütün numaralardan büyük olsun diye **ambalaj 231 / 232'ye, derin geri dönüşler 233–237'ye taşındı; 223–228
terk edildi** (hiçbiri derlenmedi). Bu belge ve `test/birim-surum-sirasi.js` bu dalda günceldir; #401 / #403 / #404 dallarındaki
kopyalar on üçüncü düzende kaldı (GEÇERSİZ) — o dallara yeniden yazılmadı (bu turda PR'lara dokunulmadı).

**163'ün yeri AÇIKÇA (önceki düzenler 163'ü "ayrı karar" diye atlıyordu):** 163 (Paket R 18, tüketim hassasiyeti; yalnız
`rct_teslim_fis_denetle` ve `rct_surum` değişir) istemci önkoşulu #400 = 1.744.186 — **zaten yayında**. Aşağıdaki 217 / 219 / 221 / 229
paketlerinin ekran düzeyindeki bütün kanıtı (zincir, cari kapanışı, tam koşu) **R18 şablonunda** (`b17_156_r18`, `pk174`, `pk174k`;
`rct_surum()` = 18) toplandı; canlı R17'de. Bu yüzden 163 **sıra 0b**: #401'den ÖNCE, tek başına, kendi bakım penceresinde kurulur —
böylece canlı sunucu sınanan sunucuyla aynı olur. 174 R17'de de sınandı (163 geri alınmış `pk174k` = `r17_174k`: plan kaydı sınaması
240/240, emir bağı sınaması 23/23 — `test/inceleme/sonuc-174-r17.txt`); yani 163 kurulmadan 174 kurulsa sunucu düzeyinde sorun yok,
ama ekran zinciri R17'de ayrıca koşulmadıkça "sınanan = kurulan" sağlanmaz (bkz. 177 §6).

| Sıra | İş | Dal / PR | Aday | Kendi geri dönüşü | Geri dönüşün kodu | Sunucu | Geri dönüş sırası |
|---|---|---|---|---|---|---|---|
| 0 | (yayında) #400 | main `6b59fc4` | **1.744.186** (`1f16c7da3e36383733669c241f642f85dd8755a916bc79d59401e5866370dfca`) | **1.744.187** (`789093aa8d2e3e18052bfa0d3a5d205f3a62c9dbafe4d6d72302d141993d194c`) | 1.744.124 | Paket R 17 | 163 kuruluysa önce 163 geri al, sonra `surum.json` → 187 |
| **0b** | **163 — Paket R 18 (tüketim hassasiyeti)** | `claude/tuketim-hassasiyet` (#400 ile birleşti) | — (istemci değişmez; 186 R18 ile sınandı) | — | — | önce 164 "0 PARMAK İZİ" ile R17 gövdesi doğrulanır → `163-tuketim-hassasiyet-r18-uygula.sql` | `163-tuketim-hassasiyet-r18-geri-al.sql` → R17 (istemci olduğu yerde kalır; 186 / 217 / 219 / 221 / 229 R17'de de çalışır) |
| 1 | Planlama bütünlüğü | `claude/planlama-butunluk`, #401 (taslak) | **1.744.217** | **1.744.218** (186 HTML'inden) | 1.744.186 | yok | `surum.json` → 218 |
| 2 | Proses Planlama (kalan iş kuyruğu) | `claude/proses-planlama`, #403 (taslak) | **1.744.219** | **1.744.220** (217 HTML'inden) | 1.744.217 | yok | `surum.json` → 220 |
| 3 | Plan kaydı tek sunucu işlemi + plan bağı koruması + sunucu doğrulamaları | `claude/plan-kaydi-tek-islem`, #404 (taslak) | **1.744.221** | **1.744.222** (219 HTML'inden) | 1.744.219 | **174 — bu daldaki (KR145'li) hâli, sha256 `de1c95c2…d9d8`** (#404 dalındaki `a8973f8e…1492` DEĞİL), 221 ile aynı bakım penceresinde | planlama durdurulur → `surum.json` → 222 → cihazlar doğrulanır → SONRA `174-plan-kaydi-geri-al.sql` (168 §6–8) |
| 4 | Dört bölüm kapanışı | `claude/dort-bolum-kapanis` (PR açılmadı) | **1.744.229** (`8992375a9ae30fd077f9bea7479c0da11de78703d1dbb45ca9936eb1c6875bd4`) | **1.744.230** (`1062a46a73faf060fc0cb2edcfcf4bb2e2dad6a74f8c4209866dd7b4b485aaa8`; 221 HTML'inden, fark yalnız 5 sürüm satırı) | 1.744.221 | yok (174'ün KR145'i 3. adımda kurulmuş olur) | `surum.json` → 230 |
| 5 | Ambalaj | ayrı yerel dal (başlamadı) | 1.744.231 | 1.744.232 | 1.744.229 | belirlenecek | belirlenecek |

**Derin geri dönüş (ayrılmış, hiçbiri derlenmedi; gerektiğinde o kodla `geri2.py` ile derlenir):** tablodaki bütün numaralardan (≤ 232)
yüksek; daha eski koda daha yüksek numara.

| Numara | Kod | Ne zaman |
|---|---|---|
| **1.744.233** | 221 kodu (kapanış yok) | 231 (ambalaj) yayınlandıktan sonra dört bölüm kapanışını geri almak (230 artık küçük) |
| **1.744.234** | 219 kodu (plan kaydı yok) | 229 ya da üstü yayınlandıktan sonra plan kaydını geri almak (222 artık küçük) |
| **1.744.235** | 217 kodu (Proses yok) | 221 ya da üstü yayınlandıktan sonra Proses'i geri almak |
| **1.744.236** | 186 kodu (#401 yok) | 219 ya da üstü yayınlandıktan sonra #401'i geri almak |
| **1.744.237** | 124 kodu (#400 yok) — G2 | 217 ya da üstü yayınlandıktan sonra #400'ü TAM geri almak (163 kuruluysa ÖNCE 163 geri al) |

Örnekler (`test/birim-surum-sirasi.js`, 321 zincir adımı): 229 yayında → 221 koduna 230; 219 koduna **234**; 221 yayında → 217 koduna
**235**; 186 koduna **236**; 124 koduna **237**. Sunucu sırası: 174 kuruluysa ve hedef kod 219 ya da altıysa 174 geri alma `surum.json` ve
cihaz doğrulamasından SONRA; 163 geri alma istemciden bağımsız (R17'de bütün adaylar çalışır), 124 koduna (237) dönülecekse ÖNCE.

Terk edilen numaralar: **129–185**, **188–216**, **223–228** (on dördüncü düzen; hiç derlenmedi).

## Tablo — on üçüncü düzen (GEÇERSİZ, on dördüncü düzenle değişti; kayıt için)

On üçüncü düzen (6 Aralık, kapanış 5): ikinci bağımsız inceleme üç paketin kodunu yeniden değiştirdi (#401: aynı siparişte koli
payının çift düşülmesi, yalnız üretim planlı MRP'de net dağıtımı, kalem net yuvarlama artığı, paylaşılan emrin stoğa girişinin iki kez
sayılması; #403: geri dönen tamir, kısmen hazır üst sınırı, tamir işinin sonucu; #404: 174 alan / tür doğrulamaları, planlı kalemin
miktar / beden değişikliği (KR144), ürün / renk / beden korunumu). Derlenmiş 205–210 commit'li olduğundan üstlerine yazılmaz (`yap.sh`
kuralı) → **yeni numaralar, bugüne dek derlenen her numaradan (≤ 210) büyük**; ayrılmış 211–216 (hiç derlenmedi) de terk edilir.
Kural (kullanıcı): geri dönüş numarası, herhangi bir cihazın o ana dek gördüğü en yüksek sürümden BÜYÜK olmalı. Bu dosya #401, Proses ve
plan kaydı dallarında BİREBİR aynıdır (`test/birim-surum-sirasi.js` de).

| Sıra | İş | Dal / PR | Aday | Kendi geri dönüşü | Geri dönüşün kodu | Sunucu | Geri dönüş sırası |
|---|---|---|---|---|---|---|---|
| 0 | (yayında) #400 | main `6b59fc4` | **1.744.186** (`1f16c7da3e36383733669c241f642f85dd8755a916bc79d59401e5866370dfca`) | **1.744.187** (`789093aa8d2e3e18052bfa0d3a5d205f3a62c9dbafe4d6d72302d141993d194c`) | 1.744.124 | Paket R 17 (163 kurulmadı) | 163 kuruluysa önce geri al, sonra `surum.json` → 187 |
| 1 | Planlama bütünlüğü | `claude/planlama-butunluk`, #401 (taslak) | **1.744.217** | **1.744.218** (186 HTML'inden; fark yalnız sürüm satırları) | 1.744.186 | yok | `surum.json` → 218 |
| 2 | Proses Planlama (kalan iş kuyruğu) | `claude/proses-planlama`, #403 (taslak) | **1.744.219** | **1.744.220** (217 HTML'inden) | 1.744.217 | yok | `surum.json` → 220 |
| 3 | Plan kaydı tek sunucu işlemi + plan bağı koruması + sunucu doğrulamaları | `claude/plan-kaydi-tek-islem`, #404 (taslak) | **1.744.221** | **1.744.222** (219 HTML'inden) | 1.744.219 | 174 — 221 ile aynı bakım penceresinde | planlama durdurulur → `surum.json` → 222 → cihazlar doğrulanır → SONRA `174-plan-kaydi-geri-al.sql` (168 §6–8) |
| 4 | Ambalaj | ayrı yerel dal (başlamadı) | 1.744.223 | 1.744.224 | 1.744.221 | belirlenecek | belirlenecek |

Hash'ler her paketin PR'ında ve yayın karar raporunda; tablo yalnız numarayı ve sırayı sabitler.

**Kendi geri dönüşünün geçerliliği:** bir paketin kendi geri dönüşü (187 / 218 / 220 / 222 / 224) YALNIZ o paketin adayı, cihazların
gördüğü en yüksek numarayken kullanılır. Örnek: 219 yayınlandıktan sonra 218 (186 kodu) KULLANILMAZ — 219'yi açmış cihaz 218'ya geçmez.

**Derin geri dönüş (ayrılmış, hiçbiri derlenmedi; gerektiğinde o kodla derlenir):** tablodaki bütün numaralardan (≤ 224) yüksek; daha
eski koda daha yüksek numara.

| Numara | Kod | Ne zaman |
|---|---|---|
| **1.744.225** | 219 kodu (Proses, plan kaydı yok) | 223 (ambalaj) yayınlandıktan sonra plan kaydını geri almak (222 artık küçük) |
| **1.744.226** | 217 kodu (#401, Proses yok) | 219 ya da üstü yayınlandıktan sonra Proses'i geri almak |
| **1.744.227** | 186 kodu (#401 yok) | 219 ya da üstü yayınlandıktan sonra #401'i geri almak |
| **1.744.228** | 124 kodu (#400 yok) — G2 | 217 ya da üstü yayınlandıktan sonra #400'ü TAM geri almak |

Örnekler (`test/birim-surum-sirasi.js` bütün geriye dönüş zincirlerini denetler): 221 yayında → 219 koduna 222; 217 koduna **226**;
186 koduna **227**; 124 koduna **228**. 221 → 222 → 226 → 227 → 228 zinciri her adımda yukarı.
Sunucu sırası derin geri dönüşte de geçerli: 174 kuruluysa ve hedef kod 219 ya da altıysa, 174 geri alma `surum.json` ve cihaz
doğrulamasından SONRA (168 §7); 163 kuruluysa 228'dan önce 163 geri alınır.

Terk edilen numaralar (yayınlanmadı, hiçbir yere yönlendirilmez): **129–185**, **188–216**. Bunlardan 188 / 189, 193 / 194, 195 / 196,
197 / 198, 205–210 derlenmişti (yalnız dallarda; daldan çıkarıldı, geçmişte durur); 190–192, 199–204 ve 211–216 hiç derlenmedi. Derlenmiş
terk numarasını açmış bir sınama cihazı da yeni adaylara kendiliğinden geçer (hepsi ≤ 210 < 217).

<details><summary>On ikinci düzen (GEÇERSİZ, kayıt için)</summary>

### On ikinci düzen

On ikinci düzen (6 Aralık, kapanış): üç paketin bağımsız incelemesi kod değişikliği getirdi (#401: alış rezervasyonu net açığa, defter
satır sırası, koli + stoğa giren çift sayım, ürün kartı / depo okutma ortak hesap; #403: aynı beden iki satır, geri dönen tamir, kısmen
hazır; #404: 174 geri al işlevinin bağ denetimi, işlem bayrağı, alan doğrulamaları). Derlenmiş 188 / 193 / 197 (ve 189 / 194 / 198)
commit'li olduğundan üstlerine yazılmaz (`yap.sh` kuralı) → **yeni numaralar, bugüne dek derlenen her numaradan (≤ 198) büyük**.
Kural (kullanıcı): geri dönüş numarası, herhangi bir cihazın o ana dek gördüğü en yüksek sürümden BÜYÜK olmalı. Bu dosya #401, Proses ve
plan kaydı dallarında BİREBİR aynıdır (`test/birim-surum-sirasi.js` de).

| Sıra | İş | Dal / PR | Aday | Kendi geri dönüşü | Geri dönüşün kodu | Sunucu | Geri dönüş sırası |
|---|---|---|---|---|---|---|---|
| 0 | (yayında) #400 | main `6b59fc4` | **1.744.186** (`1f16c7da3e36383733669c241f642f85dd8755a916bc79d59401e5866370dfca`) | **1.744.187** (`789093aa8d2e3e18052bfa0d3a5d205f3a62c9dbafe4d6d72302d141993d194c`) | 1.744.124 | Paket R 17 (163 kurulmadı) | 163 kuruluysa önce geri al, sonra `surum.json` → 187 |
| 1 | Planlama bütünlüğü | `claude/planlama-butunluk`, #401 (taslak) | **1.744.205** | **1.744.206** (186 HTML'inden; fark yalnız sürüm satırları) | 1.744.186 | yok | `surum.json` → 206 |
| 2 | Proses Planlama (kalan iş kuyruğu) | `claude/proses-planlama`, #403 (taslak) | **1.744.207** | **1.744.208** (205 HTML'inden) | 1.744.205 | yok | `surum.json` → 208 |
| 3 | Plan kaydı tek sunucu işlemi + plan bağı koruması + sunucu doğrulamaları | `claude/plan-kaydi-tek-islem`, #404 (taslak) | **1.744.209** | **1.744.210** (207 HTML'inden) | 1.744.207 | 174 — 209 ile aynı bakım penceresinde | planlama durdurulur → `surum.json` → 210 → cihazlar doğrulanır → SONRA `174-plan-kaydi-geri-al.sql` (168 §6–8) |
| 4 | Ambalaj | ayrı yerel dal (başlamadı) | 1.744.211 | 1.744.212 | 1.744.209 | belirlenecek | belirlenecek |

Hash'ler her paketin PR'ında ve yayın karar raporunda; tablo yalnız numarayı ve sırayı sabitler.

**Kendi geri dönüşünün geçerliliği:** bir paketin kendi geri dönüşü (187 / 206 / 208 / 210 / 212) YALNIZ o paketin adayı, cihazların
gördüğü en yüksek numarayken kullanılır. Örnek: 207 yayınlandıktan sonra 206 (186 kodu) KULLANILMAZ — 207'yi açmış cihaz 206'ya geçmez.

**Derin geri dönüş (ayrılmış, hiçbiri derlenmedi; gerektiğinde o kodla derlenir):** tablodaki bütün numaralardan (≤ 212) yüksek; daha
eski koda daha yüksek numara.

| Numara | Kod | Ne zaman |
|---|---|---|
| **1.744.213** | 207 kodu (Proses, plan kaydı yok) | 211 (ambalaj) yayınlandıktan sonra plan kaydını geri almak (210 artık küçük) |
| **1.744.214** | 205 kodu (#401, Proses yok) | 207 ya da üstü yayınlandıktan sonra Proses'i geri almak |
| **1.744.215** | 186 kodu (#401 yok) | 207 ya da üstü yayınlandıktan sonra #401'i geri almak |
| **1.744.216** | 124 kodu (#400 yok) — G2 | 205 ya da üstü yayınlandıktan sonra #400'ü TAM geri almak |

Örnekler (`test/birim-surum-sirasi.js` bütün geriye dönüş zincirlerini denetler): 209 yayında → 207 koduna 210; 205 koduna **214**;
186 koduna **215**; 124 koduna **216**. 209 → 210 → 214 → 215 → 216 zinciri her adımda yukarı.
Sunucu sırası derin geri dönüşte de geçerli: 174 kuruluysa ve hedef kod 207 ya da altıysa, 174 geri alma `surum.json` ve cihaz
doğrulamasından SONRA (168 §7); 163 kuruluysa 216'dan önce 163 geri alınır.

Terk edilen numaralar (yayınlanmadı, hiçbir yere yönlendirilmez): **129–185**, **188–204**. Bunlardan 188 / 189, 193 / 194, 195 / 196,
197 / 198 derlenmişti (yalnız dallarda; daldan çıkarıldı, geçmişte durur); 190–192 ve 199–204 hiç derlenmedi. Derlenmiş terk numarasını
açmış bir sınama cihazı da yeni adaylara kendiliğinden geçer (hepsi ≤ 198 < 205).

</details>

<details><summary>On birinci düzen (GEÇERSİZ, kayıt için)</summary>

### On birinci düzen

On birinci düzen (6 Aralık): adaylar ve paketlerin KENDİ geri dönüşleri onuncu düzenle aynı; yeni olan **derin geri dönüş** numaraları.
Kural (kullanıcı): geri dönüş numarası, herhangi bir cihazın o ana dek gördüğü en yüksek sürümden BÜYÜK olmalı; üst paketler
yayınlandıktan sonra 189 / 194'e sırayla dönülebileceği varsayılmaz. Bu dosya #401, Proses ve plan kaydı dallarında BİREBİR aynıdır
(`test/birim-surum-sirasi.js` de).

| Sıra | İş | Dal / PR | Aday | Kendi geri dönüşü | Geri dönüşün kodu | Sunucu | Geri dönüş sırası |
|---|---|---|---|---|---|---|---|
| 0 | (yayında) #400 | main `6b59fc4` | **1.744.186** (`1f16c7da3e36383733669c241f642f85dd8755a916bc79d59401e5866370dfca`) | **1.744.187** (`789093aa8d2e3e18052bfa0d3a5d205f3a62c9dbafe4d6d72302d141993d194c`) | 1.744.124 | Paket R 17 (163 kurulmadı) | 163 kuruluysa önce geri al, sonra `surum.json` → 187 |
| 1 | Planlama bütünlüğü | `claude/planlama-butunluk`, #401 (taslak) | **1.744.188** (`c42f23c736ffab4fd5ee25eb980cee21c42d0648daef4c66ab8bed736fbafcd7`) | **1.744.189** (`41dc40097c989aeeb1c8972ce590ba969941383e3057ebbc98e7c6093787a1d5`) | 1.744.186 | yok | `surum.json` → 189 |
| 2 | Proses Planlama (kalan iş kuyruğu) | `claude/proses-planlama`, #403 (taslak) | **1.744.193** (`b4f3f9d683bdd00034fab9ff05691d7390de600dd685f8fa4094fd82654e94dd`) | **1.744.194** (`b29d193fa0bc2237bb6639f119f17797c94c3f710c9bab98f2c404673530ee03`) | 1.744.188 | yok | `surum.json` → 194 |
| 3 | Plan kaydı tek sunucu işlemi + plan bağı koruması | `claude/plan-kaydi-tek-islem`, #404 (taslak) | **1.744.197** | **1.744.198** (193 HTML'inden; fark yalnız sürüm satırları) | 1.744.193 | 174 (`174-plan-kaydi-uygula.sql`: tek işlem + eski yol bağ koruması) — 197 ile aynı bakım penceresinde | planlama durdurulur → `surum.json` → 198 → cihazlar doğrulanır → SONRA `174-plan-kaydi-geri-al.sql` (168 §6–7) |
| 4 | Ambalaj | ayrı yerel dal (başlamadı) | 1.744.199 | 1.744.200 | 1.744.197 | belirlenecek | belirlenecek |

Hash'ler: plan kaydı satırının güncel sha256 değerleri plan kaydı PR'ında (#404) ve 168 §7'de; tablo yalnız numarayı sabitler.

**Kendi geri dönüşünün geçerliliği:** bir paketin kendi geri dönüşü (187 / 189 / 194 / 198 / 200) YALNIZ o paketin adayı, cihazların
gördüğü en yüksek numarayken kullanılır. Örnek: 193 yayınlandıktan sonra 189 (186 kodu) KULLANILMAZ — 193'ü açmış cihaz 189'a geçmez.

**Derin geri dönüş (ayrılmış, hiçbiri derlenmedi; gerektiğinde o kodla derlenir):** tablodaki bütün numaralardan (≤ 200) yüksek; daha
eski koda daha yüksek numara, böylece geriye doğru her adım bir öncekinden yukarıda kalır.

| Numara | Kod | Ne zaman |
|---|---|---|
| **1.744.201** | 193 kodu (Proses, plan kaydı yok) | 199 (ambalaj) yayınlandıktan sonra plan kaydını geri almak (198 artık küçük) |
| **1.744.202** | 188 kodu (#401, Proses yok) | 193 ya da üstü yayınlandıktan sonra Proses'i geri almak (194 yalnız 193 en yüksekken) |
| **1.744.203** | 186 kodu (#401 yok) | 193 ya da üstü yayınlandıktan sonra #401'i geri almak (189 yalnız 188 en yüksekken) |
| **1.744.204** | 124 kodu (#400 yok) — eski adı G2 | 188 ya da üstü yayınlandıktan sonra #400'ü TAM geri almak (187 yalnız 186 en yüksekken) |

Örnekler (`test/birim-surum-sirasi.js` bütün geriye dönüş zincirlerini denetler): 197 yayında → 193 koduna 198; 188 koduna **202**;
186 koduna **203**; 124 koduna **204**. 197 → 198 → 202 → 203 → 204 zinciri her adımda yukarı.
Sunucu sırası derin geri dönüşte de geçerli: 174 kuruluysa ve hedef kod 193 ya da altıysa, 174 geri alma `surum.json` ve cihaz
doğrulamasından SONRA (168 §7); 163 kuruluysa 204'ten önce 163 geri alınır.
Tablo dışı her yeni derleme (ör. bir geri dönüşten sonra yeniden ileri gidiş), o ana dek herhangi bir cihazın görmüş olabileceği en yüksek
numaradan büyük alınır; derin numaralardan biri kullanıldıysa sonraki aday 204'ün de üstünden.

Terk edilen numaralar (yayınlanmadı, hiçbir yere yönlendirilmez): **129–185**, **190 / 191 / 192** (hiç derlenmedi), **195 / 196** (plan
kaydı ilk derlemesi; yalnız dalda). Eski G2 ayırmaları 199 ve 201 hiç derlenmedi; 199 artık ambalaj adayı, 201 derin geri dönüş.
#401'in eski aday HTML'leri (132, 134, 136, 143, 150, 157, 167) 186 üzerine taşınırken daldan çıkarıldı; yalnız git geçmişinde durur.


</details>

<details><summary>Onuncu düzen (GEÇERSİZ, kayıt için — derin geri dönüş yoktu; G2 201)</summary>

### Onuncu düzen

Onuncu düzen (6 Aralık, plan kaydı kapanışı): plan kaydının 195 / 196 derlemesi bayat ekran düzeltmesiyle kod değiştirdi (168 §6) →
**195 / 196 TERK** (derlenmişti, yalnız dalda; daldan çıkarıldı, geçmişte durur). Plan kaydı **197 / 198**, ambalaj **199 / 200**, G2 **201**.
#401 ve Proses Planlama numaralarını korur.

| Sıra | İş | Dal / PR | Aday | Geri dönüş | Geri dönüşün kodu | Sunucu | Geri dönüş sırası |
|---|---|---|---|---|---|---|---|
| 0 | (yayında) #400 | main `6b59fc4` | **1.744.186** (`1f16c7da3e36383733669c241f642f85dd8755a916bc79d59401e5866370dfca`) | **1.744.187** (`789093aa8d2e3e18052bfa0d3a5d205f3a62c9dbafe4d6d72302d141993d194c`) | 1.744.124 | Paket R 17 (163 kurulmadı) | 163 kuruluysa önce geri al, sonra `surum.json` → 187 |
| 1 | Planlama bütünlüğü | `claude/planlama-butunluk`, #401 (taslak) | **1.744.188** (`c42f23c736ffab4fd5ee25eb980cee21c42d0648daef4c66ab8bed736fbafcd7`) | **1.744.189** (`41dc40097c989aeeb1c8972ce590ba969941383e3057ebbc98e7c6093787a1d5`) | 1.744.186 (yayındaki) | yok | `surum.json` → 189 |
| 2 | Proses Planlama (kalan iş kuyruğu) | `claude/proses-planlama` (taslak PR) | **1.744.193** (`b4f3f9d683bdd00034fab9ff05691d7390de600dd685f8fa4094fd82654e94dd`) | **1.744.194** (`b29d193fa0bc2237bb6639f119f17797c94c3f710c9bab98f2c404673530ee03`) | 1.744.188 | yok | `surum.json` → 194 |
| 3 | Plan kaydı tek sunucu işlemi | `claude/plan-kaydi-tek-islem` (taslak PR) | **1.744.197** (`5d603989df3d9f609a1daffd10e82425b87d964dd85596dd74a2c8057b1f9dc6`) | **1.744.198** (`dd4b4b096de7117fdde5a266430295c10e9cdd1a148ac7f4a1704926d17c306d`; 193 HTML'inden, fark yalnız sürüm satırları) | 1.744.193 | 174 (`174-plan-kaydi-uygula.sql`) — 197 ile AYNI bakım penceresinde, planlama durdurulmuşken (eski istemci korumayı aşabiliyor, 168 §6.4–6.5) | planlama durdurulur, `surum.json` → 198, bütün cihazların geçtiği doğrulanır, SONRA `174-plan-kaydi-geri-al.sql` |
| 4 | Ambalaj | ayrı yerel dal (başlamadı) | 1.744.199 | 1.744.200 | 1.744.197 | belirlenecek | belirlenecek |

Ayrılan hazırlık numarası: **1.744.201** (G2) — 188 yayınlandıktan sonra #400'ün TAM geri dönüşü gerekirse (124 kodu, derlenmedi). 188'i
açmış cihaz 187'ye kendiliğinden geçmez.
Terk edilen numaralar (yayınlanmadı, hiçbir yere yönlendirilmez): **129–185** (birinci–yedinci düzen), **190 / 191 / 192** (sekizinci
düzenin ambalaj / G2 ayırması; hiç derlenmedi) ve **195 / 196** (dokuzuncu düzenin plan kaydı derlemesi). `test/birim-surum-sirasi.js` bu tabloyu denetler.
Not: #401 ve Proses dallarındaki 167 kopyası dokuzuncu düzeni gösterir (o dallarda kod değişmedi, belge güncellenmedi); geçerli tablo bu daldaki.
#401'in eski aday HTML'leri (132, 134, 136, 143, 150, 157, 167) 186 üzerine taşınırken daldan çıkarıldı; yalnız git geçmişinde durur.

</details>

<details><summary>Dokuzuncu düzen (GEÇERSİZ, kayıt için — plan kaydı kapanışından önceki)</summary>

### Dokuzuncu düzen

Dokuzuncu düzen: #400 1.744.186 yayında (PR #400 → main `b522d1d`, `surum.json` PR #402 → main `6b59fc4`). #401 numaralarını korur
(188 / 189; hiç derlenmemişti). Sekizinci düzende yalnız AYRILMIŞ, derlenmemiş **190 / 191** (ambalaj) ve **192** (G2) terk edilir; Proses
Planlama ile tek işlem plan kaydı ayrı paket oldu, numaralar 192'nin üstünden.

| Sıra | İş | Dal / PR | Aday | Geri dönüş | Geri dönüşün kodu | Sunucu | Geri dönüş sırası |
|---|---|---|---|---|---|---|---|
| 0 | (yayında) #400 | main `6b59fc4` | **1.744.186** (`1f16c7da3e36383733669c241f642f85dd8755a916bc79d59401e5866370dfca`) | **1.744.187** (`789093aa8d2e3e18052bfa0d3a5d205f3a62c9dbafe4d6d72302d141993d194c`) | 1.744.124 | Paket R 17 (163 kurulmadı) | 163 kuruluysa önce geri al, sonra `surum.json` → 187 |
| 1 | Planlama bütünlüğü | `claude/planlama-butunluk`, #401 (taslak) | **1.744.188** | **1.744.189** | 1.744.186 (yayındaki) | yok | `surum.json` → 189 |
| 2 | Proses Planlama (kalan iş kuyruğu) | `claude/proses-planlama` (yerel / taslak) | **1.744.193** | **1.744.194** | 1.744.188 | yok | `surum.json` → 194 |
| 3 | Plan kaydı tek sunucu işlemi | `claude/plan-kaydi-tek-islem` (yerel / taslak) | **1.744.195** | **1.744.196** (193 HTML'inden; fark yalnız sürüm satırları) | 1.744.193 | 174 (`174-plan-kaydi-uygula.sql`; istemciden ÖNCE kurulur — 195 paket yoksa planlamayı durdurur, eski istemcileri etkilemez) | önce `surum.json` → 196 ve bütün cihazlar geçer, SONRA `174-plan-kaydi-geri-al.sql` (168 §5) |
| 4 | Ambalaj | ayrı yerel dal (başlamadı) | 1.744.197 | 1.744.198 | 1.744.195 | belirlenecek | belirlenecek |

Ayrılan hazırlık numarası: **1.744.199** (G2) — 188 yayınlandıktan sonra #400'ün TAM geri dönüşü gerekirse (124 kodu, derlenmedi). 188'i
açmış cihaz 187'ye kendiliğinden geçmez.
Terk edilen numaralar (yayınlanmadı, hiçbir yere yönlendirilmez): **129–185** (birinci–yedinci düzen) ve **190 / 191 / 192** (sekizinci
düzenin ambalaj / G2 ayırması; hiç derlenmedi). `test/birim-surum-sirasi.js` bu tabloyu denetler.
#401'in eski aday HTML'leri (132, 134, 136, 143, 150, 157, 167) 186 üzerine taşınırken daldan çıkarıldı; yalnız git geçmişinde durur.

</details>

<details><summary>Sekizinci düzen (GEÇERSİZ, kayıt için — 186 yayınlanmadan önceki)</summary>

### Sekizinci düzen

Sekizinci düzen: yedinci düzenin adayı 179'da 173 madde 14 (kesintiden sonra kart yeniden uygulanırken iş verilen adımın "verildi"
işareti) ve madde 15 (sürüm çakışmasında şerit / onay metni) düzeltildi → kod değişti (173 §9), 179 yayınlanmaz. Numaralar en yüksek
ayrılmış numaranın (185, yedinci düzenin G2'si) üstünden; eski #401 / ambalaj / G2 numaraları (181–185) yeniden KULLANILMAZ.

| Sıra | İş | Dal / PR | Aday | Geri dönüş | Geri dönüşün kodu | Sunucu | Geri dönüş sırası |
|---|---|---|---|---|---|---|---|
| 0 | (yayında) | main `dcd23b7` | 1.744.124 | — | — | Paket R 17 | — |
| 1 | Tüketim hassasiyeti + yazma dayanıklılığı (D1 / D2 / D3a / M) + tek sekme + kart durumu onarımı | `claude/tuketim-hassasiyet`, #400 (taslak) | **1.744.186** (`1f16c7da3e36383733669c241f642f85dd8755a916bc79d59401e5866370dfca`) | **1.744.187** (`789093aa8d2e3e18052bfa0d3a5d205f3a62c9dbafe4d6d72302d141993d194c`; 124 kodu, 124'ten farkı yalnız sürüm satırları) | 1.744.124 | 163 → Paket R 18 (istemciden SONRA) | önce 163 geri al, sonra `surum.json` → 187 |
| 2 | Planlama bütünlüğü | `claude/planlama-butunluk`, #401 (taslak) | **1.744.188** (DERLENMEDİ) | **1.744.189** (HAZIRLANMADI: #400 main'e girince 186 kodundan derlenir) | 1.744.186 (#400 hâli) | yok | `surum.json` → 189 |
| 3 | Ambalaj | ayrı yerel dal (başlamadı) | 1.744.190 | 1.744.191 | 1.744.188 | belirlenecek | belirlenecek |

Ayrılan hazırlık numarası: **1.744.192** (G2) — yalnız 188 yayınlandıktan sonra #400'ün tam geri dönüşü gerekirse (124 kodu, derlenmedi).
188 / 189'u açmış cihaz 187'ye kendiliğinden geçmez; bu yüzden 188 yayınlandıktan sonra #400'ün geri dönüşü 187 değil 192'dir.
Terk edilen numaralar (yayınlanmadı, hiçbir yere yönlendirilmez) — öncekilere ek: **1.744.179 / 1.744.180** (#400 yedinci düzen; HTML'leri
birleşmeden önce daldan çıkarıldı, yalnız geçmişte durur; kullanılmaz), **1.744.181 / 182** (#401), **1.744.183 / 184** (ambalaj), **1.744.185** (G2). 179 / 180'i yerelde açmış bir
cihaz 186'ya kendiliğinden geçer. `test/birim-surum-sirasi.js` bu tabloyu denetler (terk 129–185).
#400'ün eklediği 14 ara HTML (130, 131, 141, 142, 148, 149, 155, 156, 165, 166, 172, 173, 179, 180) birleşmeden önce ayrı commit'le
çıkarıldı (main'de hiçbiri yoktu); dalda yalnız aday 186 ve geri dönüş 187 kalır. Ham dosyalar git geçmişinde durur.

</details>

<details><summary>Yedinci düzen (GEÇERSİZ, kayıt için)</summary>

### Tablo — 5 Aralık, yedinci düzen (GEÇERSİZ)

Yedinci düzen: altıncı düzenin adayı 172'de açık maddeler kapatıldı (173: tek sekme kapısı, kart durumu onarım listesi, kalıcı ret uçuş
işareti) → kod değişti, 172 yayınlanmaz. Numaralar en yüksek ayrılmış numaranın (178, altıncı düzenin G2'si) üstünden. #401 #400'ün kodunu
içerdiği için o da yeniden derlenir (DERLENMEDİ).

| Sıra | İş | Dal / PR | Aday | Geri dönüş | Geri dönüşün kodu | Sunucu | Geri dönüş sırası |
|---|---|---|---|---|---|---|---|
| 0 | (yayında) | main `dcd23b7` | 1.744.124 | — | — | Paket R 17 | — |
| 1 | Tüketim hassasiyeti + yazma dayanıklılığı (D1 / D2 / D3a / M) + tek sekme + kart durumu onarımı | `claude/tuketim-hassasiyet`, #400 (taslak) | **1.744.179** (`6b0d67ff…5738`) | **1.744.180** (`53624c32…9cab`; 124 kodu, yerelde derlendi, fark yalnız sürüm satırları; 179 → 163 geri al → 180 sırası 14/14) | 1.744.124 | 163 → Paket R 18 (istemciden SONRA) | önce 163 geri al, sonra `surum.json` → 180 |
| 2 | Planlama bütünlüğü | `claude/planlama-butunluk`, #401 (taslak) | **1.744.181** (DERLENMEDİ) | **1.744.182** (HAZIRLANMADI: #400 main'e girince 179 kodundan derlenir) | 1.744.179 (#400 hâli) | yok | `surum.json` → 182 |
| 3 | Ambalaj | ayrı yerel dal (başlamadı) | 1.744.183 | 1.744.184 | 1.744.181 | belirlenecek | belirlenecek |

Ayrılan hazırlık numarası: **1.744.185** (G2) — yalnız 181 yayınlandıktan sonra #400'ün tam geri dönüşü gerekirse (124 kodu, derlenmedi).
181 / 182'yi açmış cihaz 180'e kendiliğinden geçmez; bu yüzden 181 yayınlandıktan sonra #400'ün geri dönüşü 180 değil 185'tir.
Terk edilen numaralar (yayınlanmadı, hiçbir yere yönlendirilmez) — öncekilere ek: **1.744.172 / 1.744.173** (#400 altıncı düzen; HTML'leri
dalda durur, kullanılmaz), **1.744.174 / 1.744.175** (#401; derlenmedi), **1.744.176 / 1.744.177** (ambalaj; 176 yalnız ölçüm numarası olarak
yerelde derlendi, yayın dosyası yok), **1.744.178** (G2). `test/birim-surum-sirasi.js` bu tabloyu denetler (terk 129–178).

</details>

<details><summary>Altıncı düzen (GEÇERSİZ, kayıt için)</summary>

### Tablo — 5 Aralık, altıncı düzen (GEÇERSİZ)

Altıncı düzen: kullanıcı D1 / D2 / D3a / M'yi onayladı (172); kod değişti → 165 yayınlanmaz. Numaralar en yüksek ayrılmış numaranın (171,
beşinci düzenin hazırlık numarası) üstünden. #401 #400'ün kodunu içerdiği için o da yeniden derlenir (bu turda DERLENMEDİ).

| Sıra | İş | Dal / PR | Aday | Geri dönüş | Geri dönüşün kodu | Sunucu | Geri dönüş sırası |
|---|---|---|---|---|---|---|---|
| 0 | (yayında) | main `dcd23b7` | 1.744.124 | — | — | Paket R 17 | — |
| 1 | Tüketim hassasiyeti + eski yol bekleyen kayıt + yanıt kaybı + ön kayıt (D1) + içerik özü (D2) + teslim yalnız fiş defterinden (D3a) + üretim durumu (M) | `claude/tuketim-hassasiyet`, #400 (taslak) | **1.744.172** | **1.744.173** (124 kodu, yerelde derlendi ve geri dönüş sırasıyla sınandı) | 1.744.124 (fark yalnız sürüm satırları) | 163 → Paket R 18 (istemciden SONRA) | önce 163 geri al, sonra `surum.json` → 173 |
| 2 | Planlama bütünlüğü | `claude/planlama-butunluk`, #401 (taslak) | **1.744.174** (DERLENMEDİ) | **1.744.175** (HAZIRLANMADI: #400 main'e girince 172 kodundan derlenir) | 1.744.172 (#400 hâli) | yok | `surum.json` → 175 |
| 3 | Ambalaj | ayrı yerel dal (başlamadı) | 1.744.176 | 1.744.177 | 1.744.174 | belirlenecek | belirlenecek |

Ayrılan hazırlık numarası: **1.744.178** (G2) — yalnız 174 yayınlandıktan sonra #400'ün tam geri dönüşü gerekirse (124 kodu, derlenmedi).
Terk edilen numaralar (yayınlanmadı, hiçbir yere yönlendirilmez) — öncekilere ek: **1.744.165 / 1.744.166** (#400 beşinci düzen;
`399e2d03…2452` / `6e368028…469f`), **1.744.167 / 1.744.168** (#401; 167 derlendi, 168 hiç), **1.744.169 / 1.744.170** (ambalaj), **1.744.171** (G2).

</details>

<details><summary>Beşinci düzen (GEÇERSİZ, kayıt için)</summary>

### Tablo — 5 Aralık, beşinci düzen (GEÇERSİZ)

Beşinci düzen: dördüncü düzenin adayı 155'te bağımsız inceleme yanıt kaybı, yenileme ve sonuç bağlama açıkları buldu (170 B1–B9: yanıtı
kaybolan yazmada stok hareketi hiç gitmiyordu; gerçek çakışmadan sonra bayat veri ezebiliyordu; bekleyen işlem koruması yenilemede
kayboluyordu; ilgisiz inceleme kaydı sonucu değiştiriyordu; eski yolda bayat cihaz fiş defteri girdisini eziyordu). Kod değişti → 155
yayınlanmaz; numaralar en yüksek ayrılmış numaranın (161, dördüncü düzenin G2'si) üstünden. 162–164 istemci numarası olarak hiç
derlenmedi (sunucu paket belgeleri 162 / 163 / 164 ile karışmasın diye atlandı). #401 #400'ün kodunu içerdiği için o da yeniden derlenir.

| Sıra | İş | Dal / PR | Aday | Geri dönüş | Geri dönüşün kodu | Sunucu | Geri dönüş sırası |
|---|---|---|---|---|---|---|---|
| 0 | (yayında) | main `dcd23b7` | 1.744.124 | — | — | Paket R 17 | — |
| 1 | Tüketim hassasiyeti + eski yol bekleyen kayıt + yanıt kaybı / iki cihaz / sonuç bağlama | `claude/tuketim-hassasiyet`, #400 (taslak) | **1.744.165** (`399e2d03…2452`) | **1.744.166** (`6e368028…469f`) | 1.744.124 (fark yalnız sürüm satırları) | 163 → Paket R 18 (istemciden SONRA) | önce 163 geri al, sonra `surum.json` → 166 |
| 2 | Planlama bütünlüğü | `claude/planlama-butunluk`, #401 (taslak) | **1.744.167** (`63486fab…c254`) | **1.744.168** (HAZIRLANMADI: #400 main'e girince 165 kodundan derlenir) | 1.744.165 (#400 hâli) | yok | `surum.json` → 168 |
| 3 | Ambalaj | ayrı yerel dal (başlamadı) | 1.744.169 | 1.744.170 | 1.744.167 | belirlenecek | belirlenecek |

Terk edilen numaralar (yayınlanmadı, hiçbiri `surum.json`'a yazılmaz, hiçbir yere yönlendirilmez):
- **1.744.129** (eski geri dönüş, adaydan düşüktü), **1.744.132–135** (#401'in ilk derlemeleri).
- **1.744.130 / 1.744.131**, **1.744.136 / 1.744.137**, **1.744.138 / 1.744.139**, **1.744.140** (ilk düzen).
- İkinci düzen: **1.744.141–147**. Üçüncü düzen: **1.744.148–154**.
- Dördüncü düzen: **1.744.155 / 1.744.156** (#400; bağımsız inceleme öncesi kod — `07f1f0cd…166b` / `e2940a69…dd4d`), **1.744.157 / 1.744.158**
  (#401; 157 derlendi, 158 hiç derlenmedi), **1.744.159 / 1.744.160** (ambalaj), **1.744.161** (G2). 162–164 atlandı.
  130 / 131 / 136 / 141 / 142 / 143 / 148 / 149 / 150 / 155 / 156 / 157 HTML'leri dallarda durur (yayın HTML'i silinmez), kullanılmaz.
Ayrılan hazırlık numarası: **1.744.171** — yalnız 167 yayınlandıktan sonra #400'ün tam geri dönüşü gerekirse (124 kodu, derlenmedi; tablo G2).

</details>

<details><summary>Dördüncü düzen (GEÇERSİZ, kayıt için)</summary>

### Tablo — 5 Aralık, dördüncü düzen (GEÇERSİZ)

Dördüncü düzen: üçüncü düzenin adayı 148'de eski yazma yolunda (fiş defteri kullanılmayan cihaz) iki açık ölçüldü — reçeteye bağlı
tüketimli teslim ekranda "teslim edildi" görünüp sunucuya hiç gitmiyordu; başka cihazın değişikliği okunurken cihazda bekleyen stok
değişikliği eziliyor, bekleyen defter "hepsi gönderildi" diye boşalıyordu (atama + işçilik yazılı, stok hareketi yok). Düzeltme ve
"Cihazda bekliyor — yeniden okutmayın" ayrımı 169 §8.8'de. Kod değişti → 148 yeniden derlenmez; numaralar en yüksek numaranın (154,
üçüncü düzenin G2'si) üstünden. #401 #400'ün kodunu içerdiği için o da yeniden derlenir.

| Sıra | İş | Dal / PR | Aday | Geri dönüş | Geri dönüşün kodu | Sunucu | Geri dönüş sırası |
|---|---|---|---|---|---|---|---|
| 0 | (yayında) | main `dcd23b7` | 1.744.124 | — | — | Paket R 17 | — |
| 1 | Tüketim hassasiyeti + eski yol bekleyen kayıt | `claude/tuketim-hassasiyet`, #400 (taslak) | **1.744.155** (`07f1f0cd…166b`) | **1.744.156** (`e2940a69…dd4d`) | 1.744.124 (fark yalnız sürüm satırları) | 163 → Paket R 18 (istemciden SONRA) | önce 163 geri al, sonra `surum.json` → 156 |
| 2 | Planlama bütünlüğü | `claude/planlama-butunluk`, #401 (taslak) | **1.744.157** | **1.744.158** (derlenmedi: #400 main'e girince 155 kodundan) | 1.744.155 (#400 hâli) | yok | `surum.json` → 158 |
| 3 | Ambalaj | ayrı yerel dal (başlamadı) | 1.744.159 | 1.744.160 | 1.744.157 | belirlenecek | belirlenecek |

Terk edilen numaralar (yayınlanmadı, hiçbiri `surum.json`'a yazılmaz, hiçbir yere yönlendirilmez):
- **1.744.129** (eski geri dönüş, adaydan düşüktü), **1.744.132–135** (#401'in ilk derlemeleri).
- **1.744.130 / 1.744.131** (#400'ün önceki adayı ve geri dönüşü — bulgu 1–2 öncesi kod) ve **1.744.136 / 1.744.137** (#401'in önceki adayı ve
  ayrılmış geri dönüşü), **1.744.138 / 1.744.139** (ambalajın eski ayrımı), **1.744.140** (eski G2 hazırlık numarası).
- İkinci düzen: **1.744.141 / 1.744.142** (#400), **1.744.143 / 1.744.144** (#401), **1.744.145 / 1.744.146** (ambalaj), **1.744.147** (G2).
- Üçüncü düzen: **1.744.148 / 1.744.149** (#400; eski yol açığı öncesi kod), **1.744.150 / 1.744.151** (#401), **1.744.152 / 1.744.153**
  (ambalaj), **1.744.154** (G2). 130 / 131 / 136 / 141 / 142 / 143 / 148 / 149 / 150 HTML'leri dallarda durur (yayın HTML'i silinmez), kullanılmaz.
Ayrılan hazırlık numarası: **1.744.161** — yalnız 157 yayınlandıktan sonra #400'ün tam geri dönüşü gerekirse (124 kodu, derlenmedi; tablo G2).


</details>

Aşağıdaki "üçüncü düzen", "dördüncü düzen" ve "#400 — inceleme özeti" bölümlerindeki ölçümler o sürümlere (148 / 150 / 155) aittir ve öyle
kalır; işletme kuralları ve adım tablosu beşinci düzenin numaralarıyla yazıldı.

<details><summary>Üçüncü düzen (GEÇERSİZ, kayıt için)</summary>

### Tablo — 5 Aralık, üçüncü düzen (GEÇERSİZ)

#400'e bağımsız incelemenin bulgu 1–2 düzeltmesi girdi (barkod çift okutma kilidi, "alındı" yalnız başarıda; 169 §8). Kod değiştiği için
130 YENİDEN DERLENMEZ (aynı numaraya yeni kod — `yap.sh` koruması); ikinci düzende numaralar 140'ın üstünden verildi (141 / 142 …).
Üçüncü düzen: 141'in temiz tam koşusunda senaryo `barkod-atolye` bir yan etki gösterdi (iş yerelde verilip buluta yazılamayınca barkod
miktar kutusu temizlenmiyordu; 169 §8.7) → kod yine değişti, 141 de yeniden derlenmez; numaralar 147'nin üstünden. #401 #400'ün kodunu
içerdiği için o da yeniden derlendi ve kaydı.

| Sıra | İş | Dal / PR | Aday | Geri dönüş | Geri dönüşün kodu | Sunucu | Geri dönüş sırası |
|---|---|---|---|---|---|---|---|
| 0 | (yayında) | main `dcd23b7` | 1.744.124 | — | — | Paket R 17 | — |
| 1 | Tüketim hassasiyeti | `claude/tuketim-hassasiyet`, #400 (taslak) | **1.744.148** (`13d2aac3…db40`) | **1.744.149** (`88cad77f…95bc`) | 1.744.124 (fark yalnız sürüm satırları) | 163 → Paket R 18 (istemciden SONRA) | önce 163 geri al, sonra `surum.json` → 149 |
| 2 | Planlama bütünlüğü | `claude/planlama-butunluk`, #401 (taslak) | **1.744.150** | **1.744.151** (derlenmedi: #400 main'e girince 148 kodundan) | 1.744.148 (#400 hâli) | yok | `surum.json` → 151 |
| 3 | Ambalaj | ayrı yerel dal (başlamadı) | 1.744.152 | 1.744.153 | 1.744.150 | belirlenecek | belirlenecek |

Terk edilen numaralar (yayınlanmadı, hiçbiri `surum.json`'a yazılmaz, hiçbir yere yönlendirilmez):
- **1.744.129** (eski geri dönüş, adaydan düşüktü), **1.744.132–135** (#401'in ilk derlemeleri).
- **1.744.130 / 1.744.131** (#400'ün önceki adayı ve geri dönüşü — bulgu 1–2 öncesi kod) ve **1.744.136 / 1.744.137** (#401'in önceki adayı ve
  ayrılmış geri dönüşü), **1.744.138 / 1.744.139** (ambalajın eski ayrımı), **1.744.140** (eski G2 hazırlık numarası).
- İkinci düzen, bulgu 1–2 düzeltmesinin ilk derlemesi: **1.744.141 / 1.744.142** (#400), **1.744.143 / 1.744.144** (#401), **1.744.145 / 1.744.146**
  (ambalaj), **1.744.147** (G2). 130 / 131 / 136 / 141 / 142 / 143 HTML'leri dallarda durur (yayın HTML'i silinmez), kullanılmaz.
Ayrılan hazırlık numarası: **1.744.154** — yalnız 150 yayınlandıktan sonra #400'ün tam geri dönüşü gerekirse (124 kodu, derlenmedi; tablo G2).

</details>

Kurallar:
- #401, #400 main'e girdikten sonra güncel main üzerine yeniden kurulur; numarası değişmez (167), çünkü 166 #400'ün geri dönüşüne ayrıldı.
  #401 dalı #400 dalını birleştirir (bu belge, `birim-surum-sirasi.js` ve 165 / 166 HTML'leri #401'de de aynı parmak iziyle durur).
- **#400 geri alındıktan sonra** #401 yayınlanmaz: #401 #400'ün kodunu içerir. Önce #400'ün sorunu çözülür, numaralar o anki en yüksekten
  yeniden verilir (bu tablo güncellenir).
- `surum.json` bir kez 167'ye çevrildiyse #400'ün geri dönüşü artık 166 OLAMAZ: 167'yi açmış cihazlar yalnız kendilerinden yeni sürüme
  geçer (`surumDahaYeniMi`), 166'ya geçmez. 168 de olmaz (168 = 165 kodu, #400 içinde). Bu durum için hazırlık numarası **1.744.171** (124 kodu,
  derlenmedi); önce 163 geri alınır. Ambalaj (169 / 170) yayınlanmışsa numara o anki en yüksek yayın numarasının ve buluttaki `surum` kaydının
  üstünden verilir. (Tablo G1 / G2 / G3.)
- Geri dönüş dosyası `yap.sh` ile, geri aldığı kodun commit'inden derlenir; yayındaki dosyayla farkı yalnız sürüm satırları olmalı (`diff`).
  166: `dcd23b7` + yalnız `015-sabitler.jsx` sürüm satırları; yayındaki 124 dosyasıyla farkı (sürüm numarası maskelenince) 9 satır
  (`SURUM_TARIHI`, `SURUM_NOTU`, geçmiş kaydı, sürüm numarası geçen satırlar — hepsi sürüm metni; `diff` ile denetlendi).
- **Yayın önkoşulu (G3, korunur):** #401'in adayı (167) + Paket R 17 (163 geri alınmış sunucu) adım 5'ten ÖNCE sınanır. #401
  `055-recete.jsx`'i de değiştiriyor; 165 + R17 sınandı (170 §4.3). 167 + R17 #401 dalında sınandı: **9/9**, değerler 165 + R17 ile birebir (`dc0cb8c`, `sonuc-ekran-tuketim-hassasiyet-1.744.167-r17.txt`). Önkoşul KALKMAZ: #401 güncel main üzerine
  yeniden kurulunca, yayın adımından önce aynı sınama o derlemeyle yeniden koşulur. Bu kontrol yapılmadan `surum.json` → 167 yapılmaz.

## #400 — inceleme özeti (birleştirme / kurulum / yayın onayı YOK)

**Kapsam:** üretim teslim ve İşi Ver'de reçete tüketimi kayıt hassasiyetinde (6 hane, satır başına 2 hane yuvarlama kaldırıldı);
istemci kuralı sunucudan okur (`rct_surum() >= 18` → ortak kural, değilse eski 2 hane), okunamazsa ya da hesaptan sonra değişirse
hiçbir şey yazmadan durur. Sunucu 163 (Paket R 18): yalnız `rct_teslim_fis_denetle` ve `rct_surum` değişir, parmak izi korkuluğu var.
Salt okur 164: geçmiş farkların dökümü (geçmiş hareket DÜZELTİLMEZ).

**İkinci inceleme turu (5 Aralık, 169 §8):** barkod / İşi Ver / Teslim çift okutma kilidi; barkod "alındı" yalnız doğrulanmış başarıda;
050 açıklaması. Kod değişti → aday **1.744.148**, geri dönüş **1.744.149** (130 / 131 ve ilk derleme 141 / 142 terk; 169 §8.7).

**Üçüncü inceleme turu (5 Aralık, 169 §8.8 — eski yazma yolu):** fiş defteri kullanılmayan cihazda reçeteye bağlı tüketimli teslim ve iş
verme hiçbir şey yazmadan durur (sunucu KR091 ile zaten reddediyordu, ekran "teslim edildi" görünüp sunucuya hiç gitmiyordu); okuma
sürerken bekleyen / yerel değişen alan ezilmez (bekleyen defter sessizce boşalmıyor); yazma sonucu üç durum: buluta yazıldı / "Cihazda
bekliyor — yeniden okutmayın" (defterde, kendiliğinden gidecek) / kesin ret. Kod değişti → aday **1.744.155**, geri dönüş **1.744.156**.

**Dördüncü inceleme turu (5 Aralık, bağımsız inceleme — 170):** yanıtı kaybolan ana satır yazması artık kendi yazma olarak tanınıyor (yazım
kimliği; teslimin stok hareketleri eksik kalmıyor); gerçek çakışmadan sonra sürüm tazelenmiyor, çakışan teslim / iş verme yerelden geri
alınıyor; bekleyen işlem koruması yenilemede korunuyor; sonuç yalnız işlemin kayıtlarına bağlı; satırı reddedilen işlem "kaydedildi"
görünmüyor; eski yolda fiş defteri girdisi yazma sonucundan sonra gidiyor. Kod değişti → aday **1.744.165**, geri dönüş **1.744.166**.

**Testler — beşinci düzen (yerel; son kod 1.744.165; sonuç dosyaları `test/inceleme/`):**

| Sınama | 1.744.165 |
|---|---|
| Yanıt kaybı / iki cihaz / yenileme D–I (`ekran-yanit-kaybi.js`; önce 155 ile karşılaştırma 170 §4.1) | D kendi yazma tanındı (stk 5) · E/F çift yok · G "gönderildi" · H yeniden okutma kilitli · I bayat yazma geçmedi, fiş defteri ezilmedi |
| Birim `birim-yazim-kimligi.js` | 29/29 |
| Eski yol + bekleyen kayıt | 13/13 |
| Çift okutma (R18) | 16/16 |
| Tüketim hassasiyeti R17 / R18 | 9/9 · 14/14 |
| Kural tazeleme R17 / R18 | 8/8 · 8/8 |
| Birleşim (124 istemcisiyle) | 12/12 |
| JS ↔ PG eşitliği | 20 009 çift, 0 fark |
| Üslü katsayı R18 / R17 | 7/7 · 6/6 |
| Geri dönüş sırası 165 → 163 geri al → 166 | 14/14 |
| Tam koşu (`./test/kosu.sh`) | 276/276 AYNI, birim ✗ 0 (temiz worktree, `8cb1db3`; `sonuc-tam-kosu-1.744.165.txt`) |

**Testler — dördüncü düzen (yerel; kod 1.744.155; kayıt için):**

| Sınama | 1.744.155 |
|---|---|
| Eski yol bekleyen (A / B yarış / C yeniden okutma + yenileme), R17 | **13/13** (148: 6/13, 124: 6/13) |
| Eski yol ret (fiş defteri kapalı, ağ düşer → 163 → ağ gelir) | ölçüm: bu yolda teslim yerelde uygulanmadan durur, bu yolda sunucuda yarım kayıt yok. Yanıt kaybı yolunda yarım kayıt SÜRÜYOR (169 §8.9, 170 — açık; #400 bu kapanmadan yayına sunulmaz) |
| Çift okutma / çift basış, kural / fis_kes düşmesi, sunucu reddi, yazma reddi + bekleyen defter | **16/16** (8. senaryo beklentisi "Cihazda bekliyor") |
| Tüketim R17 / R18 | 9/9 · 14/14 |
| Kural değişimi / okunamama (K1–K4), R17 / R18 | 8/8 · 8/8 |
| Yeni / eski istemci birleşimleri (155 ↔ 124) | 12/12 |
| JS ↔ PG eşitliği | 20 009 çift, 0 fark |
| Üslü küçük katsayı, R18 / R17 | 7/7 · 6/6 |
| Geri dönüş SIRASI 155+R18 → 163 geri al → 155+R17 → 156+R17 | **14/14** (`sonuc-geri-donus-sirasi-155-156.txt`) |
| Birim testleri (123 dosya, `birim-surum-sirasi` dahil) | ✗ 0 |
| `senaryo-barkod-atolye` | altın bilinçli güncellendi (§8.8) |
| `kosu.sh` temiz worktree | **276/276 AYNI**, birim ✗ 0, çıkış 0, izlenen dosyalar değişmedi (`4f188e2`, `sonuc-tam-kosu-1.744.155.txt`). İlk koşu (`ced4aaa`) 275 AYNI + `ara-proses` FARKLI: senaryo fiş defteri kurulu değilken reçeteli ara proses tüketimi yazıyordu (gerçek sunucuda KR091, R9–R18); kapı doğru durdurdu, senaryo iki yola ayrıldı, altın bilinçli güncellendi |

**Testler — üçüncü düzen (yerel; kod 1.744.148; kayıt için):**
| Sınama | Sonuç |
|---|---|
| Önce: 1.744.124 + R17 | 9/9 (yuvarlama farkları ölçüldü) |
| Aday 1.744.148 + R17 | 9/9, değerler ÖNCE ile birebir |
| Aday 1.744.148 + R18 | 14/14 |
| Kural değişimi / okunamama (K1–K4), R17 / R18 | 8/8 + 8/8 |
| Yeni / eski istemci birleşimleri (148 ↔ 124) | 12/12 |
| 163 + 162 birlikte, geri alma birebir (ilk tur; istemci yok) | 14/14 |
| JS ↔ PG eşitliği | 20 009 çift, 0 fark |
| Çift okutma / çift basış, kural düşmesi, fis_kes düşmesi, sunucu reddi, yazma reddi + bekleyen defter | 1.744.130: 11/16 · **1.744.148: 16/16** |
| Üslü küçük katsayı (5e-7 sayı / "5e-7" metin), R18 / R17 | 7/7 + 6/6 |
| Eski yol (fiş defteri kapalı) ret sonrası | ölçüm: stok yazılmaz, KR091 "inceleme"; 124'te de aynı (önceden var, düzeltilmedi). Yük altında bir kez: tüketim sessizce düştü (169 §8.3 AÇIK BULGU) |
| **Geri dönüş SIRASI: 148+R18 → 163 geri al (R17) → 148+R17 → 149+R17**, geçmiş satır parmak izi | **14/14** (`sonuc-geri-donus-sirasi-148-149.txt`) |
| İlk tur geri dönüş 131 + R17 / R18 (149 ile aynı kod) | 9/9 · 2/2 (R18'de KR093 → önce 163 geri alınır) |
| Sürüm sırası (`birim-surum-sirasi.js`) | 16/16 |
| `kosu.sh` (temiz worktree, `22b6b13`) | 276/276 AYNI, birim ✗ 0 (`sonuc-tam-kosu-1.744.148.txt`); 141'in koşusunda `barkod-atolye` FARKLI → 148 (169 §8.7 a) |

**Dosyalar ve parmak izleri:**
| Dosya | SHA-256 |
|---|---|
| `atolye-erp-v1.744.165.html` (aday) | `399e2d03d937271430b486c2b004558f03fb70728cb995e9d39067090fd06452` |
| `atolye-erp-v1.744.166.html` (geri dönüş, 124 kodu) | `6e3680289298e6e40dae3dd76bd866d52b4175684686dc301025e102e6f7469f` |
| `atolye-erp-v1.744.167.html` (#401 adayı, yalnız `claude/planlama-butunluk`) | `63486fabc3cabfe1475c599e2d082b5f13b1815b30c074ecb3443cdddd8cc254` |
| `atolye-erp-v1.744.168.html` (#401 geri dönüşü) | HAZIRLANMADI — #400 main'e girince 165 kodundan derlenir |
| `atolye-erp-v1.744.155.html` / `-156.html` (dördüncü düzen) | TERK — `07f1f0cd…166b` / `e2940a69…dd4d` (dalda kalır, kullanılmaz) |
| `atolye-erp-v1.744.148.html` / `-149.html` (üçüncü düzen) | TERK — `13d2aac3…db40` / `88cad77f…95bc` (dalda kalır, kullanılmaz) |
| `atolye-erp-v1.744.130.html` / `-131.html` | TERK (dalda kalır, kullanılmaz) |

1.744.166 ile yayındaki 1.744.124 dosyası arasındaki fark (sürüm numarası maskelenince 9 satır): `SURUM_TARIHI`, `SURUM_NOTU`, sürüm
geçmişine bir kayıt, bir yorumdaki sürüm numarası. Kod satırı farkı yok (156 ile aynı yöntem).

**Kurulum sırası (onay sonrası):** 1) #400 main'e (HTML'ler; `surum.json` DEĞİŞMEZ) → 2) `surum.json` → 1.744.165, cihazların geçtiği
görülür (istemci R17'de eskisiyle birebir) → 3) 164'ün "0 PARMAK İZİ" satırı R17 gövdesini gösteriyor mu bakılır → 4) 163 kurulur.
**Geri dönüş:** 163 kuruluysa önce `163-tuketim-hassasiyet-r18-geri-al.sql`, sonra buluttaki `surum` kaydı kontrol, sonra `surum.json` → 1.744.166
(yalnız 167'ye çevrilmeden önce; sonrası G2 → 1.744.171).

## #400 ve #401: bağımlılık ve yayın sırası (tek tablo, 5 Aralık — beşinci düzen numaralarıyla)

> Altıncı düzende numaralar değişti (165→172, 166→173, 167→174, 168→175); bağımlılık ve sıra aynı. Güncel numaralar yukarıdaki tabloda.

Hiçbir adımın onayı yok. Her satır ayrı onay ister; geri dönüş satırları da ayrı onay ister.

| Adım | Ne | Önkoşul (bağımlılık) | Numara / dosya | Geri dönüş (her biri ayrı onay) | Durum |
|---|---|---|---|---|---|
| 1 | #400 main'e birleştirme (HTML 165 + 166, `surum.json` DEĞİŞMEZ) | — (main `dcd23b7` tabanlı) | 165 `399e2d03…2452`, 166 `6e368028…469f` | birleştirme geri alınır | TASLAK, incelemede; onay yok |
| 2 | `surum.json` → 1.744.165 | 1 | 1.744.165 (R17 ile eskisi gibi çalışır) | yalnız adım 5'ten ÖNCE: (163 kuruluysa önce 163 geri al) `surum.json` → 166 | onay yok |
| 3 | 164 "0 PARMAK İZİ" ile R17 gövdesi doğrulanır, 163 kurulur (Paket R 18) | 2 (istemci sunucudan ÖNCE) | 163 uygula `7d91b41a…3841` | 163 geri al `a86f55c4…510d` → R17; 165 bu durumda da çalışır (geri dönüş sırası sınaması, 170 §4.3) | onay yok |
| 4 | #401, güncel main (#400 dahil) üzerine yeniden kurulur; main'e birleştirme | 1 (#401 #400'ü İÇERİR, birleştirdi) — 3 gerekli değil (#401 sunucu istemez), ama sıra 3'ten sonra | 167 (#401 dalında); 168 bu adımda 165 kodundan derlenir (HAZIRLANMADI) | birleştirme geri alınır | TASLAK; onay yok |
| 5 | `surum.json` → 1.744.167 | 4, #400 geri alınmamış olmalı, **ve G3 kontrolü (167 + R17) yapılmış olmalı** | 1.744.167 | `surum.json` → 168 (= 165 kodu; 163 dokunulmaz) | onay yok |
| G1 | #400 geri alınır — `surum.json` **167'ye hiç çevrilmemişken** (adım 2–4 arası) | cihazlar en çok 165'te | 166 (124 kodu, derlendi) | 163 kuruluysa önce 163 geri al → buluttaki `surum` kaydı kontrol → `surum.json` → 166. #401 YAYINLANMAZ | — |
| G2 | #400 geri alınır — `surum.json` **167'ye çevrildikten sonra** (adım 5 ve sonrası; #401 de geri alınıp 168'e dönülmüş olsa bile) | cihazlar 167'ye (ya da 168'e) geçmiş olabilir: 166 < 167 → **166'ya kendiliğinden GEÇMEZLER** | **1.744.171** (hazırlık numarası, derlenmedi): 124 kodu (`dcd23b7`), farkı yalnız sürüm satırları | önce 163 geri al → buluttaki `surum` kaydı salt okur kontrol (171'den yüksekse etkisiz) → `surum.json` → 171. 166 ve 168 KULLANILMAZ (168 = 165 kodu, #400 içinde) | — |
| G3 | Yalnız 163 geri alınır, istemci 167'de kalır | adım 5 | — | 163 geri al. 165 + R17 sınandı; 167 + R17 #401 dalında 9/9 — **yayın önkoşulu korunur**: adım 5'ten önce son derlemeyle yeniden yapılır | — |
| 6 | Ambalaj (ayrı dal, başlamadı) | 5 + Planlama çekirdeği 056 | 169 / 170 | 170 = 167 kodu. Ambalaj yayınlandıktan sonra G2 gerekirse 171 de yetmeyebilir → o anki en yüksek numaranın üstü | başlamadı |
| AÇIK | Proses Planlama kısmi iş düşürme; tek işlemde plan kaydı (sunucu) | 4'ten sonra ayrı dallar | 168 | 168 | açık iş, bu PR'larda YOK |
