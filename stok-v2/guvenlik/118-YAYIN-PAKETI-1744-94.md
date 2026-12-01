# 118 · Yayın paketi 1.744.94 (1 Aralık) — ONAY BEKLİYOR

**Durum:** hazır, YAYINLANMADI. Main birleştirmesi, `surum.json` değişikliği ve yayın kullanıcının ayrı onayını bekler.
Canlıda bugün: istemci **1.744.90** (`surum.json` 1.744.90, main `40001ef`), sunucu **Paket R sürüm 15** (1 Aralık kuruldu, 112 doğrulandı).

| | |
|---|---|
| Yayın dalı | `claude/yayin-1744-94` (taban main `40001ef`; `claude/uretim-cikan` + bu paket) |
| Aday | `atolye-erp-v1.744.94.html` · SHA-256 `5a2e3f74f9c52fc78be6e8748f3f78e0dd2d9d55779fdb7c7c353fe8b8021751` |
| Geri dönüş | `atolye-erp-v1.744.95.html` · SHA-256 `9ff654673856131925c88d666fb89c58fbf0e8f1b2ce110a13b6b9417040be40` (= 1.744.90 kodu, yalnız sürüm sabitleri) |
| Yayındaki | `atolye-erp-v1.744.90.html` · SHA-256 `315e340f04fcac27bd0428c1e9f31c2d770342ab8aa55bd06f843761249cd6a9` |
| Sunucu önkoşulu | Paket R sürüm 15 — **canlıda kurulu**; bu yayın sunucuya hiçbir şey kurmaz |

## 1. Main'e girecek değişiklikler

Dal main'in üzerine doğrusal (main'de dal dışı commit yok; çakışma yok). Commitler:

| Commit | İçerik |
|---|---|
| `a876ca8` | **1.744.92** — üretim kartı Çıkan: hareket üretim kimliği + proses fiş ailesiyle (`uretimFisAdi`) eşleşir; iptal satır sayılmaz; iade net; mamul girişi / işçilik dışarıda. Canlı bulgu: 10001 Kesim tüketimi doğru yazılmıştı, kart "ÇIKAN 0 · 2 eksik" diyordu. |
| `8ee6710`, `0affb53` | 1.744.92 derleme + sınama sonuçları; `ekran-uretim-cikan` Paket R sürüm 12 beklentisi |
| `78f672c` | **1.744.94** — (a) üretim açılışında reçete ↔ renk kapısı (`055 uretimReceteRenkEksigi`; 300 elle açılış, 078 planlama, 084 hurda telafi); (c) üretim adımları tüketimle aynı **kimlik esaslı** renk eşleşmesiyle (`080 uretimProsesAdimlari`). Canlı olay: silinen 10001 rengine uyan reçete satırı yokken açılıp tek "Üretim" adımı almış, teslimler hammaddesiz yalnız mamul yazmıştı. |
| `5e9e970` | `senaryo-toplu-planlama`: senaryonun kendi tohumunda Bot reçetesine Kahve satırı (kapının beklenen etkisi; **altın değişmedi**); `birim-uretim-adim-kimlik` takıma eklendi |
| `5def9d0`, `75111af` | 1.744.94 derleme + sınama sonuçları; `ekran-uretim-cikan` R14 beklentisi |
| `f17cf8b` | Yayın dalı: **1.744.95 geri dönüş HTML'i eklendi**; yayınlanmayacak ara sürüm **1.744.92 HTML'i çıkarıldı** |
| (bu commit) | `DEVAM-NOTU.md` (1.744.94, AÇIK-5, AÇIK-6) + bu rapor |

Dosya düzeyinde: `src/` 8 dosya (015, 055, 078, 080, 084, 300, 310 + satır haritası), `atolye-erp-v1.744.94.html` ve
`atolye-erp-v1.744.95.html` (yeni), `test/` (yeni birim + ekran sınamaları, `senaryo-toplu-planlama` tohumu, `kosu.sh` birim listesi,
sınama sonuç kayıtları), `DEVAM-NOTU.md`, bu rapor. Eski sürüm HTML'leri (1.744.48 / 83 / 85 / 87 / 89 / 90) olduğu gibi kalır.
**`surum.json` bu birleştirmede DEĞİŞMEZ** (1.744.90) — birleştirme tek başına kullanıcıya hiçbir şey değiştirmez; geçiş ayrı adım (§5).

