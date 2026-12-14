# 234 — A4-3E: hakediş onay / red ekranları — kapsam ve kabul ölçütleri (1. sürüm, 14 Aralık 2026; YALNIZ BELGE)

> **Durum (14 Aralık, 10. tur sonu):** ekranlar YERELDE uygulandı (istemci 1.744.919, dal `claude/model2-yerel`). Ölçüt karşılaştırması:
> `stok-v2/model2/A4-3E-RAPOR.md` §3 — H3E-1…13 karşılandı; sınırlı / ölçülmeyen alt maddeler: H3E-2 listenin tamamı satır satır karşılaştırılmadı,
> H3E-3 cari tarihi metni denetlenmedi, H3E-8 sekme kapatıp açma (yalnız yenileme), H3E-10 belirsiz kayıt yokken çevrimdışı Reddet ayrı ölçülmedi,
> H3E-12 firma değişimi bu ekranda ölçülmedi. Kullanıcı kabulü BEKLENİYOR; canlı / main / yayın yok.
> **10. tur (14 Aralık):** M4-3 sunucu kapsamı kullanıcı tarafından YEREL KABUL edildi (hakedişin tamamı / canlı değil). Bu belgedeki ekranlar
> uygulanıyor (yerel); §4 açık noktası karara bağlandı: seçicide "— seçilmedi —" (kullanıcı: "Kaydedilmemiş ayarı 'Genel' gösterme; mevcut
> geçerli ayarları değiştirme").
>
> **Durum:** yalnız belge. Ekran kodu YOK; 4. dilim, ücret taşıma, canlı SQL, `main`, `surum.json`, yayın YOK. Dilim 3 sunucusu yerelde
> ölçüldü (`stok-v2/model2/A4-3-RAPOR.md`, dal `claude/model2-yerel`; 9. tur: `a4o-sinama.js` 85 ✓ / 0 ✗, iki şablon). Sunucu ölçümü bu
> belgedeki ekran akışının çalıştığını GÖSTERMEZ; ekran kabulü ayrı ölçülecek (§9). Bu belge "hakediş tamamlandı" demez.

Kullanıcı (14 Aralık, 9. tur; aynen): "Bunlar temizse 3. dilimin sunucu kapsamını yerel kabule sun ve onay/red ekran kapsamını belge olarak
hazırla. Henüz ekran koduna, 4. dilime, ücret taşımaya, canlıya, main'e ve yayına geçme. "Değişti" taslağın gerekçeyle reddedilebilmesi
uygun; onaylanması için yeniden gözden geçirme zorunlu kalmalı."

Dayanaklar: 233 (dilim 3 kapsamı, K3-1–K3-7, KD-1–KD-4, §5 ekran özeti), 232 (A4-2E kalıbı: belirsiz işlem, hata kodu tablosu, kabul
biçimi), 230 (ücret ekranları: çevrimdışı kapı, yetki düzenleyicisi), `M4-3-hakedis-onay.sql` (uç adları, yük, dönüş alanları, hata
kodları bu dosyadan okundu — 9. tur hâli, md5 `674ff33c…`).

## 1. Genel ilkeler

1. **Ekran hesaplamaz, sunucunun gösterdiğini taşır.** Onay yükündeki `surum`, `defter`, `gorulen` alanları YALNIZ son önizlemeden
   (`stk2_hakedis_onay_onizle`) alınır; ekran tutar, defter, tarih, KDV, ödeme şekli, cari üretmez ve göndermez (gönderirse M2420).
2. **Defter sunucudan.** Onay ekranı defteri istemcinin `iscilikDefteri()` (src/077) kuralından DEĞİL, önizlemenin `defter` alanından
   gösterir. 077 kuralı tanınmayan / eksik değeri "Genel" sayar; sunucu saymaz (9. tur madde 1). İkisi ayrışabilir — §4.
3. **"KDV hesaplanmıyor" ≠ "KDV %0".** Önizlemede `kdv_durumu = 'hesaplanmadi'` → metin "KDV hesaplanmıyor (fatura ayrı dilimde)". Oran
   kutusu, "%0", "0,00 KDV" GÖSTERİLMEZ (KD-2).
4. **Ödeme yok.** "Ödeme şekli: — (ödeme oluşturulmaz)"; kasa / banka seçimi YOK (KD-3). Onay penceresinde açık cümle: "Çalışanın carisine
   tek **alacak** satırı yazılır; ödeme, kasa ya da fatura oluşturulmaz."
5. **Tutar yalnız ücret görene.** Bu ekranların hepsi zaten `ucret.gor` ister (§2); ret iletileri tutar içermez (sunucu).
6. **Çevrimdışı:** onay / red / "Sonucu doğrula" gönderilmez (v1.557 kilidi); okuma son yüklenen hâli "çevrimdışı — güncel olmayabilir"
   şeridiyle gösterir.
7. **Kimlik gösterilmez.** Hazırlayan / onaylayan kişi kimliği dönmez; ekran yalnız `hazirlayan_ben` / `onaylayan_ben` bayraklarıyla
   "siz hazırladınız" / "siz onayladınız" yazar.

## 2. Yetki

| Ekran / düğme | Gereken (sunucu `stk2_a4o_yetki`) |
|---|---|
| Onay listesi, önizleme, sonuç doğrulama | `hakedis.onayla` + `ucret.gor` + Üretim görüntüleme + Cari görüntüleme |
| **Onayla** | aynı — 9. tur: hiçbir modülde "kaydetme" ŞART DEĞİL (önceki sürümdeki 7 modül şartı kaldırıldı; ölçüm O-Y1b) |
| **Reddet** | aynı |
| "Gözden geçirdim" (taslak tarafı) | dilim 2: `hakedis.hazirla` (+ ücret görme + belge) — onay yetkisi bunu VERMEZ |

- Sekme ve düğmeler yetki yoksa GÖRÜNMEZ; sunucu yine 42501 ile reddeder (ekran yetkiyi tahmin etmez, sunucu esastır).
- Yetki düzenleyicisinde (230 kalıbı) "Hakediş › Onayla" anahtarının açıklaması: "Hakedişi kesinleştirir; çalışanın carisine alacak yazar.
  Ücret görme ve Üretim + Cari görüntüleme de gerekir. Alış faturası onayı vermez."
- Onay yetkisi olan hazırlayan kendi taslağını onaylayabilir (K3-2); önizlemede "Bu taslağı siz hazırladınız" bilgisi, engel değil.

## 3. Ekranlar

### O1 — Onay listesi (Hakediş › Onay sekmesi)
- Kaynak: `stk2_hakedis_onay_listesi(p_kapali)`. Gruplar (sunucunun `grup` alanı; ekran yeniden sınıflamaz):
  - **Onay bekleyen** (`onay_bekleyen`) — gözden geçirilmiş, güncel, engelsiz. Satırda "Aç" → O2.
  - **Gözden geçirme bekliyor** (`gozden_gecirme_bekliyor`) — "değişti" ya da gözden geçirilmemiş / sonradan değişmiş. **Onay düğmesi YOK.**
    "Reddet" var (O4). Açıklama: "Taslak değişti — onay için hazırlayan yeniden gözden geçirmeli."
  - **Engelli** (`engelli`) — kayıt uygunluğu / sıfır / cari yok / **defter ayarı (M2448)** gibi engeller. Onay düğmesi YOK; "Reddet" var;
    engel metni satırda kısaltılmış, O2'de tam.
  - "Kapalıları göster" açılınca: **Kesin** (fiş no ile), **Reddedildi**.
- Sütunlar: çalışan (ad sunucudan), dönem, satır sayısı, net tutar (TRY), durum / grup, "siz hazırladınız" / "siz onayladınız" işareti.
- Boş liste ile yetkisizlik ayrı: 42501 → "Yetkiniz yok", boş tablo değil.

### O2 — Onay önizlemesi (ayrıntı)
- Kaynak: `stk2_hakedis_onay_onizle(id)`. Gösterilenler:
  - Başlık: çalışan, dönem (`donem_bas`–`donem_bit`), sürüm, durum.
  - Satırlar: kayıt bağı (üretim / proses adı, teslim zamanı), miktar (birimiyle — 232 §1.1), birim ücret, tutar. Toplam.
  - **Mali özet kutusu:** Defter (`defter`), Cari tarihi (`cari_tarih` — "onay günü"), "KDV hesaplanmıyor", "Ödeme şekli: —",
    "Cari satır: 1 (Alacak)".
  - **Engeller** (`engeller[]`: kod, tür, neden) — sunucu metniyle, liste hâlinde. `tur = 'gozden'` olan engel varsa "Gözden geçirme gerekli"
    başlığı altında.
- Düğmeler: `onaylanabilir = true` ise **Onayla** (O3); her taslakta **Reddet** (O4); kesin / reddedilmişte yok (O5).
- Önizleme açıkken taslak ya da ayar değişebilir: ekran önizlemeyi kendiliğinden tazelemez (seçim); onayda sunucu bayatı yakalar (§6).
  "Yenile" düğmesi önizlemeyi yeniden okur.

### O3 — Onay penceresi (son onay)
- İçerik: çalışan, dönem, net tutar, **defter**, cari tarihi, "KDV hesaplanmıyor", "ödeme / kasa / fatura oluşturulmaz", "çalışanın carisine
  tek alacak satırı yazılır", "kesinleşince değiştirilemez; düzeltme ayrı belgeyle (dilim 4)".
- Onay düğmesi pencereyi açan önizlemenin `surum` + `defter` + `gorulen` değerleriyle yük kurar (yeni `istek` kimliği, gönderimden ÖNCE
  belirsiz kayda yazılır — B).
- Başarı: dönen `fis_no` + "Kesinleşti" → liste ve ayrıntı yenilenir.

### O4 — Red penceresi
- Zorunlu gerekçe (boşsa gönderilmez; sunucu da M2420 / gerekçe hatası verir). Yük: `istek`, `hakedis_id`, `surum` (son okunan), `gerekce`.
- **"Değişti" işaretli taslak reddedilebilir** (kullanıcı 9. tur: uygun). Red, sürüm denetimiyle bayat ekrana karşı korunur (M2434).
- Metin: "Reddedilen hakediş yeniden açılmaz; satırlardaki miktarlar serbest kalır, aynı kayıtlar için yeni taslak açılabilir. Cari / fiş
  yazılmaz."

### O5 — Kesin / reddedilmiş hakediş (salt okur)
- Kesin: satırlar, toplam, fişteki defter (`defter` = fişe yazılmış değer; ayar sonradan değişse de bu gösterilir — O-B7), cari tarihi,
  `fis_no`, onay zamanı, "siz onayladınız".
- Reddedilmiş: gerekçe, red zamanı. Düğme yok.
- Hazırlama ekranında (232 T3) kesin / reddedilmiş başlık salt okur; kesin paylar "hesaba alındı".

### O6 — "Değişti" taslak: red serbest, onay yeniden gözden geçirmeye bağlı (kullanıcı 9. tur)
- Sunucu kuralı (değişmedi, ölçüldü): onay ancak `son_gozden_gecirme_surum = surum` ve "değişti" işareti yokken (O-B2, O-B4); "değişti"
  taslak reddedilebilir (O-R5).
- Ekranda: "Gözden geçirme bekliyor" grubunda **Onayla düğmesi hiç çizilmez** (gizli değil, yok); önizlemede gözden geçirme engeli
  gösterilir. Onaylayıcının hazırla yetkisi yoksa "Gözden geçirdim" düğmesi de görünmez; metin: "Hazırlayanın yeniden gözden geçirmesi
  gerekir." Hazırla yetkisi de varsa 232 T3'teki "Gözden geçirdim" bağlantısı verilir (aynı kişi iki adımı ayrı ayrı yapar; tek düğmeyle
  "gözden geçir + onayla" YOK — seçim).
