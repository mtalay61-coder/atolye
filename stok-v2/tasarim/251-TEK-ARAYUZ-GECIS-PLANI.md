# 251 — Tek kullanıcı arayüzüne geçiş: mevcut menüler esas (TASLAK, 21 Aralık 2026)

Kullanıcı (21 Aralık): "İki paralel uygulama istemiyorum. Mevcut Stok, Üretim, Sipariş ve Muhasebe menülerini esas al. Tek tabloda göster:
mevcut ekran, 'yeni model' karşılığı, korunacak işlevler, yeni sunucuya bağlanacak yerler ve kaldırılacak tekrarlar. Mevcut özellikleri
sessizce çıkarma. Yeni model ekranlarını neden ayrı açtığını ve birleştirmenin hangi aşamada planlandığını belgelerden açıkla. Ardından tek
kullanıcı arayüzüne geçiş planı sun. Yeni veri modeli tasarlama, çalışan sunucuyu baştan kurma."

**Bu belge yalnız plandır.** Kod, SQL, pilot, main, yayın ve `surum.json` değişmedi. Dayanak: uygulama dalı `claude/model2-yerel` @ `b8f5075e`
(istemci 1.744.978), bu daldaki 220 / 221 / 222 / 224 / 241 / 242 / 250 ve `stok-v2/model2/A1E-RAPOR.md`.
Etiketler: **koddan** = kaynak okunarak bulundu, çalıştırılmadı; **ölçüldü** = bir sınamada görüldü (dosyası yazılı); **ölçülmedi**;
**seçim** = Claude'un önerisi; **karar** = kullanıcıya ait.

---

## 1. Yeni model ekranları neden ayrı açıldı? (belgelerden)

1. **İlk plan ayrı değildi.** 222 §2 (12 Aralık, 1. sürüm) A1-E ekranlarını mevcut düzene yerleştiriyordu:
   - Depolar → Tanımlar › Ürün › "Depolar" alt sekmesi (E1).
   - Birimler → Tanımlar › Birimler'in altında (E2).
   - Nedenler → aynı yerde (E3).
   - Ürün stok ayarı → ürün kartında bölüm (E4).
   - Yalnız fiş girişi ve fiş listesi yeni bir menü öğesiydi (E5 / E6). Gerekçe: bugünkü "Stok Girişi" eski yolu yazıyor ve Fişler ekranı
     para fişlerini de taşıyor.
2. **Uygulamada tek modüle toplandı — Claude'un sapması.** `A1E-RAPOR.md` "Planlanan yerden sapma (gerekçeli)" iki gerekçe yazıyor:
   - "130 / 160 ve menü altın çıktılarına dokunmamak".
   - "model kurulu değilken uygulamanın tümüyle bugünkü gibi kalması".
   - Aynı yerde: "Yerleşim geçiş sırasında yeniden düşünülebilir."
3. **Kullanıcı bunu yalnız yerel düzen olarak kabul etti.** A1E-RAPOR §7: "Tek modülde toplama yerelde kabul edilebilir; nihai ekran
   yerleşimi henüz kesinleşmiş sayılmasın." Aynı çekince 223 (A2) ve 224 (A2-E: "tek modül genişler; nihai yerleşim kesinleşmiş sayılmaz")
   belgelerinde tekrarlandı.
4. **Sonraki dilimler aynı modüle eklendi.**
   - A5 satış sevki (242 §7.2): asıl plan "sipariş detayındaki sevk paneli" idi. Sekme yapıldı; gerekçe "Model 2 ekranlarının hepsi orada;
     sipariş kartı eski modelle iç içe" (seçim).
   - A3 üretim, A4 ücret / hakediş ve dilim 8 fatura da aynı modüle girdi. Bugün modülde 20'ye yakın sekme var
     (`src/158-stk2-ekran.jsx` satır 524–531).