`SURUM_NOTU` (1.744.94): "Reçetesi olan üründe seçilen renge bağlı reçete satırı yoksa üretim açılmıyor, eksik bağlantı gösteriliyor;
üretim adımları tüketimle aynı kimlik esaslı renk eşleşmesiyle kuruluyor; üretim kartında Çıkan sütunu sunucu fişli teslimlerde doğru"

## 2. Paket R sürüm 15 uyumu

| Kural (sunucu) | 1.744.94 davranışı |
|---|---|
| KR097 işaretsiz / bağsız üretim fişi | 1.744.94 teslim fişine `receteTuketimi: true` ve `uretimId` koyar (1.744.69+ kuşağı) → kural geçer. |
| KR095 ürün düzeyi renk açığı | (a) kapısı aynı durumu üretim **açılışında** yakalar: teslime kadar gelmez. |
| KR094 adım düzeyi renk açığı / KR096 beden kapsamı | İstemci tüketimi reçeteden, kimlikle hesaplar; sunucu aynı kimlik kuralıyla denetler (rct_mamul_renk_uygun / rct_teslim_bedeni). |
| Sürüm kapısı (`min_istemci_surum`) | Canlıda BOŞ; bu yayın kapıya dokunmaz. Eski istemci (≤ 1.744.68) üretim teslimi R15'te KR097 ile durur — sürümden bağımsız. |

Sınama (PG, şablon `b12_vosyr15` = S + Y + R15; `claude/paket-r-s15` `sonuc-s15`, kaynak bu dalın kodu):

| 1.744.94 ekran sınaması (R15) | Sonuç |
|---|---|
| üretim kartı Çıkan + reçete açığı | 14 / 14 |
| üretim açılış kapısı | 4 / 4 (yayındaki 1.744.90 kodu: 1 geçti · 3 kaldı — canlı olayın kopyası) |
| reçete zinciri | 12 / 12 |
| emir kimlik zinciri | 8 / 8 |
| teslim × beden | 5 / 5 |
| kısmi teslim | 8 / 8 |
| ürün kartı | 11 / 11 |

Ayrıca R15 sunucu takımları: r-isaretsiz 32/32, r-kismi-32 24/24, r-beden-kapsam 14/14, r-recete-acik 24/24, r-yerine 28/28,
r-teslim-beden 64/64, r-sunucu 149/149, y 38/38, s 30/30, surum-kapisi 10/10, r-api 29/29 + 67/67; LF / CRLF dört sıra; 9 → 15,
14 → 15 yükseltme; 15 → 11 geri iniş birebir.

**Canlı doğrulama (1.744.90 + R15, kullanıcı, 1 Aralık; `claude/paket-r-recete` 114):** teslim + geri alma stok, bölüm tahakkuku
(10002) ve fasoncu cari (10003, Alacak 50 TRY) yollarında koddan yazılan beklentiyle birebir; geri almada fiş / stok satırı / cari
satırı iptal izli. 1.744.94 bu yolların kodunu (079 teslim, 079-fisgerial geri alma, 015 işçilik) **değiştirmiyor** — değişen yalnız
açılış kapısı, adım kurulumu ve kartın Çıkan gösterimi.

## 3. Test sonuçları (yayın dalı)

| Sınama | Sonuç |
|---|---|
| `./yap.sh` (yayın dalında yeniden) | bütün denetimler TEMİZ · ölü kod TEMİZ · derleme OK · **HTML SHA-256 aynı** (`5a2e3f74…021751`) |
| `./test/kosu.sh` (yayın dalı `f17cf8b` kodu, KOSU_IS=4, 1 Aralık) | **275 senaryo · 275 AYNI · 0 FARKLI · 0 HATALI · 0 diğer; birim ✗ yok; çıkış 0** |
| `kosu.sh` (dal `claude/uretim-cikan`, 1.744.94 ilk koşu) | 275 senaryo · 275 AYNI · 0 FARKLI · 0 HATALI · 0 diğer; birim ✗ yok |
| `birim-uretim-adim-kimlik` | 21 / 21 (renk adı değişikliği, aynı adlı farklı kimlik, eşleşmeyen renk, reçetesiz ürün, hammaddesiz ek proses; stok v2 açık / kapalı) |
| `ekran-uretim-cikan` | 1.744.92 × R11 13/13, × R12 13/13 · 1.744.94 × R12 / R13 / R14 14/14 · × R15 14/14 (1.744.90: 6/12 KALDI) |
| 1.744.95 `kosu.sh` (`claude/geri-donus-1744-95` `3e9d629`) | 275 senaryo · 275 AYNI · 0 FARKLI · 0 HATALI · 0 diğer; birim ✗ yok · 0000 okutma 4/4 |