- Gözden geçirme sonrası onay için önizleme yeniden okunur (sürüm değişti).

### B — Belirsiz işlem (onay ve red)
- Anahtar `hakedis-onay` (233 §3.8; `stk2SahipliAnahtar` — firma = proje kimliği, kullanıcı = `sub:<kimlik>`, 1.744.918). Taslak anahtarından
  ayrı.
- Yanıt gelmezse şerit "İşlem sonucu bilinmiyor — Sonucu doğrula". Doğrulama: önce `stk2_hakedis_onay_sonuc(istek)`; sonuç varsa göster ve
  kaydı temizle; null ise AYNI istek + AYNI yük yeniden gönderilir (yeni kimlikle yeniden deneme YOK). İstek defteri ilk sonucu döndürür
  (O-T4, O-T5).
- Belirsiz kayıt dururken onay sekmesindeki BÜTÜN yazma düğmeleri kapalı; başka yazma kaydı ezmez. Kodlu ret ya da başarı temizler;
  42501 ve sahiplik reddi doğrulamada kaydı SİLMEZ (1.744.916 kalıbı). M2426 (aynı istek farklı içerik): kayıt gösterilir, sessiz silme yok.
- Yetkisi sonradan kaldırılan kullanıcı sonucu alamaz (O-Y2) → "Yetkiniz yok — sonuç doğrulanamadı"; kayıt durur.

