# 137 — Elle verilen hammadde: doğru reçete satırına tek satır (istemci 1.744.112) — 3 Aralık

**DURUM: YAYINDA ve CANLIDA KABUL EDİLDİ** (3 Aralık; istemci 1.744.112 + Paket R 17 — bkz. §9). R17 ve KR093 koruması değişmedi; değişiklik yalnız istemcide.

## 1. Bulgu (canlı: Deneme Ürün 10006, KR089)
- "İşi Ver" ekranı, iş verilirken her hammadde için `verilenHammaddeler[hammadde|renk|boy]` toplamını yazar. Dokunulmayan hücreye reçete kadarını yazar.
- Teslimde (`079`) bu toplam, anahtarın reçetedeki **ilk** satırına bağlanıyordu.
- 10006'da kutu kartı bedenliydi: 36–40 satırlarının hepsi aynı boya, "AYAKKABI"ya bağlıydı ve ilk satır 36'nınkiydi. Emir 40:2 olduğu için sunucu tüketimi **KR089** ("o beden emirde yok") ile reddetti; hiçbir kayıt değişmedi.

## 2. Düzeltme — satır seçimi (yalnız aynı anahtar, yalnız işte bulunan beden)
Elle verilen toplam, `verilenHammaddeler` anahtarının (hammadde | renk | boy) geçerli satırlarından birine bağlanır. Geçerli satır, teslimdeki süzgeçten geçen satırdır: adım, mamul rengi, "kullanılmaz" değil, kutusuz değil, tamir seçimi.

1. **Birinci basamak:** anahtarın **bu teslimde adedi olan** ilk satırı.
2. **İkinci basamak:** birinci basamakta satır yoksa anahtarın **bu işin bedenlerinden** birinin ilk satırı.
3. **Hiçbiri yoksa:** teslim açıklayıcı iletiyle durur ve hiçbir şey gönderilmez: "… bu işin bedenlerinden hiçbirinin reçete satırına bağlanamıyor (reçete iş verildikten sonra değişmiş olabilir) …".

- **Başka satır seçilmez:** Başka anahtarın satırı ya da işte olmayan bedenin satırı **asla** seçilmez; KR089'u aşmak için ilgisiz satır kullanılmaz.
- **Tutar değişmez:** Toplam bir kez düşer (`verilenDusuldu`). Önceki kısmi teslimde düşülen anahtar (`dusulenHammaddeler`) yeniden düşülmez.
- **Tek satır beden bazında dağılım GÖSTERMEZ.** Toplam bir bedenin satırına bağlı görünür; örneğin 40 ve 41 için verilen 2 kutu tek satırda "k41"e bağlanır. Bedenlere bölme ve sunucu R18 ayrı iştir. Elle verilen fazlalık tahminle bölünmez.