### 3a. Yayın dalında kosu.sh

275 senaryo · **275 AYNI** · 0 FARKLI · 0 HATALI · 0 diğer · birim / sürüm / sunucu birim testlerinde ✗ yok · çıkış kodu 0.
Kayıt: `test/inceleme/kosu-yayin-1.744.94/kosu.log`. Altın dosyalarına bu turda dokunulmadı.

## 4. Canlı etki (salt okur ölçümler, `claude/paket-r-recete` 100 / 107 / 109 / 110)

- Açılış kapısı: canlıdaki **3 reçeteli ürünün 8 ürün–renk çiftinin hepsinde** rengine uyan satır var → bugün açılışı duracak ürün–renk
  **yok**; renkli varyantı olmayan reçeteli ürün 0. Reçetesiz ürünler kapıdan etkilenmez.
- Açık üretimler: kapı yalnız **yeni** üretim açılışında çalışır; açık üretimlerin teslim yolu değişmez (100: geçerli aday 0).
- Sunucu: R15 zaten canlıda; yayın sunucuya dokunmaz.
- Açık deneme kayıtları (10001 / 10002 / 10003, Deneme Fason, "Fasoncu1") yayından etkilenmez; kullanıcı kararıyla silinmedi.

## 5. Yayın adımları (her biri kullanıcı onayıyla)

1. **Main birleştirmesi:** `claude/yayin-1744-94` → main (PR). `surum.json` değişmez; kullanıcıya etkisi yok.
   Doğrulama: main'de iki HTML'in SHA-256'sı yukarıdaki değerler; `surum.json` hâlâ 1.744.90.
2. **Geçiş:** main'de tek commit, `surum.json`:
   ```json
   {"surum": "1.744.94", "url": "atolye-erp-v1.744.94.html", "not": "Reçetesi olan üründe seçilen renge bağlı reçete satırı yoksa üretim açılmıyor, eksik bağlantı gösteriliyor; üretim adımları tüketimle aynı kimlik esaslı renk eşleşmesiyle kuruluyor; üretim kartında Çıkan sütunu sunucu fişli teslimlerde doğru"}
   ```
   GitHub Pages 1–2 dakikada yayına alır; uygulama açılışta / 10 dk'dan uzun arka plandan dönünce geçer, çalışırken şerit gösterir.
3. **Yayın sonrası doğrulama (kullanıcı, cihazda):** sürüm 1.744.94 görünüyor; (a) reçetesi rengine uymayan bir ürün–renk için üretim
   açma ekranında uyarı ve "Oluştur" pasif (deneme ürününde, kaydetmeden); (b) 10002 / 10003 kartında Kesim Çıkan değeri iptal
   teslimleri saymıyor (0); (c) isteğe bağlı salt okur 110: yayından sonra işaretsiz ÜRT 0.

## 6. Geri dönüş: 1.744.95

**Ne zaman:** 1.744.94'te üretim açılışı ya da kartı beklenmedik biçimde engelliyorsa / yanlış gösteriyorsa.

1. main'de tek commit, `surum.json`:
   ```json
   {"surum": "1.744.95", "url": "atolye-erp-v1.744.95.html", "not": "Önceki sağlam sürüme (1.744.90) dönüş — işlev aynı, yalnız sürüm numarası yüksek"}
   ```
   HTML main'de **zaten hazır** (§1, `f17cf8b`) → geri dönüş yalnız bu dosya değişikliğidir; yeni derleme yok.
