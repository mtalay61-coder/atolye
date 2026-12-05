# 171 · #400 1.744.165 — KESİNTİ NOKTALARI DOĞRULAMASI (5 Aralık 2026)

**Durum: ölçüm ve tasarım. Kod değişmedi (src/ aynı, 1.744.165).** #400 ve #401 TASLAK. main, `surum.json`, yayın ve canlı kurulum yok.

Kullanıcı isteği: "Son düzeltmeyi şu kesinti noktalarında doğrula: (a) ana satır yazıldıktan sonra, alt kayıtlar tamamlanmadan tarayıcı
kapatılsın; yeniden açıldığında işlem eksiksiz ve yalnız bir kez tamamlansın. (b) İlk yazmamız işlensin, yanıt kaybolsun, ardından başka
cihaz aynı satırı değiştirsin; bizim işlemimiz yanlışlıkla geri alınmasın, diğer cihazın değişikliği de ezilmesin. (c) Bir alt kayıt
kalıcı olarak reddedilsin; diğer parçalar yazılmışken işlem başarılı gösterilmesin; eksik işlem görünür ve çözülebilir kalsın."

## 1 · Mevcut testler karşılıyor mu

Karşılamıyor. Bu yüzden yeni senaryolar yazıldı (tekrar koşu değil):

| Nokta | En yakın mevcut test | Neden karşılamıyor |
|---|---|---|
| (a) | `ekran-yanit-kaybi.js` F (`sonuc-inceleme-yanit-kaybi-F-*`) | F'de alt kayıt isteği **düşer** (hata işleyicisi çalışır, bekleyen kayıt defterine yazılır). Tarayıcı kapanınca işleyici hiç çalışmaz. |
| (b) | `birim-yazim-kimligi.js` "kimliğimiz +2 → çakışma" | Bu madde tersini sabitliyor (araya giren yazmadan sonra "çakışma"). Ana satırların ve alt kayıtların sunucudaki son hâli ölçülmüyor. |
| (c) | `senaryo-eski-yol-ret`, barkod ret | Eski yol reti reçete kapısında hiçbir şey yazılmadan duruyor; barkod reti `fis_kes` (atomik) yolunda. Ana satırlar yazıldıktan sonra gelen alt kayıt reti hiç sınanmamıştı. |

## 2 · Yeni senaryolar ve sonuçlar

Düzenek: `test/inceleme/ekran-yanit-kaybi.js` (K, KB=`Q`, J, L, M), gerçek ekran + yerel PostgreSQL, IZ=1 (her yazma isteği kimlikleriyle).
Tarayıcı kapanması gerçek: `tarayici.close()`, yeni tarayıcıda localStorage + yerel depo (IndexedDB yerine `__depo`) kapanış anındaki hâliyle
bir kez geri konur. Asılı istek sunucuya **iletilmez**, yanıt hiç dönmez. "B cihazı" ana satırı SQL ile değiştirir (not + kendi yazım kimliği,
sürüm +1). L'de test tetikleyicisi K1'in stok hareketini `KR901` ile reddeder.

İki yol ayrı ölçüldü. Hangisinin canlıda çalıştığı bu belgede **varsayılmaz**: istemci (045) `stk_ayar.fis_aktif` sütunu VARSA değerine
bakmadan fiş defteri yolunu (`fis_kes`) kullanır. 171 taramasının "0 YOL" satırı canlıda bunu gösterir.