5. **Birleştirmenin aşaması: hiçbir fazda yok.**
   - 222 E2 birim listelerinin birleşmesini "geçiş işi (A7)" diye bıraktı.
   - A7 (221) yalnız sınama ve kesim provasıydı. K-T1 ile (D1'le başlama) "eski istemciyle yan yana çalışma" ve kesim provası çıkarıldı
     (241 X-4 / X-5).
   - 250'nin F-1 … F-8 fazlarında ekran birleştirme adımı yok.
   - **Sonuç:** birleştirme ertelendi ama hiçbir plana yazılmadı. Bu bir plan açığıdır; bu belge onu kapatmayı önerir.
6. **D1'de bunun bugünkü sonucu (koddan + 241 §10.8.2):**
   - D1'de eski stok yazan 31 giriş noktası kapalı: sunucu `stk2_eski_yol_koru` (M2003 / M2080 / M2402) ve istemci 943 `eskiYolD1Kapali`.
     Bu noktalar arasında Stok Girişi, Sevkiyat, üretim teslim / İşi Ver, Numune, renk kodla ve ürünlü cari fişi var.
   - Kullanıcı bu ekranları görüyor ama kayıt açık bir ret iletisiyle duruyor. İşin kendisi "Stok (yeni model)" altında yapılıyor.
   - Mevcut stok görünümlerinin hiçbiri yeni bakiyeyi (`stk2_bakiye_v`) okumuyor. `grep stk2` 010 / 012 / 020 / 045 / 060 / 152 / 233'te
     boş (koddan).
   - Çıkarım: temiz D1 kurulumunda Stok / Ürün Stok / Depo ekranları yeni modelin stoğunu göstermez. **Ölçülmedi.**

## 2. Eşleme tablosu (mevcut menüler esas)

"Bağlı" = mevcut ekranın D1 dalı bugün zaten yeni sunucuyu çağırıyor (koddan).

| Mevcut ekran (menü › öğe, kaynak) | Yeni model karşılığı (sunucu / bugünkü sekme) | Korunacak işlevler (çıkarılmaz) | Yeni sunucuya bağlanacak yer | Kaldırılacak tekrar |
|---|---|---|---|---|
| Depo › **Stok** (152; Stok Girişi 150; ürün kartı 160 başlangıç stoğu / "Farkı açılış hareketi") | `stk2_fis_yaz` GİR / ÇIK / TRF / ACL; `stk2_bakiye_v`. Sekmeler: Yeni fiş, Açılış stoğu, Depo bakiyesi | Liste, arama, süzgeç, renk × beden matrisi, min stok, barkod, ürün kartı, Excel, görseller | Miktar sütunları D1'de `stk2_bakiye_v`'den, depo kırılımıyla. Stok Girişi formu → GİR / ÇIK / TRF. Başlangıç stoğu ve açılış farkı → ACL (Yönetici) | Modüldeki ayrı "Yeni fiş", "Açılış stoğu" ve "Depo bakiyesi" sekmeleri. Stok Girişi'nin D1'de ret veren eski dalı |
| Depo › **Ürün Stok** (233 `MamulDeposu`) | `stk2_bakiye_v` + ayırma (tahsis) | Sipariş / üretim / koli bağlantıları, ürüne git | Mamul bakiyesi ve ayrılmış miktar D1'de yeni görünümlerden | D1'de eski türetilmiş stok hesabı (012) |
| Depo › **Depo** (rezervasyon ekranı, 020) | İhtiyaçlar (ayırma), Bekleyenler (yolda). `stk2` ayırma / çözme / devir | İhtiyaç listesi, siparişe / üretime git | D1'de liste `uretim_ihtiyac` + tahsis + yolda görünümlerinden; Ayır / Çöz düğmeleri buradan | 020 FIFO "rezerve" hesabı (220 §2 "kaldırılacak"). Modüldeki İhtiyaçlar / Bekleyenler sekmeleri |
| Depo › **Fiyat Listesi** (157) | — (stok modeliyle ilgisi yok) | Tamamı | Yok (7b-2 sunucu koruması zaten bağlı) | Yok |
| Depo › **Paketleme** (315, koliler 092 / 237) | **Karşılık YOK.** Satış birimi / koli dağılımı, çeki listesi ve ambalaj tüketimi (AMB) 242 §5'te kapsam dışı | Koli oluşturma, koli matrisi, koli ve kutu etiketleri | Karar K-U1 | Yok — karar gelmeden dokunulmaz |
| Depo › **Sevkiyat** (238 / 239 `SevkiyatMerkezi`) | `stk2` satış sevki (M5). Sekme: Satış sevki | Okutma, koli gruplama, irsaliye yazdırma, plaka / şoför / koli sayısı | D1'de irsaliye → `stk2` sevk (159-stk2-sevk akışı bu ekrana) | Modüldeki "Satış sevki" sekmesi; eski `fis_kes` sevk dalı. **Eksik:** müşteri iadesi, sevk tartımı (242 §5) → karar K-U2 |
| Depo › **Alış / Satış** (239 `AlisSatisEkrani`, 255 `StokFisiFormu`) | Mal kabul (ALG), Satış sevki, Faturalar (M8). Ürünlü cari fişi D1'de kapalı (M2080) | Ürünsüz alış / satış (para fişi) — D1'de çalışıyor (943: para ailesi geçer) | Ürünlü satır D1'de mal kabul / sevk + fatura akışına | Ürünlü cari fişinin D1'de ret veren dalı |
| Depo › **Stok (yeni model)** (158 / 159) | — | Bütün işlevleri yukarıdaki ve aşağıdaki satırlara taşınır | — | **Menü öğesinin kendisi** (son faz) |
| Üretim › **Üretim** (300 / 310 kart; 079 teslim; 080 İşi Ver; 305 teslim formu; 076 silme) | `stk2` üretim (M3): başlat, UST İşi Ver, TÜK / İAD Teslim Al, malzeme hesabı. Sekmeler: Üretime başlat, İşi Ver, Teslim Al, Malzeme hesabı | Emir listesi, kart, proses ilerlemesi, personel ataması, iş vermeyi iptal et, yazdırma | **Bağlı:** yeni emrin ilk ilerlemesi (080), plan geri alma (310 / 076). **Bağlanacak:** kartın Başlat / İşi Ver / Teslim Al / malzeme bölümü D1'de `stk2` işlevlerine | Modüldeki dört üretim sekmesi; 079 / 080 eski teslim ve iş verme dallarının D1 ret yolu |
| Üretim › **Üretim Raporu** (276) | — | Tamamı | **Ölçülmedi:** D1'de proses / teslim verisinin rapora doğru düşüp düşmediği. U0'da ölçülür | Ölçüme göre |
| Üretim › **Modelhane** (390) + ürün kartı reçetesi (055 / 160) | `stk2_recete_dogrula` / ön denetim. Sekme: Reçete doğrulama | Reçete düzenleme, gruplama | **Bağlı:** ön denetim (390 / 055 / 160) | Modüldeki "Reçete doğrulama" sekmesi (reçete ekranına) |
| Üretim — **üretim tanımları** (adımlar) | Sekme: Üretim tanımları | — | Tanımlar ekranına (Prosesler yanına) | Modül sekmesi |
| **Planlama** (078 / 335) | `stk2_uretim_planla` (M10) + satın alma planla | Tamamı | **Bağlı** (D1 karışık onay tek işlem, belirsiz sonuç şeridi) | Yok |
| Siparişler › **Sipariş** (325 / 340; iptal 088; teklif 326) | Kalem eşleme, ayırma, sevk (M5), iptal (D1) | Liste, kart, kalemler, beden, teklif, ödeme | **Bağlı:** kalem eşleme (325), iptal / silme kararı (088 / 340). **Bağlanacak:** kartta sevk paneli + ayırma (242'nin asıl planı); "karşılanan" göstergesi (D1'de eski sütun güncellenmiyor, 242 §5) | Modülde sevk için ayrı sipariş seçme |
| Siparişler › **Alış Siparişi** (220; kart 340) | Mal kabul (ALG), yolda bağı. Sekmeler: Mal kabul, Bekleyenler | Satın alma planı (bağlı, M7b2b), liste, kart | Kartta "Mal kabul" D1'de `stk2` kabul; yoldaki miktar yolda bağından | Alış kalemindeki `rezervasyonlar` jsonb dağıtım gösterimi (D1); modüldeki Mal kabul sekmesi |
| Finans › **Fişler** (250) | `stk2` stok fişleri + M8 faturalar. Sekmeler: Fişler, Faturalar | Para fişleri, süzgeçler, gizli toplam davranışı | Tek liste: stok fişi / fatura / para fişi türe göre süzgeçle (222 E6: "iki defteri ortak listede göstermek A4 ile gelir") | Modüldeki "Fişler" ve "Faturalar" sekmeleri |
| **Fatura** penceresi (277) | M8 fatura (159-stk2-fatura), E-1 düzeltme (M9) | Yazdırma, e-fatura alanları | D1'de fatura hazırlama / onay / iptal / düzeltme bu pencereden | Eski fatura yazma yolu (yeni projede `eski-faturalar-yazma-kapat` ile zaten kapalı) |
| Finans › **Cari, Ödeme & Tahsilat, Kasa & Banka, Çek & Senet, Mutabakat, Finans Raporu, Gelir / Gider** | — (para yolu; M12 / M13 / M21 bağlı) | Tamamı | Yok. Cari ekstreye M8 fatura satırları zaten düşüyor (D8-c ölçüldü) | Yok |
| Cari › **personel kartı** (272) + maaş tahakkuku (096) | A4 ücret / işçilik / hakediş (M4…M4-5), 7a (M11). Sekmeler: Ücret önerileri, Ücret tanımları, İşçilik, Hakediş taslak / sınıf / onay / düzeltme | Personel bilgileri, maaş tahakkuku | Hakediş ve ücret ekranları için yer: karar K-U5 | Modüldeki 7–8 ücret / hakediş sekmesi |
| **Tanımlar** (130) / ürün kartı (160) | `stk2` depo / birim / dönüşüm / neden tanımları, ürün stok ayarı. Sekme: Tanımlar | Mevcut tanım listeleri | 222'nin asıl yeri: depolar, birimler, nedenler → Tanımlar (E1–E3); ürün stok ayarı → ürün kartı (E4) | Modüldeki "Tanımlar" sekmesi; iki birim listesi (E2: eski ad listesi + yeni kimlikli liste) — birleşme karar K-U4 |

**D1'de bugün kapalı, karşılığı henüz olmayan işlevler** (sessizce çıkarılmaz; U0'da satır satır listelenir):
- Paketleme / koli stok etkisi, çeki listesi, AMB (242 §5).
- Müşteri iadesi, sevk tartımı (242 §5).
- Sayım (SAY; 222 2. sürüm "sonraya kaldı").
- Numune, renk kodla ve diğer 31 noktadan karşılığı olmayanlar (241 §10.8.2 listesi).