2. 1.744.95 > 1.744.94 olduğu için cihazlar kendiliğinden geçer (uygulama düşük numaraya dönmez — geri dönüşün daha büyük numara
   olması bu yüzden).
3. **Etki:** 1.744.90 davranışına döner — açılış kapısı ve kimlikli adım kurulumu kalkar, kartın Çıkan sütunu eski hâline döner
   (sunucu fişli teslimde 0 gösterebilir; veri doğru). Veri dönüşümü yok; 1.744.94'ün yazdığı kayıtlar 1.744.90 biçimindedir.
4. **R15 ile uyum:** 1.744.90 kodu R15 ile **canlıda** sınandı (114: teslim + geri alma, stok / tahakkuk / cari). Sunucu geri alınmaz.
   R15 ekran sınamalarında 1.744.95: reçete zinciri 12/12, emir kimlik 8/8, teslim × beden 5/5, kısmi teslim 8/8, ürün kartı 11/11;
   üretim kartı 9/14 ve açılış kapısı 1/4 **beklenen geri dönüş farkı** (1.744.92 / 1.744.94 özelliklerini içermez).
5. Sunucu ayrıca geri alınacaksa (ayrı karar, ayrı onay): R11 kurulum dosyası (`5de7526`, SHA-256 `92857e1a62b947630c1356a3b388e7f3b7b3701a3a4712856f21b7eb6f061f9d`) — 1.744.95 R11 ile de
   uyumlu (yayındaki kod R11 üzerinde çalışıyordu).

## 7. Açık kalanlar (bu yayının kapsamı dışında)

- **AÇIK-5** geri alma kalıntı alanları (`sonuc`, `fisNo`, üretim `aşama`) — istemci düzeltmesi, ayrı onay.
- **AÇIK-6** Tedarikçi tipindeki fasoncular üretim kartı iş verme listesinde yok — mevcut cari tipleri DEĞİŞTİRİLMEZ; seçenekler ayrı.
- AÇIK-3 (tamir seçimi, eski kalan iş, durdurma kipi), ürün kartı 5a sınama sertleştirmesi, K1, `recete-genis`, SF-261130001.
- Deneme kayıtlarının temizliği (kullanıcı kararı, şimdilik silinmez).

## 8. Uygulama günlüğü

