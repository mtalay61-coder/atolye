# A0 + A1 yerel uygulama raporu (11 Aralık; A1 tamamlama 12 Aralık)

> **A1 tamamlama (bu sürümün farkı, §0):** dört açık aynı dalda kapatıldı / sınırlandırıldı ve erişimde bulunan bir güvenlik açığı
> düzeltildi. **A1 bütünüyle kapanmış SAYILMAZ:** S-3'ün tam mali akışı A4'te; depo silmenin çöpe bağlanması bekliyor; Y-1 ayrı bulgu.
> A1-E ve sonraki aşamalara geçilmedi. Canlı, deneme projesi, main ve yayın kapsam dışı — hiçbirine dokunulmadı.

## 0. A1 tamamlama — yapılanlar ve sonuçlar

Kurulum `M1-temel.sql` md5 `6333bc2dd37f51e9ff279026078377d6` (önceki `b4429682…`), geri alma `M1-temel-geri-al.sql` md5
`bca78ae1319bb6a275a489d89b1b0d56` (önceki `354e0f93…`). Kabul sınaması `cikti/a1t-sinama.txt` **167 ✓ / 0 ✗ / 2 ⚠**, bağımsız tekrar
`cikti/a1t-sinama-tekrar.txt` **167 ✓ / 0 ✗ / 2 ⚠** (önceki 126 ölçütün hepsi yine geçti; yeni 41 satır; ⚠ = bilerek yazılmış sınır notu,
geçti sayılmaz).

### 0.1 S-3 — stok işlemi reddedilince mali yarısı ayrıca yazılamaz (KURAL YERİ + SINAMA HAZIR; S-3 TAMAMLANMADI)

| Parça | Ne yapıldı |
|---|---|
| Yeni modelin kural yeri | `stk2_fis.islem_grubu` (boş değil, ≤ 120, `|` yok) + dizin. `stk2_fis_yaz` `islem_grubu` alır (istek içerik özetine girer), fişi yazınca işlem içi işaret bırakır. Yeni iç işlev **`stk2_mali_grup_kapi(islem_grubu)`**: önce `stk2_kapi` (D0 → M2001, durdurma → M2002), sonra AYNI veritabanı işleminde bu grupla yazılmış, geri alınmamış stok fişi ister (işaret + `olusturma = now()` satırı); yoksa **M2080**. Hiçbir role açık değil; A4 mali yazıcıları çağıracak. |
| Eski yol (D1) | 089 alış / satış grubu tek `fis_kes` çağrısıdır: ana stok fişi M2003 ile reddedilince işlem bütünüyle geri döner (mal taşıyan cari satırı, bağlı peşin makbuz, kasa satırı dahil). Ek olarak `car_hareket`'e `aa_stk2_eski_yol_koru`: D1'de **mal taşıyan cari satırı** (`urun_ad`, `ek.urunId` ya da `ek.miktar` dolu) eklenemez / değiştirilemez / silinemez, ürünsüz satır mal satırına çevrilemez → **M2080**. Ürünsüz satırlar geçer. |
| Sınama (S3 grubu, 16 ✓) | S-3/0 gerçek 089 yükü (istemcinin `fisYaz` + `stokFisiSunucuYuku` işlevleriyle üretildi: 5 çift alış + 20 TL peşin Ödeme) D0'da yazılır (2 fiş, 2 cari, 1 kasa, 1 stok satırı). S-3/2 D1'de aynı grup M2003 ve **50 dokunulmaz tablonun hiçbiri değişmez** (cari + kasa dahil). S-3/3 mal taşıyan cari satırı para fişiyle ayrıca gönderilince M2080, hiçbir şey yazılmaz. S-3/4 doğrudan ekle / değiştir / sil / çevir M2080. S-3/5 bağımsız mali işlemler sürer: ürünsüz para fişi, kasa çıkışlı bağımsız Ödeme makbuzu ve onun `fis_iptal` ile iptali. S-3/6–14 kapı: aynı işlemde fiş varsa geçer; önceki işlemde yazılmış fiş, hiç yazılmamış grup, **yetersiz stokla reddedilen fiş**, aynı işlemde geri alınan fiş, elle verilen işaret → M2080; durdurmada M2002; grup istek içeriğine girer (M2013), `|` reddi (M2012). |
| **Neden tamamlanmadı** | (1) Mali yazıcı yok (A4): kapıyı çağıran gerçek cari / kasa yazımı henüz yazılmadı. (2) Eski yolda ürünsüz para satırı, "bağımsız ürünsüz alış / satış" ile ayırt edilemiyor → D1'de geçer (⚠ S-3 SINIR). "Bağlı stok satırı zorunlu" kuralı A4'te. |

