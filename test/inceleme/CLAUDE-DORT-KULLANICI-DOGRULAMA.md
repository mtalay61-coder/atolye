# Dört kullanıcı raporunun doğrulanması ve eksik testler

6 Aralık 2026. Konu: `CODEX-DORT-KULLANICI-RAPORU.md` (44/0, aday 1.744.247). Hepsi yerel PostgreSQL 17 ve Chromium üzerinde çalıştı.
Canlı Supabase'e, main'e ve `surum.json`'a dokunulmadı. Bu belge yayın onayı değildir.

## 1. 44/44 — aynı test, iki ortam

| Koşu | Şablon / istemci | Sonuç | Dosya |
|---|---|---|---|
| Codex'in betiği değiştirilmeden, Codex şablonu | 1.744.247 | **44 / 0** | `claude-codex-dort-247-tekrar.txt` |
| Codex'in betiği değiştirilmeden, benim şablonum (`pk174k` + fikstür + kapı 1.744.256 + 178 (256) + 180) | 1.744.256 | **44 / 0** | `claude-codex-dort-256.txt` |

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

### 3.1 Açılış şeridi — `claude-dort-serit.js` → 10 / 0 (`claude-dort-serit-sonuc.txt`)

- **A** (fikstür olduğu gibi, Yönetici hiç açmamış): dört hesapta da şerit görünüyor ve KR040 ret var.
  - Nedeni: kodsuz cari (`cariKodlariAta`) ve bir kerelik kurulum yazmaları (gider kartları, satış grubu).
  - Bu hesapların cari / tanım yetkisi yok.
- **B** (önce Yönetici açar): kurulum yazmaları yapılıyor, kodsuz cari kalmıyor. Dört hesapta şerit yok, reddedilen yazma da yok.
- **C** (Codex listesi, Yönetici yok): yükseltme yazması `PATCH tanimlar 403 42501` ile reddediliyor; veritabanında dört hesap Kullanıcı kalıyor.
- Canlıda Yönetici uygulamayı her gün açtığı için A durumu canlıda beklenmez. Bu bir çıkarım; canlıda ölçülmedi.

### 3.2 İade, iptal, tamir / hurda, döviz / defter, fazla miktar — `claude-dort-ek.js` → 35 / 0, 18 ölçüm (`claude-dort-ek-sonuc.txt`)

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

### 3.3 Kesintide tahsilat — `claude-dort-tahsilat-kesinti.js` → 8 / 1 (`claude-dort-tahsilat-kesinti-sonuc.txt`; tek FAIL = B1)

Akış: tahsilat 100 → tahsilat 50 isteği bozulur → bağlantı gelir → gerekirse elle yeniden giriş → 75 sn bekleme → yeniden açılış → 20 sn bekleme. Ardından kasa ve fişler ölçüldü.

- **A — istek sunucuya ulaşmıyor:** kasa 100 kaldı. Bekleyen kayıt defteri boş. Elle yeniden girilince kasa 150, 2 fiş. 75 sn ve yeniden açılış sonrasında da 150 / 2; gecikmeli ikinci gönderim yok.
- **B — istek işleniyor, yanıt düşüyor (köprü üzerinden gerçek işlem):** sunucu ilk denemede `zatenVar:false` döndü. İstemcinin aynı istek kimliğiyle yaptığı yeniden denemeler `zatenVar:true` döndü, yani çift kayıt olmadı. Kasa 150, 2 fiş; 75 sn ve yeniden açılış sonrasında da 150 / 2.
- **B — bulgu (§4 B1):** ekran sonunda "Tahsilat kaydedilemedi — hiçbir değişiklik yapılmadı" dedi, oysa tahsilat sunucuda kayıtlı. Bu kontrol bilerek KALIYOR (beklenti iş kuralından: belirsiz sonuç belirsiz söylenmeli).

## 4. Bulgular

| # | Bulgu | Kanıt | Sınıf | main 186'da |
|---|---|---|---|---|
| B1 | Yanıt kaybında ekran kesin "hiçbir değişiklik yapılmadı" diyor; işlem sunucuda yapılmış olabilir. Kullanıcı buna güvenip yeniden girerse yeni istek kimliği gider ve **ikinci tahsilat** oluşur. Aynı metin ağ hatasında da veriliyor (`100-app` `paraFisiKes` / `stokFisiKes`, `089`, `079`, `081`). | kesinti B | Doğrulanmış ileti hatası (veri kaybı yok, çift kayıt riski) | Aynı |
| B2 | Cari / fiş yetkisi olmayan, ama stok / sipariş / üretim kaydetmesi olan hesap cari kartından **Alış fişi** kesebiliyor. Bu fiş cari bakiyesini yazar. Sebepleri: istemcideki düğme ve kayıt kapısı (265, 255, 089) modül yetkisine bakmıyor; sunucuda `car_yaz` / `stk_yaz` her modülde kaydetme yetkisini kabul ediyor. Sevk / teslim cari yazdığı için bu bilinçli olabilir. Kasa yazması ise ayrıca kısıtlı (muhasebe / fişler / cari). | ek adım 6 | Politika sorusu — hangi yetkinin alış / iade fişi açabileceği senin kararın | Aynı |
| G1 | Tamir ataması açıkken emir "Tamamlandı" görünüyor (işçilik 25 ölçüldü). | ek | Gözlem; mevcut davranış | — |

B1 ve B2 yayındaki sürümde de var, 256 ile gelmedi. Bu turda düzeltilmedi: B1'in düzeltmesi yeni bir aday derlemesi (256'nın yerine yeni numara) ve tam koşu gerektirir; B2 bir karar. İkisi için de yönlendirmeni bekliyorum.

## 5. Dosyalar

- `claude-codex-dort-247-tekrar.txt`, `claude-codex-dort-256.txt`: Codex betiğinin iki ortamdaki koşusu (44 / 0).
- `claude-dort-serit.js`, `claude-dort-serit-sonuc.txt`: şerit ayrıştırması.
- `claude-dort-ek.js`, `claude-dort-ek-sonuc.txt`: iade / iptal / hurda / döviz / fazla miktar.
- `claude-dort-tahsilat-kesinti.js`, `claude-dort-tahsilat-kesinti-sonuc.txt`: kesinti A / B.
- `claude-dort-yetki-256.txt`: Codex'in yetki denemesi, 256 başlığı ve doğru kasa kimliğiyle.
  - Codex'in dosyasındaki `kasa-1` bu şablonda yok, `K1` kullanıldı. Değişiklik yalnız geçici kopyada yapıldı.