## 4. Defter gösterimi ve M2448 (9. tur madde 1)

- Önizleme `defter` alanı `Genel` / `Resmi` / `Muhasebe` ya da **null**. null ⇔ Tanımlar › Firma'daki işçilik defteri ayarı eksik ya da
  tanınmayan (ör. "genel", boş, sayı). Bu durumda `onaylanabilir = false` ve engellerde `M2448`: «İşçilik defteri ayarı eksik ya da geçersiz
  (…): Tanımlar › Firma'da Genel / Resmi / Muhasebe seçilmeli».
- Ekran: mali özet kutusunda "Defter: **seçilmemiş**" (kırmızı) + engel metni + Tanımlar › Firma bağlantısı (yalnız Tanımlar yetkisi
  olana). "Genel" diye doldurmaz.
- **AÇIK NOKTA (ekran turundan önce karar):** Tanımlar ekranındaki seçici (`src/130-tanimlar.jsx:938`) değerini `iscilikDefteri(fb)` ile
  gösteriyor; ayar hiç kaydedilmemişken "Genel" GÖRÜNÜR ama veride yoktur. Kullanıcı "Genel" görür, onay M2448 ile durur; zaten "Genel"
  görünen seçeneği yeniden seçmek değişiklik olayı üretmediği için kaydetmek de zordur. Öneri (ekran turunda, istemci): seçicide ayar yoksa
  "— seçilmedi —" seçeneği gösterilsin; eski yollar (079 / 080 / 272 / 100 maaş) 077 kuralını kullanmaya devam eder (KD-4: genişletilmez).
  Canlıdaki ayarın dolu olup olmadığı **ölçülmedi** (canlıya bağlanılmaz).
