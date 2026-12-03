# 147 — Sipariş reçetesi, Aşama 1: sonuç reçetesi çekirdeği ve birim testleri (yerel)

Tarih: 3 Aralık 2026. Dal: `claude/siparis-recetesi-asama1` (tasarım dalı `claude/kr083-10001-inceleme` üzerinden).

**Durum:** yalnız yerel. Canlı kurulum, `main`'e birleştirme, `surum.json` ve yayın **yok.** `SURUM` artırılmadı, yayın HTML'i üretilmedi.

**Eski kayıtlar:** hiçbir mevcut kayda dokunulmadı.

**Bağlantı:** yeni kod hiçbir ekrana ya da akışa bağlı değil. Yalnız saf işlevler ve testler var; uygulamanın bugünkü davranışı değişmez.

Tasarım: `145-SIPARIS-RECETESI-TASARIM.md` (3. sürüm + Y12, Y13).

## 1. Teslim edilenler

| Dosya | İçerik |
|---|---|
| `src/056-siparis-recete.jsx` | İstemci çekirdeği (`srec*`), saf işlevler; ayrıntı aşağıda. |
| `stok-v2/guvenlik/146-sonuc-recete-cekirdek.sql` | Sunucu karşılığı (`srec_*`). **Kurulmaz**; yalnız yerel sınama. SHA-256 `f3d4ca31b314e6f3d17eb6400d68fe71c5d4265b4295d1d314cbd036bfd5d5dd`. |
| `test/birim-sonuc-recete.js` | 54 birim testi. `kosu.sh`'ye eklendi. |
| `test/birim-sonuc-recete-esdeger.js` | İstemci = sunucu eşdeğerlik sınaması (P7) + sabitleme doğrulaması. Yerel Postgres ister; `kosu.sh`'de **yok**, elle koşulur. |
| `test/derle.js` | Yeni işlevler test paketine dışa aktarıldı. |

**`src/056-siparis-recete.jsx` işlevleri:**

- `srecBedenSonucu`, `srecKalemSonucu`: sonuç reçetesi;
- `srecDegisiklikHatalari`: değişiklik doğrulaması;
- `srecSiparisOnayKapisi`: O12 onay kapısı;
- `srecSabitle`, `srecEmirBaslamisMi`, `srecYenidenSabitlenebilirMi`: sabitleme;
- `srecSiparisIhtiyaci`: MRP;
- `srecOzet`, `srecSha256`: özet.

**`146-sonuc-recete-cekirdek.sql` işlevleri:**

- `srec_beden_sonucu`, `srec_kalem_sonucu`;
- `srec_ozet`;
- `srec_sabitle_dogrula`: KR100 / KR101.

## 2. Sonuç reçetesi kuralı (özet)

**Girdi:**

- standart reçete;
- kalem (ürün + mamul renk kimliği);
- beden (mamul ölçü kimliği);
- sipariş geneli ambalaj kayıtları;
- kalem değişiklikleri;
- katalog: varyant, hammadde, ürün prosesleri.

**Öncelik:** satıra yönelik kalem işlemi (kaldır / değiştir) > kalemdeki ambalaj seçimi > sipariş geneli ambalaj > standart.

**Çıktı satırı:** bugünkü reçete satırı biçimi + `durum` (`etkin` / `kaldirildi` / `yok`), `kaynak`, `degisiklikId`, `standartSatirId`, `varyantId`. Satırlar beden başına açılır, kimlik `…@<ölçü kimliği>`.

**Kimlikle bağ:**

- Satır seçimi `mamulRenkId` / `mamulOlcuId` ile yapılır.
- Varyant (hammadde, `renkId`, `olcuId`) üçlüsünün katalogdaki kaydıdır.
- Ad karşılaştırması yok. Tek istisna kartın bugün adla sakladığı `ambalajSecenekleri` izin listesi: kartın kendi varyantlarında birebir adla kimliğe çevrilir. Kimlikli liste (`ambalajSecenekRenkIdleri`) varsa o kullanılır.

**Uygulanamayan seçim:** satır standart kalır, hata onayı durdurur. Başka renk tahminle seçilmez.

**Ambalaj (O12):** dokunulmazsa standart renk kullanılır.

- Sipariş geneli renk bir kalemin izinli listesinde yoksa `AMBALAJ_IZINSIZ_KALEMDE_SEC` (kalemde seçim gerekli).
- Açıkça sabit satır (142 D8) sipariş geneli seçimden etkilenmez.
- Ambalaj rengi değişince ölçü satırdan korunur (kutu bedene göre).

**Onay kapısı** şu durumlarda durur:

- eksik varyant (pasif / tanımsız);
- kimliksiz reçete satırı;
- izinsiz renk;
- çıkarılamaz malzemeye "kullanılmaz";
- boş seçim;
- kalemin renginde reçete yok;
- geçersiz değişiklik: varyant, birim, miktar, proses, kapsam, çakışma, hedef.

## 3. MRP: iki kez sayma yok, sipariş değişikliği hemen yansır

