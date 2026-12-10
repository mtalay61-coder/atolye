# Birleşik aday 1.744.435 / geri dönüş 1.744.436 (10 Aralık)

Dal `claude/birlesik-renk-silme`, main `3d63b45` (yayında 1.744.370) üzerine:
1. renk açı dalı `claude/renk-aci-foto` baş `46f8bd4` (PR #421) birleşti,
2. üretim silme dalı `claude/uretim-silme-koruma` baş `13ab89f` (PR #422, 10 Aralık ekran metni düzeltmesi dahil) birleşti.
Çakışma yalnız belge / sürüm dosyalarında oldu (015, 167, DEVAM-NOTU, .satir-haritasi); kodda çakışma yok.

**Yapılmayanlar:** main'e birleştirme, `surum.json`, etkinleştirme, canlı SQL, sürüm kapısı (1.744.293 kalır). #421 / #422 taslak, dokunulmadı.

## Paketler

| Paket | İçerik | sha256 |
|---|---|---|
| `atolye-erp-v1.744.435.html` | 370 + renk açı fotoğrafları + üretim silme koruması + ekran metni düzeltmesi | `b28ea397a7b61028838990a559aaa4eb8861921ade4ba53ab4ecf368f64d201e` |
| `atolye-erp-v1.744.436.html` | 370 kodu (main `3d63b45` kaynağı, yalnız 015 sürüm alanları) | `0c340e940d5e9fff07679c103b5a5dc0aa852c4363438cfe1c1ffc17608b3d4e` |
| `atolye-erp-v1.744.370.html` (yayında, karşılaştırma) | — | `cdfcf06244a90e6f494b8abbbb3390771075a9a4f872dd55ab50dfc2a78f7f37` |

`fark-370-436.diff`: yalnız başlık, `SURUM`, `SURUM_TARIHI`, `SURUM_NOTU`, bir geçmiş satırı ve durma ekranındaki sürüm metni.
435 HTML'inde yeni onay metni ve engel alt satırı 1'er kez var; eski metinler ("bundan sonra da silinemez", "yalnız hiç iş verilmemiş üretim silinir") 0.

Sunucu paketleri (değişmedi): `urun-renk-gorselleri.sql` `b320cce2…097b` (geri al `d19eca5d…adbd`), `199-uretim-silme-koruma-uygula.sql` `126cf530…ad07` (geri al `53e7379b…ebed2`).

**Terk (dağıtımdan çıkarıldı, `git rm`; kanıt olarak git geçmişinde):** 385 / 386, 401 / 402, 417 / 418 (renk dalı `46f8bd4`), 433 / 434 (silme dalı `13ab89f`). Hiçbiri yayınlanmadı.

## Numaralar (167 otuz birinci düzen)
- 435 aday, 436 geri dönüş (370 kodu). Ambalaj 437 / 438 (geri dönüş kodu 435) ve derin 439–450 **yalnız ayrıldı**, derlenmedi.
- 435 yayınlanırsa 371 / 418 / 434 kullanılamaz (hepsi < 435).
- **Gerçek yayında 436'dan 435'e otomatik dönüş YOK** (cihaz yalnız daha büyük numaraya geçer). Aşağıdaki "435 → 436 → 435" adımı
  **yalnız yerel paket karşılaştırmasıdır**. 436'dan sonra renk + silme yeniden istenirse 436'dan büyük yeni numarayla derlenir.
- `test/birim-surum-sirasi.js`: 0 kaldı (yeni denetimler: 417–434 terk, 436 → 435 kendiliğinden geçilmez).

## Sınamalar (son kaynak: birleşik dal)

| Sınama | Sonuç | Dosya |
|---|---|---|
| `./yap.sh` 435 | tüm denetimler temiz | `yap-435.txt` |
| `./yap.sh` 436 (ayrı ağaç, main kaynağı) | temiz | `yap-436.txt` |
| Tam koşu `./test/kosu.sh` (KOSU_IS=6) | **ilk koşuda temiz**: rc=0, bütün senaryolar AYNI, ✗ yok, tekil tekrar gerekmedi | `kosu-435.txt` |
| 199 sunucu, renk tablosu da kurulu (`EK_SQL=urun-renk-gorselleri.sql`) | 49 / 0 | `sunucu-199-renk-kurulu.txt` |
| 199 sunucu, yalnız 199 | 49 / 0 | `sunucu-199-yalniz.txt` |
| 199 ekran akışı (Teslimi geri al → İş vermeyi iptal et → Üretimi sil), renk tablosu da kurulu | 13 / 0 | `ekran-199-renk-kurulu.txt` |
| Renk açı ekranı A–D, 199 da kurulu | 46 / 0 | `ekran-renk-aci-199-kurulu.txt` |
| Deneme firmasında silme | 8 / 0 | `ekran-uretim-silme-demo.txt` |
| Birim üretim silme | geçti | — |

**Tam koşu ilk hata / tekil tekrar ayrımı:** tam koşuda ilk denemede başarısız senaryo **olmadı**, tekil tekrar yapılmadı.
Not: koşunun başında yerel PostgreSQL kapalıydı ve koşu birim testlerindeyken yeniden başlatıldı. PostgreSQL'e bağlanan ekran
sınamaları bundan sonra ayrı koşuldu. Koşu çıktısında bağlantı hatası ya da atlanmış sınama yok.

Ekran sınamalarının 196 notu: `atolye_ekran` şablonunda 196 kurulamıyor (eski şema, 196'nın önkoşulu yok). Renk ekranı ve geri
dönüş ölçümü önce bu şablonda yalnız 199 ile koşuldu. Üretim ekranları `zincir_3369_g_s3` şablonunda renk + 196 + 199 ile koşuldu.
**10 Aralık tamamlaması:** renk ekranı ve geri dönüş ölçümü de `zincir_3369_g_s3` şablonunda **renk tablosu + 196 + 199 birlikte
kuruluyken** koşuldu. Ayrıntı aşağıda "Renk ve geri dönüş, üç SQL birlikte kuruluyken".

## Renk ve geri dönüş, üç SQL birlikte kuruluyken (10 Aralık)

Şablon `zincir_3369_g_s3`. Kurulum sırası: `urun-renk-gorselleri.sql` → `196-is-verme-iptal-uygula.sql` → `199-uretim-silme-koruma-uygula.sql`.
Hepsi `ON_ERROR_STOP=1` ile kuruldu, hata yok. 199'un yeniden kurulumundaki `NOTICE … does not exist, skipping` satırları
`drop trigger if exists` bildirimidir, hata değildir. Paketler: 435 = `test/test.html` (bu dal), 436 = 436 ağacının `test/test.html`'i.
Bunlar test paketleri; yayın HTML'leri kütüphaneleri esm.sh'tan aldığı için kum havuzunda açılmıyor.

| Ölçüm | Sonuç | Çıktı |
|---|---|---|
| Renk açı ekranı A–D, 1. tam koşu | 45 / **1** (D1) | `ekran-renk-aci-196-199-kurulu-1.txt` |
| Yalnız D aşaması, iki tekrar | 12 / 0, 12 / 0 | `ekran-renk-aci-196-199-kurulu-D-tekrar-1.txt`, `…-2.txt` |
| Renk açı ekranı A–D, 2. tam koşu | **46 / 0** | `ekran-renk-aci-196-199-kurulu-2.txt` |
| Geri dönüş (435 belirsiz istekler → 436 → yerel 435), ölçüt düzeltmesinden önce | 9 / 2 (ölçüm hatası) | `ekran-geri-donus-belirsiz-196-199-olcut-oncesi.txt` |
| Geri dönüş, ölçüt düzeltmesinden sonra | **11 / 0** | `ekran-geri-donus-belirsiz-196-199.txt` |
| Geri dönüş, varsayılan şablon (`atolye_ekran`, renk + 199): ölçüt düzeltmesi eski şablonu bozmadı | 11 / 0 | (dosyaya yazılmadı; komut aşağıda) |
| 436 üretim silme (zaten renk + 196 + 199 ile koşulmuştu) | 9 / 0 | `ekran-436-uretim-silme.txt` |

**D1 (1. tam koşu): test okuma yarışı, beklenti değiştirilmedi.**
- Gözlenen: geciken POST sunucuda 201 ile tamamlandı, sunucuda TEK kayıt var. Kare ekranda göründü, bekleyen kart kalktı. Ama ekranda
  hâlâ eski "Sonuç belirsiz" iletisi vardı ve "geciken gönderim kaydedilmiş" bilgisi yoktu.
- Neden (kod, `src/116-renk-aci-gorsel.jsx`):
  - `renkAciBelirsizCoz` kareyi belleğe ekler ve duyuruyu aynı anda yazar. Böylece "kare var, bekleyen yok" ilk çizimde oluşur.
  - İleti ise pencerenin `useEffect`'inde (satır 394, `setHata("")` + `setBilgi(…)`) bir SONRAKİ çizimde değişir.
  - Test "kare var, bekleyen yok" koşulu doğar doğmaz okur. İki çizimin arasına düşerse eski iletiyi görür. Gözlenen değerler tam bu ara durum.
- Kullanıcıya etkisi (GÖZLEM, süre ölçülmedi): ara durumda ekranda kare görünürken eski "Sonuç belirsiz" iletisi bir an kalıyor;
  sonraki çizimde "kaydedildi" bilgisine dönüyor. Kodda bu, ardışık iki React çizimi arasındaki süre. Bu sürenin ne kadar olduğu
  ölçülmedi ve bir üst sınırı kanıtlanmadı (ör. yüklü bir cihazda `useEffect` daha geç çalışabilir); "en fazla bir kare" gibi bir süre
  iddiası YOK. Veri ve sunucu tarafı doğruydu (201, tek kayıt).
- Kanıt: D aşaması tek başına iki kez ve tam koşu ikinci kez temiz.
- Önceki "yalnız 199 kurulu" koşusunda bu adım geçmişti. Yarış SQL kurulumuna bağlı değil.

**Geri dönüş betiğinde ölçüt düzeltmesi (beklenti değişmedi; `ekran-geri-donus-belirsiz.js`).**
- Bu şablonda renklerin kodu var. Kartta renk satırı `Siyah0011` olarak okunuyor: ad ve kod yan yana iki öğe, arada metin boşluğu yok.
- Eski ölçüt satırın tam olarak "Siyah" olmasını istiyordu. 436 kartı doğru açıkken "renk satırı yok" dedi. Ekran görüntüsünde renk
  satırı görünür, açı düğmesi yok.
- Aynı nedenle "bölüm açık mı" denetimi, ikinci açılışta açık bölümü kapalı sanıp başlığa dokunuyor ve bölümü kapatıyordu.
- İkisi de "Siyah, ardından isteğe bağlı renk kodu" ölçütüne bağlandı. Betiğe isteğe bağlı `EK_SQL` eklendi: renk tablosundan sonra,
  199'dan önce kurulur. Boşsa eski davranış.

**Sonuç: üç SQL birlikte kuruluyken renk ve geri dönüş davranışı, yalnız 199 kuruluykenkiyle AYNI.**
- 435'te belirsiz ekleme/silme doğru iletiyi gösteriyor. Bekleyen yazma defterinde bu tablo yok, ama sunucuda iki istek hâlâ bekliyor.
- 436 açıldığında istekler hâlâ bekliyor. Kilitler bırakılınca ikisi 436 açıkken sunucuda tamamlanıyor: ekleme 201; silme 2xx, silinen arşivde 1.
- 436 açı arayüzü göstermiyor ve bildirim yapmıyor.
- Yerel 435 karşılaştırmasında sunucunun son hâli doğru görünüyor.

Komutlar (önce `service postgresql start`; iki tarayıcı koşusu aynı anda yok):
```
EKRAN_DB=zincir_3369_g_s3 EK_SQL="stok-v2/guvenlik/196-is-verme-iptal-uygula.sql:stok-v2/guvenlik/199-uretim-silme-koruma-uygula.sql" \
  NODE_PATH=… PW_CHROMIUM=… KOPRU_PG=… node test/ekran/ekran-renk-aci.js
EKRAN_DB=zincir_3369_g_s3 EK_SQL="stok-v2/guvenlik/196-is-verme-iptal-uygula.sql" HTML_436=<436 ağacı>/test/test.html \
  NODE_PATH=… PW_CHROMIUM=… KOPRU_PG=… node test/inceleme/birlesik-435/ekran-geri-donus-belirsiz.js
```

## 436 yayın paketi, iki SQL de kuruluyken (`ekran-436-uretim-silme.txt`, `ekran-geri-donus-belirsiz.txt`)

**Sunucu koruması sürüyor, veri değişmedi: 9 / 0.**
- Geçerli teslimi olan üretimde 370 kodu "Evet, Sil (cari/stok kayıtları dahil)" yolunu kullanıyor: `uretim_plan_geri_al` önce
  fişi iptal edip sonra silmeye çalışıyor. 199 bunu **KR158** ile reddediyor. Tek işlem geri alınıyor; üretim, fiş, stok ve cari hareketi aynen kalıyor.
- Açık iş varken **KR159**; hiçbir kayıt değişmiyor.
- Meşru yol 436'da da çalışıyor: Teslimi geri al → İş vermeyi iptal et → Üretimi sil. Üretim siliniyor, iptal fişi iz olarak kalıyor.

**436'da geri gelen eski arayüz davranışları (435'te yok):**
1. Teslimi olan üretimde engel paneli yok. "Evet, Sil (cari/stok kayıtları dahil)" sunuluyor ve "etkiler geri alınacak" uyarısı
   gösteriliyor. Basılınca sunucu reddediyor ve ekran "⚠ Üretim silme yapılmadı — KR158: …" yazıyor. İleti 370 kodunda kesik
   görünüyor ("…İş vermeyi iptal et". Hi. Hiçbir kayıt değişmedi.").
2. Açık iş varken engel paneli yok; "Evet, Sil" sunuluyor. Basılınca KR159 gösteriliyor ve ileti tekrarlı görünüyor
   ("…Hiçbir kayıt değişmedi [KR159]. Hiçbir kayıt değişmedi.").
3. "Teslimi geri al" **tek dokunuşla** çalışıyor: onay paneli ve kısa bekleme yok.
4. "Üretimi sil" yetkiye bağlı değil. Bu madde ölçümle değil kodla gösterildi: 370'te `onRemoveOrder={uretimSil}` koşulsuz,
   435'te `kullaniciYetkisiVar("uretim","silme")`. Yetkisiz hesap düğmeyi görür; sunucu `uretim_sil` yine `stk_yetki uretim/silme` ister.
5. Renk açı fotoğrafları görünmüyor. Kartta açı düğmesi ve açı metni yok; renk satırı var. Sunucudaki açı satırları silinmiyor ve
   436 o tabloya hiç istek göndermiyor (436 HTML'inde tablo adı yalnız sürüm notunda geçiyor).

## Geri dönüşte sonucu belirsiz açı istekleri (`ekran-geri-donus-belirsiz.js`, 11 / 0)

Sıra ve ölçüm:
1. 435'te iki istek başlatılıyor: bir açı EKLEME (satır kuralının danışma kilidinde bekliyor) ve bir açı SİLME (satır kilidinde
   bekliyor). İki isteğin de yanıtı cihaza düşüyor. Ekran ikisi için "sonuç belirsiz" yazıyor; "kaydedilmedi / ulaşmadı / silinmedi" demiyor.
2. **Bekleyen yazma defterinde bu tablo yok, ama sunucuda iki istek HÂLÂ bekliyor** (pg_locks: danışma 1, satır 1).
   Defterde olmaması, işlemin sunucuda bittiğini kanıtlamaz.
3. 435 sayfası kapanıyor ve 436 açılıyor (yeni tarayıcı bağlamı; açı durumu 435'te yalnız bellekteydi). 436 açıldığında iki istek
   sunucuda hâlâ bekliyor. 436 kartında açı arayüzü yok.
4. Kilitler bırakılıyor ve cihaz 436'dayken geciken iki istek **sunucuda tamamlanıyor**:
   - ekleme 201 → "Arkadan" kaydedildi;
   - silme 2xx → "Yandan" silindi ve `silinen_arsiv`'e düştü.
   436 bunların hiçbirini göstermiyor ve bildirmiyor. Kullanıcı 436'da "ekleme olmadı" sanabilir, oysa kayıt sunucuda var.
5. **Yalnız yerel karşılaştırma:** 435 paketi yeniden açılınca sunucunun son hâli görünüyor (Önden, Arkadan; Yandan yok). Eski
   belirsiz kart kalmamış (bellekteydi). Yayında bu adım kendiliğinden olmaz; kullanıcı 436'dayken bu sonucu ancak yeni bir
   (436'dan büyük) sürüm ya da sunucu sorgusu gösterir.

Çalıştırma (betik başlıklarında da var):
```
NODE_PATH=… PW_CHROMIUM=/opt/pw-browsers/chromium KOPRU_PG=… ISTEMCI_DIZIN=<436 ağacı> node test/inceleme/birlesik-435/ekran-436-uretim-silme.js
NODE_PATH=… PW_CHROMIUM=… KOPRU_PG=… HTML_436=<436 ağacı>/test/test.html node test/inceleme/birlesik-435/ekran-geri-donus-belirsiz.js
```
436 ağacı: `git worktree add --detach <dizin> 3d63b45`, `src/015-sabitler.jsx` sürüm alanları `fark-370-436.diff`'teki gibi,
`./yap.sh`, ardından `cd test && node derle.js && node paket-test.js`.
