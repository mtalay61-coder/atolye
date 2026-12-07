# B2 — Alış / Satış (iade) fişi yetki tablosu ve sunucu önerisi 186

7 Aralık 2026 (ikinci tur aynı gün). **İnceleme belgesi; kurulmadı.** Canlı Supabase'e, main'e, yayına dokunulmadı.
Kurulum ayrı ve açık onay ister; 185 canlı geçiş sırasından bağımsızdır (§7).

Kaynak bulgu: `test/inceleme/CLAUDE-DORT-KULLANICI-DOGRULAMA.md` §4 B2 — yalnız stok / sipariş / üretim
kaydetmesi olan hesap müşteri kartından **Alış (iade) fişi** kesebiliyor ve bu fiş cari bakiyesini yazıyor.

Kural (kullanıcı, 7 Aralık):
- Alış / iade fişini, ilgili fiş türüne açık yetkisi olan kullanıcı oluşturabilsin.
- Üretim veya stok yetkisi tek başına, cari kartından bağımsız alış / iade kesmeye yetmesin.
- Üretim teslimi ve sevkin kendi işlemleri içindeki cari yazmaları korunsun.

İkinci tur kararları (kullanıcı, 7 Aralık):
- **K1 ve K3 uygun.**
- **K2:** siparişsiz Satış için muhasebe / fişler / cari **veya** sipariş kaydetmesi yeterli; **yalnız üretim (ve stok) yetkisi yetmez.**
- **Siparişe bağlı muafiyette bağ sunucuda gerçek ve geçerli olmalı;** gönderilen sipariş kimliğine güvenilmez (§4).
- **Maaş / Mesai / Gider ayrı inceleme olarak kalır** (§5).

