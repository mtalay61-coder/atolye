# Mamul renk / beden bağı — kapsam · Yayın planı (29 Kasım)

Bu belge iki şeyi toplar: (A) reçete ve üretimde **mamul tarafının** kimliğe bağlanması için yapılacak işin kapsamı, (B) hazır bekleyen paketlerin (S, Y, R, istemci 1.744.58) canlıya alınma sırası. Hiçbiri uygulanmadı; her adım AYRI onay ister.

## A. Mamul renk / beden bağı — kapsam

### Bugünkü durum
| Yer | Bugün | Kimlik var mı |
|---|---|---|
| Reçete satırı `mamulRenk`, `mamulBeden` | ad (metin); `mamulBeden` ayrıca "Tüm Bedenler" kapsam seçeneği | yok |
| Üretim emri `renk`, `beden_miktarlari[].beden` | ad | Paket S kurulunca `ek.renkId`, `ek.olcuIdleri {beden adı: ölçü kimliği}` |
| Sipariş kalemi `renk`, `beden` | ad | Paket S: `ek.renkId`, `ek.olcuId` |
| Tüketimde satır seçimi (079 / 080) | `r.mamulRenk === siparis.renk` ve `r.mamulBeden` → beden miktarı | adla |
| Mamul stok girişi (son proses teslimi) | `siparis.renk` + beden adı | fiş satırı mevcut varyantın kimliğiyle gidiyor (1.744.55) |
| Mamul rengi yeniden adlandırma (082) | reçete satırlarındaki `mamulRenk` metni de güncellenir | — |

Canlı envanter (sorgu 76): 221 satır; mamul bedeni 175 satırda tek aday, 46 satırda "Tüm Bedenler". Mamul rengi sınıfları aynı sorgunun M sütunlarında.

