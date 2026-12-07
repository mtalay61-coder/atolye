# Dört kullanıcı raporunun doğrulanması ve eksik testler

6 Aralık 2026; 7 Aralık güncellemesi §6–§8 (B1 düzeltildi, aday 1.744.265; B2 önerisi ayrı dalda; G1 ayrı bulgu). Konu: `CODEX-DORT-KULLANICI-RAPORU.md` (44/0, aday 1.744.247). Hepsi yerel PostgreSQL 17 ve Chromium üzerinde çalıştı.
Canlı Supabase'e, main'e ve `surum.json`'a dokunulmadı. Bu belge yayın onayı değildir.

## 1. 44/44 — aynı test, iki ortam

| Koşu | Şablon / istemci | Sonuç | Dosya |
|---|---|---|---|
| Codex'in betiği değiştirilmeden, Codex şablonu | 1.744.247 | **44 / 0** | `claude-codex-dort-247-tekrar.txt` |
| Codex'in betiği değiştirilmeden, benim şablonum (`pk174k` + fikstür + kapı 1.744.256 + 178 (256) + 180) | 1.744.256 | **44 / 0** | `claude-codex-dort-256.txt` |
| Aynı, son aday (7 Aralık; kapı 1.744.265) | 1.744.265 | **44 / 0** — FINAL özeti tarih dışında 256 ile aynı | `claude-codex-dort-265.txt` |

İki koşunun FINAL özeti kimlikler dışında aynı. Değerler şunlar:

- plan / üretim 12 / 12;
- sevk 4, mamul 8, hammadde 14;
- rezervasyon / tüketim 6 / 6;
- işçilik 60;
- borç / tahsilat / bakiye 400 / 350 / 50;
- çift istek / stok / kasa 0.

## 2. Raporun belirttiği sınırlar — inceleme

| Sınır (Codex) | İnceleme | Sonuç |
|---|---|---|
| Açılışta tanım / cari reddi ve bekleyen kayıt şeridi | `claude-dort-serit.js` ile ayrıştırıldı (§3.1) | Fikstürden kaynaklanıyor, ürün hatası değil |
| Kullanıcı listesinde Yönetici yok | Codex listesinde Yönetici hesabı yoktu. 100-app'teki "yöneticisiz liste kilidi" ilk açılan hesabı Yönetici yapmayı dener. Sunucu bunu 42501 ile reddeder, veritabanında rol Kullanıcı kalır. Ancak `otomatikTanimYaz` yerelde kaydettiği için o oturumun EKRANI Yönetici gibi davranabilir. | Codex koşusundaki ekran yetkileri bu yüzden tam temsil edici değil. Ek testlerde listeye giriş yapmayan bir Yönetici (Ali) eklendi; hiçbir oturum yükseltilmedi. |
| "Ret nedeni incelemeye açık": `(stok: kaydetme)` | Codex'in ROLLBACK denemesi benim şablonumda, 256 başlığıyla yeniden koşuldu (`claude-dort-yetki-256.txt`) | Ret aynı (42501), gerekçe doğru: "kasa hareketi yazma (gereken: muhasebe, fişler, cari modüllerinden birinde kaydetme)". Codex'in gördüğü metin, 31 öncesi `stk_yetki`nin eski ileti metnidir; o metin her işlemde "(stok: …)" diyordu. Kural değişmedi. Canlıdaki gövde bu koşuda okunmadı. |
| GoTrue / PostgREST yok, köprü benzetimi | Dış ikili indirme izni verilmedi | **Engelli**: gerçek Auth, imzalı JWT ve PostgREST şema önbelleği bu ortamda sınanamaz. Ayrı bir test projesi ya da indirme izni gerekiyor; bu senin kararın. |
| Kapanış testinde bellek deposu anlık görüntüsü | Değişmedi | Gerçek cihazın depolama dayanıklılığı kanıtlanmadı. |

## 3. Eksik testler (Codex "sonraki işler" 1, 3, 4)

### 3.1 Açılış şeridi — `claude-dort-serit.js` → 10 / 0 (`claude-dort-serit-sonuc.txt`; 7 Aralık 265 ile yeniden 10 / 0)

- **A** (fikstür olduğu gibi, Yönetici hiç açmamış): dört hesapta da şerit görünüyor ve KR040 ret var.
  - Nedeni: kodsuz cari (`cariKodlariAta`) ve bir kerelik kurulum yazmaları (gider kartları, satış grubu).
  - Bu hesapların cari / tanım yetkisi yok.
- **B** (önce Yönetici açar): kurulum yazmaları yapılıyor, kodsuz cari kalmıyor. Dört hesapta şerit yok, reddedilen yazma da yok.
- **C** (Codex listesi, Yönetici yok): yükseltme yazması `PATCH tanimlar 403 42501` ile reddediliyor; veritabanında dört hesap Kullanıcı kalıyor.
- Canlıda Yönetici uygulamayı her gün açtığı için A durumu canlıda beklenmez. Bu bir çıkarım; canlıda ölçülmedi.

