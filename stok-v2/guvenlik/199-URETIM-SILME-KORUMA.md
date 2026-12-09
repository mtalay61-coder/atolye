# 199 — Üretim silme koruması (9 Aralık; aday 1.744.433, geri dönüş 1.744.434)

Durum: **taslak, uygulanmadı.** Canlı SQL çalıştırılmadı, `surum.json` değişmedi, main'e birleştirilmedi. Dal:
`claude/uretim-silme-koruma` (main `3d63b45` üzerinden; renk açı dalından BAĞIMSIZ). Taslak PR:
https://github.com/mtalay61-coder/atolye/pull/422 (kullanıcı isteğiyle açıldı; kurulum / yayın YOK).

"Tamamlandı" bu belgede yalnız **uygulama ve yerel sınama turunun** bittiği anlamına gelir. Açık kararlar kapanmadı: iptal fiş
kuralı (aşağıda, ÖNERİ), birleşme sırası ve birleşik aday (en altta), kurulum ve etkinleştirme — her biri ayrı kullanıcı onayı bekler.

## İstek ve kararlar

Kullanıcı (9 Aralık): "Hareketi olan üretimin kolay silinmemesi lazım. Mantık olarak yapılan üretim geri alınamaz, sadece deneme
verisinde silmek doğru. Yanlışlıkla tıklama ile veya yanlış personele verme durumunda başlamamış üretim adımı geri alınabilir. Buna
mantık geliştirelim, bu kadar basit silinememesi lazım."

Kullanıcının seçtiği dört karar (DEVAM-NOTU "ÜRETİM SİLME KORUMASI — KARARLAR"):

| Konu | Karar |
|---|---|
| Silme kuralı | **Hiç iş verilmemişse** silinir. Verilmiş ama teslim alınmamış iş önce "İş vermeyi iptal et" ile geri alınır. Teslimi olan üretim hiç silinmez. |
| Deneme verisi | **Yalnız demo firma** serbest. Gerçek firmada Yönetici dahil kimse hareketli üretimi silemez. |
| Teslimi geri al | **Kalsın, onaylı olsun** — onay paneli + yetki. |
| Uygulama | **Ekran + sunucu** — istemci kuralı + kullanıcının çalıştıracağı ayrı SQL. |

## Bugünkü durum (ÖNCE, ölçüldü)

`uretim_sil` (12) yetkisi olana — Yönetici her zaman — tamamlanmış üretimi tek onayla sildiriyor: fişleri `fis_iptal_toplu` ile
iptal ediyor, sonra üretimi siliyor. Ölçüm (`claude-199-sunucu.js` ONCE, s4 = tamamlanmış + stoğa eklenmiş üretim, 199 YOK): üretim
silindi, 2 fiş iptal edildi, 3 stok + 2 cari hareketi iptal. Mevcut `uretim_silme_koru` (KR010) bu yolu durdurmuyor, çünkü
`uretim_sil` fişleri aynı işlemde ÖNCE iptal ediyor (o koruma "yarım silme" için yazılmıştı, "silinmesin" için değil).
Ekranda: "Üretimi sil" yetki denetimsiz çiziliyordu; ilerlemiş üretimde panel "Evet, Sil (cari/stok kayıtları dahil)" sunuyordu.

## Kural