| Kesinti | Yol | Sonuç | Kanıt (`test/inceleme/`) |
|---|---|---|---|
| (a) K: ana satırlar yazıldı, `fis_yaz` asılı, tarayıcı kapandı | eski | **AÇIK.** Sunucu: üretim "Tamamlandı/stoğa eklendi", stok hareketi 0, işçilik 0, atama açık. Kapanışta bekleyen kayıt defteri boş (`bekleyen:yazim`, `bekleyen:yazma` var). Açılışta ve 80 sn sonra kendiliğinden tamamlanmıyor, ekranda uyarı yok. Kullanıcı kodu yeniden okutunca bir kez tamamlandı (5 hareket, 1 işçilik, çift yok). | `sonuc-inceleme-kesinti-K-eski-yol-1.744.165.txt` K1–K4 |
| (a) KB: `fis_yaz` işlendi, fiş defteri girdisi (`lst_yaz`) asılı, kapandı | eski | **TAMAM.** Hareket, işçilik, atama bir kez; fiş defteri girdisi açılışta hareketlerden yeniden kuruldu. Yeniden okutma "bütün prosesler bitmiş" (çift yok). | `…-Q-eski-yol-…` KB1–KB4 |
| (a) M: `fis_kes` işlendi, ana satır (PATCH uretim) asılı, kapandı | fiş | **AÇIK (ters yön).** Hareket + işçilik + atama tek işlemde, bir kez yazıldı. Ama ana satır kayboldu: sunucuda üretim "Kesim / stoğa eklenmedi", açılışta ve 80 sn sonra gönderilmiyor. Yeniden okutma "dağıtılacak iş kalmamış" (çift yok, ama ana satır onarılmıyor). | `…-M-fis-yolu-…` M1–M4 |
| (b) J: PATCH uretim işlendi, yanıt kayboldu, B cihazı satırı değiştirdi | eski | **AÇIK.** B'nin notu korundu (ezilmedi). Ama sunucuda bizim ana satırlarımız yazılı kaldı (üretim "Tamamlandı", ürün ve cari PATCH'leri), alt kayıtlar hiç gönderilmedi; ekran "teslim gönderilmedi ve bu cihazda geri alındı" diyor — sunucu için doğru değil. Hareketsiz teslim; 80 sn sonra da öyle. Yeniden okutma bir kez tamamladı, B'nin notu yine korundu. | `…-J-eski-yol-…` J1–J3 |
| (b) J | fiş | **TAMAM.** Hareket + işçilik + atama bir kez; üretim "Tamamlandı"; B'nin notu korundu; yeniden okutma çift üretmedi. | `…-J-fis-yolu-…` |
| (c) L: K1'in stok hareketi kalıcı reddedildi | eski | **KISMEN.** Başarı gösterilmiyor ("TESLİM KAYDEDİLMEDİ … Teslim eksik — kendiliğinden tamamlanmayacak"), inceleme kaydı ve şerit var, 80 sn'de kendiliğinden yeniden gönderilmiyor. Ama sunucuda atama teslimi ve işçilik YAZILDI, 5 stok hareketinin hepsi reddedildi (her turda biri ayrıldı), ana satır "Tamamlandı". Yeniden okutma "bütün prosesler bitmiş" → barkoddan çözülemiyor; yerel hareketler yoklamadan sonra ekrandan kalkıyor (yedek yalnız inceleme kaydında). | `…-L-eski-yol-…` L1–L3 |
| (c) L | fiş | **TAMAM.** `fis_kes` tek işlemde reddedildi: hiçbir şey yazılmadı, "kaydedilemedi — hiçbir değişiklik yapılmadı … İş elinizde açık". | `…-L-fis-yolu-…` |

Özet: fiş defteri yolunda (b) ve (c) karşılanıyor, (a)'da ana satır kayboluyor (hareket kaybı yok). Eski yolda (a), (b) açık; (c) başarıyı
doğru gizliyor ama kısmi yazma bırakıyor ve çözüm yolu yok.

## 3 · Bağımsız inceleme (10a6ddd..49781fb, src/) ve ölçümle eşleme

İnceleme ayrı bir ajanla, yalnız kod okunarak yapıldı (sonuç bu oturumda ölçüldü ya da kodla doğrulandı):

| # | Bulgu | Durum |
|---|---|---|
| 1 | Yazım kimliği gövde farklı olsa da yeniden kullanılıyor: yanıtı kaybolan iş verme yazması bekleyen deftere düşer; sonra aynı kayda teslim eklenirse PATCH aynı sürüm + aynı kimlikle gider, 0 satır → "kendi yazmamız" sayılır, teslimin ana sütunları hiç yazılmaz, `_yazmaBitti` farkı sıfırlar. | **Kodla doğrulandı** (040:358–386: karar `kendi` olunca yeniden PATCH yok). Ölçülmedi. |
| 2 | Sürüm geri yükleme yalnız PATCH'i yarım kalanları kapsıyor: PATCH başarılı (kimlik kaydı silinir), alt kayıt düşer, başka cihaz yazar, sayfa yenilenir → yerel hâl yeni sürümle koşulsuz gider (ezme). | Kodla doğrulandı (040:384 başarıda kimlik silinir). Ölçülmedi. |
| 3 | Zarfta ana satırlar sırayla, çakışmadan önce yazılıyor; çakışmada "hiçbir şey yazılmadı / geri alındı" iletisi gerçeği yansıtmıyor. | **Ölçüldü: J eski yol.** |
| 4 | (a) kapanışta kayıt kaybı: bekleyen kayıt defteri yalnız hata anında yazılıyor. | **Ölçüldü: K eski yol; M fiş yolunda ana satır için aynı kök neden.** |
| 5 | Bekleyen kaydın çakışmada incelemeye alınması / kalıcı retten sonra kısmi gönderim; "Bırak" sonrası yeniden teslim çift hareket. | **Kısmen ölçüldü: L eski yol** (kısmi yazma, barkoddan çözülemez). Çift hareket yolu ölçülmedi. |
| düşük | `ek` yokken PATCH `ek={__yz}` gönderip sunucu `ek`ini değiştiriyor; `_sonIslemKimlikleri` üretim başına; okutma kilidi koda bağlı; `islemDurumu` tablo bazında. | Ölçülmedi. |
| bulunamadı | (b)'de başka cihazın yazmasının "kendi" sanılması (sürüm tam +1 ve kimlik koşulu engelliyor); fiş defteri bekletmesinde kalıcı kayıp; KR reddinde yanlış başarı. | J (B'nin notu korundu), KB (girdi yeniden kuruldu), L (başarı gösterilmedi) bunlarla tutarlı. |