### 0.2 Eski alış rezervasyonları (YAPILDI)

`siparis_kalemleri`'ne `aa_stk2_eski_yol_koru`: D1'de `rezervasyonlar` alanı dolu kalem eklenemez, alan değiştirilemez (ekleme, miktar
değişikliği, boşaltma dahil), dolu kalem — ya da onu taşıyan sipariş (silme zincirle iner) — silinemez → **M2003**. D0'da hiçbir şey
yapmaz. Kalemin diğer alanları (fiyat vb.), değeri değişmeyen güncelleme, sipariş başlığı, rezervasyonsuz kalem ekle / sil ve bağımsız
para fişi serbest. Sınama REZ grubu 4 ✓ (REZ-0 D0 bugünkü davranış, REZ-1 altı ret, REZ-2 retlerden sonra 50 tablo aynı, REZ-3 altı
serbest işlem). ⚠ REZ SINIR: `uretim.rezervasyon_siparis_id` bu korumada değil (`stk_hareket.rezervasyon_siparis_id` zaten
`stk_hareket` koruması altında); D1'de eski sipariş iptali (`fis_bag_coz`) rezervasyonlu alış kalemine dokunacağından bütünüyle reddedilir.

### 0.3 Birim pasifleştirme (YAPILDI)

| Parça | Ne yapıldı |
|---|---|
| Yetkili yol | Yeni **`stk2_birim_aktif(id, aktif)`**: tanımlar / stok düzenleme yetkisi, birim satırı FOR UPDATE, olmayan birim M2049, yeniden aktifte ad çakışması M2048. |
| Kullanım denetimleri | Tetikleyici `stk2_birim_koru` (doğrudan yazma da uyar): ürünün ana birimiyse ya da aktif ürün biriminde kullanılıyorsa pasife alma **M2056** (nedenler ve sayılar tek iletide). Pasif birim: yeni / yeniden aktif ürün birimine (`stk2_urun_birim_koru`), ana birime (`stk2_urun_ayar_koru`), genel dönüşüme (yeni `stk2_birim_donusum_koru`) bağlanamaz → M2049; üçü de birim satırını FOR SHARE kilitleyip aktifliği kilitten sonra okur. Fişte pasif birim M2053 (önceden vardı). |
| Geçmiş belgeler | Geçmiş stok satırları pasife almaya ENGEL değildir ve değişmez: satır kendi birimini ve katsayısını taşır; pasif birimle yazılmış fiş geri alınabilir. |
| Sınama (BİRİM grubu, 15 ✓) | BP-1/2 kullanımdayken ret (işlev ve doğrudan), BP-3 kullanım kalkınca kabul, BP-4 fiş ret, BP-5 beş bağlama yolu ret, **BP-6 hareket / bakiye / fiş md5 aynı, satır `25 cm × 10 = 250`**, BP-7 eski fiş geri alınır, BP-8 yeniden aktif, BP-9 ad çakışması, BP-10 yetki (personel 42501, Yönetici kabul), **BP-11a/b eşzamanlılık iki sırada** (pasife alma ↔ ürün birimi tanımı: ikinci gelen BEKLER, sonra doğru kodla reddedilir), BP-11c sonda tutarsızlık yok. |