### 3.2 İade, iptal, tamir / hurda, döviz / defter, fazla miktar — `claude-dort-ek.js` → 35 / 0, 18 ölçüm (`claude-dort-ek-sonuc.txt`; 7 Aralık 265 ile yeniden 35 / 0)

Dört ayrı tarayıcı bağlamı kullanıldı, hepsi Kullanıcı rolünde; Yönetici listede var ama giriş yapmadı. Her adımdan sonra bütünlük denetlendi:

- fişsiz stok / cari / kasa 0;
- çift istek / stok / cari / kasa 0;
- eksi 0.

| Adım | Sonuç |
|---|---|
| Tamir + hurda teslimi | Mamul yalnız sağlam kadar arttı (4). Hammadde bir kez tüketildi. Hurdaya ücret yazılmadı (işçilik 25 ≤ 5 × 5). |
| Hurda telafisi | Kendiliğinden açılmıyor (kullanıcı kararı). Kartta "1 çift hurda" uyarısı ve "Telafi üretimi aç" düğmesi var. Tıklanınca 1 çiftlik, kaynağa bağlı telafi üretimi açılıyor. |
| Fazla teslim | Teslim Al düğmesi devre dışı; mamul, deri ve işçilik değişmedi. |
| Fazla sevk (12 / 10) | Kaydedilmedi; karşılanan 0, mamul 4, borç 0. |
| Sevk 3 + tahsilat 300 | Karşılanan +3, mamul −3, borç +300, kasa +300. |
| İade (Alış fişi 1 × 100) — Muhasebe | Kabul: mamul +1, müşteri −100, karşılanan değişmedi. |
| Tahsilat iptali — Satis (silme yetkisi yok) | Silemedi; fiş geçerli, kasa ve bakiye aynı. |
| Tahsilat iptali — Muhasebe | Fiş iptal işaretli (silinmedi), kasa −300, bakiye +300. |
| Döviz + Resmi: 10 USD → Merkez Kasa 350 TRY | Başlık Resmi / USD 10. Cari satırı USD 10 Alacak. Kasa satırında kur 35 ve cariTutar 10 USD (10 × 35 = 350). Başlık `kur` alanı bu yolda boş; çevrim kasa ayağında taşınıyor (338, 180 KUR kuralı, 182 §4). |
| Yetkisiz tahsilat — Uretim | Reddedildi, açık iletiyle; kasa ve bakiye değişmedi. |

İlk koşudaki iki beklenti yanlıştı ve düzeltildi; ürün kodu değişmedi:

- "Döviz başlığında kur 35" beklentisi yanlıştı: kur kasa satırında.
- "Satis iadesi reddedilmeli" beklentisi doğrulanmış bir kural değildi; ayrıntısı §4 B2'de. Bu adım artık yalnız ölçülüyor ve yarım kayıt denetleniyor.

### 3.3 Kesintide tahsilat — `claude-dort-tahsilat-kesinti.js` → 6 Aralık 8 / 1 (tek FAIL = B1); 7 Aralık 265 ile **10 / 0** (`claude-dort-tahsilat-kesinti-sonuc.txt`)

Akış: tahsilat 100 → tahsilat 50 isteği bozulur → bağlantı gelir → gerekirse elle yeniden giriş → 75 sn bekleme → yeniden açılış → 20 sn bekleme. Ardından kasa ve fişler ölçüldü.

- **A — istek sunucuya ulaşmıyor:** kasa 100 kaldı. Bekleyen kayıt defteri boş. Elle yeniden girilince kasa 150, 2 fiş. 75 sn ve yeniden açılış sonrasında da 150 / 2; gecikmeli ikinci gönderim yok.
- **B — istek işleniyor, yanıt düşüyor (köprü üzerinden gerçek işlem):** sunucu ilk denemede `zatenVar:false` döndü. İstemcinin aynı istek kimliğiyle yaptığı yeniden denemeler `zatenVar:true` döndü, yani çift kayıt olmadı. Kasa 150, 2 fiş; 75 sn ve yeniden açılış sonrasında da 150 / 2.
- **B — bulgu (§4 B1):** ekran sonunda "Tahsilat kaydedilemedi — hiçbir değişiklik yapılmadı" dedi, oysa tahsilat sunucuda kayıtlı. Bu kontrol bilerek KALIYOR (beklenti iş kuralından: belirsiz sonuç belirsiz söylenmeli). **265'te:** "Tahsilat sunucuda KAYDEDİLDİ — yeniden girmeyin. Fiş TH-… sunucuda var" — kontrol geçiyor.