Bu belgedeki sunucu gövdeleri yerel `codex_four_template` kopyasından okundu (canlı gövde okunmadı;
kurulumdan önce §7'deki salt okur sorgu canlıdaki durumu gösterir).

## 1. Sunucuda bugünkü kurallar

| İşlev / tetik | Denetim | Kabul eden modüller (kaydetme) |
|---|---|---|
| `yetki_var_mi(mod[], islem)` | Yönetici → her zaman evet. Giriş kapalıysa ya da JWT yoksa → evet. | — |
| `stk_yaz` (stok hareketi) | `yetki_var_mi` | cari, fisler, muhasebe, siparis, uretim, stok, tanimlar (7 modül) |
| `car_yaz` (cari hareketi) | `yetki_var_mi` | aynı 7 modül |
| `kas_yaz` (kasa hareketi) | `yetki_var_mi` | yalnız muhasebe, fisler, cari |
| `fis_kes` / `fis_kes_rez` | Kendi denetimi yok; `zatenVar` (aynı istek kimliği) en başta döner | satırların `*_yaz` denetimine bırakır |
| `fis_tek_kes` sırası | stk_yaz → car_yaz → kas_yaz | — |
| `fis_iptal` | silme yetkisi | 6 modülden birinde silme; cari satırlarını UPDATE ile iptal işaretler (INSERT yok) |

Sonuç: cari bakiyesi yazan bir fiş için bugün **herhangi bir modülde kaydetme** yeterli. Yalnız kasa ayağı
(tahsilat / ödeme) muhasebe / fişler / cari ile sınırlı.

İstemcide fiş ekranlarında kaydetme denetimi yok. `yetkiVarMi` (094) yalnız görüntüleme sekmelerinde,
fiyat alanlarında ve fiş iptalinde kullanılıyor. Müşteri / tedarikçi kartındaki düğmeler (`265-carikart.jsx`
`stokluTipler=["Alış","Satış"]`, Ödeme / Tahsilat, "Ürünsüz kayıt") 089'a ya da `paraFisiKes`'e gider.

## 2. Giriş noktaları — bugün ve 186 sonrası

| Ekran yolu | İstemci denetimi | Fiş türü | Yazdığı | Bugün gereken | 186 sonrası |
|---|---|---|---|---|---|
| Üretim › Teslim Al (atölye / barkod) | yok | Üretim (`fis_kes_rez`) | stok + işçilik cari satırı | herhangi modülde kaydetme | **aynı** (tetik yalnız Alış / Satış'a bakar) |
| Sipariş › Sevk (089, siparişe bağlı) | yok | Satış | stok + müşteri borcu | herhangi | **aynı** (siparişe bağlı → muaf) |
| Depo › Sevkiyat (koli siparişe bağlı) | yok | Satış | stok + cari | herhangi | **aynı** |
| Depo › Sevkiyat (koli siparişe bağlanamadı) | yok | Satış (bağımsız) | stok + cari | herhangi | muhasebe / fişler / cari / sipariş (K2) |
| Cari kartı › Alış fişi (müşteri iadesi ya da tedarikçiden alış) | yok | Alış | stok + cari | herhangi | **muhasebe / fişler / cari** (K1) |
| Cari kartı › Satış fişi (bağımsız; tedarikçiye iade dahil) | yok | Satış | stok + cari | herhangi | muhasebe / fişler / cari / sipariş (K2) |
| Cari kartı › Ürünsüz kayıt (Alış / Satış) | yok | Alış / Satış | yalnız cari | herhangi | K1 / K2 (K3: aynı tür sayılır) |
| Eski istemci sürümleri, doğrudan RPC | — | Alış / Satış | stok + cari | herhangi | K1 / K2 (tetik yazma yolundan bağımsız) |
| Tahsilat / Ödeme | yok | Tahsilat / Ödeme | cari + kasa | muhasebe / fişler / cari (`kas_yaz`) | **aynı** |
| Fiş iptali | `yetkiVarMi` silme | — | UPDATE | silme | **aynı** (tetik INSERT'te) |
| Stok fişleri (giriş / çıkış / sayım, cari satırsız) | yok | — | yalnız stok | herhangi | **aynı** (cari satırı yok → tetik çalışmaz) |

"Bağımsız": fişte (başlık ya da stok satırı) **geçerli** sipariş bağı yok — bağ hiç yoksa ya da bağlardan biri sunucuda geçersizse (§4).

## 3. Profil × işlem matrisi

Ö = ölçüldü (yerel PG + Chromium ya da JWT'li sunucu çağrısı), T = §1 kurallarından türetildi.

| Profil (kaydetme modülleri) | Üretim teslimi | Sevk (siparişe bağlı) | Bağımsız Alış (iade) | Bağımsız Satış | Tahsilat |
|---|---|---|---|---|---|
| Satis (siparis, uretim, stok) | evet → evet (Ö) | evet → evet (Ö) | **evet → HAYIR** (Ö) | evet → evet (Ö) | hayır → hayır (Ö) |
| Planlama (siparis, uretim, stok) | evet → evet (T) | evet → evet (T) | evet → HAYIR (T) | evet → evet (T) | hayır → hayır (T) |
| Uretim (uretim, stok, siparis) | evet → evet (Ö) | evet → evet (T) | **evet → HAYIR** (Ö) | evet → evet (Ö, sunucu) | hayır → hayır (Ö) |
| YalnizUretim (uretim, stok) | evet → evet (T) | evet → evet (Ö) | **evet → HAYIR** (Ö) | **evet → HAYIR** (Ö) | hayır → hayır (Ö, sunucu) |
| Muhasebe (cari, muhasebe, fisler, siparis) | evet → evet (T) | evet → evet (T) | evet → evet (Ö) | evet → evet (Ö, sunucu) | evet → evet (Ö) |
| Stokcu (yalnız stok) | evet → evet (T) | evet → evet (T) | **evet → HAYIR** (Ö, sunucu) | **evet → HAYIR** (Ö) | hayır → hayır (Ö) |
| Yönetici | evet → evet | evet → evet | evet → evet | evet → evet | evet → evet |

"bugün → 186 sonrası".

Satis ve Uretim profilleri `siparis` kaydetmesi taşıdığı için K2 gereği bağımsız Satış'ı yapmaya devam eder (kullanıcı kararı:
sipariş kaydetmesi yeterli). Yalnız üretim / stok kaydetmesi olan hesap (YalnizUretim, Stokcu) bağımsız Satış kesemez; siparişe bağlı
sevki ise bağ sunucuda doğrulanarak yapmaya devam eder.

## 4. Öneri — 186 (tek tetik)

`car_hareket` üzerinde BEFORE INSERT tetiği `b2_fis_tur_yetki`. Satırın `fis_id`'si `fis.aktif` oturum
ayarından varsayılan değerle dolar (varsayılanlar BEFORE tetiğinden önce uygulanır; yerelde doğrulandı).

1. Fiş türü Alış ya da Satış değilse → geç.
2. Fişin sipariş bağı **sunucuda geçerliyse** → geç (sevk / alış siparişi teslimi korunur). Bağlar: başlıktaki sipariş + stok
   satırlarındaki sipariş / kalem. En az bir bağ olmalı ve **her** bağ için:
   - sipariş veritabanında **var** (kalem verilip sipariş verilmemişse kalemin siparişi);
   - sipariş **İptal değil**;
   - siparişin carisi = fişin carisi = cari satırının carisi (başka müşterinin siparişi muafiyet getirmez);
   - kalem verilmiş ve veritabanında varsa **o siparişin** kalemi.
   Aynı işlemde `alt` ile sonradan açılan kalem (fis_kes `alt_yaz`'ı cari satırından sonra çalıştırır) tetik anında yoktur; o satırda bağ
   siparişin kendisiyle (var / İptal değil / aynı cari) doğrulanır, kalemin varlığını ve ürün / renk uyumunu `fis_kes` (KR005 / KR003) denetler.
   Geçersiz bağ reddedilmez, yalnız muafiyet getirmez: karar 3. adıma düşer.
3. Kullanıcının gereken modüllerden birinde kaydetmesi varsa → geç (Yönetici her zaman geçer).
4. Yoksa 42501: "Bu işlem için yetkiniz yok: siparişe bağlı olmayan <tür> fişi cari bakiyesi yazar (gereken: … modüllerinden birinde
   kaydetme). [Sipariş bağı geçersiz: sipariş X sunucuda yok / iptal / bu carinin değil; kalem Y bu siparişin kalemi değil.] Hiçbir şey
   değişmedi." İşlem bütünüyle geri alınır (stok satırları dahil).

`fis_kes` kendi denetimleriyle bazı geçersiz bağları tetikten ÖNCE, herkes için reddeder: iptal sipariş (KR006), başlıktaki başka carinin
siparişi (KR056), var olmayan kalem (KR005), ürün / renk uyuşmazlığı (KR003). Uydurma sipariş kimliğini, stok satırındaki başka carinin
siparişini ve başka siparişin kalemini `fis_kes` reddetmiyor — bunları tetik yakalar (§6).

Neden tetik: fişin cari ayağı `fis_tek_kes`, `fis_kes`, `fis_kes_rez` ve eski istemci yollarının hepsinde
`car_hareket`'e INSERT ile yazılıyor. Tek noktada denetlemek her yazma yolunu kapsar; tek tek RPC gövdelerine
dokunmaz (178 / 180 gövdeleriyle çakışmaz).

Kararlar (kullanıcı, 7 Aralık):

- **K1** Alış = muhasebe / fişler / cari — **uygun**.
- **K2** Satış = muhasebe / fişler / cari / sipariş — **uygun**; yalnız üretim / stok yetkisi yetmez.
- **K3** Ürünsüz kayıt (yalnız cari satırı) aynı türün kuralına tabi — **uygun**.

Davranış değişiklikleri (kurulumdan önce bilinmeli):

- Depo › Sevkiyat'ta siparişe bağlanamayan koli bağımsız Satış fişine düşüyor; artık K2 ister.
- Eski istemciler aynı 42501 reddini görür (ileti sunucudan gelir; istemci değişikliği gerekmez).
- `zatenVar` yetki denetiminden önce dönüyor: aynı istek kimliğiyle **önceden kaydedilmiş** fişin sonucunu
  döndürür, yeni yazma yapmaz — zararsız.
- Fiş iptali etkilenmez (UPDATE).
- Geçmiş kayıtlara dokunulmaz; otomatik düzeltme yok.

## 5. Kapsam dışı — ayrı inceleme (kullanıcı kararı)

Cari bakiyesi yazan ve bugün **herhangi bir modülde kaydetme** ile açık kalan diğer türler: Maaş, Mesai,
İşçilik (elle), Gider, Gelir, Cari virmanı, Çek türleri (kasa ayağı olanlar `kas_yaz` ile zaten sınırlı).
186 bunlara dokunmaz. **Maaş / Mesai / Gider ayrı inceleme olarak kalır** (kullanıcı, 7 Aralık); bu pakete eklenmedi.

## 6. Testler (yerel; canlı değil)

| Test | Ne | Sonuç |
|---|---|---|
| `claude-b2-yetki-sunucu.js` | `erp.cjs` gerçek yükleri, JWT + `authenticated` rolü, her deneme ROLLBACK; bugün vs 186. Beş profil (YalnizUretim dahil) × Ürünsüz Alış / Satış / Tahsilat; **sipariş bağı**: gerçek bağ (başlık + kalem, yalnız başlık, yalnız kalem) kabul; uydurma sipariş (başlık / stok satırı), başka carinin siparişi (başlık / stok satırı), gerçek sipariş + başka siparişin kalemi, iptal sipariş, Alış'ta uydurma / başka cari → K yetkisi olmayana 42501 + nedeni; `fis_kes`'in kendi retleri (KR006 / KR056) ayrıca ölçülür. **Tetiğin kendi dalları** (fis_kes içi taklit: iptal / başka cari / uydurma / gerçek). Doğrudan `car_yaz` (fişsiz): mevcut koruma reddeder (KR009) | **155 / 0** (`claude-b2-sunucu-sonuc.txt`) |
| `claude-b2-yetki-ekran.js` ONERI=0 | Ekrandan: teslim, sevk (Satis ve YalnizUretim), müşteri kartı Alış (Satis / Uretim / Muhasebe / YalnizUretim), Satış (Stokcu / YalnizUretim / Satis) — bugünkü sunucu | **21 / 0** — bugün her adım KABUL (YalnizUretim dahil: kart Alış ve Satış kesilebiliyor; açık bu) (`claude-b2-ekran-once-sonuc.txt`) |
| `claude-b2-yetki-ekran.js` ONERI=1 | Aynı adımlar, 186 kurulu: Satis / Uretim / YalnizUretim Alış ve Stokcu / YalnizUretim Satış reddedilir, ileti gerekeni söyler, fiş yok, bakiye farkı 0; teslim / sevk (YalnizUretim dahil — bağ doğrulandı) / Muhasebe Alış / Satis Satış kabul | **26 / 0** — beklenen retler ve kabuller birebir; YalnizUretim sevk KABUL (bağ sunucuda doğrulandı), kart Satış / Alış RET (`claude-b2-ekran-sonra-sonuc.txt`). Salt okur 186 sonrası: §6 aşağıda |
| 186 uygula / geri al / salt okur | Yerel kopyada, art arda iki kez | temiz, yinelenebilir |

Her ekran adımından sonra bütünlük: fişsiz stok / cari / kasa, çift istek / stok / cari / kasa, eksi — hepsi 0.

Salt okur, 186 kurulu yerel kopyada ekran koşusundan sonra (`claude-b2-salt-okur-sonra-sonuc.txt`): 1. bölüm altı kullanıcı — Muhasebe
etkilenmez; Planlama / Satis / Uretim bağımsız Alış'ı kaybeder; Stokcu ve YalnizUretim bağımsız Alış ve Satış'ı kaybeder (sevk / teslim
etkilenmez). 2. bölüm (son 90 gün): bağsız Alış (Muhasebe) ve bağsız Satış (Satis) "yetkisi yetiyor"; geçerli bağlı iki Satış (Satis,
YalnizUretim) "muaf — etkilenmez". Bu bölüm bağ sınıfını BUGÜNKÜ sipariş durumuyla hesaplar (sipariş sonradan iptal edildiyse "geçersiz
bağ" görünür; o fiş zaten yazılmıştır, kurulum geçmiş kaydı değiştirmez).

## 7. Kurulum (ayrı onay)

Sıra: önce `186-…-salt-okur.sql` (canlıda kim neyi kaybeder; son 90 günde bağımsız Alış / Satış kesen
kullanıcılar ve "KURULUMDAN SONRA YAPAMAZ" işareti) → kararlarını ver (K1–K3) → `186-…-uygula.sql` →
sorun olursa `186-…-geri-al.sql` (tetiği ve işlevi siler; veri değişmez).

| Dosya | sha256 (7 Aralık, ikinci tur) |
|---|---|
| `186-b2-fis-tur-yetkisi-uygula.sql` | `946558fca8cf807b0a536935732874044986cf882f19d07f3e3dc96af081bc7d` |
| `186-b2-fis-tur-yetkisi-geri-al.sql` | `e712f49860fd036a6653bcebcb64a41338295d80d439f7f6bff397dacb8050c6` |
| `186-b2-fis-tur-yetkisi-salt-okur.sql` | `3e3a82c0634a3ac88d80f70e4dceeaf81765f805646442f47300134a27217b33` |

185 canlı geçiş sırasından bağımsızdır; istemci sürümü gerektirmez. Ben canlıda SQL çalıştırmıyorum.