## 3. Geçiş planı (seçim; her faz ayrı onay)

**İlkeler:**
- Mevcut menüler ve sekme anahtarları kalır. İş, bugün olduğu yerde yapılır.
- 158 / 159'daki bileşenler **yeniden yazılmaz**; mevcut ekranların içine gömülür ya da oradan açılır. Sunucu çağrıları, kimlik kuralları,
  belirsiz sonuç ve sahiplik davranışı aynen taşınır.
- **Sunucu değişmez** (yeni veri modeli yok, M1…M21 aynı). Bir ekranın gereken görünümü / işlevi yoksa faz durur ve raporlanır;
  sunucuya ek ayrı onaydır.
- Çevrimdışı kilit (v1.557), Jut (v1.556), S-3 ve b3a gevşetilmez.
- Bir eski dal, ancak yerine gelen yol aynı ekranda ölçüldükten sonra kaldırılır. Bir işlevin karşılığı yoksa ekran açık bir iletiyle
  durur ve karar listesine girer; sessizce gizlenmez.
- Model kurulu değilken (D0) davranış bugünküyle aynı kalır (seçim: geri dönüş ve eski istemci uyumu için). D0 dalının tamamen
  kaldırılması ayrı karar (K-U6).

| Faz | İş | Çıkış ölçütü |
|---|---|---|
| **U0** Envanter ölçümü (kod yok) | Taze `kur.sh` D1 tabanında her satırın bugünkü davranışını ölç: ekran ne gösteriyor, yazma ne yapıyor, ret mi. 31 giriş noktasını karşılığı var / yok diye listele. Üretim Raporu ve Ürün Stok'u ölç | Ölçülmüş tablo + K-U1…K-U6 karar listesi |
| **U1** Okuma birleştirme (yalnız okuma) | D1'de Stok, Ürün Stok, Depo, sipariş "karşılanan", alış "yolda" bilgisini yeni görünümlerden göster | Aynı ürün için eski ekran = modül bakiyesi (ekran sınaması); D0 senaryoları AYNI |
| **U2** Stok menüsü + Tanımlar | Stok Girişi → GİR / ÇIK / TRF; başlangıç / açılış → ACL; depolar, birimler, nedenler → Tanımlar; ürün stok ayarı → ürün kartı; Fişler'e stok fişi süzgeci | Modüldeki karşılık sekmeleri aynı sınamalarla mevcut ekranda geçer (a1e-ekran eşdeğeri) |
| **U3** Sipariş + Sevkiyat + Alış / Satış | Satış kartında sevk + ayırma paneli, Sevkiyat'ta irsaliye, alış kartında mal kabul, ürünlü fişi kabul / sevk / faturaya yönlendirme | e8-zincir eşdeğeri mevcut ekranlardan; sevk / kabul geri alma |
| **U4** Üretim | Kartta Başlat / İşi Ver / Teslim Al / malzeme; reçete doğrulama → Modelhane / ürün kartı; üretim tanımları → Tanımlar | Birleşik üretim zinciri (A4-K1 eşdeğeri) mevcut ekranlardan |
| **U5** Muhasebe | Fatura penceresi M8 / M9 yoluna; ücret / hakediş K-U5'teki yere | D8-c ve hakediş ekran sınamaları yeni yerde |
| **U6** Kapanış | "Stok (yeni model)" menüsünü kaldır; D1'deki ret dallarından karşılığı gelenleri kaldır; altınları güncelle; tam regresyon | Menüde yeni model öğesi yok; `./yap.sh` temiz, senaryolar AYNI; karşılığı olmayan her işlev karar listesinde |