## 4. Bulgular

| # | Bulgu | Kanıt | Sınıf | main 186'da |
|---|---|---|---|---|
| B1 | **Düzeltildi (265, §6).** Yanıt kaybında ekran kesin "hiçbir değişiklik yapılmadı" diyor; işlem sunucuda yapılmış olabilir. Kullanıcı buna güvenip yeniden girerse yeni istek kimliği gider ve **ikinci tahsilat** oluşur. Aynı metin ağ hatasında da veriliyor (`100-app` `paraFisiKes` / `stokFisiKes`, `089`, `079`, `081`). | kesinti B | Doğrulanmış ileti hatası (veri kaybı yok, çift kayıt riski) | Aynı |
| B2 | Cari / fiş yetkisi olmayan, ama stok / sipariş / üretim kaydetmesi olan hesap cari kartından **Alış fişi** kesebiliyor. Bu fiş cari bakiyesini yazar. Sebepleri: istemcideki düğme ve kayıt kapısı (265, 255, 089) modül yetkisine bakmıyor; sunucuda `car_yaz` / `stk_yaz` her modülde kaydetme yetkisini kabul ediyor. Sevk / teslim cari yazdığı için bu bilinçli olabilir. Kasa yazması ise ayrıca kısıtlı (muhasebe / fişler / cari). | ek adım 6 | Politika sorusu — kural 7 Aralık'ta verildi; sunucu önerisi 186 ayrı incelemede (§7) | Aynı |
| G1 | Tamir ataması açıkken emir "Tamamlandı" görünüyor (işçilik 25 ölçüldü). | ek | Ayrı bulgu, düzeltilmedi (§8) | — |

B1 ve B2 yayındaki sürümde de var, 256 ile gelmedi. 6 Aralık'ta düzeltilmemişlerdi; 7 Aralık'taki yönlendirmeyle B1 düzeltildi (§6), B2 için yetki tablosu ve sunucu önerisi ayrı incelemeye sunuldu (§7).

## 5. Dosyalar

- `claude-codex-dort-247-tekrar.txt`, `claude-codex-dort-256.txt`: Codex betiğinin iki ortamdaki koşusu (44 / 0).
- `claude-dort-serit.js`, `claude-dort-serit-sonuc.txt`: şerit ayrıştırması.
- `claude-dort-ek.js`, `claude-dort-ek-sonuc.txt`: iade / iptal / hurda / döviz / fazla miktar.
- `claude-dort-tahsilat-kesinti.js`, `claude-dort-tahsilat-kesinti-sonuc.txt`: kesinti A / B.
- `claude-dort-yetki-256.txt`: Codex'in yetki denemesi, 256 başlığı ve doğru kasa kimliğiyle.
  - Codex'in dosyasındaki `kasa-1` bu şablonda yok, `K1` kullanıldı. Değişiklik yalnız geçici kopyada yapıldı.

## 6. B1 düzeltmesi — aday 1.744.265 (7 Aralık)

Kullanıcı: "Yanıt kaybolduğunda 'hiçbir değişiklik yapılmadı' deme. 'Sonuç doğrulanamadı; yeniden kayıt girmeyin' uyarısı göster ve
mümkünse aynı işlem kimliğiyle sunucudan sonucu doğrula. Tahsilat, fiş, üretim teslimi ve sipariş teslimi yollarını ayrı sına. Sunucuya
ulaşmayan istek ile işlenip yanıtı kaybolan isteği ayır."

**Düzeltme (istemci, `078` `fisKesGonder`; çağıranlar 079, 080, 081, 089, 100-app).** Ağ hatası ya da PG kodu taşımayan 5xx (ağ geçidi)
gelirse istemci "kaydedilmedi" demeden önce aynı işlem kimliğiyle sunucuya sorar: `stk_fis?istek=eq.<kimlik>`.

| Sorgu sonucu | Ne olur | Ekran |
|---|---|---|
| Fiş VAR | Aynı yük aynı kimlikle yeniden gönderilir; sunucu `zatenVar` döner, ikinci kayıt oluşmaz | İşlem başarılı biter (yeniden gönderim de düşerse: "… sunucuda KAYDEDİLDİ — yeniden girmeyin") |
| İki okumada da YOK | Sunucuya ulaşmamış | "kaydedilmedi — istek sunucuya ulaşmadı (sunucuda doğrulandı) … yeniden girebilirsiniz" |
| Okuma da düşüyor | Belirsiz | "**Sonuç doğrulanamadı; yeniden kayıt girmeyin** …"; işlem ertelenmiş doğrulama listesine (`fis:dogrulanacak`) yazılır |

