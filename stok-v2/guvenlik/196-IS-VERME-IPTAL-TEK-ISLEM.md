# 196 — İş verme iptali tek sunucu işlemi (aday 1.744.293 + SQL 196) ve sınaması

**Durum:** YEREL aday. Canlıya, `main`'e, yayına ve `surum.json`'a dokunulmadı. Canlı SQL çalıştırılmadı, test kaydı açılmadı,
etkinleştirme yapılmadı. Canlıda silinmiş atamalar geri yazılmadı, geri yazılmaz (geçmiş veri düzeltmesi yok).
**K3 işe dönüş ONAYLI DEĞİL; bu belge üretim kullanımına dönüş önermez.** I3 FARK'ı açık, B2 ve öteki açık sınırlar kapanmadı.
**Dal:** `claude/i3-tek-islem-iptal` (292 dalı `claude/i3-is-verme-iptal` c5cb8c1 üzerine; 292'nin UI düzeltmesi aynen korunur).
**Ölçüm ortamı:** yerel PostgreSQL + R18 + pk247c180 şablonu, zincir S3 / S4 anlık görüntüsü, Chromium (Playwright). "Önce" = 1.744.292
(196 yok), "sonra" = 1.744.293 + 196. Maskeli çıktılar: `test/inceleme/I3-sonuc-196-once-292.txt`, `I3-sonuc-196-sonra-293.txt`,
`I3-sonuc-196-sunucu.txt`.

## 1. Değişiklik

| Parça | Ne | Yer |
|---|---|---|
| Sunucu işlevi | `is_verme_iptal(p jsonb)`: istek kilidi → aynı istek (ilk sonucu döndürür) / farklı içerik KR151 → yetki `stk_yetki(['uretim'],'kaydetme')` → emir `FOR UPDATE` (KR152) → atama var mı (KR153), teslimli mi (KR154), ekrandaki miktar / personel / tamir işareti sunucudakiyle aynı mı (KR155) → adım `verildiMi=false` + JSON atama çıkarma + tamir sonu tamamlanma → atama silme → emir güncelleme → `uis_istek` kaydı (kullanıcı = JWT e-postası). Hepsi TEK işlemde; herhangi biri düşerse hiçbiri yazılmaz. | `stok-v2/guvenlik/196-is-verme-iptal-uygula.sql` |
| İstek defteri | `uis_istek` (istek, işlem, özet, üretim, atama, kullanıcı, sonuç, zaman); RLS açık, doğrudan erişim kapalı. | aynı |
| İptal edilmiş atama koruması | `uis_iptal_atama_koru` (BEFORE INSERT `uretim_atamalari`): 196 ile iptal edilmiş kimlik yeniden EKLENEMEZ → **KR156**. Var olan satırın güncellenmesi ve yeni kimlikle iş verme serbest. | aynı |
| İstemci | Bulut açıkken "İş vermeyi iptal et" yalnız `rpc/is_verme_iptal` ile; iyimser ekran güncellemesi yok — ekran sunucunun döndürdüğü / okunan hâlden kurulur. Yanıt belirsizse AYNI istek kimliğiyle bir kez yeniden gönderir, sonra sunucudan okur (tamam / yapılmadı / bilinmiyor + sonradan izleme). Paket yoksa durur, eski iki istekli yola DÖNMEZ. | `src/081`, `src/100`, `src/030` (atomik RPC listesi), `src/015` |
| 292'den korunan | Ayrı düğmeler, onay paneli, emir başına kilit + sakin süre, günlük, sonradan izleme. | 310, 081, 100 |

## 2. Kapanışta istenen beş nokta

### 2.1 N6T — bayat cihazın teslimi

- B'nin ekranı bayat tutuldu (değişiklik yoklaması askıda); A iş vermeyi iptal etti; B **gerçekten** iptal edilmiş atamayla teslim
  gönderdi: `21:54:09.539` ve `.551` iki `POST rpc/fis_kes` (A'nın iptali `21:54:08.996`). Ret iletisi atama kimliğini adıyla söylüyor
  (`Teslim alınacak iş sunucuda yok (atama ATAMA-…) … Hiçbir şey kaydedilmedi.`) — gövdede bayat atama vardı.
- Reddeden kural **KR030 (B4 `b4_teslim_denetle`)**, KR156 değil: `fis_kes` atamayı eklemeden önce B4 denetimi atamanın sunucuda olmadığını
  görüp tüm işlemi geri çeviriyor. Aynı ret 292'de (196 yok) de oluyor (§3) — yani bu yoldaki sıfır artış 196'ya değil B4'e bağlı.
  KR156 ikinci kat: fiş defteri dışından (ör. `alt_yaz`) gelen ekleme T10'da KR156 ile reddedildi.
- Retten sonra (10 sn ve 70 sn): **yeni fiş 0** (ÜRT fişleri önce ve sonra aynı: 1 geçerli (tutar 20) + 1 iptal), **mamul girişi 0 ve
  tüketim 0** (stok toplamı Σ 21 → 21), **işçilik 0** (Σ 20 → 20), açık rezervasyon 0 → 0. Atama geri gelmedi, adım "verilmedi".
- Her iki ekranda: iptal düğmesi 0, teslim formu 0 (iş görünmüyor).
- Sınır: KR030 ön koşulu B4'tür; canlıda B4'ün kurulu olduğu 41 numaralı sorguyla doğrulanmıştı (27 Kasım), bu iş için yeniden
  doğrulanmadı. B4 yoksa bayat `fis_kes` atamayı ekleyecek, KR156 onu tetikleyiciyle reddedecek, tüm `fis_kes` işlemi geri dönecekti —
  bu bileşim (B4'süz + 196) yerelde AYRICA ölçülmedi.

### 2.2 N3 / N5A — yanıt kaybı ve tarayıcı kapanışı

| | N3 yanıt kaybı | N5A tarayıcı kapandı (yanıt yolda) |
|---|---|---|
| Sunucuda iptal | 1 (istek defteri 1, arşivde atama silmesi 1) | 1 (istek defteri 1, arşivde atama silmesi 1) |
| İkinci iptal | YOK — aynı istek kimliğiyle yeniden gönderildi, sunucu ilk sonucu döndürdü | YOK — kapanışta istek yoktu, açılışta yeniden gönderim yok |
| Yeniden açılan / güncellenen ekran | iptal düğmesi 0 · teslim formu 0 | 75 sn sonra: iptal düğmesi 0 · teslim formu 0 |
| Ekran = sunucu | evet (kalan 2, ustada 0, adım verilmedi) | evet (kalan 2, ustada 0, adım verilmedi) |
| Uygulama günlüğü | "İş verme iptal edildi … (yeniden gönderim: sunucu ilk sonucu döndürdü)" | **BOŞ** (tarayıcı yanıttan önce kapandı) |
| Sunucu izi | `uis_istek` | `uis_istek`: kullanıcı `ali@atolye.local`, zaman `22:01:40` UTC, atama `ATAMA-…` (kısmi), üretim, miktar 2 |

N5A'da uygulama günlüğü eksik; iz sunucu defterinde duruyor ve olağan geri dönüş (§4) bu defteri SİLMEZ.

### 2.3 Yetki — açık davranış değişikliği

**Davranış değişikliği:** 293 + 196 ile iş verme iptali yalnız **Yönetici** ya da **Üretim modülünde "kaydetme"** yetkisi olanlarca yapılabilir.
- **Yetki KAYBEDENLER:** Üretim kaydetmesi OLMAYIP fişler, stok veya cari modülünden birinde kaydetme yetkisi olan kullanıcılar. Eski yolda
  (≤ 292) bunlar iptali tam yapabiliyordu (PATCH `b3a_yazma_koru`, atama silme `alt_yaz` → `stk_yetki` fişler/stok/cari kaydetmeyi kabul eder).
- **Yarım yerine temiz ret:** yalnız başka bir modülde yazma yetkisi olanlar — eskide emir yazılıp atama silmesi reddediliyordu (YARIM KAYIT),
  yenide hiçbir şey yazılmaz.
- Etkilenmeyenler: Yönetici / üretim kaydetmesi olanlar (izinli kalır) ve hiçbir yazma yetkisi olmayanlar (yine reddedilir). Giriş kapalıysa
  herkes izinli, kimse etkilenmez.
- Canlıda kimin hangi sınıfta olduğu: `196-yetki-etkisi-salt-okur.sql` (yalnız SELECT; sonuç kullanıcı adı içerir, depoya konmaz;
  çalıştırılmadı). Yerelde: Ayşe → YETKİ KAYBEDER, Ali → ETKİLENMEZ (izinli).
- **Düğme yetkiye göre gizlenmez** (310): Üretim sekmesini açabilen herkes görür. Yetkisiz basış sunucuda reddedilir:
  - N9 (ekran): Ayşe (stok kaydetme + üretim görüntüleme) iptale bastı → `rpc/is_verme_iptal` gitti, ileti
    "⚠ İş verme iptali yapılmadı — Bu işlem için yetkiniz yok … Hiçbir kayıt değişmedi."; önce / sonra sunucu AYNI (sürüm 3 → 3, atamalar,
    adım, kalan 0, ustada 2, stok Σ 21, işçilik Σ 20, açık rez 0, ÜRT fişi 1/0).
  - T4 (sunucu): üretim yetkisiz → 42501, hiçbir şey değişmedi.
  - Not: N9 günlüğünde `kod` boş (42501 sayısal kodu günlüğe geçmiyor), ileti "bu işlem (gereken: …)" diye yinelemeli. Yalnız metin; bu
    turda değiştirilmedi ("yeni değişiklik yok").

- **Yeniden gönderimde de yetki (8 Aralık, inceleme #408):** önceki hâl önceki sonucu yetki denetiminden ÖNCE döndürüyordu — yetkisi
  kaldırılmış kullanıcı, başka yetkili kullanıcı ve tanımsız hesap aynı istek kimliğiyle önceki sonucu okuyabiliyordu (T11 önce: 3 KALDI).
  Şimdi yetki HER çağrıda önce; önceki sonuç yalnız isteği gönderen kullanıcıya döner (başkasına KR157). Ayrıntı `197` §5.

### 2.4 Geri dönüş

- **Olağan geri dönüş = `196-is-verme-iptal-geri-al.sql`:** yalnız işlevi (`is_verme_iptal`, `uis_adim_atamalari`) kaldırır. **KR156 tetikleyicisi
  ve `uis_istek` defteri KALIR.** Sıra: önce istemci geri dönüşe, sonra bu dosya. (8 Aralık: geri dönüş istemcisi 292 değil **1.744.294 = 283 kodu**; 292 hiç yayınlanmadı, terk — `197-I3-196-INCELEME-GECIS.md` §4.)
  - T9: geri almadan sonra işlev yok, defter ve tetikleyici var, veri yerinde; bayat teslim yazması yine KR156; 292 yolu (yeni iş verme +
    `alt_yaz` ile silme) engellenmedi.
  - 292'nin kendi iptal ettiği atamalar deftere girmez → onlar için koruma yok (292'deki bayat cihaz riski sürer).
- **`196-is-verme-iptal-koruma-kaldir.sql` olağan geri dönüş ADIMI DEĞİLDİR** — ayrı karar. Riski (T9'da ölçüldü): iptal edilmiş atama bayat
  cihazın fiş defteri DIŞI yazmasıyla (`alt_yaz`) teslimli olarak geri yazılıyor, adım "verilmedi" kalıyor (kayık). Fiş defteri yolundaki
  bayat teslimi bugün B4 (KR030) reddediyor — 292'de de (N6T, §3); o yolda mamul / tüketim / işçilik riski B4'ün kurulu kalmasına bağlı.
  (Dosya başlığındaki risk metni bu ölçümle düzeltildi: ilk yazımda "fiş defteri yolunda mamul / tüketim / işçilik de yazılır" deniyordu,
  B4 kuruluyken bu ölçülmedi, yanlıştı.) Sunucu izi (N5A gibi günlüğe düşmeyen iptallerin TEK izi) kaybolur. Dosya, silmeden önce defter dökümünü yazar.

### 2.5 Kalan iş ve planlama ihtiyacı — iptal öncesi / sonrası

Ölçüm sunucu verisinden (ekran değerinden değil): **kalan** = emir miktarı − iş verilmiş (tamir hariç) = yeniden dağıtılacak iş;
**ustada** = verilmiş ama teslim alınmamış; **açık rez** = hammadde rezervasyonu (planlamanın rezervasyon tarafı). Planlama ekranındaki sayı
bu turda ayrıca okunmadı.

| Senaryo (293 + 196) | Kalan önce → sonra | Ustada önce → sonra | Açık rez | Stok Σ | İşçilik Σ | ÜRT fişi |
|---|---|---|---|---|---|---|
| N1 bilinçli iptal | 0 → **2** | 2 → **0** | 0 → 0 | 21 → 21 | 20 → 20 | aynı |
| N2 kalıcı ret | 0 → 0 | 2 → 2 | 0 → 0 | 21 → 21 | 20 → 20 | aynı |
| N3 yanıt kaybı | 0 → **2** | 2 → **0** | 0 → 0 | 21 → 21 | 20 → 20 | aynı |
| N4 bağlantı koptu | 0 → 0 | 2 → 2 | 0 → 0 | 21 → 21 | 20 → 20 | aynı |
| N5A kapandı, işlendi | 0 → **2** | 2 → **0** | 0 → 0 | 21 → 21 | 20 → 20 | aynı |
| N5D kapandı, ulaşmadı | 0 → 0 | 2 → 2 | 0 → 0 | 21 → 21 | 20 → 20 | aynı |
| N6T bayat teslim | 0 → **2** | 2 → **0** | 0 → 0 | 21 → 21 | 20 → 20 | aynı (yeni 0) |
| N6I iki cihaz iptal | 0 → **2** | 2 → **0** | 0 → 0 | 21 → 21 | 20 → 20 | aynı |
| N7 tamir iptali | 0 → 0 (tamir kalanı saymaz) | 1 → **0**, emir Tamamlandı | 0 → 0 | 23 → 23 | 30 → 30 | aynı |
| N8A / N8B çevrimdışı | 0 → 0 | 2 → 2 | 0 → 0 | 21 → 21 | 20 → 20 | aynı |
| N9 yetkisiz | 0 → 0 | 2 → 2 | 0 → 0 | 21 → 21 | 20 → 20 | aynı |
| N1, 196 YOK | 0 → 0 | 2 → 2 | 0 → 0 | 21 → 21 | 20 → 20 | aynı — "paket kurulu değil … hiçbir şey yazılmadı" |

İptal stok, cari, işçilik ve rezervasyon yazmaz (yalnız atama + adım + emir). Önceki kısmi teslimde düşülmüş malzeme iptalle geri DÖNMEZ (292
onay panelinde yazıyor); bu senaryolarda teslim önce geri alındığı için ölçülen stok / işçilik değişmedi.

## 3. Önce (292, 196 yok) / sonra (293 + 196) — ekran

Aynı betik, aynı anlık görüntü, aynı sıra; 292 iki istekle (PATCH `uretim` → `rpc/alt_yaz` atama silme) iptal eder. "Tutarlı" = atama ile
adımın "verildi" işareti birbirini tutuyor. Değerler sunucudan: kalan / ustada (önce → sonra; önce her senaryoda 0 / 2, N7'de 0 / 1).

| Senaryo | 292 (önce) | 293 + 196 (sonra) |
|---|---|---|
| N1 bilinçli iptal | tutarlı · kalan 0 → 2 · ustada 2 → 0 · iki istek | tutarlı · aynı sayılar · tek istek |
| N2 kalıcı ret (KR999) | **YARIM:** emir "verilmedi" yazıldı, atama sunucuda kaldı (kalan 0, ustada 2, adım verilmedi = KAYIK); ileti "YARIM kaldı", kayıt incelemede; 75 sn sonra aynı | **hiçbir şey değişmedi**, tutarlı; ileti "yapılmadı … Hiçbir kayıt değişmedi" |
| N3 yanıt kaybı | tutarlı, tek silme (atama silmesi tekrarı zararsız) | tutarlı; aynı istek kimliğiyle yeniden gönderim, sunucu ilk sonucu döndürdü; defter 1 |
| N4 bağlantı koptu | **YARIM:** emir yazıldı, atama silmesi ulaşmadı → 75 sn'de KAYIK; ekran "iptal düğmesi 0 · teslim formu 0" (ekran ≠ sunucu: sunucuda atama ustada 2); bekleyen kayıt `alt_yaz`'ı bağlantı gelince yeniden gönderdi (son durum ayrıca ölçülmedi) | **hiçbir şey değişmedi**, tutarlı; ileti "sonuç BİLİNMİYOR … yarım kalmaz" |
| N5A kapandı, işlendi | tutarlı; uygulama günlüğü boş, sunucu defteri yok (iz yalnız `silinen_arsiv`) | tutarlı; uygulama günlüğü boş, **`uis_istek` izi var** (kullanıcı, zaman, atama) |
| N5D kapandı, ulaşmadı | kapanışta YARIM (emir yazılmış, atama duruyor); **yeniden açılınca bekleyen kayıt iptali sessizce tamamladı** — kullanıcı "Evet"in sonucunu görmeden, günlük boş | **hiçbir şey değişmedi**, açılışta yeniden gönderim yok, tutarlı |
| N6T bayat teslim | B'nin `fis_kes`'i KR030 ile reddedildi; yeni fiş / stok / işçilik 0; atama geri gelmedi | aynı (KR030); ek olarak KR156 ikinci kat |
| N6I iki cihaz iptal | B sürüm çakışması → "yazılamadı", bekleyen kayıt sonra "sonradan tamamlandı" (tek silme) | B KR153 "zaten yok — hiçbir kayıt değişmedi"; tek iptal |
| N7 tamir iptali | emir Tamamlandı, stoğa, stok / işçilik aynı | aynı |
| N8A / N8B çevrimdışı | kilit, istek yok, değişiklik yok; N8B'de panel açık kalıyor | aynı |
| N9 Ayşe (stok kaydetme, üretim kaydetme YOK) | **iptal TAM YAPILDI** (kalan 0 → 2, ustada 2 → 0) | **reddedildi, hiçbir şey değişmedi** — §2.3 davranış değişikliği |
| (196 yok + 293, N1) | — | iptal yapılmadı, hiçbir şey yazılmadı, açık ileti |

Bütün senaryolarda stok Σ, işçilik Σ, açık rezervasyon ve ÜRT fişleri iki sürümde de değişmedi.

## 4. Sunucu takımı (`test/inceleme/claude-196-sunucu.js`) — 35 / 0

T1 tek işlem (atama + adım birlikte, kalan +2 / ustada −2, öteki tablolar aynı, defter 1) · T2 aynı istek ilk sonucu döndürür / farklı içerik KR151 /
yeni istek KR153 · T3 KR154 teslimli, KR153 yok, KR155 bayat miktar / personel, KR152 başka emir, istek kimliksiz 22023 · T4 yetkisiz 42501, sürüm
kapısı AT001 (atama silmesi de geri), Yönetici defterde kullanıcıyla · T5 emir ya da atama aşamasında ret → hiçbiri yazılmaz, defter boş,
aynı kimlikle yeniden gönderim işlenir · T6 iki cihaz aynı iş (ikincisi bekler, KR153, tek iptal), aynı istek eşzamanlı (tek işlem), bayat
PATCH sürüm koşulunda 0 satır · T7 tamir iptali emri tamamlar, teslimsiz atama varken tamamlamaz, tamir işareti uyuşmazsa KR155 · T8 JSON
atama · T10 önce (196 yok) iptal edilen atama `alt_yaz` ile teslimli GERİ YAZILDI; sonra KR156, güncelleme ve yeni kimlik serbest · T9 olağan
geri alma (§2.4) + koruma kaldırma riski + yeniden kurulum.

## 5. Regresyon

| Koşu | Sonuç |
|---|---|
| Sunucu takımı 196 (son SQL, T9 yeniden yazımından sonra) | 35 geçti / 0 kaldı |
| Birim `birim-is-verme-iptal` | temiz |
| `./yap.sh` 1.744.293 | tüm denetimler temiz, derleme OK; HTML sha256 `0b4f4f3f68808c498acebda0ba7b7fa1efe43ae3961f2f8ca13044aba38a091e` (yalnız dalda) — `yap.sh`'ın sildiği eski sürüm HTML'leri geri yüklendi |
| `./test/kosu.sh` 1.744.293 (KOSU_IS=6) | 280 senaryo AYNI, 0 sapma; birim testleri temiz (292 ile aynı: 280 AYNI) |
| Ekran 293 + 196 | N1–N9 (§2, §3) |
| Ekran 293, 196 yok | N1: hiçbir şey yazılmadı |
| Ekran 292 (karşılaştırma) | N1–N9 (§3) |

Son kod / SQL ile: §2 metin düzeltmesi yalnız SQL YORUMLARINDA (koruma-kaldır, geri-al başlıkları); çalışan SQL ve `src/` bu ölçümlerden sonra
değişmedi.

## 6. Sınırlar (açık)

- Canlıda hiçbir şey kurulmadı, ölçülmedi; B2 açık; K3 işe dönüş onaylı değil; I3 FARK açık.
- KR030'un canlıda B4'e bağlı olduğu bu iş için yeniden doğrulanmadı; B4'süz + 196 bileşimi yerelde ölçülmedi.
- N4 (bağlantı koptu, sonuç bilinmiyor): çevrimdışı olduğu için günlük boş; ekranda "sonuç BİLİNMİYOR … yarım kalmaz".
- N8B: bağlantı gelince onay paneli açık kalıyor (istek gitmedi, kilit kalktı); kullanıcı yeniden "Evet"e basarsa iptal o an yapılır.
- Test sayfası çevrimdışı kilidi `__cevrimdisiSerbest` ile kapatıyordu; N8 bunu ezerek gerçek kilidi ölçtü — tam uygulama HTML'inde
  ayrıca açılmadı.
- 292 yolunun iptal ettiği atamalar 196 korumasının dışında.
- Yetkisiz ret iletisi metni ve günlük `kod` alanı (§2.3 not).