> **Güncelleme (3 Aralık, 149):** bu bölümdeki "aynı ürün + renk + bedende sırayla düşme" (K-9) yeni yapıda KALDIRILDI; üretim–sipariş kalemi bağı açık kayıt (kimlik + beden + miktar). Ayrıntı 149 §3.

Kullanıcı (3 Aralık): "Sipariş değiştiğinde o MRP güncel olsun, üretim emrini beklemeye gerek yok."

| Miktar | Hangi reçete |
|---|---|
| Planlanmamış = max(0, sipariş − emirlere bağlanan), ürün + renk + beden başına; tekrar kalemlere sırayla dağıtılır | Kalemin güncel onaylı sonuç reçetesi |
| Başlamamış emre bağlı | Yine güncel sonuç reçetesi. Emrin sabit reçetesi farklıysa emir "yeniden sabitleme bekliyor" listesine girer; sabit reçete kendiliğinden değişmez. |
| Başlamış emre bağlı | Emrin sabit reçetesi; tamamlanmış adımların satırları düşer |

Bir adet ya planlanmamışta ya emirde sayılır. Emir siparişten fazla planlandıysa planlanmamış 0 kalır (eksiye düşmez); emrin ihtiyacı emrin tamamıdır.

**Açık nokta (Aşama 5):** başlamamış emirde rezervasyon ve tüketim, açık "yeniden sabitle" işlemine kadar sabit reçetede kalır. Bu ara durum MRP'de "yeniden sabitleme bekliyor" olarak görünür. İsterseniz başlamamış emirler sipariş değişince **otomatik** yeniden sabitlenebilir; kullanıcı kararı (O14).

## 4. "İstemci ve sunucuda aynı hesap": teknik yöntem

1. **Tek kural, iki uygulama.** Kural bir kez tanımlandı (§2). JS (istemci önizlemesi ve MRP) ve PL/pgSQL (sunucu yetkisi) aynı adımları aynı sırayla uygular.
   - İki taraf da **saf**: yalnız parametreyle çalışır, global durum okumaz.
   - Aşama 2'de sunucu girdiyi kendi tablolarından kurar: `urunler.recete`, `siparis_recete_degisiklik`, `stk_varyant`.
2. **Bayt bayt aynı özet.** Her satırın hesaba giren 16 alanı sabit sırayla `chr(31)` ile, satırlar kimliğe göre bayt sırasıyla (`COLLATE "C"`) `chr(10)` ile birleştirilir. UTF-8 SHA-256 alınır.
   - Miktar 6 ondalığa yuvarlanır, sondaki sıfırlar atılır.
   - İstemcide bağımlılıksız eşzamanlı SHA-256, sunucuda `sha256(convert_to(…,'UTF8'))`.
   - Görüntü alanları (adlar) özete girmez; ad değişikliği reçeteyi "değişmiş" göstermez.
3. **Sunucu istemcinin sonucunu kabul etmez.** İstemci sabitlemede **satır göndermez**, yalnız "gördüğüm özet"i gönderir. Sunucu (`srec_sabitle_dogrula`):
   - sonucu kendi girdisinden hesaplar;
   - hesapta hata varsa → **KR101**, sabitlenmez;
   - istemcinin özeti yoksa ya da sunucununkiyle farklıysa → **KR100**, sabitlenmez. İstemci bayat ya da farklı veri görmüş, kullanıcı yeniler.
   - aynıysa **kendi hesapladığı** satırları yazar (Aşama 2: `uretim.recete_sabit`).

   Özet yalnız "kullanıcının onayladığı şey ile yazılan şey aynı mı" sorusunu yanıtlar; içerik her zaman sunucunun hesabıdır.
4. **Eşdeğerlik sürekli sınanır (P7).** Tohumlu rastgele üreteç köşe durumlarını karıştırır:
   - eksik kimlik, pasif varyant, aynı üçlüye iki varyant kaydı;
   - adla / kimlikle izin listesi, kullanılmaz satır, sabit ambalaj satırı;
   - çakışan işlem, kapsam dışı beden, geçersiz varyant;
   - metin / bilimsel gösterim / boş miktar.

   Satırlar, hatalar (kod + başvuru) ve özet karşılaştırılır.
5. **Sınama kendisi de sınandı.** SQL'e bilerek hata sokuldu (bozma testi):

   | Sokulan hata | Sonuç |
   |---|---|
   | Ambalaj önceliği ters | 65 farkla yakalandı |
   | Pasif varyant kabulü | 2 farkla yakalandı |
   | Özet sıralaması kaldırıldı | P7 yakalamadı (girdi zaten sıralıydı); OZ1 eklendi, 198 farkla yakalandı |

   Bozmalar geri alındı; dosya özeti kontrol edildi.