- Kesin hakedişte gösterilen defter fişteki değerdir; ayar sonradan değişse de değişmez.

## 5. Onay yükü (ekran tarafı sözleşme)

```
stk2_hakedis_onayla({ istek, hakedis_id, surum, defter, gorulen: { satirlar: [[satir_id, kayit_id, miktar, tutar], …], toplam } })
stk2_hakedis_reddet({ istek, hakedis_id, surum, gerekce })
```
- `surum`, `defter`, `gorulen` → son önizlemeden AYNEN. Başka alan gönderilmez (M2420).
- Dönüş (onay): `{hakedis_id, durum: 'kesin', surum, istek, mali_fis_id, fis_no}`; (red): `{hakedis_id, durum: 'reddedildi', surum, istek}`.

## 6. Hata kodu → ekran iletisi

| Kod | Anlam (sunucu) | Ekran davranışı |
|---|---|---|
| 42501 | Yetki yok (onay / ücret / belge) | "Yetkiniz yok"; liste boş gösterilmez; belirsiz kayıt durur |
| M2420 | Yük hatası / tanınmayan alan | "Beklenmeyen" şeridi (ekran yolunda olmamalı) + sunucu metni |
| M2426 | Aynı istek farklı içerik | Belirsiz kayıt bozuk — göster, kullanıcıya sor |
| M2433 | Bulunamadı | Listeyi yenile |
| M2434 | Sürüm değişti (siz bakarken) | "Siz bakarken değişti — yenilendi"; önizleme yeniden okunur, onay penceresi kapanır |
| M2440 | Zaten onaylandı / reddedildi / iptal | Sunucu metni (fiş no dahil) + liste yenile; ikinci onay denemesi yok |
| M2441 | Gözden geçirme gerekli / **bayat önizleme** (defter ayarı değişti, görülen satır / tutar farklı) | "Önizleme eskidi — yenilendi"; yeni önizleme gösterilir, onay için kullanıcı yeniden onaylar (otomatik yeniden gönderme YOK) |
| M2442 | Boş / sıfır tutarlı taslak | Sunucu metni; onay düğmesi yok |
| M2443 | Kayıt artık uygun değil / ücret farkı / pay aşımı | Sunucu metni; "hazırlayan taslağı düzeltmeli" |
| M2444 | Çalışanın cari kaydı yok | Sunucu metni |
| M2445 / M2447 | Doğrudan yazma / ayrılmış anahtar | "Beklenmeyen" (ekran yolunda olmamalı) |
| M2446 | İç denetim (defter ayrışması / KDV / ödeme / tutar) | "Beklenmeyen — hiçbir şey yazılmadı"; denetim gerekir |
| **M2448** | İşçilik defteri ayarı eksik / geçersiz | §4: "Defter seçilmemiş" + Tanımlar bağlantısı; onay yok |
| 40P01 / zaman aşımı / ağ | Sonuç bilinmiyor | Belirsiz (B) |