### 0.4 Dönem açma ve erişim (YAPILDI — sırasında GÜVENLİK AÇIĞI bulundu ve kapatıldı)

**Bulgu (düzeltme öncesi, ölçüldü):** Supabase'in varsayılan hakları (`ALTER DEFAULT PRIVILEGES`) yeni nesneleri `anon`,
`authenticated`, `service_role`'e açıyor; önceki ERİŞİM bloğu yalnız `public` / `anon`'dan geri alıyordu ve `stk2_donem_ac`'i
`authenticated`'a açıkça veriyordu. Sonuç (`cikti/a1t-erisim-once-059e903.txt`, aynı sınama önceki M1 ile: **1 ✓ / 6 ✗**):
- `authenticated` (Yönetici oturumu) **`stk2_donem_ac('D1')` çağırabiliyordu** (eski yolu kapatır);
- `authenticated` **`stk2_acik_donem_v` görünümünü güncelleyebiliyordu** → durdurma anahtarını işlevsiz açıyordu (aynı işlemde `stk2_kapi` M2002 verdi);
- `authenticated` fiş numarası sırasını kullanabiliyordu (`nextval` kabul);
- `authenticated` ve `service_role` iç işlevler dahil **bütün** stk2 işlevlerini çağırabiliyordu (`stk2_kapi`, `stk2_cevir`, tetikleyici işlevleri…).

**Düzeltme:** ERİŞİM her nesnede ÖNCE üç uygulama rolünden her hakkı geri alır, SONRA yalnız gerekeni verir: tablolar ve görünümler
yalnız `authenticated` SELECT; sıra kimseye; işlevlerden yalnız 14 kullanıcı işlevi `authenticated`'a (`stk2_birim_aktif` eklendi,
`stk2_donem_ac` ÇIKARILDI). `anon` ve `service_role` hiçbir stk2 işlevini çağıramaz, yeni tabloları okuyamaz (A1'de sunucu tarafı tüketici
yok; gerekirse sonraki aşamada açıkça verilir).

**Sınama (ERİŞİM grubu, 7 ✓):** E-1 `stk2_donem_ac` üç rolde de çağrılamaz; E-2 `authenticated` tam olarak 14 kullanıcı işlevi
(mali yarı kapısı ve iç işlevler yok); E-3 `anon` / `service_role` hiçbiri; E-4 yeni tablo ve görünümlerde hiçbir uygulama rolünün yazma
hakkı yok; E-5 sıra kapalı; E-6 Yönetici oturumuyla bile dönem açma, görünüm / ayar / dönem tablosu yazma, sıra, iç kapılar 42501, okuma
çalışır; E-7 sahibi (postgres) yerel sınamada dönem açabilir.

### 0.5 Yeniden koşulan sınamalar