### Neden ikinci basamak gerekli (sunucu kuralı + kayıt)
- **Sunucu kuralı:** `78-r-uret.py` satır 708–713 (R17'de değişmedi):
  > "Elle verilen anahtar ADETTEN BAĞIMSIZ: toplamın tamamı işin ilk tesliminde, tek satırda (bu teslimde o bedeni olmasa da)."
- **Sunucunun denetimi:** Anahtar verilende varsa, anahtarın satırları adetleri 0 olsa da beklenen gruba girer. Ardından gruptan **tam 1 satır** ve verilen kadar tüketim aranır. Satır sayısı ya da miktar tutmazsa ret: KR093, "elle verilen miktar tek satırda tüketilir".
- **Kayıtla gösterim (T9):** İş 40:1 + 41:1, ASTAR'ın bedene göre ayrı boyu var (B40, B41). İlk teslimde yalnız 40 teslim edildi ve ASTAR/B41 satırı istekten bilerek çıkarıldı. Sunucu reddetti: `KR093: "T9" üretiminde "Kesim" işi verilirken "h-astar" elle 1.00 verildi; bu teslimde tüketim 0 (0 satır)`. Fiş 0/0, stok aynı kaldı. Satır çıkarılmadan gönderilen aynı teslim kabul edildi; ASTAR/B41 −1, a41'e bağlı (41 bu teslimde yok).
- **Sonuç:** Kısmi teslimde, bu teslimde olmayan bedenin boyuna ait verilen toplam **sunucu gereği ilk teslimde** düşmek zorunda. Yalnız birinci basamak olsaydı bu kısmi teslimlerin hepsi istemcide dururdu; bugün (1.744.110 / 1.744.113) kabul ediliyorlar. İkinci basamak yalnız aynı anahtarın, işte bulunan bedeninin satırını seçer.

## 3. Önce / sonra (sunucu kayıtlarıyla; `test/inceleme/ekran-verilen-satir.js`)
"Önce" = 1.744.113 (1.744.110 kodu), "sonra" = 1.744.112.
- **Reçete (Ekran Bot, Kesim):**
  - KUTU satırları 41, 40; ikisi de aynı boy (AYAKKABI). İlk satır 41.
  - ASTAR 40 → B40, 41 → B41.
  - BEZ Tüm Bedenler.
- **Emir ve iş:** Emirde kutu rengi seçili. İşler ekrandan verilir ("İşi Ver"). T4 ve T6 doğrudan kayıtla kuruldu.

| | Durum | Önce (1.744.113) | Sonra (1.744.112) |
|---|---|---|---|
| T1 | tek beden 40 × 2 | **KR089**, hiçbir şey yazılmadı | kabul: KUTU −2 **[k40]**, ASTAR/B40 −2 [a40], BEZ −2 [bz], mamul +2; 1 fiş, 4 satır |
| T2 | çok beden 40 + 41 | kabul: KUTU −2 [k41] | aynı (k41 bu teslimde adedi olan ilk satır) |
| T3 | kısmi: 40, sonra 41 | kabul: KUTU −2 [k41] | kabul: KUTU −2 **[k40]**. İki teslimin toplamı tam teslime eşit, ikinci teslimde hammadde yeniden düşmez |
| T4 | elle artırılmış (KUTU 3, reçete 2) | **KR089** | kabul: KUTU −3 **[k40]** tek satır. Kullanılmayan 1, mevcut "artan" hesabıyla bağsız +1 satırla stoğa döner (net −2) |
| T5 | bağlantı hatası → yeniden deneme | 1. deneme hiçbir şey yazmadı; 2. deneme **KR089** | 1. deneme hiçbir şey yazmadı; 2. deneme **tek** teslim, KUTU −2 [k40], 1 fiş |
| T6 | uygun satır yok (verilende B41, iş 40) | sunucu **KR089** | istemci **açıklayıcı iletiyle durdu**; hiçbir şey yazılmadı |
| T7 | geri alma | fiş iptal, satır yok, iş açık | aynı |
| T9 | sunucu kuralı (B41 satırı çıkarılır) | **KR093**, sonra kabul [a41] | aynı |

Sonuçlar: R17 ve R16'da önce 16/16, sonra 16/16.

### T8 — farklı boylu iki beden ayrı ayrı (her varyantın geçerli toplamı [bağlı reçete satırı])
İş 40:1 + 41:1, ekrandan verildi.

| Adım | Sonra (1.744.112) | Önce (1.744.113) | Fiş (geçerli / toplam) |
|---|---|---|---|
| 1. teslim (yalnız 40) | KUTU/AYAKKABI −2 **[k40]** · ASTAR/B40 −1 [a40] · ASTAR/B41 −1 [a41] · BEZ −2 [bz] · mamul 40 +1 | aynı, KUTU **[k41]** | 1/1 |
| 2. teslim (41), bağlantı hatası | değişmedi | değişmedi | 1/1 |
| 2. teslim yeniden | hammadde **aynı** (yeniden düşmedi) · mamul 41 +1 | aynı | 2/2 |
| 2. teslim geri alındı | 1. teslimdeki durum (mamul 41 = 0) | aynı | 1/2 |
| 1. teslim geri alındı | geçerli hareket yok | aynı | 0/2 (iki fiş İPTAL olarak duruyor) |

- **Farklı boylar:** Her boy kendi anahtarıyla, kendi varyantından ve kendi satırından düşüyor. ASTAR/B41, 41 teslim edilmeden ilk teslimde düşüyor; bu sunucu kuralı ve iki sürümde de aynı.
- **Tek fark:** aynı boydaki kutunun bağlandığı satır. Önce k41, sonra k40. Stok sonucu iki sürümde aynı.

## 4. Mevcut işlere etkisi — 136 (salt okur)
`136-verilen-satir-etki-salt-okur.sql`, SHA-256 `b62b2f76883c2724327708a944ed386c06d51e6703905e600165d4385d5a8f02`.
- **A:** anahtarın ilk satırının bedeni emirde yok; bugün KR089 ile durur, 1.744.112 düzeltir.
- **B:** anahtarın hiçbir satırı işin bedenlerinde yok; 1.744.112 açıklayıcı iletiyle durdurur.
- **Yerel sınama:** LF = CRLF, `$` yok, deneme verisinde A 1 / B 1.
- **Canlı sonuç (3 Aralık):** Paket R 17 · verilenli açık iş 4 · **A 1** (10006 · Deneme Ürün · Kesim · Kutu Tanca/AYAKKABI, ilk satır 36, iş 40:2) · **B 0**. Gerçek sipariş etkilenmiyor.

## 5. Raporlar — reçete satırı bağlantısı beden tüketimi olarak kullanılıyor mu?
Hayır, hiçbir ekranda kullanılmıyor.
- `receteSatirId`'yi yalnız şu iki dosya okuyor: `030` (fiş göndermeden önce emir kaydı beklemesi) ve `038` (sunucuya giden satıra bağ alanları).
- Reçete gerçekleşmesi (`receteGerceklesme`, Maliyet sekmesi) hammadde | renk | **boy** anahtarlı; mamul bedeni kullanmıyor.
- Teslim bildirimindeki tüketim özeti "elle verilen N" yazar; bedene göre dağılım vermez.
- Gün sonu sunucu raporu ve SQL dosyaları bu alanı kullanmıyor.
- **Etkilenen ekran yok.** Beden bazında tüketim raporu istenirse bu, R18 kapsamındaki ayrı iştir.

## 6. Sınamalar
| | 1.744.112 (aday) | 1.744.113 (geri dönüş = 1.744.110 kodu) |
|---|---|---|
| `yap.sh` | temiz | temiz; 1.744.110'dan fark yalnız sürüm metinleri |
| `kosu.sh` | **275/275 AYNI** | **275/275 AYNI** |
| `ekran-verilen-satir` R17 / R16 | 16/16 · 16/16 | 16/16 · 16/16 |
| `ekran-kutu-yollari` R17 / R16 | 12/12 · — | 12/12 · 12/12 |
| `ekran-barkod-ret` R17 / R16 | 12/12 · — | 12/12 · 12/12 |

**Test kurgusu düzeltmesi:** T4 ve T6'nın emri önce 41'in ölçü kimliğini de taşıyordu (`olcuIdleri`). Sunucunun KR089 denetimi bu listeye bakıyor. Uygulama emri yalnız kendi bedenleriyle kurar; kurgu da öyle yapıldı ve ölçümler yeniden alındı.

## 7. Yayın planı (her adım AYRI onay)

**Aday 1.744.112:** dal `claude/yayin-1744-112`; kaynak kod 1.744.112.
- HTML SHA-256 `fe9f360c4346de8ae900ac4fa60c1db54d8cc0dc59211b0ab095f0b0a4c2b74f`.

**Geri dönüş 1.744.113:** yalnız HTML ve sonuçları `claude/geri-donus-1744-113` dalından alındı; o dalın `src/` değişikliği ALINMADI.
- HTML SHA-256 `62d3584e42eff5eff624917f6d7b5b3e67b3553148ae7e5832a136a8a79dc8f9`.

| # | Adım | Doğrulama |
|---|---|---|
| 1 | PR → main; `surum.json` 1.744.110'da kalır | main ve sitede iki HTML'in SHA-256'sı yukarıdakiyle aynı; Pages başarılı; silinen dosya yok |
| 2 | `surum.json` → 1.744.112 | main ve sitede `surum.json`; hedef HTML SHA-256; cihazda v1.744.112 |
| 3 | Cihaz kontrolü: **10006**'da Kesim teslimi | teslim kabul; kutu (Tanca/AYAKKABI) −2, 40'ın satırına bağlı; 132 ile tek fiş |

**Geri dönüş:**
- **R17 KORUNUR**; yalnız `surum.json` → **1.744.113**.
- 1.744.113 × R17 sınandı: R17 / R16'da 16/16, kutu yolları ve barkod ret 12/12, tam koşu 275/275.
- **Bilinen sonuç: geri dönüşte KR089 sorunu yeniden oluşur.** 1.744.113, verilen toplamı yine anahtarın ilk satırına bağlar. Bedenli kartta ilk satırın bedeni emirde yoksa teslim KR089 ile reddedilir; kayıt değişmez.
- **Geri dönüşte etkilenen işler:** 136'nın A listesi; bugün yalnız **10006** (deneme). 10006 o arada 1.744.112 ile teslim alınmadıysa yeniden takılır.
- **Geri dönüş sırasında (kullanıcı kararı, 3 Aralık):**
  - Reçeteyi değiştirmek ("Tüm Bedenler" tek satır) ya da işi geri alıp yeniden vermek **otomatik çözüm olarak uygulanmaz**.
  - Mevcut işler olduğu gibi korunur. Etkilenen teslimler (136 A listesi) tek tek, ayrıca değerlendirilir.
  - Geri dönüşten önce 136 yeniden çalıştırılıp A listesi görülür.

## 9. Kapanış — canlı kabul (3 Aralık)

**Canlı durum:**
- İstemci **1.744.112**: `surum.json` main ve sitede; HTML SHA-256 `fe9f360c4346de8ae900ac4fa60c1db54d8cc0dc59211b0ab095f0b0a4c2b74f`.
- Sunucu **Paket R 17**: 133 ile doğrulandı (sürüm 17, 55 "var", çağrı 1, kapı BOŞ · false).

**Kabul ölçütü:** Canlıda KR089 ile reddedilen **10006** teslimi, 1.744.112 ile kabul edilmeli. Elle verilen kutu, işte bulunan bedenin satırına **tek satır** bağlanmalı. Tüketim bir kez olmalı. Kayıt 132 ile sunucudan ölçülmeli.

**Ölçüm (kullanıcı, 132 · takip 10006):**

| Kontrol | Sonuç |
|---|---|
| Fiş | ÜRT-261203003 geçerli; **tek fiş**, 3 satır, iptal yok |
| Kutu satırı | Kutu · Tanca / AYAKKABI **−2** → reçete satırı `recete-mx6o33gy-gdtk` = 1009 - Bordo Süet · mamul bedeni **40** (önceki ret 36'nın satırıydı) |
| Kutu rengi | emirdeki seçim (Tanca); reçete varsayılanı (New Diamond) değil |
| Öteki satırlar | Kampre Bezi −2 (`…9smr`, Tüm Bedenler); Bordo Süet / 40 +2 |
| Stok | Tanca/AYAKKABI −2 (bir kez); Kampre 170 Gr −4 = 10005 (−2) + 10006 (−2); Bordo Süet / 40: 0 = önceki −2 + 2 |
| İşçilik | bölüm tahakkuku 1 (KESİMHANE 10 × 2 = 20); DENEME USTA carisi 0 |
| İş verme kaydı | verilen anahtarı 2 (Kutu + Kampre) |

**Sonuç: KABUL.** Bulgunun (§1) kendisi canlıda giderildi. Yerel ölçümlerle (§3, §6) uyumlu.

**Açık kalan / ayrı işler:**
- **R18 — bedenlere dağıtım (ayrı iş, başlanmadı):**
  - Tek satır beden bazında dağılım göstermez; elle verilen toplam bir bedenin satırına bağlı görünür.
  - Bedenlere bölme hem istemci hem sunucu (KR093 "tek satır" kuralı) değişikliği ister. Elle verilen fazlalık tahminle bölünmeyecek.
  - Bugün bu bağlantıyı beden tüketimi olarak kullanan ekran yok (§5).
- **Geri dönüş (çalıştırılmadı; ayrı onay)** — 1.744.113'te iki ayrı konu var; birbirine karıştırılmamalı:
  - (a) **KR089 geri gelir** (bu işin kusuru): verilen toplam yine anahtarın ilk satırına bağlanır. Ölçüm `sonuc-ekran-verilen-satir-1.744.113-r17` / `-r16` (16/16): T1 (tek beden), T4 (elle artırılmış), T5 (yeniden deneme) ve T6 KR089 ile reddedildi; kayıt değişmedi. Çok beden ve kısmi teslim (T2, T3, T8) kabul; kutu k41 satırına bağlı.
  - (b) **Barkod yanlış başarı iletisi GERİ GELMEZ**: 1.744.113 bu düzeltmeyi taşır (aşağıda).
  - Yalnız `surum.json` → 1.744.113 (SHA-256 `62d3584e…f8c9`, sitede hazır); R17 korunur.
  - Bu durumda, ilk satırın bedeni emirde olmayan işlerde KR089 yeniden çıkar. 10006 teslim edildiği için artık etkilenmez.
  - Geri dönüş olursa önce 136 çalıştırılır. Etkilenen teslimler ayrıca değerlendirilir; reçete değişikliği ya da işi geri alıp yeniden verme otomatik uygulanmaz.
- **Önceki işlerden kalan bilinen konular** (bu işin kapsamı dışında):
  - **Barkod ekranında yanlış "teslim edildi" kusuru:** yalnız **1.744.106** ve **1.744.111** kodunda var (1.744.106 kodu; ret ya da bağlantı hatasında). Canlıdan 1.744.110 ile kalktı.
    **1.744.113'te bu kusur YOK.** 1.744.113 = 1.744.110 kodu; teslim sonucu ekrana taşınıyor (`079` `sonTeslimHatasi`).
    Test sonucu `sonuc-ekran-barkod-ret-1.744.113-r17` / `-r16`, 12/12: KR098 reddinde "TESLİM KAYDEDİLMEDİ — … KR098", bağlantı hatasında "TESLİM KAYDEDİLMEDİ — … Failed to fetch", "teslim edildi" yok.
  - AÇIK-9 (numune KR084).

**Dallar:**
- `claude/verilen-satir-112` (geliştirme).
- `claude/geri-donus-1744-113` (geri dönüş).
- `claude/yayin-1744-112`: PR #383 → main `f7fdce6`; surum.json PR #384 → main `9e41c99`.
- Bu kapanış notu yalnız yayın dalında; main'e girmedi.

## 8. Günlük
- Ortam iki kez yeniden başladı; yarıda kalan koşular yeniden koşuldu.
- **Yayın 1. adım (kullanıcı onayı):** PR #383 → main `f7fdce6`, Pages başarılı. main = site: 1.744.112 `fe9f360c…b74f`, 1.744.113 `62d3584e…f8c9`. 1.744.110 `4586b700…17d3` değişmedi. `surum.json` 1.744.110 (main ve site), değişmedi. R17'ye dokunulmadı. 2. adım (`surum.json` → 1.744.112) ayrı onay bekliyor.
- **Yayın 2. adım (kullanıcı onayı):** PR #384 → main `9e41c99` (yalnız `surum.json`), Pages başarılı. main = site `surum.json` 1.744.112. Hedef HTML SHA-256 `fe9f360c4346de8ae900ac4fa60c1db54d8cc0dc59211b0ab095f0b0a4c2b74f` (main = site); geri dönüş 1.744.113 sitede `62d3584e…f8c9`. R17'ye ve iş kayıtlarına dokunulmadı. **Canlı: 1.744.112 + R17.** Cihaz denemesi (10006) kullanıcıda.
- **Cihaz denemesi (kullanıcı, 1.744.112 + R17):** 10006 Kesim teslimi KABUL, ÜRT-261203003 tek geçerli fiş. 132 kaydı:
  - Kutu · Tanca / AYAKKABI −2, reçete satırı `recete-mx6o33gy-gdtk` (1009 - Bordo Süet · mamul bedeni **40**; önceki ret 36'nın satırıydı). Renk emirdeki seçim (Tanca), reçete varsayılanı (New Diamond) değil.
  - Kampre Bezi −2 `…9smr`; Bordo Süet / 40 +2. Bölüm tahakkuku 1 (KESİMHANE 20), cari 0. Verilen anahtarı 2 (Kutu + Kampre).
  - Stok: Tanca/AYAKKABI −2 (bir kez); Kampre 170 Gr −4 = 10005 (−2) + 10006 (−2); Bordo Süet / 40: 0 = önceki −2 + 2. KR089 giderildi.