### Yapılacaklar
1. **Veri modeli (reçete satırı):** `mamulRenkId` (mamulün renk kaydı — düz renk, serbest ya da model rengi) ve `mamulOlcuId` (beden kaydı). "Tüm Bedenler" kapsamdır: `mamulOlcuId` YAZILMAZ, eksik beden sayılmaz. Yer tutucu kuralı hammadde tarafıyla aynı.
2. **Sunucu — reçete kaydı (Paket R'ye ek ya da ayrı paket M):** `rct_satir_denetle` "değişen satır" tanımına `mamulRenk`, `mamulRenkId`, `mamulBeden`, `mamulOlcuId` eklenir; kimlik kayıtlı olmalı, adıyla uyuşmalı, MAMULÜN kendi varyantlarında bulunmalı, beden mamulün Beden / Boyut grubunda olmalı. Bayat kimlik kuralı aynı.
3. **Sunucu — tüketim:** `rct_varyant_coz` satırı üretim emriyle karşılaştırır: satırın `mamulRenkId`'si emrin `ek.renkId`'siyle aynı olmalı (başka mamul renginin satırıyla düşülmez); beden satırıysa `mamulOlcuId` emrin `ek.olcuIdleri` değerlerinden biri olmalı. Uyuşmazlık → yeni kod (KR088). Önkoşul: Paket S (emirde kimlik).
4. **İstemci — reçete ekranı:** mamul rengi başlıkları / "renk ata" / kopyalama / şablon uygulama yeni satıra `mamulRenkId` yazar (`receteKimlikleriniYaz`ın mamul karşılığı; aday kümesi mamulün kendi varyantları). Aynı adlı iki mamul rengi (düz + model etiketi) ayırt edilir.
5. **İstemci — tüketim ve planlama:** satır seçimi kimlikle (`r.mamulRenkId === emrin renkId`; yoksa bugünkü ad eşleşmesi) — 079, 080, 055 (ihtiyaç), 078-planlama, 230-mrp, 310-uretimkarti, 145-recete-grupla. Kapsam denetimi (`receteKapsamEksikleri`) kimlikle.
6. **Yeniden adlandırma (082):** kimlik varsa `mamulRenk` metni yalnız gösterimdir; ad değişince kimlik korunur, satır "değişmiş" sayılmaz (sunucudaki bayat-kimlik kuralı zaten adı izler).
7. **Mevcut veriyi doldurma (AYRI adım, ayrı onay):** 175 tek adaylı beden + tek adaylı renkler doldurulabilir; belirsizler tahminle doldurulmaz, listelenir.
8. **Envanter (salt okur, önce):** mamul rengi için kesin sınıf dökümü (tek aday / birden çok / yok / model etiketi), "Tüm Bedenler" dışındaki bedenlerin emirlerdeki `ek.olcuIdleri` ile örtüşmesi.

### Riskler / kararlar
- Model rengi etiketi ("KOD - Ad1/Ad2") ad olarak değişkendir; kimlik `renkKombinasyonlari` kaydıdır — eşleme kod üzerinden (bugünkü `kimlikSecimCoz` kuralı).
- Emirde kimlik Paket S'ten gelir: S kurulmadan 3. madde çalışmaz; mevcut emirlerin doldurulması S'nin `doldur` dosyasıyla (ayrı onay).
- Eski istemci (bağ göndermeyen) hiçbir yeni denetime girmez. Yeni istemci + kimliksiz (eski) emir: **KARAR VERİLDİ (29 Kasım) — açıklayıcı mesajla durur, adla eşleştirme yok; mevcut emirler silinmez.** Paket R sürüm 4 ve istemci 1.744.59'da uygulandı (KR088).
- Tahmini büyüklük: sunucu 1 fonksiyon genişletme + 1 yeni denetim; istemci 7 dosyada satır seçimi; sınama: sunucu ~25, ekran zinciri ~8 yeni denetim.

## A-son. Mamul bağının durumu (29 Kasım)

A bölümündeki 1–6. maddeler UYGULANDI (Paket R sürüm 5–6, istemci 1.744.60–62): reçete satırı `mamulRenkId` / `mamulOlcuId`, sunucuda reçete kaydı ve tüketim denetimi (KR089), istemcide kimlikle satır seçimi, "Tüm Bedenler" kapsamı. Kimliksiz emir kararı uygulandı (KR088). **Yapılmayan:** 7 (mevcut satırları doldurma — ayrı onay) ve reçete düzenleyicisinin kendi içindeki ada göre gruplaması (kayıtlar arası bağ değil).

## B. KESİN YAYIN PLANI (29 Kasım)

**Bugün canlıda (30 Kasım, kullanıcının SQL Editor sonuçlarına göre):** sunucu K, Ö, V (+ 14 bağ onarımı) + **Paket S** (`71-s-uygula.sql` `000ab030…faecf5d7`; durum: 4 fonksiyon · 3 tetikleyici KURULU, çelişki 0) + **Paket Y** (`73-y-uygula.sql` `0018bca8…59b480820`; durum 99 KURULU) · istemci 1.744.48. Ön sayım (80): emir 0 / atama 0 / ürün 62. Kurulum öncesi yedek: gece yedeği iş akışı elle, koşu 46400882601, OneDrive `AtolyeYedek/2026-11-30-1332`, SINAMA TAMAM. + **Paket R sürüm 9** (`78-r-uygula.sql` `95513c70…4d7ffc34`; önkoşul sorgusu fis_kes / b4_teslim_denetle var, yama satırları 1 / 1; durum: tetikleyici 1, fonksiyon 4 / 4, fiş yolu evet, 7. satır 0 / 0 / 0, 8. satır sürüm 9, 99 KURULU). İstemci 1.744.71 YAYINDA DEĞİL. **Gözlemde durma koşulu (30 Kasım):** 1.744.48 reçetede hammadde rengini değiştirince satırı kimliksiz yeniden ekliyor, kopya eski renk kimliğini taşıyor → Paket R sürüm 9 KR081 ile reddetti (canlı: "Bej" / "Standart"). **Paket R GERİ ALINDI** (`78-r-geri-al.sql` `d2af0f98…67328`; durum: 0 tetikleyici, 0/4 fonksiyon, 99 KURULU DEĞİL; Y ve S evet). Geri alma sonrası: reçete 222 satır, renk kimliği dolu 220, çelişkili / kayıtsız / pasif 0 / 0 / 0; üretim emri 1, kimliksiz 0. Düzeltme: Paket R sürüm 10, ayrı dal `claude/paket-r-s10-satir-yerine` (canlıya uygulanmadı).
**Hazır, kurulu / yayında DEĞİL:** Paket S (`71-s-*`; geri alma dosyası değişti), Paket Y (`73-y-*`), Paket R sürüm 9 (`78-r-*`), yayın adayı istemci **1.744.71** (dal `claude/istemci-kimlik`), geri dönüş istemcisi **1.744.72** (dal `claude/geri-donus-1744-63`; 1.744.48'in kodu).

**İki istemcinin kesin commitleri (son inceleme).** Aday 1.744.71: dal `claude/istemci-kimlik`, commit `2c60760`. Geri dönüş 1.744.72: dal `claude/geri-donus-1744-63`, commit `5d734fe` (kaynak `main`den yalnız `src/015-sabitler.jsx` ve derlemenin ürettiği `src/.satir-haritasi.json` ile ayrılır). HTML SHA-256: 1.744.71 `14203f92a718714a32f3687b1b4cfd7edae0bd44ff659672242320952d46cd85`, 1.744.72 `3061bd72d8c1a76a63686b3989b4a24f42802099d35bc995c752a39c90367dd0`. Paket R sürüm 9: uygula `95513c7026833ab42b9aacd8d2f9773084bfc7097fc2b23a0ea1e4104d7ffc34`, geri-al `d2af0f9836cb4707ffaa4155983ee8d6741daafab7434c60c50b0f4345d67328`.

Her adım AYRI ve AÇIK onayla; bir adımın doğrulaması tamamlanmadan sonrakine geçilmez.

| # | Adım | Kim | Ne yapılır | Doğrulama (geçmezse DUR) | Geri dönüş |
|---|---|---|---|---|---|
| 0 | Ön sayım | siz, SQL Editor | `80-canli-kimliksiz-emir-salt-okur.sql` (salt okur, paket gerektirmez) | Sonucu gönderin: açık emir sayısı; B (yazılabilir) ve C (yazılamaz) sınıfları. A yalnız "kimlik alanları dolu" demektir; kimliklerin geçerliliği ve teslimin öteki koşulları bu sorguda doğrulanmaz (bkz. 82 §7) | — |
| 1 | Hazırlık | siz | Sunulan dosyaların SHA-256'sı listedekiyle aynı; `71-s`, `73-y`, `78-r` durum sorguları | Üçü de "KURULU DEĞİL"; yedek güncel | — |
| 2 | Paket S | siz | `71-s-uygula.sql` | `71-s-durum`: KURULU. Canlıdaki 1.744.48 ile gün içi işlemler ret almadan sürüyor | `71-s-geri-al.sql` |
| 3 | Paket Y | siz | `73-y-uygula.sql` | `73-y-durum`: KURULU | `73-y-geri-al.sql` |
| 4 | Paket R (sürüm 9) | siz | `78-r-uygula.sql` | `78-r-durum`: KURULU; 8. satır "sürüm 9 · oturum açmış kullanıcı sorabilir: evet"; 9. satır "evet"; 7. satır 0 / 0 / 0; **10. satır: kimliksiz emir sayısı** | `78-r-geri-al.sql` |
| 5 | Gözlem (eski istemciyle) | — | En az bir iş günü 1.744.48 + S + Y + R | Durum sorguları; reddedilen işlem yok; `80` sorgusu yeniden (S yazdıkça B azalır) | 4 → 3 → 2 sırasıyla geri alma |
| 6 | Kimliksiz emir kararı | siz | 10. satır / `80` sorgusu sıfır değilse karar: bekle (emre yapılan her yazma kimliği yazdırır), `71-s-doldur.sql` (AYRI onay, veri yazar), ya da istemci yayınını ertele | Karar verilmeden 7. adıma geçilmez | — |
| 7 | İstemci 1.744.71 | ben (PR) + siz (birleştirme onayı) | PR → main → `surum.json` 1.744.71; depoda `atolye-erp-v1.744.71.html` ve geri dönüş için `atolye-erp-v1.744.72.html` birlikte bulunur | Açılışta sürüm 1.744.71; ilk reçete düzenlemesi, ilk sipariş, ilk üretim teslimi izlenir; "İnceleme gerekiyor" şeridi boş | `surum.json` → 1.744.72 (tek satır değişiklik; uygulama düşük numaraya dönmez) |
| 8 | Gözlem | — | Birkaç iş günü | KR08x retleri beklenen mi (kimliksiz emir, bayat reçete); sorgu 77 (tüketim karşılaştırma) farkı 0 | 7'nin geri dönüşü; gerekirse 4 → 3 → 2 |
| 9 | Veri doldurma | siz | Sipariş / emir / rezervasyon (`71-s-doldur`), sonra reçete kimlikleri (hazırlanacak) | Salt okur ön sayım = doldurulan sayı | Geri alınmaz — ayrı onay, ayrı yedek |

**Bağımlılıklar (dosyalar kendileri denetler).**
- **Paket R sürüm 9** `fis_kes`i yamar (teslim beden denetimi) ve B4'ü (`b4_teslim_denetle`) önkoşul ister; geri alması `fis_kes`i birebir eski hâline döndürür. Yeni kodlar: KR091 (reçeteye bağlı tüketim yalnız teslim yolundan), KR092 (teslim edilen iş yokken tüketim), KR093 (tüketim bu teslimin beden dağılımına uymuyor; sürüm 9'da ayrıca: kısmi teslimin kalan işi elle verilen toplamı düşülen hammaddeleri `dusulenHammaddeler` listesinde birebir taşımalı, kalan teslimde listedeki hammadde tüketilmez, öteki hammadde kalan teslimin adedi kadar tüketilir).
- Kurulum sırası S → Y → R. Paket R, Paket Y (KR077'li) ve Paket S yoksa KURULMAZ.
- Geri alma sırası R → Y → S. Paket Y ve Paket S geri almaları Paket R kuruluyken DURUR ("önce 78-r-geri-al.sql").
- **İstemci 1.744.71, Paket R sürüm 9 kurulu değilken yayınlanmamalı:** istemci tüketimden önce paketi sorar, yoksa üretim teslimleri durur (denetimsiz geçmesin diye bilerek). Paket R, istemci 1.744.71 yayındayken geri alınırsa da aynı şey olur — o durumda önce istemci 1.744.72'e döndürülür.
- Geri dönüş istemcisi 1.744.72 (ve 1.744.48) reçete bağı göndermez; S + Y + R kuruluyken sınandı, paketlerle uyumlu.
- **Kısmi teslim ve geri dönüş:** 1.744.71'in açtığı kalan iş genel bayrağı da taşır; geri dönüş istemcisi (1.744.72 / 1.744.48) böyle bir kalanı teslim alırken hammadde DÜŞMEZ (1.744.48'deki eski eksik düşüm; elle verilen iki kez düşülmez). Geri dönüşten sonra bu kalan işlerin reçeteden düşülmesi gereken malzemesi eksik kalır; sayımda görünür.
- **Paket denetimi saklanmaz (1.744.71):** istemci reçeteye bağlı HER gönderimden hemen önce paketi yeniden sorar; paket, sayfa açıkken geri alınırsa o sayfa da tüketimi göndermez (ekran sınaması 5. adım). Soru ile gönderim arasındaki kısa aralık istemciden kapatılamaz — o aralıkta paket kaldırılırsa istek eski yoldan geçer. Bu aralığı sunucudaki durdurma kipi kapatır (aşağıda G2): paket kaldırılmadan önce, kuruluyken reddetmeye başlar.
- Sürüm numaraları: 1.744.63 / 1.744.65 / 1.744.68 / 1.744.70 önceki geri dönüş adaylarının, 1.744.64 / 1.744.66 / 1.744.67 / 1.744.69 önceki yayın adaylarının numaralarıydı (hiçbiri yayınlanmadı). Aday, kısmi teslimin kalanı hammadde başına (Paket R sürüm 9) ile 1.744.71; geri dönüş 1.744.72 (dal adı `claude/geri-donus-1744-63` aynı kaldı).

**GERİ DÖNÜŞ İSTEMCİSİ 1.744.72'NİN BİLİNEN AÇIĞI — tanım eşitlemesi (açıkça kabul edilerek).** 1.744.72 yayındaki 1.744.48'in kodudur; 1.744.71'deki tanım tabanı düzeltmesi (tanı: `81-YAZMA-KAPISI-SIRA-TANISI.md`) ONDA YOKTUR. Geri dönüş yapılırsa şu açık geri gelir (bugün canlıda da vardır):
- Tanımlar sunucudan okunamadan açılan cihazda (kısa bağlantı kesintisi) bekleyen tanım kaydı varsa, bağlantı gelince iki tanım işinin sırasına göre başka cihazın AYNI öğede yaptığı ad / kod değişikliği bu cihazın eski kopyasıyla SESSİZCE geri alınabilir (ölçüldü: yük altında 6 koşuda 2; çakışma şeridi çıkmaz).
- Bekleyen tanım değişikliği başka cihazınkiyle çakışırken otomatik tanım işi (işçilik gider kartı tamamlama vb.) önce çalışırsa çakışma sorulmadan bu cihazın değeri yazılır.
- Bekleyen kaydın tabanı saklanamadıysa (1,5 MB üstü / depolama hatası) yenilemeden sonra ortak kayıttaki fark sessizce sunucudakiyle değiştirilir ve kayıt başarılı sayılıp silinir.
- Stok, fiş, hareket, cari kayıtları etkilenmez; yalnız Tanımlar tek satırı. Çevrimdışı kilit ve bekleyen defter mekanizması aynıdır.
- Tanımlar'ı tek cihazdan değiştirmek bu açığı KAPATMAZ: öteki açık cihazların otomatik tanım yazmaları (bekleyen kayıt yeniden gönderme, otomatik tanım işleri) sürer. Geri dönüş süresi kısa tutulur; beklenmeyen ad / kod değişikliğinde günlükteki "Tanımlar bulutla birleştirildi (bekleyen kayıt yeniden gönderme)" kayıtlarına bakılır.
- **Kısmi teslim:** 1.744.72 kullanılırken mevcut kısmi işlerin ve kısmi tamirlerin KALAN teslimleri durdurulur, yeni kısmi teslim yapılmaz (eksik tüketimi not edip sonra düzeltmek yeterli güvence değildir; durdurma yazılımla zorlanmaz, işletme talimatıdır) — ayrıntı 82 §8.
- Bu açığı kapatan sürüm 1.744.71'dir; geri dönüşten sonra aday yeniden yayınlanacaksa numarası 1.744.72'den YÜKSEK olmalıdır (uygulama düşük numaraya dönmez).

**Geri dönüş sıraları.**
- *Yalnız istemci sorunu:* `surum.json` → 1.744.72. Sunucu paketleri kalır. Açık cihazlar bir süre 1.744.71'de çalışmaya devam edebilir (uygulama yeni sürüme açılışta ve 10 dakikadan uzun arka plandan dönünce geçer; çalışırken yalnız şerit gösterir) — paket yerinde olduğu için bu cihazların tüketimi denetimli geçer; ek adım gerekmez.
- *Sunucu paketi sorunu, istemci 1.744.48 / 1.744.72 yayındayken:* ilgili paketin geri alması (R → Y → S).
- *Paket R'nin geri alınması, istemci 1.744.71 yayındayken:* **yalnız `surum.json`'u değiştirmek YETERLİ DEĞİLDİR.** Aşağıdaki sıra bağlayıcıdır; her adım ayrı onayla:

| # | Adım | Kim | Geçme ölçütü |
|---|---|---|---|
| G1 | `surum.json` → 1.744.72 (PR → main) | ben (PR) + siz | Yeni açılan cihaz 1.744.72 açar |
| G2 | `78-r-durdur.sql` — **durdurma kipi**: paket KURULU kalır, reçeteye bağlı tüketim sunucuda KR090 ile reddedilir; `rct_surum()` 0 döner | siz | Durum: `KURULU — DURDURULDU` |
| G3 | **Açık cihazların sürümü ekrandan doğrulanır** | siz | Uygulamanın açık olduğu HER cihazda kullanıcı menüsünün altındaki sürüm satırı `v1.744.72` (gerekirse sayfa yenilenir ya da uygulama kapatılır). Doğrulanamayan cihaz varsa G4 yapılmaz. Yardımcı gözlem: `78-r-gecis-salt-okur.sql` 2. satır 0 olmalı; > 0 ise bir cihaz hâlâ yeni istemcide |
| G4 | `78-r-geri-al.sql` | siz | Durum: `KURULU DEĞİL` |

  - **G2'den itibaren geçmeyen cihazda üretim teslimi durur** — iki katmanda: 1.744.71 her gönderimden önce sorar, 0 görünce tüketimi göndermez; sormadan gönderilen istek de sunucuda KR090 ile reddedilir (paket hâlâ kurulu, eski yola düşmez). Hiçbir fiş, hareket, miktar yazılmaz. Cihaz sayfayı yenileyince 1.744.72'e geçer ve çalışmaya devam eder.
  - 1.744.72 / 1.744.48 reçete bağı göndermez: durdurma açıkken de teslimleri kabul edilir (sınandı).
  - G3'te kanıt yalnız ekrandaki sürümdür. Sunucu cihazların sürümünü kayda geçirmez (sürüm başlığı güvenlik ölçütü yapılmadı); geçiş sorgusundaki "bağsız" tüketim cihazın geçtiğini KANITLAMAZ (reçetesiz hareket, başka cihaz, hiç işlem yapmamış açık sayfa aynı görünür). Sorgu yalnız olumsuz yönde iş görür: reçete bağlı tüketim görünüyorsa bir cihaz hâlâ yeni istemcidedir. Gözden kaçan bir cihaz kalırsa G2 nedeniyle reçeteye bağlı tüketim yapamaz; G4'ten sonra da 1.744.71 her gönderimde sorar ve "paket kurulu değil" görüp durur.
  - Yarış sınandı: istemcinin paket sorusu olumlu döndükten sonra durdurma açılıp bekleyen fiş isteği gönderildiğinde sunucu KR090 verir, hiçbir kayıt ve miktar değişmez (ekran sınaması 4a; doğrudan API: D2).
  - Durdurma kipi yalnız reçeteye bağlı TÜKETİMİ durdurur; reçete kaydı denetimi (KR080–KR085, KR062) çalışmaya devam eder. Vazgeçilirse `78-r-surdur.sql` kipi kapatır.
  - 1.744.71'in durdurma sırasındaki mesajı "Sunucudaki reçete tüketim denetimi eski (sürüm ?, gereken 9)…" biçimindedir (istemci 0'ı eski sürüm sayar); işlem durur, ama metin "durduruldu" demez. İstemci sürüm numarası değişmesin diye bilerek dokunulmadı.

**Her adımda kural.** SQL Editor'de dosyanın tamamı, bir kez Run · önce durum, sonra uygula, sonra yine durum · canlıda deneme teslimi / deneme kaydı yapılmaz · G-25 deneme projesine yazılmaz · mevcut emirler silinmez, değiştirilmez · B3b, B6, Y1 açık kalır · 10001 ve deneme kartlarına dokunulmaz.

**Yayın notuna girecek bilinen sınırlar.** Aynı adlı iki kayıtta hammadde tüketim yükü adla gider, kararı sunucu reçeteden verir · reçete ölçü seçicisinde kayıt bazlı seçenek yok (kayıtta sorulur) · mevcut reçete satırlarında mamul / hammadde kimliği yazılı değil (ad tek kayda çıkıyorsa sunucu çözer; çıkmıyorsa teslim KR089 ile durur — 0. adımın reçete karşılığı olan sorgu 76'da canlıda belirsiz satır yoktu) · reddedilen varyant satırı ekranda yenilenene kadar durur · reçete miktar kutusunda Enter ile kayıt sınamada tetiklenmedi (kutudan çıkınca kaydediyor; eski kod, ayrıca bakılacak).