6. **Sözleşme sınırları** (iki tarafın aynı kalması için, Aşama 2'de kayıtta zorunlu):
   - miktar sayı türünde ve en çok 6 ondalık;
   - kimlikler ASCII;
   - izin listesindeki adlarda yalnız boşluk kırpılır.

## 5. Sınama sonuçları (yerel)

| Sınama | Sonuç |
|---|---|
| `birim-sonuc-recete.js` | 54 / 54 ✓ |
| `birim-sonuc-recete-esdeger.js 1000` | P7: 1000 kurgu, 4671 satır, 561 kurguda hata — fark **0**. OZ1: fark **0**. SD1–SD5 ✓ |
| `SREC_TOHUM=7 … 5000` | 5000 kurgu, 23 694 satır — fark **0** |
| SQL yükleme LF ve CRLF | İkisi de hatasız; dosyada düz `$` yok (`$$` dışında) |
| `kontrol.sh`, `oludenetim.sh` | Temiz. İlk koşuda `unescape` bulgusu çıktı → açık UTF-8 kodlayıcıya çevrildi; özet Node `crypto` ile Türkçe / emoji / uzun metinde aynı. |
| `kosu.sh` (tam) | §5.1 |
| Sunucu hesap süresi (P1 ön ölçüm) | 1000 kurgu ≈ 1,7–2,4 sn (psql dahil, kurgu başına 1–9 satır). Gerçek ölçek ölçümü Aşama 2'de 145 boyut sorgusunun canlı sonuçlarıyla. |

**`birim-sonuc-recete.js` grupları:**

- SHA-256 ve sayı biçimi (H);
- değişikliksiz = standart (D);
- toka kaldırma (K);
- bağcık değiştirme, ölçü korunur, başka kart, geçersiz varyant (B);
- etiket 38–40 + "yok" satırları (E);
- ambalaj: sipariş geneli, kalem önceliği, izinsiz renk, sabit satır, kutusuz, çıkarılamaz, ölçü korunur (A);
- onay kapısı (O1–O7);
- doğrulamalar (V1–V9);
- sabitleme (S);
- MRP (M1–M4, K-1…K-9).

**MRP testlerinden öne çıkanlar:**

- **M2:** Emirde 30 çift olunca toka 140 planlanmamış + 60 emirden = 200; iki kez sayılmadı.
- **M4:** Siparişten fazla planlanan emirde planlanmamış 0.
- **K-1, K-2:** Kısmi planlama sonrası sipariş değişince başlamış emrin sabit reçetesi bayt bayt aynı kaldı. Toka yalnız o emirden geldi.
- **K-3:** Etiket yalnız planlanmamış 38–40'a eklendi.
- **K-5, K-6:** Başlamamış emirde MRP beklemeden güncel reçeteyi kullandı. Emir "yeniden sabitleme bekliyor" listesine girdi; sabit reçetesi değişmedi.
- **K-9:** Tekrar kalemlere sırayla dağıtıldı.

### 5.1 Tam koşu

`PW_CHROMIUM=/opt/pw-browsers/chromium KOSU_IS=6 ./test/kosu.sh` → çıkış 0, "tarayıcı testleri temiz".

- Birim testleri: hepsi geçti; `birim-sonuc-recete.js` 54/54 (kosu.sh içinde, birim-ambalaj'dan sonra).
- Tarayıcı senaryoları: 283/283 AYNI, FARKLI/HATALI yok. Hiçbir `altin-*.txt` değişmedi.
- Günlükteki yığın izleri (birim-v2-koruma, birim-yazma-kapisi) testlerin bilerek ürettiği
  hata durumlarının kaydı; ilgili denetimler ✓.
- Not: ilk koşu tarayıcıyı başlatamadı (bağlı node_modules'taki Playwright sürümü kurulu
  tarayıcıyla uyuşmuyordu). Kodla ilgisi yok; `test/ortak.js`'deki `PW_CHROMIUM` ile çözüldü.
- Uygulama sürümü artırılmadı: 056 yalnız saf fonksiyonlar ekliyor, hiçbir ekran ya da yazma
  yolu bunları henüz çağırmıyor (2. aşama).

## 6. Açık noktalar / kararlar

| # | Konu | Öneri |
|---|---|---|
| O14 | Başlamamış emir sipariş değişince otomatik mi yeniden sabitlensin? | **Karar (3 Aralık):** otomatik değil; fark gösterilir, onayla reçete + rezervasyon tek işlemde; onaya kadar iş verme durur; başlamış emir değişmez. Uygulama ve testler: **149 §2**. |
| O15 | Kimliksiz standart satır | Salt okur tarama hazır (**148**); kimlik denetimi beden hesabına alındı, durdurduğu işlemler **149 §4**. Eski reçeteler düzeltilmez. |
| O16 | Taslak değişiklikler MRP'ye girmez (O3) | Değişmedi; tam metin **149 §5**. Sunucuda da taslakla emir açılmaz (**151**). |
| O17 | Eklenen malzemenin "yok" satırları | Tam metin **149 §5**; sunucu kapsam denetimi Aşama 2. |

## 7. Sonraki aşama (onay gerektirmeyen yerel iş)

**Aşama 2 (yerel):**

- `siparis_recete_degisiklik` tablosu ve yazma işlevleri;
- `uretim.recete_sabit` + tetikleyiciler (başlamış emir değişmez; eski istemci koruması, 145 §7);
- sunucu girdisini tablolardan kuran `srec_girdi`;
- teslim denetiminin sabit reçeteden okuması;
- P1–P3 ölçümleri.

Canlıya kurulum ayrı onay ister.