| Durum | Ekran (1.744.433) | Sunucu (199) |
|---|---|---|
| Hiç iş verilmemiş, fiş / hareket yok | silinir | geçer |
| Adım personele verilmiş (atama ya da eski JSON'da `verildiMi`), teslim yok | panel nedeni yazar: "önce İş vermeyi iptal et" | **KR159** |
| Teslim izi: tamamlanmış adım / atama, stoğa eklenmiş mamul, üretime bağlı stok fişi / stok hareketi / cari hareketi (iptal edilmiş dahil — ÖNERİ, aşağıda) | panel nedeni yazar: "teslim yanlışsa Teslimi geri al" | **KR158** |
| Demo firma | serbest (eski davranış, ilerlemiş üretimde "deneme verisi" notu) | — (demo sunucusuz) |
| Üretim silme yetkisi yok | "Üretimi sil" hiç çizilmez | `stk_yetki` 42501 (değişmedi) |
| SQL Editor / bakım (JWT yok) | — | muaf (12 korumalarıyla aynı; bilinçli elle temizlik). Uygulama isteğinden ulaşılamadığı ölçüldü (P12, aşağıda) |

Teslim izi verilmiş işten önce denetlenir (ikisi birlikteyse ileti "teslim"dir; iş iptal edilse de silinmeyeceği için).

### ÖNERİ (kullanıcı kararı DEĞİL): iptal edilmiş fiş de "teslim geçmişi" sayılsın

Durum: **öneri, onaya açık.** Kod bugün bu öneriye göre çalışıyor (katı yorum); kullanıcı kesinleştirene kadar karar olarak
yazılmaz. Teslimi "Teslimi geri al" ile geri alınmış (fişi iptal edilmiş) ve işi de iptal edilmiş bir üretim: **silinemez** (KR158,
ölçüm P5).

Gerekçe: (1) teknik — `uretim_sil` fişleri silmeden hemen önce kendisi iptal ediyor; tetikleyici iptal edilmiş fişi saymazsa kural bu
yolda hiç çalışmaz (bu işlemde iptal edilen fiş her iki seçenekte de sayılmalı); (2) önerilen ilke — bir kez teslim alınmış üretimin
üretim ve denetim izi kalsın; yanlış teslim "Teslimi geri al" ile düzeltilir, üretim kaydı silinmez.

Kullanıcının 9 Aralık mesajındaki görüşü (aynen): "Önerim: teslim geçmişi olan üretim, teslim sonradan geri alınmış olsa da
silinmesin. Yanlış işlem geri alınabilsin, üretim ve denetim izi kalsın." — Bu görüş katı yorumla örtüşüyor; kullanıcı aynı mesajda
öneriyi "koru, kullanıcı tarafından onaylanmış karar diye yazma" dediği için burada **öneri** olarak duruyor.

Gevşek seçenek (uygulanmadı): yalnız **bu işlemde** iptal edilenleri saymak (`iptal_zamani = now()`); o zaman teslimi önceden geri
alınmış, işi iptal edilmiş üretim silinebilir.

Ekranın sınırı: teslimi geri alındıktan sonra iptal fişi ekranda görünmeyebilir; o durumda panel "Evet, Sil" gösterir, sunucu KR158
ile durdurur ve ileti (fiş numarasıyla) toast'ta görünür. Hiçbir kayıt değişmez.

## Dosyalar

- `199-uretim-silme-koruma-uygula.sql` — `public.uretim_hareketli_silme_koru()` + BEFORE DELETE tetikleyicisi
  `a_uretim_hareketli_silme_koru` (ad sırasıyla `uretim_silme_koru`'dan önce). Önkoşul: 12 kurulu. Veriye dokunmaz.
- `199-uretim-silme-koruma-geri-al.sql` — tetikleyici + işlev kaldırılır; 12 korumaları kalır. Veriye dokunmaz.
- İstemci: `src/076-uretim-sil.jsx` (`uretimSilmeEngeli`, `uretimSil` kapısı — 075 onay yolu da buradan geçer), `src/310-uretimkarti.jsx`
  (silme paneli, "Teslimi geri al" iki yerde + "Bu Ara Prosesi Geri Al" onay paneli), `src/100-app.jsx` (yetki: `uretim` › `silme`),
  `src/078-fis-kes.jsx` (`planKaydiHataMetni` KR158 / KR159'u kesmeden gösterir).

## Sınamalar

Sunucu (`test/inceleme/claude-199-sunucu.js`, yerel PostgreSQL, zincir 3369 kopyaları, Yönetici JWT'si): **37 geçti, 0 kaldı**
(`test/inceleme/uretim-silme-199/sunucu.txt`; ilk tur ONCE + P1–P8 = 19, ikinci tur P9–P12 = 18 ek denetim).

| | Senaryo | Sonuç |
|---|---|---|
| ONCE | 199 yok, s4 tamamlanmış | silindi, 2 fiş iptal (korunacak durum) |
| P1 | s1 iş verilmemiş — `uretim_sil`, `uretim_plan_geri_al`, REST DELETE | üçü de siliyor |
| P2 | s2 verilmiş iş — üç yol | üçü de KR159, hiçbir kayıt değişmedi; 196 ile iş iptal → `uretim_plan_geri_al` siliyor |
| P3 | s3 kısmi teslim — üç yol | KR158, fiş iptal EDİLMEDİ, hiçbir kayıt değişmedi |
| P4 | s4 tamamlanmış — üç yol | KR158, hiçbir kayıt değişmedi |
| P5 | s3 + teslim önceden geri alınmış + atamalar yok | KR158 (iptal fiş izi; yukarıdaki yorum) |
| P6 | JWT yok (SQL Editor) | muaf, siliniyor |
| P7 | uygula + geri al | tetikleyici yok, 199 öncesi davranış |
| P8 | eşzamanlı, **iş verme önce**: A atama ekliyor (açık işlem), B `uretim_sil` | B bekliyor; A commit → B KR159, iş ve üretim yerinde |
| P9 | eşzamanlı, **silme önce**: B `uretim_sil` / REST DELETE (açık işlem), A iş veriyor (`alt_yaz`, istemcinin yolu) | A bekliyor; B commit → A FK 23503 ile düşüyor; üretim 0, atama 0, **sahipsiz atama / fiş / stok / cari 0** (bütün veritabanında) |
| P10 | eşzamanlı, **silme önce**: B `uretim_sil` / REST DELETE (açık), A teslim fişi kesiyor (`fis_kes`, s3'teki gerçek teslim fişiyle aynı yük: tüketim + mamul girişi + işçilik) | A bekliyor; B commit → A KR010 ("Üretim silinmiş"); **sahipsiz fiş / stok / cari hareketi 0** |
| P11 | eşzamanlı, **teslim önce**: A `fis_kes` (açık), B `uretim_sil` / REST DELETE / `uretim_plan_geri_al` | B bekliyor; A commit → `uretim_sil` ve `uretim_plan_geri_al` KR010 ("Silme sırasında üretime yeni fiş yazıldı"), REST DELETE KR158; teslim fişi (1), 2 stok + 1 cari hareketi ve üretim yerinde |
| P12 | JWT muafiyeti uygulama isteğinden aşılabilir mi (s4, gerçek `authenticated` / `anon` rolleriyle, `SET LOCAL ROLE`) | aşağıda — 10 durumun hiçbirinde silinmedi; muafiyeti açabilen çağrılabilir işlev yok |

### JWT muafiyeti (P12) — neye dayanıyor, neye dayanmıyor

199'un muafiyeti (`auth.jwt() is null`) 12'deki `uretim_silme_koru`, `uretim_bag_koru` ve `stk_istemci_koru` ile aynı. Ölçülen:

| Oturum (rol · `request.jwt.claims`) | `uretim_sil` | REST DELETE |
|---|---|---|
| `authenticated` · Yönetici | KR158 | KR158 |
| `authenticated` · `{role}` (e-postasız) | 42501 (`stk_yetki`) | 42501 (`b3a_yazma_koru`) |
| `authenticated` · `{}` | 42501 (`stk_yetki`) | KR158 (b3a `role` iddiası olmayınca atlıyor; 199 durduruyor) |
| `anon` · `{role: anon}` | 42501 (işlev izni yok) | 42501 (tablo izni yok) |
| `anon` · claims HİÇ YOK | 42501 (işlev izni yok) | 42501 (tablo izni yok) |

Ayrıca: uygulamanın (`authenticated` / `anon`) çağırabildiği `public` işlevlerinin hiçbiri `set_config('request.…')` çağırmıyor
(0). Dinamik SQL kullanan çağrılabilir beş işlev (`alt_yaz`, `fis_bag_coz`, `site_kayit_onayla_yeni_cari`, `tanim_renk_ad_degistir`,
`uretim_planla`) tablo adını sabit listeden alıyor, değerleri `%I` / `%L` ile tırnaklıyor; `alt_yaz` yalnız `siparis_kalemleri` ve
`uretim_atamalari` yazar (`uretim` değil).

Bu yerel ölçümün DAYANMADIĞI, Supabase'in kendi davranışı olan varsayım (canlıda ayrıca doğrulanmadı): PostgREST
`request.jwt.claims`'i her istekte doğrulanmış belirteçten kurar (yayımlanabilir / anon anahtar da `role` taşıyan bir belirtece
çevrilir), istemci bu ayarı başlıkla değiştiremez ve `pg_catalog` (`set_config`) API'ye açık şemalarda değildir. Varsayım bozulsa
bile claims'siz istek `anon` rolüyle gelir; yukarıdaki son satır `anon`'un üretim silemediğini gösteriyor. `authenticated` rolüyle
claims'siz istek PostgREST'te oluşamaz (rol belirteçteki `role` iddiasından seçilir).

İstemci: `test/birim-uretim-silme.js` 18/18 (kosu.sh'a eklendi). Tam koşu (`test/inceleme/uretim-silme-199/kosu.txt`): tarayıcı
testleri temiz, FARK yok, surum-sirasi 0 kaldı, rc 0. Bilerek değişen: `altin-sapma-silinen-uretim.txt` — tohumdaki 1001 üretimi teslim
alınmış (Kesim tamamlandı, stoğa eklendi, 2 stok + 1 cari hareketi); artık silinmez, panel `data-uretim-sil-engel="teslim"` gösterir,
"Evet, Sil" yok; üretim ve 1001 ölçümü kalır (var olmayan 9999'un sapmadan dışlanması aynı senaryonun ilk ölçümünde sınanmaya devam ediyor).
`senaryo-uretim` / `senaryo-fis-defteri-bayat`: "Geri Al"dan sonra onay "Evet" adımı eklendi, altın değişmedi.
İlk koşuda bulunan hata düzeltildi: 433'ün sürüm geçmişi kaydında `degisen` alanı eksikti, sürüm geçmişi ekranı çöküyordu
(`senaryo-github-yayin` FARK) — eklendi, AYNI.

Derlemeler: `atolye-erp-v1.744.433.html` sha256 `e62d3b3619b8dc71a989c84e840e55b189fdec54a639b175577f19606c70289e`;
`atolye-erp-v1.744.434.html` (370 kodu) sha256 `3eb3a030957341623c4ca113002fdd7f305ab414b6f531ddc00eca2442c17146` — 370'ten farkı yalnız
sürüm metinleri (`fark-370-434.diff`, 18 satır). Bu dalda tarayıcıyla demo firma yolu ayrıca sınanmadı (kural birim testinde).

## Kurulum sırası (kullanıcı onayıyla; şimdi YAPILMADI)

1. 1.744.433 yayınlanır (`surum.json` → 433) ve açık cihazların 433'e geçtiği görülür. İstemci tek başına da çalışır (sunucu
   paketi gerekmez): ekran kuralı + yetki + onay panelleri.
2. Sonra `199-uretim-silme-koruma-uygula.sql` SQL Editor'de. Sırası önemli değil (199 önce kurulursa 370 cihazında silme denemesi
   KR158/KR159 ile durur, ileti "Üretim silme yapılmadı — …" olarak görünür; veri bozulmaz) ama ekranın aynı cevabı önceden vermesi
   için önce istemci önerilir.
3. Geri dönüş: `surum.json` → 1.744.434 (370 kodu). 199 ayrıca geri alınmak istenirse `199-...-geri-al.sql`. 434 açıkken 199
   kuruluysa teslimli üretim silme sunucuda durur (iletiyle) — veri bozulmaz.

## Renk açı dalıyla ilişki ve birleşik aday (BAĞLAYICI)

Renk açı fotoğrafları dalı `claude/renk-aci-foto`: güncel baş `1054b0d`, **aday 1.744.417 / geri dönüş 1.744.418**, taslak PR
https://github.com/mtalay61-coder/atolye/pull/421. Uygulama ve yerel sınama turu bitti; **OKUMA ERİŞİMİ kararı AÇIK** (açı
fotoğraflarını hangi hesapların okuyabileceği; renk dalındaki `test/inceleme/renk-aci-417/OKUMA-ERISIMI-ONERI.md` öneri B'yi
anlatıyor — listede ve pasif olmayan hesap — kullanıcı henüz seçmedi). O dalda da kurulum / yayın yok.

İki dal da main `3d63b45`'ten (main'de `surum.json` → 1.744.370, #420 birleşmesi; sitedeki dosya bu turda ayrıca doğrulanmadı) ve
birbirinden BAĞIMSIZ: 433 renk kodunu, 417 silme korumasını içermez. Bu yüzden:

- İlk birleşen dal kendi aday / geri dönüş çiftiyle yayınlanabilir (ayrı onayla).
- **İkinci birleşen dal**, ilkinin main'deki hâlinin üzerine taşınır ve **iki özelliği birlikte içeren YENİ bir aday** ile **YENİ
  bir geri dönüş** (ilk dalın yayınlanmış kodu) olarak YENİDEN derlenir; bu çiftle tam koşu, iki dalın kendi sınamaları (renk:
  bekleyen yazma / açı fotoğrafı senaryoları; silme: birim + `claude-199-sunucu.js` + sapma senaryosu) ve aday → geri dönüş → aday
  ölçümü yeniden yapılır. 417 / 418 / 433 / 434 bu durumda YAYINLANMAZ (ör. 417'den sonra 433'ü yayınlamak açı fotoğraflarını,
  433'ten sonra 417'yi yayınlamak silme korumasını geri alır).
- Yeni numaralar o gün 167'de ayrılır (bugün ayrılmadı).