## 4 · `supabase-gun-sonu-fonksiyonu.ts` neden değişti, bu PR için gerekli mi

ÜRETİLEN dosyadır (`yap.sh` → `gun-sonu-sunucu.js`, atolye-erp.jsx'ten ortak çekirdeği otomatik çıkarır). 10a6ddd→49781fb farkı yalnız:
`YAZIM_KIMLIK_ALANI = "__yz"` sabiti ve `ekAcilacak` yardımcısı eklendi; `ekiKokeAc` artık `__yz`'yi kayda açmıyor. Neden: 025'teki paylaşılan
`ekiKokeAc` 1.744.165'te yazım kimliğini gizleyecek biçimde değişti; üretici onu olduğu gibi kopyaladı.

Gün sonu raporu `__yz`'yi hiçbir yerde okumuyor (rapor `ek`ten yalnız adlı alanları kullanır). Eski fonksiyon kurulu kalırsa raporda
görünen bir fark olmaz; yeni fonksiyon kurulursa da çıktı aynıdır. **Bu PR için Supabase'e yeniden yapıştırma GEREKMEZ** (isteğe bağlı;
istenirse ileride başka bir rapor değişikliğiyle birlikte yapılabilir). Dosya commit'te kalmalı: `yap.sh` her derlemede yeniden üretir,
geri alınırsa sonraki derleme yine aynı farkı çıkarır.

## 5 · Düzeltme tasarımı (KARAR VERİLDİ — D1, D2, D3a yerelde uygulandı: 172)

> 5 Aralık, kullanıcı: "D1, D2 ve D3a'nın yerelde uygulanmasını onaylıyorum." Uygulama, önce/sonra ölçümü, bağımsız inceleme ve açık
> kalanlar: `172-400-ON-KAYIT-FIS-YOLU.md`. D3b ve D4 uygulanmadı (D3a seçildi). Sürüm 1.744.172 / geri dönüş 1.744.173 (altıncı düzen, 167).

Kullanıcı bu turda "yeni özellik ekleme, doğrula" dedi; ayrıca önceki karar "güvenli çözüm sunucuda tek işlem gerektiriyorsa önce somut
tasarımı çıkar". Eski yolun (b)/(c) açıkları ancak teslimi tek işlemde yazarak kapanır ve bu tek işlem zaten var (`fis_kes`). Bu yüzden
kod değiştirilmedi; aşağıdaki tasarım onaya sunulur. Kod değişirse altıncı sürüm düzeni gerekir (165–171 atlanır).

