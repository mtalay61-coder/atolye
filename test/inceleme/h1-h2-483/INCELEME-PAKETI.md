# #427 — son inceleme paketi (11 Aralık)

Bu belge #427'yi incelemeye hazır hâle getirmek için yazıldı; yeni kapsam AÇMAZ. Ayrıntı ve kanıt: `OKU.md` (H1 / H2 / H3 / 206),
`stok-v2/guvenlik/167-YAYIN-SIRASI.md` (on ikinci satır). **Hiçbiri yapılmadı ve her biri ayrı onay ister:** canlı SQL, `surum.json`,
`main`'e birleştirme, `min_istemci_surum` (sürüm kapısı), etkinleştirme. PR taslak.
**Denetim tamamlandı SAYILMAZ** — karar kullanıcının. Açık kalan işler: §8.

## 1. Sabit baş ve parmak izleri

- Dal `claude/h1-h2-stok-duzeltme`, taban `main` `2a2661c` (PR #426 birleşmesi, `surum.json` 1.744.467).
- **Kod başı** (SQL + sınama betikleri): `94339bd73d0f2db753c4fcf31a04682f382aa26a` (K1 erken kilit; önceki `196c67b`). Belgenin kendisi bir sonraki commit'te;
  **inceleme başı = PR gövdesindeki son SHA** (belge kendi SHA'sını içeremez).
- `src/` `e4b145b`'den beri değişmedi. HTML'ler yeniden üretilmedi:

| Dosya | sha256 |
|---|---|
| `atolye-erp-v1.744.485.html` (aday) | `d80548845cfb212691f2e1b4bbc58d28a5146111bf41b647c351628ca1df6d38` |
| `atolye-erp-v1.744.486.html` (geri dönüş = 467 kodu) | `cd1db2df459d86510bcc73581ffd6ce8949bbc90cd4e85d7426fdc6012b83c89` |
| `stok-v2/guvenlik/206-rez-sunucu-hesap-uygula.sql` (11 Aralık, G1 + K1 erken kilit) | `bfb1163f200354e7e674ae32cf482186219214a858c1183bc0fe0ae74b96fcdc` |
| `stok-v2/guvenlik/206-rez-sunucu-hesap-geri-al.sql` (`rez_sunucu_kilit`'i de kaldırır) | `6ea94d1611384beb7e0c8d491ca2b7ef4dcc0aa052fd5b9818e6ede148b0435c` |
| `stok-v2/guvenlik/207-427-canli-on-kontrol-salt-okur.sql` (salt okur; `rez_sunucu_kilit`, `uretim_plan_geri_al`, `uretim_sil` satırları eklendi) | `dbaa06190aea280a8587c2e2ea13dd86f3e2976591ab8b64843af804ebaa5582` |

Eski 206 uygula dosyaları GEÇERSİZ: `99cbae2` (G1 hatası, §4) ve `725aa7b3…` / `196c67b` (K1 kilitlenmesi, §4b). İşlev gövdeleri
`196c67b` ile aynı; yeni olan yalnız `rez_sunucu_kilit` işlevi ve tetikleyicisi.

### İşlev gövdeleri — md5(prosrc)

| İşlev | 178 (canlıya hizalı `den467`) | 205 | 206 (bu paket) |
|---|---|---|---|
| `rez_tuketim_uygula` | `4b1d80621b5982f4f9a4f5df90013271` | `8f98a96f…` | `071ddb5543752a9026909d05ea24baa9` |
| `fis_kes_rez` | `ef764b01263487d95e6e9bd494b8b2cd` | = 178 | `9d71a7a9f9b7f7f2906f8e13ebc93ed8` |
| `rez_fis_iptal_tetik` | `f7e2edd55b159602292fe6b91f8b410d` | = 178 | `fb39c643d8fc466f41580be551a22f2e` |
| `fis_iptal_rez` | `a35d2794c78c1b562b3840baf1ab6ce2` | = 178 | `5decbaba07943dde802494825e4d7ec7` |
| `rez_sunucu_hesap` (yeni) | — | — | `e26fc28df0e9f2db42ebc5f3b4403c3a` (99cbae2'deki `df753cc7…` geçersiz) |
| `rez_sunucu_tetik` (yeni) | — | — | `30b42b56dd81243155fd51258baebe8a` |
| `rez_sunucu_kilit` (yeni, K1) | — | — | `a4a93f3cec79f0e0518ba0b30e75b479` |

206'nın koruma bloğu yalnız ilk dört işlevin 178 / 205 / 206 değerlerini kabul eder; değilse "hiçbir şey değiştirilmedi" ile durur.

## 2. Değişen işlevler

**İstemci 485 (`src/`, H1 / H2 / H3):** İşi Ver beden adedi sayıya çevrilir (H1); artan iadesi rezervasyonu aşan çıkışa mahsup edilir
(H2, `teslimRezervasyonHesapla`); "artan" kutusu yalnız öneri, önceki teslimlerin rezervasyonsuzuna mahsup (H3). Ayrıntı `OKU.md`.

**Sunucu 206** (205'in yerine; 204 KURULMAZ):

| Nesne | Değişiklik |
|---|---|
| `rez_tuketim_uygula` | istemci farkı yerine `rez_sunucu_hesap` sonucunu yazar; işlenmiş fişte yeniden çağrı hiçbir şey yazmaz |
| `fis_kes_rez` | `rezFisler` sunucunun işlediği fişse kabul (178'de KR147) |
| `rez_fis_iptal_tetik` | rezervasyondan önce üretim satırını kilitler (tek kilit sırası) |
| `fis_iptal_rez` | aynı sırayla, yazmadan önce kilitler |
| `rez_sunucu_fis` (yeni tablo) | fiş başına "işlendi" işareti |
| `rez_sunucu_hesap` (yeni) | fişin rezervasyon etkisi: güncel kayıtlar, kilitten sonra okunur; KR161 / KR162 |
| `rez_sunucu_tetik` + ertelenmiş kısıt tetikleyicisi `rez_sunucu_hesap` (stk_fis) | sade `fis_kes` (yük yok) işlem sonunda aynı hesabı yapar |
| `rez_sunucu_kilit` + ertelenmemiş AFTER INSERT tetikleyicisi (stk_fis) | üretim fişi satırı eklenir eklenmez siparişin bütün stok rezervasyonlarını kimlik sırasıyla kilitler; hiçbir şey yazmaz (K1, §4b) |
| `fis_iptal_toplu`, `uretim_sil`, `is_verme_iptal`, `b4_teslim_denetle` | DOKUNULMADI (üretimi zaten önce kilitliyorlar) |

## 3. Kurulum sırası (her adım ayrı onay; hiçbiri yapılmadı)

1. **207 salt okur** (canlı SQL Editor). Bugün beklenen: gövdeler 178 değerleri, 206 nesneleri yok, kapı ve cihaz satırları DUR
   (485 henüz yayında değil). Kurulum damgası (`rez_tuketim_kurulum`) BOŞSA DUR: canlıya hizalı `den467` kopyasında boş; 206 dosyası
   damgayı denetlemez, boşken `fis_kes_rez` her `rezFisler`'i KR147 ile reddeder (iş verme durur — `OKU.md` "Şablon kurulum damgası").
   Boşsa nedeni araştırılmadan devam edilmez (otomatik düzeltme yok).
2. **485 yayın**: `surum.json` → `{"surum":"1.744.485","url":"atolye-erp-v1.744.485.html",…}`.
3. Bütün cihazlar 485+ (207 bölüm 5, son 30 gün günlüğü).
4. `min_istemci_surum = '1.744.485'` (206 dosyası bundan küçükse durur).
5. **207 yeniden**: DUR ve KARAR satırı kalmamalı (KARAR = eşik altı cihaz). BİLGİ satırları okunur: bölüm 6 KR161 / KR162 aday
   siparişleri (bu siparişlerde iadeli teslim reddedilecek — kullanıcıya önceden söylenir), bölüm 7 geçişteki izsiz fişler (§4).
6. **206 uygula** (178 ya da 205 gövdesinin üstüne; ikisi de sınandı).
7. **207 yeniden**: gövde satırları 206 değerleri, 206 nesneleri VAR (`rez_sunucu_kilit` işlevi ve tetikleyicisi dahil).

**Geri dönüş:** `206-rez-sunucu-hesap-geri-al.sql` (her durumda 205 gövdesine döner; İC1 / İC2 / İCİ ve eşzamanlı kilitlenme yeniden
açılır) → isteğe bağlı `205-rez-iade-mahsup-geri-al.sql` (178 gövdesi `4b1d8062…`, `den467` ile aynı — sınandı) → `surum.json` 486
(**H1 / H2 / H3 geri gelir**; `min_istemci_surum` değişmez). Sunucunun işlediği önceki ara fiş geri dönüşten sonra `rezFisler` olursa 178
KR147 döner.

## 4. Bu turda bulunan ve düzeltilen hata — G1 (iz yanlış fişe)

99cbae2'deki `rez_sunucu_hesap`, bir çağrıda birden çok işlenmemiş fiş varsa (`v_fis := v_yeni[son]`) hepsinin izini SON fişe yazıyordu.
Bu yalnız GEÇİŞTE olur: 206'dan önce kesilmiş izsiz bir ara proses fişi, 206 kurulduktan sonra `fis_kes_rez` / `rez_tuketim_tamamla` ile
`rezFisler` olarak tamamlanırsa. Etki (ölçüldü, `ham/t178-206-once.txt`): ilk (deri tüketen) fiş iptal edilince deri stoğa döner ama
tüketilen 3 kalır; derisiz son fiş iptal edilince deri hâlâ tüketilmişken 3 serbest kalır. Düzeltme: fişler sırayla, her biri kendi
iziyle işlenir; net hesabı o fişi ve sonrakileri dışlar. Önce 31 ✓ / 3 ✗ (T9f, G1a, G1b), sonra **34 ✓ / 0 ✗** (KR162 bölümü eklenince 36 / 0)
(`sql/sunucu-206-178-takimi.js` → `ham/t178-206-sonra.txt`). Korunan dört işlevin gövdesi değişmedi.

### 4b. K1 — açık teslim ↔ plan geri alma kilitlenmesi: (a) uygulandı, belirlenimci kilitlenme kapandı, DAR PENCERE KALDI

**Bulgu (196c67b):** 199 takımının P11'i — sade `fis_kes` teslimi açıkken başka oturum `uretim_plan_geri_al` (istemcinin "üretimi sil"
yolu) çağırıyor. 206'da her seferinde 40P01 (5 / 5); 205'te KR010. Neden: `uretim_plan_geri_al` rezervasyonları üretimden ÖNCE kilitler
(rezervasyon `for update` → `uretim_sil` → üretim). Teslim üretimi `b4_teslim_denetle`'de tutar; 206'da sade `fis_kes`'in rezervasyon
kilidi ertelenmiş tetikleyicide, COMMIT anındaydı → iki işlem birbirini bekliyordu.

**Uygulanan (kullanıcı kararı, seçenek a, yalnız 206 içinde):** `rez_sunucu_kilit` — ertelenmemiş AFTER INSERT tetikleyicisi (stk_fis).
Üretim fişi satırı eklenir eklenmez siparişin BÜTÜN stok rezervasyonları kimlik sırasıyla kilitlenir (hesabın sonra isteyeceği kümenin
üst kümesi, aynı sıra). Hiçbir şey yazmaz; hesap yine commit'te. Yeniden deneme YOK — ölçümler tek gönderim.

**Kilit sırası — yollar (koddan, statik):**

| Yol | Sıra |
|---|---|
| teslim `fis_kes` (sade) | kalem → **üretim** (b4, `fis_kes` gövdesi) → atama → fiş satırı → **rezervasyon** (`rez_sunucu_kilit`, YENİ: önceden commit'te) |
| teslim `fis_kes_rez` | kalem → **üretim** (b4) → fiş satırı → **rezervasyon** (`rez_sunucu_kilit` / `rez_tuketim_uygula`, çağrı içinde) |
| teslim iptali `fis_iptal_rez` | kalem → **üretim** → fiş → **rezervasyon** (`rez_fis_iptal_tetik`: üretim → rezervasyon) |
| teslim iptali `fis_iptal_toplu` | kalem → fiş → (tetikleyici) **üretim** → **rezervasyon** — 206 dokunmadı |
| üretim silme `uretim_sil` | kalem → fiş → **üretim** → advisory; rezervasyona dokunmaz |
| `is_verme_iptal` | advisory → **üretim** → atama |
| `fis_bag_coz` | sipariş → fiş → **üretim** → **rezervasyon** |
| **üretim silme `uretim_plan_geri_al` (174)** | advisory → sipariş → kalem → **rezervasyon** → `uretim_sil` → **üretim** — TEK TERS YOL |

Teslim, teslim iptali, `uretim_sil`, `is_verme_iptal`, `fis_bag_coz` aynı yönde: **üretim → rezervasyon**. Tutarsız tek yol
`uretim_plan_geri_al`. (a) bu tutarsızlığı KALDIRMAZ, teslimin rezervasyon kilidini commit'ten fiş satırına öne çeker.

**Ölçüm — `sql/sunucu-206-teslim-silme-yaris.js` (`ham/teslim-silme-yaris-206a.txt`), 206 + (a), zincir anlık görüntüleri:**

| Bölüm | Sonuç |
|---|---|
| T: teslim {sade `fis_kes`, `fis_kes_rez`} × silme {`uretim_plan_geri_al`, `uretim_sil`} × {teslim önce açık, silme önce açık} | **8 / 8** — 40P01 yok; ikinci işlem her durumda bekledi; tek taraf işlendi (teslim önce → silme KR158 / KR010; silme önce → teslim KR010 "üretim silinmiş"); sahipsiz atama / fiş / stok / cari 0; teslim kabulünde tüketilen 3, tek açık `kes` izi (çift etki yok) |
| İ: teslim iptali {`fis_iptal_rez`, `fis_iptal_toplu`} × silme × iki sıra (4 çift teslimli görüntü, açık işler kaldırılmış) | **8 / 8** — iptal önce: silme bekledi, iptal commit'inden sonra fişi iptal görüp sildi; silme önce: geçerli fiş → silme hemen KR158, iptal ayrıca işlendi; kilitlenme ve yarım kayıt yok |
| P11 (199 takımı) sade ve `fis_kes_rez` | KR158, 3 / 3 + 3 / 3 (önce 40P01 5 / 5) |
| G: PENCERE SONDASI — yalnız sınama kopyasında stk_fis'e BEFORE INSERT `pg_sleep(1,5)`: teslimin üretim kilidi ile fiş satırı arası yapay genişletildi, silme pencerenin içinde başlatıldı | 206 + (a): `uretim_sil` ✓ (KR010); **`uretim_plan_geri_al` ✗ 40P01** (sade ve `fis_kes_rez`). 205: sade `fis_kes` ✓ (205'te sade yol rezervasyona hiç dokunmuyor), **`fis_kes_rez` ✗ 40P01** |

**Sonuç — (a) güvenli BİR KİLİT SIRASI SAĞLAMIYOR (zorlanmadı, bulgu):**
- Belirlenimci K1 kapandı: "teslim açık → plan geri alma" artık her seferinde temiz KR158.
- Kalan: teslimin üretim kilidi (b4) ile fiş satırı arasındaki dar pencere. Plan geri alma tam o arada başlarsa 40P01. Bu, 205'te
  `fis_kes_rez` için de aynı pencere; 206 + (a) sade `fis_kes`'i `fis_kes_rez` düzeyine getirir — 205'in sade yolundan (pencere yok)
  hâlâ daha geniş. Gerçek pencere genişliği ölçülmedi (yapay genişletmeyle yalnız varlığı gösterildi).
- Kilitlenmede veri güvenli (ölçüldü): PostgreSQL teslimi bütünüyle geri aldı, plan geri alma işlendi; fiş 0, üretim 0, rezervasyon yok,
  sahipsiz 0. Kullanıcı teslimde hata görür.
- 206 içinde kapatılamaz: b4 tetikleyici değil, `fis_kes` gövdesinden çağrılıyor (206 tetikleyicileri üretim kilidinden önce
  araya giremez); rezervasyonu üretimden önce almak da teslim iptalinin üretim → rezervasyon sırasını ters çevirip yeni bir
  kilitlenme açardı. Kökten çözüm seçenek (b): `uretim_plan_geri_al`'da üretimi rezervasyondan önce kilitlemek (174 işlevi, yeni
  gövde / parmak izi / geri alma) — **UYGULANMADI, ayrı onay.**

### 4c. 199 takımındaki 205 tabanında da kalan ✗ — K1'den AYRI

`claude-199-sunucu.js` ÖNCE senaryosu: "199 yokken tamamlanmış üretim silindi, 2 fiş iptal edildi". 205'te 48 / 1, 206 + (a)'da 48 / 1
(ikisi de `fis_kes_rez` uyarlamasında da aynı) — tek ✗ bu. Neden: senaryo kopyayı "199 kurulmadan" almak için ek dosya vermez
(`kopya("once", "s4", [])`), ama zincir anlık görüntüleri canlıya hizalı şablondan (`den467` soyu) gelir ve orada 199 ZATEN kurulu
(`uretim_eski_silme_koru` tetikleyicisi var, `uretim_sil` KR158 veriyor). Sonuç: `uretim_sil` → KR158, hiçbir kayıt değişmedi —
koruma çalışıyor, senaryonun "199 yok" ön koşulu tutmuyor. Ürün hatası değil, 205 / 206 / K1 ile ilgisi yok; senaryo düzeltilmedi
(kapsam dışı, kayıt).

## 5. İki "kayıp güncelleme" sonucu — neden farklı, hangisi gerçek yol

| | Önceki rapor (be3237b, betik kaldırıldı) | Son rapor (`sql/sunucu-206-yaris-rpc.js`) |
|---|---|---|
| Çağrı | `rez_iade_sunucu_uygula` doğrudan psql'de | gerçek RPC: `fis_kes` / `fis_kes_rez` / `fis_iptal_rez`, `authenticated` + JWT + sürüm başlığı |
| Tetikleyiciler | `session_replication_role = replica` — BÜTÜN tetikleyiciler kapalı (`degisiklik_izle` dahil) | açık: stk_fis / stk_hareket yazması `degisiklik_bump`'ı (AFTER STATEMENT) çalıştırır, `degisiklik where id='tekil'` güncellenir |
| Ortak satır kilidi | yok | var: tek `degisiklik` satırı commit'e kadar kilitli → yazan işlemler sıraya girer |
| Kilitsiz karşı-olgu | 0,5 (doğrusu 3) — kayıp güncelleme | oluşmadı (ikinci işlem birincinin commit'inden sonra okur) |

**Gerçek uygulama yolunu temsil eden: son rapor (RPC).** İstemci fişi hep `fis_kes` / `fis_kes_rez` ile keser, tetikleyiciler canlıda
açık. Önceki sonuç bir karşı-olgudur: `degisiklik` sayacı olmasaydı ya da bir yol onu atlasaydı kilitsiz hesabın ne yapacağını gösterir.
Güvence olarak dayanılan **rezervasyon satır kilidi**dir (`FOR UPDATE`, kimlik sırası); `degisiklik` sıralaması tasarımın değil başka bir
işin yan etkisidir ve kaldırılabilir. Bu yüzden kilit, kayıp güncelleme görülmese de pakette kalıyor. 11 Aralık yeni gövdeyle yarış
takımı yeniden koşuldu: 15 ✓ / 0 ✗, öncekiyle aynı (`ham/yaris-206-rpc.txt`); K1 erken kilidiyle yine 15 / 0, çıktı satır satır aynı
(`ham/yaris-206a-rpc.txt`).

## 6. KR161 / KR162 — kullanıcıya YAPTIRMADIĞI işlemler (başarılı iş akışı SAYILMAZ)

Geçici güvenli duruş; kabul edilmiş kalıcı iş kuralı DEĞİL. Yalnız fişte "-İade" satırı olduğunda (iadeli teslim) çalışır. İadeli teslim
üreten tek istemci yolu: üretim teslim penceresinde artan malzemenin iade girilmesi (`useUretimTeslim` → `uretimProsesAtamaTeslimAl`).
Ret anında fiş, stok, cari işçilik, atama, rezervasyon — hiçbiri yazılmaz; ekranda "Bu akış henüz desteklenmiyor" iletisi.

**KR161** — siparişte bir ürün için stok rezervasyonu varken, aynı ürünün bir **Alış** siparişi kaleminde bu siparişe ayrılmış pay
(`rezervasyonlar` JSON) varsa. Alış payının teslim / iptal / tüketim durumuna BAKMAZ (alış tamamen tüketilmiş olsa da durur).
- Örnek (K6, ölçüldü): SAT-9001, ZC Deri — stok 2 m + alış 1 m rezervasyon; usta 2 çifti teslim etti (iade yok, ✓ kaydedildi). Kalan 4
  çifti teslim ederken artan 1 m deriyi **iade** girmek → reddedildi. Yaptırılmayan: kalan teslimi, o teslimin işçilik cari kaydı,
  mamul girişi, deri iadesi ve rezervasyon düzeltmesi — aynı işlemde hiçbiri.
- Aynı siparişte o ürün için sonraki her iadeli teslim (başka usta, başka proses adımı, tamir dönüşü) aynı biçimde durur.
- Yeniden deneme de durur: koşul siparişin verisine bağlı, zamana değil; aynı teslim tekrar gönderilse yine KR161.
- Kullanıcının yapabildiği tek şey teslimi **iadesiz** girmek (K6 3. adım ✓). Bu bir çözüm SAYILMAZ: usta elinde artan deri stokta
  tüketilmiş görünür, serbest stok eksik kalır; iade sonra ayrı fişle girilirse rezervasyon etkisi bu teslime bağlanmaz.

**KR162** — iadeli teslimde, siparişin bu üründeki bir üretim hareketi birden çok rezervasyon anahtarına (renk / ölçü) uyuyorsa.
Uyma kuralı boş kimliği joker sayar: hareketin varyantında renk / ölçü boşsa YA DA rezervasyon satırında renk / ölçü boşsa.
- Örnek (11 Aralık, gerçek ret yolunda ölçüldü — `sql/sunucu-206-178-takimi.js` bölüm 4): SAT-9001 (inceleme fikstürü), ZC Deri siyah
  3 m rezervasyon; usta 4 çifti teslim etti (tük 3). Aynı siparişte aynı deri için renk kimliği boş ikinci bir rezervasyon (1 m) varken
  kalan 2 çifti, artan 0,5 m'yi iade ederek teslim → **KR162**; fiş 1, deri 17, tüketilen 3, iz `kes:3` — hiçbiri değişmedi. Aynı yük
  ikinci rezervasyon yokken kabul edildi (karşı-durum ✓) — yani reddin nedeni yalnız bu koşul.
- Yaptırılmayan: o siparişte o üründe iadeli her teslim, anahtarlar ayrışana kadar (kalan teslim, işçilik cari kaydı, mamul girişi,
  iade, rezervasyon düzeltmesi). Koşul geçmiş harekete bağlı olduğundan yeniden deneme de durur, kendiliğinden kalkmaz.
- Ret iletisi "ürün satırı renk / ölçü kimliği boş olduğu için" der; yukarıdaki örnekte boş olan rezervasyon satırıdır — ileti eksik
  anlatıyor (SQL değiştirilmedi, kayıt).
- Geçici yol yine iadesiz teslim — başarılı akış SAYILMAZ (aynı eksik iade).

İadesiz teslim ve iş verme her iki durumda sürer. Kalıcı çözüm (alış paylarının sunucu tablosu) BAŞLATILMADI. 207 bölüm 6, canlıda bu
koşula giren açık siparişleri listeler (BİLGİ satırı).

## 7. Son SQL değişikliğinden etkilenen kontroller (11 Aralık; tekrar edilmeyenlerin gerekçesi)

Yeni gövdeyle koşulanlar — değişiklik `rez_sunucu_hesap`'ın iz yerleşimi ve net hesabı, dolayısıyla onu çağıran her yol:

| Kontrol | Sonuç | Not |
|---|---|---|
| Yeni 206 × 178 takımı (`sql/sunucu-206-178-takimi.js`) | 36 / 0 (G1 düzeltmesinden önce 31 / 3) | T5 yük biçimleri, geçiş T7 / T9, G1a / G1b, geç tamamla, KR162 ret + karşı-durum (yeni) |
| 178 takımı `rez-tuketim-sina.js` | 205: 56 / 0; 206: 34 / 22 (düzeltmeden önce ve sonra AYNI 22) | 22'nin sınıfı aşağıda |
| `uc-madde-sunucu.js` | 205 6 / 6, 206 5 / 7 | M2 / M3 farkı 206'nın beklenen davranışı; M2 ilk denetimi iki şablonda da düşer (P0002 / 42883, 206 dışı) |
| `sql/sunucu-206-sinama.sql` | `ham/sunucu-206.txt` ile aynı (md5 ve satır numarası dışında) | |
| Yarış RPC | 15 / 0, öncekiyle aynı | kilitlenme 0 / 20 |
| 206 doğrudan 178 üstüne + tam geri dönüş | ✓ | kapı 293'te ret ✓ |
| Ekran İC1 / İC2 / İC2Y / İCİ / K6 / IV (yeni gövde) | 445 / 0 — önceki koşuyla aynı | K6'nın ⊘ satırı (KR161) GEÇTİ SAYILMADI · `ham/iki-cihaz-206c-sonra.txt` |
| Ekran dört bölüm zinciri ANA…Z1C (yeni gövde) | 737 / 11 — 11'in tamamı A2 | 205'te de 737 / 11, aynı — §7a |
| 196 (`is_verme_iptal`) sunucu takımı | 206: 40 / 0 · 205: 40 / 0 | zincir anlık görüntüsü `zincir_3076` (206) ve aynısı 206 geri alınmış (205); kimlikler yeni görüntüye uyarlandı, sürüm başlığı 485 |
| 199 (`uretim_sil` / plan geri alma) sunucu takımı | 206 (196c67b): 47 / 2 · 205: 48 / 1 | ortak ✗ "199 yokken" (§4c); fark **P11 → K1 (§4b)** |

K1 erken kilidinden (`rez_sunucu_kilit`) SONRA koşulanlar — değişiklik yalnız kilit zamanı; hesap gövdeleri (md5) aynı:

| Kontrol | Sonuç | Not |
|---|---|---|
| Teslim / teslim iptali ↔ silme yarışı (`sql/sunucu-206-teslim-silme-yaris.js`, yeni) | T 8 / 8 · İ 8 / 8 · G 5 / 8 | G'nin 3 ✗'i pencere sondası 40P01 (206+(a) plan geri alma ×2, 205 `fis_kes_rez` ×1) — §4b sonuç |
| 199 sunucu takımı (sade `fis_kes` ve `fis_kes_rez` uyarlaması) | 48 / 1 · 48 / 1 | = 205; P11 geçti; tek ✗ §4c (`ham/s199-206a.txt`, `ham/s199-rez-206a.txt`) |
| 196 sunucu takımı | 40 / 0 | `ham/s196-206a.txt` |
| Yarış RPC (teslim ↔ önceki teslimin iptali, iki sıra, aynı anda, stres 20) | 15 / 0 | çıktı öncekiyle satır satır aynı (`ham/yaris-206a-rpc.txt`) |
| 206 × 178 takımı (G1, KR162) | 36 / 0 | çıktı öncekiyle aynı (`ham/t178-206a.txt`) |
| Kurulum gidiş-dönüş: eski 206 üstüne, iki kez, geri al, yeniden kur | ✓ | geri al `rez_sunucu_kilit` işlev + tetikleyicisini kaldırır; 205 üstüne kurulum (r206_s2) ✓ |
| 207 kurulum öncesi / sonrası | `rez_sunucu_kilit` satırı: TAMAM (206 öncesi) / TAMAM | den485k / den206a |
| Ekran dört bölüm zinciri ANA…Z1C (`den206a` = `den485k` + yeni 206) | 737 / 11 — özet tablosu `ham/zincir-206.txt` ile satır satır AYNI (11 ✗ = A2, §7a) | tetikleyici her üretim fişinde çalıştığı için koşuldu (`ham/zincir-206a.txt`) |

Yeniden KOŞULMAYANLAR (K1 için): `sql/sunucu-206-sinama.sql` ve `rez-tuketim-sina.js` (hesap çekirdeğini sınar, gövdeler aynı);
`uc-madde-sunucu.js`; ekran İC / IV (zincir aynı üretim fişi yollarını kapsıyor; ayrı koşu gerekçesiz bulundu); `r206_nolock` /
`r206_kilitsiz` karşı-olguları (eski gövdeden türetilmiş; kayıp güncelleme karşı-olgusu, K1 ile ilgisiz).

### 7a. Dört bölüm zinciri A2

206 (`den206`) ve 205 (`den485k`) şablonlarında aynı istemci 485 ve aynı senaryo: ikisi de **737 ✓ / 11 ✗**, sonuç tablosu satır satır AYNI
(`ham/zincir-206.txt`, `ham/zincir-205.txt`). 11'in hepsi A2 "kısmi teslimden sonra emir silme" adımında: 4 çift teslim edilmişken emir
silinmedi ("Evet, Sil" yok), senaryonun beklentisi ise eski davranış (silinir, değerler 0). Neden 199 üretim silme koruması (467'den beri,
teslimli üretim silinmez); 283 öncesi koşularda (`test/inceleme/sonuc-zincir-283-*.txt`) aynı adım siliniyordu. 206 ile ilgisi yok;
senaryonun beklentisi güncellenmedi (bu işin kapsamı değil, kayıt).

178 takımındaki 22 fark: T4a — tasarım (istemcinin "kısmi 2"si yok sayılır, sunucu 3 yazar); T5b–k — betik yan ürünü (T5a kabul
edildikten sonra aynı veritabanı → KR030), gerçek durum yeni takımda T5b–k olarak ayrı kopyalarda ölçüldü; T7a — iyileşme (eski yol
artık 3 hesaplar); T7f / h / i, T9a–d / h — yan ürün (206 sonrası izsiz fiş doğmaz; gerçek geçiş durumu yeni takımın 2. bölümünde).

Yeniden KOŞULMAYANLAR: istemci birim testleri, `kosu.sh` senaryoları, H1 / H2 / H3 ekran ölçümleri (istemci ve 205 değişmedi; HTML
hash'leri aynı); `r206_nolock` / `r206_kilitsiz` karşı-olguları (değişiklik kilitlere dokunmuyor).

## 8. Açık kalan (bu paketin kapsamı DEĞİL)

- **Alış rezervasyonu hesabı** — alış tüketileni sunucu hesabında değil (istemci fişten sonra JSON'a yazar). Ayrı iş.
- **Sunucuda eksi stok koruması** — yok (`OKU.md` "Fazla tüketim sunucudan neden geçti"). Ayrı iş.
- KR161 / KR162 geçici duruşu (§6).
- Üretimsiz yollar (satış / alış fişi, plan kaydı, rezervasyon düzenleme) yeni kilit sırasına göre gözden geçirilmedi.
- **K1 dar penceresi** (§4b): `uretim_plan_geri_al` teslimin üretim kilidi ile fiş satırı arasında başlarsa 40P01 (veri güvenli,
  teslim geri alınır). Kökten çözüm (b) `uretim_plan_geri_al` kilit sırası — 174 işlevi, ayrı onay, uygulanmadı.
- 199 ÖNCE senaryosunun ön koşulu zincir şablonunda tutmuyor (§4c) — senaryo düzeltilmedi.
- Yarış tek fikstürde ölçüldü (tek rezervasyon satırı, tek sipariş).
- Canlıda gövde parmak izleri ve kurulum damgası doğrulanmadı (207 bunun için); canlıya hizalı kopyada damga BOŞ.
- 207'nin gövde denetimi ham md5 ile; korunan bir işlev canlıda yalnız satır sonu (CR) farkıyla gelirse 206 dosyası onu tanımaz ve durur —
  207 bunu ayrı satırda DUR olarak gösterir (CR'siz md5 de yazılır).
