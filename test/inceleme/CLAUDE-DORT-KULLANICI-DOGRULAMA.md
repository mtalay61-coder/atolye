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

## 7. B2 — yetki tablosu ve sunucu önerisi (ayrı incelemede)

Kural (kullanıcı): alış / iade fişini ilgili fiş türüne açık yetkisi olan kullanıcı oluşturabilsin; üretim ya da stok yetkisi tek
başına cari kartından bağımsız alış / iade kesmeye yetmesin; üretim teslimi ve sevkin kendi işlemleri içindeki cari yazmaları korunsun.

Yetki tablosu, öneri 186 (`car_hareket` BEFORE INSERT tetiği; siparişe bağlı fişler muaf) ve testleri ayrı dalda:
`claude/b2-fis-tur-yetkisi` → `stok-v2/guvenlik/186-B2-YETKI-TABLOSU.md`. Bu daldaki aday 265'e dahil DEĞİL; istemci değişikliği
gerektirmez, kurulumu ayrı onay ister.

## 8. G1 — açık tamir varken "Tamamlandı" (ayrı bulgu, düzeltilmedi)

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