Ertelenmiş doğrulama: bağlantı gelince (`online`), 60 sn'de bir ve açılıştan 5 sn sonra aynı sorgu yapılır. Sonuç ekrana yazılır:
"… sunucuda KAYITLI: <işlem> → fiş <no>. Yeniden girmeyin." ya da "… ULAŞMAMIŞ …". "Hiçbir değişiklik yapılmadı" metni yalnız
sunucunun açıkça reddettiği (PG kodlu) durumda kalır.

**Test — `claude-yanit-kaybi-dort-yol.js`** (dört yol × üç kip, dört ayrı Kullanıcı rolünde tarayıcı bağlamı, köprü üzerinden gerçek PG):

| Yol | Ekran | Hesap |
|---|---|---|
| Üretim teslimi | Üretim kartı › Teslim Al (`fis_kes_rez`) | Uretim |
| Sipariş teslimi | Sipariş kartı › Satış Fişi Oluştur › Siparişten seç (089, siparişe bağlı satış) | Satis |
| Tahsilat | Sipariş kartı › Ödeme gir (`paraFisiKes`) | Muhasebe |
| Fiş | Müşteri kartı › Alış fişi (089, siparişsiz) | Muhasebe |

Kipler: **ulaşmadı** (fiş isteği sunucuya hiç gitmez), **kayıp** (sunucuda işlenir, yanıt ve istemcinin kendi yeniden denemelerinin
yanıtları düşer), **belirsiz** (kayıp + doğrulama okuması da düşer). Her adımda TAM BİR kayıt (ya da ulaşmadıda hiç kayıt) ve bütünlük
denetlenir.

| Sürüm | Sonuç | Dosya |
|---|---|---|
| 256 (önce; kayıp + belirsiz) | 42 PASS / 24 FAIL — FAIL'lerin hepsi ileti / doğrulama denetimi: her yolda "hiçbir değişiklik yapılmadı" görünüyor, doğrulama yok. Veri denetimleri ("TAM BİR fiş", bütünlük) hepsi PASS: çift kayıt yok, ama kullanıcı yeniden girerse olurdu | `claude-yanit-kaybi-dort-yol-256-once.txt` |
| 265 (sonra; üç kip) | **91 / 0** — ulaşmadı 25, kayıp 29, belirsiz 37 | `claude-yanit-kaybi-dort-yol-sonuc.txt` |

`claude-dort-tahsilat-kesinti.js` B kipi 265'te: **10 / 0** (`claude-dort-tahsilat-kesinti-sonuc.txt`; 6 Aralık'taki tek FAIL kapandı).
Birim: `test/birim-fis-dogrulama.js` 19 / 19.

Son adayla tam koşu: `./test/kosu.sh` 280 / 280 AYNI; zincir ANA + G1–G8 **1163 / 0** (256 ile bölüm bölüm aynı) · A–Z 178'siz 733 / 5 (E1 ara anı, beklenen; 256 ile aynı) · A–Z 178 + 180 **738 / 0**.