Kodlu ret belirsiz kaydı temizler (42501 hariç); kodsuz hata / zaman aşımı temizlemez.

## 7. Akış (kısa)

Liste (O1) → Aç (O2 önizleme) → [engel yoksa] Onayla (O3, son onay) → kesin (O5, fiş no).
Liste / önizleme → Reddet (O4, gerekçe) → reddedildi (O5). "Değişti" → yalnız Reddet; onay için hazırlayan gözden geçirir (O6) → önizleme
yeniden → Onayla. Defter ayarı eksik → engel M2448 (§4) → Tanımlar'da seçilir → önizleme yeniden → Onayla.

## 8. Ekran turunda yeni sunucu alanı gerekiyor mu

Hayır (bu belgenin gerektirdiği her alan sunucuda VAR: liste `grup`, önizleme `defter` / `engeller` / `onaylanabilir` / `gorulen` /
`kdv_durumu` / `odeme_sekli` / `cari_tarih` / `fis_no`, sonuç ucu). Ekran turunda eksik çıkarsa ayrı kayıt.

## 9. Kabul ölçütleri (ekran turunda; hepsi gerçek PG + Chromium, `den210_208`)

| No | Ölçüt |
|---|---|
| H3E-1 | Yetki: onay + ücret + belge olan, HİÇBİR modülde kaydetmesi olmayan kullanıcı sekmeyi görür ve onaylar; ücret görmeyen / belge göremeyen / onay yetkisi olmayan sekmeyi görmez, doğrudan çağrıda 42501 |
| H3E-2 | Liste grupları sunucuyla birebir; "gözden geçirme bekliyor" ve "engelli" satırlarında Onayla düğmesi YOK, Reddet VAR |
| H3E-3 | Önizleme: defter, "KDV hesaplanmıyor" (%0 yazmaz), ödeme şekli boş, cari tarihi onay günü, tek alacak satırı cümlesi |
| H3E-4 | Defter ayarı eksik / tanınmayan: "Defter seçilmemiş" + M2448 metni; Onayla yok; ayar seçilince yenile → onaylanır |
| H3E-5 | Önizlemeden sonra Tanımlar'da defter değişir → Onayla M2441 «bayat»; ekran yeni önizlemeyi gösterir; hiçbir şey yazılmamış (sunucu tabloları) |
| H3E-6 | "Değişti" taslak: gerekçeyle reddedilir; Onayla yok; hazırlayan gözden geçirince onaylanabilir |
| H3E-7 | Red gerekçesiz gönderilmez; gerekçeyle reddedilir; paylar serbest (232 T1'de bekleyen geri gelir) |
| H3E-8 | Yanıt kaybı (onay ve red): şerit, "Sonucu doğrula" ilk sonucu getirir; tek fiş; yenileme / sekme kapatma sonrası kayıt durur |
| H3E-9 | İki cihaz aynı hakedişi onaylar: biri kesin, öteki M2440 metni (fiş no); tek cari satırı |
| H3E-10 | Çevrimdışı: Onayla / Reddet / Sonucu doğrula gönderilmez |
| H3E-11 | Kesin hakediş: fişteki defter gösterilir; ayar sonra değişince gösterim değişmez |
| H3E-12 | Firma / kullanıcı değişimi: başkasının belirsiz onay kaydı gösterilmez, onun oturumuyla gönderilmez (1.744.918 kalıbı) |
| H3E-13 | Tanımlar seçicisi (§4 açık nokta karara bağlanırsa): ayar yokken "seçilmedi" görünür, "Genel" görünmez |

## 10. Seçimler (benim seçimim, kararla değiştirilebilir)

1. Önizleme kendiliğinden tazelenmez; bayatı sunucu yakalar (M2434 / M2441) ve ekran o anda yeniler.
2. M2441 sonrası otomatik yeniden gönderme yok; kullanıcı yeni önizlemeyi görüp yeniden onaylar.
3. Tek düğmeyle "gözden geçir + onayla" yok (aynı kişide iki adım).
4. Tanımlar bağlantısı yalnız Tanımlar yetkisi olana.

## 11. Bu belgenin durumu

1. sürüm, 14 Aralık 2026 (9. tur). Yalnız belge; ekran kodu yok. Sunucu dayanağı `M4-3-hakedis-onay.sql` 9. tur hâli (yerel kabul
kullanıcıda). Ekran turuna geçiş kullanıcı onayıyla.

11. tur, 14 Aralık 2026: önizlemeye teslimde sabitlenen birim (kimlik + ad) ve birim başına miktar toplamı eklendi (M4-3 md5 `ef53cf86…`; tek fark `stk2_hakedis_onay_onizle`); ekran miktarı birimiyle gösterir, farklı birimleri tek toplamda birleştirmez (istemci 1.744.920). Kalan ölçümler (sekme kapat / aç, bu ekranda firma değişimi, belirsiz kayıt yokken çevrimdışı Reddet, cari tarihi, liste = sunucu) geçti: a4o-ekran 80 ✓ / 0 ✗. **Onay / red ekranları YEREL KABUL** (kullanıcının koşullu kararıyla). Ayrıntı: model2 dalı `stok-v2/model2/A4-3E-RAPOR.md` §6. Hakedişin bütünü, ödeme, canlı, main, yayın kabul edilmedi.