**Sıra ve 250 ile ilişki (seçim):**
- U0 hemen yapılabilir.
- U1–U6, 250 F-4'ten (pilot kullanımı) önce bitmeli. Dar kullanıcılar pilotta iki arayüzle karşılaşmasın.
- Her faz kendi istemci sürümü, hedefli sınaması ve tam regresyonuyla gelir. Pilota yalnız sabit paketle gider.

## 4. Açık kararlar (kullanıcı; bu belgeyle verilmiş sayılmaz)

| No | Konu | Seçenekler |
|---|---|---|
| K-U1 | Paketleme / koli / çeki / AMB (karşılık yok) | (a) D1'de koli kaydı ve etiket çalışır, stok etkisi olmaz; (b) 220 §3.11'deki tasarım uygulanır (sunucu işi, ayrı onay); (c) D1'de açık iletiyle kapalı kalır |
| K-U2 | Müşteri iadesi, sevk tartımı | (a) sonraya, açık iletiyle kapalı; (b) uygulanır (sunucu işi, ayrı onay) |
| K-U3 | Sayım (SAY) | (a) sonraya; (b) U2'ye eklenir (sunucu işi, ayrı onay) |
| K-U4 | İki birim listesi | (a) D1'de yalnız kimlikli liste, eski ad listesi salt okur; (b) ikisi de görünür, eşleme önerisiyle |
| K-U5 | Ücret / hakediş ekranlarının yeri | (a) Üretim menüsüne "Hakediş" öğesi; (b) Finans menüsüne; (c) personel kartının içinde |
| K-U6 | D0 dalı | (a) U6'dan sonra da kalır (eski kurulum / geri dönüş); (b) yayından sonra kaldırılır |