| Sınama | Neden etkilendi | Sonuç | Çıktı |
|---|---|---|---|
| A1 kabul sınaması (bütün gruplar) | SQL değişti | **167 / 0** (+ tekrar 167 / 0) | `a1t-sinama.txt`, `a1t-sinama-tekrar.txt` |
| ERİŞİM, önceki M1 (`059e903`) ile | düzeltme öncesi kanıt | 1 / 6 (beklenen: açık) | `a1t-erisim-once-059e903.txt` |
| Koruma takımı `sunucu-210-koruma.js` (`rzc_178` / `rzc_210` + yeni M1) | yeni tetikleyiciler `car_hareket` ve `siparis_kalemleri`'nde D0'da da çalışır | **47 / 0** | `a1t-y1-sunucu-210-koruma.txt` |
| Dört bölüm zinciri (`den210` + yeni M1, tarayıcılı) | aynı neden: eski yazmalar D0'da yeni tetikleyiciden geçer | **750 / 0** (0 ölçülemedi) | `a1t-y1-zincir-den210.txt` |
| `yap.sh` / `kosu.sh` | `src/` DEĞİŞMEDİ → yeniden koşulmadı (§4'teki sonuçlar geçerli) | — | — |

İlk koşu (`cikti/a1t-ilk-kosu.txt`, 47 / 1): **S-3/5 ✗** — sınamanın kendi hatası: ürünsüz cari satırını doğrudan `update` ile
düzeltmeyi "bağımsız mali işlem" saymıştım; onu M1 değil, mevcut fiş koruması (KR009, fişe bağlı satır doğrudan değiştirilemez)
reddediyordu. Ölçüt gevşetilmedi; gerçek bağımsız mali işlemle (bağımsız Ödeme makbuzunun `fis_iptal` ile iptali: fiş + cari + kasa)
değiştirildi.


Plan: `stok-v2/tasarim/221-YEREL-UYGULAMA-PLANI.md` 2. sürüm (dal `claude/485-gecis-plani`). Bu dal: `claude/model2-yerel`
(main `0d299f0`, istemci 1.744.485 üzerinden). **Yalnız yerel PostgreSQL 16 kopyaları.** Deneme projesi, canlı SQL, mevcut siparişler,
main, `surum.json` ve yayın KAPSAM DIŞI — hiçbirine dokunulmadı. `src/` DEĞİŞMEDİ (A1-E başlamadı).

Yerel taban: `den210` (canlıya hizalı 485 + 210 şeması; canlı veri yok — 2 ürün, 6 varyant, 0 hareket). Her sınama grubu bu tabandan
kendi kopyasını açar, bitince siler.

## 1. Değişen / eklenen nesneler

Kurulum `stok-v2/model2/M1-temel.sql` (md5 `b4429682948f7cc472065666e999718c`), geri alma `M1-temel-geri-al.sql`
(md5 `354e0f939577080b34bd1d6e983d5f9c`). İkisi de `begin … commit`, yalnız düz `$$` (Y3).

**Mevcut nesnelerde tek değişiklik:** `stk_fis`, `stk_hareket`, `stok_rezervasyonlari` ve (A1 tamamlama) `car_hareket`, `siparis_kalemleri` tablolarına BEFORE satır tetikleyicisi
`aa_stk2_eski_yol_koru` (ad sırası eski tetikleyicilerden önce çalışsın, ret iletisi bizim olsun diye `aa_`). Sütun eklenmedi; hiçbir
mevcut işlev / görünüm gövdesi değişmedi; mevcut tablolara INSERT / UPDATE / DELETE yok (Ö-7a/b/c, Y3).

**Yeni tablolar (13):** `stk2_donem`, `stk2_ayar` (tek satır: açık dönem + durdurma), `stk_depo`, `birim`, `birim_donusum`,
`urun_stok_ayar`, `urun_birim`, `stk2_neden`, `stk2_istek` (istek kimliği → içerik özeti + sonuç), `stk2_fis`, `stk2_hareket`,
`stk_bakiye` (dönem × varyant × depo, `miktar >= 0`), `stk_kaynak_bag`. Dizi `stk2_fis_no_seq`.

**Yeni işlevler (23):** yetki `stk2_yetki`, `stk2_yonetici`; kapı `stk2_kapi`; tetikleyici işlevleri `stk2_eski_yol_koru`,
`stk2_defter_koru`, `stk2_depo_koru`, `stk2_urun_ayar_koru`, `stk2_urun_birim_koru`; tanım `stk2_depo_ekle / _guncelle / _aktif / _sil`,
`stk2_birim_ekle / _guncelle`, `stk2_birim_donusum_tanimla`, `stk2_urun_stok_ayar`, `stk2_urun_birim_tanimla`, `stk2_neden_ekle`;
dönem / durdurma `stk2_donem_ac` (yalnız yerel sınama), `stk2_durdurma`; hesap `stk2_cevir`; yazma `stk2_fis_yaz`, `stk2_geri_al`.
A1 tamamlamada eklenen (26'ya çıktı): `stk2_birim_aktif`, `stk2_mali_grup_kapi` (iç), tetikleyici işlevleri `stk2_birim_koru`,
`stk2_birim_donusum_koru`; yeni sütun `stk2_fis.islem_grubu` + dizin.

**Yeni görünümler (5):** `stk2_bakiye_v` (açık dönem), `stk2_eski_bakiye_v` (D0 = `stk_stok`), `stk2_acik_donem_v`,
`stk2_birim_eslesme_onerisi` (yalnız öneri, ürüne yazmaz), `stk2_denetim_v` (D1–D9).

**Erişim:** yeni tablolarda RLS + yalnız `authenticated` okuması; yazma yalnız `security definer` işlevlerle ve işlem içi bayrakla
(doğrudan yazma — sahibi bile — M2010). ~~Kullanıcıya açık işlevler `authenticated`'a, iç işlevler kimseye açık değil.~~ Bu cümle ilk
A1'de YANLIŞTI (Supabase varsayılan hakları; §0.4). Düzeltilmiş durum §0.4'te.

**Sınama dosyaları:** `test/model2/a1-sinama.js` (A0 + A1 kabul sınaması), `test/model2/ortak.js` (A0 araçları: şema özeti,
değişmezlik, iki bağlantılı "tut" yöntemi), `test/model2/eski-yol-yuk-uret.js` → `eski-yol-yuk.json` (eski yolun gerçek istemci yükleri,
istemcinin kendi `stokFisiYuku` / `paraFisiYuku` işlevleriyle üretildi). Çıktılar `test/model2/cikti/`.

## 2. Dört netliğin karşılığı

| Netlik | Uygulama | Sınama (hepsi ✓) |
|---|---|---|
| Aynı istek + aynı içerik → önceki sonuç; farklı içerik → ret | `stk2_istek`: istek kimliği danışma kilidi altında; içerik özeti `md5(yük − istek)`; aynıysa kayıtlı sonuç aynen döner (ikinci etki yok), farklıysa M2013. Başarısız istek kayıt bırakmaz → aynı kimlikle yeniden denenebilir. Geri almada da aynı kural | F-2a/b/c, F-2 geri alma (iki), F-2d (eşzamanlı aynı içerik → tek fiş, aynı sonuç), F-2e (eşzamanlı farklı içerik → ret) |
| Anahtar kapalıyken yeni yol yazamaz, açıkken eski yol yazamaz; ara durum yok | Anahtar = `stk2_ayar.acik_donem`. D0 → `stk2_kapi` M2001 (işlevler) + `stk2_defter_koru` (doğrudan yazma); D1 → `aa_stk2_eski_yol_koru` M2003 (para fişi hariç). İki yol aynı satırı FOR SHARE, dönem açma FOR UPDATE alır → biri ötekini bekler | Ö-1a…d, Ö-2a…c, Ö-2a-1…5 (iki sırada eşzamanlı: eski yazma ↔ açma, açma ↔ eski / yeni yazma, açma geri alınınca, D1→D2), Ö-3a/b |
| "Eski satırlar değişmedi" yalnız dokunulmaz tablolarda; yeni kayıtlar ayrıca doğrulanır | Dokunulmaz liste = kurulumdan ÖNCE var olan bütün public tablolar (50); her grup sonunda satır sayısı + içerik md5. Yeni tablolar V-1 ile birebir beklenen kayıtla | A0-2a/b, Ö-7c, her grubun "Değişmezlik" satırı; V-1 (fiş başlığı, her satır, bakiye tablosu tam, bağ tablosu tam — fazla satır yok), K-2c (1000 adım sonunda bakiye + 734 bağ benzetimle satır satır aynı) |
| Geri alma örnek hareketli kopyada da; veri kaybettirecek geri alma sessizce çalışmasın | Geri alma dosyası önce 11 veri tablosunu, fazladan dönemi ve açık dönemi sayar; bir şey varsa `stk2.geri_al_onay = 'VERILER-SILINSIN'` olmadan REDDEDER ve kaybolacakları listeler | Y2a (boş: şema A1 öncesiyle aynı), Y2b (hareketli: onaysız ret, hiçbir şey değişmez), Y2c (yanlış onay metni: ret), Y2d (açık onayla çalışır, şema aynı, dokunulmaz içerik aynı), Y2e (yalnız dönem açılmış kopya da ret) |

## 3. Kabul ölçütleri

İlk A1 koşusu: `test/model2/cikti/a1-sinama.txt` — **126 ✓ / 0 ✗** (tekrar `a1-sinama-tekrar.txt` 126 / 0). A1 tamamlamadan sonra: §0 (167 / 0, iki koşu).

| Ölçüt | Sonuç | Satırlar |
|---|---|---|
| A0-1…3 | geçti | A0-1, A0-2a/b, A0-3 |
| D-1…6 | geçti | D-1a/b, D-2, D-3, D-4a/b, D-5, D-6a/b |
| B-1…8 | geçti | B-1a/b/c, B-2, B-3a…d, B-4, B-4b, B-5a/b, B-6, B-7, B-8 |
| Ö-1…7 + Ö-2a | geçti | Ö-1a…d, Ö-2a…c, Ö-2a-1…5, Ö-3a/b, Ö-4, Ö-4b/c, Ö-5, Ö-6 (D-6b, Ö-6b, K-2), Ö-7a/b/c |
| F-1…6 | geçti | F-1, F-2a…e, F-3a/b, F-4a/b, F-5, F-6a/b |
| K-1…7 | geçti | K-1/K-2 (1000 rastgele işlem, her adımda denetim), K-2b/c, K-3 (V-1 bağ tablosu), K-4a/b, K-5a/b/c, K-6.1…6.7 (iki sıra), K-6.8 (100× ters TRF, kilitlenme 0), K-6.9 (4×150 karışık, kilitlenme 0), K-7 |
| S-1…2 | geçti | S-1a/b/c, S-2a/b/c |
| S-3 | **kural yeri + sınama hazır, TAMAMLANMADI** (§0.1; tam akış A4) | S-3/0…14 |
| Alış rezervasyonu / birim pasif / erişim | geçti (§0.2–0.4) | REZ-0…3, BP-1…11c, E-1…7 |
| V-1 | geçti | V-1 satırları |
| Y1 | bkz. §4 | |
| Y2 | geçti | Y2a, Y2a', Y2a'', Y2b…e |
| Y3 | geçti | iki dosya × (mevcut tablolara yazma yok, `$` yalnız düz `$$`) |

## 4. Y1 — A1 kurulu, model kapalı (D0) — ilk A1 koşusu; tamamlama sonrası yeniden koşulanlar §0.5

| Sınama | Taban | Sonuç | 210 tabanındaki sonuç | Çıktı |
|---|---|---|---|---|
| Koruma takımı `sunucu-210-koruma.js` | `rzc_178` + M1, `rzc_210` + M1 | **47 / 0** | 47 / 0 | `cikti/y1-sunucu-210-koruma-m1.txt` |
| Dört bölüm zinciri `zincir-dort-bolum.js` | `den210` + M1 | **750 / 0** | 750 / 0 | `cikti/y1-zincir-den210-m1.txt` |
| `./yap.sh` | — | bütün denetimler TEMİZ; paketleme adımı "1.744.485 zaten yayında — SURUM'u artır" korumasıyla durdu (src değişmedi, sürüm artırmak src değişikliği olurdu → yapılmadı) | | `cikti/y1-yap.txt` |
| `./test/kosu.sh` (KOSU_IS=6) | — | birim 2960 ✓ / 0 ✗, tarayıcı senaryoları 285 AYNI, FARKLI yok (düzeltme, 12 Aralık: ilk yazımdaki "302", çıktıdaki bütün "AYNI" kelimelerini — 17 birim testi satırı dahil — saymıştı; bkz. A1E-RAPOR §7.3). Not: senaryolar PG kullanmaz — M1'den bağımsızdır, yalnız istemcinin değişmediğini gösterir | | `cikti/y1-kosu.txt` |

## 5. İlk başarısız koşular ve düzeltmeler (ölçüt gevşetilmedi)

Geliştirme sırasındaki duman sınamaları (kayıt dosyası yok, düzeltmeler):
- `stk2_defter_koru`: `stk_bakiye` güncellemesinde `record "old" has no field "iptal"` — plpgsql alanı koşul yanlışken de çözer. Tabloya göre iç içe blok + `to_jsonb` ile düzeldi.
- D1'de eski `stk_fis` yazmasını önce eski `fis_baslik_koru` reddediyordu (bizim ileti değil). Tetikleyici `aa_` ile yeniden adlandırıldı.
- `stk2_cevir`: `found` yanlış sorgudan sonra okunuyordu — sıra düzeltildi.

Kabul sınamasının ilk tam koşusundaki kalanlar (ilk koşunun çıktısı dosyaya yazılmadı; aşağıdakiler o koşunun ✗ satırlarıdır):
- **A0-1 / A0-3 ✗** — araç hatası: `pg_dump` her çalışmada rastgele `\restrict` anahtarı basıyor; şema özetinden yalnız bu iki satır çıkarıldı.
- **A0-2b ✗** — beklenti dardı: bozulan `stk_varyant` satırını araç yakaladı, eski tetikleyicinin `degisiklik` sayacını da (gerçek ikinci değişiklik). Ölçüt "bozulan tablo farkta" oldu; fark listesi çıktıda.
- **Ö-2b ✗** — sınama yükü: istemciden üretilen para yükünde cari satır kimliği sabitti; ikinci para fişi birinciyle çakıştı. Gerçek istemci her fişte yeni kimlik üretir; sınama her çağrıda tekil kimlik verir. Yan bulgu aşağıda (Y-1).
- Y1 zincirinin ilk koşusu tarayıcı yolu yüzünden hiç başlamadı (0 ölçüm; `cikti/y1-zincir-den210-m1-ilk-tarayici-yok.txt`), `PW_CHROMIUM` ile yeniden koşuldu.

## 6. Kalan eksikler / açık konular (A1 tamamlamadan sonra)

1. **S-3 TAMAMLANMADI**: kural yeri (`stk2_mali_grup_kapi`, `islem_grubu`) ve eski yol koruması (`car_hareket`, M2080) hazır ve sınandı;
   mali yazıcıların kapıyı çağırması ve "bağlı stok satırı zorunlu" kuralı A4'te. Eski yolda ürünsüz para satırı, bağımsız ürünsüz alış /
   satıştan ayırt edilemiyor (D1'de geçer).
2. **Depo silme çöpe bağlı değil (bekliyor, kullanıcı kararı)**: `stk2_depo_sil` yalnız hareketsiz, transfersiz, varsayılan olmayan depoyu
   siler; hareket görmüş depo silinmez (M2034), güvenli pasifleştirme kuralları (M2033) geçerli.
3. **Alış rezervasyonu sınırı**: `uretim.rezervasyon_siparis_id` korumada değil; D1'de eski sipariş iptali rezervasyonlu alış kalemi varsa
   bütünüyle reddedilir (geçiş planında ele alınmalı).
4. **Gerçek dönem açma / kesim** kapsam dışı: `stk2_donem_ac` yalnız yerel sınama içindir ve artık hiçbir uygulama rolüne açık değil.
5. **`service_role` erişimi**: A1 nesneleri `service_role`'e kapalı (sunucu tarafı tüketici yok). Bir uç işlev gerekirse açıkça verilmeli.
6. **Y-1 ayrı bulgu (mevcut kod, dokunulmadı, bu çalışmayı genişletmedi):** `fis_satir_koru` 44. satırındaki `bag_sil` koşulu
   `car_hareket` üzerinde çalıştığında `record "new" has no field "gecmis_siparis_id"` hatası verir; yazma yine reddedilir ama ileti
   amaçlanan "Hareket değiştirilemez" değildir. Olağan akışta görünmez.
7. **A1-E** (ekranlar) BAŞLAMADI; sonraki aşamalara geçilmedi.