**D1 — önceden kayıt (a; inceleme #2, #4; fiş yolu M).** 040 `_yazmaHazirla` zarfın ana kayıt ve alt kayıt kimliklerini PATCH'ten ÖNCE
bekleyen kayıt defterine "uçuşta" işaretiyle yazar; `bekleyen:yazim` kaydı tek PATCH'in değil BÜTÜN zarfın sonunda silinir. `_yazmaBitti`
yalnız bu zarfın kimliklerini siler (bugünkü `bekleyenKayitTemizle(tablo)` bütün tabloyu siliyor; eşzamanlı ikinci zarfın girdisini de
silerdi). Açılışta: defter "yerel kazanır" + `bekleyenSurumleriUygula` beklenen sürümü geri koyar → yeniden gönderimde sunucu N+1 ve kimlik
bizimse "kendi" tanınır, alt kayıtlar upsert ile bir kez gider; başkası yazdıysa gerçek çakışma → incelemeye (ezme yok). Etkilenen yollar:
bütün ana tablolar (urunler, cariler, siparisler, uretim) ve alt kayıtları; fiş yolunda `fis_kes` sonrası ana satır.
Risk: zarf tamamen yazılıp yanıt gelmeden kapanırsa ve arada başka cihaz yazarsa, açılışta yanlış "inceleme" çıkar (veri kaybı değil, görünür).

**D2 — gövde özeti (inceleme #1).** `bekleyen:yazim` girdisine gönderilen gövdenin özeti (`ek.__yz` ve `surum` hariç) eklenir. Karar `kendi`
ve güncel gövdenin özeti farklıysa aynı kayıt `surum=eq.<sunucu>` koşuluyla yeni kimlikle yeniden PATCH edilir. Etkilenen yol: 040
`_anaKayitlariYaz`.

**D3 — eski yolda teslim (b, c; inceleme #3, #5).** İki seçenek; kullanıcı kararı:
- **D3a (önerilen):** teslim yalnız fiş defteri yolundan. Fiş defteri kurulu değilse teslim hiçbir şey yazmadan açık iletiyle durur
  ("sunucu fiş defteri kurulu değil"). (b) ve (c) fiş yolunda ölçülerek karşılandı (J, L fiş). Etkilenen yol: 079 `uretimProsesAtamaTeslimAl`
  eski dal, 080 iş verme (aynı zarf), 285 barkod iletileri.
- **D3b:** eski yol kalır, zarf sırası teslimde tersine çevrilir: önce alt kayıtlar (`fis_yaz` tek RPC, atomik), sonra ana satırlar; kalıcı
  retten sonra teslim zarfında "satırı ayırıp kalanı gönder" (F2) KAPALI olur, bütün teslim incelemeye girer. Fiş yolu M'deki ters yön
  açığı (ana satır kaybı) burada da doğar; D1 ile birlikte gerekir.

**D4 — (c) çözülebilirlik.** İnceleme şeridinde reddedilen teslim için "teslimi geri al" yalnız kendi yazılmış parçalarını iptal fişiyle
geri alır (otomatik değil, kullanıcı düğmesi). D3a seçilirse gereksizdir (fiş yolunda kısmi yazma yok).

## 6 · Geçmişteki hareketsiz teslimler — salt okur tarama

`stok-v2/guvenlik/171-hareketsiz-teslim-salt-okur.sql` — tek SELECT, yazma deyimi yok, `$` yok, otomatik onarım yok, isme dayalı eşleşme yok.
Sınıflar: (1) adım tamam / atama teslimi yok, (2) üretim tamam / mamul girişi yok, (2b) giriş adetten az (karar), (3) atama tamam / adımın
hareketi yok (reçetede tüketim varsa kesin, yoksa karar), (4) fiş defteri kalemi var olmayan harekete bakıyor, (5) üretime bağlı satırsız fiş
başlığı, (6) atamalar tamam / ana satır adımı açık (fiş yolu M, karar). İlk satırlar "0 YOL" (fiş defteri sütunu), "0 İŞLEV" (fis_kes, fis_iptal, fis_bilgi, alt_yaz var ve çalıştırılabilir mi; iç fis_tek_kes kapalı mı), "0 GEÇİŞ" (üretim fişlerinin eski yol / fiş yolu ilk-son tarihi) ve "0 ÖZET" (sınıf başına
sayı); boş sonuç "kayıt yok" kanıtı sayılmaz, özet satırları saklanmalıdır.

Yerel doğrulama (`test/inceleme/sonuc-tarama-171-hareketsiz-teslim.txt`): temiz veritabanında bütün sınıflar 0; bozulmuş kopyada (K1
hareketleri silinmiş) 1/2/4/5 kesin ve 3 karar; L sonu 2 ve 4 kesin; M sonu 6 karar; K sonu (yeniden okutulup tamamlanmış) 0.

## 7 · Açık kalanlar

- ~~Eski yolda (a), (b), (c-kısmi) ve fiş yolunda (a)'nın ana satır kaybı AÇIK~~ → 172'de: eski yolda teslim kapıda durur (D3a), fiş yolu M
  açılışta tamamlanır (D1), yanıt kaybı + yeni değişiklik (D2). Ölçüm: 172 §3.
- Canlı 171 sonucu (kullanıcı, 5 Aralık): fiş defteri yolu kullanılıyor, bütün sınıflar 0 — ayrıntı ve teyit notu 172 §1.
- 162 canlıya kurulmadı; #397 ayrı; #401'de 168 hazırlanmadı; main / `surum.json` / yayın / 163 kurulumu yok.