Bu kayıt arayüz birleştirmesinin yapıldığı ya da bir fazının başladığı iddiası değildir.

## 5. U0 ölçüm sonucu (21 Aralık; yalnız yerel; kod değişmedi)

**Ne ölçüldü, nasıl:**
- Betik: `test/temiz-kurulum/u0-envanter.js` (model2 dalı). Çıktı: `test/temiz-kurulum/cikti/u0-envanter.txt`.
- Taban: taze `kur.sh` kurulumu, açık dönem D1. İstemci 1.744.978 test paketi, Chromium, kullanıcı Yönetici, gerçek PostgreSQL köprüsü.
- Tohum, yeni model sunucu işlevleriyle oturumlu yazıldı:
  - mamul "U0 Ayakkabı" Siyah / 40, Mamul Depo'ya GİR 50;
  - satış siparişi SS-U0 (20 çift, kalem `ek.stk2` ile eşli);
  - ihtiyaç açıldı, AYR 20.
- Sunucudaki gerçek: depoda 50, ayrılmış 20, serbest 30. Eski `stk_hareket` satırı 0.
- Tohumda bir adım reddedildi: hammadde "U0 Deri" varyantı (KR070, renk kimliği kayıtlı değil — betikteki tanım eksikliği). Hammadde kartı var, stoğu yok. Hammadde bakiyesi ölçülmedi.
- Koşu sonucu: rc=0, 4 ✓ / 0 ✗. ✓'lar yalnız düzeneği doğrular (D1, tohum, menü, sayfa hatası yok). Aşağıdaki satırlar gözlemdir, geçti / kaldı değildir.

### 5.1 Okuma: D1'de aynı ürün için ekranlar ne gösteriyor

| Ekran | Ekranda görülen | Sunucudaki gerçek | Sonuç |
|---|---|---|---|
| Depo › Stok | Yalnız hammadde listesi ("U0 Deri 0"); mamul bu ekranda yok | Hammadde stoğu yok | Bu tohumla fark ölçülmedi (hammadde girişi kurulamadı) |
| Depo › Ürün Stok | "U0 Ayakkabı … 0"; stok değeri 0,00 ₺ | 50 | **Yanlış: 0 gösteriyor** (eski türetilmiş hesap; yeni hareketler buraya düşmüyor) |
| Depo › Depo (rezervasyon) | U0 Ayakkabı: stok "—", ayrılan "—", serbest "—", "✓ karşılandı" | depoda 50, ayrılmış 20 | **Yanlış: ayırma ve stok görünmüyor**; "karşılandı" ibaresi neye dayandığı ölçülmedi |
| Siparişler › Sipariş | Liste açılışta süzgeçli ("Bu filtre/aramayla eşleşen satış siparişi yok", tohumun tarihi boş). "Tümünü göster" ile: "SS-U0 — 1 kalem · 20 adet · Teslim: — · Onaylandı · Planlanacak" | 20'nin 20'si ayrılmış | **Ayırma görünmüyor**; kalem "Planlanacak" görünüyor |
| Üretim › Üretim Raporu | U0 Ayakkabı yok | Tohumda üretim yok | **Ölçülmedi** (üretimli tohum gerekir) |
| Stok (yeni model) › Depo bakiyesi | "Mamul Depo · U0 Ayakkabı / Siyah / 40 · 50 · 20 · 30" | 50 / 20 / 30 | Doğru |

Özet: D1'de yeni modelin bakiyesini ve ayırmasını bugün yalnız "Stok (yeni model)" ekranı doğru gösteriyor. Mevcut Ürün Stok, Depo ve Sipariş ekranları aynı ürün için 0 ya da boş gösteriyor. Bu, U1'in (okuma birleştirme) neden ilk iş olduğunu ölçüyle gösterir.