- **1 Aralık · main birleştirmesi (kullanıcı onayı):** birleştirme öncesi yayın dalında (`050d85f`) iki HTML'in SHA-256'sı rapordakiyle aynı.
  PR [mtalay61-coder/atolye#375](https://github.com/mtalay61-coder/atolye/pull/375) (32 dosya, `surum.json` yok) merge commit ile birleşti → main
  **`7ddf17d0043ce9cf66bf654c44d48cb74f7db122`**. Main'de `atolye-erp-v1.744.94.html` `5a2e3f74f9c52fc78be6e8748f3f78e0dd2d9d55779fdb7c7c353fe8b8021751`
  ve `atolye-erp-v1.744.95.html` `9ff654673856131925c88d666fb89c58fbf0e8f1b2ce110a13b6b9417040be40` — aynı; `surum.json` 40001ef ile birebir
  (1.744.90). GitHub Pages "pages build and deployment" koşu 46745930319: build / report-build-status / deploy **success** (21:11 UTC).
  Siteden indirilen dosyalar: iki HTML de 200 ve aynı SHA-256; `surum.json` 1.744.90. Kullanıcılar 1.744.90'da. Canlı veritabanına dokunulmadı.
  Sıradaki: `surum.json` → 1.744.94 (ayrı onay).
- **1 Aralık · geçiş (kullanıcı onayı, yalnız surum.json):** PR [mtalay61-coder/atolye#376](https://github.com/mtalay61-coder/atolye/pull/376)
  (1 dosya: `surum.json`) → main **`224bc488593da78dc9884b38ea0bb3bdeacd849e`**. `surum.json` = `{"surum": "1.744.94", "url": "atolye-erp-v1.744.94.html", …}`
  (not = `SURUM_NOTU`). Pages koşu 46746612377: build / report-build-status / deploy **success** (21:15 UTC). Siteden: `surum.json` 1.744.94;
  hedef `atolye-erp-v1.744.94.html` HTTP 200, SHA-256 `5a2e3f74f9c52fc78be6e8748f3f78e0dd2d9d55779fdb7c7c353fe8b8021751` (rapordakiyle aynı).
  Canlı veritabanına dokunulmadı. Cihaz kontrolleri kullanıcıda (sürüm, açılış uyarısı, Çıkan). Geri dönüş 1.744.95 hazır, ayrı onay.
- **Cihaz kontrolü 2 (kullanıcı ekranı, 00:21):** kullanıcı Deneme Ürün'e sonradan **1047 - BEJ NAPA** rengini ekledi → reçete onay imzası
  (055 `receteImzasi`: reçete satırları + **varyant renk|beden kümesi** + ek prosesler) değişti → mevcut reçete onay kapısı (v1.634)
  "reçete onaydan sonra değişti — üretim için reçeteyi yeniden onaylayın", Oluştur pasif. Bu 1.744.90'da da aynı (1.744.94 değişikliği değil);
  300'de kapı sırası: önce onay, sonra 1.744.94 renk kapısı → renk kapısının iletisi onay bekleyen üründe GÖRÜNMEZ (beklenen, tasarım).
  Beklenmedik sonuç değil; geri dönüş gerekmez. Renk kapısını görmek için reçetenin yeniden onaylanması gerekir (kullanıcı kararı).
- **Cihaz kontrolü 2 (devam, 00:24):** kullanıcı reçeteyi yeniden onayladı (02.12 00:22). Reçete tablosunda DENEME HAMMADDE · 1047 - BEJ NAPA
  hücresi **"Standart"** — mevcut kendiliğinden eşleştirme (160 v1.564 / v1.605: yeni mamul rengi eklenince çözülebilen boş eşleşmeler,
  renksiz hammaddede "Standart", sessizce doldurulur; onaydan önce tabloda görünür). Böylece 1047'ye bağlı reçete satırı VAR → 1.744.94 renk
  kapısı doğru olarak engellemiyor, üretim açılıyor. Kapının tetiklendiği durum (onaylı reçete + seçilen renge kimlik / adla uyan satır yok —
  canlı olay 10001) Deneme Ürün'de artık yok; canlıda doğrulanması için reçeteyi bilerek bozmak gerekir → yapılmadı. Kapı yerel ekran
  sınamasında 4/4 (yayındaki 1.744.90: 1/3 kaldı). Beklenmedik sonuç değil.
- **Kullanıcı itirazı (00:3x): "neye göre renk atıyor, eskiden kırmızı / eşleşmeyen renkler uyarısı çıkıyordu".** Koddan (055 `grupYeniRenkSatirlari`
  → `sablonRengiCoz`; 1.744.90 ile AYNI, bu yayında değişmedi): yeni mamul rengi eklenince her reçete grubu için sırayla (a) en az iki mamul
  renginde aynı hammadde rengi → o (sabit malzeme); (1) hammaddede mamul rengiyle aynı adlı renk; (2) başka reçetelerdeki geçmiş karar →
  KIRMIZI (`renkGecmisten`); (3) **hammaddenin "Standart" rengi varsa → "Standart", işaretsiz**; (4) hammaddenin tek rengi varsa o; yoksa BOŞ
  → turuncu "eşleştir…" + üstte "N boş renk eşleşmesi". DENEME HAMMADDE'de Bej + renksiz ("Standart") varyant var; Bordo → Bej, Siyah → Standart
  (renkler farklı → a yok), "1047 - BEJ NAPA" adı Bej ile aynı değil (1 yok), geçmiş yok (2 yok) → **(3) Standart**, kırmızı değil. Kullanıcının
  hatırladığı kırmızı / turuncu durum: hammaddede Standart rengi yokken (2) ya da (4)/boş. **AÇIK-7 (ayrı iş, onay bekler):** hem renkli hem
  "Standart" varyantı olan hammaddede (3) kuralı tahmini sessizce yazıyor; öneri: böyle hammaddede yeni renk boş (turuncu) kalsın ya da
  en azından kırmızı "kontrol edin" işareti alsın. 1047 hücresi kullanıcıda; 1047 üretimi açmadan önce doğru renk seçilmeli.
- **119 sonucu (kullanıcının çıktısı) — BULGU:** Deneme Ürün reçetesinde DENEME HAMMADDE satırları: 1007 - Bej → "Bej" (kimlik Bej) ve
  1009 - Bordo Süet → "Bej" (kimlik Bej) tutarlı; 1068 - Siyah → "Standart", kimlik YOK (renksiz, tutarlı); **1047 - BEJ NAPA ve 1069 - Haki
  Napa → ad "Standart" (yer tutucu) ama renk kimliği BEJ'in (`renk-mw7p2114-l7k6`)** — ad ile kimlik çelişiyor. Hammadde varyantları: Bej
  (kimlikli) + RENKSİZ. Tanımlar'da ayrıca gerçek bir "Standart" renk kaydı var (`renk-mwbwi57k-hftl`).
  **Neden (koddan; 1.744.90 ile aynı, bu yayında değişmedi):** 055 `grupYeniRenkSatirlari` yeni renk satırını en çok satırı olan rengin
  satırından KOPYALIYOR (`{...rest, mamulRenk, renk: cozum.renk}`); `renk` adı değişiyor ama `renkId` örnek satırdan (Bordo Süet → Bej)
  aynen kalıyor. **Etki:** sunucu (Paket R ≥ 11) yer tutucu adlı satırda kimliği yok sayar → tüketim renksiz varyanta (durum sorgusunun
  "rengi yer tutucu olup kimlik alanı dolu (yok sayılır)" sayısı canlıda 89 — aynı kaynaktan olabilir). Kural (1) ya da (2) gerçek bir renk
  adı seçerse ad ≠ kimlik olur → sunucu "ad–kimlik çelişkili" ile teslimi REDDEDER (bugün canlıda 0). Veri bozulmaz, teslim durabilir.
  **AÇIK-7 genişledi (ayrı iş, onay bekler):** (i) yeni renkte kopyalanan satırın `renkId`'si yeniden çözülmeli / yer tutucuda boşaltılmalı;
  (ii) hem renkli hem renksiz hammaddede "Standart" tahmini işaretsiz yazılmamalı; (iii) reçete tablosunda renksiz "Standart" değil
  "Renksiz" yazılmalı; (iv) canlıdaki etkilenmiş satırlar için salt okur tarama + kullanıcı onaylı düzeltme. 1.744.94 geri dönüşü gerekmez.
- **Cihaz kontrolü 1 (kullanıcı):** sürüm **1.744.94** görünüyor ✔.
- **Cihaz kontrolü 3 — yapılamıyor (koddan):** Çıkan tablosu (310, "Beklenen vs gerçekleşen" matrisi) yalnız **tamamlanmış** adımın detayında
  çizilir (`p.tamamlandiMi && detayAcik`). 10001 / 10002 / 10003'ün Kesim adımları geri alındığı için tamamlanmamış → tablo hiç görünmez.
  Canlıda şu an iptal geçmişi olan tamamlanmış bir adım yok. Seçenek: (a) yerel sınamaya dayan (ekran-uretim-cikan × R15 14/14, iptal +
  yeniden teslim maddesi dahil); (b) kullanıcı onayıyla bir deneme üretiminde yeniden teslim (ör. 10002 → Çıkan yalnız yeni teslimin 2'si,
  iptal edilen 008 sayılmaz) ve ardından geri alma.
- **Kapanış (kullanıcı kararı, 2 Aralık): Çıkan kontrolü için yerel sınama yeterli** (ekran-uretim-cikan × R15 14/14; canlıda ek teslim yok).
  **1.744.94 YAYINI TAMAMLANDI:** main `224bc48`, `surum.json` 1.744.94, Pages success, site SHA-256 aynı, cihazda sürüm 1.744.94; açılış kapısı
  canlıda doğru biçimde geçiyor (1047'ye bağlı satır var), Çıkan yerel sınamayla. Geri dönüş 1.744.95 sitede hazır, kullanılmadı.
  Açık: AÇIK-5, AÇIK-6, AÇIK-7 (bayat renkId + işaretsiz "Standart" tahmini + "Renksiz" yazısı + canlı tarama), AÇIK-3, K1, `recete-genis`,
  SF-261130001; deneme kayıtları (silinmedi).