**Sınır:** 081 `siparisGerceklestir` ekrandan erişilemiyor (sipariş kartının üç girişi de 089'u açıyor); ortak ileti işlevi ve birim
testiyle kapsanıyor. Köprü gerçek PostgREST / GoTrue değil (§2).

## 7. B2 — yetki tablosu ve sunucu önerisi (ayrı incelemede; ikinci tur §9.2)

Kural (kullanıcı): alış / iade fişini ilgili fiş türüne açık yetkisi olan kullanıcı oluşturabilsin; üretim ya da stok yetkisi tek
başına cari kartından bağımsız alış / iade kesmeye yetmesin; üretim teslimi ve sevkin kendi işlemleri içindeki cari yazmaları korunsun.

Yetki tablosu, öneri 186 (`car_hareket` BEFORE INSERT tetiği; siparişe bağlı fişler muaf) ve testleri ayrı dalda:
`claude/b2-fis-tur-yetkisi` → `stok-v2/guvenlik/186-B2-YETKI-TABLOSU.md`. Bu daldaki aday 265'e dahil DEĞİL; istemci değişikliği
gerektirmez, kurulumu ayrı onay ister.

## 8. G1 — açık tamir varken "Tamamlandı" (ilk kayıt; ikinci turda DÜZELTİLDİ — §9.3)

**Gözlem** (`claude-dort-ek-sonuc.txt`): son proseste teslim sağlam 4 / tamir 1 / hurda 1 verildi. Hemen ardından emir aşaması
"Tamamlandı", ileti "10001 tüm prosesler tamamlandı — mamul stoğa eklendi"; aynı anda bir açık tamir ataması var ({n:1, m:1}); son
satır `emir_durum 10001:Tamamlandı`, ustada 1, işçilik 25.

**Kök (kod okuması, 079):** `tumuTamam` (satır ~1002) tamir atamaları eklenmeden ÖNCE hesaplanıyor. Tamir döngüsü (~1043) hedef
prosese yeni atama ekleyip o prosesi `tamamlandiMi:false` yapıyor, ama `asama: tumuTamam ? "Tamamlandı" : …` (~1075) ve ileti eski
değeri kullanıyor. Sonuç: proses ilerlemesinde açık adım var, başlık "Tamamlandı".

**Etkisi (ölçülen):** stok ve işçilik doğru — mamul yalnız sağlam kadar arttı, hurdaya ücret yazılmadı. Yanlış olan GÖRÜNÜM ve listeler:
"Tamamlandı" süzgecindeki emirde bekleyen iş var; tamir teslim edilince ne olacağı (yeniden Tamamlandı, mamul +1) bu turda ölçülmedi.

**Sınıf:** doğrulanmış tutarsızlık (veri kaybı yok). İstenirse düzeltme: `tumuTamam`'ı tamir atamalarından sonra yeniden hesaplamak; aşama
ve ileti buna bağlanır. Senin onayın olmadan yapılmadı; ayrı iş olarak bekliyor.

## 9. İkinci tur — B1-2, B2-2, G1 (7 Aralık) — aday 1.744.274

Kullanıcı: "B1: İlk yazma hâlâ işlenirken iki sorgunun da boş döndüğü durumu sınayın. 'Bulunamadı' sonucunu 'hiç ulaşmadı' diye
yorumlamayın. Belirsiz işlemin yeniden denemesinde aynı işlem kimliğini koruyun; yeni kimlikle ikinci kayıt açılmadığını doğrulayın.
B2: K1 ve K3 önerileri uygun. K2'de siparişsiz Satış için muhasebe/fişler/cari veya sipariş kaydetme yetkisi yeterli olabilir; yalnız
üretim yetkisi yeterli olmasın. Siparişe bağlı işlemleri muaf tutarken bağın sunucuda gerçek ve geçerli olduğunu doğrulayın … G1: Açık
tamir varken durum 'Tamamlandı' olmasın. Tamir teslimi, iptali ve geri almayı da sınayın; stok ve işçilik değişmesin."

### 9.1 B1-2 — "bulunamadı" ≠ "ulaşmadı"; yeniden denemede aynı kimlik

**265'teki yanlış varsayım:** iki doğrulama okumasında fiş yoksa "istek sunucuya ulaşmadı (sunucuda doğrulandı) … yeniden girebilirsiniz"
deniyordu. Oysa ilk istek hâlâ işleniyor olabilir (uzun işlem, kilit beklemesi): okuma boş döner, birkaç saniye sonra fiş yazılır.

**274 (078):** boş okuma hiçbir hüküm vermez. İstemci yükü AYNI işlem kimliğiyle yeniden gönderir; sunucu `fis_kes:<istek>` kilidinde
ilk işlemin bitmesini bekler, kayıt varsa `zatenVar` döner — ikinci kayıt açılamaz. Yeniden gönderim de yanıt almazsa "Sonuç
doğrulanamadı; yeniden kayıt girmeyin … istek ulaşmamış ya da hâlâ işleniyor olabilir" ve ertelenmiş doğrulama. Ertelenmiş doğrulama
bulamazsa "HENÜZ BULUNAMADI … sonuç kesin değil, izlenmeye devam ediyor" der (girdi 7 güne dek tutulur; "ULAŞMAMIŞ" hükmü kaldırıldı).
Kullanıcı aynı işlemi yeniden denerse `fisIstegiYenidenKullan` belirsiz girdinin kimliğini kullanır (parmak izi eşleşirse).

**Sınamada bulunan gerçek hata (düzeltildi):** işleniyor + yanıt kaybı kipinde kullanıcı sevki yeniden denediğinde YENİ kimlik gitti ve
sunucuda İKİNCİ Satış fişi oluştu (ara kod koşusu `claude-yanit-kaybi-dort-yol-ara-once.txt`: `["Satış","Satış"]`). Kök: arada gelen
başka cihaz güncellemesi ilk işlemin sonucunu (sipariş kaleminin `karsilanan`ı) karta getiriyor, yükün `alt` satırları değişiyor, parmak
izi tutmuyordu. Düzeltme: parmak izi bağlı kayıtların son hâline değil işlemin kendisine bakar — `alt` (ve `bagli.alt`) yalnız `artis`
ile girer. Birim: `birim-fis-dogrulama.js` (karşılanan farkı = aynı işlem; artış farkı = farklı işlem).

**Sınama — `claude-yanit-kaybi-dort-yol.js` altı kip** (dört yol: üretim teslimi, sevk, tahsilat, cari kartı Alış):

| Kip | Ne yapılır |
|---|---|
| ulaşmadı | fiş isteği hiç gitmez; okumalar boş → "ulaşmadı" DENMEZ, aynı kimlikle yeniden gönderim, sonra başarı |
| ulaşmadı-sürer | bağlantı uzun süre yok → "Sonuç doğrulanamadı", liste girdisi; hiç kayıt yok |
| kayıp | işlenir, yanıtlar düşer; okuma bulur → aynı kimlik `zatenVar` |
| belirsiz | işlenir, okumalar da düşer → "doğrulanamadı"; bağlantı gelince "KAYITLI" |
| **işleniyor** | ilk yazma sunucuda 25 sn sürer (stk_fis AFTER INSERT tetiğinde `pg_sleep`), iki okuma o sırada boş döner — kanıt her okumada `kayitli=0, uyuyan=1`; yeniden gönderim kilitte bekler, TAM BİR fiş, kimliği gönderilen kimlik |
| **işleniyor-kayıp** | işleniyor + yeniden gönderimlerin yanıtları da düşer → "doğrulanamadı"; ardından kullanıcı aynı işlemi yeniden dener: gönderilen kimlik ilk kimlik, TAM BİR fiş, liste boşalır. Teslimde form kapanmış olur; kullanıcının "baştan" teslimi KALAN çiftlerin ayrı teslimidir — ilk fiş bir kez, her fiş ayrı atama, toplam mamul ≤ verilen |

Her adımda: ekranda "hiçbir değişiklik yapılmadı" yok, "ulaşmadı / ULAŞMAMIŞ" yorumu yok, bütün gönderimler aynı kimlik, bütünlük 0.

| Koşu | Sonuç |
|---|---|
| 274, altı kip × dört yol | **248 / 0** (`claude-yanit-kaybi-dort-yol-sonuc.txt`) |
| Ara kod (parmak izi düzeltmesinden önce) | 120 / 15 — sevk ve teslimde ikinci fiş (gerçek hata), kalanı kırpılmış ileti okuması (test hatası, düzeltildi) |
| Teslim, işleniyor-kayıp, test düzeltmesinden sonra | 12 / 0 — ilk koşudaki tek FAIL: "KAYITLI" iletisi dönemsel denetimde baştan teslim sırasında çıkmış, test yalnız sonraki iletileri okuyordu |

### 9.2 B2-2 — K2 ve bağ doğrulaması (ayrı dal, kurulmadı)

`claude/b2-fis-tur-yetkisi` (taslak PR #406): 186 tetiği muafiyeti yalnız GEÇERLİ bağa tanır — sipariş var, İptal değil, carisi fişin ve
hareketin carisiyle aynı, kalem (varsa) o siparişin. Sahte kimlik / başka cari / başka siparişin kalemi muaf sayılmaz, karar yetkiye
düşer. K2: Satış = muhasebe / fişler / cari / sipariş; yalnız üretim (+ stok) yetmez. Sunucu 155 / 0, ekran bugün 21 / 0 ve 186 ile
26 / 0. Ayrıntı: o daldaki `stok-v2/guvenlik/186-B2-YETKI-TABLOSU.md`. İstemci değişmedi; aday 274'e dahil değil.

### 9.3 G1 — açık tamirde "Tamamlandı" yok (düzeltildi)

**079:** emir durumu artık tamir atamaları EKLENDİKTEN sonraki ilerlemeden (`emirTamam`); açık tamir varken aşama son prosesin adı,
`stogaEklendiMi` değişmez, ileti "… 1 çift tamirde — emir tamir teslim alınınca tamamlanır". Rezervasyon kapatma da `emirTamam`'a bağlı.
**100 `uretimProsesVerGeriAl`:** tamir işi geri alınınca (verilmiş, teslim alınmamış) adım ve emir yeniden hesaplanır
(`tamirGeriAlinincaDurum`); açık iş kalmadıysa "Tamamlandı". Stok ve cari yazılmaz. Stok ve işçilik hesabına dokunulmadı.

**Sınama — `claude-g1-tamir.js`** (plan 6 → İşi Ver 6 → teslim sağlam 5 / tamir 1, sonra üç yol; her yolda `STOK-ISCILIK` = [mamul,
deri, işçilik] üç anda):

| Yol | 274 | 265 (önce) | Stok / işçilik 265 = 274 |
|---|---|---|---|
| teslim 5/1 sonrası | açık tamir 1, aşama "Tamamlandı" DEĞİL, kapanmış değil | ✗ aşama "Tamamlandı", kapanmış | [5,17,30] = [5,17,30] |
| tamir teslimi (Ver + sağlam 1) | Tamamlandı, kapandı, mamul +1 | aynı | [6,17,30] = [6,17,30] |
| tamir iptali (Geri Al, verilmiş iş) | açık tamir 0, adım tamam, Tamamlandı, stok / işçilik farkı 0 | ✗ adım AÇIK kalıyor ama aşama "Tamamlandı" (çelişik) | [5,17,30] = [5,17,30] |
| teslimi geri al | tamir de kalkar, Tamamlandı değil, değerler İşi Ver anına döner | aynı | [0,20,0] = [0,20,0] |

274: **20 / 0** (`claude-g1-tamir-sonuc.txt`); 265: 5 FAIL (hepsi durum / adım denetimi; `claude-g1-tamir-265-once.txt`). İlk iptal
koşusunda 265'te "stok geri gitti" görünmüştü: test, onay penceresi yerine adı "Geri Al" olan ikinci düğmeye (teslimi geri al) basmıştı;
onay yalnız açık pencerede aranacak biçimde düzeltildi ve iptal iki sürümde yeniden koşuldu — stok / işçilik iki sürümde aynı.

**Davranış değişikliği (bilerek):** tamir işi geri alınınca emir artık tamamlanıyor (265'te adım açık kalıyor, başlık bayat
"Tamamlandı"); `claude-dort-ek.js` son satırında emir durumu açık tamirle artık "Üretim".

### 9.4 Son aday 274 ile tam koşu

Codex dört kullanıcı **44 / 0** (kapı 1.744.274; FINAL kimlikler dışında 265 ile aynı) · şerit 10 / 0 · ek 35 / 0 · kesinti 10 / 0 ·
`./test/kosu.sh` 280 / 280 AYNI, birimler tamam · zincir ANA + G1–G8 + G7b **1163 / 0** · A–Z 178'siz 733 / 5 (E1, beklenen; 265 ile
aynı) · A–Z 178 + 180 **737 / 0** (265'te 738: F'deki iki cihaz yarışını bu kez öteki cihaz kazandı, onun yerel stok karşılaştırması
atlandı; sunucu satırları aynı). Ayrıntı `185` §11.

## 10. Üçüncü tur — işlem tanıma kalıcı kimlikleri siliyordu (7 Aralık) — aday 1.744.283

Kullanıcı (274 incelemesi): "078'deki işlem tanıma fonksiyonu, geçici hareket kimlikleriyle birlikte kalıcı müşteri, ürün ve hesap
kimliklerini de silebiliyor … A müşterisine 100 ₺ tahsilat belirsiz kaldı. B müşterisine 100 ₺ tahsilat hazırlanıyor. İkisinin işlem
özeti aynı çıkıyor. B'nin yeni işlem kimliği, A'nın eski işlem kimliğiyle değiştiriliyor. … İşlem tanımada kalıcı iş kimliklerini koru:
cari, ürün, varyant, kasa/banka hesabı, sipariş, kalem ve atama. Yalnız bu gönderimde üretilen geçici hareket kimliklerini dışarıda
bırak. Belirsiz işlem varken farklı müşteri, ürün veya hesapla aynı tutarlı ikinci işlemi sına. Aynı işlemin gerçek yeniden denemesi
yine tek kayıt oluşturmalı."

### 10.1 Hata

274'te `fisParmakIzi` (078) yükü düzleştirirken `uid()` biçimli (`önek-zaman36-rastgele`) ve UUID biçimli HER değeri `*` yapıyordu.
Amaç, form her kurulduğunda yeniden üretilen hareket / satır / bağ kimliklerini izden çıkarmaktı; ama cari, ürün, varyant, renk, ölçü,
kasa / banka hesabı, sipariş, kalem ve atama kimlikleri de aynı biçimde olduğundan onlar da silindi. Sonuç: belirsiz A işlemi defterdeyken
aynı tutarlı, aynı tarihli B işlemi (başka müşteri / hesap / ürün) aynı izi verdi ve `fisIstegiYenidenKullan` B'ye A'nın işlem kimliğini
verdi. Sunucu (`fis_kes`) aynı kimlikte kayıt varsa İÇERİĞE BAKMADAN `zatenVar` ile o fişi döndürür.

**Gerçek PG + ekran ölçümü (274, `claude-parmak-farkli-islem.js`, 22 PASS / 7 FAIL — `claude-parmak-farkli-islem-274-once.txt`):**
- A müşterisine Alış (İnceleme Bot 40×1 @100) yanıt kaybıyla belirsiz; ardından B müşterisine aynı ürün / miktar / fiyatla Alış →
  B, A'nın kimliğiyle gitti; sunucu A'nın fişini döndürdü, **B'nin fişi YAZILMADI** (stok +1, beklenen +2), ekranda A'nın fiş
  numarası "kaydedildi" diye göründü; A'nın belirsiz girdisi defterden düştü.
- Ardından A'nın gerçek yeniden denemesi YENİ kimlikle gitti → **A'ya ikinci Alış fişi** (sunucuda A İnceleme Bot iki kez, B hiç).
- Tahsilat ekranında aynı durum 274'te oluşmadı: ekranın kurduğu kasa hareketinin açıklaması müşteri ve hesap ADINI taşıyor, iz bu
  yüzden ayrıştı (TANI satırları dosyada). Bu koruma tesadüfidir: kasasız tahsilatta, aynı unvanlı iki caride ve ürün fişlerinde yoktur;
  gerçek kurucularla birim düzeyinde A ↔ B tahsilatı ve kasa ↔ banka aynı iz veriyordu (`birim-fis-parmak`, 274: 8 ✗).

### 10.2 Düzeltme (078, istemci)

Biçime bakan iki desen (`FIS_UID_DESENI`, `FIS_UUID_DESENI`) kaldırıldı. Yeni `fisGeciciKimlikleri(yuk)` geçici kimlikleri YAPIDAN toplar:
yalnız bu gönderimde üretilen `stok.satirlar[].id`, `cari.satirlar[].id`, `kasa.hareketler[].id` (ve `veri.id`), yeni çeklerin
kimlikleri (çekin `onceki` hâlinde olmayanlar) ve `muhasebeBagId` değerleri (bağlı yük dahil). İzde yalnız bu değerler görülme sırasına
göre `#1`, `#2` … olur (aynı değerin her geçişi aynı numarayı alır, iç bağlar korunur). Geri kalan her kimlik — cari, ürün, varyant,
renk, ölçü, hesap, sipariş, kalem, atama, var olan çek, bağlı hareket — olduğu gibi izde kalır. Zaman damgaları `*`, `istek` dışarıda;
`alt` satırlarında yalnız `artis` (274'teki B1-2 düzeltmesi) aynen.

Sunucu DEĞİŞMEDİ. **Öneri (karar sizin, uygulanmadı):** `fis_kes` `zatenVar` dönerken yükün özünü (cari, tür, tutar, satır sayısı)
kayıttaki fişle karşılaştırıp uyuşmazlıkta açık hata verebilir; istemci hatası bir daha olursa sessiz kayıp yerine görünür ret olur.

Saklanan iz biçimi değişti (ertelenmiş doğrulama defteri): 274 hiç yayınlanmadığı ve canlıdaki 186 kodunda parmak izi olmadığı için
eski biçimli girdi oluşmaz.

### 10.3 Sınamalar

| Koşu | 274 | 283 |
|---|---|---|
| `test/birim-fis-parmak.js` (gerçek `paraFisiYuku` / `fisKesCariSatiri`; A ↔ B, kasa ↔ banka, 100 ↔ 101, satışta ürün / varyant / renk / ölçü / sipariş / kalem / atama / cari, bağlı satır, çek; yeniden kurulan aynı işlem; `fisKesGonder` akışı) | 8 ✗ | **15 / 15 ✓** |
| `claude-parmak-farkli-islem.js` — gerçek PG + ekran: A kasa belirsiz → B kasa → A banka → A kasa yeniden; A Alış belirsiz → B aynı Alış → A başka ürün → A Alış yeniden; her adımda istek kimliği, sunucu fişleri, stok farkı, bütünlük | 22 / 7 | **29 / 0** |
| `claude-yanit-kaybi-dort-yol.js` altı kip × dört yol | 248 / 0 | **248 / 0** |
| Codex dört kullanıcı · şerit · ek · kesintide tahsilat | 44 / 0 · 10 / 0 · 35 / 0 · 10 / 0 | **44 / 0 · 10 / 0 · 35 / 0 · 10 / 0** (kesinti ilk denemesi konteyner yeniden başlatılınca kesildi, sayılmadı — `187` §4) |
| `./test/kosu.sh` | 280 / 280 AYNI | **280 / 280 AYNI**, birimler temiz (`birim-fis-parmak` dahil) |
| Zincir G · A–Z 178'siz · A–Z 178 + 180 (geçen / kalan / ölçülemedi) | 1163 / 0 · 733 / 5 · 737 / 0 (istemci stoğu karşılaştırması 14 / 9 / 10 ölçümde sessizce atlanmıştı) | **1177 / 0 / 0 · 743 / 5 / 0 · 748 / 0 / 0** — 85 istemci karşılaştırmasının 85'i ekran durumundan, F'de iki cihaz ayrı |

Commit `92c4ad683d7522d9c96c942db3c862d55fa714dc`, aday sha256 `2f6017e59af6b2b277d38c9de67c84bd3ce462be105fba62d61413de536f95f3`.
Tek kapanış raporu: `stok-v2/guvenlik/187-ADAY-283-KAPANIS-RAPORU.md` (açık kalanlar dahil: sunucu `zatenVar` sertleştirme önerisi; B2-a
yetki muafiyeti ve B2-b kaydın bütünüyle reddi AYRI açık konular).

**Sınır:** köprü gerçek PostgREST / GoTrue değil (ikili indirme izni yok). Canlıda hiçbir şey çalıştırılmadı; main, `surum.json`,
kurulum yok.