### 5.2 Yazma: D1'de eski yazma mekanizmaları ne yapıyor

Her mekanizma, test paketinin dışa açtığı işlevle sayfa içinden bir kez çağrıldı. Ekran düğmesiyle değil; aşağıdaki "giriş noktaları" bu işlevleri çağırır (koddan).

| Mekanizma | Sonuç | Sunucuya istek | Sunucu sayıları (önce → sonra) | Tarayıcı belleği |
|---|---|---|---|---|
| Y-A `fisKesGonder`, stok ailesi | Ret, istemci kapısı (943): "Yeni stok modeli açık: bu eski stok fişi yolu kapalı. İşlemi «Stok (yeni model)» ekranından yapın … Hiçbir şey kaydedilmedi." | Yok | `stk_fis` 0→0, `stok_rezervasyonlari` 0→0, `stk2_fis` 2→2 | Değişmedi |
| Y-B `v2KopruGonder` (hareket satırlı) | Kalıcı ret KR009: "Fiş defterinde hareketler bu yoldan değiştirilemez — fiş kaydını kullanın." D1'den bağımsız | Yok | Değişmedi | Doğrudan çağrıda değişmedi. İletideki "yerel kayıt inceleme için korundu" çağıran yolun işi; bu ölçümde o yol yürütülmedi |
| Y-C `tabloYaz` `stok_rezervasyonlari` | İşlev atmadan döndü: `ok:false`, `kaliciRet:true`, kod M2003 ("Eski stok yolu kapalı: açık dönem D1") — **sunucu tetiği reddetti, istemci kapısı yok** | Var: `stok_rezervasyonlari`, `gunluk` | Değişmedi | Bekleyen / inceleme anahtarları büyüdü (`bekleyen:inceleme` 0→382 bayt): reddedilen yazma inceleme kaydına düştü |

Ölçülmeyenler:
- `fis_iptal` / `sunucuFisiniIptalEt` (fiş geri alma; 076 üretim silme ve 080 iş verme geri alması da çağırıyor). İstemci kapısı yok (koddan); D1 sonucu ölçülmedi.
- `saveStok` ile ürün kartı yazımları (kod / barkod tamamlama, özel kod birleştirme, mobil düzen). Hareket satırı taşıyıp taşımadıkları ölçülmedi.
- Para fişleri (`paraFisiKes`): stok değil; 943 kapısı para ailesini geçiriyor (koddan).

### 5.3 Giriş noktaları (koddan yeniden kuruldu) ve karşılıkları

241 §10.8.2'deki "31 giriş noktası" belgede yalnız özet olarak var; tam liste yok. Aşağıdaki liste 978 kaynağındaki çağrı yerlerinden kuruldu ve o 31 ile birebir eşleştirilmedi.

| # | Giriş noktası (ekran / kaynak) | Mekanizma | D1'de bugün | Yeni model karşılığı |
|---|---|---|---|---|
| 1 | Stok / Ürün Stok: yeni ürün açılış stoğu satırı (152) | `stokFisiKes` → Y-A | Ret (istemci) | Var: ACL (Açılış stoğu) |
| 2 | Stok: defter düzeltmesi (152) | Y-A | Ret (istemci) | Var: GİR / ÇIK. Sayım (SAY) yok → K-U3 |
| 3 | Stok: stok düzeltme (152) | Y-A | Ret (istemci) | Var: GİR / ÇIK. SAY yok → K-U3 |
| 4 | Tanımlar › Bakım: açılış fişi (`acilisFisiKes`) | Y-A | Ret (istemci) | Var: ACL |
| 5 | Modelhane: numune üret (`numuneUret`) | Y-A | Ret (istemci) | **Yok** (158 / 159'da numune yok) → yeni karar K-U7 |
| 6 | Üretim: İşi Ver (080 `useProsesVer`) | Y-A + Y-C | Ret | Var: UST İşi Ver |
| 7 | Üretim: Teslim Al (079 `useUretimTeslim`) | Y-A + Y-C | Ret | Var: Teslim Al (TÜK / İAD) |
| 8 | Sipariş / Alış siparişi: gerçekleştir (081 `useSiparisTeslim`) | Y-A | Ret (istemci) | Var: satış sevki / mal kabul |
| 9 | Sevkiyat (`SevkiyatMerkezi`, 089 `stokFisiKaydet`) | Y-A | Ret (istemci) | Var: satış sevki. Müşteri iadesi, tartım yok → K-U2 |
| 10 | Alış / Satış ürünlü fiş (`AlisSatisEkrani`) | Y-A | Ret (istemci) | Var: mal kabul / sevk + fatura |
| 11 | Fiş pencereleri (100-app, `stokFisiKaydet`) | Y-A | Ret (istemci; çıkarım: ürünlü satırda) | Var: türe göre GİR / ÇIK / sevk / kabul |
| 12 | Planlama eski dalı (078-planlama) | Y-C | Sunucu reddi M2003, inceleme kaydı | Var: `stk2_uretim_planla` (D1 dalı zaten bağlı) |
| 13 | Fiş kesme rezervasyonu (078-fis-kes) | Y-C | Sunucu reddi M2003, inceleme kaydı | Var: AYR / ÇÖZ |
| 14 | Teslim / iş verme rezervasyonu (079 iki yer, 080) | Y-C | Sunucu reddi M2003, inceleme kaydı | Var: AYR / ÇÖZ / DEV |
| 15 | Ürün / renk ad değiştirme (082, üç yer) | Y-C | Sunucu reddi M2003, inceleme kaydı (çıkarım: aynı yol) | Gerek yok (çıkarım: yeni model kimlikle bağlı, adla değil). Ölçülmedi |
| 16 | Üretim silme (076) | Y-C + fiş iptali | Y-C reddi; iptal ölçülmedi | Var: plan / üretim geri alma (bağlı) |
| 17 | Ürün listesi eşitlemesi (köprü) | Y-B | Kalıcı ret KR009 | Var: fiş yolları |
| 18 | Fiş geri alma (`fisIptalGonder`) | fiş iptali | Ölçülmedi | Var: yeni model geri alma işlevleri |

**Not (çıkarım, ölçülmedi):** 12–16'da kullanıcı bir işlem yaptığında ekran ret görmeyebilir. İşlev atmadan `ok:false` dönüyor ve kayıt incelemeye düşüyor; bunu çağıran ekranın bunu nasıl gösterdiği ekran düğmesiyle ölçülmedi.

### 5.4 U0'dan çıkan karar listesi

- K-U1…K-U6 §4'teki gibi açık.
- **K-U7 (yeni):** Modelhane numune üretimi. Seçenekler: (a) D1'de açık iletiyle kapalı kalır; (b) numune yeni modelde bir fiş türüyle yapılır (sunucu işi, ayrı onay).
- **K-U8 (yeni):** 12–16'daki eski rezervasyon yazmaları. Seçenekler: (a) U1–U4'te ilgili ekran yeni yola bağlanınca eski çağrı D1'de hiç yapılmaz; (b) bundan önce bir istemci kapısı eklenir, ret açık iletiyle görünür. Bu, Jut / bekleyen defter davranışını gevşetmez; kaydın incelemeye düşmesini önler.

**U0'nun açık bıraktıkları:** Üretim Raporu, hammadde bakiyesi, fiş iptali ve `saveStok` yolları ölçülmedi. Bunlar U1 / U4 ölçümüne girer.

Bu kayıt arayüz birleştirmesinin ya da U1'in başladığı iddiası değildir.

## 6. U1 okuma birleştirme (21 Aralık; istemci 1.744.979; yalnız yerel)

**Ne yapıldı (kod):**
- Yeni parça `src/045b-stk2-okuma.jsx`. Model kurulu ve açık dönem D1 iken bir okuma deposu kurar. Kaynaklar:
  - `stk2_depo_durum_v`: varyant başına depoda, ayrılmış ve serbest; bütün depoların toplamı.
  - `stk2_ihtiyac_v`: ihtiyaç başına miktar, ayrılan, yolda, eksik ve sevk edilen.
  - `stk2_yolda_v`: alış kalemine bağlı yoldaki miktar.
  - Hiçbir şey yazmaz. Sunucu değişmedi.
- Eski kayıt (ürün, renk adı, beden adı), 045 `kimlikVaryantBul` ile varyant kimliğine çözülür. Bu, kalem eşlemesiyle aynı kuraldır. Aynı adlı birden çok varyant ya da kimlik yoksa eşleşme yok sayılır: ekran 0 gösterir ve şerit sayıyı söyler. Ad benzerliğiyle tahmin yapılmaz.
- Okuma, D1 sayısı gösteren ekranlara her geçişte yenilenir: Stok, Ürün Stok, Depo, Sipariş, Alış siparişi. Şeritte ayrıca "Yenile" düğmesi var. Sürekli yoklama yok (seçim).
- **Stok + Ürün Stok** (152) ve **Depo** (230) bileşenlerine ekrana özel bir kopya gider (`stk2UrunGorunumu`). Varyant miktarı = yeni modelin "depoda" toplamı.
- **`stokDurumu` / `rezervasyonKarsilama`** (020) D1'de görünümden döner:
  - stok = depoda, rezerve = ayrılmış, serbest = serbest;
  - talep = açık ihtiyaçlar;
  - yolda = yalnız ihtiyaca bağlı alım.
  - Bu hesabı dört yer kullanıyor: stok listesi satırı (155), ürün kartı stok tablosu (160), Depo › rezervasyon (230), Depo › okut (236).
  - Eski rezervasyon defterinin ilk-giren-ilk-karşılanır dağıtımı D1'de çalışmaz.
- **Sipariş listesi ve kartı** (330 / 340): D1'de yeni rozet.
  - Satış siparişinde "ayrılan · sevk · eksik", alış siparişinde "yolda (bağlı)".
  - Eski "Tam karşılandı / Eksik var" rozeti silinmedi; yanında duruyor.
- **Kayıt kapısı**, yeni model sayısının eski kayda sızmasını engeller. `varyantlar.miktar` eski bir sütun ve D1 tetiği o tabloyu korumuyor. İki koruma var:
  - (a) 100 `saveStok` başında `stk2GorunumuSoy`: değişmeden dönen ürün asıl nesneye döner; düzenlenmiş kopyada asıl miktar geri konur ve görünümün eklediği varyant atılır.
  - (b) 035 `varyantlar` satırında `stk2VaryantAsilMiktar`.
- D0'da ya da model yokken depo "kapalı" kalır: hiçbir okuma yapılmaz, bütün işlevler bugünkü sonucu verir.

**Ölçüm (taze `kur.sh`, D1, Chromium, Yönetici):** `test/temiz-kurulum/u1-okuma.js` → `cikti/u1-okuma.txt`, 14 ✓ / 0 ✗.

| Ölçüt | Sonuç |
|---|---|
| U1-1 Ürün Stok: 50, "20 rezerve", stok değeri 12.500 ₺, şerit açık | GEÇTİ (979'dan önce 0 ve 0,00 ₺ idi; §5.1) |
| U1-2 Depo › rezervasyon: stok 50 · ayrılan 20 · serbest 30 · talep 20 | GEÇTİ (önce "—") |
| U1-3 Sipariş listesi: "ayrılan 20 · sevk 0 · eksik 0" | GEÇTİ |
| U1-4 Sunucuda GİR +5 → "Yenile" → 55; Depo'ya geçiş → 55 · 20 · 35 | GEÇTİ |
| U1-5 Ekran gezilerinde ürün / varyant yazma isteği yok; `varyantlar.miktar` değişmedi | GEÇTİ |
| U1-6 Stok modülünün kendi kayıt işlevi, görünüm kopyasıyla (ürün kartı güncellemesinin yaptığı `{...ürün, ...alan}`) → ad yazıldı, `varyantlar.miktar` 0 kaldı (55 yazılmadı) | GEÇTİ. Not: düğmeyle değil, bileşenin prop'una React ağacından erişilerek ölçüldü |

- Birim testi: `test/birim-stk2-okuma.js`, 28 ✓. Kapsadığı durumlar: kapalı / açık / hata, görünüm, kayıt kapısı, D1 stok durumu, sipariş özetleri.
- Tam regresyon (yerel, 1.744.979, `KOSU_IS=6 ./test/kosu.sh`): rc=0; birim testleri TEMİZ/TAMAM (`birim-stk2-okuma` dahil); tarayıcı senaryoları 287 AYNI, 0 FARKLI. Pilotta ölçülmedi.

**U1'in kapsamadıkları (açık; sessizce bırakılmadı):**
- **İhtiyaca bağlı olmayan bekleyen alış** D1 hesabında yolda sayılmıyor. Yeni modelde böyle bir alışın görünümü yok. Depo şeridi bunu yazıyor.
- **Alış siparişi "yolda" rozeti ölçülmedi.** Tohumda bağlı alış yoktu. Yalnız birim testiyle sınandı.
- **Hâlâ eski stoğu okuyan ekranlar:** fiş pencereleri, Sevkiyat, Alış / Satış, Planlama ve hammadde ihtiyacı (`mrpHesapla`, 235), Paketleme, Üretim ekranları, Depo › mamul sekmesi (233). Son ikisinde stok sütunu artık yeni model; talep, kolide ve üretimde sütunları eski hesap. Ölçülmedi. Bunlar U2–U4'te yazma yollarıyla birlikte bağlanır.
- **Eşleşmeyen renk / beden** 0 gösteriliyor, eski sayı gösterilmiyor (seçim). Bunun gerçek veride kaç satır olduğu ölçülmedi (pilot).
- **"Stok (yeni model)" menüsü duruyor.** Kaldırılması U6'da.
- **Sipariş kartındaki eski "Tam karşılandı / Eksik var" rozeti** D1'de eski sütuna bakıyor; kaldırılması U3'te ölçümle yapılacak.

Bu kayıt U1'in pilotta ölçüldüğü ya da U2'nin başladığı iddiası değildir.
